// The cockpit and the passage out to it, as the films' set has them (frames 34 to 39 and 45). The
// passage leaves the ring corridor's outer wall forward of the ramp (plan.js, LAYOUT.cockpit) and
// curves round to run forward along the cockpit tube to the back of the pod: a round tube 2.3 m
// across, lined with the corridor's pads between ribs, conduits along its crown and round lamps in
// its walls. It ends at a flat bulkhead with a doorway a person wide (34), the back of the cockpit.
//
// The cockpit is flat-faced aft, as the set is: upright side walls, sloping shoulders and a flat
// ceiling band, every face a bank of dark grey and black panels set with small square keys in white,
// red, amber and blue, a cyan strip lamp along the top of each side wall and across the back wall
// over the rear console banks either side of the door (34, 37), a round gauge high on the back wall,
// and a warm lamp overhead. Forward of the overhead arch the walls and ceiling open out into the
// round of the canopy: thick dark frames, the outer ring, the ring between the two courses and the
// round pane at the tip, the inner course's bars between the outer's
// (35, 45), and a band of side panes over the console sills. Low cloth seats for the pilot and
// co-pilot and two tall shell-backed seats behind them (36, 37); the front console under the canopy with
// the yokes, the sloping instrument panel and its displays, which list the space's sessions; the
// pedestal between the front seats with the hyperspace levers, pulled back toward the pilot to jump,
// and the switch that sets course for home; tall consoles along both walls beside the front seats;
// and the overhead spine hung from its arch, the panel on it that takes a thump, and the row of
// switches at its forward end. Besides the seats, the levers and the displays it has the yokes, the
// deflector switch, the navicomputer's keypad, a headset and a spanner, and a master alarm that
// flashes red while a session waits on the owner.
//
// Everything is in the room's coordinates (plan.js): metres at true size, the corridor's deck at
// y = 0, the saucer's middle at the origin, the nose toward +z and port toward +x. The pod stands
// where the hull has it, so what is seen through the canopy is what lies ahead of the hull's own
// cockpit. The many small parts are gathered into one mesh for each material, so the whole
// cockpit draws in a few dozen calls. Its paint is worn (wear.js): grimed, chipped and scratched
// through to bare metal at one scale across every part, and the room is lit low, by its own lamps.
import { bin, cushion, mesh, painted, ribbedHose, soilAtFloor, surfaces, weathering } from './kit.js';
import { THREE, basic, canvasTex, glow, text, fitFont } from '../../../storyboard/rig.js';
import { timing } from '../stock.js';
import { AX, AY, GROW, POD_R, POD_BACK, CONE as HULL_CONE, TIP as HULL_TIP, toRoom,
  RING, COCKPIT, CANOPY_CHIN, POD_SIDE_ANGLES, POD_SIDE_AFT, POD_SIDE_FRONT, POD_SIDE_SPLIT, coneTaper, TUBE_PATH, SEATS, SEATED_EYE, HELM,
  AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS } from './plan.js';
import { reading, readout } from '../../hyperdrive.js';
import { wear, fill as fillWith, relief, cheaperLamps, occlude, roundedBox, smoothed } from '../../../storyboard/shipkit.js';

const TAU = Math.PI * 2;
const ONE = new THREE.Vector3(1, 1, 1);
const FACE = '"DIN Condensed", "Avenir Next Condensed", "Arial Narrow", sans-serif';

// The areas and doorways are the plan's (falcon.js hands them in); given here too for the walks
// that read the passage's line from this file.
export const AREAS = PLAN_AREAS.cockpit;
export const DOORWAYS = PLAN_DOORWAYS.cockpit;

///////////////
// Measurements
///////////////

// The pod (plan.js COCKPIT): its axis runs toward the nose at x = CX, UP over the floor; its round
// wall is POD from the axis; the back bulkhead at z = BACK; the canopy from z = CONE to the round
// pane at TIP, NOSE across, the ring between its two courses at BAND, RIM across inside. The outer
// course is broad and the inner short, as frame 35 sees them from behind the seats.
const CX = COCKPIT.cx;
const UP = toRoom([AX, AY, HULL_TIP])[1];
const BACK = COCKPIT.back;
const CONE = COCKPIT.cone;
const TIP = COCKPIT.tip;
const NOSE = COCKPIT.nose;
const DASH = COCKPIT.dash;
const BAND = CONE + (TIP - CONE) * 0.62;
const SHOULDER = POD_BACK + 0.70;
const sideRadius = (z) => POD_R + 0.115 * (1 - ((z - SHOULDER) / (HULL_CONE - SHOULDER)) ** 2);
const sideAt = (a, z) => {
  const r = sideRadius(z);
  return toRoom([AX + r * Math.cos(a), AY + r * Math.sin(a), z]);
};
const POD = sideAt(0, HULL_CONE)[0] - CX;
const coneAt = (z) => THREE.MathUtils.lerp(POD, NOSE, coneTaper(Math.max(0, (z - CONE) / (TIP - CONE))));
const RIM = coneAt(BAND);

// The cockpit's flat-faced section aft (34): the floor's half width, the side walls leaning out a
// little up to the sill, the shoulders sloping in to the ceiling band's edge, the ceiling. The
// panel lining carries these faces forward to the canopy's outer ring at CONE.
const S = { foot: 1.45, wall: 1.6, sill: 1.7, crown: 0.72, roof: 2.42 };
const HOOD = 12.85;
const SIDE_GLASS = 12.3;
const CORNERS = [[S.foot, 0], [S.wall, S.sill], [S.crown, S.roof], [-S.crown, S.roof], [-S.wall, S.sill], [-S.foot, 0]];
const SPLIT = [4, 3, 4, 3, 4];                      // panels down each face, port wall to starboard wall
const FLAT = (() => {
  const out = [];
  CORNERS.slice(0, -1).forEach(([u, y], i) => {
    const [u1, y1] = CORNERS[i + 1];
    for (let k = 0; k < SPLIT[i]; k += 1) out.push([u + ((u1 - u) * k) / SPLIT[i], y + ((y1 - y) * k) / SPLIT[i]]);
  });
  out.push(CORNERS[CORNERS.length - 1]);
  return out;
})();
const FLOOR_ANGLE = Math.asin(-UP / POD);
const PORT_ARC = [FLOOR_ANGLE, -0.45, -0.07, ...POD_SIDE_ANGLES, 1.26, 1.41, 1.49, Math.PI / 2];
const POD_ARC = [...PORT_ARC, ...PORT_ARC.slice(0, -1).reverse().map((a) => Math.PI - a)];
// How far across the aft section reaches at a height, inside.
const reachAt = (y) => (y <= S.sill ? S.foot + ((S.wall - S.foot) * y) / S.sill : S.wall - ((S.wall - S.crown) * (y - S.sill)) / (S.roof - S.sill));

// The doorway in the back bulkhead (34): upright sides, its top corners cut off; the surround of
// riveted plate round it; how thick the bulkhead is.
const DOOR = COCKPIT.door;
const CUT = 0.2;
const DOOR_LINE = [[-DOOR.half, 0], [DOOR.half, 0], [DOOR.half, DOOR.high - CUT], [DOOR.half - CUT, DOOR.high], [-DOOR.half + CUT, DOOR.high], [-DOOR.half, DOOR.high - CUT]];
const SURROUND = 0.18;
const SURROUND_LINE = [[DOOR.half + SURROUND, 0], [DOOR.half + SURROUND, DOOR.high - CUT + 0.07], [DOOR.half - CUT + 0.07, DOOR.high + SURROUND], [-DOOR.half + CUT - 0.07, DOOR.high + SURROUND], [-DOOR.half - SURROUND, DOOR.high - CUT + 0.07], [-DOOR.half - SURROUND, 0]];
// An outline running from the floor on the port side round to the floor on the starboard side,
// closed along the floor with the doorway cut out of it.
const notched = (outline) => [...outline, [-DOOR.half, 0], [-DOOR.half, DOOR.high - CUT], [-DOOR.half + CUT, DOOR.high], [DOOR.half - CUT, DOOR.high], [DOOR.half, DOOR.high - CUT], [DOOR.half, 0]];
const THICK = 0.13;
// The rear console banks either side of the door (37), from `inner` to `outer` across, up to
// `top`, standing `out` off the bulkhead; and the round gauge high on the back wall (34).
const REAR = { inner: 0.68, outer: 1.5, top: 1.6, out: 0.16 };
const GAUGE = { u: -0.86, y: 2.0, r: 0.17 };
// The tall consoles along both walls beside the front seats: the desk, its sloping top, and the
// tall stack of panels behind it, from z0 to z1 (plan.js blocks them at u 1.06 to 1.34).
const SIDE = { z0: 12.5, z1: 14.2, inner: 1.06, outer: 1.62, desk: 0.72, rise: 0.9, stack: 1.4, top: 1.27 };
// The overhead spine hung from the arch at HOOD, out to the canopy; its underside's height.
const SPINE = { half: 0.17, low: 2.385, high: 2.51, z1: 13.17 };

// The passage: a round tube PIPE across its middle, which runs PIPE_UP over its floor.
const PIPE = COCKPIT.pipe.r;
const PIPE_UP = COCKPIT.pipe.up;
const PIPE_FLOOR = Math.sqrt(PIPE * PIPE - PIPE_UP * PIPE_UP);
const PIPE_LOW = Math.asin(-PIPE_UP / PIPE);        // the angle round the tube at which its wall meets the floor
const LINE = TUBE_PATH;
const MOUTH = LINE.mouth;
const OUT = LINE.out;
const lineAt = (s) => {
  const count = LINE.points.length - 1;
  const along = THREE.MathUtils.clamp((s / LINE.total) * count, 0, count);
  const i = Math.min(count - 1, Math.floor(along));
  const [a, b] = LINE.points.slice(i, i + 2);
  const lerp = (k) => a[k].map((value, d) => THREE.MathUtils.lerp(value, b[k][d], along - i));
  return { at: lerp('at'), dir: lerp('dir') };
};

// The seats (plan.js SEATS): a seated eye is SEATED_EYE over the floor, a little ahead of the back.
const eyeOf = (seat) => [CX + seat.u, SEATED_EYE, seat.z - 0.08];
// The seat at the helm, as plan.js's HELM gives its eye. The seated look is turned a little in
// toward the pedestal and down, so the hyperspace levers stand in the lower right of the view and
// are seen thrown as the stars stretch.
const AIM = { turn: 0.23, dip: 0.075 };             // radians in toward the middle, and down
const VIEW_DISTANCE = 19.92;
const forwardLook = (eye, side) => [eye[0] - side * VIEW_DISTANCE * Math.tan(AIM.turn),
  eye[1] - VIEW_DISTANCE * Math.tan(AIM.dip), eye[2] + VIEW_DISTANCE];
export const PILOT = {
  eye: HELM.eye,
  look: forwardLook(HELM.eye, 1),
};

// The hyperspace levers: leaning forward at rest, pulled back toward the pilot once thrown, and the
// heavy throw between, which gives at first, swings through, carries a little past the stop and
// settles back on it. A pull only gives (GIVE of the way), and the levers wait there while the ship
// spools up; the rest of the throw runs over SWING seconds from the moment the jump begins, so the
// levers hit the stop as the stars stretch.
const REST = 0.2;
const THROWN = -0.55;
const THROW = timing([0, 0.3, 0.64, 0.82, 1], [0, 0.1, 1.06, 0.97, 1]);
const GIVE = THROW(0.3);
const SWING = 0.9;
const LEVER = { y: 0.67, z: 13.94, long: 0.27 };     // pivot height, station and shaft length

///////////////
// Building
///////////////

// A fixed scatter: the same number every time for the same i.
const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// Many small parts gathered by material, then made into one mesh for each.
function pile() {
  const lots = new Map();
  const add = (geometry, material, matrix) => {
    if (matrix) geometry.applyMatrix4(matrix);
    if (!lots.has(material)) lots.set(material, []);
    lots.get(material).push(geometry);
    return geometry;
  };
  // A part placed at `at`, turned by yaw, pitch and roll (in that order).
  const put = (geometry, material, at = [0, 0, 0], [pitch, yaw, roll] = [0, 0, 0]) => add(geometry, material, new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')), ONE));
  const into = (parent) => {
    const made = [];
    for (const [material, list] of lots) {
      const mesh = new THREE.Mesh(merged(list), material);
      if (material.vertexColors && !mesh.geometry.attributes.color) soilAtFloor(mesh.geometry);
      parent.add(mesh);
      made.push(mesh);
    }
    lots.clear();
    return made;
  };
  return { add, put, into };
}

// Geometries with position, normal and uv, as one.
function merged(list) {
  let count = 0;
  let indices = 0;
  for (const g of list) {
    count += g.attributes.position.count;
    indices += g.index ? g.index.count : g.attributes.position.count;
  }
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const index = new Uint32Array(indices);
  let at = 0;
  let k = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    position.set(g.attributes.position.array, at * 3);
    normal.set(g.attributes.normal.array, at * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, at * 2);
    if (g.index) for (const i of g.index.array) index[k++] = i + at;
    else for (let i = 0; i < n; i += 1) index[k++] = i + at;
    at += n;
    g.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return geometry;
}

// A surface through a grid of points: at(i, j) gives [point, normal, uv] for i from 0 to n and j
// from 0 to m. It is wound so that it is seen from the side its normals point to.
function grid(n, m, at) {
  const position = [];
  const normal = [];
  const uv = [];
  for (let i = 0; i <= n; i += 1) {
    for (let j = 0; j <= m; j += 1) {
      const [p, q, t] = at(i, j);
      position.push(...p);
      normal.push(...q);
      uv.push(...t);
    }
  }
  const id = (i, j) => i * (m + 1) + j;
  const v = (k) => new THREE.Vector3().fromArray(position, k * 3);
  const a = v(id(0, 0));
  const face = new THREE.Vector3().crossVectors(v(id(1, 0)).sub(a), v(id(0, 1)).sub(a));
  const flip = face.dot(new THREE.Vector3().fromArray(normal, 0)) < 0;
  const index = [];
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < m; j += 1) {
      const [p, q, r, s] = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)];
      index.push(...(flip ? [p, s, r, p, r, q] : [p, q, r, p, r, s]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

// One four-cornered piece, flat-shaded, wound to face the point `toward`; uv at each corner.
function patch(corners, uvs, toward) {
  const [a, b, c] = corners.map((p) => new THREE.Vector3(...p));
  const n = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
  const flip = n.dot(new THREE.Vector3(...toward).sub(a)) < 0;
  if (flip) n.negate();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute([n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.flat(), 2));
  geometry.setIndex(flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
  return geometry;
}

// A flat plate cut to an outline of [x, y] points, in the plane x-y facing +z; its uv is its x and y
// times `scale`.
function plate(outline, scale = 0.5) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ShapeGeometry(shape);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * scale, uv.getY(i) * scale);
  return geometry;
}

// A small box's edges each eased by one narrow face, its normals turning from one side's to the
// other's, so the light still rolls round it.
function easedBox(size, ease) {
  const position = [];
  const normal = [];
  // The corner of the side across `axis` nearest the box's corner `signs`.
  const spot = (axis, signs) => signs.map((side, d) => side * (size[d] / 2 - (d === axis ? 0 : ease)));
  const way = (axis, signs) => [0, 1, 2].map((d) => (d === axis ? signs[d] : 0));
  const put = (...ends) => {
    const [a, b, c] = ends.map((end) => new THREE.Vector3(...spot(...end)));
    const out = ends.reduce((sum, end) => sum.add(new THREE.Vector3(...way(...end))), new THREE.Vector3());
    const order = b.clone().sub(a).cross(c.clone().sub(a)).dot(out) < 0 ? [ends[0], ends[2], ends[1]] : ends;
    for (const end of order) {
      position.push(...spot(...end));
      normal.push(...way(...end));
    }
  };
  const four = (a, b, c, d) => {
    put(a, b, c);
    put(a, c, d);
  };
  const signs = (axis, s, t, u) => {
    const out = [0, 0, 0];
    [out[axis], out[(axis + 1) % 3], out[(axis + 2) % 3]] = [s, t, u];
    return out;
  };
  for (let axis = 0; axis < 3; axis += 1) {
    const next = (axis + 1) % 3;
    for (const s of [-1, 1]) {
      four(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([t, u]) => [axis, signs(axis, s, t, u)]));
      for (const t of [-1, 1]) {
        const [low, high] = [signs(axis, s, t, -1), signs(axis, s, t, 1)];
        four([axis, low], [axis, high], [next, high], [next, low]);
        if (axis === 0) for (const u of [-1, 1]) put(...[0, 1, 2].map((d) => [d, [s, t, u]]));
      }
    }
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
}

// A box w by h by d with its edges eased by up to `r`, its uv 0 to 1 across each face as a plain
// box has it. A sliver too thin to show an edge stays plain.
function box(w, h, d, r = 0.012) {
  const thin = Math.min(w, h, d);
  if (thin < 0.009) return new THREE.BoxGeometry(w, h, d);
  const size = [w, h, d];
  const ease = Math.min(r, thin * 0.32);
  const geometry = ease < 0.0095 ? easedBox(size, ease) : roundedBox(w, h, d, ease, 1);
  const { position: at, normal: turn } = geometry.attributes;
  const uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i += 1) {
    // By the side its triangle most nearly faces: its three normals taken together.
    const t = i - (i % 3);
    const lean = [0, 1, 2].map((d) => Math.abs(turn.getComponent(t, d) + turn.getComponent(t + 1, d) + turn.getComponent(t + 2, d)));
    const axis = lean.indexOf(Math.max(...lean));
    const [across, up] = [[2, 1], [0, 2], [0, 1]][axis];
    uv[i * 2] = at.getComponent(i, across) / size[across] + 0.5;
    uv[i * 2 + 1] = at.getComponent(i, up) / size[up] + 0.5;
  }
  return geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// A round piece standing along y, `top` and `bottom` its radii: never so few sides that its outline
// shows them, and the rims of all but the smallest rolled over.
function drum(top, bottom, high, sides, rows = 1, open = false) {
  const r = Math.max(top, bottom);
  const round = Math.max(sides, r < 0.016 ? 8 : r < 0.03 ? 14 : 20);
  if (open || r < 0.016) return new THREE.CylinderGeometry(top, bottom, high, round, rows, open);
  const c = Math.min(0.006, high * 0.25, r * 0.2);
  const line = [[0, -high / 2], [bottom - c, -high / 2], [bottom - c * 0.3, -high / 2 + c * 0.3], [bottom, -high / 2 + c],
    [top, high / 2 - c], [top - c * 0.3, high / 2 - c * 0.3], [top - c, high / 2], [0, high / 2]];
  return smoothed(new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)), round), 0.9);
}

// A thick piece cut to an outline of [x, y] points, d thick along z about its middle, its edges
// rolled over by a small bevel.
function cut(outline, d) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const bevel = Math.min(0.02, d / 3);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 3 });
  geometry.translate(0, 0, -(d - 2 * bevel) / 2);
  return smoothed(geometry, 0.9);
}

// A flat sheet of plate d thick cut to an outline, its face at z = 0 and its edges pressed over, so
// they stay inside the outline; its uv as plate() gives it.
function pressed(outline, d, scale = 0.5) {
  const bevel = d * 0.45;
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 });
  geometry.translate(0, 0, bevel - d);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * scale, uv.getY(i) * scale);
  return smoothed(geometry, 0.6);
}

// A cushion cut to an outline, d thick, its edges rolled round by a bevel of four steps.
function soft(outline, d) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const bevel = Math.min(0.03, d * 0.4);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.002, d - 2 * bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelOffset: -bevel * 0.8, bevelSegments: 4, curveSegments: 3 });
  geometry.translate(0, 0, -Math.max(0.002, d - 2 * bevel) / 2);
  return smoothed(geometry, 1.1);
}

// Outlines: a rectangle w by h with rounded corners r (top ones `top`), about its middle; and one
// with its top corners cut off by c.
function rounded(w, h, r, top = r) {
  const out = [];
  const arc = (cx, cy, rad, a0) => {
    for (let k = 0; k <= 5; k += 1) {
      const a = a0 + (k * Math.PI) / 10;
      out.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
    }
  };
  arc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2);
  arc(w / 2 - top, h / 2 - top, top, 0);
  arc(-w / 2 + top, h / 2 - top, top, Math.PI / 2);
  arc(-w / 2 + r, -h / 2 + r, r, Math.PI);
  return out;
}
const chamfered = (w, h, c) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c]];

// A bar from a to b, w wide and h deep, its depth laid along `up`.
function bar(a, b, w, h, up) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const geometry = box(w, h, from.distanceTo(to), 0.01);
  const turn = new THREE.Matrix4().lookAt(from, to, new THREE.Vector3(...up));
  turn.setPosition(from.clone().lerp(to, 0.5));
  return geometry.applyMatrix4(turn);
}

// A bar from a to b as bar() lays it, its two edges on the side away from `up` bevelled by c.
function beam(a, b, w, h, up, c) {
  const shape = new THREE.Shape([[-w / 2, h / 2], [-w / 2, -h / 2 + c], [-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2]].map(([x, y]) => new THREE.Vector2(x, y)));
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const long = from.distanceTo(to);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: long, bevelEnabled: false });
  geometry.translate(0, 0, -long / 2);
  const turn = new THREE.Matrix4().lookAt(from, to, new THREE.Vector3(...up));
  turn.setPosition(from.clone().lerp(to, 0.5));
  return smoothed(geometry, 0.9).applyMatrix4(turn);
}

// One panel of the lining, moulded: its four corners a, b, c, d in turn with a uv at each, its middle
// raised off them by `rise` within a sloping rim `rim` wide whose normals roll from the side to the face.
function moulded(corners, uvs, n, rise = 0.004, rim = 0.007) {
  const at = corners.map((p) => new THREE.Vector3(...p));
  const position = [...at.map((p) => p.toArray())];
  const normal = [];
  const uv = [...uvs];
  const inner = [];
  at.forEach((p, i) => {
    const [next, last] = [at[(i + 1) % 4], at[(i + 3) % 4]];
    const [e1, e2] = [next.clone().sub(p), last.clone().sub(p)];
    const [k1, k2] = [Math.min(0.2, rim / (e1.length() || 1)), Math.min(0.2, rim / (e2.length() || 1))];
    const out = e1.normalize().add(e2.normalize()).negate();
    normal.push(out.multiplyScalar(0.8).add(n).normalize().toArray());
    const lay = (a, b, c) => a.map((v, d) => v + (b[d] - v) * k1 + (c[d] - v) * k2);
    inner.push(new THREE.Vector3(...lay(p.toArray(), next.toArray(), last.toArray())).addScaledVector(n, rise).toArray());
    uv.push(lay(uvs[i], uvs[(i + 1) % 4], uvs[(i + 3) % 4]));
  });
  position.push(...inner);
  for (let i = 0; i < 4; i += 1) normal.push(n.toArray());
  const index = [4, 5, 6, 4, 6, 7];
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    index.push(i, j, j + 4, i, j + 4, i + 4);
  }
  const wound = new THREE.Vector3().crossVectors(at[1].clone().sub(at[0]), at[2].clone().sub(at[0])).dot(n) > 0;
  if (!wound) for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position.flat(), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal.flat(), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2));
  geometry.setIndex(index);
  return geometry;
}

// The tube's cross-section, the wall's half seen from the passage: [across, up] at angle a round
// it, a from PIPE_LOW (the floor on one side) over the top to PI - PIPE_LOW (the other side).
const section = (a, r = PIPE) => [r * Math.cos(a), PIPE_UP + r * Math.sin(a)];

// Cross sections of the pressed seat shell and its cloth insert, from the pan to the headrest.
function seatBack(profile, roundness) {
  const columns = 24;
  const solid = grid(profile.length - 1, columns, (i, j) => {
    const [y, half, z, depth] = profile[i];
    const a = (j * TAU) / columns;
    const x = Math.cos(a);
    const front = Math.sin(a);
    const round = (v) => Math.sign(v) * Math.abs(v) ** roundness;
    return [[half * round(x), y, z + depth * round(front)], [x, 0, front], [j / columns, y]];
  });
  solid.computeVertexNormals();
  const normals = solid.attributes.normal;
  const n = new THREE.Vector3();
  for (let i = 0; i < profile.length; i += 1) {
    const start = i * (columns + 1);
    const end = start + columns;
    n.fromBufferAttribute(normals, start).add(new THREE.Vector3().fromBufferAttribute(normals, end)).normalize();
    for (const j of [start, end]) normals.setXYZ(j, n.x, n.y, n.z);
  }
  return solid;
}

///////////////
// Textures, drawn once
///////////////

const CELL = 160;                                   // pixels in each panel of the atlas
const CELLS = 8;                                    // panels along each side of it
const KINDS = { toggles: 0, buttons: 1, dials: 2, lamps: 3, grille: 4, plate: 5, knobs: 6, sliders: 7 };
// The keys' colours: mostly warm amber, some red, now and then blue or a warm white (34, 37, 39).
const CAPS = ['#FFC879', '#E8553F', '#FFA22E', '#FFB850', '#6A92FF', '#FFA22E', '#E8553F', '#F4E9D4'];
const LIT = { buttons: 0.84, lamps: 0.81, plate: 0.78 };  // how many keys of each kind are lit: those whose scatter is over this
const ALARM = new THREE.Color('#FF2A1A');           // the master alarm's red
const CEILING = '#C4CBD3';                          // the most the glass lets through of any light (build)
const TOGGLE_AT = [0.68, 0.28].flatMap((v) => [0, 1, 2, 3, 4, 5].map((j) => [(j + 0.5) / 6, v]));
const CAP_AT = [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((j) => [(j + 0.5) / 4, 1 - (r + 0.5) / 3]));

// The atlas of panels: 64 small panels of eight kinds, and the glow of the keys lit on them.
function atlas() {
  const size = CELL * CELLS;
  const painted = [];
  const draw = (lit) => (pen) => {
    pen.fillStyle = lit ? '#000000' : '#101113';
    pen.fillRect(0, 0, size, size);
    for (let c = 0; c < CELLS * CELLS; c += 1) {
      pen.save();
      pen.translate((c % CELLS) * CELL, Math.floor(c / CELLS) * CELL);
      panel(pen, c, lit);
      pen.restore();
    }
  };
  for (const lit of [false, true]) painted.push(canvasTex(size, size, draw(lit)));
  return { map: painted[0], glow: painted[1], relief: relief(painted[0].image) };
}

// One panel of the atlas, c its number; kind is c % 8. Black and dark grey faces with thin grey
// line work over them, as the set's panels are drawn (34), and small square keys.
function panel(pen, c, lit) {
  const kind = c % CELLS;
  const r = (k) => hash(c * 17 + k);
  const C = CELL;
  const tone = r(1);
  const face = tone < 0.45 ? '#232428' : tone < 0.8 ? '#303236' : '#424449';
  const ink = '#70747B';
  if (!lit) {
    pen.fillStyle = face;
    pen.fillRect(1, 1, C - 2, C - 2);
    pen.strokeStyle = '#0A0A0B';
    pen.lineWidth = 3;
    pen.strokeRect(2.5, 2.5, C - 5, C - 5);
    pen.strokeStyle = 'rgba(150,154,160,0.28)';
    pen.lineWidth = 1.5;
    pen.beginPath();
    pen.moveTo(4, C - 4);
    pen.lineTo(4, 4);
    pen.lineTo(C - 4, 4);
    pen.stroke();
    // Line work: a frame or two inside, and a run of schematic lines.
    pen.strokeStyle = ink;
    pen.lineWidth = 1.3;
    const frames = 1 + Math.floor(r(2) * 2);
    for (let f = 0; f < frames; f += 1) {
      const x = 10 + r(3 + f) * C * 0.3;
      const y = 10 + r(5 + f) * C * 0.3;
      pen.strokeRect(x, y, C * (0.35 + r(7 + f) * 0.3), C * (0.3 + r(9 + f) * 0.35));
    }
    pen.beginPath();
    let [x, y] = [12 + r(11) * C * 0.6, C - 12];
    pen.moveTo(x, y);
    for (let k = 0; k < 3; k += 1) {
      if (k % 2) x = 12 + r(12 + k) * (C - 24);
      else y = 12 + r(12 + k) * (C - 24);
      pen.lineTo(x, y);
    }
    pen.stroke();
    pen.fillStyle = '#8A8D93';
    for (const [bx, by] of [[9, 9], [C - 9, 9], [9, C - 9], [C - 9, C - 9]]) pen.fillRect(bx - 2, by - 2, 4, 4);
  }
  // A square key at x, y, s across: a dark cap with a light rim; lit, its colour.
  // A square key at x, y, s across, in a worn metal bezel screwed to the panel: a dark cap with a
  // small lens in it; lit, the lens alone, in its colour.
  const key = (kx, ky, s, colour, on) => {
    const lens = Math.max(4, s * 0.55);
    if (lit) {
      if (!on) return;
      // Lit from behind: its colour, paler where the bulb is and falling off toward the bezel.
      const edge = pen.createRadialGradient(kx, ky, 0, kx, ky, lens * 0.7);
      edge.addColorStop(0, 'rgba(255,248,232,0.35)');
      edge.addColorStop(0.35, 'rgba(255,248,232,0)');
      edge.addColorStop(0.5, 'rgba(0,0,0,0.05)');
      edge.addColorStop(1, 'rgba(0,0,0,0.72)');
      for (const fill of [colour, edge]) {
        pen.fillStyle = fill;
        pen.fillRect(kx - lens / 2, ky - lens / 2, lens, lens);
      }
      return;
    }
    const b = s / 2 + 3;
    pen.fillStyle = '#4C4F54';
    pen.fillRect(kx - b, ky - b, 2 * b, 2 * b);
    pen.fillStyle = 'rgba(200,196,188,0.45)';
    pen.fillRect(kx - b, ky - b, 2 * b, 1.2);
    pen.fillRect(kx - b, ky - b, 1.2, 2 * b);
    pen.fillStyle = 'rgba(0,0,0,0.6)';
    pen.fillRect(kx - b, ky + b - 1.2, 2 * b, 1.2);
    pen.fillRect(kx + b - 1.2, ky - b, 1.2, 2 * b);
    if (s >= 14) {
      pen.fillStyle = '#9C9A94';
      pen.fillRect(kx - b + 1.5, ky - b + 1.5, 2, 2);
      pen.fillRect(kx + b - 3.5, ky + b - 3.5, 2, 2);
    }
    pen.fillStyle = '#141518';
    pen.fillRect(kx - s / 2, ky - s / 2, s, s);
    pen.fillStyle = on ? colour : '#2C2E33';
    pen.globalAlpha = on ? 0.6 : 1;
    pen.fillRect(kx - lens / 2, ky - lens / 2, lens, lens);
    pen.globalAlpha = 1;
  };
  const label = (lx, ly, w) => {
    if (lit) return;
    pen.fillStyle = '#9A9DA3';
    pen.fillRect(lx - w / 2, ly, w, 2.5);
  };
  if (kind === KINDS.toggles) {
    TOGGLE_AT.forEach(([u, v], q) => {
      const tx = u * C;
      const ty = (1 - v) * C;
      key(tx, ty - 22, 8, CAPS[Math.floor(r(q + 80) * 3)], r(q + 90) > 0.55);
      if (lit) return;
      pen.fillStyle = '#0D0D0E';
      pen.fillRect(tx - 8, ty - 8, 16, 16);
      pen.fillStyle = '#A3A6AB';
      pen.beginPath();
      pen.arc(tx, ty, 5, 0, TAU);
      pen.fill();
      label(tx, ty + 12, 14);
    });
  } else if (kind === KINDS.buttons) {
    CAP_AT.forEach(([u, v], q) => key(u * C, (1 - v) * C, 24, CAPS[Math.floor(r(q + 3) * CAPS.length)], r(q + 40) > LIT.buttons));
  } else if (kind === KINDS.dials) {
    for (const [dx, k] of [[C * 0.29, 1], [C * 0.71, 2]]) {
      const dy = C * 0.46;
      if (lit) {
        pen.fillStyle = 'rgba(255,200,140,0.22)';
        pen.beginPath();
        pen.arc(dx, dy, 26, 0, TAU);
        pen.fill();
        continue;
      }
      pen.fillStyle = '#5F6268';
      pen.beginPath();
      pen.arc(dx, dy, 32, 0, TAU);
      pen.fill();
      pen.fillStyle = '#0A0B0C';
      pen.beginPath();
      pen.arc(dx, dy, 28, 0, TAU);
      pen.fill();
      pen.strokeStyle = '#E4E6EA';
      pen.lineWidth = 1.6;
      for (let t = 0; t <= 10; t += 1) {
        const a = Math.PI * 0.75 + (t / 10) * Math.PI * 1.5;
        pen.beginPath();
        pen.moveTo(dx + Math.cos(a) * 19, dy + Math.sin(a) * 19);
        pen.lineTo(dx + Math.cos(a) * 25, dy + Math.sin(a) * 25);
        pen.stroke();
      }
      const a = Math.PI * 0.75 + r(k + 9) * Math.PI * 1.5;
      pen.strokeStyle = '#FFA040';
      pen.lineWidth = 2.4;
      pen.beginPath();
      pen.moveTo(dx, dy);
      pen.lineTo(dx + Math.cos(a) * 22, dy + Math.sin(a) * 22);
      pen.stroke();
      label(dx, dy + 42, 30);
    }
  } else if (kind === KINDS.lamps) {
    for (let row = 0; row < 3; row += 1) {
      for (let j = 0; j < 6; j += 1) {
        key((j + 0.5) * (C / 6), C * (0.24 + row * 0.26), 14, CAPS[Math.floor(r(row * 7 + j) * 6)], r(row * 7 + j + 50) > LIT.lamps);
      }
      label(C / 2, C * (0.24 + row * 0.26) + 12, C * 0.6);
    }
  } else if (kind === KINDS.grille) {
    if (!lit) {
      pen.fillStyle = '#08090A';
      for (let gy = 20; gy < C - 20; gy += 10) pen.fillRect(16, gy, C - 32, 5);
      if (r(5) > 0.6) {
        pen.fillStyle = '#9C3A2A';
        pen.fillRect(16, C - 18, C - 32, 6);
      }
    }
  } else if (kind === KINDS.plate) {
    // Mostly bare, a short column of keys down one side.
    const kx = r(20) > 0.5 ? C * 0.8 : C * 0.2;
    for (let q = 0; q < 3; q += 1) key(kx, C * (0.3 + q * 0.2), 16, CAPS[Math.floor(r(q + 21) * CAPS.length)], r(q + 25) > LIT.plate);
  } else if (kind === KINDS.knobs) {
    for (let j = 0; j < 3; j += 1) {
      const kx = (j + 0.5) * (C / 3);
      const ky = C * 0.5;
      key(kx, ky - 34, 9, CAPS[2], r(j + 60) > 0.5);
      if (lit) continue;
      pen.strokeStyle = '#A9ACB2';
      pen.lineWidth = 1.3;
      for (let t = 0; t < 7; t += 1) {
        const a = Math.PI * 0.8 + (t / 6) * Math.PI * 1.4;
        pen.beginPath();
        pen.moveTo(kx + Math.cos(a) * 18, ky + Math.sin(a) * 18);
        pen.lineTo(kx + Math.cos(a) * 23, ky + Math.sin(a) * 23);
        pen.stroke();
      }
      pen.fillStyle = '#0C0D0E';
      pen.beginPath();
      pen.arc(kx, ky, 14, 0, TAU);
      pen.fill();
      const a = Math.PI * 0.8 + r(j + 20) * Math.PI * 1.4;
      pen.strokeStyle = '#E8EAEE';
      pen.lineWidth = 3;
      pen.beginPath();
      pen.moveTo(kx, ky);
      pen.lineTo(kx + Math.cos(a) * 13, ky + Math.sin(a) * 13);
      pen.stroke();
      label(kx, ky + 30, 26);
    }
  } else {
    for (let j = 0; j < 4; j += 1) {
      const sx = (j + 0.5) * (C / 4);
      key(sx, 20, 10, CAPS[j % 2 ? 0 : 2], r(j + 70) > 0.4);
      if (lit) continue;
      pen.fillStyle = '#060607';
      pen.fillRect(sx - 3, 34, 6, C - 64);
      const sy = 38 + r(j + 30) * (C - 78);
      pen.fillStyle = '#B9BCC1';
      pen.fillRect(sx - 11, sy, 22, 9);
    }
  }
  if (!lit) worn(pen, c, kind);
}

// Over a drawn panel: on the bare kinds small raised blocks, each lit along its top and left edge
// and shaded along the others (relief() reads them as standing off the face); a seam across
// most panels with screws along it; and grime gathered low and in the corners, with a few scuffs.
function worn(pen, c, kind) {
  const r = (k) => hash(c * 31 + k * 7.3);
  const C = CELL;
  const block = (x, y, w, h) => {
    pen.fillStyle = '#0A0A0B';
    pen.fillRect(x - 1, y - 1, w + 3, h + 3);
    pen.fillStyle = r(x + y) < 0.5 ? '#3C3E43' : '#4A4C51';
    pen.fillRect(x, y, w, h);
    pen.fillStyle = 'rgba(190,194,200,0.5)';
    pen.fillRect(x, y, w, 1.5);
    pen.fillRect(x, y, 1.5, h);
    pen.fillStyle = 'rgba(0,0,0,0.55)';
    pen.fillRect(x, y + h - 1.5, w, 1.5);
    pen.fillRect(x + w - 1.5, y, 1.5, h);
    if (w > 14 && h > 10) {
      pen.fillStyle = '#9A9DA2';
      pen.fillRect(x + 3, y + 3, 2.5, 2.5);
      pen.fillRect(x + w - 5.5, y + h - 5.5, 2.5, 2.5);
    }
  };
  if (kind === KINDS.plate || kind === KINDS.grille || kind === KINDS.sliders) {
    const count = kind === KINDS.plate ? 7 : 3;
    const half = kind === KINDS.plate && r(99) > 0.5;
    for (let i = 0; i < count; i += 1) {
      const w = 10 + r(i + 1) * 34;
      const h = 8 + r(i + 11) * 22;
      const x = (half ? 0.08 : 0.38) * C + r(i + 21) * (C * 0.52 - w);
      const y = 10 + r(i + 31) * (C - 20 - h);
      if (kind !== KINDS.plate && y > 18 && y + h < C - 18) continue;
      block(x, y, w, h);
    }
  }
  if (r(40) > 0.3) {
    const across = r(41) > 0.5;
    const at = C * (0.25 + 0.5 * r(42));
    pen.fillStyle = '#060607';
    if (across) pen.fillRect(4, at, C - 8, 2);
    else pen.fillRect(at, 4, 2, C - 8);
    pen.fillStyle = '#85888E';
    for (let k = 0; k < 4; k += 1) {
      const t = 14 + (k * (C - 28)) / 3;
      if (across) pen.fillRect(t - 2, at - 6, 4, 4);
      else pen.fillRect(at - 6, t - 2, 4, 4);
    }
  }
  const low = pen.createLinearGradient(0, C * 0.55, 0, C);
  low.addColorStop(0, 'rgba(40,30,20,0)');
  low.addColorStop(1, `rgba(40,30,20,${0.25 + 0.3 * r(50)})`);
  pen.fillStyle = low;
  pen.fillRect(0, 0, C, C);
  for (const [x, y] of [[0, 0], [C, 0], [0, C], [C, C]]) {
    const corner = pen.createRadialGradient(x, y, 0, x, y, C * 0.35);
    corner.addColorStop(0, 'rgba(25,18,12,0.45)');
    corner.addColorStop(1, 'rgba(25,18,12,0)');
    pen.fillStyle = corner;
    pen.fillRect(0, 0, C, C);
  }
  pen.strokeStyle = 'rgba(170,172,176,0.22)';
  pen.lineWidth = 0.8;
  for (let i = 0; i < 5; i += 1) {
    const x = r(60 + i) * C;
    const y = r(70 + i) * C;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + (r(80 + i) - 0.5) * 40, y + (r(90 + i) - 0.5) * 14);
    pen.stroke();
  }
}

// Steel deck plates with worn edges, recessed fixings and fine scuffs.
function deckTexture() {
  const texture = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#565250';
    pen.fillRect(0, 0, w, h);
    weathering(pen, w, h, { cols: 2, rows: 2, seed: 36 });
    pen.strokeStyle = '#393635';
    pen.lineWidth = 3;
    pen.strokeRect(1.5, 1.5, w - 3, h - 3);
    for (let i = 0; i < 210; i += 1) {
      pen.fillStyle = i % 4 ? 'rgba(28,22,19,0.19)' : 'rgba(204,193,173,0.25)';
      pen.fillRect(hash(i + 101) * w, hash(i + 818) * h, 0.7 + 8 * hash(i + 72), 0.75);
    }
    for (const x of [10, 118, 138, w - 10]) for (const y of [10, 118, 138, h - 10]) {
      pen.fillStyle = '#332F2E';
      pen.beginPath();
      pen.arc(x, y, 2.3, 0, TAU);
      pen.fill();
      pen.fillStyle = '#827B70';
      pen.fillRect(x - 1, y - 0.5, 2, 1);
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// The round gauge on the back wall: a dark face, light marks and an amber needle.
// Dust on a pane, its uv 0 to 1 across and along: nearly clear in the middle, a haze thickening
// toward the frames with grime gathered along them, faint arcs where the glass was wiped, short
// dried runs and specks near the edges. Its alpha is the dust.
function dustTexture() {
  return canvasTex(256, 256, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    const edgeOf = (x, y) => Math.min(x, w - x, y, h - y) / w;
    const haze = pen.createRadialGradient(w / 2, h / 2, w * 0.22, w / 2, h / 2, w * 0.74);
    haze.addColorStop(0, 'rgba(255,255,255,0)');
    haze.addColorStop(1, 'rgba(255,255,255,0.4)');
    pen.fillStyle = haze;
    pen.fillRect(0, 0, w, h);
    for (const [x0, y0, x1, y1] of [[0, 0, 0.18 * w, 0], [w, 0, 0.82 * w, 0], [0, 0, 0, 0.18 * h], [0, h, 0, 0.82 * h]]) {
      const edge = pen.createLinearGradient(x0, y0, x1, y1);
      edge.addColorStop(0, 'rgba(255,255,255,0.55)');
      edge.addColorStop(1, 'rgba(255,255,255,0)');
      pen.fillStyle = edge;
      pen.fillRect(0, 0, w, h);
    }
    pen.lineCap = 'round';
    for (let i = 0; i < 7; i += 1) {
      const [x, y] = [w * (0.2 + 0.6 * hash(i + 800)), h * (0.2 + 0.6 * hash(i + 830))];
      const radius = w * (0.25 + 0.3 * hash(i + 860));
      const from = hash(i + 890) * TAU;
      pen.strokeStyle = `rgba(255,255,255,${0.025 + 0.03 * hash(i + 920)})`;
      pen.lineWidth = 10 + 16 * hash(i + 950);
      pen.beginPath();
      pen.arc(x, y, radius, from, from + 0.8 + 1.2 * hash(i + 980));
      pen.stroke();
    }
    for (let i = 0; i < 30; i += 1) {
      const x = hash(i + 1000) * w;
      const top = hash(i + 1040) > 0.5;
      const y = top ? 0 : h * (0.86 + 0.1 * hash(i + 1060));
      const long = 6 + 22 * hash(i + 1080);
      const run = pen.createLinearGradient(0, y, 0, y + long);
      run.addColorStop(0, 'rgba(255,255,255,0.22)');
      run.addColorStop(1, 'rgba(255,255,255,0)');
      pen.fillStyle = run;
      pen.fillRect(x, y, 1 + 1.5 * hash(i + 1120), long);
    }
    for (let i = 0; i < 300; i += 1) {
      const x = hash(i + 3) * w;
      const y = hash(i + 501) * h;
      const near = edgeOf(x, y);
      if (near > 0.22 && hash(i + 61) > 0.2) continue;
      pen.fillStyle = `rgba(255,255,255,${(0.06 + 0.35 * Math.max(0, 0.25 - near)) * hash(i + 77)})`;
      pen.beginPath();
      pen.arc(x, y, 1 + 3 * hash(i + 41), 0, TAU);
      pen.fill();
    }
  });
}

// A stain where two plates meet, its seam down the middle of the card (u across, v along the
// seam): rust darkest in the seam, grime spreading from it in ragged patches. Its alpha is the stain.
function stainTexture() {
  return canvasTex(64, 128, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    for (let i = 0; i < 90; i += 1) {
      const y = hash(i + 7) * h;
      const spread = (hash(i + 37) ** 1.5) * w * 0.45;
      const x = w / 2 + (hash(i + 67) > 0.5 ? 1 : -1) * spread;
      const r = 2 + 9 * hash(i + 97) * (1 - spread / w);
      const tone = hash(i + 127) > 0.4 ? '168,86,38' : '58,40,26';
      pen.fillStyle = `rgba(${tone},${0.16 + 0.3 * (1 - spread / (w * 0.45))})`;
      pen.beginPath();
      pen.ellipse(x, y, r, r * (1.5 + hash(i + 157)), 0, 0, TAU);
      pen.fill();
    }
    pen.fillStyle = 'rgba(120,58,22,0.7)';
    pen.fillRect(w / 2 - 2, 0, 4, h);
  });
}

// Worn upholstery, a metre of it: a mottled hide, darker creases where it folds, lighter rubbed
// patches, and seams with stitching every quarter metre down it. Its relief comes from the same
// canvas (relief()).
function upholstery(base) {
  return canvasTex(512, 512, (pen, w, h) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i += 1) {
      pen.fillStyle = i % 2 ? 'rgba(20,14,8,0.09)' : 'rgba(255,245,225,0.06)';
      pen.fillRect(hash(i + 7) * w, hash(i + 2607) * h, 2 + 5 * hash(i + 91), 1 + 3 * hash(i + 191));
    }
    for (let i = 0; i < 14; i += 1) {
      const rub = pen.createRadialGradient(hash(i + 300) * w, hash(i + 330) * h, 0, hash(i + 300) * w, hash(i + 330) * h, 30 + 60 * hash(i + 360));
      rub.addColorStop(0, 'rgba(255,240,215,0.16)');
      rub.addColorStop(1, 'rgba(255,240,215,0)');
      pen.fillStyle = rub;
      pen.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 40; i += 1) {
      const [x, y] = [hash(i + 500) * w, hash(i + 540) * h];
      const long = 20 + 70 * hash(i + 580);
      const way = (hash(i + 620) - 0.5) * 0.9;
      pen.strokeStyle = 'rgba(12,8,5,0.5)';
      pen.lineWidth = 1.5 + 2 * hash(i + 660);
      pen.beginPath();
      pen.moveTo(x, y);
      pen.quadraticCurveTo(x + long * 0.5, y + long * way + 6 * (hash(i + 700) - 0.5), x + long, y + long * way * 0.6);
      pen.stroke();
      pen.strokeStyle = 'rgba(255,240,220,0.14)';
      pen.lineWidth = 1;
      pen.beginPath();
      pen.moveTo(x, y - 2);
      pen.quadraticCurveTo(x + long * 0.5, y - 2 + long * way, x + long, y - 2 + long * way * 0.6);
      pen.stroke();
    }
    for (let k = 0; k < 4; k += 1) {
      const y = ((k + 0.5) * h) / 4;
      pen.fillStyle = 'rgba(8,6,4,0.8)';
      pen.fillRect(0, y - 2, w, 4);
      pen.fillStyle = 'rgba(255,240,220,0.2)';
      pen.fillRect(0, y + 2, w, 1.5);
      pen.fillStyle = 'rgba(225,210,185,0.55)';
      for (let x = 2; x < w; x += 9) {
        pen.fillRect(x, y - 8, 4, 1.4);
        pen.fillRect(x + 4, y + 6, 4, 1.4);
      }
    }
  });
}

function gaugeTexture() {
  return canvasTex(192, 192, (pen, w) => {
    const c = w / 2;
    pen.fillStyle = '#0B0C0D';
    pen.fillRect(0, 0, w, w);
    pen.strokeStyle = '#D9DCE0';
    for (let t = 0; t <= 24; t += 1) {
      const a = Math.PI * 0.7 + (t / 24) * Math.PI * 1.6;
      pen.lineWidth = t % 4 ? 1.5 : 3;
      pen.beginPath();
      pen.moveTo(c + Math.cos(a) * (t % 4 ? 70 : 62), c + Math.sin(a) * (t % 4 ? 70 : 62));
      pen.lineTo(c + Math.cos(a) * 80, c + Math.sin(a) * 80);
      pen.stroke();
    }
    pen.strokeStyle = '#FFA040';
    pen.lineWidth = 4;
    pen.beginPath();
    pen.moveTo(c, c);
    pen.lineTo(c + Math.cos(-0.6) * 66, c + Math.sin(-0.6) * 66);
    pen.stroke();
    pen.fillStyle = '#6E7176';
    pen.beginPath();
    pen.arc(c, c, 9, 0, TAU);
    pen.fill();
    pen.fillStyle = '#E8553F';
    pen.fillRect(c - 16, c + 34, 32, 10);
  });
}

// The light through a moulded lens, white times the lens's colour: full in the middle, falling off
// toward the rim.
function capTexture() {
  return canvasTex(64, 64, (pen, w, h) => {
    const body = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.68);
    for (const [at, tone] of [[0, 255], [0.45, 236], [0.75, 168], [1, 92]]) body.addColorStop(at, `rgb(${tone},${tone},${tone})`);
    pen.fillStyle = body;
    pen.fillRect(0, 0, w, h);
  });
}

// The ceiling lamps' ribbed diffuser over two tubes.
function lampTexture() {
  return canvasTex(256, 64, (pen, w, h) => {
    const tubes = pen.createLinearGradient(0, 0, 0, h);
    for (const [at, tone] of [[0, 96], [0.16, 176], [0.3, 255], [0.42, 214], [0.5, 196], [0.58, 214], [0.7, 255], [0.84, 176], [1, 96]]) tubes.addColorStop(at, `rgb(${tone},${tone},${tone})`);
    pen.fillStyle = tubes;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(60,44,28,0.16)';
    for (let x = 0; x < w; x += 8) pen.fillRect(x, 0, 2, h);
    const ends = pen.createLinearGradient(0, 0, w, 0);
    for (const [at, alpha] of [[0, 0.7], [0.1, 0], [0.9, 0], [1, 0.7]]) ends.addColorStop(at, `rgba(44,30,18,${alpha})`);
    pen.fillStyle = ends;
    pen.fillRect(0, 0, w, h);
  });
}

// The tube in each strip sits behind a blue diffuser. The second map feathers its spill onto
// the adjacent panelling without using a light for every fixture.
function stripMaterials() {
  const diffuser = canvasTex(128, 32, (pen, w, h) => {
    const lens = pen.createLinearGradient(0, 0, 0, h);
    lens.addColorStop(0, '#496B8A');
    lens.addColorStop(0.18, '#A7DDF6');
    lens.addColorStop(0.44, '#E6F8FF');
    lens.addColorStop(0.65, '#C1EEFF');
    lens.addColorStop(1, '#527E9C');
    pen.fillStyle = lens;
    pen.fillRect(0, 0, w, h);
    const ends = pen.createLinearGradient(0, 0, w, 0);
    for (const [at, alpha] of [[0, 0.7], [0.06, 0], [0.94, 0], [1, 0.7]]) ends.addColorStop(at, `rgba(12,25,42,${alpha})`);
    pen.fillStyle = ends;
    pen.fillRect(0, 0, w, h);
  });
  const scatter = canvasTex(128, 64, (pen, w, h) => {
    const band = pen.createLinearGradient(0, 0, 0, h);
    for (const [at, alpha] of [[0, 0], [0.2, 0.08], [0.5, 0.46], [0.8, 0.08], [1, 0]]) band.addColorStop(at, `rgba(92,178,225,${alpha})`);
    pen.fillStyle = band;
    pen.fillRect(0, 0, w, h);
    const ends = pen.createLinearGradient(0, 0, w, 0);
    for (const [at, alpha] of [[0, 0], [0.1, 1], [0.9, 1], [1, 0]]) ends.addColorStop(at, `rgba(255,255,255,${alpha})`);
    pen.globalCompositeOperation = 'destination-in';
    pen.fillStyle = ends;
    pen.fillRect(0, 0, w, h);
  });
  return {
    diffuser: new THREE.MeshBasicMaterial({ map: diffuser, fog: false, toneMapped: false }),
    scatter: new THREE.MeshBasicMaterial({ map: scatter, fog: false, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
}

///////////////
// The displays
///////////////

const HUE = { blocked: '#FF5A36', done: '#6DFFA8', unknown: '#FFB627', working: '#7CCBFF', idle: '#A8B4BE' };
const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNKNOWN', working: 'WORKING', idle: 'STANDING BY' };
const PHOSPHOR = '#86FFB8';
const SKY = new THREE.Color();                      // the light of hyperspace, as the shared hyperdrive gives it
const PLOT = 2.6;                                   // seconds the navicomputer's figures run

// Lines across a screen, as on a tube.
function scan(pen, w, h) {
  pen.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// The middle display: the space's sessions, each with its state, or how to start a space.
function drawSessions(pen, w, h, view) {
  pen.fillStyle = '#020B07';
  pen.fillRect(0, 0, w, h);
  if (view.dark) return;
  const bloom = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.7);
  bloom.addColorStop(0, 'rgba(40,140,90,0.28)');
  bloom.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = bloom;
  pen.fillRect(0, 0, w, h);
  const u = w / 512;
  pen.fillStyle = 'rgba(134,255,184,0.14)';
  pen.fillRect(0, 0, w, 52 * u);
  text(pen, 'SESSIONS', 18 * u, 38 * u, { font: `700 ${Math.round(32 * u)}px ${FACE}`, color: PHOSPHOR, track: `${Math.round(3 * u)}px` });
  if (view.empty) {
    const words = 'No space yet: press Shift N';
    text(pen, words, w / 2, h * 0.58, { font: fitFont(pen, words, w * 0.9, Math.round(44 * u), FACE, 700, 1), color: '#E8FFF0', align: 'center' });
  } else if (!view.sessions.length) {
    text(pen, 'NO SESSIONS', w / 2, h * 0.58, { font: `700 ${Math.round(40 * u)}px ${FACE}`, color: PHOSPHOR, align: 'center', track: `${Math.round(3 * u)}px` });
  } else {
    const most = 6;
    const shown = view.sessions.slice(0, view.sessions.length > most ? most - 1 : most);
    const slot = (h - 66 * u) / most;
    shown.forEach((entry, i) => {
      const y = 62 * u + slot * (i + 0.62);
      const hue = HUE[entry.status] ?? HUE.unknown;
      pen.fillStyle = hue;
      pen.beginPath();
      pen.arc(28 * u, y - 9 * u, 9 * u, 0, TAU);
      pen.fill();
      const word = WORD[entry.status] ?? WORD.unknown;
      pen.font = `600 ${Math.round(24 * u)}px ${FACE}`;
      const room = w - 70 * u - pen.measureText(word).width - 24 * u;
      const name = `${i + 1}  ${entry.name ?? ''}`;
      const font = fitFont(pen, name, room, Math.round(30 * u), FACE, 700, 0);
      let title = name;
      if (pen.measureText(name).width > room) {
        const letters = Array.from(name);
        let low = 0;
        let high = letters.length;
        while (high - low > 1) {
          const mid = Math.floor((low + high) / 2);
          if (pen.measureText(`${letters.slice(0, mid).join('')}…`).width <= room) low = mid;
          else high = mid;
        }
        title = `${letters.slice(0, low).join('')}…`;
      }
      text(pen, title, 48 * u, y, { font, color: '#E8FFF0' });
      text(pen, word, w - 18 * u, y, { font: `600 ${Math.round(24 * u)}px ${FACE}`, color: hue, align: 'right', track: `${Math.round(u)}px` });
    });
    if (view.sessions.length > most) {
      const more = `+ ${view.sessions.length - shown.length} MORE`;
      text(pen, more, 48 * u, 62 * u + slot * (most - 0.38), { font: `600 ${Math.round(24 * u)}px ${FACE}`, color: PHOSPHOR, track: `${Math.round(2 * u)}px` });
    }
  }
  scan(pen, w, h);
}

// The pilot's display: where the ship is, over the hyperdrive's readout, which every Star Wars
// ship shows alike (world/hyperdrive.js) and which takes the whole display through the jump.
// Docked, the grid of the bay running away to the middle, its cross-hair following the yoke;
// lifting off, the course out of the bay and the ship's dot along it; dropping out or in orbit,
// the planet, its ring and the ship going round; and the navicomputer's figures and course while
// it runs them, with what it is doing noted on the readout.
const READOUT = 0.3;                                // the part of the display's height the readout takes, at its foot
function drawNav(pen, w, h, view) {
  pen.fillStyle = '#020806';
  pen.fillRect(0, 0, w, h);
  if (view.dark) return;
  if (view.now.phase === 'jump' && view.plot === null) {
    readout(pen, 0, 0, w, h, view.now);
    scan(pen, w, h);
    return;
  }
  const band = Math.round(h * READOUT);
  const fit = 0.86;                                 // the picture, drawn smaller to stand clear of the readout
  pen.save();
  pen.translate((w * (1 - fit)) / 2, 0);
  pen.scale(fit, fit);
  const cx = w / 2;
  const cy = h * 0.44;
  const line = (points, colour, width = 2) => {
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.beginPath();
    points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.stroke();
  };
  const dot = (x, y, r, colour) => {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
  };
  const phase = view.phase;
  let note = '';
  const step = Math.floor(view.t * 2);
  if (view.plot !== null) {
    // Figures down the left, and the course drawn out across the right as they run.
    const rows = 8;
    const run = Math.floor(view.plot * 40);
    for (let i = 0; i < rows; i += 1) {
      const figures = [0, 1, 2].map((k) => String(Math.floor(hash(run * 13 + i * 7 + k) * 9000) + 1000)).join(' ');
      text(pen, figures, 14, 22 + i * 18, { font: `600 17px ${FACE}`, color: i === rows - 1 ? '#E8FFF0' : 'rgba(134,255,184,0.7)' });
    }
    const course = [];
    const reach = Math.min(1, view.plot * 1.4);
    for (let i = 0; i <= 24 * reach; i += 1) {
      const k = i / 24;
      course.push([w * 0.56 + k * w * 0.36, h * 0.72 - Math.sin(k * Math.PI * 0.9) * h * 0.42 + k * h * 0.1]);
    }
    line(course, '#FFB23A', 2.5);
    dot(w * 0.56, h * 0.72, 5, PHOSPHOR);
    if (reach === 1) dot(w * 0.92, h * 0.4, 7, '#FFB23A');
    note = view.plotting === 'HOME' ? 'COURSE: HOME' : 'COMPUTING';
  } else if (phase === 'orbit' || (phase === 'drop' && view.outside === 'orbit') || (phase === 'lift' && view.outside === 'orbit')) {
    const r = h * 0.22;
    const px = w * 0.42;
    pen.fillStyle = 'rgba(134,255,184,0.18)';
    pen.beginPath();
    pen.arc(px, cy, r, 0, TAU);
    pen.fill();
    pen.strokeStyle = PHOSPHOR;
    pen.lineWidth = 2;
    pen.stroke();
    pen.strokeStyle = 'rgba(134,255,184,0.6)';
    pen.beginPath();
    pen.ellipse(px, cy, r * 1.7, r * 0.42, -0.2, 0, TAU);
    pen.stroke();
    const a = step * 0.35;
    const [ox, oy] = [r * 2.3, r * 1.25];
    pen.setLineDash([4, 6]);
    pen.beginPath();
    pen.ellipse(px, cy, ox, oy, 0, 0, TAU);
    pen.stroke();
    pen.setLineDash([]);
    dot(px + Math.cos(a) * ox, cy + Math.sin(a) * oy, 6, '#FFB23A');
  } else if (phase === 'lift' || phase === 'drop' || phase === 'land') {
    // The bay seen from above: its walls, the mouth at the top, and the course out of it or in.
    const bay = [w * 0.3, h * 0.16, w * 0.4, h * 0.62];
    line([[bay[0], bay[1]], [bay[0], bay[1] + bay[3]], [bay[0] + bay[2], bay[1] + bay[3]], [bay[0] + bay[2], bay[1]]], 'rgba(134,255,184,0.75)');
    const course = [];
    for (let i = 0; i <= 20; i += 1) {
      const k = i / 20;
      course.push([cx + Math.sin(k * 2.2) * w * 0.06, bay[1] + bay[3] * 0.82 - k * h * 0.75]);
    }
    pen.setLineDash([6, 6]);
    line(course, '#FFB23A', 2);
    pen.setLineDash([]);
    const k = phase === 'lift' ? view.flight : 1 - view.flight;
    const at = course[Math.min(20, Math.max(0, Math.round(k * 20)))];
    dot(at[0], at[1], 6, '#FFB23A');
  } else {
    pen.strokeStyle = 'rgba(134,255,184,0.75)';
    pen.lineWidth = 2;
    for (let i = 1; i <= 6; i += 1) {
      const k = (i / 6) ** 1.8;
      pen.strokeRect(cx - w * 0.46 * k, cy - h * 0.36 * k, w * 0.92 * k, h * 0.72 * k);
    }
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
      pen.beginPath();
      pen.moveTo(cx, cy);
      pen.lineTo(cx + x * w * 0.46, cy + y * h * 0.36);
      pen.stroke();
    }
    const [sx, sy] = [cx + view.stick[0] * w * 0.3, cy - view.stick[1] * h * 0.25];
    pen.strokeStyle = '#FF6A3A';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(sx - 18, sy);
    pen.lineTo(sx + 18, sy);
    pen.moveTo(sx, sy - 14);
    pen.lineTo(sx, sy + 14);
    pen.stroke();
  }
  pen.restore();
  readout(pen, 0, h - band, w, band, view.now, note);
  scan(pen, w, h);
}

// The co-pilot's display: the ship from above, nose up, its deflector shield round it, spread
// evenly, angled to the rear, or doubled to the front as the deflector switch sets it.
const SHIELDS = ['DEFLECTORS', 'DEFLECTORS REAR', 'DOUBLE FRONT'];
function drawShields(pen, w, h, view) {
  pen.fillStyle = '#020806';
  pen.fillRect(0, 0, w, h);
  if (view.dark) return;
  const cx = w / 2;
  const cy = h * 0.46;
  const r = h * 0.26;
  const flying = view.phase !== 'docked';
  const mode = view.mode ?? 0;
  pen.strokeStyle = flying ? 'rgba(170,210,255,0.9)' : 'rgba(134,255,184,0.85)';
  pen.lineWidth = mode ? 2 : 3;
  pen.beginPath();
  pen.ellipse(cx, cy, r * 1.55, r * 1.4, 0, 0, TAU);
  pen.stroke();
  if (mode) {
    const [a0, a1] = mode === 1 ? [0.35, Math.PI - 0.35] : [Math.PI + 0.35, TAU - 0.35];
    for (const grow of [1, 1.12]) {
      pen.lineWidth = 6;
      pen.strokeStyle = '#FFB23A';
      pen.beginPath();
      pen.ellipse(cx, cy, r * 1.55 * grow, r * 1.4 * grow, 0, a0, a1);
      pen.stroke();
      if (mode === 1) break;
    }
  }
  pen.strokeStyle = PHOSPHOR;
  pen.lineWidth = 2;
  pen.beginPath();
  pen.arc(cx, cy + r * 0.1, r, -Math.PI / 2 + 0.28, Math.PI * 1.5 - 0.28);
  pen.lineTo(cx - r * 0.12, cy - r * 1.05);
  pen.lineTo(cx - r * 0.12, cy - r * 0.55);
  pen.lineTo(cx + r * 0.12, cy - r * 0.55);
  pen.lineTo(cx + r * 0.12, cy - r * 1.05);
  pen.closePath();
  pen.stroke();
  pen.strokeRect(cx - r * 1.12, cy - r * 0.75, r * 0.3, r * 0.5);
  pen.beginPath();
  pen.arc(cx, cy + r * 0.1, r * 0.3, 0, TAU);
  pen.stroke();
  const word = mode ? SHIELDS[mode] : flying ? 'DEFLECTORS UP' : 'DEFLECTORS';
  text(pen, word, cx, h - 14, { font: fitFont(pen, 'DEFLECTORS REAR', w * 0.9, 28, FACE, 700, 2), color: PHOSPHOR, align: 'center', track: '2px' });
  scan(pen, w, h);
}

// A display: a screen of w by h metres with its own canvas, ppm pixels to the metre.
function display(parent, name, w, h, ppm, at, turn) {
  const texture = canvasTex(Math.round(w * ppm), Math.round(h * ppm), () => {});
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  screen.name = name;
  screen.position.set(...at);
  screen.rotation.set(turn[0], turn[1], 0, 'YXZ');
  parent.add(screen);
  return { screen, texture, shown: '' };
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

///////////////
// build
///////////////

export function build({ zones }) {
  const tubeZone = zones.tube;
  const room = zones.cockpit;
  const deck = deckTexture();
  const panels = atlas();
  const floor = new THREE.MeshStandardMaterial({ map: deck, color: '#FFFFFF', roughness: 0.9, metalness: 0.2 });
  const face = new THREE.MeshStandardMaterial({ map: panels.map, emissiveMap: panels.glow, emissive: '#FFFFFF', emissiveIntensity: 1, color: '#FFFFFF', roughness: 0.62, metalness: 0.2 });
  if (panels.relief) {
    face.normalMap = panels.relief;
    face.normalScale.set(0.8, 0.8);
  }
  const metal = new THREE.MeshStandardMaterial({ color: '#565960', roughness: 0.56, metalness: 0.38 });
  const grey = new THREE.MeshStandardMaterial({ color: '#99999A', roughness: 0.55, metalness: 0.32 });
  const black = new THREE.MeshStandardMaterial({ color: '#222326', roughness: 0.66, metalness: 0.24 });
  const blackBoth = new THREE.MeshStandardMaterial({ color: '#1A1B1E', roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide });
  const plating = new THREE.MeshStandardMaterial({ color: '#2B2D31', roughness: 0.7, metalness: 0.3 });
  const frame = painted((pen, w, h) => {
    pen.fillStyle = '#71747A';
    pen.fillRect(0, 0, w, h);
    weathering(pen, w, h, { cols: 3, rows: 1, seed: 35, scorch: 0 });
  }, [256, 96], { metal: 0.24, rough: 0.72, bump: 0.009 });
  const canopyFrame = frame.clone();
  canopyFrame.color.set('#A89E92');
  canopyFrame.roughness = 0.46;
  canopyFrame.metalness = 0.6;
  const shell = new THREE.MeshStandardMaterial({ color: '#5D5955', roughness: 0.57, metalness: 0.22 });
  const hide = new THREE.MeshStandardMaterial({ color: '#746B5D', roughness: 0.85 });
  const rivet = new THREE.MeshStandardMaterial({ color: '#7C7F84', roughness: 0.4, metalness: 0.6 });
  const canopyFastener = rivet.clone();
  // Rust and grime at the joints of the canopy's plates: a stain drawn on a small transparent card.
  const rust = new THREE.MeshStandardMaterial({ map: stainTexture(), transparent: true, depthWrite: false, roughness: 0.95, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // The plates of the canopy's rings, a shade off the rings they are bolted to.
  const framePlate = canopyFrame.clone();
  framePlate.color.set('#8A8178');
  canopyFastener.color.set('#92877B');
  const seal = new THREE.MeshStandardMaterial({ color: '#363735', roughness: 0.85 });
  const padding = painted((pen, w, h) => {
    pen.fillStyle = '#9D9688';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i += 1) {
      pen.fillStyle = i % 3 ? 'rgba(43,35,28,0.12)' : 'rgba(227,214,193,0.17)';
      pen.fillRect(hash(i) * w, hash(i + 900) * h, 1 + 2 * hash(i + 17), 0.7);
    }
  }, [256, 256], { rough: 0.97, metal: 0, bump: 0.002 });
  // The seats' hide and cloth: worn upholstery with creases and stitched seams, in relief.
  for (const [cover, base, scale] of [[padding, '#9F9686', [2, 1.4]], [hide, '#7C705F', [2, 1.2]]]) {
    const map = upholstery(base);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(...scale);
    cover.map = map;
    cover.color.set('#FFFFFF');
    const bumps = relief(map.image);
    if (bumps) {
      bumps.wrapS = bumps.wrapT = THREE.RepeatWrapping;
      bumps.repeat.set(...scale);
      cover.normalMap = bumps;
      cover.normalScale.set(0.7, 0.7);
    }
    cover.bumpMap = null;
    cover.roughness = 0.78;
  }
  const pleat = padding.clone();
  pleat.color.set('#AAA396');
  const stitch = new THREE.MeshStandardMaterial({ color: '#9F907C', roughness: 1 });
  const gauge = gaugeTexture();
  const dial = new THREE.MeshStandardMaterial({ map: gauge, emissiveMap: gauge, emissive: '#6A665E', roughness: 0.3, metalness: 0.1 });
  const shared = surfaces();
  const rib = shared.frame;
  const { diffuser, scatter } = stripMaterials();
  const warm = basic('#FFE2B8', { fog: false });
  warm.map = lampTexture();
  const shade = basic('#141517', { fog: false });
  const lens = basic('#FFEBCF', { fog: false });
  lens.map = capTexture();
  // The lit caps: a steady and a blinking material in each colour; idle blinks them.
  const caps = CAPS.map((colour) => [basic(colour, { fog: false }), basic(colour, { fog: false })]);
  for (const cap of caps.flat()) cap.map = lens.map;
  const blinkers = caps.map(([, blinking], k) => ({ material: blinking, on: new THREE.Color(CAPS[k]), off: new THREE.Color(CAPS[k]).multiplyScalar(0.18) }));
  const steady = caps.map(([lit], k) => ({ material: lit, on: new THREE.Color(CAPS[k]) }));
  // The passage keeps the deck and steel it had; the cockpit's own are worn (wear.js): grime over
  // everything, paint chipped through to bare metal on what hands and boots reach, the most on the
  // canopy's frames and the deck.
  const tubeFloor = floor.clone();
  const tubeGrey = grey.clone();
  // Over the wear, photographed grain: bare steel, brushed metal, moulded enamel, tread plate,
  // leather and woven cloth, each at the size it has in life.
  const steel = { set: 'steel', setScale: 0.6, setStrength: [0.6, 1.2, 1] };
  const brushed = { set: 'metal', setScale: 0.4, setStrength: [1.2, 1.8, 1.1] };
  const enamel = { set: 'plastic', setScale: 0.35, setStrength: [0.8, 3, 1.2] };
  const tread = { set: 'plate', setScale: 0.5, setStrength: [0.6, 1.3, 0.9] };
  const leather = { set: 'leather', setScale: 0.45, setStrength: [0.55, 1.6, 1] };
  const cloth = { set: 'canvas', setScale: 0.22, setStrength: [0.7, 1.5, 0.8] };
  const walkway = { set: 'walkway', setScale: 0.4, setStrength: [0.5, 1.3, 0.8] };
  const old = { set: 'painted', setScale: 0.7, setStrength: [0.07, 0.8, 0.8] };
  wear(tubeFloor, { ...tread, scale: 1.2, grime: 0.9, chips: 0.04, relief: 0.5, bare: '#8A8B8C', contrast: 1.4, fill: 0.6 });
  wear(tubeGrey, { ...steel, scale: 2, grime: 0.7, chips: 0.03, relief: 0.4, bare: '#A9A9A7', contrast: 1.3, fill: 0.6 });
  wear(canopyFrame, { ...old, scale: 2.6, grime: 1, chips: 0.05, relief: 0.8, bare: '#A39D94', fill: 2.4, dirt: '#4A2E1C', contrast: 1.8, mirror: 0.55 });
  wear(framePlate, { ...old, scale: 2.6, grime: 1, chips: 0.06, relief: 0.8, bare: '#A39D94', fill: 2.4, dirt: '#4F2F1A', contrast: 2, mirror: 0.55 });
  wear(frame, { ...steel, scale: 2.2, grime: 0.9, chips: 0.035, relief: 0.6, bare: '#9C9A96', dirt: '#46301F', contrast: 1.5, mirror: 0.4 });
  wear(metal, { ...brushed, scale: 2.2, grime: 0.85, chips: 0.04, relief: 0.5, bare: '#A5A3A0', dirt: '#46301F', contrast: 1.4, mirror: 0.5 });
  wear(grey, { ...enamel, scale: 2.2, grime: 0.65, chips: 0.03, relief: 0.4, bare: '#B4B3B0', contrast: 1.3, mirror: 0.6 });
  wear(rivet, { ...brushed, scale: 2.5, grime: 0.6, chips: 0.1, relief: 0.2, bare: '#C2C0BB', mirror: 0.9 });
  wear(canopyFastener, { ...brushed, scale: 2.5, grime: 0.7, chips: 0.08, relief: 0.2, bare: '#BCB9B2', dirt: '#4A2E1C', mirror: 0.7 });
  for (const dark of [black, blackBoth, plating]) wear(dark, { ...enamel, scale: 1.8, grime: 0.85, chips: 0.02, relief: 0.5, bare: '#6A6B6D', dirt: '#3A2C20', contrast: 1.4, mirror: 0.3 });
  wear(shell, { ...enamel, scale: 1.8, grime: 0.75, chips: 0.03, relief: 0.4, bare: '#8C8A86', contrast: 1.3, mirror: 0.25 });
  wear(face, { ...enamel, scale: 1.6, grime: 0.75, chips: 0.01, relief: 0.3, bare: '#7A7C80', spread: 0.3, dirt: '#3E3024', contrast: 1.5, mirror: 0.4, fill: 2.1 });
  wear(floor, { ...tread, scale: 1.2, grime: 0.9, chips: 0.04, relief: 0.5, bare: '#8A8B8C', contrast: 1.4, mirror: 0.25 });
  wear(seal, { scale: 1.6, grime: 0.5, chips: 0, relief: 0.2, spread: 0.15 });
  const conduit = wear(new THREE.MeshStandardMaterial({ color: '#8E867B', roughness: 0.4, metalness: 0.65 }), { ...steel, scale: 2.5, grime: 0.8, chips: 0.05, relief: 0.3, bare: '#B3B1AC', dirt: '#46301F', contrast: 1.3, mirror: 0.8 });
  for (const [cover, set] of [[padding, cloth], [pleat, cloth], [hide, leather], [stitch, cloth]]) wear(cover, { ...set, scale: 1.8, grime: 0.55, chips: 0, relief: 0.12, spread: 0.1 });

  ///////////////
  // The passage
  ///////////////
  // The passage's own copies of the corridor's materials, worn as the cockpit's are: the pads a
  // dimmer, grimed cream, the ribs and fittings dark steel.
  const passage = {
    cushion: wear(shared.cushion.clone(), { ...leather, scale: 1.1, grime: 0.7, chips: 0, relief: 0.6, spread: 0.2, dirt: '#5A554C', contrast: 1.15, fill: 1.1 }),
    iron: wear(shared.iron.clone(), { ...steel, scale: 2, grime: 0.8, chips: 0.03, relief: 0.4, bare: '#8E8C88', dirt: '#3A2A1C', contrast: 1.3, mirror: 0.3, fill: 0.6 }),
    grating: wear(shared.grating.clone(), { ...walkway, scale: 1.4, grime: 0.9, chips: 0.04, relief: 0.4, bare: '#8A8B8C', contrast: 1.3, fill: 0.6 }),
    conduit: wear(shared.conduit.clone(), { ...brushed, scale: 2, grime: 0.8, chips: 0.04, relief: 0.3, bare: '#8E8C88', contrast: 1.3, mirror: 0.7, fill: 1 }),
    pipe: wear(shared.pipe.clone(), { ...steel, scale: 2, grime: 0.7, chips: 0.05, relief: 0.3, bare: '#A9A7A2', mirror: 0.9, fill: 1 }),
    grip: wear(shared.grip.clone(), { ...brushed, scale: 2, grime: 0.6, chips: 0.06, relief: 0.2, bare: '#C0BFBA', mirror: 0.8, fill: 0.6 }),
    rib: wear(rib.clone(), { ...steel, scale: 2.2, grime: 0.9, chips: 0.04, relief: 0.5, bare: '#9C9A96', dirt: '#46301F', contrast: 1.4, mirror: 0.6, fill: 2.8 }),
  };
  passage.bulkhead = wear(rib.clone(), { ...old, scale: 1.6, grime: 0.8, chips: 0.03, relief: 0.5, bare: '#A6A39E', dirt: '#46301F', contrast: 1.3, mirror: 0.4, fill: 2.5 });
  passage.bulkhead.color.set('#B8B1A6');
  passage.cushion.color.set('#D2CDC2');
  passage.conduit.color.set('#3A3C40');
  passage.pipe.color.set('#4A4C50');
  passage.rib.color.set('#77726B');
  const tube = pile();
  const points = LINE.points.filter((_, i) => i % 2 === 0 || i === LINE.points.length - 1);
  const sideOf = (dir) => [-dir[1], dir[0]];        // square to the line, seen from above
  const AROUND = 32;
  // A dark tube seen in the gaps between padded hoops. The pad faces follow the plan's bend.
  tube.add(grid(points.length - 1, AROUND, (i, j) => {
    const { at, dir } = points[i];
    const side = sideOf(dir);
    const a = PIPE_LOW + ((Math.PI - 2 * PIPE_LOW) * j) / AROUND;
    const [across, up] = section(a);
    return [[at[0] + side[0] * across, up, at[1] + side[1] * across], [-side[0] * Math.cos(a), -Math.sin(a), -side[1] * Math.cos(a)], [a * PIPE, points[i].s]];
  }), passage.iron);
  const deckStrip = (from, to, y, material) => {
    tube.add(grid(points.length - 1, 1, (i, j) => {
      const { at, dir, s } = points[i];
      const side = sideOf(dir);
      const across = j ? to : from;
      return [[at[0] + side[0] * across, y, at[1] + side[1] * across], [0, 1, 0], [across, s]];
    }), material);
  };
  deckStrip(0.54, -0.54, 0.006, tubeFloor);
  deckStrip(PIPE_FLOOR, 0.54, 0.005, passage.grating);
  deckStrip(-0.54, -PIPE_FLOOR, 0.005, passage.grating);
  const cushions = bin();
  const ringStep = (LINE.total - 0.36) / 8;
  const arcStart = PIPE_LOW + 0.075;
  const padStep = (Math.PI - 2 * arcStart) / 11;
  for (let bay = 0; bay < 8; bay += 1) {
    const station = 0.25 + (bay + 0.5) * ringStep;
    const { at, dir } = lineAt(station);
    const [sx, sz] = sideOf(dir);
    for (let k = 0; k < 11; k += 1) {
      const a = arcStart + (k + 0.5) * padStep;
      const radius = PIPE - 0.023;
      const [x, y] = section(a, radius);
      const rise = [-sx * Math.sin(a), Math.cos(a), -sz * Math.sin(a)];
      const inward = [-sx * Math.cos(a), -Math.sin(a), -sz * Math.cos(a)];
      const place = (along, up, deep) => {
        const pose = lineAt(station + along);
        const side = sideOf(pose.dir);
        const [u, v] = section(a + up / radius, radius - deep);
        return [pose.at[0] + side[0] * u, v, pose.at[1] + side[1] * u];
      };
      const centre = [at[0] + sx * x, y, at[1] + sz * x];
      cushion(cushions, centre, [[dir[0], 0, dir[1]], rise, inward], [ringStep * 0.44, PIPE * padStep * 0.458, 0.064], true, place);
    }
  }
  // Each pad darker where it rolls away into the crease beside the next, and grimier low down.
  const pads = mesh(tubeZone, cushions, passage.cushion);
  const near = LINE.points.map(({ at }) => at);
  const spots = pads.geometry.attributes.position;
  const turns = pads.geometry.attributes.normal;
  const shades = new Float32Array(spots.count * 3);
  for (let i = 0; i < spots.count; i += 1) {
    const [x, y, z] = [spots.getX(i), spots.getY(i), spots.getZ(i)];
    const axis = near.reduce((best, p) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(best[0] - x, best[1] - z) ? p : best));
    const inward = new THREE.Vector3(axis[0] - x, PIPE_UP - y, axis[1] - z).normalize();
    const facing = Math.max(0, new THREE.Vector3(turns.getX(i), turns.getY(i), turns.getZ(i)).dot(inward));
    const low = Math.max(0, Math.min(1, (1.0 - y) / 0.9));
    const shade = (0.3 + 0.7 * facing ** 2) * (1 - 0.4 * low);
    shades.set([shade, shade * 0.97, shade * 0.93], i * 3);
  }
  pads.geometry.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  passage.cushion.vertexColors = true;
  // Thin steel hoops between the pads and paired conduits at the crown.
  const ringCount = 32;
  for (let i = 1; i < 8; i += 1) {
    const s = 0.25 + i * ringStep;
    tube.add(grid(6, ringCount, (j, k) => {
      const turn = (j * Math.PI) / 6;               // round the hoop's own section, edge to edge
      const along = -Math.cos(turn);
      const proud = Math.sqrt(Math.max(0, Math.sin(turn)));
      const [lean, face] = [along ** 3, Math.sqrt(Math.max(0, 1 - along ** 6))];
      const { at, dir } = lineAt(s + along * 0.032);
      const [sx, sz] = sideOf(dir);
      const a = PIPE_LOW + ((Math.PI - 2 * PIPE_LOW) * k) / ringCount;
      const [u, y] = section(a, PIPE - 0.036 - 0.036 * proud);
      return [[at[0] + sx * u, y, at[1] + sz * u], [dir[0] * lean - sx * Math.cos(a) * face, -Math.sin(a) * face, dir[1] * lean - sz * Math.cos(a) * face], [k / 12, j / 6]];
    }), passage.rib);
  }
  for (const [a, r, material] of [[1.18, 0.025, passage.conduit], [1.28, 0.02, passage.pipe], [Math.PI - 1.2, 0.03, passage.conduit]]) {
    // A bracket at every hoop strapping the pipe to the wall.
    for (let i = 1; i < 8; i += 1) {
      const s = 0.25 + i * ringStep;
      const { at, dir } = lineAt(s);
      const side = sideOf(dir);
      const [inX, inY] = section(a, PIPE - r - 0.062);
      const [outX, outY] = section(a, PIPE - 0.03);
      const from = [at[0] + side[0] * inX, inY, at[1] + side[1] * inX];
      const to = [at[0] + side[0] * outX, outY, at[1] + side[1] * outX];
      tube.add(bar(from, to, r * 2.6, 0.022, [dir[0], 0, dir[1]]), passage.rib);
      tube.put(box(r * 3.4, 0.03, 0.035), passage.rib, from, [0, Math.atan2(dir[0], dir[1]), 0]);
    }
    const path = new THREE.CatmullRomCurve3(points.filter((point, i) => i % 3 === 0 || i === points.length - 1).map(({ at, dir }) => {
      const side = sideOf(dir);
      const [across, up] = section(a, PIPE - r - 0.062);
      return new THREE.Vector3(at[0] + side[0] * across, up, at[1] + side[1] * across);
    }));
    tube.add(new THREE.TubeGeometry(path, 32, r, 10, false), material);
    for (let i = 1; i < 8; i += 2) {
      const t = (0.25 + i * ringStep) / LINE.total;
      const tangent = path.getTangentAt(t);
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
      const nut = drum(r * 1.37, r * 1.37, r * 1.9, 6, 1, true);
      const seal = drum(r * 1.15, r * 1.15, r * 2.7, 6, 1, true);
      const at = path.getPointAt(t).toArray();
      tube.put(nut.applyQuaternion(turn), passage.iron, at);
      tube.put(seal.applyQuaternion(turn), passage.grip, at);
    }
  }
  const serviceAt = (s, a, depth) => {
    const { at, dir } = lineAt(s);
    const [sx, sz] = sideOf(dir);
    const [x, y] = section(a, PIPE - depth);
    return [at[0] + sx * x, y, at[1] + sz * x];
  };
  for (const [s, a] of [[2.65, Math.PI - 0.3], [5.1, 0.19]]) {
    const { dir } = lineAt(s);
    const yaw = Math.atan2(dir[0], dir[1]);
    const at = serviceAt(s, a, 0.114);
    tube.put(box(0.078, 0.29, 0.46), passage.iron, at, [0, yaw, 0]);
    for (const offset of [-0.073, 0, 0.073]) {
      const [left, right] = [s - 0.235, s + 0.239].map((end) => serviceAt(end, a + offset, 0.155));
      tube.add(bar(left, right, 0.021, 0.021, [0, 1, 0]), passage.pipe);
      tube.put(box(0.034, 0.032, 0.033), passage.grip, right, [0, yaw, 0]);
    }
    for (const end of [s - 0.225, s + 0.225]) {
      tube.put(box(0.045, 0.29, 0.046), passage.rib, serviceAt(end, a, 0.143), [0, yaw, 0]);
    }
  }
  const hosePath = [[0.91, -0.58], [1.03, -0.3], [1.04, 0.05], [1.03, 0.35], [0.95, 0.67], [0.89, 0.84]];
  const hose = new THREE.CatmullRomCurve3(hosePath.map(([s, a]) => new THREE.Vector3(...serviceAt(s, a, 0.136))));
  tube.add(new THREE.TubeGeometry(hose, 24, 0.037, 12), passage.conduit);
  for (let i = 1; i < 16; i += 1) {
    const t = i / 16;
    const collar = new THREE.TorusGeometry(0.037, 0.0075, 6, 14).rotateX(Math.PI / 2);
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), hose.getTangentAt(t));
    const place = new THREE.Matrix4().compose(hose.getPointAt(t), turn, ONE);
    tube.add(collar, passage.rib, place);
  }
  for (const [s, a, delta] of [[2.1, 1.18, 0.24], [6.38, Math.PI - 1.2, -0.26]]) {
    const { dir } = lineAt(s);
    const yaw = Math.atan2(dir[0], dir[1]);
    const a0 = serviceAt(s, a, 0.115);
    const a1 = serviceAt(s, a + delta, 0.115);
    const a2 = serviceAt(s + 0.25, a + delta, 0.115);
    tube.add(bar(a0, a1, 0.04, 0.04, [0, 1, 0]), passage.conduit);
    tube.add(bar(a1, a2, 0.04, 0.04, [0, 1, 0]), passage.conduit);
    tube.put(box(0.09, 0.06, 0.075), passage.iron, a1, [0, yaw, 0]);
    tube.put(box(0.106, 0.058, 0.102), passage.iron, a2, [0, yaw, 0]);
  }
  // Round lamps in the walls, in pairs, one side then the other along the tube (34): a ring
  // round a warm lens.
  for (const [s, a, offsets] of [[1.5, 0.41, [-0.16, 0.16]], [3.6, Math.PI - 0.41, [-0.16, 0.16]],
    [5.65, 0.41, [-0.16, 0.16]], [7.15, Math.PI - 0.41, [-0.25, 0, 0.25]]]) {
    for (const along of offsets) {
      const { at, dir } = lineAt(s + along);
      const side = sideOf(dir);
      const [across, up] = section(a, PIPE - 0.121);
      const n = new THREE.Vector3(-side[0] * Math.cos(a), -Math.sin(a), -side[1] * Math.cos(a));
      const rise = new THREE.Vector3(-side[0] * Math.sin(a), Math.cos(a), -side[1] * Math.sin(a));
      const way = new THREE.Vector3(dir[0], 0, dir[1]);
      const place = new THREE.Matrix4().makeBasis(rise, way, n).setPosition(at[0] + side[0] * across, up, at[1] + side[1] * across);
      tube.add(new THREE.TorusGeometry(0.1, 0.018, 8, 28), passage.rib, place);
      const disc = new THREE.CircleGeometry(0.086, 28);
      disc.translate(0, 0, 0.012);
      tube.add(disc, lens, place);
      const shield = new THREE.SphereGeometry(0.054, 20, 5, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.3);
      shield.translate(0, 0, 0.013);
      tube.add(shield, passage.iron, place);
    }
  }
  // The frame round the mouth of the passage, filling the opening in the corridor's wall round the
  // tube; and the collar of the tube's mouth.
  const mouth = [];
  for (let j = 0; j <= 32; j += 1) mouth.push(section(Math.PI - PIPE_LOW - ((Math.PI - 2 * PIPE_LOW) * j) / 32));
  const inward = Math.atan2(-OUT[0], -OUT[1]);
  tube.put(plate([[1.2, 0], [1.2, RING.roof], [-1.2, RING.roof], [-1.2, 0], ...mouth]), tubeGrey, [MOUTH[0] - 0.03 * OUT[0], 0, MOUTH[1] - 0.03 * OUT[1]], [0, inward, 0]);
  tube.add(grid(1, 32, (i, j) => {
    const a = PIPE_LOW + ((Math.PI - 2 * PIPE_LOW) * j) / 32;
    const [across, up] = section(a, PIPE - 0.02);
    const side = sideOf(points[0].dir);
    const d = i ? 0.25 : -0.02;
    return [[MOUTH[0] + side[0] * across + OUT[0] * d, up, MOUTH[1] + side[1] * across + OUT[1] * d], [-side[0] * Math.cos(a), -Math.sin(a), -side[1] * Math.cos(a)], [i, j / 32]];
  }), passage.rib);
  // The tube's end at the cockpit: the back of the bulkhead, padded as the tube is, the doorway cut
  // in it with the same riveted surround as on the cockpit's side.
  const end = [];
  for (let j = 0; j <= 24; j += 1) end.push(section(PIPE_LOW + ((Math.PI - 2 * PIPE_LOW) * j) / 24));
  tube.put(plate(notched(end), 1), passage.bulkhead, [CX, 0, BACK - THICK], [0, Math.PI, 0]);
  tube.put(pressed(notched(SURROUND_LINE), 0.034), passage.rib, [CX, 0, BACK - THICK - 0.035], [0, Math.PI, 0]);
  for (const [x, y] of [[-DOOR.half - SURROUND / 2, 0.4], [DOOR.half + SURROUND / 2, 0.4], [-DOOR.half - SURROUND / 2, 1.4], [DOOR.half + SURROUND / 2, 1.4], [0, DOOR.high + SURROUND / 2]]) {
    tube.put(box(0.03, 0.03, 0.02), passage.grip, [CX + x, y, BACK - THICK - 0.045]);
  }
  tube.into(tubeZone);
  // Lit by its own round lamps: a warm light just in from each group.
  // and a dim one under the crown before the doorway, so the bulkhead's shape reads.
  const doorLamp = new THREE.PointLight('#E8D6BC', 0.9, 2.4, 2);
  doorLamp.position.set(CX, 1.75, BACK - THICK - 0.6);
  tubeZone.add(doorLamp);
  for (const [s, a] of [[1.5, 0.41], [3.6, Math.PI - 0.41], [5.65, 0.41], [7.15, Math.PI - 0.41]]) {
    const { at, dir } = lineAt(s);
    const side = sideOf(dir);
    const [across, up] = section(a, PIPE - 0.45);
    const lamp = new THREE.PointLight('#F6E4CB', 0.8, 2.8, 2);
    lamp.position.set(at[0] + side[0] * across, up, at[1] + side[1] * across);
    tubeZone.add(lamp);
  }

  ///////////////
  // The cockpit
  ///////////////
  const pod = pile();
  const P = (u, y, z) => [CX + u, y, z];
  const glassAll = [];

  const strip = (centre, right, up, long) => {
    const r = new THREE.Vector3(...right).normalize();
    const v = new THREE.Vector3(...up).normalize();
    const n = r.clone().cross(v);
    const c = new THREE.Vector3(...centre);
    const place = new THREE.Matrix4().makeBasis(r, v, n);
    const set = (geometry, material, offset) => pod.add(geometry, material, place.clone().setPosition(c.clone().addScaledVector(n, offset)));
    set(box(long + 0.04, 0.156, 0.03), frame, 0);
    // The diffuser bows out between two rolled lips.
    set(grid(1, 8, (i, j) => {
      const turn = (j * Math.PI) / 8;
      return [[(i - 0.5) * long, -0.05 * Math.cos(turn), 0.014 * Math.sin(turn)], [0, -Math.cos(turn), Math.sin(turn)], [i, j / 8]];
    }), diffuser, 0.0155);
    for (const s of [-1, 1]) {
      const lip = new THREE.CylinderGeometry(0.009, 0.009, long + 0.02, 10).rotateZ(Math.PI / 2);
      lip.translate(0, s * 0.059, 0);
      set(lip, frame, 0.018);
    }
    set(new THREE.PlaneGeometry(long + 0.08, 0.48), scatter, 0.031);
  };

  // An atlas cell for a panel: k picks one among `kinds`.
  const cellOf = (k, kinds) => {
    const kind = kinds[Math.floor(hash(k) * kinds.length)];
    const cell = kind + CELLS * Math.floor(hash(k + 0.5) * CELLS);
    return { kind, cell, cu: cell % CELLS, cv: Math.floor(cell / CELLS) };
  };
  const inset = 1 / (CELL * CELLS);
  const cellUV = ({ cu, cv }, u, v) => [(cu + u) / CELLS + (u ? -inset : inset), 1 - (cv + 1 - v) / CELLS + (v ? -inset : inset)];
  // A lit cap or two on a lamp or button panel, some of which blink: two triangles each. `at` the
  // panel's middle, `e1` and `e2` its two half-sides, `n` its face.
  const dots = (k, kind, at, e1, e2, n) => {
    if ((kind !== KINDS.lamps && kind !== KINDS.buttons) || hash(k + 0.25) <= 0.35) return;
    const s = 0.008;
    const u1 = e1.clone().normalize().multiplyScalar(s);
    const u2 = e2.clone().normalize().multiplyScalar(s);
    for (let q = 0; q < 2; q += 1) {
      const c = at.clone().addScaledVector(e1, (hash(k + q * 0.31) - 0.5) * 1.6).addScaledVector(e2, (hash(k + q * 0.17 + 0.07) - 0.5) * 1.6).addScaledVector(n, 0.0065);
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => c.clone().addScaledVector(u1, a).addScaledVector(u2, b).toArray());
      pod.add(patch(corners, [[0, 0], [1, 0], [1, 1], [0, 1]], c.clone().add(n).toArray()), caps[Math.floor(hash(k * 3 + q) * 6)][hash(k * 5 + q) > 0.5 ? 1 : 0]);
    }
  };

  // One tile of the panel atlas, tw by th, placed by `place` (a matrix whose basis is the tile's
  // right, up and outward); k picks its panel among `kinds`. With `relief`, toggles stand out of the
  // toggle panels and lit caps out of the button panels; with `blink`, a share of lamp and button
  // panels carry a small lit cap or two, some of which blink.
  const tile = (place, tw, th, k, kinds, relief, blink) => {
    const pick = cellOf(k, kinds);
    const corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
    pod.add(moulded(corners.map(([u, v]) => [(u - 0.5) * tw, (v - 0.5) * th, 0]), corners.map(([u, v]) => cellUV(pick, u, v)), new THREE.Vector3(0, 0, 1)), face, place);
    if (blink) {
      const at = new THREE.Vector3().setFromMatrixPosition(place);
      const [r, v, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      place.extractBasis(r, v, n);
      dots(k, pick.kind, at, r.multiplyScalar(tw / 2), v.multiplyScalar(th / 2), n);
    }
    if (!relief) return;
    if (pick.kind === KINDS.toggles) {
      TOGGLE_AT.forEach(([tu, tv], q) => {
        const lever = new THREE.CylinderGeometry(0.0035, 0.005, 0.034, 6, 1, true);
        lever.translate(0, 0.017, 0);
        lever.rotateX(Math.PI / 2 + (hash(k + q) > 0.5 ? 0.45 : -0.45));
        lever.translate((tu - 0.5) * tw, (tv - 0.5) * th, 0);
        pod.add(lever, grey, place);
      });
    } else if (pick.kind === KINDS.buttons) {
      CAP_AT.forEach(([tu, tv], q) => {
        const colour = Math.floor(hash(pick.cell * 17 + q + 3) * CAPS.length);
        if (hash(pick.cell * 17 + q + 40) <= LIT.buttons) return;
        const cap = new THREE.BoxGeometry(tw * 0.08, th * 0.08, 0.007);
        cap.translate((tu - 0.5) * tw, (tv - 0.5) * th, 0.0065);
        pod.add(cap, caps[colour][hash(k + q * 3) > 0.8 ? 1 : 0], place);
      });
    }
  };

  // Tiles of the panel atlas, laid in a bank: a plane w by h about `centre`, its own right and up
  // given, cut into panels about `size` across. `kinds` are the kinds of panel it may hold. `keep`,
  // if given, is told each tile's corners in the bank's own x and y and leaves out a tile it refuses.
  const bank = (centre, right, up, w, h, seed, kinds, relief = false, size = 0.22, { keep = null, blink = false } = {}) => {
    const r = new THREE.Vector3(...right).normalize();
    const v = new THREE.Vector3(...up).normalize();
    const n = new THREE.Vector3().crossVectors(r, v);
    const nx = Math.max(1, Math.round(w / size));
    const ny = Math.max(1, Math.round(h / size));
    const tw = w / nx;
    const th = h / ny;
    const basis = new THREE.Matrix4().makeBasis(r, v, n);
    for (let i = 0; i < nx; i += 1) {
      for (let j = 0; j < ny; j += 1) {
        const x = -w / 2 + (i + 0.5) * tw;
        const y = -h / 2 + (j + 0.5) * th;
        if (keep && ![[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, b]) => keep(x + (a * tw) / 2, y + (b * th) / 2))) continue;
        const place = basis.clone().setPosition(new THREE.Vector3(...centre).addScaledVector(r, x).addScaledVector(v, y));
        tile(place, tw, th, seed * 131 + i * 7 + j * 31, kinds, relief, blink);
      }
    }
  };

  // Aft avionics follow the flat set walls. At the shoulders the trim opens up to meet the
  // exterior's two rows of stepped panes at the actual hull apertures.
  const last = FLAT.length - 1;
  const uvCorners = [[0, 0], [0, 1], [1, 1], [1, 0]];
  const lerp = (a, b, t) => a.map((v, i) => THREE.MathUtils.lerp(v, b[i], t));
  const hullPoint = (j, z) => sideAt(POD_ARC[j], z);
  const inwardPoint = (point, depth) => {
    const n = new THREE.Vector2(point[0] - CX, point[1] - UP).normalize();
    return [point[0] - n.x * depth, point[1] - n.y * depth, point[2]];
  };
  const aftEdge = FLAT.map(([x, y], j) => {
    const i = Math.min(j, last - j) - 3;
    return i >= 0 && i < POD_SIDE_ANGLES.length
      ? inwardPoint(hullPoint(j, HULL_CONE - POD_SIDE_AFT[i]), 0.018)
      : P(x, y, SIDE_GLASS);
  });
  const forwardEdge = POD_ARC.map((_, j) => inwardPoint(hullPoint(j, HULL_CONE), 0.006));
  const kindsAt = (m) => {
    if (m === 0) return [KINDS.grille, KINDS.sliders, KINDS.grille, KINDS.plate];
    if (m < SPLIT[0]) return [KINDS.lamps, KINDS.buttons, KINDS.plate, KINDS.toggles];
    if (m < SPLIT[0] + SPLIT[1]) return [KINDS.toggles, KINDS.lamps, KINDS.buttons, KINDS.knobs];
    return [KINDS.plate, KINDS.lamps, KINDS.grille, KINDS.plate];
  };
  const surface = (corners, k, kinds) => {
    const pick = cellOf(k, kinds);
    const centre = corners.reduce((sum, p) => sum.add(new THREE.Vector3(...p)), new THREE.Vector3()).multiplyScalar(0.25);
    const facing = new THREE.Vector3().crossVectors(new THREE.Vector3(...corners[2]).sub(new THREE.Vector3(...corners[0])), new THREE.Vector3(...corners[3]).sub(new THREE.Vector3(...corners[1]))).normalize();
    if (facing.dot(new THREE.Vector3(...P(0, UP, centre.z)).sub(centre)) < 0) facing.negate();
    pod.add(moulded(corners, uvCorners.map(([u, v]) => cellUV(pick, u, v)), facing), face);
    const e1 = new THREE.Vector3(...corners[3]).sub(new THREE.Vector3(...corners[0])).multiplyScalar(0.5);
    const e2 = new THREE.Vector3(...corners[1]).sub(new THREE.Vector3(...corners[0])).multiplyScalar(0.5);
    dots(k, pick.kind, centre, e1, e2, facing);
  };
  const row = (from, to, steps, j, k, kinds) => {
    for (let n = 0; n < steps; n += 1) {
      const lo = n / steps;
      const hi = (n + 1) / steps;
      surface([lerp(from[j], to[j], lo), lerp(from[j + 1], to[j + 1], lo),
        lerp(from[j + 1], to[j + 1], hi), lerp(from[j], to[j], hi)], k + n * 37, kinds);
    }
  };
  const rearEdge = FLAT.map(([x, y]) => P(x, y, BACK));
  const rail = (a, b, width, deep, material) => {
    const n = [(a[0] + b[0]) / 2 - CX, (a[1] + b[1]) / 2 - UP, 0];
    pod.add(bar(a, b, width, deep, n), material);
  };
  const sillHose = bin();
  for (let j = 0; j < last; j += 1) {
    const m = Math.min(j, last - j - 1);
    const kinds = kindsAt(m);
    row(rearEdge, aftEdge, 5, j, 850 + j * 13, kinds);
    if (m !== 3 && m !== 4) {
      row(aftEdge, forwardEdge, 5, j, 1050 + j * 13, kinds);
      continue;
    }
    const band = m - 3;
    const side = j === m ? 1 : -1;
    const cuts = [...POD_SIDE_FRONT[band]];
    if (side < 0) cuts.reverse();
    const start = POD_SIDE_AFT.slice(band, band + 2);
    if (side < 0) start.reverse();
    const glassEnd = cuts.map((cutback, i) => inwardPoint(hullPoint(j + i, HULL_CONE - cutback), 0.018));
    const at = (u, v, inset = 0) => {
      const z0 = HULL_CONE - THREE.MathUtils.lerp(start[0], cuts[0], u);
      const z1 = HULL_CONE - THREE.MathUtils.lerp(start[1], cuts[1], u);
      return inwardPoint(lerp(hullPoint(j, z0), hullPoint(j + 1, z1), v), 0.018 + inset);
    };
    const edge = (u0, v0, u1, v1) => rail(at(u0, v0, 0.01), at(u1, v1, 0.01), 0.045, 0.061, canopyFrame);
    const bays = [[0, POD_SIDE_SPLIT], [POD_SIDE_SPLIT, 1]];
    for (const v of [0, 1]) {
      for (const [a, b] of bays) {
        edge(a, v, b, v);
        rail(at(a, v, 0.063), at(b, v, 0.063), 0.017, 0.028, seal);
      }
    }
    for (const u of [0, POD_SIDE_SPLIT, 1]) edge(u, 0, u, 1);
    for (const [a, b] of bays) {
      const corners = [at(a, 0, 0.012), at(a, 1, 0.012), at(b, 1, 0.012), at(b, 0, 0.012)];
      glassAll.push(patch(corners, uvCorners, P(0, UP, at(0.5, 0.5)[2])));
    }
    surface([glassEnd[0], glassEnd[1], forwardEdge[j + 1], forwardEdge[j]], 1100 + j, [KINDS.plate, KINDS.grille]);
  }

  // The deck and its threshold run under the forward furniture.
  const floorRows = [BACK - THICK, BACK, BACK + 0.5, SIDE_GLASS, CONE, CONE + 0.45, CONE + 0.9];
  pod.add(grid(floorRows.length - 1, 1, (i, j) => {
    const z = floorRows[i];
    const half = j ? -S.foot : S.foot;
    return [P(half, 0, z), [0, 1, 0], [half, z]];
  }), floor);
  pod.put(box(0.91, 0.013, 0.15), metal, P(0, 0.006, BACK - 0.024));

  // The back bulkhead (34, 37): flat, the doorway in its middle with a riveted surround, the rear
  // console banks either side under a cyan strip lamp, the round gauge high to starboard, and
  // panels over the rest.
  pod.put(plate(notched(FLAT)), plating, P(0, 0, BACK));
  pod.put(pressed(notched(SURROUND_LINE), 0.034), frame, P(0, 0, BACK + 0.035));
  for (let i = 0; i < SURROUND_LINE.length - 1; i += 1) {
    const [a, b] = SURROUND_LINE.slice(i, i + 2);
    const at = ([u, y]) => P(u * 0.968, y * 0.981, BACK + 0.042);
    pod.add(bar(at(a), at(b), 0.024, 0.023, [0, 0, 1]), seal);
  }
  for (let i = 1; i < DOOR_LINE.length; i += 1) {
    const [p, q] = [DOOR_LINE[i], DOOR_LINE[(i + 1) % DOOR_LINE.length]];
    const toward = [-(q[1] - p[1]), q[0] - p[0]];
    const mid = [(p[0] + q[0]) / 2 + toward[0], (p[1] + q[1]) / 2 + toward[1]];
    const corners = [P(p[0], p[1], BACK - THICK), P(q[0], q[1], BACK - THICK), P(q[0], q[1], BACK + 0.035), P(p[0], p[1], BACK + 0.035)];
    pod.add(patch(corners, [[0, 0], [1, 0], [1, 1], [0, 1]], P(mid[0], mid[1], BACK)), rib);
  }
  for (const [x, y] of [...[0.2, 0.7, 1.2, 1.7].flatMap((y) => [[-DOOR.half - SURROUND / 2, y], [DOOR.half + SURROUND / 2, y]]), [-0.27, DOOR.high + SURROUND / 2], [0, DOOR.high + SURROUND / 2], [0.27, DOOR.high + SURROUND / 2]]) {
    pod.put(box(0.03, 0.03, 0.02), rivet, P(x, y, BACK + 0.045));
  }
  for (const side of [1, -1]) {
    const mid = side * (REAR.inner + REAR.outer) / 2;
    const wide = REAR.outer - REAR.inner;
    pod.put(box(wide, REAR.top, REAR.out), black, P(mid, REAR.top / 2, BACK + REAR.out / 2));
    bank(P(mid, 0.98, BACK + REAR.out + 0.002), [1, 0, 0], [0, 1, 0], wide - 0.04, 1.2, 30 + side, [KINDS.buttons, KINDS.lamps, KINDS.toggles, KINDS.plate, KINDS.lamps, KINDS.plate], true, 0.2, { blink: true });
    bank(P(mid, 0.2, BACK + REAR.out + 0.002), [1, 0, 0], [0, 1, 0], wide - 0.04, 0.3, 32 + side, [KINDS.grille, KINDS.sliders]);
    strip(P(mid, REAR.top + 0.06, BACK + REAR.out + 0.01), [1, 0, 0], [0, 1, 0], wide + 0.005);
    // Stamped brackets, finned boxes and larger ivory and blue keys interrupt the flat lamp field.
    const z = BACK + REAR.out + 0.023;
    const u = mid + side * 0.19;
    const y = side > 0 ? 0.71 : 1.21;
    pod.put(box(0.21, 0.27, 0.036), black, P(u, y, z));
    if (side < 0) {
      pod.put(cut(chamfered(0.144, 0.24, 0.036), 0.038), metal, P(u, y, z + 0.022));
      pod.put(drum(0.055, 0.06, 0.028, 12), grey, P(u, y + 0.064, z + 0.055), [Math.PI / 2, 0, 0]);
      pod.put(box(0.025, 0.19, 0.021), grey, P(u, y - 0.088, z + 0.045));
    } else {
      for (let i = 0; i < 7; i += 1) pod.put(box(0.145, 0.009, 0.016), grey, P(u, y - 0.09 + i * 0.03, z + 0.025));
    }
    for (const [i, colour] of (side < 0 ? [0, 1, 4, 7] : [4, 0, 1, 0]).entries()) {
      const x = mid - side * (0.28 - i * 0.073);
      pod.put(box(0.061, 0.064, 0.025), metal, P(x, 1.14, z));
      pod.put(box(0.037, 0.04, 0.012), caps[colour][0], P(x, 1.14, z + 0.016));
    }
  }
  // Over the door, and either side of it above the strip lamps up to the shoulders.
  const BACK_KINDS = [KINDS.lamps, KINDS.plate, KINDS.buttons, KINDS.lamps, KINDS.toggles, KINDS.plate];
  const over = { low: DOOR.high + SURROUND + 0.02, high: S.roof - 0.015 };
  bank(P(0, (over.low + over.high) / 2, BACK + 0.012), [1, 0, 0], [0, 1, 0], 2 * (DOOR.half + SURROUND), over.high - over.low, 34, BACK_KINDS, false, 0.19, { blink: true });
  const shoulder = { low: REAR.top + 0.12, high: S.roof - 0.015, inner: DOOR.half + SURROUND + 0.02 };
  for (const side of [1, -1]) {
    const mid = side * (shoulder.inner + S.wall) / 2;
    const ym = (shoulder.low + shoulder.high) / 2;
    bank(P(mid, ym, BACK + 0.012), [1, 0, 0], [0, 1, 0], S.wall - shoulder.inner, shoulder.high - shoulder.low, 35 + side, BACK_KINDS, false, 0.15, {
      blink: true,
      keep: (x, h) => {
        const [u, y] = [x + mid, h + ym];
        if (Math.abs(u) > reachAt(y) - 0.02) return false;
        if (Math.abs(u) < shoulder.inner - 0.001 && y < over.low) return false;
        return Math.hypot(u - GAUGE.u, y - GAUGE.y) > GAUGE.r + 0.04;
      },
    });
  }
  const bezel = new THREE.TorusGeometry(GAUGE.r, 0.03, 12, 48);
  pod.put(bezel, metal, P(GAUGE.u, GAUGE.y, BACK + 0.03));
  pod.put(new THREE.CircleGeometry(GAUGE.r - 0.01, 40), dial, P(GAUGE.u, GAUGE.y, BACK + 0.02));
  const gaugeTab = P(GAUGE.u + 0.22, GAUGE.y - 0.12, BACK + 0.03);
  pod.put(cut(chamfered(0.13, 0.12, 0.026), 0.038), grey, gaugeTab);
  for (const x of [-0.037, 0, 0.037]) for (const y of [-0.032, 0.008, 0.044]) {
    pod.put(new THREE.CircleGeometry(0.008, 6), black, [gaugeTab[0] + x, gaugeTab[1] + y, gaugeTab[2] + 0.02]);
  }

  // The side diffusers meet the rear strips above the key banks and end at the first panes.
  for (const side of [1, -1]) {
    const y = S.sill - 0.055;
    const from = BACK + REAR.out + 0.025;
    const to = SIDE_GLASS - 0.05;
    strip(P(side * (reachAt(y) - 0.044), y, (from + to) / 2), [0, 0, side], [side * (S.wall - S.foot), S.sill, 0], to - from);
  }

  // The walls beside the seats behind: a bank of keys standing proud of the lining between the
  // low grilles and the strip lamp.
  for (const side of [1, -1]) {
    const y = 1.12;
    const u = reachAt(y) - 0.03;
    const up = [side * (S.wall - S.foot), S.sill, 0];
    bank(P(side * u, y, (BACK + SIDE.z0) / 2 + 0.05), [0, 0, side], up, SIDE.z0 - BACK - 0.35, 0.84, 36 + side, [KINDS.buttons, KINDS.lamps, KINDS.toggles, KINDS.plate, KINDS.plate], true, 0.21, { blink: true });
  }

  // The tall consoles along both walls beside the front seats: a desk with a sloping top facing
  // in and up, and the tall stack of panels behind it. The pilot's (port) desk is kept quiet: the
  // list of sessions is drawn over the lower left of the view.
  for (const side of [1, -1]) {
    const along = [0, 0, side];
    const long = SIDE.z1 - SIDE.z0;
    const zm = (SIDE.z0 + SIDE.z1) / 2;
    const wide = SIDE.outer - SIDE.inner;
    pod.put(box(wide, SIDE.desk, long), black, P(side * (SIDE.inner + wide / 2), SIDE.desk / 2, zm));
    bank(P(side * (SIDE.inner - 0.001), SIDE.desk / 2, zm), along, [0, 1, 0], long - 0.07, SIDE.desk - 0.09, 44 + side, [KINDS.grille, KINDS.sliders, KINDS.lamps], false, 0.32);
    const top = [side * wide, SIDE.rise - SIDE.desk, 0];
    const topLong = Math.hypot(top[0], top[1]);
    bank(P(side * (SIDE.inner + wide / 2), (SIDE.desk + SIDE.rise) / 2 + 0.004, zm), along, top, long - 0.04, topLong, 40 + side, side > 0 ? [KINDS.grille, KINDS.plate, KINDS.sliders, KINDS.knobs] : [KINDS.toggles, KINDS.buttons, KINDS.lamps, KINDS.knobs, KINDS.dials], side < 0, 0.21, { blink: side < 0 });
    for (const z of [SIDE.z0, SIDE.z1]) pod.put(plate([[0, SIDE.desk], [side * wide, SIDE.rise], [side * wide, SIDE.desk]]), blackBoth, P(side * SIDE.inner, 0, z));
    const stack = SIDE.outer - SIDE.stack;
    pod.put(box(stack, SIDE.top - SIDE.rise + 0.02, long), black, P(side * (SIDE.stack + stack / 2), (SIDE.top + SIDE.rise) / 2, zm));
    bank(P(side * (SIDE.stack - 0.004), (SIDE.top + SIDE.rise) / 2, zm), along, [0, 1, 0], long - 0.04, SIDE.top - SIDE.rise - 0.04, 42 + side, [KINDS.lamps, KINDS.buttons, KINDS.toggles, KINDS.plate, KINDS.plate, KINDS.lamps, KINDS.dials], true, 0.21, { blink: true });
    pod.put(box(stack + 0.04, 0.04, long + 0.04), frame, P(side * (SIDE.stack + stack / 2), SIDE.top + 0.02, zm));
  }

  // The overhead arch at the hood's start, and the spine hung from it out toward the canopy: a
  // bank of switches under it and along both sides (35).
  const arch = [FLAT[SPLIT[0]], FLAT[SPLIT[0] + SPLIT[1]], FLAT[SPLIT[0] + SPLIT[1] + SPLIT[2]], FLAT[last - SPLIT[4]]];
  for (let i = 0; i + 1 < arch.length; i += 1) {
    const [p, q] = [arch[i], arch[i + 1]];
    const d = [q[0] - p[0], q[1] - p[1]];
    const l = Math.hypot(...d);
    const n = [-d[1] / l, d[0] / l];                // in toward the axis
    pod.add(bar(P(p[0] - n[0] * 0.025, p[1] - n[1] * 0.025, HOOD), P(q[0] - n[0] * 0.025, q[1] - n[1] * 0.025, HOOD), 0.075, 0.078, [n[0], n[1], 0]), frame);
  }
  const spineLong = SPINE.z1 - HOOD;
  const spineMid = (HOOD + SPINE.z1) / 2;
  pod.put(box(2 * SPINE.half, SPINE.high - SPINE.low, spineLong), black, P(0, (SPINE.low + SPINE.high) / 2, spineMid));
  bank(P(0, SPINE.low - 0.004, spineMid), [1, 0, 0], [0, 0, 1], 2 * SPINE.half - 0.02, spineLong - 0.04, 50, [KINDS.toggles, KINDS.buttons, KINDS.lamps, KINDS.knobs, KINDS.toggles], true, 0.2);
  for (const side of [1, -1]) {
    bank(P(side * (SPINE.half + 0.004), (SPINE.low + SPINE.high) / 2, spineMid), [0, 0, -side], [0, 1, 0], spineLong - 0.04, SPINE.high - SPINE.low - 0.04, 52 + side, [KINDS.lamps, KINDS.buttons, KINDS.toggles, KINDS.plate], true, 0.2, { blink: true });
  }
  bank(P(0, (SPINE.low + SPINE.high) / 2, HOOD - 0.007), [-1, 0, 0], [0, 1, 0], 2 * SPINE.half - 0.03, SPINE.high - SPINE.low - 0.04, 58, [KINDS.grille, KINDS.lamps, KINDS.sliders], false, 0.2);
  for (const [u, z, colour] of [[-0.60, 11.92, 1], [-0.46, 11.92, 4], [-0.32, 11.92, 0],
    [0.31, 12.17, 0], [0.43, 12.17, 1], [0.54, 12.17, 1]]) {
    const y = S.roof - Math.max(0, Math.abs(u) - 0.46) * 0.54;
    pod.put(box(0.12, 0.045, 0.15), frame, P(u, y - 0.046, z));
    pod.put(box(0.042, 0.02, 0.051), caps[colour][0], P(u - 0.022, y - 0.078, z));
    pod.put(drum(0.012, 0.015, 0.033, 6), metal, P(u + 0.03, y - 0.085, z));
  }
  // The warm lamps in the ceiling over the seats behind, each in a dark housing.
  for (const z of [11.55, 12.45]) {
    const lamp = new THREE.PlaneGeometry(z < 12 ? 0.62 : 0.83, z < 12 ? 0.14 : 0.17);
    lamp.rotateX(Math.PI / 2);
    pod.put(lamp, warm, P(0, S.roof - 0.025, z));
    pod.put(box(1.0, 0.03, 0.3), black, P(0, S.roof - 0.012, z));
    const [wide, deep] = z < 12 ? [0.62, 0.14] : [0.83, 0.17];
    for (const s of [-1, 1]) {
      pod.put(box(wide + 0.05, 0.022, 0.022), frame, P(0, S.roof - 0.033, z + s * (deep / 2 + 0.008)));
      pod.put(box(0.022, 0.022, deep + 0.03), frame, P(s * (wide / 2 + 0.012), S.roof - 0.033, z));
    }
  }

  // The front console under the canopy: its foot, the sloping instrument panel with the displays
  // set in it, and the deck under the windows, cut to fit inside the canopy's round.
  const SLOPE = [[DASH, 0.57], [DASH + 0.36, 0.94]];
  const DECK_END = TIP - 0.34;
  const slope = [0, SLOPE[1][1] - SLOPE[0][1], SLOPE[1][0] - SLOPE[0][0]];
  const slopeLong = Math.hypot(slope[1], slope[2]);
  const onSlope = (u, k) => P(u, SLOPE[0][1] + slope[1] * k, SLOPE[0][0] + slope[2] * k);
  const deckHalf = (z) => Math.min(1.5, Math.sqrt(Math.max(0, coneAt(z) ** 2 - (UP - SLOPE[0][1]) ** 2)) - 0.06);
  pod.put(box(3.0, 0.56, 0.5), black, P(0, 0.28, DASH + 0.25));
  bank(P(0, 0.3, DASH - 0.005), [-1, 0, 0], [0, 1, 0], 2.9, 0.44, 1, [KINDS.grille, KINDS.lamps, KINDS.sliders, KINDS.grille, KINDS.plate]);
  for (const [from, to, seed] of [[1.48, 0.87, 2], [0.46, 0.24, 3], [-0.24, -0.46, 4], [-0.87, -1.48, 5]]) {
    const w = from - to;
    const c = onSlope((from + to) / 2, 0.5);
    bank([c[0], c[1] + 0.004, c[2] - 0.004], [-1, 0, 0], slope, w, slopeLong - 0.035, seed, [KINDS.toggles, KINDS.buttons, KINDS.lamps, KINDS.knobs, KINDS.dials], true, 0.2);
  }
  for (const side of [-1, 1]) {
    for (const [k, height] of [[0.03, 0.026], [0.94, 0.028]]) {
      const [x, y, z] = onSlope(side * 0.75, k);
      pod.put(cut(chamfered(1.46, height, 0.007), 0.028), metal, [x, y, z]);
    }
    for (const u of [0.47, 0.87, 1.32]) {
      const a = onSlope(side * u, 0.06);
      const b = onSlope(side * u, 0.91);
      a[1] += 0.014;
      b[1] += 0.014;
      pod.add(bar(a, b, 0.017, 0.023, [0, 1, 0]), frame);
    }
  }
  pod.add(grid(1, 1, (i, j) => {
    const [x, y, z] = onSlope((j ? -1 : 1) * 1.49, i);
    return [[x, y - 0.004, z + 0.004], [0, slope[2], -slope[1]], [0, 0]];
  }), black);
  for (const side of [1, -1]) pod.put(plate([[0, SLOPE[0][1]], [slope[2], SLOPE[1][1]], [slope[2], SLOPE[0][1]]]), blackBoth, P(side * 1.495, 0, DASH), [0, -Math.PI / 2, 0]);
  for (const side of [-1, 1]) {
    const rot = [-Math.atan2(slope[2], slope[1]), Math.PI, 0];
    for (const [i, u] of [0.29, 0.39, 0.89, 0.99, 1.12].entries()) {
      const [x, y, z] = onSlope(side * u, i < 2 ? 0.28 : 0.58);
      const [dy, dz] = [0.021, -0.020];
      if (i % 3 === 0) {
        pod.put(drum(0.036, 0.039, 0.027, 10).rotateX(Math.PI / 2), metal, [x, y + dy, z + dz], rot);
        pod.put(new THREE.CircleGeometry(0.023, 18), black, [x, y + 0.034, z - 0.032], rot);
      } else {
        pod.put(box(0.054, 0.058, 0.028), frame, [x, y + dy, z + dz], rot);
        pod.put(box(0.032, 0.036, 0.018), caps[i % 2 ? 0 : 1][0], [x, y + 0.036, z - 0.035], rot);
      }
    }
  }
  const deckLine = [];
  for (let k = 0; k <= 6; k += 1) {
    const z = SLOPE[1][0] + ((DECK_END - SLOPE[1][0]) * k) / 6;
    deckLine.push([deckHalf(z), z - SLOPE[1][0]]);
  }
  const deckShape = [...deckLine, ...deckLine.slice().reverse().map(([x, z]) => [-x, z])];
  const deckBody = cut(deckShape, SLOPE[1][1] - SLOPE[0][1]);
  deckBody.rotateX(Math.PI / 2);
  pod.put(deckBody, black, P(0, (SLOPE[0][1] + SLOPE[1][1]) / 2, SLOPE[1][0]));
  const deckMid = (SLOPE[1][0] + DECK_END) / 2;
  bank(P(0, SLOPE[1][1] + 0.006, deckMid), [-1, 0, 0], [0, 0, 1], 3.0, DECK_END - SLOPE[1][0], 6, [KINDS.lamps, KINDS.sliders, KINDS.grille, KINDS.plate, KINDS.plate], false, 0.2, {
    keep: (x, y) => Math.abs(x) < deckHalf(deckMid + y) - 0.03,
  });
  // Small boxes and covers stand on the deck among its panels, clear of the gauges.
  for (let i = 0; i < 36; i += 1) {
    const z = SLOPE[1][0] + 0.2 + hash(i + 400) * (DECK_END - SLOPE[1][0] - 0.3);
    const reach = deckHalf(z) - 0.12;
    const u = (hash(i + 430) * 2 - 1) * reach;
    if ((Math.abs(u + 0.42) < 0.16 || Math.abs(u - 0.48) < 0.16) && z < SLOPE[1][0] + 0.3) continue;
    const [w, d, h] = [0.04 + 0.1 * hash(i + 460), 0.03 + 0.07 * hash(i + 490), 0.008 + 0.02 * hash(i + 520)];
    pod.put(box(w, h, d), hash(i + 550) > 0.35 ? grey : metal, P(u, SLOPE[1][1] + 0.006 + h / 2, z));
  }
  for (const u of [-0.42, 0.48]) {
    const z = SLOPE[1][0] + 0.086;
    pod.put(cut(chamfered(0.18, 0.16, 0.036), 0.15), black, P(u, 0.969, z));
    pod.put(drum(0.061, 0.077, 0.065, 12), metal, P(u, 0.984, z - 0.07), [Math.PI / 2, 0, 0]);
    pod.put(new THREE.TorusGeometry(0.047, 0.014, 10, 28), grey, P(u, 0.984, z - 0.108));
    pod.put(new THREE.CircleGeometry(0.044, 28), dial, P(u, 0.984, z - 0.111), [0, Math.PI, 0]);
    for (const x of [-0.064, 0.064]) {
      pod.put(drum(0.009, 0.009, 0.011, 6), rivet, P(u + x, 0.915, z - 0.082), [Math.PI / 2, 0, 0]);
    }
  }

  // The pedestal between the front seats. Its top is flat and low, under the sessions display's
  // lower edge as the seated eye sees it: the levers' slot (below) with the switch for home ahead
  // of it, where the pilot sees it, and a bank of keys behind.
  pod.put(cut(chamfered(0.4, 0.62, 0.038), 0.91), plating, P(0, 0.31, 13.78));
  pod.put(box(0.355, 0.03, 0.385), black, P(0, 0.643, 13.586));
  bank(P(0, 0.66, 13.586), [-1, 0, 0], [0, 0, 1], 0.34, 0.36, 7, [KINDS.buttons, KINDS.lamps, KINDS.toggles], true, 0.17, { blink: true });
  for (const side of [-1, 1]) {
    bank(P(side * 0.203, 0.32, 13.78), [0, 0, -side], [0, 1, 0], 0.88, 0.49, 8 + side, [KINDS.grille, KINDS.sliders, KINDS.lamps]);
    pod.put(box(0.026, 0.062, 0.92), metal, P(side * 0.187, 0.598, 13.78));
    pod.put(box(0.016, 0.035, 0.87), frame, P(side * 0.196, 0.648, 13.78));
  }
  pod.put(box(0.346, 0.042, 0.06), frame, P(0, 0.631, 13.34));

  // The canopy (35, 45): the panes of the outer course from the outer ring to the ring between,
  // those of the inner course from there to the round pane at the tip. The lower sector is lined
  // metal, where the hull's chin closes over the console. The two courses of window ribs stagger.
  const coneP = (a, z, inset = 0) => P((coneAt(z) - inset) * Math.cos(a), UP + (coneAt(z) - inset) * Math.sin(a), z);
  const coneN = (a, z0, z1) => {
    const slant = Math.atan2(coneAt(z0) - coneAt(z1), z1 - z0);
    return [-Math.cos(a) * Math.cos(slant), -Math.sin(a) * Math.cos(slant), -Math.sin(slant)];
  };
  const [chinFrom, chinTo] = CANOPY_CHIN;
  const outline = Array.from({ length: 4 }, (_, i) => Math.PI / 8 + i * Math.PI / 4);
  const faceLine = [Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4];
  const course = (z0, z1, divisions, width) => {
    const open = [chinTo - TAU, ...divisions.filter((a) => a > chinTo - TAU && a < chinFrom), chinFrom];
    for (let k = 1; k < open.length; k += 1) {
      const [a0, a1] = [open[k - 1], open[k]];
      const steps = Math.max(1, Math.round(8 * (a1 - a0)));
      glassAll.push(grid(2, steps, (i, j) => {
        const a = a0 + (j / steps) * (a1 - a0);
        return [coneP(a, z0 + (z1 - z0) * i / 2, 0.025), coneN(a, z0, z1), [j / steps, i / 2]];
      }));
    }
    pod.add(grid(2, 16, (i, j) => {
      const a = chinFrom + (chinTo - chinFrom) * j / 16;
      return [coneP(a, z0 + (z1 - z0) * i / 2, 0.006), coneN(a, z0, z1), [j / 4, i / 2]];
    }), canopyFrame);
    for (const a of divisions) mullion(a, z0, z1, width);
    for (const a of [chinFrom, chinTo]) {
      pod.add(bar(coneP(a, z0, 0.047), coneP(a, z1, 0.047), 0.063, 0.087, [Math.cos(a), 0, 0]), seal);
      pod.add(bar(coneP(a, z0, 0.09), coneP(a, z1, 0.09), 0.027, 0.026, [Math.cos(a), 0, 0]), canopyFastener);
      // Along the outer course's sill, a corrugated conduit in clamps, just under the glass.
      if (z0 !== CONE) continue;
      const low = a === chinFrom ? a + 0.075 : a - 0.075;
      const run = [z0 + 0.085, (z0 + z1) / 2, z1 - 0.075].map((z) => coneP(low, z, 0.085));
      ribbedHose(sillHose, run, 0.026, 0.028, 6);
      for (const z of [z0 + 0.16, z1 - 0.15]) {
        pod.put(box(0.07, 0.034, 0.03), metal, coneP(low, z, 0.08));
        pod.put(drum(0.009, 0.009, 0.012, 6), rivet, coneP(low - Math.sign(Math.cos(a)) * 0.03, z, 0.1), [0, 0, Math.PI / 2]);
      }
    }
  };
  const tip = new THREE.CircleGeometry(NOSE - 0.025 * GROW, 32);
  tip.rotateY(Math.PI);
  tip.translate(...P(0, UP, TIP - 0.018 * GROW));
  glassAll.push(tip);
  // The frames: thick rings of square section, each with its face to the room and its inner edge,
  // and the bars of both courses.
  // Its inner edges are bevelled, to catch the light, and a ring of bolt heads runs round its face
  // over the glass and the sill.
  const hoop = (z, r, wide, deep, segments = 64) => {
    const at = (t, rr, zz) => P(rr * Math.cos(t), UP + rr * Math.sin(t), zz);
    const t = (j) => (j * TAU) / segments;
    const c = Math.min(0.026, deep * 0.22);
    const [z0, z1, inner] = [z - wide / 2, z + wide / 2, r - deep];
    // Its section from the face round the inner edge to the far side, [radius, z, lean in, lean along].
    const roll = [0, 1, 2, 3].map((k) => (k * Math.PI) / 6);
    const line = [[r, z0, 0, -1],
      ...roll.map((q) => [inner + c - c * Math.sin(q), z0 + c - c * Math.cos(q), Math.sin(q), -Math.cos(q)]),
      ...roll.map((q) => [inner + c - c * Math.cos(q), z1 - c + c * Math.sin(q), Math.cos(q), Math.sin(q)])];
    pod.add(grid(line.length - 1, segments, (i, j) => {
      const [rr, zz, lean, along] = line[i];
      return [at(t(j), rr, zz), [-Math.cos(t(j)) * lean, -Math.sin(t(j)) * lean, along], [i / (line.length - 1), (j * r) / segments]];
    }), canopyFrame);
    pod.add(grid(1, segments, (i, j) => [at(t(j), i ? r : inner + c, z1), [0, 0, 1], [i, j / segments]]), seal);
    pod.add(grid(1, segments, (i, j) => [at(t(j), inner + c + (i ? 0.036 : 0.008), z0 - 0.008), [0, 0, -1], [i, j / segments]]), canopyFastener);
    const ring = inner + c + 0.022;
    const step = 0.2 / ring;
    for (let a = -0.5; a <= Math.PI + 0.5; a += step) {
      pod.put(drum(0.0105, 0.0125, 0.009, 6), rivet, at(a, ring, z0 - 0.012), [Math.PI / 2, 0, a]);
    }
    // Its face is built of plates, each a short curved segment proud of the ring with a seam to
    // the next, bolted either side of every seam.
    const [lo, hi] = [inner + c + 0.044, r - 0.01];
    if (hi - lo < 0.03) return;
    const span = 0.4 / hi;
    for (let a = -0.6; a < Math.PI + 0.6; a += span) {
      const [a0, a1] = [a + 0.012 / hi, a + span - 0.012 / hi];
      const arc = (rr, from, to) => [0, 1, 2, 3, 4].map((k) => {
        const t = from + ((to - from) * k) / 4;
        return new THREE.Vector2(rr * Math.cos(t), rr * Math.sin(t));
      });
      const shape = new THREE.Shape([...arc(lo, a0, a1), ...arc(hi, a1, a0)]);
      const piece = smoothed(new THREE.ExtrudeGeometry(shape, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelOffset: -0.004, bevelSegments: 1, curveSegments: 1 }), 0.9);
      piece.translate(CX, UP, z0 - 0.0125);
      pod.add(piece, framePlate);
      // Grime and rust gathered where this plate meets the last.
      const [rr, tt] = [new THREE.Vector3(Math.cos(a), Math.sin(a), 0), new THREE.Vector3(-Math.sin(a), Math.cos(a), 0)];
      const centre = new THREE.Vector3(...at(a, (lo + hi) / 2, z0 - 0.0185));
      const [hr, ht] = [(hi - lo) / 2 + 0.02, 0.05 + 0.03 * hash(a * 17)];
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => centre.clone().addScaledVector(tt, u * ht).addScaledVector(rr, v * hr).toArray());
      pod.add(patch(corners, [[0, 0], [1, 0], [1, 1], [0, 1]], centre.clone().add(new THREE.Vector3(0, 0, -1)).toArray()), rust);
      for (const t of [a0 + 0.035 / hi, a1 - 0.035 / hi]) {
        pod.put(drum(0.009, 0.011, 0.008, 5), rivet, at(t, (lo + hi) / 2, z0 - 0.021), [Math.PI / 2, 0, t]);
      }
    }
  };
  hoop(CONE + 0.024, POD + 0.035, 0.135, 0.133);
  hoop(BAND, RIM + 0.025, 0.13, 0.13);
  hoop(TIP, NOSE + 0.02, 0.105, 0.09, 48);
  // A coiled cable up each side of the outer ring from under the sill, clipped to it.
  for (const side of [1, -1]) {
    const r = POD + 0.005;
    const z = CONE + 0.024 - 0.135 / 2 - 0.035;
    const run = [];
    for (let k = 0; k <= 10; k += 1) {
      const a = -0.32 + (1.2 * k) / 10;
      const t = side > 0 ? a : Math.PI - a;
      run.push(P(r * Math.cos(t), UP + r * Math.sin(t), z));
    }
    ribbedHose(sillHose, run, 0.024, 0.028, 6);
    for (const a of [-0.2, 0.3, 0.75]) {
      const t = side > 0 ? a : Math.PI - a;
      pod.put(box(0.05, 0.035, 0.06), metal, P((r + 0.01) * Math.cos(t), UP + (r + 0.01) * Math.sin(t), z + 0.02), [0, 0, t]);
    }
  }
  const mullion = (a, from, to, width) => {
    const z0 = from + 0.048;
    const z1 = to - 0.041;
    const radial = [Math.cos(a), Math.sin(a), 0];
    const centre = (z0 + z1) / 2;
    for (const [start, end] of [[z0, centre], [centre, z1]]) {
      pod.add(beam(coneP(a, start, 0.044), coneP(a, end, 0.044), width * 0.86, 0.098, radial, 0.022), canopyFrame);
      pod.add(bar(coneP(a, start + 0.03, 0.097), coneP(a, end - 0.03, 0.097), 0.022, 0.012, radial), canopyFrame);
    }
    for (const side of [-1, 1]) {
      const b = a + side * 0.023;
      pod.add(bar(coneP(b, z0, 0.101), coneP(b, z1, 0.101), 0.013, 0.014, radial), canopyFastener);
    }
    for (const z of [z0 + 0.049, z1 - 0.043]) {
      pod.add(bar(coneP(a, z - 0.041, 0.095), coneP(a, z + 0.037, 0.115), width * 1.02, 0.040, radial), metal);
      for (const offset of [-0.021, 0.021]) {
        pod.put(drum(0.012, 0.012, 0.012, 6), rivet, coneP(a + offset, z, 0.121), [0, 0, a - Math.PI / 2]);
      }
    }
  };
  course(CONE, BAND, outline, 0.13);
  course(BAND, TIP, faceLine, 0.103);
  // Hardware behind the opaque chin under each sill, clear of the live windows.
  for (const side of [-1, 1]) {
    const a = side > 0 ? -0.16 : Math.PI + 0.16;
    const up = [0, 1, 0];
    for (const [span, z0, z1] of [[0.11, CONE + 0.15, BAND - 0.13], [0.074, BAND + 0.11, TIP - 0.14]]) {
      const amid = a - side * 0.02;
      pod.add(bar(coneP(amid, z0, 0.035), coneP(amid, z1, 0.035), 0.035, span, up), metal);
      for (const z of [z0 + 0.026, z1 - 0.023]) {
        pod.add(bar(coneP(amid, z - 0.015, 0.051), coneP(amid, z + 0.015, 0.051), 0.027, span * 0.84, up), grey);
      }
    }
  }
  mesh(room, sillHose, conduit, 'falcon-sill-conduit');
  const panes = new THREE.Mesh(merged(glassAll), basic('#C2D8EA', { opacity: 0.12 }));
  panes.name = 'falcon-canopy';
  panes.userData.outside = 'window';
  room.add(panes);
  // Dust on the glass, thickest in each pane's corners and along its frames, in streaks below.
  const dust = new THREE.Mesh(panes.geometry, new THREE.MeshBasicMaterial({ map: dustTexture(), color: '#C9D2D8', transparent: true, opacity: 0.45, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  dust.name = 'falcon-canopy-dust';
  // Before the dust, the glass takes the edge off whatever bright light is seen through it: each
  // channel of what is behind the pane is held under a ceiling (the smaller of the two is kept),
  // so a lamp in the hall reads as a soft pale glow, not a white disc, and the rest is untouched.
  // Through the jump the ceiling is lifted (idle), so its flash is seen whole.
  const ceiling = new THREE.Mesh(panes.geometry, new THREE.MeshBasicMaterial({ color: CEILING, depthWrite: false, fog: false, toneMapped: false, transparent: true, opacity: 0.5, blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  ceiling.name = 'falcon-canopy-ceiling';
  ceiling.renderOrder = 0.5;
  ceiling.raycast = () => {};
  room.add(ceiling);
  dust.renderOrder = 1;
  dust.raycast = () => {};
  room.add(dust);

  pod.into(room);

  // Low cloth pilot seats and tall pressed observer shells, each independently selectable.
  const seatParts = pile();
  const seats = SEATS.map((seat) => {
    const group = new THREE.Group();
    group.name = seat.name;
    group.position.set(...P(seat.u, 0, seat.z));
    const ahead = seat.z > 13;
    for (const x of [-0.17, 0.17]) {
      seatParts.put(box(0.08, 0.04, 0.48), metal, [x, 0.023, -0.02]);
      seatParts.put(box(0.057, 0.29, 0.15), black, [x, 0.18, -0.04]);
    }
    seatParts.put(cut(chamfered(0.56, 0.55, 0.1), 0.055), metal, [0, 0.35, 0.015], [-Math.PI / 2, 0, 0]);
    seatParts.put(soft(rounded(0.532, 0.493, 0.09), 0.102), padding, [0, 0.415, 0.035], [-Math.PI / 2, 0, 0]);
    if (ahead) {
      seatParts.add(seatBack([
        [0.38, 0.22, -0.22, 0.02], [0.45, 0.291, -0.23, 0.076],
        [0.58, 0.30, -0.263, 0.075], [0.81, 0.269, -0.299, 0.07],
        [1.03, 0.226, -0.345, 0.064], [1.18, 0.211, -0.374, 0.061],
        [1.275, 0.201, -0.39, 0.055], [1.329, 0.177, -0.394, 0.049],
        [1.367, 0.126, -0.395, 0.038], [1.385, 0.066, -0.395, 0.023],
        [1.392, 0.002, -0.394, 0.002],
      ], 0.59), hide);
      seatParts.add(seatBack([
        [0.42, 0.12, -0.169, 0.006], [0.51, 0.26, -0.18, 0.042],
        [0.66, 0.259, -0.201, 0.041], [0.85, 0.229, -0.241, 0.033],
        [1.06, 0.192, -0.293, 0.028], [1.19, 0.18, -0.319, 0.027],
        [1.275, 0.166, -0.34, 0.021], [1.333, 0.128, -0.351, 0.017],
        [1.362, 0.05, -0.367, 0.009], [1.367, 0.002, -0.375, 0.002],
      ], 0.6), padding);
      const rear = [0, 0.875, -0.386];
      seatParts.put(soft(rounded(0.33, 0.63, 0.055, 0.13), 0.021), pleat, rear, [0.175, 0, 0]);
      seatParts.add(bar([-0.126, 1.233, -0.459], [0.126, 1.233, -0.459], 0.028, 0.024, [0, 1, 0]), metal);
      for (const side of [-1, 1]) {
        seatParts.put(box(0.035, 0.026, 0.045), grey, [side * 0.125, 1.233, -0.447]);
        const seam = [];
        for (const [y, x, z] of [[0.58, 0.271, -0.309], [0.81, 0.247, -0.343], [1.04, 0.21, -0.391], [1.26, 0.178, -0.421]]) {
          seam.push([side * x, y, z]);
        }
        for (let i = 1; i < seam.length; i += 1) seatParts.add(bar(seam[i - 1], seam[i], 0.008, 0.007, [0, 0, 1]), stitch);
      }
    } else {
      seatParts.add(seatBack([
        [0.38, 0.205, -0.255, 0.031], [0.46, 0.269, -0.279, 0.055],
        [0.77, 0.269, -0.295, 0.063], [0.89, 0.174, -0.319, 0.058],
        [1.07, 0.155, -0.345, 0.048], [1.16, 0.263, -0.369, 0.059],
        [1.33, 0.256, -0.396, 0.066], [1.49, 0.239, -0.377, 0.073],
        [1.57, 0.21, -0.309, 0.078], [1.64, 0.181, -0.27, 0.064],
        [1.67, 0.15, -0.258, 0.034], [1.68, 0.003, -0.254, 0.003],
      ], 0.48), shell);
      seatParts.put(soft(rounded(0.406, 0.33, 0.06), 0.074), padding, [0, 0.65, -0.202], [-0.06, 0, 0]);
      for (let i = 0; i < 6; i += 1) {
        seatParts.put(box(0.267, 0.026, 0.026), hide, [0, 0.86 + 0.05 * i, -0.268 - 0.009 * i], [-0.15, 0, 0]);
      }
      seatParts.put(soft(rounded(0.34, 0.147, 0.058), 0.039), pleat, [0, 1.53, -0.209], [0.39, 0, 0]);
      for (const side of [-1, 1]) {
        seatParts.add(bar([side * 0.146, 1.20, -0.346], [side * 0.149, 1.46, -0.33], 0.016, 0.025, [0, 0, 1]), canopyFastener);
        seatParts.put(drum(0.013, 0.013, 0.011, 6), grey, [side * 0.147, 1.225, -0.331], [Math.PI / 2, 0, 0]);
      }
      seatParts.put(cut(chamfered(0.382, 0.47, 0.072), 0.021), metal, [0, 1.34, -0.46], [-0.105, 0, 0]);
      seatParts.put(cut(chamfered(0.326, 0.39, 0.064), 0.018), shell, [0, 1.34, -0.48], [-0.105, 0, 0]);
      for (const side of [-1, 1]) {
        seatParts.put(new THREE.TorusGeometry(0.043, 0.011, 8, 22), rivet, [side * 0.212, 1.544, -0.307], [0, side * Math.PI / 2, 0]);
        for (const [y, z] of [[0.53, -0.28], [0.73, -0.296], [1.21, -0.375], [1.34, -0.39], [1.45, -0.38]]) {
          seatParts.put(drum(0.012, 0.015, 0.014, 6), grey, [side * 0.249, y, z], [0, 0, Math.PI / 2]);
        }
        for (const y of [1.18, 1.49]) {
          seatParts.put(drum(0.011, 0.011, 0.008, 6), rivet, [side * 0.147, y, -0.49], [Math.PI / 2, 0, 0]);
        }
      }
    }
    for (const x of [-0.3, 0.3]) {
      seatParts.put(cut(rounded(0.062, 0.32, 0.024), 0.041), hide, [x, 0.636, 0.006], [-Math.PI / 2, 0, 0]);
      seatParts.put(box(0.037, 0.24, 0.054), metal, [x, 0.505, -0.079], [-0.3, 0, 0]);
      seatParts.put(drum(0.06, 0.06, 0.029, 10), grey, [x * 0.91, 0.485, -0.22], [0, 0, Math.PI / 2]);
    }
    seatParts.into(group);
    room.add(group);
    return group;
  });

  // The hyperspace levers, three side by side with a bar across their grips, on a pivot at the
  // pedestal's top, low on the right of the pilot's view; and the switch that sets course for home,
  // ahead of them.
  const pivot = new THREE.Group();
  pivot.name = 'falcon-lever';
  pivot.position.set(...P(0, LEVER.y, LEVER.z));
  pivot.rotation.x = REST;
  const leverParts = pile();
  for (const [i, x] of [-0.086, 0, 0.086].entries()) {
    const high = LEVER.long + (i === 1 ? 0.024 : 0);
    leverParts.put(drum(0.01, 0.014, high, 8), grey, [x, high / 2, 0]);
    leverParts.put(drum(0.022, 0.016, 0.055, 10), metal, [x, high - 0.011, 0]);
    for (const y of [high - 0.035, high + 0.009]) {
      leverParts.put(drum(0.023, 0.023, 0.009, 10), grey, [x, y, 0]);
    }
    leverParts.put(new THREE.SphereGeometry(i === 1 ? 0.027 : 0.02, 18, 12), rivet, [x, high + 0.025, 0]);
  }
  leverParts.put(drum(0.018, 0.018, 0.205, 8), grey, [0, 0.075, 0], [0, 0, Math.PI / 2]);
  leverParts.into(pivot);
  room.add(pivot);
  const slotParts = pile();
  slotParts.put(cut(chamfered(0.31, 0.297, 0.035), 0.073), metal, P(0, 0.651, LEVER.z), [-Math.PI / 2, 0, 0]);
  for (const x of [-0.086, 0, 0.086]) {
    slotParts.put(box(0.034, 0.006, 0.216), shade, P(x, 0.692, LEVER.z));
    for (const side of [-1, 1]) {
      slotParts.put(box(0.014, 0.018, 0.23), grey, P(x + side * 0.024, 0.7, LEVER.z));
      slotParts.put(box(0.035, 0.017, 0.023), grey, P(x, 0.7, LEVER.z + side * 0.122));
    }
  }
  const home = new THREE.Group();
  home.name = 'falcon-home';
  home.position.set(...P(0.115, 0.641, 14.13));
  slotParts.into(room);
  const guard = pile();
  guard.put(cut(chamfered(0.13, 0.091, 0.015), 0.035), metal, [0, 0.017, 0], [-Math.PI / 2, 0, 0]);
  guard.put(box(0.081, 0.01, 0.063), black, [0, 0.036, 0]);
  guard.into(home);
  const homeLamp = new THREE.Mesh(box(0.06, 0.02, 0.05), basic('#2A3A2E', { fog: false }));
  homeLamp.position.set(0, 0.04, 0);
  home.add(homeLamp);
  room.add(home);

  // A small part of its own, to be pointed at and worked: a group named `name` at `at`, its pieces
  // put in by `fill(put)` in the group's own coordinates.
  const part = (name, at, fill, quaternion = null) => {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(...at);
    if (quaternion) group.quaternion.copy(quaternion);
    const pieces = pile();
    fill(pieces.put);
    pieces.into(group);
    room.add(group);
    return group;
  };
  // Turned so its up is the sloping panel's face.
  const onFace = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, slope[2], -slope[1]).normalize());
  const lift = (u, k, up) => {
    const [x, y, z] = onSlope(u, k);
    const n = new THREE.Vector3(0, slope[2], -slope[1]).normalize();
    return [x + n.x * up, y + n.y * up, z + n.z * up];
  };

  // The yokes, out of the panel toward the front seats, each on a pivot where it leaves the panel.
  const yokes = [SEATS[0].u, SEATS[1].u].map((u, i) => part(i ? 'falcon-yoke-copilot' : 'falcon-yoke-pilot', P(u, 0.65, DASH + 0.02), (put) => {
    put(drum(0.056, 0.068, 0.071, 10), metal, [0, 0, -0.054], [Math.PI / 2, 0, 0]);
    put(drum(0.029, 0.035, 0.29, 8), grey, [0, 0.016, -0.218], [Math.PI / 2 - 0.15, 0, 0]);
    const fork = [[-0.218, 0.108, -0.343], [-0.174, 0.057, -0.356], [-0.094, 0.044, -0.356], [0, 0.043, -0.352],
      [0.094, 0.044, -0.356], [0.174, 0.057, -0.356], [0.218, 0.108, -0.343]];
    const bend = new THREE.CatmullRomCurve3(fork.map((xyz) => new THREE.Vector3(...xyz)));
    put(new THREE.TubeGeometry(bend, 28, 0.026, 14), grey);
    put(cut(chamfered(0.112, 0.069, 0.023), 0.06), metal, [0, 0.041, -0.357]);
    for (const side of [-1, 1]) {
      put(cut(rounded(0.059, 0.118, 0.023), 0.052), seal, [side * 0.211, 0.127, -0.345], [0.13, 0, -side * 0.38]);
      put(cut(chamfered(0.038, 0.023, 0.007), 0.023), grey, [side * 0.224, 0.176, -0.347], [0.13, 0, -side * 0.38]);
      put(box(0.014, 0.012, 0.014), caps[1][0], [side * 0.222, 0.184, -0.353]);
    }
  }));

  // The hinged panel on the pilot's side of the ceiling takes a thump.
  const overhead = part('falcon-overhead', P(0.55, S.roof - 0.031, HOOD - 0.19), (put) => {
    put(box(0.03, 0.15, 0.27), frame, [-0.015, -0.075, 0]);
    for (let k = 0; k < 10; k += 1) put(new THREE.PlaneGeometry(0.035, 0.035), caps[[0, 1, 2, 4, 0][k % 5]][k % 2], [-0.032, -0.04 - 0.066 * Math.floor(k / 5), -0.104 + 0.052 * (k % 5)], [0, -Math.PI / 2, 0]);
  });

  // The switch row and telltales sit under the ceiling, aft of the canopy's center pane.
  const toggles = [];
  const steps = [];
  part('falcon-switches', P(-0.075, SPINE.low, HOOD - 0.28), (put) => {
    put(box(0.44, 0.015, 0.17), metal, [0, 0, 0]);
  });
  const switchRow = room.getObjectByName('falcon-switches');
  for (let k = 0; k < 8; k += 1) {
    const x = -0.1925 + 0.055 * k;
    const stick = new THREE.Mesh(box(0.012, 0.037, 0.012), grey);
    stick.geometry.translate(0, -0.0185, 0);
    stick.position.set(x, -0.008, -0.04);
    stick.rotation.x = 0.5;
    switchRow.add(stick);
    toggles.push(stick);
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.026, 0.026), basic('#3A1410', { fog: false }));
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(x, -0.0085, 0.05);
    switchRow.add(lamp);
    steps.push(lamp);
  }

  // The deflector switch on the co-pilot's side of the panel, under a guard, and the navicomputer's
  // keypad on the pilot's side.
  const deflector = part('falcon-deflector', lift(-1.08, 0.3, 0.012), (put) => {
    put(box(0.12, 0.024, 0.09), black, [0, 0, 0]);
    put(box(0.012, 0.03, 0.08), grey, [-0.05, 0.02, 0]);
    put(box(0.012, 0.03, 0.08), grey, [0.05, 0.02, 0]);
  }, onFace);
  const flip = new THREE.Mesh(box(0.016, 0.06, 0.016), caps[1][0]);
  flip.geometry.translate(0, 0.03, 0);
  flip.position.set(0, 0.012, 0);
  flip.rotation.x = 0.45;
  deflector.add(flip);
  const keypad = part('falcon-navicomputer', lift(1.18, 0.32, 0.012), (put) => {
    put(box(0.2, 0.022, 0.16), black, [0, 0, 0]);
  }, onFace);
  const keys = pile();
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) keys.put(box(0.036, 0.012, 0.03), j === 2 && i === 3 ? caps[2][0] : grey, [-0.06 + 0.06 * j, 0.016, -0.054 + 0.036 * i]);
  const keyGroup = new THREE.Group();
  keys.into(keyGroup);
  keypad.add(keyGroup);

  // The master alarm on the sloping panel beside the sessions display: dark until a session waits on
  // the owner, then flashing red. Pressing it shows the list of sessions.
  const alarm = part('falcon-alarm', lift(0.38, 0.78, 0.008), (put) => {
    put(box(0.1, 0.016, 0.07), black, [0, 0, 0]);
  }, onFace);
  const alarmLamp = new THREE.Mesh(box(0.075, 0.014, 0.05), basic('#3A0E0A', { fog: false }));
  alarmLamp.position.y = 0.012;
  alarm.add(alarmLamp);

  // Finds: a headset hung on the pilot's seat, and a long spanner left propped against the
  // co-pilot's side console.
  const headset = part('falcon-headset', P(SEATS[0].u + 0.12, 1.265, SEATS[0].z - 0.52), (put) => {
    const band = new THREE.TorusGeometry(0.085, 0.009, 8, 24, Math.PI);
    put(band, metal, [0, -0.06, 0], [0, Math.PI / 2, 0]);
    for (const side of [-1, 1]) {
      put(drum(0.04, 0.04, 0.03, 10), hide, [0, -0.07, side * 0.085], [Math.PI / 2, 0, 0]);
      put(drum(0.032, 0.034, 0.014, 10), grey, [0, -0.07, side * 0.102], [Math.PI / 2, 0, 0]);
    }
    put(box(0.008, 0.008, 0.12), metal, [0.02, -0.11, 0.13], [0.6, 0, 0]);
  });
  headset.rotation.y = Math.PI / 2;
  const spanner = part('falcon-spanner', P(-1.03, 0.0, 12.62), (put) => {
    put(box(0.03, 0.46, 0.018), grey, [0, 0.23, 0]);
    put(box(0.1, 0.05, 0.02), grey, [0, 0.48, 0]);
    put(box(0.022, 0.06, 0.02), grey, [-0.04, 0.53, 0]);
    put(box(0.022, 0.06, 0.02), grey, [0.04, 0.53, 0]);
    put(box(0.036, 0.14, 0.024), stitch, [0, 0.08, 0]);
  });
  spanner.rotation.z = 0.2;

  // The displays: the sessions in the middle of the panel, the pilot's targeting display and the
  // co-pilot's shields either side.
  const tilt = Math.atan2(slope[2], slope[1]);
  const monitorMounts = pile();
  const monitor = (name, u, k, w, h, ppm) => {
    const rotation = [-tilt, Math.PI];
    const centre = new THREE.Vector3(...lift(u, k, 0.017));
    const angles = new THREE.Euler(...rotation, 0, 'YXZ');
    const placed = (x, y, z) => new THREE.Vector3(x, y, z).applyEuler(angles).add(centre).toArray();
    monitorMounts.put(cut(rounded(w + 0.058, h + 0.062, 0.032), 0.032), black, placed(0, 0, -0.025), rotation);
    for (const s of [-1, 1]) {
      monitorMounts.put(box(w + 0.027, 0.015, 0.021), metal, placed(0, s * (h / 2 + 0.009), 0.005), rotation);
      monitorMounts.put(box(0.016, h + 0.013, 0.02), frame, placed(s * (w / 2 + 0.009), 0, 0.004), rotation);
    }
    return display(room, name, w, h, ppm, centre.toArray(), rotation);
  };
  const middleScreen = monitor('falcon-display', 0, 0.57, 0.415, 0.315, 1050);
  middleScreen.screen.material.color.set('#879691');
  const nav = monitor('falcon-nav', SEATS[0].u, 0.59, 0.274, 0.208, 900);
  const shields = monitor('falcon-shields', SEATS[1].u, 0.59, 0.274, 0.208, 900);
  nav.screen.material.color.set('#768F83');
  shields.screen.material.color.set('#718986');
  monitorMounts.into(room);

  // The working lamps: a small hooded lamp low on each side wall under the sill, throwing a warm
  // pool across the console's ends, and one on each wall over the tall consoles; each a dark hood
  // with its lens under it and a soft halo.
  const lampParts = pile();
  const chinLamp = (side) => coneP(side > 0 ? -0.11 : Math.PI + 0.11, CONE + 0.36, 0.006);
  const wallLamp = (side) => P(side * 1.59, 1.56, 13.05);
  const lampsAt = [1, -1].flatMap((side) => [[chinLamp(side), side > 0 ? -0.11 : Math.PI + 0.11], [wallLamp(side), side > 0 ? 0 : Math.PI]]);
  for (const [at, a] of lampsAt) {
    const z = new THREE.Vector3(-Math.cos(a), -Math.sin(a), 0);
    const y = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
    if (y.y < 0) y.negate();
    const x = new THREE.Vector3().crossVectors(y, z);
    const place = (px, py, pz) => new THREE.Matrix4().makeBasis(x, y, z).setPosition(new THREE.Vector3(...at).addScaledVector(x, px).addScaledVector(y, py).addScaledVector(z, pz));
    lampParts.add(box(0.21, 0.04, 0.07), black, place(0, 0.02, 0.035));
    lampParts.add(box(0.17, 0.012, 0.04), lens, place(0, -0.002, 0.04));
    for (const px of [-0.06, 0, 0.06]) lampParts.add(box(0.006, 0.008, 0.05), metal, place(px, -0.01, 0.042));
    const halo = glow(room, '#FFC58A', 0.3, ...new THREE.Vector3().setFromMatrixPosition(place(0, -0.03, 0.07)).toArray(), 0.6);
    halo.raycast = () => {};
  }
  lampParts.into(room);

  // Light: dim, as the set is lit. A warm overhead over the seats, the cool wash of the strip lamps
  // on the back wall (34), the screens' glow over the panel, what comes in through the canopy, and
  // the warm pools of the four working lamps; between them only the fill of wear.js.
  const lights = {};
  for (const [name, colour, power, reach, x, y, z, decay = 1.4] of [
    ['roof', '#F2D2AE', 0.9, 3.6, 0.46, 2.21, 12.35, 1.8],
    ['panel', '#A8DCC4', 0.45, 1.6, -0.2, 1.22, 14.05, 2],
    ['canopy', '#AFC4E6', 1.5, 4.6, 0.08, 1.93, 15.07, 1.7],
    ['aft', '#9CD6FF', 1.3, 3.2, -0.65, 1.78, 11.35, 1.7],
    ['sill-port', '#FFBE7E', 0.55, 1.7, 1.5, 1.02, 14.86, 2],
    ['sill-starboard', '#FFBE7E', 0.55, 1.7, -1.5, 1.02, 14.86, 2],
    ['wall-port', '#FFB474', 0.55, 1.7, 1.38, 1.5, 13.05, 2],
    ['wall-starboard', '#FFB474', 0.55, 1.7, -1.38, 1.5, 13.05, 2],
  ]) {
    const lamp = new THREE.PointLight(colour, power, reach, decay);
    lamp.position.set(...P(x, y, z));
    room.add(lamp);
    lights[name] = { lamp, power, colour: new THREE.Color(colour) };
  }

  const own = {
    lever: pivot,
    angle: REST,
    throwing: false,
    heldTill: -1,
    now: 0,
    last: null,
    jumpAt: null,
    tick: -1,
    phase: '',
    blinkers,
    steady,
    face,
    diffuser,
    scatter,
    homeLamp,
    yokes,
    stick: [0, 0],
    overhead,
    thumpAt: -9,
    thumps: 0,
    power: 1,
    toggles,
    steps,
    flipped: false,
    stepped: 0,
    deflector: flip,
    shieldMode: 0,
    keys: keyGroup,
    plotAt: -9,
    plots: 0,
    plotting: '',
    alarmLamp,
    headset,
    spanner,
    middle: middleScreen,
    nav,
    shields,
    lights,
    seats,
    panes,
    ceiling,
  };
  // The cockpit's and the passage's own shade (shade.js), from all that stays put: the levers and
  // the yokes move; the glass and the ceiling's shade over it are clear, so they are left out.
  occlude(room, { skip: [own.lever, ...[].concat(own.yokes ?? [])].filter(Boolean) });
  occlude(tubeZone);
  cheaperLamps(...Object.values(zones));
  return own;
}

///////////////
// Controls
///////////////

const seatControl = (seat) => {
  const eye = seat.helm ? PILOT.eye : eyeOf(seat);
  const side = Math.sign(seat.u);
  const front = seat.z > 13;
  // The observers look inboard across the gap between the two front seats.
  const look = front ? forwardLook(eye, side) : [eye[0] - side * 7.45, 2.93, eye[2] + VIEW_DISTANCE];
  return {
    id: seat.id,
    part: seat.name,
    kind: 'seat',
    act: 'sit',
    label: seat.label,
    seat: {
      eye,
      look,
      helm: !!seat.helm,
      stand: [CX + side * (front ? 0.3 : 0.2), 0, front ? 12.72 : 12.62],
    },
  };
};

// How far a move of p 0 to 1 is through a swing out and back.
const there = (p) => Math.sin(Math.PI * p);
// Start the figures running on the pilot's display, once for each time a control is worked.
const plot = (own, state, what) => {
  if (!state || state.count === own.plots) return;
  own.plots = state.count;
  own.plotAt = own.now;
  own.plotting = what;
};

export const controls = [
  ...SEATS.map(seatControl),
  {
    id: 'cockpit-hyperspace',
    part: 'falcon-lever',
    kind: 'lever',
    act: 'depart',
    label: 'Hyperspace levers: jump to lightspeed',
    seconds: 0.4,
    // The pull only gives: the rest of the throw comes as the ship jumps (idle).
    move: (p, own) => {
      if (!own?.lever) return;
      own.throwing = p < 1;
      own.heldTill = own.now + 4;
      own.angle = REST + (THROWN - REST) * GIVE * (1 - (1 - p) ** 2);
      own.lever.rotation.x = own.angle;
    },
  },
  {
    id: 'cockpit-home',
    part: 'falcon-home',
    kind: 'switch',
    act: 'home',
    label: 'Nav computer: plot the course home',
    seconds: 0.5,
    move: (p, own, state) => {
      if (!own?.homeLamp) return;
      own.homeLamp.position.y = 0.04 - 0.012 * there(p);
      plot(own, state, 'HOME');
    },
  },
  { id: 'cockpit-sessions', part: 'falcon-display', kind: 'screen', act: 'sessions', label: 'Display: every session', seconds: 0.4 },
  {
    id: 'cockpit-alarm',
    part: 'falcon-alarm',
    kind: 'button',
    act: 'sessions',
    label: 'Master alarm: lit red while a session waits on you',
    seconds: 0.3,
    move: (p, own) => {
      if (own?.alarmLamp) own.alarmLamp.position.y = 0.012 - 0.006 * there(p);
    },
  },
  {
    id: 'cockpit-overhead',
    part: 'falcon-overhead',
    kind: 'panel',
    label: 'Overhead panel: give it a thump',
    seconds: 0.5,
    move: (p, own, state) => {
      if (!own?.overhead) return;
      if (state && state.count !== own.thumps) {
        own.thumps = state.count;
        own.thumpAt = own.now;
      }
      own.overhead.rotation.z = 0.12 * there(Math.min(1, p * 3)) * (1 - p);
    },
  },
  ...['pilot', 'copilot'].map((who, i) => ({
    id: `cockpit-yoke-${who}`,
    part: `falcon-yoke-${who}`,
    kind: 'yoke',
    label: i ? "Co-pilot's yoke: take hold" : "Pilot's yoke: take hold, and the cross-hair follows",
    seconds: 2.4,
    move: (p, own) => {
      if (!own?.yokes) return;
      const yaw = 0.35 * Math.sin(TAU * p) * there(p);
      const pitch = 0.22 * Math.sin(TAU * 2 * p) * there(p);
      own.yokes[i].rotation.set(pitch, 0, yaw);
      if (!i) own.stick = [yaw / 0.35, pitch / 0.22];
    },
  })),
  {
    id: 'cockpit-switches',
    part: 'falcon-switches',
    kind: 'switch',
    label: 'Overhead switches: throw the row',
    seconds: 1.2,
    move: (p, own, state) => {
      if (!own?.toggles) return;
      own.flipped = !!state?.on;
      own.toggles.forEach((stick, k) => {
        const done = Math.min(1, Math.max(0, p * 9 - k));
        const from = own.flipped ? 0.5 : -0.5;
        stick.rotation.x = from + (-2 * from) * done;
      });
      own.stepped = Math.round(p * 8);
    },
  },
  {
    id: 'cockpit-deflector',
    part: 'falcon-deflector',
    kind: 'switch',
    label: 'Deflector switch: front, rear, double front',
    seconds: 0.4,
    move: (p, own, state) => {
      if (!own?.deflector) return;
      own.shieldMode = (state?.count ?? 0) % 3;
      own.deflector.rotation.x = 0.45 - 0.9 * there(p);
    },
  },
  {
    id: 'cockpit-navicomputer',
    part: 'falcon-navicomputer',
    kind: 'keys',
    label: 'Navicomputer: run the figures',
    seconds: 1.2,
    move: (p, own, state) => {
      if (!own?.keys) return;
      plot(own, state, 'FIGURES');
      own.keys.position.y = -0.006 * Math.abs(Math.sin(Math.PI * 6 * p));
    },
  },
  {
    id: 'cockpit-headset',
    part: 'falcon-headset',
    kind: 'find',
    label: "Headset, hung on the pilot's seat",
    seconds: 1.6,
    move: (p, own) => {
      if (own?.headset) own.headset.rotation.x = 0.5 * Math.sin(TAU * 1.5 * p) * (1 - p);
    },
  },
  {
    id: 'cockpit-spanner',
    part: 'falcon-spanner',
    kind: 'find',
    label: "A spanner, left against the co-pilot's console",
    seconds: 1.2,
    move: (p, own) => {
      if (own?.spanner) own.spanner.rotation.z = 0.2 - 0.25 * there(p);
    },
  },
];

///////////////
// Every frame aboard
///////////////

export function idle(t, own, drive = {}) {
  if (!own?.lever) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const flying = ['lift', 'jump', 'drop'].includes(phase);
  const alarm = !!drive.cloister;

  // The hyperdrive: what it is doing, how far through the jump the ship is, and the jump's light.
  const now = reading(own, drive, t);

  // The levers: given while the ship spools up or flies out, thrown to the stop as the jump begins
  // (the throw runs SWING seconds, so they reach the stop as the stars stretch), held there until
  // the ship arrives, and back to rest after.
  if (phase === 'jump') {
    const k = Math.min(1, (t - own.jumpAt) / SWING);
    own.angle = REST + (THROWN - REST) * THROW(0.3 + 0.7 * k);
    own.throwing = false;
    own.lever.rotation.x = own.angle;
  } else if (!own.throwing) {
    const given = REST + (THROWN - REST) * GIVE;
    const want = phase === 'drop' ? THROWN : phase === 'lift' || t < own.heldTill ? given : REST;
    own.angle += (want - own.angle) * Math.min(1, dt * (phase === 'lift' ? 8 : 2.5));
    own.lever.rotation.x = own.angle;
  }

  // A thump on the overhead panel: everything dies, flickers and comes back.
  const since = t - own.thumpAt;
  const power = since < 0 || since > 1.4 ? 1 : since < 0.18 ? 0 : since > 1.0 ? 1 : hash(Math.floor(since * 22)) > 0.45 ? 1 : 0.15;
  own.face.emissiveIntensity = power;

  // The lit caps: some blink, quicker in flight; red and quicker still while a session waits.
  const tick = Math.floor(t * (alarm ? 7 : flying ? 6 : 1.7));
  if (tick !== own.tick || power !== own.power) {
    own.tick = tick;
    own.power = power;
    own.diffuser.color.setScalar(0.12 + 0.88 * power);
    own.scatter.opacity = power;
    own.blinkers.forEach((entry, k) => entry.material.color.copy(power > 0.5 && hash(k * 29 + tick) > 0.4 ? (alarm ? ALARM : entry.on) : entry.off));
    own.steady.forEach((entry) => entry.material.color.copy(entry.on).multiplyScalar(Math.max(0.12, power)));
  }
  if (phase !== own.phase) {
    own.phase = phase;
    own.homeLamp.material.color.set(phase === 'orbit' ? '#5BF08A' : phase === 'docked' ? '#2A3A2E' : '#FFB52E');
  }
  // The master alarm, flashing while a session waits on the owner.
  const flash = alarm && (t * 2.4) % 1 < 0.55;
  own.alarmLamp.material.color.set(flash ? '#FF2A1A' : alarm ? '#5A120C' : '#3A0E0A');
  // The overhead switches' lamps: as many lit as the row has stepped through, amber, once thrown.
  own.steps.forEach((lamp, k) => lamp.material.color.set(own.flipped && k < own.stepped ? '#FFB23A' : '#3A1410'));

  // Light: the jump lights the cockpit from outside, the flashes most (the shared hyperdrive's
  // light); the panel's glow pulses red while a session waits; everything dies with a thump.
  const sky = now.sky;
  SKY.set(sky.color);
  const { canopy, panel, roof, aft } = own.lights;
  canopy.lamp.intensity = canopy.power + 2.2 * sky.amount;
  canopy.lamp.color.copy(canopy.colour).lerp(SKY, sky.amount);
  const pulse = alarm ? 0.5 + 0.5 * Math.sin(t * 2.4 * TAU) : 0;
  panel.lamp.intensity = panel.power * (flying ? 1.3 : 1) * (1 + 0.8 * pulse) * (1 - 0.26 * sky.amount) * power;
  panel.lamp.color.copy(panel.colour).lerp(SKY, 0.72 * sky.amount).lerp(ALARM, alarm ? 0.4 + 0.6 * pulse : 0);
  roof.lamp.intensity = roof.power * (1 - 0.25 * sky.amount) * power;
  roof.lamp.color.copy(roof.colour).lerp(SKY, 0.46 * sky.amount);
  aft.lamp.intensity = aft.power * (1 - 0.22 * sky.amount) * power;
  aft.lamp.color.copy(aft.colour).lerp(SKY, 0.36 * sky.amount);
  for (const name of ['sill-port', 'sill-starboard', 'wall-port', 'wall-starboard']) {
    const lamp = own.lights[name];
    lamp.lamp.intensity = lamp.power * (1 - 0.3 * sky.amount) * power;
  }
  fillWith(Math.max(0.3, power), SKY, sky.amount);
  if (own.ceiling) own.ceiling.visible = phase !== 'jump' && phase !== 'drop';

  // The displays, painted again only when what they show changes: the sessions when the list
  // does; the pilot's a couple of times a second while the ship moves, quicker while figures run;
  // the co-pilot's when the deflectors change.
  const sessions = drive.sessions ?? [];
  const plotting = t - own.plotAt < PLOT;
  const view = { phase, now, sessions, empty: !!drive.empty, t, stick: own.stick, plot: plotting ? (t - own.plotAt) / PLOT : null, plotting: own.plotting, outside: drive.outside, flight: drive.flight ?? 0, mode: own.shieldMode, dark: power < 0.5 };
  repaint(own.middle, JSON.stringify([view.empty, power > 0.5, sessions.map((entry) => [entry.key, entry.name, entry.status])]), drawSessions, view);
  const moving = ['orbit', 'lift', 'drop', 'jump', 'land'].includes(phase);
  const stick = own.stick.map((v) => Math.round(v * 8)).join();
  repaint(own.nav, [now.key, power > 0.5, plotting ? Math.floor(t * 8) : '', moving && phase !== 'jump' ? Math.floor(t * 2) : '', stick].join('|'), drawNav, view);
  repaint(own.shields, [phase === 'docked' ? 'docked' : 'away', own.shieldMode, power > 0.5].join('|'), drawShields, view);
}
