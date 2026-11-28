// Serenity's exterior in hull metres, nose toward +z and port toward +x.
import { THREE, basic, std, glow, canvasTex } from '../../../storyboard/rig.js';
import { hinge, leg } from '../stock.js';
import { hash } from './kit.js';
import {
  BODY, NECK, HEAD, REAR, rim, ringAt, halfAt, topAt, hullHalf, SILL, DOOR, RAMP,
  rampY, swingOf, runOf, WINDOWS, onHead, SEAT, REST, DRIVE, GLASS, CANOPY, onSkin, windscreenAt, GLASS_ANGLES, GLASS_STATIONS,
} from './lines.js';
import { build as buildRamp, lower } from './ramp.js';

export { BODY, NECK, HEAD, REAR, REAR as BULB, rim, ringAt, halfAt, topAt, hullHalf, SILL, DOOR, RAMP, rampY, swingOf, runOf, lower, WINDOWS, onHead, SEAT };

export const PAINT = { hull: '#a7abaf', plate: '#868c8f', dark: '#3d4144', rough: 0.54, metal: 0.24 };
export const ACCENT = '#8C4D3D';

const TAU = Math.PI * 2;
const MID = Math.PI / 2;
const TILE = 5.5;
const SIDES = [-1, 1];
const TONE = Object.fromEntries(Object.entries({
  silver: '#c1c5c6',
  base: '#a5a9ab',
  plate: '#969b9d',
  patch: '#828584',
  iron: '#646361',
  belly: '#756f67',
  dark: '#2a2e31',
  duct: '#434a50',
  rust: '#8b564a',
  brass: '#aa9473',
  glass: '#3b4e5b',
  lamp: '#ffdfad',
  orange: '#ff863e',
  white: '#ffffff',
}).map(([key, color]) => [key, new THREE.Color(color)]));
const clamp = (v) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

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

// Where a shape is put: at a point, turned by Euler angles, scaled.
const placed = (at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1]) => new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...scale));
const UP = new THREE.Vector3(0, 1, 0);

// A box, and a round or square bar from a to b (`sides` 4 for a square one).
const cube = (into, colour, w, h, d, at, turn = [0, 0, 0]) => put(into, new THREE.BoxGeometry(w, h, d), colour, placed(at, turn));
function bar(into, colour, a, b, r, sides = 6, ends = false, r1 = r) {
  const from = new THREE.Vector3(...a);
  const way = new THREE.Vector3(...b).sub(from);
  const long = way.length();
  if (long < 1e-6) return;
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, way.clone().normalize());
  const matrix = new THREE.Matrix4().compose(from.clone().addScaledVector(way, 0.5), turn, new THREE.Vector3(1, 1, 1));
  put(into, new THREE.CylinderGeometry(r1, r, long, sides, 1, !ends), colour, matrix);
}
// A bar through points in turn.
function bars(into, colour, points, r, sides = 4) {
  for (let i = 0; i + 1 < points.length; i += 1) bar(into, colour, points[i], points[i + 1], r, sides);
}

///////////////
// On the skin
///////////////

const vector = (point) => new THREE.Vector3(...point);
const quad = (into, [a, b, c, d], color, uv = null) => {
  tri(into, a, b, c, color, uv && [uv[0], uv[1], uv[2]]);
  tri(into, a, c, d, color, uv && [uv[0], uv[2], uv[3]]);
};
const rectUV = [[0, 0], [1, 0], [1, 1], [0, 1]];
const point = (rings, a, z, out = 0) => vector(onSkin(rings, a, z, out));
const angle = (side, a) => side > 0 ? a : Math.PI - a;
const range = (side, a, b) => [angle(side, a), angle(side, b)].sort((x, y) => x - y);
const ordered = (values) => [...new Set(values.map((n) => Math.round(n * 1e6) / 1e6))].sort((a, b) => a - b);
const circle = (n) => Array.from({ length: n + 1 }, (_, i) => TAU * i / n);
const includes = (n, [a, b]) => n > a && n < b;

function shade(i, a) {
  const tones = [TONE.base, TONE.silver, TONE.base, TONE.plate, TONE.iron, TONE.patch];
  const color = Math.sin(a) < -0.52 ? TONE.belly : tones[Math.floor(hash(i) * tones.length)];
  return color.clone().lerp(TONE.plate, 0.43).multiplyScalar(0.91 + 0.12 * hash(i + 27));
}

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

function facing(points, normal) {
  const [a, b, c] = points;
  return b.clone().sub(a).cross(c.clone().sub(a)).dot(normal) >= 0 ? points : [...points].reverse();
}

function face(into, points, normal, color) {
  const [a, ...edge] = facing(points, normal);
  for (let i = 0; i + 1 < edge.length; i += 1) tri(into, a, edge[i], edge[i + 1], color);
}

function bezel(into, outer, inner, normal, color) {
  const a = facing(outer, normal);
  const b = facing(inner, normal);
  for (let i = 0; i < a.length; i += 1) {
    const j = (i + 1) % a.length;
    quad(into, [a[i], a[j], b[j], b[i]], color);
  }
}

function inset(points, scale, offset) {
  const center = points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);
  return points.map((p) => center.clone().lerp(p, scale).add(offset));
}

function armor(into, corners, direction, height, color, topColor = color) {
  const normal = vector(direction);
  const raised = inset(corners.map(vector), 0.86, normal.clone().multiplyScalar(height));
  bezel(into, corners.map(vector), raised, normal, color);
  face(into, raised, normal, topColor);
}

function spindle(into, x, y, rings, n, colors) {
  const points = rings.map(([z, r]) => circle(n).map((a) => vector([x + r * Math.cos(a), y + r * Math.sin(a), z])));
  for (let j = 0; j + 1 < rings.length; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const u0 = 3 * i / n;
      const u1 = 3 * (i + 1) / n;
      const v0 = rings[j][0] / TILE;
      const v1 = rings[j + 1][0] / TILE;
      quad(into, [points[j][i], points[j][i + 1], points[j + 1][i + 1], points[j + 1][i]], colors(j, i), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    }
  }
}

function roundLamp(hardware, lamps, from, direction, r, color = TONE.lamp) {
  const p = vector(from);
  const n = vector(direction).normalize();
  const at = (d) => p.clone().addScaledVector(n, d);
  bar(hardware, TONE.iron, p.toArray(), at(0.095).toArray(), r * 1.32, 8, false, r * 1.13);
  const orientation = new THREE.Matrix4().lookAt(n, new THREE.Vector3(), Math.abs(n.y) > 0.95 ? vector([0, 0, 1]) : UP);
  orientation.setPosition(at(0.097));
  put(lamps, new THREE.CircleGeometry(r, 8), color, orientation);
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

function instruments(pen, w, h) {
  const tint = pen.createLinearGradient(0, 0, w, h);
  tint.addColorStop(0, '#4c5961');
  tint.addColorStop(0.45, '#242e37');
  tint.addColorStop(1, '#161f26');
  pen.fillStyle = tint;
  pen.fillRect(0, 0, w, h);
  const reflection = pen.createLinearGradient(0, 0, w, h * 0.62);
  reflection.addColorStop(0, '#a2afb25e');
  reflection.addColorStop(0.50, '#677c8c0c');
  reflection.addColorStop(1, '#52677432');
  pen.fillStyle = reflection;
  pen.fillRect(0, 0, w, h);
  for (const [x, y] of [[0.25, 0.84], [0.27, 0.85], [0.39, 0.83], [0.81, 0.74]]) {
    pen.fillStyle = '#ba8f58a3';
    pen.fillRect(w * x, h * y, 3.5, 2);
  }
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


function bins() {
  return { plate: heap(), hardware: heap(), glass: heap(), lamp: heap() };
}

function hullTiles(into, sample, angles, zs, seed, openings = []) {
  tiles(into, sample, angles, zs, (j, i, a) => shade(seed + 7 * j + 27 * i, a),
    (a, z) => openings.some((hole) => includes(a, hole.a) && includes(z, hole.z)));
}

function windowFrame(heaps, sample, a, z, out = 0.05) {
  const uv = (u, v) => [(u - a[0]) / (a[1] - a[0]), (v - z[0]) / (z[1] - z[0])];
  patch(heaps.glass, sample, a, z, TONE.white, 2, 2, uv);
  for (const u of a) patch(heaps.plate, (angle, station) => sample(angle, station, out), [u - 0.019, u + 0.019], z, TONE.iron, 1, 2);
  for (const v of z) patch(heaps.plate, (angle, station) => sample(angle, station, out), a, [v - 0.047, v + 0.047], TONE.patch, 2);
}

// Below the glass a chine carries the cheek into the full length of the chin.
function headSurface(a, z, out = 0) {
  const v = vector(windscreenAt(a, z, out));
  const below = Math.max(0, -Math.sin(a));
  const reach = clamp((z - 9.1) / 2.0) * clamp((14 - z) / 0.46);
  const chine = clamp((below - 0.09) / 0.18);
  v.x += Math.sign(v.x) * reach * chine * (0.16 - 0.49 * clamp((below - 0.27) / 0.66));
  v.y -= 0.14 * reach * chine * below;
  return v;
}

const neckSurface = (a, z, out) => point(NECK, a, z, out);

function headAndNeck(heaps) {
  const { plate, hardware, lamp } = heaps;
  const headZ = HEAD.map(([z]) => z);
  const chineAngles = [Math.PI + 0.29, Math.PI + 0.72, TAU - 0.72, TAU - 0.29];
  const headAngles = ordered([...circle(12).filter((a) => !GLASS.panes.some((pane) => includes(a, pane.a))), ...GLASS_ANGLES, ...chineAngles]);
  const stations = ordered([...headZ, ...GLASS_STATIONS]);
  tiles(plate, headSurface, headAngles, stations, (j, i, a) => {
    const sin = Math.sin(a);
    const z = stations[j];
    if (z >= 10 && z < 13.85 && sin < -0.09 && sin > -0.29) return TONE.patch;
    if (z >= 10 && z < 13.85 && sin <= -0.29 && sin > -0.68) return TONE.iron;
    if (z >= 10 && z < 11.8 && sin >= 0.1 && sin < 0.76) return TONE.patch;
    return shade(12 + 7 * j + 27 * i, a);
  }, (a, z) => GLASS.panes.some((pane) => includes(a, pane.a) && includes(z, pane.z)));
  face(plate, headAngles.slice(0, -1).map((a) => headSurface(a, 14)), vector([0, 0, 1]), TONE.plate);
  for (const pane of GLASS.panes) {
    const sample = (a, z, out = -0.008) => vector(windscreenAt(a, z, out));
    windowFrame(heaps, sample, pane.a, pane.z, 0.023);
  }

  const neckAngles = ordered([...circle(12), ...CANOPY.a]);
  const neckZ = ordered([...NECK.map(([z]) => z), 3.4, 6.9]);
  hullTiles(plate, neckSurface, neckAngles, neckZ, 55, [CANOPY]);
  face(plate, neckAngles.slice(0, -1).map((a) => neckSurface(a, 0.6)), vector([0, 0, -1]), TONE.plate);
  for (const zs of [[3.4, 4.52], [4.52, 5.72], [5.72, 6.9]]) {
    windowFrame(heaps, (a, z, out = -0.025) => neckSurface(a, z, out), CANOPY.a, zs, 0.027);
  }
  for (const side of SIDES) {
    const cheek = [[-0.29, 10.12], [-0.14, 10.54], [-0.19, 12.59], [-0.25, 13.48], [-0.59, 12.50], [-0.62, 11.12]];
    armor(plate, cheek.map(([a, z]) => headSurface(angle(side, a), z, 0.032).toArray()),
      [side * 0.83, -0.47, 0.08], 0.088, TONE.duct, TONE.patch);
    for (const sample of [headSurface, neckSurface]) {
      const z = sample === headSurface ? [10.1, 11.55, 12.82] : [3.0, 4.45, 6.05];
      for (const station of z) {
        const p = sample(angle(side, -0.55), station, 0.035).toArray();
        roundLamp(hardware, lamp, p, [side * 0.55, -0.53, 0.65], station > 10 ? 0.09 : 0.064);
      }
    }
    const topBand = range(side, 0.82, 0.97);
    patch(plate, (a, z) => neckSurface(a, z, 0.055), topBand, [4.75, 7.05], TONE.rust, 1, 2);
    bars(hardware, TONE.iron, [3.2, 4.45, 5.25, 6.5, 7.3].map((z) => neckSurface(angle(side, 0.53), z, 0.07).toArray()), 0.038);
    for (const [z, a, r] of [[3.28, 0.16, 0.13], [3.69, 0.16, 0.12], [10.42, -0.17, 0.29]]) {
      const p = (z > 8 ? headSurface : neckSurface)(angle(side, a), z, 0.005).toArray();
      bar(hardware, TONE.patch, p, [p[0] + side * 0.11, p[1], p[2]], r, 7, false, r * 0.86);
      bar(hardware, TONE.dark, [p[0] + side * 0.1, p[1], p[2]], [p[0] + side * 0.119, p[1], p[2]], r * 0.62, 7, true);
    }
    const neckCheek = [[1.50, 5.42, 7.06], [1.97, 6.20, 6.99], [2.27, 5.97, 4.53], [2.20, 5.23, 3.97], [1.68, 4.70, 4.77]];
    armor(plate, neckCheek.map(([x, y, z]) => [side * x, y, z]), [side, -0.22, 0], 0.12, TONE.duct, TONE.patch);
    const neckPane = [[0.48, 6.63], [0.37, 6.15], [0.43, 4.72], [0.15, 4.80], [0.09, 5.83]];
    panel(heaps, neckPane.map(([a, z]) => neckSurface(angle(side, a), z, 0.12).toArray()), [side, 0.22, 0]);
    patch(plate, (a, z) => neckSurface(a, z, 0.045), range(side, -1.20, -0.99), [4.27, 7.49], TONE.iron, 1, 4);
  }

  // The first chine continues across the nose as an inset chin, with a hatch and paired lamps.
  armor(plate, [[-0.52, 5.78, 13.88], [0.52, 5.78, 13.88], [0.94, 5.79, 13.38], [0.54, 5.69, 13.04], [-0.54, 5.69, 13.04], [-0.94, 5.79, 13.38]], [0, -0.82, 0.57], 0.11, TONE.duct, TONE.iron);
  for (const side of SIDES) roundLamp(hardware, lamp, [side * 0.46, 5.69, 13.76], [side * 0.19, -0.23, 1], 0.089);
  armor(plate, [[-0.22, 5.88, 13.98], [0.22, 5.88, 13.98], [0.20, 5.70, 13.58], [-0.20, 5.70, 13.58]], [0, -0.58, 0.82], 0.02, TONE.duct, TONE.iron);

  for (const [z, w, y] of [[8.8, 0.45, 8.95], [9.28, 0.32, 8.98], [9.75, 0.26, 8.97]]) {
    cube(plate, TONE.plate, w * 2, 0.11, 0.46, [0, y, z]);
    for (const side of SIDES) bar(hardware, TONE.iron, [side * w, y, z + 0.22], [side * (w + 0.12), y + 0.2, z - 0.33], 0.024, 5);
  }
  bar(hardware, TONE.duct, [-0.31, 9.0, 8.74], [-0.31, 9.27, 8.57], 0.035, 6, true);
}

function panel(heaps, coords, direction) {
  const normal = vector(direction);
  const outer = coords.map(vector);
  const inner = inset(outer, 0.88, new THREE.Vector3());
  const glass = inset(inner, 0.96, normal.clone().multiplyScalar(-0.032));
  bezel(heaps.plate, outer, inner, normal, TONE.silver);
  bezel(heaps.hardware, inner, glass, normal, TONE.iron);
  const vertices = facing(glass, normal);
  const z = vertices.map((v) => v.z);
  const y = vertices.map((v) => v.y);
  const min = (ns) => Math.min(...ns);
  const span = (ns) => Math.max(...ns) - min(ns);
  const uv = vertices.map((v) => [(v.z - min(z)) / span(z), (v.y - min(y)) / span(y)]);
  for (let i = 1; i < vertices.length - 1; i += 1) {
    tri(heaps.glass, vertices[0], vertices[i], vertices[i + 1], TONE.white, [uv[0], uv[i], uv[i + 1]]);
  }
}

// Broad forward shoulder, open gill belt, and the deep cargo armor below. The sill stays on
// the room transform. The dome's swept brow is separated from the roof of the central neck.
const CARGO = [
  [-4.6, 3.25, 2.90, 2.38, 2.47, 3.0, 3.5],
  [-3.45, 3.38, 3.35, 2.53, 2.83, 2.8, 3.4],
  [-1.7, 3.39, 3.48, 2.52, 2.98, 2.8, 3.6],
  [0.5, 3.40, 3.5, 2.45, 3.04, 2.7, 3.7],
  [2.35, 3.42, 3.38, 2.25, 3.01, 2.7, 3.5],
  [3.5, 3.40, 2.66, 2.2, 2.99, 2.8, 4.0],
];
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
function cargoSurface(a, z, out) {
  const p = point(CARGO, a, z, out);
  p.z -= Math.max(0, Math.abs(p.x) - DOOR.half) * 0.29 * clamp((z - 2.35) / 1.15);
  return p;
}
const DOME_WINDOW = { a: [0.19, 0.68], z: [-3.66, -0.84] };
function domeSurface(a, z, out) {
  const slope = Math.sin(Math.PI * clamp((z + 4.48) / 5));
  return point(SHOULDERS, a, z + slope * (z + 2.25) * 0.28 * Math.max(0, Math.sin(a)), out);
}

function cargoDoor(heaps) {
  const { plate, hardware, lamp } = heaps;
  const { half, high } = DOOR;
  const [, y, z] = SILL;
  const front = circle(16).slice(0, -1).map((a) => cargoSurface(a, z));
  const outline = new THREE.Shape(front.map((p) => new THREE.Vector2(p.x, p.y)));
  const opening = [[-half, y], [half, y], [half, y + high], [-half, y + high]];
  outline.holes.push(new THREE.Path(opening.map(([x0, y0]) => new THREE.Vector2(x0, y0))));
  const bulkhead = new THREE.ShapeGeometry(outline);
  const skin = bulkhead.attributes.position;
  for (let i = 0; i < skin.count; i += 1) {
    const setback = Math.max(0, Math.abs(skin.getX(i)) - half) * 0.29;
    skin.setZ(i, -setback);
  }
  bulkhead.computeVertexNormals();
  put(plate, bulkhead, TONE.iron, placed([0, 0, z]));
  // The recessed return is open down its center for the portal and ramp.
  for (const side of SIDES) {
    const x = side * (half + 0.14);
    cube(hardware, TONE.duct, 0.23, high + 0.16, 0.42, [x, y + high / 2, z + 0.09]);
    cube(plate, TONE.patch, 0.12, high + 0.16, 0.23, [x + side * 0.085, y + high / 2, z + 0.20]);
    cube(hardware, TONE.dark, 0.53, 1.81, 0.065, [side * 2.08, y + 0.91, z - 0.11], [0, side * 0.26, 0]);
    for (let i = 0; i < 5; i += 1) cube(hardware, TONE.iron, 0.44, 0.085, 0.13, [side * 2.08, 1.22 + i * 0.28, z - 0.035], [0.33, side * 0.26, 0]);
    armor(plate, [[1.60, 0.81, z], [2.06, 0.62, z - 0.12], [2.38, 1.37, z - 0.26],
      [1.83, 2.63, z - 0.09], [1.62, 2.41, z]].map(([u, v, w]) => [side * u, v, w]),
    [side * 0.30, 0, 1], 0.28, TONE.duct, TONE.patch);
    armor(plate, [[1.63, 3.32, z + 0.07], [2.52, 3.93, z + 0.04], [2.67, 3.11, z + 0.03],
      [2.31, 2.58, z + 0.04], [1.65, 2.75, z + 0.05]].map(([x, a, b]) => [side * x, a, b]),
    [side * 0.22, 0.1, 1], 0.19, TONE.duct, TONE.plate);
    roundLamp(hardware, lamp, [x + side * 0.04, y + high - 0.31, z + 0.31], [0, 0, 1], 0.074);
  }
  cube(plate, TONE.plate, 3.55, 0.29, 0.38, [0, y + high + 0.15, z + 0.025]);
  cube(hardware, TONE.duct, 3.34, 0.047, 0.22, [0, y + high + 0.036, z + 0.205]);
  for (const x of [-1.20, -0.92, 0.92, 1.20]) cube(plate, TONE.brass, 0.15, 0.062, 0.015, [x, y + high + 0.14, z + 0.223], [0, 0, -0.45]);
}

// Each shuttle's casing covers the cabin outside the catwalk wall. Its tapered nose and its
// long narrow window are set into the shoulder rather than hung in a separate box.
const SHUTTLE = [
  [-0.63, 4.54, 0.77, 0.59, 0.57, 3.1],
  [0.02, 4.48, 1.15, 0.93, 0.79, 3.0],
  [1.48, 4.46, 1.20, 0.91, 0.78, 2.85],
  [2.41, 4.43, 1.06, 0.78, 0.64, 2.7],
  [2.99, 4.41, 0.41, 0.32, 0.30, 2.4],
];
function shuttleShell(heaps, side) {
  const a = range(side, 0.19, 0.59);
  const z = [1.54, 2.42];
  const sample = (u, v, out = 0) => point(SHUTTLE, u, v, out).add(vector([side * 3.37, 0, 0]));
  const angles = ordered([0, MID, Math.PI, 3 * MID, TAU, ...a]);
  const stations = ordered([...SHUTTLE.map(([v]) => v), ...z]);
  hullTiles(heaps.plate, sample, angles, stations, 490, [{ a, z }]);
  windowFrame(heaps, sample, a, z, 0.025);
  face(heaps.plate, angles.slice(0, -1).map((u) => sample(u, 2.99)), vector([0, 0, 1]), TONE.plate);
  face(heaps.hardware, angles.slice(0, -1).map((u) => sample(u, -0.63)), vector([0, 0, -1]), TONE.duct);
}

function shoulders(heaps) {
  const { plate, hardware, lamp } = heaps;
  const shoulderZ = SHOULDERS.map(([z]) => z);
  hullTiles(plate, cargoSurface, circle(16), CARGO.map(([z]) => z), 371);
  const af = [0, 0.22, 0.45, 0.69, 0.94, 1.20, MID];
  const glazed = SIDES.map((side) => ({ a: range(side, ...DOME_WINDOW.a), z: DOME_WINDOW.z }));
  const upper = ordered([...af, ...af.map((a) => Math.PI - a), ...glazed.flatMap(({ a }) => a)])
    .filter((a) => a >= 0 && a <= Math.PI + 1e-6);
  tiles(plate, domeSurface, upper, shoulderZ, (j, i, a) => shade(189 + 7 * Math.floor(j / 2) + 27 * Math.floor(i / 2), a).lerp(TONE.plate, 0.45),
    (a, z) => glazed.some((hole) => includes(a, hole.a) && includes(z, hole.z)));
  const bottom = circle(12).filter((a) => a >= Math.PI);
  tiles(hardware, (a, z) => domeSurface(a, z, -0.06), bottom, shoulderZ, () => TONE.duct);

  // Skirt lip, dark stepped machinery and the high trapezoidal shoulder windows.
  for (const side of SIDES) {
    const sideLow = range(side, 0.008, 0.17);
    patch(plate, (a, z) => domeSurface(a, z, 0.25), sideLow, [-4.28, 2.5], TONE.patch, 1, 6);
    for (const [z0, z1] of [[-3.66,-2.42], [-2.42,-0.84], [-0.84,0.52], [0.52,1.56], [1.56,2.72]]) {
      const band = [[0.016,z0],[0.16,z0 + 0.06],[0.13,z1 - 0.06],[0.011,z1 - 0.10]];
      armor(plate, band.map(([a,z]) => domeSurface(angle(side, a), z, 0.10).toArray()), [side, -0.32, 0], 0.30, TONE.duct, TONE.patch);
    }
    const profile = [[3.56, 5.34, 1.35], [3.87, 5.20, -0.15], [3.80, 5.12, -2.98], [3.19, 4.65, -3.89], [3.47, 4.46, -1.78], [3.38, 4.48, 0.74]];
    const points = profile.map(([x, y, z]) => vector([side * x, y, z]));
    const normal = vector([side, 0, 0]);
    const cavity = inset(points, 0.90, vector([-side * 0.13, 0, 0]));
    bezel(plate, points, cavity, normal, TONE.patch);
    face(hardware, cavity, normal, TONE.dark);
    for (const z of [-3.14, -2.64, -2.14, -1.64, -1.14, -0.64, -0.14, 0.36, 0.86]) {
      const x = Math.min(3.65, halfAt(ringAt(CARGO, z), 5.05) + 0.47);
      cube(hardware, TONE.iron, 0.34, 0.60, 0.13, [side * x, 4.94, z], [0.18, side * 0.18, side * -0.30]);
    }
    for (const [h, z0, z1] of [[4.73, -3.52, 0.86], [5.04, -3.24, 1.05]]) bar(hardware, TONE.patch, [side * 3.32, h, z0], [side * 3.48, h + 0.03, z1], 0.05, 4);
    const [lo, hi] = DOME_WINDOW.a;
    const [aft, fore] = DOME_WINDOW.z;
    const boundary = [[hi - 0.13, aft], [hi, -2.42], [hi, fore], [lo + 0.05, fore], [lo, -2.42], [lo, aft]];
    const frame = boundary.map(([a, z]) => domeSurface(angle(side, a), z, 0.055));
    const toward = vector([side * 0.82, 0.54, 0]);
    const insetFrame = inset(frame, 0.87, toward.clone().multiplyScalar(-0.025));
    const glass = inset(insetFrame, 0.88, toward.clone().multiplyScalar(-0.23));
    const opening = [[hi, aft], [hi, -2.42], [hi, fore], [lo, fore], [lo, -2.42], [lo, aft]]
      .map(([a, z]) => domeSurface(angle(side, a), z, 0.051));
    bezel(plate, opening, frame, toward, TONE.patch);
    bezel(plate, frame, insetFrame, toward, TONE.silver);
    bezel(hardware, insetFrame, glass, toward, TONE.duct);
    for (const corners of [[0, 1, 4, 5], [1, 2, 3, 4]]) {
      quad(heaps.glass, facing(corners.map((i) => glass[i]), toward), TONE.white, rectUV);
    }
    const seam = [glass[1].clone(), glass[4].clone()];
    bar(hardware, TONE.iron, ...seam.map((p) => p.addScaledVector(toward, 0.022).toArray()), 0.034, 4);

    shuttleShell(heaps, side);
    const armorSide = [[2.5, 3.90, 3.49], [3.41, 3.71, 1.93], [3.54, 3.37, -1.85], [3.14, 1.51, -3.30], [2.73, 1.09, 2.69], [2.42, 2.38, 3.49]];
    armor(plate, armorSide.map(([x, y, z]) => [side * x, y, z]), [side, 0, 0.08], 0.18, TONE.duct, TONE.plate);
    for (const z of [-3.0, 1.73]) {
      const a = angle(side, -0.4);
      const p = cargoSurface(a, z, 0.06);
      roundLamp(hardware, lamp, p.toArray(), [side, -0.27, 0.2], 0.075);
    }
  }

  // Panel laps follow the crown, with small inset latches and a single white crown lamp.
  for (const [a0, a1, z0, z1] of [[0.78, 1.46, -3.48, -1.06], [1.57, 2.31, -3.49, -1.13], [0.88, 1.63, -0.78, 1.31], [1.69, 2.32, -0.65, 1.21]]) {
    const lap = (a, z, out) => {
      const across = (a - a0) / (a1 - a0);
      const along = (z - z0) / (z1 - z0);
      return domeSurface(a + 0.05 * along, z + 0.24 * (1 - across) * (1 - 2 * along), out);
    };
    patch(plate, (a, z) => lap(a, z, 0.094), [a0, a1], [z0, z1], TONE.plate, 3, 3);
    patch(plate, (a, z) => lap(a, z, 0.096), [a0, a1], [z0, z0 + 0.072], TONE.iron, 3);
  }
  for (const [z, lo, hi] of [[-4.18, 0.68, 2.42], [-3.55, 0.80, 2.52], [-2.38, 0.67, 2.49], [-0.83, 0.76, 2.40], [1.53, 0.84, 2.28]]) {
    patch(plate, (a, v) => domeSurface(a, v, 0.052), [lo, hi], [z - 0.085, z + 0.11], TONE.patch, 6);
    patch(plate, (a, v) => domeSurface(a, v, 0.061), [lo, hi], [z + 0.09, z + 0.115], TONE.silver, 6);
  }
  for (const [a, z] of [[1.08,-3.57],[1.82,-3.68],[0.68,-2.57],[1.34,-2.16],[2.11,-1.73],[0.78,-0.69],[2.27,0.37],[1.86,1.05]]) {
    patch(plate, (u, v) => domeSurface(u, v, 0.049), [a - 0.066, a + 0.066], [z - 0.14, z + 0.16], TONE.silver);
    patch(hardware, (u, v) => domeSurface(u, v, 0.053), [a - 0.047, a + 0.047], [z - 0.10, z + 0.10], TONE.duct);
  }
  roundLamp(hardware, lamp, domeSurface(MID, -1.85, 0.025).toArray(), [0, 1, 0.24], 0.126, TONE.white);

  // Ventral cargo armor hatches and intersecting frame are readable in the nose-up view.
  for (const x of [-0.76, 0.76]) {
    cube(plate, TONE.iron, 1.45, 0.09, 5.7, [x, 0.393, -0.23]);
    cube(plate, TONE.plate, 1.33, 0.06, 5.58, [x, 0.36, -0.23]);
    for (const z of [-1.9, -0.18, 1.53]) {
      cube(plate, TONE.patch, 1.31, 0.038, 0.104, [x, 0.32, z]);
      for (const side of SIDES) cube(plate, TONE.iron, 0.076, 0.037, 1.89, [x, 0.325, z], [0, side * 0.73, 0]);
    }
    for (const z of [-2.65, 2.21]) cube(hardware, TONE.iron, 0.42, 0.075, 0.24, [x, 0.31, z]);
  }
  cargoDoor(heaps);
}

const PIVOT = [6.86, 3.22, 0.40];
const POD_Y = -0.92;
const POD_PROFILE = [
  [-2.65, 0.62], [-2.65, 0.78], [-2.50, 0.92], [-2.25, 1.12],
  [-2.09, 1.19], [-1.92, 1.19], [-1.87, 1.08], [-1.72, 1.16],
  [-1.55, 1.30], [-1.36, 1.31], [-1.27, 1.22],
  [-0.99, 1.44], [-0.40, 1.45], [-0.35, 1.40], [-0.29, 1.45],
  [0.89, 1.43], [0.94, 1.37], [1.04, 1.43], [2.02, 1.36],
  [2.62, 1.21], [3.02, 1.04], [3.31, 0.92], [3.45, 0.82],
  [3.43, 0.73], [3.30, 0.70], [3.14, 0.70], [3.11, 0.61], [2.93, 0.60],
];

function pylon(heaps, side) {
  const { plate, hardware } = heaps;
  const shape = [[3.06, 3.18, 1.71], [4.34, 3.24, 1.35], [5.52, 3.39, 1.05],
    [5.53, 3.36, -0.33], [4.32, 3.27, -0.81], [3.08, 3.20, -1.12]];
  armor(plate, shape.map(([x, y, z]) => [side * x, y, z]), [0, 1, 0], 0.39, TONE.iron, TONE.plate);
  armor(plate, shape.map(([x, y, z]) => [side * x, y - 0.42, z]), [0, -1, 0], 0.24, TONE.duct, TONE.iron);
  cube(hardware, TONE.iron, 2.12, 0.49, 0.8, [side * 4.14, 3.05, 0.38]);
  bar(hardware, TONE.duct, [side * 4.94, 2.37, 0.68], [side * 5.45, 3.21, 0.40], 0.15, 7, true);
  for (const z of [-0.22, 0.91]) {
    bar(hardware, TONE.iron, [side * 3.30, 2.85, z], [side * 5.38, 2.90, z], 0.085, 6);
    bar(plate, TONE.patch, [side * 4.62, 2.91, z], [side * 5.23, 3.02, z], 0.12, 7);
  }
  for (const x of [3.69, 4.02, 4.35, 4.68]) {
    cube(hardware, TONE.duct, 0.11, 0.048, 0.64, [side * x, 3.61, 0.35], [0, 0.04, 0]);
  }
  bar(plate, TONE.patch, [side * 5.19, PIVOT[1], PIVOT[2]], [side * 5.68, PIVOT[1], PIVOT[2]], 0.50, 12, true, 0.39);
}

function pod(parent, side, materials) {
  const [x, y, z] = PIVOT;
  const turn = hinge(parent, side * x, y, z);
  turn.name = side > 0 ? 'serenity-pod-port' : 'serenity-pod-starboard';
  const shell = hinge(turn, 0, 0, 0);
  const heaps = bins();
  const { plate, hardware, lamp } = heaps;
  const podSegments = 16;
  spindle(plate, 0, POD_Y, POD_PROFILE, podSegments, (j, i) => {
    if ([4, 6, 8, 9, 12, 16, 23, 24, 26].includes(j)) return TONE.duct;
    return shade(111 + j * 13 + Math.floor(i / 3) * 17, i * TAU / podSegments);
  });

  // Behind the doubled intake lip, the grid has a darker set of vanes and a bearing at its center.
  for (const off of [-0.40, -0.20, 0, 0.20, 0.40]) {
    const w = 2 * Math.sqrt(0.695 ** 2 - off ** 2);
    cube(hardware, TONE.iron, w, 0.041, 0.065, [0, POD_Y + off, 3.20]);
    cube(hardware, TONE.patch, 0.035, w, 0.045, [off, POD_Y, 3.22]);
  }
  put(hardware, new THREE.CircleGeometry(0.64, 18), TONE.dark, placed([0, POD_Y, 2.945]));
  for (let i = 0; i < 7; i += 1) {
    const a = TAU * i / 7;
    bar(hardware, TONE.duct, [0.11 * Math.cos(a), POD_Y + 0.11 * Math.sin(a), 3.02],
      [0.57 * Math.cos(a + 0.23), POD_Y + 0.57 * Math.sin(a + 0.23), 3.025], 0.041, 4);
  }
  bar(hardware, TONE.patch, [0, POD_Y, 2.98], [0, POD_Y, 3.15], 0.20, 10, true, 0.12);
  roundLamp(hardware, lamp, [side * 0.62, POD_Y - 0.43, 3.20], [side * 0.48, -0.24, 1], 0.072, TONE.orange);
  roundLamp(hardware, lamp, [side * 1.18, POD_Y + 0.50, 2.43], [side, 0.27, 0.46], 0.063, TONE.orange);

  // The exhaust is still a visible mechanical bell while cold.
  spindle(hardware, 0, POD_Y, [[-2.29, 0.50], [-2.49, 0.59], [-2.66, 0.68]], 12,
    (j) => [TONE.iron, TONE.patch][j]);
  for (let i = 0; i < 6; i += 1) {
    const a = TAU * i / 6;
    bar(hardware, TONE.iron, [0.63 * Math.cos(a), POD_Y + 0.63 * Math.sin(a), -2.60],
      [0.49 * Math.cos(a), POD_Y + 0.49 * Math.sin(a), -2.26], 0.031, 4);
    const [cx, cy] = [1.22 * Math.cos(a), POD_Y + 1.22 * Math.sin(a)];
    cube(plate, TONE.patch, 0.19, 0.11, 0.52, [cx, cy, -1.62], [0, 0, a - MID]);
  }
  put(hardware, new THREE.CircleGeometry(0.52, 18), TONE.dark, placed([0, POD_Y, -2.16], [0, Math.PI, 0]));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.49, 18), materials.exhaust);
  disc.position.set(0, POD_Y, -2.17);
  disc.rotation.y = Math.PI;
  shell.add(disc);

  cube(plate, TONE.plate, 0.50, 0.16, 1.7, [0, POD_Y + 1.43, 0.53]);
  cube(hardware, TONE.duct, 0.16, 0.058, 1.28, [0, POD_Y + 1.54, 0.42]);
  bar(hardware, TONE.iron, [-side * 1.22, 0, 0], [-side * 1.50, 0, 0], 0.38, 12, true, 0.30);
  bar(hardware, TONE.duct, [-side * 1.15, POD_Y + 0.05, 0.10], [-side * 1.29, -0.21, 0.02], 0.23, 8);
  finishBins(shell, heaps, materials);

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
  return { turn, shell, blue, wash, dust };
}

function gear(group, material, side, z, rear) {
  const x = side * 2.48;
  const base = [x, rear ? 1.62 : 1.38, z];
  const joint = [side * 2.96, 0.54, z + (rear ? -0.19 : 0.48)];
  const foot = [side * 3.22, 0.195, z + (rear ? -0.46 : 0.31)];
  const moving = leg(group, base);
  moving.name = 'serenity-landing-leg';
  const parts = heap();
  cube(parts, TONE.duct, 0.63, 0.36, 0.94, [x, base[1] - 0.04, z], [0, 0, side * 0.12]);
  bar(parts, TONE.iron, base, joint, 0.17, 6, false);
  bar(parts, TONE.patch, joint, foot, 0.13, 6, false, 0.10);
  for (const dx of [-0.15, 0.15]) {
    const a = [base[0] + dx, base[1] - 0.15, base[2] - 0.23];
    const b = [joint[0] + dx, joint[1] + 0.17, joint[2] - 0.08];
    const c = [foot[0] + dx * 0.62, foot[1] + 0.13, foot[2]];
    bar(parts, TONE.silver, a, b, 0.062, 6);
    bar(parts, TONE.duct, b, c, 0.046, 6);
  }
  for (const [px, py, pz] of [joint, foot]) {
    bar(parts, TONE.duct, [px - 0.22, py, pz], [px + 0.22, py, pz], 0.19, 8, false);
    bar(parts, TONE.silver, [px - 0.233, py, pz], [px + 0.233, py, pz], 0.11, 6, true);
  }
  for (let i = 0; i < 3; i += 1) {
    const a = TAU * i / 3 + (rear ? Math.PI : 0);
    const pose = (v) => vector(v).applyAxisAngle(UP, a).add(vector([foot[0], 0, foot[2]])).toArray();
    const corners = [[-0.22,0,0.01],[0.22,0,0.01],[0.18,0,0.58],[-0.17,0,0.58]];
    armor(parts, corners.map(pose), [0, 1, 0], 0.12, TONE.plate, TONE.iron);
    for (const r of [0.25, 0.36, 0.46]) face(parts, [[-0.14,0.117,r],[0.14,0.117,r],[0.14,0.117,r+0.025],[-0.14,0.117,r+0.025]].map((p) => vector(pose(p))), UP, TONE.silver);
  }
  finish(moving, parts, material);
}

function podsAndGear(group, materials) {
  const heaps = bins();
  for (const side of SIDES) {
    pylon(heaps, side);
    gear(group, materials.hardware, side, 2.20, false);
    gear(group, materials.hardware, side, -4.55, true);
  }
  finishBins(group, heaps, materials);
  return [1, -1].map((side) => pod(group, side, materials));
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

function collar(into, z, rise, width, color) {
  const section = [[z - width / 2, 0], [z - width * 0.32, rise], [z + width * 0.32, rise], [z + width / 2, 0]];
  const ring = circle(16);
  const at = (a, station, out) => tailSurface(a, station, out * (1 + 0.65 * Math.min(0, Math.sin(a))));
  for (let j = 0; j < section.length - 1; j += 1) {
    const [[z0, o0], [z1, o1]] = section.slice(j, j + 2);
    for (let i = 0; i < ring.length - 1; i += 1) {
      const [a0, a1] = ring.slice(i, i + 2);
      quad(into, [at(a0, z0, o0), at(a1, z0, o0), at(a1, z1, o1), at(a0, z1, o1)], color);
    }
  }
}

function skid(group, material) {
  const rails = heap();
  const path = [[-4.65, 0.58, 2.16], [-6.35, 0.22, 2.40], [-8.05, 0.10, 2.46],
    [-9.55, 0.23, 2.35], [-10.65, 0.55, 2.11], [-11.67, 1.02, 1.82], [-12.37, 1.50, 1.53]];
  const yAxis = vector([0, 1, 0]);
  for (const side of SIDES) {
    const shape = path.map(([z, y, x]) => [
      [side * x - 0.17, y, z], [side * x + 0.17, y, z],
      [side * x + 0.23, y + 0.27, z], [side * x - 0.23, y + 0.27, z],
    ].map(vector));
    for (let i = 0; i + 1 < shape.length; i += 1) {
      const [a, b] = shape.slice(i, i + 2);
      for (let j = 0; j < 4; j += 1) {
        const k = (j + 1) % 4;
        quad(rails, [a[j], b[j], b[k], a[k]], j === 2 ? TONE.silver : TONE.plate);
      }
    }
    face(rails, shape[0], vector([0, 0, 1]), TONE.iron);
    face(rails, shape[shape.length - 1], vector([0, 0, -1]), TONE.plate);
    for (const i of [1, 3, 4]) {
      const [z, y, x] = path[i];
      bar(rails, TONE.iron, [side * x, y + 0.27, z], [side * (x - 0.51), y + 1.43, z + 0.36], 0.12, 6);
    }
    const [z, y, x] = path[path.length - 1];
    armor(rails, [[side * x, y + 0.26, z], [0, y + 0.26, z], [0, y + 0.07, z + 0.42], [side * x, y + 0.07, z + 0.42]], yAxis.toArray(), 0.13, TONE.iron, TONE.plate);
  }
  const moving = leg(group, [0, 3.2, -9.0]);
  finish(moving, rails, material, 'serenity-stern-rails');
}

function stern(heaps, lampPanels, louvers, spill) {
  const { plate, hardware } = heaps;
  const farZ = TAIL.slice(5).map(([z]) => z);
  const barrel = circle(18);
  hullTiles(plate, tailSurface, barrel, farZ, 419);
  collar(hardware, -4.50, 0.13, 0.77, TONE.dark);
  collar(plate, -5.03, 0.55, 0.80, TONE.patch);
  collar(hardware, -5.57, 0.17, 0.33, TONE.duct);
  collar(plate, -7.91, 0.20, 0.33, TONE.iron);
  collar(plate, -8.80, 0.10, 0.24, TONE.plate);

  // The stern narrows into its cage. Broad frames and recessed crosswise louvers converge on the hub.
  const columns = 8;
  const slats = [-11.69, -11.28, -10.84, -10.41, -9.96, -9.48];
  const zs = [-12.2, -11.82, -11.15, -10.3, -9.4, -8.55];
  hullTiles(hardware, (a, z) => tailSurface(a, z, -0.08), circle(24), zs, 540);
  for (let i = 0; i < columns; i += 1) {
    const a = TAU * (i + 0.5) / columns;
    for (const [low, high] of [[-0.33, -0.24], [0.24, 0.33]]) {
      patch(plate, (u, z) => tailSurface(u, z, 0.062), [a + low, a + high], [-12.19, -8.55], TONE.plate, 1, 4);
    }
    for (const z of slats) {
      patch(hardware, (u, v) => tailSurface(u, v, 0.033), [a - 0.235, a + 0.235], [z - 0.105, z + 0.074], TONE.duct, 2);
      patch(louvers, (u, v) => tailSurface(u, v, 0.059), [a - 0.181, a + 0.181], [z - 0.069, z + 0.052], TONE.brass, 2);
    }
    const edge = zs.map((z) => tailSurface(a + 0.39, z, 0.037).toArray());
    bars(plate, TONE.silver, edge, 0.065, 4);
  }

  // Recessed lamp blocks at the shoulder of the drive have a wide pale face and three raised lips.
  const sections = 18;
  for (let i = 0; i < sections; i += 1) {
    const a = TAU * i / sections;
    const step = TAU / sections;
    const sample = (u, z) => tailSurface(u, z, 0.108);
    patch(hardware, sample, [a + 0.012, a + step - 0.012], [-9.43, -8.78], TONE.duct, 2);
    patch(lampPanels, (u, z) => tailSurface(u, z, 0.119), [a + 0.037, a + step - 0.037], [-9.35, -8.85], TONE.brass, 2);
    bar(plate, TONE.patch, tailSurface(a + 0.012, -9.4, 0.14).toArray(), tailSurface(a + 0.012, -8.8, 0.14).toArray(), 0.043, 4);
  }
  collar(spill, -9.62, 0.15, 0.51, TONE.plate);
  collar(spill, -8.58, 0.13, 0.48, TONE.patch);

  spindle(plate, 0, DRIVE.y, [[-12.42, 0.46], [-12.40, 0.58], [-12.30, 0.69], [-12.17, 0.74]], 16,
    (j) => [TONE.iron, TONE.plate, TONE.patch][j]);
  put(hardware, new THREE.CircleGeometry(0.56, 16), TONE.duct, placed([0, DRIVE.y, -12.396], [0, Math.PI, 0]));
  for (const [x, y, r] of [[0,0,0.17], [-0.32,0.13,0.127], [0.32,0.13,0.127], [-0.18,-0.30,0.12], [0.18,-0.30,0.12]]) {
    spindle(hardware, x, DRIVE.y + y, [[-12.445, r * 0.75], [-12.446, r], [-12.39, r]],
      10, (j) => j === 0 ? TONE.iron : TONE.patch);
    put(hardware, new THREE.CircleGeometry(r * 0.80, 10), TONE.dark, placed([x, DRIVE.y + y, -12.409], [0, Math.PI, 0]));
  }

  for (const side of SIDES) {
    for (let i = 0; i < 8; i += 1) {
      const z = -7.76 + i * 0.285;
      const edges = range(side, 0.18, 0.30);
      patch(plate, (a, v) => tailSurface(a, v, 0.101), edges, [z - 0.111, z + 0.111], TONE.iron);
      patch(heaps.glass, (a, v) => tailSurface(a, v, 0.107), range(side, 0.201, 0.276), [z - 0.078, z + 0.078], TONE.white, 1, 1,
        (a, v) => [(v - z + 0.078) / 0.156, (Math.sin(a) - 0.18) / 0.13]);
    }
    const fairing = [[1.48, -9.02], [1.18, -8.82], [1.16, -10.48], [1.43, -10.57]];
    armor(plate, fairing.map(([a, z]) => tailSurface(angle(side, a), z, 0.04).toArray()),
      [side * 0.15, 0.97, -0.20], 0.13, TONE.duct, TONE.plate);
  }
}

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

function surfaces() {
  const plates = canvasTex(1024, 1024, plating);
  plates.wrapS = THREE.RepeatWrapping;
  plates.wrapT = THREE.RepeatWrapping;
  const plate = std('#FFFFFF', { rough: PAINT.rough, metal: PAINT.metal, emissive: '#737985', ei: 0.15 });
  plate.vertexColors = true;
  plate.map = plates;
  plate.emissiveMap = plates;
  plate.bumpMap = plates;
  plate.bumpScale = 0.018;
  const hardware = std('#FFFFFF', { rough: 0.67, metal: 0.29, emissive: '#46464b', ei: 0.09 });
  hardware.vertexColors = true;
  const glass = std('#b8c7cd', { rough: 0.28, metal: 0.25, emissive: '#60747a', ei: 0.39 });
  glass.map = canvasTex(256, 128, instruments);
  glass.emissiveMap = glass.map;
  const lamp = basic('#FFFFFF', { fog: false });
  lamp.vertexColors = true;
  const rim = std('#e5d49e', { rough: 0.48, metal: 0.15, emissive: '#6b5942', ei: 0.15 });
  rim.vertexColors = true;
  const louvers = std('#686252', { rough: 0.52, metal: 0.19 });
  const spill = plate.clone();
  spill.emissive.set('#1d1c16');
  spill.emissiveIntensity = 0;
  const exhaust = basic('#343638', { fog: false, toneMapped: true, opacity: 0.75 });
  const soft = canvasTex(64, 256, shaft);
  const additive = (color) => {
    const material = basic(color, { additive: true, opacity: 0, fog: false, side: THREE.DoubleSide });
    material.map = soft;
    return material;
  };
  return { plate, hardware, glass, lamp, rim, louvers, spill, exhaust, shafts: additive('#f1e9a7'), plume: additive('#e9ecea') };
}

function finishBins(group, heaps, materials) {
  for (const [key, data] of Object.entries(heaps)) {
    finish(group, data, materials[key], `${group.name}-${key}`, key === 'plate');
  }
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

export function build(g, m) {
  const materials = surfaces();
  const assemble = (id, draw) => {
    const group = hinge(g, 0, 0, 0);
    group.name = `serenity-${id}`;
    const heaps = bins();
    draw(heaps, group);
    finishBins(group, heaps, materials);
    return group;
  };

  assemble('head-neck', headAndNeck);
  assemble('cargo-armor-shoulder', shoulders);

  const machinery = hinge(g, 0, 0, 0);
  machinery.name = 'serenity-pods-gear';
  const engines = podsAndGear(machinery, materials);
  const pods = engines.map(({ turn }) => turn);

  const panels = heap();
  const louvers = heap();
  const spill = heap();
  const driveGroup = assemble('stern-drive', (heaps, group) => {
    stern(heaps, panels, louvers, spill);
    skid(group, materials.plate);
  });
  finish(driveGroup, panels, materials.rim, 'serenity-rim-lamps', false);
  finish(driveGroup, louvers, materials.louvers, 'serenity-drive-louvers', false);
  finish(driveGroup, spill, materials.spill, 'serenity-collar-armor');

  const paint = hinge(g, 0, 0, 0);
  paint.name = 'serenity-markings';
  markings(paint);

  const deckPlate = materials.plate.clone();
  deckPlate.vertexColors = false;
  deckPlate.color.set('#b2aea7');
  const { ramp, tread, rams } = buildRamp(g, deckPlate, m.dark);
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
