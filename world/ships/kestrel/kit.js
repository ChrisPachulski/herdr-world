// The Kestrel's own materials and fittings, shared by every file in this folder: the palette, the
// room's surfaces, a batch that merges static parts by material, the loft the body and its fairings
// are built with, plain stencil lettering and decals laid on the skin, and `motion`: what the
// canopy and the ladder are doing, which the hull, the way aboard, the cockpit and the flight all
// read. Lettering is this world's own: the registration KS-07 and plain English stencils.
import { THREE, std, basic, place, text, canvasTex } from '../../../storyboard/rig.js';
import { BODY, sectionAt, OPEN, SILL, RAIL, HOLD } from './plan.js';

// The colours. A working courier (frames 15-17): a plain white body, the operator's one strong
// colour (the Kestrel's orange) on the fins and the tip fairings, a black anti-glare panel ahead of
// the windscreen (07, 09), a dark heat-shield underside in tiles (14, 10). Inside: grey riveted
// structure, black panels with bright screens, worn khaki and green seat cushions, red webbing in
// the hold (26-34, 40).
export const PAL = {
  hull: '#ECEDEA',
  plate: '#C9CCCF',
  dark: '#2E3338',
  accent: '#E8792B',
  shield: '#23272C',                                // the heat-shield tiles under the body and wings
  tile: '#1A1D21',                                  // the grid between them
  glare: '#15181B',                                 // the anti-glare panel
  metal: '#8C9298',                                 // bare metal: nozzles, struts, rails
  soot: '#3A3633',
  ladder: '#F2C230',                                // the ladder's rails, painted to be seen (23)
  rescue: '#F2C230',
  danger: '#C8342A',
  structure: '#7E858C',                             // grey riveted structure inside (33)
  panel: '#202428',                                 // the instrument panel's face
  cushion: '#7A7454',                               // worn khaki (29)
  cushion2: '#56624A',                              // and green
  webbing: '#B23A2E',                               // red webbing (40)
  strap: '#3E4A5C',                                 // blue-grey harness straps (26)
  screen: '#06101A',
  green: '#6DFFA8',
  blue: '#7CCBFF',
  amber: '#FFB627',
  red: '#FF4B3E',
  white: '#E6EEFF',
  glass: '#8FB8D0',
  burn: '#FFC27A',                                  // the engines' core, warm
  plume: '#FF9A4A',
};
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
// The hull's paint, as kestrel.js hands it to the ship kit.
export const PAINT = { hull: PAL.hull, plate: PAL.plate, dark: PAL.dark, rough: 0.45, metal: 0.05 };

export const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const smooth = (k) => {
  const c = clamp(k);
  return c * c * (3 - 2 * c);
};

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

///////////////
// Materials
///////////////

let shared = null;
// The surfaces the inside is built of, made once and shared.
export function surfaces() {
  if (shared) return shared;
  shared = {
    structure: std(PAL.structure, { rough: 0.7, metal: 0.25 }),
    lining: std('#5A6068', { rough: 0.85 }),
    panel: std(PAL.panel, { rough: 0.6, metal: 0.1 }),
    dark: std(PAL.dark, { rough: 0.6, metal: 0.2 }),
    frame: std('#1E2226', { rough: 0.5, metal: 0.4 }),
    metal: std(PAL.metal, { rough: 0.4, metal: 0.6 }),
    cushion: std(PAL.cushion, { rough: 0.95, flat: false }),
    cushion2: std(PAL.cushion2, { rough: 0.95, flat: false }),
    strap: std(PAL.strap, { rough: 0.9 }),
    webbing: std(PAL.webbing, { rough: 0.9 }),
    floor: std('#3A3F45', { rough: 0.9, metal: 0.2 }),
    hull: std(PAL.hull, { rough: 0.5 }),
    pane: basic(PAL.glass, { opacity: 0.1, side: THREE.DoubleSide, fog: false }),
  };
  return shared;
}

const lamps = new Map();
// A lamp that glows in its own colour, unlit by the room.
export function lit(color) {
  if (!lamps.has(color)) lamps.set(color, basic(color, { fog: false }));
  return lamps.get(color);
}

///////////////
// Building
///////////////

// Static parts, gathered by material and merged into one mesh each when done: many small parts
// stay at a few draw calls.
export function batch() {
  const lots = new Map();
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const spot = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const keep = (g, material) => {
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!lots.has(material)) lots.set(material, []);
    lots.get(material).push(g);
    return g;
  };
  // Add a geometry, placed at x, y, z and turned (yaw ry, then pitch rx, then roll rz).
  function add(geometry, material, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    euler.set(rx, ry, rz, 'YXZ');
    g.applyMatrix4(matrix.compose(spot.set(x, y, z), turn.setFromEuler(euler), one));
    return keep(g, material);
  }
  // Add a geometry already placed by a matrix.
  function put(geometry, material, placed) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.applyMatrix4(placed);
    return keep(g, material);
  }
  // A box of w by h running from a to b, longer by `grow` so that corners close.
  function bar(a, b, w, h, material, grow = 0) {
    put(new THREE.BoxGeometry(w, h, 1), material, barMatrix(a, b, grow));
  }
  // Merge everything added into `parent`, one mesh for each material. Returns the meshes.
  function done(parent, shadow = true) {
    const made = [];
    for (const [material, list] of lots) {
      const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
      const position = new Float32Array(count * 3);
      const normal = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      let k = 0;
      for (const g of list) {
        position.set(g.attributes.position.array, k * 3);
        normal.set(g.attributes.normal.array, k * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, k * 2);
        k += g.attributes.position.count;
        g.dispose();
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      merged.computeBoundingSphere();
      made.push(place(parent, new THREE.Mesh(merged, material), 0, 0, 0, shadow));
    }
    lots.clear();
    return made;
  }
  return { add, put, bar, done };
}

const ALONG = new THREE.Vector3(0, 0, 1);
// The matrix that stretches a unit-long box along z into a bar from a to b.
export function barMatrix(a, b, grow = 0) {
  const from = new THREE.Vector3(...a);
  const way = new THREE.Vector3(...b).sub(from);
  const length = way.length() + grow;
  const at = from.clone().addScaledVector(way, 0.5);
  const turn = new THREE.Quaternion().setFromUnitVectors(ALONG, way.normalize());
  return new THREE.Matrix4().compose(at, turn, new THREE.Vector3(1, 1, length));
}

// A bar of w by h running from a to b, as its own mesh.
export function bar(parent, a, b, w, h, material, grow = 0, shadow = true) {
  const mesh = place(parent, new THREE.Mesh(new THREE.BoxGeometry(w, h, 1), material), 0, 0, 0, shadow);
  barMatrix(a, b, grow).decompose(mesh.position, mesh.quaternion, mesh.scale);
  return mesh;
}

// The geometry of a skin stretched through rings that run from tail to nose, each { z, pts } with
// the same number of [x, y] points, anticlockwise seen from the nose. open(i, j) leaves out the
// face between rings i and i + 1 along edge j. Both ends are capped unless `caps` is false.
export function loftShape(rings, open = () => false, caps = true) {
  const points = [];
  const face = (a, b, c) => points.push(...a, ...b, ...c);
  const at = (r, j) => [r.pts[j % r.pts.length][0], r.pts[j % r.pts.length][1], r.z];
  for (let i = 0; i + 1 < rings.length; i += 1) {
    for (let j = 0; j < rings[i].pts.length; j += 1) {
      if (open(i, j)) continue;
      face(at(rings[i], j), at(rings[i], j + 1), at(rings[i + 1], j));
      face(at(rings[i], j + 1), at(rings[i + 1], j + 1), at(rings[i + 1], j));
    }
  }
  if (caps) {
    for (const [r, aft] of [[rings[0], true], [rings[rings.length - 1], false]]) {
      const n = r.pts.length;
      const mid = [r.pts.reduce((s, p) => s + p[0], 0) / n, r.pts.reduce((s, p) => s + p[1], 0) / n, r.z];
      for (let j = 0; j < n; j += 1) {
        if (aft) face(mid, at(r, j + 1), at(r, j));
        else face(mid, at(r, j), at(r, j + 1));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// The same skin as a mesh in `parent`.
export function loft(parent, rings, material, open, shadow = true) {
  return place(parent, new THREE.Mesh(loftShape(rings, open), material), 0, 0, 0, shadow);
}

// The body's section at z as `n` points round it (n a multiple of 4), anticlockwise seen from the
// nose, starting on the +x widest line: plan.js's superellipse, upper half by its own power and
// lower half by its own. `grow` scales it about its middle (a seam band, a shadow skin).
export function sectionRing(z, n = 24, grow = 1) {
  const s = sectionAt(z);
  const pts = [];
  for (let k = 0; k < n; k += 1) {
    const a = (k / n) * Math.PI * 2;
    const c = Math.cos(a);
    const v = Math.sin(a);
    const up = v >= 0;
    const p = up ? s.pa : s.pb;
    const ry = up ? s.top - s.mid : s.mid - s.belly;
    const x = s.hw * Math.sign(c) * Math.abs(c) ** (2 / p);
    const y = ry * Math.sign(v) * Math.abs(v) ** (2 / p);
    pts.push([x * grow, s.mid + y * grow]);
  }
  return { z, pts };
}

// The body's rings at every station and at each extra z in `cuts`, tail to nose.
export function bodyRings(n = 24, cuts = []) {
  const zs = [...new Set([...BODY.map((row) => row[0]), ...cuts])].sort((a, b) => a - b);
  return zs.map((z) => sectionRing(z, n));
}

// A soft round glow lying flat on a surface, r across, at x, y, z: light thrown on the deck.
// Its material's opacity is what lights it (0 dark).
let poolTexture = null;
export function pool(parent, color, r, x, y, z) {
  poolTexture ??= canvasTex(128, 128, (pen) => {
    const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, 'rgba(255,255,255,1)');
    fade.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 128, 128);
  });
  const material = new THREE.MeshBasicMaterial({ map: poolTexture, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * r, 2 * r).rotateX(-Math.PI / 2), material);
  mesh.position.set(x, y, z);
  mesh.renderOrder = 2;
  parent.add(mesh);
  return mesh;
}

///////////////
// Lettering
///////////////

// Plain stencil lettering, `size` pixels high.
export function stencil(pen, words, x, y, size, color = '#20252C', align = 'left') {
  text(pen, words, x, y, { font: `700 ${Math.round(size)}px ${FACE}`, color, align, track: `${Math.max(1, Math.round(size * 0.1))}px` });
}

// A picture of `words` in one colour on a clear ground, w by h metres at `ppm` pixels a metre.
export function lettering(words, w, h, color = '#20252C', ppm = 220) {
  return canvasTex(Math.max(8, Math.round(w * ppm)), Math.max(8, Math.round(h * ppm)), (pen, cw, ch) => {
    pen.clearRect(0, 0, cw, ch);
    stencil(pen, words, cw / 2, ch * 0.78, ch * 0.72, color, 'center');
  });
}

// A flat picture of w by h at `at`, its face turned to `normal`, its top toward `up` (projected
// off the normal), drawn just proud of the skin so it never fights it.
export function decal(parent, texture, w, h, at, normal, up = [0, 1, 0]) {
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  const z = new THREE.Vector3(...normal).normalize();
  const y = new THREE.Vector3(...up).addScaledVector(z, -new THREE.Vector3(...up).dot(z)).normalize();
  const x = y.clone().cross(z);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  mesh.position.set(...at).addScaledVector(z, 0.006);
  parent.add(mesh);
  return mesh;
}

///////////////
// Motion
///////////////

// What the Kestrel is doing, kept here so the hull, the way aboard, the cockpit and the flight
// read the same numbers. `track` brings it up to date every frame aboard (kestrel.js idle);
// `doors` and the controls set the rest.
//   now       seconds, the last frame seen
//   phase     drive.phase
//   flight    drive.flight: 0 at rest to 1 in flight
//   inside    the feet are in the room: on the sill inboard of the doorway, in the cockpit or hold
//   ajar      how open the engine has the "doors", eased, 0 to 1
//   shut      how far the canopy has come down over the seated owner, 0 open to 1 shut
//   seatedAt  when the owner sat, or null
//   stow      the ladder switch in the cockpit holds the ladder up while the owner is aboard
export const motion = {
  now: 0,
  phase: 'docked',
  flight: 0,
  inside: false,
  ajar: 0,
  shut: 0,
  seatedAt: null,
  stow: false,
};

// The canopy: how long the owner sits before it comes down, how long it takes to come down, and
// how long to swing open again when they stand.
export const CANOPY = { wait: 0.6, down: 1.8, up: 1.2 };

// Whether the feet are in the room, by their own place: inboard of the doorway on the sill, or
// down in the cockpit or the hold.
export function inRoom(feet) {
  if (!feet) return false;
  return feet.x < SILL.x[0] && feet.x > -1.3 && feet.z > HOLD.aft - 0.3 && feet.z < 3.2 && feet.y > HOLD.floor - 0.3 && feet.y < RAIL + 0.3;
}

// Bring `motion` up to date at t with what the cabin is doing (contract.md, drive): the canopy
// comes down a moment after the owner sits, goes up as they stand, and is shut in every phase but
// docked.
export function track(t, drive = {}) {
  const dt = clamp(t - motion.now, 0, 0.1);
  motion.now = t;
  motion.phase = drive.phase ?? 'docked';
  motion.flight = drive.flight ?? 0;
  if (drive.feet) motion.inside = inRoom(drive.feet);
  else if (drive.zone !== undefined) motion.inside = drive.zone === 'cockpit' || drive.zone === 'hold';
  let shut = motion.shut;
  if (motion.phase !== 'docked') {
    shut += dt / CANOPY.down;
  } else if (drive.seated) {
    motion.seatedAt ??= t;
    if (t - motion.seatedAt >= CANOPY.wait) shut += dt / CANOPY.down;
  } else {
    motion.seatedAt = null;
    shut -= dt / CANOPY.up;
  }
  motion.shut = clamp(shut);
  if (!motion.inside && motion.phase === 'docked') motion.stow = false;
  return motion;
}

// How far open the canopy stands, 0 shut to 1 at OPEN: from outside it follows the engine's
// "doors"; with the owner in the room it stands open until they sit and it comes down.
export function opened() {
  if (motion.phase !== 'docked') return 0;
  return (motion.inside ? 1 : motion.ajar) * (1 - smooth(motion.shut));
}
// The canopy's turn about its hinge along the -x rail now (+ swings it up and over to -x).
export const canopyTurn = () => OPEN * smooth(opened());

// How far out the ladder is, 0 stowed in its bay to 1 down on the deck: with the doors from
// outside; with the owner aboard, down while the canopy is up, unless the ladder switch holds it;
// stowed in flight.
export function ladderOut() {
  if (motion.phase !== 'docked') return 0;
  if (!motion.inside) return motion.ajar;
  return motion.stow ? 0 : 1 - smooth(motion.shut);
}

// Put `motion` back as it is with no one aboard (the tests start from here).
export function rest() {
  Object.assign(motion, { now: 0, phase: 'docked', flight: 0, inside: false, ajar: 0, shut: 0, seatedAt: null, stow: false });
}

