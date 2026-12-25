// The corridors' two surfaces, worked out here and kept as pictures beside this file: the cast metal
// of the walls, frames and deck, and the coral. Each is a square that repeats, in two pictures:
// '-wear', the marks on it (metal: red verdigris, green grime, blue scratches and rubbed places; coral:
// red its light and dark, green how open to the light a point is, blue brown stains), and '-slope',
// the way its surface leans. Run after a change, with any Python that has Pillow:
//   node world/ships/tardis/areas/halls/surface.mjs python3
import { writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';

const N = 1024;
const here = path.dirname(new URL(import.meta.url).pathname);
const hash = (x, y, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const wrap = (v, n) => ((v % n) + n) % n;
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// Noise that repeats after fx by fy cells.
const noise = (u, v, fx, fy, s) => {
  const [x, y] = [u * fx, v * fy];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [a, b] = [ease(x - i), ease(y - j)];
  const at = (p, q) => hash(wrap(p, fx), wrap(q, fy), s);
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
};
const cloud = (u, v, f, octaves, s, tall = 1) => {
  let [sum, all, k] = [0, 0, 1];
  for (let o = 0; o < octaves; o += 1) {
    sum += k * noise(u, v, f << o, Math.max(1, Math.round((f << o) * tall)), s + o * 17);
    all += k;
    k *= 0.55;
  }
  return sum / all;
};
// The nearest of one point to a cell, f cells to the square: [how far, that cell's own number].
const cells = (u, v, f, s) => {
  const [x, y] = [u * f, v * f];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  let best = [9, 0];
  for (let q = j - 1; q <= j + 1; q += 1) for (let p = i - 1; p <= i + 1; p += 1) {
    const [a, b] = [wrap(p, f), wrap(q, f)];
    const d = Math.hypot(p + 0.15 + 0.7 * hash(a, b, s) - x, q + 0.15 + 0.7 * hash(a, b, s + 1) - y);
    if (d < best[0]) best = [d, hash(a, b, s + 2)];
  }
  return best;
};
// Fine lines scored across a square: how deep each point is cut.
const scored = (count, s, long, lean) => {
  const out = new Float32Array(N * N);
  for (let k = 0; k < count; k += 1) {
    let [x, y] = [hash(k, 1, s) * N, hash(k, 2, s) * N];
    let a = (hash(k, 3, s) - 0.5) * lean + (hash(k, 4, s) > 0.8 ? 1.3 : 0);
    const n = long * (0.2 + hash(k, 5, s) ** 2 * 1.6);
    const deep = 0.25 + 0.75 * hash(k, 6, s) ** 2;
    const bend = (hash(k, 7, s) - 0.5) * 0.004;
    for (let i = 0; i < n; i += 1) {
      const at = wrap(Math.round(y), N) * N + wrap(Math.round(x), N);
      out[at] = Math.max(out[at], deep * Math.sin((Math.PI * i) / n));
      x += Math.cos(a);
      y += Math.sin(a);
      a += bend;
    }
  }
  return out;
};
const picture = (name, at) => {
  const raw = Buffer.alloc(N * N * 3);
  for (let i = 0; i < N * N; i += 1) at(i).forEach((v, k) => { raw[i * 3 + k] = Math.round(255 * Math.min(1, Math.max(0, v))); });
  const file = path.join(tmpdir(), name + '.raw');
  writeFileSync(file, raw);
  execFileSync(process.argv[2] ?? 'python3', ['-I', '-c', 'import sys; from PIL import Image; Image.frombytes("RGB",(' + N + ',' + N + '),open(sys.argv[1],"rb").read()).save(sys.argv[2],quality=int(sys.argv[3]),subsampling=0)', file, path.join(here, name + '.jpg'), name.endsWith('slope') ? '84' : '80']);
  rmSync(file);
};
// The lean of a height map, 'strong' its heights in pixels.
const slope = (h, strong) => (i) => {
  const [x, y] = [i % N, Math.floor(i / N)];
  const at = (p, q) => h[wrap(q, N) * N + wrap(p, N)];
  const [dx, dy] = [(at(x + 1, y) - at(x - 1, y)) * strong, (at(x, y - 1) - at(x, y + 1)) * strong];
  const l = Math.hypot(dx, dy, 1);
  return [0.5 - dx / l / 2, 0.5 - dy / l / 2, 0.5 + 0.5 / l];
};
const over = (fn) => { const out = new Float32Array(N * N); for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) out[y * N + x] = fn(x / N, y / N, y * N + x); return out; };

///////////////
// Cast metal, a square 1.6 m across
///////////////
{
  const cuts = scored(900, 5, 150, 6.28);
  const fine = scored(2600, 9, 60, 6.28);
  const verdigris = over((u, v) => step(0.5, 0.72, cloud(u, v, 4, 6, 31) + 0.16 * (cloud(u, v, 40, 2, 33) - 0.5)));
  const pits = over((u, v) => { const [d, own] = cells(u, v, 46, 3); const few = 0.97 - 0.3 * step(0.45, 0.75, cloud(u, v, 5, 3, 35)); return own > few ? 1 - step(0.03, 0.1 + 0.5 * hash(Math.round(own * 9999), 7, 1) ** 2, d) : 0; });
  const beaten = over((u, v) => { const [d] = cells(u + 0.01 * noise(u, v, 20, 20, 8), v, 30, 21); return d * d; });
  // Dirt: broad, and run down in streaks from what stands over it.
  const dirt = over((u, v, i) => 0.62 * step(0.34, 0.74, cloud(u, v, 3, 5, 51)) + 0.4 * step(0.52, 0.8, cloud(u, v, 34, 3, 57, 0.09)) + 0.55 * pits[i]);
  const rub = over((u, v, i) => Math.min(1, 0.85 * cuts[i] + 0.45 * fine[i] + 0.5 * step(0.58, 0.8, cloud(u, v, 6, 4, 71))));
  const high = over((u, v, i) => 1.5 * beaten[i] + 1.1 * cloud(u, v, 60, 3, 81) + 0.35 * cloud(u, v, 200, 2, 83) - 1.7 * pits[i] - 0.75 * cuts[i] - 0.25 * fine[i] + 0.5 * verdigris[i] * cloud(u, v, 90, 2, 91));
  picture('metal-wear', (i) => [verdigris[i], dirt[i], rub[i]]);
  picture('metal-slope', slope(high, 1.5));
}

///////////////
// Coral, a square 0.9 m across, its length up the picture
///////////////
{
  // Pores of three sizes, thick in some places and sparse in others, each with a low lip.
  const holes = [[13, 0.42, 0.3, 101], [30, 0.36, 0.34, 111], [64, 0.3, 0.36, 121]];
  const crowd = over((u, v) => step(0.32, 0.7, cloud(u, v, 5, 3, 131)));
  const pore = over(() => 0);
  const lip = over(() => 0);
  for (const [f, few, wide, s] of holes) over((u, v, i) => {
    const w = 0.012 * (noise(u, v, 40, 40, s + 7) - 0.5);
    const [d, own] = cells(u + w, v - w, f, s);
    if (own < few + 0.14 + 0.42 * (1 - crowd[i])) return 0;
    const r = wide * (0.45 + 0.75 * own * own);
    pore[i] = Math.max(pore[i], 1 - step(r * 0.45, r, d));
    lip[i] = Math.max(lip[i], step(r * 0.85, r * 1.1, d) * (1 - step(r * 1.1, r * 1.7, d)));
    return 0;
  });
  const grain = over((u, v) => cloud(u, v, 24, 4, 141, 0.35));
  const swell = over((u, v) => cloud(u, v, 5, 3, 151, 0.5));
  const crust = over((u, v) => cloud(u, v, 110, 2, 161));
  const high = over((u, v, i) => 5 * swell[i] + 2.4 * grain[i] + 0.9 * crust[i] - 5.2 * pore[i] + 0.9 * lip[i]);
  const stain = over((u, v) => step(0.5, 0.78, cloud(u, v, 4, 5, 171)));
  picture('coral-wear', (i) => [0.5 + 0.55 * (grain[i] - 0.5) + 0.3 * (crust[i] - 0.5) + 0.12 * lip[i] - 0.1 * pore[i], 1 - 0.88 * pore[i], stain[i]]);
  picture('coral-slope', slope(high, 1.5));
}
