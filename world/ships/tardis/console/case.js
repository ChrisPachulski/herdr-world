// Console casework in room metres. The six straps wrap the rim at the panel joints.
// Their metal faces and coral backing are cast separately, along the same bend.
import { THREE } from '../../../../storyboard/rig.js';
import { M, TAU, hash, look, lit, mix, ribbed, rect } from './forge.js';
import { TOP } from './light.js';

const polar = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
const SECTION = Math.PI / 3;
const UNDERLEG = { from: SECTION / 2, to: SECTION / 2 + TAU };

const iron = look('#363238', 0.51, 0.54);
const black = look('#17191B', 0.1, 0.4);
const flex = look('#302C2E', 0.22, 0.66);

export function pedestal(f, pierced, clearOf) {
  // An unlit perforated skirt, bolted to a low cast foot. Only the outside hoses catch the light.
  f.turned([
    [0.574, 0, black, 0.25], [0.574, 0.012], [0.566, 0.019], [0.5, 0.021],
    [0.49, 0.048], [0.46, 0.054, black], [0.435, 0.055, black, 0.2], [0.42, 0.35, black, 0.1],
  ], iron, 72);
  pierced.turned([[0.462, 0.05, iron, 0.5], [0.442, 0.345, iron, 0.18]], iron, 72);
  f.shaded(0.66, () => {
    for (let i = 0; i < 24; i += 1) {
      const a = (i + 0.5) * TAU / 24;
      f.at(...polar(a, 0.536, 0.019), [0, a, 0], 1, () => f.nut(0, 0, 0, 0.0095, M.iron));
    }
    // Twelve posts, riveted, a clamped hose down every other one.
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      f.at(0, 0, 0, [0, a, 0], 1, () => {
        f.at(0, 0.198, 0.46, [Math.PI / 2 + 0.06, 0, 0], 1, () => {
          f.plate(rect(0.046, 0.296, 0.004), -0.012, 0.014, iron, { bevel: 0.003, edge: M.iron });
          f.plate(rect(0.022, 0.262, 0.004), 0.013, 0.02, M.iron, { bevel: 0.002 });
          for (const z of [-0.13, -0.045, 0.045, 0.13]) f.screw(0, z, 0.02, 0.0055);
        });
        if (i % 2 === 0 && !clearOf?.(a)) {
          const s = i % 4 ? 1 : -1;
          f.pipe([[s * 0.05, 0.35, 0.42], [s * 0.052, 0.27, 0.476], [s * 0.056, 0.12, 0.488], [s * 0.062, 0.05, 0.53], [s * 0.07, 0.026, 0.63], [s * 0.05 + 0.04, 0.02, 0.72], [s * 0.05 + 0.05, -0.01, 0.76]], 0.015, ribbed(i % 4 ? M.rubber : flex, 210), { sides: 9, segs: 34 });
          f.at(s * 0.05 + 0.05, 0, 0.758, null, 1, () => { f.turned([[0.034, 0, M.iron, 0.5], [0.034, 0.005, M.iron], [0.022, 0.01, iron], [0.0205, 0.02, M.iron], [0.0165, 0.022, M.iron]], iron, 22); for (let q = 0; q < 4; q += 1) f.nut(0.0285 * Math.sin(q * 1.571 + 0.4), 0.0285 * Math.cos(q * 1.571 + 0.4), 0.006, 0.0048, M.iron, false); });
          for (const y of [0.1, 0.24]) f.at(s * 0.055, y, 0.484, null, 1, () => { f.ring(0.0175, 0.0035, M.steel, 14, 5); });
        }
      });
    }
  });
}

// The overhang shades the whole bowl. A little green reflects in its upper fold.
export function bowl(f, sides = 72) {
  const reflected = look('#277866', 0.23, 0.54, 0, 0.22);
  const shell = look('#2A3336', 0.29, 0.51, 0, 0.045);
  const hose = look('#464142', 0.39, 0.67, 0, 0.05);
  f.turned([
    [0.36, 0.327, black, 0.14], [0.478, 0.334, iron, 0.18], [0.534, 0.348, black, 0.25],
    [0.66, 0.385, shell, 0.48], [0.78, 0.455, shell, 0.5], [0.873, 0.548, shell, 0.43],
    [0.918, 0.584, shell, 0.48], [0.93, 0.603, iron, 0.38], [0.932, 0.615, black, 0.2],
    [0.94, 0.63, reflected, 0.34], [0.96, 0.653, iron, 0.3], [0.97, 0.666, black, 0.28],
    [0.976, 0.679, reflected, 0.56], [0.986, 0.705, iron, 0.35],
  ], black, sides);
  for (let i = 0; i < 6; i += 1) {
    const a = i * SECTION;
    const s = i % 2 ? -1 : 1;
    const line = [[0.973, 0.668], [0.943, 0.606], [0.85, 0.495], [0.702, 0.385], [0.53, 0.317], [0.46, 0.276]];
    f.pipe(line.map(([r, y], j) => polar(a + s * j * 0.063, r, y)), 0.013, hose, { sides: 8, segs: 24 });
    f.at(...polar(a, 0.973, 0.67), null, 1, () => {
      f.cyl(0.022, 0.025, -0.013, 0.034, M.iron, 12);
      f.cyl(0.016, 0.017, -0.02, -0.012, M.plate, 12);
    });
    if (i % 2) {
      const tail = [[0.17, 0.53, 0.339], [0.25, 0.62, 0.248], [0.27, 0.59, 0.106],
        [0.12, 0.61, 0.035], [-0.07, 0.618, 0.052], [-0.16, 0.471, 0.155]];
      f.pipe(tail.map(([da, r, y]) => polar(a + da, r, y)), 0.008, hose, { sides: 7, segs: 20 });
    }
  }
}

///////////////
// A single rolled band with shallow thumb marks along its brow
///////////////

const enamel = look('#DAD6AC', 0.08, 0.55, 0, 0.12);
// Radius, height, exposure to light and depth of the press at its centre.
const RIM = [
  [0.918, 0.687, 0.17], [0.986, 0.689, 0.26], [1.021, 0.692, 0.41],
  [1.038, 0.696, 0.56], [1.051, 0.702, 0.7], [1.063, 0.717, 0.78],
  [1.071, 0.758, 0.89], [1.073, 0.802, 0.97], [1.071, 0.827, 1],
  [1.07, 0.832, 1], [1.069, 0.838, 1, 0.003], [1.067, 0.849, 1, 0.008],
  [1.062, 0.873, 1, 0.009], [1.059, 0.882, 1, 0.006], [1.055, 0.888, 1, 0.002],
  [1.051, 0.893, 1], [1.033, 0.905, 1], [1.005, 0.910, 0.94],
  [0.958, 0.913, 0.82], [0.928, 0.909, 0.65], [0.924, 0.884, 0.44],
];
export function collar(f, sides = 120) {
  const dents = 168;
  const n = dents * 6;
  // Adjacent impressions share the same surface, even at their deepest point.
  const depth = (i, j) => (RIM[j][3] ?? 0) * Math.max(0, Math.cos((i % 6 - 3) * 0.77)) ** 2;
  const radius = (i, j) => RIM[j][0] - depth(i, j);
  const row = (j, paint) => {
    const [, y, open] = RIM[j];
    const low = Math.max(0, j - 1);
    const high = Math.min(RIM.length - 1, j + 1);
    return Array.from({ length: n + 1 }, (_, i) => {
      const a = UNDERLEG.from + TAU * i / n;
      const r = radius(i, j);
      const dr = (radius(i + 1, j) - radius(i + n - 1, j)) * n / (2 * TAU * r);
      const dy = RIM[high][1] - RIM[low][1];
      const normalY = radius(i, low) - radius(i, high);
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const wear = (1 - 14 * depth(i, j)) * (0.89 + 0.11 * hash(i + j * 9));
      return f.vertex(polar(a, r, y), [dy * (s - dr * c), normalY, dy * (c + dr * s)], [a * 1.05, y], paint, open * wear);
    });
  };
  // The old paint survives on the underside. The working face is worn smooth.
  const bands = [[0, 4, M.cream], [4, RIM.length - 1, enamel]];
  for (const [from, to, paint] of bands) {
    let lo = row(from, paint);
    for (let j = from + 1; j <= to; j += 1) {
      const hi = row(j, paint);
      // From a distance keep one point per pitch on the smooth wall. Only the
      // pressed rows need the extra samples. Join the rows without leaving gaps.
      const skin = (lay, samples) => {
        const across = (level) => samples ? (RIM[level][3] ? samples : [0, 6]) : [0, 1, 2, 3, 4, 5, 6];
        const [a, b] = [across(j - 1), across(j)];
        for (let i = 0; i < n; i += 6) {
          let l = 0;
          let h = 0;
          while (l + 1 < a.length || h + 1 < b.length) {
            if ((a[l + 1] ?? Infinity) <= (b[h + 1] ?? Infinity)) {
              lay(lo[i + a[l]], lo[i + a[l + 1]], hi[i + b[h]]);
              l += 1;
            } else {
              lay(lo[i + a[l]], hi[i + b[h + 1]], hi[i + b[h]]);
              h += 1;
            }
          }
        }
      };
      f.twice(() => skin(f.tri), (stray, lay) => skin(lay, stray < 0.002 ? [0, 2, 3, 4, 6] : [0, 3, 6]));
      lo = hi;
    }
  }
  glassEdge(f);
  straps(f, sides < 100, false);
}

// The bevel of glass between the control panels and the rolled rim. Each sector
// meets its own sloping deck. Light pools between the wires and their clips.
function glassEdge(f) {
  const glass = look('#25FFDE', 0.06, 0.72, 0, 0.48);
  const slope = (a) => TOP.at - (0.94 * Math.cos(a) - TOP.middle) * TOP.fall;
  const n = 64;
  for (let k = 0; k < 6; k += 1) {
    f.at(0, 0, 0, [0, k * SECTION, 0], 1, () => {
      const rows = [[1.03, 0], [1.019, 0.18], [1.001, 0.47], [0.979, 0.75], [0.952, 0.98], [0.928, 1]].map(([r, u], j) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const a = (i / n - 0.5) * SECTION;
          const height = mix(0.906, slope(a), u);
          const pool = 0.48 + 0.26 * Math.cos(26 * a + k) + 0.46 * hash(41 * k + i * 7 + j);
          const power = [0.04, 0.62, 1.65, 1.37, 0.56, 0.1][j] * pool;
          const tint = { ...glass, ink: glass.ink.map((c) => c * power) };
          return f.vertex(polar(a, r, height), [Math.sin(a), 0.85, Math.cos(a)], [a, height], tint);
        }));
      for (let j = 1; j < rows.length; j += 1) {
        const [lo, hi] = [rows[j - 1], rows[j]];
        for (let i = 0; i < n; i += 1) {
          f.tri(lo[i], lo[i + 1], hi[i]);
          f.tri(lo[i + 1], hi[i + 1], hi[i]);
        }
      }
      for (let q = 0; q < 2; q += 1) {
        const line = Array.from({ length: 15 }, (_, i) => {
          const a = (i / 14 - 0.5) * SECTION;
          const u = 0.66 + 0.19 * Math.sin(a * (q ? 14 : 8) + k) + 0.08 * q + 0.07 * hash(i + k);
          return polar(a, 1.055 - 0.097 * u + 0.006 * q, mix(0.906, slope(a), u));
        });
        f.pipe(line, q ? 0.004 : 0.006, flex, { sides: 6, segs: 28, ends: false });
      }
      for (const a of [-0.34, -0.11 + 0.18 * hash(k), 0.28]) {
        f.at(...polar(a, 0.99, (0.906 + slope(a)) / 2), [0, a, 0], 1, () =>
          f.at(0, 0, 0, [0.82, 0, 0], 1, () => {
            f.plate(rect(0.019, 0.132, 0.005), -0.013, 0.012, M.iron, { bevel: 0.002 });
            f.screw(0, 0.042, 0.012, 0.006, M.steel);
            f.cyl(0.014, 0.013, 0.012, 0.023, M.iron, 12, 0.002);
            f.cyl(0.009, 0.009, 0.023, 0.027, M.plate, 12);
          }));
      }
    });
  }
}

///////////////
// The six metal straps
///////////////

// Radius, height and half breadth. Each strap opens out as it goes over the roll,
// and turns in under the bowl in one sweep. Its short inner end sits on the panel seam.
const LEG = [
  [0.5, 1.152, 0.052], [0.66, 1.098, 0.056], [0.844, 1.023, 0.068], [0.917, 1.004, 0.092], [0.992, 0.968, 0.122],
  [1.053, 0.92, 0.148], [1.084, 0.854, 0.156], [1.092, 0.795, 0.158],
  [1.081, 0.733, 0.157], [1.038, 0.633, 0.155], [0.963, 0.542, 0.15],
  [0.861, 0.449, 0.149], [0.754, 0.354, 0.151], [0.674, 0.241, 0.153],
  [0.638, 0.106, 0.156], [0.642, -0.015, 0.161],
];
// Its own number, below nothing, says how far the copper is rubbed bright (light.js).
const strap = look('#8E7260', 0.42, 0.6, 0, -0.2);
const polished = look('#B9937C', 0.48, 0.72, 0, -0.8);
const wornEdge = look('#CDAA90', 0.55, 0.74, 0, -0.9);

// Sweep a flat strip with radiused edges. x runs across the strap, the other two
// coordinates stay in the radial plane so the face never twists on the way down.
function strip(f, line, steps, backing) {
  const rows = [];
  const thick = backing ? 0.016 : 0.012;
  const centre = backing ? -0.011 : 0.014;
  const bevel = thick * 0.65;
  const length = line.getLength();
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const { x: r, y, z: width } = line.getPointAt(u);
    const t = line.getTangentAt(u);
    const l = Math.hypot(t.x, t.y);
    const [ny, nz] = [t.x / l, -t.y / l];
    const w = width - (backing ? 0.003 : 0);
    const light = 0.47 + 0.53 * Math.min(1, y + 0.12);
    const row = [];
    const rub = Math.exp(-(((y - 0.876) / 0.103) ** 2));
    const surface = { ...strap, ink: strap.ink.map((v, j) => mix(v, polished.ink[j], rub)),
      gloss: mix(strap.gloss, polished.gloss, rub), own: mix(strap.own, polished.own, rub) };
    const point = (x, d, nx, up, metal) => {
      const bow = 0.005 * (1 - (x / w) ** 2);
      const edge = nx + 0.01 * up * x / (w * w);
      const burnish = 0.78 + 0.22 * hash(u + x) + 0.33 * rub;
      const open = light * (backing ? 0.35 : burnish);
      return f.vertex([x, y + ny * (d + bow), r + nz * (d + bow)], [edge, ny * up, nz * up],
        [x + d, u * length], backing ? M.coral : metal, open);
    };
    for (const [side, face] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
      for (let j = 0; j <= 3; j += 1) {
        const a = (side * face > 0 ? 3 - j : j) * Math.PI / 6;
        const nx = side * Math.cos(a);
        const up = face * Math.sin(a);
        const x = side * (w - bevel) + bevel * nx;
        const d = centre + face * (thick - bevel) + bevel * up;
        const metal = face === 1 && j > 0 && j < 3 ? wornEdge : surface;
        row.push(point(x, d, nx, up, metal));
      }
      if (side !== face) {
        for (let k = -1; k <= 1; k += 1) row.push(point(w * face * k / 2, centre + face * thick, 0, face, surface));
      }
    }
    rows.push(row);
  }
  const web = (lay, step) => {
    for (let i = step; i <= steps; i += step) {
      const [lo, hi] = [rows[i - step], rows[i]];
      for (let j = 0; j < lo.length; j += 1) {
        const k = (j + 1) % lo.length;
        lay(lo[j], hi[j], lo[k]);
        lay(lo[k], hi[j], hi[k]);
      }
    }
  };
  f.twice(() => web(f.tri, 1), (stray, lay) => web(lay, stray < 0.002 ? 2 : 4));
}

// Cable sockets, a little switch box and a lead looped back down each joint.
// The panel seams run at the same incline as the glass on either side.
function bracket(f, i) {
  f.at(0, 1.037, 0.89, [0.36, 0, 0], 1, () => {
    f.plate(rect(0.146, 0.143, 0.014), -0.036, 0.011, iron, { bevel: 0.005, edge: M.iron });
    f.block(0.102, 0.073, 0.105, M.iron, { r: 0.012, bevel: 0.007, edge: M.iron });
    for (let k = -2; k <= 2; k += 1) {
      f.at(0, 0.073, k * 0.018, null, 1, () => f.block(0.075, 0.008, 0.01, k % 2 ? M.iron : M.plate));
    }
    f.at(0, 0.056, 0, [0, 0, Math.PI / 2], 1, () => {
      f.cyl(0.021, 0.021, -0.067, 0.067, M.iron, 16, 0.003);
      for (const x of [-0.058, 0.058]) f.at(0, x, 0, null, 1, () => f.ring(0.021, 0.003, M.steel, 16, 5));
    });
    for (const side of [-1, 1]) {
      f.at(0.034 * side, 0.045, 0.049, [Math.PI / 2, 0, 0], 1, () => {
        f.cyl(0.016, 0.016, 0, 0.009, M.plate, 16, 0.002);
        f.nut(0, 0, 0.009, 0.009, M.steel, false);
      });
    }
    f.at(0, 0.047, 0.053, [Math.PI / 2, 0, 0], 1, () => {
      f.cyl(0.02, 0.02, 0, 0.01, M.steel, 20, 0.002);
      f.cyl(0.016, 0.015, 0.01, 0.014, M.black, 20);
      f.screw(0, 0, 0.014, 0.008, M.steel);
    });
  });
  const s = i % 2 ? -1 : 1;
  // A pair of lighter leads bends around the terminal block before joining the loom.
  for (const side of [-1, 1]) {
    const x = side * (0.052 + hash(i * 7 + side) * 0.011);
    f.pipe([[x, 1.094, 0.904], [x * 1.4, 1.108, 0.827], [x, 1.088, 0.755],
      [x * 0.25, 1.152 + 0.02 * hash(i), 0.667], [x * 0.4, 1.165, 0.58], [x, 1.181, 0.44]],
      0.006, black, { sides: 6, segs: 20 });
  }
  // The heap of leads over it all: thin black loops thrown across the box, no two alike.
  for (let j = 0; j < 6; j += 1) {
    const n = (k) => hash(i * 31 + j * 7.3 + k) - 0.5;
    const r = 0.8 + 0.022 * j;
    f.pipe([[-0.07 + 0.05 * n(1), 1.07, r + 0.05 * n(2)], [-0.085 + 0.03 * n(3), 1.115 + 0.03 * n(4), r + 0.06 * n(5)],
      [0.09 * n(6), 1.14 + 0.05 * n(7), r + 0.1 * n(8)], [0.085 + 0.03 * n(9), 1.108 + 0.04 * n(10), r + 0.08 * n(11)],
      [0.07 + 0.05 * n(12), 1.066, r + 0.08 * n(13)]], 0.0028 + 0.0013 * (j % 3), j % 3 ? black : flex, { sides: 5, segs: 16 });
  }
  f.pipe([[0, 1.068, 0.902], [-0.038, 1.088, 0.782], [0.023, 1.126, 0.694],
    [0.008, 1.148, 0.578], [0, 1.195, 0.486], [0, 1.181, 0.44]], 0.009, flex, { sides: 8, segs: 28 });
  f.pipe([[0.045 * s, 1.056, 0.889], [0.114 * s, 1.056, 0.952], [0.148 * s, 0.97, 1.06],
    [0.126 * s, 0.937, 1.079], [0.091 * s, 0.954, 1.051]], 0.0075, black, { sides: 7, segs: 24 });
  f.at(0.09 * s, 0.962, 1.03, [0.92, 0, 0], 1, () => {
    f.cyl(0.034, 0.031, -0.022, 0.016, M.iron, 22, 0.003);
    f.cyl(0.029, 0.028, 0.016, 0.02, M.steel, 22, 0.002);
    f.cyl(0.025, 0.025, 0.02, 0.026, i % 3 ? M.plate : M.ivory, 22, 0.002);
  });
  if (i % 3 !== 0) {
    // Two strands of slack loop out over the casing beside the dial.
    for (let j = 0; j < 2; j += 1) {
      const x = s * (0.158 + j * 0.019);
      f.pipe([[s * 0.044, 1.081, 0.89], [x, 1.033, 0.963], [x, 0.936, 1.054],
        [x, 0.813, 1.094], [x, 0.693, 1.074], [x * 0.94, 0.618, 1.009]],
        0.008 - j * 0.002, flex, { sides: 6, segs: 24 });
    }
  }
  // Flush fitting and the short black return loop on the outside of the bend.
  f.at(0, 0.507, 0.962, [2.36, 0, 0], 1, () => {
    f.cyl(0.033, 0.03, -0.01, 0.026, iron, 24, 0.003);
    f.nut(0, 0, 0.026, 0.017, M.steel);
  });
  f.pipe([[0, 0.502, 0.967], [0, 0.464, 1], [0.014, 0.39, 0.935], [0.017, 0.36, 0.785]],
    0.011, flex, { sides: 8, segs: 20 });
}

function straps(f, low, backing) {
  const line = new THREE.CatmullRomCurve3(LEG.map((p) => new THREE.Vector3(...p)));
  for (let i = 0; i < 6; i += 1) {
    const a = (i + 0.5) * SECTION;
    f.as((backing ? 'console-coral-' : 'console-strap-') + i, () => f.at(0, 0, 0, [0, a, 0], 1, () => {
      strip(f, line, low ? 32 : 40, backing);
      if (!backing) bracket(f, i);
    }));
  }
}

export function legs(f, low = false) {
  straps(f, low, true);
}

// The bolster by the seat: six quilted lobes of cream leather on a brass rail, each buttoned and strapped.
export function bolster(f) {
  const [from, step] = [1.72, 0.13];
  const r = 1.088;
  f.at(0, 0.86, 0, null, 1, () => f.ring(r - 0.004, 0.009, M.brass, 40, 8, from - 0.1, from + 5 * step + 0.1));
  for (let i = 0; i < 6; i += 1) {
    const a = from + i * step;
    f.at(...polar(a, r, 0.86), [0, a, 0], 1, () => {
      const w = 0.066;
      const [rows, cols] = [14, 18];
      const ids = [];
      for (let k = 0; k <= rows; k += 1) for (let j = 0; j <= cols; j += 1) {
        const [u, t] = [k / rows * 2 - 1, (j / cols) * TAU];
        const fat = (1 - Math.abs(u) ** 3.2) ** 0.55;
        const crease = 1 - 0.07 * Math.max(0, Math.cos(t * 6)) ** 6 - 0.16 * Math.exp(-((u * 3.4) ** 2) - ((Math.atan2(Math.sin(t), Math.cos(t)) * 1.6) ** 2)) + 0.012 * Math.sin(t * 11 + u * 9 + i * 2);
        const g = 0.052 * fat * crease;
        const p = [u * w, Math.sin(t) * g * 1.08, Math.cos(t) * g + 0.012];
        ids.push(f.vertex(p, [u ** 5 * 1.3, Math.sin(t), Math.cos(t)], [u * w, t * 0.05], M.leather, 0.6 + 0.4 * fat * (0.5 + 0.5 * Math.max(Math.sin(t), Math.cos(t)))));
      }
      for (let k = 0; k < rows; k += 1) for (let j = 0; j < cols; j += 1) { const q = k * (cols + 1) + j; f.tri(ids[q], ids[q + cols + 1], ids[q + 1]); f.tri(ids[q + 1], ids[q + cols + 1], ids[q + cols + 2]); }
      f.at(0, 0, 0.056, [Math.PI / 2, 0, 0], 1, () => f.ball(0.0075, M.leather, 12, { low: 0, tall: 0.6 }));
      // The strap between it and the next.
      f.at(w, 0, 0, [0, 0, Math.PI / 2], 1, () => { f.ring(0.036, 0.007, M.dark, 20, 6); f.at(0, 0, 0.044, [Math.PI / 2, 0, 0], 1, () => f.plate(rect(0.016, 0.02, 0.003), 0, 0.004, M.brass, { bevel: 0.001 })); });
    });
  }
}

///////////////
// The rotor's foot and its housing
///////////////

export function drum(f) {
  const bronze = look('#453C3A', 0.7, 0.78);
  const tarnished = look('#C4A27E', 0.78, 0.84);
  // The two steel rails of the moving scanner ride the waist at 1.21 m.
  f.turned([
    [0.437, 1.078, black, 0.35], [0.481, 1.092, iron], [0.481, 1.143, bronze, 0.6],
    [0.473, 1.154, bronze], [0.47, 1.157, iron, 0.55], [0.464, 1.166, tarnished],
    [0.452, 1.185, tarnished], [0.45, 1.189, bronze], [0.444, 1.193, bronze, 0.55],
    [0.443, 1.225, iron, 0.5], [0.436, 1.23, bronze], [0.422, 1.236, bronze],
    [0.405, 1.264, bronze, 0.85], [0.405, 1.267, iron, 0.65], [0.42, 1.272, tarnished],
    [0.422, 1.288, bronze], [0.412, 1.293, iron, 0.48], [0.36, 1.303, iron, 0.3],
  ], bronze, 80);
  for (let i = 0; i < 12; i += 1) {
    const a = i * SECTION / 2;
    f.at(...polar(a, 0.459, 1.175), [0, a, 0], 1, () =>
      f.at(0, 0, 0, [1.02, 0, 0], 1, () => {
        for (const x of [-0.009, 0.009]) f.screw(x, 0, 0, 0.004, M.plate);
      }));
  }
  // Plain steel discs on one side, just under the overhang.
  const steel = look('#C4CDD6', 0.31, 0.79);
  for (const a of [0.93, 1.185]) {
    f.at(...polar(a, 0.449, 1.227), [0, a, 0], 1, () => {
      f.at(0, 0, 0, [Math.PI / 2, 0, 0], 1, () => {
        f.turned([
          [0, -0.057], [0.024, -0.057], [0.024, -0.01], [0.03, -0.009],
          [0.03, 0.009], [0.028, 0.011, steel], [0.006, 0.011, steel],
          [0.004, 0.008, M.steel], [0, 0.008, black],
        ], iron, 32);
      });
    });
  }
}

export function saucers(f) {
  const porcelain = look('#74897D', 0.14, 0.66, 0, 0.3);
  const underside = look('#A29E90', 0.18, 0.6, 0, 0.3);
  const edge = look('#C6C4B4', 0.24, 0.7, 0, 0.3);
  // Two shallow convex lenses, thin at the edge.
  const lens = (r, y) => f.turned([
    [0.06, y - 0.05, underside, 0.28], [r * 0.67, y - 0.051, underside, 0.44],
    [r * 0.79, y - 0.038, underside, 0.57], [r * 0.92, y - 0.018, underside, 0.74],
    [r - 0.014, y - 0.0075, underside, 0.9], [r - 0.003, y - 0.0035, edge],
    [r, y - 0.0012, edge], [r, y + 0.0012, edge], [r - 0.003, y + 0.0035, edge], [r - 0.015, y + 0.0065, edge],
    [r * 0.91, y + 0.0145], [r * 0.77, y + 0.0275], [r * 0.61, y + 0.038],
    [0.06, y + 0.042],
  ], porcelain, 96, { soft: 0.86, girth: r, ...UNDERLEG });
  lens(0.532, 1.298);
  lens(0.423, 1.41);
  // Raised seats for the three light hoses which finish a little above the lens.
  for (const degrees of [44, 164, 284]) {
    f.at(...polar(degrees * Math.PI / 180, 0.352, 1.462), null, 1, () =>
      f.cyl(0.024, 0.019, -0.031, 0.001, iron, 20, 0.002));
  }
  f.turned([
    [0.336, 1.318, iron, 0.45], [0.363, 1.333, iron, 0.55], [0.358, 1.341, underside, 0.72],
    [0.344, 1.345, iron, 0.65], [0.347, 1.358, iron, 0.72], [0.358, 1.371, underside, 0.8],
  ], iron, 80);
  // The flared glass seats in a thin dark gasket.
  f.turned([[0.296, 1.433], [0.324, 1.439], [0.307, 1.451, underside], [0.302, 1.46], [0.285, 1.463]], iron, 80);
}

// Frosted diffuser. The glass lights it most strongly at the bore. Fine radial
// joints divide the outer edge without breaking the disc into individual bulbs.
function diffuser(f, y, sides) {
  const bands = [
    [0, '#7CFF89'], [0.244, '#87FF9A'], [0.27, '#89F3B7'], [0.285, '#5AB68C'], [0.3, '#8BFFB9'],
    [0.39, '#85FFC0'], [0.54, '#78F5C2'], [0.606, '#69C9A2'],
  ];
  const rows = bands.map(([r, tint], j) => Array.from({ length: sides + 1 }, (_, i) => {
    const a = TAU * i / sides;
    const power = (0.95 + 0.04 * hash(i + 4 * j)) * (i % 6 === 0 && j >= 4 ? 0.68 : 1);
    return f.vertex(polar(a, r, y), [0, -1, 0], [r, a], lit(tint, power));
  }));
  for (let j = 1; j < rows.length; j += 1) {
    const [a, b] = [rows[j - 1], rows[j]];
    for (let i = 0; i < sides; i += 1) {
      if (j > 1) f.tri(a[i], a[i + 1], b[i]);
      f.tri(a[i + 1], b[i + 1], b[i]);
    }
  }
}

export function housing(f, foot, crown, sides = 72) {
  const clay = look('#84776F', 0.24, 0.49);
  const lip = look('#A79A88', 0.31, 0.59);
  const seam = lit('#76EAAE', 0.51);
  const y = (h) => foot + h * (crown - foot);
  diffuser(f, foot, sides * 2);
  feeds(f, foot);
  // Three rounded castings. Each one projects just far enough to show the
  // luminous gasket on its underside, even from the foot of the column.
  const roll = (r, base) => [
    [r - 0.047, y(base), lip, 0.8], [r - 0.03, y(base + 0.009), clay, 0.86],
    [r - 0.012, y(base + 0.028)], [r - 0.003, y(base + 0.06)], [r, y(base + 0.106)],
    [r - 0.003, y(base + 0.168)], [r - 0.012, y(base + 0.211), clay, 0.82],
    [r - 0.026, y(base + 0.239), clay, 0.62], [r - 0.032, y(base + 0.25), clay, 0.39],
  ];
  const gasket = (r, base) => [
    [r - 0.005, y(base + 0.26), clay, 0.41], [r + 0.012, y(base + 0.262), seam],
    [r + 0.018, y(base + 0.27), seam],
  ];
  f.turned([
    [0.595, foot + 0.015, iron], [0.603, foot, lip],
    ...roll(0.665, 0), ...gasket(0.665, 0), ...roll(0.735, 0.27), ...gasket(0.735, 0.27), ...roll(0.805, 0.54),
    [0.816, y(0.811), clay, 0.53], [0.884, y(0.835), lip], [0.918, y(0.858)], [0.932, y(0.922)], [0.94, crown],
  ], clay, sides, { soft: 0.92, girth: 0.76 });
}

// Thin rubber feeds from the diffuser to the sockets around the glass. They
// stay inside the hanging hoses and well above the moving scanner.
function feeds(f, foot) {
  for (const [a, twist, slack] of [[-0.69, 0.47, 0.14], [-0.82, 0.14, 0.19], [1.32, -0.44, 0.1], [1.36, -0.26, 0.07], [3.07, 0.53, 0.16]]) {
    const path = [
      polar(a + twist, 0.475, foot), polar(a + twist, 0.49, foot - 0.24),
      polar(a + twist * 0.68, 0.485 + slack, 2.38), polar(a + twist * 0.3, 0.52 + slack, 1.84),
      polar(a, 0.488, 1.506), polar(a, 0.374, 1.426),
    ];
    f.pipe(path, 0.0075, flex, { sides: 7, segs: 32 });
    f.at(...path[0], null, 1, () => f.cyl(0.014, 0.019, -0.021, 0.002, M.iron, 14));
    f.at(...path.at(-1), [0, a, 0], 1, () => f.cyl(0.018, 0.012, -0.008, 0.016, iron, 14));
  }
}
