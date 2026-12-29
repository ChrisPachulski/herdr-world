// Serenity's exterior in hull metres, nose toward +z and port toward +x. The hull is Blender's
// (hull.glb beside this file, written by the scripts in blender/ to the numbers in
// blender/measures.py), read through ../hullglb.js and painted here by its materials' names. What
// stays code is what is drawn rather than built: the name and the badges, the ramp's grating
// runners and rams, the pods' exhaust discs, glows and downwash, and the drive's glows and flare.
import { THREE, basic, std, glow, canvasTex } from '../../../storyboard/rig.js';
import { hinge } from '../stock.js';
import { read, hull as hullOf, legs } from '../hullglb.js';
import { hash } from './kit.js';
import {
  BODY, NECK, HEAD, REAR, rim, ringAt, halfAt, topAt, hullHalf, SILL, DOOR, RAMP,
  rampY, swingOf, runOf, WINDOWS, onHead, SEAT, REST, DRIVE, onSkin,
} from './lines.js';
import { build as buildRamp, lower } from './ramp.js';

export { BODY, NECK, HEAD, REAR, REAR as BULB, rim, ringAt, halfAt, topAt, hullHalf, SILL, DOOR, RAMP, rampY, swingOf, runOf, lower, WINDOWS, onHead, SEAT };

export const PAINT = { hull: '#a7abaf', plate: '#868c8f', dark: '#3d4144', rough: 0.54, metal: 0.24 };
export const ACCENT = '#8C4D3D';

// The model's bytes, read once as the module loads.
const BYTES = await read(new URL('./hull.glb', import.meta.url));

const TAU = Math.PI * 2;
const TILE = 5.5;
const SIDES = [-1, 1];
const TONE = { white: new THREE.Color('#ffffff') };
const clamp = (v) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

// Each material name in hull.glb and how it is painted: [colour, roughness, metal, kind], the
// colours of the code-built hull's TONE table (blender/measures.py PAINTS holds the same).
// hull and plate are drawn over the plating() picture (surfaces()), which multiplies them to
// about #7c8083 on screen as the code-built hull was; the rest are kept near that weathered grey
// so stern, collars and cage read as the same metal as the dome.
const PAINTS = {
  hull: ['#a2a6a9', 0.58, 0.24],                    // the skin, under the plating picture
  plate: ['#8d9294', 0.60, 0.24],                   // second-tone panels and laps, under the same picture
  seam: ['#5b5d5f', 0.70, 0.10],                    // hairline seams
  iron: ['#74726c', 0.64, 0.30],                    // frames, collars, struts, the door's bulkhead
  belly: ['#6f6a63', 0.62, 0.20],                   // the warm grey under the body
  duct: ['#57595a', 0.68, 0.28],                    // recessed machinery, gills, vanes
  dark: ['#33363a', 0.80, 0.10, 'dark'],            // the bottoms of recesses, throats
  silver: ['#a8acad', 0.42, 0.70, 'metal'],         // bare metal, dulled by use
  brass: ['#aa9473', 0.50, 0.40],                   // latches and the door's small plates
  rust: ['#8b564a', 0.70, 0.05],                    // the red-brown band either side of the neck's top
  glass: ['#3b4e5b', 0.20, 0.25, 'glass'],          // every window: dark, a soft sheen
};
const LAMPS = { lamp: '#ffdfad', lamp_orange: '#ff863e', lamp_white: '#ffffff' };

// A heap gathers plain triangles for one material, each with its own colour on its corners, and
// its texture coordinates: its own, or laid flat on the hull's metres along whichever axis its face
// is turned to, so the plating keeps one size everywhere.
const heap = () => ({ position: [], normal: [], uv: [], color: [] });
const ab = new THREE.Vector3();
const ac = new THREE.Vector3();
function tri(into, a, b, c, colour, uv = null) {
  ab.subVectors(b, a);
  ac.subVectors(c, a);
  ab.cross(ac);
  const long = ab.length();
  if (long < 1e-9) return;
  ab.divideScalar(long);
  into.position.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let i = 0; i < 3; i += 1) {
    into.normal.push(ab.x, ab.y, ab.z);
    into.color.push(colour.r, colour.g, colour.b);
  }
  if (uv) {
    into.uv.push(uv[0][0], uv[0][1], uv[1][0], uv[1][1], uv[2][0], uv[2][1]);
    return;
  }
  const [x, y, z] = [Math.abs(ab.x), Math.abs(ab.y), Math.abs(ab.z)];
  for (const p of [a, b, c]) {
    if (x >= y && x >= z) into.uv.push(p.z / TILE, p.y / TILE);
    else if (y >= z) into.uv.push(p.x / TILE, p.z / TILE);
    else into.uv.push(p.x / TILE, p.y / TILE);
  }
}

// A three.js shape put into a heap, moved by `matrix`; `own` keeps its texture coordinates.
const [A, B, C] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
function put(into, geometry, colour, matrix = null, own = false) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (matrix) flat.applyMatrix4(matrix);
  const p = flat.attributes.position;
  const t = flat.attributes.uv;
  for (let i = 0; i + 2 < p.count; i += 3) {
    A.fromBufferAttribute(p, i);
    B.fromBufferAttribute(p, i + 1);
    C.fromBufferAttribute(p, i + 2);
    tri(into, A, B, C, colour, own && t ? [0, 1, 2].map((j) => [t.getX(i + j), t.getY(i + j)]) : null);
  }
  geometry.dispose();
  if (flat !== geometry) flat.dispose();
}

// A heap made into one mesh.
function finish(parent, into, material, name = '', shadow = true) {
  if (!into.position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(into.color, 3));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

const vector = (point) => new THREE.Vector3(...point);
const quad = (into, [a, b, c, d], color, uv = null) => {
  tri(into, a, b, c, color, uv && [uv[0], uv[1], uv[2]]);
  tri(into, a, c, d, color, uv && [uv[0], uv[2], uv[3]]);
};
const rectUV = [[0, 0], [1, 0], [1, 1], [0, 1]];
const point = (rings, a, z, out = 0) => vector(onSkin(rings, a, z, out));
const angle = (side, a) => side > 0 ? a : Math.PI - a;
const range = (side, a, b) => [angle(side, a), angle(side, b)].sort((x, y) => x - y);
const circle = (n) => Array.from({ length: n + 1 }, (_, i) => TAU * i / n);

function tiles(into, sample, angles, zs, color, skip = () => false, uv = null) {
  for (let j = 0; j + 1 < zs.length; j += 1) {
    const [z0, z1] = zs.slice(j, j + 2);
    for (let i = 0; i + 1 < angles.length; i += 1) {
      const [a0, a1] = angles.slice(i, i + 2);
      const a = (a0 + a1) / 2;
      if (skip(a, (z0 + z1) / 2)) continue;
      const corners = [[a0, z0], [a1, z0], [a1, z1], [a0, z1]];
      quad(into, corners.map(([u, v]) => sample(u, v)), color(j, i, a), uv && corners.map(([u, v]) => uv(u, v)));
    }
  }
}

function patch(into, sample, [a0, a1], [z0, z1], color, columns = 1, rows = 1, uv = null) {
  const angles = Array.from({ length: columns + 1 }, (_, i) => a0 + (a1 - a0) * i / columns);
  const zs = Array.from({ length: rows + 1 }, (_, i) => z0 + (z1 - z0) * i / rows);
  tiles(into, sample, angles, zs, () => color, undefined, uv);
}

// A soft light fading along its length: bright at the foot (the canvas's bottom), gone at the tip,
// soft at the sides. For the flare's shafts and the downwash.
function shaft(pen, w, h) {
  const along = pen.createLinearGradient(0, h, 0, 0);
  along.addColorStop(0, 'rgba(255, 255, 255, 1)');
  along.addColorStop(0.35, 'rgba(255, 255, 255, 0.55)');
  along.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pen.fillStyle = along;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'destination-in';
  const across = pen.createLinearGradient(0, 0, w, 0);
  across.addColorStop(0, 'rgba(255, 255, 255, 0)');
  across.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
  across.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pen.fillStyle = across;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}

const neckSurface = (a, z, out) => point(NECK, a, z, out);

// The dome over the body, on which the name is painted.
const SHOULDERS = [
  [-4.48, 5.13, 2.77, 1.54, 0.72, 2.0, 2.05],
  [-3.66, 5.29, 3.82, 2.57, 0.82, 2.20, 2.05],
  [-2.42, 5.44, 4.18, 3.39, 0.89, 2.32, 2.05],
  [-0.84, 5.53, 4.28, 3.43, 1.00, 2.36, 2.05],
  [0.52, 5.48, 4.17, 3.32, 0.94, 2.29, 2.05],
  [1.56, 5.35, 3.80, 2.60, 0.85, 2.17, 2.05],
  [2.72, 5.25, 2.65, 1.31, 0.79, 2.10, 2.05],
  [3.5, 5.20, 2.43, 0.76, 0.62, 2.94, 2.05],
];
function domeSurface(a, z, out) {
  const slope = Math.sin(Math.PI * clamp((z + 4.48) / 5));
  return point(SHOULDERS, a, z + slope * (z + 2.25) * 0.28 * Math.max(0, Math.sin(a)), out);
}

const TAIL = [
  [-12.20, 3.85, 0.70, 0.70, 0.67, 2, 2],
  [-11.82, 3.86, 1.47, 1.47, 1.44, 2, 2],
  [-11.15, 3.87, 2.23, 2.27, 2.05, 2.0, 2.07],
  [-10.30, 3.89, 2.48, 2.55, 2.46, 2.05, 2.1],
  [-9.40, 3.91, 2.72, 2.81, 2.73, 2.07, 2.15],
  [-8.55, 3.94, 2.93, 3.03, 3.01, 2.11, 2.17],
  [-7.56, 3.94, 3.16, 3.26, 3.26, 2.13, 2.23],
  [-6.15, 3.92, 3.38, 3.51, 3.48, 2.15, 2.30],
  [-5.15, 3.90, 3.27, 3.33, 3.45, 2.21, 2.52],
  [-4.21, 3.90, 2.96, 2.89, 3.33, 2.32, 2.77],
  [-3.00, 3.85, 3.24, 3.12, 3.30, 2.43, 3.12],
];
const tailSurface = (a, z, out) => point(TAIL, a, z, out);

const LETTERS = {
  S: [[0.90,0.15],[0.61,0.06],[0.24,0.11],[0.11,0.29],[0.26,0.43],[0.66,0.52],[0.87,0.67],[0.82,0.86],[0.56,0.94],[0.15,0.87]],
  E: [[0.83,0.11],[0.19,0.13],[0.14,0.90],[0.85,0.89]],
  R: [[0.17,0.92],[0.20,0.11],[0.64,0.10],[0.86,0.22],[0.82,0.40],[0.63,0.49],[0.21,0.50],[0.49,0.52],[0.91,0.91]],
  N: [[0.14,0.91],[0.18,0.10],[0.84,0.89],[0.85,0.09]],
  I: [[0.53,0.09],[0.46,0.90]],
  T: [[0.10,0.14],[0.9,0.09],[0.51,0.12],[0.47,0.93]],
  Y: [[0.11,0.12],[0.49,0.56],[0.90,0.08],[0.48,0.57],[0.47,0.93]],
};

function stroke(pen, points, color, width) {
  pen.beginPath();
  pen.moveTo(...points[0]);
  for (const p of points.slice(1)) pen.lineTo(...p);
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  pen.lineWidth = width;
  pen.strokeStyle = color;
  pen.stroke();
}

function emblem(pen, w, h) {
  const x = w * 0.51;
  const y = h * 0.51;
  const r = h * 0.48;
  const field = pen.createRadialGradient(x - r * 0.27, y - r * 0.20, r * 0.15, x, y, r);
  field.addColorStop(0, '#b49a6e');
  field.addColorStop(0.71, '#977a52');
  field.addColorStop(1, '#775841');
  pen.fillStyle = field;
  pen.beginPath();
  pen.ellipse(x, y, r * 0.95, r, 0.05, 0, TAU);
  pen.fill();

  const strokes = [
    [[-0.73,-0.40],[-0.37,-0.55],[0.05,-0.54],[0.43,-0.40],[0.74,-0.44]],
    [[-0.51,-0.71],[-0.29,-0.67],[-0.04,-0.75],[0.21,-0.66]],
    [[-0.62,-0.19],[-0.13,-0.27],[0.33,-0.15],[0.70,-0.24]],
    [[-0.43,-0.36],[-0.55,0.21],[-0.57,0.56]],
    [[-0.47,0.23],[-0.13,0.17],[0.14,0.23]],
    [[0.04,-0.37],[0.10,-0.13],[0.00,0.63]],
    [[0.28,-0.55],[0.40,-0.40],[0.23,-0.28],[0.48,-0.16],[0.73,-0.09]],
    [[0.19,0.04],[0.66,0.04],[0.57,0.41],[0.28,0.50]],
    [[0.43,-0.18],[0.40,0.65]],
    [[-0.56,0.46],[-0.19,0.40],[0.08,0.51]],
    [[-0.31,0.60],[-0.04,0.68],[0.29,0.66],[0.56,0.56]],
  ];
  for (const [i, line] of strokes.entries()) {
    stroke(pen, line.map(([dx, dy]) => [x + r * dx, y + r * dy]), '#763f33', r * (0.095 + 0.07 * hash(i + 435)));
  }

  const spacing = w * 0.116;
  const tall = h * 0.45;
  for (const [i, letter] of Array.from('SERENITY').entries()) {
    const left = w * 0.05 + i * spacing;
    const top = h * (0.33 + 0.025 * (hash(i + 41) - 0.5));
    const draw = (points, width) => stroke(pen, points.map(([u, v]) => [left + spacing * 0.86 * u, top + tall * v]), '#e2decc', width);
    draw(LETTERS[letter], h * (i === 0 ? 0.051 : 0.038));
    if (letter === 'E') draw([[0.16,0.48],[0.71,0.43]], h * 0.033);
  }

  pen.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1400; i += 1) {
    const dx = w * hash(i + 2100);
    const dy = h * hash(i + 3300);
    pen.fillStyle = i % 3 ? '#00000083' : '#000000cc';
    pen.fillRect(dx, dy, 1.2 + 8 * hash(i + 8701), 0.9 + 6 * hash(i + 1630));
  }
  for (const slope of [-0.48, 1.4]) {
    const center = w * (slope > 0 ? 0.71 : 0.37);
    stroke(pen, [[center - slope * w / 3, -10], [center + slope * w / 3, h + 10]], '#000000bd', 4.5);
  }
  pen.globalCompositeOperation = 'source-over';
}

function markings(parent) {
  const paint = heap();
  const badge = heap();
  for (const side of SIDES) {
    const mark = (into, surface, a, z, rows, out) => {
      const [start, end] = a;
      const [back, front] = z;
      const uv = (u, v) => {
        const along = (v - back) / (front - back);
        const high = (u - start) / (end - start);
        return side > 0 ? [1 - along, high] : [along, 1 - high];
      };
      patch(into, (u, v) => surface(u, v, out), a, z, TONE.white, 3, rows, uv);
    };
    mark(paint, domeSurface, range(side, 0.25, 0.93), [-0.79, 2.49], 7, 0.034);
    mark(badge, neckSurface, range(side, -0.11, 0.31), [6.42, 7.53], 4, 0.044);
  }
  const material = std('#FFFFFF', { rough: 0.83, metal: 0.08, emissive: '#7f7465', ei: 0.08 });
  material.map = canvasTex(1024, 512, emblem);
  material.emissiveMap = material.map;
  material.transparent = true;
  material.depthWrite = false;
  material.polygonOffset = true;
  material.polygonOffsetFactor = -1;
  finish(parent, paint, material, 'serenity-name', false);
  const neckPaint = material.clone();
  neckPaint.map = canvasTex(256, 256, (pen, w, h) => {
    const [x, y] = [w / 2, h / 2];
    for (const [r, color] of [[103, '#b18c52'], [92, '#4d5050'], [84, '#887a58']]) {
      pen.beginPath();
      pen.arc(x, y, r, 0, TAU);
      pen.fillStyle = color;
      pen.fill();
    }
    stroke(pen, [[66, 131], [108, 99], [126, 130], [143, 104], [186, 137]], '#554742', 12);
    stroke(pen, [[76, 157], [180, 157]], '#baa579', 7);
    pen.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 180; i += 1) {
      pen.fillStyle = i % 5 ? '#ffffff50' : '#ffffffff';
      pen.fillRect(w * hash(25 + i), h * hash(351 + i), 1 + hash(i) * 8, 1 + hash(i + 10) * 3);
    }
  });
  neckPaint.emissiveMap = neckPaint.map;
  finish(parent, badge, neckPaint, 'serenity-neck-emblem', false);
}

function flare(g, material) {
  const group = hinge(g, 0, DRIVE.y, DRIVE.hub.z);
  const beam = heap();
  for (let i = 0; i < 8; i += 1) {
    const a = TAU * (i + 0.18 + 0.43 * hash(702 + i)) / 8;
    const long = [11.3, 4.6, 12.2, 5.5, 9.4, 3.8, 10.2, 5.0][i];
    const width = 0.47 * long;
    const way = vector([Math.cos(a) * 0.81, Math.sin(a) * 0.81, -0.58]);
    const foot = vector([Math.cos(a) * 1.75, Math.sin(a) * 1.75, 0.87]);
    const tip = foot.clone().addScaledVector(way, long);
    const side = vector([-Math.sin(a), Math.cos(a), 0]);
    for (const across of [side, way.clone().cross(side)]) {
      quad(beam, [
        foot.clone().addScaledVector(across, -0.46), foot.clone().addScaledVector(across, 0.46),
        tip.clone().addScaledVector(across, width), tip.clone().addScaledVector(across, -width),
      ], TONE.white, rectUV);
    }
  }
  const rays = finish(group, beam, material, 'serenity-burn-rays', false);
  rays.renderOrder = 5;
  const burst = glow(group, '#dbe6a3', 7, 0, 0, -0.12, 0);
  const haze = glow(group, '#c7d293', 17, 0, 0.35, -1.22, 0);
  haze.material.depthTest = false;
  haze.renderOrder = 6;
  const veil = glow(group, '#939957', 7.5, 0, 0.08, -1.8, 0);
  veil.material.blending = THREE.NormalBlending;
  veil.renderOrder = 7;
  burst.userData.size = 7;
  haze.userData.size = 17;
  veil.userData.size = 7.5;
  return { group, burst, haze, veil };
}

const LIT = {
  pale: new THREE.Color('#ebce72'),
  white: new THREE.Color('#f3e5a6'),
  violet: new THREE.Color('#B48CFF'),
  blue: new THREE.Color('#9CC8FF'),
  cold: new THREE.Color('#343638'),
  core: new THREE.Color('#F6FFD8'),
};
export function burn(parts, level, flare = 0, mood = level > 0 ? 'burn' : 'cold', ignition = 1) {
  const drive = parts?.drive;
  if (!drive) return;
  const k = clamp(level);
  const f = clamp(flare);
  const show = (sprite, opacity, colour = null, size = 1) => {
    sprite.material.opacity = Math.min(1, opacity);
    sprite.visible = opacity > 0.004;
    sprite.scale.setScalar(sprite.visible ? sprite.userData.size * size : 1e-4);
    if (colour) sprite.material.color.copy(colour);
  };
  let [rim, tint, core, pods, podTint, violet] = [0, LIT.pale, 0, 0, LIT.blue, 0];
  if (mood === 'lift') [rim, core, pods] = [0.35 * (k / 0.4), 0.25 * (k / 0.4), 0.35 + 1.4 * k];
  else if (mood === 'burn') [rim, tint, core, pods] = [1.2 + 1.6 * k, LIT.pale.clone().lerp(LIT.white, k), 0.3 + 0.6 * k, 0.4 + 0.5 * k];
  else if (mood === 'orbit') [rim, tint, pods, podTint, violet] = [0.7, LIT.violet.clone().lerp(LIT.pale, 0.3), 0.45, LIT.violet, 0.4 + k];
  // The parked drum tips slightly upward. Thrust remains on the commanded trunnion axis.
  for (const shell of drive.podShells) shell.rotation.x = mood === 'cold' && shell.parent.rotation.x === REST ? -0.11 : 0;
  drive.lamps.emissive.copy(rim > 0 ? tint : LIT.cold);
  drive.lamps.emissiveIntensity = Math.min(0.88, rim * 0.46) * ignition;
  drive.spill.emissive.copy(tint);
  drive.spill.emissiveIntensity = mood === 'burn' ? (0.68 + 0.16 * f) * ignition : 0;
  for (const bloom of drive.collarBloom) show(bloom, 0.34 * ignition * Math.min(1, rim), tint, 1 + 0.28 * ignition);
  drive.louvers.emissive.copy(tint);
  drive.louvers.emissiveIntensity = mood === 'burn' ? 0.92 * f : 0;
  show(drive.core, 0.35 * core * (1 - f), LIT.core, 1 + 0.61 * f);
  show(drive.halo, 0.24 * core + 0.18 * f, LIT.core, 1 + f);
  show(drive.violet, violet, LIT.violet);
  drive.exhaust.color.copy(pods > 0 ? LIT.cold.clone().lerp(podTint, Math.min(1, pods) * (1 - 0.81 * f)) : LIT.cold);
  drive.exhaust.opacity = 0.75 * (1 - 0.84 * f);
  for (const sprite of drive.exhausts) show(sprite, (0.53 - 0.14 * f) * pods, podTint, 1 + 0.83 * f);
  const on = f > 0.01;
  drive.flare.visible = on;
  drive.flare.scale.setScalar(on ? 0.55 + 0.6 * f : 1e-4);
  drive.shafts.opacity = 0.71 * f;
  show(drive.burst, 0.40 * f, null, 0.8 + 0.7 * f);
  show(drive.haze, 0.79 * f, null, 0.9 + 0.38 * f);
  show(drive.veil, 0.94 * f, null, 1 + 0.12 * f);
}

// The engine pods' turn about their pivots: REST (level) on the berth, thrust down to lift and land.
export function turnPods(parts, angle) {
  for (const pod of parts?.pods ?? []) pod.rotation.x = Number.isFinite(angle) ? angle : REST;
}

// Irregular seams and raised edges are drawn into one repeatable plate texture. Relief and edge
// wear follow the same joints, so a dark flank still carries the joints and scuffs of its metal.
function plating(pen, w, h) {
  pen.fillStyle = '#c2c4c6';
  pen.fillRect(0, 0, w, h);
  const ys = [0, 109, 237, 407, 530, 716, 869, 1024];
  for (let row = 0; row + 1 < ys.length; row += 1) {
    const y = ys[row];
    const h0 = ys[row + 1] - y;
    let x = Math.round(160 * hash(row + 1)) - 190;
    let i = 0;
    while (x < w) {
      const ww = 90 + 210 * hash(row * 13 + i * 3 + 82);
      const tilt = 12 + 46 * hash(row * 7 + i + 77);
      const gray = Math.round(188 + 36 * hash(row * 17 + i + 25));
      for (const left of [x - w, x, x + w]) {
        pen.beginPath();
        pen.moveTo(left, y);
        pen.lineTo(left + ww, y);
        pen.lineTo(left + ww - tilt * 0.35, y + h0 * 0.58);
        pen.lineTo(left + ww - tilt, y + h0);
        pen.lineTo(left - tilt, y + h0);
        pen.closePath();
        const light = pen.createLinearGradient(left, y, left + ww * 0.7, y + h0);
        light.addColorStop(0, `rgb(${gray + 4}, ${gray + 6}, ${gray + 7})`);
        light.addColorStop(1, `rgb(${gray - 10}, ${gray - 8}, ${gray - 7})`);
        pen.fillStyle = light;
        pen.fill();
        pen.strokeStyle = '#777469';
        pen.lineWidth = 2.2;
        pen.stroke();
        pen.fillStyle = 'rgba(235,229,208,0.45)';
        pen.fillRect(left + 4, y + 3, ww - 9, 2);
        for (let j = 9; j < ww - 6; j += 19) {
          pen.fillStyle = 'rgba(80,76,70,0.57)';
          pen.fillRect(left + j, y + 7, 2.6, 2.6);
          pen.fillStyle = 'rgba(245,238,217,0.57)';
          pen.fillRect(left + j, y + 9, 2.6, 1.2);
        }
      }
      x += ww;
      i += 1;
    }
  }
  for (let i = 0; i < 43; i += 1) {
    const x = w * hash(301 + i);
    const y = h * hash(401 + i);
    const fall = 18 + 130 * hash(501 + i);
    const smear = pen.createLinearGradient(x, y, x, y + fall);
    smear.addColorStop(0, i % 3 ? '#59483a61' : '#33383a89');
    smear.addColorStop(1, '#65433500');
    pen.fillStyle = smear;
    pen.fillRect(x, y, 1 + 7 * hash(551 + i), fall);
  }
  for (let i = 0; i < 12; i += 1) {
    const [x, y, r] = [w * hash(601 + i), h * hash(651 + i), 38 + 112 * hash(701 + i)];
    const dust = pen.createRadialGradient(x, y, 2, x, y, r);
    dust.addColorStop(0, i % 3 ? '#96745360' : '#39352f64');
    dust.addColorStop(1, '#53473500');
    pen.fillStyle = dust;
    pen.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (let i = 0; i < 2250; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(65,58,48,0.14)' : 'rgba(255,248,218,0.29)';
    pen.fillRect(w * hash(i + 2711), h * hash(i + 6013), 0.8 + 4 * hash(i + 1199), 1 + hash(i + 533));
  }
}

// The skin's materials and those the burn lights (rim, louvers, spill), and the drive's own. Each
// carries a picture, so hullglb draws it exactly as it is (and burn() changes the very material on
// screen): the skin, the rim and the spill the plating() picture at TILE metres a tile (the
// model's UVs are in metres), the louvers a plain white one. The vertex colours are the model's
// baked shade.
function surfaces() {
  const white = canvasTex(4, 4, (pen, w, h) => {
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, 0, w, h);
  });
  const plates = canvasTex(1024, 1024, plating);
  plates.wrapS = THREE.RepeatWrapping;
  plates.wrapT = THREE.RepeatWrapping;
  plates.repeat.set(1 / TILE, 1 / TILE);
  const lit = (color, rough, metal, emissive, ei, map = white) => {
    const material = std(color, { rough, metal, emissive, ei, flat: false });
    material.vertexColors = true;
    material.map = map;
    if (map === plates) {
      material.bumpMap = plates;
      material.bumpScale = 0.018;
    }
    return material;
  };
  const skin = (name) => {
    const [color, rough, metal] = PAINTS[name];
    const material = lit(color, rough, metal, '#737985', 0.15, plates);
    material.emissiveMap = plates;
    return material;
  };
  const rim = lit('#a6a49c', 0.56, 0.22, '#6b5942', 0, plates);    // cold: hull metal, a faint warmth; burn() lights it
  const louvers = lit('#686252', 0.52, 0.19, '#000000', 1);
  const spill = lit(PAINTS.hull[0], PAINTS.hull[1], PAINTS.hull[2], '#1d1c16', 0, plates);
  const exhaust = basic('#343638', { fog: false, toneMapped: true, opacity: 0.75 });
  const soft = canvasTex(64, 256, shaft);
  const additive = (color) => {
    const material = basic(color, { additive: true, opacity: 0, fog: false, side: THREE.DoubleSide });
    material.map = soft;
    return material;
  };
  return { hull: skin('hull'), plate: skin('plate'), rim, louvers, spill, exhaust, shafts: additive('#f1e9a7'), plume: additive('#e9ecea') };
}

// How every material name of hull.glb is drawn.
function paints(materials) {
  const by = Object.fromEntries(Object.entries(PAINTS).map(([name, [color, rough, metal, kind = 'paint']]) => [name, { color, rough, metal, kind }]));
  for (const [name, color] of Object.entries(LAMPS)) by[name] = basic(color, { fog: false });
  // Her skin is worn plate (hullglb.js, "Plating"), sheets a shade cleaner than the paint; build() lays
  // the plating() picture on it as on the plain one, for its patches, runs of dirt and dust.
  const worn = (plain, color, more) => ({ plain, plated: { finish: 'weathered', color, sheet: 1.2, bumps: 1.5, lean: 4, ...more } });
  by.belly = worn(by.belly, '#7f7a72');
  return { ...by, hull: worn(materials.hull, '#b0b3b4', { map: false }), plate: worn(materials.plate, '#9b9fa0', { map: false }), rim: materials.rim, louver: materials.louvers, spill: materials.spill };
}

// What each pod's drum carries in code, on its shell: the exhaust disc, the blue glow, the downwash
// plume and the dust it raises.
const POD_Y = -0.92;
function podGlows(shell, materials) {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.49, 18), materials.exhaust);
  disc.position.set(0, POD_Y, -2.17);
  disc.rotation.y = Math.PI;
  shell.add(disc);
  const blue = glow(shell, '#9CC8FF', 2.83, 0, POD_Y, -2.68, 0);
  blue.userData.size = 2.83;
  const plume = heap();
  for (const a of [0, Math.PI / 3, 2 * Math.PI / 3]) {
    const across = vector([Math.cos(a), Math.sin(a), 0]);
    const start = vector([0, POD_Y, -2.67]);
    const end = vector([0, POD_Y, -9.65]);
    const edge = (p, width) => p.clone().addScaledVector(across, width);
    quad(plume, [edge(start, -0.83), edge(start, 0.83), edge(end, 3.5), edge(end, -3.5)], TONE.white, rectUV);
  }
  const wash = finish(shell, plume, materials.plume, 'serenity-pod-downwash', false);
  wash.renderOrder = 4;
  const dust = glow(shell, '#E8E6DE', 9, 0, POD_Y, -8.55, 0);
  dust.userData.size = 9;
  return { shell, blue, wash, dust };
}

// A pod node of the model: its meshes moved into a shell group that burn() tips when parked.
function pod(node, name, materials) {
  node.name = name;
  const shell = new THREE.Group();
  shell.name = name + '-shell';
  for (const child of [...node.children]) shell.add(child);
  node.add(shell);
  return { turn: node, ...podGlows(shell, materials) };
}

export function build(g, m) {
  const materials = surfaces();
  const made = hullOf(g, BYTES, paints(materials), { wear: 'worn' });
  const { nodes } = made;
  made.root.traverse(({ isMesh, material, userData }) => {
    const plain = isMesh && material.userData.plated && materials[userData.surface.paint];
    if (plain) material.map = plain.map;
  });
  legs(made, { gear_fl: null, gear_fr: null, gear_rl: null, gear_rr: null, skid: [0, 3.2, -9.0] });
  const engines = [pod(nodes.pod_l, 'serenity-pod-port', materials), pod(nodes.pod_r, 'serenity-pod-starboard', materials)];
  const pods = engines.map(({ turn }) => turn);

  const paint = hinge(g, 0, 0, 0);
  paint.name = 'serenity-markings';
  markings(paint);

  const { ramp, tread, rams } = buildRamp(g, nodes.ramp, nodes.tread, m.dark);
  const driveGroup = hinge(g, 0, 0, 0);
  driveGroup.name = 'serenity-stern-drive';
  const at = (size, color, z) => {
    const sprite = glow(driveGroup, color, size, 0, DRIVE.y, z, 0);
    sprite.userData.size = size;
    return sprite;
  };
  const core = at(1.65, '#eeeac1', -12.44);
  const halo = at(4.6, '#e9ebba', -12.31);
  const violet = at(4.2, '#aa85ff', -12.34);
  const { group: flareGroup, burst, haze, veil } = flare(driveGroup, materials.shafts);
  const collarBloom = circle(12).slice(0, -1).map((a) => {
    const bloom = glow(driveGroup, '#efd897', 2.15, ...tailSurface(a, -9.1, 0.37).toArray(), 0);
    bloom.userData.size = 2.15;
    return bloom;
  });

  const cloud = glow(g, '#e1e8e9', 1, 0, 0.05, -0.6, 0);
  const spray = [-5.9, 5.9].map((x) => glow(g, '#D1DAE0', 1, x, 0.05, 0.9, 0));
  const wash = (amount) => {
    const k = clamp(amount);
    const on = k > 0.01;
    materials.plume.opacity = 0.21 * k;
    cloud.position.y = on ? -0.7 : 0.05;
    cloud.visible = on;
    cloud.material.opacity = 0.66 * k;
    cloud.scale.set(on ? 26 * (0.72 + 0.28 * k) : 1e-4, on ? 6.4 * k : 1e-4, 1);
    for (const cloud of spray) {
      cloud.visible = on;
      cloud.position.y = on ? -0.92 : 0.05;
      cloud.material.opacity = 0.78 * k;
      cloud.scale.set(on ? 16 * k : 1e-4, on ? 4.0 * k : 1e-4, 1);
    }
    for (const { wash: cone, dust } of engines) {
      cone.visible = on;
      cone.scale.setScalar(on ? 1 : 1e-4);
      dust.material.opacity = 0.5 * k;
      dust.visible = on;
      dust.scale.setScalar(on ? dust.userData.size * (0.7 + 0.3 * k) : 1e-4);
    }
  };

  const parts = {
    ramp, tread, rams, pods, wash,
    drive: {
      lamps: materials.rim, louvers: materials.louvers, spill: materials.spill, core, halo, violet, exhaust: materials.exhaust,
      exhausts: engines.map(({ blue }) => blue), podShells: engines.map(({ shell }) => shell),
      flare: flareGroup, shafts: materials.shafts, burst, haze, veil, collarBloom,
    },
  };
  lower(parts, 0);
  turnPods(parts, REST);
  burn(parts, 0, 0, 'cold');
  wash(0);
  return parts;
}