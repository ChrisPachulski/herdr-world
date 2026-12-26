// The squash club's cabinet: what the Doctor has won, and the balls it was won with, each kept from the
// world it was played on. A tall case of dark oak and brass on the ship's own drum, lined in green baize,
// lit by the balls themselves: every one is worked out in its own glass, no two alike.
import { THREE, basic, canvasTex, heap, scatter } from './kit.js';
import { rgb } from './squash-pictures.js';

const TAU = Math.PI * 2;
// Its measures, in its own frame: x to the right as it is faced, y from the floor, z out from its back.
export const CASE = { wide: 1.66, deep: 0.42, high: 2.3 };
const IN = { wide: 1.46, foot: 0.8, head: 2.06, back: 0.04 };
const SHELVES = [0.8, 1.22, 1.64];
const PLACES = [-0.585, -0.365, -0.145, 0.145, 0.365, 0.585];
// What stands on each shelf from the left: a ball by its number in the shader, or a prize by its name; then its card.
const HELD = [
  [['cup', 'GALLIFREY', 'THE ACADEMY, NINTH'], [8, 'AXOS', 'NOT TO BE FED'], ['banana', 'VILLENGARD', 'THE GROVE CUP'], [9, 'THE LAST STAR', 'EXTRA TIME'], ['bowl', 'TRENZALORE', '900 SETS TO LOVE'], [10, 'THE VORTEX', 'NO LETS']],
  [[4, 'EYE OF ORION', 'RAIN STOPPED PLAY'], ['horn', 'DRACONIA', 'WON WITH A BOW'], [5, 'VORTIS', 'CAUGHT IN THE WEB'], [6, 'MEDUSA CASCADE', 'MIXED DOUBLES'], ['salver', 'LONDON 1963', 'BY A FOG'], [7, 'SPIRIDON', 'BALL NOT SEEN']],
  [[0, 'PYROVILLIA', 'STILL TOO HOT'], ['lidded', 'NEW NEW YORK', 'NEW NEW DOUBLES'], [1, 'METEBELIS III', 'BLUE ALL THROUGH'], [3, 'TRAKEN', 'FAIR PLAY'], ['gold', 'PARIS 1979', 'RUNNER-UP'], [2, 'KARN', 'BY CANDLELIGHT']],
];
const RADIUS = [0.066, 0.064, 0.062, 0.066, 0.07, 0.066, 0.072, 0.066, 0.072, 0.07, 0.074];
// The light each ball throws on what is round it.
const GLOW = ['#FF6A1C', '#2E7CFF', '#FF4A22', '#46F08A', '#9A7CFF', '#FFAA32', '#FF5CB4', '#BFE6FF', '#FF9A3C', '#FF3A1E', '#48B4FF'];
const FOOT = 0.05;                                    // how high a stand holds its ball
const depthOf = (k, j) => 0.2 + 0.035 * ((j + k) % 2);

// Its lining: baize up the back over the top three quarters, and under that a strip for the top of each shelf.
const liningPicture = (size) => canvasTex(size, size, (pen, w, h) => {
  const back = h * 0.75, strip = h * 0.25 / 3, high = IN.head - IN.foot;
  pen.fillStyle = '#0B1A12';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 420; k += 1) {
    pen.fillStyle = k % 3 ? rgb(0, 0, 0, 0.05 + 0.13 * scatter(k * 1.7)) : rgb(70, 130, 88, 0.03 + 0.07 * scatter(k * 2.3));
    pen.fillRect(scatter(k * 3.1) * w, 0, 1 + scatter(k * 4.7) * w * 0.006, back);
    pen.fillRect(0, back + scatter(k * 5.3) * (h - back), w, 1 + scatter(k) * 1.5);
  }
  const light = (x, y, rx, ry, tint, much, top, foot) => {
    const c = new THREE.Color(tint), ink = (a) => rgb(...[c.r, c.g, c.b].map((v) => Math.round(255 * Math.min(1, v ** 0.7 * 0.92 + 0.04))), a);
    pen.save();
    pen.beginPath();
    pen.rect(0, top, w, foot - top);
    pen.clip();
    pen.globalCompositeOperation = 'lighter';
    pen.translate(x, y);
    pen.scale(rx, ry);
    const g = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, a] of [[0, much], [0.28, much * 0.58], [0.62, much * 0.17], [1, 0]]) g.addColorStop(at, ink(a));
    pen.fillStyle = g;
    pen.fillRect(-1, -1, 2, 2);
    pen.restore();
  };
  HELD.forEach((row, k) => {
    const up = (y) => back * (1 - (y - IN.foot) / high);
    row.forEach(([what], j) => {
      const u = w * (0.5 + PLACES[j] / IN.wide), out = back + strip * (k + 1 - (depthOf(k, j) - IN.back) / 0.36), ball = typeof what === 'number';
      if (ball) {
        light(u, up(SHELVES[k] + 0.13), w * 0.15, back * 0.17, GLOW[what], 0.66, 0, back);
        light(u, out, w * 0.13, strip * 0.75, GLOW[what], 0.85, back + strip * k, back + strip * (k + 1));
      } else light(u, up(SHELVES[k] + 0.2), w * 0.1, back * 0.16, '#FFC27A', 0.16, 0, back);
      // Its dark foot in the light, and its shade up the baize.
      for (const [r, a] of [[1.5, 0.3], [1, 0.5]]) { pen.fillStyle = rgb(0, 0, 0, a); pen.beginPath(); pen.ellipse(u, out, 0.042 * r * (w / IN.wide), 0.042 * r * (strip / 0.36), 0, 0, TAU); pen.fill(); }
    });
    // The dark under the shelf above, and along the foot of the back.
    for (const [y0, y1, a] of [[SHELVES[k] + (k < 2 ? 0.395 : 0.42), SHELVES[k] + 0.27, 0.75], [SHELVES[k], SHELVES[k] + 0.05, 0.6]]) {
      const g = pen.createLinearGradient(0, up(y0), 0, up(y1));
      g.addColorStop(0, rgb(0, 0, 0, a));
      g.addColorStop(1, rgb(0, 0, 0, 0));
      pen.fillStyle = g;
      pen.fillRect(0, Math.min(up(y0), up(y1)), w, Math.abs(up(y0) - up(y1)));
    }
  });
  for (const x of [0, w]) { const g = pen.createLinearGradient(x, 0, x ? w * 0.9 : w * 0.1, 0); g.addColorStop(0, rgb(0, 0, 0, 0.7)); g.addColorStop(1, rgb(0, 0, 0, 0)); pen.fillStyle = g; pen.fillRect(x ? w * 0.9 : 0, 0, w * 0.1, back); }
});

// The cards before them, six by three, and under those the plate on the case.
const cardPicture = () => canvasTex(1536, 512, (pen, w, h) => {
  const [a, b] = [w / 6, h / 4];
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  HELD.forEach((row, k) => row.forEach(([, where, what], j) => {
    const [x, y] = [j * a, k * b];
    pen.fillStyle = ['#E8DCBC', '#E2D3AC', '#ECE2C6'][(j + k) % 3];
    pen.fillRect(x, y, a, b);
    for (let i = 0; i < 26; i += 1) { pen.fillStyle = rgb(130, 84, 34, 0.1 * scatter(i + j * 9 + k * 31)); pen.beginPath(); pen.arc(x + a * scatter(i * 1.7 + j), y + b * scatter(i * 2.9 + k), 4 + 16 * scatter(i), 0, TAU); pen.fill(); }
    pen.strokeStyle = '#6E2A18';
    pen.lineWidth = 3;
    pen.strokeRect(x + 9, y + 9, a - 18, b - 18);
    pen.fillStyle = '#2A140A';
    pen.font = '700 27px Georgia, serif';
    pen.fillText(where, x + a / 2, y + b * 0.4, a - 34);
    pen.fillStyle = '#7A2A18';
    pen.font = 'italic 19px Georgia, serif';
    pen.fillText(what, x + a / 2, y + b * 0.7, a - 34);
  }));
  const g = pen.createLinearGradient(0, h * 0.75, w * 0.4, h);
  for (const [at, ink] of [[0, '#B98C40'], [0.35, '#E8C878'], [0.6, '#C89A4C'], [1, '#A87A34']]) g.addColorStop(at, ink);
  pen.fillStyle = g;
  pen.fillRect(0, h * 0.75, w, b);
  for (let i = 0; i < 260; i += 1) { pen.fillStyle = rgb(i % 2 ? 255 : 70, i % 2 ? 236 : 40, i % 2 ? 180 : 10, 0.05); pen.fillRect(0, h * 0.75 + scatter(i) * b, w, 1); }
  pen.strokeStyle = pen.fillStyle = '#2C1808';
  pen.lineWidth = 5;
  pen.strokeRect(16, h * 0.75 + 14, w - 32, b - 28);
  pen.font = '700 58px Georgia, serif';
  pen.fillText('HOME AND A VERY LONG WAY AWAY', w / 2, h * 0.875 + 3, w - 130);
});

const BALL_VERTEX = `
attribute vec3 spot;
attribute vec3 how;                                    // where its corner lies, -1 or 1 across and up; and its radius
attribute float look;
varying vec3 vAt;
varying vec3 vEye;
varying vec4 vSpot;
varying float vLook;
void main() {
  vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  vec3 to = normalize(vEye - spot), side = normalize(cross(vec3(0.0, 1.0, 0.0), to));
  vAt = spot + (side * how.x + cross(to, side) * how.y) * how.z * 1.14;
  vSpot = vec4(spot, how.z);
  vLook = look;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vAt, 1.0);
}`;
// Each ball a true sphere of glass met by the look itself: bent into it, along the chord through what is inside, and out past its shine.
const ballFragment = (plain) => `
uniform float time;
varying vec3 vAt;
varying vec3 vEye;
varying vec4 vSpot;
varying float vLook;
#define STEPS ${plain ? 5 : 26}
float h(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 i = floor(p), u = fract(p);
  u = u * u * (3.0 - 2.0 * u);
  return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), u.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), u.x), u.y),
    mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), u.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), u.x), u.y), u.z);
}
float fbm(vec3 p) { return 0.52 * n3(p) + 0.27 * n3(p * 2.03 + 1.7)${plain ? ' + 0.1' : ' + 0.14 * n3(p * 4.1 + 5.2) + 0.07 * n3(p * 8.3 + 9.1)'}; }
float vein(vec3 p, float thin) { return smoothstep(thin, 0.0, abs(n3(p) - 0.5)); }
vec2 turned(vec2 p, float a) { return vec2(cos(a) * p.x - sin(a) * p.y, sin(a) * p.x + cos(a) * p.y); }
// A spider's web, fine and a little slack, in a plane across the ball.
vec3 web(vec3 x) {
  vec2 p = x.xy - vec2(0.05, 0.1);
  float a = atan(p.y, p.x), q = length(p), spoke = abs(fract(a / 0.5712) - 0.5) * 0.5712 * q, turns = (q + 0.05 * abs(sin(a * 5.5))) * 7.0;
  float line = max(smoothstep(0.026, 0.006, 0.2856 * q - spoke), smoothstep(0.17, 0.05, abs(fract(turns) - 0.5)) * step(0.5, turns) * 0.8);
  return vec3(1.25, 0.95, 0.5) * line * step(dot(x, x), 0.9);
}
// What glows at a point inside, and how much it hides of what is behind it.
vec4 inside(vec3 x, int kind) {
  float r = length(x);
  if (kind == 1) {
    // Blue crystal: planes of cleavage through it.
    vec3 y = x; y.xy = turned(y.xy, 0.6); y.yz = turned(y.yz, 0.9 + time * 0.03);
    vec3 g = abs(fract(y * 1.7 + 0.31 * floor(y.yzx * 1.7)) - 0.5);
    float edge = smoothstep(0.09, 0.0, min(g.x, min(g.y, g.z))), face = h(floor(y * 1.7 + 0.31 * floor(y.yzx * 1.7)));
    return vec4(vec3(0.03, 0.2, 1.0) * (0.16 + 0.9 * face * face) + vec3(0.5, 0.85, 1.0) * edge * 0.9, 0.35 + edge);
  }
  if (kind == 2) {
    // A flame that burns with nothing to burn.
    float lick = n3(vec3(x.xz * 2.4, x.y * 1.6 - time * 1.5)) - 0.5;
    vec2 q = x.xz + vec2(lick, -lick) * 0.3 * smoothstep(-0.5, 0.6, x.y);
    float up = clamp((x.y + 0.62) / 1.25, 0.0, 1.0), wide = 0.34 * sqrt(up) * (1.0 - up) * 2.1 + 0.02;
    float in1 = smoothstep(wide, wide * 0.15, length(q)) * step(-0.62, x.y) * step(x.y, 0.63);
    return vec4(mix(vec3(2.6, 1.7, 0.6), vec3(2.0, 0.34, 0.05), up) * in1 * 1.7 + vec3(0.2, 0.016, 0.01) * (1.0 - r), 0.2 + in1);
  }
  if (kind == 3) {
    // The source: a still green light, and what drifts about it.
    vec3 cell = x * 5.0 + vec3(0.0, -time * 0.12, 0.0), at = fract(cell) - 0.5;
    float mote = step(0.86, h(floor(cell))) * smoothstep(0.24, 0.0, length(at));
    return vec4(vec3(0.6, 2.6, 1.0) * exp(-r * r * 13.0) * 1.3 + vec3(0.02, 0.34, 0.12) * (0.35 + 0.65 * fbm(x * 2.2 + time * 0.05)) + vec3(0.7, 1.0, 0.5) * mote * 2.0, 0.55);
  }
  if (kind == 4) {
    // Weather: cloud rolling round, and lightning in it.
    vec3 y = x; y.xz = turned(y.xz, time * 0.08 + x.y * 0.8);
    float c = smoothstep(0.36, 0.72, fbm(y * 2.3)), beat = floor(time * 1.3), flash = step(0.72, h(vec3(beat, 3.0, 7.0))) * exp(-fract(time * 1.3) * 5.0);
    vec3 at = vec3(h(vec3(beat, 1.0, 2.0)), h(vec3(beat, 5.0, 2.0)), h(vec3(beat, 8.0, 4.0))) - 0.5;
    return vec4(mix(vec3(0.02, 0.012, 0.09), vec3(0.27, 0.22, 0.6), c) + vec3(1.2, 1.1, 2.4) * flash * exp(-dot(x - at, x - at) * 16.0) * 1.6, 0.3 + 1.7 * c);
  }
  if (kind == 5) {
    // Amber, clouded; its web is laid in below.
    return vec4(vec3(0.95, 0.27, 0.012) * (0.1 + 0.62 * fbm(x * vec3(2.0, 3.4, 2.0))), 0.5);
  }
  if (kind == 6) {
    // A whole cascade of stars.
    vec3 y = x; y.xy = turned(y.xy, 0.7 - r * 0.9 + time * 0.03);
    float a = smoothstep(0.42, 0.8, fbm(y * vec3(1.9, 3.1, 1.9) + 4.0)), b = smoothstep(0.45, 0.8, fbm(y * 2.4 + 11.0));
    vec3 cell = y * 7.0, at = fract(cell) - 0.5;
    float star = step(0.9, h(floor(cell))) * smoothstep(0.2, 0.0, length(at)) * (0.7 + 0.3 * sin(time * 2.0 + h(floor(cell) + 2.0) * 40.0));
    return vec4(vec3(1.5, 0.22, 0.78) * a + vec3(0.1, 0.62, 1.2) * b * 0.8 + vec3(1.0, 0.95, 0.85) * star * 3.4 + vec3(0.012, 0.008, 0.04), 0.35 + a);
  }
  if (kind == 7) {
    // Hardly there: ice, flawed.
    float crack = vein(x * 1.2 + 0.5 * n3(x * 2.4), 0.035), rime = smoothstep(0.25, 1.0, -x.y) * n3(x * 14.0);
    return vec4(vec3(0.62, 0.86, 1.0) * (0.05 + crack * 1.1 + rime * 0.5), 0.06 + crack * 0.9 + rime * 0.5);
  }
  if (kind == 8) {
    // Gold that is alive, or was: veins that swell and sink.
    float v = vein(x * 1.9 + 0.8 * fbm(x * 1.7), 0.05), beat = 0.75 + 0.25 * sin(time * 1.1 + x.y * 4.0);
    return vec4(vec3(0.5, 0.045, 0.05) * (0.1 + 0.9 * fbm(x * 2.6)) + vec3(1.7, 0.72, 0.08) * v * beat * 1.5, 1.1 + 2.5 * v);
  }
  // The vortex, all the way down.
  float q = length(x.xy) + 0.02, a = atan(x.y, x.x) + 1.9 / (0.25 + q) + time * 0.5;
  float arm = 0.5 + 0.5 * sin(a * 3.0 + x.z * 3.0), rag = fbm(vec3(cos(a), sin(a), q * 3.0 - time * 0.25) * 2.0);
  return vec4(mix(vec3(0.01, 0.07, 0.75), vec3(1.3, 0.34, 0.03), smoothstep(0.42, 0.8, arm * 0.6 + rag * 0.6)) * (0.1 + 0.85 * rag) * smoothstep(1.0, 0.55, q) + vec3(1.3, 1.5, 2.2) * exp(-q * q * 34.0), 0.9);
}
void main() {
  vec3 d = normalize(vAt - vEye), o = (vEye - vSpot.xyz) / vSpot.w;
  float b = dot(o, d), miss = sqrt(max(dot(o, o) - b * b, 0.0)), soft = clamp(fwidth(miss) * 1.3, 0.004, 0.2);
  float on = 1.0 - smoothstep(1.0 - soft, 1.0, miss);
  if (on < 0.004) discard;
  vec3 n = o + d * (-b - sqrt(max(1.0 - miss * miss, 0.0)));
  float facing = clamp(dot(-d, n), 0.0, 1.0);
  int kind = int(vLook + 0.5);
  vec3 seen = vec3(0.0);
  float left = 1.0;
  if (kind == 0) {
    // Crust with the fire showing where it has cracked.
    vec3 q = n * 2.1 + 0.55 * fbm(n * 2.4);
    float crack = max(vein(q, 0.075), 0.7 * vein(q * 1.9 + 5.0, 0.05)), heat = 0.7 + 0.3 * sin(time * 0.8 + fbm(n * 3.0) * 12.0);
    seen = vec3(0.075, 0.035, 0.025) * (0.4 + 1.2 * fbm(n * 7.0)) * (0.35 + 0.65 * facing) + vec3(3.4, 0.85, 0.09) * crack * crack * heat + vec3(0.6, 0.07, 0.01) * smoothstep(0.32, 0.0, abs(n3(q) - 0.5)) * heat;
    left = 0.0;
  } else if (kind == 9) {
    // A small red star near its end: its grain, its spots, its darkened limb.
    vec3 y = n; y.xz = turned(y.xz, time * 0.05);
    float grain = fbm(y * 5.0 + 0.3 * time), spot = smoothstep(0.62, 0.74, fbm(y * 1.8 + 3.0));
    seen = mix(vec3(0.3, 0.012, 0.004), vec3(1.7, 0.3, 0.045), grain * grain * 2.2) * (0.25 + 0.95 * pow(facing, 0.7)) * (1.0 - 0.75 * spot) + vec3(0.9, 0.12, 0.02) * pow(1.0 - facing, 2.5);
    left = 0.0;
  } else {
    vec3 way = refract(d, n, 0.76);
    float chord = max(-2.0 * dot(n, way), 0.001), step1 = chord / float(STEPS), start = 0.38 + 0.24 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
    for (int k = 0; k < STEPS; k++) {
      vec4 it = inside(n + way * step1 * (float(k) + start), kind);
      float hid = 1.0 - exp(-it.a * step1 * 1.6);
      seen += left * it.rgb * step1 * 1.25;
      left *= 1.0 - hid;
    }
    if (kind == 5) seen += web(n + way * clamp((0.12 - n.z) / min(way.z, -0.05), 0.0, chord));
  }
  // Its shine: the lamps hung before the case, two of them, and the room's warmth round its edge.
  vec3 r = reflect(d, n);
  float slant = 0.04 + 0.96 * pow(1.0 - facing, 5.0);
  float lamp = 0.0;
  for (int k = 0; k < 2; k++) lamp += smoothstep(0.986, 0.996, dot(r, normalize(vec3(-0.42 + 0.84 * float(k), 0.62, 0.72))));
  float pane = smoothstep(0.2, 0.0, abs(r.x + 0.62 * r.z)) * smoothstep(-0.55, 0.0, r.y) * smoothstep(0.75, 0.3, r.y) * step(0.0, r.z);
  seen += vec3(2.2, 1.7, 1.0) * lamp + vec3(1.0, 0.72, 0.44) * (pane * 0.16 + slant * (0.25 + 0.5 * max(r.y, 0.0)));
  float solid = kind == 7 ? 0.32 + 0.68 * clamp(1.0 - left + slant + lamp, 0.0, 1.0) : 1.0;
  gl_FragColor = vec4(seen, on * solid);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Silver and gilt as they stand in the case: they show the green baize, the opening before them with the room's warmth
// and the two lamps in it, the bar between the doors, and on either side the ball that stands there.
const METAL = { silver: [0.93, 0.94, 0.96], brass: [1.0, 0.68, 0.24], red: [1.0, 0.035, 0.03] };
const PRIZE_VERTEX = `
attribute vec3 tone;
attribute vec3 left;
attribute vec3 right;
varying vec3 vAt;
varying vec3 vEye;
varying vec3 vN;
varying vec3 vTone;
varying vec3 vLeft;
varying vec3 vRight;
void main() {
  vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  vAt = position; vN = normal; vTone = tone; vLeft = left; vRight = right;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const PRIZE_FRAGMENT = `
varying vec3 vAt;
varying vec3 vEye;
varying vec3 vN;
varying vec3 vTone;
varying vec3 vLeft;
varying vec3 vRight;
void main() {
  vec3 n = normalize(vN), e = normalize(vEye - vAt), r = reflect(-e, n);
  vec3 seen = vec3(0.02, 0.055, 0.036) * (1.2 + 0.8 * sin(r.x * 23.0)) * (1.0 - 0.6 * abs(r.y));
  vec3 room = vec3(0.085, 0.03, 0.014) + vec3(1.0, 0.66, 0.36) * smoothstep(-0.2, 0.16, r.y) * smoothstep(0.7, 0.36, r.y) * (0.72 + 0.28 * sin(r.x * 6.0 + 0.8));
  room += vec3(0.5, 0.3, 0.16) * smoothstep(-0.3, -0.62, r.y) * 0.45;          // the rug and the boards under the lamps
  room *= 1.0 - 0.35 * smoothstep(0.14, 0.02, abs(r.x / max(r.z, 0.2)));
  seen = mix(seen, room, smoothstep(-0.15, 0.3, r.z));
  float level = smoothstep(-0.8, -0.1, r.y) * smoothstep(0.75, 0.2, r.y) * 1.1;
  seen += level * (vLeft * smoothstep(0.25, 0.95, -r.x) + vRight * smoothstep(0.25, 0.95, r.x));
  for (int k = 0; k < 2; k++) seen += vec3(3.4, 2.7, 1.7) * smoothstep(0.972, 0.992, dot(r, normalize(vec3(-0.42 + 0.84 * float(k), 0.62, 0.72))));
  seen *= mix(vTone, vec3(1.0), pow(1.0 - max(dot(n, e), 0.0), 5.0));
  gl_FragColor = vec4(seen + vTone * 0.018, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// The case, set down at `frame`; `maker(frame, off, into)` gives the room's own shapes there, on its heap or another, `m` its materials, `time` a clock's uniform.
export function cupsCase({ room, frame, maker, m, plain, time }) {
  const group = new THREE.Group();
  group.name = 'squash-cups';
  group.applyMatrix4(frame);
  room.add(group);
  const own = heap(group), M = maker(frame, plain ? undefined : 0.0006), F = maker(frame, plain ? 0.0021 : 0.0003), small = maker(frame, plain ? undefined : 0.00012), fine = plain ? 1 : 4;   // how many times the pieces of a curve
  const { wide, deep, high } = CASE, mid = (IN.foot + IN.head) / 2, tall = IN.head - IN.foot;
  // The cupboard under it.
  M.box(m.oakDark, wide + 0.04, 0.1, deep + 0.03, [0, 0.05, (deep + 0.03) / 2], undefined, 0.012);
  M.box(m.oakRed, wide, 0.68, deep - 0.02, [0, 0.43, (deep - 0.02) / 2]);
  M.box(m.brass, wide + 0.03, 0.012, 0.016, [0, 0.108, deep + 0.014]);
  for (const s of [-1, 1]) {
    M.box(m.oakRed, wide / 2 - 0.06, 0.48, 0.024, [s * (wide / 4 - 0.005), 0.36, deep - 0.01], undefined, 0.006);
    M.fielded(m.oakRed, wide / 2 - 0.2, 0.34, [s * (wide / 4 - 0.005), 0.36, deep + 0.003], undefined, 0.04, 0.014);
    for (const v of [-1, 1]) M.box(m.brass, wide / 2 - 0.175, 0.007, 0.009, [s * (wide / 4 - 0.005), 0.36 + v * 0.181, deep + 0.004]);
    for (const u of [-1, 1]) M.box(m.brass, 0.007, 0.369, 0.009, [s * (wide / 4 - 0.005) + u * (wide / 4 - 0.0875), 0.36, deep + 0.004]);
    small.turned(m.brass, flowing([[0.013, 0], [0.007, 0.01], [0.017, 0.024], [0.012, 0.035], [0, 0.038]], fine), [s * 0.05, 0.4, deep + 0.002], [Math.PI / 2, 0, 0]);
  }
  M.box(m.oakRed, wide + 0.05, 0.034, deep + 0.045, [0, 0.783, (deep + 0.045) / 2], undefined, 0.012);
  // Its sides with a turned half column up each, its head and cornice.
  for (const s of [-1, 1]) {
    M.box(m.oakRed, 0.1, high - 0.8, deep - 0.01, [s * (wide / 2 - 0.05), (0.8 + high) / 2, (deep - 0.01) / 2]);
    small.turned(m.oakRed, [[0.031, 0], [0.031, 0.045], [0.021, 0.065], [0.026, 0.12], [0.022, 1.13], [0.032, 1.19], [0.032, 1.25]], [s * (wide / 2 - 0.046), 0.8, deep - 0.012]);
    for (const y of [0.07, 1.14]) small.turned(m.brass, flowing([[0.024, 0], [0.029, 0.008], [0.024, 0.016]], fine), [s * (wide / 2 - 0.046), 0.8 + y, deep - 0.012]);
  }
  M.box(m.oakRed, wide + 0.02, high - IN.head, deep, [0, (high + IN.head) / 2, deep / 2]);
  M.box(m.brass, wide + 0.035, 0.012, 0.016, [0, IN.head + 0.022, deep + 0.004]);
  M.box(m.oakRed, wide + 0.09, 0.03, deep + 0.045, [0, high - 0.06, (deep + 0.045) / 2], undefined, 0.012);
  M.box(m.oakRed, wide + 0.15, 0.045, deep + 0.075, [0, high - 0.0225, (deep + 0.075) / 2], undefined, 0.016);
  // An arch under it, edged in brass, brass leaves in its corners.
  const bow = Array.from({ length: 24 * fine + 1 }, (_, k) => { const a = (k / (24 * fine)) * Math.PI; return [Math.cos(a) * (IN.wide / 2 - 0.025), 1.83 + Math.sin(a) ** 0.62 * 0.205]; });
  M.cut(m.oakRed, [[-IN.wide / 2, IN.head + 0.01], [-IN.wide / 2, 1.83], ...bow.slice().reverse(), [IN.wide / 2, 1.83], [IN.wide / 2, IN.head + 0.01]], [], (u, v) => [u, v, deep - 0.022], (u, v) => [u, v], [0, 0, 1]);
  M.bent(m.brass, bow.filter((_, k) => k % 2 === 0).map(([u, v]) => [u, v, deep - 0.019]), 0.0055, 20 * fine, false, plain ? 4 : 9);
  for (const s of [-1, 1]) {
    M.bent(m.brass, [[s * 0.713, 1.9, deep - 0.02], [s * 0.708, 1.965, deep - 0.02], [s * 0.678, 2.012, deep - 0.02], [s * 0.6, 2.042, deep - 0.02], [s * 0.5, 2.05, deep - 0.02]], 0.0032, 7 * fine, false, plain ? 3 : 7);
    for (const [u, v, a, k] of [[0.7, 1.925, 0.75, 0.62], [0.692, 1.965, 0.95, 0.8], [0.668, 1.995, 1.15, 0.9], [0.632, 2.017, 1.35, 0.8], [0.588, 2.03, 1.5, 0.62]]) M.put(m.brass, new THREE.SphereGeometry(1, plain ? 5 : 12, plain ? 3 : 9), [s * u, v, deep - 0.021], [0, 0, s * a], [0.0085 * k, 0.03 * k, 0.005]);
  }
  // Two glazed doors: stiles, a rail, brass beads, a lock between.
  for (const [x, w] of [[0, 0.046], [-IN.wide / 2 + 0.011, 0.022], [IN.wide / 2 - 0.011, 0.022]]) M.box(m.oakRed, w, x ? 1.05 : 1.22, 0.022, [x, x ? IN.foot + 0.525 : IN.foot + 0.61, deep - 0.026], undefined, 0.005);
  M.box(m.oakRed, IN.wide, 0.022, 0.022, [0, IN.foot + 0.011, deep - 0.026]);
  for (const x of [-IN.wide / 2 + 0.025, -0.026, 0.026, IN.wide / 2 - 0.025]) M.box(m.brass, 0.005, Math.abs(x) > 0.1 ? 1.03 : 1.21, 0.008, [x, IN.foot + 0.022 + (Math.abs(x) > 0.1 ? 0.515 : 0.605), deep - 0.017]);
  small.turned(m.brass, flowing([[0.014, 0], [0.014, 0.004], [0.005, 0.006], [0.005, 0.014], [0.012, 0.022], [0, 0.03]], fine), [0, 1.4, deep - 0.016], [Math.PI / 2, 0, 0]);
  // The lining, lit by what it holds, and the shelves with a low brass rail along each.
  const lining = new THREE.MeshBasicMaterial({ map: liningPicture(plain ? 512 : 1024), toneMapped: false });
  const face = (w, h, u0, u1, v0, v1) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i)); return g; };
  own.put(lining, face(IN.wide, tall, 0, 1, 0.25, 1), [0, mid, IN.back]);
  for (const s of [-1, 1]) own.put(lining, face(deep - 0.03 - IN.back, tall, s < 0 ? 0.2 : 0.99, s < 0 ? 0.01 : 0.8, 0.25, 1), [s * (IN.wide / 2 - 0.0005), mid, (deep - 0.03 + IN.back) / 2], [0, -s * Math.PI / 2, 0]);
  const cards = new THREE.MeshBasicMaterial({ map: cardPicture(), color: '#C8BCA8', toneMapped: false });
  own.put(cards, face(0.92, 0.0767, 0, 1, 0, 0.25), [0, 0.685, deep - 0.008]);
  // The prizes go on a heap of their own, each piece with its metal and the light of the ball on either side of it;
  // what of them is wood or stone goes on the room's.
  const silverware = { position: [], normal: [], tone: [], left: [], right: [] };
  let near = [];
  const cast = maker(null, plain ? 0.0016 : 0.00015, { put(what, g, at, turn = [0, 0, 0], size = [1, 1, 1]) {
    if (!METAL[what]) { F.put(m[what], g, at, turn, size); return; }
    const made = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size)));
    silverware.position.push(...made.attributes.position.array);
    silverware.normal.push(...made.attributes.normal.array);
    const [a, b] = near.map((ink) => new THREE.Color(ink).toArray());
    for (let i = 0; i < made.attributes.position.count; i += 1) { silverware.tone.push(...METAL[what]); silverware.left.push(...a); silverware.right.push(...b); }
  } });
  const spots = { position: [], spot: [], how: [], look: [] };
  HELD.forEach((row, k) => {
    const y = SHELVES[k], z0 = IN.back + 0.318;
    own.put(lining, face(IN.wide, 0.36, 0, 1, 0.25 - (k + 1) / 12, 0.25 - k / 12), [0, y + 0.001, IN.back + 0.18], [-Math.PI / 2, 0, 0]);
    if (k) M.box(m.oakRed, IN.wide, 0.024, 0.35, [0, y - 0.012, IN.back + 0.176], undefined, 0.004);
    M.box(m.brass, IN.wide, 0.006, 0.006, [0, y + 0.03, z0]);
    for (let u = -0.7; u <= 0.71; u += 0.28) M.box(m.brass, 0.005, 0.03, 0.005, [u, y + 0.015, z0]);
    row.forEach(([what], j) => {
      const x = PLACES[j], z = depthOf(k, j), at = [x, y, z];
      own.put(cards, face(0.128, 0.0427, j / 6, (j + 1) / 6, 1 - (k + 1) / 4, 1 - k / 4), [x, y + 0.0205, z0 + 0.0125], [-0.36, 0, 0]);
      if (typeof what === 'number') {
        const r = RADIUS[what], c = [x, y + FOOT + r * 0.93, z];
        F.turned(m.black, [[0.036, 0], [0.036, 0.012], [0.027, 0.016]], at, undefined, plain ? 11 : 36);
        F.turned(m.brass, [[0.026, 0.016], [0.01, 0.024], [0.009, 0.034], [0.03, FOOT], [0.036, FOOT + 0.011]], at, undefined, plain ? 11 : 36);
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { spots.position.push(c[0] + u * r, c[1] + v * r, c[2]); spots.spot.push(...c); spots.how.push(u, v, r); spots.look.push(what); }
      } else {
        near = [row[j - 1], row[j + 1]].map((one) => (typeof one?.[0] === 'number' ? GLOW[one[0]] : '#1A3A2A'));
        prize[what](cast, at, fine);
      }
    });
  });
  own.done();
  const poured = new THREE.BufferGeometry();
  for (const [name, list] of Object.entries(silverware)) poured.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  const prizes = new THREE.Mesh(poured, new THREE.ShaderMaterial({ vertexShader: PRIZE_VERTEX, fragmentShader: PRIZE_FRAGMENT }));
  prizes.name = 'squash-cups-prizes';
  group.add(prizes);
  const shape = new THREE.BufferGeometry();
  for (const [name, list] of Object.entries(spots)) shape.setAttribute(name, new THREE.Float32BufferAttribute(list, name === 'look' ? 1 : 3));
  const balls = new THREE.Mesh(shape, new THREE.ShaderMaterial({ uniforms: { time }, vertexShader: BALL_VERTEX, fragmentShader: ballFragment(plain), transparent: true, side: THREE.DoubleSide }));
  balls.name = 'squash-cups-balls';
  balls.renderOrder = 2;
  group.add(balls);
  // The panes: only the streaks the lamps leave across them.
  if (!plain) {
    const streaks = canvasTex(128, 256, (pen, w, h) => {
      pen.clearRect(0, 0, w, h);
      pen.rotate(0.3);
      for (const [x, across, a] of [[0.4, 0.14, 0.15], [0.62, 0.04, 0.2], [1.05, 0.2, 0.07]]) { const g = pen.createLinearGradient(x * w, 0, (x + across) * w, 0); g.addColorStop(0, rgb(255, 214, 160, 0)); g.addColorStop(0.5, rgb(255, 214, 160, a)); g.addColorStop(1, rgb(255, 214, 160, 0)); pen.fillStyle = g; pen.fillRect(x * w, -h, across * w, h * 3); }
    });
    const pane = basic('#FFFFFF', { opacity: 0.5, depthWrite: false });
    pane.map = streaks;
    pane.blending = THREE.AdditiveBlending;
    for (const s of [-1, 1]) {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(IN.wide / 2 - 0.05, 1.03), pane);
      sheet.position.set(s * IN.wide / 4, IN.foot + 0.537, deep - 0.026);
      sheet.renderOrder = 4;
      group.add(sheet);
    }
  }
}

// The prizes, each on its own foot at [x, y, z].
const at = ([x, y, z], [r, h, out = 0]) => [x + r, y + h, z + out];
const handles = (F, metal, p, points, r, fine) => { for (const s of [-1, 1]) F.bent(metal, points.map(([u, v]) => at(p, [s * u, v])), r, 9 * fine, false, fine > 1 ? 10 : 5); };
// A profile run smooth through its points, each length of it in `fine` pieces.
const flowing = (profile, fine) => (fine === 1 ? profile : new THREE.CatmullRomCurve3(profile.map(([r, h]) => new THREE.Vector3(r, h, 0)), false, 'centripetal').getPoints((profile.length - 1) * fine).map(({ x, y }) => [Math.max(0, x), y]));
const CUP = [[0.036, 0.042], [0.017, 0.06], [0.011, 0.088], [0.019, 0.099], [0.011, 0.112], [0.032, 0.134], [0.058, 0.17], [0.069, 0.215], [0.067, 0.258], [0.075, 0.28]];
const CUP_IN = [[0.0735, 0.2795], [0.064, 0.235], [0.04, 0.175], [0, 0.15]];
const plinth = (F, p, r = 0.05, h = 0.03) => F.turned('black', [[r, 0], [r, h], [r * 0.78, h + 0.012], [0, h + 0.012]], p);
const cupOf = (body, lined) => (F, p, fine) => {
  plinth(F, p);
  F.turned(body, flowing(CUP, fine), p, undefined, 64);
  F.turned(lined, flowing(CUP_IN, fine), p, undefined, 64);
  handles(F, body, p, [[0.066, 0.255], [0.103, 0.268], [0.112, 0.225], [0.085, 0.185], [0.055, 0.172]], 0.0048, fine);
};
const prize = {
  cup: cupOf('silver', 'brass'),
  gold: cupOf('brass', 'silver'),
  // A covered cup, fluted at the foot, a small globe for its knob.
  lidded(F, p, fine) {
    plinth(F, p, 0.044, 0.026);
    F.turned('silver', flowing([[0.032, 0.038], [0.013, 0.058], [0.01, 0.1], [0.017, 0.108], [0.01, 0.118], [0.034, 0.145], [0.046, 0.19], [0.048, 0.25], [0.054, 0.256], [0.054, 0.264], [0.045, 0.272], [0.026, 0.295], [0.008, 0.306], [0.006, 0.316]], fine), p, undefined, 64);
    F.turned('brass', flowing([[0.0475, 0.206], [0.0505, 0.21], [0.0478, 0.214]], fine), p, undefined, 64);
    F.put('brass', new THREE.SphereGeometry(0.014, fine > 1 ? 28 : 10, fine > 1 ? 18 : 7), at(p, [0, 0.328]));
    handles(F, 'silver', p, [[0.046, 0.238], [0.076, 0.236], [0.078, 0.2], [0.044, 0.178]], 0.0038, fine);
  },
  // A wide low bowl on a foot.
  bowl(F, p, fine) {
    plinth(F, p, 0.052, 0.024);
    F.turned('silver', flowing([[0.036, 0.036], [0.022, 0.05], [0.024, 0.06], [0.07, 0.086], [0.09, 0.122], [0.088, 0.146], [0.096, 0.154]], fine), p, undefined, 64);
    F.turned('brass', flowing([[0.0945, 0.1535], [0.084, 0.142], [0.076, 0.108], [0, 0.082]], fine), p, undefined, 64);
    handles(F, 'brass', p, [[0.086, 0.142], [0.112, 0.138], [0.108, 0.108], [0.084, 0.106]], 0.004, fine);
  },
  // Three horns wound about one another, a red stone held between their tips.
  horn(F, p, fine) {
    plinth(F, p, 0.046, 0.026);
    for (let k = 0; k < 3; k += 1) F.bent('brass', Array.from({ length: 8 }, (_, i) => { const t = i / 7, a = (k / 3) * TAU + t * 2.7, r = 0.03 - 0.018 * Math.sin(t * Math.PI); return at(p, [Math.cos(a) * r, 0.034 + t * 0.215, Math.sin(a) * r]); }), 0.0065, 16 * fine, false, fine > 1 ? 14 : 6);
    F.turned('silver', flowing([[0.014, 0.12], [0.019, 0.127], [0.014, 0.134]], fine), p);
    F.put('red', new THREE.IcosahedronGeometry(0.031, 0), at(p, [0, 0.262]));
  },
  // A salver stood up on its edge against a little easel.
  salver(F, [x, y, z], fine) {
    const lean = -0.2, r = 0.115;
    F.turned('silver', flowing([[0, 0.004], [0.052, 0.004], [0.055, 0.007], [0.058, 0.004], [0.088, 0.005], [0.095, 0.014], [0.106, 0.017], [r, 0.015], [r, 0.01]], fine), [x, y + 0.018 + r * Math.cos(lean), z - 0.004], [Math.PI / 2 + lean, 0, 0], fine > 1 ? 80 : 30, true);
    for (const s of [-1, 1]) { F.box('oakDark', 0.012, 0.014, 0.1, [x + s * 0.05, y + 0.007, z + 0.004]); F.box('oakDark', 0.01, 0.16, 0.009, [x + s * 0.05, y + 0.088, z - 0.034], [lean, 0, 0]); F.box('oakDark', 0.012, 0.024, 0.01, [x + s * 0.05, y + 0.02, z + 0.042]); }
    F.box('oakDark', 0.11, 0.01, 0.01, [x, y + 0.008, z - 0.03]);
  },
  // Bananas are good.
  banana(F, p, fine) {
    plinth(F, p, 0.05, 0.034);
    F.turned('brass', [[0.012, 0.046], [0.007, 0.06], [0.007, 0.075], [0.013, 0.084]], p);
    const g = new THREE.CylinderGeometry(1, 1, 1, 6, 11 * fine, false), q = g.attributes.position;
    for (let i = 0; i < q.count; i += 1) {
      const t = q.getY(i) + 0.5, a = -0.95 + 1.9 * t, r = 0.0205 * Math.min(1, (t + 0.03) * 5.5) ** 0.6 * Math.min(1, 0.24 + (1 - t) * 4) ** 0.8, R = 0.105 + q.getX(i) * r;
      q.setXYZ(i, Math.sin(a) * R, 0.19 - Math.cos(a) * R, q.getZ(i) * r);
    }
    g.computeVertexNormals();
    F.put('brass', g, at(p, [0, 0.0]), [0, 0.28, 0]);
  },
};
