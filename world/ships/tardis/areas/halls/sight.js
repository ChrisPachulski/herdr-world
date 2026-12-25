// What of the corridors can be seen from where the feet stand: their open floor laid out in small squares
// (plan.js HALLS and the crossings), and looks sent out over it every way until each meets a wall. A
// little is allowed past every wall, so that nothing goes while a corner of it still shows.
import { HALLS, UPPER } from '../../plan.js';

const CELL = 0.35;                                    // metres to a square
const PAST = 1.3;                                     // how far past a wall a look still runs
const HALF = 2.05;                                    // half a corridor at its waist
const LOOKS = 1400;

// 'crossings' [[x, z, reach]]: where corridors meet and how far their corners stand from the middle.
export function sight(crossings) {
  const lines = [...Object.values(HALLS), [HALLS.westSpur.at(-1), UPPER.turn, UPPER.end]];
  const all = [...lines.flat(), ...crossings];
  const [x0, z0] = [0, 1].map((k) => Math.min(...all.map((p) => p[k])) - 9);
  const [w, h] = [0, 1].map((k) => Math.ceil((Math.max(...all.map((p) => p[k])) + 9 - (k ? z0 : x0)) / CELL));
  const open = new Uint8Array(w * h);
  const legs = lines.flatMap((line) => line.slice(1).map((b, i) => [line[i], b]));
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const [x, z] = [x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL];
    if (crossings.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + PAST) || legs.some(([a, b]) => {
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const u = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u) < HALF + PAST;
    })) open[j * w + i] = 1;
  }
  const cell = (x, z) => {
    const [i, j] = [Math.floor((x - x0) / CELL), Math.floor((z - z0) / CELL)];
    return i < 0 || j < 0 || i >= w || j >= h ? -1 : j * w + i;
  };
  const lit = new Uint32Array(w * h);                 // the number of the last look round that reached a square
  let round = 0;
  let from = null;
  return {
    // The squares a thing stands in, of points [[x, z]] on it: null for one that stands outside the corridors, as the shaft does, and is always drawn.
    squares(points) {
      const found = [...new Set(points.map(([x, z]) => cell(x, z)).filter((c) => c >= 0 && open[c]))];
      return found.length ? found : null;
    },
    // Look round from the feet, once for all who ask from there; whether a thing in 'squares' is seen.
    round(feet) {
      if (from && from.x === feet.x && from.z === feet.z) return from.sees;
      const own = cell(feet.x, feet.z);
      let sees = () => true;                          // from a room off the corridors, whose doors it knows nothing of, all of it
      if (own >= 0 && open[own]) {
        round += 1;
        lit[own] = round;
        for (let k = 0; k < LOOKS; k += 1) {
          const a = (k / LOOKS) * Math.PI * 2;
          const [dx, dz] = [Math.cos(a) * CELL * 0.7, Math.sin(a) * CELL * 0.7];
          for (let x = feet.x + dx, z = feet.z + dz; ; x += dx, z += dz) {
            const c = cell(x, z);
            if (c < 0 || !open[c]) break;
            lit[c] = round;
          }
        }
        sees = (squares) => !squares || squares.some((c) => lit[c] === round);
      }
      from = { x: feet.x, z: feet.z, sees };
      return sees;
    },
  };
}
