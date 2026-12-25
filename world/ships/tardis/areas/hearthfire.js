// The library's fire itself: split logs on a pair of forged dogs over a bed of coals and ash, flames
// worked out through the depth of the air over them, their smoke and sparks, the cast fireback, the
// firebrick, the glazed tiles of the cheeks, a basket of logs and the irons. All in the chimneypiece's
// own frame (fireside.js): x to the right as one faces the fire, y up from the floor, z out of the wall.
import { THREE, std, canvasTex } from '../../../../storyboard/rig.js';
import { TAU } from '../kit.js';
import { relief } from '../../../../storyboard/shipkit.js';
import { LOW } from './glowing.js';
import { turned, dice } from './library.js';
import { limb, shapeOf, worn } from './fireside.js';

const px = (n) => (LOW ? Math.round(n / 2) : n);
const FIRE_AT = new THREE.Vector3(0, 0.42, 0.33);   // the middle of the flames
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// The logs, each from a to b, r thick: 'split' is the way its cleft face looks, round the log from
// straight up toward the room (none, a round one); 'burnt' how far gone it is, 0 to 1.
const LOGS = [
  { a: [-0.4, 0.25, 0.185], b: [0.4, 0.256, 0.178], r: 0.082, seed: 3, burnt: 0.8 },
  { a: [-0.375, 0.226, 0.392], b: [0.385, 0.222, 0.375], r: 0.066, seed: 8, burnt: 0.78 },
  { a: [-0.31, 0.352, 0.33], b: [0.33, 0.386, 0.215], r: 0.062, seed: 14, split: 1.0, burnt: 0.6 },
  { a: [0.17, 0.325, 0.41], b: [-0.17, 0.485, 0.2], r: 0.037, seed: 21, burnt: 0.4 },
  { a: [0.37, 0.092, 0.475], b: [0.17, 0.262, 0.3], r: 0.031, seed: 33, split: 0.9, burnt: 0.9 },
  { a: [-0.35, 0.098, 0.45], b: [-0.2, 0.225, 0.27], r: 0.027, seed: 41, burnt: 0.95 },
];

///////////////
// Patterns, worked out once
///////////////

// A drawing of heights, which is read back point by point: kept where reading it does not wait for the
// graphics card.
export function heightsOf(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = px(w);
  canvas.height = px(h);
  draw(canvas.getContext('2d', { willReadFrequently: true }), canvas.width, canvas.height);
  return canvas;
}

// A tile of cracked ground: red how far a point is from the nearest crack, green a number for each
// piece between them, blue and alpha two clouds. Burnt wood, coals, bark and crazed glaze all read it.
function crackled() {
  const [n, cells] = [LOW ? 128 : 256, 10];
  const rand = dice(1201);
  const seeds = Array.from({ length: cells * cells }, () => [0.12 + rand() * 0.76, 0.12 + rand() * 0.76, rand()]);
  const cloud = (seed) => {
    const own = dice(seed);
    const grids = [4, 8, 16, 32].map((size) => ({ size, v: Array.from({ length: size * size }, own) }));
    return (u, v) => grids.reduce((sum, { size, v: g }, k) => {
      const [x, y] = [u * size, v * size];
      const [i, j] = [Math.floor(x), Math.floor(y)];
      const [a, b] = [ease(0, 1, x - i), ease(0, 1, y - j)];
      const at = (p, q) => g[((q % size) * size) + (p % size)];
      return sum + ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b) * 0.5 ** (k + 1);
    }, 0) / 0.9375;
  };
  const [one, two] = [cloud(5), cloud(6)];
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
    const [u, v] = [(x / n) * cells, (y / n) * cells];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    let [near, next, id] = [9, 9, 0];
    for (let q = -1; q <= 1; q += 1) for (let p = -1; p <= 1; p += 1) {
      const s = seeds[((j + q + cells) % cells) * cells + ((i + p + cells) % cells)];
      const d = Math.hypot(i + p + s[0] - u, j + q + s[1] - v);
      if (d < near) { next = near; near = d; id = s[2]; } else if (d < next) next = d;
    }
    data.set([clamp((next - near) * 1.4) * 255, id * 255, one(x / n, y / n) * 255, two(x / n, y / n) * 255], (y * n + x) * 4);
  }
  const texture = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// The air's unrest: a block of soft noise that repeats every way, four kinds of it.
function unrest() {
  const [n, cells] = [32, 8];
  const rand = dice(77);
  const ways = Array.from({ length: cells ** 3 * 4 }, () => { const [a, z] = [rand() * TAU, rand() * 2 - 1]; const r = Math.sqrt(1 - z * z); return [Math.cos(a) * r, Math.sin(a) * r, z]; });
  const data = new Uint8Array(n ** 3 * 4);
  const smooth = Array.from({ length: n / cells }, (_, i) => { const t = i / (n / cells); return t * t * t * (t * (t * 6 - 15) + 10); });
  const step = n / cells;
  for (let z = 0; z < n; z += 1) for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
    const c = [x, y, z].map((v) => Math.floor(v / step));
    const f = [x, y, z].map((v) => (v % step) / step);
    const s = [x, y, z].map((v) => smooth[v % step]);
    const sum = [0, 0, 0, 0];
    for (let k = 0; k < 8; k += 1) {
      const o = [k & 1, (k >> 1) & 1, k >> 2];
      const weight = o.reduce((w, bit, i) => w * (bit ? s[i] : 1 - s[i]), 1);
      if (!weight) continue;
      const cell = (((c[2] + o[2]) % cells) * cells + ((c[1] + o[1]) % cells)) * cells + ((c[0] + o[0]) % cells);
      for (let q = 0; q < 4; q += 1) { const g = ways[cell * 4 + q]; sum[q] += weight * (g[0] * (f[0] - o[0]) + g[1] * (f[1] - o[1]) + g[2] * (f[2] - o[2])); }
    }
    data.set(sum.map((v) => clamp(v * 0.72 + 0.5) * 255), ((z * n + y) * n + x) * 4);
  }
  const texture = new THREE.Data3DTexture(data, n, n, n);
  texture.format = THREE.RGBAFormat;
  texture.type = THREE.UnsignedByteType;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

///////////////
// Lit by the fire
///////////////

// Lines put into a standard material's shader, over whatever is there already: 'top' before main in
// both halves, 'vertex' once the point is known, 'colour', 'rough', 'normal' and 'glow' in turn.
function patched(material, name, uniforms, { top = '', vertexTop = '', vertex = '', colour = '', rough = '', normal = '', glow = '' }) {
  const was = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  const add = (text, chunk, lines) => (lines ? text.replace('#include <' + chunk + '>', () => '#include <' + chunk + '>\n' + lines) : text);
  material.onBeforeCompile = function onBeforeCompile(shader, renderer) {
    was.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = add(add(shader.vertexShader, 'common', top + vertexTop), 'begin_vertex', vertex);
    shader.fragmentShader = [['common', top], ['map_fragment', colour], ['roughnessmap_fragment', rough], ['normal_fragment_maps', normal], ['emissivemap_fragment', glow]].reduce((text, [chunk, lines]) => add(text, chunk, lines), shader.fragmentShader);
  };
  material.customProgramCacheKey = () => key + '-' + name;
  return material;
}

// What stands about the fire is lit by it: three lamps along the flames, each leaping by itself, near
// and quick to fall away, with a gloss on whatever is glazed or polished. 'at' is the fire in the
// piece's own frame. Given 'floor', the way from the piece's frame to the chimneypiece's, the light
// comes out by the fire's mouth only, past the dogs and the front log, which throw their shadows.
export function hearthLit(material, lamps, { at = FIRE_AT, power = 1, gloss = 1, floor = null } = {}) {
  const uniforms = { hearthAt: { value: at }, hearthNow: lamps.now, hearthEach: lamps.each, hearthPower: { value: new THREE.Vector2(power, gloss) } };
  if (floor) uniforms.hearthFrame = { value: floor };
  const mouth = !floor ? '' : `
          vec3 lamp = vec3(k * 0.17, 0.42, 0.33) + hearthNow.xyz;
          vec3 way = lamp - vHearthP;
          float along = vHearthP.z - lamp.z;
          if (vHearthP.z > 0.57) {
            vec3 q = vHearthP + way * ((vHearthP.z - 0.57) / along);
            open *= (1.0 - smoothstep(0.5, 0.74, abs(q.x))) * (1.0 - smoothstep(0.92, 1.12, q.y));
            vec3 g = vHearthP + way * ((vHearthP.z - 0.52) / along);
            float wide = 0.008 + 0.035 * (vHearthP.z - 0.52);
            open *= 1.0 - 0.9 * (1.0 - smoothstep(0.014, 0.014 + wide, abs(abs(g.x) - 0.27))) * (1.0 - smoothstep(0.47, 0.53, g.y));
            vec3 w = vHearthP + way * ((vHearthP.z - 0.385) / along);
            open *= mix(0.2, 1.0, smoothstep(0.26, 0.36, w.y));
          }
          if (vHearthP.z > 1.12) {
            vec3 f = vHearthP + way * ((vHearthP.z - 1.09) / along);
            open *= mix(0.35, 1.0, smoothstep(0.17, 0.25, f.y));
          }`;
  return patched(material, floor ? 'hearth-floor' : 'hearth', uniforms, {
    top: 'varying vec3 vHearthTo;\nvarying vec3 vHearthX;\nvarying vec3 vHearthP;\nuniform vec4 hearthNow;\nuniform vec3 hearthEach;\nuniform vec2 hearthPower;\n',
    vertexTop: 'uniform vec3 hearthAt;\n' + (floor ? 'uniform mat4 hearthFrame;\n' : ''),
    vertex: 'vHearthTo = normalMatrix * (hearthAt + hearthNow.xyz - position);\nvHearthX = normalMatrix * vec3(0.17, 0.0, 0.0);\n' + (floor ? 'vHearthP = (hearthFrame * vec4(position, 1.0)).xyz;' : 'vHearthP = position;'),
    glow: `
      {
        vec3 hearthEye = normalize(vViewPosition);
        vec3 hearthSpec = mix(vec3(0.045), diffuseColor.rgb, metalnessFactor);
        float hearthA = max(roughnessFactor * roughnessFactor, 0.035);
        vec3 hearthSum = vec3(0.0);
        for (int i = 0; i < 3; i += 1) {
          float k = float(i) - 1.0;
          vec3 to = vHearthTo + vHearthX * k;
          float far = length(to);
          vec3 l = to / far;
          float open = hearthEach[i];${mouth}
          float lean = dot(normal, l);
          float fall = open / (0.22 + 5.0 * far * far);
          hearthSum += diffuseColor.rgb * max(0.0, lean * 0.92 + 0.08) * fall;
          float nh = max(dot(normal, normalize(l + hearthEye)), 0.0);
          float a2 = hearthA * hearthA;
          float d = nh * nh * (a2 - 1.0) + 1.0;
          float shine = min(a2 / (d * d), 60.0) * 0.25 / max(0.15, mix(hearthA, 1.0, max(dot(normal, hearthEye), 0.0)));
          hearthSum += hearthPower.y * hearthSpec * shine * max(0.0, lean) * fall * 0.3;
        }
        totalEmissiveRadiance += hearthSum * vec3(1.0, 0.43, 0.14) * hearthNow.w * hearthPower.x;
      }`,
  });
}

// Relief from a height worked out in the shader, in metres, turned into the way the face looks.
const BUMP = `
vec3 reliefOf(vec3 seen, vec3 n, float high) {
  vec3 dx = dFdx(seen);
  vec3 dy = dFdy(seen);
  vec3 r1 = cross(dy, n);
  vec3 r2 = cross(n, dx);
  float det = dot(dx, r1);
  vec3 slope = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2) / max(abs(det), 1e-12);
  return normalize(n - slope * min(1.0, 0.8 / max(length(slope), 1e-6)));
}`;

// Wood and what fire makes of it. Each point carries 'own': how burnt it is, what it is (0 bark, 1 a
// cleft face, 2 a sawn end, 3 a coal, 4 loose ash), a number of its piece's own, and how hot.
function burning(cracks, time, lamps, power) {
  const material = worn(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.95 }), { grime: 0.12, relief: 0.1, mirror: 0 });
  patched(material, 'burning', { cracks: { value: cracks }, time }, {
    top: 'varying vec4 vOwn;\nvarying vec2 vGrain;\n',
    vertexTop: 'attribute vec4 own;\n',
    vertex: 'vOwn = own;\nvGrain = uv;',
    colour: `
      float burnHigh = 0.0;
      vec3 burnGlow = vec3(0.0);
      float burnOut = 0.0;
      {
        // Everything is read before anything is chosen: a slope taken across a choice shows as a seam.
        vec2 g = vGrain + vOwn.z * vec2(0.37, 0.61);
        vec4 wide = texture2D(cracks, g * vec2(1.5, 3.4));
        float fibre = texture2D(cracks, g * vec2(1.7, 27.0)).b;
        float fine = 0.55 * texture2D(cracks, mat2(0.8, 0.6, -0.6, 0.8) * g * 23.0 + wide.ba * 0.4).a + 0.45 * texture2D(cracks, mat2(0.47, -0.88, 0.88, 0.47) * g * 9.7 - wide.ab * 0.3).b;
        float bark = step(vOwn.y, 0.5);
        float ash = step(3.5, vOwn.y);
        float coal = step(2.5, vOwn.y) - ash;
        float gone = clamp(vOwn.x + (wide.b - 0.5) * 0.5 + (wide.a - 0.5) * 0.25 + (fibre - 0.5) * 0.16, 0.0, 1.2);
        float black = max(coal, smoothstep(0.3, 0.52, gone));
        vec4 plate = texture2D(cracks, vec2(g.x * 3.6, g.y * 9.5) + (wide.ba - 0.5) * 0.16 + (fine - 0.5) * 0.03);
        vec4 al = texture2D(cracks, coal > 0.5 ? g * 4.6 : vec2(g.x * 1.7, g.y * 3.6) + (wide.ba - 0.5) * 0.42 + (fine - 0.5) * 0.07);
        float broken = texture2D(cracks, g * vec2(2.6, 4.4) + 0.31).b * 0.55 + al.g * 0.45;
        vec4 bits = texture2D(cracks, mat2(0.9, 0.44, -0.44, 0.9) * g * 7.0 + (fine - 0.5) * 0.12);
        burnHigh = mix(mix(0.0013 * fibre, 0.0028 * smoothstep(0.0, 0.55, plate.r) + 0.0008 * fibre + 0.0004 * fine, bark), 0.0044 * smoothstep(0.0, 0.32, al.r) + 0.0014 * smoothstep(0.0, 0.5, plate.r) * (1.0 - coal) + 0.0005 * fine, black * (1.0 - ash));
        burnHigh = mix(burnHigh, 0.004 * wide.b + 0.0016 * fine, ash);
        vec3 c;
        if (vOwn.y < 0.5) {
          float gap = smoothstep(0.0, 0.42, plate.r + 0.25 * (fine - 0.5));
          c = mix(vec3(0.045, 0.028, 0.018), mix(vec3(0.12, 0.08, 0.052), vec3(0.22, 0.165, 0.118), plate.g) * (0.5 + 1.0 * fibre), gap);
          c = mix(c, vec3(0.27, 0.26, 0.2) * (0.7 + 0.6 * fine), smoothstep(0.58, 0.72, wide.a) * 0.5 * gap);
        } else if (vOwn.y < 1.5) {
          float split = texture2D(cracks, vec2(g.x * 0.8, g.y * 8.0)).r;
          float line = 1.0 - smoothstep(0.0, 0.07, split);
          c = mix(vec3(0.27, 0.15, 0.072), vec3(0.68, 0.47, 0.27), smoothstep(0.3, 0.7, fibre * 0.8 + fine * 0.2)) * (0.7 + 0.6 * wide.b);
          c *= 1.0 - 0.75 * line;
        } else if (vOwn.y < 2.5) {
          float r = length(vGrain);
          float a = atan(vGrain.y, vGrain.x);
          float turn = texture2D(cracks, vec2(a * 0.32, vOwn.z)).b;
          float ringed = 0.5 + 0.5 * sin(r * 1050.0 + turn * 7.0);
          float check = 1.0 - smoothstep(0.0, 0.05, texture2D(cracks, vec2(a * 0.31, 0.3 + r * 1.2)).r);
          c = mix(vec3(0.42, 0.25, 0.125), vec3(0.64, 0.45, 0.26), ringed) * (0.75 + 0.5 * fine) * (1.0 - 0.7 * check * smoothstep(0.004, 0.02, r));
        } else c = vec3(0.03, 0.026, 0.024);
        // Scorched brown before it chars.
        c *= mix(vec3(1.0), vec3(0.3, 0.17, 0.1), smoothstep(0.02, 0.34, gone));
        if (ash > 0.5) {
          // Loose ash: pale, drifted, with charcoal in it, thinning out to nothing on the slate.
          burnOut = 0.5 - (vOwn.x + (wide.b - 0.5) * 0.7 + (fine - 0.5) * 0.7);
          c = mix(vec3(0.07, 0.066, 0.063), vec3(0.23, 0.222, 0.212), smoothstep(0.3, 0.7, wide.b * 0.75 + fine * 0.25)) * (0.78 + 0.44 * fine);
          float bit = smoothstep(0.9, 0.94, bits.g + (wide.a - 0.5) * 0.35) * smoothstep(0.1, 0.3, bits.r + 0.4 * (fine - 0.5));
          c = mix(c, vec3(0.018, 0.015, 0.014), bit);
          float spark = bit * step(0.95, bits.g + 0.03 * vOwn.w) * vOwn.w;
          burnGlow = vec3(1.0, 0.24, 0.02) * spark * 0.8 * (0.6 + 0.4 * sin(time * 1.3 + bits.g * 90.0));
        } else {
          // Char breaks into blocks, no two alike; only here and there is a crack between them still alight.
          float seam = mix((1.0 - smoothstep(0.01, 0.04 + 0.2 * wide.a, al.r)) * smoothstep(0.5, 0.62, broken + 0.22 * vOwn.w), 1.0 - smoothstep(0.02, 0.07 + 0.34 * wide.a, al.r), coal);
          float pale = smoothstep(0.5, 0.95, gone);
          float rim = smoothstep(0.12, 0.26, al.r) * (1.0 - smoothstep(0.3, 0.62, al.r));
          float dust = clamp(pale * (rim * 0.35 + smoothstep(0.42, 0.7, wide.a + (fine - 0.5) * 0.4) * 0.75) * (0.5 + 0.9 * fine), 0.0, 1.0);
          vec3 charred = mix(vec3(0.010, 0.009, 0.009), vec3(0.04, 0.036, 0.034), al.g) * (0.7 + 0.6 * fibre) * mix(0.35 + 0.65 * smoothstep(0.0, 0.22, al.r) * (0.6 + 0.4 * smoothstep(0.0, 0.3, plate.r)), 1.0, coal);
          c = mix(c, charred, black);
          c = mix(c, vec3(0.3, 0.285, 0.268), dust * black * mix(0.6, 0.3 * (1.0 - vOwn.w), coal));
          // The heat in it, which wanders and comes and goes as the draught does.
          float breath = texture2D(cracks, g * 1.15 + vec2(time * 0.012, -time * 0.019)).b;
          float pulse = 0.5 + 0.5 * sin(time * 1.1 + al.g * 6.28 + wide.b * 9.0);
          float hot = clamp(vOwn.w * 1.25 + (breath - 0.5) * 1.3 + 0.16 * pulse - 0.14, 0.0, 1.25);
          vec3 tone = mix(vec3(0.75, 0.035, 0.002), vec3(1.0, 0.27, 0.03), smoothstep(0.2, 0.8, hot));
          tone = mix(tone, vec3(1.0, 0.58, 0.17), smoothstep(0.85, 1.2, hot) * (1.0 - coal));
          // A coal glows all through, deep red to orange, and only its thinnest edges brighter.
          float skin = smoothstep(0.3, 0.62, al.g * 0.6 + broken * 0.55 + (vOwn.w - 0.5) * 0.35);   // some skinned over black, some alight
          vec3 ember = mix(vec3(0.3, 0.012, 0.0), vec3(0.95, 0.1, 0.005), smoothstep(0.2, 0.8, hot));
          ember = mix(ember, vec3(1.0, 0.25, 0.022), smoothstep(0.75, 1.15, hot));
          burnGlow = mix(tone * black * (seam * (0.25 + hot) * hot * 2.4 + smoothstep(0.62, 1.05, hot) * (1.0 - al.r) * 0.35), ember * ((0.12 + 0.88 * skin) * smoothstep(0.12, 0.85, hot) * (1.0 - dust * 0.6) * (0.55 + 0.75 * al.r) * 1.35 + seam * (1.0 - skin) * hot * 0.8), coal);
        }
        diffuseColor.rgb = c;
      }`,
    normal: 'normal = reliefOf(-vViewPosition, normal, burnHigh);',
    glow: 'totalEmissiveRadiance += burnGlow;\nif (burnOut > 0.0) discard;',
  });
  const was = material.onBeforeCompile;
  material.onBeforeCompile = function onBeforeCompile(shader, renderer) {
    was.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', () => 'uniform sampler2D cracks;\nuniform float time;\n' + BUMP + '\nvoid main() {');
  };
  return hearthLit(material, lamps, { power, gloss: 0.4 });
}

// Glaze over a tile's picture: crazed, the brown of old smoke in its cracks, pooled unevenly so the
// light slides about on it, and sooted toward the chimney.
function glazed(material, cracks) {
  patched(material, 'glazed', { cracks: { value: cracks } }, {
    top: 'varying vec3 vGlazeAt;\nvarying vec3 vGlazeTint;\n',
    vertexTop: 'attribute vec3 tint;\n',
    vertex: 'vGlazeAt = position;\nvGlazeTint = tint;',
    colour: `
      float glazeHigh;
      float glazeSoot;
      {
        vec2 g = vec2(vGlazeAt.z * 1.15 + vGlazeTint.x * 3.0, vGlazeAt.y + vGlazeTint.y * 5.0);
        vec4 wide = texture2D(cracks, g * 3.1);
        float craze = texture2D(cracks, g * 11.0 + (wide.ba - 0.5) * 0.12).r;
        float line = (1.0 - smoothstep(0.0, 0.085, craze)) * smoothstep(0.25, 0.55, wide.b + 0.12);
        diffuseColor.rgb *= vGlazeTint * (0.8 + 0.4 * wide.a);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.36, 0.27, 0.2), line * 0.85);
        glazeSoot = clamp(smoothstep(0.6, 1.12, vGlazeAt.y + (0.4 - vGlazeAt.z) * 0.75 + (wide.b - 0.5) * 0.35), 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.014, 0.010, 0.008), glazeSoot * 0.86);
        glazeHigh = 0.0011 * wide.a + 0.0008 * wide.b;
      }`,
    rough: 'roughnessFactor = mix(roughnessFactor, 0.85, glazeSoot * 0.8);',
    normal: 'normal = reliefOf(-vViewPosition, normal, glazeHigh);',
  });
  const was = material.onBeforeCompile;
  material.onBeforeCompile = function onBeforeCompile(shader, renderer) {
    was.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', () => 'uniform sampler2D cracks;\n' + BUMP + '\nvoid main() {');
  };
  return material;
}

///////////////
// Shapes
///////////////

// Corners gathered under their names and made one mesh's shape.
function gathering(sizes) {
  const lists = Object.fromEntries(Object.keys(sizes).map((name) => [name, []]));
  return {
    lists,
    corner(values) { for (const [name, value] of Object.entries(values)) for (const v of value) lists[name].push(v); },
    shape() {
      const shape = new THREE.BufferGeometry();
      for (const [name, size] of Object.entries(sizes)) shape.setAttribute(name, new THREE.Float32BufferAttribute(lists[name], size));
      return shape;
    },
  };
}
const WOOD = { position: 3, normal: 3, uv: 2, own: 4 };

// A log from a to b: bark round it, a cleft face where it was split, its ends sawn or burnt ragged.
function addLog(out, { a, b, r, seed, split = null, burnt = 0, sides = 22, segs = 14, sawn = false }) {
  const own = dice(seed * 97 + 5);
  const [A, B] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const long = A.distanceTo(B);
  const axis = B.clone().sub(A).divideScalar(long);
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(axis, -axis.y);
  if (up.lengthSq() < 0.01) up.set(0, 0, 1);
  up.normalize();
  const side = axis.clone().cross(up).normalize();
  if (side.z < 0) side.negate();
  const waves = Array.from({ length: 5 }, (_, k) => [1 + Math.floor(own() * 4), own() * TAU, (own() - 0.5) * 9, (0.05 - k * 0.007) * (0.5 + own())]);
  const bend = [(own() - 0.5) * r * 0.5, (own() - 0.5) * r * 0.5];
  const cut = split === null ? 9 : r * (0.02 + own() * 0.16);
  const open = split === null ? 0 : Math.acos(Math.min(0.95, cut / r));
  // Round it: the bark's corners, and where it is split the cleft face's, sharing their edges.
  const around = split === null
    ? [Array.from({ length: sides + 1 }, (_, k) => (k / sides) * TAU)]
    : [Array.from({ length: sides - 5 }, (_, k) => split + open + (k / (sides - 6)) * (TAU - 2 * open)), Array.from({ length: 6 }, (_, k) => split - open + (k / 5) * 2 * open)];
  const face = split === null ? null : up.clone().multiplyScalar(Math.cos(split)).addScaledVector(side, Math.sin(split));
  const thick = (s, t) => r * (1.04 - 0.1 * s) * (1 + waves.reduce((sum, [n, p, f, d]) => sum + d * Math.sin(t * n + p + s * f), 0));
  const at = (s, t, cleft) => {
    const way = up.clone().multiplyScalar(Math.cos(t)).addScaledVector(side, Math.sin(t));
    const p = way.clone().multiplyScalar(thick(s, t));
    if (cleft) p.addScaledVector(face, cut * (1 + 0.5 * Math.sin(s * 7 + seed)) - p.dot(face));
    else if (face) p.addScaledVector(face, Math.min(0, cut * (1 + 0.5 * Math.sin(s * 7 + seed)) - p.dot(face)));
    const slope = (thick(s, t + 0.02) - thick(s, t - 0.02)) / (0.04 * r);
    const across = up.clone().multiplyScalar(-Math.sin(t)).addScaledVector(side, Math.cos(t));
    const n = cleft ? face.clone() : way.clone().addScaledVector(across, -slope).normalize();
    const ragged = s === 0 || s === 1 ? (sawn ? 0 : (s ? 1 : -1) * r * 0.16 * Math.sin(t * 3 + seed) * Math.sin(t * 5 + 1)) : 0;
    const bow = Math.sin(Math.PI * s);
    const mid = A.clone().addScaledVector(axis, s * long + ragged).addScaledVector(up, bend[0] * bow).addScaledVector(side, bend[1] * bow);
    return { p: mid.clone().add(p), n, off: p, uv: [s * long, cleft ? p.dot(across.copy(axis).cross(face)) : t * r], s };
  };
  // Burnt most over the middle of the bed; still alight underneath, and at its ends.
  const state = (p, n, kind, s) => {
    const middle = Math.exp(-((p.x / 0.25) ** 2));
    const end = s === undefined ? 1 : ease(0.78, 1, Math.abs(s * 2 - 1));
    return [burnt * (0.38 + 0.9 * middle), kind, (seed * 0.137) % 1, burnt * clamp(0.16 + 0.1 * middle + 0.85 * Math.max(0, -n.y) + 0.4 * end - 0.2 * Math.max(0, n.y))];
  };
  const triangle = (three, kind, outward) => {
    const [p, q, w] = three;
    const n = q.p.clone().sub(p.p).cross(w.p.clone().sub(p.p));
    const order = n.dot(outward) < 0 ? [p, w, q] : three;
    for (const c of order) out.corner({ position: c.p.toArray(), normal: c.n.toArray(), uv: c.uv, own: state(c.p, c.n, kind, c.s) });
  };
  around.forEach((ts, cleft) => {
    const grid = Array.from({ length: segs + 1 }, (_, i) => ts.map((t) => at(i / segs, t, cleft === 1)));
    for (let i = 0; i < segs; i += 1) for (let j = 0; j < ts.length - 1; j += 1) {
      const [p, q, w, v] = [grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]];
      const outward = p.n.clone().add(w.n);
      triangle([p, q, w], cleft, outward);
      triangle([p, w, v], cleft, outward);
    }
    for (const s of [0, 1]) {
      const n = axis.clone().multiplyScalar(s ? 1 : -1);
      const rim = grid[s * segs].map(({ p, off }) => ({ p, n, uv: [off.dot(up), off.dot(side)] }));
      const pith = face ? face.clone().multiplyScalar(-r * 0.12) : new THREE.Vector3();
      const mid = { p: (s ? B : A).clone().add(pith).addScaledVector(n, sawn ? 0 : -r * 0.1), n, uv: [pith.dot(up), pith.dot(side)] };
      for (let j = 0; j < rim.length - 1; j += 1) triangle([mid, rim[j], rim[j + 1]], 2, n);
    }
  });
}

// The bed: a mound of coals lying lump against lump, and round them the ash they have fallen to.
function addBed(out) {
  const size = 0.036;
  const lump = (x, z) => {                          // how high a coal stands here, and how deep between coals this is
    const [i, j] = [Math.floor(x / size), Math.floor(z / size)];
    let [near, next, tall, id] = [9, 9, 0, 0];
    for (let p = -1; p <= 1; p += 1) for (let q = -1; q <= 1; q += 1) {
      const own = dice(((i + p + 60) * 211 + (j + q + 60) * 37) | 0);
      const [cx, cz, h, n] = [(i + p + 0.15 + own() * 0.7) * size, (j + q + 0.15 + own() * 0.7) * size, 0.5 + own() * 0.7, own()];
      const d = Math.hypot(x - cx, z - cz) / size;
      if (d < near) { next = near; near = d; tall = h; id = n; } else if (d < next) next = d;
    }
    return { up: Math.min(1, (next - near) * 2.4) ** 0.6 * tall, id };
  };
  const bed = (x, z) => 1 - ease(0.62, 1.02, Math.hypot(x / 0.4, (z - 0.29) / 0.185) + 0.08 * Math.sin(x * 21) * Math.sin(z * 30 + 1));
  const soft = (x, z) => 0.0525 + 0.012 * Math.exp(-(((z - 0.2) / 0.16) ** 2)) + 0.003 * Math.sin(x * 17 + z * 9) * Math.sin(z * 23 - x * 5);
  const coals = (x, z) => { const k = bed(x, z); const { up } = lump(x, z); return soft(x, z) - 0.006 + k * (0.03 + 0.022 * Math.exp(-((x / 0.24) ** 2)) + 0.027 * up); };
  const surface = (height, x0, x1, z0, z1, nx, nz, own) => {
    const grid = Array.from({ length: nz + 1 }, (_, j) => Array.from({ length: nx + 1 }, (__, i) => {
      const [x, z] = [x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * j) / nz];
      const e = 0.005;
      const n = new THREE.Vector3(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
      return { position: [x, height(x, z), z], normal: n.toArray(), uv: [x, z - height(x, z) * 1.5], own: own(x, z) };
    }));
    for (let j = 0; j < nz; j += 1) for (let i = 0; i < nx; i += 1) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) out.corner(grid[j + b][i + a]);
  };
  surface(soft, -0.6, 0.6, 0.08, 0.6, 24, 10, (x, z) => [clamp(1.25 - ease(0.43, 0.6, z) * 1.1 - ease(0.45, 0.62, Math.abs(x)) * 0.2), 4, 0.2, bed(x, z) + Math.exp(-((x / 0.4) ** 2)) * 0.5]);
  surface(coals, -0.41, 0.41, 0.1, 0.48, LOW ? 40 : 62, LOW ? 18 : 28, (x, z) => { const k = bed(x, z); const { up, id } = lump(x, z); return [0.35 + 0.6 * id, 3, 0.4, k * clamp(1.15 - up * 0.75 + (id - 0.5) * 0.7) * (0.55 + 0.5 * Math.exp(-((x / 0.27) ** 2)))]; });
  // Coals that lie loose on it, some gone black.
  const rand = dice(204);
  for (let k = 0; k < (LOW ? 14 : 30); k += 1) {
    const [a, d] = [k * 2.4, Math.sqrt((k + 0.5) / 30)];
    const [x, z] = [Math.cos(a) * d * 0.36, 0.3 + Math.sin(a) * d * 0.16];
    const r = 0.014 + rand() * 0.013;
    const shape = new THREE.IcosahedronGeometry(r, 1);
    const [seed, wide, tall, heat, turn] = [rand(), 0.8 + rand() * 0.6, 0.6 + rand() * 0.4, rand() < 0.3 ? 0.1 : 0.4 + rand() * 0.4, rand() * 3];
    const p = shape.attributes.position;
    const at = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 1) {
      at.fromBufferAttribute(p, i);
      const dent = 1 + 0.22 * Math.sin(at.x * 190 + seed * 9) * Math.sin(at.y * 170 + seed * 5) + 0.14 * Math.sin(at.z * 240 + seed * 7);
      at.multiply(new THREE.Vector3(wide, tall, 1)).multiplyScalar(dent).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
      p.setXYZ(i, at.x, at.y, at.z);
    }
    shape.computeVertexNormals();
    const n = shape.attributes.normal;
    const ground = coals(x, z) + r * 0.35;
    for (let i = 0; i < p.count; i += 1) out.corner({ position: [x + p.getX(i), ground + p.getY(i), z + p.getZ(i)], normal: at.fromBufferAttribute(p, i).normalize().multiplyScalar(0.7).add(new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i)).multiplyScalar(0.3)).normalize().toArray(), uv: [p.getX(i) + p.getZ(i) * 0.6, p.getY(i) + p.getZ(i) * 0.7], own: [0.3 + seed * 0.7, 3, seed, heat * (0.6 - 0.45 * (p.getY(i) / r))] });
  }
}

// A square bar from a to b, h half its width, twisted 'turns' times: flat faces, as it was forged.
function twisted(a, b, h, turns, segs) {
  const [A, B] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const y = B.clone().sub(A).normalize();
  const x = new THREE.Vector3(Math.abs(y.x) > 0.9 ? 0 : 1, Math.abs(y.x) > 0.9 ? 1 : 0, 0).addScaledVector(y, 0).cross(y).normalize();
  const z = x.clone().cross(y);
  const at = (i, k) => { const turn = Math.PI / 4 + (k * Math.PI) / 2 + (i / segs) * turns * TAU; return A.clone().lerp(B, i / segs).addScaledVector(x, Math.cos(turn) * h * Math.SQRT2).addScaledVector(z, Math.sin(turn) * h * Math.SQRT2).toArray(); };
  const position = [];
  for (let i = 0; i < segs; i += 1) for (let k = 0; k < 4; k += 1) for (const [p, q] of [[0, 0], [1, 1], [0, 1], [0, 0], [1, 0], [1, 1]]) position.push(...at(i + p, k + q));
  const shape = shapeOf(position, new Array(position.length).fill(0), new Array((position.length / 3) * 2).fill(0));
  shape.computeVertexNormals();
  return shape;
}

///////////////
// Flames
///////////////

// The air over the logs that the fire burns in: its middle, and half its size each way.
const AIR = { mid: new THREE.Vector3(0, 0.51, 0.29), half: new THREE.Vector3(0.41, 0.41, 0.17) };
const SLICES = LOW ? 14 : 26;

// That air is drawn in slices square to the eye, the furthest first, each cut by whatever stands in it,
// so the fire burns before, between and behind the logs and their own edges end it. A broad low body of
// flame lies along the wood, and out of it four tongues climb, each to a height of its own, leaping by
// turns; they draw up, fold and let go of their tips. Over them goes a little smoke.
const flames = (time, lamps, air) => new THREE.ShaderMaterial({
  uniforms: { time, air: { value: air }, now: lamps.now, each: lamps.each, mid: { value: AIR.mid }, half0: { value: AIR.half } },
  vertexShader: `
    uniform float time;
    uniform vec3 each;
    uniform vec3 mid;
    uniform vec3 half0;
    varying vec3 at;
    varying vec3 along;
    varying float deep;
    varying float thickness;
    varying vec4 stands;
    varying vec4 climbs;
    void main() {
      vec3 c = (modelViewMatrix * vec4(mid, 1.0)).xyz;
      mat3 turn = mat3(modelViewMatrix);
      vec3 reach = abs(turn[0]) * half0.x + abs(turn[1]) * half0.y + abs(turn[2]) * half0.z;
      thickness = 2.0 * reach.z / float(SLICES);
      vec3 seen = vec3(c.xy + position.xy * reach.xy, min(-0.03, c.z - reach.z + (position.z + 0.5) * thickness));
      mat4 back = inverse(modelViewMatrix);
      at = (back * vec4(seen, 1.0)).xyz;
      along = (back * vec4(seen / -seen.z, 0.0)).xyz;   // a metre further off, by this ray
      deep = seen.z;
      vec4 leap = vec4(each.x, mix(each.x, each.y, 0.75), mix(each.y, each.z, 0.4), each.z) * 3.0;
      stands = vec4(-0.2, -0.055, 0.1, 0.225) + 0.028 * sin(time * vec4(0.71, 0.53, 0.83, 0.62) + vec4(0.0, 2.1, 4.4, 1.2));
      climbs = vec4(0.3, 0.43, 0.36, 0.23) * (0.74 + 0.3 * leap) * (1.0 + 0.12 * sin(time * vec4(2.3, 1.9, 2.7, 3.1) + vec4(1.0, 3.0, 5.0, 0.0)));
      gl_Position = projectionMatrix * vec4(seen, 1.0);
    }`,
  fragmentShader: `
    precision highp sampler3D;
    uniform float time;
    uniform sampler3D air;
    uniform vec4 now;
    uniform mat4 projectionMatrix;
    varying vec3 at;
    varying vec3 along;
    varying float deep;
    varying float thickness;
    varying vec4 stands;
    varying vec4 climbs;
    void main() {
      // Each point's own share of a slice's thickness, so that neither the slices nor where they meet the wood show as lines.
      float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
      vec3 p = at + along * grain * thickness;
      float z = deep - grain * thickness;
      gl_FragDepth = 0.5 + 0.5 * (projectionMatrix[2][2] * z + projectionMatrix[3][2]) / -z;
      float up = p.y - 0.15;
      if (abs(p.x) > 0.41 || abs(p.z - 0.29) > 0.17 || up < -0.04 || up > 0.77) discard;
      vec4 sway = texture(air, vec3(p.x * 0.7, p.y * 0.55 - time * 0.5, p.z * 0.7 + time * 0.05)) - 0.5;
      float loose = smoothstep(0.0, 0.42, up);
      float x = p.x + sway.x * 0.3 * loose;
      // Nothing burns here, however the draught turns it.
      vec4 far = (x - stands) / 0.115;
      float most = 0.2 + dot(climbs, exp(-far * far)) * 1.75;
      if (up > most) {
        float smoke = smoothstep(0.04, 0.2, sway.w) * smoothstep(0.24, 0.45, up) * (1.0 - smoothstep(0.55, 0.77, up)) * exp(-p.x * p.x * 14.0) * 0.022 * thickness / 0.015;
        if (smoke < 0.002) discard;
        gl_FragColor = vec4(vec3(0.34, 0.2, 0.12) * smoke, smoke);
        return;
      }
      vec4 curl = texture(air, vec3(p.x * 1.9, p.y * 0.8 - time * 0.95, p.z * 1.9)) - 0.5;
      x += curl.x * 0.085 * (0.2 + loose);
      float zz = p.z + sway.z * 0.16 * loose + curl.y * 0.06 + up * up * 0.14;
      far = (x - stands) / vec4(0.075, 0.09, 0.08, 0.066);
      vec4 off = (zz - vec4(0.32, 0.26, 0.33, 0.28)) / 0.105;
      float tall = 0.165 * exp(-pow(abs(x) / 0.33, 4.0)) + dot(climbs, exp(-far * far - off * off)) + 0.012;
      float rel = max(up, 0.0) / tall;
      float fine = texture(air, vec3(x * 4.1, p.y * 0.95 - time * 1.35, zz * 4.1)).x - 0.5;
      float f = 1.0 - rel + (curl.w * 1.7 + fine * 0.95) * (0.12 + 0.88 * min(rel, 1.2));
      f -= smoothstep(0.1, 0.17, abs(p.z - 0.29)) * 1.3 + smoothstep(0.31, 0.41, abs(p.x)) * 1.3;
      if (f < 0.0) discard;
      float body = smoothstep(0.0, 0.2, f) * smoothstep(-0.03, 0.05, up);
      // The heart of it: low in each tongue, streaked as it is drawn up.
      float heat = clamp(smoothstep(0.08, 0.85, f + curl.w * 0.5 + fine * 0.55) * (1.2 - 0.35 * rel), 0.0, 1.0);
      float root = smoothstep(-0.035, 0.11, up);
      vec3 c = mix(vec3(0.74, 0.17, 0.02), vec3(1.0, 0.43, 0.06), smoothstep(0.0, 0.35, heat));
      c = mix(c, vec3(1.0, 0.72, 0.22), smoothstep(0.28, 0.6, heat) * (0.35 + 0.65 * root));
      c = mix(c, vec3(1.0, 0.9, 0.55), smoothstep(0.58, 0.88, heat) * root);
      float a = 1.0 - exp(-body * (0.12 + 0.88 * root) * (10.0 + 80.0 * heat * heat) * thickness * length(along));
      c *= 0.82 + 0.13 * now.w;
      gl_FragColor = vec4(c * a, a * 0.92);
    }`,
  defines: { SLICES },
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
});
function slices() {
  const shape = shapeOf(Array.from({ length: SLICES }, (_, k) => [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].flatMap(([x, y]) => [x, y, k])).flat(), new Array(SLICES * 18).fill(0), new Array(SLICES * 12).fill(0));
  shape.boundingSphere = new THREE.Sphere(AIR.mid.clone(), AIR.half.length());
  shape.boundingBox = new THREE.Box3(AIR.mid.clone().sub(AIR.half), AIR.mid.clone().add(AIR.half));
  return shape;
}

// Sparks, up out of the logs on the draught and gone: a few always, and now and then a burst.
function sparks(time) {
  const rand = dice(70);
  const shape = new THREE.BufferGeometry();
  const count = 46;
  shape.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [(rand() - 0.5) * 0.46, 0.2 + rand() * 0.16, 0.2 + rand() * 0.2]).flat(), 3));
  shape.setAttribute('own', new THREE.Float32BufferAttribute(Array.from({ length: count * 3 }, rand), 3));
  shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0.3), 0.8);
  return new THREE.Points(shape, new THREE.ShaderMaterial({
    uniforms: { time },
    vertexShader: `
      uniform float time;
      attribute vec3 own;
      varying float life;
      varying float hot;
      void main() {
        // Two in three fly together when a log cracks; the rest go singly.
        bool burst = own.z < 0.62;
        float every = burst ? 6.7 : 2.2 + own.y * 3.0;
        float run = (time + (burst ? own.y * 0.35 : own.x * 9.0)) / every;
        float turn = floor(run);
        float s = fract(run) * every / (0.7 + 1.1 * own.x);
        float odd = fract(sin(turn * 91.7 + own.x * 40.0) * 437.5);
        vec3 p = position;
        if (burst) p = mix(vec3((fract(sin(turn * 12.9) * 431.1) - 0.5) * 0.4, 0.3, 0.33), position, 0.18);
        p.y += 0.62 * (1.0 - exp(-1.7 * s)) * (0.6 + 0.6 * own.y);
        p.x += (odd - 0.5) * 0.34 * s + 0.018 * sin(s * 9.0 + own.x * 30.0) * s;
        p.z += (own.y - 0.55) * 0.16 * s;
        life = step(s, 1.0) * step(0.35, odd + (burst ? 0.3 : 0.0)) * (1.0 - s * s) * (0.75 + 0.25 * sin(time * 40.0 * own.x + own.y * 9.0));
        hot = 1.0 - s;
        vec4 seen = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp((1.9 + 2.2 * own.z) / -seen.z, 1.3, 4.5);
      }`,
    fragmentShader: `
      varying float life;
      varying float hot;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        if (life < 0.02 || r > 1.0) discard;
        gl_FragColor = vec4(mix(vec3(1.0, 0.2, 0.02), vec3(1.0, 0.45, 0.08), hot) * life * 2.4 * (1.0 - r * r) , 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
}

///////////////
// The tiles
///////////////

// Twelve pictures, 4 across and 3 up. Each is drawn twice by the same hand: once in colour, and once as
// how high the slip and glaze stand, its lines trailed on proud and its washes pooled between them.
const TILE = { across: 4, up: 3 };
const PAINT = {
  cream: { ground: '#B9AE92', line: '#16305E', wash: '#4E74A6', deep: '#0E2147', leaf: '#4C7050', gold: '#B07E30', red: '#97402A' },
  teal: { ground: '#0C3A3E', line: '#D6C592', wash: '#4B8C80', deep: '#072A2E', leaf: '#8AA65E', gold: '#D3A14A', red: '#C66B3E' },
  cobalt: { ground: '#13275A', line: '#D2C394', wash: '#4570AE', deep: '#0A1638', leaf: '#7FA088', gold: '#D09C46', red: '#BE6A42' },
  lustre: { ground: '#43100C', line: '#DDB47A', wash: '#9A3E22', deep: '#330B08', leaf: '#8F7A3A', gold: '#D69A44', red: '#C2602E' },
};

export function hand(pen, r, paint, high, rand) {
  const grey = (v) => 'rgb(' + Math.round(v) + ',' + Math.round(v) + ',' + Math.round(v) + ')';
  const trace = (points, shut) => {
    pen.beginPath();
    points.forEach(([x, y], k) => {
      if (!k) pen.moveTo(x * r, y * r);
      else if (k < points.length - 1 || shut) { const n = points[(k + 1) % points.length]; pen.quadraticCurveTo(x * r, y * r, ((x + n[0]) / 2) * r, ((y + n[1]) / 2) * r); } else pen.lineTo(x * r, y * r);
    });
    if (shut) pen.closePath();
  };
  const own = {
    // A wash inside an outline, thin at its middle and pooled at its edge.
    fill(points, color, strength = 0.85) {
      trace(points, true);
      if (high) { pen.fillStyle = grey(150); pen.fill(); return; }
      pen.save();
      pen.globalAlpha = strength * 0.82;
      pen.fillStyle = paint[color] ?? color;
      pen.fill();
      pen.clip();
      pen.globalAlpha = 0.3;
      pen.strokeStyle = paint.deep;
      pen.lineWidth = r * 0.07;
      pen.stroke();
      pen.globalAlpha = 0.12;
      pen.strokeStyle = '#FFFFFF';
      for (let k = 0; k < 5; k += 1) { const y = (rand() * 2 - 1) * r; pen.lineWidth = r * (0.02 + rand() * 0.05); pen.beginPath(); pen.moveTo(-r, y); pen.lineTo(r, y + (rand() - 0.5) * r * 0.5); pen.stroke(); }
      pen.restore();
    },
    // A brush's stroke: it swells where the hand leans on it, and runs out to a hair.
    line(points, color = 'line', wide = 0.03, { shut = false, taper = true } = {}) {
      const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), shut, 'centripetal');
      const n = Math.max(6, points.length * 4);
      const line = curve.getPoints(n);
      const [a, b] = [[], []];
      line.forEach((p, k) => {
        const s = k / n;
        const next = line[Math.min(n, k + 1)];
        const last = line[Math.max(0, k - 1)];
        const l = Math.hypot(next.x - last.x, next.y - last.y) || 1;
        const half = (wide / 2) * (taper ? 0.22 + 0.95 * Math.sin(Math.PI * clamp(s * 0.94 + 0.05)) ** 0.7 : 1) * (0.92 + 0.16 * Math.sin(k * 1.7));
        a.push([p.x - ((next.y - last.y) / l) * half, p.y + ((next.x - last.x) / l) * half]);
        b.push([p.x + ((next.y - last.y) / l) * half, p.y - ((next.x - last.x) / l) * half]);
      });
      pen.beginPath();
      [...a, ...b.reverse()].forEach(([x, y], k) => (k ? pen.lineTo(x * r, y * r) : pen.moveTo(x * r, y * r)));
      pen.closePath();
      pen.fillStyle = high ? grey(232) : paint[color] ?? color;
      pen.globalAlpha = high ? 1 : 0.93;
      pen.fill();
      pen.globalAlpha = 1;
    },
    ring(x, y, q, color = 'line', wide = 0.03, from = 0, to = TAU) { own.line(Array.from({ length: 15 }, (_, k) => { const a = from + ((to - from) * k) / 14; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), color, wide, { taper: to - from < TAU - 0.01 }); },
    dot(x, y, q, color = 'line') { pen.fillStyle = high ? grey(225) : paint[color] ?? color; pen.beginPath(); pen.arc(x * r, y * r, q * r, 0, TAU); pen.fill(); },
    // A petal or leaf from (x, y) out along a, long by wide, its veins drawn in it.
    leaf(x, y, a, long, wide, color, { veins = 3, line = 'line', bend = 0 } = {}) {
      const at = (s, w) => { const t = a + bend * s; return [x + Math.cos(t) * long * s - Math.sin(t) * w, y + Math.sin(t) * long * s + Math.cos(t) * w]; };
      const edge = [[0, 0], [0.18, 0.55], [0.45, 1], [0.75, 0.72], [1, 0]];
      const outline = [...edge.map(([s, w]) => at(s, w * wide)), ...edge.slice(1, -1).reverse().map(([s, w]) => at(s, -w * wide))];
      own.fill(outline, color);
      own.line([...outline, outline[0]], line, 0.022, { taper: false });
      if (veins) own.line([at(0.05, 0), at(0.4, 0), at(0.85, 0)], line, 0.018);
      for (let k = 1; k < veins; k += 1) for (const e of [-1, 1]) own.line([at((k / veins) * 0.7, 0), at((k / veins) * 0.7 + 0.12, e * wide * 0.36), at((k / veins) * 0.7 + 0.22, e * wide * 0.56)], line, 0.013);
    },
    hatch(x0, x1, y, color = 'wash', n = 9) { for (let k = 0; k < n; k += 1) { const x = x0 + ((x1 - x0) * (k + rand() * 0.6)) / n; own.line([[x, y + (rand() - 0.5) * 0.02], [x + 0.05 + rand() * 0.09, y + 0.012]], color, 0.02); } },
  };
  return own;
}

const circle = (x, y, q, n = 14) => Array.from({ length: n }, (_, k) => [x + Math.cos((k / n) * TAU) * q, y + Math.sin((k / n) * TAU) * q]);
// Corners: on cream a small spray, on colour a quarter ring that meets its neighbours'.
const sprays = (o) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const a = Math.atan2(-y, -x); for (const [turn, long] of [[0, 0.24], [0.62, 0.2], [-0.62, 0.2]]) o.line([[x * 1.06, y * 1.06], [x * 1.06 + Math.cos(a + turn * 0.6) * long * 0.6, y * 1.06 + Math.sin(a + turn * 0.6) * long * 0.6], [x * 1.06 + Math.cos(a + turn) * long, y * 1.06 + Math.sin(a + turn) * long]], 'wash', 0.045); o.dot(x * 0.8, y * 0.8, 0.025, 'line'); } };
const quarters = (o) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [x * 1.13, y * 1.13]; const a = Math.atan2(-y, -x); o.ring(...c, 0.36, 'line', 0.03, a - 0.8, a + 0.8); o.ring(...c, 0.28, 'gold', 0.022, a - 0.8, a + 0.8); o.dot(c[0] + Math.cos(a) * 0.18, c[1] + Math.sin(a) * 0.18, 0.04, 'gold'); } };

export const PICTURES = [
  // The seal: rings of home, their words hung in them.
  ['cream', (o) => {
    sprays(o);
    o.fill(circle(0, 0, 0.74), 'wash', 0.32);
    o.ring(0, 0, 0.86, 'line', 0.05); o.ring(0, 0, 0.77, 'line', 0.018);
    for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; if (k % 4) o.line([[Math.cos(a) * 0.78, Math.sin(a) * 0.78], [Math.cos(a) * 0.84, Math.sin(a) * 0.84]], 'wash', 0.02, { taper: false }); }
    [[0.4, 0.42, 0.24], [1.75, 0.46, 0.17], [2.9, 0.4, 0.27], [4.2, 0.48, 0.2], [5.3, 0.45, 0.16]].forEach(([a, d, q], k) => {
      const [x, y] = [Math.cos(a) * d, Math.sin(a) * d];
      o.fill(circle(x, y, q), k % 2 ? 'gold' : 'wash', 0.6);
      o.ring(x, y, q, 'line', 0.034); if (k % 2 === 0) o.ring(x + Math.cos(a) * q * 0.25, y + Math.sin(a) * q * 0.25, q * 0.55, 'line', 0.02);
      for (let j = 0; j <= k % 3; j += 1) o.dot(x + Math.cos(a + 1.5 + j * 0.8) * q * 0.62, y + Math.sin(a + 1.5 + j * 0.8) * q * 0.62, 0.028);
      o.line([[x + Math.cos(a) * q, y + Math.sin(a) * q], [Math.cos(a) * 0.77, Math.sin(a) * 0.77]], 'line', 0.022, { taper: false });
      const b = a + 1.25; o.line([[x + Math.cos(b) * q, y + Math.sin(b) * q], [Math.cos(b) * 0.77, Math.sin(b) * 0.77]], 'wash', 0.016, { taper: false });
    });
    o.fill(circle(0, 0, 0.12), 'red', 0.7); o.ring(0, 0, 0.12, 'line', 0.026); o.dot(0, 0, 0.035);
  }],
  // A blue box put down on a hill between two trees, under a moon.
  ['cream', (o, rand) => {
    sprays(o);
    o.fill([[-0.95, 0.62], [-0.5, 0.5], [0, 0.46], [0.5, 0.52], [0.95, 0.6], [0.6, 0.8], [-0.6, 0.82]], 'wash', 0.45);
    o.line([[-0.95, 0.62], [-0.5, 0.5], [0, 0.46], [0.5, 0.52], [0.95, 0.6]], 'line', 0.025);
    for (let k = 0; k < 6; k += 1) o.hatch(-0.75 + k * 0.05, 0.75 - k * 0.09, 0.58 + k * 0.045, k % 2 ? 'line' : 'wash', 7);
    for (const [x, s] of [[-0.64, 1], [0.66, 0.8]]) {
      o.line([[x, 0.56], [x + 0.02, 0.3], [x - 0.02, 0.05]], 'line', 0.045);
      for (const [dx, dy, q] of [[0, -0.18, 0.19], [-0.13, -0.02, 0.14], [0.13, -0.02, 0.15], [0.02, 0.05, 0.13]]) { o.fill(circle(x + dx * s, 0.02 + dy * s, q * s, 9), 'leaf', 0.6); for (let k = 0; k < 7; k += 1) { const a = rand() * TAU; o.ring(x + dx * s + Math.cos(a) * q * 0.6 * s, 0.02 + dy * s + Math.sin(a) * q * 0.6 * s, 0.04, 'line', 0.014, a - 1.2, a + 1.2); } }
    }
    const box = (x0, y0, x1, y1, color, strength = 0.95) => o.fill([[x0, y0], [(x0 + x1) / 2, y0], [x1, y0], [x1, y0], [x1, (y0 + y1) / 2], [x1, y1], [x1, y1], [(x0 + x1) / 2, y1], [x0, y1], [x0, y1], [x0, (y0 + y1) / 2], [x0, y0]], color, strength);
    box(-0.25, -0.44, 0.25, 0.55, 'line'); box(-0.29, 0.5, 0.29, 0.57, 'deep'); box(-0.28, -0.5, 0.28, -0.41, 'deep'); box(-0.2, -0.57, 0.2, -0.5, 'line');
    box(-0.045, -0.68, 0.045, -0.57, 'gold'); o.line([[-0.06, -0.68], [0, -0.72], [0.06, -0.68]], 'line', 0.03);
    box(-0.19, -0.4, 0.19, -0.35, '#D8CDB0');
    for (const x of [-0.2, 0.03]) { box(x, -0.3, x + 0.17, -0.12, '#E4D6A8'); o.line([[x + 0.085, -0.3], [x + 0.085, -0.12]], 'line', 0.015, { taper: false }); o.line([[x, -0.21], [x + 0.17, -0.21]], 'line', 0.015, { taper: false }); for (const y of [-0.07, 0.13, 0.33]) { box(x, y, x + 0.17, y + 0.15, 'wash', 0.85); o.line([[x + 0.01, y + 0.14], [x + 0.01, y + 0.01], [x + 0.16, y + 0.01]], 'deep', 0.016, { taper: false }); } }
    o.line([[0.0, -0.33], [0.0, 0.5]], 'deep', 0.02, { taper: false });
    o.fill(circle(0.56, -0.62, 0.13), 'gold', 0.55); o.ring(0.56, -0.62, 0.13, 'line', 0.018); o.ring(0.61, -0.65, 0.1, 'line', 0.014, 1.5, 4.4);
    for (const [x, y] of [[-0.5, -0.6], [-0.66, -0.46], [-0.38, -0.72]]) o.line([[x - 0.07, y - 0.03], [x - 0.02, y - 0.015], [x, y + 0.01], [x + 0.03, y - 0.02], [x + 0.08, y - 0.03]], 'line', 0.022);
    for (const y of [-0.36, -0.28]) o.line([[-0.95, y], [-0.7, y - 0.03], [-0.42, y]], 'wash', 0.02);
  }],
  // A carnation, fanned, with leaves that turn under it.
  ['teal', (o) => {
    quarters(o);
    o.line([[0.05, 0.98], [0.02, 0.6], [0, 0.2]], 'leaf', 0.06);
    for (const e of [-1, 1]) { o.leaf(0.02, 0.75, -Math.PI / 2 + e * 1.0, 0.72, 0.13, 'leaf', { veins: 5, bend: e * 0.7 }); o.leaf(0.01, 0.52, -Math.PI / 2 + e * 1.35, 0.42, 0.08, 'wash', { veins: 3, bend: -e * 0.5 }); }
    for (const [n, long, wide, color, spread] of [[9, 0.92, 0.12, 'red', 2.3], [7, 0.7, 0.11, 'gold', 1.9], [5, 0.48, 0.09, 'red', 1.3]]) for (let k = 0; k < n; k += 1) { const a = -Math.PI / 2 + (k / (n - 1) - 0.5) * spread; o.leaf(0, 0.26, a, long * (0.92 + 0.08 * Math.cos(k * 2)), wide, color, { veins: 4 }); const [x, y] = [Math.cos(a) * long, 0.26 + Math.sin(a) * long]; for (const j of [-1, 0, 1]) o.line([[x, y], [x + Math.cos(a + j * 0.7) * 0.06, y + Math.sin(a + j * 0.7) * 0.06]], 'line', 0.02); }
    o.fill([[-0.12, 0.2], [0, 0.4], [0.12, 0.2], [0.06, 0.12], [0, 0.17], [-0.06, 0.12]], 'leaf', 1); o.line([[-0.12, 0.18], [-0.06, 0.34], [0, 0.4], [0.06, 0.34], [0.12, 0.18]], 'line', 0.025);
  }],
  // Two fish, nose to tail round a pool.
  ['cobalt', (o) => {
    quarters(o);
    for (const e of [0, Math.PI]) {
      const at = (s, w) => { const a = e - 1.05 + s * 2.1; const q = 0.52 + w; return [Math.cos(a) * q, Math.sin(a) * q]; };
      const body = [[0, 0], [0.12, 0.1], [0.35, 0.17], [0.62, 0.13], [0.86, 0.045]];
      const outline = [...body.map(([s, w]) => at(s, w)), ...body.slice(1).reverse().map(([s, w]) => at(s, -w))];
      for (const w of [1, -1]) o.fill([at(0.84, 0), at(0.96, w * 0.1), at(1.12, w * 0.22), at(1.05, w * 0.05)], 'red'), o.line([at(0.86, 0), at(0.97, w * 0.09), at(1.12, w * 0.21)], 'line', 0.024), o.line([at(0.86, 0), at(0.98, w * 0.05), at(1.08, w * 0.1)], 'line', 0.014);
      o.fill([at(0.3, 0.15), at(0.42, 0.29), at(0.62, 0.24), at(0.6, 0.12)], 'red'); for (let k = 0; k < 5; k += 1) o.line([at(0.34 + k * 0.055, 0.16), at(0.42 + k * 0.05, 0.25 - k * 0.012)], 'line', 0.014);
      o.fill([at(0.4, -0.13), at(0.5, -0.24), at(0.62, -0.19), at(0.55, -0.11)], 'red'); o.line([at(0.42, -0.14), at(0.5, -0.23), at(0.61, -0.18)], 'line', 0.018);
      o.fill(outline, 'wash', 1); o.line([...outline, outline[0]], 'line', 0.026, { taper: false });
      for (let i = 0; i < 8; i += 1) for (let j = -2; j <= 2; j += 1) { const s = 0.27 + i * 0.068 + (j % 2 ? 0.034 : 0); const w = j * 0.052 * (1 - i * 0.075); if (Math.abs(w) < 0.13 - i * 0.008) o.line([at(s - 0.02, w - 0.028), at(s + 0.018, w), at(s - 0.02, w + 0.028)], 'line', 0.013); }
      o.line([at(0.2, 0.12), at(0.235, 0.05), at(0.235, -0.05), at(0.2, -0.12)], 'line', 0.024);
      o.dot(...at(0.11, 0.035), 0.036, 'line'); o.dot(...at(0.11, 0.035), 0.017, 'deep');
    }
    for (const q of [0.1, 0.17, 0.25]) o.ring(0, 0, q, 'wash', 0.02, q * 9, q * 9 + 5);
    for (const [x, y] of [[0.86, -0.4], [-0.86, 0.4], [0.3, 0.9], [-0.3, -0.9]]) { o.ring(x, y, 0.045, 'line', 0.018); o.ring(x + 0.07, y - 0.09, 0.025, 'line', 0.013); }
  }],
  // A galleon under full sail.
  ['cream', (o, rand) => {
    sprays(o);
    for (let k = 0; k < 5; k += 1) { const y = 0.52 + k * 0.095; const wave = Array.from({ length: 13 }, (_, i) => [-0.98 + i * 0.163, y + (i % 2 ? 0.028 : -0.028) + 0.02 * Math.sin(i + k)]); if (!k) o.fill([...wave, [0.98, 0.95], [0, 1.0], [-0.98, 0.95]], 'wash', 0.45); o.line(wave, k % 2 ? 'wash' : 'line', 0.024); }
    o.fill([[-0.62, 0.2], [-0.6, 0.02], [-0.38, 0.08], [-0.36, 0.24], [0.3, 0.26], [0.52, 0.14], [0.72, 0.12], [0.56, 0.4], [0.44, 0.55], [-0.46, 0.55], [-0.58, 0.4]], 'gold', 0.75);
    o.line([[-0.62, 0.02], [-0.61, 0.2], [-0.56, 0.4], [-0.46, 0.55]], 'line', 0.034); o.line([[-0.62, 0.03], [-0.38, 0.09], [-0.36, 0.25], [0, 0.29], [0.3, 0.26], [0.52, 0.14], [0.74, 0.11]], 'line', 0.03); o.line([[0.74, 0.11], [0.57, 0.4], [0.45, 0.54]], 'line', 0.03);
    for (const y of [0.35, 0.43]) o.line([[-0.55, y - 0.02], [0, y + 0.04], [0.54, y - 0.02]], 'line', 0.016); for (let k = 0; k < 7; k += 1) o.dot(-0.4 + k * 0.13, 0.4, 0.02);
    for (const [x, top, s] of [[-0.36, -0.42, 0.72], [0.04, -0.78, 1], [0.42, -0.5, 0.78]]) {
      o.line([[x, 0.26], [x, top]], 'line', 0.03, { taper: false });
      for (const [y, w, h] of [[top + 0.1, 0.2 * s, 0.22 * s], [top + 0.36 * s, 0.29 * s, 0.3 * s]]) { const sail = [[x - w, y], [x, y - 0.012], [x + w, y], [x + w * 1.22, y + h * 0.55], [x + w * 1.02, y + h], [x, y + h * 0.86], [x - w * 0.86, y + h], [x - w * 0.78, y + h * 0.5]]; o.fill(sail, '#E8DEC4', 0.95); o.line([...sail, sail[0]], 'line', 0.02, { taper: false }); for (let k = 0; k < 5; k += 1) o.line([[x + w * (0.45 + k * 0.13), y + h * 0.12], [x + w * (0.62 + k * 0.12), y + h * 0.5], [x + w * (0.5 + k * 0.11), y + h * 0.86]], 'wash', 0.017); }
      o.fill([[x, top], [x + 0.12, top - 0.035], [x + 0.24, top + 0.02], [x + 0.12, top + 0.05], [x, top + 0.045]], 'red', 0.9);
      for (const e of [-1, 1]) o.line([[x, top + 0.06], [x + e * 0.2 * s, 0.24]], 'line', 0.01, { taper: false });
    }
    o.line([[0.7, 0.13], [0.95, -0.06]], 'line', 0.026); o.line([[0.42, -0.44], [0.93, -0.04]], 'line', 0.01, { taper: false });
    for (const x of [-0.75, 0.75]) o.line([[x - 0.06, -0.62], [x, -0.59], [x + 0.06, -0.63]], 'line', 0.02);
    for (let k = 0; k < 5; k += 1) o.hatch(-0.9, 0.9, 0.66 + k * 0.06, 'wash', 6 + Math.floor(rand() * 3));
  }],
  // A sunflower, seeded in spirals.
  ['teal', (o) => {
    quarters(o);
    for (const [n, long, wide, off, color] of [[14, 0.88, 0.12, 0.22, 'gold'], [14, 0.76, 0.12, 0, 'red']]) for (let k = 0; k < n; k += 1) o.leaf(0, 0, off + (k / n) * TAU, long, wide, color, { veins: 3 });
    o.fill(circle(0, 0, 0.38, 20), 'deep', 1); o.ring(0, 0, 0.38, 'line', 0.032); o.ring(0, 0, 0.31, 'gold', 0.016);
    for (let k = 1; k < 90; k += 1) { const a = k * 2.39996; const q = 0.031 * Math.sqrt(k); o.dot(Math.cos(a) * q, Math.sin(a) * q, 0.0105 + q * 0.018, k % 3 ? 'gold' : 'line'); }
  }],
  // A bird on a bough, its tail full of eyes.
  ['cobalt', (o) => {
    quarters(o);
    o.line([[-0.95, 0.62], [-0.4, 0.5], [0.2, 0.56], [0.95, 0.36]], 'gold', 0.055);
    for (const [x, y, a] of [[-0.62, 0.55, 2.2], [-0.3, 0.5, 0.9], [0.5, 0.5, 1.3], [0.72, 0.44, -0.9], [-0.75, 0.57, -2.0]]) o.leaf(x, y, a, 0.27, 0.075, 'leaf', { veins: 3 });
    for (let k = 0; k < 6; k += 1) { const a = 0.62 + k * 0.17; const [x, y] = [0.02 + Math.cos(a) * (0.86 - k * 0.035), 0.12 + Math.sin(a) * (0.86 - k * 0.035)]; o.line([[0.05, 0.2], [0.02 + Math.cos(a) * 0.45, 0.14 + Math.sin(a) * 0.42], [x, y]], 'wash', 0.05); o.fill(circle(x, y, 0.085, 9), 'leaf', 1); o.ring(x, y, 0.085, 'line', 0.018); o.dot(x, y, 0.045, 'gold'); o.dot(x, y, 0.022, 'deep'); }
    const body = [[-0.36, -0.52], [-0.24, -0.58], [-0.13, -0.5], [-0.12, -0.34], [0.06, -0.14], [0.2, 0.1], [0.14, 0.32], [-0.08, 0.38], [-0.28, 0.24], [-0.33, 0.0], [-0.27, -0.24], [-0.3, -0.4]];
    o.fill(body, 'wash', 1); o.line([...body, body[0]], 'line', 0.026, { taper: false });
    o.fill([[-0.36, -0.48], [-0.52, -0.43], [-0.34, -0.42]], 'gold', 1); o.line([[-0.36, -0.49], [-0.54, -0.43], [-0.34, -0.42]], 'line', 0.018); o.dot(-0.25, -0.48, 0.03, 'line'); o.dot(-0.25, -0.48, 0.014, 'deep');
    for (const [a, l] of [[-2.2, 0.2], [-1.8, 0.24], [-1.4, 0.2]]) { o.line([[-0.22, -0.56], [-0.22 + Math.cos(a) * l, -0.56 + Math.sin(a) * l]], 'line', 0.018); o.dot(-0.22 + Math.cos(a) * l, -0.56 + Math.sin(a) * l, 0.028, 'gold'); }
    for (let k = 0; k < 4; k += 1) o.leaf(-0.1 + k * 0.02, -0.16 + k * 0.08, 0.95 - k * 0.09, 0.42 - k * 0.03, 0.065, k % 2 ? 'red' : 'gold', { veins: 2 });
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) o.line([[-0.26 + j * 0.06, -0.2 + i * 0.1], [-0.235 + j * 0.06, -0.17 + i * 0.1], [-0.21 + j * 0.06, -0.2 + i * 0.1]], 'line', 0.013);
    for (const x of [-0.12, -0.02]) o.line([[x, 0.37], [x - 0.01, 0.52]], 'gold', 0.024);
  }],
  // Acanthus, four times round.
  ['lustre', (o) => {
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * TAU;
      const at = ([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
      o.line([[0, 0], [0.3, -0.12], [0.66, -0.1], [0.9, -0.36], [0.76, -0.66], [0.5, -0.6], [0.52, -0.42], [0.62, -0.44]].map(at), 'line', 0.05);
      for (const [x, y, t, l, w] of [[0.3, -0.12, -1.3, 0.34, 0.09], [0.5, -0.12, 0.7, 0.3, 0.08], [0.72, -0.14, 0.3, 0.34, 0.08], [0.88, -0.36, -0.5, 0.24, 0.07], [0.82, -0.62, -0.9, 0.36, 0.09], [0.6, -0.66, -2.2, 0.32, 0.08]]) o.leaf(...at([x, y]), t + a, l, w, (l > 0.31) ? 'gold' : 'leaf', { veins: 3, bend: 0.5 });
      for (const [x, y] of [[0.6, -0.42], [0.66, -0.47], [0.58, -0.49]]) { o.dot(...at([x, y]), 0.045, 'red'); o.ring(...at([x, y]), 0.045, 'line', 0.014); }
    }
    for (let k = 0; k < 8; k += 1) o.leaf(0, 0, (k / 8) * TAU + 0.39, 0.26, 0.055, k % 2 ? 'gold' : 'red', { veins: 2 });
    o.dot(0, 0, 0.06, 'line');
  }],
  // The ship's own wall: roundels in their frames.
  ['cream', (o) => {
    const six = (x, y, q) => Array.from({ length: 7 }, (_, k) => [x + Math.cos((k / 6) * TAU + Math.PI / 6) * q, y + Math.sin((k / 6) * TAU + Math.PI / 6) * q]);
    for (const [x, y] of [[0, 0], [-0.8, 0], [0.8, 0], [-0.4, -0.69], [0.4, -0.69], [-0.4, 0.69], [0.4, 0.69], [-1.2, -0.69], [1.2, -0.69], [-1.2, 0.69], [1.2, 0.69]]) {
      const frame = six(x, y, 0.43);
      for (let k = 0; k < 6; k += 1) o.line([frame[k], frame[k + 1]], 'line', 0.045, { taper: false });
      for (let k = 0; k < 30; k += 1) { const a = (k / 30) * TAU; o.line([[x + Math.cos(a) * 0.295, y + Math.sin(a) * 0.295], [x + Math.cos(a) * 0.345, y + Math.sin(a) * 0.345]], 'wash', 0.018, { taper: false }); }
      o.fill(circle(x, y, 0.28), 'gold', 0.8); o.fill(circle(x, y, 0.13), '#E6C77E', 0.9);
      o.ring(x, y, 0.28, 'line', 0.03); o.ring(x, y, 0.2, 'red', 0.014); o.ring(x, y, 0.13, 'red', 0.014); o.ring(x - 0.02, y - 0.02, 0.235, '#F0E2B4', 0.03, 3.4, 4.6);
    }
  }],
  // A ringed world, its moons, and a comet going by.
  ['cream', (o, rand) => {
    sprays(o);
    const tilt = -0.36;
    const at = (a, q, flat) => { const [x, y] = [Math.cos(a) * q, Math.sin(a) * q * flat]; return [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt)]; };
    const arc = (q, from, to) => Array.from({ length: 16 }, (_, k) => at(from + ((to - from) * k) / 15, q, 0.27));
    for (const [q, w, c] of [[0.86, 0.03, 'line'], [0.76, 0.05, 'gold'], [0.66, 0.02, 'line'], [0.58, 0.035, 'wash']]) o.line(arc(q, Math.PI, TAU), c, w, { taper: false });
    o.fill(circle(0, 0, 0.42, 20), '#DCCFAE', 1); o.fill(circle(0, 0, 0.42, 20), 'wash', 0.65);
    for (const [y, w] of [[-0.24, 0.05], [-0.1, 0.03], [0.05, 0.07], [0.2, 0.03], [0.29, 0.05]]) { const half = Math.sqrt(0.41 ** 2 - y * y); const c = Math.cos(tilt); const s = Math.sin(tilt); o.line([-1, -0.5, 0, 0.5, 1].map((u) => { const [x, z] = [u * half * 0.97, y + 0.05 * (1 - u * u)]; return [x * c - z * s, x * s + z * c]; }), y === 0.05 ? 'line' : 'wash', w); }
    for (let k = 0; k < 16; k += 1) { const a = 0.2 + k * 0.1; o.line([[Math.cos(a) * 0.4, Math.sin(a) * 0.4], [Math.cos(a) * 0.29, Math.sin(a) * 0.29]], 'line', 0.013); }
    o.ring(0, 0, 0.42, 'line', 0.034);
    for (const [q, w, c] of [[0.86, 0.04, 'line'], [0.76, 0.06, 'gold'], [0.66, 0.02, 'line'], [0.58, 0.04, 'wash']]) o.line(arc(q, 0, Math.PI), c, w, { taper: false });
    for (const [x, y, q] of [[0.55, -0.62, 0.08], [-0.66, 0.58, 0.06]]) { o.fill(circle(x, y, q, 9), 'gold', 0.8); o.ring(x, y, q, 'line', 0.02); }
    o.dot(-0.5, -0.64, 0.045, 'red'); for (let k = 0; k < 5; k += 1) o.line([[-0.46, -0.65 + k * 0.012], [-0.24, -0.75 + k * 0.035], [-0.04, -0.8 + k * 0.055]], k % 2 ? 'wash' : 'line', 0.016);
    for (let k = 0; k < 13; k += 1) { const a = rand() * TAU; const q = 0.62 + rand() * 0.3; const [x, y] = [Math.cos(a) * q, Math.sin(a) * q]; if (Math.abs(y + x * 0.36) > 0.3) for (let j = 0; j < 3; j += 1) o.line([[x - Math.cos(j * 1.05) * 0.035, y - Math.sin(j * 1.05) * 0.035], [x + Math.cos(j * 1.05) * 0.035, y + Math.sin(j * 1.05) * 0.035]], 'line', 0.012); }
  }],
  // A tulip, flamed.
  ['cream', (o) => {
    sprays(o);
    o.line([[0.02, 0.96], [-0.03, 0.55], [0, 0.1]], 'leaf', 0.05);
    for (const [e, y, l] of [[-1, 0.86, 0.95], [1, 0.8, 0.8], [1, 0.62, 0.42]]) o.leaf(0, y, -Math.PI / 2 + e * 0.75, l, 0.1, 'leaf', { veins: 5, bend: e * -0.35 });
    const petal = (points, color) => { o.fill(points, color, 0.8); o.line([...points, points[0]], 'line', 0.026, { taper: false }); };
    petal([[-0.02, 0.14], [-0.3, 0.02], [-0.42, -0.3], [-0.5, -0.66], [-0.22, -0.44], [-0.08, -0.2]], 'gold');
    petal([[0.02, 0.14], [0.3, 0.02], [0.42, -0.3], [0.5, -0.66], [0.22, -0.44], [0.08, -0.2]], 'gold');
    petal([[0, 0.16], [-0.24, -0.02], [-0.25, -0.38], [0, -0.82], [0.25, -0.38], [0.24, -0.02]], '#DDCBA2');
    for (let k = -3; k <= 3; k += 1) o.line([[k * 0.022, 0.1], [k * 0.062, -0.22], [k * 0.03, -0.62 + Math.abs(k) * 0.09]], 'red', 0.05 - Math.abs(k) * 0.006);
    for (const e of [-1, 1]) for (let k = 0; k < 3; k += 1) o.line([[e * (0.16 + k * 0.04), 0.03 - k * 0.03], [e * (0.33 + k * 0.03), -0.26], [e * (0.42 + k * 0.02), -0.52 + k * 0.05]], 'red', 0.03);
    for (const e of [-1, 1]) { o.line([[e * 0.05, 0.5], [e * 0.4, 0.3], [e * 0.66, 0.02]], 'leaf', 0.022); o.fill(circle(e * 0.68, -0.05, 0.085, 8), 'wash', 0.9); o.ring(e * 0.68, -0.05, 0.085, 'line', 0.02); for (let k = 0; k < 5; k += 1) o.line([[e * 0.68, -0.05], [e * 0.68 + Math.cos(k * 1.257) * 0.075, -0.05 + Math.sin(k * 1.257) * 0.075]], 'line', 0.013); }
  }],
  // A shell, chambered.
  ['lustre', (o) => {
    quarters(o);
    const at = (a, k = 1) => { const q = 0.05 * Math.exp(a * 0.158) * k; return [0.06 + Math.cos(a) * q, 0.04 + Math.sin(a) * q]; };
    const end = 5.92 * Math.PI;
    const turn = Array.from({ length: 22 }, (_, k) => end - (k / 21) * TAU);
    o.fill([...turn.map((a) => at(a)), ...turn.slice().reverse().map((a) => at(a - 0.001, 0.38))], 'gold', 0.55);
    for (let k = 0; k < 46; k += 1) { const a = end - k * 0.26; if (a > 2) o.line([at(a), at(a + 0.16, 0.7), at(a + 0.1, 0.39)], k % 2 ? 'line' : 'wash', 0.012 + 0.016 * (a / end)); }
    o.line(Array.from({ length: 70 }, (_, k) => at(end - (k / 69) * (end - 0.6))), 'line', 0.05);
    o.line([at(end), at(end + 0.1, 0.7), at(end, 0.38)], 'line', 0.04);
    for (let k = 0; k < 9; k += 1) { const a = end + 0.35 + k * 0.1; o.line([at(end, 0.5 + k * 0.045), [at(end, 0.5 + k * 0.045)[0] + 0.12, at(end, 0.5 + k * 0.045)[1] + 0.12 + 0.03 * Math.sin(a * 9)]], 'red', 0.022); }
  }],
];
const drawTiles = (high) => (pen, w, h) => {
  const c = w / TILE.across;
  PICTURES.forEach(([paint, draw], k) => {
    const rand = dice(300 + k * 7);
    const [x, y] = [(k % TILE.across) * c, Math.floor(k / TILE.across) * c];
    const colors = PAINT[paint];
    pen.save();
    pen.beginPath();
    pen.rect(x, y, c, c);
    pen.clip();
    pen.translate(x + c / 2, y + c / 2);
    pen.fillStyle = high ? 'rgb(112,112,112)' : colors.ground;
    pen.fillRect(-c / 2, -c / 2, c, c);
    if (!high) for (let q = 0; q < 26; q += 1) {    // the ground laid on by hand, thick here and thin there
      const [u, v, r] = [(rand() - 0.5) * c, (rand() - 0.5) * c, c * (0.08 + rand() * 0.24)];
      const patch = pen.createRadialGradient(u, v, 0, u, v, r);
      const tone = rand() < 0.5 ? colors.deep : paint === 'cream' ? '#EFE6CE' : colors.wash;
      patch.addColorStop(0, tone + '30');
      patch.addColorStop(1, tone + '00');
      pen.fillStyle = patch;
      pen.fillRect(u - r, v - r, r * 2, r * 2);
    }
    draw(hand(pen, c * 0.43, colors, high, rand), rand);
    if (!high) {                                    // iron spots, and the glaze run thin and brown at the arris
      for (let q = 0; q < 9; q += 1) { pen.fillStyle = 'rgba(60,32,14,0.5)'; pen.beginPath(); pen.arc((rand() - 0.5) * c, (rand() - 0.5) * c, 0.5 + rand() * 1.3, 0, TAU); pen.fill(); }
      for (const [wide, a] of [[0.06, 0.1], [0.032, 0.18], [0.014, 0.32]]) { pen.strokeStyle = 'rgba(66,34,14,' + a + ')'; pen.lineWidth = c * wide; pen.strokeRect(-c / 2, -c / 2, c, c); }
    }
    pen.restore();
  });
  if (high) soften(pen, w, h, w * 0.0011);
};
function soften(pen, w, h, r) {
  if (!('filter' in pen) || !pen.canvas) return;
  pen.filter = 'blur(' + r + 'px)';
  pen.drawImage(pen.canvas, 0, 0, w, h);
  pen.filter = 'none';
}
// Which picture goes where, up from the hearth, from the front back: cream and colour by turns.
const LAID = {
  '-1': [[2, 10, 11], [1, 5, 9], [3, 0, 7], [4, 6, 8], [11, 1, 2], [0, 3, 10]],
  1: [[7, 4, 5], [9, 2, 0], [6, 8, 3], [10, 11, 1], [5, 9, 7], [8, 6, 4]],
};

// One tile, w by h: its face a little dished, its arris rounded over by the glaze.
function addTile(out, w, h, picture, tint, place) {
  const line = [0, 0.025, 0.07, 0.3, 0.7, 0.93, 0.975, 1];
  const rise = (s) => { const e = Math.min(s, 1 - s) / 0.075; return e >= 1 ? 1 : Math.sqrt(1 - (1 - e) ** 2); };
  const high = (s, t) => 0.0095 * Math.min(rise(s), rise(t)) - 0.0011 * Math.sin(Math.PI * s) * Math.sin(Math.PI * t);
  const [u0, v0] = [(picture % TILE.across) / TILE.across, 1 - (Math.floor(picture / TILE.across) + 1) / TILE.up];
  const corner = (s, t) => {
    const e = 0.006;
    const [a, b] = [clamp(s, e, 1 - e), clamp(t, e, 1 - e)];
    const n = new THREE.Vector3(-(high(a + e, b) - high(a - e, b)) / (2 * e * w), -(high(a, b + e) - high(a, b - e)) / (2 * e * h), 1).normalize();
    const p = new THREE.Vector3((s - 0.5) * w, (t - 0.5) * h, high(s, t)).applyMatrix4(place);
    n.transformDirection(place);
    return { position: p.toArray(), normal: n.toArray(), uv: [u0 + (0.004 + s * 0.992) / TILE.across, v0 + (0.004 + t * 0.992) / TILE.up], tint };
  };
  for (let j = 0; j < line.length - 1; j += 1) for (let i = 0; i < line.length - 1; i += 1) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) out.corner(corner(line[i + a], line[j + b]));
}

///////////////
// Iron and brick
///////////////

// A stroke cast standing proud, round-backed.
function proud(pen, wide, high, low = 90, path = null) {
  for (let k = 0; k < 6; k += 1) {
    const v = Math.round(low + (high - low) * Math.sin(((k + 1) / 6) * (Math.PI / 2)));
    pen.strokeStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
    pen.lineWidth = wide * (1 - k / 6.5);
    if (path) { pen.beginPath(); path(); }
    pen.stroke();
  }
}
// The fireback as height: the seal of home over two suns, a year at its foot, leaves in its shoulders.
function drawFireback(pen, w, h) {
  pen.fillStyle = 'rgb(84,84,84)';
  pen.fillRect(0, 0, w, h);
  const rand = dice(5);
  for (let k = 0; k < 5200; k += 1) { const v = 60 + rand() * 60; pen.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.3)'; pen.beginPath(); pen.arc(rand() * w, rand() * h, 1 + rand() * 2.4, 0, TAU); pen.fill(); }
  pen.lineCap = pen.lineJoin = 'round';
  const ringed = (x, y, r, wide, high = 220) => proud(pen, wide, high, 90, () => pen.arc(x, y, r, 0, TAU));
  const [cx, cy, R] = [w / 2, h * 0.47, w * 0.235];
  ringed(cx, cy, R, w * 0.02); ringed(cx, cy, R * 0.87, w * 0.008, 180);
  for (const [a, d, q] of [[0.4, 0.5, 0.25], [1.75, 0.54, 0.18], [2.9, 0.47, 0.29], [4.2, 0.55, 0.22], [5.3, 0.52, 0.18]]) {
    const [x, y] = [cx + Math.cos(a) * d * R, cy + Math.sin(a) * d * R];
    proud(pen, w * 0.011, 200, 90, () => { pen.moveTo(x + Math.cos(a) * q * R, y + Math.sin(a) * q * R); pen.lineTo(cx + Math.cos(a) * R * 0.87, cy + Math.sin(a) * R * 0.87); });
    ringed(x, y, q * R, w * 0.014);
    proud(pen, w * 0.017, 225, 90, () => { pen.moveTo(x + Math.cos(a + 2) * q * R * 0.5, y + Math.sin(a + 2) * q * R * 0.5); pen.lineTo(x + Math.cos(a + 2) * q * R * 0.5 + 0.1, y + Math.sin(a + 2) * q * R * 0.5); });
  }
  ringed(cx, cy, R * 0.13, w * 0.016);
  for (const e of [-1, 1]) {
    // A sun either side at the foot, and a frond up each shoulder.
    const [x, y] = [cx + e * w * 0.29, h * 0.84];
    ringed(x, y, w * 0.04, w * 0.016);
    for (let k = 0; k < 12; k += 1) { const a = (k / 12) * TAU; proud(pen, w * 0.012, 200, 90, () => { pen.moveTo(x + Math.cos(a) * w * 0.062, y + Math.sin(a) * w * 0.062); pen.lineTo(x + Math.cos(a) * w * (k % 2 ? 0.078 : 0.094), y + Math.sin(a) * w * (k % 2 ? 0.078 : 0.094)); }); }
    const stem = (s) => [cx + e * w * (0.35 - 0.16 * s ** 2), h * (0.66 - 0.44 * s)];
    proud(pen, w * 0.01, 200, 90, () => { for (let k = 0; k <= 12; k += 1) pen.lineTo(...stem(k / 12)); });
    for (let k = 1; k < 9; k += 1) for (const s of [-1, 1]) { const [x1, y1] = stem(k / 9); const a = -Math.PI / 2 - e * 0.35 * (k / 9) + s * 0.75; proud(pen, w * 0.02 * (1 - k * 0.05), 210, 90, () => { pen.moveTo(x1 + Math.cos(a) * w * 0.012, y1 + Math.sin(a) * w * 0.012); pen.lineTo(x1 + Math.cos(a) * w * 0.045, y1 + Math.sin(a) * w * 0.045); }); }
  }
  pen.font = '700 ' + Math.round(h * 0.07) + 'px Georgia, serif';
  pen.textAlign = 'center';
  for (let k = 0; k < 4; k += 1) { const v = 110 + k * 36; pen.strokeStyle = pen.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; pen.lineWidth = 7 - k * 2; pen.strokeText?.('19', cx - w * 0.085, h * 0.865); pen.strokeText?.('63', cx + w * 0.085, h * 0.865); }
  proud(pen, w * 0.018, 210, 90, () => { pen.moveTo(cx, h * 0.8); pen.lineTo(cx, h * 0.87); });
  soften(pen, w, h, w * 0.0021);
}
// Black, rubbed to grey where it stands proud, burnt pale and rusty low down.
function drawIron(heights) {
  return (pen, w, h) => {
    pen.fillStyle = '#1B1918';
    pen.fillRect(0, 0, w, h);
    pen.globalCompositeOperation = 'overlay';
    pen.globalAlpha = 0.4;
    if (heights.width) pen.drawImage(heights, 0, 0, w, h);
    pen.globalAlpha = 1;
    pen.globalCompositeOperation = 'source-over';
    const rand = dice(6);
    for (let k = 0; k < 60; k += 1) { const [x, y, r] = [rand() * w, h * (1 - rand() ** 1.6 * 0.7), w * (0.02 + rand() * 0.08)]; const g = pen.createRadialGradient(x, y, 0, x, y, r); const c = rand() < 0.5 ? '92,46,24' : '96,90,86'; g.addColorStop(0, 'rgba(' + c + ',0.3)'); g.addColorStop(1, 'rgba(' + c + ',0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2); }
    const soot = pen.createLinearGradient(0, 0, 0, h * 0.7);
    soot.addColorStop(0, 'rgba(8,6,5,0.85)');
    soot.addColorStop(1, 'rgba(8,6,5,0)');
    pen.fillStyle = soot;
    pen.fillRect(0, 0, w, h);
  };
}
// Firebrick, each its own colour, worn at its corners; as height where 'high'. Soot has gone up the
// middle of it in a black tongue, and burnt off low at the sides.
const drawBricks = (high) => (pen, w, h) => {
  const rand = dice(14);
  pen.fillStyle = high ? 'rgb(70,70,70)' : '#4A3E34';
  pen.fillRect(0, 0, w, h);
  const [bw, bh] = [w / 4.3, h / 16];
  for (let r = 0; r < 16; r += 1) for (let k = -1; k < 6; k += 1) {
    const [x, y, t] = [(k + (r % 2) / 2) * bw + 4 + rand() * 3, r * bh + 3 + rand() * 2, rand()];
    const v = 165 + rand() * 60;
    pen.fillStyle = high ? 'rgb(' + v + ',' + v + ',' + v + ')' : 'rgb(' + Math.round(92 + t * 46) + ',' + Math.round(58 + t * 26) + ',' + Math.round(42 + t * 18) + ')';
    pen.beginPath();
    const [q, s] = [bw - 9, bh - 7];
    const n = 9;
    const edge = (i) => { const u = (i % n) / n; const side = Math.floor(i / n); const j = (rand() - 0.5) * 3; return [[x + u * q, y + j], [x + q + j, y + u * s], [x + q - u * q, y + s + j], [x + j, y + s - u * s]][side]; };
    for (let i = 0; i < n * 4; i += 1) pen.lineTo(...edge(i));
    pen.fill();
    for (let i = 0; i < 26; i += 1) { const g = Math.round(high ? 90 + rand() * 90 : 30 + rand() * 50); pen.fillStyle = high ? 'rgba(' + g + ',' + g + ',' + g + ',0.5)' : 'rgba(' + g + ',' + Math.round(g * 0.6) + ',' + Math.round(g * 0.4) + ',0.4)'; pen.fillRect(x + rand() * q, y + rand() * s, 1 + rand() * 4, 1 + rand() * 2); }
  }
  if (high) { soften(pen, w, h, w * 0.0019); return; }
  for (let k = 0; k < 170; k += 1) {
    const up = rand();
    const [x, y, r] = [w * (0.5 + (rand() - 0.5) * (0.7 + 0.6 * up)), h * (0.86 - up * 0.9), w * (0.05 + rand() * 0.13)];
    const g = pen.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(7,5,4,' + (0.3 + 0.4 * up) + ')');
    g.addColorStop(1, 'rgba(7,5,4,0)');
    pen.fillStyle = g;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const top = pen.createLinearGradient(0, 0, 0, h * 0.55);
  top.addColorStop(0, 'rgba(5,4,3,0.92)');
  top.addColorStop(1, 'rgba(5,4,3,0)');
  pen.fillStyle = top;
  pen.fillRect(0, 0, w, h);
};
// Willow, woven over and under its stakes; as height where 'high'.
const drawWillow = (high) => (pen, w, h) => {
  const rand = dice(41);
  pen.fillStyle = high ? 'rgb(20,20,20)' : '#1C1008';
  pen.fillRect(0, 0, w, h);
  const [stakes, rows] = [8, 11];
  const [sw, rh] = [w / stakes, h / rows];
  for (const front of [false, true]) for (let r = 0; r < rows; r += 1) for (let k = -1; k <= stakes; k += 1) {
    const over = (k + r) % 2 === 0;
    if (over !== front) continue;
    const [x, y] = [k * sw, r * rh];
    if (!over) { const g = pen.createLinearGradient(x + sw * 0.3, 0, x + sw * 0.7, 0); for (const [at, v] of [[0, 40], [0.5, 150], [1, 40]]) g.addColorStop(at, high ? 'rgb(' + v + ',' + v + ',' + v + ')' : 'rgb(' + Math.round(v * 0.7) + ',' + Math.round(v * 0.46) + ',' + Math.round(v * 0.26) + ')'); pen.fillStyle = g; pen.fillRect(x + sw * 0.32, y - 1, sw * 0.36, rh + 2); continue; }
    for (let q = 0; q < 2; q += 1) {               // two withies laid side by side
      const [y0, y1] = [y + (q * rh) / 2 + 1, y + ((q + 1) * rh) / 2 - 0.5];
      const tone = 0.75 + rand() * 0.4;
      for (let s = 0; s < 24; s += 1) {
        const lift = Math.sin(((s + 0.5) / 24) * Math.PI) ** 0.6;
        const g = pen.createLinearGradient(0, y0, 0, y1);
        for (const [at, v] of [[0, 0.2], [0.45, 1], [1, 0.2]]) { const c = (60 + 180 * lift) * v; g.addColorStop(at, high ? 'rgb(' + Math.round(c) + ',' + Math.round(c) + ',' + Math.round(c) + ')' : 'rgb(' + Math.round((52 + 112 * lift * v) * tone) + ',' + Math.round((31 + 72 * lift * v) * tone) + ',' + Math.round((16 + 36 * lift * v) * tone) + ')'); }
        pen.fillStyle = g;
        pen.fillRect(x - sw * 0.22 + (s / 24) * sw * 1.44, y0, (sw * 1.44) / 24 + 1, y1 - y0);
      }
    }
  }
};

///////////////
// The hearth, laid
///////////////

// What the fire is made with: one crackle, one block of air, its lamps' light on every material.
export function materials(time, lamps) {
  const cracks = crackled();
  const mapped = (draw, w, h, how) => new THREE.MeshStandardMaterial({ map: canvasTex(px(w), px(h), draw), ...how });
  const raised = (material, w, h, draw, strength, wrap = false) => { const map = relief(heightsOf(w, h, draw), { strength, wrap }); if (map) { if (wrap) map.wrapS = map.wrapT = THREE.RepeatWrapping; material.normalMap = map; } return material; };
  const cast = heightsOf(600, 672, drawFireback);
  const k = {
    wood: burning(cracks, time, lamps, 0.2),
    tile: raised(mapped(drawTiles(false), 1280, 960, { roughness: 0.17 }), 960, 720, drawTiles(true), 2.1),
    brick: raised(mapped(drawBricks(false), 640, 700, { roughness: 0.95 }), 480, 526, drawBricks(true), 1.9),
    back: mapped(drawIron(cast), 384, 430, { roughness: 0.52, metalness: 0.4 }),
    iron: std('#2B2725', { rough: 0.5, metal: 0.45, flat: false }),
    brass: std('#B8802E', { rough: 0.2, metal: LOW ? 0.3 : 0.92, flat: false, emissive: '#4A2806', ei: 0.12 }),
    willow: raised(mapped(drawWillow(false), 512, 352, { roughness: 0.6 }), 512, 352, drawWillow(true), 2.4, true),
    bristle: std('#1E1510', { rough: 0.95 }),
    soot: std('#080605', { rough: 1 }),
  };
  const map = relief(cast, { strength: 3.4 });
  if (map) k.back.normalMap = map;
  k.willow.map.wrapS = k.willow.map.wrapT = THREE.RepeatWrapping;
  worn(k.tile, { grime: 0.16, relief: 0, mirror: 0.8 });
  glazed(k.tile, cracks);
  worn(k.brick, { grime: 0.3, relief: 0.25, mirror: 0 });
  worn(k.back, { grime: 0.35, relief: 0.22, mirror: 0.3 });
  worn(k.iron, { grime: 0.3, relief: 0.3, mirror: 0.45 });
  worn(k.brass, { grime: 0.24, relief: 0.05, mirror: 1.1 });
  worn(k.willow, { grime: 0.2, relief: 0.1, mirror: 0.12 });
  worn(k.bristle, { grime: 0.2, relief: 0.3, mirror: 0 });
  worn(k.soot, { grime: 0.2, relief: 0.2, mirror: 0 });
  for (const [name, power, gloss] of [['tile', 0.36, 2.4], ['brick', 0.55, 0.3], ['back', 1.35, 2.6], ['iron', 0.75, 1.8], ['brass', 0.55, 1.1], ['willow', 0.5, 0.6], ['bristle', 0.6, 0.3], ['soot', 0.7, 0.2]]) hearthLit(k[name], lamps, { power, gloss });
  return k;
}

// The tiled cheek on one side, from the jamb at 'a' back to the bricks at 'b' ([x, z] each), 'up' tall.
function cheek(out, pile, k, side, a, b, foot, up) {
  const rand = dice(140 + side);
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const t = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const n = [-side * Math.abs(t[1]), Math.abs(t[0])];
  const wall = [[a[0], foot, a[1]], [b[0], foot, b[1]], [b[0], foot + up, b[1]], [a[0], foot + up, a[1]]];
  const corners = side < 0 ? wall : [wall[1], wall[0], wall[3], wall[2]];
  pile.put(k.soot, shapeOf([0, 1, 2, 0, 2, 3].flatMap((i) => corners[i]), new Array(6).fill([n[0], 0, n[1]]).flat(), new Array(12).fill(0)), [0, 0, 0]);
  const [size, tall] = [long / 3, up / 6];
  const dummy = new THREE.Object3D();
  LAID[side].forEach((row, r) => row.forEach((picture, c) => {
    const s = (c + 0.5) * size;
    dummy.position.set(a[0] + t[0] * s + n[0] * 0.001, foot + (r + 0.5) * tall, a[1] + t[1] * s + n[1] * 0.001);
    dummy.rotation.set((rand() - 0.5) * 0.022, Math.atan2(n[0], n[1]) + (rand() - 0.5) * 0.022, (rand() - 0.5) * 0.012, 'YXZ');
    dummy.updateMatrix();
    const v = 0.82 + rand() * 0.3;
    addTile(out, size - 0.0035, tall - 0.0035, picture, [v * (0.95 + rand() * 0.1), v * (0.95 + rand() * 0.1), v * (0.93 + rand() * 0.14)], dummy.matrix);
  }));
  // An iron slip up each edge, where tile meets stone and where it meets brick.
  for (const [[x, z], r] of [[a, 0.0085], [b, 0.007]]) pile.put(k.iron, new THREE.CylinderGeometry(r, r, up, 8, 1, true), [x + n[0] * 0.005, foot + up / 2, z + n[1] * 0.005]);
}

// The cast plate: arched, its edge a heavy bead, its boss dished, leaning on the bricks.
function castBack(pile, k) {
  const plate = new THREE.Shape();
  plate.moveTo(-0.32, 0); plate.lineTo(0.32, 0); plate.lineTo(0.32, 0.5);
  plate.quadraticCurveTo(0.3, 0.6, 0.18, 0.62); plate.absarc(0, 0.62, 0.18, 0, Math.PI, false);
  plate.quadraticCurveTo(-0.3, 0.6, -0.32, 0.5); plate.closePath();
  const flat = new THREE.ExtrudeGeometry(plate, { depth: 0.016, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.009, bevelSegments: 2, curveSegments: 12 });
  for (let i = 0, { position: p, uv } = flat.attributes; i < p.count; i += 1) uv.setXY(i, p.getX(i) / 0.67 + 0.5, p.getY(i) / 0.82);
  const [at, lean] = [[0, 0.055, 0.086], [-0.035, 0, 0]];
  pile.put(k.back, flat, at, lean);
  const plain = (shape) => { const uv = shape.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.03 + uv.getX(i) * 0.02, 0.03 + uv.getY(i) * 0.02); return shape; };
  const outline = [[-0.306, 0.014], [0.306, 0.014], ...Array.from({ length: 5 }, (_, i) => [0.306, 0.1 + i * 0.1]), [0.285, 0.557], [0.235, 0.598], [0.182, 0.618], ...Array.from({ length: 13 }, (_, i) => { const a = 0.12 + (i / 12) * (Math.PI - 0.24); return [Math.cos(a) * 0.165, 0.62 + Math.sin(a) * 0.165]; }), [-0.182, 0.618], [-0.235, 0.598], [-0.285, 0.557], ...Array.from({ length: 5 }, (_, i) => [-0.306, 0.5 - i * 0.1])];
  for (let i = 0; i < outline.length; i += 1) {     // bead by bead between its corners, so that they stay sharp
    const [p, q] = [outline[i], outline[(i + 1) % outline.length]];
    pile.put(k.back, plain(limb([[p[0], p[1], 0.026], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0.026], [q[0], q[1], 0.026]], 0.0105, 1, 8)), at, lean);
  }
  pile.put(k.back, plain(turned([[0.166, 0], [0.166, 0.008], [0.158, 0.015], [0.149, 0.0155], [0.143, 0.009], [0.138, 0.003]], LOW ? 24 : 44).rotateX(Math.PI / 2)), [0, 0.055 + 0.53 * 0.82, 0.086 + 0.02 - 0.0148], lean);
}

// The dogs, wrought: twisted uprights on arched legs that end in scrolls, brass at their heads, and
// the long bars behind that the logs lie across.
function dogs(pile, k) {
  for (const side of [-1, 1]) {
    const x = side * 0.27;
    pile.put(k.iron, limb([[x, 0.058, 0.1], [x, 0.1, 0.104], [x, 0.142, 0.13], [x, 0.147, 0.3], [x, 0.147, 0.47], [x, 0.15, 0.52]], 0.0135, 12, 8), [0, 0, 0]);
    for (const e of [-1, 1]) {
      const leg = [[x + e * 0.004, 0.172, 0.522], [x + e * 0.05, 0.166, 0.53], [x + e * 0.092, 0.118, 0.54], [x + e * 0.108, 0.075, 0.545], [x + e * 0.128, 0.0585, 0.55], [x + e * 0.152, 0.061, 0.552], [x + e * 0.158, 0.082, 0.551], [x + e * 0.143, 0.088, 0.55], [x + e * 0.137, 0.077, 0.55]];
      pile.put(k.iron, limb(leg, (s) => 0.0145 - 0.0075 * Math.max(0, s - 0.35), 22, 8), [0, 0, 0]);
    }
    pile.put(k.iron, turned([[0, 0.142], [0.024, 0.146], [0.027, 0.156], [0.027, 0.18], [0.022, 0.19], [0.016, 0.194]], 14), [x, 0, 0.52]);
    pile.put(k.iron, twisted([x, 0.19, 0.52], [x, 0.345, 0.52], 0.0125, 1.25, 26), [0, 0, 0]);
    pile.put(k.iron, turned([[0.012, 0.338], [0.021, 0.342], [0.024, 0.35], [0.021, 0.358], [0.014, 0.362], [0.02, 0.369], [0.02, 0.375], [0, 0.377]], 16), [x, 0, 0.52]);
    pile.put(k.brass, turned([[0.019, 0.375], [0.021, 0.381], [0.012, 0.389], [0.014, 0.394], [0.022, 0.402], [0.0285, 0.414], [0.0305, 0.43], [0.0285, 0.446], [0.022, 0.458], [0.014, 0.466], [0.011, 0.471], [0.013, 0.476], [0.0125, 0.484], [0.006, 0.491], [0, 0.493]], LOW ? 14 : 24), [x, 0, 0.52]);
    // A hook on its face for the poker.
    pile.put(k.iron, limb([[x, 0.262, 0.53], [x, 0.255, 0.552], [x, 0.262, 0.566], [x, 0.278, 0.566]], 0.0045, 6, 6), [0, 0, 0]);
  }
  pile.put(k.iron, limb([[-0.27, 0.166, 0.505], [0, 0.163, 0.507], [0.27, 0.166, 0.505]], 0.0095, 4, 8), [0, 0, 0]);
}

// Logs in a willow basket.
const BASKET = [-0.985, 0.05, 0.852];
function basket(out, pile, k) {
  const oval = [1.08, 1, 0.98];
  const body = turned([[0.15, 0], [0.163, 0.02], [0.176, 0.07], [0.184, 0.13], [0.187, 0.2], [0.178, 0.2], [0.172, 0.12], [0.15, 0.03]], LOW ? 20 : 32);
  for (let i = 0, { uv, position: p } = body.attributes; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 4, p.getY(i) * 4.7);
  pile.put(k.willow, body, BASKET, [0, 0, 0], oval);
  const plait = (r, y, thick, turns, segs, squash = 1) => { for (const e of [0, 1, 2]) { const phase = (e / 3) * TAU; const points = Array.from({ length: segs + 1 }, (_, i) => { const a = (i / segs) * TAU; const b = a * turns + phase; return [(r + Math.cos(b) * thick) * Math.cos(a), y + Math.sin(b) * thick * squash, (r + Math.cos(b) * thick) * Math.sin(a)]; }); const rope = limb(points, thick * 0.92, segs, LOW ? 4 : 5); for (let i = 0, { uv } = rope.attributes; i < uv.count; i += 1) uv.setXY(i, 0.55 + uv.getX(i) * 0.02, uv.getY(i) * 0.03 + 0.02); pile.put(k.willow, rope, BASKET, [0, 0, 0], oval); } };
  plait(0.183, 0.203, 0.0085, 13, LOW ? 40 : 66);
  for (const e of [-1, 1]) for (const f of [0, 1]) {
    const points = Array.from({ length: 13 }, (_, i) => { const s = i / 12; const b = s * 15 + f * Math.PI; return [e * (0.196 + 0.022 * Math.sin(Math.PI * s) + Math.cos(b) * 0.0065), 0.2 + 0.078 * Math.sin(Math.PI * s) ** 0.7, (s - 0.5) * 0.15 + Math.sin(b) * 0.0065]; });
    const rope = limb(points, 0.0068, 20, 5);
    for (let i = 0, { uv } = rope.attributes; i < uv.count; i += 1) uv.setXY(i, 0.55, uv.getY(i) * 0.03 + 0.02);
    pile.put(k.willow, rope, BASKET, [0, 0, 0], oval);
  }
  // Their ends toward whoever stands there, cleft and round, no two of a thickness.
  const lay = [[-0.105, 0.17, 0.052, 0.5, 0], [0.0, 0.158, 0.058, null, 0.03], [0.108, 0.172, 0.05, -0.7, -0.03], [-0.055, 0.258, 0.055, 0.2, 0.05], [0.064, 0.256, 0.05, null, -0.06], [0.012, 0.335, 0.044, -0.3, 0.09]];
  lay.forEach(([x, y, r, split, askew], i) => {
    const long = 0.37 + (i % 3) * 0.016;
    addLog(out, { a: [BASKET[0] + x + askew, BASKET[1] + y + 0.01 * (i % 2), BASKET[2] - long / 2], b: [BASKET[0] + x - askew, BASKET[1] + y, BASKET[2] + long / 2], r, seed: 50 + i * 3, split, burnt: 0, sides: LOW ? 12 : 18, segs: 4, sawn: true });
  });
}

// The irons on their stand: poker, brush, shovel and tongs, their shanks twisted, brass at the hand.
const STAND = [1.03, 0.05, 0.85];
function irons(pile, k) {
  pile.put(k.brass, turned([[0.094, 0], [0.097, 0.006], [0.094, 0.013], [0.07, 0.02], [0.034, 0.03], [0.018, 0.046], [0.0115, 0.066], [0.0105, 0.3], [0.018, 0.308], [0.0205, 0.318], [0.018, 0.328], [0.0105, 0.336], [0.0105, 0.6], [0.019, 0.61], [0.021, 0.62], [0.012, 0.636]], LOW ? 14 : 22), STAND);
  pile.put(k.brass, new THREE.TorusGeometry(0.027, 0.0065, 7, 20), [STAND[0], STAND[1] + 0.664, STAND[2]], [0, 0.6, 0]);
  const stood = (x, y, z) => [STAND[0] + x, STAND[1] + y, STAND[2] + z];
  for (let i = 0; i < 4; i += 1) {
    const a = 0.6 + (i * TAU) / 4;
    const [x, z] = [Math.cos(a), Math.sin(a)];
    pile.put(k.brass, limb([[0, 0.565, 0], [x * 0.035, 0.574, z * 0.035], [x * 0.07, 0.556, z * 0.07], [x * 0.078, 0.572, z * 0.078]], 0.0052, 7, 6), STAND);
    const hung = stood(x * 0.072, 0, z * 0.072);
    pile.put(k.brass, turned([[0.0045, 0.455], [0.0075, 0.462], [0.006, 0.472], [0.0095, 0.5], [0.0105, 0.525], [0.007, 0.556], [0.0125, 0.572], [0.0125, 0.584], [0.006, 0.596], [0, 0.598]], 12), hung);
    const foot = [0.1, 0.215, 0.185, 0.3][i];
    pile.put(k.iron, twisted([hung[0], hung[1] + 0.3, hung[2]], [hung[0], hung[1] + 0.462, hung[2]], 0.0042, 2, 16), [0, 0, 0]);
    pile.put(k.iron, new THREE.CylinderGeometry(0.0052, 0.0052, 0.305 - foot, 8, 1, true), [hung[0], hung[1] + (0.305 + foot) / 2, hung[2]]);
    if (i === 0) for (const tip of [[[0, 0.1, 0], [0, 0.06, 0], [0, 0.03, 0]], [[0, 0.075, 0], [x * 0.016, 0.066, z * 0.016], [x * 0.032, 0.074, z * 0.032]]]) pile.put(k.iron, limb(tip, (s) => 0.0052 - 0.0036 * s, 5, 6), hung);
    if (i === 1) { pile.put(k.brass, turned([[0.006, 0.222], [0.015, 0.215], [0.022, 0.2], [0.0225, 0.186], [0, 0.186]], 14), hung); pile.put(k.bristle, turned([[0.02, 0.19], [0.026, 0.13], [0.034, 0.055], [0.03, 0.05], [0, 0.056]], 16), hung); }
    if (i === 2) {
      // A pan with its sides turned up, facing out.
      const pan = [];
      const [rows, cols] = [6, 8];
      const at = (r, c) => { const [s, u] = [r / rows, (c / cols) * 2 - 1]; const wide = 0.046 - 0.008 * s; const lift = 0.018 * Math.abs(u) ** 3 + 0.014 * Math.max(0, s - 0.75) * 4 * (1 - Math.abs(u) * 0.3); return [u * wide, 0.055 + s * 0.13 + (s > 0.8 ? (1 - Math.abs(u)) * 0.014 : 0), lift]; };
      for (const back2 of [false, true]) for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) for (const [p, q] of back2 ? [[0, 0], [1, 1], [0, 1], [0, 0], [1, 0], [1, 1]] : [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) pan.push(...at(r + p, c + q));
      const shape = shapeOf(pan, new Array(pan.length).fill(0), new Array((pan.length / 3) * 2).fill(0));
      shape.computeVertexNormals();
      pile.put(k.iron, shape, hung, [0, Math.atan2(x, z), 0]);
    }
    if (i === 3) for (const e of [-1, 1]) { pile.put(k.iron, limb([[0, 0.3, 0], [-z * e * 0.02, 0.22, x * e * 0.02], [-z * e * 0.018, 0.12, x * e * 0.018], [-z * e * 0.005, 0.055, x * e * 0.005]], 0.0042, 10, 6), hung); pile.put(k.iron, turned([[0, 0], [0.009, 0.001], [0.009, 0.004], [0, 0.005]], 10), [hung[0] - z * e * 0.005, hung[1] + 0.045, hung[2] + x * e * 0.005]); }
  }
}

// Soft dark under what stands on a flat place at y: [x, z, half across, half deep, how dark] of each.
export function shadeUnder(group, y, list) {
  const [position, normal, uv] = [[], [], []];
  for (const [x, z, a, b, dark] of list) for (const [u, v] of [[-1, 1], [1, 1], [1, -1], [-1, 1], [1, -1], [-1, -1]]) { position.push(x + u * a, y, z + v * b); normal.push(u, v, dark); uv.push(0, 0); }
  const mesh = new THREE.Mesh(shapeOf(position, normal, uv), new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 at; void main() { at = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 at; void main() { float r = length(at.xy); if (r > 1.0) discard; float k = 1.0 - r; gl_FragColor = vec4(0.0, 0.0, 0.0, at.z * k * k * (3.0 - 2.0 * k)); }',
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  mesh.name = 'tardis-library-hearth-shade';
  mesh.renderOrder = 1;
  group.add(mesh);
}

// All of it, in the mouth 'half' wide and 'high' tall: 'deep' is where the cheeks run from and to.
export function layFire(group, pile, k, { time, lamps, mouth, deep }) {
  const flat = (material, w, h, x, y, z) => pile.put(material, new THREE.PlaneGeometry(w, h), [x, y, z]);
  flat(k.brick, 0.94, 1.08, 0, 0.59, deep.back);
  // The throat, sloped back into the dark over the fire.
  pile.put(k.soot, new THREE.PlaneGeometry(1.4, 0.56), [0, 1.035, 0.33], [Math.PI / 2 + 0.06, 0, 0]);
  const tiles = gathering({ position: 3, normal: 3, uv: 2, tint: 3 });
  for (const side of [-1, 1]) cheek(tiles, pile, k, side, [side * mouth.half, deep.front], [side * deep.half, deep.back], 0.05, 0.98);
  const wood = gathering(WOOD);
  LOGS.forEach((log, i) => addLog(wood, { ...log, sides: LOW ? 14 : i < 3 ? 24 : 14, segs: LOW ? 7 : i < 3 ? 14 : 8 }));
  addBed(wood);
  castBack(pile, k);
  dogs(pile, k);
  basket(wood, pile, k);
  irons(pile, k);
  for (const [name, shape, material] of [['tiles', tiles.shape(), k.tile], ['logs', wood.shape(), k.wood]]) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.name = 'tardis-library-' + name;
    group.add(mesh);
  }
  shadeUnder(group, 0.0512, [[BASKET[0], BASKET[2], 0.27, 0.25, 0.85], [STAND[0], STAND[2], 0.15, 0.15, 0.8], ...[-1, 1].flatMap((s) => [-1, 1].map((e) => [s * 0.27 + e * 0.13, 0.553, 0.045, 0.035, 0.95])), ...[-1, 1].map((s) => [s * 0.27, 0.535, 0.13, 0.05, 0.5]), ...[-1, 1].map((s) => [s * 0.8, 0.63, 0.26, 0.06, 0.7])]);
  const fire = new THREE.Mesh(slices(), flames(time, lamps, unrest()));
  fire.renderOrder = 3;
  fire.name = 'tardis-library-flames';
  group.add(fire);
  if (!LOW) { const up = sparks(time); up.renderOrder = 4; up.name = 'tardis-library-sparks'; group.add(up); }
}

// The light now: three lamps that each leap and duck by themselves, and all of them together as the
// fire draws. Whatever is lit by it, and the flames, read the same numbers.
export function flicker(t, lamps) {
  const wander = (a, seed) => (Math.sin(t * a + seed) + Math.sin(t * a * 1.71 + seed * 2.3) * 0.7 + Math.sin(t * a * 3.13 + seed * 4.1) * 0.45) / 2.15;
  const slow = 0.5 + 0.5 * wander(0.83, 1.3);
  const quick = 0.5 + 0.5 * wander(5.1, 4.4);
  const power = 0.74 + 0.26 * slow + 0.2 * quick;
  lamps.now.value.set(0.05 * wander(3.1, 0.4), 0.05 * wander(4.3, 2.2), 0.025 * wander(2.7, 5.0), 1.5 * power);
  lamps.each.value.set(...[0, 1, 2].map((i) => 0.333 * (1 + 0.4 * wander(1.35 + i * 0.23, i * 2.6 + 0.5) + 0.2 * wander(6.1 + i * 0.7, i * 1.9))));
  return { power, slow, quick };
}
