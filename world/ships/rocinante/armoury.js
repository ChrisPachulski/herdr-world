// The gun locker: a steel cabinet on the suit store's wall with four carbines and a shotgun in its
// rack, ammo cans on the shelf over them, a keypad on its side and two mesh doors. The suit store's
// Blender model has none (the show's frames do not show where it is); it hangs out of their sight.
import { THREE, std, text, canvasTex } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { surfaces, lamps, bin, meshes, mesh, cube, rod, pipe, block, hitBox, FACE, COLOURS } from './kit.js';

const PI = Math.PI;
const [DEEP, WIDE, HIGH] = [0.4, 1.34, 1.95];
const SWING = 1.75;                                 // how far a door swings open, radians (100 degrees)

// The gun locker's stencil on its header.
function gunHeader(pen, w, h) {
  pen.fillStyle = '#20262C';
  pen.fillRect(0, 0, w, h);
  text(pen, 'SMALL ARMS', w * 0.06, h * 0.52, { font: `700 ${Math.round(h * 0.56)}px ${FACE}`, color: '#E8ECEF', base: 'middle', track: '4px' });
  text(pen, 'AUTH REQUIRED', w * 0.94, h * 0.52, { font: `600 ${Math.round(h * 0.36)}px ${FACE}`, color: COLOURS.yellow, align: 'right', base: 'middle', track: '2px' });
}

///////////////
// Shapes
///////////////

const UP = new THREE.Vector3(0, 1, 0);

// Everything of a geometry put into a heap, moved by `matrix`. The heaps' materials are laid on by
// projection, so its map is left at nothing.
function put(into, geometry, matrix) {
  const part = geometry.index ? geometry.toNonIndexed() : geometry;
  if (matrix) part.applyMatrix4(matrix);
  for (const v of part.attributes.position.array) into.position.push(v);
  for (const v of part.attributes.normal.array) into.normal.push(v);
  for (let i = 0; i < part.attributes.position.count; i += 1) into.uv.push(0, 0);
  part.dispose();
}

// A moulded part: a box w by h by d about [x, y, z], turned by `turn`, its edges rolled to `radius`.
function soft(into, w, h, d, x, y, z, radius, { turn = 0, steps = 1 } = {}) {
  put(into, roundedBox(w, h, d, radius, steps), new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z));
}

// A small part of the same kind, its edges eased as the kit's blocks are.
function chip(into, w, h, d, x, y, z, turn = 0) {
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  block(into, [x, y, z], [[c, 0, -s], [0, 1, 0], [s, 0, c]], [w / 2, h / 2, d / 2]);
}

// A part turned on a lathe: `profile` lists [radius, distance] from its foot at `base` out along `way`.
function turned(into, profile, base, way, sides = 12) {
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...way));
  const at = new THREE.Matrix4().makeRotationFromQuaternion(turn).setPosition(...base);
  put(into, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), at);
}

// The lathe's profile of a closed round bar `long` with eased ends; and of a screw's head.
const bar = (r, long, ease = r * 0.35) => [[0, 0], [r - ease, 0], [r - ease * 0.3, ease * 0.3], [r, ease], [r, long - ease], [r - ease * 0.3, long - ease * 0.3], [r - ease, long], [0, long]];

const SCREW = [[0.008, 0], [0.007, 0.003], [0, 0.005]];

// A plate sawn to an outline of [z, y] corners about [x, y, z] and `thick` across the room, its edges
// rolled to `ease`.
function sawn(into, outline, thick, [x, y, z], ease = 0.006) {
  const shape = new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(-a, b)));
  const depth = thick - 2 * ease;
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelThickness: ease, bevelSize: ease, bevelOffset: -ease, bevelSegments: 1 });
  geometry.translate(0, 0, -depth / 2);
  put(into, smoothed(geometry, 0.85), new THREE.Matrix4().makeRotationY(PI / 2).setPosition(x, y, z));
}

// How a printed plate is finished: enamel, or the builder's brushed steel, lit by the room's lamps as
// the wall it hangs on is.
const WORN = { ship: 'rocinante', room: 'room', ahead: 0, dirt: '#2A2622', bare: '#8C949A', scale: 1.3, grime: 0.3, relief: 0.2, spread: 0.2 };

const PRINT = {
  enamel: { rough: 0.55, metal: 0.1, wear: { ...WORN, chips: 0.002, mirror: 0.25, set: 'plastic', setScale: 0.5, setStrength: [1, 2, 1.4] } },
  steel: { rough: 0.42, metal: 0.2, wear: { ...WORN, chips: 0, mirror: 0.5, set: 'metal', setScale: 0.4, setStrength: [1.4, 2, 1.2] } },
};

function printed(draw, w, h, finish) {
  const material = std('#FFFFFF', { rough: finish.rough, metal: finish.metal, flat: false });
  material.map = canvasTex(Math.round(w), Math.round(h), draw);
  return wear(material, finish.wear);
}

// A rim of four rolled bars `wide` across standing `deep` proud round a face w by h about [x, y, z],
// which looks along `ry`.
function rim(into, w, h, [x, y, z], ry, wide, deep) {
  const [right, out] = [[Math.cos(ry), -Math.sin(ry)], [Math.sin(ry), Math.cos(ry)]];
  const lift = deep / 2 - 0.004;
  for (const s of [-1, 1]) {
    chip(into, w + wide * 2, wide, deep, x + out[0] * lift, y + s * (h + wide) / 2, z + out[1] * lift, ry);
    const side = s * (w + wide) / 2;
    chip(into, wide, h, deep, x + right[0] * side + out[0] * lift, y, z + right[1] * side + out[1] * lift, ry);
  }
}

// A stencilled plate hung on a wall: its print, set in a moulded tray with a rolled rim, and the four
// screws that hold it.
function plaque(zone, bins, w, h, draw, { x, y, z, ry = 0, ppm, finish = PRINT.enamel, tray = 'dark', wide = 0.014 }) {
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), printed(draw, w * ppm, h * ppm, finish));
  face.position.set(x, y, z);
  face.rotation.y = ry;
  zone.add(face);
  const [right, out] = [[Math.cos(ry), -Math.sin(ry)], [Math.sin(ry), Math.cos(ry)]];
  chip(bins[tray], w + wide, h + wide, 0.03, x - out[0] * 0.017, y, z - out[1] * 0.017, ry);
  rim(bins[tray], w, h, [x, y, z], ry, wide, 0.014);
  const inset = Math.min(0.03, h * 0.13);
  for (const u of [-1, 1]) {
    for (const v of [-1, 1]) {
      const side = u * (w / 2 - inset);
      turned(bins.steel, SCREW, [x + right[0] * side, y + v * (h / 2 - inset), z + right[1] * side], [out[0], 0, out[1]], 8);
    }
  }
}

// An ammo can `long` along the wall at [x, y, z], its middle: a rolled body with a stamped front, the
// lid's lip and its bail handle.
function ammoCan(bins, long, x, y, z) {
  soft(bins.dark, 0.17, 0.16, long - 0.01, x, y - 0.005, z, 0.014);
  cube(bins.dark, 0.18, 0.026, long, x, y + 0.062, z);
  cube(bins.dark, 0.012, 0.08, long - 0.07, x - 0.085, y - 0.02, z);
  cube(bins.steel, 0.01, 0.05, 0.034, x - 0.091, y + 0.05, z);
  const reach = long * 0.25;
  pipe(bins.steel, [[x, y + 0.07, z - reach], [x, y + 0.1, z - reach], [x, y + 0.1, z + reach], [x, y + 0.07, z + reach]], 0.006, 8);
}

// A carbine stood butt down in the rack at z, its side to the room: the shaped stock, the receiver
// with its magazine and grip, the slotted hand guard, the sights and the barrel; a shotgun is longer,
// with its tube under the barrel.
const STOCK = [[-0.055, 0.12], [0.046, 0.12], [0.055, 0.14], [0.044, 0.3], [0.036, 0.43], [-0.03, 0.43], [-0.034, 0.34], [-0.055, 0.25]];
const RECEIVER = [[-0.036, 0.41], [0.042, 0.41], [0.052, 0.45], [0.052, 0.76], [0.042, 0.79], [-0.03, 0.79], [-0.036, 0.75]];
const GRIP = [[-0.03, 0.51], [-0.03, 0.56], [-0.105, 0.485], [-0.1, 0.45], [-0.082, 0.44]];
const MAGAZINE = [[-0.03, 0.59], [-0.03, 0.655], [-0.08, 0.662], [-0.122, 0.68], [-0.13, 0.63], [-0.085, 0.604]];
function longGun(bins, x, z, shotgun = false) {
  const at = [x, 0, z];
  sawn(bins.black, STOCK, 0.044, at, 0.009);
  cube(bins.black, 0.05, 0.018, 0.106, x, 0.121, z - 0.004);
  sawn(bins.dark, RECEIVER, 0.056, at, 0.007);
  cube(bins.steel, 0.062, 0.09, 0.034, x, 0.645, z + 0.006);
  sawn(bins.black, GRIP, 0.034, at, 0.008);
  if (!shotgun) sawn(bins.black, MAGAZINE, 0.032, at, 0.006);
  const guard = shotgun ? [0.84, 1.04] : [0.79, 1.09];
  soft(bins.dark, 0.058, guard[1] - guard[0], 0.074, x, (guard[0] + guard[1]) / 2, z, 0.014);
  for (let y = guard[0] + 0.05; y < guard[1] - 0.03; y += 0.066) cube(bins.black, 0.062, 0.026, 0.036, x, y, z, ['+v', '-v']);
  sawn(bins.black, [[0.04, 0.5], [0.058, 0.51], [0.058, 0.76], [0.04, 0.78]], 0.022, at, 0.004);
  cube(bins.black, 0.03, 0.05, 0.03, x, 0.55, z + 0.066);
  const top = shotgun ? 1.36 : 1.3;
  const muzzle = [[0.0125, -0.24], [0.0125, top - 1.09], [0.0185, top - 1.082], [0.0185, top - 1.004], [0.0165, top - 1], [0.009, top - 1], [0.008, top - 1.03]];
  turned(bins.black, muzzle, [x, 1, z + (shotgun ? 0.014 : 0)], [0, 1, 0], 10);
  if (shotgun) turned(bins.steel, bar(0.017, 0.45), [x, 0.77, z - 0.022], [0, 1, 0], 10);
}

///////////////
// Building
///////////////

// The cabinet in `parent`, its back at `at` on a wall and facing `turn` (0 toward -x). Gives its two
// doors, each with how far it turns to open.
export function gunLocker(parent, at, turn = 0) {
  const root = new THREE.Group();
  root.position.set(...at);
  root.rotation.y = turn;
  parent.add(root);
  const mats = surfaces();
  const live = lamps();
  const bins = Object.fromEntries(['rib', 'bulkhead', 'dark', 'black', 'steel', 'strip', 'red'].map((name) => [name, bin()]));
  // Its body, the rifles in their rack and the shotgun, ammo
  // cans on the shelf over them, the keypad, the stencilled header, and the two mesh doors.
  const [cx0, cx1] = [-DEEP, 0];
  const [cz0, cz1] = [-WIDE / 2, WIDE / 2];
  const cw = cx1 - cx0;
  const cmid = (cz0 + cz1) / 2;
  for (const z of [cz0 + 0.02, cz1 - 0.02]) soft(bins.rib, cw, HIGH, 0.04, (cx0 + cx1) / 2, HIGH / 2, z, 0.014, { steps: 2 });
  soft(bins.rib, cw, 0.18, cz1 - cz0, (cx0 + cx1) / 2, HIGH - 0.09, cmid, 0.02, { steps: 2 });
  soft(bins.rib, cw, 0.1, cz1 - cz0, (cx0 + cx1) / 2, 0.05, cmid, 0.02);
  cube(bins.bulkhead, 0.02, HIGH, cz1 - cz0 - 0.08, cx1 - 0.01, HIGH / 2, cmid, ['+u']);
  cube(bins.strip, 0.03, 0.02, cz1 - cz0 - 0.2, cx0 + 0.08, HIGH - 0.2, cmid);
  soft(bins.steel, 0.06, 0.06, cz1 - cz0 - 0.1, cx1 - 0.12, 1.02, cmid, 0.016);
  soft(bins.steel, 0.12, 0.04, cz1 - cz0 - 0.1, cx1 - 0.1, 0.12, cmid, 0.012);
  // A rubber fork on the rail either side of each barrel.
  for (const dz of [0.2, 0.44, 0.68, 0.92, 1.18]) for (const s of [-1, 1]) cube(bins.black, 0.07, 0.034, 0.02, cx1 - 0.155, 1.02, cz0 + dz + s * 0.05, ['+u']);
  [0.0, 0.24, 0.48, 0.72].forEach((dz) => longGun(bins, cx1 - 0.14, cz0 + 0.2 + dz));
  longGun(bins, cx1 - 0.14, cz0 + 1.18, true);
  soft(bins.rib, cw - 0.04, 0.03, cz1 - cz0 - 0.08, (cx0 + cx1) / 2 + 0.02, 1.45, cmid, 0.01);
  [[0.25, 0.3], [0.62, 0.3], [1.02, 0.22]].forEach(([dz, l]) => {
    ammoCan(bins, l, cx1 - 0.15, 1.55, cz0 + dz);
  });
  // The keypad on its side: a moulded box, its lamp and three rows of keys.
  soft(bins.dark, 0.12, 0.2, 0.03, cx0 + 0.1, 1.2, cz1 + 0.015, 0.011, { steps: 2 });
  cube(bins.red, 0.06, 0.018, 0.01, cx0 + 0.1, 1.27, cz1 + 0.031);
  for (const row of [0, 1, 2]) for (const col of [-1, 0, 1]) cube(bins.steel, 0.02, 0.02, 0.012, cx0 + 0.1 + col * 0.028, 1.14 + row * 0.03, cz1 + 0.033, ['-w']);
  plaque(root, bins, cz1 - cz0 - 0.1, 0.14, gunHeader, { x: cx0 - 0.005, y: HIGH - 0.09, z: cmid, ry: -PI / 2, ppm: 420, wide: 0.01 });
  const high = HIGH - 0.3;
  const leafWide = (cz1 - cz0) / 2 - 0.03;
  const leaves = [cz0 + 0.02, cz1 - 0.02].map((hz, k) => {
    const s = k === 0 ? 1 : -1;
    const hinge = new THREE.Group();
    hinge.position.set(cx0 - 0.02, 0.11, hz);
    root.add(hinge);
    const grille = bin();
    for (const z of [0.02, leafWide - 0.02]) soft(grille, 0.03, high, 0.04, 0, high / 2, s * z, 0.011);
    for (const y of [0.02, high / 2, high - 0.02]) soft(grille, 0.028, 0.04, leafWide - 0.01, 0, y, s * leafWide / 2, 0.011);
    for (let z = 0.1; z < leafWide - 0.05; z += 0.08) rod(grille, [0, 0.02, s * z], [0, high - 0.02, s * z], 0.0065, 8);
    for (const y of [high * 0.25, high * 0.75]) rod(grille, [0, y, s * 0.03], [0, y, s * (leafWide - 0.03)], 0.0065, 8);
    // The latch's box and its lever, and the knuckles the leaf hangs by.
    soft(grille, 0.04, 0.22, 0.03, -0.03, high * 0.55, s * (leafWide - 0.08), 0.011);
    turned(grille, bar(0.011, 0.034), [-0.045, high * 0.58, s * (leafWide - 0.08)], [-1, 0, 0], 8);
    cube(grille, 0.012, 0.11, 0.022, -0.078, high * 0.58 - 0.035, s * (leafWide - 0.08));
    for (const y of [0.16, high / 2 + 0.14, high - 0.16]) turned(grille, bar(0.013, 0.09), [-0.016, y - 0.045, s * 0.006], [0, 1, 0], 8);
    mesh(hinge, grille, mats.rib, `roci-gun-leaf-${k}`);
    hinge.userData.turn = -s * SWING;
    return hinge;
  });
  hitBox(root, 'roci-gun-locker', 0.3, high, cz1 - cz0 - 0.1, cx0 - 0.12, 0.11 + high / 2, cmid);
  meshes(root, bins, { ...mats, strip: live.strip, red: live.red }, 'gun-locker');
  return leaves;
}
