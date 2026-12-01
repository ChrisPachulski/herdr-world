// The Milano's round belly hatch and boarding ladder (18), the hatch bay's service runs (19),
// and the blue bulkhead door and ladder between decks (27, 30, 36). All fit the floors in plan.js.
import { THREE, std, canvasTex, fitFont, glow, sign, text } from '../../../storyboard/rig.js';
import { between } from '../stock.js';
import {
  AREAS as ALL_AREAS, DOORWAYS as ALL_DOORWAYS, HATCH, LADDER, BELLY, DECK, ROOF, COCKPIT,
  WAIST, WALL, FORE, BAY_END, QUARTERS_END, LAYOUT, CLIMB, STEP, THRESHOLD, BOARDING_LANE, tread, wallAt,
} from './plan.js';
import { FACE, LAMP, lit, materials, bin, cube, hash, mesh, pipe, quad, rod, squareLamp } from './kit.js';

export const AREAS = ALL_AREAS.ways;
export const DOORWAYS = ALL_DOORWAYS.ways;

const TAU = 2 * Math.PI;
const [HX, HZ] = HATCH.at;
const HEX = LAYOUT.hex;
const MIDDLE = 0.45;                               // the half-width of the forward wall's centre panel
const SHIFT = 1.03;                                // the door slides toward the middle of the wall
const NEAR_DOOR = 1.9;                             // metres from the door at which it opens
const RIM_TOP = 0.11;                              // the collar above the floor
const HEEL_TRAVEL = 0.4;                           // the hinge shroud retracts below the deck
const LEAF = { r: 0.72, y: DECK + 0.27, z: HZ + 0.71, thick: LAYOUT.hatchDoor.thick };
const SHAFT = LAYOUT.shaft;
const LADDER_Z = LAYOUT.ladder.z;
const RAIL = LAYOUT.ladder.half;

const bins = (...keys) => Object.fromEntries(keys.map((key) => [key, bin()]));
const flush = (group, parts, palette) => {
  for (const [key, into] of Object.entries(parts)) mesh(group, into, palette[key]);
};

function group(parent, name, at = [0, 0, 0], area) {
  const made = new THREE.Group();
  made.name = name;
  made.position.set(...at);
  if (area) made.userData.area = area;
  parent.add(made);
  return made;
}

// Geometry drawn in room coordinates can be attached to a control with a local origin.
function placed(parent, parts, palette) {
  flush(parent, parts, palette);
  for (const child of parent.children) child.position.copy(parent.position).negate();
}

function palette() {
  const steel = (colour, metal = 0.28, emissive = colour, ei = 0.07) => std(colour, { rough: 0.66, metal, emissive, ei });
  const wear = canvasTex(512, 128, (pen, w, h) => {
    pen.fillStyle = '#EDEDEB';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 180; i += 1) {
      pen.fillStyle = i % 3 ? 'rgba(56,58,45,0.09)' : 'rgba(255,255,244,0.23)';
      pen.fillRect(hash(i, 1) * w, hash(i, 2) * h, 2 + hash(i, 3) * 15, 1 + hash(i, 4) * 2);
    }
  });
  const rotor = canvasTex(256, 64, (pen, w, h) => {
    pen.fillStyle = '#77776C';
    pen.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) {
      pen.fillStyle = '#292D30';
      for (let y = 3; y < h - 4; y += 8) pen.fillRect(x + 2, y, 3, 5);
      pen.fillStyle = '#9D9C8A';
      pen.fillRect(x, 0, 1, h);
    }
  });
  const ribbing = canvasTex(128, 32, (pen, w, h) => {
    pen.fillStyle = '#6A6B61';
    pen.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) {
      pen.fillStyle = '#363C3D';
      pen.fillRect(x, 0, 3, h);
      pen.fillStyle = '#96978A';
      pen.fillRect(x + 4, 0, 2, h);
    }
  });
  ribbing.wrapS = THREE.RepeatWrapping;
  ribbing.repeat.x = 5;

  const M = {
    ...materials(),
    skin: steel('#454B4D'),
    inner: steel('#535A59'),
    panel: steel('#3C4548'),
    seam: steel('#262D30', 0.15),
    bracket: steel('#657070'),
    shaft: steel('#566064', 0.24, '#4A5559', 0.26),
    footwell: steel('#53585A', 0.25, '#525B61', 0.24),
    alloy: steel('#93978D', 0.28, '#8D9488', 0.22),
    tread: steel('#A3A69A', 0.2, '#A4AA9C', 0.26),
    rim: steel('#939182', 0.22),
    leaf: steel('#57594C'),
    brass: steel('#80714E', 0.45),
    jamb: steel('#324455', 0.23, '#344C64', 0.18),
    blue: steel('#314B68', 0.22, '#394F6D', 0.28),
    bevel: steel('#546777', 0.25, '#5A7182', 0.17),
    pull: steel('#9BA5AC', 0.3, '#B1BBC0', 0.21),
    copper: steel('#875F46'),
    wire: steel('#596D80'),
    grille: new THREE.MeshStandardMaterial({ map: rotor, roughness: 0.68, metalness: 0.27, emissive: '#747466', emissiveIntensity: 0.09 }),
    corrugated: new THREE.MeshStandardMaterial({ map: ribbing, roughness: 0.66, metalness: 0.27, emissive: '#636A62', emissiveIntensity: 0.12 }),
    white: lit('#D4DEDC'),
    warm: lit(LAMP.square),
    redLamp: lit(LAMP.red),
  };
  M.rim.map = wear;
  M.leaf.map = wear;
  return M;
}

function make(parent, geometry, material, at, name = '') {
  const made = new THREE.Mesh(geometry, material);
  made.position.set(...at);
  made.name = name;
  parent.add(made);
  return made;
}

// A turned profile. Material bands share its vertices, so the metal shades around the cylinder.
function turned(parent, profile, surfaces, at, { sides = 24, turn = 0, name = '' } = {}) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
  const bands = profile.length - 1;
  const index = geometry.getIndex();
  const order = [];
  for (let i = 0; i < surfaces.length; i += 1) {
    const start = order.length;
    for (let band = 0; band < bands; band += 1) {
      if (profile[band][2] !== i) continue;
      for (let side = 0; side < sides; side += 1) {
        const k = (side * bands + band) * 6;
        for (let j = 0; j < 6; j += 1) order.push(index.getX(k + j));
      }
    }
    geometry.addGroup(start, order.length - start, i);
  }
  geometry.setIndex(order);
  const made = make(parent, geometry, surfaces, at, name);
  made.rotation.x = turn;
  return made;
}

function outline(parent, points, z, depth, material, name = '') {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return make(parent, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), material, [0, 0, z], name);
}

const polar = (x, y, z, r, a) => [x + r * Math.sin(a), y, z + r * Math.cos(a)];

function label(parent, content, w, h, at, pose = {}) {
  return sign(parent, w, h, (pen, width, height) => {
    pen.fillStyle = '#292F32';
    pen.fillRect(0, 0, width, height);
    pen.strokeStyle = '#777F7B';
    pen.lineWidth = 2;
    pen.strokeRect(2, 2, width - 4, height - 4);
    text(pen, content, width / 2, height / 2, {
      font: fitFont(pen, content, width * 0.8, height * 0.62, FACE, 700, 0),
      color: '#D4D3C6', align: 'center', base: 'middle',
    });
  }, { x: at[0], y: at[1], z: at[2], ppm: 750, ...pose });
}

///////////////
// The way aboard
///////////////

const KNEE = [HX, tread(STEP.to), STEP.to];
const LANDING = [HX, KNEE[1], KNEE[2] - 0.06];
const FOOT = [HX, 0, STEP.from];
const HEAD = [HX, DECK, LADDER.head + 0.045];

// The sloping foot follows the walking floor. The steep run puts its rungs in the aft half of the
// tube so they can be seen from below and held while facing aft. A recessed plate backs the treads.
function boardingLadder(parent, M, exterior) {
  const P = bins('bracket', 'tread', 'seam', 'brass');
  const width = LADDER.half;
  const span = (p, x, drop = 0) => [p[0] + x, p[1] - drop, p[2]];
  const backing = (a, b) => quad(P.seam, [span(a, -width, 0.029), span(a, width, 0.029),
    span(b, width, 0.029), span(b, -width, 0.029)], [0, 1, 0]);
  for (const [a, b, count] of [[FOOT, KNEE, 4], [LANDING, HEAD, 6]]) {
    const point = (t) => {
      const y = a[1] + (b[1] - a[1]) * t;
      const bow = a === LANDING ? 0.32 * Math.sin(t * Math.PI) ** 2 * between(t, 0.18, 0.5) : 0;
      return [HX, y, a[2] + (b[2] - a[2]) * t + bow];
    };
    const rails = a === LANDING ? [a, point(0.33), point(0.66), b] : [a, b];
    for (let i = 1; i < rails.length; i += 1) {
      for (const side of [-1, 1]) {
        const x = side * (width + 0.014);
        rod(P.bracket, span(rails[i - 1], x, 0.02), span(rails[i], x, 0.02), 0.038);
      }
    }
    if (a === FOOT) backing(a, b);
    for (let i = 0; i < count; i += 1) {
      const [, y, z] = point((i + 0.29) / count);
      cube(P.tread, [HX, y - 0.015, z], [2 * width, 0.04, a === LANDING ? 0.081 : 0.055], ['+u', '-u']);
    }
  }
  backing(KNEE, LANDING);
  for (const side of [-1, 1]) cube(P.brass, [HX + side * 0.22, 0.051, STEP.from - 0.07], [0.08, 0.016, 0.07], ['-v']);
  if (exterior) flush(parent, P, M);
  else placed(parent, P, M);
}

// The small bands of white spill run down the wall between its dark seams. The sides retain their
// shading, with a bevel above and below the short straight section through the hull.
function shaftLining(parent, M, exterior) {
  const y0 = BELLY - 0.019;
  const y1 = DECK + 0.009;
  const r = HATCH.r + 0.011;
  const shell = make(parent, new THREE.CylinderGeometry(r, r, y1 - y0, exterior ? 16 : 28, 1, true),
    M.inner.clone(), [HX, (y0 + y1) / 2, HZ], 'milano-belly-tube');
  shell.material.side = THREE.BackSide;
  shell.material.emissive.set('#626964');
  shell.material.emissiveIntensity = 0.37;
  shell.material.vertexColors = true;
  const position = shell.geometry.attributes.position;
  const spill = [];
  for (let i = 0; i < position.count; i += 1) {
    const light = position.getY(i) > 0 ? 1.0 : 0.50;
    spill.push(light, light, light);
  }
  shell.geometry.setAttribute('color', new THREE.Float32BufferAttribute(spill, 3));
  const P = bins('seam', 'white', 'alloy');
  for (const angle of [-1.46, 1.46, -0.56, 0.56]) {
    const lower = y0 + 0.025;
    const upper = y1 - 0.04;
    const facing = [-Math.sin(angle), 0, -Math.cos(angle)];
    const strip = (into, radius, wide, lo, hi) => {
      const a = angle - wide;
      const b = angle + wide;
      quad(into, [polar(HX, lo, HZ, radius, a), polar(HX, lo, HZ, radius, b),
        polar(HX, hi, HZ, radius, b), polar(HX, hi, HZ, radius, a)], facing);
    };
    strip(P.seam, r - 0.013, 0.108, lower, upper);
    strip(P.white, r - 0.016, 0.052, lower + 0.03, upper - 0.035);
    strip(P.alloy, r - 0.017, 0.074, upper - 0.034, upper - 0.014);
  }
  mesh(parent, P.seam, M.seam);
  mesh(parent, P.white, M.white, 'milano-tube-light-strips');
  mesh(parent, P.alloy, M.alloy);
}

// `hatch` is the hull model's belly door on its hinge (hull.glb's node 'hatch'); without one the door is built here.
export function outer(g, m, hatch = null) {
  const M = palette();
  const door = hatch ?? group(g, 'milano-belly-hinge', [HX, BELLY, LADDER.head]);
  if (hatch) hatch.name = 'milano-belly-hinge';
  else {
    make(door, new THREE.CylinderGeometry(HATCH.r + 0.016, HATCH.r + 0.016, 0.062, 16),
      [M.alloy, M.inner, M.skin], [0, -0.032, HATCH.r], 'milano-belly-door');
    const ribs = bin();
    for (const x of [-0.29, 0, 0.29]) rod(ribs, [x, -0.071, 0.21], [x, -0.071, 0.89], 0.034);
    mesh(door, ribs, M.bracket);
  }

  const steps = group(g, 'milano-belly-ladder');
  boardingLadder(steps, M, true);
  shaftLining(g, M, true);
  const collar = turned(g, [
    [0.55, 0.03, 2], [0.55, -0.036, 0], [0.59, -0.073, 1],
    [0.69, -0.073, 1], [0.74, -0.013, 0], [0.78, 0.026],
  ], [M.skin, M.alloy, M.bracket], [HX, BELLY, HZ], { sides: 20, name: 'milano-belly-collar' });
  // Recess the forward arc into the skin above the lower-rung approach.
  const vertices = collar.geometry.getAttribute('position');
  const [sill] = BOARDING_LANE.z;
  for (let i = 0; i < vertices.count; i += 1) {
    const fore = between(HZ + vertices.getZ(i), sill - 0.16, sill - 0.08);
    const across = 1 - between(Math.abs(vertices.getX(i)), BOARDING_LANE.half + 0.11, HATCH.rim);
    vertices.setY(i, vertices.getY(i) + 0.105 * fore * across);
  }
  collar.geometry.computeVertexNormals();
  const P = bins('bracket', 'seam', 'skin');
  for (const side of [-1, 1]) {
    const x = HX + side * 0.38;
    pipe(P.bracket, [x - 0.065, BELLY - 0.018, LADDER.head], [x + 0.065, BELLY - 0.018, LADDER.head], 0.048, 6);
    rod(P.skin, [HX + side * 0.57, BELLY - 0.018, HZ + 0.48], [HX + side * 0.48, BELLY - 0.018, HZ + 1.47], 0.05);
    for (const z of [HZ + 0.6, HZ + 1.23]) cube(P.seam, [HX + side * 0.58, BELLY - 0.027, z], [0.14, 0.02, 0.074], ['+v']);
  }
  flush(g, P, M);
  doors(0, { hatch: door, ladder: steps });
  return { hatch: door, ladder: steps };
}

export function doors(ajar, parts = {}, room = null) {
  const swing = between(ajar, 0, 0.5);
  const drop = between(ajar, 0.4, 1);
  if (parts.hatch) parts.hatch.rotation.x = (Math.PI / 2 + 0.08) * swing;
  if (parts.ladder) {
    parts.ladder.visible = drop > 0.001;
    parts.ladder.position.set(0, DECK * (1 - drop), (LADDER.head - LADDER.foot) * (1 - drop));
  }
  const own = room?.ways;
  if (own?.door) own.door.rotation.x = (Math.PI / 2) * between(ajar, 0, 0.6);
  if (own?.heel) own.heel.position.y = -HEEL_TRAVEL * (1 - between(ajar, 0.6, 0.86));
}

export function cockpit(g) {
  for (const side of [-1, 1]) glow(g, '#D8E5DF', 0.7, HX + side * 0.38, BELLY - 0.035, HZ, 0.17);
  return {};
}

function tube(hatch, M) {
  shaftLining(hatch, M, false);
  boardingLadder(group(hatch, 'milano-hatch-ladder', [HX, DECK / 2, HZ]), M, false);
  const liner = bins('white', 'alloy', 'bracket', 'shaft', 'footwell');
  const profile = [[BELLY - 0.02, 0.57], [BELLY - 0.11, 0.64], [1.48, 0.66], [1.40, 0.70], [0.72, 0.80]];
  for (let i = 0; i < 14; i += 1) {
    const a = 1.30 + i * (TAU - 2.60) / 14;
    const b = 1.30 + (i + 1) * (TAU - 2.60) / 14;
    const face = [-Math.sin((a + b) / 2), 0.24, -Math.cos((a + b) / 2)];
    for (let j = 1; j < profile.length; j += 1) {
      const [hi, lo] = [profile[j - 1], profile[j]];
      const p = ([y, r], angle) => polar(HX, y, HZ, r, angle);
      quad(liner[['bracket', 'alloy', 'bracket', 'shaft'][j - 1]], [p(hi, a), p(hi, b), p(lo, b), p(lo, a)], face);
    }
    if (i % 3 !== 1) continue;
    const stripe = ([y, r], angle) => polar(HX, y, HZ, r - 0.018, angle);
    const hi = [BELLY - 0.125, 0.645];
    const lo = [1.51, 0.66];
    quad(liner.white, [stripe(hi, a + 0.05), stripe(hi, b - 0.05), stripe(lo, b - 0.05), stripe(lo, a + 0.05)], face);
    const bottom = [0.76, 0.801];
    const lip = [1.39, 0.705];
    quad(liner.footwell, [stripe(lip, a + 0.037), stripe(lip, b - 0.037),
      stripe(bottom, b - 0.037), stripe(bottom, a + 0.037)], face);
  }
  const spill = M.shaft.clone();
  spill.vertexColors = true;
  spill.emissiveIntensity = 0.31;
  const lower = mesh(hatch, liner.shaft, spill, 'milano-shaft-lining');
  const gradient = [];
  for (let i = 1; i < liner.shaft.position.length; i += 3) {
    const level = 0.54 + 0.46 * between(liner.shaft.position[i], 0.72, 1.4);
    gradient.push(level * 0.91, level, level);
  }
  lower.geometry.setAttribute('color', new THREE.Float32BufferAttribute(gradient, 3));
  const { shaft, ...fittings } = liner;
  flush(hatch, fittings, M);
  const ring = group(hatch, 'milano-hatch-rim', [HX, DECK, HZ]);
  turned(ring, [
    [0.797, -0.016, 0], [0.792, 0.045, 1], [0.764, 0.09, 0],
    [0.754, 0.093, 2], [0.714, RIM_TOP, 2], [0.651, RIM_TOP, 0],
    [0.629, 0.084, 1], [0.628, 0.074, 2], [0.594, 0.072, 2],
    [0.574, 0.034, 0], [0.549, 0.023, 1], [0.549, -0.13],
  ], [M.rim, M.skin, M.alloy], [0, 0, 0], { sides: 28, name: 'milano-collar-deck' });
  const P = bins('seam', 'brass', 'alloy');
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * TAU;
    cube(P.seam, polar(0, 0.1, 0, 0.736, a), [0.024, 0.012, 0.024], ['-v']);
  }
  for (const side of [-1, 1]) {
    const [x, z] = [side * 0.255, -0.604];
    pipe(P.alloy, [x, -0.025, z], [x, 0.115, z], 0.027, 6);
    planeArrow(P.brass, x, RIM_TOP + 0.002, 0.64, side);
  }
  flush(ring, P, M);
  label(ring, 'HATCH 2', 0.17, 0.048, [-0.688, RIM_TOP + 0.003, 0.025], { rx: -Math.PI / 2, rz: Math.PI / 2 });
  const ground = make(hatch, new THREE.CircleGeometry(1.6, 16), M.footwell, [HX, 0.002, HZ + 0.3]);
  ground.rotation.x = -Math.PI / 2;
}

// Short chevrons on the approach edge point into the hatch, away from the ascending rider.
function planeArrow(into, x, y, z, side) {
  const a = [x + side * 0.055, y, z];
  const b = [x + side * 0.013, y, z - 0.031];
  const c = [x + side * 0.028, y, z - 0.04];
  const d = [x + side * 0.070, y, z - 0.009];
  quad(into, [a, b, c, d], [0, 1, 0]);
}

///////////////
// The hatch bay
///////////////

// The leaf is built standing, then tipped flat around its forward hinge when the hatch is shut.
// The rings and riveted wedges are on the face that comes into view when the leaf stands up.
function innerLeaf(hatch, M) {
  const hinge = group(hatch, 'milano-hatch-pivot', [HX, LEAF.y, LEAF.z]);
  const leaf = group(hinge, 'milano-hatch-door');
  leaf.rotation.x = -Math.PI / 2;
  const { r, thick } = LEAF;
  const back = make(leaf, new THREE.CylinderGeometry(r, r, thick, 20), M.skin, [0, r, -thick / 2]);
  back.rotation.x = Math.PI / 2;
  turned(leaf, [
    [r, 0, 0], [0.70, 0.024, 1], [0.641, 0.024, 1], [0.632, 0.012, 2],
    [0.605, 0.012, 2], [0.589, 0.038, 1], [0.511, 0.038, 1],
    [0.493, 0.015, 0], [0.361, 0.015, 0], [0.346, 0.028, 1],
    [0.172, 0.028, 1], [0.155, 0.052, 0], [0, 0.052],
  ], [M.leaf, M.rim, M.seam], [0, r, -thick], { sides: 20, turn: -Math.PI / 2 });

  const P = bins('brass', 'bracket', 'seam', 'alloy');
  const point = (radius, angle, depth) => [radius * Math.cos(angle), r + radius * Math.sin(angle), -thick - depth];
  const aft = [0, 0, -1];
  for (const side of [-1, 1]) {
    const mid = side === 1 ? 0 : Math.PI;
    for (let i = 0; i < 8; i += 1) {
      const a = mid - 1.19 + (2.38 * i) / 8;
      const b = a + 2.38 / 8;
      quad(P.brass, [point(0.379, a, 0.019), point(0.477, a, 0.019),
        point(0.477, b, 0.019), point(0.379, b, 0.019)], aft);
      quad(P.seam, [point(0.403, a, 0.021), point(0.415, a, 0.021),
        point(0.415, b, 0.021), point(0.403, b, 0.021)], aft);
    }
    const at = (x, d, lift) => [x, r + side * d, -thick - lift];
    quad(P.bracket, [at(-0.066, 0.168, 0.06), at(-0.153, 0.61, 0.06),
      at(0.153, 0.61, 0.06), at(0.066, 0.168, 0.06)], aft);
    for (const s of [-1, 1]) {
      quad(P.seam, [at(s * 0.066, 0.168, 0.029), at(s * 0.153, 0.61, 0.029),
        at(s * 0.153, 0.61, 0.06), at(s * 0.066, 0.168, 0.06)], [s, 0, 0]);
    }
    cube(P.bracket, [side * 0.23, 0.018, -thick / 2], [0.145, 0.135, 0.147]);
  }
  for (let i = 0; i < 12; i += 1) {
    const a = (i * TAU) / 12;
    cube(P.seam, point(0.675, a, 0.027), [0.024, 0.024, 0.019], ['+w']);
    const [x, y, z] = point(0.675, a, 0.039);
    quad(P.alloy, [[x - 0.006, y - 0.003, z], [x + 0.006, y - 0.003, z],
      [x + 0.006, y + 0.003, z], [x - 0.006, y + 0.003, z]], aft);
  }
  for (const side of [-1, 1]) rod(P.seam, [side * 0.2, r, 0.005], [side * 0.2, r, 0.049], 0.032);
  pipe(P.bracket, [-0.21, r, 0.048], [0.21, r, 0.048], 0.023, 6);
  flush(leaf, P, M);
  return hinge;
}

function hingeFittings(hatch, P, M) {
  const { y, z, r } = LEAF;
  const bearing = (at, width, radius, material) => {
    const made = make(hatch, new THREE.CylinderGeometry(radius, radius, width, 10, 1, true), material, [HX + at, y, z]);
    made.rotation.z = Math.PI / 2;
  };
  bearing(0, 0.64, 0.073, M.alloy);
  for (const side of [-1, 1]) {
    bearing(side * 0.385, 0.16, 0.102, M.grille);
    for (const end of [-1, 1]) {
      const x = HX + side * 0.385 + end * 0.08;
      pipe(P.alloy, [x - 0.012, y, z], [x + 0.012, y, z], 0.108, 8);
    }
    cube(P.panel, [HX + side * 0.39, DECK + 0.087, z + 0.014], [0.16, 0.17, 0.155], ['-v']);
    turned(hatch, [[0.181, 0, 0], [0.175, 0.022, 1], [0.141, 0.033, 0],
      [0.080, 0.033, 1], [0.062, 0.043, 0], [0, 0.043]], [M.skin, M.rim],
    [HX + side * 0.81, DECK + 0.004, z - 0.13], { sides: 9 });
  }
  const centre = y + r;
  const outer = Array.from({ length: 8 }, (_, i) => {
    const a = ((i + 0.5) * TAU) / 8;
    return [HX + 0.92 * Math.cos(a), centre + 0.92 * Math.sin(a)];
  });
  const face = BAY_END - WALL / 2;
  outline(hatch, outer, face - 0.075, 0.076, M.panel, 'milano-hatch-frame');
  for (let i = 0; i < outer.length; i += 1) {
    const [a, b] = [outer[i], outer[(i + 1) % outer.length]];
    const edge = ([x, yy]) => [HX + (x - HX) * 0.939, centre + (yy - centre) * 0.939, face - 0.079];
    rod(P.bracket, edge(a), edge(b), 0.027);
    const x = 0.65 * a[0] + 0.35 * b[0];
    const yy = 0.65 * a[1] + 0.35 * b[1];
    cube(P.seam, [x, yy, face - 0.082], [0.026, 0.026, 0.018], ['+w']);
  }
}

// A deep, bevelled heel at the climbing opening meets the hinge saddle. It covers the view into
// the hangar above the bay floor and leaves the lower opening clear along the boarding route.
function hatchHeel(hatch, M) {
  const P = bins('panel', 'bracket', 'skin', 'seam');
  const z = THRESHOLD.room[2] + 0.016;
  const width = 2 * THRESHOLD.half + 0.06;
  cube(P.panel, [HX, DECK + 0.024, z], [width, 0.075, 0.054], ['+w']);
  cube(P.skin, [HX, DECK + 0.012, (z + LEAF.z) / 2], [width, 0.03, LEAF.z - z], ['-v']);
  for (const side of [-1, 1]) {
    const x = HX + side * (THRESHOLD.half + 0.01);
    rod(P.bracket, [x, DECK + 0.045, z - 0.024], [x, LEAF.y - 0.035, LEAF.z - 0.03], 0.048);
    rod(P.seam, [x, DECK + 0.075, z + 0.026], [x, LEAF.y - 0.031, LEAF.z - 0.05], 0.022);
  }
  const heel = group(hatch, 'milano-hatch-heel', [0, -HEEL_TRAVEL, 0]);
  flush(heel, P, M);
  return heel;
}

function bayFloor(hatch, P, M) {
  const walk = AREAS.find((area) => area.id === 'bay').shapes[0].points;
  // The physical deck reaches the lining beyond the walker's wall clearance. The entire hatch
  // circle has to lie inside this outline for the floor triangulation to cut it open.
  const floor = new THREE.Shape(walk.map(([x, z]) => new THREE.Vector2(x < HX ? -wallAt(z, DECK) : x, z)));
  floor.holes.push(new THREE.Path().absarc(HX, HZ, HATCH.rim, 0, TAU, true));
  const deckGeometry = new THREE.ShapeGeometry(floor, 14);
  deckGeometry.rotateX(Math.PI / 2);
  const deck = make(hatch, deckGeometry, M.skin.clone(), [0, DECK, 0]);
  deck.material.side = THREE.DoubleSide;
  for (const z of [4.93, 5.39, 5.62]) {
    const x = -wallAt(z, DECK) + 0.17;
    const corners = [[x, DECK + 0.002, z - 0.01], [-0.16, DECK + 0.002, z - 0.01],
      [-0.16, DECK + 0.002, z + 0.01], [x, DECK + 0.002, z + 0.01]];
    quad(P.seam, corners, [0, 1, 0]);
  }
  for (const x of [-0.27, -2.18]) {
    for (const z of [5.68, 6.15, 6.62, 7.09]) {
      const out = -wallAt(z + 0.14, DECK);
      if (x - 0.13 < out || Math.hypot(x - HX, z - HZ) < HATCH.rim + 0.18) continue;
      cube(P.panel, [x, DECK + 0.009, z], [0.2, 0.015, 0.28], ['-v']);
      for (const dz of [-0.08, 0, 0.08]) {
        const zz = z + dz;
        const y = DECK + 0.018;
        quad(P.bracket, [[x - 0.08, y, zz - 0.01], [x + 0.08, y, zz - 0.01],
          [x + 0.08, y, zz + 0.01], [x - 0.08, y, zz + 0.01]], [0, 1, 0]);
      }
    }
  }
}

function strut(P, a, b) {
  const at = (t) => a.map((v, i) => v + (b[i] - v) * t);
  pipe(P.seam, at(0.02), at(0.6), 0.041, 5);
  pipe(P.bracket, at(0.54), at(0.63), 0.049, 5);
  pipe(P.pull, at(0.6), at(0.92), 0.017, 5);
  pipe(P.bracket, at(0.88), at(0.95), 0.03, 5);
  cube(P.panel, a, [0.09, 0.09, 0.08]);
  cube(P.bracket, b, [0.086, 0.086, 0.08]);
}

function bayWalls(hatch, P, M) {
  const stations = [FORE, 5.35, 6, 6.8, BAY_END];
  const at = (y, z, d = 0) => [-wallAt(z, y) + d, y, z];
  for (let i = 0; i < stations.length - 1; i += 1) {
    const [a, b] = stations.slice(i, i + 2);
    for (const [lo, hi] of [[DECK, WAIST], [WAIST, ROOF]]) {
      const facing = [1, 0, 0];
      quad(P.skin, [at(lo, a), at(lo, b), at(hi, b), at(hi, a)], facing);
      quad(P.panel, [at(lo + 0.065, a + 0.043, 0.011), at(lo + 0.065, b - 0.043, 0.011),
        at(hi - 0.062, b - 0.043, 0.011), at(hi - 0.062, a + 0.043, 0.011)], facing);
      rod(P.bracket, at(lo, a, 0.022), at(hi, a, 0.022), 0.042);
      const z = a + 0.08;
      quad(P.bracket, [at(lo + 0.10, z - 0.019, 0.017), at(lo + 0.10, z + 0.019, 0.017),
        at(lo + 0.126, z + 0.019, 0.017), at(lo + 0.126, z - 0.019, 0.017)], facing);
    }
    if (i % 2 === 0) {
      const y = DECK + 0.77;
      const z = (a + b) / 2;
      quad(P.bracket, [at(y - 0.14, z - 0.175, 0.023), at(y - 0.14, z + 0.175, 0.023),
        at(y + 0.14, z + 0.175, 0.023), at(y + 0.14, z - 0.175, 0.023)], [1, 0, 0]);
      quad(P.seam, [at(y - 0.11, z - 0.14, 0.025), at(y - 0.11, z + 0.14, 0.025),
        at(y + 0.11, z + 0.14, 0.025), at(y + 0.11, z - 0.14, 0.025)], [1, 0, 0]);
      for (const dy of [-0.063, 0, 0.063]) rod(P.panel, at(y + dy, z - 0.12, 0.03), at(y + dy, z + 0.12, 0.03), 0.016);
    }
  }
  for (const y of [DECK + 0.36, ROOF - 0.26]) {
    for (let i = 0; i < stations.length - 1; i += 1) {
      pipe(P.bracket, at(y, stations[i], 0.063), at(y, stations[i + 1], 0.063), 0.022, 6);
    }
  }
  strut(P, at(DECK + 0.48, 6.13, 0.095), at(ROOF - 0.41, 6.52, 0.085));

  const side = -WALL / 2;
  cube(P.skin, [0, (DECK + ROOF) / 2, (FORE + QUARTERS_END) / 2],
    [WALL, ROOF - DECK, QUARTERS_END - FORE - WALL]);
  for (const z of [5.14, 5.83, 6.52, 7.21]) {
    cube(P.bracket, [side - 0.024, (DECK + ROOF) / 2, z], [0.053, ROOF - DECK, 0.066], ['+u', '-v', '+v']);
    cube(P.panel, [side - 0.009, DECK + 0.58, z + 0.25], [0.024, 0.65, 0.43], ['+u']);
    for (const y of [DECK + 0.43, DECK + 0.54, DECK + 0.65]) {
      cube(P.seam, [side - 0.025, y, z + 0.25], [0.013, 0.014, 0.35], ['+u']);
    }
  }
  for (const y of [DECK + 1.12, ROOF - 0.57]) {
    pipe(P.bracket, [side - 0.075, y, FORE + 0.14], [side - 0.075, y, BAY_END - 0.06], 0.031, 6);
    for (const z of [5.14, 5.83, 6.52, 7.21]) {
      pipe(P.skin, [side - 0.075, y, z - 0.03], [side - 0.075, y, z + 0.03], 0.041, 6);
    }
  }

  outline(hatch, [[-wallAt(BAY_END, DECK), DECK], [side, DECK], [side, ROOF],
    [-wallAt(BAY_END, ROOF), ROOF], [-wallAt(BAY_END, WAIST), WAIST]], BAY_END - WALL / 2, WALL, M.skin);
  for (const x of [-1.96, -0.47]) {
    rod(P.bracket, [x, DECK + 0.08, BAY_END - 0.1], [x, ROOF - 0.05, BAY_END - 0.1], 0.045);
  }
}

function ceiling(hatch, P, M) {
  const inboard = -WALL / 2;
  const soffit = (x, z, y = ROOF) => [x, y, z];
  quad(P.panel, [soffit(-wallAt(FORE, ROOF), FORE), soffit(inboard, FORE),
    soffit(inboard, BAY_END), soffit(-wallAt(BAY_END, ROOF), BAY_END)], [0, -1, 0]);

  const hose = (points, radius, material, segments = 7, sides = 4) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    make(hatch, new THREE.TubeGeometry(curve, segments, radius, sides, false), material, [0, 0, 0]);
  };
  const elbows = [
    [[-0.22, ROOF - 0.08, 5.41], [-0.53, ROOF - 0.23, 5.8],
      [-0.91, ROOF - 0.31, 6.27], [-1.58, ROOF - 0.26, 6.79], [-1.87, ROOF - 0.10, 7.26]],
    [[-0.15, ROOF - 0.09, 5.62], [-0.54, ROOF - 0.16, 6.14],
      [-0.86, ROOF - 0.22, 6.73], [-1.45, ROOF - 0.10, 7.44]],
  ];
  for (const points of elbows) {
    hose(points, 0.057, M.corrugated, 11, 7);
    const [a, b] = points;
    const end = a.map((v, i) => v + 0.18 * (b[i] - v));
    pipe(P.bracket, a, end, 0.075, 8);
  }
  for (const [i, material] of [M.seam, M.copper, M.wire, M.bracket].entries()) {
    const n = i * 0.04;
    hose([[-0.29 - n, ROOF - 0.07, 5.42], [-0.69 - n, ROOF - 0.28, 5.92],
      [-1.15 - n, ROOF - 0.34 + n / 3, 6.53], [-1.75 - n, ROOF - 0.22, 6.91],
      [-1.94 - n, ROOF - 0.12, 7.2]], 0.012, material);
  }

  for (const z of [4.96, 5.38, 6.9, 7.45]) {
    const width = wallAt(z, ROOF);
    rod(P.skin, [-width + 0.025, ROOF - 0.033, z], [inboard, ROOF - 0.033, z], 0.061);
  }
  for (const x of [-0.18, -1.66, -1.8]) {
    pipe(P.bracket, [x, ROOF - 0.073, FORE + 0.1], [x, ROOF - 0.073, BAY_END - 0.13], 0.023, 6);
  }

  // Angled service panel on the side of the bay, with a ventilated return and edge fasteners.
  const a = (z) => soffit(-0.105, z, ROOF - 0.035);
  const b = (z) => soffit(-0.52, z, ROOF - 0.295);
  quad(P.skin, [a(5.55), a(6.77), b(6.77), b(5.55)], [0.5, -1, 0]);
  rod(P.bracket, b(5.55), b(6.77), 0.062);
  for (let i = 0; i < 5; i += 1) {
    const z = 5.7 + i * 0.16;
    rod(P.seam, [-0.21, ROOF - 0.105, z], [-0.42, ROOF - 0.237, z], 0.021);
  }

  for (const [x, z] of [[-1.37, 5.26], [-1.6, 7.14]]) {
    cube(P.bracket, [x, ROOF - 0.056, z], [0.27, 0.094, 0.27], ['+v']);
    cube(P.seam, [x, ROOF - 0.106, z], [0.225, 0.017, 0.225], ['+v']);
    squareLamp(P.warm, [x, ROOF - 0.116, z], 0.164);
  }
}

function switchBox(hatch, P, M, own) {
  const [x, y, z] = LAYOUT.hatchSwitch;
  const wall = -wallAt(z, y);
  rod(P.bracket, [wall, y, z], [x, y, z], 0.071);
  pipe(P.skin, [x - 0.033, DECK + 0.16, z], [x - 0.033, y - 0.13, z], 0.022, 6);
  const box = group(hatch, 'milano-hatch-switch', [x, y, z]);
  const parts = bins('bracket', 'seam', 'alloy', 'brass');
  cube(parts.bracket, [0, 0, 0], [0.11, 0.29, 0.23]);
  cube(parts.seam, [0.062, 0.014, 0], [0.023, 0.24, 0.196], ['-u']);
  for (const dz of [-0.082, 0.082]) {
    cube(parts.alloy, [0.076, 0.098, dz], [0.008, 0.025, 0.018], ['-u']);
    cube(parts.brass, [0.077, -0.083, dz], [0.008, 0.018, 0.018], ['-u']);
  }
  cube(parts.brass, [0.078, 0.003, 0.025], [0.006, 0.07, 0.074], ['-u']);
  flush(box, parts, M);
  label(box, 'HATCH', 0.159, 0.041, [0.077, -0.056, 0.0], { ry: Math.PI / 2 });
  const arm = bin();
  rod(arm, [0, 0, 0], [0.063, 0.016, 0], 0.022);
  cube(arm, [0.062, 0.021, 0], [0.043, 0.032, 0.06]);
  own.lever = mesh(box, arm, M.alloy);
  own.lever.position.set(0.079, 0.002, 0.025);
  own.lamp = make(box, new THREE.BoxGeometry(0.016, 0.029, 0.034), lit(LAMP.amber), [0.078, 0.087, -0.02]);
}

function bay(hatch, M, own) {
  const P = bins('skin', 'panel', 'seam', 'bracket', 'pull', 'alloy', 'warm');
  bayFloor(hatch, P, M);
  own.door = innerLeaf(hatch, M);
  hingeFittings(hatch, P, M);
  own.heel = hatchHeel(hatch, M);
  bayWalls(hatch, P, M);
  ceiling(hatch, P, M);
  switchBox(hatch, P, M, own);
  flush(hatch, P, M);
}

///////////////
// The door to the lounge (36)
///////////////

const doorLine = (half, high, bottom = 0) => [
  [-half + 0.16, bottom], [-half, bottom + 0.38], [-half, bottom + high - 0.38],
  [-half + 0.24, bottom + high], [half - 0.24, bottom + high], [half, bottom + high - 0.38],
  [half, bottom + 0.38], [half - 0.16, bottom],
].map(([x, y]) => [HEX.x + x, DECK + y]);

// A continuous jamb through the shoulder and heel angles. The outer stage covers the cut into
// the bulkhead, the inner stage turns into the rebate, and the bottom remains a flush threshold.
function border(into, a, b, za, zb, facing, close = false) {
  const point = ([x, y], z) => [x, y, z];
  for (let i = close ? 0 : 1; i < a.length; i += 1) {
    const j = (i + a.length - 1) % a.length;
    quad(into, [point(a[j], za), point(a[i], za), point(b[i], zb), point(b[j], zb)], facing);
  }
}

function hexDoor(lounge, M, own) {
  const P = bins('skin', 'panel', 'seam', 'bracket', 'pull', 'jamb', 'bevel');
  const opening = doorLine(HEX.half, HEX.high);
  const edge = doorLine(HEX.half + 0.14, HEX.high + 0.21);
  const shoulder = doorLine(HEX.half + 0.095, HEX.high + 0.145);
  const reveal = doorLine(HEX.half + 0.022, HEX.high + 0.027);
  const wall = [[-wallAt(FORE, DECK), DECK], ...opening, [-MIDDLE, DECK], [-MIDDLE, ROOF],
    [-wallAt(FORE, ROOF), ROOF], [-wallAt(FORE, WAIST), WAIST]];
  outline(lounge, wall, FORE - WALL / 2, WALL, M.skin, 'milano-hex-bulkhead');
  const [left, right] = [HEX.x - HEX.half, HEX.x + HEX.half];
  const sill = DECK + 0.002;
  quad(P.bracket, [[left, sill, FORE - 0.1], [right, sill, FORE - 0.1],
    [right, sill, FORE + WALL / 2 + 0.25], [left, sill, FORE + WALL / 2 + 0.25]], [0, 1, 0]);
  for (const side of [-1, 1]) {
    const face = [0, 0, side];
    const z = FORE + side * WALL / 2;
    const at = (x, y, depth) => [x, DECK + y, z + side * depth];
    border(P.bracket, edge, shoulder, z + side * 0.003, z + side * 0.077, face);
    border(P.jamb, shoulder, reveal, z + side * 0.077, z + side * 0.081, face);
    border(P.bevel, reveal, opening, z + side * 0.081, z, face);
    for (const [x, y] of [[-0.555, 0.55], [-0.555, 1.34], [0.555, 0.55], [0.555, 1.34], [-0.18, 2.21], [0.18, 2.21]]) {
      const dx = HEX.x + x;
      quad(P.seam, [at(dx - 0.011, y - 0.011, 0.085), at(dx + 0.011, y - 0.011, 0.085),
        at(dx + 0.011, y + 0.011, 0.085), at(dx - 0.011, y + 0.011, 0.085)], face);
    }
    for (const [x, t] of [[-1.10, -1], [-0.85, 1]]) {
      strut(P, at(x, 0.42, 0.065), at(x + 0.115 * t, 2.32, 0.09));
    }
    const railX = -0.49;
    rod(P.bracket, at(railX, 0.06, 0.027), at(railX, 2.45, 0.027), 0.035);
  }

  const leaf = group(lounge, 'milano-hex-door');
  const depth = 0.092;
  outline(leaf, doorLine(HEX.half + 0.025, HEX.high + 0.026), FORE - depth / 2, depth, M.blue);
  const D = bins('bevel', 'seam', 'pull', 'redLamp', 'jamb', 'bracket');
  const gasket = doorLine(HEX.half - 0.051, HEX.high - 0.285, 0.12);
  const inset = doorLine(HEX.half - 0.088, HEX.high - 0.359, 0.157);
  const cap = doorLine(HEX.half - 0.113, HEX.high - 0.426, 0.190);
  for (const side of [-1, 1]) {
    const z = FORE + side * depth / 2;
    const face = [0, 0, side];
    const at = (x, y, d = 0) => [HEX.x + x, DECK + y, z + side * d];
    border(D.jamb, gasket, inset, z + side * 0.002, z + side * 0.019, face, true);
    border(D.bevel, inset, cap, z + side * 0.019, z + side * 0.021, face, true);
    cube(D.jamb, at(0, 1.025, 0.024), [0.203, 1.032, 0.019], [side < 0 ? '+w' : '-w']);
    for (const x of [-0.106, 0.106]) {
      rod(D.bracket, at(x, 0.50, 0.025), at(x, 1.55, 0.025), 0.022);
      for (const y of [0.51, 1.53]) cube(D.bevel, at(x, y, 0.038), [0.034, 0.035, 0.02], [side < 0 ? '+w' : '-w']);
    }
    for (const y of [1.31, 1.39, 1.47]) {
      quad(D.seam, [at(-0.075, y - 0.016, 0.036), at(0.075, y - 0.016, 0.036),
        at(0.075, y + 0.016, 0.036), at(-0.075, y + 0.016, 0.036)], face);
    }
    for (const y of [0.86, 1.21]) pipe(D.bracket, at(0.008, y, 0.032), at(0.008, y, 0.078), 0.021, 6);
    pipe(D.pull, at(0.008, 0.86, 0.078), at(0.008, 1.21, 0.078), 0.014, 8);
    cube(D.seam, at(0, 0.73, 0.039), [0.075, 0.093, 0.026]);
    for (const x of [-0.018, 0.018]) cube(D.redLamp, at(x, 0.745, 0.053), [0.014, 0.019, 0.011]);
    for (const x of [-0.30, 0.30]) {
      for (const y of [0.63, 1.43]) {
        quad(D.bracket, [at(x - 0.014, y - 0.016, 0.01), at(x + 0.014, y - 0.016, 0.01),
          at(x + 0.014, y + 0.016, 0.01), at(x - 0.014, y + 0.016, 0.01)], face);
      }
    }
  }
  flush(lounge, P, M);
  flush(leaf, D, M);
  own.leaf = leaf;
}

///////////////
// The ladder between the decks (27, 30)
///////////////

function shaftWalls(into) {
  const [a, b] = SHAFT.z;
  const h = SHAFT.half;
  const corners = [[-h, a], [h, a], [h, b], [-h, b]];
  for (let i = 0; i < corners.length; i += 1) {
    const [[x, z], [xx, zz]] = [corners[i], corners[(i + 1) % corners.length]];
    quad(into, [[x, ROOF, z], [xx, ROOF, zz], [xx, COCKPIT, zz], [x, COCKPIT, z]],
      [-(x + xx), 0, a + b - z - zz]);
  }
}

function ladderWall(lounge, M) {
  const P = bins('skin', 'panel', 'seam', 'bracket', 'alloy', 'warm');
  const faceZ = FORE - WALL / 2;
  cube(P.skin, [0, (DECK + ROOF) / 2, FORE], [2 * MIDDLE, ROOF - DECK, WALL]);
  cube(P.seam, [0, (DECK + ROOF) / 2, faceZ - 0.012], [0.673, ROOF - DECK - 0.16, 0.024], ['+w']);
  for (let i = 0; i < 18; i += 1) {
    const y = DECK + 0.17 + i * 0.126;
    const z = faceZ - 0.032;
    quad(P.panel, [[-0.27, y, z], [0.27, y, z], [0.27, y + 0.081, z - 0.014],
      [-0.27, y + 0.081, z - 0.014]], [0, 0, -1]);
  }
  for (const side of [-1, 1]) {
    const x = side * (RAIL + 0.077);
    rod(P.bracket, [x, DECK + 0.08, faceZ - 0.028], [x, ROOF - 0.07, faceZ - 0.028], 0.038);
  }
  const centre = group(lounge, 'milano-ladder', [0, (DECK + COCKPIT) / 2, LADDER_Z]);
  const steps = bins('bracket', 'alloy', 'tread', 'seam');
  for (const side of [-1, 1]) {
    const x = side * RAIL;
    rod(steps.bracket, [x, DECK + 0.023, LADDER_Z], [x, COCKPIT + 0.013, LADDER_Z], 0.04);
    for (const y of [DECK + 0.24, DECK + 1.37, ROOF - 0.14]) {
      cube(steps.seam, [x, y, LADDER_Z + 0.034], [0.074, 0.096, 0.11], ['+w']);
      cube(steps.alloy, [x, y, LADDER_Z - 0.025], [0.034, 0.039, 0.014], ['+w']);
    }
  }
  for (let i = 0; i < 9; i += 1) {
    const y = DECK + 0.18 + i * 0.29;
    pipe(steps.tread, [-RAIL, y, LADDER_Z - 0.013], [RAIL, y, LADDER_Z - 0.013], 0.018, 6);
    cube(steps.seam, [0, y + 0.015, LADDER_Z - 0.015], [0.37, 0.008, 0.014], ['-v']);
  }
  placed(centre, steps, M);
  shaftWalls(P.panel);
  const [z0, z1] = SHAFT.z;
  for (const x of [-SHAFT.half, SHAFT.half]) {
    rod(P.bracket, [x, ROOF - 0.024, z0], [x, ROOF - 0.024, z1], 0.045);
  }
  rod(P.bracket, [-SHAFT.half, ROOF - 0.024, z0], [SHAFT.half, ROOF - 0.024, z0], 0.045);
  squareLamp(P.warm, [0, ROOF - 0.048, z0 - 0.08], 0.076);
  label(lounge, 'FLIGHT DECK', 0.249, 0.057, [0, ROOF - 0.1, faceZ - 0.047], { ry: Math.PI });
  flush(lounge, P, M);
}

function floorHatch(cockpit, M) {
  const [z0, z1] = SHAFT.z;
  const [h, width] = [SHAFT.half, 0.057];
  const top = group(cockpit, 'milano-floor-hatch', [0, COCKPIT, (z0 + z1) / 2]);
  const P = bins('panel', 'alloy', 'bracket', 'tread');
  for (const side of [-1, 1]) {
    cube(P.alloy, [side * (h + width / 2), COCKPIT - 0.008, (z0 + z1) / 2], [width, 0.037, z1 - z0 + 2 * width], ['-v']);
    pipe(P.bracket, [side * RAIL, ROOF - 0.055, LADDER_Z], [side * RAIL, COCKPIT + 0.205, LADDER_Z], 0.023, 6);
    pipe(P.alloy, [side * RAIL, COCKPIT + 0.205, LADDER_Z], [side * (RAIL + 0.06), COCKPIT + 0.249, LADDER_Z + 0.048], 0.023, 6);
  }
  for (const z of [z0 - width / 2, z1 + width / 2]) {
    cube(P.alloy, [0, COCKPIT - 0.008, z], [2 * h, 0.037, width], ['-v']);
  }
  shaftWalls(P.panel);
  for (const y of [COCKPIT - 0.085, ROOF - 0.177]) {
    pipe(P.tread, [-RAIL, y, LADDER_Z], [RAIL, y, LADDER_Z], 0.017, 6);
  }
  quad(P.panel, [[-h, ROOF - 0.46, z0], [h, ROOF - 0.46, z0],
    [h, ROOF - 0.46, z1], [-h, ROOF - 0.46, z1]], [0, 1, 0]);
  placed(top, P, M);
  label(top, 'LOUNGE', 0.26, 0.043, [0, 0.014, (z1 - z0) / 2 + 0.026], { rx: -Math.PI / 2 });
}

export function build({ zones }) {
  const M = palette();
  const own = { hexOpen: 0 };
  const boarding = group(zones.hatch, 'milano-boarding-tube', [0, 0, 0], 'tube');
  const hatchBay = group(zones.hatch, 'milano-hatch-bay', [0, 0, 0], 'bay');
  const jamb = group(zones.lounge, 'milano-hex-jamb', [0, 0, 0], 'hex');
  const deckLadder = group(zones.lounge, 'milano-deck-ladder', [0, 0, 0], 'ladder');
  tube(boarding, M);
  bay(hatchBay, M, own);
  hexDoor(jamb, M, own);
  ladderWall(deckLadder, M);
  floorHatch(zones.cockpit, M);

  const light = (parent, colour, power, reach, at) => {
    const lamp = new THREE.PointLight(colour, power, reach, 1.7);
    lamp.position.set(...at);
    parent.add(lamp);
  };
  light(boarding, '#E6F0E8', 3.25, 3.0, [HX - 0.08, BELLY + 0.05, HZ + 0.05]);
  light(hatchBay, '#D9E4E8', 4.45, 5.5, [-0.79, ROOF - 0.68, 5.47]);
  return own;
}

///////////////
// Working it
///////////////

const AMBER = new THREE.Color(LAMP.amber);
const GREEN = new THREE.Color(LAMP.green);

export const controls = [
  {
    id: 'ways-hatch',
    part: 'milano-hatch-switch',
    kind: 'switch',
    act: 'doors',
    label: 'Belly hatch: open or shut',
    seconds: 0.5,
    move(p, own) {
      if (own?.lever) own.lever.rotation.z = 0.5 * Math.sin(Math.PI * p);
    },
  },
  { id: 'ways-board', part: 'milano-hatch-ladder', kind: 'ladder', act: 'go', label: 'Ladder: climb up into the ship', to: CLIMB.board },
  { id: 'ways-leave', part: 'milano-hatch-rim', kind: 'ladder', act: 'go', label: 'Hatch: climb down and out', to: CLIMB.leave },
  { id: 'ways-up', part: 'milano-ladder', kind: 'ladder', act: 'go', label: 'Ladder: climb to the cockpit', to: CLIMB.up },
  { id: 'ways-down', part: 'milano-floor-hatch', kind: 'ladder', act: 'go', label: 'Ladder: down to the lounge', to: CLIMB.down },
];

// Every frame aboard: the hex door slides aside for feet coming up to it on the main deck and shuts
// behind them; the hatch's lamp is green with the hatch open, amber shut, and blinks amber while it
// moves.
export function idle(t, own, drive = {}) {
  if (!own) return;
  const feet = drive.feet;
  const near = feet && Math.abs(feet.y - DECK) < 0.5 && Math.hypot(feet.x - HEX.x, feet.z - FORE) < NEAR_DOOR;
  const dt = Math.min(0.1, Math.max(0, t - (own.t ?? t)));
  own.t = t;
  own.hexOpen = Math.min(1, Math.max(0, own.hexOpen + (near ? 2.5 : -1.5) * dt));
  const k = own.hexOpen * own.hexOpen * (3 - 2 * own.hexOpen);
  if (own.leaf) own.leaf.position.x = SHIFT * k;
  const ajar = drive.ajar ?? 0;
  if (own.lamp) {
    const on = ajar >= 0.97 ? GREEN : ajar <= 0.03 || Math.floor(t * 3) % 2 ? AMBER : null;
    own.lamp.visible = !!on;
    if (on) own.lamp.material.color.copy(on);
  }
}
