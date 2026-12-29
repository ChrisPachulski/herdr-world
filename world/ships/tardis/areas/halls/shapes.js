// What the corridors are cast from: a few dozen pieces, each made once and set by the hundred as
// copies (corridors.js). A piece for a wall, the ceiling or the floor is drawn on its own face, x along
// the corridor, y up the wall (or across the ceiling and the floor), z out of the face toward the
// feet, for a stretch between two frames of the usual length; what stands beyond its 'core' slides
// out or in to fit a longer or shorter one (light.js 'fit'), so no roundel is ever drawn out of round.
// Every point carries its metal's colour and the light its own piece's roundels throw on it ('ink'), and
// how metallic, how polished and how open to the light it is and whether it is glass ('trait').
import { THREE } from '../../../../../storyboard/rig.js';
import { numbers, once, solid } from '../../once.js';
import { blotch } from '../../coral-skin.js';

const TAU = Math.PI * 2;
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
// Coral wears the ship's one skin (coral-skin.js): its blotches at the point 'p', over the lighter or the browner ground.
const coralAt = (m, p) => ({ ...m, ink: blotch({ x: p[0], y: p[1], z: p[2] }).multiplyScalar(m === M.root ? 1.35 : 1.9).toArray() });
const look = (color, metal, gloss, glass = 0) => {
  const c = new THREE.Color(color);
  return { ink: [c.r, c.g, c.b], metal, gloss, glass };
};
// The metals, from the darkest: what lies deep, the walls' bronze, its rubbed edges, brass, iron.
export const M = {
  deep: look('#3E3226', 0.45, 0.25),
  bronze: look('#86643E', 0.62, 0.45),
  dull: look('#6A543A', 0.55, 0.34),
  edge: look('#D0A468', 0.85, 0.72),
  brass: look('#D2A24E', 0.92, 0.82),
  iron: look('#4A4640', 0.6, 0.42),
  steel: look('#8C877C', 0.8, 0.62),
  bar: look('#5E574A', 0.4, 0.12),
  copper: look('#B46C40', 0.85, 0.6),
  rubber: look('#26211D', 0.05, 0.42),
  cloth: look('#5C3420', 0.0, 0.2),
  tread: look('#6E604C', 0.7, 0.5, -1),
  coral: look('#CDB184', 0, 0.16),
  root: look('#A88A60', 0, 0.12),
  strip: look('#FFB45A', 0, 0, 3),
  cold: look('#6FD8B0', 0, 0, 3),
};

// A piece being made.
// 'far' leaves out what is not seen from across a room.
export function cast(core = 99, far = false) {
  const at = { position: [], normal: [], uv: [], ink: [], trait: [], index: [] };
  const lenses = [];
  const piece = {
    lenses,
    vertex(p, n, uv, m, open = 1, warm = 0) {
      at.position.push(...p);
      at.normal.push(...n);
      at.uv.push(...uv);
      at.ink.push(...m.ink, warm);
      at.trait.push(m.metal, m.gloss, m.glass, open);
      return at.position.length / 3 - 1;
    },
    tri(a, b, c) { at.index.push(a, b, c); },
    // Four corners in turn, seen anticlockwise. 'open' one number or one to a corner.
    quad(a, b, c, d, m, open = 1) {
      const [e, f] = [[0, 1, 2].map((k) => c[k] - a[k]), [0, 1, 2].map((k) => d[k] - b[k])];
      const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      const l = Math.hypot(...n) || 1;
      for (let k = 0; k < 3; k += 1) n[k] /= l;
      const [x, y, z] = n.map(Math.abs);
      const lay = z >= x && z >= y ? (p) => [p[0], p[1]] : y >= x ? (p) => [p[0], p[2]] : (p) => [p[2], p[1]];
      const ids = [a, b, c, d].map((p, k) => piece.vertex(p, n, lay(p), m, Array.isArray(open) ? open[k] : open));
      piece.tri(ids[0], ids[1], ids[2]);
      piece.tri(ids[0], ids[2], ids[3]);
    },
    // A flat field cut fine enough to take the light of the roundels on it, darker toward its edges.
    field(x0, x1, y0, y1, z, m, nx, ny, shade = 0.62) {
      const ids = [];
      for (let j = 0; j <= ny; j += 1) for (let i = 0; i <= nx; i += 1) {
        const [x, y] = [x0 + ((x1 - x0) * i) / nx, y0 + ((y1 - y0) * j) / ny];
        const off = Math.min(i ? (i < nx ? 0.2 : 0) : 0, j ? (j < ny ? 0.2 : 0) : 0);
        ids.push(piece.vertex([x, y, z], [0, 0, 1], [x, y], m, 1 - shade * (off ? 0.35 : 1)));
      }
      for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) {
        const a = ids[j * (nx + 1) + i];
        const b = ids[j * (nx + 1) + i + 1];
        const c = ids[(j + 1) * (nx + 1) + i + 1];
        const d = ids[(j + 1) * (nx + 1) + i];
        piece.tri(a, b, c);
        piece.tri(a, c, d);
      }
    },
    // An outline carried in from its edge by steps: 'shape(d)' its points d in, 'steps' [d, z, metal, open]
    // from the outside to the middle, filled across there unless 'fill' is false. Each step's metal is the
    // band's that leads to it.
    steps(shape, steps, fill = true) {
      for (let s = 0; s < steps.length - 1; s += 1) {
        const [p, q] = [shape(steps[s][0]), shape(steps[s + 1][0])];
        const [z0, z1] = [steps[s][1], steps[s + 1][1]];
        const [o0, o1] = [steps[s][3] ?? 1, steps[s + 1][3] ?? 1];
        for (let i = 0; i < p.length; i += 1) {
          const j = (i + 1) % p.length;
          piece.quad([...p[i], z0], [...p[j], z0], [...q[j], z1], [...q[i], z1], steps[s + 1][2], [o0, o0, o1, o1]);
        }
      }
      if (!fill) return;
      const [d, z, m, open = 1] = steps.at(-1);
      const p = shape(d);
      const ids = p.map((v) => piece.vertex([...v, z], [0, 0, 1], v, m, open));
      for (let i = 1; i < ids.length - 1; i += 1) piece.tri(ids[0], ids[i], ids[i + 1]);
    },
    // A plate with bevelled edges standing from z0 to z1.
    plate(x0, x1, y0, y1, z0, z1, m = M.bronze, bevel = 0.012, edge = M.edge) {
      if (far) {
        piece.steps(box(x0, x1, y0, y1), [[0, z0, m, 0.5], [0, z1, m, 0.95]]);
        return;
      }
      piece.steps(box(x0, x1, y0, y1), [[0, z0, m, 0.4], [0, z1 - bevel, m, 0.95], [bevel, z1, edge, 1], [bevel, z1, m, 1]].slice(0, 3));
      const d = bevel;
      piece.quad([x0 + d, y0 + d, z1 + 1e-4], [x1 - d, y0 + d, z1 + 1e-4], [x1 - d, y1 - d, z1 + 1e-4], [x0 + d, y1 - d, z1 + 1e-4], m, 1);
    },
    // The same of any flat outline that bulges everywhere (points anticlockwise).
    slab(points, z0, z1, m = M.bronze, bevel = 0.012, edge = M.edge) {
      piece.steps(inside(points), [[0, z0, m, 0.4], [0, z1 - bevel, m, 0.95], [bevel, z1, edge, 1]], false);
      piece.steps(inside(points), [[bevel, z1, m, 1]]);
    },
    // Something turned: 'profile' [r, z, metal, open, six] from the outside in, 'six' to run round a hexagon there.
    turned(x, y, profile, sides, spin = Math.PI / 6) {
      if (far && profile.length > 4 && !profile.some((p) => p[4] || p[2].glass)) profile = profile.filter((_, i) => i % 2 === 0 || i === profile.length - 1);
      const at2 = (a, r, six) => (six ? (r * Math.cos(Math.PI / 6)) / Math.cos((((a - spin) % (TAU / 6)) + TAU / 6) % (TAU / 6) - Math.PI / 6) : r);
      const grain = hash(x * 3.1 + y * 7.7);
      let run = grain;
      for (let s = 0; s < profile.length - 1; s += 1) {
        const [p, q] = [profile[s], profile[s + 1]];
        const [dr, dz] = [q[0] - p[0], q[1] - p[1]];
        const l = Math.hypot(dr, dz) || 1;
        const [from, to, wide] = [run, (run += l), (p[0] + q[0]) / 2];
        const [nr, nz] = [dz / l, -dr / l];
        const flat = p[4] && q[4];
        const row = [];
        for (let i = 0; i <= sides; i += 1) {
          const a = spin + (i / sides) * TAU;
          const put = (aim) => {
            const n = [Math.cos(aim) * nr, Math.sin(aim) * nr, nz];
            const [c0, s0] = [Math.cos(a), Math.sin(a)];
            const [r0, r1] = [at2(a, p[0], p[4]), at2(a, q[0], q[4])];
            return [[r0, p, from], [r1, q, to]].map(([r, e, on]) => piece.vertex([x + c0 * r, y + s0 * r, e[1]], n, q[2].glass > 0.5 ? [(c0 * r) / (q[5] ?? profile[0][0]), (s0 * r) / (q[5] ?? profile[0][0])] : l > 0.2 ? [x + c0 * r, y + s0 * r] : [a * wide + grain, on], q[2], e[3] ?? 1, q[6] ?? 0));
          };
          // On a hexagon each side is flat, so a corner has a point for the side either way.
          const mid = (k) => spin + (Math.floor((k * 6) / sides) + 0.5) * (TAU / 6);
          row.push(flat ? [i ? put(mid(i - 0.5)) : null, i < sides ? put(mid(i + 0.5)) : null] : (() => { const one = put(a); return [one, one]; })());
        }
        for (let i = 0; i < sides; i += 1) {
          const [a, b] = row[i][1];
          const [c, d] = row[i + 1][0];
          if (p[0] > 1e-4) piece.tri(a, c, b);
          if (q[0] > 1e-4) piece.tri(b, c, d);
        }
      }
    },
    bolt(x, y, z, r = 0.014, m = M.edge) {
      if (far) return;
      const ring = [];
      const top = [];
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU + x * 9;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        ring.push(piece.vertex([x + c * r, y + s * r, z], [c * 0.9, s * 0.9, 0.43], [x, y], m, 0.45));
        top.push(piece.vertex([x + c * r * 0.62, y + s * r * 0.62, z + r * 0.62], [c * 0.35, s * 0.35, 0.93], [x, y], m, 1));
      }
      for (let i = 0; i < 6; i += 1) {
        const j = (i + 1) % 6;
        piece.tri(ring[i], ring[j], top[j]);
        piece.tri(ring[i], top[j], top[i]);
        if (i > 1) piece.tri(top[0], top[i - 1], top[i]);
      }
    },
    // A pipe or a cable along 'points', smooth through them; 'r' its girth or a rule for it along its length.
    pipe(points, r, m, sides = 8, segs = points.length * 4, how = {}) {
      if (far && r < 0.0135) return;
      const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
      const straight = points.length === 2;
      const n = straight ? 1 : segs;
      const spots = Array.from({ length: n + 1 }, (_, i) => curve.getPointAt(i / n));
      const long = curve.getLength();
      let side = null;
      const rows = spots.map((c, i) => {
        const way = curve.getTangentAt(i / n);
        side = side ? side.clone().addScaledVector(way, -side.dot(way)).normalize() : new THREE.Vector3(...(Math.abs(way.z) < 0.9 ? [0, 0, 1] : [1, 0, 0])).cross(way).normalize();
        const up = way.clone().cross(side);
        const wide = typeof r === 'function' ? r(i / n) : r;
        return Array.from({ length: sides + 1 }, (_, j) => {
          const a = (j / sides) * TAU;
          const [cos, sin] = [Math.cos(a), Math.sin(a)];
          const d = [0, 1, 2].map((k) => side.getComponent(k) * cos + up.getComponent(k) * sin);
          return piece.vertex([0, 1, 2].map((k) => c.getComponent(k) + d[k] * wide), d, [(j / sides) * TAU * wide, (i / n) * long], m, (how.open ?? 1) * (0.62 + 0.38 * d[2]));
        });
      });
      for (let i = 0; i < n; i += 1) for (let j = 0; j < sides; j += 1) {
        const [a, b, c, d] = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]];
        piece.tri(a, b, c);
        piece.tri(a, c, d);
      }
    },
    // A saddle over a pipe that runs up (or along, 'flat') through (x, y) at height z: a band and its two bolted ears.
    saddle(x, y, z, r, flat = false, m = M.steel) {
      if (far) return;
      const w = 0.022;
      const go = (a, b, c) => (flat ? [x + b, y + a, c] : [x + a, y + b, c]);
      const arc = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI; return [Math.cos(a) * (r + 0.007), z + Math.sin(a) * (r + 0.007)]; });
      const put = (p, q, r2, s, m2, o) => (flat ? piece.quad(s, r2, q, p, m2, o) : piece.quad(p, q, r2, s, m2, o));
      for (let i = 0; i < 6; i += 1) {
        const [[a, c], [b, d]] = [arc[i], arc[i + 1]];
        put(go(a, -w, c), go(a, w, c), go(b, w, d), go(b, -w, d), m);
      }
      for (const s of [-1, 1]) {
        const [cx, cy] = flat ? [x, y + s * (r + 0.026)] : [x + s * (r + 0.026), y];
        piece.plate(cx - 0.024, cx + 0.024, cy - 0.024, cy + 0.024, z - r - 0.004, z - r + 0.012, m, 0.004, m);
        piece.bolt(cx, cy, z - r + 0.012, 0.011);
      }
    },
    // A roundel, 'size' from its middle to a corner of the hexagon it is cast in: the setting stands from
    // z0 up to z1, bolted at its corners, a worn brass ring round a dish polished inside, and at the bottom a
    // domed glass pressed in rings.
    roundel(x, y, size, z0, z1, { sides = 30, dead = false, spin = Math.PI / 6, own = hash(x * 7 + y * 3), bolts = true, setting = M.bronze } = {}) {
      const deep = Math.max(z0 + 0.004, z1 - 0.24 * size);
      const lens = 0.56 * size;
      const g = look('#FFFFFF', 0, 0.9, 1);
      if (far) {
        piece.turned(x, y, [[size, z0, setting, 0.35, 1], [size * 0.95, z1, M.edge, 0.9, 1], [size * 0.77, z1, setting, 0.9], [size * 0.69, z1 + 0.03 * size, M.brass, 0.9], [lens * 1.04, deep + 0.01, dead ? M.deep : M.brass, 0.7]], 12, spin);
        piece.turned(x, y, dead ? [[lens * 1.04, deep + 0.01, M.dull, 0.5], [0, deep, M.deep, 0.6]] : [[lens * 1.04, deep, g, 0.6, 0, lens, own], [0, deep + 0.1 * size, g, 1, 0, lens, own]], 12, spin);
        if (!dead) lenses.push([x, y, deep + 0.02, lens]);
        return;
      }
      piece.turned(x, y, [
        [size, z0, setting, 0.3, 1], [size, z1 - 0.05 * size, setting, 0.75, 1], [size * 0.95, z1, M.edge, 1, 1], [size * 0.79, z1, setting, 0.85],
        [size * 0.765, z1 - 0.045 * size, M.deep, 0.45], [size * 0.74, z1 + 0.012 * size, M.brass, 0.8], [size * 0.69, z1 + 0.035 * size, M.brass, 1], [size * 0.64, z1 + 0.01 * size, M.brass, 1],
        [lens * 1.04, deep + 0.01, dead ? M.deep : M.brass, 0.7],
      ], sides, spin);
      if (dead) piece.turned(x, y, [[lens * 1.04, deep + 0.01, M.dull, 0.5], [lens * 0.7, deep + 0.03 * size, M.dull, 0.8], [lens * 0.62, deep + 0.03 * size, M.edge, 1], [lens * 0.55, deep, M.deep, 0.5], [0, deep, M.deep, 0.7]], sides, spin);
      else {
        piece.turned(x, y, [[lens * 1.04, deep, g, 0.6, 0, lens, own], [lens * 0.72, deep + 0.075 * size, g, 1, 0, lens, own], [lens * 0.36, deep + 0.115 * size, g, 1, 0, lens, own], [0, deep + 0.125 * size, g, 1, 0, lens, own]], sides, spin);
        lenses.push([x, y, deep + 0.02, lens]);
      }
      if (bolts) for (let k = 0; k < 6; k += 1) piece.bolt(x + Math.cos(spin + (k * TAU) / 6) * size * 0.865, y + Math.sin(spin + (k * TAU) / 6) * size * 0.865, z1, size * 0.045);
    },
    // A length of coral along 'points', [half its width along the corridor, half its thickness] at each point:
    // fluted, lumped and knotted, spreading where it roots and again where it grows into what it reaches,
    // the last 'into' metres of it inside that.
    coral(points, girth, { segs = 30, sides = 13, seed = 1, root = 0.5, end = 0.7, m = M.coral, away = null, into = 0 } = {}) {
      const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
      const long = curve.getLength();
      const skinned = m === M.coral || m === M.root;
      const rows = [];
      const [t, c, n, b] = Array.from({ length: 4 }, () => new THREE.Vector3());
      const base = at.position.length / 3;
      for (let i = 0; i <= segs; i += 1) {
        const q = i / segs;
        const u = q + 0.07 * Math.sin(q * TAU);       // its rings closer where it roots and where it ends
        curve.getPoint(u, c);
        curve.getTangent(u, t);
        // Its broad side lies on what it climbs: 'away' says which way that faces.
        const f = u * (girth.length - 1);
        const k = Math.min(girth.length - 2, Math.floor(f));
        const [w, h] = [0, 1].map((e) => girth[k][e] + (girth[k + 1][e] - girth[k][e]) * (f - k));
        n.copy(away ? away(c) : new THREE.Vector3(0, 0, 1)).addScaledVector(t, -n.dot(t)).normalize();
        b.crossVectors(t, n).normalize();
        const up = u * long;
        const left = Math.max(0, long - into - up);
        const spread = 1 + root * (Math.exp(-up / 0.12) + 0.55 * Math.exp(-up / 0.42)) + end * (Math.exp(-left / 0.05) + 0.45 * Math.exp(-left / 0.2));
        const row = [];
        for (let j = 0; j <= sides; j += 1) {
          const a = (j / sides) * TAU;
          const [ca, sa] = [Math.cos(a), Math.sin(a)];
          const flute = 0.17 * Math.sin(a * 3 + up * 2.1 + seed) + 0.1 * Math.sin(a * 5 - up * 3.7 + seed * 2.3) + 0.08 * Math.sin(a * 2 + up * 7.9 + seed * 3.1);
          const knot = 0.24 * Math.max(0, Math.sin(up * 3.3 + seed * 1.7) - 0.55) * (0.5 + 0.5 * Math.cos(a - seed)) + 0.05 * Math.sin(up * 12.7 + a * 2 + seed);
          const r = spread * (1 + flute + knot);
          const [x, y] = [ca * w * r, sa * h * r];
          const here = [0, 1, 2].map((e) => c.getComponent(e) + b.getComponent(e) * x + n.getComponent(e) * y);
          // The skin's tile is twice as long as it is wide.
          row.push(piece.vertex(here, [0, 0, 0], [(j / sides) * Math.max(1, Math.round(((w + h) * Math.PI) / 0.9 * 2) / 2), up / 1.8 + seed], skinned ? coralAt(m, here) : m, (0.6 + 0.4 * Math.max(-0.8, sa) - 1.5 * Math.max(0, -flute)) * (0.45 + 0.55 * Math.min(1, up / 0.35)) * (0.5 + 0.5 * Math.min(1, left / 0.2))));
        }
        rows.push(row);
      }
      // Its own normals, one to a place, so no seam runs up it.
      const P = (id) => new THREE.Vector3().fromArray(at.position, id * 3);
      for (let i = 0; i <= segs; i += 1) for (let j = 0; j <= sides; j += 1) {
        const g = P(rows[i][(j + 1) % sides]).sub(P(rows[i][(j + sides - 1) % sides]));
        const l = P(rows[Math.min(segs, i + 1)][j]).sub(P(rows[Math.max(0, i - 1)][j]));
        l.cross(g).normalize().toArray(at.normal, rows[i][j] * 3);
      }
      for (let i = 0; i < segs; i += 1) for (let j = 0; j < sides; j += 1) {
        const [a, d, e, f] = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]];
        piece.tri(a, e, d);
        piece.tri(a, f, e);
      }
      return base;
    },
    // Where coral has grown into something: a low crust of it spread over that round (x, y, z), 'n' the way it
    // faces, 'r' about how wide.
    crust(at3, n0, r, seed, m = M.coral) {
      const [c, n] = [new THREE.Vector3(...at3), new THREE.Vector3(...n0).normalize()];
      const e = new THREE.Vector3(...(Math.abs(n.y) < 0.9 ? [0, 1, 0] : [1, 0, 0])).cross(n).normalize();
      const f = n.clone().cross(e);
      const sides = far ? 7 : 16;
      const steps = far ? [[1, 0], [0.45, 0.6], [0, 1]] : [[1, -0.05], [0.8, 0.16], [0.58, 0.42], [0.32, 0.8], [0, 1]];
      const lobes = (a) => 1 + 0.16 * Math.sin(a * 3 + seed) + 0.09 * Math.sin(a * 5 + seed * 2.1);
      const place = (a, [k, h]) => { const d = r * k * (1 + (lobes(a) - 1) * k); return c.clone().addScaledVector(e, Math.cos(a) * d).addScaledVector(f, Math.sin(a) * d).addScaledVector(n, h * r * 0.42 * (1 + 0.25 * Math.sin(a * 4 + k * 9 + seed))); };
      const rows = steps.map((step, i) => Array.from({ length: sides + 1 }, (_, j) => {
        const a = (j / sides) * TAU;
        const p = place(a, step);
        const [q, s] = [place(a + 0.05, step), place(a, i ? steps[i - 1] : steps[1])];
        const way = q.sub(p).cross(s.sub(p));
        if (step[0] === 0) way.copy(n);
        if (way.dot(n) < 0) way.negate();
        way.normalize();
        return piece.vertex(p.toArray(), way.toArray(), [(p.clone().sub(c).dot(e)) / 0.9 + seed, p.clone().sub(c).dot(f) / 1.8], m === M.coral || m === M.root ? coralAt(m, p.toArray()) : m, 0.45 + 0.4 * (1 - step[0]));
      }));
      for (let i = 0; i < rows.length - 1; i += 1) for (let j = 0; j < sides; j += 1) {
        piece.tri(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1]);
        if (steps[i + 1][0]) piece.tri(rows[i][j], rows[i + 1][j + 1], rows[i + 1][j]);
      }
    },
    // The piece as geometry: what each point takes from its own roundels worked out, and which way it slides.
    done(slides = true) {
      const count = at.position.length / 3;
      const pull = new Float32Array(count);
      for (let i = 0; i < count; i += 1) {
        const [x, y, z] = [at.position[i * 3], at.position[i * 3 + 1], at.position[i * 3 + 2]];
        if (slides && Math.abs(x) > core + 1e-3) pull[i] = Math.sign(x);
        if (at.trait[i * 4 + 2] > 0.5) continue;
        const n = [at.normal[i * 3], at.normal[i * 3 + 1], at.normal[i * 3 + 2]];
        let warm = 0;
        for (const [lx, ly, lz, r] of lenses) {
          const v = [lx - x, ly - y, lz - z];
          const d = Math.hypot(...v) + 1e-4;
          if (d > 6 * r) continue;
          const on = Math.max(0, (n[0] * v[0] + n[1] * v[1] + n[2] * v[2]) / d);
          const from = Math.max(0, 0.12 - v[2] / d);
          warm += (2.4 * r * r * on * from) / (d * d + 0.25 * r * r) + 0.42 * Math.exp(-Math.max(0, d - r) / (0.75 * r)) * (0.35 + 0.65 * Math.max(0, n[2]));
        }
        at.ink[i * 4 + 3] = Math.min(2, warm);
      }
      const geometry = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['ink', 4], ['trait', 4]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(at[name], size));
      geometry.setAttribute('pull', new THREE.BufferAttribute(pull, 1));
      geometry.setIndex(at.index);
      return geometry;
    },
  };
  return piece;
}

const begun = cast;

export const box = (x0, x1, y0, y1) => (d) => [[x0 + d, y0 + d], [x1 - d, y0 + d], [x1 - d, y1 - d], [x0 + d, y1 - d]];
// An outline that bulges everywhere, brought in by d.
export const inside = (points) => (d) => points.map((p, i) => {
  const [a, c] = [points[(i + points.length - 1) % points.length], points[(i + 1) % points.length]];
  const way = (s, t) => { const l = Math.hypot(t[0] - s[0], t[1] - s[1]); return [-(t[1] - s[1]) / l, (t[0] - s[0]) / l]; };
  const [m, n] = [way(a, p), way(p, c)];
  const k = d / (1 + m[0] * n[0] + m[1] * n[1]);
  return [p[0] + (m[0] + n[0]) * k, p[1] + (m[1] + n[1]) * k];
});
const six = (x, y, r, spin = 0) => Array.from({ length: 6 }, (_, k) => [x + Math.cos(spin + (k * TAU) / 6) * r, y + Math.sin(spin + (k * TAU) / 6) * r]);

///////////////
// The pieces
///////////////

export const WIDE = { half: 1.02, core: 0.645 };      // a stretch between frames: half its length, and what of that never slides
export const SLIM = { half: 0.45, core: 0.205 };
export const FRAME = { deep: 0.36 };                  // a rib's measure along the corridor

// Every piece, by name, for a cross-section 'hex' ([across, up] from the left foot over the ceiling to
// the right one), its waist and its ceiling's corner. 'low' leaves out what the lowest graphics level does,
// 'far' what is not seen of a piece eight metres off.
// Modelled once for each cross-section and kept (once.js); whoever asks has geometries of their own over the same numbers.
export function pieces({ foot, waist, roof, low = false, far = false }) {
  const all = once(`pieces:${JSON.stringify([foot, waist, roof, low, far])}`, () => Object.entries(modelled({ foot, waist, roof, low, far })).map(([name, piece]) => [name, numbers(piece)]));
  return Object.fromEntries(all.map(([name, piece]) => [name, solid(piece)]));
}
function modelled({ foot, waist, roof, low, far }) {
  const upper = Math.hypot(waist[0] - roof[0], roof[1] - waist[1]);
  const lower = Math.hypot(waist[0] - foot, waist[1]);
  low ||= far;
  const cast = (core) => begun(core, far);
  const round = far ? 12 : low ? 18 : 30;
  const small = low ? 12 : 24;
  const made = {};
  const rowOf = (c, x0, x1, y, z, n, r = 0.012) => { if (!low) for (let i = 0; i < n; i += 1) c.bolt(x0 + ((x1 - x0) * (i + 0.5)) / n, y, z, r); };

  // The rim every wall panel is cast with, bolted down, its field sunk 9 cm behind.
  const rimmed = (size, tall, fill = [10, 16]) => {
    if (far) fill = [4, 6];
    const c = cast(size.core);
    const h = size.half;
    c.steps(box(-h, h, 0, tall), [[0, -0.03, M.dull, 0.3], [0, 0.024, M.dull, 0.7], [0.012, 0.036, M.edge, 1], [0.052, 0.036, M.bronze, 1], [0.062, 0.024, M.edge, 0.9], [0.066, -0.04, M.dull, 0.45], [0.088, -0.055, M.dull, 0.3]], false);
    c.field(-h + 0.088, h - 0.088, 0.088, tall - 0.088, -0.055, M.dull, ...fill);
    for (const y of [0.032, tall - 0.032]) {
      rowOf(c, -size.core * 0.95, size.core * 0.95, y, 0.036, size === WIDE ? 5 : 2);
      if (!low) for (const s of [-1, 1]) c.bolt(s * (h - 0.032), y, 0.036);
    }
    if (!low) for (const s of [-1, 1]) for (let k = 1; k < Math.round(tall / 0.42); k += 1) c.bolt(s * (h - 0.032), (tall * k) / Math.round(tall / 0.42), 0.036, 0.011);
    return c;
  };
  // The plate feet kick, along the bottom of every lower wall, standing out of the floor.
  const kicked = (c, h, core) => {
    c.plate(-h, h, 0.0, 0.17, -0.02, 0.055, M.iron, 0.014, M.steel);
    rowOf(c, -core, core, 0.128, 0.055, h > 0.6 ? 4 : 2, 0.013);
  };
  const F = -0.055;                                   // the sunk field

  // Three roundels in a cluster, and over them a cast seal.
  {
    const c = rimmed(WIDE, upper);
    for (const [x, y] of [[-0.315, 0.62], [0.315, 0.62], [0, 1.166]]) c.roundel(x, y, 0.362, F, 0.03, { sides: round });
    for (const s of [-1, 1]) {
      c.slab(s > 0 ? [[0.35, 1.2], [0.6, 1.07], [0.6, 1.9], [0.35, 1.9]] : [[-0.6, 1.07], [-0.35, 1.2], [-0.35, 1.9], [-0.6, 1.9]], F, -0.008, M.dull);
      if (!low) for (const y of [1.3, 1.82]) c.bolt(s * 0.475, y, -0.008, 0.017);
    }
    c.turned(0, 1.735, [[0.2, F, M.dull, 0.4], [0.2, -0.02, M.bronze, 0.8], [0.185, -0.008, M.edge, 1], [0.15, -0.008, M.bronze, 1], [0.14, -0.03, M.deep, 0.5], [0.09, -0.03, M.deep, 0.6], [0.08, -0.01, M.brass, 1], [0.055, -0.01, M.brass, 1], [0.045, -0.035, M.deep, 0.5], [0, -0.035, M.deep, 0.6]], small);
    made.upperThree = c.done();
  }
  // One great roundel, finned like a heat sink, the old high script in rings round it.
  {
    const c = rimmed(WIDE, upper);
    const y = upper / 2;
    c.roundel(0, y, 0.5, F, 0.045, { sides: far ? 12 : low ? 24 : 42, bolts: false, own: 0.93 });
    c.turned(0, y, [[0.64, F, M.dull, 0.35], [0.64, -0.025, M.bronze, 0.8], [0.625, -0.012, M.edge, 1], [0.59, -0.012, M.bronze, 1], [0.575, -0.03, M.deep, 0.5], [0.5, -0.03, M.deep, 0.4]], far ? 18 : low ? 24 : 42);
    if (!low) for (let k = 0; k < 42; k += 1) {
      const a = ((k + 0.5) / 42) * TAU;
      const [s, t] = [Math.sin(a), Math.cos(a)];
      const on = (r, w, z) => [t * r - s * w, y + s * r + t * w, z];
      c.quad(on(0.515, -0.008, 0.0), on(0.572, -0.008, -0.012), on(0.572, 0.008, -0.012), on(0.515, 0.008, 0.0), M.edge);
      c.quad(on(0.515, 0.008, 0.0), on(0.572, 0.008, -0.012), on(0.572, 0.009, -0.03), on(0.515, 0.009, -0.03), M.dull, 0.5);
      c.quad(on(0.515, -0.009, -0.03), on(0.572, -0.009, -0.03), on(0.572, -0.008, -0.012), on(0.515, -0.008, 0.0), M.dull, 0.5);
    }
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [x, v] = [sx * 0.475, y + sy * 0.76];
      const r = 0.07 + 0.035 * hash(sx * 3 + sy * 5);
      c.turned(x, v, [[r + 0.05, F, M.dull, 0.4], [r + 0.05, -0.02, M.bronze, 0.8], [r + 0.04, -0.01, M.edge], [r + 0.01, -0.01, M.bronze], [r, -0.03, M.deep, 0.5], [r * 0.6, -0.03, M.deep, 0.6], [r * 0.5, -0.008, M.brass], [0, -0.004, M.brass]], small);
      if (!low) c.bolt(x + sx * 0.03, v - sy * 0.2, F, 0.02);
    }
    made.upperGreat = c.done();
  }
  // A honeycomb of small ones as in the console room, some long dead and plated over.
  {
    const c = rimmed(WIDE, upper);
    const s = 0.236;
    const dead = new Set([1, 5, 8, 12]);
    let k = 0;
    for (let row = 0; row < 5; row += 1) for (const x of row % 2 ? [-0.5, 0.5] : [-1, 0, 1]) {
      c.roundel(x * s * 1.732, 0.33 + row * s * 1.5, s * 0.985, F, 0.012 + 0.012 * hash(k * 3.3), { sides: low ? 12 : 18, dead: dead.has(k), bolts: false });
      k += 1;
    }
    made.upperComb = c.done();
  }
  // Pipes climbing the wall in their saddles, a valve, a gauge on its box, and one roundel among them.
  {
    const c = rimmed(WIDE, upper);
    const runs = [[-0.53, 0.036, M.copper], [-0.4, 0.052, M.iron], [-0.27, 0.026, M.brass], [-0.19, 0.026, M.copper]];
    for (const [x, r, m] of runs) {
      c.pipe([[x, 0.02, F + r + 0.02], [x, upper - 0.02, F + r + 0.02]], r, m, far ? 5 : low ? 7 : 12);
      for (const y of [0.36, 1.12, 1.78]) c.saddle(x, y + 0.05 * hash(x * 9), F + r + 0.02, r);
      if (!far) for (const y of [0.72 + 0.3 * hash(x * 5), 1.45]) c.turned(x, y, [[r + 0.014, F + r, m, 0.6], [r + 0.014, F + 2 * r + 0.03, m]], 8);
    }
    c.roundel(0.27, 0.56, 0.3, F, 0.035, { sides: round });
    c.plate(0.02, 0.56, 1.02, 1.72, F, 0.005, M.dull);
    c.plate(0.06, 0.52, 1.07, 1.67, 0.005, 0.024, M.bronze, 0.01);
    c.turned(0.29, 1.47, [[0.13, 0.024, M.brass, 0.6], [0.13, 0.05, M.brass], [0.12, 0.058, M.brass], [0.1, 0.052, M.brass], [0.098, 0.034, M.deep, 0.6], [0.02, 0.034, look('#D8CDB0', 0, 0.5), 0.9], [0.018, 0.046, M.brass], [0, 0.046, M.brass]], small);
    c.quad([0.285, 1.465, 0.044], [0.345, 1.532, 0.04], [0.338, 1.538, 0.04], [0.277, 1.475, 0.044], look('#7A1C10', 0, 0.3));
    for (const [x, m] of [[0.15, M.strip], [0.24, M.cold], [0.33, M.strip], [0.42, M.deep]]) c.turned(x, 1.21, [[0.026, 0.024, M.steel, 0.6], [0.026, 0.034, M.steel], [0.019, 0.036, M.steel], [0, 0.04, m]], 10);
    c.pipe([[-0.19, 0.93, F + 0.046], [-0.08, 0.95, F + 0.05], [0.12, 0.93, F + 0.05], [0.18, 0.97, F + 0.05], [0.18, 1.06, F + 0.04]], 0.024, M.copper, low ? 6 : 10, 14);
    // The valve's wheel, on the iron one.
    c.pipe(Array.from({ length: 13 }, (_, k) => [-0.4 + 0.082 * Math.cos((k / 12) * TAU), 0.76 + 0.082 * Math.sin((k / 12) * TAU), 0.082]), 0.01, look('#8E2A16', 0.3, 0.5), 6, low ? 12 : 24);
    c.turned(-0.4, 0.76, [[0.022, 0.03, M.brass, 0.7], [0.018, 0.09, M.brass], [0, 0.094, M.brass]], 8);
    for (const a of [0.3, 0.3 + Math.PI / 2]) c.pipe([[-0.4 - 0.08 * Math.cos(a), 0.76 - 0.08 * Math.sin(a), 0.082], [-0.4 + 0.08 * Math.cos(a), 0.76 + 0.08 * Math.sin(a), 0.082]], 0.007, M.iron, 5);
    made.upperPipes = c.done();
  }
  // Louvres, warm light behind them, between two small roundels.
  {
    const c = rimmed(WIDE, upper);
    c.steps(box(-0.6, 0.6, 0.5, 1.58), [[0, F, M.dull, 0.4], [0, 0.004, M.bronze, 0.8], [0.012, 0.016, M.edge], [0.04, 0.016, M.bronze], [0.05, 0.004, M.edge], [0.05, -0.085, M.deep, 0.3]], false);
    c.quad([-0.55, 0.55, -0.085], [0.55, 0.55, -0.085], [0.55, 1.53, -0.085], [-0.55, 1.53, -0.085], look('#D87A2C', 0, 0, 3));
    const n = 13;
    for (let k = 0; k < n; k += 1) {
      const y = 0.565 + (k * 0.98) / n;
      c.quad([-0.55, y, 0.0], [0.55, y, 0.0], [0.55, y + 0.062, -0.052], [-0.55, y + 0.062, -0.052], M.bronze, [1, 1, 0.45, 0.45]);
      c.quad([-0.55, y - 0.007, -0.004], [0.55, y - 0.007, -0.004], [0.55, y, 0], [-0.55, y, 0], M.edge);
    }
    for (const x of [-0.185, 0.185]) c.plate(x - 0.018, x + 0.018, 0.55, 1.53, -0.03, 0.01, M.bronze, 0.006);
    c.roundel(-0.3, 0.29, 0.185, F, 0.02, { sides: small });
    c.roundel(0.3, 0.29, 0.185, F, 0.02, { sides: small });
    c.plate(-0.34, 0.34, 1.68, 1.9, F, -0.01, M.dull);
    for (const [x, r] of [[-0.2, 0.06], [-0.04, 0.075], [0.13, 0.05], [0.24, 0.035]]) c.turned(x, 1.79, [[r, -0.01, M.brass, 0.6], [r - 0.004, -0.002, M.brass], [r - 0.013, -0.002, M.brass], [r - 0.016, -0.0098, M.brass, 0.6]], small);
    made.upperLouvre = c.done();
  }
  // Two roundels over the kick plate.
  {
    const c = rimmed(WIDE, lower, [10, 9]);
    for (const x of [-0.31, 0.31]) c.roundel(x, 0.655, 0.35, F, 0.03, { sides: round });
    c.slab([[-0.2, 0.225], [0.2, 0.225], [0, 0.42]], F, -0.012, M.dull);
    c.slab([[0.2, 1.085], [-0.2, 1.085], [0, 0.89]], F, -0.012, M.dull);
    kicked(c, WIDE.half, 0.6);
    made.lowerTwo = c.done();
  }
  // A long grille breathing cool light.
  {
    const c = rimmed(WIDE, lower, [6, 4]);
    c.steps(box(-0.62, 0.62, 0.27, 0.86), [[0, F, M.dull, 0.4], [0, 0.002, M.bronze, 0.8], [0.012, 0.014, M.edge], [0.036, 0.014, M.bronze], [0.044, 0.004, M.edge], [0.044, -0.085, M.deep, 0.3]], false);
    c.quad([-0.58, 0.31, -0.085], [0.58, 0.31, -0.085], [0.58, 0.82, -0.085], [-0.58, 0.82, -0.085], look('#58B090', 0, 0, 3));
    for (let k = 0; k < 23; k += 1) {
      const x = -0.55 + k * 0.05;
      c.quad([x - 0.009, 0.31, 0.0], [x + 0.009, 0.31, 0.0], [x + 0.009, 0.82, 0.0], [x - 0.009, 0.82, 0.0], M.bronze);
      c.quad([x + 0.009, 0.31, 0.0], [x + 0.009, 0.31, -0.07], [x + 0.009, 0.82, -0.07], [x + 0.009, 0.82, 0.0], M.dull, [0.8, 0.25, 0.25, 0.8]);
      c.quad([x - 0.009, 0.31, -0.07], [x - 0.009, 0.31, 0.0], [x - 0.009, 0.82, 0.0], [x - 0.009, 0.82, -0.07], M.dull, [0.25, 0.8, 0.8, 0.25]);
    }
    for (const [y, r, m] of [[0.95, 0.03, M.copper], [1.035, 0.022, M.brass]]) {
      c.pipe([[-WIDE.half, y, F + r + 0.012], [WIDE.half, y, F + r + 0.012]], r, m, far ? 5 : low ? 7 : 12);
      for (const x of [-0.45, 0.45]) c.saddle(x, y, F + r + 0.012, r, true);
    }
    kicked(c, WIDE.half, 0.6);
    made.lowerGrille = c.done();
  }
  // An open bay of cables, slung through iron hooks.
  {
    const c = rimmed(WIDE, lower, [6, 5]);
    const line = (y, r, sag, m, k) => {
      const z = F + 0.03 + r + 0.03 * hash(k);
      const p = [[-WIDE.half, y, z]];
      for (const x of [-0.58, -0.3, 0, 0.3, 0.58]) p.push([x, y - sag * (1 - Math.abs(Math.abs(x) - 0.29) / 0.3) - 0.012 * hash(k * 3 + x), z + 0.012 * Math.sin(x * 7 + k)]);
      c.pipe([...p, [WIDE.half, y, z]], r, m, far ? 4 : low ? 6 : 7, far ? 7 : low ? 10 : 18);
    };
    [[1.0, 0.03, 0.05, M.rubber], [0.93, 0.024, 0.09, M.cloth], [0.87, 0.034, 0.07, M.rubber], [0.78, 0.02, 0.12, M.copper], [0.72, 0.03, 0.06, M.rubber], [0.64, 0.024, 0.1, M.rubber], [0.57, 0.02, 0.05, M.cloth]].forEach(([y, r, s, m], k) => line(y, r, s, m, k + 1));
    for (const x of [-0.6, 0, 0.6]) {
      c.plate(x - 0.024, x + 0.024, 0.42, 1.09, F, F + 0.016, M.iron, 0.005, M.steel);
      c.plate(x - 0.016, x + 0.016, 0.48, 1.05, 0.03, 0.045, M.iron, 0.005, M.steel);
      for (const y of [0.45, 1.075]) c.bolt(x, y, F + 0.016, 0.014);
    }
    c.roundel(-0.3, 0.36, 0.165, F, 0.012, { sides: small, bolts: false });
    c.roundel(0.3, 0.36, 0.165, F, 0.012, { sides: small, bolts: false });
    kicked(c, WIDE.half, 0.6);
    made.lowerCables = c.done();
  }
  // A crawlway's hatch, its hinges and its wheel.
  {
    const c = rimmed(WIDE, lower, [6, 5]);
    const at8 = (x, y, w, h, k) => [[x - w + k, y - h], [x + w - k, y - h], [x + w, y - h + k], [x + w, y + h - k], [x + w - k, y + h], [x - w + k, y + h], [x - w, y + h - k], [x - w, y - h + k]];
    c.steps(inside(at8(0, 0.66, 0.6, 0.43, 0.15)), [[0, F, M.dull, 0.4], [0, -0.012, M.bronze, 0.8], [0.012, 0.0, M.edge], [0.05, 0.0, M.bronze], [0.06, -0.03, M.deep, 0.3], [0.068, -0.03, M.deep, 0.3], [0.072, 0.012, M.dull, 0.7], [0.084, 0.024, M.edge], [0.13, 0.024, M.bronze], [0.14, 0.012, M.edge], [0.15, 0.012, M.bronze]]);
    for (const y of [0.46, 0.86]) { c.plate(-0.64, -0.36, y - 0.035, y + 0.035, 0.012, 0.036, M.iron, 0.007, M.steel); for (const x of [-0.6, -0.4]) c.bolt(x, y, 0.036, 0.014); c.pipe([[-0.535, y - 0.06, 0.036], [-0.535, y + 0.06, 0.036]], 0.018, M.steel, 8); }
    c.pipe(Array.from({ length: 17 }, (_, k) => [0.1 + 0.15 * Math.cos((k / 16) * TAU), 0.66 + 0.15 * Math.sin((k / 16) * TAU), 0.07]), 0.013, M.brass, 7, low ? 14 : 30);
    for (let k = 0; k < 3; k += 1) { const a = 0.4 + (k * TAU) / 3; c.pipe([[0.1, 0.66, 0.06], [0.1 + 0.15 * Math.cos(a), 0.66 + 0.15 * Math.sin(a), 0.07]], 0.009, M.brass, 6); }
    c.turned(0.1, 0.66, [[0.045, 0.012, M.brass, 0.6], [0.04, 0.066, M.brass], [0.02, 0.078, M.brass], [0, 0.078, M.brass]], 12);
    kicked(c, WIDE.half, 0.6);
    made.lowerHatch = c.done();
  }

  // The short stretches' own.
  {
    const c = rimmed(SLIM, upper, [4, 14]);
    for (const y of [0.45, 1.6]) c.roundel(0, y, 0.232, F, 0.03, { sides: small });
    c.plate(-0.2, 0.2, 0.76, 1.29, F, -0.012, M.dull);
    c.turned(0, 1.025, [[0.15, -0.012, M.brass, 0.6], [0.146, 0, M.brass], [0.13, 0, M.brass], [0.125, -0.0118, M.brass, 0.6]], small);
    c.turned(0.03, 1.06, [[0.07, -0.012, M.brass, 0.6], [0.067, -0.002, M.brass], [0.054, -0.002, M.brass], [0.05, -0.0118, M.brass, 0.6]], small);
    made.slimTwo = c.done();
  }
  {
    const c = rimmed(SLIM, upper, [4, 10]);
    for (const [x, r, m] of [[-0.112, 0.037, M.iron], [-0.008, 0.024, M.copper], [0.106, 0.043, M.copper]]) {   // with their saddles inside the core, or those are drawn out with the wall
      c.pipe([[x, 0.02, F + r + 0.015], [x, upper - 0.02, F + r + 0.015]], r, m, far ? 5 : low ? 7 : 12);
      for (const y of [0.3, 1.0, 1.75]) c.saddle(x, y, F + r + 0.015, r);
    }
    made.slimPipes = c.done();
  }
  {
    const c = rimmed(SLIM, lower, [4, 6]);
    c.roundel(0, 0.66, 0.235, F, 0.03, { sides: small });
    kicked(c, SLIM.half, 0.2);
    made.slimLow = c.done();
  }
  {
    const c = rimmed(SLIM, lower, [4, 6]);
    for (let k = 0; k < 4; k += 1) c.plate(-0.18 + k * 0.1, -0.12 + k * 0.1, 0.24, 1.07, F, -0.005, M.bronze, 0.012);
    kicked(c, SLIM.half, 0.2);
    made.slimRibs = c.done();
  }

  // The ceiling: pipes along both sides that run on from stretch to stretch, and between them a lamp
  // in a deep stepped coffer, a cable tray, or a vent.
  const over = (size, core = size.core) => {
    const c = cast(core);
    const [h, w] = [size.half, roof[0]];
    c.field(-h, h, -w - 0.03, w + 0.03, -0.05, M.deep, size === WIDE ? 6 : 3, 8, 0.4);
    for (const s of [-1, 1]) {
      for (const [y, r, m] of [[1.13, 0.05, M.iron], [1.02, 0.034, M.copper], [0.94, 0.024, M.brass]]) {
        c.pipe([[-h, s * y, -0.05 + r + 0.012], [h, s * y, -0.05 + r + 0.012]], r, m, far ? 5 : low ? 7 : 12);
        for (const x of size === WIDE ? [-0.52, 0.52] : [0]) c.saddle(x, s * y, -0.05 + r + 0.012, r, true);
      }
      c.plate(-h, h, s > 0 ? 0.82 : -0.88, s > 0 ? 0.88 : -0.82, -0.05, 0.02, M.bronze, 0.01);
      c.plate(-h, h, s > 0 ? 1.21 : -1.4, s > 0 ? 1.4 : -1.21, -0.05, 0.012, M.dull, 0.01);
    }
    return c;
  };
  const lamped = (c, r) => {
    const g = look('#FFFFFF', 0, 0.9, 2);
    c.turned(0, 0, [[r * 2.05, -0.05, M.dull, 0.4, 1], [r * 2.05, 0.02, M.bronze, 0.8, 1], [r * 1.98, 0.035, M.edge, 1, 1], [r * 1.78, 0.035, M.bronze, 1, 1], [r * 1.72, 0.012, M.dull, 0.7, 1], [r * 1.5, 0.012, M.bronze, 0.8, 1], [r * 1.46, -0.02, M.deep, 0.6, 1], [r * 1.3, -0.02, M.bronze, 0.9], [r * 1.25, 0.004, M.brass, 1], [r * 1.12, 0.012, M.brass, 1], [r * 1.04, -0.01, M.brass, 1], [r, -0.04, M.brass, 1]], far ? 12 : low ? 18 : 36, 0);
    c.turned(0, 0, [[r, -0.04, g, 1, 0, r, 0], [r * 0.7, 0.004, g, 1, 0, r, 0], [r * 0.35, 0.026, g, 1, 0, r, 0], [0, 0.032, g, 1, 0, r, 0]], far ? 12 : low ? 18 : 36, 0);
    c.lenses.push([0, 0, -0.01, r]);
    if (!low) for (let k = 0; k < 6; k += 1) c.bolt(Math.cos((k * TAU) / 6) * r * 1.86, Math.sin((k * TAU) / 6) * r * 1.86, 0.035, 0.016);
  };
  {
    const c = over(WIDE);
    lamped(c, 0.27);
    for (const s of [-1, 1]) {
      c.plate(s > 0 ? 0.5 : -1.02, s > 0 ? 1.02 : -0.5, -0.05, 0.05, -0.05, 0.03, M.bronze, 0.012);
      for (const t of [-1, 1]) c.slab(s * t > 0 ? [[s * 0.24, t * 0.5], [s * 0.62, t * 0.8], [s * 0.24, t * 0.8]] : [[s * 0.24, t * 0.8], [s * 0.62, t * 0.8], [s * 0.24, t * 0.5]], -0.05, 0.004, M.dull);
    }
    made.roofLamp = c.done();
  }
  {
    const c = over(WIDE);
    for (const s of [-1, 1]) c.plate(-1.02, 1.02, s > 0 ? 0.25 : -0.28, s > 0 ? 0.28 : -0.25, -0.05, 0.05, M.iron, 0.006, M.steel);
    [[-0.17, 0.045, M.rubber], [-0.06, 0.03, M.cloth], [0.03, 0.05, M.rubber], [0.15, 0.036, M.rubber], [-0.1, 0.03, M.copper]].forEach(([y, r, m], k) => {
      const z = k < 4 ? -0.05 + r : 0.03;
      c.pipe([[-1.02, y, z], [-0.6, y + 0.03 * Math.sin(k * 2.2), z + 0.01], [0, y - 0.03 * Math.sin(k * 1.4 + 1), z + 0.022], [0.6, y + 0.025 * Math.sin(k * 3.1), z + 0.008], [1.02, y, z]], r, m, far ? 4 : low ? 6 : 9, far ? 4 : low ? 8 : 16);
    });
    for (const x of [-0.5, 0, 0.5]) c.plate(x - 0.03, x + 0.03, -0.3, 0.3, 0.05, 0.066, M.iron, 0.005, M.steel);
    for (const s of [-1, 1]) for (const x of [-0.32, 0.32]) {
      c.steps(box(x - 0.29, x + 0.29, s * 0.55 - 0.24, s * 0.55 + 0.24), [[0, -0.05, M.dull, 0.5], [0, 0.0, M.bronze, 0.8], [0.012, 0.012, M.edge], [0.05, 0.012, M.bronze], [0.06, -0.02, M.deep, 0.5], [0.07, -0.045, M.deep, 0.4]]);
      if (s * x > 0) c.roundel(x, s * 0.55, 0.16, -0.045, 0.005, { sides: small, bolts: false });
      else for (let k = 0; k < 5; k += 1) c.plate(x - 0.2, x + 0.2, s * 0.55 - 0.15 + k * 0.065, s * 0.55 - 0.125 + k * 0.065, -0.045, -0.005, M.dull, 0.005);
    }
    made.roofTray = c.done();
  }
  {
    const c = over(WIDE);
    c.turned(0, 0, [[0.62, -0.05, M.dull, 0.4], [0.62, 0.03, M.bronze, 0.8], [0.605, 0.045, M.edge], [0.54, 0.045, M.bronze], [0.525, 0.03, M.edge], [0.52, -0.045, M.deep, 0.3], [0, -0.045, look('#070504', 0, 0), 0.3]], far ? 14 : low ? 20 : 40);
    for (let k = 0; k < 9; k += 1) {
      const a = (k / 9) * TAU;
      const on = (r, b, z) => [Math.cos(a + b) * r, Math.sin(a + b) * r, z];
      c.quad(on(0.12, 0, 0.004), on(0.51, -0.02, 0.002), on(0.51, 0.42, -0.032), on(0.12, 0.62, -0.03), M.dull, [0.9, 1, 0.5, 0.5]);
    }
    c.turned(0, 0, [[0.14, -0.04, M.iron, 0.6], [0.14, 0.01, M.iron], [0.1, 0.034, M.steel], [0, 0.04, M.steel]], 18);
    for (const r of [0.26, 0.39]) c.turned(0, 0, [[r + 0.008, 0.036, M.steel, 0.9], [r, 0.046, M.steel], [r - 0.008, 0.036, M.steel]], far ? 14 : low ? 20 : 40);
    for (let k = 0; k < 4; k += 1) { const a = 0.4 + (k * TAU) / 4; c.pipe([[Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.042], [Math.cos(a) * 0.54, Math.sin(a) * 0.54, 0.042]], 0.009, M.steel, 6); }
    for (const s of [-1, 1]) for (const t of [-1, 1]) c.roundel(s * 0.52, t * 0.64, 0.13, -0.05, 0.0, { sides: 18, bolts: false });
    made.roofVent = c.done();
  }
  {
    const c = over(SLIM, 0.415);                       // the whole lamp held round: its stretches are all longer than the piece
    lamped(c, 0.2);
    made.slimLamp = c.done();
  }
  {
    const c = over(SLIM);
    for (const y of [-0.55, 0, 0.55]) c.plate(-0.2, 0.2, y - 0.2, y + 0.2, -0.05, 0.004, M.dull);
    for (const y of [-0.55, 0.55]) c.turned(0, y, [[0.12, 0.004, M.brass, 0.6], [0.116, 0.014, M.brass], [0.1, 0.014, M.brass], [0.096, 0.0042, M.brass, 0.6]], small);
    made.slimRoof = c.done();
  }

  // The deck, its top at the floor. Cast plates with a raised tread, down both sides a channel under
  // bars with the ship's light in it; an open grating down the middle, its pipes below; or a ring of brass let in.
  // From afar the pit is shallow and dim and its bars dull, or they break up into stripes.
  const barred = (c, h, y0, y1, down, glow, slot = 0.052) => {
    const deep = far ? 0.045 : down;
    const light = far ? { ...glow, ink: glow.ink.map((v) => v * 0.45) } : glow;
    const bar = far ? M.bar : M.steel;
    c.quad([-h, y0, -deep], [h, y0, -deep], [h, y1, -deep], [-h, y1, -deep], M.deep, 0.35);
    c.quad([-h, y0, 0], [h, y0, 0], [h, y0, -deep], [-h, y0, -deep], M.dull, [0.8, 0.8, 0.3, 0.3]);
    c.quad([h, y1, 0], [-h, y1, 0], [-h, y1, -deep], [h, y1, -deep], M.dull, [0.8, 0.8, 0.3, 0.3]);
    const mid = (y0 + y1) / 2;
    const slit = low ? 0.013 : 0.035;                 // narrower where the bars have no sides to hide it
    for (const s of y1 - y0 > 0.8 ? [-0.36, 0.36] : [0]) {
      c.quad([-h, mid + s - slit, -deep + 0.03], [h, mid + s - slit, -deep + 0.03], [h, mid + s + slit, -deep + 0.03], [-h, mid + s + slit, -deep + 0.03], light);
      if (far) continue;
      c.pipe([[-h, mid + s - 0.13, -deep + 0.045], [h, mid + s - 0.13, -deep + 0.045]], 0.04, M.iron, 6);
      c.pipe([[-h, mid + s + 0.12, -deep + 0.035], [h, mid + s + 0.12, -deep + 0.035]], 0.028, M.copper, 6);
    }
    const n = Math.round((y1 - y0) / slot);
    const t = 0.0075;
    for (let k = 0; k <= n; k += 1) {
      const y = y0 + ((y1 - y0) * k) / n;
      c.quad([-h, y - t, 0], [h, y - t, 0], [h, y + t, 0], [-h, y + t, 0], bar);
      if (low) continue;
      c.quad([-h, y - t, -0.035], [h, y - t, -0.035], [h, y - t, 0], [-h, y - t, 0], M.iron, [0.3, 0.3, 0.8, 0.8]);
      c.quad([-h, y + t, 0], [h, y + t, 0], [h, y + t, -0.035], [-h, y + t, -0.035], M.iron, [0.8, 0.8, 0.3, 0.3]);
    }
    const m = Math.round((2 * h) / 0.17);
    for (let k = 0; k <= m; k += 1) {
      const x = -h + (2 * h * k) / m;
      c.quad([x - 0.006, y0, -0.006], [x + 0.006, y0, -0.006], [x + 0.006, y1, -0.006], [x - 0.006, y1, -0.006], M.iron, 0.8);
    }
  };
  const tiled = (c, xs, ys, m = M.tread) => {
    for (let i = 0; i < xs.length - 1; i += 1) for (let j = 0; j < ys.length - 1; j += 1) {
      const [x0, x1, y0, y1] = [xs[i] + 0.004, xs[i + 1] - 0.004, ys[j] + 0.004, ys[j + 1] - 0.004];
      c.steps(box(x0, x1, y0, y1), [[0, -0.02, M.deep, 0.15], [0, -0.008, M.iron, 0.5], [0.009, 0, M.steel, 1]], false);
      c.steps(box(x0, x1, y0, y1), [[0.009, 0, m, 1]]);
      if (!low) for (const [x, y] of [[x0 + 0.045, y0 + 0.045], [x1 - 0.045, y0 + 0.045], [x1 - 0.045, y1 - 0.045], [x0 + 0.045, y1 - 0.045]]) c.turned(x, y, [[0.015, 0.0006, M.deep, 0.4], [0.012, 0.0012, M.steel, 1], [0, 0.0014, M.steel, 1]], 8);
    }
    c.quad([xs[0], ys[0], -0.02], [xs.at(-1), ys[0], -0.02], [xs.at(-1), ys.at(-1), -0.02], [xs[0], ys.at(-1), -0.02], M.deep, 0.15);
  };
  const kerb = (c, h) => { for (const s of [-1, 1]) c.quad(...(s > 0 ? [[-h, 1.46, 0], [h, 1.46, 0], [h, 1.7, 0.012], [-h, 1.7, 0.012]] : [[-h, -1.7, 0.012], [h, -1.7, 0.012], [h, -1.46, 0], [-h, -1.46, 0]]), M.iron, s > 0 ? [0.8, 0.8, 0.12, 0.12] : [0.12, 0.12, 0.8, 0.8]); };
  for (const [size, tag] of [[WIDE, ''], [SLIM, 'Slim']]) {
    const h = size.half;
    const cuts = size === WIDE ? [-h, -0.34, 0.34, h] : [-h, 0, h];
    {
      const c = cast(size.core);
      tiled(c, cuts, [-1.0, -0.36, 0.36, 1.0]);
      for (const s of [-1, 1]) barred(c, h, s > 0 ? 1.0 : -1.46, s > 0 ? 1.46 : -1.0, 0.17, M.strip);
      kerb(c, h);
      made['deck' + tag] = c.done();
    }
    {
      const c = cast(size.core);
      for (const s of [-1, 1]) tiled(c, size === WIDE ? [-h, 0, h] : [-h, h], s > 0 ? [0.62, 1.46] : [-1.46, -0.62]);
      barred(c, h, -0.62, 0.62, 0.3, M.cold, 0.056);
      kerb(c, h);
      made['deckOpen' + tag] = c.done();
    }
  }
  {
    const c = cast(WIDE.core);
    const h = WIDE.half;
    tiled(c, [-h, -0.62, 0.62, h], [-1.46, -0.8, 0.8, 1.0]);
    barred(c, h, 1.0, 1.46, 0.17, M.strip);
    kerb(c, h);
    for (const [x, y, r, w] of [[0, 0, 0.56, 0.024], [0, 0, 0.47, 0.01], [0.13, 0.12, 0.2, 0.012], [-0.2, -0.05, 0.13, 0.012], [0.05, -0.24, 0.1, 0.01], [0, 0, 0.05, 0.05]]) c.turned(x, y, [[r, 0.0008, M.brass, 0.7], [r - w * 0.2, 0.0022, M.brass], [Math.max(0, r - w * 0.8), 0.0022, M.brass], [Math.max(0, r - w), 0.0008, M.brass, 0.7]], far ? 14 : low ? 24 : 48);
    made.deckSeal = c.done();
  }

  // A frame, x across the corridor, y up, z along it: a deep cast rib round walls and ceiling, a
  // channel either side of its worn crown with a row of bolts down it, a shoe at each foot and a sill between.
  {
    const c = cast();
    const corners = [[-foot, 0], [-waist[0], waist[1]], [-roof[0], roof[1]], [roof[0], roof[1]], [waist[0], waist[1]], [foot, 0]];
    const path = [];
    corners.forEach((p, i) => {
      const [a, d] = [corners[i - 1], corners[i + 1]];
      if (!a || !d) { path.push(p); return; }
      const cut = 0.16;
      const to = (q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + ((q[0] - p[0]) * cut) / l, p[1] + ((q[1] - p[1]) * cut) / l]; };
      const [s, e] = [to(a), to(d)];
      const n = far ? 1 : low ? 2 : 4;
      for (let k = 0; k <= n; k += 1) { const u = k / n; path.push([0, 1].map((q) => (1 - u) ** 2 * s[q] + 2 * u * (1 - u) * p[q] + u * u * e[q])); }
    });
    const inward = path.map((p, i) => { const [a, d] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]]; const l = Math.hypot(d[0] - a[0], d[1] - a[1]); return [(d[1] - a[1]) / l, -(d[0] - a[0]) / l]; });
    const side = [[0.18, -0.12, M.dull, 0.3], [0.18, 0.05, M.dull, 0.55], [0.168, 0.064, M.edge, 1], [0.128, 0.064, M.bronze, 1], [0.118, 0.052, M.edge, 1], [0.112, 0.018, M.dull, 0.5], [0.066, 0.018, M.dull, 0.4], [0.052, 0.07, M.bronze, 0.7], [0.036, 0.088, M.edge, 1], [0, 0.093, M.bronze, 1]];
    const section = [...side.map(([z, w, m, o]) => [z, w, m, o]), ...side.slice(0, -1).reverse().map(([z, w, m, o]) => [-z, w, m, o])];
    let run = 0;
    const along = path.map((p, i) => (i ? (run += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1])) : 0));
    let around = 0;
    for (let s = 0; s < section.length - 1; s += 1) {
      const [p, q] = [section[s], section[s + 1]];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const at0 = around;
      around += l;
      const [nz, nw] = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
      const m = s < side.length - 1 ? q[2] : p[2];
      const rows = path.map((c0, i) => [p, q].map((e, end) => {
        const n = [inward[i][0] * nw, inward[i][1] * nw, nz];
        return c.vertex([c0[0] + inward[i][0] * e[1], Math.max(i === 0 || i === path.length - 1 ? 0 : -9, c0[1] + inward[i][1] * e[1]), e[0]], n, [at0 + end * l, along[i]], m, e[3] * (0.45 + 0.55 * Math.min(1, c0[1] / 0.5)));
      }));
      for (let i = 0; i < path.length - 1; i += 1) {
        const [[a, b], [d, e]] = [rows[i], rows[i + 1]];
        c.tri(a, b, e);
        c.tri(a, e, d);
      }
    }
    // The bolts, and at each corner a gusset over the channel.
    const bolted = (x, y, n, z, r = 0.013) => {
      const start = [];
      const [t, u] = [[-n[1], n[0]], 0];
      for (const [k, h] of [[1, 0], [0.6, 0.62]]) for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU;
        const [ca, sa] = [Math.cos(a), Math.sin(a)];
        start.push(c.vertex([x + t[0] * ca * r * k + n[0] * r * h, y + t[1] * ca * r * k + n[1] * r * h, z + sa * r * k], [t[0] * ca * (1 - h) + n[0] * (0.4 + h), t[1] * ca * (1 - h) + n[1] * (0.4 + h), sa * (1 - h)], [x + u, y], M.edge, h ? 1 : 0.4));
      }
      for (let i = 0; i < 6; i += 1) {
        const j = (i + 1) % 6;
        c.tri(start[i], start[6 + j], start[j]);
        c.tri(start[i], start[6 + i], start[6 + j]);
        if (i > 1) c.tri(start[6], start[6 + i], start[6 + i - 1]);
      }
    };
    if (!low) for (let i = 0; i < path.length - 1; i += 1) {
      const long = along[i + 1] - along[i];
      if (long < 0.3) continue;
      const n = Math.round(long / 0.3);
      for (let k = 0; k < n; k += 1) {
        const u = (k + 0.5) / n;
        const [x, y] = [0, 1].map((q) => path[i][q] + (path[i + 1][q] - path[i][q]) * u + inward[i][q === 0 ? 0 : 1] * 0);
        const l = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
        const way = [(path[i + 1][1] - path[i][1]) / l, -(path[i + 1][0] - path[i][0]) / l];
        for (const s of [-1, 1]) bolted(x + way[0] * 0.018, y + way[1] * 0.018, way, s * 0.089);
      }
    }
    made.frame = c.done(false);
  }
  {
    const c = cast();
    c.steps(box(-0.18, 0.18, -1.66, 1.66), [[0, -0.02, M.deep, 0.2], [0, 0, M.iron, 0.6], [0.012, 0.0035, M.edge, 1], [0.045, 0.0035, M.bronze, 1], [0.052, 0.0, M.deep, 0.5]], false);
    c.quad([-0.128, -1.6, 0.0], [0.128, -1.6, 0.0], [0.128, 1.6, 0.0], [-0.128, 1.6, 0.0], M.tread, 1);
    if (!low) for (let k = 0; k < 9; k += 1) for (const x of [-0.15, 0.15]) c.turned(x, -1.44 + k * 0.36, [[0.011, 0.0036, M.steel, 0.6], [0.007, 0.0055, M.steel], [0, 0.006, M.steel]], 6);
    made.sill = c.done(false);
  }

  // Cables slung along under a ceiling's corner from frame to frame, x along, y toward the middle, z down
  // from it. Two bunches, hanging differently.
  [['loomA', [[0, 0.07, 0.036, 0.1, M.rubber], [0.07, 0.05, 0.024, 0.16, M.cloth], [0.02, 0.12, 0.028, 0.13, M.rubber], [0.11, 0.1, 0.016, 0.22, M.copper]]], ['loomB', [[0.02, 0.06, 0.046, 0.07, M.rubber], [0.1, 0.08, 0.02, 0.26, M.rubber], [0.06, 0.13, 0.02, 0.11, M.cloth]]]].forEach(([name, lines], n) => {
    const c = cast(0.3);
    lines.forEach(([y, z, r, sag, m], k) => c.pipe(Array.from({ length: 9 }, (_, i) => { const u = i / 8; const x = (u - 0.5) * 2.4; return [x, y + 0.02 * Math.sin(u * 6 + k * 2), z + sag * 4 * u * (1 - u) * (1 + 0.15 * Math.sin(k * 5 + n))]; }), r, m, far ? 4 : low ? 5 : 8, far ? 6 : low ? 8 : 18));
    for (const x of [-1.2]) { c.plate(x - 0.03, x + 0.03, -0.05, 0.17, 0.0, 0.02, M.iron, 0.005, M.steel); }
    made[name] = c.done(false);
  });

  // The coral, x across toward the wall it climbs, y up, z along: a buttress spread over the floor's edge,
  // hugging the wall beside a frame, parting over the vault and growing into it.
  const slope = [[foot + 0.02, -0.06], [1.795, 0.5], [2.02, 1.1], [1.835, 1.7], [1.6, 2.28], [1.33, 2.8]];
  const off = (c0) => new THREE.Vector3(c0.y < 0.9 ? -0.9 : c0.y < 1.3 ? -1 : c0.y < 2.7 ? -0.94 : -0.35, c0.y < 0.9 ? 0.35 : c0.y < 1.3 ? 0 : c0.y < 2.7 ? -0.34 : -0.94, 0);
  // A limb that has reached the ceiling runs on along it, thinning, half sunk in it, and goes in, clear of the lamps.
  const creep = (points) => {
    if (points.at(-1)[1] < 3.2) return points;
    const [p, q] = [points.at(-3), points.at(-2)];
    const l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1;
    const way = [(q[0] - p[0]) / l, (q[2] - p[2]) / l];
    const on = (d, y, bend) => {
      const [x, z] = [q[0] + way[0] * d - way[1] * bend, q[2] + way[1] * d + way[0] * bend];
      const lamp = [0, z > 0 ? 1.0 : -1.48];
      const off = Math.hypot(x - lamp[0], z - lamp[1]);
      const k = Math.max(1, 0.64 / off);
      return [lamp[0] + (x - lamp[0]) * k, y, lamp[1] + (z - lamp[1]) * k];
    };
    return [...points.slice(0, -2), on(0, 2.995, 0), on(0.14, 3.03, 0.015), on(0.28, 3.06, 0.05), on(0.36, 3.12, 0.08), on(0.4, 3.22, 0.1)];
  };
  const grow = (name, seed, trunk, limbs, roots) => {
    const c = cast();
    trunk = creep(trunk);
    limbs = limbs.map(([points, ...girth]) => [creep(points), ...girth]);
    c.coral(trunk.map(([x, y, z]) => [x, y, z]), [[0.17, 0.09], [0.16, 0.1], [0.155, 0.13], [0.145, 0.125], [0.15, 0.14], [0.13, 0.12], [0.1, 0.09], [0.07, 0.055], [0.04, 0.034]], { segs: far ? 12 : low ? 16 : 36, sides: far ? 6 : low ? 8 : 15, seed, root: 0.42, end: 0, away: off });
    c.crust([foot + 0.05, 0.0, trunk[0][2]], [-0.25, 1, 0], 0.27, seed + 2, M.root);
    limbs.forEach(([points, g0, g1], k) => c.coral(points, [[g0, g0 * 0.85], [g0 * 0.85, g0 * 0.74], [g1 * 1.25, g1], [0.032, 0.027]], { segs: far ? 6 : low ? 9 : 22, sides: far ? 5 : low ? 6 : 11, seed: seed + k * 2.7 + 1, root: 0.1, end: 0, away: off }));
    if (!low) roots.forEach(([points, g], k) => c.coral(points, [[g, g * 0.8], [g * 0.6, g * 0.5], [g * 0.25, g * 0.22]], { segs: 10, sides: 7, seed: seed + k * 1.3 + 5, root: 0.1, end: 0, m: M.root, away: off }));
    made[name] = c.done(false);
  };
  const S = slope;
  grow('coralA', 1.3, [[S[0][0], S[0][1], 0.03], [S[1][0], S[1][1], -0.01], [S[2][0], S[2][1], 0.02], [S[3][0], S[3][1], 0.0], [S[4][0], S[4][1], 0.04], [1.26, 2.76, 0.08], [0.92, 2.94, 0.13], [0.56, 3.0, 0.16], [0.27, 3.03, 0.22], [0.27, 3.26, 0.22]], [
    [[[1.74, 1.96, 0.02], [1.5, 2.4, 0.18], [1.22, 2.76, 0.36], [0.98, 2.95, 0.5], [0.8, 3.03, 0.6], [0.8, 3.26, 0.6]], 0.11, 0.06],
    [[[1.44, 2.55, 0.06], [1.14, 2.84, -0.1], [0.84, 2.97, -0.27], [0.61, 3.03, -0.41], [0.61, 3.26, -0.41]], 0.09, 0.055],
    [[[1.92, 1.45, 0.05], [1.85, 1.72, 0.2], [1.74, 2.05, 0.36], [1.645, 2.34, 0.46], [1.565, 2.56, 0.5], [1.53, 2.72, 0.5]], 0.07, 0.034],
    [[[0.72, 2.98, 0.15], [0.52, 2.99, 0.3], [0.34, 3.03, 0.46], [0.34, 3.26, 0.46]], 0.06, 0.04],
  ], [[[[1.7, 0.18, 0.08], [1.63, 0.05, 0.3], [1.58, 0.0, 0.52], [1.6, -0.03, 0.7]], 0.075], [[[1.7, 0.16, -0.06], [1.64, 0.05, -0.24], [1.6, -0.03, -0.42]], 0.065], [[[1.76, 0.4, 0.08], [1.8, 0.46, 0.28], [1.9, 0.72, 0.44], [1.99, 0.95, 0.52]], 0.05]]);
  grow('coralB', 4.1, [[S[0][0], S[0][1], -0.04], [S[1][0], S[1][1], 0.03], [S[2][0], S[2][1], -0.02], [S[3][0], S[3][1], 0.05], [S[4][0], S[4][1], 0.0], [1.22, 2.77, -0.06], [0.74, 2.93, -0.03], [0.1, 2.93, 0.04], [-0.5, 2.97, 0.08], [-0.86, 3.03, 0.11], [-0.86, 3.26, 0.11]], [
    [[[1.62, 2.18, 0.0], [1.34, 2.62, 0.2], [1.06, 2.86, 0.38], [0.86, 2.98, 0.5], [0.7, 3.03, 0.6], [0.7, 3.26, 0.6]], 0.105, 0.06],
    [[[0.66, 2.94, -0.03], [0.38, 2.95, -0.18], [0.14, 3.0, -0.34], [0.02, 3.03, -0.44], [0.02, 3.26, -0.44]], 0.08, 0.05],
    [[[-0.12, 2.94, 0.05], [-0.36, 2.96, 0.2], [-0.58, 3.03, 0.36], [-0.58, 3.26, 0.36]], 0.065, 0.045],
  ], [[[[1.7, 0.2, -0.08], [1.62, 0.06, -0.3], [1.57, 0.0, -0.55], [1.6, -0.03, -0.75]], 0.08], [[[1.7, 0.16, 0.08], [1.63, 0.04, 0.28], [1.62, -0.03, 0.46]], 0.06], [[[1.84, 0.62, -0.05], [1.93, 0.86, -0.24], [2.0, 1.06, -0.36], [1.93, 1.36, -0.45]], 0.05]]);
  // Slighter: a climber that has only reached the ceiling's corner, and its tendrils.
  {
    const c = cast();
    c.coral([[foot + 0.05, -0.05, 0], [1.82, 0.5, 0.06], [2.03, 1.1, 0.0], [1.85, 1.7, 0.08], [1.64, 2.28, 0.02], [1.42, 2.76, 0.1], [1.18, 2.97, 0.15], [1.0, 3.03, 0.2], [0.9, 3.1, 0.25], [0.87, 3.2, 0.27]], [[0.1, 0.07], [0.085, 0.075], [0.08, 0.08], [0.07, 0.07], [0.05, 0.045], [0.034, 0.03]], { segs: low ? 12 : 28, sides: low ? 7 : 11, seed: 7.7, root: 0.6, end: 0, away: off });
    c.crust([foot + 0.06, 0.0, 0], [-0.25, 1, 0], 0.2, 9, M.root);
    for (const [points, g] of [[[[1.95, 1.35, 0.04], [1.8, 1.74, 0.24], [1.66, 2.14, 0.36], [1.6, 2.4, 0.42]], 0.05], [[[1.72, 2.05, 0.05], [1.5, 2.5, -0.14], [1.36, 2.78, -0.24], [1.2, 2.98, -0.3], [1.1, 3.08, -0.33], [1.07, 3.2, -0.34]], 0.045], [[[1.86, 0.62, 0.06], [1.95, 0.88, 0.28], [2.02, 1.12, 0.4], [1.96, 1.32, 0.5]], 0.04]]) c.coral(points, [[g, g * 0.85], [g * 0.7, g * 0.6], [0.02, 0.017]], { segs: low ? 7 : 14, sides: low ? 5 : 8, seed: 3 + g * 90, root: 0.1, end: 0, away: off });
    made.coralC = c.done(false);
  }

  // One roundel by itself, a metre from its middle to a corner, to be set at any size on a face built in place.
  {
    const c = cast();
    c.roundel(0, 0, 1, 0, 0.26, { sides: small, bolts: false });
    made.boss = c.done(false);
    // The same for overhead, out of reach: its setting, its brass and its glass.
    const d = cast();
    const g = look('#FFFFFF', 0, 0.9, 1);
    d.turned(0, 0, [[1, 0, M.bronze, 0.35, 1], [0.95, 0.26, M.edge, 0.9, 1], ...(far ? [] : [[0.76, 0.26, M.bronze, 1]]), [0.66, 0.28, M.brass, 1], [0.58, 0.05, M.brass, 0.7]], low ? 12 : 18);
    d.turned(0, 0, [[0.58, 0.04, g, 0.6, 0, 0.56, 0.4], ...(far ? [] : [[0.3, 0.15, g, 1, 0, 0.56, 0.4]]), [0, 0.17, g, 1, 0, 0.56, 0.4]], low ? 12 : 18);
    d.lenses.push([0, 0, 0.06, 0.56]);
    made.bossHigh = d.done(false);
  }

  // A plain far-off roundel for the walls of the shaft, a dozen metres from any eye.
  {
    const c = cast();
    const g = look('#FFFFFF', 0, 0.9, 1);
    c.turned(0, 0, [[0.76, -0.04, M.bronze, 0.4, 1], [0.7, 0.1, M.edge, 0.9, 1], [0.42, 0.0, M.brass, 0.8]], 12);
    c.turned(0, 0, [[0.42, 0.0, g, 1, 0, 0.42, 0.4], [0, 0.06, g, 1, 0, 0.42, 0.4]], 12);
    c.lenses.push([0, 0, 0.02, 0.42]);
    made.farRoundel = c.done(false);
  }
  return made;
}
