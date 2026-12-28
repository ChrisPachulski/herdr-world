// The after rooms share the deck and doorway centres in plan.js. From the main hold, the
// recessed corridor leads to the cargo hold, swoop garage, drive room and gunner's ladder.
// Small fittings are batched by surface. The glass and the worked drive band move independently.
import { THREE, std, basic, glow, sign, text, fitFont } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, LADDER, SERVICE_PASSAGES } from './plan.js';
import { LAMPS, DISPLAY, FACE, unit, bin, quad, block, cube, rod, drum, mesh, meshes, hitBox, painted, surfaces, hash, ringDoor, ringCut, circlePanel, barLamp, gauge, blink, wallPanel, grating } from './kit.js';

const P = Math.PI;
const D = P / 180;
const TAU = P * 2;
const UP = [0, 1, 0];
const DOWN = [0, -1, 0];
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (p) => p * p * (3 - 2 * p);

const { aft: AFT, passages: PASS, turret: TUR, cargo: CAR, garage: GAR, engine: ENG } = LAYOUT;
const SPAN = PLAN_DOORWAYS.aft.find((doorway) => doorway.id === 'd-aft').span;
const CUT = ringCut(SPAN);                          // the square a round doorway's collar fills
const DEEP = 0.22;                                  // a ring's half depth through its wall (kit.js)
const COLLAR = 0.16;                                // where its collar stands either side of its middle
const H = AFT.half;                                 // the corridor's half width
const ACC = AFT.access;                             // the turret access, widening it
const ROOF = AFT.roof;                              // the corridor's and the passages' ceiling
const PH = PASS.half;                               // the passages' half width
const [CX, CZ] = GAR.at;                            // the middle the after quarters are rings round

///////////////
// Where things stand
///////////////

// A point at bearing b and radius r round the after quarters' middle, moved t the way the bearing
// grows, at height y.
const pt = (b, r, t = 0, y = 0) => [CX + r * Math.sin(b) + t * Math.cos(b), y, CZ + r * Math.cos(b) - t * Math.sin(b)];
const bearingOf = (x, z) => Math.atan2(x - CX, z - CZ);
// The axes of something turned to a bearing: across it, up, and out along the bearing.
const axesAt = (b) => [[Math.cos(b), 0, -Math.sin(b)], UP, [Math.sin(b), 0, Math.cos(b)]];
const ground = (p) => [p[0], p[2]];

// The round doorways as built. The garage's stands on the garage passage's line, GARAGE_R out from
// the middle, its ring flat to the curved wall (looking out along its bearing); the cargo hold's at
// CARGO_AT, looking to port as plan.js has it.
const GARAGE_R = 4.35;
const GX = -Math.sqrt(GARAGE_R ** 2 - (PASS.garage.z - CZ) ** 2);
const GB = bearingOf(GX, PASS.garage.z);
const RINGS = {
  aft: { at: [0, 0, AFT.z[1]], facing: 0 },
  engine: { at: ENG.door, facing: 0 },
  garage: { at: [GX, 0, PASS.garage.z], facing: GB + P },
};
// A doorway's own axes: `along` its face, `look` through it; p(u, y, w) the point u along, y up and
// w through from its sill's middle; uAtZ(z, w) the u where the plane w meets the line of that z.
function frame({ at, facing }) {
  const look = [-Math.sin(facing), 0, -Math.cos(facing)];
  const along = [Math.cos(facing), 0, -Math.sin(facing)];
  const p = (u, y, w) => [at[0] + along[0] * u + look[0] * w, at[1] + y, at[2] + along[2] * u + look[2] * w];
  const uAtZ = (z, w) => (z - at[2] - look[2] * w) / along[2];
  return { look, along, p, uAtZ };
}
const FR = Object.fromEntries(Object.entries(RINGS).map(([name, ring]) => [name, frame(ring)]));

// The passages' side walls (z of each, fore then aft), and where each passage meets its ring's
// collar; the corridor's walls run from the hold door's collar to the engine room door's.
const GZ = [PASS.garage.z + PH, PASS.garage.z - PH];
const GEND = GZ.map((z) => FR.garage.p(FR.garage.uAtZ(z, -COLLAR), 0, -COLLAR));
const AFT_FORE = AFT.z[1] - COLLAR;
const AFT_BACK = ENG.door[2] + COLLAR;
const WELL = [[AFT_BACK - 0.1, 0], [-6.90, 0], [-6.61, -0.2], [-6.24, -0.2], [-5.96, 0], [AFT_FORE + 0.1, 0]];
function aftFloor(x, z) {
  const cut = WELL.findIndex(([at]) => at > z);
  if (cut < 1) return 0;
  const [[z0, y0], [z1, y1]] = [WELL[cut - 1], WELL[cut]];
  const depth = y0 + (y1 - y0) * (z - z0) / (z1 - z0);
  return depth * clamp((2 - x) / (2 - H));
}
// The hold doorway's ring reaches past the corridor's starboard wall into the garage passage's
// mouth; the passage's fore wall steps back behind it there.
const LIP = AFT.z[1] - DEEP - 0.015;

// The hatch in the access roof and the turret's floor, the ladder under it, and where the feet
// pass on the way through it: going up, first to the ladder with the eye still under the roof,
// then straight up the well; going down, first over the hatch with the eye still in the turret,
// then down the well to the ladder's foot. Either way the eye keeps inside the hatch's well.
const TC = TUR.at;
const TF = TUR.floor;
const HATCH = { x: [TUR.ladder[0] - 0.2, TUR.ladder[0] + 0.4], z: [TC[1] - 0.3, TC[1] + 0.3] };
const LADDER_X = TUR.ladder[0] - 0.15;
const CLIMB_X = TUR.ladder[0] - 0.02;               // the line the eye keeps to through the well
const VIA_UP = [CLIMB_X, 0.7, TC[1]];
const VIA_DOWN = [CLIMB_X, 1.6, TC[1]];
const POD = { r: 1.2, base: 3.85 };                 // the turret's round wall, and where its canopy springs
const SEAT = [0, TC[1] - 0.25];                     // the gunner's seat, facing forward
const GUN_EYE = [0, TF + 1.58, SEAT[1] + 0.35];
const GUN_PITCH = 0.105;

// The after quarters' roofs over r: a header band along the inner wall high enough for the round
// doorway, down to the plan's roof, flat, then falling to the outer wall under the chamfer.
const HEADER = 2.55;
const profile = ({ r0, r1, roof }) => [[r0 - 0.25, HEADER], [r0 + 0.5, HEADER], [r0 + 0.9, roof[0]], [8.0, roof[0]], [r1, roof[1]]];
const roofAt = (prof, r) => {
  if (r <= prof[0][0]) return prof[0][1];
  for (let i = 0; i < prof.length - 1; i += 1) {
    const [[ra, ya], [rb, yb]] = [prof[i], prof[i + 1]];
    if (r <= rb) return ya + ((yb - ya) * (r - ra)) / (rb - ra);
  }
  return prof[prof.length - 1][1];
};
const G_ROOF = profile(GAR);
const C_ROOF = profile(CAR);

const lerp2 = (a, b, t) => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
const norm2 = (x, z) => {
  const length = Math.hypot(x, z);
  return [x / length, z / length];
};
const atY = ([x, z], y) => [x, y, z];

// Both paths narrow through their jambs. The outboard port wall straightens across the cargo
// doorway to carry the full ring collar between bends.
function serviceSides(points, half, from, to) {
  const runs = points.slice(1).map(([x, z], i) => norm2(points[i][1] - z, x - points[i][0]));
  return [1, -1].map((side) => points.map(([x, z], i) => {
    if (i === 0) return [x + side * from, z];
    const a = runs[i - 1];
    const b = runs[i] ?? a;
    if (i === points.length - 1 && to) return [x + side * to[0], z + side * to[1]];
    const u = side * half / (1 + a[0] * b[0] + a[1] * b[1]);
    return [x + u * (a[0] + b[0]), z + u * (a[1] + b[1])];
  }));
}

const GARAGE_SERVICE = SERVICE_PASSAGES.garage;
const PORT_SERVICE = SERVICE_PASSAGES.cargo;
const GARAGE_ENTRY_R = Math.hypot(GARAGE_SERVICE.doors[1].at[0], GARAGE_SERVICE.doors[1].at[2] - CZ);
const GARAGE_ENTRY = ground(pt(GAR.a1, GARAGE_ENTRY_R));
const ENTRY_TANGENT = [Math.sin(GAR.a1), Math.cos(GAR.a1)];
const ENTRY_WIDTH = GARAGE_SERVICE.doors[1].span[0];
const GARAGE_POINTS = [[GARAGE_SERVICE.points[0][0], GARAGE_SERVICE.doors[0].at[2] - 0.16], ...GARAGE_SERVICE.points.slice(1, 2), GARAGE_ENTRY];
const PORT_POINTS = [
  [PORT_SERVICE.points[0][0], PORT_SERVICE.doors[0].at[2] - 0.16],
  ...PORT_SERVICE.points.slice(1, -1),
  [2.002, PASS.cargo.z],
  [H, PASS.cargo.z],
];
const GARAGE_SIDES = (half, narrow) => serviceSides(GARAGE_POINTS, half, narrow, ENTRY_TANGENT.map((v) => -v * narrow));
const PORT_SIDES = (half, narrow) => {
  const [outer, inner] = serviceSides(PORT_POINTS, half, narrow);
  outer[4] = lerp2(outer[3], outer[5], 0.53);
  return [outer, inner];
};
const [PORT_OUTER, PORT_INNER] = PORT_SIDES(PORT_SERVICE.width / 2, 0.55);
const [GARAGE_OUTER, GARAGE_INNER] = GARAGE_SIDES(GARAGE_SERVICE.width / 2, ENTRY_WIDTH / 2);
const CARGO_CENTRE = lerp2(PORT_OUTER[3], PORT_OUTER[5], 0.635);
const CARGO_TANGENT = norm2(PORT_OUTER[3][0] - PORT_OUTER[5][0], PORT_OUTER[3][1] - PORT_OUTER[5][1]);
const CARGO_RING = { at: atY(CARGO_CENTRE, 0), facing: Math.atan2(-CARGO_TANGENT[1], CARGO_TANGENT[0]) };
const CARGO_FRAME = frame(CARGO_RING);
const CGZ = [PORT_INNER.at(-1)[1], PORT_OUTER.at(-1)[1]];
const passageShape = ([a, b]) => ({ kind: 'poly', points: [...a, ...b.toReversed()], floor: aftFloor });
const passageGap = (point, b, half, reach, floor = aftFloor) =>
  ({ kind: 'rect', at: point, half: [half, reach], turn: b, floor });
const GARAGE_TURN = GAR.a1 + P / 2;
const cargoApproach = (distance, reach) => passageGap(ground(CARGO_FRAME.p(0, 0, distance)), CARGO_RING.facing, 0.35, reach);
const cargoJambs = (depth) => [-1, 1].map((s) =>
  passageGap(ground(CARGO_FRAME.p(s * 1.13, 0, 0)), CARGO_RING.facing, 0.52, depth));
const cargoShoulders = [-1, 1].map((s) =>
  passageGap(ground(CARGO_FRAME.p(s * 1.23, 0, 0)), CARGO_RING.facing, 0.4, 0.42));
const cargoEntry = passageShape([
  [[-0.82, -0.63], [-0.716, -0.35], [-0.47, -0.15], [-0.35, 0.06]].map(([u, w]) => ground(CARGO_FRAME.p(u, 0, w))),
  [[0.40, -0.63], [0.38, -0.35], [0.35, -0.15], [0.35, 0.06]].map(([u, w]) => ground(CARGO_FRAME.p(u, 0, w))),
]);
const portJambs = [-1, 1].map((s) => ({ kind: 'rect', at: [H, PASS.cargo.z + s * 0.59], half: [0.235, 0.22] }));
const garageJambs = [-1, 1].map((s) => passageGap(ground(pt(GAR.a1, GARAGE_ENTRY_R + s * 0.70)), GARAGE_TURN, 0.30, 0.29));

function cargoRadius(a) {
  const [x, z] = [Math.sin(a), Math.cos(a)];
  for (let i = 1; i < PORT_OUTER.length; i += 1) {
    const [p, q] = [PORT_OUTER[i - 1], PORT_OUTER[i]];
    const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
    const det = dx * z - dz * x;
    if (Math.abs(det) < 1e-7) continue;
    const t = ((p[1] - CZ) * x - (p[0] - CX) * z) / det;
    if (t < -1e-6 || t > 1 + 1e-6) continue;
    return (p[0] - CX + t * dx) * x + (p[1] - CZ + t * dz) * z;
  }
  return CAR.r0;
}

const CARGO_WALL_ANGLES = PORT_OUTER.map(([x, z]) => bearingOf(x, z)).filter((a) => a > CAR.a0 && a < CAR.a1);
const CARGO_HULL = [CAR.a0, ...CARGO_WALL_ANGLES, CAR.a1];
const CARGO_HOLE = [-CUT.half, CUT.half].map((u) => bearingOf(...ground(CARGO_FRAME.p(u, 0, 0)))).sort((a, b) => a - b);
const CARGO_WALK = [...new Set([CAR.a0 + 0.058, ...CARGO_WALL_ANGLES, ...CARGO_HOLE, CAR.a1 - 0.058])]
  .filter((a) => a >= CAR.a0 + 0.058 && a <= CAR.a1 - 0.058).sort((a, b) => a - b);
const WALK_INNER = CARGO_WALK.map((a) => ground(pt(a, cargoRadius(a) + 0.34)));
const WALK_OUTER = Array.from({ length: 14 }, (_, i) =>
  ground(pt(lerp2([CAR.a0 + 0.058, 0], [CAR.a1 - 0.058, 0], i / 13)[0], CAR.r1 - 0.35)));
const cargoFloor = { kind: 'poly', points: [...WALK_INNER, ...WALK_OUTER.toReversed()], y: 0 };

// The garage's furniture: the swoop along the forward wall, nose outboard; the droid beside it; the
// parts rack along the outer wall and the tall shelves on the aft wall.
const SWOOP = { b: -113.7 * D, r: 7.34, half: 0.6, long: 3.5 };
const DROID = { b: -125 * D, r: 7.95 };
const PARTS = { a0: -147 * D, a1: -119 * D, r: [8.46, GAR.r1] };
const RACK = { b: GAR.a0, r: [6.2, 7.6], deep: 0.45 };
// The cargo hold's: the racks down the outer wall, the crates by the forward wall, the stores in
// the bay by the doorway.
const RACKS = { a0: 112 * D, a1: 153 * D, r: [8.62, CAR.r1] };
const CRATES = { b: CAR.a0, r: [7.25, 8.35], deep: 0.95 };
const STORE = [{ at: [4.15, -8.22], half: [0.42, 0.3], high: 0.72 }, { at: [4.85, -8.35], half: [0.24, 0.2], high: 0.5 }];

// The feet kept off the furniture; and at the garage passage's mouth, off the hold doorway's ring.
const midOf = (b, r0, r1, t) => ground(pt(b, (r0 + r1) / 2, t));
const EXTRA = {
  aft: [
    { kind: 'rect', at: [-1.125, LIP - 0.03], half: [0.525, 0.15] },
    { kind: 'rect', at: [1.15, -5.69], half: [0.15, 0.25] },
    ...portJambs,
  ],
  turret: [{ kind: 'rect', at: [SEAT[0], SEAT[1] - 0.04], half: [0.34, 0.266] }],
  garage: [
    { kind: 'rect', at: midOf(SWOOP.b, SWOOP.r, SWOOP.r, 0), half: [SWOOP.half + 0.15, SWOOP.long / 2 + 0.12], turn: SWOOP.b },
    { kind: 'circle', at: ground(pt(DROID.b, DROID.r)), r: 0.42 },
    { kind: 'ring', at: GAR.at, r0: PARTS.r[0] - 0.2, r1: GAR.r1 + 0.1, a0: PARTS.a0 - 0.02, a1: PARTS.a1 + 0.02 },
    { kind: 'rect', at: midOf(RACK.b, RACK.r[0], RACK.r[1], RACK.deep / 2), half: [RACK.deep / 2 + 0.22, (RACK.r[1] - RACK.r[0]) / 2 + 0.3], turn: RACK.b },
    ...garageJambs,
  ],
  cargo: [
    { kind: 'ring', at: CAR.at, r0: RACKS.r[0] - 0.17, r1: CAR.r1 + 0.1, a0: RACKS.a0 - 0.02, a1: RACKS.a1 + 0.02 },
    { kind: 'rect', at: midOf(CRATES.b, CRATES.r[0], CRATES.r[1], CRATES.deep / 2), half: [CRATES.deep / 2 + 0.15, (CRATES.r[1] - CRATES.r[0]) / 2 + 0.15], turn: CRATES.b },
    ...STORE.map(({ at, half }) => ({ kind: 'rect', at, half: half.map((size) => size + 0.16) })),
    ...cargoJambs(0.40),
  ],
  engine: [{ kind: 'rect', at: [0, ENG.drive.at[1] + 0.72], half: [0.52, 0.41] }],
};

export const AREAS = PLAN_AREAS.aft.map((area) => ({
  ...area,
  budget: area.budget - ({ aft: 850, garage: 850 }[area.id] ?? 0),
  shapes: {
    aft: [
      ...area.shapes.slice(0, -1).map((shape) => ({ ...shape, floor: aftFloor })),
      { kind: 'rect', at: [1.46, PASS.cargo.z], half: [0.81, 0.34], floor: aftFloor },
    ],
    cargo: [cargoFloor, cargoApproach(0.38, 0.45)],
    garage: [...area.shapes, passageGap(lerp2(GARAGE_ENTRY, [-5.2, -3.27], 0.47), GARAGE_TURN, 0.34, 0.38),
      { kind: 'path', points: [[-5.23, -3.01], [-4.91, -3.58]], half: 0.27, y: 0 }],
  }[area.id] ?? area.shapes,
  blocks: [...(area.blocks ?? []), ...(EXTRA[area.id] ?? [])],
})).concat([
  {
    id: 'garage-service', name: 'Ramp service passage', zone: 'garage', budget: 850, lights: 0,
    spawn: { at: atY(GARAGE_POINTS[1], 0), facing: 0 },
    shapes: [passageShape(GARAGE_SIDES(0.40, 0.36)), passageGap(lerp2(GARAGE_ENTRY, GARAGE_POINTS[1], 0.22), GARAGE_TURN, 0.32, 0.28)],
    blocks: garageJambs,
  },
  {
    id: 'port-service', name: 'Port service passage', zone: 'aft', budget: 850, lights: 0,
    spawn: { at: atY(PORT_POINTS[2], 0), facing: 0 },
    shapes: [passageShape(PORT_SIDES(0.43, 0.37)), passageGap([H, PASS.cargo.z], P / 2, 0.38, 0.39), cargoEntry],
    blocks: [...cargoJambs(0.25), ...cargoShoulders, ...portJambs, { kind: 'rect', at: [5.22, -1.31], half: [0.19, 0.23] }],
  },
]);
export const DOORWAYS = [
  ...PLAN_DOORWAYS.aft.map((door) => door.id === 'd-cargo'
    ? { ...door, ...CARGO_RING, between: ['port-service', 'cargo'] }
    : door),
  GARAGE_SERVICE.doors[0],
  { ...GARAGE_SERVICE.doors[1], at: atY(GARAGE_ENTRY, 0), facing: GARAGE_TURN },
  PORT_SERVICE.doors[0],
  { ...PORT_SERVICE.doors[1], at: [H, aftFloor(H, PASS.cargo.z), PASS.cargo.z] },
];

// The lamps.
const CORRIDOR = { at: [0, 1.1, -6.6], color: '#CFDFE6', power: 3.1, reach: 6, decay: 1.45 };
const ACCESS = { at: [0, 1.25, -4.3], color: '#ECE4CF', power: 2.0, reach: 5, decay: 1.45 };
const TURRET = { at: [0.28, 4.54, TC[1] + 0.12], color: '#D6E0EC', power: 1.25, reach: 3.5, decay: 1.6 };
const CARGO = { at: pt(132 * D, 7.05, 0, 1.4), color: '#E0E3D5', power: 7, reach: 8, decay: 1.4 };
const GARAGE = [{ at: pt(-135 * D, 7.35, 0, 1.7), color: '#DCE5E6', power: 4.7, reach: 8, decay: 1.4 }, { at: pt(-109 * D, 7.15, 0, 1.65), color: '#FFE5C8', power: 3.4, reach: 6, decay: 1.5 }];
const ENGINE = { at: [0, 1.5, -8.65], color: '#DCE4DD', power: 5.2, reach: 8, decay: 1.45 };
const DRIVE = { at: [-0.58, 1.75, ENG.drive.at[1] + 1.15], color: '#C5DDFF', power: 2.6, reach: 5, decay: 1.5 };
const SPOOL = 2.4;                                  // seconds to spool the hyperdrive up, or down

///////////////
// Heaps and shapes
///////////////

// The heaps of a zone, one for each shared material.
const heaps = () => Object.fromEntries(Object.keys(surfaces()).map((name) => [name, bin()]));

// Any geometry of three.js, placed, turned (Euler angles) and scaled, put into a heap.
const placing = new THREE.Matrix4();
const turning = new THREE.Quaternion();
const euler = new THREE.Euler();
function put(into, geometry, at, turn = [0, 0, 0], scale = [1, 1, 1]) {
  const shape = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  placing.compose(new THREE.Vector3(...at), turning.setFromEuler(euler.set(turn[0], turn[1], turn[2], 'YXZ')), new THREE.Vector3(...scale));
  shape.applyMatrix4(placing);
  into.position.push(...shape.attributes.position.array);
  into.normal.push(...shape.attributes.normal.array);
  into.uv.push(...shape.attributes.uv.array);
  shape.dispose();
  geometry.dispose();
}

// A box turned to bearing b about `c`: `w` across, `h` up, `d` out along the bearing.
const boxAt = (into, c, b, w, h, d, skip = []) => block(into, c, axesAt(b), [w / 2, h / 2, d / 2], skip);

// An upright face over the floor from a to b ([x, z]), from y0 up to y1 (or [at a, at b]).
// Its two ends' normals may be given, for a wall that curves on.
function wallAB(into, a, b, y0, y1, facing, ends = null) {
  const [ya, yb] = Array.isArray(y1) ? y1 : [y1, y1];
  quad(into, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], yb, b[1]], [a[0], ya, a[1]]], facing, undefined, ends && [ends[0], ends[1], ends[1], ends[0]]);
}
// A level rectangle at y over x0..x1 and z0..z1.
const flat = (into, x0, x1, z0, z1, y, facing = UP) => quad(into, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], facing);

const clipped = (x, z, w, d, c) => [
  [x - w + c, z - d], [x + w - c, z - d], [x + w, z - d + c], [x + w, z + d - c],
  [x + w - c, z + d], [x - w + c, z + d], [x - w, z + d - c], [x - w, z - d + c],
];

// A box like the kit's block with its edges turned to a radius of its own, in twice `steps` faces:
// a cushion, a crate, a casting. Each face carries the whole of its material's picture.
function soft(into, c, axes, half, radius, steps = 2) {
  const shape = roundedBox(half[0] * 2, half[1] * 2, half[2] * 2, radius, steps);
  const at = shape.attributes.position.array;
  const normal = shape.attributes.normal.array;
  const side = at.length / 3;                       // the corners' numbers of the faces across each axis in turn
  for (let i = 0; i < at.length; i += 3) {
    const a = Math.floor(i / side);
    const [u, v] = [(a + 1) % 3, (a + 2) % 3];
    into.position.push(...[0, 1, 2].map((d) => c[d] + axes[0][d] * at[i] + axes[1][d] * at[i + 1] + axes[2][d] * at[i + 2]));
    into.normal.push(...[0, 1, 2].map((d) => axes[0][d] * normal[i] + axes[1][d] * normal[i + 1] + axes[2][d] * normal[i + 2]));
    into.uv.push(0.5 + at[i + u] / half[u] / 2, 0.5 + at[i + v] / half[v] / 2);
  }
  shape.dispose();
}
const SQUARE = [[1, 0, 0], UP, [0, 0, 1]];
const softCube = (into, w, h, d, x, y, z, radius, steps) => soft(into, [x, y, z], SQUARE, [w / 2, h / 2, d / 2], radius, steps);

// A skin over rows of points, each row joined to the next, its light rolling round every turn under
// `crease`. `loop` joins each row's ends, `ends` closes the first row and the last; `toward` is the
// way it faces (outward from its middle when not given); `caps` are triangles added as they are.
function shell(into, rows, { loop = false, ends = false, toward = null, caps = [], uvs = null, crease = 0.95 } = {}) {
  const points = [];
  const pictures = [];
  const add = (...corners) => {
    for (const [j, k] of corners) {
      points.push(rows[j][k]);
      pictures.push(uvs ? uvs[j][k] : [0.5, 0.5]);
    }
  };
  const n = rows[0].length;
  for (let j = 1; j < rows.length; j += 1) for (let k = 0; k < (loop ? n : n - 1); k += 1) {
    const l = (k + 1) % n;
    add([j - 1, k], [j - 1, l], [j, l], [j - 1, k], [j, l], [j, k]);
  }
  if (ends) for (let k = 1; k < n - 1; k += 1) add([0, 0], [0, k + 1], [0, k], [rows.length - 1, 0], [rows.length - 1, k], [rows.length - 1, k + 1]);
  const middle = [0, 1, 2].map((d) => points.reduce((sum, p) => sum + p[d], 0) / points.length);
  let out = 0;
  for (let i = 0; i < points.length; i += 3) {
    const [p, q, r] = [0, 1, 2].map((k) => points[i + k].map((v, d) => v - middle[d]));
    const [e, f] = [q, r].map((o) => o.map((v, d) => v - p[d]));
    const way = toward ?? p;
    out += way[0] * (e[1] * f[2] - e[2] * f[1]) + way[1] * (e[2] * f[0] - e[0] * f[2]) + way[2] * (e[0] * f[1] - e[1] * f[0]);
  }
  if (out < 0) for (let i = 0; i < points.length; i += 3) for (const list of [points, pictures]) [list[i + 1], list[i + 2]] = [list[i + 2], list[i + 1]];
  for (const p of caps) {
    points.push(p);
    pictures.push([0.5, 0.5]);
  }
  const shape = smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)), crease);
  for (const p of points) into.position.push(...p);
  into.normal.push(...shape.attributes.normal.array);
  for (const uv of pictures) into.uv.push(...uv);
  shape.dispose();
}

// The rounded section of a bar from [u0, v0] to [u1, v1], its corners turned to `r`.
function section(u0, v0, u1, v1, r) {
  const e = Math.min(r, (u1 - u0) * 0.3, (v1 - v0) * 0.3);
  return [[u0 + e, v0], [u1 - e, v0], [u1, v0 + e], [u1, v1 - e], [u1 - e, v1], [u0 + e, v1], [u0, v1 - e], [u0, v0 + e]];
}

// A ring round the line through [x, y] fore and aft, from za to zb: its ends closed in to `inner`,
// its rims eased.
function sleeve(into, x, y, za, zb, inner, outer, ease = 0.007, sides = 28) {
  const line = [[za, inner], [za, outer - ease], [za + ease, outer], [zb - ease, outer], [zb, outer - ease], [zb, inner]];
  shell(into, Array.from({ length: sides + 1 }, (_, k) => {
    const a = ((k % sides) / sides) * TAU;
    return line.map(([z, r]) => [x + r * Math.cos(a), y + r * Math.sin(a), z]);
  }));
}

// An outline with each corner turned in two short edges, none longer than `cut`.
const mix = (p, q, share) => p.map((v, d) => v + (q[d] - v) * share);
const apart = (p, q) => Math.hypot(...p.map((v, d) => v - q[d]));
function filleted(outline, cut) {
  return outline.flatMap((p, k) => {
    const [before, after] = [outline.at(k - 1), outline[(k + 1) % outline.length]];
    const [a, c] = [before, after].map((q) => mix(p, q, Math.min(0.35, cut / apart(p, q))));
    return [a, mix(mix(a, c, 0.5), p, 0.42), c];
  });
}
// The outline drawn in by `by`, level.
function drawnIn(outline, by, side) {
  return outline.map(([x, y, z], k) => {
    const [p, q] = [outline.at(k - 1), outline[(k + 1) % outline.length]];
    const [dx, , dz] = unit([q[0] - p[0], 0, q[2] - p[2]]);
    return [x - side * dz * by, y, z + side * dx * by];
  });
}

// A casting through the outlines given, foot to top: its corners, the turns between its levels and
// the rim of its top all eased by `ease`.
function loft(into, levels, cap = true, ease = 0.012) {
  const side = THREE.ShapeUtils.isClockWise(levels[0].map(([x, , z]) => new THREE.Vector2(x, z))) ? -1 : 1;
  const turned = levels.map((outline) => filleted(outline, ease * 2));
  const near = (from, to, by) => from.map((p, k) => mix(p, to[k], Math.min(0.4, by / (apart(p, to[k]) || 1))));
  const rows = turned.flatMap((outline, j) => {
    if (j === 0) return [outline];
    if (j < turned.length - 1) return [near(outline, turned[j - 1], ease), near(outline, turned[j + 1], ease)];
    if (!cap) return [outline];
    return [near(outline, turned[j - 1], ease), drawnIn(near(outline, turned[j - 1], ease * 0.3), ease * 0.3, side), drawnIn(outline, ease, side)];
  });
  const caps = [];
  if (cap) {
    const top = rows.at(-1);
    const rim = top.map(([x, , z]) => new THREE.Vector2(x, z));
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(rim, [])) {
      const [a, b, c] = [top[i], top[j], top[k]];
      const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
      caps.push(a, ...(up ? [b, c] : [c, b]));
    }
  }
  shell(into, rows, { loop: true, caps });
}

const level = (outline, y) => outline.map(([x, z]) => [x, y, z]);

// A round wall seen from inside, about [x, z], radius r, from y0 to y1.
function tube(into, x, z, r, y0, y1, sides) {
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    const na = [-Math.sin(a), 0, -Math.cos(a)];
    const nb = [-Math.sin(b), 0, -Math.cos(b)];
    quad(into, [[x - r * na[0], y0, z - r * na[2]], [x - r * nb[0], y0, z - r * nb[2]], [x - r * nb[0], y1, z - r * nb[2]], [x - r * na[0], y1, z - r * na[2]]], unit([na[0] + nb[0], 0, na[2] + nb[2]]), undefined, [na, nb, nb, na]);
  }
}

// A band bent round the after quarters' middle at radius r (or round `about`), from bearing a0 to
// a1: `deep` radially, from y0 to y1, one eased bar in `steps` lengths.
function arcBox(into, r, a0, a1, deep, y0, y1, steps, about = GAR.at) {
  const bar = section(-deep / 2, y0, deep / 2, y1, 0.012);
  const whole = Math.abs(a1 - a0 - TAU) < 1e-9;
  shell(into, Array.from({ length: steps + 1 }, (_, k) => {
    const a = whole && k === steps ? a0 : a0 + ((a1 - a0) * k) / steps;
    return bar.map(([dr, y]) => [about[0] + (r + dr) * Math.sin(a), y, about[1] + (r + dr) * Math.cos(a)]);
  }), { loop: true, ends: !whole });
}

///////////////
// Painters
///////////////

// Lettering kept inside `width` pixels, centred on x.
function label(pen, words, x, y, width, size, color, weight = 700, track = 2) {
  text(pen, words, x, y, { font: fitFont(pen, words, width, size, FACE, weight, track), color, align: 'center', base: 'middle', track: `${track}px` });
}

// The aft corridor's wall console: the after rooms in plan with the turret's hatch lit, and bars
// for the air, the power and the coolant.
function corridorFace(pen, w, h) {
  pen.fillStyle = DISPLAY.back;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#2E3A46';
  pen.lineWidth = 4;
  pen.strokeRect(5, 5, w - 10, h - 10);
  label(pen, 'AFT SECTION', w / 2, h * 0.1, w * 0.8, h * 0.08, DISPLAY.pale, 700, 3);
  pen.strokeStyle = DISPLAY.ink;
  pen.lineWidth = 3;
  const [cx, top] = [w * 0.5, h * 0.2];
  pen.strokeRect(cx - w * 0.05, top, w * 0.1, h * 0.38);
  pen.strokeRect(cx - w * 0.12, top + h * 0.15, w * 0.24, h * 0.08);
  pen.strokeRect(cx - w * 0.16, top + h * 0.38, w * 0.32, h * 0.13);
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.arc(cx + side * w * 0.2, top + h * 0.16, w * 0.13, 0, TAU);
    pen.stroke();
  }
  pen.fillStyle = DISPLAY.red;
  pen.fillRect(cx - w * 0.1, top + h * 0.165, w * 0.035, h * 0.05);
  for (const [i, word] of ['AIR', 'PWR', 'CLNT'].entries()) {
    const x = w * (0.12 + i * 0.27);
    const level = 0.55 + 0.4 * hash(i + 17);
    pen.fillStyle = '#1C2630';
    pen.fillRect(x, h * 0.74, w * 0.2, h * 0.07);
    pen.fillStyle = i === 2 ? DISPLAY.amber : DISPLAY.ink;
    pen.fillRect(x, h * 0.74, w * 0.2 * level, h * 0.07);
    label(pen, word, x + w * 0.1, h * 0.88, w * 0.2, h * 0.07, DISPLAY.pale, 600, 1);
  }
}

// The turret's two round gauges side by side (41): the targeting scope, a red cross in its rings
// with a blip or two; and the power gauge, a blue ring round a red arc.
// The targeting crosshair on the turret's glass (41): pale blue-white bars round an open middle,
// a small tick under it.
function crosshair(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const [cx, cy, gap, arm] = [w / 2, h / 2, w * 0.08, w * 0.3];
  pen.beginPath();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    pen.moveTo(cx + dx * gap, cy + dy * gap);
    pen.lineTo(cx + dx * arm, cy + dy * arm);
  }
  pen.moveTo(cx - arm * 0.6, cy + arm * 0.55);
  pen.lineTo(cx - arm * 0.6, cy + arm * 0.35);
  pen.moveTo(cx + arm * 0.6, cy + arm * 0.55);
  pen.lineTo(cx + arm * 0.6, cy + arm * 0.35);
  pen.strokeStyle = '#152842';
  pen.lineWidth = w * 0.043;
  pen.stroke();
  pen.strokeStyle = '#C4E8FF';
  pen.lineWidth = w * 0.018;
  pen.stroke();
}

function turretGauges(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const r = h * 0.4;
  const [lx, rx, y] = [w * 0.27, w * 0.73, h * 0.5];
  for (const x of [lx, rx]) {
    pen.fillStyle = '#3A4044';
    pen.beginPath();
    pen.arc(x, y, r * 1.14, 0, TAU);
    pen.fill();
    pen.fillStyle = '#05080C';
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
  }
  pen.strokeStyle = 'rgba(255, 90, 70, 0.6)';
  pen.lineWidth = 2;
  for (const k of [0.35, 0.7]) {
    pen.beginPath();
    pen.arc(lx, y, r * k, 0, TAU);
    pen.stroke();
  }
  pen.strokeStyle = DISPLAY.red;
  pen.lineWidth = 4;
  pen.beginPath();
  pen.moveTo(lx - r * 0.85, y);
  pen.lineTo(lx + r * 0.85, y);
  pen.moveTo(lx, y - r * 0.85);
  pen.lineTo(lx, y + r * 0.85);
  pen.stroke();
  pen.fillStyle = '#FF8A70';
  for (const [dx, dy] of [[0.45, -0.3], [-0.2, 0.55]]) pen.fillRect(lx + dx * r - 4, y + dy * r - 4, 8, 8);
  gauge(pen, rx, y, r * 0.8, DISPLAY.blue, 2.15);
  pen.lineWidth = r * 0.2;
  pen.strokeStyle = DISPLAY.red;
  pen.beginPath();
  pen.arc(rx, y, r * 0.5, P * 0.1, P * 0.9);
  pen.stroke();
}

// The hyperdrive's screen on its starboard pod (40): a blue panel of readout bars over two rows of
// orange keys.
function driveScreen(pen, w, h) {
  pen.fillStyle = '#0A1220';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1A4FA8';
  pen.fillRect(w * 0.1, h * 0.06, w * 0.8, h * 0.42);
  pen.fillStyle = DISPLAY.ink;
  for (let i = 0; i < 5; i += 1) pen.fillRect(w * 0.18, h * (0.1 + i * 0.07), w * (0.25 + 0.4 * hash(i + 71)), h * 0.035);
  label(pen, 'HYPERDRIVE', w / 2, h * 0.56, w * 0.82, h * 0.07, DISPLAY.pale, 700, 1);
  for (let row = 0; row < 2; row += 1) for (let k = 0; k < 3; k += 1) {
    pen.fillStyle = row === 1 && k === 2 ? '#FF6A3A' : '#FFA060';
    pen.beginPath();
    pen.arc(w * (0.3 + k * 0.2), h * (0.7 + row * 0.15), w * 0.06, 0, TAU);
    pen.fill();
  }
}

// A face of a cargo crate: a dark frame round a panel in the crate's colour, a stencil and a code,
// a hazard band low on it, and scuffs.
function crateFace(base, band = true) {
  return (pen, w, h) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = 'rgba(20, 20, 18, 0.75)';
    pen.lineWidth = w * 0.05;
    pen.strokeRect(w * 0.025, h * 0.025, w * 0.95, h * 0.95);
    pen.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (const x of [0.33, 0.66]) pen.fillRect(w * x - 2, h * 0.05, 4, h * 0.9);
    pen.fillStyle = 'rgba(217, 222, 208, 0.6)';
    for (let i = 0; i < 3; i += 1) pen.fillRect(w * (0.12 + 0.043 * i), h * 0.16, w * 0.022, h * 0.14);
    if (band) {
      for (let i = 0; i < 12; i += 1) {
        pen.fillStyle = i % 2 ? '#D6A23A' : '#2A2826';
        pen.fillRect(w * (0.06 + i * 0.0733), h * 0.76, w * 0.0733, h * 0.1);
      }
    }
    for (let i = 0; i < 50; i += 1) {
      pen.fillStyle = `rgba(30, 26, 20, ${0.08 + 0.14 * hash(i + 501)})`;
      pen.fillRect(w * hash(i + 11), h * hash(i + 97), 2 + 16 * hash(i + 3), 1.5);
    }
  };
}

// The garage's rack of parts (35): rows of grey pigeonholes, each with a part or a box in it.
function partsFace(pen, w, h) {
  pen.fillStyle = '#6E7276';
  pen.fillRect(0, 0, w, h);
  const [cols, rows] = [12, 4];
  const [cw, ch] = [w / cols, h / rows];
  for (let i = 0; i < cols; i += 1) for (let j = 0; j < rows; j += 1) {
    const [x, y] = [i * cw, j * ch];
    pen.fillStyle = '#24282B';
    pen.fillRect(x + 4, y + 4, cw - 8, ch - 8);
    const k = hash(i * 7 + j * 13 + 3);
    if (k < 0.2) continue;
    pen.fillStyle = k > 0.75 ? '#9A855E' : k > 0.5 ? '#7C8690' : k > 0.35 ? '#8E4A2E' : '#B6B9B6';
    const fill = 0.35 + 0.5 * hash(i * 3 + j * 5 + 1);
    pen.fillRect(x + cw * 0.15, y + ch * (0.92 - fill * 0.75), cw * 0.7, ch * fill * 0.75);
    pen.fillStyle = 'rgba(255, 255, 255, 0.16)';
    pen.fillRect(x + cw * 0.15, y + ch * (0.92 - fill * 0.75), cw * 0.7, 2);
  }
  pen.fillStyle = 'rgba(255, 255, 255, 0.12)';
  for (let j = 0; j <= rows; j += 1) pen.fillRect(0, j * ch, w, 2);
}

// A slatted rack's back (37): dark horizontal slats with the gaps between them darker still.
function slats(pen, w, h) {
  pen.fillStyle = '#0E1011';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 10; i += 1) {
    pen.fillStyle = i % 2 ? '#454B4C' : '#3C4244';
    pen.fillRect(0, (i * h) / 10 + 3, w, h / 10 - 8);
    pen.fillStyle = 'rgba(255, 255, 255, 0.1)';
    pen.fillRect(0, (i * h) / 10 + 3, w, 2);
  }
}

function machineFace(pen, w, h) {
  wallPanel(pen, w, h, '#444947');
  const [sx, sy] = [w / 8, h / 7];
  pen.fillStyle = '#202726';
  pen.fillRect(sx * 0.55, sy, w - sx * 1.1, h - sy * 1.8);
  for (let col = 1; col < 7; col += 1) {
    const x = col * sx;
    pen.fillStyle = col % 3 === 0 ? '#6C4939' : '#515952';
    pen.fillRect(x, sy * 1.15, sx * 0.43, h - sy * 2.15);
    for (let row = 2; row < 6; row += 1) {
      pen.fillStyle = '#101615';
      pen.fillRect(x + sx * 0.12, row * sy, sx * 0.59, sy * 0.33);
      pen.fillStyle = row === col ? '#A77E53' : '#737E74';
      pen.fillRect(x + sx * 0.17, row * sy + sy * 0.09, sx * 0.23, sy * 0.07);
    }
  }
}

function workshopFace(pen, w, h) {
  pen.fillStyle = '#121D22';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#596360';
  pen.lineWidth = 4;
  pen.strokeRect(5, 5, w - 10, h - 10);
  for (let k = 0; k < 3; k += 1) {
    const x = w * (0.045 + k * 0.32);
    pen.fillStyle = '#354044';
    pen.fillRect(x, h * 0.16, w * 0.27, h * 0.7);
    pen.fillStyle = k === 0 ? '#12344A' : '#171E21';
    pen.fillRect(x + w * 0.015, h * 0.21, w * 0.24, h * 0.26);
    for (let i = 0; i < 6; i += 1) {
      pen.fillStyle = k === 0 ? DISPLAY.blue : i % 3 === 0 ? DISPLAY.red : DISPLAY.amber;
      pen.fillRect(x + w * (0.025 + 0.034 * i), h * (0.27 + 0.08 * (i % 2)), w * 0.018, h * 0.043);
      pen.fillStyle = i % 2 ? '#ADA395' : '#718286';
      pen.fillRect(x + w * (0.025 + 0.034 * i), h * 0.62, w * 0.022, h * 0.11);
    }
  }
}

///////////////
// Materials
///////////////

// The photographed grain each wears (storyboard/wear/wear.js) over the colour it has, as the kit's
// materials do: brushed plate, chipped paint, moulded housings, hide and webbing, all in hard use.
const WORN = { ship: 'ebonhawk', room: 'room', ahead: 0, scale: 1, grime: 0.32, chips: 0.002, relief: 0.2, spread: 0.2, dirt: '#2A241D' };
const PLATED = { set: 'metal', setScale: 0.9, setStrength: [0.9, 1.3, 1.3], mirror: 0.25 };
const BRUSHED = { set: 'metal', setScale: 0.35, setStrength: [1.3, 1.6, 1.1], mirror: 0.6 };
const FORGED = { set: 'steel', setScale: 0.6, setStrength: [0.5, 1, 1], mirror: 0.3 };
const CHIPPED = { set: 'painted', setScale: 1, setStrength: [0.08, 0.8, 0.5], chips: 0.012 };
const ENAMEL = { set: 'plastic', setScale: 0.6, setStrength: [1, 3, 1.4], mirror: 0.2 };
const GRAIN = {
  housing: PLATED,
  hoop: CHIPPED,
  drive: { ...PLATED, setScale: 0.6, mirror: 0.35 },
  machine: { ...PLATED, setScale: 0.5 },
  ceiling: { set: 'panels', setScale: 1.8, setStrength: [0.28, 0.7, 0.3], grime: 0.2, fill: 1.4 },
  tread: { set: 'grit', setScale: 0.6, setStrength: [0.6, 1, 0.8], chips: 0.015 },
  swoop: { ...CHIPPED, setScale: 0.8, mirror: 0.45, grime: 0.26 },
  swoopGrey: { ...CHIPPED, setScale: 0.8, mirror: 0.45, grime: 0.26 },
  cowl: BRUSHED,
  silver: { ...BRUSHED, setStrength: [0.8, 1, 0.9], chips: 0, mirror: 0.9 },
  dark: FORGED,
  seat: { set: 'leather', setScale: 0.4, setStrength: [0.9, 4, 1.6], chips: 0, relief: 0.1 },
  droid: { ...CHIPPED, setScale: 0.5, mirror: 0.4 },
  web: { set: 'canvas', setScale: 0.12, setStrength: [0.9, 1.8, 0.8], chips: 0, relief: 0.1 },
  canopy: FORGED,
  barrel: { ...BRUSHED, mirror: 0.8 },
  container: ENAMEL,
  edge: BRUSHED,
  tan: CHIPPED,
  blue: CHIPPED,
  plain: CHIPPED,
  parts: ENAMEL,
  slats: FORGED,
};

// The after rooms' own materials, made once, drawn with the normals their parts carry.
let made = null;
function materials() {
  if (made) return made;
  made = {
    housing: painted(wallPanel, [256, 256], { rough: 0.63, metal: 0.22, metre: true }),
    hoop: std('#72503B', { rough: 0.61, metal: 0.23 }),
    drive: painted((pen, w, h) => wallPanel(pen, w, h, '#555B57'), [256, 256], { rough: 0.67, metal: 0.22, metre: true }),
    machine: painted(machineFace, [256, 256], { rough: 0.68, metal: 0.20 }),
    ceiling: painted((pen, w, h) => wallPanel(pen, w, h, '#3E4440'), [256, 256], { rough: 0.82, metal: 0.12, metre: true }),
    tread: painted(grating, [256, 256], { rough: 0.83, metal: 0.25, metre: true }),
    lamp: basic('#EBF4F5'),
    lit: basic(LAMPS.green),
    swoop: painted((pen, w, h) => wallPanel(pen, w, h, '#A26144'), [256, 256], { rough: 0.55, metal: 0.23, metre: true }),
    swoopGrey: std('#AAA598', { rough: 0.53, metal: 0.24, flat: false }),
    cowl: std('#6F736D', { rough: 0.56, metal: 0.29, flat: false }),
    silver: std('#BBC4C5', { rough: 0.47, metal: 0.35, flat: false }),
    dark: std('#353A39', { rough: 0.57, metal: 0.24 }),
    seat: std('#423937', { rough: 0.82 }),
    droid: std('#B86731', { rough: 0.54, metal: 0.23, flat: false }),
    web: std('#93743B', { rough: 0.89 }),
    lens: basic('#5FB8FF'),
    canopy: std('#424743', { rough: 0.58, metal: 0.25, flat: false }),
    pane: basic('#0B1220', { side: THREE.DoubleSide }),
    barrel: std('#9AA3A3', { rough: 0.45, metal: 0.3, flat: false }),
    container: painted((pen, w, h) => wallPanel(pen, w, h, '#6D7776'), [128, 128], { rough: 0.62, metal: 0.2 }),
    edge: std('#8B9899', { rough: 0.58, metal: 0.27 }),
    turretRed: basic(LAMPS.red),
    tan: painted(crateFace('#908061'), [256, 256], { rough: 0.8, metal: 0.15 }),
    blue: painted(crateFace('#687C82'), [256, 256], { rough: 0.75, metal: 0.2 }),
    plain: painted(crateFace('#79736A', false), [128, 128], { rough: 0.85, metal: 0.1 }),
    parts: painted(partsFace, [768, 256], { rough: 0.7, metal: 0.2 }),
    slats: painted(slats, [256, 256], { rough: 0.75, metal: 0.3 }),
  };
  for (const [name, grain] of Object.entries(GRAIN)) {
    made[name].flatShading = false;
    wear(made[name], { ...WORN, ...grain });
  }
  return made;
}

// Every heap of `own` made into a mesh of its own material, in `parent`.
function ownMeshes(parent, own, prefix) {
  const mats = materials();
  for (const [name, into] of Object.entries(own)) mesh(parent, into, mats[name], `${prefix}-${name}`);
}

// A point light.
function lamp(zone, { color, power, reach, decay }, at) {
  const light = new THREE.PointLight(color, power, reach, decay);
  light.position.set(...at);
  zone.add(light);
  return light;
}

///////////////
// Round doorways
///////////////

// A round doorway's frame and the plate under its sill; and on its narrow side (`side`, the sign
// of w there) the plates that close off its bore past that side's walls, seen from the wide side
// through the ring: u from `open[0]` to `open[1]` is the passage, `roof` its ceiling.
function roundDoor(b, ring, f, side, open, roof) {
  ringDoor(b, ring.at, ring.facing, SPAN);
  quad(b.gunmetal, [f.p(-0.62, 0.006, -0.3), f.p(0.62, 0.006, -0.3), f.p(0.62, 0.006, 0.3), f.p(-0.62, 0.006, 0.3)], UP);
  const w = side * (DEEP + 0.006);
  const facing = f.look.map((v) => -side * v);
  const plate = (u0, u1, y0, y1) => quad(b.wall, [f.p(u0, y0, w), f.p(u1, y0, w), f.p(u1, y1, w), f.p(u0, y1, w)], facing);
  plate(-CUT.half, open[0], 0, CUT.high);
  plate(open[1], CUT.half, 0, CUT.high);
  plate(open[0], open[1], roof, CUT.high);
}

function floorRun(into, x0, x1, z0, z1, offset = 0) {
  const stops = [z0, ...WELL.map(([z]) => z).filter((z) => z > z0 && z < z1), z1];
  for (let i = 1; i < stops.length; i += 1) {
    const a = stops[i - 1];
    const c = stops[i];
    const at = (x, z) => [x, aftFloor(x, z) + offset, z];
    quad(into, [at(x0, a), at(x1, a), at(x1, c), at(x0, c)], UP);
  }
}

function overhead(b, x0, x1, z0, z1) {
  const xs = [x0, ...[-0.45, 0, 0.45].filter((x) => x > x0 && x < x1), x1];
  const height = (x) => ROOF - 0.125 * Math.max(0, 1 - Math.abs(x) / 0.96);
  for (let i = 1; i < xs.length; i += 1) {
    const [a, c] = [xs[i - 1], xs[i]];
    quad(b.ceiling, [[a, height(a), z0], [c, height(c), z0], [c, height(c), z1], [a, height(a), z1]], DOWN);
  }
}

function passagePortal(b, { at, facing, span }) {
  const [x, y, z] = at;
  const [width, height] = span;
  const across = axesAt(facing)[0];
  for (const side of [-1, 1]) {
    const off = side * (width / 2 + 0.028);
    const [u, v] = [x + across[0] * off, z + across[2] * off];
    boxAt(b.rib, [u, y + height / 2, v], facing, 0.056, height, 0.14);
    boxAt(b.strip, [u - side * across[0] * 0.027, y + 1.37, v - side * across[2] * 0.027], facing, 0.013, 0.52, 0.073);
  }
  boxAt(b.rib, [x, y + height + 0.035, z], facing, width + 0.112, 0.07, 0.15);
}

function service(b, a, c, roof, { cargo = false } = {}) {
  for (let i = 1; i < a.length; i += 1) {
    const corners = [a[i - 1], c[i - 1], c[i], a[i]];
    if (cargo && i === a.length - 1) {
      for (const [x0, x1] of [[H, 1.57], [1.57, 2.002]]) floorRun(b.deck, x0, x1, CGZ[1], CGZ[0]);
    } else {
      quad(b.deck, corners.map((p) => atY(p, 0)), UP);
    }
    quad(b.ceiling, corners.map((p) => atY(p, roof)), DOWN);
    for (const [side, points] of [[1, c], [-1, a]]) {
      if (cargo && side < 0 && (i === 4 || i === 5)) continue;
      const [p, q] = [points[i - 1], points[i]];
      const [x, z] = norm2(p[1] - q[1], q[0] - p[0]);
      const facing = [side * x, 0, side * z];
      wallAB(b.wall, p, q, cargo ? -0.21 : 0, roof, facing);
      wallAB(b.trim, [p[0] + facing[0] * 0.008, p[1] + facing[2] * 0.008],
        [q[0] + facing[0] * 0.008, q[1] + facing[2] * 0.008], 0.28, 0.44, facing);
    }
    if (i % 2) {
      const [x, z] = lerp2(a[i], c[i], 0.5);
      const axis = unit([a[i][0] - c[i][0], 0, a[i][1] - c[i][1]]);
      barLamp(b, [x, roof - 0.075, z], axis, 0.51, 0.08);
    }
  }
}

///////////////
// The aft corridor and the turret access
///////////////

function corridor(zone, b) {
  const [a0, a1] = [ACC.z[0] - 0.12, ACC.z[1]];         // the access's aft end wall stands a little back, clear of the plan's floor
  const stbd = [1, 0, 0];
  const port = [-1, 0, 0];
  // The deck: the corridor, the access either side, the two passages.
  floorRun(b.deck, -H, H, AFT_BACK - 0.1, AFT_FORE + 0.1);
  const plates = bin();
  for (const [z0, z1, side] of [[-7.18, -6.76, -1], [-6.6, -6.26, 1], [-6.09, -5.72, -1], [-5.03, -4.58, 1]]) {
    const x = side < 0 ? -0.92 : 0.11;
    floorRun(plates, x, x + 0.81, z0, z1, 0.009);
  }
  mesh(zone, plates, materials().tread, 'ebonhawk-aft-service-deck');
  for (const s of [-1, 1]) flat(b.deck, s * H, s * ACC.half, a0, a1, 0);
  quad(b.deck, [[-H, 0, GZ[0]], [-H, 0, GZ[1]], FR.garage.p(FR.garage.uAtZ(GZ[1], 0), 0, 0), FR.garage.p(FR.garage.uAtZ(GZ[0], 0), 0, 0)], UP);
  // The ceiling, with the hatch cut out of the access to starboard.
  overhead(b, -H, H, AFT_BACK, HATCH.z[0]);
  overhead(b, -H, H, HATCH.z[1], AFT_FORE);
  overhead(b, HATCH.x[1], H, HATCH.z[0], HATCH.z[1]);
  flat(b.ceiling, -H, HATCH.x[0], HATCH.z[0], HATCH.z[1], ROOF, DOWN);
  flat(b.ceiling, H, ACC.half, a0, CGZ[0], ROOF, DOWN);
  flat(b.ceiling, -ACC.half, -H, a0, a1, ROOF, DOWN);
  const atRoof = (p) => [p[0], ROOF, p[2]];
  quad(b.ceiling, [[-H, ROOF, LIP], [-H, ROOF, GZ[1]], atRoof(GEND[1]), [-CUT.half, ROOF, LIP]], DOWN);
  quad(b.ceiling, [[-CUT.half, ROOF, GZ[0]], [-CUT.half, ROOF, GZ[1]], atRoof(GEND[1]), atRoof(GEND[0])], DOWN);
  // The hatch's well, from the corridor's roof up to the turret's floor.
  wallAB(b.rib, [HATCH.x[1], HATCH.z[0]], [HATCH.x[1], HATCH.z[1]], ROOF, TF, port);
  wallAB(b.rib, [HATCH.x[0], HATCH.z[0]], [HATCH.x[1], HATCH.z[0]], ROOF, TF, [0, 0, 1]);
  wallAB(b.rib, [HATCH.x[0], HATCH.z[1]], [HATCH.x[1], HATCH.z[1]], ROOF, TF, [0, 0, -1]);
  wallAB(b.rib, [HATCH.x[0], HATCH.z[0]], [HATCH.x[0], HATCH.z[1]], ROOF, TF, stbd);
  cube(b.hazard, 0.04, 0.03, 0.62, HATCH.x[1] + 0.02, ROOF - 0.015, TC[1], ['+v']);
  // The walls. Starboard: open to the garage passage, then the access, then plain to the engine
  // door. Port: open on the med bay's round doorway, the access, then the cargo passage.
  wallAB(b.wall, [-H, GZ[1]], [-H, a1], 0, ROOF, stbd);
  wallAB(b.wall, [-H, a0], [-H, AFT_BACK], -0.21, ROOF, stbd);
  wallAB(b.wall, [-ACC.half, a1], [-ACC.half, a0], 0, ROOF, stbd);
  wallAB(b.wall, [-ACC.half, a1], [-H, a1], 0, ROOF, [0, 0, -1]);
  wallAB(b.wall, [-ACC.half, a0], [-H, a0], 0, ROOF, [0, 0, 1]);
  wallAB(b.wall, [ACC.half, a1], [ACC.half, CGZ[0]], 0, ROOF, port);
  wallAB(b.wall, [H, a1], [ACC.half, a1], 0, ROOF, [0, 0, -1]);
  wallAB(b.wall, [H, CGZ[1]], [H, AFT_BACK], -0.21, ROOF, port);
  // The garage passage steps behind the hold doorway's ring.
  wallAB(b.wall, [-H, GZ[1]], ground(GEND[1]), 0, ROOF, [0, 0, 1]);
  wallAB(b.wall, [-CUT.half, GZ[0]], ground(GEND[0]), 0, ROOF, [0, 0, -1]);
  wallAB(b.wall, [-H, LIP], [-CUT.half, LIP], 0, ROOF, [0, 0, -1]);
  wallAB(b.wall, [-CUT.half, LIP], [-CUT.half, GZ[0]], 0, ROOF, port);
  wallAB(b.wall, [H, CGZ[1]], [H, CGZ[0]], PORT_SERVICE.roof, ROOF, port);
  service(b, PORT_OUTER, PORT_INNER, PORT_SERVICE.roof, { cargo: true });
  const [z0, z1] = [PASS.cargo.z - 0.55, PASS.cargo.z + 0.55];
  wallAB(b.rib, [H, CGZ[1]], [H, z0], -0.21, PORT_SERVICE.roof, port);
  wallAB(b.rib, [H, z1], [H, CGZ[0]], -0.21, PORT_SERVICE.roof, port);
  passagePortal(b, DOORWAYS.find(({ id }) => id === 'd-service-aft'));
  // Layered pipe chases under the roof and deep, inset service panels.
  for (const z of [a0 - 0.06, AFT_BACK + 0.06]) cube(b.rib, 0.08, ROOF, 0.1, -H + 0.04, ROOF / 2, z, ['-u']);
  cube(b.rib, 0.08, ROOF, 0.1, H - 0.04, ROOF / 2, CGZ[1] - 0.06, ['+u']);
  for (const [z, half] of [[-4.25, H], [a1, ACC.half], [a0, ACC.half], [-7.0, H]]) cube(b.rib, half * 2, 0.08, 0.12, 0, ROOF - 0.04, z, ['+v']);
  cube(b.rib, 0.03, 0.12, a0 - AFT_BACK, -H + 0.015, 0.06, (a0 + AFT_BACK) / 2, ['-u', '-v']);
  for (const s of [-1, 1]) {
    cube(b.rib, 0.17, 0.17, AFT_FORE - AFT_BACK, s * (H - 0.07), ROOF - 0.08, (AFT_FORE + AFT_BACK) / 2, ['+v']);
    cube(b.panel, 0.065, 0.055, AFT_FORE - AFT_BACK, s * (H - 0.17), ROOF - 0.12, (AFT_FORE + AFT_BACK) / 2, ['+v']);
  }
  for (const z of [-4.68, -6.25]) for (const x of [-0.54, 0.54]) barLamp(b, [x, ROOF - 0.13, z], [0, 0, 1], 0.32, 0.085);

  // The lower light runs follow the step. At the service passage the housings stay flush with the tread.
  for (const side of [-1, 1]) for (let k = 0; k < 5; k += 1) {
    const z = -6.12 - k * 0.25;
    const x = side * (H - 0.018);
    if (side > 0 && z > z0 - 0.12 && z < z1 + 0.12) {
      floorRun(b.rib, x - 0.046, x + 0.046, z - 0.105, z + 0.105, 0.012);
      floorRun(b.strip, x - 0.037, x + 0.037, z - 0.092, z + 0.092, 0.016);
      continue;
    }
    const y = aftFloor(x, z) + 0.135;
    cube(b.rib, 0.046, 0.14, 0.228, x, y, z);
    cube(b.strip, 0.012, 0.054, 0.19, x - side * 0.028, y + 0.006, z);
  }
  const inserts = bin();
  for (const [side, edge, z] of [[-1, H, -4.92], [1, ACC.half, -5.39], [-1, H, -6.08], [-1, H, -6.99], [1, H, -7.25]]) {
    const x = side * (edge - 0.025);
    cube(b.trim, 0.05, 0.52, 0.162, x, 1.64, z);
    cube(b.console, 0.02, 0.44, 0.112, x - side * 0.029, 1.64, z);
    for (let k = 0; k < 6; k += 1) cube(b.strip, 0.01, 0.031, 0.073, x - side * 0.043, 1.46 + k * 0.073, z);
  }
  for (const [side, edge, z0, z1] of [[-1, H, -6.94, -6.36], [1, ACC.half, -5.66, -5.08]]) {
    const x = side * (edge - 0.012);
    cube(b.rib, 0.037, 0.46, z1 - z0, x, 2.03, (z0 + z1) / 2);
    wallAB(inserts, [x - side * 0.021, z0 + 0.02], [x - side * 0.021, z1 - 0.02], 1.84, 2.22, [-side, 0, 0]);
  }
  mesh(zone, inserts, materials().machine, 'ebonhawk-aft-chase-inserts');
  // The round doorway at the hold's end of the corridor (the engine room's builds its own).
  roundDoor(b, RINGS.aft, FR.aft, 1, [-H, H], ROOF);
  // A hazard plate on the deck at the ladder's foot.
  quad(b.hazard, [[HATCH.x[0], 0.004, HATCH.z[0]], [HATCH.x[1], 0.004, HATCH.z[0]], [HATCH.x[1], 0.004, HATCH.z[1]], [HATCH.x[0], 0.004, HATCH.z[1]]], UP, [[0, 0], [1, 0], [1, 4], [0, 4]]);
  // On the starboard wall aft of the access, the cyan four-circle panel over the wall console: its
  // housing, a ledge of keys, its screen.
  const kz = (a0 + AFT_BACK) / 2;
  circlePanel(zone, 4, { size: 0.28, x: -H + 0.008, y: 1.86, z: kz, ry: P / 2, name: 'ebonhawk-aft-circles' });
  cube(b.console, 0.12, 0.62, 0.62, -H + 0.06, 1.15, kz, ['-u']);
  cube(b.trim, 0.13, 0.03, 0.64, -H + 0.065, 1.475, kz);
  cube(b.gunmetal, 0.18, 0.05, 0.56, -H + 0.09, 0.82, kz);
  ['amber', 'blue', 'red', 'amber', 'blue'].forEach((name, i) => cube(b[name], 0.01, 0.012, 0.05, -H + 0.181, 0.85, kz - 0.18 + i * 0.09));
  const face = sign(zone, 0.5, 0.48, corridorFace, { x: -H + 0.122, y: 1.15, z: kz, ry: P / 2, ppm: 600 });
  face.name = 'ebonhawk-aft-console';
}

// The ladder up the access's starboard wall and through the hatch: two rails, the rungs between,
// stand-offs to the wall, the rails' tops bent over the turret's floor, and the hatch's lid swung
// open against the turret's wall. The part under the corridor's roof goes in `low` (the
// aft-ladder-up control), the rest in `high` (aft-ladder-down).
function ladder(low, high) {
  const mats = materials();
  const [z0, z1] = [TC[1] - 0.22, TC[1] + 0.22];
  const lo = bin();
  const hi = bin();
  for (const z of [z0, z1]) {
    rod(lo, [LADDER_X, 0, z], [LADDER_X, ROOF, z], 0.025, 6);
    rod(hi, [LADDER_X, ROOF, z], [LADDER_X, TF + 0.75, z], 0.025, 6);
    rod(hi, [LADDER_X, TF + 0.75, z], [LADDER_X + 0.25, TF + 0.95, z], 0.022, 6);
    // A round knuckle at the rail's bend and a round end.
    for (const at of [[LADDER_X, TF + 0.75, z], [LADDER_X + 0.25, TF + 0.95, z]]) put(hi, new THREE.SphereGeometry(0.0255, 12, 8), at);
    for (const y of [0.4, 1.6]) rod(lo, [LADDER_X, y, z], [-ACC.half, y, z], 0.015, 4);
    cube(lo, 0.08, 0.04, 0.08, LADDER_X, 0.02, z);
  }
  for (let y = 0.3; y < TF + 0.6; y += 0.3) rod(y < ROOF ? lo : hi, [LADDER_X, y, z0], [LADDER_X, y, z1], 0.016, 12);
  const lid = bin();
  cube(lid, 0.4, 0.6, 0.04, (HATCH.x[0] + HATCH.x[1]) / 2, TF + 0.3, HATCH.z[0] - 0.03);
  cube(lid, 0.44, 0.05, 0.05, (HATCH.x[0] + HATCH.x[1]) / 2, TF + 0.025, HATCH.z[0] - 0.03);
  for (const k of [-1, 1]) cube(lid, 0.05, 0.4, 0.015, (HATCH.x[0] + HATCH.x[1]) / 2 + k * 0.1, TF + 0.32, HATCH.z[0] - 0.005);
  mesh(low, lo, mats.silver, 'ebonhawk-ladder-low');
  mesh(high, hi, mats.silver, 'ebonhawk-ladder-high');
  mesh(high, lid, mats.dark, 'ebonhawk-hatch-lid');
  hitBox(low, 'ebonhawk-ladder-reach', 0.4, 2.3, 0.6, LADDER_X + 0.05, 1.2, TC[1]);
  hitBox(high, 'ebonhawk-hatch-reach', 0.5, 0.5, 0.7, (HATCH.x[0] + HATCH.x[1]) / 2 + 0.1, TF + 0.25, TC[1]);
}

///////////////
// The turret
///////////////

function turret(zone, b) {
  const mats = materials();
  const [x0, z0] = TC;
  // The floor, in cells, the hatch left open.
  for (let i = 0; i < 14; i += 1) for (let j = 0; j < 13; j += 1) {
    const [u0, v0] = [-1.4 + i * 0.2, -1.3 + j * 0.2];
    if (Math.hypot(u0 + 0.1, v0 + 0.1) > POD.r + 0.12) continue;
    if (x0 + u0 + 0.1 > HATCH.x[0] && x0 + u0 + 0.1 < HATCH.x[1] && v0 + 0.1 > -0.3 && v0 + 0.1 < 0.3) continue;
    flat(b.deck, x0 + u0, x0 + u0 + 0.2, z0 + v0, z0 + v0 + 0.2, TF);
  }
  // The round wall up to the canopy, a rib round its foot and its top.
  tube(b.wall, x0, z0, POD.r, TF, POD.base, 48);
  for (const [y, h] of [[TF + 0.07, 0.14], [POD.base - 0.06, 0.12]]) arcBox(b.rib, POD.r - 0.03, 0, TAU, 0.06, y - h / 2, y + h / 2, 48, TC);
  // The canopy, glazed between its frames from where it springs to the ring at its top; the panes
  // show what lies outside. Its frames: curved ribs up from the wall with small red lamps on them,
  // a ring at its foot and one at its top, and a cap over that.
  const top = 1.25;                                 // from level to the top ring, seen from the canopy's middle
  const rows = 7;
  const sides = 24;
  const at = (a, e, r = POD.r - 0.01) => [x0 + r * Math.cos(e) * Math.sin(a), POD.base + r * Math.sin(e), z0 + r * Math.cos(e) * Math.cos(a)];
  const glass = bin();
  for (let k = 0; k < sides; k += 1) for (let j = 0; j < rows; j += 1) {
    const [a, c] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    const [e, f] = [(j / rows) * top, ((j + 1) / rows) * top];
    const mid = at((a + c) / 2, (e + f) / 2);
    quad(glass, [at(a, e), at(c, e), at(c, f), at(a, f)], unit([x0 - mid[0], POD.base - mid[1], z0 - mid[2]]));
  }
  const panes = mesh(zone, glass, mats.pane, 'ebonhawk-turret-canopy');
  panes.userData.outside = 'window';
  const frames = bin();
  const red = bin();
  const ribs = [-0.62, 0.62, P / 2 + 0.22, P - 0.38, P + 0.38, -P / 2 - 0.22];
  const inner = (a, e) => at(a * (1 + 0.18 * Math.cos(6 * e)), e, POD.r - 0.058);
  for (const a of ribs) {
    const points = Array.from({ length: 6 }, (_, k) => new THREE.Vector3(...inner(a, k * top / 5)));
    const curve = new THREE.CatmullRomCurve3(points);
    put(frames, new THREE.TubeGeometry(curve, 16, 0.043, 12), [0, 0, 0]);
    for (const e of [0.15, 0.74]) {
      const [x, y, z] = inner(a, e);
      const toward = unit([x0 - x, 0, z0 - z]);
      const c = [x + toward[0] * 0.052, y - 0.015, z + toward[2] * 0.052];
      boxAt(b.gunmetal, c, a, 0.085, 0.042, 0.026);
      boxAt(red, [c[0] + toward[0] * 0.016, c[1], c[2] + toward[2] * 0.016], a, 0.031, 0.016, 0.012);
    }
  }
  for (const e of [0.02, top]) put(frames, new THREE.TorusGeometry((POD.r - 0.045) * Math.cos(e), e > 1 ? 0.039 : 0.046, 10, e > 1 ? 32 : 48), [x0, POD.base + (POD.r - 0.045) * Math.sin(e), z0], [P / 2, 0, 0]);

  for (const side of [-1, 1]) {
    const points = [[0.63, 0.15], [0.91, 0.12], [1.19, 0.17], [1.48, 0.22]]
      .map(([a, e]) => new THREE.Vector3(...at(side * a, e, POD.r - 0.073)));
    put(frames, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, 0.028, 10), [0, 0, 0]);
  }
  put(frames, new THREE.CircleGeometry((POD.r - 0.02) * Math.cos(top), 32), [x0, POD.base + (POD.r - 0.04) * Math.sin(top), z0], [P / 2, 0, 0]);
  // The gunner's seat, facing forward: pedestal, cushion, back and arms.
  const [sx, sz] = SEAT;
  const seat = bin();
  put(frames, new THREE.CylinderGeometry(0.07, 0.12, 0.42, 24), [sx, TF + 0.21, sz]);
  softCube(seat, 0.46, 0.1, 0.43, sx, TF + 0.45, sz, 0.042, 3);
  softCube(seat, 0.46, 0.58, 0.09, sx, TF + 0.78, sz - 0.23, 0.04, 3);
  for (const s of [-1, 1]) {
    softCube(frames, 0.065, 0.065, 0.36, sx + s * 0.25, TF + 0.65, sz + 0.03, 0.022);
    rod(frames, [sx + s * 0.25, TF + 0.45, sz - 0.1], [sx + s * 0.25, TF + 0.65, sz + 0.04], 0.022, 5);
  }
  hitBox(zone, 'aft-gunner-seat', 0.45, 0.53, 0.25, sx, TF + 0.65, sz - 0.12);
  // The gauges' console before it, the column of amber lamps on its port edge and green tell-tales
  // under the gauges; the grips either side.
  const gz = z0 + 1.045;
  const gy = TF + 0.97;
  softCube(b.console, 0.69, 0.13, 0.24, sx, gy - 0.15, gz + 0.02, 0.026);
  for (const s of [-1, 1]) rod(frames, [sx + s * 0.33, TF + 0.5, gz + 0.1], [sx + s * 0.33, gy - 0.17, gz + 0.06], 0.02, 6);
  for (const side of [-1, 1]) {
    put(frames, new THREE.CylinderGeometry(0.097, 0.108, 0.043, 32), [sx + side * 0.106, gy, gz - 0.032], [P / 2, 0, 0]);
    put(frames, new THREE.TorusGeometry(0.1, 0.007, 8, 32), [sx + side * 0.106, gy, gz - 0.054]);
    for (let k = 0; k < 4; k += 1) cube(b.amber, 0.015, 0.015, 0.027, sx + side * 0.343, gy - 0.09 + k * 0.027, gz - 0.091);
  }
  const gauges = sign(zone, 0.45, 0.209, turretGauges, { x: sx, y: gy, z: gz - 0.057, ry: P, ppm: 700, transparent: true });
  gauges.name = 'ebonhawk-turret-gauges';
  const lit = bin();
  for (let i = 0; i < 3; i += 1) cube(lit, 0.03, 0.015, 0.01, sx - 0.05 + i * 0.05, gy - 0.18, gz - 0.11);
  // The targeting crosshair, hung on the glass ahead in the middle of the view.
  const aimZ = z0 + 0.96;
  const aimY = GUN_EYE[1] + GUN_PITCH * (aimZ - GUN_EYE[2]);
  const cross = sign(zone, 0.145, 0.145, crosshair, { x: sx, y: aimY, z: aimZ, ry: P, ppm: 760, transparent: true });
  cross.name = 'ebonhawk-turret-crosshair';
  // The cannon: its breech at the port side of the canopy's foot and the ribbed barrel forward.
  const barrel = bin();
  const [bx, by] = [x0 + 0.72, POD.base + 0.26];
  softCube(b.gunmetal, 0.24, 0.23, 0.37, bx, by, z0 + 0.08, 0.035);
  rod(barrel, [bx, by, z0 + 0.17], [bx - 0.08, by + 0.03, z0 + 1.46], 0.057, 10);
  for (let k = 0; k < 7; k += 1) {
    const x = bx - k * 0.005;
    const z = z0 + 0.34 + k * 0.087;
    rod(k % 2 ? b.pipe : barrel, [x, by, z], [x - 0.003, by, z + 0.047], 0.098 - k * 0.004, 10);
  }
  rod(barrel, [bx - 0.064, by + 0.025, z0 + 1.23], [bx - 0.085, by + 0.034, z0 + 1.56], 0.076, 12);
  ownMeshes(zone, { canopy: frames, seat, barrel, lit }, 'ebonhawk-turret');
  const lamps = mesh(zone, red, mats.turretRed, 'ebonhawk-turret-lamps');
  const light = lamp(zone, TURRET, TURRET.at);
  return { lamps, light };
}

///////////////
// The after quarters' shells
///////////////

// The floor, the ceiling to `prof` and the outer wall of a quarter, round its middle from r0 to r1
// between bearings a0 and a1, in `steps` slices; and its radial walls over the spans of r given.
function sector(b, { r0, r1, a0, a1 }, prof, {
  radial0 = [[r0, r1]], radial1 = [[r0, r1]], inner = () => r0, extra = [], steps = 14,
} = {}) {
  const rs = prof.map(([r]) => r).filter((r) => r > r0 + 1e-6 && r < r1 - 1e-6);
  const angles = [...new Set([...Array.from({ length: steps + 1 }, (_, k) => a0 + (a1 - a0) * k / steps), ...extra])].sort((a, c) => a - c);
  for (let k = 1; k < angles.length; k += 1) {
    const [a, c] = [angles[k - 1], angles[k]];
    const [ra, rc] = [inner(a), inner(c)];
    quad(b.deck, [pt(a, ra), pt(c, rc), pt(c, r1), pt(a, r1)], UP);
    const aa = [ra, ...rs.map((r) => Math.max(ra, r)), r1];
    const cc = [rc, ...rs.map((r) => Math.max(rc, r)), r1];
    for (let j = 1; j < aa.length; j += 1) {
      if (aa[j] === aa[j - 1] && cc[j] === cc[j - 1]) continue;
      const at = (angle, r) => pt(angle, r, 0, roofAt(prof, r));
      const corners = [at(a, aa[j - 1]), at(c, cc[j - 1]), at(c, cc[j]), at(a, aa[j])];
      if (aa[j] === aa[j - 1]) corners.push(corners.shift());
      quad(b.ceiling, corners, DOWN);
    }
    const mid = (a + c) / 2;
    wallAB(b.wall, ground(pt(a, r1)), ground(pt(c, r1)), 0, roofAt(prof, r1), [-Math.sin(mid), 0, -Math.cos(mid)], [a, c].map((e) => [-Math.sin(e), 0, -Math.cos(e)]));
  }
  for (const span of radial0) radial(b, a0, span, prof, 1);
  for (const span of radial1) radial(b, a1, span, prof, -1);
}

// A radial wall at bearing a over r from ra to rb, its top following the roof, facing the way the
// bearing grows (side 1) or falls (-1).
function radial(b, a, [ra, rb], prof, side) {
  const rs = [ra, ...prof.map(([r]) => r).filter((r) => r > ra + 1e-6 && r < rb - 1e-6), rb];
  const facing = [side * Math.cos(a), 0, -side * Math.sin(a)];
  for (let j = 0; j < rs.length - 1; j += 1) wallAB(b.wall, ground(pt(a, rs[j])), ground(pt(a, rs[j + 1])), 0, [roofAt(prof, rs[j]), roofAt(prof, rs[j + 1])], facing);
}

// The inner curved wall at r between bearings a0 and a1, up to y.
function innerArc(b, r, a0, a1, y, steps) {
  for (let k = 0; k < steps; k += 1) {
    const [a, c] = [a0 + ((a1 - a0) * k) / steps, a0 + ((a1 - a0) * (k + 1)) / steps];
    const mid = (a + c) / 2;
    wallAB(b.wall, ground(pt(a, r)), ground(pt(c, r)), 0, y, [Math.sin(mid), 0, Math.cos(mid)], [a, c].map((e) => [Math.sin(e), 0, Math.cos(e)]));
  }
}

// Ribs under a quarter's ceiling, radial at each of `bearings`, as far out as its roof stays level;
// and a kick strip along its outer wall.
function ceilingRibs(b, { r0, r1, a0, a1 }, prof, bearings) {
  const stations = [r0 + 0.05, r0 + 0.5, r0 + 0.9, 8.0];
  for (const a of bearings) {
    const bar = section(-0.05, -0.05, 0.05, 0, 0.014);
    shell(b.rib, stations.map((r) => bar.map(([t, y]) => pt(a, r, t, roofAt(prof, r) + y))), { loop: true, ends: true });
  }
  arcBox(b.rib, r1 - 0.015, a0, a1, 0.03, 0, 0.12, 14);
}

// A crate standing at `at` (the middle of its foot), turned to bearing b: `w` across, `h` up, `d`
// deep; its faces painted in `faces`, its corners framed in `edges`.
function crate(faces, edges, at, b, w, h, d) {
  const axes = axesAt(b);
  const [ac, , al] = axes;
  const c = [at[0], at[1] + h / 2, at[2]];
  soft(faces, c, axes, [w / 2, h / 2, d / 2], 0.026, 1);
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const k = [ac[0] * s * (w / 2 - 0.012) + al[0] * t * (d / 2 - 0.012), ac[2] * s * (w / 2 - 0.012) + al[2] * t * (d / 2 - 0.012)];
    block(edges, [c[0] + k[0], c[1], c[2] + k[1]], axes, [0.02, h / 2 + 0.003, 0.02], ['-v']);
  }
}

///////////////
// The cargo hold
///////////////

function cargo(zone, b) {
  const [openA, openB] = CARGO_HOLE;
  sector(b, CAR, C_ROOF, {
    radial0: [[cargoRadius(CAR.a0), CAR.r1]],
    radial1: [[cargoRadius(CAR.a1), CAR.r1]],
    inner: cargoRadius,
    extra: [...CARGO_WALL_ANGLES, ...CARGO_HOLE],
  });
  const splits = [...CARGO_HULL, openA, openB].sort((a, c) => a - c);
  for (let i = 1; i < splits.length; i += 1) {
    const [a, c] = [splits[i - 1], splits[i]];
    const mid = (a + c) / 2;
    const [ra, rc] = [cargoRadius(a), cargoRadius(c)];
    const [q, p] = [ground(pt(a, ra)), ground(pt(c, rc))];
    const normal = [Math.sin(mid), 0, Math.cos(mid)];
    if (mid > openA && mid < openB) continue;
    wallAB(b.wall, q, p, 0, [roofAt(C_ROOF, ra), roofAt(C_ROOF, rc)], normal);
    wallAB(b.rib, q, p, 0, PORT_SERVICE.roof, normal.map((v) => -v));
  }
  ringDoor(b, CARGO_RING.at, CARGO_RING.facing, SPAN);
  ceilingRibs(b, CAR, C_ROOF, [117, 126, 138, 149].map((a) => a * D));
  for (const a of [124, 140]) barLamp(b, pt(a * D, 7.0, 0, CAR.roof[0] - 0.09), [Math.sin(a * D), 0, Math.cos(a * D)], 1.0);
  // The racks down the outer wall (37): posts, slatted shelves, a dark slatted back, strip lamps on
  // two posts, and boxes on the shelves.
  const own = { slats: bin(), tan: bin(), blue: bin(), plain: bin(), container: bin(), edge: bin(), machine: bin(), tread: bin(), web: bin() };
  const bays = 5;
  const [ri, ro] = RACKS.r;
  const high = 1.71;
  for (let k = 0; k < bays; k += 1) {
    const a = RACKS.a0 + ((RACKS.a1 - RACKS.a0) * (k + 0.5)) / bays;
    boxAt(b.rib, pt(a, ri - 0.022, 0, 0.42), a, 0.94, 0.13, 0.11);
    boxAt(b.gunmetal, pt(a, ri - 0.084, 0, 0.42), a, 0.88, 0.084, 0.021);
    boxAt(b.strip, pt(a, ri - 0.104, 0, 0.42), a, 0.78, 0.038, 0.013);
    boxAt(b.panel, pt(a, ri - 0.055, 0, 0.19), a, 0.94, 0.26, 0.12);
    boxAt(own.machine, pt(a, ri - 0.118, 0, 0.18), a, 0.81, 0.16, 0.008, ['+w', '+u', '-u', '+v', '-v']);
  }
  for (let k = 0; k <= bays; k += 1) {
    const a = RACKS.a0 + ((RACKS.a1 - RACKS.a0) * k) / bays;
    boxAt(b.gunmetal, pt(a, (ri + ro) / 2, 0, high / 2), a, 0.07, high, ro - ri);
    boxAt(b.panel, pt(a, ri + 0.016, 0, high * 0.53), a, 0.116, high * 0.9, 0.061);
    if (k === 1 || k === 4) boxAt(b.strip, pt(a, ri - 0.020, 0, 1.38), a, 0.025, 0.31, 0.012);
  }
  for (const y of [0.1, 0.57, 1.04, 1.57]) arcBox(b.rib, (ri + ro) / 2, RACKS.a0, RACKS.a1, ro - ri, y - 0.025, y + 0.025, 15);
  arcBox(b.panel, ri + 0.081, RACKS.a0, RACKS.a1, 0.16, 1.62, 1.70, 15);
  for (let k = 0; k < 10; k += 1) {
    const [a, c] = [RACKS.a0 + ((RACKS.a1 - RACKS.a0) * k) / 10, RACKS.a0 + ((RACKS.a1 - RACKS.a0) * (k + 1)) / 10];
    const [p, q] = [pt(a, ro - 0.03), pt(c, ro - 0.03)];
    const mid = (a + c) / 2;
    quad(own.slats, [[p[0], 0.06, p[2]], [q[0], 0.06, q[2]], [q[0], 1.56, q[2]], [p[0], 1.56, p[2]]], [-Math.sin(mid), 0, -Math.cos(mid)], [[0, 0], [1.5, 0], [1.5, 2], [0, 2]]);
  }
  const kinds = ['tan', 'plain', 'blue'];
  for (let k = 0; k < 15; k += 1) {
    if (k % 7 === 0) continue;
    const shelf = [0.125, 0.595, 1.065][(k + Math.floor(k / 3)) % 3];
    const a = RACKS.a0 + ((RACKS.a1 - RACKS.a0) * (k + 0.5)) / 15;
    const size = 0.19 + 0.14 * hash(k + 9);
    crate(own[kinds[(k + Math.floor(k / 4)) % 3]], b.gunmetal, pt(a, ri + 0.25, 0, shelf), a, size + 0.07, size, 0.32);
  }
  // The crates by the forward wall, stacked, with straps over them.
  const [c0, c1] = CRATES.r;
  crate(own.tan, b.rib, pt(CRATES.b, c0 + 0.32, 0.45), CRATES.b, 0.8, 0.75, 0.6);
  crate(own.tan, b.rib, pt(CRATES.b, c0 + 0.3, 0.42, 0.75), CRATES.b + 0.06, 0.66, 0.55, 0.52);
  crate(own.blue, b.rib, pt(CRATES.b, c1 - 0.32, 0.48), CRATES.b, 0.84, 0.65, 0.6);
  crate(own.plain, b.rib, pt(CRATES.b, c1 - 0.3, 0.45, 0.65), CRATES.b - 0.05, 0.5, 0.38, 0.45);
  for (const dr of [0.18, 0.46]) boxAt(own.web, pt(CRATES.b, c0 + dr, 0.45, 0.65), CRATES.b, 0.82, 1.3, 0.03, ['-v']);
  // The stowed containers have dark guards which do not compete with the rack lights.
  for (const { at, half, high: tall } of STORE) {
    softCube(own.container, half[0] * 2, tall, half[1] * 2, at[0], tall / 2, at[1], 0.026);
    for (const s of [-1, 1]) {
      cube(own.edge, half[0] * 2 + 0.02, 0.05, 0.03, at[0], tall - 0.03, at[1] + s * half[1]);
      cube(own.edge, 0.03, 0.05, half[1] * 2, at[0] + s * half[0], tall - 0.03, at[1]);
      cube(own.edge, 0.03, tall - 0.08, 0.03, at[0] + s * half[0], tall / 2 - 0.02, at[1] - half[1]);
    }
    cube(b.rib, half[0] * 2 - 0.1, 0.02, half[1] * 2 - 0.1, at[0], tall + 0.01, at[1], ['-v']);
    for (const s of [-1, 1]) {
      cube(b.gunmetal, 0.09, 0.14, 0.035, at[0] + s * half[0] * 0.62, tall * 0.57, at[1] + half[1]);
      cube(b.panel, 0.11, 0.04, 0.045, at[0] + s * half[0] * 0.62, tall * 0.58, at[1] + half[1] + 0.025);
    }
  }
  const [gx, , gz] = pt(133 * D, 7.16);
  flat(own.tread, gx - 0.85, gx + 0.85, gz - 0.60, gz + 0.60, 0.008);
  ownMeshes(zone, own, 'ebonhawk-cargo');
  lamp(zone, CARGO, CARGO.at);
}

///////////////
// The garage
///////////////

function garage(zone, b) {
  const ring = RINGS.garage;
  const f = FR.garage;
  // The inner wall: the curved wall either side of the doorway, its collar the wall between, and
  // the short steps out from the curve to the collar's ends; the floor and ceiling in the gap
  // between the collar and the curve.
  const ends = [-1, 1].map((s) => f.p(s * CUT.half, 0, COLLAR));
  const bears = ends.map((e) => bearingOf(e[0], e[2]));
  const [aft, fore] = bears[0] < bears[1] ? [0, 1] : [1, 0];
  const entryHalf = ENTRY_WIDTH / 2;
  sector(b, GAR, G_ROOF, {
    radial1: [[GAR.r0, GARAGE_ENTRY_R - entryHalf], [GARAGE_ENTRY_R + entryHalf, GAR.r1]],
  });
  const jambs = [-entryHalf, entryHalf].map((off) => ground(pt(GAR.a1, GARAGE_ENTRY_R + off)));
  wallAB(b.wall, ...jambs, GARAGE_SERVICE.doors[1].span[1], HEADER, [Math.cos(GAR.a1), 0, -Math.sin(GAR.a1)]);
  service(b, GARAGE_OUTER, GARAGE_INNER, GARAGE_SERVICE.roof);
  passagePortal(b, DOORWAYS.find(({ id }) => id === 'd-service-garage'));
  innerArc(b, GAR.r0, GAR.a0, bears[aft], HEADER, 10);
  innerArc(b, GAR.r0, bears[fore], GAR.a1, HEADER, 10);
  for (const [i, s] of [[aft, -1], [fore, 1]]) {
    const a = bears[i];
    wallAB(b.wall, ground(pt(a, GAR.r0)), ground(ends[i]), 0, HEADER, [s * Math.cos(a), 0, -s * Math.sin(a)]);
  }
  const reach = Math.sqrt(GAR.r0 ** 2 - (GARAGE_R + COLLAR) ** 2);
  const arcW = (u) => Math.sqrt(GAR.r0 ** 2 - u * u) - GARAGE_R + 0.01;
  for (let k = 0; k < 6; k += 1) {
    const [u, v] = [-reach + (2 * reach * k) / 6, -reach + (2 * reach * (k + 1)) / 6];
    quad(b.deck, [f.p(u, 0, COLLAR - 0.02), f.p(v, 0, COLLAR - 0.02), f.p(v, 0, arcW(v)), f.p(u, 0, arcW(u))], UP);
    quad(b.ceiling, [f.p(u, HEADER, COLLAR - 0.02), f.p(v, HEADER, COLLAR - 0.02), f.p(v, HEADER, arcW(v)), f.p(u, HEADER, arcW(u))], DOWN);
  }
  quad(b.wall, [f.p(-CUT.half, CUT.high, COLLAR + 0.004), f.p(CUT.half, CUT.high, COLLAR + 0.004), f.p(CUT.half, HEADER + 0.01, COLLAR + 0.004), f.p(-CUT.half, HEADER + 0.01, COLLAR + 0.004)], f.look);
  const open = GZ.map((z) => f.uAtZ(z, -(DEEP + 0.006))).sort((p, q) => p - q);
  roundDoor(b, ring, f, -1, open, ROOF);
  ceilingRibs(b, GAR, G_ROOF, [-142, -130, -118, -106].map((a) => a * D));
  for (const angle of [-142, -124]) {
    const [x, , z] = pt(angle * D, 7.15);
    drum(b.rib, x, z, 0.234, 2.22, GAR.roof[0], 12);
    put(b.strip, new THREE.CircleGeometry(0.183, 28), [x, 2.216, z], [P / 2, 0, 0]);
  }
  for (const a of [-144, -127, -109]) barLamp(b, pt(a * D, 8.08, 0, 2.17), [Math.sin(a * D), 0, Math.cos(a * D)], 0.34, 0.075);

  const bike = new THREE.Group();
  bike.name = 'ebonhawk-swoop';
  bike.position.set(...pt(SWOOP.b, SWOOP.r));
  bike.rotation.y = SWOOP.b + P;
  zone.add(bike);
  swoop(bike);
  const bot = new THREE.Group();
  bot.name = 'ebonhawk-swoop-droid';
  const droidAt = pt(DROID.b, DROID.r);
  bot.position.set(droidAt[0], 0, droidAt[2]);
  bot.rotation.y = Math.atan2(ring.at[0] - droidAt[0], ring.at[2] - droidAt[2]);
  zone.add(bot);
  droid(bot);
  const own = { web: bin(), plain: bin(), tan: bin(), machine: bin(), parts: bin(), tread: bin(), cowl: bin() };
  workshop(zone, b, own);
  for (const a of [-137, -126, -115]) {
    const bearing = a * D;
    const [x, , z] = pt(bearing, 7.52);
    const axes = axesAt(bearing);
    block(own.tread, [x, 0.003, z], axes, [0.51, 0.005, 0.74], ['-v', '+u', '-u', '+w', '-w']);
  }
  // The tall shelves on the aft wall: posts, four shelves, boxes and spares on them.
  const [r0, r1] = RACK.r;
  for (const r of [r0, r1]) for (const t of [0.04, RACK.deep - 0.04]) {
    const [x, , z] = pt(RACK.b, r, t);
    cube(b.rib, 0.05, 2.1, 0.05, x, 1.05, z);
  }
  for (const y of [0.3, 0.8, 1.3, 1.8]) boxAt(b.gunmetal, pt(RACK.b, (r0 + r1) / 2, RACK.deep / 2, y), RACK.b, RACK.deep, 0.03, r1 - r0);
  for (let k = 0; k < 9; k += 1) {
    if (hash(k + 5) < 0.2) continue;
    const shelf = [0.315, 0.815, 1.315, 1.815][k % 4];
    const r = r0 + 0.22 + ((r1 - r0 - 0.44) * (k + 0.5)) / 9;
    crate(own[k % 3 === 0 ? 'tan' : 'plain'], b.rib, pt(RACK.b, r, RACK.deep / 2, shelf), RACK.b, 0.32, 0.22 + 0.12 * hash(k + 3), 0.3);
  }
  ownMeshes(zone, own, 'ebonhawk-garage');
  return { lights: GARAGE.map((spec) => lamp(zone, spec, spec.at)) };
}

function workshop(zone, b, own) {
  const a = -133 * D;
  const at = (t, y, r = 8.78) => pt(a, r, t, y);
  const axes = axesAt(a);
  const tilt = 0.37;
  const rise = [axes[2][0] * Math.sin(tilt), Math.cos(tilt), axes[2][2] * Math.sin(tilt)];
  const front = [-axes[2][0] * Math.cos(tilt), Math.sin(tilt), -axes[2][2] * Math.cos(tilt)];
  block(b.panel, at(0, 0.39, 8.73), axes, [0.88, 0.39, 0.25], ['-v']);
  block(b.gunmetal, at(0, 0.79, 8.69), axes, [0.94, 0.035, 0.29]);
  for (const t of [-0.59, 0, 0.59]) {
    boxAt(b.rib, at(t, 0.38, 8.461), a, 0.52, 0.47, 0.04);
    boxAt(own.machine, at(t, 0.38, 8.436), a, 0.46, 0.39, 0.016, ['+w', '+v', '-v', '+u', '-u']);
    boxAt(b.pipe, at(t, 0.45, 8.413), a, 0.16, 0.034, 0.032);
  }
  const ctr = at(0, 0.92, 8.62);
  block(b.rib, ctr, [axes[0], rise, front], [0.8, 0.15, 0.12]);
  const face = sign(zone, 1.46, 0.24, workshopFace, {
    x: ctr[0] + front[0] * 0.122, y: ctr[1] + front[1] * 0.122, z: ctr[2] + front[2] * 0.122,
    ry: a + P, rx: -tilt, ppm: 490,
  });
  face.rotation.order = 'YXZ';
  face.name = 'ebonhawk-garage-workbench-console';
  for (const t of [-0.88, 0.88]) {
    boxAt(b.rib, at(t, 1.02, 8.83), a, 0.1, 0.36, 0.1);
    for (const y of [0.94, 1.01, 1.08]) boxAt(b.amber, at(t, y, 8.775), a, 0.045, 0.024, 0.012);
  }
  for (const angle of [-145, -120, -108]) {
    const b0 = angle * D;
    boxAt(b.rib, pt(b0, 8.85, 0, 0.27), b0, 0.83, 0.16, 0.21);
    for (let k = 0; k < 6; k += 1) boxAt(b.strip, pt(b0, 8.733, (k - 2.5) * 0.105, 0.27), b0, 0.056, 0.061, 0.014);
  }
  for (const angle of [-144, -119]) {
    const bearing = angle * D;
    const net = (t, y) => pt(bearing, 8.76, t, y - 0.06 * (1 - (t / 0.54) ** 2));
    for (const t of [-0.54, 0.54]) {
      boxAt(b.gunmetal, pt(bearing, 8.77, t, 0.96), bearing, 0.052, 1.66, 0.12);
    }
    for (let row = 0; row <= 5; row += 1) {
      const y = 0.57 + row * 0.162;
      for (let col = 0; col < 6; col += 1) {
        const t = -0.54 + col * 0.18;
        rod(own.web, net(t, y), net(t + 0.18, y), 0.013, 4);
      }
    }
    for (let col = 0; col <= 6; col += 1) {
      const t = -0.54 + col * 0.18;
      rod(own.web, net(t, 0.57), net(t, 1.38), 0.012, 4);
    }
  }
  // The parts rack: its picture lies back between the case's own sides, shelves and dividers.
  const rack = -107 * D;
  boxAt(own.parts, pt(rack, 8.77, 0, 1.12), rack, 0.93, 0.52, 0.14, ['+u', '-u', '+v', '-v', '+w']);
  for (let k = 0; k <= 12; k += 1) {
    const wide = k % 12 ? 0.009 : 0.022;
    boxAt(own.cowl, pt(rack, 8.75, (k / 12 - 0.5) * 0.93, 1.12), rack, wide, 0.53, 0.19);
  }
  for (let k = 0; k <= 4; k += 1) boxAt(own.cowl, pt(rack, 8.748, 0, 1.12 + (k / 4 - 0.5) * 0.52), rack, 0.95, k % 4 ? 0.012 : 0.022, 0.194);
}

// The swoop's forward fairing is split down the nose, opening into the intake chase.
function swoop(part) {
  const own = { swoop: bin(), swoopGrey: bin(), cowl: bin(), silver: bin(), dark: bin(), seat: bin(), lens: bin() };
  const keel = [[-0.25, -1.35], [0.25, -1.35], [0.32, 0.43], [0.06, 1.72], [-0.06, 1.72], [-0.32, 0.43]];
  loft(own.dark, [level(keel, 0.054), level(keel, 0.164)]);
  for (const s of [-1, 1]) {
    const mirror = (points) => points.map(([x, z]) => [s * x, z]);
    const fairing = mirror([[0.08, -1.26], [0.34, -1.15], [0.36, 0.22], [0.24, 0.78], [0.048, 1.75], [0.015, 1.71], [0.13, 0.58], [0.15, -0.10]]);
    loft(own.swoop, [
      level(fairing, 0.13),
      fairing.map(([x, z]) => [x, 0.25 + 0.12 * Math.min(1, (1.75 - z) / 1.55), z]),
      fairing.map(([x, z]) => [x * 0.87 + s * 0.024, 0.27 + 0.15 * Math.min(1, (1.75 - z) / 1.55), z]),
    ]);
    const shield = mirror([[0.29, 0.13], [0.42, 0.16], [0.29, 0.62], [0.097, 1.54], [0.093, 1.37], [0.233, 0.6]]);
    loft(own.swoopGrey, [
      shield.map(([x, z]) => [x, 0.215 + (1.58 - z) * 0.055, z]),
      shield.map(([x, z]) => [x, 0.25 + (1.58 - z) * 0.055, z]),
    ]);
    const cheek = mirror([[0.16, -1.40], [0.40, -1.46], [0.56, -1.23], [0.55, -0.65], [0.38, -0.27], [0.34, 0.31], [0.22, 0.42], [0.17, -0.32]]);
    loft(own.swoop, [level(cheek, 0.18), level(cheek, 0.31), level(cheek.map(([x, z]) => [x * 0.87, z]), 0.43)]);
    const flank = mirror([[0.38, -1.33], [0.53, -1.18], [0.53, -0.69], [0.35, -0.42], [0.36, -0.68], [0.42, -1.16]]);
    loft(own.swoopGrey, [level(flank, 0.22), level(flank, 0.29)]);

    const x = s * 0.385;
    rod(own.dark, [x, 0.29, -1.71], [x, 0.29, -0.46], 0.195, 28);
    for (const [za, zb, radius] of [[-1.67, -1.33, 0.209], [-0.83, -0.53, 0.207]]) {
      sleeve(own.swoop, x, 0.29, za, zb, 0.19, radius);
    }
    for (let k = 0; k < 6; k += 1) {
      const z = -1.31 + k * 0.081;
      sleeve(own.cowl, x, 0.29, z, z + 0.047, 0.19, 0.205);
    }
    for (const z of [-1.7, -0.49]) put(own.silver, new THREE.TorusGeometry(0.169, 0.026, 10, 28), [x, 0.29, z]);
    put(own.dark, new THREE.CircleGeometry(0.157, 28), [x, 0.29, -1.701], [0, P, 0]);
    put(own.dark, new THREE.CircleGeometry(0.158, 28), [x, 0.29, -0.486]);
    for (const y of [0.20, 0.255, 0.31, 0.365]) cube(own.silver, 0.24, 0.016, 0.028, x, y, -0.477);
    rod(own.silver, [s * 0.12, 0.35, -0.08], [s * 0.22, 0.54, -0.04], 0.019, 7);
    rod(own.dark, [s * 0.22, 0.54, -0.04], [s * 0.32, 0.545, -0.11], 0.027, 7);
    for (const z of [-1.13, 0.51]) cube(own.swoopGrey, 0.10, 0.08, 0.17, s * 0.21, 0.04, z, ['-v']);
  }
  for (let k = 0; k < 5; k += 1) {
    const z = 0.35 + k * 0.129;
    cube(own.cowl, 0.23 - k * 0.023, 0.025, 0.067, 0, 0.23 - k * 0.005, z);
  }
  const saddle = clipped(0, -0.64, 0.19, 0.36, 0.073);
  loft(own.seat, [level(saddle, 0.29), level(saddle, 0.415), level(clipped(0, -0.64, 0.155, 0.33, 0.06), 0.455)]);
  const back = clipped(0, -0.97, 0.17, 0.105, 0.05);
  loft(own.seat, [level(back, 0.4), level(back, 0.536), level(clipped(0, -0.985, 0.13, 0.074, 0.04), 0.57)]);
  for (const z of [-0.77, -0.62, -0.47]) cube(own.dark, 0.291, 0.006, 0.01, 0, 0.456, z);
  cube(own.dark, 0.17, 0.09, 0.13, 0, 0.375, 0.103);
  for (let k = 0; k < 3; k += 1) cube(own.lens, 0.024, 0.005, 0.02, (k - 1) * 0.039, 0.422, 0.105);
  ownMeshes(part, own, 'ebonhawk-swoop');
}

// The swoop's droid (36), parked: a squat round body in orange on three short legs, a domed head
// with its one blue eye.
function droid(part) {
  const own = { droid: bin(), dark: bin(), lens: bin() };
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * TAU + P / 3;
    rod(own.dark, [Math.sin(a) * 0.14, 0.3, Math.cos(a) * 0.14], [Math.sin(a) * 0.24, 0.03, Math.cos(a) * 0.24], 0.035, 6);
    cube(own.dark, 0.1, 0.03, 0.12, Math.sin(a) * 0.25, 0.015, Math.cos(a) * 0.25);
  }
  put(own.droid, new THREE.LatheGeometry([[0, 0.28], [0.14, 0.28], [0.158, 0.285], [0.17, 0.3], [0.176, 0.33], [0.2, 0.58], [0.2, 0.62]].map(([r, y]) => new THREE.Vector2(r, y)), 32), [0, 0, 0]);
  put(own.dark, new THREE.CylinderGeometry(0.205, 0.205, 0.04, 32, 1, true), [0, 0.5, 0]);
  put(own.droid, new THREE.SphereGeometry(0.19, 32, 12, 0, TAU, 0, P / 2), [0, 0.62, 0]);
  put(own.dark, new THREE.CylinderGeometry(0.05, 0.06, 0.06, 24), [0, 0.82, 0]);
  rod(own.dark, [0.08, 0.8, -0.05], [0.1, 0.98, -0.06], 0.008, 4);
  put(own.dark, new THREE.CylinderGeometry(0.055, 0.06, 0.04, 28), [0, 0.7, 0.16], [P / 2, 0, 0]);
  put(own.lens, new THREE.CircleGeometry(0.04, 28), [0, 0.7, 0.181]);
  for (const s of [-1, 1]) cube(own.dark, 0.04, 0.16, 0.06, s * 0.21, 0.42, 0.02);
  ownMeshes(part, own, 'ebonhawk-droid');
}

///////////////
// The engine room
///////////////

// How far the housings bulge in from each side wall at each height.
const BULGE = [[0, 0.5], [0.15, 0.69], [0.5, 0.88], [1.2, 0.91], [1.75, 0.72], [2.2, 0.44], [ENG.roof, 0.15]];
// Between those heights the bulge runs on in one smooth curve, within ENG.housings.
const BULGE_SLOPES = (() => {
  const runs = BULGE.slice(1).map(([y, f], i) => ({ long: y - BULGE[i][0], lean: (f - BULGE[i][1]) / (y - BULGE[i][0]) }));
  return BULGE.map((_, i) => {
    const [m, n] = [runs[i - 1] ?? runs[i], runs[i] ?? runs[i - 1]];
    return (0.8 * (m.lean * n.long + n.lean * m.long)) / (m.long + n.long);
  });
})();
const bulgeAt = (y) => {
  const i = Math.max(0, BULGE.findLastIndex(([foot], k) => foot <= y && k < BULGE.length - 1));
  const [[ya, fa], [yb, fb]] = [BULGE[i], BULGE[i + 1]];
  const [h, p] = [yb - ya, clamp((y - ya) / (yb - ya))];
  const s = smooth(p);
  return fa + (fb - fa) * s + h * p * (1 - p) * (BULGE_SLOPES[i] * (1 - p) - BULGE_SLOPES[i + 1] * p);
};
const BULGE_ROWS = BULGE.flatMap(([y], i) => (i ? [0.25, 0.5, 0.75, 1].map((p) => BULGE[i - 1][0] + (y - BULGE[i - 1][0]) * p) : [y]));

function engine(zone, b) {
  const [, x1] = ENG.x;
  const [z0, z1] = ENG.z;
  const roof = ENG.roof;
  const fore = z1 - 0.005;
  // The shell: deck, ceiling, aft wall, the fore wall round its doorway's collar, and the doorway.
  flat(b.deck, -x1, x1, z0, fore, 0);
  flat(b.ceiling, -x1, x1, z0, fore, roof, DOWN);
  wallAB(b.wall, [-x1, z0], [x1, z0], 0, roof, [0, 0, 1]);
  for (const s of [-1, 1]) wallAB(b.wall, [s * CUT.half, fore], [s * x1, fore], 0, roof, [0, 0, -1]);
  wallAB(b.wall, [-CUT.half, fore], [CUT.half, fore], CUT.high, roof, [0, 0, -1]);
  roundDoor(b, RINGS.engine, FR.engine, -1, [-H, H], ROOF);
  const own = { housing: bin(), hoop: bin(), machine: bin(), lamp: bin(), drive: bin(), lit: bin(), tread: bin() };
  const [za, zb] = [fore - 0.03, z0 + 0.03];
  const ribs = [0.13, 0.18, 0.57, 1.05, 1.37, 1.46, 1.93, 2.25, 2.62, 2.72, 3.12];
  for (const s of [-1, 1]) {
    const skin = (y, z, lip = 0) => [s * (x1 - bulgeAt(y) - lip), y, z];
    const inward = [-s, 0, 0];
    shell(own.housing, BULGE_ROWS.map((y) => [skin(y, za), skin(y, zb)]), { toward: inward });
    // The machinery's covers between the ribs: each a moulded plate bent to the housing.
    for (const [start, finish] of [[0.2, 0.53], [1.52, 1.91], [2.76, 3.1]]) for (let i = 2; i < BULGE.length - 1; i += 1) {
      const [deep, turn] = [0.06, 0.014];
      const rise = (from, to, between) => [[from, 0], [from, deep - turn], [from + turn, deep], ...between.map((v) => [v, deep]), [to - turn, deep], [to, deep - turn], [to, 0]];
      const [low, high] = [BULGE[i - 1][0] + 0.018, BULGE[i][0] - 0.018];
      const across = rise(start + 0.022, finish - 0.022, []);
      const up = rise(low, high, [1 / 3, 2 / 3].map((p) => low + (high - low) * p));
      shell(own.machine, up.map(([y, a]) => across.map(([dist, c]) => skin(y, za - dist, Math.min(a, c)))), {
        toward: inward,
        uvs: up.map(([y]) => across.map(([dist]) => [(dist - start - 0.022) / (finish - start - 0.044), (y - low) / (high - low)])),
      });
    }
    for (const [k, dist] of ribs.entries()) {
      const broad = k % 3 === 1;
      const [wide, ease] = broad ? [0.062, 0.018] : [0.027, 0.011];
      const line = [[-wide, 0], [-wide, 0.064 - ease], ...(broad ? [[-wide + ease * 0.3, 0.064 - ease * 0.3]] : []), [-wide + ease, 0.064], [wide - ease, 0.064], ...(broad ? [[wide - ease * 0.3, 0.064 - ease * 0.3]] : []), [wide, 0.064 - ease], [wide, 0]];
      shell(broad ? own.hoop : b.gunmetal, BULGE_ROWS.map((y) => line.map(([z, lip]) => skin(y, za - dist + z, lip))), { toward: inward });
    }
    for (const y of [0.36, 2.14]) rod(b.pipe, skin(y, za - 0.08, 0.048), skin(y, zb + 0.08, 0.048), 0.027, 6);
    for (const [i, y] of [0.65, 1.24, 1.83].entries()) {
      const z = za - 1.41 - i * 0.16;
      const face = Math.atan2(-s * 0.73, 0.68);
      boxAt(b.rib, skin(y, z, 0.032), face, 0.29, 0.206, 0.13);
      const [x, , q] = skin(y, z, 0.092);
      const near = [x, y, q + 0.034];
      boxAt(b.pipe, near, face, 0.244, 0.161, 0.047);
      const front = axesAt(face)[2];
      const lens = [near[0] + 0.026 * front[0], y, near[2] + 0.026 * front[2]];
      boxAt(own.lamp, lens, face, 0.174, 0.104, 0.017);
    }
  }
  for (const [x, z, dx, dz] of [[0, -8.35, 0.68, 0.49], [-0.84, -9.13, 0.43, 0.35], [0.84, -9.13, 0.43, 0.35], [0, -9.53, 0.49, 0.22]]) {
    flat(own.tread, x - dx, x + dx, z - dz, z + dz, 0.009);
  }
  for (const z of [-8.22, -9.7, -10.67]) cube(b.rib, x1 * 2, 0.059, 0.12, 0, roof - 0.028, z, ['+v']);
  for (const x of [-0.34, 0.34]) for (const y of [1.81, 2.09]) {
    cube(b.rib, 0.57, 0.24, 0.11, x, y, z0 + 0.04, ['-w']);
    cube(b.gunmetal, 0.46, 0.138, 0.036, x, y + 0.014, z0 + 0.094);
    cube(b.strip, 0.39, 0.077, 0.017, x, y + 0.014, z0 + 0.115);
  }

  // The stepped cap overhangs the band at the back. From the front the band slopes toward the
  // aisle so the light can be seen above the rails as well as at standing height.
  const [dx, dzc] = ENG.drive.at;
  const [hx, hz] = ENG.drive.half;
  const foot = clipped(dx, dzc - 0.02, 0.57, 0.50, 0.11);
  loft(own.drive, [
    level(foot, 0.02),
    level(foot, 0.37),
    level(clipped(dx, dzc - 0.10, 0.45, 0.37, 0.08), 0.67),
  ]);
  const cap = dzc - 0.14;
  loft(own.drive, [
    level(clipped(dx, cap, 0.56, 0.42, 0.088), 0.83),
    level(clipped(dx, cap - 0.025, 0.61, 0.43, 0.095), 0.95),
    level(clipped(dx, cap - 0.025, 0.568, 0.395, 0.08), 1.075),
  ]);
  flat(own.machine, dx - 0.39, dx + 0.39, cap - 0.33, cap + 0.22, 1.077);
  for (const s of [-1, 1]) {
    const x = dx + s * 0.276;
    loft(own.drive, [
      level(clipped(x, dzc + 0.68, 0.145, 0.37, 0.031), 0.017),
      clipped(x, dzc + 0.68, 0.145, 0.37, 0.031).map(([u, z]) => [u, 0.335 - (z - dzc - 0.31) * 0.34, z]),
      clipped(x, dzc + 0.67, 0.126, 0.35, 0.027).map(([u, z]) => [u, 0.355 - (z - dzc - 0.31) * 0.34, z]),
    ]);
    for (const z of [dzc + 0.44, dzc + 0.79]) cube(b.gunmetal, 0.268, 0.035, 0.045, x, 0.339 - (z - dzc - 0.31) * 0.34, z);
    cube(b.rib, 0.25, 0.36, 0.13, dx + s * 0.47, 0.47, dzc + 0.31);
  }
  for (let row = 0; row < 2; row += 1) for (let col = 0; col < 2; col += 1) {
    cube(own.lit, 0.024, 0.023, 0.012, dx - 0.502 + col * 0.062, 0.48 + row * 0.061, dzc + 0.38);
  }
  const screen = sign(zone, 0.183, 0.265, driveScreen, { x: dx + 0.47, y: 0.48, z: dzc + 0.378, ppm: 660 });
  screen.name = 'ebonhawk-hyperdrive-screen';

  const part = new THREE.Group();
  part.name = 'aft-hyperdrive';
  zone.add(part);
  const glowing = bin();
  const bandBottom = clipped(dx, cap, 0.57, 0.465, 0.10);
  const bandTop = clipped(dx, cap, 0.546, 0.419, 0.093);
  const between = (a, c, t, y) => [a[0] + (c[0] - a[0]) * t, y, a[1] + (c[1] - a[1]) * t];
  for (let k = 0; k < bandBottom.length; k += 1) {
    const n = (k + 1) % bandBottom.length;
    const [a, c] = [bandBottom[k], bandBottom[n]];
    const [u, v] = [bandTop[k], bandTop[n]];
    const segments = Math.max(2, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.041));
    const normal = unit([c[1] - a[1], 0.2, a[0] - c[0]]);
    for (let j = 0; j < segments; j += 1) {
      const [lo, hi] = [(j + 0.09) / segments, (j + 0.91) / segments];
      quad(glowing, [between(a, c, lo, 0.685), between(a, c, hi, 0.685), between(u, v, hi, 0.835), between(u, v, lo, 0.835)], normal);
    }
  }
  loft(own.housing, [level(clipped(dx, cap, 0.558, 0.45, 0.08), 0.682), level(clipped(dx, cap, 0.53, 0.405, 0.08), 0.834)], false);
  ownMeshes(zone, own, 'ebonhawk-engine');
  const band = mesh(part, glowing, basic('#FFFFFF', { fog: false }), 'ebonhawk-hyperdrive-band');
  band.material.toneMapped = false;
  hitBox(part, 'ebonhawk-hyperdrive-reach', hx * 2, 1.1, hz * 2, dx, 0.55, dzc);
  const halo = glow(zone, '#DDF2FF', 0.72, dx, 0.78, cap + 0.45, 0.15);
  lamp(zone, ENGINE, ENGINE.at);
  const light = lamp(zone, DRIVE, DRIVE.at);
  return { band, halo, light, power: DRIVE.power, want: false, spool: 0, last: null };
}

///////////////
// Building
///////////////

// A control's group moved to `at`, its children kept where they are: where the owner is seen to
// stand beside it is measured from the group.
function anchor(group, at) {
  group.position.set(...at);
  for (const child of group.children) child.position.sub(group.position);
}

export function build({ zones }) {
  const bins = Object.fromEntries(['aft', 'turret', 'cargo', 'garage', 'engine'].map((zone) => [zone, heaps()]));
  corridor(zones.aft, bins.aft);
  const low = new THREE.Group();
  low.name = 'aft-ladder-up';
  zones.aft.add(low);
  const high = new THREE.Group();
  high.name = 'aft-ladder-down';
  zones.turret.add(high);
  ladder(low, high);
  anchor(low, [LADDER_X, 1.2, TC[1]]);
  anchor(high, [(HATCH.x[0] + HATCH.x[1]) / 2, TF + 0.3, TC[1]]);
  lamp(zones.aft, CORRIDOR, CORRIDOR.at);
  lamp(zones.aft, ACCESS, ACCESS.at);
  const gun = turret(zones.turret, bins.turret);
  cargo(zones.cargo, bins.cargo);
  garage(zones.garage, bins.garage);
  const drive = engine(zones.engine, bins.engine);
  for (const [zone, { ceiling, ...heap }] of Object.entries(bins)) {
    meshes(zones[zone], heap, `ebonhawk-${zone}`);
    mesh(zones[zone], ceiling, materials().ceiling, `ebonhawk-${zone}-ceiling`);
  }
  return { turret: gun, drive };
}

///////////////
// Controls, and every frame aboard
///////////////

export const controls = [
  { id: 'aft-ladder-up', label: 'Ladder: climb to the gun turret', part: 'aft-ladder-up', kind: 'ladder', act: 'go', to: { at: LADDER.head, from: VIA_UP, facing: P, seconds: 2.4, how: 'climb' } },
  { id: 'aft-gunner', label: "Gunner's seat", part: 'aft-gunner-seat', act: 'sit', seat: {
    eye: GUN_EYE, look: [0, GUN_EYE[1] + 4 * GUN_PITCH, GUN_EYE[2] + 4], stand: LADDER.head,
  } },
  { id: 'aft-ladder-down', label: 'Hatch: climb down to the aft corridor', part: 'aft-ladder-down', kind: 'ladder', act: 'go', to: { at: LADDER.foot, from: VIA_DOWN, facing: P / 2, seconds: 2.4, how: 'climb' } },
  {
    id: 'engine-hyperdrive',
    part: 'aft-hyperdrive',
    kind: 'switch',
    label: 'Hyperdrive: spool it up, or down',
    seconds: 0.6,
    move: (p, own, state) => {
      if (own?.drive) own.drive.want = !!state?.on;
    },
    tip: (own) => (own?.drive.want ? 'Hyperdrive: spool it down' : 'Hyperdrive: spool it up'),
  },
];

const DIM = new THREE.Color('#FCFDFF');           // cool white at rest
const BRIGHT = new THREE.Color('#FFFFFF');
const FLARE = new THREE.Color('#FFFFFF');
const RED_ON = new THREE.Color(LAMPS.red);
const RED_OFF = new THREE.Color('#4A1612');

// Every frame: the hyperdrive spools toward what its control asks, its band and lamp brightening
// with it and with the flight and flaring in the jump; the turret's red lamps blink while a
// session waits on the owner.
export function idle(t, own, drive = {}) {
  if (!own?.drive) return;
  const d = own.drive;
  const dt = d.last === null ? 0 : Math.min(0.1, Math.max(0, t - d.last));
  d.last = t;
  d.spool = clamp(d.spool + (d.want ? 1 : -1) * (dt / SPOOL));
  const flight = clamp(drive.flight ?? 0);
  const flare = drive.phase === 'jump' ? 0.75 + 0.25 * Math.sin(t * 18) : 0;
  const level = Math.max(flight, smooth(d.spool));
  const beat = 0.85 + 0.15 * Math.sin(t * (1.2 + 5 * level));
  d.band.material.color.copy(DIM).lerp(BRIGHT, level * beat).lerp(FLARE, flare);
  d.light.intensity = d.power * (0.4 + 0.9 * level + 0.8 * flare);
  d.halo.material.opacity = 0.1 + 0.18 * level + 0.24 * flare;
  own.turret.lamps.material.color.copy(!drive.cloister || blink(t, drive.cloister) ? RED_ON : RED_OFF);
}
