// The Lancer's hull, outside: the skin lofted smooth through plan.js's sections, with its radome and
// the burnt metal round the nozzle; the pitot; the spine and the canopy fairing behind the rear
// arch; the canards on the intake cowls; the open D-shaped intakes with their splitter plates and
// diverters; the forward-swept wings with their root strakes and elevons; the one red fin and its
// rudder; the wingtip cannon; the stores under the wings; the panel lines, the markings and the lamps.
//
// The skin leaves the cockpit opening under the glass and the ladder's well in the port flank open:
// boarding.js fills both. Nothing is built inside the canopy's volume, since the hull is drawn from
// the seat (keepHull, hullInView). The ducts behind the intake lips, the gear, the spine's access
// panels and the nozzle's inside are bays.js's; the nozzle's petals are burn.js's.
//
// Static parts are merged by material (kit.js batch); the canards, the elevons, the rudder and the
// two flashing lamps are their own meshes, on hinges, for idle. Coordinates are the hull's: +z the
// nose, +x port.
//
// What this file gives:
//   outside(g, m)                   builds into the hull and returns what idle moves
//   idle(t, own, drive)             every frame aboard: the canards, elevons and rudder, the beacon and the strobe
import { THREE, std, ball, glow, text, fitFont } from '../../../storyboard/rig.js';
import { RADOME, NOSE, TAIL, PITOT, SPINE, SILL, BUBBLE, INTAKE, CANARD, WING, FIN, NOZZLE, CANNON, STORES, LAMPS, WELL, section, halfAt, topAt, bellyAt, opening, wingY } from './plan.js';
import { PAL, STENCIL, CODE, mats, lit, batch, hash, smooth, bodyRing, loftShape, stencil, lettering, hazard, badge } from './kit.js';

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const neg = (a) => [-a[0], -a[1], -a[2]];
const V = (a) => new THREE.Vector3(...a);

///////////////
// Surfaces
///////////////

// Triangles gathered for one surface, each turned to face `out`, so a part is built without minding
// which way round its points run. Slivers with no area are dropped.
function faces() {
  const points = [];
  const [e1, e2, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  function tri(a, b, c, out) {
    e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    e2.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    n.crossVectors(e1, e2);
    if (n.lengthSq() < 1e-12) return;
    if (n.x * out[0] + n.y * out[1] + n.z * out[2] < 0) points.push(...a, ...c, ...b);
    else points.push(...a, ...b, ...c);
  }
  function quad(a, b, c, d, out) {
    tri(a, b, c, out);
    tri(a, c, d, out);
  }
  function geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    g.computeVertexNormals();
    return g;
  }
  return { tri, quad, geometry };
}

// Normals shared by the faces round each point that meet at less than `crease` radians, so a curved
// surface shades smooth and a sharp edge (a trailing edge, a cap) stays sharp.
function smoothed(geometry, crease = 1.0) {
  const p = geometry.attributes.position.array;
  const count = p.length / 9;
  const area = new Float32Array(count * 3);
  const unit = new Float32Array(count * 3);
  const [e1, e2, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let t = 0; t < count; t += 1) {
    const i = t * 9;
    e1.set(p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]);
    e2.set(p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]);
    n.crossVectors(e1, e2);
    area.set([n.x, n.y, n.z], t * 3);
    n.normalize();
    unit.set([n.x, n.y, n.z], t * 3);
  }
  const key = (i) => `${Math.round(p[i] * 2000)},${Math.round(p[i + 1] * 2000)},${Math.round(p[i + 2] * 2000)}`;
  const round = new Map();
  for (let v = 0; v < count * 3; v += 1) {
    const k = key(v * 3);
    if (!round.has(k)) round.set(k, []);
    round.get(k).push(Math.floor(v / 3));
  }
  const limit = Math.cos(crease);
  const normal = new Float32Array(p.length);
  for (let v = 0; v < count * 3; v += 1) {
    const t = Math.floor(v / 3);
    n.set(0, 0, 0);
    for (const s of round.get(key(v * 3))) {
      const dot = unit[t * 3] * unit[s * 3] + unit[t * 3 + 1] * unit[s * 3 + 1] + unit[t * 3 + 2] * unit[s * 3 + 2];
      if (dot >= limit) n.set(n.x + area[s * 3], n.y + area[s * 3 + 1], n.z + area[s * 3 + 2]);
    }
    if (n.lengthSq() < 1e-20) n.set(unit[t * 3], unit[t * 3 + 1], unit[t * 3 + 2]);
    n.normalize();
    normal.set([n.x, n.y, n.z], v * 3);
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  return geometry;
}

// Two geometries of one material as one.
function joined(a, b) {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const [x, y] = [a.attributes[name].array, b.attributes[name].array];
    const both = new Float32Array(x.length + y.length);
    both.set(x);
    both.set(y, x.length);
    g.setAttribute(name, new THREE.BufferAttribute(both, 3));
  }
  return g;
}

// The starboard copy of a port part: x turned over, and every triangle turned round to face out.
function mirrored(geometry) {
  const g = geometry.clone();
  for (const name of ['position', 'normal']) {
    const a = g.attributes[name].array;
    for (let i = 0; i < a.length; i += 9) {
      for (let k = 0; k < 9; k += 3) a[i + k] = -a[i + k];
      for (let k = 0; k < 3; k += 1) [a[i + 3 + k], a[i + 6 + k]] = [a[i + 6 + k], a[i + 3 + k]];
    }
    g.attributes[name].needsUpdate = true;
  }
  return g;
}

// A hinge along the line from a to b: a group at a whose x axis runs along the line, its y axis
// `up` squared to it; its child `flap` turns about x. `into` takes a point of the hull into the
// flap's own coordinates, so a part built in place is hung on it by that.
function hingeOn(parent, a, b, up) {
  const pivot = new THREE.Group();
  const x = V(b).sub(V(a)).normalize();
  const y = V(up).addScaledVector(x, -V(up).dot(x)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  pivot.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  pivot.position.set(...a);
  parent.add(pivot);
  const flap = new THREE.Group();
  pivot.add(flap);
  pivot.updateMatrix();
  return { pivot, flap, into: pivot.matrix.clone().invert() };
}

// A mesh hung on a hinge from geometry built in the hull's coordinates.
function hang(hinge, geometry, material) {
  geometry.applyMatrix4(hinge.into);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  hinge.flap.add(mesh);
  return mesh;
}

// A body of revolution along z: rows of [z, scale] round the middle [cx, cy], `sides` points round a
// superellipse of half-sizes [hx, hy] and exponent n; each end closed (`ends`) with a flat cap.
function lathe(f, rows, [cx, cy], [hx, hy], sides, n = 2, ends = [true, true]) {
  const rings = rows.map(([z, k]) => Array.from({ length: sides }, (_, j) => {
    const t = (j / sides) * Math.PI * 2;
    const [s, c] = [Math.sin(t), Math.cos(t)];
    return [cx + k * hx * Math.sign(s) * Math.abs(s) ** (2 / n), cy + k * hy * Math.sign(c) * Math.abs(c) ** (2 / n), z];
  }));
  for (let i = 0; i + 1 < rings.length; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const [a, b, c, d] = [rings[i][j], rings[i][(j + 1) % sides], rings[i + 1][(j + 1) % sides], rings[i + 1][j]];
      f.quad(a, b, c, d, [(a[0] + b[0] + c[0] + d[0]) / 4 - cx, (a[1] + b[1] + c[1] + d[1]) / 4 - cy, 0]);
    }
  }
  const way = Math.sign(rows[rows.length - 1][0] - rows[0][0]);
  [[0, -way], [rings.length - 1, way]].forEach(([i, dir], e) => {
    if (!ends[e] || rows[i][1] <= 0) return;
    const mid = [cx, cy, rows[i][0]];
    for (let j = 0; j < sides; j += 1) f.tri(mid, rings[i][j], rings[i][(j + 1) % sides], [0, 0, dir]);
  });
}

// A thin ribbon along points of a surface, `w` wide, standing `lift` off it along each point's
// normal: a panel line, a walkway's edge.
function ribbon(f, points, normals, w, lift = 0.003) {
  const at = points.map((p, i) => V(p).addScaledVector(V(normals[i]).normalize(), lift));
  for (let i = 0; i + 1 < at.length; i += 1) {
    const way = at[i + 1].clone().sub(at[i]);
    const n = V(normals[i]).normalize();
    const side = new THREE.Vector3().crossVectors(n, way).normalize().multiplyScalar(w / 2);
    const [a, b] = [at[i].clone().sub(side), at[i].clone().add(side)];
    const [c, d] = [at[i + 1].clone().add(side), at[i + 1].clone().sub(side)];
    f.quad(a.toArray(), b.toArray(), c.toArray(), d.toArray(), n.toArray());
  }
}

// The normal of a surface given as a function of two parameters, at (a, b), turned toward `hint`.
function normalOf(surface, a, b, hint, e = 1e-3) {
  const da = V(surface(a + e, b)).sub(V(surface(a - e, b)));
  const db = V(surface(a, b + e)).sub(V(surface(a, b - e)));
  const n = new THREE.Vector3().crossVectors(da, db).normalize();
  return (n.dot(V(hint)) < 0 ? n.negate() : n).toArray();
}

// The Lancer's own materials beyond kit.js's: the panel lines' ink and the walkway's non-slip, both
// held just in front of the skin they lie on; the stores' white; the cannon's light gunmetal, which
// reads against a dark deck; the flashing lamps' dark lenses.
let paints = null;
function paint() {
  if (paints) return paints;
  const onSkin = (color, rough) => {
    const material = std(color, { rough, metal: 0.05, flat: false });
    material.polygonOffset = true;
    material.polygonOffsetFactor = -1;
    material.polygonOffsetUnits = -1;
    return material;
  };
  paints = {
    line: onSkin(PAL.ink, 0.7),
    walk: onSkin('#666D74', 0.95),
    store: std(PAL.white, { rough: 0.45, metal: 0.05, flat: false }),
    gun: std('#A2A8AE', { rough: 0.35, metal: 0.25, flat: false }),
    redLens: std('#5C1C17', { rough: 0.25, metal: 0.1 }),
    whiteLens: std('#8A9096', { rough: 0.25, metal: 0.1 }),
  };
  return paints;
}

///////////////
// The skin, the radome and the burnt tail
///////////////

const SIDES = 28;
// The rings the body is lofted through, tail to the radome's break: every BODY row and more between,
// closer at the cockpit so the opening's edge follows the glass, and on the well's edges exactly.
const BODY_Z = [TAIL, -8.10, -7.60, -6.90, -6.20, -5.30, -4.40, -3.50, -2.60, -2.00, -1.40, -0.55, 0.30, 0.80, 1.10, 1.30, 1.55, 1.80, WELL.z0, (WELL.z0 + WELL.z1) / 2, WELL.z1, 3.05, 3.35, 3.65, 3.95, 4.25, 4.60, 5.00, 5.45, RADOME];
const CONE = [RADOME, 6.45, 7.00, 7.50, 7.95, 8.35, 8.62, NOSE];
const BURNT = -7.60;                               // where the burnt metal round the nozzle starts

// The ladder's well in the port flank: the faces boarding.js's door and recess stand in for.
const inWell = (x, z, y) => x > 0 && z > WELL.z0 && z < WELL.z1 && y > WELL.y0 && y < WELL.y1 - 0.012;
const cut = (x, z, y) => (opening(x, z) && y > 2.6) || inWell(x, z, y);

function skin(b) {
  const M = mats();
  const rings = (list) => list.map((z) => bodyRing(z, SIDES));
  b.add(smoothed(loftShape(rings(BODY_Z.filter((z) => z >= BURNT)), cut)), M.skin);
  b.add(smoothed(loftShape(rings(BODY_Z.filter((z) => z <= BURNT)))), M.burnt);
  b.add(smoothed(loftShape(rings(CONE))), M.radome);
  // The tail's face round the nozzle: the rounded square closing on the shroud's lip.
  const f = faces();
  const ring = bodyRing(TAIL, SIDES).pts;
  const lip = ([x, y]) => {
    const l = Math.hypot(x, y - NOZZLE.y);
    return [(x / l) * NOZZLE.r0, NOZZLE.y + ((y - NOZZLE.y) / l) * NOZZLE.r0, TAIL];
  };
  ring.forEach((p, j) => {
    const q = ring[(j + 1) % SIDES];
    f.quad([p[0], p[1], TAIL], [q[0], q[1], TAIL], lip(q), lip(p), [0, 0, -1]);
  });
  b.add(f.geometry(), M.burnt);
}

// The pitot on the radome's tip, and the two angle-of-attack vanes on the nose's flanks.
function probes(b) {
  const M = mats();
  const y = section(NOSE).cy;
  b.add(new THREE.CylinderGeometry(0.024, 0.045, 0.33, 8, 1, true), M.metal, 0, y, PITOT.from + 0.165, 0, Math.PI / 2);
  b.tube([0, y, PITOT.from + 0.33], [0, y, PITOT.to - 0.10], PITOT.r, M.metal, 6);
  b.add(new THREE.CylinderGeometry(0.008, PITOT.r, 0.10, 6), M.metal, 0, y, PITOT.to - 0.05, 0, Math.PI / 2);
  b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 6), M.dark, 0, y, PITOT.from + 0.60, 0, Math.PI / 2);
  for (const side of [-1, 1]) {
    const x = side * halfAt(5.45, 2.24);
    b.bar([x, 2.24, 5.45], [x + side * 0.09, 2.25, 5.40], 0.05, 0.012, M.dark);
  }
}

///////////////
// The spine and the canopy fairing
///////////////

// The spine's rows, run on past plan.js's last into the fin's root so it ends inside it.
const RIDGE = [...SPINE, [-5.30, 2.975, 0.14], [-5.70, 2.96, 0.10]];
const RIDGE_Z = [1.10, 0.75, 0.40, -0.50, -1.40, -2.30, -3.20, -3.95, -4.70, -5.30, -5.70];
// Its top and half-width at z, straight between rows.
function ridge(z) {
  for (let i = 0; i + 1 < RIDGE.length; i += 1) {
    const [a, c] = [RIDGE[i], RIDGE[i + 1]];
    if (z <= a[0] && z >= c[0]) {
      const k = (a[0] - z) / (a[0] - c[0]);
      return { top: lerp(a[1], c[1], k), half: lerp(a[2], c[2], k) };
    }
  }
  const end = z > RIDGE[0][0] ? RIDGE[0] : RIDGE[RIDGE.length - 1];
  return { top: end[1], half: end[2] };
}
// Its foot: the sill under the canopy's rear arch, where it meets the glass; a little into the skin aft.
const ridgeFoot = (z, half) => (z >= SPINE[0][0] - 1e-6 ? SILL : (topAt(z, half) ?? SILL) - 0.03);
// Its height at x across it: a superellipse of the canopy's exponent, so it carries the bubble on.
function ridgeY(z, x) {
  const { top, half } = ridge(z);
  const foot = ridgeFoot(z, half);
  return foot + (top - foot) * (1 - Math.min(1, Math.abs(x) / half) ** BUBBLE) ** (1 / BUBBLE);
}

function spine(b) {
  const M = mats();
  const n = 10;
  const across = (z) => {
    const { half } = ridge(z);
    return Array.from({ length: n + 1 }, (_, k) => {
      const x = -half + (2 * half * k) / n;
      return [x, ridgeY(z, x * 0.999), z];
    });
  };
  const f = faces();
  const rows = RIDGE_Z.map(across);
  for (let i = 0; i + 1 < rows.length; i += 1) {
    for (let k = 0; k < n; k += 1) {
      const [a, c] = [rows[i][k], rows[i + 1][k + 1]];
      f.quad(a, rows[i][k + 1], c, rows[i + 1][k], [(a[0] + c[0]) / 2, 1, 0]);
    }
  }
  b.add(smoothed(f.geometry(), 1.2), M.skin);
  // The fairing's face behind the canopy's rear arch, the bulkhead the glass closes on.
  const cap = faces();
  const front = rows[0];
  for (let k = 0; k < n; k += 1) cap.tri([0, SILL, front[k][2]], front[k], front[k + 1], [0, 0, 1]);
  b.add(cap.geometry(), M.plate);
  // The walkway along its top: a non-slip band between two ink edges.
  const from = RIDGE_Z.filter((z) => z <= 0.85 && z >= -4.40);
  const walk = faces();
  const lines = faces();
  const W = 0.13;
  const col = (z, x) => [x, ridgeY(z, x) + 0.004, z];
  for (let i = 0; i + 1 < from.length; i += 1) {
    const [z0, z1] = [from[i], from[i + 1]];
    for (const [x0, x1] of [[-W, 0], [0, W]]) walk.quad(col(z0, x0), col(z0, x1), col(z1, x1), col(z1, x0), [0, 1, 0]);
  }
  for (const x of [-W - 0.012, W + 0.012]) {
    const points = from.map((z) => [x, ridgeY(z, x), z]);
    ribbon(lines, points, points.map(() => [x * 1.5, 1, 0]), 0.022, 0.005);
  }
  b.add(walk.geometry(), paint().walk);
  b.add(lines.geometry(), paint().line);
}

///////////////
// The intakes
///////////////

// The mouth: a D whose flat side is the splitter plate standing off the body, its curve outboard.
const DEE = { cx: INTAKE.x0, cy: (INTAKE.y0 + INTAKE.y1) / 2, rx: INTAKE.x1 - INTAKE.x0, ry: (INTAKE.y1 - INTAKE.y0) / 2, n: 2.6 };
const COWL = 0.06;                                 // the cowl's wall at the lip
const ARCS = 12;                                   // segments round the D
// A point of the D at phi, from -PI / 2 (its foot, on the splitter) through 0 (outboard) to PI / 2
// (its head), grown by `out`.
function dee(phi, out = 0) {
  const [s, c] = [Math.sin(phi), Math.cos(phi)];
  return [DEE.cx + (DEE.rx + out) * Math.abs(c) ** (2 / DEE.n), DEE.cy + (DEE.ry + out) * Math.sign(s) * Math.abs(s) ** (2 / DEE.n)];
}
// How far the cowl has faired into the body at z (0 full, at the lip; 1 merged), and how far its
// edges over and under the diverter have closed onto the body.
const pull = (z) => smooth((INTAKE.lip - 0.6 - z) / (INTAKE.lip - 0.6 - INTAKE.merge));
const shut = (z) => smooth((INTAKE.lip - z) / (INTAKE.lip - INTAKE.diverter));
// A point of the cowl's outer skin at z and phi (port side).
function cowlAt(z, phi) {
  const [x, y] = dee(phi, COWL);
  return [x + (halfAt(z, y) - 0.02 - x) * pull(z), y, z];
}
const COWL_Z = [INTAKE.lip, 1.00, 0.60, 0.15, -0.45, -1.10, -1.75, INTAKE.merge];

// The port intake: its cowl, its lip, the duct's first hand-width inside the mouth, the splitter
// plate and the diverter. Each as its own geometry, for its material.
function intake() {
  const outer = faces();
  const mid = [DEE.cx - 0.3, DEE.cy, 0];
  const line = (z) => {
    const curve = Array.from({ length: ARCS + 1 }, (_, k) => cowlAt(z, Math.PI / 2 - (Math.PI * k) / ARCS));
    const edge = (p) => [lerp(p[0], halfAt(z, p[1]) - 0.02, shut(z)), p[1], z];
    return [edge(curve[0]), ...curve, edge(curve[ARCS])];
  };
  const rows = COWL_Z.map(line);
  for (let i = 0; i + 1 < rows.length; i += 1) {
    for (let k = 0; k + 1 < rows[i].length; k += 1) {
      const a = rows[i][k];
      outer.quad(a, rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k], [a[0] - mid[0], a[1] - mid[1], 0]);
    }
  }
  const lip = faces();
  const duct = faces();
  const ring = (out, z) => Array.from({ length: ARCS + 1 }, (_, k) => [...dee(Math.PI / 2 - (Math.PI * k) / ARCS, out), z]);
  const [deep, mouth, nose, wall] = [ring(0, INTAKE.lip - 0.14), ring(0, INTAKE.lip), ring(COWL / 2, INTAKE.lip + 0.035), ring(COWL, INTAKE.lip)];
  const inside = [DEE.cx + DEE.rx * 0.4, DEE.cy, 0];
  for (let k = 0; k < ARCS; k += 1) {
    duct.quad(deep[k], deep[k + 1], mouth[k + 1], mouth[k], [inside[0] - deep[k][0], inside[1] - deep[k][1], 0]);
    lip.quad(mouth[k], mouth[k + 1], nose[k + 1], nose[k], [0, 0, 1]);
    lip.quad(nose[k], nose[k + 1], wall[k + 1], wall[k], [wall[k][0] - mid[0], wall[k][1] - mid[1], 1]);
  }
  // The splitter plate, its edge ahead of the lip, and the diverter wedge in the gap behind it.
  const plate = faces();
  const [x0, x1] = [DEE.cx - 0.03, DEE.cx];
  const [y0, y1] = [INTAKE.y0 - 0.05, INTAKE.y1 + 0.05];
  const [zf, za] = [INTAKE.lip + 0.14, INTAKE.diverter];
  plate.quad([x1, y0, zf], [x1, y1, zf], [x1, y1, za], [x1, y0, za], [1, 0, 0]);
  plate.quad([x0, y0, zf], [x0, y1, zf], [x0, y1, za], [x0, y0, za], [-1, 0, 0]);
  plate.quad([x0, y0, zf], [x1, y0, zf], [x1, y1, zf], [x0, y1, zf], [0, 0, 1]);
  plate.quad([x0, y1, zf], [x1, y1, zf], [x1, y1, za], [x0, y1, za], [0, 1, 0]);
  plate.quad([x0, y0, zf], [x1, y0, zf], [x1, y0, za], [x0, y0, za], [0, -1, 0]);
  const back = INTAKE.diverter - 0.5;
  const [ya, yb] = [INTAKE.y0 + 0.02, INTAKE.y1 + 0.03];
  plate.quad([x0, yb, INTAKE.diverter], [x0, ya, INTAKE.diverter], [halfAt(back, ya) - 0.01, ya, back], [halfAt(back, yb) - 0.01, yb, back], [-1, 0, 1]);
  return {
    skin: smoothed(outer.geometry(), 1.0),
    lip: smoothed(lip.geometry(), 1.6),
    duct: duct.geometry(),
    plate: plate.geometry(),
  };
}

///////////////
// The flying surfaces
///////////////

// The aerofoil's half-thickness at chord share v, for a thickness of 1: NACA's four-digit section
// with a closed trailing edge (its greatest, at 0.3, is 0.5).
const naca = (v) => 5 * (0.2969 * Math.sqrt(v) - 0.126 * v - 0.3516 * v ** 2 + 0.2843 * v ** 3 - 0.1036 * v ** 4);
// A point of a surface's upper (s 1) or lower (s -1) skin at span share u and chord share v.
function foil(f, u, v, s) {
  const p = f.at(u, v);
  const h = s * f.thick(u) * naca(clamp(v));
  return [p[0] + f.up[0] * h, p[1] + f.up[1] * h, p[2] + f.up[2] * h];
}
const zero = () => 0;
const one = () => 1;

// One panel of a surface: its upper and lower skins over span shares u0 to u1 and chord shares lo(u)
// to hi(u), `n` cells along the chord (closer at the leading edge), into `skin`; the faces that close
// it into `edge`: 'aft' along hi, 'fore' along lo, 'in' at u0 and 'out' at u1.
function panel(f, skin, edge, u0, u1, lo, hi, n, close = []) {
  const row = (u) => {
    const [a, c] = [lo(u), hi(u)];
    return Array.from({ length: n + 1 }, (_, i) => (a === 0 ? c * (1 - Math.cos((Math.PI / 2) * (i / n))) : a + ((c - a) * i) / n));
  };
  const [r0, r1] = [row(u0), row(u1)];
  const P = (u, v, s) => foil(f, u, v, s);
  for (let i = 0; i < n; i += 1) {
    for (const s of [1, -1]) skin.quad(P(u0, r0[i], s), P(u1, r1[i], s), P(u1, r1[i + 1], s), P(u0, r0[i + 1], s), s > 0 ? f.up : neg(f.up));
  }
  const chord = sub(f.at(u0, 1), f.at(u0, 0));
  const span = sub(f.at(u1, 0), f.at(u0, 0));
  if (close.includes('aft')) edge.quad(P(u0, r0[n], 1), P(u1, r1[n], 1), P(u1, r1[n], -1), P(u0, r0[n], -1), chord);
  if (close.includes('fore')) edge.quad(P(u0, r0[0], 1), P(u1, r1[0], 1), P(u1, r1[0], -1), P(u0, r0[0], -1), neg(chord));
  for (const [end, u, r, dir] of [['in', u0, r0, neg(span)], ['out', u1, r1, span]]) {
    if (!close.includes(end)) continue;
    for (let i = 0; i < n; i += 1) edge.quad(P(u, r[i], 1), P(u, r[i + 1], 1), P(u, r[i + 1], -1), P(u, r[i], -1), dir);
  }
}

// A surface's skins and closing faces as one geometry: the skins smooth round the leading edge,
// the closing faces flat.
const surface = (skin, edge) => joined(smoothed(skin.geometry(), 2.0), edge.geometry());

// The wing, port side: forward-swept, drooping by its anhedral, its root a little inside the body.
const WINGF = {
  at(u, v) {
    const x = WING.root + (WING.tip - WING.root) * u;
    const [le, te] = [lerp(WING.rootLE, WING.tipLE, u), lerp(WING.rootTE, WING.tipTE, u)];
    return [x, wingY(x), le + (te - le) * v];
  },
  up: [Math.sin(WING.anhedral), Math.cos(WING.anhedral), 0],
  thick: (u) => lerp(WING.thick[0], WING.thick[1], u),
};
const WING_IN = -0.08 / (WING.tip - WING.root);
const spanOf = (x) => (Math.abs(x) - WING.root) / (WING.tip - WING.root);
const chordOf = (u, z) => (lerp(WING.rootLE, WING.tipLE, u) - z) / (lerp(WING.rootLE, WING.tipLE, u) - lerp(WING.rootTE, WING.tipTE, u));
// The elevons' hinge line, as a chord share at u: WING.chord ahead of the trailing edge.
const hingeShare = (u) => 1 - WING.chord / (lerp(WING.rootLE, WING.tipLE, u) - lerp(WING.rootTE, WING.tipTE, u));

// The fin: on the spine and the tail, its root a little into them; thickness stands along x.
const FINF = {
  at(u, v) {
    const root = [lerp(FIN.rootLE[0], FIN.rootTE[0], v), lerp(FIN.rootLE[1], FIN.rootTE[1], v)];
    const tip = [lerp(FIN.tipLE[0], FIN.tipTE[0], v), lerp(FIN.tipLE[1], FIN.tipTE[1], v)];
    return [0, lerp(root[1], tip[1], u), lerp(root[0], tip[0], u)];
  },
  up: [1, 0, 0],
  thick: (u) => lerp(FIN.thick[0], FIN.thick[1], u),
};
const FIN_IN = -0.03;
const RUDDER = [0.10, 0.90];                       // the rudder's span, as shares of the fin's height
const rudderShare = () => 1 - FIN.rudder;

// The canard, port side: on the cowl's top, a little dihedral, its root a little into the cowl.
const CANF = {
  at(u, v) {
    const x = CANARD.root + (CANARD.tip - CANARD.root) * u;
    const [le, te] = [lerp(CANARD.rootLE, CANARD.tipLE, u), lerp(CANARD.rootTE, CANARD.tipTE, u)];
    return [x, CANARD.y + (x - CANARD.root) * Math.tan(CANARD.dihedral), le + (te - le) * v];
  },
  up: [-Math.sin(CANARD.dihedral), Math.cos(CANARD.dihedral), 0],
  thick: (u) => lerp(CANARD.thick[0], CANARD.thick[1], u),
};
const CANARD_IN = -0.05 / (CANARD.tip - CANARD.root);

// The wing's fixed part, its root strake, and its two elevons, port side.
function wing() {
  const skin = faces();
  const edge = faces();
  const [[a0, a1], [b0, b1]] = WING.elevons;
  const spans = [[WING_IN, a0, false], [a0, a1, true], [a1, b0, false], [b0, b1, true], [b1, 1, false]];
  spans.forEach(([u0, u1, moves], i) => {
    if (moves) {
      panel(WINGF, skin, edge, u0, u1, zero, hingeShare, 7, ['aft']);
      return;
    }
    panel(WINGF, skin, edge, u0, u1, zero, hingeShare, 7);
    const ends = [spans[i - 1]?.[2] ? 'in' : '', spans[i + 1]?.[2] ? 'out' : ''];
    panel(WINGF, skin, edge, u0, u1, hingeShare, one, 1, ends);
  });
  // The strake: a thin blade from the cowl's flank to the wing's leading edge, rooted in the cowl.
  const [apex, meet] = WING.strake;
  const inner = [1.02, -1.55];
  const at = ([x, z], lift = 0) => [x, wingY(x) + lift, z];
  skin.tri(at(apex), at(meet), at(inner, 0.035), [0, 1, 0]);
  skin.tri(at(apex), at(meet), at(inner, -0.035), [0, -1, 0]);
  const elevons = WING.elevons.map(([u0, u1]) => {
    const s = faces();
    const e = faces();
    panel(WINGF, s, e, u0, u1, hingeShare, one, 2, ['fore', 'in', 'out']);
    return { geometry: surface(s, e), hinge: [WINGF.at(u0, hingeShare(u0)), WINGF.at(u1, hingeShare(u1))] };
  });
  return { geometry: surface(skin, edge), elevons };
}

// The fin's fixed part, its tip, and the rudder.
function fin() {
  const skin = faces();
  const edge = faces();
  const [r0, r1] = RUDDER;
  panel(FINF, skin, edge, FIN_IN, r0, zero, rudderShare, 7);
  panel(FINF, skin, edge, FIN_IN, r0, rudderShare, one, 1, ['out']);
  panel(FINF, skin, edge, r0, r1, zero, rudderShare, 7, ['aft']);
  panel(FINF, skin, edge, r1, 1, zero, rudderShare, 7, ['out']);
  panel(FINF, skin, edge, r1, 1, rudderShare, one, 1, ['in', 'out']);
  const s = faces();
  const e = faces();
  panel(FINF, s, e, r0, r1, rudderShare, one, 2, ['fore', 'in', 'out']);
  return { geometry: surface(skin, edge), rudder: surface(s, e), hinge: [FINF.at(r0, rudderShare()), FINF.at(r1, rudderShare())] };
}

// The canard, port side, and the line it turns on: square to the body at a quarter of its root chord.
function canard() {
  const skin = faces();
  const edge = faces();
  panel(CANF, skin, edge, CANARD_IN, 1, zero, one, 6, ['out']);
  const z = CANARD.rootLE - CANARD.pivot * (CANARD.rootLE - CANARD.rootTE);
  return { geometry: surface(skin, edge), hinge: [[CANARD.root, CANARD.y, z], [CANARD.tip, CANF.at(1, 0)[1], z]] };
}

///////////////
// The cannon and the stores
///////////////

// The pod's rows, [z, scale], tail to nose: a rounded square, closing to the barrel's collar.
const POD = [[CANNON.pod[0], 0.35], [CANNON.pod[0] + 0.10, 0.80], [CANNON.pod[0] + 0.28, 1], [CANNON.pod[1] - 0.28, 1], [CANNON.pod[1] - 0.08, 0.82], [CANNON.pod[1], 0.60]];

// The cannon at one wing tip (side 1 port, -1 starboard): the red pod, the collar, the barrel, the
// muzzle brake with its ports and the bore.
function cannon(b, side) {
  const M = mats();
  const [x, y] = [side * CANNON.x, CANNON.y];
  const [z0, z1] = CANNON.barrel;
  const pod = faces();
  lathe(pod, POD, [x, y], [CANNON.half, CANNON.half], 10, 3);
  b.add(smoothed(pod.geometry(), 0.9), M.accent);
  b.add(new THREE.CylinderGeometry(CANNON.r * 1.45, CANNON.r * 1.6, 0.24, 8, 1, true), M.dark, x, y, z0 + 0.10, 0, Math.PI / 2);
  b.tube([x, y, z0 + 0.20], [x, y, z1 - CANNON.brake], CANNON.r, paint().gun, 8);
  b.add(new THREE.CylinderGeometry(CANNON.r * 1.45, CANNON.r * 1.45, CANNON.brake, 8), paint().gun, x, y, z1 - CANNON.brake / 2, 0, Math.PI / 2);
  for (const dz of [0.08, 0.17]) b.add(new THREE.BoxGeometry(CANNON.r * 3.1, CANNON.r * 0.9, 0.05), M.dark, x, y, z1 - CANNON.brake + dz);
  b.add(new THREE.CircleGeometry(CANNON.r * 0.8, 8), M.dark, x, y, z1 + 0.002);
}

// The store under one wing: a slim round with a dark seeker, cruciform fins aft and small wings
// amidships, on its rail and a pylon up into the wing.
function store(b, side) {
  const M = mats();
  const P = paint();
  const [x, y, z] = [side * STORES.x, STORES.y, STORES.z];
  const [front, back] = [z + STORES.long / 2, z - STORES.long / 2];
  const nose = faces();
  lathe(nose, [[front, 0], [front - 0.08, 0.45], [front - 0.22, 0.8], [front - 0.40, 1]], [x, y], [STORES.r, STORES.r], 8, 2, [false, false]);
  b.add(smoothed(nose.geometry(), 1.2), M.dark);
  const body = faces();
  lathe(body, [[front - 0.40, 1], [back + 0.08, 1], [back, 0.8]], [x, y], [STORES.r, STORES.r], 8, 2, [false, true]);
  b.add(smoothed(body.geometry(), 1.2), P.store);
  for (const turn of [Math.PI / 4, -Math.PI / 4]) {
    b.add(new THREE.BoxGeometry(0.46, 0.012, 0.26), P.store, x, y, back + 0.17, 0, 0, turn);
    b.add(new THREE.BoxGeometry(0.32, 0.010, 0.20), P.store, x, y, z + 0.30, 0, 0, turn);
  }
  const u = spanOf(x);
  const under = foil(WINGF, u, chordOf(u, z + 0.10), -1)[1];
  const rail = y + STORES.r + 0.02;
  b.add(new THREE.BoxGeometry(0.08, 0.035, 2.0), M.dark, x, rail, z);
  b.add(new THREE.BoxGeometry(0.065, under + 0.06 - rail, 1.35), M.skin, x, (rail + under + 0.06) / 2, z + 0.10);
}

///////////////
// Panel lines
///////////////

// The station rings drawn as inset lines: the radome's break, the nose bay's aft edge, the wing
// root's front and the engine bay's two joints.
const RINGS = [RADOME, 4.70, -1.40, -4.40, -6.20];

function seams(f) {
  for (const z of RINGS) {
    const s = section(z);
    const pts = bodyRing(z, SIDES).pts;
    const points = [...pts, pts[0]];
    const normals = points.map(([x, y]) => [x / s.a ** 2, (y - s.cy) / (y >= s.cy ? s.up : s.down) ** 2, 0]);
    const lift = ([x, y], k) => {
      const n = V(normals[k]).normalize();
      return [x + n.x * 0.003, y + n.y * 0.003];
    };
    for (let i = 0; i + 1 < points.length; i += 1) {
      if (opening(points[i][0], z) && points[i][1] > 2.6) continue;
      const [pa, pc] = [lift(points[i], i), lift(points[i + 1], i + 1)];
      f.quad([pa[0], pa[1], z - 0.008], [pc[0], pc[1], z - 0.008], [pc[0], pc[1], z + 0.008], [pa[0], pa[1], z + 0.008], normals[i]);
    }
  }
  // The nose bay's doors on each flank, and the long seam along the forward flank under the sill.
  for (const side of [-1, 1]) {
    const flank = (z, y) => [side * halfAt(z, y), y, z];
    const out = (z, y) => normalOf(flank, z, y, [side, 0, 0]);
    const trace = (list) => ribbon(f, list.map(([z, y]) => flank(z, y)), list.map(([z, y]) => out(z, y)), 0.012);
    trace([[4.75, 1.88], [5.15, 1.88], [5.55, 1.86], [5.55, 2.10], [5.55, 2.32], [5.15, 2.34], [4.75, 2.36], [4.75, 2.12], [4.75, 1.88]]);
    trace([[4.60, 1.66], [4.00, 1.64], [3.40, 1.62], [2.90, 1.61]]);
  }
}

///////////////
// Markings
///////////////

// A stencil laid on the skin: its middle at `at`, facing along `normal`, its width along `along`, a
// little off the surface; lit as the skin is, so it reads as paint in shade and in light.
function lay(parent, w, h, draw, at, normal, along, lift = 0.012) {
  const mesh = stencil(parent, w, h, draw);
  const z = V(normal).normalize();
  const x = V(along).addScaledVector(z, -V(along).dot(z)).normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  mesh.position.copy(V(at)).addScaledVector(z, lift);
  const painted = new THREE.MeshStandardMaterial({ map: mesh.material.map, transparent: true, roughness: 0.6, metalness: 0.05, depthWrite: false });
  painted.polygonOffset = true;
  painted.polygonOffsetFactor = -2;
  painted.polygonOffsetUnits = -2;
  mesh.material.dispose();
  mesh.material = painted;
  return mesh;
}

// The rescue panel under the port sill: an orange arrow outline toward the canopy's release, the
// word in it, and the small print under it.
function rescue(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const m = h * 0.08;
  pen.strokeStyle = PAL.rescue;
  pen.lineWidth = h * 0.05;
  pen.beginPath();
  pen.moveTo(m, m);
  pen.lineTo(w * 0.80, m);
  pen.lineTo(w - m, h * 0.36);
  pen.lineTo(w * 0.80, h * 0.64);
  pen.lineTo(m, h * 0.64);
  pen.closePath();
  pen.stroke();
  const big = fitFont(pen, 'RESCUE', w * 0.62, Math.round(h * 0.40), STENCIL, 700, 2);
  text(pen, 'RESCUE', w * 0.42, h * 0.37, { font: big, color: PAL.rescue, align: 'center', base: 'middle', track: '2px' });
  const small = fitFont(pen, 'CANOPY JETTISON HANDLE BEHIND PANEL', w * 0.92, Math.round(h * 0.16), STENCIL, 600, 1);
  text(pen, 'CANOPY JETTISON HANDLE BEHIND PANEL', w / 2, h * 0.84, { font: small, color: PAL.rescue, align: 'center', base: 'middle', track: '1px' });
}

// The red inverted triangle that warns of the ejection seat, with its words over it.
function warning(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const words = fitFont(pen, 'EJECTION SEAT', w * 0.94, Math.round(h * 0.14), STENCIL, 700, 1);
  text(pen, 'EJECTION SEAT', w / 2, h * 0.11, { font: words, color: PAL.accent, align: 'center', base: 'middle', track: '1px' });
  const tri = (inset, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.moveTo(w * 0.12 + inset, h * 0.26 + inset * 0.6);
    pen.lineTo(w * 0.88 - inset, h * 0.26 + inset * 0.6);
    pen.lineTo(w / 2, h * 0.96 - inset * 1.2);
    pen.closePath();
    pen.fill();
  };
  tri(0, PAL.accent);
  tri(w * 0.07, PAL.white);
  tri(w * 0.11, PAL.accent);
}

// The hazard band behind each intake lip, with DANGER over it.
function chevrons(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  hazard(pen, 0, h * 0.24, w, h * 0.76, 5);
  const words = fitFont(pen, 'DANGER', w * 0.94, Math.round(h * 0.16), STENCIL, 700, 1);
  text(pen, 'DANGER', w / 2, h * 0.12, { font: words, color: PAL.accent, align: 'center', base: 'middle', track: '1px' });
}

// The lance badge on a white disc, for the red fin.
function finBadge(pen, w, h) {
  badge(pen, w, h);
  pen.globalCompositeOperation = 'destination-over';
  pen.fillStyle = PAL.white;
  pen.beginPath();
  pen.arc(w / 2, h / 2, Math.min(w, h) * 0.49, 0, Math.PI * 2);
  pen.fill();
  pen.globalCompositeOperation = 'source-over';
}

// Soot streaking forward from the nozzle along the flank: darkest at the tail (the right of the
// panel), fading forward and toward its top and bottom edges.
function soot(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const along = pen.createLinearGradient(0, 0, w, 0);
  along.addColorStop(0, 'rgba(42,39,38,0)');
  along.addColorStop(0.55, 'rgba(42,39,38,0.35)');
  along.addColorStop(1, 'rgba(42,39,38,0.75)');
  pen.fillStyle = along;
  pen.fillRect(0, h * 0.12, w, h * 0.76);
  for (let i = 0; i < 26; i += 1) {
    const y = h * (0.15 + 0.7 * hash(i + 11));
    const from = w * (0.25 + 0.5 * hash(i + 41));
    pen.fillStyle = `rgba(30,28,27,${(0.18 + 0.3 * hash(i + 71)).toFixed(2)})`;
    pen.fillRect(from, y, w - from, Math.max(1, h * 0.015 * (1 + hash(i + 97))));
  }
  const edge = pen.createLinearGradient(0, 0, 0, h);
  edge.addColorStop(0, 'rgba(0,0,0,1)');
  edge.addColorStop(0.22, 'rgba(0,0,0,0)');
  edge.addColorStop(0.78, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,1)');
  pen.globalCompositeOperation = 'destination-out';
  pen.fillStyle = edge;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}

function markings(g) {
  for (const side of [-1, 1]) {
    const flank = (z, y) => [side * halfAt(z, y), y, z];
    const onFlank = (z, y) => [flank(z, y), normalOf(flank, z, y, [side, 0, 0])];
    const aft = [0, 0, -side];
    // LN-03 on the intake flank, the hazard band behind the lip.
    const cowl = (z, phi) => {
      const p = cowlAt(z, phi);
      return [side * p[0], p[1], p[2]];
    };
    const onCowl = (z) => [cowl(z, 0), normalOf(cowl, z, 0, [side, 0, 0])];
    lay(g, 0.74, 0.26, lettering([CODE]), ...onCowl(0.62), aft);
    lay(g, 0.20, 0.40, chevrons, ...onCowl(INTAKE.lip - 0.11), aft);
    // NO STEP on the wing root, readable from behind the wing.
    const u = spanOf(1.85);
    const top = (a, c) => {
      const p = foil(WINGF, a, c, 1);
      return [side * p[0], p[1], p[2]];
    };
    lay(g, 0.46, 0.11, lettering(['NO STEP']), top(u, 0.45), normalOf(top, u, 0.45, [0, 1, 0]), [-1, 0, 0], 0.008);
    // Soot streaking forward from the nozzle; it reads the same either way up, so it runs aft on both sides.
    lay(g, 1.5, 0.82, soot, ...onFlank(TAIL + 0.78, NOZZLE.y), [0, 0, -1], 0.014);
    // The badge on the fin.
    const fside = (a, c) => foil(FINF, a, c, side);
    lay(g, 0.62, 0.62, finBadge, fside(0.55, 0.42), normalOf(fside, 0.55, 0.42, [side, 0, 0]), aft, 0.006);
    if (side < 0) continue;
    // Under the port sill: the rescue panel ahead of the ladder's door, the seat warning behind it.
    lay(g, 0.80, 0.30, rescue, ...onFlank(3.30, 2.36), aft);
    lay(g, 0.26, 0.30, warning, ...onFlank(1.72, 2.46), aft);
  }
}

///////////////
// Lamps
///////////////

// The nav lamps on the cannon pods (red on the port, +x), the white tail lamp, and the beacon on
// the spine and the strobe under the belly, which flash. All glow; none is a light.
function lamps(g, b) {
  const M = mats();
  const P = paint();
  const nav = (at, color, size) => {
    ball(g, 0.045, lit(color), ...at, 6, 4, false);
    glow(g, color, size, ...at, 0.85);
  };
  nav(LAMPS.port, PAL.red, 0.6);
  nav(LAMPS.starboard, PAL.green, 0.6);
  nav(LAMPS.tail, '#FFF6E8', 0.45);
  b.bar([0, LAMPS.tail[1], LAMPS.tail[2] + 0.17], [0, LAMPS.tail[1], LAMPS.tail[2] + 0.03], 0.035, 0.05, M.dark);
  const flasher = (at, color, lens, way) => {
    b.add(new THREE.CylinderGeometry(0.055, 0.065, 0.035, 8), M.dark, at[0], at[1] + way * 0.0175, at[2]);
    const bulb = ball(g, 0.04, lens, at[0], at[1] + way * 0.05, at[2], 6, 4, false);
    const halo = glow(g, color, 0.9, at[0], at[1] + way * 0.05, at[2], 0.95);
    halo.visible = false;
    return { bulb, halo, on: lit(color), off: lens };
  };
  const beacon = flasher([LAMPS.beacon[0], Math.max(LAMPS.beacon[1], ridgeY(LAMPS.beacon[2], 0)), LAMPS.beacon[2]], PAL.red, P.redLens, 1);
  const strobe = flasher([LAMPS.belly[0], Math.min(LAMPS.belly[1], bellyAt(LAMPS.belly[2], 0)), LAMPS.belly[2]], '#F4F8FF', P.whiteLens, -1);
  return { beacon, strobe };
}

///////////////
// The hull
///////////////

// How the moving surfaces stand on the berth: the canards' leading edges a little down, the
// elevons drooped, as they rest with no pressure in the hydraulics.
const PARK = { canard: -0.06, elevon: 0.05 };

export function outside(g) {
  const M = mats();
  const b = batch();
  skin(b);
  probes(b);
  spine(b);
  const cowl = intake();
  const port = wing();
  const tail = fin();
  const fore = canard();
  for (const side of [1, -1]) {
    const put = side > 0 ? (geometry) => geometry.clone() : mirrored;
    b.add(put(cowl.skin), M.skin);
    b.add(put(cowl.lip), M.plate);
    b.add(put(cowl.duct), M.duct);
    b.add(put(cowl.plate), M.plate);
    b.add(put(port.geometry), M.skin);
    cannon(b, side);
    store(b, side);
  }
  b.add(tail.geometry, M.accent);
  const lines = faces();
  seams(lines);
  b.add(lines.geometry(), paint().line);
  // The fin tip's fairing.
  b.add(new THREE.CylinderGeometry(0.022, 0.055, 1.45, 8), M.plate, 0, FIN.tipLE[1] + 0.03, (FIN.tipLE[0] + FIN.tipTE[0]) / 2, 0, Math.PI / 2);
  const flash = lamps(g, b);
  b.done(g, true);
  markings(g);

  // The moving surfaces, each on its hinge.
  const canards = [];
  const elevons = [];
  for (const side of [1, -1]) {
    const flip = (p) => [side * p[0], p[1], p[2]];
    const shape = (geometry) => (side > 0 ? geometry.clone() : mirrored(geometry));
    const c = hingeOn(g, flip(fore.hinge[0]), flip(fore.hinge[1]), [0, 1, 0]);
    hang(c, shape(fore.geometry), M.plate);
    c.flap.userData.up = side;
    // NO STEP on the canard, readable from behind it, carried on its hinge.
    const top = (a, v) => flip(foil(CANF, a, v, 1));
    const mark = lay(c.flap, 0.36, 0.085, lettering(['NO STEP']), top(0.48, 0.45), normalOf(top, 0.48, 0.45, [0, 1, 0]), [-1, 0, 0], 0.006);
    mark.position.applyMatrix4(c.into);
    mark.quaternion.premultiply(new THREE.Quaternion().setFromRotationMatrix(c.into));
    canards.push(c.flap);
    for (const elevon of port.elevons) {
      const e = hingeOn(g, flip(elevon.hinge[0]), flip(elevon.hinge[1]), [0, 1, 0]);
      hang(e, shape(elevon.geometry), M.plate);
      e.flap.userData.down = side;
      elevons.push(e.flap);
    }
  }
  const r = hingeOn(g, tail.hinge[0], tail.hinge[1], [1, 0, 0]);
  hang(r, tail.rudder, M.accent);
  const own = { canards, elevons, rudder: r.flap, ...flash };
  idle(0, own, { phase: 'docked', t: 0 });
  return own;
}

///////////////
// Moving
///////////////

// Every frame aboard: on the berth the canards and elevons stand parked; as the Lancer lifts they
// come alive and hold a gentle trim, the rudder with them. The beacon flashes once a second and the
// strobe twice every 1.6 seconds, all the while the owner is aboard.
export function idle(t, own, drive = {}) {
  if (!own?.canards) return;
  const phase = drive.phase ?? 'docked';
  const now = drive.t ?? t;
  const live = phase === 'docked' ? 0 : phase === 'lift' || phase === 'land' ? clamp(drive.flight ?? 0) : 1;
  const trim = 0.04 * Math.sin(now * 0.9) + 0.015 * Math.sin(now * 2.3 + 1);
  for (const flap of own.canards) flap.rotation.x = flap.userData.up * lerp(PARK.canard, 1.5 * trim, live);
  for (const flap of own.elevons) flap.rotation.x = flap.userData.down * lerp(PARK.elevon, -trim, live);
  own.rudder.rotation.x = live * 0.03 * Math.sin(now * 0.6);
  const beat = (period, starts, long) => {
    const k = ((now % period) + period) % period;
    return starts.some((start) => k >= start && k < start + long);
  };
  const show = (lamp, on) => {
    lamp.bulb.material = on ? lamp.on : lamp.off;
    lamp.halo.visible = on;
  };
  show(own.beacon, now > 0 && beat(1.0, [0], 0.14));
  show(own.strobe, now > 0 && beat(1.6, [0.3, 0.45], 0.05));
}
