// The forward cargo hold. Its two padded doors close the open ends of the ring corridor.
// Grating, the dejarik alcove, the engineering station, bunks and stowage are arranged around
// a clear central aisle (frames 25 to 31).

// What works: the dejarik table plays a game against the ship by pointing and clicking, its
// pieces small holographic monsters; the remote fires a harmless bolt at the owner when clicked
// or come near; the helmet is put on to train blind against the remote with its blast shield
// down; the couch and the station's chair are sat in; the station's screen shows the space's
// sessions. While a session waits on the owner the station's lamps flash red, its row on the
// screen blinks and the red lamp on the ceiling by the doorway pulses.
//
// Everything is in the room's coordinates (plan.js). Static parts are merged into one mesh for
// each material, so the room costs few draw calls. The areas and the doorway are plan.js's
// (AREAS.hold, DOORWAYS.hold); falcon.js hands them to this file.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   build({ zones, mats, parts })   builds into zones.hold and returns what idle moves
//   controls                        the controls in it
//   idle(t, own, drive, all)        every frame aboard
import { bin, block, hash, lampFlicker, quad, ribbedHose, soilAtFloor, surfaces } from './kit.js';
import { lensBank, paddedArch, padding } from './ramp.js';
import { THREE, std, basic, canvasTex, glow, text, fitFont } from '../../../storyboard/rig.js';
import { HOLD, STATION_CHAIR, COUCH_SEAT, HOLD_FOOTPRINT } from './plan.js';
import { wear as weather, relief, cheaperLamps, occlude, roundedBox, smoothed } from '../../../storyboard/shipkit.js';

const TAU = Math.PI * 2;
const { high: HIGH } = HOLD;
const TABLE_AT = HOLD.table.at;
const TABLE_FACE = HOLD.table.face;
const COUCH = HOLD.couch;
const DADO = 1.05;

const pt = (b, r) => [r * Math.sin(b), r * Math.cos(b)];
const C0 = TABLE_FACE - COUCH.half;
const C1 = TABLE_FACE + COUCH.half;

// The dejarik board: 25 cells, the middle (cell 0), a ring of twelve round it (cells 1 to 12) and
// a ring of twelve outside that (13 to 24), each ring counted round from bearing 0 about the
// table's middle. A piece steps from a cell to the cells beside it round its ring, or in and out
// across the rings; the middle touches all twelve of the inner ring.
const FACE = HOLD.table.r;                          // the board's radius
const RINGS = [0, 0.16, 0.31, 0.465];               // the radii the cells are bounded by, out to the rim of keys
const TOP = 0.772;                                  // the board's face over the deck
const cellAt = (c) => {
  if (c === 0) return [0, 0];
  const r = c <= 12 ? (RINGS[1] + RINGS[2]) / 2 : (RINGS[2] + RINGS[3]) / 2;
  const a = ((((c - 1) % 12) + 0.5) / 12) * TAU;
  return [r * Math.sin(a), r * Math.cos(a)];
};
const NEXT = Array.from({ length: 25 }, (_, c) => {
  if (c === 0) return Array.from({ length: 12 }, (_, i) => i + 1);
  const i = (c - 1) % 12;
  const base = c <= 12 ? 1 : 13;
  const round = [base + ((i + 1) % 12), base + ((i + 11) % 12)];
  return c <= 12 ? [...round, 0, 13 + i] : [...round, 1 + i];
});
// How many steps apart any two cells are, worked out once.
const STEPS = NEXT.map((_, from) => {
  const far = Array(25).fill(99);
  far[from] = 0;
  const queue = [from];
  while (queue.length) {
    const c = queue.shift();
    for (const n of NEXT[c]) if (far[n] > far[c] + 1) { far[n] = far[c] + 1; queue.push(n); }
  }
  return far;
});
// The four kinds of piece, alike on both sides: how many steps one goes, how hard it bites and
// how hard it is to take (a piece takes another only when its bite is at least the other's hide),
// and what it is worth to the ship's reckoning.
const KINDS = [
  { reach: 1, bite: 3, hide: 2, worth: 3, words: 'one step, takes any piece' },
  { reach: 2, bite: 1, hide: 1, worth: 2, words: 'two steps, takes only the light' },
  { reach: 1, bite: 2, hide: 3, worth: 4, words: 'one step, hard to take' },
  { reach: 2, bite: 2, hide: 1, worth: 2, words: 'two steps, cannot take the heavy' },
];
// The owner starts with the four pieces nearest the couch, the ship across the board.
const PIECES = [
  { name: 'Kintan strider', kind: 0, side: 0, cell: 15, ink: '#BCA462' },
  { name: 'Ghhhk', kind: 1, side: 0, cell: 14, ink: '#8C9555' },
  { name: 'Houjix', kind: 2, side: 0, cell: 16, ink: '#9B865F' },
  { name: "K'lor'slug", kind: 3, side: 0, cell: 17, ink: '#A85356' },
  { name: 'Mantellian savrip', kind: 0, side: 1, cell: 21, ink: '#9A6F62' },
  { name: 'Grimtaash', kind: 1, side: 1, cell: 22, ink: '#9A97AF' },
  { name: "Ng'ok", kind: 2, side: 1, cell: 20, ink: '#86948B' },
  { name: 'Monnok', kind: 3, side: 1, cell: 23, ink: '#B69877' },
];
const SIDE_INK = ['#2C8FA8', '#B87428'];            // the colours of moves on the board
const ON_BOARD = TOP + 0.004;                       // the height a piece stands at on the board
const LONGEST = 80;                                 // moves in a game before it is settled on what is left
// How long a move takes, a plain one and a take, in seconds; and how long the ship thinks.
const STEP_TIME = 0.9;
const TAKE_TIME = 2.0;
const THINK = 0.8;
// The practice helmet worn: its blast shield is a dark shell round the eye with a thin slit at eye
// level, and the remote fires at its own pace while it is down.
const SHIELD = { r: 0.3, slit: 0.045 };             // the shell's radius, and half the slit's height as an angle
const BLIND = { gap: 2.1, more: 1.2, flight: 0.9, ward: 0.45, keep: 1.4 };  // seconds between bolts, and up to how many more; a bolt's flight; the share of it at the end in which a click turns it aside; and how near the remote comes
const REMOTE_AT = HOLD.remote;                      // where the training remote drifts about

///////////////
// Building blocks
///////////////

// A box with its edges and corners cut back by `r` and the light rolled round them: its flats keep
// their own normals and the cuts between run from one flat's to the next, so 44 triangles read as
// a moulded part.
function eased(w, h, d, r) {
  const half = [w / 2, h / 2, d / 2];
  const position = [];
  const normal = [];
  // The corner of the flat facing `axis`, at the box's corner with these signs.
  const corner = (signs, axis) => [
    signs.map((s, i) => s * (i === axis ? half[i] : half[i] - r)),
    signs.map((s, i) => (i === axis ? s : 0)),
  ];
  const face = (a, b, c) => {
    const [p, q, s] = [a[0], b[0], c[0]];
    const [u, v] = [q.map((x, i) => x - p[i]), s.map((x, i) => x - p[i])];
    const out = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const mean = [0, 1, 2].map((i) => a[1][i] + b[1][i] + c[1][i]);
    const list = out[0] * mean[0] + out[1] * mean[1] + out[2] * mean[2] < 0 ? [a, c, b] : [a, b, c];
    for (const [at, n] of list) {
      position.push(...at);
      normal.push(...n);
    }
  };
  const strip = (a, b, c, e) => { face(a, b, c); face(a, c, e); };
  const signs = (axis, s, u, v) => {
    const out = [0, 0, 0];
    out[axis] = s;
    out[(axis + 1) % 3] = u;
    out[(axis + 2) % 3] = v;
    return out;
  };
  for (let axis = 0; axis < 3; axis += 1) {
    const next = (axis + 1) % 3;
    for (const s of [-1, 1]) {
      strip(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => corner(signs(axis, s, u, v), axis)));
      // The cut between this flat and the next axis's, along the third.
      for (const u of [-1, 1]) {
        const [low, high] = [signs(axis, s, u, -1), signs(axis, s, u, 1)];
        strip(corner(low, axis), corner(high, axis), corner(high, next), corner(low, next));
      }
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) face(...[0, 1, 2].map((axis) => corner([x, y, z], axis)));
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
}

// Texture coordinates laid on from the side each corner most nearly faces, a metre to one, so a
// leather tile lies on a cushion at its own size and is not pulled along it.
function laid(geometry) {
  const { position: p, normal: n } = geometry.attributes;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const lean = ['getX', 'getY', 'getZ'].map((get) => Math.abs(n[get](i) + n[get](i + 1) + n[get](i + 2)));
    const side = lean.indexOf(Math.max(...lean));
    for (let k = i; k < i + 3; k += 1) {
      uv[k * 2] = side === 0 ? p.getZ(k) : p.getX(k);
      uv[k * 2 + 1] = side === 1 ? p.getZ(k) : p.getY(k);
    }
  }
  return geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// A cushion's block, its edges rolled well over.
const bolster = (w, h, d, r = 0.045) => laid(roundedBox(w, h, d, r, 2));

// A plain box or cylinder as it is drawn: the box's edges eased, the cylinder rounder and its rims
// turned over, at the same size. What is already turned or moved, or carries a drawing, is let be.
function soft(geometry, material) {
  const { type, parameters: o } = geometry;
  const first = geometry.attributes.position?.array.slice(0, 3);
  const unmoved = (...at) => at.every((v, i) => Math.abs(first[i] - v) < 1e-5);
  if (material.map) return geometry;
  if (type === 'BoxGeometry' && unmoved(o.width / 2, o.height / 2, o.depth / 2)) {
    const { width: w, height: h, depth: d } = o;
    const [thin, middle] = [w, h, d].sort((a, b) => a - b);
    if (thin < 0.011) return geometry;
    return thin >= 0.09 && middle >= 0.2 ? roundedBox(w, h, d, Math.min(0.026, thin * 0.16)) : eased(w, h, d, Math.min(0.014, thin * 0.28));
  }
  if (type === 'CylinderGeometry' && o.thetaLength > 6.28 && unmoved(0, o.height / 2, o.radiusTop)) {
    const { radiusTop: top, radiusBottom: foot, height: h, openEnded } = o;
    const r = Math.max(top, foot);
    const sides = Math.max(o.radialSegments, r < 0.012 ? 8 : r < 0.03 ? 10 : r < 0.1 ? 16 : 30);
    const b = Math.min(0.012, r * 0.25, h * 0.3);
    if (openEnded || b < 0.004) return new THREE.CylinderGeometry(top, foot, h, sides, 1, openEnded);
    const profile = [[0, -h / 2], [foot - b, -h / 2], [foot, b - h / 2], [top, h / 2 - b], [top - b, h / 2], [0, h / 2]];
    return smoothed(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides), 0.9);
  }
  return geometry;
}

// Static parts, gathered by material and merged into one mesh each when the room is done.
function batch() {
  const lots = new Map();
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const at = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  // A frame to build in: a point and a yaw (and a pitch), as a matrix. Nest them with `inside`.
  const frame = (x, y, z, ry = 0, rx = 0, inside = null) => {
    euler.set(rx, ry, 0, 'YXZ');
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(euler), one);
    return inside ? inside.clone().multiply(m) : m;
  };
  function add(geometry, material, x = 0, y = 0, z = 0, ry = 0, rx = 0, within = null, rz = 0) {
    const part = soft(geometry, material);
    const g = part.index ? part.toNonIndexed() : part;
    euler.set(rx, ry, rz, 'YXZ');
    matrix.compose(at.set(x, y, z), turn.setFromEuler(euler), one);
    if (within) matrix.premultiply(within);
    g.applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!lots.has(material)) lots.set(material, []);
    lots.get(material).push(g);
    return g;
  }
  // Plain colours (no texture, no glow, opaque) that shade alike are drawn as one mesh, each
  // part's colour carried in its vertices: the room's draw calls, which cost its frame rate.
  const plain = (m) => !m.map && !m.bumpMap && !m.emissiveMap && !m.alphaMap && !m.transparent && !m.vertexColors
    && (m.isMeshBasicMaterial || (m.isMeshStandardMaterial && m.emissive.getHex() === 0));
  // Roughness and metalness to the nearest of three steps and both faces drawn, so that few sets
  // remain; every part keeps the normals it came with.
  const step = (v, steps) => steps.reduce((best, s) => (Math.abs(s - v) < Math.abs(best - v) ? s : best));
  const rough = (m) => step(m.roughness ?? 1, [0.45, 0.7, 0.95]);
  const metal = (m) => step(m.metalness ?? 0, [0, 0.3, 0.6]);
  // Worn parts (wear.js) merge only with parts worn the same way.
  const shading = (m) => [m.type, m.isMeshStandardMaterial ? rough(m) : '', m.isMeshStandardMaterial ? metal(m) : '', m.toneMapped, m.fog, JSON.stringify(m.userData.wearWith ?? null)].join('|');
  function done(parent) {
    const groups = new Map();
    for (const [material, list] of lots) {
      const key = plain(material) ? shading(material) : material;
      if (!groups.has(key)) groups.set(key, { material, parts: [] });
      groups.get(key).parts.push([material, list]);
    }
    for (const [key, { material, parts }] of groups) {
      const tinted = typeof key === 'string';
      const count = parts.reduce((sum, [, list]) => list.reduce((n, g) => n + g.attributes.position.count, sum), 0);
      const position = new Float32Array(count * 3);
      const normal = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      const color = tinted ? new Float32Array(count * 3) : null;
      let k = 0;
      for (const [own, list] of parts) {
        for (const g of list) {
          const n = g.attributes.position.count;
          position.set(g.attributes.position.array, k * 3);
          normal.set(g.attributes.normal.array, k * 3);
          if (g.attributes.uv) uv.set(g.attributes.uv.array, k * 2);
          if (color) for (let i = 0; i < n; i += 1) own.color.toArray(color, (k + i) * 3);
          k += n;
          g.dispose();
        }
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      let drawn = material;
      if (color) {
        merged.setAttribute('color', new THREE.BufferAttribute(color, 3));
        drawn = material.clone();
        drawn.color.set('#FFFFFF');
        drawn.vertexColors = true;
        drawn.side = THREE.DoubleSide;
        drawn.flatShading = false;
        if (drawn.isMeshStandardMaterial) [drawn.roughness, drawn.metalness] = [rough(material), metal(material)];
        if (material.userData.wearWith) weather(drawn, material.userData.wearWith);
      } else if (material.vertexColors) soilAtFloor(merged);
      merged.computeBoundingSphere();
      parent.add(new THREE.Mesh(merged, drawn));
    }
    lots.clear();
  }
  return { add, done, frame };
}

// Two indexed geometries with position, normal and uv, as one.
function joined(a, b) {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const [x, y] = [a.attributes[name], b.attributes[name]];
    const array = new Float32Array(x.array.length + y.array.length);
    array.set(x.array);
    array.set(y.array, x.array.length);
    g.setAttribute(name, new THREE.BufferAttribute(array, x.itemSize));
  }
  const offset = a.attributes.position.count;
  g.setIndex([...a.index.array, ...Array.from(b.index.array, (i) => i + offset)]);
  return g;
}

// A tufted cushion: a rounded block `w` by `h` across and up its face and `d` deep (half sizes), its
// face domed and drawn in to a button in the middle, creased from it; its back flat. `axes` are
// its across, up and out; `seed` turns its creases. u and v run across and up its face a metre to
// one, so a leather tile lies on every cushion at one size.
function puff(centre, [across, , out], [w, h, d], seed) {
  // The domed face in nine rows; the back, pressed flat against what it stands on, in two.
  const g = joined(new THREE.SphereGeometry(1, 24, 9, 0, TAU, 0, Math.PI / 2), new THREE.SphereGeometry(1, 24, 2, 0, TAU, Math.PI / 2, Math.PI / 2));
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  const sharp = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i < p.count; i += 1) {
    const [sx, sy, sz] = [p.getX(i), p.getY(i), p.getZ(i)];
    const [x, z] = [sharp(sx, 0.42), sharp(sz, 0.42)];
    const rho = Math.min(1, Math.hypot(x, z));
    let y = sy > 0 ? sharp(sy, 0.75) : -0.3 * Math.abs(sy) ** 0.25;
    if (sy > 0) {
      const crease = Math.max(0, Math.cos(4 * Math.atan2(z, x) + seed)) ** 10 * Math.min(1, rho * 4) * (1 - rho);
      y -= 0.42 * Math.exp(-(rho * rho) / 0.02) + 0.55 * crease;
    }
    p.setXYZ(i, x * w, y * d, z * h);
    uv.setXY(i, x * w + seed * 0.37, z * h + seed * 0.21);
  }
  g.computeVertexNormals();
  // The sphere's seam: vertices that meet share one normal, so the seam does not show.
  const normal = g.attributes.normal;
  const met = new Map();
  for (let i = 0; i < p.count; i += 1) {
    const key = `${p.getX(i).toFixed(4)} ${p.getY(i).toFixed(4)} ${p.getZ(i).toFixed(4)}`;
    if (!met.has(key)) met.set(key, []);
    met.get(key).push(i);
  }
  const sum = new THREE.Vector3();
  for (const list of met.values()) {
    if (list.length < 2) continue;
    sum.set(0, 0, 0);
    for (const i of list) sum.add(new THREE.Vector3().fromBufferAttribute(normal, i));
    sum.normalize();
    for (const i of list) normal.setXYZ(i, sum.x, sum.y, sum.z);
  }
  const a = new THREE.Vector3(...across);
  const o = new THREE.Vector3(...out);
  const m = new THREE.Matrix4().makeBasis(a, o, new THREE.Vector3().crossVectors(a, o)).setPosition(...centre);
  return g.applyMatrix4(m);
}

// What kit.js's fittings put in a bin, as a geometry for the batch.
function fromBin(into) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  return g;
}

// A curved block round a middle [cx, cz]: between radii r0 and r1, bearings a0 to a1 and heights
// y0 to y1, in n steps round. `faces` picks which of its sides are made: top, bottom, inner,
// outer, ends. The inner and outer faces run u round the curve and v up it, a metre to one.
function arc(cx, cz, r0, r1, a0, a1, y0, y1, n, faces = 'top inner outer ends') {
  const position = [];
  const uv = [];
  const p = (r, a, y) => [cx + r * Math.sin(a), y, cz + r * Math.cos(a)];
  const quad = (a, b, c, d, ua, ub, va, vb) => {
    position.push(...a, ...b, ...c, ...a, ...c, ...d);
    uv.push(ua, va, ub, va, ub, vb, ua, va, ub, vb, ua, vb);
  };
  const step = (a1 - a0) / n;
  for (let i = 0; i < n; i += 1) {
    const [s, e] = [a0 + i * step, a0 + (i + 1) * step];
    const [us, ue] = [i * step, (i + 1) * step];
    if (faces.includes('top')) quad(p(r0, s, y1), p(r0, e, y1), p(r1, e, y1), p(r1, s, y1), us * r1, ue * r1, 0, r1 - r0);
    if (faces.includes('bottom')) quad(p(r0, s, y0), p(r1, s, y0), p(r1, e, y0), p(r0, e, y0), us * r1, ue * r1, 0, r1 - r0);
    if (faces.includes('inner')) quad(p(r0, e, y0), p(r0, s, y0), p(r0, s, y1), p(r0, e, y1), ue * r0, us * r0, y0, y1);
    if (faces.includes('outer')) quad(p(r1, s, y0), p(r1, e, y0), p(r1, e, y1), p(r1, s, y1), us * r1, ue * r1, y0, y1);
  }
  if (faces.includes('ends')) {
    quad(p(r0, a0, y0), p(r0, a0, y1), p(r1, a0, y1), p(r1, a0, y0), 0, 1, 0, 1);
    quad(p(r1, a1, y0), p(r1, a1, y1), p(r0, a1, y1), p(r0, a1, y0), 0, 1, 0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return smoothed(g, 0.75);
}

// A flat wall standing along a bearing from radius r0 to r1, heights y0 to y1, u along it and v
// up it a metre to one.
// A shape turned about a middle [cx, cz] from bearing a0 to a1: `profile` is [radius, height]
// points, u runs round it from 0 to 1 and v along the profile from 0 to 1.
function turned(cx, cz, profile, a0, a1, n) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n, a0, a1 - a0);
  g.translate(cx, 0, cz);
  return g;
}

// A texture that repeats every `w` by `h` metres, drawn once; `y0` is the height its bottom
// edge sits at on a wall whose v runs a metre to one.
function tile(px, py, draw, w = 1, h = w, y0 = 0) {
  const texture = canvasTex(px, py, draw);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / w, 1 / h);
  texture.offset.set(0, -y0 / h);
  return texture;
}

// A drawing made from another, tiled as it is.
function tiledAs(texture, map) {
  texture.wrapS = map.wrapS;
  texture.wrapT = map.wrapT;
  texture.repeat.copy(map.repeat);
  texture.offset.copy(map.offset);
  return texture;
}

// What of a panel's drawing is a lamp or a screen: its strong colours and its whites. The plates,
// labels and switches between go black, so they are lit only by the room. The drawing itself where
// its pixels cannot be read (under Node).
function lampsOf(map) {
  const { width: w, height: h } = map.image ?? {};
  const pixels = map.image?.getContext?.('2d')?.getImageData?.(0, 0, w, h);
  if (!pixels?.data) return map;
  return tiledAs(canvasTex(w, h, (pen) => {
    const { data } = pixels;
    const ramp = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
    for (let i = 0; i < data.length; i += 4) {
      const most = Math.max(data[i], data[i + 1], data[i + 2]);
      const least = Math.min(data[i], data[i + 1], data[i + 2]);
      const lit = Math.max(ramp(most, 205, 228), ramp(1 - least / (most || 1), 0.45, 0.55) * ramp(most, 60, 90));
      for (let c = 0; c < 3; c += 1) data[i + c] *= lit;
    }
    pen.putImageData(pixels, 0, 0);
  }), map);
}

// A lit panel: its drawing is what it shows under the room's lamps, its lamps and screens shine
// (lampsOf), its keys and lines stand off it in relief, and it is moulded enamel, handled.
function panel(map, glowing = 0.9, o = {}) {
  const made = new THREE.MeshStandardMaterial({ map, roughness: o.rough ?? 0.55, metalness: 0.1, side: o.side ?? THREE.FrontSide });
  if (glowing > 0) Object.assign(made, { emissiveMap: lampsOf(map), emissive: new THREE.Color('#FFFFFF'), emissiveIntensity: glowing });
  const bumps = relief(map.image, { strength: 1.6 });
  if (bumps) {
    made.normalMap = tiledAs(bumps, map);
    made.normalScale.set(0.5, 0.5);
  }
  return weather(made, { room: 'room', ahead: 0, tint: '#F2F2F0', dirt: '#262626', scale: 2, grime: 0.5, chips: 0, relief: 0.2, contrast: 1.3, fill: 1.2, mirror: 0.3, set: 'plastic', setScale: 0.5, setStrength: [0.8, 2, 1.2] });
}

// The keys of a panel `w` by `h` metres, raised off it as caps: each of `rects` is a key in the
// pixels of its drawing (`px` by `py`) and the metres it stands up. A cap wears its own piece of
// the drawing, its cut edges the dark round the key. The panel's own place and turn put it on.
function caps([w, h], [px, py], rects) {
  const parts = rects.map(([x, y, kw, kh, up]) => {
    const [cw, ch] = [(kw / px) * w, (kh / py) * h];
    const r = Math.min(0.005, up * 0.5);
    return eased(cw + 2 * r, ch + 2 * r, up * 2, r).translate(((x + kw / 2) / px - 0.5) * w, (0.5 - (y + kh / 2) / py) * h, 0);
  });
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    g.setAttribute(name, new THREE.Float32BufferAttribute(parts.flatMap((part) => [...part.attributes[name].array]), 3));
  }
  const at = g.attributes.position;
  g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => [at.getX(i) / w + 0.5, at.getY(i) / h + 0.5]).flat(), 2));
  return g;
}

///////////////
// What is painted on the set
///////////////

// The deck: dark brown-grey plates with bolted seams, scuffed lighter where feet go and grimed
// darker along the seams.
function deckPlate(pen, w, h) {
  pen.fillStyle = '#46423C';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i += 1) {
    const [x, y, r] = [w * hash(i + 41), h * hash(i + 77), 18 + 50 * hash(i + 13)];
    const blot = pen.createRadialGradient(x, y, 0, x, y, r);
    const dark = i % 3 === 0;
    blot.addColorStop(0, dark ? 'rgba(24,20,16,0.28)' : 'rgba(120,112,100,0.16)');
    blot.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = blot;
    pen.fillRect(0, 0, w, h);
  }
  for (let i = 0; i < 220; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(26,23,20,0.22)' : 'rgba(176,168,152,0.2)';
    pen.fillRect(w * hash(i + 8), h * hash(i + 101), 1 + 10 * hash(i + 71), 1);
  }
  pen.fillStyle = '#211E1B';
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, 0, 3, h);
  pen.fillStyle = 'rgba(150,142,128,0.35)';
  pen.fillRect(0, 3, w, 1);
  pen.fillRect(3, 0, 1, h);
  for (const x of [11, w - 11]) {
    for (const y of [11, h - 11]) {
      pen.fillStyle = '#25221F';
      pen.fillRect(x - 3, y - 3, 6, 6);
      pen.fillStyle = '#8A8478';
      pen.fillRect(x - 2, y - 3, 4, 1.5);
    }
  }
}

function grating(pen, w, h) {
  pen.fillStyle = '#585B5F';
  pen.fillRect(0, 0, w, h);
  const rows = 10;
  const cols = 6;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols + 1; c += 1) {
      const x = ((c + (r % 2) * 0.5) * w) / cols - w * 0.06;
      const y = ((r + 0.5) * h) / rows - h * 0.025;
      pen.fillStyle = '#0D0E0F';
      pen.fillRect(x, y, w * 0.12, h * 0.05);
      pen.fillStyle = 'rgba(160,164,168,0.35)';
      pen.fillRect(x, y + h * 0.05, w * 0.12, 1.5);
    }
  }
  for (let i = 0; i < 160; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(30,31,33,0.3)' : 'rgba(170,174,178,0.2)';
    pen.fillRect(w * hash(i + 3), h * hash(i + 77), 1 + 6 * hash(i + 9), 1.2);
  }
}

// The machinery of the walls (25): stamped plates in worn brown-grey, each a raised frame round a
// sunk middle, louvred vents, ribbed blocks, pipes, a few rust-red lines and labels, between dark
// recesses, grimed darker toward the floor. `seed` lays it out; `tone` darkens it.
function machinery(seed, tone = 1) {
  return (pen, w, h) => {
    const r = (i) => hash(seed * 31.7 + i);
    const ink = (v, a = 1) => `rgba(${Math.round(v * tone + 4)},${Math.round(v * tone + 2)},${Math.round(v * tone - 2)},${a})`;
    pen.fillStyle = ink(30);
    pen.fillRect(0, 0, w, h);
    // Tall plates in columns, each stamped: a lit upper and left edge, a dark lower and right, and
    // a sunk middle the other way round.
    let x = 0;
    for (let c = 0; x < w; c += 1) {
      const cw = w * (0.08 + 0.12 * r(c * 3.1));
      let y = 0;
      for (let k = 0; y < h; k += 1) {
        const ch = h * (0.12 + 0.34 * r(c * 7.3 + k * 1.9));
        const shade = 58 + 46 * r(c * 5.1 + k * 2.3);
        const [px, py, pw, ph] = [x + 2, y + 2, cw - 4, ch - 4];
        pen.fillStyle = ink(shade);
        pen.fillRect(px, py, pw, ph);
        pen.fillStyle = ink(shade + 40, 0.55);
        pen.fillRect(px, py, pw, 2);
        pen.fillRect(px, py, 2, ph);
        pen.fillStyle = ink(12, 0.75);
        pen.fillRect(px, py + ph - 3, pw, 3);
        pen.fillRect(px + pw - 3, py, 3, ph);
        const kind = r(c * 11.3 + k * 4.7);
        if (kind < 0.4 && pw > 24 && ph > 24) {
          // The sunk middle.
          const [ix, iy, iw, ih] = [px + 6, py + 6, pw - 12, ph - 12];
          pen.fillStyle = ink(shade - 14);
          pen.fillRect(ix, iy, iw, ih);
          pen.fillStyle = ink(10, 0.6);
          pen.fillRect(ix, iy, iw, 2);
          pen.fillRect(ix, iy, 2, ih);
          pen.fillStyle = ink(shade + 34, 0.45);
          pen.fillRect(ix, iy + ih - 2, iw, 2);
          pen.fillRect(ix + iw - 2, iy, 2, ih);
        } else if (kind < 0.62 && ph > 30) {
          // A louvred vent.
          pen.fillStyle = ink(14);
          pen.fillRect(px + 4, py + 5, pw - 8, ph - 10);
          for (let s = py + 8; s < py + ph - 8; s += 6) {
            pen.fillStyle = ink(shade + 10);
            pen.fillRect(px + 6, s, pw - 12, 2);
            pen.fillStyle = ink(shade + 46, 0.5);
            pen.fillRect(px + 6, s, pw - 12, 1);
          }
        } else if (kind < 0.75) {
          // Ribs across a block.
          for (let s = px + 4; s < px + pw - 4; s += 5) {
            pen.fillStyle = ink(18, 0.7);
            pen.fillRect(s, py + 4, 2, ph - 8);
          }
        }
        // Screws at the corners.
        for (const [sx, sy] of [[px + 5, py + 5], [px + pw - 7, py + 5], [px + 5, py + ph - 7], [px + pw - 7, py + ph - 7]]) {
          pen.fillStyle = ink(20);
          pen.fillRect(sx, sy, 3, 3);
          pen.fillStyle = ink(140, 0.5);
          pen.fillRect(sx, sy, 2, 1);
        }
        y += ch;
      }
      x += cw;
    }
    // Pipes standing up the wall: steel, and a few rust-red.
    for (let i = 0; i < 5; i += 1) {
      const px = w * (0.05 + i * 0.2 + 0.08 * r(i + 2));
      const red = r(i * 2.9) < 0.3;
      const g = pen.createLinearGradient(px, 0, px + 9, 0);
      g.addColorStop(0, red ? '#32201A' : ink(30));
      g.addColorStop(0.45, red ? '#74463A' : ink(120));
      g.addColorStop(1, red ? '#24160F' : ink(24));
      pen.fillStyle = g;
      pen.fillRect(px, 0, 9, h);
      for (let y = h * r(i + 7) * 0.3; y < h; y += h * 0.3) {
        pen.fillStyle = ink(40);
        pen.fillRect(px - 3, y, 15, 7);
        pen.fillStyle = ink(130, 0.5);
        pen.fillRect(px - 3, y, 15, 1);
      }
    }
    // Labels: a yellow tag, a red one.
    pen.fillStyle = '#9A7A2E';
    pen.fillRect(w * 0.62, h * 0.12, w * 0.05, h * 0.03);
    pen.fillStyle = '#7A2A20';
    pen.fillRect(w * 0.18, h * 0.7, w * 0.03, h * 0.04);
    // Scratches and grime, the grime heavier low down.
    for (let i = 0; i < 260; i += 1) {
      pen.fillStyle = i % 4 ? 'rgba(22,18,14,0.22)' : 'rgba(190,180,160,0.18)';
      pen.fillRect(w * r(i + 300), h * r(i + 700), 1 + 7 * r(i + 900), 1);
    }
    const low = pen.createLinearGradient(0, 0, 0, h);
    low.addColorStop(0, 'rgba(20,16,12,0)');
    low.addColorStop(1, 'rgba(20,16,12,0.35)');
    pen.fillStyle = low;
    pen.fillRect(0, 0, w, h);
  };
}

// The ceiling: plates of grimy brown-grey in a frame of dark seams, each bevelled, bolted at its
// corners, a louvred vent in some, the grime gathered at the seams.
function ceilingPanels(pen, w, h) {
  pen.fillStyle = '#191714';
  pen.fillRect(0, 0, w, h);
  const n = 2;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const shade = 64 + Math.round(hash(i * 5 + j + 3) * 24);
      const [x, y, s] = [(i * w) / n + 4, (j * h) / n + 4, w / n - 8];
      pen.fillStyle = `rgb(${shade + 6},${shade + 1},${shade - 6})`;
      pen.fillRect(x, y, s, s);
      const edge = pen.createRadialGradient(x + s / 2, y + s / 2, s * 0.2, x + s / 2, y + s / 2, s * 0.75);
      edge.addColorStop(0, 'rgba(0,0,0,0)');
      edge.addColorStop(1, 'rgba(22,17,12,0.55)');
      pen.fillStyle = edge;
      pen.fillRect(x, y, s, s);
      pen.fillStyle = 'rgba(170,160,144,0.35)';
      pen.fillRect(x, y, s, 2);
      pen.fillRect(x, y, 2, s);
      pen.fillStyle = 'rgba(10,8,6,0.6)';
      pen.fillRect(x, y + s - 3, s, 3);
      pen.fillRect(x + s - 3, y, 3, s);
      for (const [bx, by] of [[x + 7, y + 7], [x + s - 10, y + 7], [x + 7, y + s - 10], [x + s - 10, y + s - 10]]) {
        pen.fillStyle = '#26221E';
        pen.fillRect(bx, by, 4, 4);
        pen.fillStyle = 'rgba(190,180,160,0.5)';
        pen.fillRect(bx, by, 3, 1);
      }
      if ((i + j * 3) % 3 === 0) {
        pen.fillStyle = '#100E0C';
        pen.fillRect(x + s * 0.2, y + s * 0.3, s * 0.6, s * 0.4);
        for (let k = 0; k < 7; k += 1) {
          pen.fillStyle = `rgb(${shade - 10},${shade - 14},${shade - 20})`;
          pen.fillRect(x + s * 0.22, y + s * 0.33 + k * s * 0.05, s * 0.56, s * 0.022);
        }
      }
    }
  }
  for (let i = 0; i < 300; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(20,16,12,0.2)' : 'rgba(180,170,150,0.12)';
    pen.fillRect(w * hash(i + 31), h * hash(i + 401), 1 + 6 * hash(i + 77), 1);
  }
}

// Worn leather, a tile of it: brown, mottled, its grain, a scatter of creases (a dark fold with a
// lit ridge beside it), scuffs rubbed pale and grime. relief() raises the creases from it.
function leather(base) {
  return (pen, w, h) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i += 1) {
      pen.fillStyle = i % 2 ? 'rgba(20,12,6,0.1)' : 'rgba(255,240,215,0.07)';
      pen.fillRect(hash(i + 7) * w, hash(i + 1607) * h, 1 + 4 * hash(i + 91), 1 + 2 * hash(i + 191));
    }
    for (let i = 0; i < 10; i += 1) {
      const [x, y] = [hash(i + 300) * w, hash(i + 330) * h];
      const rub = pen.createRadialGradient(x, y, 0, x, y, 16 + 40 * hash(i + 360));
      rub.addColorStop(0, i % 3 ? 'rgba(255,235,200,0.16)' : 'rgba(30,18,10,0.22)');
      rub.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = rub;
      pen.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 34; i += 1) {
      const [x, y] = [hash(i + 500) * w, hash(i + 540) * h];
      const long = 14 + 46 * hash(i + 580);
      const way = (hash(i + 620) - 0.5) * 1.6;
      const bow = 8 * (hash(i + 700) - 0.5);
      for (const [dy, ink, width] of [[0, 'rgba(14,8,4,0.55)', 1.4 + 1.6 * hash(i + 660)], [-2, 'rgba(255,238,210,0.2)', 1]]) {
        pen.strokeStyle = ink;
        pen.lineWidth = width;
        pen.beginPath();
        pen.moveTo(x, y + dy);
        pen.quadraticCurveTo(x + long * 0.5, y + dy + long * way * 0.5 + bow, x + long, y + dy + long * way);
        pen.stroke();
      }
    }
  };
}

// The seat's long cushion, a tile of it for each of its ten panels: leather a little paler in the
// middle, darker to its stitched seams at either side.
function seatPanel(pen, w, h) {
  leather('#75685A')(pen, w, h);
  const g = pen.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(16,10,6,0.75)');
  g.addColorStop(0.08, 'rgba(16,10,6,0.25)');
  g.addColorStop(0.5, 'rgba(255,236,205,0.12)');
  g.addColorStop(0.92, 'rgba(16,10,6,0.25)');
  g.addColorStop(1, 'rgba(16,10,6,0.75)');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(220,200,170,0.4)';
  for (let y = 3; y < h; y += 8) {
    pen.fillRect(w * 0.05, y, 1.5, 4);
    pen.fillRect(w * 0.95 - 1.5, y, 1.5, 4);
  }
}

// The control strip over the couch's back (26): grey plates of switches and small lamps, a
// louvred vent, a black box of keys.
function controlStrip(pen, w, h) {
  pen.fillStyle = '#2A2C2F';
  pen.fillRect(0, 0, w, h);
  const plates = [[0.01, 0.2], [0.22, 0.2], [0.43, 0.16], [0.6, 0.2], [0.81, 0.18]];
  plates.forEach(([x, wide], i) => {
    pen.fillStyle = i === 2 ? '#141516' : '#45484C';
    pen.fillRect(x * w, h * 0.12, wide * w, h * 0.76);
    if (i === 2) {
      pen.fillStyle = '#3C3F43';
      for (let k = 0; k < 7; k += 1) pen.fillRect(x * w + 4, h * (0.18 + k * 0.095), wide * w - 8, h * 0.05);
      return;
    }
    for (let k = 0; k < 8; k += 1) {
      const kx = x * w + 8 + (k % 4) * ((wide * w - 16) / 4);
      const ky = h * (0.25 + Math.floor(k / 4) * 0.3);
      const lit = hash(i * 13 + k) < 0.4;
      pen.fillStyle = lit ? ['#FF4A3A', '#F2F2EA', '#FFB040', '#7AC8FF'][Math.floor(hash(i + k * 3) * 4)] : '#1E2022';
      pen.fillRect(kx, ky, 12, 10);
    }
    pen.fillStyle = '#C8CCD0';
    pen.fillRect(x * w + 8, h * 0.78, wide * w * 0.5, 3);
  });
}

// The green-screened console (25): a black face with big square keys in white, pale blue, blue
// and red to the left, and two green screens to the right with their traces and lines of text.
function consoleFace(pen, w, h) {
  pen.fillStyle = '#0B0C0D';
  pen.fillRect(0, 0, w, h);
  const inks = ['#F0F0EA', '#9CC8F0', '#2A50C8', '#D8342A', '#F0F0EA', '#6A6E72'];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 6; c += 1) {
      const k = r * 6 + c;
      pen.fillStyle = inks[Math.floor(hash(k * 2.7) * inks.length)];
      pen.fillRect(w * (0.03 + c * 0.068), h * (0.14 + r * 0.27), w * 0.052, h * 0.19);
    }
  }
  for (const [x0, x1] of [[0.47, 0.72], [0.74, 0.98]]) {
    pen.fillStyle = '#1A1C1E';
    pen.fillRect(w * x0, h * 0.06, w * (x1 - x0), h * 0.88);
    const [sx, sy, sw, sh] = [w * x0 + 10, h * 0.12, w * (x1 - x0) - 20, h * 0.76];
    const g = pen.createRadialGradient(sx + sw / 2, sy + sh / 2, 4, sx + sw / 2, sy + sh / 2, sw * 0.7);
    g.addColorStop(0, '#2EC85A');
    g.addColorStop(1, '#0E5A24');
    pen.fillStyle = g;
    pen.fillRect(sx, sy, sw, sh);
    pen.fillStyle = 'rgba(0,30,8,0.35)';
    for (let y = sy; y < sy + sh; y += 4) pen.fillRect(sx, y, sw, 1);
    pen.strokeStyle = '#B8FFC8';
    pen.lineWidth = 2;
    for (let k = 1; k < 4; k += 1) {
      pen.beginPath();
      pen.moveTo(sx + (sw * k) / 4, sy);
      pen.lineTo(sx + (sw * k) / 4, sy + sh);
      pen.stroke();
    }
    pen.fillStyle = '#D8FFE0';
    for (let k = 0; k < 6; k += 1) pen.fillRect(sx + 8, sy + 10 + k * (sh / 7), sw * (0.25 + 0.5 * hash(k + x0 * 9)), 4);
  }
}

// The engineering station's panel (31): black, lined in thin tan, with rows of white, orange and
// purple lamps, purple and white squares, two round lamps, a white strip of dials, a recess for
// the screen of sessions and a place for the round scope. The canvas is 2 m by 0.94 m.
const STATION = { w: 2.0, h: 0.94, screen: [540, 154, 202, 139], scope: [800, 170] };  // the panel and its scope and readout, in pixels
function stationPanel(pen, w, h) {
  pen.fillStyle = '#0B0A09';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(60,54,46,0.35)' : 'rgba(120,110,96,0.25)';
    pen.fillRect(w * hash(i + 3.3), h * hash(i + 91.7), 1 + 9 * hash(i + 17.1), 1);
  }
  pen.strokeStyle = '#A88C5E';
  pen.lineWidth = 2;
  const boxes = [[14, 14, 360, h - 28], [150, 70, 222, 150], [150, 300, 222, 150], [380, 14, 330, h - 28], [720, 14, 290, h - 28], [870, 70, 120, 300]];
  for (const [x, y, bw, bh] of boxes) pen.strokeRect(x, y, bw, bh);
  // Two round lamps up the left and a column of squares.
  for (const [x, y, ink] of [[50, 50, '#E8624A'], [104, 50, '#E8846A']]) {
    const g = pen.createRadialGradient(x, y, 2, x, y, 20);
    g.addColorStop(0, '#FFD8C8');
    g.addColorStop(1, ink);
    pen.fillStyle = g;
    pen.beginPath();
    pen.arc(x, y, 20, 0, TAU);
    pen.fill();
  }
  for (let k = 0; k < 9; k += 1) {
    pen.fillStyle = k % 3 === 0 ? '#8A5CE8' : '#E8E8E4';
    pen.fillRect(100, 96 + k * 36, 26, 28);
  }
  // Rows of lamps.
  const dots = (x0, x1, y, seed) => {
    for (let x = x0; x < x1; x += 13) {
      const k = hash(seed + x * 0.37);
      if (k < 0.25) continue;
      pen.fillStyle = k < 0.55 ? '#FFB070' : k < 0.8 ? '#F4F4EE' : '#9A7CFF';
      pen.beginPath();
      pen.arc(x, y, 3.5, 0, TAU);
      pen.fill();
    }
  };
  dots(162, 362, 100, 1);
  dots(162, 362, 190, 2);
  for (let x = 170; x < 362; x += 30) {
    pen.strokeStyle = '#3A3C40';
    pen.beginPath();
    pen.arc(x, 145, 8, 0, TAU);
    pen.stroke();
  }
  pen.fillStyle = '#E4E4DE';
  pen.fillRect(150, 236, 222, 48);
  pen.strokeStyle = '#4A4A46';
  for (let x = 176; x < 372; x += 52) {
    pen.beginPath();
    pen.arc(x, 260, 10, 0, TAU);
    pen.stroke();
  }
  for (let r = 0; r < 4; r += 1) dots(162, 362, 322 + r * 34, 10 + r);
  // Under the screen: two round white lamps and rows of lamps.
  for (const x of [420, 460]) {
    pen.fillStyle = '#DDE8F4';
    pen.beginPath();
    pen.arc(x, 300, 15, 0, TAU);
    pen.fill();
  }
  for (let r = 0; r < 3; r += 1) dots(400, 700, 350 + r * 34, 20 + r);
  // The right: squares down the side of the scope, and a row of lamps under it.
  for (let k = 0; k < 8; k += 1) {
    pen.fillStyle = k % 2 ? '#8A5CE8' : '#E8E8E4';
    pen.fillRect(k % 3 === 2 ? 948 : 910, 84 + k * 34, 26, 26);
  }
  for (let r = 0; r < 2; r += 1) dots(740, 860, 380 + r * 34, 30 + r);
  for (let k = 0; k < 4; k += 1) {
    pen.fillStyle = k % 2 ? '#E8E8E4' : '#8A5CE8';
    pen.fillRect(760 + k * 30, 300, 24, 24);
  }
  // The recess the screen of sessions is set in.
  const [sx, sy, sw, sh] = STATION.screen;
  pen.fillStyle = '#1C1E21';
  pen.fillRect(sx - sw / 2 - 10, sy - sh / 2 - 10, sw + 20, sh + 20);
}

// The dark upper bay over the station: three tall rounded panels.
function upperBay(pen, w, h) {
  pen.fillStyle = '#1D1A17';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 4; k += 1) {
    pen.fillStyle = k === 3 ? '#2A2622' : '#36312C';
    const x = w * (0.32 + k * 0.17);
    pen.fillRect(x, h * 0.08, w * 0.15, h * 0.84);
    pen.fillStyle = 'rgba(255,255,255,0.08)';
    pen.fillRect(x, h * 0.08, w * 0.15, 3);
  }
}

// The barrels' staves (26, 29): pale grey wood, dark joins, rust run down from the hoops.
// A stack of louvres in a dark frame: slats lit along their top edge over the dark gaps between.
function louvres(pen, w, h) {
  pen.fillStyle = '#26231F';
  pen.fillRect(0, 0, w, h);
  const rows = 14;
  for (let k = 0; k < rows; k += 1) {
    const y = 8 + (k * (h - 16)) / rows;
    pen.fillStyle = '#6A655D';
    pen.fillRect(6, y, w - 12, 9);
    pen.fillStyle = '#8C867C';
    pen.fillRect(6, y, w - 12, 2);
    pen.fillStyle = '#141210';
    pen.fillRect(6, y + 9, w - 12, 3);
  }
}

function staves(pen, w, h) {
  pen.fillStyle = '#7E7C76';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 16; k += 1) {
    const shade = 128 + Math.round(hash(k + 4) * 26);
    pen.fillStyle = `rgb(${shade},${shade - 3},${shade - 10})`;
    pen.fillRect((k * w) / 16 + 2, 0, w / 16 - 4, h);
  }
  for (let k = 0; k < 12; k += 1) {
    const x = w * hash(k + 40);
    const g = pen.createLinearGradient(0, h * 0.2, 0, h * (0.5 + 0.4 * hash(k)));
    g.addColorStop(0, 'rgba(110,72,40,0.35)');
    g.addColorStop(1, 'rgba(110,72,40,0)');
    pen.fillStyle = g;
    pen.fillRect(x, h * 0.2, 3 + 5 * hash(k + 3), h * 0.7);
  }
}

// The panel of switches and lamps on the engineering station's desk.
function switches(pen, w, h) {
  pen.fillStyle = '#1E2023';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 3; i += 1) {
    pen.fillStyle = '#2E3236';
    pen.fillRect(8 + (i * w) / 3, 8, w / 3 - 16, h - 16);
  }
  const colours = ['#FF5A3A', '#FFB23A', '#9A7CFF', '#F2EEDC'];
  for (let i = 0; i < 60; i += 1) {
    const x = 18 + (i % 15) * ((w - 36) / 15);
    const y = 18 + Math.floor(i / 15) * ((h - 36) / 4);
    if (hash(i * 2.1) < 0.45) {
      pen.fillStyle = colours[Math.floor(hash(i * 3.3) * colours.length)];
      pen.fillRect(x, y, 10, 7);
    } else {
      pen.fillStyle = '#BFC3C8';
      pen.fillRect(x + 3, y - 2, 4, 12);
      pen.fillStyle = '#0E0F10';
      pen.fillRect(x, y + 8, 10, 3);
    }
  }
}

// The dejarik board as the game stands: grey cells in rings round the middle, pale and dark by
// turns (26), each lit from below so it glows at its heart, the rim of small keys round them lit
// in the colour of whoever is to move (or of how the game ended), and over the cells the owner's
// chosen piece, where it can go, and the last move made. The canvas lies on the table with x
// across it and z down it, as the room's are.
const KEY_INK = { win: '#7CFF9A', loss: '#FF5A4A', drawn: '#F2EEDC' };
function paintBoard(pen, w, h, game) {
  const c = w / 2;
  const scale = c / FACE;
  const P = (r, a) => [c + r * scale * Math.sin(a), c + r * scale * Math.cos(a)];
  const sector = (r0, r1, a0, a1) => {
    pen.beginPath();
    for (let k = 0; k <= 8; k += 1) pen.lineTo(...P(r1, a0 + ((a1 - a0) * k) / 8));
    for (let k = 8; k >= 0; k -= 1) pen.lineTo(...P(r0, a0 + ((a1 - a0) * k) / 8));
    pen.closePath();
  };
  const cellPath = (cell) => {
    if (cell === 0) {
      pen.beginPath();
      pen.arc(c, c, RINGS[1] * scale, 0, TAU);
      return;
    }
    const i = (cell - 1) % 12;
    const [r0, r1] = cell <= 12 ? [RINGS[1], RINGS[2]] : [RINGS[2], RINGS[3]];
    sector(r0, r1, (i / 12) * TAU, ((i + 1) / 12) * TAU);
  };
  pen.fillStyle = '#060708';
  pen.fillRect(0, 0, w, h);
  // The cells, each with its light from below.
  for (let cell = 0; cell < 25; cell += 1) {
    const pale = cell === 0 ? false : ((cell - 1) % 12 + (cell <= 12 ? 1 : 0)) % 2 === 0;
    const [x, y] = cellAt(cell).map((v) => c + v * scale);
    const lit = pen.createRadialGradient(x, y, 0, x, y, (cell === 0 ? RINGS[1] : 0.13) * scale);
    lit.addColorStop(0, pale ? '#545359' : '#25242A');
    lit.addColorStop(0.6, pale ? '#47474C' : '#1E1E23');
    lit.addColorStop(1, pale ? '#38383D' : '#141419');
    cellPath(cell);
    pen.fillStyle = lit;
    pen.fill();
  }
  // The lines between the cells.
  pen.strokeStyle = '#08090A';
  pen.lineWidth = 4;
  for (let cell = 0; cell < 25; cell += 1) {
    cellPath(cell);
    pen.stroke();
  }
  for (const piece of game.pieces) {
    if (piece.taken) continue;
    const [x, y] = cellAt(piece.cell).map((v) => c + v * scale);
    const light = pen.createRadialGradient(x, y, 0, x, y, scale * 0.104);
    light.addColorStop(0, piece.side ? 'rgba(245,171,84,0.33)' : 'rgba(123,214,236,0.33)');
    light.addColorStop(0.48, piece.side ? 'rgba(220,122,49,0.14)' : 'rgba(68,172,223,0.14)');
    light.addColorStop(1, 'rgba(100,145,175,0)');
    pen.fillStyle = light;
    pen.fillRect(x - 0.11 * scale, y - 0.11 * scale, 0.22 * scale, 0.22 * scale);
  }
  // The rim and its keys.
  pen.beginPath();
  pen.arc(c, c, FACE * scale, 0, TAU);
  pen.arc(c, c, RINGS[3] * scale + 2, 0, TAU, true);
  pen.fillStyle = '#1C1F22';
  pen.fill();
  const yours = game.phase === 'yours' || game.moving?.side === 0;
  const ink = game.result ? KEY_INK[game.result] : yours ? '#42616A' : '#695843';
  for (let i = 0; i < 24; i += 1) {
    const [x, y] = P((RINGS[3] + FACE) / 2, ((i + 0.5) / 24) * TAU);
    pen.fillStyle = i % 2 && !game.result ? '#3A3F44' : ink;
    pen.fillRect(x - 6, y - 6, 12, 12);
  }
  // The last move, in the mover's colour: where it came from and where it went.
  if (game.last) {
    pen.lineWidth = 5;
    pen.strokeStyle = SIDE_INK[game.last.side];
    for (const cell of [game.last.from, game.last.to]) {
      cellPath(cell);
      pen.stroke();
    }
  }
  // The owner's chosen piece, and the cells it can go to: green for a step, red for a take.
  if (game.selected >= 0) {
    cellPath(game.pieces[game.selected].cell);
    pen.fillStyle = 'rgba(56, 216, 255, 0.55)';
    pen.fill();
    for (const move of game.legal) {
      const [x, y] = cellAt(move.to).map((v) => c + v * scale);
      cellPath(move.to);
      pen.lineWidth = 6;
      pen.strokeStyle = move.take >= 0 ? '#FF5A4A' : '#7CFF9A';
      pen.stroke();
      pen.beginPath();
      pen.arc(x, y, 9, 0, TAU);
      pen.fillStyle = move.take >= 0 ? '#FF5A4A' : '#7CFF9A';
      pen.fill();
    }
  }
}

// The banner over the table when a game ends.
function paintBanner(pen, w, h, result) {
  pen.clearRect(0, 0, w, h);
  if (!result) return;
  const words = { win: 'YOU WIN', loss: 'THE SHIP WINS', drawn: 'A DRAWN GAME' }[result];
  const ink = KEY_INK[result];
  pen.fillStyle = 'rgba(4, 10, 14, 0.55)';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = ink;
  pen.lineWidth = 4;
  pen.strokeRect(4, 4, w - 8, h - 8);
  pen.font = fitFont(pen, words, w - 40, 64, '"Courier New", monospace', 700);
  pen.fillStyle = ink;
  pen.textAlign = 'center';
  pen.fillText(words, w / 2, h * 0.58);
  text(pen, 'Click the board for a new game', w / 2, h * 0.86, { font: '700 18px "Courier New", monospace', color: '#CFEFD8', align: 'center' });
  pen.textAlign = 'left';
}

const STATUS_INK = { blocked: '#FF5A4A', working: '#FFB23A', done: '#7CFF9A', idle: '#A9B2A0' };
const STATUS_WORD = { blocked: 'NEEDS YOU', working: 'WORKING', done: 'FINISHED', idle: 'STANDING BY' };

// The station's screen: the space's sessions, one to a row, or the empty ship's line.
function paintSessions(pen, w, h, sessions, empty, blink = false) {
  // A green tube: dark green, brighter to its middle, a faint graticule and scan lines.
  const tube = pen.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.62);
  tube.addColorStop(0, '#0E3A1C');
  tube.addColorStop(1, '#03100A');
  pen.fillStyle = tube;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(90,220,130,0.08)';
  for (let x = 32; x < w; x += 32) pen.fillRect(x, 0, 1.5, h);
  for (let y = 32; y < h; y += 32) pen.fillRect(0, y, w, 1.5);
  pen.fillStyle = 'rgba(120,255,160,0.05)';
  for (let y = 0; y < h; y += 4) pen.fillRect(0, y, w, 1);
  pen.strokeStyle = '#2E6B44';
  pen.lineWidth = 3;
  pen.strokeRect(6, 6, w - 12, h - 12);
  pen.font = fitFont(pen, 'SESSIONS ABOARD', w - 44, 26, '"Courier New", monospace', 700, 2);
  pen.letterSpacing = '2px';
  pen.fillStyle = '#FFB23A';
  pen.fillText('SESSIONS ABOARD', 22, 44);
  pen.letterSpacing = '0px';
  pen.fillStyle = '#2E6B44';
  pen.fillRect(22, 56, w - 44, 2);
  if (empty || !sessions.length) {
    const line = empty ? 'No space yet: press Shift N' : 'No sessions';
    pen.font = fitFont(pen, line, w - 60, 30, '"Courier New", monospace', 700);
    pen.fillStyle = '#7CFF9A';
    pen.textAlign = 'center';
    pen.fillText(line, w / 2, h / 2 + 20);
    pen.textAlign = 'left';
    return;
  }
  // Each session's name alone on a line across the whole screen, its state under it; the rows
  // share the screen's height between however many there are. A waiting row blinks while `blink`.
  const rows = Math.min(sessions.length, 5);
  const tall = Math.min(110, (h - 76) / rows);
  const size = Math.max(18, Math.min(34, Math.round(tall * 0.42)));
  sessions.slice(0, rows).forEach((entry, i) => {
    const top = 70 + i * tall;
    const ink = STATUS_INK[entry.status] ?? '#A9B2A0';
    const hidden = blink && entry.status === 'blocked';
    pen.fillStyle = hidden ? '#3A0E0A' : ink;
    pen.fillRect(24, top + tall * 0.12, 8, tall * 0.76);
    if (hidden) return;
    const name = `${i + 1} ${entry.name}`;
    pen.font = fitFont(pen, name, w - 70, size, '"Courier New", monospace', 700);
    pen.fillStyle = '#CFEFD8';
    pen.textAlign = 'left';
    pen.fillText(name, 44, top + tall * 0.5);
    const word = STATUS_WORD[entry.status] ?? String(entry.status ?? '').toUpperCase();
    pen.font = fitFont(pen, word, w - 70, Math.round(size * 0.65), '"Courier New", monospace', 700);
    pen.fillStyle = ink;
    pen.fillText(word, 44, top + tall * 0.5 + Math.round(size * 0.9));
  });
  if (sessions.length > rows) text(pen, `+${sessions.length - rows} more`, w - 24, h - 14, { font: '700 16px "Courier New", monospace', color: '#7CFF9A', align: 'right' });
}

// The remote's shell: pale grey metal, dimpled all over in rows.
function dimples(pen, w, h) {
  pen.fillStyle = '#A9ACB0';
  pen.fillRect(0, 0, w, h);
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 16; col += 1) {
      const [x, y] = [(col + (row % 2) * 0.5) * (w / 16), (row + 0.5) * (h / 8)];
      pen.fillStyle = '#7E8185';
      pen.beginPath();
      pen.arc(x, y, 4, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = '#C9CCD0';
      pen.beginPath();
      pen.arc(x + 1, y + 1.5, 2, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

///////////////
// The hologram pieces
///////////////

// The table projects eight organic silhouettes (27). Their bodies catch light from the alcove,
// and the tint of the projection distinguishes the two sides.
function creature(index) {
  const shapes = [];
  let pigment = 0;
  const part = (geometry, x, y, z, sx, sy, sz, rx = 0, rz = 0, ry = 0) => {
    const g = geometry.toNonIndexed();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    shapes.push({ geometry: g, pigment });
  };
  const blob = new THREE.SphereGeometry(1, 8, 6);
  const hide = blob.clone();
  const skin = hide.attributes.position;
  for (let i = 0; i < skin.count; i += 1) {
    const [x, y, z] = [skin.getX(i), skin.getY(i), skin.getZ(i)];
    const grain = Math.sin(13 * x + 9 * z) * Math.cos(12 * y - 4 * z);
    const rib = Math.cos(21 * y + 4 * x * x);
    const relief = 1 + grain * 0.11 + rib * 0.06;
    skin.setXYZ(i, x * relief, y, z * relief);
  }
  hide.computeVertexNormals();
  const taper = (knots, sides = 6) => {
    const curve = new THREE.CatmullRomCurve3(knots.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const segments = (knots.length - 1) * 3;
    const tube = new THREE.TubeGeometry(curve, segments, 1, sides, false);
    const points = tube.attributes.position;
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const k = Math.min(knots.length - 2, Math.floor(t * (knots.length - 1)));
      const r = THREE.MathUtils.lerp(knots[k][3], knots[k + 1][3], t * (knots.length - 1) - k);
      const centre = curve.getPointAt(t);
      for (let j = 0; j <= sides; j += 1) {
        const index = i * (sides + 1) + j;
        points.setXYZ(index, centre.x + r * (points.getX(index) - centre.x),
          centre.y + r * (points.getY(index) - centre.y), centre.z + r * (points.getZ(index) - centre.z));
      }
    }
    tube.computeVertexNormals();
    part(tube, 0, 0, 0, 1, 1, 1);
    tube.dispose();
  };
  // Muscles taper through the elbow or knee, with a bend in the resting shape.
  const limb = new THREE.LatheGeometry([
    [0, -0.53], [0.56, -0.49], [0.83, -0.32], [0.71, -0.04], [0.9, 0.19], [0.94, 0.37], [0.60, 0.50], [0, 0.53],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 7);
  const vertices = limb.attributes.position;
  for (let i = 0; i < vertices.count; i += 1) vertices.setZ(i, vertices.getZ(i) + 0.7 * Math.cos(vertices.getY(i) * Math.PI));
  limb.computeVertexNormals();
  const horn = new THREE.ConeGeometry(1, 1, 7);
  if (index === 0) {
    // Kintan strider: a hulking biped, a great hunched back and shoulders, a small head carried
    // low in front, long heavy arms ending in fists, thick bent legs and a short tail.
    part(hide, 0, 0.099, 0.018, 0.036, 0.061, 0.047, 0.61, -0.16);
    part(hide, -0.011, 0.144, 0.005, 0.059, 0.032, 0.044, -0.12, -0.07);
    for (let i = 0; i < 3; i += 1) part(horn, -0.003 + i * 0.004, 0.171 - i * 0.01,
      0.013 + i * 0.016, 0.013, 0.026 - i * 0.004, 0.011, 0.27);
    part(blob, 0, 0.125, -0.047, 0.018, 0.019, 0.019);
    taper([[-0.041, 0.153, 0.017, 0.027], [-0.068, 0.094, 0.029, 0.019],
      [-0.085, 0.051, -0.015, 0.021], [-0.079, 0.035, -0.039, 0.012], [-0.072, 0.035, -0.048, 0.001]]);
    taper([[0.046, 0.153, 0.009, 0.027], [0.076, 0.115, -0.019, 0.018],
      [0.080, 0.136, -0.058, 0.020], [0.072, 0.148, -0.069, 0.001]]);
    taper([[-0.022, 0.076, 0.022, 0.023], [-0.04, 0.048, -0.013, 0.019],
      [-0.038, 0.017, 0.008, 0.013], [-0.045, 0.008, -0.02, 0.007]]);
    taper([[0.018, 0.076, 0.026, 0.021], [0.036, 0.053, 0.042, 0.017],
      [0.04, 0.018, 0.032, 0.011], [0.048, 0.008, 0.009, 0.006]]);
    part(horn, 0, 0.051, 0.055, 0.011, 0.046, 0.012, 1.25);
  } else if (index === 1) {
    // Ghhhk: a low beast under a humped, ribbed shell, its head thrust forward and down, splayed
    // legs along its sides.
    part(blob, 0, 0.05, 0.006, 0.042, 0.03, 0.044);
    for (let k = 0; k < 4; k += 1) part(blob, 0, 0.074 + 0.004 * Math.sin(k), -0.02 + k * 0.016, 0.07, 0.006, 0.006);
    part(blob, 0, 0.038, -0.046, 0.017, 0.013, 0.018);
    part(horn, 0, 0.03, -0.066, 0.006, 0.02, 0.006, -Math.PI / 2);
    for (const s of [-1, 1]) {
      for (const z of [-0.026, 0.004, 0.032]) part(limb, s * 0.046, 0.022, z, 0.004, 0.046, 0.004, 0, s * 0.8);
    }
  } else if (index === 2) {
    // Houjix: squat and broad, a wide jawed head on a short neck, short thick limbs.
    part(blob, 0, 0.044, 0.014, 0.034, 0.033, 0.054, 0.31);
    part(blob, 0, 0.076, 0.027, 0.026, 0.020, 0.034, 0.64);
    taper([[0, 0.043, 0.052, 0.017], [0.013, 0.028, 0.089, 0.009], [0.038, 0.015, 0.104, 0.001]]);
    part(blob, 0, 0.082, -0.03, 0.03, 0.018, 0.022);
    part(blob, 0, 0.066, -0.044, 0.044, 0.008, 0.024, 0.25);
    for (const s of [-1, 1]) {
      part(limb, s * 0.028, 0.016, 0.01, 0.012, 0.032, 0.012);
      taper([[s * 0.025, 0.057, -0.014, 0.012], [s * 0.048, 0.037, -0.022, 0.01],
        [s * 0.046, 0.015, -0.062, 0.009], [s * 0.033, 0.008, -0.067, 0.001]]);
      part(horn, s * 0.024, 0.078, -0.045, 0.007, 0.032, 0.007, -0.95, s * 0.61);
    }
  } else if (index === 3) {
    // K'lor'slug: a segmented slug reared up and curling back, two small arms, a head with two
    // mandibles, its tail curled on the board.
    const curl = [[0.042, 0.009, 0.027, 0.001], [0.022, 0.011, 0.05, 0.01],
      [-0.012, 0.016, 0.036, 0.021], [-0.021, 0.054, 0.009, 0.017],
      [-0.016, 0.099, -0.006, 0.014], [0, 0.128, 0.004, 0.017], [0.005, 0.137, -0.012, 0.013]];
    taper(curl, 8);
    part(blob, 0.005, 0.137, -0.01, 0.023, 0.018, 0.025, -0.2);
    for (const s of [-1, 1]) {
      part(horn, s * 0.008, 0.132, -0.018, 0.004, 0.018, 0.004, -1.3, s * 0.3);
      part(limb, s * 0.018, 0.084, -0.016, 0.003, 0.028, 0.003, -0.8, s * 0.5);
    }
  } else if (index === 4) {
    // Mantellian savrip: hunched forward, long arms reaching down to its knuckles, a long snouted
    // head low on its shoulders, short bent legs.
    part(hide, -0.007, 0.078, 0.013, 0.034, 0.033, 0.053, 0.96, 0.17);
    part(hide, 0.015, 0.078, -0.046, 0.018, 0.014, 0.034, -0.25);
    part(blob, 0.015, 0.063, -0.062, 0.016, 0.005, 0.021, 0.38);
    taper([[0.002, 0.071, 0.047, 0.014], [0.011, 0.066, 0.084, 0.011],
      [0.035, 0.085, 0.10, 0.006], [0.044, 0.10, 0.094, 0.001]]);
    for (const s of [-1, 1]) {
      const z = s > 0 ? -0.072 : -0.036;
      taper([[s * 0.025, 0.1, -0.015, 0.02], [s * 0.053, 0.058, z, 0.012],
        [s * 0.051, 0.009, z - 0.021, 0.011], [s * 0.043, 0.008, z - 0.035, 0.002]]);
      part(limb, s * 0.022, 0.024, 0.038 - s * 0.014, 0.016, 0.054, 0.017, -0.4, -s * 0.28);
      for (let j = 0; j < 3; j += 1) part(horn, s * (0.019 + j * 0.005), 0.107 - j * 0.009,
        0.038 + j * 0.008, 0.006, 0.025 - j * 0.004, 0.009, 0.35, -s * 0.59);
    }
  } else if (index === 5) {
    // Grimtaash: a bony creature, a thin spine and ribcage, a spiked skull, long thin limbs, one
    // arm raised.
    part(limb, 0, 0.085, 0, 0.006, 0.07, 0.006);
    for (let k = 0; k < 4; k += 1) part(blob, 0, 0.085 + k * 0.011, 0.003, 0.018 + k * 0.002, 0.0036, 0.011);
    part(blob, 0, 0.142, -0.004, 0.012, 0.012, 0.012);
    for (const [x, z] of [[0, 0], [-0.01, 0.006], [0.01, 0.006]]) part(horn, x, 0.16, z, 0.003, 0.02, 0.003);
    taper([[-0.009, 0.069, 0.008, 0.006], [-0.025, 0.04, -0.012, 0.004], [-0.024, 0.006, 0.004, 0.004], [-0.029, 0.005, -0.012, 0.002]], 5);
    taper([[0.009, 0.067, 0.008, 0.006], [0.019, 0.03, 0.037, 0.004], [0.031, 0.008, 0.041, 0.003]], 5);
    taper([[-0.015, 0.119, 0.005, 0.006], [-0.036, 0.094, 0.006, 0.004], [-0.055, 0.106, -0.023, 0.003]], 5);
    taper([[0.019, 0.118, 0.004, 0.006], [0.039, 0.138, -0.012, 0.004], [0.035, 0.175, -0.014, 0.004]], 5);
  } else if (index === 6) {
    // Ng'ok: a heavy four-footed beast, a low head with two horns swept forward, a ridge down
    // its back.
    part(blob, 0, 0.06, 0.008, 0.028, 0.026, 0.046);
    part(blob, 0, 0.066, -0.046, 0.018, 0.017, 0.02);
    part(blob, 0, 0.088, 0.008, 0.006, 0.01, 0.06);
    for (const s of [-1, 1]) {
      part(horn, s * 0.014, 0.08, -0.064, 0.005, 0.034, 0.005, -1.1, s * -0.4);
      taper([[s * 0.019, 0.062, -0.017, 0.014], [s * 0.041, 0.036, -0.023 + s * 0.012, 0.009],
        [s * 0.049, 0.011, -0.047 + s * 0.012, 0.007], [s * 0.05, 0.008, -0.057 + s * 0.012, 0.004]], 5);
      taper([[s * 0.02, 0.055, 0.038, 0.013], [s * 0.035, 0.028, 0.058, 0.009],
        [s * 0.037, 0.009, 0.041, 0.007]], 5);
    }
  } else {
    // Monnok: a bulky upright brute, a great head with a crest, thick arms hanging, thick legs.
    part(hide, -0.008, 0.089, 0.007, 0.031, 0.038, 0.024, 0.12, -0.19);
    part(hide, 0.009, 0.125, 0.005, 0.037, 0.019, 0.022, 0.32, -0.11);
    for (let k = 0; k < 4; k += 1) part(blob, 0.014 + k * 0.007, 0.129 - k * 0.013,
      -0.015, 0.015, 0.008, 0.012, 0, 0.45);
    part(blob, 0.01, 0.145, -0.012, 0.017, 0.022, 0.018, 0, -0.2);
    for (const side of [-1, 1]) {
      taper([[0.01 + side * 0.012, 0.149, -0.003, 0.006], [0.015 + side * 0.019, 0.179, 0.007, 0.005],
        [0.018 + side * 0.023, 0.189, 0.021, 0.001]]);
    }
    for (const s of [-1, 1]) {
      const wrist = s > 0 ? [0.046, 0.116, -0.061, 0.01] : [-0.073, 0.071, -0.048, 0.01];
      taper([[s * 0.021, 0.122, 0.002, 0.014], [s * 0.058, 0.084, -0.012, 0.012], wrist,
        [wrist[0] + s * 0.006, wrist[1] + 0.008, wrist[2] - 0.006, 0.002]]);
      const stride = s * 0.028;
      taper([[s * 0.016, 0.072, 0.002, 0.014], [s * 0.034, 0.039, stride, 0.01],
        [s * 0.052, 0.012, stride + 0.012, 0.008], [s * 0.058, 0.006, stride - 0.007, 0.003]]);
    }
  }
  const faces = [[0, 0.128, -0.057, 0.01], [0, 0.044, -0.054, 0.01], [0, 0.086, -0.046, 0.022],
    [0.005, 0.143, -0.029, 0.013], [0.015, 0.084, -0.067, 0.013], [0, 0.145, -0.013, 0.007],
    [0, 0.069, -0.06, 0.012], [0.01, 0.15, -0.025, 0.011]];
  const [fx, fy, fz, spread] = faces[index];
  const detail = new THREE.SphereGeometry(1, 7, 4);
  for (const side of [-1, 1]) {
    pigment = -1;
    part(detail, fx + side * spread, fy, fz, 0.006, 0.0047, 0.0047);
    pigment = 1;
    part(detail, fx + side * spread, fy, fz - 0.0033, 0.0025, 0.0024, 0.0018);
    part(detail, fx + side * spread, fy + 0.006, fz + 0.001, 0.009, 0.004, 0.0048, 0, side * 0.26);
    if (index === 0 || index === 2 || index === 4 || index === 7) {
      pigment = -1;
      part(detail, fx + side * spread * 0.55, fy - 0.009, fz - 0.004, 0.0036, 0.0025, 0.0023);
      pigment = 1;
      part(horn, fx + side * spread * 0.91, fy - 0.016, fz - 0.008, 0.0024, 0.009, 0.0028, 0.25, side * 0.34);
    }
  }
  pigment = -1;
  part(detail, fx, fy - 0.015, fz - (index === 4 ? 0.014 : 0.005), spread * 0.91, 0.0025, 0.0035, 0, -0.09);
  detail.dispose();
  hide.dispose();
  blob.dispose();
  limb.dispose();
  horn.dispose();
  const scale = [1.17, 1.14, 1.23, 1.17, 1.22, 1.27, 1.25, 1.18][index];
  const normals = [];
  const count = shapes.reduce((sum, { geometry }) => sum + geometry.attributes.position.count, 0);
  const position = new Float32Array(count * 3);
  const marks = new Int8Array(count);
  let k = 0;
  for (const { geometry: g, pigment } of shapes) {
    g.scale(scale, scale, scale);
    position.set(g.attributes.position.array, k * 3);
    normals.push(...g.attributes.normal.array);
    marks.fill(pigment, k / 3, (k + g.attributes.position.array.length) / 3);
    k += g.attributes.position.count;
    g.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  const { ink, side } = PIECES[index];
  const trace = new THREE.Color(side === 0 ? '#52B8DE' : '#EF9A4C');
  const body = new THREE.Color(ink).lerp(trace, 0.09);
  const glint = body.clone().lerp(trace, 0.12);
  const colours = new Float32Array(position.length);
  const tint = new THREE.Color();
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = [position[i], position[i + 1], position[i + 2]];
    const grain = index % 3;
    const coarse = Math.sin((120 + 39 * grain) * x + (35 + 25 * index) * y);
    const fine = Math.sin((171 + 38 * grain) * z - (117 + 21 * index) * y);
    const mottling = grain === 0 ? coarse * fine : grain === 1 ? Math.abs(coarse) * fine : 0.6 * coarse + 0.4 * fine;
    const mark = marks[i / 3];
    tint.copy(body).lerp(trace, 0.045).multiplyScalar((0.83 + 0.36 * mottling) * (1 + mark * 0.6));
    tint.toArray(colours, i);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const hologram = new THREE.MeshStandardMaterial({
    vertexColors: true, emissive: glint, emissiveIntensity: 0.21, roughness: 0.84, transparent: true, opacity: 0.9,
  });
  hologram.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 projectionPoint;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nprojectionPoint = position;');
    shader.fragmentShader = 'varying vec3 projectionPoint;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 grainPoint = projectionPoint * vec3(280.0, 355.0, 320.0);
      float scales = sin(grainPoint.x + sin(grainPoint.z)) * sin(grainPoint.y + cos(grainPoint.x));
      float folds = sin(grainPoint.y * 0.29 + sin(grainPoint.z * 0.43) * 2.4 + cos(grainPoint.x * 0.38));
      diffuseColor.rgb *= 0.75 + 0.20 * smoothstep(-0.5, 0.4, scales) + 0.20 * folds;
    `).replace('#include <opaque_fragment>', `
      float band = sin(projectionPoint.y * 960.0 + projectionPoint.z * 18.0);
      diffuseColor.a *= mix(0.975, 1.0, smoothstep(-0.32, 0.4, band));
      #include <opaque_fragment>
    `);
  };
  const piece = new THREE.Group();
  piece.add(new THREE.Mesh(geometry, hologram));
  return { piece, hologram };
}

///////////////
// The room
///////////////

// Machinery along a stretch of the dado: `at(s)` is the wall's foot [x, z] s metres along it, and
// `yaw(s)` the turn that faces out of it into the room. Boxes, vents and short pipes stand off
// it, each a few centimetres deep.
function dadoRun(add, kinds, at, yaw, long, seed) {
  for (let s = 0.1, i = 0; s < long - 0.25; i += 1) {
    const k = seed * 37 + i * 1.3;
    const w = 0.14 + 0.34 * hash(k);
    if (s + w > long - 0.08) break;
    const h = 0.12 + 0.48 * hash(k + 0.31);
    const d = 0.04 + 0.12 * hash(k + 0.73);
    const y = 0.08 + (DADO - 0.16 - h) * hash(k + 0.97);
    const [x, z] = at(s + w / 2);
    const ry = yaw(s + w / 2);
    const [ox, oz] = [Math.sin(ry), Math.cos(ry)];
    const m = kinds[Math.floor(hash(k + 1.37) * kinds.length)];
    add(new THREE.BoxGeometry(w, h, d), m, x + (ox * d) / 2, y + h / 2, z + (oz * d) / 2, ry);
    if (hash(k + 2.9) < 0.35) {
      // A louvred face on it.
      for (let v = 0; v < Math.min(6, Math.floor(h / 0.05)); v += 1) add(new THREE.BoxGeometry(w * 0.8, 0.012, 0.012), kinds[0], x + ox * (d + 0.006), y + 0.04 + v * 0.05, z + oz * (d + 0.006), ry);
    }
    if (hash(k + 4.1) < 0.3) {
      // A pipe up past it to the rail.
      const [px, pz] = at(s + w + 0.03);
      add(new THREE.CylinderGeometry(0.025, 0.025, DADO, 6), kinds[2], px + ox * 0.04, DADO / 2, pz + oz * 0.04);
    }
    s += w + 0.03 + 0.22 * hash(k + 2.1);
  }
}

export function build({ zones }) {
  const zone = zones.hold;
  const kit = batch();
  const { add, frame } = kit;
  const both = THREE.DoubleSide;
  const shared = surfaces();
  const bumped = (map, bump, o = {}) => new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: bump, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0.15, side: o.side ?? both });
  // The deck, ceiling and machinery runs fill most of the view and their painted shading reads
  // without relief, so they go without the bump map's cost (the hold's frame rate, 0.73 of the
  // corridor's with it).
  const mapped = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0.15, side: o.side ?? both });
  const mat = {
    deck: mapped(tile(256, 256, deckPlate, 1.15, 0.82), { rough: 0.5, metal: 0.45 }),
    grating: mapped(tile(256, 256, grating, 0.55), { metal: 0.35, rough: 0.6 }),
    dado: mapped(tile(512, 448, machinery(1), 1.2, DADO), { rough: 0.72, metal: 0.25 }),
    // Over the dado the walls are stamped plates, pipes and conduits to the ceiling, darker than
    // the dado; the pads are only round the doorway's arch (25, 29, 30).
    upper: mapped(tile(512, 448, machinery(2, 0.6), 1.3, HIGH - DADO - 0.05, DADO + 0.05), { rough: 0.72, metal: 0.3 }),
    ceiling: mapped(tile(256, 256, ceilingPanels, 1.0), { rough: 0.8, metal: 0.2 }),
    alcove: std('#3E3833', { rough: 0.82, metal: 0.12, side: both }),
    strip: panel(tile(512, 160, controlStrip, 0.9, 0.28, DADO + 0.03), 0.6, { side: both }),
    seat: mapped(tile(256, 128, seatPanel, 1 / 10, 1), { rough: 0.62, metal: 0 }),
    couch: mapped(tile(256, 256, leather('#5A4F44'), 0.5), { rough: 0.6, metal: 0 }),
    upholstery: mapped(tile(256, 256, leather('#7A6754'), 0.45), { rough: 0.46, metal: 0 }),
    upholsteryWorn: mapped(tile(256, 256, leather('#8E7D6A'), 0.45), { rough: 0.55, metal: 0 }),
    hoop: padding().hoop,
    hoopRing: padding().ring,
    lampPanel: shared.lampPanel,
    doorLamp: shared.doorLamp,
    rail: shared.frame.clone(),
    pipe: shared.pipe.clone(),
    conduit: shared.conduit.clone(),
    iron: shared.iron.clone(),
    grip: shared.grip.clone(),
    beam: std('#363738', { rough: 0.6, metal: 0.4, side: both }),
    dark: std('#202122', { rough: 0.66, metal: 0.3, side: both }),
    grey: std('#4A4C4F', { rough: 0.62, metal: 0.35, side: both }),
    steel: std('#8A8B8D', { rough: 0.4, metal: 0.6, flat: false, side: both }),
    rust: std('#5A3A2F', { rough: 0.55, metal: 0.45, flat: false, side: both }),
    bezel: std('#5A544C', { rough: 0.42, metal: 0.6, side: both }),
    silver: std('#C9C6C0', { rough: 0.35, metal: 0.5, flat: false }),
    hose: std('#3C3833', { rough: 0.55, metal: 0.2, flat: false }),
    helmet: std('#D9D5CA', { rough: 0.5, metal: 0.1, flat: false }),
    crate: std('#5E5F56', { rough: 0.75, metal: 0.25, side: both }),
    crateEdge: std('#3A3933', { rough: 0.7, metal: 0.35 }),
    drum: std('#665C4E', { rough: 0.6, metal: 0.4, flat: false }),
    barrel: bumped(canvasTex(256, 128, staves), 0.8, { rough: 0.9, metal: 0 }),
    louvre: bumped(canvasTex(64, 256, louvres), 1.2, { rough: 0.6, metal: 0.4 }),
    sack: std('#B0AEA1', { rough: 1, flat: false }),
    bin: std('#3C7A44', { rough: 0.6, flat: false }),
    white: std('#D8D8D2', { rough: 0.6, flat: false }),
    bronze: std('#6A5634', { rough: 0.45, metal: 0.6 }),
    tube: basic('#F4F8FF'),
    lamp: basic('#E6EEF8'),
    warm: basic('#FFE2B8'),
    red: basic('#FF4A2E'),
    amber: basic('#FFA640'),
  };
  mat.rail.color.set('#85878A');
  mat.pipe.color.set('#7A7B7E');
  mat.conduit.color.set('#434547');
  mat.iron.color.set('#3C3D3F');
  // Everything of metal is worn (wear.js): grime over all of it, darkest in the seams and low
  // down, paint chipped to bare metal where hands and boots reach; the deck, the metal and the
  // leather mirror a dim room of small warm lamps. The leather's creases stand off it in relief.
  for (const cover of [mat.upholstery, mat.upholsteryWorn, mat.couch, mat.seat]) {
    const bumps = relief(cover.map.image, { wrap: true, strength: 3 });
    if (!bumps) continue;
    bumps.wrapS = bumps.wrapT = THREE.RepeatWrapping;
    bumps.repeat.copy(cover.map.repeat);
    bumps.offset.copy(cover.map.offset);
    cover.normalMap = bumps;
    cover.normalScale.set(0.6, 0.6);
  }
  const room = { room: 'room', ahead: 0, tint: '#FFF0E0', dirt: '#3A2C20' };
  // The walls and what is fixed to them are worn grey steel: grime and fill cool, not brown, so the
  // couch's leather and the amber lamps are what carries colour in the room.
  const steelRoom = { ...room, tint: '#F2F2F0', dirt: '#262626' };
  for (const [m, c] of [[mat.dado, '#A2AAB2'], [mat.upper, '#A0A8B0'], [mat.ceiling, '#ACB0B5']]) m.color.set(c);
  // Over the wear lies a photographed grain (wear.js, SETS): chipped paint on the plates and boxes,
  // bare steel on what is handled, brushed metal, leather, canvas and rubber on the rest.
  const chipped = { set: 'painted', setScale: 1.1, setStrength: [0.09, 1.1, 0.35] };
  const bareSteel = { set: 'steel', setScale: 0.7, setStrength: [0.6, 1.2, 1] };
  const brushed = { set: 'metal', setScale: 0.4, setStrength: [1.2, 1.8, 1.2] };
  const metal = (m, o) => weather(m, { ...steelRoom, ...chipped, scale: 2, grime: 0.85, chips: 0.035, relief: 0.45, bare: '#9C978F', contrast: 1.4, mirror: 0, fill: 1.35, ...o });
  metal(mat.deck, { scale: 1.2, grime: 0.95, chips: 0.04, relief: 0.5, bare: '#8A8580', contrast: 1.5, mirror: 0.6, spread: 0.45, set: 'steel', setScale: 1.3, setStrength: [0.5, 1.4, 1] });
  metal(mat.grating, { scale: 1.4, grime: 0.9, chips: 0.05, relief: 0.4, set: 'grit', setScale: 0.5, setStrength: [0.6, 1, 1] });
  metal(mat.dado, { scale: 1.5, grime: 0.9, chips: 0.025, relief: 0.55, contrast: 1.5 });
  metal(mat.upper, { scale: 1.5, grime: 0.9, chips: 0.02, relief: 0.55, contrast: 1.5 });
  metal(mat.ceiling, { scale: 1.3, grime: 0.9, chips: 0.015, relief: 0.5, contrast: 1.6, fill: 1.7, setStrength: [0.09, 1.1, 0.12] });
  for (const m of [mat.beam, mat.dark, mat.grey, mat.alcove, mat.iron, mat.crate, mat.crateEdge, mat.conduit, mat.louvre]) metal(m);
  for (const m of [mat.steel, mat.rail, mat.pipe, mat.drum, mat.rust]) metal(m, { ...bareSteel, chips: 0.05, mirror: 0.55, bare: '#B2ADA4' });
  metal(mat.bezel, { ...brushed, scale: 2.2, grime: 0.8, chips: 0.04, relief: 0.6, bare: '#9E998F', mirror: 0.6, contrast: 1.6 });
  metal(mat.grip, { ...brushed, chips: 0.08, mirror: 0.7, bare: '#C8C4BA' });
  metal(mat.silver, { ...brushed, scale: 2.4, grime: 0.6, chips: 0.06, mirror: 0.6, bare: '#DAD6CE' });
  metal(mat.hose, { grime: 0.7, chips: 0, relief: 0.3, set: 'canvas', setScale: 0.25, setStrength: [0.8, 1.2, 1] });
  metal(mat.barrel, { grime: 0.7, chips: 0, relief: 0.2, set: 'planks', setScale: 0.8, setStrength: [0.4, 1, 0.5] });
  metal(mat.sack, { grime: 0.45, chips: 0, relief: 0.15, contrast: 1.2, set: 'canvas', setScale: 0.3, setStrength: [0.9, 2, 1] });
  const moulded = { grime: 0.5, relief: 0.3, set: 'plastic', setScale: 0.5, setStrength: [1.5, 2.5, 1.5] };
  for (const m of [mat.bin, mat.white]) metal(m, { ...moulded, grime: 0.7, chips: 0.03 });
  metal(mat.helmet, { ...moulded, grime: 0.35, chips: 0.01, mirror: 0.4 });
  for (const m of [mat.upholstery, mat.upholsteryWorn, mat.couch, mat.seat]) {
    weather(m, { ...room, scale: 1.6, grime: 0.6, chips: 0, relief: 0.1, spread: 0.2, contrast: 1.2, fill: 0.8, set: 'leather', setScale: 0.45, setStrength: [0.5, 2.5, 1.2] });
  }
  mat.couchKeys = panel(canvasTex(64, 64, (pen, w, h) => {
    pen.fillStyle = '#0A0A0B';
    pen.fillRect(0, 0, w, h);
    for (const [x, y, ink] of [[0.25, 0.25, '#FF4A3A'], [0.6, 0.25, '#F2F2EA'], [0.25, 0.6, '#2A2C2E'], [0.6, 0.6, '#FFB040']]) {
      pen.fillStyle = ink;
      pen.fillRect(x * w, y * h, w * 0.2, h * 0.16);
    }
  }), 0.8);
  // The lens the lamp by the doorway lights, flickering now and then.
  const doorLens = std('#3B3D42', { emissive: '#E8F0FF', ei: 1, rough: 0.85 });

  // Steel deck between the framed, removable grates and the two flush door sills.
  const { outline, ringDoors, platform } = HOLD_FOOTPRINT;
  const [px, pz] = platform.at;
  const [hw, hd] = platform.half;
  const step = px - hw;
  const wall = HOLD_FOOTPRINT.x[1];
  const landing = [[step, pz - hd], [wall, pz - hd], [wall, pz + hd], [step, pz + hd]];
  const flat = (y, material) => {
    const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
    if (y === 0) shape.holes.push(new THREE.Path(landing.map(([x, z]) => new THREE.Vector2(x === wall ? x - 0.003 : x, -z))));
    add(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), material, 0, y, 0);
  };
  flat(0, mat.deck);
  flat(HIGH, mat.ceiling);
  const raisedDeck = new THREE.PlaneGeometry(wall - step, 2 * hd).rotateX(-Math.PI / 2);
  add(raisedDeck, mat.deck, (wall + step) / 2, platform.rise, pz);
  add(new THREE.BoxGeometry(wall - step, platform.rise, 2 * hd), mat.iron, (wall + step) / 2, platform.rise / 2 - 0.006, pz);
  const nosing = platform.rise - 0.016;
  add(new THREE.BoxGeometry(0.018, 0.024, 2 * hd), mat.steel, step, nosing, pz);
  add(new THREE.BoxGeometry(wall - step, 0.024, 0.018), mat.steel, (wall + step) / 2, nosing, pz + hd);
  for (const [x, z, w, d] of [[2.3, 3.86, 1.25, 0.65], [3.52, 3.86, 1.16, 0.65],
    [2.3, 4.89, 1.25, 1.33], [3.5, 4.89, 1.12, 1.33], [2.3, 5.97, 1.25, 0.78],
    [3.47, 5.97, 1.06, 0.78], [-0.04, 7.3, 1.08, 0.46]]) {
    add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat.iron, x, 0.003, z);
    const face = new THREE.PlaneGeometry(w - 0.085, d - 0.085).rotateX(-Math.PI / 2);
    const uv = face.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d);
    add(face, mat.grating, x, 0.006, z);
  }

  // Painted machinery behind boxed junctions, a horizontal rail, and exposed service lines.
  const bulkhead = (a, b, seed) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const long = Math.hypot(dx, dz);
    if (long < 0.03) return;
    const yaw = Math.atan2(-dz, dx);
    const at = (s) => [a[0] + s * dx / long, a[1] + s * dz / long];
    const [x, z] = at(long / 2);
    const wall = (low, high, material) => {
      const face = new THREE.PlaneGeometry(long, high - low);
      const uv = face.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * long, low + uv.getY(i) * (high - low));
      add(face, material, x, (low + high) / 2, z, yaw);
    };
    wall(0, DADO, mat.dado);
    wall(DADO, HIGH, mat.upper);
    const front = frame(x, 0, z, yaw);
    add(new THREE.BoxGeometry(long, 0.055, 0.07), mat.rail, 0, DADO, 0.032, 0, 0, front);
    add(new THREE.CylinderGeometry(0.025, 0.025, long, 7, 1, true), mat.pipe, 0, 0.22, 0.085, 0, 0, front, Math.PI / 2);
    // The main along the top of the wall, collared every metre or so.
    add(new THREE.CylinderGeometry(0.056, 0.056, long, 10, 1, true), mat.pipe, 0, HIGH - 0.17, 0.1, 0, 0, front, Math.PI / 2);
    for (let s = 0.35; s < long - 0.2; s += 1.1) {
      add(new THREE.CylinderGeometry(0.068, 0.068, 0.06, 10), mat.steel, s - long / 2, HIGH - 0.17, 0.1, 0, 0, front, Math.PI / 2);
    }
    dadoRun(add, [mat.grey, mat.dark, mat.steel, mat.iron], at, () => yaw, long, seed);
    // Over the dado: conduits and pipes up the wall in brackets, junction boxes, a few with a red
    // lamp, and small warm lamps high up, all kept clear of what stands flush against the wall.
    const [ox, oz] = [Math.sin(yaw), Math.cos(yaw)];
    const clear = (s, y) => {
      const [wx, wz] = at(s);
      const [px, pz] = [wx + ox * 0.1, wz + oz * 0.1];
      if (px > 0.2 && px < 2.85 && pz < 2.3) return false;
      if (px > 4.2 && pz > 2.9 && pz < 4.9) return false;
      if (px > 1.55 && px < 3.95 && pz > 6.8 && y < 1.75) return false;
      return true;
    };
    // Stamped plates and louvred blocks standing off the wall, with gaps between to its recesses.
    for (let s = 0.04, c = 0; s < long - 0.1; c += 1) {
      const cw = Math.min(long - 0.06 - s, 0.12 + 0.28 * hash(seed * 13 + c * 1.1));
      for (let y = DADO + 0.07, k = 0; y < HIGH - 0.34; k += 1) {
        const ch = Math.min(HIGH - 0.3 - y, 0.18 + 0.5 * hash(seed * 17 + c * 2.3 + k * 0.7));
        const pick = hash(seed * 19 + c * 3.7 + k * 1.3);
        const dz = 0.02 + 0.07 * hash(seed * 23 + c + k * 2.9);
        if (pick > 0.28 && ch > 0.08 && clear(s + cw / 2, y + ch / 2)) {
          add(new THREE.BoxGeometry(cw - 0.02, ch - 0.02, dz), pick < 0.55 ? mat.grey : pick < 0.8 ? mat.beam : mat.dark, s + cw / 2 - long / 2, y + ch / 2, dz / 2, 0, 0, front);
          if (pick > 0.72) {
            for (let v = 0; v < Math.min(5, Math.floor((ch - 0.06) / 0.05)); v += 1) {
              add(new THREE.BoxGeometry(cw * 0.75, 0.012, 0.012), mat.grey, s + cw / 2 - long / 2, y + 0.05 + v * 0.05, dz + 0.004, 0, 0, front);
            }
          }
        }
        y += ch;
      }
      s += cw;
    }
    for (let s = 0.18 + 0.2 * hash(seed + 0.3), i = 0; s < long - 0.12; i += 1) {
      const r = 0.018 + 0.02 * hash(seed * 7 + i);
      const kind = hash(seed * 3 + i * 1.7);
      const m = kind < 0.18 ? mat.rust : kind < 0.6 ? mat.conduit : mat.pipe;
      const [y0, y1] = [DADO + 0.04, HIGH - 0.24];
      if (clear(s, y0) && clear(s, y1)) {
        add(new THREE.CylinderGeometry(r, r, y1 - y0, 6, 1, true), m, s - long / 2, (y0 + y1) / 2, 0.06 + r, 0, 0, front);
        for (const y of [1.42, 2.02]) add(new THREE.BoxGeometry(r * 2 + 0.03, 0.03, 0.06 + r), mat.dark, s - long / 2, y, (0.06 + r) / 2 + 0.005, 0, 0, front);
      }
      s += 0.16 + 0.42 * hash(seed * 5 + i * 2.3);
    }
    for (let s = 0.5 + 0.4 * hash(seed + 0.6), i = 0; s < long - 0.3; s += 1.25 + 0.5 * hash(seed + i), i += 1) {
      const y = 1.42 + 0.25 * hash(seed * 9 + i);
      if (!clear(s, y)) continue;
      add(new THREE.BoxGeometry(0.17, 0.23, 0.1), mat.grey, s - long / 2, y, 0.06, 0, 0, front);
      add(new THREE.BoxGeometry(0.19, 0.025, 0.105), mat.dark, s - long / 2, y + 0.09, 0.062, 0, 0, front);
      add(new THREE.BoxGeometry(0.03, 0.09, 0.03), mat.conduit, s - long / 2, y - 0.16, 0.06, 0, 0, front);
      if ((seed + i) % 2 === 0) {
        add(new THREE.BoxGeometry(0.06, 0.07, 0.012), mat.dark, s - long / 2, y - 0.03, 0.115, 0, 0, front);
        add(new THREE.BoxGeometry(0.034, 0.042, 0.006), mat.red, s - long / 2, y - 0.03, 0.123, 0, 0, front);
      }
    }
    for (let s = 0.45 + 0.3 * hash(seed + 0.9); s < long - 0.2; s += 1.6) {
      const y = HIGH - 0.36;
      if (!clear(s, y)) continue;
      add(new THREE.BoxGeometry(0.15, 0.09, 0.11), mat.dark, s - long / 2, y, 0.055, 0, 0, front);
      add(new THREE.BoxGeometry(0.1, 0.05, 0.012), mat.warm, s - long / 2, y, 0.116, 0, 0, front);
      const [wx, wz] = at(s);
      wallLamps.push([wx + ox * 0.25, y - 0.05, wz + oz * 0.25]);
    }
    // Bays: a dark steel rib every 0.75 m standing off the wall from the dado to the main, a red
    // tell-tale at chest height in every third bay and a small amber lamp at the top of each, and
    // in every fourth a pair of thin pipes doglegging down it.
    const bay = 0.75;
    for (let s = 0.3 + 0.2 * hash(seed + 0.17), i = 0; s < long - 0.15; s += bay, i += 1) {
      const [y0, y1] = [DADO + 0.03, HIGH - 0.27];
      if (clear(s, 1.2) && clear(s, y1 - 0.1)) add(new THREE.BoxGeometry(0.05, y1 - y0, 0.095), mat.beam, s - long / 2, (y0 + y1) / 2, 0.0475, 0, 0, front);
      const mid = s + bay / 2;
      if (mid > long - 0.12) break;
      if (i % 3 === 0 && clear(mid, 1.3)) add(new THREE.BoxGeometry(0.05, 0.065, 0.035), mat.red, mid - long / 2, 1.3, 0.0175, 0, 0, front);
      if (clear(mid, HIGH - 0.42)) add(new THREE.BoxGeometry(0.09, 0.05, 0.03), mat.warm, mid - long / 2, HIGH - 0.42, 0.015, 0, 0, front);
      // What fills each bay, a different set bay to bay: a louvred plate, a junction box with its
      // conduit up to the main, a stack of small boxes with a pipe stub to the rib, or a gauge box
      // with a line down to the dado; and a valve block near the top of most.
      const x = mid - long / 2;
      const kind = Math.floor(hash(seed * 31 + i * 2.17) * 4);
      const lift = 0.12 * (hash(seed * 37 + i * 1.3) - 0.5);
      if (kind === 0 && clear(mid, 1.55 + lift)) {
        for (const dx of [-0.01, 0.13]) add(new THREE.BoxGeometry(0.11, 0.5, 0.04), mat.louvre, x + dx, 1.5 + lift, 0.02, 0, 0, front);
      } else if (kind === 1 && clear(mid, 1.25 + lift) && clear(mid, HIGH - 0.35)) {
        add(new THREE.BoxGeometry(0.15, 0.19, 0.085), mat.grey, x - 0.08, 1.25 + lift, 0.0425, 0, 0, front);
        add(new THREE.CylinderGeometry(0.016, 0.016, HIGH - 0.27 - (1.35 + lift), 6, 1, true), mat.conduit, x - 0.08, (HIGH - 0.27 + 1.35 + lift) / 2, 0.04, 0, 0, front);
      } else if (kind === 2 && clear(mid, 1.15 + lift)) {
        add(new THREE.BoxGeometry(0.11, 0.09, 0.07), mat.beam, x + 0.1, 1.1 + lift, 0.035, 0, 0, front);
        add(new THREE.BoxGeometry(0.09, 0.07, 0.055), mat.dark, x + 0.1, 1.19 + lift, 0.0275, 0, 0, front);
        add(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 6, 1, true), mat.pipe, x + 0.27, 1.1 + lift, 0.04, 0, 0, front, Math.PI / 2);
      } else if (kind === 3 && clear(mid, 1.45 + lift) && clear(mid, DADO + 0.1)) {
        add(new THREE.BoxGeometry(0.12, 0.12, 0.05), mat.dark, x - 0.05, 1.45 + lift, 0.025, 0, 0, front);
        add(new THREE.BoxGeometry(0.03, 0.03, 0.008), (seed + i) % 2 ? mat.warm : mat.red, x - 0.05, 1.47 + lift, 0.054, 0, 0, front);
        add(new THREE.CylinderGeometry(0.013, 0.013, 1.39 + lift - DADO - 0.03, 6, 1, true), mat.rust, x - 0.05, (1.39 + lift + DADO + 0.03) / 2, 0.03, 0, 0, front);
      }
      if (kind !== 0 && clear(mid + 0.24, 1.45)) add(new THREE.BoxGeometry(0.1, 0.5 + 0.25 * hash(seed + i * 3.1), 0.04), mat.louvre, x + 0.24, 1.45, 0.02, 0, 0, front);
      if (hash(seed * 41 + i * 0.7) > 0.35 && clear(mid, HIGH - 0.62)) add(new THREE.BoxGeometry(0.07, 0.1, 0.06), mat.steel, x + 0.2, HIGH - 0.62, 0.03, 0, 0, front);
      if (i % 4 === 1 && clear(mid - 0.2, 1.7) && clear(mid - 0.2, DADO + 0.2)) {
        for (const dx of [-0.22, -0.17]) {
          const [top, knee, foot] = [HIGH - 0.27, 1.75 + dx, DADO + 0.05];
          add(new THREE.CylinderGeometry(0.012, 0.012, top - knee, 6, 1, true), mat.rust, mid + dx - long / 2, (top + knee) / 2, 0.035, 0, 0, front);
          add(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 6, 1, true), mat.rust, mid + dx + 0.05 - long / 2, knee, 0.035, 0, 0, front, Math.PI / 2);
          add(new THREE.CylinderGeometry(0.012, 0.012, knee - foot, 6, 1, true), mat.rust, mid + dx + 0.1 - long / 2, (knee + foot) / 2, 0.035, 0, 0, front);
        }
      }
    }
  };
  const wallLamps = [];
  for (let i = 0; i < outline.length; i += 1) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    // A ring door stands in this stretch of wall when its middle lies on it.
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const along = ([x, , z]) => (x - a[0]) * dir[0] + (z - a[1]) * dir[1];
    const door = ringDoors.find(({ at }) => along(at) > 0 && along(at) < long
      && Math.abs((at[0] - a[0]) * dir[1] - (at[2] - a[1]) * dir[0]) < 1e-3);
    if (door) {
      const half = door.span[0] / 2;
      const t = along(door.at);
      const to = (s) => [a[0] + s * dir[0], a[1] + s * dir[1]];
      bulkhead(a, to(t - half), i);
      bulkhead(to(t + half), b, i + 8);
    } else bulkhead(a, b, i);
  }

  // The two hold openings share the corridor's jambs and sill. The cheek above each opening
  // follows the round lining, with a padded hoop and a ribbed hose on the hold side.
  for (const door of ringDoors) {
    const [x, , z] = door.at;
    const [half, tall] = [door.span[0] / 2, door.span[1]];
    const out = [-Math.sin(door.facing), 0, -Math.cos(door.facing)];
    const across = [Math.cos(door.facing), 0, -Math.sin(door.facing)];
    const on = (s, y, d = 0) => [x + d * out[0] + s * across[0], y, z + d * out[2] + s * across[2]];
    const rise = tall - half;
    const curve = (r, n) => Array.from({ length: n + 1 }, (_, i) => {
      const a = -Math.PI / 2 + Math.PI * i / n;
      return [r * Math.sin(a), rise + r * Math.cos(a)];
    });
    const profile = (r) => [[-r, 0], ...curve(r, 14), [r, 0]];
    const rim = profile(half);
    const seat = profile(half + 0.174);
    const metal = bin();
    const back = bin();
    for (let i = 1; i < rim.length; i += 1) {
      const [[a, ya], [b, yb]] = [rim[i - 1], rim[i]];
      const normal = [0, a === b ? 0 : -1, a === b ? -Math.sign(a) : 0];
      quad(metal, [on(a * 1.044, ya, -0.066), on(b * 1.044, yb, -0.066), on(b, yb, 0.058), on(a, ya, 0.058)], normal);
      if (a !== b) quad(metal, [on(a, ya), on(b, yb), on(b, HIGH), on(a, HIGH)], out);
      const [[u, yu], [v, yv]] = seat.slice(i - 1, i + 1);
      quad(back, [on(a, ya, 0.068), on(b, yb, 0.068), on(v, yv, 0.068), on(u, yu, 0.068)], out);
    }
    add(fromBin(metal), mat.beam);
    add(fromBin(back), mat.iron);
    const arch = { rib: bin(), hose: bin(), cushion: bin() };
    paddedArch(arch, on(0, 0, 0.17), across, out, { half, high: tall, deep: 0.16, thick: 0.16, count: 19 });
    add(fromBin(arch.cushion), mat.hoop);
    add(fromBin(arch.rib), mat.hoopRing);
    add(fromBin(arch.hose), mat.hose);
    const hose = bin();
    for (const side of [-1, 1]) {
      ribbedHose(hose, [[0.96, 0.29], [1.02, 0.21], [1.1, 0.17], [1.24, 0.17]]
        .map(([s, y]) => on(side * s, y, 0.12)), 0.034, 0.12, 10);
    }
    add(fromBin(hose), mat.hose);
    const lamps = { lampPanel: bin(), lens: bin() };
    lensBank(lamps, on(0, tall + 0.23, 0.13), across, [0, 1, 0], out, lamps.lens);
    add(fromBin(lamps.lampPanel), mat.lampPanel);
    add(fromBin(lamps.lens), mat.doorLamp);
    const sill = frame(x + out[0] * 0.27, 0, z, Math.atan2(out[0], out[2]));
    add(new THREE.BoxGeometry(1.52, 0.025, 0.16), mat.iron, 0, 0.01, 0, 0, 0, sill);
    for (const end of [-0.34, 0.34]) {
      add(new THREE.BoxGeometry(0.62, 0.010, 0.036), mat.lamp, end, 0.026, -0.023, 0, 0, sill);
    }
  }

  // Ceiling beams and lines across the bay, and the strip fixtures above the stowage racks.
  for (const z of [2.46, 3.4, 4.38, 5.37, 6.41]) {
    const start = Math.max(-1.0, 0.41 - (z - 2) * 0.4);
    add(new THREE.BoxGeometry(4.6 - start, 0.12, 0.12), mat.beam, (4.6 + start) / 2, HIGH - 0.06, z);
  }
  for (const [x, radius, material] of [[2.4, 0.04, mat.pipe], [2.51, 0.025, mat.iron], [3.02, 0.053, mat.hose]]) {
    add(new THREE.CylinderGeometry(radius, radius, 5.14, 16, 1, true), material, x, HIGH - 0.15, 4.6, 0, Math.PI / 2);
  }
  const services = bin();
  for (const [x, z, dx] of [[0.36, 7.25, 0.31], [1.24, 6.85, 0.38], [4.21, 6.8, -0.68]]) {
    ribbedHose(services, [[x + dx, HIGH - 0.11, z - 0.68], [x + 0.52 * dx, HIGH - 0.12, z - 0.06],
      [x, HIGH - 0.33, z], [x, 1.76, z + 0.22], [x, 1.66, z + 0.28]], 0.038, 0.115, 11);
  }
  add(fromBin(services), mat.hose);
  const strip = (x, z, long, wide, lens = mat.lamp) => {
    add(new THREE.BoxGeometry(long + 0.08, 0.07, wide + 0.06), mat.dark, x, HIGH - 0.045, z);
    add(new THREE.BoxGeometry(long, 0.019, wide), lens, x, HIGH - 0.082, z);
  };
  for (const z of [3.19, 3.86, 4.48]) strip(4.0, z, 0.72, 0.16);
  strip(-0.23, 6.68, 0.7, 0.16, doorLens);
  strip(2.8, 4.84, 0.8, 0.15);
  strip(1.73, 2.88, 0.78, 0.14);

  const warning = new THREE.Mesh(new THREE.SphereGeometry(0.067, 10, 5, 0, TAU, Math.PI / 2, Math.PI / 2), basic('#3A0E0A'));
  warning.position.set(-0.4, HIGH - 0.05, 6.56);
  zone.add(warning);

  // The dejarik table (26, 27, 28): a drum pedestal on a low plinth, a round top with a rolled
  // silver rim and a row of orange lamps round its side, a little panel of keys on its front, and
  // the chequered board set in the top.
  const [tx, tz] = TABLE_AT;
  add(new THREE.CylinderGeometry(0.5, 0.54, 0.05, 16), mat.dark, tx, 0.025, tz);
  add(new THREE.CylinderGeometry(0.4, 0.42, 0.56, 16, 1, true), mat.grey, tx, 0.33, tz);
  add(new THREE.CylinderGeometry(0.415, 0.415, 0.06, 16, 1, true), mat.dark, tx, 0.56, tz);
  for (let i = 0; i < 12; i += 1) {
    const [x, z] = pt((i / 12) * TAU, 0.405);
    add(new THREE.BoxGeometry(0.03, 0.46, 0.02), mat.steel, tx + x, 0.3, tz + z, (i / 12) * TAU);
  }
  const radius = HOLD.table.rim;
  const rolled = [[0.41, 0.56], [0.52, 0.568], [0.586, 0.586], [0.586, 0.608], [0.613, 0.615],
    [0.613, 0.644], [0.636, 0.652], [0.638, 0.668], [0.625, 0.674], [0.625, 0.725], [radius, 0.733]];
  const upperLip = [[radius, 0.733], [0.648, 0.744], [0.634, 0.747],
    [0.607, 0.756], [FACE + 0.005, TOP + 0.004], [FACE + 0.005, TOP - 0.006]];
  add(turned(tx, tz, rolled, 0, TAU, 64), mat.iron);
  add(turned(tx, tz, upperLip, 0, TAU, 64), mat.grey);
  add(turned(tx, tz, [[0.587, 0.597], [0.601, 0.601], [0.601, 0.609]], 0, TAU, 64), mat.steel);
  for (let i = 0; i < 16; i += 1) {
    const a = i * TAU / 16;
    const [x, z] = pt(a, 0.605);
    add(new THREE.BoxGeometry(0.017, 0.032, 0.015), mat.iron, tx + x, 0.628, tz + z, a);
  }
  for (let i = 0; i < 28; i += 1) {
    const a = ((i + 0.5) / 28) * TAU;
    const [x, z] = pt(a, radius - 0.020);
    const [lx, lz] = pt(a, radius - 0.022);
    add(new THREE.RingGeometry(0.018, 0.025, 14), mat.steel, tx + x, 0.702, tz + z, a);
    add(new THREE.CircleGeometry(0.018, 14), mat.amber, tx + lx, 0.702, tz + lz, a);
    if (i % 4 === 0) {
      const [ax, az] = pt(a, radius - 0.004);
      add(new THREE.BoxGeometry(0.044, 0.017, 0.016), mat.dark, tx + ax, 0.652, tz + az, a);
    }
  }
  {
    const a = TABLE_FACE + Math.PI;
    const [x, z] = pt(a, radius - 0.016);
    add(new THREE.BoxGeometry(0.31, 0.036, 0.038), mat.iron, tx + x, 0.666, tz + z, a);
    for (let k = 0; k < 5; k += 1) {
      const [kx, kz] = pt(a, radius + 0.007);
      add(new THREE.BoxGeometry(0.022, 0.013, 0.012), k % 2 ? mat.red : mat.amber, tx + kx + (k - 2) * 0.05 * Math.cos(a), 0.666, tz + kz - (k - 2) * 0.05 * Math.sin(a), a);
    }
  }
  // The board's face, painted again whenever the game changes.
  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 512;
  boardCanvas.height = 512;
  const boardTexture = new THREE.CanvasTexture(boardCanvas);
  boardTexture.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.CircleGeometry(FACE, 48), new THREE.MeshBasicMaterial({ map: boardTexture, toneMapped: false }));
  face.rotation.x = -Math.PI / 2;
  face.position.set(tx, TOP, tz);
  zone.add(face);
  // What the hand points at on the board, unseen: each cell, and the rim of keys round them.
  const unseen = new THREE.MeshBasicMaterial({ visible: false });
  for (let cell = 0; cell < 25; cell += 1) {
    const i = (cell - 1) % 12;
    const shape = cell === 0
      ? new THREE.CircleGeometry(RINGS[1], 12)
      : new THREE.RingGeometry(cell <= 12 ? RINGS[1] : RINGS[2], cell <= 12 ? RINGS[2] : RINGS[3], 3, 1, (i / 12) * TAU - Math.PI / 2, TAU / 12);
    const pad = new THREE.Mesh(shape.rotateX(-Math.PI / 2), unseen);
    pad.position.set(tx, TOP + 0.003, tz);
    pad.name = `falcon-dejarik-cell-${cell}`;
    zone.add(pad);
  }
  const rim = new THREE.Mesh(new THREE.RingGeometry(RINGS[3], radius, 24, 1).rotateX(-Math.PI / 2), unseen);
  rim.position.set(tx, TOP + 0.012, tz);
  rim.name = 'falcon-dejarik';
  zone.add(rim);

  // The couch (26, 28), wrapped round the table: a dark plinth, the grey seat rolled at its front
  // edge, the sculpted back, its rolled top, rounded wings at its ends and small black boxes of
  // keys along its top.
  add(turned(tx, tz, [[COUCH.front + 0.05, 0], [COUCH.front + 0.05, 0.24]], C0, C1, 40), mat.dark);
  const seat = new THREE.Mesh(turned(tx, tz, [[COUCH.front + 0.02, 0.24], [COUCH.front, 0.33], [COUCH.front + 0.02, 0.41], [COUCH.front + 0.07, 0.45], [COUCH.front + 0.14, 0.465], [COUCH.seat + 0.02, 0.47]], C0, C1, 60), mat.seat);
  seat.name = 'falcon-couch';
  zone.add(seat);
  add(turned(tx, tz, [[COUCH.seat, 0.46], [COUCH.seat + 0.1, 1.0]], C0, C1, 32), mat.dark);
  add(turned(tx, tz, [[COUCH.seat + 0.1, 1.0], [COUCH.seat + 0.1, 1.035], [COUCH.seat + 0.14, 1.059], [COUCH.back, 1.064], [COUCH.alcove, 1.067]], C0, C1, 60), mat.couch);
  // The wings at the couch's ends: a dark base, a padded slab rising to the back's height with a
  // rolled top and a padded face toward the seat, sweeping up from the front to the back.
  for (const a of [C0, C1]) {
    const side = a === C0 ? -1 : 1;
    const out = [Math.cos(a) * side, -Math.sin(a) * side];
    const at = (r, d) => {
      const [x, z] = pt(a, r);
      return [tx + x + out[0] * d, tz + z + out[1] * d];
    };
    const long = COUCH.back - COUCH.front + 0.06;
    const [mx, mz] = at((COUCH.front + COUCH.back) / 2 + 0.03, 0.07);
    add(new THREE.BoxGeometry(0.14, 0.26, long), mat.dark, mx, 0.13, mz, a);
    const wing = new THREE.Shape();
    wing.moveTo(0, 0);
    wing.lineTo(long, 0);
    wing.quadraticCurveTo(long + 0.018, 0.31, long * 0.94, 0.41);
    wing.quadraticCurveTo(long * 0.8, 0.43, long * 0.43, 0.23);
    wing.quadraticCurveTo(0.065, 0.225, 0.025, 0.13);
    wing.quadraticCurveTo(0, 0.06, 0, 0);
    const slab = new THREE.ExtrudeGeometry(wing, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.032, bevelSegments: 4, curveSegments: 9 });
    slab.translate(-long / 2, 0, -0.045);
    slab.rotateY(-Math.PI / 2);
    add(smoothed(slab, 0.9), mat.couch, mx, 0.26, mz, a);
    const [fx, fz] = at((COUCH.front + COUCH.back) / 2 + 0.03, 0.0);
    add(new THREE.BoxGeometry(0.02, 0.077, long - 0.22), mat.dark, fx, 0.412, fz, a);
  }
  const panels = 10;
  for (let i = 0; i < panels; i += 1) {
    const a = C0 + (C1 - C0) * (i + 0.5) / panels;
    const across = [Math.cos(a), 0, -Math.sin(a)];
    const away = [Math.sin(a), 0, Math.cos(a)];
    const at = (r, y) => [tx + r * away[0], y, tz + r * away[2]];
    const lean = 0.027 * Math.sin(i * 1.7);
    const top = 0.868 + lean;
    const bottom = 0.59 - lean * 0.62;
    for (const [y, r, h] of [[bottom, 1.30, 0.112], [top, 1.354, 0.151]]) {
      const normal = [-away[0] * 0.973, 0.23, -away[2] * 0.973];
      const back = [away[0] * 0.23, 0.973, away[2] * 0.23];
      const axes = [across, back, normal];
      const w = 0.181 + 0.009 * Math.sin(i * 2.1 + y);
      add(puff(at(r + lean + 0.012, y), axes, [w, h + lean * 0.36, 0.072 + 0.016 * hash(i * 13 + y)], i * 1.3 + y * 7),
        (i + Math.round(y * 4)) % 3 === 0 ? mat.upholsteryWorn : mat.upholstery);
    }
    if (i % 2 === 1) {
      const [x, y, z] = at(1.287, 0.86);
      add(new THREE.BoxGeometry(0.074, 0.107, 0.024), mat.dark, x, y, z, a + Math.PI);
      const [fx, fy, fz] = at(1.273, 0.86);
      add(new THREE.PlaneGeometry(0.054, 0.082), mat.couchKeys, fx, fy, fz, a + Math.PI);
    }
  }

  // The alcove the couch is built into: its curved wall over the couch's back with the control
  // strip along it, two white tube lamps over that, the moulded pads up to a soffit of
  // downlights, and dark machinery over the soffit to the ceiling.
  const [w0, w1] = [C0 - 0.06, C1 + 0.06];
  const [back0, back1] = [TABLE_FACE - 0.49, TABLE_FACE + 0.51];
  for (const [a0, a1, top] of [[w0, back0, 1.125], [back0, back1, 1.235], [back1, w1, 1.125]]) {
    add(arc(tx, tz, COUCH.alcove, COUCH.alcove, a0, a1, 1.065, top, 16, 'inner'), mat.strip);
    add(arc(tx, tz, COUCH.alcove - 0.018, COUCH.alcove, a0, a1, top, top + 0.012, 16, 'inner top'), mat.rail);
  }
  // The lamp valance sits above the standing view through the two doorways.
  add(arc(tx, tz, COUCH.alcove + 0.03, COUCH.alcove + 0.03, back0, back1, 2.14, 2.22, 16, 'inner'), mat.alcove);
  add(arc(tx, tz, COUCH.alcove - 0.045, COUCH.alcove + 0.03, back0, back1, 2.22, 2.26, 16, 'inner bottom'), mat.beam);
  for (let i = 0; i < 5; i += 1) {
    const a = back0 + (back1 - back0) * (i + 0.5) / 5;
    const [x, z] = pt(a, 1.542);
    const bay = frame(tx + x, 2.163, tz + z, a + Math.PI);
    add(new THREE.BoxGeometry(0.29, 0.09, 0.052), mat.beam, 0, 0.018, 0, 0, 0, bay);
    for (let j = 0; j < 2; j += 1) add(new THREE.BoxGeometry(0.22, 0.012, 0.012), mat.dark, 0, j * 0.034, 0.029, 0, 0, bay);
    if (i % 3 === 1) add(new THREE.BoxGeometry(0.027, 0.016, 0.014), mat.amber, 0.15, 0.055, 0.035, 0, 0, bay);
  }
  // The two tube lamps (26), along the alcove's wall over the middle of the couch, each in dark
  // end caps on a shared bracket.
  for (const s of [-1, 1]) {
    const a = TABLE_FACE + s * 0.21;
    const [x, z] = pt(a, COUCH.alcove - 0.08);
    const lamp = new THREE.CylinderGeometry(0.045, 0.045, 0.46, 24);
    lamp.rotateZ(Math.PI / 2);
    add(lamp, mat.tube, tx + x, 2.09, tz + z, a);
    for (const e of [-1, 1]) {
      const cap = new THREE.CylinderGeometry(0.056, 0.056, 0.05, 24);
      cap.rotateZ(Math.PI / 2);
      add(cap, mat.dark, tx + x + e * 0.25 * Math.cos(a), 2.09, tz + z - e * 0.25 * Math.sin(a), a);
    }
  }
  {
    const [x, z] = pt(TABLE_FACE, COUCH.alcove - 0.04);
    add(new THREE.BoxGeometry(0.9, 0.036, 0.045), mat.dark, tx + x, 2.09, tz + z, TABLE_FACE);
  }
  for (const k of [-1, 0, 1]) {
    const a = TABLE_FACE + k * 0.44;
    const [x, z] = pt(a, COUCH.alcove - 0.09);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 12), mat.warm, tx + x, 2.214, tz + z);
  }

  // The bench and practice helmet sit by the storage wall.
  const bench = frame(HOLD.bench.at[0], platform.rise, HOLD.bench.at[1], HOLD.bench.turn);
  add(new THREE.BoxGeometry(0.68, 0.32, 0.52), mat.beam, 0, 0.16, 0, 0, 0, bench);
  add(bolster(0.7, 0.13, 0.54), mat.couch, 0, 0.385, 0, 0, 0, bench);
  add(bolster(0.68, 0.38, 0.19), mat.couch, 0, 0.64, -0.2, 0, 0, bench);
  const helmet = new THREE.Group();
  helmet.name = 'falcon-helmet';
  helmet.applyMatrix4(frame(0.14, 0.45, 0.07, 0.6, 0, bench));
  helmet.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 30, 16, 0, TAU, 0, Math.PI * 0.55), mat.helmet));
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.133, 0.133, 0.05, 20, 1, true, -0.9, 1.8), mat.dark);
  band.position.y = 0.04;
  helmet.add(band);
  const raised = new THREE.Mesh(new THREE.SphereGeometry(0.138, 20, 6, -0.85, 1.7, Math.PI * 0.12, Math.PI * 0.2), mat.dark);
  raised.rotation.x = -0.35;
  helmet.add(raised);
  zone.add(helmet);

  // The cargo rack, with slumped white sacks, tins, hose and barrels under three strip lights.
  const shelves = frame(HOLD.shelves.at[0], 0, HOLD.shelves.at[1], HOLD.shelves.turn);
  const rack = (geometry, material, x, y, z, yaw = 0, pitch = 0) => add(geometry, material, x, y, z, yaw, pitch, shelves);
  rack(new THREE.BoxGeometry(1.69, 2.34, 0.05), mat.dark, 0, 1.17, 0.02);
  for (const x of [-0.83, -0.28, 0.28, 0.83]) rack(new THREE.BoxGeometry(0.055, 2.34, 0.48), mat.steel, x, 1.17, 0.23);
  for (const y of [0.87, 1.69, 2.28]) rack(new THREE.BoxGeometry(1.69, 0.06, 0.51), mat.beam, 0, y, 0.25);
  for (let i = 0; i < 6; i += 1) {
    const sack = new THREE.SphereGeometry(1, 34, 20);
    const points = sack.attributes.position;
    for (let k = 0; k < points.count; k += 1) {
      const [x, y, z] = [points.getX(k), points.getY(k), points.getZ(k)];
      const fold = (0.2 * z * Math.sin(11 * x + 2 * y + i) + 0.1 * Math.sin(9 * z + 7 * x)) * (1 - y * y);
      const pinch = Math.exp(-((x + 0.53 * z - 0.18 * Math.sin(i)) ** 2) * 22) * Math.max(y, 0);
      points.setXYZ(k, x * (1.06 - 0.18 * y), Math.max(-0.69, y + fold - 0.2 * x * x - 0.34 * pinch), z + fold);
    }
    const height = 0.10 + 0.04 * hash(i);
    sack.scale(0.21, height, 0.16);
    const pose = frame((i % 3 - 1) * 0.55 + (i % 2 ? 0.07 : -0.07), i < 3 ? 1.81 : 1.94, 0.24, 0.2 * hash(i + 1), 0, shelves);
    add(smoothed(sack, 2), mat.sack, 0, 0, 0, 0, 0, pose);
    for (let k = 0; k < 8; k += 1) {
      const x = -0.112 + k * 0.032;
      const y = -0.029 + 0.012 * Math.cos(k * 0.72 + i);
      const z = 0.153 * Math.sqrt(1 - (x / 0.21) ** 2) + 0.009 * Math.sin(k * 1.55 + i);
      add(new THREE.BoxGeometry(0.016, 0.0035, 0.006), mat.drum, x, y, z, 0, 0, pose, 0.13 * Math.cos(k));
    }
  }
  for (const [x, m] of [[-0.6, mat.crate], [-0.18, mat.white], [0.58, mat.bin]]) {
    rack(new THREE.BoxGeometry(0.33, 0.28, 0.34), m, x, 1.04, 0.25);
    rack(new THREE.BoxGeometry(0.35, 0.038, 0.36), mat.crateEdge, x, 1.17, 0.25);
  }
  for (let i = 0; i < 3; i += 1) {
    rack(new THREE.TorusGeometry(0.12, 0.022, 10, 30), mat.hose, 0.22, 0.93 + 0.045 * i, 0.25, 0, Math.PI / 2);
    const x = (i - 1) * 0.48;
    rack(turned(0, 0, [[0.16, 0], [0.19, 0.13], [0.2, 0.31], [0.19, 0.48], [0.16, 0.61]], 0, TAU, 30), mat.barrel, x, 0, 0.24);
    rack(new THREE.CylinderGeometry(0.162, 0.162, 0.025, 16), mat.drum, x, 0.61, 0.24);
    for (const y of [0.16, 0.47]) rack(new THREE.CylinderGeometry(0.198, 0.198, 0.035, 16, 1, true), mat.iron, x, y, 0.24);
    rack(new THREE.CylinderGeometry(0.039, 0.049, 0.027, 8), mat.iron, x + 0.05, 0.634, 0.28);
    rack(new THREE.BoxGeometry(0.084, 0.065, 0.017), mat.steel, x, 0.44, 0.436);
    rack(new THREE.CylinderGeometry(0.038, 0.042, 0.018, 8), mat.steel, x - 0.044, 0.628, 0.28);
    rack(new THREE.BoxGeometry(0.030, 0.072, 0.024), mat.iron, x + 0.055, 0.54, 0.416);
    rack(new THREE.TorusGeometry(0.039, 0.009, 5, 12, Math.PI * 1.55), mat.steel, x + 0.05, 0.633, 0.28, 0.31 * i, Math.PI / 2);
    for (const y of [0.16, 0.47]) rack(new THREE.BoxGeometry(0.041, 0.047, 0.022), mat.iron, x - 0.1, y, 0.419);
  }
  for (const [x, radius] of [[-1.02, 0.16], [-1.05, 0.19]]) rack(new THREE.TorusGeometry(radius, 0.024, 10, 32), mat.hose, x, 1.43, 0.10);

  // The forward sleeping recess is framed over the couch and stowage.
  const bunk = frame(HOLD.bunk.at[0], 0, HOLD.bunk.at[1], HOLD.bunk.turn);
  const berth = (geometry, material, x, y, z) => add(geometry, material, x, y, z, 0, 0, bunk);
  berth(new THREE.BoxGeometry(2.02, 0.83, 0.04), mat.dark, 0, 1.02, 0.034);
  berth(new THREE.BoxGeometry(2.06, 0.12, 0.45), mat.beam, 0, 0.61, 0.24);
  berth(bolster(1.87, 0.12, 0.41), mat.couch, 0, 0.72, 0.235);
  berth(new THREE.SphereGeometry(1, 28, 16).scale(0.24, 0.082, 0.16), mat.sack, 0.65, 0.82, 0.225);
  berth(new THREE.BoxGeometry(2.06, 0.13, 0.38), mat.grey, 0, 1.48, 0.20);
  berth(new THREE.BoxGeometry(0.52, 0.026, 0.028), mat.warm, 0.46, 1.407, 0.16);
  for (const x of [-0.97, 0.97]) berth(new THREE.BoxGeometry(0.12, 0.94, 0.42), mat.beam, x, 1.02, 0.22);

  // The green-screened console by the outer wall (25): a dark grey body, its sloping face of keys
  // and green screens, a hood along its back and a filler back to the wall.
  {
    const { at: [cx, cz], turn } = HOLD.console;
    const cf = frame(cx, platform.rise, cz, turn);
    add(new THREE.BoxGeometry(1.36, 0.72, 0.5), mat.grey, 0, 0.4, 0, 0, 0, cf);
    add(new THREE.BoxGeometry(1.3, 0.08, 0.44), mat.dark, 0, 0.04, -0.02, 0, 0, cf);
    add(new THREE.BoxGeometry(1.4, 0.04, 0.06), mat.steel, 0, 0.75, 0.24, 0, 0, cf);
    const up = [Math.sin(0.94), Math.cos(0.94)];   // the sloping face's outward normal, in y and z
    add(new THREE.BoxGeometry(1.36, 0.42, 0.04), mat.dark, 0, 0.86, 0.06, 0, -0.94, cf);
    const keyed = panel(canvasTex(1024, 300, consoleFace), 0.95);
    const keys = Array.from({ length: 18 }, (_, k) => [1024 * (0.03 + (k % 6) * 0.068), 300 * (0.14 + Math.floor(k / 6) * 0.27), 1024 * 0.052, 300 * 0.19, 0.012]);
    for (const face of [new THREE.PlaneGeometry(1.3, 0.38), caps([1.3, 0.38], [1024, 300], keys)]) add(face, keyed, 0, 0.86 + 0.024 * up[0], 0.06 + 0.024 * up[1], 0, -0.94, cf);
    add(new THREE.BoxGeometry(1.36, 0.24, 0.16), mat.grey, 0, 1.02, -0.16, 0, 0, cf);
    add(new THREE.BoxGeometry(1.36, 0.95, 0.22), mat.dark, 0, 0.475, -0.36, 0, 0, cf);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.04, 0.3, 0.46), mat.steel, s * 0.7, 0.92, -0.02, 0, 0, cf);
  }

  // The silver ribbed crate by the outer wall forward (30): bright metal with raised ribs at its
  // edges and corners, a seam under its lid and a handle on its side.
  {
    const { at: [x, z], turn } = HOLD.crate;
    const cf = frame(x, 0, z, turn);
    const [w, h, d] = [0.72, 0.44, 0.46];
    add(new THREE.BoxGeometry(w, h, d), mat.silver, 0, h / 2, 0, 0, 0, cf);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.035, h + 0.01, 0.035), mat.steel, sx * w / 2, h / 2, sz * d / 2, 0, 0, cf);
    for (const sz of [-1, 1]) for (const y of [0.01, h - 0.07, h]) add(new THREE.BoxGeometry(w, 0.025, 0.03), mat.steel, 0, y, sz * d / 2, 0, 0, cf);
    for (const sx of [-1, 1]) for (const y of [0.01, h]) add(new THREE.BoxGeometry(0.03, 0.025, d), mat.steel, sx * w / 2, y, 0, 0, 0, cf);
    add(new THREE.BoxGeometry(0.16, 0.08, 0.02), mat.dark, 0, h * 0.55, d / 2 + 0.012, 0, 0, cf);
    add(new THREE.BoxGeometry(0.14, 0.02, 0.03), mat.grip, 0, h * 0.5, d / 2 + 0.03, 0, 0, cf);
  }

  // The cargo against the forward-port bulkhead: strapped cases and worn drums.
  {
    const { at: [x, z], turn } = HOLD.cargo;
    const cf = frame(x, 0, z, turn);
    const place = (px, pz, y, w, h, d, yaw, material) => {
      add(new THREE.BoxGeometry(w, h, d), material, px, y + h / 2, pz, yaw, 0, cf);
      for (const edge of [0.02, h - 0.02]) add(new THREE.BoxGeometry(w + 0.015, 0.03, d + 0.015), mat.crateEdge, px, y + edge, pz, yaw, 0, cf);
      add(new THREE.BoxGeometry(w * 0.35, 0.05, 0.02), mat.steel, px, y + h * 0.64, pz + d / 2, yaw, 0, cf);
    };
    place(-0.31, -0.18, 0, 0.64, 0.53, 0.52, 0.03, mat.crate);
    place(-0.31, -0.18, 0.53, 0.44, 0.31, 0.38, -0.06, mat.grey);
    place(0.38, -0.19, 0, 0.54, 0.40, 0.47, -0.04, mat.crate);
    for (const along of [-0.32, 0.29]) {
      add(new THREE.CylinderGeometry(0.18, 0.18, 0.59, 14), mat.drum, along, 0.295, 0.34, 0, 0, cf);
      for (const y of [0.1, 0.47]) add(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 14, 1, true), mat.steel, along, y, 0.34, 0, 0, cf);
      add(new THREE.CylinderGeometry(0.034, 0.034, 0.016, 8), mat.iron, along + 0.08, 0.599, 0.34, 0, 0, cf);
    }
    const stack = frame(0.30, 0, -0.03, 0.16, 0, cf);
    add(new THREE.CylinderGeometry(0.25, 0.28, 0.99, 16), mat.grey, 0, 0.52, 0, 0, 0, stack);
    add(new THREE.CylinderGeometry(0.20, 0.25, 0.18, 16), mat.steel, 0, 1.105, 0, 0, 0, stack);
    for (const y of [0.08, 0.26, 0.57, 0.98]) {
      add(new THREE.CylinderGeometry(0.282 - y * 0.028, 0.282 - y * 0.028, 0.043, 16, 1, true), mat.iron, 0, y, 0, 0, 0, stack);
    }
    add(new THREE.CylinderGeometry(0.108, 0.116, 0.034, 28).rotateX(Math.PI / 2), mat.steel, 0, 0.78, 0.263, 0, 0, stack);
    add(new THREE.CircleGeometry(0.092, 28), mat.dark, 0, 0.78, 0.282, 0, 0, stack);
    for (let i = -2; i <= 2; i += 1) {
      const y = i * 0.032;
      add(new THREE.BoxGeometry(1.85 * Math.sqrt(0.087 ** 2 - y ** 2), 0.01, 0.008), mat.iron, 0, 0.78 + y, 0.287, 0, 0, stack);
    }
  }

  // The engineering station (31), set into a bay in the aft bulkhead: the black panel of lamps
  // with its round scope and the screen of sessions, a desk of switches before it, the bay's
  // posts and header, a dark upper bay with a hose looped across it, and a high-backed chair.
  const { at: [sx, sz], turn: sry } = HOLD.station;
  const st = frame(sx, 0, sz, sry);
  const PANEL_TOP = 1.92;
  const panelAt = ([px, py]) => [(px / 512) - STATION.w / 2, PANEL_TOP - py / 512];  // a point of the panel's canvas, on the panel
  add(new THREE.BoxGeometry(STATION.w + 0.08, STATION.h + 0.06, 0.06), mat.bezel, 0, PANEL_TOP - STATION.h / 2, 0.03, 0, 0, st);
  const lit = panel(canvasTex(1024, 482, stationPanel), 0.85);
  const squares = [
    ...Array.from({ length: 9 }, (_, k) => [100, 96 + k * 36, 26, 28, 0.009]),
    ...Array.from({ length: 8 }, (_, k) => [k % 3 === 2 ? 948 : 910, 84 + k * 34, 26, 26, 0.009]),
    ...Array.from({ length: 4 }, (_, k) => [760 + k * 30, 300, 24, 24, 0.009]),
    [150, 236, 222, 48, 0.006],
  ];
  for (const face of [new THREE.PlaneGeometry(STATION.w, STATION.h), caps([STATION.w, STATION.h], [1024, 482], squares)]) add(face, lit, 0, PANEL_TOP - STATION.h / 2, 0.062, 0, 0, st);
  // Scuffed metal bezels raised round the panel's three sections.
  for (const [px, py, pw, ph] of [[14, 14, 360, 454], [380, 14, 330, 454], [720, 14, 290, 454]]) {
    const [x0, y0] = panelAt([px, py]);
    const [x1, y1] = panelAt([px + pw, py + ph]);
    for (const [cx, cy, bw, bh] of [[(x0 + x1) / 2, y0, x1 - x0 + 0.022, 0.022], [(x0 + x1) / 2, y1, x1 - x0 + 0.022, 0.022],
      [x0, (y0 + y1) / 2, 0.022, y0 - y1], [x1, (y0 + y1) / 2, 0.022, y0 - y1]]) {
      add(new THREE.BoxGeometry(bw, bh, 0.016), mat.bezel, cx, cy, 0.07, 0, 0, st);
    }
  }
  {
    const [x, y] = panelAt(STATION.scope);
    add(new THREE.BoxGeometry(0.24, 0.24, 0.019), mat.bezel, x, y, 0.075, 0, 0, st);
    const shroud = new THREE.LatheGeometry([[0.09, 0], [0.115, 0.023], [0.111, 0.076], [0.090, 0.072], [0.079, 0.019]].map(([r, d]) => new THREE.Vector2(r, d)), 36);
    add(shroud.rotateX(Math.PI / 2), mat.iron, x, y, 0.08, 0, 0, st);
    const glass = new THREE.SphereGeometry(1, 32, 10, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(0.079, 0.079, 0.037);
    add(glass, std('#93A6A5', { rough: 0.23, metal: 0.16, emissive: '#465E5C', ei: 0.34, flat: false }), x, y, 0.096, 0, 0, st);
    for (const [dx, dy] of [[-0.085, 0.095], [0.085, 0.095], [-0.085, -0.095], [0.085, -0.095]]) add(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 6).rotateX(Math.PI / 2), mat.steel, x + dx, y + dy, 0.13, 0, 0, st);
    const knob = new THREE.CylinderGeometry(0.035, 0.035, 0.06, 24);
    knob.rotateX(Math.PI / 2);
    add(knob, mat.dark, x + 0.1, y - 0.24, 0.09, 0, 0, st);
  }
  add(new THREE.BoxGeometry(STATION.w, 0.72, 0.52), mat.grey, 0, 0.36, 0.33, 0, 0, st);
  add(new THREE.BoxGeometry(STATION.w + 0.06, 0.04, 0.58), mat.dark, 0, 0.74, 0.33, 0, 0, st);
  add(new THREE.BoxGeometry(STATION.w - 0.1, 0.06, 0.06), mat.steel, 0, 0.7, 0.6, 0, 0, st);
  const desk = panel(canvasTex(512, 128, switches), 0.7);
  // Its lamps as low caps and its switches as levers between them, where switches() draws them.
  const levers = Array.from({ length: 60 }, (_, i) => {
    const [x, y] = [18 + (i % 15) * (476 / 15), 18 + Math.floor(i / 15) * 23];
    return hash(i * 2.1) < 0.45 ? [x, y, 10, 7, 0.007] : [x + 3, y - 2, 4, 10, 0.016];
  });
  for (const face of [new THREE.PlaneGeometry(1.86, 0.3), caps([1.86, 0.3], [512, 128], levers)]) add(face, desk, 0, 0.775, 0.3, 0, -Math.PI / 2 + 0.3, st);
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.14, HIGH, 0.42), mat.beam, s * (STATION.w / 2 + 0.11), HIGH / 2, 0.21, 0, 0, st);
    add(new THREE.CylinderGeometry(0.03, 0.03, HIGH, 6), mat.pipe, s * (STATION.w / 2 + 0.22), HIGH / 2, 0.08, 0, 0, st);
  }
  add(new THREE.BoxGeometry(STATION.w + 0.36, HIGH - 2.28, 0.44), mat.beam, 0, (HIGH + 2.28) / 2, 0.22, 0, 0, st);
  add(new THREE.PlaneGeometry(STATION.w, 2.28 - PANEL_TOP), panel(canvasTex(512, 96, upperBay), 0.0, { rough: 0.8 }), 0, (2.28 + PANEL_TOP) / 2, 0.02, 0, 0, st);
  {
    const hose = bin();
    const p = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(st).toArray();
    ribbedHose(hose, Array.from({ length: 9 }, (_, i) => {
      const t = (i / 8) * Math.PI;
      return p(-0.55 - 0.42 * Math.cos(t), PANEL_TOP + 0.02 + 0.28 * Math.sin(t), 0.12);
    }), 0.05, 0.1, 16);
    add(fromBin(hose), mat.hose);
  }
  // The station's eight lamps, each with a material of its own so idle can flash them.
  const LAMP_INK = ['#FF5A3A', '#FFB23A', '#CFE6FF'];
  const stationLamps = Array.from({ length: 8 }, (_, i) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.025, 0.015), basic(LAMP_INK[i % 3]));
    lamp.applyMatrix4(frame(-0.3 + i * 0.09, PANEL_TOP - 0.045, 0.07, 0, 0, st));
    zone.add(lamp);
    return { lamp, ink: new THREE.Color(LAMP_INK[i % 3]) };
  });
  // The screen of sessions, painted when they change.
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 512;
  screenCanvas.height = 352;
  const screenTexture = new THREE.CanvasTexture(screenCanvas);
  screenTexture.colorSpace = THREE.SRGBColorSpace;
  const [dw, dh] = [STATION.screen[2] / 512, STATION.screen[3] / 512];
  const display = new THREE.Mesh(new THREE.PlaneGeometry(dw, dh), new THREE.MeshBasicMaterial({ map: screenTexture, color: '#8AAA92', toneMapped: false }));
  {
    const [x, y] = panelAt(STATION.screen);
    display.applyMatrix4(frame(x, y, 0.075, 0, 0, st));
    for (const side of [-1, 1]) {
      add(new THREE.BoxGeometry(dw + 0.08, 0.038, 0.076), mat.bezel, x, y + side * (dh / 2 + 0.017), 0.101, 0, 0, st);
      add(new THREE.BoxGeometry(0.037, dh, 0.076), mat.bezel, x + side * (dw / 2 + 0.017), y, 0.101, 0, 0, st);
    }
  }
  display.name = 'falcon-hold-station';
  zone.add(display);
  // The chair before it (28): a padded seat on a post and a round foot, a tall back of ribbed
  // padding with a headrest, turned to the panel.
  const chair = new THREE.Group();
  chair.name = 'falcon-hold-chair';
  chair.applyMatrix4(frame(0, 0, 1.08, 0, 0, st));
  // A padded block w by h by d with its edges rolled.
  const pillow = (w, h, d, r = 0.025) => {
    const shape = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => new THREE.Vector2(u * (w / 2 - r), v * (h / 2 - r))));
    const g = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 4 });
    g.translate(0, 0, -(d - 2 * r) / 2);
    return smoothed(g, 0.9);
  };
  // The back's shell: a plate with round corners and a rolled rim.
  const shell = (w, h, d, corner, r) => {
    const [x, y] = [w / 2 - r, h / 2 - r];
    const shape = new THREE.Shape();
    shape.moveTo(corner - x, -y);
    for (const [sx, sy, a] of [[1, -1, -0.5], [1, 1, 0], [-1, 1, 0.5], [-1, -1, 1]]) shape.absarc(sx * (x - corner), sy * (y - corner), corner, a * Math.PI, (a + 0.5) * Math.PI, false);
    const g = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 6 });
    return smoothed(g.translate(0, 0, r - d / 2), 0.9);
  };
  // Its cushions the couch's worn leather, tufted as the couch's are; its frame worn metal.
  const padded = mat.upholsteryWorn;
  const along = [1, 0, 0];
  const chairKit = batch();
  for (const [geometry, material, x, y, z] of [
    [new THREE.CylinderGeometry(0.26, 0.28, 0.05, 16), mat.dark, 0, 0.025, 0],
    [new THREE.CylinderGeometry(0.05, 0.055, 0.4, 8), mat.steel, 0, 0.25, 0],
    [new THREE.CylinderGeometry(0.16, 0.16, 0.05, 12), mat.dark, 0, 0.44, 0],
    [new THREE.BoxGeometry(0.5, 0.04, 0.48), mat.bezel, 0, 0.475, 0],
    [puff([0, 0, 0], [along, null, [0, 1, 0]], [0.25, 0.23, 0.06], 1.7), padded, 0, 0.53, 0],
    ...Array.from({ length: 4 }, (_, k) => [puff([0, 0, 0], [along, null, [0, 0, -1]], [0.24, 0.095, 0.055], k * 2.1), padded, 0, 0.7 + k * 0.2, 0.25]),
    [puff([0, 0, 0], [along, null, [0, 0, -1]], [0.17, 0.1, 0.06], 5.3), padded, 0, 1.56, 0.26],
    [shell(0.54, 0.96, 0.04, 0.07, 0.013), mat.bezel, 0, 1.0, 0.32],
    [new THREE.BoxGeometry(0.06, 0.82, 0.06), mat.steel, 0, 1.1, 0.35],
    [pillow(0.07, 0.07, 0.42, 0.02), mat.dark, -0.29, 0.7, 0.02],
    [pillow(0.07, 0.07, 0.42, 0.02), mat.dark, 0.29, 0.7, 0.02],
    [new THREE.BoxGeometry(0.03, 0.18, 0.03), mat.steel, -0.29, 0.6, 0.12],
    [new THREE.BoxGeometry(0.03, 0.18, 0.03), mat.steel, 0.29, 0.6, 0.12],
  ]) chairKit.add(geometry, material, x, y, z);
  chairKit.done(chair);
  zone.add(chair);

  kit.done(zone);

  // The hologram pieces, their faint glow over the board, and the banner shown when a game ends.
  const haze = glow(zone, '#7FD8FF', 1.1, tx, TOP + 0.07, tz, 0.04);
  const pieces = PIECES.map((entry, i) => {
    const { piece, hologram } = creature(i);
    piece.name = `falcon-dejarik-piece-${i}`;
    zone.add(piece);
    return { mesh: piece, hologram, kind: entry.kind, side: entry.side, cell: entry.cell, taken: false };
  });
  const bannerCanvas = document.createElement('canvas');
  bannerCanvas.width = 512;
  bannerCanvas.height = 128;
  const bannerTexture = new THREE.CanvasTexture(bannerCanvas);
  bannerTexture.colorSpace = THREE.SRGBColorSpace;
  // A sprite, so it always faces whoever looks at it, from the couch or standing anywhere.
  const banner = new THREE.Sprite(new THREE.SpriteMaterial({ map: bannerTexture, transparent: true, toneMapped: false, depthWrite: false, fog: false }));
  banner.scale.set(0.64, 0.16, 1);
  banner.position.set(tx, 1.12, tz);
  banner.visible = false;
  zone.add(banner);
  const game = {
    at: [tx, tz], pieces, haze, banner, bannerCanvas, bannerTexture, boardCanvas, boardTexture,
    phase: 'yours', result: null, selected: -1, legal: [], last: null, moving: null, plies: 0, thinkFrom: 0,
    seen: {}, taps: [], drawn: null,
  };
  fresh(game);
  table = game;
  rim.userData.game = game;                         // for a test to read how the game stands

  // The training remote (29): a ball with a dark band, little emitters round it and three stubby
  // aerials, and the flash and bolt it fires.
  const remote = new THREE.Group();
  remote.name = 'falcon-remote';
  remote.position.set(REMOTE_AT[0], 1.5, REMOTE_AT[1]);
  const ball = std('#FFFFFF', { rough: 0.45, metal: 0.35, flat: false });
  ball.map = canvasTex(256, 128, dimples);
  const dents = relief(ball.map.image, { strength: 1.5 });
  if (dents) ball.normalMap = dents;
  metal(ball, { ...brushed, grime: 0.4, chips: 0.01, mirror: 0.4 });
  const dark = std('#26282B', { rough: 0.5, metal: 0.3, flat: false });
  remote.add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 32, 20), ball));
  const remoteKit = batch();
  remoteKit.add(new THREE.CylinderGeometry(0.087, 0.087, 0.03, 32, 1, true), dark);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    remoteKit.add(new THREE.CylinderGeometry(0.012, 0.016, 0.03, 6), dark, Math.sin(a) * 0.085, 0, Math.cos(a) * 0.085, a, Math.PI / 2);
  }
  for (const [x, y, z] of [[0, 1, 0], [0.8, -0.5, 0.3], [-0.6, -0.5, -0.6]]) {
    const dir = new THREE.Vector3(x, y, z).normalize();
    const aerial = new THREE.CylinderGeometry(0.004, 0.006, 0.07, 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    remoteKit.add(aerial, dark, dir.x * 0.11, dir.y * 0.11, dir.z * 0.11);
  }
  remoteKit.done(remote);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), basic('#FF4A2A'));
  eye.position.set(0, 0, 0.086);
  remote.add(eye);
  zone.add(remote);
  const flash = glow(zone, '#FF6A3A', 0.5, 0, -50, 0, 0);
  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), basic('#FF5030', { additive: true, opacity: 0.95, fog: false }));
  bolt.visible = false;
  zone.add(bolt);

  // The room's lamps: warm white at the couch under its tube lamps, the one cool strip at the
  // station, warm by the doorway (it flickers with its strip) and over the shelves.
  let flicker;
  // Three small warm lamps on the walls light the dark between them, spread round the room.
  const spread = [];
  for (const at of wallLamps) {
    const far = (p) => Math.min(Infinity, ...spread.map((q) => Math.hypot(p[0] - q[0], p[2] - q[2])));
    if (spread.length < 3 && (spread.length === 0 ? at[2] > 6.5 : far(at) > 2.2)) spread.push(at);
  }
  const lamps = [
    ['#FFD9A8', 2.4, 4.0, [tx + 0.96 * Math.sin(TABLE_FACE), 1.84, tz + 0.96 * Math.cos(TABLE_FACE)]],
    ['#DCE6F2', 2.8, 4.0, new THREE.Vector3(0, 2.1, 1.1).applyMatrix4(st).toArray()],
    ['#FFE2BC', 2.2, 4.4, [-0.28, 2.25, 6.71], doorLens],
    ['#F2E2C8', 2.6, 4.0, [3.76, 2.24, 4.03]],
    ...spread.map((at) => ['#FFC88E', 0.7, 2.0, at, null, 2]),
  ];
  for (const [colour, power, reach, [x, y, z], lens, decay = 1.4] of lamps) {
    const lamp = new THREE.PointLight(colour, power, reach, decay);
    lamp.position.set(x, y, z);
    zone.add(lamp);
    if (lens) flicker = lampFlicker(lamp, lens, 43);
  }
  // A low fill, warm grey from above and dark brown from below, so what the lamps miss is dim, not
  // black.
  zone.add(new THREE.HemisphereLight('#B0A696', '#3A322A', 0.3));

  // The blast shield, seen from inside the helmet: a dark shell round the eye above and below a
  // thin slit at eye level, a flash in front of the eye for a bolt turned aside or one that
  // stings, the training's tally lit small under the slit, and a clear ball inside the shell that
  // is what a click strikes while it is worn. Each is put at the eye of whatever camera draws it,
  // just before it is drawn, so it never lags the head; it is drawn over everything else.
  const shield = new THREE.Group();
  shield.name = 'falcon-helmet-visor';
  shield.position.copy(helmet.position);
  shield.visible = false;
  const atEye = (mesh) => {
    mesh.frustumCulled = false;
    mesh.onBeforeRender = (renderer, scene, camera) => mesh.matrixWorld.multiplyMatrices(camera.matrixWorld, mesh.matrix);
    shield.add(mesh);
    return mesh;
  };
  const shade = new THREE.MeshBasicMaterial({ color: '#060607', side: THREE.BackSide, transparent: true, opacity: 0.97, depthTest: false, depthWrite: false, fog: false });
  for (const [from, to] of [[0, Math.PI / 2 - SHIELD.slit], [Math.PI / 2 + SHIELD.slit, Math.PI]]) {
    atEye(new THREE.Mesh(new THREE.SphereGeometry(SHIELD.r, 48, 3, 0, TAU, from, to - from), shade)).renderOrder = 20;
  }
  const sting = new THREE.MeshBasicMaterial({
    map: canvasTex(128, 128, (pen, w, h) => {
      const fall = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      fall.addColorStop(0, 'rgba(255, 255, 255, 1)');
      fall.addColorStop(0.35, 'rgba(255, 255, 255, 0.45)');
      fall.addColorStop(1, 'rgba(255, 255, 255, 0)');
      pen.fillStyle = fall;
      pen.fillRect(0, 0, w, h);
    }),
    transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false,
  });
  const burst = atEye(new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), sting));
  burst.position.set(0, 0, -0.2);
  burst.renderOrder = 21;
  const tallyCanvas = document.createElement('canvas');
  tallyCanvas.width = 256;
  tallyCanvas.height = 48;
  const tallyTexture = new THREE.CanvasTexture(tallyCanvas);
  tallyTexture.colorSpace = THREE.SRGBColorSpace;
  const tally = atEye(new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.019), new THREE.MeshBasicMaterial({ map: tallyTexture, transparent: true, depthTest: false, depthWrite: false, fog: false })));
  tally.position.set(0, -0.032, -0.2);
  tally.renderOrder = 21;
  const feel = atEye(new THREE.Mesh(new THREE.SphereGeometry(SHIELD.r * 0.85, 8, 6), new THREE.MeshBasicMaterial({ side: THREE.BackSide, colorWrite: false, depthTest: false, depthWrite: false })));
  feel.renderOrder = 19;
  zone.add(shield);
  const worn = { bench: helmet, shield, shade, burst, tally: { canvas: tallyCanvas, texture: tallyTexture, drawn: null }, on: false, seen: { on: 0, click: 0 }, taps: [], next: 0, live: null, turned: 0, stung: 0, flashAt: -10 };
  shield.userData.worn = worn;                      // for a test to read how the training stands

  // The hold's own shade in its creases and corners (shade.js), from all that stays put in it.
  occlude(zone, { skip: [helmet, shield, remote, ...pieces.map(({ mesh }) => mesh)] });
  cheaperLamps(...Object.values(zones));
  return {
    lampFlicker: flicker,
    table: game,
    helmet: worn,
    remote: { group: remote, eye, flash, bolt, shots: 0, firedAt: -10, aim: new THREE.Vector3(), from: new THREE.Vector3(), asked: 0, near: false },
    station: { canvas: screenCanvas, texture: screenTexture, drawn: null, lamps: stationLamps, warning, alarm: null },
  };
}

// The game on the table, as the last room built has it, for the words shown when a cell or a
// piece is pointed at.
let table = null;
// A click on the helmet or on its shield, noted once for each time the control is worked.
function wear(own, what, state) {
  const helmet = own?.helmet;
  if (!helmet || helmet.seen[what] === state.count) return;
  helmet.seen[what] = state.count;
  helmet.taps.push(what);
}

// The tally inside the shield: bolts turned aside and bolts that stung.
function paintTally(pen, w, h, turned, stung) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = 'rgba(10, 8, 6, 0.6)';
  pen.fillRect(0, 0, w, h);
  text(pen, `TURNED ${turned}`, w * 0.27, h / 2, { font: '600 26px monospace', color: '#A8DCFF', align: 'center', base: 'middle' });
  text(pen, `STUNG ${stung}`, w * 0.75, h / 2, { font: '600 26px monospace', color: '#FF7A5A', align: 'center', base: 'middle' });
}

// A click on the board, noted once for each time a control is worked, for idle to play.
function tap(own, id, state, what) {
  const game = own?.table;
  if (!game || game.seen[id] === state.count) return;
  game.seen[id] = state.count;
  game.taps.push(what);
}

// What pointing at a cell or a piece says, as the game stands.
function tipFor(cell, piece = -1) {
  const game = table;
  if (!game) return '';
  if (game.phase === 'over') return 'Dejarik: click for a new game';
  if (game.phase !== 'yours') return 'Dejarik: the ship is moving';
  const at = piece >= 0 ? game.pieces[piece].cell : cell;
  const move = game.legal.find((entry) => entry.to === at);
  const there = game.pieces.findIndex((entry) => !entry.taken && entry.cell === at);
  if (move) return move.take >= 0 ? `Dejarik: take the ${PIECES[move.take].name} here` : 'Dejarik: move here';
  if (there >= 0) return `${PIECES[there].name}, ${KINDS[PIECES[there].kind].words}${PIECES[there].side ? ' (the ship\'s)' : ': pick it'}`;
  return 'Dejarik: your move, pick one of your blue-tinted pieces';
}

export const controls = [
  { id: 'hold-couch', part: 'falcon-couch', kind: 'seat', act: 'sit', label: 'Couch: sit at the dejarik table', seat: { eye: COUCH_SEAT.eye, look: COUCH_SEAT.look } },
  { id: 'hold-dejarik', part: 'falcon-dejarik', kind: 'table', label: 'Dejarik table: start a new game', seconds: 0.3, move: (p, own, state) => tap(own, 'rim', state, { fresh: true }) },
  ...Array.from({ length: 25 }, (_, cell) => ({
    id: `hold-dejarik-cell-${cell}`, part: `falcon-dejarik-cell-${cell}`, kind: 'cell', label: 'Dejarik board', seconds: 0.2,
    tip: () => tipFor(cell), move: (p, own, state) => tap(own, `cell${cell}`, state, { cell }),
  })),
  ...PIECES.map((entry, piece) => ({
    id: `hold-dejarik-piece-${piece}`, part: `falcon-dejarik-piece-${piece}`, kind: 'piece', label: `Dejarik piece: ${entry.name}`, seconds: 0.2,
    tip: () => tipFor(-1, piece), move: (p, own, state) => tap(own, `piece${piece}`, state, { piece }),
  })),
  { id: 'hold-remote', part: 'falcon-remote', kind: 'remote', label: 'Training remote: let it fire', seconds: 0.3, move: (p, own, state) => {
    if (own?.remote) own.remote.asked = state.count;
  } },
  { id: 'hold-helmet', part: 'falcon-helmet', kind: 'helmet', label: 'Practice helmet: put it on, blast shield down, and train blind against the remote', seconds: 0.2, move: (p, own, state) => wear(own, 'on', state) },
  { id: 'hold-visor', part: 'falcon-helmet-visor', kind: 'visor', label: 'Blast shield down: click as you feel a bolt close in; click between bolts to take the helmet off', seconds: 0.2, move: (p, own, state) => wear(own, 'click', state) },
  { id: 'hold-station', part: 'falcon-hold-station', kind: 'screen', act: 'sessions', label: 'Engineering station: the sessions aboard', seconds: 0.4 },
  { id: 'hold-chair', part: 'falcon-hold-chair', kind: 'seat', act: 'sit', label: 'Station chair: sit at the engineering station', seat: { eye: STATION_CHAIR.eye, look: STATION_CHAIR.look, stand: STATION_CHAIR.stand } },
];

const ALARM = new THREE.Color('#FF2A1A');
const DARK = new THREE.Color('#3A0E0A');

///////////////
// The dejarik game
///////////////

// The game: the owner's blue-based pieces against the ship's amber, a move each in turn.
// A piece steps up to its reach through empty cells and takes an enemy piece by stepping onto it,
// when its bite is at least the other's hide. Whoever loses every piece, or has no move on their
// turn, has lost; after LONGEST moves the side with more worth left on the board wins.

// Every move the piece `i` can make: [{ piece, to, take, from }], take the piece taken or -1.
function movesOf(pieces, i) {
  const me = pieces[i];
  const kind = KINDS[me.kind];
  const at = new Map();
  pieces.forEach((entry, k) => { if (!entry.taken) at.set(entry.cell, k); });
  const out = [];
  const seen = new Set([me.cell]);
  let edge = [me.cell];
  for (let step = 0; step < kind.reach; step += 1) {
    const next = [];
    for (const c of edge) {
      for (const n of NEXT[c]) {
        if (seen.has(n)) continue;
        seen.add(n);
        const there = at.get(n);
        if (there === undefined) {
          out.push({ piece: i, to: n, take: -1, from: me.cell });
          next.push(n);
        } else if (pieces[there].side !== me.side && kind.bite >= KINDS[pieces[there].kind].hide) {
          out.push({ piece: i, to: n, take: there, from: me.cell });
        }
      }
    }
    edge = next;
  }
  return out;
}
const movesFor = (pieces, side) => pieces.flatMap((entry, i) => (entry.side === side && !entry.taken ? movesOf(pieces, i) : []));
const after = (pieces, move) => pieces.map((entry, i) => ({ ...entry, cell: i === move.piece ? move.to : entry.cell, taken: entry.taken || i === move.take }));
const worthOf = (pieces, side) => pieces.reduce((sum, entry) => sum + (entry.side === side && !entry.taken ? KINDS[entry.kind].worth : 0), 0);

// The ship's move: the best take it can make, less what the owner could take back at once, and
// otherwise closing on a piece it can take. Ties fall by a fixed table, so a game can be replayed.
function shipMove(pieces, ply) {
  let best = null;
  let most = -Infinity;
  movesFor(pieces, 1).forEach((move, n) => {
    const next = after(pieces, move);
    let score = move.take >= 0 ? 10 * KINDS[pieces[move.take].kind].worth : 0;
    const back = movesFor(next, 0).filter((entry) => entry.take >= 0).map((entry) => KINDS[next[entry.take].kind].worth);
    score -= 8 * Math.max(0, ...back);
    const kind = KINDS[pieces[move.piece].kind];
    const prey = next.filter((entry) => entry.side === 0 && !entry.taken && kind.bite >= KINDS[entry.kind].hide).map((entry) => STEPS[move.to][entry.cell]);
    if (prey.length) score -= 0.6 * Math.min(...prey);
    score += 0.4 * hash(ply * 31 + n);
    if (score > most) {
      most = score;
      best = move;
    }
  });
  return best;
}

// Set the pieces out for a new game.
function fresh(game) {
  game.pieces.forEach((entry, i) => {
    entry.cell = PIECES[i].cell;
    entry.taken = false;
    entry.mesh.visible = true;
    entry.mesh.scale.setScalar(1);
    entry.mesh.rotation.set(0, 0, 0);
    stand(game, entry);
  });
  Object.assign(game, { phase: 'yours', result: null, selected: -1, legal: [], last: null, moving: null, plies: 0 });
}

// A piece put on its cell, facing across the board toward the other side's start (the owner's
// start round bearing PI / 2 about the table, the ship's round -PI / 2).
function stand(game, entry) {
  const [x, z] = cellAt(entry.cell);
  entry.mesh.position.set(game.at[0] + x, ON_BOARD, game.at[1] + z);
  entry.mesh.rotation.set(0, entry.side === 0 ? Math.PI / 2 : -Math.PI / 2, 0);
}

// The game ends when a side has lost every piece, has no move on its turn, or the moves run out.
function settle(game, toMove) {
  const plain = (side) => game.pieces.some((entry) => entry.side === side && !entry.taken);
  let result = null;
  if (!plain(1)) result = 'win';
  else if (!plain(0)) result = 'loss';
  else if (!movesFor(game.pieces, toMove).length) result = toMove === 0 ? 'loss' : 'win';
  else if (game.plies >= LONGEST) {
    const [mine, theirs] = [worthOf(game.pieces, 0), worthOf(game.pieces, 1)];
    result = mine > theirs ? 'win' : mine < theirs ? 'loss' : 'drawn';
  }
  if (result) {
    game.phase = 'over';
    game.result = result;
  }
  return !!result;
}

function begin(game, move, t) {
  game.moving = { ...move, start: t, side: game.pieces[move.piece].side };
  game.phase = 'moving';
  game.selected = -1;
  game.legal = [];
}

// The owner's click: pick one of their pieces, then a cell it can go to.
function click(game, what, t) {
  if (what.fresh || game.phase === 'over') {
    fresh(game);
    return;
  }
  if (game.phase !== 'yours') return;
  const cell = what.piece !== undefined ? game.pieces[what.piece].cell : what.cell;
  const move = game.legal.find((entry) => entry.to === cell);
  if (move) {
    begin(game, move, t);
    return;
  }
  const there = game.pieces.findIndex((entry) => !entry.taken && entry.cell === cell);
  game.selected = there >= 0 && game.pieces[there].side === 0 ? there : -1;
  game.legal = game.selected >= 0 ? movesOf(game.pieces, game.selected) : [];
}

const smooth = (p) => p * p * (3 - 2 * p);
const between = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));

// A move as it plays: a hop from cell to cell; or, for a take, the taker closes in, lifts the
// other piece high over its head, and throws it down off the edge of the board.
function playMove(game, t) {
  const move = game.moving;
  const piece = game.pieces[move.piece];
  const [tx, tz] = game.at;
  const [fx, fz] = cellAt(move.from);
  const [gx, gz] = cellAt(move.to);
  const long = move.take >= 0 ? TAKE_TIME : STEP_TIME;
  const p = Math.min(1, (t - move.start) / long);
  piece.mesh.rotation.y = Math.atan2(-(gx - fx), -(gz - fz));
  if (move.take < 0) {
    const k = smooth(p);
    piece.mesh.position.set(tx + fx + (gx - fx) * k, ON_BOARD + Math.sin(Math.PI * p) * 0.06, tz + fz + (gz - fz) * k);
  } else {
    // Up to the other piece, most of the way; then into its cell once it is thrown.
    const k = 0.7 * smooth(between(p, 0, 0.3)) + 0.3 * smooth(between(p, 0.72, 1));
    const [px, pz] = [fx + (gx - fx) * k, fz + (gz - fz) * k];
    piece.mesh.position.set(tx + px, ON_BOARD + 0.02 * Math.sin(Math.PI * between(p, 0.3, 0.72)), tz + pz);
    const victim = game.pieces[move.take].mesh;
    const lift = smooth(between(p, 0.3, 0.55));
    const throwing = between(p, 0.68, 1);
    const [ox, oz] = [gx / Math.hypot(gx, gz || 1e-6), gz / Math.hypot(gx, gz || 1e-6)];
    const overhead = [px, ON_BOARD + 0.2, pz];
    const outside = [ox * 0.75, ON_BOARD - 0.2, oz * 0.75];
    if (throwing <= 0) {
      victim.position.set(tx + gx + (overhead[0] - gx) * lift, ON_BOARD + (overhead[1] - ON_BOARD) * lift, tz + gz + (overhead[2] - gz) * lift);
      victim.rotation.z = Math.PI * lift;
    } else {
      const s = throwing * throwing;
      victim.position.set(tx + overhead[0] + (outside[0] - overhead[0]) * throwing, overhead[1] + 0.05 * Math.sin(Math.PI * throwing) - (overhead[1] - outside[1]) * s, tz + overhead[2] + (outside[2] - overhead[2]) * throwing);
      victim.rotation.z = Math.PI + 4 * throwing;
      victim.scale.setScalar(Math.max(0.05, 1 - 0.8 * throwing));
    }
  }
  if (p < 1) return;
  piece.cell = move.to;
  stand(game, piece);
  if (move.take >= 0) game.pieces[move.take].taken = true;
  for (const entry of game.pieces) entry.mesh.visible = !entry.taken;
  game.last = { from: move.from, to: move.to, side: move.side };
  game.moving = null;
  game.plies += 1;
  const next = move.side === 0 ? 1 : 0;
  if (settle(game, next)) return;
  game.phase = next === 1 ? 'thinking' : 'yours';
  game.thinkFrom = t;
}

function playTable(t, table) {
  for (const what of table.taps.splice(0)) click(table, what, t);
  if (table.phase === 'moving') playMove(table, t);
  if (table.phase === 'thinking' && t - table.thinkFrom > THINK) {
    const move = shipMove(table.pieces, table.plies);
    if (move) begin(table, move, t);
    else settle(table, 1);
  }
  // The board is painted again only when what it shows has changed.
  const key = JSON.stringify([table.phase, table.moving?.side, table.result, table.selected, table.legal.map((entry) => entry.to), table.last]);
  if (key !== table.drawn) {
    table.drawn = key;
    paintBoard(table.boardCanvas.getContext('2d'), table.boardCanvas.width, table.boardCanvas.height, table);
    table.boardTexture.needsUpdate = true;
    paintBanner(table.bannerCanvas.getContext('2d'), table.bannerCanvas.width, table.bannerCanvas.height, table.result);
    table.bannerTexture.needsUpdate = true;
    table.banner.visible = !!table.result;
  }
  // The banner bobs a little over the board.
  if (table.banner.visible) table.banner.position.y = 1.12 + 0.015 * Math.sin(t * 2);
  // The holograms flicker a little, as projected light does; the chosen piece glows brighter.
  const flick = 0.89 + 0.025 * Math.sin(t * 23) + (Math.sin(t * 3.1) > 0.97 ? -0.04 : 0);
  table.pieces.forEach((entry, i) => {
    entry.hologram.opacity = flick;
    entry.hologram.emissiveIntensity = i === table.selected ? 0.54 + 0.10 * Math.sin(t * 8) : 0.21;
  });
  table.haze.material.opacity = 0.026 + 0.009 * Math.sin(t * 5.3);
}

// The remote drifts in slow loops and turns; worked, it fires a little red bolt at the owner's
// chest with a flash at its emitter.
// Where the remote waits in its `n`th stop: about its spot, a little up or down.
const stopAt = (n) => [REMOTE_AT[0] + 0.6 * (spin(n * 3.1) - 0.5) * 2, 1.35 + 0.35 * spin(n * 5.7), REMOTE_AT[1] + 0.6 * (spin(n * 7.3) - 0.5) * 2];
const spin = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const STOP = 1.7;                                   // seconds from one dart to the next
const DART = 0.22;                                  // seconds a dart takes

function playRemote(t, remote, drive, helmet) {
  const g = remote.group;
  const blind = !!helmet?.on;
  // Darts and stops: still for most of each STOP, then a quick dart to the next.
  const n = Math.floor(t / STOP);
  const into = t - n * STOP;
  const k = into < DART ? (into / DART) * (into / DART) * (3 - (2 * into) / DART) : 1;
  const [a, b] = [stopAt(n - 1), stopAt(n)];
  g.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + 0.015 * Math.sin(t * 9), a[2] + (b[2] - a[2]) * k);
  const feet = drive.feet;
  // With the shield down it keeps its distance, so its bolts have a flight to be felt in.
  if (blind && feet) {
    const [dx, dz] = [g.position.x - feet.x, g.position.z - feet.z];
    const off = Math.hypot(dx, dz);
    if (off < BLIND.keep) {
      const [ux, uz] = off > 0.01 ? [dx / off, dz / off] : [Math.sin(TABLE_FACE), Math.cos(TABLE_FACE)];
      g.position.x = feet.x + ux * BLIND.keep;
      g.position.z = feet.z + uz * BLIND.keep;
    }
  }
  if (feet) g.rotation.y = Math.atan2(feet.x - g.position.x, feet.z - g.position.z) + 0.3 * Math.sin(t * 0.7);
  // It fires on its own at the owner when they come within reach, now and then while they stay;
  // with the helmet's shield down it fires at its own pace wherever they are in the hold.
  const near = !blind && !!feet && drive.zone === 'hold' && Math.hypot(feet.x - g.position.x, feet.z - g.position.z) < 3.2;
  if (near && (!remote.near || t - remote.firedAt > 2.6 + 1.5 * spin(n))) remote.asked = remote.shots + 1;
  remote.near = near;
  if (blind && helmet.live === null && t >= helmet.next) {
    remote.asked = remote.shots + 1;
    helmet.next = t + BLIND.flight + BLIND.gap + BLIND.more * spin(remote.shots * 2.3 + 0.7);
  }
  if (remote.asked !== remote.shots) {
    remote.shots = remote.asked;
    remote.firedAt = t;
    remote.flight = blind ? BLIND.flight : 0.4;
    if (blind) helmet.live = t;
    remote.from.copy(g.position);
    if (feet) remote.aim.set(feet.x, (feet.y ?? 0) + 1.15, feet.z);
    else remote.aim.copy(g.position).add(new THREE.Vector3(0, -1, 1));
  }
  const since = t - remote.firedAt;
  remote.flash.position.copy(g.position);
  remote.flash.material.opacity = since < 0.2 ? 1 - since / 0.2 : 0;
  remote.eye.material.color.set(since < 0.5 || Math.sin(t * 4) > 0.6 ? '#FF4A2A' : '#5A1A10');
  // The bolt: about 0.4 seconds from the remote to the owner, a short streak, unseen with the
  // shield down.
  if (since < 0.4 && !blind) {
    const s = since / 0.4;
    const head = remote.from.clone().lerp(remote.aim, s);
    const tail = remote.from.clone().lerp(remote.aim, Math.max(0, s - 0.12));
    remote.bolt.visible = true;
    remote.bolt.position.copy(head).add(tail).multiplyScalar(0.5);
    remote.bolt.scale.set(1, Math.max(0.01, head.distanceTo(tail)), 1);
    remote.bolt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), head.clone().sub(tail).normalize());
  } else {
    remote.bolt.visible = false;
  }
}

// The helmet: put on, its shield comes down over the eye; a click late in a bolt's flight turns
// the bolt aside with a pale blue flash, a bolt let through stings red, and a click with no bolt
// coming takes the helmet off, as leaving the hold does. The shell warms red as a bolt closes in,
// so it can be felt coming.
const SHADE = new THREE.Color('#060607');
const WARM = new THREE.Color('#8A1A0C');
const TURNED = new THREE.Color('#A8DCFF');
const STUNG = new THREE.Color('#FF3A1A');
function playHelmet(t, helmet, drive) {
  if (!helmet) return;
  for (const what of helmet.taps.splice(0)) {
    if (what === 'on' && !helmet.on) {
      Object.assign(helmet, { on: true, next: t + 1.4, live: null, turned: 0, stung: 0, flashAt: -10 });
    } else if (what === 'click' && helmet.on) {
      if (helmet.live === null) helmet.on = false;
      else if (t - helmet.live >= BLIND.flight * (1 - BLIND.ward)) {
        helmet.turned += 1;
        helmet.live = null;
        helmet.flashAt = t;
        helmet.burst.material.color.copy(TURNED);
      }
    }
  }
  if (helmet.on && drive.zone !== 'hold') helmet.on = false;
  if (!helmet.on) helmet.live = null;
  if (helmet.live !== null && t - helmet.live > BLIND.flight) {
    helmet.stung += 1;
    helmet.live = null;
    helmet.flashAt = t;
    helmet.burst.material.color.copy(STUNG);
  }
  helmet.shield.visible = helmet.on;
  helmet.bench.visible = !helmet.on;
  if (!helmet.on) return;
  const close = helmet.live === null ? 0 : Math.min(1, (t - helmet.live) / BLIND.flight);
  helmet.shade.color.copy(SHADE).lerp(WARM, close ** 1.5);
  const key = `${helmet.turned} ${helmet.stung}`;
  if (key !== helmet.tally.drawn) {
    helmet.tally.drawn = key;
    paintTally(helmet.tally.canvas.getContext('2d'), helmet.tally.canvas.width, helmet.tally.canvas.height, helmet.turned, helmet.stung);
    helmet.tally.texture.needsUpdate = true;
  }
  const since = t - helmet.flashAt;
  helmet.burst.material.opacity = since < 0.35 ? 1 - since / 0.35 : 0;
  helmet.burst.scale.setScalar(1 + since * 1.5);
}

export function idle(t, own, drive = {}) {
  if (!own?.table) return;
  own.lampFlicker(t);
  playTable(t, own.table);
  playRemote(t, own.remote, drive, own.helmet);
  playHelmet(t, own.helmet, drive);
  // The station's display: repainted only when the sessions change, and twice a second while one
  // waits on the owner, so its row blinks.
  const sessions = drive.sessions ?? [];
  const alarm = !!drive.cloister;
  const blink = alarm && Math.floor(t * 2) % 2 === 1;
  const key = JSON.stringify([!!drive.empty, blink, sessions.map((entry) => [entry.key, entry.name, entry.status])]);
  const station = own.station;
  if (key !== station.drawn) {
    station.drawn = key;
    const canvas = station.canvas;
    paintSessions(canvas.getContext('2d'), canvas.width, canvas.height, sessions, !!drive.empty, blink);
    station.texture.needsUpdate = true;
  }
  // The station's lamps flash red and the lamp over the door pulses while a session waits.
  const flash = Math.floor(t * 4) % 2 === 0;
  if (alarm || station.alarm !== alarm) {
    station.alarm = alarm;
    station.lamps.forEach(({ lamp, ink }, i) => lamp.material.color.copy(alarm ? ((i % 2 === 0) === flash ? ALARM : DARK) : ink));
    station.warning.material.color.copy(DARK).lerp(ALARM, alarm ? 0.5 + 0.5 * Math.sin(t * 2.4 * Math.PI * 2) : 0);
  }
}
