// The rock the greenhouse's water comes down: beds of stone, each broken by its joints into blocks, some
// standing out as ledges, some gone, laid up in the corner where the glass meets. It is first a solid, known by how
// far any point is from it (field), so that its skin can be drawn from it, its hollows shaded by it, and the water
// can be let go at its head and followed down over it (run). In the room's coordinates.
import { THREE } from './kit.js';
import { dice, clamp } from './greenhouse-leaves.js';

const lerp = (a, b, t) => a + (b - a) * t;
const table = (list, y) => { if (y <= list[0][0]) return list[0][1]; for (let k = 1; k < list.length; k += 1) if (y <= list[k][0]) { const [a, b] = [list[k - 1], list[k]]; return lerp(a[1], b[1], (y - a[0]) / (b[0] - a[0])); } return list.at(-1)[1]; };
export const LEVEL_OF_POOL = -4.76;
export const PLUNGE = { at: [-2.60, -3.92], r: [1.02, 0.86] };   // the pool's middle and half widths, under the stones of its rim
// How far the rock reaches to the right (x), to the front and to the back (d), by height: three ledges and the hollow the long fall hangs before.
const RIGHT = [[-5.1, -1.66], [-4.4, -1.72], [-3.6, -2.15], [-2.3, -2.42], [-1.7, -2.30], [-1.32, -1.80], [-0.95, -1.74], [-0.80, -2.05], [-0.25, -2.06], [-0.05, -1.72], [0.22, -1.72], [0.36, -2.02], [1.02, -2.12], [1.14, -1.86], [1.42, -1.88], [1.56, -2.22], [2.25, -2.36], [2.60, -2.26], [2.95, -2.7], [3.3, -3.0]];
const AHEAD = [[-5.1, 4.7], [-4.4, 4.72], [-3.6, 4.85], [-2.3, 4.95], [-1.7, 4.72], [-1.32, 4.02], [-0.95, 3.94], [-0.80, 4.38], [-0.25, 4.42], [-0.05, 4.24], [0.22, 4.24], [0.36, 4.47], [1.02, 4.52], [1.14, 4.26], [1.42, 4.28], [1.56, 4.62], [2.25, 4.74], [2.60, 4.64], [2.95, 4.9], [3.3, 5.1]];
const BEHIND = [[-5.1, 6.45], [-3.6, 6.2], [-1.6, 5.95], [-0.8, 5.75], [-0.7, 5.62], [3.3, 5.62]];
const LEFT = -4.2;
const ROUND = 2.7;                                    // how square the outline is
const DIP = [0.085, 1, -0.055];                       // the beds lean a little out of level
const LEAN = Math.hypot(...DIP);
const UP = DIP.map((v) => v / LEAN);
const bedOf = (x, y, z) => y + DIP[0] * (x + 2.6) + DIP[2] * (z + 4.6);

// Smooth noise for shapes, -1 to 1.
const seeds = (() => { const r = dice(911); return Float32Array.from({ length: 4096 }, () => r(-1, 1)); })();
const knot = (i, j, k) => seeds[((i * 73856093) ^ (j * 19349663) ^ (k * 83492791)) & 4095];
export function rough(x, y, z) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  let [u, v, w] = [x - i, y - j, z - k];
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = lerp(lerp(knot(i, j, k), knot(i + 1, j, k), u), lerp(knot(i, j + 1, k), knot(i + 1, j + 1, k), u), v);
  const b = lerp(lerp(knot(i, j, k + 1), knot(i + 1, j, k + 1), u), lerp(knot(i, j + 1, k + 1), knot(i + 1, j + 1, k + 1), u), v);
  return lerp(a, b, w);
}

// Every block is cut by its planes: [nx, ny, nz, how far out], from its middle.
function quarry() {
  const r = dice(4127);
  const blocks = [];
  const unit = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // at its middle, out the way its face looks, half its width, height and depth; worn: how much its edges have lost.
  const hew = (at, yaw, [w, h, d], { worn = 1, tilt = 0, roll = 0, tone = r(), loose = false, up = UP } = {}) => {
    let top = up;
    let out = unit([Math.sin(yaw), Math.sin(tilt), Math.cos(yaw)]);
    let side = unit(cross(top, out));
    out = unit(cross(side, top));
    if (roll) { const [c, s] = [Math.cos(roll), Math.sin(roll)]; const [a, b] = [top, side]; top = a.map((v, k) => v * c + b[k] * s); side = a.map((v, k) => -v * s + b[k] * c); }
    if (loose && tilt) { const [c, s] = [Math.cos(tilt), Math.sin(tilt)]; const [a, b] = [top, out]; top = a.map((v, k) => v * c + b[k] * s); out = a.map((v, k) => -v * s + b[k] * c); }
    const planes = [];
    const cut = (a, b, c, back) => {                  // a along its side, b up, c out; back: how much is lost off the corner it meets
      const n = unit([a, b, c]);
      const far = Math.abs(n[0]) * w + Math.abs(n[1]) * h + Math.abs(n[2]) * d - back;
      planes.push([side[0] * n[0] + top[0] * n[1] + out[0] * n[2], side[1] * n[0] + top[1] * n[1] + out[1] * n[2], side[2] * n[0] + top[2] * n[1] + out[2] * n[2], far]);
    };
    // No face of it quite square to the next.
    const q = 0.09;
    cut(r(-q, q), r(-0.03, 0.03), 1, 0.01);
    cut(0, 0, -1, 0);
    cut(r(-0.02, 0.02), 1, r(-0.03, 0.06), 0.004);
    cut(r(-0.02, 0.02), -1, r(-0.02, 0.05), 0.004);
    cut(1, r(-0.06, 0.06), r(-q, q) * 1.5, 0.01);
    cut(-1, r(-0.06, 0.06), r(-q, q) * 1.5, 0.01);
    const s = Math.min(w, h, d) * worn;
    cut(r(-0.2, 0.2), 1, r(0.7, 1.4), s * r(0.05, 0.24));
    cut(r(-0.2, 0.2), -1, r(0.7, 1.4), s * r(0.02, 0.12));
    cut(1, r(-0.2, 0.2), r(0.6, 1.4), s * r(0.05, 0.3));
    cut(-1, r(-0.2, 0.2), r(0.6, 1.4), s * r(0.05, 0.3));
    for (let k = 0; k < 2; k += 1) cut(r() < 0.5 ? r(0.5, 1) : r(-1, -0.5), r() < 0.72 ? r(0.35, 1) : r(-1, -0.4), r(0.5, 1.1), Math.min(w, h, d) * r(0.15, 0.55) * worn);
    if (loose) for (let k = 0; k < 4; k += 1) cut(r(-1, 1), r(-0.3, 1), r(-1, 1), s * r(0.1, 0.4));
    const reach = [0, 1, 2].map((k) => Math.abs(side[k]) * w + Math.abs(top[k]) * h + Math.abs(out[k]) * d);
    const flat = new Float32Array(planes.flat());
    blocks.push({ at, planes: flat, reach, tone });
  };
  // Laid up storey by storey between its ledges. A storey's upright joints run through all its beds, so its faces
  // stand as buttresses; some are one stone from ledge to ledge, some have slipped back or lost their upper part.
  const STOREYS = [[-5.12, -4.02, 3], [-4.02, -2.70, 3], [-2.70, -1.36, 3], [-1.36, -0.88, 1, 1], [-0.88, -0.08, 2], [-0.08, 0.26, 1, 1], [0.26, 1.10, 2], [1.10, 1.42, 1, 1], [1.42, 2.16, 2], [2.16, 2.78, 2]];
  for (const [low, high, many, ledge] of STOREYS) {
    const y = (low + high) / 2;
    const outline = (v) => {
      const [right, front, back] = [table(RIGHT, v), table(AHEAD, v), table(BEHIND, v)];
      const [cx, a, cz, b] = [(LEFT + right) / 2, (right - LEFT) / 2, -(front + back) / 2, (back - front) / 2];
      return (t) => { const [c, s] = [Math.cos(t), Math.sin(t)]; const m = (Math.abs(s) ** ROUND + Math.abs(c) ** ROUND) ** (-1 / ROUND); return [cx + a * s * m, cz + b * c * m]; };
    };
    const rim = outline(y);
    const [from, to] = y > -0.7 ? [-1.5, 2.3] : [-1.6, 3.5];
    let t = from + r(0, 0.2);
    let side = 0;
    while (t < to) {
      const [x0, z0] = rim(t);
      const chute = Math.exp(-(((t - 0.8) / 0.42) ** 2));
      const rear = t > 1.5;                           // toward the hall it is more broken
      const wide = ledge ? r(0.5, 1.05) : rear ? r(0.28, 0.62) : r(0.34, 0.95);
      let t1 = t;
      let [x1, z1] = [x0, z0];
      while (Math.hypot(x1 - x0, z1 - z0) < wide && t1 < t + 1.2) { t1 += 0.02; [x1, z1] = rim(t1); }
      const calm = 1 - 0.55 * chute;
      const yaw = Math.atan2(-(z1 - z0), x1 - x0) + r(-0.22, 0.22) * calm;
      // One stands forward, the next back.
      side = -Math.sign(side || r(-1, 1));
      let stand = ledge ? r(-0.07, 0.07) : (side * r(0.02, 0.11) * (rear ? 1.5 : 1) - (r() < (rear ? 0.28 : 0.16) ? r(0.10, 0.22) : 0)) * calm;
      const cuts = [low, high];
      if (!ledge) { const n = r() < 0.36 ? 0 : Math.round(r(0.6, many)); for (let k = 0; k < n; k += 1) cuts.push(lerp(low, high, (k + 1 + r(-0.3, 0.3)) / (n + 1))); }
      cuts.sort((a, b) => a - b);
      for (let k = 0; k < cuts.length - 1; k += 1) {
        const [y0, y1] = [cuts[k], cuts[k + 1]];
        const v = (y0 + y1) / 2;
        const h = (y1 - y0) / 2;
        if (!ledge && k === cuts.length - 2 && k && r() < 0.22 * calm) stand -= r(0.10, 0.2);
        const at = outline(v);
        const [[ax, az], [bx, bz]] = [at(t), at(t1)];
        const turn = yaw + r(-0.05, 0.05);
        const out = [Math.sin(turn), Math.cos(turn)];
        const deep = r(0.34, 0.46);
        const push = stand + r(-0.025, 0.025) - deep;
        const [mx, mz] = [(ax + bx) / 2 + out[0] * push, (az + bz) / 2 + out[1] * push];
        const my = v - DIP[0] * (mx + 2.6) - DIP[2] * (mz + 4.6);
        hew([mx, my, mz], turn, [Math.hypot(bx - ax, bz - az) / 2 + 0.014, h + (ledge ? r(-0.03, 0.03) : 0.002), deep], { tilt: ledge ? r(-0.04, 0.04) : r(-0.02, 0.10), worn: 1 + 0.9 * chute });
      }
      t = t1;
    }
  }
  const lie = (x, y, z, yaw, w, h, d, tilt, roll, worn = 1) => hew([x, y, z], yaw, [w / 2, h / 2, d / 2], { tilt, roll, worn, loose: true, up: [0, 1, 0] });
  // At its head the water comes out of the dark between boulders: one lies over the spring, others shoulder up to it,
  // the highest by the glass, the rest going down to the right.
  lie(-3.46, 2.92, -5.08, 0.45, 1.02, 0.86, 0.76, 0.16, 0.20, 1.5);
  lie(-3.70, 2.52, -4.70, 0.15, 0.62, 0.62, 0.56, -0.12, -0.16, 1.4);
  lie(-3.02, 3.14, -5.22, 0.6, 0.72, 0.52, 0.46, 0.22, -0.10, 1.5);
  lie(-2.60, 3.02, -5.24, 0.75, 0.80, 0.42, 0.48, 0.20, -0.24, 1.5);
  lie(-2.72, 2.72, -5.34, 0.6, 1.10, 0.70, 0.30, 0.0, 0.0, 1.0);
  lie(-2.22, 2.66, -5.18, 1.0, 0.58, 0.52, 0.56, 0.12, -0.30, 1.6);
  lie(-1.98, 2.32, -5.22, 1.15, 0.46, 0.44, 0.50, 0.05, -0.34, 1.5);
  lie(-3.04, 2.74, -4.78, 0.55, 0.44, 0.44, 0.44, 0.15, 0.24, 1.4);
  // Its left side stands out in steps to the glass.
  lie(-3.80, 1.86, -4.52, 0.05, 0.52, 0.74, 0.54, 0.06, 0.06, 1.2);
  lie(-3.74, 1.06, -4.36, -0.10, 0.66, 0.92, 0.56, 0.05, -0.05, 1.1);
  lie(-3.36, 1.16, -4.36, 0.12, 0.34, 0.54, 0.40, 0.08, 0.08, 1.3);
  lie(-3.72, 0.26, -4.22, 0.05, 0.72, 0.78, 0.50, 0.08, 0.05, 1.1);
  lie(-3.76, -0.48, -4.30, 0.0, 0.66, 0.80, 0.56, 0.05, -0.04, 1.1);
  // What parts the water: a nose under the first drop, a horn on the ledge below it, a prow before the long fall.
  lie(-2.30, 1.76, -4.72, 0.62, 0.26, 0.40, 0.40, 0.1, 0.15, 1.3);
  lie(-2.12, 0.86, -4.50, 0.75, 0.30, 0.56, 0.46, 0.18, -0.12, 1.3);
  lie(-2.34, -0.52, -4.50, 0.55, 0.36, 0.48, 0.44, 0.12, 0.10, 1.2);
  // Fallen blocks: on the shelves, in the pool, about its foot; and the stones round the pool's rim.
  lie(-2.86, 1.52, -4.44, 0.3, 0.30, 0.20, 0.24, 0.1, 0.25);
  lie(-3.18, 0.34, -4.24, -0.2, 0.42, 0.26, 0.30, -0.12, 0.18);
  lie(-1.86, 0.32, -4.86, 1.3, 0.34, 0.24, 0.28, 0.1, -0.22);
  lie(-3.10, -0.78, -4.26, 0.1, 0.5, 0.3, 0.34, 0.15, -0.1);
  lie(-2.98, -4.72, -4.06, 0.5, 0.62, 0.46, 0.5, 0.22, 0.2);
  lie(-2.40, -4.86, -4.46, 1.1, 0.5, 0.36, 0.42, -0.15, 0.1);
  lie(-3.42, -4.74, -3.42, 0.2, 0.56, 0.5, 0.46, 0.1, -0.2);
  lie(-1.74, -4.76, -4.86, 0.9, 0.44, 0.5, 0.44, 0.25, 0.2);
  for (let k = 0; k < 17; k += 1) {
    const t = -1.6 + (k / 16) * 3.9 + r(-0.05, 0.05);
    const big_ = k % 3 !== 1;
    const thin = Math.sin(t) > 0.72;                  // by the walk, where the falls come down close to it
    const [w, h, d] = thin ? [r(0.28, 0.44), r(0.32, 0.50), 0.20] : big_ ? [r(0.34, 0.62), r(0.40, 0.66), r(0.28, 0.38)] : [r(0.30, 0.44), r(0.26, 0.34), r(0.26, 0.42)];
    const x = Math.min(-1.5 - d * 0.55, PLUNGE.at[0] + Math.sin(t) * (PLUNGE.r[0] + 0.03));
    const z = Math.min(-2.92 - d * 0.55, PLUNGE.at[1] + Math.cos(t) * (PLUNGE.r[1] + 0.03));
    lie(x, -5 + h * (big_ ? r(0.18, 0.34) : 0.42), z, t + (thin ? r(-0.14, 0.14) : r(-0.55, 0.55)), w, h, d, thin ? r(-0.08, 0.08) : r(-0.22, 0.22), r(-0.28, 0.28), 1.5);
  }
  lie(-1.92, -4.88, -3.10, 0.62, 0.46, 0.40, 0.26, 0.10, -0.12, 1.4);
  // Slabs down on the hall's side of it.
  for (const [x, y, z, yaw, w, h, d, tilt, roll] of [[-1.86, -4.70, -5.72, 1.4, 0.8, 0.62, 0.52, 0.2, 0.12], [-2.45, -4.76, -6.28, 2.8, 0.75, 0.5, 0.5, 0.25, -0.15], [-3.3, -4.6, -6.3, 3.2, 0.9, 0.8, 0.5, 0.15, 0.1], [-1.78, -4.84, -6.24, 2.0, 0.42, 0.34, 0.4, 0.1, 0.3], [-1.80, -4.80, -5.18, 1.5, 0.5, 0.5, 0.44, 0.1, -0.2]]) lie(x, y, z, yaw, w, h, d, tilt, roll);
  return blocks;
}

// Where the water has worn it: from, to, how wide.
const WORN = [[[-2.70, 2.76, -5.08], [-2.28, 2.66, -4.74], 0.20], [[-2.86, 2.76, -5.00], [-2.50, 2.64, -4.50], 0.22], [[-2.40, 1.52, -4.62], [-2.02, 1.44, -4.24], 0.12], [[-2.30, 0.33, -4.55], [-1.92, 0.28, -4.20], 0.12]];

export function makeRock() {
  const blocks = quarry();
  const bin = 0.3;
  const worn = WORN.map(([p, q, wide]) => { const a = q.map((v, k) => v - p[k]); return { p, a, l: a[0] ** 2 + a[1] ** 2 + a[2] ** 2, wide }; });
  const reach = 0.24;                                 // how far off a block is still known of
  const from = [-4.2, -5.3, -6.9];
  const size = [10, 30, 15];
  const bins = Array.from({ length: size[0] * size[1] * size[2] }, () => []);
  for (const block of blocks) {
    const [lo, hi] = [-1, 1].map((s) => block.at.map((v, k) => clamp(Math.floor((v + s * (block.reach[k] + reach) - from[k]) / bin), 0, size[k] - 1)));
    for (let z = lo[2]; z <= hi[2]; z += 1) for (let y = lo[1]; y <= hi[1]; y += 1) for (let x = lo[0]; x <= hi[0]; x += 1) bins[(z * size[1] + y) * size[0] + x].push(block);
  }
  const rows = 900;
  const [rights, fronts, backs] = [RIGHT, AHEAD, BEHIND].map((list) => Float32Array.from({ length: rows }, (_, k) => table(list, -5.4 + k * 0.01)));
  let hit = null;                                     // the block the last asked point is nearest
  let gap = 1;                                        // and how much further the next one is
  const face = [0, 1, 0];                             // the way the surface nearest it looks
  const stop = (best, d, gx, gy, gz) => { if (d <= best) return best; face[0] = gx; face[1] = gy; face[2] = gz; return d; };
  const field = (x, y, z) => {
    // The heart of it, behind the blocks.
    const v = bedOf(x, y, z);
    const row = Math.max(0, Math.min(rows - 1, Math.round((v + 5.4) * 100)));
    const right = rights[row];
    const front = fronts[row];
    const back = backs[row];
    const a = (right - LEFT) / 2;
    const b = (back - front) / 2;
    const ox = x - (LEFT + right) / 2;
    const oz = z + (front + back) / 2;
    const u = Math.abs(ox) / a;
    const w = Math.abs(oz) / b;
    let best = v > 2.6 ? 0.3 : (Math.cbrt(u * u * u + w * w * w) - 1) * Math.min(a, b) + 0.34;
    let next = 1;
    hit = null;
    let cut = -1;
    const i = Math.floor((x - from[0]) / bin);
    const j = Math.floor((y - from[1]) / bin);
    const k = Math.floor((z - from[2]) / bin);
    if (i >= 0 && j >= 0 && k >= 0 && i < size[0] && j < size[1] && k < size[2]) {
      const near = bins[(k * size[1] + j) * size[0] + i];
      for (let s = 0; s < near.length; s += 1) {
        const block = near[s];
        const { at, planes } = block;
        const px = x - at[0];
        const py = y - at[1];
        const pz = z - at[2];
        let d = -9;
        let won = 0;
        for (let q = 0; q < planes.length; q += 4) { const e = planes[q] * px + planes[q + 1] * py + planes[q + 2] * pz - planes[q + 3]; if (e > d) { d = e; won = q; if (d > next) break; } }
        if (d < best) { next = best; best = d; hit = block; cut = won; } else if (d < next) next = d;
      }
    }
    if (hit) { const { planes } = hit; face[0] = planes[cut]; face[1] = planes[cut + 1]; face[2] = planes[cut + 2]; } else { const l = Math.hypot(ox, oz) || 1; face[0] = ox / l; face[1] = 0; face[2] = oz / l; }
    if (best > reach) best = reach;
    gap = next - best;
    if (gap < 0.05 && best < 0.1) best += 0.022 * (1 - gap / 0.05);                 // open along its joints
    if (best < 0.2 && x > -3.2 && y > 0.1) for (let s = 0; s < worn.length; s += 1) {
      const { p, a: way, l, wide } = worn[s];
      const qx = x - p[0];
      const qy = y - p[1];
      const qz = z - p[2];
      const t = clamp((qx * way[0] + qy * way[1] + qz * way[2]) / l);
      const ex = qx - way[0] * t;
      const ey = qy - way[1] * t;
      const ez = qz - way[2] * t;
      const far = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1e-3;
      const e = wide - far;
      if (e - best > -0.09) {
        const m = clamp(0.5 + (0.5 * (e - best)) / 0.09);
        best = lerp(best, e, m) + 0.09 * m * (1 - m);
        const g = [lerp(face[0], -ex / far, m), lerp(face[1], -ey / far, m), lerp(face[2], -ez / far, m)];
        const s = Math.hypot(...g) || 1;
        for (let q = 0; q < 3; q += 1) face[q] = g[q] / s;
      }
    }
    // Where it meets the glass and the ways.
    best = stop(best, -3.97 - x, -1, 0, 0);
    best = y > -0.95 ? stop(best, -5.43 - z - Math.max(0, -0.75 - y), 0, 0, -1) : stop(best, -6.56 - z, 0, 0, -1);
    if (y < -2.6) { best = stop(best, x + 1.53, 1, 0, 0); best = stop(best, z + 2.94, 0, 0, 1); }
    return best;
  };
  const slope = (x, y, z, e = 0.012) => {
    const [a, b, c] = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)];
    const l = Math.hypot(a, b, c) || 1;
    return [a / l, b / l, c / l];
  };
  return { field, slope, blocks, face, nearest: () => hit };
}

// The rock's skin: a net thrown over the solid, a knot to every cell its surface passes through, drawn in to
// its edges. Each knot keeps what it knows (lore): how open it lies, how wet, how near the pool, and its block's own tone.
export function skin(rock, { cell = 0.072, coarse = 0.09, wetness }) {
  const { field, face } = rock;
  // The cells are finer where the gallery looks.
  const line = (a, b, step) => { const out = []; for (let v = a; v < b; v += step(v)) out.push(v); return out; };
  const [X, Y, Z] = [line(-4.02, -1.40, () => cell), line(-5.06, 3.44, (v) => (v < -1.5 ? coarse : cell)), line(-6.64, -2.82, (v) => (v < -5.5 ? coarse : cell))];
  const [nx, ny, nz] = [X.length, Y.length, Z.length];
  const [sy, sz] = [nx, nx * ny];
  const values = new Float32Array(nx * ny * nz).fill(9);
  // Far from the surface nothing is asked twice: lots of three cells first.
  const step = 3;
  const live = new Uint8Array(nx * ny * nz);
  for (let k = 0; k < nz; k += step) for (let j = 0; j < ny; j += step) for (let i = 0; i < nx; i += step) {
    const [i1, j1, k1] = [Math.min(nx - 1, i + step), Math.min(ny - 1, j + step), Math.min(nz - 1, k + step)];
    const d = field((X[i] + X[i1]) / 2, (Y[j] + Y[j1]) / 2, (Z[k] + Z[k1]) / 2);
    const wide = Math.hypot(X[i1] - X[i], Y[j1] - Y[j], Z[k1] - Z[k]) / 2 + 0.03;
    if (Math.abs(d) < Math.min(wide, 0.235)) {
      for (let c = k; c <= k1; c += 1) for (let b = j; b <= j1; b += 1) for (let a = i; a <= i1; a += 1) { const q = c * sz + b * sy + a; if (live[q] !== 2) { live[q] = 2; values[q] = field(X[a], Y[b], Z[c]); } }
    } else if (d < 0) for (let c = k; c <= k1; c += 1) for (let b = j; b <= j1; b += 1) for (let a = i; a <= i1; a += 1) { const q = c * sz + b * sy + a; if (!live[q]) values[q] = -9; }
  }
  // Every edge of the net that goes through the surface: where, and which way the rock faces there.
  const cross = new Int32Array(nx * ny * nz * 3);
  const crossed = [null];
  const edge = (q, axis, i, j, k) => {
    const id = q * 3 + axis;
    if (cross[id]) return crossed[cross[id]];
    const far = q + [1, sy, sz][axis];
    let [a, b] = [values[q], values[far]];
    const ends = [X[i], Y[j], Z[k]];
    const long = [X, Y, Z][axis][[i, j, k][axis] + 1] - ends[axis];
    if (a > 1 || a < -1) a = Math.sign(a) * 0.05;
    if (b > 1 || b < -1) b = Math.sign(b) * 0.05;
    const p = [ends[0], ends[1], ends[2], 0, 0, 0];
    p[axis] += long * clamp(a / (a - b), 0.02, 0.98);
    field(p[0], p[1], p[2]);
    p[3] = face[0]; p[4] = face[1]; p[5] = face[2];
    cross[id] = crossed.push(p) - 1;
    return p;
  };
  const knots = new Int32Array(nx * ny * nz).fill(-1);
  const position = [];
  const normals = [];
  const index = [];
  const hits = [];
  for (let k = 0; k < nz - 1; k += 1) for (let j = 0; j < ny - 1; j += 1) for (let i = 0; i < nx - 1; i += 1) {
    const q = k * sz + j * sy + i;
    let inside = 0;
    for (const o of [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1]) if (values[q + o] < 0) inside += 1;
    if (!inside || inside === 8) continue;
    hits.length = 0;
    for (let b = 0; b < 2; b += 1) for (let c = 0; c < 2; c += 1) {
      const [x0, y0, z0] = [q + b * sy + c * sz, q + b + c * sz, q + b + c * sy];
      if (values[x0] < 0 !== values[x0 + 1] < 0) hits.push(edge(x0, 0, i, j + b, k + c));
      if (values[y0] < 0 !== values[y0 + sy] < 0) hits.push(edge(y0, 1, i + b, j, k + c));
      if (values[z0] < 0 !== values[z0 + sz] < 0) hits.push(edge(z0, 2, i + b, j + c, k));
    }
    let [x, y, z, ax, ay, az] = [0, 0, 0, 0, 0, 0];
    for (const p of hits) { x += p[0]; y += p[1]; z += p[2]; ax += p[3]; ay += p[4]; az += p[5]; }
    const share = 1 / hits.length;
    x *= share; y *= share; z *= share;
    const [mx, my, mz] = [x, y, z];
    // Drawn toward the planes of the faces about it, so that an edge stays an edge.
    for (let turn = 0; turn < 8; turn += 1) {
      let [gx, gy, gz] = [0, 0, 0];
      for (const p of hits) { const e = p[3] * (x - p[0]) + p[4] * (y - p[1]) + p[5] * (z - p[2]); gx -= p[3] * e; gy -= p[4] * e; gz -= p[5] * e; }
      x += gx * share * 1.6; y += gy * share * 1.6; z += gz * share * 1.6;
    }
    const most = cell * 0.62;
    x = clamp(x, mx - most, mx + most); y = clamp(y, my - most, my + most); z = clamp(z, mz - most, mz + most);
    knots[q] = position.length / 3;
    position.push(x, y, z);
    const l = Math.hypot(ax, ay, az) || 1;
    normals.push(ax / l, ay / l, az / l);
  }
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    // Cut the way that bends least.
    const like = (p, q) => normals[p * 3] * normals[q * 3] + normals[p * 3 + 1] * normals[q * 3 + 1] + normals[p * 3 + 2] * normals[q * 3 + 2];
    if (like(a, c) > like(b, d)) index.push(...(flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
    else index.push(...(flip ? [a, d, b, b, d, c] : [a, b, d, b, c, d]));
  };
  for (let k = 1; k < nz - 1; k += 1) for (let j = 1; j < ny - 1; j += 1) for (let i = 1; i < nx - 1; i += 1) {
    const q = k * sz + j * sy + i;
    const v = values[q] < 0;
    if (v !== values[q + 1] < 0) quad(knots[q - sy - sz], knots[q - sz], knots[q], knots[q - sy], !v);
    if (v !== values[q + sy] < 0) quad(knots[q - 1 - sz], knots[q - 1], knots[q], knots[q - sz], !v);
    if (v !== values[q + sz] < 0) quad(knots[q - 1 - sy], knots[q - sy], knots[q], knots[q - 1], !v);
  }
  // Nobody sees what lies against the brick, the glass, the floor or the bed of the pool.
  const kept = [];
  for (let q = 0; q < index.length; q += 3) {
    const three = [index[q] * 3, index[q + 1] * 3, index[q + 2] * 3];
    const all = (test) => test(three[0]) && test(three[1]) && test(three[2]);
    if (all((p) => position[p] < -3.93) || all((p) => position[p + 1] < -4.98) || all((p) => position[p + 1] > -0.7 && position[p + 2] < -5.39)) continue;
    kept.push(index[q], index[q + 1], index[q + 2]);
  }
  // Worn a little: each knot eased toward its neighbours.
  const sums = new Float32Array(position.length + position.length / 3);
  for (let q = 0; q < kept.length; q += 3) for (let e = 0; e < 3; e += 1) {
    const a = kept[q + e];
    const b = kept[q + ((e + 1) % 3)];
    for (const [p, o] of [[a, b], [b, a]]) { sums[p * 4] += position[o * 3]; sums[p * 4 + 1] += position[o * 3 + 1]; sums[p * 4 + 2] += position[o * 3 + 2]; sums[p * 4 + 3] += 1; }
  }
  for (let q = 0; q < position.length / 3; q += 1) if (sums[q * 4 + 3]) for (let e = 0; e < 3; e += 1) position[q * 3 + e] = lerp(position[q * 3 + e], sums[q * 4 + e] / sums[q * 4 + 3], 0.34);
  // Only the knots still used, renumbered.
  const count = position.length / 3;
  const names = new Int32Array(count).fill(-1);
  const [spots, ways, lore] = [[], [], []];
  for (let e = 0; e < kept.length; e += 1) {
    const q = kept[e];
    if (names[q] < 0) {
      names[q] = spots.length / 3;
      const [x, y, z] = [position[q * 3], position[q * 3 + 1], position[q * 3 + 2]];
      const m = [normals[q * 3], normals[q * 3 + 1], normals[q * 3 + 2]];
      field(x - m[0] * 0.02, y - m[1] * 0.02, z - m[2] * 0.02);
      const tone = rock.nearest()?.tone ?? 0.4;
      let open = 0;
      for (const [far, share] of [[0.05, 0.3], [0.12, 0.35], [0.22, 0.35]]) open += share * clamp(field(x + m[0] * far, y + m[1] * far, z + m[2] * far) / far);
      ways.push(...m);
      const [wet, damp] = wetness ? wetness(x, y, z, m) : [0, 0];
      lore.push(open, wet, damp, tone);
      // Weathered: no face stays a true plane.
      const e2 = 0.013 * rough(x * 5.1, y * 6.3, z * 5.1) + 0.007 * rough(x * 13, y * 17, z * 13);
      spots.push(x + m[0] * e2, y + m[1] * e2, z + m[2] * e2);
    }
    kept[e] = names[q];
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(ways, 3));
  geometry.setAttribute('lore', new THREE.Float32BufferAttribute(lore, 4));
  geometry.setIndex(kept);
  return geometry;
}

///////////////
// The water's way down
///////////////

// Lets water go across the notch at the rock's head and follows each thread of it: running on the rock, leaving it at a
// lip, falling, striking, running on. Each step keeps where, how long since the head (when), how far it has fallen free (fell),
// how lately it struck (fresh, 1 to 0), the way it goes and the way the rock faces there.
export const BROAD = 0.30;                             // half the width it goes over the lip at
export function run(rock, { threads = 44 } = {}) {
  const { field, face } = rock;
  const r = dice(733);
  const out = [];
  const lands = [];
  const G = 9.8;
  const AWAY = [0.62, 0.785];                         // out from the corner, over the plunge
  for (let k = 0; k < threads; k += 1) {
    const u = threads > 1 ? k / (threads - 1) : 0.5;
    const lane = (u - 0.5) * 2 + r(-0.02, 0.02);
    let p = [-2.62 + 0.785 * lane * BROAD, 2.74, -4.84 - 0.62 * lane * BROAD];
    if (field(...p) < 0.01) continue;                   // the notch is not so wide
    while (field(...p) > 0.014 && p[1] > 2) p[1] -= 0.01;
    let v = [AWAY[0] * 0.5, 0, AWAY[1] * 0.5];
    let [when, fell, fresh, air, still] = [0, 0, 0.35, 0, 0];
    const line = [];
    const struck = [];
    const dt = 0.008;
    let last = null;
    let m = [0, 1, 0];
    for (let step = 0; step < 2400 && p[1] > LEVEL_OF_POOL; step += 1) {
      if (p[1] < -4.3 && field(...p) < 0.02) { struck.push({ at: [...p], speed: Math.hypot(...v), way: [...face], lane, flow: 1 }); break; }                                 // it breaks on the stones of the rim
      const d = field(p[0], p[1], p[2]);
      if (d < 0.03) {
        m = [...face];
        const into = v[0] * m[0] + v[1] * m[1] + v[2] * m[2];
        if (air > 0.05 && into < -0.9) { fresh = Math.min(1, fresh + clamp(-into / 3.2)); struck.push({ at: [...p], speed: -into, way: m, lane, flow: 1 }); v = [v[0] * 0.3, Math.min(0, v[1] * 0.4), v[2] * 0.3]; }
        if (into < 0) for (let q = 0; q < 3; q += 1) v[q] -= m[q] * into;
        if (d < 0.012) for (let q = 0; q < 3; q += 1) p[q] += m[q] * (0.013 - d) * 0.7;
        const lift = clamp(m[1]);
        // On a ledge it spreads and makes for the edge; on a face it runs down, held back by the stone.
        const across = [0.785, -0.62];
        const [ox, oz] = p[1] < -0.3 ? [0.22, 0.97] : AWAY;
        const [ax, az] = [ox * 3.4 * lift + across[0] * lane * 1.5 * lift, oz * 3.4 * lift + across[1] * lane * 1.5 * lift];
        const drag = Math.exp(-dt * (2.6 + 2.6 * (1 - lift)));
        const a = [ax, -G, az];
        const wall = p[1] < 0.6 ? -2.20 : p[1] < 1.9 ? -2.06 : 0;
        if (p[0] > wall) a[0] -= (p[0] - wall) * 30 * lift;
        const dot = a[0] * m[0] + a[1] * m[1] + a[2] * m[2];
        for (let q = 0; q < 3; q += 1) v[q] = (v[q] + (a[q] - m[q] * dot) * dt) * drag;
        // It never leaves a lip faster than thin water does.
        const go = Math.hypot(v[0], v[2]);
        const most = p[1] > -0.6 ? 0.55 : 0.42;
        if (go > most) { v[0] *= most / go; v[2] *= most / go; }
        if (p[0] > wall + 0.05 && v[0] > 0.02) v[0] *= 0.8;
        if (v[1] > 0) v[1] *= 0.5;
        air = 0;
        if (fell > 0.02) fell = Math.max(0, fell - dt * 2.5);
      } else {
        // Let go, it falls; thin water clings a moment to the stone it leaves.
        if (d < 0.07 && air < 0.03 && Math.hypot(...v) < 0.9) { m = [...face]; for (let q = 0; q < 3; q += 1) v[q] -= m[q] * dt * 9; }
        v[1] -= G * dt;
        const slow = Math.exp(-dt * 0.12);
        v[0] *= slow; v[2] *= slow;
        air += dt;
        fell += Math.hypot(...v) * dt;
      }
      fresh *= Math.exp(-dt * (air ? 1.2 : 2.6));
      const pace = Math.hypot(...v);
      if (pace < 0.05) { still += 1; if (still > 60) break; }
      for (let q = 0; q < 3; q += 1) p[q] += v[q] * dt;
      when += dt;
      const gone = last ? Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) : 1;
      if (gone > (air ? 0.085 : 0.05)) { last = [...p]; line.push({ at: last, when, fell, fresh, air: air > 0 ? 1 : 0, pace, face: [...m], way: v.map((q) => q / Math.max(pace, 1e-3)) }); }
    }
    const done = p[1] <= LEVEL_OF_POOL + 0.02;
    if (done) struck.push({ at: [p[0], LEVEL_OF_POOL, p[2]], speed: Math.hypot(...v), way: [0, 1, 0], lane, flow: 1, pool: true });
    if (p[0] > -1.6 && p[1] < -3) continue;             // one that would miss the pool is let go
    lands.push(...struck);
    out.push({ lane, line, done });
  }
  return { threads: out, lands };
}

///////////////
// What it looks like
///////////////

// The stone's own picture, a tile of it painted once as the room is first seen: the way its surface leans (r, g), how
// high it stands (b), how open it is, down to nothing in a crack (a). Laid fine beds, split, pitted.
export const STONE = `
varying vec2 vPane;
float cloth(vec2 p, vec2 per, float s) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec4 k = vec4(fract(sin(dot(mod(i, per), vec2(127.1, 311.7)) + s * 74.7) * 43758.5453), fract(sin(dot(mod(i + vec2(1.0, 0.0), per), vec2(127.1, 311.7)) + s * 74.7) * 43758.5453), fract(sin(dot(mod(i + vec2(0.0, 1.0), per), vec2(127.1, 311.7)) + s * 74.7) * 43758.5453), fract(sin(dot(mod(i + 1.0, per), vec2(127.1, 311.7)) + s * 74.7) * 43758.5453));
  return mix(mix(k.x, k.y, f.x), mix(k.z, k.w, f.x), f.y);
}
float many(vec2 u, float n, float s) { float v = 0.0; float a = 0.5; for (int k = 0; k < 5; k++) { v += a * cloth(u * n, vec2(n), s + float(k)); n *= 2.0; a *= 0.5; } return v / 0.97; }
vec3 broken(vec2 u, vec2 n, float s) {                // to the nearest seed, to the border with the next, its own number
  vec2 p = u * n; vec2 i = floor(p); vec2 f = fract(p); vec2 best = vec2(9.0); vec2 near = vec2(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); vec2 c = mod(i + g, n); vec2 o = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3))) + s) * 43758.5453); float d = length(g + o - f); if (d < best.x) { best = vec2(d, best.x); near = c; } else if (d < best.y) best.y = d; }
  return vec3(best.x, best.y - best.x, fract(sin(dot(near, vec2(41.3, 289.1)) + s) * 43758.5453));
}
vec2 relief_(vec2 u) {
  vec2 w = u + 0.030 * vec2(many(u, 4.0, 3.0) - 0.5, many(u, 4.0, 9.0) - 0.5);
  float slow = many(w, 4.0, 1.0);
  float beds = cloth(vec2(w.x * 3.0, w.y * 22.0 + slow * 3.0), vec2(3.0, 22.0), 5.0);
  beds = smoothstep(0.15, 0.85, beds);
  float thin = cloth(vec2(w.x * 5.0, w.y * 74.0 + slow * 4.0), vec2(5.0, 74.0), 6.0);
  vec3 a = broken(w + 0.05 * vec2(many(u, 7.0, 13.0) - 0.5, many(u, 9.0, 15.0) - 0.5), vec2(3.0, 7.0), 2.0);
  vec3 b = broken(w + 0.01 * many(u, 16.0, 4.0), vec2(17.0, 26.0), 7.0);
  float some = many(u, 3.0, 21.0);
  float upright = abs(cloth(vec2(w.x * 7.0 + 0.6 * slow, w.y * 2.0), vec2(7.0, 2.0), 41.0) - 0.5);
  float split = mix(1.0, smoothstep(0.0, 0.030, upright), smoothstep(0.52, 0.66, some) * smoothstep(0.40, 0.55, beds)) * mix(1.0, smoothstep(0.0, 0.06, b.y), 0.5 * smoothstep(0.60, 0.74, slow));
  float part = cloth(vec2(w.x * 2.0, w.y * 15.0 + slow * 2.2), vec2(2.0, 15.0), 31.0);
  split *= mix(1.0, smoothstep(0.0, 0.05, abs(part - 0.5)), smoothstep(0.40, 0.62, many(u, 5.0, 17.0)));
  float grain_ = many(u, 64.0, 12.0);
  float pit = smoothstep(0.20, 0.42, broken(u, vec2(46.0), 3.0).x + 0.35 * cloth(u * 12.0, vec2(12.0), 8.0));
  float h = 0.32 * slow + 0.30 * beds + 0.13 * thin + 0.07 * a.z + 0.05 * b.z * smoothstep(0.4, 0.7, slow) + 0.12 * grain_;
  h = h * (0.72 + 0.28 * split) - 0.05 * (1.0 - pit);
  return vec2(h, split * (0.6 + 0.4 * pit));
}
void main() { gl_FragColor = vec4(relief_(vPane), 0.0, 1.0); }`;
// The lean of it, read off the heights once they are painted.
export const LEANS = `
varying vec2 vPane;
uniform sampler2D heights;
void main() {
  float e = 1.0 / float(textureSize(heights, 0).x);
  vec2 c = textureLod(heights, vPane, 0.0).rg;
  float dx = textureLod(heights, vPane + vec2(e, 0.0), 0.0).r - textureLod(heights, vPane - vec2(e, 0.0), 0.0).r;
  float dy = textureLod(heights, vPane + vec2(0.0, e), 0.0).r - textureLod(heights, vPane - vec2(0.0, e), 0.0).r;
  gl_FragColor = vec4(0.5 + clamp(vec2(dx, dy) / (2.0 * e) * 0.055, -0.5, 0.5), c);
}`;

// The rock itself, as greenhouse.js's KIND has it. What each knot of its skin knows comes in vLore: how open, how wet, how damp, its block's tone.
export const CLIFF = `
    float near = clamp(1.5 - step_ * 70.0, 0.0, 1.0);
    vec3 M = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
    vec3 facet = normalize(cross(dFdx(P), dFdy(P)));
    facet *= dot(facet, M) < 0.0 ? -1.0 : 1.0;
    M = normalize(mix(M, facet, 0.42));
    float open_ = vLore.x;
    float wet = vLore.y;
    float damp = vLore.z;
    vec3 W = pow(abs(M), vec3(5.0));
    W /= W.x + W.y + W.z;
    float bed = P.y + 0.085 * (P.x + 2.6) - 0.055 * (P.z + 4.6);
    vec4 big = W.x * texture(stoneMap, vec2(P.z, bed) / 1.9) + W.z * texture(stoneMap, vec2(P.x, bed) / 1.9 + 0.31) + W.y * texture(stoneMap, P.xz / 1.9 + 0.67);
    vec4 small_ = W.x * texture(stoneMap, vec2(P.z, bed) / 0.57 + 0.13) + W.z * texture(stoneMap, vec2(P.x, bed) / 0.57 + 0.41) + W.y * texture(stoneMap, P.xz / 0.57 + 0.77);
    vec2 lean = (big.rg - 0.5) * 1.5 + (small_.rg - 0.5) * 1.15 * (0.35 + 0.65 * near);
    float h = clamp((big.b * 0.62 + small_.b * 0.38 - 0.24) * 2.1, 0.0, 1.0);
    float crack = big.a * mix(1.0, small_.a, 0.6);
    // Its colour: bed by bed, block by block, iron let out of it, pale where it is dry and old.
    float layer = noise(vec3(bed * 8.0 + big.b * 2.0, P.x * 0.5, P.z * 0.5));
    float slow = noise(P * 1.3 + 3.0);
    float run_ = noise(vec3(P.x * 10.0, P.y * 0.7, P.z * 10.0)) * 0.7 + noise(vec3(P.x * 27.0, P.y * 1.6, P.z * 27.0)) * 0.3;
    vec3 body_ = mix(vec3(0.140, 0.138, 0.130), vec3(0.430, 0.392, 0.318), clamp(h * 0.72 + layer * 0.40 - 0.10, 0.0, 1.0));
    body_ = mix(body_, vec3(0.300, 0.185, 0.105) * (0.6 + 0.8 * h), smoothstep(0.55, 0.85, slow * 0.55 + run_ * 0.5) * 0.42);
    body_ *= 0.72 + 0.60 * vLore.w;
    body_ *= mix(vec3(0.80, 0.86, 0.94), vec3(1.10, 0.99, 0.84), smoothstep(0.28, 0.72, noise(vec3(bed * 3.1, 1.5, 4.5))));
    body_ *= 1.0 - 0.42 * smoothstep(0.60, 0.74, noise(vec3(bed * 5.3 + 2.0, P.x * 0.35, P.z * 0.35)));
    float dry = 1.0 - smoothstep(0.05, 0.45, damp);
    float crust = smoothstep(0.60, 0.70, noise(P * 7.0) * 0.6 + noise(P * 23.0) * 0.4) * dry * open_;
    body_ = mix(body_, vec3(0.36, 0.37, 0.27) * (0.7 + 0.5 * h), crust * 0.55);
    body_ *= mix(1.0, 0.45, smoothstep(0.50, 0.75, run_) * damp * (1.0 - W.y));
    body_ *= mix(0.34, 1.0, crack);
    // Moss, where the wet reaches and does not run: in the cracks first, over every ledge, thinning down the faces.
    float tuft = noise(P * 5.3) * 0.55 + noise(P * 17.0) * 0.45;
    float green = smoothstep(0.50, 0.70, M.y * 0.36 + damp * 0.36 + (1.0 - h) * 0.16 + tuft * 0.50 + 0.10 * (1.0 - open_) - wet * 0.42 - 0.10);
    float pile = noise(P * 71.0) * 0.6 + noise(P * 143.0) * 0.4;
    vec3 moss_ = mix(vec3(0.020, 0.042, 0.008), vec3(0.150, 0.205, 0.034), clamp(tuft * 0.55 + pile * 0.75 * near + 0.18 * (1.0 - near) - 0.12, 0.0, 1.0));
    moss_ = mix(moss_, vec3(0.115, 0.125, 0.030), smoothstep(0.55, 0.75, noise(P * 3.1 + 9.0)) * 0.6);
    vec2 pile_ = vec2(noise(P * 71.0 + vec3(0.35, 0.0, 0.0)), noise(P * 71.0 + vec3(0.0, 0.35, 0.35))) - noise(P * 71.0);
    // The wet: dark, and a skin of water over it that runs.
    float film = smoothstep(0.16, 0.62, wet + 0.16 * (0.5 - h)) * (1.0 - green * 0.85);
    body_ *= mix(1.0, 0.36, max(film, smoothstep(0.1, 0.7, damp) * 0.45));
    lean = mix(lean, lean * 0.20, film);
    M = normalize(mix(M, normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix)), film * 0.7));
    lean = mix(lean, pile_ * 1.6 * near, green * 0.8);
    M = normalize(M - W.x * vec3(0.0, lean.y, lean.x) - W.z * vec3(lean.x, lean.y, 0.0) - W.y * vec3(lean.x, 0.0, lean.y));
    if (film > 0.01) {
      float along = P.x * 0.785 - P.z * 0.62;
      vec3 q = vec3(along * 26.0, P.y * 5.0 + breeze * 4.0, (P.x + P.z) * 3.0);
      float f0 = noise(q) + 0.5 * noise(q * vec3(2.7, 2.1, 1.0));
      float f1 = noise(q + vec3(0.3, 0.0, 0.0)) + 0.5 * noise((q + vec3(0.3, 0.0, 0.0)) * vec3(2.7, 2.1, 1.0));
      float f2 = noise(q + vec3(0.0, 0.3, 0.0)) + 0.5 * noise((q + vec3(0.0, 0.3, 0.0)) * vec3(2.7, 2.1, 1.0));
      M = normalize(M - film * (vec3(0.785, 0.0, -0.62) * (f1 - f0) * 0.50 + vec3(0.0, 1.0, 0.0) * (f2 - f0) * 0.30));
    }
    diffuseColor.rgb = mix(body_, moss_, green) * mix(0.20, 1.0, open_) * mix(0.75, 1.0, open_);
    roughnessFactor = mix(mix(0.80, 0.07, film), 0.96, green);
    normal = normalize((viewMatrix * vec4(transpose(mat3(toRoom)) * M, 0.0)).xyz);
    // Light the pool throws up on it.
    float up_ = exp(-max(P.y + 4.8, 0.0) / 0.95);
    if (up_ > 0.03) {
      vec3 to = vec3(-2.30, -4.8, -3.90) - P;
      float faces = max(dot(M, normalize(to + vec3(0.0, 0.0, 0.2))), 0.0) * smoothstep(2.4, 0.6, length(to));
      vec2 c = vec2(P.x * 0.8 - P.z * 0.6, P.y * 0.7 + (P.x + P.z) * 0.3);
      float net = pow(1.0 - abs(noise(vec3(c * 5.5, breeze * 0.75)) * 2.0 - 1.0), 7.0) + pow(1.0 - abs(noise(vec3(c.yx * 8.3, breeze * 0.9 + 6.0)) * 2.0 - 1.0), 7.0);
      vec3 given = (sunAt(vec3(-2.05, -4.76, -3.75), vec3(0.0)) + sunAt(vec3(-2.6, -4.76, -3.6), vec3(0.0)) + sunAt(vec3(-2.2, -4.76, -4.1), vec3(0.0))) / 3.0;
      totalEmissiveRadiance += (diffuseColor.rgb + 0.015) * sunTint * given * net * faces * up_ * 0.9 * open_;
    }`;
