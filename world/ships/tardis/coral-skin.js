// The ship's coral, one skin wherever it grows: the console room's struts (coral.js), the corridors' trunks
// (areas/halls), the bedroom's growths (areas/zero-walls.js). Plaster laid on by hand, lumped and pitted, with a
// slit or two where it has split, and blotches of gold, brown and grey-green a hand or two across.
import { THREE } from '../../../storyboard/rig.js';

export const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

// Smooth noise over a lattice of 'nx' by 'ny' cells that repeats, for a tile 'w' by 'h'.
export const smooth = (t) => t * t * (3 - 2 * t);
export const step = (a, b, v) => smooth(Math.min(1, Math.max(0, (v - a) / (b - a))));
export function mottle(w, h, nx, ny, seed) {
  const grid = Float32Array.from({ length: nx * ny }, (_, i) => hash(i + seed * 917));
  return (x, y) => {
    const [u, v] = [(((x / w) % 1) + 1) % 1 * nx, (((y / h) % 1) + 1) % 1 * ny];
    const [i, j] = [Math.floor(u) % nx, Math.floor(v) % ny];
    const [a, b] = [smooth(u - Math.floor(u)), smooth(v - Math.floor(v))];
    const [i1, j1] = [(i + 1) % nx, (j + 1) % ny];
    return (grid[j * nx + i] * (1 - a) + grid[j * nx + i1] * a) * (1 - b) + (grid[j1 * nx + i] * (1 - a) + grid[j1 * nx + i1] * a) * b;
  };
}

// The skin's two tiles, made once. One turn around a limb is one tile, and a tile is twice as long as it is
// wide. Wear: red carries the grain, green the light left in a pit, blue the brown stain. Slope: the lean of
// the surface.
let made;
export function tiles() {
  if (made) return made;
  const w = 512, h = 1024;
  const wear = new Uint8ClampedArray(w * h * 4);
  const slope = new Uint8ClampedArray(w * h * 4);
  const height = new Float32Array(w * h);
  const pit = new Float32Array(w * h);
  const [lump, trowel, grit, stain, fray] = [[7, 13], [26, 46], [92, 160], [6, 10], [31, 54]].map(([nx, ny], k) => mottle(w, h, nx, ny, k + 1));
  for (let y = 0, i = 0; y < h; y += 1) for (let x = 0; x < w; x += 1, i += 1) {
    height[i] = 4 * lump(x, y) + 2 * trowel(x + 6 * lump(y, x), y) + 1.8 * grit(x, y) + 0.6 * hash(i);
  }
  const sink = (x, y, deep) => {
    const i = (((Math.round(y) % h) + h) % h) * w + (((Math.round(x) % w) + w) % w);
    pit[i] = Math.max(pit[i], deep);
  };
  // The pits, most of them pinholes, in drifts.
  for (let k = 0; k < 5000; k += 1) {
    const [x, y] = [hash(k * 1.31 + 3) * w, hash(k * 2.17 + 9) * h];
    if (stain(y / 2, x * 2) < 0.62 * hash(k * 3.3)) continue;
    const r = 1.1 + 2.6 * hash(k * 4.7) ** 6;
    const deep = 0.2 + 0.4 * hash(k * 5.9) ** 2;
    for (let b = -Math.ceil(r); b <= r; b += 1) for (let a = -Math.ceil(r); a <= r; a += 1) {
      const d = Math.hypot(a, b) / r;
      if (d < 1) sink(x + a, y + b, deep * (1 - d ** 3));
    }
  }
  // The slits, along the growth, each opening and closing again.
  for (let k = 0; k < 3; k += 1) {
    const [x, y, long] = [hash(k * 7.7 + 1) * w, hash(k * 3.9 + 2) * h, 130 + 90 * hash(k * 6.1)];
    for (let j = 0; j < long; j += 0.5) {
      const wide = 2.8 * Math.sin((j / long) * Math.PI) * (0.55 + 0.45 * Math.sin(j * 0.13 + k));
      const at = x + 9 * Math.sin(j / 45 + k) + 1.5 * Math.sin(j / 7);
      for (let a = -3; a <= 3; a += 0.5) if (Math.abs(a) < wide) sink(at + a, y + j, 0.72 - 0.4 * (a / wide) ** 2);
    }
  }
  for (let i = 0; i < height.length; i += 1) height[i] -= 2.6 * pit[i];
  for (let y = 0, i = 0; y < h; y += 1) for (let x = 0; x < w; x += 1, i += 1) {
    const row = y * w;
    const [l, r] = [height[row + ((x + w - 1) % w)], height[row + ((x + 1) % w)]];
    const [u, d] = [height[((y + h - 1) % h) * w + x], height[((y + 1) % h) * w + x]];
    const spread = stain(x, y) + 0.5 * (fray(x, y) - 0.5) + 0.2 * (grit(x, y) - 0.5);
    const raised = (height[i] - 4.2) / 4;
    wear.set([132 + 40 * raised + 30 * (hash(i + 7) - 0.5) + 26 * (grit(x, y) - 0.5), 250 - 190 * pit[i] - 26 * step(0.52, 0.2, trowel(x, y)), 130 * step(0.46, 0.86, spread), 255], i * 4);
    slope.set([128 + 50 * (l - r), 128 + 50 * (u - d), 255, 255], i * 4);
  }
  const tile = (data) => {
    const map = new THREE.DataTexture(new Uint8Array(data.buffer), w, h);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return { value: map };
  };
  made = { wear: tile(wear), slope: tile(slope), marks: wear, w, h };
  return made;
}

// The same skin as one colour picture, for a standard material that takes a map: the blotched plaster, darker in
// its pits and browner in its stains. The blotches are read round a ring each way, so the picture repeats.
let drawn;
export function picture() {
  if (drawn) return drawn;
  const { marks, w, h } = tiles();
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    const [r, g, b] = [marks[i * 4] / 255, marks[i * 4 + 1] / 255, marks[i * 4 + 2] / 255];
    const lit = (0.52 + 0.96 * r) * (0.5 + 0.5 * g);
    const stain = 0.75 * b;
    const [u, v] = [((i % w) / w) * Math.PI * 2, (Math.floor(i / w) / h) * Math.PI * 2];
    const ink = blotch({ x: 0.16 * Math.cos(u) + 3, y: 0.32 * Math.cos(v) + 2, z: 0.16 * Math.sin(u) + 0.32 * Math.sin(v) + 5 }).multiplyScalar(1.9);
    const shown = (c, fade) => 255 * Math.min(1, Math.max(0, c * lit * (1 - fade * stain)) ** (1 / 2.2));
    data.set([shown(ink.r, 0.4), shown(ink.g, 0.56), shown(ink.b, 0.72), 255], i * 4);
  }
  drawn = new THREE.DataTexture(data, w, h);
  drawn.colorSpace = THREE.SRGBColorSpace;
  drawn.wrapS = drawn.wrapT = THREE.RepeatWrapping;
  drawn.magFilter = THREE.LinearFilter;
  drawn.minFilter = THREE.LinearMipmapLinearFilter;
  drawn.generateMipmaps = true;
  drawn.anisotropy = 4;
  drawn.needsUpdate = true;
  return drawn;
}

const [ochre, gold, brown, moss] = ['#A58D70', '#BC975B', '#6F4A34', '#808972'].map((ink) => new THREE.Color(ink));
// Smooth noise in the room's own space, so the two sides of a join share the same stains.
const cell = (i, j, k) => hash(i * 1.37 + j * 57.31 + k * 113.7);
export function cloud(x, y, z) {
  const [i, j, k] = [x, y, z].map(Math.floor);
  const [a, b, c] = [smooth(x - i), smooth(y - j), smooth(z - k)];
  const edge = (m, n) => cell(i, m, n) * (1 - a) + cell(i + 1, m, n) * a;
  return (edge(j, k) * (1 - b) + edge(j + 1, k) * b) * (1 - c) + (edge(j, k + 1) * (1 - b) + edge(j + 1, k + 1) * b) * c;
}
const drift = (p, every, off) => 0.66 * cloud(p.x * every + off, p.y * every * 0.5, p.z * every) + 0.34 * cloud(p.x * every * 2.7, p.y * every * 2.1 + off, p.z * every * 2.7);
// Blotches of gold, brown and grey-green, a hand or two across, drawn out a little along the growth.
export function blotch(p, blush = 0) {
  const c = ochre.clone().lerp(gold, 0.2 * blush + 0.8 * step(0.38, 0.66, drift(p, 2.1, 11)));
  c.lerp(brown, 0.8 * step(0.4, 0.7, drift(p, 2.3, 47)));
  c.lerp(moss, 0.68 * step(0.51, 0.72, drift(p, 2.2, 83)));
  return c;
}
