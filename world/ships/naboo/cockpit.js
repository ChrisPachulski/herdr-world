// The upper-deck bridge, under the hull dome. The set photograph supplies the six panes, four
// seats and central spine. Frames 19–27 show the red side stations, aft arch and the instruments.
import { THREE, std, basic, canvasTex, sign, text, fitFont } from '../../../storyboard/rig.js';
import { wear } from '../../../storyboard/shipkit.js';
import { reading, readout } from '../../hyperdrive.js';
import { TARGET_AREAS, TARGET_DOORWAYS, TARGET_FITTINGS, TARGET_HELM, TARGET_LIFTS, LOWER_DECK_AREAS } from './plan.js';
import { bin, block, quad, rod, cube, mesh, hitBox, surfaces, fabric, painted, unit, soften, roundHead, openWall, GLOWS, FACE, STATE, WORD, EMPTY, ranked, sessionKey, blink } from './kit.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const HELM = TARGET_HELM;
const FLOOR = HELM.stand[1];
const FIT = TARGET_FITTINGS.cockpit;
const UP = [0, 1, 0];
const AFT = [0, 0, -1];
const FORE = [0, 0, 1];
const RIGHT = [1, 0, 0];
const AXES = [RIGHT, UP, FORE];
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const scale = (a, k) => a.map((v) => v * k);
const lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const spread = (from, to, count) => Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));

const JOIN = TARGET_DOORWAYS.cockpit[0];
const LOBBY = TARGET_DOORWAYS.corridor.find(({ id }) => id === 'cockpit-passage');
const BACK = LOBBY.at[2];
const ARCH = { half: LOBBY.span[0] / 2, high: LOBBY.span[1] };
const SHOULDER = 1.58;
const SILL = { y: 0.95, z: 1.03 };
const RAKE = Math.tan(53 * DEG);
const IN = unit([0, -1 / RAKE, -1]);
const windZ = (y) => SILL.z - (y - SILL.y) / RAKE;
const windAt = (x, y, inset = 0) => add([x, y, windZ(y)], scale(IN, inset));
// The cabin's outline across the ship, from one foot over the crown to the other, with a point at the
// height of the panes' sill, where the forward wall turns aft along the windscreen.
const section = (width, crown = FIT.roof) => [
  [width, 0],
  [width, SILL.y],
  ...spread(0, Math.PI, 57).map((a) => [width * Math.cos(a), SHOULDER + (crown - SHOULDER) * Math.sin(a)]),
  [-width, SILL.y],
  [-width, 0],
];
const PANE_TOPS = [2.12, 2.32, 2.44, 2.44, 2.32, 2.12];
const PANES = PANE_TOPS.map((top, i) => {
  const x = (i - (FIT.panes - 1) / 2) * 0.59;
  return [[x - 0.225, 1.04], [x + 0.225, 1.04], [x * 0.98 + 0.195, top], [x * 0.98 - 0.195, top]];
});

const SEATS = [...FIT.frontSeats.map((at) => ({ at, turn: 0 })), ...FIT.rearSeats.map((at) => ({ at, turn: Math.sign(at[0]) * 0.58 }))];
const SEAT_PARTS = ['naboo-pilot-seat', 'naboo-copilot-seat'];
const PED = { at: FIT.centerSpine, half: [0.18, 0.42], top: 0.71 };
const LEVER = { rest: -0.4, thrown: 0.55, give: 1 / 3, swing: 0.9, at: [PED.at[0], PED.top + 0.02, PED.at[1] + 0.15] };
const YOKE = { at: [HELM.eye[0], 0.89, HELM.eye[2] + 0.65], r: 0.18, tube: 0.022 };
const SCOPE = { x: 0.60, t: 0.44, r: 0.195, rim: 0.224, raise: 0.10, lean: 0.64 };
const DECK = { front: [0.73, 0.10], back: [0.94, 0.98], thick: 0.075 };
const DECK_ALONG = unit([0, DECK.back[0] - DECK.front[0], DECK.back[1] - DECK.front[1]]);
const DECK_N = cross(DECK_ALONG, RIGHT);
const deckAt = (x, t, lift = 0) => add([x, ...lerp(DECK.front, DECK.back, t)], scale(DECK_N, DECK.thick / 2 + lift));

const CAR_HIGH = TARGET_LIFTS.owner.upper;
const CAR_LOW = TARGET_LIFTS.owner.lower;
const CAR = { x: CAR_HIGH[0], z: CAR_HIGH[2], r: TARGET_FITTINGS.hold.closet.r, inner: 0.67, door: 0.45, high: 2.25, tall: 2.4, top: 2.5 };
const LEAF = { fore: 0.645, aft: 0.65, swing: 92 * DEG, over: 2 * DEG };
const PART = 0.7;
const SHUT = 0.6;
const TRIP = 3;
const RIDE = TRIP + PART;
// How far a car's doors stand open at rest: the hold's wide onto the hold, the lower stop's part
// way onto the lit service recess facing them.
const restOpen = (level) => (level === CAR_HIGH[1] ? 1 : 0.62);
const liftFloor = (y) => ({ kind: 'circle', at: [CAR.x, CAR.z], r: 0.42, y });
const rect = (at, half, y = FLOOR) => ({ kind: 'rect', at, half, y });
const boxBounds = (x0, x1, z0, z1) => rect([(x0 + x1) / 2, (z0 + z1) / 2], [(x1 - x0) / 2, (z1 - z0) / 2]);

const FOOTPRINT = [
  [-0.90, BACK], [0.90, BACK], [0.96, -3.66], [1.76, -3.62], [2.37, -3.04],
  [2.51, -2.16], [2.51, -1.21], [2.39, -0.56], [1.84, 0.65], [-1.85, 0.65],
  [-1.85, 1.17], [0.60, 1.17], [0.60, JOIN.at[2]], [-0.60, JOIN.at[2]],
  [-0.60, 1.55], [-2.52, 1.55], [-2.52, -0.91], [-2.36, -1.04], [-2.35, -2.21],
  [-2.27, -3.13], [-1.74, -3.62], [-0.96, -3.66],
];
const seatBlocks = ({ at: [x, z], turn }) => {
  const yaw = -turn;
  const at = (dx, dz) => [x + dx * Math.cos(turn) + dz * Math.sin(turn), z - dx * Math.sin(turn) + dz * Math.cos(turn)];
  const rows = turn ? [[0, -0.035, 0.375, 0.435]]
    : [[-0.16, 0, 0.15, 0.33], [0.16, 0, 0.15, 0.33], [0, -0.29, 0.35, 0.135], [0, 0.23, 0.31, 0.16]];
  return rows.map(([dx, dz, w, d]) => ({ ...rect(at(dx, dz), [w, d]), turn: yaw }));
};
const target = TARGET_AREAS.cockpit[0];
export const AREAS = [
  {
    ...target,
    shapes: [
      { kind: 'poly', points: FOOTPRINT, y: FLOOR },
      rect([0, BACK], [0.83, 0.26]),
    ],
    blocks: [
      ...SEATS.flatMap(seatBlocks),
      rect(PED.at, [0.25, 0.47]),
      boxBounds(-1.85, 1.84, 0.13, 0.67),
      boxBounds(1.80, 2.62, 0.32, 0.76),
      boxBounds(-2.03, -1.83, 0.73, 1.16),
      boxBounds(2.20, 2.60, -1.85, -0.48),
      boxBounds(-2.50, -2.21, -1.80, -0.89),
      ...[-1, 1].flatMap((s) => [
        rect([s * 2.38, -2.49], [0.43, 0.72]),
        rect([s * 1.51, -3.85], [0.35, 0.22]),
        rect([s * 1.66, -0.24], [0.32, 0.69]),
      ]),
    ],
    anchors: {
      ...target.anchors,
      navigator: { at: [0, FLOOR, -1.26], facing: Math.PI },
    },
  },
  {
    ...TARGET_AREAS.hold.find(({ id }) => id === 'lift'),
    zone: 'hold',
    shapes: [
      liftFloor(0),
      rect([CAR.x + 0.52, CAR.z], [0.5, 0.27], 0),
    ],
  },
  {
    ...LOWER_DECK_AREAS.find(({ id }) => id === 'lower-lift'),
    budget: 3000,
    zone: 'lower-lift',
    shapes: [liftFloor(CAR_LOW[1])],
  },
];

export const DOORWAYS = TARGET_DOORWAYS.cockpit;

// A strip of quads between two rows of points, each facing `facing(i)`.
function ribbon(into, a, b, facing, uvs = null) {
  for (let i = 0; i < a.length - 1; i += 1) quad(into, [a[i], a[i + 1], b[i + 1], b[i]], facing(i), uvs ? uvs(i) : undefined);
}

// A surface through rows of points, rows[j][i], shaded smooth: each corner's normal is worked out
// from its neighbours and turned toward `toward(point)`.
function sheet(into, rows, toward) {
  const at = (j, i) => rows[Math.min(rows.length - 1, Math.max(0, j))][Math.min(rows[0].length - 1, Math.max(0, i))];
  const normal = (j, i) => {
    const n = unit(cross(sub(at(j, i + 1), at(j, i - 1)), sub(at(j + 1, i), at(j - 1, i))));
    return dot(n, toward(at(j, i))) >= 0 ? n : scale(n, -1);
  };
  for (let j = 0; j < rows.length - 1; j += 1) {
    for (let i = 0; i < rows[0].length - 1; i += 1) {
      const corners = [at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i)];
      const normals = [normal(j, i), normal(j, i + 1), normal(j + 1, i + 1), normal(j + 1, i)];
      quad(into, corners, add(add(normals[0], normals[1]), add(normals[2], normals[3])), undefined, normals);
    }
  }
}

// A flat piece through an outline with holes, both as [u, v] in its own plane; `place(u, v)` sets
// each corner in the room, `uv([u, v])` its picture's coordinates.
function flat(into, outline, holes, place, facing, uv = (p) => p) {
  const contour = outline.map(([u, v]) => new THREE.Vector2(u, v));
  const cut = holes.map((hole) => hole.map(([u, v]) => new THREE.Vector2(u, v)));
  const tris = THREE.ShapeUtils.triangulateShape(contour, cut);
  const all = [...contour, ...cut.flat()];
  for (const tri of tris) {
    const corners = tri.map((i) => place(all[i].x, all[i].y));
    const n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
    for (const k of dot(n, facing) >= 0 ? [0, 1, 2] : [0, 2, 1]) {
      into.position.push(...corners[k]);
      into.normal.push(...facing);
      into.uv.push(...uv([all[tri[k]].x, all[tri[k]].y]));
    }
  }
}

// A padded piece: a rounded slab w by h, d thick, about `c`, laid on the axes given (across, up,
// and the way its face looks), its edges rolled: the wider the roll, the more faces it takes.
function slab(into, c, axes, w, h, d, r) {
  const shape = new THREE.Shape();
  const [x0, y0, x1, y1] = [-w / 2, -h / 2, w / 2, h / 2];
  shape.moveTo(x0 + r, y0);
  shape.lineTo(x1 - r, y0);
  shape.quadraticCurveTo(x1, y0, x1, y0 + r);
  shape.lineTo(x1, y1 - r);
  shape.quadraticCurveTo(x1, y1, x1 - r, y1);
  shape.lineTo(x0 + r, y1);
  shape.quadraticCurveTo(x0, y1, x0, y1 - r);
  shape.lineTo(x0, y0 + r);
  shape.quadraticCurveTo(x0, y0, x0 + r, y0);
  const bevel = Math.min(r, d / 2) * 0.9;
  const [round, roll] = bevel > 0.1 ? [8, 6] : bevel > 0.03 ? [5, 3] : r > 0.06 ? [6, 2] : bevel > 0.012 ? [4, 2] : [3, 1];
  let geometry = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, d - 2 * bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: roll, curveSegments: round });
  if (geometry.index) geometry = geometry.toNonIndexed();
  soften(geometry);
  const [u, v, n] = axes.map(unit);
  const p = geometry.attributes.position.array;
  const q = geometry.attributes.normal.array;
  const middle = Math.max(0.001, d - 2 * bevel) / 2;
  // Laid on axes turning the other way round, each triangle's corners are taken in the other
  // order, so its face still looks out of the slab.
  const order = dot(cross(u, v), n) >= 0 ? [0, 1, 2] : [0, 2, 1];
  for (let t = 0; t < p.length; t += 9) {
    for (const k of order) {
      const i = t + k * 3;
      into.position.push(...[0, 1, 2].map((j) => c[j] + p[i] * u[j] + p[i + 1] * v[j] + (p[i + 2] - middle) * n[j]));
      into.normal.push(...[0, 1, 2].map((j) => q[i] * u[j] + q[i + 1] * v[j] + q[i + 2] * n[j]));
      into.uv.push(0, 0);
    }
  }
  geometry.dispose();
}

// A flat ring from r0 to r1 about `c`, looking along `n`; and a whole disc, its picture from `uvAt`.
function frame3(n) {
  const side = unit(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]));
  return [side, cross(n, side)];
}
function ring(into, c, normal, r0, r1, sides = 40) {
  const n = unit(normal);
  const [s, u] = frame3(n);
  const at = (t, r) => add(c, add(scale(s, Math.cos(t) * r), scale(u, Math.sin(t) * r)));
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [k, k + 1].map((i) => (i / sides) * TAU);
    quad(into, [at(a, r0), at(a, r1), at(b, r1), at(b, r0)], n);
  }
}
function disc(into, c, across, up, rx, ry, sides, uvAt) {
  const n = unit(cross(across, up));
  const at = (t) => add(c, add(scale(across, Math.cos(t) * rx), scale(up, Math.sin(t) * ry)));
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [k, k + 1].map((i) => (i / sides) * TAU);
    const corners = [[c, uvAt(0.5, 0.5)], [at(a), uvAt(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a))], [at(b), uvAt(0.5 + 0.5 * Math.cos(b), 0.5 + 0.5 * Math.sin(b))]];
    const face = unit(cross(sub(corners[1][0], c), sub(corners[2][0], c)));
    for (const [p, uv] of dot(face, n) >= 0 ? corners : [corners[0], corners[2], corners[1]]) {
      into.position.push(...p);
      into.normal.push(...n);
      into.uv.push(...uv);
    }
  }
}

// The car is lit by its own lamp and nothing else, so its faces are painted as they look under it:
// brighter up toward the lamp in the ceiling, falling off toward the floor and the edges.
function lamplight(pen, w, h, strength = 0.22) {
  const fall = pen.createLinearGradient(0, 0, 0, h);
  fall.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
  fall.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  fall.addColorStop(1, `rgba(70, 78, 86, ${strength})`);
  pen.fillStyle = fall;
  pen.fillRect(0, 0, w, h);
}

// The closet's wall inside (32): white upright panels, each with a moulded inset above and below a
// rail at hand height.
function carWall(pen, w, h) {
  pen.fillStyle = '#EEF0F0';
  pen.fillRect(0, 0, w, h);
  const panels = 4;
  for (let i = 0; i < panels; i += 1) {
    const x = (w / panels) * i;
    pen.fillStyle = 'rgba(120, 128, 136, 0.45)';
    pen.fillRect(x, 0, Math.max(1, w * 0.008), h);
    for (const [y0, y1] of [[0.07, 0.52], [0.6, 0.92]]) {
      pen.strokeStyle = 'rgba(150, 158, 166, 0.55)';
      pen.lineWidth = Math.max(1, w * 0.008);
      pen.strokeRect(x + w * 0.04, h * y0, w / panels - w * 0.08, h * (y1 - y0));
      pen.fillStyle = 'rgba(255, 255, 255, 0.5)';
      pen.fillRect(x + w * 0.04, h * y1, w / panels - w * 0.08, 2);
    }
  }
  pen.fillStyle = 'rgba(150, 158, 166, 0.6)';
  pen.fillRect(0, h * 0.555, w, h * 0.012);
  lamplight(pen, w, h);
}

// A leaf's face: white, a seam and a long moulded inset.
function carLeaf(pen, w, h) {
  pen.fillStyle = '#EDEFEF';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(140, 148, 156, 0.6)';
  pen.lineWidth = Math.max(1, w * 0.02);
  pen.strokeRect(w * 0.18, h * 0.08, w * 0.64, h * 0.4);
  pen.strokeRect(w * 0.18, h * 0.56, w * 0.64, h * 0.34);
  pen.fillStyle = 'rgba(110, 118, 126, 0.55)';
  pen.fillRect(w * 0.97, 0, w * 0.03, h);
  lamplight(pen, w, h);
}

// The car's outside, as the lamp through its doors and the hold's light leave it: plain white.
function carOuter(pen, w, h) {
  pen.fillStyle = '#E4E6E6';
  pen.fillRect(0, 0, w, h);
  lamplight(pen, w, h, 0.3);
}

// The ceiling: pale, the big round lamp in its middle with the dark notch the film's has (18).
function carCeiling(pen, w, h) {
  pen.fillStyle = '#DADDDE';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#B8BDC1';
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.4, 0, TAU);
  pen.fill();
  const lamp = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.36);
  lamp.addColorStop(0, '#FFFFFF');
  lamp.addColorStop(0.85, '#F4F8FF');
  lamp.addColorStop(1, '#DCE4EC');
  pen.fillStyle = lamp;
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.36, 0, TAU);
  pen.fill();
  pen.fillStyle = '#8C9298';
  pen.beginPath();
  pen.moveTo(w / 2, h / 2);
  pen.arc(w / 2, h / 2, w * 0.36, -0.35, 0.35);
  pen.closePath();
  pen.fill();
}

// The floor: pale grey, a ring inlaid round the middle, darker toward the wall.
function carFloor(pen, w, h) {
  pen.fillStyle = '#C6CACD';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#EEF0F1';
  pen.lineWidth = Math.max(2, w * 0.02);
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.3, 0, TAU);
  pen.stroke();
  const edge = pen.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.6);
  edge.addColorStop(0, 'rgba(50, 54, 60, 0)');
  edge.addColorStop(1, 'rgba(50, 54, 60, 0.4)');
  pen.fillStyle = edge;
  pen.fillRect(0, 0, w, h);
}

// An orange-lit display (25): a warm glow, a fine grid, a schematic in dark line, small blocks of
// colour, and the darker rim of its oval.
// The materials of the cockpit and the car are the ones the ship's other rooms are made of (kit.js):
// enamel, brushed metal, leather and polished stone, photographed, laid over the colour each has. A
// royal yacht's: hardly any grime. `fill` is how much of the room's own soft light each takes back.
const WORN = { ship: 'naboo', room: 'room', ahead: 0, dirt: '#5A5450', scale: 1.4, grime: 0.03, chips: 0, relief: 0, spread: 0.04, mirror: 0.25 };
const ENAMEL = { ...WORN, set: 'plastic', setScale: 0.6, setStrength: [0.5, 1.6, 1] };
const BRUSHED = { ...WORN, set: 'metal', setScale: 0.4, setStrength: [1.2, 1.6, 1.2], mirror: 0.55 };
const LEATHER = { ...WORN, set: 'leather', setScale: 0.5, setStrength: [0.8, 5, 2.5], mirror: 0.35 };

const DARK_LINE = 'rgba(92, 26, 4, 0.85)';
function orange(kind) {
  return (pen, w, h) => {
    const glow = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.6);
    glow.addColorStop(0, '#FFB872');
    glow.addColorStop(0.7, '#FF8A2A');
    glow.addColorStop(1, '#D9581A');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = 'rgba(140, 50, 10, 0.3)';
    pen.lineWidth = 1;
    for (let i = 1; i < 12; i += 1) {
      pen.beginPath();
      pen.moveTo((w * i) / 12, 0);
      pen.lineTo((w * i) / 12, h);
      pen.moveTo(0, (h * i) / 6);
      pen.lineTo(w, (h * i) / 6);
      pen.stroke();
    }
    pen.strokeStyle = DARK_LINE;
    pen.lineWidth = Math.max(2, h * 0.025);
    if (kind === 'ship') {
      // The ship from above: the needle, the wings and the two pods.
      const [cx, cy, l] = [w * 0.5, h * 0.5, w * 0.36];
      pen.beginPath();
      pen.moveTo(cx - l, cy);
      pen.lineTo(cx + l * 0.35, cy - h * 0.12);
      pen.lineTo(cx + l * 0.7, cy);
      pen.lineTo(cx + l * 0.35, cy + h * 0.12);
      pen.closePath();
      pen.stroke();
      for (const s of [-1, 1]) {
        pen.beginPath();
        pen.ellipse(cx + l * 0.45, cy + s * h * 0.3, l * 0.3, h * 0.07, 0, 0, TAU);
        pen.stroke();
        pen.beginPath();
        pen.moveTo(cx + l * 0.1, cy + s * h * 0.1);
        pen.lineTo(cx + l * 0.35, cy + s * h * 0.25);
        pen.stroke();
      }
    } else if (kind === 'graph') {
      for (const [k, a] of [[0.35, 0.18], [0.6, 0.12]]) {
        pen.beginPath();
        for (let i = 0; i <= 30; i += 1) pen.lineTo(w * (0.12 + i * 0.025), h * (k + Math.sin(i * 0.45 + k * 7) * a));
        pen.stroke();
      }
    } else if (kind === 'radar') {
      for (const k of [0.38, 0.26, 0.14]) {
        pen.beginPath();
        pen.arc(w / 2, h / 2, w * k, 0, TAU);
        pen.stroke();
      }
      pen.beginPath();
      pen.moveTo(w * 0.1, h / 2);
      pen.lineTo(w * 0.9, h / 2);
      pen.moveTo(w / 2, h * 0.1);
      pen.lineTo(w / 2, h * 0.9);
      pen.stroke();
    } else {
      for (let i = 0; i < 6; i += 1) {
        pen.fillStyle = DARK_LINE;
        pen.fillRect(w * (0.2 + i * 0.1), h * (0.75 - 0.08 * ((i * 3) % 5)), w * 0.06, h * (0.08 * ((i * 3) % 5) + 0.05));
      }
    }
    for (const [x, y, colour] of [[0.18, 0.3, '#3FD7E8'], [0.78, 0.62, '#4FE07A'], [0.7, 0.28, '#3FD7E8']]) {
      pen.fillStyle = colour;
      pen.fillRect(w * x, h * y, w * 0.07, h * 0.1);
    }
    pen.strokeStyle = '#7A2A08';
    pen.lineWidth = Math.max(3, h * 0.05);
    pen.beginPath();
    pen.ellipse(w / 2, h / 2, w / 2 - pen.lineWidth / 2, h / 2 - pen.lineWidth / 2, 0, 0, TAU);
    pen.stroke();
  };
}

// The round orange gauge on the starboard wall (18, 21): rings of red, orange and yellow round a
// bright middle, ticks round its rim.
function gauge(pen, w, h) {
  const [cx, cy, r] = [w / 2, h / 2, w / 2];
  for (const [k, colour] of [[1, '#3A1410'], [0.9, '#C8361E'], [0.72, '#FF8A2A'], [0.52, '#FFC24A'], [0.3, '#FFE9A8'], [0.12, '#C8361E']]) {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(cx, cy, r * k, 0, TAU);
    pen.fill();
  }
  pen.strokeStyle = '#3A1410';
  pen.lineWidth = Math.max(2, w * 0.02);
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * TAU;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 0.74, cy + Math.sin(a) * r * 0.74);
    pen.lineTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
    pen.stroke();
  }
}

// The grille on the instrument shelf (19): rows of round ports, each crossed.
function grille(pen, w, h) {
  pen.fillStyle = '#2A2C30';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#B9BDC2';
  pen.lineWidth = Math.max(2, h * 0.04);
  const r = h * 0.3;
  for (let i = 0; i < 3; i += 1) {
    const cx = w * (0.2 + i * 0.3);
    pen.beginPath();
    pen.arc(cx, h / 2, r, 0, TAU);
    pen.moveTo(cx - r * 0.7, h / 2 - r * 0.7);
    pen.lineTo(cx + r * 0.7, h / 2 + r * 0.7);
    pen.moveTo(cx + r * 0.7, h / 2 - r * 0.7);
    pen.lineTo(cx - r * 0.7, h / 2 + r * 0.7);
    pen.stroke();
  }
}

// The small screens on the shelf: dark, with red and green readings.
function readings(pen, w, h) {
  pen.fillStyle = '#0E1114';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i += 1) {
    pen.fillStyle = i % 2 ? '#FF4436' : '#5BEA7A';
    pen.fillRect(w * (0.1 + i * 0.17), h * (0.25 + (i % 3) * 0.18), w * 0.1, h * 0.12);
  }
  pen.strokeStyle = '#5BEA7A';
  pen.lineWidth = 2;
  pen.beginPath();
  for (let i = 0; i <= 20; i += 1) pen.lineTo(w * (0.05 + i * 0.045), h * (0.82 - 0.1 * Math.abs(Math.sin(i * 0.9))));
  pen.stroke();
}

// One metre of the windscreen's frames (24, 25): white, ruled with fine panel lines, small fittings.
function framePanel(pen, w, h) {
  pen.fillStyle = '#E2E1DC';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(96, 100, 108, 0.65)';
  pen.lineWidth = Math.max(1.5, w * 0.006);
  pen.beginPath();
  for (const [x0, y0, x1, y1] of [[0.12, 0, 0.12, 0.62], [0.12, 0.62, 0.3, 0.8], [0.3, 0.8, 0.3, 1], [0.62, 0, 0.62, 0.35], [0.62, 0.35, 0.82, 0.5], [0.82, 0.5, 0.82, 1], [0, 0.42, 0.12, 0.42], [0.62, 0.72, 0.82, 0.72]]) {
    pen.moveTo(x0 * w, y0 * h);
    pen.lineTo(x1 * w, y1 * h);
  }
  pen.stroke();
  for (const [x, y, iw, ih] of [[0.36, 0.14, 0.14, 0.08], [0.4, 0.5, 0.06, 0.16], [0.88, 0.2, 0.07, 0.05]]) {
    pen.fillStyle = 'rgba(80, 84, 92, 0.5)';
    pen.fillRect(x * w, y * h, iw * w, ih * h);
    pen.fillStyle = 'rgba(255, 255, 255, 0.6)';
    pen.fillRect(x * w, (y + ih) * h, iw * w, 1.5);
  }
}

// The lit word over the navigator's rotary.
function homeWord(pen, w, h) {
  pen.fillStyle = '#0B1A14';
  pen.fillRect(0, 0, w, h);
  text(pen, 'HOME', w / 2, h * 0.74, { font: fitFont(pen, 'HOME', w * 0.84, Math.round(h * 0.7), FACE, 700, 2), color: '#9CFFB8', align: 'center', track: '2px' });
}

// One picture holds everything drawn already lit: the car, the displays, the gauge, the shelf's
// fittings and the colours of the lit keys, so all of it draws as a few meshes. Where each part lies
// on it, [x, y, w, h] in its pixels.
const ATLAS = 1024;
const AT = {
  wall: [0, 0, 256, 512],
  leaf: [256, 0, 128, 512],
  ceiling: [384, 0, 256, 256],
  floor: [640, 0, 256, 256],
  outer: [384, 264, 256, 248],
  ovalShip: [0, 520, 256, 128],
  ovalGraph: [256, 520, 320, 144],
  ovalBars: [576, 520, 256, 128],
  radar: [832, 520, 160, 160],
  gauge: [560, 680, 160, 160],
  grille: [160, 680, 192, 96],
  readings: [352, 680, 192, 96],
  sideScan: [0, 784, 464, 224],
};
const SOLID = { white: '#ECEEEE', dark: '#2A2D31', green: GLOWS.green, red: GLOWS.red, amber: '#FFB627', glow: '#F4F6FF', pink: '#FF6A88' };
Object.keys(SOLID).forEach((key, i) => {
  AT[key] = [896 + (i % 4) * 32, 264 + Math.floor(i / 4) * 32, 28, 28];
});

function atlas(pen) {
  const paint = (key, draw) => {
    const [x, y, w, h] = AT[key];
    pen.save();
    pen.translate(x, y);
    pen.beginPath();
    pen.rect(0, 0, w, h);
    pen.clip();
    draw(pen, w, h);
    pen.restore();
  };
  for (const [key, colour] of Object.entries(SOLID)) {
    paint(key, (p, w, h) => {
      p.fillStyle = colour;
      p.fillRect(0, 0, w, h);
    });
  }
  for (const [key, draw] of [['wall', carWall], ['leaf', carLeaf], ['ceiling', carCeiling], ['floor', carFloor], ['outer', carOuter], ['ovalShip', orange('ship')], ['ovalGraph', orange('graph')], ['ovalBars', orange('bars')], ['radar', orange('radar')], ['gauge', gauge], ['grille', grille], ['readings', readings], ['sideScan', sideScanPicture]]) paint(key, draw);
}

// The uv of a point of one part of the atlas, u across and v up it; of the four corners of a quad
// laid over [u0, v0, u1, v1] of it, in the order quad() takes them.
const uvOf = (key, u, v) => {
  const [x, y, w, h] = AT[key];
  return [(x + u * w) / ATLAS, 1 - (y + (1 - v) * h) / ATLAS];
};
const uvRect = (key, [u0, v0, u1, v1] = [0, 0, 1, 1]) => [uvOf(key, u0, v0), uvOf(key, u1, v0), uvOf(key, u1, v1), uvOf(key, u0, v1)];

// Every corner put in `into` since `from` takes the middle of a plain part: one solid colour.
function solid(into, from, key) {
  const [u, v] = uvOf(key, 0.5, 0.5);
  for (let i = from; i < into.uv.length; i += 2) {
    into.uv[i] = u;
    into.uv[i + 1] = v;
  }
}

// A flat picture of the atlas, w by h, about `c`, `across` its way right as it is read.
function picture(into, key, c, across, up, w, h) {
  const at = (i, j) => add(c, add(scale(across, (i * w) / 2), scale(up, (j * h) / 2)));
  quad(into, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], cross(across, up), uvRect(key));
}

let made = null;
function own() {
  if (made) return made;
  // The frames between the panes catch the day through them, so they take the most of the room's soft
  // light and read pale and ruled against the glass (24, 25), not as dark bars in the room's red.
  const frame = painted(framePanel, [256, 256], { rough: 0.45, metal: 0.05 });
  wear(frame, { ...ENAMEL, fill: 4.5 });
  // The alcove in the back wall is the reddest place aboard (18, 20): pale, and lit by the red lamp
  // that stands before it.
  const alcove = std('#7F7B7F', { rough: 0.6, metal: 0.02 });
  wear(alcove, { ...ENAMEL, fill: 1.4, tint: '#FF8A84' });
  // The car's walls, floor and leaves are enamel too, drawn on the same picture: inside, under the
  // big lamp of its ceiling, and outside, in whatever light the hold throws on them.
  const picture = canvasTex(ATLAS, ATLAS, atlas);
  const enamelled = (light) => {
    const material = std('#FFFFFF', { rough: 0.42, metal: 0.04, flat: false });
    material.map = picture;
    return wear(material, { ...ENAMEL, fill: light, tint: '#FFF8F0' });
  };
  made = {
    atlas: new THREE.MeshBasicMaterial({ map: picture, toneMapped: false, fog: false }),
    lamplit: enamelled(11),
    casing: enamelled(1.2),
    shaft: basic('#2A2E33', { fog: false, side: THREE.DoubleSide }),
    frame,
    strip: basic('#B8F2F4', { fog: false }),
    tell: basic('#FFB627', { fog: false }),
    alcove,
  };
  return made;
}

function sideScanPicture(pen, w, h) {
  pen.fillStyle = '#2A0B21';
  pen.fillRect(0, 0, w, h);
  const route = (points, fill, stroke) => {
    pen.beginPath();
    points.forEach(([x, y], i) => pen[i ? 'lineTo' : 'moveTo'](x * w, y * h));
    pen.closePath();
    if (fill) {
      pen.fillStyle = fill;
      pen.fill();
    }
    pen.strokeStyle = stroke;
    pen.stroke();
  };
  const stations = [];
  for (let i = 0; i < 24; i += 1) {
    const a = i * TAU / 24;
    stations.push([0.5 + 0.43 * Math.cos(a), 0.55 + 0.29 * Math.sin(a), 0.18 + (i * 11 % 9) * 0.029, Math.sin(a)]);
  }
  pen.lineWidth = 1.35;
  for (const [x, y, high, front] of stations.sort((a, b) => a[3] - b[3])) {
    const phase = (y - 0.24) / 0.6;
    const color = front > 0 ? 'rgba(155,88,208,0.34)' : 'rgba(246,116,43,0.34)';
    const light = front > 0 ? '#9D61C3' : '#E39249';
    const a = x - 0.023;
    const b = x + 0.023;
    const top = Math.max(0.13, y - high);
    const lower = Math.min(0.91, y + 0.147);
    route([[a, top], [b, top], [b, lower], [a, lower]], color, light);
    route([[a, top], [a + 0.017, top - 0.047], [b + 0.017, top - 0.047], [b, top]], 'rgba(255,162,87,0.29)', light);
    route([[b, top], [b + 0.017, top - 0.047], [b + 0.017, lower - 0.047], [b, lower]], 'rgba(111,47,149,0.41)', light);
    if (phase < 0.3) continue;
    route([[a, lower - 0.13], [b, lower - 0.13], [b, lower - 0.125], [a, lower - 0.125]], null, light);
  }
  const core = pen.createLinearGradient(w * 0.40, 0, w * 0.60, 0);
  core.addColorStop(0, '#DA7234');
  core.addColorStop(0.5, '#633249');
  core.addColorStop(1, '#F18A36');
  route([[0.405, 0.22], [0.59, 0.22], [0.59, 0.64], [0.56, 0.72], [0.445, 0.72], [0.405, 0.64]], core, '#E49D5D');
  pen.fillStyle = '#FFB66C';
  pen.beginPath();
  pen.ellipse(w * 0.498, h * 0.216, w * 0.093, h * 0.052, 0, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#FFC17D';
  for (let i = 0; i < 8; i += 1) {
    const y = h * (0.31 + i * 0.038);
    pen.beginPath();
    pen.moveTo(w * 0.456, y - 5);
    pen.lineTo(w * 0.467, y);
    pen.moveTo(w * 0.548, y - 5);
    pen.lineTo(w * 0.537, y);
    pen.stroke();
  }
  pen.beginPath();
  pen.ellipse(w * 0.5, h * 0.36, w * 0.46, h * 0.242, 0, 0.07, Math.PI - 0.07);
  pen.stroke();
  route([[0.33, 1], [0.445, 0.77], [0.55, 0.77], [0.67, 1]], '#FBC193', '#FFDAAA');
  route([[0.42, 0], [0.575, 0], [0.5, 0.12]], '#F9AA73', '#FFD4A4');
}

// The hyperdrive's readout, which every Star Wars ship shows alike (world/hyperdrive.js), in the
// lower sector of the pilot's scope, under whatever the scope is showing.
function driveSector(pen, w, h, now) {
  readout(pen, w * 0.254, h * 0.707, w * 0.492, h * 0.129, now);
}

function scopeScan(pen, w, h, view) {
  pen.fillStyle = '#101A22';
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.scale(w / 512, h / 512);
  pen.translate(256, 256);
  const arc = (radius, a, b, color, width) => {
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.beginPath();
    pen.arc(0, 0, radius, a * DEG, b * DEG);
    pen.stroke();
  };
  arc(239, 0, 360, '#DE7434', 15);
  arc(228, 0, 360, '#FFC480', 7);
  arc(221, 0, 360, '#B97E55', 6);
  for (const [a, b] of [[-168, -125], [-116, -97], [-83, -64], [-55, -11], [0, 54], [126, 180]]) arc(207, a, b, '#C06F42', 3.5);
  for (const a of [-129, -92, -54]) arc(194, a - 4, a + 4, '#E5A35D', 29);
  for (let i = 0; i < 68; i += 1) {
    const a = i * TAU / 68;
    const wide = i % 4 === 0;
    const c = Math.cos(a);
    const s = Math.sin(a);
    if (i > 10 && i < 24) continue;
    scanLine(pen, [[c * 205, s * 205], [c * (wide ? 187 : 198), s * (wide ? 187 : 198)]], '#CE9472', wide ? 2.2 : 1.1);
  }

  // Blockade control ship in a broken crescent, with a separate globe, dorsal spire and raised modules.
  const plan = (a, radius, y = 0) => [Math.cos(a) * radius, Math.sin(a) * radius * 0.39 + y];
  for (let i = 0; i < 33; i += 1) {
    const a = (109 + i * 10.8) * DEG;
    const b = a + 10.8 * DEG;
    if (i === 32) continue;
    const outsideRadius = 162 + (i * 3 % 7);
    const insideRadius = 82 + (i * 7 % 9);
    const topA = plan(a, outsideRadius, 3);
    const topB = plan(b, outsideRadius, 3);
    const innerA = plan(a, insideRadius, -1);
    const innerB = plan(b, insideRadius, -1);
    const bottomA = plan(a, outsideRadius - 8, 24);
    const bottomB = plan(b, outsideRadius - 8, 24);
    const front = Math.sin((a + b) / 2) > 0;
    scanFace(pen, [topA, topB, innerB, innerA], front ? '#277688' : '#164D5E', '#60AEBB');
    scanFace(pen, front ? [topA, topB, bottomB, bottomA] : [innerA, innerB, plan(b, insideRadius + 8, 17), plan(a, insideRadius + 8, 17)], front ? '#195364' : '#103745', '#468798');
    for (const radius of [111, 139, 150]) scanLine(pen, [plan(a, radius), plan(b, radius)], '#519AAB', 1.1);
    if (i % 4 !== 0) continue;
    const [x, y] = plan((a + b) / 2, 130);
    scanFace(pen, [[x - 7, y - 2], [x - 3, y - 17], [x + 5, y - 19], [x + 9, y - 3]], '#2C8092', '#8BD5D3');
  }
  for (const x of [-16, -7, 8, 17]) scanLine(pen, [[x * 0.96, -96], [x * 0.72, -42]], '#427E94', 2.0);
  scanFace(pen, [[-12, -31], [-6, -96], [2, -118], [11, -93], [14, -35]], '#225E74', '#7AC7D5');
  scanLine(pen, [[0, -44], [0, -114]], '#A9F2EE', 2);
  const globe = pen.createRadialGradient(-11, -30, 4, 0, -17, 39);
  globe.addColorStop(0, '#6DC9D4');
  globe.addColorStop(1, '#194357');
  pen.fillStyle = globe;
  pen.beginPath();
  pen.arc(0, -13, 36, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#6CB6BD';
  pen.lineWidth = 1.7;
  pen.stroke();
  for (const r of [9, 20]) {
    pen.beginPath();
    pen.ellipse(0, -13, r, 36, -0.31, 0, TAU);
    pen.stroke();
  }
  pen.beginPath();
  pen.ellipse(0, -13, 35, 13, -0.31, 0, TAU);
  pen.stroke();
  for (const [s, p] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    scanLine(pen, [[s * 40, p * 37], [s * 102, p * 89], [s * 152, p * 89]], '#57C9D9', 3);
  }
  scanLine(pen, [[-218, 20], [218, 20]], 'rgba(229,172,107,0.65)', 1.6);
  pen.restore();
  driveSector(pen, w, h, view.now);
}

function scanLine(pen, points, color, width = 1.2) {
  pen.beginPath();
  points.forEach(([x, y], i) => pen[i ? 'lineTo' : 'moveTo'](x, y));
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.stroke();
}

function scanFace(pen, points, fill, edge) {
  pen.beginPath();
  points.forEach(([x, y], i) => pen[i ? 'lineTo' : 'moveTo'](x, y));
  pen.closePath();
  pen.fillStyle = fill;
  pen.fill();
  pen.strokeStyle = edge;
  pen.lineWidth = 0.9;
  pen.stroke();
}

const ORANGE = '#FF8A2A';
const CYAN = '#6FF0FF';

// The session list replaces the scan when the owner works the scope; the hyperdrive's readout
// keeps the lower sector.
function scopeView(pen, w, h, view) {
  const [cx, cy, R] = [w / 2, h / 2, w / 2];
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = '#E6E4DF';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#081619';
  pen.beginPath();
  pen.arc(cx, cy, R * 0.97, 0, TAU);
  pen.fill();
  pen.strokeStyle = ORANGE;
  pen.lineWidth = R * 0.06;
  pen.beginPath();
  pen.arc(cx, cy, R * 0.93, 0, TAU);
  pen.stroke();
  pen.lineWidth = Math.max(2, R * 0.014);
  pen.beginPath();
  pen.arc(cx, cy, R * 0.85, 0, TAU);
  pen.stroke();
  // Ticks round the rim, none over the lower sector; three bright blocks over the top.
  for (let k = 0; k < 72; k += 1) {
    const a = (k / 72) * TAU;
    if (a > 55 * DEG && a < 125 * DEG) continue;
    const long = k % 6 === 0 ? 0.09 : 0.045;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * R * 0.85, cy + Math.sin(a) * R * 0.85);
    pen.lineTo(cx + Math.cos(a) * R * (0.85 - long), cy + Math.sin(a) * R * (0.85 - long));
    pen.stroke();
  }
  pen.strokeStyle = '#FFB37A';
  pen.lineWidth = R * 0.07;
  for (const a of [-118, -90, -62]) {
    pen.beginPath();
    pen.arc(cx, cy, R * 0.89, (a - 5) * DEG, (a + 5) * DEG);
    pen.stroke();
  }
  // Inside the ring from here on.
  pen.save();
  pen.beginPath();
  pen.arc(cx, cy, R * 0.83, 0, TAU);
  pen.clip();
  // The cyan wire-frame: a ring ship with its middle sphere, seen from a little above.
  pen.strokeStyle = CYAN;
  pen.globalAlpha = 0.85;
  pen.lineWidth = Math.max(2, R * 0.012);
  const [sx, sy] = [cx, cy - R * 0.52];
  for (const [rx, ry] of [[0.5, 0.13], [0.3, 0.07]]) {
    pen.beginPath();
    pen.ellipse(sx, sy, R * rx, R * ry, 0, 0.3, TAU - 0.3);
    pen.stroke();
  }
  pen.beginPath();
  pen.arc(sx, sy - R * 0.02, R * 0.09, 0, TAU);
  pen.stroke();
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * TAU;
    pen.beginPath();
    pen.moveTo(sx + Math.cos(a) * R * 0.3, sy + Math.sin(a) * R * 0.07);
    pen.lineTo(sx + Math.cos(a) * R * 0.5, sy + Math.sin(a) * R * 0.13);
    pen.stroke();
  }
  pen.globalAlpha = 1;
  pen.strokeStyle = 'rgba(255, 138, 42, 0.7)';
  pen.lineWidth = 1.5;
  pen.beginPath();
  pen.moveTo(cx - R * 0.8, cy - R * 0.24);
  pen.lineTo(cx + R * 0.8, cy - R * 0.24);
  pen.stroke();
  text(pen, 'SESSIONS', cx, cy - R * 0.29, { font: fitFont(pen, 'SESSIONS', R * 0.6, Math.round(R * 0.085), FACE, 700, 2), color: ORANGE, align: 'center', track: '2px' });
  // The sessions, each on its own row, clipped to the chord of the ring at that row.
  const line = R * 0.14;
  const rowAt = (i) => cy - R * 0.08 + i * line;
  const chord = (y) => Math.sqrt(Math.max(0, (R * 0.8) ** 2 - (y - cy) ** 2));
  const row = (i, draw) => {
    const y = rowAt(i);
    const half = chord(y + line * 0.3) - R * 0.04;
    pen.save();
    pen.beginPath();
    pen.rect(cx - half, y - line * 0.8, 2 * half, line);
    pen.clip();
    draw(y, cx - half, cx + half);
    pen.restore();
  };
  if (view.empty) {
    EMPTY.forEach((words, i) => row(i, (y, left, right) => text(pen, words, cx, y, { font: fitFont(pen, words, right - left, Math.round(R * 0.1), FACE, 700, 0), color: '#DCEFF8', align: 'center' })));
  } else {
    const shown = ranked(view.sessions).slice(0, 4);
    if (!shown.length) row(0, (y, left, right) => text(pen, 'NO SESSIONS', cx, y, { font: fitFont(pen, 'NO SESSIONS', right - left, Math.round(R * 0.09), FACE, 700, 0), color: CYAN, align: 'center' }));
    shown.forEach((entry, i) => row(i, (y, left, right) => {
      const hue = STATE[entry.status] ?? STATE.unknown;
      const word = WORD[entry.status] ?? WORD.unknown;
      pen.fillStyle = hue;
      pen.beginPath();
      pen.arc(left + R * 0.035, y - R * 0.032, R * 0.028, 0, TAU);
      pen.fill();
      const wordFont = fitFont(pen, word, (right - left) * 0.42, Math.round(R * 0.075), FACE, 700, 0);
      pen.font = wordFont;
      const room = right - left - R * 0.09 - pen.measureText(word).width - R * 0.04;
      const name = entry.name ?? '';
      text(pen, name, left + R * 0.085, y, { font: fitFont(pen, name, Math.max(10, room), Math.round(R * 0.09), FACE, 600, 0), color: '#E6F4FA' });
      text(pen, word, right, y, { font: wordFont, color: entry.status === 'blocked' ? '#FF4B3E' : hue, align: 'right' });
    }));
    if (view.sessions.length > shown.length) text(pen, `+ ${view.sessions.length - shown.length} MORE`, cx, rowAt(3) + line * 0.55, { font: fitFont(pen, `+ ${view.sessions.length - shown.length} MORE`, R * 0.5, Math.round(R * 0.06), FACE, 600, 0), color: CYAN, align: 'center' });
  }
  pen.restore();
  driveSector(pen, w, h, view.now);
}

function repaint(item, key, paint, view) {
  if (item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

// One skin of the car's cylinder, radius r, from y0 to y1, round from angle a0 to a1 (0 is forward,
// +x is a quarter turn round), facing in (inside) or out.
function skin(into, r, y0, y1, a0, a1, steps, inward, key) {
  const at = (a, y) => [r * Math.sin(a), y, r * Math.cos(a)];
  for (let i = 0; i < steps; i += 1) {
    const [a, b] = [a0 + ((a1 - a0) * i) / steps, a0 + ((a1 - a0) * (i + 1)) / steps];
    const n = [0, 1].map((k) => scale([Math.sin(k ? b : a), 0, Math.cos(k ? b : a)], inward ? -1 : 1));
    const [ua, ub] = [((a % TAU) + TAU) % TAU, ((b % TAU) + TAU) % TAU].map((v) => (v / TAU) * 4 % 1);
    const v0 = y0 / CAR.tall;
    const v1 = Math.min(1, y1 / CAR.tall);
    quad(into, [at(a, y0), at(b, y0), at(b, y1), at(a, y1)], scale(add(n[0], n[1]), 0.5), [uvOf(key, ua, v0), uvOf(key, ub || 1, v0), uvOf(key, ub || 1, v1), uvOf(key, ua, v1)], [n[0], n[1], n[1], n[0]]);
  }
}

// The car, its floor at the group's origin, its middle over CAR: the two skins of its cylinder,
// cut by the aft and forward doorways, its floor and its ceiling with the round lamp, painted as lit;
// and the two curved leaves, each a group of its own that rides round between the skins.
function car(parent, level) {
  const o = own();
  const group = new THREE.Group();
  group.name = `naboo-lift-car-${level < 0 ? 'lower' : 'hold'}`;
  group.position.set(CAR.x, level, CAR.z);
  parent.add(group);
  const body = bin();                               // inside, under the car's lamp
  const shell = bin();                              // outside
  const lit = bin();                                // the lamp and the keys
  const [R, I, D, Y, T] = [CAR.r, CAR.inner, CAR.door, CAR.high, CAR.tall];
  for (const [r, inward, key, y0, y1] of [[I, true, 'wall', 0, T], [R, false, 'outer', -0.1, CAR.top]]) {
    const edge = Math.asin(D / r);
    // The wall either side, between the doorways, full height; over each doorway, above its head.
    const side = inward ? body : shell;
    skin(side, r, y0, y1, edge, Math.PI - edge, 24, inward, key);
    skin(side, r, y0, y1, Math.PI + edge, TAU - edge, 24, inward, key);
    skin(side, r, Y, y1, -edge, edge, 12, inward, key);
    skin(side, r, Y, y1, Math.PI - edge, Math.PI + edge, 12, inward, key);
  }
  // The jambs between the skins, and the head of each doorway.
  for (const end of [1, -1]) {
    for (const side of [-1, 1]) {
      const zi = end * Math.sqrt(I * I - D * D);
      const zo = end * Math.sqrt(R * R - D * D);
      quad(body, [[side * D, 0, zi], [side * D, 0, zo], [side * D, Y, zo], [side * D, Y, zi]], [-side, 0, 0], uvRect('white'));
    }
    const round = spread(-Math.asin(D / R), Math.asin(D / R), 13);
    const head = round.map((a) => [R * Math.sin(a), Y, end * R * Math.cos(a)]);
    const back = round.map((a) => {
      const x = R * Math.sin(a);
      return [x, Y, end * Math.sqrt(I * I - x * x)];
    });
    ribbon(body, head, back, () => [0, -1, 0], () => uvRect('white'));
  }
  // The floor inside, the ceiling with its lamp, the top over it, and the floor's underside.
  disc(body, [0, 0.002, 0], [1, 0, 0], [0, 0, -1], I, I, 48, (u, v) => uvOf('floor', u, v));
  disc(lit, [0, T, 0], [1, 0, 0], [0, 0, 1], I, I, 48, (u, v) => uvOf('ceiling', u, v));
  let from = shell.uv.length;
  disc(shell, [0, CAR.top, 0], [1, 0, 0], [0, 0, -1], R, R, 48, () => [0, 0]);
  disc(shell, [0, -0.1, 0], [1, 0, 0], [0, 0, 1], R, R, 48, () => [0, 0]);
  solid(shell, from, 'white');
  // The call keys inside, on the wall by the forward doorway to starboard: a white plate, two lit keys.
  const keyAt = (a, y, lift) => [(I - lift) * Math.sin(a), y, (I - lift) * Math.cos(a)];
  const plateA = -58 * DEG;
  from = body.uv.length;
  block(body, keyAt(plateA, 1.2, 0.012), [[Math.cos(plateA), 0, -Math.sin(plateA)], UP, [-Math.sin(plateA), 0, -Math.cos(plateA)]], [0.07, 0.12, 0.012]);
  solid(body, from, 'white');
  for (const [dy, key] of [[0.05, 'green'], [-0.05, 'amber']]) {
    from = lit.uv.length;
    block(lit, keyAt(plateA, 1.2 + dy, 0.03), [[Math.cos(plateA), 0, -Math.sin(plateA)], UP, [-Math.sin(plateA), 0, -Math.cos(plateA)]], [0.035, 0.022, 0.008]);
    solid(lit, from, key);
  }
  mesh(group, body, o.lamplit, 'naboo-car-inside');
  mesh(group, shell, o.casing, 'naboo-car-casing');
  mesh(group, lit, o.atlas, 'naboo-car-lamp');
  if (level < 0) {
    hitBox(group, 'naboo-lift-call-deck', 0.14, 0.32, 0.15, ...keyAt(plateA, 1.2, 0.034));
  }
  // The leaves: one in each doorway, a curve of the wall a little wider than the doorway, its two
  // faces and its edges, built about its own middle so the group can ride round the axis.
  const leaves = { aft: [], fore: [] };
  for (const [end, r] of [[1, LEAF.fore], [-1, LEAF.aft]]) {
    const leaf = new THREE.Group();
    leaf.position.set(0, 0, end * r);
    leaf.userData.end = end;
    leaf.userData.r = r;
    group.add(leaf);
    const span = Math.asin(D / r) + LEAF.over;
    const base = end > 0 ? 0 : Math.PI;
    const round = spread(base - span, base + span, 17);
    const point = (a, rr, y) => [rr * Math.sin(a), y, rr * Math.cos(a) - end * r];
    for (const [rr, out, key, material] of [[r - 0.005, false, 'leaf', o.lamplit], [r + 0.005, true, 'outer', o.casing]]) {
      const faces = bin();
      for (let i = 0; i < round.length - 1; i += 1) {
        const [a, b] = [round[i], round[i + 1]];
        const n = scale([Math.sin((a + b) / 2), 0, Math.cos((a + b) / 2)], out ? 1 : -1);
        const [u0, u1] = [i / (round.length - 1), (i + 1) / (round.length - 1)];
        quad(faces, [point(a, rr, 0.01), point(b, rr, 0.01), point(b, rr, Y + 0.04), point(a, rr, Y + 0.04)], n, uvRect(key, [u0, 0, u1, (Y + 0.04) / T]));
      }
      mesh(leaf, faces, material, 'naboo-car-leaf');
    }
    leaves[end > 0 ? 'fore' : 'aft'].push(leaf);
  }
  return { group, leaves, level };
}

// Set a car: how high its floor is, and how far open its aft and forward leaves are, 0 to 1. Each
// leaf rides round the car's axis, the aft one toward port and the forward one toward starboard:
// its middle at its radius, turned with it.
function setCar(entry, y, aft, fore) {
  entry.group.position.y = y;
  for (const [list, open] of [[entry.leaves.aft, aft], [entry.leaves.fore, fore]]) {
    for (const leaf of list) {
      const { end, r } = leaf.userData;
      const swing = LEAF.swing * clamp(open);
      leaf.position.set(-end * r * Math.sin(swing), 0, end * r * Math.cos(swing));
      leaf.rotation.y = -swing;
    }
  }
}

// A lift's call panel at `at`, its face toward `out`: a white plate with its two lit keys, and the
// unseen box that is pointed at to work it, named `name`.
function callPanel(zone, heaps, name, at, out) {
  const across = unit(cross(UP, out));
  const axes = [across, UP, out];
  block(heaps.ivory, add(at, scale(out, 0.012)), axes, [0.08, 0.14, 0.012]);
  block(heaps.gasket, add(at, scale(out, 0.004)), axes, [0.095, 0.155, 0.004]);
  block(heaps.green, add(at, add([0, 0.055, 0], scale(out, 0.03))), axes, [0.03, 0.025, 0.006]);
  block(heaps.amber, add(at, add([0, -0.055, 0], scale(out, 0.03))), axes, [0.03, 0.025, 0.006]);
  return hitBox(zone, name, Math.abs(out[0]) > 0.5 ? 0.12 : 0.3, 0.42, Math.abs(out[0]) > 0.5 ? 0.3 : 0.12, ...add(at, scale(out, 0.04)));
}

// Dark field tiles with pale inlaid checks and a curved threshold fan, as on the set floor.
function deckFinish(pen, w, h) {
  pen.fillStyle = '#28292D';
  pen.fillRect(0, 0, w, h);
  const [tileW, tileH] = [w / 9, h / 10];
  for (let row = 0; row < 10; row += 1) {
    for (let col = 0; col < 9; col += 1) {
      const pale = (row < 3 && (row + col) % 2 === 0) || (row < 7 && (col === 1 || col === 7));
      pen.fillStyle = pale ? ['#AAA6A0', '#B9B4AA'][(row + col / 2) % 2 > 0.5 ? 1 : 0] : ['#242528', '#2C2D32', '#35363A'][(col * 13 + row * 7) % 3];
      pen.fillRect(col * tileW + 1, row * tileH + 1, tileW - 2, tileH - 2);
    }
  }
  pen.lineWidth = 2;
  pen.strokeStyle = '#A8A39C';
  pen.beginPath();
  pen.ellipse(w / 2, h * 0.015, w * 0.43, h * 0.15, 0, 0, Math.PI);
  pen.stroke();
}

const finish = {
  ivory: std('#DCDADD', { rough: 0.47, metal: 0.07 }),
  edge: std('#A9A5A2', { rough: 0.44, metal: 0.2 }),
  seam: std('#555255', { rough: 0.58, metal: 0.2 }),
  cushion: std('#2D2A2C', { rough: 0.46, metal: 0.04 }),
  trim: std('#AEB3BB', { rough: 0.32, metal: 0.48 }),
  gasket: std('#202A32', { rough: 0.54, metal: 0.06 }),
  glove: std('#3F3C40', { rough: 0.53, metal: 0.07 }),
};
for (const [key, grain] of Object.entries({
  ivory: { ...ENAMEL, fill: 2.2 },
  edge: { ...ENAMEL, fill: 2 },
  seam: BRUSHED,
  cushion: { ...LEATHER, fill: 2.4 },
  trim: { ...BRUSHED, setStrength: [0.7, 1.4, 1], mirror: 0.2, fill: 0.6 },
  gasket: { ...ENAMEL, setStrength: [0.5, 2, 1.4], fill: 2 },
  glove: { ...LEATHER, fill: 2 },
})) wear(finish[key], grain);
const POLISHED = { ...WORN, set: 'marble', setScale: 2.4, setStrength: [0.14, 0.2, 0.06], mirror: 0.45, fill: 1.4 };

const MATERIALS = () => {
  const f = fabric();
  const o = own();
  return {
    ...finish, floor: wear(painted(deckFinish, [896, 960], { rough: 0.4, metal: 0.05 }), POLISHED),
    wall: f.white, frame: o.frame, lit: o.atlas, alcove: o.alcove, tell: o.tell,
    lampWhite: f.lampWhite, red: f.lampRed, green: f.lampGreen,
    amber: basic('#FF951F', { fog: false }), strip: o.strip,
  };
};

function bins(materials) {
  return Object.fromEntries(Object.keys(materials).map((name) => [name, bin()]));
}

function fitted(group, batches, materials, name) {
  for (const [key, heap] of Object.entries(batches)) {
    if (heap.position.length) mesh(group, heap, materials[key], `naboo-${name}-${key}`);
  }
}

function shell(h) {
  const outline = [
    [-1.17, BACK - 0.26], [1.17, BACK - 0.26], [1.83, -3.9], [2.62, -3.1],
    [2.84, -2.15], [2.84, -0.4], [2.56, SILL.z], [0.83, SILL.z],
    [0.83, JOIN.at[2]], [-2.68, JOIN.at[2]],
    [-2.85, -1.25], [-2.74, -2.23], [-2.57, -3.25], [-1.84, -3.92],
  ];
  flat(h.floor, outline, [], (x, z) => [x, FLOOR, z], UP, ([x, z]) => [(x + 2.84) / 5.68, (z - BACK + 0.26) / 6.24]);

  const sections = [[BACK, 1.95], [-3.52, 2.44], [-2.72, 2.77], [-1.8, 2.84], [-0.8, 2.85], [0.04, 2.84], [0.66, 2.71], [SILL.z, 2.53]];
  const boundary = (x, y) => x < -1.85 ? SILL.z : y > SILL.y ? windZ(y) + 0.001 : SILL.z;
  // From z = -0.8 forward each line of the wall is drawn in to end on the windscreen's rake; toward
  // the aisle to starboard, where the wall runs on past the panes, it is cut off there instead.
  const drawn = (z, end, x) => {
    const cut = Math.min(z, end);
    if (z <= -0.8) return cut;
    return cut + (-0.8 + ((z + 0.8) * (end + 0.8)) / (SILL.z + 0.8) - cut) * clamp((x + 1.85) / 1.2);
  };
  const rows = sections.map(([z, w]) => section(w).map(([x, y]) => [x < -1.85 && z > 0.04 ? x - 0.2 : x, y, drawn(z, boundary(x, y), x)]));
  sheet(h.wall, rows, ([x, y]) => [-x, 1.05 - y, 0]);
  // The coaming below the panes ends short of the starboard access aisle.
  const upper = section(2.53).slice(2, -2).map(([x, y]) => [Math.max(-1.86, x), y]);
  const face = [[-1.86, SILL.y], [2.53, SILL.y], ...upper];
  flat(h.frame, face, PANES, (x, y) => windAt(x, y), IN, ([x, y]) => [x * 1.4, y]);
  quad(h.wall, [[-1.86, 0, SILL.z], [2.54, 0, SILL.z], [2.54, SILL.y, SILL.z], [-1.86, SILL.y, SILL.z]], AFT);

  // The hold passage turns around the side of the forward console and behind the panes.
  const returnZ = SILL.z - 0.035;
  wallPanel(h.wall, [-2.77, 0.58], [-2.77, JOIN.at[2]], 2.45, RIGHT);
  wallPanel(h.wall, [-1.86, 0.91], [-1.86, returnZ], 2.46, [-1, 0, 0]);
  wallPanel(h.wall, [-1.86, returnZ], [0.83, returnZ], 2.46, FORE);
  wallPanel(h.wall, [0.83, returnZ], [0.83, JOIN.at[2]], 2.46, [-1, 0, 0]);
  openWall(h.ivory, {
    at: JOIN.at, along: RIGHT, facing: AFT, half: JOIN.span[0] / 2, high: JOIN.span[1],
    from: -2.77, to: 0.84, top: 2.46, depth: 0.05,
  });
  flat(h.wall, [[-2.77, 0.67], [-1.86, 0.67], [-1.86, returnZ], [0.83, returnZ], [0.83, JOIN.at[2]], [-2.77, JOIN.at[2]]],
    [], (x, z) => [x, 2.46, z], [0, -1, 0]);
  cube(h.ivory, 0.19, 0.04, 0.66, -2.24, 2.43, 1.07);
  cube(h.lampWhite, 0.11, 0.014, 0.52, -2.24, 2.403, 1.07);

  const rearSection = section(1.95);
  const bulkhead = [...rearSection, ...roundHead(ARCH.half, ARCH.high).reverse()];
  flat(h.wall, bulkhead, [], (x, y) => [x, y, BACK], FORE);
  aftArch(h);
  for (const [z, w, breadth] of [[-3.25, 2.56, 0.28], [-1.97, 2.84, 0.26], [-0.74, 2.85, 0.18]]) cabinRib(h, z, w, breadth);
}

function wallPanel(heap, a, b, high, facing) {
  quad(heap, [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], high, b[1]], [a[0], high, a[1]]], facing);
}

function aftArch(h) {
  // The surround, moulded: its outer shoulder, its face and its lip each roll into the next, every
  // row [how far out from the bulkhead, how far outside the opening].
  const positions = (z, trim) => roundHead(ARCH.half + trim, ARCH.high + trim).map(([x, y]) => [x, y, z]);
  const rows = (profile) => profile.map(([out, trim]) => positions(BACK + out, trim));
  // The lining stands a hair inside the lobby's own, which runs on behind the lip, so it covers it.
  const reveal = positions(BACK - 0.24, -0.003);
  const inner = positions(BACK + 0.062, -0.003);
  sheet(h.ivory, rows([[0.014, 0.25], [0.07, 0.247], [0.11, 0.238], [0.138, 0.223], [0.154, 0.203], [0.16, 0.18]]), () => FORE);
  sheet(h.edge, rows([[0.16, 0.18], [0.167, 0.14], [0.17, 0.1], [0.17, 0.045]]), () => FORE);
  sheet(h.ivory, rows([[0.17, 0.045], [0.166, 0.033], [0.153, 0.02], [0.135, 0.009], [0.11, 0.001], [0.062, -0.003]]), () => FORE);
  const spring = ARCH.high - ARCH.half;
  const within = (i) => {
    const [x, y] = lerp(inner[i], inner[i + 1], 0.5);
    return unit([-x, Math.min(0, spring - y), 0]);
  };
  ribbon(h.ivory, inner, reveal, within);
  cube(h.trim, 2.29, 0.017, 0.39, 0, 0.007, BACK - 0.045);
  for (const s of [-1, 1]) {
    const start = [s * 1.20, 0.80, BACK + 0.174];
    const stop = [s * 1.20, 1.43, BACK + 0.174];
    rod(h.edge, start, stop, 0.045, 10);
    rod(h.lampWhite, add(start, [0, 0.01, 0.025]), add(stop, [0, -0.01, 0.025]), 0.025, 10);
  }

  // The curved leaf is parked alongside the open arch. The working throne doors sit in the lobby.
  const at = (u, v, lift = 0) => [1.52 + u, v, BACK + 0.022 + lift + 0.17 * (1 - (u / 0.36) ** 2)];
  const head = roundHead(0.36, 2.15, 32);
  const strip = spread(-0.36, 0.36, 25);
  const top = (u) => 1.79 + Math.sqrt(Math.max(0, 0.36 ** 2 - u * u));
  sheet(h.edge, [strip.map((u) => at(u, 0.02)), strip.map((u) => at(u, top(u)))], () => FORE);
  ribbon(h.trim, head.map(([u, v]) => at(u, v)), head.map(([u, v]) => at(u, v, -0.025)), () => FORE);
  for (const [a, b] of [[[0.15, 0.24], [0.08, 1.17]], [[0.08, 1.17], [-0.12, 1.48]], [[-0.12, 1.48], [-0.12, 1.88]]]) {
    rod(h.seam, at(...a, 0.003), at(...b, 0.003), 0.006, 5);
  }
}

function cabinRib(h, z, w, width) {
  const profile = section(w);
  const outer = profile.map(([x, y]) => [x, y, z]);
  const inner = profile.map(([x, y]) => [x * 0.953, y - 0.075 * clamp((y - SHOULDER) / 0.4), z]);
  const front = (p, s) => [p[0], p[1], p[2] + s * width / 2];
  // Its face rolls into its two sides, `ROLL` wide.
  const ROLL = 0.026;
  const turn = spread(0, Math.PI / 2, 5);
  const rolled = (s) => turn.map((a) => inner.map((p, i) => {
    const back = lerp(p, outer[i], (ROLL * (1 - Math.sin(a))) / Math.hypot(...sub(outer[i], p)));
    return [back[0], back[1], z + s * (width / 2 - ROLL * (1 - Math.cos(a)))];
  }));
  for (const s of [-1, 1]) ribbon(h.edge, outer.map((p) => front(p, s)), rolled(s)[0], () => [0, 0, s]);
  sheet(h.ivory, [...rolled(-1), ...rolled(1).reverse()], ([x, y]) => [-x, 1.05 - y, 0]);
  const inward = (a, b) => unit([-(b[1] - a[1]), b[0] - a[0], 0]);
  for (const i of [2, 4, 6, 9, 12, 15, 18, 21, 23]) {
    // The fittings keep to the two steps of the curve they cover.
    const [a, b] = [inner[2 * i], inner[2 * i + 2]];
    const n = inward(a, b);
    const shaft = sub(b, a);
    const c = add(lerp(a, b, 0.5), scale(n, 0.004));
    const axes = [unit(shaft), FORE, n];
    slab(h.gasket, c, axes, Math.hypot(...shaft) * 0.84 - 0.006, width * 0.42 - 0.006, 0.008, 0.016);
    if (i % 3 === 0) slab(h.lampWhite, add(c, scale(n, 0.005)), axes, Math.hypot(...shaft) * 0.7 - 0.004, width * 0.26 - 0.004, 0.006, 0.012);
  }
}

function windscreen(zone, h) {
  const glass = surfaces().glass;
  const reveal = (pane, inset, grow) => pane.map(([x, y], i) => windAt(x + (i === 0 || i === 3 ? -grow : grow), y + (i < 2 ? -grow : grow), inset));
  for (const [i, pane] of PANES.entries()) {
    const back = reveal(pane, 0, 0);
    const trim = reveal(pane, 0.062, 0.016);
    const loop = (points) => [...points, points[0]];
    ribbon(h.gasket, loop(back), loop(trim), () => IN);
    // The moulding round the pane: up from the seal, over a rounded lip and down to the frame, low
    // enough that from the pilot's seat the far panes are seen over it.
    const moulding = (steps) => steps.map(([inset, grow]) => loop(reveal(pane, inset, grow)));
    const [seal, roll] = [moulding([[0.062, 0.016], [0.0647, 0.021], [0.0687, 0.029], [0.0715, 0.037]]), moulding([[0.0715, 0.037], [0.0705, 0.045], [0.066, 0.052], [0.055, 0.057], [0.007, 0.062]])];
    for (let k = 0; k < 4; k += 1) {
      sheet(h.edge, seal.map((row) => row.slice(k, k + 2)), () => IN);
      sheet(h.ivory, roll.map((row) => row.slice(k, k + 2)), () => IN);
    }
    const beam = bin();
    quad(beam, back, IN);
    const opening = mesh(zone, beam, glass, `naboo-windscreen-${i}`);
    opening.userData.outside = 'window';
    const [a, b] = [windAt(pane[0][0] + 0.015, 0.996, 0.066), windAt(pane[1][0] - 0.015, 0.996, 0.066)];
    rod(h.strip, a, b, 0.016, 8);
    if (i === PANES.length - 1) continue;
    const x = (pane[1][0] + PANES[i + 1][0][0]) / 2;
    const height = Math.min(pane[2][1], PANES[i + 1][2][1]);
    for (const [bottom, top] of [[1.14, 1.50], [1.57, height - 0.08]]) {
      const points = [[x - 0.027, bottom], [x + 0.027, bottom + 0.035], [x + 0.025, top], [x - 0.018, top - 0.025], [x - 0.027, bottom]];
      for (let k = 1; k < points.length; k += 1) rod(h.seam, windAt(...points[k - 1], 0.014), windAt(...points[k], 0.014), 0.0027, 4);
    }
  }

  // Channeled spine in the set photo: recessed bands over the coaming and under the brow, kept
  // near enough the glass that from the pilot's seat it hides only the mullion it stands on.
  const from = windAt(0, 1.03, 0.063);
  const to = windAt(0, 2.52, 0.063);
  const along = unit(sub(to, from));
  slab(h.ivory, lerp(from, to, 0.5), [RIGHT, along, IN], 0.16, Math.hypot(...sub(to, from)), 0.08, 0.035);
  for (const x of [-0.052, 0.052]) rod(h.trim, add(from, [x, 0, 0]), add(to, [x, 0, 0]), 0.012, 8);
  for (let i = 0; i < 6; i += 1) {
    const c = lerp(from, to, 0.15 + i * 0.055);
    block(h.edge, add(c, scale(IN, 0.045)), [RIGHT, along, IN], [0.046, 0.010, 0.005]);
  }
}

function seat(h, { at: [x, z], turn }) {
  const f = [Math.sin(turn), 0, Math.cos(turn)];
  const side = [f[2], 0, -f[0]];
  const at = (u, y, v) => add([x, FLOOR + y, z], add(scale(side, u), scale(f, v)));
  for (const s of [-1, 1]) {
    const u = s * 0.25;
    block(h.gasket, at(u, 0.029, -0.02), [side, UP, f], [0.05, 0.03, 0.33]);
    rod(h.trim, at(u, 0.057, -0.32), at(u, 0.057, 0.27), 0.026, 8);
    rod(h.trim, at(u, 0.065, -0.22), at(u, 0.39, 0.03), 0.024, 8);
    rod(h.edge, at(u, 0.065, 0.23), at(u, 0.39, 0.03), 0.02, 8);
    rod(h.trim, at(u, 0.37, 0.03), at(u, 0.64, 0.22), 0.024, 8);
    slab(h.glove, at(u, 0.65, 0.13), [side, f, UP], 0.10, 0.30, 0.055, 0.038);
  }
  slab(h.cushion, at(0, 0.46, 0.074), [side, f, UP], 0.56, 0.49, 0.13, 0.095);
  const rise = unit(add(UP, scale(f, -0.135)));
  const n = unit(add(f, scale(UP, 0.135)));
  const heel = at(0, 0.49, -0.207);
  const onBack = (u, v, depth) => add(heel, add(scale(side, u), add(scale(rise, v), scale(n, depth))));
  const axes = [side, rise, n];
  slab(h.trim, onBack(0, 0.37, -0.059), axes, 0.61, 0.76, 0.08, 0.15);
  slab(h.glove, onBack(0, 0.37, -0.027), axes, 0.54, 0.69, 0.092, 0.13);
  for (const [y, wide, high] of [[0.103, 0.48, 0.15], [0.274, 0.50, 0.17], [0.46, 0.52, 0.18], [0.64, 0.51, 0.18]]) {
    slab(h.cushion, onBack(0, y, 0.033), axes, wide, high, 0.11, 0.074);
  }
  for (const s of [-1, 1]) {
    slab(h.glove, onBack(s * 0.275, 0.365, 0.037), axes, 0.104, 0.69, 0.13, 0.05);
    const [a, b] = [onBack(s * 0.16, 0.69, -0.074), onBack(s * 0.095, 0.2, -0.078)];
    const along = unit(sub(a, b));
    block(h.gasket, lerp(a, b, 0.5), [side, along, n], [0.023, Math.hypot(...sub(a, b)) / 2, 0.006]);
    block(h.trim, add(lerp(a, b, 0.23), scale(n, -0.009)), [side, along, n], [0.028, 0.024, 0.005]);
  }
}

function controlWell(h, at, axes, w, d) {
  const [across, along, normal] = axes;
  slab(h.edge, at, axes, w, d, 0.037, 0.035);
  slab(h.gasket, add(at, scale(normal, 0.018)), axes, w - 0.035, d - 0.038, 0.022, 0.028);
  for (let i = 0; i < 6; i += 1) {
    const c = add(at, add(scale(across, (i - 2.5) * w * 0.127), add(scale(along, -d * 0.15), scale(normal, 0.029))));
    block(h.ivory, c, axes, [w * 0.041, 0.028, 0.012]);
    block(h[['green', 'amber', 'green', 'lampWhite', 'green', 'red'][i]], add(c, scale(normal, 0.013)), axes, [w * 0.026, 0.020, 0.003]);
  }
  for (const x of [-0.33, -0.15, 0.18, 0.37]) {
    const c = add(at, add(scale(across, x * w), add(scale(along, d * 0.25), scale(normal, 0.032))));
    rod(h.edge, c, add(c, scale(normal, 0.019)), 0.015, 8);
    rod(h.trim, add(c, scale(normal, 0.019)), add(c, scale(normal, 0.035)), 0.007, 8);
  }
}

function fairings(h) {
  for (const side of [-1, 1]) {
    const z = -0.19;
    const x = side * (side < 0 ? 1.50 : 1.66);
    const straight = [FORE, UP, [side, 0, 0]];
    // The plinth turns its corners as the pod over it does, a little inside it, so they meet level.
    slab(h.edge, [x, 0.38, z], straight, 1.084, 0.62, 0.52, 0.22);
    slab(h.ivory, [x, 0.67, z + 0.035], straight, 1.18, 0.52, 0.56, 0.22);
    const inside = [x - side * 0.29, 0.66, z];
    const out = [-side, 0, 0];
    const axes = [[0, 0, side], UP, out];
    slab(h.edge, inside, axes, 0.80, 0.30, 0.034, 0.09);
    const insert = add(inside, scale(out, 0.019));
    slab(h.ivory, insert, axes, 0.74, 0.24, 0.019, 0.075);
    for (const [u, v] of [[-0.29, 0], [-0.15, 0], [0.14, 0.02], [0.28, 0.02]]) {
      const p = add(insert, [0, v, u]);
      rod(h.seam, p, add(p, [side * -0.017, 0, 0]), 0.017, 10);
      rod(h.trim, add(p, scale(out, 0.015)), add(p, scale(out, 0.025)), 0.01, 8);
    }
    const pad = [x, 0.951, z + 0.1];
    controlWell(h, pad, [FORE, RIGHT, UP], 0.66, 0.28);
    rod(h.seam, [x + side * 0.07, 0.925, z - 0.38], [x - side * 0.12, 0.925, z - 0.47], 0.004, 6);
    for (let i = 0; i < 5; i += 1) {
      const p = [x + side * (i - 2) * 0.049, 0.51, z - 0.639];
      block(h.gasket, p, AXES, [0.012, 0.057, 0.008]);
    }
  }
}

function stations(h) {
  for (const s of [-1, 1]) {
    const x = s * 2.38;
    const z = -2.52;
    const inward = [-s, 0, 0];
    const along = unit([s, 0.65, 0]);
    const across = [0, 0, s];
    const n = cross(across, along);
    const rear = [x + s * 0.19, 1.33, z - 0.26];
    slab(h.edge, rear, [across, UP, inward], 1.20, 0.78, 0.18, 0.11);
    slab(h.alcove, add(rear, scale(inward, 0.096)), [across, UP, inward], 1.10, 0.67, 0.05, 0.08);
    for (const [y, depth, wide] of [[0.37, 0.19, 1.17], [-0.31, 0.15, 1.15]]) {
      slab(h.edge, add(rear, [inward[0] * 0.14, y, 0]), [across, UP, inward], wide, 0.08, depth, 0.036);
    }
    for (const end of [-1, 1]) {
      slab(h.seam, add(rear, [inward[0] * 0.14, 0.015, end * 0.54]), [across, UP, inward], 0.061, 0.62, 0.154, 0.028);
    }
    slab(h.ivory, [x, 0.39, z], [across, UP, inward], 1.38, 0.78, 0.47, 0.14);
    slab(h.edge, [x, 0.82, z + 0.02], [across, along, n], 1.34, 0.5, 0.09, 0.10);
    controlWell(h, [x, 0.88, z + 0.12], [across, along, n], 0.91, 0.34);
    picture(h.lit, 'grille', add(rear, add(scale(inward, 0.125), [0, 0.16, -0.22])), across, UP, 0.36, 0.17);
    picture(h.lit, 'readings', add(rear, add(scale(inward, 0.127), [0, -0.10, 0.11])), across, UP, 0.38, 0.16);
    for (const k of [-1, 0, 1]) {
      const y = 0.49 + k * 0.15;
      block(h.seam, [x - s * 0.266, y, z - 0.12], [across, UP, inward], [0.37, 0.008, 0.007]);
      block(h.trim, [x - s * 0.277, y + 0.04, z + 0.06], [across, UP, inward], [0.06, 0.014, 0.009]);
    }
    // Red pool's visible lamp and small hardware at the shelf edge.
    rod(h.trim, [s * 2.42, 1.08, z - 0.64], [s * 2.42, 1.22, z - 0.64], 0.035, 10);
    rod(h.red, [s * 2.42, 1.21, z - 0.64], [s * 2.42, 1.25, z - 0.64], 0.026, 10);
    for (let i = 0; i < 4; i += 1) rod(h.trim, [s * 2.51, 1.02, z + 0.36 + 0.07 * i], [s * 2.51, 1.08 + 0.022 * i, z + 0.36 + 0.07 * i], 0.018, 8);
  }

  const inward = [1, 0, 0];
  const axes = [AFT, UP, inward];
  slab(h.ivory, [-2.62, 1.45, -1.63], axes, 0.48, 1.28, 0.12, 0.08);
  for (let i = 0; i < 8; i += 1) {
    const z = -1.69 + i * 0.011;
    const w = 0.31 - i * 0.018;
    slab(h.edge, [-2.554, 0.93 + i * 0.135, z], axes, w + 0.034, 0.068, 0.016, 0.023);
    slab(h.lampWhite, [-2.542, 0.93 + i * 0.135, z], axes, w, 0.048, 0.011, 0.02);
  }
  const gaugeAt = [-2.7, 1.58, -1.10];
  rod(h.edge, add(gaugeAt, [-0.03, 0, 0]), add(gaugeAt, [0.04, 0, 0]), 0.175, 40);
  ring(h.trim, add(gaugeAt, [0.043, 0, 0]), inward, 0.147, 0.172, 40);
  disc(h.lit, add(gaugeAt, [0.041, 0, 0]), AFT, UP, 0.147, 0.147, 40, (u, v) => uvOf('gauge', u, v));
  const root = [-2.49, 2.05, -1.28];
  const tube = [-2.34, 1.95, -1.24];
  rod(h.edge, root, tube, 0.026, 9);
  rod(h.trim, tube, [-2.28, 1.85, -1.21], 0.053, 12);
  rod(h.ivory, [-2.28, 1.85, -1.21], [-2.27, 1.83, -1.21], 0.061, 12);
}

function display(h, at, axes, rx, ry, key, rim) {
  const [across, up, normal] = axes;
  const outline = (grow, depth) => spread(0, TAU, 49).map((a) => (
    add(at, add(scale(across, grow * rx * Math.cos(a)), add(scale(up, grow * ry * Math.sin(a)), scale(normal, depth))))
  ));
  ribbon(h.edge, outline(1.135, 0), outline(1.035, -rim / 2), () => normal);
  ribbon(h.gasket, outline(1.035, -rim / 2), outline(1, -rim), () => normal);
  disc(h.lit, add(at, scale(normal, -rim)), across, up, rx * 1.001, ry * 1.001, 48, (u, v) => uvOf(key, u, v));
}

function dash(h) {
  const axes = [[-1, 0, 0], DECK_ALONG, DECK_N];
  slab(h.edge, deckAt(0.035, 0.53, -0.105), axes, 3.71, 0.83, 0.11, 0.16);
  slab(h.ivory, [0.03, 0.31, 0.74], [RIGHT, UP, AFT], 3.64, 0.74, 0.40, 0.15);
  const displays = [
    [-1.43, 0.77, 0.204, 0.098, 'ovalShip', 0.023],
    [-0.92, 0.77, 0.151, 0.108, 'radar', 0.028],
    [-0.46, 0.76, 0.229, 0.107, 'ovalGraph', 0.014],
    [0.14, 0.77, 0.235, 0.111, 'ovalBars', 0.023],
    [0.70, 0.81, 0.184, 0.093, 'ovalShip', 0.017],
    [1.40, 0.75, 0.208, 0.098, 'ovalBars', 0.019],
  ];
  const length = Math.hypot(DECK.back[0] - DECK.front[0], DECK.back[1] - DECK.front[1]);
  const cut = displays.map(([x, t, rx, ry]) => {
    // The display seal is drawn with the same perimeter as the cut.
    return spread(0, TAU, 49).slice(0, -1).map((a) => [x - 1.135 * rx * Math.cos(a), t + 1.135 * ry / length * Math.sin(a)]);
  });
  const face = [[-1.87, 0.10], [-1.73, 0.047], [1.62, 0.047], [1.88, 0.15],
    [1.88, 0.86], [1.73, 1.003], [-1.68, 1.003], [-1.87, 0.89]];
  // The deck's edge rolls over from its face, the roll drawn in from the deck's own outline.
  const roll = 0.02;
  const drawn = (k) => face.map(([x, t]) => [x - Math.sign(x) * k, t - (Math.sign(t - 0.5) * k) / length]);
  flat(h.ivory, drawn(roll), cut, (x, t) => deckAt(x, t, 0.009), DECK_N);
  const rolls = spread(0, Math.PI / 2, 5).map((a) => [roll * (1 - Math.sin(a)), 0.009 - roll * (1 - Math.cos(a))]);
  const rims = rolls.map(([k, lift]) => drawn(k).map((p) => deckAt(...p, lift)));
  const under = deckAt(0, 0.5, -0.4);
  const outward = (p) => sub(p, [p[0] * 0.6, under[1], under[2]]);
  for (let i = 0; i < face.length; i += 1) {
    const [a, b] = [i, (i + 1) % face.length];
    sheet(h.ivory, rims.map((row) => [row[a], row[b]]), outward);
    const [p, q] = [face[a], face[b]];
    quad(h.edge, [deckAt(...p, -0.022), deckAt(...q, -0.022), rims.at(-1)[b], rims.at(-1)[a]], outward(rims.at(-1)[a]));
  }
  for (const [x, t, rx, ry, key, rim] of displays) display(h, deckAt(x, t, 0.009), axes, rx, ry, key, rim);

  for (const [x, w] of [[-1.27, 0.56], [-0.57, 0.51], [0.28, 0.40], [1.55, 0.43]]) {
    controlWell(h, deckAt(x, 0.32, 0.023), axes, w, 0.245);
  }
  for (const s of [-1, 1]) {
    const at = [s * 0.84, 0.46, 0.512];
    slab(h.edge, at, [RIGHT, UP, AFT], 0.72, 0.22, 0.038, 0.054);
    slab(h.gasket, add(at, [0, 0, -0.019]), [RIGHT, UP, AFT], 0.66, 0.17, 0.023, 0.043);
    for (let i = 0; i < 14; i += 1) {
      const x = at[0] + (i - 6.5) * 0.043;
      cube(h.trim, 0.014, 0.092, 0.01, x, at[1], at[2] - 0.037);
    }
  }
  for (let i = 0; i < 16; i += 1) {
    const x = -1.65 + i * 0.22;
    block(h.tell, deckAt(x, 0.98, 0.008), axes, [0.02, 0.012, 0.006]);
  }

  // Cap and lower pedestal carry the paired flight levers and the navigator's rotary.
  const [px, z] = PED.at;
  slab(h.edge, [px, 0.25, z], [FORE, UP, RIGHT], 0.86, 0.51, 0.40, 0.14);
  slab(h.ivory, [px, 0.45, z], [FORE, UP, RIGHT], 0.75, 0.46, 0.35, 0.14);
  slab(h.gasket, [px, PED.top, z + 0.05], [RIGHT, FORE, UP], 0.27, 0.64, 0.036, 0.07);
  for (const side of [-1, 1]) {
    rod(h.trim, [side * 0.153, PED.top + 0.01, z - 0.24], [side * 0.153, PED.top + 0.01, z + 0.26], 0.012, 8);
    cube(h.green, 0.045, 0.011, 0.038, side * 0.098, PED.top + 0.023, z - 0.18);
  }
}

function scope(zone, h) {
  const base = deckAt(SCOPE.x, SCOPE.t);
  const face = deckAt(SCOPE.x, SCOPE.t, SCOPE.raise);
  const toward = unit(sub(HELM.eye, face));
  const n = unit(lerp(DECK_N, toward, SCOPE.lean));
  const rim = add(face, scale(n, 0.018));
  rod(h.edge, add(base, scale(n, -0.075)), rim, SCOPE.rim, 56);
  ring(h.trim, rim, n, SCOPE.r + 0.012, SCOPE.rim, 56);
  ring(h.gasket, add(rim, scale(n, -0.004)), n, SCOPE.r - 0.002, SCOPE.r + 0.012, 56);
  const keys = [RIGHT, DECK_ALONG, DECK_N];
  for (const x of [SCOPE.x - 0.34, SCOPE.x + 0.35]) {
    const p = deckAt(x, 0.48, 0.015);
    slab(h.edge, p, keys, 0.127, 0.149, 0.027, 0.026);
    for (const delta of [-0.029, 0.029]) {
      const key = add(p, [delta, 0, 0]);
      block(h.ivory, add(key, scale(DECK_N, 0.018)), keys, [0.021, 0.043, 0.018]);
      block(h.green, add(key, scale(DECK_N, 0.038)), keys, [0.010, 0.029, 0.003]);
    }
  }

  const texture = canvasTex(512, 512, () => {});
  const screen = new THREE.Mesh(new THREE.CircleGeometry(SCOPE.r, 48), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  screen.name = 'naboo-scope';
  screen.position.set(...add(rim, scale(n, -0.005)));
  screen.lookAt(new THREE.Vector3(...add(face, n)));
  zone.add(screen);
  return { screen, texture, shown: '' };
}

function yoke(zone, h) {
  const at = YOKE.at;
  rod(h.trim, add(at, [0, -0.14, 0.20]), add(at, [0, -0.03, 0.012]), 0.037, 10);
  const group = new THREE.Group();
  group.name = 'naboo-yoke-pilot';
  group.position.set(...at);
  zone.add(group);
  const frame = bin();
  const grips = bin();
  const r = YOKE.r;
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(r, YOKE.tube, 14, 40, Math.PI), finish.trim);
  hoop.rotation.z = Math.PI;
  hoop.position.y = 0.045;
  group.add(hoop);
  for (const s of [-1, 1]) {
    const z = -0.009;
    rod(frame, [s * r * 0.95, 0.015, 0], [s * r * 0.95, 0.072, z], 0.022, 8);
    rod(grips, [s * r * 0.95, 0.062, z], [s * r * 0.95, 0.151, z - 0.018], 0.026, 10);
  }
  rod(frame, [0, -0.08, 0.048], [0, -0.08, -0.028], 0.082, 32);
  ring(grips, [0, -0.08, -0.03], AFT, 0.051, 0.075, 32);
  mesh(group, frame, finish.trim, 'naboo-yoke-frame');
  mesh(group, grips, finish.glove, 'naboo-yoke-grips');
  // Its reach stops at the grips' shoulders, so the scope beyond the hoop is pointed at over it.
  hitBox(group, 'naboo-yoke-reach', 0.39, 0.24, 0.075, 0, 0.003, 0);
  return group;
}

function levers(zone, h) {
  const [x, z] = PED.at;
  const throttle = [-1, 1].map((s) => {
    const group = new THREE.Group();
    group.position.set(s * 0.078, PED.top + 0.027, z - 0.13);
    const arms = bin();
    rod(arms, [0, 0, 0], [0, 0.055, 0], 0.012, 8);
    rod(arms, [-0.021, 0.059, 0], [0.021, 0.059, 0], 0.015, 10);
    mesh(group, arms, finish.edge, 'naboo-throttle');
    zone.add(group);
    return group;
  });
  const group = new THREE.Group();
  group.name = 'naboo-hyperdrive-levers';
  group.position.set(...LEVER.at);
  group.rotation.x = LEVER.rest;
  zone.add(group);
  const links = bin();
  const grips = bin();
  for (const s of [-1, 1]) {
    const u = s * 0.062;
    rod(links, [u, 0, 0], [u, 0.151, 0], 0.017, 10);
    rod(grips, [u, 0.125, 0], [u, 0.184, 0], 0.029, 12);
    rod(links, [u, 0.183, 0], [u, 0.193, 0], 0.025, 12);
    block(h.trim, [u, PED.top + 0.025, LEVER.at[2]], AXES, [0.023, 0.013, 0.115]);
  }
  mesh(group, links, finish.trim, 'naboo-hyperdrive-links');
  mesh(group, grips, finish.glove, 'naboo-hyperdrive-grips');
  hitBox(group, 'naboo-hyperdrive-reach', 0.24, 0.22, 0.16, 0, 0.093, 0);

  const back = z - PED.half[1];
  const rotary = new THREE.Group();
  rotary.name = 'naboo-nav-rotary';
  const rotaryAt = [x + 0.125, PED.top + 0.023, back + 0.12];
  rotary.position.set(...rotaryAt);
  zone.add(rotary);
  const turn = bin();
  rod(turn, [0, 0, 0], [0, 0, -0.031], 0.061, 20);
  cube(turn, 0.019, 0.082, 0.015, 0, 0, -0.036);
  mesh(rotary, turn, finish.trim, 'naboo-nav-dial');
  rotary.rotation.x = Math.PI / 3;
  const rotaryTurn = new THREE.Group();
  for (const child of [...rotary.children]) rotaryTurn.add(child);
  rotary.add(rotaryTurn);
  hitBox(rotary, 'naboo-nav-reach', 0.15, 0.15, 0.072, 0, 0, -0.02);
  const home = sign(zone, 0.17, 0.066, homeWord, { x, y: PED.top + 0.026, z: back + 0.13, rx: -Math.PI / 2, ppm: 500, fog: false });
  home.name = 'naboo-nav-readout';
  home.material.color.set('#52936D');
  return { throttles: throttle, levers: group, rotary: rotaryTurn, home };
}

function sideScan(zone, h) {
  const center = [2.635, 1.49, -1.13];
  const normal = unit([-1, 0.20, -0.06]);
  const across = unit(cross(UP, normal));
  const up = unit(cross(normal, across));
  const axes = [across, up, normal];
  slab(h.ivory, center, axes, 1.17, 0.66, 0.14, 0.21);
  slab(h.edge, add(center, scale(normal, 0.053)), axes, 1.06, 0.55, 0.053, 0.18);
  const corners = [[-.44, -.17], [-.49, -.095], [-.47, .10], [-.39, .177], [-.21, .216], [.22, .217], [.42, .17], [.46, .10], [.49, -.093], [.43, -.16], [.24, -.21], [-.25, -.21]];
  const outline = new THREE.CatmullRomCurve3(corners.map(([u, v]) => new THREE.Vector3(u, v, 0)), true, 'centripetal').getPoints(60).slice(0, -1).map(({ x, y }) => [x, y]);
  const map = (points, amount, depth) => points.map(([u, v]) => add(center, add(scale(across, u * amount), add(scale(up, v * amount), scale(normal, depth)))));
  const loop = (points) => [...points, points[0]];
  ribbon(h.seam, loop(map(outline, 1.06, 0.118)), loop(map(outline, 1, 0.121)), () => normal);
  ribbon(h.amber, loop(map(outline, 1, 0.122)), loop(map(outline, 0.945, 0.112)), () => normal);
  ribbon(h.lampWhite, loop(map(outline, 0.964, 0.117)), loop(map(outline, 0.941, 0.113)), () => normal);
  const screen = bin();
  flat(screen, outline, [], (u, v) => map([[u, v]], 0.941, 0.101)[0], normal, ([u, v]) => uvOf('sideScan', (u + 0.49) / 0.98, (v + 0.22) / 0.44));
  mesh(zone, screen, own().atlas, 'naboo-side-display');
}

function lift(zones, materials) {
  const upper = zones.hold;
  const lower = zones['lower-lift'];
  const cars = [car(upper, CAR_HIGH[1]), car(lower, CAR_LOW[1])];
  for (const entry of cars) {
    entry.group.rotation.y = Math.PI / 2;
    setCar(entry, entry.level, 0, restOpen(entry.level));
  }
  const shaft = bin();
  const r = CAR.r + 0.02;
  for (const s of [-1, 1]) {
    wallPanel(shaft, [CAR.x - r, CAR.z + s * r], [CAR.x + r, CAR.z + s * r], 2.6, [0, 0, -s]);
  }
  cube(shaft, r * 2, 0.10, r * 2, CAR.x, 2.65, CAR.z);
  for (const s of [-1, 1]) {
    block(shaft, [CAR.x, 1.71, CAR.z + s * (r - 0.024)], [RIGHT, UP, FORE], [0.58, 0.018, 0.024]);
  }
  const end = CAR.x + r + 0.16;
  wallPanel(shaft, [end, CAR.z - r], [end, CAR.z + r], 2.62, [-1, 0, 0]);
  const lowerShaft = mesh(lower, shaft, own().shaft, 'naboo-lower-shaft');
  lowerShaft.position.y = CAR_LOW[1];
  const landing = bins(materials);
  const service = bins(materials);
  slab(service.edge, [end - 0.031, CAR_LOW[1] + 1.34, CAR.z], [FORE, UP, [-1, 0, 0]], 0.79, 2.12, 0.045, 0.22);
  for (const s of [-1, 1]) cube(service.strip, 0.019, 1.23, 0.028, end - 0.064, CAR_LOW[1] + 1.45, CAR.z + s * 0.35);
  fitted(lower, service, materials, 'lower-service-recess');
  const out = [1, 0, 0];
  callPanel(upper, landing, 'naboo-lift-call', [CAR.x + 0.74, 1.23, CAR.z - 0.61], out);
  cube(landing.ivory, 0.63, 0.02, 0.60, CAR.x + 0.56, -0.007, CAR.z);
  fitted(upper, landing, materials, 'upper-lift');
  return cars;
}

export function build({ zones }) {
  const zone = zones.cockpit;
  const materials = MATERIALS();
  const bridge = bins(materials);
  const helm = bins(materials);
  const instruments = bins(materials);
  shell(bridge);
  windscreen(zone, bridge);
  stations(bridge);
  fairings(helm);
  for (const entry of SEATS) seat(helm, entry);
  for (const [i, [x, z]] of FIT.frontSeats.entries()) hitBox(zone, SEAT_PARTS[i], 0.61, 0.61, 0.46, x, 0.36, z + 0.05);
  dash(helm);
  const yokes = [yoke(zone, helm)];
  const centre = levers(zone, helm);
  const pilotScope = scope(zone, instruments);
  sideScan(zone, instruments);
  const caution = new THREE.Mesh(new THREE.BoxGeometry(0.073, 0.024, 0.017), basic('#3A0E0A', { fog: false }));
  caution.position.set(...deckAt(HELM.eye[0], 0.95, 0.025));
  caution.name = 'naboo-caution';
  zone.add(caution);
  const tell = materials.tell.clone();
  fitted(zone, bridge, materials, 'bridge');
  fitted(zone, helm, { ...materials, tell }, 'helm');
  fitted(zone, instruments, materials, 'instruments');
  const cars = lift(zones, materials);

  const light = (at, colour, power, reach) => {
    const lamp = new THREE.PointLight(colour, power, reach, 1.65);
    lamp.position.set(...at);
    zone.add(lamp);
    return { lamp, power, colour: new THREE.Color(colour) };
  };
  const lights = {
    wash: light([-2.41, 1.15, -2.76], '#EF272C', 2, 1.7),
    low: light([2.39, 1.18, -2.74], '#FF4734', 1.8, 1.65),
    day: light([0.46, 2.07, -0.16], '#EDDFDB', 3.7, 4.8),
    aft: light([0.03, 2.25, -3.98], '#F1E2DC', 2.6, 2.5),
  };
  repaint(pilotScope, 'scan', scopeScan, {});         // the readout comes with the first frame aboard
  return {
    cars,
    trip: null,
    scope: pilotScope,
    yokes,
    ...centre,
    caution,
    tell,
    lights,
    angle: LEVER.rest,
    throwing: false,
    heldTill: -Infinity,
    jumpAt: null,
    homeAt: -Infinity,
    departAt: -Infinity,
    phase: 'docked',
    rock: 0,
    last: null,
    now: 0,
    sessionsUntil: -Infinity,
  };
}

const GREEN = new THREE.Color('#6DFF9A');
const AMBER = new THREE.Color('#FFB627');
const HOME_LIT = new THREE.Color('#FFFFFF');
const HOME_DARK = new THREE.Color('#2E3A33');
const CAUTION = { lit: new THREE.Color('#FF2A1A'), low: new THREE.Color('#5A120C'), off: new THREE.Color('#3A0E0A') };
const sky = new THREE.Color();                      // the light of hyperspace, as the shared hyperdrive gives it

// A ride: idle moves the cars while it lasts (see `ride` below). It is a climb, the car carrying the
// owner up or down its shaft with the view held, the body coming round to the far doorway on the way
// (`turn`). Not a dip: the black veil a dip draws over the page stopped the browser drawing for
// seconds at a time on the way down.
const riding = (up) => (p, own) => {
  if (!own?.cars) return;
  own.trip = p < 1 ? { up, p, inAt: own.trip?.inAt ?? null } : null;
};

export const controls = [
  {
    id: 'hold-lift-up',
    part: 'naboo-lift-call',
    kind: 'button',
    act: 'go',
    label: 'Lift: down to the lower deck',
    seconds: RIDE,
    to: { at: CAR_LOW, from: CAR_HIGH, facing: -Math.PI / 2, seconds: TRIP, how: 'climb', turn: true, pitch: 0 },
    move: riding(false),
  },
  {
    id: 'cockpit-lift-down',
    part: 'naboo-lift-call-deck',
    kind: 'button',
    act: 'go',
    label: 'Lift: up to the main hold',
    seconds: RIDE,
    to: { at: CAR_HIGH, from: CAR_LOW, facing: -Math.PI / 2, seconds: TRIP, how: 'climb', turn: true, pitch: 0 },
    move: riding(true),
  },
  {
    id: 'cockpit-helm',
    part: 'naboo-pilot-seat',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: sit at the helm",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand },
  },
  {
    id: 'cockpit-copilot',
    part: 'naboo-copilot-seat',
    kind: 'seat',
    act: 'sit',
    label: "Co-pilot's seat: sit down",
    seat: { eye: [FIT.frontSeats[1][0], HELM.eye[1], FIT.frontSeats[1][1]], look: [FIT.frontSeats[1][0], HELM.look[1], HELM.look[2]], stand: [FIT.frontSeats[1][0], FLOOR, HELM.stand[2]] },
  },
  {
    id: 'cockpit-hyperdrive',
    part: 'naboo-hyperdrive-levers',
    kind: 'lever',
    act: 'depart',
    label: 'Hyperdrive levers: take off and jump to hyperspace',
    seconds: 0.4,
    // The push only gives: the rest of the throw comes as the ship jumps (idle).
    move: (p, own) => {
      if (!own?.levers) return;
      own.throwing = p < 1;
      own.heldTill = own.now + 4;
      own.angle = LEVER.rest + (LEVER.thrown - LEVER.rest) * LEVER.give * (1 - (1 - p) ** 2);
      own.levers.rotation.x = own.angle;
    },
  },
  {
    id: 'cockpit-home',
    part: 'naboo-nav-rotary',
    kind: 'switch',
    act: 'home',
    label: "Navigator's rotary: set course for home",
    seconds: 0.5,
    move: (p, own) => {
      if (!own?.rotary) return;
      if (p < 0.05) own.homeAt = own.now;
      own.rotary.rotation.z = -1.2 * smooth(p);
    },
  },
  {
    id: 'cockpit-scope',
    part: 'naboo-scope',
    kind: 'screen',
    act: 'sessions',
    label: "Pilot's scope: every session",
    seconds: 0.4,
    move: (p, own) => {
      if (own && p < 0.1) own.sessionsUntil = own.now + 15;
    },
  },
  {
    id: 'cockpit-yoke',
    part: 'naboo-yoke-pilot',
    kind: 'yoke',
    label: "Pilot's yoke: take hold",
    seconds: 0.6,
    move: (p, own) => {
      if (own?.yokes) own.rock = 0.22 * Math.sin(TAU * p) * (1 - p);
    },
  },
];

// Both zones carry the same car through the ride, including the start and end doors.
function ride(own, feet) {
  const trip = own.trip;
  if (trip && trip.inAt === null && (!feet || Math.hypot(feet.x - CAR.x, feet.z - CAR.z) < CAR.inner)) trip.inAt = trip.p * RIDE;
  for (const entry of own.cars) {
    if (!trip) {
      setCar(entry, entry.level, 0, restOpen(entry.level));
      continue;
    }
    const [from, to] = trip.up ? [CAR_LOW[1], CAR_HIGH[1]] : [CAR_HIGH[1], CAR_LOW[1]];
    const gone = trip.p * RIDE;
    const carried = feet ? clamp(feet.y, CAR_LOW[1], CAR_HIGH[1]) : from + (to - from) * smooth(gone / TRIP);
    const departure = restOpen(from) * (trip.inAt === null ? 1 : 1 - smooth((gone - trip.inAt) / SHUT));
    const arrival = restOpen(to) * smooth((gone - TRIP) / PART);
    setCar(entry, gone < TRIP ? carried : to, 0, gone < TRIP ? departure : arrival);
  }
}

export function idle(t, own, drive = {}) {
  if (!own?.levers) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);
  const flying = ['lift', 'jump', 'drop', 'land'].includes(phase);
  ride(own, drive.feet);

  // The hyperdrive: what it is doing, how far through the jump the ship is, and the jump's light.
  const now = reading(own, drive, t);

  // The hyperdrive levers: given a third by the push and held there through the take-off, run
  // forward to the stop as the jump begins, held there through it, and eased back once out.
  if (phase === 'jump') {
    const k = smooth(Math.min(1, (t - own.jumpAt) / LEVER.swing));
    own.angle = LEVER.rest + (LEVER.thrown - LEVER.rest) * (LEVER.give + (1 - LEVER.give) * k);
    own.throwing = false;
  } else if (!own.throwing) {
    const given = LEVER.rest + (LEVER.thrown - LEVER.rest) * LEVER.give;
    const want = phase === 'drop' ? LEVER.thrown : phase === 'lift' || t < own.heldTill ? given : LEVER.rest;
    own.angle += (want - own.angle) * Math.min(1, dt * (phase === 'drop' ? 1.2 : 2.5));
  }
  own.levers.rotation.x = own.angle;

  // The throttles creep forward as the ship lifts; the yoke trembles as it shakes.
  for (const lever of own.throttles) lever.rotation.x = -0.35 + 0.8 * flight;
  const shake = drive.shake ?? 0;
  for (const group of own.yokes) {
    group.rotation.z = own.rock + shake * 0.05 * Math.sin(t * 29);
    group.rotation.x = shake * 0.03 * Math.sin(t * 23);
  }

  // Paint the scan at rest and show the legible session list when called up, the hyperdrive's
  // readout under either, drawn again as it changes.
  if (t < own.sessionsUntil) {
    repaint(own.scope, [sessionKey(drive), now.key].join('|'), scopeView, { sessions: drive.sessions ?? [], empty: !!drive.empty, now });
  } else {
    repaint(own.scope, `scan|${now.key}`, scopeScan, { now });
  }

  // The tell-tales: amber at rest, green in flight.
  own.tell.color.copy(AMBER).lerp(GREEN, phase === 'orbit' ? 1 : flying ? flight : 0);

  // The navigator's readout: HOME lit once the rotary is turned, through the flight home, and out a
  // few seconds after; dark again once the ship next sets off.
  if (own.phase === 'docked' && phase === 'lift') own.departAt = t;
  own.phase = phase;
  const homing = own.homeAt > own.departAt && (t - own.homeAt < 5 || !['orbit', 'docked'].includes(phase));
  own.home.material.color.copy(homing ? HOME_LIT : HOME_DARK);

  // The master caution, flashing red while a session waits on the owner.
  own.caution.material.color.copy(blink(t, drive.cloister) ? CAUTION.lit : drive.cloister ? CAUTION.low : CAUTION.off);

  // The jump light reaches the dash, the side stations and the aft arch through the panes.
  const amount = now.sky.amount;
  sky.set(now.sky.color);
  const { wash: red, low, day, aft: lamp } = own.lights;
  // The red wash holds through the lift, the jump and orbit, as every red frame is taken in flight.
  red.lamp.intensity = red.power * (flying || phase === 'orbit' ? 1.15 : 1) + 1.5 * amount;
  red.lamp.color.copy(red.colour).lerp(sky, amount * 0.15);
  low.lamp.intensity = low.power + 0.45 * amount;
  low.lamp.color.copy(low.colour).lerp(sky, amount * 0.19);
  day.lamp.intensity = day.power + 0.8 * amount;
  day.lamp.color.copy(day.colour).lerp(sky, amount * 0.5);
  lamp.lamp.intensity = lamp.power * (1 + 0.3 * amount);
  lamp.lamp.color.copy(lamp.colour).lerp(sky, amount * 0.25);
}

export function cockpit() {
  return {};
}
