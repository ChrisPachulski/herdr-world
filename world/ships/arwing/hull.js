// The fighter's canopy and nose sit on the tilting pod. The wing and upper blade share a hip;
// each lower blade is armour on a Walker shin and slides over its neighbour as the leg folds.
import { THREE, std, basic, glow } from '../../../storyboard/rig.js';
import { BURN } from '../../../storyboard/shipkit.js';
import { hinge, leg } from '../stock.js';
import { read, hull, legs } from '../hullglb.js';
import { PAL, batch, motion, smooth, canopyTurn, canopyRings, loftShape, skinRing, wingPanel, finShape, finHalf, ribShape } from './kit.js';
import { SKIN, CAP, HINGE, WINGS, wingAt, TEETH, OUTLET, FAIRING, MARKS, WALKER_FEET, WALKER_MUZZLE, WALKER_RISE, WALKER_CYCLE } from './plan.js';

const ORIGIN = new THREE.Matrix4();
const AXIS = new THREE.Vector3(0, 0, 1);
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
const OFF = new THREE.Color('#283A50');
const HOT = new THREE.Color(BURN);
const burning = new THREE.Color();
const lerp = THREE.MathUtils.lerp;
const clamp = (value) => THREE.MathUtils.clamp(value, 0, 1);
const ease = (fold, start, end) => smooth((fold - start) / (end - start));

const NECK = [0, 2.64, 0.35];
const TAIL_HINGE = [0, 2.66, -2.29];
const NOSE_HINGE = [0, 1.63, 1.88];
const NOSE_JOINS = [NOSE_HINGE[2], 3.76, 5.56];
const BLADE_X = 2;
const BLADE_JOIN = 0.55;
const BLADE_SLIDE = 2.22;
const BLADE_Y = 1.44;
const BLADE_ROWS = [
  [-3.78, 0.016, 3.63, 3.67, 3.70],
  [-3.49, 0.16, 2.65, 2.98, 3.65],
  [-2.95, 0.35, 1.43, 2.38, 3.40],
  [-1.66, 0.67, 0.48, 1.87, 2.89],
  [-0.48, 0.81, 0.25, 1.55, 2.50],
  [BLADE_JOIN, 0.79, 0.23, 1.38, 2.11],
  [1.55, 0.57, 0.235, 1.13, 1.70],
  [BLADE_SLIDE, 0.44, 0.24, 0.94, 1.39],
  [3.53, 0.23, 0.22, 0.56, 0.75],
  [4.33, 0.025, 0.22, 0.28, 0.33],
];
const WING_OFFSET = 0.36;
const WING_HINGE = [WINGS.root[0] - WING_OFFSET, WINGS.root[1], -0.13];

const materials = (m) => ({
  ...m,
  panel: std('#DCE3EC', { rough: 0.48 }),
  seam: std('#6F7E91', { rough: 0.64 }),
  metal: std('#9BAAC0', { rough: 0.42, metal: 0.31 }),
  steel: std('#64738C', { rough: 0.33, metal: 0.36 }),
  lip: std('#B9CEE4', { rough: 0.36, metal: 0.20 }),
  canopyRim: std('#DDE7EE', { rough: 0.31, metal: 0.12 }),
  cap: std('#98A3B0', { rough: 0.38, metal: 0.22 }),
  recess: std('#283447', { rough: 0.72 }),
  slot: std('#243751', { rough: 0.78 }),
  blade: std('#294FA8', { rough: 0.57, emissive: '#0D173C', ei: 0.35 }),
  ridge: std('#4272BE', { rough: 0.46 }),
  bladeInset: std('#3158AA', { rough: 0.51 }),
  bladeLine: std('#17346F', { rough: 0.58 }),
  blueEdge: std('#5E81C8', { rough: 0.4, metal: 0.18 }),
  gold: std(PAL.spike, { rough: 0.47, metal: 0.12 }),
  orange: std(PAL.orange, { rough: 0.53 }),
  red: std(PAL.mark, { rough: 0.55 }),
  green: basic(PAL.lamp, { fog: false }),
  cold: std('#4C6587', { rough: 0.47, metal: 0.17 }),
});

export function rowAt(rows, z) {
  const found = rows.findIndex((row) => row[0] > z);
  const i = found < 0 ? rows.length - 1 : Math.max(1, found);
  const [a, b] = [rows[i - 1], rows[i]];
  const t = clamp((z - a[0]) / (b[0] - a[0]));
  return a.map((value, j) => lerp(value, b[j], t));
}

function betweenRows(rows, lo, hi) {
  return [rowAt(rows, lo), ...rows.filter(([z]) => z > lo && z < hi), rowAt(rows, hi)];
}

function branch(parent, name, area) {
  const group = new THREE.Group();
  group.name = 'arwing-' + name;
  if (area) group.userData.hullArea = area;
  parent.add(group);
  return group;
}

function offset(kit, parent, at) {
  kit.done(parent).forEach((mesh) => mesh.position.set(-at[0], -at[1], -at[2]));
}

// A face with its winding chosen from the material's outward side. Plates use a second
// perimeter across their chamfer, leaving a real edge under grazing light.
function faces() {
  const positions = [];
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  function tri(a, b, c, outward) {
    ab.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    ac.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    ab.cross(ac);
    if (ab.dot(outward) < 0) positions.push(...a, ...c, ...b);
    else positions.push(...a, ...b, ...c);
  }
  function done() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
  return { tri, done };
}

const mix2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
function plate(kit, outline, surface, outward, fill, edge, height = 0.028, inset = 0.075) {
  const count = outline.length;
  const centre = outline.reduce(([x, y], [u, v]) => [x + u / count, y + v / count], [0, 0]);
  const inner = outline.map((point) => mix2(point, centre, inset));
  const bottom = outline.map((point) => surface(point, 0.005));
  const top = inner.map((point) => surface(point, height));
  const triangles = THREE.ShapeUtils.triangulateShape(inner.map(([x, y]) => new THREE.Vector2(x, y)), []);
  const face = faces();
  for (const [a, b, c] of triangles) face.tri(top[a], top[b], top[c], outward);
  kit.put(face.done(), fill, ORIGIN);
  if (edge) {
    const rim = faces();
    for (let i = 0; i < count; i += 1) {
      const j = (i + 1) % count;
      rim.tri(bottom[i], bottom[j], top[i], outward);
      rim.tri(bottom[j], top[j], top[i], outward);
    }
    kit.put(rim.done(), edge, ORIGIN);
  }
}

function line(kit, path, surface, material, width, depth = 0.009, lift = 0.023) {
  const ribbon = faces();
  const point = (uv, h) => new THREE.Vector3(...surface(uv, h));
  for (let i = 1; i < path.length; i += 1) {
    const a = point(path[i - 1], lift + depth / 2);
    const b = point(path[i], lift + depth / 2);
    const outward = point(path[i - 1], lift + depth / 2 + 1).sub(a);
    const off = b.clone().sub(a).cross(outward).normalize().multiplyScalar(width / 2);
    const aa = a.clone().add(off).toArray();
    const ab = a.clone().sub(off).toArray();
    const ba = b.clone().add(off).toArray();
    const bb = b.clone().sub(off).toArray();
    ribbon.tri(aa, ab, ba, outward);
    ribbon.tri(ab, bb, ba, outward);
  }
  kit.put(ribbon.done(), material, ORIGIN);
}

// Lift trim away from a lofted face, using the same triangle split as the structural skin.
function loftSurface(rows, ring, side, edge, mirror = 3 - edge) {
  return ([u, z], lift = 0) => {
    const index = rows.findIndex(([at]) => at > z);
    const i = index < 0 ? rows.length - 2 : Math.max(0, index - 1);
    const a = ring(rows[i]);
    const b = ring(rows[i + 1]);
    const j = side > 0 ? edge : mirror;
    const k = (j + 1) % a.length;
    const v = clamp((z - rows[i][0]) / (rows[i + 1][0] - rows[i][0]));
    const t = side > 0 ? u : 1 - u;
    const start = t + v <= 1 ? a[j] : b[k];
    const middle = t + v <= 1 ? a[k] : b[j];
    const end = t + v <= 1 ? b[j] : a[k];
    const along = t + v <= 1 ? t : 1 - t;
    const across = t + v <= 1 ? v : 1 - v;
    const [dx, dy] = [a[k][0] - a[j][0], a[k][1] - a[j][1]];
    const normal = new THREE.Vector2(dy, -dx).normalize();
    return [
      start[0] + along * (middle[0] - start[0]) + across * (end[0] - start[0]) + lift * normal.x,
      start[1] + along * (middle[1] - start[1]) + across * (end[1] - start[1]) + lift * normal.y,
      z,
    ];
  };
}

const BODY = [...SKIN.filter(([z]) => z < CAP), rowAt(SKIN, CAP), ...SKIN.filter(([z]) => z > CAP)].map((row) => {
  const [z, b, yb, c, yc, s, ys, t, yt] = row;
  if (z >= CAP) {
    const taper = (z - CAP) / (SKIN.at(-1)[0] - CAP);
    return [z, lerp(0.17, 0.095, taper), lerp(0.34, 0.485, taper), lerp(0.27, 0.135, taper),
      lerp(0.55, 0.54, taper), lerp(0.33, 0.145, taper), lerp(0.87, 0.637, taper),
      lerp(0.19, 0.085, taper), lerp(1.06, 0.69, taper)];
  }
  const shoulder = Math.min(s, z < -2.25 ? s * 0.74 : z < 1.9 ? 1.105 : s * 0.92);
  const belly = Math.max(yb, 0.33 + 0.21 * (yt - ys));
  return [z, b, belly, Math.min(c, shoulder * 0.88), yc, shoulder, ys, t, yt];
});

function podPanels(kit, rows, m, detail, kind) {
  const [lo, hi] = [rows[0][0], rows.at(-1)[0]];
  for (const side of [-1, 1]) {
    const shoulder = loftSurface(rows, skinRing, side, 0);
    const top = loftSurface(rows, skinRing, side, 1);
    const end = hi - lo;
    const at = (u, v) => [u, lo + v * end];
    const main = [[0.13, 0.02], [0.81, 0.06], [0.90, 0.24], [0.90, 0.76], [0.63, 0.97], [0.18, 0.93], [0.08, 0.62], [0.08, 0.22]];
    plate(kit, main.map(([u, v]) => at(u, v)), shoulder, new THREE.Vector3(side, 0.5, 0), m.panel, m.plate);
    if (!detail) continue;
    line(kit, [[0.15, 0.12], [0.11, 0.31], [0.12, 0.70], [0.25, 0.88], [0.53, 0.91]].map(([u, v]) => at(u, v)), shoulder, m.seam, 0.019);
    if (kind === 'nose') {
      plate(kit, [[0.73, 0.05], [0.95, 0.03], [0.95, 0.94], [0.76, 0.94]].map(([u, v]) => at(u, v)), top, new THREE.Vector3(0, 1, 0), m.plate, m.seam);
      line(kit, [[0.34, 0.32], [0.45, 0.39], [0.45, 0.63], [0.70, 0.73]].map(([u, v]) => at(u, v)), top, m.seam, 0.014);
      for (const v of [0.18, 0.83]) {
        const p = shoulder(at(0.23, v), 0.025);
        kit.add(new THREE.BoxGeometry(0.025, 0.026, 0.048), m.seam, ...p);
      }
    }
  }
}

function roundel(kit, rows, side, m) {
  const surface = loftSurface(rows, skinRing, side, 0);
  const mark = Array.from({ length: 18 }, (_, i) => {
    const angle = i * Math.PI / 9;
    return [0.55 + 0.32 * Math.cos(angle), 1.53 + 0.25 * Math.sin(angle)];
  });
  plate(kit, mark, surface, new THREE.Vector3(side, 0.65, 0), m.orange, null, 0.035, 0);
}

function tail(kit, m, detail) {
  kit.put(finShape(), m.panel, ORIGIN);
  for (const side of [-1, 1]) {
    const outward = new THREE.Vector3(side, 0.25, 0);
    const surface = ([z, y], lift) => [side * (finHalf(z, y) + lift), y, z];
    const [, y, z] = MARKS.fin.at;
    const stripe = [[-0.62, 0.18], [-0.04, 0.09], [0.24, 0.19], [0.34, 0.08], [0.19, -0.02],
      [0.21, -0.19], [-0.03, -0.095], [-0.50, -0.22], [-0.32, -0.035]];
    plate(kit, stripe.map(([u, v]) => [z + u, y + v]), surface, outward, m.red, null, 0.02, 0);
    line(kit, [[z - 0.59, y - 0.25], [z - 0.23, y - 0.29], [z + 0.22, y - 0.25]], surface, m.red, 0.034);
    if (detail) {
      line(kit, [[-2.41, 3.23], [-3.46, 3.25], [-4.28, 3.38]], surface, m.seam, 0.023, 0.014);
      line(kit, [[-2.52, 2.65], [-3.28, 2.53], [-3.69, 2.72]], surface, m.plate, 0.052, 0.02);
    }
  }
}

function canopyShell(parent, m, look, detail) {
  const canopy = hinge(parent, ...HINGE);
  canopy.name = 'arwing-hull-canopy';
  const glass = look.glass ?? std('#FFFFFF', { rough: 0.20, metal: 0.13, emissive: '#0A1630', ei: 0.13, opacity: 0.61 });
  const kit = batch();
  const [hx, hy, hz] = HINGE;
  const rings = canopyRings(1, [-1.83, 1.58]);
  const end = rings.length - 2;
  kit.put(loftShape(rings.slice(1, -1), (i, j) => j === 4), glass, ORIGIN);
  for (const rows of [rings.slice(0, 2), rings.slice(end)]) {
    kit.put(loftShape(rows, (i, j) => j === 4), m.canopyRim, ORIGIN);
  }
  const rail = (r, j) => [...r.pts[j], r.z];
  for (const [j, edge] of [[0, 1], [4, 3]]) {
    for (let i = 1; i < rings.length; i += 1) {
      kit.bar(rail(rings[i - 1], j), rail(rings[i], j), 0.102, 0.065, m.canopyRim, 0.053);
      if (detail) kit.bar(rail(rings[i - 1], edge), rail(rings[i], edge), 0.023, 0.020, m.steel, 0.008);
    }
  }
  const brow = rings.find((r) => Math.abs(r.z + hz - 0.95) < 1e-5);
  const browY = brow.pts[2][1];
  kit.put(ribShape(brow.pts, 0.096, 0.052), m.canopyRim, new THREE.Matrix4().makeTranslation(0, 0, brow.z));
  kit.add(new THREE.BoxGeometry(0.38, 0.047, 0.075), m.recess, -hx, browY - 0.035, brow.z + 0.074);
  kit.add(new THREE.BoxGeometry(0.31, 0.022, 0.027), m.green, -hx, browY - 0.03, brow.z + 0.118);
  if (detail) {
    const aft = rings[1];
    kit.put(ribShape(aft.pts, 0.11, 0.063), m.canopyRim, new THREE.Matrix4().makeTranslation(0, 0, aft.z));
    for (const side of [-1, 1]) kit.add(new THREE.BoxGeometry(0.13, 0.12, 0.24), m.plate, side * 0.42, 2.665 - hy, -2.12 - hz);
  }
  const meshes = kit.done(canopy, false);
  if (!look.glass) {
    const { geometry } = meshes.find((mesh) => mesh.material === glass);
    const p = geometry.attributes.position;
    const colors = new Float32Array(p.count * 3);
    const tint = new THREE.Color(PAL.canopy);
    const sky = new THREE.Color('#416988');
    const sample = new THREE.Color();
    for (let i = 0; i < p.count; i += 1) {
      const light = clamp(0.05 + 0.31 * (p.getY(i) + 0.61) + 0.11 * p.getX(i) - 0.043 * p.getZ(i));
      sample.copy(tint).lerp(sky, light).toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    glass.vertexColors = true;
  }
  return canopy;
}

function fuselage(parent, m, look, detail) {
  const pivot = branch(parent, 'pod-pivot');
  const body = branch(pivot, 'pod');
  body.position.set(...NECK).negate();
  pivot.position.set(...NECK);
  const kit = batch();
  const rows = betweenRows(BODY, OUTLET.at[2] + 0.29, NOSE_JOINS[0]);
  kit.put(loftShape(rows.map((row) => ({ z: row[0], pts: skinRing(row) })),
    (i, j) => (j === 1 || j === 2) && rows[i][0] >= -1.00 && rows[i][0] < 1.45), m.hull, ORIGIN);
  for (const [a, b] of [[rows[0][0] + 0.04, -2.27], [-2.2, -0.58], [-0.56, 1.18], [1.18, NOSE_JOINS[0]]]) {
    podPanels(kit, betweenRows(rows, a, b), m, detail, 'pod');
  }
  for (const side of [-1, 1]) roundel(kit, rows, side, m);
  kit.done(body);
  const tailPivot = hinge(body, ...TAIL_HINGE);
  const fin = batch();
  tail(fin, m, detail);
  offset(fin, tailPivot, TAIL_HINGE);

  const nose = hinge(body, ...NOSE_HINGE);
  nose.name = 'arwing-folding-nose';
  const shells = NOSE_JOINS.map((lo, i) => {
    const shell = branch(nose, 'nose-shell-' + (i + 1));
    const kit = batch();
    const hi = NOSE_JOINS[i + 1] ?? CAP;
    const rows = betweenRows(BODY, lo, hi);
    kit.put(loftShape(rows.map((row) => ({ z: row[0], pts: skinRing(row) }))), m.hull, ORIGIN);
    podPanels(kit, rows, m, detail, 'nose');
    if (i === 0) {
      for (const side of [-1, 1]) {
        const surface = loftSurface(rows, skinRing, side, 0);
        for (const z of [3.18, 3.41]) {
          plate(kit, [[0.35, z], [0.68, z + 0.04], [0.68, z + 0.14], [0.35, z + 0.1]], surface,
            new THREE.Vector3(side, 0.5, 0), m.orange, null, 0.038, 0);
        }
      }
    }
    if (i === 2) noseCap(kit, m, detail);
    offset(kit, shell, NOSE_HINGE);
    return shell;
  });
  return { pivot, body, nose, shells, tail: tailPivot, canopy: canopyShell(body, m, look, detail) };
}

function noseCap(kit, m, detail) {
  const rows = betweenRows(BODY, CAP, BODY.at(-1)[0]);
  kit.put(loftShape(rows.map((row) => ({ z: row[0], pts: skinRing(row) }))), m.cap, ORIGIN);
  const z = BODY.at(-1)[0];
  const mouth = ([x, y], lift) => [x, y, z + lift];
  plate(kit, [[-0.10, 0.58], [-0.08, 0.56], [0.08, 0.56], [0.10, 0.58], [0.08, 0.611], [-0.08, 0.611]],
    mouth, AXIS, m.recess, m.metal, 0.008, 0.17);
  if (!detail) return;
  for (const side of [-1, 1]) {
    const surface = loftSurface(rows, skinRing, side, 0);
    for (const [a, b] of [[CAP + 0.055, 7.16], [7.19, z - 0.035]]) {
      plate(kit, [[0.10, a], [0.92, a], [0.85, b], [0.18, b]], surface,
        new THREE.Vector3(side, 0.5, 0), m.cap, m.steel, 0.016);
    }
  }
}

const hex = (r) => Array.from({ length: 6 }, (_, i) => {
  const angle = i * Math.PI / 3;
  return [r * Math.cos(angle), r * Math.sin(angle)];
});

function nozzle(parent, m, detail) {
  const engine = branch(parent, 'exhaust');
  engine.position.set(...OUTLET.at);
  const kit = batch();
  const sections = [
    { z: -0.34, r: 0.46 }, { z: -0.23, r: 0.54 }, { z: 0.29, r: 0.65 }, { z: 0.66, r: 0.39 },
  ];
  for (let i = 0; i < 3; i += 1) {
    const a = sections[i];
    const b = sections[i + 1];
    kit.put(hexBand(a.r, a.z, b.r, b.z, true), i === 0 ? m.metal : m.panel, ORIGIN);
  }
  kit.put(hexBand(0.46, -0.34, 0.43, -0.29), m.lip, ORIGIN);
  kit.put(hexBand(0.43, -0.29, 0.39, -0.17), m.steel, ORIGIN);
  kit.put(hexBand(0.39, -0.17, 0.25, 0.26), m.recess, ORIGIN);
  kit.put(hexBand(0.33, 0.02, 0.31, 0.078), m.metal, ORIGIN);
  if (detail) {
    for (let i = 0; i < 6; i += 1) {
      const angle = (i + 0.5) * Math.PI / 3;
      const [x, y] = [Math.cos(angle), Math.sin(angle)];
      kit.bar([0.345 * x, 0.345 * y, -0.26], [0.222 * x, 0.222 * y, 0.15], 0.052, 0.038, m.metal);
      kit.add(new THREE.BoxGeometry(0.035, 0.092, 0.029), m.cold, x * 0.28, y * 0.28, -0.16, 0, 0, angle + Math.PI / 2);
    }
  }
  kit.done(engine);
  const core = new THREE.CylinderGeometry(0.24, 0.24, 0.038, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6);
  const disc = new THREE.Mesh(core, basic(OFF, { fog: false }));
  disc.position.z = 0.245;
  engine.add(disc);
  const flame = glow(engine, BURN, 3.2, 0, 0, -0.59, 0);
  const hot = glow(engine, '#E6F6FF', 1.12, 0, 0, -0.40, 0);
  return { disc, flame, hot };
}

function hexBand(outer, z0, inner, z1, shell = false) {
  const a = hex(outer);
  const b = hex(inner);
  const surface = faces();
  for (let i = 0; i < a.length; i += 1) {
    const j = (i + 1) % a.length;
    const [x, y] = mix2(a[i], a[j], 0.5);
    const outward = new THREE.Vector3(shell ? x : -x, shell ? y : -y, -1);
    if (shell) outward.z = (inner - outer) * -1;
    surface.tri([...a[i], z0], [...b[i], z1], [...a[j], z0], outward);
    surface.tri([...b[i], z1], [...b[j], z1], [...a[j], z0], outward);
  }
  return surface.done();
}

function bladeRing([, w, keel, middle, ridge]) {
  return [
    [w, middle], [0.79 * w, lerp(middle, ridge, 0.29)], [0.08 * w, ridge], [-0.08 * w, ridge],
    [-0.79 * w, lerp(middle, ridge, 0.29)], [-w, middle], [-0.80 * w, lerp(keel, middle, 0.32)],
    [-0.24 * w, keel], [0.24 * w, keel], [0.80 * w, lerp(keel, middle, 0.32)],
  ];
}

function bladeSlot(kit, rows, surface, outward, a, b, m) {
  const start = rows.findLast(([z]) => z <= a)[0];
  const end = rows.find(([z]) => z >= b)[0];
  const cuts = rows.map(([z]) => z).filter((z) => z > a && z < b);
  const sections = [...new Set([start, a, a + 0.09, ...cuts, b - 0.09, b, end])].sort((a, b) => a - b);
  const bands = [
    [0, 0, m.blade], [0.32, 0.042, m.blueEdge], [0.46, 0.052, m.ridge],
    [0.50, -0.094, m.slot], [0.79, -0.094, m.steel],
    [0.83, 0.039, m.blueEdge], [0.92, 0.027, m.blade], [1, 0],
  ];
  const cap = (z) => Math.min(1, (z - a) / 0.09, (b - z) / 0.09);
  for (let i = 1; i < sections.length; i += 1) {
    const [lo, hi] = [sections[i - 1], sections[i]];
    const cross = lo >= a && lo < b ? bands : [[0, 0, m.blade], [1, 0]];
    for (let j = 1; j < cross.length; j += 1) {
      const [u0, depth0, material] = cross[j - 1];
      const [u1, depth1] = cross[j];
      const p = surface([u0, lo], depth0 * cap(lo));
      const q = surface([u1, lo], depth1 * cap(lo));
      const r = surface([u0, hi], depth0 * cap(hi));
      const s = surface([u1, hi], depth1 * cap(hi));
      const band = faces();
      band.tri(p, q, r, outward);
      band.tri(q, s, r, outward);
      kit.put(band.done(), material, ORIGIN);
    }
  }
  for (const v of [0.09, 0.30, 0.51, 0.72]) {
    const lo = lerp(a, b, v);
    const hi = lerp(a, b, v + 0.17);
    line(kit, [[0.65, lo], [0.65, hi]], surface, m.lip, 0.117, 0.015, -0.054);
  }
}

function bladeShell(parent, name, lo, hi, m, detail) {
  const group = branch(parent, name);
  const kit = batch();
  const rows = betweenRows(BLADE_ROWS, lo, hi);
  const slot = detail && lo !== BLADE_SLIDE ? (lo < 0 ? [hi - 2.88, hi - 1.08] : [lo + 0.18, hi - 0.12]) : null;
  kit.put(loftShape(rows.map((row) => ({ z: row[0], pts: bladeRing(row) })),
    (i, j) => slot && (j === 1 || j === 3) && rows[i + 1][0] > slot[0] && rows[i][0] < slot[1]), m.blade, ORIGIN);
  if (detail) {
    for (const side of [-1, 1]) {
      const range = hi - lo;
      const f = (u, v) => [u, lo + v * range];
      const upper = loftSurface(rows, bladeRing, side, 1, 3);
      const lower = loftSurface(rows, bladeRing, side, 0, 4);
      const keel = loftSurface(rows, bladeRing, side, 9, 5);
      const outward = new THREE.Vector3(side, 0.6, 0);
      if (!slot) {
        line(kit, [[0.33, 0.13], [0.42, 0.45], [0.52, 0.83]].map(([u, v]) => f(u, v)), upper, m.blueEdge, 0.032, 0.008, 0.011);
        continue;
      }
      const shell = [[0.14, 0.08], [0.30, 0.17], [0.33, 0.27], [0.33, 0.72], [0.27, 0.92], [0.10, 0.95], [0.07, 0.75], [0.08, 0.22]];
      plate(kit, shell.map(([u, v]) => f(u, v)), upper, outward, m.ridge, m.blueEdge, 0.063);
      plate(kit, [[0.08, 0.12], [0.94, 0.18], [0.87, 0.79], [0.52, 0.94], [0.16, 0.90]].map(([u, v]) => f(u, v)),
        lower, outward, m.bladeInset, m.blueEdge, 0.046);
      plate(kit, [[0.21, 0.11], [0.83, 0.20], [0.88, 0.78], [0.59, 0.93], [0.16, 0.86]].map(([u, v]) => f(u, v)),
        keel, new THREE.Vector3(side, -0.42, 0), m.bladeInset, m.ridge, 0.025);
      const groove = [[0.30, 0.17], [0.24, 0.29], [0.24, 0.76], [0.40, 0.87], [0.62, 0.87]];
      line(kit, groove.map(([u, v]) => f(u, v)), upper, m.bladeLine, 0.023, 0.013, 0.066);
      bladeSlot(kit, rows, upper, outward, ...slot, m);
    }
  }
  offset(kit, group, [0, BLADE_Y, BLADE_JOIN]);
  return group;
}

function wing(parent, side, m, detail) {
  const signed = ([x, y, z]) => [side * x, y, z];
  const at = signed(WING_HINGE);
  const pivot = hinge(parent, ...at);
  pivot.name = 'arwing-wing-hinge';
  const inboard = batch();
  const outboard = batch();
  const wingPitch = 0.24;
  const pitchDatum = -1.52;
  const slope = new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, -wingPitch, pitchDatum * wingPitch, 0, 0, 1, 0, 0, 0, 0, 1);
  const wingShape = (outline) => wingPanel(outline, side).applyMatrix4(slope).translate(-side * WING_OFFSET, 0, 0);
  const tip = WINGS.spike.map(([x, z]) => [x, x === WINGS.tip[0] ? -2.86 : z]);
  inboard.put(wingShape(WINGS.inner), m.hull, ORIGIN);
  outboard.put(wingShape(WINGS.outer), m.panel, ORIGIN);
  outboard.put(wingShape(tip), m.gold, ORIGIN);
  const onWing = (up) => ([x, z], lift = 0) => {
    const { y, thick } = wingAt(x);
    return [side * (x - WING_OFFSET), y - wingPitch * (z - pitchDatum) + up * (thick / 2 + lift), z];
  };
  const top = onWing(1);
  const bottom = onWing(-1);
  const [tw, tl, th] = TEETH.size;
  for (const spot of TEETH.at) {
    const [x, y, z] = top(spot, th / 2 - 0.014);
    inboard.add(new THREE.BoxGeometry(tw, th, tl), m.panel, x, y, z, -side * 0.13, 0, -side * 0.13);
  }
  for (const z of [-0.99, -0.29]) {
    inboard.bar(signed([0.94, 1.43, z]), signed([2.63, 1.18, z]), 0.16, 0.19, m.steel, 0.06);
  }
  if (detail) {
    inboard.add(new THREE.CylinderGeometry(0.27, 0.27, 0.93, 6).rotateZ(Math.PI / 2), m.steel, ...signed([2.47, 1.20, -0.61]));
    for (const width of [1.36, 2.91]) {
      inboard.add(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 6, 1, true).rotateZ(Math.PI / 2), m.lip, ...signed([width, 1.20, -0.61]));
    }
    inboard.bar(signed([1.01, 1.43, -0.65]), signed([2.92, 1.20, -0.65]), 0.15, 0.15, m.metal, 0.06);
    inboard.bar(signed([1.17, 1.39, -0.83]), signed([2.89, 1.32, -0.40]), 0.14, 0.12, m.lip, 0.05);
    const root = [[3.09, 1.03], [3.59, 0.75], [3.66, 0.05], [3.97, -0.20], [3.97, -1.36], [3.12, -1.37]];
    const aileron = [[4.05, 0.40], [5.85, -0.90], [6.05, -1.17], [6.02, -1.99], [5.73, -1.98], [5.55, -1.79], [4.52, -1.66], [4.12, -1.39]];
    plate(inboard, root, top, AXIS_Y, m.panel, m.seam, 0.023);
    plate(inboard, aileron, top, AXIS_Y, m.panel, m.plate, 0.023);
    plate(inboard, [[3.43, 0.85], [4.13, 0.34], [5.71, -0.84], [6.06, -1.21], [6.06, -1.86], [5.64, -1.83], [4.44, -1.65], [3.55, -1.37]], bottom,
      DOWN, m.plate, m.seam, 0.024);
    line(inboard, [[3.29, 0.94], [3.34, 0.33], [3.62, 0.12], [3.75, -1.02], [3.42, -1.21]], top, m.seam, 0.037);
    line(inboard, [[4.10, 0.39], [4.71, -0.11], [4.74, -0.96], [5.46, -1.17], [5.61, -1.60]], top, m.seam, 0.023);
    line(inboard, [[3.49, -1.38], [4.31, -1.22], [4.60, -1.45], [5.52, -1.57]], top, m.plate, 0.071);
    line(outboard, [[6.31, -1.18], [6.54, -1.59], [6.42, -2.18]], top, m.seam, 0.021);
    line(outboard, [[6.86, -1.56], [6.86, -2.31]], top, m.plate, 0.025);
  }
  offset(inboard, pivot, at);
  const kinkAt = signed([WINGS.kink - WING_OFFSET, WINGS.bend + (pitchDatum + 1.63) * wingPitch, -1.63]);
  const kink = hinge(pivot, kinkAt[0] - at[0], kinkAt[1] - at[1], kinkAt[2] - at[2]);
  kink.name = 'arwing-wing-kink';
  offset(outboard, kink, kinkAt);
  return { pivot, kink };
}

function claw(kit, m, x, base, end, breadth) {
  const behind = end < base;
  const rows = [
    { z: base, pts: [[x + breadth, -0.18], [x + breadth * 0.65, -0.07], [x - breadth * 0.65, -0.07], [x - breadth, -0.18], [x - breadth * 0.66, -0.32], [x + breadth * 0.66, -0.32]] },
    { z: lerp(base, end, 0.27), pts: [[x + breadth, -0.23], [x, -0.075], [x - breadth, -0.23], [x - breadth * 0.68, -0.32], [x, -0.32], [x + breadth * 0.68, -0.32]] },
    { z: end, pts: [[x + 0.016, -0.309], [x, -0.293], [x - 0.016, -0.309], [x - 0.014, -0.32], [x, -0.32], [x + 0.014, -0.32]] },
  ];
  kit.put(loftShape(behind ? rows.reverse() : rows), m.ridge, ORIGIN);
}

function axle(kit, m, r, length, x, y, z) {
  kit.add(new THREE.CylinderGeometry(r, r, length, 8), m.metal, x, y, z, 0, 0, Math.PI / 2);
  for (const side of [-1, 1]) {
    kit.add(new THREE.CylinderGeometry(r * 0.68, r * 0.68, 0.029, 8), m.dark, x + side * length * 0.51, y, z, 0, 0, Math.PI / 2);
  }
}

function linkage(parent, m, side) {
  const root = leg(parent, [side * 1.47, 0.99, -0.29]);
  root.name = 'arwing-folding-leg';
  const joints = branch(root, 'walker-joints');
  const thigh = branch(joints, 'upper-link');
  const shin = branch(joints, 'lower-link');
  const foot = branch(joints, 'walker-foot');
  const upper = batch();
  upper.add(new THREE.BoxGeometry(0.26, 0.28, 0.96), m.dark, 0, 0, 0.48);
  upper.add(new THREE.BoxGeometry(0.33, 0.15, 0.48), m.panel, 0, -0.13, 0.35);
  upper.add(new THREE.BoxGeometry(0.15, 0.16, 0.74), m.metal, side * 0.16, 0.09, 0.42);
  axle(upper, m, 0.24, 0.51, 0, 0, 0.06);
  upper.done(thigh);
  const lower = batch();
  lower.add(new THREE.BoxGeometry(0.28, 0.24, 0.93), m.dark, 0, 0, 0.489);
  lower.add(new THREE.BoxGeometry(0.15, 0.11, 0.64), m.metal, 0, -0.126, 0.57);
  axle(lower, m, 0.19, 0.43, 0, 0, 0.035);
  lower.done(shin);
  const toes = batch();
  axle(toes, m, 0.163, 0.36, 0, 0, 0);
  toes.add(new THREE.BoxGeometry(0.55, 0.19, 0.43), m.plate, 0, -0.21, 0.09);
  for (const i of [-1, 0, 1]) {
    claw(toes, m, i * 0.25, 0.10, 1.15 - Math.abs(i) * 0.14, 0.112);
    toes.add(new THREE.BoxGeometry(0.144, 0.075, 0.14), m.metal, i * 0.25, -0.116, 0.18);
  }
  claw(toes, m, 0, -0.07, -0.65, 0.18);
  toes.done(foot);
  return { root, joints, thigh, shin, foot };
}

function walkerBody(parent, pod, m) {
  const kit = batch();
  const [z0, z1] = [FAIRING.z0, FAIRING.z1];
  const belly = [
    { z: z0 - 0.56, pts: [[0.4, 1.03], [0.32, 1.18], [-0.32, 1.18], [-0.4, 1.03], [-0.26, 0.54], [0.26, 0.54]] },
    { z: z0, pts: [[0.74, 1.03], [0.60, 1.43], [-0.60, 1.43], [-0.74, 1.03], [-0.31, 0.22], [0.31, 0.22]] },
    { z: z1, pts: [[0.30, 0.95], [0.23, 1.12], [-0.23, 1.12], [-0.30, 0.95], [-0.21, 0.31], [0.21, 0.31]] },
  ];
  kit.put(loftShape(belly), m.plate, ORIGIN);
  const spine = branch(parent, 'walker-spine', 'walker');
  const spineKit = batch();
  spineKit.put(loftShape([
    { z: -1.71, pts: [[0.30, 1.05], [0.22, 1.65], [-0.22, 1.65], [-0.30, 1.05]] },
    { z: -0.87, pts: [[0.54, 1.02], [0.34, 2.16], [-0.34, 2.16], [-0.54, 1.02]] },
    { z: 0.44, pts: [[0.41, 1.02], [0.29, 2.48], [-0.29, 2.48], [-0.41, 1.02]] },
    { z: 0.91, pts: [[0.34, 0.95], [0.20, 2.10], [-0.20, 2.10], [-0.34, 0.95]] },
  ]), m.recess, ORIGIN);
  for (const side of [-1, 1]) {
    kit.bar([side * 0.68, 1.12, -0.90], [side * 1.52, 1.12, -0.08], 0.51, 0.40, m.dark);
    kit.bar([side * 0.52, 1.38, -0.72], [side * 1.29, 1.38, -0.16], 0.26, 0.15, m.metal);
    spineKit.bar([side * 0.46, 1.19, -0.91], [side * 0.31, 2.33, 0.42], 0.21, 0.27, m.panel, 0.12);
    spineKit.bar([side * 0.44, 1.24, 0.54], [side * 0.33, 2.12, 0.82], 0.13, 0.14, m.steel);
  }
  spineKit.done(spine);
  const centre = branch(parent, 'centre-body');
  kit.done(centre);
  const firewall = branch(pod, 'walker-firewall', 'walker');
  const front = batch();
  const face = ([x, y], lift) => [x, y, NOSE_HINGE[2] + lift];
  plate(front, [[-0.69, 1.56], [-0.52, 1.90], [0.52, 1.90], [0.69, 1.56], [0.32, 0.82], [-0.32, 0.82]],
    face, AXIS, m.dark, m.metal, 0.048);
  plate(front, [[-0.43, 1.65], [0.43, 1.65], [0.27, 0.94], [-0.27, 0.94]], face, AXIS, m.plate, m.metal, 0.069);
  for (const side of [-1, 1]) {
    line(front, [[side * 0.32, 1.51], [side * 0.24, 1.28], [side * 0.15, 1.19], [side * 0.14, 1.03]], face, m.seam, 0.043, 0.02, 0.073);
  }
  front.done(firewall);
  const gun = branch(pod, 'walker-muzzle');
  gun.position.set(WALKER_MUZZLE[0], WALKER_MUZZLE[1] + 0.003, WALKER_MUZZLE[2] - 1.116);
  const barrel = batch();
  barrel.add(new THREE.BoxGeometry(0.40, 0.23, 0.94), m.plate, 0, -0.035, 0.40);
  barrel.add(new THREE.BoxGeometry(0.29, 0.16, 0.39), m.dark, 0, -0.029, 0.83);
  barrel.add(new THREE.CylinderGeometry(0.105, 0.105, 0.145, 8).rotateX(Math.PI / 2), m.metal, 0, -0.003, 1.04);
  barrel.add(new THREE.CircleGeometry(0.069, 8), m.green, 0, -0.003, 1.116);
  barrel.done(gun);
  return { centre, spine, firewall, gun };
}

function sideAssembly(parent, walker, side, m, detail, articulated, exhaust) {
  const fixed = branch(parent, 'wing-and-blades', 'wings');
  const upper = bladeShell(fixed, 'upper-blade', BLADE_ROWS[0][0], BLADE_JOIN, m, detail);
  const lower = bladeShell(fixed, 'shin-plate', BLADE_JOIN, BLADE_SLIDE, m, detail);
  const slide = bladeShell(lower, 'sliding-shin', BLADE_SLIDE, BLADE_ROWS.at(-1)[0], m, detail);
  const wingParts = wing(fixed, side, m, detail);
  const diffuser = branch(upper, 'diffuser-exhaust');
  const kit = batch();
  const [x, y, z] = [side * (BLADE_X - 0.05), 1.42, -2.71];
  kit.add(new THREE.BoxGeometry(0.27, 0.30, 0.38), m.metal, x, y, z);
  kit.add(new THREE.BoxGeometry(0.18, 0.13, 0.04), m.cold, x, y, z - 0.20);
  kit.add(new THREE.BoxGeometry(0.122, 0.077, 0.016), exhaust, x, y, z - 0.226);
  offset(kit, diffuser, [side * BLADE_X, BLADE_Y, BLADE_JOIN]);
  return { side, upper, lower, slide, ...wingParts, link: articulated ? linkage(walker, m, side) : null };
}

// Both the world craft and the flight effect start as the fighter. The standard opaque
// wingmate glass also selects the distant variant, so its batch contains no hidden leg meshes.
export function airframe(g, m, look = {}) {
  const detail = look.detail ?? (!look.glass || look.glass.transparent);
  const articulated = look.articulated ?? detail;
  const mat = materials(m);
  const pod = branch(g, 'fuselage', 'pod');
  const walker = branch(g, 'walker-mechanism', 'walker');
  const frame = fuselage(pod, mat, look, detail);
  const burner = nozzle(frame.body, mat, detail);
  const mechanism = articulated ? walkerBody(walker, frame.body, mat) : null;
  if (mechanism) {
    // The gun follows the pod, but is included in the Walker budget.
    mechanism.gun.userData.hullArea = 'walker';
  }
  const sides = [-1, 1].map((side) => sideAssembly(g, walker, side, mat, detail, articulated, burner.disc.material));
  const parts = {
    canopy: frame.canopy,
    nozzle: burner,
    burner,
    frame,
    sides,
    walker: { ...mechanism, legs: sides.flatMap(({ link }) => link ? [link] : []) },
  };
  pose(parts, 1);
  return parts;
}

function placeLink(group, from, to, length = 1) {
  group.position.copy(from);
  const direction = to.clone().sub(from);
  group.scale.z = direction.length() / length;
  group.quaternion.setFromUnitVectors(AXIS, direction.normalize());
}

const FOOT_Y = 0.32;
const vector = (x, y, z) => new THREE.Vector3(x, y, z);

// Normalized fold and stride are sampled directly. The same timestamp can be revisited while
// reversing or interrupting a fold without relying on the groups' previous positions.
export function pose(parts, fold = 1, stride = 0) {
  const p = clamp(fold);
  parts.fold = p;
  if (p > 0 && p < 1) {
    parts.canopy.rotation.x = 0;
    if (parts.gate) parts.gate.rotation.y = 0;
  }
  const body = ease(p, 0.10, 0.91);
  const wings = ease(p, 0.18, 0.91);
  const nose = ease(p, 0.14, 0.86);
  const pitch = Math.sin(Math.PI * ease(p, 0.09, 0.94)) ** 2;
  const airborne = 1.28 * Math.sin(Math.PI * p) ** 2;
  const { frame, sides, walker } = parts;
  frame.pivot.position.set(0, NECK[1] + WALKER_RISE * (1 - body) + airborne, NECK[2]);
  frame.pivot.rotation.x = -0.47 * pitch;
  frame.tail.rotation.x = 0.50 * (1 - body);
  frame.nose.rotation.x = 2.26 * (1 - nose);
  frame.nose.scale.z = lerp(0.33, 1, nose);
  const retract = 0.44 * (1 - nose) + 0.31 * Math.sin(Math.PI * nose);
  for (let i = 1; i < frame.shells.length; i += 1) {
    frame.shells[i].position.set(0, 0.42 * i * retract, -1.59 * i * retract);
  }
  if (walker.centre) {
    walker.centre.position.set(0, 1.63 * (1 - body) + airborne, -0.37 * (1 - body));
    walker.centre.rotation.x = 0.24 * (1 - body) + 0.49 * pitch;
    walker.spine.visible = p < 0.92;
    walker.spine.position.copy(walker.centre.position);
    walker.spine.position.y += 0.48 * body;
    walker.spine.rotation.x = walker.centre.rotation.x;
    walker.spine.scale.y = 1 - 0.74 * body;
    walker.firewall.visible = nose < 0.96;
    walker.gun.position.z = lerp(WALKER_MUZZLE[2] - 1.116, 0.53, nose);
    walker.gun.visible = nose < 0.72;
  }
  for (const [index, assembly] of sides.entries()) {
    const { side, upper, lower, slide, pivot, kink, link } = assembly;
    const lift = ease(p, side < 0 ? 0.38 : 0.06, side < 0 ? 0.96 : 0.62);
    const tuck = Math.sin(Math.PI * lift);
    const phase = stride - Math.floor(stride);
    const swing = clamp(2 * phase - Number(side < 0));
    const reach = WALKER_CYCLE * (smooth(swing) - phase);
    const toeLift = 0.42 * Math.sin(Math.PI * swing) ** 2;
    const [footX, footZ] = WALKER_FEET[index];
    upper.position.set(side * lerp(1.80, BLADE_X, wings), lerp(2.86, BLADE_Y, wings) + airborne, lerp(-1.25, BLADE_JOIN, wings));
    upper.rotation.set(0.34 * (1 - wings), side * 0.12 * (1 - wings), side * -0.04 * (1 - wings));
    upper.scale.z = lerp(0.79, 1, wings);
    pivot.position.set(side * lerp(1.95, WING_HINGE[0], wings), lerp(2.73, WING_HINGE[1], wings) + airborne, lerp(-1.14, WING_HINGE[2], wings));
    pivot.rotation.set(0, side * 0.82 * (1 - wings), side * 0.12 * (1 - wings), 'YXZ');
    kink.rotation.y = side * 0.52 * (1 - wings);
    kink.rotation.z = side * 0.23 * (1 - wings);

    const hip = vector(side * lerp(1.55, 1.48, body), lerp(3.36, 0.96, body) + airborne, lerp(-0.47, -0.24, body));
    const knee = vector(side * lerp(2.13, 1.53, lift), lerp(2.24 + 0.32 * toeLift, 0.74, lift) + airborne,
      lerp(-1.96 + 0.35 * reach, 0.58, lift));
    const ankle = vector(lerp(footX, side * 1.56, lift), lerp(FOOT_Y + toeLift, 0.61, lift) + airborne + 0.62 * tuck,
      lerp(footZ + reach, -1.10, lift));
    const shinTurn = Math.atan2(knee.y - ankle.y, ankle.z - knee.z);
    const bladeFold = ease(p, side < 0 ? 0.37 : 0.16, side < 0 ? 0.89 : 0.76);
    lower.position.set(side * lerp(Math.abs(knee.x) + 0.17, BLADE_X, bladeFold),
      lerp(knee.y - 0.06, BLADE_Y + airborne, bladeFold) + 0.58 * Math.sin(Math.PI * bladeFold),
      lerp(knee.z + 0.13, BLADE_JOIN, bladeFold));
    lower.rotation.set(lerp(shinTurn, 0, bladeFold), side * 0.066 * (1 - bladeFold), side * 0.12 * (1 - bladeFold));
    lower.scale.set(lerp(0.79, 1, bladeFold), lerp(0.46, 1, bladeFold), lerp(knee.distanceTo(ankle) / 3.82, 1, bladeFold));
    slide.position.set(0, 0.24 * (1 - bladeFold), -0.54 * (1 - bladeFold) - 0.82 * tuck);
    if (link) {
      // Stock gear can hide this outer gear group in flight. The pose owns its inner joints.
      for (const group of link.groups ?? [link.root, link.joints]) group.visible = p < 0.995;
      const [thighLen, shinLen] = link.lengths ?? [1, 1];
      placeLink(link.thigh, hip, knee, thighLen);
      placeLink(link.shin, knee, ankle, shinLen);
      link.foot.position.copy(ankle);
      link.foot.rotation.x = -Math.PI * 0.83 * lift - toeLift * 0.30;
    }
  }
}

// The hull as Blender modelled it (blender/*.py writes hull.glb): every node on the pivot pose()
// turns, painted with today's own materials. The parts have the same shape airframe() gives, so
// pose(), canopy(), doors() and burnExterior() move the model's nodes as they moved the code's.
const BYTES = await read(new URL('./hull.glb', import.meta.url));
const THIGH_LEN = 1.95;                             // a thigh is modelled this long along +z from its node
const SHIN_LEN = 2.90;                              // and a shin

function canopyGlass(glass) {
  const tint = new THREE.Color(PAL.canopy);
  const sky = new THREE.Color('#416988');
  const sample = new THREE.Color();
  return (geometry) => {
    if (geometry.attributes.color) return;
    const p = geometry.attributes.position;
    const colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 1) {
      const light = clamp(0.05 + 0.31 * (p.getY(i) + 0.61) + 0.11 * p.getX(i) - 0.043 * p.getZ(i));
      sample.copy(tint).lerp(sky, light).toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    glass.vertexColors = true;
  };
}

export function modelled(g, m, look = {}) {
  const mat = materials(m);
  const glass = look.glass ?? std('#FFFFFF', { rough: 0.20, metal: 0.13, emissive: '#0A1630', ei: 0.13, opacity: 0.61 });
  const exhaust = basic(OFF, { fog: false });
  // The white skin is clean enamel on small sheets (hullglb.js, "Plating"). The blue blades are
  // forged in one piece with ribs of their own: the same enamel, and no sheets.
  const enamel = (plain, more = {}) => ({ plain, plated: { finish: 'painted', sheet: 0.5, ...more } });
  const forged = (plain) => enamel(plain, { layout: false });
  const made = hull(g, BYTES, {
    hull: enamel(mat.hull), panel: enamel(mat.panel), plate: enamel(mat.plate), dark: mat.dark, seam: mat.seam,
    metal: mat.metal, steel: mat.steel, ram_metal: mat.metal, ram_steel: mat.steel, lip: mat.lip, rim: mat.canopyRim, cap: mat.cap,
    recess: mat.recess, slot: mat.slot, cold: mat.cold,
    blade: forged(mat.blade), ridge: forged(mat.ridge), blade_inset: forged(mat.bladeInset), blade_line: mat.bladeLine, blue_edge: forged(mat.blueEdge),
    gold: mat.gold, orange: mat.orange, red: mat.red,
    lamp_green: mat.green, lit_engine: exhaust, glass,
    other: mat.plate,
  });
  const n = made.nodes;
  // The pod is the pivot at the neck; its body is in the ship's own coordinates, as the code's was.
  const pivot = n.pod;
  const body = new THREE.Group();
  body.name = 'arwing-pod';
  for (const child of [...pivot.children]) {
    const local = child.position.clone().add(new THREE.Vector3(...NECK)).toArray();
    child.position.fromArray(local.map((v) => Math.round(v * 1e6) / 1e6));  // the model's pivots to the micron, as plan.js writes them
    body.add(child);
  }
  body.position.set(...NECK).negate();
  pivot.add(body);
  const tint = canopyGlass(glass);
  if (!look.glass) body.traverse((child) => {
    if (child.isMesh && child.material === glass) tint(child.geometry);
  });
  // The engine's throat glows as today's did: the lit disc hangs in the model's open throat, and the
  // outlets on the blades share its burn material.
  const engine = branch(body, 'exhaust');
  engine.position.set(...OUTLET.at);
  const core = new THREE.CylinderGeometry(0.24, 0.24, 0.038, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6);
  const disc = new THREE.Mesh(core, exhaust);
  disc.position.z = 0.245;
  engine.add(disc);
  const flame = glow(engine, BURN, 3.2, 0, 0, -0.59, 0);
  const hot = glow(engine, '#E6F6FF', 1.12, 0, 0, -0.40, 0);
  const burner = { disc, flame, hot };
  const frame = { pivot, body, nose: n.nose, shells: [n.nose, n.nose_2, n.nose_3], tail: n.tail, canopy: n.canopy };
  n.gun.userData.hullArea = 'walker';
  const sides = [-1, 1].map((side) => {
    const s = side > 0 ? 'l' : 'r';
    const into = [side * 1.47, 0.99, -0.29];
    const gear = legs(made, { ['thigh_' + s]: into, ['shin_' + s]: into, ['foot_' + s]: into });
    const groups = Object.values(gear);
    const link = { root: groups[0], groups, thigh: n['thigh_' + s], shin: n['shin_' + s], foot: n['foot_' + s], lengths: [THIGH_LEN, SHIN_LEN] };
    return { side, upper: n['blade_upper_' + s], lower: n['blade_lower_' + s], slide: n['blade_slide_' + s],
      pivot: n['wing_' + s], kink: n['wingtip_' + s], link };
  });
  const parts = {
    canopy: frame.canopy,
    nozzle: burner,
    burner,
    frame,
    sides,
    walker: { centre: n.centre, spine: n.spine, firewall: n.firewall, gun: n.gun, legs: sides.map(({ link }) => link) },
  };
  pose(parts, 1);
  return parts;
}

export function build(g, m) {
  const parts = modelled(g, m);
  doors(0, parts);
  return parts;
}

export function canopy(parts) {
  const fold = parts?.fold ?? 1;
  const ready = fold === 0 || fold === 1;
  if (parts?.canopy) parts.canopy.rotation.x = ready ? canopyTurn() : 0;
  if (parts?.gate) parts.gate.rotation.y = ready ? (Math.PI / 2) * motion.ajar : 0;
}

export function doors(ajar, parts) {
  motion.ajar = clamp(ajar);
  canopy(parts);
}

export function diffusers(parts, drive = {}) {
  if (!parts?.burner || parts.fold === 0) return;
  const phase = drive.phase ?? 'docked';
  const flying = phase === 'lift' || phase === 'land' ? drive.flight ?? 0 : Number(phase !== 'docked');
  burnExterior(parts, flying);
}

export function burnExterior(parts, power) {
  if (!parts?.burner) return;
  const boost = power > 0 ? motion.boost : 0;
  const heat = clamp(Math.max(power, 0.85 * boost));
  const { disc, flame, hot } = parts.burner;
  disc.material.color.copy(burning.copy(OFF).lerp(HOT, heat));
  flame.material.opacity = Math.min(1, heat * (0.65 + 0.45 * boost));
  flame.scale.setScalar(3.2 + 2 * boost);
  hot.material.opacity = heat;
  hot.scale.setScalar(1.12 + 0.62 * boost);
}
