// A child's alphabet block of limewood, its letter raised in a sunk panel, old woodcuts on its other
// faces: a wolf's head in a ring, a moon, a rose, a small box, a star. Seven letters lie in seven rooms,
// one after another. A click tips and tumbles it, its letter burns, gold dust writes in the air what has
// been found so far, and it goes off as dust to the next room. In the last all seven stand together:
// clicked, they try a few wrong words before the right one, and a rose of light opens; again, and they
// make a wolf that wags and lies down; again, and it is one block in the first room, in another paint.
import { THREE, mat, cut, shape, group, put, shade, halo, motes, clockwork, sounds, canvasTex, disc, hash, mix, ease, bump, clamp, TAU, LOW } from './craft.js';

const S = 0.042;                                    // the side of a block
const H = S / 2;
const WORD = 'BADWOLF';
const PAINT = ['#B5302A', '#2A5C9A', '#3C7A44', '#DFA22C'];
const GOLD = '#FFC45A';
const LINES = [
  'A wooden B. Something howled underneath',
  'An A. The next went down the west corridor',
  'A D. Bad what? Try the library',
  'A W. It was last seen heading for the pool',
  'An O, quite dry. It has gone for its coat',
  'An L. The last of them has gone to bed',
];

///////////////
// Letters
///////////////

// The seven, cut stout with slab feet, a unit high.
const LETTERS = {
  B: () => curve([[0, 0], [0.45, 0], [0.9, 0, 0.9, 0.54, 0.52, 0.54], [0.82, 0.56, 0.8, 1, 0.42, 1], [0, 1], [0, 0.88], [0.1, 0.88], [0.1, 0.12], [0, 0.12]], [[[0.3, 0.13], [0.42, 0.13], [0.62, 0.13, 0.62, 0.45, 0.42, 0.45], [0.3, 0.45]], [[0.3, 0.6], [0.4, 0.6], [0.56, 0.6, 0.56, 0.87, 0.4, 0.87], [0.3, 0.87]]]),
  A: () => curve([[0, 0], [0.34, 0], [0.34, 0.11], [0.27, 0.11], [0.315, 0.26], [0.585, 0.26], [0.63, 0.11], [0.56, 0.11], [0.56, 0], [0.92, 0], [0.92, 0.11], [0.84, 0.11], [0.56, 1], [0.36, 1], [0.08, 0.11], [0, 0.11]], [[[0.355, 0.39], [0.545, 0.39], [0.45, 0.72]]]),
  D: () => curve([[0, 0], [0.4, 0], [1, 0, 1, 1, 0.4, 1], [0, 1], [0, 0.88], [0.1, 0.88], [0.1, 0.12], [0, 0.12]], [[[0.3, 0.14], [0.38, 0.14], [0.74, 0.14, 0.74, 0.86, 0.38, 0.86], [0.3, 0.86]]]),
  W: () => curve([[0, 1], [0, 0.89], [0.07, 0.89], [0.26, 0], [0.44, 0], [0.55, 0.5], [0.66, 0], [0.84, 0], [1.03, 0.89], [1.1, 0.89], [1.1, 1], [0.76, 1], [0.76, 0.89], [0.84, 0.89], [0.745, 0.36], [0.63, 0.89], [0.47, 0.89], [0.355, 0.36], [0.26, 0.89], [0.34, 0.89], [0.34, 1]]),
  O: () => curve([[0.45, 0], [1.05, 0, 1.05, 1, 0.45, 1], [-0.15, 1, -0.15, 0, 0.45, 0]], [[[0.45, 0.15], [0.76, 0.15, 0.76, 0.85, 0.45, 0.85], [0.14, 0.85, 0.14, 0.15, 0.45, 0.15]]]),
  L: () => curve([[0, 0], [0.76, 0], [0.76, 0.36], [0.64, 0.36], [0.6, 0.14], [0.32, 0.14], [0.32, 0.88], [0.42, 0.88], [0.42, 1], [0, 1], [0, 0.88], [0.1, 0.88], [0.1, 0.12], [0, 0.12]]),
  F: () => curve([[0, 0], [0.44, 0], [0.44, 0.12], [0.32, 0.12], [0.32, 0.43], [0.48, 0.43], [0.5, 0.34], [0.6, 0.34], [0.6, 0.66], [0.5, 0.66], [0.48, 0.57], [0.32, 0.57], [0.32, 0.87], [0.6, 0.87], [0.64, 0.68], [0.76, 0.68], [0.76, 1], [0, 1], [0, 0.88], [0.1, 0.88], [0.1, 0.12], [0, 0.12]]),
};
function curve(points, holes = []) {
  const draw = (path, list) => { list.forEach((p, k) => (k === 0 ? path.moveTo(...p) : p.length === 2 ? path.lineTo(...p) : path.bezierCurveTo(...p))); path.closePath(); return path; };
  return shape(draw(new THREE.Shape(), points), holes.map((h) => draw(new THREE.Path(), h)));
}
// The same seven as a hand writes them, a unit high: strokes that light runs along.
const HAND = {
  B: [[[0.1, 0.95], [0.14, 0.5], [0.08, 0.02]], [[0, 0.86], [0.3, 1], [0.58, 0.8], [0.4, 0.56], [0.16, 0.52], [0.5, 0.48], [0.68, 0.22], [0.4, 0], [0, 0.08]]],
  A: [[[0, 0], [0.18, 0.4], [0.4, 1], [0.5, 0.5], [0.68, 0.02]], [[0.06, 0.36], [0.3, 0.42], [0.62, 0.36]]],
  D: [[[0.12, 0.96], [0.14, 0.5], [0.08, 0.02]], [[0, 0.92], [0.4, 0.94], [0.72, 0.52], [0.44, 0.06], [0, 0.03]]],
  W: [[[0, 0.96], [0.1, 0.4], [0.22, 0.02], [0.34, 0.36], [0.42, 0.68], [0.5, 0.34], [0.62, 0.02], [0.74, 0.5], [0.86, 1]]],
  O: [[[0.42, 0.98], [0.1, 0.8], [0.04, 0.36], [0.34, 0], [0.66, 0.3], [0.64, 0.78], [0.38, 0.98], [0.52, 0.86]]],
  L: [[[0.3, 0.98], [0.14, 0.7], [0.14, 0.3], [0.06, 0.04], [0.3, 0.08], [0.68, 0.02]]],
  F: [[[0.18, 0.94], [0.2, 0.5], [0.08, 0]], [[0, 0.88], [0.3, 0.98], [0.7, 0.95]], [[0.04, 0.5], [0.3, 0.54], [0.54, 0.52]]],
};
const PER = 52;                                     // motes to a letter
function written(letter) {
  const curves = HAND[letter].map((s) => new THREE.CatmullRomCurve3(s.map(([x, y]) => new THREE.Vector3(x, y, 0))));
  const long = curves.map((c) => c.getLength());
  const sum = long.reduce((a, b) => a + b, 0);
  return Array.from({ length: PER }, (_, i) => {
    let d = ((i + 0.5) / PER) * sum;
    let k = 0;
    while (k < long.length - 1 && d > long[k]) { d -= long[k]; k += 1; }
    const p = curves[k].getPointAt(clamp(d / long[k]));
    return [p.x, p.y];
  });
}

///////////////
// The wood
///////////////

const T = 256;                                      // a face on the sheet
function grain(pen, seed) {
  pen.fillStyle = '#D9B47E';
  pen.fillRect(0, 0, T, T);
  for (let k = 0; k < 70; k += 1) {
    const y = hash(k * 3.3 + seed) * T;
    pen.strokeStyle = hash(k + seed) > 0.45 ? 'rgba(128,78,34,' + 0.2 * hash(k * 5 + seed) + ')' : 'rgba(255,236,196,' + 0.3 * hash(k * 7 + seed) + ')';
    pen.lineWidth = 0.6 + 2.2 * hash(k * 9 + seed);
    pen.beginPath();
    pen.moveTo(0, y);
    pen.bezierCurveTo(T * 0.3, y + 9 * (hash(k + 2) - 0.5), T * 0.7, y + 9 * (hash(k + 4) - 0.5), T, y);
    pen.stroke();
  }
}
// Years of hands: nicks through to the wood, and dirt in the corners of the panel.
function use(pen, seed) {
  for (let k = 0; k < 46; k += 1) {
    const edge = hash(k * 2.3 + seed) > 0.35;
    const [a, b] = [hash(k * 4.1 + seed) * T, (hash(k * 6.7 + seed) > 0.5 ? T - 1 : 1) + 12 * (hash(k * 8 + seed) - 0.5)];
    const [x, y] = edge ? (hash(k * 5.3) > 0.5 ? [a, b] : [b, a]) : [a, hash(k * 9.1 + seed) * T];
    pen.fillStyle = 'rgba(226,190,136,' + (edge ? 0.9 : 0.6) + ')';
    pen.beginPath();
    pen.ellipse(x, y, (edge ? 7 : 2.4) * (0.3 + hash(k * 3)), (edge ? 3 : 1.2) * (0.4 + hash(k * 7)), hash(k) * 3, 0, TAU);
    pen.fill();
  }
  pen.strokeStyle = 'rgba(60,30,10,0.34)';
  pen.lineWidth = 5;
  pen.strokeRect(34, 34, T - 68, T - 68);
}
const poly = (pen, points) => { pen.beginPath(); points.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.closePath(); pen.fill(); };
const line = (pen, ...points) => { pen.beginPath(); points.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.stroke(); };
const PALE = '#E6C692';
const CUTS = {
  // The wolf looks straight out of its ring, all ears.
  wolf(pen) {
    pen.scale(1.1, 1.1);
    pen.lineWidth = 6;
    pen.beginPath(); pen.arc(0, 0, 80, 0, TAU); pen.stroke();
    pen.lineWidth = 2.4;
    for (let k = 0; k < 48; k += 1) { const a = (k / 48) * TAU; line(pen, [Math.cos(a) * 66, Math.sin(a) * 66], [Math.cos(a) * 77, Math.sin(a) * 77]); }
    const half = [[0, -26], [-15, -31], [-41, -61], [-47, -18], [-58, 6], [-45, 10], [-50, 25], [-33, 25], [-31, 38], [-17, 38], [-9, 56], [0, 60]];
    poly(pen, [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])]);
    pen.fillStyle = pen.strokeStyle = PALE;
    for (const s of [-1, 1]) {
      poly(pen, [[s * 25, -31], [s * 37, -47], [s * 39, -23]]);
      poly(pen, [[s * 10, 3], [s * 31, -10], [s * 27, 5]]);
      line(pen, [s * 6, -16], [s * 9, 8], [s * 13, 32]);
      line(pen, [s * 34, 12], [s * 42, 6]); line(pen, [s * 26, 20], [s * 38, 17]); line(pen, [s * 22, 28], [s * 30, 28]);
      line(pen, [s * 16, -22], [s * 22, -14]); line(pen, [0, 47], [s * 9, 42]);
    }
    poly(pen, [[-8, 32], [8, 32], [0, 42]]);
  },
  moon(pen) {
    pen.beginPath(); pen.arc(0, 0, 62, 0.75, TAU - 0.75); pen.arc(34, 0, 45, TAU - 1.25, 1.25, true); pen.closePath(); pen.fill();
    pen.lineWidth = 3;
    for (const [x, y, r] of [[42, -38, 13], [38, 30, 10], [16, 0, 9]]) for (let k = 0; k < 4; k += 1) { const a = (k / 4) * Math.PI; line(pen, [x - Math.cos(a) * r, y - Math.sin(a) * r], [x + Math.cos(a) * r, y + Math.sin(a) * r]); }
    pen.strokeStyle = pen.fillStyle = PALE;
    for (let k = 0; k < 9; k += 1) { const a = 2 + k * 0.28; line(pen, [Math.cos(a) * 58, Math.sin(a) * 58], [Math.cos(a) * 46, Math.sin(a) * 46]); }
    disc(pen, -22, -12, 5);
    pen.beginPath(); pen.arc(-16, 18, 14, 0.5, 1.9); pen.stroke();
  },
  rose(pen) {
    pen.lineWidth = 6;
    pen.beginPath(); pen.moveTo(2, 14); pen.quadraticCurveTo(-8, 44, 4, 78); pen.stroke();
    for (const s of [-1, 1]) { pen.beginPath(); pen.moveTo(0, 52); pen.quadraticCurveTo(s * 20, 22, s * 54, 34); pen.quadraticCurveTo(s * 34, 62, 0, 52); pen.fill(); }
    for (let k = 0; k < 5; k += 1) { const a = (k / 5) * TAU - Math.PI / 2; disc(pen, Math.cos(a) * 24, -24 + Math.sin(a) * 24, 25); }
    pen.strokeStyle = PALE;
    pen.lineWidth = 3.4;
    for (let k = 0; k < 5; k += 1) { const a = (k / 5) * TAU - Math.PI / 2; pen.beginPath(); pen.arc(Math.cos(a) * 24, -24 + Math.sin(a) * 24, 18, a - 1.2, a + 1.2); pen.stroke(); }
    pen.beginPath();
    for (let k = 0; k <= 50; k += 1) { const [a, r] = [k * 0.27, 2 + k * 0.42]; pen.lineTo(Math.cos(a) * r, -24 + Math.sin(a) * r); }
    pen.stroke();
  },
  // A small box, taller than it is wide, with a lamp on it.
  box(pen) {
    pen.fillRect(-38, -50, 76, 118); pen.fillRect(-45, 62, 90, 12); pen.fillRect(-44, -56, 88, 13); pen.fillRect(-28, -65, 56, 10); pen.fillRect(-6, -78, 12, 14);
    pen.lineWidth = 3;
    for (const s of [-1, 1]) line(pen, [s * 14, -74], [s * 30, -80]);
    pen.fillStyle = PALE;
    for (const x of [-31, 4]) { for (let j = 0; j < 4; j += 1) pen.fillRect(x, -36 + j * 25, 27, 19); }
    pen.fillStyle = pen.strokeStyle;
    for (const x of [-31, 4]) { pen.fillRect(x + 7.5, -36, 2.5, 19); pen.fillRect(x + 17, -36, 2.5, 19); pen.fillRect(x, -28, 27, 2.5); }
    pen.strokeStyle = PALE;
    line(pen, [0, -40], [0, 60]);
  },
  star(pen) {
    const at = (k, r) => [Math.cos((k / 16) * TAU - Math.PI / 2) * r, Math.sin((k / 16) * TAU - Math.PI / 2) * r];
    poly(pen, Array.from({ length: 16 }, (_, k) => at(k, k % 4 === 0 ? 78 : k % 2 === 0 ? 52 : 24)));
    pen.fillStyle = PALE;
    for (let k = 0; k < 16; k += 2) poly(pen, [[0, 0], at(k, k % 4 === 0 ? 66 : 42), at(k + 1, 19)]);
  },
};
// All the faces on one sheet: five woodcuts above, the letter's face in four paints below.
function sheetOf() {
  return canvasTex(T * 5, T * 2, (pen) => {
    const inks = { wolf: '#2B2A3C', moon: '#28497C', rose: '#9A2C28', box: '#234F86', star: '#8A3A1C' };
    Object.entries(CUTS).forEach(([name, draw], k) => {
      pen.save();
      pen.translate(k * T, 0);
      pen.beginPath(); pen.rect(0, 0, T, T); pen.clip();
      grain(pen, k * 11);
      pen.save();
      pen.translate(T / 2, T / 2);
      pen.fillStyle = pen.strokeStyle = inks[name];
      draw(pen);
      pen.restore();
      pen.strokeStyle = inks[name];
      pen.lineWidth = 5;
      pen.strokeRect(17, 17, T - 34, T - 34);
      use(pen, k * 5);
      pen.restore();
    });
    PAINT.forEach((paint, k) => {
      pen.save();
      pen.translate(k * T, T);
      pen.beginPath(); pen.rect(0, 0, T, T); pen.clip();
      grain(pen, k * 7 + 3);
      pen.strokeStyle = paint;
      pen.globalAlpha = 0.93;
      pen.lineWidth = 27;
      pen.strokeRect(20, 20, T - 40, T - 40);
      pen.globalAlpha = 1;
      use(pen, k * 13 + 2);
      pen.restore();
    });
  });
}
// A cube with its edges rounded and a panel sunk in each face; its letter's face is in paint `c`.
const SINK = 0.0014;
function cube(c) {
  const R = 0.0032;
  const [p0, p1] = [H - 0.0056, H - 0.0070];
  const side = [H, H - R * 0.42, H - R, p0, (p0 + p1) / 2, p1];
  const lines = [...side.map((v) => -v), ...[...side].reverse()];
  const faces = [[[0, 0, 1], [1, 0, 0], [0, 1, 0], c, 1], [[0, 0, -1], [-1, 0, 0], [0, 1, 0], 0, 0], [[1, 0, 0], [0, 0, -1], [0, 1, 0], 1, 0], [[-1, 0, 0], [0, 0, 1], [0, 1, 0], 2, 0], [[0, -1, 0], [1, 0, 0], [0, 0, 1], 3, 0], [[0, 1, 0], [1, 0, 0], [0, 0, -1], 4, 0]];
  const [position, normal, uv, index] = [[], [], [], []];
  const deep = (u, v) => ease(clamp((p0 - Math.max(Math.abs(u), Math.abs(v))) / (p0 - p1)));
  const n = lines.length;
  for (const [out3, right, up, col, row] of faces) {
    const base = position.length / 3;
    for (const v of lines) for (const u of lines) {
      const e = [u, v, H].map((q) => clamp(q, -(H - R), H - R));
      const d = new THREE.Vector3(u - e[0], v - e[1], H - e[2]).normalize();
      const sunk = SINK * deep(u, v);
      const p = [e[0] + d.x * R, e[1] + d.y * R, e[2] + d.z * R - sunk];
      const h = 0.0003;
      if (Math.max(Math.abs(u), Math.abs(v)) < p0 + 0.0002) d.set(((deep(u + h, v) - deep(u - h, v)) * SINK) / (2 * h), ((deep(u, v + h) - deep(u, v - h)) * SINK) / (2 * h), 1).normalize();
      for (let k = 0; k < 3; k += 1) { position.push(right[k] * p[0] + up[k] * p[1] + out3[k] * p[2]); normal.push(right[k] * d.x + up[k] * d.y + out3[k] * d.z); }
      uv.push((col + 0.5 + (p[0] / S) * 0.99) / 5, 1 - (row + 0.5 - (p[1] / S) * 0.99) / 2);
    }
    for (let j = 0; j < n - 1; j += 1) for (let i = 0; i < n - 1; i += 1) { const a = base + j * n + i; index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}
// Lets a thing go to gold dust, grain by grain (gone 0 to 1), and burn from within (hot).
function dusty(material, gone, hot) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r);
    s.uniforms.uGone = gone;
    s.uniforms.uHot = hot;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOwn; uniform float uGone; uniform float uHot;
      float grainAt(vec3 p) { return fract(sin(dot(floor(p), vec3(12.99, 78.23, 37.72))) * 43758.5); }
      float softAt(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(grainAt(i), grainAt(i + vec3(1,0,0)), f.x), mix(grainAt(i + vec3(0,1,0)), grainAt(i + vec3(1,1,0)), f.x), f.y), mix(mix(grainAt(i + vec3(0,0,1)), grainAt(i + vec3(1,0,1)), f.x), mix(grainAt(i + vec3(0,1,1)), grainAt(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <opaque_fragment>', `
      if (uGone > 0.001) {
        float left = 0.42 * softAt(vOwn * 260.0) + 0.2 * grainAt(vOwn * 1500.0) + 0.38 * (0.5 - vOwn.y / 0.042) - uGone * 1.08 + 0.04;
        if (left < 0.0) discard;
        outgoingLight += vec3(1.5, 0.66, 0.08) * smoothstep(0.12, 0.0, left);
      }
      outgoingLight = mix(outgoingLight, vec3(1.25, 0.56, 0.06), uHot);
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'find-blocks';
  return material;
}

///////////////
// Poses
///////////////

const STEP = 0.0465;
const slot = (word, letter) => (word.indexOf(letter) - 3.5) * STEP;
const TURN = { letter: [0, 0, 0], wolf: [0, Math.PI, 0], moon: [0, -Math.PI / 2, 0], rose: [0, Math.PI / 2, 0], star: [Math.PI / 2, 0, 0], box: [-Math.PI / 2, 0, 0] };
// The wolf, standing and lying: where each block goes, which face it shows, how far it leans.
const STAND = { B: [-0.043, H, 0, 'star', 0], F: [0.043, H, 0, 'star', 0], A: [-0.043, H + S, 0, 'moon', 0], D: [0, H + S, 0, 'rose', 0], O: [0.043, H + S, 0, 'box', 0], W: [0.062, H + S * 2.04, 0.004, 'wolf', -0.06], L: [-0.083, H + S * 1.55, 0, 'star', 0.62] };
const LIE = { B: [-0.05, H, 0.045, 'star', 0], F: [0.052, H, 0.047, 'star', 0], A: [-0.043, H, 0, 'moon', 0], D: [0, H, 0, 'rose', 0], O: [0.043, H, 0, 'box', 0], W: [0.066, H + S * 1.02, 0.018, 'wolf', -0.1], L: [-0.092, H + 0.004, 0.006, 'star', 0.2] };
const turned = (face, lean) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), lean).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...TURN[face])));

export default {
  id: 'blocks',
  area: 'console',
  place: 'on the console first, then in six other rooms one after another',
  line: LINES[0],
  build() {
    const g = new THREE.Group();
    const map = sheetOf();
    const cubes = PAINT.map((_, c) => cube(c));
    const rub = canvasTex(128, 128, (pen, w) => {
      pen.fillStyle = '#FFFFFF';
      pen.fillRect(0, 0, w, w);
      for (let k = 0; k < 60; k += 1) { pen.fillStyle = 'rgba(' + (hash(k) > 0.5 ? '255,226,170,' : '70,40,20,') + 0.28 * hash(k * 3) + ')'; pen.fillRect(hash(k * 5) * w, hash(k * 7) * w, 2 + 22 * hash(k * 9), 0.8 + 1.4 * hash(k * 11)); }
    });
    const ears = shape([[-0.0082, 0], [0.0082, 0], [0.0052, 0.0068], [0.0008, 0.0128], [-0.0008, 0.0128], [-0.0052, 0.0068]]);
    const earWood = mat('#2B2A3C', { rough: 0.5 });
    const blocks = [...WORD].map((letter) => {
      const body = group(g, [0, H, 0]);
      const [gone, hot] = [{ value: 0 }, { value: 0 }];
      const wood = put(body, cubes[0], dusty(mat('#C9AE92', { rough: 0.55, map, shine: 0.62 }), gone, { value: 0 }));
      const outline = LETTERS[letter]();
      const face = cut(outline, 0.1, 0.02, 9);
      face.computeBoundingBox();
      const { min, max } = face.boundingBox;
      const tall = 0.0228;
      face.translate(-(min.x + max.x) / 2, -(min.y + max.y) / 2, 0);
      face.scale(tall, tall, 0.022);
      face.translate(0, 0, H - SINK - 0.0001);
      const uv = face.attributes.uv;
      for (let k = 0; k < uv.count; k += 1) uv.setXY(k, face.attributes.position.getX(k) / S + 0.5, face.attributes.position.getY(k) / S + 0.5);
      const paint = put(body, face, dusty(mat('#FFFFFF', { rough: 0.4, map: rub, shine: 0.8 }), gone, hot));
      const b = { letter, body, wood, paint, gone, hot, ears: null };
      if (letter === 'W') {
        // Two ears, for when it is the head; on the back of the block, which then is its front.
        b.ears = group(body, [0, H - 0.001, 0]);
        for (const s of [-1, 1]) put(b.ears, cut(ears, 0.006, 0.0012), earWood, [s * 0.0118, 0, -0.003], [0, 0, s * -0.14]);
        b.ears.visible = false;
      }
      return b;
    });
    const of = Object.fromEntries(blocks.map((b) => [b.letter, b]));
    const under = blocks.map((b) => ({ b, m: shade(g, H * 1.25, H * 1.25, 0.6) }));
    const glow = halo(g, GOLD, 0.075, [0, H, H + 0.004]);
    const sky = halo(g, '#FFB050', 0.03, [0, 0.12, -0.03]);
    const N = WORD.length * PER;
    const ink = motes(g, N, GOLD);
    const dust = motes(g, 260, GOLD);
    const hand = [...WORD].map(written);
    const play = clockwork();
    const state = { own: 0, lap: 0, shown: -1, act: 0, write: -1, wind: 0, puff: -1, puffs: [], rose: -1, wag: 0, lying: 0, tail: 0, ctx: null, painted: -1, wait: 0 };

    const at = (ctx) => (typeof ctx?.at === 'number' ? ctx.at : ctx?.station?.() ?? state.own) % 7;
    const paintAll = () => blocks.forEach((b, j) => { const c = (j + state.lap) % 4; b.wood.geometry = cubes[c]; b.paint.material.color.set(PAINT[c]); if (LOW) b.paint.material.emissive.set(PAINT[c]).multiplyScalar(0.3); });
    paintAll();
    // Everything put where it rests at station k.
    const settle = (k) => blocks.forEach((b, j) => {
      b.body.visible = k === 6 || j === k;
      b.body.position.set(k === 6 ? slot('BAD WOLF', b.letter) : 0, H, k === 6 ? 0.003 * (hash(j * 7) - 0.5) : 0);
      b.body.rotation.set(0, k === 6 ? 0.16 * (hash(j * 5) - 0.5) : 0, 0);
      b.body.scale.setScalar(1);
      b.gone.value = b.hot.value = 0;
      if (b.ears) b.ears.visible = false;
    });
    // A cloud of dust from a block's place, going up and off (way 1) or coming in to it (way -1).
    const puff = (x, y, seconds, way = 1, wait = 0) => play.go(seconds, (p) => { state.puffs = p < 1 ? [{ x, y, p, way }] : []; }, wait);
    const arrive = (k) => {
      settle(k);
      state.act = 0;
      const here = blocks.filter((b) => b.body.visible);
      for (const b of here) b.gone.value = 1;
      puff(0, H, 1.7, -1);
      here.forEach((b, i) => play.go(1.1, (p) => { b.gone.value = 1 - ease(p); b.body.position.y = H + 0.006 * (1 - ease(p)) ** 2; }, 0.65 + i * 0.07));
      [0, 5, 7, 12].forEach((n, i) => sounds.struck(1174 * 2 ** (n / 12), { at: 0.4 + i * 0.13, of: 'glass', level: 0.018, len: 0.9 }));
      sounds.thud(1.7, 0.03, 240);
    };
    const leave = () => {
      state.own = (at(state.ctx) + 1) % 7;
      if (state.own === 0) { state.lap += 1; paintAll(); }
      state.wait = 0.35;
      for (const b of blocks) b.body.visible = false;
      state.ctx?.flit?.();
    };
    const knock = (when, level = 0.05, f = 620) => { sounds.struck(f, { at: when, of: 'wood', level, len: 0.5 }); sounds.thud(when, level * 0.7, 190); };

    // One of seven: it rocks, tips, tumbles, burns, writes, and is gone.
    const send = (k) => {
      const { body, gone, hot } = blocks[k];
      const lean = (a) => { const s = Math.sign(a); const q = Math.abs(a); body.rotation.z = -a; body.position.x = s * (H - (H * Math.cos(q) - H * Math.sin(q))); body.position.y = H * Math.cos(q) + H * Math.sin(q); };
      play.go(0.55, (p) => lean(Math.sin(p * TAU * 1.5) * 0.17 * (1 - p * 0.4)));
      play.go(0.5, (p) => lean(0.72 * ease(p)), 0.55);
      play.go(0.95, (p) => {
        const e = mix(p, ease(p), 0.55);
        body.rotation.set(e * TAU, Math.sin(p * Math.PI) * 0.75, -0.72 * (1 - ease(clamp(p * 1.6))));
        body.position.set(mix(H - H * Math.cos(0.72) + H * Math.sin(0.72), 0, ease(p)), mix(H * (Math.cos(0.72) + Math.sin(0.72)), H, p) + 0.058 * 4 * p * (1 - p), 0);
      }, 1.05);
      play.go(0.4, (p) => { body.rotation.set(0, 0, 0); body.position.set(0, H, 0); lean(Math.sin(p * TAU) * 0.07 * (1 - p)); if (p === 1) lean(0); }, 2.0);
      [0.16, 0.36, 0.54].forEach((t, i) => knock(t, 0.028, 540 + i * 60));
      sounds.air(500, { at: 1.05, to: 1600, len: 0.7, level: 0.03, q: 1.4, attack: 0.2 });
      knock(2.0, 0.09, 480); knock(2.18, 0.035, 640);
      const from = 2.5;
      const pen = 0.34 * (k + 1);
      play.go(0.7, (p) => { hot.value = ease(p); }, from);
      play.go(pen + 1.0, (p) => { state.write = p * (pen + 1.0); state.count = k + 1; }, from + 0.3);
      const off = from + pen + 2.3;
      play.go(1.9, (p) => { state.wind = p; if (p === 1) state.write = -1; }, off);
      puff(0, H, 2.1, 1, off + 0.1);
      play.go(1.35, (p) => { gone.value = p * p * 0.4 + p * 0.6; }, off + 0.1);
      play.at(off + 2.3, () => { state.wind = 0; leave(); });
      sounds.tone(196, { at: from, to: 294, len: 1.6, level: 0.035, attack: 0.7, wave: 'triangle' });
      for (let i = 0; i <= k; i += 1) sounds.struck(659 * 2 ** ([0, 3, 7, 10, 12, 15, 19][i] / 12), { at: from + 0.8 + i * 0.34, of: 'glass', level: 0.034, len: 1.5 });
      sounds.air(900, { at: off, to: 3800, len: 1.9, level: 0.035, q: 0.8, attack: 0.7 });
    };
    // A block hops to a place in an arc and turns as it goes, those to the right passing in front.
    const hop = (b, to, seconds, wait, high = 0.05) => {
      let from = null;
      const turn = to.turn ?? turned('letter', 0);
      play.go(seconds, (p) => {
        from ??= { p: b.body.position.clone(), q: b.body.quaternion.clone() };
        const e = ease(p);
        const way = to.x - from.p.x;
        b.body.position.set(mix(from.p.x, to.x, e), mix(from.p.y, to.y ?? H, e) + high * 4 * p * (1 - p), mix(from.p.z, to.z ?? 0, e) + Math.sign(way) * Math.min(0.05, Math.abs(way)) * bump(p));
        b.body.quaternion.slerpQuaternions(from.q, turn, e);
        if (p < 1) b.body.rotateZ(-Math.sign(way) * bump(p) * 0.4);
      }, wait);
      knock(wait + seconds, 0.034, 460 + 300 * hash(b.letter.charCodeAt(0)));
    };
    // Far off and gentle: up, held, and down again, with another answering.
    const howl = (when, level = 0.04, f = 330) => {
      sounds.tone(f * 0.75, { at: when, to: f * 1.33, len: 0.75, level: level * 0.7, attack: 0.35, wave: 'triangle', band: 900 });
      sounds.tone(f * 1.33, { at: when + 0.45, to: f * 1.26, len: 1.7, level, attack: 0.3, vib: [4.6, 5], wave: 'triangle', band: 900 });
      sounds.tone(f * 1.26, { at: when + 1.6, to: f * 0.8, len: 1.3, level: level * 0.6, attack: 0.3, wave: 'triangle', band: 800 });
    };
    const spell = () => {
      ['FLOW BAD', 'OLD WAFB', 'DAB FLOW', 'BAD WOLF'].forEach((word, n) => blocks.forEach((b, j) => hop(b, { x: slot(word, b.letter) }, 0.6, 0.15 + n * 1.12 + hash(j * 3 + n) * 0.2, 0.03 + 0.045 * hash(j + n * 5))));
      const from = 4.6;
      blocks.forEach((b, j) => play.go(4.6, (p) => { b.hot.value = ease(clamp(p * 7)) * (1 - ease(clamp((p - 0.8) * 5))); }, from + j * 0.09));
      play.go(5.6, (p) => { state.rose = p < 1 ? p : -1; }, from + 0.6);
      for (let i = 0; i < 7; i += 1) sounds.struck(523 * 2 ** ([0, 3, 7, 10, 12, 15, 19][i] / 12), { at: from + i * 0.09, of: 'glass', level: 0.03, len: 1.8 });
      sounds.tone(131, { at: from, to: 196, len: 4.5, level: 0.03, attack: 1.4, wave: 'triangle' });
      howl(from + 1.3);
      howl(from + 3.2, 0.02, 392);
    };
    const pose = (set, seconds, step, high, lead = 0) => blocks.forEach((b, j) => { const [x, y, z, face, lean] = set[b.letter]; hop(b, { x, y, z, turn: turned(face, lean) }, seconds, 'BFADOWL'.indexOf(b.letter) * step + 0.05 + (j > 0 && j < 6 ? lead : 0), high); });
    const wolf = () => {
      // All but the legs step back out of the way, then climb up one by one.
      for (const l of 'ADWOL') hop(of[l], { x: of[l].body.position.x, z: -0.07 }, 0.36, 0, 0.012);
      pose(STAND, 0.75, 0.24, 0.05, 0.1);
      play.go(0.5, (p) => { of.W.ears.visible = true; of.W.ears.scale.set(1, Math.max(0.01, ease(p) + 0.25 * bump(p)), 1); }, 2.3);
      play.go(3.3, (p) => { state.wag = Math.sin(clamp(p * 5) * Math.PI / 2) * (1 - ease(clamp((p - 0.86) / 0.14))); }, 2.6);
      for (let i = 0; i < 11; i += 1) knock(2.8 + i * 0.27, 0.012, 760 + 90 * (i % 2));
      howl(2.7, 0.03, 392);
      play.at(5.95, () => pose(LIE, 0.8, 0.07, 0.014));
      play.go(1, () => {}, 6.2);
      sounds.air(420, { at: 7.0, to: 190, len: 1.1, level: 0.035, q: 1, attack: 0.3, kind: 'lowpass' });
      play.go(0.2, () => { state.lying = 1; }, 7.4);
    };
    const gather = () => {
      state.lying = 0;
      blocks.forEach((b, j) => {
        hop(b, { x: 0, y: H }, 0.8, 0.1 + j * 0.13, 0.05 + j * 0.006);
        if (b.letter !== 'B') play.go(0.5, (p) => { b.gone.value = ease(p); }, 0.55 + j * 0.13);
      });
      play.go(0.3, (p) => { of.W.ears.scale.y = Math.max(0.01, 1 - p); if (p === 1) of.W.ears.visible = false; }, 0);
      puff(0, H, 2.2, 1, 1.0);
      play.go(0.5, (p) => { of.B.hot.value = ease(p); }, 1.8);
      play.go(1.3, (p) => { of.B.gone.value = p; }, 2.7);
      puff(0, H, 1.9, 1, 3.3);
      play.at(5.3, leave);
      sounds.tune([19, 15, 12, 10, 7, 3, 0], 0.13, 523, { at: 1.3, of: 'glass', level: 0.03, len: 1.2 });
      sounds.air(900, { at: 2.8, to: 3600, len: 1.8, level: 0.03, q: 0.8, attack: 0.6 });
    };

    return {
      group: g,
      line: (ctx) => { const k = at(ctx); return k < 6 ? LINES[k] : ['Seven blocks. They know what they spell', 'They can be kinder than that. Ask', 'Good wolf. One more and it starts again'][state.act]; },
      click(part, ctx) {
        if (play.busy || state.wait > 0) return;
        state.ctx = ctx;
        const k = at(ctx);
        if (state.shown !== k) { state.shown = k; state.act = 0; settle(k); }
        if (k < 6) { send(k); return; }
        [spell, wolf, gather][state.act]();
        state.act = (state.act + 1) % 3;
      },
      frame(t, dt, ctx) {
        state.ctx = ctx;
        play.tick(t);
        const k = at(ctx);
        // Newly come to a room, it grows out of a pinch of dust.
        if (state.wait > 0) { state.wait -= Math.min(dt, 0.1); if (state.wait <= 0) { state.wait = 0; state.shown = k; arrive(k); } } else if (!play.busy && state.shown !== k) {
          const first = state.shown < 0 && !(ctx.flit && k > 0);
          state.shown = k;
          state.act = 0;
          if (first) settle(k); else arrive(k);
        }
        // The tail wags; lying down, it still beats now and then.
        if (state.wag > 0.001 || state.lying) {
          const now = state.lying && !play.busy ? 0.35 * Math.max(0, Math.sin(t * 0.7)) ** 6 : state.wag;
          const set = play.busy && !state.lying ? STAND.L : LIE.L;
          if (state.wag > 0.001 || !play.busy) {
            of.L.body.quaternion.copy(turned('star', set[4] + Math.sin(t * 11.6) * 0.34 * now));
            of.W.body.quaternion.copy(turned('wolf', (state.lying ? LIE : STAND).W[4] + Math.sin(t * (state.lying ? 0.9 : 5.8)) * (state.lying ? 0.03 : 0.07 * now)));
          }
        }
        for (const { b, m } of under) {
          const up = Math.max(0, b.body.position.y - H);
          m.visible = b.body.visible;
          m.position.set(b.body.position.x, 0.0012, b.body.position.z);
          m.material.opacity = 0.62 * (1 - b.gone.value) * clamp(1 - up / 0.07);
          m.scale.setScalar(1 + up * 5);
        }
        const lone = blocks[Math.min(k, 5)];
        glow.position.set(k < 6 ? lone.body.position.x : 0, H, H + 0.006);
        glow.material.opacity = k < 6 ? 0.5 * lone.hot.value * (1 - lone.gone.value) * (0.9 + 0.1 * Math.sin(t * 13)) : 0;
        // The rose: five rings of petals that open, turn a little, and fold to a bud again.
        const r = state.rose;
        const open = r < 0 ? 0 : ease(clamp(r / 0.34)) * (1 - ease(clamp((r - 0.74) / 0.24)));
        sky.material.opacity = 0.42 * open;
        sky.scale.setScalar(0.03 + 0.39 * open);
        ink.color.set(r < 0 ? GOLD : '#FF7A4C');
        for (let i = 0; i < N; i += 1) {
          if (r >= 0) {
            const ringAt = i % 5;
            const a = ((Math.floor(i / 5) + 0.5) / (N / 5)) * TAU;
            const petals = 5;
            const lobe = Math.abs(Math.cos((a * petals) / 2 + ringAt * 1.3)) ** 0.55;
            const far = (0.006 + 0.0125 * ringAt) * (0.68 + 0.42 * lobe) * (0.12 + 0.88 * open);
            const spin = a + (1 - open) * (2 + ringAt * 0.5) + t * 0.05;
            const rise = ease(clamp(r / 0.18));
            ink.set(i, Math.cos(spin) * far, mix(0.03, 0.128, rise) + Math.sin(spin) * far * 0.92, 0.012 * open * (1 - ringAt / 5), 0.0052, clamp(open * 1.6) * (0.75 + 0.25 * Math.sin(t * 5 + i)));
            continue;
          }
          const n = Math.floor(i / PER);
          const count = state.count ?? 0;
          if (state.write < 0 || n >= count) { ink.set(i, 0, 0, 0, 0, 0); continue; }
          const [hx, hy] = hand[n][i % PER];
          const born = (n + (i % PER) / PER) * 0.34;
          const p = clamp((state.write - born) / 0.62);
          if (p <= 0) { ink.set(i, 0, 0, 0, 0, 0); continue; }
          const e = 1 - (1 - p) ** 3;
          const place = (q) => q + (q > 2 ? 0.45 : 0);
          const wide = (place(count - 1) + 0.72) * 0.03;
          const [tx, ty] = [place(n) * 0.03 + hx * 0.03 - wide / 2, 0.066 + hy * 0.034];
          const [h1, h2] = [hash(i * 3.7), hash(i * 5.9)];
          const w = ease(clamp(state.wind * 1.9 - (1 - tx / 0.24 - 0.5) * 0.35 - h1 * 0.4));
          const curl = Math.sin(p * Math.PI) * 0.016;
          ink.set(i, mix((h1 - 0.5) * 0.018, tx, e) + Math.sin(p * 7 + h1 * 6) * curl + w * (0.1 + 0.08 * h2), mix(H + (h2 - 0.5) * 0.018, ty, e) + w * (0.03 * h1 + 0.02 * Math.sin(w * 5 + h2 * 6)) + Math.sin(t * 2 + i * 0.4) * 0.0004, mix(H + 0.001, 0.012, e) + Math.cos(p * 7 + h1 * 6) * curl * 0.6 + w * 0.03 * (h2 - 0.5), 0.0046 + 0.0022 * (1 - e), (0.8 + 0.2 * Math.sin(t * 9 + i * 2)) * (1 - w));
        }
        ink.done();
        // Loose dust: a cloud coming or going; a few grains always about a burning letter.
        const [cloudy] = state.puffs;
        for (let i = 0; i < dust.n; i += 1) {
          const [h1, h2, h3, h4] = [hash(i * 1.7), hash(i * 2.9), hash(i * 4.3), hash(i * 6.1)];
          if (cloudy) {
            const p = clamp((cloudy.way > 0 ? cloudy.p : 1 - cloudy.p) * 1.6 - (1 - h2) * 0.5);
            const e = p * p * 0.4 + p * 0.6;
            const wide = k === 6 && cloudy.way < 0 ? 0.36 : S;
            const a = h4 * TAU + p * 3;
            const push = cloudy.way > 0 ? 0.13 : 0;
            dust.set(i, cloudy.x + (h1 - 0.5) * wide + Math.cos(a) * 0.028 * e + push * e * e * (0.5 + h3), cloudy.y + (h2 - 0.5) * S + e * 0.055 * (0.3 + h4), (h3 - 0.5) * S + Math.sin(a) * 0.028 * e, 0.0022 + 0.0026 * h4, p > 0 ? clamp(p * 9) * (1 - p) * 1.1 : 0);
          } else if (r >= 0 && i < 130) {
            // Gold pours off the row and up.
            const p = (h1 + t * (0.22 + 0.2 * h2)) % 1;
            dust.set(i, (h3 - 0.5) * 0.34 * (1 - 0.6 * p), 0.03 + p * 0.12, H + 0.004 - p * 0.02 + 0.01 * Math.sin(t + i), 0.0022 + 0.0024 * h4, open * bump(p));
          } else dust.set(i, 0, 0, 0, 0, 0);
        }
        dust.done();
      },
    };
  },
};
