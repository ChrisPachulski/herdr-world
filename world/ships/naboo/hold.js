// Main hold, round worktable and open hyperdrive access (The Phantom Menace frames 33–38, 41).
// The lift casing meets the moving car in cockpit.js. The ramp well and corridor meet their
// adjoining parts at the dimensions in plan.js. Static fittings share one heap per finish.
import { THREE, std, sign } from '../../../storyboard/rig.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';
import { RAMP_ROOM, RAMP_WAY, TARGET_AREAS, TARGET_DOORWAYS, TARGET_FITTINGS, THRESHOLD } from './plan.js';
import { bin, quad, block, cube, rod, mesh, hitBox, unit, painted, smoothPanel, fabric, GLOWS, roundHead, openWall, roundel } from './kit.js';

const TAU = Math.PI * 2;
const FIT = TARGET_FITTINGS.hold;
const [HOLD_AREA, HYPER_AREA] = TARGET_AREAS.hold;
const [deck] = HOLD_AREA.shapes;
const W = deck.half[0];
const ROOF = FIT.roof;
const COVE = 2.24;
const SWEEP = 0.9;
const EDGE = W - SWEEP;
const BRIDGE = TARGET_DOORWAYS.cockpit[0];
const AFT = BRIDGE.at[2];
const FORE = deck.at[1] + deck.half[1];
const CLEAR = 0.30;

const [RAMP_X] = THRESHOLD.room;
const WELL = RAMP_WAY.slot.half[0];
const WELL_FORE = RAMP_WAY.slot.at[1] + RAMP_WAY.slot.half[1];
const LEFT = RAMP_X - WELL;
const RIGHT = RAMP_X + WELL;
const LANDING_END = AFT + 0.82;
const { guard: GUARD } = RAMP_WAY;

const fromDoor = ({ at: [x, , z], span: [wide, high] }) => ({ x, z, half: wide / 2, high });
const ARCH = fromDoor(TARGET_DOORWAYS.corridor.find(({ id }) => id === 'hold-corridor'));
const ACCESS = fromDoor(TARGET_DOORWAYS.hold.find(({ id }) => id === 'hold-hyperdrive'));
const LIFT_DOOR = fromDoor(TARGET_DOORWAYS.hold.find(({ id }) => id === 'hold-lift'));
const CLOSET = FIT.closet;
const BAY_AT = [ACCESS.x - 1.35, ACCESS.z];
const BAY_BACK = ACCESS.x - 2.7;
const BAY_FACE = ACCESS.x - 0.14;
const BAY_SIDE = [ACCESS.z - 1.34, ACCESS.z + 1.05];
const HATCH = { at: [BAY_AT[0] + 0.08, BAY_AT[1]], half: [0.46, 0.60] };
const TABLE = { ...FIT.table, at: [-2.34, 7.62] };                  // its rim just clear of the rail round the ramp's well, and off the way in from the corridor's arch
const TABLE_SEATS = [[-2.36, 8.91, -Math.PI / 2], [-2.37, 6.34, Math.PI / 2]];
const DESKS = { depth: 0.76, top: 0.77, from: 3.35, to: 6.29 };
const SEATS = [[2.47, 4.1], [2.47, 5.54]];
const DESK_SEAT = { eye: [2.48, 1.15, 5.54], look: [3.55, 1.27, 5.54], stand: [1.79, 0, 5.54] };
const ARM = { root: [3.12, 2.32, 6.49], reach: 0.33 };
const PIPES = { y: [2.30, 2.45], from: 3.05, to: 6.55 };
const SERVICE = { at: [BAY_FACE - 0.36, 0.31, BAY_SIDE[0] + 0.39], travel: 0.72 };
const SECONDS = 2.2;
const RIBS = [AFT + 0.34, 4.92, 8.4, FORE - 0.36];
const JAMBS = [DESKS.from - 0.12, DESKS.to + 0.12];
const RACK_Z = 8.6;
const DORMERS = [
  { ...ACCESS, from: ACCESS.z - ACCESS.half - 0.1, to: ACCESS.z + ACCESS.half + 0.1, depth: ACCESS.x - BAY_FACE },
  { ...ARCH, from: ARCH.z - ARCH.half - 0.08, to: ARCH.z + ARCH.half + 0.08, depth: 0.13 },
];

const rect = (at, half) => ({ kind: 'rect', at, half, y: 0 });
const bounds = (x0, x1, z0, z1) => rect([(x0 + x1) / 2, (z0 + z1) / 2], [(x1 - x0) / 2, (z1 - z0) / 2]);

// Leave room for the seated eye while stopping feet around the chair.
const chairBlocks = ([x, , z]) => {
  const [[cx, cz], r, gap] = [SEATS[1], 0.41, 0.025];
  return [
    bounds(cx - r, cx + r, cz - r, z - gap),
    bounds(cx - r, cx + r, z + gap, cz + r),
    bounds(cx - r, x - gap, z - gap, z + gap),
    bounds(x + gap, cx + r, z - gap, z + gap),
  ];
};
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

///////////////
// The plan
///////////////

export const AREAS = [
  {
    ...HOLD_AREA,
    spawn: { at: [-2.9, 0, 5.6], facing: 0 },
    shapes: [
      {
        ...bounds(-W + CLEAR, W - CLEAR, AFT + 0.41, FORE - CLEAR),
        holes: [
          bounds(RAMP_X - RAMP_WAY.half, RAMP_X + RAMP_WAY.half, AFT, LANDING_END),
          bounds(LEFT - 0.21, RIGHT + 0.21, LANDING_END, GUARD.end + 0.04 + CLEAR),
        ],
      },
      bounds(-W - 0.30, -W + 0.32, ARCH.z - ARCH.half + CLEAR, ARCH.z + ARCH.half - CLEAR),
    ],
    blocks: [
      bounds(W - DESKS.depth - 0.06, W, DESKS.from - 0.31, DESKS.to + 0.4),
      { at: SEATS[0], r: 0.39 },
      ...chairBlocks(DESK_SEAT.eye),
      { at: TABLE.at, r: TABLE.r + 0.06 },
      ...TABLE_SEATS.map(([x, z]) => ({ at: [x, z], r: 0.405 })),
      bounds(W - 0.57, W, RACK_Z - 1.04, RACK_Z + 1.04),
      bounds(-W, LIFT_DOOR.x + 0.18, LIFT_DOOR.z - 0.94, LIFT_DOOR.z - 0.26),
      bounds(-W, LIFT_DOOR.x + 0.18, LIFT_DOOR.z + 0.26, LIFT_DOOR.z + 0.94),
    ],
    anchors: {
      desks: { at: [1.79, 0, 4.9], facing: -Math.PI / 2 },
      closet: { at: [-1.86, 0, LIFT_DOOR.z], facing: Math.PI / 2 },
      corridor: { at: [-3.23, 0, ARCH.z], facing: Math.PI / 2 },
      table: { at: [-3.25, 0, 6.75], facing: -2.33 },
    },
  },
  {
    ...HYPER_AREA,
    spawn: { at: [ACCESS.x - 0.42, 0, ACCESS.z], facing: Math.PI / 2 },
    shapes: [bounds(BAY_BACK + 0.78, -W + 0.39, ACCESS.z - 0.39, ACCESS.z + 0.42)],
    anchors: { generator: { at: [-W - 0.29, 0, ACCESS.z], facing: 0.22 } },
  },
];
export const DOORWAYS = TARGET_DOORWAYS.hold.filter(({ id }) => id === 'hold-hyperdrive');

///////////////
// Shapes the kit has not got
///////////////

// One flat triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const flip = dot(n, facing) < 0;
  const corners = flip ? [a, c, b] : [a, b, c];
  const normal = flip ? n.map((v) => -v) : n;
  for (const corner of corners) {
    into.position.push(...corner);
    into.normal.push(...normal);
    into.uv.push(0, 0);
  }
}

function annulus(into, c, r0, r1, up, sides = 64) {
  for (let k = 0; k < sides; k += 1) {
    const p = (i, r) => {
      const t = (i / sides) * TAU;
      return [c[0] + r * Math.cos(t), c[1], c[2] + r * Math.sin(t)];
    };
    quad(into, [p(k, r0), p(k + 1, r0), p(k + 1, r1), p(k, r1)], [0, up, 0]);
  }
}

// A profile with its corners eased: each sharp turn becomes a short curve, `most` metres either side
// of the corner and never past a third of the piece it is cut from.
function eased(profile, most) {
  return profile.flatMap((p, i) => {
    if (i === 0 || i === profile.length - 1) return [p];
    const [a, b] = [profile[i - 1], profile[i + 1]];
    const [la, lb] = [a, b].map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]));
    const [ua, ub] = [[a, la], [b, lb]].map(([q, l]) => [(q[0] - p[0]) / l, (q[1] - p[1]) / l]);
    if (ua[0] * ub[0] + ua[1] * ub[1] < -0.94) return [p];
    const cut = Math.min(most, la / 3, lb / 3);
    const [start, end] = [ua, ub].map((u) => [p[0] + cut * u[0], p[1] + cut * u[1]]);
    return [start, [0, 1].map((k) => (start[k] + end[k]) / 4 + p[k] / 2), end];
  });
}

// The way each end of each piece of a profile looks: `side` gives a piece's own way, and pieces that
// turn gently into each other share theirs, the longer piece counting for more.
function looks(profile, side) {
  const own = profile.slice(1).map((q, i) => ({ n: unit([...side(profile[i], q), 0]), long: Math.hypot(q[0] - profile[i][0], q[1] - profile[i][1]) }));
  const shared = (i, j) => {
    const [a, b] = [own[i], own[j]];
    if (!b || dot(a.n, b.n) < 0.6) return a.n;
    return unit([0, 1, 2].map((k) => a.n[k] * a.long + b.n[k] * b.long));
  };
  return own.map((_, i) => [shared(i, i - 1), shared(i, i + 1)]);
}

// A turned rim or pedestal. The profile is written from bottom to top as [height, radius]; its
// corners are eased and its curve is lit as a curve.
function turned(into, [x, y, z], profile, asked = 36, ease = 0.012) {
  const turns = eased(profile, ease);
  const widest = Math.max(...profile.map(([, r]) => r));
  const sides = Math.max(asked, widest >= 0.4 ? 72 : widest >= 0.15 ? 36 : 20);
  const ways = looks(turns, ([a, ra], [b, rb]) => [b - a, ra - rb]);
  for (const [i, [low, high]] of ways.entries()) {
    const [[a, ra], [b, rb]] = [turns[i], turns[i + 1]];
    for (let k = 0; k < sides; k += 1) {
      const angle = (step) => step / sides * TAU;
      const at = (step, h, r) => [x + r * Math.cos(angle(step)), y + h, z + r * Math.sin(angle(step))];
      const normal = (step, [out, up]) => [out * Math.cos(angle(step)), up, out * Math.sin(angle(step))];
      quad(into, [at(k, a, ra), at(k + 1, a, ra), at(k + 1, b, rb), at(k, b, rb)],
        normal(k + 0.5, low), undefined, [normal(k, low), normal(k + 1, low), normal(k + 1, high), normal(k, high)]);
    }
  }
}

function cylinder(into, [x, y, z], height, radius, sides = 20) {
  const lip = Math.min(radius * 0.2, height * 0.3, 0.006);
  turned(into, [x, y, z], [[0, radius], [height - lip, radius], [height, radius - lip]], sides);
  roundel(into, [x, y + height, z], [0, 1, 0], radius - lip, sides);
}

// A round bar or bolster from a to b with closed ends, their edges rolled over by `lip`.
function capped(into, a, b, radius, lip = radius * 0.3, sides = 20) {
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  const long = Math.hypot(...sub(b, a));
  // Each ring: how far along, how wide, and its normal's share along the axis and outward.
  const turn = [0, 0.5, 1].map((k) => k * Math.PI / 2);
  const rings = [
    ...turn.map((t) => [lip * (1 - Math.sin(t)), radius - lip * (1 - Math.cos(t)), -Math.sin(t), Math.cos(t)]).reverse(),
    ...turn.map((t) => [long - lip * (1 - Math.sin(t)), radius - lip * (1 - Math.cos(t)), Math.sin(t), Math.cos(t)]),
  ];
  const out = (k) => [0, 1, 2].map((d) => Math.cos(k / sides * TAU) * side[d] + Math.sin(k / sides * TAU) * up[d]);
  const at = ([far, wide], o) => a.map((v, d) => v + far * axis[d] + wide * o[d]);
  const normal = ([, , along, outward], o) => o.map((v, d) => outward * v + along * axis[d]);
  for (let k = 0; k < sides; k += 1) {
    const [o, q] = [out(k), out(k + 1)];
    for (let i = 1; i < rings.length; i += 1) {
      const [r, t] = [rings[i - 1], rings[i]];
      const normals = [normal(r, o), normal(t, o), normal(t, q), normal(r, q)];
      quad(into, [at(r, o), at(t, o), at(t, q), at(r, q)], [0, 1, 2].map((d) => normals.reduce((sum, n) => sum + n[d], 0)), undefined, normals);
    }
  }
  roundel(into, a, axis.map((v) => -v), radius - lip, sides);
  roundel(into, b, axis, radius - lip, sides);
}

// A ball, to close the bend where two round bars meet.
function ball(into, c, r, sides = 12) {
  const rings = sides / 2;
  const look = (i, k) => {
    const [a, b] = [(i / rings) * Math.PI, (k / sides) * TAU];
    return [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
  };
  const corner = (n) => {
    into.position.push(...c.map((v, d) => v + r * n[d]));
    into.normal.push(...n);
    into.uv.push(0, 0);
  };
  for (let i = 0; i < rings; i += 1) {
    for (let k = 0; k < sides; k += 1) {
      const [p, q, s, t] = [look(i, k), look(i, k + 1), look(i + 1, k + 1), look(i + 1, k)];
      if (i > 0) [p, q, s].forEach(corner);
      if (i < rings - 1) [p, s, t].forEach(corner);
    }
  }
}

// A moulded or padded box about `c`, its edges and corners rounded to `radius`; `u` and `v` the ways
// its width and its height run.
function soft(into, [w, h, d], radius, c, steps = 2, u = [1, 0, 0], v = [0, 1, 0]) {
  const axes = [u, v, cross(u, v)];
  const { position, normal } = roundedBox(w, h, d, radius, steps).attributes;
  const turn = (from, i) => [0, 1, 2].map((k) => from.getX(i) * axes[0][k] + from.getY(i) * axes[1][k] + from.getZ(i) * axes[2][k]);
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(...turn(position, i).map((value, k) => value + c[k]));
    into.normal.push(...turn(normal, i));
    into.uv.push(0, 0);
  }
}

// The outline of a moulding cut across, `wide` by `proud`, its two outer edges rolled over: each
// point as [across, out], with the way it looks.
function section(wide, proud, most = 0.024) {
  const r = Math.min(most, wide * 0.35, proud * 0.45);
  const steps = r < 0.01 ? 1 : 3;
  const edge = (x, from) => Array.from({ length: steps + 1 }, (_, i) => {
    const a = from - (i / steps) * (Math.PI / 2);
    return [[x + r * Math.cos(a), proud - r + r * Math.sin(a)], [Math.cos(a), Math.sin(a)]];
  });
  return [[[0, 0], [-1, 0]], ...edge(r, Math.PI), ...edge(wide - r, Math.PI / 2), [[wide, 0], [1, 0]]];
}

// A moulding carried along its stations, each { at, across, out, cut } with `cut` the section there,
// and `look` where its face leans away from `out`.
function moulding(into, stations) {
  const point = ({ at, across, out, cut }, k) => at.map((v, d) => v + cut[k][0][0] * across[d] + cut[k][0][1] * out[d]);
  const normal = ({ across, out, look = out, cut }, k) => unit([0, 1, 2].map((d) => cut[k][1][0] * across[d] + cut[k][1][1] * look[d]));
  for (let i = 1; i < stations.length; i += 1) {
    const [a, b] = [stations[i - 1], stations[i]];
    for (let k = 1; k < a.cut.length; k += 1) {
      const normals = [normal(a, k - 1), normal(b, k - 1), normal(b, k), normal(a, k)];
      quad(into, [point(a, k - 1), point(b, k - 1), point(b, k), point(a, k)], [0, 1, 2].map((d) => normals.reduce((sum, n) => sum + n[d], 0)), undefined, normals);
    }
  }
}

// A flat plate of any outline, cut `thick` deep: the outline as [u, v] about `o`, across `u` and up
// `v`, its face toward `n`; the face's picture spread over the outline's box, and its edges, eased
// where the plate is stout enough to show them.
function plate(into, outline, o, u, v, n, thick, holes = []) {
  const place = ([a, b], back = 0) => [0, 1, 2].map((d) => o[d] + a * u[d] + b * v[d] - back * n[d]);
  const contourOf = (points, clockwise) => {
    const contour = points.map(([x, y]) => new THREE.Vector2(x, y));
    return THREE.ShapeUtils.isClockWise(contour) === clockwise ? contour : contour.reverse();
  };
  const contour = contourOf(outline, false);
  const voids = holes.map((shape) => contourOf(shape, true));
  const lip = thick < 0.03 ? 0 : Math.min(0.009, thick * 0.22);
  // Round each rim: the way each edge looks, the way each corner does from the edge before it and the
  // edge after, and the corner drawn in by the lip.
  const rims = [contour, ...voids].map((rim) => {
    const count = rim.length;
    const ways = rim.map((p, i) => {
      const q = rim[(i + 1) % count];
      const long = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      return [(q.y - p.y) / long, (p.x - q.x) / long];
    });
    return rim.map((p, i) => {
      const [a, b] = [ways[(i + count - 1) % count], ways[i]];
      const along = a[0] * b[0] + a[1] * b[1];
      const mean = [a[0] + b[0], a[1] + b[1]];
      const pull = lip / Math.max(0.4, 1 + along);
      return { p, inner: new THREE.Vector2(p.x - pull * mean[0], p.y - pull * mean[1]), before: along > 0.8 ? mean : a, after: along > 0.8 ? mean : b };
    });
  });
  const [face, ...cuts] = rims.map((rim) => rim.map(({ inner }) => inner));
  const vertices = [...face, ...cuts.flat()];
  const xs = contour.map((p) => p.x);
  const ys = contour.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  for (const corners of THREE.ShapeUtils.triangulateShape(face, cuts)) {
    const at = corners.map((i) => place([vertices[i].x, vertices[i].y]));
    const way = unit(cross(sub(at[1], at[0]), sub(at[2], at[0])));
    for (const k of dot(way, n) >= 0 ? [0, 1, 2] : [0, 2, 1]) {
      into.position.push(...at[k]);
      into.normal.push(...n);
      into.uv.push((vertices[corners[k]].x - x0) / (x1 - x0), (vertices[corners[k]].y - y0) / (y1 - y0));
    }
  }
  const look = ([a, b]) => unit([0, 1, 2].map((d) => a * u[d] + b * v[d]));
  for (const rim of rims) {
    for (const [i, from] of rim.entries()) {
      const to = rim[(i + 1) % rim.length];
      const [a, b] = [look(from.after), look(to.before)];
      const out = [0, 1, 2].map((d) => a[d] + b[d]);
      const [p, q] = [from.p, to.p].map(({ x, y }) => [x, y]);
      quad(into, [place(p, lip), place(q, lip), place(q, thick), place(p, thick)], out, undefined, [a, b, b, a]);
      if (lip) quad(into, [place(from.inner.toArray()), place(to.inner.toArray()), place(q, lip), place(p, lip)], n.map((k, d) => k + out[d]), undefined, [n, n, b, a]);
    }
  }
}

// The moulded frame round a round-headed opening, standing `proud` of its wall: its face, its outer
// edge and its inner edge, `width` wide, the edges rolled over. `at`, `along` and `facing` as openWall
// has them.
function band(into, { at, along, facing, half, high, width, proud, sides = 64 }) {
  const spring = high - half;
  const cut = section(width, proud);
  moulding(into, roundHead(half, high, sides).map(([u, v]) => {
    const [x, y] = v > spring ? [u / half, (v - spring) / half] : [Math.sign(u), 0];
    return { at: at.map((k, d) => k + u * along[d] + (d === 1 ? v : 0)), across: [0, 1, 2].map((d) => x * along[d] + (d === 1 ? y : 0)), out: facing, cut };
  }));
}

///////////////
// Painters
///////////////

// One angular white housing plate (34): white, its own inset outline cut on the slant, fine panel
// lines, a red pinstripe and a few small dark ports.
function housingPlate(pen, w, h) {
  pen.fillStyle = '#E7E6E1';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(70, 72, 78, 0.75)';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(w * 0.12, h * 0.1);
  pen.lineTo(w * 0.7, h * 0.1);
  pen.lineTo(w * 0.88, h * 0.3);
  pen.lineTo(w * 0.88, h * 0.9);
  pen.lineTo(w * 0.3, h * 0.9);
  pen.lineTo(w * 0.12, h * 0.7);
  pen.closePath();
  pen.stroke();
  pen.strokeStyle = 'rgba(70, 72, 78, 0.4)';
  pen.lineWidth = 2;
  for (const y of [0.35, 0.55]) {
    pen.beginPath();
    pen.moveTo(w * 0.2, h * y);
    pen.lineTo(w * 0.8, h * y);
    pen.stroke();
  }
  pen.strokeStyle = '#B33A36';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(w * 0.2, h * 0.8);
  pen.lineTo(w * 0.62, h * 0.8);
  pen.lineTo(w * 0.72, h * 0.7);
  pen.stroke();
  pen.fillStyle = '#2A2C31';
  for (const [x, y] of [[0.24, 0.2], [0.3, 0.2], [0.74, 0.62]]) pen.fillRect(w * x, h * y, w * 0.04, h * 0.05);
}

// Recesses and legends on a single instrument panel. Physical bezels, switches and lamps sit
// over this painted face. Light falls off at the corners under the console's two cove strips.
function consoleFace(pen, w, h) {
  const shade = pen.createLinearGradient(0, 0, w, h);
  shade.addColorStop(0, '#ACADB3');
  shade.addColorStop(0.5, '#D8D4D3');
  shade.addColorStop(1, '#A6A2A7');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  pen.lineWidth = 2;
  for (const [x, y, wide, high] of [[0.07, 0.05, 0.24, 0.85], [0.35, 0.1, 0.34, 0.82], [0.73, 0.05, 0.2, 0.85]]) {
    pen.strokeStyle = '#8E8990';
    pen.strokeRect(w * x, h * y, w * wide, h * high);
    pen.strokeStyle = '#EBE5DF';
    pen.strokeRect(w * x + 2, h * y + 2, w * wide - 4, h * high - 4);
  }
  for (const [x, y, label] of [[0.12, 0.52, 'SYNC'], [0.4, 0.67, 'DRIVE MONITOR'], [0.77, 0.52, 'BUS']]) {
    pen.font = '600 9px sans-serif';
    pen.fillStyle = '#4C464E';
    pen.fillText(label, w * x, h * y, w * 0.21);
    for (let i = 0; i < 4; i += 1) pen.fillRect(w * x, h * (y + 0.052 + 0.035 * i), w * (0.045 + 0.013 * (i % 3)), 1.5);
  }
}

// A desk's small screen (33): a dark face with an orange trace over a grid, in a silver rim.
function deskScreen(pen, w, h) {
  pen.fillStyle = '#120C0A';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(255, 138, 42, 0.35)';
  pen.lineWidth = 1;
  for (let i = 1; i < 6; i += 1) {
    pen.beginPath();
    pen.moveTo((w * i) / 6, 0);
    pen.lineTo((w * i) / 6, h);
    pen.stroke();
  }
  pen.strokeStyle = '#FF8A2A';
  pen.lineWidth = 3;
  pen.beginPath();
  for (let i = 0; i <= 24; i += 1) {
    const x = (i / 24) * w;
    const y = h * (0.55 - 0.3 * Math.sin(i * 0.5) * Math.cos(i * 0.17));
    if (i) pen.lineTo(x, y);
    else pen.moveTo(x, y);
  }
  pen.stroke();
  pen.strokeStyle = '#C9CDD2';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
}

function tabletopFinish(pen, w, h) {
  const finish = pen.createLinearGradient(0, 0, w * 0.82, h);
  finish.addColorStop(0, '#35333A');
  finish.addColorStop(0.44, '#48474D');
  finish.addColorStop(1, '#393B45');
  pen.fillStyle = finish;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 1800; i += 1) {
    pen.fillStyle = i % 4 ? 'rgba(211, 212, 223, 0.045)' : 'rgba(10, 9, 14, 0.09)';
    pen.fillRect((i * 811) % w, (i * i * 79 + i * 61) % h, 1 + i % 3, 1);
  }
}

///////////////
// The shell
///////////////

// The cove's profile on side s from the top of the wall (a = 0) to the ceiling (a = PI / 2): its
// points, and their normals toward the room.
const BEND = Array.from({ length: 17 }, (_, k) => (k / 16) * (Math.PI / 2));
const coveAt = (s, a) => [s * (EDGE + SWEEP * Math.cos(a)), COVE + (ROOF - COVE) * Math.sin(a)];
const coveNormal = (s, a) => unit([-s * (ROOF - COVE) * Math.cos(a), -SWEEP * Math.sin(a), 0]);

// The slate deck follows the ramp well and meets the corridor and cockpit sills. It stays open over
// the ramp as far as the doorway: the eye walking the ramp goes down through its level.
function floor(f) {
  const flat = (a, b, c, d) => quad(f.slate, [[a, 0, c], [b, 0, c], [b, 0, d], [a, 0, d]], [0, 1, 0]);
  flat(-W, LEFT, AFT, FORE);
  flat(RIGHT, W, AFT, FORE);
  flat(LEFT, RAMP_X - RAMP_WAY.half, AFT, LANDING_END);
  flat(RAMP_X + RAMP_WAY.half, RIGHT, AFT, LANDING_END);
  flat(LEFT, RIGHT, RAMP_WAY.head - 0.21, RAMP_WAY.head + 0.006);
  flat(LEFT, RIGHT, GUARD.end, FORE);
  flat(-W - 0.30, -W, ARCH.z - ARCH.half, ARCH.z + ARCH.half);
  for (const s of [-1, 1]) {
    const x = RAMP_X + s * (WELL + 0.21);
    cube(f.inlay, 0.027, 0.003, WELL_FORE - LANDING_END - 0.12, x, 0.004, (WELL_FORE + LANDING_END) / 2);
  }
}

// The side walls and their coves; the starboard wall stands straight to the ceiling round its two
// openings, the coves closed off either side, each opening in a moulded frame; the ceiling between.
function walls(f) {
  const spans = { 1: [[AFT, FORE]], [-1]: [] };
  let from = AFT;
  for (const d of DORMERS) {
    spans[-1].push([from, d.from]);
    from = d.to;
  }
  spans[-1].push([from, FORE]);
  for (const s of [-1, 1]) {
    for (const [a, b] of spans[s]) {
      quad(f.wall, [[s * W, 0, a], [s * W, 0, b], [s * W, COVE, b], [s * W, COVE, a]], [-s, 0, 0]);
      for (let k = 0; k < BEND.length - 1; k += 1) {
        const [p, q] = [BEND[k], BEND[k + 1]];
        const [x0, y0] = coveAt(s, p);
        const [x1, y1] = coveAt(s, q);
        quad(f.cove, [[x0, y0, a], [x0, y0, b], [x1, y1, b], [x1, y1, a]], coveNormal(s, (p + q) / 2), undefined, [coveNormal(s, p), coveNormal(s, p), coveNormal(s, q), coveNormal(s, q)]);
      }
      cube(f.dark, 0.02, 0.1, b - a, s * (W - 0.01), 0.05, (a + b) / 2, [s > 0 ? '+u' : '-u']);
    }
  }
  for (const d of DORMERS) {
    openWall(f.wall, { at: [-W, 0, d.z], along: [0, 0, 1], facing: [1, 0, 0], half: d.half, high: d.high, from: d.from - d.z, to: d.to - d.z, top: ROOF, depth: d.depth });
    for (const [z, face] of [[d.from, [0, 0, 1]], [d.to, [0, 0, -1]]]) {
      for (let k = 0; k < BEND.length - 1; k += 1) {
        const [x0, y0] = coveAt(-1, BEND[k]);
        const [x1, y1] = coveAt(-1, BEND[k + 1]);
        tri(f.cove, [-W, ROOF, z], [x0, y0, z], [x1, y1, z], face);
      }
    }
    quad(f.cove, [[-W, ROOF, d.from], [-EDGE, ROOF, d.from], [-EDGE, ROOF, d.to], [-W, ROOF, d.to]], [0, -1, 0]);
    band(f.white, { at: [-W, 0, d.z], along: [0, 0, 1], facing: [1, 0, 0], half: d.half, high: d.high, width: 0.16, proud: 0.08 });
  }
  quad(f.cove, [[-EDGE, ROOF, AFT], [EDGE, ROOF, AFT], [EDGE, ROOF, FORE], [-EDGE, ROOF, FORE]], [0, -1, 0]);
}

// A white rib up a side wall and over its cove, at z (the beam across the ceiling is laid in build).
function rib(f, s, z) {
  const half = 0.08;
  const points = [[s * W, 0, [-s, 0, 0]], [s * W, COVE, [-s, 0, 0]], ...BEND.slice(1).map((a) => [...coveAt(s, a), coveNormal(s, a)])];
  const cut = section(2 * half, 0.06, 0.02);
  moulding(f.white, points.map(([x, y, out]) => ({ at: [x, y, z - half], across: [0, 0, 1], out, cut })));
}

// The car's lamp reads through the layered surround and the collar above its curved leaf.
function closetTrim(closet) {
  const [x, z] = CLOSET.at;
  const reveal = { at: [LIFT_DOOR.x + 0.02, 0, z], along: [0, 0, 1], facing: [1, 0, 0], half: 0.46, high: 2.26 };
  band(closet.dark, { ...reveal, width: 0.045, proud: 0.02 });
  band(closet.pale, { ...reveal, half: 0.505, high: 2.305, width: 0.11, proud: 0.061 });
  band(closet.silver, { ...reveal, half: 0.508, high: 2.308, width: 0.015, proud: 0.064 });
  const r = CLOSET.r + 0.1;
  turned(closet.pale, [x, 0, z], [[2.39, r - 0.028], [2.47, r + 0.056], [2.58, r + 0.09], [2.67, r + 0.07]]);
  turned(closet.lampWhite, [x, 0, z], [[2.52, r + 0.075], [2.556, r + 0.088]]);
  annulus(closet.silver, [x, 0.008, z], r - 0.035, r + 0.022, 1);
}

function ends(f) {
  const [wide, high] = BRIDGE.span;
  const arch = { at: [0, 0, AFT], along: [1, 0, 0], facing: [0, 0, 1], half: wide / 2 + 0.32, high: high + 0.15 };
  openWall(f.wall, { ...arch, from: -W, to: W, top: ROOF, depth: 0.054 });
  band(f.pale, { ...arch, width: 0.11, proud: 0.072 });
  const quarters = { at: [0, 0, FORE], along: [1, 0, 0], facing: [0, 0, -1], half: 0.71, high: 2.36 };
  openWall(f.wall, { ...quarters, from: -W, to: W, top: ROOF, depth: 0.08 });
  band(f.pale, { ...quarters, width: 0.14, proud: 0.067 });
  plate(f.plates, roundHead(quarters.half, quarters.high), [0, 0, FORE + 0.03], quarters.along, [0, 1, 0], quarters.facing, 0.04);
  for (const s of [-1, 1]) {
    cube(f.dark, 0.022, 1.11, 0.028, 0.25 * s, 0.90, FORE + 0.008);
    cube(f.silver, 0.045, 0.24, 0.046, 0.49 * s, 0.945, FORE - 0.01);
  }
}

// The ceiling's lamp disc over the middle (31): a broad lit disc under a drum hung a little below
// the ceiling, a silver ring round it; the slot lamps high in the coves between the ribs, each a moulded lens in a white bezel; and dark
// louvred vents in white surrounds on the walls.
function fittings(f) {
  const [x, z] = TABLE.at;
  turned(f.pale, [x, 0, z], [[2.52, 0.59], [2.56, 0.72], [2.71, 1.11], [2.84, 1.31], [ROOF, 1.36]]);
  turned(f.silver, [x, 0, z], [[2.5, 0.54], [2.51, 0.67], [2.55, 0.74]]);
  annulus(f.pale, [x, 2.506, z], 0.48, 0.66, -1);
  roundel(f.lampWhite, [x, 2.503, z], [0, -1, 0], 0.48, 64);
  const a = 0.42;
  for (const s of [-1, 1]) {
    const [cx, cy] = coveAt(s, a);
    const n = coveNormal(s, a);
    const tan = unit([-s * SWEEP * Math.sin(a), (ROOF - COVE) * Math.cos(a), 0]);
    const p = (out, zz) => [cx + n[0] * out, cy + n[1] * out, zz];
    const stops = [AFT, ...RIBS, FORE];
    for (let i = 0; i < stops.length - 1; i += 1) {
      const [z0, z1] = [stops[i] + 0.45, stops[i + 1] - 0.45];
      for (let z2 = z0; z2 + 0.6 <= z1; z2 += 1.05) {
        if (s < 0 && DORMERS.some((d) => z2 + 0.6 > d.from - 0.1 && z2 < d.to + 0.1)) continue;
        soft(f.white, [0.15, 0.022, 0.66], 0.01, p(0.006, z2 + 0.3), 1, tan, n);
        soft(f.lampWhite, [0.1, 0.02, 0.6], 0.009, p(0.014, z2 + 0.3), 1, tan, n);
      }
    }
  }
  for (const [s, zz] of [[-1, -0.3], [1, 1.6], [1, 3.1], [-1, 8.88]]) {
    const wx = s * (W - 0.012);
    const skip = [s > 0 ? '+u' : '-u'];
    cube(f.white, 0.02, 0.86, 0.36, wx, 1.75, zz, skip);
    cube(f.dark, 0.012, 0.72, 0.24, wx - s * 0.012, 1.75, zz, skip);
    for (let i = 0; i < 7; i += 1) cube(f.white, 0.02, 0.018, 0.24, wx - s * 0.02, 1.45 + i * 0.1, zz, skip);
  }
}

// The port-wall canopy has a warm continuous cove set behind narrow stepped polished trim.
function canopy(f) {
  const [from, to] = [DESKS.from - 0.24, DESKS.to + 0.93];
  const span = to - from;
  const center = (to + from) / 2;
  const profile = eased([[W, 2.31], [W - 0.54, 2.31], [W - 0.72, 2.36], [W - 1.03, 2.64], [W - 1.08, 2.75], [W - 1.08, ROOF]], 0.07);
  for (const [i, [a, b]] of looks(profile, ([x0, y0], [x1, y1]) => [y0 - y1, x1 - x0]).entries()) {
    const [[x0, y0], [x1, y1]] = profile.slice(i, i + 2);
    quad(f.cove, [[x0, y0, from], [x1, y1, from], [x1, y1, to], [x0, y0, to]], a, undefined, [a, b, b, a]);
  }
  for (const [z, s] of [[from, -1], [to, 1]]) {
    plate(f.cove, [...profile, [W, ROOF]], [0, 0, z], [1, 0, 0], [0, 1, 0], [0, 0, s], 0.016);
  }
  cube(f.silver, 0.032, 0.15, span, W - 1.083, 2.789, center);
  cube(f.dark, 0.026, 0.111, span - 0.08, W - 1.104, 2.791, center);
  for (let i = 0; i < 6; i += 1) {
    cube(f.lampStrip, 0.015, 0.074, span / 6 - 0.018, W - 1.12, 2.793, from + (i + 0.5) * span / 6);
  }
}

///////////////
// The port wall: the desks, the chairs, the screens, the pipes and the arm
///////////////

// A curved white jamb standing out from the port wall at z, bowing furthest out low down and leaning
// back to the wall under the cove (32).
function jamb(f, z) {
  const half = 0.07;
  const steps = 20;
  const bow = Math.PI / (COVE * 1.15);
  moulding(f.white, Array.from({ length: steps + 1 }, (_, i) => {
    const y = (i / steps) * COVE;
    return { at: [W, y, z - half], across: [0, 0, 1], out: [-1, 0, 0], look: unit([-1, -0.32 * bow * Math.cos(bow * y), 0]), cut: section(2 * half, 0.1 + 0.32 * Math.sin(bow * y), 0.022) };
  }));
}

// Each station is an alcove with a sloped equipment panel, recessed kneehole and a dark shelf.
function desk(f, zone, z0, z1) {
  const { top, depth } = DESKS;
  const front = W - depth;
  const z = (z0 + z1) / 2;
  const width = z1 - z0 - 0.07;
  cube(f.dark, depth - 0.04, 0.065, width, W - depth / 2 + 0.02, top - 0.032, z);
  cube(f.silver, 0.027, 0.018, width, front + 0.014, top - 0.014, z);
  cube(f.wall, 0.09, 0.56, width - 0.11, W - 0.19, 0.36, z);
  cube(f.dark, 0.1, 0.06, width - 0.08, W - 0.24, 0.032, z);
  for (const s of [-1, 1]) {
    const edge = z + s * (width / 2 - 0.035);
    plate(f.pale, [[0, 0], [0.09, 0], [0.22, 0.47], [0.06, top], [depth - 0.02, top], [depth - 0.02, 0]],
      [front, 0, edge], [1, 0, 0], [0, 1, 0], [0, 0, s], 0.047);
    cube(f.dark, 0.34, 0.025, 0.025, front + 0.18, top + 0.004, edge);
  }
  const bottom = [front + 0.16, top + 0.04, z];
  const slope = unit([0.44, 1.18, 0]);
  const normal = [-slope[1], slope[0], 0];
  const across = [0, 0, 1];
  const axes = [across, slope, normal];
  const at = (u, v, offset = 0) => bottom.map((value, i) => value + u * across[i] + v * slope[i] + offset * normal[i]);
  const panel = (material, u, v, w, h, proud = 0.015, thick = 0.023) =>
    block(material, at(u, v, proud), axes, [w / 2, h / 2, thick / 2], ['-w']);
  const picture = (name, draw, w, h, u, v, lift) => {
    const screen = sign(zone, w, h, draw, { ppm: 320, fog: false });
    screen.position.set(...at(u, v, lift));
    screen.lookAt(...at(u, v, lift + 1));
    screen.name = name;
  };

  panel(f.dark, 0, 0.64, width, 1.28, -0.046, 0.09);
  panel(f.console, 0, 0.65, width - 0.05, 1.21, 0, 0.03);
  picture('naboo-hold-console-face', consoleFace, width - 0.14, 1.12, 0, 0.65, 0.024);
  for (const v of [0.086, 1.215]) {
    panel(f.silver, 0, v, width - 0.08, 0.048, 0.026);
    panel(f.lampWhite, 0, v, width - 0.16, 0.025, 0.042, 0.006);
  }

  panel(f.silver, 0, 0.82, 0.46, 0.30, 0.039);
  panel(f.dark, 0, 0.82, 0.406, 0.249, 0.053);
  picture('naboo-hold-desk-screen', deskScreen, 0.38, 0.224, 0, 0.82, 0.066);
  for (const s of [-1, 1]) {
    const u = s * width * 0.34;
    panel(f.pale, u, 0.91, 0.21, 0.38, 0.038);
    panel(f.dark, u, 0.92, 0.16, 0.29, 0.052);
    for (let i = 0; i < 8; i += 1) panel(f.cove, u, 0.81 + i * 0.033, 0.153, 0.012, 0.068);
    for (const v of [0.39, 0.52]) {
      capped(f.dark, at(u, v, 0.023), at(u, v, 0.058), 0.039, 0.006);
      roundel(f.silver, at(u, v, 0.059), normal, 0.032, 12);
      panel(f.dark, u, v + 0.014, 0.005, 0.017, 0.062, 0.004);
    }
    for (let i = 0; i < 4; i += 1) panel(f.lampRed, u - 0.062 + i * 0.04, 0.335, 0.009, 0.014, 0.038, 0.01);
  }
  panel(f.dark, 0, 0.43, 0.46, 0.3, 0.039);
  panel(f.pale, 0, 0.43, 0.433, 0.275, 0.055);
  for (let row = 0; row < 4; row += 1) {
    for (let k = 0; k < 6; k += 1) {
      const u = (k - 2.5) * 0.066;
      const v = 0.33 + row * 0.06;
      panel(f.dark, u, v, 0.046, 0.038, 0.066);
      const key = row === 3 ? f.lampOrange : (row + k) % 4 === 0 ? f.lampGreen : f.console;
      panel(key, u, v, 0.031, 0.026, 0.086, 0.014);
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const u = s * (0.08 + i * 0.091);
      const v = 1.055 + (i % 2) * 0.025;
      panel(f.silver, u, v, 0.058, 0.022, 0.039);
      panel(f.dark, u + 0.005, v, 0.025, 0.008, 0.053, 0.004);
    }
  }

  const mic = [front + 0.08, top, z + width * 0.32];
  cylinder(f.dark, mic, 0.021, 0.055);
  const neck = [mic[0], top + 0.19, mic[2]];
  const head = [mic[0] - 0.085, top + 0.24, mic[2] - 0.02];
  rod(f.silver, [mic[0], top + 0.02, mic[2]], neck, 0.009, 8);
  rod(f.silver, neck, head, 0.009, 8);
  capped(f.dark, head, [head[0] - 0.06, head[1] + 0.02, head[2]], 0.021, 0.006);
  ball(f.silver, neck, 0.009, 10);
  roundel(f.lampRed, [head[0] - 0.062, head[1] + 0.0207, head[2]], [-1, 0.3, 0], 0.012);
  instrument(f, front + 0.17, top, z - width * 0.28);
}

// The metal test fixture on the lit shelf.
function instrument(f, x, y, z) {
  cube(f.dark, 0.14, 0.026, 0.22, x, y + 0.013, z);
  cube(f.silver, 0.10, 0.034, 0.16, x, y + 0.04, z);
  cylinder(f.dark, [x, y + 0.058, z], 0.046, 0.054);
  for (const dz of [-0.049, 0.049]) {
    cylinder(f.silver, [x, y + 0.09, z + dz], 0.09, 0.015);
    cylinder(f.dark, [x, y + 0.166, z + dz], 0.025, 0.021);
  }
  cylinder(f.silver, [x, y + 0.11, z], 0.117, 0.026);
  cylinder(f.silver, [x, y + 0.218, z], 0.026, 0.035);
  cube(f.lampRed, 0.004, 0.011, 0.036, x - 0.052, y + 0.04, z);
}

// A padded roll lying across the ship about `c`, `r` round and `half` either side, its ends closed.
function roll(into, c, r, half) {
  capped(into, [c[0], c[1], c[2] - half], [c[0], c[1], c[2] + half], r, r * 0.4);
}

// A black office chair at [x, z], facing the port wall (+x): five silver feet, a silver column, a
// black padded seat and a back of black padded rolls held in a silver strap at each side (32, 33).
function chair(f, [x, z], angle = 0) {
  const materials = [f.silver, f.dark, f.leather, f.pale];
  const starts = materials.map((heap) => heap.position.length);
  for (let k = 0; k < 5; k += 1) {
    const t = (k / 5) * TAU + 0.3;
    const tip = [x + 0.3 * Math.cos(t), 0.05, z + 0.3 * Math.sin(t)];
    rod(f.silver, [x, 0.09, z], tip, 0.014, 5);
    cube(f.dark, 0.05, 0.05, 0.05, tip[0], 0.025, tip[2]);
  }
  turned(f.pale, [x, 0, z], [[0.02, 0.22], [0.046, 0.22], [0.11, 0.142], [0.19, 0.069]]);
  rod(f.silver, [x, 0.08, z], [x, 0.42, z], 0.026, 8);
  capped(f.dark, [x, 0.4, z], [x, 0.44, z], 0.12, 0.01, 24);
  soft(f.leather, [0.44, 0.07, 0.46], 0.03, [x, 0.475, z], 3);
  roll(f.leather, [x + 0.22, 0.48, z], 0.045, 0.23);
  const lean = 0.2;
  for (const y of [0.62, 0.702, 0.784, 0.866]) roll(f.leather, [x - 0.25 - (y - 0.6) * Math.tan(lean), y, z], 0.043, 0.224);
  roll(f.leather, [x - 0.345, 1.035, z], 0.089, 0.232);
  for (const e of [-1, 1]) {
    const path = [[x + 0.24, 0.43], [x - 0.22, 0.43], [x - 0.27, 0.58], [x - 0.33, 0.86], [x - 0.36, 1.12]];
    for (let i = 0; i < path.length - 1; i += 1) {
      const [a, b] = [path[i], path[i + 1]];
      const d = unit([b[0] - a[0], b[1] - a[1], 0]);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      block(f.silver, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z + e * 0.245], [d, [-d[1], d[0], 0], [0, 0, 1]], [len / 2 + 0.01, 0.025, 0.008]);
    }
    const edge = z + e * 0.265;
    const arm = [[x - 0.23, 0.55, edge], [x - 0.08, 0.72, edge], [x + 0.17, 0.72, edge], [x + 0.24, 0.66, edge], [x + 0.15, 0.49, edge]];
    for (let i = 1; i < arm.length; i += 1) rod(f.silver, arm[i - 1], arm[i], 0.017, 10);
    for (const bend of arm.slice(1, -1)) ball(f.silver, bend, 0.017);
    soft(f.leather, [0.21, 0.034, 0.046], 0.015, [x + 0.044, 0.728, edge]);
  }
  if (angle === 0) return;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  for (const [index, heap] of materials.entries()) {
    for (let i = starts[index]; i < heap.position.length; i += 3) {
      const px = heap.position[i] - x;
      const pz = heap.position[i + 2] - z;
      heap.position[i] = x + c * px - s * pz;
      heap.position[i + 2] = z + s * px + c * pz;
      const [nx, , nz] = heap.normal.slice(i, i + 3);
      heap.normal[i] = c * nx - s * nz;
      heap.normal[i + 2] = s * nx + c * nz;
    }
  }
}

// The grey worktable has a broad tapered pedestal and a thin polished rim around the dark top.
function worktable(f) {
  const [x, z] = TABLE.at;
  const r = TABLE.r;
  const top = TABLE.high;
  // The rug is cut straight where it meets the kerb round the ramp's well.
  const from = [f.rug, f.inlay].map(({ position }) => position.length);
  roundel(f.rug, [x, 0.009, z - 0.12], [0, 1, 0], 1.24, 72);
  annulus(f.inlay, [x, 0.011, z - 0.12], 1.22, 1.24, 1, 72);
  for (const [i, { position }] of [f.rug, f.inlay].entries()) {
    for (let k = from[i]; k < position.length; k += 3) position[k] = Math.min(position[k], RAMP_X - GUARD.half);
  }
  turned(f.silver, [x, 0, z], [[0.015, 0.48], [0.048, 0.49], [0.071, 0.46]], 40);
  turned(f.pale, [x, 0, z], [[0.07, 0.45], [0.12, 0.46], [0.26, 0.53], [0.5, 0.7], [0.68, 0.88], [0.705, 0.91]], 40);
  turned(f.dark, [x, 0, z], [[top - 0.072, r - 0.03], [top - 0.052, r], [top - 0.018, r]], 48);
  turned(f.silver, [x, 0, z], [[top - 0.02, r], [top - 0.004, r], [top, r - 0.012]], 48);
  roundel(f.worktop, [x, top, z], [0, 1, 0], r - 0.012, 72);

  for (const [dx, dz, angle] of [[-0.38, 0.2, -0.34], [0.37, 0.29, 0.43], [0.15, -0.37, 0.09]]) {
    const c = [x + dx, top + 0.014, z + dz];
    const axes = [[Math.cos(angle), 0, Math.sin(angle)], [0, 1, 0], [-Math.sin(angle), 0, Math.cos(angle)]];
    block(f.silver, c, axes, [0.12, 0.014, 0.075]);
    block(f.dark, [c[0], top + 0.038, c[2]], axes, [0.052, 0.01, 0.041]);
    block(f.pale, [c[0], top + 0.072, c[2]], axes, [0.044, 0.03, 0.036]);
    block(f.console, [c[0] + 0.011, top + 0.125, c[2]], axes, [0.048, 0.019, 0.039]);
    block(f.dark, [c[0] + 0.011, top + 0.125, c[2] - 0.039], axes, [0.036, 0.011, 0.003]);
  }
  for (const [dx, dz, h] of [[0.12, 0.11, 0.17], [0.24, 0.08, 0.21], [0.13, -0.01, 0.1], [0.23, -0.03, 0.083]]) {
    cylinder(f.silver, [x + dx, top, z + dz], h, 0.018, 16);
    cylinder(f.dark, [x + dx, top + h, z + dz], 0.002, 0.012, 12);
  }
  const caseX = x - 0.34;
  const caseZ = z - 0.39;
  cube(f.dark, 0.29, 0.066, 0.17, caseX, top + 0.035, caseZ);
  cube(f.pale, 0.25, 0.018, 0.145, caseX, top + 0.077, caseZ);
  for (const dx of [-0.053, 0.033]) {
    cylinder(f.silver, [caseX + dx, top + 0.088, caseZ], 0.012, 0.023, 16);
    cylinder(f.dark, [caseX + dx, top + 0.101, caseZ], 0.002, 0.013, 12);
  }
  capped(f.silver, [x - 0.68, top + 0.016, z + 0.16], [x - 0.51, top + 0.016, z + 0.05], 0.012);
  for (const [cx, cz, angle] of TABLE_SEATS) chair(f, [cx, cz], angle);
}

// Spare round canisters and soft cases under two tensioned courses of the cargo net.
function cargoRack(f) {
  const front = W - 0.29;
  const z = RACK_Z;
  cube(f.dark, 0.07, 1.94, 1.57, W - 0.045, 1.19, z);
  for (const y of [0.25, 1.12, 2.16]) {
    cube(f.pale, 0.35, 0.073, 1.64, W - 0.17, y, z);
    rod(f.silver, [front - 0.053, y, z - 0.77], [front - 0.053, y, z + 0.77], 0.016, 10);
  }
  for (const e of [-1, 1]) {
    cube(f.pale, 0.34, 2.01, 0.085, W - 0.17, 1.21, z + e * 0.83);
    cube(f.silver, 0.035, 1.86, 0.023, front - 0.07, 1.18, z + e * 0.765);
  }
  for (const [offset, y, r] of [[-0.51, 1.18, 0.24], [0.19, 1.17, 0.28], [-0.32, 0.31, 0.21]]) {
    const profile = Array.from({ length: 21 }, (_, i) => {
      const a = (i / 20) * Math.PI;
      return [r * (1 - Math.cos(a)), Math.max(0.002, r * Math.sin(a))];
    });
    turned(f.console, [W - 0.22, y, z + offset], profile);
    turned(f.silver, [W - 0.22, y, z + offset], [[r - 0.018, r], [r + 0.018, r]]);
  }
  soft(f.leather, [0.24, 0.36, 0.42], 0.045, [W - 0.2, 0.51, z + 0.42], 3);
  cube(f.silver, 0.035, 0.354, 0.043, front - 0.035, 0.51, z + 0.42);
  cube(f.lampStrip, 0.035, 0.012, 1.47, front + 0.034, 2.115, z);
  for (const [low, high] of [[0.28, 1.12], [1.12, 2.14]]) {
    const at = (u, v) => [front - 0.18 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI),
      low + (high - low) * v - 0.045 * Math.sin(u * Math.PI), z + (u - 0.5) * 1.54];
    for (let row = 0; row <= 9; row += 1) {
      for (let k = 0; k < 7; k += 1) rod(f.net, at(k / 7, row / 9), at((k + 1) / 7, row / 9), 0.005, 4);
    }
    for (let col = 0; col <= 15; col += 1) {
      for (let k = 0; k < 5; k += 1) rod(f.net, at(col / 15, k / 5), at(col / 15, (k + 1) / 5), 0.0045, 4);
    }
  }
}

// The jointed arm and the small red-lamped pipework on either side of the consoles.
function arm(f) {
  const sz = (DESKS.from + DESKS.to) / 2;
  PIPES.y.forEach((y, i) => {
    const x = W - 0.07 - i * 0.05;
    rod(f.cove, [x, y, PIPES.from], [x, y, PIPES.to], 0.035 - i * 0.008, 8);
    for (const z of [PIPES.from + 0.2, PIPES.to - 0.2]) cube(f.dark, 0.08, 0.1, 0.05, W - 0.04, y, z);
  });
  for (const z of [PIPES.from + 0.45, sz, PIPES.to - 0.45]) {
    capped(f.cove, [W - 0.08, PIPES.y[0], z], [W - 0.2, PIPES.y[0] - 0.05, z], 0.05, 0.012);
    roundel(f.lampRed, [W - 0.203, PIPES.y[0] - 0.0513, z], [-0.12, -0.05, 0], 0.035);
  }
  for (const z of [JAMBS[0] - 0.2, JAMBS[1] + 0.2]) rod(f.cove, [W - 0.07, PIPES.y[0], z], [W - 0.07, 0, z], 0.03, 8);
  const [rx, ry, rz] = ARM.root;
  const elbow = [rx - 0.07, ry - 0.15, rz + 0.12];
  const wrist = [rx - ARM.reach * 0.72, ry - 0.29, rz - 0.12];
  capped(f.white, [rx, ry, rz], [rx, ry - 0.04, rz], 0.16, 0.012, 32);
  rod(f.white, [rx, ry - 0.04, rz], elbow, 0.05, 10);
  capped(f.dark, [elbow[0], elbow[1], elbow[2] - 0.08], [elbow[0], elbow[1], elbow[2] + 0.08], 0.075, 0.014);
  rod(f.white, elbow, wrist, 0.042, 10);
  capped(f.dark, [wrist[0], wrist[1], wrist[2] - 0.07], [wrist[0], wrist[1], wrist[2] + 0.07], 0.06, 0.012);
  for (const [dx, dy, dz] of [[-0.12, -0.12, 0.1], [-0.16, -0.06, -0.08], [-0.08, -0.16, -0.02]]) {
    const a = [wrist[0] + dx * 0.35, wrist[1] + dy * 0.35, wrist[2] + dz * 0.35];
    const b = [wrist[0] + dx, wrist[1] + dy, wrist[2] + dz];
    capped(f.white, a, b, 0.055, 0.012);
    const n = unit([dx, dy, dz]);
    roundel(f.lampRed, [b[0] + n[0] * 0.002, b[1] + n[1] * 0.002, b[2] + n[2] * 0.002], n, 0.04, 10);
  }
  rod(f.silver, [rx + 0.05, ry - 0.02, rz - 0.06], [elbow[0] + 0.05, elbow[1], elbow[2] - 0.1], 0.012, 5);
  rod(f.silver, [elbow[0] + 0.05, elbow[1], elbow[2] - 0.1], [wrist[0], wrist[1] + 0.05, wrist[2] - 0.08], 0.012, 5);
}

///////////////
// The hyperdrive bay
///////////////

// The exposed banks flank the access aisle. The oval service leaf closes the bay at its far end.
function bay(h, bank) {
  const [bx0, bx1] = [BAY_BACK, BAY_FACE];
  const [z0, z1] = BAY_SIDE;
  const top = 2.76;
  const [hx, hz] = HATCH.at;
  const [hhx, hhz] = HATCH.half;
  const flat = (a, b, c, d) => quad(h.slate, [[a, 0, c], [b, 0, c], [b, 0, d], [a, 0, d]], [0, 1, 0]);
  flat(bx0, -W, z0, hz - hhz);
  flat(bx0, -W, hz + hhz, z1);
  flat(bx0, hx - hhx, hz - hhz, hz + hhz);
  flat(hx + hhx, -W, hz - hhz, hz + hhz);
  for (const [z, s] of [[z0, 1], [z1, -1]]) quad(h.wall, [[bx0, 0, z], [bx1, 0, z], [bx1, top, z], [bx0, top, z]], [0, 0, s]);
  quad(h.wall, [[bx0, top, z0], [bx1, top, z0], [bx1, top, z1], [bx0, top, z1]], [0, -1, 0]);

  // The back wall and its door: a white round-headed leaf, shut, set back in a frame, panel lines
  // cut on the slant across it and a dark pull.
  const door = { half: 0.58, high: 2.27 };
  const zc = BAY_AT[1] + 0.12;
  const leaf = bx0 - 0.06;
  openWall(h.wall, { at: [bx0, 0, zc], along: [0, 0, 1], facing: [1, 0, 0], half: door.half, high: door.high, from: z0 - zc, to: z1 - zc, top, depth: 0.12 });
  band(h.white, { at: [bx0, 0, zc], along: [0, 0, 1], facing: [1, 0, 0], half: door.half, high: door.high, width: 0.12, proud: 0.06 });
  plate(h.plates, roundHead(door.half, door.high), [leaf, 0, zc], [0, 0, 1], [0, 1, 0], [1, 0, 0], 0.04);
  for (const [a, b] of [[[-0.38, 0.5], [0.1, 1.2]], [[0.1, 1.2], [0.1, 1.9]], [[-0.38, 1.6], [0.38, 1.6]]]) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = unit([0, b[1] - a[1], b[0] - a[0]]);
    block(h.dark, [leaf + 0.004, (a[1] + b[1]) / 2, zc + (a[0] + b[0]) / 2], [d, unit(cross(d, [1, 0, 0])), [1, 0, 0]], [len / 2, 0.008, 0.004]);
  }
  cube(h.dark, 0.03, 0.3, 0.05, leaf + 0.015, 1.05, zc + 0.36);
  cube(h.white, bx1 - bx0 - 0.3, 0.06, 0.42, (bx0 + bx1) / 2, top - 0.03, zc, ['+v']);
  soft(h.lampWhite, [bx1 - bx0 - 0.4, 0.024, 0.3], 0.011, [(bx0 + bx1) / 2, top - 0.062, zc]);
  for (const s of [-1, 1]) housings(h, bank, s);
}

// The two main vanes overlap across an open channel. The holes have real reveals so the
// hydraulic fittings and lit routes behind them remain visible from either side of the bank.
const GUARDS = [
  {
    contour: [[-1.1, 1.93], [-0.44, 1.93], [-0.57, 1.61], [-0.44, 1.63], [0.19, 1.95], [0.55, 1.89],
      [0.88, 1.93], [1.1, 1.82], [0.29, 1.43], [0.07, 1.37], [-0.08, 1.24], [-0.36, 1.2],
      [-0.99, 0.93], [-0.91, 1.23], [-1.06, 1.13], [-1.01, 1.49], [-1.12, 1.43]],
    holes: [[[0.05, 1.66], [0.39, 1.83], [0.51, 1.77], [0.18, 1.59]], [[-0.72, 1.24], [-0.32, 1.44], [-0.27, 1.395], [-0.66, 1.2]]],
  },
  {
    contour: [[-1.05, 0.22], [0.93, 0.22], [1.08, 0.59], [0.89, 0.73], [1.07, 0.91], [1.07, 1.36],
      [0.7, 1.2], [0.63, 1.26], [0.48, 1.19], [0.47, 0.96], [0.11, 0.84], [0.10, 1.06],
      [-0.02, 1.01], [-0.15, 0.82], [-0.49, 0.72], [-0.58, 0.59], [-1.01, 0.49]],
    holes: [[[0.57, 0.72], [0.83, 0.85], [0.82, 0.7], [0.59, 0.65]], [[-0.42, 0.51], [-0.1, 0.58], [-0.05, 0.48], [-0.38, 0.42]]],
  },
];

function guardFinish({ contour, holes }) {
  const xs = contour.map(([x]) => x);
  const ys = contour.map(([, y]) => y);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const finish = painted((pen, w, h) => {
    const point = ([x, y]) => [(x - x0) / (x1 - x0) * w, (y1 - y) / (y1 - y0) * h];
    const path = (points) => {
      pen.beginPath();
      pen.moveTo(...point(points[0]));
      for (const p of points.slice(1)) pen.lineTo(...point(p));
      pen.closePath();
    };
    const shade = pen.createLinearGradient(0, 0, w, h);
    shade.addColorStop(0, '#D4CBC8');
    shade.addColorStop(0.56, '#ADA6AB');
    shade.addColorStop(1, '#C0B5B5');
    pen.fillStyle = shade;
    pen.fillRect(0, 0, w, h);
    pen.lineJoin = 'round';
    for (const outline of [contour, ...holes]) {
      path(outline);
      pen.lineWidth = 17;
      pen.strokeStyle = '#777078';
      pen.stroke();
      pen.lineWidth = 13;
      pen.strokeStyle = '#CBC3C1';
      pen.stroke();
      pen.lineWidth = 4;
      pen.strokeStyle = '#E4DFD9';
      pen.stroke();
    }
    const line = (a, b, color, width) => {
      pen.beginPath();
      pen.moveTo(...point(a));
      pen.lineTo(...point(b));
      pen.strokeStyle = color;
      pen.lineWidth = width;
      pen.stroke();
    };
    const upper = y0 > 0.5;
    const [a, b] = upper ? [[-0.35, 1.36], [0.88, 1.85]] : [[0.49, 1.05], [0.99, 1.25]];
    line(a, b, '#8E393E', 2);
    const highlights = upper ? [[-0.78, 1.69], [-0.48, 1.53], [0.66, 1.72]] : [[-0.66, 0.44], [0.05, 0.62], [0.89, 0.45]];
    for (const p of highlights) {
      const [x, y] = point(p);
      pen.fillStyle = '#9A9296';
      pen.fillRect(x, y, 33, 23);
      pen.fillStyle = '#D8D0CE';
      pen.fillRect(x + 2, y + 1, 31, 4);
      pen.fillStyle = '#706870';
      for (let i = 0; i < 4; i += 1) pen.fillRect(x + 5 + 5 * i, y + 10, 2, 8 - i);
    }
  }, [512, 256], { rough: 0.48, metal: 0.13 });
  return wear(finish, { ...WORN, ...ENAMEL });
}

// A single routed luminous trace on the backplane.
function trace(into, points, facing, wide = 0.006) {
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const offset = cross(facing, unit(sub(b, a))).map((v) => v * wide);
    const at = (point, side) => point.map((v, k) => v + side * offset[k]);
    quad(into, [at(a, -1), at(b, -1), at(b, 1), at(a, 1)], facing);
  }
}

function housings(h, bank, side) {
  const primary = side < 0;
  const x = BAY_AT[0] - (primary ? 0.08 : 0.16);
  const z = primary ? BAY_SIDE[0] + 0.59 : BAY_SIDE[1] - 0.29;
  const yaw = primary ? 0.46 : Math.PI - 0.34;
  const along = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up = [0, 1, 0];
  const n = [Math.sin(yaw), 0, Math.cos(yaw)];
  const size = primary ? 1.07 : 0.78;
  const at = (u, y, depth = 0) => [x + size * u * along[0] + depth * n[0], size * y, z + size * u * along[2] + depth * n[2]];
  const axes = [along, up, n];

  block(h.dark, at(0, 0.13, -0.21), axes, [1.12 * size, 0.13, 0.19]);
  block(h.glowBack, at(0, 1.07, -0.275), axes, [1.08 * size, 0.92 * size, 0.033]);
  for (const u of [-1.08, 0, 1.08]) {
    block(h.dark, at(u, 1.12, -0.18), axes, [0.024, 0.91 * size, 0.093]);
    block(h.silver, at(u, 1.12, -0.077), axes, [0.012, 0.89 * size, 0.014]);
  }
  for (let i = 0; i < 8; i += 1) {
    const y = 0.34 + i * 0.183;
    const u = (i % 3) * 0.125;
    const route = [[-1.03, y + 0.04], [-0.76, y + 0.04], [-0.66, y + 0.115], [-0.25 - u, y + 0.115],
      [-0.16 - u, y], [0.19, y], [0.29, y + 0.09], [0.63, y + 0.09], [0.74, y - 0.02], [1.05, y - 0.02]];
    trace(h.blue, route.map(([v, py]) => at(v, py, -0.214)), n, 0.006);
    if (i % 2 === 0) trace(h.blue, [[-0.76, y + 0.04], [-0.76, y - 0.025], [-0.86, y - 0.12]].map(([v, py]) => at(v, py, -0.214)), n);
  }

  for (const u of [-0.91, -0.59, -0.18, 0.19, 0.55, 0.88]) {
    const height = 1.92 + 0.14 * Math.cos(u * 5);
    const stem = [at(u, 0.34, -0.12), at(u, height - 0.13, -0.12), at(u, height, -0.16), at(u + 0.085, height + 0.03, -0.23)];
    for (let i = 1; i < stem.length; i += 1) rod(h.silver, stem[i - 1], stem[i], 0.021, 10);
    for (const bend of stem.slice(1)) ball(h.silver, bend, 0.021);
    for (const py of [0.45, 0.79, 1.42, height - 0.2]) rod(h.pale, at(u, py - 0.025, -0.12), at(u, py + 0.025, -0.12), 0.035, 10);
    const manifold = [at(u, 1.2, -0.17), at(u, 1.34, -0.075), at(u + 0.12, 1.34, -0.075)];
    capped(h.dark, manifold[0], manifold[1], 0.037, 0.008, 16);
    capped(h.silver, manifold[1], manifold[2], 0.027, 0.007, 16);
  }
  for (const y of [0.49, 0.91, 1.73]) {
    rod(h.machined, at(-1.04, y, -0.15), at(1.04, y + 0.08, -0.15), 0.037, 12);
  }

  for (const [i, g] of GUARDS.entries()) {
    const depth = i ? 0.016 : -0.029;
    const scale = ([u, y]) => [size * u, size * y];
    plate(bank[i], g.contour.map(scale), at(0, 0, depth), along, up, n, 0.041, g.holes.map((hole) => hole.map(scale)));
    for (const [u, y] of i ? [[-0.97, 0.35], [0.96, 0.49], [0.64, 0.61]] : [[-1.02, 1.8], [-0.45, 1.32], [0.71, 1.79]]) {
      roundel(h.silver, at(u, y, depth + 0.002), n, 0.018, 8);
      trace(h.dark, [at(u - 0.007, y, depth + 0.003), at(u + 0.007, y, depth + 0.003)], n, 0.002);
    }
  }
}

function generator(zone, h, shared) {
  const [px, pz] = HATCH.at;
  const [hx, hz] = HATCH.half;
  // The old hatch survives as a flush access cover. The operating cylinder now travels
  // inside the bank, visible through the central split between the two guards.
  cube(h.dark, hx * 2, 0.032, hz * 2, px, -0.016, pz);
  for (const s of [-1, 1]) {
    cube(h.silver, 0.018, 0.005, hz * 2, px + s * (hx - 0.009), 0.003, pz);
    cube(h.silver, hx * 2, 0.005, 0.018, px, 0.003, pz + s * (hz - 0.009));
  }
  for (let i = 0; i < 12; i += 1) cube(h.machined, hx * 1.73, 0.006, 0.033, px, 0.002, pz + (i - 5.5) * 0.111);

  const [x, y, z] = SERVICE.at;
  cube(h.dark, 0.255, 0.245, 0.091, x, y, z);
  cube(h.pale, 0.226, 0.214, 0.043, x, y, z + 0.045);
  cube(h.machined, 0.153, 0.063, 0.022, x, y + 0.039, z + 0.071);
  for (const dx of [-0.047, 0.047]) cube(h.lampStrip, 0.024, 0.012, 0.007, x + dx, y + 0.044, z + 0.083);
  cube(h.lampRed, 0.044, 0.029, 0.011, x - 0.04, y - 0.051, z + 0.074);
  cube(h.console, 0.044, 0.029, 0.014, x + 0.04, y - 0.051, z + 0.077);
  hitBox(zone, 'naboo-hold-hyperdrive', 0.36, 0.48, 0.18, x, y + 0.1, z + 0.1);

  const core = new THREE.MeshBasicMaterial({ color: '#63798D', toneMapped: false });
  const lift = new THREE.Group();
  lift.name = 'naboo-hold-generator';
  lift.position.set(BAY_AT[0] + 0.06, 0, BAY_SIDE[0] + 0.45);
  zone.add(lift);
  const internals = { light: bin(), silver: bin(), dark: bin() };
  cylinder(internals.light, [0, 0.22, 0], 0.46, 0.10, 18);
  for (const py of [0.16, 0.68]) cylinder(internals.silver, [0, py, 0], 0.055, 0.116, 18);
  for (const py of [0.25, 0.42, 0.59]) {
    turned(internals.dark, [0, py, 0], [[0, 0.104], [0.031, 0.113], [0.048, 0.104]], 18);
  }
  for (const dx of [-0.107, 0.107]) rod(internals.silver, [dx, 0.12, 0], [dx, 0.76, 0], 0.009, 10);
  mesh(lift, internals.light, core, 'naboo-hold-generator-core');
  mesh(lift, internals.silver, shared.silver, 'naboo-hold-generator-rings');
  mesh(lift, internals.dark, shared.dark, 'naboo-hold-generator-collars');
  for (const dx of [-0.15, 0.15]) {
    const rx = lift.position.x + dx;
    rod(h.silver, [rx, 0.14, lift.position.z], [rx, 1.53, lift.position.z], 0.022, 12);
  }
  return { core, generator: lift };
}

///////////////
// What the hold's own finishes are made of close to
///////////////

// A photographed set over the colour each finish has, as kit.js lays them on the shared ones: the
// Queen's ship is polished daily, so hardly any grime. The painted faces keep their pictures.
const WORN = { ship: 'naboo', room: 'room', ahead: 0, dirt: '#5A5450', scale: 1.4, grime: 0.03, chips: 0, relief: 0, spread: 0.04, mirror: 0.25 };
const ENAMEL = { set: 'plastic', setScale: 0.6, setStrength: [0.5, 2.2, 1], fill: 0.8 };
// The walls, and the ceiling over the lamps, where every smudge of the set's own would show in the shine.
const LINING = { ...ENAMEL, setStrength: [0.4, 1.8, 0.4], grime: 0, spread: 0 };
const CEILING = { ...LINING, setStrength: [0.15, 0.7, 0] };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [0.8, 1.2, 1], mirror: 0.6 };
const GRAINS = {
  wall: LINING,
  cove: CEILING,
  pale: ENAMEL,
  console: ENAMEL,
  plates: ENAMEL,
  leather: { set: 'leather', setScale: 0.5, setStrength: [0.8, 4, 2] },
  net: { set: 'canvas', setScale: 0.12, setStrength: [0.8, 1.6, 0.8], mirror: 0.05 },
  rug: { set: 'carpet', setScale: 0.7, setStrength: [0.8, 2.5, 1], mirror: 0 },
  worktop: { set: 'metal', setScale: 0.6, setStrength: [0.5, 0.8, 0.8], mirror: 0.4 },
  glowBack: BRUSHED,
  silver: { ...BRUSHED, fill: 0.4, mirror: 0.45 },
  machined: BRUSHED,
};

///////////////
// Build
///////////////

export function build({ zones }) {
  const zone = zones.hold;
  const bayZone = zones.hyperdrive;
  const shared = fabric();
  const materials = {
    slate: shared.slate,
    wall: painted((pen, w, h) => smoothPanel(pen, w, h, '#B3ABB1', '#948A93'), [256, 256], { rough: 0.59, metal: 0.04 }),
    cove: std('#9D969F', { rough: 0.58, metal: 0.04, flat: false }),
    white: shared.white,
    pale: std('#C1B9B8', { rough: 0.52, metal: 0.12, flat: false }),
    console: std('#D8D6D2', { rough: 0.48, metal: 0.13, flat: false }),
    leather: std('#3F414B', { rough: 0.43, metal: 0.06, flat: false }),
    net: std('#27282C', { rough: 0.87, flat: false }),
    rug: std('#87828A', { rough: 0.96, flat: false }),
    worktop: painted(tabletopFinish, [256, 256], { rough: 0.53, metal: 0.04 }),
    glowBack: std('#353A47', { rough: 0.64, metal: 0.2, flat: false }),
    dark: shared.machinery,
    silver: std('#C5C8D0', { rough: 0.31, metal: 0.38, flat: false }),
    machined: std('#666A75', { rough: 0.39, metal: 0.35, flat: false }),
    plates: painted(housingPlate, [256, 256], { rough: 0.45, metal: 0.05 }),
    inlay: shared.stripe,
    lampWhite: shared.lampWhite,
    lampRed: shared.lampRed,
    lampGreen: shared.lampGreen,
    lampOrange: shared.lampOrange,
    lampStrip: shared.lampStrip,
    blue: shared.lampBlue,
  };
  for (const [name, grain] of Object.entries(GRAINS)) wear(materials[name], { ...WORN, ...grain });
  const f = Object.fromEntries(Object.keys(materials).map((name) => [name, bin()]));
  const h = Object.fromEntries(Object.keys(materials).map((name) => [name, bin()]));
  const closet = Object.fromEntries(['dark', 'pale', 'silver', 'lampWhite'].map((name) => [name, bin()]));
  const bank = GUARDS.map(() => bin());
  floor(f);
  walls(f);
  for (const s of [-1, 1]) {
    for (const z of RIBS) {
      if (s === 1 || !DORMERS.some(({ from, to }) => z > from - 0.08 && z < to + 0.08)) rib(f, s, z);
    }
  }
  for (const z of RIBS) cube(f.white, 2 * EDGE, 0.08, 0.16, 0, ROOF - 0.04, z, ['+v']);
  closetTrim(closet);
  ends(f);
  fittings(f);
  canopy(f);
  for (const z of JAMBS) jamb(f, z);
  const mid = (DESKS.from + DESKS.to) / 2;
  desk(f, zone, DESKS.from, mid - 0.04);
  desk(f, zone, mid + 0.04, DESKS.to);
  jamb(f, mid);
  for (const at of SEATS) chair(f, at);
  worktable(f);
  cargoRack(f);
  arm(f);
  bay(h, bank);
  const hyper = generator(bayZone, h, materials);
  for (const name of Object.keys(materials)) {
    mesh(zone, f[name], materials[name], `naboo-hold-${name}`);
    mesh(bayZone, h[name], materials[name], `naboo-hyperdrive-${name}`);
  }
  const liftTrim = new THREE.Group();
  liftTrim.name = 'naboo-hold-closet-trim';
  zone.add(liftTrim);
  for (const [name, heap] of Object.entries(closet)) mesh(liftTrim, heap, materials[name], `naboo-closet-${name}`);
  for (const [i, heap] of bank.entries()) mesh(bayZone, heap, guardFinish(GUARDS[i]), `naboo-hyperdrive-guard-${i}`);
  hitBox(zone, 'naboo-hold-bench', 0.6, 1.1, 0.6, SEATS[1][0] - 0.05, 0.55, SEATS[1][1]);
  const point = (parent, color, power, reach, at) => {
    const lamp = new THREE.PointLight(color, power, reach, 1.65);
    lamp.position.set(...at);
    parent.add(lamp);
    return lamp;
  };
  const lamps = [
    point(zone, '#DDE3F1', 4.0, 5.5, [TABLE.at[0], 2.39, TABLE.at[1]]),
    point(zone, '#FFEADB', 2.9, 4.3, [W - 1.06, 1.73, mid]),
  ];
  const power = lamps.map((lamp) => lamp.intensity);
  const glow = point(bayZone, '#CCD8F8', 2.4, 3.7, [BAY_AT[0], 2.3, BAY_AT[1]]);
  const own = {
    lamps,
    power,
    glow,
    hyper: { at: 0, want: false, seconds: SECONDS, ...hyper },
    last: null,
    phase: 'docked',
    dipAt: -99,
    shown: { raise: -1 },
  };
  pose(own, 0, {});
  return own;
}

///////////////
// Moving
///////////////

const CORE_COLD = new THREE.Color('#63798D');
const CORE_HOT = new THREE.Color(GLOWS.blue);
// The generator travels behind its cutout guards. The task lamps dip at liftoff.
function pose(own, t, drive) {
  const { hyper } = own;
  const raise = ease(hyper.at);
  if (raise !== own.shown.raise) {
    own.shown.raise = raise;
    hyper.generator.position.y = SERVICE.travel * raise;
  }
  const hum = 0.92 + 0.05 * Math.sin(t * 9.0) + 0.03 * Math.sin(t * 23.0 + 1.3);
  hyper.core.color.copy(CORE_COLD).lerp(CORE_HOT, raise * hum);
  own.glow.intensity = 2.4 + 0.85 * raise * hum;
  // The ceiling lamps dip once as the ship lifts.
  if (drive.phase !== own.phase) {
    if (drive.phase === 'lift') own.dipAt = t;
    own.phase = drive.phase;
  }
  const since = t - own.dipAt;
  const dip = since >= 0 && since < 1.1 ? Math.sin((Math.PI * since) / 1.1) * (0.75 + 0.25 * Math.sin(since * 37)) : 0;
  own.lamps.forEach((lamp, i) => {
    lamp.intensity = own.power[i] * (1 - 0.7 * dip);
  });
}

const go = (entry, dt) => {
  const step = dt / entry.seconds;
  entry.at = entry.want ? Math.min(1, entry.at + step) : Math.max(0, entry.at - step);
};
///////////////
// Controls, and every frame aboard
///////////////

export const controls = [
  {
    id: 'hold-hyperdrive', part: 'naboo-hold-hyperdrive', kind: 'hatch', label: 'Hyperdrive generator: raise it', seconds: SECONDS,
    tip: (own) => (own?.hyper.want ? 'Hyperdrive generator: lower it' : 'Hyperdrive generator: raise it'),
    move: (_, own, state) => {
      if (own?.hyper) own.hyper.want = !!state?.on;
    },
  },
  { id: 'hold-bench', part: 'naboo-hold-bench', kind: 'seat', act: 'sit', label: 'Desk chair: sit down', seat: DESK_SEAT },
];

export function idle(t, own, drive = {}) {
  if (!own) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  go(own.hyper, dt);
  pose(own, t, drive);
}

export function cockpit() {
  return {};
}
