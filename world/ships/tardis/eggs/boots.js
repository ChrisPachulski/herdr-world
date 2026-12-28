// A pair of maroon canvas baseball boots, size 44, by the chaise: white rubber toe caps and foxing,
// a heel worn by a great deal of corridor. They have run so much that they cannot
// quite stop. First click: the laces tie themselves and one toe taps. Second: they walk on the spot, then
// run on it, and squeak. Third: they are off, twice round a ring of 70 cm, and stop dead where they began,
// toe against toe, laces undone, as if nothing had been. A segment of the key passes for one of them.
import { THREE, mat, metals, canvasTex, tiled, cloud, crew, sheet, shade, group, put, clockwork, spring, sounds, hash, clamp, mix, ease, bump, TAU, LOW } from './craft.js';
import { hide } from './segments.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

///////////////
// The last
///////////////

// The foot's outline from heel to toe down either side, x away from the middle: outer, then inner.
function half(points) {
  const all = new THREE.CatmullRomCurve3(points.map(([x, z]) => V(x, 0, z))).getSpacedPoints(160);
  return { getPointAt(u) { const k = Math.min(159, Math.floor(u * 160)); return V(0, 0, 0).lerpVectors(all[k], all[k + 1], u * 160 - k); } };
}
const OUTER = half([[0, -0.15], [0.0125, -0.1478], [0.026, -0.139], [0.035, -0.118], [0.035, -0.075], [0.038, -0.025], [0.046, 0.025], [0.05, 0.065], [0.0465, 0.103], [0.034, 0.133], [0.0175, 0.1465], [0, 0.15]]);
const INNER = half([[0, -0.15], [0.0125, -0.1478], [0.026, -0.139], [0.034, -0.118], [0.031, -0.075], [0.029, -0.025], [0.037, 0.02], [0.046, 0.065], [0.0455, 0.105], [0.035, 0.134], [0.0175, 0.1468], [0, 0.15]]);
// All the way round, a from 0 to 1, drawn in by `inset`.
const RIM = 72;
const round = (() => {
  const ring = Array.from({ length: RIM }, (_, k) => { const a = k / RIM; const p = a < 0.5 ? OUTER.getPointAt(a * 2) : INNER.getPointAt(2 - a * 2); return [a < 0.5 ? p.x : -p.x, p.z]; });
  return ring.map(([x, z], k) => { const [b, c] = [ring[(k + RIM - 1) % RIM], ring[(k + 1) % RIM]]; const [dx, dz] = [c[0] - b[0], c[1] - b[1]]; const l = Math.hypot(dx, dz); return [x, z, dz / l, -dx / l]; });
})();
// The toe turns up a little from the floor, as a worn boot's does.
const rise = (z) => 0.011 * clamp((z - 0.06) / 0.09) ** 2;
// The upper's top edge from the back seam round the collar, down the lacing and out along the toe.
const EDGE = [[0, 0, 0.166, -0.125], [0.05, 0.0165, 0.1655, -0.1212], [0.1, 0.0268, 0.164, -0.1095], [0.2, 0.0338, 0.161, -0.081], [0.34, 0.034, 0.164, -0.034], [0.42, 0.026, 0.168, -0.004], [0.5, 0.021, 0.143, 0.012], [0.6, 0.016, 0.105, 0.033], [0.7, 0.011, 0.077, 0.059], [0.75, 0, 0.066, 0.075], [0.85, 0, 0.058, 0.1], [0.93, 0, 0.051, 0.1235], [1, 0, 0.037, 0.1455]];
function edge(u) {
  let k = 0;
  while (k < EDGE.length - 2 && u > EDGE[k + 1][0]) k += 1;
  const [a, b] = [EDGE[k], EDGE[k + 1]];
  const [p, n] = [EDGE[Math.max(0, k - 1)], EDGE[Math.min(EDGE.length - 1, k + 2)]];
  const w = b[0] - a[0];
  const t = clamp((u - a[0]) / w);
  return [1, 2, 3].map((c) => {
    const [ma, mb] = [((b[c] - p[c]) / (b[0] - p[0])) * w, ((n[c] - a[c]) / (n[0] - a[0])) * w];
    return (2 * t ** 3 - 3 * t * t + 1) * a[c] + (t ** 3 - 2 * t * t + t) * ma + (3 * t * t - 2 * t ** 3) * b[c] + (t ** 3 - t * t) * mb;
  });
}
// A point of the upper: s 1 the outer side, -1 the inner; u from heel to toe; v from sole to top edge.
function skinAt(s, u, v) {
  const b = (s > 0 ? OUTER : INNER).getPointAt(clamp(u));
  const [tx, ty, tz] = edge(u);
  const bx = Math.max(0, b.x - 0.0028);
  const bz = b.z + (u < 0.1 ? 0.0026 * (1 - u * 10) : u > 0.9 ? -0.0026 * (u - 0.9) * 10 : 0);
  const by = 0.02;
  const k = ease(clamp((u - 0.34) / 0.36));                       // 0 the ankle's wall, 1 the arch of the foot
  const a = v * Math.PI / 2;
  const heel = 1 - clamp(u / 0.3);
  const wall = [mix(bx, tx, ease(v)) + 0.0025 * Math.sin(v * Math.PI) * (1 - heel), mix(by, ty, v), mix(bz, tz, ease(v)) - 0.004 * heel * Math.sin(v * TAU) + 0.004 * heel * v * v];
  const arch = [tx + (bx - tx) * Math.max(0, Math.cos(a)) ** (u > 0.78 ? 0.92 : 0.78 + 0.14 * clamp((u - 0.6) / 0.18)), by + (ty - by) * Math.sin(a) ** 0.86, mix(bz, tz, 1 - Math.cos(a))];
  const p = wall.map((w, n) => mix(w, arch[n], k));
  // Creases where the foot bends.
  p[1] -= 0.0016 * Math.max(0, Math.sin((p[2] - 0.045) * 330)) * bump((u - 0.56) / 0.24) * ease(v) * (1 - v * 0.5);
  return V(s * Math.max(0, p[0]), p[1] + rise(p[2]), p[2]);
}
function outward(s, u, v) {
  const e = 0.004;
  const du = skinAt(s, Math.min(1, u + e), v).sub(skinAt(s, Math.max(0, u - e), v));
  const dv = skinAt(s, u, Math.min(1, v + e)).sub(skinAt(s, u, Math.max(0, v - e)));
  const n = dv.cross(du).multiplyScalar(s);
  return n.lengthSq() > 1e-16 ? n.normalize() : V(0, 1, 0);
}
const lifted = (s, u, v, off) => (off ? skinAt(s, u, v).addScaledVector(outward(s, u, v), off) : skinAt(s, u, v));
// A patch of the upper between u0..u1, v0..v1, standing `off` out from it. m mirrors for the other foot.
function patch(m, s, [u0, u1], [v0, v1], off, cols, rows) {
  const flip = m * s > 0;
  const along = (i) => mix(u0, u1, (flip ? 1 - i : i) ** (u0 < 0.01 ? 1.35 : 1));      // closer set round the heel
  const g = sheet(cols, rows, (i, j) => { const p = lifted(s, along(i), mix(v0, v1, j), off); return [p.x * m, p.y, p.z]; }, (i, j) => [along(i), mix(v0, v1, j)]);
  g.computeVertexNormals();
  // Across the seams at heel, toe and instep both sides turn the same way.
  const [n, uv] = [g.attributes.normal, g.attributes.uv];
  for (let k = 0; k < n.count; k += 1) if (uv.getX(k) < 1e-4 || uv.getX(k) > 0.9999 || (uv.getY(k) > 0.999 && uv.getX(k) > 0.75)) { const l = Math.hypot(n.getY(k), n.getZ(k)) || 1; n.setXYZ(k, 0, n.getY(k) / l, n.getZ(k) / l); }
  return g;
}
// A band round the sole: rows of [inset, height], a height given by the place along it if it is a function.
function band(m, rows, from = 0, to = 1, reps = 1) {
  const n = Math.round(RIM * (to - from));
  const g = sheet(n, rows.length - 1, (i, j) => {
    const at = (Math.round(from * RIM + (m > 0 ? 1 - i : i) * n) + RIM) % RIM;
    const [x, z, nx, nz] = round[at];
    const [inset, y] = rows[Math.round(j * (rows.length - 1))];
    if (inset === null) return [-m * x * 0.04, y + rise(z * 0.7), z * 0.7];
    const [px, pz] = [x - nx * inset, z - nz * inset];
    // The heel's outer corner is walked away.
    const gone = y < 0.006 ? 0.005 * clamp((-0.1 - z) / 0.05) * clamp(0.6 + x * 20) : 0;
    return [m * px, y + rise(pz) + gone, pz];
  }, (i, j) => [i * reps, j]);
  g.computeVertexNormals();
  if (to - from > 0.999) { const a = g.attributes.normal; for (let j = 0; j < rows.length; j += 1) { const [p, q] = [j * (n + 1), j * (n + 1) + n]; const v = V(a.getX(p) + a.getX(q), a.getY(p) + a.getY(q), a.getZ(p) + a.getZ(q)).normalize(); a.setXYZ(p, v.x, v.y, v.z); a.setXYZ(q, v.x, v.y, v.z); } }
  return g;
}
const cord = (points, r, steps, sides = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, r, sides, false);

///////////////
// Cloth and rubber
///////////////

let cloth = null;
function stuffsOf() {
  if (cloth) return cloth;
  const weave = tiled(canvasTex(64, 64, (pen, w) => {
    for (let i = 0; i < 16; i += 1) for (let j = 0; j < 16; j += 1) { const q = 150 + ((i + j) % 2) * 70 + 30 * hash(i * 17 + j); pen.fillStyle = 'rgb(' + q + ',' + q + ',' + q + ')'; pen.fillRect(i * w / 16, j * w / 16, w / 16 - 0.7, w / 16 - 0.7); }
  }));
  weave.repeat.set(22, 11);
  // One side of the upper laid flat: heel at the left, toe at the right, the sole along the foot of it.
  const panel = canvasTex(1024, 512, (pen, w, h) => {
    pen.fillStyle = '#561533';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 256; k += 1) { pen.fillStyle = 'rgba(132,65,78,' + (0.03 + 0.05 * hash(k)) + ')'; pen.fillRect(k * 4, 0, 1.4, h); pen.fillRect(0, k * 2, w, 0.8); }
    cloud(pen, w, h, 14, 'rgba(81,27,44,', 0.2, 5);
    // The white underlay shows at the join in the rubber over the toe.
    pen.fillStyle = '#F6F3EF';
    pen.fillRect(w * 0.81, 0, w * 0.19, h);
    // Dirt along the sole and in the creases.
    const g = pen.createLinearGradient(0, h, 0, h * 0.62);
    g.addColorStop(0, 'rgba(52,25,34,0.5)');
    g.addColorStop(1, 'rgba(52,25,34,0)');
    pen.fillStyle = g;
    pen.fillRect(0, h * 0.6, w, h * 0.4);
    const seam = (points, gap = 0) => {
      const line = () => { pen.beginPath(); points.forEach(([x, y], k) => (k ? pen.lineTo(x * w + gap, (1 - y) * h + gap) : pen.moveTo(x * w + gap, (1 - y) * h + gap))); pen.stroke(); };
      pen.setLineDash([]); pen.strokeStyle = 'rgba(84,56,24,0.8)'; pen.lineWidth = 5; line();
      pen.setLineDash([7, 4]); pen.strokeStyle = '#FFFDF6'; pen.lineWidth = 2.4; line();
      pen.setLineDash([]);
    };
    // The strap up the heel, the eyelet stay, the band under the collar, the seam of the vamp.
    seam([[0.055, 0], [0.055, 1]]); seam([[0.068, 0], [0.068, 1]]);
    seam([[0.08, 0.955], [0.36, 0.95], [0.385, 0.9], [0.41, 0.8], [0.68, 0.78], [0.72, 0.9], [0.74, 1]]);
    seam([[0.08, 0.93], [0.35, 0.925], [0.375, 0.87], [0.4, 0.77], [0.69, 0.75], [0.735, 0.88], [0.755, 1]]);
    seam([[0.7, 0.75], [0.66, 0.5], [0.6, 0.25], [0.56, 0]]); seam([[0.712, 0.75], [0.672, 0.5], [0.612, 0.25], [0.572, 0]]);
  });
  const rubber = canvasTex(512, 128, (pen, w, h) => {
    pen.fillStyle = '#FCFAF5';
    pen.fillRect(0, 0, w, h);
    cloud(pen, w, h, 12, 'rgba(112,92,62,', 0.22, 21);
    for (let k = 0; k < 60; k += 1) { pen.strokeStyle = 'rgba(60,46,30,' + 0.5 * hash(k) + ')'; pen.lineWidth = 0.6 + hash(k * 3); const [x, y] = [hash(k * 7) * w, hash(k * 9) * h]; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + 26 * hash(k * 5), y + 5 * hash(k * 2)); pen.stroke(); }
  });
  const ribs = tiled(canvasTex(64, 64, (pen, w, h) => {
    pen.fillStyle = '#EFEADB';
    pen.fillRect(0, 0, w, h);
    for (let j = 0; j < 4; j += 1) for (let i = 0; i < 4; i += 1) { pen.fillStyle = 'rgba(80,62,40,0.5)'; pen.beginPath(); pen.moveTo((i + 0.5) * 16, j * 16 + 1); pen.lineTo(i * 16 + 15, j * 16 + 8); pen.lineTo((i + 0.5) * 16, j * 16 + 15); pen.lineTo(i * 16 + 1, j * 16 + 8); pen.fill(); pen.fillStyle = '#FFFDF4'; pen.beginPath(); pen.moveTo((i + 0.5) * 16, j * 16 + 3); pen.lineTo(i * 16 + 12, j * 16 + 8); pen.lineTo((i + 0.5) * 16, j * 16 + 11); pen.lineTo(i * 16 + 4, j * 16 + 8); pen.fill(); }
  }));
  // The round badge at the ankle: a box in a ring, and the size.
  const badge = canvasTex(256, 256, (pen, w) => {
    pen.fillStyle = '#F4EEDC'; pen.fillRect(0, 0, w, w);
    pen.strokeStyle = '#24508E'; pen.lineWidth = 9; pen.beginPath(); pen.arc(w / 2, w / 2, w * 0.43, 0, TAU); pen.stroke();
    pen.lineWidth = 3; pen.beginPath(); pen.arc(w / 2, w / 2, w * 0.36, 0, TAU); pen.stroke();
    pen.fillStyle = '#24508E'; pen.fillRect(w * 0.4, w * 0.27, w * 0.2, w * 0.36); pen.fillRect(w * 0.375, w * 0.62, w * 0.25, w * 0.035); pen.fillRect(w * 0.47, w * 0.225, w * 0.06, w * 0.05);
    pen.fillStyle = '#F4EEDC';
    for (const x of [0.425, 0.515]) for (const y of [0.31, 0.39, 0.47, 0.55]) pen.fillRect(w * x, w * y, w * 0.06, w * 0.055);
    pen.fillStyle = '#24508E'; pen.font = 'bold ' + w * 0.12 + 'px Georgia'; pen.textAlign = 'center'; pen.fillText('44', w / 2, w * 0.78);
  });
  const canvas = mat('#FFFFFF', { map: panel, rough: 0.92, shine: 0.85 });
  if (!LOW) { canvas.bumpMap = weave; canvas.bumpScale = 0.6; }
  const tongue = mat('#4C102B', { rough: 0.92, side: THREE.DoubleSide, shine: 0.8 });
  if (!LOW) { tongue.bumpMap = weave; tongue.bumpScale = 0.6; }
  cloth = {
    canvas,
    lining: mat('#42202D', { rough: 0.96, side: THREE.BackSide, shine: 0.45 }),
    insole: mat('#7A6A50', { rough: 0.95, shine: 0.4 }),
    tongue,
    rubber: mat('#FFFFFF', { map: rubber, rough: 0.3, shine: 0.88 }),
    ribs: mat('#FFFFFF', { map: ribs, rough: 0.5, shine: 0.85 }),
    lace: mat('#F8F6F4', { rough: 0.85, shine: 0.95 }),
    badge: mat('#FFFFFF', { map: badge, rough: 0.6 }),
  };
  return cloth;
}

///////////////
// Laces
///////////////

// A flat lace whose course can be changed every frame.
function lace(parent, material, steps = 26, sides = 6) {
  const g = sheet(sides, steps, () => [0, 0, 0]);
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
  const mesh = put(parent, g, material);
  mesh.frustumCulled = false;
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 8 }, () => V(0, 0, 0)));
  const [p, d, a, b, n] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  return {
    points: curve.points,
    set() {
      const [place, face] = [g.attributes.position, g.attributes.normal];
      for (let j = 0, k = 0; j <= steps; j += 1) {
        curve.getPoint(j / steps, p);
        curve.getTangent(j / steps, d);
        a.set(-d.z, 0, d.x);
        if (a.lengthSq() < 1e-4) a.set(1, 0, 0);
        a.normalize();
        b.crossVectors(a, d).normalize();
        const end = j > steps - 3 ? 0.55 : 1;                      // the bound tip
        for (let i = 0; i <= sides; i += 1, k += 1) {
          const t = -(i / sides) * TAU;
          n.copy(a).multiplyScalar(Math.cos(t) * 0.0048 * end).addScaledVector(b, Math.sin(t) * 0.0013);
          place.setXYZ(k, p.x + n.x, p.y + n.y, p.z + n.z);
          n.copy(a).multiplyScalar(Math.cos(t) * 0.5).addScaledVector(b, Math.sin(t)).normalize();
          face.setXYZ(k, n.x, n.y, n.z);
        }
      }
      place.needsUpdate = face.needsUpdate = true;
    },
  };
}
// Where a lace runs undone (over the outer side to the floor, or down over the toe) and tied in a bow.
const LOOSE = {
  outer: [[0.026, 0.153, 0.001], [0.035, 0.16, 0.011], [0.043, 0.128, 0.019], [0.05, 0.076, 0.013], [0.055, 0.028, 0.015], [0.059, 0.0025, 0.023], [0.072, 0.0025, 0.051], [0.069, 0.0025, 0.085]],
  inner: [[0.026, 0.153, 0.001], [0.032, 0.161, 0.017], [0.038, 0.137, 0.034], [0.039, 0.111, 0.042], [0.045, 0.082, 0.053], [0.049, 0.064, 0.075], [0.051, 0.05, 0.094], [0.05, 0.032, 0.104]],
};
const BOW = [[0.026, 0.153, 0.001], [0.002, 0.164, 0.024], [0.026, 0.182, 0.04], [0.053, 0.166, 0.05], [0.042, 0.142, 0.05], [0.004, 0.161, 0.03], [0.018, 0.134, 0.052], [0.027, 0.104, 0.066]];

///////////////
// A boot
///////////////

function boot(parent, m, twin = null) {
  const c = stuffsOf();
  const g = group(parent);
  const still = twin ? mirrored(g, twin.still) : made(g, m, c);
  // The badges, inner ankle and outer.
  const marks = crew(g);
  const turn = new THREE.Matrix4();
  for (const s of [1, -1]) {
    const [n, p] = [outward(s, 0.25, 0.63), lifted(s, 0.25, 0.63, 0.0012)];
    n.x *= m; p.x *= m;
    turn.lookAt(n, V(0, 0, 0), V(0, 1, 0)).setPosition(p);
    marks.lay(c.badge, new THREE.CylinderGeometry(0.0175, 0.018, 0.0016, 32).rotateY(Math.PI / 2).rotateX(Math.PI / 2), turn);
  }
  marks.done();
  const knot = put(g, new THREE.SphereGeometry(0.0052, 12, 8), c.lace, [0, 0.162, 0.027], [0, 0, 0], [1.2, 0.85, 0.9]);
  const ends = [1, -1].map((s) => ({ line: lace(g, c.lace), s, loose: s > 0 ? LOOSE.outer : LOOSE.inner }));
  const tie = (k, t = 0) => {
    knot.visible = k > 0.6;
    knot.scale.setScalar(ease(clamp((k - 0.6) / 0.4)) + 0.001);
    for (const { line, s, loose } of ends) {
      line.points.forEach((p, i) => {
        const q = clamp(k * 1.7 - (7 - i) * 0.1);                   // the tip sets off first
        const e = ease(q);
        const wave = bump(q) * (i ? 1 : 0);
        p.set(s * m * (mix(loose[i][0], BOW[i][0], e) + 0.014 * wave * Math.sin(t * 11 + i)), mix(loose[i][1], BOW[i][1], e) + 0.03 * wave * (i / 7), mix(loose[i][2], BOW[i][2], e) + 0.03 * wave);
      });
      line.set();
    }
  };
  tie(0);
  return { g, m, tie, still };
}
// All of a boot that never changes.
function made(g, m, c) {
  const pile = crew(g);
  for (const s of [1, -1]) {
    const wall = patch(m, s, [0, 1], [0, 1], 0, 32, 10);
    pile.put(c.canvas, wall);
    pile.put(c.lining, patch(m, s, [0, 0.76], [0.1, 1], -0.0026, 18, 3));
    // The bound edge of the collar and lacing, the strap up the heel, the toe cap and its rolled lip.
    const top = Array.from({ length: 25 }, (_, k) => { const p = lifted(s, 0.735 * (k / 24) ** 1.35, 1, -0.0004); return V(p.x * m, p.y, p.z); });
    pile.put(c.tongue, cord(top, 0.0015, 34, 4));
    pile.put(c.tongue, patch(m, s, [0, 0.05], [0.1, 1], 0.0011, 2, 11));
    pile.put(c.rubber, patch(m, s, [0.8, 1], [0, 1], 0.0018, 10, 10));
    pile.put(c.rubber, cord(Array.from({ length: 13 }, (_, k) => { const p = lifted(s, 0.8, k / 12, 0.0009); return V(p.x * m, p.y, p.z); }), 0.0015, 11, 5));
  }
  pile.put(c.rubber, band(m, [[null, 0.0006], [0.012, 0.0004], [0.003, 0.0004], [0, 0.003], [-0.0004, 0.018], [0, 0.0332], [0.0014, 0.0354], [0.007, 0.0357]]));
  pile.put(c.insole, band(m, [[0.004, 0.0362], [null, 0.0368]]));
  pile.put(c.ribs, band(m, [[0, 0.0048], [-0.0017, 0.0058], [-0.0019, 0.013], [-0.0017, 0.0225], [0, 0.0235]], 0.36, 0.64, 9));
  // The tongue, a little proud of the collar.
  const spine = new THREE.CatmullRomCurve3([V(0, 0.056, 0.084), V(0, 0.0755, 0.056), V(0, 0.105, 0.029), V(0, 0.143, 0.008), V(0, 0.17, -0.006), V(0, 0.187, -0.006)]);
  const flap = (i, j) => { const p = spine.getPoint(j); const w = (0.017 + 0.011 * j) * (j > 0.9 ? 0.25 + 0.75 * Math.sqrt(1 - ((j - 0.9) / 0.102) ** 2) : 1); const x = i * 2 - 1; return V(x * w, p.y - 0.003 * x * x * (1 - j), p.z - 0.007 * x * x); };
  const tongue = sheet(8, 12, (i, j) => { const p = flap(i, 1 - (1 - j) ** 1.9); return [p.x, p.y, p.z]; }, (i, j) => [i * 0.2, j * 0.8]);
  tongue.computeVertexNormals();
  pile.put(c.tongue, tongue);
  pile.put(c.tongue, cord([...Array.from({ length: 9 }, (_, k) => flap(0, 1 - 0.45 * (1 - k / 8) ** 1.9)), ...Array.from({ length: 7 }, (_, k) => flap((k + 1) / 8, 1)), ...Array.from({ length: 9 }, (_, k) => flap(1, 1 - 0.45 * (k / 8) ** 1.9))], 0.0012, 32, 4));
  // Eyelets, and the lace through them.
  const holes = Array.from({ length: 7 }, (_, k) => { const u = 0.675 - k * 0.039; return [1, -1].map((s) => { const p = lifted(s, u, 0.91, 0.0006); const n = outward(s, u, 0.91); p.x *= m; n.x *= m; return { p, n, side: s * m }; }).sort((a, b) => a.side - b.side); });
  const facing = new THREE.Quaternion();
  const turn = new THREE.Matrix4();
  for (const pair of holes) for (const { p, n } of pair) {
    facing.setFromUnitVectors(V(0, 0, 1), n);
    turn.compose(p, facing, V(1, 1, 1));
    pile.lay(metals.silver(), new THREE.TorusGeometry(0.0035, 0.0011, 5, 12), turn);
  }
  // A broad tape pulled across each pair of eyelets. It gathers to a pinch at
  // either end and turns up the instep with the tongue.
  holes.forEach(([left, right], k) => {
    const slope = 0.8 - 0.05 * k;
    const along = V(0, Math.cos(slope), -Math.sin(slope));
    const up = V(0, Math.sin(slope), Math.cos(slope));
    pile.put(c.lace, sheet(12, 8, (u, v) => {
      const p = left.p.clone().lerp(right.p, u);
      const arch = Math.sin(Math.PI * u) ** 0.55;
      const width = 0.0023 + 0.0028 * Math.min(1, 2 * arch);
      p.addScaledVector(along, width * Math.cos(TAU * v));
      p.addScaledVector(up, (0.005 + 0.0015 * k) * arch - 0.0012 * Math.sin(TAU * v));
      return p.toArray();
    }));
  });
  pile.done();
  return [...g.children];
}
function mirrored(parent, list) {
  return list.map((mesh) => {
    const q = mesh.geometry.clone();
    for (const name of ['position', 'normal']) { const a = q.attributes[name].array; for (let k = 0; k < a.length; k += 3) a[k] = -a[k]; }
    const order = q.index.array;
    for (let k = 0; k < order.length; k += 3) { const keep = order[k]; order[k] = order[k + 1]; order[k + 1] = keep; }
    return put(parent, q, mesh.material);
  });
}

export default {
  id: 'boots', line: 'Size 44. Still warm',
  build() {
    const g = new THREE.Group();
    const all = group(g, [0, 0, 0], [0, -0.48, 0]);
    const run = group(all);
    shade(run, 0.115, 0.155, 0.62);
    const first = boot(run, 1);
    const pair = [first, boot(run, -1, first)];
    const gem = hide(3, all, [0.078, 0.168, -0.055]);
    const play = clockwork();
    const nudge = spring(0, 15, 0.22);
    const state = { count: 0, idle: 6, tap: null, next: false };
    // Standing innocent: heels apart, toe against toe.
    const home = (b, k = 1) => { b.g.position.set(b.m * mix(0.062, 0.066, k), 0, b.m > 0 ? 0.004 * k : 0); b.g.rotation.set(0, -b.m * 0.2 * k, 0); };
    pair.forEach((b) => home(b));
    // A foot in its stride: `q` where in the step, how long the step is, how high.
    const step = (b, q, long, high, settle = 1) => {
      const w = ((q % 1) + 1) % 1;
      const air = w > 0.5 ? (w - 0.5) * 2 : 0;
      const z = w < 0.5 ? mix(0.5, -0.5, w * 2) : mix(-0.5, 0.5, ease(air));
      const tilt = w < 0.5 ? 0.55 * ease(clamp((w - 0.28) / 0.22)) - 0.22 * (1 - ease(clamp(w / 0.12))) : mix(0.55, -0.22, ease(air));
      const rx = tilt * clamp(high / 0.04, 0, 1.25) * settle;
      home(b, 1 - settle);
      b.g.rotation.x = rx;
      b.g.position.z += z * long * settle;
      b.g.position.y = (high * bump(air) + 0.125 * Math.abs(Math.sin(rx))) * settle;
    };
    const foot = (at, hard = 1) => { sounds.thud(at, 0.05 * hard, 125); sounds.air(900, { at, len: 0.05, level: 0.03 * hard, q: 0.8 }); };
    const squeak = (at, f = 1500, len = 0.09) => { sounds.tone(f, { at, to: f * 1.5, len, level: 0.022, wave: 'triangle', attack: 0.01, vib: [62, 90] }); sounds.air(f * 2, { at, to: f * 2.8, len, level: 0.018, q: 7 }); };
    const tap = (b, wait, n, high = 0.3) => { for (let k = 0; k < n; k += 1) { play.go(0.26, (p) => { b.g.rotation.x = -high * bump(p); b.g.position.y = 0.12 * Math.sin(high * bump(p)); }, wait + k * 0.3); foot(wait + k * 0.3 + 0.25, 0.8); } };
    const tieUp = (now) => {
      play.go(1.5, (p) => { pair[0].tie(clamp(p * 1.25), now + p * 1.5); pair[1].tie(clamp(p * 1.25 - 0.25), now + p * 1.5); });
      for (let k = 0; k < 7; k += 1) sounds.air(2400 + 300 * k, { at: 0.1 + k * 0.17, to: 3600, len: 0.12, level: 0.02, q: 2 });
      sounds.click(1.2, 0.03, 1500);
      sounds.click(1.45, 0.035, 1700);
      // Both give a small tug as the bows are pulled.
      play.go(0.3, (p) => { run.scale.y = 1 + 0.035 * bump(p); }, 1.3);
    };
    const find = {
      group: g,
      line: () => ['Size 44. Still warm', 'Laced. They look at the door', 'Warmed up. Mind the way'][state.count % 3],
      click(part, ctx) {
        if (gem.busy || play.busy || gem.click(ctx)) return;
        if (state.tap) { state.next = true; return; }              // the toe comes down first
        const n = state.count % 3;
        const lap = Math.floor(state.count / 3);
        state.count += 1;
        if (n === 0) {
          tieUp(ctx?.t ?? 0);
          tap(pair[lap % 2], 1.75, 2 + (lap % 2));
        } else if (n === 1) {
          // Walking, then running, then both feet together.
          const turns = (p) => 2.2 * p + 6.8 * p * p;
          play.go(3.8, (p) => {
            const settle = Math.min(1, p * 9, (1 - p) * 12);
            const fast = ease(clamp((p - 0.25) / 0.4));
            pair.forEach((b, k) => step(b, turns(p) + k * 0.5, mix(0.05, 0.13, fast), mix(0.03, 0.085, fast), ease(settle)));
            run.rotation.x = 0.1 * fast * settle;
          });
          for (let k = 1; k < 18; k += 1) { const x = (-2.2 + Math.sqrt(2.2 ** 2 + 4 * 6.8 * k * 0.5)) / (2 * 6.8); if (x < 0.96) { foot(x * 3.8, 0.7 + x * 0.5); if (k > 5 && k % 3 === 0) squeak(x * 3.8 + 0.02, 1300 + 60 * k); } }
          play.go(0.4, (p) => { run.position.y = 0.035 * bump(p); run.scale.y = 1 - 0.06 * bump((p - 0.8) * 5); }, 3.85);
          foot(4.22, 1.4);
          squeak(4.24, 1700, 0.12);
        } else {
          // Off: a crouch, twice round a ring 70 cm about, a skid, a look, and home.
          const R = 0.7 / TAU;
          const way = lap % 2 ? -1 : 1;
          play.go(0.45, (p) => { run.position.z = -0.03 * ease(p); run.scale.y = 1 - 0.07 * ease(p); run.rotation.x = -0.05 * ease(p); });
          squeak(0.3, 1100, 0.14);
          play.go(2.7, (p) => {
            const e = p < 0.25 ? p * p * 2.2 : 0.1375 + (p - 0.25) * 1.15;
            const a = clamp(e, 0, 1) * TAU * 2;
            const gone = Math.min(1, p * 8);
            const slow = Math.min(1, (1 - p) * 9);
            run.position.set(way * R * (1 - Math.cos(a)), 0, R * Math.sin(a) - 0.03 * (1 - ease(gone)));
            run.rotation.set(0.1 * gone * slow, way * a, -way * 0.13 * gone * slow, 'YXZ');
            run.scale.y = 1;
            pair.forEach((b, k) => step(b, e * 11 + k * 0.5, 0.15, 0.085, ease(Math.min(gone, slow))));
            // The bows come loose on the second lap.
            const loose = 1 - ease(clamp((p - 0.5) / 0.45));
            pair.forEach((b) => b.tie(loose, p * 2.7));
            if (p === 1) { run.rotation.set(0, 0, 0); run.position.set(0, 0, 0); pair.forEach((b) => home(b)); nudge.push(2.4); }
          }, 0.45);
          for (let k = 1; k < 23; k += 1) { const e = k * 0.5 / 11; const p = e < 0.1375 ? Math.sqrt(e / 2.2) : 0.25 + (e - 0.1375) / 1.15; if (p < 1) foot(0.45 + p * 2.7, 1); }
          for (const at of [1.3, 2.1, 2.7]) squeak(at, 1500 + at * 120);
          squeak(3.05, 2100, 0.26);
          // One toe slides in against the other. Nobody ran.
          play.go(0.5, (p) => { const b = pair[1]; home(b); b.g.position.z = 0.02 * bump(p); b.g.rotation.y = 0.2 - 0.16 * bump(p); }, 3.7);
          squeak(3.95, 900, 0.1);
          play.at(3.3, () => ctx?.say?.('Us? We have been here all along'));
        }
      },
      frame(t, dt, ctx) {
        play.tick(t);
        gem.frame(t, dt, ctx);
        const lean = nudge.tick(Math.min(dt, 0.1));
        if (play.busy) return;
        run.rotation.set(clamp(lean, -0.12, 0.12) * 0.7 + (ctx?.phase === 'launch' ? 0.006 * Math.sin(t * 47) : 0), 0, 0);
        run.position.y = 0.1 * Math.abs(Math.sin(run.rotation.x));
        // Left alone they grow restless; sooner when somebody is being kept waiting.
        state.idle -= Math.min(dt, 0.1);
        if (state.idle <= 0) {
          state.idle = (ctx?.waiting ? 4 : 11) + 5 * hash(Math.floor(t));
          state.tap = { b: pair[hash(t) > 0.5 ? 0 : 1], from: t };
        }
        if (state.tap) {
          const p = clamp((t - state.tap.from) / 0.9);
          const up = 0.13 * Math.abs(Math.sin(p * TAU)) * (p < 1 ? 1 : 0);
          state.tap.b.g.rotation.x = -up;
          state.tap.b.g.position.y = 0.12 * Math.sin(up);
          if (p >= 1) { state.tap = null; if (state.next) { state.next = false; find.click(undefined, ctx); } }
        }
      },
    };
    return find;
  },
};
