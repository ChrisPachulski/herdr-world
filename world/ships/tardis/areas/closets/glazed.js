// What the sick bay and the bathroom are both made with: glazed tiles, skins with their relief drawn
// from the same strokes, walls that stop at the door, sections swept round an arch, a window whose
// light falls through its own picture onto whatever it reaches, and clear glass.
import { THREE, std, canvasTex, FRONT } from './kit.js';
import { hash, dataTex, reliefOf, turned as lathe, bar as limb, block as eased } from '../../props/bedroom-kit.js';
import { LOW } from '../glowing.js';
import { selfIn } from '../../self.js';

export { LOW };
export const TAU = Math.PI * 2;
export const PAGE = !LOW && typeof globalThis.document?.createElementNS === 'function';

///////////////
// Skins
///////////////

// A material from one drawing, draw(pen, w, h, what) called for its 'colour', its 'height' and its
// 'gloss' (green how rough, blue how metal), each at its own size in pixels; the drawing covers
// `per` [across, up] metres of a face whose uv is in metres.
export function skin(draw, { size = [512, 512], relief = null, sheen = null, per = [1, 1], rough = 0.6, metal = 0, strength = 2, bump = 1, side = THREE.FrontSide, color = '#FFFFFF', tinted = false } = {}) {
  const lay = (texture) => {
    if (!texture) return null;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1 / per[0], 1 / per[1]);
    return texture;
  };
  const k = LOW ? 0.5 : 1;
  const material = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side, vertexColors: tinted });
  material.map = lay(canvasTex(size[0] * k, size[1] * k, (pen, w, h) => draw(pen, w, h, 'colour')));
  if (LOW) return material;
  const [rw, rh] = relief ?? [size[0] / 2, size[1] / 2];
  material.normalMap = strength ? lay(reliefOf(rw, rh, (pen, w, h) => draw(pen, w, h, 'height'), strength)) : null;
  material.normalScale.set(bump, bump);
  if (sheen) {
    material.roughnessMap = material.metalnessMap = lay(dataTex(...sheen, (pen, w, h) => draw(pen, w, h, 'gloss')));
    material.roughness = material.metalness = 1;
  }
  return material;
}

export const grey = (v) => { const g = Math.round(v * 255); return `rgb(${g},${g},${g})`; };
export const gloss = (rough, metal = 0, alpha = 1) => `rgba(0,${Math.round(rough * 255)},${Math.round(metal * 255)},${alpha})`;

// A wall of bevelled tiles, cols by rows to the drawing, `shift` the share of a tile each other row
// stands along; ink(k) gives a tile's [hue, saturation, lightness]. The glaze pools dark in the
// middle and thins pale over the bevels, and is crazed fine all over.
export function tiles({ cols, rows, shift = 0, grout = '#6E685C', ink, gap = 0.03, bevel = 0.16, craze = 7, rough = 0.12 }) {
  return (pen, w, h, what) => {
    const [tw, th] = [w / cols, h / rows];
    const least = Math.min(tw, th);
    pen.fillStyle = what === 'colour' ? grout : what === 'height' ? grey(0.12) : gloss(0.8);
    pen.fillRect(0, 0, w, h);
    for (let j = 0; j < rows; j += 1) for (let i = 0; i <= cols; i += 1) {
      const k = (i % cols) + j * cols;
      const x = (i - (j % 2 ? shift : 0)) * tw + least * gap * 0.5;
      const y = j * th + least * gap * 0.5;
      const [a, b] = [tw - least * gap, th - least * gap];
      if (x > w || x + a < 0) continue;
      const e = least * bevel;
      if (what === 'gloss') { pen.fillStyle = gloss(rough + 0.05 * hash(k * 3.1)); pen.fillRect(x, y, a, b); continue; }
      if (what === 'height') {
        for (let s = 0; s <= 8; s += 1) { pen.fillStyle = grey(0.3 + 0.045 * s); const d = (e * s) / 8; pen.fillRect(x + d, y + d, a - 2 * d, b - 2 * d); }
        // The hand's unevenness in the glaze.
        const [px, py, r] = [x + a * (0.2 + 0.6 * hash(k * 2.3)), y + b * (0.2 + 0.6 * hash(k * 4.1)), least * 0.6];
        const swell = pen.createRadialGradient(px, py, 0, px, py, r);
        swell.addColorStop(0, hash(k * 5.3) > 0.5 ? 'rgba(200,200,200,0.35)' : 'rgba(130,130,130,0.35)');
        swell.addColorStop(1, 'rgba(165,165,165,0)');
        pen.fillStyle = swell;
        pen.fillRect(x + e, y + e, a - 2 * e, b - 2 * e);
        continue;
      }
      const [hue, sat, light] = ink(k, i % cols, j);
      const tone = (l, al = 1) => `hsla(${hue},${sat}%,${Math.max(0, Math.min(100, l))}%,${al})`;
      pen.fillStyle = tone(light);
      pen.fillRect(x, y, a, b);
      const edge = (l, points) => { pen.fillStyle = tone(l); pen.beginPath(); points.forEach(([p, q]) => pen.lineTo(p, q)); pen.fill(); };
      edge(light * 1.22 + 3, [[x, y], [x + a, y], [x + a - e, y + e], [x + e, y + e]]);
      edge(light * 0.72, [[x, y + b], [x + a, y + b], [x + a - e, y + b - e], [x + e, y + b - e]]);
      edge(light * 1.08 + 1, [[x, y], [x + e, y + e], [x + e, y + b - e], [x, y + b]]);
      edge(light * 0.86, [[x + a, y], [x + a - e, y + e], [x + a - e, y + b - e], [x + a, y + b]]);
      const pool = pen.createRadialGradient(x + a * (0.3 + 0.4 * hash(k * 7.7)), y + b * (0.35 + 0.4 * hash(k * 9.1)), 0, x + a / 2, y + b / 2, Math.max(a, b) * 0.6);
      pool.addColorStop(0, tone(light * 0.8, 0.7));
      pool.addColorStop(1, tone(light * 1.12, 0));
      pen.fillStyle = pool;
      pen.fillRect(x + e, y + e, a - 2 * e, b - 2 * e);
      pen.strokeStyle = tone(light * 0.5, 0.16);
      pen.lineWidth = Math.max(0.6, w / 1600);
      for (let c = 0; c < craze; c += 1) {
        let [p, q] = [x + a * hash(k * 11 + c * 3.1), y + b * hash(k * 13 + c * 5.7)];
        pen.beginPath();
        pen.moveTo(p, q);
        for (let s = 0; s < 3; s += 1) { p = Math.min(x + a, Math.max(x, p + (hash(k + c * 7 + s * 1.9) - 0.5) * a * 0.6)); q = Math.min(y + b, Math.max(y, q + (hash(k * 2 + c * 3 + s * 2.7) - 0.5) * b * 0.6)); pen.lineTo(p, q); }
        pen.stroke();
      }
    }
  };
}

// Old limewash or plaster: soft clouds of light and dark, a fine tooth.
export function plaster(base, pale, dark, grit = 5000, cloud = 0.16) {
  return (pen, w, h, what) => {
    pen.fillStyle = what === 'colour' ? base : grey(0.5);
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 40; k += 1) {
      const [x, y, r] = [hash(k * 3.1) * w, hash(k * 5.7) * h, (0.06 + 0.16 * hash(k * 7.9)) * w];
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
        if (x + dx + r < 0 || x + dx - r > w || y + dy + r < 0 || y + dy - r > h) continue;
        const wash = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        const ink = what === 'colour' ? (k % 2 ? pale : dark) : k % 2 ? '160,160,160' : '100,100,100';
        wash.addColorStop(0, `rgba(${ink},${what === 'colour' ? cloud : 0.16})`);
        wash.addColorStop(1, `rgba(${ink},0)`);
        pen.fillStyle = wash;
        pen.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
      }
    }
    for (let k = 0; k < grit; k += 1) {
      pen.fillStyle = what === 'colour' ? `rgba(${k % 3 ? dark : pale},0.14)` : k % 3 ? 'rgba(70,70,70,0.4)' : 'rgba(190,190,190,0.4)';
      const s = 0.8 + 2 * hash(k * 4.3) ** 3;
      pen.fillRect(hash(k * 1.9) * w, hash(k * 2.9) * h, s, s);
    }
  };
}

// Copper or brass beaten by hand: close soft dimples.
export function beaten(pen, w, h, what) {
  pen.fillStyle = what === 'colour' ? '#FFFFFF' : grey(0.6);
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 260; k += 1) {
    const [x, y, r] = [hash(k * 3.3 + 1) * w, hash(k * 5.9 + 2) * h, w * (0.035 + 0.03 * hash(k * 7.7))];
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
      if (x + dx + r < 0 || x + dx - r > w || y + dy + r < 0 || y + dy - r > h) continue;
      const g = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      const ink = what === 'colour' ? (k % 3 ? '150,96,70' : '255,246,226') : '70,70,70';
      g.addColorStop(0, `rgba(${ink},${what === 'colour' ? 0.14 : 0.55})`);
      g.addColorStop(1, `rgba(${ink},0)`);
      pen.fillStyle = g;
      pen.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
    }
  }
}

// Plain cloth: soft creases and a breath of unevenness, no weave to swim when seen from far; `stripes`
// [colour, how many, how wide a share] run down it.
export const cloth = (ground, stripes = []) => (pen, w, h, what) => {
  const colour = what === 'colour';
  pen.fillStyle = colour ? ground : grey(0.5);
  pen.fillRect(0, 0, w, h);
  if (colour) for (const [ink, many, wide, off = 0.3] of stripes) { pen.fillStyle = ink; for (let k = 0; k < many; k += 1) pen.fillRect((k + off) * (w / many), 0, w * wide, h); }
  pen.lineCap = 'round';
  for (let k = 0; k < 22; k += 1) {
    const [x, y, l, a] = [hash(k * 1.7) * w, hash(k * 2.9) * h, (0.1 + 0.2 * hash(k * 4.3)) * w, 1.2 + hash(k * 5.9) * 0.9];
    for (const [wide, al] of [[0.05, 0.1], [0.028, 0.16], [0.012, 0.22]]) {
      pen.lineWidth = w * wide;
      pen.strokeStyle = colour ? `rgba(${k % 2 ? '255,252,244' : '70,60,60'},${al * (k % 2 ? 0.5 : 0.22)})` : `rgba(${k % 2 ? '255,255,255' : '0,0,0'},${al * 1.4})`;
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { if (x + dx + l < 0 || x + dx - l > w || y + dy + l < 0 || y + dy - l > h) continue; pen.beginPath(); pen.moveTo(x + dx - Math.cos(a) * l, y + dy - Math.sin(a) * l); pen.quadraticCurveTo(x + dx + l * 0.14, y + dy, x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); pen.stroke(); }
    }
  }
};

///////////////
// Shapes
///////////////

// The bedroom's turned shapes and bars with no more sides than their size can show: a tap is not
// drawn as fine as a bath.
const sidesFor = (r) => (r < 0.012 ? 4 : r < 0.03 ? 5 : r < 0.06 ? 7 : r < 0.13 ? 9 : 15);
export function turned(profile, sides = 18, reeds = null) {
  const made = lathe(profile, reeds ? sides : Math.min(sides, sidesFor(Math.max(...profile.map(([r]) => r)))), reeds);
  // Where it closes to a point the faces with no width are left out.
  const [p, all, kept] = [made.attributes.position, made.index.array, []];
  const same = (a, b) => Math.abs(p.getX(a) - p.getX(b)) + Math.abs(p.getY(a) - p.getY(b)) + Math.abs(p.getZ(a) - p.getZ(b)) < 1e-7;
  for (let k = 0; k < all.length; k += 3) if (!same(all[k], all[k + 1]) && !same(all[k + 1], all[k + 2]) && !same(all[k], all[k + 2])) kept.push(all[k], all[k + 1], all[k + 2]);
  made.setIndex(kept);
  return made;
}
export const bead = (r, y, tall, out = tall * 0.6) => [[r, y], [r + out, y + tall * 0.5], [r, y + tall]];
export const bar = (points, r, segs = 12, sides = 6, how = {}) => {
  const thick = typeof r === 'function' ? Math.max(r(0), r(0.5)) : r;
  return limb(points, r, segs < 3 ? segs : how.fine ? segs : Math.max(3, Math.round(segs * 0.45)), Math.min(sides, thick < 0.0095 ? 3 : thick < 0.014 ? 4 : thick < 0.03 ? 5 : 7), how);
};
export const ball = (r) => new THREE.SphereGeometry(r, ...(r < 0.012 ? [4, 3] : r < 0.022 ? [5, 3] : r < 0.05 ? [7, 5] : [12, 8]));
export const hoop = (r, thick) => new THREE.TorusGeometry(r, thick, thick < 0.0085 ? 3 : 4, r < 0.025 ? 6 : r < 0.06 ? 11 : 16);
export const post = (a, b, h) => new THREE.CylinderGeometry(a, b, h, Math.max(3, sidesFor(Math.max(a, b)) - 1), 1, Math.max(a, b) < 0.012);
// One of the ship's roundels, its lens d across, for the materials `fins` and `lens`: the frame's face
// a plain hexagon, as the lens stands over its middle.
export function rosette(d, proud = 0.025, round = 12) {
  const r = d * 0.95;
  const position = [];
  const uv = [];
  const point = (x, y, z) => { position.push(x, y, z); uv.push(0.5 + x / (2 * r), 0.5 + y / (2 * r)); };
  for (let k = 0; k < 6; k += 1) {
    const [a, b] = [k, k + 1].map((q) => Math.PI / 6 + (q * Math.PI) / 3).map((t) => [Math.cos(t) * r, Math.sin(t) * r]);
    point(0, 0, proud); point(...a, proud); point(...b, proud);
    point(...a, proud); point(...a, 0); point(...b, 0);
    point(...a, proud); point(...b, 0); point(...b, proud);
  }
  const frame = new THREE.BufferGeometry();
  frame.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  frame.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  frame.computeVertexNormals();
  return { frame, lens: new THREE.CircleGeometry(d * 0.53, round).translate(0, 0, proud + 0.002) };
}
// The front of a drawer or a door, its edges bevelled, nothing drawn behind it.
export function front(w, h, d, b = 0.008) {
  const [x, y, p, q] = [w / 2, h / 2, w / 2 - b, h / 2 - b];
  const c = [[-p, -q, d], [p, -q, d], [p, q, d], [-p, q, d], [-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0]];
  const position = [];
  const uv = [];
  for (const f of [[0, 1, 2, 3], [4, 5, 1, 0], [5, 6, 2, 1], [6, 7, 3, 2], [7, 4, 0, 3]]) for (const i of [0, 1, 2, 0, 2, 3]) { position.push(...c[f[i]]); uv.push(c[f[i]][1] + w, c[f[i]][0] + h); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}
// A board, its edges eased where it is thick enough for that to show.
export const block = (w, h, d, b, seed) => (Math.min(w, h, d) < 0.0205 ? new THREE.BoxGeometry(w, h, d) : eased(w, h, d, b, seed));

// The four walls between two heights, open at the doorway, uv in metres from each piece's foot.
export function walls(ctx, pile, material, y0, y1, { back = true, lift = 0 } = {}) {
  const { c, half, deep } = ctx;
  const long = deep - FRONT;
  const mid = -(FRONT + deep) / 2;
  const face = (w, h) => { const p = new THREE.PlaneGeometry(w, h); const uv = p.attributes.uv; for (let i = 0; i < 4; i += 1) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); return p; };
  const y = (y0 + y1) / 2;
  for (const s of [-1, 1]) pile.put(material, face(long, y1 - y0), [s * (half - lift), y, mid], [0, (-s * Math.PI) / 2, 0]);
  if (back) pile.put(material, face(half * 2, y1 - y0), [0, y, -deep + lift]);
  const side = half - c.w / 2;
  const top = Math.min(y1, c.t);
  if (y0 < c.t) for (const s of [-1, 1]) pile.put(material, face(side, top - y0), [(s * (half + c.w / 2)) / 2, (y0 + top) / 2, -FRONT - lift], [0, Math.PI, 0]);
  if (y1 > c.t) { const low = Math.max(y0, c.t); pile.put(material, face(half * 2, y1 - low), [0, (low + y1) / 2, -FRONT - lift], [0, Math.PI, 0]); }
}

// A section [[out from the wall, up], ...] run round the walls at height y, broken at the doorway, and
// on the back wall for `gap` metres either side of its middle.
export function run(ctx, pile, material, y, section, moulding, gap = 0) {
  const { c, half, deep } = ctx;
  const long = deep - FRONT;
  const mid = -(FRONT + deep) / 2;
  for (const s of [-1, 1]) pile.put(material, moulding(section, long, 0), [s * half, y, mid], [0, (-s * Math.PI) / 2, 0]);
  if (gap) for (const s of [-1, 1]) pile.put(material, moulding(section, half - gap, 0), [(s * (half + gap)) / 2, y, -deep]);
  else pile.put(material, moulding(section, half * 2, 0), [0, y, -deep]);
  if (y < c.t) for (const s of [-1, 1]) pile.put(material, moulding(section, half - c.w / 2, 0), [(s * (half + c.w / 2)) / 2, y, -FRONT], [0, Math.PI, 0]);
  else pile.put(material, moulding(section, half * 2, 0), [0, y, -FRONT], [0, Math.PI, 0]);
}

// The outline of a round-headed opening w wide and h tall standing on y = 0, from its left foot over
// its crown to its right, in `n` steps round the head.
export function arch(w, h, n = 20) {
  const r = w / 2;
  const points = [[-r, 0]];
  for (let i = 0; i <= n; i += 1) { const a = Math.PI * (1 - i / n); points.push([Math.cos(a) * r, h - r + Math.sin(a) * r]); }
  points.push([r, 0]);
  return points;
}

// A section [[out, forward], ...] swept along a flat path [[x, y], ...] facing +z: `out` stands off
// the path to the left of the way it runs. The path is closed round if `closed`.
export function swept(path, section, closed = false) {
  const n = path.length;
  const position = [];
  const uv = [];
  const index = [];
  let far = 0;
  const m = section.length;
  const count = closed ? n + 1 : n;
  for (let i = 0; i < count; i += 1) {
    const p = path[i % n];
    const a = path[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const [d0, d1] = [[p[0] - a[0], p[1] - a[1]], [b[0] - p[0], b[1] - p[1]]].map(([x, y]) => { const l = Math.hypot(x, y); return l ? [x / l, y / l] : null; });
    const [u, v] = [d0 ?? d1, d1 ?? d0];
    const mid = [-(u[1] + v[1]) / 2, (u[0] + v[0]) / 2];
    const k = 1 / Math.max(0.3, mid[0] ** 2 + mid[1] ** 2);
    if (i) far += Math.hypot(p[0] - a[0], p[1] - a[1]);
    let round = 0;
    section.forEach(([out, z], j) => {
      if (j) round += Math.hypot(out - section[j - 1][0], z - section[j - 1][1]);
      position.push(p[0] + mid[0] * k * out, p[1] + mid[1] * k * out, z);
      uv.push(round, far);
    });
  }
  for (let i = 0; i < count - 1; i += 1) for (let j = 0; j < m - 1; j += 1) {
    const a = i * m + j;
    index.push(a, a + m, a + 1, a + 1, a + m, a + m + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

///////////////
// Light
///////////////

// What a room's metal, glass and glaze mirror: a small sky drawn once, paint(x, y, z) giving the
// light [r, g, b] seen that way from the room's middle, in the room's own directions.
export function mirrored(ctx, paint, [w, h] = [192, 96]) {
  if (!PAGE) return null;
  const data = new Uint16Array(w * h * 4);
  const e = ctx.toRoom.elements;
  for (let j = 0; j < h; j += 1) {
    const lat = ((j + 0.5) / h - 0.5) * Math.PI;
    for (let i = 0; i < w; i += 1) {
      const lon = ((i + 0.5) / w - 0.5) * TAU;
      const [x, y, z] = [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
      const got = paint(e[0] * x + e[4] * y + e[8] * z, e[1] * x + e[5] * y + e[9] * z, e[2] * x + e[6] * y + e[10] * z);
      for (let k = 0; k < 3; k += 1) data[(j * w + i) * 4 + k] = THREE.DataUtils.toHalfFloat(got[k]);
      data[(j * w + i) * 4 + 3] = 15360;
    }
  }
  const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const chained = (material, name, change) => {
  const was = material.onBeforeCompile;
  const key = material.customProgramCacheKey?.() ?? '';
  material.onBeforeCompile = (shader, renderer) => { was?.call(material, shader, renderer); change(shader); };
  material.customProgramCacheKey = () => name + ' ' + key;
  return material;
};

// The light through a window in the back wall. `map` its picture, black where there is no glass;
// `low` its lower left corner and `size` its width and height in the room; `way` the way to the sun
// outside; `sun` the sunlight's strength and `shine` the mirrored window's; `block` a box
// [[x, y, z], [x, y, z]] that stands in its way. Returns day(material), to be laid over the kit's
// light(material): the picture falls in its own colours where the sun reaches, and every glossy
// thing mirrors the window from where it really stands.
export function daylight(ctx, { map, low, size, way, sun = 1, shine = 1, soft = 2.6, tint = '#FFFFFF', block = [[0, -9, 0], [0, -9, 0]] }) {
  const shared = {
    dayMap: { value: map }, dayLow: { value: new THREE.Vector3(low[0], low[1], -ctx.deep + 0.02) }, daySize: { value: new THREE.Vector2(...size) },
    dayWay: { value: new THREE.Vector3(...way).normalize() }, dayPower: { value: new THREE.Vector3(sun, shine, soft) }, dayTint: { value: new THREE.Color(tint) },
    dayBoxLow: { value: new THREE.Vector3(...block[0]) }, dayBoxHigh: { value: new THREE.Vector3(...block[1]) },
  };
  const day = (material) => (LOW ? material : chained(material, 'tardis-day', (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.fragmentShader = `uniform sampler2D dayMap;
uniform vec3 dayLow;
uniform vec2 daySize;
uniform vec3 dayWay;
uniform vec3 dayPower;
uniform vec3 dayTint;
uniform vec3 dayBoxLow;
uniform vec3 dayBoxHigh;
vec3 dayFrom(vec3 at, vec3 way, float blur) {
  if (way.z > -0.02) return vec3(0.0);
  float k = (dayLow.z - at.z) / way.z;
  vec2 uv = (at.xy + way.xy * k - dayLow.xy) / daySize;
  if (k < 0.03 || uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec3(0.0);
  vec3 a = (dayBoxLow - at) / way;
  vec3 b = (dayBoxHigh - at) / way;
  vec3 near = min(a, b);
  vec3 far = max(a, b);
  float in0 = max(max(near.x, near.y), near.z);
  float out0 = min(min(far.x, far.y), far.z);
  float open = 1.0 - smoothstep(0.0, 0.12, out0 - max(in0, 0.0)) * step(0.05, in0);
  return textureLod(dayMap, uv, blur).rgb * open;
}
` + shader.fragmentShader.replace('#include <opaque_fragment>', `{
  vec3 dayN = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
  vec3 dayE = normalize(vInRoom - (toRoom * vec4(cameraPosition, 1.0)).xyz);
  float dayOn = max(dot(dayN, dayWay), 0.0);
  outgoingLight += diffuseColor.rgb * (1.0 - 0.6 * metalnessFactor) * dayTint * dayFrom(vInRoom, dayWay, dayPower.z) * dayOn * dayPower.x;
  float dayRim = pow(1.0 - max(dot(-dayE, dayN), 0.0), 3.0);
  float dayGloss = clamp(1.0 - roughnessFactor * 1.4, 0.0, 1.0);
  outgoingLight += mix(vec3(0.07 + 0.6 * dayRim), diffuseColor.rgb, metalnessFactor) * dayTint * dayFrom(vInRoom, reflect(dayE, dayN), 2.2 + 8.0 * roughnessFactor) * dayGloss * dayPower.y;
}
#include <opaque_fragment>`);
  }));
  day.power = shared.dayPower.value;
  return day;
}

// A material whose own colour glows by `k`, as liquid does with a lamp behind it.
export const glowing = (material, k) => chained(material, 'tardis-glow' + k, (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * ' + k.toFixed(3) + ';');
});

// Coral as the ship grows it: a limb up a corner, lumped and forked, given its two limbs' points.
export const coralSkin = (mats) => {
  const bone = std('#FFFFFF', { rough: 0.8, flat: false, emissive: '#1C1A18' });
  bone.color.setRGB(1.35, 1.5, 1.75);               // the skin's tan paled to bone, against lamps this warm
  bone.map = bone.bumpMap = mats.coral.map;
  bone.bumpScale = 2.2;
  return bone;
};
export function limbs(coral, room, material, { half, tall, x: sx, z, sz, seed, reach = 1 }) {
  const x = sx * half;
  const at = (a, y, b) => [x - sx * a, y, z - sz * b];
  const full = sz < 0 && !LOW;                      // the pair beside the door are seen only on turning round
  coral(room, [at(0.07, -0.06, 0.08), at(0.1, 0.5, 0.09), at(0.05, 1.2, 0.06), at(0.1, 2.0, 0.11), at(0.2, 2.65, 0.2), at(0.52 * reach, tall - 0.14, 0.42 * reach), at(1.15 * reach, tall - 0.01, 0.8 * reach)], 0.115, 0.045, material, full ? 16 : 11, full ? 8 : 6, seed);
  if (sz < 0) coral(room, [at(0.08, 1.62, 0.09), at(0.09, 2.1, 0.19), at(0.12, 2.6, 0.42), at(0.24, tall - 0.12, 0.8), at(0.42, tall + 0.01, 1.3)], 0.036, 0.03, material, LOW ? 7 : 8, 5, seed + 3);
}

// Clear glass: see-through where it is dark, solid where it shines or is seen edge on.
export const clear = (material) => chained(Object.assign(material, { depthWrite: false }), 'tardis-clear', (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `{
  float clearRim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5);
  float clearLit = dot(max(outgoingLight, 0.0), vec3(0.3));
  diffuseColor.a = clamp(diffuseColor.a * (0.5 + 3.0 * clearRim) + clearLit * clearLit * 0.8, 0.0, 1.0);
}
#include <opaque_fragment>`);
});

// The layer a room's own things are on for its looking glass, which draws nothing of the rest of the ship.
const OWN = 5;

// A mirror that shows the room it hangs in (its group marked `userData.closet`): while it is seen from
// nearer than `reach`, the room is drawn again from the eye's reflection in its plane, clipped at the
// glass, and laid on it with a silvered edge. `light`: what whoever looks in it stands in (self.js); `fit`: as
// finely as the page is drawn, for one that is stood close to; `alone`: the room without them, for water, which
// shows them more plainly than it shows the room (bathhouse.js face).
export function looking(shape, [w, h], { px = 512, reach = 6, tint = '#E6E4DA', light = null, fit = false, alone = false } = {}) {
  const target = new THREE.WebGLRenderTarget(px, Math.round((px * h) / w), {});
  const textureMatrix = new THREE.Matrix4();
  const material = new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(tint) }, picture: { value: target.texture }, textureMatrix: { value: textureMatrix }, size: { value: new THREE.Vector2(w / 2, h / 2) } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vSeen; varying vec2 vFlat; void main() { vSeen = textureMatrix * vec4(position, 1.0); vFlat = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 tint; uniform sampler2D picture; uniform vec2 size; varying vec4 vSeen; varying vec2 vFlat;
      void main() {
        vec2 q = abs(vFlat) / size;
        float edge = smoothstep(0.8, 1.0, max(q.x, q.y));
        float spots = smoothstep(0.55, 1.0, sin(vFlat.x * 91.0 + sin(vFlat.y * 63.0) * 2.0) * sin(vFlat.y * 87.0 + sin(vFlat.x * 71.0) * 2.0)) * edge;
        gl_FragColor = vec4(texture2DProj(picture, vSeen).rgb * tint * (1.0 - 0.35 * edge) * (1.0 - 0.6 * spots) + vec3(0.03, 0.03, 0.026), 1.0);
      }`,
  });
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(shape, 12), material);
  const [plane, normal, where, eye, look, aim, view] = [new THREE.Plane(), ...Array.from({ length: 6 }, () => new THREE.Vector3())];
  const turn = new THREE.Matrix4();
  const [clip, q] = [new THREE.Vector4(), new THREE.Vector4()];
  const virtual = new THREE.PerspectiveCamera();
  virtual.layers.set(OWN);
  // The picture is toned and coded as the page is, which three.js does for a headset's picture alone, so
  // that every material is drawn into it with the program it already has.
  target.isXRRenderTarget = true;
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const page = new THREE.Vector2();
  let ready = false;
  let since = 8;
  let last = [];
  const prepare = (scene) => {
    let room = glass;
    while (room.parent && !room.userData.closet) room = room.parent;
    scene.traverse((o) => { if (o.isLight) o.layers.enable(OWN); });
    room.traverse((o) => { if (o.isMesh && o !== glass) o.layers.enable(OWN); });
    ready = true;
  };
  glass.onBeforeRender = (renderer, scene, camera) => {
    if (!ready) prepare(scene);
    where.setFromMatrixPosition(glass.matrixWorld);
    eye.setFromMatrixPosition(camera.matrixWorld);
    if (where.distanceTo(eye) > reach) return;
    normal.set(0, 0, 1).applyMatrix4(turn.extractRotation(glass.matrixWorld));
    view.subVectors(where, eye);
    if (view.dot(normal) > 0) return;
    // Every other frame while the eye moves, every eighth while it is still.
    const moved = last.some((v, i) => Math.abs(v - camera.matrixWorld.elements[i]) > 1e-4);
    since += 1;
    const me = selfIn(scene);
    if (since < (moved || me.stirring ? 2 : 8)) return;
    since = 0;
    last = camera.matrixWorld.elements.slice();
    view.reflect(normal).negate().add(where);
    turn.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(turn).add(eye);
    aim.subVectors(where, look).reflect(normal).negate().add(where);
    virtual.position.copy(view);
    virtual.up.set(0, 1, 0).applyMatrix4(turn).reflect(normal);
    virtual.lookAt(aim);
    virtual.near = camera.near;
    virtual.far = camera.far;
    virtual.updateMatrixWorld();
    virtual.projectionMatrix.copy(camera.projectionMatrix);
    textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(virtual.projectionMatrix).multiply(virtual.matrixWorldInverse).multiply(glass.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(normal, where).applyMatrix4(virtual.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = virtual.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    [e[2], e[6], e[10], e[14]] = [clip.x, clip.y, clip.z + 1, clip.w];
    if (fit) { renderer.getDrawingBufferSize(page).multiplyScalar(LOW ? Math.min(1, 640 / page.x) : Math.min(1.4, 1800 / page.x)).round(); target.setSize(page.x, page.y); }
    glass.visible = false;
    const before = renderer.getRenderTarget();
    const [xr, shadows] = [renderer.xr.enabled, renderer.shadowMap.autoUpdate];
    renderer.xr.enabled = renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    if (alone) renderer.render(scene, virtual);
    else me.seen(renderer, virtual, { at: where, normal, coded: true, light }, () => renderer.render(scene, virtual));
    renderer.xr.enabled = xr;
    renderer.shadowMap.autoUpdate = shadows;
    renderer.setRenderTarget(before);
    if (camera.viewport !== undefined) renderer.state.viewport(camera.viewport);
    glass.visible = true;
  };
  return glass;
}
