// What the glass way (glass.js) and its fountain (glass-fountain.js) are seen by. All light here comes in
// from the space the ship hangs in, live (openspace.js): the picture of it behind everything,
// the same sky by direction for what glass and water bend and metal throws back, and the ways to the sun
// and to the world the ship goes round. Within there are the fountain's heart and the line of light along
// the walk. The slender frame is known here as distances on the glass, so its bars' shadows cross the
// floor as the sun goes round, and glass, metal and water hold the whole room in them.
import { THREE } from './kit.js';

// The gallery: "half" out to the glass, a round vault from "spring" up; from z "from" to "to", a rib
// every "bay". The round room beyond it: glass "r" about z "at", "drum" high, a dome on it.
export const WAY = { half: 2.5, spring: 3, bay: 3, bays: 5, from: -2, to: -17 };
export const ROUND = { at: -20, r: 2.5, drum: 4.2, step: (Math.PI * 2) / 9, eye: 1.33 };
export const NECK = { half: 1.55, spring: 2.45 };           // the arch between the two
export const PORTAL = { half: 1.1, spring: 1.8 };           // and the short one in from the door
export const HEART = 3.0;                                   // how high the fountain's heart hangs
export const PATH = { half: 1.74, round: 1.98 };            // the lines of light the walk runs between

const n1 = (v) => (Number.isInteger(v) ? v + '.0' : String(+v.toFixed(5)));

// Random grain for the noise the shaders make, each texel's red its neighbour slice's green.
function grain() {
  const N = 256;
  const base = new Uint8Array(N * N);
  let s = 90210;
  for (let i = 0; i < base.length; i += 1) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    base[i] = (s >> 12) & 255;
  }
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
    const i = (y * N + x) * 4;
    data[i] = base[((y + 239) % N) * N + ((x + 37) % N)];
    data[i + 1] = base[y * N + x];
    data[i + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, N, N);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export const COMMON = `
uniform float time;
uniform float flow;                                    // the fountain's own time, which can stand still or run back
uniform float heart;                                   // how bright its heart is
uniform float gemTurn;
uniform sampler2D grain;
float gNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 rg = textureLod(grain, (i.xy + vec2(37.0, 239.0) * i.z + f.xy + 0.5) / 256.0, 0.0).yx;
  return mix(rg.x, rg.y, f.z);
}
float gHash(float n) { return fract(sin(n * 12.9898 + 78.233) * 43758.5453); }
`;

const LIGHT = COMMON + `
uniform vec3 sunWay;
uniform vec3 sunTint;                                  // black while the world hides it
uniform vec3 bodyWay;
uniform vec3 bodyTint;
uniform samplerCube skyMap;
uniform mat3 skyTurn;
uniform sampler2D skyPic;
uniform mat4 toPic;
uniform float hasPic;
const vec3 G_HEART = vec3(0.0, ${n1(HEART)}, ${n1(ROUND.at)});
const vec3 G_WARM = vec3(1.0, 0.90, 0.76);
const vec3 G_LINE = vec3(1.0, 0.89, 0.72);
vec3 gShown = vec3(0.0);                              // what is seen straight from the picture of space, toned already

// The colours of light drawn apart: 0 red to 1 violet.
vec3 gHue(float x) {
  vec3 c = clamp(1.0 - pow((vec3(x) - vec3(0.20, 0.50, 0.80)) * vec3(3.4, 3.2, 3.6), vec3(2.0)), 0.0, 1.0);
  return c * vec3(1.15, 0.95, 1.25);
}
vec3 gSky(vec3 d, float lod) {
  vec3 c = textureLod(skyMap, skyTurn * d, lod).rgb;
  return c * 1.2;
}
// Space seen along d, as sharp as the picture behind the glass where d falls on it: laid in gShown, or given back.
vec3 gBehind(vec3 d, vec3 much) {
  vec4 q = toPic * vec4(d, 0.0);
  vec2 uv = q.xy / max(q.w, 1e-4) * 0.5 + 0.5;
  vec2 in2 = min(uv, 1.0 - uv);
  float on = hasPic * step(0.0, q.w) * smoothstep(0.0, 0.05, min(in2.x, in2.y));
  gShown += texture2D(skyPic, clamp(uv, 0.0, 1.0)).rgb * much * on;
  return gSky(d, 0.0) * much * (1.0 - on);
}

// Where a line from o along d meets the glass: how far off, what that is (1 the gallery, 3 the drum,
// 4 the dome) and the point.
struct GHit { float t; vec3 p; int on; };
GHit gTrace(vec3 o, vec3 d) {
  GHit h;
  h.on = 1;
  if (o.z > ${n1(-17.3)}) {
    float dx = abs(d.x) < 1e-4 ? 1e-4 : d.x;
    h.t = max(((dx > 0.0 ? 2.5 : -2.5) - o.x) / dx, 0.0);
    if (o.y + d.y * h.t > 3.0) {
      vec2 a = vec2(o.x, o.y - 3.0);
      float A = max(dot(d.xy, d.xy), 1e-6);
      float B = dot(a, d.xy);
      h.t = (-B + sqrt(max(B * B - A * (dot(a, a) - 6.25), 0.0))) / A;
    }
    h.t = min(h.t, 60.0);
    h.p = o + d * h.t;
    return h;
  }
  vec3 c = o - vec3(0.0, 0.0, -20.0);
  float A = max(dot(d.xz, d.xz), 1e-6);
  float B = dot(c.xz, d.xz);
  h.t = (-B + sqrt(max(B * B - A * (dot(c.xz, c.xz) - 6.25), 0.0))) / A;
  h.on = 3;
  if (o.y + d.y * h.t > 4.2) {
    c.y -= 4.2;
    B = dot(c, d);
    h.t = -B + sqrt(max(B * B - dot(c, c) + 6.25, 0.0));
    h.on = 4;
  }
  h.p = o + d * h.t;
  return h;
}
// How far that point is from the nearest bar of the frame, less than nothing on it.
float gIron(GHit h) {
  if (h.on == 1) {
    float along = -2.0 - h.p.z;
    if (along < -0.02 || along > 15.02) return 9.0;
    return 1.5 - abs(mod(along, 3.0) - 1.5) - 0.013;
  }
  float turn = atan(h.p.x, h.p.z + 20.0);
  float in9 = ${n1(ROUND.step / 2)} - abs(mod(turn, ${n1(ROUND.step)}) - ${n1(ROUND.step / 2)});
  float k = in9 * length(vec2(h.p.x, h.p.z + 20.0)) - 0.011;
  if (h.on == 4) k = min(k, abs(asin(clamp((h.p.y - 4.2) / 2.5, 0.0, 1.0)) - ${n1(ROUND.eye)}) * 2.5 - 0.02);
  return k;
}
// The sun's light where it reaches p, past the frame.
vec3 gSun(vec3 p) {
  if (dot(sunTint, sunTint) < 1e-5) return vec3(0.0);
  GHit h = gTrace(p, sunWay);
  float soft = 0.006 + 0.0075 * h.t;
  return sunTint * smoothstep(-soft, soft, gIron(h) + 0.4 * soft);
}
// How far a point of the floor is from the line of light the walk runs between: from the door out to
// the gallery's sides, along them, in through the arch and round the fountain.
float gSeg(vec2 p, vec2 a, vec2 b) { vec2 w = b - a; return length(p - a - w * clamp(dot(p - a, w) / dot(w, w), 0.0, 1.0)); }
float gPath(vec2 q) {
  vec2 a = vec2(abs(q.x), q.y);
  float k = gSeg(a, vec2(0.90, 0.0), vec2(0.90, -1.75));
  k = min(k, gSeg(a, vec2(0.90, -1.75), vec2(${n1(PATH.half)}, -2.45)));
  k = min(k, gSeg(a, vec2(${n1(PATH.half)}, -2.45), vec2(${n1(PATH.half)}, -16.55)));
  k = min(k, gSeg(a, vec2(${n1(PATH.half)}, -16.55), vec2(1.18, -17.05)));
  k = min(k, gSeg(a, vec2(1.18, -17.05), vec2(1.18, -18.41)));
  return q.y > -18.41 ? k : min(k, abs(length(vec2(q.x, q.y + 20.0)) - ${n1(PATH.round)}));
}
// The same, near enough for a reflection.
float gPathFar(vec2 q) { return q.y > -17.0 ? abs(abs(q.x) - ${n1(PATH.half)}) : abs(length(vec2(q.x, q.y + 20.0)) - ${n1(PATH.round)}); }
// It beats toward the fountain, a brightness that runs along it.
float gBeat(vec2 q) {
  float along = q.y > -18.0 ? -q.y : 18.0 + (3.14159 - abs(atan(q.x, -q.y - 20.0))) * 2.0;
  float run = fract(along / 7.5 - time * 0.16);
  return 0.75 + 2.6 * pow(run, 14.0) * smoothstep(1.0, 0.96, run);
}
// The room as seen from p along d: the frame before what is beyond it ("c"), the lines of light, the heart.
vec3 gRoom(vec3 p, vec3 d, float lod, vec3 c) {
  GHit h = gTrace(p, d);
  float soft = 0.004 + 0.0016 * h.t + 0.012 * lod * h.t;
  float bar = smoothstep(soft, -soft, gIron(h)) * min(1.0, 0.03 / soft) * step(0.0, h.p.y);
  vec3 lit = G_WARM * heart * 0.9 / (1.0 + 0.12 * dot(h.p - G_HEART, h.p - G_HEART));
  c = mix(c, vec3(0.02, 0.021, 0.024) + 0.25 * lit + 0.03 * G_LINE, 0.8 * bar);
  if (d.y < -1e-3 && p.y > 0.0) {
    vec3 q = p - d * (p.y / d.y);
    if (q.z < -0.5 && q.z > -22.4) c += G_LINE * 0.35 * smoothstep(0.012 + soft, 0.002, gPathFar(q.xz)) * min(1.0, 0.010 / soft);
  }
  vec3 to = G_HEART - p;
  float along = dot(to, d);
  if (along > 0.0) {
    float m = length(to - d * along);
    float w = 0.10 + 0.05 * lod * (0.3 + 0.2 * along);
    c += G_WARM * heart * 3.2 * exp(-m * m / (w * w)) * (0.01 / (w * w)) + G_WARM * heart * 0.006 / (0.03 + m * m);
  }
  c += sunTint * pow(max(dot(d, sunWay), 0.0), mix(3000.0, 40.0, min(lod / 6.0, 1.0))) * mix(16.0, 0.6, min(lod / 6.0, 1.0));
  return c;
}
vec3 gAround(vec3 p, vec3 d, float lod) { return gRoom(p, d, lod, gSky(d, lod)); }
// What the cut heart throws about the room: short streaks of drawn-out light that wheel as it turns.
vec3 gFire(vec3 p) {
  vec3 to = p - G_HEART;
  float far = length(to);
  if (far > 5.6) return vec3(0.0);
  to /= far;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    float turn = gemTurn * (i == 0 ? 1.0 : -0.7) + float(i) * 2.1;
    float b = asin(clamp(to.y, -1.0, 1.0));
    float rows = i == 0 ? 15.0 : 26.0;
    float row = floor(b * rows);
    float count = floor(6.0 + rows * 2.6 * cos((row + 0.5) / rows));
    float a = (atan(to.z, to.x) + turn + row * 1.7) / 6.2831853 * count;
    float seed = floor(a) + row * 31.0 + float(i) * 517.0;
    vec2 q = vec2(fract(a), fract(b * rows)) - 0.5 - 0.22 * (vec2(gHash(seed), gHash(seed + 7.0)) - 0.5);
    float here = step(gHash(seed + 3.0), 0.26);
    float lean = (gHash(seed + 5.0) - 0.5) * 1.4;
    q = vec2(q.x + lean * q.y, q.y);
    float size = 0.45 + 0.75 * gHash(seed + 11.0);
    q /= size;
    q.x += q.y * q.y * 0.5;
    float band = smoothstep(0.15, 0.03, abs(q.x)) * exp(-q.y * q.y * 26.0);
    sum += here * band * gHue(clamp(q.x / 0.27 + 0.5, 0.0, 1.0)) * (0.12 + 1.5 * pow(gHash(seed + 9.0), 3.0));
  }
  return sum * heart * 1.2 / (1.0 + 0.10 * far * far) * smoothstep(5.6, 3.2, far);
}
// The light on a surface at p facing n, seen from the way e: "body" its colour, "sheen" how much it
// throws back looked at squarely, "shut" how deep in a hollow it lies.
vec3 gLit(vec3 p, vec3 n, vec3 e, vec3 body, vec3 sheen, float rough, float shut) {
  float sharp = clamp(1.0 - rough, 0.0, 1.0);
  float power = exp2(2.0 + 8.0 * sharp);
  float strong = 0.05 + 1.9 * sharp * sharp;
  float soft1 = 0.015 + 0.11 * smoothstep(0.15, 0.5, sheen.r - sheen.b);   // gold takes the light all over, iron only where it faces it
  float open = 1.0 - 0.8 * clamp(shut, 0.0, 1.0);
  vec3 got = body * (gSky(n, 6.0) * 1.6 + vec3(0.012, 0.014, 0.020));
  float day = dot(n, sunWay);
  if (day > 0.0) got += gSun(p + n * 0.012) * 3.6 * (body * day + sheen * pow(max(dot(n, normalize(sunWay + e)), 0.0), power) * strong);
  float facing = 0.5 + 0.5 * dot(n, bodyWay);
  got += bodyTint * 0.55 * facing * facing * body;
  vec3 way = G_HEART - p;
  float d2 = dot(way, way);
  way /= sqrt(max(d2, 1e-4));
  vec3 lamp = G_WARM * heart * 5.0 / (1.0 + 0.55 * d2);
  got += lamp * ((body + soft1 * sheen) * max((dot(n, way) + 0.25) / 1.25, 0.0) + sheen * pow(max(dot(n, normalize(way + e)), 0.0), power) * strong * step(0.0, dot(n, way)));
  // From the lines of light along the walk, low and to its middle.
  got += body * G_LINE * 0.22 * exp(-max(p.y, 0.0) * 1.6) * (0.55 - 0.45 * n.y);
  // And in the gallery from the nearer of them, and from the thread under the rail on that side, close to.
  float hall = smoothstep(-17.7, -16.8, p.z) * smoothstep(-0.9, -2.1, p.z);
  if (hall > 0.0) {
    float side = p.x < 0.0 ? -1.0 : 1.0, beat = 0.8 + 0.2 * gBeat(p.xz);
    vec3 low = vec3(side * ${n1(PATH.half)}, 0.0, p.z) - p, rail = vec3(side * 2.38, 0.985, p.z) - p;
    float l2 = dot(low, low) + 0.004, r2 = dot(rail, rail) + 0.002;
    vec3 stuff = body + 0.42 * sheen;
    got += hall * beat * G_LINE * stuff * (0.62 / (0.35 + 3.2 * l2) * max((dot(n, low) / sqrt(l2) + 0.3) / 1.3, 0.0) + 0.16 / (0.10 + 9.0 * r2) * max((dot(n, rail) / sqrt(r2) + 0.3) / 1.3, 0.0));
  }
  got += (body + 0.5 * sheen) * gFire(p) * 1.6 * max(dot(n, way), 0.0);
  got += sheen * G_WARM * heart * soft1 * 0.10;
  float graze = pow(1.0 - max(dot(n, e), 0.0), 5.0);
  vec3 back = sheen + (1.0 - sheen) * graze * sharp * sharp;
#ifdef G_PLAIN
  return (got + back * gSky(reflect(-e, n), 1.0 + 5.0 * rough)) * open;
#else
  return (got + back * gAround(p + n * 0.01, reflect(-e, n), 6.0 * rough)) * open;
#endif
}
`;

const VARYINGS = 'varying vec3 vAt;\nvarying vec3 vShip;\nvarying vec3 vOut;\nvarying vec3 vEye;\nvarying vec2 vUvG;\nvarying vec4 vMore;\n';
const vertex = (own, shape) => COMMON + VARYINGS + `uniform mat4 toRoom;
${own}
void main() {
  vec3 at3 = position;
  vec3 out3 = normal;
  vMore = vec4(0.0);
  vUvG = uv;
  vEye = (toRoom * vec4(cameraPosition, 1.0)).xyz;
${shape}
  vec4 at = modelMatrix * vec4(at3, 1.0);
  vShip = at.xyz;
  vAt = (toRoom * at).xyz;
  vOut = mat3(toRoom) * mat3(modelMatrix) * out3;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;

// The light of the way, for one room: lit(material) gives a surface of a MeshStandardMaterial's
// colour, roughness and metal lit by it, seen(...) one drawn wholly by its own few lines (in `shape`,
// and moved by them); "ready" makes all of a room ready to be drawn, a little a frame, and "move" is run by idle.
export function glasslight(ctx) {
  const shared = {
    grain: { value: grain() }, time: { value: 0 }, flow: { value: 40 }, heart: { value: 1 }, gemTurn: { value: 0 },
    sunWay: { value: new THREE.Vector3(-0.78, 0.5, -0.37).normalize() }, sunTint: { value: new THREE.Color('#FFD9A8') },
    bodyWay: { value: new THREE.Vector3(0.5, 0.5, -0.7).normalize() }, bodyTint: { value: new THREE.Color('#8FB6EA') },
    skyMap: { value: null }, skyTurn: { value: new THREE.Matrix3() }, skyPic: { value: null }, toPic: { value: new THREE.Matrix4() }, hasPic: { value: 0 },
    toRoom: { value: ctx.toRoom },
  };
  let told = null;                                     // what the opening on space tells (openspace.js), in the ship's own directions
  const fromRoom = new THREE.Matrix3().setFromMatrix4(ctx.toRoom.clone().invert());
  const intoRoom = new THREE.Matrix3().setFromMatrix4(ctx.toRoom);
  const defines = ctx.plain ? { G_PLAIN: 1 } : {};
  const seen = (main, { uniforms = {}, more = {}, head = '', set = {}, own = '', shape = '' } = {}) => new THREE.ShaderMaterial({
    defines: { ...defines, ...set },
    uniforms: { ...shared, ...uniforms },
    vertexShader: vertex(own, shape),
    fragmentShader: LIGHT + VARYINGS + head + 'void main() {\n' + main + '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n  gl_FragColor.rgb += gShown;\n}',
    ...more,
  });
  return {
    shared,
    fromRoom,
    open(opened) { told = opened; },
    seen,
    // "wear" is what age has done to it: lines that may change tone, rough, metal, n and shut (how
    // deep in a hollow it lies), given "hollow", which the shapes carry in their uv.
    lit(from, { own = '', wear = '', uniforms = {} } = {}) {
      return seen(`
  vec3 tone = tint;
  vec3 n = normalize(vOut) * (gl_FrontFacing ? 1.0 : -1.0);
  float rough = roughness;
  float metal = metalness;
  float shut = 0.0;
  float hollow = vUvG.x;
${wear}
  // Where it turns away within a pixel its gloss is spread as wide as that, or it would glitter.
  vec3 nx = dFdx(n);
  vec3 ny = dFdy(n);
  float spread = min(dot(nx, nx) + dot(ny, ny), 0.35);
  rough = min(sqrt(rough * rough + 1.6 * spread), 1.0);
  vec3 e = normalize(vEye - vAt);
  n = normalize(n + e * min(4.0 * spread, 1.0));         // and it is lit by the way it faces on the whole
  gl_FragColor = vec4(gLit(vAt, n, e, tone * (1.0 - 0.93 * metal), mix(vec3(0.045), tone, metal), rough, shut), 1.0);
`, {
        head: 'uniform vec3 tint;\nuniform float roughness;\nuniform float metalness;\n' + own,
        uniforms: { tint: { value: from.color }, roughness: { value: from.roughness }, metalness: { value: from.metalness }, ...uniforms },
        more: { side: from.side },
      });
    },
    // Nothing of a room on this ship is made ready before it is first looked at, and all this at
    // once would hold the page up. So from the first time anything near its door is drawn its programs are
    // made off the page's thread, then its parts first drawn, four a frame, so that the whole of it stands
    // within half a second, before anyone near has the door open. Until those "holding" is
    // true, and the room is not to be shown.
    ready(room) {
      const state = { holding: false };
      const spark = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
      spark.name = 'glass-way-spark';
      spark.frustumCulled = false;
      let list = null;
      let since = 0;
      spark.onBeforeRender = (renderer, scene, camera) => {
        if (renderer.getRenderTarget()) return;
        if (!since) {
          since = performance.now();
          state.holding = true;
          const go = () => {
            const all = [];
            room.traverse((o) => { if (o.isMesh || o.isPoints) all.push(o); });
            list = [
              () => renderer.initTexture(shared.grain.value),
              ...[...new Set(all.map((o) => o.material))].map((one) => () => renderer.properties.get(one).currentProgram?.getUniforms()),
              () => { for (const o of all) o.visible = false; state.holding = false; },
              ...Array.from({ length: Math.ceil(all.length / 4) }, (_, k) => () => { for (const o of all.slice(k * 4, k * 4 + 4)) o.visible = true; }),
            ];
          };
          renderer.compileAsync(room, camera, scene).then(go, go);
          return;
        }
        if (list?.length) list.shift()();
        else if (list) {
          spark.onBeforeRender = () => {};
          spark.visible = false;
        }
      };
      room.parent?.add(spark);
      return state;
    },
    // Space as it is now, and where the sun and the world stand, in the room's own directions.
    move(t) {
      shared.time.value = t;
      const { light: { sun, sunTint, body, bodyTint }, uniforms } = told;
      shared.skyMap.value = uniforms.spaceRound.value;
      shared.skyPic.value = uniforms.spacePicture.value;
      shared.hasPic.value = uniforms.spacePicture.value ? 1 : 0;
      shared.skyTurn.value.copy(uniforms.spaceTurn.value).multiply(fromRoom);
      shared.sunWay.value.set(sun.x, sun.y, sun.z).applyMatrix3(intoRoom).normalize();
      shared.sunTint.value.copy(sunTint).multiplyScalar(sun.w);
      shared.bodyWay.value.set(body.x, body.y, body.z).applyMatrix3(intoRoom).normalize();
      shared.bodyTint.value.copy(bodyTint).multiplyScalar(body.w);
    },
  };
}
