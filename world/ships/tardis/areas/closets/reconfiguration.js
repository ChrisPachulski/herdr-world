// The architectural reconfiguration room, behind its sonic door (kit.js has the room's coordinates): the
// machine that makes any other machine. The door gives on a gallery round the crown of a tree of coral
// that stands five metres deeper, on the floor of a hall. Sap of light runs up the folds of its trunk, and
// from its limbs hang pods of blown glass in which things are being built: a stair, a door, a small blue
// box. A stair winds down round it to its roots, to the engine that feeds it, the bench, and what has
// lately been taken out of its pod. reconfiguration-plan.js has the measures, reconfiguration-light.js the light.
import { THREE, canvasTex, scatter, FLOOR_UP } from './kit.js';
import { gallifreyan, disc, ring, TAU } from '../../kit.js';
import { DROP, TREE, UPPER, LOWER, EDGE, STAIR, LONG, stairAt, stairY, SHUT } from './reconfiguration-plan.js';
import { workshop, skin, bar } from './reconfiguration-light.js';
import { ROOM, nursery, plated, podRooms } from './reconfiguration-rooms.js';
import { panelling, roundelsOf, onWall, plate, drawings, keyBoard, benchThings } from './reconfiguration-walls.js';
import { LEVEL } from '../../plan.js';
import { shineOn } from '../../self.js';
import { finishes } from '../halls/light.js';

const V = (p) => new THREE.Vector3(...p);
const curved = (points) => new THREE.CatmullRomCurve3(points.map(V));
const lathe = (points, round = 16) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), round);
const bent = (points, r, segs, sides = 6) => new THREE.TubeGeometry(curved(points), segs, r, sides, false);
const hoop = (r, thick, sides, round) => new THREE.TorusGeometry(r, thick, sides, round);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// A box without its back and its two ends, for what is set by the dozen on a face.
const open = (w, h, d) => { const made = box(w, h, d); made.setIndex(Array.from(made.index.array).filter((_, i) => i < 12 || (i >= 24 && i < 30))); return made; };
const rod = (r, h, sides = 8, open = false) => new THREE.CylinderGeometry(r, r, h, sides, 1, open);
const ease = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const rand = (seed) => { let n = seed; return (a = 0, b = 1) => { n += 1.618; return a + (b - a) * scatter(n); }; };

const MOON = '#E2ECFF', ICE = '#BED8FF';              // the pods' light: white, and white-blue
const BONE = 0.8;                                     // metres to one picture of the coral's skin; a limb takes a whole number of them round it
const TX = TREE[0], TZ = -TREE[1];
const EYE = [1.1, 3.25];                              // the middle of the great dial on the wall behind the crown
const ENGINE = [1.1, -3.35, -8.35];                   // the middle of the engine's glass

// The pods: [x, height of its middle, d, how tall, what is being made in it (a thing, made below, or a whole room, reconfiguration-rooms.js), its light, -1 where it stands on its stem].
const PODS = [
  [-0.12, 1.42, 3.3, 0.66, 'box', ICE], [-1.0, 2.5, 2.95, 0.5, 'cloister', '#A8C6FF'], [2.5, 1.35, 2.72, 0.6, 'stair', MOON], [1.42, 2.62, 2.42, 0.44, 'key', MOON],
  [-0.42, 0.42, 4.3, 0.74, 'library', MOON], [3.3, 2.55, 3.9, 0.52, 'console', ICE], [3.62, 0.62, 3.3, 0.6, 'hearth', '#D2E2FF'], [2.45, -0.75, 4.35, 0.7, 'bedroom', MOON],
  [-0.55, -1.15, 3.15, 0.62, 'pool', ICE], [2.7, -2.0, 2.75, 0.74, 'garden', '#D2E2FF'], [-0.75, -2.35, 4.75, 0.95, 'library', MOON], [2.9, -2.05, 5.1, 0.6, 'cog', ICE],
  [-2.3, 3.25, 2.1, 0.38, 'watch', MOON], [3.9, 3.3, 2.0, 0.42, 'sonic', ICE], [0.32, 3.3, 1.85, 0.36, 'banana', MOON], [1.95, 4.0, 3.75, 0.42, 'shoot', MOON],
  // Seedlings, standing on their stems in the bed by the hall's front wall.
  [-2.7, -4.18, 0.84, 0.5, 'shoot', ICE, -1], [-2.14, -4.1, 0.86, 0.6, 'seed', MOON, -1], [-1.6, -4.2, 0.82, 0.46, 'seed', '#C4CCFF', -1], [-1.06, -4.12, 0.85, 0.56, 'shoot', ICE, -1],
];

// The vault over the shaft, higher in the middle.
const vaultY = (x, d) => 5.5 + 1.5 * (1 - Math.min(1, Math.abs((x - 1) / 4.5)) ** 2.4) * (1 - Math.min(1, Math.abs((d - 2.75) / 2.25)) ** 2.4);

///////////////
// Skins
///////////////

const grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
// Draws at (x, y) and again wherever that runs over the picture's edge.
const wrapped = (size, x, y, r, draw) => {
  for (const dx of [0, size, -size]) for (const dy of [0, size, -size]) if (x + dx > -r && x + dx < size + r && y + dy > -r && y + dy < size + r) draw(x + dx, y + dy);
};
const soft = (pen, x, y, r, stops) => {
  const g = pen.createRadialGradient(x, y, 0, x, y, r);
  for (const [at, ink] of stops) g.addColorStop(at, ink);
  pen.fillStyle = g;
  pen.fillRect(x - r, y - r, r * 2, r * 2);
};
const clouds = (pen, size, n, seed, inks, [r0, r1]) => {
  for (let k = 0; k < n; k += 1) {
    const r = r0 + (r1 - r0) * scatter(k * 2.3 + seed);
    const ink = inks[k % inks.length];
    wrapped(size, scatter(k + seed) * size, scatter(k * 1.7 + seed + 4) * size, r, (x, y) => soft(pen, x, y, r, [[0, ink], [1, ink.replace(/[\d.]+\)$/, '0)')]]));
  }
};
function skins() {
  // The walls' bronze: rolled sheet, planished here and there, scoured one way, streaked where water has run.
  const plate = skin(640, (pen, s) => {
    pen.fillStyle = grey(128);
    pen.fillRect(0, 0, s, s);
    clouds(pen, s, 520, 5, [grey(98, 0.3), grey(156, 0.22)], [5, 20]);
    for (let k = 0; k < 240; k += 1) { pen.fillStyle = grey(k % 2 ? 176 : 70, 0.2); pen.fillRect(scatter(k * 2.3) * s, scatter(k * 5.1) * s, 14 + 60 * scatter(k), 1); }
    for (let k = 0; k < 26; k += 1) wrapped(s, scatter(k * 3.3 + 1) * s, scatter(k * 6.1) * s, 14, (x, y) => soft(pen, x, y, 5 + 8 * scatter(k), [[0, grey(66, 0.8)], [0.7, grey(110, 0.4)], [1, grey(150, 0)]]));
  }, (pen, s) => {
    pen.fillStyle = grey(124);
    pen.fillRect(0, 0, s, s);
    clouds(pen, s, 110, 17, [grey(50, 0.3), grey(196, 0.24), grey(78, 0.28)], [16, 110]);
    for (let k = 0; k < 110; k += 1) {
      const [x, y, l] = [scatter(k * 2.9) * s, scatter(k * 4.1) * s, 40 + 190 * scatter(k * 1.3)];
      const g = pen.createLinearGradient(0, y, 0, y + l);
      g.addColorStop(0, grey(k % 3 ? 38 : 214, 0.26));
      g.addColorStop(1, grey(60, 0));
      pen.fillStyle = g;
      pen.fillRect(x, y, 1 + 5 * scatter(k * 6.1), l);
    }
    for (let k = 0; k < 160; k += 1) { pen.fillStyle = grey(k % 2 ? 222 : 44, 0.22); pen.fillRect(scatter(k * 2.3) * s, scatter(k * 5.1) * s, 10 + 50 * scatter(k), 1); }
  }, (pen, s) => {
    pen.fillStyle = grey(126);
    pen.fillRect(0, 0, s, s);
    clouds(pen, s, 120, 31, [grey(214, 0.4), grey(30, 0.4)], [14, 90]);
  }, 1.5);
  // The hall's floor: eight-sided flags with small squares let in between them, each its own height and tone.
  const flags = (pen, s, each, joint) => {
    const q = s / 4;
    const cut = q * 0.29;
    pen.fillStyle = joint;
    pen.fillRect(0, 0, s, s);
    const shape = (x, y, points, g) => {
      pen.beginPath();
      points.forEach(([a, b], i) => (i ? pen.lineTo(x + a * g, y + b * g) : pen.moveTo(x + a * g, y + b * g)));
      pen.closePath();
      pen.fill();
    };
    const [o, i] = [q / 2, q / 2 - cut];
    const eight = [[-i, -o], [i, -o], [o, -i], [o, i], [i, o], [-i, o], [-o, i], [-o, -i]];
    for (let a = 0; a <= 4; a += 1) for (let b = 0; b <= 4; b += 1) {
      const n = (a % 4) * 4 + (b % 4);
      if (a < 4 && b < 4) { each(pen, n, false); shape((a + 0.5) * q, (b + 0.5) * q, eight, 0.965); each(pen, n + 40, false); shape((a + 0.5) * q, (b + 0.5) * q, eight, 0.93); }
      each(pen, n + 20, true);
      shape(a * q, b * q, [[0, -cut], [cut, 0], [0, cut], [-cut, 0]], 0.88);
    }
  };
  const stone = skin(640, (pen, s) => {
    flags(pen, s, (p, n, small) => { p.fillStyle = grey(n >= 40 ? 150 + Math.round(30 * scatter(n)) : small ? 175 : 110); }, grey(20));
    clouds(pen, s, 200, 13, [grey(100, 0.22), grey(190, 0.16)], [4, 24]);
  }, (pen, s) => {
    flags(pen, s, (p, n, small) => { p.fillStyle = grey(small ? 44 + Math.round(30 * scatter(n)) : 104 + Math.round(50 * scatter((n % 20) * 3.7))); }, grey(16));
    clouds(pen, s, 160, 7, [grey(30, 0.26), grey(200, 0.14), grey(80, 0.24)], [10, 90]);
    pen.lineWidth = 1.2;
    for (let k = 0; k < 26; k += 1) {
      pen.strokeStyle = grey(k % 2 ? 30 : 190, 0.3);
      pen.beginPath();
      let [x, y, a] = [scatter(k * 3.3) * s, scatter(k * 2.1) * s, scatter(k) * TAU];
      for (let i = 0; i < 9; i += 1) { pen.lineTo(x, y); a += (scatter(k * 9 + i) - 0.5) * 1.2; x += Math.cos(a) * 12; y += Math.sin(a) * 12; }
      pen.stroke();
    }
  }, (pen, s) => {
    flags(pen, s, (p, n, small) => { p.fillStyle = grey(small ? 200 : 150 + Math.round(60 * scatter((n % 20) * 1.9))); }, grey(10));
    clouds(pen, s, 90, 23, [grey(40, 0.34), grey(230, 0.2)], [20, 100]);
  }, 1.3);
  // Oak: long grain, a few knots, the seams of boards.
  const grain = (pen, s, n, inks, wide) => {
    for (let k = 0; k < n; k += 1) {
      const y = scatter(k * 1.9) * s;
      pen.strokeStyle = inks[k % inks.length];
      pen.lineWidth = wide * (0.4 + scatter(k * 3.7));
      wrapped(s, s / 2, y, s, (_, b) => {
        pen.beginPath();
        for (let x = 0; x <= s; x += s / 16) pen.lineTo(x, b + Math.sin((x / s) * TAU + k) * 5 + Math.sin((x / s) * TAU * 2 + k * 2) * 2);
        pen.stroke();
      });
    }
  };
  const wood = skin(256, (pen, s) => { pen.fillStyle = grey(140); pen.fillRect(0, 0, s, s); grain(pen, s, 110, [grey(90, 0.26), grey(170, 0.2)], 1.6); pen.fillStyle = grey(0); pen.fillRect(0, 0, s, 3); pen.fillRect(0, s / 2, s, 3); },
    (pen, s) => { pen.fillStyle = grey(124); pen.fillRect(0, 0, s, s); grain(pen, s, 170, [grey(60, 0.2), grey(190, 0.14), grey(86, 0.2)], 1.8); clouds(pen, s, 24, 5, [grey(40, 0.3), grey(190, 0.2)], [12, 50]); pen.fillStyle = grey(14); pen.fillRect(0, 0, s, 3); pen.fillRect(0, s / 2, s, 3); }, null, 1.2);
  // Worked metal: faint beating, scratches, tarnish that has gathered in clouds.
  const metal = skin(256, (pen, s) => { pen.fillStyle = grey(128); pen.fillRect(0, 0, s, s); clouds(pen, s, 200, 8, [grey(100, 0.3), grey(158, 0.24)], [6, 18]); },
    (pen, s) => {
      pen.fillStyle = grey(132);
      pen.fillRect(0, 0, s, s);
      clouds(pen, s, 60, 28, [grey(50, 0.36), grey(200, 0.26), grey(90, 0.3)], [10, 56]);
      for (let k = 0; k < 90; k += 1) { pen.fillStyle = grey(k % 2 ? 215 : 40, 0.22); pen.fillRect(scatter(k * 2.7) * s, scatter(k * 3.9) * s, 8 + 34 * scatter(k), 1); }
    }, (pen, s) => { pen.fillStyle = grey(150); pen.fillRect(0, 0, s, s); clouds(pen, s, 70, 28, [grey(20, 0.4), grey(230, 0.36)], [10, 50]); }, 1.2);
  return { plate, stone, wood, metal };
}

///////////////
// Shapes
///////////////

// A flat face w by h cut fine enough to hold the light laid on its corners, its uv in metres.
const sheet = (w, h, step = 0.8) => {
  const face = new THREE.PlaneGeometry(w, h, Math.max(1, Math.round(w / step)), Math.max(1, Math.round(h / step)));
  const uv = face.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  face.userData.metres = true;
  return face;
};
// A surface from a grid of points: at(i, j) gives { p, uv, more }, rows by across, closed round where `round`.
function woven(rows, across, at, round = false) {
  const position = [], uv = [], more = [], dim = [], index = [];
  for (let i = 0; i <= rows; i += 1) for (let j = 0; j <= across; j += 1) {
    const { p, uv: u, more: m = [0, 0], dim: dark = 1 } = at(i, j);
    position.push(...p);
    uv.push(...u);
    more.push(...m);
    dim.push(dark);
    if (i < rows && j < across) {
      const a = i * (across + 1) + j, b = a + across + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  made.setAttribute('more', new THREE.Float32BufferAttribute(more, 2));
  made.setAttribute('dim', new THREE.Float32BufferAttribute(dim, 1));
  made.setIndex(index);
  const slope = new Float32Array(position.length);
  for (let k = 0; k < index.length; k += 3) {
    const [a, b, c] = [index[k] * 3, index[k + 1] * 3, index[k + 2] * 3];
    const [ux, uy, uz] = [position[b] - position[a], position[b + 1] - position[a + 1], position[b + 2] - position[a + 2]];
    const [vx, vy, vz] = [position[c] - position[a], position[c + 1] - position[a + 1], position[c + 2] - position[a + 2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const at of [a, b, c]) { slope[at] += nx; slope[at + 1] += ny; slope[at + 2] += nz; }
  }
  for (let k = 0; k < slope.length; k += 3) { const long = Math.hypot(slope[k], slope[k + 1], slope[k + 2]) || 1; slope[k] /= long; slope[k + 1] /= long; slope[k + 2] /= long; }
  made.setAttribute('normal', new THREE.BufferAttribute(slope, 3));
  if (round) {                                      // the seam's two edges share one normal
    const n = made.attributes.normal;
    for (let i = 0; i <= rows; i += 1) {
      const [a, b] = [i * (across + 1), i * (across + 1) + across];
      const sum = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, ...sum);
      n.setXYZ(b, ...sum);
    }
  }
  return made;
}
// A limb of coral along a curve: folded in `lobes` strands that twist about each other, knotted and
// uneven, r0 thick thinning to r1. `more` holds how deep in a fold each corner lies, and how far along the run.
function bough(points, r0, r1, segs, sides, seed, { lobes = 3, fold = 0.17, flare = 0, run = 0, swell = 1, sap = 1 } = {}) {
  const curve = Array.isArray(points) ? curved(points) : points;
  const frames = curve.computeFrenetFrames(segs, false);
  const long = curve.getLength();
  const wraps = Math.max(1, Math.round((TAU * (r0 + r1)) / 2 / BONE));
  const c = new THREE.Vector3();
  return woven(segs, sides, (i, j) => {
    const u = i / segs;
    curve.getPointAt(u, c);
    const [n, b] = [frames.normals[i], frames.binormals[i]];
    const a = (j / sides) * TAU;
    const strand = Math.abs(Math.sin((a * lobes) / 2 + u * long * 1.1 + seed));
    const knot = swell * (0.09 * Math.sin(u * long * 5.1 + seed) + 0.05 * Math.sin(u * long * 11.3 + seed * 2) + 0.05 * Math.sin(a * 2 - u * 9 + seed));
    const ribs = sides > 11 ? 0.035 * Math.sin(a * 5 + u * long * 7 + seed) + 0.03 * Math.sin(a * 3 - u * long * 13 + seed * 2) + 0.028 * Math.sin(u * long * 23 + a * 2) : 0;   // lumps and low ridges, where there are corners enough to show them
    const r = (r0 + (r1 - r0) * u ** 0.85) * (1 + flare * (1 - u) ** 6) * (1 - fold + 2 * fold * strand ** 0.6 - fold * 0.5 + knot + ribs);
    const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
    return { p: [c.x + x * n.x + y * b.x, c.y + x * n.y + y * b.y, c.z + x * n.z + y * b.z], uv: [(j / sides) * wraps * BONE, u * long + seed], more: [(1 - strand) * sap, run + u * long] };
  }, true);
}
// A run of flat cross-section along the stair: at(s) gives its corners [[off, up], ...] across the way and over the slope.
function along(from, to, n, corners, close = true) {
  const shape = corners.length;
  const pieces = [];
  for (let k = 0; k < shape - (close ? 0 : 1); k += 1) {
    const [a, b] = [corners[k], corners[(k + 1) % shape]];
    const wide = Math.hypot(b[0] - a[0], b[1] - a[1]);
    pieces.push(woven(n, 1, (i, j) => {
      const s = from + ((to - from) * i) / n;
      const { at, way } = stairAt(s);
      const [off, up] = j ? b : a;
      return { p: [at[0] + way[1] * off, stairY(s) + up, -(at[1] - way[0] * off)], uv: [s, j * wide] };
    }));
  }
  return pieces;
}
// The right-hand side of the stair going down is off > 0: toward the walls. Its inner side, off < 0, looks on the tree.
const inner = (s, off, up) => { const { at, way } = stairAt(s); return [at[0] + way[1] * off, stairY(s) + up, -(at[1] - way[0] * off)]; };

// A gear, its teeth cut, spoked, lying flat to +z.
function gear(r, teeth, thick, spokes = 5) {
  const shape = new THREE.Shape();
  for (let k = 0; k < teeth; k += 1) for (const [u, out] of [[0, 0.9], [0.3, 0.9], [0.4, 1], [0.7, 1]]) {
    const a = ((k + u) / teeth) * TAU;
    shape[k === 0 && u < 0.1 ? 'moveTo' : 'lineTo'](Math.cos(a) * r * out, Math.sin(a) * r * out);
  }
  for (let k = 0; k < spokes; k += 1) {
    const [a0, a1] = [((k + 0.13) / spokes) * TAU, ((k + 0.87) / spokes) * TAU];
    const hole = new THREE.Path();
    hole.absarc(0, 0, r * 0.74, a0, a1, false);
    hole.absarc(0, 0, r * 0.27, a1 - 0.12, a0 + 0.12, true);
    shape.holes.push(hole);
  }
  return faced(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, -thick / 2), -thick / 2);
}
// An extruded shape without its back, which lies at z = back against something and is never seen.
function faced(made, back) {
  const at = made.attributes.position;
  made.setIndex(Array.from({ length: at.count / 3 }, (_, k) => k * 3).filter((i) => at.getZ(i) + at.getZ(i + 1) + at.getZ(i + 2) > back * 3 + 1e-5).flatMap((i) => [i, i + 1, i + 2]));
  return made;
}

///////////////
// The room
///////////////

export function build(ctx) {
  const { room, plain } = ctx;
  const { rods, tree } = grown(plain);
  const slab = (x0, x1, y0, y1, d0, d1) => ({ low: [x0, y0, -d1], high: [x1, y1, -d0] });
  const pods = PODS.map(([x, y, d, high, , color]) => ({ at: [x, y, -d], high, color }));
  const studs = roundels();
  const work = workshop(ctx, {
    plain, tree: [TX, TZ], pods,
    keys: [
      { at: [1.05, 6.2, -2.8], color: '#A4BCE8', power: 1.7, reach: 4.4 },
      { at: [ENGINE[0], ENGINE[1] + 0.15, ENGINE[2] + 0.75], color: '#FF9C5C', power: 2.0, reach: 2.2 },
      { at: [-2.84, 1.6, -4.26], color: '#C8DAFF', power: 3, reach: 0.62 },
      { at: [-3.36, -3.92, -3.27], color: '#C8DAFF', power: 2.5, reach: 0.62 },
    ],
    glows: [
      ...pods.map(({ at, high, color }) => ({ at, color: color === ICE ? '#7CA8FF' : '#A4C4FF', power: (color === ICE ? 0.5 : 0.65) * (high / 0.5) ** 1.4, reach: 2.1 })),
      ...[-4.5, -3.3, -2.1, -0.9, 0.3].map((y, k) => ({ at: [TX, y, TZ], color: '#5C8CFF', power: 0.24 - 0.02 * k, reach: 1.7, bare: true })),
      ...studs.filter(({ on }) => on).map(({ p, n, r }) => ({ at: [p[0] + n[0] * 0.3, p[1] + n[1] * 0.3, p[2] + n[2] * 0.3], color: '#7898D8', power: 0.8 * r, reach: 1.25, bare: true })),
      ...[1.5, 3.3, 5.2, 7.0, 8.8].map((s) => ({ at: inner(s, 0, 0.35), color: '#7898D8', power: 0.1, reach: 0.8, bare: true })),
      { at: [4.75, -3.85, -2.75], color: '#7898D8', power: 0.6, reach: 1.7, bare: true },
      ...[-4.2, -2.6].map((y) => ({ at: [-3.55, y, -1.1], color: '#5C8CFF', power: 0.5, reach: 1.5, bare: true })),
      { at: [-0.3, -3.3, -1.0], color: '#A8C0F0', power: 0.4, reach: 1.4, bare: true },
      { at: [-1.85, -3.55, -6.1], color: '#A8C0F0', power: 0.4, reach: 1.1, bare: true },
      { at: [EYE[0], EYE[1], -4.45], color: '#6C90E0', power: 0.6, reach: 1.6 },
      ...[[-2.4, 1.6], [0.0, 1.4]].map(([x, d]) => ({ at: [x, -0.55, -d], color: '#7898D8', power: 0.4, reach: 2.2 })),
      ...[[-2.6, 7.2], [4.6, 8.0], [4.9, 2.4], [-3.2, 1.3], [2.2, 1.2]].map(([x, d]) => ({ at: [x, -1.1, -d], color: '#8CA8E0', power: 0.6, reach: 2.4 })),
    ],
    core: [bar([TX, -5, TZ], [TX, 0.8, TZ], 0.27)],
    rods: [bar([TX, -5, TZ], [TX, 0.8, TZ], 0.27), ...rods, ...Array.from({ length: 12 }, (_, k) => bar(inner(k * 0.86, 0, -0.45), inner((k + 1) * 0.86, 0, -0.45), 0.32))],
    slabs: [
      slab(-3.7, EDGE.right, -0.28, -0.02, 0.4, EDGE.front), slab(-3.7, EDGE.left, -0.28, -0.02, 0.4, 5.1), slab(EDGE.left - 0.1, EDGE.bay[0], -0.28, -0.02, EDGE.bay[1], 5.1),
      slab(-6, 8, -0.7, 9, 5.03, 11), slab(-6, -3.54, -0.7, 9, 0, 6), slab(5.54, 8, -0.7, 9, 0, 6),
    ],
    sky: '#1A2338', bounce: '#121828',
  });
  const cloth = skins();
  const { layLight } = work;
  // The room by night: what runs in the folds and the floor's channels is blue, and so is the grime in the bark's pits.
  const BLUED = [
    ['vec3(0.02, 0.42, 0.30), vec3(0.62, 1.0, 0.72)', 'vec3(0.02, 0.09, 0.30), vec3(0.42, 0.66, 1.0)'], ['vec3(0.02, 0.30, 0.20)', 'vec3(0.02, 0.08, 0.26)'], ['vec3(0.10, 0.95, 0.66)', 'vec3(0.14, 0.38, 0.95)'],
    ['vec3(0.6, 0.44, 0.28)', 'vec3(0.42, 0.48, 0.60)'], ['vec3(0.5, 0.37, 0.25)', 'vec3(0.28, 0.34, 0.48)'],
  ];
  const finish = (how) => { const made = work.finish(how); for (const [was, now] of BLUED) made.fragmentShader = made.fragmentShader.replace(was, now); return made; };
  const both = THREE.DoubleSide;
  const bone = finishes({}, plain).coral.uniforms;                             // the pictures the corridors' coral is drawn from
  const F = {
    coral: finish({ coral: bone, tile: BONE, relief: 1.35 }),
    bark: finish({ coral: bone, tile: BONE, relief: 1.35, sap: true }),
    plate: finish({ skin: cloth.plate, tile: 1.3, relief: 0.9, aged: '#2C3C58', mirror: true }),
    wood: finish({ skin: cloth.wood, tile: 0.5, relief: 0.7 }),
    metal: finish({ skin: cloth.metal, tile: 0.3, relief: 0.4, mirror: true, side: both }),
    flow: finish({ sap: true }),
  };
  const rootShade = (x, z) => {                      // the dark the roots, the bench and the rest leave on the hall's floor
    const near = (dx, dz, r, soft_) => ease(r - soft_, r + soft_, Math.hypot(dx, dz));
    const by = (cx, cz, hx, hz, w) => ease(-0.05, w, Math.hypot(Math.max(0, Math.abs(x - cx) - hx), Math.max(0, Math.abs(z - cz) - hz)));
    let kept = near(x - TX, z - TZ, 1.25, 0.75) * by(-3.55, -3.85, 0.3, 1.0, 0.5) * by(-2.15, -6.35, 0.45, 0.45, 0.5) * by(1.1, -8.9, 3.6, 0.6, 0.7);
    kept *= ease(-0.1, 0.55, Math.min(x + 4, 6 - x, -0.5 - z, z + 9.5));
    for (const d of [2.1, 5.45, 7.65]) kept *= 0.35 + 0.65 * ease(0.55, 1.15, Math.hypot(x + 4, (z + d) * 0.85));
    for (let s = SHUT; s < LONG; s += 0.4) { const p = inner(s, 0, 0); kept = Math.min(kept, ease(0.45, 1.25, Math.hypot(x - p[0], z - p[2]))); }
    return 0.12 + 0.88 * kept;
  };
  const ground = layLight(-DROP, [LOWER.x[0], -LOWER.d[1]], [LOWER.x[1], -LOWER.d[0]], plain ? 0.14 : 0.1, rootShade);
  const gallery = layLight(0, [UPPER.x[0], -UPPER.d[1]], [EDGE.right + 0.6, -UPPER.d[0]], plain ? 0.12 : 0.08, (x, z) => 0.2 + 0.8 * ease(-0.08, 0.4, Math.min(x + 3.5, -0.5 - z, z + 5)) * ease(0.25, 0.75, Math.hypot(x + 2.86, z + 4.3)) * (0.4 + 0.6 * ease(0.25, 0.7, Math.hypot(x + 3.5, (z + 2.62) * 0.8))));
  const wide = LOWER.x[1] - LOWER.x[0], long = LOWER.d[1] - LOWER.d[0];
  const inlay = channels(wide, long);
  // The walls' sheets, whatever bronze each is cut from, all in the one dark blue-grey.
  F.plate.fragmentShader = F.plate.fragmentShader.replace('vec3 base = vTint;', 'vec3 base = mix(vTint, vec3(0.66, 0.92, 1.45) * dot(vTint, vec3(0.3, 0.55, 0.15)), 0.88) * 0.6;');
  F.floor = finish({ skin: cloth.stone, tile: 2.2, relief: 0.8, map: inlay.map, glowmap: inlay.glow, over: [1 / wide, 1 / long], laid: ground, mirror: true });
  F.boards = finish({ skin: cloth.wood, tile: 0.55, relief: 0.8, laid: gallery, mirror: true });
  F.print = finish({ map: pictures(), side: both });

  const S = {
    brass: { in: F.metal, color: '#5A6278', rough: 0.3, metal: 0.9 },
    bronze: { in: F.metal, color: '#323A4C', rough: 0.44, metal: 0.75 },
    iron: { in: F.metal, color: '#2A303C', rough: 0.5, metal: 0.6 },
    steel: { in: F.metal, color: '#8C98AC', rough: 0.28, metal: 0.9 },
    copper: { in: F.metal, color: '#5C5664', rough: 0.32, metal: 0.88 },
    enamel: { in: F.metal, color: '#1E3C60', rough: 0.2, metal: 0.05, glow: 0.08 },
    oak: { in: F.wood, color: '#565A6C', rough: 0.4 },
    dark: { in: F.wood, color: '#363B4C', rough: 0.4 },
    wall: { in: F.plate, color: '#323A4E', rough: 0.46, metal: 0.5, fine: true },
    deep: { in: F.plate, color: '#2A3244', rough: 0.5, metal: 0.45, fine: true },
    coral: { in: F.coral, color: '#222D44', rough: 0.78 },
    bark: { in: F.bark, color: '#2A3854', rough: 0.66, fine: true },
    lit: { in: F.metal, color: '#A8C6FF', rough: 0.6, glow: 1.2 },
  };
  const pile = work.pile(room);
  const casts = work.casts(room);                     // the walls and what is by the dozen: full by the feet, spare from afar
  const moving = [];
  const lids = [];
  shellOf(ctx, { S, F, pile });
  galleryOf({ S, F, pile, casts });
  stairOf({ S, pile, casts });
  for (const { geometry, buds } of tree) pile.put(buds ? { ...S.bark, in: F.flow, color: '#7CA8FF', glow: 0.35 } : S.bark, geometry);
  const inside = podsOf(ctx, { S, F, pile, work, plain });
  roundelsOf(studs, { S, F, casts }, (shape) => cell(shape, 2));
  panelling({ S, F, casts, plain }, wallsOf());
  drawings(room, [-2.35, 1.66, -UPPER.d[0] - 0.004], Math.PI, work.time);
  keyBoard(room, [3.05, -DROP + 1.12, -LOWER.d[0] - 0.012], Math.PI, work.time);
  dialOf(ctx, { S, F, pile, work, moving });
  organOf({ S, F, pile });
  engineOf(ctx, { S, F, pile, work, moving });
  modelOf(ctx, { S, F, pile, work, moving });
  benchOf(ctx, { S, work, moving });
  benchThings(room, [-3.58, -DROP + 0.9, -4.07], Math.PI / 2, work.time);
  nursery(room, [LOWER.x[0] + 0.006, -DROP + 1.2, -3.85], Math.PI / 2, work.time);
  plated(room, work.time, [-2.86, 0.832, -4.3], 0.398, [-1.88, -DROP + 0.22, -1.055]);
  cradleOf({ S, pile, lids });
  bedOf({ S, F, pile });
  fanOf(ctx, { S, F, pile, work, moving });
  steamOf(ctx, { work });
  pile.done();
  const near = casts.done();
  inside.done(lids);
  // Whoever walks here is in the hall's flags, trodden smooth, and in the gallery's boards.
  const lit = { sky: '#46587E', side: '#36456A', ground: '#3C4A6C', strong: 1.8 };
  const [across, inward] = [[-ctx.c.in[1], ctx.c.in[0]], ctx.c.in];
  shineOn(room, F.floor, { level: -DROP + FLOOR_UP, run: inward, strong: 0.72, edge: 0.8, soft: 0.022, broken: 0.45, reach: 3, light: lit });
  shineOn(room, F.boards, { level: FLOOR_UP, run: across, strong: 0.56, edge: 0.7, soft: 0.024, broken: 0.55, reach: 3, light: lit });

  const own = work.lamps.map((c) => c.clone());
  return {
    idle(t, { feet } = {}) {
      if (feet) { const { at, in: way } = ctx.c, [dx, dz] = [feet.x - at[0], feet.z - at[1]]; near([dz * way[0] - dx * way[1], feet.y - LEVEL + 1.6, -(dx * way[0] + dz * way[1])]); }
      work.time.value = t;
      work.breath.value = 0.94 + 0.06 * Math.sin(t * 0.9) + 0.03 * Math.sin(t * 2.3);
      work.lamps[0].copy(own[0]).multiplyScalar(0.96 + 0.04 * Math.sin(t * 0.7));
      work.lamps[1].copy(own[1]).multiplyScalar(0.86 + 0.09 * Math.sin(t * 3.1) + 0.05 * Math.sin(t * 7.7 + 1));
      for (const move of moving) move(t);
    },
  };
}

// The hall's floor drawn whole: warm stone, a paler round about the tree, bands of brass, and the channels
// that carry the sap in from the engine to the roots, with the light in them drawn apart.
function channels(wide, long) {
  const runs = Array.from({ length: 9 }, (_, k) => {
    const a = (k / 9) * TAU + 0.3;
    return Array.from({ length: 96 }, (_, i) => { const r = 1.2 + i * 0.0489; const b = a + 0.2 * Math.sin(r * 1.7 + k * 1.7); return [TX + Math.sin(b) * r, TREE[1] + Math.cos(b) * r]; });
  });
  for (const s of [-1, 0, 1]) runs.push(Array.from({ length: 48 }, (_, i) => [TX + s * (0.35 + 0.4 * Math.sin((i / 47) * Math.PI)), TREE[1] + 1 + (i / 47) * 4.2]));
  const sketch = (w, h, draw) => canvasTex(w, h, (pen) => {
    const m = w / wide;
    draw(pen, m, (x, d) => [(x - LOWER.x[0]) * m, h - (LOWER.d[1] - d) * m]);
  });
  const trace = (pen, at, m, ink, width) => {
    pen.strokeStyle = ink;
    pen.lineWidth = width * m;
    for (const run of runs) {
      pen.beginPath();
      for (const [x, d] of run) pen.lineTo(...at(x, d));
      pen.stroke();
    }
  };
  // Pictures are laid with their foot at the back wall, as the floor's own face runs.
  const map = sketch(1024, Math.round((1024 * long) / wide), (pen, m, at_) => {
    const at = (x, d) => { const [a, b] = at_(x, d); return [a, b]; };
    pen.fillStyle = '#C89A6A';
    pen.fillRect(0, 0, 1024, 1024);
    for (let k = 0; k < 260; k += 1) soft(pen, scatter(k * 1.3) * 1024, scatter(k * 2.9) * 930, 20 + 90 * scatter(k * 4.7), k % 2 ? [[0, 'rgba(92,58,36,0.26)'], [1, 'rgba(92,58,36,0)']] : [[0, 'rgba(214,172,122,0.2)'], [1, 'rgba(214,172,122,0)']]);
    const [cx, cy] = at(TX, TREE[1]);
    pen.fillStyle = 'rgba(74,42,28,0.44)';
    disc(pen, cx, cy, 2.72 * m);
    pen.fillStyle = 'rgba(212,170,116,0.5)';
    disc(pen, cx, cy, 1.98 * m);
    for (let k = 0; k < 18; k += 1) {
      const a = (k / 18) * TAU;
      gallifreyan(pen, cx + Math.cos(a) * 2.35 * m, cy + Math.sin(a) * 2.35 * m, (k % 3 ? 0.2 : 0.29) * m, '#D8A860', k + 2);
    }
    trace(pen, at, m, '#6A4A2C', 0.1);
    trace(pen, at, m, '#1C2A24', 0.055);
    // Scuffed paler where the feet go, from the stair's foot round the tree, and scorched before the engine.
    for (let k = 0; k < 60; k += 1) { const a = 0.4 + (k / 60) * 4.4; soft(pen, ...at(TX - Math.sin(a) * (2.5 + 0.5 * scatter(k)), TREE[1] + Math.cos(a) * (2.6 + 0.5 * scatter(k + 9))), 40, [[0, 'rgba(230,196,150,0.1)'], [1, 'rgba(230,196,150,0)']]); }
    soft(pen, ...at(TX, 8.3), 150, [[0, 'rgba(20,12,8,0.7)'], [1, 'rgba(20,12,8,0)']]);
  });
  const glow = sketch(1280, Math.round((1280 * long) / wide), (pen, m, at) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, 1280, 1280);
    trace(pen, at, m, 'rgba(255,255,255,0.16)', 0.2);
    trace(pen, at, m, '#FFFFFF', 0.03);
  });
  return { map, glow };
}

// The small pictures, all on one sheet: [0] the drawing of the ship, [1] the dial's lit back, [2] a roundel's lens,
// [3] a gauge, each a quarter; F.print's uv picks one (cell below).
const cell = (geometry, k, flip = false) => {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, ((k % 2) + 0.004 + (flip ? 1 - uv.getX(i) : uv.getX(i)) * 0.992) / 2, 1 - (Math.floor(k / 2) + 1 - 0.004 - uv.getY(i) * 0.992) / 2);
  return geometry;
};
function pictures() {
  return canvasTex(1024, 1024, (pen, s) => {
    const h = s / 2;
    // The ship as it looks from outside, on blue, with notes nobody else can read.
    pen.fillStyle = '#1B4474';
    pen.fillRect(0, 0, h, h);
    for (let k = 0; k < 40; k += 1) soft(pen, scatter(k) * h * 0.8 + 50, scatter(k * 3) * h * 0.8 + 50, 50, [[0, k % 2 ? 'rgba(10,26,50,0.3)' : 'rgba(90,140,190,0.16)'], [1, 'rgba(20,50,90,0)']]);
    pen.strokeStyle = 'rgba(170,210,240,0.13)';
    pen.lineWidth = 1;
    for (let k = 0; k <= 16; k += 1) { pen.beginPath(); pen.moveTo(0, k * 32); pen.lineTo(h, k * 32); pen.moveTo(k * 32, 0); pen.lineTo(k * 32, h); pen.stroke(); }
    pen.strokeStyle = '#D4EAF8';
    pen.lineWidth = 2.4;
    const [x, y, w, t] = [h * 0.33, h * 0.24, h * 0.34, h * 0.6];
    for (const [a, b, c, d] of [[x, y, w, t], [x - 8, y + t, w + 16, 12], [x - 4, y - 14, w + 8, 14], [x + 12, y - 26, w - 24, 12], [h / 2 - 6, y - 46, 12, 20]]) pen.strokeRect(a, b, c, d);
    for (const e of [0, 1]) for (let r = 0; r < 4; r += 1) pen.strokeRect(x + 8 + e * (w / 2 - 2), y + 12 + r * (t / 4 - 1), w / 2 - 14, t / 4 - 12);
    pen.lineWidth = 1.2;
    ring(pen, h / 2, h * 0.52, h * 0.43);
    for (const [a, b, r, n] of [[0.14, 0.15, 36, 5], [0.86, 0.36, 30, 9], [0.13, 0.72, 30, 3], [0.87, 0.82, 24, 6]]) gallifreyan(pen, h * a, h * b, r, n === 6 ? '#F0B878' : '#D4EAF8', n);
    // The dial's back: cold light behind its rings.
    pen.fillStyle = '#060A16';
    pen.fillRect(h, 0, h, h);
    soft(pen, h * 1.5, h / 2, h * 0.5, [[0, '#E8F0FF'], [0.16, '#A4C0F4'], [0.42, '#3C62B0'], [0.72, '#14244A'], [1, '#060A16']]);
    pen.lineWidth = 2;
    for (let k = 0; k < 90; k += 1) { const a = (k / 90) * TAU; pen.strokeStyle = 'rgba(30,12,4,0.5)'; pen.beginPath(); pen.moveTo(h * 1.5 + Math.cos(a) * h * 0.2, h / 2 + Math.sin(a) * h * 0.2); pen.lineTo(h * 1.5 + Math.cos(a) * h * 0.49, h / 2 + Math.sin(a) * h * 0.49); pen.stroke(); }
    // A roundel's lens: ringed glass, white in the middle.
    soft(pen, h / 2, h * 1.5, h * 0.72, [[0, '#F2F7FF'], [0.24, '#B8D0FF'], [0.5, '#4E76C4'], [0.7, '#14244A'], [1, '#14244A']]);
    for (let k = 1; k < 7; k += 1) { pen.strokeStyle = k % 2 ? 'rgba(14,30,72,0.4)' : 'rgba(220,234,255,0.32)'; pen.lineWidth = 5; ring(pen, h / 2, h * 1.5, h * 0.075 * k); }
    // A gauge.
    pen.fillStyle = '#E8D8B0';
    pen.fillRect(h, h, h, h);
    soft(pen, h * 1.5, h * 1.5, h * 0.5, [[0, 'rgba(255,240,200,0.6)'], [0.7, 'rgba(180,130,70,0.3)'], [1, 'rgba(60,36,14,0.9)']]);
    pen.strokeStyle = '#2A1808';
    for (let k = 0; k <= 40; k += 1) { const a = 2.3 + (k / 40) * 4.8; const l = k % 5 ? 0.38 : 0.34; pen.lineWidth = k % 5 ? 3 : 7; pen.beginPath(); pen.moveTo(h * 1.5 + Math.cos(a) * h * l, h * 1.5 + Math.sin(a) * h * l); pen.lineTo(h * 1.5 + Math.cos(a) * h * 0.42, h * 1.5 + Math.sin(a) * h * 0.42); pen.stroke(); }
    gallifreyan(pen, h * 1.5, h * 1.62, h * 0.12, '#6A3A14', 4);
  });
}

///////////////
// Shell
///////////////

function shellOf(ctx, { S, F, pile }) {
  const { c } = ctx;
  const [x0, x1] = UPPER.x, [d0, d1] = UPPER.d, [lx0, lx1] = LOWER.x, [ld0, ld1] = LOWER.d;
  const face = (style, w, h, at, turn, step) => pile.put(style, sheet(w, h, step), at, turn);
  const Y = Math.PI / 2;
  // The way in: its two cheeks and its head, and its sill.
  for (const s of [-1, 1]) face(S.deep, d0, c.t, [s * c.w / 2, c.t / 2, -d0 / 2], [0, -s * Y, 0]);
  face(S.deep, c.w, d0, [0, c.t, -d0 / 2], [Y, 0, 0]);
  pile.put(S.bronze, sheet(c.w, d0), [0, FLOOR_UP, -d0 / 2], [-Y, 0, 0]);
  // The shaft's walls, down to the hall's ceiling, and the wall the door is in, down to the hall's floor.
  const base = LOWER.y, high = 6.6;
  for (const s of [-1, 1]) face(S.wall, d1 - d0, high - base, [s < 0 ? x0 : x1, (high + base) / 2, -(d0 + d1) / 2], [0, -s * Y, 0]);
  face(S.wall, x1 - x0, high - base, [(x0 + x1) / 2, (high + base) / 2, -d1], [0, 0, 0]);
  for (const [a, b, l, h] of [[x0, -c.w / 2, 0, high], [c.w / 2, x1, 0, high], [-c.w / 2, c.w / 2, c.t, high]]) face(S.wall, b - a, h - l, [(a + b) / 2, (h + l) / 2, -d0], [0, Math.PI, 0]);
  // The hall's.
  const tall = base + DROP;
  for (const s of [-1, 1]) face(S.deep, ld1 - ld0, tall, [s < 0 ? lx0 : lx1, base - tall / 2, -(ld0 + ld1) / 2], [0, -s * Y, 0]);
  face(S.deep, lx1 - lx0, tall, [(lx0 + lx1) / 2, base - tall / 2, -ld1], [0, 0, 0]);
  face(S.deep, lx1 - lx0, DROP, [(lx0 + lx1) / 2, -DROP / 2, -ld0 - 0.001], [0, Math.PI, 0]);
  face(S.deep, lx1 - lx0, ld1 - d1, [(lx0 + lx1) / 2, base, -(d1 + ld1) / 2], [Y, 0, 0]);
  face(S.deep, x0 - lx0, d1 - d0, [(x0 + lx0) / 2, base, -(d0 + d1) / 2], [Y, 0, 0]);
  face(S.deep, lx1 - x1, d1 - d0, [(x1 + lx1) / 2, base, -(d0 + d1) / 2], [Y, 0, 0]);
  pile.put({ in: F.floor, color: '#FFFFFF', rough: 0.34 }, sheet(lx1 - lx0, ld1 - ld0, 20), [(lx0 + lx1) / 2, -DROP + FLOOR_UP, -(ld0 + ld1) / 2], [-Y, 0, 0]);
  // Rings of brass let into it round the tree.
  for (const [r, w] of [[1.98, 0.035], [2.72, 0.05]]) pile.put(S.brass, new THREE.RingGeometry(r - w / 2, r + w / 2, 110, 1), [TX, -DROP + FLOOR_UP + 0.004, TZ], [-Y, 0, 0]);
  // The vault, coral grown over it, and the glass in its crown.
  pile.put({ ...S.coral, color: '#94744E' }, woven(8, 15, (i, j) => { const x = x1 - ((x1 - x0) * j) / 15, d = d0 + ((d1 - d0) * i) / 8; return { p: [x, vaultY(x, d), -d], uv: [x, d] }; }));
  pile.put(S.brass, hoop(0.72, 0.07, 5, 28).rotateX(Y), [1.05, 6.86, -2.8]);
  pile.put(S.bronze, hoop(0.9, 0.05, 3, 20).rotateX(Y), [1.05, 6.88, -2.8]);
  pile.put({ in: F.print, glow: 1.5 }, cell(new THREE.CircleGeometry(0.7, 40), 2), [1.05, 6.87, -2.8], [Y, 0, 0]);
  // It is leaded in the ship's rounds, and hoops of brass bind the ribs about it.
  for (const [r, a, q] of [[0.68, 0, 0], [0.34, 0, 0], [0.13, 0.4, 0.5], [0.09, 1.7, 0.51], [0.15, 2.9, 0.5], [0.1, 4.2, 0.52], [0.12, 5.3, 0.5]]) pile.put(S.brass, hoop(r, 0.011, 4, r > 0.3 ? 44 : 20).rotateX(Y), [1.05 + Math.cos(a) * q, 6.845, -2.8 + Math.sin(a) * q]);
  for (let k = 0; k < 7; k += 1) { const a = (k / 7) * TAU + 0.2; pile.put(S.brass, box(0.34, 0.012, 0.012), [1.05 + Math.cos(a) * 0.17, 6.85, -2.8 - Math.sin(a) * 0.17], [0, a, 0]); }
  for (const [q, r] of [[0.34, 0.03], [0.62, 0.026], [0.9, 0.03]]) for (const rise of [0, 0.045]) pile.put(rise ? S.bronze : S.brass, bent(Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * TAU; const [x, d] = [1.05 + Math.cos(a) * (Math.cos(a) > 0 ? x1 - 1.05 : 1.05 - x0) * q, 2.8 + Math.sin(a) * (Math.sin(a) > 0 ? d1 - 2.8 : 2.8 - d0) * q]; return [x, vaultY(x, d) - 0.05 - rise, -d]; }), r - rise * 0.3, 48, 4));
  // Ribs of coral that rise from the hall's floor half sunk in the walls and run in over the vault to its crown.
  const sway = (seed, y) => 0.09 * Math.sin(y * 1.5 + seed * 2.1) + 0.04 * Math.sin(y * 3.7 + seed);
  const vault = (x, d) => [x, vaultY(x, d) - 0.03, -d];
  // Against a wall: its foot spread in toes, its edges running into the wall in lobes, spread again where it meets what is over it. n is the way out of the wall.
  const buttress = ([x, z], n, [low, top], wide_, out_, seed, { rows = 10, across = 12, bold = 0, hung = false } = {}) => pile.put(S.coral, woven(rows, across, (i, j) => {
    const y = low + (top - low) * (i / rows) ** 1.25;
    const [toe, crown] = [hung ? 0 : Math.exp(-(y - low) * 2.3), Math.exp(-(top - y) * 2.3)];
    const thin = hung ? 0.06 + 0.94 * ease(low - 0.2, low + 1.7, y) : 1;   // one with no floor under it draws out of the wall in a point
    const a = Math.PI * (1 - j / across);
    const ridge = Math.abs(Math.cos(a * 3 + 0.45 * Math.sin(y * 1.6 + seed) * (1 - toe)));
    const fold = 0.42 - 0.1 * toe + (0.68 + 0.1 * toe) * ridge ** 0.8;
    const side = thin * Math.cos(a) * wide_ * (1 + (1.5 + 1.3 * ridge) * toe + 1.5 * crown) * (1 + 0.2 * Math.sin(y * 4.3 + seed + (a > 1.6 ? 2 : 0)) + 0.09 * Math.sin(y * 9.1 + seed * 3)) + 0.07 * Math.sin(y * 1.4 + seed);
    const out = thin * Math.sin(a) ** 0.75 * out_ * fold * (1 + 1.3 * toe + crown) * (1 + bold * ease(low + 1.9, low + 3, y)) * (1 + 0.1 * Math.sin(y * 5.7 + seed * 2)) - 0.015;
    return { p: [x + n[1] * side + n[0] * out, y, z - n[0] * side + n[1] * out], uv: [side, y], dim: 0.34 + 0.72 * ridge ** 0.9 };
  }));
  const [LEFT, BACK, RIGHT, FRONT] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  buttress([x0, -2.62], LEFT, [0, 5.7], 0.16, 0.085, 1, { bold: 1.3 });
  buttress([-1.3, -d1], BACK, [-0.6, 5.8], 0.18, 0.14, 3, { bold: 0.6 });
  buttress([3.5, -d1], BACK, [-0.6, 5.8], 0.19, 0.16, 4, { bold: 0.6 });
  buttress([x1, -3.0], RIGHT, [0.5, 5.7], 0.13, 0.1, 6, { hung: true });
  buttress([4.97, -d0], FRONT, [-0.6, 5.7], 0.19, 0.18, 7);      // over a corner of the corridor's wall
  buttress([-1.3, -d0], FRONT, [2.35, 5.7], 0.12, 0.11, 8, { rows: 8, hung: true });
  buttress([2.6, -d0], FRONT, [2.0, 5.7], 0.12, 0.11, 9, { rows: 8, hung: true });
  // From their heads, and from the corners, they run in over the vault to its crown.
  for (const [x, d, r, k] of [[x0, 2.62, 0.13, 1], [-1.3, d1, 0.13, 3], [3.5, d1, 0.14, 4], [x1, 3.0, 0.12, 6], [4.97, d0, 0.13, 7], [-1.3, d0, 0.11, 8], [2.6, d0, 0.11, 9], [x0, d1, 0.13, 2], [x1, d1, 0.13, 5]]) {
    pile.put(S.coral, bough([[x, 5.25, -d], ...[0.1, 0.36, 0.64, 0.86].map((u) => vault(x + (1.05 - x) * u, d + (2.8 - d) * u))], r, r * 0.55, 6, 6, k, { fold: 0.2, swell: 1.5 }));
  }
  // The lintel where the shaft opens under the wall behind the tree: one great limb laid across, and beams beyond it.
  pile.put(S.coral, bough([[-4.1, -0.62, -5.02], [-2, -0.7, -5.04], [0.4, -0.66, -5.02], [2.4, -0.7, -5.05], [4.3, -0.62, -5.02], [6.1, -0.6, -5.02]], 0.16, 0.13, 14, 8, 21, { fold: 0.12 }));
  for (const d of [6.4, 7.9]) pile.put(S.bronze, box(lx1 - lx0, 0.16, 0.2), [(lx0 + lx1) / 2, base - 0.07, -d]);
  for (const x of [-2.4, 0.1, 2.2, 4.6]) pile.put(S.bronze, box(0.14, 0.1, ld1 - d1), [x, base - 0.04, -(d1 + ld1) / 2]);
  // Buttresses down the hall's left and its back, each sending a rib in under the ceiling.
  for (const [x, z, n, k] of [[lx0, -2.1, LEFT, 31], [lx0, -5.45, LEFT, 32], [lx0, -7.65, LEFT, 33], [-3.1, -ld1, BACK, 34]]) {
    buttress([x, z], n, [-DROP - 0.02, base + 0.05], 0.27, 0.27, k, { rows: k > 33 ? 9 : 14, across: k > 33 ? 10 : 15 });
    if (k < 34) pile.put(S.coral, bough([[x + 0.05, -1.3, z], [x + 0.35, -0.95, z], [x + 1.1, -0.77, z + 0.04], [x + 2.2, -0.73, z - 0.06], [x + 3.1, -0.64, z]], 0.16, 0.07, 8, 7, k, { fold: 0.24, swell: 1.5 }));
  }
  // Skirtings and a dado's rail.
  for (const [w, x, d, turn, y] of [[9, 1, d0, Math.PI, 0], [ld1 - ld0, lx0, 5, Y, -DROP], [ld1 - ld0, lx1, 5, -Y, -DROP], [lx1 - lx0, 1, ld0, Math.PI, -DROP], [lx1 - lx0, 1, ld1, 0, -DROP]]) {
    const parts = y === 0 ? [[3.0, -2.0], [0.6, 0.8]] : [[w, x]];
    for (const [long, at] of parts) for (const [up, t, s, style] of [[0.09, 0.18, 0.05, S.bronze], [0.2, 0.025, 0.07, S.brass]]) pile.put(style, box(long, t, s), [y === 0 ? at : x, y + up, -d], [0, turn, 0]);
  }
  for (const [y, t, p] of [[0.09, 0.18, 0.05], [0.2, 0.025, 0.07]]) pile.put(y > 0.1 ? S.brass : S.bronze, box(p, t, d1 - d0), [x0, y, -(d0 + d1) / 2]);
  // Brass round the way in.
  for (const s of [-1, 1]) pile.put(S.brass, box(0.05, c.t, 0.05), [s * (c.w / 2 + 0.03), c.t / 2, -d0 - 0.015]);
  pile.put(S.brass, box(c.w + 0.11, 0.05, 0.05), [0, c.t + 0.03, -d0 - 0.015]);
  pile.put(S.coral, bough([[-1.55, 2.4, -d0 + 0.1], [-0.7, 2.52, -d0 - 0.03], [0, 2.62, -d0 - 0.05], [0.8, 2.5, -d0 - 0.03], [1.5, 2.75, -d0], [2.2, 3.2, -d0 + 0.02], [2.6, 3.5, -d0 + 0.2]], 0.1, 0.06, 11, 7, 41, { fold: 0.12 }));
}

// The gallery's floor, its edge and underside, and the rail round it.
function galleryOf({ S, F, pile, casts }) {
  const { front, right, left, bay } = EDGE;
  const [x0] = UPPER.x, [d0, d1] = UPPER.d;
  const thick = 0.28;
  const boards = { in: F.boards, color: '#8A5A34', rough: 0.36 };
  const end = STAIR.x, edge = 1.19 + STAIR.half;
  for (const [a, b, c, d] of [[x0, right, d0, front], [right, end, d0, edge], [x0, left, front, d1], [left, bay[0], bay[1], d1]]) {
    pile.put(boards, sheet(b - a, d - c, 20), [(a + b) / 2, FLOOR_UP, -(c + d) / 2], [-Math.PI / 2, 0, 0]);
    pile.put(S.deep, sheet(b - a, d - c, 0.5), [(a + b) / 2, -thick, -(c + d) / 2], [Math.PI / 2, 0, 0]);
  }
  const line = [[end, edge], [right, edge], [right, front], [left, front], [left, bay[1]], [bay[0], bay[1]], [bay[0], d1]];
  for (let k = 0; k < line.length - 1; k += 1) {
    const [a, b] = [line[k], line[k + 1]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
    pile.put(S.bronze, box(long + 0.05, thick + 0.03, 0.05), [mid[0], -thick / 2, -mid[1]], [0, turn, 0]);
    for (const [y, t, w] of [[0.0, 0.035, 0.09], [-thick, 0.05, 0.1], [-0.14, 0.014, 0.065]]) pile.put(S.brass, box(long + w * 0.9, t, w), [mid[0], y, -mid[1]], [0, turn, 0]);
    if (k > 0) balusters({ S, casts }, long, (u) => [a[0] + (b[0] - a[0]) * u, 0, -(a[1] + (b[1] - a[1]) * u)], k === 1 ? 0 : 1, k * 7);
  }
  const rail = line.slice(1).map(([x, d]) => [x, d]);
  // The handrail, mitred at the corners.
  for (const [y, r] of [[1.0, 0.032], [0.14, 0.014], [0.8, 0.012]]) for (let k = 0; k < rail.length - 1; k += 1) {
    const [a, b] = [rail[k], rail[k + 1]];
    pile.put(y > 0.9 ? S.brass : S.bronze, new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(a[0], y, -a[1]), new THREE.Vector3(b[0], y, -b[1])), 1, r, y > 0.9 ? 12 : 6));
  }
  for (const [x, d] of rail) post({ S, casts }, [x, 0, -d], 1.0, x === right);
  // Lamps under it, over the hall.
  for (const [x, d] of [[-2.4, 1.6], [0.0, 1.4]]) {
    pile.put(S.brass, lathe([[0.16, 0], [0.17, -0.03], [0.13, -0.07], [0.12, -0.05]], 20), [x, -thick, -d]);
    pile.put({ in: F.print, glow: 2.4 }, cell(new THREE.CircleGeometry(0.125, 20), 2), [x, -thick - 0.05, -d], [Math.PI / 2, 0, 0]);
  }
}
// Newel posts, turned, on each a bud of the tree's own glass held in four claws.
function post({ S, casts }, at, high = 1.0, near = false) {
  for (const [cast, pile] of Object.entries(casts.of(at))) {
    const few = cast === 'spare';
    const n = few ? 8 : near ? 16 : 11;
    pile.put(S.brass, lathe([[0.06, 0], [0.058, 0.035], [0.03, 0.1], [0.026, 0.16], [0.046, 0.26], [0.029, 0.36], [0.023, 0.6], [0.026, high - 0.15], [0.042, high - 0.13], [0.027, high - 0.1], [0.052, high - 0.02], [0.052, high + 0.03], [0.034, high + 0.045], [0.048, high + 0.06], [0.03, high + 0.075]], n), at);
    pile.put({ ...S.lit, color: '#8CB0F4', glow: 0.45, rough: 0.12 }, lathe(few ? [[0.012, 0.002], [0.034, 0.03], [0.03, 0.066], [0, 0.112]] : [[0, 0], [0.02, 0.006], [0.033, 0.026], [0.035, 0.046], [0.026, 0.074], [0.012, 0.1], [0, 0.112]], few ? 8 : near ? 20 : 13), [at[0], at[1] + high + 0.066, at[2]]);
    pile.put({ ...S.lit, color: '#E4EEFF', glow: 1.5 }, new THREE.SphereGeometry(0.0135, few ? 4 : 6, few ? 3 : 4), [at[0], at[1] + high + 0.108, at[2]], [0, 0, 0], [1, 1.5, 1]);
    if (!few) pile.put(S.brass, lathe([[0.006, 0], [0.012, 0.01], [0.004, 0.02], [0, 0.026]], 8), [at[0], at[1] + high + 0.172, at[2]]);
    for (let k = 0; k < 4; k += 1) { const a = (k / 4) * TAU + 0.4, q = (r, y) => [at[0] + Math.cos(a) * r, at[1] + high + y, at[2] + Math.sin(a) * r]; pile.put(S.brass, bent([q(0.03, 0.06), q(0.041, 0.092), q(0.039, 0.125), q(0.02, 0.158), q(0.004, 0.176)], 0.0042, few ? 3 : 6, few ? 3 : 5)); }
  }
}
// The uprights of a rail "long" metres, at(u) giving their feet: turned, a knop at the waist of each, no two next
// one another alike; and between some pairs a round of the ship's writing in brass.
function balusters({ S, casts }, long, at, rings, seed) {
  const n = Math.max(2, Math.round(long / 0.17));
  for (let k = 1; k < n; k += 1) {
    const [x, y, z] = at(k / n);
    const waist = [0.42, 0.56, 0.49][k % 3];
    for (const [cast, pile] of Object.entries(casts.of([x, y, z]))) {
      const few = cast === 'spare';
      pile.put(S.bronze, rod(0.0088, 0.98, few ? 4 : 6, true).translate(0, 0.49, 0), [x, y + 0.01, z]);
      pile.put(S.brass, lathe(few ? [[0.008, -0.042], [0.0225, 0], [0.008, 0.042]] : [[0.008, -0.045], [0.014, -0.032], [0.0225, 0], [0.014, 0.032], [0.008, 0.045]], few ? 5 : 8), [x, y + waist, z]);
    }
  }
  if (!rings) return;
  for (let k = 1 + (seed % 2); k < n - 1; k += 4) {
    const [a, b] = [at(k / n), at((k + 1) / n)];
    const turn = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
    const r = Math.max(0.066, Math.hypot(b[0] - a[0], b[2] - a[2]) / 2 - 0.012);
    const [x, y, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.71 - 0.02 * (k % 3), (a[2] + b[2]) / 2];
    const q = [0.42, 0.3, 0.5][(k + seed) % 3] * r, w = (k * 2.4 + seed) % TAU, o = r - q - 0.004;
    for (const [cast, pile] of Object.entries(casts.of([x, y, z]))) {
      const few = cast === 'spare';
      pile.put(S.brass, hoop(r, 0.0075, few ? 3 : 5, few ? 14 : 24), [x, y, z], [0, turn, 0]);
      pile.put(S.brass, hoop(q, 0.0055, few ? 3 : 4, few ? 9 : 14), [x + Math.cos(w) * o * Math.cos(turn), y + Math.sin(w) * o, z - Math.cos(w) * o * Math.sin(turn)], [0, turn, 0]);
    }
  }
}

// The stair: oak treads nosed with brass and lit under, between bronze strings, railed on the side that looks on
// the tree and, past the wall's end, on both; closed in below where it comes down to the hall.
function stairOf({ S, pile, casts }) {
  const n = STAIR.risers;
  const each = LONG / n, rise = DROP / n;
  const h = STAIR.half - 0.03;
  for (let k = 0; k < n; k += 1) {
    const [s0, s1] = [k * each, (k + 1) * each];
    const y = -(k + 0.5) * rise;                      // half a riser either side of the slope the feet walk
    const [a, b] = [stairAt(s0 - 0.03), stairAt(s1)];
    const corner = ({ at, way }, off) => [at[0] + way[1] * off, -(at[1] - way[0] * off)];
    const [p, q, r, t] = [corner(a, h), corner(a, -h), corner(b, -h), corner(b, h)];
    const quad = (points, uv) => {
      const made = new THREE.BufferGeometry();
      made.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
      made.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2));
      made.setIndex([0, 1, 2, 0, 2, 3]);
      made.computeVertexNormals();
      return made;
    };
    const w = 2 * h;
    pile.put(S.oak, quad([[p[0], y, p[1]], [t[0], y, t[1]], [r[0], y, r[1]], [q[0], y, q[1]]], [[0, 0], [0, each], [w, each], [w, 0]].map(([u, v]) => [u, v + k * 0.13])));
    pile.put(S.dark, quad([[p[0], y, p[1]], [q[0], y, q[1]], [q[0], y - 0.03 + rise + 0.03, q[1]], [p[0], y + rise, p[1]]].map((v) => v), [[0, 0], [w, 0], [w, rise], [0, rise]]));
    const [mx, mz] = [(t[0] + r[0]) / 2, (t[1] + r[1]) / 2];
    const turn = Math.atan2(-(t[1] - r[1]), t[0] - r[0]);
    pile.put(S.brass, open(w, 0.026, 0.05), [mx, y - 0.01, mz], [0, turn, 0]);
    pile.put({ ...S.lit, glow: 1.5 }, open(w * 0.8, 0.012, 0.012), [mx - b.way[0] * 0.012, y - 0.035, mz + b.way[1] * 0.012], [0, turn, 0]);
  }
  for (const s of [-1, 1]) {
    for (const piece of along(0, LONG, 30, s < 0 ? [[-0.69, 0.12], [-0.69, -0.36], [-0.75, -0.36], [-0.75, 0.12]] : [[0.69, -0.36], [0.66, -0.36], [0.66, 0.12]])) pile.put(S.bronze, piece);
    pile.put(S.brass, bent(Array.from({ length: 24 }, (_, k) => inner((LONG * k) / 23, s < 0 ? -0.72 : 0.68, 0.13)), 0.02, 28, 4));
  }
  for (const piece of along(0, LONG, 24, [[0.66, -0.3], [-0.66, -0.3]], false)) pile.put(S.deep, piece);
  // Closed in below, with panels.
  const spandrel = (off, from, flip) => woven(12, 5, (i, j) => {
    const s = from + ((LONG - from) * i) / 12;
    const top = stairY(s) - 0.3, u = flip ? j / 5 : 1 - j / 5;
    const p = inner(s, off, 0);
    return { p: [p[0], Math.max(-DROP, -DROP + (top + DROP) * u), p[2]], uv: [s, (top + DROP) * u] };
  });
  pile.put({ ...S.wall, ground: -DROP }, spandrel(-0.71, SHUT, true));
  const foot = inner(SHUT, 0, 0);
  pile.put({ ...S.wall, ground: -DROP }, sheet(1.4, stairY(SHUT) - 0.3 + DROP), [foot[0], (stairY(SHUT) - 0.3 - DROP) / 2, foot[2]], [0, 0, 0]);
  dressed({ S, pile, casts });
  // The rails: the inner from the gallery to the foot, the outer from where the wall leaves off.
  const last = LONG - 0.8;
  for (const [off, from] of [[-0.72, 0.02], [0.68, 6.75]]) {
    const at = (u, y = 0) => inner(from + (last - from) * u, off, y);
    const long = last - from;
    balusters({ S, casts }, long, (u) => at(u), off < 0 ? 1 : 0, 90);
    for (const [y, r] of [[1.0, 0.032], [0.8, 0.012], [0.13, 0.012]]) pile.put(y > 0.9 ? S.brass : S.bronze, bent(Array.from({ length: 30 }, (_, k) => at(k / 29, y)), r, 48, y > 0.9 ? 12 : 5));
    for (const u of off < 0 ? [0.33, 0.66, 1] : [0, 1]) post({ S, casts }, at(u, -0.02), 1.02);
  }
}

// What the stair is dressed with on the side that shows: two beads down its string, between them bosses and rounds
// of the ship's writing by turns; ribs across its soffit; stiles, a foot rail and bolts on the casing under it.
function dressed({ S, pile, casts }) {
  const line = (from, to, off, y, n) => Array.from({ length: n + 1 }, (_, k) => inner(from + ((to - from) * k) / n, off, y));
  for (const y of [0.075, -0.315]) pile.put(S.brass, bent(line(0.06, LONG - 0.04, -0.756, y, 24), 0.0125, 40, 6));
  // Laid square to the string at s: x down the slope, z out.
  const square = (geometry, s, off, y) => {
    const [a, b, c] = [inner(s - 0.05, off, y), inner(s + 0.05, off, y), inner(s, off - 0.1, y)].map((p) => new THREE.Vector3(...p));
    const at = a.clone().add(b).multiplyScalar(0.5), out = c.sub(at).setY(0).normalize(), down = b.sub(a);
    down.addScaledVector(out, -down.dot(out)).normalize();
    return [geometry.applyMatrix4(new THREE.Matrix4().makeBasis(down, out.clone().cross(down), out)), at.toArray()];
  };
  const boss = (few) => lathe(few ? [[0.077, 0.004], [0.06, 0.016], [0.034, 0.012], [0, 0.032]] : [[0.075, 0], [0.077, 0.01], [0.06, 0.016], [0.056, 0.01], [0.034, 0.012], [0.03, 0.024], [0, 0.032]], few ? 11 : 18).rotateX(Math.PI / 2);
  for (let k = 0, s = 0.34; s < LONG - 0.2; k += 1, s += 0.44) {
    for (const [cast, own] of Object.entries(casts.of(inner(s, -0.75, -0.12)))) {
      const few = cast === 'spare';
      if (k % 2) own.put(S.brass, ...square(boss(few), s, -0.75, -0.12));
      else {
        own.put(S.brass, ...square(hoop(0.125, 0.008, few ? 3 : 5, few ? 18 : 30), s, -0.757, -0.12));
        for (const [q, a, r] of [[0.062, k * 1.7, 0.052], [0.078, k * 1.7 + 2.3, 0.035], [0.07, k * 1.7 + 4.2, 0.026]]) own.put(S.brass, ...square(hoop(r, 0.0055, few ? 3 : 4, few ? 10 : 18).translate(Math.cos(a) * q, Math.sin(a) * q, 0), s, -0.756, -0.12));
      }
    }
    const [p, q] = [inner(s + 0.22, 0.65, -0.315), inner(s + 0.22, -0.65, -0.315)];
    pile.put(S.bronze, bent([p, q], 0.026, 1, 6));
  }
  for (const off of [0.6, -0.6]) pile.put(S.brass, bent(line(0.06, LONG - 0.3, off, -0.312, 24), 0.012, 36, 5));
  const n = Math.max(2, Math.round((LONG - 0.35 - SHUT) / 0.42));
  for (let k = 0; k <= n; k += 1) {
    const s = SHUT + 0.03 + ((LONG - 0.38 - SHUT) * k) / n, high = stairY(s) - 0.33 + DROP;
    if (high < 0.12) continue;
    const upright = (w, d) => { const [at, on] = [inner(s, -0.715, 0), inner(s, -0.815, 0)]; return [box(w, high, d).rotateY(Math.atan2(on[0] - at[0], on[2] - at[2])), [at[0], -DROP + high / 2, at[2]]]; };
    pile.put(S.bronze, ...upright(0.075, 0.04));
    for (let v = 0.12; v < high; v += 0.3) { const [at, on] = [inner(s, -0.735, 0), inner(s, -0.835, 0)]; pile.put(S.brass, lathe([[0.016, 0], [0.014, 0.009], [0, 0.013]], 8).rotateX(Math.PI / 2).rotateY(Math.atan2(on[0] - at[0], on[2] - at[2])), [at[0], -DROP + v, at[2]]); }
  }
  const flat = (v) => Array.from({ length: 13 }, (_, k) => { const p = inner(SHUT + ((LONG - 0.35 - SHUT) * k) / 12, -0.722, 0); return [p[0], -DROP + v, p[2]]; });
  pile.put(S.bronze, bent(flat(0.05), 0.045, 20, 6));
  pile.put(S.brass, bent(flat(0.11), 0.012, 20, 5));
}

///////////////
// The tree
///////////////

// The tree's shapes, and the bars its shadow is thrown by: six strands plaited into a trunk, each running down to
// a root and up into a limb, limbs that part and part again under the vault, and boughs over the hall that carry the lowest pods.
let kept = null;
function grown(plain) {
  if (kept) return kept;
  const tree = [], rods = [];
  const K = 6;
  const turn0 = [0.1, 1.2, 2.15, 3.2, 4.3, 5.3];
  const size = [1.05, 0.9, 1.1, 0.95, 1.08, 0.92];
  const flareAt = (y) => Math.exp(-(y + DROP) * 1.35);
  const rho = (y) => 0.262 + 0.36 * flareAt(y) + 0.07 * ease(-0.6, 0.9, y);
  const strand = (y) => 0.158 + 0.17 * flareAt(y);
  const twist = (k, y) => turn0[k] + 0.42 * (y - 0.6) + 0.12 * Math.sin(y * 1.3 + k * 2);
  const mid = (y) => [TX + 0.07 * Math.sin(y * 0.9 + 0.5) * ease(-5, -3, y), TZ + 0.06 * Math.sin(y * 1.2) * ease(-5, -3, y)];
  const on = (k, y, more = 0) => { const [cx, cz] = mid(y); const a = twist(k, y); return [cx + Math.sin(a) * (rho(y) + more), y, cz + Math.cos(a) * (rho(y) + more)]; };
  // The trunk.
  const [rows, across] = plain ? [38, 32] : [58, 46];
  tree.push({ geometry: woven(rows, across, (i, j) => {
    const y = -DROP - 0.04 + 5.94 * (i / rows);
    const a = (j / across) * TAU;
    const [cx, cz] = mid(y);
    let r = 0;
    for (let k = 0; k < K; k += 1) {
      const off = a - twist(k, y);
      const s = strand(y) * size[k] * (1 + 0.07 * Math.sin(y * 6.1 + k * 2.4) + 0.05 * Math.sin(y * 13 + k));
      const inside = s * s - (rho(y) * Math.sin(off)) ** 2;
      if (Math.cos(off) > 0 && inside > 0) r += (rho(y) * Math.cos(off) + Math.sqrt(inside)) ** 16;
    }
    const full = rho(y) + strand(y);
    r = Math.max(r ** (1 / 16), rho(y) * 0.72);
    const fold = Math.min(1, Math.max(0, (full - r) / (full * 0.27)));
    r *= 1 + 0.018 * Math.sin(a * 9 + y * 5) + 0.014 * Math.sin(a * 5 - y * 11);
    if (y > 0.55) r *= Math.sqrt(Math.max(0.02, 1 - ((y - 0.55) / 0.5) ** 2));
    return { p: [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r], uv: [(j / across) * 3 * BONE, y], dim: 1.05 - 0.42 * fold, more: [fold ** 1.3 * (1 - 0.45 * flareAt(y)), y + DROP] };
  }, true) });
  const put = (points, r0, r1, segs, sides, seed, how = {}) => {
    tree.push({ geometry: bough(points, r0, r1, segs, sides, seed, how) });
    return Array.isArray(points) ? curved(points) : points;
  };
  const shade = (curve, r0, r1, n) => { for (let i = 0; i < n; i += 1) rods.push(bar(curve.getPointAt(i / n).toArray(), curve.getPointAt((i + 1) / n).toArray(), r0 + (r1 - r0) * ((i + 0.5) / n))); };
  // Where a limb may go: off the walls and the vault, and over the heads of those on the gallery.
  const within = ([x, y, z]) => {
    const a = Math.min(5.25, Math.max(-3.25, x)), d = Math.min(4.78, Math.max(0.74, -z));
    const over = d < EDGE.front + 0.45 || a < -0.95 ? 2.42 : -9;
    return [a, Math.max(over, Math.min(vaultY(a, d) - 0.16, y)), -d];
  };
  // The six limbs.
  const REACH = [[-2.6, 4.75], [-1.5, 4.95], [3.0, 4.7], [3.9, 4.9], [2.5, 4.8], [-0.4, 5.0]];
  const all = [];
  for (let k = 0; k < K; k += 1) {
    const a = twist(k, 0.7);
    const [sx, sz] = [Math.sin(a), Math.cos(a)];
    const reach = Math.min(sx > 0 ? 4.0 / Math.max(sx, 0.05) : 4.2 / Math.max(-sx, 0.05), sz > 0 ? 2.5 / Math.max(sz, 0.05) : 1.35 / Math.max(-sz, 0.05), 3.9);
    const out = (r, y, w = 0) => within([TX + Math.sin(a + w) * r, y, TZ + Math.cos(a + w) * r]);
    const lift = 0.35 * scatter(k * 3.3);
    const r0 = strand(0.2) * size[k] * 1.08;
    const points = [on(k, -0.25, -0.02), on(k, 0.35), out(0.42, 1.05), out(Math.max(0.6, reach * 0.3), 2.0 + lift, 0.08), out(reach * 0.56, 2.95 + lift, -0.05), out(reach * 0.8, 3.75 + lift, 0.1), out(reach, 4.7 + lift * 0.6, -0.04)];
    const curve = put(points, r0, 0.035, plain ? 12 : 34, plain ? 7 : 15, k * 2.3, { run: 4.75, fold: 0.2 });
    shade(curve, r0, 0.035, 6);
    all.push({ curve, r0, r1: 0.035 });
    // What parts from it.
    const next = rand(k * 17 + 3);
    for (const u of [0.42, 0.58, 0.72, 0.86]) {
      const from = curve.getPointAt(u), way = curve.getTangentAt(u);
      const side = k * 1.9 + u * 21;
      const long = (1.25 - u * 0.7) * next(0.8, 1.25);
      const dir = [way.x * 0.6 + Math.sin(side) * 0.85, 0.45 + next(0, 0.5), way.z * 0.6 + Math.cos(side) * 0.85];
      const at = (t, w) => within([from.x + dir[0] * long * t + w * dir[2] * 0.13, from.y + dir[1] * long * t * (0.6 + 0.4 * t), from.z + dir[2] * long * t - w * dir[0] * 0.13]);
      const r = (r0 + (0.035 - r0) * u ** 0.85) * 0.62;
      const child = put([from.toArray(), at(0.35, 0.5), at(0.7, -0.4), at(1, 0.3)], r, 0.012, 5, 5, k * 5 + u * 9, { run: 4.75 + u * 4, fold: 0.13 });
      rods.push(bar(from.toArray(), child.getPointAt(1).toArray(), r * 0.6));
      all.push({ curve: child, r0: r, r1: 0.012 });
      // Twigs, a bud of light on each.
      for (let i = 0; i < 2; i += 1) {
        const root = child.getPointAt(0.55 + 0.45 * i);
        const [b, l] = [next(0, TAU), next(0.16, 0.42)];
        const tip = within([root.x + Math.sin(b) * l, root.y + next(-0.05, 0.3), root.z + Math.cos(b) * l]);
        tree.push({ geometry: bough([root.toArray(), [(root.x + tip[0]) / 2 + 0.03, root.y + (tip[1] - root.y) * 0.3, (root.z + tip[2]) / 2], tip], 0.011, 0.004, 2, 3, i, { fold: 0, run: 8, sap: 0.5 }) });
        const bud = new THREE.OctahedronGeometry(next(0.012, 0.026), 0).scale(1, 1.5, 1).translate(...tip);
        bud.setAttribute('more', new THREE.Float32BufferAttribute(Array.from({ length: bud.attributes.position.count }, () => [0.95, 9 + l * 4]).flat(), 2));
        tree.push({ geometry: bud, buds: true });
      }
    }
  }
  // Boughs over the hall.
  for (const [k, y, points] of [
    [5, -1.9, [[0.55, -1.45, -3.3], [-0.05, -0.72, -3.12], [-0.55, -0.42, -3.1]]], [4, -3.0, [[0.6, -2.55, -4.0], [-0.1, -1.75, -4.6], [-0.75, -1.45, -4.78]]],
    [1, -2.6, [[1.75, -2.2, -3.2], [2.3, -1.45, -2.9], [2.75, -1.2, -2.7]]], [2, -2.7, [[1.7, -2.3, -4.1], [2.4, -1.5, -4.8], [2.95, -1.35, -5.15]]], [2, -1.3, [[1.65, -0.75, -3.95], [2.2, -0.05, -4.3], [2.5, 0.12, -4.4]]],
  ]) {
    const curve = put([on(k, y - 0.75, -0.1), on(k, y - 0.2, 0), ...points], 0.13, 0.014, 10, 6, k + y, { run: y + DROP, flare: -0.4 });
    shade(curve, 0.1, 0.03, 3);
    all.push({ curve, r0: 0.12, r1: 0.026, low: true });
  }
  // The roots, out over the floor and into it.
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * TAU + 0.25 * scatter(k * 3) + 0.1;
    const long = 1.5 + 0.4 * scatter(k * 4.7);
    const root = (r, y, w) => [TX + Math.sin(a + w) * r, -DROP + y, TZ + Math.cos(a + w) * r];
    const w = 0.35 * (scatter(k * 7.1) - 0.5);
    put([root(0.1, 2.3, -0.4), root(0.3, 1.35, -0.2), root(0.58, 0.68, 0), root(1.0, 0.24, w * 0.7), root(1.34, 0.07, w), root(long, -0.05, w * 1.8)], 0.17, 0.05, 9, 7, k * 1.9, { run: 0, fold: 0.16, flare: -0.75 });
  }
  // The cords the pods hang by, each from the nearest bough over it.
  for (const [i, [x, y, d, high, , , stands]] of PODS.entries()) {
    if (stands) continue;
    const top = y + high * 0.56;
    let best = null;
    for (const { curve, r0, r1 } of all) for (let u = 0.2; u <= 1.001; u += 0.05) {
      const p = curve.getPointAt(Math.min(1, u));
      const up = p.y - top;
      if (up < 0.1) continue;
      const cost = Math.hypot(p.x - x, p.z + d) * 2.2 + up * 0.6;
      if (!best || cost < best.cost) best = { cost, p, r: r0 + (r1 - r0) * u };
    }
    const { p } = best;
    const drop = p.y - top;
    put([[p.x, p.y, p.z], [p.x + (x - p.x) * 0.5, p.y - drop * 0.12 + 0.03, p.z + (-d - p.z) * 0.5], [x + (p.x - x) * 0.06, top + drop * 0.55, -d + (p.z + d) * 0.06], [x, top, -d]], Math.min(0.026, best.r), 0.011, 5, 4, i, { fold: 0.1, run: 7 });
  }
  kept = { tree, rods };
  return kept;
}

///////////////
// The pods
///////////////

// The outline of a pod one metre tall about its middle: an egg, two half ellipsoids that meet at its widest,
// FULL out and at WIDEST, the lower `below` deep and the upper drawn out to `above`. Its glass is worked out from
// these in every dot of the picture, so its edge is a true curve however near one stands.
const FULL = 0.327, WIDEST = -0.09, HALVES = { below: 0.41, above: 0.56 };
const eggR = (y) => FULL * Math.sqrt(Math.max(0, 1 - ((y - WIDEST) / (y < WIDEST ? HALVES.below : HALVES.above)) ** 2));
const DROPLET = [-0.47, -0.42, -0.345, -0.26, -0.17, -0.09, 0, 0.055, 0.13, 0.21, 0.29, 0.36, 0.42, 0.45].map((y) => [eggR(y), y]);
const MADE = 'float madeTo(float own, float t) { return 0.062 + 0.062 * sin(t * (0.16 + 0.02 * mod(own, 5.0)) + own * 2.4); }';

function podsOf(ctx, { S, F, pile, work, plain }) {
  // What is in them: joined into one, each turning about its own pod's middle, solid up to where it has been
  // built, its edge there white hot; and round that edge the ring of light that lays it.
  const heap = { position: [], normal: [], tint: [], heart: [], own: [] };
  const lay = new THREE.Object3D(), p = new THREE.Vector3(), n = new THREE.Vector3(), turnBy = new THREE.Matrix3(), ink = new THREE.Color();
  podRooms(ctx.room, work.time, PODS.flatMap(([x, y, d, high, what, color, up], own) => (what in ROOM ? [{ at: [x, y, -d], high, own, room: ROOM[what], color, up }] : [])), DROPLET, FULL, WIDEST);
  PODS.forEach(([x, y, d, high, what, , stands], own) => {
    if (what in ROOM) return;
    const size = high * 2.05;
    const bit = (color, geometry, at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1], glow = 0, laid = 0) => {
      lay.position.set(...at);
      lay.rotation.set(...turn);
      lay.scale.set(...scale);
      lay.updateMatrix();
      turnBy.getNormalMatrix(lay.matrix);
      ink.set(color);
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      for (let i = 0; i < flat.attributes.position.count; i += 1) {
        p.fromBufferAttribute(flat.attributes.position, i).applyMatrix4(lay.matrix);
        n.fromBufferAttribute(flat.attributes.normal, i).applyMatrix3(turnBy).normalize();
        heap.position.push(p.x, p.y, p.z);
        heap.normal.push(n.x, n.y, n.z);
        heap.tint.push(ink.r, ink.g, ink.b, glow);
        heap.heart.push(x, y - high * 0.05 * (stands ?? 1), -d, size);
        heap.own.push(own + (laid ? 100 : 0));
      }
    };
    made(what, bit, own);
    bit('#CFFFE8', new THREE.RingGeometry(0.1, 0.107, 16, 1).rotateX(Math.PI / 2), [0, 0, 0], [0, 0, 0], [1, 1, 1], 3.2, 1);
  });
  const inside = new THREE.BufferGeometry();
  for (const [name, wide] of [['position', 3], ['normal', 3], ['tint', 4], ['heart', 4], ['own', 1]]) inside.setAttribute(name, new THREE.Float32BufferAttribute(heap[name], wide));
  const growing = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...work.shared },
    vertexShader: `attribute vec4 tint; attribute vec4 heart; attribute float own; uniform float time; varying vec4 vTint; varying vec3 vN; varying vec3 vP; varying float vUp; varying float vOwn; varying vec3 vHeart;
      ${MADE}
      void main() {
        float laid = step(99.0, own), id = own - laid * 100.0;
        float a = time * (0.12 + 0.04 * mod(id, 3.0)) * (mod(id, 2.0) > 0.5 ? 1.0 : -1.0) + id * 1.3;
        mat3 turn = mat3(cos(a), 0.0, -sin(a), 0.0, 1.0, 0.0, sin(a), 0.0, cos(a));
        vec3 p = position;
        if (laid > 0.5) p.y += madeTo(id, time);
        vUp = p.y - laid * 9.0; vOwn = id; vTint = tint; vN = turn * normal; vP = heart.xyz + turn * p * heart.w; vHeart = heart.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: `uniform float time; uniform mat4 toRoom; varying vec4 vTint; varying vec3 vN; varying vec3 vP; varying float vUp; varying float vOwn; varying vec3 vHeart;
      ${MADE}
      void main() {
        float ragged = 0.005 * sin(vP.x * 150.0 + vOwn) * sin(vP.z * 130.0) + 0.0025 * sin(vP.x * 410.0 + vP.z * 370.0);
        float left = madeTo(vOwn, time) + ragged - vUp;
        if (left < 0.0) discard;
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 eye = normalize((toRoom * vec4(cameraPosition, 1.0)).xyz - vP);
        vec3 a = normalize(vec3(0.5, 0.75, 0.45));
        float glint = pow(max(dot(n, normalize(a + eye)), 0.0), 40.0);
        float hot = smoothstep(0.02, 0.0, left);
        vec3 got = vTint.rgb * (0.16 + 1.0 * max(dot(n, a), 0.0) + 0.45 * max(dot(n, vec3(-0.6, -0.3, 0.5)), 0.0) + vTint.a) + vec3(1.0, 0.86, 0.62) * glint * 0.5;
        got += vTint.rgb * vec3(0.5, 1.0, 0.8) * 1.4 * smoothstep(0.05, 0.0, left);
        got += vec3(0.7, 1.0, 0.86) * 2.4 * hot;
        gl_FragColor = vec4(got, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const things = new THREE.Mesh(inside, growing);
  things.frustumCulled = false;
  ctx.room.add(things);

  // The glass, a hand's breadth thick: see-through in the middle, gathering colour where one looks along the wall
  // of it, a bright line where the inner face turns away, seeds of air in it, and the room's lamps on its skin.
  const glass = new THREE.ShaderMaterial({
    uniforms: { ...work.shared },
    transparent: true, premultipliedAlpha: true, depthWrite: false,
    vertexShader: 'attribute float own; attribute vec3 tint; attribute vec4 heart; uniform mat4 toRoom; varying vec4 vHeart; varying vec3 vP; varying vec3 vN; varying vec2 vPer; varying float vOwn; varying vec3 vTint; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vP = (toRoom * at).xyz; vN = mat3(toRoom * modelMatrix) * normal; vPer = uv; vOwn = own; vTint = tint; vHeart = heart; gl_Position = projectionMatrix * viewMatrix * at; }',
    fragmentShader: `uniform float time; uniform float breath; uniform mat4 toRoom; uniform vec3 keyAt[4]; uniform vec3 keyTint[4]; varying vec4 vHeart; varying vec3 vP; varying vec3 vN; varying vec2 vPer; varying float vOwn; varying vec3 vTint;
      // Where a look from o along d meets an ellipsoid of half sizes k about 0: how far, how near its middle it passes (1 at its edge), and how high it is at its nearest.
      vec3 meets(vec3 o, vec3 d, vec3 k) { vec3 p = o / k, q = d / k; float a = dot(q, q), b = dot(p, q); float by2 = dot(p, p) - b * b / a; return vec3((-b - sqrt(max(0.0, a * (1.0 - by2)))) / a, by2, o.y - d.y * b / a); }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 n = normalize(vN), at = vP, eye = (toRoom * vec4(cameraPosition, 1.0)).xyz;
        vec3 e = normalize(eye - vP);
        vec2 per = vPer;
        float whole = 1.0;
        if (vHeart.w != 0.0) {                       // a whole pod: the egg itself, not the plain shape it is drawn on
          float size = abs(vHeart.w), up = sign(vHeart.w);
          vec3 o = (eye - vHeart.xyz) / size, d = -e;
          o.y = o.y * up + ${(-WIDEST).toFixed(3)}; d.y *= up;
          vec3 ka = vec3(${FULL}, ${HALVES.below}, ${FULL}), kb = vec3(${FULL}, ${HALVES.above}, ${FULL});
          vec3 a = meets(o, d, ka), b = meets(o, d, kb);
          bool lower = a.y < 1.0 && o.y + d.y * a.x <= 0.0;
          if (!lower && !(b.y < 1.0 && o.y + d.y * b.x >= 0.0)) lower = a.z <= 0.0;
          vec3 hit = lower ? a : b, k = lower ? ka : kb;
          float by = sqrt(max(hit.y, 0.0));
          whole = 1.0 - smoothstep(1.0 - 1.6 * fwidth(by), 1.0, by);
          if (whole <= 0.0) discard;
          vec3 p = o + d * hit.x;
          n = normalize(p / (k * k)); n.y *= up;
          at = eye - e * hit.x * size;
          per = vec2(atan(p.x, p.z) / 6.2832, (p.y + 0.41) / 0.97);
        }
        n = normalize(n + 0.03 * vec3(sin(at.y * 31.0 + vOwn), sin(at.x * 27.0), sin(at.z * 29.0 + at.y * 13.0)));
        float f = abs(dot(n, e));
        float h2 = 1.0 - f * f;
        float wall = f - sqrt(max(0.0, 0.74 - h2));
        float thick = smoothstep(0.12, 0.5, wall);
        float lip = smoothstep(0.7, 0.735, h2) * smoothstep(0.80, 0.745, h2);
        float edge = pow(1.0 - f, 4.0);
        float low = smoothstep(0.62, 0.02, per.y);
        float crown = smoothstep(0.82, 1.0, per.y);
        float bowl = step(99.0, vOwn);
        float beat = breath * (0.86 + 0.14 * sin(time * (0.7 + 0.11 * mod(vOwn, 5.0)) + vOwn * 2.1));
        vec3 hue = vTint;
        vec3 pale = mix(hue, vec3(0.96, 0.98, 1.0), 0.45);
        vec3 got = hue * (0.34 + 0.62 * thick + 0.28 * low * (0.4 + thick) + 0.3 * crown) * beat + pale * (lip * 0.75 + edge * 0.5) * beat;
        vec2 seeds = vec2(per.x * 26.0, per.y * 15.0), spot = floor(seeds);
        vec2 off = fract(seeds) - 0.5 - 0.5 * (vec2(hash(spot + vOwn), hash(spot + 7.0 + vOwn)) - 0.5);
        float r = length(off), big = 0.05 + 0.13 * hash(spot + 3.0);
        float seed = step(0.78, hash(spot + 11.0 + vOwn)) * smoothstep(big, big * 0.75, r) * smoothstep(big * 0.35, big, r);
        got += pale * seed * 0.5;
        vec3 back = reflect(-e, n);
        float seen = 0.04 + 0.96 * pow(1.0 - f, 5.0);
        float shine = 0.0;
        for (int i = 0; i < 2; i++) {
          vec3 way = normalize(keyAt[i] - at);
          vec3 off3 = back - way * dot(back, way);
          float pane = step(0.0, dot(back, way)) * smoothstep(0.17, 0.05, length(off3 * vec3(1.0, 0.7, 1.0)));
          got += keyTint[i] * 0.2 * pane * (0.5 + 3.0 * seen);
          shine += pane * 0.4;
        }
        got += mix(vec3(0.02, 0.04, 0.10), vec3(0.16, 0.24, 0.42), smoothstep(-0.3, 0.8, back.y)) * seen * 1.6;
        float hold = clamp(0.05 + 0.42 * thick + 0.3 * lip + 0.35 * edge + 0.12 * low + shine * 0.5 + 0.5 * crown, 0.0, 0.94);
        gl_FragColor = vec4(got, hold) * (1.0 - 0.55 * bowl) * whole;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const skins_ = { position: [], normal: [], uv: [], own: [], tint: [], heart: [], index: [] };
  const blow = (geometry, matrix, own, color, heart = [0, 0, 0, 0]) => {
    const base = skins_.own.length;
    turnBy.getNormalMatrix(matrix);
    ink.set(color);
    const { position, normal, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      p.fromBufferAttribute(position, i).applyMatrix4(matrix);
      n.fromBufferAttribute(normal, i).applyMatrix3(turnBy).normalize();
      skins_.position.push(p.x, p.y, p.z);
      skins_.normal.push(n.x, n.y, n.z);
      skins_.uv.push(uv.getX(i), uv.getY(i));
      skins_.own.push(own);
      skins_.tint.push(ink.r, ink.g, ink.b);
      skins_.heart.push(...heart);
    }
    for (let i = 0; i < geometry.index.count; i += 1) skins_.index.push(base + geometry.index.getX(i));
  };
  // The plain shape a pod's glass is drawn on, a little outside the egg all round.
  const hull = lathe([[0, -0.545], [0.17, -0.52], [0.3, -0.4], [0.37, -0.2], [0.37, 0.0], [0.32, 0.19], [0.2, 0.41], [0.13, 0.5]], 10);
  PODS.forEach(([x, y, d, high, , color, stands = 1], own) => {
    const at = [x, y, -d], over = [stands < 0 ? Math.PI : 0, own, 0];
    lay.position.set(...at);
    lay.rotation.set(...over);
    lay.scale.setScalar(high);
    lay.updateMatrix();
    blow(hull, lay.matrix, own, color, [x, y, -d, high * stands]);
    // Its cap, turned brass, and the claws that hold it; each a little different.
    pile.put(S.brass, lathe([[0.018, 0.62], [0.034, 0.56], [0.058, 0.54], [0.122, 0.468], [0.136, 0.425]], 12), at, over, high);
    for (let k = 0; k < 3; k += 1) {
      const long = [0.02, -0.08, 0.1][(own + k) % 3];
      const line = [0.44, 0.3, long + (0.3 - long) * 0.5, long].map((up) => [eggR(up) + 0.011, up, 0]);
      lay.rotation.set(0, (k * TAU) / 3, 0);
      const claw = bent(line, 0.0095, 3, 3).rotateY((k * TAU) / 3);
      pile.put(S.brass, claw, at, over, high);
    }
  });
  return {
    done(lids) {
      for (const { geometry, matrix, color } of lids) blow(geometry, matrix, 103, color);
      const made_ = new THREE.BufferGeometry();
      for (const [name, wide] of [['position', 3], ['normal', 3], ['uv', 2], ['own', 1], ['tint', 3], ['heart', 4]]) made_.setAttribute(name, new THREE.Float32BufferAttribute(skins_[name], wide));
      made_.setIndex(skins_.index);
      const mesh = new THREE.Mesh(made_, glass);
      mesh.renderOrder = 3;
      ctx.room.add(mesh);
    },
  };
}

// The things in the pods, each about 20 cm tall round its own middle. bit(color, geometry, at, turn, size, glow).
function made(what, bit, own) {
  const [gold, pale, stone, wood] = ['#D8A44A', '#E8DEC8', '#D2BC98', '#8A4E26'];
  if (what === 'box') {
    const blue = '#0B3FC4';
    bit(blue, box(0.094, 0.17, 0.094), [0, -0.012, 0]);
    for (const [w, h, y] of [[0.116, 0.012, -0.1], [0.108, 0.018, 0.08], [0.09, 0.012, 0.094], [0.07, 0.01, 0.104]]) bit(blue, box(w, h, w), [0, y, 0]);
    bit('#FFF4D0', rod(0.007, 0.018, 8), [0, 0.116, 0], [0, 0, 0], [1, 1, 1], 2);
    for (let k = 0; k < 4; k += 1) {
      const a = (k * Math.PI) / 2;
      const on = (s, out) => [Math.sin(a) * out + Math.cos(a) * s, Math.cos(a) * out - Math.sin(a) * s];
      for (const s of [-0.047, 0]) { const [x, z] = on(s, 0.047); bit(blue, open(0.009, 0.17, 0.009), [x, -0.012, z], [0, a, 0]); }
      { const [x, z] = on(0, 0.053); bit('#0A0A12', open(0.08, 0.012, 0.003), [x, 0.08, z], [0, a, 0], [1, 1, 1], 0); bit('#FFFFFF', new THREE.PlaneGeometry(0.06, 0.004), [x * 1.05, 0.08, z * 1.05], [0, a, 0], [1, 1, 1], 1); }
      for (const s of [-0.0235, 0.0235]) for (let r = 0; r < 4; r += 1) { const [x, z] = on(s, 0.0475); bit(r === 3 ? '#FFF0C8' : '#07277E', new THREE.PlaneGeometry(0.031, 0.031), [x * 1.02, -0.074 + r * 0.04, z * 1.02], [0, a, 0], [1, 1, 1], r === 3 ? 1.2 : 0); }
    }
  } else if (what === 'key') {
    bit(gold, hoop(0.036, 0.009, 5, 14), [0, 0.06, 0]);
    bit(gold, rod(0.009, 0.13, 10), [0, -0.035, 0]);
    for (const [x, y, w] of [[0.02, -0.088, 0.036], [0.015, -0.062, 0.026]]) bit(gold, box(w, 0.014, 0.008), [x, y, 0]);
    bit(gold, rod(0.016, 0.012, 12), [0, 0.018, 0]);
  } else if (what === 'cog') {
    bit(gold, gear(0.09, 14, 0.018, 5));
  } else if (what === 'watch') {
    bit(gold, lathe([[0, -0.016], [0.062, -0.014], [0.075, 0], [0.062, 0.014], [0, 0.016]], 18).rotateX(Math.PI / 2), [0, -0.012, 0]);
    for (const z of [-1, 1]) { bit('#FFE0A0', new THREE.RingGeometry(0.046, 0.053, 18, 1), [0, -0.012, z * 0.017]); for (let k = 0; k < 5; k += 1) bit('#7A4A18', new THREE.RingGeometry(0.0085, 0.0135, 7, 1), [Math.sin(k * 1.26) * 0.028, -0.012 + Math.cos(k * 1.26) * 0.028, z * 0.017]); }
    bit(gold, rod(0.01, 0.02, 10), [0, 0.07, 0]);
    bit(gold, hoop(0.018, 0.004, 5, 14), [0, 0.094, 0]);
  } else if (what === 'sonic') {
    bit('#B8BCC0', lathe([[0, -0.1], [0.013, -0.098], [0.014, -0.02], [0.018, -0.012], [0.018, 0.03], [0.012, 0.036], [0.012, 0.066], [0.017, 0.07], [0.017, 0.084]], 9), [0, 0, 0], [0, 0, 0.2]);
    bit(pale, rod(0.0148, 0.05, 9, true), [0.011, -0.055, 0], [0, 0, 0.2]);
    bit('#4AA8FF', new THREE.SphereGeometry(0.014, 10, 6), [-0.018, 0.09, 0], [0, 0, 0], [1, 1, 1], 2);
  } else if (what === 'banana') {
    const line = curved([[-0.05, 0.075, 0], [-0.012, 0.03, 0], [0.004, -0.02, 0], [-0.022, -0.085, 0]]);
    const peel = new THREE.TubeGeometry(line, 10, 0.024, 6, false);
    const q = peel.attributes.position;
    for (let i = 0; i <= 10; i += 1) {
      const mid = line.getPointAt(i / 10);
      const k = 0.2 + 0.85 * Math.sin(Math.PI * (0.06 + 0.88 * (i / 10))) ** 0.6;
      for (let j = 0; j <= 6; j += 1) { const m = i * 7 + j; q.setXYZ(m, mid.x + (q.getX(m) - mid.x) * k, mid.y + (q.getY(m) - mid.y) * k, q.getZ(m) * k); }
    }
    peel.computeVertexNormals();
    bit('#F2C82C', peel, [0.02, 0, 0]);
    bit('#5A3A14', rod(0.005, 0.02, 6), [-0.034, 0.082, 0], [0, 0, 0.9]);
  } else {
    // A shoot of the ship's own coral, new grown.
    for (const [points, r] of [[[[0, -0.1, 0], [0.012, -0.03, 0.01], [-0.008, 0.03, 0], [0.01, 0.1, 0.01]], 0.02], [[[0.006, -0.03, 0], [0.04, 0.0, 0.01], [0.055, 0.06, 0.02]], 0.012], [[[0, 0.0, 0], [-0.035, 0.03, -0.01], [-0.045, 0.085, 0]], 0.011]]) bit('#E8CCA4', bough(points, r, r * 0.35, 8, 6, own), [0, 0, 0]);
  }
}

///////////////
// The walls' fittings
///////////////

// Where the roundels stand: their middles, which way they look, how wide, and whether lit. In drifts, large and small.
function roundels() {
  const out = [];
  const on = (n, p, r, k) => out.push({ n, p, r, on: scatter(k * 5.1 + 2) > 0.2 });
  let k = 0;
  // The gallery's left wall, either side of its rib.
  for (const [d, y, r] of [[1.35, 1.2, 0.27], [1.95, 1.62, 0.2], [1.2, 1.95, 0.2], [1.72, 2.25, 0.27], [3.75, 1.72, 0.27], [3.25, 2.22, 0.27]]) on([1, 0, 0], [UPPER.x[0] + 0.004, y, -d], r, k += 1);
  // The wall behind the crown, off to the dial's left, and high to its right.
  for (const [x, y, r] of [[-1.85, 1.35, 0.27], [-2.6, 1.7, 0.2], [-2.45, 2.45, 0.27], [3.95, 1.2, 0.2], [4.6, 1.75, 0.27], [4.0, 2.35, 0.27]]) on([0, 0, 1], [x, y, -UPPER.d[1] + 0.004], r, k += 1);
  // The hall's left wall and either side of the engine.
  for (const [d, y, r] of [[6.05, -3.5, 0.27], [6.75, -3.1, 0.2], [6.2, -2.65, 0.2], [6.85, -2.3, 0.27], [8.4, -3.2, 0.27]]) on([1, 0, 0], [LOWER.x[0] + 0.004, y, -d], r, k += 1);
  for (const [x, y, r] of [[-0.6, -3.4, 0.27], [0.1, -2.95, 0.2], [1.2, -3.1, 0.27], [1.7, -2.6, 0.17]]) on([0, 0, -1], [x, y, -LOWER.d[0] - 0.006], r, k += 1);
  // The hall's right wall, behind the stair's foot and before it, and the shaft's over the stair.
  for (const [d, y, r] of [[1.35, -3.35, 0.31], [1.98, -3.0, 0.17], [1.5, -2.72, 0.17], [7.6, -2.6, 0.27], [8.2, -3.1, 0.2]]) on([-1, 0, 0], [LOWER.x[1] - 0.004, y, -d], r, k += 1);
  for (const [d, y, r] of [[3.75, 1.5, 0.31], [4.35, 1.95, 0.17], [3.6, 2.1, 0.17]]) on([-1, 0, 0], [UPPER.x[1] - 0.004, y, -d], r, k += 1);
  for (const [x, y, r] of [[1.55, 2.7, 0.31], [2.05, 3.05, 0.17], [2.1, 2.42, 0.17], [3.7, 1.75, 0.27], [-3.2, 3.0, 0.2]]) on([0, 0, -1], [x, y, -UPPER.d[0] - 0.004], r, k += 1);
  // In the vault, between its ribs, looking down its own slope.
  const [cx, cd] = [1.05, 2.8];
  [[-0.95, 1.05, 0.62, 0.27], [-2.1, 1.55, 0.8, 0.17], [-2.0, 3.6, 0.72, 0.2], [0.2, 4.4, 0.7, 0.27], [2.4, 4.3, 0.7, 0.17], [4.2, 3.9, 0.7, 0.27], [3.9, 2.4, 0.72, 0.17], [3.4, 1.1, 0.72, 0.27], [0.85, 1.0, 0.76, 0.2]].forEach(([x, d, , r]) => {
    const e = 0.02, n = V([(vaultY(x + e, d) - vaultY(x - e, d)) / (2 * e), -1, -(vaultY(x, d + e) - vaultY(x, d - e)) / (2 * e)]).normalize();
    on([n.x, n.y, n.z], [x, vaultY(x, d) - 0.05, -d], r, k += 1);
    out.at(-1).face = [Math.atan2(-n.y, n.z), Math.asin(n.x), 0];
  });
  return out;
}
// The walls to be plated, each from its lower left corner as it is faced, "clear" where something else stands on it
// and "near" how far up it anybody can look closely.
function wallsOf() {
  const [x0, x1] = UPPER.x, [d0, d1] = UPPER.d, [lx0, lx1] = LOWER.x, [ld0, ld1] = LOWER.d;
  const [low, high, y] = [LOWER.y, 6.55, Math.PI / 2];
  const g = -DROP;
  return [
    { from: [x0, 0, -d0], turn: [0, y], wide: d1 - d0, high, near: [0, 2.7], seed: 1 },
    { from: [x0, low, -d1], turn: [0, 0], wide: x1 - x0, high: high - low, near: [0.3, 3.3], seed: 2, clear: [{ at: [EYE[0] - x0, EYE[1] - low], r: 1.62 }] },
    { from: [x1, low, -d1], turn: [0, -y], wide: d1 - d0, high: high - low, near: [0, 2.7], shallow: true, seed: 3 },
    { from: [x1, low, -d0], turn: [0, Math.PI], wide: x1 + 0.62, high: high - low, near: [0, 3.2], shallow: true, seed: 4, clear: [{ u0: x1 - 0.62, u1: x1 + 9, v0: -1, v1: 2.32 - low }] },
    { from: [-0.62, 0, -d0], turn: [0, Math.PI], wide: -0.62 - x0, high, near: [0, 2.7], shallow: true, seed: 5, clear: [{ u0: 1.0, u1: 2.46, v0: 1.0, v1: 2.3 }] },
    { from: [0.62, 2.32, -d0], turn: [0, Math.PI], wide: 1.24, high: high - 2.32, near: [0, 1.4], shallow: true, seed: 6 },
    { from: [lx0, g, -ld0], turn: [0, y], wide: ld1 - ld0, high: DROP + low, near: [0, 2.6], seed: 7, clear: [{ u0: 2.36, u1: 4.34, v0: 1.1, v1: 2.4 }] },
    { from: [lx0, g, -ld1], turn: [0, 0], wide: lx1 - lx0, high: DROP + low, near: [9, 0], seed: 8 },
    { from: [lx1, g, -ld1], turn: [0, -y], wide: ld1 - ld0, high: DROP + low, near: [0, 2.6], seed: 9 },
    { from: [lx1, g, -ld0 - 0.001], turn: [0, Math.PI], wide: lx1 - lx0, high: DROP + low, near: [0, 2.6], seed: 10, clear: [{ u0: 2.1, u1: 3.8, v0: 1.05, v1: 2.6 }] },
    // Overhead in the hall, and under the gallery and its bay.
    { from: [x0, -0.28, -d1], turn: [y, 0], wide: EDGE.left - x0, high: d1 - EDGE.front, near: [9, 0], seed: 13 },
    { from: [EDGE.left, -0.28, -d1], turn: [y, 0], wide: EDGE.bay[0] - EDGE.left, high: d1 - EDGE.bay[1], near: [9, 0], seed: 14 },
    { from: [lx0, low, -ld1], turn: [y, 0], wide: lx1 - lx0, high: ld1 - d1, near: [9, 0], seed: 11 },
    { from: [x0, -0.28, -EDGE.front], turn: [y, 0], wide: EDGE.right - x0, high: EDGE.front - d0, near: [9, 0], seed: 12, clear: [{ at: [-2.4 - x0, EDGE.front - 1.6], r: 0.02 }, { at: [0 - x0, EDGE.front - 1.4], r: 0.02 }] },
  ];
}

// The great dial on the wall behind the crown: a wheel of teeth, a ring of writing that turns against it, and the
// light behind them. It turns with whatever is being built.
function dialOf(ctx, { S, F, pile, work, moving }) {
  const z = -UPPER.d[1];
  const at = (out) => [EYE[0], EYE[1], z + out];
  pile.put({ in: F.print, glow: 0.2, rough: 0.5, color: '#46609A' }, cell(new THREE.CircleGeometry(1.72, 40), 1), at(0.02));
  for (const [r, t, out, style] of [[1.78, 0.085, 0.06, S.bronze], [1.68, 0.03, 0.12, S.brass]]) pile.put(style, hoop(r, t, out === 0.06 ? 5 : 3, 40), at(out));

  const turning = (build_, speed, out) => {
    const group = new THREE.Group();
    group.position.set(...at(out));
    ctx.room.add(group);
    const own = work.pile(group);
    build_(own);
    own.done();
    moving.push((t) => { group.rotation.z = t * speed; });
  };
  // What carries it: an arbor from the wall, both wheels on it by their spokes.
  pile.put(S.bronze, rod(0.055, 0.24, 12).rotateX(Math.PI / 2), at(0.12));
  pile.put(S.brass, lathe([[0.13, 0], [0.13, 0.02], [0.06, 0.05]], 16).rotateX(Math.PI / 2), at(0.02));
  pile.put(S.brass, lathe([[0.075, 0], [0.08, 0.02], [0.05, 0.045], [0, 0.055]], 14).rotateX(Math.PI / 2), at(0.225));
  turning((own) => {
    for (let k = 0; k < 6; k += 1) { const a = ((k + 0.5) / 6) * TAU; own.put(S.bronze, box(0.035, 1.26, 0.025), [Math.sin(a) * 0.68, Math.cos(a) * 0.68, 0.03], [0, 0, -a]); }
    const teeth = 32;
    const shape = new THREE.Shape();
    for (let k = 0; k < teeth; k += 1) for (const [u, r] of [[0, 1.42], [0.3, 1.42], [0.4, 1.54], [0.7, 1.54]]) { const a = ((k + u) / teeth) * TAU; shape[k + u === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const hole = new THREE.Path();
    hole.absarc(0, 0, 1.27, 0, TAU, true);
    shape.holes.push(hole);
    own.put(S.bronze, faced(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false, curveSegments: 30 }), 0));
    for (let k = 0; k < 12; k += 1) { const a = (k / 12) * TAU; own.put(S.brass, open(0.045, 0.62, 0.035), [Math.sin(a) * 0.98, Math.cos(a) * 0.98, 0.03], [0, 0, -a]); }
  }, 0.05, 0.05);
  turning((own) => {
    own.put(S.brass, hoop(1.1, 0.032, 3, 36));
    own.put(S.brass, hoop(0.98, 0.014, 3, 26));
    own.put(S.brass, hoop(0.5, 0.03, 4, 24));
    for (let k = 0; k < 3; k += 1) { const a = (k / 3) * TAU; own.put(S.brass, box(0.026, 0.46, 0.018), [Math.sin(a) * 0.27, Math.cos(a) * 0.27, 0], [0, 0, -a]); }
    [[0.2, 0.2, 0.74], [1.35, 0.14, 0.8], [2.5, 0.23, 0.72], [3.9, 0.16, 0.8], [5.1, 0.2, 0.75]].forEach(([a, r, out], k) => {
      const [x, y] = [Math.sin(a) * out, Math.cos(a) * out];
      own.put(S.brass, hoop(r, 0.02, 3, 18), [x, y, 0]);
      own.put(S.copper, hoop(r * 0.55, 0.012, 3, 11), [x + r * 0.2, y, 0]);
      own.put(S.brass, new THREE.SphereGeometry(0.035, 6, 4), [x - r * 0.3, y + r * 0.2, 0.01]);
      own.put(S.brass, bent([[Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0], [Math.sin(a + 0.25) * 0.8, Math.cos(a + 0.25) * 0.8, 0], [Math.sin(a + 0.6 + k * 0.03) * 1.09, Math.cos(a + 0.6 + k * 0.03) * 1.09, 0]], 0.012, 6, 4));
    });
  }, -0.035, 0.2);
}

// The sap's organ, high on the right wall: pipes of brass with windows of glass in which the light climbs.
function organOf({ S, F, pile }) {
  const x = UPPER.x[1] - 0.1;
  const n = 7;
  for (let k = 0; k < n; k += 1) {
    const d = 0.98 + k * 0.25;
    const high = 2.0 + 1.35 * Math.sin((k / (n - 1)) * Math.PI) + 0.2 * scatter(k * 3);
    const low = 2.32 - 0.35 * Math.sin((k / (n - 1)) * Math.PI);
    const r = 0.062;
    pile.put(k % 3 ? S.brass : S.copper, lathe([[0.012, -0.18], [0.03, -0.14], [r, -0.02], [r, high * 0.3], [r + 0.012, high * 0.3 + 0.04], [r * 0.8, high * 0.3 + 0.05]], 8), [x, low, -d]);
    pile.put(k % 3 ? S.brass : S.copper, lathe([[r * 0.8, high * 0.72 - 0.05], [r + 0.012, high * 0.72 - 0.04], [r, high * 0.72], [r, high - 0.02], [r + 0.01, high], [0, high]], 8), [x, low, -d]);
    const glass = rod(r * 0.8, high * 0.42, 9, true);
    glass.setAttribute('more', new THREE.Float32BufferAttribute(Array.from({ length: glass.attributes.position.count }, (_, i) => [0.86, 1.7 * glass.attributes.position.getY(i) + k * 0.63]).flat(), 2));
    pile.put({ in: F.flow, color: '#5A3A1C', rough: 0.1, glow: 0.1 }, glass, [x, low + high * 0.51, -d]);
  }
  for (const y of [2.75, 3.95]) pile.put(S.bronze, box(0.05, 0.09, 2.0), [x + 0.06, y, -1.8]);
  // A pipe from its foot along the wall to the tree's side.
  pile.put(S.copper, bent([[x + 0.03, 2.05, -0.9], [x + 0.05, 1.86, -1.4], [x + 0.05, 1.8, -2.3], [x + 0.05, 1.9, -3.4], [x + 0.05, 2.6, -3.9], [x + 0.05, 4.6, -4.0], [x - 0.1, 5.6, -3.9]], 0.04, 20, 6));
}

// The engine across the hall's end: a furnace behind glass in a great ring of brass, wheels to its left, pistons to
// its right, and the pipes that carry what it makes up through the ceiling and under the floor to the roots.
function engineOf(ctx, { S, F, pile, work, moving }) {
  const [ex, ey, ez] = ENGINE;
  const Y = Math.PI / 2;
  const g = -DROP;
  const stand = (style) => ({ ...style, ground: g });
  pile.put(stand(S.bronze), box(5.6, 0.3, 1.25), [ex - 0.1, g + 0.15, -8.86]);
  pile.put(S.brass, box(5.64, 0.03, 1.29), [ex - 0.1, g + 0.3, -8.86]);
  pile.put(stand(S.wall), box(5.2, 1.5, 0.7), [ex - 0.1, g + 1.05, -9.1]);
  // The body: a drum lying toward the room, stepped and bolted, its glass in the middle.
  pile.put(S.iron, lathe([[1.5, -0.8], [1.5, -0.25], [1.42, -0.12], [1.42, 0.0], [1.3, 0.06], [1.12, 0.06]], 36).rotateX(Y), [ex, ey, ez]);
  pile.put(S.brass, lathe([[1.12, 0.0], [1.12, 0.1], [1.05, 0.16], [0.96, 0.16], [0.84, 0.02]], 36).rotateX(Y), [ex, ey, ez]);
  for (let k = 0; k < 8; k += 1) { const a = ((k + 0.5) / 8) * TAU; pile.put(S.steel, new THREE.CylinderGeometry(0.036, 0.036, 0.05, 6, 1).rotateX(Y), [ex + Math.sin(a) * 1.28, ey + Math.cos(a) * 1.28, ez + 0.08]); }
  for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU + 0.26; const q = (r) => [ex + Math.sin(a) * r, ey + Math.cos(a) * r, ez + 0.1]; pile.put(S.bronze, plate(0.15, 0.42, 0.075, 0.02, [k, k], 0.5), q(1.17), [0, 0, -a]); pile.put(S.brass, plate(0.085, 0.3, 0.016, 0.006, [k, 0], 0.5), [q(1.17)[0], q(1.17)[1], ez + 0.174], [0, 0, -a]); for (const r of [1.05, 1.29]) pile.put(S.steel, lathe([[0.027, 0], [0.027, 0.018], [0.014, 0.027], [0, 0.028]], 6).rotateX(Y), [q(r)[0], q(r)[1], ez + 0.186], [0, 0, a]); }
  const fire = new THREE.ShaderMaterial({
    uniforms: { time: work.time },
    vertexShader: 'varying vec2 vPer; void main() { vPer = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float time; varying vec2 vPer;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }
      void main() {
        float r = length(vPer), a = atan(vPer.y, vPer.x);
        vec2 p = vec2(cos(a + r * 2.6 - time * 0.35), sin(a + r * 2.6 - time * 0.35)) * r * 3.2;
        float n = noise(p + time * 0.1) * 0.6 + noise(p * 2.3 - time * 0.2) * 0.3 + noise(p * 5.1) * 0.14;
        float heat = clamp(1.25 - r * 0.85 + (n - 0.52) * 1.9, 0.0, 1.4);
        vec3 got = mix(vec3(0.35, 0.03, 0.0), vec3(1.0, 0.28, 0.04), smoothstep(0.2, 0.75, heat));
        got = mix(got, vec3(1.0, 0.78, 0.38), smoothstep(0.85, 1.35, heat));
        float bars = smoothstep(0.02, 0.035, abs(fract(a / 6.2832 * 6.0) - 0.5) * r);
        got *= 0.25 + 0.75 * bars;
        got *= 1.15 * smoothstep(1.0, 0.8, r) + 0.12;
        gl_FragColor = vec4(got, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const pane = new THREE.Mesh(new THREE.CircleGeometry(0.86, 48), fire);
  pane.scale.setScalar(0.84);
  pane.position.set(ex, ey, ez - 0.35);
  ctx.room.add(pane);
  // Its throat, ringed and vaned, going back to the fire; and over its mouth a cage of ribs drawn in to a boss.
  const hot = { ...S.copper, color: '#C8602C', glow: 0.3, rough: 0.5 };
  pile.put(hot, lathe([[0.7, -0.36], [0.74, -0.27], [0.71, -0.25], [0.77, -0.16], [0.74, -0.14], [0.81, -0.05], [0.79, -0.03], [0.86, 0.03]], 48).rotateX(Y), [ex, ey, ez]);
  for (let k = 0; k < 18; k += 1) { const a = (k / 18) * TAU; pile.put({ ...hot, color: '#8E3E1A', glow: 0.16 }, box(0.014, 0.13, 0.26).rotateY(0.45), [ex - Math.sin(a) * 0.72, ey + Math.cos(a) * 0.72, ez - 0.19], [0, 0, a]); }
  for (const [r, w, thick] of [[0.62, 0.075, 0.014], [0.34, 0.15, 0.016]]) pile.put(S.brass, hoop(r, thick, 6, 44), [ex, ey, ez + w]);
  for (let k = 0; k < 9; k += 1) { const a = (k / 9) * TAU + 0.1, q = (r, w) => [ex + Math.sin(a) * r, ey + Math.cos(a) * r, ez + w]; pile.put(S.brass, bent([q(0.9, 0.05), q(0.76, 0.06), q(0.55, 0.095), q(0.32, 0.155), q(0.1, 0.18)], 0.0135, 10, 7)); }
  pile.put(S.brass, lathe([[0.15, 0.15], [0.155, 0.175], [0.12, 0.195], [0.105, 0.19], [0.07, 0.225], [0.035, 0.235], [0, 0.236]], 30).rotateX(Y), [ex, ey, ez]);
  for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU; pile.put(S.steel, new THREE.CylinderGeometry(0.012, 0.012, 0.02, 6).rotateX(Y), [ex + Math.sin(a) * 0.088, ey + Math.cos(a) * 0.088, ez + 0.2]); }
  // The wheels, each driving the next.
  const wheels = [[-1.35, -3.32, 0.94, 20, 0.12, S.bronze], [-2.62, -4.02, 0.52, 12, 0.12, S.brass], [-2.55, -2.42, 0.62, 14, 0.12, S.copper]];
  wheels.forEach(([x, y, r, teeth, thick, style], k) => {
    const group = new THREE.Group();
    group.position.set(x, y, -8.4 - (k ? 0.0 : 0.02));
    ctx.room.add(group);
    const own = work.pile(group);
    own.put(style, gear(r, teeth, thick, k ? 5 : 6));
    own.put(S.steel, rod(r * 0.13, 0.3, 10).rotateX(Y));
    own.put(S.brass, hoop(r * 0.2, 0.02, 3, 14), [0, 0, 0.08]);
    own.done();
    const speed = (k ? 1 : -1) * (0.28 * 0.94) / r;
    moving.push((t) => { group.rotation.z = t * speed + (k === 1 ? 0.1 : 0); });
    pile.put(S.iron, rod(r * 0.1, 1.0, 10).rotateX(Y), [x, y, -8.95]);
    pile.put(S.iron, box(0.16, y - g, 0.12), [x, (y + g) / 2, -8.78]);
  });
  // The pistons, in step one behind the other.
  [3.05, 3.55, 4.05].forEach((x, k) => {
    pile.put(stand(S.copper), lathe([[0.24, 0], [0.24, 0.08], [0.19, 0.12], [0.19, 1.5], [0.235, 1.54], [0.235, 1.64], [0.12, 1.68], [0.07, 1.74]], 16), [x, g + 0.3, -8.7]);
    for (const y of [1.2]) pile.put(S.brass, hoop(0.195, 0.016, 3, 14).rotateX(Y), [x, g + 0.3 + y, -8.7]);
    const group = new THREE.Group();
    group.position.set(x, g + 2.0, -8.7);
    ctx.room.add(group);
    const own = work.pile(group);
    own.put(S.steel, rod(0.05, 1.1, 12), [0, 0.1, 0]);
    own.put(S.brass, lathe([[0.05, 0.5], [0.14, 0.54], [0.15, 0.62], [0.06, 0.7], [0, 0.71]], 12));
    own.done();
    moving.push((t) => { group.position.y = g + 2.0 + 0.22 * Math.sin(t * 1.5 + k * 2.1); });
  });
  // Gauges on a board before the wheels, and what one reads them by.
  [[-0.72, -2.02, 0.17], [2.9, -2.35, 0.15]].forEach(([x, y, r], k) => {
    const z = k === 2 ? -8.2 : -8.42;
    pile.put(S.brass, lathe([[0, -0.05], [r, -0.05], [r * 1.16, -0.03], [r * 1.16, 0.03], [r, 0.045]], 18).rotateX(Y), [x, y, z]);
    pile.put({ in: F.print, glow: 0.35, rough: 0.2 }, cell(new THREE.CircleGeometry(r, 20), 3), [x, y, z + 0.012]);
    const needle = -1.6 + k * 1.1;
    pile.put(S.iron, box(0.008, r * 0.8, 0.006), [x + Math.sin(needle) * r * 0.32, y + Math.cos(needle) * r * 0.32, z + 0.02], [0, 0, -needle]);
    pile.put(S.iron, rod(0.03, 1.08, 8).rotateX(Y), [x, y, z - 0.54]);
  });
  // Pipes: up from the drum to the ceiling and forward along it to the tree, and from the plinth down into the floor.
  for (const [a, b, r, style] of [[-0.75, -1.2, 0.11, S.copper], [0, 0.05, 0.1, S.brass], [0.75, 1.3, 0.11, S.brass]]) {
    pile.put(style, bent([[ex + a, ey + 1.15, -8.7], [ex + a, -1.6, -8.68], [ex + b, -1.12, -8.45], [ex + b, -1.02, -7.6], [ex + b * 0.9, -1.0, -6.4], [ex + b * 0.75, -0.95, -5.4], [ex + b * 0.7, -0.55, -4.85]], r, 15, 7));
  }
  for (const s of [-1, 1]) pile.put(S.iron, bent([[ex + s * 0.55, ey - 1.2, -8.2], [ex + s * 0.75, -4.6, -8.05], [ex + s * 0.7, -4.95, -7.95], [ex + s * 0.7, -5.1, -7.9]], 0.09, 8, 8));
}

///////////////
// What stands about
///////////////

// The ship's own plan on its table on the gallery: fifteen small rooms in a tray for sixteen, for ever changing places.
function modelOf(ctx, { S, F, pile, work, moving }) {
  const { room } = ctx;
  const [x, z] = [-2.86, -4.3];
  const top = 0.86;
  const { brass, bronze, oak } = S;
  pile.put({ ...bronze, ground: 0 }, lathe([[0.3, 0], [0.3, 0.035], [0.2, 0.06], [0.1, 0.1], [0.07, 0.2], [0.095, 0.3], [0.06, 0.42], [0.055, 0.6], [0.1, 0.7], [0.3, 0.76], [0.4, 0.78]], 13), [x, 0, z]);
  pile.put(oak, lathe([[0.4, 0.77], [0.435, 0.78], [0.44, 0.81], [0.42, 0.83], [0, 0.83]], 28), [x, 0, z]);
  pile.put(brass, hoop(0.425, 0.014, 3, 28).rotateX(Math.PI / 2), [x, 0.83, z]);
  const pitch = 0.128, turn = 0.32;
  const tray = new THREE.Group();
  tray.position.set(x, top - 0.02, z);
  tray.rotation.y = turn;
  room.add(tray);
  const rims = work.pile(tray);
  for (let k = 0; k < 5; k += 1) for (const across of [0, 1]) rims.put(brass, across ? box(pitch * 4 + 0.012, 0.012, 0.006) : box(0.006, 0.012, pitch * 4 + 0.012), across ? [0, 0, (k - 2) * pitch] : [(k - 2) * pitch, 0, 0]);
  rims.done();
  // Each small room's sides, sixteen to the picture: what is lit behind its windows.
  const sides = canvasTex(512, 512, (pen, w) => {
    const s = w / 4;
    const lit = ['#FFC468', '#7CE8D0', '#FFB050', '#58E0A0', '#FF9A4A', '#FFE0A0', '#6AB8FF', '#FFC870', '#C890FF', '#FFB860', '#80F0C0', '#FF8A5A', '#FFD890', '#58D0E8', '#FFC060', '#FFE8C0'];
    for (let k = 0; k < 16; k += 1) {
      const [px, py] = [(k % 4) * s, Math.floor(k / 4) * s];
      pen.fillStyle = '#241810';
      pen.fillRect(px, py, s, s);
      pen.strokeStyle = '#A87C40';
      pen.lineWidth = 7;
      pen.strokeRect(px + 3, py + 3, s - 6, s - 6);
      const g = pen.createRadialGradient(px + s / 2, py + s * 0.6, 2, px + s / 2, py + s * 0.6, s * 0.6);
      g.addColorStop(0, '#FFF6DC');
      g.addColorStop(0.3, lit[k]);
      g.addColorStop(1, '#3A1E0C');
      pen.fillStyle = g;
      if (k % 4 === 0) for (const [a, b] of [[0.32, 0.34], [0.68, 0.34], [0.32, 0.7], [0.68, 0.7]]) disc(pen, px + s * a, py + s * b, s * 0.13);
      else if (k % 4 === 1) {
        pen.beginPath();
        pen.arc(px + s / 2, py + s * 0.45, s * 0.26, Math.PI, 0);
        pen.lineTo(px + s * 0.76, py + s * 0.86);
        pen.lineTo(px + s * 0.24, py + s * 0.86);
        pen.fill();
      } else if (k % 4 === 2) for (let i = 0; i < 3; i += 1) pen.fillRect(px + s * (0.17 + i * 0.24), py + s * 0.2, s * 0.17, s * 0.62);
      else disc(pen, px + s / 2, py + s / 2, s * 0.3);
    }
  });
  const slides = Array.from({ length: 16 }, () => new THREE.Vector3());
  const walls = work.finish({ map: sides, slides });
  const caps = work.finish({ slides });
  const own = work.pile(tray);
  const rooms = [];
  for (let k = 0; k < 15; k += 1) {
    const high = [0.09, 0.14, 0.07, 0.19, 0.11][(k * 7) % 5];
    const shape = box(0.112, high, 0.112);
    const uv = shape.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) {
      const lid = i >= 8 && i < 16;
      const [u, v] = lid ? [0.06, 0.06] : [uv.getX(i), uv.getY(i)];
      uv.setXY(i, ((k % 4) + u) / 4, 1 - (Math.floor(k / 4) + 1 - v) / 4);
    }
    own.put({ in: walls, rough: 0.35, metal: 0.2, glow: 0.8, slot: k }, shape, [0, high / 2 + 0.004, 0]);
    const cap = k % 3 === 0 ? new THREE.SphereGeometry(0.04, 8, 2, 0, TAU, 0, Math.PI / 2) : k % 3 === 1 ? new THREE.ConeGeometry(0.066, 0.05, 4).rotateY(Math.PI / 4).translate(0, 0.025, 0) : rod(0.012, 0.05, 8).translate(0, 0.025, 0);
    own.put({ in: caps, color: brass.color, rough: 0.25, metal: 0.9, slot: k }, cap, [0, high + 0.004, 0]);
    rooms.push({ slot: k, cell: k, from: k });
  }
  own.done();
  const spot = (at) => [((at % 4) - 1.5) * pitch, (Math.floor(at / 4) - 1.5) * pitch];
  const set = (one, k) => {
    const [a, b] = [spot(one.from), spot(one.cell)];
    slides[one.slot].set(a[0] + (b[0] - a[0]) * k, 0, a[1] + (b[1] - a[1]) * k);
  };
  for (const one of rooms) set(one, 1);
  let gap = 15, last = -1, beat = null, sliding = null;
  moving.push((t) => {
    const step = Math.floor(t / 1.6);
    if (step !== beat) {
      beat = step;
      if (sliding) set(sliding, 1);
      const near = [gap % 4 ? gap - 1 : -1, gap % 4 < 3 ? gap + 1 : -1, gap - 4, gap + 4].filter((to) => to >= 0 && to < 16 && to !== last);
      const to = near[Math.floor(scatter(step * 1.37) * near.length)];
      sliding = rooms.find((one) => one.cell === to);
      sliding.from = to;
      sliding.cell = gap;
      last = gap;
      gap = to;
    }
    const k = Math.min(1, (t / 1.6 - step) * 1.7);
    set(sliding, k * k * (3 - 2 * k));
  });
  // The lamp over it, on an arm from the wall.
  pile.put(brass, bent([[-3.46, 1.5, -4.62], [-3.3, 1.72, -4.6], [-3.02, 1.86, -4.42], [-2.86, 1.8, -4.3]], 0.013, 12, 6));
  pile.put(brass, lathe([[0.05, 0], [0.05, 0.02], [0.02, 0.03]], 14).rotateZ(-Math.PI / 2), [-3.49, 1.5, -4.62]);
  pile.put(S.enamel, lathe([[0.025, 0.1], [0.06, 0.085], [0.13, 0.02], [0.15, -0.03], [0.145, -0.032], [0.05, 0.07]], 18), [-2.86, 1.72, -4.3]);
  pile.put({ ...S.lit, glow: 4 }, new THREE.SphereGeometry(0.045, 10, 7), [-2.86, 1.71, -4.3]);
  pile.put(brass, rod(0.02, 0.08, 8), [-2.86, 1.78, -4.3]);
}

// The bench on the hall's left: an oak top on turned legs, a lamp on a bent arm, and what is being finished under it.
function benchOf(ctx, { S, work, moving }) {
  const { room } = ctx;
  const { brass, bronze, oak, steel } = S;
  const [x, z, long, deep, top] = [0, 0, 2.0, 0.56, 0.9];
  const placed = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(-3.58, -DROP, -3.85);
  const pile = work.pile(room, placed);
  pile.put(oak, box(deep, 0.05, long), [x, top - 0.025, z]);
  pile.put(S.dark, box(deep - 0.08, 0.13, long - 0.1), [x + 0.02, top - 0.115, z]);
  pile.put(brass, box(0.006, 0.02, long), [x - deep / 2 - 0.002, top - 0.025, z]);
  pile.put({ ...oak, ground: -DROP }, box(deep - 0.12, 0.03, long - 0.16), [x + 0.02, 0.2, z]);
  const leg = lathe([[0.03, 0], [0.036, 0.03], [0.024, 0.07], [0.034, 0.21], [0.022, 0.3], [0.036, 0.55], [0.036, 0.72]], 6);
  for (const e of [-1, 1]) for (const s of [-1, 1]) pile.put({ ...oak, ground: -DROP }, leg, [x + s * (deep / 2 - 0.05), 0, z + e * (long / 2 - 0.08)]);
  for (let k = 0; k < 4; k += 1) {
    const at = z + (k - 1.5) * 0.46;
    pile.put(oak, box(0.018, 0.1, 0.4), [x - deep / 2 + 0.056 - (k === 2 ? 0.07 : 0), top - 0.112, at]);
    pile.put(brass, new THREE.SphereGeometry(0.014, 7, 4), [x - deep / 2 + 0.036 - (k === 2 ? 0.07 : 0), top - 0.112, at]);
  }
  const lamp = [x + 0.12, z - 0.72];
  pile.put(brass, lathe([[0.08, 0], [0.08, 0.012], [0.03, 0.03], [0.012, 0.06]], 14), [lamp[0], top, lamp[1]]);
  pile.put(brass, bent([[lamp[0], top + 0.05, lamp[1]], [lamp[0] + 0.03, top + 0.16, lamp[1]], [x - 0.02, top + 0.31, z - 0.66], [x - 0.14, top + 0.29, z - 0.6]], 0.01, 12, 5));
  const shade = [x - 0.16, top + 0.21, z - 0.6];
  pile.put(S.enamel, lathe([[0.02, 0.08], [0.05, 0.07], [0.1, 0.02], [0.12, -0.02], [0.115, -0.022], [0.045, 0.06]], 18), shade);
  pile.put({ ...S.lit, glow: 4 }, new THREE.SphereGeometry(0.036, 12, 8), [shade[0], shade[1] - 0.004, shade[2]]);
  pile.put(brass, rod(0.016, 0.06, 8), [shade[0], shade[1] + 0.05, shade[2]]);
  // A glass engine: rings turning in rings on a stand.
  const engine = [x + 0.02, top, z - 0.46];
  pile.put(bronze, lathe([[0.09, 0], [0.09, 0.02], [0.03, 0.03], [0.014, 0.045], [0.014, 0.075]], 12), engine);
  const heart = V([engine[0], top + 0.18, engine[2]]).applyMatrix4(placed);
  const rings = [[0.1, 0.007], [0.077, 0.006]].map(([r, thick]) => {
    const group = new THREE.Group();
    group.position.copy(heart);
    room.add(group);
    const own = work.pile(group);
    own.put(brass, hoop(r, thick, 3, 24));
    own.done();
    return group;
  });
  pile.put({ ...S.lit, color: '#8CFFD8' }, new THREE.IcosahedronGeometry(0.024, 1), [engine[0], top + 0.18, engine[2]]);
  pile.put(steel, rod(0.003, 0.1, 6), [engine[0], top + 0.12, engine[2]]);
  moving.push((t) => {
    rings[0].rotation.set(0.3, t * 0.5, 0);
    rings[1].rotation.set(t * 0.7, 0.4, 0.2);
  });
  // A rack of tubes of what the pods are fed.
  for (const y of [0.05, 0.13]) pile.put(oak, box(0.07, 0.012, 0.36), [x + 0.12, top + y, z + 0.52]);
  for (const e of [-1, 1]) pile.put(oak, box(0.07, 0.15, 0.012), [x + 0.12, top + 0.075, z + 0.52 + e * 0.18]);
  ['#FFB040', '#58F0B8', '#FF6A3C', '#8CD8FF', '#FFD870', '#C08CFF'].forEach((color, k) => {
    const high = 0.07 + 0.07 * scatter(k * 3.3);
    const at = [x + 0.12, 0, z + 0.52 + (k - 2.5) * 0.056];
    pile.put({ in: brass.in, color, rough: 0.1, glow: 0.9 }, rod(0.0155, high, 8), [at[0], top + 0.02 + high / 2, at[2]]);
  });
  // A vice with a cog in its jaws, and a wheel left lying; the seeds, the book and the tools are reconfiguration-walls.js's.
  const vice = [x - 0.12, z + 0.82];
  pile.put(bronze, box(0.13, 0.05, 0.1), [vice[0], top + 0.025, vice[1]]);
  for (const e of [-1, 1]) pile.put(bronze, box(0.1, 0.1, 0.028), [vice[0], top + 0.09, vice[1] + e * 0.028]);
  pile.put(steel, rod(0.009, 0.2, 9).rotateX(Math.PI / 2), [vice[0], top + 0.06, vice[1] + 0.06]);
  pile.put(brass, gear(0.075, 12, 0.016, 4), [vice[0], top + 0.19, vice[1]], [0, Math.PI / 2, 0]);
  for (const [dx, dz, r] of [[-0.16, -0.64, 0.05]]) pile.put(dx < -0.1 ? S.copper : brass, gear(r, 11, 0.012, 3), [x + dx, top + 0.01, z + dz], [Math.PI / 2, 0, 0]);
  // Under it an unopened cap in its cradle and a crate; the rack over it is reconfiguration-rooms.js's.
  pile.put({ ...oak, ground: -DROP }, box(0.3, 0.24, 0.42), [x + 0.03, 0.335, z + 0.55]);
  pile.put(bronze, lathe([[0, -0.2], [0.06, -0.185], [0.1, -0.15], [0.127, -0.08], [0.13, -0.02], [0.113, 0.07], [0.08, 0.14], [0.04, 0.185], [0, 0.2]], 28), [x + 0.02, 0.35, z - 0.25], [Math.PI / 2, 0, 0.4]);
  pile.done();
}

// The cradle by the foot of the stair: a pod let down and opened like a flower, and in it, finished, a stair for a house no bigger than a hat box.
function cradleOf({ S, pile, lids }) {
  const [x, y, z] = [-2.15, -DROP, -6.35];
  pile.put({ ...S.dark, ground: y }, lathe([[0.42, 0], [0.42, 0.06], [0.34, 0.09], [0.3, 0.2], [0.33, 0.26], [0.36, 0.3], [0.36, 0.33], [0, 0.34]], 22), [x, y, z]);
  for (const [r, h] of [[0.365, 0.315], [0.425, 0.03]]) pile.put(S.brass, hoop(r, 0.013, 3, 22).rotateX(Math.PI / 2), [x, y + h, z]);
  const base = y + 0.36;
  pile.put(S.brass, lathe([[0.2, 0], [0.2, 0.02], [0.17, 0.035], [0, 0.036]], 28), [x, base - 0.02, z]);
  pile.put(S.brass, lathe([[0.018, 0], [0.018, 0.9], [0.032, 0.92], [0.03, 0.96], [0, 0.985]], 12), [x, base, z]);
  const n = 18, r = 0.19;
  for (let k = 0; k < n; k += 1) {
    const a = k * 0.4, h = 0.05 + k * 0.042;
    pile.put(k % 2 ? S.oak : S.dark, box(r, 0.014, 0.075), [x + Math.cos(a) * r * 0.5, base + h, z - Math.sin(a) * r * 0.5], [0, a, 0]);
    pile.put(S.brass, rod(0.004, 0.17, 5, true), [x + Math.cos(a) * r, base + h + 0.09, z - Math.sin(a) * r]);
  }
  pile.put(S.brass, bent(Array.from({ length: n }, (_, k) => [x + Math.cos(k * 0.4) * r, base + 0.225 + k * 0.042, z - Math.sin(k * 0.4) * r]), 0.008, 34, 4));
  // The pod it came from, opened like an egg: the bowl of it still round the thing, the crown hoisted off on a chain.
  const at = (up) => new THREE.Matrix4().makeRotationY(0.4).scale(new THREE.Vector3(1.5, 1.5, 1.5)).setPosition(x, base + up, z);
  lids.push({ geometry: lathe(DROPLET.slice(0, 8).map(([r_, y_], i, all) => [r_, y_ + 0.486 - (i === all.length - 1 ? 0.004 : 0)]), 32), matrix: at(-0.02), color: MOON });
  lids.push({ geometry: lathe(DROPLET.slice(7), 32), matrix: at(1.95), color: MOON });
  pile.put(S.brass, hoop(0.478, 0.012, 3, 32).rotateX(Math.PI / 2), [x, base + 1.95 + 0.083, z]);
  pile.put(S.brass, lathe([[0.018, 0.62], [0.034, 0.56], [0.058, 0.54], [0.122, 0.468], [0.136, 0.425]], 18), [x, base + 1.95, z], [0, 0, 0], 1.5);
  pile.put(S.iron, rod(0.012, 1.1, 6, true), [x, base + 1.95 + 0.93 + 0.5, z]);
}

// Along the hall's front wall, a bed where new pods are brought on: each on its stem in a trough of brass, fed from a
// copper still that steams at its end; and in the corner three tall glasses of sap, climbing.
function bedOf({ S, F, pile }) {
  const g = -DROP;
  const stand = (style) => ({ ...style, ground: g });
  pile.put(stand(S.wall), box(2.35, 0.4, 0.5), [-1.88, g + 0.2, -0.8]);
  for (const [y, t, p] of [[0.41, 0.04, 0.56], [0.05, 0.06, 0.54]]) pile.put(S.brass, box(2.41, t, p), [-1.88, g + y, -0.8]);
  pile.put({ ...S.iron, color: '#2A1D14', rough: 0.9 }, box(2.2, 0.03, 0.38), [-1.88, g + 0.43, -0.8]);
  for (const [x, y, d, high, , , stands] of PODS) if (stands) {
    const top = y - high * 0.6;
    pile.put(S.brass, lathe([[0.085, 0], [0.07, 0.03], [0.026, 0.06], [0.022, top - g - 0.44]], 8), [x, g + 0.44, -d]);
    pile.put(S.copper, bent([[x, g + 0.47, -d], [x + 0.1, g + 0.5, -d + 0.02], [x + 0.2, g + 0.46, -d], [x + 0.27, g + 0.45, -d - 0.02]], 0.012, 6, 5));
  }
  pile.put(stand(S.copper), lathe([[0.2, 0], [0.22, 0.1], [0.27, 0.34], [0.26, 0.5], [0.16, 0.66], [0.075, 0.74], [0.06, 0.95], [0.1, 1.0], [0.1, 1.06], [0.03, 1.1]], 17), [-0.35, g, -0.82]);
  for (const [r, y] of [[0.275, 0.36], [0.08, 0.75]]) pile.put(S.brass, hoop(r, 0.014, 3, 18).rotateX(Math.PI / 2), [-0.35, g + y, -0.82]);
  pile.put(S.lit, new THREE.CylinderGeometry(0.075, 0.075, 0.012, 16).rotateX(Math.PI / 2), [-0.35, g + 0.2, -1.065]);
  pile.put(S.brass, hoop(0.08, 0.014, 3, 14), [-0.35, g + 0.2, -1.065]);
  pile.put(S.copper, bent([[-0.35, g + 1.02, -0.82], [-0.55, g + 1.16, -0.72], [-0.78, g + 0.98, -0.62], [-0.82, g + 0.6, -0.62], [-0.86, g + 0.42, -0.66]], 0.024, 11, 6));
  [0.95, 1.28, 1.61].forEach((d, k) => {
    const x = LOWER.x[0] + 0.15, r = 0.075;
    const [low, top] = [g + 0.5, LOWER.y - 0.35 - 0.3 * k];
    const glass = rod(r, top - low, 14, true);
    glass.setAttribute('more', new THREE.Float32BufferAttribute(Array.from({ length: glass.attributes.position.count }, (_, i) => [0.86, 1.1 * glass.attributes.position.getY(i) + k * 0.8]).flat(), 2));
    pile.put({ in: F.flow, color: '#5A3A1C', rough: 0.1, glow: 0.1 }, glass, [x, (low + top) / 2, -d]);
    pile.put(stand(S.brass), lathe([[0.12, 0], [0.12, 0.05], [0.06, 0.1], [0.06, 0.4], [0.1, 0.46], [0.1, 0.53], [0.076, 0.535]], 11), [x, g, -d]);
    pile.put(S.brass, lathe([[0.076, -0.055], [0.1, -0.05], [0.1, 0.05], [0.05, 0.12], [0.04, LOWER.y - top]], 11), [x, top, -d]);
    pile.put(S.copper, hoop(r + 0.012, 0.016, 3, 12).rotateX(Math.PI / 2), [x, (low + top) / 2 + 0.3 * (k - 1), -d]);
  });
}

// In the end of the stair's casing, a great fan turning before a fire, that draws the hall's air down to the engine.
function fanOf(ctx, { S, F, pile, work, moving }) {
  const [x, , z] = inner(SHUT, 0, 0);
  const y = -3.86, r = 0.54;
  pile.put({ in: F.print, glow: 0.9, color: '#D88A54' }, cell(new THREE.CircleGeometry(r, 32), 2), [x, y, z + 0.012]);
  pile.put(S.bronze, hoop(r + 0.03, 0.05, 8, 48), [x, y, z + 0.03]);
  // The casing itself: a plate with its corners cut round the fan, bolted, louvred under it, a small brass one over it.
  const face = onWall(pile, [x - 0.7, -DROP, z], [0, 0]);
  const top = stairY(SHUT) - 0.3 + DROP;
  for (const [u, v, w, h, sunk] of [[0.7, 0.24, 1.34, 0.42, 0], [0.7, top - 0.17, 1.34, 0.3, 0.04]]) face.put({ ...S.wall, color: '#8A623C' }, plate(w, h, 0.022, 0.008, [u, v], 0.4, sunk), u, v);
  for (let k = 0; k < 6; k += 1) face.put(S.bronze, box(1.1, 0.034, 0.012).rotateX(-0.6), 0.7, 0.1 + k * 0.055, 0.032);
  for (const u of [0.035, 1.365]) face.put(S.bronze, box(0.05, top - 0.02, 0.045), u, top / 2, 0.02);
  for (const u of [0.13, 1.27]) for (const v of [0.6, 0.86, 1.4, 1.68]) face.put(S.brass, lathe([[0.02, 0], [0.018, 0.01], [0, 0.014]], 8).rotateX(Math.PI / 2), u, v, 0);
  for (let k = 0; k < 12; k += 1) { const a = (k / 12) * TAU + 0.13; pile.put(S.steel, new THREE.CylinderGeometry(0.017, 0.017, 0.03, 6).rotateX(Math.PI / 2), [x + Math.sin(a) * (r + 0.03), y + Math.cos(a) * (r + 0.03), z + 0.085]); }
  const group = new THREE.Group();
  group.position.set(x, y, z + 0.05);
  ctx.room.add(group);
  const own = work.pile(group);
  for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU; own.put(S.iron, box(0.2, 0.4, 0.008).rotateY(0.3), [Math.sin(a) * 0.29, Math.cos(a) * 0.29, 0], [0, 0, -a]); }
  own.put(S.brass, new THREE.SphereGeometry(0.09, 14, 5, 0, TAU, 0, Math.PI / 2).scale(1, 0.5, 1).rotateX(Math.PI / 2), [0, 0, 0.01]);
  own.done();
  moving.push((t) => { group.rotation.z = -t * 0.7; });
  for (const at of [-0.3, 0, 0.3]) { const h = 2 * Math.sqrt(r * r - at * at); pile.put(S.brass, box(0.018, h, 0.012), [x + at, y, z + 0.1]); pile.put(S.brass, box(h, 0.018, 0.012), [x, y + at, z + 0.1]); }
}

// Steam from the still, from the fan's foot and from the engine's top: soft puffs that rise, spread and go.
function steamOf(ctx, { work }) {
  const from = [[-0.35, -3.86, -0.84, 0.16], [-0.35, -3.86, -0.84, 0.16], [-0.35, -3.86, -0.84, 0.16], [-0.35, -3.86, -0.84, 0.16], [ENGINE[0] - 1.2, -2.5, -8.2, 0.24], [ENGINE[0] - 1.2, -2.5, -8.2, 0.24], [ENGINE[0] - 1.2, -2.5, -8.2, 0.24], [3.3, -2.9, -8.2, 0.2], [3.3, -2.9, -8.2, 0.2], [3.3, -2.9, -8.2, 0.2]];
  const vent = [], corner = [], index = [];
  from.forEach((at, k) => {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { vent.push(...at); corner.push(a, b, k * 0.29 + scatter(k)); }
    index.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
  });
  const puffs = new THREE.BufferGeometry();
  puffs.setAttribute('position', new THREE.Float32BufferAttribute(vent.filter((_, i) => i % 4 < 3), 3));
  puffs.setAttribute('vent', new THREE.Float32BufferAttribute(vent, 4));
  puffs.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 3));
  puffs.setIndex(index);
  const steam = new THREE.Mesh(puffs, new THREE.ShaderMaterial({
    uniforms: { time: work.time }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 vent; attribute vec3 corner; uniform float time; varying vec3 vSpot;
      void main() {
        float age = fract(time * 0.16 + corner.z);
        vec3 at = vent.xyz + vec3(0.12 * sin(age * 5.0 + corner.z * 9.0) * age, age * 1.15, 0.06 * sin(age * 4.0));
        vSpot = vec3(corner.xy, age);
        vec4 seen = modelViewMatrix * vec4(at, 1.0);
        float turn = corner.z * 6.0 + age * 1.5;
        seen.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * corner.xy * vent.w * (0.35 + 1.6 * age);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `varying vec3 vSpot;
      void main() {
        float r = length(vSpot.xy), a = atan(vSpot.y, vSpot.x);
        float body = smoothstep(1.0, 0.1, r + 0.16 * sin(a * 3.0 + vSpot.z * 6.0) * r + 0.08 * sin(a * 7.0 - vSpot.z * 9.0) * r);
        gl_FragColor = vec4(vec3(0.62, 0.5, 0.4), body * 0.3 * smoothstep(0.0, 0.12, vSpot.z) * smoothstep(1.0, 0.35, vSpot.z));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  steam.frustumCulled = false;
  steam.renderOrder = 4;
  ctx.room.add(steam);
}
