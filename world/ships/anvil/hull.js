// Anvil's hull: an original dropship, at true size. Nose toward +z, landing gear on y = 0, facing
// the nose the ship's left hand (port) is +x.
//
// Its silhouette (refs/anvil/board.md, frames 01 to 16, 41, 42): a long eight-sided body, round
// over the top by its shading and flattish under the belly, the bay inside it; the roof stepping up
// over the raised flight deck behind a blunt nose under a blister of glass, the windscreen of two
// big panes split by a post, a side pane each side of it, eyebrow panes over it, big side windows,
// lower-quarter and chin panes at the pilots' feet; rounded sponsons along the lower flanks over
// the main gear, each stepping down to a low step fairing where a side door slides; a straight beam
// over the bay on a blended root fairing, an aerofoil with flaperons along its trailing edge,
// carrying an engine pod at each tip; the tail sweeping up from the bay's aft end into a cone, the
// ramp its underside, an H-tail across its end, each fin with its rudder. A chin ball in a louvred
// collar under the nose, a banded probe off its starboard cheek.
//
// The skin is painted, not plain: one canvas carries its panel lines, rivet rows, access panels,
// grime low on the flanks and round the stern, scuffs by the doors and the pods' soot on the beam;
// another carries the livery laid over it: ANVIL on the flanks of the hump, AV-04 large on the
// sponsons, the fin code 04 under an olive flash, the olive stripe down each flank, hazard edging
// round the doors and the ramp's frame, NO STEP on the beam and the tailplane, RESCUE by the crew
// door, the anti-glare panel ahead of the windscreen. BEWARE OF BLAST is on the pods (drive.js).
//
// Behind the nose glass the skin is cut away; a low-poly flight deck (`through`: its lining, floor
// and bulkhead, the panel and its glare shield, the pedestal, both seats) shows through it from
// outside and is put away while the owner is aboard (anvil.js idle).
//
// This file builds the body, the nose and its glass, the tail cone, the sponsons, the beam, the
// stabiliser and fins, the side doors and windows outside, the lamps, the markings; it puts in the
// stern from ramp.js (the ramp, the upper door, the stern well) and the drive from drive.js (the
// pods, the gear and its bays, the wash). Every measurement is plan.js's. Everything that does not
// move is gathered into a few meshes, one for each material.
import { THREE, std, basic, glow, fitFont } from '../../../storyboard/rig.js';
import { OUTER, NOSE_TIP, SILL_Z, DECK, UP, STERN, BEAM, GLAZING, FLANK, DOORS, LAYOUT, BULKHEAD, SEAT as SEAT_PLAN, sectionAt, corners, rampLine, slideOf, halfAt, RAMP } from './plan.js';
import { FACE, hash, unit } from './kit.js';
import { stern } from './ramp.js';
import { drive } from './drive.js';
import { read, hull } from '../hullglb.js';

export const PAINT = { hull: '#8A8F86', plate: '#787D74', dark: '#2F3331', rough: 0.78, metal: 0.05 };
export const ACCENT = '#8C9A3E';
export const SEAT = SEAT_PLAN;

const TAU = Math.PI * 2;
const RED = '#FF3A2E';
const WHITE = '#F4F2E8';
const lerp = (a, b, k) => a + (b - a) * k;
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const neg = (a) => [-a[0], -a[1], -a[2]];
const uniq = (list) => [...new Set(list.map((v) => Math.round(v * 1e4) / 1e4))].sort((a, b) => a - b);

// The colours of the small parts, carried on their triangles' corners.
const INK = {
  dark: '#2B2F2D',   // trims, seams, antennas
  frame: '#1E2221',  // the glazing's frames, the windows' rings
  seal: '#3C413E',   // door seals and tracks
  black: '#151716',  // the chin collar, the probe's base, the doors' openings
  red: '#B0261E',    // fittings by the portholes, the probe's bands
  white: '#E4E1D6',  // the probe's cover
  metal: '#A2A7A3',  // the probe's nozzle, handles
  grey: '#80857F',   // the chin ball, the dish
  lens: '#0F161B',   // the chin ball's lens
  lamp: '#C3CDD0',   // the lamps' lenses in the skin
  tread: '#383C39',  // the steps' treads
  wall: '#3E4442',   // the flight deck seen through the glass
  panel: '#2B2F2F',
  shield: '#151717',
  seat: '#5A5A52',
};

///////////////
// Heaps
///////////////

// A heap of triangles for one material, made into one mesh at the end; `color` is used only by a
// material that carries its colours on its corners.
const heap = () => ({ position: [], normal: [], uv: [], color: [] });
const COLOURS = new Map();
const rgb = (hex) => {
  if (!COLOURS.has(hex)) COLOURS.set(hex, new THREE.Color(hex).toArray());
  return COLOURS.get(hex);
};

// One flat piece through three or four corners, turned to face `facing`; per-corner normals and uv
// if given.
function face(into, points, facing, { normals = null, uvs = null, colour = INK.dark } = {}) {
  const n = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
  const out = dot(n, facing) >= 0;
  const flat = out ? n : neg(n);
  const tris = points.length === 4 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]];
  const c = rgb(colour);
  for (const t of tris) {
    for (const k of out ? t : [t[0], t[2], t[1]]) {
      into.position.push(...points[k]);
      into.normal.push(...(normals ? normals[k] : flat));
      into.uv.push(...(uvs ? uvs[k] : [0.5, 0.5]));
      into.color.push(...c);
    }
  }
}

// A three.js shape put into a heap at `matrix`, in one colour.
function put(into, geometry, matrix, colour = INK.dark) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.applyMatrix4(matrix);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = g.attributes.uv;
  const c = rgb(colour);
  for (let i = 0; i < p.count; i += 1) {
    into.position.push(p.getX(i), p.getY(i), p.getZ(i));
    into.normal.push(n.getX(i), n.getY(i), n.getZ(i));
    into.uv.push(uv ? uv.getX(i) : 0.5, uv ? uv.getY(i) : 0.5);
    into.color.push(...c);
  }
  g.dispose();
  if (g !== geometry) geometry.dispose();
}

// Where a shape is put: at [x, y, z], turned by [rx, ry, rz] (in that order), stretched by `scale`.
const at = ([x, y, z], [rx, ry, rz] = [0, 0, 0], [sx, sy, sz] = [1, 1, 1]) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

// Boxes, rods and runs of rod: the small parts.
const boxIn = (into, size, where, turn, colour) => put(into, new THREE.BoxGeometry(...size), at(where, turn), colour);
function rodIn(into, a, b, r, colour, sides = 6, r2 = r) {
  const along = sub(b, a);
  const g = new THREE.CylinderGeometry(r2, r, Math.hypot(...along), sides, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...along).normalize());
  put(into, g, new THREE.Matrix4().compose(new THREE.Vector3(...mix(a, b, 0.5)), q, new THREE.Vector3(1, 1, 1)), colour);
}
const pipeIn = (into, points, r, colour, sides = 4) => {
  for (let i = 0; i < points.length - 1; i += 1) rodIn(into, points[i], points[i + 1], r, colour, sides);
};

// A heap made into one mesh of its material.
function made(parent, into, material, name, shadow = true) {
  if (!into.position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  if (material.vertexColors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(into.color, 3));
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

///////////////
// The paint: panel lines and weathering
///////////////

// One canvas for the whole skin. Its upper two thirds are the body, laid out by z along its width
// and by `s`, the distance round the section from the middle of the belly (port +, starboard -),
// down its height; its lower third is the beam, by x along its width and round its section (from
// the trailing edge over the top, round the leading edge and back under) down its height.
const SKIN = { w: 2048, h: 1536, body: 1024, z0: -12.6, z1: 8.0, s: 7.2, x: 8.2 };
const colOf = (z) => ((z - SKIN.z0) / (SKIN.z1 - SKIN.z0)) * SKIN.w;
const rowOf = (s) => (0.5 - s / (2 * SKIN.s)) * SKIN.body;
const skinUV = (z, s) => [(z - SKIN.z0) / (SKIN.z1 - SKIN.z0), 1 - rowOf(s) / SKIN.h];
const beamCol = (x) => ((x + SKIN.x) / (2 * SKIN.x)) * SKIN.w;
const beamRow = (f) => SKIN.body + f * (SKIN.h - SKIN.body);
const beamUV = (x, f) => [beamCol(x) / SKIN.w, 1 - beamRow(f) / SKIN.h];

// On the flank, between the chine and the shoulder, s is the height plus this.
const FLANK_S = 0.98;

function seam(pen, x0, y0, x1, y1, width = 2.2, ink = 0.5) {
  pen.strokeStyle = `rgba(22, 24, 20, ${ink})`;
  pen.lineWidth = width;
  pen.beginPath();
  pen.moveTo(x0, y0);
  pen.lineTo(x1, y1);
  pen.stroke();
  pen.strokeStyle = 'rgba(255, 255, 250, 0.16)';
  pen.lineWidth = 1;
  pen.beginPath();
  pen.moveTo(x0 + 1.5, y0 + 1.5);
  pen.lineTo(x1 + 1.5, y1 + 1.5);
  pen.stroke();
}
function rivets(pen, x0, y0, x1, y1, every = 9) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / every));
  pen.fillStyle = 'rgba(30, 32, 28, 0.32)';
  for (let i = 0; i <= n; i += 1) pen.fillRect(lerp(x0, x1, i / n) - 1, lerp(y0, y1, i / n) - 1, 2, 2);
}
// An access panel at z, s (its middle), `long` by `tall` metres: its seam and its fasteners.
function hatch(pen, z, s, long, tall, seed) {
  const [x0, x1] = [colOf(z - long / 2), colOf(z + long / 2)];
  const [y0, y1] = [rowOf(s + tall / 2), rowOf(s - tall / 2)];
  pen.fillStyle = `rgba(${hash(seed) > 0.5 ? '255, 255, 250' : '20, 22, 18'}, 0.05)`;
  pen.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (const [a, b, c, d] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]) {
    seam(pen, a, b, c, d, 1.6, 0.42);
    const [ix, iy] = [b === d ? 0 : 4 * Math.sign(x1 - x0) * (a === x0 ? 1 : -1), b === d ? 4 * Math.sign(y1 - y0) * (b === y0 ? 1 : -1) : 0];
    rivets(pen, a + ix, b + iy, c + ix, d + iy, 11);
  }
}
// A smear of dirt: a soft blot, or a streak dragged `dx`, `dy` pixels.
function blot(pen, x, y, r, alpha, tone = '34, 33, 26') {
  const stain = pen.createRadialGradient(x, y, 0, x, y, r);
  stain.addColorStop(0, `rgba(${tone}, ${alpha})`);
  stain.addColorStop(1, `rgba(${tone}, 0)`);
  pen.fillStyle = stain;
  pen.fillRect(x - r, y - r, r * 2, r * 2);
}
function streak(pen, x, y, dx, dy, width, alpha, tone = '34, 33, 26') {
  const run = pen.createLinearGradient(x, y, x + dx, y + dy);
  run.addColorStop(0, `rgba(${tone}, ${alpha})`);
  run.addColorStop(1, `rgba(${tone}, 0)`);
  pen.strokeStyle = run;
  pen.lineWidth = width;
  pen.lineCap = 'round';
  pen.beginPath();
  pen.moveTo(x, y);
  pen.lineTo(x + dx, y + dy);
  pen.stroke();
}
// Scuffs where boots and kit rub: light scratches and dark marks over a patch of the body.
function scuffs(pen, z0, z1, s0, s1, seed, count = 60) {
  for (let i = 0; i < count; i += 1) {
    const x = colOf(lerp(z0, z1, hash(seed + i * 1.3)));
    const y = rowOf(lerp(s0, s1, hash(seed + i * 2.7)));
    const long = 4 + 22 * hash(seed + i * 3.9);
    const a = (hash(seed + i * 5.1) - 0.5) * 0.9;
    pen.strokeStyle = i % 3 ? `rgba(240, 240, 228, ${0.18 + 0.22 * hash(seed + i)})` : `rgba(26, 26, 20, ${0.22 + 0.22 * hash(seed + i)})`;
    pen.lineWidth = i % 3 ? 1.2 : 2.5;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + Math.cos(a) * long, y + Math.sin(a) * long);
    pen.stroke();
  }
}

function paintSkin(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  // Touched-up panels: the same grey a shade apart.
  for (let i = 0; i < 70; i += 1) {
    const z = lerp(SKIN.z0, SKIN.z1, hash(i * 3.1 + 1));
    const s = lerp(-SKIN.s, SKIN.s, hash(i * 5.7 + 2));
    const [long, tall] = [0.5 + 1.4 * hash(i * 7.3), 0.3 + 0.8 * hash(i * 9.1)];
    pen.fillStyle = hash(i * 11.3) > 0.5 ? `rgba(255, 255, 250, ${0.05 + 0.06 * hash(i)})` : `rgba(20, 22, 18, ${0.04 + 0.06 * hash(i)})`;
    pen.fillRect(colOf(z), rowOf(s), colOf(z + long) - colOf(z), rowOf(s - tall) - rowOf(s));
  }
  // The body's frames and stringers are the model's own seams (blender/body.py, stern.py), so the
  // canvas draws no lines of its own along them: two sets would cross.
  // Access panels: low on the flanks over the gear and the avionics, on the hump, the tail cone.
  const panels = [
    [-1.4, 2.0, 0.7, 0.4], [-2.5, 2.6, 0.5, 0.35], [2.4, 2.1, 0.8, 0.45], [3.3, 2.7, 0.5, 0.5], [5.9, 2.3, 0.4, 0.3],
    [-7.0, 4.6, 0.7, 0.4], [-9.9, 5.1, 0.6, 0.35], [-11.0, 3.9, 0.5, 0.3], [-3.2, 5.6, 0.8, 0.5], [2.4, 5.4, 0.6, 0.5],
    [-0.4, 4.9, 0.45, 0.3], [4.2, 1.2, 0.6, 0.5], [-4.6, 0.9, 0.9, 0.5], [0.6, 0.6, 1.0, 0.6],
  ];
  panels.forEach(([z, s, long, tall], i) => {
    for (const side of [-1, 1]) hatch(pen, z + (side < 0 ? 0.15 : 0), side * s, long, tall, i * 13 + side);
  });
  // Grime low on the flanks and under the belly: darker toward the belly, streaks dragged aft by
  // the airflow, worst behind the gear and the step fairings.
  for (const side of [-1, 1]) {
    const [ya, yb] = [rowOf(side * 3.4), rowOf(side * 1.2)];
    const band = pen.createLinearGradient(0, ya, 0, yb);
    band.addColorStop(0, 'rgba(40, 38, 30, 0)');
    band.addColorStop(1, 'rgba(40, 38, 30, 0.24)');
    pen.fillStyle = band;
    pen.fillRect(colOf(-12.2), Math.min(ya, yb), colOf(7.8) - colOf(-12.2), Math.abs(yb - ya));
    for (let i = 0; i < 90; i += 1) {
      const z = lerp(-8.0, 7.2, hash(i * 2.3 + side));
      const s = side * lerp(1.1, 3.3, hash(i * 4.9 + side) ** 1.6);
      streak(pen, colOf(z), rowOf(s), -(20 + 120 * hash(i * 6.1 + side)), 0, 2 + 6 * hash(i * 8.3), 0.08 + 0.14 * hash(i * 1.9 + side));
    }
    for (const z of [-1.4, -0.6, -2.4]) for (let i = 0; i < 8; i += 1) blot(pen, colOf(z - 0.3 * hash(i + z)), rowOf(side * lerp(1.4, 2.6, hash(i * 3 + z))), 18 + 30 * hash(i * 5 + z), 0.16);
  }
  pen.fillStyle = 'rgba(34, 33, 26, 0.1)';
  pen.fillRect(0, rowOf(1.0), w, rowOf(-1.0) - rowOf(1.0));
  // Round the stern: hydraulic weeps and dirt along the ramp's frame and the tail's underside.
  for (let i = 0; i < 40; i += 1) {
    const side = i % 2 ? 1 : -1;
    const z = lerp(-8.3, -5.1, hash(i * 7.7));
    streak(pen, colOf(z), rowOf(side * lerp(1.6, 2.4, hash(i * 3.3))), -(10 + 60 * hash(i * 2.2)), side * 8 * hash(i), 3 + 5 * hash(i * 4.4), 0.12 + 0.12 * hash(i * 5.5));
  }
  for (let i = 0; i < 20; i += 1) blot(pen, colOf(lerp(-12, -8.2, hash(i * 9.1))), rowOf(lerp(-2.2, 2.2, hash(i * 4.3))), 20 + 30 * hash(i), 0.12);
  // Scuffs under and round each side door, and round its handle.
  for (const door of Object.values(DOORS)) {
    const [z0, z1] = door.z;
    const sill = (LEAF.low + FLANK_S) * door.side;
    scuffs(pen, z0 - 0.1, z1 + 0.1, sill - door.side * 0.55, sill + door.side * 0.1, z0 * 13, 90);
    scuffs(pen, z0 - 0.15, z0 + 0.2, sill + door.side * 0.6, sill + door.side * 1.2, z1 * 7, 25);
    scuffs(pen, z1 - 0.2, z1 + 0.15, sill + door.side * 0.6, sill + door.side * 1.2, z1 * 3, 25);
    blot(pen, colOf((z0 + z1) / 2), rowOf(sill - door.side * 0.25), 60, 0.16);
  }
  // A rain run under each window and porthole.
  for (const window of FLANK) {
    const s = window.side * (window.at[1] + DECK + FLANK_S - 0.25);
    streak(pen, colOf(window.at[2]), rowOf(s), -6, window.side * 40, 6, 0.12);
  }

  // The beam: its rib lines across, the spar seams along, the flaperons' hinge line, and the
  // pods' soot on its outer ends, dragged aft over both faces toward the trailing edge.
  const [b0, b1] = [beamRow(0), beamRow(1)];
  for (let x = -8; x <= 8.01; x += 0.8) {
    seam(pen, beamCol(x), b0, beamCol(x), b1, 1.8, 0.35);
    rivets(pen, beamCol(x) + 4, b0, beamCol(x) + 4, b1, 10);
  }
  for (const f of [0.06, 0.18, 0.37, 0.63, 0.82, 0.94]) seam(pen, beamCol(-8), beamRow(f), beamCol(8), beamRow(f), 2, 0.45);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 70; i += 1) {
      const x = side * lerp(6.4, 8.0, hash(i * 3.7 + side) ** 0.7);
      const upper = i % 2 === 0;
      const f = upper ? lerp(0.12, 0.38, hash(i * 5.3)) : lerp(0.62, 0.88, hash(i * 5.3));
      streak(pen, beamCol(x), beamRow(f), side * -10 * hash(i), (upper ? -1 : 1) * (40 + 90 * hash(i * 7.1)), 4 + 10 * hash(i * 2.9), 0.12 + 0.2 * hash(i * 1.3), '24, 22, 18');
    }
    blot(pen, beamCol(side * 7.6), beamRow(0.08), 90, 0.35, '20, 18, 14');
    blot(pen, beamCol(side * 7.6), beamRow(0.92), 90, 0.35, '20, 18, 14');
  }
}

///////////////
// The livery
///////////////

// One canvas of every marking, each in its own region [x, y, w, h] in pixels; laid on the skin by
// quads whose corners take their uv from these.
const DECAL = { w: 1024, h: 1024 };
const REGION = {
  name: [0, 0, 640, 150],       // ANVIL, on the flanks of the hump
  code: [640, 0, 384, 120],     // AV-04, large on the sponsons
  fin: [0, 160, 240, 520],      // the fin's flash, its code 04, the ship's name
  hazardLong: [256, 160, 768, 24],
  hazardShort: [256, 192, 768, 24],
  noStep: [256, 224, 256, 72],
  rescue: [520, 224, 320, 72],
  glare: [848, 224, 64, 64],    // the anti-glare panel's flat dark
  stripe: [256, 312, 768, 32],  // the olive stripe and the thin line over it
};
const INKED = '#1C1F1E';
function hazardRun(pen, [x, y, w, h], count) {
  pen.fillStyle = '#26241F';
  pen.fillRect(x, y, w, h);
  pen.fillStyle = '#D9A21B';
  const pitch = w / count;
  for (let i = -1; i <= count; i += 1) {
    pen.beginPath();
    pen.moveTo(x + i * pitch, y + h);
    pen.lineTo(x + i * pitch + h * 0.8, y);
    pen.lineTo(x + i * pitch + pitch * 0.5 + h * 0.8, y);
    pen.lineTo(x + i * pitch + pitch * 0.5, y + h);
    pen.fill();
  }
}
function paintLivery(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const words = (string, [x, y, rw, rh], size, colour, weight = 700, track = 4) => {
    pen.font = fitFont(pen, string, rw * 0.9, size, FACE, weight, track);
    pen.fillStyle = colour;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.letterSpacing = `${track}px`;
    pen.fillText(string, x + rw / 2, y + rh * 0.54);
    pen.letterSpacing = '0px';
  };
  words('ANVIL', REGION.name, 150, INKED, 700, 22);
  words('AV-04', REGION.code, 124, INKED, 700, 8);
  // The fin: an olive flash slanting across its top with a thin cream line under it, the code
  // under that, the name and the code small at its foot.
  const [fx, fy, fw, fh] = REGION.fin;
  pen.fillStyle = ACCENT;
  pen.beginPath();
  pen.moveTo(fx, fy + fh * 0.05);
  pen.lineTo(fx + fw, fy);
  pen.lineTo(fx + fw, fy + fh * 0.14);
  pen.lineTo(fx, fy + fh * 0.21);
  pen.fill();
  pen.fillStyle = '#E6E2C8';
  pen.beginPath();
  pen.moveTo(fx, fy + fh * 0.235);
  pen.lineTo(fx + fw, fy + fh * 0.165);
  pen.lineTo(fx + fw, fy + fh * 0.185);
  pen.lineTo(fx, fy + fh * 0.255);
  pen.fill();
  words('04', [fx, fy + fh * 0.3, fw, fh * 0.36], 200, INKED, 700, 4);
  words('ANVIL', [fx, fy + fh * 0.7, fw, fh * 0.1], 44, INKED, 700, 6);
  words('AV-04', [fx, fy + fh * 0.82, fw, fh * 0.08], 34, INKED, 600, 4);
  hazardRun(pen, REGION.hazardLong, 22);
  hazardRun(pen, REGION.hazardShort, 9);
  // NO STEP between two rules.
  const [nx, ny, nw, nh] = REGION.noStep;
  pen.fillStyle = INKED;
  pen.fillRect(nx + 8, ny + 6, nw - 16, 5);
  pen.fillRect(nx + 8, ny + nh - 11, nw - 16, 5);
  words('NO STEP', [nx, ny + 6, nw, nh - 12], 46, INKED, 700, 4);
  // RESCUE and its arrow, pointing to the left of the picture: the quad lays that end toward the
  // door.
  const [rx, ry, rw, rh] = REGION.rescue;
  pen.fillStyle = '#C4271C';
  pen.beginPath();
  pen.moveTo(rx + 6, ry + rh / 2);
  pen.lineTo(rx + 50, ry + 8);
  pen.lineTo(rx + 50, ry + rh / 2 - 9);
  pen.lineTo(rx + 96, ry + rh / 2 - 9);
  pen.lineTo(rx + 96, ry + rh / 2 + 9);
  pen.lineTo(rx + 50, ry + rh / 2 + 9);
  pen.lineTo(rx + 50, ry + rh - 8);
  pen.fill();
  words('RESCUE', [rx + 100, ry, rw - 104, rh], 52, '#C4271C', 700, 5);
  const [gx, gy, gw, gh] = REGION.glare;
  pen.fillStyle = '#262A28';
  pen.fillRect(gx, gy, gw, gh);
  const [sx, sy, sw, sh] = REGION.stripe;
  pen.fillStyle = ACCENT;
  pen.fillRect(sx, sy + sh * 0.3, sw, sh * 0.7);
  pen.fillStyle = '#E6E2C8';
  pen.fillRect(sx, sy, sw, sh * 0.14);
}

// The uv corners of a region, a pixel in from its edges: the picture's lower left, lower right,
// upper right, upper left; `from` and `to` take a share of its width.
function regionUV(name, from = 0, to = 1) {
  const [x, y, w, h] = REGION[name];
  const u0 = (x + 1 + (w - 2) * from) / DECAL.w;
  const u1 = (x + 1 + (w - 2) * to) / DECAL.w;
  const v0 = 1 - (y + h - 1) / DECAL.h;
  const v1 = 1 - (y + 1) / DECAL.h;
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
}

// Canvases drawn once and shared by every Anvil built; each build makes its own textures of them.
const CANVASES = {};
function texture(name, w, h, draw) {
  if (!CANVASES[name]) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d'), w, h);
    CANVASES[name] = canvas;
  }
  const made = new THREE.CanvasTexture(CANVASES[name]);
  made.colorSpace = THREE.SRGBColorSpace;
  made.anisotropy = 8;
  return made;
}

///////////////
// The body's lines
///////////////

// A section's eight corners, as plan.js's corners() gives them, port keel first: the body's from
// the sill forward; the stern's, between the sill and the upper door's hinge, open underneath with
// its flanks down to the shut ramp's line; the tail cone's aft of the hinge.
const bodyRing = (z) => corners(sectionAt(Math.max(z, SILL_Z)));
function sternRing(z) {
  const zz = Math.min(SILL_Z, Math.max(STERN.end, z));
  const s = sectionAt(zz);
  const low = rampLine(zz);
  const half = RAMP.wide / 2;
  const port = [[half, low], [Math.max(half, s.chine[1]), Math.max(s.chine[0], low + 0.05)], [s.shoulder[1], Math.max(s.shoulder[0], low + 0.1)], [s.roof[1], s.roof[0]]];
  return [...port, ...port.slice().reverse().map(([x, y]) => [-x, y])];
}
const coneRing = (z) => corners(sectionAt(Math.min(z, STERN.end)));
const ringOfZ = (z) => (z >= SILL_Z ? bodyRing(z) : z > STERN.end ? sternRing(z) : coneRing(z));

// The facets round a section, each from corner a to corner b as plan.js's onFacet runs them, and
// the skin it is painted in.
const FACETS = [
  { name: 'belly', a: 7, b: 0, side: 0, skin: 'plate' },
  { name: 'lower', a: 0, b: 1, side: 1, skin: 'plate' },
  { name: 'side', a: 1, b: 2, side: 1, skin: 'hull' },
  { name: 'upper', a: 2, b: 3, side: 1, skin: 'hull' },
  { name: 'roof', a: 4, b: 3, side: 0, skin: 'hull' },
  { name: 'upper', a: 5, b: 4, side: -1, skin: 'hull' },
  { name: 'side', a: 6, b: 5, side: -1, skin: 'hull' },
  { name: 'lower', a: 7, b: 6, side: -1, skin: 'plate' },
];
const facetOf = (name, side = 0) => FACETS.find((f) => f.name === name && (f.side === 0 || f.side === side));
const panesOn = (facet) => GLAZING.filter((pane) => pane.facet === facet.name && (facet.side === 0 || pane.side === facet.side));

// The smooth normal at corner i of the section at z: the two facets that meet there, averaged, so
// the eight-sided body shades round. `closed` false for a ring open under the belly.
function normalAt(ringOf, z, i, closed = true) {
  const ring = ringOf(z);
  const n = ring.length;
  const dz = 0.03;
  const [f, b] = [ringOf(z + dz)[i], ringOf(z - dz)[i]];
  const along = [f[0] - b[0], f[1] - b[1], 2 * dz];
  const p = [...ring[i], 0];
  const middle = (ring[0][1] + ring[3][1]) / 2;
  let sum = [0, 0, 0];
  for (const j of [i - 1, i + 1]) {
    if (!closed && (j < 0 || j >= n)) continue;
    const q = [...ring[(j + n) % n], 0];
    let normal = unit(cross(sub(q, p), along));
    const out = [p[0] + q[0], p[1] + q[1] - 2 * middle, 0];
    if (dot(normal, out) < 0) normal = neg(normal);
    sum = add(sum, normal);
  }
  return unit(sum);
}

// The distance round the section from the middle of the belly to each port corner.
function arcs(ring) {
  const s = [ring[0][0]];
  for (let i = 1; i < 4; i += 1) s.push(s[i - 1] + Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]));
  return s;
}
// s at a point `t` along a facet of a ring; across the roof, `half` says which side of its middle.
function arcOn(ring, facet, t, half = 1) {
  const s = arcs(ring);
  if (facet.name === 'belly') return lerp(ring[7][0], ring[0][0], t);
  if (facet.name === 'roof') return half * (s[3] + ring[3][0] - Math.abs(lerp(ring[4][0], ring[3][0], t)));
  const k = { lower: 0, side: 1, upper: 2 }[facet.name];
  return facet.side * lerp(s[k], s[k + 1], t);
}

// A point on a facet at z, `t` across it, with its smooth normal and its uv; `lift` metres out
// along the normal.
function onSkin(ringOf, facet, z, t, { closed = true, lift = 0, half = 1 } = {}) {
  const ring = ringOf(z);
  const p = [...mix(ring[facet.a], ring[facet.b], t), z];
  const normal = unit(mix(normalAt(ringOf, z, facet.a, closed), normalAt(ringOf, z, facet.b, closed), t));
  return { p: add(p, normal, lift), normal, uv: skinUV(z, arcOn(ring, facet, t, half)) };
}

// The skin between stations `zs` (rising), facet by facet, cut away under the glazing when `cut`;
// `lining` puts it all in that heap facing in, `inset` metres inside, for the flight deck seen
// through the glass.
function skin(heaps, ringOf, zs, { closed = true, cut = false, only = null, lining = null, inset = 0 } = {}) {
  for (const facet of FACETS) {
    if ((!closed && facet.name === 'belly') || (only && !only(facet))) continue;
    const panes = cut ? panesOn(facet) : [];
    const z = uniq([...zs, ...panes.flatMap((pane) => pane.z)]).filter((v) => v >= zs[0] - 1e-6 && v <= zs[zs.length - 1] + 1e-6);
    const t = uniq([0, 1, ...(facet.name === 'roof' ? [0.5] : []), ...panes.flatMap((pane) => pane.t)]);
    for (let i = 0; i < z.length - 1; i += 1) {
      for (let j = 0; j < t.length - 1; j += 1) {
        const [zm, tm] = [(z[i] + z[i + 1]) / 2, (t[j] + t[j + 1]) / 2];
        if (panes.some((pane) => zm > pane.z[0] && zm < pane.z[1] && tm > pane.t[0] && tm < pane.t[1])) continue;
        const half = tm > 0.5 ? 1 : -1;
        const cell = [[z[i], t[j]], [z[i + 1], t[j]], [z[i + 1], t[j + 1]], [z[i], t[j + 1]]].map(([cz, ct]) => onSkin(ringOf, facet, cz, ct, { closed, lift: -inset, half }));
        const normals = cell.map((c) => (lining ? neg(c.normal) : c.normal));
        const facing = unit(normals.reduce((sum, n) => add(sum, n), [0, 0, 0]));
        face(lining ?? heaps[facet.skin], cell.map((c) => c.p), facing, { normals, uvs: cell.map((c) => c.uv), colour: INK.wall });
      }
    }
  }
}

// A fan closing a ring on a point: the nose's tip, the tail cone's end.
function tip(into, ringOf, z, point, facing, normalOut) {
  const ring = ringOf(z);
  const s = arcs(ring);
  for (let k = 0; k < ring.length; k += 1) {
    const j = (k + 1) % ring.length;
    const points = [[...ring[k], z], [...ring[j], z], point];
    const normals = [normalAt(ringOf, z, k), normalAt(ringOf, z, j), normalOut].map((n) => unit(add(n, facing, 0.6)));
    const arcAt = (i) => (i < 4 ? s[i] : -s[7 - i]);
    face(into, points, facing, { normals, uvs: [skinUV(z, arcAt(k)), skinUV(z, arcAt(j)), skinUV(point[2], (arcAt(k) + arcAt(j)) / 2)] });
  }
}

///////////////
// Lofts
///////////////

// Rings of points joined in quads, ring to ring: a sponson, the beam, a fin. Normals by the shape's
// own curve, outward by `outward(p)`; `uv(r, i, p)` maps each point; `closed` rings join their last
// point to their first.
function loft(into, rings, { closed = true, outward, uv }) {
  const n = rings[0].length;
  const normals = rings.map((ring, r) => ring.map((p, i) => {
    const prev = ring[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const next = ring[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const along = sub(rings[Math.min(rings.length - 1, r + 1)][i], rings[Math.max(0, r - 1)][i]);
    let normal = unit(cross(sub(next, prev), along));
    if (dot(normal, outward(p)) < 0) normal = neg(normal);
    return normal;
  }));
  for (let r = 0; r < rings.length - 1; r += 1) {
    for (let i = 0; i < (closed ? n : n - 1); i += 1) {
      const j = (i + 1) % n;
      const idx = [[r, i], [r + 1, i], [r + 1, j], [r, j]];
      const ns = idx.map(([a, b]) => normals[a][b]);
      face(into, idx.map(([a, b]) => rings[a][b]), unit(ns.reduce((sum, v) => add(sum, v), [0, 0, 0])), { normals: ns, uvs: idx.map(([a, b]) => uv(a, b, rings[a][b])) });
    }
  }
}
// A flat fan over a ring, facing `facing`.
function lid(into, ring, facing, uvOf, colour = INK.dark) {
  const c = ring.reduce((sum, p) => add(sum, p, 1 / ring.length), [0, 0, 0]);
  for (let i = 0; i < ring.length; i += 1) {
    const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
    face(into, [a, b, c], facing, { normals: [facing, facing, facing], uvs: [uvOf(a), uvOf(b), uvOf(c)], colour });
  }
}

// An aerofoil's half thickness at `f` of the chord from its leading edge, as a share of the chord,
// for a section `t` thick.
const thick = (f, t) => 5 * t * (0.2969 * Math.sqrt(f) - 0.126 * f - 0.3516 * f * f + 0.2843 * f ** 3 - 0.1036 * f ** 4);
// A section's points as [f, upper (1) or lower (-1)], from the trailing end over the top, round the
// leading edge and back under; cut between `from` and `to` of the chord.
const FS = [0, 0.025, 0.08, 0.18, 0.3, 0.45, 0.6, 0.76, 0.9, 1];
function section(from = 0, to = 1) {
  const fs = uniq([from, to, ...FS.filter((f) => f > from && f < to)]);
  const upper = fs.slice().reverse().map((f) => [f, 1]);
  const lower = fs.slice(from === 0 ? 1 : 0, to === 1 ? -1 : undefined).map((f) => [f, -1]);
  return [...upper, ...lower];
}
// The share of the way round a section a point is: 0 at the trailing edge on top, 0.5 at the
// leading edge, 1 at the trailing edge underneath.
const roundOf = ([f, up]) => (up > 0 ? (1 - f) * 0.5 : 0.5 + f * 0.5);

///////////////
// The glass and the windows
///////////////

// Every pane of the glazing outside, laid on the skin just proud of it, see-through and tinted; its
// frame round it, and the windscreen's centre post.
function glazing(glass, trim) {
  for (const pane of GLAZING) {
    const facet = facetOf(pane.facet, pane.side);
    const half = pane.side;
    const zs = uniq([...pane.z, ...OUTER.map(([z]) => z).filter((z) => z > pane.z[0] && z < pane.z[1])]);
    for (let i = 0; i < zs.length - 1; i += 1) {
      const cell = [[zs[i], pane.t[0]], [zs[i + 1], pane.t[0]], [zs[i + 1], pane.t[1]], [zs[i], pane.t[1]]].map(([z, t]) => onSkin(bodyRing, facet, z, t, { lift: 0.004, half }));
      face(glass, cell.map((c) => c.p), cell[0].normal, { normals: cell.map((c) => c.normal) });
    }
    const edge = (t) => zs.map((z) => onSkin(bodyRing, facet, z, t, { lift: 0.014 }).p);
    const [low, high] = [edge(pane.t[0]), edge(pane.t[1])];
    pipeIn(trim, [...low, ...high.slice().reverse(), low[0]], 0.03, INK.frame, 4);
  }
  pipeIn(trim, [5.48, 6.0, 6.46].map((z) => onSkin(bodyRing, facetOf('roof'), z, 0.5, { lift: 0.02 }).p), 0.045, INK.frame, 6);
}

// The windows in the bay's flanks, on the skin: each porthole's glass in its ring, with its red
// fitting beside it (frame 05); the square window's glass and frame.
function flankWindows(glass, trim) {
  for (const window of FLANK) {
    const y = window.at[1] + DECK;
    const z = window.at[2];
    const x = window.side * halfAt(z, y);
    const turn = [0, window.side * Math.PI / 2, 0];
    if (window.r) {
      put(glass, new THREE.CircleGeometry(window.r, 16), at([x + window.side * 0.006, y, z], turn));
      put(trim, new THREE.TorusGeometry(window.r + 0.025, 0.028, 4, 16), at([x + window.side * 0.008, y, z], turn), INK.frame);
      boxIn(trim, [0.03, 0.17, 0.1], [x + window.side * 0.015, y - 0.02, z - 0.36], [0, 0, 0], INK.red);
      boxIn(trim, [0.03, 0.03, 0.08], [x + window.side * 0.035, y + 0.03, z - 0.36], [0, 0, 0], INK.dark);
    } else {
      put(glass, new THREE.PlaneGeometry(window.w, window.h), at([x + window.side * 0.006, y, z], turn));
      for (const [dy, dz, h, w] of [[window.h / 2, 0, 0.04, window.w + 0.08], [-window.h / 2, 0, 0.04, window.w + 0.08], [0, window.w / 2, window.h, 0.04], [0, -window.w / 2, window.h, 0.04]]) {
        boxIn(trim, [0.03, h, w], [x + window.side * 0.008, y + dy, z + dz], [0, 0, 0], INK.frame);
      }
    }
  }
}

///////////////
// The side doors
///////////////

export const LEAF = { low: 1.27, thick: 0.04, skin: 1.9 };  // the leaves' sill height in the hull, their thickness, the skin's half-width under them

// Each side door outside: a plug door on the flank with its window, its handle, its grab rail and
// its seal; the dark opening behind it, the hazard edging round that, the track over it along the
// way the leaf slides, and a step under it. Each leaf is a group slideDoors() moves out of its
// frame and along the flank. Returns the groups by name.
function sideDoors(g, mats, trim, decals) {
  const doors = {};
  for (const [name, door] of Object.entries(DOORS)) {
    const [z0, z1] = door.z;
    const [y0, y1] = [LEAF.low, DECK + door.high];
    const side = door.side;
    const x = side * LEAF.skin;
    const leaf = new THREE.Group();
    leaf.name = `anvil-door-${name}`;
    g.add(leaf);
    const panel = heap();
    const shut = { trim: heap(), glass: heap() };
    // The leaf: its outer face painted as the skin it covers, and its edges.
    const outer = side * (LEAF.skin + LEAF.thick);
    const corner = (z, y, xx = outer) => [xx, y, z];
    const s = (y) => side * (y + FLANK_S);
    face(panel, [corner(z0, y0), corner(z1, y0), corner(z1, y1), corner(z0, y1)], [side, 0, 0], { uvs: [skinUV(z0, s(y0)), skinUV(z1, s(y0)), skinUV(z1, s(y1)), skinUV(z0, s(y1))] });
    for (const [a, b, facing] of [[[z0, y0], [z1, y0], [0, -1, 0]], [[z1, y0], [z1, y1], [0, 0, 1]], [[z1, y1], [z0, y1], [0, 1, 0]], [[z0, y1], [z0, y0], [0, 0, -1]]]) {
      face(panel, [corner(...a), corner(...b), corner(b[0], b[1], x), corner(a[0], a[1], x)], facing, { uvs: [skinUV(a[0], s(a[1])), skinUV(b[0], s(b[1])), skinUV(b[0], s(b[1])), skinUV(a[0], s(a[1]))] });
    }
    // Its window, framed; its handle, recessed, at the end it is pulled from; a grab rail by that;
    // the seal along its fore and aft edges.
    const [wy, wz] = [door.window.y + DECK, door.window.z];
    put(shut.glass, new THREE.PlaneGeometry(door.window.w, door.window.h), at([outer + side * 0.004, wy, wz], [0, side * Math.PI / 2, 0]));
    for (const [dy, dz, h, w] of [[door.window.h / 2, 0, 0.035, door.window.w + 0.07], [-door.window.h / 2, 0, 0.035, door.window.w + 0.07], [0, door.window.w / 2, door.window.h, 0.035], [0, -door.window.w / 2, door.window.h, 0.035]]) {
      boxIn(shut.trim, [0.02, h, w], [outer + side * 0.008, wy + dy, wz + dz], [0, 0, 0], INK.frame);
    }
    const pull = door.way > 0 ? z0 + 0.14 : z1 - 0.14;
    boxIn(shut.trim, [0.012, 0.08, 0.24], [outer + side * 0.004, DECK + 1.05, pull], [0, 0, 0], INK.black);
    boxIn(shut.trim, [0.03, 0.03, 0.16], [outer + side * 0.02, DECK + 1.05, pull], [0, 0, 0], INK.metal);
    rodIn(shut.trim, [outer + side * 0.035, y0 + 0.35, pull - door.way * 0.06], [outer + side * 0.035, y0 + 0.9, pull - door.way * 0.06], 0.014, INK.metal, 5);
    for (const zz of [z0 + 0.02, z1 - 0.02]) boxIn(shut.trim, [0.01, y1 - y0 - 0.04, 0.012], [outer + side * 0.002, (y0 + y1) / 2, zz], [0, 0, 0], INK.seal);
    made(leaf, panel, mats.hull, `anvil-door-${name}-leaf`);
    made(leaf, shut.glass, mats.window, `anvil-door-${name}-window`);
    made(leaf, shut.trim, mats.trim, `anvil-door-${name}-trim`);
    doors[name] = leaf;

    // The opening behind the leaf, dark, with its seal round it; the track over it on brackets.
    face(trim, [[x + side * 0.004, y0, z0], [x + side * 0.004, y0, z1], [x + side * 0.004, y1, z1], [x + side * 0.004, y1, z0]], [side, 0, 0], { colour: INK.black });
    pipeIn(trim, [[x + side * 0.01, y0, z0], [x + side * 0.01, y0, z1], [x + side * 0.01, y1, z1], [x + side * 0.01, y1, z0], [x + side * 0.01, y0, z0]], 0.018, INK.seal, 4);
    const [t0, t1] = door.way > 0 ? [z0 - 0.06, z1 + 1.12] : [z0 - 1.12, z1 + 0.06];
    const ty = y1 + 0.12;
    boxIn(trim, [0.05, 0.05, t1 - t0], [x + side * 0.05, ty, (t0 + t1) / 2], [0, 0, 0], INK.seal);
    for (let k = 0; k <= 3; k += 1) boxIn(trim, [0.06, 0.04, 0.04], [x + side * 0.025, ty, lerp(t0 + 0.04, t1 - 0.04, k / 3)], [0, 0, 0], INK.dark);
    // The step under the jump door, folded out of the flank; the crew door steps onto the sponson's
    // step fairing, its tread laid there (sponsons).
    if (name === 'jump') {
      const sy = DECK + 0.08;
      const sx = side * halfAt((z0 + z1) / 2, sy);
      boxIn(trim, [0.24, 0.035, 0.5], [sx + side * 0.12, sy, (z0 + z1) / 2], [0, 0, 0], INK.tread);
      for (const dz of [-0.22, 0.22]) rodIn(trim, [sx, sy - 0.2, (z0 + z1) / 2 + dz], [sx + side * 0.22, sy - 0.01, (z0 + z1) / 2 + dz], 0.012, INK.dark, 4);
    }
    // Hazard edging round the opening, on the skin, both sides and over the top.
    const e = { lift: 0.007, gap: 0.035, wide: 0.06 };
    const xs = x + side * e.lift;
    const strip = (points, long) => decal(decals, points, long > 1.3 ? 'hazardLong' : 'hazardShort', [side, 0, 0]);
    strip([[xs, y1 + e.gap, z0 - e.gap - e.wide], [xs, y1 + e.gap, z1 + e.gap + e.wide], [xs, y1 + e.gap + e.wide, z1 + e.gap + e.wide], [xs, y1 + e.gap + e.wide, z0 - e.gap - e.wide]], z1 - z0);
    for (const [za, zb] of [[z0 - e.gap - e.wide, z0 - e.gap], [z1 + e.gap, z1 + e.gap + e.wide]]) strip([[xs, y0, za], [xs, y1 + e.gap, za], [xs, y1 + e.gap, zb], [xs, y0, zb]], y1 - y0);
  }
  return doors;
}

// Each side door `open` 0 to 1 ({ crew, jump }): out of its frame, then along its track.
export function slideDoors(parts, open = {}) {
  for (const [name, leaf] of Object.entries(parts?.doors ?? {})) {
    const { out, along } = slideOf(open[name] ?? 0);
    const door = DOORS[name];
    const rest = leaf.userData.rest;
    if (rest) leaf.position.set(rest.x + door.side * out, rest.y, rest.z + door.way * along);
    else leaf.position.set(door.side * out, 0, door.way * along);
  }
}

///////////////
// The sponsons
///////////////

// A sponson's section on the port side, from where it meets the flank at its top round its bulge to
// under the belly: FULL over the main leg, STEP the low step fairing where a side door slides over
// it. Each station is [z, how far out it stands (0 flat on the body), how far from FULL toward
// STEP]. A side door slides over the step on its own side (DOORS, slideOf), so the full bulge stops
// short of the leaf's travel: starboard it starts aft of the crew door's leaf slid open, port it
// ends forward of the jump door's.
const FULL = [[1.9, 1.85], [2.22, 1.8], [2.4, 1.58], [2.45, 1.25], [2.38, 0.92], [2.15, 0.68], [1.8, 0.62], [1.5, 0.67]];
const STEP = [[1.765, 0.99], [2.02, 0.98], [2.2, 0.94], [2.27, 0.85], [2.24, 0.75], [2.08, 0.66], [1.8, 0.62], [1.5, 0.67]];
const SPONSONS = {
  1: [[1.0, 0, 0], [0.72, 0.55, 0], [0.4, 1, 0], [-1.4, 1, 0], [-2.45, 1, 0], [-2.58, 1, 1], [-3.4, 1, 1], [-3.8, 0, 1]],
  [-1]: [[1.0, 0, 1], [0.75, 0.7, 1], [0.5, 1, 1], [-0.68, 1, 1], [-0.8, 1, 0], [-1.4, 1, 0], [-3.0, 1, 0], [-3.4, 0.6, 0], [-3.8, 0, 0]],
};
const LEG_Z = -1.4;
const bodyAt = (y) => (y >= 1.25 ? 1.9 : y > 0.7 ? 1.6 + (0.3 * (y - 0.7)) / 0.55 : 1.6);
const flat = ([, y]) => [bodyAt(Math.max(y, 0.71)) - 0.012, Math.max(y, 0.71)];

// A sponson's section at a station, as [x, y] on the port side.
const sponsonSection = (k, step) => FULL.map((p, i) => {
  const q = mix(p, STEP[i], step);
  return mix(flat(q), q, k);
});
// The station of a side's sponson at z, as [k, step].
function stationOf(side, z) {
  const list = SPONSONS[side];
  if (z >= list[0][0]) return [0, list[0][2]];
  if (z <= list[list.length - 1][0]) return [0, list[list.length - 1][2]];
  let i = 0;
  while (list[i + 1][0] > z) i += 1;
  const [a, b] = [list[i], list[i + 1]];
  const f = (z - a[0]) / (b[0] - a[0]);
  return [lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
}
// How far a side's sponson stands out from the middle at z and height y (0 where it is not), and
// its top at z: where it meets the flank.
export function sponsonAt(side, z, y) {
  const [k, step] = stationOf(side, z);
  if (k <= 0) return 0;
  const points = sponsonSection(k, step);
  let best = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]];
    if ((y - y0) * (y - y1) <= 0 && y0 !== y1) best = Math.max(best, lerp(x0, x1, (y - y0) / (y1 - y0)));
  }
  return best;
}
export function sponsonTop(side, z) {
  const [k, step] = stationOf(side, z);
  return k <= 0 ? 0 : sponsonSection(k, step)[0][1];
}

function sponsons(into, trim) {
  for (const side of [-1, 1]) {
    const rings = SPONSONS[side].map(([z, k, step]) => sponsonSection(k, step).map(([x, y]) => [side * x, y, z]));
    const arc = (i) => FULL.slice(0, i).reduce((sum, p, j) => sum + Math.hypot(FULL[j + 1][0] - p[0], FULL[j + 1][1] - p[1]), 0);
    loft(into, rings, { closed: false, outward: ([x, y]) => [x - side * 1.75, y - 1.15, 0], uv: (r, i, p) => skinUV(p[2], side * (2.83 - arc(i))) });
    // A tread on the step fairing's top, and a lamp lens set in the sponson's flank aft of the leg
    // (frame 15).
    const [z0, z1] = side < 0 ? [0.55, -0.6] : [-2.62, -3.35];
    face(trim, [[side * 1.8, 0.996, z1], [side * 1.8, 0.996, z0], [side * 2.0, 0.99, z0], [side * 2.0, 0.99, z1]], [0, 1, 0], { colour: INK.tread });
    put(trim, new THREE.CylinderGeometry(0.075, 0.075, 0.024, 14), at([side * 2.415, 1.1, LEG_Z - 0.75], [0, 0, -side * Math.PI / 2]), INK.lamp);
    put(trim, new THREE.TorusGeometry(0.08, 0.012, 3, 14), at([side * 2.425, 1.1, LEG_Z - 0.75], [0, side * Math.PI / 2, 0]), INK.black);
  }
}

///////////////
// The beam, its fairing, the tailplane and the fins
///////////////

const BEAM_T = (BEAM.y[1] - BEAM.y[0]) / (BEAM.z[1] - BEAM.z[0]);
const BEAM_MID = (BEAM.y[0] + BEAM.y[1]) / 2;
const CHORD = BEAM.z[1] - BEAM.z[0];
export const FLAP = { x: [2.4, 7.6], hinge: 0.76, from: 0.78, droop: -0.1 };  // the flaperons along the trailing edge, drooped a little on the berth

// The beam: an aerofoil along its span, round at its leading edge and thin at its trailing, full
// chord at the root and the tips, cut to its spar ahead of the flaperons; the flaperons themselves,
// hinged under the spar.
function beam(into, flaps) {
  const point = (x, [f, up]) => [x, BEAM_MID + up * thick(f, BEAM_T) * CHORD, BEAM.z[1] - f * CHORD];
  const outward = (p) => [0, (p[1] - BEAM_MID) * 4, p[2] - (BEAM.z[0] + BEAM.z[1]) / 2];
  const span = (xs, sec) => loft(into, xs.map((x) => sec.map((q) => point(x, q))), { outward, uv: (r, i) => beamUV(xs[r], roundOf(sec[i])) });
  const full = section();
  const cut = section(0, FLAP.hinge);
  const end = (x, facing) => lid(into, full.map((q) => point(x, q)), facing, (p) => beamUV(x, 0.5 + (p[1] - BEAM_MID)));
  const [a, b] = FLAP.x;
  const t = BEAM.tip;
  span([-a, -1.2, 0, 1.2, a], full);
  for (const side of [-1, 1]) {
    span(side > 0 ? [a, b] : [-b, -a], cut);
    span(side > 0 ? [b, t] : [-t, -b], full);
    end(side * a, [side, 0, 0]);
    end(side * b, [-side, 0, 0]);
    end(side * t, [side, 0, 0]);
    const sec = section(FLAP.from, 1);
    const hinge = [0, BEAM_MID - 0.02, BEAM.z[1] - FLAP.hinge * CHORD];
    const turn = (p) => {
      const [dy, dz] = [p[1] - hinge[1], p[2] - hinge[2]];
      const [c, s] = [Math.cos(FLAP.droop), Math.sin(FLAP.droop)];
      return [p[0], hinge[1] + dy * c - dz * s, hinge[2] + dy * s + dz * c];
    };
    const xs = side > 0 ? [a + 0.04, b - 0.04] : [-b + 0.04, -a - 0.04];
    loft(flaps, xs.map((x) => sec.map((q) => turn(point(x, q)))), { outward: (p) => [0, (p[1] - BEAM_MID) * 4, p[2] - hinge[2] + 0.4], uv: (r, i) => beamUV(xs[r], roundOf(sec[i])) });
    for (const x of xs) lid(flaps, sec.map((q) => turn(point(x, q))), [Math.sign(x - (xs[0] + xs[1]) / 2), 0, 0], () => beamUV(x, 0.95));
  }
}

// The root fairing: a long low hump on the roof under the beam, from aft of the beam forward onto
// the raised roof over the flight deck, so the beam rises out of the body and the roof runs on into
// the hump in one line.
function fairing(into) {
  const surface = (z, x) => {
    const ring = bodyRing(z);
    const [[sx, sy], [rx, ry]] = [ring[2], ring[3]];
    return x <= rx ? ry : lerp(sy, ry, (sx - x) / (sx - rx));
  };
  const top = [[1.5, null], [1.38, 4.12], [1.16, 4.4], [0.72, 4.53], [0, 4.56]];
  const stations = [[BEAM.root[0], 0], [-1.95, 0.75], [-1.6, 1], [0.5, 1], [1.15, 0.8], [1.85, 0]];
  const rings = stations.map(([z, k]) => {
    const port = top.map(([x, crest]) => {
      const base = surface(z, x);
      return [x, (crest === null ? base : Math.max(base, lerp(base, crest, k))) + 0.004, z];
    });
    return [...port, ...port.slice(0, -1).reverse().map(([x, y, zz]) => [-x, y, zz])];
  });
  loft(into, rings, { closed: false, outward: (p) => [p[0], p[1] - 3.6, 0], uv: (r, i, p) => skinUV(p[2], (p[0] >= 0 ? 1 : -1) * (6.2 - Math.abs(p[0]) * 0.5)) });
}

// The tailplane across the tail's end, an aerofoil, its elevator along its trailing edge; a fin at
// each tip, taller above it than below, its rudder behind it.
export const STAB = { z: [-10.4, -12.0], y: 4.43, half: 3.0, t: 0.1 };
export const FIN = { low: 3.25, high: 6.3, root: [-10.35, -12.38], top: [-11.2, -12.3], t: [0.08, 0.1], hinge: 0.78 };
function tail(into, moving) {
  const chord = STAB.z[0] - STAB.z[1];
  const sp = (x, [f, up]) => [x, STAB.y + up * thick(f, STAB.t) * chord, STAB.z[0] - f * chord];
  const uvOf = (p) => skinUV(p[2], 6.6 - p[0] * 0.08);
  const main = section(0, 0.74);
  loft(into, [-STAB.half, STAB.half].map((x) => main.map((q) => sp(x, q))), { outward: (p) => [0, (p[1] - STAB.y) * 4, p[2] + 11.2], uv: (r, i, p) => uvOf(p) });
  const elevator = section(0.77, 1);
  const ex = [-STAB.half + 0.12, STAB.half - 0.12];
  loft(moving, ex.map((x) => elevator.map((q) => sp(x, q))), { outward: (p) => [0, (p[1] - STAB.y) * 4, p[2] + 11.6], uv: (r, i, p) => uvOf(p) });
  for (const x of ex) lid(moving, elevator.map((q) => sp(x, q)), [Math.sign(x), 0, 0], uvOf);
  for (const side of [-1, 1]) {
    const x0 = side * STAB.half;
    const fp = (y, [f, up]) => {
      const k = (y - FIN.low) / (FIN.high - FIN.low);
      const [le, te] = [lerp(FIN.root[0], FIN.top[0], k), lerp(FIN.root[1], FIN.top[1], k)];
      const c = le - te;
      return [x0 + up * thick(f, lerp(FIN.t[0], FIN.t[1], k)) * c, y, le - f * c];
    };
    const finOut = (p) => [(p[0] - x0) * 4, 0, p[2] + 11.4];
    const finUV = (p) => skinUV(p[2], side * (5.4 + (p[1] - FIN.low) * 0.4));
    const body = section(0, FIN.hinge);
    const ys = [FIN.low, STAB.y, FIN.high];
    loft(into, ys.map((y) => body.map((q) => fp(y, q))), { outward: finOut, uv: (r, i, p) => finUV(p) });
    lid(into, body.map((q) => fp(FIN.high, q)), [0, 1, 0], finUV);
    lid(into, body.map((q) => fp(FIN.low, q)), [0, -1, 0], finUV);
    const rudder = section(FIN.hinge + 0.02, 1);
    const ry = [FIN.low + 0.06, FIN.high - 0.08];
    loft(moving, ry.map((y) => rudder.map((q) => fp(y, q))), { outward: finOut, uv: (r, i, p) => finUV(p) });
    lid(moving, rudder.map((q) => fp(ry[1], q)), [0, 1, 0], finUV);
    lid(moving, rudder.map((q) => fp(ry[0], q)), [0, -1, 0], finUV);
  }
}

// How far a fin's face stands out of its middle at its thickest, at height y: where its markings go.
function finFace(y) {
  const k = (y - FIN.low) / (FIN.high - FIN.low);
  const c = lerp(FIN.root[0], FIN.top[0], k) - lerp(FIN.root[1], FIN.top[1], k);
  return thick(0.3, lerp(FIN.t[0], FIN.t[1], k)) * c;
}

///////////////
// The markings
///////////////

// A marking laid on four corners (the picture's lower left, lower right, upper right, upper left),
// from a region of the livery, facing `facing`; `from` and `to` take a share of the region.
function decal(into, points, region, facing, from = 0, to = 1) {
  sheet(into, points, regionUV(region, from, to), facing);
}

// Four corners and their uv cut into cells about `cell` metres on a side, so the marking can be
// draped over the model's curved skin (drape()) without cutting through it.
function sheet(into, points, uvs, facing, cell = 0.3) {
  const [a, b] = [Math.max(1, Math.ceil(Math.hypot(...sub(points[1], points[0])) / cell)), Math.max(1, Math.ceil(Math.hypot(...sub(points[3], points[0])) / cell))];
  const at2 = (list, i, j) => mix(mix(list[0], list[1], i / a), mix(list[3], list[2], i / a), j / b);
  for (let i = 0; i < a; i += 1) {
    for (let j = 0; j < b; j += 1) {
      const corners4 = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      face(into, corners4.map(([p, q]) => at2(points, p, q)), facing, { uvs: corners4.map(([p, q]) => at2(uvs, p, q)) });
    }
  }
}

// A marking on a facet of the body between z `fore` and `aft` and `t0` to `t1` across it, reading
// from the nose aft on the port flank and from the tail forward on the starboard, as a word reads
// on either side of a hull seen from beside it.
function decalOnSkin(into, facet, [fore, aft], [t0, t1], region) {
  const p = (z, t) => onSkin(bodyRing, facet, z, t, { lift: 0.008 }).p;
  const [left, right] = facet.side < 0 ? [aft, fore] : [fore, aft];
  const facing = onSkin(bodyRing, facet, (fore + aft) / 2, (t0 + t1) / 2).normal;
  decal(into, [p(left, t0), p(right, t0), p(right, t1), p(left, t1)], region, facing);
}

// A ribbon of marking between two runs of points (its lower and upper edges), its region stretched
// along it.
function ribbon(into, lower, upper, region, facing) {
  const lengths = [0];
  for (let i = 1; i < lower.length; i += 1) lengths.push(lengths[i - 1] + Math.hypot(...sub(lower[i], lower[i - 1])));
  const total = lengths[lengths.length - 1];
  for (let i = 0; i < lower.length - 1; i += 1) decal(into, [lower[i], lower[i + 1], upper[i + 1], upper[i]], region, facing, lengths[i] / total, lengths[i + 1] / total);
}

// x of the skin at height y and z on side `side`, out from it by `lift`.
function skinX(z, y, side, lift = 0) {
  const port = ringOfZ(z).slice(0, 4);
  for (let i = 0; i < 3; i += 1) {
    const [[x0, y0], [x1, y1]] = [port[i], port[i + 1]];
    if (y >= y0 - 1e-6 && y <= y1 + 1e-6) return side * (lerp(x0, x1, y1 === y0 ? 0 : (y - y0) / (y1 - y0)) + lift);
  }
  return side * (port[1][0] + lift);
}

// The olive stripe's lower edge at z: level along the body, sweeping up the tail over the chine.
function stripeY(z) {
  if (z >= SILL_Z) return 3.0;
  if (z >= STERN.end) return lerp(3.0, 3.64, (SILL_Z - z) / (SILL_Z - STERN.end));
  return Math.max(lerp(3.64, 3.76, (STERN.end - z) / 1.4), sectionAt(z).chine[0] + 0.03);
}

function livery(into) {
  for (const side of [-1, 1]) {
    const flank = facetOf('side', side);
    // ANVIL on the flank of the hump, under the stripe, aft of the side windows.
    const ring = bodyRing(3.0);
    const tOf = (y) => (y - ring[1][1]) / (ring[2][1] - ring[1][1]);
    decalOnSkin(into, flank, [3.82, 2.1], [tOf(2.22), tOf(2.8)], 'name');
    // AV-04 large on the sponson's flank, over the main leg, laid on its curve.
    const mid = side > 0 ? -1.0 : -1.9;
    const [fore, aft] = [mid + 0.86, mid - 0.86];
    const [left, right] = side < 0 ? [aft, fore] : [fore, aft];
    const ys = [1.02, 1.25, 1.56];
    const row = (z, y) => [side * (sponsonAt(side, z, y) + 0.008), y, z];
    const uv = regionUV('code');
    const v = (y) => lerp(uv[0][1], uv[2][1], (y - ys[0]) / (ys[2] - ys[0]));
    for (let k = 0; k < 2; k += 1) {
      const [ya, yb] = [ys[k], ys[k + 1]];
      sheet(into, [row(left, ya), row(right, ya), row(right, yb), row(left, yb)], [[uv[0][0], v(ya)], [uv[1][0], v(ya)], [uv[1][0], v(yb)], [uv[0][0], v(yb)]], [side, 0, 0]);
    }
    // The olive stripe down the flank, sweeping up the tail.
    const lower = [];
    const upper = [];
    for (let z = 3.85; z >= -9.6; z -= 0.35) {
      const y = stripeY(z);
      lower.push([skinX(z, y, side, 0.008), y, z]);
      upper.push([skinX(z, y + 0.15, side, 0.008), y + 0.15, z]);
    }
    if (side < 0) {
      lower.reverse();
      upper.reverse();
    }
    ribbon(into, lower, upper, 'stripe', [side, 0, 0]);
    // Hazard edging along the ramp's frame: the stern's flanks just over the shut ramp, and down the
    // aft edge of each flank.
    const edgeLow = [];
    const edgeHigh = [];
    for (let i = 0; i <= 6; i += 1) {
      const z = lerp(SILL_Z - 0.05, STERN.end + 0.04, i / 6);
      const y = rampLine(z) + 0.04;
      edgeLow.push([side * (RAMP.wide / 2 + 0.008), y, z]);
      edgeHigh.push([side * (RAMP.wide / 2 + 0.008), y + 0.08, z]);
    }
    if (side < 0) {
      edgeLow.reverse();
      edgeHigh.reverse();
    }
    ribbon(into, edgeLow, edgeHigh, 'hazardLong', [side, 0, 0]);
    const xa = side * (RAMP.wide / 2 + 0.008);
    const [ya, yb] = [rampLine(STERN.end) + 0.12, STERN.top + 0.02];
    const [za, zb] = side > 0 ? [STERN.end + 0.12, STERN.end + 0.04] : [STERN.end + 0.04, STERN.end + 0.12];
    decal(into, [[xa, ya, za], [xa, ya, zb], [xa, yb, zb], [xa, yb, za]], 'hazardShort', [side, 0, 0]);
  }
  // RESCUE forward of the crew door, its arrow pointing aft to it.
  const crew = DOORS.crew;
  const [ra, rb] = [1.7, 1.86];
  const [rf, rr] = [crew.z[1] + 0.86, crew.z[1] + 0.14];
  const rx = (y) => skinX(1.6, y, crew.side, 0.008);
  decal(into, [[rx(ra), ra, rr], [rx(ra), ra, rf], [rx(rb), rb, rf], [rx(rb), rb, rr]], 'rescue', [crew.side, 0, 0]);
  // The anti-glare panel ahead of the windscreen, over the nose's top.
  for (const facet of FACETS.filter((f) => f.name === 'roof' || f.name === 'upper')) {
    const [t0, t1] = facet.name === 'roof' ? [0.02, 0.98] : [0.45, 1];
    for (const [za, zb] of [[6.5, 7.05], [7.05, 7.5]]) {
      const cell = [[za, t0], [zb, t0], [zb, t1], [za, t1]].map(([z, t]) => onSkin(bodyRing, facet, z, t, { lift: 0.006 }));
      sheet(into, cell.map((c) => c.p), regionUV('glare'), cell[0].normal);
    }
  }
  for (const side of [-1, 1]) {
    // The fins: the flash, the code and the name on both faces of each.
    for (const facing of [side, -side]) {
      const [y0, y1] = [4.62, 6.08];
      const x = side * STAB.half + facing * (finFace(4.62) + 0.012);
      const [left, right] = facing > 0 ? [-11.2, -11.84] : [-11.84, -11.2];
      decal(into, [[x, y0, left], [x, y0, right], [x, y1, right], [x, y1, left]], 'fin', [facing, 0, 0]);
    }
    // NO STEP on the beam's top over the flaperons and by the root, and on the tailplane, reading
    // across the span from above with the nose ahead.
    const y = (f) => BEAM_MID + thick(f, BEAM_T) * CHORD + 0.012;
    const z = (f) => BEAM.z[1] - f * CHORD;
    for (const sx of [1.7, 4.3, 6.6]) {
      const x = side * sx;
      decal(into, [[x + 0.36, y(0.66), z(0.66)], [x - 0.36, y(0.66), z(0.66)], [x - 0.36, y(0.48), z(0.48)], [x + 0.36, y(0.48), z(0.48)]], 'noStep', [0, 1, 0]);
    }
    const sc = STAB.z[0] - STAB.z[1];
    const ty = (f) => STAB.y + thick(f, STAB.t) * sc + 0.01;
    const tz = (f) => STAB.z[0] - f * sc;
    const tx = side * 1.6;
    decal(into, [[tx + 0.3, ty(0.6), tz(0.6)], [tx - 0.3, ty(0.6), tz(0.6)], [tx - 0.3, ty(0.3), tz(0.3)], [tx + 0.3, ty(0.3), tz(0.3)]], 'noStep', [0, 1, 0]);
  }
}

///////////////
// Small parts
///////////////

// The chin ball under the nose (frames 13, 14, 16): a louvred collar out of the belly, the ball
// under it, its lens looking forward and down.
function chin(trim, round) {
  const [cx, cz] = [0, 6.6];
  const r = 0.3;
  const cy = 0.62;
  const belly = sectionAt(cz).keel[0] + 0.06;
  put(round, new THREE.CylinderGeometry(r + 0.01, r + 0.01, belly - cy, 18, 1, true), at([cx, (belly + cy) / 2, cz]), INK.black);
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * TAU;
    boxIn(trim, [0.06, (belly - cy) * 0.62, 0.012], [cx + Math.sin(a) * (r + 0.018), cy + (belly - cy) * 0.52, cz + Math.cos(a) * (r + 0.018)], [0, a, 0], INK.dark);
  }
  put(round, new THREE.TorusGeometry(r + 0.012, 0.016, 4, 18), at([cx, cy + 0.02, cz], [Math.PI / 2, 0, 0]), INK.dark);
  put(round, new THREE.SphereGeometry(r, 18, 6, 0, TAU, Math.PI / 2, Math.PI / 2), at([cx, cy, cz]), INK.grey);
  const look = unit([0, -0.45, 1]);
  const lens = add([cx, cy, cz], look, r - 0.004);
  const turn = [Math.atan2(-look[1], look[2]), 0, 0];
  put(round, new THREE.CircleGeometry(0.11, 14), at(add(lens, look, 0.003), turn), INK.lens);
  put(round, new THREE.TorusGeometry(0.115, 0.014, 4, 14), at(lens, turn), INK.black);
}

// The probe off the starboard cheek (frames 05, 06, 13, 42): a black fairing out of the cheek, the
// tube under its cover banded red and white, the nozzle.
const PROBE = { x: -0.62, y: 2.45, z: [7.0, 10.2] };
function probe(round) {
  const along = (r0, r1, z0, z1, colour, sides = 10) => put(round, new THREE.CylinderGeometry(r1, r0, z1 - z0, sides, 1, true), at([PROBE.x, PROBE.y, (z0 + z1) / 2], [Math.PI / 2, 0, 0]), colour);
  along(0.15, 0.075, 6.85, 7.75, INK.black, 12);
  along(0.062, 0.058, 7.75, 9.86, INK.white);
  for (let i = 0; i < 8; i += 1) along(0.068, 0.066, 8.0 + i * 0.22, 8.11 + i * 0.22, INK.red);
  along(0.058, 0.045, 9.86, 10.02, INK.metal);
  along(0.045, 0.03, 10.02, 10.12, INK.metal);
  put(round, new THREE.SphereGeometry(0.035, 8, 4), at([PROBE.x, PROBE.y, 10.14]), INK.metal);
}

// On top: the old roof vent over the bay, the vent row on the raised roof ahead of the fairing,
// blade antennas on the spine, the dish fairing aft of the beam, the whip on the tail cone. Under
// the belly: the lamps by the nose leg and aft (frame 14), the blade antennas, the drain masts.
function topAndBelly(trim, round) {
  const roofAt = (z) => sectionAt(z).roof[0];
  const vent = (z0, z1, half, count) => {
    const y = Math.max(roofAt(z0), roofAt(z1));
    boxIn(trim, [half * 2 + 0.08, 0.06, z1 - z0 + 0.08], [0, y + 0.03, (z0 + z1) / 2], [0, 0, 0], INK.seal);
    for (let i = 0; i < count; i += 1) boxIn(trim, [half * 2, 0.05, (z1 - z0) / (count * 2)], [0, y + 0.075, z0 + ((i + 0.5) * (z1 - z0)) / count], [-0.5, 0, 0], INK.dark);
  };
  vent(-4.75, -4.05, 0.42, 6);
  vent(1.95, 2.55, 0.55, 6);
  const blade = (x, y, z, high, long, down = false) => {
    const s = down ? -1 : 1;
    const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(long, 0), new THREE.Vector2(long * 0.35, s * high), new THREE.Vector2(long * 0.15, s * high)]);
    put(trim, new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: false }), at([x + 0.009, y, z], [0, -Math.PI / 2, 0]), INK.dark);
  };
  blade(0, roofAt(-4.0), -3.85, 0.32, 0.42);
  blade(0, roofAt(-6.5), -6.35, 0.26, 0.36);
  blade(0, roofAt(3.3), 3.45, 0.2, 0.32);
  blade(0, 0.7, -2.6, 0.22, 0.34, true);
  blade(0.4, 0.7, 3.6, 0.18, 0.3, true);
  put(round, new THREE.SphereGeometry(1, 14, 4, 0, TAU, 0, Math.PI / 2), at([0, roofAt(-3.3) - 0.01, -3.3], [0, 0, 0], [0.62, 0.2, 0.95]), INK.grey);
  put(round, new THREE.CylinderGeometry(0.63, 0.63, 0.04, 14, 1, true), at([0, roofAt(-3.3) + 0.01, -3.3], [0, 0, 0], [1, 1, 1.5]), INK.dark);
  rodIn(round, [0, roofAt(-9.4), -9.4], [0, roofAt(-9.4) + 0.75, -9.9], 0.012, INK.dark, 4);
  for (const [x, z] of [[0.55, 4.6], [-0.55, 4.6], [0, -3.4]]) put(round, new THREE.SphereGeometry(0.08, 10, 3, 0, TAU, 0, Math.PI / 2), at([x, 0.705, z], [Math.PI, 0, 0], [1, 0.45, 1]), INK.lamp);
  for (const [x, z] of [[0.8, -0.2], [-0.8, 2.8], [0.9, -4.5]]) rodIn(round, [x, 0.71, z + 0.1], [x, 0.58, z - 0.05], 0.014, INK.dark, 5, 0.008);
}

///////////////
// Through the glass
///////////////

// What is seen of the flight deck through the glass from outside, low-poly: the nose's lining, the
// floor and the bulkhead with its hatch, the panel under its glare shield with its displays lit,
// the pedestal, the overhead, both seats and the sticks. Hidden while the owner is aboard.
function through(g) {
  const group = new THREE.Group();
  group.name = 'anvil-through';
  g.add(group);
  const into = heap();
  const floor = DECK + UP;
  const front = OUTER[OUTER.length - 1][0];
  const nose = (z) => corners(sectionAt(Math.max(z, BULKHEAD)));
  skin(null, nose, uniq([BULKHEAD, ...OUTER.map(([z]) => z).filter((z) => z > BULKHEAD)]), { cut: true, lining: into, inset: 0.05, only: (f) => f.name !== 'belly' && f.name !== 'lower' });
  // The floor at the flight deck's height, inside the nose's skin.
  const edge = [];
  for (let z = BULKHEAD; z <= front + 1e-6; z += 0.25) {
    const half = halfAt(z, floor + 0.01, 0.05);
    if (half > 0.02) edge.push([half, z]);
  }
  const outline = [...edge, ...edge.slice().reverse().map(([x, z]) => [-x, z])];
  put(into, new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)))), at([0, floor, 0], [-Math.PI / 2, 0, 0]), INK.wall);
  // The aft bulkhead, its hatch dark.
  const ring = corners(sectionAt(BULKHEAD), 0.05).filter(([, y]) => y > floor);
  const fh = halfAt(BULKHEAD, floor + 0.01, 0.05);
  lid(into, [[fh, floor, BULKHEAD], ...ring.map(([x, y]) => [x, y, BULKHEAD]), [-fh, floor, BULKHEAD]], [0, 0, 1], () => [0.5, 0.5], INK.wall);
  face(into, [[0.45, floor, BULKHEAD + 0.01], [-0.45, floor, BULKHEAD + 0.01], [-0.45, floor + 1.9, BULKHEAD + 0.01], [0.45, floor + 1.9, BULKHEAD + 0.01]], [0, 0, 1], { colour: INK.shield });
  // The panel, its glare shield, the pedestal, the overhead.
  const P = LAYOUT.panel;
  const [pb, pt] = [P.bottom + DECK, P.top + DECK];
  boxIn(into, [P.half * 2, pt - pb, P.z[1] - P.z[0]], [0, (pb + pt) / 2, (P.z[0] + P.z[1]) / 2], [0, 0, 0], INK.panel);
  boxIn(into, [P.half * 2 + 0.08, 0.07, P.z[1] - P.z[0] + 0.12], [0, pt + 0.035, (P.z[0] + P.z[1]) / 2 - 0.06], [0, 0, 0], INK.shield);
  boxIn(into, [0.36, LAYOUT.pedestal.top + DECK - floor, LAYOUT.pedestal.half[1] * 2], [0, (LAYOUT.pedestal.top + DECK + floor) / 2, LAYOUT.pedestal.at[1]], [0, 0, 0], INK.panel);
  boxIn(into, [0.6, 0.08, 1.1], [0, LAYOUT.overhead.low + DECK + 0.04, 4.45], [0, 0, 0], INK.panel);
  // Both seats: the pan, the back raked, the headrest; the stick before each.
  for (const [x, z] of [LAYOUT.pilot, LAYOUT.copilot]) {
    boxIn(into, [0.5, 0.1, 0.5], [x, floor + 0.45, z + 0.05], [0, 0, 0], INK.seat);
    boxIn(into, [0.12, 0.45, 0.4], [x, floor + 0.22, z + 0.05], [0, 0, 0], INK.dark);
    boxIn(into, [0.52, 0.78, 0.12], [x, floor + 0.88, z - 0.26], [-0.18, 0, 0], INK.seat);
    boxIn(into, [0.3, 0.2, 0.1], [x, floor + 1.36, z - 0.33], [-0.18, 0, 0], INK.seat);
    rodIn(into, [x, floor + 0.1, z + 0.45], [x, floor + 0.62, z + 0.4], 0.02, INK.black, 5);
  }
  made(group, into, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.1, flatShading: true }), 'anvil-through-deck', false);
  // The panel's displays and keypads, lit.
  const lit = heap();
  const z = P.z[0] - 0.005;
  face(lit, [[P.half - 0.04, pb + 0.08, z], [-P.half + 0.04, pb + 0.08, z], [-P.half + 0.04, pt - 0.06, z], [P.half - 0.04, pt - 0.06, z]], [0, 0, -1], { uvs: [[0, 0], [1, 0], [1, 1], [0, 1]] });
  made(group, lit, new THREE.MeshBasicMaterial({ map: texture('screens', 512, 96, paintScreens), toneMapped: false }), 'anvil-through-screens', false);
  return group;
}

// The flight deck's panel as seen from outside: five displays in a row, the keypads under the
// middle one, the standby gauges.
function paintScreens(pen, w, h) {
  pen.fillStyle = '#1A1D1D';
  pen.fillRect(0, 0, w, h);
  const wide = w / 5.6;
  for (let i = 0; i < 5; i += 1) {
    const x = w * 0.06 + i * wide * 1.06;
    pen.fillStyle = '#0B1410';
    pen.fillRect(x, h * 0.12, wide * 0.92, h * 0.6);
    pen.fillStyle = i === 2 ? '#3FAF6A' : '#2E8C58';
    pen.fillRect(x + 4, h * 0.16, wide * 0.92 - 8, h * 0.08);
    for (let k = 0; k < 4; k += 1) pen.fillRect(x + 6, h * (0.3 + k * 0.1), (wide * 0.92 - 12) * (0.4 + 0.5 * hash(i * 7 + k)), 3);
    pen.strokeStyle = '#7FD8A0';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.arc(x + wide * 0.46, h * 0.45, h * 0.15, 0, TAU * 0.7);
    pen.stroke();
  }
  pen.fillStyle = '#A8E0B8';
  for (let k = 0; k < 12; k += 1) pen.fillRect(w * 0.42 + (k % 6) * 13, h * 0.78 + Math.floor(k / 6) * 9, 9, 6);
  pen.fillStyle = '#E8C070';
  for (const x of [0.2, 0.3, 0.7]) {
    pen.beginPath();
    pen.arc(w * x, h * 0.84, 6, 0, TAU);
    pen.fill();
  }
}

///////////////
// Lamps
///////////////

// The tail lamp, white, and the red beacon on the port fin's tip, which flashes while the drive is
// running. Nav lamps are on the pods (drive.js).
export function lamps(parts, t, state = {}) {
  const beacon = parts?.beacon;
  if (!beacon) return;
  const running = (state.phase ?? 'docked') !== 'docked';
  const on = running && (t * 1.2) % 1 < 0.14;
  beacon.lens.material.color.set(on ? RED : '#4A1410');
  beacon.halo.visible = on;
}

///////////////
// Build
///////////////

// The model: hull.glb, written by the Blender scripts in ./blender (measures.py names its nodes and
// paints). Read once as the module loads.
const BYTES = await read(new URL('./hull.glb', import.meta.url));

// The hazard edging round each side door's opening, laid on the skin.
function doorEdging(decals) {
  for (const door of Object.values(DOORS)) {
    const [z0, z1] = door.z;
    const [y0, y1] = [LEAF.low, DECK + door.high];
    const side = door.side;
    const e = { lift: 0.008, gap: 0.035, wide: 0.06 };
    const xs = side * (halfAt((z0 + z1) / 2, (y0 + y1) / 2) + e.lift);
    const strip = (points, long) => decal(decals, points, long > 1.3 ? 'hazardLong' : 'hazardShort', [side, 0, 0]);
    strip([[xs, y1 + e.gap, z0 - e.gap - e.wide], [xs, y1 + e.gap, z1 + e.gap + e.wide], [xs, y1 + e.gap + e.wide, z1 + e.gap + e.wide], [xs, y1 + e.gap + e.wide, z0 - e.gap - e.wide]], z1 - z0);
    for (const [za, zb] of [[z0 - e.gap - e.wide, z0 - e.gap], [z1 + e.gap, z1 + e.gap + e.wide]]) strip([[xs, y0, za], [xs, y1 + e.gap, za], [xs, y1 + e.gap, zb], [xs, y0, zb]], y1 - y0);
  }
}


// The worked skin's uv, from where each point of the model is: the canvas is laid out by z and the
// distance round today's section (the body, its sponsons and the root fairing), by span and the
// way round the aerofoil (the beam), and as the fins and the tailplane always took it. A triangle
// across the roof's middle takes the side of its middle, so no triangle spans the whole canvas.
const MOVING = /^(door_|ramp|upper_door|pod_|gear_|bay_|through)/;
function arcOf(x, y, z) {
  const ring = ringOfZ(z).slice(0, 4);
  const path = [[0, ring[0][1]], ...ring, [0, ring[3][1]]];
  const ax = Math.abs(x);
  let [best, s, run] = [Infinity, 0, 0];
  for (let i = 0; i < path.length - 1; i += 1) {
    const [[x0, y0], [x1, y1]] = [path[i], path[i + 1]];
    const long = Math.hypot(x1 - x0, y1 - y0);
    const k = long ? Math.min(1, Math.max(0, ((ax - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / (long * long))) : 0;
    const d = Math.hypot(ax - lerp(x0, x1, k), y - lerp(y0, y1, k));
    if (d < best) [best, s] = [d, run + k * long];
    run += long;
  }
  return s;
}
function uvAt([x, y, z]) {
  const side = x >= 0 ? 1 : -1;
  if (Math.abs(Math.abs(x) - STAB.half) < 0.35 && y > FIN.low - 0.05 && z < FIN.root[0] + 0.1 && (y > STAB.y + 0.2 || y < STAB.y - 0.2)) return skinUV(z, side * (5.4 + (y - FIN.low) * 0.4));
  if (z <= STAB.z[0] + 0.05 && z >= STAB.z[1] - 0.25 && Math.abs(y - STAB.y) <= 0.2 && Math.abs(x) <= STAB.half + 0.4) return skinUV(z, 6.6 - x * 0.08);
  if (Math.abs(x) > 1.5 && z >= BEAM.z[0] - 0.1 && z <= BEAM.z[1] + 0.1 && y >= BEAM.y[0] - 0.15 && y <= BEAM.y[1] + 0.2) {
    const f = Math.min(1, Math.max(0, (BEAM.z[1] - z) / CHORD));
    return beamUV(x, roundOf([f, y >= BEAM_MID ? 1 : -1]));
  }
  return skinUV(z, side * arcOf(x, y, z));
}
const SKINNED = new WeakMap();
function skinned(g, model, materials) {
  g.updateMatrixWorld(true);
  const toShip = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const p = new THREE.Vector3();
  model.root.traverse((child) => {
    if (!child.isMesh || !materials.includes(child.material)) return;
    if (SKINNED.has(child.geometry)) {
      child.geometry = SKINNED.get(child.geometry);
      return;
    }
    const before = child.geometry;
    const geometry = before.index ? before.toNonIndexed() : before.clone();
    const m = new THREE.Matrix4().multiplyMatrices(toShip, child.matrixWorld);
    const pos = geometry.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i += 3) {
      const corners3 = [0, 1, 2].map((k) => p.fromBufferAttribute(pos, i + k).applyMatrix4(m).toArray());
      const mid = corners3.reduce((sum, c) => add(sum, c, 1 / 3), [0, 0, 0]);
      corners3.forEach((c, k) => {
        const [u, v] = uvAt(Math.abs(c[0]) < 0.6 && Math.sign(c[0]) !== Math.sign(mid[0]) ? [Math.sign(mid[0]) * 1e-4, c[1], c[2]] : c);
        uv[(i + k) * 2] = u;
        uv[(i + k) * 2 + 1] = v;
      });
    }
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    SKINNED.set(before, geometry);
    child.geometry = geometry;
  });
}

// The markings laid on the model's skin: every corner of every marking moved to the nearest point
// of the skin that does not move, `lift` metres out along that face, its normal the face's. The
// markings were placed on today's faceted section; the model's rounder skin stands out of it.
function drape(g, model, decals, materials, lift = 0.01) {
  g.updateMatrixWorld(true);
  const toShip = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const CELL = 0.5;
  const key = (x, y, z) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`;
  const grid = new Map();
  const v = new THREE.Vector3();
  model.root.traverse((child) => {
    if (!child.isMesh || !materials.includes(child.material)) return;
    for (let o = child; o && o !== model.root; o = o.parent) if (MOVING.test(o.name)) return;
    const m = new THREE.Matrix4().multiplyMatrices(toShip, child.matrixWorld);
    const geometry = child.geometry;
    const pos = geometry.attributes.position;
    const index = geometry.index;
    const count = index ? index.count : pos.count;
    for (let i = 0; i < count; i += 3) {
      const tri = new THREE.Triangle(...[0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, index ? index.getX(i + k) : i + k).applyMatrix4(m)));
      const box = new THREE.Box3().setFromPoints([tri.a, tri.b, tri.c]);
      for (let x = Math.floor(box.min.x / CELL); x <= Math.floor(box.max.x / CELL); x += 1) {
        for (let y = Math.floor(box.min.y / CELL); y <= Math.floor(box.max.y / CELL); y += 1) {
          for (let z = Math.floor(box.min.z / CELL); z <= Math.floor(box.max.z / CELL); z += 1) {
            const k = `${x},${y},${z}`;
            if (!grid.has(k)) grid.set(k, []);
            grid.get(k).push(tri);
          }
        }
      }
    }
  });
  const near = new THREE.Vector3();
  const normal = new THREE.Vector3();
  for (let i = 0; i < decals.position.length; i += 3) {
    const at3 = v.fromArray(decals.position, i);
    let [best, hit, n] = [0.45, null, null];
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          for (const tri of grid.get(key(at3.x + dx * CELL, at3.y + dy * CELL, at3.z + dz * CELL)) ?? []) {
            tri.closestPointToPoint(at3, near);
            const d = near.distanceTo(at3);
            if (d < best) {
              tri.getNormal(normal);
              const was = new THREE.Vector3().fromArray(decals.normal, i);
              if (normal.dot(was) < 0.2) continue;                // a face turned away: the far side of a fin, a jamb
              [best, hit, n] = [d, near.clone(), normal.clone()];
            }
          }
        }
      }
    }
    if (!hit) continue;
    hit.addScaledVector(n, lift);
    [decals.position[i], decals.position[i + 1], decals.position[i + 2]] = [hit.x, hit.y, hit.z];
    [decals.normal[i], decals.normal[i + 1], decals.normal[i + 2]] = [n.x, n.y, n.z];
  }
}

export function build(g, m) {
  const map = texture('skin', SKIN.w, SKIN.h, paintSkin);
  const painted = (base) => {
    const material = base.clone();
    material.map = map.clone();
    material.map.wrapS = THREE.RepeatWrapping;
    material.map.wrapT = THREE.RepeatWrapping;
    material.map.repeat.set(1, 1);                   // the uv is the canvas's own: skinned() lays it from position
    material.map.needsUpdate = true;
    material.flatShading = false;
    // A little light of its own, through the skin's own lines, so the faces turned from the hangar's
    // lamps (the starboard flank, the belly, the tail's underside over the doorway) keep their form.
    material.emissive.copy(material.color).multiplyScalar(0.08);
    material.emissiveMap = material.map;
    return material;
  };
  const skinHull = painted(m.hull);
  const skinPlate = painted(m.plate);
  const beaconLens = basic('#4A1410', { fog: false });
  const tailLamp = basic(WHITE, { fog: false });
  const screens = new THREE.MeshBasicMaterial({ map: texture('screens', 512, 96, paintScreens), toneMapped: false });
  const tread = std('#33362F', { rough: 0.95, metal: 0.1 });
  tread.emissive.set('#4C4C42');
  tread.emissiveIntensity = 0;
  const primer = std('#6F7A68', { rough: 0.8, metal: 0.1 });
  primer.emissive.set('#6F7A68');
  primer.emissiveIntensity = 0;
  const rib = std('#5A6157', { rough: 0.7, metal: 0.35 });
  rib.emissive.set('#5A6157');
  rib.emissiveIntensity = 0;
  const flood = basic('#4A463C');
  const throat = basic('#121516', { fog: false });
  const glass = std('#1C2C34', { rough: 0.06, metal: 0.35, opacity: 0.42, flat: false });
  // The fuselage, the beam, the tail and the pods in sheets of worn plate (hullglb.js, "Plating");
  // the drawn skin goes on afterwards, on its own uv, with its panels, grime and scuffs.
  const metal = (plain, color) => ({ plain, plated: { finish: 'weathered', color, sheet: 1, bumps: 1.7, lean: 5, map: false } });
  const model = hull(g, BYTES, {
    hull: metal(skinHull, '#9CA197'),
    plate: metal(skinPlate, '#878C82'),
    seam: { color: '#535650', kind: 'paint', rough: 0.8 },
    seam_plate: { color: '#484B46', kind: 'paint', rough: 0.8 },
    tone: { color: '#7C8079', kind: 'paint', rough: 0.8 },
    dark: m.dark ?? { color: PAINT.dark, kind: 'paint', rough: 0.7 },
    frame: { color: '#1E2221', kind: 'paint', rough: 0.6, metal: 0.2 },
    seal: { color: '#3C413E', kind: 'dark' },
    black: { color: '#151716', kind: 'dark' },
    accent: { color: ACCENT, kind: 'paint', rough: 0.7 },
    glass,
    window: { color: '#10181C', kind: 'glass' },
    red: { color: '#B0261E', kind: 'paint', rough: 0.6 },
    white: { color: '#E4E1D6', kind: 'paint', rough: 0.6 },
    metal: { color: '#A2A7A3', kind: 'metal', rough: 0.4 },
    grey: { color: '#80857F', kind: 'metal', rough: 0.45, metal: 0.25 },
    lens: { color: '#0F161B', kind: 'glass' },
    clear: { color: '#C3CDD0', kind: 'lamp', bright: 0.45 },
    tread,
    pod_dark: { color: '#2C2E2D', kind: 'metal', rough: 0.5, metal: 0.45 },
    casing: { color: '#9A9E98', kind: 'metal', rough: 0.45, metal: 0.35 },
    chrome: { color: '#E4E8E8', kind: 'metal', rough: 0.18, metal: 0.9 },
    tyre: { color: '#2E3031', kind: 'dark', rough: 0.82 },
    hub: { color: '#B4B8B4', kind: 'metal', rough: 0.45, metal: 0.35 },
    well: { color: '#4A4E4A', kind: 'dark', rough: 0.8 },
    primer,
    rib,
    pipe: { color: '#8A8E86', kind: 'metal', rough: 0.5, metal: 0.4 },
    steel: { color: '#B9BDB4', kind: 'metal', rough: 0.3, metal: 0.75 },
    deck_wall: { color: '#3E4442', kind: 'paint', rough: 0.8, wear: 'none' },
    deck_panel: { color: '#2B2F2F', kind: 'paint', rough: 0.8, wear: 'none' },
    deck_shield: { color: '#151717', kind: 'dark' },
    deck_seat: { color: '#5A5A52', kind: 'paint', rough: 0.9, wear: 'none' },
    lit_screens: screens,
    throat,
    flood,
    beacon: beaconLens,
    lamp_tail: tailLamp,
    lamp_port: basic('#FF4B3E', { fog: false }),
    lamp_starboard: basic('#52FF8A', { fog: false }),
    other: m.hull,
  });

  // What the skin's two paints are drawn as: plated, or the painted materials themselves.
  const skins = { hull: skinHull, plate: skinPlate };
  model.root.traverse(({ isMesh, material, userData }) => {
    if (isMesh && material.userData.plated) {
      material.map = skins[userData.surface.paint].map;
      skins[userData.surface.paint] = material;
    }
  });
  const skinnedIn = [skins.hull, skins.plate];
  skinned(g, model, skinnedIn);

  // The model's skin, its glazing and the mock flight deck under the names today's hull gives them,
  // which the ship's tests and the page find them by.
  const names = new Map([[skins.hull, 'anvil-hull-hull'], [skins.plate, 'anvil-hull-plate'], [glass, 'anvil-hull-glass']]);
  model.root.traverse((child) => {
    if (child.isMesh && names.has(child.material)) child.name = names.get(child.material);
  });

  // The livery, drawn over the model's skin: names, numbers, stripes, stencils, the door edging.
  const decals = heap();
  livery(decals);
  doorEdging(decals);
  drape(g, model, decals, skinnedIn);
  const liveryMat = new THREE.MeshStandardMaterial({ map: texture('livery', DECAL.w, DECAL.h, paintLivery), transparent: true, alphaTest: 0.04, depthWrite: false, roughness: 0.8, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  made(g, decals, liveryMat, 'anvil-hull-livery', false);

  // The lamps' glows: the tail's white lamp, the red beacon on the port fin's tip.
  glow(g, WHITE, 0.9, 0, 4.18, -12.4, 0.8);
  const halo = glow(g, RED, 1.6, STAB.half, FIN.high + 0.08, -11.7, 0.9);
  halo.visible = false;

  // Each door node rides in a leaf at the origin, so slideDoors() sets the leaf's offset from shut.
  const doors = {};
  for (const [name, node] of [['crew', model.nodes.door_crew], ['jump', model.nodes.door_jump]]) {
    const leaf = new THREE.Group();
    leaf.name = `anvil-door-${name}-slide`;
    node.parent.add(leaf);
    leaf.add(node);
    doors[name] = leaf;
  }
  model.nodes.through.name = 'anvil-through';
  const parts = { doors, through: model.nodes.through, beacon: { lens: { material: beaconLens, position: halo.position.clone() }, halo }, ...stern(g, m, model, { tread, primer, rib, flood }), ...drive(g, m, model, throat) };
  slideDoors(parts, {});
  return parts;
}
