// The skies in the bedroom's dome (zero.js), for whoever lies looking up: in each of its twelve panels a tall
// round-headed light in a moulded gilt frame, as if the plaster were cut through. Behind the glass the stars hang at
// three depths, so they slide past one another as the head moves; on it, inlaid in gold, a constellation of the
// Doctor's own naming. Six of them go round twice, so no two alike are ever near.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';
import { LOW } from './glowing.js';
import { TAU, hash, sheet, crew } from '../props/bedroom-kit.js';
import { strips, wallLight, blot } from './zero-walls.js';

const FOOT = 0.045;                                  // how far over the cornice a light begins, and under the oculus it ends, as angles
const HEAD = 0.1;
const MARGIN = 0.21;                                 // of plaster between a light and the rib beside it
const TILE = [2.12, 3.6];                            // metres of sky to one drawing
const SKIES = 6;

///////////////
// The drawing
///////////////

const GOLD = '#D89A3C';
// A smooth line through points, x and y in metres from the sky's middle and foot.
function run(pen, points, closed = false) {
  const mid = ([a, b], [c, d]) => [(a + c) / 2, (b + d) / 2];
  pen.beginPath();
  if (closed) {
    pen.moveTo(...mid(points.at(-1), points[0]));
    points.forEach((p, i) => pen.quadraticCurveTo(...p, ...mid(p, points[(i + 1) % points.length])));
  } else {
    pen.moveTo(...points[0]);
    for (let i = 1; i < points.length - 1; i += 1) pen.quadraticCurveTo(...points[i], ...(i === points.length - 2 ? points[i + 1] : mid(points[i], points[i + 1])));
    if (points.length === 2) pen.lineTo(...points[1]);
  }
  pen.stroke();
}
function star(pen, x, y, r, points = 8) {
  pen.beginPath();
  for (let i = 0; i < points * 2; i += 1) { const a = (i / points) * Math.PI; const d = i % 2 ? r * 0.3 : i % 4 ? r * 0.62 : r; pen.lineTo(x + Math.sin(a) * d, y + Math.cos(a) * d); }
  pen.closePath();
  pen.fillStyle = '#F0B850';
  pen.fill();
  pen.beginPath(); pen.arc(x, y, r * 0.24, 0, TAU); pen.fillStyle = '#FFF0C0'; pen.fill();
}
const ringed = (x, y, r, n = 24) => Array.from({ length: n }, (_, k) => [x + Math.cos((k / n) * TAU) * r, y + Math.sin((k / n) * TAU) * r]);
// Each: outlines [points, closed], fine lines, and its stars by the order they are joined.
const FIGURES = [
  { // the star whale
    lines: [[[[-0.78, 0.02], [-0.72, 0.3], [-0.42, 0.46], [0, 0.44], [0.38, 0.26], [0.62, 0.22], [0.74, 0.46], [0.9, 0.52], [0.82, 0.3], [0.92, 0.12], [0.74, 0.12], [0.5, 0.04], [0.16, -0.12], [-0.3, -0.22], [-0.68, -0.16]], true], [[[-0.76, 0.0], [-0.5, 0.02], [-0.3, 0.1]], false], [[[-0.2, -0.1], [-0.1, -0.36], [0.14, -0.4], [0.04, -0.12]], false], [ringed(-0.44, 0.16, 0.035, 10), true]],
    fine: [...Array.from({ length: 6 }, (_, k) => [[-0.68 + k * 0.03, -0.05 - k * 0.022], [-0.3 + k * 0.06, -0.08 - k * 0.018], [0.12 + k * 0.03, -0.04 - k * 0.01]]), [[-0.36, 0.48], [-0.42, 0.7], [-0.6, 0.8]], [[-0.34, 0.48], [-0.3, 0.72], [-0.12, 0.82]]],
    stars: [[-0.74, 0.08], [-0.42, 0.42], [0.04, 0.4], [0.44, 0.2], [0.74, 0.44], [0.88, 0.14], [0.4, 0.0], [-0.3, -0.2]],
  },
  { // the rose
    lines: [[ringed(0, 0.42, 0.34, 14).map(([x, y], i) => [x * (i % 2 ? 0.88 : 1.06), 0.42 + (y - 0.42) * (i % 2 ? 0.88 : 1.06)]), true], [Array.from({ length: 22 }, (_, k) => [Math.cos(k * 0.62) * (0.27 - k * 0.011), 0.44 + Math.sin(k * 0.62) * (0.25 - k * 0.01)]), false], [[[0.0, 0.08], [0.05, -0.2], [-0.05, -0.5], [0.04, -0.78]], false], [[[0.02, -0.22], [0.2, -0.12], [0.42, -0.2], [0.24, -0.34], [0.03, -0.26]], false], [[[-0.03, -0.46], [-0.24, -0.34], [-0.44, -0.44], [-0.24, -0.58], [-0.02, -0.5]], false]],
    fine: [[[0.04, -0.24], [0.22, -0.23], [0.38, -0.2]], [[-0.04, -0.48], [-0.24, -0.47], [-0.4, -0.44]], [[-0.3, 0.3], [-0.16, 0.14], [0.06, 0.1]], [[0.3, 0.34], [0.2, 0.18], [0.04, 0.16]]],
    stars: [[0.02, -0.76], [-0.03, -0.46], [0.03, -0.2], [0, 0.1], [0.3, 0.32], [0.18, 0.7], [-0.2, 0.68], [-0.32, 0.36], [0, 0.44]],
  },
  { // the sun-ship
    lines: [[[[-0.74, -0.18], [-0.56, -0.44], [0.0, -0.52], [0.52, -0.42], [0.78, -0.08], [0.3, -0.2], [-0.3, -0.24]], true], [[[-0.02, -0.24], [-0.02, 0.86]], false], [[[0.42, -0.18], [0.42, 0.52]], false], [[[-0.44, -0.22], [-0.44, 0.48]], false], [[[-0.3, 0.0], [-0.2, 0.36], [-0.28, 0.72], [0.22, 0.7], [0.32, 0.34], [0.22, 0.02]], true], [[[0.34, 0.02], [0.42, 0.24], [0.36, 0.46], [0.62, 0.42], [0.7, 0.2], [0.62, 0.0]], true], [[[-0.62, -0.02], [-0.54, 0.2], [-0.6, 0.42], [-0.36, 0.42], [-0.3, 0.2], [-0.38, 0.0]], true], [ringed(0.02, 0.36, 0.09, 12), true]],
    fine: [...[0, 1, 2].map((k) => [[-0.68 + k * 0.05, -0.25 - k * 0.07], [0, -0.33 - k * 0.06], [0.66 - k * 0.06, -0.2 - k * 0.07]]), [[-0.9, -0.56], [-0.6, -0.62], [-0.3, -0.56], [0, -0.62], [0.3, -0.56], [0.6, -0.62], [0.9, -0.56]], ...ringed(0.02, 0.36, 1, 10).map(([x, y]) => [[0.02 + (x - 0.02) * 0.11, 0.36 + (y - 0.36) * 0.11], [0.02 + (x - 0.02) * 0.17, 0.36 + (y - 0.36) * 0.17]])],
    stars: [[-0.72, -0.16], [-0.44, 0.48], [-0.02, 0.84], [0.42, 0.52], [0.76, -0.08], [0.0, -0.5], [-0.72, -0.16]],
  },
  { // the fob watch
    lines: [[ringed(0, 0.06, 0.52, 24), true], [ringed(0, 0.06, 0.44, 24), true], [ringed(0, 0.68, 0.09, 12), true], [ringed(0.14, 0.18, 0.17, 14), true], [ringed(-0.16, -0.06, 0.2, 14), true], [ringed(0.12, -0.18, 0.1, 12), true], [[[0.06, 0.76], [0.3, 0.92], [0.6, 0.74], [0.72, 0.4], [0.86, 0.3], [0.84, 0.0]], false]],
    fine: [...Array.from({ length: 24 }, (_, k) => [[Math.cos((k / 24) * TAU) * 0.46, 0.06 + Math.sin((k / 24) * TAU) * 0.46], [Math.cos((k / 24) * TAU) * 0.5, 0.06 + Math.sin((k / 24) * TAU) * 0.5]]), ringed(-0.16, -0.06, 0.13, 12), ringed(0.14, 0.18, 0.09, 10)],
    stars: [[0, 0.58], [0.46, 0.3], [0.4, -0.26], [0, -0.46], [-0.42, -0.24], [-0.46, 0.3], [0, 0.58], [0.0, 0.76], [0.6, 0.74], [0.84, 0.02]],
  },
  { // the monster of the loch
    lines: [[[[-0.44, -0.3], [-0.4, 0.0], [-0.52, 0.34], [-0.44, 0.58], [-0.6, 0.66], [-0.78, 0.6], [-0.74, 0.74], [-0.5, 0.84], [-0.3, 0.7], [-0.32, 0.4], [-0.16, 0.12], [-0.06, -0.1], [-0.04, -0.3]], false], [[[0.02, -0.3], [0.1, -0.02], [0.28, 0.02], [0.4, -0.12], [0.44, -0.3]], false], [[[0.52, -0.3], [0.6, -0.12], [0.74, -0.06], [0.88, 0.1], [0.84, -0.12], [0.78, -0.3]], false], [ringed(-0.56, 0.74, 0.025, 8), true]],
    fine: [...[0, 1, 2].map((k) => Array.from({ length: 9 }, (_, i) => [-0.92 + i * 0.23, -0.34 - k * 0.09 + (i % 2 ? 0.03 : -0.02)])), [[-0.36, 0.62], [-0.42, 0.34], [-0.24, 0.06]], [[0.14, -0.1], [0.26, -0.06], [0.34, -0.14]]],
    stars: [[-0.76, 0.66], [-0.48, 0.82], [-0.34, 0.58], [-0.4, 0.2], [-0.08, -0.06], [0.24, 0.02], [0.44, -0.24], [0.72, -0.06], [0.88, 0.1]],
  },
  { // the kite
    lines: [[[[0.12, 0.86], [0.12, 0.86], [0.5, 0.42], [0.5, 0.42], [-0.12, -0.12], [-0.12, -0.12], [-0.3, 0.5], [-0.3, 0.5]], true], [[[-0.12, -0.12], [-0.3, -0.28], [-0.1, -0.44], [-0.24, -0.62], [0.06, -0.72], [0.4, -0.6], [0.7, -0.74]], false], ...[[-0.24, -0.27], [-0.13, -0.47], [0.04, -0.7], [0.42, -0.62]].map(([x, y]) => [[[x, y], [x - 0.09, y + 0.05], [x - 0.09, y - 0.05], [x, y], [x + 0.09, y + 0.05], [x + 0.09, y - 0.05], [x, y]], false])],
    fine: [[[0.12, 0.84], [-0.12, -0.1]], [[-0.29, 0.5], [0.49, 0.42]], ringed(0.0, 0.46, 0.13, 14), ringed(0.0, 0.46, 0.05, 10)],
    stars: [[0.12, 0.86], [0.5, 0.42], [-0.12, -0.12], [-0.3, 0.5], [0.12, 0.86]],
  },
];
function drawSkies(pen, w, h) {
  const [tile, k] = [w / SKIES, h / TILE[1]];
  for (let n = 0; n < SKIES; n += 1) {
    pen.save();
    pen.beginPath(); pen.rect(n * tile, 0, tile, h); pen.clip();
    const night = pen.createLinearGradient(0, 0, 0, h);
    for (const [t, ink] of [[0, '#221A44'], [0.3, '#141A3E'], [0.66, '#131C40'], [0.88, '#2A2040'], [1, '#46283A']]) night.addColorStop(t, ink);
    pen.fillStyle = night;
    pen.fillRect(n * tile, 0, tile, h);
    // Drifts of far light, a different way in each.
    for (let i = 0; i < 26; i += 1) { const q = i / 25; const x = tile * (n + 0.5 + (q - 0.5) * (n % 2 ? 1.1 : -1.1) + (hash(n * 9 + i) - 0.5) * 0.3); blot(pen, x, h * (0.08 + 0.8 * q), tile * (0.1 + 0.14 * hash(i + n)), h * 0.07, i % 3 ? '92,84,150' : '150,96,120', 0.2); }
    pen.translate((n + 0.5) * tile, h - 0.98 * k);
    pen.scale(k * (tile / (TILE[0] * k)), -k);
    pen.lineCap = pen.lineJoin = 'round';
    // The rings such charts are ruled with, then the figure, then what joins its stars.
    pen.strokeStyle = 'rgba(190,136,62,0.5)';
    pen.lineWidth = 0.006;
    for (const r of [1.0, 1.04, 1.62, 2.2]) { pen.beginPath(); pen.arc(0, 0.1, r, 0, TAU); pen.stroke(); }
    for (let i = 0; i < 48; i += 1) { const a = (i / 48) * TAU; pen.beginPath(); pen.moveTo(Math.cos(a) * 1.0, 0.1 + Math.sin(a) * 1.0); pen.lineTo(Math.cos(a) * (i % 4 ? 1.04 : 1.09), 0.1 + Math.sin(a) * (i % 4 ? 1.04 : 1.09)); pen.stroke(); }
    const { lines, fine, stars } = FIGURES[n];
    pen.strokeStyle = 'rgba(206,146,62,0.8)';
    pen.lineWidth = 0.008;
    for (const line of fine) run(pen, line);
    pen.strokeStyle = GOLD;
    pen.lineWidth = 0.02;
    for (const [line, closed] of lines) run(pen, line, closed);
    pen.strokeStyle = 'rgba(250,214,140,0.75)';
    pen.lineWidth = 0.007;
    pen.setLineDash?.([0.03, 0.022]);
    pen.beginPath(); stars.forEach(([x, y]) => pen.lineTo(x, y)); pen.stroke();
    pen.setLineDash?.([]);
    stars.forEach(([x, y], i) => star(pen, x, y, 0.05 + 0.03 * hash(i * 3 + n)));
    // And over it a small device of rings, as every maker of such things signs them.
    for (const [x, y, r] of [[0, 1.6, 0.15], [0.08, 1.66, 0.05], [-0.07, 1.54, 0.07]]) { pen.strokeStyle = GOLD; pen.lineWidth = 0.011; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.stroke(); }
    for (let i = 0; i < 5; i += 1) star(pen, (hash(n * 5 + i) - 0.5) * 1.1, 1.1 + 0.85 * hash(n * 7 + i * 3), 0.026 + 0.02 * hash(i + n), 4);
    pen.restore();
  }
}

///////////////
// The glass
///////////////

function skylit() {
  const map = canvasTex(LOW ? 1920 : 3840, LOW ? 512 : 1088, drawSkies);
  map.anisotropy = 8;
  return new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: { map: { value: map }, tint: wallLight.tint, now: { value: 0 } },
    vertexShader: 'attribute vec2 place; attribute vec3 right; varying vec2 vUv; varying vec2 vPlace; varying vec3 vRight; varying vec3 vN; varying vec3 vAt; void main() { vUv = uv; vPlace = place; vRight = mat3(modelMatrix) * right; vN = mat3(modelMatrix) * normal; vec4 world = modelMatrix * vec4(position, 1.0); vAt = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }',
    fragmentShader: `
      varying vec2 vUv; varying vec2 vPlace; varying vec3 vRight; varying vec3 vN; varying vec3 vAt;
      uniform sampler2D map; uniform vec3 tint; uniform float now;
      vec3 hash3(vec2 c) { vec3 q = fract(vec3(c.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
      vec3 stars(vec2 p, float cell, float size) {
        vec2 i = floor(p / cell); vec2 f = fract(p / cell);
        vec3 h = hash3(i + 40.0);
        float d = length(f - 0.2 - 0.6 * h.xy) * cell;
        float r = size * (0.35 + 0.65 * h.z * h.z * h.z);
        float px = max(length(fwidth(p)), 1e-4);
        float lit = smoothstep(r + px, 0.0, d) * min(1.0, r / px) + 0.25 * exp(-d / (r * 2.2)) * step(0.86, h.z);
        lit *= 0.8 + 0.2 * sin(now * (0.6 + h.x) + h.y * 40.0);
        return lit * mix(vec3(0.66, 0.78, 1.0), vec3(1.0, 0.82, 0.6), step(0.6, h.y));
      }
      void main() {
        vec3 V = normalize(cameraPosition - vAt);
        vec3 N = normalize(vN); vec3 X = normalize(vRight); vec3 Y = cross(N, X);
        vec2 slid = -vec2(dot(V, X), dot(V, Y)) / max(0.3, dot(V, N));
        vec3 ink = texture2D(map, vUv).rgb;
        float gilt = smoothstep(0.1, 0.34, ink.r - ink.b);
        vec3 sky = ink * 0.58;
        sky += stars(vPlace + slid * 0.35 + 3.0, 0.17, 0.0105) * 0.75;
        sky += stars(vPlace + slid * 0.9 + 9.0, 0.12, 0.0075) * 0.6;
        sky += stars(vPlace + slid * 1.8 + 21.0, 0.085, 0.005) * 0.42;
        // The lamplight that comes up over the cornice lies on the glass at its foot; the frame's shade round it.
        sky += vec3(0.3, 0.13, 0.05) * exp(-vPlace.y * 2.6) * 0.6;
        vec3 metal = ink * vec3(0.62, 0.56, 0.42) * (0.8 + 0.4 * exp(-vPlace.y * 0.9));
        float glint = pow(max(0.0, dot(N, normalize(V + vec3(0.12, -0.75, 0.2)))), 14.0);
        metal += vec3(0.9, 0.55, 0.2) * glint * 0.35;
        gl_FragColor = vec4(mix(sky, metal, gilt) * tint, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

///////////////
// Into the dome
///////////////

// "around" is the dome's middle, "radius" its own, "rim" and "eye" the angles from its top where it starts and stops;
// "metal" what the frames are of. Returns what twinkles.
export function skies(room, { around, radius, rim, eye }, metal) {
  const [cx, cy, cz] = around;
  const [low, high] = [rim - FOOT, eye + HEAD];
  const far = radius * (low - high);
  const cap = (v) => (v < 0.08 ? 0.72 + 0.28 * Math.sqrt(1 - ((0.08 - v) / 0.08) ** 2) : v > 0.66 ? Math.sqrt(Math.max(0, 1 - ((v - 0.66) / 0.34) ** 2)) : 1);
  const half = (v) => { const r = Math.sin(low + (high - low) * v) * radius; return ((r * TAU) / 24 - MARGIN) * cap(v); };    // metres
  const point = (mid, x, v, r = radius) => { const t = low + (high - low) * v; const a = mid - x / (Math.sin(t) * radius); return [cx + Math.sin(a) * Math.sin(t) * r, cy + Math.cos(t) * r, cz + Math.cos(a) * Math.sin(t) * r]; };
  const glass = skylit();
  const pile = crew(room);
  const none = new THREE.Matrix4();
  const steps = LOW ? 12 : 26;
  for (let n = 0; n < 12; n += 1) {
    const mid = ((n + 0.5) / 12) * TAU;
    const [cols, rows] = LOW ? [6, 10] : [10, 20];
    const own = sheet(cols, rows, (u, v) => point(mid, (2 * u - 1) * half(v), v, radius - 0.012), (u, v) => [(n % SKIES + 0.5 + ((2 * u - 1) * half(v)) / TILE[0]) / SKIES, (v * far) / TILE[1]]);
    const p = own.attributes.position;
    const [normal, right, place] = [[], [], []];
    for (let i = 0; i < p.count; i += 1) {
      const d = new THREE.Vector3(cx - p.getX(i), cy - p.getY(i), cz - p.getZ(i)).normalize();
      normal.push(d.x, d.y, d.z);
      const a = Math.atan2(p.getX(i) - cx, p.getZ(i) - cz);
      right.push(-Math.cos(a), 0, Math.sin(a));
      place.push((own.attributes.uv.getX(i) * SKIES - (n % SKIES) - 0.5) * TILE[0] + n * 7.3, own.attributes.uv.getY(i) * TILE[1]);
    }
    own.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    own.setAttribute('right', new THREE.Float32BufferAttribute(right, 3));
    own.setAttribute('place', new THREE.Float32BufferAttribute(place, 2));
    const mesh = new THREE.Mesh(own, glass);
    mesh.name = 'tardis-zero-sky';
    room.add(mesh);
    // Its frame: a gilt moulding in two steps, with no mitre, for the light has no corners.
    const side = Array.from({ length: steps + 1 }, (_, i) => { const q = i / steps; return q < 0.25 ? (q / 0.25) ** 2 * 0.1 : 0.1 + 0.9 * Math.sin(((q - 0.25) / 0.75) * Math.PI * 0.5); });
    const line = [...side.map((v) => [half(v), v]), ...side.slice(0, -1).reverse().map((v) => [-half(v), v])];
    const spots = line.map(([x, v]) => new THREE.Vector3(...point(mid, x, v)));
    const middle = new THREE.Vector3(...point(mid, 0, 0.42));
    let s = 0;
    const frames = [...spots, spots[0]].map((spot, i, all) => {
      const m = spots.length;
      const f = new THREE.Vector3(cx, cy, cz).sub(spot).normalize();
      const along = spots[(i + 1) % m].clone().sub(spots[(i + m - 1) % m]).normalize();
      const e = along.cross(f).normalize();
      if (e.dot(spot.clone().sub(middle)) < 0) e.negate();
      if (i) s += spot.distanceTo(all[i - 1]);
      return { p: spot.toArray(), e: e.toArray(), f: f.toArray(), s };
    });
    pile.lay(metal, strips(LOW ? [[-0.02, 0.0], [0.0, 0.05], [0.05, 0.03], [0.075, 0]] : [[-0.022, 0.0], [-0.016, 0.022], [-0.006, 0.03], [0.004, 0.026], [0.012, 0.05], [0.03, 0.06], [0.048, 0.046], [0.058, 0.02], [0.075, 0]], frames), none);
  }
  pile.done();
  return glass.uniforms.now;
}
