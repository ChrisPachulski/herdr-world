// A burgundy silk bow tie, properly tied, standing as if round a collar that has gone out for the evening:
// one long strip of ribbed silk with a brass slide on its band. The first click undoes it, and it lies as
// a ribbon; the second has it tie itself, over, under and through, too small, then pulled out straight and
// very pleased; the third sets it wondering about spots, stripes and tartan, and each time round it settles
// on another. In flight its two ends flutter.
import { THREE, metals, put, group, shade, clockwork, spring, sounds, canvasTex, dataTex, carry, cut, shape, roundRect, hash, mix, ease, back, bump, clamp, TAU, LOW } from './craft.js';

const TILE = 0.042;                                 // how much silk one drawing covers
const HALF = 0.00055;                               // half the thickness of the silk
const ACROSS = 10;                                  // steps over its width
const STEPS = [3, 4, 5, 5, 8, 6, 8, 5, 6, 7, 8];   // steps along it from one key to the next
const BACK = 0.04;                                  // how far the bow stands before the middle

// The silk. Each key of a pose: place, which way the width runs, width, pleats, belly, which way it swells.
// Keys run from the middle of the band to the end of one side; the other side is its mirror.
const WIDE = [0.018, 0.018, 0.018, 0.017, 0.013, 0.035, 0.05, 0.052, 0.046, 0.013, 0.036, 0.055];
const collar = [[0, 0.0105, -0.1], [0.04, 0.0105, -0.089], [0.056, 0.0115, -0.052], [0.036, 0.021, -0.016]];
const tied = (side, size = 1) => {
  const c = 0.0295;
  const x = (v) => v * size;
  return [
    ...collar.map((p) => ({ p, a: [0, 1, 0], d: [0, 0, 1], pleat: 0, belly: 0 })),
    { p: [0.003, c, -0.001], a: [0, 1, 0], pleat: 0.0013, belly: 0.001 },
    { p: [x(0.027), c + 0.0003, 0.0085], a: [0.03, 1, 0], pleat: 0.0017, belly: 0.0035 },
    { p: [x(0.05), c + 0.0006, 0.0075], a: [0.05, 1, 0], pleat: 0.0006, belly: 0.0025 },
    { p: [x(0.0575), c + 0.0006, 0.0005], a: [0.05, 1, 0], pleat: 0.0002, belly: 0 },
    { p: [x(0.049), c, -0.0055], a: [0.02, 1, 0], pleat: 0.0004, belly: -0.001 },
    { p: [0.004, c, -0.0035], a: [0, 1, 0], pleat: 0.001, belly: 0 },
    { p: [x(0.034), c + side * 0.0012, -0.0085], a: [-0.08 * side, 1, 0], pleat: 0.0012, belly: 0.001 },
    { p: [x(0.0635), c + 0.0012 + side * 0.0012, -0.0125], a: [-0.13 * side, 1, -0.05], pleat: 0.0007, belly: 0.0015 },
  ].map((k, i) => ({ d: [0, 0, 1], ...k, w: WIDE[i] * (i > 4 && i !== 9 ? mix(0.55, 1, (size - 0.5) * 2) : 1) }));
};
const loose = (side) => {
  const s = side > 0 ? 1 : 0;
  const at = [[0, 0.0012, -0.098], [0.043, 0.0012, -0.087], [0.06, 0.0014, -0.055], [0.05, 0.003, -0.024], [0.038, 0.007, -0.004], [0.037, 0.0028, 0.016 + s * 0.004], [0.043, 0.0075, 0.036 + s * 0.005], [0.055, 0.0028, 0.05 + s * 0.006], [0.07, 0.007, 0.056 + s * 0.01], [0.084, 0.0026, 0.054 + s * 0.017], [0.097, 0.0055, 0.05 + s * 0.025], [0.113, 0.0016, 0.048 + s * 0.037]];
  return at.map((p, i) => {
    const [q, r] = [at[Math.max(0, i - 1)], at[Math.min(11, i + 1)]];
    const [tx, tz] = i ? [r[0] - q[0], r[2] - q[2]] : [1, 0];
    const l = Math.hypot(tx, tz);
    return { p, a: [-tz / l, 0, tx / l], d: [0, 1, 0], w: WIDE[i] * (i > 4 ? 0.86 : 1), pleat: i > 3 ? [0.0011, 0.0007, 0.0004, 0.0003][i % 4] : 0, belly: i > 4 ? 0.0016 : 0.0012 };
  });
};
// Two ends up on their tails, looking for each other.
const risen = () => [
  ...collar.map((p) => ({ p, a: [0, 1, 0] })),
  { p: [0.021, 0.027, -0.002], a: [0.6, 0.8, 0] }, { p: [0.029, 0.042, 0.002], a: [1, 0.15, 0] }, { p: [0.041, 0.06, 0.004], a: [1, -0.3, 0] }, { p: [0.046, 0.077, 0.002], a: [1, 0, 0] },
  { p: [0.041, 0.093, 0.001], a: [1, 0.3, 0] }, { p: [0.034, 0.106, 0.006], a: [1, 0.3, 0] }, { p: [0.03, 0.12, 0.013], a: [1, 0.2, 0] }, { p: [0.025, 0.137, 0.024], a: [1, 0.25, 0] },
].map((k, i) => ({ d: [0, 0, 1], w: WIDE[i] * (i > 4 ? 0.8 : 1), pleat: i > 3 ? 0.0008 : 0, belly: i > 4 ? 0.002 : 0, ...k }));
// One over the other.
const crossed = (side) => {
  const z = side > 0 ? 1 : -0.7;
  return [
    ...collar.map((p) => ({ p, a: [0, 1, 0] })),
    { p: [0.006, 0.026, 0.002 * z], a: [-0.2, 1, 0] }, { p: [-0.009, 0.034, 0.009 * z], a: [0.4, 1, 0] }, { p: [-0.024, 0.044, 0.012 * z], a: [0.5, 1, 0] }, { p: [-0.038, 0.052, 0.013 * z], a: [0.4, 1, 0] },
    { p: [-0.05, 0.056, 0.012 * z], a: [0.1, 1, 0] }, { p: [-0.061, 0.055, 0.01 * z], a: [-0.2, 1, 0] }, { p: [-0.072, 0.049, 0.01 * z], a: [-0.5, 1, 0] }, { p: [-0.084, 0.038, 0.012 * z], a: [-0.7, 1, 0] },
  ].map((k, i) => ({ d: [0, 0, 1], w: WIDE[i] * (i > 4 ? 0.7 : 1), pleat: i > 3 ? 0.0009 : 0, belly: i > 4 ? 0.0015 : 0, ...k }));
};

const flat = (k) => [...k.p, ...k.a, k.w, k.pleat, k.belly, ...k.d];
const smooth = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const ONE = STEPS.reduce((n, s) => n + s, 0);
const ROWS = ONE * 2 + 1;
const COLS = ACROSS + 1;
// Where every point of the silk's middle lies in a pose.
function laid(pose) {
  const grid = new Float32Array(ROWS * COLS * 3);
  for (const side of [1, -1]) {
    const keys = pose(side).map(flat);
    const first = keys[1].map((v, n) => ([0, 3, 9].includes(n) ? -v : v));   // the mirror, past the middle
    let row = 0;
    STEPS.forEach((steps, k) => {
      const [a, b, c, d] = [k ? keys[k - 1] : first, keys[k], keys[k + 1], keys[Math.min(keys.length - 1, k + 2)]];
      for (let s = k ? 1 : 0; s <= steps; s += 1) {
        const v = b.map((_, n) => smooth(a[n], b[n], c[n], d[n], s / steps));
        const i = ONE + side * row;
        const l = Math.hypot(v[3], v[4], v[5]);
        for (let j = 0; j < COLS; j += 1) {
          const e = (j / ACROSS) * 2 - 1;
          const swell = v[7] * Math.cos(e * Math.PI * 2.5 + side * 0.5) + v[8] * (1 - e * e);
          for (let n = 0; n < 3; n += 1) grid[(i * COLS + j) * 3 + n] = v[n] * (n ? 1 : side) + ((v[3 + n] * (n ? 1 : side)) / l) * e * v[6] * 0.5 + v[9 + n] * swell + (n === 2 ? BACK : 0);
        }
        row += 1;
      }
    });
  }
  return grid;
}

///////////////
// Patterns
///////////////

const N = 256;
const ground = (pen, w, h, ink) => {
  pen.fillStyle = ink;
  pen.fillRect(0, 0, w, h);
  // The ribs of the weave, and threads a little lighter and darker than their neighbours.
  for (let y = 0; y < h; y += 4) { pen.fillStyle = 'rgba(0,0,0,0.2)'; pen.fillRect(0, y, w, 1.4); pen.fillStyle = 'rgba(255,220,210,' + (0.03 + 0.06 * hash(y)) + ')'; pen.fillRect(0, y + 2, w, 1.2); }
  for (let x = 0; x < w; x += 2) { pen.fillStyle = 'rgba(0,0,0,' + 0.1 * hash(x * 1.7) + ')'; pen.fillRect(x, 0, 1, h); }
};
const PATTERNS = [
  (pen, w, h) => ground(pen, w, h, '#500918'),
  (pen, w, h) => {
    ground(pen, w, h, '#101A42');
    const s = w / 6;
    for (let i = 0; i <= 6; i += 1) for (let j = 0; j <= 6; j += 1) {
      const [x, y] = [i * s, j * s + 0];
      if ((i + j) % 2) continue;
      pen.fillStyle = '#D9CDB2'; pen.beginPath(); pen.arc(x, y, s * 0.3, 0, TAU); pen.fill();
      pen.strokeStyle = 'rgba(120,100,70,0.45)'; pen.lineWidth = 1;
      for (let k = -4; k <= 4; k += 1) { pen.beginPath(); pen.moveTo(x - s * 0.26, y + k * 3); pen.lineTo(x + s * 0.26, y + k * 3); pen.stroke(); }
    }
  },
  (pen, w, h) => {
    ground(pen, w, h, '#0F342E');
    const s = w / 4;
    for (let k = -5; k < 9; k += 1) for (const [off, wide, ink] of [[0, 0.17, '#C9973C'], [0.36, 0.05, '#D8CBAA']]) {
      pen.strokeStyle = ink; pen.lineWidth = s * wide; pen.beginPath(); pen.moveTo((k + off) * s, -4); pen.lineTo((k + off) * s + h + 8, h + 4); pen.stroke();
    }
    for (let y = 0; y < h; y += 4) { pen.fillStyle = 'rgba(0,0,0,0.14)'; pen.fillRect(0, y, w, 1.4); }
  },
  (pen, w, h) => {
    ground(pen, w, h, '#7C1119');
    const s = w / 2;
    for (const turn of [0, 1]) for (let k = 0; k < 2; k += 1) for (const [at, wide, ink] of [[0.5, 0.36, 'rgba(18,44,40,0.62)'], [0.5, 0.035, 'rgba(240,205,90,0.9)'], [0.04, 0.03, 'rgba(245,235,215,0.85)'], [0.12, 0.05, 'rgba(20,30,70,0.6)']]) {
      pen.fillStyle = ink;
      const a = (k + at - wide / 2) * s;
      if (turn) pen.fillRect(0, a, w, wide * s); else pen.fillRect(a, 0, wide * s, h);
    }
    for (let k = -w; k < w; k += 5) { pen.strokeStyle = 'rgba(0,0,0,0.13)'; pen.lineWidth = 1.3; pen.beginPath(); pen.moveTo(k, 0); pen.lineTo(k + h, h); pen.stroke(); }
  },
];

export default {
  id: 'bowtie',
  area: 'wardrobe',
  place: 'on the edge of the chaise\'s side trunk',
  line: 'A bow tie. It has been told it is cool',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const under = shade(g, 0.066, 0.05, 0.6, [0, -0.008]);
    const body = group(g);

    // One material for all the silk: it holds two patterns, the new one spreading out from the knot.
    const wrap = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
    const prints = PATTERNS.map((draw) => wrap(canvasTex(N, N, draw)));
    const silk = new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', map: prints[0], roughness: 0.34, specularIntensity: 0.5 });
    if (!LOW) {
      silk.normalMap = wrap(dataTex(64, 256, (pen, w, h) => { for (let y = 0; y < h; y += 1) { const s = Math.sin((y / 4) * TAU); pen.fillStyle = 'rgb(128,' + Math.round(128 + 70 * s) + ',235)'; pen.fillRect(0, y, w, 1); } }));
      silk.normalScale.set(0.22, 0.22);
    }
    carry(silk, 0.85);
    let lying = 0;                                  // flat on its back it faces the lamps, so it mirrors less of them
    const next = { value: prints[0] };
    const wipe = { value: 0 };
    silk.onBeforeCompile = (s) => {
      s.uniforms.uNext = next;
      s.uniforms.uWipe = wipe;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLies;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLies = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLies;\nuniform sampler2D uNext;\nuniform float uWipe;').replace('#include <map_fragment>', [
        '#ifdef USE_MAP',
        'vec4 was = texture2D( map, vMapUv );',
        'vec4 will = texture2D( uNext, vMapUv );',
        'float far = length( vLies - vec3( 0.0, 0.0295, 0.045 ) ) + 0.0025 * sin( vLies.y * 420.0 + vLies.x * 160.0 );',
        'float gone = uWipe * 0.19 - far;',
        'diffuseColor *= mix( was, will, smoothstep( 0.0, 0.003, gone ) );',
        'diffuseColor.rgb += vec3( 0.55, 0.4, 0.2 ) * smoothstep( 0.004, 0.0, abs( gone - 0.001 ) ) * step( 0.001, uWipe ) * step( uWipe, 0.999 );',
        '#endif',
      ].join('\n'));
    };
    silk.customProgramCacheKey = () => 'find-bowtie';

    // A strip of silk with two faces and a rolled edge, written afresh whenever it moves.
    const strip = (rows, cols) => {
      const geometry = new THREE.BufferGeometry();
      const ring = cols * 2;
      const [place, turn, uv] = [3, 3, 2].map((n) => new THREE.BufferAttribute(new Float32Array(rows * ring * n), n).setUsage(THREE.DynamicDrawUsage));
      const index = [];
      for (let i = 0; i < rows - 1; i += 1) for (let j = 0; j < ring; j += 1) { const [a, b] = [i * ring + j, i * ring + ((j + 1) % ring)]; index.push(a, a + ring, b, b, a + ring, b + ring); }
      for (const i of [0, rows - 1]) for (let j = 0; j < cols - 1; j += 1) { const q = [i * ring + j, i * ring + j + 1, i * ring + ring - 1 - j, i * ring + ring - 2 - j]; index.push(...(i ? [q[0], q[2], q[1], q[1], q[2], q[3]] : [q[0], q[1], q[2], q[1], q[3], q[2]])); }
      geometry.setIndex(index);
      geometry.setAttribute('position', place); geometry.setAttribute('normal', turn); geometry.setAttribute('uv', uv);
      const write = (grid, half) => {
        for (let i = 0; i < rows; i += 1) for (let j = 0; j < cols; j += 1) {
          const q = (i * cols + j) * 3;
          const [u0, u1] = [(Math.max(0, i - 1) * cols + j) * 3, (Math.min(rows - 1, i + 1) * cols + j) * 3];
          const [v0, v1] = [(i * cols + Math.max(0, j - 1)) * 3, (i * cols + Math.min(cols - 1, j + 1)) * 3];
          const [ux, uy, uz] = [grid[u1] - grid[u0], grid[u1 + 1] - grid[u0 + 1], grid[u1 + 2] - grid[u0 + 2]];
          const [vx, vy, vz] = [grid[v1] - grid[v0], grid[v1 + 1] - grid[v0 + 1], grid[v1 + 2] - grid[v0 + 2]];
          let [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
          const l = Math.hypot(x, y, z) || 1;
          x /= l; y /= l; z /= l;
          const h = half * (j === 0 || j === cols - 1 ? 0.45 : 1);
          const [top, low] = [i * ring + j, i * ring + ring - 1 - j];
          place.setXYZ(top, grid[q] + x * h, grid[q + 1] + y * h, grid[q + 2] + z * h);
          place.setXYZ(low, grid[q] - x * h, grid[q + 1] - y * h, grid[q + 2] - z * h);
          turn.setXYZ(top, x, y, z);
          turn.setXYZ(low, -x, -y, -z);
        }
        place.needsUpdate = true;
        turn.needsUpdate = true;
      };
      const mesh = put(body, geometry, silk);
      mesh.frustumCulled = false;
      return { mesh, uv, ring, write, geometry };
    };

    const poses = { tied: laid((s) => tied(s)), small: laid((s) => tied(s, 0.5)), loose: laid(loose), risen: laid(risen), crossed: laid(crossed) };
    const ribbon = strip(ROWS, COLS);
    // The drawing lies on the silk as it was cut: measured along the tied one.
    let run = 0;
    for (let i = 0; i < ROWS; i += 1) {
      const m = (n) => poses.tied[(i * COLS + ACROSS / 2) * 3 + n] - poses.tied[(Math.max(0, i - 1) * COLS + ACROSS / 2) * 3 + n];
      run += Math.hypot(m(0), m(1), m(2)) / TILE;
      const at = i * COLS * 3;
      const wide = Math.hypot(poses.tied[at + 30] - poses.tied[at], poses.tied[at + 31] - poses.tied[at + 1], poses.tied[at + 32] - poses.tied[at + 2]) / TILE;
      for (let j = 0; j < COLS; j += 1) for (const v of [j, ribbon.ring - 1 - j]) ribbon.uv.setXY(i * ribbon.ring + v, run, 0.5 + (j / ACROSS - 0.5) * wide);
    }

    // The knot: a turn of the same silk, folded, that rolls itself up and lets itself go.
    const [KR, KC] = [29, 11];
    const knot = strip(KR, KC);
    const kgrid = new Float32Array(KR * KC * 3);
    for (let i = 0; i < KR; i += 1) for (let j = 0; j < KC; j += 1) for (const v of [j, knot.ring - 1 - j]) knot.uv.setXY(i * knot.ring + v, 0.2 + (j / 10) * 0.42, (i / (KR - 1)) * 1.3);
    const roll = (k, swell) => {
      knot.mesh.visible = k > 0.03;
      if (!knot.mesh.visible) return;
      const size = Math.min(1, k * 2.2) * swell;
      for (let i = 0; i < KR; i += 1) for (let j = 0; j < KC; j += 1) {
        const a = (i / (KR - 1) - 0.5) * TAU * k;
        const e = (j / (KC - 1)) * 2 - 1;
        const r = (1 - 0.34 * Math.abs(e) ** 5 + 0.032 * Math.cos(e * Math.PI * 2.5 + 0.6 + 0.5 * Math.sin(a))) / k;
        const q = (i * KC + j) * 3;
        kgrid[q] = -e * 0.0083 * size * (1 + 0.14 * Math.abs(Math.sin(a)) ** 2) + Math.sin(a) * 0.0006;
        kgrid[q + 1] = 0.0295 + Math.sin(a) * 0.0118 * size * r - (1 - k) * 0.006;
        kgrid[q + 2] = BACK + 0.003 + (Math.cos(a) * r - 1 / k + 1) * 0.0095 * size;
      }
      knot.write(kgrid, 0.0006);
    };

    // The brass slide on its band.
    const slide = group(body);
    put(slide, cut(shape(roundRect(0.0125, 0.0208, 0.0022), [new THREE.Path(roundRect(0.0082, 0.0182, 0.0012).getPoints(4).reverse())]), 0.0016, 0.0004, 6), metals.brass(), [0, 0, 0.0004]);
    put(slide, new THREE.CapsuleGeometry(0.0008, 0.0178, 4, 10), metals.brass(), [0, 0, 0.0014]);
    const ride = ONE - 2;                          // the row of the silk it sits on
    const frameAt = new THREE.Matrix4();
    const [vx, vy, vz, va] = [0, 0, 0, 0].map(() => new THREE.Vector3());

    const now = Float32Array.from(poses.tied);
    const from = Float32Array.from(poses.tied);
    const shown = new Float32Array(now.length);
    const state = { count: 0, curl: 1, print: 0, round: 0, air: 0, puff: 0, turn: 0, tap: 0, fresh: true, loose: false, standing: false };
    const tilt = spring(0, 15, 0.22);
    const proud = spring(0, 13, 0.32);
    const swell = spring(1, 16, 0.3);

    // From where the silk is to another pose, its ends first (lead 1) or its band first (lead -1).
    const go = (pose, seconds, wait, { lead = 0, lift = 0, how = ease, one = 0 } = {}) => play.go(seconds, (() => {
      let began = false;
      return (p) => {
        if (!began) { from.set(now); began = true; }
        for (let i = 0; i < ROWS; i += 1) {
          const u = Math.abs(i - ONE) / ONE;
          const late = (lead > 0 ? 1 - u : lead < 0 ? u : 0) * 0.35 + (one && Math.sign(i - ONE) === one ? 0.3 : 0);
          const e = p === 1 ? 1 : how(clamp((p - late) / (1 - (lead ? 0.35 : 0) - (one ? 0.3 : 0))));
          const up = lift * Math.sin(clamp(e) * Math.PI) * u;
          for (let q = i * COLS * 3; q < (i + 1) * COLS * 3; q += 3) for (let n = 0; n < 3; n += 1) now[q + n] = mix(from[q + n], poses[pose][q + n], e) + (n === 1 ? up : 0);
          // Turning over, the silk keeps its width.
          const [a, b] = [i * COLS * 3, (i * COLS + ACROSS) * 3];
          const wide = (g) => Math.hypot(g[b] - g[a], g[b + 1] - g[a + 1], g[b + 2] - g[a + 2]);
          const has = wide(now);
          const k = e > 0 && e < 1 && has > 1e-5 ? clamp(mix(wide(from), wide(poses[pose]), e) / has, 1, 6) : 1;
          if (k > 1) { const m = (i * COLS + ACROSS / 2) * 3; const c = [now[m], now[m + 1], now[m + 2]]; for (let q = a; q <= b; q += 3) for (let n = 0; n < 3; n += 1) now[q + n] = c[n] + (now[q + n] - c[n]) * k; }
        }
      };
    })(), wait);
    const silken = (at, len, level = 0.05, f = 2400, to = 5200) => { sounds.air(f, { at, to, len, level, q: 0.8, attack: len * 0.35 }); sounds.air(f * 2.4, { at: at + 0.02, to: to * 1.4, len: len * 0.8, level: level * 0.4, q: 0.6, attack: len * 0.3 }); };

    const undo = () => {
      state.loose = true;
      state.standing = false;
      play.go(0.3, (p) => { swell.to = 1 + 0.2 * ease(p); });
      go('crossed', 0.55, 0.2, { lead: 1, lift: 0.012 });
      play.go(0.4, (p) => { state.curl = 1 - ease(p); }, 0.25);
      go('loose', 0.95, 0.72, { lead: -1, lift: 0.014 });
      play.at(1.7, () => { swell.to = 1; });
      silken(0.05, 0.6, 0.06, 5200, 1900);
      silken(0.7, 0.75, 0.035, 2600, 900);
      sounds.tone(420, { at: 1.35, to: 250, len: 0.35, level: 0.025, attack: 0.06 });
    };
    const tie = () => {
      play.at(0.45, () => { state.standing = true; });
      go('risen', 0.95, 0, { lead: 1, lift: 0.006, how: back });
      silken(0, 0.5, 0.035);
      sounds.tone(330, { at: 0.2, to: 520, len: 0.4, level: 0.025, attack: 0.08 });
      go('crossed', 0.55, 1.15, { one: -1, lift: 0.01 });                       // over, and under
      silken(1.15, 0.25, 0.045); silken(1.42, 0.25, 0.045, 1900, 3800);
      go('small', 0.75, 1.85, { lead: -1, one: 1, lift: 0.008 });               // and through
      play.go(0.35, (p) => { state.curl = ease(p); }, 2.38);
      silken(1.9, 0.35, 0.05); silken(2.3, 0.25, 0.04, 2800, 6000);
      play.at(2.6, () => { tilt.to = 0.55;});                                   // too small, and crooked
      sounds.tone(760, { at: 2.65, to: 540, len: 0.22, level: 0.03, wave: 'triangle' });
      play.at(3.3, () => { tilt.to = -0.2; });
      go('tied', 0.5, 3.6, { how: back });
      silken(3.58, 0.22, 0.07, 1800, 6400);
      sounds.thud(3.78, 0.05, 170);
      play.at(3.72, () => { swell.push(3); });
      play.at(4.1, () => { tilt.to = 0; });
      play.at(4.35, () => { proud.to = 1; });
      sounds.tune([0, 4, 7, 12], 0.09, 784, { at: 4.4, level: 0.03, of: 'comb', len: 0.7 });
      play.at(5.5, () => { proud.to = 0; state.loose = false; });
    };
    const wear = (k, wait, note) => {
      play.at(wait, () => { next.value = prints[k]; tilt.push(k % 2 ? 2.2 : -2.2); swell.push(1.4); });
      play.go(0.45, (p) => { wipe.value = ease(p); if (p === 1) { silk.map = prints[k]; if (LOW) silk.emissiveMap = prints[k]; wipe.value = 0; state.print = k; } }, wait + 0.01);
      silken(wait, 0.3, 0.03, 3000, 5200);
      sounds.struck(note, { at: wait + 0.04, of: 'comb', len: 0.6, level: 0.04 });
    };
    const wonder = () => {
      const last = state.round % 4;
      const tries = [1, 2, 3, 0].filter((k) => k !== last && k !== state.print);
      tries.forEach((k, n) => wear(k, 0.1 + n * 1.0, 587 * 2 ** (([0, 5, 3][n] ?? 0) / 12)));
      const end = 0.1 + tries.length * 1.0 + 0.2;
      play.at(end - 0.25, () => { tilt.to = 0.16; });
      play.at(end + 0.2, () => { tilt.to = 0; });
      if (last !== state.print || tries.length) wear(last, end + 0.2, 880);
      play.at(end + 0.75, () => { proud.to = 1; });
      play.at(end + 1.6, () => { proud.to = 0; });
      state.round += 1;
    };

    const draw = (t) => {
      shown.set(now);
      if (state.tap > 0) for (let i = ROWS - 14; i < ROWS; i += 1) for (let j = 0; j < COLS; j += 1) shown[(i * COLS + j) * 3 + 1] += state.tap * 0.015 * ((i - ROWS + 14) / 14) ** 2;
      if (state.air > 0.002) for (let i = 0; i < ROWS; i += 1) {
        const u = (Math.abs(i - ONE) - (ONE - 14)) / 14;                        // only the loose ends
        if (u <= 0) continue;
        const side = Math.sign(i - ONE);
        for (let j = 0; j < COLS; j += 1) {
          const q = (i * COLS + j) * 3;
          const w = state.air * u * u;
          const s = Math.sin(t * 13 - u * 4.2 + side * 0.9 + (j / ACROSS) * 1.1);
          shown[q + 2] -= w * (0.012 + 0.01 * s) * (state.loose ? 0 : 1);
          shown[q + 1] += w * (state.loose ? 0.008 * (1 + s) : 0.0035 * Math.sin(t * 9 - u * 3 + side));
        }
      }
      ribbon.write(shown, HALF);
      roll(state.curl, swell.value);
      const at = (i, j, v) => v.fromArray(shown, (i * COLS + j) * 3);
      at(ride, ACROSS / 2, va);
      vy.subVectors(at(ride, ACROSS, vy), at(ride, 0, vz)).normalize();
      vx.subVectors(at(ride - 1, ACROSS / 2, vx), at(ride + 1, ACROSS / 2, vz)).normalize();
      vz.crossVectors(vx, vy).normalize();
      vx.crossVectors(vy, vz);
      slide.matrixAutoUpdate = false;
      slide.matrix.copy(frameAt.makeBasis(vx, vy, vz).setPosition(va));
      slide.matrixWorldNeedsUpdate = true;
    };
    draw(0);
    for (const s of [ribbon, knot]) s.geometry.computeBoundingSphere();
    ribbon.geometry.boundingSphere.radius = 0.2;

    return {
      group: g,
      line: () => ['A bow tie. It has been told it is cool', 'Undone. It would rather see to it itself', 'Tied. Now, is it the right one?'][state.count % 3],
      click() {
        if (play.busy) return;
        [undo, tie, wonder][state.count % 3]();
        state.count += 1;
      },
      frame(t, dt, ctx) {
        play.tick(t);
        lying += ((state.loose && state.curl < 0.5 && !state.standing ? 1 : 0) - lying) * (1 - Math.exp(-Math.min(dt, 0.1) * 4));
        silk.envMapIntensity = mix(0.85, 0.2, lying);
        const flying = ctx.phase && ctx.phase !== 'docked' ? 1 : 0;
        state.air += (flying - state.air) * (1 - Math.exp(-Math.min(dt, 0.1) * 2));
        const lean = tilt.tick(dt);
        const chest = proud.tick(dt);
        const breath = swell.tick(dt);
        const up = state.loose && !play.busy ? 0 : 1;
        // Tied, it turns a little to whoever has come to look at it.
        const want = up && !state.loose && ctx.eye ? clamp(Math.atan2(ctx.eye.x, ctx.eye.z), -0.3, 0.3) * 0.6 : 0;
        state.turn += (want - state.turn) * (1 - Math.exp(-Math.min(dt, 0.1) * 2.5));
        body.rotation.set(-0.1 * chest, state.turn, lean * 0.55);
        body.scale.set(1 + 0.05 * chest + 0.04 * (breath - 1), 1 + 0.09 * chest, 1 + 0.05 * chest);
        body.position.y = Math.abs(Math.sin(lean * 0.55)) * 0.055 + 0.006 * Math.max(0, chest);
        under.material.opacity = (0.6 - 0.15 * clamp(chest)) * (1 - 0.6 * lying);
        // Undone, it drums one end on the trunk now and then, waiting to be asked.
        const beat = t % 6;
        const was = state.tap;
        state.tap = state.loose && !play.busy && beat < 1.2 ? Math.abs(Math.sin((beat / 1.2) * Math.PI * 3)) : 0;
        if (play.busy || was || state.tap || state.air > 0.002 || Math.abs(breath - swell.to) > 0.001 || state.fresh) { state.fresh = false; draw(t); }
      },
    };
  },
};
