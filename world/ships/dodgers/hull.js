// Duck Dodgers' ship from outside: the Protectorate starship of the series Duck Dodgers (2003-2005),
// built from plan.js and design.md ('The hull'), frames 01 to 13 and 40. A long silver-grey cigar
// with a soft pointed nose and a rounded tail with no nozzle of its own, drawn in flat cel colour
// with the series' dark blue ink line round it. A thin teal stripe runs the whole top line; a
// darker teal band runs high on each flank; teal panels lie along the back by the fin and along
// the belly. Two raised canopies on the top line: the long low teal-trimmed ridge over the bridge
// with three unlit ovals (01), and the taller teal housing just ahead of the fin with three lit
// ovals and a lit slatted windscreen (02, 06, 07, 12). One swept dorsal fin raked back past the
// tail, its trailing edge a teal panel cut into four stripes with five small spikes, a lens-shaped
// pod across it (02, 12, 40). Two small steel-blue swept fins on the aft flanks (11). Two white
// nacelles on long flat teal pylons, each a pink rim round a glowing bowl at its front and the
// violet-white flame at its rear (03, 05, 06, 07, 40). On each flank the black slot with its grey
// tube, the outlined square, two dots, the lamp panel with its two big cream lamps, six cream
// portholes, one green light and the small teal oval by the nose (01, 02, 12, 40). The ball
// turret under the belly (09, 10). No red anywhere, no lettering: the frames name the ship nowhere.
//
// The markings, seams and rivets are painted on one canvas laid round the body (u along it from
// the tail, v round it from the top line); what glows (ports, lamps, lights, ovals) is drawn as
// geometry over it so it can be lit. The ink line is a shell drawn on its back faces just outside
// each big shape. The three short legs are invention (no frame shows the ship landed).
//
//   build(g, m)              fills g with the hull; returns the parts engines() moves
//   engines(parts, drive, t) the nacelles' bowls and flames with what the ship is doing
//
// Coordinates are the hull's (plan.js): metres, +z the nose, +y up, +x port, the deck y = 0. A
// bearing round the body is 0 on the top line, PI / 2 on the flank, PI on the keel; `s` is the
// side, +1 port, -1 starboard.
import { THREE } from '../../../storyboard/rig.js';
import { leg } from '../stock.js';
import { BODY, LENGTH, NACELLE, PYLON, FIN, WINGLETS, CANOPY, FLANK, TEAL, TURRET, LEGS, atT, radiusAt, axisAt } from './plan.js';
import { PAL, TAU, cel, lit, inked, rod, clamp, smooth } from './kit.js';

const SIDES = [1, -1];                              // port, starboard
const PLAIN = '#FFFFFF';                            // no colour of its own: the canvas laid on it carries the colour
const Z = new THREE.Vector3(0, 0, 1);

// The hull's own fittings that plan.js does not hold, each read off the frames named.
const SKIN = { long: 2048, round: 1024 };                            // the body's painted canvas: pixels along it and round it
const INK = { body: 0.045, drum: 0.03, canopy: 0.025, fin: 0.035 };  // the ink line's width round each big shape
// The grey teardrop pod lying across the fin by its leading edge, blunt forward and pointed aft,
// two dark dots on each face (02, 12, 40): its middle along the body, its height over the fin's
// root, its half length and its radius.
const POD = { t: 0.111, h: 1.1, half: 1.25, r: 0.15 };
// The nacelle's side outline from its rear (0) to its front (1), as a share of NACELLE.r (02, 03,
// 12): a ribbed mouth at the rear, the full drum, and the front closing to the pink rim at RIM,
// the glowing bowl standing out of it as a soft cone (BOWL).
const DRUM = [[0, 0.5], [0.025, 0.56], [0.05, 0.62], [0.08, 0.78], [0.12, 0.9], [0.18, 0.97], [0.25, 1], [0.75, 1],
  [0.82, 0.98], [0.88, 0.93], [0.92, 0.86], [0.94, 0.8]];
const RIM = 0.94;
const BOWL = [[0.935, 0.8], [0.965, 0.68], [0.99, 0.48], [1.008, 0.24], [1.016, 0]];
// The ring of square purple-blue windows near each drum's front: three show from either side (02,
// 12), two from astern (07), so four round it.
const WINDOWS = { u: 0.8, size: 0.45, n: 6 };
const FLAME = { r: 0.4, short: 1.5, long: 3 };      // the violet-white flame at each nacelle's rear: its radius, its length lifting and flying (03, 05)

///////////////
// Shapes
///////////////

// A surface of revolution about the z axis: rows of [z, r, u, y] from aft to fore, `around` sides,
// each row's circle about the height y (0 if not given), its uv u along it and v round it from the
// top. With `out` every point is pushed that far along its outward normal, which makes the ink
// shell round it.
function revolve(rows, around, out = 0) {
  const position = [];
  const normal = [];
  const uv = [];
  const index = [];
  rows.forEach(([z, r, u, y = 0], i) => {
    const [za, ra, , ya = 0] = rows[Math.max(0, i - 1)];
    const [zb, rb, , yb = 0] = rows[Math.min(rows.length - 1, i + 1)];
    const slope = (rb - ra) / Math.max(zb - za, 1e-6);
    const rise = (yb - ya) / Math.max(zb - za, 1e-6);
    for (let j = 0; j <= around; j += 1) {
      const b = (j / around) * TAU;
      const n = new THREE.Vector3(Math.sin(b), Math.cos(b), -(slope + rise * Math.cos(b))).normalize();
      position.push(r * Math.sin(b) + out * n.x, y + r * Math.cos(b) + out * n.y, z + out * n.z);
      normal.push(n.x, n.y, n.z);
      uv.push(u, j / around);
    }
  });
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let j = 0; j < around; j += 1) {
      const a = i * (around + 1) + j;
      const b = a + around + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

// A surface from a grid of points: `at(i, j)` for i along (aft to fore) and j across (starboard to
// port over the top), so its faces look outward.
function grid(along, across, at) {
  const position = [];
  const uv = [];
  const index = [];
  for (let i = 0; i < along; i += 1) {
    for (let j = 0; j < across; j += 1) {
      position.push(...at(i / (along - 1), j / (across - 1)));
      uv.push(i / (along - 1), j / (across - 1));
    }
  }
  for (let i = 0; i < along - 1; i += 1) {
    for (let j = 0; j < across - 1; j += 1) {
      const a = i * across + j;
      const b = a + across;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A flat outline [[a, b], ...] extruded `thick` and turned so its a runs along `x`, its b along `y`
// and its thickness along x cross y, centred on that, from `origin`. Its faces take the first
// material, its edges the second.
function plate(outline, thick, x, y, origin) {
  const shape = new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(a, b)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
  geometry.translate(0, 0, -thick / 2);
  const z = new THREE.Vector3().crossVectors(x, y);
  geometry.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z));
  geometry.translate(...origin);
  return geometry;
}

// A mesh whose geometry is moved to its own middle, so the ink shell scales round it.
function centred(geometry, material) {
  geometry.computeBoundingBox();
  const middle = geometry.boundingBox.getCenter(new THREE.Vector3());
  geometry.translate(-middle.x, -middle.y, -middle.z);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(middle);
  return mesh;
}

// The ink: a face for discs and rings, a shell drawn on its back faces round a shape.
let inks = null;
const inkMats = () => (inks ??= { face: lit(PAL.ink), shell: lit(PAL.ink, { side: THREE.BackSide }) });

///////////////
// On the body
///////////////

// The body's top line at t, where the fin and the canopies stand.
const top = (t) => axisAt(t) + radiusAt(t);

// The body's surface at t and bearing b on side s, `out` metres off it: the point and the outward normal.
function skin(t, b, s = 1, out = 0) {
  const r = radiusAt(t);
  const slope = (radiusAt(t + 0.002) - radiusAt(t - 0.002)) / (0.004 * LENGTH);
  const rise = (axisAt(t + 0.002) - axisAt(t - 0.002)) / (0.004 * LENGTH);
  const n = new THREE.Vector3(s * Math.sin(b), Math.cos(b), -(slope + rise * Math.cos(b))).normalize();
  const p = new THREE.Vector3(s * r * Math.sin(b), axisAt(t) + r * Math.cos(b), atT(t)).addScaledVector(n, out);
  return { p, n };
}

// Lays a flat mesh (drawn in its own xy plane, facing +z) on the body, its x toward the nose.
function lay(mesh, t, b, s, out) {
  const { p, n } = skin(t, b, s, out);
  const along = Z.clone().addScaledVector(n, -n.z).normalize();
  const up = new THREE.Vector3().crossVectors(n, along);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, up, n));
  mesh.position.copy(p);
  return mesh;
}

// A round lamp, port or light on the body: an ink disc and the lit face over it, `along` by
// `round` metres. Returns the face.
function lamp(g, t, b, s, along, round, material, name) {
  const edge = lay(new THREE.Mesh(new THREE.CircleGeometry(1, 20), inkMats().face), t, b, s, 0.012);
  edge.scale.set(along + 0.03, round + 0.03, 1);
  g.add(edge);
  const face = lay(new THREE.Mesh(new THREE.CircleGeometry(1, 20), material), t, b, s, 0.02);
  face.scale.set(along, round, 1);
  face.name = name;
  g.add(face);
  return face;
}

///////////////
// The paint
///////////////

// A canvas `wide` by `high` and its pen.
function canvasOf(wide, high) {
  const canvas = document.createElement('canvas');
  canvas.width = wide;
  canvas.height = high;
  return [canvas, canvas.getContext('2d')];
}

// The canvas as a texture laid on uv as drawn: u across it, v down it.
function textureOf(canvas, anisotropy) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = anisotropy;
  return texture;
}

// The canvas laid round the body: the silver-grey skin, the teal stripe, band and panels, the
// flank's slot, square, dots, lamp panel and nose oval, the turret's hatch, the belly's inked
// seams and rivet dots (01, 02, 04, 08, 09, 10, 12).
function bodyPaint() {
  const { long: W, round: H } = SKIN;
  const [canvas, pen] = canvasOf(W, H);
  const X = (t) => t * W;
  const Y = (b, s) => ((s > 0 ? b : TAU - b) / TAU) * H;
  const half = (t, metres) => metres / Math.max(radiusAt(t), 0.05);  // a width round the body as a bearing
  const ink = (width) => {
    pen.lineWidth = width;
    pen.strokeStyle = PAL.ink;
    pen.lineJoin = 'round';
    pen.stroke();
  };
  const path = (points, s, close = true) => {
    pen.beginPath();
    points.forEach(([t, b], i) => (i ? pen.lineTo(X(t), Y(b, s)) : pen.moveTo(X(t), Y(b, s))));
    if (close) pen.closePath();
  };
  const shape = (points, s, fill, edge = 3) => {
    path(points, s);
    if (fill) {
      pen.fillStyle = fill;
      pen.fill();
    }
    if (edge) ink(edge);
  };
  const box = (t0, t1, b0, b1, s, fill, edge) => shape([[t0, b0], [t1, b0], [t1, b1], [t0, b1]], s, fill, edge);
  const oval = (t, b, along, round, s, fill, edge = 3, tilt = 0) => {
    pen.beginPath();
    pen.ellipse(X(t), Y(b, s), (along / LENGTH) * W, (half(t, round) / TAU) * H, s * tilt, 0, TAU);
    if (fill) {
      pen.fillStyle = fill;
      pen.fill();
    }
    if (edge) ink(edge);
  };
  const line = (points, s, width = 2.5) => {
    path(points, s, false);
    ink(width);
  };
  const rivet = (t, b, s) => oval(t, b, 0.035, 0.035, s, PAL.hullShade, 1.5);

  pen.fillStyle = PAL.hull;
  pen.fillRect(0, 0, W, H);

  for (const s of SIDES) {
    // The belly's panel seams and rivet dots (09, 10): rings round the underside and a seam
    // along it, rivets along each ring.
    for (const t of [0.1, 0.19, 0.31, 0.43, 0.52, 0.66, 0.74, 0.83]) {
      line([[t, 2.3], [t + 0.012, 2.75], [t + 0.012, Math.PI]], s);
      for (const b of [2.45, 2.85]) rivet(t + 0.004 + (b - 2.3) * 0.02, b, s);
    }
    line([[0.08, 2.5], [0.85, 2.5]], s);
    // The upper flank's seams: the break at the forward canopy's aft end with three small vent
    // slats under the band (01), and the one at its front.
    line([[0.47, 0.08], [0.47, 1.05]], s);
    line([[0.68, 0.08], [0.69, 0.5]], s);
    for (let k = 0; k < 3; k += 1) box(0.428 + k * 0.014, 0.44 + k * 0.014, 0.97, 1.02, s, PAL.hullShade, 2);
    // Teal: the panels along the back by the fin (04), the band high on the flank under a lighter
    // line (01, 12), and the panels along the belly (08).
    const [k0, k1] = TEAL.back.t;
    box(k0, (k0 + k1) / 2 - 0.004, 0.22, 0.55, s, PAL.tealDeep);
    box((k0 + k1) / 2 + 0.004, k1, 0.22, 0.55, s, PAL.tealDeep);
    box(k0 + 0.02, k1, 0.62, 0.86, s, PAL.tealDeep);
    const [lo, hi] = TEAL.band.bearing;
    const [n0, n1] = TEAL.band.t;
    shape([[n0 + 0.06, hi - 0.06], [n0 + 0.1, lo + 0.04], [n1 - 0.04, lo + 0.04], [n1, lo + 0.02], [n1 - 0.1, lo + 0.16], [n1 - 0.2, hi]], s, PAL.teal);
    shape([[n0, (lo + hi) / 2 + 0.05], [n0 + 0.08, lo + 0.1], [n1 - 0.02, lo + 0.1], [n1 - 0.12, lo + 0.22], [n1 - 0.22, hi + 0.02], [n0 + 0.08, hi + 0.02]], s, PAL.tealFlank);
    // The belly is plain pale skin: its panels are inked seams only (09, 10).
    for (const [t0, t1, c0, c1] of [[0.21, 0.27, 2.42, 2.82], [0.3, 0.355, 2.68, 3.0], [0.39, 0.46, 2.38, 2.72], [0.5, 0.56, 2.62, 2.96], [0.66, 0.7, 2.42, 2.78]]) {
      box(t0, t1, c0, c1, s, null, 2.5);
      rivet(t0 + 0.006, c0 + 0.05, s);
      rivet(t1 - 0.006, c1 - 0.05, s);
    }
    // The flank: the black slot (its grey tube is drawn over it), the outlined square forward of
    // it, the two dots under its forward end, the lamp panel low under its aft half with three
    // small lit ports aft of it (01, 02, 12), and the small teal oval by the nose (01).
    const { slot, square, dots, lamps, oval: nose } = FLANK;
    const sh = (t) => half(t, slot.high / 2);
    shape([[slot.t[0], slot.bearing - sh(slot.t[0])], [slot.t[1], slot.bearing - sh(slot.t[1])],
      [slot.t[1], slot.bearing + sh(slot.t[1])], [slot.t[0], slot.bearing + sh(slot.t[0])]], s, PAL.slot);
    const sq = square.size / 2;
    box(square.t - (sq * square.long) / LENGTH, square.t + (sq * square.long) / LENGTH, square.bearing - half(square.t, sq), square.bearing + half(square.t, sq), s, null, 4);
    for (const k of [-1, 1]) oval(dots.t + k * (0.09 / LENGTH), dots.bearing, 0.04, 0.04, s, PAL.hull, 2.5);
    const lh = (t) => half(t, lamps.high / 2);
    const [l0, l1] = lamps.t;
    shape([[l0, lamps.bearing - lh(l0)], [l1 - 0.008, lamps.bearing - lh(l1)], [l1 + 0.008, lamps.bearing + lh(l1)], [l0, lamps.bearing + lh(l0)]], s, PAL.teal);
    box(l0 + 0.004, l1, lamps.bearing + lh(l0) * 0.45, lamps.bearing + lh(l0), s, PAL.tealDeep, 2);
    for (let k = 0; k < 3; k += 1) oval(l0 - 0.03 + k * 0.009, lamps.bearing - 0.12, 0.06, 0.06, s, PAL.cream, 2);
    oval(nose.t, nose.bearing, 0.3, 0.07, s, PAL.teal, 3, -0.12);
    // The teal caps: the bow's tip, and the glazed cap closing the tail with its two glazing bars
    // (02, 12, 13).
    box(0.982, 1.001, -0.01, Math.PI + 0.01, s, PAL.teal, 3);
    box(-0.001, 0.035, -0.01, Math.PI + 0.01, s, PAL.teal, 3);
    for (const b of [0.75, 1.55]) line([[0, b], [0.035, b]], s, 3);
  }
  // The teal stripe along the top line, tapering into both ends (02, 12).
  const ends = (t) => smooth((t - TEAL.stripe.t[0]) / 0.03) * smooth((TEAL.stripe.t[1] - t) / 0.03);
  const edge = [];
  for (let t = TEAL.stripe.t[0]; t <= TEAL.stripe.t[1] + 1e-9; t += 0.01) edge.push([t, Math.min(half(t, TEAL.stripe.half) * ends(t), 0.5)]);
  for (const s of SIDES) {
    path([[TEAL.stripe.t[0], 0], ...edge, [TEAL.stripe.t[1], 0]], s);
    pen.fillStyle = PAL.teal;
    pen.fill();
    line(edge, s, 3);
  }
  // The turret's square dark hatch on the keel, an inner frame round its opening (09, 10).
  const hb = half(TURRET.t, TURRET.hatch / 2);
  const ht = TURRET.hatch / 2 / LENGTH;
  box(TURRET.t - ht, TURRET.t + ht, Math.PI - hb, Math.PI + hb, 1, PAL.hatch, 4);
  box(TURRET.t - ht * 0.7, TURRET.t + ht * 0.7, Math.PI - hb * 0.7, Math.PI + hb * 0.7, 1, PAL.windowDark, 2);
  return textureOf(canvas, 8);
}

// The canvas round each nacelle's drum, u along it from the rear and v round it from the top:
// white, the ribbed mouth, a teal ring behind the windows, a long pale teal panel with three dots
// on either side and short ones over and under, inked seams (02, 06, 07, 12).
function drumPaint() {
  const W = 512;
  const H = 256;
  const [canvas, pen] = canvasOf(W, H);
  const rect = (u0, u1, v0, v1, fill, edge = 2.5) => {
    pen.beginPath();
    pen.rect(u0 * W, v0 * H, (u1 - u0) * W, (v1 - v0) * H);
    if (fill) {
      pen.fillStyle = fill;
      pen.fill();
    }
    pen.lineWidth = edge;
    pen.strokeStyle = PAL.ink;
    pen.stroke();
  };
  pen.fillStyle = PAL.white;
  pen.fillRect(0, 0, W, H);
  pen.fillStyle = PAL.hullShade;
  pen.fillRect(0, 0, 0.07 * W, H);
  for (let k = 0; k < 4; k += 1) rect(0.012 + k * 0.016, 0.02 + k * 0.016, 0, 1, PAL.tube, 1.5);
  rect(0.74, 0.77, -0.1, 1.1, PAL.teal);
  for (const u of [0.1, 0.24, 0.66, 0.9]) rect(u, u, 0, 1, null, 2);
  for (const v of [0.25, 0.75]) {
    rect(0.3, 0.62, v - 0.09, v + 0.09, PAL.tealPale);
    rect(0.26, 0.64, v + 0.13, v + 0.16, null, 2);
    for (let k = 0; k < 3; k += 1) {
      pen.beginPath();
      pen.arc((0.36 + k * 0.1) * W, v * H, 5, 0, TAU);
      pen.fillStyle = PAL.tealDeep;
      pen.fill();
    }
  }
  for (const v of [0, 0.5, 1]) rect(0.13, 0.22, v - 0.07, v + 0.07, PAL.tealPale);
  return textureOf(canvas, 4);
}

// The aft canopy's windscreen: lit cream panes between dark slats (06, 12).
function slatPaint() {
  const [canvas, pen] = canvasOf(64, 128);
  pen.fillStyle = PAL.creamLit;
  pen.fillRect(0, 0, 64, 128);
  pen.fillStyle = PAL.ink;
  for (let k = 0; k <= 6; k += 1) pen.fillRect(0, (k * 128) / 6 - 3, 64, 6);
  pen.fillRect(58, 0, 6, 128);
  return textureOf(canvas, 1);
}

///////////////
// The body
///////////////

// Where the body's rows lie along it: close round the tail's cap and the round bow, wider amidships,
// every row on the smooth outline (plan.js), so the silhouette and the toon shade edge run clean.
const ROWS = [0, 0.003, 0.01, 0.02, 0.035, 0.055, 0.08, 0.11, 0.15, 0.2, 0.25, 0.3, 0.35, 0.45, 0.55, 0.65, 0.75,
  0.83, 0.86, 0.89, 0.915, 0.935, 0.952, 0.966, 0.977, 0.986, 0.993, 0.997, 0.9995, 1];

function body(g) {
  const rows = ROWS.map((t) => [atT(t), radiusAt(t), t, axisAt(t)]);
  const hull = new THREE.Mesh(revolve(rows, 36), cel(PLAIN, { map: bodyPaint() }));
  hull.name = 'dodgers-body';
  g.add(hull);
  const shell = new THREE.Mesh(revolve(rows.filter((row, i) => i < 6 || i > 18 || i % 2 === 0), 16, INK.body), inkMats().shell);
  g.add(shell);
}

///////////////
// The canopies
///////////////

// A raised housing on the top line, a half ellipse in section sunk into the body: the point at u
// (0 its aft end, 1 its front) and theta across it (0 its crown), `out` metres off its face.
function canopyAt({ t, wide, high }, shape, u, theta, out = 0) {
  const [kw, kh] = shape(clamp(u));
  const tt = t[0] + clamp(u) * (t[1] - t[0]);
  const sink = 0.14;
  const w = (wide / 2) * kw + out;
  const h = high * kh + sink + out;
  return [w * Math.sin(theta), top(tt) - sink + h * Math.cos(theta), atT(tt)];
}

// The forward ridge: rounded at its aft end, a long taper to a point at its front (01).
const FORE = (u) => {
  const k = Math.sqrt(smooth(u / 0.05)) * (u < 0.3 ? 1 : Math.pow(1 - (u - 0.3) / 0.7, 0.8));
  return [k, k];
};
// The aft housing: closing into the fin's root at its aft end, a full rounded front (02, 06, 12).
const AFT = (u) => {
  const k = Math.sqrt(smooth(u / 0.12)) * (u < 0.7 ? 1 : Math.sqrt(Math.max(0, 1 - ((u - 0.7) / 0.3) ** 2)));
  return [k, k];
};

// One canopy: its teal housing, the grey crown over it, its ink and its three ovals, each oval a
// lens wrapped over the crown so it shows from either flank.
function canopy(g, spec, shape, crown, oval, name) {
  const span = spec.t[1] - spec.t[0];
  const housing = new THREE.Mesh(grid(15, 11, (u, v) => canopyAt(spec, shape, u, (v - 0.5) * Math.PI)), cel(PAL.teal));
  housing.name = name;
  g.add(housing);
  g.add(new THREE.Mesh(grid(10, 7, (u, v) => canopyAt(spec, shape, u, (v - 0.5) * Math.PI, INK.canopy)), inkMats().shell));
  g.add(new THREE.Mesh(grid(13, 5, (u, v) => canopyAt(spec, shape, u, (v - 0.5) * 2 * crown, 0.008)), cel(PAL.hull)));
  for (const t of spec.ovals) {
    const u = (t - spec.t[0]) / span;
    const lens = (out, grow) => grid(3, 11, (i, v) => {
      const k = Math.sqrt(Math.max(0, 1 - ((v - 0.5) * 2) ** 2));
      const theta = (v - 0.5) * 2 * (oval.across + grow);
      return canopyAt(spec, shape, u + ((i - 0.5) * 2 * (oval.along + grow * 0.25) * k) / (span * LENGTH), theta, out);
    });
    g.add(new THREE.Mesh(lens(0.012, 0.08), inkMats().face));
    const face = new THREE.Mesh(lens(0.02, 0), oval.material);
    face.name = oval.name;
    g.add(face);
  }
}

function canopies(g) {
  canopy(g, CANOPY.fore, FORE, 0.85, { along: 0.11, across: 0.75, material: cel(PAL.hullShade), name: 'dodgers-oval-fore' }, 'dodgers-canopy-fore');
  canopy(g, CANOPY.aft, AFT, 0.55, { along: 0.1, across: 1.15, material: lit(PAL.creamLit), name: 'dodgers-oval-aft' }, 'dodgers-canopy-aft');
  // The aft housing's lit windscreen of slats across its front (06, 12).
  const screen = lit(PLAIN);
  screen.map = slatPaint();
  g.add(new THREE.Mesh(grid(4, 9, (u, v) => canopyAt(CANOPY.aft, AFT, 0.8 + u * 0.12, (v - 0.5) * 1.5, 0.014)), screen));
}

///////////////
// The fins
///////////////

// The dorsal fin's outline at [t, height over the top line] as a point [z, y] of the hull.
const finPoint = ([t, h]) => new THREE.Vector2(atT(t), BODY.axis + BODY.r - 0.05 + h);

function fins(g) {
  const hull = cel(PAL.hull);
  // The swept dorsal fin: the leading edge a smooth concave sweep, then straight edges along the
  // nearly flat top to the long sharp tip raked past the tail, back under it and down the trailing
  // edge to its root by the tail's cap (02, 05, 12, 40).
  const outline = FIN.outline;
  const shape = new THREE.Shape();
  shape.moveTo(...finPoint(outline[0]).toArray());
  shape.splineThru(outline.slice(1, FIN.lead + 1).map(finPoint));
  for (const p of outline.slice(FIN.lead + 1)) shape.lineTo(...finPoint(p).toArray());
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: FIN.thick, bevelEnabled: false, curveSegments: 4 });
  geometry.rotateY(-Math.PI / 2);
  geometry.translate(FIN.thick / 2, 0, 0);
  const fin = centred(geometry, hull);
  fin.name = 'dodgers-fin';
  g.add(inked(fin, INK.fin));
  // The one deep-teal panel along the trailing edge, and the three short grey spikes lying across
  // it, pointing aft to that edge (02, 03, 12). The edge is the straight line under the tip.
  const [ea, eb] = [finPoint(outline[FIN.lead + 3]), finPoint(outline[FIN.lead + 4])];
  const edgeZ = (y) => ea.x + ((y - ea.y) * (eb.x - ea.x)) / (eb.y - ea.y);
  const root = BODY.axis + BODY.r - 0.05;
  const { foot, top: head, wide } = FIN.panel;
  const [ya, yb] = [root + foot, root + head];
  const panel = new THREE.ShapeGeometry(new THREE.Shape([
    new THREE.Vector2(edgeZ(ya) + 0.05, ya), new THREE.Vector2(edgeZ(ya) + 0.05 + wide, ya),
    new THREE.Vector2(edgeZ(yb) + 0.05 + wide, yb), new THREE.Vector2(edgeZ(yb) + 0.05, yb)]));
  panel.rotateY(-Math.PI / 2);
  const teal = cel(PAL.tealDeep, { side: THREE.DoubleSide });
  const spike = new THREE.ConeGeometry(0.075, 0.95, 6);
  spike.rotateX(-Math.PI / 2);
  spike.scale(0.55, 1, 1);
  for (const s of SIDES) {
    const face = new THREE.Mesh(panel, teal);
    face.position.x = s * (FIN.thick / 2 + 0.006);
    face.name = 'dodgers-fin-panel';
    g.add(face);
    for (const k of [0.22, 0.5, 0.78].slice(0, FIN.spikes)) {
      const y = ya + (yb - ya) * k;
      const mesh = new THREE.Mesh(spike, hull);
      mesh.position.set(s * (FIN.thick / 2 + 0.03), y, edgeZ(y) + 0.05 + wide * 0.45);
      mesh.name = 'dodgers-fin-spike';
      g.add(inked(mesh, 0.012));
    }
  }
  // The teardrop pod lying across the fin, two dark dots on each face (02, 12, 40).
  const rows = [];
  for (let i = 0; i <= 10; i += 1) {
    const u = i / 10;
    rows.push([(u - 0.5) * 2 * POD.half, (POD.r * u * Math.sqrt(1 - u)) / 0.385, u]);
  }
  const at = new THREE.Vector3(0, root + POD.h, atT(POD.t));
  const pod = new THREE.Mesh(revolve(rows, 10), cel(PAL.pod));
  pod.position.copy(at);
  pod.name = 'dodgers-fin-pod';
  g.add(pod);
  const podInk = new THREE.Mesh(revolve(rows, 8, 0.02), inkMats().shell);
  podInk.position.copy(at);
  g.add(podInk);
  for (const s of SIDES) {
    for (const k of [0.85, 0.15]) {
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.035, 8), inkMats().face);
      dot.position.set(s * (POD.r * 0.9 + 0.004), at.y, at.z + k);
      dot.rotation.y = (s * Math.PI) / 2;
      g.add(dot);
    }
  }
  // The two small steel-blue swept fins on the aft flanks over the pylons (11; placed by 02, 12):
  // a curved leading edge sweeping out and back to a point raked past the root, a concave
  // trailing edge, two tones split along the line from the root's middle to the tip (11).
  const [w0, w1] = WINGLETS.t;
  const base = (t) => radiusAt(t) - 0.12;
  const tipZ = atT(w0) - WINGLETS.rake;
  const tipR = radiusAt((w0 + w1) / 2) + WINGLETS.reach;
  const lead = new THREE.QuadraticBezierCurve(new THREE.Vector2(atT(w1), base(w1)), new THREE.Vector2(atT(w0) + 0.3, tipR - 0.1), new THREE.Vector2(tipZ, tipR));
  const trail = new THREE.QuadraticBezierCurve(new THREE.Vector2(tipZ, tipR), new THREE.Vector2(atT(w0) + 0.1, base(w0) + 0.45), new THREE.Vector2(atT(w0), base(w0)));
  const whole = [...lead.getPoints(6), ...trail.getPoints(5).slice(1)].map((p) => [p.x, p.y]);
  const shade = [[atT((w0 + w1) / 2), base((w0 + w1) / 2)], ...trail.getPoints(5).map((p) => [p.x, p.y])];
  for (const s of SIDES) {
    const out = new THREE.Vector3(s * Math.sin(WINGLETS.bearing), Math.cos(WINGLETS.bearing), 0);
    const mesh = centred(plate(whole, 0.08, Z, out, [0, axisAt((w0 + w1) / 2), 0]), [cel(PAL.steelLight), cel(PAL.steel)]);
    mesh.name = 'dodgers-winglet';
    g.add(inked(mesh, 0.025));
    g.add(new THREE.Mesh(plate(shade, 0.1, Z, out, [0, axisAt((w0 + w1) / 2), 0]), cel(PAL.steel)));
  }
}

///////////////
// The nacelles and their pylons
///////////////

// The share of NACELLE.r at u along the drum, read between the outline's points.
function drumAt(u) {
  for (let i = 1; i < DRUM.length; i += 1) {
    if (u <= DRUM[i][0]) {
      const [u0, k0] = DRUM[i - 1];
      const [u1, k1] = DRUM[i];
      return k0 + ((k1 - k0) * (u - u0)) / (u1 - u0);
    }
  }
  return DRUM[DRUM.length - 1][1];
}

function nacelles(g) {
  const z0 = atT(NACELLE.t[0]);
  const long = atT(NACELLE.t[1]) - z0;
  const R = NACELLE.r;
  const drum = cel(PLAIN, { map: drumPaint() });
  const glow = lit(PAL.amberDeep);
  const mouth = lit(PAL.windowDark);
  const pane = cel(PAL.window);
  const paneDark = cel(PAL.windowDark);
  const rows = DRUM.map(([u, k]) => [u * long, k * R, u]);
  const flames = [];
  for (const s of SIDES) {
    const group = new THREE.Group();
    group.name = 'dodgers-nacelle';
    group.position.set(s * NACELLE.x, NACELLE.y, z0);
    g.add(group);
    group.add(new THREE.Mesh(revolve(rows, 20), drum));
    group.add(new THREE.Mesh(revolve(rows.filter((row, i) => i % 2 === 0 || i === rows.length - 1), 14, INK.drum), inkMats().shell));
    // The front: the pink rim round the glowing bowl (07; lit in 03, 12, 40).
    const rim = new THREE.Mesh(new THREE.TorusGeometry(drumAt(RIM) * R - 0.02, 0.075, 4, 18), cel(PAL.pink));
    rim.position.z = RIM * long;
    group.add(rim);
    const bowl = new THREE.Mesh(revolve(BOWL.map(([u, k]) => [u * long, k * R, u]), 18), glow);
    bowl.name = 'dodgers-nacelle-bowl';
    group.add(bowl);
    // The rear: the mouth, dark until the drive lights it, and the flame streaming from it.
    const back = new THREE.Mesh(new THREE.CircleGeometry(DRUM[0][1] * R, 18), mouth);
    back.rotation.y = Math.PI;
    back.position.z = 0.01;
    group.add(back);
    const flame = new THREE.Group();
    flame.name = 'dodgers-nacelle-flame';
    flame.visible = false;
    group.add(flame);
    const plume = (r, opacity, color) => {
      const outline = [[-1, 0, 1], [-0.75, r * 0.45, 0.75], [-0.45, r * 0.8, 0.45], [-0.2, r * 1.02, 0.2], [-0.05, r * 1.05, 0.05], [0, r * 0.95, 0]];
      return new THREE.Mesh(revolve(outline, 12), lit(color, { opacity, additive: true }));
    };
    flame.add(plume(FLAME.r, 0.7, PAL.violet));
    const core = plume(FLAME.r * 0.55, 0.9, PAL.violetWhite);
    core.scale.z = 0.7;
    flame.add(core);
    flame.scale.z = FLAME.short;
    flames.push(flame);
    // The ring of square windows, each a purple-blue pane in a dark frame (02, 07, 12).
    const wr = drumAt(WINDOWS.u) * R;
    for (let k = 0; k < WINDOWS.n; k += 1) {
      const b = ((k + 0.5) * TAU) / WINDOWS.n;
      const n = new THREE.Vector3(Math.sin(b), Math.cos(b), 0);
      for (const [size, out, material] of [[WINDOWS.size, 0.008, paneDark], [WINDOWS.size * 0.74, 0.016, pane]]) {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
        mesh.position.copy(n).multiplyScalar(wr + out).setZ(WINDOWS.u * long);
        mesh.quaternion.setFromUnitVectors(Z, n);
        group.add(mesh);
      }
    }
    // The green light on the drum's short upper panel (06).
    const light = new THREE.Mesh(new THREE.CircleGeometry(0.075, 10), lit(PAL.green));
    light.position.set(0, drumAt(0.175) * R + 0.012, 0.175 * long);
    light.rotation.x = -Math.PI / 2;
    light.scale.y = 1.4;
    light.name = 'dodgers-nacelle-light';
    group.add(light);
    // The flat teal pylon from the body's lower flank out to the drum's middle, its faces pale,
    // its edges teal, a darker band across its middle (04, 06, 07).
    const rr = radiusAt((PYLON.root[0] + PYLON.root[1]) / 2) * 0.72;
    const from = new THREE.Vector3(s * rr * Math.sin(PYLON.bearing), axisAt((PYLON.root[0] + PYLON.root[1]) / 2) + rr * Math.cos(PYLON.bearing), 0);
    const to = new THREE.Vector3(s * NACELLE.x, NACELLE.y, 0);
    const span = from.distanceTo(to);
    const out = to.clone().sub(from).normalize();
    const outline = [[atT(PYLON.root[1]), 0], [atT(PYLON.tip[1]), span], [atT(PYLON.tip[0]), span], [atT(PYLON.root[0]), 0]];
    const pylon = new THREE.Mesh(plate(outline, PYLON.thick, Z, out, from.toArray()), [cel(PAL.tealPale), cel(PAL.teal)]);
    pylon.name = 'dodgers-pylon';
    g.add(pylon);
    g.add(new THREE.Mesh(plate(outline.map(([z, w], i) => [z + (i < 2 ? 0.04 : -0.04), w]), PYLON.thick + 0.06, Z, out, from.toArray()), inkMats().shell));
    const chord = (f) => [atT(PYLON.root[0]) + f * (atT(PYLON.root[1]) - atT(PYLON.root[0])), atT(PYLON.tip[0]) + f * (atT(PYLON.tip[1]) - atT(PYLON.tip[0]))];
    const [a0, a1] = chord(0.38);
    const [b0, b1] = chord(0.6);
    g.add(new THREE.Mesh(plate([[a0, 0.25], [b0, 0.25], [b1, span - 0.55], [a1, span - 0.55]], PYLON.thick + 0.012, Z, out, from.toArray()), cel(PAL.tealBand)));
  }
  return { glow, mouth, flames };
}

///////////////
// The flanks
///////////////

function flanks(g) {
  const cream = lit(PAL.cream);
  const green = lit(PAL.green);
  const red = lit(PAL.red);
  const tube = cel(PAL.tube);
  const { slot, lamps, ports } = FLANK;
  for (const s of SIDES) {
    // The grey tube lying in the black slot, its forward end rounded, three ink rings round it (01, 12).
    const a = skin(slot.t[0] + 0.006, slot.bearing, s, -0.04).p;
    const b = skin(slot.t[1] - 0.025, slot.bearing, s, -0.04).p;
    const length = a.distanceTo(b);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, length, 10, 1, true), tube);
    pipe.position.copy(a).lerp(b, 0.5);
    pipe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    pipe.name = 'dodgers-slot-tube';
    g.add(pipe);
    const end = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 3, 0, TAU, 0, Math.PI / 2), tube);
    end.position.y = length / 2;
    pipe.add(end);
    for (const k of [-0.3, 0.05, 0.38]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.012, 2, 10), inkMats().face);
      band.rotation.x = Math.PI / 2;
      band.position.y = k * length;
      pipe.add(band);
    }
    // The two big round cream lamps on the lamp panel (01, 02, 12).
    const step = (lamps.t[1] - lamps.t[0]) / 3;
    for (const k of [1, 2]) lamp(g, lamps.t[0] + k * step, lamps.bearing + 0.03, s, 0.2, 0.14, cream, 'dodgers-lamp');
    // The six cream portholes in two staggered rows of three, and the green light forward of them (01, 40).
    const [r0a, r0b, r1a, r1b] = ports.t;
    for (const [ta, tb, bearing] of [[r0a, r0b, ports.bearing[0]], [r1a, r1b, ports.bearing[1]]]) {
      for (let k = 0; k < 3; k += 1) lamp(g, ta + ((tb - ta) * k) / 2, bearing, s, ports.r, ports.r, cream, 'dodgers-port');
    }
    lamp(g, FLANK.green.t, FLANK.green.bearing, s, FLANK.green.r, FLANK.green.r, s > 0 ? red : green, s > 0 ? 'dodgers-red-light' : 'dodgers-green-light');
  }
}

///////////////
// The turret and the legs
///////////////

// The ball turret drawn up into its square hatch under the belly, forward of midships: only the
// white ball's foot shows, in a teal ring, so the belly line stays clean (02, 03, 12; 09, 10 show
// it let down to fire, which the world never asks of it).
function turret(g) {
  const B = TURRET.ball;
  const group = new THREE.Group();
  group.name = 'dodgers-turret';
  group.position.set(0, axisAt(TURRET.t) - radiusAt(TURRET.t), atT(TURRET.t));
  g.add(group);
  const y = B - TURRET.drop;                        // the ball's middle, over the belly
  const from = Math.acos(-y / B) - 0.12;            // where the ball's shown foot starts, from its top
  const ball = new THREE.Mesh(new THREE.SphereGeometry(B, 28, 7, 0, TAU, from, Math.PI - from), cel(PAL.white));
  ball.position.y = y;
  ball.name = 'dodgers-turret-ball';
  group.add(ball);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(B + 0.022, 20, 5, 0, TAU, from, Math.PI - from), inkMats().shell);
  shell.position.y = y;
  group.add(shell);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(Math.sqrt(B * B - y * y) + 0.02, 0.045, 5, 28), cel(PAL.teal));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.01;
  group.add(ring);
}

// The belly's height under the body at t, x across from the keel.
const bellyAt = (t, x) => axisAt(t) - Math.sqrt(Math.max(radiusAt(t) ** 2 - x * x, 0));

// The three short folding legs (invention: no frame shows the ship landed): a grey sleeve out of
// the belly, the piston below it under a teal collar, a brace back up to the belly, and a teal
// foot. Each folds into the belly as the ship lifts.
function legs(g) {
  const sleeve = cel(PAL.hullShade);
  const piston = cel(PAL.tube);
  const teal = cel(PAL.teal);
  const foot = cel(PAL.tealDeep);
  for (const { t, x } of LEGS) {
    const z = atT(t);
    const belly = bellyAt(t, x);
    const group = leg(g, [x, belly + 0.1, z]);
    group.name = 'dodgers-leg';
    rod(group, [x, belly + 0.15, z], [x, 1.05, z], 0.11, sleeve, 10);
    rod(group, [x, 1.1, z], [x, 0.12, z], 0.07, piston, 8);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 10), teal);
    collar.position.set(x, 1.05, z);
    group.add(collar);
    rod(group, [x, 1.25, z], [x, bellyAt(t - 0.9 / LENGTH, x) + 0.08, z - 0.9], 0.045, sleeve, 6);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.1, 10), foot);
    pad.position.set(x, 0.05, z);
    group.add(inked(pad, 0.02));
  }
}

///////////////
// The ship
///////////////

// Every copy of the hull built, newest last: the berth's and any other the world draws (the
// radar's outside view in orbit draws its own), so the drive lights every copy, not only the one
// whose parts the ship's idle is handed. Old copies drop off the end.
const BUILT = [];
const KEEP = 4;

export function build(g) {
  body(g);
  canopies(g);
  fins(g);
  const drive = nacelles(g);
  flanks(g);
  turret(g);
  legs(g);
  const parts = { nacelleGlow: drive.glow, nacelleMouth: drive.mouth, nacelleFlames: drive.flames };
  BUILT.push(parts);
  if (BUILT.length > KEEP) BUILT.shift();
  return parts;
}

// The nacelles with what the ship is doing: docked, the bowls dim and no flame; lifting, flying or
// coming home, the bowls lit and the violet-white flame streaming aft, 1.5 m long as it lifts and
// 3 m in flight, flickering a little by t (03, 05, 12). No light sources: the glow is lit colour.
export function engines(parts, drive = {}, t = 0) {
  if (!parts?.nacelleFlames) return;
  for (const copy of new Set([parts, ...BUILT])) burn(copy, drive, t);
}
function burn(parts, drive, t) {
  const on = (drive.phase ?? 'docked') !== 'docked';
  parts.nacelleGlow.color.set(on ? PAL.amber : PAL.amberDeep);
  parts.nacelleMouth.color.set(on ? PAL.violet : PAL.windowDark);
  const burn = clamp(drive.flight ?? 1);
  parts.nacelleFlames.forEach((flame, i) => {
    flame.visible = on;
    if (!on) return;
    const flicker = 1 + 0.06 * Math.sin(t * 23.0 + i * 1.7) + 0.04 * Math.sin(t * 37.3 + i * 0.6);
    const swell = 1 + 0.05 * Math.sin(t * 17.7 + i * 2.3);
    flame.scale.set(swell, swell, clamp((FLAME.short + (FLAME.long - FLAME.short) * burn) * flicker, FLAME.short, FLAME.long));
  });
}
