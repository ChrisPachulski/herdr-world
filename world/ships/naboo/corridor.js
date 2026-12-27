// Naboo's aft lobby, ribbed passage to storage, and empty astromech service bay.
// The decorated openings follow the upper-deck plan and frames 19, 29, 34, 36 and 39–43.
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { wear } from '../../../storyboard/shipkit.js';
import { TARGET_AREAS, TARGET_DOORWAYS, TARGET_FITTINGS, TARGET_LIFTS } from './plan.js';
import { bin, quad, block, cube, rod, mesh, hitBox, unit, fabric, roundHead, openWall, roundel, blink } from './kit.js';

const TAU = Math.PI * 2;
const UP = [0, 1, 0];
const DOWN = [0, -1, 0];
const EAST = [1, 0, 0];
const NORTH = [0, 0, 1];
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
const lerp = (a, b, k) => a + (b - a) * k;
const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const along = (a, d, k) => a.map((v, i) => v + d[i] * k);
const reverse = (v) => v.map((x) => -x);
const rect = (at, half) => ({ kind: 'rect', at, half, y: 0 });
const path = (points, half) => ({ kind: 'path', points, half, y: 0 });
const poly = (points) => ({ kind: 'poly', points, y: 0 });
const flat = ([x, , z]) => [x, z];
const deck = ([x, z], y = 0) => [x, y, z];
const planned = Object.fromEntries(TARGET_AREAS.corridor.map((area) => [area.id, area]));
const doors = Object.fromEntries([...TARGET_DOORWAYS.corridor, ...TARGET_DOORWAYS.throne].map((door) => [door.id, door]));

const holdArch = doors['hold-corridor'];
const storageDoor = doors['corridor-storage'];
const lobbyFront = doors['cockpit-passage'];
const lobbyBack = doors['throne-doors'].at[2];
const lobbyFore = lobbyFront.at[2];
const lobbyWidth = 1.43;
const serviceEntry = doors['throne-astromech'];
const shaftEntry = doors['astromech-lift'];
const { shaft, cradles } = TARGET_FITTINGS.astromech;

const [mouthX, , mouthZ] = holdArch.at;
const [doorX, , doorZ] = storageDoor.at;
const throatZ = doorZ - 0.03;
const bendRadius = mouthZ - throatZ;
const straight = mouthX - 0.08 - (doorX + bendRadius);
const run = straight + bendRadius * Math.PI / 2;
const bodyHalf = 1.08;
const startHalf = holdArch.span[0] / 2;
const endHalf = storageDoor.span[0] / 2;
const roomHalf = planned.storage.shapes[0].half[0];
const roomDepth = 2 * planned.storage.shapes[0].half[1];
const roomX = planned.storage.shapes[0].at[0];
const storRoof = 2.8;
const storBack = doorZ - roomDepth;
const storWest = roomX - roomHalf;
const storEast = roomX + roomHalf;
const rackX = roomX + 0.63;
const cargo = (x, depth) => [roomX + x, doorZ - depth];
const hyperdrive = planned.storage.shapes[0].at[0] + 0.45;

function curveFrame(k) {
  const distance = k * run;
  if (distance <= straight) {
    return { at: [mouthX - 0.08 - distance, 0, mouthZ], forward: [-1, 0, 0], side: NORTH };
  }
  // A circular turn with enough radius to keep the inner wall from crossing itself.
  const angle = (distance - straight) / bendRadius;
  const c = Math.cos(angle), s = Math.sin(angle);
  return {
    at: [doorX + bendRadius * (1 - s), 0, throatZ + bendRadius * c],
    forward: [-c, 0, -s],
    side: [-s, 0, c],
  };
}

function tubeHalf(k) {
  return bodyHalf + (startHalf - bodyHalf) * ease(1 - k * 5) + (endHalf - bodyHalf) * ease(1 - (1 - k) * 5);
}

const WALK_RINGS = Array.from({ length: 10 }, (_, i) => {
  const k = i / 9;
  const frame = curveFrame(k);
  const half = tubeHalf(k) - 0.32;
  return [-1, 1].map((s) => flat(along(frame.at, frame.side, s * half)));
});
const floorBoundary = (rings) => [...rings.map((ring) => ring[0]), ...rings.map((ring) => ring[1]).reverse()];
const entranceFloor = rect([doorX - 0.24, doorZ - 0.1], [0.52, 0.24]);
const storageFloor = {
  ...rect([roomX, (doorZ + storBack) / 2], [roomHalf - 0.28, roomDepth / 2 - 0.3]),
  holes: [rect([hyperdrive + 0.77, doorZ - 1.103], [1.02, 0.93])],
};
const servicePath = path([[-7.21, -10.6], [-7.28, -9.63], [-7.23, -8.83]], 0.45);
const serviceLeft = rect([-6.67, -10.6], [0.72, 0.46]);
const serviceLink = rect([-7.04, -8.83], [0.38, 0.29]);
const shaftFloor = rect([-6.63, -8.83], [0.16, 0.26]);    // service platform is for astromechs

export const AREAS = [
  {
    ...planned.passage, spawn: { at: [0, 0, (lobbyBack + lobbyFore) / 2], facing: 0 },
    shapes: [rect([0, (lobbyBack + lobbyFore) / 2], [0.8, (lobbyFore - lobbyBack) / 2 + 0.08])],
    anchors: { throne: { at: [0, 0, lobbyBack + 0.4], facing: 0 } },
  },
  {
    ...planned.corridor, spawn: { at: curveFrame(0.36).at, facing: Math.PI / 2 },
    shapes: [poly(floorBoundary(WALK_RINGS))],
    anchors: { storage: { at: curveFrame(0.88).at, facing: 0 } },
  },
  {
    ...planned.storage, spawn: { at: [doorX, 0, doorZ - 0.8], facing: 0 },
    shapes: [storageFloor, entranceFloor],
    blocks: [
      rect(cargo(-roomHalf + 0.57, 1.4), [0.5, 1.12]),
      rect(cargo(roomHalf - 0.54, 2.91), [0.49, 1.28]),
      rect(cargo(0.05, roomDepth - 0.48), [roomHalf - 0.1, 0.49]),
    ],
    anchors: { nets: { at: [roomX - 0.21, 0, storBack + 1.45], facing: 0 } },
  },
  {
    ...planned.astromech, spawn: { at: deck([-7.05, -10.12]), facing: Math.PI },
    shapes: [servicePath, serviceLeft, serviceLink],
    blocks: cradles.map((at) => rect(at, [0.46, 0.53])),
    anchors: { lift: { at: [-6.97, 0, -8.9], facing: -Math.PI / 2 } },
  },
  { ...planned['droid-lift'], spawn: { at: deck(shaftFloor.at), facing: -Math.PI / 2 }, shapes: [shaftFloor] },
];

export const DOORWAYS = TARGET_DOORWAYS.corridor;

// One triangle, its corners' normals given, wound to face `facing`; nothing when it has no area.
function tri(into, a, b, c, normals, facing) {
  const n = cross(sub(b, a), sub(c, a));
  if (Math.hypot(...n) < 1e-10) return;
  const corners = [a, b, c];
  for (const k of dot(n, facing) >= 0 ? [0, 1, 2] : [0, 2, 1]) {
    into.position.push(...corners[k]);
    into.normal.push(...normals[k]);
    into.uv.push(0, 0);
  }
}

// A shape turned about an axis: `rings` are [r, h] from its foot to its top, about `base` along
// `axis`. Its faces are shaded smooth where they meet at less than 50 degrees, sharp elsewhere, so
// a dome reads round and the rim of a band reads as a rim.
function lathe(into, base, axis, rings, sides = 32) {
  const w = unit(axis);
  const u = unit(Math.abs(w[1]) > 0.9 ? cross(w, [1, 0, 0]) : cross(w, [0, 1, 0]));
  const v = cross(w, u);
  const at = ([r, h], t) => [0, 1, 2].map((d) => base[d] + w[d] * h + (Math.cos(t) * u[d] + Math.sin(t) * v[d]) * r);
  const out = ([nr, nh], t) => [0, 1, 2].map((d) => w[d] * nh + (Math.cos(t) * u[d] + Math.sin(t) * v[d]) * nr);
  // Each segment's outward normal in the [r, h] plane; at each end of it, smoothed into its
  // neighbour's where the profile turns gently.
  const seg = rings.slice(0, -1).map(([r0, h0], i) => {
    const [r1, h1] = rings[i + 1];
    const l = Math.hypot(r1 - r0, h1 - h0) || 1;
    return [(h1 - h0) / l, -(r1 - r0) / l];
  });
  const soft = (a, b) => (b && a[0] * b[0] + a[1] * b[1] > Math.cos((50 * Math.PI) / 180) ? unit([a[0] + b[0], a[1] + b[1], 0]).slice(0, 2) : a);
  for (let i = 0; i < seg.length; i += 1) {
    const [n0, n1] = [soft(seg[i], seg[i - 1]), soft(seg[i], seg[i + 1])];
    for (let k = 0; k < sides; k += 1) {
      const [t0, t1] = [k, k + 1].map((j) => (j / sides) * TAU);
      const p = [at(rings[i], t0), at(rings[i], t1), at(rings[i + 1], t1), at(rings[i + 1], t0)];
      const n = [out(n0, t0), out(n0, t1), out(n1, t1), out(n1, t0)];
      const facing = out(seg[i], (t0 + t1) / 2);
      tri(into, p[0], p[1], p[2], [n[0], n[1], n[2]], facing);
      tri(into, p[0], p[2], p[3], [n[0], n[2], n[3]], facing);
    }
  }
}

// A round bar from a to b with closed, eased ends.
function bar(into, a, b, r, sides = r > 0.075 ? 20 : 16) {
  const long = Math.hypot(...sub(b, a));
  const e = Math.min(r * 0.25, long * 0.3, 0.012);
  const end = [[0, 0], [r - e, 0], [r, e]];
  lathe(into, a, sub(b, a), [...end, ...end.slice().reverse().map(([x, h]) => [x, long - h])], sides);
}

// The rings of a ball of radius r about its middle, from its foot to its crown, or of the part of it
// between two angles from the foot.
const ballRings = (r, steps = 10, a0 = 0, a1 = Math.PI) => Array.from({ length: steps + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / steps;
  return [r * Math.sin(a), -r * Math.cos(a)];
});

// A wall, flat and upright: `at` its origin, `across` the way along it, `facing` out of it into the
// room. place([u, v], out) is the point u along it, v up it and `out` in front of it; dir([nu, nv])
// a direction in it.
function wall(at, across, facing) {
  return {
    facing,
    place: ([u, v], out = 0) => [0, 1, 2].map((d) => at[d] + u * across[d] + (d === 1 ? v : 0) + out * facing[d]),
    dir: ([nu, nv]) => unit([nu * across[0], nv, nu * across[2]]),
  };
}

// A wall's face: the outline `outer` less the openings in `holes`, each a list of [u, v].
function pierced(into, side, outer, holes = [], cuts = []) {
  const contour = outer.map(([u, v]) => new THREE.Vector2(u, v));
  if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
  const cut = holes.map((hole) => {
    const ring = hole.map(([u, v]) => new THREE.Vector2(u, v));
    if (!THREE.ShapeUtils.isClockWise(ring)) ring.reverse();
    return ring;
  });
  const faces = THREE.ShapeUtils.triangulateShape(contour, cut);
  const all = [...contour, ...cut.flat()];
  const lean = side.lean ?? (() => side.facing);
  for (const face of faces) {
    for (const piece of banded(face.map((i) => [all[i].x, all[i].y]), cuts)) {
      for (let k = 2; k < piece.length; k += 1) {
        const points = [piece[0], piece[k - 1], piece[k]];
        tri(into, ...points.map((p) => side.place(p)), points.map(([, v]) => lean(v)), side.facing);
      }
    }
  }
}

// A flat piece cut across at each height in `cuts`, so a wall that curves as it rises follows its curve.
function banded(piece, cuts) {
  let rest = piece;
  const pieces = [];
  for (const level of cuts) {
    const [under, over] = [[], []];
    rest.forEach((p, i) => {
      const q = rest[(i + 1) % rest.length];
      if (p[1] <= level) under.push(p);
      if (p[1] >= level) over.push(p);
      if ((p[1] - level) * (q[1] - level) < 0) {
        const at = [lerp(p[0], q[0], (level - p[1]) / (q[1] - p[1])), level];
        under.push(at);
        over.push(at);
      }
    });
    if (under.length > 2) pieces.push(under);
    rest = over;
    if (rest.length < 3) return pieces;
  }
  return [...pieces, rest];
}

// An outline's long edges cut into lengths of at most `step`, and one with its corners rounded off.
const stepped = (outline, step) => outline.flatMap((p, i) => {
  const q = outline[(i + 1) % outline.length];
  const count = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
  return Array.from({ length: count }, (_, k) => p.map((x, d) => lerp(x, q[d], k / count)));
});
const rounded = (outline, times = 2) => (times ? rounded(outline.flatMap((p, i) => {
  const q = outline[(i + 1) % outline.length];
  return [0.22, 0.78].map((k) => p.map((x, d) => lerp(x, q[d], k)));
}), times - 1) : outline);

// A rectangle's outline with rounded corners, counter-clockwise from its lower left.
function roundRect(u0, u1, v0, v1, r, sides = 8) {
  const points = [];
  const corner = (cu, cv, a0) => {
    for (let k = 0; k <= sides; k += 1) {
      const a = a0 + (Math.PI / 2) * (k / sides);
      points.push([cu + Math.cos(a) * r, cv + Math.sin(a) * r]);
    }
  };
  corner(u0 + r, v0 + r, Math.PI);
  corner(u1 - r, v0 + r, Math.PI * 1.5);
  corner(u1 - r, v1 - r, 0);
  corner(u0 + r, v1 - r, Math.PI / 2);
  return points;
}

// A moulded frame round an opening in a wall: its front `wide` across and standing `proud` of the
// wall, its edges back to the wall, and the opening's reveal running `deep` behind the wall into
// `reveal`. `outline` goes counter-clockwise round the opening, `closed` or from one foot to the
// other.
function moulding(frame, side, outline, { wide, proud, deep = 0, closed = false, reveal = frame }) {
  const count = outline.length;
  const edges = closed ? count : count - 1;
  const normal = (i) => {
    const [p, q] = [outline[i % count], outline[(i + 1) % count]];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
  };
  // Each corner's way out of the opening, mitred so the frame keeps its width round the bends.
  const outward = outline.map((_, i) => {
    const before = closed || i > 0 ? normal((i - 1 + count) % count) : null;
    const after = closed || i < count - 1 ? normal(i) : null;
    if (!before) return after;
    if (!after) return before;
    const m = unit([before[0] + after[0], before[1] + after[1], 0]);
    const k = 1 / Math.max(0.5, m[0] * after[0] + m[1] * after[1]);
    return [m[0] * k, m[1] * k];
  });
  const bend = outward.map((o) => unit([o[0], o[1], 0]).slice(0, 2));
  // Across the frame: up its inner edge, round on to its front, across, and round down its outer edge.
  const r = Math.min(proud * 0.75, wide * 0.32, 0.02);
  const steps = r > 0.01 ? 2 : 1;
  const turn = Array.from({ length: steps + 1 }, (_, k) => [Math.cos((k / steps) * Math.PI / 2), Math.sin((k / steps) * Math.PI / 2)]);
  const section = [
    { over: 0, out: 0, n: [-1, 0] },
    ...turn.map(([c, h]) => ({ over: r - r * c, out: proud - r + r * h, n: [-c, h] })),
    ...turn.slice().reverse().map(([c, h]) => ({ over: wide - r + r * c, out: proud - r + r * h, n: [c, h] })),
    { over: wide, out: 0, n: [1, 0] },
  ];
  const at = (i, { over, out }) => side.place([outline[i][0] + outward[i][0] * over, outline[i][1] + outward[i][1] * over], out);
  const look = (i, { n: [over, out] }) => unit(along(side.dir(bend[i]).map((x) => x * over), side.facing, out));
  for (let i = 0; i < edges; i += 1) {
    const [a, b] = [i, (i + 1) % count];
    for (let k = 1; k < section.length; k += 1) {
      const [p, q] = [section[k - 1], section[k]];
      const normals = [look(a, p), look(b, p), look(b, q), look(a, q)];
      quad(frame, [at(a, p), at(b, p), at(b, q), at(a, q)], normals.reduce((sum, n) => along(sum, n, 1), [0, 0, 0]), undefined, normals);
    }
    if (deep <= 0) continue;
    const [ia, ib] = [bend[a], bend[b]].map((o) => reverse(side.dir(o)));
    quad(reveal, [side.place(outline[a], 0), side.place(outline[b], 0), side.place(outline[b], -deep), side.place(outline[a], -deep)], along(ia, ib, 1), undefined, [ia, ib, ib, ia]);
  }
}

// A plate on a wall, `w` along it and `h` up it about [u, v]: flat in the wall, or, standing `out` in
// front of it, a moulded one with rounded corners and an eased edge.
function plate(into, side, u, v, w, h, out, uvs) {
  if (out > 0) {
    pad(into, side, u, v, w, h, out);
    return;
  }
  quad(into, [side.place([u - w / 2, v - h / 2], out), side.place([u + w / 2, v - h / 2], out), side.place([u + w / 2, v + h / 2], out), side.place([u - w / 2, v + h / 2], out)], side.facing, uvs);
}

// The moulded plate itself: its corners rounded to `corner`, its face `out` in front of the wall and its
// edge carried back to `back`.
function pad(into, side, u, v, w, h, out, corner = Math.min(w, h) * 0.3, back = 0) {
  const r = Math.min(corner, 0.04);
  const ease = Math.min((out - back) * 0.7, r * 0.8, 0.012);
  const sides = r > 0.012 ? 3 : r > 0.007 ? 2 : 1;
  const ring = (inset) => roundRect(u - w / 2 + inset, u + w / 2 - inset, v - h / 2 + inset, v + h / 2 - inset, r - inset, sides);
  const round = roundRect(-1, 1, -1, 1, 1, sides).map((p) => side.dir(p));
  const rows = [{ points: ring(0), out: back, k: [1, 0] }, ...[0, 0.5, 1].map((t) => {
    const [c, h2] = [Math.cos(t * Math.PI / 2), Math.sin(t * Math.PI / 2)];
    return { points: ring(ease * (1 - c)), out: out - ease * (1 - h2), k: [c, h2] };
  })];
  const place = (row, i) => side.place(row.points[i], row.out);
  const look = (row, i) => unit(along(round[i].map((x) => x * row.k[0]), side.facing, row.k[1]));
  for (let n = 1; n < rows.length; n += 1) {
    const [p, q] = [rows[n - 1], rows[n]];
    for (let i = 0; i < round.length; i += 1) {
      const j = (i + 1) % round.length;
      const normals = [look(p, i), look(p, j), look(q, j), look(q, i)];
      quad(into, [place(p, i), place(p, j), place(q, j), place(q, i)], normals.reduce((sum, m) => along(sum, m, 1), [0, 0, 0]), undefined, normals);
    }
  }
  pierced(into, { facing: side.facing, place: (p) => side.place(p, out) }, rows.at(-1).points);
}

// A round lamp let into a ceiling at [x, y, z], `r` across with its rolled rim, its glass `inner` across.
function downlight(into, rim, [x, y, z], r, inner) {
  const d = r - inner;
  lathe(into[rim], [x, y, z], UP, [[inner, 0.012], [inner + d * 0.12, 0], [inner + d * 0.32, -0.007], [inner + d * 0.6, -0.008], [inner + d * 0.86, -0.001], [r, 0.012], [r, 0.04]], 40);
  roundel(into.lens, [x, y + 0.005, z], DOWN, inner + d * 0.08, 40);
}

// A carrying case or a crate, [w, h, d] about [x, z] from y0 up: its body, its lid a little proud
// of it with a band round the body under it, two latches on its face and a handle on top.
function chest(heaps, [x, z], y0, [w, h, d], { handle = true } = {}) {
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const lid = h * 0.18;
  block(heaps.body, [x, y0 + (h - lid) / 2, z], axes, [w / 2, (h - lid) / 2, d / 2], ['-v']);
  block(heaps.body, [x, y0 + h - lid / 2, z], axes, [w / 2 + 0.012, lid / 2, d / 2 + 0.012]);
  block(heaps.trim, [x, y0 + h * 0.4, z], axes, [w / 2 + 0.006, 0.018, d / 2 + 0.006], ['+v', '-v']);
  for (const s of [-1, 1]) block(heaps.trim, [x + s * w * 0.28, y0 + h - lid * 1.1, z + d / 2 + 0.014], axes, [0.03, 0.035, 0.012], ['-w']);
  if (!handle) return;
  for (const s of [-1, 1]) block(heaps.trim, [x + s * w * 0.18, y0 + h + 0.025, z], axes, [0.012, 0.025, 0.02], ['-v']);
  block(heaps.trim, [x, y0 + h + 0.055, z], axes, [w * 0.18 + 0.012, 0.01, 0.02]);
}

// Every surface is lit by the rooms' lamps and the soft fill alone, and wears the grain of a
// photographed one: moulded enamel, brushed metal, polished stone. A yacht's: clean, unchipped.
const WORN = { ship: 'naboo', room: 'room', ahead: 0, dirt: '#5A5450', scale: 1.4, grime: 0, chips: 0, relief: 0, spread: 0.02, mirror: 0.25, fill: 1.15 };
const ENAMEL = { set: 'plastic', setScale: 0.6, setStrength: [0.25, 1, 0.5] };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [1, 1.6, 1.1] };
const SHADED = { ...BRUSHED, setStrength: [0.6, 1.4, 1], fill: 1.6 };
const STONE = { set: 'marble', setScale: 2.4, setStrength: [0.1, 0.3, 0.12], mirror: 0.35 };
const CORD = { set: 'canvas', setScale: 0.2, setStrength: [0.7, 1.4, 0.8], mirror: 0.05, fill: 1.5 };
function finishColor(color, rough, metal = 0.05, grain = ENAMEL) {
  return wear(std(color, { rough, metal, flat: false }), { ...WORN, ...grain });
}

function netMaterial() {
  const map = canvasTex(64, 64, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = '#48494E';
    pen.fillRect(0, 0, 8, h);
    pen.fillRect(0, 0, w, 8);
    pen.fillStyle = '#747279';
    pen.fillRect(1, 0, 2, h);
    pen.fillRect(0, 1, w, 2);
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = std('#CECBD0', { rough: 0.87, flat: false });
  material.map = map;
  material.alphaTest = 0.42;
  return wear(material, { ...WORN, ...CORD });
}

function finishes() {
  const shared = fabric();
  return {
    slate: shared.slate,
    inlay: finishColor('#89848A', 0.45, 0.15),
    wall: finishColor('#A9A5A6', 0.53),
    trim: finishColor('#CFC8C0', 0.44),
    pale: finishColor('#DAD4CC', 0.47),
    seal: finishColor('#474A53', 0.57, 0.18, SHADED),
    liner: finishColor('#75737A', 0.58, 0.1, BRUSHED),
    recess: finishColor('#35353E', 0.67, 0.1, SHADED),
    blueBack: finishColor('#788BA8', 0.58, 0.15, { ...ENAMEL, fill: 5 }),
    lens: shared.lampWhite,
    frost: basic('#CBDEFA'),
    gold: basic('#EFC579'),
    red: finishColor('#924346', 0.56),
    amber: shared.lampOrange,
    steel: finishColor('#9D9EA5', 0.32, 0.38, BRUSHED),
    casing: finishColor('#53535E', 0.59, 0.17, SHADED),
    rubber: finishColor('#373843', 0.8, 0.02, CORD),
    rail: finishColor('#656067', 0.52, 0.25, SHADED),
    checkLight: finishColor('#B0AAA5', 0.48, 0.12, STONE),
    checkDark: finishColor('#34343C', 0.54, 0.1, { ...STONE, fill: 1.8 }),
    warm: finishColor('#BCA899', 0.48, 0.1),
    net: netMaterial(),
  };
}

const heaps = (names) => Object.fromEntries(names.split(' ').map((name) => [name, bin()]));
function finish(zone, into, mats, room) {
  for (const [name, heap] of Object.entries(into)) mesh(zone, heap, mats[name], `naboo-${room}-${name}`);
}

function lamp(zone, color, power, reach, at) {
  const light = new THREE.PointLight(color, power, reach, 1.65);
  light.position.set(...at);
  zone.add(light);
  return light;
}

function floor(into, boundary, height = 0, holes = []) {
  const start = into.position.length;
  pierced(into, {
    facing: UP,
    place: ([x, z]) => [x, height, z],
  }, boundary, holes);
  for (let i = start; i < into.position.length; i += 3) {
    const uv = (i / 3) * 2;
    into.uv[uv] = into.position[i];
    into.uv[uv + 1] = into.position[i + 2];
  }
}

function seam(into, points, width = 0.018, y = 0.004) {
  for (let i = 1; i < points.length; i += 1) {
    const [a, b] = [points[i - 1], points[i]].map((at) => deck(at, y));
    const side = unit(cross(UP, sub(b, a)));
    quad(into, [along(a, side, -width / 2), along(b, side, -width / 2), along(b, side, width / 2), along(a, side, width / 2)], UP);
  }
}

function arch(into, at, across, facing, half, high, bounds, depth) {
  const [from, to, top] = bounds;
  const plane = wall(at, across, facing);
  const rim = roundHead(half, high);
  // The trim stands a hair back from the opening, clear of the lining that runs over its inner edge.
  const back = roundHead(half + 0.004, high + 0.004);
  openWall(into.wall, { at, along: across, facing, half, high, from, to, top });
  moulding(into.trim, plane, back, { wide: 0.156, proud: 0.045 });
  const seal = wall(along(at, facing, 0.047), across, facing);
  moulding(into.seal, seal, rim, { wide: 0.043, proud: 0.013, deep: depth, reveal: into.liner });
  return plane;
}

function slits(frame, backing, light, u, v, [w, h], slope) {
  const c = Math.cos(slope), s = Math.sin(slope);
  const turned = {
    facing: frame.facing,
    place: ([x, y], out = 0) => frame.place([u + x * c - y * s, v + x * s + y * c], out),
    dir: ([x, y]) => frame.dir([x * c - y * s, x * s + y * c]),
  };
  const glass = roundRect(-w / 2, w / 2, -h / 2, h / 2, Math.min(w, h) * 0.45, w > 0.06 ? 4 : 2);
  moulding(backing, turned, glass, { wide: 0.0275, proud: 0.024, closed: true });
  pierced(light, { facing: frame.facing, place: (p) => turned.place(p, 0.018) }, glass);
}

function lobby(zone, mats) {
  const into = heaps('wall trim pale seal liner slate inlay lens recess steel');
  const [fore, aft, w] = [lobbyFore, lobbyBack, lobbyWidth];
  const [throneWide, archHeight] = doors['throne-doors'].span;
  const roof = Math.max(archHeight + 0.14, 2.92);
  floor(into.slate, [[-w, aft - 0.4], [w, aft - 0.4], [w, fore], [-w, fore]]);
  for (const x of [-0.66, 0.66]) seam(into.inlay, [[x, aft], [x, fore]], 0.011);
  for (const x of [-w, w]) {
    const s = Math.sign(x);
    const plane = wall([x, 0, 0], NORTH, [-s, 0, 0]);
    plate(into.wall, plane, (aft + fore) / 2, roof / 2, fore - aft, roof, 0);
    const mid = (aft + fore) / 2;
    const panel = roundRect(mid - 0.48, mid + 0.48, 0.28, 2.39, 0.115);
    moulding(into.trim, plane, panel, { wide: 0.055, proud: 0.03, closed: true });
    for (let i = 0; i < 3; i += 1) slits(plane, into.seal, into.lens, mid - 0.24 + i * 0.24, 0.75, [0.05, 0.65], 0.12);
    for (let i = 0; i < 4; i += 1) plate(into.recess, plane, mid, 1.92 + 0.055 * i, 0.54, 0.016, 0.008);
    quad(into.trim, [[x, roof - 0.24, aft], [x, roof - 0.24, fore], [s * 1.08, roof, fore], [s * 1.08, roof, aft]], unit([-s, -1, 0]));
  }
  quad(into.pale, [[-1.08, roof, aft], [-1.08, roof, fore], [1.08, roof, fore], [1.08, roof, aft]], DOWN);
  const z = lerp(aft, fore, 0.30);
  lathe(into.seal, [0, 2.61, z], UP, [[0.388, 0.012], [0.392, 0], [0.402, -0.005], [0.418, -0.001], [0.43, 0.014], [0.43, 0.03], [0.41, 0.045], [0.16, 0.062]], 48);
  downlight(into, 'steel', [0, 2.603, z], 0.391, 0.351);
  rod(into.steel, [0, roof, z], [0, 2.64, z], 0.16, 32);
  const half = throneWide / 2;
  arch(into, [0, 0, aft + 0.025], EAST, NORTH, half, archHeight, [-w, w, roof], 0.14);
  const [frontWide, frontTall] = lobbyFront.span;
  arch(into, [0, 0, fore - 0.06], EAST, reverse(NORTH), frontWide / 2, frontTall, [-w, w, roof], 0.12);
  finish(zone, into, mats, 'aft-lobby');
  lamp(zone, '#F6EAF0', 4.5, 4.6, [0, roof - 0.48, z]);
}

function tubeHigh(k) {
  return 2.68 + (holdArch.span[1] - 2.68) * ease(1 - k * 5) + (storageDoor.span[1] - 2.68) * ease(1 - (1 - k) * 5);
}

const tubeProfile = (k) => roundHead(tubeHalf(k), tubeHigh(k), 40);

function tubeRing(k, inset = 0) {
  const frame = curveFrame(k);
  const scale = 1 - inset / tubeHalf(k);
  return tubeProfile(k).map(([u, v]) => along([frame.at[0], v * scale, frame.at[2]], frame.side, u * scale));
}

// The way each point of a ring looks: straight across from a jamb, to the middle of the arch from its head.
function tubeLooks(k) {
  const { side } = curveFrame(k);
  const [half, spring] = [tubeHalf(k), tubeHigh(k) - tubeHalf(k)];
  return tubeProfile(k).map(([u, v]) => unit(along([0, -Math.max(0, v - spring) / half, 0], side, -u / half)));
}

// A strip between two rings of points, each point's own normal given.
function strip(into, a, b, looksA, looksB) {
  for (let i = 1; i < a.length; i += 1) {
    const normals = [looksA[i - 1], looksA[i], looksB[i], looksB[i - 1]];
    quad(into, [a[i - 1], a[i], b[i], b[i - 1]], normals.reduce((sum, n) => along(sum, n, 1), [0, 0, 0]), undefined, normals);
  }
}

// A rib's section, from its foot on one side over its eased front to its foot on the other: `over`
// across it from its middle, `out` from the wall, and how far each point looks over and out.
function ribSection(half, proud) {
  const r = Math.min(proud * 0.6, half * 0.6, 0.03);
  const turn = [0, 1, 2, 3].map((k) => [Math.cos(k * Math.PI / 6), Math.sin(k * Math.PI / 6)]);
  const near = [{ over: -half, out: 0, n: [-1, 0] }, ...turn.map(([c, h]) => ({ over: -half + r - r * c, out: proud - r + r * h, n: [-c, h] }))];
  return [...near, ...near.slice().reverse().map(({ over, out, n }) => ({ over: -over, out, n: [-n[0], n[1]] }))];
}

function lining(into, a, b, facing, rounded = false) {
  const mid = ([x, y, z]) => facing(x, y, z);
  for (let i = 1; i < a.length; i += 1) {
    const corners = [a[i - 1], a[i], b[i], b[i - 1]];
    const normal = mid(corners.reduce((sum, p) => sum.map((v, j) => v + p[j] / 4), [0, 0, 0]));
    quad(into, corners, normal, undefined, rounded ? corners.map(mid) : undefined);
  }
}

function corridor(zone, mats) {
  const into = heaps('wall trim pale slate inlay seal liner recess lens frost');
  const pieces = 48;
  for (let i = 0; i < pieces; i += 1) {
    const [a, b] = [i / pieces, (i + 1) / pieces];
    const [first, last] = [tubeRing(a), tubeRing(b)];
    strip(into.wall, first, last, tubeLooks(a), tubeLooks(b));
    const fa = curveFrame(a), fb = curveFrame(b);
    const pa = [first[0], first.at(-1)], pb = [last[0], last.at(-1)];
    quad(into.slate, [pa[0], pa[1], pb[1], pb[0]], UP, [flat(pa[0]), flat(pa[1]), flat(pb[1]), flat(pb[0])]);
    for (const s of [-1, 1]) seam(into.inlay, [flat(along(fa.at, fa.side, s * 0.55)), flat(along(fb.at, fb.side, s * 0.55))], 0.018);
    if (i % 10 === 0) seam(into.liner, pa.map(flat), 0.017);
  }
  seam(into.inlay, [tubeRing(0)[0], tubeRing(0).at(-1)].map(flat), 0.17);
  for (const [k, w, d] of [[0.052, 0.042, 0.095], [0.25, 0.027, 0.067], [0.49, 0.032, 0.074], [0.72, 0.028, 0.075], [0.93, 0.025, 0.066]]) {
    const { forward } = curveFrame(k);
    const looks = tubeLooks(k);
    const rows = ribSection((w / 2) * run, d).map(({ over, out, n }) => ({
      points: tubeRing(k + over / run, out), looks: looks.map((v) => unit(along(v.map((x) => x * n[1]), forward, n[0]))),
    }));
    for (let i = 1; i < rows.length; i += 1) {
      const heap = i === 1 ? into.trim : i === rows.length - 1 ? into.liner : into.pale;
      strip(heap, rows[i - 1].points, rows[i].points, rows[i - 1].looks, rows[i].looks);
    }
  }
  for (const k of [0.154, 0.366, 0.603, 0.811]) {
    const { at, forward, side } = curveFrame(k);
    for (const s of [-1, 1]) {
      const facing = side.map((v) => -s * v);
      const base = along(at, side, s * (tubeHalf(k) - 0.075));
      const panel = wall(base, forward, facing);
      pad(into.liner, panel, 0, 0.445, 0.42, 0.63, 0.012, 0.03, -0.07);
      plate(into.trim, panel, 0, 0.81, 0.47, 0.075, 0.035);
      slits(panel, into.recess, into.frost, 0, 0.58, [0.039, 0.29], 0);
      for (const h of [0.16, 0.23]) plate(into.seal, panel, 0, h, 0.33, 0.021, 0.021);
    }
    const head = tubeHigh(k);
    const lampAxis = unit(along(forward, side, 0.63));
    const crosswise = unit(cross(UP, lampAxis));
    const fixture = {
      facing: DOWN,
      place: ([u, v], out = 0) => along(along([at[0], head - 0.075 - out, at[2]], lampAxis, u), crosswise, v),
      dir: ([u, v]) => unit(along(lampAxis.map((x) => x * u), crosswise, v)),
    };
    pad(into.liner, fixture, 0, 0, 0.62, 0.4, 0.004, 0.04, -0.07);
    for (const y of [-0.137, 0, 0.137]) plate(into.lens, fixture, 0, y, 0.54, 0.044, 0.018);
  }
  finish(zone, into, mats, 'curved-corridor');
  lamp(zone, '#D8D6F1', 4.6, 5.8, deck(flat(curveFrame(0.48).at), 2.17));
}

// Cabinets and cargo are kept along the walls, with the dark inlaid aisle clear between them.
function cargoPod(into, center, axis, r, half, color = 'steel') {
  const cap = (s) => ballRings(r, 5, s < 0 ? 0 : Math.PI / 2, s < 0 ? Math.PI / 2 : Math.PI)
    .map(([rad, at]) => [rad, s * (half - r * 0.57) + at * 0.57]);
  const bands = [-half * 0.53, half * 0.5].flatMap((at) => [[r, at - 0.033], [r + 0.012, at - 0.02], [r + 0.012, at + 0.02], [r, at + 0.033]]);
  lathe(into[color], center, axis, [...cap(-1), ...bands, ...cap(1)], 28);
  for (const side of [-1, 1]) {
    const normal = unit(cross(UP, axis));
    const long = along(center, axis, -half * 0.77);
    const end = along(center, axis, half * 0.77);
    const offset = side * (r + 0.004);
    rod(into.seal, along(long, normal, offset), along(end, normal, offset), 0.012, 6);
  }
}

function oval(u, v, w, h, count = 20) {
  return Array.from({ length: count }, (_, i) => {
    const a = i * TAU / count;
    return [u + w * Math.cos(a), v + h * Math.sin(a)];
  });
}

function storageLeaf(into, plane, u, v, hw, hh) {
  const outer = oval(u, v, hw, hh, 56);
  const leaf = oval(u, v, hw - 0.048, hh - 0.052, 56);
  const bevel = wall(plane.place([0, 0], 0.027), EAST, plane.facing);
  moulding(into.trim, plane, outer, { wide: 0.08, proud: 0.04, closed: true });
  pierced(into.seal, { ...plane, place: (p) => plane.place(p, 0.012) }, outer, [leaf]);
  pierced(into.liner, bevel, leaf);
  plate(into.seal, plane, u, v, 0.012, (hh - 0.072) * 2, 0.03);
  for (const s of [-1, 1]) {
    slits(plane, into.seal, into.frost, u + s * hw * 0.53, v + 0.04, [0.058, hh * 0.61], s * -0.19);
    const up = plane.place([u + s * hw * 0.76, v + 0.14], 0.065);
    const low = plane.place([u + s * hw * 0.7, v - 0.065], 0.065);
    rod(into.steel, low, up, 0.018, 10);
  }
}

function storageShell(into) {
  const w = storWest, e = storEast, back = storBack, front = doorZ;
  floor(into.slate, [[w, back], [e, back], [e, front + 0.04], [w, front + 0.04]]);
  const edge = (s) => [[doorX + s * 0.55, front], [roomX + s * 0.67, front - 0.46], [roomX + s * 0.78, front - 1.6], [roomX + s * 0.71, back]];
  for (const s of [-1, 1]) {
    seam(into.inlay, edge(s), 0.018);
    seam(into.inlay, [[doorX + s * 0.11, front], [doorX + s * 0.25, front - 0.92], [roomX + s * 0.25, front - 1.4]], 0.012);
  }
  for (const depth of [0.16, 1.39, 2.5, 3.63]) seam(into.liner, [[w, front - depth], [e, front - depth]], 0.015);
  seam(into.inlay, [[doorX - endHalf, front - 0.13], [doorX + endHalf, front - 0.13]], 0.085);
  for (const s of [-1, 1]) {
    const x = s < 0 ? w : e;
    const surface = wall([x, 0, 0], NORTH, [-s, 0, 0]);
    plate(into.wall, surface, (front + back) / 2, 0.93, front - back, 1.86, 0);
    const cove = Array.from({ length: 17 }, (_, i) => {
      const a = i * Math.PI / 32;
      return { at: [x - s * 0.47 * (1 - Math.cos(a)), 1.86 + (storRoof - 1.86) * Math.sin(a)], normal: unit([-s * Math.cos(a), -Math.sin(a), 0]) };
    });
    for (let i = 1; i < cove.length; i += 1) {
      const [a, b] = cove.slice(i - 1, i + 1);
      const point = (p, z) => [...p.at, z];
      quad(into.pale, [point(a, back), point(a, front), point(b, front), point(b, back)], a.normal,
        undefined, [a.normal, a.normal, b.normal, b.normal]);
    }
    for (const center of [front - 1.08, front - 2.53, back + 0.75]) {
      const rib = [[x, 0.06], ...cove.map(({ at }) => at)];
      const looks = [[-s, 0, 0], ...cove.map(({ normal }) => normal)];
      const rows = ribSection(0.052, 0.035).map(({ over, out, n }) => ({
        points: rib.map(([px, y], i) => along([px, y, center + over], looks[i], out)), looks: looks.map((v) => unit(along(v.map((x) => x * n[1]), NORTH, n[0]))),
      }));
      for (let i = 1; i < rows.length; i += 1) strip(i === 1 ? into.liner : into.trim, rows[i - 1].points, rows[i].points, rows[i - 1].looks, rows[i].looks);
      const profile = roundRect(center - 0.44, center + 0.44, 0.52, 1.43, 0.17);
      moulding(into.liner, surface, profile, { wide: 0.024, proud: 0.014, closed: true });
      for (const off of [-0.065, 0, 0.065]) slits(surface, into.seal, into.frost, center + off, 1.49, [0.022, 0.245], -0.56);
    }
  }
  quad(into.wall, [[w + 0.47, storRoof, back], [w + 0.47, storRoof, front], [e - 0.47, storRoof, front], [e - 0.47, storRoof, back]], DOWN);
  const doorHigh = storageDoor.span[1];
  arch(into, [doorX, 0, front - 0.105], EAST, reverse(NORTH), endHalf, doorHigh, [w - doorX, e - doorX, storRoof], 0.05);
  const throat = (half, high, z) => roundHead(half, high).map(([x, y]) => [doorX + x, y, z]);
  const center = (x, y) => unit([doorX - x, Math.min(0, 1.38 - y), 0.17]);
  lining(into.trim, throat(endHalf, doorHigh, front - 0.104), throat(endHalf - 0.045, doorHigh - 0.055, front - 0.035), center, true);
  lining(into.seal, throat(endHalf - 0.045, doorHigh - 0.055, front - 0.018), throat(endHalf + 0.015, doorHigh + 0.018, front + 0.12), center, true);
  // The curved leaf parks just out of the walkable opening, behind the starboard jamb.
  const pocket = wall([doorX + endHalf - 0.11, 0, front + 0.06], EAST, reverse(NORTH));
  const leaf = rounded([[-0.08, 0.06], [0.17, 0.06], [0.17, 2.37], [0.02, 2.24], [-0.08, 1.85], [-0.15, 1.42], [-0.14, 0.62]]);
  pierced(into.liner, pocket, leaf);
  moulding(into.trim, pocket, leaf, { wide: 0.025, proud: 0.01, closed: true });
  slits(pocket, into.seal, into.frost, 0.005, 1.28, [0.039, 0.61], -0.12);
  for (const s of [-1, 1]) {
    const face = wall([doorX, 0, front - 0.098], EAST, reverse(NORTH));
    for (let i = 0; i < 3; i += 1) slits(face, into.seal, into.lens, s * (endHalf + 0.23 + i * 0.095), 0.68 + i * 0.095, [0.027, 0.29], -s * 0.48);
  }
  for (const z of [front - 0.68, back + 1.08]) {
    downlight(into, 'seal', [roomX, storRoof - 0.02, z], 0.325, 0.264);
  }
  const rear = wall([0, 0, back], EAST, NORTH);
  const clearance = 0.81;
  const rack = roundRect(rackX - clearance, rackX + clearance, 0.37, 2.32, 0.1);
  pierced(into.wall, rear, [[w, 0], [e, 0], [e, storRoof], [w, storRoof]], [rack]);
  moulding(into.recess, rear, rack, { wide: 0.06, proud: 0.035, deep: 0.67, closed: true, reveal: into.seal });
  pierced(into.blueBack, { ...rear, place: (p) => rear.place(p, -0.67) }, rack);
  plate(into.frost, rear, rackX, 2.283, 2 * clearance - 0.17, 0.035, -0.48);
  storageLeaf(into, rear, roomX - roomHalf + 0.64, 1.31, 0.52, 1.23);
}

// The storage lining steps around the hyperdrive banks between the two doorways.
function storageBulkhead(into) {
  const edge = [
    [storEast, doorZ - 1.801], [hyperdrive + 0.11, doorZ - 1.8],
    [hyperdrive, doorZ - 1.6], [hyperdrive, doorZ - 0.55],
    [hyperdrive + 0.16, doorZ - 0.38], [storEast, doorZ - 0.36],
  ];
  for (let i = 1; i < edge.length; i += 1) {
    const a = deck(edge[i - 1]), b = deck(edge[i]);
    const across = unit(sub(b, a));
    const facing = unit(cross(across, UP));
    const length = Math.hypot(...sub(b, a));
    const panel = wall(along(a, across, length / 2), across, facing);
    plate(into.wall, panel, 0, storRoof / 2, length, storRoof, 0);
    plate(into.seal, panel, 0, 0.123, length, 0.055, 0.015);
    if (i !== 3) continue;
    const inset = roundRect(-0.42, 0.42, 0.37, 1.82, 0.12);
    moulding(into.trim, panel, inset, { wide: 0.042, proud: 0.02, closed: true });
    for (let row = 0; row < 5; row += 1) plate(into.liner, panel, 0, 1.48 + row * 0.046, 0.46, 0.017, 0.012);
    slits(panel, into.seal, into.frost, 0, 0.74, [0.036, 0.25], 0);
  }
}

function cargoRack(into) {
  const radius = 0.37;
  const half = 0.78;
  const shelf = storBack - 0.3;
  for (const dx of [-0.43, 0.43]) {
    for (const y of [0.87, 1.72]) {
      const x = rackX + dx;
      lathe(into.steel, [x, y, shelf - 0.005], UP, ballRings(radius, 11), 32);
      lathe(into.rail, [x, y, shelf - 0.005], UP, [[radius + 0.002, -0.029], [radius + 0.008, 0], [radius + 0.002, 0.029]], 32);
    }
  }
  const netAt = (u, v, base, height) => [rackX + u * half, base + (v + 1) / 2 * height - 0.038 * (1 - u * u), storBack + 0.04 + (1 - u * u) * (0.02 + 0.07 * (1 - v * v))];
  for (const base of [0.51, 1.39]) {
    const height = 0.79;
    for (let i = 0; i < 6; i += 1) {
      const [u, v] = [-1 + i / 3, -1 + (i + 1) / 3];
      for (let j = 0; j < 4; j += 1) {
        const [a, b] = [-1 + j / 2, -1 + (j + 1) / 2];
        quad(into.net, [netAt(u, a, base, height), netAt(v, a, base, height), netAt(v, b, base, height), netAt(u, b, base, height)], NORTH, [[i * 2, j * 2], [(i + 1) * 2, j * 2], [(i + 1) * 2, (j + 1) * 2], [i * 2, (j + 1) * 2]]);
      }
      for (const y of [-1, 1]) rod(into.rubber, netAt(u, y, base, height), netAt(v, y, base, height), 0.019, 6);
    }
    for (const side of [-1, 1]) {
      for (const y of [-1, 1]) {
        const p = netAt(side, y, base, height);
        const out = [rackX + side * 0.84, p[1] + 0.035, storBack + 0.06];
        rod(into.rail, p, out, 0.022, 8);
      }
    }
  }
  for (const s of [-1, 1]) {
    const at = [rackX + s * 0.911, 0, storBack + 0.072];
    const side = wall(at, EAST, NORTH);
    cube(into.trim, 0.126, 2.38, 0.115, at[0], 1.19, at[2] - 0.022);
    plate(into.seal, side, 0, 1.5, 0.087, 0.57, 0.042);
    for (const u of [-0.021, 0.02]) plate(into.steel, side, u, 1.57, 0.009, 0.31, 0.05);
    rod(into.steel, [at[0], 2.4, at[2]], [at[0], 2.4, at[2] + 0.14], 0.049, 10);
    roundel(into.seal, [at[0], 2.4, at[2] + 0.141], NORTH, 0.037, 12);
  }
}

function cargoProps(into) {
  const darkCase = { body: into.casing, trim: into.rail };
  const silverCase = { body: into.steel, trim: into.seal };

  for (const [s, dz] of [[-1, 1.27], [1, 2.66]]) {
    const at = cargo(s * (roomHalf - 0.48), dz);
    cargoPod(into, deck(at, 0.38), NORTH, 0.355, 0.76);
    cargoPod(into, deck([at[0] - s * 0.02, at[1] + 0.065], 1.03), NORTH, 0.305, 0.66);
    for (const d of [-0.39, 0.39]) cube(into.rail, 0.56, 0.085, 0.14, at[0], 0.046, at[1] + d);
  }
  for (const [side, depth, count] of [[-1, 2.26, 3], [1, 3.55, 2], [1, 3.97, 1]]) {
    const at = cargo(side * (roomHalf - 0.53), depth);
    for (let i = 0; i < count; i += 1) chest(i === 2 ? silverCase : darkCase, at, i * 0.3, [0.56, 0.28, 0.42], { handle: i === count - 1 });
  }
  const at = cargo(-0.62, roomDepth - 0.45);
  cargoPod(into, deck(at, 0.39), EAST, 0.325, 0.83);
  chest(darkCase, [at[0] - 0.26, at[1]], 0.69, [0.42, 0.22, 0.36]);
  chest(silverCase, [at[0] + 0.26, at[1]], 0.69, [0.42, 0.19, 0.34]);
  for (const [x, depth, red, h] of [[0.72, 0.59, true, 0.59], [1.12, 0.47, false, 0.72], [1.52, 0.53, true, 0.55]]) {
    const base = deck(cargo(x, roomDepth - depth));
    const shell = ballRings(0.194, 10).map(([r, y]) => [r, h * (0.5 + y / 0.388)]);
    lathe(into[red ? 'casing' : 'steel'], base, UP, shell, 28);
    lathe(into[red ? 'red' : 'seal'], base, UP, shell.slice(6, 9).map(([r, y]) => [r + 0.006, y]), 28);
    const [bx, , bz] = base;
    rod(into.rail, [bx - 0.077, h - 0.052, bz + 0.065], [bx + 0.077, h - 0.052, bz + 0.065], 0.013, 8);
  }
  const c = cargo(-1.45, roomDepth - 0.53);
  chest(darkCase, c, 0, [0.55, 0.3, 0.38]);
  chest(silverCase, c, 0.3, [0.42, 0.24, 0.33]);
}

function storage(zone, mats) {
  const into = heaps('wall trim pale seal liner slate inlay recess lens frost gold red steel casing rubber rail blueBack net');
  storageShell(into);
  storageBulkhead(into);
  cargoRack(into);
  cargoProps(into);
  finish(zone, into, mats, 'storage');
  lamp(zone, '#DDDCEB', 6.1, 5.7, [roomX, 2.23, doorZ - 0.88]);
  lamp(zone, '#D2DDFA', 5.7, 4.2, [rackX - 0.33, 2.19, storBack + 0.85]);
  return [-1, 1].map((s) => {
    const into = bin();
    roundel(into, [rackX + s * 0.911 + 0.02, 1.37, storBack + 0.128], NORTH, 0.017, 8);
    return mesh(zone, into, basic('#72393D'), 'naboo-storage-telltale');
  });
}


const BAY_ROOF = 2.74;
const BAY_OUTSIDE = [[-8.45, -11.55], [-8.78, -10.35], [-8.92, -9.19], [-8.5, -7.94]];
const BAY_INSIDE = [[-6.02, -11.55], [-6.02, -9.65], [-6.58, -9.47], [-6.58, -7.94]];
const BAY_PERIMETER = [...BAY_OUTSIDE, ...BAY_INSIDE.slice().reverse()];
const liftControl = 'hold-droid-lift';
const liftPart = 'naboo-astromech-lift-call';

function curvedPanels(into) {
  for (let i = 0; i < BAY_OUTSIDE.length - 1; i += 1) {
    const a = deck(BAY_OUTSIDE[i]), b = deck(BAY_OUTSIDE[i + 1]);
    const dir = unit(sub(b, a));
    const inward = unit(cross(UP, dir));
    const half = Math.hypot(...sub(b, a)) / 2;
    const at = along(a, dir, half);
    const mitre = [i - 1, i + 1].map((k) => {
      if (k < 0 || k > BAY_OUTSIDE.length - 2) return 0;
      return Math.tan(Math.acos(clamp(dot(dir, unit(sub(deck(BAY_OUTSIDE[k + 1]), deck(BAY_OUTSIDE[k])))))) / 2);
    });
    const [west, east] = [-half - (mitre[0] ? 0 : 0.12), half + (mitre[1] ? 0 : 0.12)];
    const frame = {
      facing: unit(along(inward, UP, -0.32)),
      // Leaning in as it rises, the panel narrows to meet its neighbour in the corner between them.
      place: ([u, v], out = 0) => {
        const over = 0.68 * (Math.max(0, v) / BAY_ROOF) ** 1.6;
        const width = 1 - over * mitre[u < 0 ? 0 : 1] / half;
        return along(along(along(at, dir, u * width), UP, v), inward, out + over);
      },
      dir: ([u, v]) => unit(along(dir.map((x) => x * u), UP, v)),
      lean: (v) => unit(along(inward, UP, -0.68 * 1.6 / BAY_ROOF * Math.max(0, v / BAY_ROOF) ** 0.6)),
    };
    const eyelid = stepped(roundRect(-half + 0.066, half - 0.066, 0.32, 2.43, 0.28), 0.24);
    const cuts = Array.from({ length: 11 }, (_, k) => (k + 1) * BAY_ROOF / 12);
    pierced(into.wall, frame, stepped([[west, 0], [east, 0], [east, BAY_ROOF], [west, BAY_ROOF]], BAY_ROOF / 12), [eyelid], cuts);
    moulding(into.trim, frame, eyelid, { wide: 0.057, proud: 0.048, deep: 0.18, closed: true, reveal: into.rail });
    const liner = { ...frame, place: (p, out = 0) => frame.place(p, out - 0.18) };
    pierced(into.liner, liner, eyelid, [], cuts);
    for (const y of [1.73, 1.94]) {
      const left = frame.place([-half + 0.135, y], -0.11);
      const right = frame.place([half - 0.135, y], -0.11);
      bar(into.rubber, left, right, 0.064);
      for (const s of [-0.64, 0.64]) {
        const center = frame.place([s * half, y], -0.11);
        bar(into.rail, along(center, dir, -0.018), along(center, dir, 0.018), 0.07);
      }
    }
    for (const off of [-0.205, 0.205]) slits(liner, into.seal, into.frost, off, 1.20, [0.13, 0.71], -0.30);
    plate(into.frost, frame, 0, 2.47, half * 1.37, 0.053, 0.011);
    for (const y of [0.42, 0.62, 0.82]) {
      const start = frame.place([-half + 0.06, y], 0.058);
      const end = frame.place([half - 0.06, y], 0.058);
      bar(into.rubber, start, end, 0.074);
      bar(into.rail, along(start, dir, 0.034), along(start, dir, 0.061), 0.08);
    }
  }
}

function cradle(into, [x, z], index) {
  const tangent = unit([0.13 * (index - 1), 0, 1]);
  const inward = unit(cross(UP, tangent));
  const center = [x, 0, z];
  const at = (u, y, depth) => along(along(along(center, tangent, u), UP, y), inward, depth);
  const axes = [tangent, UP, inward];
  const box = (heap, u, y, depth, half) => block(into[heap], at(u, y, depth), axes, half);
  box('seal', 0, 0.034, -0.035, [0.49, 0.035, 0.39]);
  box('steel', 0, 0.076, -0.01, [0.457, 0.013, 0.36]);
  box('casing', 0, 0.097, 0.034, [0.28, 0.014, 0.24]);
  for (const sign of [-1, 1]) {
    const s = sign * 0.37;
    box('liner', s, 0.12, 0.03, [0.09, 0.022, 0.28]);
    for (let i = 0; i < 4; i += 1) box('rail', s, 0.147, -0.13 + i * 0.091, [0.061, 0.008, 0.013]);
    const base = at(s, 0.15, -0.23);
    const joint = at(s, 0.84, -0.18);
    const elbow = at(s * 0.92, 1.05, 0.08);
    const tip = at(s * 0.77, 0.92, 0.27);
    bar(into.steel, base, joint, 0.053);
    bar(into.casing, at(s, 0.23, -0.225), at(s, 0.62, -0.193), 0.083);
    bar(into.seal, joint, elbow, 0.063);
    bar(into.trim, elbow, tip, 0.066);
    const jaw = [
      [s - 0.082, 0.82, -0.135], [s - 0.067, 1.075, 0.052], [s + 0.062, 1.075, 0.052],
      [s + 0.093, 0.99, 0.12], [s + 0.075, 0.875, 0.215], [s - 0.066, 0.875, 0.215],
    ];
    // The jaw's plate: rounded off, its face a little domed and its edge turned back.
    const lip = rounded(jaw);
    const mid = [0, 1, 2].map((d) => lip.reduce((sum, p) => sum + p[d] / lip.length, 0));
    const rows = [[1, -0.025], [1, -0.006], [0.93, 0.002], [0.6, 0.008]].map(([k, out]) => lip.map((p) => at(...p.map((x, d) => lerp(mid[d], x, k) + (d === 2 ? out : 0)))));
    const heart = at(mid[0], mid[1], mid[2] + 0.01);
    const plateFace = (a, b, c, towards) => {
      const n = unit(cross(sub(b, a), sub(c, a)));
      const out = dot(n, towards) < 0 ? reverse(n) : n;
      tri(into.trim, a, b, c, [out, out, out], out);
    };
    lip.forEach((_, i) => {
      const j = (i + 1) % lip.length;
      for (let k = 1; k < rows.length; k += 1) {
        const [a, b, c, d] = [rows[k - 1][i], rows[k - 1][j], rows[k][j], rows[k][i]];
        const towards = k === 1 ? sub(a, heart) : inward;
        plateFace(a, b, c, towards);
        plateFace(a, c, d, towards);
      }
      plateFace(rows.at(-1)[i], rows.at(-1)[j], heart, inward);
    });
    for (const p of [joint, elbow, tip]) {
      const front = along(p, tangent, sign * 0.075);
      bar(into.steel, along(p, tangent, -sign * 0.07), front, 0.087);
      roundel(into.seal, along(front, tangent, sign * 0.002), tangent.map((v) => v * sign), 0.061, 12);
      roundel(into.steel, along(front, tangent, sign * 0.004), tangent.map((v) => v * sign), 0.029, 16);
    }
    box('rubber', s * 0.72, 0.886, 0.278, [0.062, 0.032, 0.065]);
    bar(into.steel, joint, at(s, 1.36, -0.18), 0.046);
    bar(into.rail, at(s, 1.03, -0.18), at(s, 1.31, -0.18), 0.065);
    bar(into.trim, at(s, 1.28, -0.18), at(s, 1.34, -0.18), 0.072);
  }
  box('seal', 0, 0.73, -0.244, [0.19, 0.146, 0.045]);
  box('steel', 0, 0.732, -0.191, [0.147, 0.092, 0.012]);
  for (let i = 0; i < 4; i += 1) box('recess', -0.084 + i * 0.055, 0.738, -0.176, [0.012, 0.053, 0.01]);
  box('gold', 0.14, 0.655, -0.173, [0.018, 0.014, 0.006]);
}

function checkerboard(into) {
  const [x0, x1, z0, z1] = [-8.94, -6.02, -11.55, -7.94];
  const tile = 0.43;
  const clip = (points, a, b) => {
    const side = ([x, z]) => (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
    const clipped = [];
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i], q = points[(i + 1) % points.length];
      const [dp, dq] = [side(p), side(q)];
      if (dp <= 0) clipped.push(p);
      if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) clipped.push(p.map((v, k) => lerp(v, q[k], dp / (dp - dq))));
    }
    return clipped;
  };
  // Clip the tiles to three deck panels, each following a straight bay segment.
  const run = [
    [...BAY_OUTSIDE.slice(0, 2), [-6.02, -10.35], BAY_INSIDE[0]],
    [BAY_OUTSIDE[1], BAY_OUTSIDE[2], [-6.58, -9.19], BAY_INSIDE[2], BAY_INSIDE[1], [-6.02, -10.35]],
    [BAY_OUTSIDE[2], BAY_OUTSIDE[3], BAY_INSIDE[3], [-6.58, -9.19]],
  ];
  floor(into.checkDark, BAY_PERIMETER, -0.012);
  for (let i = 0; x0 + i * tile < x1; i += 1) {
    for (let j = 0; z0 + j * tile < z1; j += 1) {
      if ((i + j) % 2 === 0) continue;
      const x = x0 + i * tile, z = z0 + j * tile;
      for (const panel of run) {
        let points = [[x, z], [x, z + tile], [x + tile, z + tile], [x + tile, z]];
        for (let k = 0; k < panel.length; k += 1) points = clip(points, panel[k], panel[(k + 1) % panel.length]);
        if (points.length >= 3) floor(into.checkLight, points, -0.008);
      }
    }
  }
  seam(into.inlay, [[-7.57, -11.48], [-7.7, -10.39], [-7.68, -9.49], [-7.52, -8.76], [-7.05, -8.16]], 0.022);
}

function bay(zone, mats) {
  const into = heaps('wall trim pale seal liner recess lens frost gold steel casing rubber rail checkLight checkDark inlay');
  checkerboard(into);
  curvedPanels(into);
  const roofEdge = BAY_OUTSIDE.map(([x, z]) => [x + 0.68, z]);
  const top = [...roofEdge, ...BAY_INSIDE.slice().reverse()];
  pierced(into.wall, { facing: DOWN, place: ([x, z]) => [x, BAY_ROOF, z] }, top);
  for (const [a, b, facing] of [[BAY_OUTSIDE[0], BAY_INSIDE[0], NORTH], [BAY_OUTSIDE.at(-1), BAY_INSIDE.at(-1), reverse(NORTH)], [BAY_INSIDE[1], BAY_INSIDE[2], [-1, 0, 0]]]) {
    quad(into.wall, [deck(a), deck(b), deck(b, BAY_ROOF), deck(a, BAY_ROOF)], facing);
  }
  const [entryX, , entryZ] = serviceEntry.at;
  arch(into, [entryX, 0, entryZ], NORTH, [-1, 0, 0], serviceEntry.span[0] / 2, serviceEntry.span[1], [-0.95, 0.95, BAY_ROOF], 0.16);
  const [x, , z] = shaftEntry.at;
  const gate = arch(into, [x, 0, z], NORTH, [-1, 0, 0], 0.625, shaftEntry.span[1], [-0.642, 0.89, BAY_ROOF], 0.13);
  floor(into.checkDark, [[x - 0.24, z - 0.48], [shaft.at[0], z - 0.48], [shaft.at[0], z + 0.48], [x - 0.24, z + 0.48]], -0.013);
  for (const at of [[-7.14, -10.9], [-7.26, -9.74], [-7.02, -8.67]]) {
    downlight(into, 'seal', deck(at, BAY_ROOF - 0.02), 0.144, 0.101);
  }
  cradles.forEach((at, i) => cradle(into, at, i));
  const at = gate.place([0.745, 1.48], 0.067);
  const panel = wall(at, NORTH, [-1, 0, 0]);
  lathe(into.recess, at, panel.facing, [[0.102, -0.012], [0.102, 0.001], [0.097, 0.007], [0.088, 0.009], [0.078, 0.005], [0, 0.002]], 40);
  lathe(into.steel, at, panel.facing, [[0.073, 0], [0.073, 0.006], [0.068, 0.011], [0.06, 0.012], [0, 0.012]], 40);
  roundel(into.seal, panel.place([0, 0], 0.013), panel.facing, 0.045, 24);
  for (const point of oval(0, 0, 0.058, 0.058, 6)) roundel(into.gold, panel.place(point, 0.0145), panel.facing, 0.009, 12);
  finish(zone, into, mats, 'astromech-bay');
  lamp(zone, '#DDD6E4', 4.3, 5.3, [-7.28, 2.22, -9.56]);
  return at;
}

function lift(zone, mats) {
  const into = heaps('warm steel seal liner pale frost gold checkDark');
  const [x, z] = shaft.at;
  const top = 2.95;
  const travel = TARGET_LIFTS.droid.roof[1];
  const ringAt = (a, r, y) => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
  const stops = 56;
  const start = -Math.PI * 0.73;
  const span = Math.PI * 1.46;
  for (let i = 0; i < stops; i += 1) {
    const [a, b] = [start + i * span / stops, start + (i + 1) * span / stops];
    const [baseA, baseB] = [ringAt(a, shaft.r, -0.055), ringAt(b, shaft.r, -0.055)];
    const front = ringAt((a + b) / 2, shaft.r, 0);
    const toward = unit([x - front[0], 0, z - front[2]]);
    const [inA, inB] = [baseA, baseB].map((p) => unit([x - p[0], 0, z - p[2]]));
    quad(into.warm, [baseA, baseB, deck(flat(baseB), top), deck(flat(baseA), top)], toward, undefined, [inA, inB, inB, inA]);
    if (i % 4 === 0) {
      const rib = ringAt((a + b) / 2, shaft.r - 0.026, 0);
      const ribFace = wall(rib, unit(cross(UP, toward)), toward);
      plate(into.steel, ribFace, 0, (top + 0.16) / 2, 0.038, top - 0.16, 0.002);
      plate(into.frost, ribFace, 0, top - 0.31, 0.031, 0.53, 0.006);
      for (const y of [0.39, 1.14, 1.87]) roundel(into.seal, ribFace.place([0, y], 0.009), toward, 0.018, 16);
    }
  }
  roundel(into.checkDark, [x, -0.012, z], UP, shaft.r, 32);
  const ceiling = oval(x, z, shaft.r, shaft.r, 64);
  const skylight = oval(x, z, 0.57, 0.57, 64);
  pierced(into.seal, { facing: DOWN, place: ([lx, lz]) => [lx, top, lz] }, ceiling, [skylight]);
  roundel(into.frost, [x, top + 0.12, z], DOWN, 0.58, 32);
  finish(zone, into, mats, 'astromech-lift');
  lamp(zone, '#FFE3C7', 4.2, 4.0, [x, 2.60, z]);

  const platform = new THREE.Group();
  platform.name = 'naboo-astromech-platform';
  platform.position.set(x, 0, z);
  zone.add(platform);
  const moving = heaps('steel seal pale checkDark gold');
  lathe(moving.steel, [0, 0, 0], UP, [[0.556, -0.072], [0.583, -0.035], [0.583, 0.014], [0.565, 0.026]], 32);
  roundel(moving.seal, [0, 0.024, 0], UP, 0.56, 32);
  roundel(moving.pale, [0, 0.026, 0], UP, 0.446, 32);
  roundel(moving.checkDark, [0, 0.029, 0], UP, 0.428, 32);
  for (let i = 0; i < 8; i += 1) {
    const a = i * TAU / 8;
    roundel(moving.gold, [Math.cos(a) * 0.519, 0.027, Math.sin(a) * 0.519], UP, 0.016, 14);
  }
  finish(platform, moving, mats, 'lift-platform');
  return { platform, travel, want: false, raised: 0, last: null };
}

export function build({ zones }) {
  const mats = finishes();
  lobby(zones.passage, mats);
  corridor(zones.corridor, mats);
  const telltales = storage(zones.storage, mats);
  const at = bay(zones.astromech, mats);
  const movement = lift(zones['droid-lift'], mats);
  hitBox(zones.astromech, liftPart, 0.2, 0.28, 0.33, ...at);
  return { telltales, movement };
}

export const controls = [{
  id: liftControl, part: liftPart, kind: 'lift', label: 'Droid elevator: raise the empty platform', seconds: 2.6,
  tip: (own) => own?.movement.want ? 'Droid elevator: lower the platform' : 'Droid elevator: raise the empty platform',
  move: (_, own, state) => { if (own?.movement) own.movement.want = state.on; },
}];

export function idle(t, own, drive = {}) {
  if (!own?.movement) return;
  for (const [i, telltale] of own.telltales.entries()) {
    telltale.material.color.set(blink(t, drive.cloister, i * 0.5) ? '#FF6461' : '#72393D');
  }
  const moving = own.movement;
  const dt = moving.last === null ? 0 : Math.max(0, Math.min(0.1, t - moving.last));
  moving.last = t;
  moving.raised = clamp(moving.raised + (moving.want ? dt : -dt) / 2.6);
  moving.platform.position.y = moving.travel * ease(moving.raised);
}
