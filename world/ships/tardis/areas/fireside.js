// The library's fireside: a carved stone chimneypiece with tiled cheeks and an iron fireback, a log
// fire on its dogs that burns and lights what is before it, a fender and irons, a painting of
// Gallifrey over the mantel and what has been left on it, a hand-knotted rug, a side table laid for
// tea, a standing lamp, and what lies on the armchairs. The chimneypiece is drawn in its own frame:
// x to the right as one faces the fire, y up from the floor, z out from the wall.
import { THREE, std, basic, canvasTex, glow } from '../../../../storyboard/rig.js';
import { TAU, heap, gallifreyan } from '../kit.js';
import { LEVEL, LIBRARY, HEARTH, ARMCHAIRS, SIDETABLE, HEARTHRUG } from '../plan.js';
import { wear, relief } from '../../../../storyboard/shipkit.js';
import { LOW } from './glowing.js';
import { turned, plank, fielded, dice } from './library.js';

const Z1 = LIBRARY.at[1] + LIBRARY.half[1];         // the north wall, which the fire stands in
const TOP = LIBRARY.deck - 0.16 - LEVEL;            // the chimney breast's top, under the gallery
const MOUTH = { half: 0.62, high: 1.02 };           // the fire's opening
const JAMB = 0.98;                                  // half the stone's width
const FACE_Z = 0.6;                                 // how far the stone's face stands out from the wall
const SHELF = 1.41;                                 // the mantelshelf's top
const FIRE_AT = new THREE.Vector3(0, 0.36, 0.33);   // the middle of the flames
const px = (n) => (LOW ? Math.round(n / 2) : n);    // a canvas's size, halved at the lowest graphics level
export const worn = (material, how = {}) => wear(material, { ship: 'tardis-library', room: 'room', ahead: 0, tint: '#FFE8D0', dirt: '#20140A', scale: 2, grime: 0.3, chips: 0, relief: 0.12, contrast: 1.2, mirror: 0.12, low: 0, ...how });

///////////////
// Joinery and carving
///////////////

// A moulding: its section, [out, up] points from the foot, run along a path of [x, z] points whose
// outside is on the left hand of the way it is walked, mitred at the corners.
export function moulding(section, path, closed = false) {
  const runs = section.slice(1).map(([o, y], k) => {
    const [a, b] = [o - section[k][0], y - section[k][1]];
    const long = Math.hypot(a, b) || 1;
    return [b / long, -a / long];
  });
  const soft = (k, other) => {
    const [a, b] = [runs[k], runs[other]];
    if (!b || a[0] * b[0] + a[1] * b[1] < 0.72) return a;
    const long = Math.hypot(a[0] + b[0], a[1] + b[1]);
    return [(a[0] + b[0]) / long, (a[1] + b[1]) / long];
  };
  const count = closed ? path.length : path.length - 1;
  const sides = Array.from({ length: count }, (_, i) => {
    const [a, b] = [path[i], path[(i + 1) % path.length]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const t = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    return { n: [-t[1], t[0]], long };
  });
  const mitre = path.map((_, i) => {
    const before = sides[closed ? (i + count - 1) % count : Math.max(0, i - 1)].n;
    const next = sides[closed ? i % count : Math.min(count - 1, i)].n;
    const k = 1 + before[0] * next[0] + before[1] * next[1];
    return [(before[0] + next[0]) / k, (before[1] + next[1]) / k];
  });
  const [position, normal, uv] = [[], [], []];
  let run = 0;
  sides.forEach(({ n, long }, i) => {
    const j = (i + 1) % path.length;
    let up = 0;
    runs.forEach((_, k) => {
      const [foot, head] = [section[k], section[k + 1]];
      const [low, high] = [soft(k, k - 1), soft(k, k + 1)];
      const high2 = up + Math.hypot(head[0] - foot[0], head[1] - foot[1]);
      const at = ([o, y], m, p, along, v) => {
        position.push(path[p][0] + mitre[p][0] * o, y, path[p][1] + mitre[p][1] * o);
        normal.push(n[0] * m[0], m[1], n[1] * m[0]);
        uv.push(along, v);
      };
      at(foot, low, i, run, up); at(foot, low, j, run + long, up); at(head, high, j, run + long, high2);
      at(foot, low, i, run, up); at(head, high, j, run + long, high2); at(head, high, i, run, high2);
      up = high2;
    });
    run += long;
  });
  return shapeOf(position, normal, uv);
}

function shapeOf(position, normal, uv) {
  const shape = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]]) shape.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  return shape;
}

// A round limb along a smooth line through 'points', radius(s, a) thick s of the way along it and a
// round it; its ends shut by flat faces whose picture is at 'cap' ([u, v, half] of the canvas).
export function limb(points, radius, segs, sides, { cap = null, span = [0, 1], flat = 1 } = {}) {
  const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = line.computeFrenetFrames(segs, false);
  const thick = typeof radius === 'function' ? radius : () => radius;
  const ring = (i) => Array.from({ length: sides + 1 }, (_, j) => {
    const a = (j / sides) * TAU;
    const way = frames.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a) * flat);
    return { at: line.getPointAt(i / segs).addScaledVector(way, thick(i / segs, a)), n: way.normalize() };
  });
  const rings = Array.from({ length: segs + 1 }, (_, i) => ring(i));
  const [position, normal, uv] = [[], [], []];
  const put = (i, j) => { const p = rings[i][j]; position.push(...p.at.toArray()); normal.push(...p.n.toArray()); uv.push(span[0] + (span[1] - span[0]) * (i / segs), j / sides); };
  for (let i = 0; i < segs; i += 1) for (let j = 0; j < sides; j += 1) { put(i, j); put(i, j + 1); put(i + 1, j + 1); put(i, j); put(i + 1, j + 1); put(i + 1, j); }
  if (cap) {
    for (const i of [0, segs]) {
      const n = frames.tangents[i].clone().multiplyScalar(i ? 1 : -1);
      const mid = line.getPointAt(i / segs);
      for (let j = 0; j < sides; j += 1) {
        const pair = i ? [j, j + 1] : [j + 1, j];
        position.push(...mid.toArray(), ...pair.flatMap((k) => rings[i][k].at.toArray()));
        for (let q = 0; q < 3; q += 1) normal.push(...n.toArray());
        uv.push(cap[0], cap[1], ...pair.flatMap((k) => [cap[0] + cap[2] * Math.cos((k / sides) * TAU), cap[1] + cap[2] * Math.sin((k / sides) * TAU)]));
      }
    }
  }
  return shapeOf(position, normal, uv);
}

// How light a canvas is about (u, v), from 0 to 1, for shapes cut from the same drawing as their picture.
function readerOf(canvas) {
  const pixels = canvas?.getContext?.('2d')?.getImageData?.(0, 0, canvas.width, canvas.height);
  if (!pixels?.data) return () => 0;
  const { data, width, height } = pixels;
  return (u, v) => {
    let sum = 0;
    for (const [i, j] of [[0, 0], [-3, 0], [3, 0], [0, -3], [0, 3]]) {
      const x = Math.min(width - 1, Math.max(0, Math.round(u * width) + i));
      const y = Math.min(height - 1, Math.max(0, Math.round((1 - v) * height) + j));
      sum += data[(y * width + x) * 4];
    }
    return sum / (5 * 255);
  };
}

// A carved face w by h standing out by 'deep' where its drawing is light: 'part' is [u, v, u, v] of
// the drawing, and bend(x, y, z) takes a point of the flat face to where it lies.
function carved(w, h, nx, ny, part, deep, height, bend = null) {
  const [position, normal, uv] = [[], [], []];
  const point = (i, j) => {
    const [s, k] = [i / nx, j / ny];
    const [u, v] = [part[0] + (part[2] - part[0]) * s, part[1] + (part[3] - part[1]) * k];
    const p = [(s - 0.5) * w, (k - 0.5) * h, i && j && i < nx && j < ny ? height(u, v) * deep : 0];
    return { at: bend ? bend(...p) : p, uv: [u, v] };
  };
  const grid = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (__, i) => point(i, j)));
  const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      for (const tri of [[[i, j], [i + 1, j], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i, j + 1]]]) {
        const ps = tri.map(([x, y]) => grid[y][x]);
        // Lit as the face it is cut from: the drawing's own relief turns the light from there.
        if (bend) {
          a.fromArray(ps[0].at); b.fromArray(ps[1].at); c.fromArray(ps[2].at);
          n.copy(b.sub(a)).cross(c.sub(a)).normalize();
        } else n.set(0, 0, 1);
        for (const p of ps) { position.push(...p.at); normal.push(n.x, n.y, n.z); uv.push(...p.uv); }
      }
    }
  }
  return shapeOf(position, normal, uv);
}

// A small slab w by h seen from the front only, its edges eased back all round: facing +z.
function pillowed(w, h, ease, thick) {
  const [a, b] = [w / 2, h / 2];
  const out = [[-a, -b, 0], [a, -b, 0], [a, b, 0], [-a, b, 0]];
  const face = [[ease - a, ease - b, thick], [a - ease, ease - b, thick], [a - ease, b - ease, thick], [ease - a, b - ease, thick]];
  const position = [0, 1, 2, 0, 2, 3].flatMap((i) => face[i]);
  const normal = new Array(6).fill([0, 0, 1]).flat();
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    position.push(...out[i], ...out[j], ...face[j], ...out[i], ...face[j], ...face[i]);
    const n = [[0, -1], [1, 0], [0, 1], [-1, 0]][i];
    for (let q = 0; q < 6; q += 1) normal.push(n[0] * 0.73, n[1] * 0.73, 0.68);
  }
  return shapeOf(position, normal, new Array(60).fill(0));
}

// Stone's picture is one elevation of the whole chimneypiece, W by H metres, so its soot and stains
// fall where they should on whatever is cut from it; faces that turn away take it from their depth.
const ELEVATION = [2.7, 1.6];
function quarried(shape) {
  const flat = shape.index ? shape.toNonIndexed() : shape;
  const [p, n, uv] = [flat.attributes.position, flat.attributes.normal, flat.attributes.uv];
  const [w, h] = ELEVATION;
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const [nx, ny, nz] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    if (nz >= nx && nz >= ny) uv.setXY(i, x / w + 0.5, y / h);
    else if (nx >= ny) uv.setXY(i, x / w + 0.5 + (z - 0.6) * 0.3, y / h);
    else uv.setXY(i, x / w + 0.5, y / h + (z - 0.6) * 0.3);
  }
  return flat;
}

///////////////
// Drawing
///////////////

const mottle = (pen, w, h, count, rand, colors, [small, big], strength) => {
  for (let k = 0; k < count; k += 1) {
    const [x, y, r] = [rand() * w, rand() * h, small + rand() ** 2 * (big - small)];
    const patch = pen.createRadialGradient(x, y, 0, x, y, r);
    const color = colors[Math.floor(rand() * colors.length)];
    patch.addColorStop(0, 'rgba(' + color + ',' + (strength * (0.4 + rand() * 0.6)).toFixed(3) + ')');
    patch.addColorStop(1, 'rgba(' + color + ',0)');
    pen.fillStyle = patch;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
};

// Old limestone, honey and grey, with shells in it; smoked over the mouth, grimed at its foot.
function drawStone(pen, w, h) {
  const rand = dice(301);
  pen.fillStyle = '#A9A498';
  pen.fillRect(0, 0, w, h);
  mottle(pen, w, h, 260, rand, ['204,198,184', '116,110,100', '142,142,140', '178,162,134'], [w * 0.01, w * 0.09], 0.34);
  for (let k = 0; k < 5200; k += 1) {
    pen.fillStyle = rand() < 0.5 ? 'rgba(60,44,28,' + rand() * 0.3 + ')' : 'rgba(230,226,214,' + rand() * 0.3 + ')';
    pen.fillRect(rand() * w, rand() * h, 1 + rand() * 1.6, 1 + rand() * 1.2);
  }
  // Shells and their hollows.
  for (let k = 0; k < 190; k += 1) {
    const [x, y, r, a] = [rand() * w, rand() * h, 2 + rand() * 6, rand() * TAU];
    pen.lineWidth = 1;
    pen.strokeStyle = 'rgba(66,48,30,0.4)';
    pen.beginPath(); pen.arc(x, y, r, a, a + 2.4); pen.stroke();
    pen.strokeStyle = 'rgba(236,216,178,0.4)';
    pen.beginPath(); pen.arc(x + 1, y + 1, r, a, a + 2.2); pen.stroke();
  }
  // Two long bedding veins and a mended crack.
  for (const [y, tone] of [[0.33, 'rgba(120,90,56,0.4)'], [0.62, 'rgba(206,184,146,0.35)'], [0.19, 'rgba(52,36,22,0.55)']]) {
    pen.strokeStyle = tone;
    pen.lineWidth = tone.includes('0.55') ? 1.2 : 3;
    pen.beginPath();
    for (let x = tone.includes('0.55') ? w * 0.62 : 0; x < w; x += 9) pen.lineTo(x, h * y + Math.sin(x * 0.013) * 9 + (rand() - 0.5) * 5);
    pen.stroke();
  }
  // Smoke, drawn up out of the mouth and over the lintel, and the jambs darkened beside it.
  const [mw, my] = [(MOUTH.half / ELEVATION[0]) * w, h * (1 - MOUTH.high / ELEVATION[1])];
  pen.save();
  pen.translate(w / 2, my + 8);
  pen.scale(1.25, 0.62);
  const smoke = pen.createRadialGradient(0, 0, mw * 0.2, 0, 0, mw * 1.05);
  for (const [at, a] of [[0, 0.86], [0.45, 0.62], [0.75, 0.26], [1, 0]]) smoke.addColorStop(at, 'rgba(20,13,8,' + a + ')');
  pen.fillStyle = smoke;
  pen.fillRect(-w, -h, w * 2, h * 1.4);
  pen.restore();
  for (const side of [-1, 1]) {
    const x = w / 2 + side * mw;
    const edge = pen.createLinearGradient(x, 0, x + side * w * 0.05, 0);
    edge.addColorStop(0, 'rgba(22,14,8,0.6)');
    edge.addColorStop(1, 'rgba(22,14,8,0)');
    pen.fillStyle = edge;
    pen.fillRect(Math.min(x, x + side * w * 0.05), my, w * 0.05, h - my);
  }
  const foot = pen.createLinearGradient(0, h, 0, h * 0.78);
  foot.addColorStop(0, 'rgba(30,20,12,0.6)');
  foot.addColorStop(1, 'rgba(30,20,12,0)');
  pen.fillStyle = foot;
  pen.fillRect(0, h * 0.78, w, h * 0.22);
}

// The carving, drawn as height: light stands out, dark lies back. A leaf, lit along its rib.
function leafUp(pen, x, y, long, wide, a, high = 235) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(a);
  pen.fillStyle = 'rgba(20,20,20,0.55)';            // the hollow round it
  const outline = (grow) => {
    pen.beginPath();
    pen.moveTo(-grow, 0);
    for (let k = 1; k <= 5; k += 1) { const s = k / 5; pen.lineTo(long * s + grow * s, -(wide + grow) * Math.sin(Math.PI * s ** 0.8) * (k % 2 ? 1 : 0.82)); }
    for (let k = 4; k >= 0; k -= 1) { const s = k / 5; pen.lineTo(long * s, (wide + grow) * Math.sin(Math.PI * s ** 0.8) * (k % 2 ? 1 : 0.82)); }
    pen.closePath();
    pen.fill();
  };
  outline(wide * 0.22);
  const swell = pen.createLinearGradient(0, -wide, 0, wide);
  const grey = (v) => 'rgb(' + Math.round(v) + ',' + Math.round(v) + ',' + Math.round(v) + ')';
  for (const [at, k] of [[0, 0.5], [0.3, 0.9], [0.47, 1], [0.5, 0.62], [0.53, 1], [0.7, 0.9], [1, 0.5]]) swell.addColorStop(at, grey(high * k));
  pen.fillStyle = swell;
  outline(0);
  pen.strokeStyle = 'rgba(30,30,30,0.5)';
  pen.lineWidth = Math.max(0.8, wide * 0.09);
  for (let k = 1; k < 5; k += 1) for (const s of [-1, 1]) {
    pen.beginPath();
    pen.moveTo(long * (k / 5 - 0.08), 0);
    pen.lineTo(long * (k / 5 + 0.1), s * wide * 0.72 * Math.sin((Math.PI * k) / 5));
    pen.stroke();
  }
  pen.restore();
}
function ballUp(pen, x, y, r, high = 250) {
  const swell = pen.createRadialGradient(x, y, 0, x, y, r * 1.2);
  for (const [at, v] of [[0, high], [0.55, high * 0.86], [0.8, high * 0.5], [0.86, 34], [1, 40]]) swell.addColorStop(at, 'rgba(' + Math.round(v) + ',' + Math.round(v) + ',' + Math.round(v) + ',' + (at > 0.85 ? (1 - at) * 4 : 1) + ')');
  pen.fillStyle = swell;
  pen.beginPath();
  pen.arc(x, y, r * 1.2, 0, TAU);
  pen.fill();
}
function sealUp(pen, x, y, r) {
  const dish = pen.createRadialGradient(x, y, 0, x, y, r);
  for (const [at, v] of [[0, 150], [0.86, 118], [0.88, 236], [0.97, 240], [1, 60]]) dish.addColorStop(at, 'rgb(' + v + ',' + v + ',' + v + ')');
  pen.fillStyle = dish;
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  gallifreyan(pen, x, y, r * 0.8, 'rgb(244,244,244)', 4);
}

// Where each carved piece lies on the drawing, as [x, y, w, h] of its 1024 by 640.
const CARVING = [1024, 640];
const PIECE = { frieze: [0, 0, 1024, 176], dropA: [0, 184, 150, 456], dropB: [158, 184, 150, 456], leaf: [320, 184, 220, 456], tablet: [560, 184, 456, 340] };
const partOf = ([x, y, w, h]) => [(x + 2) / CARVING[0], 1 - (y + h - 2) / CARVING[1], (x + w - 2) / CARVING[0], 1 - (y + 2) / CARVING[1]];
function drawCarving(pen, w, h) {
  const rand = dice(77);
  const s = w / CARVING[0];
  pen.scale(s, s);
  pen.fillStyle = 'rgb(84,84,84)';
  pen.fillRect(0, 0, ...CARVING);
  for (let k = 0; k < 2600; k += 1) { pen.fillStyle = 'rgba(' + (rand() < 0.5 ? '30,30,30' : '130,130,130') + ',0.16)'; pen.fillRect(rand() * 1024, rand() * 640, 2 + rand() * 3, 2); }   // the chisel's ground
  // The frieze: two swags of leaves and fruit, from ribbons at its ends to the tablet's.
  for (const side of [-1, 1]) {
    const line = (t) => [512 + side * (170 + t * 310), 34 + 86 * Math.sin(Math.PI * t) ** 0.85];
    const hung = Array.from({ length: 30 }, (_, k) => (k + 0.5) / 30);
    for (const t of hung) {
      const [x, y] = line(t);
      const [x2, y2] = line(Math.min(1, t + 0.02));
      const a = Math.atan2(y2 - y, x2 - x);
      const big = 0.55 + 0.6 * Math.sin(Math.PI * t);
      for (const e of [-1, 1]) leafUp(pen, x, y, (24 + rand() * 9) * big, (8 + rand() * 3) * big, a + e * (0.7 + rand() * 0.5), 190 + rand() * 40);
    }
    for (const t of hung) if (rand() < 0.72) { const [x, y] = line(t); const big = 0.5 + 0.7 * Math.sin(Math.PI * t); ballUp(pen, x + (rand() - 0.5) * 12, y + (rand() - 0.5) * 16, (6 + rand() * 6) * big); }
    for (const t of [0, 1]) {
      const [x, y] = line(t);
      for (const [a, long] of [[2.2, 42], [0.94, 42], [1.75, 74], [1.35, 66]]) leafUp(pen, x, y, long, 9, a, 215);
      ballUp(pen, x, y, 11);
    }
  }
  for (const x of [8, 672]) { pen.strokeStyle = 'rgb(176,176,176)'; pen.lineWidth = 7; pen.strokeRect(x, 8, 344, 160); pen.strokeStyle = 'rgb(40,40,40)'; pen.lineWidth = 2; pen.strokeRect(x + 6, 14, 332, 148); }
  // The jambs' drops: a bow, and bunches hung one under another, less as they go down.
  for (const [x0] of [PIECE.dropA, PIECE.dropB]) {
    const x = x0 + 75;
    pen.strokeStyle = 'rgb(190,190,190)';
    pen.lineWidth = 5;
    pen.beginPath(); pen.moveTo(x, 200); pen.lineTo(x, 620); pen.stroke();
    for (const e of [-1, 1]) { leafUp(pen, x, 214, 52, 15, Math.PI / 2 - e * 1.25, 225); leafUp(pen, x, 218, 66, 8, Math.PI / 2 - e * 0.5, 205); }
    ballUp(pen, x, 214, 12);
    for (let k = 0; k < 6; k += 1) {
      const y = 262 + k * 58;
      const big = 1.12 - k * 0.12;
      for (const [a, long] of [[2.75, 40], [0.39, 40], [2.3, 46], [0.84, 46], [1.95, 46], [1.19, 46], [1.57, 50]]) leafUp(pen, x, y, long * big, 12 * big, a + (rand() - 0.5) * 0.2, 180 + rand() * 50);
      for (let q = 0; q < 5; q += 1) ballUp(pen, x + (rand() - 0.5) * 30 * big, y + 8 + (rand() - 0.5) * 22 * big, (6 + rand() * 5) * big);
    }
  }
  // The brackets' long leaf, lobe over lobe.
  const [lx, ly] = [PIECE.leaf[0] + 110, PIECE.leaf[1]];
  for (let k = 6; k >= 0; k -= 1) for (const e of [-1, 1]) leafUp(pen, lx, ly + 20 + k * 52, 108 - k * 6, 24, Math.PI / 2 - e * (0.95 - k * 0.05), 175 + k * 9);
  leafUp(pen, lx, ly + 10, 430, 26, Math.PI / 2, 245);
  // The tablet: the seal of the ship's people in a wreath.
  const [tx, ty] = [PIECE.tablet[0] + 228, PIECE.tablet[1] + 170];
  pen.strokeStyle = 'rgb(205,205,205)';
  pen.lineWidth = 9;
  pen.strokeRect(PIECE.tablet[0] + 12, PIECE.tablet[1] + 12, 432, 316);
  for (let k = 0; k < 30; k += 1) for (const e of [0, 1]) { const a = (k / 30) * TAU + e * 0.1; leafUp(pen, tx + Math.cos(a) * (122 + e * 12), ty + Math.sin(a) * (122 + e * 12), 34, 10, a + Math.PI / 2 + (e ? 0.5 : -0.35), 180 + e * 40); }
  sealUp(pen, tx, ty, 112);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) leafUp(pen, tx + a * 205, ty + b * 145, 66, 17, Math.atan2(-b * 0.7, -a), 200);
}

// The carving in stone: the stone itself, dark with old smoke and dust where it lies back.
function drawCarvedStone(heights) {
  return (pen, w, h) => {
    drawStone(pen, w, h);
    pen.globalCompositeOperation = 'source-over';
    pen.fillStyle = 'rgba(178,173,160,0.7)';
    pen.fillRect(0, 0, w, h);
    pen.globalCompositeOperation = 'multiply';
    pen.globalAlpha = 0.6;
    if (heights.width) pen.drawImage(heights, 0, 0, w, h);
    pen.globalCompositeOperation = 'screen';
    pen.globalAlpha = 0.13;
    if (heights.width) pen.drawImage(heights, 0, 0, w, h);
    pen.globalCompositeOperation = 'source-over';
    pen.globalAlpha = 1;
  };
}

// The fireback, as height: cast iron, arched, with the great seal, a rope border and stars.
function drawFireback(pen, w, h) {
  pen.fillStyle = 'rgb(70,70,70)';
  pen.fillRect(0, 0, w, h);
  const rand = dice(5);
  for (let k = 0; k < 2400; k += 1) { const v = 40 + rand() * 90; pen.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.3)'; pen.fillRect(rand() * w, rand() * h, 2, 2); }
  sealUp(pen, w / 2, h * 0.46, w * 0.31);
  for (let k = 0; k < 26; k += 1) for (const x of [w * 0.06, w * 0.94]) ballUp(pen, x, h * (0.34 + (k / 26) * 0.64), w * 0.016, 210);
  for (let k = 0; k <= 26; k += 1) { const a = Math.PI + (k / 26) * Math.PI; ballUp(pen, w / 2 + Math.cos(a) * w * 0.44, h * 0.33 + Math.sin(a) * h * 0.28, w * 0.016, 210); }
  for (const [x, y] of [[0.2, 0.86], [0.8, 0.86], [0.5, 0.9]]) for (let k = 0; k < 6; k += 1) leafUp(pen, w * x, h * y, w * 0.06, w * 0.016, (k / 6) * TAU, 215);
}

// The plate itself, blacked, rubbed brighter where it stands proud and burnt grey behind the fire.
function drawIron(heights) {
  return (pen, w, h) => {
    pen.fillStyle = '#5A504A';
    pen.fillRect(0, 0, w, h);
    pen.globalCompositeOperation = 'multiply';
    if (heights.width) pen.drawImage(heights, 0, 0, w, h);
    pen.globalCompositeOperation = 'source-over';
    const burnt = pen.createRadialGradient(w / 2, h, 0, w / 2, h, h * 0.62);
    burnt.addColorStop(0, 'rgba(132,112,98,0.5)');
    burnt.addColorStop(1, 'rgba(132,112,98,0)');
    pen.fillStyle = burnt;
    pen.fillRect(0, 0, w, h);
  };
}

// Eight glazed tiles, hand painted in blues, greens and copper on a cream slip, the glaze crazed.
function drawTiles(pen, w, h) {
  const rand = dice(88);
  const c = w / 4;
  const [onCream, onGlaze] = [{ blue: '#1A4272', deep: '#12294A', sea: '#1E6A6E', leaf: '#2E5A40', copper: '#8E4020', gold: '#A8782E' }, { blue: '#C2B58E', deep: '#CDBF98', sea: '#5E9E98', leaf: '#7E9A5E', copper: '#C07434', gold: '#C99C46' }];
  let ink = onCream;                                // what the design now drawn is painted in
  const petals = (x, y, n, r, long, wide, color, turn = 0) => {
    pen.fillStyle = color;
    for (let k = 0; k < n; k += 1) { const a = turn + (k / n) * TAU; pen.beginPath(); pen.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, long, wide, a, 0, TAU); pen.fill(); }
  };
  const disc = (x, y, r, color) => { pen.fillStyle = color; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill(); };
  const designs = [
    (r) => { petals(0, 0, 8, r * 0.48, r * 0.34, r * 0.15, ink.blue); petals(0, 0, 8, r * 0.38, r * 0.2, r * 0.09, ink.sea, 0.39); disc(0, 0, r * 0.2, ink.copper); disc(0, 0, r * 0.1, ink.gold); for (let k = 0; k < 4; k += 1) { const a = (k / 4) * TAU + 0.785; petals(Math.cos(a) * r * 1.18, Math.sin(a) * r * 1.18, 6, r * 0.16, r * 0.13, r * 0.06, ink.leaf, a); } },
    (r) => { pen.strokeStyle = ink.sea; pen.lineWidth = r * 0.07; for (let k = 0; k < 4; k += 1) { pen.save(); pen.rotate((k * TAU) / 4); pen.beginPath(); pen.moveTo(0, 0); pen.bezierCurveTo(r * 0.5, -r * 0.1, r * 0.9, -r * 0.5, r * 0.45, -r * 0.8); pen.stroke(); petals(r * 0.45, -r * 0.8, 5, r * 0.1, r * 0.12, r * 0.07, ink.copper, 1); petals(r * 0.62, -r * 0.28, 1, 0, r * 0.2, r * 0.08, ink.leaf, 2.3); pen.restore(); } disc(0, 0, r * 0.14, ink.deep); },
    (r) => { gallifreyan(pen, 0, 0, r * 0.86, ink.deep, 2); },
    (r) => { // a galleon
      pen.fillStyle = ink.blue; for (const y of [0.55, 0.72, 0.88]) { pen.beginPath(); for (let k = 0; k <= 12; k += 1) pen.lineTo(-r + (k / 6) * r, r * y + Math.sin(k * 1.9) * r * 0.05); pen.lineTo(r, r * (y + 0.07)); pen.lineTo(-r, r * (y + 0.07)); pen.fill(); }
      pen.fillStyle = ink.copper; pen.beginPath(); pen.moveTo(-r * 0.62, r * 0.18); pen.lineTo(r * 0.7, r * 0.08); pen.lineTo(r * 0.45, r * 0.5); pen.lineTo(-r * 0.42, r * 0.5); pen.fill();
      for (const [x, y, k] of [[-0.3, -0.1, 0.8], [0.12, -0.22, 1], [0.5, -0.06, 0.66]]) { pen.fillStyle = ink.sea; pen.beginPath(); pen.moveTo(r * x, r * (y - 0.42 * k)); pen.quadraticCurveTo(r * (x + 0.46 * k), r * y, r * x, r * (y + 0.28 * k)); pen.fill(); pen.fillStyle = ink.deep; pen.fillRect(r * x - 2, r * (y - 0.52 * k), 4, r * 0.9 * k); }
    },
    (r) => { petals(0, r * 0.1, 14, r * 0.46, r * 0.24, r * 0.08, ink.gold); disc(0, r * 0.1, r * 0.3, ink.copper); disc(0, r * 0.1, r * 0.2, '#5A2412'); petals(0, 0, 2, r * 0.86, r * 0.24, r * 0.12, ink.leaf, 0.9); },
    (r) => { // a small blue box, its lamp lit
      pen.fillStyle = ink.deep; pen.fillRect(-r * 0.42, -r * 0.62, r * 0.84, r * 1.4); pen.fillRect(-r * 0.32, -r * 0.74, r * 0.64, r * 0.14); disc(0, -r * 0.84, r * 0.08, ink.gold);
      pen.fillStyle = '#D8C89A'; for (const x of [-0.32, 0.05]) { pen.fillRect(r * x, -r * 0.4, r * 0.27, r * 0.24); }
      pen.strokeStyle = '#4A78A8'; pen.lineWidth = r * 0.035; for (const x of [-0.32, 0.05]) for (const y of [-0.08, 0.2, 0.48]) pen.strokeRect(r * x, r * y, r * 0.27, r * 0.22);
      for (let k = 0; k < 9; k += 1) { const a = rand() * TAU; petals(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, 4, r * 0.04, r * 0.05, r * 0.018, ink.sea); }
    },
    (r) => { for (const [x, y, a] of [[-0.3, -0.35, 0.3], [0.32, 0.05, 3.5], [-0.2, 0.52, 0.1]]) { pen.save(); pen.translate(x * r, y * r); pen.rotate(a); pen.fillStyle = ink.sea; pen.beginPath(); pen.ellipse(0, 0, r * 0.36, r * 0.15, 0, 0, TAU); pen.fill(); pen.fillStyle = ink.copper; pen.beginPath(); pen.moveTo(-r * 0.3, 0); pen.lineTo(-r * 0.56, -r * 0.15); pen.lineTo(-r * 0.5, r * 0.16); pen.fill(); pen.strokeStyle = ink.deep; pen.lineWidth = r * 0.03; for (let k = 0; k < 4; k += 1) { pen.beginPath(); pen.arc(-r * 0.12 + k * r * 0.1, 0, r * 0.1, -1, 1); pen.stroke(); } disc(r * 0.26, -r * 0.03, r * 0.03, ink.deep); pen.restore(); } },
    (r) => { petals(0, 0, 4, r * 0.62, r * 0.4, r * 0.2, ink.leaf, 0.785); petals(0, 0, 4, r * 0.4, r * 0.3, r * 0.14, ink.copper); disc(0, 0, r * 0.16, ink.deep); },
  ];
  designs.forEach((draw, k) => {
    const [x, y] = [(k % 4) * c, Math.floor(k / 4) * c];
    const glazed = k !== 3 && k !== 5 && k !== 2;    // the galleon, the box and the seal are on cream
    ink = glazed ? onGlaze : onCream;
    pen.save();
    pen.beginPath();
    pen.rect(x, y, c, c);
    pen.clip();
    pen.fillStyle = glazed ? ['#143E5C', '#142C58', '#17485A', '#10345E'][k % 4] : '#B0A078';
    pen.fillRect(x, y, c, c);
    pen.translate(x + c / 2, y + c / 2);
    draw(c * 0.44);
    pen.restore();
    pen.save();
    pen.beginPath();
    pen.rect(x, y, c, c);
    pen.clip();
    pen.strokeStyle = 'rgba(70,44,20,0.26)';
    pen.lineWidth = 0.8;
    for (let q = 0; q < 34; q += 1) {
      let [a, b] = [x + rand() * c, y + rand() * c];
      let way = rand() * TAU;
      pen.beginPath();
      pen.moveTo(a, b);
      for (let i = 0; i < 6; i += 1) { way += (rand() - 0.5) * 1.6; a += Math.cos(way) * c * 0.07; b += Math.sin(way) * c * 0.07; pen.lineTo(a, b); }
      pen.stroke();
    }
    const rim = pen.createRadialGradient(x + c / 2, y + c / 2, c * 0.4, x + c / 2, y + c / 2, c * 0.72);
    rim.addColorStop(0, 'rgba(40,22,8,0)');
    rim.addColorStop(1, 'rgba(40,22,8,0.5)');
    pen.fillStyle = rim;
    pen.fillRect(x, y, c, c);
    pen.restore();
  });
}

// Firebrick, black with soot to the top and burnt clean and red low down behind the fire.
function drawBricks(pen, w, h) {
  const rand = dice(14);
  pen.fillStyle = '#0E0A08';
  pen.fillRect(0, 0, w, h);
  const [bw, bh] = [w / 5, h / 14];
  for (let r = 0; r < 14; r += 1) for (let k = -1; k < 6; k += 1) {
    const t = rand();
    pen.fillStyle = 'rgb(' + Math.round(64 + t * 40) + ',' + Math.round(36 + t * 20) + ',' + Math.round(24 + t * 12) + ')';
    pen.fillRect((k + (r % 2) / 2) * bw + 3, r * bh + 3, bw - 6, bh - 6);
  }
  mottle(pen, w, h, 90, rand, ['10,6,4', '30,16,10'], [10, 70], 0.5);
  const soot = pen.createLinearGradient(0, 0, 0, h);
  soot.addColorStop(0, 'rgba(6,4,3,0.95)');
  soot.addColorStop(0.55, 'rgba(8,5,3,0.75)');
  soot.addColorStop(1, 'rgba(10,6,4,0.25)');
  pen.fillStyle = soot;
  pen.fillRect(0, 0, w, h);
}

// Bark in the left three quarters, split and scaly; at the right a sawn end and a charred one.
function drawBark(pen, w, h) {
  const rand = dice(52);
  pen.fillStyle = '#3A281A';
  pen.fillRect(0, 0, w, h);
  const wide = w * 0.75;
  for (let k = 0; k < 900; k += 1) {
    const [x, y] = [rand() * wide, rand() * h];
    const long = w * (0.02 + rand() * 0.07);
    const v = 34 + rand() * 62;
    pen.fillStyle = 'rgba(' + Math.round(v * 1.18) + ',' + Math.round(v * 0.86) + ',' + Math.round(v * 0.62) + ',0.8)';
    pen.beginPath();
    pen.ellipse(x, y, long, h * (0.008 + rand() * 0.016), (rand() - 0.5) * 0.3, 0, TAU);
    pen.fill();
    pen.strokeStyle = 'rgba(8,4,2,0.75)';
    pen.lineWidth = 1.6;
    pen.stroke();
  }
  for (let k = 0; k < 60; k += 1) {
    pen.strokeStyle = 'rgba(6,3,2,0.9)';
    pen.lineWidth = 2 + rand() * 4;
    let [x, y] = [rand() * wide, rand() * h];
    pen.beginPath();
    pen.moveTo(x, y);
    for (let i = 0; i < 6; i += 1) { x += w * 0.025; y += (rand() - 0.5) * h * 0.07; pen.lineTo(x, y); }
    pen.stroke();
  }
  for (const [y0, burnt] of [[0, false], [h / 2, true]]) {
    const [cx, cy, r] = [w * 0.875, y0 + h / 4, h / 4];
    pen.fillStyle = burnt ? '#120C09' : '#A87C4C';
    pen.fillRect(w * 0.75, y0, w * 0.25, h / 2);
    for (let k = 14; k > 0; k -= 1) {
      pen.strokeStyle = burnt ? 'rgba(70,46,34,0.5)' : k % 2 ? 'rgba(92,56,26,0.7)' : 'rgba(202,158,104,0.5)';
      pen.lineWidth = 2.4;
      pen.beginPath();
      pen.ellipse(cx + (14 - k) * 0.6, cy, (r * k) / 14, (r * k) / 14.6, 0.3, 0, TAU);
      pen.stroke();
    }
    pen.strokeStyle = 'rgba(20,10,4,0.8)';
    pen.lineWidth = 2;
    for (let k = 0; k < 7; k += 1) { const a = rand() * TAU; pen.beginPath(); pen.moveTo(cx, cy); pen.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9); pen.stroke(); }
  }
}

// Where the logs glow: cracks and edges eaten by the fire, and the burnt end all over.
function drawGlow(pen, w, h) {
  const rand = dice(61);
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 90; k += 1) {
    let [x, y] = [rand() * w * 0.72, h * (0.5 + (rand() - 0.5) * 0.9)];
    const hot = rand();
    pen.strokeStyle = 'rgba(255,' + Math.round(90 + hot * 110) + ',' + Math.round(20 + hot * 50) + ',' + (0.1 + hot ** 3 * 0.8) + ')';
    pen.lineWidth = 0.8 + hot ** 3 * 2.4;
    pen.beginPath();
    pen.moveTo(x, y);
    for (let i = 0; i < 4; i += 1) { x += (rand() - 0.2) * w * 0.016; y += (rand() - 0.5) * h * 0.035; pen.lineTo(x, y); }
    pen.stroke();
  }
  mottle(pen, w * 0.73, h, 34, rand, ['255,84,16', '255,52,8'], [16, 90], 0.34);
  const end = pen.createRadialGradient(w * 0.875, h * 0.75, 0, w * 0.875, h * 0.75, h * 0.25);
  end.addColorStop(0, 'rgba(255,120,30,0.5)');
  end.addColorStop(0.8, 'rgba(255,80,16,0.9)');
  end.addColorStop(1, 'rgba(120,20,0,0.6)');
  pen.fillStyle = end;
  pen.fillRect(w * 0.76, h * 0.5, w * 0.24, h * 0.5);
}

// Hot coals: bright where they touch, skinned over with ash where they do not.
function drawEmbers(pen, w, h) {
  const rand = dice(9);
  pen.fillStyle = '#5A1404';
  pen.fillRect(0, 0, w, h);
  mottle(pen, w, h, 80, rand, ['255,160,60', '255,110,24', '255,206,110'], [8, 50], 1);
  mottle(pen, w, h, 34, rand, ['16,8,6', '60,26,16'], [5, 26], 0.8);
}

// The floor of the firebox: ash, white where it is new, going out into soot; and how it glows.
function drawAsh(pen, w, h) {
  const rand = dice(36);
  pen.fillStyle = '#120D0A';
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.translate(w / 2, h * 0.5);
  pen.scale(1, h / w);
  const bed = pen.createRadialGradient(0, 0, 0, 0, 0, w * 0.44);
  for (const [at, color] of [[0, 'rgba(120,112,102,1)'], [0.5, 'rgba(92,84,76,0.9)'], [0.8, 'rgba(48,40,34,0.6)'], [1, 'rgba(18,13,10,0)']]) bed.addColorStop(at, color);
  pen.fillStyle = bed;
  pen.fillRect(-w / 2, -w / 2, w, w);
  pen.restore();
  mottle(pen, w, h, 200, rand, ['18,12,9', '150,142,132', '40,32,26'], [3, 26], 0.6);
}
function drawAshGlow(pen, w, h) {
  const rand = dice(37);
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 150; k += 1) { const a = rand() * TAU; const d = Math.sqrt(rand()); const [x, y, r] = [w / 2 + Math.cos(a) * d * w * 0.3, h / 2 + Math.sin(a) * d * h * 0.3, 3 + rand() * 16]; const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,' + Math.round(90 + rand() * 90) + ',30,' + (1 - d * 0.7) + ')'); g.addColorStop(1, 'rgba(200,30,0,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2); }
}

// The gilt frame's running ornament, as height, from its inner lip (at the top) out to the wall: a
// bead, a plain hollow, and leaves lapped one on another along its crown.
function drawGiltRun(pen, w, h) {
  pen.fillStyle = 'rgb(150,150,150)';
  pen.fillRect(0, 0, w, h);
  const n = 10;
  for (let k = 0; k <= n * 3; k += 1) ballUp(pen, (k / (n * 3)) * w, h * 0.17, h * 0.05, 250);
  pen.fillStyle = 'rgb(60,60,60)';
  for (const y of [0.24, 0.5, 0.9]) pen.fillRect(0, h * y, w, h * 0.018);
  for (let k = -1; k <= n; k += 1) {
    const x = (k / n) * w;
    for (const e of [-1, 1]) leafUp(pen, x + w / n / 2, h * 0.7, (w / n) * 0.8, h * 0.075, e * 0.75, 200);
    leafUp(pen, x, h * 0.7, (w / n) * 1.25, h * 0.1, 0, 250);
  }
}
function drawGilt(heights) {
  return (pen, w, h) => {
    pen.fillStyle = '#C0913C';
    pen.fillRect(0, 0, w, h);
    const rand = dice(23);
    mottle(pen, w, h, 60, rand, ['238,200,110', '120,60,24', '92,58,20'], [8, 60], 0.45);   // the red clay showing where it is rubbed
    pen.globalCompositeOperation = 'multiply';
    if (heights.width) pen.drawImage(heights, 0, 0, w, h);
    pen.globalCompositeOperation = 'screen';
    pen.globalAlpha = 0.3;
    if (heights.width) pen.drawImage(heights, 0, 0, w, h);
    pen.globalAlpha = 1;
    pen.globalCompositeOperation = 'source-over';
  };
}

///////////////
// The painting over the mantel
///////////////

// Gallifrey, before: the Citadel under its glass on the plain between the mountains of Solace and
// Solitude, two suns going down, silver-leaved trees on slopes of deep red grass.
function drawGallifrey(pen, w, h) {
  const rand = dice(907);
  const sky = pen.createLinearGradient(0, 0, 0, h * 0.66);
  for (const [at, color] of [[0, '#3C1410'], [0.28, '#7E2A16'], [0.58, '#C65E24'], [0.82, '#EC9A48'], [1, '#F8CE86']]) sky.addColorStop(at, color);
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
  for (const [x, y, r, glare] of [[0.69, 0.33, 0.062, 0.46], [0.845, 0.2, 0.03, 0.2]]) {
    const halo = pen.createRadialGradient(w * x, h * y, 0, w * x, h * y, h * glare);
    halo.addColorStop(0, 'rgba(255,236,176,0.95)');
    halo.addColorStop(0.2, 'rgba(255,206,120,0.5)');
    halo.addColorStop(1, 'rgba(255,150,60,0)');
    pen.fillStyle = halo;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#FFF4CE';
    pen.beginPath(); pen.arc(w * x, h * y, h * r, 0, TAU); pen.fill();
  }
  // Cloud, in long bars lit from under.
  for (let k = 0; k < 42; k += 1) {
    const [x, y, long] = [rand() * w, h * (0.05 + rand() * 0.42), w * (0.06 + rand() * 0.2)];
    pen.fillStyle = rand() < 0.5 ? 'rgba(92,30,34,0.34)' : 'rgba(255,190,110,0.26)';
    pen.beginPath(); pen.ellipse(x, y, long, h * (0.006 + rand() * 0.016), -0.05 + rand() * 0.06, 0, TAU); pen.fill();
  }
  // Mountains, range behind range, each a crag with a face to the suns and one from them, snow on the
  // far ones to where it can lie.
  const crag = (x, top, foot, half, seed, [dark, lit, white, blue]) => {
    const own = dice(seed);
    const lean = (own() - 0.5) * half * 0.5;
    const edge = (side) => Array.from({ length: 9 }, (_, k) => { const t = k / 8; return [x + side * half * t ** 1.15 + (k ? (own() - 0.5) * half * 0.16 : 0), top + (foot - top) * (t + (k && k < 8 ? (own() - 0.5) * 0.09 : 0))]; });
    const [left, right] = [edge(-1), edge(1)];
    const spine = Array.from({ length: 9 }, (_, k) => [x + lean * (k / 8) + (k ? (own() - 0.5) * half * 0.22 : 0), top + ((foot - top) * k) / 8]);
    const face = (color, a, b) => { pen.fillStyle = color; pen.beginPath(); for (const q of a) pen.lineTo(...q); for (const q of b.slice().reverse()) pen.lineTo(...q); pen.fill(); };
    face(dark, left, spine);
    face(lit, spine, right);
    if (white) {
      const cap = 3 + Math.floor(own() * 2);
      const ragged = (list, other) => { const a = list.slice(0, cap); const b = other.slice(0, cap - 1); const [p, q] = [a.at(-1), b.at(-1)]; return [...a, ...Array.from({ length: 5 }, (_, k) => { const t = (k + 1) / 6; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + (k % 2 ? -1 : 1) * (foot - top) * 0.07 * own()]; }), ...b.slice().reverse()]; };
      for (const [color, list, other] of [[blue, left, spine], [white, right, spine]]) { pen.fillStyle = color; pen.beginPath(); for (const q of ragged(list, other)) pen.lineTo(...q); pen.fill(); }
      // Snow in the gullies under it.
      pen.lineCap = 'round';
      for (let k = 0; k < 16; k += 1) { const t = 0.3 + own() * 0.4; const side = own() < 0.5 ? -1 : 1; const at = [x + side * half * t * own() * 0.9, top + (foot - top) * t]; pen.strokeStyle = side > 0 ? white : blue; pen.globalAlpha = 0.65; pen.lineWidth = h * (0.0015 + own() * 0.003); pen.beginPath(); pen.moveTo(...at); pen.lineTo(at[0] + side * half * 0.08 * own(), at[1] + (foot - top) * (0.05 + own() * 0.13)); pen.stroke(); pen.globalAlpha = 1; }
    }
  };
  const far = ['#6E4250', '#B87862', '#FBEBDA', '#B8A2B4'];
  for (const [x, top, half] of [[0.27, 0.43, 0.1], [0.5, 0.4, 0.1], [0.62, 0.44, 0.09], [0.985, 0.38, 0.13], [0.17, 0.37, 0.12], [0.42, 0.45, 0.09], [0.79, 0.4, 0.11], [0.055, 0.28, 0.14], [0.885, 0.29, 0.13]]) crag(w * x, h * top, h * 0.62, w * half, Math.round(x * 997), far);
  for (const [x, top, half] of [[0.02, 0.5, 0.14], [0.2, 0.53, 0.12], [0.38, 0.55, 0.12], [0.56, 0.54, 0.12], [0.71, 0.52, 0.12], [0.86, 0.5, 0.13], [1.0, 0.49, 0.12]]) crag(w * x, h * top, h * 0.68, w * half, Math.round(x * 551) + 9, ['#4E2632', '#8E4436']);
  const haze = pen.createLinearGradient(0, h * 0.5, 0, h * 0.68);
  haze.addColorStop(0, 'rgba(246,170,96,0)');
  haze.addColorStop(1, 'rgba(246,170,96,0.5)');
  pen.fillStyle = haze;
  pen.fillRect(0, h * 0.5, w, h * 0.18);
  drawCitadel(pen, w, h);
  // The plain, gold in the low light, then slope behind slope of red grass to a stream that holds the sky.
  const hill = (points, top, foot) => {
    const fall = pen.createLinearGradient(0, Math.min(...points.map((q) => q[1])) * h, 0, h);
    fall.addColorStop(0, top);
    fall.addColorStop(1, foot);
    pen.fillStyle = fall;
    pen.beginPath();
    pen.moveTo(0, h);
    pen.lineTo(0, points[0][1] * h);
    for (let k = 1; k < points.length; k += 1) { const [a, b] = [points[k - 1], points[k]]; pen.bezierCurveTo((a[0] + (b[0] - a[0]) / 2) * w, a[1] * h, (a[0] + (b[0] - a[0]) / 2) * w, b[1] * h, b[0] * w, b[1] * h); }
    pen.lineTo(w, h);
    pen.fill();
  };
  hill([[0, 0.655], [0.3, 0.665], [0.7, 0.65], [1, 0.64]], '#D8843C', '#8A2A16');
  hill([[0, 0.7], [0.22, 0.685], [0.48, 0.715], [0.74, 0.69], [1, 0.665]], '#B4401E', '#5E1410');
  pen.fillStyle = '#F2B670';
  pen.beginPath();
  pen.moveTo(w * 0.49, h * 0.712);
  pen.bezierCurveTo(w * 0.6, h * 0.73, w * 0.45, h * 0.765, w * 0.56, h * 0.81);
  pen.bezierCurveTo(w * 0.68, h * 0.86, w * 0.46, h * 0.92, w * 0.5, h);
  pen.lineTo(w * 0.66, h);
  pen.bezierCurveTo(w * 0.6, h * 0.92, w * 0.78, h * 0.86, w * 0.62, h * 0.8);
  pen.bezierCurveTo(w * 0.5, h * 0.76, w * 0.64, h * 0.73, w * 0.505, h * 0.712);
  pen.fill();
  hill([[0, 0.78], [0.16, 0.775], [0.36, 0.86], [0.47, 0.95], [0.5, 1]], '#9A2616', '#2E0A0A');
  hill([[0.0, 1.02], [0.62, 1.0], [0.72, 0.9], [0.86, 0.81], [1, 0.785]], '#A62C18', '#340C0A');
}

// The Citadel of the Time Lords: towers gathered under a dome of glass.
function drawCitadel(pen, w, h) {
  const [x, y, r] = [w * 0.33, h * 0.665, h * 0.235];
  const glass = pen.createRadialGradient(x + r * 0.5, y - r * 0.6, 0, x, y, r);
  glass.addColorStop(0, 'rgba(255,240,206,0.62)');
  glass.addColorStop(0.5, 'rgba(240,186,140,0.26)');
  glass.addColorStop(1, 'rgba(190,190,200,0.4)');
  pen.fillStyle = glass;
  pen.beginPath(); pen.arc(x, y, r, Math.PI, 0); pen.fill();
  for (const [dx, tall, wide] of [[-0.62, 0.36, 0.07], [-0.46, 0.55, 0.08], [-0.33, 0.44, 0.07], [-0.2, 0.74, 0.1], [0, 0.95, 0.13], [0.17, 0.68, 0.09], [0.3, 0.8, 0.08], [0.44, 0.5, 0.08], [0.6, 0.38, 0.07], [-0.1, 0.5, 0.1], [0.09, 0.42, 0.12]]) {
    const [cx, top, half] = [x + dx * r, y - tall * r, (wide * r) / 2];
    for (const [side, color] of [[-1, '#6E3A34'], [1, '#F0C07E']]) {
      pen.fillStyle = color;
      pen.beginPath(); pen.moveTo(cx, top - r * 0.1); pen.lineTo(cx + side * half * 0.7, top + r * 0.05); pen.lineTo(cx + side * half * 0.55, top + r * 0.09); pen.lineTo(cx + side * half, y); pen.lineTo(cx, y); pen.fill();
    }
    pen.fillStyle = '#FFE6A8';
    for (let k = 1; k < 7; k += 1) if ((k * 7 + Math.round(dx * 50)) % 3) pen.fillRect(cx - half * 0.4, top + r * 0.1 + k * r * 0.055, 1.6, 1.6);
  }
  pen.strokeStyle = 'rgba(255,240,214,0.85)';
  pen.lineWidth = Math.max(1.5, h * 0.0034);
  pen.beginPath(); pen.arc(x, y, r, Math.PI, 0); pen.stroke();
  pen.strokeStyle = 'rgba(255,232,200,0.28)';
  pen.lineWidth = 1.2;
  for (const k of [0.3, 0.66]) { pen.beginPath(); pen.ellipse(x, y, r * k, r, 0, Math.PI, 0); pen.stroke(); }
  pen.strokeStyle = 'rgba(255,252,236,0.9)';
  pen.lineWidth = h * 0.007;
  pen.beginPath(); pen.arc(x, y, r * 0.93, -0.95, -0.55); pen.stroke();
}

// It again in oils: stroke over stroke in the picture's own colours, broad ones first, each laid the
// way the thing it paints lies, and the ridges they leave given to 'ridges' as height.
function inOils(draw, ridges) {
  return (pen, w, h) => {
    draw(pen, w, h);
    const pixels = pen.getImageData?.(0, 0, w, h)?.data;
    if (!pixels) return;
    const rand = dice(31);
    ridges.width = w;
    ridges.height = h;
    const raised = ridges.getContext('2d');
    raised.fillStyle = 'rgb(120,120,120)';
    raised.fillRect(0, 0, w, h);
    pen.lineCap = raised.lineCap = 'round';
    const way = (x, y) => {
      if (y > h * 0.68) return -1.2 + Math.sin(x * 0.01 + y * 0.03) * 0.5;                   // grass, up the slope
      if (y > h * 0.4) return Math.sin(x * 0.02) > 0 ? 0.6 : -0.7;                                        // rock, either way down
      const [dx, dy] = [x - w * 0.69, y - h * 0.33];
      return Math.atan2(dy, dx) + Math.PI / 2 + Math.max(-0.6, Math.min(0.6, Math.hypot(dx, dy) / w - 0.2));   // sky, round the sun
    };
    for (const [count, long, wide] of LOW ? [[1200, 0.03, 0.009]] : [[2600, 0.03, 0.0095], [7000, 0.016, 0.005], [11000, 0.0085, 0.0026]]) {
      for (let k = 0; k < count; k += 1) {
        const [x, y] = [rand() * w, rand() * h];
        const near = Math.abs(x - w * 0.33) < h * 0.24 && y > h * 0.42 && y < h * 0.67;     // the towers keep their edges
        if (near && long > 0.01) continue;
        const i = (Math.floor(y) * w + Math.floor(x)) * 4;
        const k2 = 0.84 + rand() * 0.32;
        const a = near ? Math.PI / 2 : way(x, y) + (rand() - 0.5) * 0.7;
        const half = (w * long * (0.6 + rand() * 0.8) * (near ? 0.4 : 1)) / 2;
        const from = [x - Math.cos(a) * half, y - Math.sin(a) * half];
        const to = [x + Math.cos(a) * half, y + Math.sin(a) * half];
        // A stroke stops short of what it does not belong to, so edges keep.
        const other = ([a2, b2]) => { const q = (Math.min(h - 1, Math.max(0, Math.floor(b2))) * w + Math.min(w - 1, Math.max(0, Math.floor(a2)))) * 4; return Math.abs(pixels[q] - pixels[i]) + Math.abs(pixels[q + 1] - pixels[i + 1]) + Math.abs(pixels[q + 2] - pixels[i + 2]); };
        if (other(from) + other(to) > 84) continue;
        const mid = [x + (rand() - 0.5) * half * 0.4, y + (rand() - 0.5) * half * 0.4];
        const wideNow = w * wide * (0.6 + rand() * 0.7) * (near ? 0.6 : 1);
        pen.strokeStyle = 'rgba(' + Math.min(255, Math.round(pixels[i] * k2)) + ',' + Math.min(255, Math.round(pixels[i + 1] * k2)) + ',' + Math.min(255, Math.round(pixels[i + 2] * (k2 + (rand() - 0.5) * 0.12))) + ',0.86)';
        pen.lineWidth = wideNow;
        pen.beginPath(); pen.moveTo(...from); pen.quadraticCurveTo(...mid, ...to); pen.stroke();
        for (const [off, tone] of [[-0.32, 176], [0.3, 78], [0, 140]]) {
          const [ox, oy] = [-Math.sin(a) * wideNow * off, Math.cos(a) * wideNow * off];
          raised.strokeStyle = 'rgba(' + tone + ',' + tone + ',' + tone + ',0.7)';
          raised.lineWidth = wideNow * 0.4;
          raised.beginPath(); raised.moveTo(from[0] + ox, from[1] + oy); raised.quadraticCurveTo(mid[0] + ox, mid[1] + oy, to[0] + ox, to[1] + oy); raised.stroke();
        }
      }
    }
    // Last, by hand: the suns, laid on thick;
    for (const [sx, sy, r] of [[0.69, 0.33, 0.062], [0.845, 0.2, 0.03]]) for (let k = 0; k < 90; k += 1) {
      const d = h * r * Math.sqrt(k / 90);
      const a = k * 2.4;
      const [x, y] = [w * sx + Math.cos(a) * d, h * sy + Math.sin(a) * d];
      for (const [on, tone, wide] of [[pen, k < 60 ? '#FFF2C8' : '#FFD890', 5.5], [raised, k % 2 ? 'rgb(200,200,200)' : 'rgb(90,90,90)', 2.4]]) { on.strokeStyle = tone; on.lineWidth = wide * (r / 0.062) ** 0.6 * (w / 1420); on.beginPath(); on.arc(w * sx, h * sy, d + 1, a, a + 0.55 + 6 / (d + 6)); on.stroke(); }
    }
    // the silver trees, and grass across their feet.
    for (const [tx, ty, s] of [[0.09, 0.94, 1.15], [0.19, 0.85, 0.7], [0.9, 0.95, 1.35], [0.79, 0.83, 0.62], [0.725, 0.79, 0.42]]) {
      const [x, y, tall] = [w * tx, h * ty, h * 0.3 * s];
      pen.strokeStyle = '#2C1614';
      for (const [dx, dy, k] of [[0, 1, 1], [-0.2, 0.86, 0.5], [0.22, 0.9, 0.5], [-0.1, 0.98, 0.4]]) { pen.lineWidth = tall * 0.035 * k; pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + dx * tall * 0.2, y - tall * 0.4, x + dx * tall, y - dy * tall * 0.86); pen.stroke(); }
      for (let k = 0; k < 420 * s; k += 1) {
        const a = rand() * TAU;
        const d = Math.sqrt(rand());
        const [lx, ly] = [x + Math.cos(a) * d * tall * 0.36, y - tall * 0.82 + Math.sin(a) * d * tall * 0.34];
        const lit = (lx - x) / tall + (y - tall * 0.8 - ly) / tall + rand() * 0.4;
        pen.strokeStyle = lit > 0.34 ? '#F4EAD6' : lit > 0.12 ? '#BEBCC0' : '#6E6470';
        pen.lineWidth = 1.2 + rand() * 2.2 * s;
        pen.beginPath(); pen.moveTo(lx, ly); pen.lineTo(lx + (rand() - 0.5) * 9 * s, ly + rand() * 8 * s); pen.stroke();
      }
    }
    for (let k = 0; k < 1300; k += 1) {
      const y = h * (0.8 + rand() * 0.2);
      const x = rand() * w;
      if (x > w * 0.4 && x < w * 0.72 && y < h * 0.97) continue;
      pen.strokeStyle = ['#D8542A', '#8A1C12', '#F08A44', '#5A120E'][Math.floor(rand() * 4)];
      pen.lineWidth = 1 + rand() * 1.6;
      pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + 2, y - h * 0.02, x + (rand() - 0.3) * 14, y - h * (0.02 + rand() * 0.035)); pen.stroke();
    }
    pen.fillStyle = '#6A1A10';
    pen.font = 'italic ' + Math.round(h * 0.024) + 'px Georgia, serif';
    pen.fillText('Theta S.', w * 0.9, h * 0.975);
    // Old varnish, browner to the corners.
    const age = pen.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.66);
    age.addColorStop(0, 'rgba(70,40,10,0.06)');
    age.addColorStop(1, 'rgba(30,14,4,0.55)');
    pen.fillStyle = age;
    pen.fillRect(0, 0, w, h);
  };
}

///////////////
// The rug
///////////////

// A Persian rug from no Persia: madder and midnight, knotted by hand at 'knots' across its length,
// so each figure steps as knots do. Its medallion is the seal of Rassilon's people grown over with vine.
const KNOTS = [760, 544];
function drawHearthRug(pen, w, h) {
  const rand = dice(415);
  const small = document.createElement('canvas');
  [small.width, small.height] = KNOTS;
  const p = small.getContext('2d');
  const [W, H] = KNOTS;
  const wool = { madder: '#64190F', deep: '#4A100D', night: '#131A32', blue: '#2A4266', ivory: '#BFA97E', gold: '#96692C', green: '#3A4A30', rose: '#94452F', dark: '#1E0E0B' };
  const bar4 = (inset, wide, color) => { p.strokeStyle = color; p.lineWidth = wide; p.strokeRect(inset + wide / 2, inset + wide / 2, W - 2 * inset - wide, H - 2 * inset - wide); };
  const petals = (x, y, n, r, long, wide, color, turn = 0) => { p.fillStyle = color; for (let k = 0; k < n; k += 1) { const a = turn + (k / n) * TAU; p.beginPath(); p.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, long, wide, a, 0, TAU); p.fill(); } };
  const disc = (x, y, r, color) => { p.fillStyle = color; p.beginPath(); p.arc(x, y, r, 0, TAU); p.fill(); };
  // A rosette: scalloped rounds one within another, a dark line between each.
  const round8 = (x, y, r, n, deep2, color, a) => { p.fillStyle = color; p.beginPath(); for (let k = 0; k <= n * 6; k += 1) { const t = (k / (n * 6)) * TAU; const d = r * (1 - deep2 + deep2 * Math.abs(Math.cos((t * n) / 2))); p.lineTo(x + Math.cos(t + a) * d, y + Math.sin(t + a) * d); } p.fill(); };
  const bloom = (x, y, r, a = 0, kind = 0) => {
    const [out, mid, heart] = [[wool.ivory, wool.rose, wool.night], [wool.gold, wool.blue, wool.ivory], [wool.rose, wool.ivory, wool.deep], [wool.blue, wool.ivory, wool.rose]][kind % 4];
    round8(x, y, r * 1.12, 8, 0.24, wool.dark, a);
    round8(x, y, r, 8, 0.24, out, a);
    round8(x, y, r * 0.7, 8, 0.2, wool.dark, a + 0.39);
    round8(x, y, r * 0.61, 8, 0.2, mid, a + 0.39);
    if (r > 9) { round8(x, y, r * 0.36, 6, 0.16, wool.dark, a); round8(x, y, r * 0.29, 6, 0.16, heart, a); }
    disc(x, y, Math.max(1, r * 0.12), wool.gold);
  };
  // A palmette, side on: leaves opening from a cup, toward 'a'.
  const palmette = (x, y, r, a, kind) => {
    p.save(); p.translate(x, y); p.rotate(a);
    for (const [grow, color] of [[1.12, wool.dark], [1, [wool.ivory, wool.gold, wool.rose][kind % 3]]]) for (let k = -3; k <= 3; k += 1) petals(Math.cos(k * 0.36) * r * 0.5, Math.sin(k * 0.36) * r * 0.62, 1, 0, r * 0.5 * grow, r * 0.17 * grow, color, k * 0.42);
    petals(r * 0.36, 0, 1, 0, r * 0.4, r * 0.2, wool.dark); petals(r * 0.36, 0, 1, 0, r * 0.33, r * 0.14, [wool.rose, wool.night, wool.ivory][kind % 3]);
    disc(0, 0, r * 0.2, wool.green);
    p.restore();
  };
  p.fillStyle = wool.madder;
  p.fillRect(0, 0, W, H);
  // The field: vines coiling over it, leaf and flower, close set and none the same.
  p.lineCap = 'round';
  const quarter = (draw) => { for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { p.save(); p.translate(W / 2, H / 2); p.scale(sx, sy); draw(); p.restore(); } };
  const vine = (x, y, r, from, turns, color) => {
    p.strokeStyle = color; p.lineWidth = 1.9;
    p.beginPath();
    for (let k = 0; k <= 40; k += 1) { const s = k / 40; const a = from + turns * TAU * s; p.lineTo(x + Math.cos(a) * r * (1 - s * 0.82), y + Math.sin(a) * r * (1 - s * 0.82)); }
    p.stroke();
    for (let k = 1; k < 13; k += 1) { const s = k / 13; const a = from + turns * TAU * s; const d = r * (1 - s * 0.82); petals(x + Math.cos(a) * (d + (k % 2 ? 6 : -6)), y + Math.sin(a) * (d + (k % 2 ? 6 : -6)), 1, 0, 7, 3, k % 3 ? wool.green : wool.gold, a + (k % 2 ? 0.8 : -0.8)); }
  };
  quarter(() => {
    for (const [x, y, r, from, turns, kind] of [[60, 170, 42, 3.6, 1.1, 0], [150, 180, 38, 0.2, -1.1, 1], [205, 100, 44, 2.6, 1.15, 2], [232, 20, 34, 4.2, -1.1, 3], [238, 180, 34, 5.0, 1.1, 0], [150, 108, 22, 1.4, 1, 3], [106, 140, 20, 1, -1, 2]]) {
      vine(x, y, r, from, turns, wool.gold);
      if (kind % 2) palmette(x, y, r * 0.5, from, kind); else bloom(x, y, r * 0.36, from, kind);
    }
    for (const [x, y, r, a, kind] of [[34, 206, 13, 1.2, 1], [104, 196, 9, 0, 3], [182, 142, 11, 0.4, 0], [196, 58, 10, 0.2, 1], [262, 62, 13, 2.8, 2], [270, 128, 10, 0, 0], [176, 18, 9, 0, 2], [200, 206, 9, 0, 3], [262, 208, 12, 2.4, 0], [86, 122, 8, 0, 1], [130, 76, 8, 0, 2]]) if (kind === 1) palmette(x, y, r * 1.2, a, kind); else bloom(x, y, r, a, kind);
    for (let k = 0; k < 230; k += 1) { const [x, y] = [rand() * 280, rand() * 210]; petals(x, y, 1, 0, 3.6, 1.6, [wool.rose, wool.gold, wool.green, wool.blue, wool.deep][k % 5], rand() * TAU); }
  });
  // Corners in midnight, scalloped, with their own flowers.
  const inner = 74;
  for (const [cx, cy, sx, sy] of [[inner, inner, 1, 1], [W - inner, inner, -1, 1], [inner, H - inner, 1, -1], [W - inner, H - inner, -1, -1]]) {
    p.save();
    p.translate(cx, cy);
    p.scale(sx, sy);
    for (const [grow, color] of [[1.06, wool.ivory], [1.03, wool.dark], [1, wool.night]]) {
      p.fillStyle = color;
      p.beginPath(); p.moveTo(0, 0);
      for (let k = 0; k <= 60; k += 1) { const a = (k / 60) * (Math.PI / 2); const r = (120 + 13 * Math.abs(Math.sin(a * 8))) * grow; p.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.86); }
      p.fill();
    }
    vine(56, 48, 34, 0.9, 0.9, wool.gold); vine(98, 24, 18, 3, 0.9, wool.gold); vine(24, 82, 18, 1, -0.9, wool.gold);
    bloom(40, 36, 19, 0.4, 0);
    bloom(92, 22, 10, 0, 2); bloom(20, 78, 10, 0, 2); palmette(66, 56, 15, 0.75, 1); bloom(112, 38, 7, 0, 3); bloom(40, 90, 7, 0, 3);
    for (let q = 0; q < 26; q += 1) { const [a, d] = [rand() * 1.5, 30 + rand() * 80]; petals(Math.cos(a) * d, Math.sin(a) * d * 0.86, 1, 0, 3.4, 1.5, [wool.green, wool.rose, wool.gold][q % 3], rand() * TAU); }
    p.restore();
  }
  // The medallion: scalloped rings of ivory, midnight and madder round the seal, and a pendant at each end.
  const lobes = (r, squash, color, depth = 0.09, n = 16) => { p.fillStyle = color; p.beginPath(); for (let k = 0; k <= 240; k += 1) { const a = (k / 240) * TAU; const d = r * (1 - depth + depth * Math.abs(Math.cos((a * n) / 2))); p.lineTo(W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d * squash); } p.fill(); };
  for (const s of [-1, 1]) for (const [r, color] of [[26, wool.ivory], [23, wool.dark], [21, wool.night]]) { p.fillStyle = color; p.beginPath(); p.ellipse(W / 2 + s * 172, H / 2, r * 1.5, r, 0, 0, TAU); p.fill(); }
  for (const s of [-1, 1]) bloom(W / 2 + s * 172, H / 2, 15, 0, 0);
  for (const [r, color] of [[146, wool.ivory], [142, wool.dark], [139, wool.night]]) lobes(r, 0.92, color);
  for (let k = 0; k < 16; k += 1) { const a = (k / 16) * TAU; bloom(W / 2 + Math.cos(a) * 116, H / 2 + Math.sin(a) * 107, k % 2 ? 13 : 10, a, k % 4); }
  for (const [r, color] of [[96, wool.gold], [92, wool.dark], [89, wool.deep]]) lobes(r, 0.94, color, 0.05, 24);
  gallifreyan(p, W / 2, H / 2, 74, wool.ivory, 3);
  petals(W / 2, H / 2, 12, 10, 7, 3, wool.gold);
  // The borders: two narrow guards of reciprocal steps and the wide one, a running vine of great flowers.
  for (const [inset, wide, color] of [[0, 3, wool.deep], [3, 6, wool.night], [9, 2, wool.rose], [11, 60, wool.night], [71, 3, wool.ivory]]) bar4(inset, wide, color);
  const round = (inset, step, draw) => {
    const [a, b] = [W - 2 * inset, H - 2 * inset];
    const [m, n] = [Math.round(a / step), Math.round(b / step)];
    for (let k = 0; k <= m; k += 1) for (const y of [inset, H - inset]) draw(inset + (a * k) / m, y, 0, k, y > H / 2 ? 1 : -1);
    for (let k = 1; k < n; k += 1) for (const x of [inset, W - inset]) draw(x, inset + (b * k) / n, 1, k, x > W / 2 ? 1 : -1);
  };
  for (const inset of [15, 67]) round(inset, 9, (x, y, up, k) => { p.fillStyle = k % 2 ? wool.gold : wool.madder; p.fillRect(x - 3.5, y - 3.5, 7, 7); p.fillStyle = wool.dark; p.fillRect(x - 1, y - 1, 2, 2); });
  for (const inset of [20, 62]) bar4(inset, 1.6, wool.ivory);
  round(41, 13, (x, y, up, k) => { const s = Math.sin(k * 0.9) * 10; petals(x + (up ? s : 0), y + (up ? 0 : s), 1, 0, 8, 2.6, wool.gold, up ? 1.2 : 0.35); petals(x + (up ? -s : 0), y + (up ? 0 : -s), 1, 0, 6, 3, wool.green, up ? 0.4 : 1.2); });
  round(41, 38, (x, y, up, k, way) => { if (k % 2) palmette(x + (up ? way * 6 : 0), y + (up ? 0 : way * 6), 17, up ? (way > 0 ? Math.PI : 0) : (way > 0 ? -Math.PI / 2 : Math.PI / 2), k >> 1); else bloom(x, y, 13, 0, k >> 1); });
  round(41, 38, (x, y, up, k) => { for (const e of [-1, 1]) for (const o of [-1, 1]) petals(x + (up ? e * 17 : 14 * o), y + (up ? 14 * o : e * 17), 1, 0, 5, 1.8, [wool.green, wool.gold, wool.rose][(k + (e > 0 ? 1 : 0)) % 3], o * e * 0.7); });
  // Two hundred years of dye lots and feet: bands a little off colour, and paths worn thin and pale.
  let y = 0;
  while (y < H) { const high = 12 + rand() * 60; p.fillStyle = rand() < 0.5 ? 'rgba(20,6,4,' + rand() * 0.16 + ')' : 'rgba(230,170,120,' + rand() * 0.08 + ')'; p.fillRect(0, y, W, high); y += high; }
  for (const [x, y2, rx, ry, a] of [[0.5, 0.2, 0.3, 0.2, 0.2], [0.28, 0.52, 0.16, 0.3, 0.13], [0.76, 0.6, 0.14, 0.26, 0.13]]) {
    p.save(); p.translate(W * x, H * y2); p.scale(W * rx, H * ry);
    const thin = p.createRadialGradient(0, 0, 0, 0, 0, 1);
    thin.addColorStop(0, 'rgba(176,146,108,' + a + ')'); thin.addColorStop(1, 'rgba(176,146,108,0)');
    p.fillStyle = thin; p.fillRect(-1, -1, 2, 2); p.restore();
  }
  for (let k = 0; k < 13; k += 1) disc(W * (0.32 + rand() * 0.36), H * (0.02 + rand() * 0.13), 1 + rand() * 2.4, 'rgba(14,6,4,0.9)');   // where sparks have fallen on it
  // Knot by knot.
  if (small.width && p.getImageData?.(0, 0, 1, 1)?.data) {
    const image = p.getImageData(0, 0, W, H);
    for (let k = 0; k < W * H; k += 1) { const s = 0.8 + rand() * 0.34; for (let c = 0; c < 3; c += 1) image.data[k * 4 + c] *= s; }
    p.putImageData(image, 0, 0);
    pen.imageSmoothingEnabled = false;
    pen.drawImage(small, 0, 0, w, h);
  }
}

// Pile: the rug drawn several times, one over another up to 'tall', each knot's tuft left out of the
// layers over its own height, so it stands as wool does, dark at the root and thinner where it is worn.
export function tufted(material, tall, cell = 0.0062) {
  if (LOW) return material;
  const was = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = function onBeforeCompile(shader, renderer) {
    was.call(this, shader, renderer);
    shader.uniforms.pileOf = { value: new THREE.Vector2(tall, cell) };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', () => '#include <common>\nvarying vec3 vPile;').replace('#include <begin_vertex>', () => '#include <begin_vertex>\nvPile = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', () => '#include <common>' + `
      uniform vec2 pileOf;
      varying vec3 vPile;
      float pileHash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
      float pileNoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(pileHash(i), pileHash(i + vec2(1.0, 0.0)), f.x), mix(pileHash(i + vec2(0.0, 1.0)), pileHash(i + 1.0), f.x), f.y); }`)
      .replace('#include <map_fragment>', () => `#include <map_fragment>
      {
        float up = vPile.y / pileOf.x;
        vec2 at = vPile.xz / pileOf.y;
        vec2 wide = fwidth(at);
        float fine = 1.0 - smoothstep(0.3, 0.85, max(wide.x, wide.y));
        float tuft = pileHash(floor(at));
        float thin = 0.3 * smoothstep(0.5, 0.86, pileNoise(vPile.xz * 1.9 + 4.0));
        float tip = (1.0 - 0.34 * tuft * fine) * (1.0 - thin);
        vec2 off = fract(at) - 0.5 + vec2(0.1, 0.16) * up;
        if (up > 0.01 && (up > tip + 0.02 || length(off) > mix(2.0, mix(0.74, 0.44, up / tip), fine))) discard;
        diffuseColor.rgb *= mix(1.0, mix(0.56, 1.1, clamp((up + 0.17) / max(tip, 0.17), 0.0, 1.0)) * (0.86 + 0.28 * tuft), fine);
      }`);
  };
  material.customProgramCacheKey = () => key + '-pile';
  return material;
}
export function pileOf(wide, deep, tall, layers, crop = 0) {
  const [position, normal, uv] = [[], [], []];
  for (let k = LOW ? 0 : layers - 1; k >= 0; k -= 1) {
    const y = LOW ? tall / 2 : (tall * k) / (layers - 1);
    for (const [s, t] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { position.push((s - 0.5) * wide, y, (t - 0.5) * deep); normal.push(0, 1, 0); uv.push(crop + s * (1 - 2 * crop), 1 - crop - t * (1 - 2 * crop)); }
  }
  return shapeOf(position, normal, uv);
}

// The cord a rug's edge is overcast with, all round it, half [x, z], as high as its pile.
export function overcast(rug, rx, rz, tall, color) {
  if (LOW) return;
  const cord = new THREE.Mesh(moulding([[0.006, 0], [0.009, tall * 0.55], [0.002, tall * 1.08], [-0.009, tall * 1.04]], [[-rx, rz], [rx, rz], [rx, -rz], [-rx, -rz]], true), worn(std(color, { rough: 0.95, flat: false }), { grime: 0.4, relief: 0.5, scale: 9 }));
  cord.name = 'tardis-library-cord';
  rug.add(cord);
}

// A rug's fringe, a woven band and knotted tassels lying every way they were last trodden.
export function drawFringe(seed) {
  return (pen, w, h) => {
    const rand = dice(seed);
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = '#A8926A';
    pen.fillRect(0, 0, w, h * 0.12);
    for (let x = 0; x < w; x += 5) { pen.fillStyle = rand() < 0.5 ? '#8A7450' : '#C4AE82'; pen.fillRect(x, 0, 2.5, h * 0.12); }
    const step = 17;
    let lean = 0;
    for (let x = step / 2; x < w; x += step) {
      if (rand() < 0.035) continue;                 // a tassel lost
      lean = lean * 0.8 + (rand() - 0.5) * 9;
      const long = h * (0.7 + rand() * 0.28);
      for (let k = 0; k < 11; k += 1) {
        const v = 120 + rand() * 100;
        pen.strokeStyle = 'rgb(' + Math.round(v) + ',' + Math.round(v * 0.87) + ',' + Math.round(v * 0.64) + ')';
        pen.lineWidth = 1 + rand() * 1.1;
        const spread = (k / 10 - 0.5) * 13;
        pen.beginPath(); pen.moveTo(x + spread * 0.36, h * 0.06); pen.lineTo(x + spread * 0.2, h * 0.3);
        pen.quadraticCurveTo(x + spread * 0.7 + lean * 0.4, h * 0.6, x + spread + lean + (rand() - 0.5) * 3, long);
        pen.stroke();
      }
      pen.fillStyle = '#D8C294'; pen.beginPath(); pen.ellipse(x, h * 0.3, 4.2, h * 0.045, 0, 0, TAU); pen.fill();
      pen.fillStyle = 'rgba(40,24,10,0.6)'; pen.fillRect(x - 4, h * 0.335, 8, 2);
    }
  };
}

///////////////
// Cloth
///////////////

// A tartan, woven, with a fringed hem at either end of its length (v), on nothing past the fringe.
function drawTartan(pen, w, h) {
  const rand = dice(8);
  pen.clearRect(0, 0, w, h);
  const sett = [['#7C1A16', 44], ['#16263C', 26], ['#1E4030', 34], ['#D0A440', 4], ['#1E4030', 34], ['#16263C', 26], ['#7C1A16', 44], ['#D8CBAA', 5]];
  const [y0, y1] = [h * 0.05, h * 0.95];
  const stripes = (size, draw) => { let at = 0; for (let k = 0; at < size; k += 1) { const [color, wide] = sett[k % sett.length]; draw(at, wide, color); at += wide; } };
  stripes(w, (x, wide, color) => { pen.fillStyle = color; pen.fillRect(x, y0, wide, y1 - y0); });
  pen.globalAlpha = 0.5;
  stripes(y1 - y0, (y, high, color) => { pen.fillStyle = color; pen.fillRect(0, y0 + y, w, Math.min(high, y1 - y0 - y)); });
  pen.globalAlpha = 1;
  pen.lineWidth = 1;
  for (let k = -h; k < w; k += 3) { pen.strokeStyle = k % 2 ? 'rgba(0,0,0,0.2)' : 'rgba(255,240,220,0.09)'; pen.beginPath(); pen.moveTo(k, y0); pen.lineTo(k + (y1 - y0), y1); pen.stroke(); }
  for (const [y, way] of [[y0, -1], [y1, 1]]) for (let x = 0; x < w; x += 7) {
    pen.strokeStyle = ['#7C1A16', '#1E4030', '#16263C'][Math.floor(rand() * 3)];
    pen.lineWidth = 3;
    pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + (rand() - 0.5) * 6, y + way * h * 0.025, x + (rand() - 0.5) * 9, y + way * h * 0.046); pen.stroke();
  }
}

// A kilim's stepped lozenges, for a cushion.
function drawKilim(pen, w, h) {
  const rand = dice(66);
  pen.fillStyle = '#7A2A1A';
  pen.fillRect(0, 0, w, h);
  const c = w / 32;
  const colors = ['#1E3A50', '#C89A48', '#D8C8A0', '#5A1812', '#3E5A40'];
  for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
    const [dx, dy] = [Math.abs((x % 16) - 7.5), Math.abs((y % 16) - 7.5)];
    const ring = Math.floor((dx + dy) / 2.6);
    if (ring < 5) { pen.fillStyle = colors[(ring + Math.floor(x / 16) + Math.floor(y / 16)) % 5]; pen.fillRect(x * c, y * c, c + 1, c + 1); }
  }
  for (let y = 0; y < h; y += 3) { pen.fillStyle = 'rgba(' + (rand() < 0.5 ? '0,0,0' : '255,230,190') + ',0.13)'; pen.fillRect(0, y, w, 1.5); }
}

// Slate, blue black, riven and polished by feet and brushes.
function drawSlate(pen, w, h) {
  const rand = dice(19);
  pen.fillStyle = '#3C3E44';
  pen.fillRect(0, 0, w, h);
  mottle(pen, w, h, 70, rand, ['88,90,98', '22,22,28', '96,78,64'], [w * 0.04, w * 0.24], 0.4);
  for (let k = 0; k < 46; k += 1) { pen.strokeStyle = rand() < 0.5 ? 'rgba(14,14,18,0.3)' : 'rgba(150,146,140,0.1)'; pen.lineWidth = 0.6 + rand(); let [x, y] = [rand() * w, rand() * h]; pen.beginPath(); pen.moveTo(x, y); for (let q = 0; q < 9; q += 1) { x += 14 + rand() * 22; y += (rand() - 0.5) * 9; pen.lineTo(x, y); } pen.stroke(); }
}

// A fender's gallery, circles in circles cut through the brass: nothing between them.
function drawPierced(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = '#C08A3A';
  pen.strokeStyle = '#D8A450';
  pen.fillRect(0, 0, w, h * 0.09);
  pen.fillRect(0, h * 0.91, w, h * 0.09);
  const n = 4;
  for (let k = 0; k < n; k += 1) {
    const x = (w * (k + 0.5)) / n;
    pen.lineWidth = h * 0.07;
    pen.beginPath(); pen.arc(x, h / 2, h * 0.4, 0, TAU); pen.stroke();
    pen.lineWidth = h * 0.045;
    pen.beginPath(); pen.arc(x + h * 0.08, h * 0.44, h * 0.2, 0, TAU); pen.stroke();
    pen.beginPath(); pen.arc(x - h * 0.2, h * 0.66, h * 0.1, 0, TAU); pen.stroke();
    for (const a of [0.6, 2.4, 4.2]) { pen.beginPath(); pen.moveTo(x + Math.cos(a) * h * 0.18, h / 2 + Math.sin(a) * h * 0.18); pen.lineTo(x + Math.cos(a) * h * 0.4, h / 2 + Math.sin(a) * h * 0.4); pen.stroke(); }
    pen.beginPath(); pen.arc((w * k) / n, h * 0.27, h * 0.1, 0, TAU); pen.fill();
    pen.beginPath(); pen.arc((w * k) / n, h * 0.73, h * 0.1, 0, TAU); pen.fill();
    pen.beginPath(); pen.arc((w * k) / n + w, h * 0.27, h * 0.1, 0, TAU); pen.fill();
    pen.fillRect((w * k) / n - 2, 0, 4, h);
  }
}

// The mantel clock's dial: enamel, its hours in Roman figures and round them the circles of home.
function drawDial(pen, w, h) {
  const c = w / 2;
  pen.fillStyle = '#6A4818';
  pen.fillRect(0, 0, w, h);
  const face = pen.createRadialGradient(c, c, 0, c, c, c);
  face.addColorStop(0, '#F2E6C8'); face.addColorStop(0.85, '#DCC896'); face.addColorStop(1, '#8A6A34');
  pen.fillStyle = face;
  pen.beginPath(); pen.arc(c, c, c * 0.97, 0, TAU); pen.fill();
  gallifreyan(pen, c, c, c * 0.5, 'rgba(140,96,40,0.55)', 4);
  pen.fillStyle = '#1E120A';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = '600 ' + Math.round(c * 0.2) + 'px Georgia, serif';
  ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, k) => { pen.save(); pen.translate(c, c); pen.rotate((k / 12) * TAU); pen.fillText(n, 0, -c * 0.72); pen.restore(); });
  for (let k = 0; k < 60; k += 1) { pen.save(); pen.translate(c, c); pen.rotate((k / 60) * TAU); pen.fillRect(-1, -c * 0.93, k % 5 ? 1.4 : 3.4, c * 0.06); pen.restore(); }
}

// Letters kept behind the clock, one sheet: an invitation, a card, an envelope.
function drawLetters(pen, w, h) {
  const card = (x, wide, color, draw) => { pen.fillStyle = color; pen.fillRect(x, 0, wide, h); pen.save(); pen.translate(x, 0); draw(wide); pen.restore(); };
  card(0, w / 3, '#E6D8B4', (c) => {
    pen.strokeStyle = '#A8803A'; pen.lineWidth = 3; pen.strokeRect(8, 8, c - 16, h - 16);
    pen.fillStyle = '#4A2A14'; pen.textAlign = 'center';
    [['You are invited to', 0.2, 13], ['A PARTY', 0.36, 24], ['AT VERSAILLES', 0.49, 17], ['by the fireplace', 0.62, 13], ['R. P.', 0.82, 17]].forEach(([s, y, size]) => { pen.font = 'italic 600 ' + size + 'px Georgia, serif'; pen.fillText(s, c / 2, h * y); });
  });
  card(w / 3, w / 3, '#C8B48A', (c) => { pen.strokeStyle = 'rgba(80,50,26,0.6)'; pen.lineWidth = 2; pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(c / 2, h * 0.42); pen.lineTo(c, 0); pen.stroke(); pen.fillStyle = '#7A1A14'; pen.beginPath(); pen.arc(c / 2, h * 0.42, h * 0.08, 0, TAU); pen.fill(); });
  card((w * 2) / 3, w / 3, '#D8CCB0', (c) => { const g = pen.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8AA8B8'); g.addColorStop(0.6, '#D8B888'); g.addColorStop(1, '#8A6A48'); pen.fillStyle = g; pen.fillRect(8, 8, c - 16, h - 16); pen.fillStyle = 'rgba(60,40,30,0.7)'; pen.beginPath(); pen.moveTo(c * 0.44, h * 0.7); pen.lineTo(c * 0.5, h * 0.2); pen.lineTo(c * 0.56, h * 0.7); pen.fill(); });
}

// Sweets in a jar, every colour, dusted with sugar.
function drawSweets(pen, w, h) {
  const rand = dice(12);
  pen.fillStyle = '#5A2A18';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 420; k += 1) {
    const [x, y, a] = [rand() * w, rand() * h, rand() * TAU];
    pen.fillStyle = ['#D8482A', '#E8A02A', '#5A9A3A', '#E0C040', '#B83A6A', '#7A3A8A', '#241410'][Math.floor(rand() * 7)];
    pen.save(); pen.translate(x, y); pen.rotate(a);
    pen.beginPath(); pen.ellipse(0, 0, 7, 4.4, 0, 0, TAU); pen.fill();
    pen.beginPath(); pen.arc(8, 0, 3.6, 0, TAU); pen.fill();
    pen.fillStyle = 'rgba(255,250,236,0.4)'; pen.beginPath(); pen.ellipse(-1, -1.5, 4, 1.4, 0, 0, TAU); pen.fill();
    pen.restore();
  }
}

// A lampshade of old parchment, its bulb showing through it, ribbed and scorched at the top.
function drawShade(pen, w, h) {
  const light = pen.createLinearGradient(0, 0, 0, h);
  for (const [at, color] of [[0, '#7A3A12'], [0.25, '#D88A38'], [0.58, '#FFD68A'], [0.85, '#F0AC54'], [1, '#A8602A']]) light.addColorStop(at, color);
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
  mottle(pen, w, h, 60, dice(3), ['120,60,20', '255,226,160'], [6, 50], 0.18);
  for (let k = 0; k < 12; k += 1) { pen.fillStyle = 'rgba(70,30,8,0.55)'; pen.fillRect((k / 12) * w - 1.5, 0, 3, h); }
  for (const y of [0, 0.95]) { pen.fillStyle = '#6A2A14'; pen.fillRect(0, h * y, w, h * 0.05); }
}

// Blue and white china: a willow, a bridge and a small box by the water, gilt at the lip.
function drawChina(pen, w, h) {
  pen.fillStyle = '#E8E2D2';
  pen.fillRect(0, 0, w, h);
  const rand = dice(33);
  pen.strokeStyle = pen.fillStyle = '#24488A';
  for (let k = 0; k < 6; k += 1) {
    const x = (k / 6) * w;
    pen.lineWidth = 3; pen.beginPath(); pen.moveTo(x + 14, h * 0.8); pen.quadraticCurveTo(x + 22, h * 0.5, x + 34, h * 0.36); pen.stroke();
    pen.lineWidth = 1.2; for (let q = 0; q < 12; q += 1) { const a = x + 18 + q * 3.4; pen.beginPath(); pen.moveTo(a, h * 0.36); pen.quadraticCurveTo(a + 4, h * 0.5, a + (rand() - 0.5) * 8, h * (0.55 + rand() * 0.2)); pen.stroke(); }
    pen.fillRect(x + 58, h * 0.52, 11, h * 0.24); pen.fillRect(x + 56, h * 0.49, 15, h * 0.03);
    pen.beginPath(); pen.arc(x + 63, h * 0.83, 13, Math.PI, 0); pen.stroke();
  }
  for (const [y, high] of [[0.06, 0.03], [0.12, 0.012], [0.9, 0.05]]) pen.fillRect(0, h * y, w, h * high);
  for (let x = 0; x < w; x += 9) { pen.beginPath(); pen.arc(x, h * 0.2, 3, 0, TAU); pen.stroke(); }
  pen.fillStyle = '#B8882E'; pen.fillRect(0, 0, w, h * 0.035);
}

// Leather for the footstool, buttoned deep: the drawing its shape is cut from and its colour.
function drawButtons(pen, w, h) {
  pen.fillStyle = 'rgb(200,200,200)';
  pen.fillRect(0, 0, w, h);
  const [n, m] = [4, 3];
  for (let j = 0; j <= m * 2; j += 1) for (let i = 0; i <= n; i += 1) {
    const [x, y] = [((i + (j % 2) / 2) / n) * w, (j / (m * 2)) * h];
    pen.strokeStyle = 'rgba(40,40,40,0.5)'; pen.lineWidth = 5;
    for (const [dx, dy] of [[0.5 / n, 0.5 / m], [-0.5 / n, 0.5 / m]]) { pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + dx * w, y + dy * h); pen.stroke(); }
    const dent = pen.createRadialGradient(x, y, 0, x, y, w * 0.09);
    dent.addColorStop(0, 'rgba(10,10,10,0.95)'); dent.addColorStop(1, 'rgba(90,90,90,0)');
    pen.fillStyle = dent; pen.fillRect(x - w * 0.09, y - w * 0.09, w * 0.18, w * 0.18);
  }
}

///////////////
// The fire
///////////////

// What stands about the fire is lit by it: a lamp of its own worked out in the material, near and
// quick to fall away, that leaps as the flames do. 'at' is the fire in the piece's own frame.
function fireLit(material, now, at = FIRE_AT, power = 1) {
  const was = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = function onBeforeCompile(shader, renderer) {
    was.call(this, shader, renderer);
    Object.assign(shader.uniforms, { fireAt: { value: at }, fireNow: now, firePower: { value: power } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', () => '#include <common>\nuniform vec3 fireAt;\nuniform vec4 fireNow;\nvarying vec3 vFireTo;').replace('#include <begin_vertex>', () => '#include <begin_vertex>\nvFireTo = normalMatrix * (fireAt + fireNow.xyz - position);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', () => '#include <common>\nuniform vec4 fireNow;\nuniform float firePower;\nvarying vec3 vFireTo;')
      .replace('#include <emissivemap_fragment>', () => `#include <emissivemap_fragment>
      float fireFar = length(vFireTo);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.4, 0.12) * fireNow.w * firePower * max(0.0, dot(normal, vFireTo / fireFar) * 0.9 + 0.1) / (0.22 + 5.0 * fireFar * fireFar);`);
  };
  material.customProgramCacheKey = () => key + '-fire';
  return material;
}

// Flames: sheets standing one behind another over the logs, each a crowd of tongues that draw up,
// part and let go, red at the edge and near white where they are thickest.
const flames = (time) => new THREE.ShaderMaterial({
  uniforms: { time },
  vertexShader: `
    attribute vec3 sheet;
    varying vec2 at;
    varying vec3 own;
    void main() { at = uv; own = sheet; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform float time;
    varying vec2 at;
    varying vec3 own;
    float hash(vec2 c) { return fract(sin(dot(c, vec2(41.3, 289.1))) * 27183.1); }
    float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }
    void main() {
      float t = time + own.x * 17.0;
      float x = (at.x - 0.5) * own.y;
      float y = at.y * own.z;
      x += (noise(vec2(x * 6.0 + own.x * 3.0, y * 5.0 - t * 2.3)) - 0.5) * 0.22 * at.y + (noise(vec2(own.x * 5.0, t * 0.9)) - 0.5) * 0.1 * at.y;
      float side = max(0.0, 1.0 - pow(abs(x) / (own.y * 0.46), 2.6));
      float column = 0.22 + 0.78 * noise(vec2(x * 11.0 + own.x * 5.0, t * 1.1));
      float lick = 0.62 * noise(vec2(x * 19.0 + own.x * 9.0, y * 10.0 - t * 4.4)) + 0.38 * noise(vec2(x * 43.0, y * 23.0 - t * 7.5));
      float f = column * side - at.y + (lick - 0.52) * 0.62 * (0.2 + at.y);
      float body = smoothstep(0.0, 0.13, f);
      vec3 c = mix(vec3(0.62, 0.07, 0.005), vec3(1.0, 0.3, 0.035), smoothstep(0.0, 0.18, f));
      c = mix(c, vec3(1.0, 0.68, 0.24), smoothstep(0.16, 0.52, f));
      float root = 0.3 + 0.7 * smoothstep(0.0, 0.2, at.y);
      gl_FragColor = vec4(c * body * root * 0.95, 1.0);
    }`,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
});
function sheets(list) {
  const [position, normal, uv, sheet] = [[], [], [], []];
  for (const [x, y, z, wide, tall, turn, seed] of list) {
    for (const [s, k] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      position.push(x + Math.cos(turn) * (s - 0.5) * wide, y + k * tall, z - Math.sin(turn) * (s - 0.5) * wide);
      normal.push(Math.sin(turn), 0, Math.cos(turn));
      uv.push(s, k);
      sheet.push(seed, wide, tall);
    }
  }
  const shape = shapeOf(position, normal, uv);
  shape.setAttribute('sheet', new THREE.Float32BufferAttribute(sheet, 3));
  return shape;
}

// Sparks, a few at a time, up out of the logs and gone.
function sparks(time) {
  const rand = dice(70);
  const shape = new THREE.BufferGeometry();
  const count = 16;
  shape.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [(rand() - 0.5) * 0.5, 0.26, 0.2 + rand() * 0.22]).flat(), 3));
  shape.setAttribute('own', new THREE.Float32BufferAttribute(Array.from({ length: count * 2 }, rand), 2));
  shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0.3), 0.8);
  return new THREE.Points(shape, new THREE.ShaderMaterial({
    uniforms: { time },
    vertexShader: `
      uniform float time;
      attribute vec2 own;
      varying float life;
      void main() {
        float run = time * (0.22 + 0.25 * own.x) + own.y * 7.0;
        life = fract(run);
        vec3 p = position + vec3(sin(run * 9.0 + own.x * 20.0) * 0.05 * life, life * (0.35 + 0.4 * own.y), 0.06 * life);
        life = step(0.45, fract(sin(floor(run) * 91.7 + own.x * 40.0) * 437.5)) * (1.0 - life);
        vec4 seen = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(7.0 / -seen.z, 1.0, 5.0);
      }`,
    fragmentShader: 'varying float life; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (life < 0.02 || r > 1.0) discard; gl_FragColor = vec4(vec3(1.0, 0.5, 0.14) * life * 1.7 * (1.0 - r * r), 1.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
}

///////////////
// The chimneypiece
///////////////

export function fireplace(room, m) {
  const group = new THREE.Group();
  group.name = 'tardis-library-fire';
  group.position.set(HEARTH.x, LEVEL, Z1);
  group.rotation.y = Math.PI;
  room.add(group);
  const time = { value: 0 };
  const now = { value: new THREE.Vector4(0, 0, 0, 1) };
  const pile = heap(group);
  const heights = canvasTex(px(1024), px(640), drawCarving).image;
  const stamped = canvasTex(px(512), px(560), drawFireback).image;
  const gilded = canvasTex(px(1024), px(256), drawGiltRun).image;
  const bumped = (material, canvas, strength, wrap = false) => { const map = relief(canvas, { strength, wrap }); if (map) { if (wrap) map.wrapS = map.wrapT = THREE.RepeatWrapping; material.normalMap = map; } return material; };
  const mapped = (draw, w, h, how) => new THREE.MeshStandardMaterial({ map: canvasTex(px(w), px(h), draw), ...how });
  const k = {
    stone: mapped(drawStone, 1350, 800, { roughness: 0.6 }),
    carve: bumped(mapped(drawCarvedStone(heights), 1024, 640, { roughness: 0.58 }), heights, 3.4),
    slate: mapped(drawSlate, 512, 512, { roughness: 0.3 }),
    tile: mapped(drawTiles, 1024, 512, { roughness: 0.16 }),
    brick: mapped(drawBricks, 512, 512, { roughness: 0.95 }),
    back: bumped(mapped(drawIron(stamped), 512, 560, { roughness: 0.5, metalness: 0.35 }), stamped, 4),
    bark: mapped(drawBark, 1024, 512, { roughness: 0.95 }),
    ember: std('#1A0C06', { rough: 1 }),
    timber: null,                                   // the same bark on logs not yet on the fire
    ash: mapped(drawAsh, 512, 256, { roughness: 1 }),
    iron: std('#2A2624', { rough: 0.45, metal: 0.5, flat: false }),
    gilt: bumped(mapped(drawGilt(gilded), 1024, 256, { roughness: 0.34, metalness: 0.6 }), gilded, 2.6, true),
    pierced: mapped(drawPierced, 512, 128, { roughness: 0.3, metalness: 0.7, alphaTest: 0.5, side: THREE.DoubleSide }),
    copper: std('#8E4A2A', { rough: 0.26, metal: LOW ? 0.3 : 0.95, flat: false, emissive: '#3A160A', ei: 0.2 }),
  };
  k.stone.map.wrapS = k.stone.map.wrapT = THREE.RepeatWrapping;
  k.gilt.map.wrapS = k.gilt.map.wrapT = THREE.RepeatWrapping;
  k.pierced.map.wrapS = THREE.RepeatWrapping;
  k.bark.emissiveMap = canvasTex(px(1024), px(512), drawGlow);
  k.bark.emissive.set('#FF9050');
  k.timber = new THREE.MeshStandardMaterial({ map: k.bark.map, roughness: 0.95 });
  k.ash.emissiveMap = canvasTex(px(512), px(256), drawAshGlow);
  k.ash.emissive.set('#FF7A28');
  k.ember.emissiveMap = canvasTex(px(256), px(256), drawEmbers);
  k.ember.emissive.set('#FF7A30');
  k.gilt.emissiveMap = k.gilt.map;
  k.gilt.emissive.set('#FFC070');
  k.gilt.emissiveIntensity = 0.14;
  k.pierced.emissiveMap = k.pierced.map;
  k.pierced.emissive.set('#FFB060');
  k.pierced.emissiveIntensity = 0.18;
  worn(k.stone, { grime: 0.28, relief: 0.22, mirror: 0.1 });
  worn(k.carve, { grime: 0.2, relief: 0.08, mirror: 0.1 });
  worn(k.slate, { grime: 0.3, relief: 0.14, mirror: 0.55 });
  worn(k.tile, { grime: 0.22, relief: 0.03, mirror: 0.95 });
  worn(k.brick, { grime: 0.4, relief: 0.3, mirror: 0 });
  worn(k.back, { grime: 0.4, relief: 0.2, mirror: 0.35 });
  worn(k.bark, { grime: 0.2, relief: 0.4, mirror: 0 });
  worn(k.timber, { grime: 0.2, relief: 0.4, mirror: 0 });
  worn(k.ash, { grime: 0.2, relief: 0.5, mirror: 0 });
  worn(k.iron, { grime: 0.3, relief: 0.2, mirror: 0.5 });
  worn(k.gilt, { grime: 0.3, relief: 0.04, mirror: 0.8 });
  worn(k.pierced, { grime: 0.15, relief: 0, mirror: 0.7 });
  worn(k.copper, { grime: 0.35, relief: 0.45, mirror: 1.3 });
  for (const [name, power] of [['stone', 0.2], ['carve', 0.2], ['slate', 0.8], ['tile', 0.85], ['brick', 1.2], ['back', 1.1], ['bark', 0.6], ['timber', 0.6], ['ash', 0.5], ['iron', 1.2], ['pierced', 0.8], ['copper', 0.7]]) fireLit(k[name], now, FIRE_AT, power);

  // Stone laid by where it stands: [w, h, d] with its middle at 'at', its edges eased.
  const stone = (shape) => pile.put(k.stone, quarried(shape), [0, 0, 0]);
  const block = (w, h, d, [x, y, z], ease = 0.008) => {
    const outline = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => new THREE.Vector2(u * (w / 2 - ease), v * (h / 2 - ease))));
    stone(new THREE.ExtrudeGeometry(outline, { depth: d - ease, bevelEnabled: true, bevelSize: ease, bevelThickness: ease, bevelSegments: 1 }).translate(x, y, z - d / 2));
  };
  const flat = (material, corners, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) => {   // a four-cornered face, seen with its corners running left to right round
    const [a, b, c] = corners.map((p) => new THREE.Vector3(...p));
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    pile.put(material, shapeOf([0, 1, 2, 0, 2, 3].flatMap((i) => corners[i]), [0, 1, 2, 3, 4, 5].flatMap(() => n.toArray()), [0, 1, 2, 0, 2, 3].flatMap((i) => uv[i])), [0, 0, 0]);
  };
  const ways = (half, from, to) => [[-half, from], [-half, to], [half, to], [half, from]];   // round three sides of a piece that stands out of the wall

  // The hearthstone, slate with an eased edge.
  const slab = { half: 1.24, out: 1.14 };
  pile.put(k.slate, moulding([[0, 0], [0.006, 0.004], [0.006, 0.036], [-0.004, 0.05]].map(([o, y]) => [o, y]), ways(slab.half, 0.42, slab.out)), [0, 0, 0]);
  flat(k.slate, [[-slab.half, 0.05, slab.out], [slab.half, 0.05, slab.out], [slab.half, 0.05, 0.1], [-slab.half, 0.05, 0.1]], [[0.3, 0], [2.1, 0], [2.1, 0.9], [0.3, 0.9]]);
  k.slate.map.wrapS = k.slate.map.wrapT = THREE.MirroredRepeatWrapping;
  // The firebox: its back, its throat, and its cheeks splayed and tiled.
  const deep = { back: 0.075, half: 0.42, front: 0.48 };
  flat(k.brick, [[-0.47, 0.05, deep.back], [0.47, 0.05, deep.back], [0.47, 1.12, deep.back], [-0.47, 1.12, deep.back]]);
  flat(m.soot, [[-0.7, 1.03, 0.06], [0.7, 1.03, 0.06], [0.7, 1.03, 0.6], [-0.7, 1.03, 0.6]]);
  const rand = dice(140);
  for (const side of [-1, 1]) {
    const a = [side * MOUTH.half, deep.front];
    const b = [side * deep.half, deep.back];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const t = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const n = [-side * Math.abs(t[1]), Math.abs(t[0])];
    const across = 3;
    const size = long / across;
    // Grout behind them, and each tile pillowed, set a little out of true.
    const wall = [[a[0], 0.05, a[1]], [b[0], 0.05, b[1]], [b[0], 1.03, b[1]], [a[0], 1.03, a[1]]];
    flat(m.soot, side < 0 ? wall : [wall[1], wall[0], wall[3], wall[2]]);
    const tall = 0.98 / 6;
    for (let r = 0; r < 6; r += 1) for (let c = 0; c < across; c += 1) {
      const design = Math.floor(rand() * 8);
      const [u0, v0] = [(design % 4) / 4, 1 - (Math.floor(design / 4) + 1) / 2];
      const shape = pillowed(size - 0.003, tall - 0.003, 0.0075, 0.008);
      const [p, uv] = [shape.attributes.position, shape.attributes.uv];
      for (let i = 0; i < p.count; i += 1) uv.setXY(i, u0 + 0.25 * (p.getX(i) / size + 0.5), v0 + 0.5 * (p.getY(i) / tall + 0.5));
      const s = (c + 0.5) * size;
      pile.put(k.tile, shape, [a[0] + t[0] * s, 0.05 + (r + 0.5) * tall, a[1] + t[1] * s], [(rand() - 0.5) * 0.02, Math.atan2(n[0], n[1]) + (rand() - 0.5) * 0.02, 0]);
    }
  }
  // The iron fireback, arched, leaning on the bricks.
  const plate = new THREE.Shape();
  plate.moveTo(-0.32, 0); plate.lineTo(0.32, 0); plate.lineTo(0.32, 0.5);
  plate.quadraticCurveTo(0.3, 0.6, 0.18, 0.62); plate.absarc(0, 0.62, 0.18, 0, Math.PI, false);
  plate.quadraticCurveTo(-0.3, 0.6, -0.32, 0.5); plate.closePath();
  const back = new THREE.ExtrudeGeometry(plate, { depth: 0.02, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 1, curveSegments: 8 });
  for (let i = 0, { position: p, uv } = back.attributes; i < p.count; i += 1) uv.setXY(i, p.getX(i) / 0.67 + 0.5, p.getY(i) / 0.82);
  pile.put(k.back, back, [0, 0.055, 0.09], [-0.03, 0, 0]);

  // The jambs: plinth, pilaster with its drop in a sunk panel, and the bracket on its head.
  const read = readerOf(heights);
  const mid = (MOUTH.half + JAMB) / 2;
  const wide = JAMB - MOUTH.half;
  for (const side of [-1, 1]) {
    block(wide, 0.97, 0.18, [side * mid, 0.05 + 0.485, 0.51]);
    block(wide + 0.03, 0.17, 0.06, [side * mid, 0.135, 0.585]);
    stone(moulding([[0, 0.215], [0.028, 0.218], [0.03, 0.228], [0.022, 0.24], [0.01, 0.246], [0, 0.262]], ways(wide / 2, 0.44, FACE_Z - 0.004)).translate(side * mid, 0, 0));
    // The frame round the sunk panel, and the drop in it.
    const [fw, fh, fy] = [0.225, 0.66, 0.605];
    stone(moulding([[0.026, 0.0], [0.026, 0.022], [0.014, 0.028], [0.004, 0.022], [-0.006, 0.006], [-0.012, 0]], [[-fw / 2, -fh / 2], [fw / 2, -fh / 2], [fw / 2, fh / 2], [-fw / 2, fh / 2]].reverse(), true).rotateX(Math.PI / 2).translate(side * mid, fy, FACE_Z - 0.002));
    pile.put(k.carve, carved(fw - 0.02, fh - 0.02, 5, 15, partOf(side < 0 ? PIECE.dropA : PIECE.dropB), 0.026, read), [side * mid, fy, FACE_Z + 0.001]);
    bracket(pile, k, stone, side * (mid + 0.015), read);
  }
  // The moulding round the mouth, up one side, over and down the other.
  const lip = [[0.05, 0], [0.05, 0.008], [0.044, 0.018], [0.03, 0.02], [0.02, 0.032], [0.006, 0.03], [-0.004, 0.018], [-0.004, 0]];
  stone(moulding(lip, [[MOUTH.half, -0.05], [MOUTH.half, -MOUTH.high], [-MOUTH.half, -MOUTH.high], [-MOUTH.half, -0.05]]).rotateX(Math.PI / 2).translate(0, 0, FACE_Z - 0.002));
  // The lintel, its frieze, and the tablet at its middle.
  block(JAMB * 2, 0.27, 0.18, [0, MOUTH.high + 0.135, 0.51]);
  pile.put(k.carve, carved(1.3, 0.2, 36, 4, partOf(PIECE.frieze), 0.026, read), [0, 1.16, FACE_Z + 0.0012]);
  block(0.27, 0.225, 0.05, [0, 1.155, 0.6]);
  pile.put(k.carve, carved(0.255, 0.205, 10, 7, partOf(PIECE.tablet), 0.02, read), [0, 1.157, 0.6265]);
  // The bed mould with its dentils, and the shelf over it.
  stone(moulding([[0, 1.268], [0.016, 1.272], [0.022, 1.284], [0.022, 1.312], [0.05, 1.314], [0.054, 1.328], [0.075, 1.334], [0.098, 1.348], [0.108, 1.364], [0.2, 1.366], [0.212, 1.37], [0.222, 1.381], [0.222, 1.394], [0.212, 1.405], [0.2, SHELF]], ways(JAMB, 0.42, FACE_Z)));
  for (let i = -16; i <= 16; i += 1) pile.put(k.stone, quarried(pillowed(0.034, 0.026, 0.002, 0.026).translate(i * 0.0605, 1.298, FACE_Z + 0.02)), [0, 0, 0]);
  const shelf = [JAMB + 0.2, FACE_Z + 0.2];
  stone(new THREE.PlaneGeometry(shelf[0] * 2, shelf[1] - 0.42, 1, 1).rotateX(-Math.PI / 2).translate(0, SHELF, (shelf[1] + 0.42) / 2));

  fuel(group, pile, k, m, time);
  overmantel(group, pile, k, m);
  const clock = mantelpiece(group, pile, k, m);
  irons(group, pile, k, m, slab);
  pile.done();
  // Soft dark under what stands on the shelf and the slab, and where the shelf keeps the light off.
  const halo = glow(group, '#FF7A30', 1.5, 0, 0.42, 0.42, 0.3);
  const candles = clock.candles.map(([x, y, z], i) => ({ glow: glow(group, '#FFB860', 0.5, x, y, z, 0.5), i }));
  return { time, now, bark: k.bark, ember: k.ember, ash: k.ash, halo, candles, clock, light: [HEARTH.x, LEVEL + 0.62, Z1 - 0.98] };
}

// A scrolled bracket under the shelf, with a long leaf laid down its face.
function bracket(pile, k, stone, x, read) {
  const [wide, top] = [0.19, 1.362];
  const curves = [
    new THREE.CubicBezierCurve(new THREE.Vector2(0.18, -0.02), new THREE.Vector2(0.225, -0.09), new THREE.Vector2(0.19, -0.17), new THREE.Vector2(0.12, -0.18)),
    new THREE.CubicBezierCurve(new THREE.Vector2(0.12, -0.18), new THREE.Vector2(0.06, -0.19), new THREE.Vector2(0.052, -0.25), new THREE.Vector2(0.066, -0.3)),
    new THREE.CubicBezierCurve(new THREE.Vector2(0.066, -0.3), new THREE.Vector2(0.08, -0.36), new THREE.Vector2(0.04, -0.39), new THREE.Vector2(0.012, -0.38)),
  ];
  const line = curves.flatMap((c, i) => c.getPoints(5).slice(i ? 1 : 0));
  const side = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, -0.38), ...line.slice().reverse(), new THREE.Vector2(0.18, 0)]);
  stone(new THREE.ExtrudeGeometry(side, { depth: wide - 0.016, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 1 }).rotateY(-Math.PI / 2).translate(x + wide / 2 - 0.008, top, FACE_Z - 0.004));
  // Along the curve by its length.
  const long = [0];
  for (let i = 1; i < line.length; i += 1) long.push(long[i - 1] + line[i].distanceTo(line[i - 1]));
  const on = (s) => {
    const at = Math.min(1, Math.max(0, s)) * long.at(-1);
    let i = long.findIndex((d) => d >= at);
    i = Math.max(1, i);
    const t = (at - long[i - 1]) / (long[i] - long[i - 1] || 1);
    const p = line[i - 1].clone().lerp(line[i], t);
    const d = line[i].clone().sub(line[i - 1]).normalize();
    return { p, n: [-d.y, d.x] };
  };
  const leaf = carved(wide - 0.035, 1, 4, 15, partOf(PIECE.leaf), 0.02, read, (u, v, up) => {
    const { p, n } = on(0.5 - v);
    const out = 0.0075 + up;
    return [x + u, top + p.y + n[1] * out, FACE_Z - 0.004 + p.x + n[0] * out];
  });
  pile.put(k.carve, leaf, [0, 0, 0]);
  for (const e of [-1, 1]) for (const [px2, py, r] of [[0.128, -0.105, 0.052], [0.036, -0.334, 0.028]]) stone(turned([[r, 0], [r, 0.006], [r * 0.78, 0.01], [r * 0.7, 0.005], [r * 0.34, 0.012], [0, 0.015]], 12).rotateZ((-e * Math.PI) / 2).translate(x + e * wide * 0.5, top + py, FACE_Z + px2));
}

// The dogs, the logs across them, the coals under and the flames over.
function fuel(group, pile, k, m, time) {
  const rand = dice(204);
  for (const side of [-1, 1]) {
    const x = side * 0.27;
    pile.put(k.iron, limb([[x, 0.1, 0.1], [x, 0.15, 0.16], [x, 0.16, 0.3], [x, 0.16, 0.47], [x, 0.14, 0.52]], 0.014, 5, 6), [0, 0, 0]);
    for (const e of [-1, 1]) pile.put(k.iron, limb([[x, 0.17, 0.515], [x + e * 0.06, 0.15, 0.53], [x + e * 0.09, 0.09, 0.54], [x + e * 0.115, 0.052, 0.55]], (s) => 0.013 - s * 0.003, 4, 6), [0, 0, 0]);
    pile.put(k.iron, turned([[0.016, 0.14], [0.014, 0.2], [0.02, 0.21], [0.02, 0.222], [0.011, 0.235], [0.011, 0.3], [0.019, 0.318], [0.019, 0.33], [0.012, 0.35]], 9), [x, 0, 0.52]);
    pile.put(m.polish, turned([[0.021, 0.352], [0.021, 0.362], [0.012, 0.37], [0.026, 0.388], [0.0315, 0.41], [0.026, 0.432], [0.011, 0.446], [0.011, 0.462], [0, 0.472]], 11), [x, 0, 0.52]);
  }
  for (const [y, z] of [[0.17, 0.47], [0.125, 0.4], [0.125, 0.3], [0.125, 0.2]]) pile.put(k.iron, limb([[-0.32, y, z], [0, y, z], [0.32, y, z]], 0.0075, 1, 6), [0, 0, 0]);
  // Logs, each with a bend and knots of its own.
  const log = (a, b, r, seed, burnt, sides = 12) => {
    const own = dice(seed);
    const waves = Array.from({ length: 5 }, () => [2 + Math.floor(own() * 4), own() * TAU, 1 + own() * 5, 0.03 + own() * 0.05]);
    const bend = [0, 1, 2].map(() => (own() - 0.5) * r * 0.7);
    const mid = a.map((v, i) => (v + b[i]) / 2 + bend[i]);
    pile.put(k.bark, limb([a, mid, b], (s, t) => r * (1 - 0.12 * s) * (1 + waves.reduce((sum, [n, p, f, d]) => sum + d * Math.sin(t * n + p + s * f), 0)), 7, sides, { cap: [0.875, burnt ? 0.25 : 0.75, 0.115], span: [0.02, 0.73] }), [0, 0, 0]);
  };
  log([-0.42, 0.245, 0.19], [0.41, 0.25, 0.2], 0.074, 3, true, 9);
  log([-0.38, 0.228, 0.37], [0.4, 0.232, 0.355], 0.058, 8, true);
  log([-0.31, 0.35, 0.31], [0.35, 0.372, 0.24], 0.054, 14, false);
  log([-0.24, 0.43, 0.3], [0.16, 0.395, 0.215], 0.036, 21, false);
  log([0.33, 0.1, 0.5], [0.12, 0.3, 0.3], 0.028, 33, true);
  // Coals, and the ash they fall to.
  const lump = (x, y, z, r, material) => {
    const shape = new THREE.IcosahedronGeometry(r, 0);
    const p = shape.attributes.position;
    const [a, b, c] = [0.7 + rand() * 0.6, 0.6 + rand() * 0.4, 0.7 + rand() * 0.6];
    for (let i = 0; i < p.count; i += 1) p.setXYZ(i, p.getX(i) * a, p.getY(i) * b, p.getZ(i) * c);
    shape.computeVertexNormals();
    pile.put(material, shape, [x, y, z], [rand() * 3, rand() * 3, rand() * 3]);
  };
  for (let i = 0; i < 24; i += 1) { const a = i * 2.4; const d = Math.sqrt((i + 0.5) / 24); lump(Math.cos(a) * d * 0.3, 0.1 + (1 - d) * 0.05, 0.3 + Math.sin(a) * d * 0.13, 0.029 + rand() * 0.018, i % 11 === 10 ? k.timber : k.ember); }
  const heapAt = (x, z) => 0.0515 + 0.036 * Math.exp(-((x / 0.32) ** 2) - ((z - 0.3) / 0.15) ** 2) * (1 + 0.1 * Math.sin(x * 23 + z * 17));
  const ash = new THREE.PlaneGeometry(1.24, 0.5, 12, 5).rotateX(-Math.PI / 2).translate(0, 0, 0.31);
  for (let i = 0, p = ash.attributes.position; i < p.count; i += 1) p.setY(i, heapAt(p.getX(i), p.getZ(i)));
  ash.computeVertexNormals();
  pile.put(k.ash, ash, [0, 0, 0]);
  const fire = new THREE.Mesh(sheets([[0, 0.2, 0.17, 0.78, 0.66, 0, 0.1], [0.05, 0.19, 0.27, 0.7, 0.54, 0.12, 0.47], [-0.06, 0.18, 0.36, 0.62, 0.36, -0.1, 0.83], [-0.1, 0.2, 0.26, 0.42, 0.5, 0.95, 0.31], [0.12, 0.2, 0.26, 0.42, 0.46, -0.95, 0.66]]), flames(time));
  fire.renderOrder = 3;
  fire.name = 'tardis-library-flames';
  group.add(fire);
  if (!LOW) { const up = sparks(time); up.renderOrder = 3; group.add(up); }
}

// Over the shelf: mahogany pilasters and an entablature round the painting in its carved gilt frame,
// with a brass lamp over it.
function overmantel(group, pile, k, m) {
  const D = LIBRARY.deep;
  const wood = m.joinery;
  // The breast: beside the stone from the floor, and all the way across over it.
  for (const side of [-1, 1]) {
    pile.put(wood, plank(0.39, SHELF, 0.03, true), [side * 1.165, SHELF / 2, D - 0.015]);
    pile.put(wood, fielded(0.26, 0.98), [side * 1.17, 0.74, D]);
    pile.put(wood, moulding([[0, 0], [0.022, 0], [0.022, 0.13], [0.012, 0.15], [0, 0.156]], [[side > 0 ? JAMB : -HALF, D], [side > 0 ? HALF : -JAMB, D]]), [0, 0, 0]);
  }
  pile.put(wood, plank(HALF * 2, TOP - SHELF + 0.05, 0.03, false), [0, (TOP + SHELF - 0.05) / 2, D - 0.015]);
  for (const side of [-1, 1]) {
    // The returns at the shelves either side, and a reeded pilaster.
    pile.put(wood, plank(0.03, TOP, D, true), [side * (HALF - 0.015), TOP / 2, D / 2]);
    const x = side * 1.17;
    const [y0, y1] = [SHELF + 0.02, 2.84];
    pile.put(wood, plank(0.24, y1 - y0, 0.05, true), [x, (y0 + y1) / 2, D + 0.025]);
    for (let i = -2; i <= 2; i += 1) pile.put(m.leg, new THREE.CylinderGeometry(0.0155, 0.0155, y1 - y0 - 0.34, 5, 1, true, -Math.PI / 2, Math.PI), [x + i * 0.038, (y0 + y1) / 2 + 0.01, D + 0.05]);
    for (const [base, flip] of [[y0, 1], [y1, -1]]) {
      const section = [[0, 0.12], [0.012, 0.112], [0.012, 0.096], [0.024, 0.084], [0.024, 0.0]].map(([o, y]) => [o, base + flip * y]);
      pile.put(wood, moulding(flip > 0 ? section.reverse() : section, ways3(x, 0.12, D, D + 0.05)), [0, 0, 0]);
    }
    pile.put(m.gilt, turned([[0.034, 0], [0.034, 0.006], [0.026, 0.012], [0.016, 0.006], [0, 0.014]], 10).rotateX(Math.PI / 2), [x, 2.79, D + 0.074]);
  }
  pile.put(wood, moulding([[0.052, 2.84], [0.052, 2.9], [0.062, 2.904], [0.062, 2.916], [0.08, 2.93], [0.1, 2.958], [0.128, 2.97], [0.128, 2.99], [0.142, 3.0], [0.146, TOP]], [[-HALF, D], [HALF, D]]), [0, 0, 0]);
  pile.put(m.gilt, moulding([[0.0625, 2.905], [0.068, 2.91], [0.0625, 2.915]], [[-HALF, D], [HALF, D]]), [0, 0, 0]);
  // The painting, under old varnish, its strokes standing in the light of its lamp.
  const [w, h, y] = [1.42, 0.95, 2.205];
  const ridges = document.createElement('canvas');
  const oil = canvasTex(px(1420), px(950), inOils(drawGallifrey, ridges));
  const paint = new THREE.MeshStandardMaterial({ map: oil, emissiveMap: oil, emissive: '#FFE2B8', emissiveIntensity: 0.2, color: '#D8CCB8', roughness: 0.42 });
  const raised = relief(ridges, { strength: 1.5 });
  if (raised) paint.normalMap = raised;
  worn(paint, { grime: 0.12, relief: 0, mirror: 0.16 });
  const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), paint);
  art.position.set(0, y, D + 0.03);
  art.name = 'tardis-library-painting';
  group.add(art);
  const round = [[-w / 2, h / 2], [w / 2, h / 2], [w / 2, -h / 2], [-w / 2, -h / 2]];
  const frame = moulding([[0.128, 0], [0.13, 0.03], [0.122, 0.048], [0.108, 0.056], [0.094, 0.05], [0.086, 0.04], [0.04, 0.022], [0.028, 0.03], [0.018, 0.03], [0.01, 0.018], [-0.006, 0.014], [-0.012, 0.002]], round, true).rotateX(Math.PI / 2);
  for (let i = 0, uv = frame.attributes.uv; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / 0.72, uv.getY(i) / 0.232);
  pile.put(k.gilt, frame, [0, y, D + 0.03]);
  // A leaf lapped over each corner and a shell at the middle of each side.
  const curl = (x, yy, turn, s) => {
    for (const [a, long] of [[0, 0.1], [0.62, 0.075], [-0.62, 0.075], [1.15, 0.05], [-1.15, 0.05]]) {
      const blade = new THREE.PlaneGeometry(0.036 * s, long * s, 2, 3).translate(0, (long * s) / 2, 0);
      for (let i = 0, p = blade.attributes.position; i < p.count; i += 1) { const t = p.getY(i) / (long * s); p.setX(i, p.getX(i) * Math.sin(Math.PI * (0.16 + 0.8 * t)) * 1.2); p.setZ(i, 0.03 * s * Math.sin(Math.PI * t * 0.85) - Math.abs(p.getX(i)) * 0.5); }
      blade.computeVertexNormals();
      pile.put(k.gilt, blade, [x, y + yy, D + 0.075], [0, 0, turn + a]);
    }
    pile.put(m.gilt, new THREE.SphereGeometry(0.014 * s, 7, 4), [x, y + yy, D + 0.094]);
  };
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) curl(a * (w / 2 + 0.108), b * (h / 2 + 0.108), Math.atan2(a, -b) , 1.15);
  for (const [a, b] of [[0, 1], [0, -1]]) curl(a, b * (h / 2 + 0.118), b > 0 ? Math.PI : 0, 0.9);
  // The lamp over it: a swan neck and a half round shade, lit under.
  const over = y + h / 2 + 0.16;
  pile.put(m.polish, limb([[0, over - 0.02, D + 0.05], [0, over + 0.05, D + 0.1], [0, over + 0.06, D + 0.18], [0, over + 0.02, D + 0.22]], 0.008, 6, 6), [0, 0, 0]);
  pile.put(m.polish, new THREE.CylinderGeometry(0.034, 0.034, 0.52, 12, 1, true, Math.PI * 0.45, Math.PI * 1.1).rotateZ(Math.PI / 2), [0, over, D + 0.22]);
  for (const e of [-1, 1]) pile.put(m.polish, turned([[0.034, 0], [0.035, 0.004], [0.02, 0.012], [0, 0.014]], 12).rotateZ((-e * Math.PI) / 2), [e * 0.26, over, D + 0.22]);
  pile.put(m.sconce, new THREE.CylinderGeometry(0.014, 0.014, 0.46, 8).rotateZ(Math.PI / 2), [0, over - 0.004, D + 0.218]);
  m.warm.put([HEARTH.x, LEVEL + y - 0.04, Z1 - D - 0.036], [0, 0, -1], 1.5, 1.05, 'fall', 0.34);
}
const HALF = 1.35;                                  // half the chimney breast's width
const ways3 = (x, half, from, to) => [[x - half, from], [x - half, to], [x + half, to], [x + half, from]];

// What has been left on the shelf: a bracket clock that runs the wrong way, candles burnt to
// different heights, letters, a jar of sweets, a tin dog, and red grass and silver leaves in a jug.
function mantelpiece(group, pile, k, m) {
  const rand = dice(55);
  const y = SHELF;
  const z = FACE_Z + 0.07;
  // Candlesticks, near enough a pair.
  const stick = [[0.054, 0], [0.056, 0.012], [0.02, 0.032], [0.011, 0.055], [0.019, 0.07], [0.01, 0.086], [0.0165, 0.14], [0.009, 0.165], [0.018, 0.18], [0.011, 0.19], [0.026, 0.218], [0, 0.224]];
  const candles = [];
  for (const [x, zz, tall] of [[-0.99, z, 0.15], [-0.865, z + 0.045, 0.075], [1.0, z + 0.01, 0.11]]) {
    pile.put(m.polish, turned(stick, 10), [x, y, zz]);
    pile.put(m.wax, turned([[0.0125, 0], [0.0125, tall * 0.96], [0.009, tall], [0, tall - 0.004]], 9), [x, y + 0.222, zz]);
    for (let i = 0; i < 2; i += 1) { const a = rand() * TAU; const long = tall * (0.3 + rand() * 0.5); pile.put(m.wax, limb([[0, 0, 0], [0.001, -long * 0.6, 0], [0, -long, 0]], (s) => 0.0032 + s * 0.0016, 1, 4), [x + Math.cos(a) * 0.012, y + 0.222 + tall * 0.97, zz + Math.sin(a) * 0.012]); }
    pile.put(m.iron, new THREE.CylinderGeometry(0.0011, 0.0011, 0.012, 4), [x, y + 0.222 + tall + 0.004, zz]);
    const flame = new THREE.Mesh(turned([[0, 0], [0.0042, 0.006], [0.0052, 0.013], [0.0034, 0.026], [0, 0.044]], 8), candleFlame);
    flame.position.set(x, y + 0.222 + tall + 0.004, zz);
    group.add(flame);
    candles.push([x, y + 0.222 + tall + 0.022, zz, flame]);
  }
  // The clock: an ebony case with a caddy top, brass at its feet, handle and dial.
  const c = [0.02, y, z - 0.005];
  const ebony = std('#1C120E', { rough: 0.22, flat: false, emissive: '#1C100A', ei: 0.4 });
  worn(ebony, { grime: 0.2, relief: 0.03, mirror: 0.7 });
  const [cw, cd] = [0.105, 0.062];
  const cased = (section) => pile.put(ebony, moulding(section, [[-cw, cd], [cw, cd], [cw, -cd], [-cw, -cd]], true), c);
  cased([[0.018, 0.014], [0.02, 0.026], [0.014, 0.036], [0.004, 0.044], [0, 0.05], [0, 0.236], [0.006, 0.24], [0.016, 0.25], [0.018, 0.26], [0.008, 0.266], [-0.02, 0.29], [-0.03, 0.3], [-0.062, 0.306]]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) pile.put(m.polish, turned([[0.008, 0], [0.012, 0.005], [0.008, 0.014]], 8), [c[0] + a * (cw + 0.004), y, c[2] + b * (cd + 0.004)]);
  pile.put(m.polish, limb([[-0.034, 0.3, 0], [-0.036, 0.326, 0], [0, 0.342, 0], [0.036, 0.326, 0], [0.034, 0.3, 0]], (s) => 0.0042 + 0.0022 * Math.sin(Math.PI * s), 7, 6), c);
  const dial = new THREE.MeshStandardMaterial({ map: canvasTex(px(384), px(384), drawDial), roughness: 0.4, emissive: '#FFE0B0', emissiveIntensity: 0.16 });
  dial.emissiveMap = dial.map;
  worn(dial, { grime: 0.2, relief: 0, mirror: 0.1 });
  const face = [c[0], y + 0.15, c[2] + cd];
  pile.put(dial, new THREE.CircleGeometry(0.076, 24), [face[0], face[1], face[2] + 0.002]);
  pile.put(m.polish, turned([[0.092, 0], [0.093, 0.004], [0.086, 0.01], [0.079, 0.006], [0.075, 0.002]], 24).rotateX(Math.PI / 2), face);
  const hands = [[0.034, 0.0052, 0.004], [0.056, 0.0036, 0.0055], [0.06, 0.0012, 0.007]].map(([long, wide, out]) => {
    const hand = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[-wide * 0.5, -long * 0.18], [wide * 0.5, -long * 0.18], [wide * 0.5, long * 0.5], [wide, long * 0.72], [0, long], [-wide, long * 0.72], [-wide * 0.5, long * 0.5]].map(([a, b]) => new THREE.Vector2(a, b)))), m.soot);
    hand.position.set(face[0], face[1], face[2] + out);
    group.add(hand);
    return hand;
  });
  // The letters behind it.
  const letters = new THREE.MeshStandardMaterial({ map: canvasTex(px(480), px(220), drawLetters), roughness: 0.9, emissive: '#FFE0B8', emissiveIntensity: 0.12, side: THREE.DoubleSide });
  letters.emissiveMap = letters.map;
  worn(letters, { grime: 0.15, relief: 0, mirror: 0 });
  [[0.19, 0.115, 0.17, 0.12], [0.275, 0.13, 0.09, -0.16], [-0.155, 0.1, 0.14, 0.06]].forEach(([x, wide, high, turn], i) => {
    const sheet = new THREE.PlaneGeometry(wide, high).translate(0, high / 2, 0);
    for (let q = 0, uv = sheet.attributes.uv; q < uv.count; q += 1) uv.setX(q, (i + uv.getX(q)) / 3);
    pile.put(letters, sheet, [x, y + 0.001, FACE_Z - 0.105 + i * 0.012], [-0.16, turn, turn * 0.3]);
  });
  // The sweets.
  const sweets = new THREE.MeshStandardMaterial({ map: canvasTex(px(384), px(256), drawSweets), roughness: 0.6, emissive: '#FFD8B0', emissiveIntensity: 0.16 });
  sweets.emissiveMap = sweets.map;
  const jar = [-0.44, y, z];
  sweets.map.wrapS = sweets.map.wrapT = THREE.RepeatWrapping;
  const sugar = turned([[0, 0.006], [0.046, 0.006], [0.049, 0.02], [0.05, 0.085], [0.042, 0.1], [0, 0.112]], 14);
  for (let i = 0, uv = sugar.attributes.uv; i < uv.count; i += 1) uv.setY(i, uv.getY(i) * 5);
  pile.put(sweets, sugar, jar);
  const glass = new THREE.MeshStandardMaterial({ color: '#CFE0DC', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false, envMap: m.polish.envMap ?? null, envMapIntensity: 2.4 });
  pile.put(glass, turned([[0.05, 0], [0.0545, 0.006], [0.0545, 0.12], [0.046, 0.136], [0.046, 0.148]], 18), jar);
  pile.put(m.polish, turned([[0.047, 0.146], [0.049, 0.15], [0.049, 0.16], [0.03, 0.17], [0.009, 0.174], [0.012, 0.185], [0, 0.196]], 14), jar);
  // A tin dog, ears up, tail up, in a tartan collar: a good one.
  const tin = std('#A8A49A', { rough: 0.3, metal: 0.45, flat: false, emissive: '#5A5650', ei: 0.4 });
  worn(tin, { grime: 0.35, relief: 0.2, mirror: 0.7 });
  const dog = [0.5, y, z];
  const cut = (outline, wide, material = tin, z0 = 0, ease = 0.0025) => {
    const shape = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(a, b))), { depth: wide - ease * 2, bevelEnabled: true, bevelSize: ease, bevelThickness: ease, bevelSegments: 1 });
    pile.put(material, shape.translate(0, 0, z0 - wide / 2 + ease).rotateY(-0.42), dog);
  };
  cut([[-0.062, 0.004], [0.052, 0.004], [0.056, 0.014], [-0.066, 0.014]], 0.066, ebony);
  cut([[-0.056, 0.016], [0.05, 0.016], [0.034, 0.066], [-0.04, 0.066]], 0.056);
  cut([[-0.034, 0.026], [0.012, 0.026], [0.006, 0.056], [-0.03, 0.056]], 0.061, ebony, 0, 0.001);
  cut([[0.016, 0.066], [0.036, 0.066], [0.046, 0.088], [0.03, 0.088]], 0.02);
  cut([[0.02, 0.084], [0.092, 0.08], [0.094, 0.094], [0.066, 0.112], [0.022, 0.112]], 0.036);
  cut([[0.058, 0.0935], [0.086, 0.0915], [0.086, 0.0965], [0.068, 0.104], [0.058, 0.104]], 0.0385, m.redBook, 0, 0.0008);
  for (const e of [-1, 1]) cut([[0.026, 0.112], [0.031, 0.112], [0.038, 0.13], [0.019, 0.13]], 0.004, tin, e * 0.011, 0.0008);
  cut([[-0.04, 0.066], [-0.0375, 0.066], [-0.052, 0.104], [-0.0545, 0.104]], 0.0024, tin, 0, 0.0004);
  // The jug, blue and white, and what grows on the slopes in the painting.
  const china = new THREE.MeshStandardMaterial({ map: canvasTex(px(512), px(128), drawChina), roughness: 0.18, emissive: '#FFE8D0', emissiveIntensity: 0.1 });
  china.emissiveMap = china.map;
  china.map.wrapS = THREE.RepeatWrapping;
  worn(china, { grime: 0.12, relief: 0, mirror: 0.6 });
  const jug = [0.76, y, z + 0.005];
  const body = turned([[0.028, 0], [0.032, 0.004], [0.046, 0.035], [0.05, 0.062], [0.044, 0.09], [0.029, 0.116], [0.026, 0.128], [0.033, 0.146], [0.022, 0.126]], 16);
  for (let i = 0, uv = body.attributes.uv; i < uv.count; i += 1) uv.setY(i, uv.getY(i) / 0.146);
  pile.put(china, body, jug);
  pile.put(china, limb([[0.028, 0.132, 0], [0.066, 0.128, 0], [0.07, 0.09, 0], [0.046, 0.05, 0]], 0.0052, 7, 6), jug);
  const grass = std('#7A2A16', { rough: 0.8, flat: false, side: THREE.DoubleSide, emissive: '#4A1408', ei: 0.3 });
  const silver = std('#8E9088', { rough: 0.5, metal: 0.3, flat: false, side: THREE.DoubleSide, emissive: '#3A3A34', ei: 0.3 });
  for (let i = 0; i < 24; i += 1) {
    const a = rand() * TAU;
    const [lean, long] = [0.03 + rand() * 0.1, 0.13 + rand() * 0.13];
    const blade = (s) => [Math.cos(a) * (0.012 + lean * s ** 2), 0.12 + long * s * (1 - 0.18 * s), Math.sin(a) * (0.012 + lean * 0.6 * s ** 2)];
    const leafy = i % 4 === 0;
    const position = [];
    const steps = leafy ? 1 : 3;
    const side = [-Math.sin(a), 0, Math.cos(a)];
    for (let q = 0; q < steps; q += 1) { const [s0, s1] = [q / steps, (q + 1) / steps]; const wide = (s) => (leafy ? 0.0012 : 0.0036 * (1 - s) + 0.0004); const [p0, p1] = [blade(s0), blade(s1)]; const e = (p, w2, d) => p.map((v, x) => v + side[x] * w2 * d); position.push(...e(p0, wide(s0), -1), ...e(p0, wide(s0), 1), ...e(p1, wide(s1), 1), ...e(p0, wide(s0), -1), ...e(p1, wide(s1), 1), ...e(p1, wide(s1), -1)); }
    if (leafy) for (let q = 4; q < 9; q += 1) { const p = blade(q / 8); const turn = q * 2.4 + a; const [dx, dz] = [Math.cos(turn), Math.sin(turn)]; position.push(...p, p[0] + dx * 0.011 - dz * 0.0045, p[1] + 0.008, p[2] + dz * 0.011 + dx * 0.0045, p[0] + dx * 0.024, p[1] + 0.002, p[2] + dz * 0.024, ...p, p[0] + dx * 0.024, p[1] + 0.002, p[2] + dz * 0.024, p[0] + dx * 0.011 + dz * 0.0045, p[1] + 0.008, p[2] + dz * 0.011 - dx * 0.0045); }
    const shape = shapeOf(position, new Array(position.length).fill(0), new Array((position.length / 3) * 2).fill(0));
    shape.computeVertexNormals();
    pile.put(leafy ? silver : grass, shape, jug);
  }
  return { hands, candles: candles.map(([x, yy, zz]) => [x, yy, zz]), flames: candles.map((spot) => spot[3]) };
}
const candleFlame = basic('#FFD48A');

// The fender round the hearthstone, the irons on their stand, and logs in a copper pan.
function irons(group, pile, k, m, slab) {
  const rand = dice(91);
  const [half, out, r, from] = [slab.half - 0.05, slab.out - 0.05, 0.1, FACE_Z + 0.03];
  const path = [[-half, from], ...Array.from({ length: 4 }, (_, i) => { const a = Math.PI + (i / 3) * (Math.PI / 2); return [-half + r + Math.cos(a) * r, out - r - Math.sin(a) * r]; }), ...Array.from({ length: 4 }, (_, i) => { const a = -Math.PI / 2 + (i / 3) * (Math.PI / 2); return [half - r + Math.cos(a) * r, out - r - Math.sin(a) * r]; }), [half, from]];
  pile.put(m.polish, moulding([[-0.012, 0.052], [0.016, 0.052], [0.02, 0.06], [0.016, 0.07], [0.006, 0.076], [0.004, 0.084], [-0.004, 0.084]], path), [0, 0, 0]);
  const gallery = moulding([[0, 0.082], [0, 0.196]], path);
  for (let i = 0, uv = gallery.attributes.uv; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / 0.456, uv.getY(i) / 0.114);
  pile.put(k.pierced, gallery, [0, 0, 0]);
  pile.put(m.polish, moulding([[-0.004, 0.194], [0.006, 0.194], [0.013, 0.202], [0.014, 0.211], [0.007, 0.219], [-0.004, 0.22], [-0.012, 0.213], [-0.013, 0.203], [-0.006, 0.194]], path), [0, 0, 0]);
  for (const side of [-1, 1]) pile.put(m.polish, turned([[0.024, 0.05], [0.024, 0.06], [0.014, 0.07], [0.012, 0.19], [0.022, 0.205], [0.012, 0.22], [0.027, 0.25], [0.024, 0.274], [0, 0.29]], 9), [side * half, 0, from]);
  // The irons.
  const at = [1.04, 0.05, 0.85];
  pile.put(m.polish, turned([[0.085, 0], [0.088, 0.006], [0.082, 0.016], [0.03, 0.03], [0.01, 0.05], [0.0095, 0.3], [0.016, 0.314], [0.0095, 0.328], [0.0095, 0.6], [0.017, 0.617], [0.009, 0.636]], 11), at);
  pile.put(m.polish, new THREE.TorusGeometry(0.026, 0.006, 5, 14), [at[0], at[1] + 0.662, at[2]], [0, 0.6, 0]);
  for (let i = 0; i < 4; i += 1) {
    const a = 0.6 + (i * TAU) / 4;
    const [x, z] = [Math.cos(a), Math.sin(a)];
    pile.put(m.polish, limb([[0, 0.565, 0], [x * 0.03, 0.572, z * 0.03], [x * 0.06, 0.56, z * 0.06], [x * 0.066, 0.575, z * 0.066]], 0.0045, 4, 5), at);
    const hung = [at[0] + x * 0.062, at[1], at[2] + z * 0.062];
    pile.put(m.polish, turned([[0.004, 0.47], [0.0055, 0.49], [0.0085, 0.53], [0.0055, 0.57], [0.012, 0.588], [0, 0.606]], 8), hung);
    pile.put(k.iron, limb([[0, 0.48, 0], [0, 0.3, 0.001], [0, i === 1 ? 0.2 : 0.09, 0]], 0.0045, 2, 6), hung);
    if (i === 0) pile.put(k.iron, limb([[0, 0.09, 0], [0, 0.06, 0], [x * 0.012, 0.045, z * 0.012], [x * 0.03, 0.05, z * 0.03]], (s) => 0.0048 - 0.003 * s, 4, 6), hung);
    if (i === 1) pile.put(k.timber, turned([[0.012, 0.2], [0.02, 0.19], [0.03, 0.07], [0, 0.075]], 12), hung);
    if (i === 2) pile.put(k.iron, new THREE.CylinderGeometry(0.046, 0.04, 0.12, 10, 1, true, 0, Math.PI).rotateY(-a + Math.PI), [hung[0], at[1] + 0.07, hung[2]]);
    if (i === 3) for (const e of [-1, 1]) pile.put(k.iron, limb([[0, 0.3, 0], [-z * e * 0.014, 0.18, x * e * 0.014], [-z * e * 0.004, 0.05, x * e * 0.004]], 0.0036, 3, 5), hung);
  }
  // The pan, hammered, with an iron bail, and four logs stood in it.
  const pan = [-1.02, 0.05, 0.86];
  pile.put(k.copper, turned([[0.1, 0], [0.128, 0.012], [0.152, 0.08], [0.158, 0.16], [0.152, 0.2], [0.164, 0.21], [0.166, 0.218], [0.146, 0.2], [0.14, 0.1]], 20), pan);
  pile.put(m.polish, turned([[0.155, 0.118], [0.161, 0.122], [0.1555, 0.138]], 22), pan);
  pile.put(k.iron, limb([[-0.158, 0.2, 0], [-0.165, 0.25, 0.06], [-0.1, 0.27, 0.16], [0, 0.262, 0.2], [0.1, 0.27, 0.16], [0.165, 0.25, 0.06], [0.158, 0.2, 0]], 0.005, 10, 5), pan);
  for (const [x, z, lean, turn, r, long] of [[-0.05, -0.02, 0.16, 0.4, 0.05, 0.4], [0.06, 0.02, -0.2, 0.2, 0.044, 0.34], [0.01, -0.075, -0.1, 0.7, 0.04, 0.3]]) {
    const p = rand() * TAU;
    pile.put(k.timber, limb([[0, 0, 0], [0.008, long * 0.5, 0], [0, long, 0]], (s, a) => r * (1 + 0.07 * Math.sin(a * 3 + p) + 0.04 * Math.sin(a * 5 + s * 4)), 3, 11, { cap: [0.875, 0.75, 0.115], span: [0.05, 0.4] }), [pan[0] + x, pan[1] + 0.09, pan[2] + z], [lean, turn, lean * 0.7]);
  }
}

///////////////
// Before the fire
///////////////

// Set down on the floor in the room's own metres: the rug and its fringes, the side table and the
// tea on it, the standing lamp, and what lies on the armchairs.
export function fireside(room, m, fire) {
  const floor = new THREE.Group();
  floor.name = 'tardis-library-fireside';
  floor.position.y = LEVEL;
  room.add(floor);
  // The rug, square to the hearth but for the few degrees it has crept.
  const [rx, rz] = HEARTHRUG.half;
  const tall = 0.015;
  const knotted = canvasTex(px(KNOTS[0] * 2), px(KNOTS[1] * 2), drawHearthRug);
  knotted.anisotropy = 8;
  const wool = new THREE.MeshStandardMaterial({ map: knotted, emissiveMap: knotted, emissive: '#FFD8B4', emissiveIntensity: 0.06, roughness: 0.95, color: '#B4A698' });
  worn(wool, { grime: 0.2, relief: 0.2, mirror: 0 });
  // The fire where the rug sees it, in the rug's own frame.
  const lit = new THREE.Vector3(-(HEARTHRUG.at[0] - HEARTH.x), 0.55, Z1 - 0.75 - HEARTHRUG.at[1]);
  fireLit(wool, fire.now, lit, 0.5);
  tufted(wool, tall);
  const rug = new THREE.Mesh(pileOf(rx * 2, rz * 2, tall, 6), wool);
  rug.name = 'tardis-library-hearthrug';
  rug.position.set(HEARTHRUG.at[0], 0.006, HEARTHRUG.at[1]);
  rug.rotation.y = HEARTHRUG.turn;
  floor.add(rug);
  overcast(rug, rx, rz, tall, '#4A1610');
  if (!LOW) fringed(rug, rx, rz, 0.09, 71);
  sideTable(floor, m);
  standingLamp(floor, m);
  strewn(floor, m, fire);
  return { rug };
}

// Fringes off both ends (along x) of a rug half [x, z], three layers of tassels lying one on another.
export function fringed(rug, rx, rz, long, seed) {
  for (const layer of [0, 1, 2]) {
    const strands = canvasTex(1536, 72, drawFringe(seed + layer));
    strands.anisotropy = 8;
    const material = new THREE.MeshStandardMaterial({ map: strands, emissiveMap: strands, emissive: '#FFD8A8', emissiveIntensity: 0.1, color: ['#8A7A60', '#A89878', '#C4B494'][layer], roughness: 0.95, alphaTest: 0.4 });
    for (const end of [-1, 1]) {
      const fringe = new THREE.Mesh(new THREE.PlaneGeometry(rz * 2 - 0.01, long * (1 - layer * 0.06), 1, 2).translate(0, -long / 2 * (1 - layer * 0.06), 0).rotateX(-Math.PI / 2), material);
      for (let i = 0, p = fringe.geometry.attributes.position; i < p.count; i += 1) p.setY(i, Math.max(0.001 + layer * 0.0022, 0.009 + layer * 0.002 - Math.abs(p.getZ(i)) * 0.12));
      fringe.rotation.y = end * Math.PI / 2;
      fringe.position.set(end * (rx - 0.012), 0, 0);
      fringe.name = 'tardis-library-fringe';
      rug.add(fringe);
    }
  }
}

// A tripod tea table with a pie-crust edge, and tea for whoever is stopping: a pot, a cup with its
// steam, a spoon, and a plate with a jam biscuit gone from it.
function sideTable(floor, m) {
  const pile = heap(floor);
  const [x, z] = SIDETABLE.at;
  const r = SIDETABLE.r;
  const wood = m.joinery;
  const top = 0.585;
  // The top, dished, its rim scalloped.
  const crust = turned([[r - 0.03, -0.014], [r - 0.003, -0.004], [r, 0.007], [r - 0.006, 0.0165], [r - 0.014, 0.015], [r - 0.026, 0.004], [0, 0.004]], 48);
  for (let i = 0, p = crust.attributes.position; i < p.count; i += 1) { const [a, d] = [Math.atan2(p.getX(i), p.getZ(i)), Math.hypot(p.getX(i), p.getZ(i))]; if (d > r - 0.03) { const k = 1 - 0.034 * Math.abs(Math.sin(a * 4)) ** 3; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } }
  for (let i = 0, { position: p, uv } = crust.attributes; i < p.count; i += 1) uv.setXY(i, p.getX(i) * 0.9 + 0.3, p.getZ(i) * 1.4 + 0.2);
  pile.put(wood, crust, [x, top, z], [0, 0.5, 0]);
  const stem = turned([[0.03, 0.14], [0.045, 0.15], [0.045, 0.2], [0.03, 0.212], [0.022, 0.225], [0.036, 0.25], [0.05, 0.285], [0.044, 0.325], [0.024, 0.36], [0.02, 0.38], [0.028, 0.39], [0.028, 0.4], [0.018, 0.412], [0.023, 0.5], [0.03, 0.54], [0.06, 0.566]], 12);
  for (let i = 0, uv = stem.attributes.uv; i < uv.count; i += 1) uv.setXY(i, uv.getY(i) * 0.9, uv.getX(i) * 0.24);
  pile.put(m.leg, stem, [x, 0, z]);
  for (let k = 0; k < 3; k += 1) {
    const a = 0.9 + (k * TAU) / 3;
    const on = (d, y) => [Math.sin(a) * d, y, Math.cos(a) * d];
    pile.put(m.leg, limb([on(0.02, 0.19), on(0.08, 0.2), on(0.14, 0.15), on(0.19, 0.06), on(0.235, 0.026), on(0.265, 0.018)], (s) => 0.025 - 0.013 * Math.sin(Math.min(1, s * 1.15) * Math.PI * 0.62) + (s > 0.86 ? 0.007 : 0), 7, 7), [x, 0, z]);
  }
  // The tea things.
  const y = top + 0.004;
  const china = new THREE.MeshStandardMaterial({ map: canvasTex(px(512), px(128), drawChina), roughness: 0.16, emissive: '#FFE8D0', emissiveIntensity: 0.12 });
  china.map.wrapS = china.map.wrapT = THREE.RepeatWrapping;
  china.emissiveMap = china.map;
  worn(china, { grime: 0.08, relief: 0, mirror: 0.7 });
  const pot = (profile, sides, at, high, band = [0, 1], turn = [0, 0, 0]) => { const shape = turned(profile, sides); const lo = Math.min(...profile.map((p) => p[1])); for (let i = 0, uv = shape.attributes.uv; i < uv.count; i += 1) uv.setY(i, band[0] + ((uv.getY(i) - lo) / high) * (band[1] - band[0])); pile.put(china, shape, at, turn); };
  const cup = [x + 0.1, y, z - 0.09];
  pot([[0, 0.004], [0.036, 0.003], [0.056, 0.008], [0.074, 0.017], [0.077, 0.019], [0.074, 0.021], [0.054, 0.012], [0, 0.007]], 26, cup, 0.021, [0.76, 1]);
  pot([[0.02, 0.008], [0.021, 0.013], [0.03, 0.024], [0.039, 0.045], [0.0425, 0.066], [0.0405, 0.0665], [0.036, 0.042], [0, 0.02]], 26, cup, 0.0665);
  pile.put(china, limb([[0.04, 0.056, 0], [0.06, 0.06, 0], [0.066, 0.044, 0], [0.053, 0.03, 0], [0.034, 0.028, 0]], 0.0032, 7, 6), cup, [0, -0.7, 0]);
  pile.put(m.tea, new THREE.CircleGeometry(0.0385, 14).rotateX(-Math.PI / 2), [cup[0], cup[1] + 0.056, cup[2]]);
  pile.put(m.polish, limb([[-0.05, 0.021, 0.03], [0, 0.019, 0.046], [0.05, 0.023, 0.04]], (s) => 0.0016 + 0.0008 * s, 3, 4), cup);
  pile.put(m.polish, new THREE.SphereGeometry(1, 8, 5), [cup[0] - 0.058, cup[1] + 0.021, cup[2] + 0.026], [0, -0.4, 0], [0.013, 0.0035, 0.009]);
  const stand = [x - 0.09, y, z + 0.06];
  pot([[0.034, 0], [0.036, 0.005], [0.058, 0.026], [0.069, 0.058], [0.063, 0.09], [0.034, 0.114]], 18, stand, 0.114);
  pot([[0.036, 0.113], [0.037, 0.117], [0.024, 0.128], [0.008, 0.132], [0.0055, 0.138], [0.0105, 0.147], [0, 0.157]], 14, stand, 0.2);
  pile.put(china, limb([[0.05, 0.036, 0], [0.088, 0.05, 0], [0.1, 0.09, 0], [0.121, 0.108, 0]], (s) => 0.0155 - 0.0085 * s, 6, 8), stand, [0, 1.1, 0]);
  pile.put(china, limb([[-0.056, 0.092, 0], [-0.093, 0.1, 0], [-0.102, 0.062, 0], [-0.062, 0.034, 0]], 0.0048, 7, 6), stand, [0, 1.1, 0]);
  const plate = [x - 0.03, y, z - 0.15];
  pot([[0, 0.003], [0.04, 0.003], [0.062, 0.012], [0.064, 0.0135], [0.04, 0.006], [0, 0.006]], 20, plate, 0.015, [0.76, 1]);
  const biscuit = std('#B8823E', { rough: 0.9, flat: false, emissive: '#5A3410', ei: 0.35 });
  const jam = std('#A81418', { rough: 0.15, flat: false, emissive: '#5A0A08', ei: 0.4 });
  for (const [dx, dz, lift, tilt] of [[-0.012, 0.006, 0.006, 0], [0.018, -0.012, 0.014, 0.24]]) {
    const at = [plate[0] + dx, plate[1] + lift, plate[2] + dz];
    pile.put(biscuit, turned([[0.026, 0.002], [0.0245, 0.0055], [0.026, 0.009], [0.011, 0.0112]], 12), at, [tilt, 0, tilt]);
    pile.put(jam, new THREE.CircleGeometry(0.0115, 12).rotateX(-Math.PI / 2), [at[0], at[1] + 0.0109, at[2]], [tilt, 0, tilt]);
  }
  pile.done();
  if (LOW) return;
  // Its steam, two slow threads.
  const steam = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.2).translate(0, 0.1, 0), new THREE.ShaderMaterial({
    uniforms: { time: steaming },
    vertexShader: 'varying vec2 at; void main() { at = uv; vec4 foot = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec3 rise = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); gl_Position = projectionMatrix * vec4(foot.xyz + vec3(position.x, 0.0, 0.0) + rise * position.y, 1.0); }',
    fragmentShader: `
      uniform float time;
      varying vec2 at;
      void main() {
        float y = at.y;
        float thread = 0.0;
        for (int i = 0; i < 2; i++) {
          float k = float(i);
          float x = 0.5 + (k - 0.5) * 0.18 + sin(y * 7.0 - time * 1.3 + k * 2.6) * 0.16 * y + sin(y * 13.0 - time * 2.1 + k) * 0.06 * y;
          thread += exp(-pow((at.x - x) / (0.035 + 0.1 * y), 2.0)) * (0.6 + 0.4 * sin(y * 9.0 - time * 1.7 + k * 4.0));
        }
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.7) * thread * smoothstep(0.0, 0.12, y) * smoothstep(1.0, 0.35, y) * 0.13, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  steam.position.set(cup[0], cup[1] + 0.058, cup[2]);
  steam.renderOrder = 3;
  floor.add(steam);
}
const steaming = { value: 0 };

// A standing lamp behind the far chair, its parchment shade fringed with beads.
function standingLamp(floor, m) {
  const pile = heap(floor);
  const [x, z] = HEARTH.lamp;
  pile.put(m.polish, turned([[0.13, 0], [0.135, 0.008], [0.125, 0.022], [0.09, 0.034], [0.022, 0.07], [0.028, 0.095], [0.016, 0.116]], 20), [x, 0, z]);
  const pole = turned([[0.014, 0.11], [0.014, 0.5], [0.024, 0.515], [0.024, 0.53], [0.013, 0.55], [0.018, 0.7], [0.013, 0.86], [0.022, 0.87], [0.022, 0.885], [0.012, 0.9], [0.0115, 1.34]], 7);
  pile.put(m.polish, pole, [x, 0, z]);
  const shade = new THREE.MeshBasicMaterial({ map: canvasTex(px(512), px(192), drawShade), color: '#C08A58', side: THREE.DoubleSide, toneMapped: false });
  const cone = turned([[0.235, 1.3], [0.228, 1.33], [0.14, 1.54], [0.1, 1.585]], 24);
  for (let i = 0, uv = cone.attributes.uv; i < uv.count; i += 1) uv.setY(i, (uv.getY(i) - 1.3) / 0.285);
  pile.put(shade, cone, [x, 0, z]);
  for (const [r, y] of [[0.236, 1.3], [0.1, 1.586]]) pile.put(m.polish, new THREE.TorusGeometry(r, 0.0035, 3, 18).rotateX(Math.PI / 2), [x, y, z]);
  pile.put(m.polish, turned([[0.012, 1.34], [0.003, 1.36], [0.003, 1.6], [0.012, 1.615], [0, 1.636]], 6), [x, 0, z]);
  for (let k = 0; k < 32; k += 1) { const a = (k / 32) * TAU; pile.put(m.gilt, new THREE.ConeGeometry(0.0055, 0.044, 3, 1, true), [x + Math.sin(a) * 0.235, 1.276, z + Math.cos(a) * 0.235]); }
  pile.done();
  glow(floor, '#FFB45A', 1.3, x, 1.42, z, 0.36);
  // What it throws: up the shelves behind it, and round its foot.
  const near = LIBRARY.at[0] + LIBRARY.half[0] - LIBRARY.deep;
  m.warm.put([near - 0.03, LEVEL + 1.1, z], [-1, 0, 0], 1.7, 2.2, 'round', 0.42);
  m.warm.put([x, LEVEL + 1.15, Z1 - LIBRARY.deep - 0.03], [0, 0, -1], 1.7, 2.2, 'round', 0.36);
  m.warm.put([x - 0.2, LEVEL + 0.0205, z - 0.25], [0, 1, 0], 2.4, 2.4, 'round', 0.34);
}

// A book's boards: cloth and leather in four colours on one drawing, blocked in gilt. 'bound' gives
// a shape the k-th of them, or only its plain leather.
export function drawCovers(pen, w, h) {
  const rand = dice(404);
  ['#5E1C16', '#23402C', '#22345A', '#7A5230'].forEach((color, k) => {
    const [c, x] = [w / 4, (k * w) / 4];
    pen.save(); pen.beginPath(); pen.rect(x, 0, c, h); pen.clip(); pen.translate(x, 0);
    pen.fillStyle = color; pen.fillRect(0, 0, c, h);
    mottle(pen, c, h, 60, rand, ['255,214,170', '10,4,0', '10,4,0'], [6, 60], 0.24);
    for (let q = 0; q < 700; q += 1) { pen.fillStyle = rand() < 0.4 ? 'rgba(255,220,180,0.08)' : 'rgba(8,2,0,0.16)'; pen.fillRect(rand() * c, rand() * h, 1 + rand() * 4, 1); }
    const rub = pen.createRadialGradient(c / 2, h / 2, c * 0.4, c / 2, h / 2, h * 0.66); rub.addColorStop(0, 'rgba(190,140,90,0)'); rub.addColorStop(1, 'rgba(190,140,90,0.4)'); pen.fillStyle = rub; pen.fillRect(0, 0, c, h);
    pen.strokeStyle = 'rgba(206,158,76,0.8)';
    for (const [inset, wide] of [[12, 3], [18, 1], [34, 1.2]]) { pen.lineWidth = wide; pen.strokeRect(inset, inset, c - inset * 2, h - inset * 2); }
    gallifreyan(pen, c / 2, h * 0.44, c * [0.24, 0.17, 0.28, 0.2][k], 'rgba(206,158,76,0.75)', k + 2);
    for (const [a, b] of [[26, 26], [c - 26, 26], [26, h - 26], [c - 26, h - 26]]) { pen.beginPath(); pen.arc(a, b, 5, 0, TAU); pen.stroke(); }
    pen.restore();
  });
}
export function bound(shape, k, plain = false) {
  const uv = shape.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (k + (plain ? 0.3 + uv.getX(i) * 0.02 : 0.01 + uv.getX(i) * 0.98)) / 4, plain ? 0.2 + uv.getY(i) * 0.02 : uv.getY(i));
  return shape;
}

// What people have left on the armchairs: a tartan throw over an arm, a book face down on another, a
// kilim cushion, and a stool for whoever has been at the telescope. Each is laid in its chair's own
// frame, u to the sitter's left, v out before them, as the modelled chair measures at its size.
function strewn(floor, m, fire) {
  const seat = (k) => { const g = new THREE.Group(); const { at, turn } = ARMCHAIRS[k]; g.position.set(at[0], 0, at[1]); g.rotation.y = turn; floor.add(g); return g; };
  // The throw, up from the seat, over the far roll of the arm and down its outside.
  const line = [[-0.05, 0.53], [-0.16, 0.532], [-0.25, 0.53], [-0.283, 0.56], [-0.29, 0.62], [-0.302, 0.685], [-0.345, 0.722], [-0.41, 0.724], [-0.465, 0.695], [-0.502, 0.64], [-0.508, 0.56], [-0.512, 0.46], [-0.516, 0.36], [-0.52, 0.27]].map(([u, y]) => new THREE.Vector3(u, y, 0));
  const over = new THREE.CatmullRomCurve3(line);
  const [nx, ny] = [11, 20];
  const at = (i, j) => {
    const [s, t] = [i / nx, j / ny];
    const p = over.getPointAt(t);
    const way = over.getTangentAt(t);
    const hang = Math.max(0, (t - 0.55) / 0.45);
    const lie = Math.max(0, 1 - t / 0.3);
    const fold = (0.004 + 0.02 * hang + 0.008 * lie) * (Math.sin(s * 19 + t * 2.4) + 0.5 * Math.sin(s * 41 - t * 3)) + 0.012 * hang;
    const v = 0.13 + (s - 0.5) * (0.4 - 0.07 * Math.sin(Math.PI * Math.min(1, t * 1.6))) + 0.05 * (t - 0.4) + 0.012 * Math.sin(t * 9 + s * 3);
    return [p.x + way.y * fold, p.y + Math.abs(way.x) * Math.max(0, fold) + (1 - hang) * 0.004 + hang * 0.03 * Math.sin(s * 5), v];
  };
  const [position, uv] = [[], []];
  for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) for (const [a, b] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) { position.push(...at(i + a, j + b)); uv.push((i + a) / nx, (j + b) / ny); }
  const cloth = smoothed(position, uv, nx, ny);
  const tartan = canvasTex(px(512), px(1024), drawTartan);
  const plaid = new THREE.MeshStandardMaterial({ map: tartan, emissiveMap: tartan, emissive: '#FFE0C0', emissiveIntensity: 0.12, roughness: 0.95, side: THREE.DoubleSide, alphaTest: 0.5 });
  worn(plaid, { grime: 0.12, relief: 0.1, mirror: 0 });
  const second = seat(1);
  second.add(new THREE.Mesh(cloth, plaid));
  // A book left open, face down, over the first chair's near arm.
  const first = heap(seat(0));
  for (const e of [-1, 1]) {
    first.put(m.boards, bound(new THREE.BoxGeometry(0.15, 0.004, 0.215), 2), [0.4 + e * 0.066, 0.697 + 0.012, 0.1], [0, 0.1, -e * 0.42]);
    first.put(m.paper, new THREE.BoxGeometry(0.138, 0.014, 0.2), [0.4 + e * 0.062, 0.697 + 0.002, 0.1], [0, 0.1, -e * 0.4]);
  }
  first.put(m.boards, bound(limb([[0.4, 0.742, 0.206], [0.4, 0.742, -0.006]], 0.013, 1, 8), 2, true), [0, 0, 0]);
  first.done();
  // The cushion in the third, and its stool.
  const third = seat(2);
  const kilim = canvasTex(px(512), px(512), drawKilim);
  const woven = new THREE.MeshStandardMaterial({ map: kilim, emissiveMap: kilim, emissive: '#FFE0C0', emissiveIntensity: 0.14, roughness: 0.95 });
  worn(woven, { grime: 0.2, relief: 0.15, mirror: 0 });
  const cushion = new THREE.SphereGeometry(1, 16, 8);
  for (let i = 0, { position: p, uv: c } = cushion.attributes; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 / Math.max(Math.abs(x), Math.abs(y), 0.0001) * Math.hypot(x, y);
    const flat = Math.min(k, 1.42);
    const [a, b] = [x * flat, y * flat];
    p.setXYZ(i, a * 0.2 * (1 - 0.07 * (1 - b * b)), b * 0.2 * (1 - 0.07 * (1 - a * a)), Math.sign(z) * 0.09 * Math.sqrt(Math.max(0, (1 - a ** 4) * (1 - b ** 4))));
    c.setXY(i, a / 2 + 0.5, b / 2 + 0.5);
  }
  cushion.computeVertexNormals();
  const pillow = new THREE.Mesh(cushion, woven);
  pillow.position.set(0.05, 0.71, -0.03);
  pillow.rotation.set(-0.3, 0.1, 0.16);
  third.add(pillow);
  // The stool: hide buttoned on a frame, on four turned feet.
  const stool = new THREE.Group();
  stool.position.set(HEARTH.stool[0], 0, HEARTH.stool[1]);
  stool.rotation.y = 0.35;
  floor.add(stool);
  const buttons = canvasTex(px(384), px(288), drawButtons).image;
  const hide = std('#3E2016', { rough: 0.42, flat: false, emissive: '#2A120A', ei: 0.3 });
  const dents = relief(buttons, { strength: 2.4 });
  if (dents) hide.normalMap = dents;
  worn(hide, { grime: 0.35, relief: 0.25, mirror: 0.3 });
  const low = heap(stool);
  const height = readerOf(buttons);
  low.put(hide, smoothTop(0.44, 0.34, 12, 9, (s, t) => 0.31 + 0.075 * ((1 - (2 * s - 1) ** 6) * (1 - (2 * t - 1) ** 6)) ** 0.42 * (0.72 + 0.35 * height(s, t))), [0, 0, 0]);
  low.put(hide, moulding([[0, 0.235], [0.008, 0.24], [0.01, 0.29], [0, 0.312]], [[-0.22, 0.17], [0.22, 0.17], [0.22, -0.17], [-0.22, -0.17]], true), [0, 0, 0]);
  low.put(m.leg, moulding([[0.002, 0.19], [0.008, 0.196], [0.008, 0.234], [0.002, 0.24]], [[-0.22, 0.17], [0.22, 0.17], [0.22, -0.17], [-0.22, -0.17]], true), [0, 0, 0]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) low.put(m.leg, turned([[0.012, 0], [0.018, 0.012], [0.012, 0.03], [0.022, 0.08], [0.027, 0.12], [0.016, 0.15], [0.024, 0.2]], 6), [a * 0.195, 0, b * 0.145]);
  low.done();
}

// A grid of nx by ny squares, six corners each as they come, lit smoothly across them.
function smoothed(position, uv, nx, ny) {
  const shape = shapeOf(position, new Array(position.length).fill(0), uv);
  shape.computeVertexNormals();
  const n = shape.attributes.normal;
  const sums = new Map();
  const keyOf = (i) => Math.round(uv[i * 2] * nx) + ',' + Math.round(uv[i * 2 + 1] * ny);
  for (let i = 0; i < n.count; i += 1) { const sum = sums.get(keyOf(i)) ?? [0, 0, 0]; sum[0] += n.getX(i); sum[1] += n.getY(i); sum[2] += n.getZ(i); sums.set(keyOf(i), sum); }
  for (let i = 0; i < n.count; i += 1) { const [x, y, z] = sums.get(keyOf(i)); const long = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / long, y / long, z / long); }
  return shape;
}
function smoothTop(w, d, nx, ny, height) {
  const [position, uv] = [[], []];
  for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) for (const [a, b] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) { const [s, t] = [(i + a) / nx, (j + b) / ny]; position.push((s - 0.5) * w, height(s, t), (t - 0.5) * d); uv.push(s, t); }
  return smoothed(position, uv, nx, ny);
}
export { smoothTop, shapeOf };

///////////////
// Moving it
///////////////

// The fire leaps and sinks, never twice the same, and everything lit by it with it; its logs glow
// and dull as it draws; the candles duck in the draught; the clock runs, backwards.
export function burn(t, fire, hearth) {
  const low = 0.5 + 0.5 * Math.sin(t * 1.7 + Math.sin(t * 0.61) * 2.2);
  const quick = 0.5 + 0.28 * Math.sin(t * 11.3 + Math.sin(t * 3.1)) + 0.22 * Math.sin(t * 19.7 + 1.3);
  const power = 0.7 + 0.2 * low + 0.24 * quick;
  fire.time.value = t % 3600;
  steaming.value = t % 3600;
  fire.now.value.set(0.05 * Math.sin(t * 7.1), 0.03 * Math.sin(t * 9.7), 0.02 * Math.sin(t * 5.3), 1.5 * power);
  hearth.intensity = 2.1 * power;
  hearth.position.set(fire.light[0] + 0.05 * Math.sin(t * 7.1), fire.light[1] + 0.04 * Math.sin(t * 9.7), fire.light[2]);
  fire.bark.emissiveIntensity = 1.0 + 0.5 * low + 0.2 * quick;
  fire.ash.emissiveIntensity = 1.0 + 0.7 * low;
  fire.ember.emissiveIntensity = 2.0 + 0.9 * low;
  fire.halo.material.opacity = 0.2 + 0.12 * power;
  for (const mesh of fire.spill) mesh.material.color.copy(mesh.userData.full).multiplyScalar(power);
  fire.candles.forEach(({ glow: halo, i }) => {
    const duck = 0.86 + 0.09 * Math.sin(t * 6.3 + i * 2.1) + 0.05 * Math.sin(t * 15.1 + i);
    halo.material.opacity = 0.42 * duck;
    fire.clock.flames[i].scale.set(1, duck * 1.05, 1);
    fire.clock.flames[i].rotation.z = 0.05 * Math.sin(t * 2.3 + i * 1.7);
  });
  const [hour, minute, second] = fire.clock.hands;
  second.rotation.z = (Math.floor(t) % 60) * (TAU / 60);
  minute.rotation.z = -1.1 + (t / 3600) * TAU;
  hour.rotation.z = 0.8 + (t / 43200) * TAU;
}
