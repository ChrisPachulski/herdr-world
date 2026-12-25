// The arithmetic of a room's shade (shade.js): how far each cell of a grid lies from the nearest
// surface, from the room's triangles. Plain numbers in and out and nothing imported, so the page's
// worker (shadeworker.js) and the page itself, under Node too, run this one piece of code.
const ROUNDS = 2;                                   // times round the three axes the nearest points are handed on
export const WORK = 40000;                          // points laid or cells handed on between hand-backs
export const CELLS = 2 ** 21;                       // most cells worked out at once (32 MB of floats), a big zone baked a block at a time

const clock = () => globalThis.performance?.now?.() ?? 0;

// The time worked, not counting what passes between hand-backs: pause() hands back, spent() is the sum so far.
export function counter() {
  let sum = 0;
  let since = clock();
  return {
    * pause() {
      sum += clock() - since;
      yield sum;
      since = clock();
    },
    spent: () => sum + clock() - since,
  };
}

// `tris` lists of triangles, nine numbers each, in metres; `from` the grid's low corner and `size`
// its cells each way, `cell` metres wide; `reach` the farthest distance kept. Every triangle is laid
// into the grid as points under half a cell apart; each cell takes the point nearest its middle,
// then hands it on to its neighbours, along each axis both ways, twice over, each keeping the
// nearest it is handed. Works in short steps, yielding between them, and returns { data, ms,
// bytes }: a byte a cell, 255 at `reach` or beyond, the milliseconds worked and the bytes held.
export function* cells({ tris, from, size, cell, reach }) {
  const { pause, spent } = counter();
  const [nx, ny, nz] = size;
  const n = nx * ny * nz;
  const far = reach * reach;
  const data = new Uint8Array(n);
  const [ox, oy, oz] = from;
  const middles = [nx, ny, nz].map((count, a) => Float32Array.from({ length: count }, (_, i) => from[a] + (i + 0.5) * cell));
  // A big zone is baked a block of cells at a time, each worked out with a border of `margin`
  // cells round it, and only its own cells kept: a point farther off than the border lies beyond
  // `reach` and reads as open all the same. The working grid (four floats a cell) is then never
  // more than CELLS cells, however big the zone (Enterprise engineering is sixteen million).
  const margin = Math.ceil(reach / cell) + 1;
  const span = [...size];
  const most = () => span.reduce((p, s, a) => p * Math.min(size[a], s + 2 * margin), 1);
  while (most() > CELLS && Math.max(...span) > 1) {
    const a = span.indexOf(Math.max(...span));
    span[a] = Math.ceil(span[a] / 2);
  }
  const best = new Float32Array(most());
  const near = new Float32Array(best.length * 3);
  // Each triangle as points (the parallelogram on two of its sides, folded onto it).
  const step = cell * 0.45;
  // Hands back every WORK points or cells or so, however big one triangle or one row of the grid is.
  let laid = 0;
  // Each cell's nearest point handed on to the next along axis `a` (0 x, 1 y, 2 z), one way, in a
  // block `dims` cells big whose first cell is `base` in the whole grid.
  const hand = function* hand(dims, base, a, back) {
    const [b, c] = [(a + 1) % 3, (a + 2) % 3];
    const strides = [1, dims[0], dims[0] * dims[1]];
    const count = dims[a];
    const stride = back ? -strides[a] : strides[a];
    const along = middles[a];
    const first = base[a];
    let worked = 0;
    for (let kc = 0; kc < dims[c]; kc += 1) {
      const fc = middles[c][base[c] + kc];
      for (let kb = 0; kb < dims[b]; kb += 1) {
        const fb = middles[b][base[b] + kb];
        worked += count;
        if (worked > WORK) {
          worked = 0;
          yield* pause();
        }
        let j = kb * strides[b] + kc * strides[c] + (back ? (count - 1) * strides[a] : 0);
        for (let s = 1; s < count; s += 1) {
          const i = j + stride;
          if (best[j] < far) {
            const da = near[j * 3 + a] - along[first + (back ? count - 1 - s : s)];
            const db = near[j * 3 + b] - fb;
            const dc = near[j * 3 + c] - fc;
            const d = da * da + db * db + dc * dc;
            if (d < best[i]) { best[i] = d; near[i * 3] = near[j * 3]; near[i * 3 + 1] = near[j * 3 + 1]; near[i * 3 + 2] = near[j * 3 + 2]; }
          }
          j = i;
        }
      }
    }
  };
  for (let cz = 0; cz < nz; cz += span[2]) for (let cy = 0; cy < ny; cy += span[1]) for (let cx = 0; cx < nx; cx += span[0]) {
    const core = [[cx, Math.min(nx, cx + span[0])], [cy, Math.min(ny, cy + span[1])], [cz, Math.min(nz, cz + span[2])]];
    const base = core.map(([from]) => Math.max(0, from - margin));
    const dims = core.map(([, to], a) => Math.min(size[a], to + margin) - base[a]);
    const [mx, my, mz] = dims;
    const [bx, by, bz] = base;
    best.fill(far, 0, mx * my * mz);
    // The block with its border, in the zone's metres, for the triangles that reach it.
    const x0 = ox + bx * cell, x1 = ox + (bx + mx) * cell;
    const y0 = oy + by * cell, y1 = oy + (by + my) * cell;
    const z0 = oz + bz * cell, z1 = oz + (bz + mz) * cell;
    for (const at of tris) {
      for (let t = 0; t + 8 < at.length; t += 9) {
        laid += 9;
        if (laid > WORK) {
          laid = 0;
          yield* pause();
        }
        if (Math.max(at[t], at[t + 3], at[t + 6]) < x0 || Math.min(at[t], at[t + 3], at[t + 6]) > x1
          || Math.max(at[t + 1], at[t + 4], at[t + 7]) < y0 || Math.min(at[t + 1], at[t + 4], at[t + 7]) > y1
          || Math.max(at[t + 2], at[t + 5], at[t + 8]) < z0 || Math.min(at[t + 2], at[t + 5], at[t + 8]) > z1) continue;
        // From the corner facing the longest side, so a sliver is not sampled along two long sides.
        const e0 = (at[t + 3] - at[t + 6]) ** 2 + (at[t + 4] - at[t + 7]) ** 2 + (at[t + 5] - at[t + 8]) ** 2;
        const e1 = (at[t] - at[t + 6]) ** 2 + (at[t + 1] - at[t + 7]) ** 2 + (at[t + 2] - at[t + 8]) ** 2;
        const e2 = (at[t] - at[t + 3]) ** 2 + (at[t + 1] - at[t + 4]) ** 2 + (at[t + 2] - at[t + 5]) ** 2;
        const k0 = t + 3 * (e0 >= e1 && e0 >= e2 ? 0 : e1 >= e2 ? 1 : 2);
        const k1 = t + ((k0 - t + 3) % 9), k2 = t + ((k0 - t + 6) % 9);
        const ax = at[k0], ay = at[k0 + 1], az = at[k0 + 2];
        const ux = at[k1] - ax, uy = at[k1 + 1] - ay, uz = at[k1 + 2] - az;
        const wx = at[k2] - ax, wy = at[k2 + 1] - ay, wz = at[k2 + 2] - az;
        const su = Math.max(1, Math.ceil(Math.hypot(ux, uy, uz) / step));
        const sw = Math.max(1, Math.ceil(Math.hypot(wx, wy, wz) / step));
        for (let i = 0; i <= su; i += 1) {
          laid += sw + 1;
          if (laid > WORK) {
            laid = 0;
            yield* pause();
          }
          for (let j = 0; j <= sw; j += 1) {
            let a = i / su, b = j / sw;
            if (a + b > 1) { a = 1 - a; b = 1 - b; }
            const px = ax + a * ux + b * wx, py = ay + a * uy + b * wy, pz = az + a * uz + b * wz;
            const gx = Math.floor((px - ox) / cell), gy = Math.floor((py - oy) / cell), gz = Math.floor((pz - oz) / cell);
            const lx = gx - bx, ly = gy - by, lz = gz - bz;
            if (lx < 0 || ly < 0 || lz < 0 || lx >= mx || ly >= my || lz >= mz) continue;
            const k = (lz * my + ly) * mx + lx;
            const dx = px - (ox + (gx + 0.5) * cell), dy = py - (oy + (gy + 0.5) * cell), dz = pz - (oz + (gz + 0.5) * cell);
            const d = dx * dx + dy * dy + dz * dz;
            if (d < best[k]) { best[k] = d; near[k * 3] = px; near[k * 3 + 1] = py; near[k * 3 + 2] = pz; }
          }
        }
      }
    }
    for (let round = 0; round < ROUNDS; round += 1) for (const a of [0, 1, 2]) for (const back of [false, true]) yield* hand(dims, base, a, back);
    // The block's own cells kept, its border left to the blocks round it.
    let kept = 0;
    for (let gz = core[2][0]; gz < core[2][1]; gz += 1) {
      for (let gy = core[1][0]; gy < core[1][1]; gy += 1) {
        let k = ((gz - bz) * my + (gy - by)) * mx + (core[0][0] - bx);
        let i = (gz * ny + gy) * nx + core[0][0];
        for (let gx = core[0][0]; gx < core[0][1]; gx += 1, k += 1, i += 1) data[i] = Math.round(Math.sqrt(best[k]) / reach * 255);
        kept += core[0][1] - core[0][0];
        if (kept > WORK * 4) {
          kept = 0;
          yield* pause();
        }
      }
    }
  }
  return { data, ms: spent(), bytes: data.byteLength + best.byteLength + near.byteLength + tris.reduce((sum, at) => sum + at.byteLength, 0) };
}
