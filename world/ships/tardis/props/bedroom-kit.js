// What the bedroom (areas/zero.js) is made with: shapes with their texture coordinates in metres, so
// a grain or a weave runs at one size over every piece; cloth hung, gathered and drawn over a bed;
// cushions, rope, tassels, leaves and books; and the skins drawn for them, each a colour with the
// relief and the gloss drawn from the same strokes. Only that room uses it.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';
import { LOW } from '../areas/glowing.js';

export const TAU = Math.PI * 2;
export const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

///////////////
// Shapes
///////////////

// A grid of cols by rows faces laid by at(u, v), each a number from 0 to 1, with its texture
// coordinates from uv(u, v), its normals smooth. "wrap" joins its two sides' normals.
export function sheet(cols, rows, at, uv = (u, v) => [u, v], wrap = false) {
  const position = new Float32Array((cols + 1) * (rows + 1) * 3);
  const coord = new Float32Array((cols + 1) * (rows + 1) * 2);
  const index = [];
  for (let j = 0, n = 0; j <= rows; j += 1) {
    for (let i = 0; i <= cols; i += 1, n += 1) {
      position.set(at(i / cols, j / rows), n * 3);
      coord.set(uv(i / cols, j / rows), n * 2);
      if (i < cols && j < rows) index.push(n, n + 1, n + cols + 1, n + 1, n + cols + 2, n + cols + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(coord, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  if (wrap) {
    const n = geometry.attributes.normal;
    const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
    for (let j = 0; j <= rows; j += 1) {
      const [p, q] = [j * (cols + 1), j * (cols + 1) + cols];
      a.fromBufferAttribute(n, p).add(b.fromBufferAttribute(n, q)).normalize();
      n.setXYZ(p, a.x, a.y, a.z);
      n.setXYZ(q, a.x, a.y, a.z);
    }
  }
  return geometry;
}

// Turned on a lathe: [radius, height] from the foot up. "reeds" is [from, to, how many, how deep]:
// between those heights the shaft is cut in reeds.
export function turned(profile, sides = 16, reeds = null) {
  const rows = profile.length - 1;
  const wide = Math.max(...profile.map(([r]) => r));
  return sheet(sides, rows, (u, v) => {
    const [r, y] = profile[Math.round(v * rows)];
    const a = u * TAU;
    const cut = reeds && y > reeds[0] && y < reeds[1] ? 1 - reeds[3] * (0.5 - 0.5 * Math.cos(a * reeds[2])) ** 2 : 1;
    return [Math.sin(a) * r * cut, y, Math.cos(a) * r * cut];
  }, (u, v) => [u * wide * 5, profile[Math.round(v * rows)][1]], true);
}

// A bead or a ring for a turned profile: half round, out from r by "out", from y to y + tall.
export const bead = (r, y, tall, out = tall * 0.6) => [[r, y], [r + out * 0.75, y + tall * 0.15], [r + out, y + tall * 0.5], [r + out * 0.75, y + tall * 0.85], [r, y + tall]];

// A board w by h by d about its middle, its edges eased by b so they catch the light, its grain
// along its longest side.
export function block(w, h, d, b = 0.006, seed = 0) {
  const half = [w / 2, h / 2, d / 2];
  const long = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
  const e = Math.min(b, ...half.map((v) => v * 0.6));
  const position = [];
  const normal = [];
  const uv = [];
  const index = [];
  const id = new Map();
  const off = [hash(seed * 3.1 + w * 7 + h * 13) * 3, hash(seed * 5.3 + d * 11) * 3];
  for (let axis = 0; axis < 3; axis += 1) for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const s = [sx, sy, sz];
    const p = half.map((v, k) => s[k] * (k === axis ? v : v - e));
    id.set(axis + ':' + s, position.length / 3);
    position.push(...p);
    normal.push(...[0, 1, 2].map((k) => (k === axis ? s[k] : 0)));
    const [i, j] = [0, 1, 2].filter((k) => k !== axis);
    uv.push(...(long === i ? [p[j] + off[0], p[i] + off[1]] : [p[i] + off[0], p[j] + off[1]]));
  }
  const at = (axis, s) => id.get(axis + ':' + s);
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  // A face, wound so that it looks away from the board's middle.
  const face = (a, b2, c) => {
    [a, b2, c].forEach((k, n) => v[n].set(position[k * 3], position[k * 3 + 1], position[k * 3 + 2]));
    const out = v[3].copy(v[1]).sub(v[0]).cross(v[2].clone().sub(v[0])).dot(v[0].clone().add(v[1]).add(v[2]));
    if (out >= 0) index.push(a, b2, c);
    else index.push(a, c, b2);
  };
  const quad = (a, b2, c, f) => { face(a, b2, c); face(b2, f, c); };
  for (let axis = 0; axis < 3; axis += 1) {
    const [i, j] = [0, 1, 2].filter((k) => k !== axis);
    const s = (a, p, q) => { const out = [0, 0, 0]; out[axis] = a; out[i] = p; out[j] = q; return out; };
    for (const a of [-1, 1]) quad(at(axis, s(a, -1, -1)), at(axis, s(a, 1, -1)), at(axis, s(a, -1, 1)), at(axis, s(a, 1, 1)));
    // The four eased edges along this axis.
    for (const p of [-1, 1]) for (const q of [-1, 1]) quad(at(i, s(-1, p, q)), at(i, s(1, p, q)), at(j, s(-1, p, q)), at(j, s(1, p, q)));
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) face(at(0, [sx, sy, sz]), at(1, [sx, sy, sz]), at(2, [sx, sy, sz]));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

// A moulding "long" along x, its section [[out, up], ...] facing +z, its ends cut "mitre" times 45
// degrees (1 for the outside of a frame that meets at its corners, -1 for the inside).
export function moulding(section, long, mitre = 0) {
  const position = [];
  const normal = [];
  const uv = [];
  let run = 0;
  for (let k = 0; k < section.length - 1; k += 1) {
    const [[z0, y0], [z1, y1]] = [section[k], section[k + 1]];
    const l = Math.hypot(z1 - z0, y1 - y0) || 1e-6;
    const n = [0, -(z1 - z0) / l, (y1 - y0) / l];
    const [a, b] = [long / 2 + mitre * z0, long / 2 + mitre * z1];
    for (const [x, y, z, t] of [[-a, y0, z0, 0], [a, y0, z0, 0], [b, y1, z1, l], [-a, y0, z0, 0], [b, y1, z1, l], [-b, y1, z1, l]]) {
      position.push(x, y, z);
      normal.push(...n);
      uv.push(run + t, x);
    }
    run += l;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(Array.from({ length: position.length / 3 }, (_, i) => i));
  return geometry;
}

// A round bar along a curve through points, its radius r(t), its section twisted into "strands" by
// "twist" turns a metre for a rope.
export function bar(points, r, segs = 16, sides = 6, { closed = false, strands = 0, twist = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);
  const frames = curve.computeFrenetFrames(segs, closed);
  const long = curve.getLength();
  const centre = Array.from({ length: segs + 1 }, (_, i) => curve.getPointAt(i / segs));
  const wide = typeof r === 'function' ? r : () => r;
  return sheet(sides, segs, (u, v) => {
    const i = Math.round(v * segs);
    const a = u * TAU;
    const k = wide(v) * (strands ? 0.86 + 0.24 * Math.abs(Math.cos((a * strands) / 2 + v * long * twist * Math.PI)) : 1);
    const [n, b, c] = [frames.normals[i], frames.binormals[i], centre[i]];
    const [x, y] = [Math.cos(a) * k, Math.sin(a) * k];
    return [c.x + n.x * x + b.x * y, c.y + n.y * x + b.y * y, c.z + n.z * x + b.z * y];
  }, (u, v) => (strands ? [u * 3, v * long * 9] : [u * 0.1, v * long]), true);
}

// A cushion w wide, h tall and d thick, plump in its middle and drawn in to sharp corners, a few
// creases running from them.
export function plump(w, h, d, n = 14, seed = 0) {
  const face = (side) => sheet(n, n, (u, v) => {
    const [x, y] = [u * 2 - 1, v * 2 - 1].map((t) => Math.sign(t) * (1 - (1 - Math.abs(t)) ** 1.35));
    const [ex, ey] = [1 - x * x, 1 - y * y];
    const crease = 0.05 * Math.sin((x * 3.1 + y * 4.3 + seed) * 2.2) * Math.sin((x * 5 - y * 3 + seed * 2) * 1.7) * (1 - ex * ey);
    const puff = (Math.max(0, ex * ey) ** 0.42) * (1 + crease);
    return [side * (w / 2) * x * (1 - 0.075 * ey), (h / 2) * y * (1 - 0.075 * ex), side * (d / 2) * puff];
  }, (u, v) => [u, v]);
  return join([face(1), face(-1)]);
}

// Geometries joined into one, each with a position, a normal and texture coordinates.
export function join(list) {
  const total = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  const index = [];
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const array = new Float32Array(total * size);
    let at = 0;
    for (const g of list) {
      array.set(g.attributes[name].array, at);
      at += g.attributes[name].array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(array, size));
  }
  let base = 0;
  for (const g of list) {
    const count = g.attributes.position.count;
    if (g.index) for (let i = 0; i < g.index.count; i += 1) index.push(base + g.index.getX(i));
    else for (let i = 0; i < count; i += 1) index.push(base + i);
    base += count;
  }
  out.setIndex(index);
  return out;
}

// Many pieces in several materials, put one at a time and drawn as one mesh to a material: as the
// kit's heap, but each keeps its shared corners, and may carry a tint of its own where its material
// takes its vertices' colours.
export function crew(parent) {
  const piles = new Map();
  const holder = new THREE.Object3D();
  const white = new THREE.Color(1, 1, 1);
  const lay = (material, geometry, matrix, tint = null) => {
    if (!piles.has(material)) piles.set(material, []);
    piles.get(material).push([geometry.clone().applyMatrix4(matrix), tint]);
  };
  return {
    lay,
    put(material, geometry, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], tint = null) {
      holder.position.set(...at);
      holder.rotation.set(turn[0], turn[1], turn[2], turn[3] ?? 'XYZ');
      holder.scale.set(...size);
      holder.updateMatrix();
      lay(material, geometry, holder.matrix, tint);
    },
    done() {
      const meshes = [];
      for (const [material, pieces] of piles) {
        const geometry = join(pieces.map(([g]) => g));
        if (material.vertexColors) {
          const color = new Float32Array(geometry.attributes.position.count * 3);
          let at = 0;
          for (const [g, tint] of pieces) {
            const own = g.attributes.color;
            const t = tint ?? white;
            for (let i = 0; i < g.attributes.position.count; i += 1, at += 3) {
              color[at] = t.r * (own ? own.getX(i) : 1);
              color[at + 1] = t.g * (own ? own.getY(i) : 1);
              color[at + 2] = t.b * (own ? own.getZ(i) : 1);
            }
          }
          geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
        }
        for (const [g] of pieces) g.dispose();
        const mesh = new THREE.Mesh(geometry, material);
        parent.add(mesh);
        meshes.push(mesh);
      }
      piles.clear();
      return meshes;
    },
  };
}

///////////////
// Cloth
///////////////

// A curtain hung from a rail and tied back to the post beside it. In its own frame the post stands
// at the origin, the rail runs along +x, y is up and +z is out of the bed. It hangs from "high" in
// pleats over "reach" of the rail, sweeps in to the rope at "tie" and falls full to the floor.
export function curtain({ high = 2.12, tie = 1.03, reach = 0.62, pleats = 7, seed = 0, cols = 56, rows = 30 }) {
  const shade = new Float32Array((cols + 1) * (rows + 1) * 3);
  let point = 0;
  const cloth = sheet(cols, rows, (u, v) => {
    const y = mix(high, 0.02, v);
    const up = clamp((y - tie) / (high - tie), 0, 1);
    const down = clamp((tie - y) / (tie - 0.02), 0, 1);
    const near = y > tie ? mix(0.05, 0.07, up) : mix(0.05, 0.02 - 0.03 * hash(seed), down);
    const far = y > tie ? 0.17 + (reach - 0.17) * (0.72 * up ** 1.15 + 0.28 * up ** 3) : 0.17 + 0.22 * Math.sin(down * Math.PI * 0.5) ** 0.8;
    // The pleats: one cloth in deep round folds, drawn close where the rope takes them in and standing
    // straight to the hem.
    const sway = 0.3 * Math.sin(v * 3 + seed * 3) * u;
    const phase = u * pleats * TAU + sway + seed * 2;
    const wave = Math.sin(phase) * (0.86 + 0.14 * Math.sin(u * 5 + seed)) + 0.12 * Math.sin(phase * 0.5 + v * 2);
    const deep = y > tie ? mix(0.046, 0.042, up) : mix(0.046, 0.05, down);
    const gather = Math.exp(-(((y - tie) / 0.09) ** 2));
    const x = mix(near, far, u);
    // Drawn together at the rope it is as thick as it is wide.
    const z = deep * wave * (1 - 0.15 * gather) + 0.03 * gather + 0.05 * Math.sin(Math.PI * up) * u + 0.04 * down;
    // Dark at the bottom of each fold and close under the rope, open on its crown.
    const crown = clamp(0.5 + wave * 0.5, 0, 1);
    const k = (0.42 + 0.72 * crown ** 1.3) * (1 - 0.35 * Math.exp(-(((y - tie + 0.06) / 0.1) ** 2)));
    shade.set([k, k * (0.94 + 0.06 * crown), k * (0.94 + 0.06 * crown)], point);
    point += 3;
    return [x, y, z];
  }, (u, v) => [u, 1 - v]);
  cloth.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  return cloth;
}

// A cover lying over a bed whose mattress reaches "half" either side of the middle and to -long at
// its foot, "top" high: from z0 (the foot's side) to z1, hanging "drop" down each side in soft
// folds; "foot" hangs that much over the foot as well. "lift" lays it over what is under it, and
// "tile" is the metres its pattern repeats in; a "band" has its drawing across it once.
export function cover({ half, long, top, z0, z1, drop, foot = 0, lift = 0, wave = 0.02, folds = 21, seed = 0, tile = 1, cols = 44, rows = 30, dome = 0.045, skew = 0, band = false }) {
  const round = 0.085;
  const reach = half - round + round * Math.PI * 0.5 + drop - round;
  const back = foot ? z0 - (round * Math.PI * 0.5 - round) - (foot - round) : z0;
  const around = (t) => {                           // how far out and down a cloth lies, t past where the edge starts to turn
    if (t <= 0) return [0, 0, 0];
    const q = t / round;
    if (q < Math.PI / 2) return [round * Math.sin(q), round * (1 - Math.cos(q)), 0];
    const hang = t - (round * Math.PI) / 2;
    return [round + 0.07 * hang, round + hang, hang / Math.max(0.01, drop)];
  };
  return sheet(cols, rows, (u, v) => {
    // Closer together at the edges, where it turns over.
    const a = reach * (1 - u * 2);
    const b = mix(back, z1, v) + skew * a;
    const ex = Math.max(0, Math.abs(a) - (half - round));
    const ez = foot ? Math.max(0, z0 + round - b) : 0;
    const past = Math.hypot(ex, ez);
    const [out, down, hang] = around(past);
    const [dx, dz] = past ? [ex / past, ez / past] : [0, 0];
    const along = dz > dx ? a : b;
    const fold = hang * wave * (Math.sin(along * folds + seed) + 0.6 * Math.sin(along * folds * 0.53 + seed * 2.3) + 0.25);
    const x = Math.sign(a) * (Math.min(Math.abs(a), half - round) + dx * (out + fold + lift));
    const z = (foot ? Math.max(b, z0 + round) : b) - dz * (out + fold + lift);
    const inside = clamp(1 - Math.abs(a) / half, 0, 1);
    const rumple = 0.006 * Math.sin(a * 9 + seed) * Math.sin(b * 7 + seed * 1.7) * Math.min(1, inside * 4);
    const y = top + lift + dome * smooth(Math.min(1, inside * 1.6)) + rumple - down * (1 + 0.05 * Math.sin(along * 6 + seed));
    return [x, y, z];
  }, (u, v) => (band ? [v, (reach * u * 2) / tile] : [(reach * (1 - u * 2)) / tile, mix(back, z1, v) / tile]));
}

// A cloth laid over an arm or an edge: along the line "path" ([x, y] pairs) and "wide" along z,
// rumpled across and hanging in folds past "from" of its length.
export function thrown(path, wide, { cols = 18, rows = 26, wave = 0.02, folds = 3, seed = 0, from = 0.35 } = {}) {
  const curve = new THREE.CatmullRomCurve3(path.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const line = Array.from({ length: rows + 1 }, (_, i) => [curve.getPointAt(i / rows), curve.getTangentAt(i / rows)]);
  const long = curve.getLength();
  return sheet(cols, rows, (u, v) => {
    const [p, t] = line[Math.round(v * rows)];
    const hang = smooth(clamp((v - from) / (1 - from), 0, 1));
    const f = wave * (0.35 + hang) * (Math.sin(u * folds * TAU + seed + v * 2) + 0.4 * Math.sin(u * folds * 2.3 * TAU + seed * 2 - v * 3));
    const narrow = 1 - 0.14 * hang * (0.6 + 0.4 * Math.sin(v * 3 + seed));
    return [p.x + t.y * f, p.y - t.x * f, (u - 0.5) * wide * narrow + 0.03 * Math.sin(v * 4 + seed)];
  }, (u, v) => [u * wide, v * long]);
}

// A fringe hung along the line from a to b: thin twists of thread, each a little its own length.
export function fringe(a, b, tall, count, seed = 0) {
  const position = [];
  const normal = [];
  const uv = [];
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const along = to.clone().sub(from).normalize();
  const out = new THREE.Vector3(0, 1, 0).cross(along).normalize();
  const w = (from.distanceTo(to) / count) * 0.36;
  for (let i = 0; i < count; i += 1) {
    const p = from.clone().lerp(to, (i + 0.5) / count);
    const l = tall * (0.86 + 0.2 * hash(i * 3.7 + seed));
    const [sx, sz] = [(hash(i * 5.1 + seed) - 0.5) * tall * 0.16, (hash(i * 7.3 + seed) - 0.5) * tall * 0.2];
    const foot = p.clone().addScaledVector(along, sx).addScaledVector(out, sz);
    foot.y -= l;
    const ridge = p.clone().lerp(foot, 0.75).addScaledVector(out, w * 0.9);
    const at = (q, k) => q.clone().addScaledVector(along, k);
    for (const tri of [[at(p, -w * 0.7), at(p, w * 0.7), ridge], [at(p, -w * 0.7), ridge, at(foot, -w)], [at(p, w * 0.7), at(foot, w), ridge], [ridge, at(foot, w), at(foot, -w)]]) {
      for (const q of tri) {
        position.push(q.x, q.y, q.z);
        const side = q.clone().sub(p).dot(along) / w;
        const n = out.clone().addScaledVector(along, clamp(side, -1, 1)).normalize();
        normal.push(n.x, n.y, n.z);
        uv.push(0.5, 0.5);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(Array.from({ length: position.length / 3 }, (_, i) => i));
  return geometry;
}

///////////////
// Green things
///////////////

// One ivy leaf: a pointed heart folded along its middle, its tip drooping, a unit long.
const LEAF = (() => {
  const geometry = new THREE.BufferGeometry();
  const p = [[0, 0, 0], [-0.3, -0.12, 0.08], [-0.46, 0.22, 0.1], [0, 0.42, 0], [0, 1, -0.2], [0.46, 0.22, 0.1], [0.3, -0.12, 0.08]];
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(p.flatMap(([x, y]) => [x + 0.5, y]), 2));
  geometry.setIndex([0, 3, 1, 1, 3, 2, 2, 3, 4, 0, 6, 3, 6, 5, 3, 5, 4, 3]);
  geometry.computeVertexNormals();
  return geometry;
})();

// A trailing plant in the middle of its pot at "at": a heap of leaves over the rim and strands that
// fall past it, "falls" of them [bearing, how long], each leaf its own size, turn and green.
export function trailing(pile, { leaf, stem }, at, { heap = 90, spread = 0.24, tall = 0.2, size = 0.075, falls = [], seed = 0 }) {
  const turn = new THREE.Object3D();
  const tint = new THREE.Color();
  const one = (x, y, z, bearing, tip, s, k) => {
    turn.position.set(at[0] + x, at[1] + y, at[2] + z);
    turn.rotation.set(tip, bearing, (hash(k * 2.7) - 0.5) * 1.1, 'YXZ');
    turn.scale.setScalar(s);
    turn.updateMatrix();
    const g = 0.4 + 1.25 * hash(k * 9.1) ** 1.6;
    tint.setRGB(g * (0.75 + 0.4 * hash(k * 4.4)), g, g * 0.75);
    pile.lay(leaf, LEAF, turn.matrix, tint.clone());
  };
  for (let i = 0; i < heap; i += 1) {
    const k = seed * 100 + i;
    const a = hash(k * 1.7) * TAU;
    const r = Math.sqrt(hash(k * 3.3)) * spread;
    const y = tall * (1 - (r / spread) ** 2) * (0.35 + 0.65 * hash(k * 5.9)) - 0.03 * (r / spread);
    one(Math.sin(a) * r, y, Math.cos(a) * r, a + (hash(k * 6.1) - 0.5) * 1.2, 0.7 + 1.3 * (r / spread) + 1.1 * hash(k * 8.3), size * (0.7 + 0.6 * hash(k * 7.7)), k);
  }
  falls.forEach(([a, long, out = spread], s) => {
    const points = [];
    const n = Math.max(4, Math.round(long / 0.09));
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      const r = out * (0.35 + 0.65 * Math.min(1, t * 3)) + 0.02 * Math.sin(t * 9 + s);
      const y = 0.05 * Math.sin(Math.min(1, t * 3) * Math.PI) - long * Math.max(0, t - 0.12);
      const w = a + 0.14 * Math.sin(t * 5 + s * 2);
      points.push([Math.sin(w) * r, y, Math.cos(w) * r]);
    }
    pile.put(stem, bar(points, 0.0025, n * 2, 3), at);
    const leaves = Math.round(long / (size * 0.36));
    for (let i = 1; i <= leaves; i += 1) {
      const t = (i / leaves) * n;
      const j = Math.min(n - 1, Math.floor(t));
      const p = points[j].map((v, c) => mix(v, points[j + 1][c], t - j));
      const k = seed * 100 + s * 97 + i + 1000;
      one(p[0], p[1], p[2], a + (i % 2 ? 0.9 : -0.9) + (hash(k) - 0.5), 1.9 + 0.7 * hash(k * 3.1), size * (0.62 + 0.55 * hash(k * 5.7)) * (1 - 0.35 * (i / leaves)), k);
    }
  });
}

///////////////
// Books
///////////////

export const SPINES = 16;                           // the bindings drawn on the books' sheet, in two rows of eight

// A book standing on its foot at the origin, its rounded back to +z: "thick" along x, "tall" and
// "deep", bound in the binding "kind" of the books' sheet (spines()).
export function book(thick, tall, deep, kind) {
  const [cu, cv] = [(kind % 8) / 8, kind < 8 ? 0.5 : 0];
  const at = (u, v) => [cu + (0.04 + 0.92 * u) / 8, cv + (0.02 + 0.96 * v) / 2];
  const position = [];
  const normal = [];
  const uv = [];
  const index = [];
  const quad = (corners, normals, coords) => {
    const n = position.length / 3;
    corners.forEach((p, i) => { position.push(...p); normal.push(...normals[i]); uv.push(...coords[i]); });
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const w = thick / 2;
  const bulge = Math.min(0.012, thick * 0.28);
  const arc = [-1, -0.45, 0.45, 1].map((t) => [t * w, bulge * (1 - t * t), [0.75 * t, 0, Math.sqrt(1 - 0.5625 * t * t)], (t + 1) / 2]);
  for (let i = 0; i < 3; i += 1) {
    const [[x0, z0, n0, u0], [x1, z1, n1, u1]] = [arc[i], arc[i + 1]];
    quad([[x0, 0, z0], [x1, 0, z1], [x1, tall, z1], [x0, tall, z0]], [n0, n1, n1, n0], [at(u0, 0), at(u1, 0), at(u1, 1), at(u0, 1)]);
  }
  for (const s of [-1, 1]) {
    const c = [[s * w, 0, -deep], [s * w, 0, 0], [s * w, tall, 0], [s * w, tall, -deep]];
    const uvs = [at(0.03, 0.1), at(0.08, 0.1), at(0.08, 0.2), at(0.03, 0.2)];
    quad(s < 0 ? c : [c[1], c[0], c[3], c[2]], c.map(() => [s, 0, 0]), uvs);
  }
  // Its leaves' top edge, a little below the boards.
  const page = [0.002, 0.004].map((v) => v);
  quad([[-w, tall - page[0], 0], [w, tall - page[0], 0], [w, tall - page[0], -deep], [-w, tall - page[0], -deep]], [0, 1, 2, 3].map(() => [0, 1, 0]), [[0.002, 0.996], [0.004, 0.996], [0.004, 0.998], [0.002, 0.998]]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

///////////////
// Skins
///////////////

const tiled = (texture, turn = true) => {
  if (turn) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
};

// A drawing as data rather than colour: a gloss, or a light.
export function dataTex(w, h, draw) {
  const texture = tiled(canvasTex(w, h, draw));
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

// The relief of a height drawn light for proud and dark for sunk, as a normal map; null where there
// is no page to read a canvas back (Node) and at the lowest graphics level.
export function reliefOf(w, h, draw, strength = 2) {
  if (LOW || typeof globalThis.document?.createElementNS !== 'function') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  draw(pen, w, h);
  const image = pen.getImageData(0, 0, w, h);
  const from = image.data;
  const tall = new Float32Array(w * h);
  for (let i = 0; i < tall.length; i += 1) tall[i] = from[i * 4] / 255;
  for (let y = 0; y < h; y += 1) {
    const [up, down] = [((y + h - 1) % h) * w, ((y + 1) % h) * w];
    for (let x = 0; x < w; x += 1) {
      const dx = (tall[y * w + ((x + 1) % w)] - tall[y * w + ((x + w - 1) % w)]) * strength;
      const dy = (tall[down + x] - tall[up + x]) * strength;
      const l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * w + x) * 4;
      from[i] = 127.5 - 127.5 * dx * l;
      from[i + 1] = 127.5 + 127.5 * dy * l;
      from[i + 2] = 127.5 + 127.5 * l;
      from[i + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  const texture = tiled(new THREE.CanvasTexture(canvas));
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// A material skinned by one drawing: draw(pen, w, h, what) is called for its 'colour', its 'height'
// and its 'gloss' (green how rough, blue how metal). At the lowest graphics level only its colour.
export function skinned(w, h, draw, { rough = 0.8, metal = 0, strength = 2, gloss = false, tile = 1, side = THREE.FrontSide, color = '#FFFFFF', bump = 1, tinted = false } = {}) {
  const k = LOW ? 0.5 : 1;
  const material = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side, vertexColors: tinted });
  const sized = (texture) => {
    if (texture) texture.repeat.set(1 / tile, 1 / tile);
    return texture;
  };
  material.map = sized(tiled(canvasTex(w * k, h * k, (pen, a, b) => draw(pen, a, b, 'colour'))));
  if (LOW) return material;
  const relief = strength ? sized(reliefOf(w, h, (pen, a, b) => draw(pen, a, b, 'height'), strength)) : null;
  if (relief) {
    material.normalMap = relief;
    material.normalScale.set(bump, bump);
  }
  if (gloss) {
    material.roughnessMap = material.metalnessMap = sized(dataTex(w / 2, h / 2, (pen, a, b) => draw(pen, a, b, 'gloss')));
    material.roughness = 1;
    material.metalness = 1;
  }
  return material;
}

const gloss = (rough, metal, alpha = 1) => 'rgba(0,' + Math.round(rough * 255) + ',' + Math.round(metal * 255) + ',' + alpha + ')';

// A stroke that reads in relief: a soft groove or ridge, laid wide and faint and then narrow.
const ridge = (pen, wide, ink, path) => {
  for (const [k, a] of [[2.6, 0.18], [1.7, 0.3], [1, 0.6], [0.5, 0.8]]) {
    pen.lineWidth = Math.max(1, wide * k);
    pen.strokeStyle = 'rgba(' + ink + ',' + a + ')';
    pen.beginPath();
    path();
    pen.stroke();
  }
};

// Everything drawn so that it runs on over the drawing's edges: draw(dx, dy) at each copy.
const over = (w, h, x, y, r, draw) => {
  for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
    if (x + dx + r > 0 && x + dx - r < w && y + dy + r > 0 && y + dy - r < h) draw(x + dx, y + dy);
  }
};

// Sandy plaster laid with a small trowel: even in tone, close all over with short uneven drags of the
// blade, small pits and grit, and a few hairline cracks wandering through it. "count" the drags to a
// drawing, "big" their size, "cracks" how many.
export function drawPlaster(base, light, dark, { count = 5200, big = 1, deep = 1, washes = 26, cracks = 3, grit = 9000, pits = 0 } = {}) {
  return (pen, w, h, what) => {
    const colour = what === 'colour';
    pen.fillStyle = colour ? base : what === 'gloss' ? gloss(0.7, 0) : 'rgb(128,128,128)';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < washes; k += 1) {
      const [x, y, r] = [hash(k * 3.1) * w, hash(k * 5.7) * h, (0.06 + 0.16 * hash(k * 7.9)) * w];
      over(w, h, x, y, r, (px, py) => {
        const wash = pen.createRadialGradient(px, py, 0, px, py, r);
        const ink = colour ? (k % 2 ? light : dark) : k % 2 ? '146,146,146' : '110,110,110';
        wash.addColorStop(0, 'rgba(' + ink + ',' + (colour ? 0.08 : what === 'gloss' ? 0 : 0.3) + ')');
        wash.addColorStop(1, 'rgba(' + ink + ',0)');
        pen.fillStyle = wash;
        pen.fillRect(px - r, py - r, 2 * r, 2 * r);
      });
    }
    // The drags: each a crooked little ridge, shaded on one side.
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    for (let k = 0; k < count; k += 1) {
      const [x, y] = [hash(k * 1.31 + 3) * w, hash(k * 2.17 + 5) * h];
      const l = (0.002 + 0.0065 * hash(k * 3.7) ** 2) * w * big;
      const a = hash(k * 4.9) * TAU;
      const [b, c] = [(hash(k * 6.1) - 0.5) * 1.1, (hash(k * 7.3) - 0.5) * 1.1];
      const wide = (0.7 + 1.5 * hash(k * 8.7)) * (w / 1024) * Math.sqrt(big);
      over(w, h, x, y, l * 3, (px, py) => {
        for (const [ink, off] of colour ? [['rgba(' + dark + ',' + deep * (0.12 + 0.2 * hash(k * 9.1)) + ')', wide * 0.9], ['rgba(' + light + ',' + deep * (0.08 + 0.18 * hash(k * 5.3)) + ')', 0]] : what === 'height' ? [['rgba(66,66,66,' + 0.6 * deep + ')', wide * 1.1], ['rgba(190,190,190,' + 0.5 * deep + ')', 0]] : [[gloss(0.55, 0, 0.4), 0]]) {
          pen.strokeStyle = ink;
          pen.lineWidth = wide * 1.5;
          pen.beginPath();
          let [qx, qy] = [px, py + off];
          pen.moveTo(qx, qy);
          for (const t of [a, a + b, a + b + c]) { qx += Math.cos(t) * l * 0.6; qy += Math.sin(t) * l * 0.6; pen.lineTo(qx, qy); }
          pen.stroke();
        }
      });
    }
    // Round pits, each a small soft hollow.
    for (let k = 0; k < pits; k += 1) {
      const r = (1.2 + 4.2 * hash(k * 3.9) ** 3) * (w / 1024);
      over(w, h, hash(k * 2.3 + 1) * w, hash(k * 4.7 + 2) * h, r, (px, py) => {
        const pit = pen.createRadialGradient(px, py, 0, px, py, r);
        const ink = colour ? dark : what === 'height' ? '40,40,40' : '0,210,0';
        pit.addColorStop(0, 'rgba(' + ink + ',' + (colour ? 0.26 : 0.6) + ')');
        pit.addColorStop(1, 'rgba(' + ink + ',0)');
        pen.fillStyle = pit;
        pen.fillRect(px - r, py - r, 2 * r, 2 * r);
      });
    }
    // Grit.
    for (let k = 0; k < grit; k += 1) {
      const up = k % 3 === 0;
      const s = (0.8 + 1.6 * hash(k * 4.3) ** 3) * (w / 1024);
      pen.fillStyle = colour ? 'rgba(' + (up ? light : dark) + ',' + (up ? 0.16 : 0.2) + ')' : what === 'height' ? (up ? 'rgba(180,180,180,0.5)' : 'rgba(50,50,50,0.5)') : gloss(0.85, 0, 0.3);
      pen.fillRect(hash(k * 1.9) * w, hash(k * 2.9) * h, s, s);
    }
    for (let k = 0; k < cracks; k += 1) {
      let [x, y, a] = [hash(k * 11.3 + 2) * w, hash(k * 13.7 + 1) * h, hash(k * 17.1) * TAU];
      pen.strokeStyle = colour ? 'rgba(' + dark + ',0.42)' : what === 'height' ? 'rgba(40,40,40,0.8)' : gloss(0.9, 0);
      pen.lineWidth = 1.1 * (w / 1024);
      pen.beginPath();
      pen.moveTo(x, y);
      for (let j = 0; j < 34; j += 1) {
        a += (hash(k * 41 + j * 3.3) - 0.5) * 1.3;
        x += Math.cos(a) * w * 0.007;
        y += Math.sin(a) * w * 0.007;
        pen.lineTo(x, y);
      }
      pen.stroke();
    }
  };
}

// Old bronze: brown in its hollows and rubbed gold in long broken streaks, which run along what it is
// laid on (up the drawing).
export function drawBronze(pen, w, h, what) {
  pen.fillStyle = what === 'colour' ? '#8A5A2C' : what === 'gloss' ? gloss(0.36, 0.95) : 'rgb(128,128,128)';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 900; k += 1) {
    const dark = k % 5 < 3;
    const long = (0.03 + 0.16 * hash(k * 7.7) ** 2) * h;
    const wide = (0.004 + 0.014 * hash(k * 2.9)) * w;
    const [x, y] = [hash(k * 5.1) * w, hash(k * 6.3) * h];
    const ink = what === 'colour' ? (dark ? '40,20,9' : '222,156,78') : what === 'gloss' ? (dark ? '0,160,230' : '0,60,255') : dark ? '96,96,96' : '156,156,156';
    const a = what === 'colour' ? 0.14 + 0.16 * hash(k * 9.1) : 0.25;
    over(w, h, x, y, long, (px, py) => {
      pen.save();
      pen.translate(px, py);
      pen.scale(wide, long);
      const wash = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
      wash.addColorStop(0, 'rgba(' + ink + ',' + a + ')');
      wash.addColorStop(1, 'rgba(' + ink + ',0)');
      pen.fillStyle = wash;
      pen.fillRect(-1, -1, 2, 2);
      pen.restore();
    });
  }
}

// Polished walnut, its grain running up the drawing: long dark and light figure, pores, a slow swirl.
export function drawWalnut(pen, w, h, what) {
  pen.fillStyle = what === 'colour' ? '#6E4226' : what === 'gloss' ? gloss(0.33, 0) : 'rgb(128,128,128)';
  pen.fillRect(0, 0, w, h);
  const run = (x, amp, k) => {
    pen.beginPath();
    for (let y = -8; y <= h + 8; y += h / 16) pen.lineTo(x + amp * Math.sin((y / h) * TAU + k) + amp * 0.5 * Math.sin((y / h) * TAU * 2 + k * 2.1), y);
    pen.stroke();
  };
  for (let k = 0; k < 90; k += 1) {
    const x = hash(k * 1.7) * w;
    const dark = hash(k * 2.3) > 0.45;
    if (what === 'colour') pen.strokeStyle = dark ? 'rgba(34,14,5,' + (0.1 + 0.25 * hash(k * 3.1)) + ')' : 'rgba(170,96,44,' + (0.06 + 0.16 * hash(k * 3.7)) + ')';
    else if (what === 'gloss') pen.strokeStyle = gloss(dark ? 0.46 : 0.3, 0, 0.5);
    else pen.strokeStyle = dark ? 'rgba(90,90,90,0.35)' : 'rgba(150,150,150,0.25)';
    pen.lineWidth = (1 + 9 * hash(k * 4.3) ** 2) * (w / 512);
    for (const dx of [-w, 0, w]) run(x + dx, w * 0.02, k * 0.13);
  }
  pen.lineWidth = 1;
  for (let k = 0; k < 900; k += 1) {
    const [x, y, l] = [hash(k * 5.1) * w, hash(k * 6.3) * h, (0.01 + 0.05 * hash(k * 7.7)) * h];
    pen.strokeStyle = what === 'colour' ? 'rgba(24,9,3,0.35)' : what === 'gloss' ? gloss(0.6, 0, 0.5) : 'rgba(70,70,70,0.5)';
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + 1, y + l);
    pen.stroke();
  }
}

// Interlaced rings and curling stems, the same round script the ship writes in, as embroidery: laid
// by "stroke(wide, path)" for each thread.
function scrolls(pen, w, h, step, stroke, seed = 0) {
  const cols = Math.round(w / step);
  const rows = Math.round(h / step);
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) {
    const k = seed + j * 31 + i * 7;
    const x = (i + 0.5 + 0.34 * (hash(k * 1.9) - 0.5) + (j % 2) * 0.5) * (w / cols);
    const y = (j + 0.5 + 0.3 * (hash(k * 2.7) - 0.5)) * (h / rows);
    const r = step * (0.3 + 0.24 * hash(k * 3.3));
    const turn = hash(k * 4.1) * TAU;
    over(w, h, x, y, step * 1.4, (px, py) => {
      stroke(1, () => pen.arc(px, py, r, turn, turn + TAU * 0.86));
      stroke(0.7, () => pen.arc(px + Math.cos(turn) * r * 0.45, py + Math.sin(turn) * r * 0.45, r * 0.5, 0, TAU));
      if (k % 2) stroke(0.6, () => pen.arc(px, py, r * 1.22, turn + 2, turn + 4.4));
      stroke(0.85, () => {
        const [c, s] = [Math.cos(turn + 1), Math.sin(turn + 1)];
        pen.moveTo(px + c * r, py + s * r);
        pen.bezierCurveTo(px + c * r * 1.9 - s * r, py + s * r * 1.9 + c * r, px + c * r * 1.6 + s * r * 0.9, py + s * r * 1.6 - c * r * 0.9, px + c * r * 2.5, py + s * r * 2.5);
      });
      stroke(1.6, () => pen.arc(px + Math.cos(turn + 3) * r, py + Math.sin(turn + 3) * r, r * 0.09, 0, TAU));
    });
  }
}

// The bed's curtain, one drawing to the whole cloth: claret damask worked in gold scrolls, a woven
// gold border down both edges and along its hem.
export function drawDrape(pen, w, h, what) {
  pen.fillStyle = what === 'colour' ? '#5C2230' : what === 'gloss' ? gloss(0.74, 0) : 'rgb(120,120,120)';
  pen.fillRect(0, 0, w, h);
  if (what === 'colour') {
    // The damask under the gold: broad leaves a shade darker than their ground.
    for (let k = 0; k < 240; k += 1) {
      pen.fillStyle = k % 2 ? 'rgba(24,4,14,0.26)' : 'rgba(150,46,48,0.16)';
      pen.beginPath();
      pen.ellipse(hash(k * 1.3) * w, hash(k * 2.9) * h, w * 0.05, w * 0.022, hash(k * 3.7) * TAU, 0, TAU);
      pen.fill();
    }
    pen.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = 0; x < w; x += 4) pen.fillRect(x, 0, 1.5, h);
  }
  pen.lineCap = 'round';
  const thread = (wide, path) => {
    const l = wide * w * 0.0052;
    if (what === 'height') { ridge(pen, l, '225,225,225', path); return; }
    pen.strokeStyle = what === 'colour' ? 'rgba(214,158,74,0.92)' : gloss(0.42, 0.75);
    pen.lineWidth = l;
    pen.beginPath();
    path();
    pen.stroke();
  };
  scrolls(pen, w, h, w / 8, thread, 3);
  const band = w * 0.055;
  const gold = what === 'colour' ? '#9A6A2E' : what === 'gloss' ? gloss(0.45, 0.7) : 'rgb(170,170,170)';
  for (const [x, y, a, b] of [[0, 0, band, h], [w - band, 0, band, h], [0, h - band * 1.6, w, band * 1.6]]) {
    pen.fillStyle = gold;
    pen.fillRect(x, y, a, b);
    // Three cords along it.
    pen.fillStyle = what === 'colour' ? 'rgba(74,24,20,0.75)' : what === 'gloss' ? gloss(0.7, 0) : 'rgb(120,120,120)';
    const along = b > a;
    for (const t of [0.2, 0.5, 0.8]) pen.fillRect(along ? x + (t - 0.04) * a : x, along ? y : y + (t - 0.04) * b, along ? 0.08 * a : a, along ? b : 0.08 * b);
  }
}

// The coverlet: slate-blue silk quilted small, gold rings and stems couched over it, puffed between
// the stitches.
export function drawQuilt(pen, w, h, what) {
  pen.fillStyle = what === 'colour' ? '#46607E' : what === 'gloss' ? gloss(0.58, 0) : 'rgb(190,190,190)';
  pen.fillRect(0, 0, w, h);
  if (what === 'colour') for (let k = 0; k < 160; k += 1) {
    const [x, y, r] = [hash(k * 1.9) * w, hash(k * 3.1) * h, w * 0.09];
    over(w, h, x, y, r, (px, py) => {
      const wash = pen.createRadialGradient(px, py, 0, px, py, r);
      wash.addColorStop(0, k % 2 ? 'rgba(96,126,150,0.16)' : 'rgba(20,28,46,0.2)');
      wash.addColorStop(1, 'rgba(40,60,80,0)');
      pen.fillStyle = wash;
      pen.fillRect(px - r, py - r, 2 * r, 2 * r);
    });
  }
  // The quilting: a wandering diamond, sunk.
  const n = 9;
  const step = w / n;
  pen.lineCap = 'round';
  for (const way of [1, -1]) for (let k = -n; k <= n * 2; k += 1) {
    const path = () => {
      for (let t = 0; t <= 36; t += 1) {
        const y = (t / 36) * h;
        pen.lineTo(k * step + way * y + step * 0.12 * Math.sin((t / 36) * TAU * n + k), y);
      }
    };
    if (what === 'height') ridge(pen, step * 0.2, '40,40,40', path);
    else if (what === 'colour') { pen.strokeStyle = 'rgba(16,22,38,0.42)'; pen.lineWidth = step * 0.07; pen.beginPath(); path(); pen.stroke(); }
  }
  scrolls(pen, w, h, w / 9, (wide, path) => {
    if (what === 'height') { ridge(pen, step * 0.1, '30,30,30', path); pen.strokeStyle = 'rgb(200,200,200)'; pen.lineWidth = step * 0.06; pen.beginPath(); path(); pen.stroke(); return; }
    pen.strokeStyle = what === 'colour' ? 'rgba(206,160,86,0.95)' : gloss(0.4, 0.75);
    pen.lineWidth = Math.max(0.9, w * 0.003 * wide);
    pen.beginPath();
    path();
    pen.stroke();
  }, 11);
}

// The throw across the foot: claret silk quilted in blocks, a border of gold work down both sides.
// One drawing to a metre along it, its width across the drawing.
export function drawThrow(pen, w, h, what) {
  pen.fillStyle = what === 'colour' ? '#74404A' : what === 'gloss' ? gloss(0.6, 0) : 'rgb(190,190,190)';
  pen.fillRect(0, 0, w, h);
  const side = w * 0.2;
  if (what === 'colour') {
    pen.fillStyle = '#7E4A48';
    pen.fillRect(0, 0, side, h);
    pen.fillRect(w - side, 0, side, h);
  }
  pen.lineCap = 'round';
  const seam = (path) => {
    if (what === 'height') ridge(pen, w * 0.018, '30,30,30', path);
    else if (what === 'colour') { pen.strokeStyle = 'rgba(44,6,14,0.55)'; pen.lineWidth = w * 0.008; pen.beginPath(); path(); pen.stroke(); }
  };
  const n = 10;
  for (let k = 0; k <= n; k += 1) seam(() => { pen.moveTo(side, (k / n) * h); pen.lineTo(w - side, (k / n) * h); });
  for (let k = 0; k <= 6; k += 1) seam(() => { const x = mix(side, w - side, k / 6); pen.moveTo(x, 0); pen.lineTo(x, h); });
  const gold = (wide, path) => {
    if (what === 'height') { ridge(pen, w * 0.012 * wide, '235,235,235', path); return; }
    pen.strokeStyle = what === 'colour' ? 'rgba(196,144,78,0.8)' : gloss(0.42, 0.7);
    pen.lineWidth = w * 0.009 * wide;
    pen.beginPath();
    path();
    pen.stroke();
  };
  for (const x of [side * 0.08, side * 0.94, w - side * 0.94, w - side * 0.08]) gold(1.4, () => { pen.moveTo(x, 0); pen.lineTo(x, h); });
  for (const x of [side / 2, w - side / 2]) for (let k = 0; k < 8; k += 1) {
    const y = ((k + 0.5) / 8) * h;
    gold(0.8, () => pen.arc(x, y, side * 0.24, k, k + 5));
    gold(0.8, () => pen.arc(x, y + h / 16, side * 0.12, 0, TAU));
    gold(0.7, () => { pen.moveTo(x - side * 0.3, y + h * 0.04); pen.quadraticCurveTo(x, y + h * 0.02, x + side * 0.3, y + h * 0.05); });
  }
}

// Washed linen: fine creases and a woven thread, pale enough to be dyed by its colour.
export function drawLinen(pen, w, h, what) {
  pen.fillStyle = what === 'colour' ? '#E9DCC8' : 'rgb(140,140,140)';
  pen.fillRect(0, 0, w, h);
  pen.lineCap = 'round';
  for (let k = 0; k < 46; k += 1) {
    const [x, y, l, a] = [hash(k * 1.7) * w, hash(k * 2.9) * h, (0.08 + 0.2 * hash(k * 4.3)) * w, 1.2 + hash(k * 5.9) * 0.9];
    over(w, h, x, y, l, (px, py) => {
      const path = () => { pen.moveTo(px - Math.cos(a) * l, py - Math.sin(a) * l); pen.quadraticCurveTo(px + l * 0.14, py, px + Math.cos(a) * l, py + Math.sin(a) * l); };
      if (what === 'height') ridge(pen, w * 0.012, k % 2 ? '200,200,200' : '84,84,84', path);
      else { pen.strokeStyle = k % 2 ? 'rgba(255,250,238,0.22)' : 'rgba(120,88,60,0.07)'; pen.lineWidth = w * 0.012; pen.beginPath(); path(); pen.stroke(); }
    });
  }
  pen.fillStyle = what === 'colour' ? 'rgba(110,84,60,0.07)' : 'rgba(90,90,90,0.25)';
  for (let x = 0; x < w; x += 3) { pen.fillRect(x, 0, 1, h); pen.fillRect(0, x, w, 1); }
}

// A cushion's cover: russet brocade with one great gold paisley medallion, corded at its seams.
export function drawBrocade(ground, thread) {
  return (pen, w, h, what) => {
    pen.fillStyle = what === 'colour' ? ground : what === 'gloss' ? gloss(0.66, 0) : 'rgb(120,120,120)';
    pen.fillRect(0, 0, w, h);
    pen.lineCap = 'round';
    const lay = (wide, path) => {
      if (what === 'height') { ridge(pen, w * 0.01 * wide, '215,215,215', path); return; }
      pen.strokeStyle = what === 'colour' ? 'rgba(' + thread + ',0.85)' : gloss(0.44, 0.65);
      pen.lineWidth = w * 0.009 * wide;
      pen.beginPath();
      path();
      pen.stroke();
    };
    const c = w / 2;
    // Small scrolls close all over, round a medallion of leaves.
    scrolls(pen, w, h, w / 7, (wide, path) => lay(0.62 * wide, path), 9);
    for (let k = 0; k < 14; k += 1) {
      const a = (k / 14) * TAU;
      lay(0.7, () => { pen.moveTo(c + Math.cos(a) * w * 0.05, c + Math.sin(a) * h * 0.05); pen.quadraticCurveTo(c + Math.cos(a + 0.3) * w * 0.14, c + Math.sin(a + 0.3) * h * 0.14, c + Math.cos(a) * w * 0.22, c + Math.sin(a) * h * 0.22); pen.quadraticCurveTo(c + Math.cos(a - 0.3) * w * 0.14, c + Math.sin(a - 0.3) * h * 0.14, c + Math.cos(a) * w * 0.05, c + Math.sin(a) * h * 0.05); });
    }
    lay(0.7, () => pen.arc(c, c, 0.045 * w, 0, TAU));
    pen.strokeStyle = what === 'colour' ? '#A06A34' : what === 'gloss' ? gloss(0.5, 0.5) : 'rgb(230,230,230)';
    pen.lineWidth = w * 0.02;
    pen.strokeRect(0, 0, w, h);
  };
}

// The travelling trunk's hide: near-black brown, scuffed pale at random, cracked and rubbed.
export function drawHide(pen, w, h, what) {
  pen.fillStyle = what === 'colour' ? '#321C12' : what === 'gloss' ? gloss(0.46, 0) : 'rgb(128,128,128)';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 120; k += 1) {
    const [x, y, r] = [hash(k * 1.7) * w, hash(k * 3.3) * h, (0.03 + 0.1 * hash(k * 5.1)) * w];
    over(w, h, x, y, r, (px, py) => {
      const wash = pen.createRadialGradient(px, py, 0, px, py, r);
      const ink = what === 'colour' ? (k % 2 ? '62,36,22' : '10,5,3') : what === 'gloss' ? (k % 2 ? '0,90,0' : '0,170,0') : k % 2 ? '150,150,150' : '100,100,100';
      wash.addColorStop(0, 'rgba(' + ink + ',0.28)');
      wash.addColorStop(1, 'rgba(' + ink + ',0)');
      pen.fillStyle = wash;
      pen.fillRect(px - r, py - r, 2 * r, 2 * r);
    });
  }
  pen.lineCap = 'round';
  for (let k = 0; k < 90; k += 1) {
    let [x, y] = [hash(k * 7.1) * w, hash(k * 8.3) * h];
    let a = hash(k * 9.7) * TAU;
    pen.strokeStyle = what === 'colour' ? 'rgba(140,92,56,0.42)' : what === 'gloss' ? gloss(0.75, 0, 0.6) : 'rgba(60,60,60,0.7)';
    pen.lineWidth = w * 0.0024;
    pen.beginPath();
    pen.moveTo(x, y);
    for (let j = 0; j < 5; j += 1) {
      a += (hash(k * 3 + j * 1.9) - 0.5) * 1.6;
      x += Math.cos(a) * w * 0.022;
      y += Math.sin(a) * w * 0.022;
      pen.lineTo(x, y);
    }
    pen.stroke();
  }
}

// Sixteen leather backs side by side, two rows of eight: raised bands, gilt rules and tooling, a
// title's label, the leather rubbed pale down its joints.
const LEATHERS = ['#5E2A22', '#70402C', '#6E5238', '#3C4234', '#2E3C50', '#582428', '#886644', '#4C3426', '#6E3E2E', '#465240', '#4A323C', '#785C3E', '#5E3426', '#36485C', '#7C5A38', '#363A3C'];
export function drawSpines(pen, w, h, what) {
  const [cw, ch] = [w / 8, h / 2];
  for (let k = 0; k < SPINES; k += 1) {
    const [x, y] = [(k % 8) * cw, k < 8 ? 0 : ch];
    const put = (u, v, a, b, colour, height, shine) => {
      pen.fillStyle = what === 'colour' ? colour : what === 'height' ? height : shine;
      pen.fillRect(x + u * cw, y + v * ch, a * cw, b * ch);
    };
    put(0, 0, 1, 1, LEATHERS[k], 'rgb(120,120,120)', gloss(0.52, 0));
    if (what !== 'gloss') for (let i = 0; i < 46; i += 1) {
      const v = hash(k * 91 + i * 3.7);
      put(hash(k * 53 + i * 1.3), v, 0.05 + 0.2 * hash(i * 2.2 + k), 0.004 + 0.02 * hash(i * 5.2), i % 2 ? 'rgba(255,214,160,0.07)' : 'rgba(0,0,0,0.14)', i % 2 ? 'rgba(160,160,160,0.3)' : 'rgba(80,80,80,0.3)', '#000');
    }
    const gilt = ['#D8A24A', '#C8903C', '#E0B468'][k % 3];
    const bands = 3 + (k % 3);
    for (let b = 0; b <= bands; b += 1) {
      const v = 0.07 + (0.84 * b) / bands;
      put(0, v - 0.011, 1, 0.022, 'rgba(255,190,120,0.16)', 'rgb(230,230,230)', gloss(0.44, 0));
      put(0, v + 0.012, 1, 0.008, 'rgba(0,0,0,0.45)', 'rgb(70,70,70)', gloss(0.7, 0));
      if ((b + k) % 4 !== 3) for (const d of [-0.022, 0.026]) put(0.04, v + d, 0.92, 0.006, gilt, 'rgb(140,140,140)', gloss(0.32, 0.9));
      if (b < bands && (b + k) % 2 === 0) {
        // A tooled flower between two bands.
        pen.strokeStyle = what === 'colour' ? gilt : what === 'height' ? 'rgb(90,90,90)' : gloss(0.32, 0.9);
        pen.lineWidth = cw * 0.035;
        for (const r of [0.07, 0.15]) {
          pen.beginPath();
          pen.arc(x + cw / 2, y + (v + 0.42 / bands) * ch, r * cw, 0, TAU);
          pen.stroke();
        }
      }
    }
    // The title, on a label of another leather.
    const t = 0.07 + 0.84 / bands + 0.03;
    put(0.08, t, 0.84, 0.84 / bands - 0.06, k % 2 ? 'rgba(20,8,6,0.75)' : 'rgba(120,30,20,0.7)', 'rgb(132,132,132)', gloss(0.5, 0));
    for (let l = 0; l < 3; l += 1) put(0.2 + 0.06 * hash(k + l), t + 0.022 + l * 0.034, 0.6 - 0.14 * hash(k * 3 + l), 0.012, gilt, 'rgb(110,110,110)', gloss(0.32, 0.9));
    // The joints either side rounded away into shade.
    if (what === 'colour') for (const s of [0, 1]) {
      const edge = pen.createLinearGradient(x + s * cw, 0, x + (s ? 0.76 : 0.24) * cw, 0);
      edge.addColorStop(0, 'rgba(0,0,0,0.6)');
      edge.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = edge;
      pen.fillRect(x, y, cw, ch);
    }
  }
  // The paper of every book's top edge, in the sheet's corner.
  if (what === 'colour') { pen.fillStyle = '#B89A6C'; pen.fillRect(0, 0, w * 0.006, h * 0.006); }
}

// White china painted in cobalt: scrolling stems and flowers between ruled bands.
export function drawChina(pen, w, h, what) {
  pen.fillStyle = what === 'colour' ? '#EDE6DA' : gloss(0.16, 0);
  pen.fillRect(0, 0, w, h);
  if (what !== 'colour') return;
  pen.lineCap = 'round';
  scrolls(pen, w, h, w / 10, (wide, path) => {
    pen.strokeStyle = 'rgba(40,66,140,0.8)';
    pen.lineWidth = w * 0.007 * wide;
    pen.beginPath();
    path();
    pen.stroke();
  }, 5);
  // Flowers set close, each ringed with leaves, and dots between.
  for (let k = 0; k < 40; k += 1) {
    const [x, y] = [hash(k * 2.3) * w, ((k + 0.5) / 40) * h];
    const s = w * (0.02 + 0.016 * hash(k * 5.3));
    over(w, h, x, y, s * 3, (px, py) => {
      for (const [n, out, long, wide, ink] of [[7, 1.5, 0.9, 0.36, 'rgba(58,92,170,0.85)'], [6, 0.7, 0.62, 0.42, 'rgba(26,44,110,0.92)']]) for (let q = 0; q < n; q += 1) {
        const a = (q / n) * TAU + k;
        pen.fillStyle = ink;
        pen.beginPath();
        pen.ellipse(px + Math.cos(a) * s * out, py + Math.sin(a) * s * out, s * long, s * wide, a, 0, TAU);
        pen.fill();
      }
      pen.fillStyle = '#EDE6DA';
      pen.beginPath();
      pen.arc(px, py, s * 0.3, 0, TAU);
      pen.fill();
    });
  }
}

// Gold cord: strands laid slantwise, dark between them.
export function drawRope(pen, w, h, what) {
  pen.fillStyle = what === 'colour' ? '#C8934A' : 'rgb(190,190,190)';
  pen.fillRect(0, 0, w, h);
  for (const d of [-h, 0, h]) {
    for (const [ink, wide, off] of what === 'colour' ? [['rgba(70,36,10,0.85)', 0.2, 0], ['rgba(255,214,140,0.45)', 0.16, 0.42]] : [['rgb(30,30,30)', 0.22, 0]]) {
      pen.strokeStyle = ink;
      pen.lineWidth = w * wide;
      pen.beginPath();
      pen.moveTo(-w * 0.2, d + h * (off - 0.2));
      pen.lineTo(w * 1.2, d + h * (off + 1.2));
      pen.stroke();
    }
  }
}

// A plaid of slate blue crossed with russet, cream lines between, in a twill.
export function drawPlaid(pen, w, h, what) {
  pen.fillStyle = what === 'colour' ? '#565E6C' : 'rgb(128,128,128)';
  pen.fillRect(0, 0, w, h);
  if (what === 'colour') for (const [ink, at, wide] of [['142,86,56,0.6', 0, 0.2], ['34,36,46,0.5', 0.4, 0.1], ['150,112,74,0.5', 0.6, 0.09], ['214,190,150,0.6', 0.29, 0.022], ['214,190,150,0.5', 0.79, 0.022], ['110,58,42,0.5', 0.84, 0.09]]) {
    pen.fillStyle = 'rgba(' + ink + ')';
    pen.fillRect(at * w, 0, wide * w, h);
    pen.fillRect(0, at * h, w, wide * h);
  }
  pen.lineWidth = 1.2;
  for (let k = -h; k < w; k += 4) {
    pen.strokeStyle = what === 'colour' ? 'rgba(0,0,0,0.13)' : 'rgba(60,60,60,0.6)';
    pen.beginPath();
    pen.moveTo(k, 0);
    pen.lineTo(k + h, h);
    pen.stroke();
  }
}

// What the room's metal and polished wood mirror until the room itself has been taken
// (storyboard/wear/probe.js), and what its modelled pieces always do: rows of warm round lamps on a
// dark brown wall, the pale eye overhead, a dim floor.
export function lampedRoom() {
  const [w, h] = [256, 128];
  const data = new Uint16Array(w * h * 4);
  for (let j = 0; j < h; j += 1) {
    const lat = ((j + 0.5) / h - 0.5) * Math.PI;
    for (let i = 0; i < w; i += 1) {
      const lon = ((i + 0.5) / w) * TAU;
      const rgb = lat > 0 ? [0.075 - 0.02 * lat, 0.04 - 0.01 * lat, 0.022 - 0.003 * lat] : [0.04, 0.02, 0.011];
      for (const [row, off] of [[0.36, 0], [0.18, 0.5], [0.02, 0], [-0.13, 0.5], [-0.26, 0]]) {
        const u = (lon / TAU) * 25 + off;
        const d = Math.hypot((u - Math.round(u)) * (TAU / 25), (lat - row) * 1.1);
        const k = d < 0.045 ? 1 : Math.exp(-(((d - 0.045) / 0.018) ** 2)) * 0.6;
        rgb[0] += 4.2 * k;
        rgb[1] += 2.5 * k;
        rgb[2] += 1.2 * k;
      }
      const eye = Math.exp(-(((Math.PI / 2 - lat) / 0.3) ** 2));
      rgb[0] += 1.3 * eye;
      rgb[1] += 1.2 * eye;
      rgb[2] += 1.5 * eye;
      rgb.forEach((v, c) => { data[(j * w + i) * 4 + c] = THREE.DataUtils.toHalfFloat(v); });
      data[(j * w + i) * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
    }
  }
  const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
