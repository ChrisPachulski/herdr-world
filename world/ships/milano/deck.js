// The lounge, the Milano's main deck amidships (frames 29 to 36): a wide, dark, industrial room of
// cold blue-grey plate, ribs and beams under practical lamps. Aft, two great drum housings stand one
// each side of the aisle, their ribbed casings running back to the stern and a round white grille
// window in each forward face; the aisle between them runs to the window of triangles in the aft
// wall, lit gold from outside. Forward of the drums the great round ring frame, grey, with its small
// lamps and a switch panel, frames the long table: lit glass on one pedestal, cluttered with cups, a
// tablet, plates, tools, a lamp on a post and the puzzle cube, with orange swivel chairs on posts
// round it and the holo screen in its red frame hanging over its forward end, its switch panel on the
// bulkhead under it. To starboard the padded bench with the stair and its rails rising behind it,
// and the side run to the blue hex door: the workbench, its padded chair, the ribbed wall and its
// hydraulic struts. To port, by the round arch into the quarters, Groot in his white pot on a flat
// console top. The floor's grilles are lit from below; slanted ribs, beams, square lamps and conduit
// overhead; three lights.
//
// Everything is in the room's coordinates, which are the hull's (plan.js): port is +x, the nose +z.
// The forward wall at FORE is not built here: ways.js builds its starboard end and middle, with the
// hex door and the ladder, and quarters.js its port end, with the arch. The tape is in Quill's
// quarters (quarters.js, parts.quarters.tape); Groot dances while it plays.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the lounge (plan.js); its doorways are ways.js's and quarters.js's
//   build({ zones })       builds into zones.lounge and returns what idle moves
//   controls               Groot, the puzzle cube and the holo display
//   idle(t, own, drive)    Groot's dance, the cube's twists, the jump's light in the window
import { THREE, basic, std, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { AREAS as ALL_AREAS, DOORWAYS as ALL_DOORWAYS, AFT_WINDOW, DECK, ROOF, WAIST, WALL, STERN, RING, FORE, LAYOUT, LINING, wallAt } from './plan.js';
import { LAMP, FACE, lit, materials, hash, dot, bin, quad, block, cube, rod, pipe, mesh, squareLamp } from './kit.js';
import { SECONDS as JUMP, shine } from './jump.js';
import { wear, relief, occlude, reflect, roundedBox, smoothed } from '../../../storyboard/shipkit.js';

export const AREAS = ALL_AREAS.deck;
export const DOORWAYS = ALL_DOORWAYS.deck;

///////////////
// Measurements
///////////////

const TAU = Math.PI * 2;
const NEAR = FORE - WALL / 2;                       // the lounge's face of the forward wall
const AFT = STERN;                                 // the interior face of the window bulkhead
// The frames down each side, 0.8 m apart, clear of the ring frame.
const RIBS = [-4.2, -3.4, -2.6, -1.8, -0.6, 0.2, 1.0, 1.8, 2.6, 3.4, 4.2];
// Where the lining is cut across: its own rows and every rib, so each panel of it lies flat.
const STATIONS = [...new Set([STERN, ...RIBS, RING, ...LINING.map(([z]) => z).filter((z) => z > STERN && z < FORE), FORE])].sort((a, b) => a - b);
const DRUM = LAYOUT.drums;
const TABLE = {
  ...LAYOUT.table,
  at: [LAYOUT.table.at[0], LAYOUT.table.at[1] - 0.035],
};
const SCREEN = LAYOUT.screen;
const BENCH = LAYOUT.bench;
const WORK = LAYOUT.workbench;
const CONSOLE = LAYOUT.groot;
const SEAT = 0.46;
const [WY0, WY1] = LAYOUT.window.y;
const OUTLINE = AFT_WINDOW.rim.map((i) => AFT_WINDOW.points[i]);
const WINDOW_JOINTS = AFT_WINDOW.points.map(([x, y], i) => [x, y, [0, 0.056, 0, 0.022, 0.154, 0.116, 0.034, 0, 0.024, 0][i]]);
const blend = (a, b, p) => a.map((v, i) => v + (b[i] - v) * p);
// Groot's pot on the console top, toward the aisle.
const GROOT = { pot: [CONSOLE.at[0] - 0.12, CONSOLE.top, CONSOLE.at[1] - 0.12], high: 0.13 };
export const GROOT_HEAD = [GROOT.pot[0], GROOT.pot[1] + GROOT.high + 0.2, GROOT.pot[2]];
export const BEAT = 0.5;                            // seconds a beat, as he dances
export const SHY = (10 * Math.PI) / 180;            // looked at within this of the middle of the view, he freezes

// The scramble the puzzle cube is turned through, a press a turn: the axis, the layer and the way.
const TWISTS = [['y', 1, -1], ['x', 1, 1], ['z', 1, -1], ['y', -1, 1], ['x', -1, -1], ['z', -1, 1], ['y', 1, 1], ['x', 1, -1]];
const TWIST_SECONDS = 0.5;

// The cubic ease the cabin moves the doors by.
const ease = (a) => {
  const x = Math.min(1, Math.max(0, a));
  return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
};

///////////////
// Gathering shapes
///////////////

const M4 = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const V = new THREE.Vector3();
const S = new THREE.Vector3();

// A shape made by three.js (a cylinder, a ball, a ring) gathered into `into`, set at `at`, turned
// by `turn` ([x, y, z], in the order y, x, z) and scaled.
function put(into, geometry, at, turn = [0, 0, 0], scale = [1, 1, 1]) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.applyMatrix4(M4.compose(V.set(...at), Q.setFromEuler(E.set(turn[0], turn[1], turn[2], 'YXZ')), S.set(...scale)));
  const { position, normal } = flat.attributes;
  const uv = flat.attributes.uv?.array ?? new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 3) {
    // A turned shape closes on its axis in triangles with no width; those are left out.
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, i + k));
    if (Math.min(a.distanceToSquared(b), b.distanceToSquared(c), c.distanceToSquared(a)) < 1e-12) continue;
    into.position.push(...position.array.slice(i * 3, i * 3 + 9));
    into.normal.push(...normal.array.slice(i * 3, i * 3 + 9));
    into.uv.push(...uv.slice(i * 2, i * 2 + 6));
  }
  if (flat !== geometry) flat.dispose();
  geometry.dispose();
}

// A box with its edges and corners properly rounded, for what is big or near enough to be looked at.
const soft = (into, at, size, radius = 0.02, steps = 2) => put(into, roundedBox(...size, radius, steps), at);

// A turned part standing along y, `top` and `bottom` its radii, its two rims eased.
function turned(top, bottom, high, sides = 28, ease = 0.007) {
  const e = Math.min(ease, high * 0.3, top * 0.4, bottom * 0.4);
  const h = high / 2;
  return smoothed(barrel([[0, -h], [bottom - e, -h], [bottom, -h + e], [top, h - e], [top - e, h], [0, h]], sides), 0.9);
}

// The same, lying from a to b.
function sleeve(into, a, b, radius, sides = 20) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const long = from.distanceTo(to);
  const part = turned(radius, radius, long, sides);
  part.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
  put(into, part, from.lerp(to, 0.5).toArray());
}

// A round bar bent through `points`, a ball at each bend so it turns without a gap.
function bent(into, points, radius) {
  for (let i = 1; i < points.length; i += 1) pipe(into, points[i - 1], points[i], radius, 10);
  for (const at of points.slice(1, -1)) put(into, new THREE.SphereGeometry(radius, 10, 8), at);
}

// One flat triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...c).sub(new THREE.Vector3(...a))).normalize();
  const ahead = n.dot(new THREE.Vector3(...facing)) >= 0;
  const out = ahead ? n : n.negate();
  for (const p of ahead ? [a, b, c] : [a, c, b]) {
    into.position.push(...p);
    into.normal.push(out.x, out.y, out.z);
  }
  into.uv.push(0, 0, 1, 0, 0.5, 1);
}

// A fitting built about its own origin, its front toward +z, set down at `at` turned `yaw` about
// the vertical: each of its bins moved into the room's bin of the same name.
function setDown(into, own, at, yaw = 0) {
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
  const normals = new THREE.Matrix3().getNormalMatrix(matrix);
  for (const [key, from] of Object.entries(own)) {
    const to = into[key];
    for (let i = 0; i < from.position.length; i += 3) {
      V.set(from.position[i], from.position[i + 1], from.position[i + 2]).applyMatrix4(matrix);
      to.position.push(V.x, V.y, V.z);
      V.set(from.normal[i], from.normal[i + 1], from.normal[i + 2]).applyMatrix3(normals).normalize();
      to.normal.push(V.x, V.y, V.z);
    }
    for (const value of from.uv) to.uv.push(value);
  }
}

// A named group at [x, y, z], for a control to point at or for idle to move.
function part(parent, name, at = [0, 0, 0]) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  parent.add(group);
  return group;
}

// A flat panel whose face is drawn on a canvas and lit by the room, at `at`, turned `yaw`.
function panel(parent, w, h, draw, at, yaw = 0, { ppm = 300, rough = 0.7, plate = false } = {}) {
  const material = std('#FFFFFF', { rough });
  const [across, down] = [w, h].map((side) => Math.max(2, Math.round(side * ppm)));
  material.map = canvasTex(across * 2, down * 2, (pen) => {
    pen.scale(2, 2);
    draw(pen, across, down);
  });
  if (plate) {
    material.normalMap = relief(material.map.image);
    worn(material, { ...ENAMEL, grime: 0.6, chips: 0.01, mirror: 0.2 });
  }
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  face.position.set(...at);
  face.rotation.y = yaw;
  parent.add(face);
  return face;
}

// What stands off a console's drawn face: a moulded rim round it and its keys, or the rings round
// its dials, where consoleFace and benchFace draw them. Gathered into the room's own bins.
function keys(into, w, h, at, yaw, dials = false) {
  const c = fresh();
  const [x, y] = [(u) => (u - 0.5) * w, (v) => (0.5 - v) * h];
  for (const s of [-1, 1]) {
    pipe(c.metal, [-w / 2, s * h / 2, 0.002], [w / 2, s * h / 2, 0.002], 0.009, 10);
    pipe(c.metal, [s * w / 2, -h / 2, 0.002], [s * w / 2, h / 2, 0.002], 0.009, 10);
    for (const t of [-1, 1]) put(c.metal, new THREE.SphereGeometry(0.009, 10, 6), [s * w / 2, t * h / 2, 0.002]);
  }
  if (dials) {
    for (const v of [0.25, 0.65]) put(c.chrome, new THREE.TorusGeometry(Math.min(w * 0.1, h * 0.13) + 0.002, 0.0035, 8, 24), [x(0.78), y(v), 0.002]);
    for (let i = 0; i < 5; i += 1) cube(c.chrome, [x(0.125 + i * 0.1), y(0.69), 0.005], [w * 0.05, h * 0.18, 0.012]);
  } else {
    for (let i = 0; i < 6; i += 1) cube(c.chrome, [x(0.145 + i * 0.13), y(0.25), 0.006], [w * 0.05, h * 0.14, 0.016]);
    for (let i = 0; i < 4; i += 1) {
      cube(c.black, [x(0.19 + i * 0.2), y(0.72), 0.005], [w * 0.14, h * 0.24, 0.014]);
      cube(c.amber, [x(0.17 + i * 0.2), y(0.66), 0.012], [w * 0.04, h * 0.04, 0.004]);
    }
  }
  setDown(into, c, at, yaw);
}

// A material drawn on a canvas `size` pixels square, repeated every unit of its uv: drawn three
// times as fine, its plates and bolts standing off it.
function tiled(draw, size, o = {}) {
  const material = std('#FFFFFF', { ...o, flat: false });
  material.map = canvasTex(size * 3, size * 3, (pen) => {
    pen.scale(3, 3);
    draw(pen, size, size);
  });
  material.normalMap = relief(material.map.image, { strength: o.rise ?? 1.6, wrap: true });
  for (const map of [material.map, material.normalMap]) if (map) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return material;
}

///////////////
// What the surfaces are made of
///////////////

// The photographed sets the lounge's materials take (wear.js), as hard-used as the ship.
const ENAMEL = { set: 'plastic', setScale: 0.6, setStrength: [1, 3, 1.4] };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [1.5, 2, 1.3] };
const STEEL = { set: 'steel', setScale: 0.9, setStrength: [0.6, 1.3, 1] };
const TREAD = { set: 'plate', setScale: 0.7, setStrength: [0.7, 1.4, 0.9] };
const HIDE = { set: 'leather', setScale: 0.5, setStrength: [0.9, 5, 2] };

// The lounge's metal is worn (wear.js) as the Falcon's hold is: grime over the grey steel, paint
// chipped to bare metal on the beams, the ribs and the deck, the cushions a little soiled. Nothing
// in it glows but its lamps and screens, so it takes several times the wear's fill.
const worn = (material, o = {}) => wear(material, { ship: 'milano', room: 'room', ahead: 0, tint: '#F2E2CC', dirt: '#3A2C20', contrast: 1.4, fill: 4.5, scale: 2, grime: 0.85, chips: 0.025, relief: 0.45, bare: '#A39F98', mirror: 0.35, ...o });

///////////////
// Faces drawn on canvas
///////////////

// A rib bay of the lining, 0.8 m along by a metre up: three plates, their seams and rivets, a strip
// of louvres, and the grime of years.
function wallPlate(pen, w, h) {
  pen.fillStyle = '#343C43';
  pen.fillRect(0, 0, w, h);
  const plates = [[0.02, 0.035, 0.96, 0.45], [0.02, 0.515, 0.57, 0.46], [0.61, 0.515, 0.37, 0.46]];
  plates.forEach(([x, y, pw, ph], i) => {
    pen.fillStyle = ['#59616A', '#4B555E', '#56616C'][i];
    pen.fillRect(x * w, y * h, pw * w, ph * h);
    pen.fillStyle = '#737F89';
    pen.fillRect(x * w, y * h, pw * w, 2);
    pen.fillStyle = '#242A30';
    for (const [u, v] of [[0.03, 0.05], [0.97, 0.05], [0.03, 0.95], [0.97, 0.95]]) dot(pen, (x + pw * u) * w, (y + ph * v) * h, 2.2);
  });
  pen.fillStyle = '#262D36';
  pen.fillRect(w * 0.08, h * 0.61, w * 0.44, h * 0.25);
  for (let i = 0; i < 5; i += 1) {
    pen.fillStyle = i % 2 ? '#414A53' : '#68737D';
    pen.fillRect(w * 0.10, (0.635 + i * 0.043) * h, w * 0.4, h * 0.016);
  }
  for (let i = 0; i < 115; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(183, 194, 189, 0.09)' : 'rgba(18, 27, 29, 0.17)';
    pen.fillRect(hash(i, 61) * w, hash(i, 33) * h, 1 + 8 * hash(i, 19), 1);
  }
  for (let i = 0; i < 14; i += 1) {
    pen.fillStyle = `rgba(20, 16, 12, ${0.12 + 0.12 * hash(i, 5)})`;
    pen.fillRect(hash(i, 3) * w, hash(i, 7) * h * 0.5, 2 + 4 * hash(i, 9), h * (0.2 + 0.4 * hash(i, 11)));
  }
}

// A metre of the lounge's deck: plates a third of a metre across, worn pale at their edges, with a
// tread of raised bars on every other one.
function deckPlate(pen, w, h) {
  pen.fillStyle = '#252A31';
  pen.fillRect(0, 0, w, h);
  const n = 2;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const [x, y, s] = [(i * w) / n + 2, (j * h) / n + 2, w / n - 4];
      pen.fillStyle = (i + j) % 2 ? '#505A63' : '#434A53';
      pen.fillRect(x, y, s, s);
      pen.fillStyle = '#5C646E';
      pen.fillRect(x, y, s, 2);
      pen.fillRect(x, y, 2, s);
      if ((i + j) % 2) {
        pen.fillStyle = '#343B44';
        for (let k = 1; k < 6; k += 1) pen.fillRect(x + 6, y + (k * s) / 6, s - 12, 2);
      }
      pen.fillStyle = '#222830';
      for (const [u, v] of [[0.08, 0.08], [0.92, 0.08], [0.08, 0.92], [0.92, 0.92]]) dot(pen, x + u * s, y + v * s, 1.8);
    }
  }
}

// A metre of the ceiling: a dark grating in a pale frame (frames 31, 36).
function ceilingPlate(pen, w, h) {
  pen.fillStyle = '#5F6771';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#282C34';
  pen.fillRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);
  pen.fillStyle = '#3E4853';
  for (let i = 1; i < 14; i += 1) pen.fillRect(w * 0.06 + (i * w * 0.88) / 14, h * 0.06, 2, h * 0.88);
  for (let j = 1; j < 14; j += 1) pen.fillRect(w * 0.06, h * 0.06 + (j * h * 0.88) / 14, w * 0.88, 2);
  pen.fillStyle = '#242B31';
  for (const [u, v] of [[0.03, 0.03], [0.97, 0.03], [0.03, 0.97], [0.97, 0.97]]) dot(pen, u * w, v * h, 2.5);
}

// A floor grille lit from below: a pale glow seen through a grid of square cells (frame 30).
function floorGrille(pen, w, h) {
  pen.fillStyle = '#5E666C';
  pen.fillRect(0, 0, w, h);
  const glow = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
  glow.addColorStop(0, '#F4FAFF');
  glow.addColorStop(1, '#AFC2CE');
  pen.fillStyle = glow;
  const cell = w / 12;
  for (let i = 0; i < 12; i += 1) for (let j = 0; j < Math.round(h / cell); j += 1) pen.fillRect(i * cell + 2, j * cell + 2, cell - 4, cell - 4);
  pen.strokeStyle = '#3A3E42';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
}

// The platter has real steps. This face adds recessed slots and concentric machining marks.
function drumFace(pen, w, h) {
  const r = w / 2;
  const bands = [[1, '#434E58'], [0.965, '#6A7681'], [0.93, '#29343F'], [0.824, '#46535F'],
    [0.795, '#56636E'], [0.762, '#333D48'], [0.66, '#5B6773'], [0.565, '#4A5865'], [0.415, '#3A4855']];
  for (const [radius, colour] of bands) {
    pen.fillStyle = colour;
    dot(pen, r, r, r * radius);
  }
  for (let i = 0; i < 64; i += 1) {
    const a = i * TAU / 64;
    pen.save();
    pen.translate(r, r);
    pen.rotate(a);
    pen.fillStyle = '#202830';
    pen.fillRect(r * 0.838, -r * 0.022, r * 0.074, r * 0.044);
    pen.fillStyle = i % 12 < 4 ? '#738492' : '#485764';
    pen.fillRect(r * 0.85, -r * 0.013, r * 0.052, r * 0.018);
    if (i % 4 === 0) {
      pen.fillStyle = '#6F7B86';
      pen.fillRect(r * 0.40, -r * 0.009, r * 0.38, r * 0.024);
      pen.fillStyle = '#303B45';
      pen.fillRect(r * 0.40, r * 0.014, r * 0.38, r * 0.012);
      dot(pen, r * 0.947, 0, r * 0.018);
      pen.fillStyle = '#88939F';
      dot(pen, r * 0.950, -r * 0.005, r * 0.008);
    }
    pen.restore();
  }
}

function drumGrille(pen, w, h) {
  const r = w / 2;
  const glow = pen.createRadialGradient(r, r, 0, r, r, r);
  glow.addColorStop(0, '#E6F2FC');
  glow.addColorStop(0.68, '#CCDFEB');
  glow.addColorStop(1, '#7F9AAD');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#46545D';
  pen.lineWidth = r * 0.043;
  for (const size of [0.28, 0.52, 0.76, 0.98]) {
    pen.beginPath();
    pen.arc(r, r, r * size, 0, TAU);
    pen.stroke();
  }
  for (let i = 0; i < 12; i += 1) {
    const a = i * TAU / 12;
    pen.beginPath();
    pen.moveTo(r + Math.cos(a) * r * 0.25, r + Math.sin(a) * r * 0.25);
    pen.lineTo(r + Math.cos(a) * r, r + Math.sin(a) * r);
    pen.stroke();
  }
}

// A segment of the ring frame: grey plate, a seam at its start with a bolt either side.
function ringPlate(pen, w, h) {
  pen.fillStyle = '#6C7782';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#838D99';
  pen.fillRect(0, h * 0.15, w, h * 0.12);
  pen.fillStyle = '#303940';
  pen.fillRect(0, 0, 3, h);
  pen.fillStyle = '#495660';
  dot(pen, 8, h * 0.25, 2.5);
  dot(pen, 8, h * 0.75, 2.5);
  pen.fillStyle = 'rgba(40, 34, 28, 0.25)';
  pen.fillRect(w * 0.3, h * 0.55, w * 0.5, h * 0.3);
}

// Edge-lit opal inserts broken up by the dark centre rail. The glass layer above this
// image carries the shallow reflection, while the ribs below show through the edges.
function tableGlass(pen, w, h) {
  pen.strokeStyle = 'rgba(203, 214, 199, 0.46)';
  pen.lineWidth = 1.4;
  for (const [x, z] of [[0.05, 0.12], [0.59, 0.12], [0.05, 0.43], [0.59, 0.43], [0.05, 0.74], [0.59, 0.74]]) {
    pen.beginPath();
    pen.moveTo(w * x, h * z);
    pen.lineTo(w * (x + 0.35), h * (z + 0.12));
    pen.lineTo(w * (x + 0.35), h * z);
    pen.closePath();
    pen.stroke();
  }
  pen.fillStyle = 'rgba(216, 237, 230, 0.21)';
  for (let i = 0; i < 56; i += 1) {
    const x = w * hash(i, 240);
    const y = h * hash(i, 241);
    pen.fillRect(x, y, 1 + 6 * hash(i, 242), 1);
  }
}

// The skyline is laid out on three planes, so the near platforms shift against the distant
// towers as the owner moves past the window. Window lights and bridges are painted at that depth.
function skyline(layer) {
  return (pen, w, h) => {
    if (layer === 0) {
      const sky = pen.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#514B49');
      sky.addColorStop(0.48, '#887754');
      sky.addColorStop(1, '#4E4945');
      pen.fillStyle = sky;
      pen.fillRect(0, 0, w, h);
      const sun = pen.createRadialGradient(w * 0.57, h * 0.34, 0, w * 0.57, h * 0.34, h * 0.57);
      sun.addColorStop(0, 'rgba(242, 213, 157, 0.86)');
      sun.addColorStop(0.19, 'rgba(225, 183, 119, 0.37)');
      sun.addColorStop(1, 'rgba(255, 239, 195, 0)');
      pen.fillStyle = sun;
      pen.fillRect(0, 0, w, h);
    }
    const colours = ['#796B55', '#565348', '#2F373D'];
    const count = [54, 36, 14][layer];
    for (let i = 0; i < count; i += 1) {
      const x = (i + 0.75 * hash(i, layer + 41)) * w / count;
      const tw = w * (0.007 + hash(i, layer + 7) * 0.013) * (1 + 0.30 * layer);
      const ridge = Math.sin(i * (layer + 1) * 0.29) ** 2;
      const th = h * (0.09 + 0.30 * ridge + hash(i, layer + 12) * (0.40 - layer * 0.061));
      const y = h - th;
      pen.fillStyle = colours[layer];
      pen.fillRect(x, y + th * 0.08, tw, th);
      pen.fillRect(x + tw * 0.29, y, tw * 0.48, th);
      pen.fillRect(x + tw * 0.44, y - th * 0.065, 2, th * 0.1);
      pen.fillStyle = layer === 2 ? '#292F34' : 'rgba(38,40,42,0.26)';
      pen.fillRect(x + tw * 0.68, y + th * 0.08, tw * 0.32, th);
      pen.fillStyle = `rgba(230,207,156,${(0.06 + 0.38 * (1 - Math.min(1, 2.9 * Math.abs(x / w - 0.58)))).toFixed(2)})`;
      pen.fillRect(x + tw * 0.03, y + th * 0.085, tw * 0.13, th * (0.65 + 0.35 * hash(i, layer + 9)));
      pen.fillStyle = layer === 2 ? '#7D796A' : 'rgba(224, 207, 166, 0.28)';
      pen.fillRect(x - tw * 0.12, y + th * 0.19, tw * 1.24, 3);
      for (let row = 0; row < th / 12; row += 1) {
        for (let col = 0; col < 4; col += 1) {
          if (hash(i + row * 59, col + 43) < 0.42) continue;
          pen.fillStyle = col === 1 ? 'rgba(149, 186, 207, 0.33)' : `rgba(235,206,152,${0.18 + hash(i + row, 13) * 0.42})`;
          pen.fillRect(x + tw * (0.13 + col * 0.2), y + th * 0.25 + row * 8, 2, 1.4);
        }
      }
    }
    if (layer === 0) return;
    for (const [u, v, r] of [[0.64, 0.63, 0.11], [0.33, 0.69, 0.065]]) {
      const x = w * (layer === 2 ? u : 1 - u);
      const y = h * (v + (2 - layer) * 0.13);
      pen.fillStyle = colours[layer];
      pen.fillRect(x - w * r * 0.18, y, w * r * 0.36, h * 0.44);
      pen.beginPath();
      pen.ellipse(x, y, w * r, h * r * 0.49, 0, 0, TAU);
      pen.fill();
      pen.strokeStyle = 'rgba(199, 178, 137, 0.47)';
      pen.lineWidth = 2;
      pen.beginPath();
      pen.ellipse(x, y - 1.5, w * r * 0.86, h * r * 0.37, 0, 0, TAU);
      pen.stroke();
    }
  };
}

// The holo screen: a star map in red and orange on dark glass, orbits round a blue glow, a column of
// orange ring readouts down its left side and blocks of figures at its right (frames 31, 35).
function holoFace(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = 'rgba(70, 14, 10, 0.55)';
  pen.fillRect(0, 0, w, h);
  const nebula = pen.createRadialGradient(w * 0.45, h * 0.45, 0, w * 0.45, h * 0.45, h * 0.45);
  nebula.addColorStop(0, 'rgba(190, 210, 255, 0.95)');
  nebula.addColorStop(0.3, 'rgba(110, 140, 230, 0.55)');
  nebula.addColorStop(1, 'rgba(60, 80, 160, 0)');
  pen.fillStyle = nebula;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(255, 170, 120, 0.8)';
  pen.lineWidth = 1.5;
  for (const k of [0.12, 0.2, 0.3, 0.42]) {
    pen.beginPath();
    pen.ellipse(w * 0.45, h * 0.55, w * k, h * k * 0.45, -0.18, 0, TAU);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(w * 0.12, h * 0.8);
  pen.lineTo(w * 0.78, h * 0.3);
  pen.stroke();
  pen.fillStyle = 'rgba(255, 230, 210, 0.9)';
  for (let i = 0; i < 60; i += 1) dot(pen, w * (0.12 + 0.72 * hash(i, 31)), h * (0.08 + 0.84 * hash(i, 33)), 0.8 + 1.2 * hash(i, 35));
  dot(pen, w * 0.45, h * 0.55, 3);
  // The orange ring readouts down the left.
  for (let i = 0; i < 5; i += 1) {
    const [x, y, r] = [w * 0.055, h * (0.13 + i * 0.185), h * 0.055];
    pen.strokeStyle = 'rgba(120, 50, 30, 0.9)';
    pen.lineWidth = r * 0.45;
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.stroke();
    pen.strokeStyle = LAMP.orange;
    pen.beginPath();
    pen.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * (0.3 + 0.6 * hash(i, 41)));
    pen.stroke();
  }
  // The figures at the right, and the line along the top.
  pen.fillStyle = 'rgba(255, 150, 100, 0.85)';
  for (let i = 0; i < 6; i += 1) for (let j = 0; j < 3; j += 1) pen.fillRect(w * (0.86 + j * 0.04), h * (0.2 + i * 0.07), w * 0.028, h * 0.04);
  pen.fillRect(w * 0.12, h * 0.07, w * 0.7, 2);
  pen.fillRect(w * 0.3, h * 0.04, 3, h * 0.07);
  pen.fillRect(w * 0.62, h * 0.04, 3, h * 0.07);
  text(pen, 'MORAG', w * 0.86, h * 0.14, { font: fitFont(pen, 'MORAG', w * 0.12, h * 0.07, FACE, 700), color: 'rgba(255, 190, 150, 0.95)' });
  text(pen, 'M-SHIP 89P13', w * 0.14, h * 0.95, { font: fitFont(pen, 'M-SHIP 89P13', w * 0.3, h * 0.06, FACE, 600), color: 'rgba(255, 180, 140, 0.85)' });
}

// A switch panel: a dark plate, rows of toggles, and lamps lit red, orange and green (frames 29,
// 35). `lamps` are [u, v, colour] over the plate's width and height.
function switchPanel(lamps, rows = 3) {
  return (pen, w, h) => {
    pen.fillStyle = '#2B2C2E';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#55585C';
    pen.lineWidth = 3;
    pen.strokeRect(3, 3, w - 6, h - 6);
    pen.fillStyle = '#8A8E93';
    for (let j = 0; j < rows; j += 1) for (let i = 0; i < 3; i += 1) pen.fillRect(w * (0.2 + i * 0.25), h * (0.45 + j * 0.15), w * 0.08, h * 0.06);
    for (const [u, v, colour] of lamps) {
      const g = pen.createRadialGradient(u * w, v * h, 0, u * w, v * h, w * 0.12);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.35, colour);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      pen.fillStyle = g;
      pen.fillRect(0, 0, w, h);
    }
    pen.fillStyle = '#1A1A1C';
    for (const [u, v] of [[0.08, 0.04], [0.92, 0.04], [0.08, 0.96], [0.92, 0.96]]) dot(pen, u * w, v * h, 2);
  };
}

// The face of the workbench's instruments: a lit readout, dials, toggles (frame 36).
function benchFace(pen, w, h) {
  pen.fillStyle = '#34363A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1C1D1F';
  pen.fillRect(w * 0.08, h * 0.12, w * 0.5, h * 0.3);
  pen.fillStyle = '#E08A3A';
  for (let i = 0; i < 4; i += 1) pen.fillRect(w * (0.12 + i * 0.11), h * 0.2, w * 0.07, h * 0.14);
  for (let i = 0; i < 2; i += 1) {
    const [x, y] = [w * 0.78, h * (0.25 + i * 0.4)];
    pen.fillStyle = '#D8D4C8';
    dot(pen, x, y, Math.min(w * 0.1, h * 0.13));
    pen.strokeStyle = '#B02A20';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + Math.min(w * 0.07, h * 0.09), y - h * 0.05);
    pen.stroke();
  }
  pen.fillStyle = '#9A9EA3';
  for (let i = 0; i < 5; i += 1) pen.fillRect(w * (0.1 + i * 0.1), h * 0.6, w * 0.05, h * 0.18);
  pen.fillStyle = '#5A1A14';
  pen.fillRect(w * 0.1, h * 0.84, w * 0.5, h * 0.06);
}

// The tablet's screen: a pale page of lines and a picture (frame 35).
function tabletFace(pen, w, h) {
  pen.fillStyle = '#9FC3CF';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#E87A3A';
  pen.fillRect(w * 0.1, h * 0.08, w * 0.8, h * 0.28);
  pen.fillStyle = '#2C3E48';
  for (let i = 0; i < 6; i += 1) pen.fillRect(w * 0.1, h * (0.45 + i * 0.08), w * (0.5 + 0.3 * hash(i, 51)), h * 0.03);
}

// A sheet of paper, written on, a corner turned.
function paper(pen, w, h) {
  pen.fillStyle = '#D9D3C2';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#5B5A58';
  for (let i = 0; i < 9; i += 1) pen.fillRect(w * 0.1, h * (0.12 + i * 0.09), w * (0.4 + 0.4 * hash(i, 61)), 2);
  pen.fillStyle = '#B9B2A0';
  pen.beginPath();
  pen.moveTo(w, 0);
  pen.lineTo(w * 0.8, 0);
  pen.lineTo(w, h * 0.15);
  pen.fill();
}

// The moulded glass of a square lamp: brightest in its middle, a grid of prisms across it.
function lampFace(pen, w, h) {
  const glow = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.72);
  glow.addColorStop(0, '#FFFFFF');
  glow.addColorStop(0.55, '#F4EFE4');
  glow.addColorStop(1, '#A89F8C');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  for (let i = 1; i < 6; i += 1) {
    for (const [colour, off] of [['rgba(96, 86, 68, 0.28)', 0], ['rgba(255, 255, 255, 0.5)', 1]]) {
      pen.fillStyle = colour;
      pen.fillRect((i * w) / 6 + off, 0, 1, h);
      pen.fillRect(0, (i * h) / 6 + off, w, 1);
    }
  }
}

// The face of a console: a plate of switches over a row of lamps (frame 29).
function consoleFace(pen, w, h) {
  pen.fillStyle = '#4C5256';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#3A3F42';
  pen.fillRect(w * 0.06, h * 0.08, w * 0.88, h * 0.36);
  pen.fillRect(w * 0.06, h * 0.52, w * 0.88, h * 0.4);
  pen.fillStyle = '#8C9196';
  for (let i = 0; i < 6; i += 1) pen.fillRect(w * (0.12 + i * 0.13), h * 0.18, w * 0.05, h * 0.14);
  pen.fillStyle = '#2A2E30';
  for (let i = 0; i < 4; i += 1) pen.fillRect(w * (0.12 + i * 0.2), h * 0.6, w * 0.14, h * 0.24);
  pen.fillStyle = '#E8A04A';
  for (let i = 0; i < 4; i += 1) pen.fillRect(w * (0.15 + i * 0.2), h * 0.64, w * 0.04, h * 0.04);
}

///////////////
// Building it
///////////////

// The bins every fitting gathers into, by the material each is drawn in.
const PAINTS = ['glaze', 'trace', 'ice', 'copper', 'cream', 'metal', 'dark', 'machinery', 'pale', 'drum', 'roll', 'chrome', 'white', 'black', 'cushion', 'red', 'lamp', 'warm', 'amber', 'grille', 'redLamp', 'orangeLamp', 'greenLamp', 'hole'];
const fresh = () => Object.fromEntries(PAINTS.map((key) => [key, bin()]));

export function build({ zones }) {
  const g = zones.lounge;
  const M = {
    ...materials(),
    metal: std('#596674', { rough: 0.68, metal: 0.18 }),
    pale: std('#85929D', { rough: 0.53, metal: 0.24 }),
    machinery: std('#78828D', { rough: 0.56, metal: 0.25 }),
    dark: std('#333D47', { rough: 0.69, metal: 0.2 }),
    drum: std('#65717D', { rough: 0.47, metal: 0.29, flat: false }),
    chrome: std('#B7C6D2', { rough: 0.29, metal: 0.38, flat: false }),
    white: std('#E4E1D8', { rough: 0.6, flat: false }),
    black: std('#262D35', { rough: 0.64 }),
    cushion: std('#986743', { rough: 0.57, flat: false }),
    roll: std('#835538', { rough: 0.59, flat: false }),
    wall: tiled(wallPlate, 256, { rough: 0.75, metal: 0.14 }),
    floor: tiled(deckPlate, 256, { rough: 0.7, metal: 0.22 }),
    ceiling: tiled(ceilingPlate, 256, { rough: 0.8, metal: 0.16 }),
    ring: tiled(ringPlate, 128, { rough: 0.54, metal: 0.18 }),
    lamp: lit(LAMP.square),
    trace: lit('#A95B50'),
    ice: lit('#AAC8CF'),
    copper: std('#95603C', { rough: 0.39, metal: 0.29, flat: false }),
    cream: std('#B9B4A6', { rough: 0.54, flat: false }),
    glaze: std('#4C6271', { rough: 0.22, metal: 0.26 }),
    warm: lit(LAMP.warm),
    amber: lit(LAMP.amber),
    redLamp: lit(LAMP.red),
    orangeLamp: lit(LAMP.orange),
    greenLamp: lit(LAMP.green),
    hole: lit('#07080A'),
    grille: lit('#FFFFFF'),
  };
  M.grille.map = canvasTex(192, 128, floorGrille);
  M.lamp.map = canvasTex(96, 96, lampFace);
  const into = fresh();
  const own = { seen: { groot: 0, cube: 0 }, now: 0, last: null, jumpAt: null, outbound: true, lights: [] };

  shell(g, into, M);
  drums(g, into, M);
  ringFrameAt(g, into, M);
  windowAft(g, own, into);
  table(g, own, into);
  chairs(into);
  screen(g, own, into);
  bench(into);
  sideRun(g, into);
  portWall(g, into);
  grootConsole(g, own, into);
  overhead(into);
  lights(g, own);

  for (const [key, gathered] of Object.entries(into)) mesh(g, gathered, M[key], `milano-lounge-${key}`);
  // Each surface takes its wear and its photographed set (worn). The lamps, the screen, the window
  // and the glazing are left clean. Then the room's own shade (shade.js), less the hex door, Groot
  // and the puzzle cube, which move.
  const cold = { tint: '#DDE6F0', fill: 10 };
  for (const key of ['wall', 'ceiling']) worn(M[key], STEEL);
  worn(M.metal, { ...STEEL, ...cold });
  worn(M.pale, ENAMEL);
  for (const key of ['dark', 'black']) worn(M[key], { ...ENAMEL, ...cold, fill: 16 });
  for (const key of ['machinery', 'ring', 'glaze']) worn(M[key], { ...BRUSHED, ...cold });
  M.floor.roughness = 0.45;
  worn(M.floor, { ...TREAD, scale: 1.6, grime: 0.9, chips: 0.04, relief: 0.5, mirror: 0.7, spread: 0.12 });
  for (const key of ['drum', 'chrome', 'copper']) worn(M[key], { ...BRUSHED, ...cold, chips: 0.015, mirror: 0.6 });
  M.pale.color.set('#8E8474');
  M.white.color.set('#C2B29A');
  for (const key of ['white', 'cream']) worn(M[key], { ...ENAMEL, chips: 0.02, mirror: 0.2, bare: '#B8B4AC' });
  for (const key of ['cushion', 'roll']) worn(M[key], { ...HIDE, grime: 0.3, chips: 0, relief: 0.2, spread: 0.15, mirror: 0.25, fill: 2 });
  const padding = new Set([M.cushion, M.roll]);
  const moving = [g.getObjectByName('milano-hex-door'), own.groot?.root, g.getObjectByName('milano-cube')];
  occlude(g, { skip: moving.filter(Boolean), only: (part) => !padding.has(part.material), wide: 0.18, strength: 0.85 });
  // The floor mirrors the deck itself (probe.js): its amber lamps and the corridor's light.
  reflect(g, { only: (o) => o.material === M.floor, mirror: 3.5, bulbs: 0.06, glow: 40, warm: '#FFC890', sharp: 0.7, streak: 0.12 });
  return own;
}

///////////////
// The shell: lining, ribs, floor, ceiling, the aft wall
///////////////

// One side's lining, 1 port or -1 starboard, from z0 to z1: the lower wall up to the waist and the
// upper wall leaning in to the ceiling, its plates in uv so they lie square between the ribs.
function lining(into, side, z0, z1) {
  const ring = (z) => [DECK, WAIST, ROOF].map((y) => [side * wallAt(z, y), y, z]);
  const [a, b] = [ring(z0), ring(z1)];
  const up = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const v = [0, up(a[0], a[1]), up(a[0], a[1]) + up(a[1], a[2])];
  const u = [z0, z1].map((z) => (z - RIBS[0]) / 0.8);
  for (let i = 0; i < 2; i += 1) quad(into, [a[i], b[i], b[i + 1], a[i + 1]], [-side, 0, 0], [[u[0], v[i]], [u[1], v[i]], [u[1], v[i + 1]], [u[0], v[i + 1]]]);
}

// The way into the room off the lining at height y, at z, on one side.
function inward(side, z, y) {
  const [y0, y1] = y <= WAIST ? [DECK, WAIST] : [WAIST, ROOF];
  const [x0, x1] = [wallAt(z, y0), wallAt(z, y1)];
  const l = Math.hypot(x1 - x0, y1 - y0);
  return [-side * ((y1 - y0) / l), (x1 - x0) / l, 0];
}

// A point on the lining at height y, at z, `out` metres into the room off it.
const onLining = (side, z, y, out = 0) => {
  const n = inward(side, z, y);
  return [side * wallAt(z, y) + n[0] * out, y + n[1] * out, z];
};

// A flat bar on the lining from height y0 to y1 at z: `deep` along the ship, standing `proud` off
// the wall. Gathered into `into`.
function rib(into, side, z, y0, y1, deep, proud) {
  const a = onLining(side, z, y0, proud / 2);
  const b = onLining(side, z, y1, proud / 2);
  const along = [b[0] - a[0], b[1] - a[1], 0];
  const l = Math.hypot(...along);
  block(into, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z], [along, inward(side, z, (y0 + y1) / 2), [0, 0, 1]], [l / 2 + 0.02, proud / 2, deep / 2]);
}

function shell(g, into, M) {
  const walls = bin();
  for (const side of [1, -1]) for (let i = 0; i < STATIONS.length - 1; i += 1) lining(walls, side, STATIONS[i], STATIONS[i + 1]);
  mesh(g, walls, M.wall, 'milano-lounge-lining');

  // The ribs down each side: a heavy flat bar up the lower wall and the upper, with a knee at the
  // waist and a shoe at the floor, carried across the ceiling as a beam (frames 31, 36). The beam
  // over the ladder's hatch is left out there.
  const shaft = LAYOUT.shaft;
  for (const z of RIBS) {
    for (const side of [1, -1]) {
      rib(into.metal, side, z, DECK, WAIST, 0.12, 0.12);
      rib(into.metal, side, z, WAIST, ROOF, 0.12, 0.16);
      block(into.dark, onLining(side, z, WAIST, 0.12), [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.06, 0.1, 0.08]);
      rib(into.dark, side, z, DECK, DECK + 0.25, 0.16, 0.16);
    }
    const half = wallAt(z, ROOF) - 0.05;
    if (z > shaft.z[0] - 0.1 && z < shaft.z[1] + 0.1) {
      for (const side of [1, -1]) cube(into.metal, [side * (half + shaft.half + 0.05) / 2, ROOF - 0.07, z], [half - shaft.half - 0.05, 0.14, 0.1], ['+v']);
    } else {
      cube(into.metal, [0, ROOF - 0.07, z], [2 * half, 0.14, 0.1], ['+v']);
    }
  }

  // The floor out to the lining, its plates in uv metres.
  const rows = LINING.filter(([z]) => z >= STERN && z <= FORE);
  const edge = rows.map(([z]) => [wallAt(z, DECK), z]);
  const floorShape = new THREE.Shape([...edge.map(([x, z]) => new THREE.Vector2(x, -z)), ...edge.slice().reverse().map(([x, z]) => new THREE.Vector2(-x, -z))]);
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(floorShape).rotateX(-Math.PI / 2), M.floor);
  floor.position.y = DECK;
  floor.receiveShadow = true;
  floor.name = 'milano-lounge-floor';
  g.add(floor);
  // A strip of dark plate along the foot of each wall.
  for (const side of [1, -1]) {
    for (let i = 0; i < STATIONS.length - 1; i += 1) {
      const [z0, z1] = [STATIONS[i], STATIONS[i + 1]];
      quad(into.dark, [[side * wallAt(z0, DECK), DECK + 0.003, z0], [side * (wallAt(z0, DECK) - 0.22), DECK + 0.003, z0], [side * (wallAt(z1, DECK) - 0.22), DECK + 0.003, z1], [side * wallAt(z1, DECK), DECK + 0.003, z1]], [0, 1, 0]);
    }
  }

  // The floor grilles lit from below: two each side of the aisle between the drums (frame 30), a
  // pair beside the table's aft end, and one by the hex door.
  const grilles = [[0.42, -2.2], [-0.42, -2.2], [0.42, -3.6], [-0.42, -3.6], [0.95, -0.5], [-0.95, -0.5], [-1.9, 3.9]];
  for (const [x, z] of grilles) {
    const [hw, hd] = [0.24, 0.17];
    quad(into.grille, [[x - hw, DECK + 0.004, z - hd], [x + hw, DECK + 0.004, z - hd], [x + hw, DECK + 0.004, z + hd], [x - hw, DECK + 0.004, z + hd]], [0, 1, 0]);
    for (const [a, b] of [[[x - hw, z - hd], [x + hw, z - hd]], [[x - hw, z + hd], [x + hw, z + hd]], [[x - hw, z - hd], [x - hw, z + hd]], [[x + hw, z - hd], [x + hw, z + hd]]]) rod(into.machinery, [a[0], DECK + 0.01, a[1]], [b[0], DECK + 0.01, b[1]], 0.035);
  }

  // The ceiling, its grating in uv metres, with the hatch over the ladder cut out of it (ways.js
  // builds the shaft above).
  const top = rows.map(([z]) => [wallAt(z, ROOF), z]);
  const ceilingShape = new THREE.Shape([...top.map(([x, z]) => new THREE.Vector2(x, z)), ...top.slice().reverse().map(([x, z]) => new THREE.Vector2(-x, z))]);
  const [s0, s1] = shaft.z;
  const h = shaft.half;
  ceilingShape.holes.push(new THREE.Path([new THREE.Vector2(-h, s0), new THREE.Vector2(h, s0), new THREE.Vector2(h, s1), new THREE.Vector2(-h, s1)]));
  const ceiling = new THREE.Mesh(new THREE.ShapeGeometry(ceilingShape).rotateX(Math.PI / 2), M.ceiling);
  ceiling.position.y = ROOF;
  ceiling.name = 'milano-lounge-ceiling';
  g.add(ceiling);

  // The aft wall, the lining's ring at the stern, with the window cut out of it.
  const ring = [[-wallAt(STERN, DECK), DECK], [wallAt(STERN, DECK), DECK], [wallAt(STERN, WAIST), WAIST], [wallAt(STERN, ROOF), ROOF], [-wallAt(STERN, ROOF), ROOF], [-wallAt(STERN, WAIST), WAIST]];
  const aftShape = new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, y)));
  aftShape.holes.push(new THREE.Path(OUTLINE.map(([x, y]) => new THREE.Vector2(x, y))));
  const aftGeometry = new THREE.ShapeGeometry(aftShape);
  const uv = aftGeometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / 0.8, uv.getY(i) - DECK);
  const aft = new THREE.Mesh(aftGeometry, M.wall);
  aft.position.z = AFT;
  aft.name = 'milano-lounge-aft-wall';
  g.add(aft);
}

///////////////
// The drums
///////////////

// Revolve the housing in one skin. The recessed ribs have chamfered shoulders, and the
// fitted platter steps inward toward the white grille instead of sitting flat on the rim.
function barrel(profile, sides = 56) {
  return new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), sides);
}

function drums(g, into, M) {
  const [z0, z1] = DRUM.z;
  const { r, y, grille } = DRUM;
  const rings = [z0 + 0.12, z0 + 0.58, z0 + 1.09, z0 + 1.62, z0 + 2.14];
  const housing = [[r * 0.91, z0]];
  for (const z of rings) housing.push([r - 0.052, z - 0.062], [r + 0.02, z - 0.027], [r + 0.02, z + 0.025], [r - 0.052, z + 0.075]);
  housing.push([r - 0.052, z1 - 0.22], [r + 0.078, z1 - 0.15], [r + 0.078, z1 - 0.035], [r, z1]);
  const facing = [Math.PI / 2, 0, 0];
  const platter = std('#FFFFFF', { rough: 0.58, metal: 0.19, flat: false });
  platter.map = canvasTex(1024, 1024, drumFace);
  platter.normalMap = relief(platter.map.image, { strength: 2 });
  worn(platter, { ...BRUSHED, tint: '#DDE6F0', fill: 14, chips: 0.015, mirror: 0.5 });
  const litCore = lit('#FFFFFF');
  litCore.map = canvasTex(512, 512, drumGrille);
  const faces = bin();
  const cores = bin();
  for (const side of [1, -1]) {
    const x = side * DRUM.x;
    put(into.drum, barrel(housing), [x, y, 0], facing);
    const dish = barrel([
      [r, z1], [r * 0.93, z1 + 0.028], [r * 0.82, z1 + 0.015], [r * 0.79, z1 - 0.014],
      [r * 0.69, z1 - 0.035], [r * 0.56, z1 - 0.060], [grille + 0.033, z1 - 0.091],
    ], 64);
    const uv = dish.attributes.uv;
    const p = dish.attributes.position;
    for (let i = 0; i < p.count; i += 1) uv.setXY(i, 0.5 + p.getX(i) / (2 * r), 0.5 - p.getZ(i) / (2 * r));
    put(faces, dish, [x, y, 0], facing);
    put(into.dark, barrel([[grille + 0.033, z1 - 0.091], [grille - 0.014, z1 - 0.122],
      [grille - 0.014, z1 - 0.162]], 56), [x, y, 0], facing);
    put(cores, new THREE.CircleGeometry(grille - 0.013, 56), [x, y, z1 - 0.160]);
    put(into.chrome, new THREE.TorusGeometry(grille + 0.016, 0.011, 8, 56), [x, y, z1 - 0.093]);

    for (const z of [rings[0], rings[2], rings[4]]) {
      for (let i = 0; i < 4; i += 1) {
        const a = 0.40 + i * TAU / 6;
        const clamp = [x + Math.cos(a) * (r + 0.025), y + Math.sin(a) * (r + 0.025), z];
        put(into.machinery, roundedBox(0.094, 0.035, 0.13, 0.01), clamp, [0, 0, a - Math.PI / 2]);
      }
    }
    if (side < 0) {
      for (const angle of [0.65, 0.84, 1.03, 2.15, 2.34]) {
        const at = [x + (r + 0.029) * Math.cos(angle), y + (r + 0.029) * Math.sin(angle), z1 - 0.08];
        const tangent = [-Math.sin(angle), Math.cos(angle), 0];
        block(into.pale, at, [tangent, [Math.cos(angle), Math.sin(angle), 0], [0, 0, 1]], [0.043, 0.006, 0.029]);
      }
    }
    for (const z of [z1 - 0.43, z0 + 0.43]) {
      soft(into.dark, [x, DECK + 0.09, z], [1.15, 0.18, 0.33], 0.03, 1);
      soft(into.metal, [x, y + r + 0.024, z], [0.64, 0.11, 0.38], 0.028, 1);
      put(into.machinery, turned(0.11, 0.15, 0.09, 28, 0.012), [x, y + r + 0.106, z]);
      cube(into.dark, [x + side * 0.22, y + r + 0.082, z], [0.13, 0.10, 0.28]);
      pipe(into.chrome, [x + side * 0.28, y + r + 0.15, z - 0.11], [x + side * 0.51, ROOF - 0.22, z - 0.05], 0.027, 7);
      girder(into, [x + side * 0.25, y + r + 0.076, z], onLining(side, z - 0.38, ROOF - 0.22, 0.02), 0.13, 0.14);
    }
    const manifold = [x + side * 0.72, DECK + 0.34, z1 - 0.3];
    put(into.metal, turned(0.155, 0.18, 0.33, 32, 0.016), manifold);
    put(into.machinery, turned(0.174, 0.174, 0.032, 32), [manifold[0], manifold[1] + 0.14, manifold[2]]);
    pipe(into.chrome, manifold, [x + side * 0.39, y - 0.28, z1 - 0.56], 0.038, 8);
  }
  mesh(g, faces, platter, 'milano-drum-platters');
  mesh(g, cores, litCore, 'milano-drum-grilles');
}

// A heavy slanted girder from `a` to `b`, `wide` across and `deep` down, with a row of lightening
// holes along both sides (frame 32).
function girder(into, a, b, wide, deep) {
  const along = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(...along);
  const u = along.map((d) => d / l);
  const side = new THREE.Vector3(...u).cross(new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(side, new THREE.Vector3(...u)).normalize();
  const mid = [0, 1, 2].map((d) => (a[d] + b[d]) / 2);
  block(into.pale, mid, [u, side.toArray(), up.toArray()], [l / 2, wide / 2, deep / 2]);
  const slots = Math.min(4, Math.floor(l / 0.19));
  for (let i = 1; i <= slots; i += 1) {
    for (const s of [1, -1]) {
      // A round hole, dark within, its lip rolled.
      const out = side.clone().multiplyScalar(s);
      const at = (off) => [0, 1, 2].map((d) => a[d] + (along[d] * i) / (slots + 1) + out.getComponent(d) * (wide / 2 + off));
      const r = Math.min(0.046, deep * 0.28);
      const lip = barrel([[r, 0], [r - 0.004, 0.005], [r - 0.011, 0.001]], 16);
      put(into.pale, lip.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out)), at(0));
      put(into.hole, new THREE.CircleGeometry(r - 0.01, 16).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), out)), at(0.0015));
    }
  }
}

///////////////
// The ring frame
///////////////

// Successive circular crowns bend aft into the drum saddles. Lower legs flare around
// the machinery. From the table either grille has a direct sightline between the supports.
function ringFrameAt(g, into, M) {
  const ring = bin();
  for (const [z, radius, band, saddle] of [[RING + 0.08, 1.92, 0.24, -0.93], [RING - 0.80, 1.74, 0.15, -0.51]]) {
    const y = ROOF - radius - 0.14;
    const steps = 24;
    const fine = 3;
    const point = (r, a, dz) => {
      const flare = 0.42 * Math.sin(a) ** 5;
      const sweep = saddle * Math.sin(a) ** 2;
      return [r * Math.sin(a) + flare, y + r * Math.cos(a), z + sweep + dz];
    };
    // Its section at angle a, from the inner face round by the front, every edge eased; what each
    // face of it is painted, and where across the plate's drawing it lies.
    const ease = 0.018;
    const lean = (0.049 * ease) / band;
    const section = (a) => [[0, ease - 0.076], [0, 0.064 - ease], [ease, 0.064 - lean], [band - ease, 0.015 + lean],
      [band, 0.015 - ease], [band, ease - 0.125], [band - ease, lean - 0.125], [ease, -0.076 - lean]].map(([out, dz]) => point(radius + out, a, dz));
    const faces = [[into.dark, 0, 1], [ring, 0, 0.05], [ring, 0.05, 0.95], [ring, 0.95, 1], [into.metal, 0, 1], [ring, 1, 0.95], [ring, 0.95, 0.05], [ring, 0.05, 0]];
    const skin = bin();
    for (let i = 0; i < steps * fine; i += 1) {
      const [p, q] = [i, i + 1].map((k) => section(-1.05 + (2.10 * k) / (steps * fine)));
      const hub = [0, 1, 2].map((dim) => [...p, ...q].reduce((sum, at) => sum + at[dim], 0) / 16);
      const u = (i % fine) / fine;
      faces.forEach(([, v0, v1], k) => {
        const n = (k + 1) % faces.length;
        const corners = [p[k], q[k], q[n], p[n]];
        const away = hub.map((middle, dim) => corners.reduce((sum, at) => sum + at[dim], 0) / 4 - middle);
        quad(skin, corners, away, [[u, v0], [u + 1 / fine, v0], [u + 1 / fine, v1], [u, v1]]);
      });
    }
    const { normal } = smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(skin.position, 3)), 0.9).attributes;
    for (let i = 0; i < skin.uv.length / 12; i += 1) {
      const [to] = faces[i % faces.length];
      to.position.push(...skin.position.slice(i * 18, i * 18 + 18));
      to.normal.push(...normal.array.slice(i * 18, i * 18 + 18));
      to.uv.push(...skin.uv.slice(i * 12, i * 12 + 12));
    }
    for (let i = 0; i < steps; i += 1) {
      const a = -1.05 + 2.10 * i / steps;
      const b = -1.05 + 2.10 * (i + 1) / steps;
      if (i % 4 === 1) {
        const p = point(radius + band * 0.38, (a + b) / 2, 0.05);
        cube(into.machinery, p, [0.075, 0.048, 0.035]);
        cube(into.lamp, [p[0], p[1], p[2] + 0.019], [0.046, 0.022, 0.006]);
      }
    }
    for (const side of [-1, 1]) {
      const a = point(radius + band * 0.46, side * 1.05, -0.07);
      const b = [side * (DRUM.x + 0.69), DECK + 0.15, a[2] - 0.42];
      girder(into, a, b, 0.17, 0.22);
      soft(into.dark, b, [0.34, 0.30, 0.37], 0.035, 1);
    }
  }
  mesh(g, ring, M.ring, 'milano-ring');
  const x = 2.34;
  const y = 3.91;
  const z = RING - 0.66;
  cube(into.dark, [x, y, z], [0.16, 0.28, 0.065]);
  sign(g, 0.14, 0.22, switchPanel([[0.3, 0.16, LAMP.green], [0.55, 0.16, LAMP.red], [0.75, 0.3, LAMP.amber]]), { x, y, z: z + 0.034, ppm: 400 });
}

///////////////
// The window of triangles
///////////////

// Each pane has its own stepped metal reveal. The inner gasket follows the pane across
// the folded surface so the bars narrow into joints rather than crossing like flat straps.
function reveal(points, inset, lift) {
  const centre = points[0].map((_, dim) => points.reduce((sum, p) => sum + p[dim], 0) / points.length);
  return points.map((p) => {
    const run = Math.hypot(p[0] - centre[0], p[1] - centre[1]);
    const inner = blend(p, centre, inset / run);
    return [inner[0], inner[1], AFT + inner[2] + lift];
  });
}

function rims(into, outer, inner) {
  for (let i = 0; i < outer.length; i += 1) {
    const next = (i + 1) % outer.length;
    quad(into, [outer[i], outer[next], inner[next], inner[i]], [0, 0, 1]);
  }
}

function windowAft(g, own, into) {
  const mark = part(g, 'milano-window', [0, (WY0 + WY1) / 2, AFT]);
  own.window = [];
  const views = [[25, 12, -11.2, -0.42], [9.3, 4.6, -4.2, 0.46], [4.8, 2.28, -1.12, -0.26]];
  for (const [layer, [width, high, depth, offset]] of views.entries()) {
    const view = lit('#FFFFFF');
    view.map = canvasTex(1024, 512, skyline(layer));
    view.transparent = layer > 0;
    view.alphaTest = layer > 0 ? 0.12 : 0;
    const vista = new THREE.Mesh(new THREE.PlaneGeometry(width, high), view);
    vista.position.set(offset, -0.24 - layer * 0.13, depth);
    mark.add(vista);
    own.window.push(view);
  }

  const clear = bin();
  const glazing = [];
  for (const [i, pane] of AFT_WINDOW.panes.entries()) {
    const points = pane.map((j) => WINDOW_JOINTS[j]);
    const seams = reveal(points, 0, 0.073);
    const width = [0.042, 0.057, 0.055, 0.068, 0.046, 0.044, 0.054, 0.061, 0.047, 0.054][i];
    const bevel = reveal(points, width, 0.073);
    const edge = reveal(points, width + 0.019, 0.017);
    const seat = reveal(points, width + 0.031, 0.012);
    rims(into.machinery, seams, bevel);
    rims(into[i === 1 || i === 3 || i === 7 ? 'metal' : 'pale'], bevel, edge);
    rims(into.dark, edge, seat);
    if (i === AFT_WINDOW.insert) {
      const inset = reveal(points, 0.113, 0.008);
      rims(into.machinery, seat, inset);
      tri(into.metal, ...inset, [0, 0, 1]);
      for (const [x, y, z] of reveal(points, 0.136, 0.017)) {
        put(into.chrome, new THREE.CylinderGeometry(0.011, 0.012, 0.005, 6), [x, y, z], [Math.PI / 2, 0, 0]);
      }
    } else {
      tri(clear, ...seat, [0, 0, 1]);
      const tint = new THREE.Color(['#E0D0B3', '#B2C5CF', '#DED8C9', '#CAD6DD', '#A7BAC8'][i % 5]);
      for (let j = 0; j < 3; j += 1) glazing.push(tint.r, tint.g, tint.b);
    }
  }

  const glass = std('#8B9DAA', { opacity: 0.17, rough: 0.26, metal: 0.08, flat: false });
  glass.vertexColors = true;
  glass.depthWrite = false;
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 sight = normalize(vViewPosition);
      float reflectance = pow(1.0 - max(dot(sight, normal), 0.0), 2.6);
      vec3 reflected = reflect(-sight, normal);
      float strip = smoothstep(0.57, 0.83, dot(reflected, normalize(vec3(-0.43, 0.79, 0.45))));
      outgoingLight += diffuseColor.rgb * (0.09 + 0.28 * strip);
      diffuseColor.a += reflectance * 0.35 + strip * 0.12;
      #include <opaque_fragment>`);
  };
  const panes = mesh(g, clear, glass, 'milano-window-panes');
  panes.geometry.setAttribute('color', new THREE.Float32BufferAttribute(glazing, 3));
  for (const [i, radius] of [[1, 0.070], [4, 0.093], [5, 0.080]]) {
    const [x, y, depth] = WINDOW_JOINTS[i];
    put(into.metal, turned(radius, radius * 0.82, 0.040, 28, 0.01),
      [x, y, AFT + depth + 0.071], [Math.PI / 2, 0, 0]);
    for (const offset of [-0.30, 0.30]) {
      put(into.chrome, new THREE.CylinderGeometry(0.012, 0.014, 0.009, 6),
        [x + radius * offset, y + 0.012, AFT + depth + 0.092], [Math.PI / 2, 0, 0]);
    }
  }

  const perimeter = OUTLINE.map(([x, y]) => [x, y, AFT + 0.092]);
  const flange = OUTLINE.map(([x, y]) => [x * 1.076, 3.5 + (y - 3.5) * 1.105, AFT + 0.025]);
  const crown = OUTLINE.map(([x, y]) => [x * 1.033, 3.5 + (y - 3.5) * 1.047, AFT + 0.105]);
  rims(into.dark, flange, crown);
  rims(into.metal, crown, perimeter);
  for (let i = 0; i < perimeter.length; i += 1) {
    const next = (i + 1) % perimeter.length;
    for (const t of [0.22, 0.73]) {
      const at = blend(crown[i], crown[next], t);
      put(into.chrome, new THREE.CylinderGeometry(0.012, 0.014, 0.008, 6), at, [Math.PI / 2, 0, 0]);
    }
  }
}

///////////////
// The table and its clutter
///////////////

// Rounded table section, starting at the forward edge and running clockwise.
function tabletop(inset, y) {
  const a = TABLE.half[0] - inset;
  const b = TABLE.half[1] - inset;
  const c = 0.11;
  // Each corner turned in six, from the one to port at the forward end.
  return [[1, 1, 0], [1, -1, 1], [-1, -1, 2], [-1, 1, 3]].flatMap(([sx, sz, quarter]) => Array.from({ length: 7 }, (_, i) => {
    const turn = (quarter + i / 6) * (Math.PI / 2);
    return [sx * (a - c) + c * Math.sin(turn), y, TABLE.at[1] + sz * (b - c) + c * Math.cos(turn)];
  }));
}

function tableEdging(into, outer, inner) {
  outer.forEach((p, i) => {
    const j = (i + 1) % outer.length;
    const q = outer[j];
    const facing = [(p[0] + q[0]) / 2, p[1] - inner[i][1], (p[2] + q[2]) / 2 - TABLE.at[1]];
    // The light runs round the corners: each end of the strip faces the way the edge does there.
    const away = [i, j].map((k) => {
      const quarter = Math.floor(k / 7);
      const turn = (quarter + (k % 7) / 6) * (Math.PI / 2);
      const [out, along] = [Math.sin(turn), Math.cos(turn)];
      const run = (outer[k][0] - inner[k][0]) * out + (outer[k][2] - inner[k][2]) * along;
      const drop = outer[k][1] - inner[k][1];
      const long = Math.hypot(run, drop) || 1;
      const n = [(out * -drop) / long, run / long, (along * -drop) / long];
      return n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] < 0 ? n.map((d) => -d) : n;
    });
    quad(into, [p, q, inner[j], inner[i]], facing, undefined, [away[0], away[1], away[1], away[0]]);
  });
}

// The glass and its rounded metal trim sit over a shallow sloped apron and a single
// braced pedestal. Offset the switches, cups and lamp from the clear traffic on both sides.
function table(g, own, into) {
  const [hw, hz] = TABLE.half;
  const [, z] = TABLE.at;
  const top = TABLE.top;
  const panelTop = tabletop(0.054, top);
  const sheet = new THREE.ShapeGeometry(new THREE.Shape(panelTop.map(([x, , at]) => new THREE.Vector2(x, -at + z))));
  const uv = sheet.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5 + uv.getX(i) / (2 * (hw - 0.054)), 0.5 + uv.getY(i) / (2 * (hz - 0.054)));
  sheet.rotateX(-Math.PI / 2);
  const enamel = basic('#FFFFFF', { opacity: 0.53, depthWrite: false });
  enamel.map = canvasTex(384, 896, tableGlass);
  const light = new THREE.Mesh(sheet, enamel);
  light.position.set(0, top - 0.042, z);
  light.name = 'milano-table-inlay';
  g.add(light);
  const polished = std('#619E96', { rough: 0.14, metal: 0.09, opacity: 0.26, flat: false });
  polished.depthWrite = false;
  const glass = new THREE.Mesh(sheet, polished);
  glass.position.set(0, top, z);
  glass.name = 'milano-table-glass';
  g.add(glass);
  light.renderOrder = 1;
  glass.renderOrder = 2;
  const bevel = tabletop(0.037, top - 0.016);
  const edge = tabletop(0.035, top - 0.066);
  tableEdging(into.ice, panelTop, bevel);
  tableEdging(into.glaze, bevel, edge);
  tableEdging(into.ice, edge, tabletop(0.061, top - 0.075));

  const topRim = tabletop(0.010, top - 0.070);
  const lip = tabletop(0, top - 0.088);
  const bottom = tabletop(0.008, top - 0.119);
  const inner = tabletop(0.059, top - 0.076);
  tableEdging(into.chrome, topRim, inner);
  tableEdging(into.machinery, topRim, lip);
  tableEdging(into.metal, lip, bottom);
  tableEdging(into.dark, bottom, tabletop(0.092, top - 0.153));
  for (const side of [-1, 1]) {
    for (const at of [-0.69, -0.24, 0.40, 0.74]) {
      cube(into.warm, [side * (hw + 0.001), top - 0.101, z + at], [0.004, 0.011, 0.21]);
    }
    cube(into.warm, [0, top - 0.101, z + side * (hz + 0.001)], [0.45, 0.011, 0.004]);
  }
  cube(into.machinery, [0, top - 0.11, z], [0.72, 0.05, 0.28]);
  put(into.metal, turned(0.23, 0.28, 0.05, 40, 0.014), [0, DECK + 0.026, z]);
  put(into.machinery, turned(0.090, 0.115, top - DECK - 0.16, 32), [0, (DECK + top - 0.16) / 2 + 0.035, z]);
  put(into.dark, turned(0.14, 0.135, 0.09, 32, 0.014), [0, top - 0.19, z]);
  for (const side of [-1, 1]) {
    quad(into.metal, [[0, DECK + 0.07, z + side * 0.24], [0, top - 0.151, z + side * 0.79],
      [0, top - 0.145, z + side * 0.15], [0, DECK + 0.07, z + side * 0.08]], [side, 0, 0]);
    rod(into.machinery, [0, DECK + 0.07, z + side * 0.24], [0, top - 0.151, z + side * 0.79], 0.038);
  }

  // The clutter: cups, plates with food, the tablet, papers, tools, a gadget.
  const on = top + 0.005;
  for (const [x, z, r, hh] of [[0.22, 1.25, 0.036, 0.11], [-0.28, 1.7, 0.036, 0.11], [0.12, 2.75, 0.04, 0.1], [-0.18, 2.95, 0.03, 0.09]]) {
    put(into.white, new THREE.CylinderGeometry(r, r * 0.78, hh, 24, 1, true), [x, on + hh / 2, z]);
    put(into.chrome, new THREE.TorusGeometry(r - 0.002, 0.0032, 6, 24), [x, on + hh, z], [Math.PI / 2, 0, 0]);
    put(into.black, new THREE.CircleGeometry(r * 0.91, 24), [x, on + hh * 0.8, z], [-Math.PI / 2, 0, 0]);
  }
  put(into.chrome, new THREE.CylinderGeometry(0.04, 0.036, 0.13, 24, 1, true), [0.3, on + 0.065, 2.35]);
  put(into.chrome, new THREE.TorusGeometry(0.031, 0.008, 8, 18, Math.PI * 1.35), [0.34, on + 0.078, 2.35], [0, 0, -2.1]);
  put(into.dark, new THREE.CircleGeometry(0.035, 24), [0.3, on + 0.095, 2.35], [-Math.PI / 2, 0, 0]);
  for (const [x, z] of [[-0.15, 1.15], [0.2, 2.05]]) {
    put(into.white, turned(0.11, 0.08, 0.018, 32), [x, on + 0.009, z]);
    for (let k = 0; k < 3; k += 1) put(into.cushion, new THREE.SphereGeometry(0.03, 12, 8), [x + 0.04 * Math.cos(k * 2.1), on + 0.022, z + 0.04 * Math.sin(k * 2.1)], [0, 0, 0], [1, 0.4, 0.8]);
  }
  // A wrench and a screwdriver.
  rod(into.chrome, [-0.3, on + 0.008, 2.3], [-0.12, on + 0.008, 2.42], 0.016);
  cube(into.chrome, [-0.31, on + 0.008, 2.29], [0.05, 0.016, 0.04]);
  rod(into.red, [0.05, on + 0.012, 1.45], [0.13, on + 0.012, 1.5], 0.024);
  rod(into.chrome, [0.13, on + 0.008, 1.5], [0.23, on + 0.008, 1.56], 0.008);
  // A gadget with a lit strip, as in the middle of the table in 30.
  soft(into.dark, [0.05, on + 0.04, 1.95], [0.18, 0.08, 0.12], 0.016, 1);
  cube(into.amber, [0.05, on + 0.06, 1.889], [0.12, 0.02, 0.003]);
  // The tablet, its screen lit.
  cube(into.black, [-0.2, on + 0.008, 2.55], [0.2, 0.014, 0.27]);
  const tablet = sign(g, 0.17, 0.24, tabletFace, { x: -0.2, y: on + 0.016, z: 2.55, rx: -Math.PI / 2, ppm: 400 });
  tablet.rotation.z = 0.05;
  // Papers.
  for (const [x, z, turn] of [[0.15, 1.6, 0.3], [-0.22, 2.15, -0.5]]) panel(g, 0.21, 0.29, paper, [x, on + 0.003, z], 0, { ppm: 200 }).rotation.set(-Math.PI / 2, 0, turn);
  // The lamp on a post at the table's far end (frame 35): a foot, an upright with a bend and a lamp
  // head lit beneath.
  const [lx, lz] = [0.3, 2.95];
  put(into.dark, turned(0.06, 0.07, 0.03, 28), [lx, on + 0.015, lz]);
  bent(into.chrome, [[lx, on + 0.03, lz], [lx, on + 0.36, lz], [lx - 0.06, on + 0.44, lz - 0.02], [lx - 0.06, on + 0.5, lz - 0.02]], 0.012);
  put(into.machinery, turned(0.026, 0.054, 0.038, 24), [lx - 0.06, on + 0.51, lz - 0.02]);
  put(into.warm, new THREE.CylinderGeometry(0.043, 0.043, 0.012, 24), [lx - 0.06, on + 0.49, lz - 0.02]);
  put(into.chrome, new THREE.TorusGeometry(0.047, 0.005, 8, 24), [lx - 0.06, on + 0.488, lz - 0.02], [Math.PI / 2, 0, 0]);
  for (const k of [0.12, 0.22]) cube(into.machinery, [lx, on + k, lz], [0.035, 0.025, 0.035]);

  // The puzzle cube, toward the near end.
  own.cube = puzzle(g, [0.22, on, 1.55]);
}

///////////////
// The chairs
///////////////

// A padded leather roll with a hollow seam at each end and the sheen running along
// the crown. The same profile is turned upright under the seat and along the bench.
function bolster(into, at, length, radius, thickness, turn = [0, 0, Math.PI / 2]) {
  const end = length / 2;
  const half = [[0, end], [radius * 0.62, end], [radius * 0.88, end - 0.007], [radius, end - 0.028]];
  const shape = barrel([...half.map(([r, y]) => [r, -y]), ...half.reverse()], 18);
  put(into, shape, at, turn, [thickness, 1, 1]);
}

function chair(tall = 0.66) {
  const c = fresh();
  put(c.machinery, turned(0.165, 0.205, 0.053, 36, 0.012), [0, 0.028, 0]);
  put(c.dark, turned(0.075, 0.106, 0.053, 28, 0.01), [0, 0.080, 0]);
  pipe(c.chrome, [0, 0.09, 0], [0, SEAT - 0.068, 0], 0.036, 9);
  soft(c.machinery, [0, SEAT - 0.066, 0], [0.45, 0.045, 0.40], 0.016, 1);
  soft(c.roll, [0, SEAT - 0.021, 0.01], [0.43, 0.065, 0.40], 0.03);
  for (const z of [-0.112, 0.018, 0.148]) bolster(c.cushion, [0, SEAT + 0.003, z], 0.44, 0.071, 0.53);
  for (const s of [-1, 1]) {
    rod(c.machinery, [s * 0.225, SEAT - 0.068, 0.13], [s * 0.225, SEAT + 0.10, -0.228], 0.031);
    pipe(c.chrome, [s * 0.223, SEAT - 0.04, -0.175], [s * 0.205, SEAT + tall * 0.82, -0.255], 0.018, 6);
    pipe(c.machinery, [s * 0.225, SEAT + 0.51, -0.245], [s * 0.124, SEAT + tall, -0.283], 0.013, 6);
  }
  const back = tall - 0.11;
  for (let i = 0; i < 5; i += 1) {
    const p = (i + 0.5) / 5;
    bolster(i % 2 ? c.roll : c.cushion, [0, SEAT + back * p, -0.185 - p * 0.070], 0.42 - 0.043 * p, back * 0.107, 0.93);
  }
  rod(c.dark, [-0.20, SEAT + 0.31, -0.255], [0.20, SEAT + 0.31, -0.255], 0.041);
  bolster(c.roll, [0, SEAT + tall, -0.27], 0.25, 0.061, 0.80);
  return c;
}

function chairs(into) {
  for (const [x, z] of LAYOUT.chairs) {
    const yaw = Math.atan2(-x, (TABLE.at[1] - z) * 0.70);
    setDown(into, chair(), [x - 0.030 * Math.sign(x), DECK, z], yaw);
  }
}

///////////////
// The holo screen
///////////////

// The caller is a transmission on the glass. The background and scan lines show through it.
function caller(pen, w, h) {
  pen.save();
  pen.translate(w * 0.49, h * 0.48);
  pen.scale(h, h);
  const signal = pen.createLinearGradient(-0.36, -0.4, 0.27, 0.43);
  signal.addColorStop(0, 'rgba(169, 211, 245, 0.83)');
  signal.addColorStop(0.62, 'rgba(92, 144, 198, 0.62)');
  signal.addColorStop(1, 'rgba(57, 85, 134, 0.13)');
  pen.beginPath();
  pen.moveTo(-0.33, 0.43);
  pen.quadraticCurveTo(-0.29, 0.29, -0.16, 0.24);
  pen.lineTo(-0.086, 0.189);
  pen.lineTo(-0.09, 0.115);
  pen.quadraticCurveTo(-0.174, 0.046, -0.165, -0.118);
  pen.quadraticCurveTo(-0.173, -0.324, -0.015, -0.34);
  pen.quadraticCurveTo(0.139, -0.348, 0.15, -0.158);
  pen.quadraticCurveTo(0.174, 0.016, 0.091, 0.126);
  pen.lineTo(0.09, 0.222);
  pen.quadraticCurveTo(0.298, 0.268, 0.337, 0.43);
  pen.closePath();
  pen.fillStyle = signal;
  pen.fill();
  pen.strokeStyle = 'rgba(166, 216, 253, 0.56)';
  pen.lineWidth = 0.004;
  pen.stroke();
  pen.clip();
  pen.fillStyle = 'rgba(24, 41, 76, 0.55)';
  pen.beginPath();
  pen.moveTo(-0.132, -0.095);
  pen.quadraticCurveTo(-0.084, -0.116, -0.028, -0.077);
  pen.lineTo(-0.055, -0.047);
  pen.lineTo(-0.121, -0.064);
  pen.closePath();
  pen.moveTo(0.022, -0.082);
  pen.quadraticCurveTo(0.078, -0.119, 0.13, -0.094);
  pen.lineTo(0.115, -0.064);
  pen.lineTo(0.037, -0.052);
  pen.closePath();
  pen.fill();
  pen.beginPath();
  pen.moveTo(-0.012, -0.057);
  pen.lineTo(-0.034, 0.024);
  pen.lineTo(0.026, 0.039);
  pen.moveTo(-0.056, 0.087);
  pen.quadraticCurveTo(-0.006, 0.068, 0.060, 0.091);
  pen.moveTo(-0.155, 0.244);
  pen.lineTo(-0.074, 0.325);
  pen.lineTo(0.086, 0.239);
  pen.stroke();
  for (let y = -0.34; y < 0.43; y += 0.017) {
    pen.fillStyle = 'rgba(28, 49, 88, 0.25)';
    pen.fillRect(-0.34, y, 0.68, 0.004);
  }
  pen.restore();
}

function communications(pen, w, h) {
  pen.fillStyle = 'rgba(47, 24, 34, 0.75)';
  pen.fillRect(0, 0, w, h);
  caller(pen, w, h);
  for (let i = 0; i < 5; i += 1) {
    const y = h * (0.15 + 0.176 * i);
    pen.strokeStyle = i === 0 ? '#A2C3D6' : '#AD6C56';
    pen.lineWidth = 2.25;
    pen.beginPath();
    pen.arc(w * 0.065, y, h * 0.045, 0, TAU * (i === 0 ? 1.0 : 0.84));
    pen.stroke();
    pen.fillStyle = i === 0 ? '#C3DEE7' : '#8B5F51';
    dot(pen, w * 0.065, y, h * 0.014);
  }
  pen.strokeStyle = '#B4D9EB';
  pen.lineWidth = 2.3;
  pen.beginPath();
  for (let i = 0; i <= 130; i += 1) {
    const t = i / 130;
    const carrier = Math.sin(i * 1.59) * 0.7 + Math.sin(i * 0.53) * 0.3;
    const amplitude = 0.009 + 0.035 * Math.sin(t * TAU * 2.2) ** 4;
    const x = w * (0.15 + 0.18 * t);
    const y = h * (0.72 + amplitude * carrier);
    if (i === 0) pen.moveTo(x, y);
    else pen.lineTo(x, y);
  }
  pen.stroke();
  for (let i = 0; i < 9; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      pen.fillStyle = i > j + 4 ? 'rgba(198, 132, 96, 0.25)' : '#B78468';
      pen.fillRect(w * (0.86 + j * 0.029), h * (0.76 - i * 0.065), w * 0.018, h * 0.045);
    }
  }
  for (const [word, x, y, size] of [['COMMS  /  03', 0.14, 0.13, 0.4], ['CARRIER LOCKED', 0.14, 0.91, 0.42], ['RX', 0.87, 0.13, 0.1]]) {
    text(pen, word, w * x, h * y, { font: fitFont(pen, word, w * size, h * 0.059, FACE, 600), color: '#D9B6A7' });
  }
}

function screen(g, own, into) {
  const [x, y, z] = SCREEN.at;
  const [hw, hh] = [SCREEN.w / 2, SCREEN.h / 2];
  const root = part(g, 'milano-holo-screen', [x, y, z]);
  root.rotation.y = Math.PI - 0.21;
  const options = { ppm: 420, transparent: true, double: true, fog: false };
  const map = sign(root, SCREEN.w, SCREEN.h, holoFace, options);
  const comms = sign(root, SCREEN.w, SCREEN.h, communications, options);
  comms.visible = false;
  own.holo = { faces: [map, comms] };

  const local = fresh();
  const radius = 0.046;
  const frame = [];
  for (const [a, b, start] of [[hw, hh, 0], [-hw, hh, Math.PI / 2], [-hw, -hh, Math.PI], [hw, -hh, Math.PI * 1.5]]) {
    for (let i = 0; i <= 6; i += 1) {
      const angle = start + i * Math.PI / 12;
      frame.push([a - Math.sign(a) * radius + radius * Math.cos(angle),
        b - Math.sign(b) * radius + radius * Math.sin(angle)]);
    }
  }
  frame.forEach(([a, b], i) => {
    const [c, d] = frame[(i + 1) % frame.length];
    rod(local.red, [a, b, 0], [c, d, 0], 0.021);
    rod(local.trace, [a, b, 0.011], [c, d, 0.011], 0.0055);
  });
  for (const s of [-1, 1]) {
    const edge = s * (hw - 0.08);
    pipe(local.chrome, [edge, hh, 0], [edge, ROOF - y, -0.035], 0.014, 7);
    cube(local.metal, [edge, ROOF - y - 0.034, -0.035], [0.11, 0.068, 0.11]);
    cube(local.machinery, [edge, hh + 0.020, 0], [0.065, 0.04, 0.045]);
    cube(local.ice, [edge, hh + 0.020, 0.023], [0.040, 0.010, 0.003]);
  }
  setDown(into, local, [x, y, z], root.rotation.y);
  // The switch panel on the forward wall's lounge face, under the screen.
  const [px, py] = [-0.78, DECK + 1.05];
  soft(into.dark, [px, py, NEAR - 0.02], [0.26, 0.56, 0.04], 0.014, 1);
  sign(g, 0.22, 0.5, switchPanel([[0.3, 0.12, LAMP.red], [0.7, 0.12, LAMP.red], [0.5, 0.26, LAMP.orange]], 2), { x: px, y: py, z: NEAR - 0.041, ry: Math.PI, ppm: 400 });
  for (const [dx, dy, key] of [[-0.05, 0.19, 'redLamp'], [0.05, 0.19, 'redLamp'], [0, 0.12, 'orangeLamp']]) cube(into[key], [px + dx, py + dy, NEAR - 0.045], [0.03, 0.03, 0.01]);
}

///////////////
// The bench and its stair
///////////////

// The starboard bench has separate seat sections and stitched back rolls, held between
// curved end brackets. The toe recess breaks up the large case below the upholstery.
function bench(into) {
  const [x, z] = BENCH.at;
  const [hx, hz] = BENCH.half;
  const seat = DECK + 0.45;
  cube(into.dark, [x - 0.046, DECK + 0.19, z], [2 * hx - 0.13, 0.38, 2 * hz - 0.085]);
  soft(into.metal, [x - 0.034, DECK + 0.24, z], [2 * hx - 0.09, 0.22, 2 * hz], 0.03);
  soft(into.machinery, [x - 0.013, seat - 0.070, z], [2 * hx, 0.062, 2 * hz], 0.022);
  const backX = x - hx + 0.105;
  soft(into.dark, [backX - 0.055, seat + 0.245, z], [0.075, 0.53, 2 * hz - 0.08], 0.03);
  for (const offset of [-0.49, 0, 0.49]) {
    soft(into.roll, [x - 0.022, seat - 0.028, z + offset], [0.55, 0.09, 0.485], 0.036);
    for (const shift of [-0.17, 0, 0.17]) {
      bolster(into.cushion, [x + shift - 0.025, seat - 0.036, z + offset], 0.484, 0.092, 0.71, [Math.PI / 2, 0, 0]);
    }
  }
  for (let i = 0; i < 4; i += 1) {
    bolster(i === 1 ? into.cushion : into.roll, [backX, seat + 0.065 + i * 0.128, z],
      2 * hz - 0.06, 0.069, 0.65, [Math.PI / 2, 0, 0]);
  }
  for (const dz of [-hz + 0.05, hz - 0.05]) {
    const end = z + dz;
    const rail = [[x - 0.31, seat + 0.26, end], [x + 0.10, seat + 0.24, end],
      [x + 0.24, seat + 0.153, end], [x + 0.27, seat - 0.013, end]];
    bent(into.chrome, rail, 0.019);
    soft(into.machinery, [x + 0.117, DECK + 0.22, end], [0.255, 0.32, 0.055], 0.02, 1);
  }
  // The stair: from the bench's forward end at the seat, up aft to the ceiling.
  const foot = [x + 0.1, seat - 0.05, z + hz - 0.05];
  const head = [-1.95, ROOF - 0.05, z - hz + 0.15];
  const along = [head[0] - foot[0], head[1] - foot[1], head[2] - foot[2]];
  const across = new THREE.Vector3(along[0], 0, along[2]).normalize().cross(new THREE.Vector3(0, 1, 0)).toArray();
  const width = 0.24;
  const at = (t, s = 0, lift = 0) => [0, 1, 2].map((d) => foot[d] + along[d] * t + across[d] * s * width + (d === 1 ? lift : 0));
  for (const s of [1, -1]) {
    rod(into.machinery, at(0, s), at(1, s), 0.06);
    // The rails over the stringers, on posts, as far up as the ceiling lets them go.
    pipe(into.chrome, at(0.04, s, 0.75), at(0.62, s, 0.75), 0.018, 6);
    for (const t of [0.1, 0.36, 0.62]) pipe(into.chrome, at(t, s), at(t, s, 0.75), 0.014, 5);
  }
  const steps = 7;
  for (let i = 1; i < steps; i += 1) {
    const direction = [along[0], 0, along[2]];
    const tread = at(i / steps);
    block(into.machinery, tread, [across, [0, 1, 0], direction], [width, 0.018, 0.085]);
    const end = new THREE.Vector3(...direction).normalize().multiplyScalar(-0.06);
    const strip = [tread[0] + end.x, tread[1] + 0.019, tread[2] + end.z];
    block(into.dark, strip, [across, [0, 1, 0], direction], [width - 0.025, 0.002, 0.014]);
  }
  // The dark opening it climbs into.
  const [ox, oz] = [head[0] + 0.05, head[2] - 0.1];
  quad(into.black, [[ox - 0.3, ROOF - 0.004, oz - 0.35], [ox + 0.3, ROOF - 0.004, oz - 0.35], [ox + 0.3, ROOF - 0.004, oz + 0.35], [ox - 0.3, ROOF - 0.004, oz + 0.35]], [0, -1, 0]);
}

///////////////
// The side run to the hex door
///////////////

// The workbench and galley share a counter. The aft end is the maintenance station;
// the forward half contains a recessed basin and a rail for cups and galley supplies.
function sideRun(g, into) {
  const [x, z] = WORK.at;
  const [hx, hz] = WORK.half;
  const top = DECK + 0.82;
  const cabinet = DECK + 0.71;
  cube(into.dark, [x, (cabinet + DECK) / 2, z], [2 * hx - 0.04, cabinet - DECK, 2 * hz - 0.04]);
  for (let i = 0; i < 3; i += 1) {
    soft(into.metal, [x + hx - 0.001, DECK + 0.19 + i * 0.19, z - 0.22], [0.026, 0.168, 0.39], 0.011, 1);
    const y = DECK + 0.216 + i * 0.19;
    pipe(into.chrome, [x + hx + 0.020, y, z - 0.34], [x + hx + 0.020, y, z - 0.10], 0.011, 6);
  }
  soft(into.machinery, [x + hx - 0.001, DECK + 0.39, z + 0.24], [0.03, 0.58, 0.43], 0.013, 1);
  panel(g, 0.32, 0.28, consoleFace, [x + hx + 0.0155, DECK + 0.44, z + 0.24], Math.PI / 2, { plate: true });
  keys(into, 0.32, 0.28, [x + hx + 0.0155, DECK + 0.44, z + 0.24], Math.PI / 2);
  panel(g, 2 * hx - 0.075, 0.42, benchFace, [x, DECK + 0.52, z - hz + 0.013], Math.PI, { plate: true });
  keys(into, 2 * hx - 0.075, 0.42, [x, DECK + 0.52, z - hz + 0.013], Math.PI, true);
  cube(into.machinery, [x, top - 0.021, z - 0.26], [2 * hx + 0.024, 0.042, 0.51]);
  cube(into.machinery, [x, top - 0.021, z + 0.45], [2 * hx + 0.024, 0.042, 0.12]);
  for (const s of [-1, 1]) {
    cube(into.machinery, [x + s * 0.222, top - 0.021, z + 0.19], [0.14, 0.042, 0.42]);
    cube(into.chrome, [x + s * 0.152, top - 0.049, z + 0.19], [0.028, 0.102, 0.43]);
    cube(into.chrome, [x, top - 0.049, z + 0.19 + s * 0.196], [0.32, 0.102, 0.019]);
  }
  cube(into.dark, [x, top - 0.109, z + 0.19], [0.315, 0.024, 0.38]);
  put(into.chrome, new THREE.CylinderGeometry(0.03, 0.024, 0.007, 12), [x, top - 0.094, z + 0.19]);
  const tap = [[x - 0.205, top, z + 0.19], [x - 0.205, top + 0.154, z + 0.19],
    [x - 0.165, top + 0.196, z + 0.19], [x - 0.075, top + 0.196, z + 0.19], [x - 0.035, top + 0.154, z + 0.19]];
  bent(into.chrome, tap, 0.013);
  soft(into.metal, [x - 0.05, top + 0.113, z - 0.16], [0.37, 0.21, 0.22], 0.012);
  panel(g, 0.18, 0.16, benchFace, [x + 0.136, top + 0.11, z - 0.16], Math.PI / 2, { plate: true });
  keys(into, 0.18, 0.16, [x + 0.136, top + 0.11, z - 0.16], Math.PI / 2, true);
  panel(g, 0.30, 0.16, consoleFace, [x - 0.05, top + 0.11, z - 0.271], Math.PI, { plate: true });
  keys(into, 0.30, 0.16, [x - 0.05, top + 0.11, z - 0.271], Math.PI);
  cube(into.dark, [x + 0.079, top + 0.023, z - 0.37], [0.20, 0.046, 0.15]);
  cube(into.chrome, [x + 0.04, top + 0.072, z - 0.37], [0.046, 0.055, 0.13]);
  cube(into.machinery, [x + 0.128, top + 0.072, z - 0.37], [0.043, 0.055, 0.13]);
  pipe(into.chrome, [x + 0.07, top + 0.071, z - 0.37], [x + 0.184, top + 0.071, z - 0.37], 0.010, 6);
  put(into.copper, turned(0.043, 0.049, 0.255, 28), [x - 0.13, top + 0.146, z - 0.39]);
  for (const dy of [0.024, 0.206, 0.271]) {
    put(into.chrome, turned(0.05, 0.05, 0.019, 28), [x - 0.13, top + dy, z - 0.39]);
  }
  put(into.chrome, turned(0.021, 0.031, 0.029, 24), [x - 0.13, top + 0.287, z - 0.39]);

  const shelf = onLining(-1, z + 0.04, top + 0.53, 0.12);
  soft(into.machinery, shelf, [0.23, 0.055, 0.89], 0.018);
  pipe(into.chrome, [shelf[0] + 0.095, shelf[1] + 0.11, shelf[2] - 0.43],
    [shelf[0] + 0.095, shelf[1] + 0.11, shelf[2] + 0.43], 0.009, 6);
  for (const at of [-0.29, -0.05, 0.19, 0.33]) {
    put(into.cream, new THREE.CylinderGeometry(0.048, 0.040, 0.096, 24, 1, true),
      [shelf[0], shelf[1] + 0.076, shelf[2] + at]);
    put(into.dark, new THREE.CircleGeometry(0.043, 24), [shelf[0], shelf[1] + 0.093, shelf[2] + at], [-Math.PI / 2, 0, 0]);
  }
  cube(into.ice, [shelf[0] + 0.043, shelf[1] - 0.031, shelf[2]], [0.021, 0.004, 0.58]);

  // Its chair, facing forward to the bench.
  setDown(into, chair(0.78), [LAYOUT.sideChair[0], DECK, LAYOUT.sideChair[1]], 0);

  // The hydraulic struts on the wall: a dark body low with a red sleeve, a chrome rod up to a
  // clevis high (frame 36).
  for (const zs of [1.4, 2.25, 3.95]) {
    const low = onLining(-1, zs, DECK + 0.55, 0.12);
    const high = onLining(-1, zs + 0.35, ROOF - 0.35, 0.12);
    const point = (t) => low.map((v, d) => v + (high[d] - v) * t);
    sleeve(into.metal, low, point(0.55), 0.05);
    sleeve(into.copper, point(0.35), point(0.45), 0.056);
    for (const start of [0.13, 0.24, 0.50, 0.64]) sleeve(into.machinery, point(start), point(start + 0.024), 0.064);
    pipe(into.chrome, point(0.55), high, 0.025, 6);
    for (const p of [low, high]) {
      soft(into.machinery, p, [0.11, 0.125, 0.13], 0.022, 1);
      put(into.chrome, turned(0.045, 0.047, 0.043, 24), [p[0] + 0.061, p[1], p[2]], [0, 0, Math.PI / 2]);
    }
  }
}

///////////////
// The port wall, aft of the chairs
///////////////

// The port side between the ring frame and the chairs: a shallow bank of plant on the wall with a
// panel of switches, a box over it at the shoulder, and the hoses between them.
function portWall(g, into) {
  const z = 0.15;
  const x = wallAt(z, DECK + 0.4) - 0.12;
  soft(into.machinery, [x, DECK + 0.4, z], [0.2, 0.8, 1.2], 0.03);
  cube(into.dark, [x - 0.102, DECK + 0.45, z], [0.01, 0.6, 1.0]);
  for (let i = 0; i < 4; i += 1) cube(into.chrome, [x - 0.11, DECK + 0.25 + i * 0.12, z - 0.35], [0.02, 0.03, 0.12]);
  panel(g, 0.42, 0.3, consoleFace, [x - 0.109, DECK + 0.6, z + 0.25], -Math.PI / 2, { plate: true });
  keys(into, 0.42, 0.3, [x - 0.109, DECK + 0.6, z + 0.25], -Math.PI / 2);
  const upper = onLining(1, z, WAIST + 0.35, 0.16);
  soft(into.dark, upper, [0.3, 0.4, 0.9], 0.04);
  for (let i = 0; i < 3; i += 1) pipe(into.black, [x, DECK + 0.8, z - 0.4 + i * 0.4], [upper[0], upper[1] - 0.2, z - 0.3 + i * 0.3], 0.025, 6);
}

///////////////
// Groot's console
///////////////

// The console by the arch with Groot's pot on its flat top (frame 29): a block of grey plate, its
// face toward the aisle a panel of switches, its top worn pale. On it the plain white tapered pot,
// and Groot.
function grootConsole(g, own, into) {
  const [x, z] = CONSOLE.at;
  const [hx, hz] = CONSOLE.half;
  const top = CONSOLE.top;
  cube(into.machinery, [x, (DECK + top) / 2, z], [2 * hx, top - DECK, 2 * hz], ['+v']);
  soft(into.machinery, [x, top - 0.023, z], [2 * hx + 0.028, 0.046, 2 * hz + 0.028], 0.018);
  cube(into.glaze, [x, top - 0.004, z], [2 * hx - 0.037, 0.009, 2 * hz - 0.03]);
  pipe(into.chrome, [x - hx, top - 0.01, z - hz], [x - hx, top - 0.01, z + hz], 0.012, 8);
  const task = [x + 0.13, top + 0.18, z + 0.21];
  rod(into.dark, [task[0], top, task[2]], [task[0], task[1], task[2]], 0.038);
  rod(into.chrome, task, [task[0] - 0.19, task[1] + 0.045, task[2]], 0.038);
  cube(into.ice, [task[0] - 0.14, task[1] + 0.011, task[2]], [0.12, 0.01, 0.036]);
  panel(g, 2 * hz - 0.1, top - DECK - 0.25, consoleFace, [x - hx - 0.003, (DECK + top) / 2 + 0.05, z], -Math.PI / 2, { plate: true });
  keys(into, 2 * hz - 0.1, top - DECK - 0.25, [x - hx - 0.003, (DECK + top) / 2 + 0.05, z], -Math.PI / 2);
  cube(into.dark, [x - hx + 0.03, DECK + 0.06, z], [0.06, 0.12, 2 * hz]);
  // The pot and its soil.
  const [px, py, pz] = GROOT.pot;
  const vessel = bin();
  put(vessel, new THREE.CylinderGeometry(0.075, 0.056, GROOT.high, 36, 1, true), [px, py + GROOT.high / 2, pz]);
  put(vessel, new THREE.CircleGeometry(0.056, 36), [px, py + 0.002, pz], [Math.PI / 2, 0, 0]);
  put(vessel, new THREE.TorusGeometry(0.073, 0.005, 8, 36), [px, py + GROOT.high, pz], [Math.PI / 2, 0, 0]);
  mesh(g, vessel, worn(std('#D4DFE3', { rough: 0.53, metal: 0.06, flat: false }), { ...ENAMEL, grime: 0.4, chips: 0.01, mirror: 0.2 }), 'milano-groot-pot');
  put(into.black, new THREE.CircleGeometry(0.071, 36), [px, py + GROOT.high - 0.012, pz], [-Math.PI / 2, 0, 0]);
  own.groot = groot(g, [px, py + GROOT.high - 0.012, pz]);
}

// Groot, a twig sapling (frame 29), standing at `at` facing the aisle: legs and a trunk of twisted
// strands, thin arms, a head crowned with twigs. Each part that moves is a mesh of each material
// in it.
function groot(g, at) {
  const bark = std('#6C543F', { rough: 0.87, flat: false });
  const twig = std('#655C42', { rough: 0.86, flat: false });
  for (const wood of [bark, twig]) worn(wood, { set: 'planks', setScale: 0.12, setStrength: [0.8, 2, 0.8], scale: 12, grime: 0.4, chips: 0, relief: 0.3, mirror: 0, fill: 10 });
  const ink = std('#141210', { rough: 0.5, flat: false });
  const root = part(g, 'milano-groot', at);
  root.rotation.y = -Math.PI / 2;
  const made = (parent, material, fill) => {
    const into = bin();
    fill(into);
    return mesh(parent, into, material);
  };
  const body = part(root, '');
  made(body, bark, (b) => {
    for (const s of [-1, 1]) put(b, new THREE.CylinderGeometry(0.008, 0.012, 0.07, 10), [s * 0.012, 0.035, 0], [0, 0, s * 0.14]);
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * TAU;
      const points = [0, 0.30, 0.72, 1].map((u) => {
        const turn = a + u * 1.85;
        const r = 0.0083 + 0.0046 * hash(k, 73) + 0.003 * Math.sin(u * Math.PI);
        return [r * Math.cos(turn), 0.045 + 0.116 * u, r * Math.sin(turn)];
      });
      for (let i = 1; i < points.length; i += 1) pipe(b, points[i - 1], points[i], 0.0048 + hash(k, 67) * 0.0032, 9);
    }
    put(b, new THREE.CylinderGeometry(0.010, 0.013, 0.105, 10), [-0.002, 0.105, 0]);
  });
  const head = part(body, '', [0, 0.152, 0]);
  made(head, bark, (b) => put(b, new THREE.SphereGeometry(0.036, 20, 14), [0, 0.04, 0], [0, 0, 0], [0.9, 1.15, 0.85]));
  made(head, twig, (b) => {
    for (let k = 0; k < 9; k += 1) {
      const a = (k / 9) * TAU;
      const long = 0.025 + 0.039 * hash(k, 73);
      const foot = [0.025 * Math.cos(a), 0.067 + 0.016 * hash(k, 71), 0.023 * Math.sin(a)];
      const knee = [foot[0] * 1.27, foot[1] + long * 0.59, foot[2] * 1.19];
      const tip = [foot[0] * 1.52 - 0.008 * Math.sin(a), foot[1] + long, foot[2] * 1.53];
      pipe(b, foot, knee, 0.0043, 7);
      pipe(b, knee, tip, 0.0024, 6);
    }
  });
  const mouth = made(head, ink, (b) => cube(b, [0, 0.022, 0.031], [0.012, 0.003, 0.004]));
  // His eyes, in a group at their own height so a blink closes them where they are.
  const eyes = part(head, '', [0, 0.045, 0.029]);
  made(eyes, ink, (b) => {
    for (const s of [-1, 1]) put(b, new THREE.SphereGeometry(0.0065, 10, 8), [s * 0.013, 0, 0]);
  });
  const arms = [-1, 1].map((s) => {
    const arm = part(body, '', [s * 0.016, 0.14, 0]);
    made(arm, bark, (b) => {
      put(b, new THREE.CylinderGeometry(0.0045, 0.004, 0.07, 8), [0, -0.035, 0]);
      for (const f of [-1, 0, 1]) put(b, new THREE.CylinderGeometry(0.0015, 0.0022, 0.015, 3), [f * 0.003, -0.075, 0], [0, 0, f * 0.3]);
    });
    arm.rotation.z = s * 0.18;
    return arm;
  });
  return { root, body, head, arms, eyes: [eyes], mouth, clock: 0, energy: 0, watched: false, blinkAt: -99 };
}

///////////////
// Overhead
///////////////

// The ceiling's beams and the slanted ribs crossing over the table, the square lamps in their
// housings, and the conduit along both sides (frames 30, 31, 32, 36, 19).
function overhead(into) {
  for (const s of [1, -1]) cube(into.machinery, [s * 0.95, ROOF - 0.08, 0.05], [0.12, 0.16, FORE - STERN - 0.4], ['+v']);
  // The slanted ribs over the table and the side runs: diagonal girders from the beams down to the
  // shoulders of the walls.
  for (const s of [1, -1]) for (const z of [0.6, 2.6]) girder(into, [s * 0.95, ROOF - 0.12, z - 0.45], onLining(s, z + 0.25, ROOF - 0.55, 0.12), 0.1, 0.16);
  // The square lamps, each in a dark housing.
  const lamps = [[0, -3.8], [0, -2.6], [-0.55, 0.4], [0.55, 0.4], [-0.55, 2.2], [0.55, 1.5], [-1.6, 1.1], [-1.6, 3.2], [1.6, 0.6], [1.6, 3.0], [0, 3.6]];
  for (const [x, z] of lamps) {
    cube(into.dark, [x, ROOF - 0.04, z], [0.26, 0.08, 0.26], ['+v']);
    squareLamp(into.lamp, [x, ROOF - 0.081, z], 0.18);
    // The rim its glass is set back in.
    for (const s of [-1, 1]) {
      rod(into.pale, [x - 0.109, ROOF - 0.082, z + s * 0.1], [x + 0.109, ROOF - 0.082, z + s * 0.1], 0.014);
      rod(into.pale, [x + s * 0.1, ROOF - 0.082, z - 0.109], [x + s * 0.1, ROOF - 0.082, z + 0.109], 0.014);
    }
  }
  // The conduit: three pipes along each side where the upper wall meets the ceiling, and their
  // brackets at each rib.
  const stations = LINING.map(([z]) => z).filter((z) => z >= STERN && z <= FORE);
  for (const s of [1, -1]) {
    for (let k = 0; k < 3; k += 1) {
      const run = stations.map((z) => onLining(s, z, ROOF - 0.1 - k * 0.12, 0.08 + 0.02 * k));
      for (let i = 0; i < run.length - 1; i += 1) pipe(k === 1 ? into.machinery : into.black, run[i], run[i + 1], 0.028 - k * 0.004, 6);
    }
    for (const z of RIBS) cube(into.dark, onLining(s, z, ROOF - 0.22, 0.09), [0.06, 0.36, 0.05]);
  }
}

///////////////
// The lights
///////////////

// Three lights, warm and low: over the table, in the aisle by the window lit gold from outside, and
// over the side run by the hex door; and the faint fill that gives every surface its shape.
function lights(g, own) {
  const add = (colour, power, reach, at) => {
    const light = new THREE.PointLight(colour, power, reach, 1.5);
    light.position.set(...at);
    g.add(light);
    own.lights.push({ light, colour: new THREE.Color(colour), power });
  };
  add('#FFCC90', 4.65, 3.0, [0.21, 3.61, 2.9]);
  add('#EEC594', 3.7, 3.9, [0.42, 3.78, -3.96]);
  add('#FFD3A5', 5.2, 3.3, [-2.20, ROOF - 0.52, 2.84]);
  g.add(new THREE.HemisphereLight('#C9B79E', '#61503E', 0.48));
}

///////////////
// The puzzle cube
///////////////

const CUBIE = 0.022;                                // a small cube's size
const STICKERS = [
  [[1, 0, 0], '#B71234'],
  [[-1, 0, 0], '#FF5800'],
  [[0, 1, 0], '#FFFFFF'],
  [[0, -1, 0], '#FFD500'],
  [[0, 0, 1], '#009B48'],
  [[0, 0, -1], '#0046AD'],
];
const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

// The puzzle cube on the table: 26 small cubes, each with its stickers, drawn as one mesh at rest
// and as two while a layer turns. It is named for the control that twists it.
function puzzle(g, at) {
  const group = part(g, 'milano-cube', [at[0], at[1] + CUBIE * 1.5, at[2]]);
  group.rotation.y = 0.5;
  const material = std('#FFFFFF', { rough: 0.35 });
  material.vertexColors = true;
  const rest = new THREE.Mesh(new THREE.BufferGeometry(), material);
  const turning = new THREE.Mesh(new THREE.BufferGeometry(), material);
  group.add(rest, turning);
  const cubies = [];
  for (let i = -1; i <= 1; i += 1) {
    for (let j = -1; j <= 1; j += 1) {
      for (let k = -1; k <= 1; k += 1) {
        if (!i && !j && !k) continue;
        const pos = new THREE.Vector3(i, j, k);
        const marks = STICKERS.filter(([n]) => n[0] * i + n[1] * j + n[2] * k === 1).map(([n, colour]) => ({ n: new THREE.Vector3(...n), colour: new THREE.Color(colour) }));
        cubies.push({ pos, quat: new THREE.Quaternion(), marks });
      }
    }
  }
  const state = { group, rest, turning, cubies, queue: [], turn: null, done: 0 };
  shape(state, () => false);
  return state;
}

// The geometry of `cubies`, made into the mesh `target`.
function cubeGeometry(target, cubies) {
  const position = [];
  const normal = [];
  const colour = [];
  const black = new THREE.Color('#111214');
  const face = (centre, n, size, paint, m, q) => {
    const u = Math.abs(n.y) > 0.5 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const v = new THREE.Vector3().crossVectors(n, u);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => centre.clone().addScaledVector(u, a * size).addScaledVector(v, b * size).applyMatrix4(m));
    const out = n.clone().applyQuaternion(q);
    const made = new THREE.Vector3().subVectors(corners[1], corners[0]).cross(new THREE.Vector3().subVectors(corners[2], corners[0]));
    const order = made.dot(out) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const k of order) {
      position.push(corners[k].x, corners[k].y, corners[k].z);
      normal.push(out.x, out.y, out.z);
      colour.push(paint.r, paint.g, paint.b);
    }
  };
  const h = CUBIE * 0.48;
  for (const { pos, quat, marks } of cubies) {
    const m = new THREE.Matrix4().compose(pos.clone().multiplyScalar(CUBIE), quat, new THREE.Vector3(1, 1, 1));
    for (const [n] of STICKERS) {
      const dir = new THREE.Vector3(...n);
      face(dir.clone().multiplyScalar(h), dir, h, black, m, quat);
    }
    for (const { n, colour: paint } of marks) face(n.clone().multiplyScalar(h + 0.0006), n, h * 0.84, paint, m, quat);
  }
  target.geometry.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  geometry.computeBoundingSphere();
  target.geometry = geometry;
}

// Draw the cube with the cubies `moving` picks in the turning mesh and the rest in the other.
function shape(state, moving) {
  cubeGeometry(state.rest, state.cubies.filter((c) => !moving(c)));
  cubeGeometry(state.turning, state.cubies.filter(moving));
  state.turning.quaternion.identity();
}

const inLayer = (turn) => (c) => Math.round(c.pos[turn.axis]) === turn.layer;

// Finish a turn: the turned layer's cubies take their new places and faces.
function settle(state) {
  const { turn } = state;
  if (!turn) return;
  const q = new THREE.Quaternion().setFromAxisAngle(AXES[turn.axis], (turn.way * Math.PI) / 2);
  for (const c of state.cubies.filter(inLayer(turn))) {
    c.pos.applyQuaternion(q).round();
    c.quat.premultiply(q);
  }
  state.turn = null;
  state.done += 1;
  shape(state, () => false);
}

// Twist the cube along: start the next turn queued, carry on the one turning, settle it at the end.
function twist(state, t) {
  if (state.turn && t - state.turn.start >= TWIST_SECONDS) settle(state);
  if (!state.turn && state.queue.length) {
    const n = state.queue.shift();
    const [axis, layer, way] = TWISTS[n % TWISTS.length];
    state.turn = { axis, layer, way, start: t };
    shape(state, inLayer(state.turn));
  }
  if (state.turn) state.turning.quaternion.setFromAxisAngle(AXES[state.turn.axis], (state.turn.way * Math.PI) / 2 * ease((t - state.turn.start) / TWIST_SECONDS));
}

// The colours on the cube's faces as they stand, face by face: for a test that the same presses
// always give the same cube.
export function cubeFaces(state) {
  const out = {};
  for (const [n] of STICKERS) {
    const dir = new THREE.Vector3(...n);
    const seen = [];
    for (const c of state.cubies) {
      for (const mark of c.marks) {
        if (mark.n.clone().applyQuaternion(c.quat).dot(dir) > 0.9) seen.push(`${c.pos.x},${c.pos.y},${c.pos.z}:${mark.colour.getHexString()}`);
      }
    }
    out[n.join('')] = seen.sort().join(' ');
  }
  return out;
}

///////////////
// Groot
///////////////

// Whether the middle of the view, from feet { x, y, z, yaw, pitch } with the eye 1.7 m over them,
// is within SHY of the point `at`.
export function looksAt(feet, at, eye = 1.7) {
  if (!feet) return false;
  const to = new THREE.Vector3(at[0] - feet.x, at[1] - (feet.y + eye), at[2] - feet.z);
  const pitch = feet.pitch ?? 0;
  const yaw = feet.yaw ?? 0;
  const view = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  return to.lengthSq() > 1e-6 && view.angleTo(to) < SHY;
}

// Groot's dance at `clock` seconds of it, `energy` of the way into it: a sway from side to side, a
// bounce, his head bobbing on the beat and his arms swinging up in turn.
export function dance(gr, clock, energy) {
  const b = (clock / BEAT) * Math.PI;
  const e = energy;
  gr.body.rotation.z = 0.2 * Math.sin(b) * e;
  gr.body.position.y = 0.008 * Math.abs(Math.sin(b)) * e;
  gr.head.rotation.x = 0.22 * Math.max(0, Math.sin(2 * b)) * e;
  gr.head.rotation.z = -0.15 * Math.sin(b) * e;
  gr.arms[0].rotation.z = -(0.18 + (0.6 + 1.2 * (0.5 + 0.5 * Math.sin(b))) * e);
  gr.arms[1].rotation.z = 0.18 + (0.6 + 1.2 * (0.5 - 0.5 * Math.sin(b))) * e;
  gr.arms[0].rotation.x = 0.4 * Math.cos(b) * e;
  gr.arms[1].rotation.x = -0.4 * Math.cos(b) * e;
}

// One frame of Groot: while the tape plays and nobody looks at him he dances, his clock running on
// the beat; looked at, he freezes where he is until the view moves off; with the tape stopped he
// slows to stand still.
export function grootStep(gr, dt, playing, watched) {
  gr.watched = watched;
  if (watched) return gr;
  gr.energy = Math.min(1, Math.max(0, gr.energy + (playing ? 2.5 : -1.5) * dt));
  if (gr.energy > 0) gr.clock += dt;
  else gr.clock = 0;
  dance(gr, gr.clock, gr.energy);
  return gr;
}

///////////////
// The controls
///////////////

// Whether this is a new press of a control: each is counted by the cabin.
function counted(own, id, state) {
  const count = state?.count ?? 0;
  if (count === own.seen[id]) return false;
  own.seen[id] = count;
  return true;
}

export const controls = [
  {
    id: 'deck-holo',
    part: 'milano-holo-screen',
    kind: 'switch',
    label: 'Switch holo display',
    tip: (own) => own?.holo?.faces[1].visible ? 'Holo display · show map' : 'Holo display · show communications',
    move: (p, own, state) => {
      if (!own?.holo) return;
      const [map, communications] = own.holo.faces;
      map.visible = !state.on;
      communications.visible = state.on;
    },
  },
  {
    id: 'deck-groot',
    part: 'milano-groot',
    kind: 'figure',
    label: "Groot, in his pot: he only dances when nobody's looking",
    seconds: 1.2,
    move: (p, own, state) => {
      if (!own?.groot) return;
      if (counted(own, 'groot', state)) own.groot.blinkAt = own.now;
    },
  },
  {
    id: 'deck-cube',
    part: 'milano-cube',
    kind: 'toy',
    label: 'Puzzle cube: give it a twist',
    seconds: TWIST_SECONDS,
    move: (p, own, state) => {
      if (!own?.cube) return;
      if (counted(own, 'cube', state)) own.cube.queue.push(own.cube.done + own.cube.queue.length + (own.cube.turn ? 1 : 0));
    },
  },
];

///////////////
// Every frame aboard
///////////////

// Groot dances while the tape in Quill's quarters plays and nobody looks, and blinks when worked;
// the cube turns; the jump washes the window and the aisle's light with its own. `all` is every
// part's own, as rooms() hands it: the tape is the quarters' (parts.quarters.tape).
export function idle(t, own, drive = {}, all = {}) {
  if (!own?.groot) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.now = t;
  const tape = all?.quarters?.tape;
  const playing = !!tape?.playing && !tape?.fast;

  // Where his head is in the room's coordinates, which the feet are given in.
  const zone = own.groot.root.parent;
  const head = own.groot.head.getWorldPosition(new THREE.Vector3());
  const at = zone ? zone.worldToLocal(head).toArray() : GROOT_HEAD;
  grootStep(own.groot, dt, playing, looksAt(drive.feet, at));
  const since = t - own.groot.blinkAt;
  const shut = (since >= 0 && since < 0.14) || (since >= 0.32 && since < 0.46);
  for (const eye of own.groot.eyes) eye.scale.y = shut ? 0.15 : 1;

  if (own.cube) twist(own.cube, t);

  // The jump's light, outbound if it lifted off from the hangar, home if from orbit.
  const phase = drive.phase ?? 'docked';
  if (phase === 'lift') own.outbound = (drive.outside ?? 'hangar') === 'hangar';
  if (phase === 'jump' && own.jumpAt === null) own.jumpAt = t;
  if (phase !== 'jump') own.jumpAt = null;
  const p = own.jumpAt === null ? 0 : Math.min(1, (t - own.jumpAt) / JUMP);
  const sky = phase === 'jump' ? shine(p, own.outbound) : { amount: 0, color: '#FFFFFF' };
  const wash = sky.amount * 0.7;
  const tint = new THREE.Color(sky.color);
  for (const view of own.window) view.color.set('#FFFFFF').lerp(tint, wash);
  const aft = own.lights[1];
  if (aft) {
    aft.light.color.copy(aft.colour).lerp(tint, wash);
    aft.light.intensity = aft.power * (1 + 0.8 * wash);
  }
}
