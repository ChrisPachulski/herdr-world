// How the architectural reconfiguration room is lit and joined. Its many small lights, the pods, the sap and
// the roundels, are worked out once, as the room is built, on every corner of every face, with the
// shadows the limbs, floors and walls throw; four great lamps are worked out as it is drawn, each let
// through only where the room lets it. So a hall with some forty lights in it costs no lamp, and
// everything of one finish is drawn at once.
import { THREE } from './kit.js';

export const KEYS = 4;
const NOTHING = new THREE.BufferAttribute(new Uint16Array(3), 1);
const V = THREE.Vector3;
const TAU = Math.PI * 2;

///////////////
// Skins
///////////////

const blank = () => {
  const one = new THREE.DataTexture(new Uint8Array([128, 128, 118, 128]), 1, 1);
  one.needsUpdate = true;
  return one;
};
// A tiled skin from two drawings: `height` in grey (light raised), `tone` in grey how pale it is and,
// where it is given, `shine` how polished. Red and green keep the slope, blue the tone, alpha the shine.
export function skin(size, height, tone, shine = null, steep = 2) {
  const read = (draw) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    draw(pen, size);
    const got = pen.getImageData?.(0, 0, size, size)?.data;
    return got?.length === size * size * 4 ? got : null;
  };
  const [up, pale, gloss] = [read(height), read(tone), shine && read(shine)];
  if (!up || !pale) return blank();
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const [above, below] = [((y + size - 1) % size) * size, ((y + 1) % size) * size];
    for (let x = 0; x < size; x += 1) {
      const at = (y * size + x) * 4;
      const [l, r] = [(x + size - 1) % size, (x + 1) % size];
      out[at] = Math.max(0, Math.min(255, 128 + (up[(y * size + l) * 4] - up[(y * size + r) * 4]) * steep));
      out[at + 1] = Math.max(0, Math.min(255, 128 + (up[(below + x) * 4] - up[(above + x) * 4]) * steep));
      out[at + 2] = pale[at];
      out[at + 3] = gloss ? gloss[at] : 128;
    }
  }
  const texture = new THREE.DataTexture(out, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

///////////////
// Shade
///////////////

// Whether something stands between p and q: `rods` are { a, b, r } round bars, `slabs` { low, high } boxes.
function barred(px, py, pz, qx, qy, qz, rods, slabs) {
  const dx = qx - px || 1e-9, dy = qy - py || 1e-9, dz = qz - pz || 1e-9;
  const [ix, iy, iz] = [1 / dx, 1 / dy, 1 / dz];
  for (let i = 0; i < slabs.length; i += 1) {
    const { low, high } = slabs[i];
    let a = (low[0] - px) * ix, b = (high[0] - px) * ix;
    let from = a < b ? a : b, to = a < b ? b : a;
    a = (low[1] - py) * iy; b = (high[1] - py) * iy;
    if (a > b) { const c = a; a = b; b = c; }
    if (a > from) from = a;
    if (b < to) to = b;
    a = (low[2] - pz) * iz; b = (high[2] - pz) * iz;
    if (a > b) { const c = a; a = b; b = c; }
    if (a > from) from = a;
    if (b < to) to = b;
    if (from < 0.002) from = 0.002;
    if (to > 0.998) to = 0.998;
    if (from < to) return true;
  }
  const dd = dx * dx + dy * dy + dz * dz;
  for (let i = 0; i < rods.length; i += 1) {
    const { ax, ay, az, ux, uy, uz, uu, rr } = rods[i];
    const wx = px - ax, wy = py - ay, wz = pz - az;
    const du = dx * ux + dy * uy + dz * uz;
    const dw = dx * wx + dy * wy + dz * wz;
    const uw = ux * wx + uy * wy + uz * wz;
    const den = dd * uu - du * du;
    let s = den > 1e-9 ? (du * uw - uu * dw) / den : 0;
    s = s < 0 ? 0 : s > 1 ? 1 : s;
    let t = (du * s + uw) / uu;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    s = (du * t - dw) / dd;
    if (s < 0.03 || s > 0.985) continue;            // what the face itself lies on does not shade it
    const x = wx + dx * s - ux * t, y = wy + dy * s - uy * t, z = wz + dz * s - uz * t;
    if (x * x + y * y + z * z < rr) return true;
  }
  return false;
}
export const bar = (a, b, r) => {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  return { ax: a[0], ay: a[1], az: a[2], ux, uy, uz, uu: ux * ux + uy * uy + uz * uz || 1e-6, rr: r * r };
};

// How many metres a shape's own uv, 0 to 1, spans each way at a size, so a skin lies on all shapes at one scale.
function spans(geometry, size) {
  const g = geometry.parameters;
  const s = Math.max(...size);
  if (!g || geometry.userData.metres) return null;
  if (geometry.type === 'TubeGeometry') return [g.path.getLength() * s, TAU * g.radius * s];
  if (geometry.type === 'TorusGeometry') return [g.arc * g.radius * s, TAU * g.tube * s];
  if (geometry.type === 'CylinderGeometry') return [TAU * Math.max(g.radiusTop, g.radiusBottom) * s, g.height * size[1]];
  if (geometry.type === 'SphereGeometry' || geometry.type === 'IcosahedronGeometry') return [TAU * g.radius * s, Math.PI * g.radius * s];
  if (geometry.type === 'LatheGeometry') return [TAU * Math.max(...g.points.map((p) => p.x)) * 0.8 * s, g.points.slice(1).reduce((sum, p, i) => sum + p.distanceTo(g.points[i]), 0) * s];
  if (geometry.type === 'PlaneGeometry') return [g.width * s, g.height * s];
  return null;
}

///////////////
// The finishes
///////////////

const VERTEX = `
  attribute vec3 tint; attribute vec4 make; attribute vec3 soft; attribute vec3 whence; attribute vec4 let_; attribute vec2 more;
  uniform mat4 toRoom;
  #ifdef SLIDES
  uniform vec3 slide[16];
  #endif
  varying vec3 vAt; varying vec3 vN; varying vec2 vPer; varying vec3 vTint; varying vec4 vMake; varying vec3 vSoft; varying vec3 vWhence; varying vec4 vLet; varying vec2 vMore;
  void main() {
    vec3 p = position;
    #ifdef SLIDES
    p += slide[int(more.x + 0.5)];
    #endif
    mat4 place = toRoom * modelMatrix;
    vAt = (place * vec4(p, 1.0)).xyz;
    vN = mat3(place) * normal;
    vPer = uv; vTint = tint; vMake = make; vSoft = soft; vWhence = whence; vLet = let_; vMore = more;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const FRAGMENT = `
  uniform mat4 toRoom;
  uniform vec3 keyAt[${KEYS}]; uniform vec3 keyTint[${KEYS}]; uniform float keyReach[${KEYS}];
  uniform vec3 sky; uniform vec3 bounce; uniform float time; uniform float breath;
  uniform float relief; uniform float per; uniform vec2 drawnOver;
  varying vec3 vAt; varying vec3 vN; varying vec2 vPer; varying vec3 vTint; varying vec4 vMake; varying vec3 vSoft; varying vec3 vWhence; varying vec4 vLet; varying vec2 vMore;
  #ifdef SKIN
  uniform sampler2D skin;
  #endif
  #ifdef AGED
  uniform vec3 aged;
  #endif
  #ifdef GROWN
  uniform sampler2D wear; uniform sampler2D slope_; uniform float worn; uniform float leant;
  #endif
  #ifdef MAP
  uniform sampler2D map;
  #endif
  #ifdef GLOWMAP
  uniform sampler2D glowmap;
  #endif
  #ifdef LAID
  uniform sampler2D laid; uniform sampler2D laidKeys; uniform vec4 laidOver;
  #endif
  #ifdef MIRROR
  uniform vec4 podAt[PODS]; uniform vec3 podTint[PODS];
  #endif
  ${'float pulse(float run, float t) { float a = fract(run * 0.42 - t * 0.2); float b = fract(run * 0.27 - t * 0.29 + 0.4); return pow(a, 6.0) * smoothstep(1.0, 0.9, a) * 1.5 + pow(b, 11.0) * smoothstep(1.0, 0.93, b) * 1.2; }'}
  float dot2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dot2(i), dot2(i + vec2(1.0, 0.0)), f.x), mix(dot2(i + vec2(0.0, 1.0)), dot2(i + 1.0), f.x), f.y); }
  void main() {
    vec3 n0 = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 n = n0;
    vec3 base = vTint;
    float rough = vMake.x, metal = vMake.y, shade = vMake.w, cavity = 0.5;
    vec3 soft = vSoft; vec3 whence = vWhence; vec4 open = vLet;
    #ifdef LAID
      vec2 spot = (vAt.xz - laidOver.xy) / laidOver.zw;
      vec4 lay = texture2D(laid, spot);
      soft = lay.rgb * lay.rgb * 3.0; shade *= lay.a; whence = vec3(0.0, 0.6, 0.0);
      open = texture2D(laidKeys, spot);
    #endif
    #ifdef MAP
      vec4 drawn = texture2D(map, vPer * drawnOver);
      base *= drawn.rgb;
    #endif
    #ifdef SKIN
      vec4 t = texture2D(skin, vPer * per);
      #ifdef PLAIN
      float broad = cloud(vPer * 1.7);
      #else
      float broad = 0.6 * cloud(vPer * 1.7) + 0.4 * cloud(vPer * 5.3 + 7.0);
      #endif
      cavity = t.b;
      base *= (0.3 + 1.45 * t.b) * (0.62 + 0.8 * broad);
      rough = clamp(rough + (0.5 - t.a) * 0.7 + (0.46 - broad) * 0.25, 0.06, 1.0);
      #ifdef AGED
        float old = smoothstep(0.5, 0.78, 0.55 * cloud(vPer * 0.9 + 3.1) + 0.27 * cloud(vPer * 3.7) + 0.2 * broad) * smoothstep(0.75, 0.3, cavity);
        base = mix(base, aged * (0.5 + cavity), 0.75 * old);
        metal *= 1.0 - 0.7 * old; rough = mix(rough, 0.8, old);
      #endif
      #ifndef PLAIN
        vec3 px = dFdx(vAt), py = dFdy(vAt);
        vec2 ux = dFdx(vPer), uy = dFdy(vPer);
        vec3 qx = cross(py, n0), qy = cross(n0, px);
        vec3 along = qx * ux.x + qy * uy.x, across = qx * ux.y + qy * uy.y;
        float even = inversesqrt(max(dot(along, along), dot(across, across)) + 1e-14);
        vec2 slope = (t.xy * 2.0 - 1.0) * relief;
        n = normalize(n0 + (along * slope.x + across * slope.y) * even);
      #endif
    #endif
    #ifdef GROWN
      // The corridors' own coral: bone pitted with pores great and small, the grime of centuries down in them, the
      // same again three times finer between, and long stains and pale worn places that no seam runs through.
      const vec3 clean = vec3(0.5, 1.0, 0.0);
      vec3 marks = mix(clean, texture2D(wear, vPer * per).rgb, worn), small = mix(clean, texture2D(wear, vPer * per * 3.0 + 0.31).rgb, worn);
      float broad = 0.6 * cloud(vec2(vAt.x + vAt.z * 0.7, vAt.y * 0.6) * 1.9) + 0.4 * cloud(vec2(vAt.z - vAt.x * 0.6, vAt.y) * 5.1);
      cavity = 0.1 + 0.5 * marks.g;
      base *= (0.5 + 1.0 * marks.r) * (0.84 + 0.32 * small.r) * (0.6 + 0.8 * broad);
      base = mix(base, base * vec3(0.6, 0.44, 0.28), marks.b * 0.75);
      base = mix(base * vec3(0.5, 0.37, 0.25), base, marks.g * (0.55 + 0.45 * small.g));
      shade *= 0.5 + 0.5 * marks.g;
      rough = clamp(rough + 0.12 * (1.0 - marks.g), 0.06, 1.0);
      #ifndef PLAIN
        vec3 px = dFdx(vAt), py = dFdy(vAt);
        vec2 ux = dFdx(vPer), uy = dFdy(vPer);
        vec3 qx = cross(py, n0), qy = cross(n0, px);
        vec3 along = qx * ux.x + qy * uy.x, across = qx * ux.y + qy * uy.y;
        float even = inversesqrt(max(dot(along, along), dot(across, across)) + 1e-14);
        vec2 slope = ((texture2D(slope_, vPer * per).xy * 2.0 - 1.0) * relief + (texture2D(slope_, vPer * per * 3.0 + 0.31).xy * 2.0 - 1.0) * relief * 0.45) * leant;
        n = normalize(n0 + (along * slope.x + across * slope.y) * even);
      #endif
    #endif
    vec3 eye = normalize((toRoom * vec4(cameraPosition, 1.0)).xyz - vAt);
    float sharp = 1.0 - rough;
    float power = exp2(1.5 + 8.5 * sharp);
    vec3 body = base * (1.0 - 0.82 * metal);
    vec3 gloss = mix(vec3(0.045), base, metal);
    float facing = max(dot(n, eye), 0.0);
    vec3 got = mix(bounce, sky, 0.5 + 0.5 * n.y) * shade * (body + gloss * 0.35 * metal);
    // The many small lights, baked, leaning with the relief.
    float lean = clamp(1.0 + 1.5 * dot(whence, n - n0), 0.05, 2.6);
    got += soft * breath * (body * lean + gloss * metal * 0.3 * lean);
    vec3 from = normalize(whence + eye * 0.001);
    got += soft * breath * gloss * pow(max(dot(n, normalize(from + eye)), 0.0), power) * (0.25 + 3.4 * sharp * sharp) * dot(whence, whence);
    // The great lamps.
    for (int i = 0; i < ${KEYS}; i++) {
      vec3 way = keyAt[i] - vAt;
      float far = length(way);
      way /= max(far, 1e-3);
      float falls = open[i] / (1.0 + 3.0 * (far * far) / (keyReach[i] * keyReach[i]));
      if (falls < 0.004) continue;
      float on = max(dot(n, way), 0.0);
      float glint = pow(max(dot(n, normalize(way + eye)), 0.0), power) * (0.12 + 3.0 * sharp * sharp) * step(0.001, on);
      got += keyTint[i] * falls * (body * on + gloss * glint) * mix(shade, 1.0, 0.45);
    }
    // What polish gives back: the room's own light above and below, the pods hung in it, and the lamp overhead.
    float edge = 0.45 * pow(1.0 - facing, 5.0);
    vec3 give = gloss + (max(vec3(sharp), gloss) - gloss) * edge;
    vec3 back = reflect(-eye, n);
    vec3 seen = mix(bounce * 0.8, sky * 1.6, smoothstep(-0.5, 0.8, back.y));
    #ifdef MIRROR
      for (int i = 0; i < PODS; i++) {
        vec3 way = podAt[i].xyz - vAt;
        float run = dot(way, back);
        if (run < 0.0) continue;
        vec3 off = way - back * run;
        off.y *= 0.8;
        float wide = podAt[i].w * (1.0 + rough * run * 0.9);
        seen += podTint[i] * breath * exp2(-dot(off, off) / (wide * wide) * 2.2) * 1.7 * (podAt[i].w * podAt[i].w) / (wide * wide);
      }
    #endif
    for (int i = 0; i < 2; i++) {
      vec3 way = keyAt[i] - vAt;
      float run = max(dot(way, back), 0.0);
      vec3 off = way - back * run;
      float wide = 0.5 + rough * run * 0.6;
      seen += keyTint[i] * open[i] * exp2(-dot(off, off) / (wide * wide) * 2.0) * 0.3 / (wide * wide + 0.3);
    }
    got += seen * give * (0.25 + 0.75 * sharp) * mix(shade, 1.0, 0.3);
    got += base * vMake.z;
    #ifdef GLOWMAP
      float lines = texture2D(glowmap, vPer * drawnOver).r;
      float run = length(vAt.xz - vec2(TREE_AT));
      got += vec3(0.10, 0.95, 0.66) * lines * (0.16 + 1.5 * pulse(run, time));
    #endif
    #ifdef SAP
      // The sap: it lies deep in the folds between the strands, seen through the cracks, and runs up them.
      float deep = smoothstep(0.62, 0.97, vMore.x + (0.45 - cavity) * 0.5);
      float lit = pulse(vMore.y, time);
      vec3 sap = mix(vec3(0.02, 0.42, 0.30), vec3(0.62, 1.0, 0.72), clamp(lit, 0.0, 1.0));
      got = mix(got, got * 0.35, deep * 0.8);
      got += sap * deep * deep * (0.4 + 0.8 * lit);
      got += vec3(0.02, 0.30, 0.20) * smoothstep(0.2, 0.9, vMore.x) * (0.05 + 0.35 * lit);
    #endif
    gl_FragColor = vec4(got, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// The room's light. `keys` up to four { at, color, power, reach }, `glows` the small ones { at, color, power,
// reach, bare }, `rods` and `slabs` what throws the shadows. pile(parent) collects parts by finish:
// put(style, geometry, at, turn, size), a style being { in: finish, color, rough, metal, glow, ground }.
export function workshop(ctx, { keys, glows, rods, core, slabs, sky, bounce, tree, pods = [], plain }) {
  const time = { value: 0 }, breath = { value: 1 };
  const at = Array.from({ length: KEYS }, (_, k) => new V(...(keys[k]?.at ?? [0, -99, 0])));
  const tints = Array.from({ length: KEYS }, (_, k) => new THREE.Color(keys[k]?.color ?? '#000000').multiplyScalar(keys[k]?.power ?? 0));
  const shared = {
    toRoom: { value: ctx.toRoom }, time, breath,
    keyAt: { value: at }, keyTint: { value: tints }, keyReach: { value: Array.from({ length: KEYS }, (_, k) => keys[k]?.reach ?? 1) },
    sky: { value: new THREE.Color(sky) }, bounce: { value: new THREE.Color(bounce) },
    podAt: { value: pods.map(({ at: p, high }) => new THREE.Vector4(...p, high * 0.34)) },
    podTint: { value: pods.map(({ color }) => new THREE.Color(color)) },
  };
  const small = glows.map(({ at: p, color, power, reach = 2.6, bare = false }) => {
    const c = new THREE.Color(color).multiplyScalar(power);
    return { p, c: [c.r, c.g, c.b], far: reach * reach, bare };
  });
  const lamps = keys.map(({ at: p, reach }) => ({ p, far: (reach * 7) ** 2 }));

  // What reaches a point p on a face looking along n: the small lights' colour, where they come from, and which great lamps.
  const got = { soft: [0, 0, 0], whence: [0, 0, 0], open: [0, 0, 0, 0] };
  const reach = (x, y, z, nx, ny, nz, fine = true) => {
    const { soft, whence, open } = got;
    soft[0] = soft[1] = soft[2] = whence[0] = whence[1] = whence[2] = 0;
    let sum = 0;
    const sx = x + nx * 0.02, sy = y + ny * 0.02, sz = z + nz * 0.02;
    for (let i = 0; i < small.length; i += 1) {
      const { p, c, far, bare } = small[i];
      let dx = p[0] - x, dy = p[1] - y, dz = p[2] - z;
      const dd = dx * dx + dy * dy + dz * dz;
      if (dd > far * 4) continue;
      const d = Math.sqrt(dd);
      dx /= d; dy /= d; dz /= d;
      const on = (dx * nx + dy * ny + dz * nz + 0.22) / 1.22;
      if (on <= 0) continue;
      if (!bare && barred(sx, sy, sz, p[0], p[1], p[2], core, slabs)) continue;
      const fade = 1 - dd / (far * 4);
      const w = (on * fade * fade) / (dd + 0.09);
      soft[0] += c[0] * w; soft[1] += c[1] * w; soft[2] += c[2] * w;
      const heavy = w * (c[0] + c[1] + c[2]);
      whence[0] += dx * heavy; whence[1] += dy * heavy; whence[2] += dz * heavy;
      sum += heavy;
    }
    if (sum > 0) for (let i = 0; i < 3; i += 1) whence[i] /= sum;
    for (let k = 0; k < KEYS; k += 1) {
      open[k] = 0;
      if (!lamps[k]) continue;
      const { p, far } = lamps[k];
      const dx = p[0] - x, dy = p[1] - y, dz = p[2] - z;
      const dd = dx * dx + dy * dy + dz * dz;
      if (dd > far || dx * nx + dy * ny + dz * nz < -0.25 * Math.sqrt(dd)) continue;
      open[k] = barred(sx, sy, sz, p[0], p[1], p[2], fine ? rods : core, slabs) ? 0 : 1;
    }
    return got;
  };

  // One finish: `skin` tiled every `tile` metres, `map` and `glowmap` drawn over the whole of it, `laid` a
  // floor's own light map, `mirror` where the pods are seen in it, `sap` where light runs in its folds.
  const finish = ({ skin: own, tile = 1, relief = 1, map, glowmap, laid, mirror, sap, slides, aged, coral, over = [1, 1], side = THREE.FrontSide }) => {
    const defines = { PODS: Math.max(1, pods.length), TREE_AT: tree.map((v) => v.toFixed(3)).join(', ') };
    if (own) defines.SKIN = 1;
    if (map) defines.MAP = 1;
    if (glowmap) defines.GLOWMAP = 1;
    if (laid) defines.LAID = 1;
    if (mirror && !plain) defines.MIRROR = 1;
    if (sap) defines.SAP = 1;
    if (slides) defines.SLIDES = 1;
    if (aged) defines.AGED = 1;
    if (coral) defines.GROWN = 1;
    if (plain) defines.PLAIN = 1;
    return new THREE.ShaderMaterial({
      defines, side, vertexShader: VERTEX, fragmentShader: FRAGMENT,
      uniforms: {
        ...shared, relief: { value: relief }, per: { value: 1 / tile }, drawnOver: { value: new THREE.Vector2(...over) },
        ...(own ? { skin: { value: own } } : {}), ...(map ? { map: { value: map } } : {}), ...(glowmap ? { glowmap: { value: glowmap } } : {}),
        ...(laid ? { laid: { value: laid.soft }, laidKeys: { value: laid.open }, laidOver: { value: new THREE.Vector4(laid.low[0], laid.low[1], laid.high[0] - laid.low[0], laid.high[1] - laid.low[1]) } } : {}),
        ...(aged ? { aged: { value: new THREE.Color(aged) } } : {}), ...(coral ? { wear: coral.wear, slope_: coral.slope, worn: coral.worn, leant: coral.leant } : {}), ...(slides ? { slide: { value: slides } } : {}),
      },
    });
  };

  // The light on a level floor at height y from low [x, z] to high, as two pictures `cell` metres to the dot.
  // shade(x, z) is how much of the soft light things standing on it leave.
  const layLight = (y, low, high, cell, shade) => {
    const [w, h] = [Math.ceil((high[0] - low[0]) / cell), Math.ceil((high[1] - low[1]) / cell)];
    const soft = new Uint8Array(w * h * 4), open = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
      const x = low[0] + ((i + 0.5) / w) * (high[0] - low[0]);
      const z = low[1] + ((j + 0.5) / h) * (high[1] - low[1]);
      const lit = reach(x, y, z, 0, 1, 0);
      const k = (j * w + i) * 4;
      const kept = shade(x, z);
      for (let c = 0; c < 3; c += 1) soft[k + c] = Math.min(255, Math.sqrt((lit.soft[c] * (0.3 + 0.7 * kept)) / 3) * 255);
      soft[k + 3] = kept * 255;
      for (let c = 0; c < 4; c += 1) open[k + c] = lit.open[c] * 255 * (0.25 + 0.75 * kept);
    }
    const picture = (data) => {
      const texture = new THREE.DataTexture(data, w, h);
      texture.magFilter = texture.minFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      return texture;
    };
    return { soft: picture(soft), open: picture(open), low, high };
  };

  const put = new THREE.Matrix4(), turnBy = new THREE.Matrix3(), whole = new THREE.Matrix4(), dummy = new THREE.Object3D();
  const [p, n] = [new V(), new V()];
  const pile = (parent, within = null) => {
    const heaps = new Map();
    return {
      put(style, geometry, place = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) {
        dummy.position.set(...place);
        dummy.rotation.set(...turn);
        dummy.scale.set(...(typeof size === 'number' ? [size, size, size] : size));
        dummy.updateMatrix();
        put.copy(dummy.matrix);
        if (within) put.premultiply(within);
        turnBy.getNormalMatrix(put);
        if (!heaps.has(style.in)) heaps.set(style.in, { position: [], normal: [], uv: [], tint: [], make: [], more: [], index: [], fine: [] });
        const heap = heaps.get(style.in);
        const { position, normal, uv, more, dim } = geometry.attributes;
        const base = heap.position.length / 3;
        const box = geometry.type === 'BoxGeometry' && geometry.parameters;
        const far = typeof size === 'number' ? [size, size, size] : size;
        const span = uv && style.in.defines.SKIN && !box ? spans(geometry, far) : null;
        style.c ??= new THREE.Color(style.color ?? '#FFFFFF');
        const { c, rough = 0.6, metal = 0, glow = 0, ground } = style;
        for (let i = 0; i < position.count; i += 1) {
          p.fromBufferAttribute(position, i).applyMatrix4(put);
          n.fromBufferAttribute(normal, i).applyMatrix3(turnBy).normalize();
          heap.position.push(p.x, p.y, p.z);
          heap.normal.push(n.x, n.y, n.z);
          let [u, v] = uv ? [uv.getX(i), uv.getY(i)] : [0, 0];
          if (box && style.in.defines.SKIN) {       // a box: each face at its own size, the grain along it
            const f = i >> 2;
            const [w, h, d] = [box.width * far[0], box.height * far[1], box.depth * far[2]];
            const [a, b] = f < 2 ? [d, h] : f < 4 ? [w, d] : [w, h];
            [u, v] = a >= b ? [u * a, v * b + f * 0.17] : [v * b, u * a + f * 0.17];
          } else if (span) [u, v] = [u * span[0], v * span[1]];
          heap.uv.push(u, v);
          const kept = dim ? dim.getX(i) : 1;       // how much light a fold lets in, where the shape says
          heap.tint.push(c.r * kept, c.g * kept, c.b * kept);
          const low = ground === undefined ? 1 : 0.42 + 0.58 * Math.min(1, Math.max(0, (p.y - ground) / 0.45));
          heap.make.push(rough, metal, glow, low * (n.y < -0.5 ? 0.6 : 1));
          heap.more.push(more ? more.getX(i) : style.slot ?? 0, more ? more.getY(i) : 0);
          heap.fine.push(style.fine === true);
        }
        const flip = put.determinant() < 0;
        const count = geometry.index ? geometry.index.count : position.count;
        for (let i = 0; i < count; i += 3) {
          const [a, b, d] = [0, 1, 2].map((k) => base + (geometry.index ? geometry.index.getX(i + k) : i + k));
          const q = heap.position;
          const same = (m, o) => Math.abs(q[m * 3] - q[o * 3]) + Math.abs(q[m * 3 + 1] - q[o * 3 + 1]) + Math.abs(q[m * 3 + 2] - q[o * 3 + 2]) < 1e-6;
          if (same(a, b) || same(b, d) || same(a, d)) continue;       // a lathe's empty corners at its axis
          if (flip) heap.index.push(a, d, b); else heap.index.push(a, b, d);
        }
      },
      done() {
        whole.identity();
        for (let up = parent; up && up !== ctx.room; up = up.parent) {
          up.updateMatrix();
          whole.premultiply(up.matrix);
        }
        turnBy.getNormalMatrix(whole);
        const meshes = [];
        for (const [material, heap] of heaps) {
          const count = heap.position.length / 3;
          const soft = new Float32Array(count * 3), whence = new Float32Array(count * 3), open = new Uint8Array(count * 4);
          if (!material.defines.LAID) for (let i = 0; i < count; i += 1) {
            p.set(heap.position[i * 3], heap.position[i * 3 + 1], heap.position[i * 3 + 2]).applyMatrix4(whole);
            n.set(heap.normal[i * 3], heap.normal[i * 3 + 1], heap.normal[i * 3 + 2]).applyMatrix3(turnBy);
            const lit = reach(p.x, p.y, p.z, n.x, n.y, n.z, heap.fine[i]);
            for (let c = 0; c < 3; c += 1) {
              soft[i * 3 + c] = lit.soft[c];
              whence[i * 3 + c] = lit.whence[c];
            }
            for (let c = 0; c < 4; c += 1) open[i * 4 + c] = lit.open[c] * 255;
          }
          const made = new THREE.BufferGeometry();
          const lay = (name, data, size) => made.setAttribute(name, new THREE.BufferAttribute(data, size));
          lay('position', new Float32Array(heap.position), 3);
          lay('normal', new Float32Array(heap.normal), 3);
          lay('uv', new Float32Array(heap.uv), 2);
          lay('tint', new Float32Array(heap.tint), 3);
          lay('make', new Float32Array(heap.make), 4);
          lay('more', new Float32Array(heap.more), 2);
          lay('soft', soft, 3);
          lay('whence', whence, 3);
          made.setAttribute('let_', new THREE.BufferAttribute(open, 4, true));
          made.setIndex(count > 65535 ? new THREE.BufferAttribute(new Uint32Array(heap.index), 1) : new THREE.BufferAttribute(new Uint16Array(heap.index), 1));
          const mesh = new THREE.Mesh(made, material);
          parent.add(mesh);
          meshes.push(mesh);
        }
        return meshes;
      },
    };
  };
  // What is cast twice, in full for whoever stands by it and spare for the rest of the room, in parts by where it
  // stands. of([x, y, z]) gives the part's piles, { full, spare }: the same thing is laid in both. done() returns
  // near([x, y, z] of the eye), called as one walks. Only the cast that is drawn has any faces, so what is counted
  // is what is drawn; without an eye, and on the lowest graphics, it is the spare one throughout.
  const casts = (parent, { across = 3.0, within = 2.6 } = {}) => {
    const parts = new Map();
    return {
      of(at) {
        const key = at.map((v) => Math.floor(v / across + 0.5)).join();
        if (!parts.has(key)) parts.set(key, plain ? { spare: pile(parent) } : { full: pile(parent), spare: pile(parent) });
        return parts.get(key);
      },
      done() {
        const swaps = [];
        for (const part of parts.values()) {
          const made = Object.entries(part).flatMap(([name, one]) => one.done().map((mesh) => ({ name, mesh, index: mesh.geometry.index })));
          const spots = made.filter(({ name }) => name === 'spare').flatMap(({ mesh }) => { const { array, count } = mesh.geometry.attributes.position; return Array.from({ length: 48 }, (_, i) => Math.floor((i / 48) * count) * 3).map((k) => [array[k], array[k + 1], array[k + 2]]); });
          swaps.push({ made, spots, close: null });
        }
        const near = (eye) => {
          for (const each of swaps) {
            const most = (within + (each.close ? 0.4 : 0)) ** 2;
            const close = !plain && !!eye && each.spots.some((p) => (p[0] - eye[0]) ** 2 + (p[1] - eye[1]) ** 2 + (p[2] - eye[2]) ** 2 < most);
            if (close === each.close) continue;
            each.close = close;
            for (const { name, mesh, index } of each.made) { mesh.visible = (name === 'full') === close; mesh.geometry.setIndex(mesh.visible ? index : NOTHING); }
          }
        };
        near(null);
        return near;
      },
    };
  };
  return { finish, pile, casts, layLight, time, breath, lamps: tints, shared };
}
