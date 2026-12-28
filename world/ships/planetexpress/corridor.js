// The main hall and the service spaces aft of the hatch room (16, 19, 30, 31, 34, 49).
// The hold builds the two hatch-room leaves and their frames. The bridge and lounge build their
// own doors. This piece builds the linings, service fittings and the engine room's sliding leaf.
import { THREE, std, basic, glow, sign, canvasTex } from '../../../storyboard/rig.js';
import { roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { FACE, hash, lit, batch, cel, rivets, behind } from './kit.js';
import { OWN, LAYOUT, REFIT, DOOR_BLOCKS, toRoom, toShip, within, onSkin } from './plan.js';
import { flash, SECONDS } from './darkmatter.js';

const TAU = Math.PI * 2;

///////////////
// Measurements
///////////////

const H = LAYOUT.hall;
const WALL = H.x1 - 0.012;
const TOP = 2.45;
const EAVE = 2.13;
const CHAMFER = 0.42;
const BEND = { x: -1.04, y: 0.78, r: 1.67 };
const FOOT = BEND.x - BEND.r;
const PORTS = H.ports.map(([, , z]) => z).sort((a, b) => a - b);
const RIBS = [H.z0 + 0.19, ...PORTS.slice(1).map((z, k) => (z + PORTS[k]) / 2), H.z1 - 0.15];
// The portholes' mount on the curve, set so their glass, 0.033 in along the curve's normal, has its
// middle at the hull's own porthole height (LAYOUT.hall.ports; shape.js PORTS).
const PORT_Y = (H.ports[0][1] - (0.033 * BEND.y) / BEND.r) / (1 - 0.033 / BEND.r);
// Its rim's section, [r, out of the wall], from the outside over to the glass.
const PORT_RIM = [[0.354, 0.034], [0.351, 0.043], [0.340, 0.048], [0.277, 0.048], [0.266, 0.043], [0.263, 0.034]];
const GAPS = [[LAYOUT.lounge.door[2], 1.2], [LAYOUT.galley.door[2], 1.0]]
  .map(([z, wide]) => [z - wide / 2 - 0.055, z + wide / 2 + 0.055]);
const BANK = { z0: 3.18, divide: 3.79, z1: 4.64, front: WALL - 0.105 };

const S = LAYOUT.passage;
const SIDE = S.half - 0.012;
const FRONT = S.z1 - 0.06;
const BACK = S.z0 + 0.08;
const KNEE = 2.18;
// The vault's crown is one curve through its five setting-out points, between the two flanks.
const CROWN = new THREE.SplineCurve([[-0.76, 2.41], [-0.40, 2.53], [0, 2.57], [0.40, 2.53], [0.76, 2.41]].map(([x, y]) => new THREE.Vector2(x, y)));
const VAULT = [[-SIDE, KNEE], ...CROWN.getPoints(16).map((p) => p.toArray()), [SIDE, KNEE]];
const SIDE_DOOR = { z: LAYOUT.quarters.door[2], half: 0.46, high: 2.16 };

const E = LAYOUT.engine;
const AFT_FACE = E.z1 - 0.08;
const WORK_WALL = E.z0 + 0.10;
const DOOR = { half: 0.55, high: 2.17, cut: 0.16, travel: 1.22, z: E.door[2] };
const OPEN = 0.45;
const INSET = 0.12;
const CAP = 2.5;
const ROUND = 32;
const RINGS = [AFT_FACE, -5.9, -6.5, -7.1, WORK_WALL];
const [drumX, , drumZ] = REFIT.engine.housing;
const DRUM = { x: drumX, z: drumZ, r: REFIT.engine.radius, low: 0.13, high: 1.91, top: 2.18, reach: 2.36 };
const PILOT = { y: 0.50, r: 0.12 };
const LADDER = { x: -0.57, z: WORK_WALL + 0.17, high: 1.96, width: 0.40, hatch: 0.30 };
const PILLAR = { at: [-1.59, -6.93], r: 0.26 };
const ENGINE_LAMP = { at: [0.80, 1.48, -6.40], color: '#FFB06C', power: 0.68, reach: 2.8 };

///////////////
// The areas
///////////////

const [HALL, PASSAGE, ENGINE] = OWN.corridor.areas;
export const AREAS = [
  {
    ...HALL,
    shapes: [
      ...HALL.shapes,
      // The centre opening carries the hall floor to the bridge vestibule's sill.
      { kind: 'rect', at: [-0.07, H.z1 - 0.17], half: [0.57, 0.15], y: 0, sill: 0 },
    ],
  },
  PASSAGE,
  {
    ...ENGINE,
    blocks: [
      DOOR_BLOCKS.engine,
      { at: [DRUM.x, DRUM.z], r: DRUM.r + 0.18 },
      { at: [LADDER.x, LADDER.z], half: [0.33, 0.26] },
      PILLAR,
    ],
    anchors: { ...ENGINE.anchors, pilot: { at: [0.15, 0, -5.74], facing: -0.75 } },
  },
];
export const DOORWAYS = OWN.corridor.doorways;

///////////////
// Shapes
///////////////

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const NONE = new THREE.Matrix4();

// Quads gathered with their uv, each turned to face a point given for it; a geometry when done.
function sheet() {
  const pos = [];
  const uv = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const n = new THREE.Vector3();
  const o = new THREE.Vector3();
  // Corners p (four [x, y, z], in order round it) and their uv q, facing the point `toward`.
  function quad(p, q, toward) {
    o.set(...p[0]);
    a.set(...p[1]).sub(o);
    b.set(...p[2]).sub(o);
    n.crossVectors(a, b);
    const ahead = n.dot(a.set(...toward).sub(o)) >= 0;
    for (const k of ahead ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
      pos.push(...p[k]);
      uv.push(...q[k]);
    }
  }
  function done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }
  return { quad, done };
}

// A surface swept along z from z0 to z1 through `points` ([x, y] each), facing the point `toward`
// ([x, y]) of its section; its uv in tiles of tile[0] along z and tile[1] round the section, or,
// with `each`, one tile round each step of it.
function sweep(points, z0, z1, toward, tile = [1, 1], each = false) {
  const s = sheet();
  let round = 0;
  for (let i = 0; i + 1 < points.length; i += 1) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    const step = Math.hypot(bx - ax, by - ay);
    const [v0, v1] = each ? [0, 1] : [round / tile[1], (round + step) / tile[1]];
    const [u0, u1] = [z0 / tile[0], z1 / tile[0]];
    s.quad([[ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1]], [[u0, v0], [u0, v1], [u1, v1], [u1, v0]], [toward[0], toward[1], (z0 + z1) / 2]);
    round += step;
  }
  return smoothed(s.done(), 0.6);
}

// The uv of a flat geometry laid on the deck: tiles of `tile` metres across x and z.
function tiled(g, tile) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) g.attributes.uv.setXY(i, p.getX(i) / tile, p.getZ(i) / tile);
  return g;
}

// A rib: a bar `wide` along z and `deep` out of the surface, from a to b round a section, standing
// proud toward the point `toward`.
function rib(kit, a, b, wide, deep, material, toward) {
  const from = V(...a);
  const along = V(...b).sub(from);
  const long = along.length();
  along.normalize();
  const across = V(0, 0, 1);
  const out = new THREE.Vector3().crossVectors(along, across).normalize();
  const mid = from.addScaledVector(along, long / 2);
  if (out.dot(V(...toward).sub(mid)) < 0) out.negate();
  const placed = new THREE.Matrix4().makeBasis(across, out, across.clone().cross(out));
  placed.setPosition(mid.addScaledVector(out, deep / 2 - 0.01));
  kit.put(new THREE.BoxGeometry(wide, deep, long), material, placed);
}

// A rib as one moulding: a bar `wide` along z and `deep` out of the surface, its two long edges rounded,
// bent smoothly round the section `points` ([x, y] each) at z and standing proud toward the point
// `toward` ([x, y]) of it.
function hoop(kit, points, z, wide, deep, material, toward) {
  const high = deep - 0.01;
  const ease = Math.min(0.016, deep * 0.42);
  const turn = [0, 1, 2, 3].map((k) => (k * Math.PI) / 6);
  const profile = [
    [-wide / 2, -0.01],
    ...turn.map((a) => [-wide / 2 + ease * (1 - Math.cos(a)), high - ease * (1 - Math.sin(a))]),
    ...[...turn].reverse().map((a) => [wide / 2 - ease * (1 - Math.cos(a)), high - ease * (1 - Math.sin(a))]),
    [wide / 2, -0.01],
  ];
  const lengths = points.slice(1).map(([x, y], i) => {
    const long = Math.hypot(x - points[i][0], y - points[i][1]);
    return { long, n: [-(y - points[i][1]) / long, (x - points[i][0]) / long] };
  });
  const facing = lengths.reduce((sum, { long, n }, i) => sum + long * Math.sign(n[0] * (toward[0] - points[i][0]) + n[1] * (toward[1] - points[i][1])), 0) < 0 ? -1 : 1;
  // Each point's way out of the surface, mitred between the lengths that meet there.
  const outs = points.map((_, i) => {
    const a = (lengths[i - 1] ?? lengths[i]).n;
    const b = (lengths[i] ?? lengths[i - 1]).n;
    const k = facing / Math.max(0.6, 1 + a[0] * b[0] + a[1] * b[1]);
    return [(a[0] + b[0]) * k, (a[1] + b[1]) * k];
  });
  const at = (i, [w, d]) => [points[i][0] + outs[i][0] * d, points[i][1] + outs[i][1] * d, z + w];
  const none = [[0, 0], [0, 0], [0, 0], [0, 0]];
  const s = sheet();
  for (let i = 0; i + 1 < points.length; i += 1) {
    for (let j = 0; j + 1 < profile.length; j += 1) {
      const [p, q] = [profile[j], profile[j + 1]];
      const corner = at(i, p);
      const [w, d] = [p[1] - q[1], q[0] - p[0]];
      s.quad([corner, at(i, q), at(i + 1, q), at(i + 1, p)], none, [corner[0] + outs[i][0] * d, corner[1] + outs[i][1] * d, corner[2] + w]);
    }
  }
  // The two ends, closed.
  const last = points.length - 1;
  for (const [i, next] of [[0, 1], [last, last - 1]]) {
    const beyond = [2 * points[i][0] - points[next][0], 2 * points[i][1] - points[next][1], z];
    for (let j = 0; j < 4; j += 1) s.quad([profile[j], profile[j + 1], profile[8 - j], profile[9 - j]].map((p) => at(i, p)), none, beyond);
  }
  kit.put(smoothed(s.done(), 0.6), material, NONE);
}

// The corners of an open line of [x, y] points rounded off, `r` back from each; its two ends stay.
function filleted(points, r) {
  return points.flatMap(([x, y], i) => {
    if (i === 0 || i === points.length - 1) return [[x, y]];
    const [from, to] = [points[i - 1], points[i + 1]].map(([u, v]) => {
      const long = Math.hypot(u - x, v - y);
      const k = Math.min(r, long * 0.45) / long;
      return [x + (u - x) * k, y + (v - y) * k];
    });
    return [0, 0.25, 0.5, 0.75, 1].map((t) => [0, 1].map((c) => (1 - t) * (1 - t) * from[c] + 2 * t * (1 - t) * [x, y][c] + t * t * to[c]));
  });
}

// A flat outline `deep` thick from z = 0, its edges rounded over inside its size.
function moulded(shape, deep, ease = Math.min(0.012, deep * 0.4)) {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: deep - 2 * ease, bevelEnabled: true, bevelThickness: ease, bevelSize: ease, bevelOffset: -ease, bevelSegments: 2, curveSegments: 2 });
  return smoothed(geometry.translate(0, 0, ease), 0.9);
}

// A panel w by h and d thick, centred on the origin and facing +z: its corners rounded to `r` and the edges
// round its face rolled over by `ease`; its back, against a wall, stays square.
function padded(w, h, d, r, ease) {
  const [x, y] = [w / 2 - r, h / 2 - r];
  const outline = (inset) => [[x, y], [-x, y], [-x, -y], [x, -y]].flatMap(([cx, cy], k) => [0, 1, 2, 3].map((i) => {
    const a = (Math.PI / 2) * (k + i / 3);
    return [cx + (r - inset) * Math.cos(a), cy + (r - inset) * Math.sin(a)];
  }));
  const rings = [[0, -d / 2], ...[0, 1, 2].map((k) => (k * Math.PI) / 4).map((a) => [ease * (1 - Math.cos(a)), d / 2 - ease * (1 - Math.sin(a))])]
    .map(([inset, z]) => outline(inset).map((p) => [...p, z]));
  const none = [[0, 0], [0, 0], [0, 0], [0, 0]];
  const s = sheet();
  const count = rings[0].length;
  for (let j = 0; j + 1 < rings.length; j += 1) {
    for (let i = 0; i < count; i += 1) {
      const n = (i + 1) % count;
      const p = rings[j][i];
      const q = rings[j + 1][n];
      s.quad([p, rings[j][n], q, rings[j + 1][i]], none, [p[0] + q[0], p[1] + q[1], 2 * d]);
    }
  }
  const front = rings.at(-1);
  for (let i = 1; i < count / 2; i += 1) s.quad([front[i - 1], front[i], front[count - 1 - i], front[count - i]], none, [0, 0, 2 * d]);
  return smoothed(s.done(), 0.9);
}

// A turned part: its profile, [r, y] from the outside up and in over the top, about the y axis.
function turned(profile, sides, from = 0, round = TAU) {
  return smoothed(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides, from, round), 0.6);
}

// A pipe from a to b, r round, `sides` faces round.
function pipe(kit, a, b, r, material, sides = 8) {
  const from = V(...a);
  const along = V(...b).sub(from);
  const long = along.length();
  const placed = new THREE.Matrix4().compose(from.addScaledVector(along, 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), along.normalize()), V(1, 1, 1));
  kit.put(new THREE.CylinderGeometry(r, r, long, sides, 1, true), material, placed);
}

// A pipe through `points`, bent smoothly round each corner.
function run(kit, points, r, material, sides = 14) {
  const spots = points.map((p) => V(...p));
  let from = spots[0];
  for (let i = 1; i < spots.length - 1; i += 1) {
    const [before, corner, after] = [spots[i - 1], spots[i], spots[i + 1]];
    const back = (to) => corner.clone().lerp(to, Math.min(3 * r, 0.45 * corner.distanceTo(to)) / corner.distanceTo(to));
    const [a, b] = [back(before), back(after)];
    pipe(kit, from.toArray(), a.toArray(), r, material, sides);
    kit.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, corner, b), 6, r, sides), material);
    from = b;
  }
  pipe(kit, from.toArray(), spots.at(-1).toArray(), r, material, sides);
}

// A hose or a wire along a smooth curve through `points`.
function hose(kit, points, r, material, steps = 16, sides = 10) {
  kit.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), steps, r, sides), material);
}

// A flat wall's face from an outline of [x, y] points in its own plane, at z, facing +z or, with
// `back`, -z; its uv in metres.
function face(outline, z, material, back = false) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(back ? -x : x, y)));
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
  mesh.position.z = z;
  if (back) mesh.rotation.y = Math.PI;
  return mesh;
}

// The matrix that stands a thing at `at` facing out along [nx, ny] in the plane of a section (x
// across, y up), its up as near the room's up as that allows.
function facing(at, nx, ny) {
  const out = V(nx, ny, 0).normalize();
  const up = V(0, 0, 1).cross(out).normalize();
  if (up.y < 0) up.negate();
  const side = up.clone().cross(out);
  return new THREE.Matrix4().makeBasis(side, up, out).setPosition(V(...at));
}
const ahead = (placed, dz) => placed.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, dz));

///////////////
// Materials
///////////////

// A surface printed from a canvas, lit by the room, never darker than `floor` of itself.
function printed(w, h, draw, { floor = 0.2, side = THREE.FrontSide } = {}) {
  const map = canvasTex(w, h, draw);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  const material = cel('#FFFFFF', { floor: 0, side });
  material.map = map;
  material.emissive.setRGB(floor, floor, floor);
  material.emissiveMap = map;
  return material;
}

// Riveted plates of `color` (kit.rivets), one plate to a tile; `repeat` for a surface whose uv is
// in metres.
function plates(color, floor = 0.2, repeat = 1) {
  const material = cel('#FFFFFF', { floor: 0 });
  material.map = rivets(color, 28);
  if (repeat !== 1) {
    material.map = material.map.clone();
    material.map.repeat.set(repeat, repeat);
    material.map.needsUpdate = true;
  }
  material.emissive.setRGB(floor, floor, floor);
  material.emissiveMap = material.map;
  return material;
}

// A panel drawn with a border: `edge` round `fill`, `line` pixels thick.
function framed(pen, x, y, w, h, fill, edge, line) {
  pen.fillStyle = edge;
  pen.fillRect(x, y, w, h);
  pen.fillStyle = fill;
  pen.fillRect(x + line, y + line, w - 2 * line, h - 2 * line);
}

///////////////
// Drawings
///////////////

// The hall's deck: big maroon tiles with dark seams (16, 30), one to the tile.
function maroonTile(pen, w, h) {
  pen.fillStyle = '#553039';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255,219,201,0.1)';
  pen.fillRect(2, 2, w - 4, 1.5);
  pen.fillRect(2, 2, 1.5, h - 4);
  pen.strokeStyle = '#41292F';
  pen.lineWidth = 1.8;
  pen.strokeRect(1, 1, w - 2, h - 2);
}

// The hall's ceiling: dull olive boards with seams.
function boards(pen, w, h) {
  pen.fillStyle = '#5E5D46';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#45442F';
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, h / 2 - 1, w, 2);
  pen.fillStyle = 'rgba(255,255,255,0.06)';
  pen.fillRect(6, 6, w - 12, h / 2 - 10);
}

// The console bank's column (31), from its head: two round vents, a dark panel for three blue
// screens over a grille of squares, and two round dials at its foot.
function columnFace(pen, w, h) {
  pen.fillStyle = '#9AA595';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#4A5448';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  for (const x of [0.3, 0.7]) {
    pen.fillStyle = '#5E665A';
    pen.beginPath();
    pen.arc(w * x, h * 0.06, w * 0.15, 0, TAU);
    pen.fill();
    pen.fillStyle = '#C3CBBE';
    for (let k = -2; k <= 2; k += 1) pen.fillRect(w * (x - 0.11), h * 0.06 + k * w * 0.05, w * 0.22, 2);
  }
  framed(pen, w * 0.1, h * 0.14, w * 0.8, h * 0.62, '#354751', '#272C30', 4);
  for (const [i, color] of ['#52717E', '#465F70', '#506B7A'].entries()) {
    const y = h * (0.17 + i * 0.105);
    framed(pen, w * 0.15, y, w * 0.70, h * 0.092, color, '#25373F', 3);
    pen.fillStyle = i === 0 ? '#B0CAA9' : '#77999D';
    pen.fillRect(w * 0.21, y + h * 0.032, w * (0.19 + 0.08 * i), 2);
    pen.fillRect(w * 0.62, y + h * 0.053, w * 0.16, 2);
  }
  pen.strokeStyle = '#1A1E22';
  pen.lineWidth = 2;
  for (let k = 0; k <= 6; k += 1) {
    pen.beginPath();
    pen.moveTo(w * (0.18 + k * 0.107), h * 0.5);
    pen.lineTo(w * (0.18 + k * 0.107), h * 0.7);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(w * 0.18, h * (0.5 + k * 0.033));
    pen.lineTo(w * 0.82, h * (0.5 + k * 0.033));
    pen.stroke();
  }
  for (const x of [0.3, 0.7]) {
    pen.fillStyle = '#4A5248';
    pen.beginPath();
    pen.arc(w * x, h * 0.85, w * 0.15, 0, TAU);
    pen.fill();
  }
}

// The olive cabinet's half-round gauge (31): a cream dial with a red sector and a black needle.
function halfGauge(pen, w, h) {
  pen.fillStyle = '#3C4224';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#E6E2C2';
  pen.beginPath();
  pen.arc(w / 2, h * 0.9, w * 0.42, Math.PI, TAU);
  pen.fill();
  pen.strokeStyle = '#C23A2C';
  pen.lineWidth = w * 0.06;
  pen.beginPath();
  pen.arc(w / 2, h * 0.9, w * 0.34, Math.PI * 1.7, Math.PI * 1.95);
  pen.stroke();
  pen.strokeStyle = '#1A1A1A';
  pen.lineWidth = w * 0.025;
  pen.beginPath();
  pen.moveTo(w / 2, h * 0.9);
  pen.lineTo(w * 0.32, h * 0.32);
  pen.stroke();
}

// One bay of the passage's walls (19): a pale grey-green frame round a tall teal panel and a short
// one under it, a thin blue lamp strip at the head; KNEE tall.
function passageBay(pen, w, h) {
  const y = (m) => h * (1 - m / KNEE);
  pen.fillStyle = '#859083';
  pen.fillRect(0, 0, w, h);
  framed(pen, w * 0.08, y(2.12), w * 0.84, y(2.02) - y(2.12), '#78A6A7', '#5D6E66', 3);
  framed(pen, w * 0.08, y(1.94), w * 0.84, y(0.72) - y(1.94), '#437477', '#6E8279', 5);
  pen.fillStyle = 'rgba(255,255,255,0.1)';
  pen.fillRect(w * 0.08 + 5, y(1.94) + 5, w * 0.84 - 10, (y(0.72) - y(1.94)) * 0.08);
  framed(pen, w * 0.08, y(0.62), w * 0.84, y(0.1) - y(0.62), '#437477', '#6E8279', 5);
  pen.fillStyle = '#7E8C80';
  pen.fillRect(0, y(0.06), w, h - y(0.06));
}

// The passage's deck: green-grey tiles.
function passageTile(pen, w, h) {
  pen.fillStyle = '#456D62';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#34544C';
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, w - 3, h - 3);
}

// A lit panel of the vault (19): pale green, brightest at its middle.
function vaultPanel(pen, w, h) {
  const r = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
  r.addColorStop(0, '#B7F2D0');
  r.addColorStop(1, '#83CBA4');
  pen.fillStyle = r;
  pen.fillRect(0, 0, w, h);
}

// The small purple console (19): a green screen over a strip for its lamps and a dark grille.
function purpleConsole(pen, w, h) {
  framed(pen, 0, 0, w, h, '#635367', '#2C1E40', 4);
  framed(pen, w * 0.15, h * 0.1, w * 0.7, h * 0.3, '#6AB58A', '#1A2A22', 3);
  pen.fillStyle = '#0E3A22';
  for (let k = 0; k < 3; k += 1) pen.fillRect(w * 0.22, h * (0.16 + k * 0.07), w * (0.5 - k * 0.1), 3);
  pen.fillStyle = '#3A2A52';
  pen.fillRect(w * 0.12, h * 0.52, w * 0.76, h * 0.14);
  pen.fillStyle = '#2A1E3A';
  pen.fillRect(w * 0.15, h * 0.72, w * 0.7, h * 0.18);
  pen.fillStyle = '#8C78A8';
  for (let k = 0; k < 4; k += 1) pen.fillRect(w * 0.18, h * (0.75 + k * 0.04), w * 0.64, 2);
}

// The engine room's deck: grey flagstones (34).
function engineTile(pen, w, h) {
  pen.fillStyle = '#756C60';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3E3830';
  pen.lineWidth = 1.8;
  pen.strokeRect(1, 1, w - 2, h - 2);
  pen.beginPath();
  pen.moveTo(w / 2, 0);
  pen.lineTo(w / 2, h);
  pen.stroke();
}

// The hazard band on the housing (34): black and yellow diagonals over and under a red stripe.
function hazardBand(pen, w, h) {
  pen.fillStyle = '#C4A052';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#282621';
  const band = h * 0.3;
  for (const [y0, y1] of [[0, band], [h - band, h]]) {
    for (let x = -band; x < w + band; x += band * 1.6) {
      pen.beginPath();
      pen.moveTo(x, y1);
      pen.lineTo(x + band * 0.8, y1);
      pen.lineTo(x + band * 0.8 + (y1 - y0), y0);
      pen.lineTo(x + (y1 - y0), y0);
      pen.fill();
    }
  }
  pen.fillStyle = '#9A3E35';
  pen.fillRect(0, band, w, h - 2 * band);
  pen.fillStyle = '#141414';
  pen.fillRect(0, band - 2, w, 4);
  pen.fillRect(0, h - band - 2, w, 4);
  pen.strokeStyle = '#141414';
  pen.lineWidth = 6;
  pen.strokeRect(3, 3, w - 6, h - 6);
}

// The pilot light's curved sign (35): a grey band arched over the window, PILOT LIGHT along it in
// pale green. The canvas spans `span` metres across and `tall` up, its foot `low` over the window's
// middle; the band runs from r0 to r1 round that middle, `sweep` either side of upright.
const ARCH = { span: 0.5, tall: 0.2, low: 0.1, r0: 0.175, r1: 0.285, sweep: 0.92 };
function pilotSign(pen, w, h) {
  const ppm = w / ARCH.span;
  const cx = w / 2;
  const cy = h + ARCH.low * ppm;
  const from = -Math.PI / 2 - ARCH.sweep;
  const to = -Math.PI / 2 + ARCH.sweep;
  pen.clearRect(0, 0, w, h);
  pen.beginPath();
  pen.arc(cx, cy, ARCH.r1 * ppm, from, to);
  pen.arc(cx, cy, ARCH.r0 * ppm, to, from, true);
  pen.closePath();
  pen.fillStyle = '#5D6264';
  pen.fill();
  pen.strokeStyle = '#1C1E1E';
  pen.lineWidth = ppm * 0.008;
  pen.stroke();
  const word = 'PILOT LIGHT';
  const ring = ((ARCH.r0 + ARCH.r1) / 2) * ppm;
  pen.font = `800 ${Math.round((ARCH.r1 - ARCH.r0) * ppm * 0.6)}px ${FACE}`;
  pen.fillStyle = '#BFE39A';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const step = (ARCH.sweep * 1.6) / (word.length - 1);
  [...word].forEach((letter, k) => {
    const a = -Math.PI / 2 + (k - (word.length - 1) / 2) * step;
    pen.save();
    pen.translate(cx + Math.cos(a) * ring, cy + Math.sin(a) * ring);
    pen.rotate(a + Math.PI / 2);
    pen.fillText(letter, 0, 0);
    pen.restore();
  });
}

// Inside the pilot light's window (35): a dark chamber, blue at its middle, the burner guard's
// spokes across it.
function chamber(pen, w, h) {
  const r = pen.createRadialGradient(w / 2, h * 0.55, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, '#2C6E8A');
  r.addColorStop(0.6, '#163444');
  r.addColorStop(1, '#0A141A');
  pen.fillStyle = r;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(150,190,210,0.35)';
  pen.lineWidth = w * 0.015;
  for (const a of [0.35, 0.75, 2.4, 2.8]) {
    pen.beginPath();
    pen.moveTo(w / 2 + Math.cos(a) * w * 0.12, h / 2 + Math.sin(a) * h * 0.12);
    pen.lineTo(w / 2 + Math.cos(a) * w * 0.48, h / 2 + Math.sin(a) * h * 0.48);
    pen.stroke();
  }
}

// The flame: a blue tongue with a white heart, on black so that it only adds its light.
function flameShape(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  const tongue = (scale, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.moveTo(w / 2, h * (1 - 0.95 * scale));
    pen.bezierCurveTo(w * (0.5 + 0.16 * scale), h * (1 - 0.6 * scale), w * (0.5 + 0.36 * scale), h * 0.86, w / 2, h * 0.97);
    pen.bezierCurveTo(w * (0.5 - 0.36 * scale), h * 0.86, w * (0.5 - 0.14 * scale), h * (1 - 0.6 * scale), w / 2, h * (1 - 0.95 * scale));
    pen.fill();
  };
  tongue(1, '#1F6BFF');
  tongue(0.72, '#4FB8FF');
  tongue(0.4, '#E8FBFF');
}

// The switch panel on the engine room's wall (34): two small meters, a red lamp, rows of buttons
// and two red switches at its foot.
function switchPanel(pen, w, h) {
  framed(pen, 0, 0, w, h, '#6E5A46', '#2C221A', 5);
  for (const x of [0.12, 0.56]) {
    framed(pen, w * x, h * 0.06, w * 0.32, h * 0.13, '#AAA586', '#39372D', 3);
    pen.fillStyle = '#4F5040';
    for (let i = 0; i < 5; i += 1) pen.fillRect(w * (x + 0.052 + 0.049 * i), h * 0.086, 2, h * 0.022);
    pen.fillStyle = '#934B3A';
    pen.fillRect(w * (x + 0.156), h * 0.093, 2, h * 0.053);
  }
  pen.fillStyle = '#C2654D';
  pen.beginPath();
  pen.arc(w * 0.75, h * 0.3, w * 0.07, 0, TAU);
  pen.fill();
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      const color = ['#A89B75', '#997467', '#7E9270'][(row + column) % 3];
      framed(pen, w * (0.12 + column * 0.16), h * (0.26 + row * 0.08), w * 0.1, h * 0.05, color, '#3C3028', 2);
    }
  }
  for (const x of [0.25, 0.6]) {
    framed(pen, w * x, h * 0.6, w * 0.18, h * 0.30, '#9A5045', '#3A2C27', 3);
    pen.fillStyle = '#CC8166';
    pen.fillRect(w * (x + 0.04), h * 0.66, w * 0.10, h * 0.046);
  }
}

///////////////
// The hall
///////////////

// The starboard wall's section, from the deck up its curve to the ceiling.
function curve() {
  const points = [[FOOT, 0]];
  for (let k = 0; k <= 20; k += 1) {
    const a = Math.PI - (Math.PI / 2) * (k / 20);
    points.push([BEND.x + BEND.r * Math.cos(a), BEND.y + BEND.r * Math.sin(a)]);
  }
  return points;
}

// The curve's point at height y, and its normal into the hall.
function onCurve(y) {
  const dy = y - BEND.y;
  const dx = Math.sqrt(BEND.r * BEND.r - dy * dy);
  return { at: [BEND.x - dx, y], n: [dx / BEND.r, -dy / BEND.r] };
}

function hall(zone) {
  const kit = batch();
  const m = {
    deck: printed(128, 128, maroonTile, { floor: 0.24 }),
    hull: plates('#7E9086', 0.24),
    ceiling: printed(128, 128, boards, { floor: 0.3 }),
    rib: cel('#395B58', { floor: 0.38 }),
    edge: cel('#283F3F', { floor: 0.45 }),
    trim: cel('#65614C', { floor: 0.39 }),
    panel: cel('#84795C', { floor: 0.38 }),
    panelShade: cel('#625B49', { floor: 0.38 }),
    glass: paintedLens(),
    pipe: steel('#515B62'),
    rail: steel('#738780'),
    rim: steel('#B2BFB0'),
    flange: steel('#637872'),
    cabinet: cel('#747A50', { floor: 0.38 }),
    column: cel('#717E77', { floor: 0.38 }),
    recess: cel('#29383B', { floor: 0.34 }),
    inset: cel('#552D3A', { floor: 0.42 }),
    hose: steel('#63605B'),
  };
  const mid = [-0.9, 1.2];
  const bend = curve();
  const roof = [[BEND.x, TOP], [CHAMFER, TOP], [WALL, EAVE]];
  const ports = new THREE.Group();
  ports.name = 'pe-hall-ports';
  zone.add(ports);

  kit.put(tiled(sweep([[FOOT, 0], [H.x1, 0]], H.z0, H.z1, [0, 1]), 1.20), m.deck, NONE);
  kit.put(sweep(bend, H.z0, H.z1, mid, [1.45, 0.8]), m.hull, NONE);
  kit.put(sweep(roof, H.z0, H.z1, mid, [1.42, 0.58]), m.ceiling, NONE);
  const over = [...bend, ...roof.slice(1)];
  for (const z of RIBS) {
    hoop(kit, over, z, 0.24, 0.035, m.rib, mid);
    for (const y of [0.76, 1.28, 2.08]) {
      const edge = onCurve(y).at[0] + 0.04;
      kit.add(new THREE.SphereGeometry(0.016, 10, 6), m.edge, edge, y, z + 0.065);
    }
  }
  for (const z of PORTS) {
    const { at: [x, y], n } = onCurve(PORT_Y);
    const mounted = facing([x, y, z], ...n);
    const seat = ahead(mounted, 0.018);
    kit.put(new THREE.CylinderGeometry(0.352, 0.374, 0.048, 44, 1, true).rotateX(Math.PI / 2), m.flange, seat);
    kit.put(turned(PORT_RIM, 36).rotateX(Math.PI / 2), m.rim, mounted);
    kit.put(new THREE.CylinderGeometry(0.263, 0.287, 0.04, 44, 1, true).rotateX(-Math.PI / 2), m.edge, ahead(mounted, 0.027));
    const pane = new THREE.Mesh(new THREE.CircleGeometry(0.271, 44), m.glass);
    pane.applyMatrix4(ahead(mounted, 0.033));
    pane.userData.outside = 'window';
    ports.add(pane);
  }

  for (const y of [0.27, 0.43]) {
    const x = FOOT + 0.11;
    run(kit, [[FOOT, y, H.z0 + 0.24], [x, y, H.z0 + 0.32], [x, y, H.z1 - 0.31], [FOOT, y, H.z1 - 0.24]], 0.035, m.rail);
    for (const z of RIBS.slice(1, -1)) kit.add(new THREE.BoxGeometry(0.14, 0.075, 0.055), m.flange, FOOT + 0.06, y, z);
  }

  // The flat service side has a low sloping plinth, tan lockers and the recessed electrical bay.
  const segments = [
    [H.z0, GAPS[0][0], true],
    [GAPS[0][1], BANK.z0, true],
    [BANK.z1, GAPS[1][0], false],
    [GAPS[1][1], H.z1, false],
  ];
  for (const [z0, z1, red] of segments) {
    kit.put(sweep([[WALL - 0.08, 0], [WALL, 0.43], [WALL, EAVE]], z0, z1, mid), m.trim, NONE);
    const bays = Math.ceil((z1 - z0) / 0.76);
    for (let i = 0; i < bays; i += 1) {
      const wide = (z1 - z0) / bays;
      const z = z0 + (i + 0.5) * wide;
      if (wide < 0.25) continue;
      sideBay(kit, m, z, wide, red);
    }
  }
  // Over each door a flange strip from the eave up to 2.23, and the band over the eave runs on
  // above it rather than behind it, so the two never share the wall's face.
  let from = H.z0;
  for (const [z0, z1] of GAPS) {
    kit.put(sweep([[WALL, 2.23], [WALL, EAVE]], z0, z1, mid), m.flange, NONE);
    kit.put(sweep([[WALL, EAVE], [WALL, TOP]], from, z0, mid), m.trim, NONE);
    kit.put(sweep([[WALL, 2.23], [WALL, TOP]], z0, z1, mid), m.trim, NONE);
    from = z1;
  }
  kit.put(sweep([[WALL, EAVE], [WALL, TOP]], from, H.z1, mid), m.trim, NONE);

  for (const z of [1.46, 2.86, 4.33, 5.78]) {
    edgeLamp(kit, m.edge, -1.08, z, 0.80);
    edgeLamp(kit, m.edge, 0.28, z, 0.88);
  }
  bank(zone, kit, m);
  for (const z of [2.0, 5.2]) addLight(zone, '#EAEFCB', 0.9, 4.8, [-0.66, TOP - 0.18, z]);
  kit.done(zone);
}

function steel(color) {
  const material = std(color, { rough: 0.64, metal: 0.22, flat: false });
  material.emissive.copy(material.color).multiplyScalar(0.26);
  return material;
}

function paintedLens() {
  return printed(128, 128, (pen, w, h) => {
    const shade = pen.createLinearGradient(0, h, w, 0);
    shade.addColorStop(0, '#101F27');
    shade.addColorStop(0.6, '#26434D');
    shade.addColorStop(1, '#637A84');
    pen.fillStyle = shade;
    pen.fillRect(0, 0, w, h);
  }, { floor: 0.38 });
}

function addLight(zone, color, intensity, distance, at) {
  const light = new THREE.PointLight(color, intensity, distance, 1.4);
  light.position.set(...at);
  zone.add(light);
  return light;
}

function edgeLamp(kit, trim, x, z, long) {
  kit.add(roundedBox(0.15, 0.055, long + 0.08, 0.02), trim, x, TOP - 0.029, z);
  kit.add(roundedBox(0.105, 0.017, long, 0.008), lit('#E3E7A3'), x, TOP - 0.061, z);
  for (const dz of [-long / 2, long / 2]) kit.add(roundedBox(0.17, 0.07, 0.045, 0.018), trim, x, TOP - 0.033, z + dz);
}

function sideBay(kit, m, z, wide, red) {
  kit.add(new THREE.BoxGeometry(0.032, 1.43, wide - 0.045), m.panelShade, WALL - 0.01, 1.17, z);
  kit.add(padded(wide - 0.10, 1.35, 0.042, 0.04, 0.012), red ? m.inset : m.panel, WALL - 0.013, 1.17, z, -Math.PI / 2);
  const divisions = red ? [0.85, 1.17, 1.49] : [];
  // the division rails stop just short of the inset's ends and back, so none of their faces lies on one of its
  for (const y of divisions) kit.add(new THREE.BoxGeometry(0.05, 0.024, wide - 0.104), m.edge, WALL - 0.0215, y, z);
  kit.add(padded(wide - 0.07, 0.31, 0.052, 0.04, 0.016), red ? m.flange : m.panel, WALL - 0.11, 2.25, z, -Math.PI / 2, -0.83);
  kit.add(padded(wide - 0.1, 0.29, 0.036, 0.035, 0.012), m.flange, WALL - 0.057, 0.22, z, -Math.PI / 2, -0.18);
  kit.add(padded(wide - 0.18, 0.22, 0.038, 0.025, 0.008), m.recess, WALL - 0.07, 0.22, z, -Math.PI / 2, -0.18);
  for (const y of [0.16, 0.22, 0.28]) kit.add(new THREE.BoxGeometry(0.025, 0.016, wide - 0.19), m.rail, WALL - 0.098 + (y - 0.22) * 0.18, y, z);
  if (!red) {
    pipe(kit, [WALL - 0.084, 0.52, z - wide / 2 + 0.062], [WALL - 0.084, 0.52, z + wide / 2 - 0.062], 0.022, m.rail);
    for (const dz of [-wide / 2 + 0.075, wide / 2 - 0.075]) kit.add(new THREE.BoxGeometry(0.095, 0.038, 0.045), m.flange, WALL - 0.05, 0.52, z + dz);
  }
}

function bank(zone, kit, m) {
  const { z0, divide, z1, front } = BANK;
  const cabinet = (z0 + divide) / 2;
  const column = (divide + z1) / 2;
  const wide = z1 - divide;
  kit.add(new THREE.BoxGeometry(0.12, EAVE, z1 - z0), m.column, WALL + 0.025, EAVE / 2, (z0 + z1) / 2);
  kit.add(padded(divide - z0 - 0.035, 0.72, 0.11, 0.05, 0.022), m.cabinet, WALL - 0.045, 1.72, cabinet, -Math.PI / 2);
  for (const y of [1.37, 2.08]) kit.add(roundedBox(0.125, 0.064, divide - z0 - 0.025, 0.022, 3), m.trim, WALL - 0.051, y, cabinet);
  sign(zone, 0.34, 0.21, halfGauge, { x: front + 0.001, y: 1.58, z: cabinet, ry: -Math.PI / 2, ppm: 390 });
  for (const z of [z0 + 0.17, divide - 0.17]) {
    hose(kit, [[front + 0.03, 1.35, z], [front - 0.014, 1.14, z], [front + 0.015, 0.99, z], [WALL - 0.024, 0.96, z]], 0.038, m.hose, 16, 12);
    for (const y of [1.24, 1.17, 1.10]) kit.add(new THREE.TorusGeometry(0.039, 0.005, 6, 16).rotateX(Math.PI / 2), m.recess, front - 0.008, y, z);
  }
  run(kit, [[WALL, 0.67, z0 + 0.02], [front + 0.027, 0.67, z0 + 0.13], [front + 0.027, 0.67, divide]], 0.035, m.pipe);
  run(kit, [[WALL, 2.23, z0 - 0.12], [WALL - 0.12, 2.23, z0], [WALL - 0.12, 2.23, z1 - 0.17], [WALL, 2.23, z1 - 0.07]], 0.037, m.pipe);
  for (const z of [z0 + 0.16, divide, z1 - 0.27]) kit.add(new THREE.CylinderGeometry(0.049, 0.049, 0.048, 20).rotateX(Math.PI / 2), m.flange, WALL - 0.12, 2.23, z);

  kit.add(padded(wide - 0.14, 1.68, 0.09, 0.04, 0.016), m.recess, front + 0.03, 1.22, column, -Math.PI / 2);
  sign(zone, wide - 0.20, 1.62, columnFace, { x: front - 0.017, y: 1.22, z: column, ry: -Math.PI / 2, ppm: 390 });
  for (const dz of [-0.13, 0.13]) {
    kit.add(new THREE.CylinderGeometry(0.074, 0.083, 0.028, 32).rotateZ(Math.PI / 2), m.flange, front - 0.027, 0.60, column + dz);
    kit.add(new THREE.CircleGeometry(0.06, 32).rotateY(-Math.PI / 2), m.recess, front - 0.043, 0.60, column + dz);
    kit.add(new THREE.BoxGeometry(0.008, 0.048, 0.012), m.rim, front - 0.048, 0.612, column + dz, 0, 0.4);
  }

  // The open cable tray is in the toe of the service wall. Its wires stay clear of the tread.
  const [left, right] = [column - 0.24, column + 0.24];
  const rim = [[front - 0.04, 0.03], [front + 0.045, 0.34]];
  for (const [a, b] of [[divide, left], [right, z1]]) kit.put(sweep(rim, a, b, [-1, 1]), m.column, NONE);
  kit.put(sweep([[front + 0.085, 0.025], [front + 0.085, 0.35]], left, right, [-1, 1]), m.recess, NONE);
  for (const z of [left, right]) kit.bar([...rim[0], z], [...rim[1], z], 0.027, 0.035, m.flange);
  for (const [x, y] of rim) kit.add(new THREE.BoxGeometry(0.028, 0.03, right - left), m.flange, x, y, column);
  const wires = ['#678CAA', '#6E8871', '#99785D', '#8A5357'].map(steel);
  for (let k = 0; k < 7; k += 1) {
    const z = left + 0.05 + 0.056 * k;
    const droop = k % 2 ? 0.09 : 0.135;
    hose(kit, [[front + 0.077, 0.31, z], [front + 0.008, droop, z + 0.018], [front - 0.045, 0.055, z + 0.04], [front + 0.06, 0.075, z + 0.008]], 0.011, wires[k % wires.length], 12, 6);
  }
}

///////////////
// The passage
///////////////

function passage(zone) {
  const kit = batch();
  const m = {
    deck: printed(128, 128, passageTile, { floor: 0.26 }),
    wall: printed(192, 384, passageBay, { floor: 0.30 }),
    panel: printed(96, 96, vaultPanel, { floor: 0.76 }),
    rib: cel('#3D6451', { floor: 0.38 }),
    steel: steel('#596B5F'),
    pipe: steel('#4C5047'),
    cable: steel('#487284'),
    trim: cel('#858366', { floor: 0.32 }),
    grey: cel('#7F9489', { floor: 0.36 }),
    dark: cel('#2D3A38', { floor: 0.35 }),
  };
  const mid = [0, 1.2];
  kit.put(tiled(sweep([[-S.half, 0], [S.half, 0]], S.z0, S.z1, [0, 1]), 0.68), m.deck, NONE);

  const [d0, d1] = [SIDE_DOOR.z - SIDE_DOOR.half, SIDE_DOOR.z + SIDE_DOOR.half];
  for (const side of [-1, 1]) {
    const x = side * SIDE;
    for (const [z0, z1] of [[BACK, d0], [d1, S.z1]]) {
      kit.put(sweep([[x, 0], [x, KNEE]], z0, z1, mid, [z1 - z0, KNEE]), m.wall, NONE);
      kit.add(new THREE.BoxGeometry(0.047, 0.09, z1 - z0), m.grey, x - side * 0.01, 0.045, (z0 + z1) / 2);
    }
    kit.put(sweep([[x, SIDE_DOOR.high], [x, KNEE]], d0, d1, mid), m.rib, NONE);
  }

  // The hatch builder owns the facing wall and leaf. Only the vault's cap continues above them.
  const cap = [[-0.859, 2.31], ...VAULT.slice(1, -1), [0.859, 2.31]];
  zone.add(face(cap, FRONT + 0.012, m.rib, true));
  zone.add(face(doorOutline(VAULT, SIDE), BACK, m.rib));
  doorFrame(kit, BACK, 1, m.trim, m.dark);
  const sections = [BACK, -4.63, -4.15, -3.67, S.z1];
  const innerCeiling = [0, 0];
  kit.put(sweep(VAULT, BACK, S.z1, innerCeiling), m.rib, NONE);
  for (let i = 0; i < sections.length - 1; i += 1) {
    const z0 = sections[i] + 0.032;
    const z1 = sections[i + 1] - 0.035;
    const litVault = VAULT.slice(1, -1).map(([x, y]) => [x, y - 0.011]);
    kit.put(sweep(litVault, z0, z1, innerCeiling, [z1 - z0, 1]), m.panel, NONE);
    for (const side of [-1, 1]) {
      const flank = [[side * 0.78, 2.39], [side * 0.95, 2.218]];
      kit.put(sweep(flank, z0 + 0.015, z1 - 0.015, innerCeiling, [z1 - z0, 0.28]), m.wall, NONE);
    }
  }
  for (const z of sections.slice(1, -1)) {
    hoop(kit, VAULT, z, 0.058, 0.035, m.rib, [0, 0]);
  }

  hose(kit, [[-0.45, 2.42, FRONT - 0.10], [-0.45, 2.32, -3.60], [-0.45, 2.31, -4.31], [-0.37, 2.31, -4.53], [-0.13, 2.32, -4.62], [-0.03, 2.44, -4.74]], 0.049, m.pipe, 28, 12);
  hose(kit, [[0.35, 2.49, -3.37], [0.43, 2.33, -3.61], [0.57, 2.29, -3.74], [0.67, 2.34, -3.88], [0.76, 2.38, -4.04]], 0.015, m.cable, 24, 10);
  for (const [x, y, z] of [[-0.45, 2.390, FRONT - 0.105], [-0.03, 2.47, -4.74], [0.35, 2.49, -3.37], [0.76, 2.38, -4.04]]) {
    kit.add(roundedBox(0.13, 0.042, 0.10, 0.015), m.steel, x, y, z);
  }
  const conduitZ = -4.33;
  kit.add(new THREE.BoxGeometry(0.15, 0.025, 0.24), m.dark, 0.825, 2.338, conduitZ, 0, 0, -0.76);
  for (const x of [0.795, 0.827, 0.859]) {
    pipe(kit, [x, 2.337 - (x - 0.825), conduitZ - 0.11], [x, 2.337 - (x - 0.825), conduitZ + 0.11], 0.008, m.pipe);
  }
  hose(kit, [[0.795, 2.363, -4.42], [0.802, 2.27, -4.37], [0.84, 2.28, -4.29], [0.86, 2.33, -4.24]], 0.011, m.cable);

  const lamps = [];
  for (const [x, y, z, ry, w, h] of [
    [SIDE, 1.44, -4.82, -Math.PI / 2, 0.34, 0.49],
    [0.784, 1.75, BACK, 0, 0.23, 0.34],
    [-0.784, 1.73, BACK, 0, 0.23, 0.36],
  ]) {
    const normal = V(Math.sin(ry), 0, Math.cos(ry));
    const place = (d) => V(x, y, z).addScaledVector(normal, d).toArray();
    kit.add(padded(w, h, 0.035, 0.025, 0.010), m.dark, ...place(0.012), ry);
    const [sx, sy, sz] = place(0.031);
    sign(zone, w - 0.017, h - 0.018, purpleConsole, { x: sx, y: sy, z: sz, ry, ppm: 360 });
    for (const [index, color] of ['#BA6858', '#DDAD65', '#7AB98F'].entries()) {
      const lamp = new THREE.Mesh(roundedBox(0.021, 0.020, 0.008, 0.004), lit(color));
      lamp.position.set(...place(0.041));
      lamp.position.addScaledVector(V(Math.cos(ry), 0, -Math.sin(ry)), (index - 1) * (w * 0.19));
      lamp.position.y -= 0.085 * h;
      lamp.rotation.y = ry;
      zone.add(lamp);
      lamps.push(lamp);
    }
  }
  const strip = -4.78;
  kit.add(padded(0.086, 0.49, 0.028, 0.02, 0.009), m.dark, -SIDE + 0.008, 1.34, strip, Math.PI / 2);
  for (let k = 0; k < 8; k += 1) {
    kit.add(roundedBox(0.012, 0.035, 0.048, 0.005), k % 4 ? lit('#A65E56') : lit('#D68B73'), -SIDE + 0.026, 1.15 + 0.054 * k, strip);
  }
  kit.add(padded(0.2, 0.14, 0.026, 0.02, 0.008), m.dark, 0.78, 1.44, BACK + 0.017);
  for (let i = 0; i < 4; i += 1) kit.add(roundedBox(0.159, 0.012, 0.023, 0.0055), m.grey, 0.78, 1.392 + 0.029 * i, BACK + 0.031);
  kit.add(new THREE.CylinderGeometry(0.054, 0.057, 0.024, 28).rotateX(Math.PI / 2), m.steel, 0.77, 1.23, BACK + 0.023);
  kit.add(new THREE.SphereGeometry(0.039, 24, 12).scale(1, 1, 0.4), lit('#E0A953'), 0.77, 1.23, BACK + 0.036);
  mopAndPail(kit, m);

  addLight(zone, '#BAEDC9', 1.0, 4.9, [0, 2.31, -4.15]);
  kit.done(zone);
  return { lamps };
}

function mopAndPail(kit, m) {
  const x = 0.845;
  const z = -3.37;
  const pail = new THREE.LatheGeometry([
    [0.074, 0.016], [0.078, 0.024], [0.112, 0.218], [0.112, 0.228],
    [0.099, 0.233], [0.097, 0.221], [0.066, 0.041],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 32);
  kit.add(pail, steel('#849093'), x, 0, z);
  kit.add(new THREE.CircleGeometry(0.083, 32).rotateX(-Math.PI / 2), m.cable, x, 0.118, z);
  kit.add(new THREE.TorusGeometry(0.110, 0.009, 8, 24, Math.PI).rotateY(Math.PI / 2), m.steel, x, 0.192, z);
  pipe(kit, [x, 0.07, z], [0.926, 1.72, z - 0.10], 0.015, steel('#A78457'));
  kit.add(new THREE.BoxGeometry(0.026, 0.052, 0.077), m.steel, 0.971, 1.41, z - 0.08);
}

function opening() {
  const { half, high, cut } = DOOR;
  const foot = cut * 0.69;
  return [[-half + foot, 0], [-half, foot], [-half, high - cut], [-half + cut, high],
    [half - cut, high], [half, high - cut], [half, foot], [half - foot, 0]];
}

function doorOutline(ceiling, half) {
  return [[-half, 0], ...opening(), [half, 0], ...[...ceiling].reverse()];
}

function doorFrame(kit, faceZ, side, trim, dark) {
  const inner = opening();
  const outer = inner.map(([x, y]) => [x + Math.sign(x) * 0.075, y > 1 ? y + 0.064 : y]);
  const profile = new THREE.Shape([...filleted(outer, 0.05), ...filleted([...inner].reverse(), 0.03)].map(([x, y]) => new THREE.Vector2(x, y)));
  const trimZ = faceZ + (side > 0 ? 0.001 : -0.038);
  kit.add(moulded(profile, 0.037), trim, 0, 0, trimZ);
  if (side < 0) return;

  // The right-hand jamb is in two pieces with a slot for the leaf between them.
  const sill = new THREE.BoxGeometry(DOOR.half * 2 + 0.09, 0.014, BACK - AFT_FACE + 0.05);
  kit.add(sill, trim, 0, 0.007, DOOR.z);
  for (const [z0, z1] of [[AFT_FACE, DOOR.z - 0.034], [DOOR.z + 0.034, BACK]]) {
    for (let i = 0; i < inner.length - 1; i += 1) {
      const [a, b] = [inner[i], inner[i + 1]];
      rib(kit, [...a, (z0 + z1) / 2], [...b, (z0 + z1) / 2], z1 - z0, 0.013, dark, [0, 1, DOOR.z]);
    }
  }
}

function engineDoor(zone) {
  const leaf = new THREE.Group();
  leaf.name = 'pe-engine-door';
  leaf.position.set(0, 0, DOOR.z);
  zone.add(leaf);
  const kit = batch();
  const outline = (half, high, cut) => new THREE.Shape(filleted([
    [0, 0], [-half + cut, 0], [-half, cut], [-half, high - cut], [-half + cut, high],
    [half - cut, high], [half, high - cut], [half, cut], [half - cut, 0], [0, 0],
  ], 0.05).slice(0, -1).map(([x, y]) => new THREE.Vector2(x, y)));
  const border = cel('#524D3C', { floor: 0.37 });
  const face = cel('#6B6552', { floor: 0.35 });
  const handle = steel('#7D8990');
  kit.add(moulded(outline(DOOR.half + 0.055, DOOR.high + 0.07, DOOR.cut), 0.052, 0.014), border, 0, 0, -0.026);
  for (const side of [-1, 1]) {
    kit.add(moulded(outline(0.51, 2.08, 0.12), 0.008, 0.0039), face, 0, 0.04, side * 0.026 - 0.004);
    const x = -0.40;
    const z = side * 0.058;
    for (const y of [0.91, 1.16]) {
      pipe(kit, [x, y, side * 0.034], [x, y, z], 0.018, border);
      kit.add(new THREE.SphereGeometry(0.018, 14, 8), handle, x, y, z);
    }
    pipe(kit, [x, 0.91, z], [x, 1.16, z], 0.018, handle);
  }
  kit.done(leaf);
  return leaf;
}

///////////////
// The engine room
///////////////

// The lining's section at z: [x, y] from port round over to starboard, inside the hull's skin,
// under the ceiling's cap.
function section(z) {
  const zs = toShip([0, 0, z])[2];
  const points = [];
  for (let k = 0; k <= ROUND; k += 1) {
    const p = toRoom(onSkin(zs, (Math.PI * k) / ROUND, -INSET));
    points.push([p[0], Math.max(0, Math.min(CAP, p[1]))]);
  }
  points[0][1] = 0;
  points[ROUND][1] = 0;
  return points;
}

// How far out to port the lining stands at z and height y; and its normal there, into the room,
// as [x, y].
function liningAt(z, y) {
  let lo = 0;
  let hi = 4;
  for (let k = 0; k < 30; k += 1) {
    const x = (lo + hi) / 2;
    if (within(toShip([x, y, z]), INSET)) lo = x;
    else hi = x;
  }
  return lo;
}
const liningNormal = (z, y) => [-0.1, liningAt(z, y + 0.05) - liningAt(z, y - 0.05)];

function engineRoom(zone) {
  const kit = batch();
  const m = {
    wall: plates('#75483E', 0.27),
    end: plates('#785044', 0.26, 1 / 0.9),
    deck: printed(128, 128, engineTile),
    rib: cel('#63392F', { floor: 0.36 }),
    body: steel('#614037'),
    band: steel('#8B5440'),
    recess: cel('#403C31', { floor: 0.37 }),
    steel: steel('#7F7E69'),
    pillar: steel('#535739'),
    pipe: steel('#564843'),
    dark: steel('#403532'),
    lever: steel('#A75F4F'),
    trim: cel('#777257', { floor: 0.35 }),
    ladder: steel('#77704B'),
    sleeve: cel('#827465', { floor: 0.38, side: THREE.BackSide }),
    sleeveFace: cel('#849084', { floor: 0.44 }),
    reflection: lit('#68848C'),
    gauge: lit('#A8E8A0'),
  };

  // The lining, swept from the bulkhead to the after wall through the hull's sections, plates of
  // 0.9 m; two ribs round it.
  const rings = RINGS.map((z) => ({ z, points: section(z) }));
  const s = sheet();
  for (let j = 0; j + 1 < rings.length; j += 1) {
    const [r0, r1] = [rings[j], rings[j + 1]];
    let round = 0;
    for (let i = 0; i < ROUND; i += 1) {
      const step = Math.hypot(r0.points[i + 1][0] - r0.points[i][0], r0.points[i + 1][1] - r0.points[i][1]);
      const [u0, u1] = [r0.z / 0.9, r1.z / 0.9];
      const [v0, v1] = [round / 0.9, (round + step) / 0.9];
      s.quad([[...r0.points[i], r0.z], [...r0.points[i + 1], r0.z], [...r1.points[i + 1], r1.z], [...r1.points[i], r1.z]], [[u0, v0], [u0, v1], [u1, v1], [u1, v0]], [0, 1.0, (r0.z + r1.z) / 2]);
      round += step;
    }
  }
  kit.put(smoothed(s.done(), 0.6), m.wall, NONE);
  for (const z of [-6.2, -7.0]) {
    hoop(kit, section(z), z, 0.12, 0.06, m.rib, [0, 1]);
  }

  // The after wall, the bulkhead's face round the door with its frame, and the deck between the
  // walls.
  const fore = section(AFT_FACE);
  const lining = doorOutline(fore.slice(1, -1).reverse(), fore[0][0]);
  zone.add(face(lining, AFT_FACE, m.end, true));
  doorFrame(kit, AFT_FACE, -1, m.trim, m.dark);
  const edge = rings.map(({ z, points }) => [points[0][0], -z]);
  const deck = new THREE.ShapeGeometry(new THREE.Shape([...edge, ...[...edge].reverse().map(([x, y]) => [-x, y])].map(([x, y]) => new THREE.Vector2(x, y))));
  kit.add(tiled(deck.rotateX(-Math.PI / 2), 0.8), m.deck);

  const drum = housing(zone, kit, m);
  const fittings = walls(zone, kit, m);

  const light = addLight(zone, ENGINE_LAMP.color, ENGINE_LAMP.power, ENGINE_LAMP.reach, ENGINE_LAMP.at);
  kit.done(zone);
  return { ...drum, ...fittings, light };
}

function slotFace(r, tall) {
  const middle = tall / 2 - r;
  const outline = new THREE.Shape();
  outline.absarc(0, middle, r, 0, Math.PI, false);
  outline.absarc(0, -middle, r, Math.PI, TAU, false);
  return new THREE.ShapeGeometry(outline, 10);
}

// The furnace housing on the after wall (34): a round drum on a riveted flange, a band round its
// head, a low cone over it with pipes up into the ceiling; on its face the hazard band, under it
// the dark slot panel with its six glowing slots and two levers, two green gauges to one side, and
// under the slots the pilot light (35).
function housing(zone, kit, m) {
  const { x, z, r } = DRUM;
  const arc = 2.24;                                 // how far round from its front the drum shows, either side
  const part = (rTop, rBottom, h, y, material) => kit.add(new THREE.CylinderGeometry(rTop, rBottom, h, 56, 1, true, -arc, 2 * arc), material, x, y, z);
  part(r, r, DRUM.high - DRUM.low, (DRUM.low + DRUM.high) / 2, m.body);
  // the flanges at its foot and round its head, and the cone with its lid, each turned in one piece
  const flange = (out, low, high, foot) => {
    const e = 0.016;
    const eased = [0, 1, 2, 3].map((k) => (k * Math.PI) / 6).map((a) => [e * (1 - Math.cos(a)), e * (1 - Math.sin(a))]);
    const under = foot ? [[r + out, low]] : [[r - 0.01, low], ...[...eased].reverse().map(([a, b]) => [r + out - a, low + b])];
    kit.add(turned([...under, ...eased.map(([a, b]) => [r + out - a, high - b]), [r - 0.02, high]], 56, -arc, 2 * arc), m.band, x, 0, z);
  };
  flange(0.06, 0, DRUM.low, true);
  flange(0.05, DRUM.high - 0.045, DRUM.high + 0.045, false);
  const { top } = DRUM;
  kit.add(turned([[r, DRUM.high + 0.045], [0.462, top - 0.02], [0.44, top - 0.0105], [0.415, top - 0.004], [0.385, top], [0, top]], 56), m.body, x, 0, z);
  // the rivets round the base and the head
  for (let k = 0; k < 16; k += 1) {
    const a = -arc + 0.1 + ((2 * arc - 0.2) * k) / 15;
    for (const [y, rr] of [[DRUM.low * 0.5, r + 0.065], [DRUM.high, r + 0.055]]) kit.add(new THREE.SphereGeometry(0.017, 8, 4), m.dark, x + rr * Math.sin(a), y, z + rr * Math.cos(a));
  }
  // the round riveted plate standing on the housing's head, over the hazard band (34)
  const lid = new THREE.Matrix4().makeRotationX(-0.24).setPosition(x - 0.08, DRUM.high + 0.09, z + r + 0.138);
  kit.add(roundedBox(0.31, 0.18, 0.17, 0.035, 3), m.dark, x - 0.08, DRUM.high + 0.055, z + r + 0.058);
  kit.put(new THREE.CylinderGeometry(0.23, 0.25, 0.045, 44).rotateX(Math.PI / 2), m.body, lid);
  kit.put(new THREE.TorusGeometry(0.24, 0.015, 8, 36), m.band, ahead(lid, 0.03));
  for (let k = 0; k < 10; k += 1) {
    const a = (TAU * k) / 10;
    kit.put(new THREE.SphereGeometry(0.014, 8, 4), m.dark, ahead(lid, 0.035).multiply(new THREE.Matrix4().makeTranslation(0.193 * Math.cos(a), 0.193 * Math.sin(a), 0)));
  }
  // the pipes up out of the cone into the ceiling, and one bending off to starboard
  for (const dx of [-0.22, 0.22]) pipe(kit, [x + dx, DRUM.top - 0.02, z + 0.05], [x + dx, DRUM.reach + 0.2, z + 0.05], 0.09, m.pipe, 10);
  hose(kit, [[x + 0.28, DRUM.top - 0.038, z + 0.29], [x + 0.39, DRUM.top - 0.01, z + 0.33], [x + 0.54, 2.28, z + 0.26]], 0.069, m.pipe, 18, 16);

  // On its face, things laid on the drum at an angle a round it from its front, a height and a
  // little proud of it.
  const onDrum = (a, y, out = 0) => [x + (r + out) * Math.sin(a), y, z + (r + out) * Math.cos(a)];
  const band = (a, y0, y1, rr, material) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, y1 - y0, 40, 1, true, -a, 2 * a), material);
    mesh.position.set(x, (y0 + y1) / 2, z);
    zone.add(mesh);
    return mesh;
  };
  const stripes = cel('#FFFFFF', { floor: 0 });
  stripes.map = canvasTex(512, 160, hazardBand);
  stripes.emissive.setRGB(0.35, 0.35, 0.35);
  stripes.emissiveMap = stripes.map;
  band(0.42, 1.34, 1.64, r + 0.012, stripes);
  // the slot panel: a lighter frame round a dark recess, the slots, the levers
  band(0.5, 0.8, 1.28, r + 0.006, m.band);
  band(0.46, 0.84, 1.24, r + 0.012, m.recess);
  const slotMat = basic('#FF9A2E', { fog: false });
  const heat = glow(zone, '#F99039', 0.85, x, 1.04, z + r + 0.09, 0.20);
  for (const [a, tall] of [[-0.33, 0.24], [-0.25, 0.3], [-0.17, 0.32], [0.17, 0.32], [0.25, 0.3], [0.33, 0.24]]) {
    const slot = new THREE.Mesh(slotFace(0.027, tall), slotMat);
    slot.position.set(...onDrum(a, 1.04, 0.026));
    slot.rotation.y = a;
    zone.add(slot);
  }
  for (const a of [-0.07, 0.07]) {
    const [lx, , lz] = onDrum(a, 0, 0.04);
    kit.add(roundedBox(0.035, 0.3, 0.035, 0.015, 3), m.lever, lx, 1.0, lz, a);
    kit.add(new THREE.SphereGeometry(0.035, 18, 12), m.lever, lx, 0.84, lz);
    kit.add(roundedBox(0.05, 0.05, 0.05, 0.014), m.steel, ...onDrum(a, 1.15, 0.025), a);
  }
  // two gauges on stalks to starboard of the band
  for (const [a, y] of [[-0.62, 1.52], [-0.66, 1.2]]) {
    kit.add(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 28).rotateX(Math.PI / 2), m.steel, ...onDrum(a, y, 0.06), a);
    kit.add(new THREE.CircleGeometry(0.042, 28), m.gauge, ...onDrum(a, y, 0.082), a);
    const tip = onDrum(a, y, 0.084);
    kit.add(new THREE.BoxGeometry(0.008, 0.045, 0.004), m.dark, tip[0], tip[1] + 0.015, tip[2], a, 0, 0.5);
  }

  // The pilot light: its round dark plate, the chamber behind the glass, the flame, the bezel and
  // the glass's ring, the little elbow of gas pipe under it, and the curved sign over it (35).
  const pilot = new THREE.Group();
  pilot.name = 'pe-pilot-light';
  pilot.position.set(...onDrum(0, PILOT.y));
  zone.add(pilot);
  const plate = batch();
  plate.add(new THREE.CylinderGeometry(0.196, 0.2, 0.03, 44).rotateX(Math.PI / 2), cel('#2C3026', { floor: 0.25 }));
  plate.add(new THREE.TorusGeometry(0.15, 0.02, 8, 36), cel('#6E7072', { floor: 0.3 }), 0, 0, 0.022);
  plate.add(new THREE.TorusGeometry(PILOT.r + 0.006, 0.012, 8, 36), steel('#A0A5A4'), 0, 0, 0.03);
  plate.add(new THREE.TorusGeometry(0.035, 0.012, 10, 12, Math.PI / 2), m.steel, 0, -0.165, 0.03, 0, 0, Math.PI);
  plate.add(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 6), m.steel, -0.035, -0.2, 0.03);
  plate.add(new THREE.CylinderGeometry(0.008, 0.012, 0.03, 6), m.steel, 0, -PILOT.r * 0.7, 0.022);
  plate.done(pilot);
  const inside = basic('#FFFFFF', { fog: false });
  inside.map = canvasTex(128, 128, chamber);
  const back = new THREE.Mesh(new THREE.CircleGeometry(PILOT.r, 44), inside);
  back.position.z = 0.017;
  pilot.add(back);
  const fire = basic('#FFFFFF', { additive: true, fog: false });
  fire.map = canvasTex(64, 128, flameShape);
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(0.069, 0.125).translate(0, 0.0625, 0), fire);
  flame.position.set(0, -PILOT.r * 0.6, 0.021);
  pilot.add(flame);
  const halo = glow(pilot, '#4FA8FF', 0.3, 0, 0, 0.05, 0.5);
  sign(pilot, ARCH.span, ARCH.tall, pilotSign, { x: 0, y: ARCH.low + ARCH.tall / 2, z: 0.04, ppm: 1100, transparent: true });

  return { slotMat, flame, fire, halo, pilot, heat };
}

function walls(zone, kit, m) {
  // The ladder ends in a recessed round sleeve on the work wall.
  const hatch = new THREE.Path();
  hatch.absarc(LADDER.x, LADDER.high, LADDER.hatch, 0, TAU, true);
  const profile = new THREE.Shape(section(WORK_WALL).map(([x, y]) => new THREE.Vector2(x, y)));
  profile.holes.push(hatch);
  kit.add(new THREE.ShapeGeometry(profile, 48), m.end, 0, 0, WORK_WALL);
  const sleeve = new THREE.CylinderGeometry(LADDER.hatch, 0.25, 0.13, 48, 1, true).rotateX(Math.PI / 2);
  kit.add(sleeve, m.sleeve, LADDER.x, LADDER.high, WORK_WALL - 0.064);
  kit.add(new THREE.CircleGeometry(0.252, 48), m.pillar, LADDER.x, LADDER.high, WORK_WALL - 0.128);
  kit.add(new THREE.CircleGeometry(0.208, 40).scale(0.58, 1, 1), m.sleeveFace, LADDER.x - 0.08, LADDER.high + 0.008, WORK_WALL - 0.125);
  kit.add(new THREE.BoxGeometry(0.315, 0.035, 0.047), m.dark, LADDER.x, LADDER.high - 0.192, WORK_WALL - 0.089);
  kit.add(new THREE.TorusGeometry(LADDER.hatch, 0.023, 8, 44), m.steel, LADDER.x, LADDER.high, WORK_WALL + 0.018);
  for (const x of [LADDER.x - LADDER.width / 2, LADDER.x + LADDER.width / 2]) {
    hose(kit, [[x, 0.045, LADDER.z], [x, 0.55, LADDER.z], [x, 1.72, LADDER.z], [x, 1.85, LADDER.z - 0.036], [x, 1.89, WORK_WALL - 0.04]], 0.025, m.ladder, 18, 12);
    kit.add(roundedBox(0.091, 0.039, 0.079, 0.015), m.steel, x, 0.02, LADDER.z);
  }
  for (let k = 0; k < 7; k += 1) {
    const y = 0.19 + k * 0.245;
    pipe(kit, [LADDER.x - LADDER.width / 2, y, LADDER.z], [LADDER.x + LADDER.width / 2, y, LADDER.z], 0.018, m.ladder);
  }

  const portZ = -7.46;
  const portY = 2.13;
  const [nx, ny] = liningNormal(portZ, portY);
  const port = facing([-(liningAt(portZ, portY) - 0.066), portY, portZ], -nx, ny);
  kit.put(new THREE.TorusGeometry(0.186, 0.031, 8, 32), m.dark, port);
  kit.put(turned([[0.195, 0.010], [0.194, 0.015], [0.188, 0.0185], [0.180, 0.020], [0.164, 0.020], [0.156, 0.0185], [0.150, 0.015], [0.149, 0.010]], 44).rotateX(Math.PI / 2), m.steel, ahead(port, 0.006));
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.154, 44), paintedLens());
  glass.applyMatrix4(ahead(port, 0.020));
  glass.userData.outside = 'window';
  glass.name = 'pe-engine-port';
  zone.add(glass);
  for (const [dx, dy] of [[0.017, 0.031], [0.002, 0.059]]) {
    kit.put(new THREE.BoxGeometry(0.142, 0.013, 0.005).rotateZ(0.29), m.reflection, ahead(port, 0.024).multiply(new THREE.Matrix4().makeTranslation(dx, dy, 0)));
  }

  // The switch bank, breaker, and valve share the same wall face and stay within reach of the aisle.
  const z = WORK_WALL + 0.038;
  kit.add(padded(0.57, 0.67, 0.07, 0.04, 0.02), m.body, -1.21, 1.02, z);
  kit.add(padded(0.53, 0.62, 0.021, 0.03, 0.007), m.steel, -1.21, 1.02, z + 0.043);
  sign(zone, 0.50, 0.60, switchPanel, { x: -1.21, y: 1.02, z: z + 0.057, ppm: 420 });
  kit.add(padded(0.20, 0.25, 0.06, 0.03, 0.016), m.steel, -1.66, 1.25, z);
  kit.add(padded(0.16, 0.21, 0.027, 0.02, 0.008), m.recess, -1.66, 1.25, z + 0.033);
  for (const x of [-1.708, -1.66, -1.612]) kit.add(roundedBox(0.017, 0.10, 0.026, 0.008), m.lever, x, 1.29, z + 0.05, 0, 0.28);
  pipe(kit, [-1.69, 0.82, z - 0.027], [-1.69, 0.82, z + 0.135], 0.032, m.pipe, 10);
  const valve = new THREE.Group();
  valve.name = 'pe-engine-valve';
  valve.position.set(-1.69, 0.82, z + 0.136);
  zone.add(valve);
  const wheel = batch();
  wheel.add(new THREE.TorusGeometry(0.128, 0.018, 8, 36), m.ladder);
  for (let k = 0; k < 3; k += 1) wheel.add(new THREE.CylinderGeometry(0.008, 0.008, 0.256, 10), m.ladder, 0, 0, 0, 0, 0, (k * Math.PI) / 3);
  wheel.add(new THREE.CylinderGeometry(0.034, 0.037, 0.039, 24).rotateX(Math.PI / 2), m.steel);
  wheel.done(valve);

  const [px, pz] = PILLAR.at;
  let top = 0;
  while (top < CAP && within(toShip([px - 0.13, top + 0.02, pz]), INSET)) top += 0.02;
  kit.add(new THREE.BoxGeometry(0.055, top, 0.23), m.pillar, px, top / 2, pz);
  for (const dz of [-0.102, 0.102]) kit.add(new THREE.BoxGeometry(0.19, top, 0.036), m.ladder, px, top / 2, pz + dz);
  kit.add(new THREE.BoxGeometry(0.29, 0.03, 0.31), m.steel, px, 0.015, pz);
  for (const y of [0.34, 0.95, 1.61]) kit.add(new THREE.BoxGeometry(0.15, 0.043, 0.20), m.pillar, px, y, pz);

  const reel = [-0.96, 1.48, z + 0.091];
  kit.add(new THREE.CylinderGeometry(0.129, 0.129, 0.14, 36).rotateX(Math.PI / 2), m.dark, ...reel);
  for (const offset of [-0.054, 0, 0.052]) kit.add(new THREE.TorusGeometry(0.127, 0.011, 6, 28), m.pipe, reel[0], reel[1], reel[2] + offset);
  kit.add(new THREE.CylinderGeometry(0.065, 0.068, 0.025, 28).rotateX(Math.PI / 2), m.steel, reel[0], reel[1], reel[2] + 0.084);
  kit.bar([reel[0], reel[1], reel[2] + 0.10], [reel[0] + 0.14, reel[1] + 0.17, reel[2] + 0.12], 0.022, 0.022, m.lever);
  hose(kit, [[-0.96, 1.36, z + 0.10], [-1.0, 1.29, z + 0.14], [-1.06, 1.25, z + 0.16]], 0.015, m.pipe);
  for (const y of [1.69, 1.83]) run(kit, [[-2.31, y, -5.53], [-2.17, y, -6.89], [-2.04, y, WORK_WALL + 0.04]], 0.033, m.pipe);
  return { valve };
}

///////////////
// build
///////////////

export function build({ zones }) {
  hall(zones.corridor);
  const passageParts = passage(zones.passage);
  const engine = engineRoom(zones.engine);
  const leaf = engineDoor(zones.passage);
  return {
    passage: passageParts,
    engine,
    zone: zones.engine,
    door: { at: [0, 0, DOOR.z], block: DOOR_BLOCKS.engine, leaf, ajar: 0 },
    hidden: null,
    last: null,
    tick: null,
    jumpAt: null,
    settled: 'docked',
    turn: 0,
    boost: 0,
  };
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'engine-valve',
    part: 'pe-engine-valve',
    kind: 'wheel',
    label: 'Valve: give it a turn',
    seconds: 1.4,
    move: (p, own) => {
      if (!own?.engine) return;
      own.engine.valve.rotation.z = -TAU * p;
      own.turn = Math.sin(Math.PI * p);
    },
  },
  {
    id: 'engine-pilot',
    part: 'pe-pilot-light',
    kind: 'button',
    label: 'Pilot light: turn it up',
    seconds: 1.2,
    move: (p, own) => {
      if (own?.engine) own.boost = Math.sin(Math.PI * p);
    },
  },
];

///////////////
// Every frame aboard
///////////////

// The engine room's door slides open while the owner comes up to it facing it, or stands in its
// doorway while it is open, and shuts otherwise. The block holds until the leaf clears the jamb.
function slide(door, feet, dt) {
  let want = 0;
  if (feet && Math.abs(feet.y - door.at[1]) < 1.4) {
    const dx = door.at[0] - feet.x;
    const dz = door.at[2] - feet.z;
    const far = Math.hypot(dx, dz);
    const toward = far > 0.01 ? (-Math.sin(feet.yaw) * dx - Math.cos(feet.yaw) * dz) / far : 1;
    const within = Math.abs(dx) <= door.block.half[0] + 0.2 && Math.abs(dz) <= door.block.half[1] + 0.2;
    want = (within && door.ajar > 0) || (far < 2.4 && toward > 0.3) ? 1 : 0;
  }
  door.ajar = Math.max(0, Math.min(1, door.ajar + Math.sign(want - door.ajar) * (dt / OPEN)));
  const k = door.ajar * door.ajar * (3 - 2 * door.ajar);
  door.leaf.position.x = k * DOOR.travel;
  door.block.low = door.leaf.position.x > 2 * DOOR.half + 0.055 ? Infinity : -Infinity;
}

const COLD = new THREE.Color('#E8701C');
const HOT = new THREE.Color('#FFC060');
const WHITE = new THREE.Color('#F4EEFF');
const LAMP = new THREE.Color(ENGINE_LAMP.color);
const FLAME = new THREE.Color('#FFFFFF');
const FLARE = new THREE.Color('#D8E8FF');
const PALE = new THREE.Color('#FFFFFF');

export function idle(t, own, drive = {}) {
  if (!own?.door) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  slide(own.door, drive.feet, dt);

  // The engine room is drawn only while it can be seen: from inside it, or through its door while
  // the door is open. Until the owner is placed on the plan it is all drawn.
  const seen = !drive.zone || drive.zone === 'engine' || own.door.ajar > 0 || (drive.feet?.z ?? DOOR.z) < DOOR.z;
  own.hidden ??= behind(own.zone, []);
  for (const part of own.hidden) part.visible = seen;

  // The burn: up with the lift, full through the jump and the drop; the flash at the jump's start.
  if (phase === 'docked' || phase === 'orbit') own.settled = phase;
  if (phase === 'jump') own.jumpAt ??= t;
  else own.jumpAt = null;
  const seconds = own.settled === 'orbit' ? SECONDS.home : SECONDS.out;
  const bright = own.jumpAt === null ? 0 : flash((t - own.jumpAt) / seconds);
  const level = phase === 'docked' || phase === 'orbit' ? 0 : phase === 'lift' || phase === 'land' ? flight : 1;
  const flicker = 0.06 * Math.sin(t * 9.1) + 0.04 * Math.sin(t * 23.7);
  const e = own.engine;
  e.heat.material.opacity = 0.18 + 0.24 * level + 0.20 * own.turn + 0.3 * bright;
  e.slotMat.color.copy(COLD).lerp(HOT, Math.min(1, Math.max(0, 0.55 + 0.45 * level + 0.5 * own.turn + flicker))).lerp(WHITE, bright);

  // The pilot light never goes out: it flickers, stands taller in flight and when turned up, and
  // whitens in the flash.
  const tall = 1 + 0.06 * Math.sin(t * 13.3) + 0.04 * Math.sin(t * 7.1) + 0.12 * level + 0.2 * own.boost + 0.1 * bright;
  e.flame.scale.set(1 + 0.04 * Math.sin(t * 17.9), tall, 1);
  e.fire.color.copy(FLAME).lerp(FLARE, bright);
  e.halo.material.opacity = Math.min(1, 0.45 + 0.1 * Math.sin(t * 11) + 0.25 * level + 0.3 * own.boost + 0.4 * bright);
  e.halo.scale.setScalar(0.3 * (1 + 0.5 * own.boost + 0.8 * bright));

  // The room's lamp: the slots' warm light, stronger with the burn, white in the flash.
  e.light.intensity = ENGINE_LAMP.power * (1 + 1.3 * level + 0.6 * own.turn + flicker) + 6 * bright;
  e.light.color.copy(LAMP).lerp(PALE, bright);

  // The passage's console lamps step in turn, quicker in flight.
  const tick = Math.floor(t * (level > 0 ? 4 : 1.2));
  if (tick !== own.tick) {
    own.tick = tick;
    own.passage.lamps.forEach((lamp, k) => {
      lamp.visible = hash(tick * 5 + k * 3) > 0.3;
    });
  }
}

// None of it is seen from outside while boarding.
export function cockpit(g, m, parts = {}) {}
