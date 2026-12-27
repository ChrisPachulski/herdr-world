// The Kelvin Enterprise bridge. The film places a continuous double helm between the forward
// viewer and the raised command chair, with equipment bays and a tier of stations behind them.
import { THREE, basic, canvasTex, fitFont, glow, place, sign, std, text } from '../../../storyboard/rig.js';
import { BRIDGE, TURBOLIFT } from './plan.js';
import { factor, SECONDS as WARP_SECONDS } from './warp.js';
import { warpTelemetry } from './flight.js';
import { EMPTY, FACE, STATE, WORD, findable, found, keep, kelvinMaterials, ranked, recall, roundedBox, sessionKey, smoothed, mirrorRoom } from './kit.js';
import { occlude, palette, reflect, surroundings, wear } from '../../../storyboard/shipkit.js';
import { join, markOf, pending } from '../fixed.js';

const { CY, CZ, WALL, TAU, KEYS, kelvin: { platform, viewer, helm, tier, bearing, stations, seat } } = BRIDGE;
export const { AREAS, DOORWAYS } = BRIDGE;


const AQUA = '#66D9DD';
const LEVELS = [1, 0.62, 0.38, 1.3];
const REST = '#324650';
const DECK_RINGS = [0.78, 1.53, platform.radius - 0.01];
const FACING_AFT = Math.PI;
const LOCAL_PLATFORM = [0, platform.at[2] - CZ];
const LIFT_Z = TURBOLIFT.CAR_DOORS['lift-1'].at[2] - CZ;
const HELM_Z = helm.at[2] - CZ;
const hash = (i) => {
  const value = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};
const bump = (p) => Math.sin(Math.PI * Math.min(1, Math.max(0, p)));

function colors(kelvin) {
  const lit = (color, rough, metal = 0, emissive = '#000000', ei = 0) =>
    std(color, { rough, metal, emissive, ei, flat: false, side: THREE.DoubleSide });
  const stationWash = basic('#FFFFFF', { opacity: 0.67, additive: true, side: THREE.DoubleSide });
  stationWash.map = canvasTex(512, 128, (pen, w, h) => {
    for (let i = 0; i < 11; i += 1) {
      const x = ((i / 10) * 0.9 + 0.05) * w;
      const y = h * 0.19;
      const pool = pen.createRadialGradient(x, y, 1, x, y, 43);
      pool.addColorStop(0, i % 5 === 0 ? '#FFC583AD' : '#E0F0F786');
      pool.addColorStop(0.31, '#D6DACB28');
      pool.addColorStop(1, '#D6DACB00');
      pen.fillStyle = pool;
      pen.fillRect(0, 0, w, h);
    }
  });
  return {
    ...kelvin,
    stationWash,
    shell: lit('#BBC1BB', 0.39, 0.09),
    helmShell: lit('#E1E2D8', 0.31, 0.12),
    wall: lit('#87979A', 0.52, 0.09),
    ceiling: lit('#A5AFAB', 0.48, 0.08),
    trim: lit('#7F929A', 0.35, 0.29),
    chrome: lit('#C6D5DB', 0.22, 0.46),
    black: lit('#263037', 0.31, 0.13),
    edge: lit('#41525A', 0.42, 0.08),
    leather: lit('#713630', 0.48),
    cushion: lit('#242C32', 0.5),
    seam: lit('#6D7377', 0.52),
    floor: lit('#633932', 0.46, 0.07),
    wood: lit('#623A32', 0.27, 0.07),
    dome: lit('#578A90', 0.27, 0.12, '#266777', 0.65),
    deckLens: lit('#DCE5D9', 0.38, 0.04, '#E6F0E2', 0.72),
    throttleRed: lit('#A32B20', 0.25, 0.03, '#91180E', 0.43),
    glass: basic('#90CFD9', { opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }),
    lens: basic('#F5F9EC', { side: THREE.DoubleSide }),
    violet: basic('#987EF3', { side: THREE.DoubleSide }),
    pale: basic('#AEDDE4', { side: THREE.DoubleSide }),
  };
}

function group(parent, name = '', x = 0, y = 0, z = 0, turn = 0) {
  const child = new THREE.Group();
  child.name = name;
  child.position.set(x, y, z);
  child.rotation.y = turn;
  parent.add(child);
  return child;
}

// A mesh of a geometry, or of a function that makes it once it is needed (fixed.js).
function mesh(parent, geometry, material) {
  const object = typeof geometry === 'function' ? pending(geometry, material) : new THREE.Mesh(geometry, material);
  parent.add(object);
  return object;
}

// A box with its edges eased, so they catch the light. Slivers, glass and lamps keep plain edges:
// nothing would show on them.
const block = (g, m, w, h, d, x, y, z, r = 0.012) => place(g, pending(() => {
  const thin = Math.min(w, h, d);
  const sliver = thin < 0.018 || (thin < 0.03 && Math.max(w, h, d) < 0.3);
  return sliver || !m.isMeshStandardMaterial ? new THREE.BoxGeometry(w, h, d) : roundedBox(w, h, d, Math.min(r, thin * 0.34));
}, m), x, y, z, false);

// A turned part, its rims eased the same way.
const drum = (g, m, top, base, h, x, y, z, n = 20) => place(g, pending(() => {
  const wide = Math.max(top, base);
  const sides = Math.max(n, wide > 0.1 ? 32 : wide > 0.036 ? 24 : 14);
  if (h < 0.02 || wide > 0.5 || wide < 0.023 || !m.isMeshStandardMaterial) return new THREE.CylinderGeometry(top, base, h, sides);
  const r = Math.min(0.009, h * 0.3, top * 0.4, base * 0.4);
  const ease = (radius, end) => [0, 1].map((i) => {
    const a = (Math.PI / 2) * (end < 0 ? i : 1 - i);
    return [radius - r + r * Math.sin(a), end * (h / 2 - r + r * Math.cos(a))];
  });
  return turned([[0, -h / 2], ...ease(base, -1), ...ease(top, 1), [0, h / 2]], sides, 0.9);
}, m), x, y, z, false);
const turned = (profile, sides, crease) => skinOf(Array.from({ length: sides + 1 }, (_, i) => {
  const a = (i / sides) * TAU;
  return profile.map(([r, y]) => [r * Math.sin(a), y, r * Math.cos(a)]);
}), crease);
const lathe = (g, m, profile, sides = 24) => mesh(g, () => turned(profile, sides), m);

function roundShape(w, h, r) {
  const x = w / 2;
  const y = h / 2;
  const s = new THREE.Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r);
  s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r);
  s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

// An outline given depth, `bevel` outside its line and past both its faces, with its edges turned
// to a radius of `r` inside that size.
function solid(g, m, shape, depth, bevel = 0, r = bevel) {
  return mesh(g, () => smoothed(new THREE.ExtrudeGeometry(shape, {
    depth: depth + 2 * (bevel - r), curveSegments: 5, bevelEnabled: r > 0, bevelThickness: r, bevelSize: r, bevelOffset: bevel - r, bevelSegments: r < 0.01 ? 2 : 3,
  }).translate(0, 0, r - bevel)), m);
}

// A panel or a pad, 12 mm larger all round than its numbers: its edges turn to a radius of `r`,
// and its two faces swell by `puff` where it is upholstery.
function cushion(g, m, w, h, d, x, y, z, tilt = 0, { r = 0.016, puff = 0, corner = Math.min(w, h) * 0.14 + 0.012 } = {}) {
  const [wide, tall, deep] = [w + 0.024, h + 0.024, d + 0.024];
  const edge = Math.min(r, deep * 0.46, wide * 0.4, tall * 0.4);
  const shape = padded(g, m, () => roundShape(wide, tall, Math.min(Math.max(corner, edge * 1.1), wide * 0.48, tall * 0.48)), deep, edge, puff);
  shape.position.set(x, y, z);
  shape.rotation.x = tilt;
  return shape;
}

// The pad itself, from -12 mm: loops of the outline drawn in from the back's middle over the
// rounded edge to the front's.
function padded(g, m, outline, deep, r, puff = 0) {
  return mesh(g, () => {
    const line = [];
    const corners = outline().getPoints(puff ? 5 : Math.min(deep, r * 4) < 0.05 ? 3 : 4);
    corners.forEach((p, i) => {
      const next = corners[(i + 1) % corners.length];
      const long = p.distanceTo(next);
      if (long < 1e-5) return;
      const cuts = puff ? Math.ceil(long / 0.15) : 1;
      for (let k = 0; k < cuts; k += 1) line.push(p.clone().lerp(next, k / cuts));
    });
    const count = line.length;
    const inward = line.map((p, i) => {
      const a = p.clone().sub(line[(i + count - 1) % count]).normalize();
      const b = line[(i + 1) % count].clone().sub(p).normalize();
      return new THREE.Vector2(-a.y - b.y, a.x + b.x).divideScalar(1 + a.dot(b));
    });
    const flat = line.map((p, i) => p.clone().addScaledVector(inward[i], r));
    const box = new THREE.Box2().setFromPoints(flat);
    const middle = box.getCenter(new THREE.Vector2());
    const half = box.getSize(new THREE.Vector2()).multiplyScalar(0.5);
    const rings = puff ? [0, 0.42, 0.78] : [0];
    const turns = puff ? 4 : deep < 0.06 ? 2 : 3;
    const rows = [];
    for (let j = 0; j <= count; j += 1) {
      const i = j % count;
      const over = (k, z, out) => {
        const p = middle.clone().lerp(flat[i], k);
        const [u, v] = [(p.x - middle.x) / half.x, (p.y - middle.y) / half.y];
        return [p.x, p.y, z + out * puff * (1 - u * u) * (1 - v * v) * (1 - k ** 8)];
      };
      const round = (k, front) => {
        const a = (Math.PI / 2) * (k / turns);
        const p = line[i].clone().addScaledVector(inward[i], r * (1 - Math.sin(a)));
        return [p.x, p.y, front ? deep - 0.012 - r * (1 - Math.cos(a)) : r * (1 - Math.cos(a)) - 0.012];
      };
      const edge = Array.from({ length: turns + 1 }, (_, k) => k);
      rows.push([
        ...rings.map((k) => over(k, -0.012, -1)), ...edge.map((k) => round(k, false)),
        ...edge.reverse().map((k) => round(k, true)), ...rings.toReversed().map((k) => over(k, deep - 0.012, 1)),
      ]);
    }
    return skinOf(rows, puff ? 1 : 0.7);
  }, m);
}

// An outline through these points, its corners cut round by up to `r`.
function polygon(points, r = 0) {
  const at = points.map(([x, y]) => new THREE.Vector2(x, y));
  if (!r) return new THREE.Shape(at);
  const shape = new THREE.Shape();
  at.forEach((p, i) => {
    const toward = (q) => p.clone().lerp(q, Math.min(0.49, r / p.distanceTo(q)));
    const a = toward(at[(i + at.length - 1) % at.length]);
    const b = toward(at[(i + 1) % at.length]);
    if (i) shape.lineTo(a.x, a.y);
    else shape.moveTo(a.x, a.y);
    shape.quadraticCurveTo(p.x, p.y, b.x, b.y);
  });
  shape.closePath();
  return shape;
}

// A rounded post through levels [y, half its width, half its depth, how far forward], eased from
// one to the next.
function pillar(g, m, levels, r, steps = 8) {
  const slope = (i, c) => {
    const [a, b] = [levels[Math.max(0, i - 1)], levels[Math.min(levels.length - 1, i + 1)]];
    return (b[c] - a[c]) / (b[0] - a[0]);
  };
  const rows = [];
  for (let i = 1; i < levels.length; i += 1) {
    const [low, high] = [levels[i - 1], levels[i]];
    const rise = high[0] - low[0];
    for (let k = i > 1 ? 1 : 0; k <= steps; k += 1) {
      const t = k / steps;
      rows.push([low[0] + rise * t, ...[1, 2, 3].map((c) => (2 * t ** 3 - 3 * t * t + 1) * low[c] + (t ** 3 - 2 * t * t + t) * rise * slope(i - 1, c)
        + (3 * t * t - 2 * t ** 3) * high[c] + (t ** 3 - t * t) * rise * slope(i, c))]);
    }
  }
  return surface(g, m, rows.map(([y, wide, deep, ahead]) => {
    const loop = roundShape(wide * 2, deep * 2, r).getPoints(6).map((p) => [p.x, y, ahead - p.y]);
    return [...loop, loop[0]];
  }));
}

function rim(g, m, w, h, thick, radius, x, y, z, depth = 0.025) {
  const shape = roundShape(w, h, radius);
  shape.holes.push(new THREE.Path(roundShape(w - thick * 2, h - thick * 2, Math.max(0.014, radius - thick)).getPoints(4)));
  const part = solid(g, m, shape, depth, 0, Math.min(0.007, thick * 0.3));
  part.position.set(x, y, z);
  return part;
}

const surface = (g, m, rows) => mesh(g, () => skinOf(rows), m);
function skinOf(rows, crease = 0.6) {
  const positions = [];
  const columns = rows[0].length;
  for (let i = 1; i < rows.length; i += 1) {
    for (let j = 1; j < columns; j += 1) {
      const a = rows[i - 1][j - 1];
      const b = rows[i][j - 1];
      const c = rows[i][j];
      const d = rows[i - 1][j];
      if (!same(a, b) && !same(b, c)) positions.push(...a, ...b, ...c);
      if (!same(c, d) && !same(a, d)) positions.push(...a, ...c, ...d);
    }
  }
  return smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)), crease);
}
const same = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-7;

function sweep(g, m, profile, a0 = 0, a1 = TAU, n = 56, [x, z] = [0, 0]) {
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + (a1 - a0) * i / n;
    return profile.map(([r, y]) => [x + r * Math.sin(a), y, z + r * Math.cos(a)]);
  });
  return surface(g, m, rows);
}

function rod(g, m, points, radius, segments = 14, sides = 6) {
  return mesh(g, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segments * 2, radius, Math.max(sides, 12), false), m);
}

// Bake fixed, untextured fittings by finish. Named and moving fittings keep their own meshes.
function bake(parent) {
  parent.updateMatrixWorld(true);
  const local = parent.matrixWorld.clone().invert();
  const finishes = new Map();
  parent.traverse((object) => {
    if (!object.isMesh || object.name || object.material.map || object.material.transparent) return;
    for (let owner = object.parent; owner !== parent; owner = owner.parent) {
      if (owner.name) return;
    }
    const list = finishes.get(object.material) ?? [];
    list.push(object);
    finishes.set(object.material, list);
  });
  const joints = [...finishes].filter(([, objects]) => objects.length > 1);
  const pieces = joints.flatMap(([, objects]) => objects);
  const mark = pieces.reduce((sum, object) => markOf(object.matrixWorld.elements, sum), 0);
  const geometries = join({ finishes: joints.length, pieces: pieces.length, mark }, () => joints.map(([, objects]) => {
    const positions = [];
    const normals = [];
    for (const object of objects) {
      const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry;
      geometry.applyMatrix4(local.clone().multiply(object.matrixWorld));
      for (const value of geometry.attributes.position.array) positions.push(value);
      for (const value of geometry.attributes.normal.array) normals.push(value);
      geometry.dispose();
      if (geometry !== object.geometry) object.geometry.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    return geometry;
  }));
  for (const object of pieces) object.removeFromParent();
  joints.forEach(([material], i) => mesh(parent, geometries[i], material));
}

function redraw(map, draw) {
  const page = map.image;
  draw(page.getContext('2d'), page.width, page.height);
  map.needsUpdate = true;
}

function label(p, value, x, y, size, max, color = '#B7E5EC', align = 'left') {
  text(p, value, x, y, { font: fitFont(p, value, max, Math.round(size), FACE, 600), color, align });
}

function face(g, w, h, draw, x, y, z, rx = 0, ppm = 240) {
  return sign(g, w, h, draw, { x, y, z, rx, ppm });
}

// Printed traces on the actual glass, with narrow contacts and branch junctions.
function circuit(p, w, h) {
  p.strokeStyle = '#DCF8F3';
  p.fillStyle = '#DAECE6';
  p.lineWidth = Math.max(1.6, w * 0.011);
  p.strokeRect(w * 0.04, h * 0.02, w * 0.92, h * 0.96);
  for (let i = 0; i < 24; i += 1) {
    const side = i % 2 ? 1 : -1;
    const a = side > 0 ? 0.88 : 0.12;
    const y = 0.07 + (i % 12) * 0.074;
    const d = (0.10 + hash(i) * 0.28) * side;
    p.beginPath();
    p.moveTo(a * w, y * h);
    p.lineTo((a - d * 0.5) * w, y * h);
    p.lineTo((a - d * 0.7) * w, (y + 0.035) * h);
    p.lineTo((a - d) * w, (y + 0.035) * h);
    p.stroke();
    p.strokeRect((a - d) * w - 1.5, (y + 0.035) * h - 1.5, 3, 3);
    for (let j = 0; j < 5; j += 1) p.fillRect((a - side * 0.025) * w, (y + j * 0.009) * h, w * 0.012, 1);
    p.beginPath();
    p.moveTo((a - d * 0.65) * w, (y + 0.025) * h);
    p.lineTo((a - d * 0.84) * w, (y + 0.008) * h);
    p.lineTo((a - d * 1.16) * w, (y + 0.008) * h);
    p.stroke();
    p.fillRect((a - d * 1.16) * w, (y + 0.008) * h, 2, 2);
  }
  for (const [u, y] of [[0.16, 0.075], [0.61, 0.36], [0.19, 0.75]]) {
    p.strokeRect(w * u, h * y, w * 0.23, h * 0.11);
    for (let i = 1; i < 6; i += 1) p.fillRect(w * (u + 0.024), h * (y + i * 0.015), w * (0.12 + hash(i) * 0.065), 1);
  }
}

function panelBase(p, w, h, title) {
  p.clearRect(0, 0, w, h);
  const wash = p.createLinearGradient(0, 0, w, h);
  wash.addColorStop(0, '#183747');
  wash.addColorStop(0.55, '#10232D');
  wash.addColorStop(1, '#091926');
  p.fillStyle = wash;
  p.fillRect(0, 0, w, h);
  p.strokeStyle = '#3E8794';
  p.lineWidth = 1.3;
  p.strokeRect(w * 0.018, h * 0.041, w * 0.964, h * 0.917);
  label(p, title, w * 0.052, h * 0.165, h * 0.103, w * 0.78);
  p.fillStyle = AQUA;
  for (let i = 0; i < 5; i += 1) p.fillRect(w * (0.834 + i * 0.028), h * 0.105, w * 0.014, h * 0.023);
}

function scannerFace(p, w, h, title = 'NAVIGATION', turn = 0, round = false) {
  panelBase(p, w, h, round ? '' : title);
  if (round) label(p, title, w * 0.5, h * 0.145, h * 0.07, w * 0.6, '#D5F3ED', 'center');
  const x = w * 0.5;
  const y = h * 0.57;
  const radius = Math.min(w * 0.41, h * 0.34);
  p.strokeStyle = '#55A4A6';
  for (const r of [0.34, 0.65, 1]) {
    p.beginPath();
    p.arc(x, y, radius * r, 0, TAU);
    p.stroke();
  }
  for (let i = 0; i < 48; i += 1) {
    const a = i * TAU / 48;
    const k = i % 4 ? 0.94 : 0.87;
    p.beginPath();
    p.moveTo(x + radius * Math.cos(a), y + radius * Math.sin(a));
    p.lineTo(x + k * radius * Math.cos(a), y + k * radius * Math.sin(a));
    p.stroke();
  }
  p.fillStyle = 'rgba(75,217,202,0.29)';
  p.beginPath();
  p.moveTo(x, y);
  p.arc(x, y, radius, turn - 0.46, turn);
  p.fill();
  for (let i = 0; i < 11; i += 1) {
    p.fillStyle = i % 4 ? '#A1E9E9' : '#EF886B';
    p.fillRect(x + (hash(i + 10) - 0.5) * radius * 1.3, y + (hash(i + 41) - 0.5) * radius * 1.3, 2.5, 2.5);
  }
  label(p, '027   118', w * (round ? 0.5 : 0.055), h * 0.91, h * 0.067, w * 0.6, '#B7E5EC', round ? 'center' : 'left');
}

function dataSpan(p, w, h, title, mode, seed, activity = 0) {
  panelBase(p, w, h, title);
  p.save();
  p.beginPath();
  p.rect(w * 0.04, h * 0.24, w * 0.92, h * 0.66);
  p.clip();
  p.strokeStyle = '#245367';
  for (let i = 0; i < 10; i += 1) {
    const x = w * (0.04 + i * 0.102);
    p.beginPath();
    p.moveTo(x, h * 0.25);
    p.lineTo(x, h * 0.9);
    p.stroke();
  }
  for (let i = 0; i < 5; i += 1) {
    const y = h * (0.28 + i * 0.15);
    p.beginPath();
    p.moveTo(w * 0.04, y);
    p.lineTo(w * 0.96, y);
    p.stroke();
  }
  const bars = ['power', 'relays', 'bands'].includes(mode);
  const rings = ['target', 'planet', 'decks'].includes(mode);
  if (bars) {
    for (let i = 0; i < 26; i += 1) {
      const a = Math.min(0.59, 0.09 + hash(seed * 19 + i) * 0.39 + activity * (i % 3 ? 0.12 : 0.28));
      p.fillStyle = i % 7 > 4 ? '#B45767' : '#358A9E';
      p.fillRect(w * (0.09 + i * 0.031), h * (0.88 - a), w * 0.018, h * a);
    }
  } else if (rings) {
    for (let i = 1; i < 5; i += 1) {
      p.strokeStyle = i === 3 ? '#A45A71' : '#5A9CAB';
      p.beginPath();
      p.ellipse(w * 0.56, h * 0.78, w * i * 0.101, h * i * 0.104, -0.12, Math.PI, TAU);
      p.stroke();
    }
  } else {
    if (mode === 'ship') {
      p.strokeStyle = '#99D7E4';
      p.fillStyle = 'rgba(94,185,202,0.2)';
      p.beginPath();
      p.ellipse(w * 0.36, h * 0.44, w * 0.2, h * 0.09, 0, 0, TAU);
      p.fill();
      p.stroke();
      p.beginPath();
      p.moveTo(w * 0.44, h * 0.46);
      p.lineTo(w * 0.54, h * 0.69);
      p.lineTo(w * 0.7, h * 0.69);
      p.lineTo(w * 0.77, h * 0.48);
      p.lineTo(w * 0.91, h * 0.48);
      p.stroke();
      if (activity > 0) {
        p.fillStyle = 'rgba(235,118,103,0.56)';
        p.fillRect(w * (0.08 + activity * 0.76), h * 0.27, w * 0.06, h * 0.59);
      }
    }
    for (let k = 0; k < 3; k += 1) {
      p.strokeStyle = ['#459FC5', '#58D3D3', '#AE5776'][k];
      p.beginPath();
      for (let i = 0; i < 28; i += 1) {
        const x = w * (0.04 + i * 0.034);
        const y = h * (0.54 + k * 0.128 + Math.sin(i * 0.46 + seed + activity * 9) * (0.08 + hash(i + k) * 0.067));
        if (!i) p.moveTo(x, y);
        else p.lineTo(x, y);
      }
      p.stroke();
    }
  }
  for (let i = 0; i < 17; i += 1) {
    p.fillStyle = i % 5 ? '#86C0C8' : '#E18A8A';
    p.fillRect(w * (0.06 + hash(i + seed) * 0.88), h * (0.32 + hash(i * 3 + seed) * 0.5), w * (0.008 + hash(i + 21) * 0.023), 1);
  }
  p.restore();
}

function instrumentFace(p, w, h, title, seed) {
  panelBase(p, w, h, title);
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 14; col += 1) {
      const key = row * 14 + col;
      p.fillStyle = ['#305566', '#4D8F9B', '#9AD3D2', '#B26065'][Math.floor(hash(key + seed * 8) * 4)];
      const x = w * (0.06 + col * 0.064);
      const y = h * (0.31 + row * 0.18);
      p.fillRect(x, y, w * 0.036, h * 0.085);
      p.fillStyle = '#6A92A3';
      p.fillRect(x, y + h * 0.11, w * 0.017, 1);
    }
  }
}

function drawHail(p, w, h, entry, blink) {
  const cx = w * 0.51;
  const cy = h * 0.43;
  const field = p.createRadialGradient(cx, cy, 0, cx, cy, w * 0.52);
  field.addColorStop(0, '#456E71');
  field.addColorStop(0.38, '#162F37');
  field.addColorStop(1, '#080E14');
  p.fillStyle = field;
  p.fillRect(0, 0, w, h);
  // The transmission shows the sender's remote bay with a camera looking down its gantries.
  const shape = (color, points) => {
    p.beginPath();
    points.forEach(([x, y], i) => (i ? p.lineTo(w * x, h * y) : p.moveTo(w * x, h * y)));
    p.closePath();
    p.fillStyle = color;
    p.fill();
  };
  shape('#243337', [[0, 1], [0.41, 0.58], [0.60, 0.58], [1, 1]]);
  for (let i = 5; i >= 0; i -= 1) {
    const depth = 0.78 ** i;
    const left = 0.51 - 0.48 * depth, right = 0.51 + 0.48 * depth;
    const top = 0.44 - 0.40 * depth, bottom = 0.44 + 0.52 * depth;
    shape('#101D22', [[left, bottom], [left, top + 0.09 * depth], [left + 0.09 * depth, top],
      [right - 0.09 * depth, top], [right, top + 0.09 * depth], [right, bottom],
      [right - 0.024 * depth, bottom], [right - 0.024 * depth, top + 0.12 * depth],
      [right - 0.11 * depth, top + 0.037 * depth], [left + 0.11 * depth, top + 0.037 * depth],
      [left + 0.024 * depth, top + 0.12 * depth], [left + 0.024 * depth, bottom]]);
    for (const x of [left + 0.04 * depth, right - 0.055 * depth]) {
      const lamp = p.createRadialGradient(x * w, (top + 0.15 * depth) * h, 0, x * w, (top + 0.15 * depth) * h, h * 0.13 * depth);
      lamp.addColorStop(0, '#FFF4C8');
      lamp.addColorStop(0.22, 'rgba(247,196,136,0.46)');
      lamp.addColorStop(1, 'rgba(247,196,136,0)');
      p.fillStyle = lamp;
      p.fillRect(x * w - h * 0.13 * depth, (top + 0.02 * depth) * h, h * 0.26 * depth, h * 0.26 * depth);
    }
  }
  shape('#727D77', [[0.37, 0.56], [0.42, 0.41], [0.58, 0.40], [0.63, 0.50], [0.61, 0.62], [0.39, 0.63]]);
  shape('#173039', [[0.411, 0.50], [0.440, 0.431], [0.569, 0.428], [0.596, 0.495]]);
  shape('#1C2A2E', [[0.39, 0.557], [0.617, 0.538], [0.607, 0.601], [0.406, 0.615]]);
  p.fillStyle = '#B7FFFF';
  for (const x of [0.405, 0.596]) p.fillRect(w * x, h * 0.563, w * 0.011, h * 0.015);
  for (let y = 0; y < h; y += 4) {
    p.fillStyle = 'rgba(139,205,192,0.10)';
    p.fillRect(0, y, w, 1);
  }
  p.fillStyle = 'rgba(4,16,21,0.80)';
  p.fillRect(w * 0.023, h * 0.065, w * 0.36, h * 0.13);
  label(p, 'INCOMING HAIL  /  LIVE FEED', w * 0.031, h * 0.110, h * 0.032, w * 0.33, '#A4E7DF');
  label(p, entry.name, w * 0.031, h * 0.167, h * 0.043, w * 0.33, '#DCF6F4');
  label(p, 'REPLY REQUESTED', w * 0.97, h * 0.112, h * 0.032, w * 0.26, blink ? '#F5AF8E' : '#C98775', 'right');
}

function clip(pen, words, room) {
  if (pen.measureText(words).width <= room) return words;
  let cut = words;
  while (cut.length > 1 && pen.measureText(`${cut}...`).width > room) cut = cut.slice(0, -1);
  return `${cut}...`;
}

const ctxWords = (entry) => (Number.isFinite(entry.ctx) ? `CTX ${Math.round(entry.ctx)}%` : 'CTX --');

// What each station's middle screen reads of the sessions: its heading, the sessions it lists,
// what it says when there are none, and the line under each name.
const READS = {
  all: { head: 'SESSIONS', pick: (list) => list, none: 'No sessions in this space' },
  need: { head: 'HAILING', pick: (list) => list.filter((entry) => entry.status === 'blocked'), none: 'No one is hailing' },
  working: { head: 'POWER IN USE', pick: (list) => list.filter((entry) => entry.status === 'working'), none: 'Nothing is working' },
  trouble: { head: 'DAMAGE REPORT', pick: (list) => list.filter((entry) => entry.status === 'blocked' || entry.status === 'unknown'), none: 'All sections sound' },
  done: { head: 'CLEARED', pick: (list) => list.filter((entry) => entry.status === 'done'), none: 'Nothing finished yet' },
  idle: { head: 'STANDING BY', pick: (list) => list.filter((entry) => entry.status === 'idle'), none: 'No one standing by' },
};

// The frame of a station's screen: dark, a coloured heading, a thin border; red at red alert.
function screenFrame(pen, w, h, head, red, clear) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = clear ? 'rgba(2,8,18,0.66)' : red ? '#1A0606' : '#04101E';
  pen.fillRect(0, 0, w, h);
  const top = h * 0.13;
  pen.fillStyle = red ? '#C8261C' : '#2A6FB0';
  pen.fillRect(0, 0, w, top);
  text(pen, head, w * 0.06, top * 0.74, { font: fitFont(pen, head, w * 0.88, Math.round(top * 0.62), FACE, 700, 2), color: '#F4F1E6', track: '2px' });
  if (!clear) {
    pen.strokeStyle = red ? '#7A1A14' : '#1D4C7A';
    pen.lineWidth = Math.max(2, w * 0.006);
    pen.strokeRect(pen.lineWidth / 2, pen.lineWidth / 2, w - pen.lineWidth, h - pen.lineWidth);
  }
  return top;
}

function emptyWords(pen, w, h, top) {
  const font = fitFont(pen, EMPTY[0], w * 0.88, Math.round(h * 0.11), FACE, 700);
  const size = parseInt(font.split(' ')[1], 10) || Math.round(h * 0.1);
  text(pen, EMPTY[0], w * 0.06, top + h * 0.08 + size, { font, color: '#FFD45A' });
  text(pen, EMPTY[1], w * 0.06, top + h * 0.08 + size * 2.35, { font, color: '#FFD45A' });
}

// A station's middle screen: the sessions as that station reads them. `shown` is
// { sessions, empty, cloister, blink }.
function drawReading(pen, w, h, reads, shown) {
  const red = shown.cloister;
  const head = reads === 'tally' ? 'SESSIONS BY STATE' : reads === 'ctx' ? 'CONTEXT USED' : READS[reads].head;
  const top = screenFrame(pen, w, h, red && reads !== 'ctx' && reads !== 'tally' ? `RED ALERT  ${head}` : head, red, false);
  if (shown.empty) return emptyWords(pen, w, h, top);
  const all = ranked(shown.sessions);
  const pad = w * 0.06;
  if (reads === 'tally') {
    // Weapons: a count of each state, in big figures.
    const states = ['blocked', 'working', 'idle', 'done', 'unknown'];
    const slot = (w - pad * 2) / states.length;
    const headings = ['HAIL', 'ACTIVE', 'IDLE', 'DONE', 'UNSURE'];
    states.forEach((status, i) => {
      const count = all.filter((entry) => (STATE[entry.status] ? entry.status : 'unknown') === status).length;
      const x = pad + slot * (i + 0.5);
      text(pen, String(count), x, top + h * 0.5, { font: `700 ${Math.round(h * 0.34)}px ${FACE}`, color: count ? STATE[status] : '#33465C', align: 'center' });
      pen.fillStyle = count ? STATE[status] : '#1C2A3A';
      pen.fillRect(x - slot * 0.36, top + h * 0.58, slot * 0.72, h * 0.04);
      label(pen, headings[i], x, top + h * 0.74, h * 0.07, slot * 0.92, '#B8C6D6', 'center');
    });
    return;
  }
  if (reads === 'ctx') {
    // Science: how much of its context each session has used, as bars.
    if (!all.length) return text(pen, 'No sessions in this space', pad, top + h * 0.24, { font: `600 ${Math.round(h * 0.07)}px ${FACE}`, color: '#B8C6D6' });
    const rows = Math.min(all.length, 5);
    const slot = (h - top - h * 0.06) / 5;
    all.slice(0, rows).forEach((entry, i) => {
      const y = top + h * 0.03 + slot * i;
      const size = Math.round(slot * 0.32);
      label(pen, entry.name, pad, y + size, size, w * 0.62, '#F2EEE2');
      const share = Number.isFinite(entry.ctx) ? Math.min(1, Math.max(0, entry.ctx / 100)) : 0;
      pen.fillStyle = '#122236';
      pen.fillRect(pad, y + slot * 0.5, w - pad * 2 - w * 0.18, slot * 0.3);
      pen.fillStyle = share > 0.8 ? '#FF6B5A' : share > 0.5 ? '#FFD45A' : '#4FCB6A';
      pen.fillRect(pad, y + slot * 0.5, (w - pad * 2 - w * 0.18) * share, slot * 0.3);
      text(pen, Number.isFinite(entry.ctx) ? `${Math.round(entry.ctx)}%` : '--', w - pad, y + slot * 0.78, { font: `700 ${size}px ${FACE}`, color: '#B8C6D6', align: 'right' });
    });
    return;
  }
  const list = READS[reads].pick(all);
  if (!list.length) {
    text(pen, READS[reads].none, pad, top + h * 0.2, { font: fitFont(pen, READS[reads].none, w - pad * 2, Math.round(h * 0.075), FACE, 600), color: '#8FA4BC' });
    text(pen, `${all.length} session${all.length === 1 ? '' : 's'} in this space`, pad, top + h * 0.33, { font: `600 ${Math.round(h * 0.06)}px ${FACE}`, color: '#5F7792' });
    return;
  }
  const most = 5;
  const rows = Math.min(list.length, most);
  const slot = (h - top - h * 0.06) / most;
  const size = Math.round(Math.min(slot * 0.42, h * 0.075));
  list.slice(0, rows).forEach((entry, i) => {
    const y = top + h * 0.03 + slot * i;
    const color = STATE[entry.status] ?? STATE.unknown;
    if (entry.status === 'blocked') {
      pen.fillStyle = shown.blink ? 'rgba(200,38,28,0.55)' : 'rgba(200,38,28,0.25)';
      pen.fillRect(pad * 0.5, y + slot * 0.06, w - pad, slot * 0.88);
    }
    pen.fillStyle = color;
    pen.fillRect(pad, y + slot * 0.2, slot * 0.22, slot * 0.6);
    pen.font = `700 ${size}px ${FACE}`;
    text(pen, clip(pen, entry.name, w - pad * 2.4 - slot * 0.3), pad + slot * 0.4, y + slot * 0.5, { font: `700 ${size}px ${FACE}`, color: '#F2EEE2' });
    text(pen, `${WORD[entry.status] ?? WORD.unknown}   ${ctxWords(entry)}`, pad + slot * 0.4, y + slot * 0.5 + size * 1.05, { font: `600 ${Math.round(size * 0.72)}px ${FACE}`, color, track: '1px' });
  });
  if (list.length > rows) text(pen, `and ${list.length - rows} more`, pad, h - h * 0.035, { font: `600 ${Math.round(size * 0.7)}px ${FACE}`, color: '#8FA4BC' });
}

// What the helm and the navigation screen say of the ship's way: docked, impulse, each warp
// factor in turn, standard orbit.
function wayWords(phase, warp) {
  if (phase === 'jump' && warp > 0) return `WARP FACTOR ${warp}`;
  if (phase === 'orbit') return 'STANDARD ORBIT';
  if (phase === 'docked') return 'DOCKED';
  if (phase === 'land') return 'DOCKING';
  return 'IMPULSE';
}

// A tribble's coat: soft tan and cream fur, darker toward the edges.
function drawFur(pen, w, h) {
  pen.fillStyle = '#9A6A3E';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i += 1) {
    const x = hash(i * 3 + 1) * w;
    const y = hash(i * 5 + 2) * h;
    pen.strokeStyle = hash(i) < 0.4 ? '#E6CDA4' : hash(i) < 0.75 ? '#B8834E' : '#6A4524';
    pen.lineWidth = 1.5;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + (hash(i * 7) - 0.5) * 6, y + 4 + hash(i * 11) * 5);
    pen.stroke();
  }
}


function deckShape(g, m, points, y) {
  const shape = polygon(points.map(([x, z]) => [x, -z]));
  const floor = mesh(g, new THREE.ShapeGeometry(shape), m);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = y;
  return floor;
}

function deckFinish(material) {
  const finish = material.clone();
  finish.map = canvasTex(768, 768, (p, w, h) => {
    p.fillStyle = '#DAD0CA';
    p.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i += 1) {
      const value = Math.round(172 + 77 * hash(i + 374));
      p.fillStyle = `rgba(${value},${value},${value},0.19)`;
      p.fillRect(hash(i * 2) * w, hash(i * 5 + 8) * h, 1 + hash(i + 20) * 3, 1);
    }
    for (const { bearing } of stations) {
      const [x, z] = localRound(bearing, 4.83);
      const u = (0.5 + x / (2 * WALL)) * w;
      const v = (0.5 + z / (2 * WALL)) * h;
      const radius = w * 0.09;
      const sheen = p.createRadialGradient(u, v, 0, u, v, radius);
      sheen.addColorStop(0, 'rgba(255,238,216,0.78)');
      sheen.addColorStop(1, 'rgba(255,238,216,0)');
      p.fillStyle = sheen;
      p.fillRect(u - radius, v - radius, 2 * radius, 2 * radius);
    }
    p.strokeStyle = '#AEA19A';
    p.lineWidth = 1;
    for (const r of [3.75, 5.36]) {
      p.beginPath();
      p.arc(w / 2, h / 2, w * r / (2 * WALL), 0, TAU);
      p.stroke();
    }
  });
  return finish;
}

function deckUV(part, flat) {
  const position = part.geometry.attributes.position;
  const uv = [];
  for (let i = 0; i < position.count; i += 1) {
    const z = flat ? -position.getY(i) : position.getZ(i);
    uv.push(0.5 + position.getX(i) / (2 * WALL), 0.5 - z / (2 * WALL));
  }
  part.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}

function bridgeDeck(g, m) {
  const outline = Array.from({ length: 65 }, (_, i) => {
    const a = bearing + (TAU - 2 * bearing) * i / 64;
    return [WALL * Math.sin(a), WALL * Math.cos(a)];
  });
  const floor = deckFinish(m.floor);
  m.floorFinish = floor;
  deckUV(deckShape(g, floor, outline, -0.008), true);
  const rise = tier.y - CY;
  // Draw the tier up to the three straight edges of the lift apron.
  const sillHead = -5.48;
  const sillSide = BRIDGE.DOOR.half;
  const arc = (r, from, to) => Array.from({ length: 57 }, (_, i) => localRound(from + (to - from) * i / 56, r));
  const stop = Math.PI - Math.asin(sillSide / WALL);
  for (const side of [-1, 1]) {
    const run = [...arc(WALL, tier.start, stop), [sillSide, sillHead], [0, sillHead],
      ...arc(tier.inner - 0.035, Math.PI, tier.start)];
    deckUV(deckShape(g, floor, run.map(([x, z]) => [side * x, z]), rise), true);
  }
  sweep(g, m.black, [[tier.inner, 0], [tier.inner, rise]], tier.start, TAU - tier.start);
  sweep(g, m.chrome, [[tier.inner - 0.028, rise - 0.027], [tier.inner - 0.022, rise + 0.004], [tier.inner + 0.055, rise + 0.004]], tier.start, TAU - tier.start);
  sweep(g, m.violet, [[tier.inner - 0.014, 0.044], [tier.inner - 0.014, 0.068]], tier.start, TAU - tier.start);
  // Two flush runs meet the lit command platform and open out beside the helm seats.
  const portEdge = [[0.96, 1.02], [1.42, 1.69], [1.54, 2.46], [1.64, 3.23], [1.67, 3.81]];
  const outboardEdge = [[1.62, 0.38], [2.35, 1.36], [2.69, 2.31], [2.73, 3.16], [2.62, 3.87]];
  for (const side of [-1, 1]) {
    const orient = (points) => points.map(([x, z]) => [side * x, z]);
    deckShape(g, m.chrome, orient([...portEdge, ...outboardEdge.slice().reverse()]), 0.004);
    for (let i = 1; i < portEdge.length; i += 1) {
      const panel = [portEdge[i - 1], outboardEdge[i - 1], outboardEdge[i], portEdge[i]];
      const center = panel.reduce(([x, z], [px, pz]) => [x + px / 4, z + pz / 4], [0, 0]);
      deckShape(g, m.deckLens, orient(panel.map(([x, z]) => [x * 0.95 + center[0] * 0.05, z * 0.95 + center[1] * 0.05])), 0.009);
    }
  }
  for (const [a, b] of [[bearing, Math.PI - 0.165], [-Math.PI + 0.165, -bearing]]) {
    sweep(g, m.wall, [[WALL, 0.1], [WALL, 2.78], [WALL - 0.28, 3.1]], a, b, 52);
    sweep(g, m.trim, [[WALL - 0.055, 0.17], [WALL - 0.055, 0.32]], a, b, 52);
    sweep(g, m.chrome, [[WALL - 0.19, 2.72], [WALL - 0.15, 2.89]], a, b, 52);
  }
  deckShape(g, m.ceiling, outline, 3.11);
  // The white annulus carries a cove, thin blue panel joints, and the central teal lens.
  sweep(g, m.ceiling, [[1.78, 3.069], [2.02, 3.013], [3.62, 3.002], [4.14, 3.075], [4.24, 3.11]]);
  sweep(g, m.trim, [[1.775, 3.075], [1.80, 3.057], [1.87, 3.04]]);
  sweep(g, m.shell, [[1.81, 3.054], [2.01, 3.008], [2.17, 3.008]]);
  sweep(g, m.pale, [[3.81, 3.025], [4.045, 3.055]]);
  const lens = [0.0, 0.34, 0.67, 0.89, 1.02];
  sweep(g, m.dome, lens.map((r) => [r, 2.76 + 0.13 * r * r]), 0, TAU, 44);
  sweep(g, m.chrome, [[1.01, 2.89], [1.12, 2.89], [1.16, 2.98], [1.15, 3.08]], 0, TAU, 48);
  sweep(g, m.pale, [[1.085, 2.887], [1.12, 2.89]], 0, TAU, 48);
  for (let i = 0; i < 12; i += 1) {
    const lamp = group(g, '', 0, 0, 0, i * TAU / 12);
    drum(lamp, m.chrome, 0.086, 0.079, 0.041, 0, 2.977, 1.31, 12);
    drum(lamp, m.lens, 0.059, 0.059, 0.012, 0, 2.95, 1.31, 12);
    block(lamp, m.pale, 0.008, 0.008, 0.94, 0, 2.993, 3.04);
  }
}

// A rail round the well, oval in section (half its width, half its height), its ends closed round.
function handrail(g, m, r, y, wide, tall, a, b) {
  const [x, z] = LOCAL_PLATFORM;
  const reach = Math.min(wide, 0.034) / r;
  const stops = [];
  for (let i = 0; i <= 5; i += 1) stops.push([a - reach * Math.cos(i * Math.PI / 10), Math.sin(i * Math.PI / 10)]);
  for (let i = 1; i < 28; i += 1) stops.push([a + (b - a) * i / 28, 1]);
  for (let i = 5; i >= 0; i -= 1) stops.push([b + reach * Math.cos(i * Math.PI / 10), Math.sin(i * Math.PI / 10)]);
  return surface(g, m, stops.map(([turn, full]) => Array.from({ length: 21 }, (_, i) => {
    const c = Math.cos(i * TAU / 20);
    const s = Math.sin(i * TAU / 20);
    const out = r + full * wide * Math.sign(c) * Math.abs(c) ** 0.7;
    return [x + out * Math.sin(turn), y + full * tall * Math.sign(s) * Math.abs(s) ** 0.8, z + out * Math.cos(turn)];
  })));
}

function command(g, m) {
  const [x, z] = LOCAL_PLATFORM;
  const y = platform.at[1] - CY;
  const r = platform.radius;
  const span = [0, TAU, 72, LOCAL_PLATFORM];
  sweep(g, m.black, [[r - 0.03, 0], [r - 0.03, 0.141], [r, 0.155]], ...span);
  sweep(g, m.violet, [[r - 0.024, 0.055], [r - 0.024, 0.076]], ...span);
  sweep(g, m.chrome, [[r, 0.151], [r + 0.003, y - 0.026], [r - 0.026, y]], ...span);
  drum(g, m.edge, r + 0.012, r + 0.012, 0.028, x, y - 0.017, z, 96);
  for (let ring = 0; ring < DECK_RINGS.length; ring += 1) {
    const inner = ring ? DECK_RINGS[ring - 1] + 0.018 : 0.12;
    const outer = DECK_RINGS[ring] - 0.018;
    const sectors = [4, 8, 8][ring];
    const offset = ring === 1 ? Math.PI / 8 : 0;
    for (let i = 0; i < sectors; i += 1) {
      const a = offset + i * TAU / sectors;
      const b = offset + (i + 1) * TAU / sectors;
      sweep(g, m.deckLens, [[inner, y], [outer, y]], a + 0.016 / outer, b - 0.016 / outer, 10, LOCAL_PLATFORM);
    }
  }
  for (const [a, b] of platform.rail) {
    handrail(g, m.wood, r - 0.078, y + 0.86, 0.072, 0.027, a, b);
    handrail(g, m.chrome, r - 0.066, y + 0.494, 0.011, 0.0235, a, b);
    for (const turn of [a, (a + b) / 2, b]) {
      const stand = group(g, '', x + (r - 0.095) * Math.sin(turn), y, z + (r - 0.095) * Math.cos(turn), turn);
      block(stand, m.chrome, 0.095, 0.03, 0.18, 0, 0.015, 0);
      const post = lathe(stand, m.shell, [[0.044, -0.405], [0.044, -0.391], [0.038, -0.381], [0.029, -0.369], [0.025, -0.345], [0.025, 0.345], [0.029, 0.375], [0.038, 0.397], [0.045, 0.417]]);
      post.position.y = 0.425;
      post.rotation.x = -0.035;
    }
  }
  // A swept pedestal and open shell wrap the seat, leaving the black back and headrest exposed.
  const chair = group(g, 'enterprise-bridge-chair', x, y, z);
  const foot = polygon([[-0.28, 0], [0.31, 0], [0.11, 0.1], [-0.05, 0.37], [-0.25, 0.42], [-0.31, 0.26]], 0.13);
  const base = solid(chair, m.shell, foot, 0.37, 0.028, 0.045);
  base.rotation.y = -Math.PI / 2;
  base.position.x = 0.185;
  block(chair, m.trim, 0.43, 0.033, 0.59, 0, 0.016, 0);
  cushion(chair, m.shell, 0.68, 0.77, 0.062, 0, 0.79, -0.33, -0.10, { r: 0.038, corner: 0.15, puff: 0.006 });
  cushion(chair, m.porcelain, 0.44, 0.42, 0.018, 0, 0.72, -0.359, -0.10, { r: 0.016, corner: 0.09, puff: 0.008 });
  cushion(chair, m.cushion, 0.576, 0.64, 0.085, 0, 0.86, -0.256, -0.10, { r: 0.046, puff: 0.018 });
  cushion(chair, m.cushion, 0.56, 0.21, 0.09, 0, 1.215, -0.291, -0.10, { r: 0.05, corner: 0.085, puff: 0.012 });
  cushion(chair, m.cushion, 0.565, 0.57, 0.075, 0, 0.43, 0.004, -Math.PI / 2 + 0.055, { r: 0.044, puff: 0.014 });
  cushion(chair, m.seam, 0.54, 0.028, 0.011, 0, 0.485, 0.286);
  const side = polygon([
    [-0.34, 0.873], [0.39, 0.873], [0.4, 0.8], [0.34, 0.77], [0.26, 0.61], [0.16, 0.48], [0.04, 0.397],
    [-0.17, 0.4], [-0.32, 0.49], [-0.36, 0.57], [-0.23, 0.52], [-0.03, 0.49], [0.087, 0.53], [0.192, 0.65],
    [0.251, 0.777], [-0.34, 0.783],
  ], 0.05);
  for (const s of [-1, 1]) {
    const arm = solid(chair, m.shell, side, 0.074, 0.015, 0.026);
    arm.rotation.y = -Math.PI / 2;
    arm.position.x = s * 0.34 + 0.037;
    block(chair, m.trim, 0.109, 0.019, 0.26, s * 0.34, 0.883, 0.18);
    const control = face(g, 0.091, 0.222, (p, w, h) => instrumentFace(p, w, h, s === 1 ? 'COMM' : 'VIEW', 4),
      x + s * 0.34, y + 0.895, z + 0.18, -Math.PI / 2, 630);
    control.name = s === 1 ? 'enterprise-bridge-chair-comms' : 'enterprise-bridge-chair-view';
    block(chair, m.chrome, 0.032, 0.026, 0.28, s * 0.393, 0.793, 0.08);
  }
  bake(chair);
}

function chairSwivel(g, m, x, y, z, turn, color, name = '') {
  const chair = group(g, name, x, y, z, turn);
  lathe(chair, m.trim, [[0, 0.036], [0.07, 0.036], [0.083, 0.043], [0.086, 0.054], [0.082, 0.066], [0.066, 0.084], [0.056, 0.1], [0.052, 0.12], [0, 0.12]], 18);
  lathe(chair, m.chrome, [[0.046, 0.11], [0.048, 0.118], [0.048, 0.236], [0.044, 0.243], [0.034, 0.246], [0.034, 0.36], [0.037, 0.385], [0.05, 0.408], [0.085, 0.422], [0.12, 0.428]], 18);
  // Five tapered feet on casters.
  for (let i = 0; i < 5; i += 1) {
    const spoke = group(chair, '', 0, 0, 0, i * TAU / 5 + Math.PI / 5);
    const foot = mesh(spoke, () => {
      const arm = roundedBox(0.056, 0.036, 0.29, 0.013);
      const at = arm.attributes.position;
      for (let k = 0; k < at.count; k += 1) at.setX(k, at.getX(k) * (0.82 - at.getZ(k) * 1.2));
      return arm;
    }, m.chrome);
    foot.rotation.x = 0.11;
    foot.position.set(0, 0.058, 0.146);
    drum(spoke, m.black, 0.021, 0.021, 0.046, 0, 0.021, 0.268, 14).rotation.z = Math.PI / 2;
  }
  cushion(chair, m.chrome, 0.49, 0.46, 0.028, 0, 0.429, 0, -Math.PI / 2, { r: 0.022, corner: 0.11 });
  cushion(chair, color, 0.49, 0.47, 0.064, 0, 0.466, 0.02, -Math.PI / 2 + 0.045, { r: 0.04, corner: 0.11, puff: 0.014 });
  const top = name ? 1.12 : 0.987;
  const back = [[-0.248, 0.442], [0.248, 0.442], [0.291, 0.65], [0.263, top + 0.038], [-0.263, top + 0.038], [-0.291, 0.65]];
  const shell = padded(chair, color, () => polygon(back, 0.12), 0.144, 0.056, 0.012);
  shell.position.z = -0.276;
  shell.rotation.x = -0.11;
  // The lumbar bar and the seam stand on the rear of the padded back.
  cushion(chair, m.trim, 0.31, 0.043, 0.018, 0, 0.565, -0.362, -0.11);
  cushion(chair, color, 0.43, 0.42, 0.032, 0, 0.735, -0.27, -0.11, { r: 0.026, puff: 0.01 });
  const seam = block(chair, m.seam, 0.31, 0.009, 0.01, 0, 0.898, -0.397);
  seam.rotation.x = -0.11;
  if (name) bake(chair);
}

// The console's single shell and bumper share a shallow bow curve. Each cross-section changes
// depth at the outer roll so the end hoods and black worktop close over the white moulding.
const bow = (x) => HELM_Z - 0.112 * x * x;
function benchLoft(g, m, profile, half = helm.width / 2) {
  const rows = Array.from({ length: 49 }, (_, i) => {
    const x = half * (2 * i / 48 - 1);
    const end = Math.abs(x) / half;
    return profile.map(([z, y]) => [x, y - 0.045 * end ** 3, bow(x) + z * (1 - 0.21 * end ** 6)]);
  });
  return surface(g, m, rows);
}

function tablet(g, m, name, w, h, x, y, z, draw, tilt = -1.09) {
  const panel = group(g, name, x, y, z, FACING_AFT);
  panel.rotation.order = 'YXZ';
  panel.rotation.x = tilt;
  cushion(panel, m.chrome, w, h, 0.04, 0, 0, 0, 0);
  const plate = face(panel, w - 0.074, h - 0.056, draw, 0, 0, 0.055, 0, 410);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i += 1) {
      block(panel, m.edge, 0.013, 0.009, 0.006, s * (w / 2 - 0.012), h * (0.36 - i * 0.1), 0.046);
    }
  }
  bake(panel);
  return plate.material.map;
}

function helmConsole(g, m) {
  benchLoft(g, m.helmShell, [[-0.49, 0.904], [-0.48, 0.864], [-0.425, 0.818], [0.31, 0.859], [0.425, 0.892], [0.478, 0.932], [0.49, 0.985]]);
  benchLoft(g, m.black, [[-0.468, 0.89], [-0.46, 0.914], [0.38, 1.024], [0.45, 1.013], [0.47, 0.998], [0.47, 0.980]], 1.92);
  benchLoft(g, m.trim, [[-0.445, 0.840], [-0.475, 0.826], [-0.458, 0.804]], 1.96);
  benchLoft(g, m.violet, [[-0.481, 0.828], [-0.482, 0.810]], 1.82);
  const bumper = Array.from({ length: 13 }, (_, i) => {
    const x = 2.02 * (2 * i / 12 - 1);
    return [x, 0.902 - 0.057 * (Math.abs(x) / 2) ** 3, bow(x) + 0.512 - 0.08 * (Math.abs(x) / 2) ** 6];
  });
  rod(g, m.chrome, bumper, 0.025, 36, 8);
  for (const s of [-1, 1]) {
    const x = s * 1.946;
    cushion(g, m.shell, 0.098, 0.096, 0.49, x, 0.896, bow(x) - 0.18, 0.19);
    const rail = [[x, 0.853, bow(x) + 0.45], [s * 2.085, 0.851, bow(x) + 0.29], [s * 2.088, 0.845, bow(x) + 0.04], [x, 0.834, bow(x) - 0.28]];
    rod(g, m.chrome, rail, 0.021, 12, 8);
  }
  cushion(g, m.helmShell, 0.34, 0.046, 0.081, 0, 0.921, HELM_Z + 0.464);
  const pedestal = group(g, '', 0, 0, HELM_Z + 0.15);
  const foot = solid(pedestal, m.trim, roundShape(0.68, 0.52, 0.16), 0.075, 0.014, 0.032);
  foot.rotation.x = -Math.PI / 2;
  pillar(pedestal, m.helmShell, [[0.07, 0.31, 0.22, 0.02], [0.29, 0.234, 0.21, 0.045], [0.853, 0.33, 0.22, 0.08]], 0.075, 10);
  drum(pedestal, m.chrome, 0.18, 0.19, 0.032, 0, 0.084, 0, 20);

  const throttles = [];
  const displays = [];
  for (const s of [-1, 1]) {
    const id = s === 1 ? 'helm' : 'nav';
    const x = s * 0.89;
    const tabletBase = group(g, '', x, 0.94, bow(x) - 0.015, FACING_AFT);
    const wedge = polygon([[-0.235, 0], [0.22, 0], [0.22, 0.193], [-0.235, 0.018]]);
    const mount = solid(tabletBase, m.edge, wedge, 0.62, 0.013, 0.018);
    mount.position.x = -0.31;
    mount.rotation.y = Math.PI / 2;
    for (let vent = 0; vent < 4; vent += 1) {
      block(tabletBase, m.black, 0.35, 0.008, 0.009, 0, 0.096 + 0.018 * vent, -0.235);
    }
    displays.push({ id, map: tablet(g, m, `enterprise-bridge-${id}`, 0.63, 0.46, x, 1.066, bow(x) + 0.001,
      (p, w, h) => driveDisplay(p, w, h, id, 'docked', 0)) });
    const panel = s * 1.57;
    const desk = group(g, '', panel, 0.945, bow(panel) - 0.09, FACING_AFT);
    face(desk, 0.543, 0.54, (p, w, h) => instrumentFace(p, w, h, s === 1 ? 'MANOEUVRE' : 'NAV SYSTEMS', 6 + s),
      0, 0, 0, -1.39, 330);

    const bar = s * 1.25;
    const standard = group(g, '', bar, 1.022, bow(bar) + 0.17);
    block(standard, m.chrome, 0.12, 0.038, 0.105, 0, 0, 0);
    cushion(standard, m.porcelain, 0.044, 0.29, 0.033, 0, 0.151, 0.025, 0.15);
    cushion(standard, m.porcelain, 0.31, 0.026, 0.038, s * 0.135, 0.29, 0.047);
    block(standard, m.lens, 0.261, 0.007, 0.022, s * 0.132, 0.274, 0.053);
    const tx = s * 0.27;
    const throttleAt = group(g, '', tx, 1.048, bow(tx) + 0.22);
    drum(throttleAt, m.chrome, 0.061, 0.078, 0.032, 0, -0.006, 0, 14);
    const stalk = group(throttleAt, `enterprise-bridge-${id}-throttle`);
    drum(stalk, m.chrome, 0.023, 0.041, 0.14, 0, 0.075, 0, 12);
    cushion(stalk, m.porcelain, 0.082, 0.112, 0.057, 0, 0.176, -0.022, 0.12);
    const collar = drum(stalk, m.trim, 0.036, 0.043, 0.022, 0, 0.182, 0.044, 14);
    collar.rotation.x = Math.PI / 2;
    const cap = mesh(stalk, new THREE.SphereGeometry(0.035, 24, 12, 0, TAU, 0, Math.PI / 2), m.throttleRed);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(0, 0.182, 0.055);
    drum(stalk, m.trim, 0.026, 0.025, 0.015, 0, 0.186, -0.047, 12).rotation.x = Math.PI / 2;
    drum(stalk, m.black, 0.016, 0.019, 0.007, 0, 0.186, -0.056, 12).rotation.x = Math.PI / 2;
    throttles.push(stalk);
    chairSwivel(g, m, s * helm.seatAt, 0, helm.seatZ - CZ, 0, m.leather, `enterprise-bridge-${id}-seat`);
  }
  const scanner = group(g, 'enterprise-bridge-round-scanner', 0, 1.028, HELM_Z - 0.006, FACING_AFT);
  scanner.rotation.order = 'YXZ';
  scanner.rotation.x = -1.18;
  const scan = drum(scanner, m.chrome, 0.208, 0.22, 0.048, 0, 0, 0, 56);
  scan.rotation.x = Math.PI / 2;
  const scanMaterial = basic('#FFFFFF');
  scanMaterial.map = canvasTex(256, 256, (p, w, h) => scannerFace(p, w, h, 'COURSE SCANNER', 0, true));
  const circle = mesh(scanner, new THREE.CircleGeometry(0.187, 56), scanMaterial);
  circle.position.z = 0.028;

  const keys = [];
  const keyBank = group(g, '', 0, 0.958, HELM_Z - 0.338, FACING_AFT);
  keyBank.rotation.order = 'YXZ';
  keyBank.rotation.x = -0.87;
  block(keyBank, m.black, 0.458, 0.193, 0.039, 0, -0.012, 0.012);
  face(keyBank, 0.375, 0.043, (p, w, h) => {
    panelBase(p, w, h, '');
    label(p, 'SESSION SELECT', w / 2, h * 0.73, h * 0.58, w * 0.87, '#BCDFE4', 'center');
  }, 0, 0.067, 0.034, 0, 440);
  for (let i = 0; i < KEYS; i += 1) {
    const key = block(keyBank, basic(REST), 0.103, 0.038, 0.024, (i % 3 - 1) * 0.128, 0.025 - Math.floor(i / 3) * 0.064, 0.037);
    key.name = `enterprise-bridge-key-${i + 1}`;
    keys.push(key);
  }
  return { displays, throttles, scanner, scanMap: scanMaterial.map, keys };
}

function driveDisplay(p, w, h, id, phase, warp) {
  const nav = id === 'nav';
  dataSpan(p, w, h, nav ? 'NAVIGATION  /  COURSE' : 'HELM  /  PROPULSION', nav ? 'target' : 'power', nav ? 14 : 11, warp / 3);
  p.fillStyle = '#102630';
  p.fillRect(w * 0.043, h * 0.735, w * 0.914, h * 0.164);
  label(p, wayWords(phase, warp), w * 0.078, h * 0.85, h * 0.081, w * 0.49, '#A9EAE2');
  label(p, nav ? 'RETURN' : 'DEPART', w * 0.925, h * 0.85, h * 0.081, w * 0.28, '#9CD5DF', 'right');
}

function divider(g, m, x, y, z, turn, width = 0.82, height = 2.29) {
  const glass = group(g, '', x, y, z, turn);
  rim(glass, m.chrome, width + 0.055, height + 0.06, 0.029, 0.04, 0, height / 2, 0, 0.034);
  block(glass, m.glass, width - 0.011, height - 0.018, 0.008, 0, height / 2, 0.015);
  const etch = sign(glass, width - 0.065, height - 0.10, circuit,
    { y: height / 2, z: 0.038, transparent: true, double: true, ppm: 300 });
  etch.material.depthWrite = false;
  etch.renderOrder = 3;
  block(glass, m.pale, 0.009, height - 0.14, 0.009, width * 0.43, height / 2, 0.042);
  block(glass, m.trim, width - 0.035, 0.028, 0.055, 0, height * 0.47, 0.025);
  block(glass, m.edge, width + 0.08, 0.042, 0.12, 0, 0, 0.014);
}

function forwardViewer(g, m) {
  const [wide, tall] = viewer.span;
  const [, y, z] = viewer.at;
  const front = group(g, 'enterprise-forward-bulkhead', 0, y - CY, z - CZ, FACING_AFT);
  const side = Math.sqrt(WALL * WALL - (z - CZ) ** 2);
  block(front, m.wall, side * 2, 0.275, 0.18, 0, -1.515, -0.075);
  block(front, m.ceiling, side * 2, 0.126, 0.225, 0, 1.444, -0.07);
  for (const s of [-1, 1]) {
    const x = s * (side + wide / 2) / 2;
    block(front, m.wall, side - wide / 2 + 0.026, 2.9, 0.16, x, -0.08, -0.081);
    block(front, m.ceiling, 0.51, 0.24, 0.44, s * (side - 0.255), 1.325, 0.037);
    divider(front, m, s * (wide / 2 + 0.43), -1.35, 0.063, 0, 0.39, 2.46);
  }
  const screen = mesh(front, new THREE.PlaneGeometry(wide, tall), basic('#132A32'));
  screen.name = 'enterprise-bridge-main-viewer';
  screen.userData.outside = 'screen';
  screen.userData.view = 'forward';
  const live = group(front, 'enterprise-bridge-live-feed');
  live.add(screen);
  const telemetry = warpTelemetry(live, wide, tall);
  rim(front, m.shell, wide + 0.46, tall + 0.30, 0.235, 0.245, 0, -0.006, -0.004, 0.083);
  rim(front, m.edge, wide + 0.135, tall + 0.13, 0.076, 0.165, 0, 0, 0.083, 0.024);
  rim(front, m.lens, wide + 0.075, tall + 0.077, 0.018, 0.126, 0, 0, 0.11, 0.008);

  sign(live, wide - 0.16, tall - 0.12, (p, w, h) => {
    const draw = (right) => {
      p.save();
      const start = right ? w * 0.856 : w * 0.014;
      p.translate(start, 0);
      p.fillStyle = 'rgba(22,104,105,0.36)';
      p.strokeStyle = 'rgba(135,233,225,0.48)';
      p.beginPath();
      p.moveTo(0, h * 0.021);
      p.lineTo(w * 0.13, h * 0.021);
      p.lineTo(w * 0.13, h * 0.26);
      p.lineTo(w * 0.064, h * 0.19);
      p.lineTo(0, h * 0.153);
      p.closePath();
      p.fill();
      p.stroke();
      label(p, right ? 'B4' : 'ACS', w * 0.017, h * 0.073, h * 0.026, w * 0.08, '#C4FBF2');
      label(p, right ? '004' : 'EPS', w * 0.017, h * 0.112, h * 0.019, w * 0.08, '#9CE1DA');
      for (let i = 0; i < 9; i += 1) {
        p.fillStyle = i % 3 ? '#74B2AC' : '#D2F4DE';
        p.fillRect(w * (0.055 + (i % 3) * 0.018), h * (0.079 + Math.floor(i / 3) * 0.024), w * 0.008, 1);
      }
      p.restore();
    };
    draw(false);
    draw(true);
    label(p, 'NCC-1701   /   FORWARD', w * 0.967, h * 0.955, h * 0.021, w * 0.26, '#A0D1CC', 'right');
  }, { z: 0.019, ppm: 150, transparent: true, fog: false });

  const hail = sign(front, wide, tall, () => {}, { z: 0.042, ppm: 155, fog: false });
  hail.name = 'enterprise-bridge-incoming-hail';
  hail.renderOrder = 4;
  hail.visible = false;
  const alarm = basic('#643D3E');
  for (const s of [-1, 1]) {
    block(front, m.chrome, 0.155, 0.108, 0.04, s * (wide / 2 + 0.27), 1.134, 0.12);
    block(front, alarm, 0.114, 0.044, 0.041, s * (wide / 2 + 0.27), 1.134, 0.125);
  }
  const phaserMat = basic('#FF6340', { additive: true, fog: false });
  const phasers = [-1, 1].map((s) => {
    const x = s * wide * 0.447;
    const dy = tall * 0.46;
    const beam = mesh(front, new THREE.PlaneGeometry(Math.hypot(x, dy), 0.031), phaserMat);
    beam.position.set(x / 2, -dy / 2, 0.034);
    beam.rotation.z = Math.atan2(dy, -x);
    beam.renderOrder = 3;
    beam.visible = false;
    return beam;
  });
  return { telemetry, screen, live, hail, alarm, phasers, phaserMat };
}

function consoleColumn(g, m, x, z, turn, floor) {
  const c = group(g, '', x, floor, z, turn);
  const shape = polygon([[-0.22, 0.08], [0.22, 0.08], [0.20, 0.82], [0.168, 1.24], [0.090, 2.45],
    [-0.09, 2.45], [-0.168, 1.24], [-0.20, 0.82]]);
  solid(c, m.shell, shape, 0.17, 0.014, 0.024);
  drum(c, m.trim, 0.212, 0.258, 0.12, 0, 0.075, 0.075, 16);
  const base = drum(c, m.wall, 0.218, 0.222, 0.72, 0, 0.491, 0.081, 12);
  base.scale.z = 0.62;
  const seam = drum(c, m.chrome, 0.216, 0.216, 0.016, 0, 0.58, 0.081, 12);
  seam.scale.z = 0.64;
  const collar = drum(c, m.chrome, 0.176, 0.218, 0.20, 0, 0.938, 0.08, 12);
  collar.scale.z = 0.63;
  const plate = polygon([[-0.148, 1.275], [0.148, 1.275], [0.098, 2.12], [-0.098, 2.12]]);
  solid(c, m.trim, plate, 0.02).position.z = 0.167;
  face(c, 0.177, 0.48, (p, w, h) => instrumentFace(p, w, h, 'POWER', 12), 0, 1.829, 0.19, 0, 410);
  cushion(c, m.trim, 0.32, 0.18, 0.024, 0, 1.14, 0.164, -0.18);
  face(c, 0.287, 0.15, (p, w, h) => instrumentFace(p, w, h, 'SYSTEMS', 2), 0, 1.141, 0.202, -0.18, 350);
  block(c, m.lens, 0.031, 0.28, 0.012, 0, 1.43, 0.203);
  block(c, m.trim, 0.165, 0.116, 0.044, 0, 2.224, 0.174);
  for (let i = 0; i < 2; i += 1) {
    const mount = drum(c, m.chrome, 0.036, 0.039, 0.027, 0, 2.2 + i * 0.052, 0.208, 10);
    mount.rotation.x = Math.PI / 2;
    const lamp = drum(c, m.lens, 0.024, 0.024, 0.011, 0, 2.2 + i * 0.052, 0.227, 10);
    lamp.rotation.x = Math.PI / 2;
  }
  glow(c, '#FFDCB5', 0.24, 0, 2.227, 0.244, 0.48);
  for (let i = 0; i < 3; i += 1) block(c, m.pale, 0.099, 0.012, 0.012, 0, 0.185 + 0.024 * i, 0.184);
}

function localRound(a, r) {
  return [r * Math.sin(a), r * Math.cos(a)];
}

function receiver(g, m) {
  const part = findable(g, 'enterprise-bridge-earpiece', [-0.4, 1.00, 0.63], [0.16, 0.11, 0.13]);
  const cap = drum(part, m.chrome, 0.022, 0.025, 0.026, 0, 0.012, 0, 12);
  cap.rotation.z = 0.62;
  rod(part, m.black, [[0, 0.024, 0], [-0.014, 0.056, 0.011], [-0.017, 0.056, 0.055], [0.004, 0.037, 0.069]], 0.008, 8, 6);
  block(part, m.teal, 0.011, 0.009, 0.012, -0.018, 0.039, 0.005);
}

function scienceHood(g, m) {
  const hood = group(g, 'enterprise-bridge-science', 0.37, 1.0, 0.55, -0.14);
  drum(hood, m.chrome, 0.055, 0.086, 0.151, 0, 0.073, 0, 16);
  const optic = group(hood, '', 0, 0.168, 0.018);
  optic.rotation.x = Math.PI * 0.31;
  drum(optic, m.black, 0.118, 0.057, 0.168, 0, 0.059, 0, 24);
  drum(optic, m.chrome, 0.125, 0.12, 0.026, 0, 0.149, 0, 24);
  drum(optic, m.edge, 0.106, 0.108, 0.013, 0, 0.164, 0, 24);
  const light = basic('#70CAEC');
  drum(optic, light, 0.081, 0.081, 0.009, 0, 0.174, 0, 20);
  return light;
}

function wallStation(g, m, station, seed, ready) {
  const { name, width, bearing: a, reads, upper } = station;
  const [x, z] = localRound(a, WALL - 0.29);
  const stand = group(g, '', x, tier.y - CY, z, a + Math.PI);
  const w = width - 0.078;
  const slug = BRIDGE.slug(name);
  block(stand, m.wall, w + 0.04, 2.44, 0.065, 0, 1.28, 0.047);
  block(stand, m.trim, w - 0.025, 0.428, 0.037, 0, 2.136, 0.121);
  const upperMap = face(stand, w - 0.101, 0.344,
    (p, pw, ph) => dataSpan(p, pw, ph, name.toUpperCase(), upper, seed),
    0, 2.137, 0.154, 0, 385).material.map;

  block(stand, m.edge, w - 0.033, 0.069, 0.086, 0, 1.836, 0.15);
  face(stand, w - 0.095, 0.045, (p, pw, ph) => instrumentFace(p, pw, ph, 'DATA BUS', seed), 0, 1.838, 0.195, 0, 310);
  block(stand, m.chrome, w - 0.075, 0.058, 0.121, 0, 1.735, 0.19);
  for (const level of [1.734, 2.435]) {
    const lamps = level > 2 ? 6 : 11;
    for (let i = 0; i < lamps; i += 1) {
      const lx = (i / (lamps - 1) - 0.5) * (w - 0.2);
      const zz = level > 2 ? 0.125 : 0.256;
      drum(stand, m.trim, 0.033, 0.026, 0.018, lx, level, zz, 6).rotation.x = Math.PI / 2;
      const lens = mesh(stand, new THREE.CircleGeometry(0.022, 16), i % 6 === 4 ? m.amber : m.lens);
      lens.position.set(lx, level, zz + 0.01);
    }
  }
  const wash = mesh(stand, new THREE.PlaneGeometry(w - 0.055, 0.22), m.stationWash);
  wash.position.set(0, 1.663, 0.278);
  wash.rotation.x = -0.38;
  const screens = group(stand, '', 0, 1.385, 0.188);
  screens.rotation.x = -0.1;
  block(screens, m.edge, w - 0.046, 0.535, 0.085, 0, 0, 0.04);
  const sw = w / 3.37;
  const maps = [];
  for (const k of [-1, 0, 1]) {
    const sx = k * (sw + 0.048);
    block(screens, m.chrome, sw, 0.437, 0.021, sx, 0, 0.101);
    const map = face(screens, sw - 0.062, 0.363, (p, pw, ph) => {
      if (!k) drawReading(p, pw, ph, reads, ready);
      else if (name === 'Sensors' && k === -1) scannerFace(p, pw, ph, 'RANGE', 0);
      else dataSpan(p, pw, ph, k === -1 ? 'CHANNEL 01' : 'CHANNEL 02', upper, seed + k);
    }, sx, 0.003, 0.126, 0, 450).material.map;
    maps.push(map);
    block(screens, m.lens, 0.011, 0.125, 0.008, sx + sw * 0.466, 0.032, 0.119);
  }
  const desk = group(stand, '', 0, 0.86, 0.39);
  desk.rotation.x = -1.36;
  cushion(desk, m.shell, w - 0.008, 0.594, 0.11, 0, 0, 0, 0, { r: 0.03, corner: 0.05 });
  block(desk, m.black, w - 0.073, 0.53, 0.02, 0, 0, 0.123);
  const action = station.hood || name === 'Communications'
    ? '' : `enterprise-bridge-station-${slug}`;
  const left = face(desk, w * 0.52, 0.432, (p, pw, ph) => instrumentFace(p, pw, ph, name.toUpperCase(), seed), -w * 0.18, 0, 0.139, 0, 430);
  left.name = action || (name === 'Communications' ? 'enterprise-bridge-comms' : '');
  face(desk, w * 0.342, 0.428, (p, pw, ph) => dataSpan(p, pw, ph, 'SYSTEMS', upper, seed),
    w * 0.277, 0, 0.139, 0, 400);
  const workLight = mesh(desk, new THREE.PlaneGeometry(w - 0.065, 0.21), m.stationWash);
  workLight.position.set(0, 0.13, 0.142);
  block(stand, m.black, w - 0.13, 0.15, 0.095, 0, 0.681, 0.486);
  for (let i = 0; i < 4; i += 1) block(stand, m.trim, w * 0.82, 0.013, 0.024, 0, 0.617 + 0.025 * i, 0.537);
  for (const s of [-1, 1]) {
    const leg = block(stand, m.wall, 0.09, 0.65, 0.19, s * (w / 2 - 0.114), 0.348, 0.398);
    leg.rotation.x = 0.18;
  }

  const [sx, sz] = localRound(a, 4.95);
  chairSwivel(g, m, sx, tier.y - CY, sz, a, seed % 3 ? m.cushion : m.leather);
  if (name === 'Communications') receiver(stand, m);
  return { upperMap, maps, scope: station.hood ? scienceHood(stand, m) : null };
}

function standingConsole(g, m, side) {
  const [x, z] = localRound(side * 2.34, 3.42);
  const pedestal = group(g, '', x, 0, z, side * 0.69);
  const tapered = (scale, y, dz) => [y, 0.26 * scale, 0.21 * scale, dz];
  pillar(pedestal, m.shell, [tapered(1, 0.03, 0), tapered(0.79, 0.24, -0.038), tapered(0.55, 0.66, 0.04), tapered(0.92, 1.02, 0.14)], 0.055);
  const table = group(pedestal, '', 0, 1.055, 0.163);
  table.rotation.x = -1.21;
  cushion(table, m.shell, 0.91, 0.52, 0.07, 0, 0, 0, 0, { r: 0.034, corner: 0.09 });
  cushion(table, m.black, 0.835, 0.441, 0.025, 0, 0, 0.079, 0, { r: 0.01 });
  face(table, 0.524, 0.369, (p, w, h) => scannerFace(p, w, h, side > 0 ? 'MISSION OPS' : 'TACTICAL', side),
    -0.129, 0, 0.118, 0, 370);
  face(table, 0.23, 0.369, (p, w, h) => instrumentFace(p, w, h, 'DATA', side + 3), 0.257, 0, 0.118, 0, 370);
  block(pedestal, m.lens, 0.4, 0.019, 0.024, 0, 1.034, 0.425);
  rod(pedestal, m.black, [[0.32, 1.09, 0.09], [0.31, 1.39, 0.045], [0.26, 1.47, -0.065], [0.17, 1.422, -0.122]], 0.013, 13);
  const light = block(pedestal, m.chrome, 0.08, 0.034, 0.05, 0.149, 1.417, -0.122);
  light.rotation.z = -0.31;
  block(pedestal, m.lens, 0.049, 0.012, 0.034, 0.146, 1.395, -0.12).rotation.z = -0.31;
}

function equipmentBay(g, m, a, width, cards) {
  const [x, z] = localRound(a, 6.10);
  const bay = group(g, '', x, 0.0, z, a + Math.PI);
  const height = 2.38;
  const centre = 1.42;
  const frame = (w, h) => polygon([[-w * 0.48, -h * 0.43], [-w * 0.41, -h / 2], [w * 0.41, -h / 2],
    [w * 0.48, -h * 0.43], [w * 0.425, h / 2], [-w * 0.425, h / 2]]);
  const opening = (w, h, border) => {
    const shape = frame(w, h);
    shape.holes.push(new THREE.Path(frame(w - border * 2, h - border * 2).getPoints()));
    return shape;
  };
  const back = solid(bay, m.black, frame(width - 0.077, height - 0.07), 0.026);
  back.position.set(0, centre, -0.07);
  const shell = solid(bay, m.shell, opening(width, height, 0.082), 0.435);
  shell.position.y = centre;
  const trim = solid(bay, m.chrome, opening(width - 0.104, height - 0.107, 0.021), 0.009);
  trim.position.set(0, centre, 0.438);
  const inner = solid(bay, m.edge, opening(width - 0.153, height - 0.153, 0.025), 0.20);
  inner.position.set(0, centre, 0.023);
  for (let i = 0; i < 7; i += 1) {
    const y = 0.48 + i * 0.26;
    block(bay, m.edge, (width - 0.29) * (1 - i * 0.008), 0.010, 0.028, 0, y, -0.028);
  }
  const span = width * 0.73 / cards;
  for (let k = 0; k < cards; k += 1) {
    const x = (k - (cards - 1) / 2) * (span + 0.034);
    block(bay, m.black, span + 0.011, 1.55, 0.031, x, 1.212, 0.013);
    for (const side of [-1, 1]) {
      const edge = x + side * span * 0.46;
      block(bay, m.edge, 0.051, 1.55, 0.16, edge, 1.212, 0.105);
      block(bay, m.chrome, 0.013, 1.36, 0.014, edge, 1.183, 0.192);
    }
    for (let i = 0; i < 13; i += 1) {
      const y = 0.51 + 0.109 * i;
      block(bay, m.edge, span * 0.44, 0.029, 0.028, x, y, 0.053);
      for (const s of [-1, 1]) {
        const column = x + s * span * 0.33;
        block(bay, m.trim, 0.058, 0.044, 0.021, column, y, 0.12);
        block(bay, i % 4 ? m.amber : m.lens, 0.029, 0.028, 0.012, column, y, 0.134);
        if (i % 6 === 0) glow(bay, '#FFC58C', 0.16, column, y, 0.159, 0.35);
      }
    }
    drum(bay, m.chrome, 0.045, 0.052, 0.014, x, 2.013, 0.103, 12).rotation.x = Math.PI / 2;
    drum(bay, m.lens, 0.031, 0.031, 0.012, x, 2.014, 0.117, 12).rotation.x = Math.PI / 2;
  }
  block(bay, m.lens, 0.022, 0.41, 0.012, 0, 0.849, 0.132);
}

function liftFrame(g, m) {
  const entry = group(g, '', 0, 0, LIFT_Z + 0.074);
  block(entry, m.floor, 1.56, 0.024, 0.66, 0, -0.013, 0.17);
  block(entry, m.chrome, 1.54, 0.018, 0.098, 0, 0.003, -0.005);
  block(entry, m.shell, 2.0, 0.42, 0.32, 0, 2.51, 0);
  block(entry, m.trim, 2.0, 0.13, 0.24, 0, 2.758, 0.04);
  block(entry, m.ceiling, 2.12, 0.30, 0.57, 0, 2.972, 0.28);
  for (const s of [-1, 1]) {
    block(entry, m.wall, 0.254, 2.34, 0.41, s * 0.87, 1.173, 0);
    block(entry, m.shell, 0.131, 2.205, 0.095, s * 0.722, 1.12, 0.224);
    block(entry, m.lens, 0.027, 1.94, 0.02, s * 0.729, 1.12, 0.28);
  }
  const jamb = group(entry, '', 0.877, 1.4, 0.217);
  cushion(jamb, m.trim, 0.143, 0.241, 0.035, 0, 0, 0);
  face(jamb, 0.111, 0.171, (p, w, h) => scannerFace(p, w, h, 'LIFT 01', 0.7), 0, 0.021, 0.048, 0, 480);
  block(jamb, m.teal, 0.086, 0.014, 0.01, 0, -0.083, 0.047);
  face(entry, 0.45, 0.09, (p, w, h) => {
    p.fillStyle = '#394F56';
    p.fillRect(0, 0, w, h);
    label(p, '01  TURBOLIFT', w / 2, h * 0.68, h * 0.50, w * 0.88, '#E0ECE7', 'center');
  }, 0, 2.502, 0.171, 0, 450);
}

function perimeter(g, m) {
  const ready = { empty: false, cloister: false, sessions: [], blink: false };
  const banks = stations.map((station, i) => wallStation(g, m, station, i + 1, ready));
  const readings = stations.map(({ reads }, i) => ({ reads, map: banks[i].maps[1] }));
  for (const a of [-2.78, -1.89, -1.37, -0.88, 1.17, 1.51, 1.855, 2.22, 2.97]) {
    const [x, z] = localRound(a, 5.79);
    consoleColumn(g, m, x, z, a + Math.PI, tier.y - CY);
  }
  for (const a of [-2.4, -1.37, 1.175, 1.86]) {
    const [x, z] = localRound(a, 5.48);
    divider(g, m, x, 0.214, z, a + Math.PI / 2, 0.69, 2.38);
  }
  for (const [a, w, cards] of [[2.37, 0.85, 1], [2.59, 1.38, 2], [2.8, 0.88, 1]]) equipmentBay(g, m, a, w, cards);
  standingConsole(g, m, -1);
  standingConsole(g, m, 1);
  liftFrame(g, m);
  return { banks, readings };
}

const NESTS = [
  { at: [0.12, platform.at[1] - CY + 0.529, LOCAL_PLATFORM[1] + 0.13], where: "the captain's seat" },
  ...[0, 5, 4, 2, 6, 3, 7, 1].map((i) => {
    const { bearing: a, name } = stations[i];
    const [x, z] = localRound(a + 0.065, 5.52);
    return { at: [x, tier.y - CY + 0.993, z], where: name.toLowerCase() };
  }),
  { at: [1.72, 0.961, bow(1.72) - 0.112], where: 'the helm' },
];

function bridgeLights(g) {
  const lamps = [
    [0.4, 2.15, 1.49, '#EEF6FC', 5.6, 5.1],
    [4.27, 1.98, 2.45, '#FFF0D8', 16, 4.1],
    [-4.27, 1.98, 2.45, '#DEECFF', 15, 4.1],
    [2.72, 1.84, -4.36, '#FFDEA8', 12, 3.8],
    [-4.52, 1.92, -2.83, '#EAF1ED', 15, 4.2],
  ].map(([x, y, z, color, power, reach]) => {
    const light = new THREE.PointLight(color, power, reach, 1.43);
    light.position.set(x, y, z);
    g.add(light);
    return { light, white: light.color.clone(), power };
  });
  const fill = new THREE.HemisphereLight('#DEEAEA', '#5D626C', 0.7);
  g.add(fill);
  return { lamps, fill, fillColor: fill.color.clone() };
}

let current = null;

export function build({ zones, mats }) {
  const m = colors(mats?.kelvin ?? kelvinMaterials());
  // The bridge's own copies of the ship's shared finishes, so its wear stays on the bridge.
  for (const name of ['porcelain', 'alloy', 'graphite', 'deck', 'wood']) if (m[name]?.isMeshStandardMaterial) m[name] = m[name].clone();
  const room = group(zones.bridge, 'enterprise-kelvin-bridge', 0, CY, CZ);
  const commandArea = group(room, 'enterprise-bridge-command-platform');
  const helmArea = group(room, 'enterprise-bridge-helm-area');
  const viewerArea = group(room, 'enterprise-bridge-viewer-area');
  const perimeterArea = group(room, 'enterprise-bridge-perimeter');
  command(commandArea, m);
  const flight = helmConsole(helmArea, m);
  const picture = forwardViewer(viewerArea, m);
  bridgeDeck(perimeterArea, m);
  const displays = perimeter(perimeterArea, m);
  const lighting = bridgeLights(perimeterArea);

  const nest = Math.max(0, Math.round(recall('tribble', 0))) % NESTS.length;
  const tribble = findable(commandArea, 'find:enterprise-tribble', NESTS[nest].at, [0.2, 0.12, 0.2]);
  const fur = std('#FFFFFF', { rough: 1, flat: false });
  fur.map = canvasTex(128, 64, drawFur);
  const fluff = mesh(tribble, new THREE.IcosahedronGeometry(0.075, 2), fur);
  fluff.position.y = 0.05;
  fluff.scale.set(1.15, 0.7, 1);

  for (const area of room.children) bake(area);
  worn(room, m, [...flight.throttles, ...flight.keys, ...picture.phasers, tribble]);
  const own = {
    ...flight, ...picture, ...displays, ...lighting,
    tribble, fluff, nest,
    listed: [],
    level: 1,
    drill: false,
    spin: false,
    now: null,
  };
  current = own;
  return own;
}

// The bridge is kept, not grimy: its enamel and alloy take only a little wear (wear.js), a faint
// film in the seams, a few bright scuffs on the rails and the deck, the deck and the chrome
// mirroring the room. The ceiling goes a step darker so its lamps pool. Then the room's own shade
// (shade.js): the creases where consoles meet the wall and deck, and the corners falling off,
// leaving out what moves (the throttles, the keys, the phaser beams, the tribble). Screens, glass,
// lamps and anything lit from within are left as they are.
function worn(room, m, moving) {
  const ship = 'enterprise-bridge';
  palette(ship, {
    sky: new THREE.Color('#34414A').multiplyScalar(1.1),
    ground: new THREE.Color('#3A2A28').multiplyScalar(0.8),
    ahead: new THREE.Color('#9FC8D0').multiplyScalar(0.45),
  });
  m.ceiling.color.multiplyScalar(0.5);
  m.ceiling.emissiveIntensity *= 0.5;
  // Nothing but the lamps and the lit deck glows from within: what the lamps do not reach is lit by
  // the fill (palette, above) and the room's soft light (bridgeLights), and the chrome and trim
  // mirror the room. The deck is polished, so the lamps stand in it.
  for (const name of ['floor', 'wood', 'floorFinish', 'deck']) if (m[name]) m[name].roughness = 0.1;
  for (const name of ['shell', 'helmShell', 'wall', 'trim', 'edge']) m[name].emissiveIntensity *= 0.6;
  // What its polished deck and chrome mirror: a near-black ceiling crossed by warm light bars,
  // the ring of white lit consoles at eye height, and the lamps over the stations.
  surroundings(ship, mirrorRoom({
    ceiling: [0.02, 0.02, 0.024], floor: [0.02, 0.008, 0.006], walls: [0.06, 0.055, 0.05], bays: 9,
    lamps: [[[5, 4, 3], 0.9, 6, 0.004], [[5, 4.2, 3.2], 0.42, 14, 0.0015], [[6, 5.4, 4.6], 0.1, 22, 0.0012], [[0.4, 1.6, 1.8], 1.4, 1, 0.08]],
  }));
  const base = { ship, room: ship, ahead: 0, tint: '#FBFAF6', dirt: '#3A3634', scale: 2.4, grime: 0.4, chips: 0.006, relief: 0.2, bare: '#D4D8DA', contrast: 1.2, mirror: 0, fill: 0.9 };
  // The photographed sets (wear.js SETS): the grain of each is laid a little larger than life and
  // stronger than photographed, so that it still shows from across the room.
  const enamel = { set: 'plastic', setScale: 0.6, setStrength: [2.5, 3.5, 3.5], grime: 0.14, mirror: 0.6 };
  const brushed = { set: 'metal', setScale: 0.3, setStrength: [2, 2, 2.5] };
  const hide = { set: 'leather', setScale: 0.5, setStrength: [1, 8, 4], fill: 1.8, mirror: 0.8 };
  const boards = { set: 'veneer', setStrength: [6, 1.2, 2] };
  const tuned = {
    shell: enamel,
    helmShell: enamel,
    porcelain: enamel,
    floor: { grime: 0.25, chips: 0, relief: 0.1, mirror: 3.6, spread: 0.12, dirt: '#2A1614', bare: '#8A5A50' },
    floorFinish: { ...boards, setScale: 1.4, grime: 0.2, chips: 0, relief: 0.1, mirror: 3.6, spread: 0.12, dirt: '#2A1614', bare: '#8A5A50' },
    wood: { ...boards, setScale: 0.5, grime: 0.25, chips: 0, relief: 0.1, mirror: 0.8, spread: 0.12, dirt: '#2A1614' },
    deck: { grime: 0.2, chips: 0, relief: 0.1, mirror: 4, spread: 0.12 },
    chrome: { ...brushed, grime: 0.3, chips: 0, relief: 0.1, mirror: 1.5 },
    alloy: { ...brushed, grime: 0.35, chips: 0, relief: 0.15, mirror: 0.55 },
    trim: { ...brushed, grime: 0.45, mirror: 0.8 },
    leather: { ...hide, grime: 0.35, chips: 0, relief: 0.2, spread: 0.2, dirt: '#2A1210' },
    cushion: { ...hide, grime: 0.35, chips: 0, relief: 0.2 },
    deckLens: { grime: 0.05, chips: 0, relief: 0, spread: 0, mirror: 3, fill: 0.6 },
    wall: { ...enamel, setScale: 1.2, grime: 0.2, chips: 0.004 },
  };
  // The ceiling is left unworn, smooth and dark; the white deck tiles mirror the lamps.
  m.deckLens.roughness = 0.1;
  for (const name of ['shell', 'helmShell', 'wall', 'deckLens', 'trim', 'chrome', 'black', 'edge', 'leather', 'cushion', 'seam', 'floor', 'floorFinish', 'wood', 'porcelain', 'alloy', 'graphite', 'deck']) {
    const material = m[name];
    if (!material?.isMeshStandardMaterial || material.transparent || (material.map && name !== 'floorFinish')) continue;
    wear(material, { ...base, ...tuned[name] });
  }
  occlude(room, { skip: moving.filter(Boolean) });
  // The deck mirrors the bridge itself (probe.js): its lamps and lit consoles where they stand.
  const deck = new Set(['floor', 'floorFinish', 'deck', 'deckLens'].map((name) => m[name]).filter(Boolean));
  reflect(room, { only: (o) => deck.has(o.material), mirror: 1.2, bulbs: 0.08, glow: 20, dim: 0.6, sharp: 0.6, streak: 0.1, contrast: 1.2, pivot: 0.3 });
}

function pilotSeat(side) {
  const x = side * helm.seatAt;
  return {
    eye: [x, CY + 1.225, helm.seatZ + 0.26],
    look: [x * 0.47, viewer.at[1], viewer.at[2]],
    stand: [x + side * 0.53, CY, helm.seatZ - 0.19],
    helm: true,
  };
}

const keyed = (i) => current?.listed?.[i] ?? null;
const stationLabel = (i) => stations[i].name.toUpperCase();

export const controls = [
  {
    id: 'bridge-chair',
    part: 'enterprise-bridge-chair',
    kind: 'seat',
    act: 'sit',
    label: "Captain's chair: sit",
    seat: { ...seat, helm: true },
  },
  { id: 'bridge-chair-comms', part: 'enterprise-bridge-chair-comms', kind: 'key', act: 'sessions', label: 'Command communications: the sessions' },
  { id: 'bridge-chair-view', part: 'enterprise-bridge-chair-view', kind: 'key', act: 'scanner', label: 'Command viewer: look outside' },
  ...['nav', 'helm'].flatMap((id, i) => {
    const helmSide = id === 'helm';
    const act = helmSide ? 'depart' : 'home';
    const label = helmSide ? 'Helm: take off' : 'Navigation: fly home';
    const move = (p, own) => {
      if (!own?.throttles) return;
      own.throttles[i].rotation.x = -0.3 * bump(p);
    };
    return [
      { id: `bridge-${id}`, part: `enterprise-bridge-${id}`, kind: 'console', act, label, seconds: 1.6, move },
      { id: `bridge-${id}-throttle`, part: `enterprise-bridge-${id}-throttle`, kind: 'lever', act, label, seconds: 1.6, move },
      { id: `bridge-${id}-seat`, part: `enterprise-bridge-${id}-seat`, kind: 'seat', act: 'sit',
        label: helmSide ? 'Helm station: sit' : 'Navigation station: sit', seat: pilotSeat(helmSide ? 1 : -1) },
    ];
  }),
  ...Array.from({ length: KEYS }, (_, i) => ({
    id: `bridge-key-${i + 1}`,
    part: `enterprise-bridge-key-${i + 1}`,
    kind: 'key',
    act: 'sessions',
    label: `Helm key ${i + 1}: open this session`,
    tip: () => {
      if (current?.empty) return `Helm key ${i + 1}: ${EMPTY.join(' ')}`;
      const entry = keyed(i);
      return entry ? `Helm key ${i + 1}: ${entry.name}, ${(WORD[entry.status] ?? WORD.unknown).toLowerCase()}. Open it` : `Helm key ${i + 1}: no session`;
    },
    seconds: 0.5,
    session: () => keyed(i)?.key ?? null,
    move: (p, own) => {
      const key = own?.keys?.[i];
      if (key) key.position.z = 0.037 - 0.012 * bump(p);
    },
  })),
  {
    id: 'bridge-science',
    part: 'enterprise-bridge-science',
    kind: 'console',
    act: 'scanner',
    label: "Spock's viewer: look outside",
    seconds: 0.9,
    move: (p, own) => {
      own?.banks[5].scope.color.set('#70CAEC').multiplyScalar(1 + 1.1 * bump(p));
      if (p >= 1) found('spock-viewer');
    },
  },
  {
    id: 'bridge-comms',
    part: 'enterprise-bridge-comms',
    kind: 'console',
    act: 'sessions',
    label: 'Communications: the sessions',
  },
  {
    id: 'bridge-earpiece',
    part: 'enterprise-bridge-earpiece',
    kind: 'earpiece',
    act: 'reply',
    label: "Uhura's earpiece: write a reply",
    seconds: 0.8,
    move: (p) => { if (p >= 1) found('uhura-earpiece'); },
  },
  {
    id: 'bridge-hail',
    part: 'enterprise-bridge-incoming-hail',
    kind: 'console',
    act: 'sessions',
    label: 'Open incoming hail',
    session: () => current?.caller?.key ?? null,
  },
  {
    id: 'bridge-weapons',
    part: 'enterprise-bridge-station-weapons',
    kind: 'console',
    label: 'Weapons: fire phasers',
    seconds: 1.4,
    move: (p, own) => {
      if (!own?.phasers) return;
      const on = p > 0.05 && p < 0.95;
      for (const beam of own.phasers) beam.visible = on;
      own.phaserMat.opacity = on ? 0.55 + 0.45 * Math.abs(Math.sin(p * 40)) : 0;
    },
  },
  {
    id: 'bridge-damage',
    part: 'enterprise-bridge-station-damage-control',
    kind: 'console',
    label: "Damage control: run down the ship's sections",
    seconds: 2.4,
    move: (p, own) => {
      const upper = own?.banks[1].upperMap;
      if (upper) redraw(upper, (pen, w, h) => dataSpan(pen, w, h, stationLabel(1), 'ship', 2, p < 1 ? p : 0));
    },
  },
  {
    id: 'bridge-engineering',
    part: 'enterprise-bridge-station-engineering',
    kind: 'console',
    label: 'Engineering: power to the bars',
    seconds: 2.0,
    move: (p, own) => {
      const upper = own?.banks[2].upperMap;
      if (upper) redraw(upper, (pen, w, h) => dataSpan(pen, w, h, stationLabel(2), 'power', 3, bump(p)));
    },
  },
  {
    id: 'bridge-environmental',
    part: 'enterprise-bridge-station-environmental',
    kind: 'console',
    label: 'Environmental: step the lights',
    seconds: 0.5,
    move: (p, own, state) => { if (own) own.level = LEVELS[(state?.count ?? 0) % LEVELS.length]; },
  },
  {
    id: 'bridge-security',
    part: 'enterprise-bridge-station-security',
    kind: 'console',
    label: 'Security: red alert drill',
    seconds: 4,
    move: (p, own) => { if (own) own.drill = p < 1; },
  },
  {
    id: 'bridge-sensors',
    part: 'enterprise-bridge-station-sensors',
    kind: 'console',
    label: 'Sensors: sweep',
    seconds: 1.5,
    move: (p, own) => { if (own) own.spin = p < 1; },
  },
  {
    id: 'bridge-tribble',
    part: 'find:enterprise-tribble',
    kind: 'find',
    label: 'A tribble that will not stay put',
    tip: () => `A tribble, on ${NESTS[current?.nest ?? 0].where}`,
    seconds: 1.4,
    move: (p, own) => {
      if (!own?.tribble) return;
      own.fluff.scale.set(1.15 + 0.08 * Math.sin(p * 60) * bump(p), 0.7 + 0.06 * Math.cos(p * 50) * bump(p), 1);
      if (p >= 1) {
        found('tribble');
        own.nest = (own.nest + 1) % NESTS.length;
        keep('tribble', own.nest);
        own.tribble.position.set(...NESTS[own.nest].at);
      }
    },
  },
];

const tint = new THREE.Color();
const alertColor = new THREE.Color('#EE624E');

function lightBridge(own, phase, sky, alert, t) {
  const pulse = alert ? 0.55 + 0.45 * Math.max(0, Math.sin(t * Math.PI * 1.6)) : 1;
  const key = `${alert ? Math.round(pulse * 12) : 0}|${own.level}|${sky ?? ''}|${phase}`;
  if (key === own.lighting) return;
  own.lighting = key;
  tint.set(sky ?? '#E5F7FF');
  const flightDim = phase === 'jump' ? 0.77 : 1;
  for (const { light, white, power } of own.lamps) {
    light.color.copy(white).lerp(alert ? alertColor : tint, alert ? 0.57 : sky ? 0.26 : 0);
    light.intensity = power * flightDim * (alert ? 0.44 + pulse * 0.43 : own.level);
  }
  own.fill.color.copy(own.fillColor).lerp(alert ? alertColor : tint, alert ? 0.36 : sky ? 0.2 : 0);
  own.fill.intensity = 0.7 * flightDim * (alert ? 0.61 + pulse * 0.24 : own.level);
  own.alarm.color.set(alert && pulse > 0.74 ? '#FC634E' : '#643D3E');
}

export function idle(t, own, drive = {}) {
  if (!own?.lamps) return;
  const phase = drive.phase ?? 'docked';
  const sessions = drive.sessions ?? [];
  const blink = Math.floor(t * 2) % 2 === 0;
  const alert = !!drive.cloister || own.drill;
  const dt = own.now === null ? 0 : Math.min(0.1, Math.max(0, t - own.now));
  own.now = t;
  own.empty = !!drive.empty;
  lightBridge(own, phase, phase === 'orbit' ? drive.sky : undefined, alert, t);

  if (phase === 'jump') own.jumpAt ??= t;
  else own.jumpAt = null;
  const warp = phase === 'jump' ? factor((t - own.jumpAt) / WARP_SECONDS) : 0;
  own.telemetry(phase, warp);
  const course = `${phase}|${warp}`;
  if (course !== own.course) {
    own.course = course;
    for (const { id, map } of own.displays) redraw(map, (p, w, h) => driveDisplay(p, w, h, id, phase, warp));
    if (phase === 'jump' || own.wasWarping) {
      const map = own.banks[2].upperMap;
      redraw(map, (p, w, h) => dataSpan(p, w, h, stationLabel(2), 'power', 3, warp / 3));
      own.wasWarping = phase === 'jump';
    }
  }
  own.turn = ((own.turn ?? 0) + dt * (own.spin ? 8.5 : 0.9)) % TAU;
  const sweep = Math.floor(own.turn * 8);
  if (sweep !== own.sweep) {
    own.sweep = sweep;
    redraw(own.scanMap, (p, w, h) => scannerFace(p, w, h, 'COURSE SCANNER', own.turn, true));
    redraw(own.banks[6].maps[0], (p, w, h) => scannerFace(p, w, h, 'RANGE', own.turn));
  }

  // Blocked sessions take the main viewer. Ordinary session data stays at the stations.
  own.caller = drive.cloister ? ranked(sessions).find((entry) => entry.status === 'blocked') : null;
  own.hail.visible = !!own.caller;
  own.live.visible = !own.caller;
  own.screen.visible = !own.caller;
  if (own.caller) {
    const key = `${own.caller.name}|${blink}`;
    if (key !== own.hailKey) {
      own.hailKey = key;
      redraw(own.hail.material.map, (p, w, h) => drawHail(p, w, h, own.caller, blink));
    }
  }
  const key = `${sessionKey(drive)}|${alert}|${alert && blink}`;
  if (key !== own.readKey) {
    own.readKey = key;
    const display = { sessions, empty: own.empty, cloister: alert, blink: alert && blink };
    for (const { reads, map } of own.readings) redraw(map, (p, w, h) => drawReading(p, w, h, reads, display));
  }
  own.listed = sessions.slice(0, KEYS);
  for (const [i, key] of own.keys.entries()) {
    const entry = own.empty ? null : own.listed[i];
    key.material.color.set(!entry ? REST : entry.status === 'blocked' && !blink ? '#5B3334' : STATE[entry.status] ?? STATE.unknown);
  }
}
