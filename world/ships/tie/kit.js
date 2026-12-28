// The TIE fighter's own materials and fittings, shared by every file in this folder: the palette,
// the interior surfaces, a batch that merges static parts by material, the bar, plate and ball
// helpers the hull and the cockpit are built with, the cockpit's faceted lining (the plates every
// fitting of the inside is placed on), and the canvas drawings (lamp rows, Imperial wall panels,
// tread plate, the solar panels' face, the red glyph panels, dark panes with stars, and the
// corridor's columns of white light bars).
import { THREE, std, basic, place } from '../../../storyboard/rig.js';
import { palette, smoothed, wear } from '../../../storyboard/shipkit.js';
import { HEX, HZ, RV, CY, RI, LINING, WINDOW, HELM } from './plan.js';

// The colours. The A New Hope TIE/ln is a pale blue-grey reading near white in strong light, with
// no markings (02, 09, 11, 14, 16); its wing panels near black with a faint blue cast (09, 11, 17).
// The cockpit set is near black, lit red by its glyph panels (21-25); its window frame gunmetal
// blue-grey with a bright bevelled inner edge and chrome bolt heads (26).
export const PAL = {
  hull: '#B8C1CD',
  plate: '#C5CCD6',
  dark: '#1A2029',
  solar: '#0B0F16',
  rib: '#1C2532',
  panelA: '#17191D',
  panelB: '#1D2025',
  frame: '#26292E',
  gunmetal: '#4F5B6A',
  bevel: '#A9B8CA',
  chrome: '#D2D8DE',
  steel: '#3E454D',
  console: '#0A0C0F',
  glyph: '#FF2A1C',
  canister: '#B3121A',
  red: '#FF3B30',
  green: '#6DFFA8',
  amber: '#FFA21F',
  yellow: '#FFF0A8',
  white: '#E6EEFF',
  ion: '#FF5A24',
  laser: '#6CFF4A',
  core: '#F4FFD8',
  scope: '#FF4A36',
  warning: '#C8302A',
};
export const PAINT = { hull: PAL.hull, plate: PAL.plate, dark: PAL.dark, rough: 0.55, metal: 0.08 };
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

///////////////
// Materials
///////////////

// The dim light between the lamps, on what is worn: cool from over the head, next to none from below.
palette('tie', {
  sky: new THREE.Color('#8C9DB4').multiplyScalar(0.2),
  ground: new THREE.Color('#4A4E56').multiplyScalar(0.12),
  ahead: new THREE.Color('#000000'),
});

// The photographed grain each surface wears (wear.js) over the colour it has: an Imperial fighter is
// kept clean, so its metal is brushed and its enamel moulded, with no rust and no chipped paint.
const WORN = { ship: 'tie', room: 'room', ahead: 0, scale: 1, grime: 0.2, chips: 0, relief: 0.1, spread: 0.12, dirt: '#15171A' };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [1.3, 1.8, 1.1], mirror: 0.5 };
const ENAMEL = { set: 'plastic', setScale: 0.5, setStrength: [1, 3, 1.4], mirror: 0.25 };
const GRAIN = {
  padA: { set: 'leather', setScale: 0.5, setStrength: [0.8, 4, 1.6] },
  padB: { set: 'leather', setScale: 0.5, setStrength: [0.8, 4, 1.6] },
  frame: ENAMEL,
  tube: ENAMEL,
  steel: BRUSHED,
  gunmetal: BRUSHED,
  bevel: BRUSHED,
  chrome: { ...BRUSHED, setStrength: [0.7, 0.9, 0.8], mirror: 0.9 },
  grating: { set: 'walkway', setScale: 0.6, setStrength: [0.3, 1, 0.6] },
  console: ENAMEL,
};

let shared = null;
// The surfaces the inside is lined and fitted with. Padding and tubes are seen from inside.
export function surfaces() {
  if (shared) return shared;
  shared = {
    padA: std(PAL.panelA, { rough: 0.85, side: THREE.BackSide }),
    padB: std(PAL.panelB, { rough: 0.85, side: THREE.BackSide }),
    frame: std(PAL.frame, { rough: 0.6, metal: 0.3 }),
    tube: std(PAL.frame, { rough: 0.6, metal: 0.3, side: THREE.BackSide }),
    steel: std(PAL.steel, { rough: 0.7, metal: 0.25 }),
    gunmetal: std(PAL.gunmetal, { rough: 0.45, metal: 0.45 }),
    bevel: std(PAL.bevel, { rough: 0.3, metal: 0.6 }),
    chrome: std(PAL.chrome, { rough: 0.2, metal: 0.85 }),
    grating: std('#202429', { rough: 0.8, metal: 0.3 }),
    console: std(PAL.console, { rough: 0.7, metal: 0.2 }),
    glass: basic('#A8C4D6', { opacity: 0.12 }),
  };
  for (const [name, grain] of Object.entries(GRAIN)) wear(shared[name], { ...WORN, ...grain });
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

// How far a box's edges are eased: a quarter of its thinnest side, 10 mm at most; none on a card
// under 8 mm, where nobody would see it.
const ease = (...sides) => (Math.min(...sides) < 0.008 ? 0 : Math.min(0.01, Math.min(...sides) / 4));

// A box with its edges and corners cut back by `r`, its flats keeping their own normals and the
// cuts turning from one flat's to the next, so that light rolls round them. Its uvs are BoxGeometry's.
export function easedBox(w, h, d, r = ease(w, h, d)) {
  if (!r) return new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const half = [w / 2, h / 2, d / 2];
  const position = [];
  const normal = [];
  const uv = [];
  // The corner of signs `s` on the flat that faces along `axis`, and its place on that flat's drawing.
  const point = (axis, s) => {
    const p = s.map((sign, i) => sign * (half[i] - (i === axis ? 0 : r)));
    const [x, y, z] = p.map((v, i) => v / (2 * half[i]));
    position.push(...p);
    normal.push(...s.map((sign, i) => (i === axis ? sign : 0)));
    uv.push(...[[0.5 - s[0] * z, 0.5 + y], [0.5 + x, 0.5 - s[1] * z], [0.5 + s[2] * x, 0.5 + y]][axis]);
  };
  // A triangle of [axis, signs] corners, wound to face away from the middle.
  const face = (a, b, c) => {
    const [p, q, o] = [a, b, c].map(([axis, s]) => new THREE.Vector3(...s.map((sign, i) => sign * (half[i] - (i === axis ? 0 : r)))));
    const out = q.clone().sub(p).cross(o.clone().sub(p)).dot(new THREE.Vector3(...a[1]).add(new THREE.Vector3(...b[1])).add(new THREE.Vector3(...c[1])));
    for (const [axis, s] of out > 0 ? [a, b, c] : [a, c, b]) point(axis, s);
  };
  const signs = (axis, one, two, side) => {
    const s = [0, 0, 0];
    s[axis] = one;
    s[(axis + 1) % 3] = two;
    s[(axis + 2) % 3] = side;
    return s;
  };
  for (let axis = 0; axis < 3; axis += 1) {
    const next = (axis + 1) % 3;
    for (const one of [-1, 1]) {
      const [a, b, c, e] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [axis, signs(axis, one, u, v)]);
      face(a, b, c);
      face(a, c, e);
      // The cut between this flat and the next axis's two.
      for (const two of [-1, 1]) {
        const [low, high] = [signs(axis, one, two, -1), signs(axis, one, two, 1)];
        face([axis, low], [axis, high], [next, high]);
        face([axis, low], [next, high], [next, low]);
      }
    }
  }
  for (let i = 0; i < 8; i += 1) {
    const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
    face([0, s], [1, s], [2, s]);
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}

// A drum or a rod with the rims of its two ends eased, about y as CylinderGeometry is.
function easedDrum(top, bottom, h, sides) {
  const r = Math.min(0.004, h / 4, Math.min(top, bottom) / 4);
  const rows = [[bottom - r, -h / 2], [bottom, -h / 2 + r], [top, h / 2 - r], [top - r, h / 2]];
  const lean = [[0, -1], [1, 0], [1, 0], [0, 1]];     // each row's normal, out and up
  const position = [];
  const normal = [];
  const at = (row, k) => {
    const a = ((k % sides) / sides) * Math.PI * 2;
    const [[out, y], [side, up]] = [rows[row], lean[row]];
    position.push(out * Math.sin(a), y, out * Math.cos(a));
    normal.push(side * Math.sin(a), up, side * Math.cos(a));
  };
  for (let k = 0; k < sides; k += 1) {
    for (let row = 0; row < 3; row += 1) for (const [i, j] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) at(row + i, k + j);
    if (k > 0 && k < sides - 1) for (const [row, i, j] of [[0, k + 1, k], [3, k, k + 1]]) for (const n of [0, i, j]) at(row, n);
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
}

// Where a plain shape has been turned or moved to since it was made: the matrix from `fresh`, the
// same shape new, to `geometry`, by four corners not in one plane. Null when any corner is elsewhere.
function movedBy(geometry, fresh, four) {
  const [from, to] = [fresh, geometry].map((g) => g.attributes.position);
  if (from.count !== to.count) return null;
  const corner = new THREE.Vector3();
  const columns = (points) => new THREE.Matrix4().fromArray(four.flatMap((i) => [...corner.fromBufferAttribute(points, i).toArray(), 1]));
  const moved = columns(to).multiply(columns(from).invert());
  const want = new THREE.Vector3();
  for (let i = 0; i < from.count; i += 1) {
    if (corner.fromBufferAttribute(from, i).applyMatrix4(moved).distanceTo(want.fromBufferAttribute(to, i)) > 1e-4) return null;
  }
  return moved;
}

// A part as the batch takes it, in loose triangles: a plain box with its edges eased, a drum of
// eight sides or more rounder and with eased rims, a ring, a ball or a turned shape in more sides,
// a cut shape with smooth normals over its shallow turns. Six-sided nuts and bosses and anything
// built corner by corner keep their flats.
function eased(geometry) {
  const p = geometry.parameters ?? {};
  let better = null;
  let moved = null;
  if (geometry.type === 'BoxGeometry' && p.widthSegments * p.heightSegments * p.depthSegments === 1) {
    moved = movedBy(geometry, new THREE.BoxGeometry(p.width, p.height, p.depth), [0, 1, 2, 5]);
    if (moved) better = easedBox(p.width, p.height, p.depth);
  } else if (geometry.type === 'CylinderGeometry' && p.radialSegments >= 8 && p.heightSegments === 1 && p.thetaLength === Math.PI * 2 && Math.min(p.radiusTop, p.radiusBottom) > 0) {
    const { radiusTop: top, radiusBottom: bottom, height, radialSegments: n, openEnded } = p;
    const wide = Math.max(top, bottom);
    const sides = Math.max(n, wide >= 0.1 ? 32 : wide >= 0.03 ? 24 : wide >= 0.014 ? 14 : 10);
    moved = movedBy(geometry, new THREE.CylinderGeometry(top, bottom, height, n, 1, openEnded), [0, Math.floor(n / 3), Math.floor((2 * n) / 3), n + 1]);
    if (moved) better = openEnded ? new THREE.CylinderGeometry(top, bottom, height, sides, 1, true) : easedDrum(top, bottom, height, sides);
  } else if (geometry.type === 'TorusGeometry') {
    const { radius, tube, radialSegments: round, tubularSegments: n, arc } = p;
    moved = movedBy(geometry, new THREE.TorusGeometry(radius, tube, round, n, arc), [0, Math.floor(n / 3), Math.floor((2 * n) / 3), n + 1]);
    if (moved) better = new THREE.TorusGeometry(radius, tube, Math.max(round, tube >= 0.02 ? 14 : 8), Math.max(n, radius >= 0.2 ? 48 : radius >= 0.1 ? 32 : 20), arc);
  } else if (geometry.type === 'SphereGeometry') {
    const { radius, widthSegments: n, heightSegments: rows, phiStart, phiLength, thetaStart, thetaLength } = p;
    const row = Math.ceil(rows / 2) * (n + 1);
    moved = movedBy(geometry, new THREE.SphereGeometry(radius, n, rows, phiStart, phiLength, thetaStart, thetaLength), [0, row, row + Math.floor(n / 3), row + Math.floor((2 * n) / 3)]);
    if (moved) better = new THREE.SphereGeometry(radius, Math.max(n, 10), Math.max(rows, 3), phiStart, phiLength, thetaStart, thetaLength);
  } else if (geometry.type === 'LatheGeometry' && p.phiLength === Math.PI * 2) {
    const { points, segments: n } = p;
    const widest = points.reduce((best, q, i) => (q.x > points[best].x ? i : best), 0);
    const other = points.reduce((best, q, i) => (Math.abs(q.y - points[widest].y) > Math.abs(points[best].y - points[widest].y) ? i : best), 0);
    const round = [0, Math.floor(n / 3), Math.floor((2 * n) / 3)].map((k) => k * points.length + widest);
    moved = movedBy(geometry, new THREE.LatheGeometry(points, n), [...round, other]);
    if (moved) better = new THREE.LatheGeometry(points, Math.max(n, 24));
  } else if (geometry.type === 'CylinderGeometry' || geometry.type === 'ExtrudeGeometry') {
    better = smoothed(geometry, 0.62);
  }
  if (!better) better = geometry;
  if (moved) better.applyMatrix4(moved);
  return better.index ? better.toNonIndexed() : better;
}

// Static parts, gathered by material and merged into one mesh each when done: a ship with many
// small parts stays at a few draw calls. The parts are eased as they come in, and drawn with the
// normals they carry, not faceted, or no eased edge would show.
export function batch() {
  const lots = new Map();
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const spot = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  // Add a geometry, placed at x, y, z and turned (yaw ry, then pitch rx, then roll rz).
  function add(geometry, material, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const g = eased(geometry);
    euler.set(rx, ry, rz, 'YXZ');
    g.applyMatrix4(matrix.compose(spot.set(x, y, z), turn.setFromEuler(euler), one));
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!lots.has(material)) lots.set(material, []);
    lots.get(material).push(g);
    return g;
  }
  // Add a geometry already placed by a matrix.
  function put(geometry, material, placed) {
    const g = eased(geometry);
    g.applyMatrix4(placed);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!lots.has(material)) lots.set(material, []);
    lots.get(material).push(g);
    return g;
  }
  // A box of w by h running from a to b, longer by `grow` so that corners close.
  function bar(a, b, w, h, material, grow = 0) {
    const placed = barMatrix(a, b, grow);
    const long = new THREE.Vector3().setFromMatrixColumn(placed, 2).length();
    put(easedBox(w, h, long), material, placed.scale(new THREE.Vector3(1, 1, 1 / long)));
  }
  // Merge everything added into `parent`, one mesh for each material. Returns the meshes.
  function done(parent, shadow = true) {
    const made = [];
    for (const [material, list] of lots) {
      if (material.isMeshStandardMaterial) material.flatShading = false;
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
  const m = barMatrix(a, b, grow);
  m.decompose(mesh.position, mesh.quaternion, mesh.scale);
  return mesh;
}

// A six-sided plate h thick lying across x (its faces toward +x and -x), r to its corners, with
// corners fore and aft (+z and -z) as the wing's hub has them, on the lines of its spars.
export function hexPlate(r, h) {
  const geometry = new THREE.CylinderGeometry(r, r, h, 6, 1, false, 0);
  geometry.rotateZ(Math.PI / 2);
  return geometry;
}

// A point on a sphere about the ball's centre: polar angle a from the nose, turned b round the
// nose from straight up (b = 0 up, PI / 2 toward -x, the pilot's right).
export function onBall(r, a, b) {
  return [-r * Math.sin(a) * Math.sin(b), CY + r * Math.sin(a) * Math.cos(b), r * Math.cos(a)];
}

// The outline `poly` ([[u, v], ...], going round either way) moved in by d on every side.
export function inset(poly, d) {
  const n = poly.length;
  let area = 0;
  for (let i = 0; i < n; i += 1) area += poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1];
  const sign = area > 0 ? 1 : -1;
  const lines = poly.map((a, i) => {
    const b = poly[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = (-(b[1] - a[1]) / len) * sign;
    const ny = ((b[0] - a[0]) / len) * sign;
    return { p: [a[0] + nx * d, a[1] + ny * d], dir: [(b[0] - a[0]) / len, (b[1] - a[1]) / len] };
  });
  return lines.map((line, i) => {
    const prev = lines[(i + n - 1) % n];
    const den = prev.dir[0] * line.dir[1] - prev.dir[1] * line.dir[0];
    const t = ((line.p[0] - prev.p[0]) * line.dir[1] - (line.p[1] - prev.p[1]) * line.dir[0]) / den;
    return [prev.p[0] + prev.dir[0] * t, prev.p[1] + prev.dir[1] * t];
  });
}

///////////////
// The cockpit's faceted lining
///////////////

const MIDDLE = new THREE.Vector3(0, CY, 0);
let plates = null;
// The lining's plates (plan.js LINING): each band between two rings is sixteen triangles, every
// PI / 8 of bearing. A plate is { band, k, a, b, corners, middle, normal, up, across }: its band
// (0 at the window), its index round the band, the polar angle and bearing of its middle, its three
// corners on the sphere of radius RI (Vector3s, in the hull's coordinates, going round so that the
// face looks in toward the ball's middle), its middle, the normal looking in, and two directions in
// its plane: `up`, from its middle toward the plate's edge or corner that is higher in the ball (or
// the more forward for a plate at the very top or bottom), and `across`, normal x up. The plates
// over the top hatch are among them: the cockpit cuts what it needs round the hatch well.
export function facets() {
  if (plates) return plates;
  plates = [];
  const { round, rings } = LINING;
  const step = (Math.PI * 2) / round;
  const ring = (i) => Array.from({ length: round }, (_, j) => {
    const b = WINDOW.inside + j * step + (i % 2 ? -step / 2 : 0);
    return new THREE.Vector3(...onBall(RI, rings[i], b));
  });
  for (let band = 0; band + 1 < rings.length; band += 1) {
    const near = ring(band);
    const far = ring(band + 1);
    for (let j = 0; j < round; j += 1) {
      // The far ring's corners half a step before and after near corner j: one triangle with its
      // base on the far ring and its point at near j, one with its base from near j to near j + 1.
      const before = far[(band % 2 ? j - 1 + round : j) % round];
      const after = far[(band % 2 ? j : j + 1) % round];
      for (const corners of [[near[j], before, after], [near[j], near[(j + 1) % round], after]]) plates.push(plate(band, plates.length, corners));
    }
  }
  return plates;
}

// One plate from its three corners, set to face in.
function plate(band, k, corners) {
  const middle = corners.reduce((sum, c) => sum.add(c), new THREE.Vector3()).multiplyScalar(1 / 3);
  const normal = new THREE.Vector3().subVectors(corners[1], corners[0]).cross(new THREE.Vector3().subVectors(corners[2], corners[0])).normalize();
  const inward = MIDDLE.clone().sub(middle);
  if (normal.dot(inward) < 0) {
    normal.negate();
    corners = [corners[0], corners[2], corners[1]];
  }
  const out = middle.clone().sub(MIDDLE).normalize();
  const a = Math.acos(Math.max(-1, Math.min(1, out.z)));
  const b = Math.atan2(-out.x, out.y);
  const lift = new THREE.Vector3(0, 1, 0).addScaledVector(normal, -normal.y);
  if (lift.lengthSq() < 1e-4) lift.set(0, 0, 1).addScaledVector(normal, -normal.z);
  const up = lift.normalize();
  const across = new THREE.Vector3().crossVectors(normal, up).normalize();
  return { band, k, a, b, corners, middle, normal, up, across };
}

// The plate a fitting at (a, b) goes on: the one whose middle is nearest that direction.
export function facetAt(a, b) {
  const want = new THREE.Vector3(...onBall(1, a, b)).sub(MIDDLE).normalize();
  let best = null;
  let most = -2;
  for (const p of facets()) {
    const d = p.middle.clone().sub(MIDDLE).normalize().dot(want);
    if (d > most) {
      most = d;
      best = p;
    }
  }
  return best;
}

// The matrix that sets a thing on a plate: its own +z along the plate's normal (looking in), its
// +y along the plate's `up`, its origin `lift` in from the plate's middle, moved `right` along
// `across` and `high` along `up`.
export function onFacet(p, lift = 0, right = 0, high = 0) {
  const at = p.middle.clone().addScaledVector(p.normal, lift).addScaledVector(p.across, right).addScaledVector(p.up, high);
  const basis = new THREE.Matrix4().makeBasis(p.across, p.up, p.normal);
  return basis.setPosition(at);
}

// A plate's corners moved in toward its middle by `keep` of the way (0 none, 1 all) and `lift` in
// along its normal: the outline of a panel set on it.
export function shrink(p, keep, lift = 0) {
  return p.corners.map((c) => c.clone().lerp(p.middle, keep).addScaledVector(p.normal, lift));
}

///////////////
// Drawings
///////////////

// Rows of small lit squares: `cols` by `rows` from (x, y), each `size` across with `gap` between,
// coloured by `pick(row, col)` (a colour, or null for an unlit one).
export function lampRow(pen, x, y, cols, rows, size, gap, pick) {
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      pen.fillStyle = pick(row, col) ?? '#1E252D';
      pen.fillRect(x + col * (size + gap), y + row * (size + gap), size, size * 0.7);
    }
  }
}

// A ribbed grey Imperial wall panel: two greys in bands, raised ribs and recessed slots.
export function imperialPanel(pen, w, h, seed = 0) {
  pen.fillStyle = '#2A2E33';
  pen.fillRect(0, 0, w, h);
  const bands = 4;
  for (let i = 0; i < bands; i += 1) {
    pen.fillStyle = i % 2 ? '#30353B' : '#2C3036';
    pen.fillRect(0, (h * i) / bands, w, h / bands - 3);
    pen.fillStyle = '#3E444B';
    pen.fillRect(0, (h * (i + 1)) / bands - 3, w, 2);
  }
  for (let k = 0; k < 3; k += 1) {
    const sx = w * (0.12 + 0.3 * k + 0.05 * hash(seed + k));
    const sy = h * (0.2 + 0.5 * hash(seed + k + 7));
    pen.fillStyle = '#121417';
    pen.fillRect(sx, sy, w * 0.14, h * 0.05);
    pen.fillStyle = '#4A5058';
    pen.fillRect(sx, sy + h * 0.05, w * 0.14, 1.5);
  }
}

// Steel tread plate: a field of raised diagonal lozenges.
export function treadPlate(pen, w, h) {
  pen.fillStyle = '#2E3338';
  pen.fillRect(0, 0, w, h);
  const step = Math.max(8, Math.round(w / 24));
  for (let y = 0; y < h + step; y += step) {
    for (let x = 0; x < w + step; x += step) {
      const turn = ((x + y) / step) % 2 ? 1 : -1;
      pen.save();
      pen.translate(x, y);
      pen.rotate((turn * Math.PI) / 4);
      pen.fillStyle = '#464C53';
      pen.fillRect(-step * 0.3, -step * 0.06, step * 0.6, step * 0.12);
      pen.restore();
    }
  }
}

// The solar panel's face, seen from the side across the canvas (z across, y up): six near-black,
// faintly blue sectors between the spars, each ruled close with fine ridges parallel to its outer
// edge (17), so the ridges run level across the top and bottom sectors and make concentric
// hexagons about the hub. Every fourth ridge is a shade brighter, so the ruling holds at distance.
export function solarFace(pen, w, h) {
  const at = ([z, y], s) => [w / 2 + (z / HZ) * s * (w / 2), h / 2 - (y / RV) * s * (h / 2)];
  HEX.forEach((corner, i) => {
    const next = HEX[(i + 1) % 6];
    pen.fillStyle = i % 2 ? '#0A0E15' : '#0C1018';
    pen.beginPath();
    pen.moveTo(w / 2, h / 2);
    pen.lineTo(...at(corner, 1));
    pen.lineTo(...at(next, 1));
    pen.closePath();
    pen.fill();
  });
  const rings = 64;
  pen.lineWidth = Math.max(1, w / 520);
  for (let k = 8; k <= rings; k += 1) {
    pen.strokeStyle = k % 4 ? '#161D28' : '#243042';
    pen.beginPath();
    HEX.forEach((corner, i) => (i ? pen.lineTo(...at(corner, k / rings)) : pen.moveTo(...at(corner, k / rings))));
    pen.closePath();
    pen.stroke();
  }
}

// One of the red glyph panels (21-25): black, with lamp glyphs in `color` (bars, crosses, L shapes
// and short dotted runs), placed by `seed`. Drawn on a square canvas; the panel's triangle is cut
// from it by its uv, so the glyphs keep to the middle third, where every triangle covers.
// `glowOnly` draws the glyphs alone on black, for a glow map.
export function glyphPanel(pen, w, h, seed = 0, color = PAL.glyph, glowOnly = false) {
  pen.fillStyle = glowOnly ? '#000000' : '#07080A';
  pen.fillRect(0, 0, w, h);
  if (!glowOnly) {
    pen.strokeStyle = '#2A2D33';
    pen.lineWidth = w * 0.012;
    pen.strokeRect(w * 0.22, h * 0.3, w * 0.56, h * 0.42);
  }
  const s = w / 100;                                 // a hundredth of the panel, the glyphs' unit
  pen.fillStyle = color;
  const bar = (x, y, long, upright) => {
    const [bw, bh] = upright ? [5.6 * s, long * s] : [long * s, 5.6 * s];
    pen.fillRect(x * s - bw / 2, y * s - bh / 2, bw, bh);
  };
  // A cross, an L, two bars on a foot, a dotted run, a long bar and a dot.
  const glyphs = [
    (x, y) => { bar(x, y, 22, false); bar(x, y, 18, true); },
    (x, y) => { bar(x - 6, y, 18, true); bar(x, y + 8, 14, false); },
    (x, y) => { bar(x - 4, y, 16, true); bar(x + 4, y, 16, true); bar(x, y + 10, 18, false); },
    (x, y) => { for (let k = 0; k < 4; k += 1) bar(x - 9 + k * 6, y, 3.2, false); },
    (x, y) => { bar(x, y, 26, false); bar(x + 8, y - 6, 3.2, false); },
  ];
  for (let k = 0; k < 4; k += 1) {
    const pickOne = glyphs[Math.floor(hash(seed * 31 + k * 7) * glyphs.length)];
    pickOne(34 + 32 * (k % 2) + 6 * (hash(seed * 13 + k) - 0.5), 38 + 22 * Math.floor(k / 2) + 4 * (hash(seed * 17 + k) - 0.5));
  }
}

// A dark pane with stars (21-23): near black with a faint blue, specks of star scattered by `seed`
// and a soft streak of reflection across one corner.
export function starPane(pen, w, h, seed = 0) {
  pen.fillStyle = '#04060B';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 70; k += 1) {
    const v = 120 + Math.round(135 * hash(seed * 97 + k * 3) ** 3);
    pen.fillStyle = `rgb(${v}, ${v}, ${Math.min(255, v + 20)})`;
    const size = hash(seed * 71 + k) > 0.9 ? 2 : 1;
    pen.fillRect(w * hash(seed * 53 + k * 5), h * hash(seed * 59 + k * 11), size * (w / 128), size * (h / 128));
  }
  const sheen = pen.createLinearGradient(0, 0, w, h);
  sheen.addColorStop(0, 'rgba(120, 140, 170, 0.10)');
  sheen.addColorStop(0.35, 'rgba(120, 140, 170, 0)');
  pen.fillStyle = sheen;
  pen.fillRect(0, 0, w, h);
}

// A column of the Death Star corridor's white light bars (31): on dark grey, tiers of rounded
// upright white bars side by side, `cols` across and `tiers` down, a dark gap between the tiers.
// `glowOnly` draws the bars alone on black.
export function lightBars(pen, w, h, cols = 4, tiers = 3, glowOnly = false) {
  pen.fillStyle = glowOnly ? '#000000' : '#24282D';
  pen.fillRect(0, 0, w, h);
  const padX = w * 0.12;
  const padY = h * 0.04;
  const cellW = (w - 2 * padX) / cols;
  const cellH = (h - 2 * padY) / tiers;
  for (let t = 0; t < tiers; t += 1) {
    for (let c = 0; c < cols; c += 1) {
      const bw = cellW * 0.42;
      const bh = cellH * 0.78;
      const x = padX + c * cellW + (cellW - bw) / 2;
      const y = padY + t * cellH + (cellH - bh) / 2;
      pen.fillStyle = '#F4F1F6';
      pen.beginPath();
      pen.arc(x + bw / 2, y + bw / 2, bw / 2, Math.PI, 0);
      pen.lineTo(x + bw, y + bh - bw / 2);
      pen.arc(x + bw / 2, y + bh - bw / 2, bw / 2, 0, Math.PI);
      pen.closePath();
      pen.fill();
    }
  }
}

// The exterior and seated views sample one volley, from the plan muzzles to a finite aim point.
// The pulse grows from the bore before it detaches and accelerates into the distance.
export const VOLLEY = { speed: 420, long: 34, reach: 300, past: 0.45 };
export function sampleVolley(from, goal, age, tail, tip) {
  if (!Number.isFinite(age) || age < 0) return 0;
  const range = from.distanceTo(goal);
  if (range === 0) return 0;
  const front = VOLLEY.speed * age;
  const ends = range * (1 + VOLLEY.past);
  const launch = Math.min(1, Math.max(0, (age - 0.068) / 0.11)) ** 2;
  const near = 1.15 + 105 * age;
  const lead = THREE.MathUtils.lerp(near, front, launch);
  const length = THREE.MathUtils.lerp(8.8, VOLLEY.long, launch);
  const back = Math.max(0, lead - length);
  if (back >= ends) return 0;
  const head = Math.min(lead, ends);
  tail.copy(from).lerp(goal, back / range);
  tip.copy(from).lerp(goal, head / range);
  return head - back;
}

export const DEFAULT_AIM = new THREE.Vector3(...HELM.look)
  .sub(new THREE.Vector3(...HELM.eye)).normalize().multiplyScalar(VOLLEY.reach).add(new THREE.Vector3(...HELM.eye));

export const PULSE_RADIUS = 0.48;
export const muzzleFlash = (age) => age >= 0 && age < 0.09 ? (1 - age / 0.09) ** 1.5 : 0;

const pulseQuad = new THREE.PlaneGeometry(1, 0.002);
const boreAxis = new THREE.Vector3(0, 0, 1);
const pulseAxis = new THREE.Vector3();

// A view-facing ribbon with a green core and a soft falloff, tapered toward both ends.
export function pulse(parent, distantGlow = 0) {
  const material = new THREE.ShaderMaterial({
    uniforms: { taper: { value: 1 }, distantGlow: { value: distantGlow } },
    vertexShader: /* glsl */ `
      uniform float distantGlow;
      varying vec2 vShape;
      varying float vSpread;
      void main() {
        vec3 center = modelViewMatrix[3].xyz;
        vec3 axis = modelViewMatrix[2].xyz;
        vec3 across = cross(axis, center);
        float side = length(across);
        across = side > 0.00001 ? across / side : vec3(1.0, 0.0, 0.0);
        float width = uv.y * 2.0 - 1.0;
        float radius = length(modelViewMatrix[0].xyz);
        float screenRadius = projectionMatrix[1][1] * radius / max(0.01, -center.z);
        vSpread = 1.0 + distantGlow * 0.94 * (1.0 - smoothstep(0.024, 0.058, screenRadius));
        vec3 at = center + position.x * axis + width * radius * vSpread * across;
        vShape = vec2(uv.x, width);
        gl_Position = projectionMatrix * vec4(at, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float taper;
      varying vec2 vShape;
      varying float vSpread;
      void main() {
        float u = vShape.x;
        float width = (0.78 + 0.22 * u) * mix(1.0, taper, u);
        float r = abs(vShape.y) / max(0.02, width);
        float cap = smoothstep(0.0, 0.10, u) * (1.0 - smoothstep(0.88, 1.0, u));
        float halo = 0.62 * exp(-3.6 * r * r) * (1.0 - smoothstep(0.54, 1.0, r));
        float core = exp(-11.0 * r * r * vSpread * vSpread);
        vec3 color = mix(vec3(0.015, 1.0, 0.025), vec3(0.64, 1.0, 0.26), core);
        gl_FragColor = vec4(color, cap * min(0.99, halo + 0.74 * core));
        #include <colorspace_fragment>
      }
    `,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const bolt = new THREE.Mesh(pulseQuad, material);
  bolt.frustumCulled = false;
  bolt.visible = false;
  bolt.renderOrder = 4;
  parent.add(bolt);
  return bolt;
}

export function posePulse(bolt, tail, tip, radius, tipRadius = radius) {
  pulseAxis.copy(tip).sub(tail);
  const length = pulseAxis.length();
  bolt.visible = length > 1e-4;
  if (!bolt.visible) return;
  bolt.position.copy(tail).lerp(tip, 0.5);
  bolt.quaternion.setFromUnitVectors(boreAxis, pulseAxis.divideScalar(length));
  bolt.scale.set(radius, radius, length);
  bolt.material.uniforms.taper.value = tipRadius / radius;
}
