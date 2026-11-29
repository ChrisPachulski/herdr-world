// The 2009 Enterprise in berth metres, with its bow toward +z. The cradle,
// transporter pad and controls stay on the berth when the ship departs.
import { THREE, std, basic, box, cyl, ball, glow, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { ground } from '../stock.js';
import { CORE, KELVIN, LEVEL, PAD, SHUTTLEBAY, STAND, toShip } from './plan.js';
import { FACE } from './kit.js';

export { SCALE, BOW, LEVEL, PAD, STAND, CORE } from './plan.js';
export const FLOOR = 8.4;
export const RISE = 2.45;
export const LETTER = FACE;
export const INK = '#24272C';
export const LIGHTS = ['#E2412F', '#F2A03A', '#F5D85A', '#57C46E', '#3F8FE0', '#EDEBE2'];

export const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const TAU = 2 * Math.PI;
const { saucer: DISC, nacelles: POD, secondary: KEEL } = KELVIN.hull;
const RIM = DISC.diameter / 2;
const FORE = KEEL.stern + KEEL.length;
const POD_FORE = POD.aft + POD.length;
const STEEL = '#BAC5CA';
const CYAN = '#83E6FF';
const WHITE = '#E5F9FF';
const PALES = ['#C3C8C8', '#CAD0CE', '#C2CACB', '#CCD0CD', '#C8CBC6', '#BFC7C8', '#C9CDCA', '#C5CACB'];
const FLANKS = [-1, 1];
const DECK_LAMPS = [[-1.8, 0.365, 3.21], [0, 0.383, 3.46], [1.8, 0.365, 3.21]];

function group(parent, name, x = 0, y = 0, z = 0) {
  const part = new THREE.Group();
  part.name = name;
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function mesh(parent, geometry, material, shadow = true) {
  const part = new THREE.Mesh(geometry, material);
  part.castShadow = shadow;
  part.receiveShadow = shadow;
  parent.add(part);
  return part;
}

function turned(parent, profile, material, segments, axis = 'y', shadow = true, faceRadius = 0) {
  const shape = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  if (faceRadius) {
    const { position, uv } = shape.attributes;
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i) / faceRadius;
      const z = position.getZ(i) / faceRadius;
      uv.setXY(i, (1 + x) / 2, (1 + (axis === 'y' ? -z : z)) / 2);
    }
  }
  const part = mesh(parent, shape, material, shadow);
  if (axis !== 'y') part.rotation.x = axis === 'fore' ? Math.PI / 2 : -Math.PI / 2;
  return part;
}

// Smooth sections with a UV seam on the beam. The cap, if needed, is a separate fitting.
function skin(parent, stations, section, n, material, { reverse = false, progress = (i) => i / (stations.length - 1) } = {}) {
  const p = [], uv = [], index = [];
  const stride = n + 1;
  for (let i = 0; i < stations.length; i += 1) {
    for (let j = 0; j <= n; j += 1) {
      p.push(...section(stations[i], TAU * (j % n) / n));
      uv.push(j / n, progress(i));
      if (i === 0 || j === 0) continue;
      const d = i * stride + j, c = d - 1, b = d - stride, a = b - 1;
      if (reverse) index.push(a, d, b, a, c, d);
      else index.push(a, b, d, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const normal = geo.attributes.normal;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < stations.length; i += 1) {
    const left = i * stride, right = left + n;
    a.fromBufferAttribute(normal, left).add(b.fromBufferAttribute(normal, right)).normalize();
    normal.setXYZ(left, a.x, a.y, a.z);
    normal.setXYZ(right, a.x, a.y, a.z);
  }
  return mesh(parent, geo, material);
}

const bend = (v, power) => Math.sign(v) * Math.abs(v) ** power;

// The neck and pylons turn into the rounded plating at their roots.
function fairRoot(part, low, high) {
  const { position, normal } = part.geometry.attributes;
  const plate = new THREE.Vector3();
  const loft = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i);
    if (y >= high) continue;
    plate.set(position.getX(i) * 0.82, y - KEEL.axis, 0).normalize();
    loft.fromBufferAttribute(normal, i);
    const blend = 0.85 * (1 - THREE.MathUtils.smoothstep(y, low, high));
    loft.lerp(plate, blend).normalize();
    normal.setXYZ(i, loft.x, loft.y, loft.z);
  }
}

// Loft sections that share a ring also share its lighting normal.
function joinRings(before, after, segments, atStart = false) {
  const seam = before.geometry.attributes.normal;
  const next = after.geometry.attributes.normal;
  const start = atStart ? 0 : seam.count - segments - 1;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i <= segments; i += 1) {
    a.fromBufferAttribute(seam, start + i).add(b.fromBufferAttribute(next, i)).normalize();
    seam.setXYZ(start + i, a.x, a.y, a.z);
    next.setXYZ(i, a.x, a.y, a.z);
  }
}

// Box-section braces sharing a material are drawn as one mesh.
function braces(parent, runs, material) {
  const positions = [], normals = [];
  const up = new THREE.Vector3(0, 1, 0);
  const root = new THREE.Vector3(), tip = new THREE.Vector3(), delta = new THREE.Vector3();
  const q = new THREE.Quaternion(), matrix = new THREE.Matrix4();
  const size = new THREE.Vector3();
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const vertex = new THREE.Vector3(), normal = new THREE.Vector3();
  for (const [from, to, width, depth = width] of runs) {
    root.fromArray(from);
    tip.fromArray(to);
    delta.subVectors(tip, root);
    size.set(width, delta.length(), depth);
    q.setFromUnitVectors(up, delta.normalize());
    matrix.compose(root.lerp(tip, 0.5), q, size);
    for (const index of cube.index.array) {
      vertex.fromBufferAttribute(cube.attributes.position, index).applyMatrix4(matrix);
      normal.fromBufferAttribute(cube.attributes.normal, index).applyQuaternion(q);
      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(normal.x, normal.y, normal.z);
    }
  }
  cube.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return mesh(parent, geometry, material, false);
}

function alloy(color, map, lift = 0.10, rough = 0.46) {
  return new THREE.MeshStandardMaterial({
    color, map, roughness: rough, metalness: 0.21,
    emissive: '#BACBD5', emissiveMap: map, emissiveIntensity: lift,
  });
}

function lettering(words) {
  return (pen, w, h) => {
    const track = Math.round(h * 0.075);
    const font = fitFont(pen, words, w * 0.96, Math.round(h * 0.85), LETTER, 600, track);
    text(pen, words, w / 2, h * 0.54, { font, color: INK, align: 'center', base: 'middle', track: `${track}px` });
  };
}

const REGISTRY_STROKES = {
  U: [[0, 0], [0, 0.87], [0.12, 1], [0.88, 1], [1, 0.87], [1, 0]],
  S: [[0.98, 0], [0.13, 0], [0, 0.13], [0, 0.36], [0.13, 0.48], [0.87, 0.48], [1, 0.60], [1, 0.87], [0.87, 1], [0, 1]],
  E: [[1, 0], [0, 0], [0, 1], [1, 1], null, [0, 0.49], [0.82, 0.49]],
  N: [[0, 1], [0, 0], [1, 1], [1, 0]],
  T: [[0, 0], [1, 0], null, [0.5, 0], [0.5, 1]],
  R: [[0, 1], [0, 0], [0.87, 0], [1, 0.12], [1, 0.37], [0.87, 0.49], [0, 0.49], null, [0.55, 0.49], [1, 1]],
  P: [[0, 1], [0, 0], [0.87, 0], [1, 0.13], [1, 0.39], [0.87, 0.51], [0, 0.51]],
  I: [[0.5, 0], [0.5, 1]],
  C: [[1, 0.12], [0.87, 0], [0.14, 0], [0, 0.15], [0, 0.85], [0.14, 1], [0.87, 1], [1, 0.88]],
  1: [[0.23, 0.24], [0.64, 0], [0.64, 1]],
  7: [[0, 0], [1, 0], [0.40, 1]],
  0: [[0.15, 0], [0.85, 0], [1, 0.16], [1, 0.84], [0.85, 1], [0.15, 1], [0, 0.84], [0, 0.16], [0.15, 0]],
  '-': [[0.17, 0.51], [0.83, 0.51]],
  '.': [[0.44, 1], [0.56, 1]],
};

function registryArc(pen, words, c, r, height, track, weight) {
  const width = (glyph) => height * ({ '.': 0.24, I: 0.24, ' ': 0.48, 1: 0.72, '-': 0.68 }[glyph] ?? 1.21);
  const advances = Array.from(words, (glyph) => width(glyph) + track);
  let cursor = -advances.reduce((sum, width) => sum + width, 0) / 2;
  Array.from(words).forEach((glyph, i) => {
    const angle = (cursor + advances[i] / 2) / r;
    cursor += advances[i];
    if (glyph === ' ') return;
    pen.save();
    pen.translate(c + r * Math.sin(angle), c + r * Math.cos(angle));
    pen.rotate(-angle);
    pen.lineJoin = 'round';
    pen.lineCap = 'round';
    pen.beginPath();
    let start = true;
    for (const point of REGISTRY_STROKES[glyph]) {
      if (!point) { start = true; continue; }
      const x = (point[0] - 0.5) * width(glyph), y = (point[1] - 0.5) * height;
      if (start) pen.moveTo(x, y);
      else pen.lineTo(x, y);
      start = false;
    }
    for (const [extra, color] of [[0.075, '#5F6A6B'], [0.043, '#C8CFCA'], [0, INK]]) {
      pen.strokeStyle = color;
      pen.lineWidth = height * (weight + extra);
      pen.stroke();
    }
    pen.restore();
  });
}

function polarPlates(pen, w, h, top, roughness = false) {
  const c = w / 2, rows = 36, step = c / rows;
  pen.fillStyle = roughness ? '#999999' : '#CBD1D1';
  pen.fillRect(0, 0, w, h);
  for (let row = 1; row <= rows; row += 1) {
    const count = Math.max(12, 5 * row + (row % 3) * 3);
    const inner = (row - 1) * step, outer = row * step + 0.3;
    for (let i = 0; i < count; i += 1) {
      const seed = row * 193 + i * 11 + (top ? 3 : 5);
      const a = TAU * (i + (row % 2) / 2) / count, b = a + TAU / count;
      pen.beginPath();
      pen.arc(c, c, outer, a, b);
      pen.arc(c, c, Math.max(0.05, inner), b, a, true);
      pen.closePath();
      const grain = Math.round(160 + 37 * hash(seed + 29));
      const tone = Math.round(196 + 5 * hash(seed) + 3 * Math.sin(a * 3 + row * 0.21));
      pen.fillStyle = roughness ? `rgb(${grain}, ${grain}, ${grain})` : `rgb(${tone}, ${tone + 4}, ${tone + 4})`;
      pen.fill();
      if (roughness) continue;
      pen.strokeStyle = 'rgba(68,81,87,0.12)';
      pen.lineWidth = hash(seed + 12) > 0.75 ? 0.93 : 0.48;
      pen.stroke();
      if (hash(seed + 8) > 0.84) {
        pen.strokeStyle = 'rgba(250,250,240,0.55)';
        pen.beginPath();
        pen.arc(c, c, outer - 2, a + 0.007, b - 0.007);
        pen.stroke();
      }
    }
    if (!roughness && [5, 10, 17, 25, 33].includes(row)) {
      pen.beginPath();
      pen.arc(c, c, outer - 2, 0, TAU);
      pen.strokeStyle = 'rgba(47,58,62,0.38)';
      pen.lineWidth = 1.7;
      pen.stroke();
    }
  }
  // Fine circumferential machining marks interrupt the grazing reflection.
  for (let i = 1; i < 510; i += 1) {
    pen.beginPath();
    pen.arc(c, c, i * c / 510, 0, TAU);
    pen.lineWidth = Math.max(0.4, w / 3072);
    pen.strokeStyle = roughness ? 'rgba(50,50,50,0.19)' : 'rgba(240,244,238,0.13)';
    pen.stroke();
  }
  if (roughness) return;
  for (let i = 0; i < 12; i += 1) {
    const a = TAU * i / 12;
    pen.save();
    pen.translate(c, c);
    pen.rotate(a);
    pen.fillStyle = '#929C9F';
    pen.fillRect(-1.5, c * 0.52, 3, c * 0.24);
    pen.fillStyle = '#9BA4A5';
    pen.fillRect(-7, c * 0.83, 14, 8);
    pen.fillStyle = '#E2E7E5';
    pen.fillRect(-6, c * 0.83, 12, 2);
    pen.restore();
  }
}

function saucerSpill(pen, w, h, lamps) {
  const c = w / 2;
  for (const [x, , z] of lamps) {
    pen.save();
    pen.translate(c * (1 + x / RIM), c * (1 + (z + 0.29) / RIM));
    pen.rotate(-x * 0.18);
    pen.scale(0.44, 1.72);
    const spill = pen.createRadialGradient(0, 0, 0, 0, 0, w * 0.043);
    spill.addColorStop(0, 'rgba(250,252,243,0.79)');
    spill.addColorStop(0.37, 'rgba(229,245,246,0.42)');
    spill.addColorStop(1, 'rgba(191,224,234,0)');
    pen.fillStyle = spill;
    pen.fillRect(-w * 0.05, -w * 0.05, w * 0.10, w * 0.10);
    pen.restore();
  }
}

function saucerMarkings(pen, w, h) {
  const c = w / 2;
  // The two forward arcs are painted onto the curved deck and follow its falloff.
  registryArc(pen, 'U.S.S. ENTERPRISE', c, c * 0.64, w * 0.016, w * 0.0034, 0.105);
  registryArc(pen, 'NCC-1701', c, c * 0.82, w * 0.034, w * 0.0115, 0.213);
  const hy = c * 1.73;
  pen.fillStyle = '#6E7A82';
  pen.fillRect(c - w * 0.029, hy - h * 0.016, w * 0.058, h * 0.031);
  pen.fillStyle = '#303B43';
  pen.fillRect(c - w * 0.026, hy - h * 0.013, w * 0.052, h * 0.025);
  for (const side of FLANKS) {
    const x = c + side * w * 0.012;
    pen.beginPath();
    pen.arc(x, hy, w * 0.007, 0, TAU);
    pen.fillStyle = '#849CA8';
    pen.fill();
    pen.beginPath();
    pen.arc(x - 1.5, hy - 1.5, w * 0.003, 0, TAU);
    pen.fillStyle = WHITE;
    pen.fill();
  }
}

function rimMaterial() {
  const map = canvasTex(2048, 96, (pen, w, h) => {
    pen.fillStyle = '#65717A';
    pen.fillRect(0, 0, w, h);
    for (const [y, height, color] of [[9, 2, '#C5CED0'], [18, 21, '#202932'], [44, 5, '#677884'], [57, 20, '#232F38'], [81, 2, '#ACB8BD']]) {
      pen.fillStyle = color;
      pen.fillRect(0, y, w, height);
    }
    for (let i = 0; i < 96; i += 1) {
      pen.fillStyle = 'rgba(110,129,140,0.32)';
      pen.fillRect(i * w / 96, 13, 1, 65);
    }
  });
  const ports = canvasTex(2048, 96, (pen, w, h) => {
    pen.fillStyle = '#000';
    pen.fillRect(0, 0, w, h);
    for (const [row, y, groups] of [[0, 28, 17], [1, 66, 27]]) {
      for (let i = 0; i < groups; i += 1) {
        const start = (i + 0.42 * row + 0.51 * hash(i * 71 + row)) * w / groups;
        const count = row ? 2 + Math.floor(5 * hash(i * 41 + 19)) : 4 + Math.floor(8 * hash(i * 41));
        let x = start;
        for (let j = 0; j < count; j += 1) {
          const key = i * 9 + j * 19 + row;
          const width = row ? 1.7 + 2.6 * hash(key) : [2.5, 7.3, 3.2, 12.2, 4.2][(i + j * 3) % 5];
          const high = row ? 2 + 2.0 * hash(key + 11) : 3.6 + 3.1 * hash(key + 11);
          const spill = pen.createRadialGradient(x + width / 2, y, 0, x + width / 2, y, 9);
          spill.addColorStop(0, '#446D7A');
          spill.addColorStop(1, 'rgba(0,0,0,0)');
          pen.fillStyle = spill;
          pen.fillRect(x - 7, y - 8, width + 14, 16);
          pen.fillStyle = j % 4 ? CYAN : WHITE;
          pen.fillRect(x, y + (row ? j % 2 : 0), width, high);
          x += width + (row ? 1.9 + 5 * hash(key + 21) : 2.5 + (j % 4 === 2 ? 7 : 0));
          if (x > (i + 0.98) * w / groups) break;
        }
      }
    }
  });
  const material = alloy('#E5E8E9', map, 1.5);
  material.emissiveMap = ports;
  material.emissive.set('#D6F4FF');
  return material;
}

// Rectangular plating and running lights follow the loft longitudinally. Unwrapped faces start
// at +x, pass the roof and -x, then the belly.
function plating(pen, w, h, rows, cols) {
  pen.fillStyle = '#C3C9CB';
  pen.fillRect(0, 0, w, h);
  const pitch = w / cols, length = h / rows;
  for (let row = 0; row < rows; row += 1) {
    for (let col = -1; col < cols; col += 1) {
      const x = (col + (row % 2) * 0.5) * pitch, y = row * length;
      const shade = PALES[Math.floor(hash(row * 99 + ((col + cols) % cols) * 19) * PALES.length)];
      pen.fillStyle = shade;
      pen.fillRect(x + 0.7, y + 0.7, pitch - 1.4, length - 1.4);
      pen.fillStyle = 'rgba(252,255,253,0.34)';
      pen.fillRect(x + 1, y + 1, pitch - 2, 1);
    }
  }
}

function windowRuns(pen, w, h, bands, dark) {
  for (const [u, start, spread, seed] of bands) {
    for (let i = 0; i < 22; i += 1) {
      if (hash(i * 17 + seed) < 0.27 || i % 8 === 7) continue;
      const y = (start + spread * i / 22) * h;
      const x = u * w;
      pen.fillStyle = dark ? (i % 4 ? '#82C6DF' : WHITE) : '#515F67';
      const wide = w * (0.003 + 0.003 * hash(i * 7 + seed));
      pen.fillRect(x - wide / 2, y, wide, h * (dark ? 0.006 : 0.010));
    }
  }
}

function litPlating(draw, rows, cols, pixels = [512, 768], tint = '#F0F0EB') {
  const paint = (dark) => canvasTex(...pixels, (pen, w, h) => {
    if (dark) {
      pen.fillStyle = '#000';
      pen.fillRect(0, 0, w, h);
    } else plating(pen, w, h, rows, cols);
    draw(pen, w, h, dark);
  });
  const material = alloy(tint, paint(false), 1.25);
  material.emissiveMap = paint(true);
  material.emissive.set('#E7F5FF');
  return material;
}

function spine(parent, materials, impulse) {
  const aft = CORE - RIM;
  const sections = [
    [aft - 0.020, 0.91, LEVEL - 0.009, 0.137, 0.142],
    [aft + 0.26, 0.91, LEVEL + 0.033, 0.168, 0.18],
    [aft + 0.77, 0.76, LEVEL + 0.119, 0.145, 0.16],
    [aft + 2.12, 0.53, LEVEL + 0.37, 0.14, 0.12],
    [CORE - 1.55, 0.40, LEVEL + 0.51, 0.18, 0.13],
    [CORE - 0.82, 0.41, LEVEL + 0.51, 0.20, 0.13],
  ];
  const section = ([z, r, y, top, bottom], a) =>
    [r * bend(Math.cos(a), 0.68), y + Math.sin(a) * (Math.sin(a) >= 0 ? top : bottom), z];
  const painted = litPlating((pen, w, h, dark) => {
    for (const u of [0.13, 0.37]) {
      pen.fillStyle = dark ? '#76C5DB' : '#4B6470';
      pen.fillRect(u * w, 0.16 * h, (dark ? 0.007 : 0.018) * w, 0.67 * h);
      for (const v of [0.24, 0.45, 0.74]) {
        if (dark) {
          const x = u * w, y = v * h;
          const pool = pen.createRadialGradient(x, y, 0, x, y, 26);
          pool.addColorStop(0, '#E3FAFE');
          pool.addColorStop(1, 'rgba(0,0,0,0)');
          pen.fillStyle = pool;
          pen.fillRect(x - 26, y - 26, 52, 52);
        }
        pen.fillStyle = dark ? WHITE : '#202C33';
        pen.fillRect((u - 0.012) * w, v * h, 0.025 * w, dark ? 3 : 7);
      }
    }
    if (!dark) {
      for (const [at, length] of [[0.26, 0.085], [0.605, 0.045]]) {
        pen.fillStyle = '#66777E';
        pen.fillRect(w * 0.210, h * at, w * 0.080, h * length);
        for (let i = 0; i < 5; i += 1) {
          pen.fillStyle = '#86949A';
          pen.fillRect(w * 0.21, h * (at + (i + 1) * length / 6), w * 0.08, 2.1);
        }
      }
    }
  }, 14, 10, [256, 512], '#B4BDBD');
  skin(parent, sections, section, 20, painted);

  const wedge = [[0.12, 0.135], [0.36, 0.14], [0.68, 0.112], [0.84, 0.061], [0.88, 0.005],
    [0.83, -0.052], [0.70, -0.099], [0.51, -0.128], [0.18, -0.132]];
  const exhaust = (side, scale, z) => wedge.map(([x, y]) =>
    [side * (0.46 + (x - 0.46) * scale), LEVEL - 0.005 + y * scale * 0.88, z + 0.036 * x * x]);
  const exhaustMap = canvasTex(256, 112, (pen, w, h) => {
    pen.fillStyle = '#380C10';
    pen.fillRect(0, 0, w, h);
    for (let row = 0; row < 7; row += 1) {
      for (let i = 0; i < 19; i += 1) {
        const x = (i + 0.5 + (row % 2) * 0.4) * w / 19;
        const y = (row + 0.5) * h / 7;
        pen.fillStyle = ['#982628', '#BC3932', '#F57668', '#FFB89D'][Math.floor(hash(row * 277 + i * 61) * 4)];
        pen.fillRect(x - 4, y - 3, 8, 6);
        pen.fillStyle = '#FF8A73';
        pen.fillRect(x - 3, y - 2, 5, 1.5);
      }
    }
  });
  const grille = new THREE.MeshBasicMaterial({ map: exhaustMap, toneMapped: false, side: THREE.DoubleSide });
  for (const side of FLANKS) {
    const flange = exhaust(side, 1.08, aft - 0.044);
    const seat = exhaust(side, 0.97, aft - 0.031);
    skin(parent, [flange, seat], (ring, a) => ring[Math.round(a / TAU * wedge.length) % wedge.length],
      wedge.length, materials.cowl, { reverse: side < 0 });
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(seat.flat(), 3));
    shape.setAttribute('uv', new THREE.Float32BufferAttribute(wedge.flatMap(([x, y]) => [(x - 0.10) / 0.80, (y + 0.14) / 0.29]), 2));
    shape.setIndex(wedge.slice(2).flatMap((_, i) => [0, i + 1, i + 2]));
    mesh(parent, shape, grille, false);
    glow(parent, '#F64735', 0.57, side * 0.46, LEVEL - 0.005, aft - 0.049, 0.23);
    const flare = glow(parent, '#FF5F48', 1.15, side * 0.46, LEVEL - 0.005, aft - 0.054, 0);
    flare.visible = false;
    impulse.push(flare);
  }
  skin(parent, [[aft - 0.049, 0.105, 0.123], [aft + 0.11, 0.148, 0.141]],
    ([z, w, h], a) => [w * bend(Math.cos(a), 0.38), LEVEL + h * bend(Math.sin(a), 0.36), z], 8, materials.cowl);
}

function primary(parent, materials, impulse) {
  const saucer = group(parent, 'enterprise-saucer', 0, LEVEL, CORE);
  const top = [[RIM, 0.14], [5.72, 0.202], [5.50, 0.224], [4.50, 0.30], [3.31, 0.397], [2.08, 0.51], [1.12, 0.59], [0, 0.60]];
  const bottom = [[0, -0.86], [0.61, -0.82], [1.05, -0.72], [1.44, -0.59], [2.00, -0.48], [3.07, -0.373], [4.60, -0.293], [5.55, -0.219], [RIM, -0.14]];
  const lowerLamps = [[-0.99, -0.61, 0.66], [0.99, -0.61, 0.66]];
  const deck = (isTop) => {
    const lamps = isTop ? DECK_LAMPS : lowerLamps;
    const size = isTop ? 2048 : 1536;
    const map = canvasTex(size, size, (pen, w, h) => {
      polarPlates(pen, w, h, isTop);
      if (isTop) saucerMarkings(pen, w, h);
      saucerSpill(pen, w, h, lamps);
    });
    const finish = alloy(isTop ? '#AAB1AD' : '#B8C1C1', map, 0.59, 0.53);
    finish.metalness = 0.38;
    finish.roughnessMap = canvasTex(1024, 1024, (pen, w, h) => polarPlates(pen, w, h, isTop, true));
    finish.roughnessMap.colorSpace = THREE.NoColorSpace;
    finish.emissiveMap = canvasTex(768, 768, (pen, w, h) => {
      if (!isTop) polarPlates(pen, w, h, false);
      pen.fillStyle = isTop ? '#282B2C' : 'rgba(0,0,0,0.53)';
      pen.fillRect(0, 0, w, h);
      saucerSpill(pen, w, h, lamps);
    });
    return finish;
  };
  turned(saucer, top, deck(true), 56, 'y', true, RIM);
  turned(saucer, bottom, deck(false), 56, 'y', true, RIM);
  const rim = turned(saucer, [
    [RIM, -0.14], [RIM - 0.023, -0.104], [RIM - 0.046, -0.092],
    [RIM - 0.046, 0.090], [RIM - 0.024, 0.104], [RIM, 0.14],
  ], rimMaterial(), 56);
  const { position, uv } = rim.geometry.attributes;
  for (let i = 0; i < position.count; i += 1) uv.setY(i, 0.5 + position.getY(i) / 0.28);

  turned(saucer, [[1.38, 0.552], [1.32, 0.612], [1.22, 0.675], [1.05, 0.70], [0.72, 0.75], [0.55, 0.85], [0.39, 0.875], [0, 0.885]], materials.trim, 24);
  const vents = canvasTex(512, 64, (pen, w, h) => {
    pen.fillStyle = '#AAB7BA';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#546772';
    pen.fillRect(0, h * 0.75, w, h * 0.16);
    for (const start of [37, 106, 219, 288, 391, 458]) {
      for (let i = 0; i < 5; i += 1) {
        pen.fillStyle = '#2D3941';
        pen.fillRect(start + i * 5, h * 0.16, 3.4, h * 0.45);
        pen.fillStyle = '#D4DEDD';
        pen.fillRect(start + i * 5 + 3.4, h * 0.17, 0.9, h * 0.44);
      }
    }
  });
  turned(saucer, [[0.75, 0.750], [0.685, 0.772], [0.61, 0.831]], alloy('#DFE2E1', vents), 24, 'y', false);
  const panes = canvasTex(512, 128, (pen, w, h) => {
    const light = pen.createLinearGradient(0, 0, 0, h);
    light.addColorStop(0, '#E3FBFF');
    light.addColorStop(0.29, '#8CB4BA');
    light.addColorStop(0.58, '#C5E6E9');
    light.addColorStop(0.79, '#7E9CA5');
    light.addColorStop(1, '#2C4650');
    pen.fillStyle = light;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i += 1) {
      const x = i * w / 12;
      pen.fillStyle = '#4F7079';
      pen.fillRect(x, 13, 2, h - 13);
      pen.fillStyle = i % 3 ? '#EEFEFF' : '#769EA6';
      pen.fillRect(x + 7, 49 + i % 3 * 9, w / 12 - 17, 12);
    }
  });
  const cup = alloy('#C4DBDE', panes, 1.34, 0.18);
  turned(saucer, [[0.37, 0.875], [0.334, 0.95], [0.26, 1.011], [0.13, 1.052], [0, 1.066]], cup, 24, 'y', false);
  turned(saucer, [[0.365, 0.884], [0.353, 0.903], [0.303, 0.903]], materials.highlight, 20, 'y', false);
  glow(saucer, '#ABF0FF', 0.46, 0, 0.983, 0.008, 0.42);
  sign(saucer, 0.49, 0.073, lettering('NCC-1701'), { y: 0.756, z: 0.74, rx: -0.51, ppm: 480 });
  for (const side of FLANKS) {
    box(saucer, 0.083, 0.027, 0.062, materials.white, side * 0.81, 0.687, -0.73, false);
    glow(saucer, CYAN, 0.34, side * 0.81, 0.692, -0.73, 0.50);
    const recess = group(saucer, 'enterprise-deck-recess', side * 2.34, 0.49, -0.42);
    recess.rotation.z = -side * 0.10;
    box(recess, 0.76, 0.015, 0.119, materials.highlight, 0, 0, 0, false);
    box(recess, 0.68, 0.009, 0.070, materials.trim, 0, 0.009, 0, false);
    for (const x of [-0.21, 0.21]) {
      box(recess, 0.092, 0.012, 0.039, materials.white, x, 0.013, 0.016, false);
      glow(recess, CYAN, 0.30, x, 0.024, 0.016, 0.45);
    }
  }
  turned(saucer, [[0, -0.952], [0.18, -0.945], [0.30, -0.918], [0.39, -0.873], [0.43, -0.831]], materials.lens, 24);
  glow(saucer, CYAN, 0.67, 0, -0.951, 0, 0.26);

  for (const [x, y, z] of DECK_LAMPS) {
    box(saucer, 0.13, 0.035, 0.073, materials.trim, x, y, z, false);
    box(saucer, 0.084, 0.012, 0.034, materials.white, x, y + 0.021, z + 0.026, false);
    glow(saucer, WHITE, 0.24, x, y + 0.019, z + 0.057, 0.28);
  }
  for (const [x, y, z] of lowerLamps) {
    box(saucer, 0.13, 0.025, 0.075, materials.trim, x, y - 0.068, z, false);
    box(saucer, 0.066, 0.015, 0.035, materials.white, x, y - 0.084, z + 0.023, false);
  }
  for (const side of FLANKS) {
    const at = [side * (RIM - 0.012), 0.037, 0];
    const color = side > 0 ? '#ED5D53' : '#62B799';
    box(saucer, 0.065, 0.062, 0.13, basic(color), ...at, false);
    glow(saucer, color, 0.29, ...at, 0.42);
  }
  spine(saucer.parent, materials, impulse);
}

function glasswork(kind) {
  const deflector = kind === 'deflector';
  const fore = kind === 'fore';
  const count = deflector ? 40 : 16;
  const map = canvasTex(512, 512, (pen, w) => {
    const c = w / 2;
    pen.fillStyle = '#151B22';
    pen.fillRect(0, 0, w, w);
    const lens = pen.createRadialGradient(c, c, c * 0.10, c, c, c);
    lens.addColorStop(0, deflector ? '#3B4F55' : '#E0F8FF');
    lens.addColorStop(0.28, deflector ? '#101A22' : '#84C4F0');
    lens.addColorStop(0.40, deflector ? '#25646C' : '#24384F');
    lens.addColorStop(0.75, deflector ? '#133D48' : '#131E32');
    lens.addColorStop(0.96, fore ? '#252D3A' : '#172A35');
    lens.addColorStop(1, '#869CA6');
    pen.fillStyle = lens;
    pen.fillRect(0, 0, w, w);
    for (let i = 0; i < count; i += 1) {
      pen.save();
      pen.translate(c, c);
      pen.rotate(i * TAU / count);
      pen.beginPath();
      pen.moveTo(-c * 0.035, c * 0.90);
      pen.quadraticCurveTo(-c * 0.073, c * 0.67, -c * 0.026, c * 0.38);
      pen.lineTo(c * 0.015, c * 0.38);
      pen.quadraticCurveTo(-c * 0.016, c * 0.64, c * 0.045, c * 0.90);
      pen.closePath();
      pen.fillStyle = deflector ? '#227C8D' : '#547B9E';
      pen.fill();
      pen.strokeStyle = i % 4 === 0 ? WHITE : deflector ? '#62E2E8' : '#9BD6FB';
      pen.lineWidth = deflector ? 2.2 : 3.9;
      pen.beginPath();
      pen.moveTo(-c * 0.023, c * 0.88);
      pen.quadraticCurveTo(-c * 0.056, c * 0.67, -c * 0.015, c * 0.4);
      pen.stroke();
      if (fore || i % 4 !== 1) {
        pen.fillStyle = deflector ? '#87FFF1' : '#C1F1FF';
        pen.fillRect(-c * 0.026, c * 0.925, c * 0.077, c * 0.032);
      }
      pen.restore();
    }
    for (const [radius, thick, color] of [[0.98, 2, '#6998A7'], [0.895, 2, '#203643'], [0.36, 3, deflector ? '#76B1A3' : '#BEE7FA']]) {
      pen.beginPath();
      pen.arc(c, c, c * radius, 0, TAU);
      pen.lineWidth = thick;
      pen.strokeStyle = color;
      pen.stroke();
    }
    if (deflector) return;
    pen.beginPath();
    pen.arc(c, c, c * 0.28, 0, TAU);
    pen.fillStyle = fore ? '#A4D6F1' : '#EFFCFF';
    pen.fill();
  });
  if (!fore) return alloy('#E7F5FB', map, deflector ? 1.4 : 1.45, 0.32);
  const collector = alloy('#353C52', map, 0.027, 0.15);
  collector.emissiveMap = canvasTex(256, 256, (pen, w) => {
    const c = w / 2;
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, w, w);
    const halo = pen.createRadialGradient(c, c, c * 0.55, c, c, c * 0.95);
    halo.addColorStop(0, '#020612');
    halo.addColorStop(0.64, '#174D6B');
    halo.addColorStop(0.78, '#329BAB');
    halo.addColorStop(0.84, '#144356');
    halo.addColorStop(1, '#000000');
    pen.fillStyle = halo;
    pen.fillRect(0, 0, w, w);
    pen.lineWidth = 4;
    pen.strokeStyle = '#76D0DA';
    for (let i = 0; i < 7; i += 1) {
      pen.beginPath();
      pen.arc(c, c, c * 0.82, i * TAU / 7, (i + 0.77) * TAU / 7);
      pen.stroke();
    }
  });
  return collector;
}

function deflector(parent, materials) {
  const y = KEEL.axis, z = FORE;
  const r = KEEL.deflector / 2;
  const dish = group(parent, 'enterprise-deflector', 0, y, z);
  turned(dish, [[1.21, -0.10], [1.170, -0.082], [1.085, -0.055], [1.018, -0.031], [r, 0.065], [r - 0.017, 0.057]], materials.trim, 24, 'fore');
  turned(dish, [[r, 0.089], [r * 0.71, 0.03], [r * 0.48, -0.045], [r * 0.32, -0.09], [0, -0.09]], glasswork('deflector'), 24, 'fore', false, r);
  turned(dish, [[0.25, -0.081], [0.26, 0.021], [0.19, 0.07], [0.10, 0.126], [0.055, 0.23], [0.014, 0.32], [0, 0.326]], materials.cowl, 14, 'fore');
  turned(dish, [[0.25, -0.018], [0.22, 0.002], [0.17, 0.076], [0.106, 0.093]], materials.highlight, 14, 'fore', false);
  const vanes = Array.from({ length: 6 }, (_, i) => {
    const a = i * TAU / 6;
    const tip = (r, z) => [r * Math.cos(a), r * Math.sin(a), z];
    return [tip(0.11, 0.114), tip(0.32, 0.019), 0.026, 0.029];
  });
  braces(dish, vanes, materials.highlight);
  glow(dish, '#4FE6EE', 1.23, 0, 0, 0.098, 0.15);
}

const [, BAY_FLOOR, BAY_SILL] = toShip(SHUTTLEBAY.stern.at);

function shuttleModel(parent, materials, name) {
  const shuttle = group(parent, name);
  skin(shuttle, [[-0.22, 0.095, 0.055], [-0.17, 0.138, 0.071], [0.09, 0.125, 0.072], [0.22, 0.065, 0.041], [0.235, 0.001, 0.001]],
    ([at, beam, high], a) => [beam * bend(Math.cos(a), 0.61), high * bend(Math.sin(a), 0.52), at], 8, materials.bright);
  box(shuttle, 0.15, 0.035, 0.016, materials.cowl, 0, 0.043, 0.130, false).rotation.x = 0.44;
  for (const fin of FLANKS) {
    box(shuttle, 0.07, 0.056, 0.36, materials.highlight, fin * 0.145, -0.018, -0.04, false);
    const lamp = mesh(shuttle, new THREE.PlaneGeometry(0.035, 0.024), materials.white, false);
    lamp.rotation.y = Math.PI;
    lamp.position.set(fin * 0.145, -0.012, -0.222);
    glow(shuttle, CYAN, 0.105, fin * 0.145, -0.012, -0.227, 0.48);
  }
  return shuttle;
}

// A tapered arch continuing the cross-section of the secondary hull into the stern.
function bayRings(parent, outer, hull, paint, materials) {
  const mouth = (z, half, high, floor, a) => {
    const s = Math.sin(a), x = half * bend(Math.cos(a), 0.84);
    return [x, floor + high * (s >= 0 ? 0.22 + 0.78 * s : 0.22 + 0.22 * s), z + 0.086 * (x / half) ** 2];
  };
  const arch = (z, half, high, floor) => (a) => mouth(z, half, high, floor, a);
  const opening = arch(BAY_SILL - 0.122, 1.011, 1.47, BAY_FLOOR - 0.057);
  const lip = (a) => {
    const [x, y, z] = opening(a);
    return [x, y - 0.15 * Math.min(0, Math.sin(a)) ** 2, z];
  };
  const throat = arch(BAY_SILL - 0.062, 0.941, 1.36, BAY_FLOOR + 0.004);
  const section = (ring, a) => ring(a);
  const shoulder = (a) => {
    const start = outer(a), end = lip(a);
    return start.map((v, i) => v * 0.52 + end[i] * 0.48 + (i === 2 ? -0.018 : 0));
  };
  const fairing = skin(parent.parent, [outer, shoulder, lip], section, 24, paint,
    { reverse: true, progress: (i) => i * 0.013 });
  joinRings(fairing, hull, 24, true);
  skin(parent, [lip, throat], section, 24, materials.trim, { reverse: true });
  skin(parent, [throat, arch(BAY_SILL + 0.47, 0.97, 1.23, BAY_FLOOR),
    arch(BAY_SILL + 2.62, 0.81, 1.08, BAY_FLOOR)], section, 24, materials.bay, { reverse: true });

  const z = BAY_SILL;
  const lens = [], beams = [], pipes = [], ties = [];
  for (const side of FLANKS) {
    // The open leaves form the silver shoulders of the bay, leaving the middle clear.
    const leaf = group(parent, 'enterprise-clamshell-leaf');
    const sections = [
      [0.09, 0.78, 0.87, 0.33], [0.19, 0.69, 0.81, 0.20], [0.43, 0.54, 0.74, 0.10],
      [0.64, 0.44, 0.58, 0.12], [0.80, 0.31, 0.41, 0.12], [0.86, 0.29, 0.31, 0.13],
    ];
    const leafSection = ([high, inside, outside, depth], a) => {
      const x = (inside + outside) / 2 + (outside - inside) / 2 * Math.cos(a);
      return [side * x, BAY_FLOOR + high * 1.25, z + depth - 0.054 * Math.sin(a) * (1 - high)];
    };
    skin(leaf, sections, leafSection, 8, materials.highlight, { reverse: side < 0 });
    box(parent, 0.23, 0.051, 0.035, materials.cowl, side * 0.70, BAY_FLOOR - 0.067, z - 0.079, false);
    for (const [x, y, dz] of [[0.86, 0.29, -0.071], [0.83, 0.45, -0.102], [0.75, 0.64, -0.114], [0.50, 0.98, -0.113], [0.17, 1.19, -0.11]]) {
      lens.push([[side * x - 0.025, BAY_FLOOR + y, z + dz], [side * x + 0.025, BAY_FLOOR + y, z + dz], 0.022, 0.018]);
    }
    for (const [i, dist] of [0.38, 1.02, 1.78, 2.34].entries()) {
      const dz = dist + (side > 0 ? 0.13 : 0);
      const crown = 1.12 - 0.13 * dz;
      const foot = [side * (0.87 - 0.08 * dz), BAY_FLOOR + 0.045, z + dz];
      const shoulder = [side * 0.56, BAY_FLOOR + crown - 0.16, z + dz + 0.10];
      beams.push([foot, shoulder, 0.050], [shoulder, [0, BAY_FLOOR + crown, z + dz + 0.14], 0.041]);
      if (i < 3) beams.push([[side * 0.45, BAY_FLOOR + 0.045, z + dz + 0.05], shoulder, 0.026]);
      lens.push([[side * 0.67, BAY_FLOOR + 0.075, z + dz - 0.08], [side * 0.67, BAY_FLOOR + 0.075, z + dz + 0.04], 0.012]);
      if (i < 3) ties.push([shoulder, [side * 0.70, BAY_FLOOR + 0.48, z + dz + 0.36], 0.024]);
    }
    pipes.push([[side * 0.68, BAY_FLOOR + 0.45, z + 0.13], [side * 0.68, BAY_FLOOR + 0.45, z + 1.59], 0.033]);
    pipes.push([[side * 0.62, BAY_FLOOR + 0.64, z + 0.40], [side * 0.62, BAY_FLOOR + 0.64, z + 1.59], 0.025]);
    const shuttle = shuttleModel(parent, materials, 'enterprise-bay-shuttle');
    shuttle.position.set(side * 0.43, BAY_FLOOR + 0.142, z + (side > 0 ? 0.66 : 1.16));
    shuttle.rotation.y = Math.PI + side * 0.24;
    shuttle.scale.setScalar(1.35);
  }
  braces(parent, beams, materials.bayFrame);
  braces(parent, [...pipes, ...ties], materials.bayPipe);
  braces(parent, lens, materials.white);
  box(parent, 1.66, 0.043, 2.68, materials.bayDeck, 0, BAY_FLOOR + 0.004, z + 1.22, false);
  sign(parent, 1.65, 2.64, (pen, w, h) => {
    const lane = pen.createLinearGradient(0, 0, 0, h);
    lane.addColorStop(0, 'rgba(105,144,152,0.58)');
    lane.addColorStop(0.18, 'rgba(102,119,121,0.31)');
    lane.addColorStop(0.53, 'rgba(94,104,93,0.18)');
    lane.addColorStop(1, 'rgba(7,11,12,0.94)');
    pen.fillStyle = lane;
    pen.fillRect(w * 0.24, 0, w * 0.52, h);
    for (const [x, y, color] of [[0.21, 0.13, '99C4CF'], [0.81, 0.37, 'C7A56A'], [0.23, 0.60, 'B5A16C'], [0.72, 0.83, '77ADBA']]) {
      const pool = pen.createRadialGradient(w * x, h * y, 0, w * x, h * y, w * 0.25);
      pool.addColorStop(0, `#${color}A0`);
      pool.addColorStop(1, `#${color}00`);
      pen.fillStyle = pool;
      pen.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 23; i += 1) {
      const x = w * (i + 0.2) / 23;
      pen.fillStyle = i % 2 ? '#283433' : '#79949B';
      pen.fillRect(x, h * 0.025, w * 0.025, h * 0.034);
    }
    for (const side of FLANKS) {
      const x = w * (0.5 + side * 0.235);
      for (let i = 0; i < 6; i += 1) {
        pen.fillStyle = '#B6A479';
        pen.fillRect(x, h * (0.05 + i * 0.142), w * 0.011, h * 0.092);
        pen.fillStyle = '#899795';
        pen.fillRect(x + side * w * 0.12, h * (0.06 + i * 0.15), w * 0.093, h * 0.004);
      }
    }
  }, { y: BAY_FLOOR + 0.028, z: z + 1.22, rx: Math.PI / 2, double: true, transparent: true, ppm: 225 });
  for (const side of FLANKS) {
    const footing = box(parent, 0.41, 0.50, 0.033, materials.bayPipe, side * 0.62, BAY_FLOOR + 0.26, z + 1.93, false);
    footing.rotation.z = -side * 0.16;
  }
  box(parent, 1.59, 0.96, 0.025, materials.bay, 0, BAY_FLOOR + 0.48, z + 2.60, false);
  sign(parent, 1.66, 0.97, (pen, w, h) => {
    const dark = pen.createLinearGradient(0, 0, 0, h);
    dark.addColorStop(0, '#080D10');
    dark.addColorStop(0.48, '#172324');
    dark.addColorStop(1, '#302C21');
    pen.fillStyle = dark;
    pen.fillRect(0, 0, w, h);
    for (const x of [0.10, 0.22, 0.35, 0.5, 0.65, 0.78, 0.9]) {
      pen.fillStyle = '#1C2728';
      pen.fillRect(w * (x - 0.049), h * 0.23, w * 0.098, h * 0.59);
      pen.fillStyle = '#695B40';
      pen.fillRect(w * (x - 0.048), h * 0.26, w * 0.008, h * 0.53);
      pen.fillStyle = '#B0A984';
      pen.fillRect(w * (x - 0.037), h * 0.32, w * 0.055, h * 0.025);
      pen.fillStyle = '#73A7AE';
      pen.fillRect(w * (x - 0.025), h * 0.64, w * 0.029, h * 0.035);
    }
  }, { y: BAY_FLOOR + 0.47, z: z + 2.58, ry: Math.PI, ppm: 230 });
  for (const x of [-0.82, -0.76, -0.12, 0, 0.12, 0.76, 0.82]) {
    const y = BAY_FLOOR + (Math.abs(x) > 0.2 ? 0.45 : 1.33);
    glow(parent, CYAN, 0.28, x, y, z - 0.132, 0.52);
  }
  sign(parent, 1.21, 0.168, lettering('NCC-1701'), { y: BAY_FLOOR - 0.105, z: z - 0.159, ry: Math.PI, transparent: true, ppm: 280 });
  const closed = group(parent.parent, 'enterprise-secured-clamshell');
  closed.visible = false;
  const centre = BAY_FLOOR + 0.53;
  const dome = (scale, depth) => (angle) => {
    const [x, y, at] = lip(angle);
    return [x * scale, centre + (y - centre) * scale, depth + (at - z + 0.114) * scale ** 2];
  };
  const shell = skin(closed, [lip, dome(0.91, z - 0.188), dome(0.67, z - 0.264),
    dome(0.35, z - 0.309), dome(0, z - 0.326)], section, 24, paint, { reverse: true, progress: (i) => 0.026 - i * 0.0065 });
  joinRings(fairing, shell, 24);
  for (const x of [-0.59, -0.51, -0.11, 0, 0.11, 0.51, 0.59]) {
    const y = BAY_FLOOR + (Math.abs(x) > 0.4 ? 0.29 : 0.96);
    const depth = z - (Math.abs(x) > 0.4 ? 0.252 : 0.304);
    box(closed, 0.055, 0.025, 0.025, materials.white, x, y, depth, false);
    glow(closed, WHITE, 0.21, x, y, depth - 0.012, 0.36);
  }
  return closed;
}

function secondary(parent, materials) {
  const hull = group(parent, 'enterprise-secondary-hull');
  const bay = group(parent, 'enterprise-aft-clamshell');
  const a = KEEL.axis, z = KEEL.stern;
  const stations = [
    [z - 0.045, 1.05, a - 0.141, 0.86, 0.85, 0.66],
    [z + 0.30, 1.10, a - 0.108, 0.91, 0.81, 0.78],
    [z + 0.86, 1.16, a - 0.06, 0.93, 0.91, 0.81],
    [z + 1.72, 1.22, a + 0.01, 0.91, 0.98, 0.85],
    [z + 2.66, 1.32, a + 0.015, 1.02, 1.16, 0.89],
    [z + 3.9, 1.41, a + 0.015, 1.16, 1.35, 0.94],
    [z + 5.15, KEEL.beam / 2, a - 0.015, 1.37, 1.42, 0.96],
    [FORE - 0.92, 1.39, a - 0.014, 1.33, 1.35, 0.98],
    [FORE - 0.25, 1.32, a, 1.22, 1.22, 1.0],
    [FORE - 0.08, 1.21, a, 1.18, 1.18, 1.0],
  ];
  const section = ([at, r, y, up, down, power], angle) => {
    const s = Math.sin(angle), c = Math.cos(angle);
    const curve = at === stations[0][0] ? 0.084 * c ** 2 : 0;
    const vertical = s >= 0 ? Math.max(power, 0.92) : power;
    return [r * bend(c, vertical), y + (s >= 0 ? up : down) * bend(s, vertical), at + curve];
  };
  const painted = litPlating((pen, w, h, dark) => {
    const bands = [[0.05, 0.14, 0.71, 43], [0.11, 0.12, 0.74, 30], [0.38, 0.12, 0.74, 30], [0.45, 0.14, 0.71, 43],
      [0.55, 0.16, 0.64, 13], [0.94, 0.16, 0.64, 13]];
    windowRuns(pen, w, h, bands, dark);
    if (dark) {
      pen.save();
      pen.translate(w * 0.75, h * 0.986);
      pen.scale(4.5, 1);
      const spill = pen.createRadialGradient(0, 0, 0, 0, 0, h * 0.024);
      spill.addColorStop(0, '#C6D4D7');
      spill.addColorStop(0.44, '#86999F');
      spill.addColorStop(1, '#0000');
      pen.fillStyle = spill;
      pen.fillRect(-h * 0.024, -h * 0.024, h * 0.048, h * 0.048);
      pen.restore();
    }
    for (const s of [0.025, 0.475]) {
      if (dark) continue;
      pen.fillStyle = '#788890';
      pen.fillRect(s * w, 0.14 * h, 0.01 * w, 0.70 * h);
      pen.fillStyle = '#495D69';
      pen.fillRect((s + 0.002) * w, 0.22 * h, 0.004 * w, 0.39 * h);
    }
  }, 24, 24);
  const shell = skin(hull, stations, section, 24, painted, {
    progress: (i) => (stations[i][0] - stations[0][0]) / (stations.at(-1)[0] - stations[0][0]),
  });

  const neck = [
    [4.96, 0.72, -1.80, 2.24, 0.89], [5.42, 0.91, -1.53, 2.36, 0.83],
    [5.74, 1.02, -1.05, 2.20, 0.80], [5.97, 0.89, -0.42, 1.96, 0.78],
    [6.45, 0.75, 0.64, 1.66, 0.72], [6.91, 0.66, 1.60, 1.36, 0.68],
    [7.25, 0.77, 2.62, 1.54, 0.71], [7.49, 0.89, 3.10, 1.31, 0.72],
    [7.68, 1.06, 3.45, 1.48, 0.73],
  ];
  const throat = litPlating((pen, w, h, dark) => {
    windowRuns(pen, w, h, [[0.08, 0.21, 0.52, 12], [0.43, 0.21, 0.52, 12]], dark);
    if (dark) {
      for (const u of [0.708, 0.75, 0.792]) {
        pen.save();
        pen.translate(u * w, h * 0.21);
        pen.scale(0.059, 1.35);
        const radius = h * 0.30;
        const pool = pen.createRadialGradient(0, 0, 0, 0, 0, radius);
        pool.addColorStop(0, '#FFFFFF');
        pool.addColorStop(0.19, '#D0F1FF');
        pool.addColorStop(0.52, '#678892');
        pool.addColorStop(1, 'rgba(0,0,0,0)');
        pen.fillStyle = pool;
        pen.fillRect(-radius, -radius, radius * 2, radius * 2);
        pen.restore();
      }
      return;
    }
    pen.fillStyle = '#70848B';
    pen.fillRect(w * 0.744, h * 0.18, w * 0.012, h * 0.60);
  }, 13, 18, [512, 512], '#D2D8D7');
  throat.roughness = 0.58;
  const neckSkin = skin(hull, neck, ([y, r, mid, wide, power], angle) => {
    const x = r * bend(Math.cos(angle), power);
    const z = mid + wide * bend(Math.sin(angle), 0.85);
    return [x, y, z];
  }, 20, throat, { reverse: true });
  fairRoot(neckSkin, 5.29, 6.24);
  for (const x of [-0.34, 0, 0.34]) {
    const z = x ? 1.577 : 1.495;
    const lamp = box(hull, 0.090, 0.036, 0.102, materials.cowl, x, 7.414, z, false);
    lamp.rotation.x = -0.46;
    box(hull, 0.061, 0.024, 0.036, materials.white, x, 7.395, z - 0.040, false);
    glow(hull, CYAN, 0.25, x, 7.389, z - 0.053, 0.46);
  }

  deflector(hull, materials);
  const closed = bayRings(bay, (angle) => section(stations[0], angle), shell, painted, materials);
  const arrival = shuttleModel(bay, materials, 'enterprise-arriving-shuttle');
  arrival.position.set(0, BAY_FLOOR + 0.39, BAY_SILL);
  arrival.visible = false;
  return { open: bay, closed, arrival };
}

function pods(parent, materials, power) {
  const pair = group(parent, 'enterprise-nacelles-and-pylons');
  const profile = [
    [POD.aft + 0.08, 0.49, 0.475, -0.075, 0.035],
    [POD.aft + 0.28, 0.55, 0.527, -0.066, 0.032],
    [POD.aft + 0.85, 0.552, 0.521, -0.061, 0.027],
    [POD.aft + 2.05, 0.565, 0.549, -0.045, 0.025],
    [-7.24, 0.600, 0.551, -0.054, 0.031],
    [-4.62, 0.674, 0.619, -0.032, 0.05],
    [-2.02, 0.855, 0.786, 0.007, 0.058],
    [-0.81, 0.968, 0.884, 0.015, 0.030],
    [0.13, 1.024, 0.929, 0.009, 0.022],
    [0.71, POD.shoulder / 2 + 0.15, 0.932, 0, 0.016],
    [1.16, 0.964, 0.88, -0.014, 0.012],
    [POD_FORE - 0.26, 0.793, 0.737, -0.019, 0.003],
  ];
  const profileAt = (i) => (profile[i][0] - profile[0][0]) / (profile.at(-1)[0] - profile[0][0]);
  const section = ([z, r, h, y, flair], a) =>
    [r * bend(Math.cos(a), 0.88) * (1 - 0.14 * Math.abs(Math.cos(a + 0.22)) ** 35 *
      Math.max(0, 1 - ((z + 6.25) / 3.6) ** 4)), y + h * bend(Math.sin(a), 0.82) + flair * Math.cos(2 * a), z];
  const podSkin = litPlating((pen, w, h, dark) => {
    for (const [u, flip] of [[0.103, false], [0.397, true]]) {
      const x = w * u;
      if (!dark) {
        pen.fillStyle = '#43545E';
        pen.fillRect(x - w * 0.013, h * 0.047, w * 0.026, h * 0.87);
        pen.fillStyle = '#808E95';
        pen.fillRect(x + w * 0.012, h * 0.047, w * 0.004, h * 0.87);
      }
      for (let i = 0; i < 15; i += 1) {
        const y = h * (0.052 + i * 0.058);
        pen.fillStyle = dark ? (i % 4 ? '#77CCE6' : '#C3F7FF') : '#576D77';
        pen.fillRect(x - w * 0.0064, y, w * 0.013, h * (i < 4 ? 0.045 : 0.049));
      }
      const y0 = h * (flip ? 0.29 : 0.27), y1 = h * 0.70;
      const center = w * (flip ? 0.535 : 0.965);
      if (!dark) {
        const seam = w * (flip ? 0.572 : 0.925);
        pen.fillStyle = '#657479';
        pen.fillRect(seam, h * 0.086, 2.3, h * 0.83);
        pen.fillStyle = '#C1CBCA';
        pen.fillRect(seam + 2.3, h * 0.086, 1.4, h * 0.83);
        // Long recessed louvre with a bevel, shadow at its crown and fine baffles.
        for (const [inset, color] of [[0, '#849599'], [3, '#4B5D67'], [6, '#26343E']]) {
          pen.fillStyle = color;
          pen.beginPath();
          pen.moveTo(center - w * 0.020 + inset, y0 + inset);
          pen.lineTo(center + w * 0.021 - inset, y0 + 16 + inset);
          pen.lineTo(center + w * 0.018 - inset, y1 - 13 - inset);
          pen.lineTo(center - w * 0.013 + inset, y1 - inset);
          pen.closePath();
          pen.fill();
        }
        for (let i = 0; i < 15; i += 1) {
          pen.fillStyle = i % 3 ? '#596A73' : '#91A3AA';
          pen.fillRect(center - 7, y0 + (i + 2) * 17, 14, 2);
        }
        pen.save();
        pen.translate(w * (flip ? 0.474 : 0.026), h * 0.73);
        pen.rotate(flip ? -Math.PI / 2 : Math.PI / 2);
        pen.scale(1.45, 0.77);
        pen.font = `600 ${w * 0.037}px ${LETTER}`;
        pen.fillStyle = INK;
        pen.textAlign = 'center';
        pen.textBaseline = 'middle';
        pen.fillText('NCC-1701', 0, 0);
        pen.restore();
      }
      for (let i = 0; i < 5; i += 1) {
        pen.fillStyle = dark ? '#468795' : '#4B626B';
        pen.fillRect(center - 6, h * 0.59 + i * 5, 12, 2);
      }
    }
  }, 35, 25, [768, 1024]);

  const cowling = litPlating((pen, w, h, dark) => {
    for (const side of FLANKS) {
      const x = w * (side < 0 ? 0.092 : 0.408);
      for (const [width, color] of [[3, '#9DDAFE'], [9, '#45799B']]) {
        if (!dark && width === 3) continue;
        if (dark && width === 9) continue;
        pen.lineWidth = width;
        pen.strokeStyle = color;
        pen.beginPath();
        pen.moveTo(x, h * 0.86);
        pen.quadraticCurveTo(x + side * w * 0.049, h * 0.63, x + side * w * 0.035, h * 0.22);
        pen.stroke();
      }
    }
  }, 5, 20, [512, 192], '#55606B');
  const foreGlass = glasswork('fore'), aftGlass = glasswork('aft');
  power.collector = foreGlass;

  const pylonSkin = litPlating((pen, w, h, dark) => {
    for (const u of [0, 0.5, 1]) {
      for (const [gap, color] of [[0, '#A2ADB0'], [3, '#637983'], [7, '#34424C']]) {
        if (dark) continue;
        pen.fillStyle = color;
        pen.beginPath();
        pen.moveTo(u * w - 15 + gap, h * 0.119 + gap);
        pen.lineTo(u * w + 18 - gap, h * 0.128 + gap);
        pen.lineTo(u * w + 12 - gap, h * 0.85 - gap);
        pen.lineTo(u * w - 14 + gap, h * 0.885 - gap);
        pen.closePath();
        pen.fill();
      }
      for (let i = 0; i < 14; i += 1) {
        pen.fillStyle = dark ? '#407489' : '#69828C';
        pen.fillRect(u * w - 6, h * (0.165 + i * 0.0465), 12, i % 4 ? 2 : 4);
      }
      if (dark) {
        const x = u * w + w * 0.035;
        const pool = pen.createRadialGradient(x, h * 0.09, 0, x, h * 0.09, h * 0.16);
        pool.addColorStop(0, '#B4D4DB');
        pool.addColorStop(0.42, '#47646E');
        pool.addColorStop(1, 'rgba(0,0,0,0)');
        pen.fillStyle = pool;
        pen.fillRect(x - 95, 0, 190, h * 0.27);
      }
    }
  }, 16, 16, [384, 512]);
  const pylon = [
    [4.84, 0.78, -4.47, 0.25, 1.23], [5.04, 0.89, -4.52, 0.26, 1.42],
    [5.29, 1.13, -4.63, 0.23, 1.50], [5.59, 1.48, -4.75, 0.21, 1.33], [5.98, 1.88, -4.91, 0.196, 1.14],
    [6.65, 2.22, -5.18, 0.180, 1.02], [7.35, 2.52, -5.42, 0.168, 0.94],
    [8.14, 2.82, -5.63, 0.165, 0.92], [8.81, POD.x, -5.79, 0.208, 1.04],
  ];
  const fin = [
    [0.714, 0.15, -0.22, 0.64], [0.824, 0.11, -0.13, 0.49],
    [0.946, 0.067, -0.08, 0.31], [1.018, 0.014, -0.20, 0.08],
  ];

  for (const side of FLANKS) {
    const pylonPart = group(pair, 'enterprise-swept-pylon');
    const pylonLoft = skin(pylonPart, pylon, ([y, center, z, beam, chord], a) => {
      const c = Math.cos(a), s = Math.sin(a);
      const recess = 1 - 0.15 * Math.abs(c) ** 32;
      return [side * center + beam * bend(c, 0.72) * recess, y, z + chord * bend(s, 0.82)];
    }, 18, pylonSkin, { reverse: true });
    fairRoot(pylonLoft, 5.22, 5.66);

    const nacelle = group(pair, 'enterprise-warp-nacelle', side * POD.x, POD.y);
    skin(nacelle, profile, section, 24, podSkin, { progress: profileAt });
    skin(nacelle, [profile.at(-3), profile.at(-2), profile.at(-1),
      [POD_FORE - 0.14, 0.755, 0.713, -0.025, 0.002], [POD_FORE - 0.048, 0.705, 0.665, -0.004, 0],
      [POD_FORE, 0.638, 0.597, 0, 0]], ([z, r, h, y, flair], a) => section([z, r + 0.008, h + 0.008, y, flair], a),
    24, cowling);
    skin(nacelle, fin, ([y, r, z, chord], a) => [r * Math.cos(a), y, z + chord * Math.sin(a)], 10, materials.highlight, { reverse: true });

    const fore = group(nacelle, 'enterprise-bussard-collector', 0, 0, POD_FORE);
    turned(fore, [[0.627, -0.042], [0.610, -0.002], [0.585, 0.024], [0.546, 0.017], [0.523, -0.021]], materials.cowl, 24, 'fore');
    turned(fore, [[0.546, 0.014], [0.50, 0.056], [0.34, 0.122], [0.19, 0.151], [0, 0.161]], foreGlass, 24, 'fore', false, 0.546);

    const aft = group(nacelle, 'enterprise-nacelle-aft-optic', 0, -0.075, POD.aft);
    turned(aft, [[0.487, -0.13], [0.49, -0.07], [0.46, -0.018], [0.431, 0.014], [0.391, 0.038], [0.361, -0.083]], materials.cowl, 24, 'aft');
    turned(aft, [[0.374, -0.075], [0.34, -0.062], [0.22, -0.041], [0.13, 0.081], [0, 0.093]], aftGlass, 24, 'aft', false, 0.374);
    const blades = new THREE.BufferGeometry();
    const points = [];
    for (let i = 0; i < 16; i += 1) {
      const a = i * TAU / 16;
      const at = (r, turn, z) => [r * Math.sin(turn), r * Math.cos(turn), z];
      const root = at(0.15, a + 0.103, -0.018);
      const outer = at(0.364, a - 0.037, -0.078);
      const ridge = at(0.255, a - 0.031, -0.119);
      const shoulder = at(0.33, a + 0.014, -0.071);
      points.push(...root, ...outer, ...ridge, ...root, ...ridge, ...shoulder);
    }
    blades.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    blades.computeVertexNormals();
    mesh(aft, blades, std('#729AAA', { side: THREE.DoubleSide, metal: 0.35, rough: 0.37,
      emissive: '#477C8C', ei: 0.46 }), false);
    glow(aft, '#B3EEFF', 1.06, 0, 0, -0.065, 0.46);
    const flare = glow(aft, '#76DFFF', 1.65, 0, 0, -0.074, 0);
    flare.visible = false;
    power.nacelles.push(flare);
  }
}

function berth(parent, materials, m) {
  const rest = ground(parent);
  rest.name = 'enterprise-berth';
  box(rest, 3.4, 0.2, 8.6, m.dark, 0, 0.1, -0.3);
  for (const z of [3.5, -4.1]) box(rest, 3.48, 0.041, 0.18, m.accent, 0, 0.211, z, false);
  const trestles = [];
  for (const [z, y, r] of [[0.79, 4.51, 1.29], [-2.67, 4.53, 1.29]]) {
    const saddle = new THREE.TorusGeometry(r, 0.11, 6, 13, 2.03);
    saddle.rotateZ(-Math.PI / 2 - 1.015);
    mesh(rest, saddle, materials.highlight).position.set(0, y, z);
    box(rest, 1.27, 0.23, 0.68, materials.trim, 0, y - r - 0.14, z);
    box(rest, 0.67, y - r - 0.33, 0.65, m.plate, 0, (y - r - 0.05) / 2, z);
    for (const side of FLANKS) {
      trestles.push([[side * 1.44, 0.22, z], [side * r * 0.72, y - r * 0.66, z], 0.16, 0.20]);
      trestles.push([[0, 0.4, z], [side * r * 0.62, y - r * 0.74, z], 0.11]);
      box(rest, 0.24, 0.048, 0.21, materials.guide, side * 1.46, 0.221, z + 0.25, false);
    }
  }
  braces(rest, trestles, m.dark);
  for (const [x, z] of [[-1.6, 3.9], [1.6, 3.9], [-1.6, -4.5], [1.6, -4.5]]) {
    box(rest, 0.14, 0.046, 0.14, materials.guide, x, 0.224, z, false);
  }

  const staging = ground(parent);
  staging.name = 'enterprise-shuttle-staging';
  const [sx,, sz] = SHUTTLEBAY.berth.at;
  sign(staging, 2.5, 2.5, (pen, w, h) => {
    const c = w / 2;
    pen.strokeStyle = '#8498A3';
    pen.lineWidth = w * 0.028;
    pen.beginPath();
    pen.arc(c, c, w * 0.445, 0, TAU);
    pen.stroke();
    for (const side of FLANKS) {
      pen.fillStyle = '#7E9FAB';
      pen.fillRect(c + side * w * 0.29, h * 0.23, w * 0.018, h * 0.54);
    }
    text(pen, 'SHUTTLE', c, h * 0.83, { font: `600 ${Math.round(w * 0.073)}px ${LETTER}`, color: '#C6D7D8', align: 'center', base: 'middle' });
  }, { x: sx, y: 0.012, z: sz, rx: -Math.PI / 2, transparent: true, ppm: 130 });

  const pad = group(ground(parent), 'enterprise-berth-transporter', ...PAD);
  cyl(pad, 0.79, 0.84, 0.12, m.dark, 0, 0.06, 0, 27);
  cyl(pad, 0.71, 0.73, 0.03, materials.highlight, 0, 0.135, 0, 27, false);
  sign(pad, 1.41, 1.41, (pen, w) => {
    const c = w / 2;
    pen.fillStyle = '#26323C';
    pen.beginPath();
    pen.arc(c, c, w * 0.49, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#C0D6D7';
    pen.lineWidth = w * 0.012;
    for (const r of [0.46, 0.40, 0.25, 0.11]) {
      pen.beginPath();
      pen.arc(c, c, w * r, 0, TAU);
      pen.stroke();
    }
    for (let i = 0; i < 6; i += 1) {
      const a = i * TAU / 6;
      pen.save();
      pen.translate(c, c);
      pen.rotate(a);
      pen.fillStyle = '#7F9DA9';
      pen.fillRect(-w * 0.005, w * 0.255, w * 0.01, w * 0.15);
      pen.fillStyle = '#9FB7BE';
      pen.fillRect(-w * 0.017, w * 0.422, w * 0.034, w * 0.011);
      pen.restore();
    }
  }, { y: 0.152, rx: -Math.PI / 2, transparent: true, ppm: 200 });
  const halo = glow(pad, CYAN, 2.4, 0, 0.45, 0, 0);
  const lamps = Array.from({ length: 6 }, (_, i) => {
    const a = (i + 0.5) * TAU / 6;
    const lamp = box(pad, 0.16, 0.03, 0.06, basic(CYAN), Math.sin(a) * 0.74, 0.135, Math.cos(a) * 0.74, false);
    lamp.rotation.y = a;
    lamp.visible = false;
    return lamp;
  });

  const stand = group(ground(parent), 'enterprise-berth-controls', ...STAND);
  stand.rotation.y = Math.atan2(PAD[0] - STAND[0], PAD[2] - STAND[2]);
  box(stand, 0.50, 0.065, 0.39, m.dark, 0, 0.0325, 0);
  box(stand, 0.27, 0.95, 0.22, materials.trim, 0, 0.5, 0);
  box(stand, 0.18, 0.91, 0.035, materials.highlight, 0, 0.52, 0.12, false);
  const desk = group(stand, 'enterprise-berth-sliders', 0, 1, 0);
  desk.rotation.x = -0.35;
  box(desk, 0.72, 0.085, 0.42, materials.bright, 0, 0, 0, false);
  sign(desk, 0.66, 0.36, (pen, w, h) => {
    pen.fillStyle = '#1B252E';
    pen.fillRect(0, 0, w, h);
    for (const ux of [0.315, 0.5, 0.685]) {
      pen.fillStyle = '#58707A';
      pen.fillRect(w * (ux - 0.021), h * 0.10, w * 0.042, h * 0.67);
      pen.fillStyle = '#101518';
      pen.fillRect(w * (ux - 0.010), h * 0.13, w * 0.021, h * 0.62);
      pen.fillStyle = '#88A7B5';
      for (let i = 0; i < 8; i += 1) pen.fillRect(w * (ux + 0.028), h * (0.13 + 0.088 * i), w * 0.029, h * 0.012);
    }
    for (let i = 0; i < 5; i += 1) {
      pen.fillStyle = LIGHTS[i];
      pen.fillRect(w * (0.065 + (i % 2) * 0.06), h * (0.16 + i * 0.15), w * 0.034, h * 0.041);
    }
    text(pen, 'TRANSPORTER', w * 0.50, h * 0.89, { font: `600 ${Math.round(h * 0.10)}px ${LETTER}`, color: '#D7E6E8', align: 'center', base: 'middle' });
  }, { y: 0.044, rx: -Math.PI / 2, ppm: 300 });
  const sliders = [-0.122, 0, 0.122].map((x) => box(desk, 0.059, 0.043, 0.059, materials.lens, x, 0.062, -0.12, false));
  return { pad, halo, lamps, sliders };
}

export function build(g, m) {
  const materials = {
    bright: alloy('#C7CED0', null, 0.14),
    highlight: alloy('#9AAAB0', null, 0.08, 0.35),
    trim: alloy('#54646D', null, 0.045, 0.42),
    cowl: alloy('#303944', null, 0.027, 0.32),
    lens: std('#B5E3F2', { flat: false, rough: 0.23, metal: 0.25, emissive: '#70A9BD', ei: 0.51 }),
    bay: std('#393B37', { flat: false, rough: 0.65, side: THREE.DoubleSide, emissive: '#9F976F', ei: 0.078 }),
    bayFrame: std('#8E896C', { rough: 0.46, emissive: '#B5A678', ei: 0.16 }),
    bayPipe: std('#557180', { rough: 0.35, metal: 0.4, emissive: '#7C9BA3', ei: 0.12 }),
    bayDeck: std('#343B37', { rough: 0.63, emissive: '#596860', ei: 0.13 }),
    white: basic(WHITE),
    guide: basic('#DEB471'),
  };
  const ship = group(g, 'enterprise-moving-hull');
  const power = { impulse: [], nacelles: [] };
  primary(ship, materials, power.impulse);
  power.bay = secondary(ship, materials);
  pods(ship, materials, power);
  const escort = shuttleModel(ship, materials, 'enterprise-departure-escort');
  escort.visible = false;
  escort.userData.apart = true;                     // it flies its own way off the hull
  escort.scale.set(3.9, 3.4, 4.2);
  power.escort = escort;
  return { ...berth(g, materials, m), power };
}
