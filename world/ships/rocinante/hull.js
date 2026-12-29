// The Rocinante stands on its tail. +y is the nose, +z is dorsal and -x is port.
import { THREE, std, basic, box, cyl, glow, canvasTex, fitFont, text } from '../../../storyboard/rig.js';
import { leg } from '../stock.js';
import { dock } from './boarding.js';
import { read, hull, legs } from '../hullglb.js';
import { driveAt } from './drive.js';
export { burn } from './drive.js';

export const PAINT = { hull: '#5C6369', plate: '#444B53', dark: '#222931', rough: 0.64, metal: 0.3 };
export const ACCENT = '#AA3738';
const TYPE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (p) => p * p * (3 - 2 * p);
const mix = (a, b, p) => a + (b - a) * p;

// The pressure envelope and screen coordinates keep the fitted rooms independent of the armour.

const SLOPE = { y0: 14.6, z0: 1.85, k: 0.3567 };
const zf = (y) => SLOPE.z0 - (y - SLOPE.y0) * SLOPE.k;
export const TILT = Math.atan(SLOPE.k);             // how far the slope leans back from upright

// The hull's cross-sections, tail to nose: [y, half beam, dorsal z, ventral z, chamfer].
export const RINGS = [
  [2.3, 2.2, 1.7, -1.7, 0.9],                       // the drive shroud's bevel
  [2.75, 2.6, 2.0, -1.9, 0.8],
  [3.1, 2.75, 2.1, -2.0, 0.75],                     // the engineering block
  [7.0, 2.75, 2.1, -2.0, 0.75],
  [7.45, 2.55, 1.98, -1.94, 0.7],                   // the shoulder step, where the big manoeuvring pods sit
  [8.3, 2.25, 1.8, -1.85, 0.6],                     // a slight waist
  [12.6, 2.31, 1.9, -1.85, 0.62],                   // the crew section swelling a little
  [14.4, 2.22, 1.86, -1.85, 0.6],                   // and drawn in again
  [SLOPE.y0, 2.2, zf(SLOPE.y0), -1.85, 0.6],        // the nose's dorsal slope begins
  [14.95, 2.16, zf(14.95), -1.85, 0.59],
  [15.0, 2.08, zf(15.0), -1.85, 0.58],              // the cockpit band, set in
  [16.6, 1.86, zf(16.6), -1.84, 0.52],
  [16.65, 1.93, zf(16.65), -1.84, 0.52],
  [17.6, 1.75, zf(17.6), -1.8, 0.5],
  [19.3, 1.05, 0.18, -1.62, 0.32],                  // the chisel nose, the keel straight under it
  [19.7, 0.62, 0.0, -1.5, 0.18],
];

// The hull's section at height y, read off RINGS.
export function section(y) {
  let i = 0;
  while (i < RINGS.length - 2 && y > RINGS[i + 1][0]) i += 1;
  const [a, b] = [RINGS[i], RINGS[i + 1]];
  const k = clamp((y - a[0]) / (b[0] - a[0]));
  const at = (j) => a[j] + (b[j] - a[j]) * k;
  return { hw: at(1), zf: at(2), zb: at(3), c: at(4) };
}

// The outer armour steps out at engineering and the forward shoulder, and in at the aft bay.
// The constant port face at the sill also carries the live threshold.
export const SKIN = [
  [2.94, 2.30, 1.85, -1.75, 0.72],
  [3.20, 2.75, 2.08, -2.02, 0.66],
  [5.63, 2.75, 2.08, -2.02, 0.66],
  [5.84, 2.43, 2.08, -1.84, 0.57],
  [7.51, 2.43, 2.08, -1.84, 0.57],
  [7.82, 1.79, 1.64, -1.61, 0.51],
  [10.12, 1.76, 1.56, -1.53, 0.47],
  [10.63, 2.04, 1.68, -1.60, 0.56],
  [13.02, 1.94, 1.59, -1.42, 0.51],
  [13.45, 1.31, 1.10, -1.08, 0.42],
  [15.05, 1.24, 1.03, -1.17, 0.36],
  [15.48, 1.63, 1.23, -1.39, 0.44],
  [16.92, 1.23, 0.73, -1.29, 0.43],
  [17.48, 0.46, 0.01, -0.85, 0.18],
  [17.74, 0.22, -0.22, -0.69, 0.13],
];

export function outer(y) {
  let i = 0;
  while (i < SKIN.length - 2 && y > SKIN[i + 1][0]) i += 1;
  const [a, b] = [SKIN[i], SKIN[i + 1]];
  const p = clamp((y - a[0]) / (b[0] - a[0]));
  const at = (column) => mix(a[column], b[column], p);
  return { hw: at(1), zf: at(2), zb: at(3), c: at(4) };
}

export function corners({ hw, zf: f, zb: b, c }, grow = 0) {
  const [w, front, back] = [hw + grow, f + grow, b - grow];
  return [[w - c, front], [w, front - c], [w, back + c], [w - c, back], [-w + c, back], [-w, back + c], [-w, front - c], [-w + c, front]];
}

export const DOOR = { y0: 3.3, y1: 5.4, half: 0.62 };
export const SILL = [-2.75, DOOR.y0, 0];
const SOCKET = -1.25;                               // the dock socket's z, aft of the doorway

// The berth approach reaches the level truss along a shallow slope parallel to the ship.
export const GANTRY = {
  x: [-7.64, -6.46],
  foot: 9.15,
  head: 1.2,
  platform: { x: [-7.64, -2.85], z: [-1.0, 1.2], y: DOOR.y0 },
};

export function approachY(z) {
  return GANTRY.platform.y * clamp((GANTRY.foot - z) / (GANTRY.foot - GANTRY.head));
}

export const WINDOWS = {
  slope: SLOPE,
  main: [-0.74, 0.74, 15.56, 16.42],
  sides: [[-1.34, -0.86, 15.64, 16.32], [0.86, 1.34, 15.64, 16.32]],
  slit: [-0.66, 0.66, 16.56, 16.76],
  bar: [16.44, 16.54],
};

// A point on the slope at x and height y, `out` metres beyond it along its outward way.
export function onSlope(x, y, out = 0) {
  return [x, y + out * Math.sin(TILT), zf(y) + out * Math.cos(TILT)];
}

export const UP = 0.39;
const EYE = [0, 15.8, 0.1];
export const SEAT = { eye: EYE, look: [0, EYE[1] + 20 * Math.sin(UP), EYE[2] + 20 * Math.cos(UP)], light: { color: '#D8E6FF', intensity: 1.1 } };

// The cargo chamber's exterior aperture in hull metres. Its opening is independent of the crew airlock.
export const CARGO_HATCH = { x: 0.56, y: 6.68, z: 2.08, width: 1.37, length: 1.62 };
export const CARGO_SWING = -2.7;

const DORSAL = 7;
const VENTRAL = 3;
const PORT = 5;
const STARBOARD = 1;
const TAIL = SKIN[0][0];
const NOSE = SKIN.at(-1)[0];
const BENDS = SKIN.map(([y]) => y);
const ATLAS = { width: 2048, height: 2048, w: 496, h: 1008, gap: 8 };

function eachFacet(draw) {
  for (let face = 0; face < 8; face += 1) {
    const { w, h, gap } = ATLAS;
    draw(face, (face % 4) * (w + 2 * gap) + gap, Math.floor(face / 4) * (h + 2 * gap) + gap, w, h);
  }
}

const courseY = (y, h) => (NOSE - y) / (NOSE - TAIL) * h;
const pattern = (i, j) => ((Math.imul(i + 73, 1597334677) ^ Math.imul(j + 37, 3812015801)) >>> 0) / 4294967296;

function octagon(pen, x, y, w, h, trim) {
  pen.beginPath();
  pen.moveTo(x + trim, y);
  pen.lineTo(x + w - trim, y);
  pen.lineTo(x + w, y + trim);
  pen.lineTo(x + w, y + h - trim);
  pen.lineTo(x + w - trim, y + h);
  pen.lineTo(x + trim, y + h);
  pen.lineTo(x, y + h - trim);
  pen.lineTo(x, y + trim);
  pen.closePath();
}

function inscribe(pen, words, x, y, wide, size, color, track = 3) {
  const font = fitFont(pen, words, wide, size, TYPE, 750, track);
  text(pen, words, x, y, { font, color, align: 'center', base: 'middle', track: track + 'px' });
}

function plates(pen, face, w, h, heightMap, pale, paint) {
  const flank = face === PORT || face === STARBOARD;
  const rows = 25;
  for (let row = 0; row < rows; row += 1) {
    const edge = (i) => (i + (i > 0 && i < rows ? 0.52 * (pattern(i, face) - 0.5) : 0)) * h / rows;
    const y = edge(row);
    const rowHeight = edge(row + 1) - y;
      const tiles = 4 + ((face + row) % 4 === 0 ? 2 : 0);
    const tileWidth = w / tiles;
    for (let col = -1; col < tiles; col += 1) {
      const x = (col + (row % 2) * 0.5 + 0.13 * pattern(row, face + 19)) * tileWidth;
      const n = pattern(row + face * rows, col);
      if (!paint) {
        const aft = row > 16;
        const course = aft && !pale ? (pattern(row, face) > 0.53 ? 16 : -7) : 0;
        const light = heightMap ? 132 + n * 62 : (pale ? 151 : 61) + n * (pale ? 34 : 46) + course + (flank ? 0 : -9);
        pen.fillStyle = `rgb(${light - 4},${light + 1},${light + 5})`;
        pen.fillRect(x, y, tileWidth + 1, rowHeight + 1);
        continue;
      }
      pen.fillStyle = heightMap ? '#E4E4E4' : `rgba(220,223,218,${0.18 + 0.39 * n})`;
      pen.fillRect(x + 2, y + 2, (tileWidth - 3) * (0.43 + n * 0.56), 1 + n);
      pen.fillRect(x + 2, y + 2, 1.3, rowHeight - 2);
      pen.fillStyle = heightMap ? '#646464' : `rgba(20,25,29,${0.31 + 0.32 * n})`;
      pen.fillRect(x, y, tileWidth + 0.3, 1.2 + 1.55 * n);
      pen.fillRect(x, y, 0.9 + 1.25 * n, rowHeight);
      if (!heightMap && n > 0.38) {
        pen.fillStyle = n > 0.72 ? 'rgba(206,198,174,0.14)' : 'rgba(24,29,32,0.17)';
        pen.fillRect(x + 3, y + 3, tileWidth - 5, rowHeight - 5);
      }
      for (const end of [5, tileWidth - 6]) {
        pen.fillRect(x + end, y + rowHeight - 6, 3.2, 2.9);
        if (n > 0.53) pen.fillRect(x + end, y + 5, 3.2, 2.6);
      }
      if (n > 0.42) {
        pen.fillStyle = heightMap ? '#767676' : 'rgba(19,22,21,0.25)';
        pen.fillRect(x + 5, y + rowHeight - 11, tileWidth * n * 0.48, 1.3);
      }
      for (let chip = 0; chip < 5; chip += 1) {
        const scatter = pattern(chip + col * 11, row * 8 + face);
        pen.fillStyle = heightMap ? '#9A9A9A' : `rgba(188,185,169,${0.08 + 0.38 * scatter})`;
        pen.fillRect(x + 4 + scatter * (tileWidth - 10), y + 1.2 + (chip % 2) * (rowHeight - 5),
          1.6 + scatter * 4.5, 0.9 + scatter * 1.8);
      }
    }
  }
}

function liveryArt(pen, face, w, h, pale) {
  const side = face === PORT || face === STARBOARD;
  const paint = (lo, hi, y0, y1, color) => {
    pen.fillStyle = color;
    pen.fillRect(w * lo, courseY(y1, h), w * (hi - lo), courseY(y0, h) - courseY(y1, h));
  };
  const [a, b] = face === PORT ? [0.30, 0.71] : [0.29, 0.70];
  const stripe = pale ? '#A8493F' : '#A54242';

  if (!pale) {
    paint(0.07, 0.93, 15.74, 17.89, face === VENTRAL ? '#6D3036' : '#963D3E');
    if (side) {
      paint(0.06, 0.22, 5.68, 7.40, '#8F918C');
      paint(0.50, 0.94, 12.53, 13.58, '#979992');
      paint(0.62, 0.91, 14.02, 14.82, '#7C8183');
      paint(0.24, 0.46, 16.66, 17.89, '#4C5154');
    }
    if (face === 0 || face === 6) paint(0.08, 0.87, 11.54, 12.91, '#7F8587');
    if (face === 2 || face === 4) paint(0.13, 0.86, 12.01, 12.94, '#939691');
    if (side) {
      paint(0.09, 0.91, 3.43, 5.45, '#75373B');
      paint(0.42, 0.85, 3.47, 4.62, '#595B5D');
      paint(0.39, 0.88, 5.05, 5.67, '#9C9C92');
      paint(0.03, 0.28, 5.76, 7.33, '#9B9F9B');
      paint(0.45, 0.93, 6.08, 7.42, '#343B40');
      paint(a, b, 10.05, 14.0, '#C3C2B7');
    }
    if (face === DORSAL) {
      paint(0.02, 0.29, 3.26, 5.71, '#9D9C92');
      paint(0.71, 0.97, 3.26, 5.71, '#838984');
      paint(0.31, 0.68, 3.24, 5.46, '#42464B');
    }
    if (side || face === DORSAL) {
      paint(0.05, 0.41, 5.42, 5.85, '#848D8D');
      paint(0.55, 0.92, 5.67, 6.06, '#92948C');
      paint(0.31, 0.79, 7.04, 7.48, '#747F82');
      paint(0.13, 0.54, 9.50, 9.98, '#899194');
    }
    if (side || face === DORSAL) {
      paint(a - 0.04, a, 3.34, 15.5, stripe);
      paint(b, b + 0.045, 3.34, 15.5, stripe);
    }
  } else {
    if (side) {
      paint(0.08, 0.90, 6.1, 9.28, '#4E5760');
      paint(a - 0.01, b + 0.01, 10.07, 14.05, '#CDD0CB');
      paint(0.08, 0.20, 3.38, 5.62, '#B8B8AE');
    }
    if (face === VENTRAL) {
      for (let i = 0; i < 6; i += 1) paint(0.14 + i * 0.075, 0.185 + i * 0.075, 13.2, 13.61, '#AE5F54');
    }
  }

  if (side || face === DORSAL) {
    pen.save();
    pen.translate(w * (side ? (a + b) / 2 : 0.5), courseY(side ? 12.0 : 13.68, h));
    pen.rotate(face === PORT ? Math.PI / 2 : -Math.PI / 2);
    inscribe(pen, 'ROCINANTE', 0, 0, side ? 224 : 120, side ? 38 : 23, pale ? '#303A40' : '#9E2F35');
    if (pale && side) {
      pen.fillStyle = '#A94639';
      for (let i = 0; i < 6; i += 1) pen.fillRect(-108 + i * 24, 31, 19, 12);
    }
    pen.restore();
  }
}

function wear(pen, face, w, h) {
  for (let i = 0; i < 45; i += 1) {
    const x = pattern(i * 11, face + 20) * w;
    const y = pattern(i * 7, face + 74) * h;
    const length = 9 + 48 * pattern(i, face + 40);
    const streak = pen.createLinearGradient(x, y, x + 4, y + length);
    streak.addColorStop(0, i % 3 ? 'rgba(11,15,18,0.19)' : 'rgba(222,215,193,0.29)');
    streak.addColorStop(1, 'rgba(161,154,145,0)');
    pen.fillStyle = streak;
    pen.fillRect(x, y, 2 + i % 5, length);
  }
  for (let i = 0; i < 2550; i += 1) {
    const x = pattern(i, face + 3) * w;
    const y = pattern(i, face + 43) * h;
    const grain = pattern(i, face + 11);
    pen.fillStyle = i % 3 ? 'rgba(18,24,27,0.25)' : 'rgba(222,219,201,0.32)';
    pen.fillRect(x, y, 0.75 + grain * 2.6, 0.9 + grain * 1.6);
  }
  for (let i = 0; i < 56; i += 1) {
    const x = pattern(i * 5, face + 63) * w;
    const y = pattern(i * 3, face + 13) * h;
    pen.fillStyle = i % 3 ? 'rgba(41,33,29,0.22)' : 'rgba(211,218,209,0.26)';
    pen.fillRect(x, y, 0.8 + (i % 5) * 0.8, 4 + (i % 11) * 3);
  }
}

function atlas({ pale = false, heightMap = false } = {}) {
  const { width, height } = ATLAS;
  const made = canvasTex(width, height, (pen) => eachFacet((face, x, y, w, h) => {
    pen.save();
    pen.translate(x, y);
    pen.beginPath();
    pen.rect(-2, -2, w + 4, h + 4);
    pen.clip();
    pen.fillStyle = heightMap ? '#A8A8A8' : (pale ? '#A6ABAD' : '#4B5157');
    pen.fillRect(-2, -2, w + 4, h + 4);
    plates(pen, face, w, h, heightMap, pale, false);
    if (!heightMap) liveryArt(pen, face, w, h, pale);
    plates(pen, face, w, h, heightMap, pale, true);
    if (!heightMap) wear(pen, face, w, h);
    pen.restore();
  }));
  if (heightMap) made.colorSpace = THREE.NoColorSpace;
  return made;
}

let finishMaps;
const WORN_FINISHES = new Set(['frame', 'edge', 'tread', 'alloy', 'red', 'plate', 'lip']);
function finishes() {
  finishMaps ??= { s4: atlas(), s2: atlas({ pale: true }), relief: atlas({ heightMap: true }) };
  const skin = std('#FFFFFF', { rough: 0.59, metal: 0.41, emissive: '#FFFFFF', ei: 0.075 });
  skin.map = skin.emissiveMap = finishMaps.s4;
  skin.bumpMap = finishMaps.relief;
  skin.bumpScale = 0.042;
  skin.roughnessMap = finishMaps.relief;
  skin.roughness = 0.91;
  return {
    skin,
    frame: std('#464F58', { rough: 0.68, metal: 0.40, emissive: '#242C33', ei: 0.16 }),
    edge: std('#75828A', { rough: 0.52, metal: 0.48, emissive: '#333D44', ei: 0.18 }),
    tread: std('#343F48', { rough: 0.76, metal: 0.28, emissive: '#252A30', ei: 0.15 }),
    void: std('#26313B', { rough: 0.86, metal: 0.19, emissive: '#1A2129', ei: 0.14 }),
    alloy: std('#838480', { rough: 0.68, metal: 0.44, emissive: '#2C363A', ei: 0.14 }),
    red: std('#924346', { rough: 0.73, metal: 0.24, emissive: '#57272B', ei: 0.17 }),
    warning: std('#C2A167', { rough: 0.72, metal: 0.22, emissive: '#493A21', ei: 0.19 }),
    blue: basic('#9CD6FF', { fog: false }),
    white: basic('#E8F3F9', { fog: false }),
    mark: basic('#F27567', { fog: false }),
  };
}

function facet(face, y, u, off = 0) {
  const points = corners(outer(y));
  const [x, z] = points[face];
  const [x1, z1] = points[(face + 1) % 8];
  const dx = x1 - x;
  const dz = z1 - z;
  const length = Math.hypot(dx, dz);
  return [mix(x, x1, u) - dz / length * off, y, mix(z, z1, u) + dx / length * off];
}

function skinUV(face, y, u) {
  const { w, h, gap, width, height } = ATLAS;
  const x = (face % 4) * (w + 2 * gap) + gap + w * u;
  const py = Math.floor(face / 4) * (h + 2 * gap) + gap + courseY(y, h);
  return [x / width, 1 - py / height];
}

// The hull as Blender models it (blender/ beside this file writes hull.glb), read once as the
// module loads.
const BYTES = await read(new URL('./hull.glb', import.meta.url));

// The paints, handed to hull() so that every material name it asks for, mesh by mesh in the order
// it walks the model's tree, is written down: hull() swaps the materials, and the names are what
// finds the armour's faces and the bell's lip afterwards.
function noting(paints, names) {
  return new Proxy(paints, {
    get(target, key) {
      if (key !== 'other') names.push(key);
      return target[key];
    },
  });
}

// The armour's faces carry the drawn atlas: each vertex of 'skin_N' is laid on face N's tile by
// its height and how far across the face it lies, as today's code-built armour was. A cheek that
// stands proud of the face or sinks into it (a block's top and sides, a bevel, a step shoulder)
// adds its depth off the face to the way it faces, v for a cheek facing fore or aft and u for one
// facing across, so its tiles keep their size instead of being pulled into streaks.
function atlasUV(mesh, face, toShip) {
  const geometry = mesh.geometry;
  if (geometry.userData.atlas) return;
  const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
  const turn = new THREE.Matrix3().getNormalMatrix(toShip);
  const { position, normal } = geometry.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i).applyMatrix4(toShip);
    const points = corners(outer(p.y));
    const [a, b] = [points[face], points[(face + 1) % 8]];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const length = Math.hypot(dx, dz);
    const [tx, tz] = [dx / length, dz / length];
    const depth = Math.abs((p.x - a[0]) * -tz + (p.z - a[1]) * tx);
    let [y, u] = [p.y, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (length * length)];
    if (normal) {
      n.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
      y -= n.y * depth;                             // a cheek facing the nose runs down into its own face's tile
      u -= (n.x * tx + n.z * tz) * depth / length;  // a cheek facing across runs back into the tile
    }
    uv.set(skinUV(face, y, clamp(u)), i * 2);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.userData.atlas = true;
}

// A small tiling worn metal for every finish that is not the armour: faint plate lines, fastener
// dots, rubbed patches, scratches and streaks running aft, laid by world-space uv a tile to
// WORN metres, so the bell, cage, legs and fittings wear the same use as the drawn armour.
const WORN = 0.9;                                   // metres of surface to one tile
let wornMaps;
function wornMetal() {
  if (wornMaps) return wornMaps;
  const SIZE = 256;
  const tiled = (x, y, mark) => {
    for (const dx of [-SIZE, 0, SIZE]) for (const dy of [-SIZE, 0, SIZE]) mark(x + dx, y + dy);
  };
  const drawn = (height) => {
    const made = canvasTex(SIZE, SIZE, (pen) => {
      pen.fillStyle = height ? '#A0A0A0' : '#E2E2E2';
      pen.fillRect(0, 0, SIZE, SIZE);
      for (let i = 0; i < 26; i += 1) {             // tone that varies from patch to patch
        const [x, y, w, h, n] = [pattern(i, 3) * SIZE, pattern(i, 5) * SIZE, 30 + pattern(i, 7) * 90, 24 + pattern(i, 9) * 70, pattern(i, 11)];
        pen.fillStyle = height ? `rgba(${n > 0.5 ? 200 : 110},${n > 0.5 ? 200 : 110},${n > 0.5 ? 200 : 110},0.18)` : (n > 0.5 ? 'rgba(255,252,240,0.16)' : 'rgba(40,44,48,0.13)');
        tiled(x, y, (px, py) => pen.fillRect(px, py, w, h));
      }
      pen.fillStyle = height ? '#4C4C4C' : 'rgba(22,26,30,0.42)';
      for (const at of [0, 128]) {                  // plate lines, two to a tile each way
        pen.fillRect(0, at, SIZE, 1.4);
        pen.fillRect(at + (at ? 37 : 0), 0, 1.4, SIZE);
      }
      for (let i = 0; i < 16; i += 1) {             // fastener rows along the plate lines
        pen.fillStyle = height ? '#E8E8E8' : 'rgba(210,212,204,0.45)';
        pen.fillRect(i * 16 + 4, 4, 2.2, 2.2);
        pen.fillRect(i * 16 + 4, 132, 2.2, 2.2);
        pen.fillStyle = height ? '#3A3A3A' : 'rgba(18,20,22,0.35)';
        pen.fillRect(i * 16 + 4, 6.2, 2.2, 0.9);
        pen.fillRect(i * 16 + 4, 134.2, 2.2, 0.9);
      }
      for (let i = 0; i < 40; i += 1) {             // streaks running aft
        const [x, y, length] = [pattern(i, 21) * SIZE, pattern(i, 23) * SIZE, 18 + pattern(i, 25) * 70];
        const streak = pen.createLinearGradient(0, y, 0, y + length);
        streak.addColorStop(0, height ? 'rgba(80,80,80,0.25)' : (i % 4 ? 'rgba(20,22,24,0.22)' : 'rgba(150,92,64,0.18)'));
        streak.addColorStop(1, 'rgba(128,128,128,0)');
        pen.fillStyle = streak;
        tiled(x, y, (px, py) => pen.fillRect(px, py, 1.5 + (i % 3), length));
      }
      pen.lineWidth = 0.7;
      for (let i = 0; i < 70; i += 1) {             // scratches and chips to bright metal
        const [x, y, turn, far] = [pattern(i, 31) * SIZE, pattern(i, 33) * SIZE, pattern(i, 35) * Math.PI, 3 + pattern(i, 37) * 16];
        pen.strokeStyle = height ? 'rgba(60,60,60,0.5)' : 'rgba(236,234,222,0.36)';
        tiled(x, y, (px, py) => {
          pen.beginPath();
          pen.moveTo(px, py);
          pen.lineTo(px + Math.cos(turn) * far, py + Math.sin(turn) * far);
          pen.stroke();
        });
      }
      for (let i = 0; i < 900; i += 1) {            // grain
        pen.fillStyle = i % 3 ? (height ? 'rgba(90,90,90,0.3)' : 'rgba(24,28,30,0.18)') : (height ? 'rgba(190,190,190,0.3)' : 'rgba(230,228,214,0.2)');
        pen.fillRect(pattern(i, 41) * SIZE, pattern(i, 43) * SIZE, 1 + pattern(i, 45) * 1.6, 1 + pattern(i, 47) * 1.6);
      }
    });
    made.wrapS = made.wrapT = THREE.RepeatWrapping;
    if (height) made.colorSpace = THREE.NoColorSpace;
    return made;
  };
  wornMaps = { tint: drawn(false), relief: drawn(true) };
  return wornMaps;
}

// World-space uv for a plain finish's mesh: each vertex laid on the plane its normal faces most,
// in metres over WORN, as atlasUV lays the armour by the ship's own coordinates.
function worldUV(mesh, toShip) {
  const geometry = mesh.geometry;
  if (geometry.userData.worn || !geometry.attributes.normal) return;
  const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
  const turn = new THREE.Matrix3().getNormalMatrix(toShip);
  const { position, normal } = geometry.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i).applyMatrix4(toShip);
    n.fromBufferAttribute(normal, i).applyMatrix3(turn);
    const [ax, ay, az] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    const flat = ay >= ax && ay >= az ? [p.x, p.z] : ax >= az ? [p.z, p.y] : [p.x, p.y];
    uv.set([flat[0] / WORN, flat[1] / WORN], i * 2);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.userData.worn = true;
}

// Lays the worn metal on a material hullglb made for a plain finish, keeping its colour and shine.
function wearOn(material) {
  if (material.userData.worn) return;
  const { tint, relief } = wornMetal();
  material.map = tint;
  material.bumpMap = relief;
  material.bumpScale = 0.03;
  material.roughnessMap = relief;
  material.roughness = Math.min(1, material.roughness * 0.92 / 0.62);  // hullglb's grain averaged 0.92, the relief's 0.62
  material.userData.worn = true;
  material.needsUpdate = true;
}

// The four glow pools at the drive cage's top corners, where today's lamps sat.
function cagePools(parent) {
  for (const [x, z] of [[2.15, 1.73], [2.66, -1.01], [-2.15, -1.73], [-2.66, 1.02]]) {
    glow(parent, '#88C5FF', 0.23, x + Math.sign(x) * 0.078, 3.17, z + Math.sign(z) * 0.078, 0.31);
  }
}

function skinOpening(face, y0, y1, left, right) {
  const at = (y0 + y1) / 2;
  const axis = face === DORSAL ? 0 : 2;
  const start = facet(face, at, 0)[axis];
  const range = facet(face, at, 1)[axis] - start;
  return { y0, y1, u0: (left - start) / range, u1: (right - start) / range };
}

const ENTRY = skinOpening(PORT, DOOR.y0, DOOR.y1, -DOOR.half, DOOR.half);

function fitting(parent, face, y, u, off = 0) {
  const origin = new THREE.Vector3(...facet(face, y, u, off));
  const across = new THREE.Vector3(...facet(face, y, 1)).sub(new THREE.Vector3(...facet(face, y, 0))).normalize();
  const along = new THREE.Vector3(...facet(face, y + 0.02, u, off)).sub(new THREE.Vector3(...facet(face, y - 0.02, u, off))).normalize();
  const out = new THREE.Vector3().crossVectors(across, along).normalize();
  const up = new THREE.Vector3().crossVectors(out, across);
  const group = new THREE.Group();
  group.position.copy(origin);
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, out));
  parent.add(group);
  return group;
}

function placard(parent, wide, high, draw, x = 0, y = 0, z = 0) {
  const texture = canvasTex(Math.ceil(wide * 260), Math.ceil(high * 260), draw);
  const material = std('#FFFFFF', { rough: 0.72, metal: 0.14, emissive: '#FFFFFF', ei: 0.13 });
  material.map = material.emissiveMap = texture;
  material.transparent = true;
  material.depthWrite = false;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function badge(pen, w, h) {
  octagon(pen, w * 0.03, h * 0.03, w * 0.94, h * 0.94, h * 0.21);
  pen.fillStyle = '#973D33';
  pen.fill();
  inscribe(pen, 'GAS', w / 2, h * 0.46, w * 0.72, Math.round(h * 0.50), '#E0DCD0');
  inscribe(pen, 'BERATNAS', w / 2, h * 0.77, w * 0.76, Math.round(h * 0.145), '#D6D3CB');
  wear(pen, 12, w, h);
}

function horse(pen, w, h) {
  // Horse-head stencil and its red name bar, as seen on the landed flank.
  pen.save();
  pen.scale(w / 120, h / 120);
  pen.fillStyle = '#D0D1C6';
  pen.beginPath();
  pen.moveTo(20, 81);
  pen.bezierCurveTo(26, 60, 38, 45, 53, 35);
  pen.lineTo(49, 15);
  pen.lineTo(65, 26);
  pen.lineTo(75, 17);
  pen.lineTo(78, 36);
  pen.bezierCurveTo(89, 45, 90, 57, 103, 66);
  pen.lineTo(96, 81);
  pen.lineTo(78, 79);
  pen.lineTo(69, 66);
  pen.bezierCurveTo(63, 77, 75, 87, 83, 92);
  pen.lineTo(22, 99);
  pen.closePath();
  pen.fill();
  pen.fillStyle = '#454A50';
  pen.fillRect(75, 48, 6, 4);
  pen.strokeStyle = '#626367';
  pen.lineWidth = 2.5;
  pen.beginPath();
  pen.moveTo(34, 85);
  pen.quadraticCurveTo(36, 61, 58, 42);
  pen.stroke();
  pen.rotate(-0.11);
  pen.fillStyle = '#8F3437';
  pen.fillRect(13, 99, 98, 12);
  inscribe(pen, 'ROCINANTE', 62, 105, 92, 9, '#E5DAD1', 1);
  pen.restore();
}

function markings(parent) {
  const pale = new THREE.Group();
  const dark = new THREE.Group();
  pale.name = 'rocinante-season-2-badges';
  dark.name = 'rocinante-season-4-emblem';
  parent.add(pale, dark);
  for (const face of [PORT, STARBOARD]) {
    const front = fitting(pale, face, 15.95, 0.47, 0.028);
    placard(front, 0.94, 1.36, badge).rotation.z = Math.PI / 2;
    const aft = fitting(pale, face, 4.32, face === PORT ? 0.17 : 0.53, face === PORT ? 0.136 : 0.176);
    const aftWidth = face === PORT ? 0.96 : 1.55;
    placard(aft, aftWidth, face === PORT ? 0.76 : 1.68, badge).rotation.z = Math.PI / 2;
    const lower = fitting(dark, face, 4.37, face === PORT ? 0.83 : 0.62, face === PORT ? 0.014 : 0.176);
    placard(lower, 0.67, 0.76, horse);
  }
  return { pale, dark };
}

export function livery(parts, season) {
  const paint = parts?.paint;
  if (!paint) return;
  const pale = season === 2;
  paint.skin.map = pale ? finishMaps.s2 : finishMaps.s4;
  if (!paint.skin.userData.plated) paint.skin.emissiveMap = paint.skin.map;   // plated armour is lit by nothing of its own
  paint.pale.visible = pale;
  paint.dark.visible = !pale;
}

// The two stencils the model does not carry, on the model's own fittings: '36-A / AIRLOCK' over
// the doorway and 'SERVICE 04' on the belly hatch.
function signs(parent) {
  const { y0, y1 } = DOOR;
  const frame = fitting(parent, PORT, (y0 + y1) / 2, (ENTRY.u0 + ENTRY.u1) / 2, 0.04);
  placard(frame, 0.57, 0.14, (pen, w, h) => {
    pen.fillStyle = '#424950';
    pen.fillRect(0, 0, w, h);
    inscribe(pen, '36-A  /  AIRLOCK', w / 2, h / 2, w * 0.88, Math.round(h * 0.58), '#CDC7B6', 1);
  }, 0, (y1 - y0) / 2 + 0.24, 0.258);
  const belly = fitting(parent, VENTRAL, 11.56, 0.5, 0.904);
  belly.position.addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(belly.quaternion), 0.10);
  belly.scale.set(1.40, 1.20, 1);
  placard(belly, 0.91, 1.45, (pen, w, h) => {
    pen.strokeStyle = '#7A8385';
    pen.lineWidth = 2;
    pen.strokeRect(w * 0.05, h * 0.13, w * 0.9, h * 0.76);
    for (const y of [0.32, 0.54, 0.74]) {
      pen.fillStyle = '#333A3D';
      pen.fillRect(w * 0.10, h * y, w * 0.80, 4);
      pen.fillStyle = '#88908F';
      pen.fillRect(w * 0.70, h * y - 12, w * 0.09, 3);
    }
    inscribe(pen, 'SERVICE  04', w / 2, h * 0.83, w * 0.72, 18, '#ADB1A7', 2);
  }, 0, 0, 0.024);
}

export function cargoHatch(parts, progress) {
  if (parts?.cargoLid) parts.cargoLid.rotation.x = CARGO_SWING * smooth(clamp(progress));
}

function torpedo(launcher, m) {
  const group = new THREE.Group();
  group.name = 'rocinante-torpedo-shot';
  launcher.add(group);
  cyl(group, 0.060, 0.052, 0.39, m.alloy, 0, 0, 0, 8, false);
  cyl(group, 0.028, 0.060, 0.09, m.red, 0, 0.23, 0, 8, false);
  box(group, 0.18, 0.11, 0.034, m.frame, 0, -0.13, 0, false);
  group.rotation.x = 0.39;
  group.visible = false;
  group.scale.setScalar(0.001);
  return group;
}

export function torpedoAt(parts, progress) {
  const projectile = parts?.torpedo;
  if (!projectile) return;
  const p = clamp(progress);
  projectile.visible = p > 0 && p < 1;
  projectile.scale.setScalar(projectile.visible ? 1 : 0.001);
  projectile.position.set(0, -0.14 + p * 3.2, 0.11 + p * 2.05);
}

export function approachGear(parent, down) {
  for (const gear of parent.children.filter((part) => part.userData.gear)) {
    const [x, y, z] = gear.userData.gear.into;
    gear.visible = down > 0.03;
    gear.scale.setScalar(Math.max(down, 0.001));
    gear.position.set(x * (1 - down), y * (1 - down), z * (1 - down));
  }
}

export function doors(ajar, parts) {
  if (!parts?.leaves) return;
  const open = smooth(clamp(ajar / 0.6));
  parts.leaves.forEach((leaf, i) => {
    leaf.position.z = (i ? 1 : -1) * (DOOR.half / 2 + (DOOR.half - 0.20) * open);
  });
  for (const mesh of parts.crossing) mesh.visible = ajar <= 0.005;
  parts.opened.visible = ajar > 0.005;
}

// The armour as worn plate (hullglb.js, "Plating"). Its atlas draws every plate and its relief sinks
// the joints between them and gives each a shine of its own, so no sheets are laid over it: the one
// material goes on all eight faces. The atlas and its relief are the ones the plain armour wears, 45 MB
// of pictures: more than the 20 a ship's plating may draw, but the plating adds none of its own to them. The frame between them is dark worn plate in sheets.
function armoured(made, m) {
  let armour = null;
  made.root.traverse((child) => {
    if (!child.isMesh || !child.material.userData.plated || !child.userData.surface.paint.startsWith('skin_')) return;
    armour ??= Object.assign(child.material, { bumpMap: m.skin.bumpMap, bumpScale: m.skin.bumpScale, roughnessMap: m.skin.roughnessMap, metalnessMap: m.skin.roughnessMap });
    child.material = armour;
  });
  return armour ?? m.skin;
}

export function build(parent) {
  const m = finishes();
  m.skin.vertexColors = true;                        // the shade Blender baked, under the atlas
  const core = basic('#11161D', { fog: false });
  const lip = m.edge.clone();
  const plainEdge = std('#636E76', { rough: 0.56, metal: 0.46, emissive: '#2B343A', ei: 0.16 });  // edge, toned down where the model lays it over large faces
  const paints = {
    frame: { plain: m.frame, plated: { finish: 'weathered', sheet: 0.7, nodes: ['body'] } }, edge: plainEdge, tread: m.tread, void: m.void, alloy: m.alloy, red: m.red, warning: m.warning,
    plate: std(PAINT.plate, { rough: PAINT.rough, metal: PAINT.metal }),
    seam: { color: '#14181C', rough: 0.8, metal: 0.2 },
    lamp_blue: m.blue, lamp_white: m.white, lamp_mark: m.mark,
    lip, ignition: core,
    other: m.frame,
  };
  const armour = { plain: m.skin, plated: { finish: 'weathered', layout: false, map: false, color: '#E2E7F0', rough: 0.85, metal: 0.45, tint: 0.9 } };
  for (let face = 0; face < 8; face += 1) paints['skin_' + face] = armour;
  const names = [];
  const made = hull(parent, BYTES, noting(paints, names));
  made.root.updateMatrixWorld(true);
  const toShip = new THREE.Matrix4().copy(parent.matrixWorld).invert();
  let drawnLip = null;
  let i = 0;
  made.root.traverse((child) => {
    if (!child.isMesh) return;
    const name = names[i++];
    const face = /^skin_(\d)$/.exec(name ?? '');
    if (face) atlasUV(child, Number(face[1]), toShip.clone().multiply(child.matrixWorld));
    if (WORN_FINISHES.has(name) && !child.material.userData.plated) {
      worldUV(child, toShip.clone().multiply(child.matrixWorld));
      wearOn(child.material);
    }
    if (name === 'lip') drawnLip = child.material;
    if (name === 'ignition') child.name = 'epstein-ignition';
  });
  const gear = legs(made, { gear_pd: [-2.3, 3.8, 1.65], gear_pv: [-2.3, 3.8, -1.65], gear_sd: [2.3, 3.8, 1.65], gear_sv: [2.3, 3.8, -1.65] });
  for (const group of Object.values(gear)) parent.attach(group);   // approachGear walks the ship's own children
  const { nodes } = made;
  const crossing = nodes.lock_shut ? [nodes.lock_shut] : [box(parent, 0.035, DOOR.y1 - DOOR.y0 - 0.034, DOOR.half * 2, m.void, SILL[0] + 0.20, (DOOR.y0 + DOOR.y1) / 2, 0, false)];
  const launcher = fitting(parent, VENTRAL, 15.09, 0.48, 0.21);
  const shot = torpedo(launcher, m);
  const paint = { skin: armoured(made, m), ...markings(parent) };
  signs(parent);
  cagePools(parent);
  const drive = driveAt(parent, { at: [0, 0.225, 0], radius: 1.86, core, lip: drawnLip ?? lip });
  dock(parent, GANTRY, SILL, approachY, SOCKET);
  const parts = { leaves: [nodes.door_aft, nodes.door_fore], crossing, opened: nodes.lock_open, paint, drive, cargoLid: nodes.cargo_lid, torpedo: shot };
  livery(parts, 4);
  doors(0, parts);
  return parts;
}
