// The star chart room's glazed case, under the stair's landing: skies kept under glass, sixteen balls with
// each its own small heaven turning in it, among the instruments that found them. Each ball is one face
// turned to the eye; what is in it is worked out along the eye's line through it.
import { THREE, std, basic, canvasTex } from './kit.js';
import { TAU, hash, slab, bar, bent, hoop } from './starry.js';
import { gallifreyan } from '../../kit.js';
import { PALE, fine, flat, moulded, run, starry, touch, upright, held, titled } from './starcharts-parts.js';
import { armillary } from './starcharts-wall.js';

const AT = [9.06, -8.98], WIDE = 1.84, DEEP = 0.46, SHELVES = [0.682, 1.25, 1.85], TOP = 2.5;
// Each: shelf, across, how big, which heaven, its light, its foot, its name's number.
const SKIES = [
  [2, -0.68, 0.085, 0, '#7AA8FF', 0, 36], [2, -0.41, 0.062, 5, '#FFD890', 1, 7], [2, 0.18, 0.066, 6, '#FF7A50', 2, 25], [2, 0.66, 0.092, 1, '#C070FF', 0, 3],
  [1, -0.7, 0.066, 3, '#FFB050', 2, 15], [1, -0.17, 0.076, 1, '#40D8C0', 1, 39], [1, 0.19, 0.095, 4, '#FF9038', 0, 17], [1, 0.7, 0.07, 2, '#F0C080', 1, 30],
  [0, -0.24, 0.07, 7, '#50FFA0', 2, 29], [0, 0.24, 0.1, 0, '#FF80C0', 0, 41], [0, 0.55, 0.06, 5, '#90D0FF', 1, 40], [0, 0.76, 0.05, 6, '#60A0FF', 2, 46 - 4],
];
const FEET = [0.05, 0.075, 0.035];
const spot = ([shelf, x, r, , , foot]) => [AT[0] + x, SHELVES[shelf] + FEET[foot] + r * 0.93, AT[1] + 0.25 - 0.05 * hash(x * 31 + shelf)];
const g3 = (v) => v.toFixed(3);
const vec = (list) => 'vec3(' + list.map(g3).join(', ') + ')';

// The light the balls throw on what is round them, and on the shelf they stand on.
export const CASE = `
const vec3 keptAt[${SKIES.length}] = vec3[${SKIES.length}](${SKIES.map((s) => vec(spot(s))).join(', ')});
const vec3 keptHue[${SKIES.length}] = vec3[${SKIES.length}](${SKIES.map(([, , r, , tone]) => { const c = new THREE.Color(tone).multiplyScalar(6 * r); return vec([c.r, c.g, c.b]); }).join(', ')});
vec3 keptLit(vec3 p, vec3 n, vec3 eye, vec3 body, vec3 gloss, float power, float sharp) {
  vec3 s = vec3(0.0);
  if (p.x < ${g3(AT[0] - WIDE / 2 - 0.02)} || p.z > ${g3(AT[1] + DEEP + 0.3)} || p.z < ${g3(AT[1] - 0.02)} || p.y > 2.7) return s;
  for (int i = 0; i < ${SKIES.length}; i++) {
    vec3 way = keptAt[i] - p; float d = length(way);
    if (d > 0.62) continue;
    // No light through a shelf.
    if (${SHELVES.slice(1).map((y) => '(p.y - ' + g3(y - 0.012) + ') * (keptAt[i].y - ' + g3(y - 0.012) + ') < 0.0').join(' || ')}) continue;
    way /= max(d, 1e-3);
    float glint = pow(max(dot(n, normalize(way + eye)), 0.0), power) * (0.1 + 1.6 * sharp * sharp);
    s += keptHue[i] * (1.0 - smoothstep(0.3, 0.62, d)) / (0.35 + 34.0 * d * d) * (body * max((dot(n, way) + 0.3) / 1.3, 0.0) * 2.2 + gloss * glint);
  }
  return s;
}
`;

// The balls: a clear glass skin, its rim bright, the case's long lamp and a window shining on it, and within it
// a wheel of stars, a cloud, a ringed world, a pair of suns, a dark star in its fire, a swarm, a burst, a green storm.
function heavens(time) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time },
    vertexShader: `attribute vec4 kept; varying vec3 vWay; varying vec3 vMid; varying float vR; varying float vKind; varying vec3 vHue;
      void main() {
        vec4 mid = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float r = kept.w; vec3 to = mid.xyz - cameraPosition; float d = length(to); to /= d;
        vec3 side = normalize(cross(to, vec3(0.0, 1.0, 0.0))), up = cross(side, to);
        float wide = r / sqrt(max(1.0 - r * r / (d * d), 0.05)) * 1.03;
        vec3 at = mid.xyz + (side * position.x + up * position.y) * wide;
        vWay = at - cameraPosition; vMid = mid.xyz - cameraPosition; vR = r; vKind = floor(kept.x + 0.5); vHue = instanceColor;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `uniform float time; varying vec3 vWay; varying vec3 vMid; varying float vR; varying float vKind; varying vec3 vHue;
      float cell(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float fog(vec3 p) { vec3 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f);
        return mix(mix(mix(cell(i), cell(i + vec3(1, 0, 0)), f.x), mix(cell(i + vec3(0, 1, 0)), cell(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(cell(i + vec3(0, 0, 1)), cell(i + vec3(1, 0, 1)), f.x), mix(cell(i + vec3(0, 1, 1)), cell(i + 1.0), f.x), f.y), f.z); }
      float fbm(vec3 p) { return fog(p) * 0.55 + fog(p * 2.1 + 3.1) * 0.28 + fog(p * 4.3 + 7.7) * 0.17; }
      float sown(vec3 d, float many) { vec3 g = d * many, c = floor(g); float h = cell(c); vec3 q = fract(g) - 0.5 - 0.5 * (vec3(cell(c + 3.0), cell(c + 7.0), cell(c + 11.0)) - 0.5); return step(0.86, h) * exp(-dot(q, q) * 90.0) * (0.4 + h * 0.8 + 0.4 * sin(time * (1.0 + 3.0 * h) + h * 90.0)); }
      void main() {
        vec3 w = normalize(vWay); float b = dot(vMid, w); vec3 off = vMid - b * w; float q = length(off) / vR, px = fwidth(q);
        float edge = 1.0 - smoothstep(1.0 - px, 1.0 + px * 0.5, q);
        if (edge <= 0.0) discard;
        float half_ = sqrt(max(1.0 - q * q, 0.0));
        vec3 n = normalize(-off / vR - w * half_), into = refract(w, n, 0.72);
        // In the ball's own measure, tilted and slowly turning.
        float s = time * 0.09 + vKind; mat3 spin = mat3(cos(s), 0.0, sin(s), 0.0, 1.0, 0.0, -sin(s), 0.0, cos(s)), lean = mat3(1.0, 0.0, 0.0, 0.0, 0.86, 0.5, 0.0, -0.5, 0.86);
        vec3 o = n, d = into, lo = spin * (lean * o), ld = spin * (lean * d); float deep = -2.0 * dot(o, d);
        vec3 c = vec3(0.006, 0.008, 0.02) + vHue * 0.03;
        vec3 hot = mix(vHue, vec3(1.0), 0.6);
        c += hot * sown(normalize(lo + ld * deep), 9.0) * 0.8 + vec3(0.9, 0.95, 1.0) * sown(normalize(lo + ld * deep) + 4.0, 17.0) * 0.6;
        float near = -dot(lo, ld); vec3 close = lo + ld * near; float miss = length(close);
        if (vKind < 0.5) {
          float t = -lo.y / ld.y; vec3 p = lo + ld * t; float r = length(p.xz);
          if (t > 0.0 && t < deep) { float a = atan(p.z, p.x), arm = pow(0.5 + 0.5 * cos(2.0 * a + 9.0 * log(r + 0.06)), 2.2), grit = fbm(vec3(p.xz * 9.0, 2.0)); c += (hot * exp(-r * 7.0) * 2.4 + mix(vHue, vec3(1.0, 0.5, 0.75), step(0.62, grit) * 0.6) * arm * exp(-r * 2.6) * (0.4 + 1.6 * grit) * 1.5) * smoothstep(0.92, 0.6, r); }
          c += hot * exp(-miss * miss * 60.0) * 0.8;
        } else if (vKind < 1.5 || vKind > 6.5) {
          bool storm = vKind > 6.5;
          for (int k = 0; k < 10; k++) { vec3 p = lo + ld * deep * (float(k) + 0.5) / 10.0; float in_ = 1.0 - dot(p, p); float g = storm ? fbm(vec3(p.x * 2.0, p.y * 7.0 + 2.0 * fog(p * 2.0 + time * 0.1), p.z * 2.0) + time * 0.12) : fbm(p * 2.6 + vKind * 4.0 + 0.6 * fbm(p * 3.0)); g = smoothstep(0.46, 0.82, g) * in_; c += mix(vHue, storm ? vec3(0.5, 0.9, 1.0) : vec3(1.0, 0.35, 0.45), smoothstep(-0.6, 0.6, p.x + p.y)) * g * 0.75; }
          c += hot * exp(-miss * miss * 90.0) * 0.5;
        } else if (vKind < 2.5) {
          float hh = 0.2 - miss * miss; float tp = near - sqrt(max(hh, 0.0)); float t = -lo.y / ld.y; vec3 p = lo + ld * t; float r = length(p.xz);
          vec3 sun = normalize(vec3(0.6, 0.5, 0.5));
          if (hh > 0.0) { vec3 m = normalize(lo + ld * tp); float band = 0.5 + 0.5 * sin(m.y * 24.0 + 3.0 * fog(m * 3.0)); c = mix(vHue * 1.2, vec3(0.85, 0.36, 0.16), band * 0.75) * (0.14 + 1.5 * max(dot(m, sun), 0.0)); }
          if (t > 0.0 && t < deep && r > 0.55 && r < 0.88 && (hh <= 0.0 || t < tp)) c = mix(c, vHue * (0.5 + 1.0 * fog(vec3(r * 18.0, 1.0, 1.0))), 0.8 * step(0.03, abs(r - 0.76)));
        } else if (vKind < 3.5) {
          for (int k = 0; k < 2; k++) { float a = time * 0.5 + float(k) * 3.14159; vec3 m = vec3(cos(a), 0.12 * sin(a), sin(a)) * (k == 0 ? 0.3 : 0.46); float e = length(cross(m - lo, ld)); vec3 tone = k == 0 ? hot : vec3(0.55, 0.75, 1.0); c += tone * (exp(-e * e * (k == 0 ? 90.0 : 260.0)) * 2.2 + 0.05 / (e * 9.0 + 0.14)); }
          float t = -lo.y / ld.y; vec3 p = lo + ld * t; c += vHue * 0.35 * exp(-pow((length(p.xz) - 0.6) * 12.0, 2.0)) * step(0.0, t) * step(t, deep);
        } else if (vKind < 4.5) {
          float t = -lo.y / ld.y; vec3 p = lo + ld * t; float r = length(p.xz), a = atan(p.z, p.x);
          float fire = smoothstep(0.3, 0.36, r) * exp(-(r - 0.32) * 5.5) * (0.5 + 0.9 * fbm(vec3(cos(a + r * 7.0 - time * 0.7) * 3.0, sin(a + r * 7.0 - time * 0.7) * 3.0, r * 12.0)));
          float hole = smoothstep(0.24, 0.25, miss); c *= hole; c += hot * 1.8 * exp(-pow((miss - 0.27) * 34.0, 2.0));
          if (t > 0.0 && t < deep && (miss > 0.24 || t < near)) c += mix(vHue, vec3(1.0, 0.9, 0.7), smoothstep(0.55, 0.32, r)) * fire * 2.6;
        } else if (vKind < 5.5) {
          for (int k = 0; k < 7; k++) { vec3 p = lo + ld * deep * (float(k) + 0.5) / 7.0; float r = length(p); c += mix(hot, vHue, r) * sown(p + 9.0, 8.0) * exp(-r * r * 2.6) * 4.5; }
          c += vHue * exp(-miss * miss * 5.0) * 0.55 + hot * exp(-miss * miss * 26.0) * 0.8;
        } else {
          for (int k = 0; k < 10; k++) { vec3 p = lo + ld * deep * (float(k) + 0.5) / 10.0; float r = length(p), rays = fbm(normalize(p) * 5.0 + 3.0); c += mix(vHue, vec3(0.4, 0.6, 1.0), smoothstep(0.4, 0.8, r)) * exp(-pow((r - 0.5 - 0.25 * (rays - 0.5)) * 8.0, 2.0)) * (0.2 + 1.5 * smoothstep(0.4, 0.7, rays)) * 0.5; }
          c += hot * exp(-miss * miss * 160.0) * 2.0;
        }
        // The glass itself.
        float rim = pow(1.0 - half_, 2.6); vec3 back = reflect(w, n);
        c = c * (1.0 - 0.6 * rim) + (vHue * 0.55 + vec3(0.30, 0.24, 0.18)) * rim * (0.35 + 0.65 * smoothstep(-0.6, 0.6, n.y));
        c += vec3(1.0, 0.86, 0.62) * 1.5 * smoothstep(0.045, 0.0, abs(n.y - 0.7)) * smoothstep(0.55, 0.3, abs(dot(n, normalize(cross(w, vec3(0.0, 1.0, 0.0)))) + 0.05));
        c += vec3(1.0, 0.95, 0.85) * smoothstep(0.978, 0.99, dot(n, normalize(-w + vec3(0.0, 0.5, 0.0) - 0.75 * normalize(cross(w, vec3(0.0, 1.0, 0.0))))));
        c += vHue * 0.35 * smoothstep(0.3, 1.0, q) * smoothstep(0.0, -0.9, n.y);
        gl_FragColor = vec4(c / (1.0 + max(c - 0.75, 0.0) * 0.55), edge);
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
}
// Velvet for its back: folds hung close, dark between.
function velvet(pen, w, h) {
  for (let x = 0; x < w; x += 1) { const a = 0.5 + 0.5 * Math.sin((x / w) * TAU * 9 + 1.3 * Math.sin((x / w) * TAU * 2)), k = 0.18 + 0.82 * a ** 1.5; pen.fillStyle = 'rgb(' + [58 * k + 8, 20 * k + 5, 74 * k + 14].map(Math.round).join(',') + ')'; pen.fillRect(x, 0, 1, h); }
}

export function glazedCase(at) {
  const { pile, f, own, soft, room, light, idles, tools } = at;
  const c = pile.on([AT[0], 0, AT[1]]), w = WIDE, deep = DEEP, high = TOP - 0.66;
  // Its foot: a cupboard, panelled, with a plinth and a nosed top.
  c.put(f.dark, slab(w, 0.6, deep, 0.008), [0, 0.33, 0]);
  c.put(f.dark, run([[0, 0.08], [deep + 0.004, 0.08], [deep + 0.02, 0.062], [deep + 0.02, 0]], w), [0, 0, 0], [0, 0, 0], 1, '#D8C4B6');
  for (const s of [-1, 1]) {
    const door = c.on([s * w * 0.245, 0.36, deep]);
    door.put(f.walnut, slab(w / 2 - 0.08, 0.48, 0.012, 0.006), [0, 0, 0], [0, 0, 0], 1, PALE[s + 1]);
    door.put(f.walnut, moulded(w / 2 - 0.26, 0.3, [[-0.008, 0], [0, 0.012], [0.012, 0.014], [0.018, 0.006], [0.026, 0.01], [0.032, 0]]), [0, 0, 0.012], [0, 0, 0], 1, '#FFE8D0');
    c.put(f.brass, fine([[0.02, 0], [0.018, 0.004], [0.007, 0.007], [0.009, 0.016], [0.016, 0.022], [0.013, 0.031], [0, 0.034]], 18), [s * 0.055, 0.4, deep + 0.012], [Math.PI / 2, 0, 0]);
  }
  c.put(f.walnut, run([[0, 0.682], [deep + 0.034, 0.682], [deep + 0.044, 0.676], [deep + 0.044, 0.662], [deep + 0.03, 0.654], [deep + 0.024, 0.646], [deep + 0.008, 0.638], [deep, 0.63]], w + 0.02), [0, 0, 0], [0, 0, 0], 1, '#F4E0D0');
  // Its back of plum velvet, its sides, the posts with a gilt bead, the bar between its doors.
  const cloth = Object.assign(at.own.cloth.clone(), {});
  cloth.map = own.metres(canvasTex(256, 8, velvet), 0.92, 1); cloth.bumpMap = null; cloth.emissive.set('#06020A'); cloth.onBeforeCompile = () => {}; cloth.customProgramCacheKey = () => '';
  c.put(light(cloth), flat(w - 0.1, high), [0, 0.68 + high / 2, 0.004]);
  for (const s of [-1, 1]) {
    c.put(f.walnut, flat(deep, high), [s * (w / 2 - 0.05), 0.68 + high / 2, deep / 2], [0, (-s * Math.PI) / 2, 0], 1, '#A08C80');
    c.put(f.walnut, upright([[0, 0.028], [deep - 0.012, 0.028], [deep - 0.004, 0.022], [deep, 0.012], [deep, -0.012], [deep - 0.004, -0.022], [deep - 0.012, -0.028], [0, -0.028]], high + 0.04), [s * (w / 2 - 0.028), 0.68 + high / 2, 0], [0, 0, 0], 1, '#F2DEC8');
    c.put(own.gilt, upright([[deep - 0.004, 0.006], [deep + 0.005, 0.003], [deep + 0.005, -0.003], [deep - 0.004, -0.006]], high), [s * (w / 2 - 0.028), 0.68 + high / 2, 0]);
  }
  c.put(f.walnut, upright([[deep - 0.03, 0.018], [deep - 0.008, 0.018], [deep, 0.01], [deep, -0.01], [deep - 0.008, -0.018], [deep - 0.03, -0.018]], high), [0, 0.68 + high / 2, 0], [0, 0, 0], 1, '#F2DEC8');
  for (const s of [-1, 1]) c.put(f.brass, fine([[0.009, 0], [0.008, 0.004], [0.004, 0.006], [0.0085, 0.014], [0, 0.019]], 14), [s * 0.009, 1.55, deep], [Math.PI / 2, 0, 0], 0.9);
  // Its head: a cornice, gilt leaves in the corners of each door, the plate, and the long lamp behind.
  c.put(f.walnut, run([[0, 2.64], [deep + 0.07, 2.64], [deep + 0.076, 2.628], [deep + 0.05, 2.606], [deep + 0.044, 2.594], [deep + 0.014, 2.588], [deep + 0.01, 2.51], [deep, 2.5], [deep - 0.05, 2.5]], w), [0, 0, 0], [0, 0, 0], 1, '#F2DEC8');
  c.put(own.gilt, run([[deep + 0.008, 2.592], [deep + 0.02, 2.586], [deep + 0.008, 2.58]], w), [0, 0, 0]);
  c.put(own.engraved, titled(0.62, 0.0775), [0, 2.5455, deep + 0.0135]);
  c.put(f.brass, moulded(0.62, 0.0775, [[-0.002, 0], [0.002, 0.006], [0.01, 0]]), [0, 2.5455, deep + 0.012]);
  c.put(own.bulb, bar([-w / 2 + 0.12, 2.475, deep - 0.06], [w / 2 - 0.12, 2.475, deep - 0.06], 0.009, 6));
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    const q = c.on([s * (e < 0 ? 0.03 : w / 2 - 0.07), 2.49, deep - 0.006], [0, 0, 0], [s * -e, 1, 1]);
    for (let k = 0; k < 4; k += 1) { const a = 0.18 + k * 0.38, long = 0.13 - 0.018 * Math.abs(k - 1.5); q.put(own.gilt, starry(2, long / 2, 0.014, 0.008), [Math.cos(a) * long * 0.55, -Math.sin(a) * long * 0.55, 0], [0, 0, -a - Math.PI / 2]); }
  }
  // Shelves nosed with brass, each with a little gallery along its front.
  SHELVES.forEach((y, k) => {
    if (k) { c.put(f.walnut, run([[0.004, y], [deep - 0.05, y], [deep - 0.05, y - 0.018], [0.004, y - 0.018]], w - 0.1), [0, 0, 0], [0, 0, 0], 1, '#C8AC98'); c.put(f.brass, run([[deep - 0.05, y + 0.001], [deep - 0.044, y - 0.004], [deep - 0.044, y - 0.014], [deep - 0.05, y - 0.019]], w - 0.1), [0, 0, 0]); }
    for (const s of [-1, 1]) {
      const z = deep - 0.056;
      c.put(f.brass, bar([s * 0.02, y + 0.036, z], [s * (w / 2 - 0.05), y + 0.036, z], 0.0032, 6));
      for (let q = 0; q < 5; q += 1) { c.put(f.brass, bar([s * (0.05 + q * 0.196), y, z], [s * (0.05 + q * 0.196), y + 0.036, z], 0.0034, 6, 0.0024)); c.put(f.brass, fine([[0.0024, 0.03], [0.0056, 0.0365], [0, 0.043]], 7), [s * (0.05 + q * 0.196), y, z]); }
    }
  });
  // The balls on their feet: a ring on three claws, a turned stem, a cushion of brass.
  const balls = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), null, SKIES.length), time = { value: 0 }, kept = new Float32Array(SKIES.length * 4);
  SKIES.forEach((sky, k) => {
    const [shelf, x, r, kind, tone, foot, name] = sky, [, y, Z] = spot(sky), z = Z - AT[1], b = c.on([x, SHELVES[shelf], z]), up = FEET[foot];
    balls.setMatrixAt(k, new THREE.Matrix4().setPosition(...spot(sky)));
    balls.setColorAt(k, new THREE.Color(tone));
    kept.set([kind, 0, 0, r], k * 4);
    touch(c, own, x, SHELVES[shelf], z, r * 3, r * 2.6);
    if (foot === 0) {
      b.put(f.brass, fine([[r * 0.62, up], [r * 0.66, up + 0.006], [r * 0.56, up + 0.008]], 24));
      for (let q = 0; q < 3; q += 1) { const a = (q / 3) * TAU + 0.5; b.put(f.brass, bent([[Math.sin(a) * r * 0.62, up + 0.003, Math.cos(a) * r * 0.62], [Math.sin(a) * r * 0.86, up * 0.6, Math.cos(a) * r * 0.86], [Math.sin(a) * r * 0.66, 0.012, Math.cos(a) * r * 0.66], [Math.sin(a) * r * 0.9, 0.004, Math.cos(a) * r * 0.9]], 0.0042, 6, 4)); }
    } else if (foot === 1) b.put(f.brass, fine([[r * 0.8, 0], [r * 0.82, 0.006], [r * 0.6, 0.013], [0.012, 0.024], [0.017, 0.034], [0.01, 0.044], [r * 0.42, up - 0.002], [r * 0.5, up + 0.006], [r * 0.4, up + 0.006]], 22));
    else b.put(own.gilt, fine([[r * 0.86, 0], [r * 0.9, 0.008], [r * 0.84, 0.017], [r * 0.72, 0.021], [r * 0.6, up + 0.004], [r * 0.5, up - 0.002]], 22));
    held(c, at, 0.088, 0.022, name, [x, SHELVES[shelf] - (shelf ? 0.012 : 0.0), shelf ? deep - 0.043 : deep - 0.0], { near: false });
  });
  balls.geometry.setAttribute('kept', new THREE.InstancedBufferAttribute(kept, 4));
  balls.material = heavens(time);
  balls.name = 'skies'; balls.frustumCulled = false; balls.renderOrder = 1;
  room.add(balls);
  room.add(tools.sparks(SKIES.flatMap(spot), SKIES.flatMap(([, , , , tone]) => { const q = new THREE.Color(tone); return [q.r * 0.13, q.g * 0.13, q.b * 0.13]; }), SKIES.map(([, , r]) => r * 5), true));
  idles.push((t) => { time.value = t; });
  // Among them the instruments: an armillary, astrolabes cut with an old round writing, a glass of bright sand, a crystal.
  touch(c, own, 0.42, SHELVES[2], 0.2, 0.26, 0.24); armillary(c.on([0.42, SHELVES[2], 0.2]), at, 0.105);
  touch(c, own, -0.14, SHELVES[2], 0.2, 0.2, 0.2);
  const sand = c.on([-0.14, SHELVES[2], 0.2]);
  for (const q of [0, 0.232]) sand.put(f.brass, fine([[0.062, 0], [0.066, 0.004], [0.066, 0.012], [0.05, 0.018], [0, 0.0185]], 22), [0, q, 0]);
  for (let q = 0; q < 4; q += 1) { const a = (q / 4) * TAU + 0.6; sand.put(f.brass, fine([[0.0035, 0.016], [0.0055, 0.07], [0.0035, 0.125], [0.0055, 0.18], [0.0035, 0.234]], 7), [Math.sin(a) * 0.053, 0, Math.cos(a) * 0.053]); }
  sand.put(own.sandglass ??= Object.assign(basic('#FFFFFF', { opacity: 0.2, depthWrite: false }), {}), fine([[0.036, 0.02], [0.042, 0.05], [0.034, 0.09], [0.006, 0.125], [0.034, 0.16], [0.042, 0.2], [0.036, 0.23]], 22));
  sand.put(own.glow, fine([[0.034, 0.021], [0.039, 0.045], [0.004, 0.078], [0, 0.078]], 20)); sand.put(own.glow, fine([[0.0045, 0.127], [0.028, 0.158], [0, 0.16]], 18)); sand.put(own.glow, bar([0, 0.07, 0], [0, 0.13, 0], 0.0011, 5));
  const writ = std('#FFFFFF', { rough: 0.28, metal: 0.6, flat: false, emissive: '#1C1206' });
  writ.map = canvasTex(256, 256, (pen, W) => { pen.fillStyle = '#C89A50'; pen.fillRect(0, 0, W, W); gallifreyan(pen, W / 2, W / 2, W * 0.44, '#3A1E08', 5); });
  light(writ);
  for (const [x, y, r] of [[-0.44, SHELVES[1], 0.13], [-0.62, SHELVES[0], 0.19]]) {
    const q = c.on([x, y + r + 0.02, 0.19], [-0.14, 0.12, 0]);
    q.put(writ, new THREE.CircleGeometry(r * 0.92, 40));
    q.put(f.brass, fine([[r * 1.01, -0.012], [r * 1.02, 0.004], [r * 0.98, 0.012], [r * 0.93, 0.01], [r * 0.9, 0.001]], 48), [0, 0, 0], [Math.PI / 2, 0, 0]);
    q.put(f.brass, hoop(0.018, 0.0036, 18, 6), [0, r + 0.02, 0]);
    q.put(f.brass, slab(r * 1.7, 0.016, 0.004, 0.0015), [0, 0, 0.006], [0, 0, 0.5]); q.put(f.brass, fine([[0.013, 0], [0.011, 0.008], [0, 0.012]], 16), [0, 0, 0.008], [Math.PI / 2, 0, 0]);
    c.put(f.walnut, slab(r * 1.1, 0.026, 0.13, 0.006), [x, y + 0.013, 0.12], [0, 0.12, 0]); touch(c, own, x, y, 0.2, r * 2, 0.22);
  }
  const shard = c.on([0.47, SHELVES[1], 0.2]);
  touch(c, own, 0.47, SHELVES[1], 0.2, 0.2, 0.2);
  shard.put(f.brass, fine([[0.055, 0], [0.057, 0.006], [0.04, 0.016], [0.044, 0.026], [0.036, 0.03]], 20));
  for (const [x, y, z, s, turn] of [[0, 0.115, 0, 1, 0.05], [0.026, 0.075, 0.012, 0.62, -0.35], [-0.026, 0.08, 0.004, 0.68, 0.4], [0.006, 0.062, -0.022, 0.5, 0.1]]) shard.put(own.crystal, fine([[0, -0.1], [0.021, -0.07], [0.024, 0.055], [0, 0.105]], 6), [x, y, z], [0, x * 40, turn], s, ['#62D8F0', '#8AE8FF', '#4AB0E8'][Math.floor(hash(x * 91 + 3) * 3)]);
  // The doors' glass.
  const pane = new THREE.PlaneGeometry(w - 0.12, high - 0.02), across = pane.attributes.uv; for (let i = 0; i < 4; i += 1) across.setXY(i, 0.03 + 0.94 * across.getX(i), 0.03 + 0.94 * across.getY(i));      // without its drawn edge
  c.put(own.sheen, pane, [0, 0.68 + high / 2, deep - 0.012]);
  soft.put(AT[0], -8.5, 2.2, 0.7);
}
