// The royal chamber aft of the cockpit: the deck plan supplies the crosswise oval, and
// frames 28–32 supply the curved light wells, recessed benches and silver wing-backed seat.
import { THREE, std, basic, canvasTex, glow } from '../../../storyboard/rig.js';
import { wear } from '../../../storyboard/shipkit.js';
import { TARGET_AREAS, TARGET_DOORWAYS, TARGET_FITTINGS } from './plan.js';
import { DOORWAYS as CORRIDOR_DOORS } from './corridor.js';
import { bin, quad, mesh, hitBox, roundHead, openWall, roundel, unit, fabric, hash, GLOWS } from './kit.js';

const TAU = 2 * Math.PI;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (p) => Math.max(0, Math.min(1, p));
const ease = (p) => p * p * (3 - 2 * p);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];

const FIT = TARGET_FITTINGS.throne;
const [TARGET_DOOR] = TARGET_DOORWAYS.throne;
const JOIN = TARGET_DOOR.at[2];
const SERVICE = CORRIDOR_DOORS.find(({ id }) => id === 'throne-astromech');
const [W, LONG] = FIT.half;
const MID = FIT.at[1];
const FACE = JOIN - 0.62;
const LEAF = JOIN - 0.10;
const [OPEN, HIGH] = TARGET_DOOR.span;
const ARCH = OPEN / 2;
const CROWN = FIT.crown;
const { disc: DISC, dais: DAIS, seat: SEAT } = FIT;
const SEAT_Z = SEAT.eye[2];
const UPPER = DAIS.r - 0.11;
const NOSING = 0.025;
const LOWER = 0.08;
const rect = (at, half, y = 0) => ({ kind: 'rect', at, half, y });
const circle = (at, r, y = 0) => ({ kind: 'circle', at, r, y });
const span = (x) => LONG * Math.sqrt(Math.max(0, 1 - (x / W) ** 2));
const foreAt = (x) => Math.min(FACE, MID + span(x));
const aftAt = (x) => MID - span(x);
const wallX = (z) => W * Math.sqrt(Math.max(0, 1 - ((z - MID) / LONG) ** 2));
const FACE_X = wallX(FACE);
const RIM = Array.from({ length: 96 }, (_, i) => {
  const a = i * TAU / 96;
  return [W * Math.cos(a), Math.min(FACE, MID + LONG * Math.sin(a))];
});

// The near plane clears the curved walls and the counter lips. The seat blocks leave a
// narrow pocket below the seated eye, enclosed by the back, cushion and both wings.
// Keep the cove and upholstered wall on the chamber side of the adjacent shaft.
function shaftRecess(x, z) {
  const { shaft: { at: [sx, sz], r } } = TARGET_FITTINGS.astromech;
  const inset = ease(clamp((r + 0.54 - Math.abs(z - sz)) / 0.47));
  return x + Math.max(0, sx + r + 0.78 - x) * 0.72 * inset;
}

function clearShaft(heap) {
  for (let i = 0; i < heap.position.length; i += 3) {
    const x = heap.position[i];
    const z = heap.position[i + 2];
    const next = shaftRecess(x, z);
    if (next === x) continue;
    heap.position[i] = next;
    const dx = (shaftRecess(x + 0.001, z) - next) / 0.001;
    const dz = (shaftRecess(x, z + 0.001) - next) / 0.001;
    const nx = heap.normal[i];
    const [ux, uy, uz] = unit([nx / dx, heap.normal[i + 1], heap.normal[i + 2] - nx * dz / dx]);
    heap.normal[i] = ux;
    heap.normal[i + 1] = uy;
    heap.normal[i + 2] = uz;
  }
}

const walk = TARGET_AREAS.throne[0].shapes[0].points.map(([x, z]) => [
  shaftRecess(x * (x < 0 ? 0.74 : 0.79), z),
  Math.min(FACE - 0.2, MID + (z - FIT.at[1]) * 0.76),
]);
const shape = { kind: 'poly', points: walk, y: 0, holes: [circle(DAIS.at, DAIS.r)] };
const neck = rect([0, JOIN - 0.4], [0.64, 0.59]);
const seatBlocks = [
  rect([0, SEAT_Z - 0.30], [1.02, 0.24]),
  rect([0, SEAT_Z + 0.33], [0.94, 0.25]),
  ...[-1, 1].map((s) => rect([s * 0.56, SEAT_Z], [0.46, 0.26])),
];
const SERVICE_INSIDE = -4.42;
const serviceFloor = SERVICE
  ? [rect([(SERVICE.at[0] + SERVICE_INSIDE) / 2, SERVICE.at[2]], [(SERVICE_INSIDE - SERVICE.at[0]) / 2 + 0.05, 0.51])]
  : [];

export const AREAS = [{
  ...TARGET_AREAS.throne[0],
  spawn: { at: TARGET_AREAS.throne[0].spawn.at, facing: 0 },
  shapes: [
    shape, neck, ...serviceFloor,
    { kind: 'ring', at: DAIS.at, r0: UPPER + NOSING, r1: DAIS.r, y: LOWER },
    {
      kind: 'ring', at: DAIS.at, r0: UPPER - NOSING, r1: UPPER + NOSING,
      floor: (x, z) => mix(DAIS.y, LOWER, clamp((Math.hypot(x, z - DAIS.at[1]) - UPPER + NOSING) / (2 * NOSING))),
    },
    circle(DAIS.at, UPPER - NOSING, DAIS.y),
  ],
  blocks: seatBlocks,
  anchors: {
    throne: { at: SEAT.stand, facing: Math.PI },
    holo: { at: TARGET_AREAS.throne[0].anchors.holo.at, facing: 0 },
  },
}];

export const DOORWAYS = [{ ...TARGET_DOOR, at: [0, 0, JOIN] }];

// Smooth sheets keep the broad curved surfaces readable under light from both sides.
function sheet(into, sample, nu, nv, side = 1) {
  const grid = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => {
    const [u, v] = [i / nu, j / nv];
    const du = sub(sample(clamp(u + 0.001), v), sample(clamp(u - 0.001), v));
    const dv = sub(sample(u, clamp(v + 0.001)), sample(u, clamp(v - 0.001)));
    return { at: sample(u, v), n: unit(cross(du, dv)).map((value) => side * value) };
  }));
  for (let i = 0; i < nu; i += 1) {
    for (let j = 0; j < nv; j += 1) {
      const corners = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]];
      const normals = corners.map(({ n }) => n);
      const uv = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([x, y]) => [x / nu, y / nv]);
      quad(into, corners.map(({ at }) => at), unit(normals[0].map((_, k) => normals.reduce((sum, n) => sum + n[k], 0))), uv, normals);
    }
  }
}

function face(into, points, normal) {
  const axis = Math.abs(normal[1]) > 0.5 ? 2 : 1;
  const outline = points.map((p) => new THREE.Vector2(p[0], p[axis]));
  for (const triangle of THREE.ShapeUtils.triangulateShape(outline, [])) {
    const [a, b, c] = triangle.map((i) => points[i]);
    const ordered = cross(sub(b, a), sub(c, a)).reduce((dot, value, i) => dot + value * normal[i], 0) >= 0 ? [a, b, c] : [a, c, b];
    for (const p of ordered) {
      into.position.push(...p);
      into.normal.push(...normal);
      into.uv.push(0, 0);
    }
  }
}

function ring(into, [x, z], y, inner, outer, steps = 64) {
  for (let i = 0; i < steps; i += 1) {
    const [a, b] = [i, i + 1].map((k) => k * TAU / steps);
    const at = (r, angle) => [x + r * Math.cos(angle), y, z + r * Math.sin(angle)];
    quad(into, [at(inner, a), at(outer, a), at(outer, b), at(inner, b)], [0, 1, 0]);
  }
}

function turned(into, [x, z], profile, segments = 64) {
  for (let i = 0; i < profile.length - 1; i += 1) {
    const [[r0, y0], [r1, y1]] = [profile[i], profile[i + 1]];
    sheet(into, (u, v) => {
      const a = u * TAU;
      const r = mix(r0, r1, v);
      return [x + r * Math.cos(a), mix(y0, y1, v), z + r * Math.sin(a)];
    }, segments, 1, -1);
  }
}

// A profile with each corner turned over `r` metres in `steps` pieces, so light rolls round it.
function eased(points, r = 0.014, steps = 2) {
  return points.flatMap((p, i) => {
    if (i === 0 || i === points.length - 1) return [p];
    const [back, on] = [points[i - 1], points[i + 1]].map((q) => {
      const way = sub(q, p);
      const long = Math.hypot(...way) || 1;
      return p.map((value, k) => value + way[k] * Math.min(r / long, 0.45));
    });
    return Array.from({ length: steps + 1 }, (_, k) => {
      const f = k / steps;
      return p.map((value, axis) => mix(mix(back[axis], value, f), mix(value, on[axis], f), f));
    });
  });
}

// A smooth sheet through a grid of points, rows[i][j].
function woven(into, rows, side) {
  const [nu, nv] = [rows.length - 1, rows[0].length - 1];
  sheet(into, (u, v) => {
    const [i, j] = [Math.min(nu - 1, Math.floor(u * nu + 1e-9)), Math.min(nv - 1, Math.floor(v * nv + 1e-9))];
    const [a, b] = [u * nu - i, v * nv - j];
    return rows[i][j].map((value, k) => mix(mix(value, rows[i + 1][j][k], a), mix(rows[i][j + 1][k], rows[i + 1][j + 1][k], a), b));
  }, nu, nv, side);
}

// A small lamp set in a moulded bezel: `at(a, b, lift)` gives the point `a` across, `b` up and
// `lift` out of the surface it stands on; `w` and `h` are half its width and height.
function lampIn(bezel, lens, at, w, h, rim, lift = 0.008) {
  const facing = unit(sub(at(0, 0, 0.01), at(0, 0, 0)));
  const outline = (inset) => {
    const [x, y] = [w - inset, h - inset];
    const r = Math.min(x, y) * 0.9;
    return Array.from({ length: 24 }, (_, k) => {
      const corner = Math.floor(k / 6);
      const a = (corner + (k % 6) / 5) * Math.PI / 2;
      const [sx, sy] = [corner === 0 || corner === 3 ? 1 : -1, corner < 2 ? 1 : -1];
      return [sx * (x - r) + r * Math.cos(a), sy * (y - r) + r * Math.sin(a)];
    });
  };
  const rings = [[0, 0], [rim * 0.15, lift * 0.7], [rim * 0.5, lift], [rim * 0.85, lift * 0.7], [rim, lift * 0.2]]
    .map(([inset, up]) => outline(inset).map(([a, b]) => at(a, b, up)));
  for (let r = 1; r < rings.length; r += 1) {
    for (let k = 0; k < 24; k += 1) {
      const n = (k + 1) % 24;
      quad(bezel, [rings[r - 1][k], rings[r - 1][n], rings[r][n], rings[r][k]], facing);
    }
  }
  const [middle, edge] = [at(0, 0, lift * 0.3), rings.at(-1)];
  for (let k = 0; k < 24; k += 2) quad(lens, [middle, edge[k], edge[k + 1], edge[(k + 2) % 24]], facing);
}

function deck(into) {
  // The deck runs on a little under the walls, and just under the lobby's own past the doors.
  face(into.slate, RIM.map(([x, z]) => [x * 1.012, -0.002, z + (z < MID ? -0.04 : 0)]), [0, 1, 0]);
  for (const [half, from, to, y] of [[ARCH + 0.12, FACE - 0.03, JOIN - 0.32, 0], [ARCH + 0.12, JOIN - 0.32, JOIN - 0.15, -0.003], [ARCH, JOIN - 0.15, JOIN + 0.16, -0.003]]) {
    quad(into.slate, [[-half, y, from], [half, y, from], [half, y, to], [-half, y, to]], [0, 1, 0]);
  }
  if (SERVICE) {
    const [x, , z] = SERVICE.at;
    quad(into.slate, [[x - 0.14, 0, z - 0.78], [-5.4, 0, z - 0.78], [-5.4, 0, z + 0.78], [x - 0.14, 0, z + 0.78]], [0, 1, 0]);
  }
  roundel(into.disc, [DISC.at[0], 0, DISC.at[1]], [0, 1, 0], DISC.r, 80);
  ring(into.inlay, DISC.at, 0.001, DISC.r + 0.035, DISC.r + 0.049);
  ring(into.inlay, DISC.at, 0.001, 1.43, 1.442);
  ring(into.seam, DISC.at, 0.001, 1.78, 1.795);
  for (let i = 0; i < 24; i += 1) {
    const a = i * TAU / 24;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const length = Math.min(Math.hypot(W * dx, LONG * dz) - 1.43, 2.7);
    const at = (r, d) => [dx * r - dz * d, 0.002, DISC.at[1] + dz * r + dx * d];
    quad(into.seam, [at(1.445, -0.004), at(1.445 + length, -0.004), at(1.445 + length, 0.004), at(1.445, 0.004)], [0, 1, 0]);
  }
  turned(into.dais, DAIS.at, eased([[DAIS.r, 0], [DAIS.r, 0.055], [DAIS.r - 0.035, LOWER], [UPPER + NOSING, LOWER], [UPPER - NOSING, DAIS.y], [UPPER - 0.09, DAIS.y]], 0.016), 96);
  turned(into.inlay, DAIS.at, [[DAIS.r + 0.001, 0.041], [DAIS.r + 0.001, 0.05]], 96);
  roundel(into.dais, [0, DAIS.y, DAIS.at[1]], [0, 1, 0], UPPER - 0.09, 96);
}

function roofAt(x, v, lift = 0) {
  const z = mix(foreAt(x), aftAt(x), v);
  const arch = (0.5 + 0.5 * Math.cos(Math.PI * x / W)) ** 0.65;
  const y = 1.77 + (CROWN - 1.77) * arch - 0.11 * (2 * v - 1) ** 2;
  // The low outer cove opens up over the service door, clear of its round head.
  const overDoor = SERVICE
    ? ease(clamp((-x - 4.38) / 1.05)) * ease(clamp((1.6 - Math.abs(z - SERVICE.at[2])) / 0.62))
    : 0;
  return [x, mix(y, Math.max(y, 2.67), overDoor) + lift, z];
}
const WELLS = FIT.skylights.map((z) => (FACE - z) / (FACE - (MID - LONG)));
const WELL_WIDTH = 0.048;
const WELL_X = 3.65;

function roof(into) {
  // Dark seams and sloped pale reveals surround actual cutouts in the roof skin.
  const edges = [0, ...WELLS.flatMap((v) => [v - WELL_WIDTH, v + WELL_WIDTH]), 1];
  const strips = (x0, x1, v0, v1, heap, height = 0, n = 56, rows = 3) => {
    sheet(heap, (u, t) => roofAt(mix(x0, x1, u), mix(v0, v1, t), height), n, rows, -1);
  };
  for (let i = 0; i < edges.length - 1; i += 1) {
    strips(-W + 0.002, -WELL_X, edges[i], edges[i + 1], into.cream, 0, 24);
    strips(WELL_X, W - 0.002, edges[i], edges[i + 1], into.cream, 0, 24);
  }
  for (let i = 0; i < edges.length - 1; i += 2) strips(-WELL_X, WELL_X, edges[i], edges[i + 1], into.cream);
  for (const v of WELLS) {
    const [a, b] = [v - WELL_WIDTH, v + WELL_WIDTH];
    const [c, d] = [a + 0.01, b - 0.01];
    for (const [lower, upper, side] of [[a, c, -1], [b, d, 1]]) {
      sheet(into.well, (u, t) => roofAt(mix(-WELL_X, WELL_X, u), mix(lower, upper, t), 0.091 * t), 56, 1, side);
    }
    for (const s of [-1, 1]) {
      sheet(into.well, (u, t) => roofAt(s * (WELL_X - t * 0.11), mix(mix(a, c, t), mix(b, d, t), u), t * 0.091), 3, 1, -s);
    }
    strips(-WELL_X + 0.11, WELL_X - 0.11, c, d, into.sky, 0.091);
    strips(-WELL_X, WELL_X, a - 0.003, a, into.seam, -0.004, 56, 1);
    strips(-WELL_X, WELL_X, b, b + 0.003, into.seam, -0.004, 56, 1);
  }
  const ribs = [0.023, ...WELLS.slice(1).map((v, i) => (v + WELLS[i]) / 2), 0.83, 0.975];
  for (const v of ribs) {
    sheet(into.rib, (u, t) => {
      // Closer steps toward the ends, where the rib bends down and dies into the cove.
      const x = (0.007 - W) * Math.cos(Math.PI * u);
      const width = mix(0.017, 0.042, Math.abs(x) / W);
      const dip = 0.10 * Math.sin(Math.PI * t) ** 0.75 * ease(clamp((W - Math.abs(x)) / 0.5));
      return roofAt(x, v + (2 * t - 1) * width, -dip);
    }, 64, 7, -1);
  }
}

const BENCH_ARC = 1.035;

function benchPoint(s, a, d, y) {
  return [s * (W - d) * Math.cos(a), y, MID + (LONG - d) * Math.sin(a)];
}

function benches(into) {
  for (const s of [-1, 1]) {
    const gap = SERVICE && s === -1
      ? [SERVICE.at[2] - 0.95, SERVICE.at[2] + 0.95].map((z) => Math.asin((z - MID) / (LONG - 0.77)))
      : null;
    const bays = gap ? [[gap[1], BENCH_ARC]] : [[-BENCH_ARC, BENCH_ARC]];
    const run = (heap, profile, round = 0.014) => {
      const line = round ? eased(profile, round) : profile;
      for (const [lo, hi] of bays) {
        const divisions = Math.ceil(36 * (hi - lo) / (2 * BENCH_ARC));
        for (let i = 0; i < line.length - 1; i += 1) {
          const [[d0, y0], [d1, y1]] = [line[i], line[i + 1]];
          sheet(heap, (u, v) => benchPoint(s, mix(lo, hi, u), mix(d0, d1, v), mix(y0, y1, v)), divisions, 1, s);
        }
      }
    };
    run(into.trim, [[0.76, 0.009], [0.75, 0.027], [0.64, 0.062]], 0.006);
    run(into.warm, [[0.75, 0.03], [0.68, 0.045]]);
    run(into.cream, [[0.64, 0.048], [0.58, 0.18], [0.52, 0.36], [0.58, 0.4], [0.02, 0.43]], 0.03);
    run(into.shadow, [[0.04, 0.40], [0.06, 0.99], [0.64, 1.0]]);
    // The seat's pad rolls over its front edge and tucks under; the back is four stuffed rolls.
    run(into.maroon, [[0.51, 0.384], [0.592, 0.392], [0.618, 0.425], [0.595, 0.462], [0.52, 0.474], [0.13, 0.462]], 0.022);
    for (let band = 0; band < 4; band += 1) {
      const y = 0.45 + band * 0.125;
      run(into.maroon, Array.from({ length: 7 }, (_, k) => {
        const a = Math.PI * k / 6;
        return [0.130 + 0.040 * Math.sin(a) ** 0.7, y + 0.063 - 0.063 * Math.cos(a)];
      }), 0);
    }
    run(into.rib, [[0.62, 0.957], [0.655, 0.962], [0.68, 1.0], [0.64, 1.05], [0.40, 1.12], [0.23, 1.21], [0.13, 1.37]], 0.022);
    run(into.reveal, [[0.13, 1.37], [0.09, 1.4], [0.14, 1.555], [0.2, 1.577]], 0.008);
    run(into.strip, [[0.102, 1.401], [0.153, 1.54]]);
    run(into.rib, [[0.17, 1.572], [0.205, 1.578], [0.19, 1.63], [0.055, 1.71], [0.02, 1.77]], 0.016);
    const brace = eased([[0.77, 0.018], [0.71, 0.07], [0.60, 0.19], [0.53, 0.39], [0.51, 0.58], [0.53, 0.78], [0.65, 0.973], [0.64, 1.057], [0.37, 1.15], [0.22, 1.28], [0.14, 1.399]], 0.05);
    const inlaid = eased([[0.765, 0.027], [0.71, 0.077], [0.60, 0.197], [0.53, 0.39], [0.51, 0.58], [0.53, 0.773], [0.64, 0.953]], 0.05);
    const supports = [-BENCH_ARC, -0.36, 0.36, BENCH_ARC].filter((a) => !gap || a > gap[1]);
    if (gap) supports.push(gap[1] + 0.024);
    // A brace's face turns back at both sides into its cheeks.
    const HALF = 0.023;
    const turn = (t) => 0.016 * (1 - Math.sqrt(1 - clamp((Math.abs(t) - 0.62) / 0.38) ** 2));
    const across = [-1, -0.965, -0.88, -0.76, -0.62, 0.62, 0.76, 0.88, 0.965, 1];
    for (const a of supports) {
      woven(into.rib, across.map((t) => brace.map(([d, y]) => benchPoint(s, a + HALF * t, d - turn(t), y))), s);
      woven(into.seam, [0.007, 0.012].map((da) => inlaid.map(([d, y]) => benchPoint(s, a + da, d + 0.003, y))), s);
      for (const way of [-1, 1]) {
        woven(into.cream, [0, 1].map((u) => brace.map(([d, y]) => benchPoint(s, a + way * HALF, mix(0.012, d - turn(1), u), y))), -s * way);
      }
    }
    for (const center of [-0.66, 0, 0.66].filter((a) => !gap || a > gap[1] + 0.06)) {
      const stretch = Math.hypot((W - 0.2) * Math.sin(center), (LONG - 0.2) * Math.cos(center));
      for (const step of [-1, 0, 1]) {
        const at = (x, up, lift) => {
          const y = 1.262 + 0.8 * up;
          const lean = 0.0145 + 0.012 * up / 0.14;
          return benchPoint(s, center + step * 0.13 / stretch + lean + x / stretch, 0.232 - (y - 1.21) * 0.625 + 0.8 * lift, y + 0.6 * lift);
        };
        lampIn(into.reveal, into.warm, at, 0.034, 0.074, 0.012, 0.010);
      }
    }
  }
}

// The foot of an arch stands in (or out) from its head, its jambs one easy curve between the two.
const JAMB = 8;
const jambAt = (half, tall, foot, y) => {
  const t = clamp(y / (tall - half));
  return mix(foot, half, t * (2 - t));
};
const archLine = (half, tall, foot = half) => {
  const jamb = Array.from({ length: JAMB }, (_, i) => {
    const y = (tall - half) * i / JAMB;
    return [jambAt(half, tall, foot, y), y];
  });
  return [...jamb, ...roundHead(half, tall, 56).slice(1, -1), ...jamb.map(([x, y]) => [-x, y]).reverse()];
};

// A moulding carried round an arch: `profile` is a list of [line, z], its corners eased.
function moulding(into, profile, round) {
  woven(into, profile[0][0].map((_, i) => eased(profile.map(([line, z]) => [...line[i], z]), round)), -1);
}

const OVAL_CENTER = 1.19;
const OVAL_HEIGHT = HIGH - OVAL_CENTER;
const OVAL_HALF = ARCH - 0.14;
const ovalX = (y) => OVAL_HALF * Math.sqrt(Math.max(0, 1 - ((y - OVAL_CENTER) / OVAL_HEIGHT) ** 2));

const LIP = FACE - 0.04;

function entry(into) {
  const wide = archLine(1.49, 3.18, 1.47);
  const opening = archLine(1.38, HIGH + 0.16, 1.26);
  const spring = archLine(1.16, HIGH + 0.01, 0.99);
  const throat = archLine(1.14, HIGH + 0.025, 0.96);
  const outside = Math.max(1.5, FACE_X);
  face(into.cream, [[outside, 0, FACE], ...wide.map(([x, y]) => [x, y, FACE]), [-outside, 0, FACE], [-outside, 3.45, FACE], [outside, 3.45, FACE]], [0, 0, -1]);
  const part = (t) => wide.map((p, i) => p.map((value, k) => mix(value, opening[i][k], t)));
  moulding(into.rib, [[wide, FACE], [part(0.12), FACE - 0.05], [part(0.8), FACE - 0.066], [opening, LIP]], 0.02);
  moulding(into.reveal, [[opening, LIP], [spring, JOIN - 0.20]]);
  moulding(into.trim, [[spring, JOIN - 0.20], [throat, JOIN - 0.185], [throat, JOIN - 0.143]], 0.01);
  // The casing continues behind the reveal to meet the lobby's roof and side walls.
  const clear = archLine(1.15, HIGH + 0.025, 1.08);
  const casing = [[1.5, 0], ...clear, [-1.5, 0], [-1.5, 3.19], [1.5, 3.19]];
  face(into.frame, casing.map(([x, y]) => [x, y, JOIN - 0.143]), [0, 0, -1]);
  for (let i = 0; i < clear.length - 1; i += 1) {
    const [p, q] = [clear[i], clear[i + 1]];
    const n = unit([-(p[0] + q[0]) / 2, OVAL_CENTER - (p[1] + q[1]) / 2, 0]);
    quad(into.frame, [[...p, JOIN - 0.15], [...q, JOIN - 0.15], [...q, JOIN], [...p, JOIN]], n);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const depth = 0.22 + i * 0.26;
      const y = 0.49 + i * 0.055;
      const [run, tall] = [JOIN - 0.20 - LIP, 0.61];
      const at = (a, b, lift) => {
        const [d, h] = [depth - 0.08 + a / run - 0.16 * b / tall, y + tall / 2 + b];
        const lip = jambAt(1.38, HIGH + 0.16, 1.26, h);
        const inner = jambAt(1.16, HIGH + 0.01, 0.99, h);
        const proud = 0.003 + lift;
        return [s * (mix(lip, inner, d) - proud), h, mix(LIP, JOIN - 0.20, d) - 0.6 * proud];
      };
      lampIn(into.trim, into.warm, at, 0.036, tall / 2, 0.016, 0.010);
    }
  }
}

function wallHeight(x, v) {
  return roofAt(x, v, 0.025)[1];
}

function walls(into) {
  const part = (s, start, end) => {
    sheet(into.cream, (u, v) => {
      const a = mix(start, end, u);
      const x = s * W * Math.cos(a);
      const z = MID + LONG * Math.sin(a);
      return [x, v * wallHeight(x, a > 0 ? 0 : 1), z];
    }, 56, 1, s);
  };
  // A rounded skirting where the open wall behind the throne meets the deck.
  const skirting = (s, start, end) => {
    const foot = eased([[0.034, 0.001], [0.017, 0.02], [0.014, 0.08], [0, 0.085]], 0.008);
    woven(into.trim, Array.from({ length: 25 }, (_, i) => foot.map(([d, y]) => benchPoint(s, mix(start, end, i / 24), d, y))), s);
  };
  skirting(1, -Math.PI / 2, -BENCH_ARC);
  const front = Math.asin((FACE - MID) / LONG);
  part(1, -Math.PI / 2, front);
  if (SERVICE) {
    const [x, , z] = SERVICE.at;
    const half = SERVICE.span[0] / 2;
    const [a, b] = [z - half, z + half].map((p) => Math.asin((p - MID) / LONG));
    part(-1, -Math.PI / 2, a);
    part(-1, b, front);
    skirting(-1, -Math.PI / 2, a);
    // A centimetre inside the bay's own frame, so the two never share a surface.
    openWall(into.cream, { at: [x + 0.11, 0, z], along: [0, 0, 1], facing: [1, 0, 0], half: half - 0.01, high: SERVICE.span[1] - 0.01, from: -half - 0.07, to: half + 0.17, top: 2.65, depth: 0.27 });
    for (const [angle, dz] of [[a, -half], [b, half]]) {
      const endX = -W * Math.cos(angle);
      const endZ = z + dz;
      quad(into.cream, [[endX, 0, endZ], [x + 0.11, 0, endZ], [x + 0.11, 2.65, endZ], [endX, wallHeight(endX, 1), endZ]], [0, 0, -Math.sign(dz)]);
    }
    // The jamb's other side, where the bench begins.
    const [endX, endZ] = [-wallX(z + half + 0.17), z + half + 0.17];
    quad(into.cream, [[endX, 0, endZ], [x + 0.11, 0, endZ], [x + 0.11, 2.65, endZ], [endX, 2.65, endZ]], [0, 0, 1]);
    quad(into.cream, [[x - 0.16, 2.65, z - half], [x - 0.16, 2.65, z + half], [-5.6, 2.65, z + half], [-5.6, 2.65, z - half]], [0, -1, 0]);
  } else {
    part(-1, -Math.PI / 2, front);
  }
  // Shallow nested curves fade out into the bench coves. The silver seat stands clear of them.
  for (const [half, cap, base, depth] of [[4.2, 2.94, 1.56, 0.075], [3.25, 2.54, 1.5, 0.075], [2.36, 2.20, 1.43, 0.055]]) {
    sheet(into.relief, (u, v) => {
      const x = mix(-half, half, u);
      const arch = Math.cos((x / half) * Math.PI / 2) ** 1.6;
      const edge = Math.sin(Math.PI * v) ** 0.8;
      // Each end narrows to nothing, as a blade does.
      const blade = Math.max(0.03, Math.sin(Math.PI / 2 * clamp((half - Math.abs(x)) / (0.3 * half))) ** 0.8);
      return [x, base + (cap - base) * arch + (v - 0.5) * 0.18 * blade, aftAt(x) + depth * mix(0.25, 1, arch) * edge * blade + 0.012];
    }, 56, 7, 1);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const x = s * (1.45 + i * 0.17);
      const y = 1.39 + i * 0.014;
      const at = (a, b, lift) => [x + a + 0.37 * b, y + b, aftAt(x + a + 0.37 * b) + 0.014 + lift];
      lampIn(into.reveal, into.warm, at, 0.037, 0.078, 0.016, 0.012);
    }
  }
}

function doorLeaf(zone, s, materials) {
  const group = new THREE.Group();
  group.name = `naboo-throne-leaf-${s}`;
  zone.add(group);
  const skin = bin();
  const trim = bin();
  const lights = bin();
  const point = (u, v, side) => {
    const y = v * (HIGH - 0.014) + 0.007;
    return [s * mix(0.009, ovalX(y) + 0.038, u), y, LEAF + side * 0.026 + 0.057 * u * u];
  };
  for (const side of [-1, 1]) {
    sheet(skin, (u, v) => point(u, v, side), 6, 32, s * side);
    sheet(trim, (u, v) => point(0.89 + u * 0.104, v, side * 1.11), 1, 32, s * side);
    sheet(trim, (u, v) => point(u * 0.045, v, side * 1.12), 1, 32, s * side);
    sheet(trim, (u, v) => point(mix(0.21, 0.67, u), 0.53 + 0.007 * (s * u + v), side * 1.13), 8, 1, s * side);
    sheet(lights, (u, v) => {
      const y = mix(0.34, 0.7, v);
      return point(mix(0.36, 0.37 + 0.22 * Math.sin(Math.PI * v) ** 0.8, u), y, side * 1.17);
    }, 3, 24, s * side);
  }
  sheet(trim, (u, v) => point(0, v, 2 * u - 1), 1, 32, -s);
  mesh(group, skin, materials.leaf, `naboo-throne-leaf-face-${s}`);
  mesh(group, trim, materials.frame, `naboo-throne-leaf-trim-${s}`);
  mesh(group, lights, materials.sky, `naboo-throne-leaf-pane-${s}`);
  group.position.x = s * (OVAL_HALF + 0.15);
  group.visible = false;
  return group;
}

// The back bows around the cushion. The individually cast wings reach forward, then flare
// outward to the dais. Their recessed arm surfaces catch the light at a different angle.
const AXIS = [
  [0.0, 0.34, -0.23],
  [0.27, 0.41, -0.23],
  [0.65, 0.41, -0.24],
  [1.02, 0.37, -0.29],
  [1.29, 0.29, -0.35],
  [1.45, 0.23, -0.38],
  [1.49, 0.205, -0.39],
  [1.52, 0.118, -0.39],
];
const backCurve = new THREE.CatmullRomCurve3(AXIS.map((p) => new THREE.Vector3(...p)));

function seatPoint(u, v, shift = 0) {
  const { x: y, y: half, z } = backCurve.getPoint(v);
  return [u * half, DAIS.y + y, SEAT_Z + z + 0.09 * u * u + shift];
}

function seat(into) {
  for (const [shift, side] of [[-0.038, -1], [0.023, 1]]) {
    sheet(into.silver, (u, v) => seatPoint(2 * u - 1, v, shift), 16, 32, side);
  }
  for (const s of [-1, 1]) {
    sheet(into.silver, (u, v) => {
      const a = Math.PI * u;
      const [x, y, z] = seatPoint(s, v, mix(-0.038, 0.023, (1 - Math.cos(a)) / 2));
      return [x + s * 0.024 * Math.sin(a), y, z];
    }, 6, 32, -s);
  }
  const rear = 0.17;
  const cover = (u, v) => seatPoint((2 * u - 1) * 0.83, v, 0.042 + 0.044 * Math.sin(Math.PI * u));
  for (const [lo, hi] of [[0.29, 0.42], [0.425, 0.545], [0.55, 0.67], [0.675, 0.78], [0.785, 0.875]]) {
    sheet(into.maroon, (u, t) => cover(u, mix(lo, hi, t)).map((value, i) => (
      i === 2 ? value + 0.036 * Math.sin(Math.PI * u) ** 0.5 * Math.sin(Math.PI * t) ** 0.6 : value
    )), 16, 10);
  }
  // The leather rests on a satin heel that curves down between the wings.
  // Its sides are round and its front rolls over and under, all inside the wings.
  const cushion = [[0.27, 0, -rear], [0.34, 0.012, -0.10], [0.345, 0.016, 0.22], [0.33, 0.006, 0.37], [0.305, -0.022, 0.44], [0.285, -0.062, 0.45], [0.28, -0.095, 0.41]];
  const padCurve = new THREE.CatmullRomCurve3(cushion.map((p) => new THREE.Vector3(...p)));
  sheet(into.maroon, (u, v) => {
    const { x: half, y, z } = padCurve.getPoint(v);
    const a = Math.PI * u;
    const swell = 0.062 * Math.sin(a) ** 0.55 - 0.026;
    const front = ease(clamp((z - 0.30) / 0.15));
    return [-half * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7, DAIS.y + 0.454 + y + swell * (1 - 0.7 * front), SEAT_Z + z + 0.3 * swell * front];
  }, 22, 26, -1);
  sheet(into.shadow, (u, v) => {
    const a = mix(-Math.PI / 2, Math.PI / 2, u);
    const half = mix(0.64, 0.36, ease(v));
    const z = mix(0.39, 0.24, Math.sin(v * Math.PI) ** 0.82);
    return [half * Math.sin(a), DAIS.y + mix(0.014, 0.453, v), SEAT_Z + z - 0.15 * Math.sin(a) ** 2];
  }, 24, 8);
  sheet(into.edge, (u, v) => {
    const a = mix(-Math.PI / 2, Math.PI / 2, u);
    return [0.72 * Math.sin(a), DAIS.y + mix(0.008, 0.034, v), SEAT_Z + 0.409 - 0.21 * Math.sin(a) ** 2];
  }, 22, 1);
  for (const s of [-1, 1]) {
    const outer = new THREE.CatmullRomCurve3([
      [0.99, 0.022, 0.49], [0.89, 0.31, 0.48], [0.73, 0.62, 0.36], [0.61, 0.91, 0.13],
      [0.55, 1.18, -0.09], [0.33, 1.38, -0.24], [0.11, 1.49, -0.37],
    ].map((p) => new THREE.Vector3(...p)));
    const inner = new THREE.CatmullRomCurve3([
      [0.40, 0.016, 0.35], [0.38, 0.28, 0.34], [0.31, 0.54, 0.27], [0.28, 0.75, -0.02],
      [0.26, 1.03, -0.16], [0.18, 1.33, -0.26], [0.008, 1.498, -0.37],
    ].map((p) => new THREE.Vector3(...p)));
    const wing = (u, v, back = 0) => {
      const a = inner.getPoint(v);
      const b = outer.getPoint(v);
      const bend = Math.sin(Math.PI * u) * (0.118 - 0.07 * v);
      return [s * mix(a.x, b.x, u), DAIS.y + mix(a.y, b.y, u) + bend * 0.52, SEAT_Z + mix(a.z, b.z, u) + bend - back];
    };
    sheet(into.silver, (u, v) => wing(u, v), 12, 32, s);
    sheet(into.silver, (u, v) => wing(u, v, 0.11 - v * 0.07), 6, 32, -s);
    for (const edge of [0, 1]) {
      const out = edge ? s : -s;
      sheet(into.silver, (u, v) => {
        const thick = 0.11 - v * 0.07;
        const [x, y, z] = wing(edge, v, thick * (1 - Math.cos(Math.PI * u)) / 2);
        return [x + out * 0.3 * thick * Math.sin(Math.PI * u) * ease(clamp((v - 0.15) / 0.3)), y, z];
      }, 6, 32, out);
    }
    sheet(into.shadow, (u, v) => wing(u, 0, v * 0.11), 12, 3, s);
    // The arm's satin pad: round corners, and an edge that rolls down into the wing.
    sheet(into.brush, (u, v) => {
      const [p, q] = [Math.sin((u - 0.5) * Math.PI), Math.sin((v - 0.5) * Math.PI)];
      const [a, b] = [0.5 + 0.5 * p * Math.sqrt(1 - 0.36 * q * q), 0.5 + 0.5 * q * Math.sqrt(1 - 0.36 * p * p)];
      const rise = Math.min(1, 5 * (1 - Math.max(Math.abs(p), Math.abs(q))));
      return wing(mix(0.24, 0.90, a), mix(0.325, 0.595 - a * 0.11, b), 0.004 - 0.017 * Math.sqrt(rise * (2 - rise)));
    }, 16, 16, s);
  }
}

const HOLO = [
  [0, 0.33, 0.202], [0.07, 0.36, 0.212], [0.35, 0.32, 0.193],
  [0.62, 0.275, 0.173], [0.83, 0.25, 0.145], [0.99, 0.318, 0.20],
  [1.14, 0.36, 0.234], [1.29, 0.35, 0.199], [1.42, 0.302, 0.16],
  [1.51, 0.21, 0.136], [1.56, 0.105, 0.093], [1.608, 0.077, 0.073],
  [1.65, 0.096, 0.09], [1.71, 0.118, 0.111], [1.81, 0.119, 0.106],
  [1.87, 0.085, 0.075], [1.91, 0.006, 0.006],
];

function signalMesh() {
  const shell = bin();
  const body = new THREE.CatmullRomCurve3(HOLO.map(([y, x, z]) => new THREE.Vector3(y, x, z)));
  sheet(shell, (u, v) => {
    const a = u * TAU;
    const { x: height, y: width, z: depth } = body.getPoint(v);
    const drape = (0.019 * Math.cos(7 * a + 2 * height) + 0.011 * Math.sin(4 * a - 0.8 * height)) * clamp(1.52 - height);
    const shoulder = Math.sin(Math.PI * clamp((height - 0.86) / 0.75));
    const x = Math.cos(a) * (width + drape);
    const z = Math.sin(a) * (depth + drape) + 0.031 * shoulder * Math.cos(2 * a);
    return [x + 0.032 * Math.sin(height * 2.3), height, z + 0.065 * ease(clamp((height - 1.55) / 0.32))];
  }, 30, 36, -1);
  return shell;
}

function projection(zone) {
  const set = new THREE.Group();
  set.name = 'naboo-throne-projection';
  set.position.set(DISC.at[0], 0, DISC.at[1]);
  zone.add(set);
  const ringHeap = bin();
  ring(ringHeap, [0, 0], 0.004, DISC.r - 0.01, DISC.r + 0.019);
  const rim = mesh(set, ringHeap, basic('#9ABFFF', { opacity: 0, additive: true, depthWrite: false }), 'naboo-throne-rim');
  const halo = glow(set, '#7DBDFF', 1.9, 0, 0.13, 0, 0);
  const light = new THREE.PointLight('#A8CBFF', 0, 5, 1.55);
  light.position.y = 1.12;
  set.add(light);
  const figure = new THREE.Group();
  figure.rotation.y = Math.PI * 0.84;
  figure.visible = false;
  set.add(figure);
  const uniforms = { power: { value: 0 }, time: { value: 0 } };
  const lightField = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms,
    vertexShader: `
      varying vec3 point;
      varying vec3 n;
      varying vec3 sight;
      void main() {
        point = position;
        n = normalize(normalMatrix * normal);
        vec4 view = modelViewMatrix * vec4(position, 1.);
        sight = -view.xyz;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: `
      uniform float power;
      uniform float time;
      varying vec3 point;
      varying vec3 n;
      varying vec3 sight;
      void main() {
        vec3 normal = normalize(n);
        float rim = pow(1. - max(0., dot(normal, normalize(sight))), 2.2);
        float phase = point.y * 72. - 5. * time;
        float scan = sin(6.283185 * phase) * max(0., 1. - fwidth(phase) * 1.65);
        float drift = .5 + .5 * sin(point.y * 39. - time * 4.);
        float lift = smoothstep(.0, .21, point.y);
        float shape = .5 + .5 * dot(normal, normalize(vec3(-.43, .57, .66)));
        vec3 ink = mix(vec3(.070, .14, .30), vec3(.42, .57, .86), shape);
        ink = mix(ink, vec3(.80, .91, 1.), rim);
        ink *= .86 + .12 * scan + .09 * drift;
        float alpha = (.31 + .45 * rim + .085 * scan + .055 * drift) * mix(.69, 1., lift);
        gl_FragColor = vec4(ink, alpha * power);
        #include <colorspace_fragment>
      }
    `,
  });
  const signal = mesh(figure, signalMesh(), lightField, 'naboo-throne-hologram');
  signal.renderOrder = 3;
  const depth = new THREE.Mesh(signal.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }));
  depth.name = 'naboo-throne-hologram-depth';
  depth.renderOrder = 2;
  figure.add(depth);
  // Every part of the transmission is drawn once, at nothing, until the room is first drawn to the
  // screen: naboo.js has the renderer make the shaders of only what is in view, so a transmission
  // first shown when the projector is worked would stop the room while its shaders were made.
  const warm = new Set([rim, halo, signal, depth]);
  for (const part of warm) {
    part.onAfterRender = (renderer) => {
      if (!renderer?.getRenderTarget()) warm.delete(part);
    };
  }
  return { rim, halo, light, figure, signal, uniforms, warm };
}

// What each finish is made of close to: a photographed set laid over the colour it has. A royal
// yacht's: hardly any grime. `fill` is how much of the room's own soft light each takes back.
const WORN = { ship: 'naboo', room: 'room', ahead: 0, dirt: '#5A5450', scale: 1.4, grime: 0.03, chips: 0, relief: 0, spread: 0.04, mirror: 0.25 };
const ENAMEL = { set: 'plastic', setScale: 0.6, setStrength: [0.5, 1.6, 1], fill: 1.4 };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [1.2, 1.6, 1.2], mirror: 0.45 };
const POLISHED = { set: 'marble', setScale: 2.4, setStrength: [0.17, 0.2, 0.2], mirror: 0.45 };
const GRAINS = {
  slate: POLISHED,
  dais: { ...POLISHED, setScale: 1.6 },
  disc: { ...ENAMEL, mirror: 0.35, fill: 0.8 },
  inlay: BRUSHED,
  seam: BRUSHED,
  cream: ENAMEL,
  rib: ENAMEL,
  relief: ENAMEL,
  well: { ...ENAMEL, fill: 2.6, tint: '#D5E4FF' },
  reveal: ENAMEL,
  frame: BRUSHED,
  trim: BRUSHED,
  leaf: { ...BRUSHED, setStrength: [0.7, 1.4, 1] },
  shadow: { set: 'leather', setScale: 0.5, setStrength: [0.8, 4, 2], mirror: 0.1 },
  silver: { set: 'metal', setScale: 0.4, setStrength: [0.5, 0.6, 0.8], mirror: 0 },   // it keeps the light it mirrors
  edge: BRUSHED,
  brush: { ...BRUSHED, setScale: 0.3 },
};

let finish;
function materials() {
  if (finish) return finish;
  const fab = fabric();
  const reflection = canvasTex(256, 128, (pen, w, h) => {
    const grade = pen.createLinearGradient(0, 0, 0, h);
    for (const [stop, shade] of [[0, '#D9E8F5'], [0.32, '#9DA6B7'], [0.52, '#EEE5D2'], [0.62, '#B2A393'], [0.76, '#596173'], [1, '#555661']]) grade.addColorStop(stop, shade);
    pen.fillStyle = grade;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#F6F8FF';
    for (const x of [35, 89, 143, 197]) pen.fillRect(x, 19, 25, 10);
    pen.fillStyle = '#FFF1D7';
    pen.fillRect(0, 53, w, 3);
  });
  reflection.mapping = THREE.EquirectangularReflectionMapping;
  const silver = std('#CED4DD', { rough: 0.24, metal: 0.9, flat: false });
  silver.envMap = reflection;
  silver.envMapIntensity = 0.85;
  const skyFace = canvasTex(128, 48, (pen, w, h) => {
    const fall = pen.createLinearGradient(0, 0, 0, h);
    for (const [at, color] of [[0, '#A1BEDA'], [0.21, '#C9DEEF'], [0.48, '#F2F8FF'], [0.72, '#E3F4FF'], [1, '#A9C4DF']]) fall.addColorStop(at, color);
    pen.fillStyle = fall;
    pen.fillRect(0, 0, w, h);
  });
  const sky = basic('#E4F4FF');
  sky.map = skyFace;
  // The long lamps over the benches: brightest along the middle of the tube.
  const strip = basic('#FFFFFF');
  strip.map = canvasTex(16, 64, (pen, w, h) => {
    const fall = pen.createLinearGradient(0, 0, 0, h);
    for (const [at, color] of [[0, '#E2BE92'], [0.18, '#FFE6C0'], [0.5, '#FFF8EA'], [0.82, '#FFE6C0'], [1, '#E2BE92']]) fall.addColorStop(at, color);
    pen.fillStyle = fall;
    pen.fillRect(0, 0, w, h);
  });
  finish = {
    slate: std('#66636B', { rough: 0.34, metal: 0.21, flat: false }),
    dais: std('#77747A', { rough: 0.51, metal: 0.18, flat: false }),
    disc: std('#E0DBDC', { rough: 0.43, metal: 0.10, flat: false }),
    inlay: std('#B0A898', { rough: 0.42, metal: 0.21, flat: false }),
    seam: std('#8E8790', { rough: 0.58, metal: 0.12, flat: false }),
    cream: std('#D7CDBF', { rough: 0.66, metal: 0.02, flat: false }),
    rib: std('#DED3C1', { rough: 0.62, metal: 0.03, flat: false }),
    relief: std('#D0C3B1', { rough: 0.56, metal: 0.02, flat: false }),
    well: std('#CECBC5', { rough: 0.65, metal: 0.03, flat: false }),
    reveal: std('#B9AC9E', { rough: 0.48, metal: 0.07, flat: false }),
    frame: std('#606570', { rough: 0.43, metal: 0.39, flat: false }),
    trim: std('#96949A', { rough: 0.43, metal: 0.36, flat: false }),
    leaf: std('#A4A4AA', { rough: 0.4, metal: 0.23, flat: false }),
    shadow: std('#4B3E45', { rough: 0.71, flat: false }),
    silver,
    edge: std('#A0A8B2', { rough: 0.35, metal: 0.45, flat: false }),
    brush: std('#B9C0CB', { rough: 0.42, metal: 0.47, flat: false }),
    maroon: fab.maroon,
    warm: fab.lampStrip,
    strip,
    sky,
  };
  for (const [name, grain] of Object.entries(GRAINS)) wear(finish[name], { ...WORN, ...grain });
  return finish;
}

export function build({ zones }) {
  const zone = zones.throne;
  const mats = materials();
  const into = Object.fromEntries(Object.keys(mats).map((name) => [name, bin()]));
  deck(into);
  walls(into);
  roof(into);
  benches(into);
  entry(into);
  for (const [name, heap] of Object.entries(into)) {
    if (name !== 'slate') clearShaft(heap);
    mesh(zone, heap, mats[name], `naboo-throne-room-${name}`);
  }
  const throne = Object.fromEntries(['silver', 'edge', 'brush', 'maroon', 'shadow'].map((name) => [name, bin()]));
  seat(throne);
  for (const [name, heap] of Object.entries(throne)) mesh(zone, heap, mats[name], `naboo-throne-seat-${name}`);
  for (const s of [-1, 1]) {
    const light = new THREE.PointLight(s === 1 ? GLOWS.strip : '#D7E6FF', s === 1 ? 5.05 : 5.92, 15, 1.4);
    light.position.set(s * 2.1, 2.64, MID + 0.32);
    zone.add(light);
  }
  const leaves = [-1, 1].map((s) => doorLeaf(zone, s, mats));
  const holo = projection(zone);
  hitBox(zone, 'naboo-throne-doors', OPEN, HIGH, 0.34, 0, HIGH / 2, LEAF);
  hitBox(zone, 'naboo-throne-disc', 2 * DISC.r, 0.055, 2 * DISC.r, 0, 0.032, DISC.at[1]);
  hitBox(zone, 'naboo-throne-seat', 1.71, 1.50, 0.87, 0, DAIS.y + 0.75, SEAT_Z + 0.06);
  return {
    leaves, holo, last: null,
    doors: { open: 1, shut: false, rush: false, clicks: 0, dist: Infinity, from: 0 },
    show: { level: 0, want: false, clicks: 0 },
  };
}

export const controls = [
  {
    id: 'throne-doors', part: 'naboo-throne-doors', kind: 'door', label: 'Throne room doors', seconds: 0.9,
    tip: (own) => (own?.doors.shut ? 'Throne room doors: open' : 'Throne room doors: close'),
    move: (_, own, state) => {
      const doors = own?.doors;
      if (!doors || doors.clicks === state.count) return;
      doors.clicks = state.count;
      if (!doors.shut && doors.dist < 0.7) return;
      doors.shut = !doors.shut;
      doors.rush = false;
      doors.from = doors.dist;
    },
  },
  {
    id: 'throne-holo', part: 'naboo-throne-disc', kind: 'switch', label: 'Holoprojector', seconds: 2,
    tip: (own) => (own?.show.want ? 'Holoprojector: end it' : 'Holoprojector: play the transmission'),
    move: (_, own, state) => {
      const show = own?.show;
      if (!show || show.clicks === state.count) return;
      show.clicks = state.count;
      show.want = !show.want;
    },
  },
  {
    id: 'throne-seat', part: 'naboo-throne-seat', kind: 'seat', act: 'sit', label: "The Queen's throne: sit",
    seat: SEAT,
  },
];

function moveDoors(own, dt, feet) {
  const door = own.doors;
  door.dist = feet && Math.abs(feet.y ?? 0) < 1 ? Math.hypot(feet.x, feet.z - JOIN) : Infinity;
  if (door.shut) {
    door.from = Math.max(door.from, Math.min(door.dist, 20));
    if (door.dist < Math.min(2.2, door.from - 0.3)) {
      door.shut = false;
      door.rush = true;
    }
  }
  const step = dt / (door.rush ? 0.5 : 0.9);
  door.open = clamp(door.open + (door.shut ? -step : step));
  if (door.open === 1) door.rush = false;
  for (const [i, leaf] of own.leaves.entries()) {
    leaf.position.x = (2 * i - 1) * (OVAL_HALF + 0.15) * ease(door.open);
    leaf.visible = door.open < 1;
  }
}

function transmit(own, t, dt, drive) {
  const { show, holo } = own;
  show.level = clamp(show.level + (show.want ? dt / 2 : -dt / 2));
  const level = ease(show.level);
  const tick = Math.floor(t * 14);
  const broken = hash(tick * 3.7 + 11) < 0.045 + 0.23 * (1 - level) + 0.2 * (drive.shake ?? 0);
  const power = broken ? 0.45 + 0.25 * hash(tick + 5) : 0.91 + 0.09 * hash(tick + 1);
  const shown = level > 0.001;
  const warming = holo.warm.size > 0;
  holo.figure.visible = shown || warming;
  holo.figure.scale.y = Math.max(0.001, level);
  holo.figure.position.x = broken ? (hash(tick + 9) - 0.5) * 0.033 : 0;
  holo.figure.rotation.y = Math.PI * 0.84 + 0.04 * Math.sin(t * 0.47);
  holo.uniforms.power.value = power * Math.min(1, level * 1.7);
  holo.uniforms.time.value = t;
  holo.halo.visible = shown || warming;
  holo.halo.material.opacity = 0.23 * level * power;
  holo.light.intensity = 3.3 * level * power;
  holo.rim.material.opacity = drive.cloister ? 0.23 + 0.12 * Math.sin(t * 5.2) : 0.36 * level;
  holo.rim.visible = holo.rim.material.opacity > 0.005 || warming;
}

export function idle(t, own, drive = {}) {
  if (!own) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  moveDoors(own, dt, drive.feet);
  transmit(own, t, dt, drive);
}
