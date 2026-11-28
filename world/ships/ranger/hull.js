// The Ranger's hull, with its stepped stern, swept heat shield, and articulated tip gear.
import { THREE, std, basic, box, cyl, glow, sign, text, canvasTex } from '../../../storyboard/rig.js';
import { between, hinge, leg } from '../stock.js';
import { FACE, compact, stencil, tri, meshes, paneCorners, wedgeMaterials } from './kit.js';
import { LAYOUT } from './plan.js';
import { buildSternHatch } from './boarding.js';

const REST = 1e-4;
// A round bar from a to b.
function strut3(parent, a, b, r, material) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const mesh = cyl(parent, r, r, from.distanceTo(to), material, 0, 0, 0, 8, false);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  return mesh;
}

export function engines(parts, drive = {}) {
  const s = parts?.state;
  if (!s) return;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  let jets = 0;
  let mains = 0;
  const surface = drive.surface;
  if (phase === 'lift') {
    jets = 1 - 0.6 * between(flight, 0.7, 1);
    mains = parts.poseGear && surface !== 'water' ? between(flight, 0.53, 0.94) : between(flight, 0.45, 0.6);
  } else if (phase === 'land') {
    jets = 1;
    mains = between(flight, 0.6, 0.85);
  } else if (phase === 'jump' || phase === 'vortex' || phase === 'drop') {
    mains = 1;
  }
  if (Math.abs(jets - s.jets) > 1e-4 || surface !== s.surface) {
    s.jets = jets;
    for (const { fire, plume, halo, washed } of parts.jets) {
      plume.material.opacity = (washed ? 0.30 : 0.45) * jets;
      halo.material.opacity = (washed ? 0.40 : 0.80) * jets;
      if (washed) {
        plume.material.color.set(surface === 'ice' ? '#DDECF1' : '#DADDCB');
        halo.material.color.set(surface === 'ice' ? '#BBCDD7' : '#D8D8C8');
      }
      fire.visible = jets > 0.003;
      if (fire.visible) fire.scale.set(1, 0.5 + 0.5 * jets, 1);
      else fire.scale.setScalar(REST);
    }
  }
  if (Math.abs(mains - s.mains) > 1e-4 || surface !== s.surface) {
    s.mains = mains;
    for (const { fire, cone, halo, bloom } of parts.flames) {
      cone.material.opacity = (bloom ? 0.34 : 0.55) * mains;
      halo.material.opacity = (bloom ? 0.76 : 0.90) * mains;
      if (bloom) {
        bloom.material.opacity = (surface === 'water' ? 0.85 : 0.52) * mains;
        cone.material.color.set(surface === 'water' ? '#FFC88C' : '#FFE1B8');
      }
      fire.visible = mains > 0.003;
      if (fire.visible) fire.scale.set(1, 1, 0.4 + 0.6 * mains);
      else fire.scale.setScalar(REST);
    }
  }
  s.surface = surface;
}

const { nose, stern, sternHalf, tip, tipZ, keel } = LAYOUT;
const UP = [0, 1, 0];
const DOWNWARD = [0, -1, 0];
const AFT = [0, 0, -1];
const BOTH = [-1, 1];
const upperUv = ([x, , z]) => [x / 4.8, z / 4.8];
const sternUv = ([x, y]) => [x / 4.8, y / 4.8];

// z, crown height, white skin edge (x, y), ridge height, belly chine (x, y), keel height.
const AIRFRAME = [
  [stern, 2.76, 3.63, 2.39, 1.69, 3.94, 0.57, keel + 0.06],
  [tipZ, 2.84, 3.42, 2.13, 1.19, 3.94, 0.55, keel + 0.06],
  [-7.25, 2.88, 2.93, 2.05, 1.28, 3.50, 0.54, keel + 0.04],
  [-4.25, 2.93, 2.72, 2.01, 1.39, 2.91, 0.51, keel + 0.02],
  [0.48, 2.91, 1.94, 1.77, 1.49, 2.20, 0.60, keel - 0.07],
  [4.29, 1.78, 1.71, 1.48, 1.48, 1.69, 0.72, 0.41],
  [6.40, 1.56, 1.18, 1.32, 1.42, 1.10, 0.95, 0.69],
  [8.80, 1.50, 0.61, 1.36, 1.44, 0.56, 1.20, 1.09],
  [nose, 1.45, 0.012, 1.45, 1.45, 0.012, 1.45, 1.45],
];

const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => a.map((n, i) => lerp(n, b[i], t));
const midpoint = (points) => points[0].map((_, i) => points.reduce((sum, p) => sum + p[i], 0) / points.length);
const spread = (points, factor) => {
  const c = midpoint(points);
  return points.map((p) => mix(c, p, factor));
};
const offset = (points, axis, depth) => points.map((p) => p.map((n, i) => n + axis[i] * depth));
const polarLoop = (count, point) => Array.from({ length: count }, (_, i) => point(i * Math.PI * 2 / count));
const lengthAt = (z) => z < tipZ ? lerp(sternHalf, tip, (z - stern) / (tipZ - stern)) : tip * (nose - z) / (nose - tipZ);
const hashMark = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function tileMap(kind) {
  const map = canvasTex(512, 512, (pen, w, h) => {
    const woven = kind === 'weave';
    const tiled = kind === 'edge';
    const cols = woven ? 7 : tiled ? 12 : 4;
    const rows = woven ? 5 : tiled ? 12 : 5;
    const cw = w / cols;
    const rh = h / rows;
    pen.fillStyle = '#DBD8D1';
    pen.fillRect(0, 0, w, h);
    for (let row = 0; row < rows; row += 1) {
      for (let col = -1; col < cols; col += 1) {
        const seed = row * cols + (col + cols) % cols;
        const x = (col + (row % 2) * 0.5) * cw;
        const y = row * rh;
        const shade = Math.round(216 + 26 * hashMark(seed));
        const seam = tiled ? 1.5 : 1;
        pen.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`;
        pen.fillRect(x, y, cw, rh);
        pen.fillStyle = 'rgba(59,51,43,0.40)';
        pen.fillRect(x, y, cw, seam);
        pen.fillRect(x, y, seam, rh);
        pen.fillStyle = 'rgba(255,255,255,0.37)';
        pen.fillRect(x + seam, y + seam, cw - seam, 1);
        pen.fillRect(x + seam, y + seam, 1, rh - seam);
        for (const [px, py] of [[4, 4], [cw - 5, 4], [4, rh - 5], [cw - 5, rh - 5]]) {
          pen.fillStyle = 'rgba(55,51,47,0.58)';
          pen.fillRect(x + px, y + py, tiled ? 1 : 2, 2);
        }
      }
    }
    if (woven) {
      for (let y = 0; y < h; y += 2) {
        for (let x = y % 4; x < w; x += 4) {
          pen.fillStyle = (x + y) % 8 ? 'rgba(13,16,17,0.28)' : 'rgba(255,255,255,0.4)';
          pen.fillRect(x, y, 3, 1);
        }
      }
    }
    for (let i = 0; i < 1200; i += 1) {
      const x = hashMark(i * 4 + 3) * w;
      const y = hashMark(i * 4 + 4) * h;
      const alpha = hashMark(i * 4 + 5) * (tiled ? 0.16 : 0.10);
      pen.fillStyle = i % 4 ? `rgba(66,49,34,${alpha})` : `rgba(255,255,255,${alpha})`;
      pen.fillRect(x, y, 1 + hashMark(i * 4 + 6) * 2, 1 + hashMark(i) * 8);
    }
    for (let i = 0; i < 25; i += 1) {
      const x = hashMark(i * 8) * w;
      const y = hashMark(i * 8 + 1) * h;
      const r = (0.15 + hashMark(i * 8 + 2)) * 27;
      const wash = pen.createRadialGradient(x, y, 0, x, y, r);
      wash.addColorStop(0, 'rgba(87,63,39,0.14)');
      wash.addColorStop(1, 'rgba(87,63,39,0)');
      pen.fillStyle = wash;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

function exteriorMaterials() {
  const m = wedgeMaterials();
  const plates = tileMap('ceramic');
  m.ceramic.map = m.belly.map = plates;
  m.belly.color.set('#C3CBD0');
  m.edge.map = tileMap('edge');
  m.edge.color.set('#383E41');
  m.edge.envMapIntensity = 0.88;
  m.edge.metalness = 0.54;
  m.edge.roughness = 0.36;
  m.weave.map = tileMap('weave');
  m.weave.color.set('#8C8F87');
  const skin = m.ceramic.clone();
  skin.flatShading = m.weave.flatShading = false;
  m.belly.emissive.set('#8296A1');
  m.belly.emissiveIntensity = 0.24;
  m.belly.emissiveMap = plates;
  const flank = m.edge.clone();
  flank.emissive.set('#50585A');
  flank.emissiveIntensity = 0.25;
  flank.emissiveMap = flank.map;
  return {
    ...m,
    skin,
    flank,
    frame: std('#565E60', { rough: 0.47, metal: 0.36 }),
    glass: Object.assign(new THREE.MeshPhysicalMaterial({
      color: '#172327', roughness: 0.23, metalness: 0.14, clearcoat: 0.62, clearcoatRoughness: 0.20,
    }), { envMap: m.edge.envMap, envMapIntensity: 1.06 }),
    fastener: std('#ACABA0', { rough: 0.55, metal: 0.32 }),
    throat: std('#181C1F', { rough: 0.84 }),
    wrap: std('#ABAFA9', { rough: 0.65, metal: 0.16 }),
    recess: std('#212729', { rough: 0.85, emissive: '#182023', ei: 0.10 }),
    ribs: std('#495055', { rough: 0.68, metal: 0.22 }),
    warm: basic('#FFF0C1', { fog: false }),
    amber: basic('#FFC156', { fog: false }),
  };
}

// Faces with actual apertures share the frames' outer loops. Projection only decides triangulation.
function face(sets, mat, outline, holes, normal, uv = upperUv, axes = [0, 2]) {
  const project = (loop) => loop.map((p) => new THREE.Vector2(p[axes[0]], p[axes[1]]));
  const points = [outline, ...holes].flat();
  const faces = THREE.ShapeUtils.triangulateShape(project(outline), holes.map(project));
  for (const [a, b, c] of faces) tri(sets, mat, mat, points[a], points[b], points[c], normal, uv);
}

function quadFace(sets, mat, a, b, c, d, normal, uv = upperUv) {
  tri(sets, mat, mat, a, b, c, normal, uv);
  tri(sets, mat, mat, a, c, d, normal, uv);
}

function joinLoops(sets, mat, a, b, normal, uv = upperUv) {
  for (let i = 0; i < a.length; i += 1) {
    const j = (i + 1) % a.length;
    quadFace(sets, mat, a[i], a[j], b[j], b[i], normal(i, j), uv);
  }
}

function hardCorners(points, fraction = 0.13) {
  return points.flatMap((p, i) => [
    mix(p, points[(i + points.length - 1) % points.length], fraction),
    mix(p, points[(i + 1) % points.length], fraction),
  ]);
}

function section(row, side, f = 1) {
  const [z, top, white, shoulder, ridge, chine, under, low] = row;
  const span = Math.max(white + 0.001, lengthAt(z));
  const band = span - white;
  const blend = Math.min(0.82, 0.43 + band * 0.09);
  const cloth = lerp(white, span, 0.58 + 0.12 * Math.sin(0.24 * (z + 7)));
  const bevel = Math.min(0.32, band * 0.53) * f;
  return [
    [0, top, z],
    [side * white, shoulder, z],
    [side * cloth, lerp(shoulder, ridge - 0.16 * f, blend), z],
    [side * span, ridge, z],
    [side * (span - bevel), ridge - 0.26 * f, z],
    [side * chine, under, z],
    [0, low, z],
  ];
}

function wingSection(z) {
  if (z >= nose) return AIRFRAME.at(-1);
  const next = AIRFRAME.findIndex((row) => row[0] >= z);
  if (next <= 0) return AIRFRAME[0];
  const a = AIRFRAME[next - 1];
  const b = AIRFRAME[next];
  return mix(a, b, (z - a[0]) / (b[0] - a[0]));
}

function skinY([x, z]) {
  const [, top, wide, side] = wingSection(z);
  const across = Math.abs(x) / wide;
  return lerp(top, side, across * (0.59 + 0.41 * across));
}

function placedWindow(points) {
  return points.map(([x, z]) => [x, skinY([x, z]), z]);
}

const sideWindows = [
  [[1.37, -9.21], [2.02, -9.11], [1.94, -8.03], [1.38, -7.94]],
  [[1.39, -6.90], [1.89, -6.76], [1.87, -5.86], [1.41, -5.96]],
  [[0.33, -3.62], [1.22, -3.66], [1.08, -2.40], [0.39, -2.27]],
  [[1.44, -2.42], [2.18, -2.24], [1.96, -1.07], [1.43, -0.96]],
  [[0.30, -1.67], [1.21, -1.83], [1.20, -0.38], [0.24, -0.34]],
  [[0.48, 4.55], [1.34, 4.43], [1.22, 4.94], [0.39, 5.16]],
  [[0.33, 5.43], [1.04, 5.25], [0.88, 5.86], [0.29, 5.99]],
];

function faceNormal(points, up = UP) {
  const [a, b, c] = points.map((p) => new THREE.Vector3(...p));
  const normal = b.sub(a).cross(c.sub(a)).normalize();
  return normal.dot(new THREE.Vector3(...up)) < 0 ? normal.negate() : normal;
}

function windowShape(sets, m, points, id = '') {
  const axis = faceNormal(points).toArray();
  const corners = paneCorners(points, 0.16);
  const low = id.endsWith('front-low');
  const front = id.endsWith('front-high') || id.endsWith('shoulder');
  const outer = spread(corners, front ? 1.10 : 1.24)
    .map(([x, y, z]) => [x, y, low ? z + 0.043 : z]);
  const brow = offset(outer.map((p, i) => mix(corners[i], p, 0.55)), axis, 0.018);
  const sill = offset(corners, axis, -0.057);
  const center = midpoint(corners);
  joinLoops(sets, m.frame, outer, brow, () => axis);
  joinLoops(sets, m.rubber, brow, sill, (i, j) => {
    const p = mix(corners[i], corners[j], 0.5);
    return p.map((n, k) => center[k] - n + axis[k] * 0.32);
  });
  const first = (sets.get(m.glass)?.points.length ?? 0) / 3;
  face(sets, m.glass, sill, [], axis);
  const end = sets.get(m.glass).points.length / 3;
  for (let i = 0; i < brow.length; i += 3) {
    const j = (i + brow.length - 1) % brow.length;
    const along = Math.hypot(...brow[i].map((n, k) => n - brow[j][k]));
    const count = Math.max(2, Math.min(7, Math.round(along / 0.115)));
    for (let k = 0; k < count; k += 1) {
      const t = (k + 0.5) / count;
      const p = mix(mix(outer[j], outer[i], t), mix(brow[j], brow[i], t), 0.62);
      const [x, y, z] = offset([p], axis, 0.005)[0];
      const r = 0.013;
      const points = [[x - r, y, z], [x, y - axis[2] * r, z + axis[1] * r], [x + r, y, z], [x, y + axis[2] * r, z - axis[1] * r]];
      quadFace(sets, m.fastener, ...points, axis);
    }
  }
  return { outer, pane: { first, end, normal: axis } };
}

function rimWell(sets, m, lip, axis, depth, uv = upperUv, axes = [0, 2]) {
  const flare = spread(lip, 1.12);
  const ledge = offset(spread(lip, 0.93), axis, -depth * 0.26);
  const bottom = offset(spread(lip, 0.89), axis, -depth);
  const center = midpoint(lip);
  const inward = (i, j) => mix(lip[i], lip[j], 0.5).map((n, k) => center[k] - n + axis[k] * 0.12);
  joinLoops(sets, m.frame, flare, ledge, inward, uv);
  joinLoops(sets, m.rubber, ledge, bottom, inward, uv);
  face(sets, m.recess, bottom, [], axis, uv, axes);
  return flare;
}

function ellipseOn(x, z, rx, rz, y, count = 16) {
  return polarLoop(count, (a) => {
    const px = x + rx * Math.cos(a);
    const pz = z + rz * Math.sin(a);
    return [px, y(px, pz), pz];
  });
}

function bellyY(x, z) {
  const [, , , , , chine, edge, low] = wingSection(z);
  return lerp(low, edge, Math.abs(x) / chine);
}

function smoothSkin(mesh) {
  const { position, normal } = mesh.geometry.attributes;
  const sums = new Map();
  const value = new THREE.Vector3();
  const corners = [];
  for (let i = 0; i < position.count; i += 1) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].join(',');
    if (!sums.has(key)) sums.set(key, new THREE.Vector3());
    const sum = sums.get(key);
    sum.add(value.fromBufferAttribute(normal, i));
    corners.push(sum);
  }
  for (const sum of sums.values()) sum.normalize();
  for (let i = 0; i < corners.length; i += 1) normal.setXYZ(i, ...corners[i]);
}

function wingSkins(g, m) {
  const sets = new Map();
  const collarHole = ellipseOn(0, LAYOUT.collar.at[2], 0.83, 0.83, (x, z) => skinY([x, z]), 32);
  const windows = BOTH.flatMap((side) => sideWindows.map((points) => placedWindow(points.map(([x, z]) => [side * x, z]))))
    .map((points) => windowShape(sets, m, points));
  for (const [id, points] of Object.entries(LAYOUT.panes)) windows.push(windowShape(sets, m, points, id));
  const cuts = windows.map(({ outer }) => outer);

  for (let i = 1; i < AIRFRAME.length; i += 1) {
    const row0 = AIRFRAME[i - 1];
    const row1 = AIRFRAME[i];
    const z0 = row0[0];
    const z1 = row1[0];
    const isLast = i === AIRFRAME.length - 1;
    const sides = BOTH.map((side) => [section(row0, side), section(row1, side, isLast ? 0 : 1)]);
    const apertures = cuts.filter((cut) => {
      const [, , z] = midpoint(cut);
      return z > z0 && z < z1;
    });
    for (const [k, [a, b]] of sides.entries()) {
      const side = BOTH[k];
      const center = z0 === 0.48
        ? [[0, 2.92, 0.95], [0, 2.92, 1.85], [0, 2.83, 2.72], [0, 2.71, 3.07], [0, 2.09, 3.89]]
        : [];
      if (z0 < LAYOUT.collar.at[2] && z1 > LAYOUT.collar.at[2]) {
        center.push(...collarHole.filter(([x]) => x * side >= -1e-6).sort((u, v) => u[2] - v[2]));
      }
      const aperturesOnSide = apertures.filter((loop) => midpoint(loop)[0] * side > 0);
      face(sets, m.skin, [a[1], a[0], ...center, b[0], b[1]], aperturesOnSide, UP);
    }
    for (let k = 0; k < sides.length; k += 1) {
      const [a, b] = sides[k];
      const side = BOTH[k];
      face(sets, m.weave, [a[1], a[2], b[2], b[1]], shoulderCut(sets, m, side, z0), UP);
      quadFace(sets, m.edge, a[2], a[3], b[3], b[2], UP);
      quadFace(sets, m.edge, a[3], a[4], b[4], b[3], [side, 0, 0], ([, y, z]) => [y / 2.1, z / 4.8]);
      quadFace(sets, m.flank, a[4], a[5], b[5], b[4], DOWNWARD);

      const undercut = [];
      const marks = [-8.55, -7.68, -6.68, -5.68, -4.78, -3.62, -2.56, -1.34, -0.12, 1.4, 2.95, 3.77, 5.29];
      for (const z of marks.filter((n) => n > z0 && n < z1)) {
        const half = wingSection(z)[5];
        const x = side * half * (z < 0.5 ? 0.48 : 0.53);
        const w = half * 0.54;
        const d = Math.min(0.49, 1.56 * (z - z0), 1.56 * (z1 - z));
        const rake = side * w * (z < 3 ? 0.08 : 0.18);
        const notch = hardCorners([[x - w / 2, z - d / 2], [x + w / 2, z - d / 2 + rake],
          [x + w / 2, z + d / 2 + rake], [x - w / 2, z + d / 2]], 0.14)
          .map(([px, pz]) => [px, bellyY(px, pz), pz]);
        undercut.push(rimWell(sets, m, notch, DOWNWARD, 0.075));
      }
      face(sets, m.belly, [a[5], a[6], b[6], b[5]], undercut, DOWNWARD);
    }
  }
  for (const mesh of meshes(g, sets, true)) {
    if (mesh.material === m.skin || mesh.material === m.weave) smoothSkin(mesh);
    if (mesh.material === m.glass) {
      const { normal } = mesh.geometry.attributes;
      for (const { pane } of windows) {
        for (let i = pane.first; i < pane.end; i += 1) normal.setXYZ(i, ...pane.normal);
      }
    }
  }
}

function onSurface(g, x, y, z, normal) {
  const mark = hinge(g, x, y, z);
  mark.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
  return mark;
}

function decal(g, w, h, draw, options) {
  const plate = sign(g, w, h, draw, { ...options, transparent: true, ppm: 440 });
  const material = std('#FFFFFF', { rough: 0.86, metal: 0.02 });
  material.map = plate.material.map;
  material.alphaTest = 0.13;
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  plate.material.dispose();
  plate.material = material;
  return plate;
}

function nasa(pen, w, h) {
  const r = Math.min(w, h) * 0.39;
  const x = w * 0.49;
  const y = h * 0.52;
  pen.fillStyle = '#18478C';
  pen.beginPath();
  pen.arc(x, y, r, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = '#EEF1EB';
  for (let i = 0; i < 22; i += 1) {
    const a = hashMark(i * 2) * Math.PI * 2;
    const rr = Math.sqrt(hashMark(i * 2 + 1)) * r * 0.91;
    pen.fillRect(x + Math.cos(a) * rr, y + Math.sin(a) * rr, r * 0.032, r * 0.032);
  }
  pen.strokeStyle = '#E8E4D9';
  pen.lineWidth = r * 0.035;
  pen.beginPath();
  pen.ellipse(x, y, r * 0.31, r * 0.83, -0.74, 0, Math.PI * 2);
  pen.stroke();
  pen.fillStyle = '#C04634';
  pen.beginPath();
  pen.moveTo(x - r * 1.15, y + r * 0.84);
  pen.quadraticCurveTo(x - r * 0.12, y - r * 0.14, x + r * 1.23, y - r * 0.85);
  pen.quadraticCurveTo(x + r * 0.69, y - r * 0.14, x + r * 0.18, y + r * 0.12);
  pen.closePath();
  pen.fill();
  text(pen, 'NASA', x, y, { font: `bold ${Math.round(r * 0.59)}px Georgia`, color: '#FFFFFF', align: 'center', base: 'middle' });
}

function registry(pen, w, h) {
  text(pen, 'RF-31D', w / 2, h * 0.45, { font: `bold ${Math.round(h * 0.58)}px ${FACE}`, color: '#292D2C', align: 'center', base: 'middle' });
  text(pen, 'RANGER FLIGHT VEHICLE', w / 2, h * 0.79, { font: `600 ${Math.round(h * 0.13)}px ${FACE}`, color: '#323635', align: 'center', base: 'middle' });
}

function caution(words) {
  return (pen, w, h) => {
    pen.fillStyle = '#D8AD3D';
    pen.fillRect(1, 1, w - 2, h - 2);
    pen.strokeStyle = '#67521F';
    pen.lineWidth = 1;
    pen.strokeRect(3, 3, w - 6, h - 6);
    text(pen, words, w / 2, h * 0.39, { font: `bold ${Math.round(h * 0.28)}px ${FACE}`, color: '#252525', align: 'center', base: 'middle' });
    text(pen, 'KEEP CLEAR', w / 2, h * 0.72, { font: `600 ${Math.round(h * 0.19)}px ${FACE}`, color: '#252525', align: 'center', base: 'middle' });
  };
}

function upperDecal(g, x, z, width, height, draw) {
  const y = skinY([x, z]) + 0.018;
  const axis = faceNormal(placedWindow([[x - 0.08, z - 0.08], [x + 0.08, z - 0.08], [x, z + 0.08]]));
  const part = onSurface(g, x, y, z, axis);
  part.rotateZ(-Math.PI / 2);
  return decal(part, width, height, draw);
}

function bandHeight(x, z, side, start = 1, end = 2) {
  const row = section(wingSection(z), side);
  const [a, b] = [row[start], row[end]];
  return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]));
}

function roundRectLoop(cx, cy, w, h, r, point, segments = 4) {
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  return corners.flatMap(([sx, sy], i) => Array.from({ length: segments + 1 }, (_, j) => {
    const a = (i + j / segments) * Math.PI / 2;
    return point(cx + sx * (w / 2 - r) + r * Math.cos(a), cy + sy * (h / 2 - r) + r * Math.sin(a));
  }));
}

function shoulderCut(sets, m, side, z0) {
  const y = (x, z) => bandHeight(x, z, side);
  const middle = (z, f) => {
    const [, white, weave] = section(wingSection(z), side);
    return lerp(white[0], weave[0], f);
  };
  if (z0 === -4.25) {
    return [[-3.38, 0.27, 0.40], [-1.59, 0.16, 0.30]].map(([z, rx, rz]) =>
      rimWell(sets, m, ellipseOn(middle(z, 0.51), z, rx, rz, y, 14), UP, 0.12));
  }
  if (z0 !== -7.25) return [];
  const at = (z, f) => {
    const x = middle(z, f);
    return [x, y(x, z), z];
  };
  const strip = hardCorners([at(-7.12, 0.11), at(-7.04, 0.89), at(-4.62, 0.87), at(-4.75, 0.09)], 0.08);
  const wells = [[-6.82, 0.13, 0.14], [-6.39, 0.22, 0.19], [-5.70, 0.29, 0.34], [-5.03, 0.19, 0.19]];
  const holes = wells.map(([z, rx, rz], i) => {
    const x = middle(z, 0.46 + (i % 2) * 0.08);
    return rimWell(sets, m, ellipseOn(x, z, rx, rz, y, 12), UP, 0.145);
  });
  face(sets, m.edge, strip, holes, UP);
  return [strip];
}

function serviceDials(g, m, side) {
  const dialX = side * 2.34;
  const dialZ = -5.95;
  const dials = placedWindow([[dialX - 0.40, dialZ - 0.38], [dialX + 0.40, dialZ - 0.38], [dialX + 0.36, dialZ + 0.37], [dialX - 0.36, dialZ + 0.37]]);
  const base = onSurface(g, dialX, skinY([dialX, dialZ]) + 0.038, dialZ, faceNormal(dials));
  box(base, 0.77, 0.72, 0.041, m.trim, 0, 0, -0.021, false);
  decal(base, 0.73, 0.68, (pen, w, h) => {
    pen.fillStyle = '#B8B5A7';
    pen.fillRect(2, 2, w - 4, h - 4);
    pen.strokeStyle = '#58594F';
    pen.lineWidth = 2;
    pen.strokeRect(5, 5, w - 10, h - 10);
    text(pen, 'PROPULSION SERVICE', w / 2, h * 0.10, {
      font: `700 ${Math.round(h * 0.055)}px ${FACE}`, color: '#1F2828', align: 'center', base: 'middle',
    });
    for (let i = 0; i < 9; i += 1) {
      const px = w * (0.23 + 0.27 * (i % 3));
      const py = h * (0.26 + 0.19 * Math.floor(i / 3));
      pen.fillStyle = '#424948';
      pen.beginPath();
      pen.arc(px, py, w * (i === 4 ? 0.10 : 0.065), 0, 2 * Math.PI);
      pen.fill();
      pen.strokeStyle = '#E1DCCD';
      pen.stroke();
      pen.fillStyle = '#C7BFAD';
      pen.fillRect(px - w * 0.026, py - h * 0.015, w * 0.053, h * 0.03);
    }
    pen.fillStyle = '#4A4B41';
    for (let i = 0; i < 5; i += 1) pen.fillRect(w * 0.12, h * (0.76 + i * 0.027), w * (0.74 - (i % 3) * 0.08), 1);
  }, { z: 0.004 });


}

function sternCap(g, m, engineMouths) {
  const sets = new Map();
  const [port, starboard] = BOTH.map((side) => section(AIRFRAME[0], side));
  const { half, high } = LAYOUT.threshold;
  const sternPoint = ([x, y], dz = 0) => [x, y, stern + dz];
  const shape = [...port.slice(0, 6), ...starboard.slice(1, 6).reverse()];
  shape.splice(6, 0, sternPoint([1.09, 0.39]), sternPoint([-1.09, 0.39]));
  face(sets, m.edge, shape, [
    ...engineMouths,
    [[-half, LAYOUT.deck], [half, LAYOUT.deck], [half, LAYOUT.deck + high], [-half, LAYOUT.deck + high]].map((p) => sternPoint(p)),
  ], AFT, sternUv, [0, 1]);
  meshes(g, sets, true);
}

function sternEntry(g, m) {
  const sets = new Map();
  const { half, high } = LAYOUT.threshold;
  const { deck } = LAYOUT;
  const module = [
    [-1.19, 0.42], [-1.19, 2.47], [-1.02, 2.72], [1.02, 2.72],
    [1.19, 2.47], [1.19, 0.42], [0.89, 0.225], [-0.89, 0.225],
  ].map(([x, y]) => [x, y, stern - 0.031]);
  const clear = [[-half, deck], [half, deck], [half, deck + high], [-half, deck + high]].map(([x, y]) => [x, y, stern - 0.031]);
  face(sets, m.ceramic, module, [clear], AFT, sternUv, [0, 1]);
  joinLoops(sets, m.trim, module, offset(module, AFT, -0.13), (i, j) => {
    const p = mix(module[i], module[j], 0.5);
    return [p[0], p[1] - 1.32, 0];
  }, sternUv);
  meshes(g, sets, false);

  const hatch = buildSternHatch(g, m);
  for (const side of BOTH) {
    const x = side * 0.43;
    strut3(g, [x, 0.255, stern - 0.12], [x, 0.48, stern - 0.12], 0.020, m.handle);
    for (const y of [0.255, 0.48]) strut3(g, [x, y, stern - 0.053], [x, y, stern - 0.113], 0.02, m.handle);
    decal(g, 0.26, 0.082, caution('EMERGENCY'), { x: side * 0.69, y: 0.42, z: stern - 0.039, ry: Math.PI });
  }
  decal(g, 0.48, 0.12, registry, { x: 0.60, y: 2.61, z: stern - 0.042, ry: Math.PI });
  decal(g, 0.19, 0.17, nasa, { x: -0.73, y: 2.60, z: stern - 0.041, ry: Math.PI });
  return hatch;
}

function mainBay(g, m, { at: [x, y, z], width, height }) {
  const sets = new Map();
  const loop = (w, h, r, depth) => roundRectLoop(x, y, w, h, r, (a, b) => [a, b, z + depth]);
  const outer = loop(width + 0.14, height + 0.08, 0.62, -0.12);
  const raised = loop(width + 0.06, height + 0.10, 0.59, -0.18);
  const mouth = loop(width - 0.21, height - 0.16, 0.52, -0.12);
  const step = loop(width - 0.36, height - 0.29, 0.47, 0.10);
  const throat = loop(width - 0.70, height - 0.47, 0.38, 0.94);
  const out = (i, j) => {
    const p = mix(outer[i], outer[j], 0.5);
    return [p[0] - x, p[1] - y, -0.5];
  };
  const inward = (i, j) => {
    const p = mix(mouth[i], mouth[j], 0.5);
    return [x - p[0], y - p[1], -0.25];
  };
  for (let i = 0; i < raised.length; i += 1) {
    const j = (i + 1) % raised.length;
    const halfY = (raised[i][1] + raised[j][1]) / 2;
    const nose = halfY > y + 0.22 ? m.wrap : m.edge;
    quadFace(sets, nose, outer[i], outer[j], raised[j], raised[i], out(i, j), sternUv);
    quadFace(sets, m.throat, raised[i], raised[j], mouth[j], mouth[i], AFT, sternUv);
  }
  joinLoops(sets, m.rubber, mouth, step, inward, sternUv);
  joinLoops(sets, m.throat, step, throat, inward, sternUv);
  face(sets, m.recess, throat, [], AFT, sternUv, [0, 1]);
  meshes(g, sets, false);

  // The splitter is in front of the black exchanger, with the ribs painted behind it.
  decal(g, width - 0.92, height - 0.70, (pen, w, h) => {
    pen.fillStyle = '#121619';
    pen.fillRect(0, 0, w, h);
    for (let row = 1; row < 12; row += 1) {
      pen.fillStyle = row % 4 === 0 ? '#252A2C' : '#1C2022';
      pen.fillRect(0, h * row / 12, w, 2);
    }
  }, { x, y, z: z + 0.925, ry: Math.PI });
  const splitter = [
    [x - 1.02, y - 0.13, z + 0.82], [x - 0.81, y + 0.01, z + 0.28],
    [x + 0.81, y + 0.01, z + 0.28], [x + 1.02, y - 0.13, z + 0.82],
  ];
  const insert = new Map();
  quadFace(insert, m.throat, ...splitter, UP, sternUv);
  quadFace(insert, m.edge, splitter[1], splitter[2], ...offset(splitter.slice(1, 3), DOWNWARD, 0.083).reverse(), AFT, sternUv);
  meshes(g, insert, false);
  for (const s of BOTH) {
    for (const k of [-0.43, 0.43]) {
      const fastener = cyl(g, 0.020, 0.023, 0.015, m.trim, x + s * (width / 2 - 0.025), y + k, z - 0.125, 7, false);
      fastener.rotation.x = -Math.PI / 2;
    }
  }
  return outer;
}

function lobeFittings(g, m) {
  const jets = [];
  const fixed = hullArea(g, 'ranger-stern-fittings');
  for (const side of BOTH) {
    const pod = hinge(fixed, side * 5.16, 1.17, stern + 0.20);
    pod.rotation.y = -side * 0.40;
    pod.rotation.z = -side * 0.13;
    const sets = new Map();
    const outline = roundRectLoop(0, 0, 1.38, 0.66, 0.12, (a, b) => [a, b, -0.01], 3);
    const holes = [[-0.46, 0.157], [-0.08, 0.141], [0.24, 0.068], [0.44, 0.054]]
      .map(([px, r]) => rimWell(sets, m, polarLoop(14, (a) => [px + r * Math.cos(a), r * Math.sin(a), -0.01]), AFT, 0.093, sternUv, [0, 1]));
    face(sets, m.frame, outline, holes, AFT, sternUv, [0, 1]);
    joinLoops(sets, m.edge, outline, offset(outline, AFT, -0.19), (i, j) => [...mix(outline[i], outline[j], 0.5).slice(0, 2), 0], sternUv);
    meshes(pod, sets, false);
    for (const nx of [-0.58, 0.59]) {
      for (const y of [-0.23, 0.23]) {
        const bolt = cyl(pod, 0.015, 0.018, 0.01, m.trim, nx, y, -0.015, 6, false);
        bolt.rotation.x = Math.PI / 2;
      }
    }

    const panel = hinge(fixed, side * 2.32, 2.405, stern - 0.008);
    const sets2 = new Map();
    const tile = hardCorners([[-0.82, -0.075, 0], [0.82, -0.075, 0], [0.74, 0.078, 0], [-0.74, 0.078, 0]]);
    face(sets2, m.ceramic, tile, [], AFT, sternUv, [0, 1]);
    meshes(panel, sets2, false);
    decal(panel, 0.61, 0.13, registry, { x: side * 0.04, z: -0.003, ry: Math.PI });
    decal(panel, 0.16, 0.14, nasa, { x: -side * 0.40, z: -0.003, ry: Math.PI });

    const bellyLampY = bellyY(side * 2.83, -9.93) - 0.012;
    box(fixed, 0.30, 0.076, 0.16, m.frame, side * 2.83, bellyLampY, -9.93, false);
    box(fixed, 0.22, 0.016, 0.094, m.warm, side * 2.83, bellyLampY - 0.043, -9.93, false);
    glow(g, '#FFE4A7', 0.66, side * 2.83, bellyLampY - 0.047, -9.93, 0.22);

    const [tx, , tz] = LAYOUT.thrusters[side > 0 ? 1 : 0];
    const ty = bellyY(tx, tz) - 0.015;
    cyl(fixed, 0.19, 0.17, 0.048, m.frame, tx, ty, tz, 12, false);
    cyl(fixed, 0.11, 0.10, 0.054, m.recess, tx, ty - 0.013, tz, 12, false);
    const aftJet = hinge(fixed, side * 3.25, bellyY(side * 3.25, -9.51) - 0.012, -9.51);
    aftJet.rotation.z = side * 0.09;
    cyl(aftJet, 0.20, 0.17, 0.038, m.frame, 0, -0.01, 0, 14, false);
    cyl(aftJet, 0.135, 0.125, 0.048, m.recess, 0, -0.024, 0, 14, false);
    const jet = wedgeJet(g, aftJet.position.x, aftJet.position.y - 0.048, aftJet.position.z);
    jet.fire.rotation.z = aftJet.rotation.z;
    jets.push(jet, wedgeJet(g, tx, ty - 0.043, tz, 0.72));
  }
  compact(fixed);
  return jets;
}

function exhaustGradient() {
  return canvasTex(32, 128, (pen, w, h) => {
    const opacity = pen.createLinearGradient(0, 0, 0, h);
    opacity.addColorStop(0, 'rgba(255,255,255,0)');
    opacity.addColorStop(0.26, 'rgba(255,239,215,0.05)');
    opacity.addColorStop(0.56, 'rgba(255,223,196,0.27)');
    opacity.addColorStop(0.82, 'rgba(255,237,209,0.59)');
    opacity.addColorStop(1, 'rgba(255,255,247,0.88)');
    pen.fillStyle = opacity;
    pen.fillRect(0, 0, w, h);
  });
}

function wedgeJet(g, x, y, z, size = 1) {
  const fire = hinge(g, x, y, z);
  const air = basic('#C9E1F4', { additive: true, opacity: 0, fog: false, side: THREE.DoubleSide });
  air.map = exhaustGradient();
  const plume = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * size, 0.26 * size, 1.25 * size, 12, 1, true), air);
  plume.rotation.x = Math.PI;
  plume.position.y = -0.62 * size;
  fire.add(plume);
  const halo = glow(fire, '#CFDDEE', 0.62 * size, 0, -0.14 * size, 0, 0);
  fire.visible = false;
  fire.scale.setScalar(REST);
  return { fire, plume, halo, washed: true };
}

function mainFlame(g, { at: [x, y, z], width, height }) {
  const fire = hinge(g, x, y, z - 0.04);
  const a = basic('#FFD2A6', { additive: true, opacity: 0, fog: false, side: THREE.DoubleSide });
  a.map = exhaustGradient();
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.61, 3.85, 14, 1, true), a);
  cone.position.z = -1.80;
  cone.rotation.x = -Math.PI / 2;
  cone.scale.x = width * 0.62;
  cone.scale.z = height * 0.58;
  fire.add(cone);
  const halo = glow(fire, '#FFF1CE', width * 1.36, 0, 0, -0.30, 0);
  const bloom = glow(fire, '#FFC486', width * 1.76, 0, 0, -1.12, 0);
  bloom.scale.y *= 0.75;
  fire.visible = false;
  fire.scale.setScalar(REST);
  return { fire, cone, halo, bloom };
}

function shoe(g, m, side) {
  const sets = new Map();
  const sole = [[-0.15, -0.18], [-0.10, -0.29], [0.10, -0.29], [0.15, -0.18], [0.14, 0.20], [0.10, 0.28], [-0.10, 0.28], [-0.14, 0.20]]
    .map(([x, z]) => [x, -0.011, z]);
  const welt = offset(sole, UP, 0.035);
  const plate = offset(spread(sole, 0.81), UP, 0.073);
  face(sets, m.edge, sole, [], DOWNWARD);
  face(sets, m.frame, plate, [], UP);
  const rad = (i, j) => mix(sole[i], sole[j], 0.5).map((v, k) => k === 1 ? 0 : v);
  joinLoops(sets, m.rubber, sole, welt, rad);
  joinLoops(sets, m.edge, welt, plate, rad);
  meshes(g, sets, false);
  for (const z of [-0.19, -0.14, 0.19, 0.23]) box(g, 0.19, 0.008, 0.018, m.recess, 0, -0.007, z, false);
  box(g, 0.126, 0.064, 0.099, m.frame, side * 0.04, 0.092, -0.173, false);
  box(g, 0.094, 0.048, 0.017, m.warm, side * 0.04, 0.093, -0.226, false);
  glow(g, '#FFF0C3', 0.20, side * 0.04, 0.092, -0.239, 0.25);
}

function tipLeg(g, m, { pivot, foot }) {
  const side = Math.sign(pivot[0]);
  const gear = leg(g, pivot);
  gear.position.set(...pivot);
  const axis = new THREE.Vector3(...foot).sub(new THREE.Vector3(...pivot)).add(new THREE.Vector3(0, 0.012, 0));
  const [fx, fy, fz] = axis.toArray();
  const down = axis.clone().normalize();
  const tucked = new THREE.Vector3(-side * 0.72, 0.31, 0.62).normalize();
  const rest = new THREE.Quaternion();
  const direction = new THREE.Spherical().setFromVector3(down);
  const folded = new THREE.Spherical().setFromVector3(tucked);
  const turn = Math.atan2(Math.sin(folded.theta - direction.theta), Math.cos(folded.theta - direction.theta));
  const moving = new THREE.Vector3();
  const root = hinge(gear, 0, 0, 0);
  const knee = [fx * 0.66, fy * 0.72, fz * 0.71];
  const ankle = [fx, fy + 0.12, fz];
  strut3(root, [0, 0, 0], knee, 0.067, m.frame);
  strut3(root, [fx * 0.07, fy * 0.09, fz * 0.08], [fx * 0.46, fy * 0.50, fz * 0.46], 0.081, m.steel);
  strut3(root, knee, ankle, 0.057, m.steel);
  strut3(root, [fx * 0.15, fy * 0.09, fz * 0.09 - 0.095], [fx * 0.71, fy * 0.72, fz * 0.72 - 0.028], 0.023, m.trim);
  for (const [point, radius] of [[[0, 0, 0], 0.095], [knee, 0.084], [ankle, 0.07]]) {
    const pin = cyl(root, radius, radius, 0.164, m.frame, ...point, 12, false);
    pin.rotation.x = Math.PI / 2;
    const cap = cyl(root, radius * 0.57, radius * 0.67, 0.018, m.trim, point[0], point[1], point[2] - 0.085, 10, false);
    cap.rotation.x = Math.PI / 2;
  }
  compact(root);
  const pad = hinge(root, fx, fy, fz);
  shoe(pad, m, side);

  const slot = hinge(g, ...pivot);
  slot.rotation.z = side * 0.16;
  box(slot, 0.39, 0.09, 0.47, m.frame, 0, 0.037, -0.025, false);
  box(slot, 0.30, 0.058, 0.40, m.recess, side * 0.018, 0.009, -0.022, false);
  for (const dz of [-0.25, 0.20]) box(slot, 0.40, 0.052, 0.040, m.edge, 0, 0.012, dz, false);
  const slotDoor = hinge(slot, -side * 0.17, -0.028, -0.02);
  box(slotDoor, 0.33, 0.034, 0.415, m.edge, side * 0.164, 0, 0, false);
  return (p) => {
    gear.visible = p < 0.997;
    const lift = between(p, 0, 0.91);
    const sweep = between(p, 0.10, 0.97);
    moving.setFromSphericalCoords(1, lerp(direction.phi, folded.phi, lift), direction.theta + turn * sweep);
    root.quaternion.setFromUnitVectors(down, moving);
    const keep = 1 - between(p, 0.30, 0.88);
    pad.quaternion.copy(root.quaternion).invert().slerp(rest, 1 - keep);
    slotDoor.rotation.z = -side * 1.61 * (1 - between(p, 0.79, 1));
  };
}

function matingHardware(g, m) {
  const { at: [x, top, z], radius } = LAYOUT.collar;
  const base = hinge(g, x, top, z);
  const sets = new Map();
  const flatLoop = (r, y) => polarLoop(32, (angle) => [r * Math.cos(angle), y, r * Math.sin(angle)]);
  const square = roundRectLoop(0, 0, 2.03, 1.91, 0.32, (a, b) => [a, -0.15, b], 6);
  const squareFoot = square.map(([a, , b]) => [1.22 * a, skinY([x + 1.22 * a, z + 1.12 * b]) - top - 0.022, 1.12 * b]);
  face(sets, m.ceramic, square, [flatLoop(radius + 0.08, -0.15)], UP);
  const out = (loop, i, j) => {
    const [a, , b] = mix(loop[i], loop[j], 0.5);
    return [a, 0, b];
  };
  joinLoops(sets, m.ceramic, squareFoot, square, (i, j) => {
    const [a, , b] = out(square, i, j);
    return [a, 1, b];
  });
  const shoulder = flatLoop(radius + 0.10, -0.15);
  joinLoops(sets, m.frame, shoulder, flatLoop(radius + 0.082, -0.055), (i, j) => out(shoulder, i, j));
  meshes(base, sets, false);

  const seal = hinge(base, 0, 0, 0);
  const lipSets = new Map();
  const outer = flatLoop(radius + 0.078, -0.006);
  const edge = flatLoop(radius + 0.088, -0.041);
  const inner = flatLoop(radius - 0.012, -0.006);
  joinLoops(lipSets, m.trim, edge, outer, (i, j) => out(outer, i, j));
  joinLoops(lipSets, m.ceramic, outer, inner, () => UP);
  joinLoops(lipSets, m.ribs, inner, flatLoop(radius + 0.018, -0.17), (i, j) => out(inner, i, j).map((n) => -n));
  joinLoops(lipSets, m.rubber, flatLoop(radius + 0.018, -0.17), flatLoop(radius + 0.037, -0.40), (i, j) => out(inner, i, j).map((n) => -n));
  meshes(seal, lipSets, false);
  for (const [bx, bz] of [[-0.92, -0.70], [-0.92, 0.70], [0.92, -0.70], [0.92, 0.70]]) {
    box(base, 0.15, 0.057, 0.14, m.rubber, bx, -0.126, bz, false);
    box(base, 0.075, 0.054, 0.20, m.steel, bx, -0.081, bz, false);
    for (const dz of [-0.04, 0.04]) {
      cyl(base, 0.022, 0.026, 0.035, m.frame, bx, -0.045, bz + dz, 8, false);
    }
  }

  const petals = [];
  for (let i = 0; i < 3; i += 1) {
    const latch = hinge(base, 0, -0.12, 0);
    latch.rotation.y = i * Math.PI * 2 / 3;
    const blade = hinge(latch, 0.65, 0, 0);
    const shape = [[-0.57, -0.12], [-0.41, -0.29], [-0.14, -0.31], [0.015, -0.16], [0.015, 0.16], [-0.14, 0.31], [-0.41, 0.29], [-0.57, 0.12]]
      .map(([a, b]) => [a, 0, b]);
    const underside = offset(shape, DOWNWARD, 0.030);
    const plate = new Map();
    face(plate, m.ceramic, shape, [], UP);
    face(plate, m.trim, underside, [], DOWNWARD);
    joinLoops(plate, m.frame, shape, underside, (j, k) => {
      const [px, , pz] = mix(shape[j], shape[k], 0.5);
      return [px + 0.31, 0, pz];
    });
    meshes(blade, plate, false);
    const hub = cyl(latch, 0.044, 0.044, 0.27, m.steel, 0.66, -0.009, 0, 10, false);
    hub.rotation.x = Math.PI / 2;
    for (const bz of [-0.075, 0.075]) {
      box(blade, 0.16, 0.027, 0.028, m.ribs, -0.047, 0.007, bz, false);
      cyl(blade, 0.016, 0.018, 0.013, m.trim, -0.107, 0.028, bz, 7, false);
    }
    if (i === 1) decal(blade, 0.30, 0.28, nasa, { x: -0.26, y: 0.005, rx: -Math.PI / 2 });
    petals.push(blade);
  }
  cyl(base, 0.096, 0.12, 0.047, m.frame, 0.64, -0.112, -0.73, 12, false);
  cyl(base, 0.059, 0.074, 0.10, m.amber, 0.64, -0.052, -0.73, 12, false);
  glow(base, '#FFD377', 0.33, 0.64, -0.016, -0.73, 0.43);
  decal(base, 0.40, 0.091, caution('DOCKING PORT'), { x: -0.39, y: -0.146, z: -0.84, rx: -Math.PI / 2 });

  return ({ state, iris = 0, gap = 0, spin = 0 } = {}) => {
    const near = state && state !== 'clear' ? 1 - between(gap, 0, 1.3) : 0;
    seal.position.y = -0.035 * (1 - near);
    seal.rotation.y = spin * (1 - near) * 0.15;
    for (const blade of petals) {
      blade.position.x = lerp(0.65, 0.78, iris);
      blade.rotation.z = 1.46 * iris;
    }
  };
}

function paintExterior(g, m) {
  for (const side of BOTH) {
    for (const [z, x, words] of [[6.24, 0.52, 'NO STEP'], [-3.52, 1.82, 'RESCUE'], [-7.04, 1.23, 'SERVICE']]) {
      upperDecal(g, side * x, z, 0.38, 0.12, caution(words));
    }
    const x = side * 4.75;
    const z = -8.97;
    const y = bandHeight(x, z, side);
    const axis = faceNormal([[x, y, z], [x + 0.1, bandHeight(x + 0.1, z, side), z], [x, bandHeight(x, z + 0.1, side), z + 0.1]]);
    const checker = onSurface(g, x, y + 0.027, z, axis);
    decal(checker, 0.83, 0.81, (pen, w, h) => {
      for (let j = 0; j < 2; j += 1) {
        for (let i = 0; i < 2; i += 1) {
          pen.fillStyle = i === j ? '#D7D1BF' : '#343838';
          pen.fillRect(i * w / 2, j * h / 2, w / 2, h / 2);
        }
      }
    });
    const navAt = section(wingSection(-8.6), side)[3];
    box(g, 0.12, 0.056, 0.21, m.rubber, navAt[0] - side * 0.072, navAt[1] + 0.003, navAt[2], false);
    box(g, 0.09, 0.045, 0.16, basic(side < 0 ? '#8ECBB9' : '#D87D66'), navAt[0] - side * 0.064, navAt[1] + 0.024, navAt[2], false);
  }
}

// The ribbed service band on top gives way to longitudinal pale panels at the stern.
function aftPanels(g, m) {
  const mark = (ribs) => (pen, w, h) => {
    pen.fillStyle = ribs ? '#383C3B' : '#B3B1A7';
    pen.fillRect(0, 0, w, h);
    const count = ribs ? 22 : 14;
    for (let i = 0; i < count; i += 1) {
      const x = i * w / count;
      pen.fillStyle = ribs ? '#232727' : '#797D78';
      pen.fillRect(x, 0, 1.4, h);
      pen.fillStyle = ribs ? '#60635E' : '#D2CFC1';
      pen.fillRect(x + 2, 3, 1, h - 6);
    }
  };
  for (const side of BOTH) {
    upperDecal(g, side * 1.42, -9.69, 2.75, 0.49, mark(true));
    upperDecal(g, side * 1.42, -10.23, 2.75, 0.49, mark(false));
    const sets = new Map();
    const a = section(wingSection(-10.53), side);
    const b = section(wingSection(-9.52), side);
    for (let i = 0; i < 4; i += 1) {
      const mark = i % 2 ? m.wrap : m.edge;
      const low = 0.15 + i * 0.18;
      const high = low + 0.18;
      const patch = [mix(a[4], a[5], low), mix(a[4], a[5], high), mix(b[4], b[5], high), mix(b[4], b[5], low)];
      quadFace(sets, mark, ...offset(patch, [side, -0.9, 0], 0.016), [side, -1, 0]);
    }
    meshes(g, sets, false);
  }
}

function hullArea(parent, name) {
  const group = new THREE.Group();
  group.name = name;
  parent.add(group);
  return group;
}

export function build(g) {
  const m = exteriorMaterials();
  const exterior = hullArea(g, 'ranger-exterior');
  const propulsion = hullArea(g, 'ranger-propulsion');
  const entry = hullArea(g, 'ranger-stern-entry');
  const landing = hullArea(g, 'ranger-landing-gear');
  const dock = hullArea(g, 'ranger-dorsal-mate');

  wingSkins(exterior, m);
  for (const side of BOTH) serviceDials(exterior, m, side);
  paintExterior(exterior, m);
  aftPanels(exterior, m);
  const bays = hullArea(propulsion, 'ranger-engine-bays');
  const mouths = LAYOUT.engines.map((engine) => mainBay(bays, m, engine));
  const shots = compact(bays);
  for (const shot of shots) shot.receiveShadow = true;
  sternCap(exterior, m, mouths);
  for (const mesh of compact(exterior)) {
    mesh.castShadow = mesh.material.alphaTest === 0;
    mesh.receiveShadow = true;
  }
  const jets = lobeFittings(propulsion, m);
  const flames = LAYOUT.engines.map((engine) => mainFlame(propulsion, engine));
  const sternHatch = sternEntry(entry, m);
  const legs = LAYOUT.gear.map((anchor) => tipLeg(landing, m, anchor));
  const poseGear = (p) => { for (const pose of legs) pose(p); };
  const poseDock = matingHardware(dock, m);
  const parts = { sternHatch, poseGear, poseDock, jets, flames, state: { jets: -1, mains: -1 } };
  poseGear(0);
  poseDock();
  engines(parts);
  return parts;
}
