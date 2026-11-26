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
// round pane at the tip, eight bars in each course, the inner course's bars between the outer's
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
// cockpit draws in a few dozen calls.
import { bin, cushion, mesh, painted, soilAtFloor, surfaces, weathering } from './kit.js';
import { THREE, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { timing } from '../stock.js';
import { RING, COCKPIT, CANOPY_CHIN, coneTaper, TUBE_PATH, SEATS, SEATED_EYE, HELM, AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS } from './plan.js';
import { SECONDS as JUMP, shine } from './lightspeed.js';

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
const UP = COCKPIT.up;
const POD = COCKPIT.pod;
const BACK = COCKPIT.back;
const CONE = COCKPIT.cone;
const TIP = COCKPIT.tip;
const NOSE = COCKPIT.nose;
const DASH = COCKPIT.dash;
const BAND = CONE + (TIP - CONE) * 0.62;
const coneAt = (z) => THREE.MathUtils.lerp(POD, NOSE, coneTaper(Math.max(0, (z - CONE) / (TIP - CONE))));
const RIM = coneAt(BAND);

// The cockpit's flat-faced section aft (34): the floor's half width, the side walls leaning out a
// little up to the sill, the shoulders sloping in to the ceiling band's edge, the ceiling. Forward
// of HOOD, where the overhead arch stands, the section opens out into the round of the canopy's
// outer ring at CONE.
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
const ROUND = FLAT.map(([u, y]) => {
  if (y <= 0) return [Math.sign(u) * Math.sqrt(POD * POD - UP * UP), 0];
  const a = Math.atan2(y - UP, u);
  return [POD * Math.cos(a), UP + POD * Math.sin(a)];
});
const opening = (z) => {
  const k = z <= HOOD ? 0 : Math.min(1, (z - HOOD) / (CONE - HOOD));
  return k * k * (3 - 2 * k);
};
const sectionAt = (z) => {
  const k = opening(z);
  return FLAT.map(([u, y], i) => [u + (ROUND[i][0] - u) * k, y + (ROUND[i][1] - y) * k]);
};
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
const AIM = { turn: 0.21, dip: 0.14 };              // radians in toward the middle, and down
export const PILOT = {
  eye: HELM.eye,
  look: [HELM.eye[0] - 19.92 * Math.tan(AIM.turn), HELM.eye[1] - 19.92 * Math.tan(AIM.dip), HELM.eye[2] + 19.92],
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
const LEVER = { y: 0.6, z: 13.9, long: 0.26 };      // the pivot over the pedestal, and the sticks' length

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

// A thick piece cut to an outline of [x, y] points, d thick along z about its middle, its edges
// rounded off by a small bevel.
function cut(outline, d) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const bevel = Math.min(0.02, d / 3);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 3 });
  geometry.translate(0, 0, -(d - 2 * bevel) / 2);
  return geometry;
}

// Outlines: a rectangle w by h with rounded corners r (top ones `top`), about its middle; and one
// with its top corners cut off by c.
function rounded(w, h, r, top = r) {
  const out = [];
  const arc = (cx, cy, rad, a0) => {
    for (let k = 0; k <= 3; k += 1) {
      const a = a0 + (k * Math.PI) / 6;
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
  const geometry = new THREE.BoxGeometry(w, h, from.distanceTo(to));
  const turn = new THREE.Matrix4().lookAt(from, to, new THREE.Vector3(...up));
  turn.setPosition(from.clone().lerp(to, 0.5));
  return geometry.applyMatrix4(turn);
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
// The keys' colours: mostly white, then red and amber, now and then blue (34, 37, 39).
const CAPS = ['#F2F4F6', '#E8553F', '#F2F4F6', '#F2F4F6', '#6A92FF', '#F2F4F6', '#6A92FF', '#F2F4F6'];
const LIT = { buttons: 0.84, lamps: 0.81, plate: 0.78 };  // how many keys of each kind are lit: those whose scatter is over this
const ALARM = new THREE.Color('#FF2A1A');           // the master alarm's red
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
  return { map: painted[0], glow: painted[1] };
}

// One panel of the atlas, c its number; kind is c % 8. Black and dark grey faces with thin grey
// line work over them, as the set's panels are drawn (34), and small square keys.
function panel(pen, c, lit) {
  const kind = c % CELLS;
  const r = (k) => hash(c * 17 + k);
  const C = CELL;
  const tone = r(1);
  const face = tone < 0.5 ? '#16171A' : tone < 0.85 ? '#222428' : '#303237';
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
  const key = (kx, ky, s, colour, on) => {
    if (lit) {
      if (!on) return;
      pen.fillStyle = colour;
      pen.fillRect(kx - s / 2 + 1, ky - s / 2 + 1, s - 2, s - 2);
      return;
    }
    pen.fillStyle = '#0B0B0C';
    pen.fillRect(kx - s / 2 - 2, ky - s / 2 - 2, s + 4, s + 4);
    pen.fillStyle = on ? colour : '#34363B';
    pen.globalAlpha = on ? 0.55 : 1;
    pen.fillRect(kx - s / 2, ky - s / 2, s, s);
    pen.globalAlpha = 1;
    pen.strokeStyle = '#5E6168';
    pen.lineWidth = 1;
    pen.strokeRect(kx - s / 2 + 0.5, ky - s / 2 + 0.5, s - 1, s - 1);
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
}

// The deck: dark plates of grating, a metre to a repeat.
function deckTexture() {
  const texture = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#2A2C2F';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#141517';
    for (let y = 10; y < h; y += 16) for (let x = 10; x < w; x += 32) pen.fillRect(x + ((y / 16) % 2) * 16, y, 22, 5);
    pen.strokeStyle = '#4A4C50';
    pen.lineWidth = 3;
    pen.strokeRect(1.5, 1.5, w - 3, h - 3);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// The round gauge on the back wall: a dark face, light marks and an amber needle.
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

const PHASE = { docked: 'DOCKED', lift: 'LIFTING OFF', jump: 'HYPERSPACE', drop: 'REALSPACE', land: 'LANDING', orbit: 'IN ORBIT' };
const HUE = { blocked: '#FF5A36', done: '#6DFFA8', unknown: '#FFB627', working: '#7CCBFF', idle: '#A8B4BE' };
const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNKNOWN', working: 'WORKING', idle: 'STANDING BY' };
const PHOSPHOR = '#86FFB8';
const SKY = new THREE.Color(shine(0, 'falcon').color);  // the light of the Falcon's hyperspace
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
  text(pen, PHASE[view.phase] ?? 'DOCKED', w - 18 * u, 38 * u, { font: `600 ${Math.round(26 * u)}px ${FACE}`, color: '#CFFFE0', align: 'right', track: `${Math.round(2 * u)}px` });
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

// The pilot's display: where the ship is. Docked, the grid of the bay running away to the middle,
// its cross-hair following the yoke; lifting off, the course out of the bay and the ship's dot
// along it; in the jump, the grid's lines streaking out; dropping out or in orbit, the planet, its
// ring and the ship going round; and the navicomputer's figures and course while it runs them.
function drawNav(pen, w, h, view) {
  pen.fillStyle = '#020806';
  pen.fillRect(0, 0, w, h);
  if (view.dark) return;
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
  let word = PHASE[phase] ?? 'DOCKED';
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
    word = view.plotting === 'HOME' ? 'COURSE: HOME' : 'COMPUTING';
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
  } else if (phase === 'jump') {
    // The grid's lines torn out into streaks from the middle.
    for (let i = 0; i < 40; i += 1) {
      const a = hash(i * 3.1) * TAU;
      const from = (0.08 + hash(i + step * 0.37) * 0.3) * w * 0.5;
      const long = (0.2 + hash(i * 5.7 + step) * 0.5) * w * 0.5;
      line([[cx + Math.cos(a) * from, cy + Math.sin(a) * from * 0.8], [cx + Math.cos(a) * (from + long), cy + Math.sin(a) * (from + long) * 0.8]], i % 4 ? 'rgba(200,230,255,0.8)' : PHOSPHOR, 2);
    }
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
  text(pen, word, cx, h - 14, { font: fitFont(pen, word, w * 0.9, 30, FACE, 700, 2), color: PHOSPHOR, align: 'center', track: '2px' });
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
  const face = new THREE.MeshStandardMaterial({ map: panels.map, emissiveMap: panels.glow, emissive: '#FFFFFF', emissiveIntensity: 1, color: '#FFFFFF', roughness: 0.62, metalness: 0.2, flatShading: true });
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
  canopyFrame.color.set('#585450');
  const shell = new THREE.MeshStandardMaterial({ color: '#444346', roughness: 0.56, metalness: 0.29 });
  const hide = new THREE.MeshStandardMaterial({ color: '#57544F', roughness: 0.85 });
  const rivet = new THREE.MeshStandardMaterial({ color: '#7C7F84', roughness: 0.4, metalness: 0.6 });
  const canopyFastener = rivet.clone();
  canopyFastener.color.set('#696762');
  const seal = new THREE.MeshStandardMaterial({ color: '#272B30', roughness: 0.85 });
  const padding = new THREE.MeshStandardMaterial({ color: '#8C8475', roughness: 0.96 });
  const pleat = new THREE.MeshStandardMaterial({ color: '#69655C', roughness: 0.95 });
  const stitch = new THREE.MeshStandardMaterial({ color: '#887A69', roughness: 1 });
  const gauge = gaugeTexture();
  const dial = new THREE.MeshStandardMaterial({ map: gauge, emissiveMap: gauge, emissive: '#6A665E', roughness: 0.3, metalness: 0.1 });
  const shared = surfaces();
  const rib = shared.frame;
  const { diffuser, scatter } = stripMaterials();
  const warm = basic('#FFE2B8', { fog: false });
  const shade = basic('#141517', { fog: false });
  const lens = basic('#FFEBCF', { fog: false });
  // The lit caps: a steady and a blinking material in each colour; idle blinks them.
  const caps = CAPS.map((colour) => [basic(colour, { fog: false }), basic(colour, { fog: false })]);
  const blinkers = caps.map(([, blinking], k) => ({ material: blinking, on: new THREE.Color(CAPS[k]), off: new THREE.Color(CAPS[k]).multiplyScalar(0.18) }));
  const steady = caps.map(([lit], k) => ({ material: lit, on: new THREE.Color(CAPS[k]) }));

  ///////////////
  // The passage
  ///////////////
  const tube = pile();
  const points = LINE.points;
  const sideOf = (dir) => [-dir[1], dir[0]];        // square to the line, seen from above
  const AROUND = 20;
  // A dark tube seen in the gaps between padded hoops. The pad faces follow the plan's bend.
  tube.add(grid(points.length - 1, AROUND, (i, j) => {
    const { at, dir } = points[i];
    const side = sideOf(dir);
    const a = PIPE_LOW + ((Math.PI - 2 * PIPE_LOW) * j) / AROUND;
    const [across, up] = section(a);
    return [[at[0] + side[0] * across, up, at[1] + side[1] * across], [-side[0] * Math.cos(a), -Math.sin(a), -side[1] * Math.cos(a)], [a * PIPE, points[i].s]];
  }), shared.iron);
  // The floor: a strip of grating.
  tube.add(grid(points.length - 1, 1, (i, j) => {
    const { at, dir } = points[i];
    const side = sideOf(dir);
    const across = (j ? -1 : 1) * PIPE_FLOOR;
    return [[at[0] + side[0] * across, 0.005, at[1] + side[1] * across], [0, 1, 0], [j * 1.5, points[i].s]];
  }), shared.grating);
  const cushions = bin();
  const ringStep = (LINE.total - 0.36) / 8;
  const arcStart = PIPE_LOW + 0.075;
  const padStep = (Math.PI - 2 * arcStart) / 11;
  for (let bay = 0; bay < 8; bay += 1) {
    const { at, dir } = lineAt(0.25 + (bay + 0.5) * ringStep);
    const [sx, sz] = sideOf(dir);
    for (let k = 0; k < 11; k += 1) {
      const a = arcStart + (k + 0.5) * padStep;
      const [x, y] = section(a, PIPE - 0.023);
      const rise = [-sx * Math.sin(a), Math.cos(a), -sz * Math.sin(a)];
      const inward = [-sx * Math.cos(a), -Math.sin(a), -sz * Math.cos(a)];
      cushion(cushions, [at[0] + sx * x, y, at[1] + sz * x], [[dir[0], 0, dir[1]], rise, inward], [ringStep * 0.45, PIPE * padStep * 0.46, 0.074]);
    }
  }
  mesh(tubeZone, cushions, shared.cushion);
  // Paired conduits at the shoulders, with short bright collars where they cross a pad joint.
  for (const [a, r] of [[0.82, 0.025], [Math.PI - 0.82, 0.034]]) {
    const path = new THREE.CatmullRomCurve3(points.filter((point, i) => i % 3 === 0 || i === points.length - 1).map(({ at, dir }) => {
      const side = sideOf(dir);
      const [across, up] = section(a, PIPE - r - 0.09);
      return new THREE.Vector3(at[0] + side[0] * across, up, at[1] + side[1] * across);
    }));
    tube.add(new THREE.TubeGeometry(path, 32, r, 6, false), shared.conduit);
    for (let i = 1; i < 8; i += 1) {
      const t = (0.25 + i * ringStep) / LINE.total;
      tube.add(bar(path.getPointAt(t - 0.004).toArray(), path.getPointAt(t + 0.004).toArray(), r * 2.5, r * 2.5, [0, 1, 0]), rib);
    }
  }
  // Round lamps in the walls, in pairs, one side then the other along the tube (34): a ring
  // round a warm lens.
  for (const [s, a] of [[1.5, 0.41], [3.6, Math.PI - 0.41], [5.65, 0.41], [7.15, Math.PI - 0.41]]) {
    for (const along of [-0.16, 0.16]) {
      const { at, dir } = lineAt(s + along);
      const side = sideOf(dir);
      const [across, up] = section(a, PIPE - 0.121);
      const n = new THREE.Vector3(-side[0] * Math.cos(a), -Math.sin(a), -side[1] * Math.cos(a));
      const rise = new THREE.Vector3(-side[0] * Math.sin(a), Math.cos(a), -side[1] * Math.sin(a));
      const way = new THREE.Vector3(dir[0], 0, dir[1]);
      const place = new THREE.Matrix4().makeBasis(rise, way, n).setPosition(at[0] + side[0] * across, up, at[1] + side[1] * across);
      tube.add(new THREE.TorusGeometry(0.1, 0.018, 3, 10), rib, place);
      const disc = new THREE.CircleGeometry(0.08, 12);
      disc.translate(0, 0, 0.012);
      tube.add(disc, lens, place);
      const shield = new THREE.CircleGeometry(0.057, 12);
      shield.translate(0, 0, 0.014);
      tube.add(shield, shared.iron, place);
    }
  }
  // The frame round the mouth of the passage, filling the opening in the corridor's wall round the
  // tube; and the collar of the tube's mouth.
  const mouth = [];
  for (let j = 0; j <= 16; j += 1) mouth.push(section(Math.PI - PIPE_LOW - ((Math.PI - 2 * PIPE_LOW) * j) / 16));
  const inward = Math.atan2(-OUT[0], -OUT[1]);
  tube.put(plate([[1.2, 0], [1.2, RING.roof], [-1.2, RING.roof], [-1.2, 0], ...mouth]), grey, [MOUTH[0] - 0.03 * OUT[0], 0, MOUTH[1] - 0.03 * OUT[1]], [0, inward, 0]);
  tube.add(grid(1, 16, (i, j) => {
    const a = PIPE_LOW + ((Math.PI - 2 * PIPE_LOW) * j) / 16;
    const [across, up] = section(a, PIPE - 0.02);
    const side = sideOf(points[0].dir);
    const d = i ? 0.25 : -0.02;
    return [[MOUTH[0] + side[0] * across + OUT[0] * d, up, MOUTH[1] + side[1] * across + OUT[1] * d], [-side[0] * Math.cos(a), -Math.sin(a), -side[1] * Math.cos(a)], [i, j / 16]];
  }), rib);
  // The tube's end at the cockpit: the back of the bulkhead, padded as the tube is, the doorway cut
  // in it with the same riveted surround as on the cockpit's side.
  const end = [];
  for (let j = 0; j <= 24; j += 1) end.push(section(PIPE_LOW + ((Math.PI - 2 * PIPE_LOW) * j) / 24));
  tube.put(plate(notched(end), 1), rib, [CX, 0, BACK - THICK], [0, Math.PI, 0]);
  tube.put(plate(notched(SURROUND_LINE)), rib, [CX, 0, BACK - THICK - 0.035], [0, Math.PI, 0]);
  for (const [x, y] of [[-DOOR.half - SURROUND / 2, 0.4], [DOOR.half + SURROUND / 2, 0.4], [-DOOR.half - SURROUND / 2, 1.4], [DOOR.half + SURROUND / 2, 1.4], [0, DOOR.high + SURROUND / 2]]) {
    tube.put(new THREE.BoxGeometry(0.03, 0.03, 0.02), shared.grip, [CX + x, y, BACK - THICK - 0.045]);
  }
  tube.into(tubeZone);
  for (const s of [LINE.total * 0.3, LINE.total * 0.75]) {
    const { at } = lineAt(s);
    const lamp = new THREE.PointLight('#F0DDD0', 3.4, 6.4, 1.65);
    lamp.position.set(at[0] + 0.23, 1.83, at[1]);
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
    set(new THREE.BoxGeometry(long + 0.04, 0.156, 0.03), frame, 0);
    set(new THREE.PlaneGeometry(long, 0.114), diffuser, 0.016);
    set(new THREE.PlaneGeometry(long + 0.08, 0.48), scatter, 0.019);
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
    const s = 0.012;
    const u1 = e1.clone().normalize().multiplyScalar(s);
    const u2 = e2.clone().normalize().multiplyScalar(s);
    for (let q = 0; q < 2; q += 1) {
      const c = at.clone().addScaledVector(e1, (hash(k + q * 0.31) - 0.5) * 1.6).addScaledVector(e2, (hash(k + q * 0.17 + 0.07) - 0.5) * 1.6).addScaledVector(n, 0.004);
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
    const plane = new THREE.PlaneGeometry(tw, th);
    const uv = plane.attributes.uv;
    for (let q = 0; q < uv.count; q += 1) uv.setXY(q, ...cellUV(pick, uv.getX(q), uv.getY(q)));
    pod.add(plane, face, place);
    if (blink) {
      const at = new THREE.Vector3().setFromMatrixPosition(place);
      const [r, v, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      place.extractBasis(r, v, n);
      dots(k, pick.kind, at, r.multiplyScalar(tw / 2), v.multiplyScalar(th / 2), n);
    }
    if (!relief) return;
    if (pick.kind === KINDS.toggles) {
      TOGGLE_AT.forEach(([tu, tv], q) => {
        const lever = new THREE.CylinderGeometry(0.0035, 0.005, 0.034, 4, 1, true);
        lever.translate(0, 0.017, 0);
        lever.rotateX(Math.PI / 2 + (hash(k + q) > 0.5 ? 0.45 : -0.45));
        lever.translate((tu - 0.5) * tw, (tv - 0.5) * th, 0);
        pod.add(lever, grey, place);
      });
    } else if (pick.kind === KINDS.buttons) {
      CAP_AT.forEach(([tu, tv], q) => {
        const colour = Math.floor(hash(pick.cell * 17 + q + 3) * CAPS.length);
        if (hash(pick.cell * 17 + q + 40) <= LIT.buttons) return;
        const cap = new THREE.BoxGeometry(tw * 0.13, th * 0.13, 0.008);
        cap.translate((tu - 0.5) * tw, (tv - 0.5) * th, 0.005);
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

  // The lining: every face of the section from the back bulkhead to the canopy's outer ring, a
  // panel of the atlas to each piece, flat-faced aft and opening out round under the hood. Low on
  // the walls are grilles and sliders; the walls lamps and keys; the shoulders switches; the
  // ceiling band mostly plain.
  const rows = [];
  for (let k = 0; k < 5; k += 1) rows.push(BACK + ((SIDE_GLASS - BACK) * k) / 5);
  for (let k = 0; k <= 5; k += 1) rows.push(SIDE_GLASS + ((CONE - SIDE_GLASS) * k) / 5);
  const LAST = FLAT.length - 1;
  const uvCorners = [[0, 0], [0, 1], [1, 1], [1, 0]];
  const paneAt = (crossing, z) => P(...sectionAt(z)[crossing], z);
  const kindsAt = (j) => {
    const m = Math.min(j, LAST - 1 - j);
    if (m === 0) return [KINDS.grille, KINDS.sliders, KINDS.grille, KINDS.plate];
    if (m < SPLIT[0]) return [KINDS.lamps, KINDS.buttons, KINDS.plate, KINDS.plate, KINDS.lamps, KINDS.toggles];
    if (m < SPLIT[0] + SPLIT[1]) return [KINDS.toggles, KINDS.lamps, KINDS.buttons, KINDS.knobs, KINDS.plate];
    return [KINDS.plate, KINDS.lamps, KINDS.grille, KINDS.plate];
  };
  for (let i = 0; i + 1 < rows.length; i += 1) {
    const [z0, z1] = [rows[i], rows[i + 1]];
    const [s0, s1] = [sectionAt(z0), sectionAt(z1)];
    for (let j = 0; j < LAST; j += 1) {
      const k = 900 + i * 37 + j * 11;
      const pick = cellOf(k, kindsAt(j));
      const corners = [P(s0[j][0], s0[j][1], z0), P(s0[j + 1][0], s0[j + 1][1], z0), P(s1[j + 1][0], s1[j + 1][1], z1), P(s1[j][0], s1[j][1], z1)];
      const zm = (z0 + z1) / 2;
      const crossing = Math.min(j, LAST - j - 1);
      if (z0 >= SIDE_GLASS && crossing >= 3 && crossing < 5) {
        glassAll.push(patch(corners, uvCorners, P(0, UP, zm)));
        continue;
      }
      const geometry = patch(corners, uvCorners.map(([u, v]) => cellUV(pick, u, v)), P(0, UP, zm));
      pod.add(geometry, face);
      const c = corners.reduce((sum, p) => sum.add(new THREE.Vector3(...p)), new THREE.Vector3()).multiplyScalar(0.25);
      const e1 = new THREE.Vector3(...corners[3]).sub(new THREE.Vector3(...corners[0])).multiplyScalar(0.5);
      const e2 = new THREE.Vector3(...corners[1]).sub(new THREE.Vector3(...corners[0])).multiplyScalar(0.5);
      const n = new THREE.Vector3().fromArray(geometry.attributes.normal.array, 0);
      dots(k, pick.kind, c, e1, e2, n);
    }
  }
  // The two rows of side lights wrap onto the conical canopy. The sill and mullions follow the
  // changing section and the window can be seen from the seats on both sides.
  const windowRows = rows.filter((z) => z >= SIDE_GLASS);
  for (const side of [1, -1]) {
    const cuts = [3, 4, 5].map((i) => side > 0 ? i : LAST - i);
    const rail = (a, b, w, h) => pod.add(bar(a, b, w, h, [side, 0, 0]), frame);
    for (let k = 1; k < windowRows.length; k += 1) {
      for (const i of cuts) rail(paneAt(i, windowRows[k - 1]), paneAt(i, windowRows[k]), i === cuts[1] ? 0.062 : 0.085, 0.085);
    }
    for (const z of windowRows.slice(0, -1)) {
      for (let i = 1; i < cuts.length; i += 1) rail(paneAt(cuts[i - 1], z), paneAt(cuts[i], z), 0.055, 0.084);
    }
  }
  // The floor, on under the front console.
  const floorRows = [...rows, CONE + 0.45, CONE + 0.9];
  pod.add(grid(floorRows.length - 1, 1, (i, j) => {
    const z = floorRows[i];
    const half = sectionAt(Math.min(z, CONE))[0][0];
    return [P((j ? -1 : 1) * half, 0, z), [0, 1, 0], [(j ? -1 : 1) * half, z]];
  }), floor);

  // The back bulkhead (34, 37): flat, the doorway in its middle with a riveted surround, the rear
  // console banks either side under a cyan strip lamp, the round gauge high to starboard, and
  // panels over the rest.
  pod.put(plate(notched(FLAT)), plating, P(0, 0, BACK));
  pod.put(plate(notched(SURROUND_LINE)), rib, P(0, 0, BACK + 0.035));
  for (let i = 1; i < DOOR_LINE.length; i += 1) {
    const [p, q] = [DOOR_LINE[i], DOOR_LINE[(i + 1) % DOOR_LINE.length]];
    const toward = [-(q[1] - p[1]), q[0] - p[0]];
    const mid = [(p[0] + q[0]) / 2 + toward[0], (p[1] + q[1]) / 2 + toward[1]];
    const corners = [P(p[0], p[1], BACK - THICK), P(q[0], q[1], BACK - THICK), P(q[0], q[1], BACK + 0.035), P(p[0], p[1], BACK + 0.035)];
    pod.add(patch(corners, [[0, 0], [1, 0], [1, 1], [0, 1]], P(mid[0], mid[1], BACK)), rib);
  }
  for (const [x, y] of [...[0.2, 0.7, 1.2, 1.7].flatMap((y) => [[-DOOR.half - SURROUND / 2, y], [DOOR.half + SURROUND / 2, y]]), [-0.27, DOOR.high + SURROUND / 2], [0, DOOR.high + SURROUND / 2], [0.27, DOOR.high + SURROUND / 2]]) {
    pod.put(new THREE.BoxGeometry(0.03, 0.03, 0.02), rivet, P(x, y, BACK + 0.045));
  }
  for (const side of [1, -1]) {
    const mid = side * (REAR.inner + REAR.outer) / 2;
    const wide = REAR.outer - REAR.inner;
    pod.put(new THREE.BoxGeometry(wide, REAR.top, REAR.out), black, P(mid, REAR.top / 2, BACK + REAR.out / 2));
    bank(P(mid, 0.98, BACK + REAR.out + 0.002), [1, 0, 0], [0, 1, 0], wide - 0.04, 1.2, 30 + side, [KINDS.buttons, KINDS.lamps, KINDS.toggles, KINDS.plate, KINDS.lamps, KINDS.plate], true, 0.2, { blink: true });
    bank(P(mid, 0.2, BACK + REAR.out + 0.002), [1, 0, 0], [0, 1, 0], wide - 0.04, 0.3, 32 + side, [KINDS.grille, KINDS.sliders]);
    strip(P(mid, REAR.top + 0.06, BACK + REAR.out + 0.01), [1, 0, 0], [0, 1, 0], wide + 0.005);
    // Stamped brackets, finned boxes and larger ivory and blue keys interrupt the flat lamp field.
    const z = BACK + REAR.out + 0.023;
    const u = mid + side * 0.19;
    const y = side > 0 ? 0.71 : 1.21;
    pod.put(new THREE.BoxGeometry(0.21, 0.27, 0.036), black, P(u, y, z));
    if (side < 0) {
      pod.put(cut(chamfered(0.144, 0.24, 0.036), 0.038), metal, P(u, y, z + 0.022));
      pod.put(new THREE.CylinderGeometry(0.055, 0.06, 0.028, 12), grey, P(u, y + 0.064, z + 0.055), [Math.PI / 2, 0, 0]);
      pod.put(new THREE.BoxGeometry(0.025, 0.19, 0.021), grey, P(u, y - 0.088, z + 0.045));
    } else {
      for (let i = 0; i < 7; i += 1) pod.put(new THREE.BoxGeometry(0.145, 0.009, 0.016), grey, P(u, y - 0.09 + i * 0.03, z + 0.025));
    }
    for (const [i, colour] of [0, 4, 0, 7].entries()) {
      const x = mid - side * (0.28 - i * 0.073);
      pod.put(new THREE.BoxGeometry(0.061, 0.064, 0.025), metal, P(x, 1.14, z));
      pod.put(new THREE.BoxGeometry(0.037, 0.04, 0.012), caps[colour][0], P(x, 1.14, z + 0.016));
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
  const bezel = new THREE.TorusGeometry(GAUGE.r, 0.03, 6, 24);
  pod.put(bezel, metal, P(GAUGE.u, GAUGE.y, BACK + 0.03));
  pod.put(new THREE.CircleGeometry(GAUGE.r - 0.01, 24), dial, P(GAUGE.u, GAUGE.y, BACK + 0.02));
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
    pod.put(new THREE.BoxGeometry(wide, SIDE.desk, long), black, P(side * (SIDE.inner + wide / 2), SIDE.desk / 2, zm));
    bank(P(side * (SIDE.inner - 0.004), SIDE.desk / 2, zm), along, [0, 1, 0], long - 0.07, SIDE.desk - 0.09, 44 + side, [KINDS.grille, KINDS.sliders, KINDS.lamps], false, 0.32);
    const top = [side * wide, SIDE.rise - SIDE.desk, 0];
    const topLong = Math.hypot(top[0], top[1]);
    bank(P(side * (SIDE.inner + wide / 2), (SIDE.desk + SIDE.rise) / 2 + 0.004, zm), along, top, long - 0.04, topLong, 40 + side, side > 0 ? [KINDS.grille, KINDS.plate, KINDS.sliders, KINDS.knobs] : [KINDS.toggles, KINDS.buttons, KINDS.lamps, KINDS.knobs, KINDS.dials], side < 0, 0.21, { blink: side < 0 });
    for (const z of [SIDE.z0, SIDE.z1]) pod.put(plate([[0, SIDE.desk], [side * wide, SIDE.rise], [side * wide, SIDE.desk]]), blackBoth, P(side * SIDE.inner, 0, z));
    const stack = SIDE.outer - SIDE.stack;
    pod.put(new THREE.BoxGeometry(stack, SIDE.top - SIDE.rise + 0.02, long), black, P(side * (SIDE.stack + stack / 2), (SIDE.top + SIDE.rise) / 2, zm));
    bank(P(side * (SIDE.stack - 0.004), (SIDE.top + SIDE.rise) / 2, zm), along, [0, 1, 0], long - 0.04, SIDE.top - SIDE.rise - 0.04, 42 + side, [KINDS.lamps, KINDS.buttons, KINDS.toggles, KINDS.plate, KINDS.plate, KINDS.lamps, KINDS.dials], true, 0.21, { blink: true });
    pod.put(new THREE.BoxGeometry(stack + 0.04, 0.04, long + 0.04), frame, P(side * (SIDE.stack + stack / 2), SIDE.top + 0.02, zm));
  }

  // The overhead arch at the hood's start, and the spine hung from it out toward the canopy: a
  // bank of switches under it and along both sides (35).
  const arch = [FLAT[SPLIT[0]], FLAT[SPLIT[0] + SPLIT[1]], FLAT[SPLIT[0] + SPLIT[1] + SPLIT[2]], FLAT[LAST - SPLIT[4]]];
  for (let i = 0; i + 1 < arch.length; i += 1) {
    const [p, q] = [arch[i], arch[i + 1]];
    const d = [q[0] - p[0], q[1] - p[1]];
    const l = Math.hypot(...d);
    const n = [-d[1] / l, d[0] / l];                // in toward the axis
    pod.add(bar(P(p[0] - n[0] * 0.025, p[1] - n[1] * 0.025, HOOD), P(q[0] - n[0] * 0.025, q[1] - n[1] * 0.025, HOOD), 0.075, 0.078, [n[0], n[1], 0]), frame);
  }
  const spineLong = SPINE.z1 - HOOD;
  const spineMid = (HOOD + SPINE.z1) / 2;
  pod.put(new THREE.BoxGeometry(2 * SPINE.half, SPINE.high - SPINE.low, spineLong), black, P(0, (SPINE.low + SPINE.high) / 2, spineMid));
  bank(P(0, SPINE.low - 0.004, spineMid), [1, 0, 0], [0, 0, 1], 2 * SPINE.half - 0.02, spineLong - 0.04, 50, [KINDS.toggles, KINDS.buttons, KINDS.lamps, KINDS.knobs, KINDS.toggles], true, 0.2);
  for (const side of [1, -1]) {
    bank(P(side * (SPINE.half + 0.004), (SPINE.low + SPINE.high) / 2, spineMid), [0, 0, -side], [0, 1, 0], spineLong - 0.04, SPINE.high - SPINE.low - 0.04, 52 + side, [KINDS.lamps, KINDS.buttons, KINDS.toggles, KINDS.plate], true, 0.2, { blink: true });
  }
  bank(P(0, (SPINE.low + SPINE.high) / 2, HOOD - 0.007), [-1, 0, 0], [0, 1, 0], 2 * SPINE.half - 0.03, SPINE.high - SPINE.low - 0.04, 58, [KINDS.grille, KINDS.lamps, KINDS.sliders], false, 0.2);
  // The warm lamps in the ceiling over the seats behind, each in a dark housing.
  for (const z of [11.55, 12.45]) {
    const lamp = new THREE.PlaneGeometry(0.9, 0.2);
    lamp.rotateX(Math.PI / 2);
    pod.put(lamp, warm, P(0, S.roof - 0.025, z));
    pod.put(new THREE.BoxGeometry(1.0, 0.03, 0.3), black, P(0, S.roof - 0.012, z));
  }

  // The front console under the canopy: its foot, the sloping instrument panel with the displays
  // set in it, and the deck under the windows, cut to fit inside the canopy's round.
  const SLOPE = [[DASH, 0.56], [14.62, 0.92]];
  const DECK_END = 15.45;
  const slope = [0, SLOPE[1][1] - SLOPE[0][1], SLOPE[1][0] - SLOPE[0][0]];
  const slopeLong = Math.hypot(slope[1], slope[2]);
  const onSlope = (u, k) => P(u, SLOPE[0][1] + slope[1] * k, SLOPE[0][0] + slope[2] * k);
  const deckHalf = (z) => Math.min(1.5, Math.sqrt(Math.max(0, coneAt(z) ** 2 - (UP - SLOPE[0][1]) ** 2)) - 0.06);
  pod.put(new THREE.BoxGeometry(3.0, 0.56, 0.5), black, P(0, 0.28, DASH + 0.25));
  bank(P(0, 0.3, DASH - 0.005), [-1, 0, 0], [0, 1, 0], 2.9, 0.44, 1, [KINDS.grille, KINDS.lamps, KINDS.sliders, KINDS.grille, KINDS.plate]);
  for (const [from, to, seed] of [[1.48, 0.92, 2], [0.44, 0.32, 3], [-0.32, -0.44, 4], [-0.92, -1.48, 5]]) {
    const w = from - to;
    const c = onSlope((from + to) / 2, 0.5);
    bank([c[0], c[1] + 0.004, c[2] - 0.004], [-1, 0, 0], slope, w, slopeLong, seed, [KINDS.toggles, KINDS.buttons, KINDS.lamps, KINDS.knobs, KINDS.dials], true, 0.2);
  }
  pod.add(grid(1, 1, (i, j) => {
    const [x, y, z] = onSlope((j ? -1 : 1) * 1.49, i);
    return [[x, y - 0.004, z + 0.004], [0, slope[2], -slope[1]], [0, 0]];
  }), black);
  for (const side of [1, -1]) pod.put(plate([[0, SLOPE[0][1]], [slope[2], SLOPE[1][1]], [slope[2], SLOPE[0][1]]]), blackBoth, P(side * 1.495, 0, DASH), [0, -Math.PI / 2, 0]);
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
  bank(P(0, SLOPE[1][1] + 0.006, deckMid), [-1, 0, 0], [0, 0, 1], 3.0, DECK_END - SLOPE[1][0], 6, [KINDS.lamps, KINDS.buttons, KINDS.knobs, KINDS.toggles, KINDS.plate], true, 0.2, {
    keep: (x, y) => Math.abs(x) < deckHalf(deckMid + y) - 0.03,
  });
  for (const u of [-0.46, 0.46]) {
    const z = 15.37;
    pod.put(new THREE.BoxGeometry(0.17, 0.16, 0.12), frame, P(u, 0.98, z), [-0.26, 0, 0]);
    pod.put(new THREE.TorusGeometry(0.053, 0.012, 4, 14), grey, P(u, 0.995, z - 0.071), [0.26, Math.PI, 0]);
    pod.put(new THREE.CircleGeometry(0.052, 14), dial, P(u, 0.995, z - 0.073), [0.26, Math.PI, 0]);
  }

  // The pedestal between the front seats. Its top is flat and low, under the sessions display's
  // lower edge as the seated eye sees it: the levers' slot (below) with the switch for home ahead
  // of it, where the pilot sees it, and a bank of keys behind.
  pod.put(new THREE.BoxGeometry(0.4, 0.6, 0.92), black, P(0, 0.3, 13.78));
  bank(P(0, 0.603, 13.6), [-1, 0, 0], [0, 0, 1], 0.38, 0.38, 7, [KINDS.buttons, KINDS.lamps], false, 0.19, { blink: true });
  bank(P(0.205, 0.32, 13.78), [0, 0, -1], [0, 1, 0], 0.88, 0.5, 8, [KINDS.grille, KINDS.sliders, KINDS.lamps]);
  bank(P(-0.205, 0.32, 13.78), [0, 0, 1], [0, 1, 0], 0.88, 0.5, 9, [KINDS.grille, KINDS.sliders, KINDS.lamps]);

  // The canopy (35, 45): the panes of the outer course from the outer ring to the ring between,
  // those of the inner course from there to the round pane at the tip. The lower sector is lined
  // metal, where the hull's chin closes over the console. The two courses of window ribs stagger.
  const coneP = (a, z, inset = 0) => P((coneAt(z) - inset) * Math.cos(a), UP + (coneAt(z) - inset) * Math.sin(a), z);
  const coneN = (a, z0, z1) => {
    const slant = Math.atan2(coneAt(z0) - coneAt(z1), z1 - z0);
    return [-Math.cos(a) * Math.cos(slant), -Math.sin(a) * Math.cos(slant), -Math.sin(slant)];
  };
  const OUTER = (k) => Math.PI / 8 + (k * Math.PI) / 4;
  const INNER = (k) => (k * Math.PI) / 4;
  const [chinFrom, chinTo] = CANOPY_CHIN;
  for (const [z0, z1] of [[CONE, BAND], [BAND, TIP]]) {
    for (const [a0, a1, steps, lined] of [[chinTo - TAU, chinFrom, 20, false], [chinFrom, chinTo, 12, true]]) {
      const skin = grid(1, steps, (i, j) => {
        const a = a0 + (j / steps) * (a1 - a0);
        return [coneP(a, i ? z1 : z0), coneN(a, z0, z1), [j / 4, i]];
      });
      if (lined) pod.add(skin, black);
      else glassAll.push(skin);
    }
  }
  const tip = new THREE.CircleGeometry(NOSE, 20);
  tip.rotateY(Math.PI);
  tip.translate(...P(0, UP, TIP));
  glassAll.push(tip);
  const panes = new THREE.Mesh(merged(glassAll), basic('#C2D8EA', { opacity: 0.12 }));
  panes.name = 'falcon-canopy';
  panes.userData.outside = 'window';
  room.add(panes);
  // The frames: thick rings of square section, each with its face to the room and its inner edge,
  // and the bars of both courses.
  const hoop = (z, r, wide, deep, segments = 40) => {
    const at = (t, rr, zz) => P(rr * Math.cos(t), UP + rr * Math.sin(t), zz);
    const t = (j) => (j * TAU) / segments;
    pod.add(grid(1, segments, (i, j) => [at(t(j), r - deep, z + (i ? wide / 2 : -wide / 2)), [-Math.cos(t(j)), -Math.sin(t(j)), 0], [i, (j * r) / segments]]), seal);
    pod.add(grid(1, segments, (i, j) => [at(t(j), i ? r : r - deep, z - wide / 2), [0, 0, -1], [i, (j * r) / segments]]), canopyFrame);
    pod.add(grid(1, segments, (i, j) => [at(t(j), i ? r : r - deep, z + wide / 2), [0, 0, 1], [i, j / segments]]), canopyFrame);
    pod.add(grid(1, segments, (i, j) => [at(t(j), r - deep + (i ? 0.038 : 0.013), z - wide / 2 - 0.006), [0, 0, -1], [i, j / segments]]), canopyFastener);
  };
  hoop(CONE, POD + 0.035, 0.17, 0.145);
  hoop(BAND, RIM + 0.025, 0.13, 0.13);
  hoop(TIP, NOSE + 0.02, 0.105, 0.09, 28);
  const mullion = (a, z0, z1, width) => {
    const radial = [Math.cos(a), Math.sin(a), 0];
    pod.add(bar(coneP(a, z0, 0.049), coneP(a, z1, 0.049), width, 0.105, radial), canopyFrame);
    for (const side of [-1, 1]) {
      const b = a + side * 0.023;
      pod.add(bar(coneP(b, z0, 0.101), coneP(b, z1, 0.101), 0.013, 0.014, radial), canopyFastener);
    }
    for (const z of [z0 + 0.055, z1 - 0.055]) {
      pod.add(bar(coneP(a, z - 0.026, 0.107), coneP(a, z + 0.026, 0.107), width * 0.73, 0.027, radial), seal);
    }
  };
  for (let k = 0; k < 8; k += 1) {
    mullion(OUTER(k), CONE + 0.06, BAND - 0.04, 0.13);
    mullion(INNER(k), BAND + 0.04, TIP - 0.04, 0.09);
  }

  pod.into(room);

  // Low cloth pilot seats and tall pressed observer shells, each independently selectable.
  const seatParts = pile();
  const seats = SEATS.map((seat) => {
    const group = new THREE.Group();
    group.name = seat.name;
    group.position.set(...P(seat.u, 0, seat.z));
    const ahead = seat.z > 13;
    for (const x of [-0.17, 0.17]) {
      seatParts.put(new THREE.BoxGeometry(0.08, 0.04, 0.48), metal, [x, 0.023, -0.02]);
      seatParts.put(new THREE.BoxGeometry(0.057, 0.29, 0.15), black, [x, 0.18, -0.04]);
    }
    seatParts.put(cut(chamfered(0.53, 0.49, 0.08), 0.055), metal, [0, 0.35, 0.015], [-Math.PI / 2, 0, 0]);
    seatParts.put(cut(rounded(0.51, 0.46, 0.08), 0.096), ahead ? pleat : padding, [0, 0.415, 0.035], [-Math.PI / 2, 0, 0]);
    if (ahead) {
      seatParts.add(seatBack([
        [0.39, 0.21, -0.22, 0.02], [0.44, 0.29, -0.22, 0.071],
        [0.59, 0.298, -0.256, 0.086], [0.84, 0.265, -0.295, 0.074],
        [1.05, 0.215, -0.32, 0.069], [1.23, 0.194, -0.349, 0.066],
        [1.31, 0.168, -0.36, 0.059], [1.36, 0.112, -0.361, 0.041],
        [1.384, 0.041, -0.362, 0.022], [1.388, 0.002, -0.362, 0.002],
      ], 0.79).scale(0.86, 0.96, 0.92), hide);
      seatParts.add(seatBack([
        [0.45, 0.12, -0.161, 0.007], [0.51, 0.238, -0.174, 0.045],
        [0.66, 0.245, -0.189, 0.041], [0.85, 0.219, -0.214, 0.04],
        [1.06, 0.183, -0.279, 0.026], [1.24, 0.153, -0.305, 0.025],
        [1.31, 0.115, -0.318, 0.023], [1.348, 0.003, -0.33, 0.003],
      ], 0.66).scale(0.83, 0.96, 0.92), padding);
      seatParts.put(new THREE.BoxGeometry(0.24, 0.025, 0.024), metal, [0, 1.243, -0.424]);
    } else {
      seatParts.add(seatBack([
        [0.38, 0.205, -0.255, 0.031], [0.46, 0.269, -0.279, 0.055],
        [0.77, 0.269, -0.295, 0.063], [0.89, 0.174, -0.319, 0.058],
        [1.07, 0.155, -0.345, 0.048], [1.16, 0.263, -0.369, 0.059],
        [1.33, 0.256, -0.396, 0.066], [1.49, 0.239, -0.377, 0.073],
        [1.64, 0.21, -0.309, 0.078], [1.72, 0.181, -0.27, 0.064],
        [1.755, 0.15, -0.258, 0.034], [1.764, 0.003, -0.254, 0.003],
      ], 0.48), shell);
      seatParts.put(cut(rounded(0.406, 0.33, 0.06), 0.074), padding, [0, 0.65, -0.211], [-0.06, 0, 0]);
      for (let i = 0; i < 6; i += 1) {
        seatParts.put(new THREE.BoxGeometry(0.267, 0.026, 0.026), hide, [0, 0.86 + 0.05 * i, -0.268 - 0.009 * i], [-0.15, 0, 0]);
      }
      seatParts.put(cut(rounded(0.34, 0.147, 0.058), 0.039), seal, [0, 1.6, -0.248], [0.4, 0, 0]);
      for (const side of [-1, 1]) {
        seatParts.put(new THREE.TorusGeometry(0.043, 0.011, 5, 16), rivet, [side * 0.22, 1.606, -0.302], [0, side * Math.PI / 2, 0]);
        for (const [y, z] of [[0.53, -0.28], [0.73, -0.296], [1.21, -0.375], [1.34, -0.39], [1.45, -0.38]]) {
          seatParts.put(new THREE.CylinderGeometry(0.012, 0.015, 0.014, 6), grey, [side * 0.249, y, z], [0, 0, Math.PI / 2]);
        }
      }
    }
    for (const x of [-0.3, 0.3]) {
      seatParts.put(cut(chamfered(0.062, 0.32, 0.025), 0.047), hide, [x, 0.636, 0.006], [-Math.PI / 2, 0, 0]);
      seatParts.put(new THREE.BoxGeometry(0.037, 0.24, 0.054), metal, [x, 0.505, -0.079], [-0.3, 0, 0]);
      seatParts.put(new THREE.CylinderGeometry(0.06, 0.06, 0.029, 10), grey, [x * 0.91, 0.485, -0.22], [0, 0, Math.PI / 2]);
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
  for (const x of [-0.07, 0, 0.07]) {
    leverParts.put(new THREE.CylinderGeometry(0.012, 0.014, LEVER.long, 8), grey, [x, LEVER.long / 2, 0]);
    leverParts.put(new THREE.CylinderGeometry(0.023, 0.023, 0.05, 10), hide, [x, LEVER.long + 0.01, 0]);
    for (const y of [LEVER.long - 0.024, LEVER.long + 0.04]) {
      leverParts.put(new THREE.CylinderGeometry(0.022, 0.024, 0.01, 10), grey, [x, y, 0]);
    }
  }
  leverParts.put(new THREE.BoxGeometry(0.2, 0.026, 0.026), grey, [0, LEVER.long - 0.01, 0]);
  leverParts.into(pivot);
  room.add(pivot);
  const slotParts = pile();
  slotParts.put(new THREE.BoxGeometry(0.26, 0.012, 0.26), metal, P(0, 0.606, LEVER.z));
  for (const x of [-0.07, 0, 0.07]) slotParts.put(new THREE.BoxGeometry(0.033, 0.004, 0.213), shade, P(x, 0.614, LEVER.z));
  const home = new THREE.Group();
  home.name = 'falcon-home';
  home.position.set(...P(0, 0.62, 14.13));
  slotParts.into(room);
  const guard = pile();
  guard.put(new THREE.BoxGeometry(0.14, 0.035, 0.1), black, [0, 0.017, 0]);
  guard.into(home);
  const homeLamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.05), basic('#2A3A2E', { fog: false }));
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
    put(new THREE.BoxGeometry(0.072, 0.069, 0.34), black, [0, -0.044, -0.17], [-0.24, 0, 0]);
    put(new THREE.BoxGeometry(0.40, 0.045, 0.054), grey, [0, 0.035, -0.35]);
    for (const side of [-1, 1]) {
      put(new THREE.CylinderGeometry(0.024, 0.026, 0.18, 8), black, [side * 0.20, 0.11, -0.35], [0.08, 0, -side * 0.18]);
      put(new THREE.SphereGeometry(0.026, 8, 4), caps[1][0], [side * 0.216, 0.19, -0.343]);
    }
  }));

  // The hinged panel on the pilot's side of the ceiling takes a thump.
  const overhead = part('falcon-overhead', P(0.55, S.roof - 0.031, HOOD - 0.19), (put) => {
    put(new THREE.BoxGeometry(0.03, 0.15, 0.27), frame, [-0.015, -0.075, 0]);
    for (let k = 0; k < 10; k += 1) put(new THREE.PlaneGeometry(0.035, 0.035), caps[[0, 1, 2, 4, 0][k % 5]][k % 2], [-0.032, -0.04 - 0.066 * Math.floor(k / 5), -0.104 + 0.052 * (k % 5)], [0, -Math.PI / 2, 0]);
  });

  // The switch row and telltales sit under the ceiling, aft of the canopy's center pane.
  const toggles = [];
  const steps = [];
  part('falcon-switches', P(-0.075, SPINE.low, HOOD - 0.28), (put) => {
    put(new THREE.BoxGeometry(0.44, 0.015, 0.17), metal, [0, 0, 0]);
  });
  const switchRow = room.getObjectByName('falcon-switches');
  for (let k = 0; k < 8; k += 1) {
    const x = -0.1925 + 0.055 * k;
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.037, 0.012), grey);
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
    put(new THREE.BoxGeometry(0.12, 0.024, 0.09), black, [0, 0, 0]);
    put(new THREE.BoxGeometry(0.012, 0.03, 0.08), grey, [-0.05, 0.02, 0]);
    put(new THREE.BoxGeometry(0.012, 0.03, 0.08), grey, [0.05, 0.02, 0]);
  }, onFace);
  const flip = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.06, 0.016), caps[1][0]);
  flip.geometry.translate(0, 0.03, 0);
  flip.position.set(0, 0.012, 0);
  flip.rotation.x = 0.45;
  deflector.add(flip);
  const keypad = part('falcon-navicomputer', lift(1.18, 0.32, 0.012), (put) => {
    put(new THREE.BoxGeometry(0.2, 0.022, 0.16), black, [0, 0, 0]);
  }, onFace);
  const keys = pile();
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) keys.put(new THREE.BoxGeometry(0.036, 0.012, 0.03), j === 2 && i === 3 ? caps[2][0] : grey, [-0.06 + 0.06 * j, 0.016, -0.054 + 0.036 * i]);
  const keyGroup = new THREE.Group();
  keys.into(keyGroup);
  keypad.add(keyGroup);

  // The master alarm on the sloping panel beside the sessions display: dark until a session waits on
  // the owner, then flashing red. Pressing it shows the list of sessions.
  const alarm = part('falcon-alarm', lift(0.38, 0.78, 0.008), (put) => {
    put(new THREE.BoxGeometry(0.1, 0.016, 0.07), black, [0, 0, 0]);
  }, onFace);
  const alarmLamp = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.014, 0.05), basic('#3A0E0A', { fog: false }));
  alarmLamp.position.y = 0.012;
  alarm.add(alarmLamp);

  // Finds: a headset hung on the pilot's seat, and a long spanner left propped against the
  // co-pilot's side console.
  const headset = part('falcon-headset', P(SEATS[0].u + 0.08, 1.271, SEATS[0].z - 0.452), (put) => {
    const band = new THREE.TorusGeometry(0.085, 0.009, 4, 12, Math.PI);
    put(band, metal, [0, -0.06, 0], [0, Math.PI / 2, 0]);
    for (const side of [-1, 1]) {
      put(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 10), hide, [0, -0.07, side * 0.085], [Math.PI / 2, 0, 0]);
      put(new THREE.CylinderGeometry(0.032, 0.034, 0.014, 10), grey, [0, -0.07, side * 0.102], [Math.PI / 2, 0, 0]);
    }
    put(new THREE.BoxGeometry(0.008, 0.008, 0.12), metal, [0.02, -0.11, 0.13], [0.6, 0, 0]);
  });
  headset.rotation.y = Math.PI / 2;
  const spanner = part('falcon-spanner', P(-1.03, 0.0, 12.62), (put) => {
    put(new THREE.BoxGeometry(0.03, 0.46, 0.018), grey, [0, 0.23, 0]);
    put(new THREE.BoxGeometry(0.1, 0.05, 0.02), grey, [0, 0.48, 0]);
    put(new THREE.BoxGeometry(0.022, 0.06, 0.02), grey, [-0.04, 0.53, 0]);
    put(new THREE.BoxGeometry(0.022, 0.06, 0.02), grey, [0.04, 0.53, 0]);
    put(new THREE.BoxGeometry(0.036, 0.14, 0.024), stitch, [0, 0.08, 0]);
  });
  spanner.rotation.z = 0.2;

  // The displays: the sessions in the middle of the panel, the pilot's targeting display and the
  // co-pilot's shields either side.
  const tilt = Math.atan2(slope[2], slope[1]);
  const at = (u, k) => {
    const [x, y, z] = onSlope(u, k);
    return [x, y + 0.012, z - 0.01];
  };
  const middleScreen = display(room, 'falcon-display', 0.6, 0.38, 860, at(0, 0.6), [-tilt, Math.PI]);
  const nav = display(room, 'falcon-nav', 0.44, 0.34, 600, at(SEATS[0].u + 0.02, 0.5), [-tilt, Math.PI]);
  const shields = display(room, 'falcon-shields', 0.44, 0.34, 600, at(SEATS[1].u - 0.02, 0.5), [-tilt, Math.PI]);

  // Light: a warm overhead over the seats, the cool wash of the strip lamps on the back wall (34),
  // the glow of the panel, and what comes in through the canopy.
  const lights = {};
  for (const [name, colour, power, reach, x, y, z] of [
    ['roof', '#F5DED1', 2.35, 5.5, 0.75, 2.22, 12.2],
    ['panel', '#EBCAB0', 1.35, 2.6, -0.72, 1.01, 14.2],
    ['canopy', '#CFDCF3', 3.45, 5, 0.2, 1.93, 15.07],
    ['aft', '#A7DCFF', 2.15, 4, -0.66, 1.78, 11.31],
  ]) {
    const lamp = new THREE.PointLight(colour, power, reach, 1.4);
    lamp.position.set(...P(x, y, z));
    room.add(lamp);
    lights[name] = { lamp, power, colour: new THREE.Color(colour) };
  }

  return {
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
  };
}

///////////////
// Controls
///////////////

const seatControl = (seat) => ({
  id: seat.id,
  part: seat.name,
  kind: 'seat',
  act: 'sit',
  label: seat.label,
  seat: {
    eye: seat.helm ? PILOT.eye : eyeOf(seat),
    look: seat.helm ? PILOT.look : [CX + seat.u, 0.2, seat.z + 19.92],
    helm: !!seat.helm,
    stand: [CX + Math.sign(seat.u) * (seat.z > 13 ? 0.3 : 0.2), 0, seat.z > 13 ? 12.72 : 12.62],
  },
});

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

  // The jump: when it began, and how far through it the ship is.
  if (phase === 'jump' && own.jumpAt === null) own.jumpAt = t;
  if (phase !== 'jump') own.jumpAt = null;
  const p = own.jumpAt === null ? 0 : Math.min(1, (t - own.jumpAt) / JUMP);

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

  // Light: the jump lights the cockpit from outside in the Falcon's own blue-white (45); the
  // panel's glow pulses red while a session waits; everything dies with a thump.
  const sky = phase === 'jump' ? shine(p, 'falcon') : { amount: 0 };
  const { canopy, panel, roof, aft } = own.lights;
  canopy.lamp.intensity = canopy.power + 2.7 * sky.amount;
  canopy.lamp.color.copy(canopy.colour).lerp(SKY, sky.amount);
  const pulse = alarm ? 0.5 + 0.5 * Math.sin(t * 2.4 * TAU) : 0;
  panel.lamp.intensity = panel.power * (flying ? 1.3 : 1) * (1 + 0.8 * pulse) * (1 - 0.58 * sky.amount) * power;
  panel.lamp.color.copy(panel.colour).lerp(ALARM, alarm ? 0.4 + 0.6 * pulse : 0);
  roof.lamp.intensity = roof.power * (1 - 0.65 * sky.amount) * power;
  aft.lamp.intensity = aft.power * (1 - 0.34 * sky.amount) * power;

  // The displays, painted again only when what they show changes: the sessions when the list
  // does; the pilot's a couple of times a second while the ship moves, quicker while figures run;
  // the co-pilot's when the deflectors change.
  const sessions = drive.sessions ?? [];
  const plotting = t - own.plotAt < PLOT;
  const view = { phase, sessions, empty: !!drive.empty, t, stick: own.stick, plot: plotting ? (t - own.plotAt) / PLOT : null, plotting: own.plotting, outside: drive.outside, flight: drive.flight ?? 0, mode: own.shieldMode, dark: power < 0.5 };
  repaint(own.middle, JSON.stringify([phase, view.empty, power > 0.5, sessions.map((entry) => [entry.key, entry.name, entry.status])]), drawSessions, view);
  const moving = ['orbit', 'lift', 'drop', 'jump', 'land'].includes(phase);
  const stick = own.stick.map((v) => Math.round(v * 8)).join();
  repaint(own.nav, [phase, power > 0.5, plotting ? Math.floor(t * 8) : '', moving ? Math.floor(t * 2) : '', stick].join('|'), drawNav, view);
  repaint(own.shields, [phase === 'docked' ? 'docked' : 'away', own.shieldMode, power > 0.5].join('|'), drawShields, view);
}
