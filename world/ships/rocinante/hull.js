// The Rocinante stands on its tail. +y is the nose, +z is dorsal and -x is port.
import { THREE, std, basic, box, cyl, glow, canvasTex, fitFont, text } from '../../../storyboard/rig.js';
import { leg } from '../stock.js';
import { dock } from './boarding.js';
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

function skinQuads() {
  return { positions: [], uvs: [], indices: [] };
}

function quad(surface, face, a, b, c, d) {
  const start = surface.positions.length / 3;
  for (const [y, u, off] of [a, b, c, d]) {
    surface.positions.push(...facet(face, y, u, off));
    surface.uvs.push(...skinUV(face, y, u));
  }
  if (a.some((value, i) => value !== b[i])) surface.indices.push(start, start + 1, start + 2);
  surface.indices.push(start, start + 2, start + 3);
}

function addSkin(parent, surface, material, name) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(surface.positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(surface.uvs, 2));
  geo.setIndex(surface.indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function patch(surface, face, y0, y1, u0, u1, off = 0) {
  const rows = [y0, ...BENDS.filter((y) => y0 < y && y < y1), y1];
  for (let i = 1; i < rows.length; i += 1) {
    const [a, b] = [rows[i - 1], rows[i]];
    quad(surface, face, [a, u0, off], [a, u1, off], [b, u1, off], [b, u0, off]);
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
const CARGO = skinOpening(DORSAL, CARGO_HATCH.y - CARGO_HATCH.length / 2, CARGO_HATCH.y + CARGO_HATCH.length / 2,
  CARGO_HATCH.x - CARGO_HATCH.width / 2, CARGO_HATCH.x + CARGO_HATCH.width / 2);
const BAY = { y0: 7.89, y1: 9.99, u0: 0.13, u1: 0.90 };
const TRENCH = { y0: 10.67, y1: 14.85, u0: 0.09, u1: 0.25 };

function holeWalls(surface, face, { y0, y1, u0, u1 }, depth) {
  quad(surface, face, [y0, u0, 0], [y0, u1, 0], [y0, u1, -depth], [y0, u0, -depth]);
  quad(surface, face, [y1, u1, 0], [y1, u0, 0], [y1, u0, -depth], [y1, u1, -depth]);
  const rows = [y0, ...BENDS.filter((y) => y0 < y && y < y1), y1];
  for (let i = 1; i < rows.length; i += 1) {
    const [a, b] = [rows[i - 1], rows[i]];
    quad(surface, face, [b, u0, 0], [a, u0, 0], [a, u0, -depth], [b, u0, -depth]);
    quad(surface, face, [a, u1, 0], [b, u1, 0], [b, u1, -depth], [a, u1, -depth]);
  }
}

function cutFacet(surface, face, openings) {
  let y = TAIL;
  for (const hole of openings) {
    const { y0, y1, u0, u1, depth } = hole;
    patch(surface, face, y, y0, 0, 1);
    patch(surface, face, y0, y1, 0, u0);
    patch(surface, face, y0, y1, u1, 1);
    holeWalls(surface, face, hole, depth);
    if (hole.floor) patch(surface, face, y0, y1, u0, u1, -depth);
    y = y1;
  }
  patch(surface, face, y, NOSE, 0, 1);
}

// A raised slab follows a facet, with an eight-sided face and sloped cheeks.
function raised(surface, face, y0, y1, u0, u1, depth) {
  const d = Math.min((y1 - y0) * 0.19, 0.22);
  const u = (u1 - u0) * 0.15;
  const lower = [[y0, u0], [y0, u1], [y0, u1], [y1, u1], [y1, u1], [y1, u0], [y1, u0], [y0, u0]];
  const upper = [[y0 + d * 0.35, u0 + u], [y0 + d * 0.35, u1 - u], [y0 + d, u1], [y1 - d, u1],
    [y1 - d * 0.35, u1 - u], [y1 - d * 0.35, u0 + u], [y1 - d, u0], [y0 + d, u0]];
  const high = (i) => [...upper[i], depth];
  for (let i = 0; i < upper.length; i += 1) {
    const n = (i + 1) % upper.length;
    quad(surface, face, [...lower[i], 0], [...lower[n], 0], high(n), high(i));
  }
  quad(surface, face, high(0), high(1), high(2), high(7));
  quad(surface, face, high(7), high(2), high(3), high(6));
  quad(surface, face, high(6), high(3), high(4), high(5));
}

function armour(parent, m) {
  const shell = skinQuads();
  for (let face = 0; face < 8; face += 1) {
    const holes = [];
    if (face === PORT) holes.push({ ...ENTRY, depth: 0.55 });
    if (face === DORSAL) holes.push({ ...CARGO, depth: 0.91 });
    if (face === PORT || face === STARBOARD) holes.push({ ...BAY, depth: 0.29, floor: true }, { ...TRENCH, depth: 0.13, floor: true });
    if (face === DORSAL) holes.push({ y0: 16.91, y1: 17.67, u0: 0.30, u1: 0.70, depth: 0.26, floor: true });
    cutFacet(shell, face, holes);
  }
  for (const face of [PORT, STARBOARD]) {
    raised(shell, face, 10.66, 12.86, 0.28, 0.98, 0.28);
    raised(shell, face, 12.96, 13.56, 0.30, 0.94, 0.24);
    raised(shell, face, 5.42, 5.93, 0.03, 0.95, face === PORT ? 0.43 : 0.27);
    if (face === PORT) raised(shell, face, 3.35, 5.30, 0.04, 0.25, 0.12);
    else raised(shell, face, 3.35, 5.30, 0.12, 0.88, 0.16);
  }
  for (const face of [0, 2, 4, 6]) {
    raised(shell, face, 3.24, 5.57, 0.02, 0.98, 0.15);
    raised(shell, face, 6.02, 7.38, 0.08, 0.92, 0.12);
    raised(shell, face, 10.66, 12.91, 0.05, 0.95, 0.21);
    raised(shell, face, 15.58, 16.85, 0.08, 0.94, 0.09);
  }
  raised(shell, DORSAL, 10.78, 12.91, 0.15, 0.88, 0.74);
  raised(shell, VENTRAL, 10.28, 12.97, 0.07, 0.93, 0.98);
  raised(shell, VENTRAL, 14.02, 14.69, 0.09, 0.88, 0.43);
  raised(shell, DORSAL, 14.07, 14.94, 0.21, 0.79, 0.14);
  for (const [face, y, u] of [[DORSAL, 3.38, 0.12], [DORSAL, 4.16, 0.62], [VENTRAL, 3.80, 0.15], [VENTRAL, 4.63, 0.54]]) {
    raised(shell, face, y, y + 0.53, u, u + 0.30, 0.046);
  }
  addSkin(parent, shell, m.skin, 'rocinante-armour');
  for (const [y, material, top] of [[TAIL, m.frame, false], [NOSE, m.tread, true]]) {
    prism(parent, material, [[y, corners(outer(y))]], { cap: top ? 'top' : 'bottom' });
  }
}

function prism(parent, material, rings, { cap = 'both', name = '' } = {}) {
  const geo = new THREE.BufferGeometry();
  const points = [];
  const indices = [];
  const n = rings[0][1].length;
  for (const [y, ring] of rings) for (const [x, z] of ring) points.push(x, y, z);
  for (let row = 1; row < rings.length; row += 1) {
    for (let i = 0; i < n; i += 1) {
      const a = (row - 1) * n + i;
      const b = (row - 1) * n + (i + 1) % n;
      indices.push(a, b, b + n, a, b + n, a + n);
    }
  }
  const top = (rings.length - 1) * n;
  for (let i = 1; i < n - 1; i += 1) {
    if (cap === 'bottom' || cap === 'both') indices.push(0, i + 1, i);
    if (cap === 'top' || cap === 'both') indices.push(top, top + i, top + i + 1);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function chamfered(wide, deep, trim, x = 0, z = 0) {
  return corners({ hw: wide / 2, zf: deep / 2, zb: -deep / 2, c: trim })
    .map(([a, b]) => [x + a, z + b]);
}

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

function beam(parent, mat, a, b, width, depth = width) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const at = start.clone().lerp(end, 0.5);
  const mesh = box(parent, width, start.distanceTo(end), depth, mat, ...at, false);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.sub(start).normalize());
  return mesh;
}

function collar(parent, mat, w, h, depth, x, y, z, trim = 0.14, rail = 0.065) {
  const outline = [[-w / 2 + trim, -h / 2], [w / 2 - trim, -h / 2], [w / 2, -h / 2 + trim],
    [w / 2, h / 2 - trim], [w / 2 - trim, h / 2], [-w / 2 + trim, h / 2],
    [-w / 2, h / 2 - trim], [-w / 2, -h / 2 + trim]];
  const at = ([a, b]) => [x + a, y + b, z];
  for (let i = 0; i < outline.length; i += 1) beam(parent, mat, at(outline[i]), at(outline[(i + 1) % outline.length]), rail, depth);
}

// Bake the little static fittings together per finish. The deck gear and moving panels retain their pivots.
function batch(parent) {
  parent.updateMatrixWorld(true);
  const local = parent.matrixWorld.clone().invert();
  const materials = new Map();
  parent.traverse((mesh) => {
    if (!mesh.isMesh || mesh.name || mesh.material.map || mesh.material.transparent) return;
    const key = mesh.material;
    if (!materials.has(key)) materials.set(key, []);
    materials.get(key).push(mesh);
  });
  for (const [material, meshes] of materials) {
    if (meshes.length < 2) continue;
    const positions = [];
    const normals = [];
    for (const mesh of meshes) {
      const matrix = local.clone().multiply(mesh.matrixWorld);
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      geometry.applyMatrix4(matrix);
      positions.push(...geometry.attributes.position.array);
      normals.push(...geometry.attributes.normal.array);
      geometry.dispose();
      mesh.geometry.dispose();
      mesh.removeFromParent();
    }
    const made = new THREE.BufferGeometry();
    made.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    made.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    const mesh = new THREE.Mesh(made, material);
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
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
  paint.skin.map = paint.skin.emissiveMap = pale ? finishMaps.s2 : finishMaps.s4;
  paint.pale.visible = pale;
  paint.dark.visible = !pale;
}

function actuator(parent, m, x, y0, y1, z, r) {
  cyl(parent, r, r * 1.12, y1 - y0, m.frame, x, (y0 + y1) / 2, z, 6, false);
  cyl(parent, r * 0.62, r * 0.62, (y1 - y0) * 0.47, m.edge, x, y1 + (y1 - y0) * 0.19, z, 6, false);
  for (const y of [y0 + 0.04, y1 - 0.04]) cyl(parent, r * 1.18, r * 1.18, 0.055, m.alloy, x, y, z, 6, false);
}

function flankHardware(parent, m) {
  for (const face of [PORT, STARBOARD]) {
    const bay = fitting(parent, face, 8.94, 0.515, -0.244);
    box(bay, 1.52, 1.99, 0.045, m.void, 0, 0, 0, false);
    collar(bay, m.alloy, 1.72, 2.09, 0.15, 0, 0, 0.19, 0.20, 0.093);
    box(bay, 0.92, 1.69, 0.09, m.frame, -0.16, 0, 0.066, false);
    box(bay, 0.63, 1.66, 0.055, m.edge, -0.24, 0, 0.137, false);
    actuator(bay, m, 0.43, -0.70, 0.56, 0.043, 0.115);
    for (const y of [-0.61, -0.48, 0.51, 0.64]) box(bay, 0.16, 0.041, 0.015, m.void, -0.28, y, 0.17, false);
    for (const y of [-0.84, 0.83]) box(bay, 0.095, 0.037, 0.013, m.blue, 0.58, y, 0.22, false);

    for (const u of [0.13, 0.21]) {
      for (const [ya, yb] of [[10.79, 12.18], [12.30, 13.61], [13.78, 14.71]]) {
        beam(parent, m.edge, facet(face, ya, u, -0.045), facet(face, yb, u, -0.045), 0.027);
        for (const y of [ya, yb]) beam(parent, m.frame, facet(face, y, u, -0.121), facet(face, y, u, -0.045), 0.034);
      }
    }
    const upper = fitting(parent, face, 13.103, 0.85, 0.23);
    box(upper, 0.24, 0.58, 0.048, m.frame, 0, 0, 0, false);
    for (let i = 0; i < 5; i += 1) box(upper, 0.185, 0.038, 0.028, m.edge, 0, i * 0.085 - 0.19, 0.03, false);
    box(upper, 0.18, 0.031, 0.016, m.blue, 0, 0.24, 0.033, false);

    const skirt = fitting(parent, face, 5.66, 0.53, 0.255);
    for (const x of [-0.43, -0.20, 0.20, 0.43]) box(skirt, 0.10, 0.15, 0.043, m.frame, x, -0.02, 0, false);
    const service = fitting(parent, face, 6.24, 0.62, 0.02);
    box(service, 0.18, 0.50, 0.06, m.void, 0, 0, 0.02, false);
    for (let i = 0; i < 5; i += 1) box(service, 0.14, 0.038, 0.055, m.edge, 0, i * 0.075 - 0.15, 0.045, false);
  }

  // Smoothed corners on the belly panel are defined by the raised octagonal rim.
  const belly = fitting(parent, VENTRAL, 11.56, 0.5, 0.904);
  belly.position.addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(belly.quaternion), 0.10);
  belly.scale.set(1.40, 1.20, 1);
  box(belly, 1.40, 2.03, 0.045, m.frame, 0, 0, 0, false);
  collar(belly, m.alloy, 1.56, 2.18, 0.105, 0, 0, 0.036, 0.21, 0.094);
  for (const x of [-0.48, 0.48]) {
    box(belly, 0.11, 0.038, 0.026, m.mark, x, -0.81, 0.057, false);
    box(belly, 0.093, 0.079, 0.038, m.alloy, x, 0.77, 0.038, false);
  }
  beam(belly, m.edge, [-0.55, 0.67, 0.03], [0.55, 0.67, 0.03], 0.035);
  beam(belly, m.tread, [-0.59, -0.22, 0.03], [0.59, -0.22, 0.03], 0.037);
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

  const dorsal = fitting(parent, DORSAL, 11.77, 0.50, 0.454);
  collar(dorsal, m.edge, 2.01, 2.13, 0.096, 0, 0, 0.006, 0.21);
  for (const x of [-0.77, 0.77]) {
    for (const y of [-0.8, 0.8]) box(dorsal, 0.105, 0.065, 0.063, m.alloy, x, y, 0.033, false);
  }
  const maze = fitting(parent, DORSAL, 9.58, 0.50, 0.03);
  box(maze, 1.20, 1.17, 0.075, m.frame, 0, 0, 0, false);
  collar(maze, m.edge, 1.15, 1.14, 0.078, 0, 0, 0.039, 0.05, 0.035);
  for (let i = 0; i < 4; i += 1) {
    const span = 0.47 - i * 0.103;
    const path = [[span, -span], [-span, -span], [-span, span], [span, span], [span, -span + 0.13]];
    for (let j = 1; j < path.length; j += 1) {
      beam(maze, m.alloy, [...path[j - 1], 0.062], [...path[j], 0.062], 0.033, 0.021);
    }
  }
}

function cargo(parent, m) {
  const { x, y, z, width, length } = CARGO_HATCH;
  const chamber = new THREE.Group();
  chamber.name = 'rocinante-dorsal-cargo';
  parent.add(chamber);
  box(chamber, width - 0.055, length - 0.08, 0.045, m.tread, x, y, z - 0.912, false);
  collar(chamber, m.edge, width + 0.14, length + 0.13, 0.14, x, y, z + 0.025, 0.16);
  collar(chamber, m.frame, width + 0.30, length + 0.28, 0.085, x, y, z + 0.001, 0.19, 0.075);
  for (const side of [-1, 1]) {
    const edge = x + side * (width / 2 - 0.09);
    box(chamber, 0.042, length * 0.82, 0.025, m.blue, edge, y, z - 0.23, false);
    box(chamber, 0.14, length * 0.86, 0.18, m.alloy, edge, y, z - 0.78, false);
    box(chamber, 0.075, length * 0.82, 0.055, m.edge, edge, y, z - 0.50, false);
    for (let i = 0; i < 3; i += 1) {
      const at = y - 0.54 + i * 0.48;
      beam(chamber, m.blue, [x, at + 0.17, z - 0.883], [x + side * 0.45, at, z - 0.883], 0.071, 0.013);
    }
  }
  batch(chamber);

  const lid = new THREE.Group();
  lid.name = 'rocinante-cargo-lid';
  lid.position.set(x, y + length / 2, z + 0.033);
  parent.add(lid);
  const surface = skinQuads();
  raised(surface, DORSAL, CARGO.y0 + 0.04, CARGO.y1 - 0.03, CARGO.u0 + 0.008, CARGO.u1 - 0.008, 0.093);
  const lidSkin = addSkin(lid, surface, m.skin, 'rocinante-cargo-lid-armour');
  lidSkin.position.copy(lid.position).negate();
  box(lid, width - 0.07, length - 0.065, 0.125, m.frame, 0, -length / 2, 0, false);
  collar(lid, m.edge, width - 0.19, length - 0.16, 0.051, 0, -length / 2, 0.092, 0.13, 0.036);
  for (const side of [-1, 1]) {
    const hinge = cyl(lid, 0.092, 0.092, width * 0.24, m.alloy, side * width * 0.24, 0, 0.01, 8, false);
    hinge.rotation.z = Math.PI / 2;
    box(lid, 0.12, 0.08, 0.036, m.red, side * width * 0.32, -length + 0.15, 0.104, false);
    beam(lid, m.edge, [side * 0.53, -0.21, -0.081], [side * 0.53, -length + 0.18, -0.081], 0.049);
  }
  batch(lid);
  return lid;
}

export function cargoHatch(parts, progress) {
  if (parts?.cargoLid) parts.cargoLid.rotation.x = CARGO_SWING * smooth(clamp(progress));
}

function arrowTube(parent, material, start, end, base, tip, sides = 8) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const cylinder = cyl(parent, tip, base, a.distanceTo(b), material, ...a.clone().lerp(b, 0.5), sides, false);
  cylinder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  return cylinder;
}

function nose(parent, m) {
  for (const [x, z, start, end, style] of [
    [-0.84, 0.03, 17.02, 19.96, 'red'],
    [0.88, -0.96, 16.94, 19.91, 'spade'],
    [0.03, -0.49, 17.72, 19.45, 'white'],
  ]) {
    const at = (height, farther = 0) => [x + Math.sign(x) * farther, height, z];
    beam(parent, m.tread, at(start - 0.52), at(start + 0.31, 0.07), 0.24, 0.28);
    if (style !== 'white') beam(parent, m.alloy, at(start - 0.42, -0.20), at(start + 0.42, 0.07), 0.12, 0.17);
    arrowTube(parent, m.frame, at(start), at(end - 0.04, 0.16), 0.107, 0.038);
    arrowTube(parent, m.edge, at(start + 0.42, 0.035), at(start + 0.61, 0.05), 0.121, 0.099);
    arrowTube(parent, m.alloy, at(end - 0.57, 0.128), at(end - 0.46, 0.135), 0.058, 0.054, 6);
    if (style === 'spade') {
      const [sx, , sz] = at(end, 0.16);
      prism(parent, m.edge, [
        [end - 0.38, chamfered(0.09, 0.075, 0.019, sx, sz)],
        [end - 0.28, chamfered(0.19, 0.08, 0.023, sx, sz - 0.004)],
        [end - 0.06, chamfered(0.21, 0.061, 0.021, sx, sz - 0.015)],
        [end, chamfered(0.13, 0.048, 0.017, sx, sz - 0.019)],
      ]);
    } else {
      arrowTube(parent, style === 'red' ? m.mark : m.white, at(end - 0.075, 0.16), at(end, 0.16), 0.047, 0.034);
    }
  }

  // Angular bays contain small opaque hull-camera apertures.
  const recess = m.alloy.clone();
  recess.side = THREE.DoubleSide;
  for (const face of [PORT, STARBOARD, VENTRAL]) {
    const array = fitting(parent, face, 16.57, 0.51, 0.039);
    const ventral = face === VENTRAL;
    array.scale.set(ventral ? 1.35 : 1.18, 1.40, 1.25);
    box(array, 0.99, 0.68, 0.026, m.void, 0, 0, 0.009, false);
    const plate = new THREE.Shape(chamfered(1.04, 0.72, 0.09).map(([x, y]) => new THREE.Vector2(x, y)));
    for (const [x, y, radius] of [[-0.22, -0.09, 0.15], [0.02, 0.13, 0.16], [0.26, -0.09, 0.14]]) {
      const twist = x > 0 ? -0.24 : 0.32;
      const points = Array.from({ length: 3 }, (_, i) => {
        const theta = twist + i * Math.PI * 2 / 3;
        return new THREE.Vector2(x + radius * 1.28 * Math.sin(theta), y - radius * 1.28 * Math.cos(theta));
      });
      plate.holes.push(new THREE.Path(points));
      const rim = points.map(({ x, y }) => [x, y, 0.237]);
      const throat = points.map((p) => [mix(x, p.x, 0.55), mix(y, p.y, 0.55), 0.028]);
      const walls = [];
      for (let i = 0; i < rim.length; i += 1) {
        const next = (i + 1) % rim.length;
        walls.push(...rim[i], ...rim[next], ...throat[next], ...rim[i], ...throat[next], ...throat[i]);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(walls, 3));
      geometry.computeVertexNormals();
      array.add(new THREE.Mesh(geometry, recess));
      box(array, 0.025, 0.016, 0.013, x > 0 ? m.blue : m.alloy, x, y, 0.041, false);
    }
    const fascia = new THREE.Mesh(new THREE.ShapeGeometry(plate), m.frame);
    fascia.position.z = 0.237;
    array.add(fascia);
  }
}

function mounts(parent, m) {
  const aft = fitting(parent, DORSAL, 4.83, 0.79, 0.02);
  box(aft, 0.46, 0.93, 0.22, m.frame, 0, 0, 0.12, false);
  box(aft, 0.32, 0.72, 0.081, m.alloy, 0, 0, 0.256, false);
  arrowTube(aft, m.edge, [0, 0.12, 0.28], [0, 1.79, 0.41], 0.097, 0.047);
  arrowTube(aft, m.frame, [0, 0.43, 0.305], [0, 0.77, 0.33], 0.108, 0.092);
  arrowTube(aft, m.alloy, [0, 1.60, 0.394], [0, 1.79, 0.41], 0.065, 0.058);

  for (const [face, y] of [[6, 5.08], [0, 9.76], [4, 9.71], [2, 13.25], [6, 13.25], [4, 5.16]]) {
    const pocket = fitting(parent, face, y, 0.5, 0.065);
    box(pocket, 0.34, 0.43, 0.13, m.tread, 0, 0, 0.035, false);
    const turn = cyl(pocket, 0.13, 0.16, 0.116, m.frame, 0, -0.03, 0.14, 8, false);
    turn.rotation.x = Math.PI / 2;
    for (const x of [-0.055, 0.055]) {
      arrowTube(pocket, m.edge, [x, -0.03, 0.173], [x, 0.28, 0.257], 0.032, 0.020, 6);
    }
  }

  // A sculpted recess and rim read as a single opening underneath the bow armour.
  const launcher = fitting(parent, VENTRAL, 15.09, 0.48, 0.21);
  collar(launcher, m.alloy, 0.70, 0.82, 0.23, 0, 0, 0.074, 0.14);
  box(launcher, 0.53, 0.67, 0.014, m.void, 0, 0, 0.017, false);
  for (const x of [-0.16, 0.16]) box(launcher, 0.09, 0.43, 0.055, m.frame, x, -0.042, 0.031, false);
  return launcher;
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

const BELL = { lip: 0.25, radius: 2.04, top: 1.88, segments: 24 };

function wheel(radius, points, direction = 1) {
  return Array.from({ length: points }, (_, i) => {
    const phi = direction * i / points * 2 * Math.PI;
    return [radius * Math.sin(phi), radius * Math.cos(phi)];
  });
}

function bellRing(parent, material, profile, direction = 1) {
  return prism(parent, material, profile.map(([y, radius]) => [y, wheel(radius, BELL.segments, direction)]), { cap: 'none' });
}

function engine(parent, m) {
  const { lip, radius, segments, top } = BELL;
  const drum = new THREE.Group();
  drum.name = 'epstein-bell';
  parent.add(drum);
  bellRing(drum, m.frame, [[lip, radius], [0.68, 2.00], [1.05, 1.94], [1.47, 1.86], [top, 1.65]]);
  for (const [y, r, h, mat] of [
    [0.27, 2.057, 0.075, m.edge], [0.42, 2.066, 0.108, m.alloy],
    [0.74, 2.026, 0.047, m.edge], [1.04, 1.974, 0.084, m.frame],
    [1.26, 1.917, 0.043, m.edge], [1.48, 1.878, 0.069, m.alloy], [1.79, 1.758, 0.087, m.frame],
  ]) bellRing(drum, mat, [[y - h / 2, r - 0.018], [y - h * 0.18, r], [y + h / 2, r - 0.034]]);

  // A rounded lip turns into a recessed, narrowing chamber.
  const lipMetal = m.edge.clone();
  lipMetal.emissiveIntensity = 0.8;
  bellRing(drum, lipMetal, [[lip, radius], [lip - 0.025, 2.00], [lip - 0.025, 1.91], [lip + 0.05, 1.87]]);
  bellRing(drum, m.tread, [[lip + 0.048, 1.875], [0.47, 1.81], [0.70, 1.67], [1.09, 1.40], [1.45, 0.92]], -1);
  bellRing(drum, m.edge, [[0.73, 1.657], [0.77, 1.62], [0.80, 1.616]], -1);
  bellRing(drum, m.frame, [[1.19, 1.28], [1.23, 1.22], [1.28, 1.20]], -1);

  for (let i = 0; i < 16; i += 1) {
    const phi = (i + 0.5) * Math.PI / 8;
    const at = (r, y) => [r * Math.sin(phi), y, r * Math.cos(phi)];
    const notch = box(drum, 0.27, 0.23, 0.14, i % 2 ? lipMetal : m.alloy, ...at(2.035, 0.37), false);
    notch.rotation.y = phi;
    if (i % 2 === 0) box(drum, 0.10, 0.06, 0.018, m.tread, ...at(2.11, 0.40), false).rotation.y = phi;
    for (const [a, b] of [[[2.005, 0.48], [1.96, 0.97]], [[1.934, 1.1], [1.83, 1.58]]]) {
      beam(drum, m.tread, at(...a), at(...b), 0.026, 0.025);
    }
    beam(drum, m.frame, at(1.84, 0.42), at(0.99, 1.39), 0.043, 0.034);
  }
  const core = basic('#11161D', { fog: false });
  const ignition = cyl(drum, 0.89, 0.88, 0.045, core, 0, 1.46, 0, segments, false);
  ignition.name = 'epstein-ignition';
  const diffuser = cyl(drum, 0.55, 0.46, 0.16, m.void, 0, 1.43, 0, 12, false);
  diffuser.name = 'epstein-ignition-diffuser';

  const cage = new THREE.Group();
  cage.name = 'rocinante-engine-cage';
  parent.add(cage);
  const hullRing = [[2.15, 1.73], [2.66, 1.02], [2.66, -1.01], [2.15, -1.73],
    [-2.15, -1.73], [-2.66, -1.01], [-2.66, 1.02], [-2.15, 1.73]];
  const baseRing = [[1.63, 1.59], [2.19, 0.81], [2.19, -0.81], [1.63, -1.59],
    [-1.63, -1.59], [-2.19, -0.81], [-2.19, 0.81], [-1.63, 1.59]];
  const mount = (i) => [hullRing[i][0], 3.18, hullRing[i][1]];
  const foot = (i) => [baseRing[i][0], 1.29, baseRing[i][1]];
  for (let i = 0; i < 8; i += 1) {
    const next = (i + 1) % 8;
    const a = mount(i);
    const b = mount(next);
    const c = foot(i);
    const d = foot(next);
    beam(cage, m.edge, a, c, 0.135, 0.19);
    beam(cage, m.frame, a, b, 0.182, 0.18);
    beam(cage, m.frame, c, d, 0.13, 0.17);
    beam(cage, m.alloy, i % 2 ? b : a, i % 2 ? c : d, 0.082, 0.11);
    const middle = a.map((n, k) => mix(n, c[k], 0.28));
    box(cage, 0.21, 0.24, 0.20, m.frame, ...middle, false);
    if (i % 2 === 0) {
      const [x, , z] = a;
      const side = Math.sign(x);
      const back = Math.sign(z);
      const vent = [side * 2.29, 2.56, back * 1.61];
      beam(cage, m.edge, a, vent, 0.124);
      arrowTube(cage, m.frame, [x * 0.88, 2.57, z * 0.87], vent, 0.103, 0.119, 8);
      arrowTube(cage, m.void, vent, [vent[0] + side * 0.026, 2.56, vent[2] + back * 0.026], 0.071, 0.072, 8);
      box(cage, 0.087, 0.075, 0.07, m.blue, x + side * 0.067, 3.17, z + back * 0.065, false);
      box(cage, 0.065, 0.07, 0.065, m.white, c[0] + side * 0.08, c[1] + 0.045, c[2] + back * 0.055, false);
      glow(cage, '#88C5FF', 0.23, x + side * 0.078, 3.17, z + back * 0.078, 0.31);
      actuator(cage, m, x * 0.58, 1.66, 2.55, z * 0.75, 0.123);
    }
  }
  batch(drum);
  batch(cage);
  return driveAt(parent, { at: [0, lip - 0.025, 0], radius: 1.86, core, lip: lipMetal });
}

function landingGear(parent, m) {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const top = [sx * 2.3, 3.8, sz * 1.65];
      const foot = [sx * 3.3, 0.22, sz * 2.55];
      const gear = leg(parent, top);
      beam(gear, m.edge, top, foot, 0.21, 0.24);
      beam(gear, m.frame, [sx * 1.73, 2.56, sz * 1.33], [sx * 2.99, 1.30, sz * 2.27], 0.16);
      prism(gear, m.tread, [
        [0, chamfered(0.86, 0.85, 0.18, foot[0], foot[2])],
        [0.145, chamfered(1.16, 1.02, 0.22, foot[0], foot[2])],
        [0.30, chamfered(0.94, 0.88, 0.19, foot[0], foot[2])],
      ]);
      prism(gear, m.frame, [
        [0.22, chamfered(0.88, 0.73, 0.16, foot[0], foot[2])],
        [0.63, chamfered(0.67, 0.62, 0.12, sx * 3.13, sz * 2.42)],
        [1.63, chamfered(0.57, 0.51, 0.12, sx * 2.81, sz * 2.09)],
      ]);
      prism(gear, m.red, [
        [0.61, chamfered(0.62, 0.58, 0.14, sx * 3.17, sz * 2.46)],
        [1.02, chamfered(0.77, 0.64, 0.14, sx * 3.05, sz * 2.38)],
        [2.05, chamfered(0.68, 0.62, 0.14, sx * 2.75, sz * 2.11)],
        [2.28, chamfered(0.43, 0.45, 0.10, sx * 2.66, sz * 2.04)],
      ]);
      beam(gear, m.edge, [sx * 3.45, 0.82, sz * 2.55], [sx * 3.04, 1.95, sz * 2.22], 0.071, 0.057);
      box(gear, 0.19, 0.043, 0.055, m.blue, sx * 3.39, 0.19, sz * 2.85, false);
      batch(gear);
    }
  }
}

export function approachGear(parent, down) {
  for (const gear of parent.children.filter((part) => part.userData.gear)) {
    const [x, y, z] = gear.userData.gear.into;
    gear.visible = down > 0.03;
    gear.scale.setScalar(Math.max(down, 0.001));
    gear.position.set(x * (1 - down), y * (1 - down), z * (1 - down));
  }
}

function airlock(parent, m) {
  const { y0, y1, half } = DOOR;
  const high = y1 - y0;
  const y = (y1 + y0) / 2;
  const wall = SILL[0];
  const frame = fitting(parent, PORT, y, (ENTRY.u0 + ENTRY.u1) / 2, 0.04);
  collar(frame, m.frame, half * 2 + 0.27, high + 0.27, 0.18, 0, 0.01, 0, 0.23, 0.12);
  for (const side of [-1, 1]) {
    box(frame, 0.075, 1.47, 0.067, m.edge, side * (half + 0.044), 0.01, -0.026, false);
    for (const row of [-0.44, -0.24, -0.04, 0.16]) {
      const strip = box(frame, 0.069, 0.053, 0.012, m.warning, side * (half + 0.056), row, 0.056, false);
      strip.rotation.z = side * 0.28;
    }
    box(frame, 0.05, 0.33, 0.03, m.white, side * (half + 0.03), 0.59, 0.067, false);
  }
  box(frame, 0.93, 0.057, 0.073, m.white, 0, high / 2 + 0.024, 0.02, false);
  placard(frame, 0.57, 0.14, (pen, w, h) => {
    pen.fillStyle = '#424950';
    pen.fillRect(0, 0, w, h);
    inscribe(pen, '36-A  /  AIRLOCK', w / 2, h / 2, w * 0.88, Math.round(h * 0.58), '#CDC7B6', 1);
  }, 0, high / 2 + 0.24, 0.258);

  const socket = fitting(parent, PORT, y0 + 0.44, 0.03, 0.016);
  box(socket, 0.16, 0.30, 0.13, m.tread, 0, 0, 0.02, false);
  box(socket, 0.044, 0.056, 0.024, m.blue, 0, 0.108, 0.09, false);
  for (const x of [-0.055, 0.055]) {
    cyl(socket, 0.034, 0.034, 0.095, m.edge, x, -0.029, 0.089, 8, false).rotation.x = Math.PI / 2;
  }

  const opened = new THREE.Group();
  opened.name = 'rocinante-open-airlock';
  parent.add(opened);
  box(opened, 0.96, 0.10, half * 2 + 0.035, m.tread, wall + 0.48, y0 - 0.05, 0, false);
  box(opened, 0.04, high, half * 2, m.frame, wall + 1.02, y, 0, false);
  box(opened, 0.027, 0.81, 0.44, m.tread, wall + 0.98, y + 0.22, 0, false);
  for (const side of [-1, 1]) {
    box(opened, 0.81, 0.029, 0.028, m.blue, wall + 0.46, y0 + 0.005, side * (half - 0.063), false);
    box(opened, 0.028, 1.32, 0.031, m.blue, wall + 0.91, y, side * 0.47, false);
  }
  for (const [x, height, z, wide, tall, deep] of [
    [wall + 0.47, y1 - 0.05, 0, 0.94, 0.10, 1.24],
    [wall + 0.47, y, -half - 0.015, 0.94, high, 0.04],
    [wall + 0.47, y, half + 0.015, 0.94, high, 0.04],
  ]) box(opened, wide, tall, deep, m.frame, x, height, z, false);
  for (const side of [-1, 1]) {
    for (const x of [wall + 0.13, wall + 0.25, wall + 0.37, wall + 0.49, wall + 0.61, wall + 0.73, wall + 0.85]) {
      box(opened, 0.018, 0.006, 0.06, m.white, x, y0 + 0.004, side * 0.34, false);
    }
  }
  const cover = box(parent, 0.035, high - 0.034, half * 2, m.void, wall + 0.20, y, 0, false);
  cover.name = 'rocinante-airlock-back';
  const leaves = [-1, 1].map((side) => {
    const leaf = new THREE.Group();
    leaf.position.set(wall + 0.40, y, side * half / 2);
    parent.add(leaf);
    box(leaf, 0.085, high - 0.012, half - 0.006, m.edge, 0, 0, 0, false);
    box(leaf, 0.037, high - 0.18, half - 0.083, m.alloy, -0.057, 0.016, side * 0.012, false);
    for (const j of [-1, 0, 1]) {
      box(leaf, 0.014, 0.034, half * 0.48, m.void, -0.081, j * 0.084 + 0.34, -side * 0.03, false).rotation.x = side * 0.31;
    }
    box(leaf, 0.022, 0.26, 0.106, m.tread, -0.08, -0.08, -side * 0.112, false);
    box(leaf, 0.032, 0.16, 0.034, m.edge, -0.103, -0.084, -side * 0.112, false);
    box(leaf, 0.018, 0.035, 0.16, m.red, -0.081, -0.68, side * 0.016, false);
    batch(leaf);
    return leaf;
  });
  return { leaves, crossing: [cover], opened };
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

export function build(parent) {
  const m = finishes();
  armour(parent, m);
  const fittings = new THREE.Group();
  fittings.name = 'rocinante-hull-fittings';
  parent.add(fittings);
  flankHardware(fittings, m);
  nose(fittings, m);
  const launcher = mounts(fittings, m);
  batch(fittings);
  const shot = torpedo(launcher, m);
  const paint = { skin: m.skin, ...markings(parent) };
  const drive = engine(parent, m);
  const cargoLid = cargo(parent, m);
  landingGear(parent, m);
  dock(parent, GANTRY, SILL, approachY, SOCKET);
  const parts = { ...airlock(parent, m), paint, drive, cargoLid, torpedo: shot };
  livery(parts, 4);
  doors(0, parts);
  return parts;
}
