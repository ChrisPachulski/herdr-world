// What the console is cast from: turned, plated, bent and coiled pieces laid one by one into a single
// mesh, each point carrying its metal's colour and how open it lies to the light ('ink'), and how
// metallic, how polished, what kind of stuff it is and one number of its own ('trait'), as light.js
// reads them. Lengths are in metres of whatever frame it is given; +y is out of the face.
import { THREE } from '../../../../storyboard/rig.js';
import { known, once } from '../once.js';

export const TAU = Math.PI * 2;
export const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const mix = (a, b, p) => a + (b - a) * p;

// The kinds of stuff: metal, paint, wood and rubber alike; a lamp's jewel; a plain light; a face drawn in
// the atlas; solid glass over a picture; cream paint gone to crackle.
export const KIND = { stuff: 0, jewel: 1, light: 2, face: 3, glass: 4, cream: 5 };
export const look = (color, metal, gloss, kind = 0, own = 0) => {
  const c = new THREE.Color(color);
  return { ink: [c.r, c.g, c.b], metal, gloss, kind, own };
};
// The corridors' metals (areas/halls/shapes.js), and what else lies on a console.
export const M = {
  deep: look('#2C231B', 0.45, 0.25),
  bronze: look('#8E6A40', 0.78, 0.6),
  dull: look('#6A543A', 0.55, 0.34),
  plate: look('#8C8A84', 0.9, 0.8),
  edge: look('#D8AE70', 0.88, 0.76),
  brass: look('#D9B266', 0.93, 0.86),
  gilt: look('#F0D190', 0.95, 0.93),
  iron: look('#3E3A36', 0.6, 0.45),
  black: look('#1E1B1A', 0.15, 0.74),
  steel: look('#A09A8E', 0.88, 0.82),
  chrome: look('#D6D8D6', 0.96, 0.95),
  copper: look('#C4733F', 0.88, 0.72),
  rubber: look('#211D1A', 0.03, 0.44),
  ivory: look('#E8DAB6', 0.0, 0.66),
  bone: look('#CDBB92', 0.0, 0.5),
  red: look('#9E1B12', 0.05, 0.78),
  oxblood: look('#5E140E', 0.05, 0.66),
  yellow: look('#E0B838', 0.05, 0.78),
  green: look('#235C34', 0.05, 0.7),
  blue: look('#1E3F74', 0.25, 0.74),
  wood: look('#7A4622', 0.02, 0.56),
  dark: look('#4A2612', 0.02, 0.62),
  pale: look('#B98A54', 0.02, 0.4),
  cork: look('#B08A5C', 0.0, 0.1),
  leather: look('#C9B48C', 0.0, 0.4),
  thread: look('#B9A074', 0.0, 0.14),
  cloth: look('#6E2A1E', 0.0, 0.2),
  board: look('#1F4A30', 0.1, 0.5),
  paper: look('#F2E27A', 0.0, 0.08),
  skin: look('#D9A98C', 0.0, 0.5),
  cream: look('#E4D6B4', 0.0, 0.5, KIND.cream),
  coral: look('#CFBA98', 0, 0.2),
  root: look('#A88A60', 0, 0.14),
  tint: look('#FFFFFF', 0.05, 0.78),                // takes the colour its copy is given
};
export const lit = (color, power = 1) => { const m = look(color, 0, 0.8, KIND.light); return { ...m, ink: m.ink.map((v) => v * power) }; };
export const jewel = (color) => look(color, 0, 0.9, KIND.jewel);
// Ribbed or knurled: so many ribs to the metre along the piece.
export const ribbed = (m, perMetre) => ({ ...m, own: perMetre });
// Solid glass: 'pattern' what lies in its foot, 0 to 5 (light.js), 'seed' its own number below 1, 'r' its
// radius as it stands in the room.
export const solid = (color, pattern, seed, r) => ({ ...look(color, 0, seed, KIND.glass), own: pattern + r });

///////////////
// Outlines, [x, z] seen from above
///////////////

// Every corner of an outline rounded: 'r' one radius, or one to a corner.
export function rounded(points, r = 0.01, n = 4) {
  const out = [];
  points.forEach((b, i) => {
    const a = points[(i + points.length - 1) % points.length];
    const c = points[(i + 1) % points.length];
    const [u, v] = [[a[0] - b[0], a[1] - b[1]], [c[0] - b[0], c[1] - b[1]]];
    const [lu, lv] = [Math.hypot(...u), Math.hypot(...v)];
    const d = Math.min(b[2] ?? r, lu * 0.48, lv * 0.48);
    const p = [b[0] + (u[0] / lu) * d, b[1] + (u[1] / lu) * d];
    const q = [b[0] + (v[0] / lv) * d, b[1] + (v[1] / lv) * d];
    for (let k = 0; k <= n; k += 1) {
      const t = k / n;
      out.push([(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * b[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * b[1] + t * t * q[1]]);
    }
  });
  return out;
}
export const rect = (w, h, r = 0.004, n = 3) => rounded([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r, n);
export const circle = (r, n = 24, spin = 0) => Array.from({ length: n }, (_, i) => [r * Math.sin(spin + (i / n) * TAU), r * Math.cos(spin + (i / n) * TAU)]);
const area = (p) => p.reduce((sum, [x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return sum + x * v - u * z; }, 0) / 2;
const wound = (p) => (area(p) > 0 ? [...p].reverse() : p);
const inward = (p) => p.map((a, i) => { const b = p[(i + 1) % p.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
// An outline moved in by d (out, below 0), each corner on the line between its two sides.
export function inset(points, d) {
  const p = wound(points);
  const n = inward(p);
  return p.map(([x, z], i) => {
    const [a, b] = [n[(i + p.length - 1) % p.length], n[i]];
    const k = d / Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]);
    return [x + (a[0] + b[0]) * k, z + (a[1] + b[1]) * k];
  });
}

///////////////
// The forge
///////////////

const E = new THREE.Euler();
const Q = new THREE.Quaternion();
const A = new THREE.Vector3();
const S = new THREE.Vector3();
// How far the light cast of a piece may stray from its full one, in metres: under a pixel from where it is
// first drawn (console.js FULL, LIGHT): the second is for across the room.
const STRAYS = [0.0013, 0.0042];
// Which of a row of points, each a list of numbers, a line within 'most' of them all must keep; 'must' says more that it may not lose.
function kept(points, most, must = () => false) {
  const keep = points.map((_, i) => i === 0 || i === points.length - 1 || must(i));
  const part = (a, b) => {
    if (b - a < 2) return;
    const [p, q] = [points[a], points[b]];
    const way = q.map((v, i) => v - p[i]);
    const long = way.reduce((sum, v) => sum + v * v, 0);
    let [worst, at] = [0, 0];
    for (let i = a + 1; i < b; i += 1) {
      const off = points[i].map((v, j) => v - p[j]);
      const u = long > 1e-18 ? Math.max(0, Math.min(1, off.reduce((sum, v, j) => sum + v * way[j], 0) / long)) : 0;
      const d = Math.hypot(...off.map((v, j) => v - way[j] * u));
      if (d > worst) [worst, at] = [d, i];
    }
    if (worst > most) { keep[at] = true; part(a, at); part(at, b); }
  };
  let last = 0;
  for (let i = 1; i < points.length; i += 1) if (keep[i]) { part(last, i); last = i; }
  return keep.flatMap((yes, i) => (yes ? [i] : []));
}
// The same for a closed outline: at least three of its corners.
function corners(outline, most) {
  const far = outline.reduce((best, p, i) => (Math.hypot(p[0] - outline[0][0], p[1] - outline[0][1]) > Math.hypot(outline[best][0] - outline[0][0], outline[best][1] - outline[0][1]) ? i : best), 0);
  const got = kept([...outline, outline[0]], most, (i) => i === far).filter((i) => i < outline.length);
  return got.length > 2 ? got : [0, Math.floor(outline.length / 3), Math.floor((outline.length * 2) / 3)];
}
// 'name' is what it is kept by, where what is drawn is the same in every build: a second build draws the first one's (once.js).
export function forge(base = new THREE.Matrix4(), name = null) {
  if (known(name)) return again(known(name));
  const [P, N, U, I, T] = [[], [], [], [], []];
  // Its faces, in full and in the light cast, which share their points; apart for each part it is made in (as()).
  const heaps = new Map([['', [[], ...STRAYS.map(() => [])]]]);
  let heap = heaps.get('');
  let [X] = heap;
  let quiet = false;                                  // while what is laid down is for the full cast only
  const scale = () => Math.cbrt(Math.abs(m.determinant()));
  // How many sides the light cast gives something round, r across to its edge in this frame.
  const few = (r, sides, stray) => Math.min(sides, Math.max(4, Math.ceil(Math.PI / Math.acos(1 - Math.min(0.5, stray / Math.max(r * scale(), 1e-6))))));
  const spread = (n, sides) => Array.from({ length: n + 1 }, (_, i) => Math.round((i * sides) / n));
  // 'draw' the faces of each light cast: how far it may stray, and what lays a face in it.
  const each = (draw) => STRAYS.forEach((stray, k) => { const into = heap[k + 1]; draw(stray, (a, b, c) => { into.push(a, b, c); }, k); });
  let m = base.clone();
  let nm = new THREE.Matrix3().getNormalMatrix(m);
  let grain = 0.13;
  let shade = 1;
  const v = new THREE.Vector3();
  // How many sides a round thing needs before the eye, half a metre off, sees no corner in it.
  const enough = (r, share = 1) => Math.max(5, Math.ceil(112 * Math.sqrt(r * Math.cbrt(Math.abs(m.determinant()))) * share));
  const f = {
    get count() { let sum = 0; for (const [x] of heaps.values()) sum += x.length / 3; return sum; },
    // What 'draw' makes belongs to the part 'name', which is a mesh of its own.
    as(name, draw) {
      const was = heap;
      if (!heaps.has(name)) heaps.set(name, [[], ...STRAYS.map(() => [])]);
      heap = heaps.get(name);
      [X] = heap;
      draw(f);
      heap = was;
      [X] = heap;
    },
    vertex(p, q, uv, k, open = 1) {
      v.set(p[0], p[1], p[2]).applyMatrix4(m);
      P.push(v.x, v.y, v.z);
      v.set(q[0], q[1], q[2]).applyMatrix3(nm).normalize();
      N.push(v.x, v.y, v.z);
      if (k.kind === KIND.face) U.push(uv[0], uv[1]);
      else U.push(uv[0] + grain * 3.7, uv[1] + grain * 7.1);
      I.push(k.ink[0], k.ink[1], k.ink[2], open * shade);
      T.push(k.metal, k.gloss, k.kind, k.own ?? 0);
      return P.length / 3 - 1;
    },
    tri(a, b, c) { X.push(a, b, c); if (!quiet) for (let k = 1; k < heap.length; k += 1) heap[k].push(a, b, c); },
    // For a shape with a light cast of its own: what 'whole' draws goes to the full one only, and 'light(stray, lay, few)' lays the faces of each other.
    twice(whole, light) { quiet = true; whole(); quiet = false; each((stray, lay) => light(stray, lay, (r, sides) => few(r, sides, stray))); },
    // Draw something in a frame of its own: where, turned how (x, then y, then z as three has it), how large.
    at(x, y, z, turn, size, draw) {
      const kept = [m, nm, grain];
      const s = typeof size === 'number' ? [size, size, size] : size ?? [1, 1, 1];
      m = m.clone().multiply(new THREE.Matrix4().compose(A.set(x, y, z), Q.setFromEuler(E.set(...(turn ?? [0, 0, 0]))), S.set(...s)));
      nm = new THREE.Matrix3().getNormalMatrix(m);
      grain = hash(x * 31.7 + y * 17.3 + z * 23.9 + grain);
      draw(f);
      [m, nm, grain] = kept;
      return f;
    },
    under(matrix, draw) {
      const kept = [m, nm];
      m = m.clone().multiply(matrix);
      nm = new THREE.Matrix3().getNormalMatrix(m);
      draw(f);
      [m, nm] = kept;
      return f;
    },
    // Everything drawn meanwhile lies this much in the shade.
    shaded(k, draw) { const was = shade; shade *= k; draw(f); shade = was; },
    quad(a, b, c, d, k, open = 1) {
      const e = [0, 1, 2].map((i) => c[i] - a[i]);
      const g = [0, 1, 2].map((i) => d[i] - b[i]);
      const n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
      const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
      const o = Array.isArray(open) ? open : [open, open, open, open];
      const i = [[a, 0, 0], [b, w, 0], [c, w, h], [d, 0, h]].map(([p, x, y], j) => f.vertex(p, n, [x, y], k, o[j]));
      X.push(i[0], i[1], i[2], i[0], i[2], i[3]);
      const [most, least] = [Math.max(w, h) * scale(), Math.min(w, h) * scale()];
      if (!quiet) each((stray, lay) => {
        if (most < stray * 2.3 || least < stray * 0.55) return;
        lay(i[0], i[1], i[2]);
        lay(i[0], i[2], i[3]);
      });
      return i;
    },
    // Something turned about y: 'profile' [r, y, metal, open] from its foot up its outside and in over its
    // top, each stretch in the metal it ends in; corners sharper than 'soft' stay sharp.
    turned(profile, metal, sides = 24, { soft = 0.6, from = 0, to = TAU, girth = null } = {}) {
      const list = profile.map((p) => [p[0], p[1], p[2] ?? metal, p[3] ?? 1]);
      // A knob or a ball of some size (soft 1) is seen by its outline, and has more.
      const wideAt = Math.max(...list.map((p) => p[0]));
      if (list.length > 2) sides = Math.min(soft === 1 && wideAt > 0.014 ? Math.max(sides, 30) : sides, enough(wideAt, ((to - from) / TAU) * (soft === 1 && wideAt > 0.014 ? 2 : 1)));
      const seg = [];
      for (let s = 0; s < list.length - 1; s += 1) {
        const [dr, dy] = [list[s + 1][0] - list[s][0], list[s + 1][1] - list[s][1]];
        const l = Math.hypot(dr, dy) || 1e-9;
        seg.push([dy / l, -dr / l, l]);
      }
      const joined = (a, b) => {
        if (!a || !b || a[0] * b[0] + a[1] * b[1] < Math.cos(soft)) return null;
        const l = Math.hypot(a[0] + b[0], a[1] + b[1]);
        return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
      };
      let run = 0;
      const all = [];
      quiet = true;
      seg.forEach((n, s) => {
        const [p, q] = [list[s], list[s + 1]];
        const n0 = joined(seg[s - 1], n) ?? n;
        const n1 = joined(n, seg[s + 1]) ?? n;
        const wide = girth ?? Math.max(p[0], q[0]);
        const rows = [];
        for (let i = 0; i <= sides; i += 1) {
          const a = from + (i / sides) * (to - from);
          const [sin, cos] = [Math.sin(a), Math.cos(a)];
          rows.push([
            f.vertex([p[0] * sin, p[1], p[0] * cos], [n0[0] * sin, n0[1], n0[0] * cos], [a * wide, run], q[2], p[3]),
            f.vertex([q[0] * sin, q[1], q[0] * cos], [n1[0] * sin, n1[1], n1[0] * cos], [a * wide, run + n[2]], q[2], q[3]),
          ]);
        }
        run += n[2];
        for (let i = 0; i < sides; i += 1) {
          const [[a, c], [b, d]] = [rows[i], rows[i + 1]];
          if (p[0] > 1e-6) f.tri(a, b, c);
          if (q[0] > 1e-6) f.tri(b, d, c);
        }
        all.push(rows);
      });
      quiet = false;
      const most = Math.max(...list.map((p) => p[0]));
      const size = scale();
      // (Crackle is laid by each band's own girth, so of cream paint every band is kept while one can see it.)
      const crazed = (i) => list[i][2].kind === KIND.cream || list[i + 1][2].kind === KIND.cream;
      each((stray, lay, nth) => {
        if (most * size < stray * 1.25) return;
// A run of one colour, and a run that lies one way, each keep both their ends if they are long enough to
        // be seen: or they would take the next one's colour, or shine all over as their own bevelled edge does.
        const ends = new Set();
        const lies = (a, b) => seg[a][0] * seg[b][0] + seg[a][1] * seg[b][1] > 0.75;
        for (const same of [(a, b) => lies(a, b) && list[b + 1][2].ink === list[a + 1][2].ink, lies]) for (let a = 0; a < seg.length;) {
          let b = a;
          let sum = 0;
          while (b < seg.length && same(a, b)) { sum += seg[b][2]; b += 1; }
          if (sum * size > stray * 2.5) { ends.add(a); ends.add(b); }
          a = b;
        }
        const band = (i) => ends.has(i);
        const lines = kept(list.map((p) => [p[0], p[1]]), stray / size, (i) => i > 0 && i < seg.length && (band(i) || (nth === 0 && crazed(i))));
        const round = spread(Math.max((to - from) / TAU > 0.99 ? 4 : 1, Math.ceil(few(most, sides * (TAU / (to - from)), stray) * ((to - from) / TAU))), sides);
        for (let k = 0; k + 1 < lines.length; k += 1) {
          const [low, high] = [all[lines[k]], all[lines[k + 1] - 1]];
          const [p, q] = [list[lines[k]], list[lines[k + 1]]];
          for (let i = 0; i + 1 < round.length; i += 1) {
            const [a, b, c, d] = [low[round[i]][0], low[round[i + 1]][0], high[round[i]][1], high[round[i + 1]][1]];
            if (p[0] > 1e-6) lay(a, b, c);
            if (q[0] > 1e-6) lay(b, d, c);
          }
        }
      });
      return f;
    },
    cyl(r0, r1, y0, y1, k, sides = 16, bevel = 0) {
      const b = Math.min(bevel, Math.abs(y1 - y0) / 2);
      return f.turned(b ? [[0, y0, k, 0.4], [r0, y0, k, 0.4], [r1, y1 - b, k], [r1 - b, y1, k], [0, y1, k]] : [[0, y0, k, 0.4], [r0, y0, k, 0.5], [r1, y1, k], [0, y1, k]], k, sides);
    },
    // A ball, or the part of one from latitude 'low' (-PI/2 its foot) to its top; 'tall' how much it is drawn out.
    ball(r, k, sides = 18, { low = -Math.PI / 2, high = Math.PI / 2, tall = 1, steps = Math.max(4, Math.round((sides / 2) * ((high - low) / Math.PI))) } = {}) {
      return f.turned(Array.from({ length: steps + 1 }, (_, i) => { const a = low + ((high - low) * i) / steps; return [Math.max(0, r * Math.cos(a)), r * tall * Math.sin(a), k, 0.75 + 0.25 * Math.sin(a)]; }), k, sides, { soft: 3 });
    },
    // A ring of round bar lying flat, R to its middle; part of one from a0 to a1.
    ring(R, r, k, sides = 32, round = 8, a0 = 0, a1 = TAU) {
      return f.turned(Array.from({ length: round + 1 }, (_, i) => { const a = (i / round) * TAU - Math.PI / 2; return [R + r * Math.cos(a), r * Math.sin(a), k, 0.7 + 0.3 * Math.sin(a)]; }), k, sides, { soft: 3, from: a0, to: a1 });
    },
    // A plate of any outline from y0 up to y1, its upper edge bevelled and rubbed bright. 'top' false leaves it open.
    plate(points, y0, y1, k, { bevel = 0.0015, edge = null, top = true, open = 1 } = {}) {
      const p = wound(points);
      const rows = [[p, y0, k, 0.42 * open], [p, y1 - bevel, k, 0.9 * open], [inset(p, bevel), y1, edge ?? k, open]];
      let run = 0;
      const all = [[], []];
      const kept_ = STRAYS.map((stray) => corners(p, stray / scale()));
      quiet = true;
      for (let s = 0; s < (bevel > 0 ? 2 : 1); s += 1) {
        const [[a, ya, , oa], [b, yb, metal, ob]] = [rows[s], rows[s + 1]];
        const slope = s === 0 ? 0 : 0.7;
        const out = inward(p).map(([x, z]) => [-x, -z]);
        const count = p.length;
        run = 0;
        for (let i = 0; i < count; i += 1) {
          const j = (i + 1) % count;
          const n = out[i];
          const [n0, n1] = [out[(i + count - 1) % count], out[j]];
          const soft = (q) => (q[0] * n[0] + q[1] * n[1] > 0.7 ? [q[0] + n[0], q[1] + n[1]] : n);
          const [na, nb] = [soft(n0), soft(n1)].map(([x, z]) => { const l = Math.hypot(x, z); return [(x / l) * (1 - slope * 0.3), slope, (z / l) * (1 - slope * 0.3)]; });
          const w = Math.hypot(p[j][0] - p[i][0], p[j][1] - p[i][1]);
          const ids = [
            f.vertex([a[i][0], ya, a[i][1]], na, [run, ya], metal, oa), f.vertex([a[j][0], ya, a[j][1]], nb, [run + w, ya], metal, oa),
            f.vertex([b[i][0], yb, b[i][1]], na, [run, yb], metal, ob), f.vertex([b[j][0], yb, b[j][1]], nb, [run + w, yb], metal, ob),
          ];
          run += w;
          all[s].push(ids);
          f.tri(ids[0], ids[1], ids[2]);
          f.tri(ids[1], ids[3], ids[2]);
        }
      }
      quiet = false;
      // In the light cast its sides go straight up to its face, the bevel left out if it is a fine one.
      each((stray, lay, nth) => {
        const K = kept_[nth];
        const wide = bevel * scale() > stray * 1.4;
        if (Math.abs(y1 - y0) * scale() > stray * 0.85) K.forEach((i, n) => {
          const j = (K[(n + 1) % K.length] + p.length - 1) % p.length;
          for (const [low, high] of bevel <= 0 ? [[0, 0]] : wide ? [[0, 0], [1, 1]] : [[0, 1]]) {
            const [a, b, c, d] = [all[low][i][0], all[low][j][1], all[high][i][2], all[high][j][3]];
            lay(a, b, c);
            lay(b, d, c);
          }
        });
      });
      if (top) f.sheet(bevel > 0 ? rows[2][0] : p, y1, k, open, kept_);
      return f;
    },
    // A flat face of any outline at height y.
    sheet(points, y, k, open = 1, kept_ = null) {
      const p = wound(points);
      const ids = p.map(([x, z]) => f.vertex([x, y, z], [0, 1, 0], [x, z], k, open));
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(p.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
        const turn = (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[c][0] - p[a][0]) * (p[b][1] - p[a][1]);
        if (turn < 0) X.push(ids[a], ids[b], ids[c]);
        else X.push(ids[a], ids[c], ids[b]);
      }
      const across = Math.max(...p.map(([x, z]) => Math.hypot(x - p[0][0], z - p[0][1]))) * scale();
      if (quiet) return;
      each((stray, lay, nth) => {
        if (across < stray * 1.9) return;
        const K = kept_?.[nth] ?? corners(p, stray / scale());
        const some = K.map((i) => p[i]);
        for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(some.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
          const turn = (some[b][0] - some[a][0]) * (some[c][1] - some[a][1]) - (some[c][0] - some[a][0]) * (some[b][1] - some[a][1]);
          lay(...(turn < 0 ? [a, b, c] : [a, c, b]).map((i) => ids[K[i]]));
        }
      });
    },
    // A block with all its upper edges eased, its foot at y 0.
    block(w, h, d, k, { r = 0.003, bevel = 0.002, edge = null } = {}) { return f.plate(rect(w, d, r, 2), 0, h, k, { bevel, edge }); },
    // Outlines of as many corners each, laid one over another: [points, y, metal, open], from the first up to the last.
    loft(loops) {
      const list = loops.map(([p, ...rest]) => [wound(p), ...rest]);
      const all = [];
      quiet = true;
      for (let s = 0; s < list.length - 1; s += 1) {
        const [[a, ya, , oa = 1], [b, yb, k, ob = 1]] = [list[s], list[s + 1]];
        all.push(a.map((_, i) => { const j = (i + 1) % a.length; return f.quad([a[i][0], ya, a[i][1]], [a[j][0], ya, a[j][1]], [b[j][0], yb, b[j][1]], [b[i][0], yb, b[i][1]], k, [oa, oa, ob, ob]); }));
      }
      quiet = false;
      const third = Math.floor(list[0][0].length / 3);
      const widest = list.reduce((best, one) => (Math.abs(area(one[0])) > Math.abs(area(best[0])) ? one : best))[0];
      each((stray, lay) => {
        const K = corners(widest, stray / scale());
        const lines = kept(list.map(([p, y]) => [y, ...p[0], ...p[third]]), stray / scale());
        for (let n = 0; n + 1 < lines.length; n += 1) K.forEach((i, q) => {
          const j = (K[(q + 1) % K.length] + all[0].length - 1) % all[0].length;
          const [low, high] = [all[lines[n]], all[lines[n + 1] - 1]];
          lay(low[i][0], low[j][1], high[j][2]);
          lay(low[i][0], high[j][2], high[i][3]);
        });
      });
      return f;
    },
    // A bar or a cable along 'points', smooth through them; 'r' its girth, or a rule for it along its length.
    pipe(points, r, k, { sides = 8, segs = points.length * 5, ends = true, squash = 1 } = {}) {
      sides = Math.min(sides, enough(typeof r === 'function' ? Math.max(r(0), r(0.5), r(1)) : r));
      const straight = points.length === 2;
      const curve = straight ? new THREE.LineCurve3(new THREE.Vector3(...points[0]), new THREE.Vector3(...points[1])) : new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
      const n = straight ? (typeof r === 'function' ? segs : 1) : segs;
      const long = curve.getLength();
      let side = null;
      const girth = (u) => (typeof r === 'function' ? r(u) : r);
      const rows = Array.from({ length: n + 1 }, (_, i) => {
        const c = curve.getPointAt(i / n);
        const way = curve.getTangentAt(i / n);
        side = side ? side.clone().addScaledVector(way, -side.dot(way)).normalize() : new THREE.Vector3(...(Math.abs(way.y) < 0.9 ? [0, 1, 0] : [1, 0, 0])).cross(way).normalize();
        const up = way.clone().cross(side);
        const wide = girth(i / n);
        return { c, way, row: Array.from({ length: sides + 1 }, (_2, j) => {
          const a = (j / sides) * TAU;
          const d = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a) * squash);
          return f.vertex([c.x + d.x * wide, c.y + d.y * wide, c.z + d.z * wide], [d.x, d.y, d.z], [a * wide, (i / n) * long], k, 0.72 + 0.28 * d.y);
        }) };
      });
      const web = (lay, lines, round) => { for (let i = 0; i + 1 < lines.length; i += 1) for (let j = 0; j + 1 < round.length; j += 1) {
        const [a, b, c, d] = [rows[lines[i]].row[round[j]], rows[lines[i]].row[round[j + 1]], rows[lines[i + 1]].row[round[j + 1]], rows[lines[i + 1]].row[round[j]]];
        lay(a, b, c);
        lay(a, c, d);
      } };
      web((a, b, c) => X.push(a, b, c), spread(n, n), spread(sides, sides));
      const widest = typeof r === 'function' ? Math.max(r(0), r(0.5), r(1)) : r;
      const casts = [[(a, b, c) => X.push(a, b, c), spread(sides, sides)]];
      const centres = rows.map(({ c }, i) => [c.x, c.y, c.z, girth(i / n)]);
      if (!quiet) each((stray, lay) => {
        const thick = widest * scale();
        if (thick < stray * 0.505) return;            // a hair, lost from any way off
        const round = spread(thick < stray * 1.7 ? Math.min(3, sides) : few(widest, sides, stray), sides);
        web(lay, kept(centres, stray / scale()), round);
        casts.push([lay, round]);
      });
      if (ends) for (const [end, s] of [[rows[0], -1], [rows[n], 1]]) {
        const way = [end.way.x * s, end.way.y * s, end.way.z * s];
        const mid = f.vertex([end.c.x, end.c.y, end.c.z], way, [0, 0], k, 0.8);
        const rim = end.row.map((id) => { const o = id * 3; const q = new THREE.Vector3(P[o], P[o + 1], P[o + 2]).applyMatrix4(m.clone().invert()); return f.vertex([q.x, q.y, q.z], way, [q.x, q.z], k, 0.8); });
        for (const [lay, at] of casts) for (let j = 0; j + 1 < at.length; j += 1) lay(mid, rim[s > 0 ? at[j] : at[j + 1]], rim[s > 0 ? at[j + 1] : at[j]]);
      }
      return f;
    },
    // A wire wound from a to b: 'turns' loops R from the line between them.
    coil(a, b, turns, R, r, k, { sides = 6, per = 14, swell = null } = {}) {
      const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
      const along = q.clone().sub(p);
      const side = new THREE.Vector3(...(Math.abs(along.y) < along.length() * 0.9 ? [0, 1, 0] : [1, 0, 0])).cross(along).normalize();
      const up = along.clone().normalize().cross(side);
      const n = Math.round(turns * per);
      const points = Array.from({ length: n + 1 }, (_, i) => {
        const u = i / n;
        const t = u * turns * TAU;
        const w = swell ? R * swell(u) : R;
        return p.clone().addScaledVector(along, u).addScaledVector(side, Math.cos(t) * w).addScaledVector(up, Math.sin(t) * w).toArray();
      });
      return f.pipe(points, r, k, { sides, segs: n });
    },
    // A slotted screw let into a face at y.
    screw(x, z, y, r = 0.0045, k = M.edge) {
      f.at(x, y, z, [0, hash(x * 91 + z * 57) * 3, 0], 1, () => {
        f.turned([[r * 1.2, 0.0001, M.deep, 0.4], [r, r * 0.3, k, 0.9], [r * 0.66, r * 0.58, k], [0, r * 0.62, k]], k, 9, { soft: 0.9 });
        const [w, h] = [r * 0.13, r * 0.9];
        f.quad([-h, r * 0.66, w], [h, r * 0.66, w], [h, r * 0.66, -w], [-h, r * 0.66, -w], M.deep, 0.15);
      });
    },
    // A six-sided nut on a stud.
    nut(x, z, y, r = 0.007, k = M.edge, stud = true) {
      f.at(x, y, z, [0, hash(x * 13 + z * 71) * 3, 0], 1, () => {
        f.plate(circle(r, 6), 0, r * 0.8, k, { bevel: r * 0.14 });
        if (stud) f.turned([[r * 0.5, 0, k], [r * 0.5, r * 1.25, k], [r * 0.36, r * 1.4, k], [0, r * 1.4, k]], ribbed(M.steel, 900), 8);
      });
    },
    // A picture from the atlas, w by h, lying face up with its head toward -z, on a thin tag of 'k' if given.
    picture(w, h, y, shown, how = {}) {
      const k = { ...look('#FFFFFF', how.metal ?? 0, how.gloss ?? 0.55, KIND.face), own: how.glow ?? 0 };
      const [a, b] = [w / 2, h / 2];
      const o = how.open ?? 1;
      const ids = [[-a, b, shown.u0, shown.v0], [a, b, shown.u1, shown.v0], [a, -b, shown.u1, shown.v1], [-a, -b, shown.u0, shown.v1]].map(([x, z, s, t]) => f.vertex([x, y, z], [0, 1, 0], [s, t], k, o));
      f.tri(ids[0], ids[1], ids[2]);
      f.tri(ids[0], ids[2], ids[3]);
      return f;
    },
    disc(r, y, shown, how = {}) {
      const k = { ...look('#FFFFFF', how.metal ?? 0, how.gloss ?? 0.55, KIND.face), own: how.glow ?? 0 };
      const [cu, cv, ru, rv] = [(shown.u0 + shown.u1) / 2, (shown.v0 + shown.v1) / 2, (shown.u1 - shown.u0) / 2, (shown.v1 - shown.v0) / 2];
      const sides = how.sides ?? 36;
      const mid = f.vertex([0, y, 0], [0, 1, 0], [cu, cv], k, how.open ?? 1);
      const rim = Array.from({ length: sides + 1 }, (_, i) => { const a = (i / sides) * TAU; const [x, z] = [Math.sin(a), Math.cos(a)]; return f.vertex([x * r, y, z * r], [0, 1, 0], [cu + x * ru, cv - z * rv], k, 0.7 * (how.open ?? 1)); });
      for (let i = 0; i < sides; i += 1) X.push(mid, rim[i], rim[i + 1]);
      each((stray, lay) => {
        const round = spread(few(r, sides, stray), sides);
        for (let i = 0; i + 1 < round.length; i += 1) lay(mid, rim[round[i]], rim[round[i + 1]]);
      });
      return f;
    },
    // What has been made in the part 'name', with its light cast kept by it (userData.far) where that saves anything.
    geometry(name = '') {
      const [x, ...light] = heaps.get(name);
      f.points ??= [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['ink', I, 4], ['trait', T, 4]].map(([key, list, size]) => [key, new THREE.Float32BufferAttribute(list, size)]);
      const cast = (index) => {
        const g = new THREE.BufferGeometry();
        for (const [key, attribute] of f.points) g.setAttribute(key, attribute);
        g.setIndex(index);
        // Its bounds by the points it uses: the other parts' are in the same list.
        const box = new THREE.Box3();
        for (const i of index) box.expandByPoint(v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]));
        const round = box.getBoundingSphere(new THREE.Sphere());
        let far = 0;
        for (const i of index) far = Math.max(far, round.center.distanceToSquared(v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])));
        round.radius = Math.sqrt(far);
        g.boundingBox = box;
        g.boundingSphere = round;
        return g;
      };
      const whole = cast(x);
      // Its light casts, each its own only where it is a good deal lighter than the one before; one with nothing left in it keeps a single face, out of sight.
      let last = [whole, x.length];
      const casts = light.map((l) => {
        if (l.length < last[1] * 0.8) { const far = cast(l.length ? l : [x[0], x[0], x[0]]); far.boundingBox = whole.boundingBox; far.boundingSphere = whole.boundingSphere; last = [far, l.length]; }
        return last[0];
      });
      if (last[0] !== whole) whole.userData.far = casts;
      return whole;
    },
    // What has been made, as one mesh to a part under 'parent'; the first of them is given back.
    into(parent, material) {
      const parts = [...heaps].filter(([, [x]]) => x.length).map(([part]) => [part, f.geometry(part)]);
      if (name) once(name, () => ({
        verbs: Object.keys(f).filter((key) => key !== 'points'),
        count: f.count,
        points: (f.points ?? []).map(([key, { array, itemSize }]) => [key, array, itemSize]),
        parts: parts.map(([part, whole]) => {
          const { far = [] } = whole.userData;
          const casts = [...new Set([whole, ...far])];
          return [part, casts.map((g) => ({ index: g.index.array, box: g.boundingBox.clone(), sphere: g.boundingSphere.clone() })), far.map((g) => casts.indexOf(g))];
        }),
      }));
      return hang(parts, parent, material);
    },
  };
  return f;
}
function hang(parts, parent, material) {
  const meshes = parts.map(([part, geometry]) => { const mesh = new THREE.Mesh(geometry, material); mesh.name = part; parent.add(mesh); return mesh; });
  return meshes[0] ?? null;
}
// The same forge in a later build: what is drawn in it is only run through, for whatever else it asks for on the way
// (a place in the atlas), and its parts are the first one's points and faces in geometries of this build's own.
function again({ verbs, count, points, parts }) {
  const f = Object.fromEntries(verbs.map((verb) => [verb, () => f]));
  return Object.assign(f, {
    count,
    vertex: () => 0,
    as(part, draw) { draw(f); },
    at(x, y, z, turn, size, draw) { draw(f); return f; },
    under(matrix, draw) { draw(f); return f; },
    shaded(k, draw) { draw(f); },
    into(parent, material) {
      const shared = points.map(([key, array, size]) => [key, new THREE.BufferAttribute(array, size)]);
      return hang(parts.map(([part, casts, far]) => {
        const made = casts.map(({ index, box, sphere }) => {
          const g = new THREE.BufferGeometry();
          for (const [key, attribute] of shared) g.setAttribute(key, attribute);
          g.setIndex(new THREE.BufferAttribute(index, 1));
          g.boundingBox = box.clone();
          g.boundingSphere = sphere.clone();
          return g;
        });
        if (far.length) made[0].userData.far = far.map((k) => made[k]);
        return [part, made[0]];
      }), parent, material);
    },
  });
}
// One moving piece, made in its parent's own frame.
export const made = (parent, material, draw) => { const f = forge(); draw(f); return f.into(parent, material); };
