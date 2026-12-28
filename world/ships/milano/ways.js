// The Milano's round belly hatch and boarding ladder (18), the hatch bay's service runs (19),
// and the blue bulkhead door and ladder between decks (27, 30, 36). All fit the floors in plan.js.
import { THREE, std, canvasTex, fitFont, glow, sign, text } from '../../../storyboard/rig.js';
import { wear, roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { between } from '../stock.js';
import {
  AREAS as ALL_AREAS, DOORWAYS as ALL_DOORWAYS, HATCH, LADDER, BELLY, DECK, ROOF, COCKPIT,
  WAIST, WALL, FORE, BAY_END, QUARTERS_END, LAYOUT, CLIMB, STEP, THRESHOLD, BOARDING_LANE, tread, wallAt,
} from './plan.js';
import { FACE, LAMP, lit, materials, bin, cube, hash, mesh, pipe, quad, rod, unit } from './kit.js';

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

///////////////
// Soft edges
///////////////

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const toward = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// A box with well rounded edges, gathered into `into`, for the blocks the eye comes close to.
function pad(into, [x, y, z], size, radius, steps = 2) {
  const { position, normal } = roundedBox(...size, radius, steps).attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(x + position.getX(i), y + position.getY(i), z + position.getZ(i));
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(0.5 + position.getX(i) / size[0], 0.5 + position.getY(i) / size[1]);
  }
}

// A round bar from a to b with closed, eased ends.
function bar(into, a, b, radius, faces = 16) {
  const run = b.map((v, i) => v - a[i]);
  const long = Math.hypot(...run);
  const axis = unit(run);
  const side = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const up = cross(side, axis);
  const ease = Math.min(radius * 0.25, 0.006, long * 0.25);
  const section = [[radius - ease, 0, -1], [radius, ease, 0], [radius, long - ease, 0], [radius - ease, long, 1]];
  const out = (k) => side.map((v, i) => v * Math.cos((k / faces) * TAU) + up[i] * Math.sin((k / faces) * TAU));
  const at = ([r, d], k) => out(k).map((v, i) => a[i] + axis[i] * d + v * r);
  const way = ([, , end], k) => (end ? axis.map((v) => v * end) : out(k));
  for (let k = 0; k < faces; k += 1) {
    for (let j = 1; j < section.length; j += 1) {
      const [p, q] = [section[j - 1], section[j]];
      const face = out(k + 0.5).map((v, i) => v + axis[i] * (p[2] + q[2]));
      quad(into, [at(p, k), at(q, k), at(q, k + 1), at(p, k + 1)], face, undefined, [way(p, k), way(q, k), way(q, k + 1), way(p, k + 1)]);
    }
  }
  for (const [end, middle] of [[section[0], a], [section[3], b]]) {
    for (let k = 0; k < faces; k += 2) quad(into, [middle, at(end, k), at(end, k + 1), at(end, k + 2)], way(end, 0));
  }
}

// A round-headed fastener standing on a face.
function stud(into, at, facing, radius = 0.012) {
  const n = unit(facing);
  const side = unit(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const up = cross(side, n);
  const out = (k) => side.map((v, i) => v * Math.cos((k / 6) * TAU) + up[i] * Math.sin((k / 6) * TAU));
  const p = (k, r, h) => out(k).map((v, i) => at[i] + (v * r + n[i] * h) * radius);
  const way = (k) => unit(out(k).map((v, i) => v + n[i] * 0.5));
  for (let k = 0; k < 6; k += 1) quad(into, [p(k, 1, 0), p(k + 1, 1, 0), p(k + 1, 0.6, 0.5), p(k, 0.6, 0.5)], way(k + 0.5), undefined, [way(k), way(k + 1), n, n]);
  for (let k = 0; k < 6; k += 2) quad(into, [at.map((v, i) => v + n[i] * radius * 0.6), p(k, 0.6, 0.5), p(k + 1, 0.6, 0.5), p(k + 2, 0.6, 0.5)], n);
}

// A pressed panel on a face: its four corners on the face, raised `lift` toward `facing`, its rim
// turning over `ease` metres so a lamp rolls round it.
function pressed(into, corners, facing, lift, ease = 0.014, steps = 2) {
  const given = unit(cross(corners[1].map((v, i) => v - corners[0][i]), corners[2].map((v, i) => v - corners[0][i])));
  const n = given[0] * facing[0] + given[1] * facing[1] + given[2] * facing[2] < 0 ? given.map((v) => -v) : given;
  const middle = [0, 1, 2].map((i) => corners.reduce((sum, c) => sum + c[i] / 4, 0));
  const along = corners.map((c, i) => unit(corners[(i + 1) % 4].map((v, d) => v - c[d])));
  const ring = (s) => corners.map((c, i) => {
    const turn = (s / steps) * (Math.PI / 2);
    const inset = ease * (1 - Math.cos(turn));
    return c.map((v, d) => v + (along[i][d] - along[(i + 3) % 4][d]) * inset + n[d] * lift * Math.sin(turn));
  });
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    const across = unit(cross(along[i], n));
    const off = corners[i].reduce((sum, v, d) => sum + (v - middle[d]) * across[d], 0) < 0 ? across.map((v) => -v) : across;
    const way = (s) => unit(off.map((v, d) => v * Math.cos((s / steps) * (Math.PI / 2)) + n[d] * Math.sin((s / steps) * (Math.PI / 2))));
    for (let s = 1; s <= steps; s += 1) {
      const [low, high] = [ring(s - 1), ring(s)];
      quad(into, [low[i], low[j], high[j], high[i]], off.map((v, d) => v + n[d]), undefined, [way(s - 1), way(s - 1), way(s), way(s)]);
    }
  }
  quad(into, ring(steps), n);
}

// An outline with its corners turned over `radius` metres. An open one keeps its two ends.
function softened(points, radius, close = false, steps = 2) {
  return points.flatMap((p, i) => {
    if (!close && (i === 0 || i === points.length - 1)) return [p];
    const [from, to] = [points.at(i - 1), points[(i + 1) % points.length]].map((q) => toward(p, q, Math.min(0.4, radius / Math.hypot(q[0] - p[0], q[1] - p[1]))));
    return Array.from({ length: steps + 1 }, (_, k) => toward(toward(from, p, k / steps), toward(p, to, k / steps), k / steps));
  });
}

///////////////
// Materials
///////////////

// The photographed surfaces (wear.js): a hard-used ship's.
const ENAMEL = { set: 'plastic', setScale: 0.6, setStrength: [0.9, 3, 1.4] };
const PLATE = { set: 'steel', setScale: 0.9, setStrength: [0.6, 1, 0.9] };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [1.4, 2, 1.2], mirror: 0.45 };
const TREADPLATE = { set: 'plate', setScale: 0.7, setStrength: [0.7, 1.2, 0.9] };
const GRIT = { set: 'grit', setScale: 0.5, setStrength: [0.6, 1.2, 0.8] };
const SURFACE = {
  skin: PLATE, inner: PLATE, panel: { ...PLATE, setScale: 0.7 }, tubeWall: PLATE, deckPlate: TREADPLATE, footwell: PLATE,
  seam: ENAMEL, shaft: ENAMEL, spill: ENAMEL, rim: ENAMEL, leaf: ENAMEL, jamb: ENAMEL, blue: ENAMEL, bevel: ENAMEL,
  wire: { ...ENAMEL, chips: 0 }, corrugated: { ...ENAMEL, chips: 0 },
  bracket: BRUSHED, alloy: BRUSHED, brass: BRUSHED, pull: { ...BRUSHED, chips: 0 }, copper: BRUSHED, grille: BRUSHED, tread: GRIT,
};

// One set of materials for each zone, so that each room's shade (shade.js) keeps to its own. `share`
// how much of the wear's fill they take and `tint` its colour, which light what no lamp reaches.
function palette({ share = 5, tint = '#EAF0EE' } = {}) {
  const steel = (colour, metal = 0.28) => std(colour, { rough: 0.66, metal, flat: false });
  const worn = canvasTex(512, 128, (pen, w, h) => {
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
    tubeWall: steel('#535A59'),
    deckPlate: steel('#454B4D'),
    spill: steel('#566064', 0.24),
    panel: steel('#3C4548'),
    seam: steel('#262D30', 0.15),
    bracket: steel('#657070'),
    shaft: steel('#566064', 0.24),
    footwell: steel('#53585A', 0.25),
    alloy: steel('#93978D'),
    tread: steel('#A3A69A', 0.2),
    rim: steel('#939182', 0.22),
    leaf: steel('#57594C'),
    brass: steel('#80714E', 0.45),
    jamb: steel('#324455', 0.23),
    blue: steel('#314B68', 0.22),
    bevel: steel('#546777', 0.25),
    pull: steel('#9BA5AC', 0.3),
    copper: steel('#875F46'),
    wire: steel('#596D80'),
    grille: new THREE.MeshStandardMaterial({ map: rotor, roughness: 0.68, metalness: 0.27 }),
    corrugated: new THREE.MeshStandardMaterial({ map: ribbing, roughness: 0.66, metalness: 0.27 }),
    white: lit('#D4DEDC'),
    warm: lit(LAMP.square),
    redLamp: lit(LAMP.red),
  };
  // A lamp's cover: brightest in the middle, falling off to its rim.
  const lens = canvasTex(64, 64, (pen, w, h) => {
    for (let i = 0; i < 12; i += 1) {
      const level = Math.round(176 + 79 * Math.sqrt(i / 11));
      pen.fillStyle = `rgb(${level},${level},${level})`;
      pen.fillRect(i * w / 36, i * h / 36, w - i * w / 18, h - i * h / 18);
    }
  });
  M.white.map = lens;
  M.warm.map = lens;
  M.rim.map = worn;
  M.leaf.map = worn;
  M.tubeWall.side = THREE.BackSide;
  M.tubeWall.vertexColors = true;
  M.deckPlate.side = THREE.DoubleSide;
  M.spill.vertexColors = true;
  for (const [name, surface] of Object.entries(SURFACE)) {
    wear(M[name], { ship: 'milano', room: 'room', ahead: 0, tint, fill: share, scale: 2, grime: 0.55, chips: 0.006, relief: 0.3, contrast: 1.4, bare: '#A39F98', mirror: 0.25, ...surface });
  }
  return M;
}

function make(parent, geometry, material, at, name = '') {
  const made = new THREE.Mesh(geometry, material);
  made.position.set(...at);
  made.name = name;
  parent.add(made);
  return made;
}

// A turned profile's corners cut back by `radius`, each new narrow band in the material of the one after it.
const easedProfile = (profile, radius) => profile.flatMap((p, i) => {
  if (!i || i === profile.length - 1) return [p];
  return [profile[i - 1], profile[i + 1]].map((q) => {
    const t = Math.min(0.35, radius / Math.hypot(q[0] - p[0], q[1] - p[1]));
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2]];
  });
});

// A turned profile, its corners eased by `ease`, the light rolling round the cylinder and over them.
function turned(parent, given, surfaces, at, { sides = 24, turn = 0, name = '', ease = 0 } = {}) {
  const profile = ease ? easedProfile(given, ease) : given;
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
  const made = make(parent, smoothed(geometry, 0.9), surfaces, at, name);
  made.rotation.x = turn;
  return made;
}

function outline(parent, points, z, depth, material, name = '', ease = 0) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  if (!ease) return make(parent, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), material, [0, 0, z], name);
  const slab = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * ease, bevelThickness: ease, bevelSize: ease, bevelOffset: -ease, bevelSegments: 2 });
  return make(parent, smoothed(slab, 0.9), material, [0, 0, z + ease], name);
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
  const shell = make(parent, new THREE.CylinderGeometry(r, r, y1 - y0, exterior ? 16 : 48, 1, true),
    M.tubeWall, [HX, (y0 + y1) / 2, HZ], 'milano-belly-tube');
  // From the hangar the tube has no lamp of its own: its spill is painted on, as it always was. Aboard, its lamp lights it.
  if (exterior) {
    shell.material.emissive.set('#626964');
    shell.material.emissiveIntensity = 0.37;
  }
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
      const parts = exterior ? 1 : 4;
      for (let i = 0; i < parts; i += 1) {
        const [s, t] = [i / parts, (i + 1) / parts];
        const [a, b] = [angle + wide * (2 * s - 1), angle + wide * (2 * t - 1)];
        quad(into, [polar(HX, lo, HZ, radius, a), polar(HX, lo, HZ, radius, b),
          polar(HX, hi, HZ, radius, b), polar(HX, hi, HZ, radius, a)], facing, [[s, 0], [t, 0], [t, 1], [s, 1]]);
      }
    };
    strip(P.seam, r - 0.013, 0.108, lower, upper);
    strip(P.white, r - 0.016, 0.052, lower + 0.03, upper - 0.035);
    strip(P.alloy, r - 0.017, 0.074, upper - 0.034, upper - 0.014);
    if (exterior) continue;
    for (const s of [-0.068, 0.068]) bar(P.alloy, polar(HX, lower + 0.016, HZ, r - 0.016, angle + s), polar(HX, upper - 0.014, HZ, r - 0.016, angle + s), 0.007, 8);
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
  smoothed(collar.geometry, 0.9);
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
  // A band of the lining between two [height, radius] rings, bent round the tube, seen from inside.
  const bent = (into, hi, lo, a, b, parts = 4) => {
    const [fall, flare] = unit([lo[0] - hi[0], lo[1] - hi[1], 0]);
    const way = (angle) => [fall * Math.sin(angle), -flare, fall * Math.cos(angle)];
    const p = ([y, r], angle) => polar(HX, y, HZ, r, angle);
    for (let i = 0; i < parts; i += 1) {
      const [s, t] = [i / parts, (i + 1) / parts];
      const [c, d] = [a + (b - a) * s, a + (b - a) * t];
      quad(into, [p(hi, c), p(hi, d), p(lo, d), p(lo, c)], way((c + d) / 2), [[s, 0], [t, 0], [t, 1], [s, 1]], [way(c), way(d), way(d), way(c)]);
    }
  };
  const profile = [[BELLY - 0.02, 0.57], [BELLY - 0.11, 0.64], [1.48, 0.66], [1.40, 0.70], [0.72, 0.80]];
  for (let i = 0; i < 14; i += 1) {
    const a = 1.30 + i * (TAU - 2.60) / 14;
    const b = 1.30 + (i + 1) * (TAU - 2.60) / 14;
    for (let j = 1; j < profile.length; j += 1) {
      bent(liner[['bracket', 'alloy', 'bracket', 'shaft'][j - 1]], profile[j - 1], profile[j], a, b);
    }
    if (i % 3 !== 1) continue;
    bent(liner.white, [BELLY - 0.125, 0.627], [1.51, 0.642], a + 0.05, b - 0.05);
    bent(liner.footwell, [1.39, 0.687], [0.76, 0.783], a + 0.037, b - 0.037);
  }
  const lower = mesh(hatch, liner.shaft, M.spill, 'milano-shaft-lining');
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
  ], [M.rim, M.skin, M.alloy], [0, 0, 0], { sides: 40, name: 'milano-collar-deck', ease: 0.006 });
  const P = bins('seam', 'brass', 'alloy');
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * TAU;
    cube(P.seam, polar(0, 0.1, 0, 0.736, a), [0.024, 0.012, 0.024], ['-v']);
  }
  for (const side of [-1, 1]) {
    const [x, z] = [side * 0.255, -0.604];
    bar(P.alloy, [x, -0.025, z], [x, 0.115, z], 0.027);
    planeArrow(P.brass, x, RIM_TOP + 0.002, 0.64, side);
  }
  flush(ring, P, M);
  label(ring, 'HATCH 2', 0.17, 0.048, [-0.688, RIM_TOP + 0.003, 0.025], { rx: -Math.PI / 2, rz: Math.PI / 2 });
  const ground = make(hatch, new THREE.CircleGeometry(1.6, 40), M.footwell, [HX, 0.002, HZ + 0.3]);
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
  const back = make(leaf, new THREE.CylinderGeometry(r, r, thick, 48), M.skin, [0, r, -thick / 2]);
  back.rotation.x = Math.PI / 2;
  turned(leaf, [
    [r, 0, 0], [0.70, 0.024, 1], [0.641, 0.024, 1], [0.632, 0.012, 2],
    [0.605, 0.012, 2], [0.589, 0.038, 1], [0.511, 0.038, 1],
    [0.493, 0.015, 0], [0.361, 0.015, 0], [0.346, 0.028, 1],
    [0.172, 0.028, 1], [0.155, 0.052, 0], [0, 0.052],
  ], [M.leaf, M.rim, M.seam], [0, r, -thick], { sides: 32, turn: -Math.PI / 2, ease: 0.006 });

  const P = bins('brass', 'bracket', 'seam', 'alloy');
  const point = (radius, angle, depth) => [radius * Math.cos(angle), r + radius * Math.sin(angle), -thick - depth];
  const aft = [0, 0, -1];
  for (const side of [-1, 1]) {
    const mid = side === 1 ? 0 : Math.PI;
    for (let i = 0; i < 20; i += 1) {
      const a = mid - 1.19 + (2.38 * i) / 20;
      const b = a + 2.38 / 20;
      quad(P.brass, [point(0.379, a, 0.019), point(0.477, a, 0.019),
        point(0.477, b, 0.019), point(0.379, b, 0.019)], aft);
      quad(P.seam, [point(0.403, a, 0.021), point(0.415, a, 0.021),
        point(0.415, b, 0.021), point(0.403, b, 0.021)], aft);
    }
    const at = (x, d, lift) => [x, r + side * d, -thick - lift];
    pressed(P.bracket, [at(-0.066, 0.168, 0.012), at(-0.153, 0.61, 0.012),
      at(0.153, 0.61, 0.012), at(0.066, 0.168, 0.012)], aft, 0.048, 0.02, 3);
    for (const [x, d] of [[-0.115, 0.57], [0.115, 0.57], [0, 0.215]]) stud(P.alloy, at(x, d, 0.06), aft);
    pad(P.bracket, [side * 0.23, 0.018, -thick / 2], [0.145, 0.135, 0.147], 0.022, 1);
  }
  for (let i = 0; i < 12; i += 1) {
    const a = (i * TAU) / 12;
    stud(P.seam, point(0.675, a, 0.022), aft, 0.017);
    stud(P.alloy, point(0.675, a, 0.03), aft, 0.009);
  }
  for (const side of [-1, 1]) rod(P.seam, [side * 0.2, r, 0.005], [side * 0.2, r, 0.049], 0.032);
  bar(P.bracket, [-0.21, r, 0.048], [0.21, r, 0.048], 0.023);
  flush(leaf, P, M);
  return hinge;
}

function hingeFittings(hatch, P, M) {
  const { y, z, r } = LEAF;
  const bearing = (at, width, radius, material) => {
    const made = make(hatch, new THREE.CylinderGeometry(radius, radius, width, 32, 1, true), material, [HX + at, y, z]);
    made.rotation.z = Math.PI / 2;
  };
  bearing(0, 0.64, 0.073, M.alloy);
  for (const side of [-1, 1]) {
    bearing(side * 0.385, 0.16, 0.102, M.grille);
    for (const end of [-1, 1]) {
      const x = HX + side * 0.385 + end * 0.08;
      bar(P.alloy, [x - 0.012, y, z], [x + 0.012, y, z], 0.108, 24);
    }
    pad(P.panel, [HX + side * 0.39, DECK + 0.087, z + 0.014], [0.16, 0.17, 0.155], 0.02, 1);
    turned(hatch, [[0.181, 0, 0], [0.175, 0.022, 1], [0.141, 0.033, 0],
      [0.080, 0.033, 1], [0.062, 0.043, 0], [0, 0.043]], [M.skin, M.rim],
    [HX + side * 0.81, DECK + 0.004, z - 0.13], { sides: 24, ease: 0.005 });
  }
  const centre = y + r;
  const outer = Array.from({ length: 8 }, (_, i) => {
    const a = ((i + 0.5) * TAU) / 8;
    return [HX + 0.92 * Math.cos(a), centre + 0.92 * Math.sin(a)];
  });
  const face = BAY_END - WALL / 2;
  outline(hatch, outer, face - 0.075, 0.076, M.panel, 'milano-hatch-frame', 0.014);
  for (let i = 0; i < outer.length; i += 1) {
    const [a, b] = [outer[i], outer[(i + 1) % outer.length]];
    const edge = ([x, yy]) => [HX + (x - HX) * 0.939, centre + (yy - centre) * 0.939, face - 0.079];
    rod(P.bracket, edge(a), edge(b), 0.027);
    const x = 0.65 * a[0] + 0.35 * b[0];
    const yy = 0.65 * a[1] + 0.35 * b[1];
    stud(P.seam, [x, yy, face - 0.075], [0, 0, -1], 0.016);
  }
}

// A deep, bevelled heel at the climbing opening meets the hinge saddle. It covers the view into
// the hangar above the bay floor and leaves the lower opening clear along the boarding route.
function hatchHeel(hatch, M) {
  const P = bins('panel', 'bracket', 'skin', 'seam');
  const z = THRESHOLD.room[2] + 0.016;
  const width = 2 * THRESHOLD.half + 0.06;
  pad(P.panel, [HX, DECK + 0.024, z], [width, 0.075, 0.054], 0.014, 1);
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
  // The physical deck reaches the lining and the bulkheads beyond the walker's wall clearance. The
  // entire hatch circle has to lie inside this outline for the floor triangulation to cut it open.
  const [aft, fore] = [FORE + WALL / 2, BAY_END - WALL / 2];
  const floor = new THREE.Shape([[-WALL / 2, aft], [-WALL / 2, fore],
    ...[fore, 6.5, aft].map((z) => [-wallAt(z, DECK), z])].map(([x, z]) => new THREE.Vector2(x, z)));
  floor.holes.push(new THREE.Path().absarc(HX, HZ, HATCH.rim, 0, TAU, true));
  const deckGeometry = new THREE.ShapeGeometry(floor, 14);
  deckGeometry.rotateX(Math.PI / 2);
  make(hatch, deckGeometry, M.deckPlate, [0, DECK, 0]);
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
        pressed(P.bracket, [[x - 0.08, y - 0.002, zz - 0.012], [x + 0.08, y - 0.002, zz - 0.012],
          [x + 0.08, y - 0.002, zz + 0.012], [x - 0.08, y - 0.002, zz + 0.012]], [0, 1, 0], 0.006, 0.006);
      }
    }
  }
}

function strut(P, a, b, close = true) {
  const at = (t) => a.map((v, i) => v + (b[i] - v) * t);
  pipe(P.seam, at(0.02), at(0.6), 0.041, 16);
  if (close) bar(P.bracket, at(0.54), at(0.63), 0.049);
  else pipe(P.bracket, at(0.54), at(0.63), 0.049);
  pipe(P.pull, at(0.6), at(0.92), 0.017, 12);
  if (close) bar(P.bracket, at(0.88), at(0.95), 0.03, 12);
  else pipe(P.bracket, at(0.88), at(0.95), 0.03);
  const foot = close ? (into, at, size) => pad(into, at, size, 0.018, 1) : cube;
  foot(P.panel, a, [0.09, 0.09, 0.08]);
  foot(P.bracket, b, [0.086, 0.086, 0.08]);
}

function bayWalls(hatch, P, M) {
  const stations = [FORE, 5.35, 6, 6.8, BAY_END];
  const at = (y, z, d = 0) => [-wallAt(z, y) + d, y, z];
  for (let i = 0; i < stations.length - 1; i += 1) {
    const [a, b] = stations.slice(i, i + 2);
    for (const [lo, hi] of [[DECK, WAIST], [WAIST, ROOF]]) {
      const facing = [1, 0, 0];
      quad(P.skin, [at(lo, a), at(lo, b), at(hi, b), at(hi, a)], facing);
      pressed(P.panel, [at(lo + 0.065, a + 0.043, 0.001), at(lo + 0.065, b - 0.043, 0.001),
        at(hi - 0.062, b - 0.043, 0.001), at(hi - 0.062, a + 0.043, 0.001)], facing, 0.014, 0.02);
      rod(P.bracket, at(lo, a, 0.022), at(hi, a, 0.022), 0.042);
      for (const y of [lo + 0.113, hi - 0.113]) for (const z of [a + 0.08, b - 0.08]) stud(P.bracket, at(y, z, 0.014), facing);
    }
    if (i % 2 === 0) {
      const y = DECK + 0.77;
      const z = (a + b) / 2;
      pressed(P.bracket, [at(y - 0.14, z - 0.175, 0.012), at(y - 0.14, z + 0.175, 0.012),
        at(y + 0.14, z + 0.175, 0.012), at(y + 0.14, z - 0.175, 0.012)], [1, 0, 0], 0.011, 0.012);
      quad(P.seam, [at(y - 0.11, z - 0.14, 0.025), at(y - 0.11, z + 0.14, 0.025),
        at(y + 0.11, z + 0.14, 0.025), at(y + 0.11, z - 0.14, 0.025)], [1, 0, 0]);
      for (const dy of [-0.063, 0, 0.063]) bar(P.panel, at(y + dy, z - 0.12, 0.03), at(y + dy, z + 0.12, 0.03), 0.012, 10);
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
    pressed(P.panel, [[0.255, -0.215], [0.255, 0.215], [0.905, 0.215], [0.905, -0.215]]
      .map(([y, d]) => [side - 0.001, DECK + y, z + 0.25 + d]), [-1, 0, 0], 0.02, 0.018, 3);
    for (const y of [DECK + 0.43, DECK + 0.54, DECK + 0.65]) {
      bar(P.seam, [side - 0.021, y, z + 0.075], [side - 0.021, y, z + 0.425], 0.009, 10);
    }
  }
  // Pressed plates on the bare partition between its posts, under and over the upper pipe.
  for (const [a, b] of [[FORE + 0.12, 5.09], [5.19, 5.78], [5.88, 6.47], [6.57, 7.16], [7.26, BAY_END - 0.1]]) {
    for (const [lo, hi] of [[DECK + 0.95, ROOF - 0.62], [ROOF - 0.57, ROOF - 0.09]]) {
      pressed(P.skin, [[lo, a], [lo, b], [hi, b], [hi, a]].map(([y, z]) => [side - 0.001, y, z]), [-1, 0, 0], 0.012, 0.018);
      for (const y of [lo + 0.05, hi - 0.05]) for (const z of [a + 0.05, b - 0.05]) stud(P.bracket, [side - 0.012, y, z], [-1, 0, 0], 0.01);
    }
  }
  for (const y of [DECK + 1.12, ROOF - 0.57]) {
    pipe(P.bracket, [side - 0.075, y, FORE + 0.14], [side - 0.075, y, BAY_END - 0.06], 0.031, 6);
    for (const z of [5.14, 5.83, 6.52, 7.21]) {
      bar(P.skin, [side - 0.075, y, z - 0.03], [side - 0.075, y, z + 0.03], 0.041, 12);
    }
  }

  outline(hatch, [[-wallAt(BAY_END, DECK), DECK], [side, DECK], [side, ROOF],
    [-wallAt(BAY_END, ROOF), ROOF], [-wallAt(BAY_END, WAIST), WAIST]], BAY_END - WALL / 2, WALL, M.skin);
  for (const x of [-1.96, -0.47]) {
    rod(P.bracket, [x, DECK + 0.08, BAY_END - 0.1], [x, ROOF - 0.05, BAY_END - 0.1], 0.045);
  }
}

// A square ceiling lamp: a dark tray, a domed cover and a round-edged bezel about it.
function ceilingLamp(P, [x, y, z], size, bezel = true) {
  const square = (half) => [[-half, -half], [half, -half], [half, half], [-half, half]].map(([dx, dz]) => [x + dx, y, z + dz]);
  pressed(P.seam, square(size * 0.68), [0, -1, 0], 0.01, 0.01);
  pressed(P.warm, square(size / 2).map(([a, , b]) => [a, y - 0.009, b]), [0, -1, 0], 0.01, size * 0.12, 3);
  if (!bezel) return;
  const rim = square(size * 0.55).map(([a, , b]) => [a, y - 0.011, b]);
  rim.forEach((p, i) => bar(P.bracket, p, rim[(i + 1) % 4], size * 0.045, 8));
}

function ceiling(hatch, P, M) {
  const inboard = -WALL / 2;
  const soffit = (x, z, y = ROOF) => [x, y, z];
  quad(P.panel, [soffit(-wallAt(FORE, ROOF), FORE), soffit(inboard, FORE),
    soffit(inboard, BAY_END), soffit(-wallAt(BAY_END, ROOF), BAY_END)], [0, -1, 0]);

  const hose = (points, radius, material, segments = 16, sides = 6) => {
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
    hose(points, 0.057, M.corrugated, 30, 14);
    const [a, b] = points;
    const end = a.map((v, i) => v + 0.18 * (b[i] - v));
    bar(P.bracket, a, end, 0.075);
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
    pad(P.bracket, [x, ROOF - 0.056, z], [0.27, 0.094, 0.27], 0.022, 1);
    ceilingLamp(P, [x, ROOF - 0.103, z], 0.164);
  }
}

function switchBox(hatch, P, M, own) {
  const [x, y, z] = LAYOUT.hatchSwitch;
  const wall = -wallAt(z, y);
  rod(P.bracket, [wall, y, z], [x, y, z], 0.071);
  bar(P.skin, [x - 0.033, DECK + 0.16, z], [x - 0.033, y - 0.13, z], 0.022);
  const box = group(hatch, 'milano-hatch-switch', [x, y, z]);
  const parts = bins('bracket', 'seam', 'alloy', 'brass');
  pad(parts.bracket, [0, 0, 0], [0.11, 0.29, 0.23], 0.024);
  pressed(parts.seam, [[-0.106, -0.098], [-0.106, 0.098], [0.134, 0.098], [0.134, -0.098]].map(([v, w]) => [0.0545, v, w]), [1, 0, 0], 0.019, 0.012);
  for (const dz of [-0.082, 0.082]) {
    stud(parts.alloy, [0.0735, 0.098, dz], [1, 0, 0], 0.01);
    stud(parts.brass, [0.0735, -0.083, dz], [1, 0, 0], 0.009);
  }
  cube(parts.brass, [0.078, 0.003, 0.025], [0.006, 0.07, 0.074], ['-u']);
  flush(box, parts, M);
  label(box, 'HATCH', 0.159, 0.041, [0.077, -0.056, 0.0], { ry: Math.PI / 2 });
  const arm = bin();
  rod(arm, [0, 0, 0], [0.063, 0.016, 0], 0.022);
  pad(arm, [0.062, 0.021, 0], [0.043, 0.032, 0.06], 0.012);
  own.lever = mesh(box, arm, M.alloy);
  own.lever.position.set(0.079, 0.002, 0.025);
  own.lamp = make(box, roundedBox(0.016, 0.029, 0.034, 0.006, 2), lit(LAMP.amber), [0.078, 0.087, -0.02]);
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

// The mouldings of the door and its frame: `rings` of [outline, z] from the wall in, each band in
// the material `keys` names, the arris between two bands eased and the light rolled over it.
function moulding(P, rings, keys, facing, close = false) {
  const all = bin();
  const spans = [];
  const add = (key, [a, za], [b, zb]) => {
    border(all, a, b, za, zb, facing, close);
    spans.push([key, all.position.length / 3]);
  };
  const near = ([a, za], [b, zb]) => {
    const t = Math.min(0.3, 0.006 / Math.hypot(b[0][0] - a[0][0], b[0][1] - a[0][1], zb - za));
    return [a.map((p, i) => toward(p, b[i], t)), za + (zb - za) * t];
  };
  let from = rings[0];
  keys.forEach((key, i) => {
    const last = i === keys.length - 1;
    const to = last ? rings[i + 1] : near(rings[i + 1], rings[i]);
    add(key, from, to);
    if (last) return;
    from = near(rings[i + 1], rings[i + 2]);
    add(key, to, from);
  });
  const normal = smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(all.position, 3)), 0.9).attributes.normal.array;
  let start = 0;
  for (const [key, end] of spans) {
    P[key].position.push(...all.position.slice(start * 3, end * 3));
    P[key].normal.push(...normal.slice(start * 3, end * 3));
    P[key].uv.push(...all.uv.slice(start * 2, end * 2));
    start = end;
  }
}

// Each side of the frame and of the leaf is drawn in the room it faces, in that room's materials;
// the bulkhead and the leaf's own slab are the lounge's.
function hexDoor(lounge, bay, warm, cool, own) {
  const P = bins('skin', 'panel', 'seam', 'bracket', 'pull', 'jamb', 'bevel');
  const M = warm;
  const opening = softened(doorLine(HEX.half, HEX.high), 0.05);
  const edge = softened(doorLine(HEX.half + 0.14, HEX.high + 0.21), 0.05);
  const shoulder = softened(doorLine(HEX.half + 0.095, HEX.high + 0.145), 0.05);
  const reveal = softened(doorLine(HEX.half + 0.022, HEX.high + 0.027), 0.05);
  const wall = [[-wallAt(FORE, DECK), DECK], ...opening, [-MIDDLE, DECK], [-MIDDLE, ROOF],
    [-wallAt(FORE, ROOF), ROOF], [-wallAt(FORE, WAIST), WAIST]];
  outline(lounge, wall, FORE - WALL / 2, WALL, M.skin, 'milano-hex-bulkhead');
  const [left, right] = [HEX.x - HEX.half, HEX.x + HEX.half];
  const sill = DECK + 0.002;
  quad(P.bracket, [[left, sill, FORE - 0.1], [right, sill, FORE - 0.1],
    [right, sill, FORE + WALL / 2 + 0.25], [left, sill, FORE + WALL / 2 + 0.25]], [0, 1, 0]);
  flush(lounge, P, M);
  for (const [side, room, paint] of [[-1, lounge, warm], [1, bay, cool]]) {
    const P = bins('panel', 'seam', 'bracket', 'pull', 'jamb', 'bevel');
    const face = [0, 0, side];
    const z = FORE + side * WALL / 2;
    const at = (x, y, depth) => [x, DECK + y, z + side * depth];
    moulding(P, [[edge, z + side * 0.003], [shoulder, z + side * 0.077], [reveal, z + side * 0.081], [opening, z]], ['bracket', 'jamb', 'bevel'], face);
    for (const [x, y] of [[-0.555, 0.55], [-0.555, 1.34], [0.555, 0.55], [0.555, 1.34], [-0.18, 2.21], [0.18, 2.21]]) {
      stud(P.seam, at(HEX.x + x, y, 0.079), face, 0.013);
    }
    for (const [x, t] of [[-1.10, -1], [-0.85, 1]]) {
      strut(P, at(x, 0.42, 0.065), at(x + 0.115 * t, 2.32, 0.09), side > 0);
    }
    const railX = -0.49;
    rod(P.bracket, at(railX, 0.06, 0.027), at(railX, 2.45, 0.027), 0.035);
    flush(room, P, paint);
  }

  const leaf = group(lounge, 'milano-hex-door');
  const depth = 0.092;
  outline(leaf, doorLine(HEX.half + 0.025, HEX.high + 0.026), FORE - depth / 2, depth, M.blue, '', 0.01);
  const back = group(bay, 'milano-hex-door-bay');
  const gasket = softened(doorLine(HEX.half - 0.051, HEX.high - 0.285, 0.12), 0.05, true);
  const inset = softened(doorLine(HEX.half - 0.088, HEX.high - 0.359, 0.157), 0.05, true);
  const cap = softened(doorLine(HEX.half - 0.113, HEX.high - 0.426, 0.190), 0.05, true);
  for (const [side, room, paint] of [[-1, leaf, warm], [1, back, cool]]) {
    const D = bins('bevel', 'seam', 'pull', 'redLamp', 'jamb', 'bracket');
    const z = FORE + side * depth / 2;
    const face = [0, 0, side];
    const at = (x, y, d = 0) => [HEX.x + x, DECK + y, z + side * d];
    moulding(D, [[gasket, z + side * 0.001], [inset, z + side * 0.019], [cap, z + side * 0.021], [cap.map((p) => toward(p, [HEX.x, DECK + 1.05], 0.012)), z]], ['jamb', 'bevel', 'bevel'], face, true);
    cube(D.jamb, at(0, 1.025, 0.024), [0.203, 1.032, 0.019], [side < 0 ? '+w' : '-w']);
    for (const x of [-0.106, 0.106]) {
      rod(D.bracket, at(x, 0.50, 0.025), at(x, 1.55, 0.025), 0.022);
      for (const y of [0.51, 1.53]) cube(D.bevel, at(x, y, 0.038), [0.034, 0.035, 0.02], [side < 0 ? '+w' : '-w']);
    }
    for (const y of [1.31, 1.39, 1.47]) {
      quad(D.seam, [at(-0.075, y - 0.016, 0.036), at(0.075, y - 0.016, 0.036),
        at(0.075, y + 0.016, 0.036), at(-0.075, y + 0.016, 0.036)], face);
    }
    for (const y of [0.86, 1.21]) pipe(D.bracket, at(0.008, y, 0.032), at(0.008, y, 0.078), 0.021);
    bar(D.pull, at(0.008, 0.845, 0.078), at(0.008, 1.225, 0.078), 0.014, 12);
    cube(D.seam, at(0, 0.73, 0.039), [0.075, 0.093, 0.026]);
    for (const x of [-0.018, 0.018]) cube(D.redLamp, at(x, 0.745, 0.053), [0.014, 0.019, 0.011]);
    for (const x of [-0.30, 0.30]) {
      for (const y of [0.63, 1.43]) {
        stud(D.bracket, at(x, y), face, 0.016);
      }
    }
    flush(room, D, paint);
  }
  own.leaf = leaf;
  own.leafBay = back;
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
    const z = faceZ - 0.026;
    pressed(P.panel, [[-0.27, y, z], [0.27, y, z], [0.27, y + 0.081, z - 0.014],
      [-0.27, y + 0.081, z - 0.014]], [0, 0, -1], 0.007, 0.01, 1);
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
    pipe(steps.tread, [-RAIL, y, LADDER_Z - 0.013], [RAIL, y, LADDER_Z - 0.013], 0.018, 14);
    cube(steps.seam, [0, y + 0.015, LADDER_Z - 0.015], [0.37, 0.008, 0.014], ['-v']);
  }
  placed(centre, steps, M);
  shaftWalls(P.panel);
  const [z0, z1] = SHAFT.z;
  for (const x of [-SHAFT.half, SHAFT.half]) {
    rod(P.bracket, [x, ROOF - 0.024, z0], [x, ROOF - 0.024, z1], 0.045);
  }
  rod(P.bracket, [-SHAFT.half, ROOF - 0.024, z0], [SHAFT.half, ROOF - 0.024, z0], 0.045);
  ceilingLamp(P, [0, ROOF - 0.04, z0 - 0.08], 0.076, false);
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
  const warm = palette({ share: 8, tint: '#FFE6C8' });
  // The blue door stands where the lounge's amber lamps hardly reach: the fill keeps it blue.
  for (const name of ['blue', 'jamb', 'bevel']) wear(warm[name], { ...warm[name].userData.wearWith, fill: 14, tint: '#DCE8FF', grime: 0.35 });
  const own = { hexOpen: 0 };
  const boarding = group(zones.hatch, 'milano-boarding-tube', [0, 0, 0], 'tube');
  const hatchBay = group(zones.hatch, 'milano-hatch-bay', [0, 0, 0], 'bay');
  const jamb = group(zones.lounge, 'milano-hex-jamb', [0, 0, 0], 'hex');
  const deckLadder = group(zones.lounge, 'milano-deck-ladder', [0, 0, 0], 'ladder');
  tube(boarding, M);
  bay(hatchBay, M, own);
  hexDoor(jamb, group(zones.hatch, 'milano-hex-jamb-bay', [0, 0, 0], 'bay'), warm, M, own);
  ladderWall(deckLadder, warm);
  floorHatch(zones.cockpit, palette({ share: 4 }));

  const light = (parent, colour, power, reach, at) => {
    const lamp = new THREE.PointLight(colour, power, reach, 1.7);
    lamp.position.set(...at);
    parent.add(lamp);
  };
  light(boarding, '#E6F0E8', 4.6, 3.0, [HX - 0.08, BELLY + 0.05, HZ + 0.05]);
  light(hatchBay, '#D9E4E8', 7.5, 6.5, [-0.79, ROOF - 0.68, 5.47]);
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
  for (const leaf of [own.leaf, own.leafBay]) if (leaf) leaf.position.x = SHIFT * k;
  const ajar = drive.ajar ?? 0;
  if (own.lamp) {
    const on = ajar >= 0.97 ? GREEN : ajar <= 0.03 || Math.floor(t * 3) % 2 ? AMBER : null;
    own.lamp.visible = !!on;
    if (on) own.lamp.material.color.copy(on);
  }
}
