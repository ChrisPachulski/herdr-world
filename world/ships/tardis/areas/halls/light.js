// How the corridors' pieces are lit (shapes.js), worked out for each point as it is drawn, with no lamp of
// three's: the two ceiling lamps that hang nearest along the corridor, the glow of the piece's own
// roundels, and a little light from all round. Each piece, or each point of what is built in place, carries
// what it needs: 'lampA' and 'lampB' where those lamps hang and how strongly they burn, 'tint' the
// corridor's own light there and a number of its own, 'lane' a point on the corridor's middle line and the
// way it runs (nothing for a crossing), and 'fit' how far the piece's ends slide.
import { THREE } from '../../../../../storyboard/rig.js';
import { tiles } from '../../coral-skin.js';

const VERTEX = `
attribute vec4 ink;
attribute vec4 trait;
attribute float pull;
attribute vec4 lampA;
attribute vec4 lampB;
attribute vec4 tint;
attribute vec4 lane;
attribute float fit;
#ifdef TURNING
  attribute vec2 turn;
  uniform float humTime;
  varying vec2 vTurn;
#endif
varying vec3 vAt;
varying vec3 vFace;
varying vec2 vLaid;
varying vec4 vInk;
varying vec4 vTrait;
varying vec4 vLampA;
varying vec4 vLampB;
varying vec4 vTint;
varying vec4 vLane;
void main() {
  vec4 p = vec4(position.x + pull * fit, position.yz, 1.0);
  vec3 n = normal;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
    n = mat3(instanceMatrix) * n;
  #endif
  vec4 world = modelMatrix * p;
  vAt = world.xyz;
  vFace = mat3(modelMatrix) * n;
  vLaid = trait.z > 0.5 ? uv : uv + vec2(fract(tint.w * 7.31), fract(tint.w * 3.17));
  vInk = ink;
  vTrait = trait;
  vLampA = lampA;
  vLampB = lampB;
  vTint = tint;
  vLane = lane;
  #ifdef TURNING
    vTurn = vec2(clamp((humTime - turn.x) / TURNING, 0.0, 1.0), turn.y);
  #endif
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const FRAGMENT = `
uniform sampler2D wear;
uniform sampler2D slope;
uniform float per;
uniform float worn;
uniform float leant;
uniform float humTime;
uniform float humSurge;
uniform float humAlarm;
uniform vec3 roomFront;                             // the front wall of the room behind a door that the owner stands in
uniform float level;
varying vec3 vAt;
varying vec3 vFace;
varying vec2 vLaid;
varying vec4 vInk;
varying vec4 vTrait;
varying vec4 vLampA;
varying vec4 vLampB;
varying vec4 vTint;
varying vec4 vLane;
#ifdef TURNING
  varying vec2 vTurn;
#endif
const vec3 AMBER = vec3(1.0, 0.5, 0.15);
float number(float n) { return fract(sin(n * 91.7) * 4375.85); }

#ifdef DECK
// What a look off the deck meets: the corridor's lamps overhead and the rows of roundels in its walls,
// each spread by how rough the metal is.
vec3 mirrored(vec3 way, float blur, vec3 lampTone, vec3 amber) {
  if (way.y < 0.02) return vec3(0.0);
  vec3 got = vec3(0.0);
  bool open = dot(vLane.zw, vLane.zw) < 0.5;
  float high = (open ? vLampA.y : 3.0 + vAt.y) - vAt.y;
  float t = high / way.y;
  vec3 hit = vAt + way * t;
  vec2 dir = open ? vec2(0.0, 1.0) : vLane.zw;
  float side = open ? 9.0 : dot(vAt.xz - vLane.xy, vec2(-dir.y, dir.x));
  float lean = dot(way.xz, vec2(-dir.y, dir.x));
  // The wall is met first where the look leans to it.
  float w = lean > 0.0 ? 1.85 - side : 1.85 + side;
  float tw = open ? 50.0 : max(w, 0.02) / max(abs(lean), 1e-3);
  float above = open ? 1.0 : smoothstep(0.7, 1.35, tw / t);   // how much of the look goes to the ceiling and not the wall
  float spread = 0.09 + blur * min(min(t, tw), open ? 3.0 : 50.0) * 0.55;
  if (above > 0.0) {
    // The two lamps known here, and those further on the same way at the same steps.
    vec2 on = vLampB.w > 0.0 ? vLampB.xz - vLampA.xz : vec2(0.0);
    float l = dot(on, on);
    float k = l > 0.1 ? clamp(floor(dot(hit.xz - vLampA.xz, on) / l + 0.5), -3.0, 3.0) : 0.0;
    vec2 off = hit.xz - vLampA.xz - on * k;
    // Drawn out toward the eye, as a lamp lies in worn metal.
    vec2 far = normalize(way.xz + 1e-5);
    float a = dot(off, far);
    float b = dot(off, vec2(-far.y, far.x));
    got += above * lampTone * vLampA.w * (open ? 3.2 : 1.5) * exp(-(b * b) / (spread * spread + 0.03) - (a * a) / (spread * spread * (open ? 130.0 : 7.0) + 0.2)) * (0.05 / (0.03 + spread * spread * 0.9) + 0.15);
  }
  if (open) {
    // A crossing's walls stand round it, and its vault leans in from them: lit roundels in both.
    vec2 from = vAt.xz - vLane.xy;
    float q = dot(way.xz, way.xz) + 1e-4;
    float p = dot(from, way.xz) / q;
    float to = -p + sqrt(max(p * p - (dot(from, from) - 18.0) / q, 0.0));
    vec3 on = vAt + way * to;
    float up = on.y - vAt.y;
    float turn = atan(on.x - vLane.x, on.z - vLane.y);
    float soft = 0.1 + blur * min(to, 6.0) * 0.16;
    float low = exp(-pow((up - 0.7) / (0.2 + soft), 2.0)) + exp(-pow((up - 1.6) / (0.24 + soft), 2.0)) + exp(-pow((up - 2.3) / (0.2 + soft), 2.0));
    float vault = smoothstep(3.0, 3.5, up) * exp(-max(up - 3.6, 0.0) / 3.0);
    float cell = pow(0.5 + 0.5 * cos(turn * 20.0), 2.0);
    got += amber * (low * mix(0.25, 1.0, cell) + vault * mix(0.45, 1.1, cell)) * 0.55 * smoothstep(0.02, 0.12, way.y);
  }
  if (above < 1.0) {
    vec3 on = vAt + way * tw;
    float up = on.y - vAt.y;
    float s = dot(on.xz - vLane.xy, dir);
    float row = exp(-pow((up - 0.66) / (0.24 + spread), 2.0)) + 0.8 * exp(-pow((up - 1.65) / (0.36 + spread), 2.0));
    float cell = 0.35 + 0.65 * pow(0.5 + 0.5 * cos(s * 5.2), 2.0);
    got += (1.0 - above) * amber * row * cell * 0.34;
  }
  return got;
}
#endif

void main() {
  // The rooms behind the doors are larger than the space the corridors leave them: from inside one, nothing of a corridor stands past its front wall.
  if (dot(vAt.xz, roomFront.xy) > roomFront.z) discard;
  #ifdef TURNING
    // One drawing of the piece comes in as the other goes, dot by dot.
    float dot1 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (vTurn.y > 0.0 ? dot1 >= vTurn.x : dot1 < vTurn.x) discard;
  #endif
  vec3 N = normalize(vFace);
  vec3 way = cameraPosition - vAt;
  float far = length(way);
  vec3 V = way / far;
  vec3 tone = vTint.rgb / max(max(vTint.r, max(vTint.g, vTint.b)), 1e-3);
  float swell = pow(0.5 + 0.5 * sin(length(vAt.xz) * 0.5 - humTime * 1.6), 6.0);
  float bell = humAlarm * exp(-mod(humTime - length(vAt.xz) * 0.06, 2.6) * 2.2);
  vec3 lampTone = mix(mix(tone, vec3(1.0, 0.84, 0.62), 0.5), vec3(1.0, 0.12, 0.06), bell);
  vec3 amber = mix(mix(AMBER, tone, 0.2), vec3(1.0, 0.08, 0.04), bell);
  float beat = 0.94 + 0.55 * humSurge * swell;
  vec3 got;
  float glass = vTrait.z;
  // How the marks run over the face, for its slopes and for looking into a glass.
  vec3 dx = dFdx(vAt), dy = dFdy(vAt);
  vec2 ux = dFdx(vLaid), uy = dFdy(vLaid);
  vec3 r1 = cross(dy, N), r2 = cross(N, dx);
  vec3 T = r1 * ux.x + r2 * uy.x;
  vec3 B = r1 * ux.y + r2 * uy.y;
  float size = max(dot(T, T), dot(B, B));
  T *= inversesqrt(max(size, 1e-20));
  B *= inversesqrt(max(size, 1e-20));

  if (glass > 2.5) {
    got = vInk.rgb * vInk.rgb * 1.5 * beat;
    got = mix(got, vec3(0.7, 0.05, 0.02), bell);
  } else if (glass > 0.5) {
    // Glass pressed in rings over a light set well behind it: the bright place slides under the
    // rings as one walks by, and dies away toward the rim.
    bool lamp = glass > 1.5;
    float d = length(vLaid);
    vec2 slid = vLaid + vec2(dot(V, T), dot(V, B)) * 0.42;
    float own = number(vTint.w * 13.7 + vInk.a * 5.3);
    float burn = lamp ? vLampA.w : own < 0.09 ? 0.07 : (0.5 + 0.62 * own) * (0.96 + 0.04 * sin(humTime * (0.5 + own) + own * 40.0));
    float core = exp(-dot(slid, slid) * (lamp ? 1.7 : 3.4));
    float ring = 0.5 + 0.5 * cos(d * (lamp ? 40.0 : 27.0));
    float rim = smoothstep(1.02, 0.7, d);
    vec3 self = lamp ? lampTone : amber;
    vec3 deep = self * self * vec3(0.9, 0.7, 0.6);
    got = lamp ? self * self * vec3(1.0, 0.86, 0.66) * (0.35 + 1.0 * core) : mix(self * self * vec3(0.95, 0.85, 0.7), self * vec3(1.35, 1.3, 1.3), core) * (0.55 + 0.45 * core) + self * vec3(0.5, 0.75, 1.2) * pow(core, 4.0) * 0.55;
    got *= burn * beat * mix(0.3, 1.0, rim) * mix(1.0, 0.78 + 0.34 * ring, lamp ? 0.4 : 0.55);
    if (lamp) got *= 1.5;
    float skim = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    got += skim * lampTone * 0.12;
    vec3 L = vLampA.xyz - vAt;
    float shot = pow(max(dot(N, normalize(normalize(L) + V)), 0.0), 220.0);
    got += lamp ? vec3(0.0) : shot * lampTone * vLampA.w * 1.2;
  } else {
    float open = clamp(vTrait.w, 0.0, 1.0);
    vec3 base = vInk.rgb;
    float metal = vTrait.x;
    float gloss = vTrait.y;
    #ifdef CORAL
      const vec3 clean = vec3(0.5, 1.0, 0.0);
    #else
      const vec3 clean = vec3(0.0, 0.25, 0.1);
    #endif
    vec3 marks = mix(clean, texture2D(wear, vLaid / per).rgb, worn);
    #ifdef PLAIN
      vec3 lean = vec3(0.0, 0.0, 1.0);
    #else
      vec3 lean = mix(vec3(0.0, 0.0, 1.0), texture2D(slope, vLaid / per).xyz * 2.0 - 1.0, leant);
    #endif
    float trod = 0.0;
    #ifdef DECK
      // Where feet have gone these nine hundred years: down the middle the tread is rubbed down and bright.
      vec2 dir = vLane.zw;
      bool crossing = dot(dir, dir) < 0.5;
      vec2 from = vAt.xz - vLane.xy;
      float side = crossing ? length(from) - 1.2 : dot(from, vec2(-dir.y, dir.x)) + 0.12 * sin(dot(from, dir) * 0.8);
      trod = exp(-side * side / (crossing ? 1.6 : 0.3)) * (0.75 + 0.5 * marks.b);
      if (glass < -0.5) {
        // Raised lozenges, each lying across its neighbours.
        vec2 at = (crossing ? from : vec2(dot(from, dir), dot(from, vec2(-dir.y, dir.x)))) * 21.0;
        vec2 cell = fract(at) - 0.5;
        float turn = mod(floor(at.x) + floor(at.y), 2.0) * 2.0 - 1.0;
        vec2 q = vec2(cell.x + turn * cell.y, cell.y - turn * cell.x) * 0.7071;
        float e = length(q * vec2(2.1, 7.2));
        float up = 1.0 - smoothstep(0.78, 1.0, e);
        float fade = exp(-far * 0.16);
        vec2 grad = q * vec2(4.4, 51.0) / max(e, 0.05) * smoothstep(0.6, 0.85, e) * (1.0 - smoothstep(0.95, 1.12, e));
        grad = vec2(grad.x - turn * grad.y, grad.y + turn * grad.x) * 0.7071;
        lean.xy += grad * 0.022 * fade * (1.0 - 0.45 * trod);
        base *= mix(1.0, mix(0.55, 1.45, up), fade * (1.0 - 0.3 * trod));
        open *= mix(1.0, 0.75 + 0.25 * up, fade);
        gloss += 0.16 * up * fade;
        if (crossing) {
          // A crossing's plates are cut in rings and rays about its middle.
          float r = length(from);
          float a = atan(from.y, from.x) / 6.28318;
          float seam = min(abs(r - 1.02), min(abs(r - 1.95), abs(r - 2.95)));
          float n = r < 1.02 ? 0.0 : r < 1.95 ? 8.0 : r < 2.95 ? 14.0 : 20.0;
          if (n > 0.0) seam = min(seam, abs(fract(a * n + 0.25) - 0.5) / n * 6.28318 * r);
          float fine = clamp(5.0 / far, 0.0, 1.0);        // lost in the plates far off, where they would only glitter
          open *= mix(1.0, mix(0.12, 1.0, smoothstep(0.003, 0.011, seam)), fine);
          base = mix(base, mix(vec3(0.42, 0.27, 0.12), base, smoothstep(0.016, 0.02, seam)), fine * fine);
          base *= 0.86 + 0.28 * number(floor(a * max(n, 1.0) + 0.25) + n * 3.0);
        }
      }
      gloss = mix(gloss, 0.78, trod * 0.7);
      base = mix(base, base * 1.5 + 0.02, trod * 0.5);
    #endif
    #ifdef CORAL
      base *= 0.52 + 0.96 * marks.r;
      base = mix(base, base * vec3(0.6, 0.44, 0.28), marks.b * 0.75);
      base = mix(base * vec3(0.54, 0.41, 0.29), base, marks.g);
      open *= 0.6 + 0.4 * marks.g;
      lean.xy *= 1.25;
    #else
      float dirt = clamp(marks.g * 0.72 + (1.0 - open) * 0.5 - trod * 0.6, 0.0, 1.0);
      float green = smoothstep(0.3, 0.9, marks.r * 0.8 + (1.0 - open) * 0.3) * smoothstep(0.4, 0.75, metal) * (1.0 - trod);
      base = mix(base, vec3(0.1, 0.2, 0.155), green * 0.5);
      base = mix(base, vec3(0.03, 0.021, 0.014), dirt * 0.72);
      base = mix(base, base * 1.7 + 0.025, marks.b * 0.45 * open);
      metal *= 1.0 - 0.6 * dirt - 0.35 * green;
      gloss = clamp(gloss + 0.14 * marks.b - 0.34 * dirt - 0.25 * green, 0.04, 0.95);
    #endif
    // What is turned and polished is smoother than what is cast.
    #ifndef CORAL
      lean.xy *= mix(1.0, 0.4, smoothstep(0.5, 0.78, vTrait.y));
    #endif
    lean.xy *= clamp(7.0 / far, 0.0, 1.0);
    vec3 G = N;
    N = normalize(T * lean.x + B * lean.y + N * max(lean.z, 0.2));

    vec3 body = base * (1.0 - 0.45 * metal);
    vec3 shine = mix(vec3(0.04), base, metal);
    float power = exp2(1.5 + 7.5 * gloss);
    float hard = (0.25 + 2.6 * gloss * gloss);
    float up = 0.5 + 0.5 * N.y;
    // From all round: the corridor's own dim light, warmer from below where the deck's channels burn.
    vec3 round = vTint.rgb * mix(0.12, 0.19, up) + amber * 0.055;
    // What the lit deck under a lamp throws back up.
    vec3 off = vLampA.xyz - vAt;
    round += lampTone * vLampA.w * exp(-dot(off.xz, off.xz) / 5.0) * mix(0.3, 0.05, up);
    #ifdef DECK
      round *= crossing ? 1.7 : 0.75;                 // a crossing's floor lies open to its whole vault
    #endif
    got = body * round * open;
    vec3 lit = vec3(0.0);
    for (int i = 0; i < 2; i++) {
      vec4 lamp = i == 0 ? vLampA : vLampB;
      if (lamp.w <= 0.0) continue;
      vec3 L = lamp.xyz - vAt;
      float d = length(L);
      L /= d;
      float fall = 1.0 - min(1.0, d / (6.2 + lamp.w * 1.4));
      fall = fall * fall * lamp.w * 24.0 / (1.0 + 0.95 * d * d);
      // It hangs in a coffer: none of it reaches the ceiling beside it but what the haze carries.
      fall *= mix(0.16, 1.0, smoothstep(0.02, 0.42, L.y));
      float on = dot(N, L);
      #ifdef CORAL
        on = (on + 0.1) / 1.1;
      #endif
      on = max(on, 0.0) * smoothstep(-0.05, 0.2, dot(G, L));
      float glint = pow(max(dot(N, normalize(L + V)), 0.0), power) * hard * step(0.001, on);
      lit += lampTone * fall * (body * on + shine * glint * 0.8) * mix(open, 1.0, 0.25);
    }
    got += lit;
    // The piece's own roundels on it.
    vec3 near = amber * vInk.a * (0.55 + 0.45 * number(vTint.w * 3.3)) * beat;
    got += near * (body * 1.35 + shine * (0.2 + 0.5 * gloss)) * mix(open, 1.0, 0.4);
    vec3 R = reflect(-V, N);
    float skim = pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 sheen = shine + (1.0 - shine) * skim * gloss;
    #ifdef DECK
      vec3 back = mirrored(reflect(-V, normalize(mix(vec3(0.0, 1.0, 0.0), N, 0.55))), 0.05 + 0.3 * (1.0 - gloss) + 0.1 * dirt, lampTone, amber);
      got += back * (sheen * 1.8 + 0.12) * open * (0.35 + 1.2 * gloss * gloss) * (1.0 - 0.75 * dirt);
      // The light in the channels, and shade where the deck meets the wall.
      if (!crossing) got *= 1.0 - 0.75 * exp(-max(1.72 - abs(dot(from, vec2(-dir.y, dir.x))), 0.0) / 0.1);
    #else
      #ifndef CORAL
        // Polished metal catches the corridor: lamps above, the far wall's roundels level with it, the dark deck below.
        float level2 = exp(-pow((R.y - 0.05) / 0.3, 2.0));
        vec3 seen = vTint.rgb * mix(0.05, 0.3, smoothstep(-0.3, 0.8, R.y)) + amber * level2 * (0.1 + 0.16 * pow(0.5 + 0.5 * sin(dot(vAt.xz, vec2(4.1, 4.7)) + R.x * 5.0 + R.z * 6.0), 2.0)) + lampTone * 0.35 * smoothstep(0.55, 0.95, R.y);
        got += seen * sheen * open * (0.25 + 1.1 * gloss);
      #endif
      // Up the foot of the walls, from the channels in the deck.
      float low = vAt.y - (vLampA.y - 2.96);
      if (dot(vLane.zw, vLane.zw) > 0.5) got += AMBER * exp(-max(low, 0.0) / 0.2) * 0.16 * (body + shine * 0.5) * open * (1.0 - 0.6 * max(G.y, 0.0));
    #endif
    got = mix(got, got * vec3(1.6, 0.3, 0.2) + vec3(0.03, 0.0, 0.0), bell * 0.7);
  }
  // Far down a corridor the air thickens a little.
  vec3 haze = (vTint.rgb * 0.1 + amber * 0.05);
  got = mix(got, haze, 0.62 * smoothstep(5.0, 34.0, far));
  gl_FragColor = vec4(max(got, vec3(0.0)) * level, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const pictures = {};
const come = {};                                      // 1 once a picture is read, 0 before: until then a surface is drawn clean
const picture = (name) => {
  come[name] ??= { value: 0 };
  if (new URL(import.meta.url).protocol === 'file:') return null;  // under node there is nothing to load one with
  pictures[name] ??= (() => {
    const texture = new THREE.TextureLoader().load(new URL(`./${name}.jpg`, import.meta.url).href, () => { come[name].value = 1; });
    texture.colorSpace = THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    return texture;
  })();
  return pictures[name];
};

// The three finishes a corridor's pieces are drawn in: its metal, its deck, its coral. 'hum' is the
// swell and the bell that run along it (corridors.js).
// 'plain' leaves the lean of the surfaces out, for the lowest graphics level.
// 'turning' the same again for a piece that is changing between its full and its simpler self.
export const TURNING = 0.45;                          // seconds that takes
export function finishes(hum, plain = false) {
  // The coral wears the ship's one skin, made here and not read (coral-skin.js): it is there from the first frame.
  const made = (name, per, defines, skin = null) => new THREE.ShaderMaterial({
    name: 'tardis-halls',
    defines: plain ? { ...defines, PLAIN: '' } : defines,
    uniforms: { wear: skin?.wear ?? { value: picture(name + '-wear') }, slope: skin?.slope ?? { value: picture(name + '-slope') }, per: { value: per }, worn: skin ? { value: 1 } : come[name + '-wear'], leant: skin ? { value: 1 } : come[name + '-slope'], humTime: hum.time, humSurge: hum.surge, humAlarm: hum.alarm, roomFront: hum.front, level: { value: 1 } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
  const three = (more) => ({ metal: made('metal', 1.6, { ...more }), deck: made('metal', 1.6, { DECK: '', ...more }), coral: made('coral', 1, { CORAL: '', ...more }, tiles()) });
  return { ...three({}), turning: three({ TURNING: TURNING.toFixed(2) }) };
}
