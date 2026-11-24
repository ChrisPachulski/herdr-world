// The lounge, the Milano's main deck amidships (frames 29 to 36): a wide, dark, industrial room of
// grey-brown plate, ribs and beams under warm square lamps. Aft, two great drum housings stand one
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
//   controls               Groot, the puzzle cube
//   idle(t, own, drive)    Groot's dance, the cube's twists, the jump's light in the window
import { THREE, std, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { AREAS as ALL_AREAS, DOORWAYS as ALL_DOORWAYS, DECK, ROOF, WAIST, WALL, STERN, RING, FORE, LAYOUT, LINING, wallAt } from './plan.js';
import { PALETTE, LAMP, FACE, lit, materials, hash, dot, bin, quad, block, cube, rod, pipe, mesh, ringFrame, rolls, squareLamp, grilleFace } from './kit.js';
import { SECONDS as JUMP, shine } from './jump.js';

export const AREAS = ALL_AREAS.deck;
export const DOORWAYS = ALL_DOORWAYS.deck;

///////////////
// Measurements
///////////////

const TAU = Math.PI * 2;
const NEAR = FORE - WALL / 2;                       // the lounge's face of the forward wall
const AFT = STERN + WALL / 2;                       // and of the aft wall
// The frames down each side, 0.8 m apart, clear of the ring frame.
const RIBS = [-4.2, -3.4, -2.6, -1.8, -0.6, 0.2, 1.0, 1.8, 2.6, 3.4, 4.2];
// Where the lining is cut across: its own rows and every rib, so each panel of it lies flat.
const STATIONS = [...new Set([STERN, ...RIBS, RING, ...LINING.map(([z]) => z).filter((z) => z > STERN && z < FORE), FORE])].sort((a, b) => a - b);
const DRUM = LAYOUT.drums;
const RINGS = LAYOUT.ring;
const TABLE = { ...LAYOUT.table, z: [LAYOUT.table.at[1] - LAYOUT.table.half[1], LAYOUT.table.at[1] + LAYOUT.table.half[1]] };
const SCREEN = LAYOUT.screen;
const BENCH = LAYOUT.bench;
const WORK = LAYOUT.workbench;
const CONSOLE = LAYOUT.groot;
const SEAT = 0.47;                                  // a chair's seat over the floor
// The window of triangles: its outline [x, y] round from the top left, its shoulders where the
// sides turn in toward the flat at its foot, and the bar across it.
const WIN = LAYOUT.window;
const [WY0, WY1] = WIN.y;
const SHOULDER = WY1 - 0.65;
const FOOT = 0.45;
const MID = 3.5;
const midX = WIN.half - ((WIN.half - FOOT) * (SHOULDER - MID)) / (SHOULDER - WY0);
const OUTLINE = [[-WIN.half, WY1], [WIN.half, WY1], [WIN.half, SHOULDER], [FOOT, WY0], [-FOOT, WY0], [-WIN.half, SHOULDER]];
// Its bars, [x, y] to [x, y], over the outline: the zigzag of the upper row between the top and the
// bar across, and the lower row's two bars down to the solid plate at the foot (frame 33).
const S3 = WIN.half / 3;
const BARS = [
  [[-midX, MID], [midX, MID]],
  [[-WIN.half, WY1], [-2 * S3, MID]],
  [[-S3, WY1], [-2 * S3, MID]],
  [[-S3, WY1], [0, MID]],
  [[S3, WY1], [0, MID]],
  [[S3, WY1], [2 * S3, MID]],
  [[WIN.half, WY1], [2 * S3, MID]],
  [[-S3, MID], [0, WY0]],
  [[S3, MID], [0, WY0]],
];
const PLATE = [[-S3, MID], [S3, MID], [0, WY0]];    // the solid plate, pointing down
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
  for (const value of flat.attributes.position.array) into.position.push(value);
  for (const value of flat.attributes.normal.array) into.normal.push(value);
  const uv = flat.attributes.uv?.array ?? new Float32Array(flat.attributes.position.count * 2);
  for (const value of uv) into.uv.push(value);
  if (flat !== geometry) flat.dispose();
  geometry.dispose();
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
function panel(parent, w, h, draw, at, yaw = 0, { ppm = 300, rough = 0.7 } = {}) {
  const material = std('#FFFFFF', { rough });
  material.map = canvasTex(Math.max(2, Math.round(w * ppm)), Math.max(2, Math.round(h * ppm)), draw);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  face.position.set(...at);
  face.rotation.y = yaw;
  parent.add(face);
  return face;
}

// A material drawn on a canvas `size` pixels square, repeated every unit of its uv.
function tiled(draw, size, o = {}) {
  const material = std('#FFFFFF', o);
  material.map = canvasTex(size, size, draw);
  material.map.wrapS = material.map.wrapT = THREE.RepeatWrapping;
  return material;
}

///////////////
// Faces drawn on canvas
///////////////

// A rib bay of the lining, 0.8 m along by a metre up: three plates, their seams and rivets, a strip
// of louvres, and the grime of years.
function wallPlate(pen, w, h) {
  pen.fillStyle = '#3F3A35';
  pen.fillRect(0, 0, w, h);
  const plates = [[0.04, 0.05, 0.92, 0.42], [0.04, 0.53, 0.44, 0.42], [0.52, 0.53, 0.44, 0.42]];
  plates.forEach(([x, y, pw, ph], i) => {
    pen.fillStyle = ['#575049', '#524B44', '#5A534B'][i];
    pen.fillRect(x * w, y * h, pw * w, ph * h);
    pen.fillStyle = '#6A635A';
    pen.fillRect(x * w, y * h, pw * w, 2);
    pen.fillStyle = '#2A2622';
    for (const [u, v] of [[0.03, 0.05], [0.97, 0.05], [0.03, 0.95], [0.97, 0.95]]) dot(pen, (x + pw * u) * w, (y + ph * v) * h, 2.2);
  });
  pen.fillStyle = '#26221E';
  for (let i = 0; i < 7; i += 1) pen.fillRect((0.1 + i * 0.115) * w, 0.62 * h, 0.07 * w, 0.26 * h);
  for (let i = 0; i < 14; i += 1) {
    pen.fillStyle = `rgba(20, 16, 12, ${0.12 + 0.12 * hash(i, 5)})`;
    pen.fillRect(hash(i, 3) * w, hash(i, 7) * h * 0.5, 2 + 4 * hash(i, 9), h * (0.2 + 0.4 * hash(i, 11)));
  }
}

// A metre of the lounge's deck: plates a third of a metre across, worn pale at their edges, with a
// tread of raised bars on every other one.
function deckPlate(pen, w, h) {
  pen.fillStyle = '#1C1B19';
  pen.fillRect(0, 0, w, h);
  const n = 3;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const [x, y, s] = [(i * w) / n + 2, (j * h) / n + 2, w / n - 4];
      pen.fillStyle = (i + j) % 2 ? '#3C3935' : '#35322E';
      pen.fillRect(x, y, s, s);
      pen.fillStyle = '#4C4842';
      pen.fillRect(x, y, s, 2);
      pen.fillRect(x, y, 2, s);
      if ((i + j) % 2) {
        pen.fillStyle = '#2A2825';
        for (let k = 1; k < 6; k += 1) pen.fillRect(x + 6, y + (k * s) / 6, s - 12, 2);
      }
      pen.fillStyle = '#1A1917';
      for (const [u, v] of [[0.08, 0.08], [0.92, 0.08], [0.08, 0.92], [0.92, 0.92]]) dot(pen, x + u * s, y + v * s, 1.8);
    }
  }
}

// A metre of the ceiling: a dark grating in a pale frame (frames 31, 36).
function ceilingPlate(pen, w, h) {
  pen.fillStyle = '#5C5954';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1D1C1A';
  pen.fillRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);
  pen.fillStyle = '#46433F';
  for (let i = 1; i < 14; i += 1) pen.fillRect(w * 0.06 + (i * w * 0.88) / 14, h * 0.06, 2, h * 0.88);
  for (let j = 1; j < 14; j += 1) pen.fillRect(w * 0.06, h * 0.06 + (j * h * 0.88) / 14, w * 0.88, 2);
  pen.fillStyle = '#2E2C29';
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

// The forward end face of a drum: a pale rim, a band of slots, a dished face of rings and spokes,
// bolts, and the seat of the grille window in the middle (frame 32). With `glowing`, only the slots,
// white, for the drum whose slots are lit.
function drumFace(pen, w, h, glowing = false) {
  const [cx, cy, r] = [w / 2, h / 2, w / 2];
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  if (!glowing) {
    pen.fillStyle = '#8A8D92';
    dot(pen, cx, cy, r);
    pen.fillStyle = '#5C5F64';
    dot(pen, cx, cy, r * 0.9);
    pen.fillStyle = '#2E3034';
    dot(pen, cx, cy, r * 0.86);
  }
  // The slots, radial, in a band round the rim.
  pen.fillStyle = glowing ? '#FFFFFF' : '#6E7278';
  for (let i = 0; i < 48; i += 1) {
    const a = (i / 48) * TAU;
    for (const k of [0, 1]) {
      pen.save();
      pen.translate(cx + Math.cos(a) * r * (0.71 + k * 0.08), cy + Math.sin(a) * r * (0.71 + k * 0.08));
      pen.rotate(a);
      pen.fillRect(-r * 0.03, -r * 0.022, r * 0.06, r * 0.044);
      pen.restore();
    }
  }
  if (glowing) return;
  pen.fillStyle = '#5A5D62';
  dot(pen, cx, cy, r * 0.64);
  pen.fillStyle = '#4A4D52';
  dot(pen, cx, cy, r * 0.58);
  pen.strokeStyle = '#2A2C30';
  pen.lineWidth = r * 0.025;
  for (const k of [0.58, 0.48]) {
    pen.beginPath();
    pen.arc(cx, cy, r * k, 0, TAU);
    pen.stroke();
  }
  pen.strokeStyle = '#6C7075';
  pen.lineWidth = r * 0.035;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU + 0.13;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 0.42, cy + Math.sin(a) * r * 0.42);
    pen.lineTo(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62);
    pen.stroke();
  }
  pen.fillStyle = '#1E2023';
  for (let i = 0; i < 16; i += 1) dot(pen, cx + Math.cos((i / 16) * TAU) * r * 0.94, cy + Math.sin((i / 16) * TAU) * r * 0.94, r * 0.018);
  pen.fillStyle = '#222428';
  dot(pen, cx, cy, r * 0.42);
}

// A segment of the ring frame: grey plate, a seam at its start with a bolt either side.
function ringPlate(pen, w, h) {
  pen.fillStyle = '#7E8287';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#8D9196';
  pen.fillRect(0, h * 0.15, w, h * 0.12);
  pen.fillStyle = '#3A3C40';
  pen.fillRect(0, 0, 3, h);
  pen.fillStyle = '#4C4F54';
  dot(pen, 8, h * 0.25, 2.5);
  dot(pen, 8, h * 0.75, 2.5);
  pen.fillStyle = 'rgba(40, 34, 28, 0.25)';
  pen.fillRect(w * 0.3, h * 0.55, w * 0.5, h * 0.3);
}

// The table's lit glass: pale panes lit from below, split by dark lines into triangles (frame 30).
function tableGlass(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#CFE4E8');
  g.addColorStop(0.5, '#EAF6F7');
  g.addColorStop(1, '#CFE4E8');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5E7176';
  pen.lineWidth = Math.max(2, w * 0.02);
  pen.strokeRect(0, 0, w, h);
  const rows = 5;
  for (let j = 0; j <= rows; j += 1) {
    pen.beginPath();
    pen.moveTo(0, (j * h) / rows);
    pen.lineTo(w, (j * h) / rows);
    pen.stroke();
  }
  for (let j = 0; j < rows; j += 1) {
    pen.beginPath();
    pen.moveTo(j % 2 ? 0 : w, (j * h) / rows);
    pen.lineTo(w / 2, ((j + 1) * h) / rows);
    pen.lineTo(j % 2 ? w : 0, (j * h) / rows);
    pen.stroke();
  }
}

// What the window of triangles looks out on: a city in a gold haze, towers fading into it, a round
// platform, the sun's glare high to one side (frame 33).
function goldView(pen, w, h) {
  const sky = pen.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#F6E2AE');
  sky.addColorStop(0.55, '#E0B66A');
  sky.addColorStop(1, '#A87C3C');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
  const sun = pen.createRadialGradient(w * 0.78, h * 0.18, 0, w * 0.78, h * 0.18, w * 0.35);
  sun.addColorStop(0, 'rgba(255, 250, 230, 0.95)');
  sun.addColorStop(1, 'rgba(255, 240, 200, 0)');
  pen.fillStyle = sun;
  pen.fillRect(0, 0, w, h);
  for (let layer = 0; layer < 3; layer += 1) {
    pen.fillStyle = ['rgba(150, 110, 55, 0.45)', 'rgba(110, 78, 38, 0.6)', 'rgba(70, 50, 26, 0.8)'][layer];
    for (let i = 0; i < 16; i += 1) {
      const x = hash(i, layer + 1) * w;
      const tw = w * (0.015 + 0.03 * hash(i, layer + 4));
      const th = h * (0.25 + 0.45 * hash(i, layer + 7)) * (0.6 + 0.25 * layer);
      pen.fillRect(x, h - th, tw, th);
      pen.fillRect(x - tw * 0.4, h - th * 0.55, tw * 1.8, h * 0.02);
    }
  }
  pen.fillStyle = 'rgba(60, 70, 80, 0.55)';
  pen.beginPath();
  pen.ellipse(w * 0.66, h * 0.72, w * 0.12, h * 0.035, 0, 0, TAU);
  pen.fill();
  pen.fillStyle = 'rgba(255, 236, 190, 0.5)';
  for (let i = 0; i < 40; i += 1) dot(pen, hash(i, 21) * w, h * (0.45 + 0.5 * hash(i, 23)), 1.5);
}

// The holo screen: a star map in red and orange on dark glass, orbits round a blue glow, a column of
// orange ring readouts down its left side and blocks of figures at its right (frames 31, 34, 35).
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

// A switch panel: a dark plate, rows of toggles, and lamps lit red, orange and green (frames 29, 34,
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
const PAINTS = ['metal', 'dark', 'machinery', 'pale', 'drum', 'roll', 'chrome', 'white', 'black', 'cushion', 'red', 'lamp', 'warm', 'amber', 'grille', 'redLamp', 'orangeLamp', 'greenLamp'];
const fresh = () => Object.fromEntries(PAINTS.map((key) => [key, bin()]));

export function build({ zones }) {
  const g = zones.lounge;
  const M = {
    ...materials(),
    drum: std(PALETTE.drum, { rough: 0.5, metal: 0.45, flat: false }),
    chrome: std(PALETTE.chrome, { rough: 0.25, metal: 0.85, flat: false }),
    white: std('#E4E1D8', { rough: 0.6, flat: false }),
    black: std('#17181A', { rough: 0.6 }),
    cushion: std('#B5652C', { rough: 0.55 }),
    wall: tiled(wallPlate, 256, { rough: 0.75, metal: 0.3 }),
    floor: tiled(deckPlate, 256, { rough: 0.7, metal: 0.35 }),
    ceiling: tiled(ceilingPlate, 256, { rough: 0.8, metal: 0.3 }),
    ring: tiled(ringPlate, 128, { rough: 0.5, metal: 0.45 }),
    lamp: lit(LAMP.square),
    warm: lit(LAMP.warm),
    amber: lit(LAMP.amber),
    redLamp: lit(LAMP.red),
    orangeLamp: lit(LAMP.orange),
    greenLamp: lit(LAMP.green),
    grille: lit('#FFFFFF'),
  };
  M.grille.map = canvasTex(192, 128, floorGrille);
  const into = fresh();
  const own = { seen: { groot: 0, cube: 0 }, now: 0, last: null, jumpAt: null, outbound: true, lights: [] };

  shell(g, into, M);
  drums(g, into, M);
  ringFrameAt(g, into, M);
  windowAft(g, own, into);
  table(g, own, into);
  chairs(into);
  screen(g, into);
  bench(into);
  sideRun(g, into);
  portWall(g, into);
  grootConsole(g, own, into);
  overhead(into);
  lights(g, own);

  for (const [key, gathered] of Object.entries(into)) mesh(g, gathered, M[key], `milano-lounge-${key}`);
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

// The two drum housings either side of the aisle (frames 31, 32): ribbed casings of bands between
// heavy bolted flanges, running back from the forward end face to the stern; the face's rim of
// slots and its dished face of rings and spokes; the round white grille window in its middle, in a
// bezel. Cradles under each, a saddle clamped over its top and the slanted girders from the saddles
// up into the ceiling. The starboard drum's slots are lit, the port drum's dark, as 32 shows them.
function drums(g, into, M) {
  const [z0, z1] = DRUM.z;
  const r = DRUM.r;
  const y = DRUM.y;
  const bands = [[z1 - 0.18, z1, r + 0.03], [z1 - 0.62, z1 - 0.18, r - 0.04], [z1 - 1.1, z1 - 0.62, r], [z1 - 1.6, z1 - 1.1, r - 0.04], [z1 - 2.1, z1 - 1.6, r], [z0, z1 - 2.1, r - 0.04]];
  const flanges = [z1 - 0.18, z1 - 0.62, z1 - 1.1, z1 - 1.6, z1 - 2.1];
  const faceMaterial = (glowing) => {
    const m = std('#FFFFFF', { rough: 0.55, metal: 0.4 });
    m.map = canvasTex(512, 512, (pen, w, h) => drumFace(pen, w, h));
    if (glowing) {
      m.emissive = new THREE.Color('#FFFFFF');
      m.emissiveMap = canvasTex(256, 256, (pen, w, h) => drumFace(pen, w, h, true));
    }
    return m;
  };
  const grilleMaterial = lit('#FFFFFF');
  grilleMaterial.map = canvasTex(256, 256, grilleFace);
  grilleMaterial.alphaTest = 0.5;
  for (const side of [1, -1]) {
    const x = side * DRUM.x;
    for (const [a, b, radius] of bands) put(into.drum, new THREE.CylinderGeometry(radius, radius, b - a, 30, 1, true), [x, y, (a + b) / 2], [Math.PI / 2, 0, 0]);
    for (const z of flanges) put(into.machinery, new THREE.CylinderGeometry(r + 0.07, r + 0.07, 0.07, 30, 1, false), [x, y, z], [Math.PI / 2, 0, 0]);
    // The bolted clamps round each flange.
    for (const z of flanges) {
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * TAU + 0.2;
        cube(into.dark, [x + Math.cos(a) * (r + 0.08), y + Math.sin(a) * (r + 0.08), z], [0.07, 0.07, 0.13]);
      }
    }
    // The end face, its grille and the bezel round it.
    const face = new THREE.Mesh(new THREE.CircleGeometry(r + 0.03, 40), faceMaterial(side < 0));
    face.position.set(x, y, z1 + 0.002);
    face.name = side > 0 ? 'milano-drum-port' : 'milano-drum-starboard';
    g.add(face);
    const grille = new THREE.Mesh(new THREE.CircleGeometry(DRUM.grille, 32), grilleMaterial);
    grille.position.set(x, y, z1 + 0.045);
    g.add(grille);
    put(into.chrome, new THREE.TorusGeometry(DRUM.grille + 0.03, 0.03, 5, 28), [x, y, z1 + 0.045]);
    put(into.dark, new THREE.CylinderGeometry(DRUM.grille + 0.06, DRUM.grille + 0.06, 0.04, 28, 1, true), [x, y, z1 + 0.02], [Math.PI / 2, 0, 0]);
    put(into.machinery, new THREE.TorusGeometry(r + 0.02, 0.035, 5, 36), [x, y, z1 + 0.01]);
    // The cradles under it and the saddles over its top, and the slanted girders up to the ceiling.
    for (const z of [z1 - 0.5, z0 + 0.45]) {
      cube(into.dark, [x, DECK + 0.08, z], [1.1, 0.16, 0.3]);
      cube(into.machinery, [x + side * 0.55, DECK + 0.35, z], [0.12, 0.5, 0.26]);
    }
    for (const z of [z1 - 0.4, z1 - 1.85]) {
      cube(into.machinery, [x, y + r + 0.08, z], [0.5, 0.16, 0.36]);
      cube(into.dark, [x, y + r + 0.02, z], [0.62, 0.05, 0.4]);
      girder(into, [x - side * 0.1, y + r + 0.14, z], [side * 0.55, ROOF - 0.05, z + 0.35], 0.16, 0.24);
      pipe(into.chrome, [x + side * 0.2, y + r + 0.16, z - 0.12], [side * 0.9, ROOF - 0.12, z + 0.2], 0.025, 6);
    }
    // A box of plant on the floor in the drum's lee, and its hose up into the casing.
    cube(into.machinery, [side * 0.92, DECK + 0.22, z1 - 0.3], [0.22, 0.44, 0.3]);
    pipe(into.black, [side * 0.92, DECK + 0.44, z1 - 0.3], [x - side * 0.6, y - 0.2, z1 - 0.55], 0.03, 6);
  }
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
  for (let i = 1; i < 6; i += 1) {
    for (const s of [1, -1]) {
      const at = [0, 1, 2].map((d) => a[d] + (along[d] * i) / 6 + side.getComponent(d) * s * (wide / 2 + 0.004));
      block(into.black, at, [u, side.toArray(), up.toArray()], [0.05, 0.004, deep * 0.25]);
    }
  }
}

///////////////
// The ring frame
///////////////

// The great round ring frame between the drums and the table (frames 30, 35, 39): grey, segmented
// and bolted, lipped at both edges of its opening, its small lamps round the inside, a switch panel
// on its port side, standing on a sill each side; above the drums, the bulkhead between it and the
// lining.
function ringFrameAt(g, into, M) {
  const ring = bin();
  ringFrame(ring, [0, RINGS.y, RING], RINGS.r, RINGS.outer, 0.3, DECK, { sides: 40, bulbs: into.warm, lamps: [-1.2, -0.75, -0.3, 0.3, 0.75, 1.2] });
  for (const dz of [-1, 1]) ringFrame(ring, [0, RINGS.y, RING + dz * 0.17], RINGS.r - 0.04, RINGS.r + 0.08, 0.05, DECK, { sides: 40 });
  mesh(g, ring, M.ring, 'milano-ring');
  for (const side of [1, -1]) {
    cube(into.dark, [side * 2.15, DECK + 0.1, RING], [1.3, 0.2, 0.36]);
    cube(into.machinery, [side * 1.75, DECK + 0.45, RING], [0.2, 0.5, 0.34]);
  }
  // The switch panel on the ring's port side, upright on its forward face.
  const a = 1.32;
  const mid = (RINGS.r + RINGS.outer) / 2;
  const [px, py] = [mid * Math.sin(a), RINGS.y + mid * Math.cos(a)];
  cube(into.dark, [px, py, RING + 0.16], [0.2, 0.36, 0.03]);
  sign(g, 0.17, 0.32, switchPanel([[0.3, 0.16, LAMP.green], [0.55, 0.16, LAMP.red], [0.75, 0.3, LAMP.amber]]), { x: px, y: py, z: RING + 0.18, ppm: 400 });
  // The bulkhead above the drums, between the ring's outer edge and the lining, seen from both
  // sides, and the beam along its foot.
  const bulkhead = std(PALETTE.metal, { rough: 0.65, metal: 0.35, side: THREE.DoubleSide });
  const cut = DRUM.y + DRUM.r + 0.25;
  const roofX = Math.sqrt(Math.max(0, RINGS.outer ** 2 - (ROOF - RINGS.y) ** 2));
  const cutX = Math.sqrt(Math.max(0, RINGS.outer ** 2 - (cut - RINGS.y) ** 2));
  const a0 = Math.atan2(roofX, ROOF - RINGS.y);
  const a1 = Math.atan2(cutX, cut - RINGS.y);
  for (const side of [1, -1]) {
    const points = [[wallAt(RING, cut), cut], [wallAt(RING, ROOF), ROOF], [roofX, ROOF]];
    for (let k = 1; k < 8; k += 1) {
      const t = a0 + ((a1 - a0) * k) / 8;
      points.push([RINGS.outer * Math.sin(t), RINGS.y + RINGS.outer * Math.cos(t)]);
    }
    points.push([cutX, cut]);
    const wall = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(side * x, y)))), bulkhead);
    wall.position.z = RING;
    g.add(wall);
    rod(into.dark, [side * cutX, cut, RING], [side * wallAt(RING, cut), cut, RING], 0.1);
  }
}

///////////////
// The window of triangles
///////////////

// The wide faceted window in the aft wall (frames 32, 33): triangular panes in heavy frames, the
// solid plate at its foot, bolts round it, the gold view beyond. Its glass is kept so the jump can
// tint it.
function windowAft(g, own, into) {
  const z = AFT + 0.04;
  const view = lit('#FFFFFF');
  view.map = canvasTex(520, 360, goldView);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2 * WIN.half + 0.1, WY1 - WY0 + 0.1), view);
  glass.position.set(0, (WY0 + WY1) / 2, AFT - 0.03);
  glass.name = 'milano-window';
  g.add(glass);
  own.window = { material: view, colour: new THREE.Color('#FFFFFF') };
  const along = (x, y, nx, ny) => [[nx - x, ny - y, 0], [-(ny - y), nx - x, 0], [0, 0, 1]];
  OUTLINE.forEach(([x, y], i) => {
    const [nx, ny] = OUTLINE[(i + 1) % OUTLINE.length];
    block(into.dark, [(x + nx) / 2, (y + ny) / 2, z - 0.02], along(x, y, nx, ny), [Math.hypot(nx - x, ny - y) / 2 + 0.07, 0.1, 0.06]);
    for (let k = 1; k < 4; k += 1) {
      const l = Math.hypot(nx - x, ny - y);
      const [ox, oy] = [-(ny - y) / l, (nx - x) / l];
      cube(into.chrome, [x + ((nx - x) * k) / 4 - ox * 0.06, y + ((ny - y) * k) / 4 - oy * 0.06, z + 0.045], [0.025, 0.025, 0.02]);
    }
  });
  for (const [[x, y], [nx, ny]] of BARS) block(into.machinery, [(x + nx) / 2, (y + ny) / 2, z - 0.03], along(x, y, nx, ny), [Math.hypot(nx - x, ny - y) / 2, 0.035, 0.04]);
  tri(into.metal, ...PLATE.map(([x, y]) => [x, y, z - 0.04]), [0, 0, 1]);
  for (const [x, y] of [[-S3 + 0.12, MID - 0.08], [S3 - 0.12, MID - 0.08], [0, WY0 + 0.2]]) cube(into.dark, [x, y, z - 0.03], [0.025, 0.025, 0.02]);
}

///////////////
// The table and its clutter
///////////////

// The long table on its pedestal (frames 30, 31, 32, 35): the lit glass top in a dark rim over a
// thick sloping apron, one finned pedestal on a foot plate; on it cups, plates of food, a tablet, a
// sheet or two, tools, a gadget, the lamp on its post and the puzzle cube.
function table(g, own, into) {
  const [x0, z0] = [-TABLE.half[0], TABLE.z[0]];
  const [x1, z1] = [TABLE.half[0], TABLE.z[1]];
  const top = TABLE.top;
  const glass = lit('#FFFFFF');
  glass.map = canvasTex(120, 280, tableGlass);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 0.08, z1 - z0 - 0.08).rotateX(-Math.PI / 2), glass);
  sheet.position.set(0, top + 0.001, TABLE.at[1]);
  sheet.name = 'milano-table-glass';
  g.add(sheet);
  for (const [a, b] of [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]]) rod(into.dark, [a[0], top - 0.005, a[1]], [b[0], top - 0.005, b[1]], 0.05);
  cube(into.machinery, [0, top - 0.08, TABLE.at[1]], [x1 - x0, 0.1, z1 - z0], ['+v']);
  block(into.machinery, [0, top - 0.2, TABLE.at[1]], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [x1 - 0.12, 0.07, (z1 - z0) / 2 - 0.15], ['+v']);
  for (const s of [1, -1]) quad(into.machinery, [[s * x1, top - 0.13, z0], [s * x1, top - 0.13, z1], [s * (x1 - 0.12), top - 0.27, z1 - 0.15], [s * (x1 - 0.12), top - 0.27, z0 + 0.15]], [s, -1, 0]);
  // The pedestal and its fins, on a foot plate.
  cube(into.dark, [0, (DECK + top - 0.27) / 2, TABLE.at[1]], [0.18, top - 0.27 - DECK, 0.24]);
  for (const dz of [-1, 1]) block(into.machinery, [0, (DECK + top - 0.27) / 2, TABLE.at[1] + dz * 0.3], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.025, (top - 0.27 - DECK) / 2, 0.22]);
  cube(into.dark, [0, DECK + 0.025, TABLE.at[1]], [0.5, 0.05, 1.1]);

  // The clutter: cups, plates with food, the tablet, papers, tools, a gadget.
  const on = top + 0.005;
  for (const [x, z, r, hh] of [[0.22, 1.25, 0.036, 0.11], [-0.28, 1.7, 0.036, 0.11], [0.12, 2.75, 0.04, 0.1], [-0.18, 2.95, 0.03, 0.09]]) {
    put(into.white, new THREE.CylinderGeometry(r, r * 0.78, hh, 12, 1, true), [x, on + hh / 2, z]);
    put(into.black, new THREE.CircleGeometry(r * 0.92, 12), [x, on + hh * 0.8, z], [-Math.PI / 2, 0, 0]);
  }
  put(into.chrome, new THREE.CylinderGeometry(0.04, 0.04, 0.13, 10, 1, false), [0.3, on + 0.065, 2.35]);
  for (const [x, z] of [[-0.15, 1.15], [0.2, 2.05]]) {
    put(into.white, new THREE.CylinderGeometry(0.11, 0.08, 0.018, 16), [x, on + 0.009, z]);
    for (let k = 0; k < 3; k += 1) put(into.amber, new THREE.SphereGeometry(0.03, 6, 4), [x + 0.04 * Math.cos(k * 2.1), on + 0.022, z + 0.04 * Math.sin(k * 2.1)], [0, 0, 0], [1, 0.4, 0.8]);
  }
  // A wrench and a screwdriver.
  rod(into.chrome, [-0.3, on + 0.008, 2.3], [-0.12, on + 0.008, 2.42], 0.016);
  cube(into.chrome, [-0.31, on + 0.008, 2.29], [0.05, 0.016, 0.04]);
  rod(into.red, [0.05, on + 0.012, 1.45], [0.13, on + 0.012, 1.5], 0.024);
  rod(into.chrome, [0.13, on + 0.008, 1.5], [0.23, on + 0.008, 1.56], 0.008);
  // A gadget with a lit strip, as in the middle of the table in 30.
  cube(into.dark, [0.05, on + 0.04, 1.95], [0.18, 0.08, 0.12]);
  cube(into.amber, [0.05, on + 0.06, 1.889], [0.12, 0.02, 0.003]);
  // The tablet, its screen lit.
  cube(into.black, [-0.2, on + 0.008, 2.55], [0.2, 0.014, 0.27]);
  const tablet = sign(g, 0.17, 0.24, tabletFace, { x: -0.2, y: on + 0.016, z: 2.55, rx: -Math.PI / 2, ppm: 300 });
  tablet.rotation.z = 0.2;
  // Papers.
  for (const [x, z, turn] of [[0.15, 1.6, 0.3], [-0.22, 2.15, -0.5]]) panel(g, 0.21, 0.29, paper, [x, on + 0.003, z], 0, { ppm: 200 }).rotation.set(-Math.PI / 2, 0, turn);
  // The lamp on a post at the table's far end (frame 35): a foot, an upright with a bend and a lamp
  // head lit beneath.
  const [lx, lz] = [0.3, 2.95];
  put(into.dark, new THREE.CylinderGeometry(0.06, 0.07, 0.03, 10), [lx, on + 0.015, lz]);
  pipe(into.chrome, [lx, on + 0.03, lz], [lx, on + 0.36, lz], 0.012, 6);
  pipe(into.chrome, [lx, on + 0.36, lz], [lx - 0.06, on + 0.44, lz - 0.02], 0.012, 6);
  pipe(into.chrome, [lx - 0.06, on + 0.44, lz - 0.02], [lx - 0.06, on + 0.5, lz - 0.02], 0.012, 6);
  cube(into.dark, [lx - 0.06, on + 0.52, lz - 0.02], [0.08, 0.04, 0.06]);
  cube(into.warm, [lx - 0.06, on + 0.499, lz - 0.02], [0.06, 0.004, 0.045]);
  for (const k of [0.12, 0.22]) cube(into.machinery, [lx, on + k, lz], [0.035, 0.025, 0.035]);

  // The puzzle cube, toward the near end.
  own.cube = puzzle(g, [0.22, on, 1.55]);
}

///////////////
// The chairs
///////////////

// A swivel chair, its front toward +z: a foot and a chrome post, a seat of orange rolls on its pan,
// a back of orange-brown roll cushions in an open frame, `tall` over the seat (frames 30, 36).
function chair(tall = 0.62) {
  const c = fresh();
  put(c.dark, new THREE.CylinderGeometry(0.2, 0.25, 0.04, 10), [0, 0.02, 0]);
  pipe(c.chrome, [0, 0.04, 0], [0, SEAT - 0.08, 0], 0.035, 8);
  cube(c.dark, [0, SEAT - 0.06, 0], [0.44, 0.05, 0.42]);
  cube(c.cushion, [0, SEAT - 0.01, 0.01], [0.46, 0.06, 0.44]);
  rolls(c.cushion, [-0.22, SEAT + 0.02, 0.23], [1, 0, 0], [0, 0, -1], 0.44, 0.44, 3, [0, 1, 0], 0.04);
  for (const s of [1, -1]) rod(c.machinery, [s * 0.23, SEAT - 0.04, -0.2], [s * 0.23, SEAT + tall, -0.24], 0.04);
  rod(c.machinery, [-0.23, SEAT + tall, -0.24], [0.23, SEAT + tall, -0.24], 0.04);
  cube(c.dark, [0, SEAT + 0.08 + tall / 2, -0.25], [0.42, tall - 0.08, 0.03]);
  rolls(c.cushion, [-0.21, SEAT + 0.08, -0.232], [1, 0, 0], [0, 1, -0.06], 0.42, tall - 0.1, Math.round((tall - 0.1) / 0.11), [0, 0, 1], 0.06);
  return c;
}

function chairs(into) {
  for (const [x, z] of LAYOUT.chairs) setDown(into, chair(), [x, DECK, z], Math.atan2(-x, 0));
}

///////////////
// The holo screen
///////////////

// The holo screen hanging over the table's forward end (frames 31, 34, 35): a pane of dark glass in
// a thin red frame, a star map glowing on it, hung on two rods from the ceiling; and the switch panel
// of red and orange lamps on the bulkhead under it.
function screen(g, into) {
  const [x, y, z] = SCREEN.at;
  const [hw, hh] = [SCREEN.w / 2, SCREEN.h / 2];
  const face = sign(g, SCREEN.w, SCREEN.h, holoFace, { x, y, z, ry: Math.PI, ppm: 300, transparent: true, double: true, fog: false });
  face.name = 'milano-holo-screen';
  const frame = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  frame.forEach(([a, b], i) => {
    const [c, d] = frame[(i + 1) % 4];
    rod(into.redLamp, [x + a, y + b, z], [x + c, y + d, z], 0.012);
  });
  for (const s of [1, -1]) {
    rod(into.chrome, [x + s * (hw - 0.12), y + hh, z], [x + s * (hw - 0.12), ROOF, z], 0.018);
    cube(into.dark, [x + s * (hw - 0.12), ROOF - 0.03, z], [0.08, 0.06, 0.08]);
    cube(into.dark, [x + s * (hw - 0.12), y + hh + 0.02, z], [0.05, 0.04, 0.03]);
  }
  // The switch panel on the forward wall's lounge face, under the screen.
  const [px, py] = [-0.78, DECK + 1.05];
  cube(into.dark, [px, py, NEAR - 0.02], [0.26, 0.56, 0.04]);
  sign(g, 0.22, 0.5, switchPanel([[0.3, 0.12, LAMP.red], [0.7, 0.12, LAMP.red], [0.5, 0.26, LAMP.orange]], 2), { x: px, y: py, z: NEAR - 0.041, ry: Math.PI, ppm: 400 });
  for (const [dx, dy, key] of [[-0.05, 0.19, 'redLamp'], [0.05, 0.19, 'redLamp'], [0, 0.12, 'orangeLamp']]) cube(into[key], [px + dx, py + dy, NEAR - 0.045], [0.03, 0.03, 0.01]);
}

///////////////
// The bench and its stair
///////////////

// The padded bench to starboard (frame 31): a base, an orange-brown padded seat and a back of rolls
// against the lining, a grab rail along the wall; and behind it the steep stair with its stringers,
// open treads and rails, rising aft up the wall into the ceiling.
function bench(into) {
  const [x, z] = BENCH.at;
  const [hx, hz] = BENCH.half;
  const seat = DECK + 0.45;
  cube(into.dark, [x, DECK + 0.18, z], [2 * hx - 0.1, 0.36, 2 * hz - 0.06]);
  cube(into.machinery, [x, DECK + 0.38, z], [2 * hx, 0.04, 2 * hz]);
  rolls(into.roll, [x - hx + 0.12, seat - 0.05, z - hz], [0, 0, 1], [1, 0, 0], 2 * hz, 2 * hx - 0.12, 3, [0, 1, 0], 0.06);
  const backX = -wallAt(z, DECK + 0.8) + 0.12;
  cube(into.dark, [backX - 0.03, seat + 0.33, z], [0.04, 0.6, 2 * hz]);
  rolls(into.roll, [backX, seat + 0.05, z + hz], [0, 0, -1], [0, 1, 0], 2 * hz, 0.58, 4, [1, 0, 0], 0.06);
  for (const dz of [-hz + 0.1, hz - 0.1]) cube(into.chrome, [backX + 0.02, seat + 0.78, z + dz], [0.06, 0.03, 0.03]);
  pipe(into.chrome, [backX + 0.05, seat + 0.78, z - hz + 0.05], [backX + 0.05, seat + 0.78, z + hz - 0.05], 0.018, 6);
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
  for (let i = 1; i < steps; i += 1) block(into.machinery, at(i / steps), [across, [0, 1, 0], [along[0], 0, along[2]]], [width, 0.018, 0.09]);
  // The dark opening it climbs into.
  const [ox, oz] = [head[0] + 0.05, head[2] - 0.1];
  quad(into.black, [[ox - 0.3, ROOF - 0.004, oz - 0.35], [ox + 0.3, ROOF - 0.004, oz - 0.35], [ox + 0.3, ROOF - 0.004, oz + 0.35], [ox - 0.3, ROOF - 0.004, oz + 0.35]], [0, -1, 0]);
}

///////////////
// The side run to the hex door
///////////////

// Along the starboard side forward to the hex door (frame 36): the workbench with its drawers, its
// instruments, a vice and the tall orange canister; its padded chair; the hydraulic struts on the
// ribbed wall.
function sideRun(g, into) {
  const [x, z] = WORK.at;
  const [hx, hz] = WORK.half;
  const top = DECK + 0.82;
  cube(into.dark, [x, (DECK + top) / 2, z], [2 * hx, top - DECK, 2 * hz]);
  for (let i = 0; i < 3; i += 1) {
    cube(into.machinery, [x + hx + 0.005, DECK + 0.2 + i * 0.22, z], [0.01, 0.18, 2 * hz - 0.1]);
    cube(into.chrome, [x + hx + 0.02, DECK + 0.25 + i * 0.22, z], [0.02, 0.02, 0.2]);
  }
  cube(into.machinery, [x, top + 0.02, z], [2 * hx + 0.04, 0.04, 2 * hz + 0.04]);
  // The instruments on its aft end, toward the chair, and the box on its top.
  panel(g, 2 * hx - 0.06, 0.42, benchFace, [x, DECK + 0.55, z - hz - 0.002], Math.PI, { ppm: 300 });
  cube(into.machinery, [x - 0.05, top + 0.2, z + 0.15], [0.36, 0.32, 0.5]);
  panel(g, 0.3, 0.26, benchFace, [x + 0.131, top + 0.2, z + 0.15], Math.PI / 2, { ppm: 300 });
  cube(into.dark, [x, top + 0.05, z - 0.25], [0.12, 0.06, 0.16]);
  cube(into.chrome, [x, top + 0.11, z - 0.25], [0.04, 0.06, 0.1]);
  // The tall orange canister on its stand, lit.
  put(into.dark, new THREE.CylinderGeometry(0.07, 0.07, 0.04, 12), [x + 0.1, top + 0.06, z - 0.32]);
  put(into.orangeLamp, new THREE.CylinderGeometry(0.055, 0.055, 0.3, 12, 1, true), [x + 0.1, top + 0.23, z - 0.32]);
  for (const dy of [0.08, 0.23, 0.38]) put(into.chrome, new THREE.CylinderGeometry(0.062, 0.062, 0.025, 12, 1, true), [x + 0.1, top + dy, z - 0.32]);
  put(into.dark, new THREE.CylinderGeometry(0.04, 0.06, 0.04, 12), [x + 0.1, top + 0.41, z - 0.32]);

  // Its chair, facing forward to the bench.
  setDown(into, chair(0.78), [LAYOUT.sideChair[0], DECK, LAYOUT.sideChair[1]], 0);

  // The hydraulic struts on the wall: a dark body low with a red sleeve, a chrome rod up to a
  // clevis high (frame 36).
  for (const zs of [1.4, 2.25, 3.95]) {
    const low = onLining(-1, zs, DECK + 0.55, 0.12);
    const high = onLining(-1, zs + 0.35, ROOF - 0.35, 0.12);
    const point = (t) => low.map((v, d) => v + (high[d] - v) * t);
    pipe(into.black, low, point(0.55), 0.05, 8);
    pipe(into.red, point(0.35), point(0.45), 0.056, 8);
    pipe(into.chrome, point(0.55), high, 0.025, 6);
    for (const p of [low, high]) cube(into.machinery, p, [0.1, 0.1, 0.1]);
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
  cube(into.machinery, [x, DECK + 0.4, z], [0.2, 0.8, 1.2]);
  cube(into.dark, [x - 0.102, DECK + 0.45, z], [0.01, 0.6, 1.0]);
  for (let i = 0; i < 4; i += 1) cube(into.chrome, [x - 0.11, DECK + 0.25 + i * 0.12, z - 0.35], [0.02, 0.03, 0.12]);
  panel(g, 0.42, 0.3, consoleFace, [x - 0.109, DECK + 0.6, z + 0.25], -Math.PI / 2, { ppm: 300 });
  const upper = onLining(1, z, WAIST + 0.35, 0.16);
  cube(into.dark, upper, [0.3, 0.4, 0.9]);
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
  cube(into.pale, [x, top - 0.02, z], [2 * hx + 0.04, 0.04, 2 * hz + 0.04]);
  panel(g, 2 * hz - 0.1, top - DECK - 0.25, consoleFace, [x - hx - 0.003, (DECK + top) / 2 + 0.05, z], -Math.PI / 2, { ppm: 300 });
  cube(into.dark, [x - hx + 0.03, DECK + 0.06, z], [0.06, 0.12, 2 * hz]);
  // The pot and its soil.
  const [px, py, pz] = GROOT.pot;
  const vessel = bin();
  put(vessel, new THREE.CylinderGeometry(0.075, 0.056, GROOT.high, 18, 1, true), [px, py + GROOT.high / 2, pz]);
  put(vessel, new THREE.CircleGeometry(0.056, 18), [px, py + 0.002, pz], [Math.PI / 2, 0, 0]);
  put(vessel, new THREE.TorusGeometry(0.073, 0.005, 4, 18), [px, py + GROOT.high, pz], [Math.PI / 2, 0, 0]);
  mesh(g, vessel, std('#E7E4DC', { rough: 0.8, flat: false }), 'milano-groot-pot');
  put(into.black, new THREE.CircleGeometry(0.071, 18), [px, py + GROOT.high - 0.012, pz], [-Math.PI / 2, 0, 0]);
  own.groot = groot(g, [px, py + GROOT.high - 0.012, pz]);
}

// Groot, a twig sapling (frame 29), standing at `at` facing the aisle: legs and a trunk of twisted
// strands, thin arms, a head crowned with twigs. Each part that moves is a mesh of each material
// in it.
function groot(g, at) {
  const bark = std('#6E4E33', { rough: 0.95 });
  const twig = std('#8A6A4A', { rough: 0.95 });
  const ink = std('#141210', { rough: 0.5 });
  const root = part(g, 'milano-groot', at);
  root.rotation.y = -Math.PI / 2;
  const made = (parent, material, fill) => {
    const into = bin();
    fill(into);
    return mesh(parent, into, material);
  };
  const body = part(root, '');
  made(body, bark, (b) => {
    for (const s of [-1, 1]) put(b, new THREE.CylinderGeometry(0.008, 0.012, 0.07, 5), [s * 0.012, 0.035, 0], [0, 0, s * 0.14]);
    for (let k = 0; k < 3; k += 1) {
      const a = (k / 3) * TAU;
      put(b, new THREE.CylinderGeometry(0.008, 0.01, 0.09, 5), [0.007 * Math.cos(a), 0.11, 0.007 * Math.sin(a)], [0, a, 0.18]);
    }
    put(b, new THREE.CylinderGeometry(0.014, 0.017, 0.08, 6), [0, 0.11, 0]);
  });
  const head = part(body, '', [0, 0.152, 0]);
  made(head, bark, (b) => put(b, new THREE.SphereGeometry(0.036, 10, 8), [0, 0.04, 0], [0, 0, 0], [0.9, 1.15, 0.85]));
  made(head, twig, (b) => {
    for (let k = 0; k < 9; k += 1) {
      const a = (k / 9) * TAU;
      const lean = 0.35 + 0.35 * hash(k, 71);
      const long = 0.035 + 0.03 * hash(k, 73);
      put(b, new THREE.CylinderGeometry(0.002, 0.004, long, 4), [0.018 * Math.cos(a), 0.075 + long * 0.4, 0.016 * Math.sin(a)], [lean * Math.sin(a), 0, -lean * Math.cos(a)]);
    }
  });
  const mouth = made(head, ink, (b) => cube(b, [0, 0.022, 0.031], [0.012, 0.003, 0.004]));
  // His eyes, in a group at their own height so a blink closes them where they are.
  const eyes = part(head, '', [0, 0.045, 0.029]);
  made(eyes, ink, (b) => {
    for (const s of [-1, 1]) put(b, new THREE.SphereGeometry(0.0065, 6, 5), [s * 0.013, 0, 0]);
  });
  const arms = [-1, 1].map((s) => {
    const arm = part(body, '', [s * 0.016, 0.14, 0]);
    made(arm, bark, (b) => {
      put(b, new THREE.CylinderGeometry(0.0045, 0.004, 0.07, 4), [0, -0.035, 0]);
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
  }
  // The conduit: three pipes along each side where the upper wall meets the ceiling, and their
  // brackets at each rib.
  for (const s of [1, -1]) {
    for (let k = 0; k < 3; k += 1) {
      const run = STATIONS.map((z) => onLining(s, z, ROOF - 0.1 - k * 0.12, 0.08 + 0.02 * k));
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
  add(LAMP.warm, 4.2, 7, [0.1, ROOF - 0.45, 1.6]);
  add('#FFC878', 3.4, 6.5, [0, 3.7, -3.6]);
  add('#FFE2B8', 2.4, 5, [-1.8, ROOF - 0.4, 2.8]);
  g.add(new THREE.HemisphereLight('#AEB6C0', '#3A332C', 0.55));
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
  if (own.window) own.window.material.color.copy(own.window.colour).lerp(tint, wash);
  const aft = own.lights[1];
  if (aft) {
    aft.light.color.copy(aft.colour).lerp(tint, wash);
    aft.light.intensity = aft.power * (1 + 0.8 * wash);
  }
}
