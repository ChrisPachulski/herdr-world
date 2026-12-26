// The squash court, behind its sonic door (kit.js has the room's coordinates). The door gives on to
// a viewing gallery high in a tall glazed well; the court lies 5 m below it. Two suns stand over the
// glass: the low one throws the great window's bars down the wall the ball is played to, the high one
// lays the roof's panes on the boards. A stair goes down two sides of the well to a lane behind the
// court's glass back wall, the lane to a club room under the corridors, and a second stair from there
// up to the marker's balcony. The ship's coral has rooted in the corner by the wall the ball is played
// to, and climbs past the gallery's end into the roof. The ball plays on by itself.
import { THREE, std, basic, canvasTex, lighting, panel, tiling, vista, heap, scatter, FRONT, FLOOR_UP } from './kit.js';
import { metal, leather, bone } from '../../worn.js';
import { TAU, FACE, roundel } from '../../kit.js';
import { loadProp, placed } from '../../props/props.js';
import { rgb, frontPicture, sidePicture, plainPicture, tallyPicture, redPicture, tinPicture, leafPicture, stringsPicture, towelPicture, bumpPicture, honoursPicture, armsPicture, bannerPicture, matPicture, houndPicture, longPicture, mottoPicture, ballsPicture, labelsPicture, boardPicture, numeralPicture, farPicture, photoPicture, rulesPicture, noticePicture, deepPicture, rugPicture, planPicture, scarfPicture, castOn } from './squash-pictures.js';
import { plasters, oakPicture, boardsPicture, mapleStrips, maplePicture, brickPicture } from './squash-surfaces.js';
import { racketOf, honours, pictureLamp, radiator, bench, lockerDoor, umbrella, ballBag, holdall, vine, voussoirs, quoins, banner } from './squash-things.js';
import { tufted, pileOf, overcast, fringed } from '../fireside.js';
import { finishes } from '../halls/light.js';
import { CASE, cupsCase } from './squash-cups.js';
import { stock } from '../../books.js';
import { shineOn } from '../../self.js';

// The room's measures, in metres: x across it, y over the door's floor, d in from the door (z = -d).
const GROUND = -5;                                    // the court's floor
const LID = -0.62;                                    // the ceiling wherever a corridor runs over
const MID = -2.75;                                    // the stair's landing, and the marker's balcony
const WELL = { x0: -4.5, x1: 2.5, d0: 0.5, d1: 5.36 }; // where it is open up to the roof, the great window's wall across its end
const LOW = { x0: -5.5, x1: 3.5, d1: 12.5 };          // and what lies below
const FX = 2.42;                                      // the wall the ball is played to, its plaster 8 cm before the ship's own wall
const BX = -4.05;                                     // the glass wall at the court's back
const NEAR = 2.62, FAR = 8.15;                        // its side walls
const STEP = -0.8;                                    // the front of the gallery, down four steps from the door
const HEAD = 1.2, CANT = [-3.24, -4.5, 1.76];         // the wall the stair runs along, and where it turns off to clear the corridors' crossing behind it: from this x to that one, at this d
const ROOF = { ridge: 5.9, eave: 3.9, mid: -1, v0: 0.05, v1: 0.94, bar: 0.5 };
const PITCH = (ROOF.ridge - ROOF.eave) / 3.5;
const TRUSS = [2.17, 3.84];
const WINDOW = { x: -1, half: 2.4, sill: 0.5, spring: 2.5 };
const DRUM = { x: -1.3, d: 19.2, r: 8.25 };             // the ship's round shaft, whose wall comes through at the far end of the club room
const BOW = { x: 0.46, d: -0.6, r: 4.09 };             // the gallery's bowed front
// The stairs, each wide enough for half a metre of clear lane: down along the door's wall from `x`, down the lane, up to the balcony.
const FLIGHT = { x: -1.9, run: 2.5, wide: 1.38 }, LANE = { d: 2.58, run: 2.62, wide: 1.38 }, CLIMB = { x: 2.15, d: 9.6, run: 2.2, wide: 1.34 };
const TURNPOST = LOW.x0 + LANE.wide - 0.03;             // where the first two meet, a post at this x
// How the club room is set out: the cabinet of cups on the drum, the armchair across from it with a rug between, the
// stringer's desk against the far wall of the way under the balcony.
const CUPS = { x: -3.3 }, CHAIR = { x: -3.02, d: 8.78 }, RUG = { x: -3.05, d: 9.84, long: 2.2, wide: 1.0 }, DESK = { d: 8.92, long: 1.16 }, HANG = -3.19;
const TIN = 0.43, SERVE = 1.78, OUT = 3.88, OUTBY = 2.0; // the lines, over the court's floor
const SHORT = -1.25;                                  // the short line across it, at this x
const DOOR = { d0: 5.33, d1: 6.69 };                    // the way through the glass wall
const BALL = 0.026;
// The two suns. This world leans so far that neither sets: each goes round a small circle in the sky, `wide` radians
// from its middle, once in `period` seconds of the clock every sky goes by (a whole number of times a day), and the
// light on the court goes with it, never off the window or the roof.
const SUNS = [{ middle: new THREE.Vector3(-1.4, 0.9, -1).normalize(), wide: 0.13, period: 960 }, { middle: new THREE.Vector3(-0.25, 1, 0.35).normalize(), wide: 0.1, period: 1440 }].map((sun) => ({ ...sun, first: sun.middle.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0).cross(sun.middle).normalize(), sun.wide) }));
const sunAt = ({ first, middle, period }, seconds, out) => out.copy(first).applyAxisAngle(middle, (TAU * (seconds % period)) / period);
const at3 = (x, y, d) => [x, y, -d];

///////////////
// Light through the glass
///////////////

const f = (n) => Number(n).toFixed(4);

// The roof, the great window and the sky beyond them, as the shaders know them: how much of either
// sun reaches a point and in what colour, and what is seen looking out.
const SKY = `
uniform sampler2D leaves;
uniform sampler2D farLand;
uniform float sway;
uniform vec3 sunLow;
uniform vec3 sunHigh;
float grain(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), u = fract(p);
  u = u * u * (3.0 - 2.0 * u);
  return mix(mix(grain(i), grain(i + vec2(1, 0)), u.x), mix(grain(i + vec2(0, 1)), grain(i + vec2(1, 1)), u.x), u.y);
}
float cloud(vec2 p) { return 0.5 * noise(p) + 0.25 * noise(p * 2.1 + 3.0) + 0.13 * noise(p * 4.3 + 7.0) + 0.07 * noise(p * 8.9 + 1.0); }
// How far along d from p the roof is.
float toRoof(vec3 p, vec3 d) {
  float x = p.x - ${f(ROOF.mid)};
  float a = d.y + ${f(PITCH)} * d.x, b = d.y - ${f(PITCH)} * d.x;
  float ta = a > 1e-4 ? (${f(ROOF.ridge)} - p.y - ${f(PITCH)} * x) / a : 1e4;
  float tb = b > 1e-4 ? (${f(ROOF.ridge)} - p.y + ${f(PITCH)} * x) / b : 1e4;
  return min(ta, tb);
}
// 1 between bars that stand every so far apart, wide half across, and 0 on them; soft by e.
float bars(float v, float every, float wide, float e) { return smoothstep(wide - e, wide + e, abs(fract(v / every + 0.5) - 0.5) * every); }
float pane(vec3 q, float e) {
  float v = abs(q.x - ${f(ROOF.mid)});
  float on = smoothstep(-e, e, v - ${f(ROOF.v0 * 3.5)}) * smoothstep(-e, e, ${f(ROOF.v1 * 3.5)} - v) * smoothstep(-e, e, -q.z - 0.58) * smoothstep(-e, e, 5.28 + q.z);
  for (int k = 0; k < 2; k++) on *= smoothstep(0.045 - e, 0.05 + e, abs(-q.z - (${f(TRUSS[0])} + 1.67 * float(k))));
  return on * bars(-q.z, ${f(ROOF.bar)}, 0.014, e) * smoothstep(0.02 - e, 0.024 + e, abs(v - ${f(((ROOF.v0 + ROOF.v1) / 2) * 3.5)}));
}
// The great window: a grid below its spring, a fan of rays and rings above it.
float casement(vec2 q, float e) {
  vec2 p = q - vec2(${f(WINDOW.x)}, ${f(WINDOW.spring)});
  if (p.y < 0.0) return smoothstep(-e, e, ${f(WINDOW.half)} - abs(p.x)) * smoothstep(-e, e, q.y - ${f(WINDOW.sill)}) * bars(p.x, 0.8, 0.03, e) * bars(p.y, 1.0, 0.024, e);
  float r = length(p);
  float on = smoothstep(-e, e, ${f(WINDOW.half)} - r) * smoothstep(0.022 - e, 0.026 + e, p.y) * bars(r, 0.8, 0.028, e);
  if (r > 0.8) on *= smoothstep(0.013 - e, 0.016 + e, abs(fract(atan(p.y, p.x) / 0.5236 + 0.5) - 0.5) * 0.5236 * r);
  return on;
}
// Its coloured glass: an amber heart, and a border of teal, rose and gold by turns.
vec3 stain(vec2 q) {
  vec2 p = q - vec2(${f(WINDOW.x)}, ${f(WINDOW.spring)});
  float r = length(p);
  if (p.y < 0.0) return vec3(1.0);
  if (r < 0.8) return mix(vec3(1.0, 0.86, 0.5), vec3(1.0, 0.5, 0.14), smoothstep(0.2, 0.75, r));
  if (r < 1.6) return vec3(1.0);
  float k = mod(floor(atan(p.y, p.x) / 0.5236), 3.0);
  return k < 0.5 ? vec3(0.36, 0.92, 0.78) : k < 1.5 ? vec3(1.0, 0.8, 0.42) : vec3(1.0, 0.42, 0.36);
}
vec4 bough(vec2 at, float blur) {
  vec2 uv = at / 7.0 + vec2(0.62, 0.84);
  uv += 0.0035 * vec2(sin(sway * 1.1 + uv.y * 17.0), cos(sway * 0.8 + uv.x * 21.0)) + 0.004 * sin(sway * 0.37);
  return texture2D(leaves, uv, blur);
}
vec2 overRoof(vec3 q, vec3 d) { return q.xz + d.xz / max(d.y, 0.12) * 1.2; }
// The low sun, through the window or over it through the roof.
vec3 lowSun(vec3 p) {
  vec3 s = sunLow;
  if (p.z < -5.35) return vec3(0.0);
  float tw = (-5.36 - p.z) / s.z, tr = toRoof(p, s), tl = p.x > -4.5 ? (-4.5 - p.x) / s.x : 0.0;
  if (tl < min(tw, tr)) return vec3(0.0);
  if (tw < tr) {
    vec3 q = p + s * tw;
    float on = casement(q.xy, 0.005 + 0.0062 * tw);
    if (on < 0.001) return vec3(0.0);
    return stain(q.xy) * on * (1.0 - 0.8 * smoothstep(0.3, 1.5, tw) * bough(q.xy * 1.15 + vec2(-0.4, 0.2), 1.2).a);
  }
  vec3 q = p + s * tr;
  return vec3(pane(q, 0.004 + 0.0046 * tr));
}
// The high one, through the roof alone: the lid and the gallery stand in its way.
vec3 highSun(vec3 p) {
  vec3 s = sunHigh;
  if (p.z < -5.36 && p.y + s.y * (-5.36 - p.z) / s.z > ${f(LID)}) return vec3(0.0);
  float tr = toRoof(p, s);
  if (p.x < -4.5 || (-4.5 - p.x) / s.x < tr || (-0.5 - p.z) / s.z < tr) return vec3(0.0);
  float shut = 1.0;
  if (p.y < -1.1) {
    vec3 g = p + s * (-0.95 - p.y) / s.y;
    float d = -g.z, r = length(vec2(g.x - ${f(BOW.x)}, d - ${f(BOW.d)}));
    if (g.x > ${f(FLIGHT.x)}) shut = smoothstep(-0.03, 0.03, d > 2.4 ? r - ${f(BOW.r)} : -1.0); else shut = smoothstep(-0.03, 0.03, d - ${f(LANE.d)});
  }
  if (shut < 0.001) return vec3(0.0);
  vec3 q = p + s * tr;
  return vec3(shut * pane(q, 0.004 + 0.0046 * tr) * (1.0 - 0.9 * smoothstep(0.5, 1.7, tr) * bough(overRoof(q, s), 1.6).a));
}
vec3 skyTo(vec3 d) {
  vec2 q = d.xz / (max(d.y, 0.0) + 0.16);
  vec3 air = mix(vec3(1.0, 0.36, 0.07), vec3(0.62, 0.135, 0.02), smoothstep(0.0, 0.32, d.y));
  air = mix(air, vec3(0.17, 0.028, 0.01), smoothstep(0.3, 0.95, d.y));
  float n = cloud(q * 1.15 + sway * 0.006);
  float lit = cloud(q * 1.15 + sway * 0.006 + vec2(-0.32, 0.26));
  vec3 puff = mix(vec3(0.24, 0.05, 0.035), vec3(1.1, 0.46, 0.14), clamp(0.5 + 2.6 * (n - lit), 0.0, 1.0));
  air = mix(air, puff, smoothstep(0.38, 0.62, n) * 0.9 * smoothstep(-0.02, 0.16, d.y));
  float a = max(dot(d, sunLow), 0.0), b = max(dot(d, sunHigh), 0.0);
  air += vec3(1.3, 0.55, 0.14) * pow(a, 14.0) * 0.7 + vec3(30.0, 22.0, 12.0) * smoothstep(0.9982, 0.9988, a);
  return air + vec3(1.0, 0.4, 0.12) * pow(b, 60.0) + vec3(14.0, 6.0, 2.4) * smoothstep(0.9992, 0.9996, b);
}
// Up through the roof at q: the sky, and the boughs before it.
vec3 through(vec3 q, vec3 d, float blur) {
  vec4 leaf = bough(overRoof(q, d), blur);
  return mix(skyTo(d), leaf.rgb * leaf.rgb * vec3(0.5, 0.3, 0.2), min(1.0, leaf.a * 1.1));
}
// Out of the window at q: the sky, the mountains and the city, and the near trees sliding before them.
vec3 beyond(vec3 q, vec3 d, float blur) {
  vec2 to = d.xy / max(-d.z, 0.05);
  vec3 seen = skyTo(d);
  vec2 a = vec2((to.x + 0.36) / 3.6 + 0.5, 0.5 + (to.y + 0.32) / 1.8);
  vec4 land = a.y < 0.5 ? vec4(0.09, 0.012, 0.006, 1.0) : a.y < 0.995 ? texture2D(farLand, a, blur) : vec4(0.0);
  seen = mix(seen, land.rgb * vec3(1.05, 0.95, 0.9), land.a);
  vec2 n = q.xy + to * 9.0;
  vec2 b = vec2(n.x / 26.0 + 0.55, (n.y + 3.9) / 13.0);
  b.x += 0.0006 * sin(sway * 0.9 + b.y * 60.0) * smoothstep(0.2, 0.5, b.y);
  if (b.y < 0.487) { vec4 near = b.y < 0.01 ? vec4(0.04, 0.006, 0.004, 1.0) : texture2D(farLand, b, blur); seen = mix(seen, near.rgb * 0.75, near.a); }
  return seen;
}
`;

// What stands between a point and a sun: each sun has drawn the room's own parts once, as far as it sees
// them (sunShades), and this looks a point up in that. The further off what shades it, the softer.
const SHADES = (plain) => `
uniform highp sampler2D shadeLow;
uniform highp sampler2D shadeHigh;
uniform mat4 toLow;
uniform mat4 toHigh;
uniform vec3 spanLow;
uniform vec3 spanHigh;
float past(highp sampler2D seen, vec3 q, vec3 span) {
  if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return 1.0;
  float z = q.z - 0.011 / span.z;
  float turn = 6.2832 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
  ${plain ? 'float r = 0.02;' : `float sum = 0.0, n = 0.0;
  for (int k = 0; k < 7; k++) {
    float a = turn + float(k) * 2.4;
    float d = texture2D(seen, q.xy + vec2(cos(a), sin(a)) * 0.052 * sqrt((float(k) + 0.5) / 7.0) / span.xy).r;
    if (d < z) { sum += d; n += 1.0; }
  }
  if (n < 0.5) return 1.0;
  float r = clamp((z - sum / n) * span.z * 0.0062, 0.0085, 0.052);`}
  float lit = 0.0;
  for (int k = 0; k < ${plain ? 5 : 20}; k++) {
    float a = turn + float(k) * 2.4;
    lit += step(z, texture2D(seen, q.xy + vec2(cos(a), sin(a)) * r * sqrt((float(k) + 0.5) / ${plain ? '5.0' : '20.0'}) / span.xy).r);
  }
  return lit / ${plain ? '5.0' : '20.0'};
}
// Four looks at the low sun's, for what is only seen mirrored.
float roughly(vec3 p) {
  vec3 q = (toLow * vec4(p, 1.0)).xyz;
  float lit = 0.0;
  for (int k = 0; k < 4; k++) lit += step(q.z - 0.02 / spanLow.z, texture2D(shadeLow, q.xy + vec2(k < 2 ? -0.035 : 0.035, k == 0 || k == 3 ? -0.035 : 0.035) / spanLow.xy).r);
  return lit * 0.25;
}
float pastLow(vec3 p) { return past(shadeLow, (toLow * vec4(p, 1.0)).xyz, spanLow); }
float pastHigh(vec3 p) { return past(shadeHigh, (toHigh * vec4(p, 1.0)).xyz, spanHigh); }
`;

// The two suns' pictures of what stands in their way: drawn the first time the room is, and one of them again
// whenever its sun has gone far enough round to shift a shade by a few millimetres.
const STEP_ON = 0.0007;
const HALVED = new THREE.Matrix4().makeScale(0.5, 0.5, 0.5);
function sunShades(room, size) {
  const uniforms = {}, eyes = [];
  [['Low', SUNS[0], 5.5], ['High', SUNS[1], FAR]].forEach(([name, sun, d1]) => {
    const eye = new THREE.OrthographicCamera(), way = sunAt(sun, 0, new THREE.Vector3());
    const corners = [WELL.x0, WELL.x1].flatMap((x) => [GROUND, ROOF.ridge].flatMap((y) => [0.5, d1].map((d) => new THREE.Vector3(x, y, -d))));
    const target = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType) });
    const to = uniforms['to' + name] = { value: new THREE.Matrix4() }, span = uniforms['span' + name] = { value: new THREE.Vector3(1, 1, 1) };
    uniforms['shade' + name] = { value: target.depthTexture };
    uniforms['sun' + name] = { value: way };
    const box = new THREE.Box3(), at = new THREE.Vector3();
    // Turned to where its sun is now.
    const aim = () => {
      eye.position.copy(way).multiplyScalar(20);
      eye.lookAt(0, 0, 0);
      eye.updateMatrixWorld(true);
      box.makeEmpty();
      for (const p of corners) box.expandByPoint(at.copy(p).applyMatrix4(eye.matrixWorldInverse));
      Object.assign(eye, { left: box.min.x, right: box.max.x, bottom: box.min.y, top: box.max.y, near: -box.max.z - 1, far: -box.min.z + 0.1 });
      eye.updateProjectionMatrix();
      to.value.makeTranslation(0.5, 0.5, 0.5).multiply(HALVED).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
      span.value.set(eye.right - eye.left, eye.top - eye.bottom, eye.far - eye.near);
    };
    eyes.push({ eye, target, sun, way, aim, drawn: new THREE.Vector3() });
  });
  // The suns set to a time of the clock.
  const turn = (seconds) => { for (const { sun, way } of eyes) sunAt(sun, seconds, way); };
  // Everything solid in the room but `bare`, the walls and floors themselves, which throw nothing on one another.
  const watch = (bare) => {
    const cast = new THREE.Scene(), dark = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const seen = room.children.filter((o) => o.isMesh);
    for (const o of seen) {
      if (!o.material.isMeshStandardMaterial || o.material.transparent || bare.has(o.material)) continue;
      const copy = new THREE.Mesh(o.geometry, dark);
      copy.position.copy(o.position);
      copy.frustumCulled = false;
      cast.add(copy);
    }
    const draw = (renderer) => {
      const first = !eyes[1].drawn.lengthSq(), owed = eyes.filter(({ way, drawn }) => way.distanceToSquared(drawn) > STEP_ON * STEP_ON);
      if (!owed.length) return;
      const before = renderer.getRenderTarget(), [xr, auto, count] = [renderer.xr.enabled, renderer.shadowMap.autoUpdate, renderer.info.autoReset];
      renderer.xr.enabled = renderer.shadowMap.autoUpdate = renderer.info.autoReset = false;
      for (const one of first ? owed : owed.slice(0, 1)) {
        one.drawn.copy(one.way);
        one.aim();
        renderer.setRenderTarget(one.target);
        renderer.state.buffers.depth.setMask(true);
        renderer.clear();
        renderer.render(cast, one.eye);
      }
      renderer.xr.enabled = xr;
      renderer.shadowMap.autoUpdate = auto;
      renderer.info.autoReset = count;
      renderer.setRenderTarget(before);
    };
    seen.forEach((o) => { o.onBeforeRender = draw; });
  };
  return { uniforms, watch, turn };
}

// What a look from p along w meets in the court, for what mirrors it: its walls in their own
// pictures under their own light, the window, the roof, the marker's balcony, the lane.
const SEEN = `
uniform sampler2D frontMap;
uniform sampler2D nearMap;
uniform sampler2D farMap;
vec3 onWall(vec3 q, vec3 n) {
  vec3 got = mix(bounce, sky, 0.5);
  for (int k = 0; k < 6; k++) {
    vec3 to = lampAt[k] - q;
    float d = length(to);
    got += lampTint[k] * max(dot(n, to / d) * 0.8 + 0.2, 0.0) / (1.0 + d * d / (lampReach[k] * lampReach[k]) * 3.0);
  }
  float s = dot(n, sunLow);
  if (s > 0.0) {
    vec3 sun = lowSun(q);
#ifdef SHADED
    if (sun.r > 0.004) sun *= roughly(q + n * 0.012);
#endif
    got += sunTint * SUNLOW * s * sun;
  }
  return got;
}
vec3 seenPast(vec3 p, vec3 w, float blur) {
  float tx = (w.x > 0.0 ? ${f(FX)} - p.x : ${f(BX)} - p.x) / (abs(w.x) < 1e-4 ? 1e-4 : w.x);
  float tz = (w.z > 0.0 ? -${f(NEAR)} - p.z : -${f(FAR)} - p.z) / (abs(w.z) < 1e-4 ? (w.z < 0.0 ? -1e-4 : 1e-4) : w.z);
  float t = min(tx, tz);
  float tl = w.y > 1e-4 ? (${f(LID)} - p.y) / w.y : 1e4;
  if (tl > 0.0 && tl < t && (p + w * tl).z < -5.36) return vec3(0.42, 0.36, 0.27) * onWall(p + w * tl, vec3(0.0, -1.0, 0.0));
  if (w.z < 0.0 && p.z > -5.36) {
    float tw = (-5.36 - p.z) / w.z;
    vec3 q = p + w * tw;
    if (tw < tx && q.y > ${f(LID)} && tw < toRoof(p, w)) return mix(vec3(0.3, 0.2, 0.12), min(beyond(q, w, blur) * stain(q.xy), vec3(4.0)), casement(q.xy, 0.01 + 0.012 * tw));
  }
  float tr = toRoof(p, w);
  vec3 q = p + w * t;
  float soft = blur + t * 0.7;
  if (tx < tz && tr > tx) {
    if (w.x > 0.0) return texture2D(frontMap, vec2((-q.z - 0.5) / 7.35, (q.y + 5.0) / 8.9), soft).rgb * onWall(q, vec3(-1.0, 0.0, 0.0));
    return q.y < -2.6 ? vec3(0.07, 0.055, 0.035) + vec3(0.2, 0.1, 0.03) * exp(-3.0 * pow(q.y + 3.0, 2.0)) : vec3(0.09, 0.05, 0.025);
  }
  if (tr > tz) {
    if (w.z < 0.0) return q.y < ${f(MID)} ? texture2D(farMap, vec2((q.x - ${f(BX)}) / ${f(FX - BX)}, (q.y + 5.0) / ${f(MID - GROUND)}), soft).rgb * onWall(q, vec3(0.0, 0.0, 1.0)) : vec3(0.3, 0.16, 0.06);
    if (q.y < -1.08) return texture2D(nearMap, vec2((${f(FX)} - q.x) / ${f(FX - BX)}, (q.y + 5.0) / 3.92), soft).rgb * onWall(q, vec3(0.0, 0.0, -1.0));
    float up = (-0.5 - p.z) / w.z;
    if (up < tr) return vec3(0.12, 0.055, 0.022);
  }
  return mix(vec3(0.09, 0.05, 0.026), min(through(p + w * tr, w, blur + 1.0), vec3(4.0)), pane(p + w * tr, 0.01 + 0.012 * tr));
}
// The same with the gallery in the way: its underside from below, and from beside it its edge and its balusters.
vec3 seenIn(vec3 p, vec3 w, float blur) {
  vec2 o = vec2(p.x - ${f(BOW.x)}, -p.z - ${f(BOW.d)}), v = vec2(w.x, -w.z);
  float a = max(dot(v, v), 1e-5), b = dot(o, v), c = dot(o, o) - ${f(BOW.r * BOW.r)}, under = 0.0, veil = 0.0;
  vec3 wood = vec3(0.0);
  if (w.y > 1e-3 && p.y < ${f(STEP - 0.27)}) {
    float up = (${f(STEP - 0.27)} - p.y) / w.y;
    vec3 g = p + w * up;
    float in1 = ${f(BOW.r)} - length(vec2(g.x - ${f(BOW.x)}, -g.z - ${f(BOW.d)})), e = 0.012 + 0.012 * up;
    under = smoothstep(-e, e, in1) * smoothstep(-e, e, g.x - ${f(FLIGHT.x)}) * step(g.z, -${f(NEAR)});
    wood = vec3(0.05, 0.021, 0.01) * (0.55 + 0.9 * bars(g.x, 0.42, 0.045, 0.02 + e));
    for (int k = 0; k < 2; k++) { float r = length(g.xz - vec2(-0.42 + 1.44 * float(k), -3.13)); wood += vec3(2.4, 1.35, 0.5) * smoothstep(0.1 + e, 0.1 - e, r) + vec3(0.3, 0.13, 0.04) * exp(-r * r * 14.0); }
  }
  if (under > 0.99) return wood;
  float d = b * b - a * c;
  if (b < 0.0 && c > 0.0 && d > 0.0) {
    float far = (-b - sqrt(d)) / a, y = p.y + w.y * far;
    vec3 g = p + w * far;
    if (g.x > ${f(FLIGHT.x)} && g.x < ${f(FX)}) {
      float e = 0.012 + 0.012 * far, rim = smoothstep(${f(STEP - 0.27)} - e, ${f(STEP - 0.27)} + e, y) * smoothstep(${f(STEP + 0.05)} + e, ${f(STEP + 0.05)} - e, y);
      float rail = smoothstep(${f(STEP + 0.93)} - e, ${f(STEP + 0.93)} + e, y) * smoothstep(${f(STEP + 1.0)} + e, ${f(STEP + 1.0)} - e, y);
      veil = max(max(rim, rail), step(${f(STEP)}, y) * step(y, ${f(STEP + 0.95)}) * 0.32);
    }
  }
  return mix(mix(seenPast(p, w, blur), vec3(0.17, 0.07, 0.028), veil), wood, under);
}
`;
const SUN = '#FFB874';

///////////////
// Parts
///////////////

// How many sides a round part of radius r needs for no point of it to stray more than `off` metres
// from the true round: a fine wire six, a lamp's shade thirty.
const NEARBY = 0.0011, HIGH_UP = 0.005;
const sidesOf = (r, off = NEARBY, most = 40) => Math.max(r > 0.0135 && off <= NEARBY ? 8 : 5, Math.min(most, Math.round(Math.PI * Math.sqrt(Math.abs(r) / (2 * off)))));
const hoop = (r, t, arc = TAU, off = NEARBY) => new THREE.TorusGeometry(r, t, Math.max(4, sidesOf(t, off) - 1), Math.max(8, Math.round((sidesOf(r, off) * arc) / TAU)), arc);
// A shape without its faces that have no size, such as a lathe leaves at a pole.
function tidy(shape) {
  const g = shape.index ? shape.toNonIndexed() : shape;
  const p = g.attributes.position.array, keep = [];
  for (let i = 0; i < p.length; i += 9) {
    const [ax, ay, az, bx, by, bz] = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2], p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
    if ((ay * bz - az * by) ** 2 + (az * bx - ax * bz) ** 2 + (ax * by - ay * bx) ** 2 > 1e-16) keep.push(i / 3);
  }
  if (keep.length * 9 === p.length) return g;
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const n = a.itemSize * 3, to = new Float32Array(keep.length * n);
    keep.forEach((v, k) => to.set(a.array.subarray(v * a.itemSize, v * a.itemSize + n), k * n));
    out.setAttribute(name, new THREE.BufferAttribute(to, a.itemSize));
  }
  return out;
}
const globe = (r, off = NEARBY) => new THREE.SphereGeometry(r, sidesOf(r, off), Math.max(5, Math.round(sidesOf(r, off) * 0.6)));

// Shapes put on a heap, in the room's coordinates, or in those of `frame` (a Matrix4); `off` as above:
// what is never come near is made with fewer sides and square edges.
function maker(heaped, frame = null, off = NEARBY) {
  const pile = { put: (m, g, ...how) => heaped.put(m, tidy(g), ...how) };
  const put = frame
    ? (m, g, at, turn = [0, 0, 0], size = [1, 1, 1]) => pile.put(m, (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size)).premultiply(frame)), [0, 0, 0])
    : (m, g, at, turn, size) => pile.put(m, g, at, turn, size);
  // A block with its edges taken off, `b` wide, or left square at 0; uv in metres, the grain along its length.
  const box = (m, w, h, d, at, turn, b = 0) => {
    const half = [w / 2, h / 2, d / 2], pos = [], nor = [], uv = [];
    const s = scatter(at[0] * 7 + at[1] * 13 + at[2] * 3) * 3;
    const cut = off > NEARBY ? 0 : Math.min(b, w * 0.4, h * 0.4, d * 0.4);
    const face = (pts) => {
      const [A, B, C] = pts;
      const n = [(B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])];
      const mid = [0, 1, 2].map((k) => pts.reduce((sum, p) => sum + p[k], 0));
      if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] < 0) { pts.reverse(); n.forEach((v, k) => { n[k] = -v; }); }
      const l = Math.hypot(...n) || 1, a = n.map((v) => Math.abs(v)), k = a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2;
      const [i, j] = k === 0 ? [2, 1] : k === 1 ? [0, 2] : [0, 1];
      const flip = half[i] > half[j];                 // the picture's grain runs up it
      for (const q of pts.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
        pos.push(...pts[q]);
        nor.push(n[0] / l, n[1] / l, n[2] / l);
        uv.push((flip ? pts[q][j] : pts[q][i]) + s, (flip ? pts[q][i] : pts[q][j]) + s * 1.7);
      }
    };
    // A long thing has its long edges taken off and square ends; a stubby one every edge and corner.
    const order = [0, 1, 2].sort((i, j) => half[j] - half[i]);
    if (cut > 0 && half[order[0]] > half[order[1]] * 2.2) {
      const [a, i, j] = [order[0], order[1], order[2]];
      const ring = [[half[i], half[j] - cut], [half[i] - cut, half[j]], [cut - half[i], half[j]], [-half[i], half[j] - cut], [-half[i], cut - half[j]], [cut - half[i], -half[j]], [half[i] - cut, -half[j]], [half[i], cut - half[j]]];
      const spot = (s1, [p, q]) => { const o = [0, 0, 0]; o[a] = s1 * half[a]; o[i] = p; o[j] = q; return o; };
      ring.forEach((p, k) => { const q = ring[(k + 1) % 8]; face([spot(-1, p), spot(1, p), spot(1, q), spot(-1, q)]); });
      for (const s1 of [-1, 1]) { face([ring[0], ring[1], ring[2], ring[3]].map((p) => spot(s1, p))); face([ring[4], ring[5], ring[6], ring[7]].map((p) => spot(s1, p))); face([ring[3], ring[4], ring[7], ring[0]].map((p) => spot(s1, p))); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      put(m, g, at, turn);
      return;
    }
    const v = (a, sa, sb, sc) => { const o = [0, 0, 0]; const [i, j] = [(a + 1) % 3, (a + 2) % 3]; o[a] = sa * half[a]; o[i] = sb * (half[i] - cut); o[j] = sc * (half[j] - cut); return o; };
    for (let a = 0; a < 3; a += 1) for (const s1 of [-1, 1]) face([v(a, s1, -1, -1), v(a, s1, 1, -1), v(a, s1, 1, 1), v(a, s1, -1, 1)]);
    if (cut > 0) {
      for (let a = 0; a < 3; a += 1) for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) { const b1 = (a + 1) % 3; face([v(a, s1, s2, -1), v(a, s1, s2, 1), v(b1, s2, 1, s1), v(b1, s2, -1, s1)]); }
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) face([v(0, x, y, z), v(1, y, z, x), v(2, z, x, y)]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    put(m, g, at, turn);
  };
  // A turned part, its profile from either end; `inside` for a face that looks in, as a shade's lining.
  const turned = (m, profile, at, turn, most = 40, inside = false) => {
    const sides = sidesOf(Math.max(...profile.map(([r]) => r)), off, most);
    const up = profile[0][1] <= profile[profile.length - 1][1];
    put(m, new THREE.LatheGeometry((up === inside ? [...profile].reverse() : profile).map(([r, y]) => new THREE.Vector2(r, y)), sides), at, turn);
  };
  const bar = (m, a, b, r) => {
    const sides = sidesOf(r, off);
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), way = to.clone().sub(from);
    put(m, new THREE.CylinderGeometry(r, r, way.length(), sides, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())), from.add(to).multiplyScalar(0.5).toArray());
  };
  const bent = (m, points, r, segs = 12, closed = false, sides = sidesOf(r, off)) => put(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), segs, r, sides, closed), [0, 0, 0]);
  // A fielded panel, bevelled up from its frame, facing +z.
  // `foot` and `head` lift its lower and upper edge by so much for each metre across, as a stair's panels lean.
  const fielded = (m, w, h, at, turn, e = 0.045, z = 0.016, foot = 0, head = 0) => {
    const P = [[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], [-w / 2 + e, -h / 2 + e, z], [w / 2 - e, -h / 2 + e, z], [w / 2 - e, h / 2 - e, z], [-w / 2 + e, h / 2 - e, z]];
    P.forEach((p) => { p[1] += p[0] * (p[1] < 0 ? foot : head); });
    const position = [], uv = [], s = scatter(at[0] * 9 + at[1] * 5 + at[2] * 7 + w) * 4;
    for (const [a, b, d, g] of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]]) for (const i of [a, b, d, a, d, g]) {
      position.push(...P[i]);
      uv.push(P[i][0] + s, P[i][1] + s);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    put(m, geo, at, turn);
  };
  // A flat shape of [u, v] points standing in a wall: `to(u, v)` gives each its place, `map(u, v)`
  // its uv, facing `n`; `holes` are outlines cut out of it.
  const cut = (m, points, holes, to, map, n) => {
    const shape = new THREE.Shape(points.map(([u, v]) => new THREE.Vector2(u, v)));
    for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([u, v]) => new THREE.Vector2(u, v))));
    const g = new THREE.ShapeGeometry(shape).toNonIndexed();
    const p = g.attributes.position, uv = g.attributes.uv, normal = g.attributes.normal;
    const spot = [];
    for (let i = 0; i < p.count; i += 1) { const u = p.getX(i), v = p.getY(i); spot.push([to(u, v), map(u, v)]); }
    const [A, B, C] = spot.slice(0, 3).map(([q]) => new THREE.Vector3(...q));
    const wrong = B.clone().sub(A).cross(C.clone().sub(A)).dot(new THREE.Vector3(...n)) < 0;
    for (let i = 0; i < p.count; i += 1) {
      const [q, w] = spot[wrong ? i - (i % 3) + [0, 2, 1][i % 3] : i];
      p.setXYZ(i, ...q);
      uv.setXY(i, ...w);
      normal.setXYZ(i, ...n);
    }
    put(m, g, [0, 0, 0]);
  };
  return { put, box, turned, bar, bent, fielded, cut };
}

// The outline plaster leaves when it comes away in slabs: long lazy edges with a few corners knocked in.
const chipped = (u, v, ru, rv, seed, n = 34) => Array.from({ length: n }, (_, k) => {
  const a = ((k + 0.7 * (scatter(seed + k * 1.9) - 0.5)) / n) * TAU;
  const r = 0.9 + 0.11 * Math.sin(a * 2 + seed) + 0.09 * Math.sin(a * 3 + seed * 1.7) + 0.05 * Math.sin(a * 7 + seed * 2.3) + 0.09 * (scatter(seed + k * 3.7) - 0.5);
  return [u + Math.cos(a) * ru * r, v + Math.sin(a) * rv * r];
});

// A turned baluster `high` tall.
const baluster = (high, k = 1) => [[0.021, 0], [0.021, 0.035], [0.013, 0.055], [0.017, 0.075], [0.022, 0.17], [0.0225, 0.22], [0.0115, 0.44], [0.0195, 0.48], [0.0115, 0.52], [0.0165, 0.82], [0.0135, 0.9], [0.02, 0.925], [0.02, 1]].map(([r, y]) => [r * k, y * high]);
// A ball on a waisted foot, r its radius.
const knob = (r) => [[r * 1.04, 0], [r * 1.08, r * 0.14], [r * 0.7, r * 0.34], [r * 0.5, r * 0.52], ...Array.from({ length: 11 }, (_, k) => { const a = -1.08 + (k / 10) * (1.08 + Math.PI / 2); return [Math.max(0, Math.cos(a) * r), r * (1.42 + Math.sin(a))]; })];

///////////////
// The room
///////////////

export function build(ctx) {
  const { room, c, plain } = ctx;
  const heaped = heap(room);
  // What is drawn `within` a frame is laid out in its own place first, then set down there.
  let about = null;
  const within = (frame, draw) => { about = frame; draw(); about = null; };
  const settled = (g, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) => (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size)).premultiply(about));
  // The faces of whatever `draw` puts down, kept as well, for the shade it throws on the walls (thrown on them below).
  let kept = null;
  const noted = (draw) => { kept = []; draw(); const all = kept; kept = null; return all; };
  const whole = new THREE.Matrix4();
  // A face is left out where no eye that can come to see it is ever before it: the backs of what hangs on a wall,
  // the tops of what is over every head. The eyes are the corners of where feet can go, [x0, x1, d0, d1, floor].
  const eyes = (...spans) => spans.flatMap(([x0, x1, d0, d1, y]) => [x0, x1].flatMap((x) => [d0, d1].flatMap((d) => [y + 0.7, y + 2.2].map((h) => [x, h, -d]))));
  const UP = [[-1.4, 1.4, -4, 1.5, 0], [-1.8, 2.2, 1.4, 3.2, STEP], [-5.2, -1.4, 1.5, 2.3, STEP]], LANES = [[-5.2, -4.4, 1.5, 9.1, MID], [-5.2, -3.2, 2.5, 9.1, GROUND]];
  const BELOW = [[-5.3, 3.1, 8.5, 10.8, GROUND], [-0.4, 3.3, 9.8, 10.7, MID], [-3.3, 3.3, 8.5, 10.7, MID]], PLAY = [[-3.8, 2.2, 2.8, 8, GROUND], [-4.1, 2.42, 8.15, 9.3, MID]];
  const EYES = { all: eyes(...UP, ...LANES, ...PLAY, ...BELOW), club: eyes(...BELOW), clubEnd: eyes(...BELOW, ...LANES), court: eyes(...UP, ...LANES, ...PLAY), beneath: eyes(...LANES, ...PLAY) };
  // Who can see a thing that lies wholly between these heights and depths: the club room under its balcony is walled off from the court.
  const lookers = (p) => {
    let x0 = 99, x1 = -99, y1 = -99, d0 = 99, d1 = -99;
    for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y1 = Math.max(y1, p[i + 1]); d0 = Math.min(d0, -p[i + 2]); d1 = Math.max(d1, -p[i + 2]); }
    if (d0 > 8.2 && y1 < MID - 0.1) return x0 > -3.4 && d1 < 9.6 ? EYES.club : EYES.clubEnd;
    if (d1 < 8.12) return y1 < STEP - 0.27 && d1 < 3.55 && x0 > -1.9 ? EYES.beneath : EYES.court;
    return EYES.all;
  };
  const seenOnly = (g) => {
    const p = g.attributes.position.array, stay = [], from = lookers(p);
    for (let i = 0; i < p.length; i += 9) {
      const [ax, ay, az] = [p[i], p[i + 1], p[i + 2]], [ux, uy, uz] = [p[i + 3] - ax, p[i + 4] - ay, p[i + 5] - az], [vx, vy, vz] = [p[i + 6] - ax, p[i + 7] - ay, p[i + 8] - az];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (from.some(([x, y, z]) => (x - ax) * nx + (y - ay) * ny + (z - az) * nz > 0)) stay.push(i / 3);
    }
    if (stay.length * 9 === p.length) return g;
    const out = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) {
      const n = a.itemSize * 3, to = new Float32Array(stay.length * n);
      stay.forEach((v, k) => to.set(a.array.subarray(v * a.itemSize, v * a.itemSize + n), k * n));
      out.setAttribute(name, new THREE.BufferAttribute(to, a.itemSize));
    }
    return out;
  };
  const pile = {
    put: (m, g, ...how) => {
      const was = about, both = m.side === THREE.DoubleSide || g.userData.both;
      about ??= whole;
      const made = settled(g, ...how);
      about = was;
      if (kept) kept.push(made.attributes.position.array);
      const left = both ? made : seenOnly(made);
      if (left.attributes.position.count) heaped.put(m, left, [0, 0, 0]);
    },
    done: () => heaped.done(),
  };
  const all = maker(pile);
  const { put, box, turned, bar, bent, fielded, cut } = all;
  const far = maker(pile, null, HIGH_UP);

  // Its light, worked out for each part of it by the lamps that reach it there.
  const COURT_LAMPS = [-2.9, -0.9, 1.1].map((x) => at3(x, -1.3, 6.75));
  const SCONCES = [[-1.12, 2.34, 0.74], [1.2, 2.34, 0.74]];
  const zone = {
    court: lighting(ctx, {
      lamps: [
        ...COURT_LAMPS.map((at) => ({ at, color: '#FFDCA4', power: 1.25, reach: 1.5 })),
        { at: at3(-1, 1.8, 6.0), color: '#FF9E5C', power: 0.62, reach: 3.4 },                // the window's own glow
        { at: at3(1.0, -1.0, 3.2), color: '#FFA65E', power: 0.55, reach: 2.4 },              // the sun thrown back off the wall
        { at: at3(0.3, -4.3, 5.6), color: '#FF9A50', power: 0.4, reach: 1.9 },               // and off the boards
      ], sky: '#231C1C', bounce: '#24160C', low: [BX, GROUND, -FAR], high: [FX, ROOF.ridge, -0.4],
    }),
    gallery: lighting(ctx, {
      lamps: [
        ...SCONCES.map(([x, y, d]) => ({ at: at3(x, y, d + 0.06), color: '#FFC880', power: 1.25, reach: 1.05 })),
        { at: at3(-1, 2.9, 6.1), color: '#FF9E5C', power: 1.0, reach: 3.2 },
        { at: at3(1.4, 0.9, 3.0), color: '#FFA65E', power: 0.45, reach: 1.9 },
        { at: at3(-5.22, -1.0, 1.42), color: '#FFC27A', power: 1.0, reach: 1.1 },           // the lamp on the landing
        { at: at3(0.2, -3.6, 4.9), color: '#FFA058', power: 0.75, reach: 2.6 },
      ], sky: '#2A2224', bounce: '#2C1C12', low: [LOW.x0, GROUND, -WELL.d1], high: [WELL.x1, ROOF.ridge, -0.42],
    }),
    lane: lighting(ctx, {
      lamps: [
        { at: at3(-5.3, -1.85, 3.9), color: '#FFC27A', power: 1.1, reach: 1.25 }, { at: at3(-5.3, -2.62, 6.6), color: '#FFC27A', power: 1.05, reach: 1.25 },
        { at: at3(-5.22, -1.0, 1.42), color: '#FFC27A', power: 0.9, reach: 1.1 }, { at: at3(-3.0, -2.6, 5.4), color: '#FFB878', power: 0.45, reach: 2.4 },
        { at: at3(-4.4, -3.6, 9.2), color: '#FFB468', power: 0.5, reach: 1.7 },
        { at: at3(-4.64, GROUND + 1.14, 3.13), color: '#FFCB84', power: 3.4, reach: 0.85 },   // in the hound's den under the stair
      ], sky: '#1E1916', bounce: '#1E130B', low: [LOW.x0, GROUND, -9.4], high: [BX + 0.05, LID, -HEAD],
    }),
    club: lighting(ctx, {
      lamps: [
        { at: at3(-3.1, -2.5, 9.95), color: '#FFD08C', power: 2.2, reach: 1.45 },           // the pair before the cabinet
        { at: at3(3.08, -3.42, 8.92), color: '#FFCB88', power: 1.9, reach: 0.8 },           // over the stringer's desk
        { at: at3(-2.16, -3.98, 8.66), color: '#FFB868', power: 1.9, reach: 0.9 },          // by the armchair
        { at: at3(-1.6, -1.3, 9.9), color: '#FFC27A', power: 0.75, reach: 1.9 },            // up under the lid
        { at: at3(3.2, -1.6, 11.05), color: '#FFC27A', power: 1.0, reach: 1.3 },             // at the head of the stair up
        { at: at3(2.1, -3.05, 8.62), color: '#FFC880', power: 1.1, reach: 0.95 },            // along the way to the desk
        { at: at3(-3.9, -2.9, 9.95), color: '#FFBE78', power: 2.1, reach: 1.35 },            // the roundels, on the lockers
      ], sky: '#1F1A17', bounce: '#1E130B', low: [LOW.x0, GROUND, -LOW.d1], high: [LOW.x1, LID, -(FAR + 0.1)],
    }),
  };

  const ballAt = new THREE.Vector3(-3.4, GROUND + BALL, -7.5);
  const wrapped = (texture) => { texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping; return texture; };
  const land = farPicture();
  land.wrapS = THREE.MirroredRepeatWrapping;
  const shades = sunShades(room, plain ? 1024 : 2048);
  const own = { leaves: { value: wrapped(leafPicture(plain)) }, farLand: { value: land }, sway: { value: 0 }, ...shades.uniforms, ballAt: { value: ballAt }, sunTint: { value: new THREE.Color(SUN) } };

  // The suns on a material, and the ball's shade, before the lamps are laid on it: for what stands in the well.
  const sunned = (material, light, { more = '', funcs = '', uniforms = {}, name = '' } = {}) => {
    const was = material.onBeforeCompile;
    const key = material.customProgramCacheKey?.() ?? '';
    material.onBeforeCompile = (shader, renderer) => {
      was?.call(material, shader, renderer);
      Object.assign(shader.uniforms, own, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\n#define SUNLOW 1.9\n#define SUNHIGH 2.1\n' + SKY + SHADES(plain) + 'uniform vec3 ballAt;\nuniform vec3 sunTint;\n#define SHADED\n' + funcs)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 nRoom = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
  ${more}
  float d1 = dot(nRoom, sunLow), d2 = dot(nRoom, sunHigh);
  vec3 sun = vec3(0.0);
  if (d1 > 0.0) { vec3 s = lowSun(vInRoom + nRoom * 0.004); if (s.r + s.g + s.b > 0.004) sun += sunTint * SUNLOW * d1 * s * pastLow(vInRoom + nRoom * 0.012); }
  if (d2 > 0.0) { vec3 s = highSun(vInRoom + nRoom * 0.004); if (s.r > 0.004) sun += sunTint * vec3(1.0, 0.74, 0.62) * SUNHIGH * d2 * s * pastHigh(vInRoom + nRoom * 0.012); }
  totalEmissiveRadiance += diffuseColor.rgb * (1.0 - 0.6 * metalnessFactor) * sun;
}`);
    };
    material.customProgramCacheKey = () => 'court ' + name + key;
    return light(material);
  };
  const SUNLIT = { court: true, gallery: true };
  const lay = (material, where, how) => (SUNLIT[where] ? sunned(material, zone[where], how) : zone[where](material));
  // What polished things show: the dark of the room, a warm band of lit wall round it, and its lamps,
  // sliding as one walks. `metal` takes their colour from the thing itself; glaze shows them as they are, most at a slant.
  const gleam = (material, much, metal = true) => {
    const was = material.onBeforeCompile, key = material.customProgramCacheKey?.() ?? '';
    material.onBeforeCompile = (shader, renderer) => {
      was?.call(material, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 nG = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
  vec3 eG = normalize((toRoom * vec4(cameraPosition, 1.0)).xyz - vInRoom);
  vec3 r = reflect(-eG, nG);
  vec3 round = vec3(0.05, 0.026, 0.012) + vec3(0.95, 0.62, 0.34) * smoothstep(0.0, 0.3, r.y) * (1.0 - smoothstep(0.45, 0.75, r.y)) * (0.62 + 0.38 * sin(r.x * 5.0 + r.z * 3.0)) + vec3(2.4, 1.7, 1.0) * smoothstep(0.86, 0.95, sin(r.x * 5.0 + 1.0) * cos(r.z * 5.0 + 2.0)) * step(0.05, r.y);
  float slant = pow(1.0 - max(dot(nG, eG), 0.0), 4.0);
  totalEmissiveRadiance += round * ${much.toFixed(2)} * ${metal ? '(diffuseColor.rgb * (0.7 + 0.8 * slant))' : 'vec3(0.05 + 0.6 * slant)'};
}`);
    };
    material.customProgramCacheKey = () => 'gleam ' + much + metal + key;
    return material;
  };
  // The light each roundel of the drum throws on the metal about it: a great one every 1.4 m, and two small ones under it.
  const glowed = (material) => {
    const was = material.onBeforeCompile, key = material.customProgramCacheKey?.() ?? '';
    material.onBeforeCompile = (shader, renderer) => {
      was?.call(material, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  float c = -4.4 + 1.4 * floor((vInRoom.x + 4.4) / 1.4 + 0.5);
  vec2 great = vec2(vInRoom.x - c, vInRoom.y + 1.72), small = vec2(abs(vInRoom.x - c) - 0.27, vInRoom.y + 3.16);
  float shown = step(vInRoom.x, 1.05) * step(0.95, abs(vInRoom.x + 3.3));
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.62, 0.28) * step(vInRoom.z, -10.0) * (0.85 * exp(-dot(great, great) * 4.5) + 0.6 * shown * exp(-dot(small, small) * 15.0));
}`);
    };
    material.customProgramCacheKey = () => 'glowed ' + key;
    return material;
  };
  // What stands up from a face is let down again where a pixel covers more than it, so that nothing glitters far off or edge on.
  const calmed = (material, from = 0.0035, to = 0.012) => {
    const was = material.onBeforeCompile, key = material.customProgramCacheKey?.() ?? '';
    material.onBeforeCompile = (shader, renderer) => {
      was?.call(material, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize(mix(normal, normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), smoothstep(${from.toFixed(4)}, ${to.toFixed(4)}, length(fwidth(vInRoom)))));`);
    };
    material.customProgramCacheKey = () => 'calmed ' + from + key;
    return material;
  };
  const paint = (color, how = {}) => std(color, { flat: false, rough: 0.6, ...how });

  ///////////////
  // What it is made of
  ///////////////

  const bump = bumpPicture();
  const oakCut = oakPicture(plain), oakMap = tiling(oakCut, 0.8, 1.6), laid = tiling(boardsPicture(oakCut, plain), 1.12, 2.24);
  const lime = plain ? null : plasters();                 // at the lowest level the walls' own pictures have it all drawn on them
  const wood = (color, rough = 0.42, emissive = '#000000') => () => {
    const m = paint(color, { rough, emissive });
    m.map = oakMap;
    m.bumpMap = oakMap;
    m.bumpScale = 0.5;
    return m;
  };
  const strung = stringsPicture();
  const cords = (color, glow) => () => {
    const m = paint(color, { rough: 0.5, opacity: 1, side: THREE.DoubleSide });
    m.map = strung;
    m.depthWrite = false;
    if (glow) { m.emissive.set(glow); m.emissiveMap = strung; }
    return m;
  };
  const plainMap = tiling(plainPicture(plain), 3);
  const towelMap = towelPicture();
  const brickMap = brickPicture(false, plain), brickBump = brickPicture(true, plain);
  const oakBoards = tiling(maplePicture(plain), 2.28);
  const redMap = tiling(redPicture(), 2, 0.25);
  const STUFF = {
    oak: wood('#8F7650', 0.38), oakDark: wood('#5C4632', 0.32), oakRed: wood('#6E4630', 0.3), boards: () => { const m = paint('#A8977E', { rough: 0.42 }); m.map = m.bumpMap = laid; m.bumpScale = 1.1; return gleam(m, 0.3, false); }, ash: wood('#E8C48C', 0.3),
    brass: () => gleam(metal(paint('#E8BC5C', { rough: 0.25, metal: 0.55, emissive: '#2E1C06' }), { bare: '#FFE8A8', grime: 0.3 }), 0.8),
    iron: () => paint('#24382E', { rough: 0.4, metal: 0.25, emissive: '#0A1410' }),
    steel: () => gleam(paint('#B8BCB8', { rough: 0.22, metal: 0.8, emissive: '#101210' }), 0.6),
    silver: () => gleam(paint('#A8ACB0', { rough: 0.12, metal: 0.85, emissive: '#0C0C0C' }), 1.25),
    cream: () => gleam(paint('#A8946C', { rough: 0.3, emissive: '#120D06' }), 0.6, false),
    red: () => paint('#B02418', { rough: 0.38 }),
    batten: () => { const m = paint('#FFFFFF', { rough: 0.36 }); m.map = m.bumpMap = redMap; m.bumpScale = 1.2; return m; },
    hair: () => Object.assign(paint('#2C1C12', { rough: 0.95 }), { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    motto: () => { const m = paint('#FFFFFF', { rough: 0.8, opacity: 1 }); m.map = mottoPicture(); m.depthWrite = false; Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); return m; },
    pencil: () => { const m = paint('#FFFFFF', { rough: 0.9, opacity: 1 }); m.map = tallyPicture(); m.depthWrite = false; return m; },
    // The boards over one's head: the lamp let into them by the armchair spreads along them.
    soffit: () => {
      const m = paint('#7A5E42', { rough: 0.5, emissive: '#2A1A0E' });
      m.map = m.emissiveMap = m.bumpMap = oakMap;
      m.bumpScale = 0.5;
      const was = m.onBeforeCompile;
      m.onBeforeCompile = (shader, renderer) => { was?.call(m, shader, renderer); shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 to = vInRoom - vec3(-2.16, ${f(MID - 0.2)}, -8.78); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.68, 0.36) * (1.5 / (1.0 + 9.0 * dot(to, to))) * step(vInRoom.z, -8.1); }`); };
      m.customProgramCacheKey = () => 'soffit';
      return m;
    },
    cushion: () => { const m = paint('#4E1A14', { rough: 0.55, emissive: '#0A0302' }); m.bumpMap = bump; m.bumpScale = 0.8; return gleam(m, 0.25, false); },
    canvas: () => { const m = paint('#8E2A1C', { rough: 0.85, emissive: '#140402' }); m.bumpMap = bump; m.bumpScale = 0.6; return m; },
    enamel: () => gleam(paint('#1C4434', { rough: 0.18, emissive: '#04100A' }), 0.8, false),
    white: () => paint('#F2EADA', { rough: 0.35, emissive: '#3A2C1A' }),
    lining: () => paint('#F6EFDE', { rough: 0.4, emissive: '#C08A48' }),
    hide: () => leather(paint('#6A3A20', { rough: 0.5, emissive: '#0E0602' })),
    black: () => paint('#1C1A1C', { rough: 0.5, emissive: '#080706' }),
    rubber: () => paint('#26262A', { rough: 0.55, emissive: '#0A0A0C' }),
    plaster: () => { if (lime) return lime.lay(paint('#E6DDCB', { rough: 0.86 })); const m = paint('#FFFFFF', { rough: 0.8 }); m.map = plainMap; m.bumpMap = bump; m.bumpScale = 1.2; return m; },
    crumb: () => { const m = paint('#C8B48E', { rough: 0.95 }); m.bumpMap = bump; m.bumpScale = 3; return m; },
    coat: () => { const m = paint('#A29684', { rough: 0.98 }); m.map = plainMap; m.bumpMap = bump; m.bumpScale = 5; return m; },
    stone: () => { if (lime) return lime.lay(paint('#9C8E78', { rough: 0.92 }), { damp: '0.12 + 0.3 * skin2.r', deep: 0.016, coat: 'vec3(0.17, 0.145, 0.11)' }); const m = paint('#CFC4AC', { rough: 0.9 }); m.map = plainMap; m.bumpMap = bump; m.bumpScale = 2; return m; },
    lath: () => { const m = paint('#8C7E6C', { rough: 0.9 }); m.map = m.bumpMap = oakMap; m.bumpScale = 1.2; return m; },
    brick: () => { const m = paint('#FFFFFF', { rough: 0.16, emissive: '#020604' }); m.map = brickMap; m.bumpMap = brickBump; m.bumpScale = 5; return gleam(calmed(m), 1.5, false); },
    floor: () => { const m = paint('#8E7C60', { rough: 0.2 }); m.map = oakBoards; m.bumpMap = oakBoards; m.bumpScale = 0.12; return gleam(m, 0.2, false); },
    drum: () => { const m = paint('#8E6840', { rough: 0.5, metal: 0.35, emissive: '#160C04' }); m.map = ctx.mats.panel.map ?? null; m.bumpMap = bump; m.bumpScale = 3; return gleam(glowed(m), 0.3); },
    crust: () => { const m = paint('#C0965A', { rough: 0.6, metal: 0.3, emissive: '#1C0E04' }); m.map = ctx.mats.panel.map ?? null; m.bumpMap = bump; m.bumpScale = 2.4; return m; },
    fins: () => { const m = paint('#FFFFFF', { rough: 0.36, metal: 0.35, emissive: '#6A4A24' }); m.map = m.bumpMap = m.emissiveMap = ctx.mats.fins.map; m.bumpScale = 2; return m; },
    // The ship's own coral, in the skin the corridors and the console room wear (halls/light.js): pores, stains and grain.
    coral: () => {
      const m = paint('#C9B28A', { rough: 0.84 }), still = { value: 0 }, skin = finishes({ time: still, surge: still, alarm: still, front: still }, plain).coral.uniforms;
      m.vertexColors = true;
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, { coralWear: skin.wear, coralSlope: skin.slope, coralWorn: skin.worn, coralLeant: skin.leant });
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCoral;').replace('#include <uv_vertex>', '#include <uv_vertex>\n  vCoral = uv;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vCoral;\nuniform sampler2D coralWear;\nuniform sampler2D coralSlope;\nuniform float coralWorn;\nuniform float coralLeant;')
          .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 marks = mix(vec3(0.5, 1.0, 0.0), texture2D(coralWear, vCoral).rgb, coralWorn);
  vec3 base = diffuseColor.rgb * (0.56 + 0.88 * marks.r);
  base = mix(base, base * vec3(0.64, 0.48, 0.33), marks.b * 0.7);
  base = mix(base * vec3(0.5, 0.38, 0.27), base, marks.g);
  diffuseColor.rgb = base * mix(1.0, 0.8 + 0.4 * texture2D(coralWear, vCoral * 3.7).r, coralWorn);
}`)
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.15, 0.115, 0.08);');
        if (!plain) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec3 lean = mix(vec3(0.0, 0.0, 1.0), texture2D(coralSlope, vCoral).xyz * 2.0 - 1.0, coralLeant);
  lean.xy *= 1.2 * (1.0 - smoothstep(0.004, 0.022, length(fwidth(vCoral))));
  vec3 ex = -dFdx(vViewPosition), ey = -dFdy(vViewPosition);
  vec2 sx = dFdx(vCoral), sy = dFdy(vCoral);
  vec3 px = cross(ey, normal), py = cross(normal, ex);
  vec3 across = px * sx.x + py * sy.x, along = px * sx.y + py * sy.y;
  float fit = inversesqrt(max(max(dot(across, across), dot(along, along)), 1e-14));
  normal = normalize((across * lean.x + along * lean.y) * fit + normal * max(lean.z, 0.25));
}`);
      };
      m.customProgramCacheKey = () => 'ship coral';
      return m;
    },
    towel: () => { const m = paint('#FFFFFF', { rough: 0.95, side: THREE.DoubleSide, emissive: '#1A140C' }); m.map = m.bumpMap = towelMap; m.bumpScale = 1.5; return m; },
    scarf: () => { const m = paint('#FFFFFF', { rough: 0.95, side: THREE.DoubleSide, emissive: '#100A06' }); m.map = m.bumpMap = scarfPicture(); m.bumpScale = 1.5; return m; },
    straw: () => { const m = paint('#D8B878', { rough: 0.8, emissive: '#1C1206' }); m.bumpMap = strung; m.bumpScale = 2; return m; },
    drink: () => paint('#F0DC8C', { rough: 0.08, opacity: 0.62, emissive: '#5A3E10' }),
    clear: () => { const m = paint('#E8F4F0', { rough: 0.04, opacity: 0.28, side: THREE.DoubleSide }); m.depthWrite = false; return m; },
    duck: () => { const m = paint('#B8AA86', { rough: 0.95, emissive: '#0C0A06' }); m.bumpMap = strung; m.bumpScale = 0.9; return m; },
    baize: () => { const m = paint('#1F4A34', { rough: 0.97, emissive: '#03100A' }); m.bumpMap = bump; m.bumpScale = 0.8; return m; },
    string: () => paint('#E8D09A', { rough: 0.45, emissive: '#2A2010' }),
    blue: () => paint('#2C5C8A', { rough: 0.42, emissive: '#040C14' }),
    wax: () => paint('#D8A23C', { rough: 0.3, emissive: '#3A2408' }),
    brolly: () => { const m = paint('#17181C', { rough: 0.7, emissive: '#050506', side: THREE.DoubleSide }); m.bumpMap = bump; m.bumpScale = 0.3; return m; },
    rope: () => { const m = paint('#D0A24A', { rough: 0.6, emissive: '#241604' }); m.bumpMap = strung; m.bumpScale = 1.5; return m; },
    stem: () => paint('#5C4432', { rough: 0.85, emissive: '#100A06' }),
    leaf: () => paint('#5F6E45', { rough: 0.55, emissive: '#0C1006', side: THREE.DoubleSide }),
    leafPale: () => paint('#AEB49A', { rough: 0.42, emissive: '#1A1C14', side: THREE.DoubleSide }),
    leafRust: () => paint('#B05A2C', { rough: 0.6, emissive: '#200C04', side: THREE.DoubleSide }),
    bronze: () => { const m = metal(paint('#A07A48', { rough: 0.4, metal: 0.45, emissive: '#1E1208' }), { bare: '#F0C888', grime: 0.65 }); return gleam(glowed(m), 0.55); },
    copper: () => gleam(metal(paint('#C07A4C', { rough: 0.3, metal: 0.6, emissive: '#200E06' }), { bare: '#FFC8A0', grime: 0.5 }), 0.7),
    gut: cords('#E8D4A0'), nylon: cords('#F4F4F0'), hard: cords('#8AE8FF', '#2AA8E8'),
  };
  const made = new Map();
  const of = (where) => new Proxy({}, { get: (_, name) => {
    const key = where + ' ' + String(name);
    if (!made.has(key)) made.set(key, lay(STUFF[name](), where));
    return made.get(key);
  } });
  const C = of('court'), G = of('gallery'), L = of('lane'), K = of('club');

  // The soft dark under and behind things.
  const smudge = basic('#FFFFFF', { opacity: 0.62, depthWrite: false });
  smudge.map = canvasTex(64, 64, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (const [at, a] of [[0, 0.9], [0.5, 0.55], [1, 0]]) g.addColorStop(at, rgb(14, 6, 2, a));
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  const smudges = heap(room);
  const behind = (x, y, d, w, h, yaw) => { const g = new THREE.PlaneGeometry(w, h); if (about) smudges.put(smudge, settled(g, at3(x, y, d), [0, yaw, 0]), [0, 0, 0]); else smudges.put(smudge, g, at3(x, y, d), [0, yaw, 0]); };
  // Under what stands on a floor: a dark of the room's own, `w` by `d` about (x, z).
  const pool = basic('#FFFFFF', { opacity: 1, depthWrite: false });
  pool.map = canvasTex(64, 64, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (const [at, a] of [[0, 0.78], [0.45, 0.5], [1, 0]]) g.addColorStop(at, rgb(8, 4, 2, a));
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  Object.assign(pool, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const storey = (y) => ({ put: (x, z, w, d, turn = 0) => smudges.put(pool, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), [x, y + FLOOR_UP + 0.004, z], [0, turn, 0]) });
  const under = { up: storey(0), front: storey(STEP), low: storey(GROUND), mid: storey(MID) };
  const TOWARD = { door: 0, back: Math.PI, right: Math.PI / 2, left: -Math.PI / 2 };       // the yaw of a face looking toward the door, away from it, to the right, to the left

  // Lamps' glass, the roundels' lenses.
  const bulb = basic('#FFE9B8');
  bulb.color.multiplyScalar(1.7);
  const ready = basic('#66FFB0');
  const frost = basic('#FFC988', { side: THREE.DoubleSide });
  const lens = basic('#FFFFFF');
  lens.map = canvasTex(256, 256, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (const [at, ink] of [[0, '#FFFAE4'], [0.16, '#FFE2A2'], [0.42, '#F5AC52'], [0.75, '#B4662A'], [1, '#5A2C0E']]) g.addColorStop(at, ink);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    for (const r of [0.14, 0.24, 0.34, 0.43]) for (const [off, ink, t] of [[0, rgb(120, 60, 16, 0.26), 4], [4, rgb(255, 246, 214, 0.2), 2]]) {
      pen.strokeStyle = ink;
      pen.lineWidth = t;
      pen.beginPath();
      pen.arc(w / 2, h / 2, w * r + off, 0, TAU);
      pen.stroke();
    }
  });
  // One of the ship's roundels, `d` its lens's width, on a wall facing `yaw`: finned frame, brass ring, domed lens.
  const shipRoundel = (m, d, at, yaw, fine = true) => {
    const { frame, lens: glass } = roundel(d, d * 0.09);
    put(m.fins, frame, at, [0, yaw, 0]);
    if (!fine) { put(lens, glass, at, [0, yaw, 0]); return; }
    const r = d * 0.52, turn = new THREE.Matrix4().makeRotationY(yaw).setPosition(...at);
    const R = maker(pile, turn, m === K ? 0.006 : NEARBY);
    R.turned(m.brass, [[r * 1.1, d * 0.085], [r * 1.05, d * 0.12], [r * 0.97, d * 0.06]], [0, 0, 0], [Math.PI / 2, 0, 0]);
    const dome = new THREE.CircleGeometry(r, sidesOf(r));
    R.put(lens, dome, [0, 0, d * 0.06]);
  };

  ///////////////
  // The court
  ///////////////

  // Its lines, drawn again as the walls are, so they stay sharp close to: brushed on, chipped by balls.
  const lined = (off, along) => `
  float px = fwidth(vInRoom.y) + fwidth(${along});
  float edge = 0.003 * (noise(vec2(${along} * 38.0, 1.0)) - 0.5) + 0.0016 * (noise(vec2(${along} * 190.0, 4.0)) - 0.5);
  float chip = smoothstep(0.8, 0.86, noise(vec2(${along} * 34.0, vInRoom.y * 150.0)) * (0.7 + 0.5 * noise(vec2(${along} * 1.3, 2.0))));
  float brushed = 0.82 + 0.3 * noise(vec2(${along} * 7.0, vInRoom.y * 420.0));
  diffuseColor.rgb *= 0.91 + 0.1 * noise(vec2(${along}, vInRoom.y) * 150.0) + 0.09 * noise(vec2(${along}, vInRoom.y) * 27.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.02, 0.012) * brushed, (1.0 - smoothstep(0.0255 - px, 0.0255 + px, ${off} + edge)) * (1.0 - chip));
`;
  const wallOf = (map, more, name, damp, marks) => {
    const m = paint('#FFFFFF', { rough: 0.7 });
    m.map = map;
    if (lime) lime.lay(m, { damp, marks }); else { m.bumpMap = bump; m.bumpScale = 1.5; }
    return sunned(m, zone.court, { more, name });
  };
  // Where the coral, climbing past, has sprung its plaster off the laths; the cracks run out from there and from the coral.
  const SPRUNG = chipped(4.5, 0.62, 0.5, 0.7, 12, 38);
  const BROKEN = [SPRUNG];
  const CRACKS = [[4.5, 5.62, 0.5, 1.2], [3.65, 5.1, 4.3, 1.5], [4.3, 5.0, 5.2, 1.3], [4, 6.3, 1.9, 0.9], [2.95, 7.1, 1.0, 1.1], [2.6, 3.0, 5.6, 1.2], [2.7, 1.6, 0.2, 1.4], [2.75, 4.1, 0.6, 0.9], [6.6, 0.0, 1.7, 1.0]];
  const NEAR_CRACKS = [[2.2, 3.9, 4.9, 1.4], [5.1, 1.9, 4.2, 0.9]], FAR_CRACKS = [[1.2, 2.2, 4.6, 1.1], [4.4, 0, 1.3, 0.8]];
  const frontMap = frontPicture(7.35, 8.9, CRACKS, !plain);
  const nearMap = sidePicture(FX - BX, 3.92, false, 3, { cracks: NEAR_CRACKS, ground: !plain });
  const farMap = sidePicture(FX - BX, MID - GROUND, true, 5, { cracks: FAR_CRACKS, ground: !plain });
  const FOOT_DAMP = '0.13 + 0.34 * exp(-(vInRoom.y + 5.0) / 0.3) + 0.34 * smoothstep(0.54, 0.74, skin2.r)';      // where the wash has come away: along the foot, and in clouds
  const frontWall = wallOf(frontMap, lined(`abs(vInRoom.y - ${f(GROUND + SERVE)}) + 9.0 * step(vInRoom.z, -${f(FAR)}) + 9.0 * step(-${f(NEAR)}, vInRoom.z)`, 'vInRoom.z'), 'front ', FOOT_DAMP + ' + 0.42 * exp(-pow((vInRoom.z + 3.05) / 0.7, 2.0)) * (0.5 + skin2.r) + 0.3 * smoothstep(2.4, 3.9, vInRoom.y)',
    '(0.1 + 0.64 * exp(-pow((vInRoom.y + 3.5) / 0.95, 2.0)) * (0.4 + 0.6 * exp(-pow((vInRoom.z + 5.4) / 1.9, 2.0)))) * (1.0 - smoothstep(-1.2, -0.4, vInRoom.y))');
  const SIDE_MARKS = '0.1 + 0.62 * exp(-(vInRoom.y + 5.0) / 1.3) * smoothstep(-4.4, 2.0, vInRoom.x)';
  const slope = `mix(${f(GROUND + OUTBY)}, ${f(GROUND + OUT)}, (vInRoom.x - ${f(BX)}) / ${f(FX - BX)})`;
  // The roundels under the gallery light the wall behind them.
  const nearWall = wallOf(nearMap, lined('9.0', 'vInRoom.x') + [-0.42, 1.02].map((x) => `{ vec3 to = vec3(${f(x)}, ${f(STEP - 0.3)}, -3.13) - vInRoom; float r2 = dot(to, to); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.66, 0.34) * 0.62 * max(to.z * -1.0, 0.0) * max(to.y, 0.0) / (r2 * r2 + 0.12); }`).join('\n'), 'near ', FOOT_DAMP, SIDE_MARKS);
  const farWall = wallOf(farMap, lined('9.0', 'vInRoom.x'), 'far ', FOOT_DAMP, SIDE_MARKS);
  cut(frontWall, [[0.5, GROUND], [FAR, GROUND], [FAR, LID], [WELL.d1, LID], [WELL.d1, ROOF.eave], [0.5, ROOF.eave]], BROKEN, (d, y) => at3(FX, y, d), (d, y) => [(d - 0.5) / 7.35, (y - GROUND) / 8.9], [-1, 0, 0]);
  const string = [[FLIGHT.x, STEP - 0.2], [BX - 0.08, STEP - 0.2 - ((STEP - MID) / FLIGHT.run) * (FLIGHT.x - BX + 0.08)]];    // the underside of the stair over the side wall
  cut(nearWall, [[BX - 0.08, GROUND], [FX, GROUND], [FX, -1.08], string[0], string[1]], [], (x, y) => at3(x, y, NEAR), (x, y) => [(FX - x) / (FX - BX), (y - GROUND) / 3.92], [0, 0, -1]);
  cut(farWall, [[BX - 0.08, GROUND], [FX, GROUND], [FX, MID - 0.13], [BX - 0.08, MID - 0.13]], [], (x, y) => at3(x, y, FAR), (x, y) => [(x - BX) / (FX - BX), (y - GROUND) / (MID - GROUND)], [0, 0, 1]);
  // The broken plaster's own thickness, and the ship's bronze wall behind it with its roundels alight.
  const brink = (outline, m, to, deep) => {
    const pos = [], uv = [];
    outline.forEach(([u, v], k) => {
      const [u2, v2] = outline[(k + 1) % outline.length];
      const a = to(u, v, 0), b = to(u2, v2, 0), p = to(u, v, deep), q = to(u2, v2, deep);
      for (const [spot, w] of [[a, [k, 0]], [b, [k + 1, 0]], [q, [k + 1, 1]], [a, [k, 0]], [q, [k + 1, 1]], [p, [k, 1]]]) { pos.push(...spot); uv.push(w[0] * 0.1, w[1] * 0.08); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    g.userData.both = true;                              // seen from either side
    pile.put(m, g, [0, 0, 0]);
  };
  C.crumb.side = G.crumb.side = THREE.DoubleSide;
  // A corbel: one moulded block standing `out` from a wall, `high` and `wide`, its head at `at`, facing `yaw`.
  const corbel = (m, at, yaw, out, high, wide) => {
    const side = new THREE.Shape();
    side.moveTo(0, 0);
    side.lineTo(out, 0);
    side.lineTo(out, -high * 0.2);
    side.quadraticCurveTo(out * 0.99, -high * 0.42, out * 0.7, -high * 0.5);
    side.quadraticCurveTo(out * 0.32, -high * 0.6, out * 0.28, -high * 0.82);
    side.quadraticCurveTo(out * 0.22, -high * 0.98, 0, -high);
    side.lineTo(0, 0);
    put(m, new THREE.ExtrudeGeometry(side, { depth: wide - 0.016, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 3 }).translate(0, 0, 0.008 - wide / 2).rotateY(yaw), at);
  };
  // How plaster comes off a wall: the white skim breaks back first, then the coarse brown coat under it in a
  // slope, down to the laths it was pushed through, some of them gone; and in the dark behind, the ship.
  // `to(u, v, z)` is a point of the wall, z behind its face; `gone` the outline inside which the laths are out.
  const between = (m, A, B, to) => {
    const pos = [], uv = [], n = A.length;
    for (let k = 0; k < n; k += 1) {
      const j = (k + 1) % n;
      for (const p of [A[k], A[j], B[j], A[k], B[j], B[k]]) { pos.push(...to(...p)); uv.push(p[0], p[1] + p[2] * 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    put(m, g, [0, 0, 0]);
  };
  // Where the line v = y crosses an outline, in pairs from one side to the other.
  const across = (outline, y) => {
    const at = [];
    outline.forEach(([u, v], k) => { const [u2, v2] = outline[(k + 1) % outline.length]; if ((v > y) !== (v2 > y)) at.push(u + ((y - v) / (v2 - v)) * (u2 - u)); });
    return at.sort((a, b) => a - b);
  };
  const brokenOff = (m, outline, to, gone, seed) => {
    const mid = [0, 1].map((k) => outline.reduce((s, p) => s + p[k], 0) / outline.length);
    // The outline drawn in by about `by` metres, unevenly, at depth z.
    const inward = (by, z, s) => outline.map(([u, v], k) => { const l = Math.hypot(u - mid[0], v - mid[1]), r = by * (0.35 + 1.3 * scatter(seed + s + k * 5.3)); return [u + ((mid[0] - u) / l) * r, v + ((mid[1] - v) / l) * r, z + 0.004 * (scatter(k * 3.1 + s) - 0.5) * (z > 0.01 ? 1 : 0)]; });
    const face = outline.map(([u, v]) => [u, v, 0]), skim = inward(0.006, 0.006, 1), ledge = inward(0.05, 0.009, 2), slope = inward(0.085, 0.029, 3), foot = inward(0.092, 0.037, 4);
    between(m.crumb, face, skim, to);
    between(m.coat, skim, ledge, to);
    between(m.coat, ledge, slope, to);
    between(m.coat, slope, foot, to);
    // Riven laths, each a little out of true, nailed across every 47 mm.
    const low = Math.min(...outline.map((p) => p[1])), high = Math.max(...outline.map((p) => p[1]));
    for (let k = 0, v = low + 0.02; v < high; k += 1, v += 0.047) {
      const span = across(outline, v), out = across(gone, v);
      for (let i = 0; i + 1 < span.length; i += 2) {
        const runs = [];
        let from = span[i] - 0.02;
        for (let j = 0; j + 1 < out.length; j += 2) { runs.push([from, out[j] + 0.09 * (scatter(seed + k * 7.7) - 0.4)]); from = out[j + 1] - 0.09 * (scatter(seed + k * 9.1) - 0.4); }
        runs.push([from, span[i + 1] + 0.02]);
        for (const [a, b] of runs) {
          if (b - a < 0.03) continue;
          const tilt = 0.012 * (scatter(seed + k * 3.3 + a) - 0.5), h = 0.0145 + 0.003 * scatter(k * 1.9 + seed), z = 0.03 + 0.003 * scatter(k * 4.1 + a), pos = [], uv = [];
          const spot = (u, up, back) => to(u, v + tilt * (u - a) + up, z + back);
          for (const [p, q, r, s] of [[[a, h, 0], [b, h, 0], [b, -h, 0], [a, -h, 0]], [[a, h, 0.008], [b, h, 0.008], [b, h, 0], [a, h, 0]], [[a, -h, 0], [b, -h, 0], [b, -h, 0.008], [a, -h, 0.008]], [[b, h, 0], [b, h, 0.008], [b, -h, 0.008], [b, -h, 0]]]) for (const c of [p, q, r, p, r, s]) { pos.push(...spot(...c)); uv.push(c[1] + v * 7, c[0]); }
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
          g.computeVertexNormals();
          put(m.lath, g, [0, 0, 0]);
        }
      }
    }
  };
  for (const m of [C, G]) m.coat.side = m.lath.side = THREE.DoubleSide;
  // The dark that gathers in under the edge of it, before what lies behind.
  const hollow = basic('#FFFFFF', { opacity: 1, depthWrite: false });
  hollow.map = canvasTex(128, 128, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    const g = pen.createRadialGradient(w / 2, h / 2, w * 0.1, w / 2, h / 2, w / 2);
    for (const [at, a] of [[0, 0.25], [0.45, 0.6], [0.8, 0.93], [1, 0.97]]) g.addColorStop(at, rgb(12, 6, 3, a));
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  // What came down: lumps of it where they fell, [x, y, d] within half of `size`.
  const fallen = (m, [x, y, d], [wide, long], count, seed, most = 0.05) => {
    for (let k = 0; k < count; k += 1) {
      const s = most * (0.22 + 0.78 * scatter(seed + k * 3.7) ** 3), g = new THREE.OctahedronGeometry(1, 0), p = g.attributes.position;
      for (let i = 0; i < p.count; i += 1) { const w = 0.75 + 0.5 * scatter(seed + k + Math.round(p.getX(i) * 3 + p.getY(i) * 5 + p.getZ(i) * 11)); p.setXYZ(i, p.getX(i) * w, p.getY(i) * w, p.getZ(i) * w); }
      g.computeVertexNormals();
      const near = scatter(seed + k * 5.9) - 0.5;
      put(k % 3 ? m.coat : m.crumb, g, at3(x + (scatter(seed + k * 7.3) - 0.5) * wide, y + s * 0.3, d + near * Math.abs(near) * 2 * long), [0.5 * scatter(k), k * 1.7, 0.4 * scatter(k * 2.2)], [s, s * 0.42, s * 0.8]);
    }
  };
  const onFront = (d, y, z) => at3(FX + z, y, d);
  brokenOff(C, SPRUNG, onFront, chipped(4.44, 0.7, 0.23, 0.4, 31, 18), 11);
  put(C.crust, panel(1.6, 1.9).rotateY(-Math.PI / 2), at3(WELL.x1 - 0.004, 0.62, 4.5));
  for (const [d, y] of [[4.42, 0.9], [4.29, 0.56], [4.55, 0.56]]) shipRoundel(C, 0.2, at3(WELL.x1 - 0.006, y, d), TOWARD.left, false);
  smudges.put(hollow, new THREE.PlaneGeometry(1.3, 1.6).rotateY(-Math.PI / 2), at3(FX + 0.0725, 0.64, 4.46));
  // It lies along the foot of the wall, a few flat pieces leaning where they slid down the tin, and dust with it.
  fallen(C, [FX - 0.19, GROUND + FLOOR_UP, 4.5], [0.3, 1.15], plain ? 26 : 70, 5, 0.034);
  for (const [d, s, lean, off] of [[4.12, 0.06, 0.5, 0], [4.3, 0.085, 0.36, 0.01], [4.47, 0.05, 0.9, 0.08], [4.66, 0.1, 0.3, 0], [4.83, 0.062, 0.62, 0.02], [4.58, 0.07, 1.35, 0.17]]) {
    const edge = chipped(0, 0, s, s * 0.62, d * 7, 17), lay = (g) => g.rotateZ(2.5 * Math.sin(d * 9)).rotateX(-lean).rotateY(-Math.PI / 2 + 0.3 * Math.sin(d * 5)), at = at3(FX - 0.085 - off - s * 0.62 * Math.sin(lean), GROUND + 0.012 + s * 0.55 * Math.cos(lean), d);
    const flat = (k) => new THREE.Shape(edge.map(([u, v], i) => new THREE.Vector2(u * (k + 0.05 * scatter(i * 3 + d)), v * (k + 0.05 * scatter(i * 5 + d)))));
    put(C.coat, lay(new THREE.ExtrudeGeometry(flat(0.97), { depth: 0.016, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 })), at);
    put(C.plaster, lay(new THREE.ExtrudeGeometry(flat(0.88), { depth: 0.003, bevelEnabled: false }).translate(0, 0, 0.02)), at);
    under.low.put(FX - 0.13 - off, -d, 0.26, s * 3);
  }
  const dusty = basic('#FFFFFF', { opacity: 0.34, depthWrite: false });
  dusty.map = canvasTex(128, 128, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    for (let k = 0; k < 60; k += 1) { const r = 6 + 20 * scatter(k * 2.3), x = w / 2 + (scatter(k * 3.1) - 0.5) * (w - 2 * r) * scatter(k * 1.3), y = h / 2 + (scatter(k * 4.7) - 0.5) * (h - 2 * r) * scatter(k * 2.9), g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgb(196, 172, 132, 0.3)); g.addColorStop(1, rgb(196, 172, 132, 0)); pen.fillStyle = g; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
  });
  smudges.put(dusty, new THREE.PlaneGeometry(0.62, 1.7).rotateX(-Math.PI / 2), at3(FX - 0.3, GROUND + FLOOR_UP + 0.003, 4.5));

  // The tin: eight sheets of painted metal, buckled by a thousand low drives, each screwed down at its corners and
  // lapped over the next; along their top a bevelled red batten, and red battens for the lines out of court.
  const sheet = paint('#FFFFFF', { rough: 0.3, metal: 0.25 });
  sheet.map = sheet.bumpMap = tinPicture();
  sheet.bumpScale = 0.8;
  const tin = gleam(sheet, 0.35, false);
  lay(tin, 'court');
  const SHEETS = 8, sheetW = (FAR - NEAR) / SHEETS, sheetH = TIN - 0.045;
  for (let k = 0; k < SHEETS; k += 1) {
    const g = new THREE.PlaneGeometry(sheetW + 0.012, sheetH, plain ? 1 : 9, plain ? 1 : 5), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i), y = p.getY(i), rim = Math.min(1, (sheetW / 2 - Math.abs(x)) * 14) * Math.min(1, (sheetH / 2 - Math.abs(y)) * 14);
      p.setZ(i, (k % 2) * 0.0022 + rim * 0.011 * Math.sin(x * 9 + k * 2.1) * Math.sin(y * 11 + k * 1.3) + rim * 0.007 * Math.sin(x * 23 + k * 5));
      uv.setXY(i, (k + uv.getX(i)) / 3, uv.getY(i));
    }
    g.computeVertexNormals();
    put(tin, g.rotateY(-Math.PI / 2), at3(FX - 0.032, GROUND + sheetH / 2, NEAR + (k + 0.5) * sheetW));
    for (const u of [-0.45, 0.45]) for (const y of [0.05, sheetH - 0.045]) turned(C.brass, [[0, 0.006], [0.007, 0.004], [0.0095, 0]], at3(FX - 0.034, GROUND + y, NEAR + (k + 0.5 + u) * sheetW), [0, 0, Math.PI / 2], 8);
  }
  // A batten of painted oak from a to b, `high` by `proud`, standing on a wall that faces `yaw`.
  const batten = (a, b, high, proud, yaw, slope = 0) => {
    const long = Math.hypot(...a.map((v, i) => v - b[i])), B = maker(pile, new THREE.Matrix4().makeRotationY(yaw).setPosition(...a.map((v, i) => (v + b[i]) / 2)));
    const n = Math.max(1, Math.round(long / 1.8));
    for (let k = 0; k < n; k += 1) {
      const u = ((k + 0.5) / n - 0.5) * long;
      B.box(C.batten, long / n - 0.003, high, proud, [u * Math.cos(slope), u * Math.sin(slope), proud / 2], [0, 0, slope], Math.min(proud, high) * 0.36);
      for (const e of [-0.44, 0, 0.44]) { const v = u + (e * long) / n; B.turned(C.brass, [[0.0078, 0], [0.006, 0.0026], [0, 0.0032]], [v * Math.cos(slope), v * Math.sin(slope), proud - 0.0004], [Math.PI / 2, 0, 0], 8); }
    }
  };
  batten(at3(FX, GROUND + TIN - 0.026, NEAR), at3(FX, GROUND + TIN - 0.026, FAR), 0.056, 0.058, TOWARD.left);
  batten(at3(FX, GROUND + OUT, 3.62), at3(FX, GROUND + OUT, FAR), 0.05, 0.022, TOWARD.left);
  batten(at3(FX, GROUND + OUT, NEAR), at3(FX, GROUND + OUT, 2.98), 0.05, 0.022, TOWARD.left);
  // Down the side wall it slopes as the stair over it does, clear of the coral and stopped under the gallery's beam.
  {
    const y = (x) => GROUND + OUTBY + ((OUT - OUTBY) * (x - BX)) / (FX - BX), lean = Math.atan((OUT - OUTBY) / (FX - BX));
    batten(at3(2.02, y(2.02), NEAR), at3(BX + 0.02, y(BX + 0.02), NEAR), 0.05, 0.022, TOWARD.back, -lean);
  }
  // A kicking board along the foot of either side wall, scraped by nine hundred years of shoes.
  for (const [d, yaw, x0] of [[NEAR, TOWARD.back, 1.0], [FAR, TOWARD.door, FX - 0.04]]) maker(pile, new THREE.Matrix4().makeRotationY(yaw).setPosition(...at3((BX + x0) / 2, GROUND + 0.05, d))).box(C.oak, x0 - BX, 0.1, 0.018, [0, 0, 0.009], undefined, 0.006);
  // Cracks, each a dark thread with a pale lip where the wash has lifted along it, branching as it goes. `to(u, v, z)` a
  // point of the wall z before its face; [u, v, bearing, long] as the pictures have them, up from the wall's foot.
  const cracked = (to, list, seed) => {
    const thread = (m, line, wide, off, z) => {
      const pos = [], uv = [];
      for (let k = 0; k + 1 < line.length; k += 1) {
        const [p, q] = [line[k], line[k + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, n = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l], w = (i) => wide * (1 - i / line.length) * (0.6 + 0.8 * scatter(seed + i * 3.1 + p[0]));
        const at = ([u, v], s) => to(u + n[0] * s + off, v + n[1] * s - off, z);
        const [w0, w1] = [w(k), k + 2 === line.length ? 0.0001 : w(k + 1)];
        for (const c of [at(p, -w0), at(q, -w1), at(q, w1), at(p, -w0), at(q, w1), at(p, w0)]) { pos.push(...c); uv.push(0, 0); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      const face = new THREE.Vector3(...to(0, 0, 1)).sub(new THREE.Vector3(...to(0, 0, 0)));
      if (new THREE.Vector3().fromBufferAttribute(g.attributes.normal, 0).dot(face) < 0) { for (let i = 0; i < pos.length; i += 9) for (let j = 0; j < 3; j += 1) [pos[i + 3 + j], pos[i + 6 + j]] = [pos[i + 6 + j], pos[i + 3 + j]]; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); }
      put(m, g, [0, 0, 0]);
    };
    const run = (u, v, a, n, wide, s) => {
      const line = [[u, v]];
      for (let j = 0; j < n; j += 1) {
        u += Math.cos(a) * 0.045;
        v += Math.sin(a) * 0.045;
        line.push([u, v]);
        a += (scatter(s + j * 3.3) - 0.5) * 1.15;
        if (n > 9 && scatter(s + j * 7.7) > 0.86) run(u, v, a + (scatter(j + s) > 0.5 ? 0.8 : -0.8), Math.floor(n * 0.42), wide * 0.6, s + 40 + j);
      }
      thread(C.coat, line, wide * 1.5, 0.0012, 0.0008);
      thread(C.hair, line, wide, 0, 0.0014);
    };
    for (const [u, v, a, long] of list) run(u, v, a, Math.round(long / 0.045), 0.0021, seed + u * 91 + v * 37);
  };
  if (!plain) {
    cracked((d, y, z) => at3(FX - z, GROUND + y, d + 0.5), CRACKS, 1);
    cracked((x, y, z) => at3(FX - x, GROUND + y, NEAR + z), NEAR_CRACKS, 3);
    cracked((x, y, z) => at3(BX + x, GROUND + y, FAR - z), FAR_CRACKS, 5);
    // Somebody's reckoning, by the door.
    put(C.pencil, new THREE.PlaneGeometry(0.62, 0.242).rotateY(Math.PI), at3(-2.75, GROUND + 1.55, NEAR + 0.003));
  }
  // Along the wall under the balcony what the club has to say for itself, painted large and long ago.
  put(C.motto, new THREE.PlaneGeometry(5.3, 0.42), at3(-0.87, GROUND + 1.5, FAR - 0.0024));
  // The iron plates of the rods that tie the walls together, a star of ribs on each and a great square nut.
  const tie = (at, yaw) => {
    const F = maker(pile, new THREE.Matrix4().makeRotationY(yaw).setPosition(...at));
    F.turned(C.iron, [[0.115, 0], [0.115, 0.01], [0.1, 0.016], [0.05, 0.02], [0.036, 0.034], [0, 0.034]], [0, 0, 0], [Math.PI / 2, 0, 0], 28);
    for (let k = 0; k < 4; k += 1) F.box(C.iron, 0.2, 0.017, 0.016, [0, 0, 0.018], [0, 0, (k * Math.PI) / 4 + 0.2], 0.004);
    F.box(C.steel, 0.04, 0.04, 0.026, [0, 0, 0.045], [0, 0, 0.4], 0.005);
    F.turned(C.steel, [[0.013, 0], [0.013, 0.014], [0, 0.017]], [0, 0, 0.056], [Math.PI / 2, 0, 0], 12);
  };
  for (const x of [-2.9, -0.4, 1.6]) tie(at3(x, MID - 0.36, FAR), TOWARD.door);
  for (const [x, y] of [[-2.2, GROUND + 2.12], [0.5, GROUND + 2.12]]) tie(at3(x, y, NEAR), TOWARD.back);
  // Air for the boards: a brass grille let into the far wall's foot.
  {
    const F = maker(pile, new THREE.Matrix4().setPosition(...at3(1.35, GROUND + 0.27, FAR)));
    F.box(C.black, 0.44, 0.16, 0.004, [0, 0, 0.002]);
    for (const [w, h, x, y] of [[0.5, 0.026, 0, 0.092], [0.5, 0.026, 0, -0.092], [0.026, 0.16, -0.237, 0], [0.026, 0.16, 0.237, 0]]) F.box(C.brass, w, h, 0.012, [x, y, 0.006], undefined, 0.004);
    for (let k = 0; k < 15; k += 1) F.box(C.brass, 0.011, 0.162, 0.006, [-0.204 + k * 0.029, 0, 0.006], [0, 0.5, 0]);
    for (const x of [-1, 1]) for (const y of [-1, 1]) F.turned(C.steel, [[0.005, 0], [0, 0.003]], [x * 0.237, y * 0.092, 0.012], [Math.PI / 2, 0, 0], 8);
  }

  // The court's floor, sprung maple under nine hundred years of polish. It mirrors the court: what a
  // look off it meets is worked out from the room's own shape, so the mirror needs no second drawing.
  const maple = paint('#FFFFFF', { rough: 0.8 });       // its gloss is worked out below, not by the lamps
  maple.map = oakBoards;
  const courtFloor = sunned(maple, zone.court, {
    name: 'floor ', uniforms: { frontMap: { value: frontMap }, nearMap: { value: nearMap }, farMap: { value: farMap }, ...(lime ? { marksTile: lime.tiles.marksTile } : {}) }, funcs: (lime ? 'uniform sampler2D marksTile;\n' : '') + SEEN, more: `
  float polish = 0.78 + 0.22 * noise(vInRoom.xz * 2.3) - 0.3 * smoothstep(0.55, 0.85, noise(vInRoom.xz * vec2(1.3, 1.9) + 4.0));
  vec3 toBall = ballAt - vInRoom;
  float near2 = max(dot(toBall, toBall), 6e-4);
  if (toBall.y > 0.0) diffuseColor.rgb *= 1.0 - min(0.8, 0.62 / (1.0 + 2.2 * toBall.y) * exp(-dot(toBall.xz, toBall.xz) / (0.0011 + 0.004 * toBall.y)));
  vec2 at = vInRoom.xz;
${lime ? `  {
    // Each strip's own seam, its arris rubbed; then the ball's marks and the soles', most where the game is played from.
    float across = fwidth(at.y), seam = abs(fract(-at.y / ${f(2.28 / mapleStrips)} + 0.5) - 0.5) * ${f(2.28 / mapleStrips)}, near3 = 1.0 - smoothstep(0.002, 0.012, across);
    diffuseColor.rgb *= 1.0 - 0.6 * near3 * (1.0 - smoothstep(0.0005, 0.0011 + across, seam));
    diffuseColor.rgb *= 1.0 + 0.16 * near3 * (1.0 - smoothstep(0.0, 0.002, abs(seam - 0.0026)));
    float trod = 0.34 + 0.6 * exp(-dot(at - vec2(${f(SHORT)}, -5.3), at - vec2(${f(SHORT)}, -5.3)) / 3.2);
    vec3 m1 = texture2D(marksTile, at / 1.9 + 0.2).rgb, m2 = texture2D(marksTile, mat2(0.6, 0.8, -0.8, 0.6) * at / 2.7).rgb;
    float on1 = smoothstep(m1.g - 0.05, m1.g + 0.05, trod), on2 = smoothstep(m2.g - 0.05, m2.g + 0.05, trod);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.024, 0.022), 0.55 * max(m1.r * on1, m2.r * on2));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.46, 0.3), 0.4 * max(m1.b * on1, m2.b * on2));
    polish -= 0.3 * max(m1.b * on1, m2.b * on2);
  }` : ''}
  // Its red lines, worn thinnest where feet turn.
  float worn = 0.74 + 0.26 * noise(at * 23.0) - 0.45 * smoothstep(0.6, 0.8, noise(at * 5.0));
  float px = fwidth(at.x) + fwidth(at.y);
  float mid = at.y + ${f((NEAR + FAR) / 2)};
  float mark = 1.0 - smoothstep(0.025 - px, 0.025 + px, abs(at.x - ${f(SHORT)}));
  if (at.x < ${f(SHORT)}) mark = max(mark, 1.0 - smoothstep(0.025 - px, 0.025 + px, abs(mid)));
  vec2 boxed = vec2(${f(SHORT)} - at.x, abs(mid) - ${f((FAR - NEAR) / 2 - 1.6)});
  if (boxed.x > 0.0 && boxed.x < 1.62) mark = max(mark, 1.0 - smoothstep(0.025 - px, 0.025 + px, abs(boxed.y)));
  if (boxed.y > 0.0) mark = max(mark, 1.0 - smoothstep(0.025 - px, 0.025 + px, abs(boxed.x - 1.6)));
  // Scuffed grey about the T and in the service boxes; dark along the walls.
  float feet = exp(-dot(at - vec2(${f(SHORT)}, -5.25), at - vec2(${f(SHORT)}, -5.25)) / 1.6);
  polish -= 0.22 * feet * noise(at * 9.0);
  diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.8, 0.7, 0.55) * (0.86 + 0.2 * feet), vec3(0.36, 0.02, 0.012), mark * max(worn, 0.0));
  // Each strip lies a hair off level, so it breaks what it shows.
  float strip = floor(-at.y / ${f(2.28 / mapleStrips)});
  vec3 up = normalize(vec3((noise(at.yx * vec2(9.0, 2.0) + strip) - 0.5) * 0.006, 1.0, (grain(vec2(strip, 3.0)) - 0.5) * 0.007 + (noise(at.yx * vec2(60.0, 4.0)) - 0.5) * 0.004));
  vec3 cam = (toRoom * vec4(cameraPosition, 1.0)).xyz;
  vec3 look = normalize(vInRoom - cam);
  vec3 way = reflect(look, up);
  way.y = max(way.y, 0.01);
  vec3 seen = seenIn(vInRoom, way, 1.0 + 1.2 * (1.0 - polish));
  for (int k = 0; k < 3; k++) {
    vec3 to = lampAt[k] - vInRoom;
    float s = dot(to, way), off = length(to - way * s);
    if (s > 0.0) seen += vec3(3.2, 2.1, 1.05) * exp(-off * off / 0.006) + vec3(0.4, 0.22, 0.08) * exp(-off * off / 0.06);
  }
  // The coral's trunk, a leaning column to it.
  vec3 stem = vec3(-0.02, 4.1, -0.52), root = vec3(2.24, ${f(GROUND)}, -2.86), from = vInRoom - root;
  float sw = dot(way, stem), ss = dot(stem, stem), high = clamp((dot(stem, from) - sw * dot(way, from)) / (ss - sw * sw), 0.0, 1.0);
  float reach = dot(root + stem * high - vInRoom, way), wide = 0.19 + 0.12 * pow(1.0 - high, 6.0), miss = length(from + way * reach - stem * high);
  if (reach > 0.0) seen = mix(seen, vec3(0.2, 0.11, 0.045) * (0.6 + 0.7 * high), 0.85 - 0.85 * smoothstep(wide - 0.05 - 0.04 * reach, wide + 0.04 * reach, miss));
  float bs = dot(toBall, way);
  if (bs > 0.0) seen *= smoothstep(0.7, 1.15, length(toBall - way * bs) / ${f(BALL)});
  float graze = 1.0 - max(dot(-look, up), 0.0);
  float shine = (0.3 + 0.66 * pow(graze, 1.8)) * polish * (1.0 - 0.3 * mark);
  diffuseColor.rgb *= 1.0 - 0.75 * shine;
  totalEmissiveRadiance += seen * shine;
` });
  const boardsAt = (m, x0, x1, d0, d1, y, across = false) => cut(m, [[x0, d0], [x1, d0], [x1, d1], [x0, d1]], [], (x, d) => at3(x, y, d), (x, d) => (across ? [x, d] : [d, x]), [0, 1, 0]);
  boardsAt(courtFloor, BX, FX, NEAR, FAR, GROUND + FLOOR_UP);

  // The glass wall at its back: five panes in steel shoes, stiffened by fins, a door standing open in it.
  const paneOf = new THREE.ShaderMaterial({
    uniforms: { ...own, toRoom: { value: ctx.toRoom }, frontMap: { value: frontMap }, nearMap: { value: nearMap }, farMap: { value: farMap }, lampAt: { value: COURT_LAMPS.concat([[-1, 1.8, -6.0], [1, -1, -3.2], [0.3, -4.3, -5.6]]).map((p) => new THREE.Vector3(...p)) }, lampTint: { value: zone.court.lamps }, lampReach: { value: [1.5, 1.5, 1.5, 3.4, 2.4, 1.9] }, sky: { value: zone.court.sky }, bounce: { value: new THREE.Color('#24160C') } },
    vertexShader: 'uniform mat4 toRoom; varying vec3 vAt; varying vec3 vCam; void main() { vAt = (toRoom * modelMatrix * vec4(position, 1.0)).xyz; vCam = (toRoom * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: '#define SUNLOW 1.9\nvarying vec3 vAt; varying vec3 vCam; uniform vec3 lampAt[6]; uniform vec3 lampTint[6]; uniform float lampReach[6]; uniform vec3 sky; uniform vec3 bounce; uniform vec3 sunTint;\n' + SKY + SEEN + `void main() {
      vec3 look = normalize(vAt - vCam);
      float graze = 1.0 - abs(look.x);
      vec3 seen = vec3(0.0);
      if (look.x < 0.0) {
        vec3 w = vec3(-look.x, look.y + 0.003 * (noise(vAt.zy * 1.7) - 0.5), look.z);
        seen = seenIn(vAt + vec3(0.01, 0.0, 0.0), w, 1.0);
      } else seen = vec3(0.10, 0.05, 0.02) + vec3(0.9, 0.5, 0.2) * exp(-30.0 * pow(vAt.y + look.y / max(look.x, 0.05) * 0.9 + 2.6, 2.0));
      float shine = 0.07 + 0.75 * pow(graze, 5.0);
      // Hands, breath and balls have been at it.
      float smear = 0.016 * noise(vAt.zy * vec2(22.0, 5.0)) * smoothstep(0.35, 0.8, noise(vAt.zy * 1.7)) * smoothstep(-2.7, -3.6, vAt.y);
      gl_FragColor = vec4(seen * shine + vec3(0.5, 0.42, 0.3) * smear, 0.1 + shine * 0.5 + smear);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true,
  });
  paneOf.opacity = 0.2;
  const top = -2.6;
  const edgeGlass = lay(paint('#4E8C74', { rough: 0.1, emissive: '#0C2A20' }), 'court');
  const paneAt = (d0, d1, y0 = GROUND + 0.02, y1 = top) => {
    put(paneOf, new THREE.PlaneGeometry(d1 - d0, y1 - y0).rotateY(Math.PI / 2), at3(BX, (y0 + y1) / 2, (d0 + d1) / 2));
    for (const d of [d0, d1]) box(edgeGlass, 0.01, y1 - y0, 0.004, at3(BX, (y0 + y1) / 2, d));
    box(edgeGlass, 0.012, 0.004, d1 - d0, at3(BX, y1, (d0 + d1) / 2));
  };
  const JOINTS = [NEAR + 0.01, 3.5, 4.42, DOOR.d0, DOOR.d1, 7.42, FAR - 0.01];
  JOINTS.slice(0, -1).forEach((d, k) => { if (k !== 3) paneAt(d + 0.004, JOINTS[k + 1] - 0.004); });
  paneAt(DOOR.d0 + 0.004, DOOR.d1 - 0.004, GROUND + 2.12);
  for (const d of JOINTS) {
    // A fin of glass on the lane's side with steel plates bolted through it.
    if (d > NEAR + 0.1 && d < FAR - 0.1) { put(paneOf, new THREE.PlaneGeometry(0.12, top - GROUND), at3(BX - 0.07, (GROUND + top) / 2, d)); put(edgeGlass, new THREE.BoxGeometry(0.004, top - GROUND, 0.012), at3(BX - 0.13, (GROUND + top) / 2, d)); }
    for (const y of [GROUND + 0.09, top - 0.09]) {
      box(C.steel, 0.026, 0.11, 0.11, at3(BX, y, Math.min(FAR - 0.06, Math.max(NEAR + 0.06, d))));
      turned(C.brass, [[0, 0.009], [0.014, 0.006], [0.02, 0]], at3(BX + 0.013, y, Math.min(FAR - 0.06, Math.max(NEAR + 0.06, d))), [0, 0, -Math.PI / 2], 6);
    }
  }
  box(C.steel, 0.04, 0.035, FAR - NEAR, at3(BX, top + 0.012, (NEAR + FAR) / 2), undefined, 0.008);
  box(C.red, 0.022, 0.05, FAR - NEAR, at3(BX, GROUND + 2.13, (NEAR + FAR) / 2));
  box(C.steel, 0.045, 0.03, DOOR.d0 - NEAR, at3(BX, GROUND + 0.012, (NEAR + DOOR.d0) / 2), undefined, 0.006);
  box(C.steel, 0.045, 0.03, FAR - DOOR.d1, at3(BX, GROUND + 0.012, (FAR + DOOR.d1) / 2), undefined, 0.006);
  // The door, swung right back into the court, flat along the glass.
  put(paneOf, new THREE.PlaneGeometry(1.28, 2.06).rotateY(Math.PI / 2), at3(BX + 0.05, GROUND + 1.06, DOOR.d1 + 0.68));
  for (const d of [0.04, 1.32]) box(edgeGlass, 0.012, 2.06, 0.006, at3(BX + 0.05, GROUND + 1.06, DOOR.d1 + d));
  for (const y of [GROUND + 0.25, GROUND + 1.85]) box(C.steel, 0.05, 0.14, 0.16, at3(BX + 0.03, y, DOOR.d1 + 0.08), undefined, 0.01);
  turned(C.brass, [[0.05, 0], [0.05, 0.006], [0.042, 0.012], [0.03, 0.006], [0, 0.005]], at3(BX + 0.057, GROUND + 1.05, DOOR.d1 + 1.22), [0, 0, -Math.PI / 2]);

  // Three lamps in cages under the lid, green enamel over white.
  const caged = (m, [x, y, z], drop, k = 1) => {
    const { bar, turned, bent } = maker(pile, null, 0.0014);
    bar(m.iron, [x, y + 0.12 * k, z], [x, y + drop, z], 0.011);
    turned(m.brass, [[0.03, 0.17], [0.036, 0.13], [0.036, 0.08], [0.028, 0.06]].map(([r, h]) => [r * k, h * k]), [x, y, z]);
    turned(m.enamel, [[0.03, 0.135], [0.07, 0.125], [0.17, 0.07], [0.235, 0.005], [0.243, -0.004]].map(([r, h]) => [r * k, h * k]), [x, y, z]);
    turned(m.lining, [[0.241, -0.004], [0.233, 0], [0.168, 0.06], [0.07, 0.112], [0, 0.118]].map(([r, h]) => [r * k, h * k]), [x, y, z], undefined, undefined, true);
    put(bulb, globe(0.052 * k), [x, y - 0.005, z], [0, 0, 0], [1, 1.25, 1]);
    for (let j = 0; j < 5; j += 1) {
      const a = (j / 5) * TAU + x, at = (r, dy) => [x + Math.cos(a) * r * k, y + dy * k, z + Math.sin(a) * r * k];
      bent(m.iron, [at(0.2, 0.034), at(0.15, -0.03), at(0.11, -0.12), at(0.012, -0.155)], 0.0042 * k, 9, false, 6);
    }
    for (const [r, dy] of [[0.143, -0.03]]) put(m.iron, hoop(r * k, 0.004 * k, TAU, 0.0008).rotateX(Math.PI / 2), [x, y + dy * k, z]);
    turned(m.brass, [[0.02, 0.04], [0.02, 0.118]].map(([r, h]) => [r * k, h * k]), [x, y, z], undefined, 8);
  };
  for (const at of COURT_LAMPS) { caged(C, at, LID - at[1]); turned(C.brass, [[0.07, 0], [0.066, -0.02], [0.02, -0.035], [0, -0.035]].reverse(), [at[0], LID, at[2]]); }

  // The lid over its far half, plastered, and the great beam along its edge that carries the wall above.
  const lidOver = (m, x0, x1, d0, d1) => cut(m, [[x0, d0], [x1, d0], [x1, d1], [x0, d1]], [], (x, d) => at3(x, LID, d), (x, d) => [x, d], [0, -1, 0]);
  lidOver(C.plaster, BX, FX + 0.08, WELL.d1, FAR);
  lidOver(L.plaster, LOW.x0, WELL.x0, HEAD, WELL.d1);
  lidOver(L.plaster, LOW.x0, BX, WELL.d1, FAR + 0.1);
  // The drum's wall over the plan: d at x, and its line from one x to another.
  const drumAt = (x, r = DRUM.r) => DRUM.d - Math.sqrt(r * r - (x - DRUM.x) ** 2);
  const drum = (x0, x1, n = 24) => Array.from({ length: n + 1 }, (_, k) => { const x = x0 + ((x1 - x0) * k) / n; return [x, drumAt(x)]; });
  const clubPlan = [[LOW.x0, FAR + 0.1], [LOW.x1, FAR + 0.1], ...drum(LOW.x1, LOW.x0)];
  cut(K.plaster, clubPlan, [], (x, d) => at3(x, LID, d), (x, d) => [x, d], [0, -1, 0]);
  lidOver(C.plaster, BX, LOW.x1, FAR, FAR + 0.1);
  box(K.oakDark, LOW.x1 - LOW.x0, 0.07, 0.22, at3((LOW.x0 + LOW.x1) / 2, LID - 0.035, 9.75), undefined, 0.02);   // shallow, for it passes over the stair's head
  for (const x of [-4.6, -3.2, -1.7, -0.2, 1.3, 2.7]) box(K.oakDark, 0.12, 0.055, drumAt(x) - 9.75, at3(x, LID - 0.0275, (drumAt(x) + 9.75) / 2), undefined, 0.014);
  // Shallow beams across the court's lid, and boarding between them.
  for (const x of [-3.75, -1.9, 0.1, 1.95]) box(C.oakDark, 0.1, 0.05, FAR - WELL.d1, at3(x, LID - 0.02, (FAR + WELL.d1) / 2), undefined, 0.01);
  box(C.oakDark, FX - LOW.x0, 0.06, 0.12, at3((FX + LOW.x0) / 2, LID - 0.02, FAR + 0.02), undefined, 0.01);
  // The great beam along the lid's edge, which carries the wall above and the roof's near end: from the lane's
  // wall to the wall the ball is played to, on a stepped corbel at either end.
  box(C.oakDark, FX - LOW.x0, 0.2, 0.2, at3((FX + LOW.x0) / 2, LID - 0.1, WELL.d1 + 0.08), undefined, 0.024);
  box(C.oak, FX - LOW.x0, 0.035, 0.23, at3((FX + LOW.x0) / 2, LID - 0.045, WELL.d1 + 0.08), undefined, 0.008);
  for (const [x, s] of [[FX, -1], [LOW.x0, 1]]) corbel(C.oak, at3(x, LID - 0.2, WELL.d1 + 0.08), s > 0 ? 0 : Math.PI, 0.26, 0.34, 0.18);

  ///////////////
  // The well: its upper walls, the roof, the great window
  ///////////////

  const roofAt = (x) => ROOF.ridge - PITCH * Math.abs(x - ROOF.mid);
  // The wall over the lid, with the window in it.
  const arch = [];
  for (let k = 0; k <= 32; k += 1) arch.push([WINDOW.x + Math.cos((k / 32) * Math.PI) * WINDOW.half, WINDOW.spring + Math.sin((k / 32) * Math.PI) * WINDOW.half]);
  const opening = [[WINDOW.x + WINDOW.half, WINDOW.sill], ...arch, [WINDOW.x - WINDOW.half, WINDOW.sill]];
  const gable = (low) => [[WELL.x0, low], [WELL.x1, low], [WELL.x1, ROOF.eave], [ROOF.mid, ROOF.ridge], [WELL.x0, ROOF.eave]];
  const flatUv = (u, v) => [u, v];
  cut(G.plaster, gable(LID), [opening], (x, y) => at3(x, y, WELL.d1), flatUv, [0, 0, 1]);
  cut(G.plaster, [[HEAD, LID], [WELL.d1, LID], [WELL.d1, ROOF.eave], [CANT[2], ROOF.eave], [CANT[2], -0.1], [HEAD, -0.1]], [], (d, y) => at3(WELL.x0, y, d), flatUv, [1, 0, 0]);
  // Its deep reveal, a moulded oak surround, and its sill.
  brink(opening, G.oak, (x, y, z) => at3(x, y, WELL.d1 + z), 0.16);
  G.oak.side = THREE.DoubleSide;
  const round = (r, y0) => [at3(WINDOW.x + r, y0, WELL.d1 - 0.02), at3(WINDOW.x + r, 1.5, WELL.d1 - 0.02), ...Array.from({ length: 15 }, (_, k) => at3(WINDOW.x + Math.cos((k / 14) * Math.PI) * r, WINDOW.spring + Math.sin((k / 14) * Math.PI) * r, WELL.d1 - 0.02)), at3(WINDOW.x - r, 1.5, WELL.d1 - 0.02), at3(WINDOW.x - r, y0, WELL.d1 - 0.02)];
  far.bent(G.oak, round(WINDOW.half + 0.07, WINDOW.sill), 0.06, 30);
  box(G.oak, WINDOW.half * 2 + 0.5, 0.07, 0.2, at3(WINDOW.x, WINDOW.sill - 0.035, WELL.d1 - 0.08), undefined, 0.014);
  box(G.oakDark, WINDOW.half * 2 + 0.36, 0.09, 0.09, at3(WINDOW.x, WINDOW.sill - 0.115, WELL.d1 - 0.045), undefined, 0.02);
  // Its glass, and its iron.
  const outLook = (name, body) => new THREE.ShaderMaterial({
    uniforms: { ...own, toRoom: { value: ctx.toRoom } },
    vertexShader: 'uniform mat4 toRoom; varying vec3 vAt; varying vec3 vCam; void main() { vAt = (toRoom * modelMatrix * vec4(position, 1.0)).xyz; vCam = (toRoom * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vAt; varying vec3 vCam;\n' + SKY + 'void main() { vec3 d = normalize(vAt - vCam); vec3 seen;\n' + body + '\n gl_FragColor = vec4(seen, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  });
  const windowGlass = outLook('window', `
      vec3 bent = normalize(d + 0.006 * vec3(noise(vAt.xy * 5.0) - 0.5, noise(vAt.xy * 5.0 + 9.0) - 0.5, 0.0));
      seen = beyond(vAt, bent, -0.7) * mix(vec3(1.0), stain(vAt.xy), 0.85);
      seen *= 0.62 + 0.38 * casement(vAt.xy, 0.09);`);
  cut(windowGlass, opening, [], (x, y) => at3(x, y, WELL.d1 + 0.07), flatUv, [0, 0, 1]);
  const lead = WELL.d1 + 0.045;
  for (const u of [-1.6, -0.8, 0, 0.8, 1.6]) far.box(G.iron, 0.04, WINDOW.spring - WINDOW.sill, 0.06, at3(WINDOW.x + u, (WINDOW.spring + WINDOW.sill) / 2, lead), undefined, 0.01);
  far.box(G.iron, WINDOW.half * 2, 0.032, 0.05, at3(WINDOW.x, 1.5, lead), undefined, 0.008);
  far.box(G.iron, WINDOW.half * 2, 0.06, 0.08, at3(WINDOW.x, WINDOW.spring, lead), undefined, 0.014);
  for (const r of [0.8, 1.6]) put(G.iron, hoop(r, 0.022, Math.PI, HIGH_UP), at3(WINDOW.x, WINDOW.spring, lead));
  for (let k = 1; k < 6; k += 1) {
    const a = (k / 6) * Math.PI;
    far.bar(G.iron, at3(WINDOW.x + Math.cos(a) * 0.8, WINDOW.spring + Math.sin(a) * 0.8, lead), at3(WINDOW.x + Math.cos(a) * 2.4, WINDOW.spring + Math.sin(a) * 2.4, lead), 0.015);
    for (const r of [1.6]) far.turned(G.brass, [[0, 0.03], [0.02, 0.026], [0.036, 0.012], [0.04, 0]], at3(WINDOW.x + Math.cos(a) * r, WINDOW.spring + Math.sin(a) * r, lead - 0.02), [Math.PI / 2, 0, 0]);
  }
  // The beam under it that carries it over the court, and its dentils.
  far.box(G.oak, WELL.x1 - WELL.x0, 0.24, 0.12, at3(ROOF.mid, LID + 0.12, WELL.d1 - 0.06), undefined, 0.02);
  far.box(G.oakDark, WELL.x1 - WELL.x0, 0.05, 0.17, at3(ROOF.mid, LID + 0.27, WELL.d1 - 0.085), undefined, 0.014);
  for (let k = 0; k < 18; k += 1) far.box(G.oakDark, 0.1, 0.07, 0.05, at3(WELL.x0 + 0.2 + k * 0.388, LID + 0.205, WELL.d1 - 0.14));
  far.box(G.oak, 0.03, 0.24, WELL.d1 - HEAD, at3(WELL.x0 + 0.015, LID + 0.12, 3.28), undefined, 0.008);
  // Between the beam and the sill, a row of the ship's own roundels, set in where nobody could say who set them.
  for (let k = 0; k < 7; k += 1) if (k !== 5) shipRoundel(G, 0.2, at3(ROOF.mid + (k - 3) * 0.72, 0.05, WELL.d1 - 0.004), TOWARD.door, false);
  // One has gone out, and hangs by its wire out of its hole.
  {
    const x = ROOF.mid + 2 * 0.72, F = maker(pile, new THREE.Matrix4().setPosition(...at3(x, 0.05, WELL.d1 - 0.004)), 0.002);
    F.turned(G.black, [[0.1, 0.001], [0, 0.0012]], [0, 0, 0], [Math.PI / 2, 0, 0]);
    F.turned(G.brass, [[0.1, 0], [0.112, 0.006], [0.104, 0.014], [0.096, 0.004]], [0, 0, 0], [Math.PI / 2, 0, 0]);
    F.bent(G.black, [[-0.02, 0.03, 0.002], [-0.03, 0.0, 0.05], [0.0, -0.06, 0.06], [0.015, -0.13, 0.045]], 0.0045, 16, false, 6);
    F.bent(G.copper, [[0.03, 0.02, 0.002], [0.045, -0.02, 0.04], [0.03, -0.08, 0.05], [0.02, -0.13, 0.045]], 0.0035, 16, false, 6);
    const { frame, lens: glass } = roundel(0.2, 0.018), tipped = [0.16, 0, 0.42];
    F.put(G.fins, frame, [0.02, -0.19, 0.03], tipped);
    F.put(G.hide, glass, [0.02, -0.19, 0.032], tipped);
  }

  // The roof: iron bars on two trusses, old glass between them, the sky over it.
  const roofGlass = outLook('roof', `
      d.y = max(d.y, 0.02);
      seen = through(vAt, d, -0.5);
      float u = abs(fract(-vAt.z / ${f(ROOF.bar)} + 0.5) - 0.5) * 2.0;
      float soot = (1.0 - smoothstep(0.05, 0.5, u)) * (0.3 + 0.5 * noise(vAt.xz * 14.0)) + 0.16 * noise(vAt.xz * vec2(5.0, 40.0));
      seen = mix(seen, vec3(0.12, 0.05, 0.02), clamp(soot, 0.0, 0.7));`);
  const lean = Math.atan(PITCH), slant = Math.hypot(3.5, ROOF.ridge - ROOF.eave);
  const roofSpot = (s, v, d, off = 0) => at3(ROOF.mid + s * (v * 3.5 - Math.sin(lean) * off), ROOF.ridge - v * (ROOF.ridge - ROOF.eave) - Math.cos(lean) * off, d);
  for (const s of [-1, 1]) {
    const turn = [0, 0, -s * lean], mid = 3;
    cut(roofGlass, [[0, 0.5], [1, 0.5], [1, WELL.d1], [0, WELL.d1]], [], (v, d) => roofSpot(s, v, d), flatUv, [-s * Math.sin(lean), -Math.cos(lean), 0]);
    for (const [v, w, h] of [[ROOF.v0, 0.05, 0.07], [(ROOF.v0 + ROOF.v1) / 2, 0.036, 0.05], [ROOF.v1, 0.05, 0.12]]) far.box(G.iron, w, h, WELL.d1 - 0.5, roofSpot(s, v, mid, 0.03), turn, 0.006);
    for (let d = 1; d < 5.4; d += ROOF.bar) far.box(G.iron, slant, 0.045, 0.026, roofSpot(s, 0.5, d, 0.02), turn);
    // The eaves: a deep oak cornice with a lip.
    far.box(G.oak, 0.16, 0.2, WELL.d1 - 1.4, at3(ROOF.mid + s * 3.42 - (s > 0 ? 0.08 : 0), ROOF.eave - 0.02, (WELL.d1 + 1.4) / 2), undefined, 0.02);
    far.box(G.oakDark, 0.24, 0.05, WELL.d1 - 1.4, at3(ROOF.mid + s * 3.38 - (s > 0 ? 0.08 : 0), ROOF.eave + 0.1, (WELL.d1 + 1.4) / 2), undefined, 0.014);
    for (const [d, off] of [[0.53, 0.09], [5.47, 0.09]]) far.box(G.oak, slant, 0.14, 0.07, roofSpot(s, 0.5, d, off), turn, 0.014);
  }
  far.box(G.oak, 0.14, 0.16, WELL.d1 - 0.5, at3(ROOF.mid, ROOF.ridge - 0.07, 3), undefined, 0.03);
  for (const d of TRUSS) {
    for (const s of [-1, 1]) {
      const turn = [0, 0, -s * lean], w = s > 0 ? FX : WELL.x0, on = (out, y, d2 = d) => at3(w - s * out, ROOF.eave + y, d2);   // a point `out` from the wall it stands against
      far.box(G.iron, slant, 0.022, 0.095, roofSpot(s, 0.5, d, 0.12), turn, 0.005);
      far.box(G.iron, slant, 0.09, 0.02, roofSpot(s, 0.5, d, 0.08), turn, 0.005);
      // Its foot: an iron post on a plate bolted to the wall, standing on a stepped stone let into it; a brace from there up to the rafter.
      far.box(G.iron, 0.014, 1.02, 0.15, on(0.007, -0.6));
      far.box(G.iron, 0.05, 1.0, 0.05, on(0.036, -0.59));
      corbel(G.stone, on(0, -1.09), s > 0 ? Math.PI : 0, 0.17, 0.27, 0.2);
      const reach = w - s * 0.98;
      far.bent(G.iron, [on(0.05, -1.0), on(0.12, -0.52), on(0.44, -0.12), at3(reach, roofAt(reach) - 0.15, d)], 0.024, 8);
      for (const y of [-1.0, -0.7, -0.24]) for (const q of [-0.052, 0.052]) far.turned(G.brass, [[0, 0.016], [0.013, 0.012], [0.017, 0]], on(0.013, y, d + q), [0, 0, (s * Math.PI) / 2]);
      far.bar(G.iron, at3(ROOF.mid, ROOF.eave + 0.42, d), at3(ROOF.mid + s * 1.75, roofAt(ROOF.mid + 1.75) - 0.1, d), 0.014);
    }
    far.bar(G.iron, at3(WELL.x0 + 0.1, ROOF.eave + 0.02, d), at3(FX - 0.02, ROOF.eave + 0.02, d), 0.016);
    far.bar(G.iron, at3(ROOF.mid, ROOF.eave, d), at3(ROOF.mid, ROOF.ridge - 0.1, d), 0.014);
    // Cast scrolls in the angle of each brace, brass collars where the rods meet the rafters, a pendant from the king rod.
    for (const s of [-1, 1]) {
      const w = s > 0 ? FX : WELL.x0, spot = (out, y) => at3(w - s * out, ROOF.eave + y, d);
      for (const [out, y, r] of [[0.17, -0.2, 0.082], [0.36, -0.03, 0.062], [0.09, -0.4, 0.045]]) put(G.iron, hoop(r, 0.008, TAU, 0.002), spot(out, y));
      far.bent(G.iron, [spot(0.06, -0.72), spot(0.16, -0.62), spot(0.18, -0.48), spot(0.1, -0.46), spot(0.09, -0.54)], 0.007, 14);
      const x = ROOF.mid + s * 1.75;
      far.turned(G.brass, [[0.022, -0.03], [0.03, -0.02], [0.03, 0.02], [0.022, 0.03]], at3(x, roofAt(x) - 0.12, d), [0, 0, s * 0.9]);
      for (const v of [0.16, 0.34, 0.66, 0.84]) far.turned(G.brass, [[0.015, 0], [0.012, 0.007], [0, 0.011]], roofSpot(s, v, d, 0.136), [Math.PI, 0, -s * lean], 8);
    }
    far.turned(G.brass, [[0.016, 0.02], [0.034, 0.0], [0.045, -0.04], [0.036, -0.08], [0.014, -0.1], [0.024, -0.125], [0.012, -0.16], [0, -0.2]].reverse(), at3(ROOF.mid, ROOF.eave - 0.02, d));
    far.turned(G.brass, [[0.016, -0.14], [0.034, -0.12], [0.034, -0.07], [0.022, -0.04], [0.022, 0.04], [0.034, 0.07], [0.034, 0.12], [0.016, 0.14]], at3(ROOF.mid, ROOF.eave + 0.02, d), [0, 0, Math.PI / 2]);
    put(G.iron, hoop(0.16, 0.014, TAU, HIGH_UP), at3(ROOF.mid, ROOF.eave + 0.42, d));
  }

  // On the left wall the honours board, a roundel beside it and a row of small ones over it.
  const framed = (m, map, w, h, at, yaw, { mat = null, bevel = 0.06, glow = '#2A1A0C', rough = 0.35, where, proud = 0.045 }) => {
    const F = maker(pile, new THREE.Matrix4().makeRotationY(yaw).setPosition(...at));
    const face = paint('#FFFFFF', { rough, emissive: glow });
    face.map = face.emissiveMap = map;
    const uv = mat ?? [0, 0, 1, 1];
    const plate = new THREE.PlaneGeometry(w, h);
    for (let i = 0; i < 4; i += 1) plate.attributes.uv.setXY(i, uv[0] + uv[2] * plate.attributes.uv.getX(i), uv[1] + uv[3] * plate.attributes.uv.getY(i));
    F.put(where ?? lay(face, m === G ? 'gallery' : m === C ? 'court' : m === L ? 'lane' : 'club'), plate, [0, 0, 0.014]);
    for (const s of [-1, 1]) {
      F.box(m.oakRed, bevel, h + bevel * 2, proud, [s * (w / 2 + bevel / 2), 0, proud / 2], undefined, 0.012);
      F.box(m.oakRed, w, bevel, proud, [0, s * (h / 2 + bevel / 2), proud / 2], undefined, 0.012);
      F.box(m.brass, 0.005, h + 0.004, 0.006, [s * (w / 2 - 0.0015), 0, 0.017]);
      F.box(m.brass, w + 0.004, 0.005, 0.006, [0, s * (h / 2 - 0.0015), 0.017]);
      if (w < 1) continue;
      F.box(m.brass, 0.008, h, 0.012, [s * (w / 2 - 0.004), 0, 0.02]);
      F.box(m.brass, w, 0.008, 0.012, [0, s * (h / 2 - 0.004), 0.02]);
    }
  };
  behind(WELL.x0 + 0.006, 1.2, 3.52, 3.3, 2.7, TOWARD.right);
  {
    const gilt = paint('#FFFFFF', { rough: 0.3, emissive: '#6A5228' });
    gilt.map = gilt.emissiveMap = gilt.bumpMap = honoursPicture();
    gilt.bumpScale = 1.4;
    const F = maker(pile, new THREE.Matrix4().makeRotationY(TOWARD.right).setPosition(...at3(WELL.x0 + 0.004, 0.2, 3.52)));
    honours(F, G, lay(gleam(gilt, 0.25, false), 'gallery'));
    for (const x of [-0.62, 0.62]) pictureLamp(F, G, bulb, x, 1.93, 0.17);
    // In the break of its pediment two gilt rackets crossed, and the ball.
    for (const s of [-1, 1]) racketOf(maker(pile, new THREE.Matrix4().makeRotationY(TOWARD.right).setPosition(...at3(WELL.x0 + 0.004, 0.2, 3.52)).multiply(new THREE.Matrix4().makeRotationZ(s * 0.62).setPosition(0, 2.08, 0.07 + s * 0.012)).multiply(new THREE.Matrix4().makeScale(0.8, 0.8, 0.8)), 0.003), G, { sides: 22, a: 0.075, b: 0.095, shaft: 0.16, wood: 'brass', r: 0.0095, grip: 'brass', gut: 'gut', whip: 'brass', collar: 'brass' });
    F.put(G.brass, globe(0.045, 0.0005), [0, 2.11, 0.115]);
    // Two cups that have been stood on its shelf and never moved again.
    for (const [x, k] of [[-1.225, 0.8], [1.225, 0.62]]) { F.turned(G.black, [[0.05, 0], [0.05, 0.03], [0.036, 0.04]].map(([r, y]) => [r * k, y * k]), [x, 0.128, 0.098]); F.turned(G.silver, [[0.034, 0.04], [0.014, 0.06], [0.01, 0.09], [0.02, 0.1], [0.045, 0.135], [0.058, 0.18], [0.057, 0.22], [0.064, 0.24], [0.055, 0.236], [0.05, 0.18], [0, 0.14]].map(([r, y]) => [r * k, y * k]), [x, 0.128, 0.098]); for (const s of [-1, 1]) F.bent(G.silver, [[0.055, 0.215], [0.088, 0.224], [0.092, 0.185], [0.05, 0.15]].map(([u, y]) => [x + s * u * k, 0.128 + y * k, 0.098]), 0.004 * k, 14, false, 7); }
  }
  // About the great window a surround of old stone, a circle of the ship's own cut in its key, and a banner beside it.
  {
    const F = maker(pile, new THREE.Matrix4().setPosition(...at3(0, 0, WELL.d1)), 0.002);
    voussoirs(F, G, WINDOW.x, WINDOW.spring, WINDOW.half + 0.12, 17, 0.075);
    for (const s of [-1, 1]) quoins(F, G, WINDOW.x + s * (WINDOW.half + 0.12), WINDOW.sill, WINDOW.spring, s, 0.075);
    const cloth = paint('#FFFFFF', { rough: 0.92, side: THREE.DoubleSide, emissive: '#0A1210' });
    cloth.map = cloth.bumpMap = bannerPicture();
    banner(maker(pile, new THREE.Matrix4().setPosition(...at3(-4.2, 2.62, WELL.d1)), 0.0012), G, lay(cloth, 'gallery'), 0.42, 1.62);
    behind(-4.18, 1.8, WELL.d1 - 0.004, 0.72, 2.3, 0);
  }
  for (const d of [2.5, 2.98, 3.32, 4.2, 4.66]) shipRoundel(G, 0.2, at3(WELL.x0 + 0.004, 3.35, d), TOWARD.right, false);

  ///////////////
  // The door's wall and the gallery
  ///////////////

  const high = 2.72;
  const face = 0.5;
  // The throat, and the platform's floor inside it.
  for (const s of [-1, 1]) put(G.oakDark, panel(FRONT, c.t).rotateY((-s * Math.PI) / 2), at3((s * c.w) / 2, c.t / 2, FRONT / 2));
  put(G.oakDark, panel(c.w, FRONT).rotateX(Math.PI / 2), at3(0, c.t, FRONT / 2));
  boardsAt(G.boards, -c.w / 2, c.w / 2, 0, face, FLOOR_UP, true);
  {
    const T = maker(pile, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(...at3(c.w / 2, 0, FRONT / 2)));
    for (const [y, h] of [[0.56, 0.72], [1.55, 1.02]]) T.fielded(G.oak, FRONT - 0.12, h, [0, y, 0.001], undefined, 0.045, 0.014);
    T.box(G.oakDark, FRONT, 0.13, 0.016, [0, 0.065, 0.008], undefined, 0.005);
    T.box(G.brass, 0.012, 1.1, 0.016, [-FRONT / 2 + 0.012, 1.1, 0.008], undefined, 0.004);
  }
  // The wall the door is in is no straight one: it turns aside at both ends to clear the corridors
  // behind. Each length of it runs from one [x, d] to the next, right to left as one faces the door.
  const length = (a, b, draw) => {
    const w = Math.hypot(b[0] - a[0], b[1] - a[1]), ax = new THREE.Vector3((b[0] - a[0]) / w, 0, -(b[1] - a[1]) / w);
    const F = maker(pile, new THREE.Matrix4().makeBasis(ax, new THREE.Vector3(0, 1, 0), ax.clone().cross(new THREE.Vector3(0, 1, 0))).setPosition(...at3(a[0], 0, a[1])));
    draw(F, w, (u) => a[0] + ((b[0] - a[0]) * u) / w);
  };
  const facing = (F, m, points, z = 0) => F.cut(m, points, [], (u, v) => [u, v, z], flatUv, [0, 0, 1]);
  // Oak, fielded, in `n` bays between `foot(u)` and `high`, a rail at 0.95 over its foot; plaster over it to the roof.
  const oaken = (a, b, n, foot, { low = null, top = true, hem = 0.1 } = {}) => length(a, b, (F, w, xOf) => {
    const wide = w / n;
    facing(F, G.oakDark, [[0, low ?? foot(0)], [w, low ?? foot(w)], [w, high], [0, high]]);
    for (let k = 0; k < n; k += 1) {
      const u = (k + 0.5) * wide, y = foot(u), tilt = Math.atan2(foot(u + 0.1) - foot(u - 0.1), 0.2);
      F.fielded(G.oak, wide - 0.1, 0.72, [u, y + 0.56, 0.006], undefined, 0.05, 0.02, Math.tan(tilt), Math.tan(tilt));
      F.fielded(G.oak, wide - 0.1, high - 0.16 - y - 1.1, [u, (y + 1.1 + high - 0.16) / 2, 0.006], undefined, 0.05, 0.02, Math.tan(tilt), 0);
      for (const e of k === n - 1 ? [0, 1] : [0]) F.box(G.oak, 0.09, high - y + hem, 0.032, [Math.min(w - 0.045, Math.max(0.045, (k + e) * wide)), (high + y - hem) / 2, 0.016]);
      F.box(G.oak, (wide + 0.02) / Math.cos(tilt), 0.09, 0.036, [u, y + 1.0, 0.018], [0, 0, tilt]);
      F.box(G.oakDark, (wide + 0.02) / Math.cos(tilt), 0.17, 0.034, [u, y + 0.085, 0.017], [0, 0, tilt]);
    }
    F.box(G.oak, w, 0.16, 0.034, [w / 2, high - 0.08, 0.017]);
    F.box(G.oak, w + 0.06, 0.1, 0.12, [w / 2, high + 0.05, 0.06], undefined, 0.03);
    F.box(G.oakDark, w + 0.1, 0.04, 0.17, [w / 2, high + 0.12, 0.08], undefined, 0.012);
    if (!top) return;
    const ridge = (ROOF.mid - a[0]) / ((b[0] - a[0]) || 1) * w;
    facing(F, G.plaster, [[-0.021, high], [w + 0.021, high], [w + 0.021, roofAt(xOf(w + 0.021))], ...(ridge > 0 && ridge < w ? [[ridge, ROOF.ridge]] : []), [-0.021, roofAt(xOf(-0.021))]], 0.02);   // a little past its ends, to meet the next at the corner
  });
  const down = (x) => STEP + (MID - STEP) * Math.min(1, Math.max(0, (FLIGHT.x - x) / FLIGHT.run));
  const TURN = [[FX, 1.32], [1.55, face]];
  oaken(TURN[0], TURN[1], 2, () => 0, { low: STEP });
  oaken([1.55, face], [0.68, face], 1, () => 0, { top: false });
  oaken([-0.68, face], [-1.65, face], 2, () => STEP, { top: false });
  oaken([-1.65, face], [-1.65, HEAD], 1, () => STEP);
  oaken([-1.65, HEAD], [CANT[0], HEAD], 3, (u) => down(-1.65 - u));
  oaken([CANT[0], HEAD], [CANT[1], CANT[2]], 2, () => -0.1, { hem: 0 });
  {
    // Under that turning the stair goes on down beside a lower wall, with a flat head over it.
    cut(G.oakDark, [[CANT[0], MID], [WELL.x0, MID], [WELL.x0, -0.1], [CANT[0], -0.1]], [], (x, y) => at3(x, y, HEAD), flatUv, [0, 0, -1]);
    cut(G.oakDark, [[CANT[0], HEAD], [WELL.x0, HEAD], [WELL.x0, CANT[2]]], [], (x, d) => at3(x, -0.1, d), (x, d) => [x, d], [0, -1, 0]);
    for (const [x, w] of [[-3.55, 0.56], [-4.16, 0.56]]) fielded(G.oak, w, 1.1, at3(x, down(x) + 1.0 + (x > -3.8 ? 0.02 : 0), HEAD + 0.004), [0, Math.PI, 0], 0.05, 0.02);
    box(G.oak, 1.3, 0.1, 0.04, at3((CANT[0] + WELL.x0) / 2, -0.16, HEAD + 0.02), undefined, 0.008);
  }
  cut(G.oakDark, [[-0.68, c.t], [0.68, c.t], [0.68, high], [-0.68, high]], [], (x, y) => at3(x, y, face), flatUv, [0, 0, -1]);
  box(G.oak, 1.4, 0.1, 0.12, at3(0, high + 0.05, face + 0.06), undefined, 0.03);
  box(G.oakDark, 1.4, 0.04, 0.17, at3(0, high + 0.12, face + 0.08), undefined, 0.012);
  // The doorway's architrave.
  for (const s of [-1, 1]) {
    box(G.oak, 0.13, c.t + 0.13, 0.05, at3(s * (c.w / 2 + 0.065), (c.t + 0.13) / 2, face + 0.025), undefined, 0.014);
    box(G.oakDark, 0.17, 0.24, 0.07, at3(s * (c.w / 2 + 0.065), 0.12, face + 0.034), undefined, 0.014);
  }
  box(G.oak, c.w + 0.26, 0.13, 0.05, at3(0, c.t + 0.065, face + 0.025), undefined, 0.014);
  box(G.oakDark, c.w + 0.4, 0.05, 0.1, at3(0, c.t + 0.155, face + 0.045), undefined, 0.014);
  // Over the door plaster, most of it come down: the ship's own wall, warm and humming, where it has.
  const overDoor = [[-1.65, high], [1.63, high], [1.63, roofAt(1.63)], [ROOF.mid, ROOF.ridge], [-1.65, roofAt(-1.65)]];
  const gap = chipped(-0.05, 3.98, 1.36, 0.92, 23, 44).map(([x, y]) => [x, Math.min(roofAt(x) - 0.12, Math.max(high + 0.2, y))]);
  cut(G.plaster, overDoor, [gap], (x, y) => at3(x, y, face + 0.08), flatUv, [0, 0, -1]);
  brokenOff(G, gap, (x, y, z) => at3(x, y, face + 0.08 - z), chipped(-0.1, 4.0, 1.02, 0.62, 41, 28), 23);
  smudges.put(hollow, new THREE.PlaneGeometry(3.0, 2.1).rotateY(Math.PI), at3(-0.05, 3.98, face + 0.006));
  fallen(G, [-1.0, STEP + FLOOR_UP, face + 0.15], [0.5, 0.16], 10, 9, 0.034);
  cut(G.crust, overDoor, [], (x, y) => at3(x, y, face + 0.004), flatUv, [0, 0, -1]);
  for (let row = 0; row < 5; row += 1) for (let col = -3; col <= 3; col += 1) {
    const x = -0.05 + (col + (row % 2) * 0.5) * 0.5, y = 3.12 + row * 0.43;
    if ((x + 0.1) ** 2 / 1.3 + (y - 4.0) ** 2 / 0.5 < 1 && y < roofAt(x) - 0.25) shipRoundel(G, 0.25, at3(x, y, face + 0.008), TOWARD.back, false);
  }

  // The gallery is raked. From the door's platform four steps go down to its front row, which is
  // bowed out over the court, its edge moulded, on iron brackets.
  const bow = (r, x0, x1, n = 22) => Array.from({ length: n + 1 }, (_, k) => { const x = x0 + ((x1 - x0) * k) / n; return [x, BOW.d + Math.sqrt(r * r - (x - BOW.x) ** 2)]; });
  const edge = [...bow(BOW.r, FX, FLIGHT.x), [FLIGHT.x, HEAD + FLIGHT.wide]];
  const plan = [[-1.65, face], [1.55, face], [FX, 1.32], ...edge, [FLIGHT.x, HEAD], [-1.65, HEAD]];
  const RISER = 1.35, LEAN = 1.85, SIDE = [0.36, 1.76];  // where its steps begin, where its rail stands, and the steps' two sides
  const flatOf = (m, points, y, up = 1) => cut(m, points, [], (x, d) => at3(x, y, d), (x, d) => [x, d], [0, up, 0]);
  flatOf(G.boards, [[-0.62, face], [1.55, face], [FX, 1.32], [FX, RISER], [SIDE[0], RISER], [SIDE[0], LEAN], [-0.62, LEAN]], FLOOR_UP);
  flatOf(G.boards, plan, STEP + FLOOR_UP);
  flatOf(G.soffit, plan, STEP - 0.28, -1);
  for (const [x, d0, s] of [[-0.62, face, -1], [SIDE[0], RISER, 1]]) {
    cut(G.oakDark, [[d0, STEP], [LEAN, STEP], [LEAN, 0], [d0, 0]], [], (d, y) => at3(x, y, d), flatUv, [s, 0, 0]);
    box(G.oak, 0.06, 0.06, LEAN - d0, at3(x, -0.026, (d0 + LEAN) / 2), undefined, 0.012);
  }
  for (const d of [0.84, 1.49]) fielded(G.oak, 0.46, 0.56, at3(-0.624, -0.42, d), [0, -Math.PI / 2, 0]);
  cut(G.oakDark, [[-0.62, STEP], [SIDE[0], STEP], [SIDE[0], 0], [-0.62, 0]], [], (x, y) => at3(x, y, LEAN), flatUv, [0, 0, -1]);
  for (const x of [-0.37, 0.11]) fielded(G.oak, 0.42, 0.56, at3(x, -0.42, LEAN + 0.004), [0, Math.PI, 0]);
  box(G.oak, 1.04, 0.06, 0.06, at3(-0.13, -0.026, LEAN), undefined, 0.012);
  cut(G.oakDark, [[SIDE[1], STEP], [FX, STEP], [FX, 0], [SIDE[1], 0]], [], (x, y) => at3(x, y, RISER), flatUv, [0, 0, -1]);
  box(G.brass, FX - SIDE[0], 0.012, 0.03, at3((FX + SIDE[0]) / 2, 0.004, RISER - 0.012));
  const rim = edge;
  for (let k = 0; k < rim.length - 1; k += 1) {
    const [a, b] = [rim[k], rim[k + 1]], long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    put(G.oak, panel(long, 0.28), at3((a[0] + b[0]) / 2, STEP - 0.14, (a[1] + b[1]) / 2), [0, Math.atan2(b[1] - a[1], b[0] - a[0]), 0]);
  }
  const along = (r, y) => [...bow(r, FX, -1.74, 14), [FLIGHT.x + 0.02, 2.72 + (r - BOW.r)], [FLIGHT.x + 0.01, 2.6]].map(([x, d]) => at3(x, STEP + y, d));
  bent(G.oak, along(BOW.r + 0.02, -0.03), 0.038, 26);
  bent(G.oakDark, along(BOW.r + 0.015, -0.25), 0.03, 22);
  bent(G.brass, along(BOW.r + 0.018, -0.14), 0.009, 20);
  // Going down with the stair, three engraved plates: the ball, by those who studied it.
  {
    const plates = ballsPicture();
    [[-2.18, 0], [-2.74, 1], [-3.3, 2]].forEach(([x, k]) => {
      const y = down(x) + 1.62;
      if (x > CANT[0]) framed(G, plates, 0.34, 0.44, at3(x, y, HEAD + 0.03), TOWARD.back, { mat: [k / 3, 0, 1 / 3, 1], bevel: 0.032, glow: '#2A2014', rough: 0.25, proud: 0.034 });
      else framed(G, plates, 0.34, 0.44, at3(-3.62, down(-3.62) + 1.36, HEAD + 0.014), TOWARD.back, { mat: [k / 3, 0, 1 / 3, 1], bevel: 0.032, glow: '#2A2014', rough: 0.25, proud: 0.034 });
    });
  }
  // How it is held up: joists under its boards, from a plate along the wall out to its rim; under them a beam;
  // and under that three iron brackets, each on a plate bolted through the wall.
  const SOFFIT = STEP - 0.28, bowAt = (x, r = BOW.r) => BOW.d + Math.sqrt(r * r - (x - BOW.x) ** 2);
  const BEAM = { d: NEAR + 0.3, x0: -1.52, top: SOFFIT - 0.09, high: 0.13 };
  const HELD = [-1.32, 0.12, 1.56];
  const galleryUnder = noted(() => {
    box(C.oak, FX - FLIGHT.x, 0.17, 0.085, at3((FX + FLIGHT.x) / 2, SOFFIT - 0.085, NEAR + 0.0425), undefined, 0.016);
    box(C.oakDark, FX - FLIGHT.x, 0.035, 0.05, at3((FX + FLIGHT.x) / 2, SOFFIT - 0.187, NEAR + 0.025), undefined, 0.01);
    for (let x = -1.68; x < FX - 0.05; x += 0.36) { const long = bowAt(x) - 0.03 - NEAR - 0.08; box(C.oak, 0.07, 0.09, long, at3(x, SOFFIT - 0.045, NEAR + 0.08 + long / 2), undefined, 0.008); }
    box(C.oak, FX - BEAM.x0, BEAM.high, 0.11, at3((FX + BEAM.x0) / 2, BEAM.top - BEAM.high / 2, BEAM.d), undefined, 0.018);
    // Where it all runs into the wall the ball is played to, a cheek of oak takes the ends.
    box(C.oak, 0.05, 0.3, bowAt(FX) - NEAR - 0.02, at3(FX - 0.025, SOFFIT - 0.15, (bowAt(FX) + NEAR) / 2), undefined, 0.012);
  });
  const brackets = noted(() => HELD.forEach((x) => {
    // In its own place: out from the wall is z, and up from the beam's underside y.
    const B = maker(pile, new THREE.Matrix4().makeRotationY(Math.PI).setPosition(...at3(x, BEAM.top - BEAM.high, NEAR)));
    B.box(C.iron, 0.13, 1.0, 0.016, [0, -0.5, 0.008], undefined, 0.004);
    B.box(C.iron, 0.034, 0.96, 0.05, [0, -0.5, 0.04], undefined, 0.008);
    B.box(C.iron, 0.05, 0.034, 0.44, [0, -0.028, 0.22], undefined, 0.008);
    B.box(C.iron, 0.13, 0.012, 0.15, [0, -0.006, 0.3], undefined, 0.003);
    B.bent(C.iron, [[0, -0.9, 0.055], [0, -0.62, 0.1], [0, -0.33, 0.22], [0, -0.12, 0.36], [0, -0.045, 0.42]], 0.02, 9);
    B.put(C.iron, hoop(0.082, 0.013, TAU, 0.0045).rotateY(Math.PI / 2), [0, -0.138, 0.158]);
    B.turned(C.iron, [[0, -0.034], [0.03, -0.012], [0.03, 0.012], [0, 0.034]], [0, -0.03, 0.445], undefined, 9);
    B.turned(C.iron, [[0, -0.055], [0.024, -0.035], [0.028, -0.008], [0.02, 0.01]], [0, -0.97, 0.045], undefined, 9);
    for (const [y, q] of [[-0.13, 0.042], [-0.13, -0.042], [-0.4, 0.042], [-0.4, -0.042], [-0.88, 0.042], [-0.88, -0.042]]) B.turned(C.steel, [[0.017, 0], [0.0115, 0.0095], [0, 0.0145]], [q, y, 0.015], [Math.PI / 2, 0, 0], 6);
  }));
  // Small roundels let into its underside, between the joists, light the back of the court.
  const DOWN = [-0.42, 1.02];
  for (const x of DOWN) { put(lens, new THREE.CircleGeometry(0.1, 20).rotateX(Math.PI / 2), at3(x, SOFFIT - 0.012, 3.13)); turned(G.brass, [[0.1, 0], [0.135, -0.004], [0.125, -0.022], [0.1, -0.02]].reverse(), at3(x, SOFFIT, 3.13)); }
  // The rail dies into a half post against that wall.
  box(G.oak, 0.06, 1.06, 0.1, at3(FX - 0.03, STEP + 0.53, bowAt(FX) - 0.045), undefined, 0.014);
  box(G.oakRed, 0.075, 0.03, 0.13, at3(FX - 0.037, STEP + 1.07, bowAt(FX) - 0.045), undefined, 0.01);
  // Its rail: turned balusters, a moulded oak handrail with a brass line let into it, a fat newel at the stair's head.
  const railR = BOW.r - 0.04;
  const railLine = bow(railR, FX - 0.01, -1.76, 62);
  const T5 = maker(pile, null, 0.0015);
  let went = 0;
  for (let k = 1; k < railLine.length; k += 1) {
    went += Math.hypot(railLine[k][0] - railLine[k - 1][0], railLine[k][1] - railLine[k - 1][1]);
    if (went < 0.165) continue;
    went = 0;
    T5.turned(G.oak, baluster(0.9, 1.1), at3(railLine[k][0], STEP + 0.045, railLine[k][1]));
  }
  const railPath = (y) => [...bow(railR, FX - 0.005, -1.72, 14), [FLIGHT.x + 0.02, 2.66], [FLIGHT.x, 2.55]].map(([x, d]) => at3(x, STEP + y, d));
  bent(G.oakRed, railPath(0.965), 0.036, 22);
  bent(G.brass, railPath(1.001), 0.01, 22);
  bent(G.oakDark, railPath(0.05), 0.026, 16);
  const newel = (m, x, y, d, tall = 1.12, k = 1) => {
    box(m.oak, 0.1 * k, tall * 0.42, 0.1 * k, at3(x, y + tall * 0.21, d), undefined, 0.014);
    turned(m.oak, [[0.05, 0], [0.036, 0.012], [0.044, 0.028], [0.044, 0.036], [0.027, 0.06], [0.03, 0.1], [0.042, 0.18], [0.046, 0.23], [0.041, 0.28], [0.028, 0.345], [0.042, 0.362], [0.042, 0.372], [0.034, 0.382], [0.05, 0.4]].map(([r, h]) => [r * k, h]), at3(x, y + tall * 0.42, d));
    box(m.oak, 0.1 * k, tall * 0.2, 0.1 * k, at3(x, y + tall * 0.42 + 0.4 + tall * 0.1, d), undefined, 0.014);
    maker(pile, null, 0.0007).turned(m.brass, knob(0.047).map(([r, h]) => [r * k, h * k]), at3(x, y + tall * 0.62 + 0.4, d));
  };
  newel(G, FLIGHT.x, STEP, HEAD + FLIGHT.wide - 0.03, 1.0);
  // Straight on from the door a rail to lean on; the steps go down to the right of it.
  for (const x of [-0.57, 0.3]) newel(G, x, 0, LEAN - 0.05, 0.94, 0.8);
  for (const [a, b, n] of [[[-0.57, LEAN - 0.05], [0.3, LEAN - 0.05], 5], [[-0.57, 1.18], [-0.57, LEAN - 0.05], 2]]) {
    const on = (k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    bar(G.oakRed, at3(a[0], 0.94, a[1]), at3(b[0], 0.94, b[1]), 0.026);
    bar(G.brass, at3(a[0], 0.966, a[1]), at3(b[0], 0.966, b[1]), 0.009);
    for (let k = 0; k < n; k += 1) { const [x, d] = on((k + (a[0] === b[0] ? 0.15 : 0.72)) / (n + (a[0] === b[0] ? 0.4 : 0.45))); T5.turned(G.oak, baluster(0.925, 1.05), at3(x, 0.0, d)); }
  }
  // The front row's seat: an oak settle against the platform, a buttoned cushion on it, things left there.
  box(G.oakDark, 0.6, 0.36, 0.42, at3(2.09, STEP + 0.18, RISER + 0.22), undefined, 0.01);
  box(G.oak, 0.64, 0.04, 0.5, at3(2.09, STEP + 0.38, RISER + 0.25), undefined, 0.012);
  for (const x of [1.95, 2.23]) fielded(G.oak, 0.25, 0.27, at3(x, STEP + 0.18, RISER + 0.432), [0, Math.PI, 0], 0.03, 0.012);
  box(G.cushion, 0.36, 0.075, 0.44, at3(1.97, STEP + 0.44, RISER + 0.25), undefined, 0.032);
  for (const x of [1.89, 2.05]) for (const d of [1.51, 1.69]) turned(G.brass, [[0.016, 0], [0.012, 0.008], [0, 0.011]], at3(x, STEP + 0.476, d));
  // Two lamps on the door's wall, brass arms and frosted tulips; one more on the landing.
  const sconce = (m, [x, y, d], yaw) => {
    const S = maker(pile, new THREE.Matrix4().makeRotationY(yaw).setPosition(...at3(x, y, d)), 0.0009);
    S.turned(m.brass, [[0.062, 0], [0.066, 0.008], [0.05, 0.018], [0.022, 0.026], [0.014, 0.05]], [0, -0.1, 0], [Math.PI / 2, 0, 0]);
    S.bent(m.brass, [[0, -0.1, 0.03], [0, -0.13, 0.12], [0, -0.09, 0.2], [0, -0.02, 0.2]], 0.01, 14);
    S.turned(m.brass, [[0.012, -0.03], [0.034, -0.02], [0.036, 0.0], [0.028, 0.012]], [0, 0, 0.2]);
    S.turned(frost, [[0.028, 0.01], [0.052, 0.04], [0.06, 0.08], [0.056, 0.12], [0.07, 0.155]], [0, 0, 0.2]);
    S.put(bulb, globe(0.026), [0, 0.09, 0.2]);
    S.turned(m.white, [[0.012, 0.01], [0.012, 0.07]], [0, 0, 0.2], undefined, 7);
  };
  for (const [x, y] of SCONCES) sconce(G, [x, y - 0.1, face + 0.03], Math.PI);
  

  // Right of the door: pegs, and rackets of five ages.
  const racket = (m, frame, k) => racketOf(maker(pile, frame), m, k);
  const hung = (x, y, d, tilt, yaw = Math.PI) => new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeRotationZ(tilt)).setPosition(...at3(x, y, d));
  const AGES = [
    { a: 0.105, b: 0.13, shaft: 0.36, skew: 0.02, wood: 'ash', r: 0.0105, grip: 'hide', gut: 'gut', collar: 'brass' },
    { a: 0.095, b: 0.105, shaft: 0.42, wood: 'oakDark', r: 0.0095, grip: 'hide', gut: 'gut', whip: 'red', collar: 'red' },
    { a: 0.1, b: 0.12, shaft: 0.34, wood: 'steel', r: 0.0065, grip: 'black', gut: 'nylon', fork: 0.12 },
    { a: 0.09, b: 0.17, shaft: 0.3, wood: 'red', r: 0.008, grip: 'black', gut: 'nylon', fork: 0.1 },
    { a: 0.092, b: 0.12, shaft: 0.36, wood: 'brass', r: 0.0075, grip: 'black', gut: 'hard', fork: 0.09 },
  ];
  const peg = (m, x, y, d, yaw = Math.PI) => maker(pile, new THREE.Matrix4().makeRotationY(yaw).setPosition(...at3(x, y, d))).turned(m.brass, [[0.022, 0], [0.008, 0.01], [0.008, 0.075], [0.016, 0.083], [0, 0.094]], [0, 0, 0], [Math.PI / 2, 0, 0]);
  length(TURN[0], TURN[1], (F) => F.box(G.oakRed, 1.12, 0.11, 0.03, [0.6, 1.72, 0.05], undefined, 0.01));
  const turnYaw = Math.PI + Math.atan2(TURN[0][1] - TURN[1][1], TURN[0][0] - TURN[1][0]);
  // A point of that wall, u along it from its right end and z out from it.
  const onTurn = (u, z) => { const w = Math.hypot(TURN[0][0] - TURN[1][0], TURN[0][1] - TURN[1][1]), k = u / w, nx = -(TURN[0][1] - TURN[1][1]) / w, nd = (TURN[0][0] - TURN[1][0]) / w; return [TURN[0][0] + (TURN[1][0] - TURN[0][0]) * k + nx * z, TURN[0][1] + (TURN[1][1] - TURN[0][1]) * k + nd * z]; };
  AGES.forEach((k, i) => {
    const u = 1.02 - i * 0.215, tilt = [0.05, -0.03, 0.03, -0.06, 0.02][i];
    const [x, d] = onTurn(u, 0.115), [px, pd] = onTurn(u, 0.065), [bx, bd] = onTurn(u - 0.03, 0.034);
    racket(G, hung(x, 1.7, d, tilt, turnYaw), k);
    peg(G, px, 1.72, pd, turnYaw);
    behind(bx, 1.84, bd, k.a * 2.9, k.b * 2.8, turnYaw);
    behind(bx, 1.44, bd, 0.1, k.shaft * 1.5, turnYaw);
  });
  // Towels: folded over twice, and thrown over a rail.
  const folded = (m, at, turn, k = 1) => {
    const g = new THREE.PlaneGeometry(0.62, 0.3, 18, 3).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const s = ((p.getX(i) + 0.31) / 0.62) * 3, leg = Math.min(2, Math.floor(s)), q = s - leg, end = Math.max(0, Math.sin(q * Math.PI)) ** 0.4;
      p.setXYZ(i, (leg % 2 ? 0.1 - 0.2 * q : -0.1 + 0.2 * q) + (leg % 2 ? -0.01 : 0.01), 0.012 + leg * 0.022 + 0.006 * end + 0.004 * Math.sin(p.getZ(i) * 30 + leg), p.getZ(i) * (1 - 0.03 * leg));
    }
    g.computeVertexNormals();
    put(m.towel, g, at, [0, turn, 0], [k, k, k]);
  };
  const thrown = (m, at, yaw, { w = 0.38, front = 0.6, rear = 0.36, k = 0.6 } = {}) => {
    const long = front + rear, g = new THREE.PlaneGeometry(w, long, 7, 10), p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const u = p.getX(i), s = long / 2 - p.getY(i) - rear, a = Math.abs(s);
      const waves = Math.min(1, a * 4) * 0.018 * Math.sin((u * 34 * 0.38) / w + k + s);
      p.setXYZ(i, u * (1 - 0.16 * Math.min(1, a * 3)), 0.014 - a - 0.014 * Math.cos(u * 9) * Math.max(0, s), (s > 0 ? 1 : -1) * Math.min(0.02, a * 0.5) + Math.abs(waves) * (s > 0 ? 1.2 : -0.3));
    }
    g.computeVertexNormals();
    put(m.towel, g, at, [0, yaw, 0]);
  };
  folded(G, at3(1.95, STEP + 0.478, 1.64), 0.3);
  const jug = (m, x, y, d) => {
    turned(m.drink, [[0, 0.004], [0.05, 0.006], [0.056, 0.05], [0.05, 0.11], [0, 0.112]], at3(x, y, d));
    turned(m.clear, [[0, 0], [0.054, 0.002], [0.06, 0.05], [0.052, 0.12], [0.044, 0.17], [0.055, 0.2]], at3(x, y, d));
    bent(m.clear, [at3(x + 0.05, y + 0.17, d), at3(x + 0.105, y + 0.165, d), at3(x + 0.11, y + 0.09, d), at3(x + 0.058, y + 0.06, d)], 0.006, 8);
    turned(m.clear, [[0, 0], [0.026, 0.002], [0.032, 0.1]], at3(x + 0.19, y, d - 0.05));
    turned(m.drink, [[0, 0.004], [0.025, 0.005], [0.028, 0.045], [0, 0.046]], at3(x + 0.19, y, d - 0.05));
  };
  jug(G, 2.19, STEP + 0.4, 1.47);
  put(G.red, globe(0.036), at3(2.3, STEP + 0.436, 1.74));
  put(G.white, hoop(0.0362, 0.0016), at3(2.3, STEP + 0.436, 1.74), [0.6, 0.5, 0]);
  // A cricket bat leaning by the bench's end; it goes with that ball.
  {
    const blade = new THREE.Shape();
    blade.moveTo(-0.054, 0.02);
    blade.quadraticCurveTo(0, -0.012, 0.054, 0.02);
    blade.lineTo(0.054, 0.5);
    blade.quadraticCurveTo(0.05, 0.56, 0.016, 0.575);
    blade.lineTo(-0.016, 0.575);
    blade.quadraticCurveTo(-0.05, 0.56, -0.054, 0.5);
    put(G.ash, new THREE.ExtrudeGeometry(blade, { depth: 0.024, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 5 }), at3(-1.28, STEP + 0.02, 0.71), [0.17, 0, -0.05]);
    const grip = [];
    for (let j = 0; j <= 12; j += 1) grip.push([0.0165 + (j % 2 ? 0.002 : 0), j * 0.024]);
    turned(G.red, [...grip, [0, 0.29]], at3(-1.253, STEP + 0.575, 0.604), [0.17, 0, -0.05]);
    under.front.put(-1.28, -0.68, 0.24, 0.2);
  }
  // At the steps' foot a coir mat, lettered.
  const coir = paint('#C8B8A0', { rough: 0.97, emissive: '#0A0704' });
  coir.map = matPicture();
  const mat = new THREE.Mesh(pileOf(1.06, 0.4, 0.013, 5), lay(tufted(coir, 0.013, 0.0052), 'gallery'));
  mat.position.set(...at3(1.06, STEP + FLOOR_UP + 0.001, 2.56));
  room.add(mat);
  box(G.brass, 1.1, 0.01, 0.014, at3(1.06, STEP + 0.007, 2.35), undefined, 0.003);
  box(G.brass, 1.1, 0.01, 0.014, at3(1.06, STEP + 0.007, 2.77), undefined, 0.003);
  for (const x of [0.523, 1.597]) box(G.brass, 0.014, 0.01, 0.42, at3(x, STEP + 0.007, 2.56), undefined, 0.003);
  // Where the gallery runs into the wall the ball is played to, that wall is panelled as the door's is; over the panels the
  // club's arms on a shield before two rackets, and a long photograph of everyone who has ever been a member.
  {
    const E = maker(pile, new THREE.Matrix4().makeRotationY(TOWARD.left).setPosition(...at3(FX, STEP, 2.13)), 0.0012), wide = 1.54;
    E.box(G.oakDark, wide, 0.98, 0.008, [0, 0.49, 0.004]);
    for (let k = 0; k < 3; k += 1) E.fielded(G.oak, wide / 3 - 0.1, 0.66, [(k - 1) * (wide / 3), 0.53, 0.007], undefined, 0.045, 0.014);
    for (const x of [-1.5, -0.5, 0.5, 1.5]) E.box(G.oak, 0.085, 0.94, 0.018, [Math.max(-wide / 2 + 0.043, Math.min(wide / 2 - 0.043, (x * wide) / 3)), 0.49, 0.011], undefined, 0.004);
    E.box(G.oakDark, wide, 0.16, 0.026, [0, 0.08, 0.013], undefined, 0.006);
    E.box(G.oak, wide, 0.09, 0.02, [0, 0.915, 0.012], undefined, 0.004);
    E.box(G.oakRed, wide + 0.02, 0.035, 0.04, [0, 0.985, 0.02], undefined, 0.012);
    const shape = new THREE.Shape(), [a, b] = [0.2, 0.25];
    shape.moveTo(-a, b);
    shape.quadraticCurveTo(-a * 0.5, b * 1.08, 0, b);
    shape.quadraticCurveTo(a * 0.5, b * 1.08, a, b);
    shape.lineTo(a, -b * 0.1);
    shape.quadraticCurveTo(a * 0.96, -b * 0.8, 0, -b * 1.2);
    shape.quadraticCurveTo(-a * 0.96, -b * 0.8, -a, -b * 0.1);
    const sy = 2.12, rim = shape.getPoints(9).map((p) => [p.x, p.y + sy, 0.049]);
    E.put(G.oakDark, new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 9 }), [0, sy, 0.028]);
    const arms = paint('#FFFFFF', { rough: 0.34, emissive: '#1A140A' });
    arms.map = armsPicture();
    const face = new THREE.ShapeGeometry(shape, 9), uv = face.attributes.uv, p = face.attributes.position;
    for (let i = 0; i < p.count; i += 1) uv.setXY(i, 0.5 + p.getX(i) / (2 * a), (p.getY(i) + b * 1.2) / (b * 2.25));
    E.put(lay(arms, 'gallery'), face, [0, sy, 0.0468]);
    E.bent(G.brass, rim, 0.006, 60, true, 7);
    for (const s of [-1, 1]) racket(G, new THREE.Matrix4().makeRotationY(TOWARD.left).setPosition(...at3(FX, STEP + sy - 0.03, 2.13)).multiply(new THREE.Matrix4().makeRotationZ(s * 0.78).setPosition(0, 0, 0.012 + (s > 0 ? 0 : 0.003))), { ...AGES[s > 0 ? 0 : 1], shaft: 0.44 });
    framed(G, longPicture(), 1.16, 0.3, at3(FX, STEP + 1.42, 2.13), TOWARD.left, { bevel: 0.035, glow: '#2A2014', rough: 0.22, proud: 0.034 });
    behind(FX - 0.003, STEP + 1.42, 2.13, 1.5, 0.62, TOWARD.left);
    behind(FX - 0.003, STEP + sy, 2.13, 1.1, 0.95, TOWARD.left);
  }
  under.front.put(-0.1, -1.9, 1.6, 0.7);
  under.front.put(1.7, -1.75, 2.0, 0.8);

  // Against the glass, clear of the play, somebody's bag, and what he took out of it.
  {
    const at = new THREE.Matrix4().makeRotationY(Math.PI / 2 - 0.12).setPosition(...at3(BX + 0.2, GROUND + FLOOR_UP, 3.98));
    holdall(maker(pile, at, 0.0009), C);
    racket(C, at.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.1, 0.1, -1.36)).setPosition(0.13, 0.275, -0.03)), { ...AGES[3], shaft: 0.26 });
    folded(C, at3(BX + 0.2, GROUND + FLOOR_UP, 3.42), 1.5, 0.62);
    for (const [x, d, m] of [[0.33, 3.63, 'rubber'], [0.14, 3.17, 'blue']]) { put(C[m], globe(0.031, 0.0005), at3(BX + x, GROUND + FLOOR_UP + 0.031, d)); under.low.put(BX + x, -d, 0.12, 0.12); }
    under.low.put(BX + 0.2, -3.98, 0.46, 0.86);
    under.low.put(BX + 0.2, -3.42, 0.34, 0.44);
  }

  ///////////////
  // Coral
  ///////////////

  // Lengths of the ship's coral through [x, y, d] points, as the console room's struts are grown (coral.js): each a
  // section `from` [half its width, half its depth] thinning `to` another, drawn in long tendons that wind `twist` turns
  // along it, lumped, knotted and scarred, spreading by `flare` where it roots and closing over its last `tip`.
  const trunks = [], boughs = [], G0 = GROUND, fine = plain ? 0.62 : 1, S = (n) => Math.max(5, Math.round(n * fine));
  const grow = (list, points, from, to, { segs = 20, sides = 10, seed = 1, twist = 0.3, flare = 0, rough = 1, tip = 0 } = {}) => {
    const line = new THREE.CatmullRomCurve3(points.map(([x, y, d]) => new THREE.Vector3(x, y, -d)), false, 'centripetal'), long = line.getLength();
    const girth = (u) => [0, 1].map((k) => (from[k] + (to[k] - from[k]) * u) * (tip && u > 1 - tip ? Math.sqrt(Math.max(0.02, (1 - u) / tip)) : 1));
    const n = Math.max(6, Math.round(long / 0.12)), marks = Array.from({ length: n + 1 }, (_, k) => { const [w, h] = girth(k / n), p = line.getPointAt(k / n); return [p.x, p.y, p.z, (w + h) / 2, Math.min(w, h) * 0.7]; });
    const limb = { line, long, girth, marks, segs: S(segs), sides: S(sides), seed, twist, flare, rough };
    list.push(limb);
    return limb;
  };
  const cast = (m, list, others, walls) => {
    const at = { position: [], normal: [], uv: [], color: [] };
    for (const limb of list) {
      const { line, long, girth, segs, sides, seed, twist, flare, rough } = limb, [w0, h0] = girth(0.3), round = Math.max(1, Math.round(((w0 + h0) * Math.PI) / 0.9));
      const near = others.filter((one) => one !== limb), side = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3(), way = new THREE.Vector3(), mid = new THREE.Vector3();
      const spots = [], opens = [], sunk = [];
      for (let i = 0; i <= segs; i += 1) {
        const u = i / segs, d = u * long, [w, h] = girth(u);
        line.getPointAt(u, mid);
        line.getTangentAt(u, way);
        side.addScaledVector(way, -side.dot(way)).normalize();        // carried along, so it never spins at a bend
        up.crossVectors(way, side);
        const swell = (1 + flare * (Math.exp(-d / 0.1) + 0.5 * Math.exp(-d / 0.4))) * (1 + rough * (0.07 * Math.sin(d * 4.1 + seed) + 0.05 * Math.sin(d * 9.7 + seed * 2.3)));
        spots.push([]); opens.push([]); sunk.push([]);
        for (let j = 0; j < sides; j += 1) {
          const a = (j / sides) * TAU, t = a + seed + twist * TAU * u, ridge = (v) => 1 - 2 * Math.abs(Math.sin(v)) ** 0.8;
          const tendons = -0.12 * ridge(t * 1.5 + 0.35 * Math.sin(d * 2.1 + seed)) + 0.05 * Math.sin(t * 5 - d * 1.9 + seed * 2) - 0.07 * ridge(t * 3.5 + d * 1.1 + seed * 3) + 0.02 * Math.sin(t * 11 - d * 5.1);
          const knot = 0.22 * Math.max(0, Math.sin(d * 3.1 + seed * 1.7) - 0.5) * Math.max(0, Math.cos(a - seed * 2.1 - d));
          const scar = -0.13 * Math.exp(-(((d * 0.9 + seed * 0.37) % 1 - 0.5) ** 2) / 0.006) * Math.max(0, Math.cos(a - seed * 4.7)) ** 4;
          const k = swell * (1 + rough * (tendons + knot + scar)), out = side.clone().multiplyScalar(Math.cos(a) * w).addScaledVector(up, Math.sin(a) * h), p = mid.clone().addScaledVector(out, k);
          // Where it meets another the skin draws out to it, so the two run together, dark in the angle between.
          let close = 9, inside = false;
          for (const { marks } of near) for (const [x, y, z, r, core] of marks) { const l = Math.hypot(p.x - x, p.y - y, p.z - z); if (l - r < close) close = l - r; if (l < core) inside = true; }
          const joined = Math.exp(-((close / (close > 0 ? 0.055 : 0.1)) ** 2));
          p.addScaledVector(out.normalize(), Math.min(0.045, (w + h) * 0.22) * joined);
          spots[i].push(p);
          sunk[i].push(inside || walls(p));
          opens[i].push(Math.min(1.08, Math.max(0.16, 0.8 + 1.5 * (tendons + scar) + 0.35 * knot)) * (1 - 0.42 * joined) * (0.5 + 0.5 * Math.min(1, Math.max(0, p.y - G0) / 0.22)));
        }
      }
      const normals = spots.map((row, i) => row.map((_, j) => row[(j + 1) % sides].clone().sub(row[(j + sides - 1) % sides]).cross(spots[Math.min(segs, i + 1)][j].clone().sub(spots[Math.max(0, i - 1)][j])).normalize()));
      const point = (i, j) => { const e = j % sides, o = opens[i][e]; at.position.push(...spots[i][e].toArray()); at.normal.push(...normals[i][e].toArray()); at.uv.push((j / sides) * round, (i / segs) * long / 0.9 + seed); at.color.push(o, o ** 1.1, o ** 1.25); };
      for (let i = 0; i < segs; i += 1) for (let j = 0; j < sides; j += 1) {
        const e = (j + 1) % sides;
        if (sunk[i][j] && sunk[i][e] && sunk[i + 1][e] && sunk[i + 1][j]) continue;
        point(i, j); point(i, j + 1); point(i + 1, j + 1);
        point(i, j); point(i + 1, j + 1); point(i + 1, j);
      }
    }
    const g = new THREE.BufferGeometry();
    for (const [name, list] of Object.entries(at)) g.setAttribute(name, new THREE.Float32BufferAttribute(list, name === 'uv' ? 2 : 3));
    if (kept) kept.push(g.attributes.position.array);
    room.add(new THREE.Mesh(seenOnly(tidy(g)), m));
  };
  // Shoots off a limb, over every head: broken short, or curling up after the light.
  const shoots = (list, limb, us, seed, high = 99, more = 0) => us.forEach((u, k) => {
    const p = limb.line.getPointAt(u), r = Math.max(...limb.girth(u)), a = scatter(seed + k * 3.1) * 2.4 - 1.2, long = r * 0.8 + 0.13 + more + 0.2 * scatter(seed + k * 9.3);
    const off = [-Math.cos(a), 0.15, Math.abs(Math.sin(a)) * (k % 2 && high < 99 ? -1 : 1)], on = (d, lift) => [p.x + off[0] * d, Math.min(high, p.y + off[1] * d + lift), -p.z + off[2] * d], g = 0.03 + 0.4 * r * 0.4;
    grow(list, [on(r * 0.35, 0), on(long * 0.55, 0.015), on(long * 0.82, 0.08), on(long, 0.2)], [g, g * 0.88], [g * 0.3, g * 0.26], { segs: 9, sides: 8, seed: seed + k * 2, twist: 0.4, flare: 0.4, tip: 0.14 });
  });
  // Its trunk: out of the floor in the corner, up the wall the ball is played to, past the gallery's end by a hand's breadth.
  const trunk = grow(trunks, [[2.28, G0 - 0.12, 2.82], [2.25, G0 + 0.5, 2.85], [2.22, G0 + 1.4, 2.92], [2.2, G0 + 2.4, 3.06], [2.21, G0 + 3.3, 3.25], [2.24, -0.9, 3.4], [2.28, 0.0, 3.45], [2.3, 0.9, 3.48], [2.29, 1.7, 3.44], [2.27, 2.4, 3.36]], [0.24, 0.2], [0.13, 0.11], { segs: S(74), sides: S(26), seed: 1.3, twist: 0.75, flare: 0.4, rough: 1.2 });
  // Two lesser stems have come up beside it and wound themselves in.
  grow(trunks, [[2.36, G0 - 0.1, 3.36], [2.33, G0 + 0.55, 3.2], [2.26, G0 + 1.3, 3.13], [2.13, G0 + 2.1, 3.13], [2.06, G0 + 2.9, 3.16], [2.1, G0 + 3.7, 3.26], [2.18, -0.6, 3.42]], [0.12, 0.09], [0.06, 0.05], { segs: S(36), sides: S(13), seed: 6.1, twist: 0.8, flare: 0.4 });
  grow(trunks, [[1.84, G0 - 0.1, 2.7], [1.98, G0 + 0.6, 2.74], [2.06, G0 + 1.5, 2.82], [2.16, G0 + 2.4, 2.92], [2.3, G0 + 3.1, 3.05], [2.36, G0 + 3.8, 3.24]], [0.11, 0.08], [0.06, 0.05], { segs: S(34), sides: S(13), seed: 2.9, twist: -0.7, flare: 0.4 });
  // Its roots: along the foot of both walls, over the tin, and out over the boards, each running down into the floor.
  for (const [points, from, to, seed] of [
    [[[2.27, G0 + 1.6, 2.93], [2.31, G0 + 1.0, 3.06], [2.35, G0 + 0.52, 3.3], [2.35, G0 + 0.2, 3.66], [2.36, G0 + 0.03, 4.02], [2.37, G0 - 0.05, 4.3]], [0.12, 0.1], [0.035, 0.03], 2.1],
    [[[2.21, G0 + 1.5, 2.86], [2.08, G0 + 0.9, 2.76], [1.8, G0 + 0.4, 2.7], [1.4, G0 + 0.12, 2.67], [1.05, G0 + 0.02, 2.65], [0.78, G0 - 0.05, 2.65]], [0.12, 0.1], [0.035, 0.028], 3.7],
    [[[2.22, G0 + 1.35, 2.9], [2.13, G0 + 0.75, 2.98], [2.0, G0 + 0.3, 3.1], [1.82, G0 + 0.06, 3.25], [1.62, G0 - 0.005, 3.39], [1.44, G0 - 0.05, 3.5]], [0.12, 0.1], [0.036, 0.026], 5.2],
    [[[2.25, G0 + 1.2, 2.94], [2.22, G0 + 0.65, 3.08], [2.17, G0 + 0.25, 3.28], [2.12, G0 + 0.05, 3.5], [2.06, G0 - 0.005, 3.7], [1.98, G0 - 0.05, 3.88]], [0.11, 0.09], [0.034, 0.026], 6.6],
    [[[2.2, G0 + 1.05, 2.86], [2.08, G0 + 0.55, 2.86], [1.88, G0 + 0.18, 2.92], [1.64, G0 + 0.03, 2.98], [1.44, G0 - 0.01, 3.0], [1.25, G0 - 0.05, 3.05]], [0.11, 0.09], [0.034, 0.026], 8.3],
  ]) {
    const root = grow(trunks, points, [from[0] * 1.2, from[1] * 1.2], to, { segs: S(22), sides: S(12), seed, twist: 0.35, flare: 0.3 });
    // A lesser one parts from it over the boards.
    const p = root.line.getPointAt(0.7), t = root.line.getTangentAt(0.7), way = Math.atan2(-t.z, t.x);
    const [turn] = [0.75, -0.75].map((a) => way + a * (seed > 4 && seed < 7 ? -1 : 1)).filter((a) => p.x + 0.42 * Math.cos(a) < 2.34 && -p.z + 0.42 * Math.sin(a) > 2.68), on = (d, y) => [p.x + d * Math.cos(turn), y, -p.z + d * Math.sin(turn)];
    grow(trunks, [on(0, p.y - 0.01), on(0.14, G0 + (p.y - G0) * 0.45), on(0.27, G0 + 0.012), on(0.42, G0 - 0.035)], [0.05, 0.045], [0.018, 0.015], { segs: 9, sides: 8, seed: seed * 1.7, twist: 0.3 });
    // Its shade on the boards, from where it comes down to them on to its end.
    points.slice(2).forEach(([x, y, d], k, rest) => { const [x2, , d2] = rest[k + 1] ?? [x, y, d]; if (rest[k + 1]) under.low.put((x + x2) / 2, -(d + d2) / 2, Math.hypot(x2 - x, d2 - d) * 1.5, 0.27 + 0.5 * Math.max(0, y - G0), Math.atan2(d2 - d, x2 - x)); });
  }
  shoots(trunks, trunk, [0.36, 0.43, 0.49], 3.1, 99, 0.14);
  shoots(trunks, trunk, [0.9, 0.95], 5.7);
  // Over the gallery it parts. One limb climbs over the eaves toward the door, one goes along the wall past the truss
  // and over the eaves by the window, each to a bar of the roof, and one leans in under the glass, up a bar of the roof to the ridge, throwing two more.
  const underGlass = (x, off) => roofAt(x) - off;
  grow(boughs, [[2.28, 1.5, 3.45], [2.31, 2.1, 3.24], [2.33, 2.75, 2.92], [2.32, 3.35, 2.7], [2.25, 3.74, 2.6], [2.19, 3.98, 2.55], [1.98, underGlass(1.98, 0.05), 2.51], [1.62, underGlass(1.62, 0.04), 2.5]], [0.12, 0.1], [0.026, 0.024], { segs: 28, sides: 11, seed: 4.1, twist: -0.6, flare: 0.3, tip: 0.08 });
  grow(boughs, [[2.28, 1.2, 3.47], [2.32, 1.62, 3.74], [2.33, 2.02, 4.1], [2.34, 2.45, 4.45], [2.35, 3.05, 4.72], [2.31, 3.48, 4.86], [2.25, 3.75, 4.94], [2.19, 3.98, 4.98], [1.98, underGlass(1.98, 0.05), 5.0], [1.6, underGlass(1.6, 0.04), 5.0]], [0.12, 0.1], [0.026, 0.024], { segs: 34, sides: 11, seed: 7.7, twist: 0.7, flare: 0.3, tip: 0.08 });
  grow(boughs, [[2.27, 1.95, 3.42], [2.2, 2.7, 3.32], [2.06, 3.3, 3.18], [1.8, underGlass(1.8, 0.42), 3.06], [1.4, underGlass(1.4, 0.18), 3.01], [0.8, underGlass(0.8, 0.12), 3.0], [0.1, underGlass(0.1, 0.1), 3.0], [-0.5, underGlass(-0.5, 0.1), 3.0], [-1.0, underGlass(-1.0, 0.12), 3.0]], [0.12, 0.1], [0.045, 0.04], { segs: 38, sides: 11, seed: 2.2, twist: 0.8, flare: 0.3 });
  grow(boughs, [[1.62, underGlass(1.62, 0.3), 3.04], [1.25, underGlass(1.25, 0.2), 2.86], [0.8, underGlass(0.8, 0.13), 2.62], [0.2, underGlass(0.2, 0.08), 2.5], [-0.45, underGlass(-0.45, 0.05), 2.49]], [0.07, 0.06], [0.025, 0.02], { segs: 17, sides: 8, seed: 9.1, twist: 0.4, flare: 0.3, tip: 0.1 });
  grow(boughs, [[1.2, underGlass(1.2, 0.15), 3.0], [0.85, underGlass(0.85, 0.16), 3.2], [0.4, underGlass(0.4, 0.12), 3.42], [-0.1, underGlass(-0.1, 0.06), 3.5], [-0.6, underGlass(-0.6, 0.05), 3.5]], [0.06, 0.05], [0.022, 0.02], { segs: 16, sides: 8, seed: 5.5, twist: -0.4, flare: 0.3, tip: 0.1 });
  boughs.slice(0, 3).forEach((limb, k) => shoots(boughs, limb, k === 2 ? [0.12, 0.23] : [0.16, 0.27, 0.38], 8.3 + k * 2.9, 3.5));
  const grownTree = [...trunks, ...boughs];
  const coralLow = noted(() => cast(C.coral, trunks, grownTree, (p) => p.x > FX + 0.03 || p.y < G0 - 0.02 || (p.y < -1.2 && -p.z < NEAR - 0.02)));
  const coralHigh = noted(() => cast(G.coral, boughs, grownTree, (p) => p.x > FX + 0.05));
  // A vine has come in by the coral and gone along the roof's irons, and hangs down from them.
  {
    const over = maker(pile), tie = ROOF.eave + 0.02, all3 = (list) => list.map(([x, y, d]) => at3(x, y, d));
    vine(over, G, all3([[2.14, 0.7, 3.27], [2.2, 1.5, 3.3], [2.1, 2.2, 3.2], [2.22, 2.9, 2.8], [2.14, 3.5, 2.42], [1.9, tie + 0.04, 2.2], [1.2, tie - 0.03, 2.13], [0.5, tie + 0.05, 2.2], [-0.3, tie - 0.03, 2.14], [-1.1, tie + 0.05, 2.21], [-2.0, tie - 0.02, 2.13], [-2.9, tie + 0.05, 2.2], [-3.7, tie, 2.15]]), { every: 0.052, seed: 1, spread: 0.1 });
    vine(over, G, all3([[2.3, 3.0, 4.6], [2.2, 3.7, 4.2], [1.9, tie + 0.03, 3.88], [1.1, tie - 0.03, 3.81], [0.2, tie + 0.04, 3.88], [-0.7, tie - 0.02, 3.8], [-1.0, tie + 0.5, 3.84], [-1.02, tie + 1.1, 3.84]]), { every: 0.06, seed: 2, spread: 0.1 });
    for (const [x, d, long, seed] of [[1.55, 2.17, 0.72, 3], [0.86, 2.15, 0.36, 4], [-0.02, 2.18, 0.95, 5], [-0.72, 2.14, 0.44, 6], [-1.62, 2.2, 0.8, 7], [-2.6, 2.14, 0.5, 8], [1.32, 3.84, 0.62, 9], [0.42, 3.86, 0.34, 10], [-0.42, 3.82, 0.78, 11]]) vine(over, G, all3([[x, tie, d], [x + 0.05, tie - long * 0.3, d + 0.03], [x - 0.03, tie - long * 0.66, d - 0.02], [x + 0.03 * Math.sin(seed), tie - long, d + 0.02]]), { every: 0.034, size: 0.075, thick: 0.0035, seed, spread: 0.06 });
  }
  under.low.put(2.1, -2.95, 1.5, 1.1);

  ///////////////
  // The stairs
  ///////////////

  // A closed-string stair in its own frame: down along +x from the origin, `wide` along z. Its treads
  // stand half a riser about the line the feet take (plan.js). `rails`: 'posts' or 'wall' at either side,
  // set out over the strings; a rail on posts goes `to` that share of the way down.
  const stair = (m, frame, { run, rise, n, wide, rails: [r0, r1], to = 1 }) => {
    const S = maker(pile, frame, 0.002);
    const g = run / n, r = rise / n, tilt = Math.atan2(rise, run), long = Math.hypot(run, rise);
    const riser = new THREE.PlaneGeometry(wide - 0.05, r);
    for (let i = 0; i < 4; i += 1) riser.attributes.uv.setXY(i, riser.attributes.position.getX(i), riser.attributes.position.getY(i));
    for (let k = 1; k <= n; k += 1) {
      const y = -(k - 0.5) * r;
      S.box(m.oak, g + 0.035, 0.036, wide - 0.05, [(k - 0.5) * g + 0.012, y - 0.018, wide / 2], undefined, m === G ? 0.009 : 0);
      S.box(m.brass, 0.03, 0.006, wide - 0.24, [k * g + 0.008, y + 0.0015, wide / 2]);
      S.put(m.oakDark, riser, [(k - 1) * g + 0.018, y + r / 2 - 0.036, wide / 2], [0, Math.PI / 2, 0]);
    }
    S.box(m.oakDark, 0.02, r / 2, wide - 0.05, [run + 0.004, -rise + r / 4, wide / 2]);
    for (const z of [0.018, wide - 0.018]) {
      S.box(m.oakRed, long + 0.1, 0.34, 0.036, [run / 2, -rise / 2 - 0.02, z], [0, 0, -tilt], 0.008);
      S.box(m.oak, long + 0.1, 0.03, 0.056, [run / 2 + 0.17 * Math.sin(tilt), -rise / 2 - 0.02 + 0.17 * Math.cos(tilt) + 0.005, z], [0, 0, -tilt], 0.008);
    }
    S.box(m.oakDark, long, 0.02, wide - 0.05, [run / 2 - 0.15 * Math.sin(tilt), -rise / 2 - 0.15 * Math.cos(tilt) - 0.02, wide / 2], [0, 0, -tilt]);
    [r0, r1].forEach((kind, i) => {
      if (!kind) return;
      const z = i ? wide - 0.026 : 0.026, h = 0.93;
      if (kind === 'wall') {
        const z2 = i ? wide - 0.05 : 0.05, over = 0.12;
        S.bent(m.brass, [[-over, h - 0.03, i ? wide : 0], [-over + 0.03, h - 0.02, z2], [0.1, h - 0.06, z2], ...[0.3, 0.5, 0.7].map((u) => [run * u, h - rise * u, z2]), [run - 0.1, h - rise + 0.06, z2], [run + over - 0.03, h - rise - 0.03, z2], [run + over, h - rise - 0.04, i ? wide : 0]], 0.015, 16);
        for (const u of [0.08, 0.5, 0.92]) S.bent(m.brass, [[run * u, h - rise * u - 0.02, z2], [run * u, h - rise * u - 0.07, z2 + (i ? 0.02 : -0.02)], [run * u, h - rise * u - 0.07, i ? wide : 0]], 0.008, 4);
        return;
      }
      S.bar(m.oakRed, [0, h, z], [run * to, h - rise * to, z], 0.024);
      S.bar(m.brass, [0, h + 0.024, z], [run * to, h - rise * to + 0.024, z], 0.008);
      for (let k = 0; k < n * to - 0.5; k += 1) if (m === G) S.turned(m.oak, baluster(h - 0.17, 0.8), [(k + 0.5) * g, 0.155 - (k + 0.5) * r, z]); else for (const q of [0.28, 0.78]) S.bar(m.iron, [(k + q) * g, 0.1 - (k + q) * r, z], [(k + q) * g, h - (k + q) * r, z], 0.01);
    });
  };
  const basis = (ax, ay, az, o) => new THREE.Matrix4().makeBasis(new THREE.Vector3(...ax), new THREE.Vector3(...ay), new THREE.Vector3(...az)).setPosition(...o);
  // Down along the door's wall to the landing; down the lane; and up from the club room to the balcony.
  stair(G, basis([0, 0, -1], [0, 1, 0], [1, 0, 0], at3(SIDE[0], 0, RISER)), { run: 0.9, rise: -STEP, n: 4, wide: SIDE[1] - SIDE[0], rails: [null, null] });
  stair(G, basis([-1, 0, 0], [0, 1, 0], [0, 0, -1], at3(FLIGHT.x, STEP, HEAD)), { ...FLIGHT, rise: STEP - MID, n: 10, rails: ['wall', 'posts'], to: (FLIGHT.x - TURNPOST) / FLIGHT.run });
  stair(L, basis([0, 0, -1], [0, 1, 0], [1, 0, 0], at3(LOW.x0, MID, LANE.d)), { ...LANE, rise: MID - GROUND, n: 11, rails: ['wall', 'posts'] });
  stair(K, basis([-1, 0, 0], [0, 1, 0], [0, 0, -1], at3(CLIMB.x, MID, CLIMB.d)), { ...CLIMB, rise: MID - GROUND, n: 11, rails: ['posts', 'posts'] });
  newel(G, TURNPOST, MID, LANE.d - 0.02, 1.1);
  newel(L, TURNPOST, GROUND, LANE.d + LANE.run + 0.05, 1.0);
  for (const d of [CLIMB.d + 0.015, CLIMB.d + CLIMB.wide - 0.015]) { newel(K, CLIMB.x + 0.01, MID, d, 1.0, 0.7); newel(K, CLIMB.x - CLIMB.run - 0.04, GROUND, d, 1.0, 0.7); }
  // The landing, and what closes in under the stairs.
  boardsAt(L.boards, LOW.x0, FLIGHT.x - FLIGHT.run + 0.02, HEAD, LANE.d, MID + FLOOR_UP);
  box(L.oakDark, LANE.wide, 0.3, 0.03, at3(LOW.x0 + LANE.wide / 2, MID - 0.17, LANE.d + 0.015));
  cut(L.oakDark, [[LOW.x0, MID], [WELL.x0, MID], [WELL.x0, LID], [LOW.x0, LID]], [], (x, y) => at3(x, y, HEAD), flatUv, [0, 0, -1]);
  const headOf = (d) => GROUND + (MID - GROUND) * (1 - (d - LANE.d) / LANE.run), DEN = { d0: 2.78, d1: 3.8, x: LOW.x0 + LANE.wide - 0.02 };
  cut(L.oakDark, [[LANE.d, GROUND], [LANE.d + LANE.run, GROUND], [LANE.d, MID - 0.1]], [[[DEN.d0, GROUND + 0.02], [DEN.d1, GROUND + 0.02], [DEN.d1, headOf(DEN.d1) - 0.3], [DEN.d0, headOf(DEN.d0) - 0.3]]], (d, y) => at3(DEN.x, y, d), flatUv, [1, 0, 0]);
  fielded(L.oak, 0.48, 0.56, at3(DEN.x + 0.002, GROUND + 0.4, 4.08), [0, Math.PI / 2, 0]);
  // Its two tallest panels are out, and in there under the stair, by a lamp left on for him, is where a robot dog has his bed.
  // Laid out from the middle of the opening: x along it to the right, z out toward the court.
  {
    const D = maker(pile, new THREE.Matrix4().makeRotationY(TOWARD.right).setPosition(...at3(DEN.x, GROUND + FLOOR_UP, (DEN.d0 + DEN.d1) / 2))), wide = DEN.d1 - DEN.d0;
    const top = (x) => headOf((DEN.d0 + DEN.d1) / 2 + x) - 0.3 - GROUND, lean = -Math.atan((MID - GROUND) / LANE.run);
    for (const s of [-1, 1]) D.box(L.oakRed, 0.05, top((s * wide) / 2) + (s < 0 ? 0.05 : 0), 0.03, [s * (wide / 2 + 0.022), top((s * wide) / 2) / 2, 0.012], undefined, 0.008);
    D.box(L.oakRed, wide / Math.cos(lean) + 0.07, 0.05, 0.034, [0, top(0) + 0.03, 0.014], [0, 0, lean], 0.008);
    // Boarded at either hand, no two boards cut to a length, against the bricks at its back.
    for (const s of [-1, 1]) for (let k = 0; k < 6; k += 1) D.box(k % 3 === 1 ? L.oakRed : L.oak, 0.018, top((s * wide) / 2) + 0.1 - 0.05 * scatter(k * 3.1 + s), 0.212, [s * (wide / 2 + 0.03 + 0.004 * scatter(k + s)), top((s * wide) / 2) / 2 + 0.03, -0.13 - k * 0.216], undefined, 0.004);
    // The lamp: a green shade on its flex.
    D.bent(L.black, [[-0.16, 1.62, -0.5], [-0.15, 1.45, -0.49], [-0.16, 1.27, -0.49]], 0.004, 10);
    D.turned(L.brass, [[0.017, 1.21], [0.02, 1.225], [0.019, 1.26], [0.008, 1.275]], [-0.16, 0, -0.49]);
    D.turned(L.enamel, [[0.112, 1.15], [0.108, 1.156], [0.07, 1.196], [0.022, 1.222]], [-0.16, 0, -0.49]);
    D.turned(L.lining, [[0.11, 1.15], [0.068, 1.192], [0.02, 1.218]], [-0.16, 0, -0.49], undefined, 40, true);
    D.put(bulb, globe(0.027), [-0.16, 1.163, -0.49]);
    // His basket, its rim plaited, a cushion in it gone flat in the middle, and a tartan he does not need; and the ball.
    for (const [r, y, t] of [[0.262, 0.035, 0.034], [0.274, 0.083, 0.032], [0.282, 0.131, 0.036]]) D.put(L.straw, new THREE.TorusGeometry(r, t, 7, 30).rotateX(Math.PI / 2), [0.03, y, -0.5], [0, 0.16, 0], [1.24, 1, 0.92]);
    for (let k = 0; k < 26; k += 1) { const a = (k / 26) * TAU, [x, z] = [Math.cos(a) * 0.306 * 1.24, Math.sin(a) * 0.306 * 0.92]; D.bar(L.ash, [0.03 + x * 0.94, 0.01, -0.5 + z * 0.94], [0.03 + x, 0.155, -0.5 + z], 0.0065); }
    const pad = new THREE.SphereGeometry(1, 40, 18), pp = pad.attributes.position, tufts = [[0, 0], [0.48, 0.12], [-0.46, 0.2], [0.1, -0.55], [-0.12, 0.6]];
    for (let i = 0; i < pp.count; i += 1) {
      const [x, y, z] = [pp.getX(i), pp.getY(i), pp.getZ(i)], r = Math.hypot(x, z);
      const pulled = tufts.reduce((sum, [u, v]) => sum + Math.exp(-((x - u) ** 2 + (z - v) ** 2) / 0.016), 0), crease = 0.05 * Math.sin(Math.atan2(z, x) * 9 + r * 4) * r * r;
      if (y > 0) pp.setY(i, Math.sqrt(y) * (0.95 - 0.3 * Math.exp(-r * r * 4)) - 0.5 * pulled + crease);
    }
    pad.computeVertexNormals();
    D.put(L.canvas, pad, [0.03, 0.08, -0.5], [0, 0.16, 0], [0.33, 0.115, 0.24]);
    for (const [u, v] of tufts) D.put(L.brass, globe(0.007), [0.03 + u * 0.33, 0.137, -0.5 + v * 0.24]);
    folded(L, at3(DEN.x - 0.56, GROUND + FLOOR_UP + 0.17, 3.17), 0.5, 0.72);
    D.put(L.rubber, globe(BALL), [0.17, 0.205, -0.42]);
    for (const x of [-0.006, 0.006]) D.put(L.wax, new THREE.CircleGeometry(0.0036, 10), [0.17 + x, 0.205 + BALL * 0.76, -0.42 + BALL * 0.66], [-0.85, 0, 0]);
    // His name over it, enamelled.
    const plate = paint('#FFFFFF', { rough: 0.24, emissive: '#2A2014' });
    plate.map = plate.emissiveMap = houndPicture();
    D.put(lay(gleam(plate, 0.35, false), 'lane'), new THREE.PlaneGeometry(0.46, 0.23), [-wide / 2 - 0.004, 0.98, -0.74], [0.03, Math.PI / 2, 0]);
    D.box(L.oakRed, wide, 0.014, 0.05, [0, 0.012, -0.01], undefined, 0.003);
    // What he is charged from: a brass box on the boards with a dial, a green light, and a curled flex down to a plug in the basket.
    D.box(L.brass, 0.05, 0.2, 0.15, [-wide / 2 + 0.03, 0.62, -0.62], undefined, 0.012);
    D.turned(L.steel, [[0.032, 0], [0.032, 0.008], [0.026, 0.011], [0, 0.011]].reverse(), [-wide / 2 + 0.054, 0.655, -0.62], [0, 0, -Math.PI / 2], 24);
    D.turned(L.black, [[0.019, 0], [0.019, 0.013], [0.012, 0.016], [0, 0.016]].reverse(), [-wide / 2 + 0.054, 0.565, -0.62], [0, 0, -Math.PI / 2], 18);
    D.put(ready, globe(0.0085), [-wide / 2 + 0.058, 0.7, -0.567]);
    D.bent(L.black, Array.from({ length: 64 }, (_, k) => { const u = k / 63, a = k * 1.35, w = 0.017 * Math.min(1, 9 * u, 9 * (1 - u)); return [-wide / 2 + 0.075 + 0.2 * u ** 1.5 + Math.cos(a) * w, 0.56 - 0.4 * u - 0.16 * Math.sin(u * Math.PI) + 0.01 * Math.sin(a), -0.62 + 0.1 * u + Math.sin(a) * w]; }), 0.0038, 92, false, 4);
    // A steel bowl with nothing in it but a nut, a bolt and a spare fuse; and the marker's broom.
    D.turned(L.steel, [[0.09, 0], [0.098, 0.004], [0.08, 0.052], [0.074, 0.055], [0.062, 0.016], [0, 0.012]], [0.36, 0, -0.16]);
    D.turned(L.brass, [[0.012, 0], [0.012, 0.009], [0.006, 0.009]], [0.345, 0.0135, -0.165], [0, 0.4, 0], 6);
    D.bar(L.steel, [0.36, 0.02, -0.15], [0.392, 0.022, -0.172], 0.0055);
    D.bar(L.ash, [-0.33, 0.1, -0.2], [-wide / 2 + 0.03, 1.38, -0.3], 0.0115);
    D.box(L.oakRed, 0.05, 0.04, 0.27, [-0.332, 0.095, -0.2], [0, 0, 0.13], 0.01);
    for (let k = 0; k < 9; k += 1) D.box(L.straw, 0.036, 0.08, 0.026, [-0.326 + 0.006 * scatter(k), 0.038, -0.316 + k * 0.029], [0, 0, 0.1 + 0.1 * scatter(k * 3)]);
    // A shelf of what floors need: polish in tins, a can with a spout, boxes of balls that were tried and sent back.
    D.box(L.oakRed, 0.66, 0.022, 0.2, [-0.17, 0.86, -1.215], undefined, 0.005);
    for (const x of [-0.4, 0.06]) D.box(L.iron, 0.02, 0.11, 0.14, [x, 0.795, -1.25], undefined, 0.004);
    [[-0.43, 0.052, 0.045, 'red'], [-0.425, 0.047, 0.04, 'blue'], [-0.31, 0.04, 0.085, 'enamel']].forEach(([x, r, h, ink], k) => { const y = 0.871 + (k === 1 ? 0.046 : 0); D.turned(L[ink], [[r, 0], [r, h * 0.62]], [x, y, -1.2], undefined, 26); D.turned(L.brass, [[r * 1.03, h * 0.6], [r * 1.03, h * 0.97], [r * 0.97, h], [0, h]], [x, y, -1.2], undefined, 26); });
    D.turned(L.copper, [[0.05, 0], [0.052, 0.01], [0.046, 0.05], [0.014, 0.088], [0.012, 0.1], [0, 0.102]], [-0.19, 0.871, -1.2]);
    D.bar(L.copper, [-0.19, 0.95, -1.2], [-0.1, 1.03, -1.17], 0.0045);
    [[0.02, 0, 'cream', 0.1], [0.028, 0.062, 'red', -0.14], [0.015, 0.124, 'blue', 0.24]].forEach(([x, y, ink, a]) => { D.box(L[ink], 0.13, 0.06, 0.12, [x, 0.902 + y, -1.2], [0, a, 0], 0.003); D.box(L.white, 0.07, 0.03, 0.122, [x, 0.902 + y, -1.199], [0, a, 0]); });
    under.low.put(DEN.x - 0.5, -(DEN.d0 + DEN.d1) / 2 - 0.03, 0.72, 0.98);
    under.low.put(DEN.x - 0.16, -(DEN.d0 + DEN.d1) / 2 - 0.36, 0.26, 0.26);
  }

  ///////////////
  // The lane behind the glass
  ///////////////

  boardsAt(L.floor, LOW.x0, BX, LANE.d, FAR + 0.1, GROUND + FLOOR_UP);
  const DADO = GROUND + 1.52;
  // Glazed brick to the shoulder, plaster over it, a moulded tile between them.
  const dado = (m, u0, u1, to, n) => {
    cut(m.brick, [[u0, GROUND], [u1, GROUND], [u1, DADO], [u0, DADO]], [], to, flatUv, n);
    cut(m.plaster, [[u0, DADO], [u1, DADO], [u1, LID], [u0, LID]], [], to, flatUv, n);
  };
  dado(L, HEAD, FAR + 0.1, (d, y) => at3(LOW.x0, y, d), [1, 0, 0]);
  const course = (m, a, b) => { bar(m.enamel, a, b, 0.035); const lift = (p, dy) => [p[0], p[1] + dy, p[2]]; bar(m.brass, lift(a, 0.045), lift(b, 0.045), 0.01); };
  course(L, at3(LOW.x0 + 0.005, DADO, 4.0), at3(LOW.x0 + 0.005, DADO, FAR + 0.1));
  box(L.oakDark, 0.03, 0.16, FAR - 4.85, at3(LOW.x0 + 0.015, GROUND + 0.08, (FAR + 4.95) / 2), undefined, 0.01);
  // Bulkhead lamps on the wall, over the heads of those who pass.
  const bulkhead = (m, at, yaw) => {
    const S = maker(pile, new THREE.Matrix4().makeRotationY(yaw).setPosition(...at));
    S.turned(m.brass, [[0.13, 0], [0.135, 0.012], [0.125, 0.03], [0.105, 0.036]], [0, 0, 0], [Math.PI / 2, 0, 0]);
    const pane = new THREE.RingGeometry(0, 0.106, 30, 5), p = pane.attributes.position;
    for (let i = 0; i < p.count; i += 1) p.setZ(i, 0.03 + 0.072 * Math.sqrt(Math.max(0, 1 - (p.getX(i) ** 2 + p.getY(i) ** 2) / 0.0113)));
    pane.computeVertexNormals();
    S.put(lens, pane, [0, 0, 0]);
    S.bent(m.brass, [-1, -0.7, 0, 0.7, 1].map((u) => [u * 0.081, u * 0.081, 0.028 + 0.084 * Math.sqrt(1 - u * u * 0.98)]), 0.006, 6);
  };
  for (const [y, d] of [[-1.62, 3.9], [-2.42, 6.6]]) bulkhead(L, at3(LOW.x0 + 0.004, y, d), TOWARD.right);
  bulkhead(L, at3(-5.22, -0.82, HEAD + 0.004), TOWARD.back);
  const photos = photoPicture();
  const shots4 = [[0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5], [0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5]];
  [[5.95, 0], [7.25, 2], [7.88, 3]].forEach(([d, i]) => { behind(LOW.x0 + 0.004, -2.98, d, 0.74, 0.62, TOWARD.right); framed(L, photos, 0.46, 0.345, at3(LOW.x0 + 0.002, -2.94, d), TOWARD.right, { mat: shots4[i], bevel: 0.035, glow: '#3A2C1C', rough: 0.2 }); });
  // Where either climb ends, a notice on the wall ahead.
  const notices = noticePicture();
  framed(L, notices, 0.42, 0.588, at3(LOW.x0 + 0.002, -1.2, 1.88), TOWARD.right, { mat: [0, 0, 0.5, 1], bevel: 0.03, glow: '#3A2C1C', rough: 0.3 });
  framed(K, notices, 0.42, 0.588, at3(LOW.x1 - 0.002, -1.2, CLIMB.d + CLIMB.wide / 2), TOWARD.left, { mat: [0.5, 0, 0.5, 1], bevel: 0.03, glow: '#3A2C1C', rough: 0.3 });
  framed(L, rulesPicture(), 0.3, 0.4, at3(LOW.x0 + 0.002, -2.98, 5.36), TOWARD.right, { bevel: 0.03, glow: '#3A2C1C', rough: 0.2 });
  for (const [d, y] of [[2.7, -1.1], [3.35, -1.1], [5.0, -1.6], [5.55, -1.6]]) shipRoundel(L, 0.3, at3(LOW.x0 + 0.004, y, d), TOWARD.right, false);

  ///////////////
  // The club room, under the corridors
  ///////////////

  cut(K.floor, clubPlan, [], (x, d) => at3(x, GROUND + FLOOR_UP, d), (x, d) => [d, x], [0, 1, 0]);
  dado(K, FAR + 0.1, drumAt(LOW.x0), (d, y) => at3(LOW.x0, y, d), [1, 0, 0]);
  dado(K, FAR + 0.1, drumAt(LOW.x1), (d, y) => at3(LOW.x1, y, d), [-1, 0, 0]);
  cut(K.brick, [[BX - 0.06, GROUND], [LOW.x1, GROUND], [LOW.x1, DADO], [BX - 0.06, DADO]], [], (x, y) => at3(x, y, FAR + 0.1), flatUv, [0, 0, -1]);
  cut(K.plaster, [[BX - 0.06, DADO], [LOW.x1, DADO], [LOW.x1, MID - 0.12], [BX - 0.06, MID - 0.12]], [], (x, y) => at3(x, y, FAR + 0.1), flatUv, [0, 0, -1]);
  cut(K.plaster, [[FX, MID], [LOW.x1, MID], [LOW.x1, LID], [FX, LID]], [], (x, y) => at3(x, y, FAR + 0.1), flatUv, [0, 0, -1]);
  box(K.oak, 0.14, MID - GROUND, 0.14, at3(BX - 0.02, (MID + GROUND) / 2, FAR + 0.06), undefined, 0.02);
  course(K, at3(LOW.x0 + 0.005, DADO, FAR + 0.1), at3(LOW.x0 + 0.005, DADO, drumAt(LOW.x0)));
  course(K, at3(LOW.x1 - 0.005, DADO, FAR + 0.1), at3(LOW.x1 - 0.005, DADO, drumAt(LOW.x1)));
  course(K, at3(BX, DADO, FAR + 0.105), at3(LOW.x1, DADO, FAR + 0.105));
  box(K.oakDark, LOW.x1 - BX, 0.16, 0.03, at3((LOW.x1 + BX) / 2, GROUND + 0.08, FAR + 0.115), undefined, 0.01);
  for (const x of [LOW.x0 + 0.015, LOW.x1 - 0.015]) box(K.oakDark, 0.03, 0.16, 3.4, at3(x, GROUND + 0.08, FAR + 1.8), undefined, 0.01);
  // Across the far end no built wall but the ship's own: the drum of its great shaft coming through, bronze,
  // ribbed, its roundels alight, with the club's bricks and shelf run up against it as best they would go.
  const round2 = (m, y0, y1, r, x0 = LOW.x0, x1 = LOW.x1, n = 28) => {
    const pos = [], nor = [], uv = [];
    const a0 = Math.asin((x0 - DRUM.x) / r), a1 = Math.asin((x1 - DRUM.x) / r);
    for (let k = 0; k < n; k += 1) {
      const [p, q] = [k, k + 1].map((i) => a0 + ((a1 - a0) * i) / n);
      for (const [a, y] of [[p, y0], [q, y0], [q, y1], [p, y0], [q, y1], [p, y1]]) { pos.push(DRUM.x + Math.sin(a) * r, y, -(DRUM.d - Math.cos(a) * r)); nor.push(Math.sin(a), 0, Math.cos(a)); uv.push(a * r, y); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    put(m, g, [0, 0, 0]);
  };
  round2(K.brick, GROUND, GROUND + 1.08, DRUM.r + 0.09);
  round2(K.drum, GROUND + 1.08, LID, DRUM.r);
  const onDrum = (x, y, out = 0) => { const a = Math.asin((x - DRUM.x) / DRUM.r); return [[DRUM.x + Math.sin(a) * (DRUM.r + out), y, -(DRUM.d - Math.cos(a) * (DRUM.r + out))], a]; };
  const hoopAt = (m, y, r, t, n) => bent(m, Array.from({ length: 9 }, (_, k) => { const x = LOW.x0 + 0.02 + (k * (LOW.x1 - LOW.x0 - 0.04)) / 8, a = Math.asin((x - DRUM.x) / r); return [x, y, -(DRUM.d - Math.cos(a) * r)]; }), t, n);
  hoopAt(K.oakRed, GROUND + 1.1, DRUM.r + 0.1, 0.045, 14);
  hoopAt(K.brass, -2.72, DRUM.r + 0.07, 0.034, 16);
  hoopAt(K.brass, -0.76, DRUM.r + 0.07, 0.03, 13);
  // The drum's plates, bolted between its ribs, a great roundel in each and a pair of small ones under; over them the ship's
  // pipes going round, clamped at every rib; between plate and rail what has to be read or turned.
  const inDrum = (x, y, out = 0) => { const [at, a] = onDrum(x, y, out); return new THREE.Matrix4().makeRotationY(a).setPosition(...at); };
  const bolt = (F, x, y, z, r = 0.012) => F.turned(K.brass, [[r, 0], [r * 0.86, r * 0.45], [0, r * 0.7]], [x, y, z], [Math.PI / 2, 0, 0], 7);
  for (let k = 0; k < 7; k += 1) {
    const F = maker(pile, inDrum(-5.1 + k * 1.4, 0));
    F.box(K.bronze, 0.17, LID - GROUND - 1.1, 0.07, [0, (LID + GROUND + 1.1) / 2, 0.035], undefined, 0.022);
    F.box(K.drum, 0.07, LID - GROUND - 1.16, 0.03, [0, (LID + GROUND + 1.1) / 2, 0.078], undefined, 0.01);
    if (!plain) for (let j = 0; j < 9; j += 1) for (const u of [-0.058, 0.058]) bolt(F, u, GROUND + 1.24 + j * 0.37, 0.069);
  }
  for (let k = 0; k < 6; k += 1) {
    const x = -4.4 + k * 1.4, F = maker(pile, inDrum(x, 0)), cased = Math.abs(x - CUPS.x) < 1.3, low = x < 0.95;
    F.box(K.bronze, 1.08, 1.04, 0.03, [0, -1.72, 0.015], undefined, 0.012);
    for (const [u, v] of [[-0.49, -0.47], [0.49, -0.47], [0.49, 0.47], [-0.49, 0.47], [0, 0.48], [0, -0.48]]) bolt(F, u, -1.72 + v, 0.03, 0.015);
    // Fins pressed into the plate's corners, for its heat.
    if (!plain) for (const s of [-1, 1]) for (const q of [-1, 1]) for (let j = 0; j < 4; j += 1) F.box(K.drum, 0.1 - j * 0.018, 0.014, 0.018, [s * (0.42 - j * 0.009), -1.72 + q * (0.4 - j * 0.032), 0.036], undefined, 0.004);
    shipRoundel(K, 0.56, onDrum(x, -1.72, 0.032)[0], onDrum(x, 0)[1], true);
    if (!low) continue;
    F.box(K.bronze, 1.08, 0.72, 0.022, [0, -3.24, 0.011], undefined, 0.01);
    if (cased) continue;
    for (const dx of [-0.27, 0.27]) shipRoundel(K, 0.27, new THREE.Vector3(dx, -3.16, 0.022).applyMatrix4(inDrum(x, 0)).toArray(), onDrum(x, 0)[1], true);
    for (const u of [-0.5, 0, 0.5]) for (const v of [-0.32, 0.32]) bolt(F, u, -3.24 + v, 0.022);
    F.box(K.brass, 0.2, 0.05, 0.004, [0, -3.5, 0.024], undefined, 0.0015);
    for (const s of [-1, 1]) bolt(F, s * 0.09, -3.5, 0.026, 0.004);
  }
  for (const [y, out, r, m] of [[-1.0, 0.075, 0.026, 'copper'], [-0.925, 0.06, 0.017, 'brass'], [-1.085, 0.062, 0.016, 'iron'], [-2.46, 0.06, 0.03, 'copper'], [-2.555, 0.05, 0.014, 'iron']]) hoopAt(K[m], y, DRUM.r + out, r, plain ? 14 : 34);
  for (let k = 0; k < 7; k += 1) {
    const F = maker(pile, inDrum(-5.1 + k * 1.4, 0));
    F.box(K.brass, 0.05, 0.25, 0.02, [0, -1.005, 0.112], undefined, 0.006);
    F.box(K.brass, 0.05, 0.19, 0.02, [0, -2.5, 0.105], undefined, 0.006);
    for (const y of [-0.895, -1.115, -2.42, -2.58]) bolt(F, 0, y, y > -2 ? 0.122 : 0.115, 0.01);
  }
  // On the pipe: couplings, a wheel, two dials that disagree.
  const dial = basic('#FFFFFF');
  dial.map = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#E9DCB8';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = pen.fillStyle = '#2A1A10';
    for (let k = 0; k <= 30; k += 1) { const a = Math.PI * (0.75 + (k / 30) * 1.5), big = k % 5 === 0; pen.lineWidth = big ? 5 : 2; pen.beginPath(); pen.moveTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); pen.lineTo(128 + Math.cos(a) * (big ? 88 : 98), 128 + Math.sin(a) * (big ? 88 : 98)); pen.stroke(); }
    pen.strokeStyle = '#B4281C';
    pen.lineWidth = 9;
    pen.beginPath();
    pen.arc(128, 128, 82, Math.PI * 1.95, Math.PI * 2.25);
    pen.stroke();
    pen.textAlign = 'center';
    pen.font = '600 30px Georgia, serif';
    pen.fillText('HUM', 128, 196);
  });
  dial.color.set('#C8B48C');
  for (const [x, turnTo] of [[-1.66, 0.6], [-0.34, -1.9]]) {
    const F = maker(pile, inDrum(x, -2.46, 0.06));
    F.turned(K.brass, [[0.024, 0], [0.024, 0.05], [0.034, 0.056]], [0, 0, 0], [Math.PI / 2, 0, 0]);
    F.turned(K.brass, [[0.05, 0.05], [0.086, 0.052], [0.094, 0.062], [0.094, 0.088], [0.088, 0.096], [0.078, 0.092], [0.077, 0.084]], [0, 0, 0], [Math.PI / 2, 0, 0], 40);
    F.put(dial, new THREE.CircleGeometry(0.079, 36), [0, 0, 0.082]);
    F.box(K.black, 0.005, 0.07, 0.002, [Math.sin(turnTo) * 0.024, Math.cos(turnTo) * 0.024, 0.087], [0, 0, -turnTo], 0.001);
    F.turned(K.brass, [[0.009, 0], [0, 0.006]], [0, 0, 0.086], [Math.PI / 2, 0, 0], 16);
  }
  {
    const F = maker(pile, inDrum(-1.0, -2.46, 0.06));
    F.turned(K.brass, [[0.044, -0.05], [0.044, -0.034], [0.034, -0.03], [0.034, 0.03], [0.044, 0.034], [0.044, 0.05]], [0, 0, 0], [0, 0, Math.PI / 2]);
    F.turned(K.brass, [[0.022, 0], [0.022, 0.045], [0.012, 0.06], [0.009, 0.1]], [0, 0, 0], [Math.PI / 2, 0, 0]);
    F.put(K.red, new THREE.TorusGeometry(0.075, 0.009, 9, 40), [0, 0, 0.095]);
    for (let j = 0; j < 5; j += 1) F.box(K.red, 0.009, 0.07, 0.008, [Math.sin((j / 5) * TAU) * 0.036, Math.cos((j / 5) * TAU) * 0.036, 0.095], [0, 0, (-j / 5) * TAU], 0.002);
    F.turned(K.brass, [[0.014, 0], [0.012, 0.008], [0, 0.011]], [0, 0, 0.098], [Math.PI / 2, 0, 0]);
  }
  shipRoundel(K, 0.4, at3(LOW.x0 + 0.004, -1.7, 9.4), TOWARD.right, false);
  shipRoundel(K, 0.4, at3(LOW.x0 + 0.004, -1.7, 10.5), TOWARD.right, false);

  // The lockers: oak, fielded, louvred, a brass number on each. One has been left open.
  const numbers = canvasTex(512, 64, (pen, w, h) => {
    pen.fillStyle = '#E2B65A';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#2A1608';
    pen.font = '700 40px ' + FACE;
    pen.textAlign = 'center';
    for (let k = 0; k < 8; k += 1) pen.fillText(['7', '8', '9', '10', '11', '12', '13', '900'][k], (k + 0.5) * 64, 47);
  });
  const numberFace = paint('#FFFFFF', { rough: 0.3, metal: 0.3, emissive: '#3A2810' });
  numberFace.map = numbers;
  const numbered = lay(numberFace, 'club');
  const lockW = 0.52, lockH = 1.98, lockers = 4;
  // Their own frame: along the wall from its near end, up from the floor, out from the wall.
  const row = new THREE.Matrix4().makeRotationY(TOWARD.right).setPosition(...at3(LOW.x0 + 0.02, GROUND, 9.25)), B = maker(pile, row);
  const long = lockW * lockers;
  under.low.put(-5.2, -(9.25 + long / 2), 0.75, long * 1.12);
  B.box(K.oakDark, long + 0.06, 0.1, 0.46, [long / 2, 0.05, 0.24]);
  B.box(K.oakRed, long + 0.12, 0.07, 0.56, [long / 2, 0.1 + lockH + 0.035, 0.27], undefined, 0.016);
  for (let k = 0; k <= lockers; k += 1) B.box(K.oakRed, 0.026, lockH, 0.46, [k * lockW, 0.1 + lockH / 2, 0.24], undefined, 0.006);
  for (let k = 0; k < lockers; k += 1) {
    const open = k === 2;
    const door = row.clone().multiply(open
      ? new THREE.Matrix4().makeTranslation((k + 1) * lockW, 0.1, 0.51).multiply(new THREE.Matrix4().makeRotationY(2.92)).multiply(new THREE.Matrix4().makeTranslation(-lockW / 2, 0, 0))
      : new THREE.Matrix4().makeTranslation((k + 0.5) * lockW, 0.1, 0.48 + 0.006 * scatter(k * 3)));
    const D = maker(pile, door, 0.0003);
    lockerDoor(maker(pile, door, 0.0003), K, lockW - 0.034, lockH - 0.02, ([nx, ny, nz]) => {
      const plate = new THREE.CircleGeometry(0.03, 30);
      for (let i = 0; i < plate.attributes.uv.count; i += 1) plate.attributes.uv.setX(i, ([1, 2, 7, 6, 7][k] + plate.attributes.uv.getX(i)) / 8);
      D.put(numbered, plate, [nx, ny, nz + 0.003]);
      D.turned(K.brass, [[0.031, 0], [0.036, 0.002], [0.036, 0.006], [0.0295, 0.006]], [nx, ny, nz], [Math.PI / 2, 0, 0]);
    }, k);
    if (open) for (const y of [0.4, lockH - 0.42]) D.box(K.oak, lockW - 0.14, 0.07, 0.012, [0, y, -0.016], undefined, 0.003);
  }
  // Behind the open one, where its back should be, rather more room than there is.
  const deep = vista(lockW - 0.03, lockH - 0.02, deepPicture(), { beyond: 2.2, size: [2.9, 4.1], at: [0, 0.3], tint: '#FFFFFF' });
  deep.position.set(...at3(LOW.x0 + 0.22, GROUND + 0.1 + lockH / 2, 9.25 + 2.5 * lockW));
  deep.rotation.y = TOWARD.right;
  room.add(deep);
  // What stands on top of them: a straw boater and a leather case.
  // And over the open door the scarf that was found.
  {
    const over = new THREE.Matrix4().makeTranslation(3 * lockW, 0.1, 0.51).multiply(new THREE.Matrix4().makeRotationY(2.92)).multiply(new THREE.Matrix4().makeTranslation(0.05 - lockW / 2, lockH - 0.01, 0));
    const g = new THREE.PlaneGeometry(1, 1, 5, 9), p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const across = p.getX(i), row1 = Math.floor(i / 6), down = Math.max(0, row1 - 2) / 7;      // up the back, over the edge, and down
      const fall = 1.56 * down + 0.03 * across * Math.sin(3 * down), wave = row1 < 2 ? 0 : (0.5 + 0.5 * Math.sin(across * 9 + 1.2 + 2.2 * down)) * 0.026 * Math.min(1, 0.35 + down * 2);
      p.setXYZ(i, across * (0.225 - 0.03 * Math.sin(down * 2.6)) + 0.02 * Math.sin(down * 4.2), row1 ? 0.004 - fall : -0.25, -(row1 < 2 ? -0.014 : 0.0145 + 0.018 * Math.min(1, down * 4) + wave));
    }
    g.computeVertexNormals();
    maker(pile, row.clone().multiply(over)).put(K.scarf, g, [0, 0, 0]);
  }
  const boater = (m, at, turn = [0, 0, 0]) => {
    turned(m.straw, [[0.165, 0], [0.168, 0.006], [0.1, 0.012], [0.098, 0.085], [0.09, 0.094], [0, 0.096]], at, turn);
    turned(m.red, [[0.1012, 0.014], [0.1005, 0.046]], at, turn);
  };
  const shelfTop = 0.1 + lockH + 0.07;
  boater(K, at3(-5.2, GROUND + shelfTop, 9.72), [0, 0.4, 0]);
  B.box(K.hide, 0.52, 0.26, 0.34, [1.5, shelfTop + 0.13, 0.26], [0, 0.1, 0], 0.03);
  for (const u of [1.36, 1.64]) B.box(K.oakDark, 0.03, 0.27, 0.35, [u, shelfTop + 0.133, 0.26 + (u - 1.5) * -0.1], [0, 0.1, 0], 0.004);

  // The cabinet of cups, against the drum across from the door, a pair of lamps hung before it.
  {
    const [at, a] = onDrum(CUPS.x, GROUND, 0.15);
    cupsCase({ room, frame: new THREE.Matrix4().makeRotationY(a).setPosition(...at), maker: (frame, off, into = pile) => maker(into, frame, off), m: K, plain, time: own.sway });
    under.low.put(at[0], at[2] + CASE.deep / 2, CASE.wide * 1.2, 0.85, a);
    const shade = (m, x, y, d) => {
      const { turned } = maker(pile, null, 0.0011);
      turned(m.brass, [[0.012, 0.22], [0.03, 0.2], [0.034, 0.15], [0.05, 0.14]], at3(x, y, d));
      turned(m.enamel, [[0.045, 0.15], [0.09, 0.14], [0.17, 0.08], [0.215, 0.0], [0.218, -0.012]], at3(x, y, d));
      turned(m.lining, [[0.216, -0.012], [0.212, 0], [0.165, 0.072], [0.088, 0.13], [0, 0.14]], at3(x, y, d), undefined, undefined, true);
      put(bulb, globe(0.045), at3(x, y + 0.035, d));
      turned(m.brass, [[0.02, 0.07], [0.02, 0.139]], at3(x, y, d), undefined, 8);
    };
    const [x0, y, d] = [-3.1, -2.42, 9.95];
    for (const x of [x0 - 0.45, x0 + 0.45]) { shade(K, x, y, d); bar(K.iron, at3(x, y + 0.22, d), at3(x, LID, d), 0.007); }
    bar(K.brass, at3(x0 - 0.57, y + 0.27, d), at3(x0 + 0.57, y + 0.27, d), 0.014);
  }
  // At the end of the way under the balcony the stringer's desk, a racket clamped on it half strung, its lamp, and
  // two rackets waiting on the wall. Laid out in its own frame: x to the right as one stands at it, z out from the wall.
  {
    const T = 0.8, z0 = 0.27, F = maker(pile, new THREE.Matrix4().makeRotationY(TOWARD.left).setPosition(...at3(LOW.x1, GROUND, DESK.d)));
    const frame = new THREE.Matrix4().makeRotationY(TOWARD.left).setPosition(...at3(LOW.x1, GROUND, DESK.d));
    bench(F, K, bulb, DESK.long, T, (x, y, z) => racket(K, frame.clone().multiply(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)).setPosition(x + 0.035 + AGES[1].b, y, z)), { ...AGES[1], wood: 'oakRed' }));
    // Its lamp, on a jointed arm off the wall.
    F.turned(K.brass, [[0.05, 0], [0.052, 0.008], [0.03, 0.02], [0.012, 0.026]], [0, 1.78, 0], [Math.PI / 2, 0, 0]);
    F.bent(K.brass, [[0, 1.78, 0], [0, 1.8, 0.16], [0, 1.77, 0.33], [0, 1.65, 0.4]], 0.01, 14);
    F.turned(K.enamel, [[0.118, -0.08], [0.115, -0.07], [0.06, 0], [0.03, 0.02]], [0, 1.63, 0.4]);
    F.turned(K.lining, [[0.116, -0.08], [0.112, -0.072], [0.058, -0.008], [0, 0]], [0, 1.63, 0.4], undefined, undefined, true);
    F.put(bulb, globe(0.03), [0, 1.58, 0.4]);
    F.box(K.oakRed, DESK.long, 0.09, 0.026, [0, 1.6, 0.013], undefined, 0.01);
    [[-0.38, 1], [0.38, 2]].forEach(([x, i]) => {
      racket(K, hung(LOW.x1 - 0.075, GROUND + 1.58, DESK.d - x, 0, TOWARD.left), { ...AGES[i], wood: ['', 'ash', 'steel'][i], gut: i === 1 ? 'nylon' : 'gut' });
      peg(K, LOW.x1 - 0.024, GROUND + 1.6, DESK.d - x - 0.02, TOWARD.left);
    });
    under.low.put(LOW.x1 - 0.27, -DESK.d, 0.85, DESK.long * 1.2);
  }
  // An oak post where the court's front wall ends at the balcony.
  box(K.oak, 0.14, LID - MID, 0.14, at3(FX + 0.04, (LID + MID) / 2, FAR + 0.05), undefined, 0.02);
  // On the shelf under it a basket of old balls gone grey.
  within(new THREE.Matrix4().makeTranslation(LOW.x1 - 0.27 - 1.45, 0.215, 8.56 - DESK.d), () => {
    turned(K.straw, [[0.15, 0], [0.19, 0.12], [0.215, 0.27], [0.228, 0.3], [0.21, 0.305], [0.2, 0.27], [0.17, 0.1]], at3(1.45, GROUND, 8.56));
    turned(K.black, [[0.2, 0.262], [0, 0.275]], at3(1.45, GROUND, 8.56));
    for (let k = 0; k < 7; k += 1) { const a = k * 2.4, r = 0.042 * Math.sqrt(k); put(k % 7 === 3 ? K.red : K.rubber, globe(0.031, 0.0045), at3(1.45 + Math.cos(a) * r, GROUND + 0.285 + 0.035 * Math.cos(r * 9) + 0.006 * scatter(k), 8.56 + Math.sin(a) * r)); }
  });
  // On the way to it a radiator with a towel put to dry on it, and over that a photograph and a lamp.
  radiator(maker(pile, new THREE.Matrix4().makeRotationY(TOWARD.back).setPosition(...at3(0.62, GROUND + FLOOR_UP, FAR + 0.118)), 0.0014), K);
  thrown(K, at3(0.86, GROUND + 0.795, FAR + 0.258), TOWARD.back, { w: 0.34, front: 0.36, rear: 0.24, k: 1.4 });
  under.low.put(0.95, -8.4, 1.5, 0.5);
  framed(K, photos, 0.52, 0.39, at3(1.0, HANG, FAR + 0.1), TOWARD.back, { mat: shots4[1], bevel: 0.035, glow: '#3A2C1C', rough: 0.2 });
  framed(K, planPicture(), 0.66, 0.4, at3(CHAIR.x, HANG, FAR + 0.1), TOWARD.back, { bevel: 0.035, glow: '#3A2C1C', rough: 0.2 });
  bulkhead(K, at3(2.3, -3.04, FAR + 0.104), TOWARD.back);
  // By the armchair a little table, its lamp and a letter. Two books by the letter (books.js).
  within(new THREE.Matrix4().makeTranslation(-1.28, 0, 11.75 - 8.6), () => {
    const lx = -0.82, ld = 11.75, lt = GROUND + 0.56, { turned } = maker(pile, null, 0.0009);
    turned(K.oakRed, [[0.17, 0], [0.18, 0.02], [0.06, 0.05], [0.03, 0.1], [0.045, 0.2], [0.026, 0.34], [0.04, 0.5], [0.24, 0.525], [0.265, 0.535], [0.265, 0.555], [0, 0.56]], at3(lx, GROUND, ld));
    turned(K.brass, [[0.07, 0], [0.074, 0.012], [0.04, 0.026], [0.014, 0.05], [0.02, 0.1], [0.012, 0.16], [0.012, 0.3], [0.006, 0.31], [0.005, 0.424]], at3(lx - 0.06, lt, ld + 0.06));
    turned(K.lining, [[0.07, 0.42], [0.09, 0.415], [0.15, 0.27], [0.152, 0.265]].reverse(), at3(lx - 0.06, lt, ld + 0.06));
    turned(frost, [[0.15, 0.266], [0.088, 0.412]], at3(lx - 0.06, lt, ld + 0.06), undefined, undefined, true);
    put(bulb, globe(0.03), at3(lx - 0.06, lt + 0.33, ld + 0.06));
    for (const [a, b] of [[0.085, 0], [0, 0.085]]) bar(K.brass, at3(lx - 0.06 - a, lt + 0.415, ld + 0.06 - b), at3(lx - 0.06 + a, lt + 0.415, ld + 0.06 + b), 0.004);
    box(K.white, 0.15, 0.004, 0.21, at3(lx + 0.02, lt + 0.002, ld - 0.13), [0, 0.35, 0]);
  });
  const read = stock('squash');
  read.pile({ at: [-1.99, GROUND + 0.565, -8.66], turn: 0.55, many: 2, loose: 0.6, most: 0.215, fits: (book) => book.w < 0.04 });
  read.done(room, { light: zone.club, glow: 0.04 });
  under.low.put(-2.1, -8.6, 0.8, 0.8);
  // Beneath the stair up to the balcony and its head, a cupboard, shut.
  cut(K.oakDark, [[CLIMB.x - CLIMB.run, GROUND], [LOW.x1, GROUND], [LOW.x1, MID - 0.1], [CLIMB.x, MID - 0.1]], [], (x, y) => at3(x, y, CLIMB.d + 0.012), flatUv, [0, 0, 1]);
  for (const x of [2.64, 3.18]) fielded(K.oak, 0.46, 1.86, at3(x, GROUND + 1.08, 9.609), undefined, 0.05, 0.02);
  {
    // Stiles and rails about its panels, strap hinges, a rim lock with the key left in it, and what is inside, on enamel.
    const F = maker(pile, new THREE.Matrix4().setPosition(...at3(0, GROUND, 9.612)), 0.0008);
    for (const x of [2.385, 2.895, 2.925, 3.435]) F.box(K.oakRed, 0.05, 2.06, 0.026, [x, 1.09, 0.012], undefined, 0.006);
    for (const x of [2.64, 3.18]) for (const [y, h] of [[0.11, 0.1], [2.07, 0.1], [1.2, 0.08]]) F.box(K.oakRed, 0.48, h, 0.024, [x, y, 0.012], undefined, 0.006);
    for (const s of [-1, 1]) for (const y of [0.42, 1.78]) {
      const x = 2.91 + s * 0.535;
      F.box(K.iron, 0.3, 0.036, 0.005, [x - s * 0.15, y, 0.028], undefined, 0.002);
      F.turned(K.iron, [[0.024, 0], [0.022, 0.004], [0, 0.005]], [x - s * 0.31, y, 0.026], [Math.PI / 2, 0, 0], 16);
      F.turned(K.iron, [[0.009, -0.026], [0.009, 0.026]], [x, y, 0.03]);
      for (const u of [0.05, 0.14, 0.23]) F.turned(K.steel, [[0.006, 0], [0, 0.0035]], [x - s * u, y, 0.0305], [Math.PI / 2, 0, 0], 8);
    }
    F.box(K.iron, 0.13, 0.1, 0.022, [2.985, 1.03, 0.034], undefined, 0.004);
    F.turned(K.brass, [[0.012, 0], [0.013, 0.012], [0.008, 0.02], [0.02, 0.034], [0.025, 0.046], [0.02, 0.058], [0, 0.062]], [2.955, 1.05, 0.044], [Math.PI / 2, 0, 0]);
    F.bar(K.brass, [3.02, 1.02, 0.044], [3.02, 1.02, 0.078], 0.0035);
    F.put(K.brass, new THREE.TorusGeometry(0.0125, 0.0032, 8, 22).rotateY(Math.PI / 2), [3.02, 1.02, 0.088]);
    F.bent(K.string, [[3.02, 1.01, 0.088], [3.022, 0.97, 0.082], [3.03, 0.93, 0.05]], 0.0014, 8, false, 4);
    F.box(K.white, 0.032, 0.05, 0.002, [3.034, 0.905, 0.046], [0, 0, 0.12]);
    const enamel = paint('#FFFFFF', { rough: 0.14, emissive: '#1A1610' });
    enamel.map = labelsPicture();
    const shown = lay(gleam(enamel, 0.5, false), 'club');
    F.put(shown, new THREE.PlaneGeometry(0.34, 0.17), [2.64, 1.55, 0.034]);
    F.box(K.black, 0.35, 0.18, 0.004, [2.64, 1.55, 0.031], undefined, 0.0015);
    for (const x of [-0.155, 0.155]) F.turned(K.brass, [[0.006, 0], [0, 0.004]], [2.64 + x, 1.55, 0.034], [Math.PI / 2, 0, 0], 10);
  }
  for (const [x, h] of [[1.93, 1.62], [1.45, 1.14], [0.97, 0.66]]) fielded(K.oak, 0.4, h, at3(x, GROUND + 0.1 + h / 2, 9.609), undefined, 0.05, 0.02, 0, 1.02);
  boardsAt(K.boards, CLIMB.x, LOW.x1, CLIMB.d, 10.96, MID + FLOOR_UP, true);
  box(K.oak, LOW.x1 - CLIMB.x, 0.15, 0.05, at3((LOW.x1 + CLIMB.x) / 2, MID - 0.065, 10.96), undefined, 0.014);
  bulkhead(K, at3(LOW.x1 - 0.004, -1.6, 11.25), TOWARD.left);
  // Between the armchair and the radiator three pegs: a towel, a net of balls, an umbrella with a handle that asks a question.
  within(new THREE.Matrix4().makeTranslation(...at3(-0.85, 0, FAR + 0.1)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeTranslation(-LOW.x0, 0, 9.94)), () => {
    box(K.oakRed, 0.03, 0.12, 1.0, at3(LOW.x0 + 0.02, -3.18, 9.94), undefined, 0.01);
    for (const d of [9.58, 9.94, 10.3]) peg(K, LOW.x0 + 0.035, -3.18, d, TOWARD.right);
    thrown(K, at3(LOW.x0 + 0.1, -3.17, 10.3), Math.PI / 2, { w: 0.3, front: 0.72, rear: 0.5, k: 2.2 });
  });

  {
    const wall = (x, y, z = 0.105) => new THREE.Matrix4().makeRotationY(TOWARD.back).setPosition(...at3(x, y, FAR + 0.1 + z));
    ballBag(maker(pile, wall(-0.85, -3.3)), K);
    umbrella(maker(pile, wall(-0.49, -3.33).multiply(new THREE.Matrix4().makeRotationY(0.4))), K);
    behind(-0.84, -3.55, FAR + 0.104, 1.3, 1.1, TOWARD.back);
  }

  ///////////////
  // The marker's balcony
  ///////////////

  boardsAt(K.boards, BX, LOW.x1, FAR, CLIMB.d, MID + FLOOR_UP, true);
  // Its underside: oak as far as the stair, plaster past it where little light comes.
  for (const [m, x0, x1] of [[K.soffit, BX, -0.05], [K.plaster, -0.05, LOW.x1]]) cut(m, [[x0, FAR + 0.1], [x1, FAR + 0.1], [x1, CLIMB.d], [x0, CLIMB.d]], [], (x, d) => at3(x, MID - 0.13, d), (x, d) => [x, d], [0, -1, 0]);
  box(K.oakDark, 0.1, 0.07, 1.35, at3(-0.05, MID - 0.155, 8.93), undefined, 0.012);
  // Its joists, and a moulding round them; a brass lamp let into it over the armchair.
  for (let x = BX + 0.3; x < -0.2; x += 0.46) box(K.soffit, 0.07, 0.06, CLIMB.d - FAR - 0.16, at3(x, MID - 0.158, (CLIMB.d + FAR) / 2 + 0.06), undefined, 0.012);
  for (const d of [FAR + 0.13, CLIMB.d - 0.05]) box(K.soffit, -BX - 0.1, 0.05, 0.05, at3((BX - 0.05) / 2, MID - 0.153, d), undefined, 0.012);
  put(lens, new THREE.CircleGeometry(0.085, 28).rotateX(Math.PI / 2), at3(-2.16, MID - 0.137, 8.78));
  turned(K.brass, [[0.085, 0], [0.115, -0.004], [0.106, -0.02], [0.085, -0.018]].reverse(), at3(-2.16, MID - 0.13, 8.78));
  box(C.oak, FX - BX + 0.1, 0.15, 0.05, at3((FX + BX) / 2 - 0.05, MID - 0.065, FAR - 0.02), undefined, 0.014);
  bar(C.red, at3(BX - 0.05, MID - 0.155, FAR - 0.02), at3(FX, MID - 0.155, FAR - 0.02), 0.022);
  box(K.oak, CLIMB.x - BX, 0.15, 0.05, at3((CLIMB.x + BX) / 2, MID - 0.065, CLIMB.d - 0.01), undefined, 0.014);
  box(K.oak, 0.05, 0.15, 1.45, at3(BX - 0.02, MID - 0.065, 8.87), undefined, 0.014);
  const PD = FAR + 0.05;
  // Iron uprights, bellied out a little, under an oak rail; in the middle the board he keeps the score on.
  const fence = (m, a, b, step, skip, hoops = true) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(long / step);
    for (let k = 0; k <= n; k += 1) {
      const x = a[0] + ((b[0] - a[0]) * k) / n, d = a[1] + ((b[1] - a[1]) * k) / n;
      if (skip?.(x)) continue;
      if (k === 0 || k === n || (k % 14 === 0 && hoops)) { box(m.oak, 0.085, 1.0, 0.085, at3(x, MID + 0.5, d), undefined, 0.012); box(m.oakRed, 0.12, 0.035, 0.12, at3(x, MID + 1.01, d), undefined, 0.012); turned(m.brass, [[0.034, 0], [0.042, 0.035], [0.028, 0.07], [0, 0.082]], at3(x, MID + 1.027, d)); }
      else { bar(m.iron, at3(x, MID, d), at3(x, MID + 0.94, d), 0.009); if (hoops && k % 7 === 3) put(m.iron, hoop(0.05, 0.007).rotateY(a[0] === b[0] ? Math.PI / 2 : 0), at3(x + (a[0] === b[0] ? 0 : step / 2), MID + 0.6, d + (a[0] === b[0] ? step / 2 : 0))); }
    }
    bar(m.oakRed, at3(a[0], MID + 0.96, a[1]), at3(b[0], MID + 0.96, b[1]), 0.026);
    bar(m.iron, at3(a[0], MID + 0.1, a[1]), at3(b[0], MID + 0.1, b[1]), 0.011);
  };
  const BOARD = { x: -0.95, w: 2.7, y: MID + 0.42, h: 1.0 };
  fence(C, [BX, PD], [FX - 0.02, PD], 0.12, (x) => Math.abs(x - BOARD.x) < BOARD.w / 2 + 0.05);
  fence(K, [BX, CLIMB.d - 0.04], [CLIMB.x - 0.08, CLIMB.d - 0.04], 0.15, null, false);
  fence(K, [CLIMB.x + 0.1, 10.92], [LOW.x1 - 0.04, 10.92], 0.15, null, false);
  fence(K, [BX, PD + 0.06], [BX, CLIMB.d - 0.1], 0.13, null, false);
  const slate = paint('#FFFFFF', { rough: 0.45, emissive: '#2A2418' });
  slate.map = slate.emissiveMap = boardPicture();
  put(lay(slate, 'court'), new THREE.PlaneGeometry(BOARD.w, BOARD.h), at3(BOARD.x, BOARD.y, FAR - 0.03));
  box(K.oakDark, BOARD.w + 0.1, BOARD.h + 0.1, 0.05, at3(BOARD.x, BOARD.y, FAR), undefined, 0.01);
  for (const s of [-1, 1]) {
    box(C.oakRed, 0.09, BOARD.h + 0.18, 0.08, at3(BOARD.x + s * (BOARD.w / 2 + 0.045), BOARD.y, FAR - 0.03), undefined, 0.018);
    box(C.oakRed, BOARD.w + 0.2, 0.09, 0.09, at3(BOARD.x, BOARD.y + s * (BOARD.h / 2 + 0.045), FAR - 0.035), undefined, 0.018);
    box(C.brass, BOARD.w, 0.012, 0.014, at3(BOARD.x, BOARD.y + s * (BOARD.h / 2 - 0.006), FAR - 0.042));
    turned(C.brass, [[0.045, 0], [0.047, 0.014], [0.026, 0.026], [0.038, 0.05], [0.03, 0.075], [0, 0.085]], at3(BOARD.x + s * (BOARD.w / 2 + 0.045), BOARD.y + BOARD.h / 2 + 0.09, FAR - 0.03));
  }
  for (const x of [-1.95, -0.95, 0.05]) { box(K.oak, 0.07, BOARD.h, 0.03, at3(x, BOARD.y, FAR + 0.036), undefined, 0.008); }
  const spare = [];                                     // (the spare numbers, hung below once they are drawn)
  // Four brass numbers, hinged across the middle.
  const numerals = lay(Object.assign(paint('#FFFFFF', { rough: 0.3, metal: 0.25, emissive: '#7A5A30' }), { map: numeralPicture() }), 'court');
  numerals.emissiveMap = numerals.map;
  const cards = [];
  const show = (card, digit) => {
    const uv = card.geometry.attributes.uv;
    [[0, 1], [1, 1], [0, 0], [1, 0]].forEach(([u, v], i) => uv.setXY(i, (digit + 0.03 + 0.94 * u) / 10, v));
    uv.needsUpdate = true;
  };
  // On its back, toward the marker: a rail of brass pegs, the numbers not in use hung along it, a ledge with his chalks.
  {
    const F = maker(pile, new THREE.Matrix4().makeRotationY(TOWARD.back).setPosition(...at3(BOARD.x, BOARD.y, FAR + 0.026)));
    for (const y of [0.33, 0.02]) F.box(K.oakRed, BOARD.w - 0.12, 0.05, 0.022, [0, y, 0.022], undefined, 0.006);
    for (let k = 0; k < 16; k += 1) {
      const row = k < 8 ? 0 : 1, x = -1.13 + (k % 8) * 0.322, y = row ? 0.02 : 0.33, digit = (k * 7 + 3) % 10;
      F.turned(K.brass, [[0.009, 0], [0.004, 0.006], [0.004, 0.034], [0.008, 0.04], [0, 0.043]], [x, y, 0.032], [Math.PI / 2, 0, 0], 10);
      if ([2, 9, 13].includes(k)) continue;
      const card = new THREE.PlaneGeometry(0.15, 0.225), uv = card.attributes.uv, lean = 0.04 * Math.sin(k * 3.1);
      for (let i = 0; i < 4; i += 1) uv.setX(i, (digit + 0.03 + 0.94 * uv.getX(i)) / 10);
      F.box(K.black, 0.16, 0.235, 0.006, [x, y - 0.105, 0.046], [0, 0, lean], 0.002);
      spare.push([F, card, [x, y - 0.105, 0.0496], [0, 0, lean]]);
    }
    F.box(K.oakRed, BOARD.w - 0.12, 0.024, 0.075, [0, -0.36, 0.044], undefined, 0.007);
    F.box(K.oak, BOARD.w - 0.12, 0.03, 0.012, [0, -0.35, 0.08], undefined, 0.004);
    for (const [x, m] of [[-0.8, 'white'], [-0.72, 'red'], [0.35, 'white'], [0.9, 'blue']]) F.bar(K[m], [x, -0.342, 0.05], [x + 0.055, -0.342, 0.058], 0.0052);
    F.box(K.canvas, 0.11, 0.04, 0.045, [0.12, -0.328, 0.05], [0, 0.2, 0], 0.008);
  }
  for (const [F, card, at, turn] of spare) F.put(numerals, card, at, turn);
  for (const dx of [-0.83, -0.49, 0.49, 0.83]) {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.45), numerals);
    card.position.set(...at3(BOARD.x + dx, BOARD.y - 0.14, FAR - 0.058));
    room.add(card);
    cards.push(card);
    show(card, 0);
    box(C.black, 0.33, 0.48, 0.02, at3(BOARD.x + dx, BOARD.y - 0.14, FAR - 0.044), undefined, 0.006);
  }
  // At the balcony's end his stool, his bell and his speaking trumpet.
  const sx = BX + 0.32, sd = 8.86;
  turned(K.hide, [[0, 0], [0.15, 0], [0.165, 0.02], [0.16, 0.05], [0.1, 0.07], [0, 0.072]], at3(sx, MID + 0.7, sd));
  for (let k = 0; k < 4; k += 1) { const a = (k / 4) * TAU + 0.78; bar(K.oakRed, at3(sx + Math.cos(a) * 0.1, MID + 0.71, sd + Math.sin(a) * 0.1), at3(sx + Math.cos(a) * 0.19, MID, sd + Math.sin(a) * 0.19), 0.016); }
  put(K.brass, hoop(0.15, 0.01).rotateX(Math.PI / 2), at3(sx, MID + 0.26, sd));
  under.mid.put(sx, -sd, 0.6, 0.6);
  turned(K.brass, [[0.085, 0], [0.088, 0.008], [0.06, 0.04], [0.045, 0.1], [0.028, 0.125], [0, 0.13]], at3(-3.35, MID + 1.2, PD));
  bent(K.iron, [at3(-3.35, MID + 0.98, PD), at3(-3.22, MID + 1.12, PD), at3(-3.24, MID + 1.32, PD), at3(-3.35, MID + 1.34, PD)], 0.012, 14);

  // The shade that the coral, the gallery and its brackets throw on the walls behind them, from the lamps
  // (thrown along each lamp's own lines) and from being near (straight back, soft), worked into the walls' pictures.
  const FRONT_AT = { map: frontMap, off: (p, i) => FX - p[i], a: (p, i) => -p[i + 2], lamp: ([x, y, z]) => [FX - x, -z, y], to: (d, y) => [(d - 0.5) / 7.35, 1 - (y - GROUND) / 8.9] };
  const NEAR_AT = { map: nearMap, off: (p, i) => -p[i + 2] - NEAR, a: (p, i) => p[i], lamp: ([x, y, z]) => [-z - NEAR, x, y], to: (x, y) => [(FX - x) / (FX - BX), 1 - (y - GROUND) / 3.92] };
  const throwOn = (wall, things, lamp, reach, blur, dark) => {
    const [h0, a0, y0] = lamp ? wall.lamp(lamp) : [0, 0, 0], shapes = [];
    for (const p of things.flat()) for (let i = 0; i + 8 < p.length; i += 9) {
      const spots = [0, 3, 6].map((q) => { const h = Math.max(0, wall.off(p, i + q)), a = wall.a(p, i + q), y = p[i + q + 1], k = lamp ? h0 / Math.max(h0 - h, 1e-3) : 1; return [h, a0 + (a - a0) * k, y0 + (y - y0) * k]; });
      if (spots.some(([h]) => h > reach)) continue;
      shapes.push(spots.flatMap(([, a, y]) => wall.to(a, y)));
    }
    castOn(wall.map, shapes, blur * Math.min(1, wall.map.image.width / 1000), dark);
  };
  const DOWNLIGHTS = DOWN.map((x) => at3(x, SOFFIT - 0.01, 3.13));
  throwOn(FRONT_AT, [coralLow, coralHigh], null, 0.5, 26, 0.4);
  throwOn(FRONT_AT, [coralLow, coralHigh, galleryUnder], null, 0.16, 8, 0.45);
  throwOn(FRONT_AT, [coralLow], COURT_LAMPS[2], 0.7, 10, 0.42);
  throwOn(NEAR_AT, [galleryUnder], null, 0.7, 22, 0.42);
  throwOn(NEAR_AT, [brackets, coralLow], null, 0.12, 7, 0.5);
  for (const lamp of COURT_LAMPS) throwOn(NEAR_AT, [brackets, coralLow], lamp, 0.7, 7, 0.16);
  for (const lamp of DOWNLIGHTS) throwOn(NEAR_AT, [brackets], lamp, 0.3, 16, 0.13);

  under.low.put(CHAIR.x, -CHAIR.d, 1.3, 1.25);
  // The rug between it and the cabinet.
  const rug = paint('#FFFFFF', { rough: 0.95 });
  rug.map = rugPicture();
  rug.color.set('#E8DCCC');
  const wool = new THREE.Mesh(pileOf(RUG.long, RUG.wide, 0.014, 6), zone.club(tufted(rug, 0.014)));
  wool.position.set(...at3(RUG.x, GROUND + FLOOR_UP + 0.002, RUG.d));
  wool.rotation.y = 0.025;
  room.add(wool);
  overcast(wool, RUG.long / 2, RUG.wide / 2, 0.014, '#3A1610');
  if (!plain) fringed(wool, RUG.long / 2, RUG.wide / 2, 0.085, 47);
  wool.traverse((one) => { if (one !== wool && one.isMesh && !one.material.userData.clubbed) { one.material.userData.clubbed = true; one.material.emissiveIntensity = 0.03; zone.club(one.material); } });
  under.low.put(RUG.x, -RUG.d, RUG.long * 1.13, RUG.wide * 1.2);
  pile.done();
  smudges.done();

  // An old wing armchair under the balcony, across from the cups: a plain one built here, the modelled one once it is read.
  const chair = new THREE.Group();
  chair.position.set(...at3(CHAIR.x, GROUND + FLOOR_UP, CHAIR.d));
  chair.rotation.y = Math.PI + 0.1;
  room.add(chair);
  {
    const seatPile = heap(chair), H = maker(seatPile);
    H.box(K.hide, 0.62, 0.2, 0.6, [0, 0.33, 0.02], undefined, 0.05);
    H.box(K.hide, 0.56, 0.12, 0.54, [0, 0.47, 0.05], undefined, 0.05);
    H.box(K.hide, 0.66, 0.78, 0.16, [0, 0.74, -0.3], [-0.14, 0, 0], 0.06);
    for (const s of [-1, 1]) { H.box(K.hide, 0.14, 0.36, 0.62, [s * 0.36, 0.45, 0.02], undefined, 0.05); H.box(K.hide, 0.12, 0.4, 0.24, [s * 0.35, 0.86, -0.2], undefined, 0.05); for (const z of [-0.24, 0.26]) H.turned(K.oakDark, [[0.02, 0], [0.03, 0.05], [0.026, 0.24]], [s * 0.3, 0, z]); }
    seatPile.done();
  }
  loadProp('armchair').then((prop) => {
    const material = prop.material.clone();
    material.emissive.set('#180804');
    const mesh = placed(prop, [new THREE.Matrix4().makeRotationY(prop.turn).scale(new THREE.Vector3(0.95, 0.95, 0.95))], zone.club(material));
    chair.children.slice().forEach((child) => { child.removeFromParent(); child.geometry?.dispose(); });
    chair.add(mesh);
  }).catch((error) => console.warn('squash: the armchair stays hand-built: ' + error.message));

  // The ball, and dust that shows only where the suns come down.
  const ball = new THREE.Mesh(globe(BALL), C.rubber);
  ball.position.copy(ballAt);
  room.add(ball);
  if (!plain) {
    const count = 900, at = new Float32Array(count * 3);
    for (let k = 0; k < count; k += 1) at.set([WELL.x0 + 0.1 + scatter(k * 1.7) * 6.7, GROUND + 0.3 + scatter(k * 2.9) * 9, -0.7 - scatter(k * 4.1) * 6.4], k * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
    const dust = new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms: { ...own, tall: { value: 800 } },
      vertexShader: SKY.replace(/texture2D\((\w+), (\w+), blur\)/g, 'texture2D($1, $2)') + `varying vec3 vOn; uniform float tall;
      void main() {
        vec3 p = position + 0.14 * vec3(sin(sway * 0.21 + position.z * 9.0), sin(sway * 0.17 + position.x * 7.0), cos(sway * 0.19 + position.y * 8.0));
        vOn = p.y > ${f(LID)} || p.z > -5.3 ? (lowSun(p) + 0.8 * highSun(p)) * (0.4 + 0.6 * sin(sway * 0.9 + position.x * 40.0) * sin(sway * 0.7 + position.y * 40.0)) : highSun(p) * 0.8;
        vec4 seen = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(0.0046 * tall / -seen.z, 1.0, 4.5);
      }`,
      fragmentShader: 'varying vec3 vOn; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.7, 0.38) * max(vOn, vec3(0.0)), 0.6 * smoothstep(1.0, 0.2, d)); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    dust.name = 'dust';
    dust.raycast = () => {};                            // nothing to point at or stand on
    room.add(dust);
  }

  shades.watch(new Set([frontWall, nearWall, farWall, courtFloor, G.plaster, C.plaster, L.plaster, K.plaster, C.crust, G.crust, C.rubber]));
  // Whoever stands on the court is in its polish, as far as the strips let them. (After the suns' watch, which keeps no other.)
  shineOn(room, courtFloor, { level: GROUND + FLOOR_UP, run: [-ctx.c.in[1], ctx.c.in[0]], strong: 0.7, edge: 0.8, soft: 0.02, broken: 0.5, grain: 0.1, reach: 3, light: { sky: '#7A6A54', side: '#5C4630', ground: '#6E5230', strong: 1.7 } });
  return { idle: rally({ ball, ballAt, own, cards, show, turnSuns: shades.turn, toRoom: ctx.toRoom }) };
}

///////////////
// The rally
///////////////

// The ball's round: where it touches, [x, over the floor, d], and how long it takes to get there from
// the place before. It falls as a ball does between them. It ends in the tin, lies a moment, and
// starts again of itself.
function rally({ ball, ballAt, own, cards, show, turnSuns, toRoom }) {
  const wall = FX - BALL, near = NEAR + BALL, far = FAR - BALL;
  const TOUCH = [
    [-2.2, 0, 7.0, 0], [-2.2, 0, 7.0, 1.6], [-1.2, 1.1, 6.4, 0.62],
    [wall, 2.2, 5.0, 0.42], [-0.6, 0, 4.0, 0.72], [-1.6, 0.9, 3.4, 0.4],
    [wall, 1.9, 4.0, 0.5], [0.2, 0, 5.6, 0.62], [-1.0, 1.0, 6.8, 0.42],
    [0.9, 1.5, far, 0.3], [wall, 1.2, 6.6, 0.26], [0.3, 0, 4.6, 0.5], [-0.9, 0.7, 3.6, 0.36],
    [wall, 2.9, 4.8, 0.5], [-1.4, 0, 6.0, 0.86], [-2.4, 1.1, 6.7, 0.4],
    [wall, 1.6, 5.6, 0.56], [0, 0, 3.8, 0.6], [-1.1, 1.0, near, 0.34], [-2.0, 0.9, 3.2, 0.24],
    [wall - 0.05, 0.34, 4.8, 0.55], [1.6, 0, 5.1, 0.24], [0.9, 0, 5.3, 0.3], [-0.2, 0, 5.8, 0.5], [-2.2, 0, 7.0, 1.9],
  ].map(([x, up, d, long]) => [x, GROUND + Math.max(up, BALL + FLOOR_UP), -d, long, up === 0]);
  const ends = [];
  let whole = 0;
  for (const [, , , long] of TOUCH) ends.push((whole += long));
  const at = new THREE.Vector3(), feet = new THREE.Vector3(), roll = new THREE.Vector3();
  let round = -1;
  return (t, drive = {}) => {
    own.sway.value = t;
    turnSuns(drive.clock ?? t);
    const now = t % whole;
    let k = 1;
    while (k < TOUCH.length - 1 && ends[k] < now) k += 1;
    const a = TOUCH[k - 1], b = TOUCH[k], long = b[3], last = k === TOUCH.length - 1;
    const s = Math.min(1, Math.max(0, (now - ends[k - 1]) / long));
    const flies = !(a[4] && b[4]) || (k >= TOUCH.length - 4 && !last);
    at.set(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s + (flies ? 4.9 * long * long * s * (1 - s) : 0), a[2] + (b[2] - a[2]) * s);
    if (last) { const ease = 1 - (1 - s) ** 2; at.x = a[0] + (b[0] - a[0]) * ease; at.z = a[2] + (b[2] - a[2]) * ease; }
    // It keeps out of the way of whoever has walked on to the court.
    if (drive.feet) {
      feet.set(drive.feet.x, drive.feet.y, drive.feet.z).applyMatrix4(toRoom);
      const dx = at.x - feet.x, dz = at.z - feet.z, d = Math.hypot(dx, dz);
      if (d < 0.6 && Math.abs(feet.y - GROUND) < 1) {
        const push = (0.6 - d) / Math.max(d, 0.01);
        at.x = Math.min(wall, Math.max(BX + BALL, at.x + dx * push));
        at.z = Math.min(-near, Math.max(-far, at.z + dz * push));
      }
    }
    roll.copy(at).sub(ballAt);
    ballAt.copy(at);
    ball.position.copy(at);
    ball.rotation.x += (roll.z / BALL) * 0.4;
    ball.rotation.z -= (roll.x / BALL) * 0.4;
    // Each rally is a point to the ball.
    const turn = Math.floor(t / whole);
    if (turn !== round) {
      round = turn;
      const points = 7 + (turn % 90);
      [0, 2, Math.floor(points / 10), points % 10].forEach((digit, i) => show(cards[i], digit));
    }
  };
}
