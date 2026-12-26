// The greenhouse's water, let go at the head of its rock (greenhouse-rock.js run) and drawn where it went: bands of it
// that slide clear over the ledges, whiten as they fall and come apart; drops thrown off them, and thrown up where
// they strike; mist, with a bow in it for whoever has the sun behind them; and the pool it all falls into.
// Every pattern in it is carried down by the water itself: it is laid out by how long since the head each part of it
// left (when), so it stretches as the water gathers speed.
import { THREE } from './kit.js';
import { GLIMPSE } from '../../self.js';
import { dice, clamp } from './greenhouse-leaves.js';
import { BROAD, LEVEL_OF_POOL, PLUNGE } from './greenhouse-rock.js';

const TAU = Math.PI * 2;
const G = 9.8;

// How the day falls on white water at p, facing n, seen along way.
const WHITE = `
vec3 whiteAt(vec3 p, vec3 n, vec3 way, float thin) {
  vec4 a = airAt(p + n * 0.15);
  vec3 sun = sunAt(p, vec3(0.0));
  float to = max(dot(way, sunWay), 0.0);
  float wrap = 0.5 + 0.5 * dot(n, sunWay);
  vec3 c = skyTint * a.r * (0.86 + 0.50 * n.y) * vec3(1.0, 1.0, 1.0) + bounceTint * a.b * 0.40 + skyTint * 0.05;
  vec3 warm = mix(sunTint, vec3(dot(sunTint, vec3(0.33))), 0.38);
  c += warm * sun * (0.045 + 0.10 * wrap * wrap + thin * (0.05 * to * to + 0.13 * pow(to, 10.0)));
  c = min(c, vec3(1.9));
  return c;
}
`;

// Which of the rock is wet, and which only damp: near a thread, under where one runs, by the pool.
export function wetFrom(flow) {
  const size = 0.2;
  const cells = new Map();
  const id = (x, y, z) => ((x + 40) * 97 + y + 60) * 97 + z + 60;
  for (const { line } of flow.threads) for (let k = 0; k < line.length; k += line[k].air ? 1 : 2) {
    const p = line[k].at;
    const key = id(...p.map((v) => Math.floor(v / size)));
    if (!cells.has(key)) cells.set(key, []);
    const list = cells.get(key);
    if (list.length < 5) list.push([p[0], p[1], p[2], line[k].air ? 0.5 : 1]);
  }
  const hard = flow.lands.filter((_, k) => k % 6 === 0);
  // Which cells have a thread within reach at all.
  const reached = new Set();
  for (const key of cells.keys()) for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 3; b += 1) for (let c = -1; c <= 1; c += 1) reached.add(key - (a * 97 + b) * 97 - c);
  return (x, y, z) => {
    let wet = 0;
    let damp = 0;
    const [i, j, k] = [Math.floor(x / size), Math.floor(y / size), Math.floor(z / size)];
    if (reached.has(id(i, j, k))) for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 3; b += 1) for (let c = -1; c <= 1; c += 1) for (const p of cells.get(id(i + a, j + b, k + c)) ?? []) {
      const dy = y - p[1];
      const e = (x - p[0]) ** 2 + (z - p[2]) ** 2 + (dy < 0 ? dy * dy * 0.12 : dy * dy);
      wet = Math.max(wet, p[3] * Math.exp(-e / 0.016));
      damp = Math.max(damp, Math.exp(-e / 0.10));
    }
    for (const { at } of hard) { const e = (x - at[0]) ** 2 + (y - at[1]) ** 2 + (z - at[2]) ** 2; if (e > 2.5) continue; wet = Math.max(wet, 0.75 * Math.exp(-e / 0.10)); damp = Math.max(damp, Math.exp(-e / 0.7)); }
    const foot = clamp((-3.9 - y) / 0.8);
    return [Math.min(1, Math.max(wet, foot * 0.85)), Math.min(1, Math.max(damp, foot))];
  };
}

export function pour(room, day, rock, flow, { plain }) {
  const r = dice(517);
  const { field } = rock;
  const veil = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
  const add = (geometry, material, order) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    mesh.userData.clear = true;
    mesh.raycast = () => {};
    room.add(mesh);
    return mesh;
  };
  const END = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

  ///////////////
  // The bands
  ///////////////
  const spots = [];
  const faces = [];
  const ways = [];
  const banks = [];
  const states = [];
  const index = [];
  const AWAY = [0.62, 0, 0.785];
  const band = (line, lane, wide, bulge, out, seed) => {
    const first = spots.length / 3;
    let rows = 0;
    let skipped = 0;
    line.forEach((p, k) => {
      // Fewer rows where it falls straight.
      if (p.air && k && k < line.length - 1 && line[k - 1].air && line[k + 1].air && p.fell > 0.35) { skipped += 1; if (skipped % 3) return; }
      const m = p.air ? AWAY : p.face;
      const w = p.way;
      let a = [w[1] * m[2] - w[2] * m[1], w[2] * m[0] - w[0] * m[2], w[0] * m[1] - w[1] * m[0]];
      const l = Math.hypot(...a);
      a = l > 0.05 ? a.map((v) => v / l) : [0.785, 0, -0.62];
      const n = [a[1] * w[2] - a[2] * w[1], a[2] * w[0] - a[0] * w[2], a[0] * w[1] - a[1] * w[0]].map((v) => -v);
      const flip = n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0 ? -1 : 1;
      const half = wide * (p.air ? 0.86 + 0.16 * Math.min(p.fell, 2.5) : 1.15) * Math.min(1, 0.35 + p.when * 5);
      for (const u of [-1, 0, 1]) {
        const lift = out + (u ? 0 : bulge * (p.air ? 1 : 0.25));
        for (let q = 0; q < 3; q += 1) { spots.push(p.at[q] + a[q] * u * half + n[q] * flip * lift); faces.push(n[q] * flip); ways.push(a[q] * flip); }
        banks.push(u, lane * BROAD + u * half, p.when, p.fell);
        states.push(p.fresh, p.air, seed, half);
      }
      rows += 1;
    });
    for (let k = 0; k < rows - 1; k += 1) for (let c = 0; c < 2; c += 1) { const a = first + k * 3 + c; index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  };
  flow.threads.forEach(({ lane, line }, k) => {
    if (line.length < 6) return;
    if (k % 3 === 0) band(line, lane, r(0.085, 0.12), 0.012, 0.004, 1);          // broad and thin, against the rock
    else band(line, lane, r(0.022, 0.05), r(0.012, 0.03), r(0.012, 0.05), 2 + k * 0.37);   // ropes of it before that
  });
  const bands = new THREE.BufferGeometry();
  bands.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  bands.setAttribute('normal', new THREE.Float32BufferAttribute(faces, 3));
  bands.setAttribute('across', new THREE.Float32BufferAttribute(ways, 3));
  bands.setAttribute('bank', new THREE.Float32BufferAttribute(banks, 4));
  bands.setAttribute('state', new THREE.Float32BufferAttribute(states, 4));
  bands.setIndex(index);
  const falling = day.drawn(WHITE + `
varying vec4 vBank;
varying vec4 vState;
varying vec3 vAcross;
void main() {
  float t = breeze;
  float u = vBank.x;
  float lane = vBank.y;
  float s = vBank.z - t;                              // the water that is here left the head this long ago
  float fell = vBank.w;
  float fresh = vState.x;
  float air = smoothstep(0.0, 1.0, vState.y);
  float seed = vState.z;
  // Cords in it, fine threads in those, and clots strung down them, each thinner than the last.
  float wander = (noise(vec3(s * 1.7, seed, 4.0)) - 0.5) * 0.05;
  float x = lane + wander;
  float torn = smoothstep(0.05, 2.2, fell);
  float cords = noise(vec3(x * 38.0 + s * 2.0, s * 12.0, seed));
  float fine = noise(vec3(x * 120.0 - s * 5.0, s * 34.0, seed + 9.0));
  float clots = noise(vec3(x * 56.0 + s * 13.0, s * 52.0, seed + 17.0));
  float beads = noise(vec3(x * 150.0 + s * 11.0, s * 118.0, seed + 23.0));
  // It comes in gusts: fat heads of it with thin tails strung out above them.
  float gust = noise(vec3(s * 9.0, seed * 3.7, 2.0)) * 0.40 + noise(vec3(s * 23.0, seed * 5.1, 6.0)) * 0.25 + noise(vec3(s * 6.0, lane * 9.0, 8.0)) * 0.35;
  float n = cords * mix(0.46, 0.22, torn) + fine * mix(0.26, 0.18, torn) + clots * mix(0.18, 0.34, torn) + beads * mix(0.08, 0.26, torn) + (gust - 0.5) * 0.55 * torn;
  float side = 1.0 - abs(u);
  float edge = smoothstep(0.0, 0.50, side + (n - 0.5) * mix(1.1, 2.2, torn) - 0.10 * torn);
  // It leaves the lip whole and clear, and whitens as the air gets into it.
  float whole = mix(0.30, 0.50, torn);
  float body = smoothstep(whole, whole + mix(0.30, 0.24, torn), n + 0.06 * fresh + 0.05 * step(seed, 1.5) * torn) * edge;
  float white = clamp(max(smoothstep(0.08, 0.9, fell) * 0.92, fresh * 1.15), 0.0, 1.0);
  white *= mix(0.55 + 0.45 * smoothstep(0.35, 0.62, clots * 0.6 + fine * 0.4), 1.0, torn);
  vec3 way = normalize(vAt - vEye);
  float g = noise(vec3((x + 0.004) * 38.0 + s * 2.0, s * 12.0, seed)) - cords + 0.7 * (noise(vec3((x + 0.0014) * 120.0 - s * 5.0, s * 34.0, seed + 9.0)) - fine);
  vec3 N = normalize(vFace + normalize(vAcross) * (u * 0.55 * air - g * 4.5) + vec3(0.0, (clots - 0.5) * 1.1, 0.0));
  if (dot(N, way) > 0.0) N = normalize(N - way * dot(N, way) * 1.6);
  vec3 back = reflect(way, N);
  float look = 0.03 + 0.97 * pow(1.0 - max(dot(-way, N), 0.0), 5.0);
  vec3 sun = sunAt(vAt, vec3(0.0));
  // Clear water: what it throws back, and the light bent down through it.
  float clear = (0.10 + 0.55 * body) * edge * smoothstep(0.0, 0.12, vBank.z);
  vec3 shine = seenFrom(vAt, back, 0.0) * look * 1.3 + sunTint * sun * (pow(max(dot(back, sunWay), 0.0), 90.0) * 1.6 + pow(max(dot(way, sunWay), 0.0), 24.0) * 0.12);
  shine += skyTint * airAt(vAt).r * 0.35 * smoothstep(0.55, 0.80, n) ;
  vec3 c = shine * clear;
  float hide = clear * 0.22;
  float w = body * white * mix(0.80, 0.94, air);
  w *= mix(1.0, 0.62, step(seed, 1.5));
  vec3 lit = whiteAt(vAt, N, way, 1.0) * (0.42 + 1.0 * n);
  c = c * (1.0 - w * 0.7) + lit * w;
  hide = hide + w - hide * w;
  hide *= smoothstep(${(LEVEL_OF_POOL - 0.03).toFixed(2)}, ${(LEVEL_OF_POOL + 0.10).toFixed(2)}, vAt.y);
  if (hide < 0.004) discard;
  c = through(c / max(hide, 0.05), vEye, vAt) * max(hide, 0.05);
  gl_FragColor = vec4(c, hide);` + END, {}, { ...veil, vertexShader: 'uniform mat4 toRoom; uniform float breeze; attribute vec3 across; attribute vec4 bank; attribute vec4 state; varying vec3 vAt; varying vec3 vEye; varying vec2 vPane; varying vec3 vFace; varying vec4 vBank; varying vec4 vState; varying vec3 vAcross; void main() { vPane = uv; vBank = bank; vState = state; vFace = mat3(toRoom) * mat3(modelMatrix) * normal; vAcross = mat3(toRoom) * mat3(modelMatrix) * across; float s = bank.z - breeze; float loose = min(bank.w, 1.6) * state.y; vec3 p = position + across * (sin(s * 11.0 + state.z * 7.0) * 0.6 + sin(s * 29.0 + state.z * 3.0) * 0.4) * 0.020 * loose + normal * sin(s * 17.0 + state.z * 5.0) * 0.014 * loose; vAt = (toRoom * modelMatrix * vec4(p, 1.0)).xyz; vEye = (toRoom * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }' });
  add(bands, falling, 4);

  ///////////////
  // The drops
  ///////////////
  // Each has where it starts, how it goes, how long it lives and how long till it starts again.
  const drop = [];
  const throwDrop = (at, v, life, again, size, kind) => drop.push([...at, 0], [...v, 0], [life, again, r(), size * kind]);
  // Off the falling bands: from where each lets go of the rock to where it strikes.
  const legs = [];
  for (const { line } of flow.threads) {
    let from = -1;
    line.forEach((p, k) => {
      if (p.air && from < 0) from = k;
      if ((!p.air || k === line.length - 1) && from >= 0) { const [a, b] = [line[from], line[k]]; if (b.when - a.when > 0.12) legs.push([a, b.when - a.when]); from = -1; }
    });
  }
  const total = legs.reduce((sum, [, life]) => sum + life, 0);
  const many = plain ? 500 : 1300;
  for (const [a, life] of legs) for (let k = 0; k < Math.round((many * life) / total); k += 1) {
    const v = a.way.map((q) => q * a.pace);
    const wild = r() ** 2;
    throwDrop(a.at.map((q) => q + r(-0.035, 0.035)), [v[0] + r(-0.22, 0.26) * (0.3 + wild), v[1] + r(-0.25, 0.25), v[2] + r(-0.22, 0.26) * (0.3 + wild)], life * r(0.9, 1.02), 1, 0.0014 + 0.0040 * r() ** 3, 1);
  }
  // Thrown up where it strikes.
  const strikes = flow.lands.filter(({ speed }) => speed > 1.2);
  for (let k = 0; k < (plain ? 160 : 620); k += 1) {
    const hit = strikes[Math.floor(r(0, strikes.length - 0.01))];
    const force = Math.min(1, hit.speed / 6);
    const t = r(0, TAU);
    const go = r(0.25, 1.2) * (0.5 + force);
    const up = r(0.5, 1.9) * (0.45 + force * 0.9);
    const v = [hit.way[0] * up * 0.7 + Math.sin(t) * go, Math.max(0.3, hit.way[1] * up + 0.2), hit.way[2] * up * 0.7 + Math.cos(t) * go];
    throwDrop([hit.at[0] + r(-0.05, 0.05), hit.at[1] + 0.02, hit.at[2] + r(-0.05, 0.05)], v, Math.min(0.7, ((2 * v[1]) / G) * r(0.9, 1.3)), 1, 0.0016 + 0.0036 * r() ** 2, 1);
  }
  // The crown it throws up out of the pool.
  const deepest = strikes.filter(({ pool }) => pool);
  for (let k = 0; k < (plain ? 120 : 460) && deepest.length; k += 1) {
    const hit = deepest[Math.floor(r(0, deepest.length - 0.01))];
    const t = r(0, TAU);
    const go = r(0.15, 0.95);
    const up = r(0.7, 2.5) * (1.15 - go * 0.5);
    throwDrop([hit.at[0] + r(-0.06, 0.06), LEVEL_OF_POOL, hit.at[2] + r(-0.06, 0.06)], [Math.sin(t) * go, up, Math.cos(t) * go], (2 * up) / G, 1, 0.0016 + 0.0042 * r() ** 2, 1);
  }
  const dripFrom = (at, fall) => throwDrop(at, [0, -0.05, 0], Math.sqrt((2 * fall) / G), r(3, 14), 0.0042, 1);
  // Drips off the undersides of the ledges, one now and then.
  for (let k = 0, tries = 0; k < 46 && tries < 900; tries += 1) {
    const p = [r(-3.3, -1.7), r(-2.2, 1.6), r(-4.9, -4.0)];
    if (field(...p) < 0.05) continue;
    let y = p[1];
    while (field(p[0], y, p[2]) > 0.012 && y < p[1] + 0.5) y += 0.012;
    if (y >= p[1] + 0.5 || rock.face[1] > -0.55) continue;
    let foot = p[1];
    while (field(p[0], foot, p[2]) > 0.015 && foot > LEVEL_OF_POOL) foot -= 0.02;
    if (y - foot > 0.3) { dripFrom([p[0], y - 0.01, p[2]], y - foot); k += 1; }
  }
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  ['start', 'going', 'life'].forEach((name, k) => quad.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(drop.filter((_, q) => q % 3 === k).flat()), 4)));
  quad.instanceCount = drop.length / 3;
  const flying = day.drawn(WHITE + `
varying float vThin;
void main() {
  vec2 q = vPane;
  float d = q.y > 0.0 ? length(vec2(q.x, q.y)) : length(vec2(q.x, q.y));
  float a = smoothstep(1.0, 0.45, d);
  if (a < 0.02) discard;
  vec3 way = normalize(vAt - vEye);
  vec3 c = whiteAt(vAt, -way, way, 1.4) * 1.25;
  c += sunTint * sunAt(vAt, vec3(0.0)) * 0.5 * smoothstep(0.4, 0.0, length(q - vec2(-0.2, 0.3)));
  a *= vThin;
  gl_FragColor = vec4(c * a, a);` + END, {}, { ...veil, vertexShader: `
uniform mat4 toRoom; uniform float breeze; attribute vec4 start; attribute vec4 going; attribute vec4 life;
varying vec3 vAt; varying vec3 vEye; varying vec2 vPane; varying vec3 vFace; varying float vThin;
void main() {
  vEye = (toRoom * vec4(cameraPosition, 1.0)).xyz;
  float round = life.x * life.y;
  float age = fract(breeze / round + life.z) * round;
  vec3 p = start.xyz + going.xyz * age - vec3(0.0, 4.9 * age * age, 0.0);
  vec3 v = going.xyz - vec3(0.0, 9.8 * age, 0.0);
  float pace = length(v);
  vec3 along = v / max(pace, 0.01);
  vec3 side = normalize(cross(along, vEye - p) + 1e-5);
  float far = distance(p, vEye);
  float size = life.w;
  float wide = max(size, far * 0.00085);
  vThin = min(1.0, size / wide * 1.15) * step(age, life.x) * smoothstep(0.0, 0.02, age) * 0.85;
  float tail = max(wide, size + pace * 0.0075);
  p += side * position.x * wide + along * position.y * tail;
  if (age > life.x) p = vec3(0.0, -90.0, 0.0);
  vPane = position.xy;
  vFace = vec3(0.0, 1.0, 0.0);
  vAt = p;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}` });
  add(quad, flying, 6);

  ///////////////
  // Mist
  ///////////////
  const pools = flow.lands.filter(({ pool }) => pool);
  const middle = pools.reduce((s, { at }) => [s[0] + at[0] / pools.length, s[1] + at[2] / pools.length], [0, 0]);
  const puffs = [];
  const puff = (at, size, life, rise, dense) => puffs.push([...at, size], [r(-0.10, 0.10), rise, r(-0.06, 0.10), life], [r(), r(0, 40), dense, 0]);
  for (let k = 0; k < (plain ? 10 : 40); k += 1) puff([middle[0] + r(-0.45, 0.35), LEVEL_OF_POOL + r(0.05, 0.4), middle[1] + r(-0.35, 0.35)], r(0.28, 0.62), r(4, 8), r(0.08, 0.2), r(0.5, 1));
  const high = strikes.filter(({ pool }) => !pool);
  for (let k = 0; k < (plain ? 4 : 18) && high.length; k += 1) { const { at } = high[Math.floor(r(0, high.length - 0.01))]; puff([at[0] + r(0, 0.12), at[1] + r(0.02, 0.12), at[2] + r(0, 0.12)], r(0.14, 0.32), r(2.5, 5), r(0.03, 0.12), r(0.35, 0.7)); }
  // One still curtain of it before the long fall, thin enough to see only where the bow stands in it.
  puff([middle[0] + 0.05, LEVEL_OF_POOL + 1.25, middle[1] + 0.05], 1.25, 1e5, 0, 0.42);
  const cloud = new THREE.InstancedBufferGeometry();
  cloud.setAttribute('position', quad.attributes.position);
  cloud.setIndex(quad.index);
  ['start', 'going', 'life'].forEach((name, k) => cloud.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(puffs.filter((_, q) => q % 3 === k).flat()), 4)));
  cloud.instanceCount = puffs.length / 3;
  const misty = day.drawn(`
varying float vThin;
varying float vSeed;
vec3 bow(float c) {
  float deg = degrees(acos(clamp(c, -1.0, 1.0)));
  vec3 one = exp(-pow((vec3(deg) - vec3(42.8, 41.3, 39.8)) / vec3(1.9, 1.7, 1.9), vec3(2.0)));
  return one + 0.05 * smoothstep(41.5, 34.0, deg);
}
void main() {
  float d = length(vPane);
  vec3 q = vec3(vPane * 1.6, vSeed) + vec3(0.0, -breeze * 0.12, breeze * 0.10);
  float n = noise(q * 1.5) * 0.6 + noise(q * 3.7) * 0.4;
  float a = smoothstep(1.0, 0.15, d + (n - 0.5) * 0.9) * smoothstep(1.0, 0.8, d) * (0.35 + 0.9 * n) * vThin;
  if (a < 0.003) discard;
  vec3 way = normalize(vAt - vEye);
  vec4 air_ = airAt(vAt);
  vec3 sun = (sunAt(vAt, vec3(0.0)) + sunAt(vAt + vec3(0.10, 0.12, 0.05), vec3(0.0)) + sunAt(vAt - vec3(0.12, 0.05, 0.08), vec3(0.0))) / 3.0;
  float to = max(dot(way, sunWay), 0.0);
  vec3 c = skyTint * air_.r * 0.62 + bounceTint * air_.b * 0.4 + sunTint * sun * (0.030 + 0.08 * to + 0.40 * pow(to, 7.0));
  float hide = a * 0.21;
  vec3 seen = c * hide + sunTint * vec3(1.0, 1.06, 1.35) * sun * bow(dot(way, -sunWay)) * a * 0.0044;
  gl_FragColor = vec4(seen, hide);` + END, {}, { ...veil, vertexShader: `
uniform mat4 toRoom; uniform float breeze; attribute vec4 start; attribute vec4 going; attribute vec4 life;
varying vec3 vAt; varying vec3 vEye; varying vec2 vPane; varying vec3 vFace; varying float vThin; varying float vSeed;
void main() {
  vEye = (toRoom * vec4(cameraPosition, 1.0)).xyz;
  float u = fract(breeze / going.w + life.x);
  vec3 p = start.xyz + going.xyz * u * going.w + vec3(sin(breeze * 0.4 + life.y), 0.0, cos(breeze * 0.33 + life.y)) * 0.06;
  float size = start.w * (going.w > 1e4 ? 1.0 : 0.55 + 0.75 * u);
  vec3 way = normalize(vEye - p);
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), way));
  vec3 up = cross(way, side);
  float near = distance(vEye, p);
  vThin = life.z * (going.w > 1e4 ? 1.0 : smoothstep(0.0, 0.18, u) * smoothstep(1.0, 0.5, u)) * smoothstep(size * 0.7, size * 1.8, near);
  p += side * position.x * size + up * position.y * size;
  vPane = position.xy;
  vSeed = life.y;
  vFace = way;
  vAt = p;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}` });
  add(cloud, misty, 7);

  ///////////////
  // The pool
  ///////////////
  // Where the falls strike it: gathered into a few places, each with its share.
  const hits = [];
  for (const { at } of pools) { const near = hits.find((h) => Math.hypot(h[0] - at[0], h[1] - at[2]) < 0.16); if (near) { near[0] += (at[0] - near[0]) / (near[2] + 1); near[1] += (at[2] - near[1]) / (near[2] + 1); near[2] += 1; } else hits.push([at[0], at[2], 1]); }
  hits.sort((a, b) => b[2] - a[2]);
  const most = 5;
  const where = Array.from({ length: most }, (_, k) => { const h = hits[k]; return h ? new THREE.Vector3(h[0], h[1], Math.min(1, 0.35 + h[2] / 14)) : new THREE.Vector3(0, 0, 0); });
  const [rings, round] = plain ? [18, 36] : [30, 60];
  const [px, pz, shore, ix] = [[], [], [], []];
  const water = [];
  const heart = where[0];
  for (let i = 0; i <= rings; i += 1) for (let j = 0; j < round; j += 1) {
    const d = (i / rings) ** 1.25;
    const t = (j / round) * TAU;
    const [ex, ez] = [PLUNGE.at[0] + Math.cos(t) * (PLUNGE.r[0] + 0.02), PLUNGE.at[1] + Math.sin(t) * (PLUNGE.r[1] + 0.02)];
    const x = heart.x + (ex - heart.x) * d;
    const z = heart.y + (ez - heart.y) * d;
    water.push(x, 0, z);
    shore.push(clamp(field(x, LEVEL_OF_POOL, z) / 0.2, -0.2, 1));
    if (i < rings) { const [a, b] = [i * round + j, i * round + ((j + 1) % round)]; ix.push(a, b, a + round, b, b + round, a + round); }
  }
  const plunge = new THREE.BufferGeometry();
  plunge.setAttribute('position', new THREE.Float32BufferAttribute(water, 3));
  plunge.setAttribute('normal', new THREE.Float32BufferAttribute(water.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  plunge.setAttribute('shore', new THREE.Float32BufferAttribute(shore, 1));
  plunge.setIndex(ix);
  // How the water stands at q: rings that travel out from each fall, broken where they cross; a boil under the falls; drips.
  const SWELL = `
uniform vec3 strikes[${most}];
vec3 swell(vec2 q, float t) {
  vec3 s = vec3(0.0);
  for (int i = 0; i < ${most}; i++) {
    float power = strikes[i].z;
    if (power <= 0.0) continue;
    vec2 from = q - strikes[i].xy;
    float d = max(length(from), 0.03);
    vec2 out_ = from / d;
    float wob = noise(vec3(from * 3.1, t * 0.7 + float(i) * 9.0)) * 5.0;
    float fade = exp(-d * 1.5) * power;
    float a = 25.0 * d - 13.5 * t + wob;
    float b = 47.0 * d - 21.0 * t + wob * 1.7 + 2.0;
    s += vec3(sin(a) * 0.0085, cos(a) * 25.0 * 0.0085 * out_) * fade;
    s += vec3(sin(b) * 0.0034, cos(b) * 47.0 * 0.0034 * out_) * fade;
    float boil = exp(-d * d * 22.0) * power;
    float h = noise(vec3(q * 19.0, t * 6.0)) - 0.5;
    s += vec3(h * 0.05, (noise(vec3((q + vec2(0.012, 0.0)) * 19.0, t * 6.0)) - 0.5 - h) * 4.0, (noise(vec3((q + vec2(0.0, 0.012)) * 19.0, t * 6.0)) - 0.5 - h) * 4.0) * boil;
  }
  return s;
}
`;
  const plunging = day.drawn('varying float vShore;\nuniform mat4 toRoom;\n' + GLIMPSE + SWELL + WHITE + `
vec2 cellsAt(vec2 p) {                                // how far the nearest seed is, and the next
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 d = vec2(9.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 o = 0.1 + 0.8 * vec2(noise(vec3(i + g, 3.0)), noise(vec3(i + g, 11.0)));
    float e = length(g + o - f);
    if (e < d.x) d = vec2(e, d.x); else if (e < d.y) d.y = e;
  }
  return d;
}
float lace(vec2 p, float full) {                      // foam: solid where there is much of it, patches where there is little
  p += (vec2(noise(vec3(p * 7.0, 2.0)), noise(vec3(p * 7.0, 8.0))) - 0.5) * 0.09;
  vec2 a = cellsAt(p * 15.0);
  vec2 b = cellsAt(p * 38.0 + 7.0);
  float net = 0.62 * smoothstep(0.42, 0.0, a.y - a.x) + 0.42 * smoothstep(0.50, 0.0, b.y - b.x);
  float patch_ = noise(vec3(p * 4.0, 1.0)) * 0.6 + noise(vec3(p * 11.0, 5.0)) * 0.4;
  // Where it is thin there is no net: patches of froth, soft at their rims, and loose bubbles between.
  float thick = smoothstep(0.70, 1.10, full);
  float froth = smoothstep(0.42, 0.78, noise(vec3(p * 6.0 + 4.0, 7.0))) * (0.45 + 0.75 * noise(vec3(p * 52.0, 3.0)));
  float loose = 0.4 * smoothstep(0.26, 0.10, b.x) * step(0.6, noise(vec3(floor(p * 38.0 + 7.0), 13.0)));
  net = mix(froth + loose, net, thick);
  return smoothstep(1.16 - full, 1.60 - full * 0.8, net * 0.62 + patch_ * 0.75);
}
void main() {
  float t = breeze;
  vec3 way = normalize(vAt - vEye);
  vec2 q = vAt.xz;
  vec3 s = swell(q, t);
  vec2 chop = vec2(noise(vec3(q * 11.0, t * 1.1)), noise(vec3(q.yx * 11.0 + 5.0, t * 1.1))) - 0.5;
  vec2 lean = s.yz + chop * 0.10;
  for (int i = 0; i < 4; i++) {                       // drips from the ledges, each in its own place and time
    float k = float(i);
    float turn = floor(t * 0.31 + k * 0.27);
    float age = fract(t * 0.31 + k * 0.27);
    vec2 at = vec2(${PLUNGE.at[0].toFixed(2)}, ${PLUNGE.at[1].toFixed(2)}) + (vec2(noise(vec3(turn * 3.1, k, 1.5)), noise(vec3(turn * 1.7, k, 8.5))) - 0.5) * 1.9;
    vec2 to = q - at;
    float e = length(to);
    lean += to / max(e, 0.03) * sin((e - age * 0.9) * 60.0) * exp(-pow((e - age * 0.9) * 13.0, 2.0)) * (1.0 - age) * 0.22;
  }
  vec3 n = normalize(vec3(-lean.x, 1.0, -lean.y));
  float look = 0.02 + 0.98 * pow(1.0 - max(dot(-way, n), 0.0), 5.0);
  vec4 a = airAt(vAt + vec3(0.0, 0.3, 0.0));
  vec3 sun = sunAt(vAt, vec3(0.0, 1.0, 0.0));
  // Down into it: pebbles on the bed, the light the ripples gather on them, and the green that deepens over them.
  vec3 bent = refract(way, n, 0.75);
  float deep = mix(0.10, 0.42, smoothstep(0.0, 0.9, vShore));
  vec2 bed = q + bent.xz / max(-bent.y, 0.25) * deep;
  vec2 cell = cellsAt(bed * 9.0);
  float own = noise(vec3(floor(bed * 9.0), 6.0));
  float grit = noise(vec3(bed * 60.0, 2.0));
  vec3 pebble = mix(vec3(0.10, 0.085, 0.06), vec3(0.30, 0.26, 0.19), own) * (0.7 + 0.5 * grit) * smoothstep(0.62, 0.30, cell.x) + vec3(0.018, 0.016, 0.010);
  float net = pow(1.0 - abs(noise(vec3(bed * 7.0 + lean * 0.6, t * 0.9)) * 2.0 - 1.0), 5.0) + pow(1.0 - abs(noise(vec3(bed.yx * 9.3 - lean * 0.5, t * 0.8 + 4.0)) * 2.0 - 1.0), 6.0);
  vec3 thick = exp(-vec3(2.6, 1.15, 1.35) * deep * 2.6);
  vec3 murk = vec3(0.020, 0.052, 0.044) * (skyTint * a.r + sunTint * sun * 0.30);
  vec3 seen = pebble * (skyTint * a.r * 0.75 + sunTint * sun * (0.35 + 1.3 * net) * 0.6) * thick + murk * (1.0 - thick) * 1.6;
  // Bubbles driven under, pale beneath the falls.
  float near = 0.0;
  float full = 0.0;
  vec2 drift = vec2(0.0);
  for (int i = 0; i < ${most}; i++) if (strikes[i].z > 0.0) {
    vec2 from = q - strikes[i].xy;
    float d = length(from);
    near += strikes[i].z * exp(-d * d * 8.0);
    full += strikes[i].z * exp(-d * 2.1);
    drift += from / max(d, 0.05) * strikes[i].z * exp(-d * 1.6);
  }
  seen = mix(seen, whiteAt(vAt, vec3(0.0, 1.0, 0.0), way, 0.0) * vec3(0.42, 0.72, 0.68), clamp(near * 0.75, 0.0, 0.8) * (0.6 + 0.6 * noise(vec3(q * 9.0, t * 2.4))));
  vec3 back = reflect(way, n);
  seen = seen * (1.0 - look) + seenFrom(vAt, normalize(back + vec3(0.0, 0.05, 0.0)), 1.0) * look * 1.15;
  seen += sunTint * sun * pow(max(dot(back, sunWay), 0.0), 420.0) * 7.0;
  vec4 me = metIn(toRoom, vAt, way, n, 0.2);          // whoever stands by it (self.js), under the foam
  seen = mix(seen, me.rgb, me.a);
  // Foam, carried out on the water, dying as it goes, gathering at the stones.
  float turnA = fract(t * 0.42);
  float turnB = fract(t * 0.42 + 0.5);
  drift = drift / max(length(drift), 0.3);
  float some = clamp(full * 0.92 + 0.30 * smoothstep(0.55, 0.0, vShore) * (0.55 + 0.45 * noise(vec3(q * 4.0, t * 0.35))), 0.0, 1.1) * (0.72 + 0.5 * noise(vec3(q * 3.1 - drift * t * 0.2, t * 0.23)));
  float fa = lace(q - drift * (turnA - 0.5) * 0.46 + 3.0 * floor(t * 0.42), some);
  float fb = lace(q - drift * (turnB - 0.5) * 0.46 + 3.0 * floor(t * 0.42 + 0.5) + 1.7, some);
  float foam = mix(fa, fb, abs(turnA * 2.0 - 1.0));
  foam = clamp(max(foam, smoothstep(0.22, 0.62, near * (0.55 + 0.75 * noise(vec3(q * 23.0, t * 5.0)) * noise(vec3(q * 9.0, t * 3.0)) * 1.6))), 0.0, 1.0);
  vec3 lather = whiteAt(vAt, normalize(vec3(-lean.x * 2.0, 1.0, -lean.y * 2.0)), way, 0.0) * (0.72 + 0.4 * noise(vec3(q * 70.0, t)));
  seen = mix(seen, lather, foam * 0.92);
  seen = through(seen, vEye, vAt);
  gl_FragColor = vec4(seen, 1.0);` + END, { strikes: { value: where } }, { vertexShader: 'uniform mat4 toRoom; uniform float breeze; uniform sampler2D grain; attribute float shore; varying float vShore; varying vec3 vAt; varying vec3 vEye; varying vec2 vPane; varying vec3 vFace;\nfloat noise(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 g = textureLod(grain, (i.xy + vec2(37.0, 17.0) * i.z + f.xy + 0.5) / 256.0, 0.0).rg; return mix(g.x, g.y, f.z); }\n' + SWELL + 'void main() { vPane = uv; vShore = shore; vFace = vec3(0.0, 1.0, 0.0); vec3 p = position + vec3(0.0, swell(position.xz, breeze).x, 0.0); vAt = p + vec3(0.0, ' + LEVEL_OF_POOL.toFixed(2) + ', 0.0); vEye = (toRoom * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }' });
  const pool = add(plunge, plunging, 0);
  pool.position.y = LEVEL_OF_POOL;
  return { pool, strikes: where, middle, tris: index.length / 3 + ix.length / 3 + (drop.length / 3) * 2 + (puffs.length / 3) * 2, drops: drop.length / 3 };
}

///////////////
// Its voice
///////////////

// What the fall sounds like, made as it is heard and played through the page's own sound, at the level the owner has
// picked there (as sonics.js does): three bands of noise, a low one for the pool, a middle one for the water on the
// stone and a high hiss near to, and a few round notes for drops. It dies away by itself when nobody asks for it.
export function voice(places) {
  let made = null;
  let was = -1;
  const make = ({ context, master }) => {
    const long = 3.7;
    const buffer = context.createBuffer(2, Math.floor(context.sampleRate * long), context.sampleRate);
    const roll = dice(299);
    for (let c = 0; c < 2; c += 1) {
      const data = buffer.getChannelData(c);
      let brown = 0;
      for (let k = 0; k < data.length; k += 1) { const white = roll(-1, 1); brown = brown * 0.985 + white * 0.12; data[k] = white * 0.5 + brown; }
      const seam = 2400;                              // its end runs into its start
      for (let k = 0; k < seam; k += 1) { const u = k / seam; data[data.length - seam + k] = data[data.length - seam + k] * (1 - u) + data[k] * u; }
    }
    const out = context.createGain();
    out.gain.value = 0;
    const pan = context.createStereoPanner();
    pan.connect(out).connect(master);
    const layer = (type, pitch, q, rate) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = 2400 / context.sampleRate;
      source.playbackRate.value = rate;
      const shape = context.createBiquadFilter();
      shape.type = type;
      shape.frequency.value = pitch;
      shape.Q.value = q;
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(shape).connect(gain).connect(pan);
      source.start();
      return { gain, shape };
    };
    return { context, out, pan, low: layer('lowpass', 420, 0.4, 0.62), mid: layer('bandpass', 1150, 0.6, 1), high: layer('highpass', 3600, 0.3, 1.31), next: 0 };
  };
  return (t, eye, yaw) => {
    const sound = globalThis.window?.herdrWorld?.sound;
    if (!sound || sound.level?.() === 'off') return;
    const tap = sound.tap?.();
    if (!tap || tap.context.state !== 'running') return;
    if (!made || made.context !== tap.context) made = make(tap);
    if (t - was < 0.08 && t >= was) return;
    was = t;
    const now = made.context.currentTime;
    const [far, side] = places.reduce(([d, s], p) => { const [x, y, z] = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]]; const l = Math.hypot(x, y, z); return l < d ? [l, (x * Math.cos(yaw) - z * Math.sin(yaw)) / Math.max(l, 0.8)] : [d, s]; }, [99, 0]);
    const close = 1 / (1 + (far / 1.5) ** 1.5);
    const to = (param, value, slow = 0.12) => param.setTargetAtTime(value, now, slow);
    to(made.low.gain.gain, 0.34 * close + 0.05);
    to(made.mid.gain.gain, 0.26 * close * (0.92 + 0.08 * Math.sin(t * 1.7) * Math.sin(t * 0.61)));
    to(made.high.gain.gain, 0.17 * close * close);
    to(made.mid.shape.frequency, 900 + 700 * close);
    to(made.pan.pan, clamp(side * 0.7, -0.8, 0.8));
    made.out.gain.cancelScheduledValues(now);
    to(made.out.gain, 0.42);
    made.out.gain.setTargetAtTime(0, now + 1.1, 0.35);
    // A drop into still water: a short round note that slides up.
    if (now > made.next) {
      made.next = now + 0.10 + 0.5 * Math.abs(Math.sin(now * 91.7));
      const pitch = 520 + 900 * Math.abs(Math.sin(now * 37.3));
      const osc = made.context.createOscillator();
      const gain = made.context.createGain();
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(pitch * 1.7, now + 0.05);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.05 * close, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      osc.connect(gain).connect(made.pan);
      osc.start(now);
      osc.stop(now + 0.1);
      osc.onended = () => gain.disconnect();
    }
  };
}
