// The fountain at the end of the glass way: the well of worlds. Out of a basin of cut glass, brimming, three
// gilt vines wind up to a blown bowl; nine clear jets leap into it from the basin's lip, and
// it runs over in one thin bell. From the bowl water climbs in ropes to a cut crystal hung on nothing, which
// is the light of it all; and round that crystal go four worlds of glass, each in the time its distance
// gives it, and the water that streams out behind each one draws its orbit, thick where the world has
// just been, then a thread, then beads, until it comes round again.
//
// All of it, water, worlds and gem, goes by the fountain's own time (`flow`). For a guest it stands still
// in the air a moment, bright; touched, it changes its play; shown a sonic, it rings, and the water stands in figures;
// and at the turn of each hour, for a minute, its time runs back.
import { THREE, heap } from './kit.js';
import { TAU, turned, vine, cut, bare, ball } from './glass-cast.js';
import { ROUND, HEART } from './glass-light.js';
import { glimpse, GLIMPSE, onWater } from '../../self.js';
const { cos, sin, PI, sqrt } = Math;

const LIP = 0.855;                                    // the basin's
const POOL = 0.418;                                   // and its water's height
const BOWL = { r: 0.40, y: 1.472 };                   // the bowl's rim
// The worlds: how far out, how large, how their orbit leans (a tip about x, then a turn about y), the
// width of their stream, where they were at the start.
export const WORLDS = [
  { id: 'clear', out: 0.60, r: 0.062, tip: 0.52, turn: 0.4, wide: 0.0125, at: 0.6 },
  { id: 'earth', out: 0.90, r: 0.088, tip: -0.36, turn: 1.9, wide: 0.0150, at: 3.9 },
  { id: 'cut', out: 1.24, r: 0.080, tip: 0.27, turn: 3.6, wide: 0.0160, at: 2.2 },
  { id: 'ringed', out: 1.66, r: 0.135, tip: -0.20, turn: 5.0, wide: 0.0200, at: 5.4 },
].map((w) => ({ ...w, year: 11 * (w.out / 0.60) ** 1.5 }));
const f1 = (v) => (Number.isInteger(v) ? v + '.0' : String(+v.toFixed(5)));

///////////////
// Water and glass, as light goes through them
///////////////

const CLEAR = `
const vec3 G_WET = vec3(0.62, 0.86, 1.0);
// A round body of water or glass: the sky bent through it, what it throws back, and the light that
// gathers along its edges. "eta" 1 over how much it bends, "much" how clear it is.
vec3 gRound(vec3 p, vec3 n, vec3 way, float eta, vec3 much, float glow) {
  float c = clamp(-dot(way, n), 0.0, 1.0);
  float F = 0.03 + 0.97 * pow(1.0 - c, 5.0);
  vec3 in1 = refract(way, n, eta);
  vec3 m = n - 2.0 * dot(n, in1) * in1;
  vec3 back = reflect(way, n);
  vec3 seen = gAround(p, back, 0.0) * F;
  for (int i = 0; i < 3; i++) {
    vec3 d = refract(in1, -m, 1.0 / eta + 0.035 * float(i - 1));
    if (dot(d, d) < 0.5) d = reflect(in1, -m);
    vec3 one = vec3(i == 0 ? 1.0 : 0.0, i == 1 ? 1.0 : 0.0, i == 2 ? 1.0 : 0.0);
    seen += gBehind(d, one * much * (1.0 - F));
    seen += one * much * sunTint * pow(max(dot(d, sunWay), 0.0), 220.0) * 7.0;
  }
  vec3 to = G_HEART - p;
  float far = length(to);
  to /= max(far, 1e-3);
  vec3 lamp = G_WARM * heart / (0.35 + 0.5 * far * far);
  // The lamp seen through it and off it, and light held in its edge.
  seen += lamp * (pow(max(dot(back, to), 0.0), 260.0) * 14.0 + pow(max(dot(in1, to), 0.0), 26.0) * 1.1);
  float edge = smoothstep(0.62, 0.05, c);
  seen += glow * edge * edge * (lamp * 0.8 + G_WET * (0.05 + 0.10 * heart) + sunTint * 0.35 * (0.4 + 0.6 * max(dot(n, sunWay), 0.0)) + bodyTint * 0.10);
  seen += sunTint * pow(max(dot(back, sunWay), 0.0), 700.0) * 30.0;
  return seen;
}
`;

// Light that has got into water stays in it and runs along inside, as in a rod of glass.
const CORE = `
  float square = clamp(-dot(way, n), 0.0, 1.0);
  float knot = smoothstep(0.42, 0.85, gNoise(vAt * 34.0 + vec3(0.0, -flow * 1.7, flow * 0.6)));
  gl_FragColor.rgb += vMore.z * heart * (mix(vec3(0.16, 0.50, 0.95), vec3(0.75, 0.95, 1.0), pow(1.0 - square, 2.0)) * (0.012 + 0.75 * pow(1.0 - square, 2.6)) + vec3(0.90, 0.97, 1.0) * (0.10 + 1.5 * knot) * pow(square, 22.0));
  // Looked through square on it hides nothing; toward its edges it bends what is behind it.
  float hides = clamp(0.10 + 0.9 * pow(1.0 - square, 1.5) + 0.8 * max(gl_FragColor.r, gl_FragColor.b), 0.0, 1.0);
  gShown *= hides;
  gl_FragColor.a = hides;
`;
// A stream's path: a point at angle "a" of the orbit, and how thick the stream is "l" metres behind the world.
const STREAM = `
uniform mat3 lie;
uniform float out1;
uniform float at1;
uniform float ballR;
uniform float wide;
uniform float ring;                                  // sounding: the water stands in waves
attribute vec3 aTube;
float gThick(float l) {
  float all = 6.2831853 * out1;
  float s = clamp(l / all, 0.0, 1.0);
  float own = wide * (1.0 - 0.45 * s) * (1.0 + 0.16 * sin(l * 21.0 + flow * 1.9) + 0.10 * sin(l * 47.0 - flow * 1.3) + 0.09 * (gNoise(vec3(l * 7.0 + flow * 0.5, out1, 1.0)) - 0.5));
  own *= mix(1.0, 0.55 + 0.75 * pow(abs(sin(l * 3.1415927 * floor(all * 3.0) / all)), 0.6), ring);
  // Drawn out, it necks, and the necks close.
  float neck = smoothstep(0.42, 0.66, s);
  own *= mix(1.0, sqrt(max(0.5 + 0.5 * sin(l * 62.0 + flow * 0.6), 0.0)) * 1.25, neck);
  own *= smoothstep(-ballR * 1.02, ballR * 0.8, l) * smoothstep(0.70, 0.62, s);
  float b = ballR * 1.045;
  return sqrt(own * own + max(b * b - l * l, 0.0));
}
vec3 gOrbit(float a, float l) {
  float s = clamp(l / (6.2831853 * out1), 0.0, 1.0);
  vec3 p = vec3(cos(a) * out1, 0.0, sin(a) * out1);
  p.y += (0.018 * sin(l * 5.3 - flow * 0.9) + 0.030 * (gNoise(vec3(l * 1.7 - flow * 0.35, out1 * 3.0, 5.0)) - 0.5)) * smoothstep(0.0, 0.25, s);
  p.xz *= 1.0 + 0.012 * sin(l * 4.1 + flow * 0.7) * smoothstep(0.0, 0.25, s);
  return p;
}
`;
const STREAM_SHAPE = `
  {
    float l = mix(-ballR * 1.04, 6.2831853 * out1 * 0.71, aTube.x);
    float a = at1 - l / out1;
    vec3 c = gOrbit(a, l);
    vec3 along = normalize(gOrbit(a - 0.01 / out1, l + 0.01) - c);
    vec3 rad = normalize(vec3(cos(a), 0.0, sin(a)));
    rad = normalize(rad - along * dot(rad, along));
    vec3 up = cross(rad, along);
    float r = gThick(l);
    float slope = (gThick(l + 0.004) - gThick(l - 0.004)) / 0.008;
    vec3 way = cos(aTube.y) * rad + sin(aTube.y) * up;
    float far = length(vEye - vec3(0.0, ${f1(HEART)}, ${f1(ROUND.at)}));
    r = max(r, step(1e-4, r) * 0.00075 * far);         // never finer than the eye can hold
    at3 = lie * (c + way * r);
    out3 = lie * normalize(way - along * clamp(slope, -6.0, 6.0));
    float core = l / (6.2831853 * out1);
    vMore = vec4(l, r, 0.42 * (1.0 - 0.5 * core) * smoothstep(ballR * 0.7, ballR * 1.5, l) / (0.55 + 0.45 * out1), 0.0);
  }
`;
const WATER = `
  if (vMore.y < 1e-4) discard;
  vec3 way = normalize(vAt - vEye);
  vec3 n = normalize(vOut);
  if (dot(n, way) > 0.0) n = -n;
  gl_FragColor = vec4(gRound(vAt, n, way, 0.75, vec3(0.90, 0.96, 1.0), 1.0), 1.0);
${CORE}`;
// What a stream breaks into: beads that go on round after it, each still quaking from the break.
const BEADS_SHAPE = `
  {
    float n = aTube.x;                                 // which, of all, 0 to 1
    float s = fract(n - flow * 0.006);
    float l = 6.2831853 * out1 * mix(0.655, 0.985, s);
    float a = at1 - l / out1;
    vec3 c = gOrbit(a, l);
    c += 0.05 * s * (vec3(gHash(n * 91.0), gHash(n * 57.0), gHash(n * 23.0)) - 0.5);
    float r = wide * (0.55 + 0.75 * gHash(n * 37.0)) * (1.0 - 0.75 * s) * smoothstep(0.0, 0.05, s) * smoothstep(1.0, 0.93, s);
    float quake = 0.30 * exp(-s * 5.0) * sin(flow * 9.0 + n * 70.0) + 0.05 * sin(flow * 5.0 + n * 40.0);
    vec3 e = vec3(-sin(a), 0.0, cos(a));
    vec3 q = position;
    q += e * dot(q, e) * quake * 1.5 - (q - e * dot(q, e)) * quake * 0.6;
    float far = length(vEye - vec3(0.0, ${f1(HEART)}, ${f1(ROUND.at)}));
    r = max(r, step(1e-4, r) * 0.0011 * far);
    at3 = lie * (c + q * r);
    out3 = lie * normal;
    vMore = vec4(l, r, 0.75, 0.0);
  }
`;

// The jets: water that left the lip "t" seconds ago, now on its way over into the bowl. Each runs and rests by turns.
const JETS = `
uniform float jets;                                  // 0 none run, 1 all run on
attribute vec3 aTube;
const float FLIGHT = 0.90;
const float LENGTH = 0.045;                          // seconds of water to a drop
float gRuns(float arm, float t) {
  float ph = fract((flow - t) / 6.3 + arm * 0.2222);
  float share = jets < 0.5 ? jets * 1.24 : mix(0.62, 1.02, (jets - 0.5) * 2.0);
  return smoothstep(0.0, 0.012, ph) * smoothstep(share, share - 0.012, ph);
}
vec3 gJet(float t) {
  float f = t / FLIGHT;
  return vec3(mix(0.775, 0.235, f), 0.455 + 5.50 * t - 4.9 * t * t, 0.0);
}
`;
const JETS_SHAPE = `
  {
    // Its rings go with the water, a set of them to each length that will be one drop: "cell" counts the
    // lengths from the lip, "mid" is how long ago this one's middle left it, "born" tells it from the rest.
    float arm = floor(aTube.z + 0.5);
    float cell = floor(aTube.x);
    float f = clamp((aTube.x - cell - 0.001) / 0.998, 0.0, 1.0);
    float mid = (cell - 0.5 + fract(flow / LENGTH)) * LENGTH;
    float born = gHash(mod(floor(flow / LENGTH) - cell, 997.0) * 1.37 + arm * 31.0);
    float on = mid > FLIGHT ? 0.0 : gRuns(arm, max(mid, 0.0));
    // Whole from the lip, then it swells and necks, and near the top the necks part.
    float apart = smoothstep(0.36, 0.60, mid + 0.04 * (born - 0.5));
    float swell = 0.24 * smoothstep(0.02, 0.36, mid);
    float speed = length(vec2(0.60, 5.50 - 9.8 * mid));
    float quake = 0.30 * exp(-max(mid - 0.52, 0.0) * 5.0) * sin(flow * 38.0 + born * 40.0);
    float eye = 0.0006 * length(vEye - vec3(0.0, 1.2, ${f1(ROUND.at)}));
    float wide1 = max(0.0088 * (1.18 + 0.40 * born) * (1.0 - 0.5 * quake), eye);
    float long1 = min(wide1 * (1.12 + quake), speed * LENGTH * 0.47);
    float t = clamp(mid + LENGTH * (f - 0.5) * (1.0 - apart), 0.0, FLIGHT);
    float turn = f * 3.1415927;
    vec3 along = normalize(gJet(t + 0.005) - gJet(t - 0.005));
    vec3 c = gJet(t) - along * cos(turn) * long1 * apart;
    // The lip shivers, so each length left it a little aside of the last and flies its own way.
    float left = flow - t;
    c += t * (vec3(0.0, 0.0, 1.0) * (0.030 * sin(left * 8.3 + arm * 2.1) + 0.016 * sin(left * 21.0 + arm)) + vec3(0.0, 1.0, 0.0) * (0.040 * sin(left * 6.1 + arm * 1.3) + 0.018 * sin(left * 27.0 + arm * 3.0)));
    c += apart * 0.012 * (vec3(born, fract(born * 7.0), fract(born * 13.0)) - 0.5);
    float r = mix(max(0.0088 * (1.0 - swell * cos(turn * 2.0)), eye), wide1 * sin(turn), apart) * sqrt(on);
    vec3 side = vec3(0.0, 0.0, 1.0);
    vec3 up = normalize(cross(side, along));
    vec3 way = cos(aTube.y) * up + sin(aTube.y) * side;
    vec3 m = normalize(mix(way, way * sin(turn) - along * cos(turn) * wide1 / long1, apart));
    float a = arm * ${f1(TAU / 9)} + 0.349066;
    mat3 round2 = mat3(cos(a), 0.0, -sin(a), 0.0, 1.0, 0.0, sin(a), 0.0, cos(a));
    at3 = round2 * (c + way * r);
    out3 = round2 * m;
    vMore = vec4(t, on > 1e-3 ? 1.0 : 0.0, 0.26 + 0.75 * exp(-t * 3.2), 0.0);
  }
`;
// The ropes of water that climb from the bowl and open under the crystal.
const ROPES = `
uniform float lift;
attribute vec3 aTube;
vec3 gRope(float h, float arm) {
  float y = mix(${f1(BOWL.y - 0.03)}, ${f1(HEART - 0.02)}, h);
  float r = 0.034 + 0.12 * pow(1.0 - h, 9.0) + 0.215 * smoothstep(0.80, 1.0, h);
  float a = arm * 1.5707963 + h * 11.0 - flow * 1.5 + 0.35 * sin(h * 9.0 - flow * 2.2);
  return vec3(cos(a) * r, y - 0.06 * smoothstep(0.9, 1.0, h), sin(a) * r);
}
`;
const ROPES_SHAPE = `
  {
    float arm = floor(aTube.z + 0.5);
    float h = aTube.x * lift;
    vec3 c = gRope(h, arm);
    vec3 along = normalize(gRope(h + 0.004, arm) - gRope(h - 0.004, arm));
    vec3 side = normalize(cross(along, vec3(0.0, 1.0, 0.13)));
    vec3 up = cross(side, along);
    float r = 0.0175 * (1.0 + 0.22 * sin(h * 40.0 - flow * 9.0 + arm) + 0.10 * sin(h * 95.0 - flow * 17.0)) * (1.0 - 0.72 * smoothstep(0.80, 1.0, h)) * smoothstep(1.0, 0.985, h / max(lift, 0.01)) * smoothstep(0.0, 0.01, h);
    vec3 way = cos(aTube.y) * side + sin(aTube.y) * up;
    at3 = c + way * r;
    out3 = way;
    vMore = vec4(h, r, 0.28 + 0.5 * h * h, 0.0);
  }
`;

// The bell: a sheet that falls from the bowl's rim all round, whole and clear above, torn below.
const BELL_SHAPE = `
  {
    float a = uv.x * 6.2831853;
    float t = uv.y * 0.464;
    float wide1 = mix(0.34, 0.60, bell);
    float r = ${f1(BOWL.r + 0.006)} + wide1 * t + (0.004 * sin(a * 24.0 + flow * 0.8 + t * 20.0) + 0.006 * sin(a * 7.0 - flow * 1.9 + t * 9.0)) * t * 3.0;
    at3 = vec3(sin(a) * r, ${f1(BOWL.y + 0.004)} + 0.05 * t - 4.9 * t * t, cos(a) * r);
    vec3 down = normalize(vec3(wide1, 0.05 - 9.8 * t, 0.0));
    out3 = vec3(sin(a) * -down.y, down.x, cos(a) * -down.y);
    vMore = vec4(a, t, 0.0, 0.0);
  }
`;
const BELL = `
  float a = vMore.x;
  float t = vMore.y;
  float drop = t * t * 4.9;
  vec3 way = normalize(vAt - vEye);
  vec3 n = normalize(vOut);
  if (dot(n, way) > 0.0) n = -n;
  // Moving with the water: its own time is when it left the rim.
  float left = flow - t;
  vec3 q = vec3(cos(a) * 3.0, sin(a) * 3.0, left * 1.7);
  float thick = gNoise(q * 2.6) * 0.6 + gNoise(q * vec3(9.0, 9.0, 3.0)) * 0.4;
  float strand = pow(1.0 - abs(gNoise(vec3(cos(a) * 14.0, sin(a) * 14.0, left * 0.8)) * 2.0 - 1.0), 5.0);
  // It tears where it is thin, and each tear's edge rolls up into a bright cord.
  float shred = 0.55 * gNoise(vec3(cos(a) * 11.0, sin(a) * 11.0, left * 2.6)) + 0.45 * gNoise(vec3(cos(a) * 27.0, sin(a) * 27.0, left * 5.0));
  float hold = mix(1.0, shred + 0.25 * strand - mix(-0.35, 0.62, smoothstep(0.50, 1.05, drop)), smoothstep(0.35, 0.6, drop));
  hold = mix(-1.0, hold, smoothstep(0.0, 0.12, sheet - t * 1.6));
  if (hold < 0.0) discard;
  float cord = smoothstep(0.10, 0.02, hold) * smoothstep(0.1, 0.3, t);
  float whole = smoothstep(0.0, 0.10, hold) * smoothstep(1.075, 0.92, drop);
  vec3 side = vec3(cos(a), 0.0, -sin(a));
  float ripA = gNoise(q * vec3(5.0, 5.0, 2.0) + 3.0) - 0.5;
  float ripB = gNoise(vec3(cos(a) * 20.0, sin(a) * 20.0, left * 11.0)) - 0.5;
  n = normalize(n + side * (ripA * 0.16 + (strand - 0.3) * 0.10) + vec3(0.0, ripB * 0.16 * (0.3 + t), 0.0));
  float c = clamp(-dot(way, n), 0.0, 1.0);
  float F = 0.04 + 0.96 * pow(1.0 - c, 4.0);
  vec3 back = reflect(way, n);
  vec3 to = G_HEART - vAt;
  float far = length(to);
  to /= far;
  vec3 lamp = G_WARM * heart / (0.35 + 0.5 * far * far);
  vec3 seen = gAround(vAt, back, 0.0) * F;
  // A film this thin parts light into colours, faintly.
  seen += F * (0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.33, 0.67) + thick * 2.2 + c * 1.6))) * (0.045 * heart + 0.2 * sunTint * max(dot(-way, sunWay) * 0.5 + 0.5, 0.0));
  seen += lamp * (pow(max(dot(back, to), 0.0), 120.0) * 6.0 + pow(max(dot(normalize(way + n * 0.35), to), 0.0), 9.0) * 0.12 * (0.3 + strand));
  seen += sunTint * pow(max(dot(back, sunWay), 0.0), 500.0) * (1.0 + 5.0 * thick * thick);
  seen += (0.10 * cord + 0.05 * strand * smoothstep(0.02, 0.2, t)) * (lamp * 0.45 + G_WET * 0.16 * heart + sunTint * 0.25);
  // Ripples run down it, each a thin bright line where it leans to the light.
  float crest = pow(0.5 + 0.5 * sin(left * 170.0 + 0.5 * sin(a * 2.0 + left * 1.3)), 6.0);
  seen += crest * smoothstep(0.03, 0.25, t) * (G_WET * 0.005 * heart + 0.012 * lamp * thick + 0.02 * sunTint);
  float lip = smoothstep(0.03, 0.0, t);
  seen += lip * (lamp * 0.3 + G_WET * 0.08);
  seen *= 0.8 / (0.8 + max(seen.r, max(seen.g, seen.b)));
  float cover = clamp(0.03 + F * 0.7 + cord * 0.08 + strand * 0.05 + lip * 0.25, 0.0, 0.9);
  // Whoever stands before it, small in its round and shaken as it falls.
  vec3 off = vShip - faceAt;
  vec3 across = vec3(faceWay.z, 0.0, -faceWay.x);
  float mirrors = 0.34 * smoothstep(2.7, 1.8, length(vec2(vEye.x, vEye.z - ${f1(ROUND.at)}))) * smoothstep(0.35, 0.75, dot(normalize(off.xz + faceWay.xz * 0.52), faceWay.xz));
  vec4 me = glimpsed(faceAt + across * dot(off, across) * 1.25 + vec3(0.0, (off.y + 0.41) * 1.25, 0.0), vec2(ripA * 0.09 + (strand - 0.3) * 0.03, ripB * 0.05), 0.004);
  // Water gives it back paler and cooler than it is, and what stands within still shows through.
  float pale = dot(me.rgb, vec3(0.3, 0.6, 0.1));
  me.rgb = mix(mix(vec3(pale) * vec3(0.75, 1.0, 1.2), me.rgb, vec3(0.25, 0.4, 0.75)) * 1.5, me.rgb * vec3(0.5, 0.8, 1.0), smoothstep(0.35, 1.0, pale));
  seen = seen * (1.0 - mirrors * me.a) + me.rgb * mirrors;
  cover = max(cover, mirrors * me.a * 0.8) * whole;
  seen *= whole;
  gl_FragColor = vec4(seen, cover);
`;

// Beads that leap where water strikes water, and those the inmost stream lets fall.
const DROPS = `
uniform float jets;
uniform float sheet;
uniform float bell;
uniform float rain;
attribute vec4 aDrop;
`;
const DROPS_SHAPE = `
  {
    float kind = aDrop.x;
    float h1 = aDrop.y;
    float h2 = aDrop.z;
    float h3 = aDrop.w;
    float life = kind < 0.5 ? 0.30 + 0.22 * h3 : kind < 1.5 ? 0.24 + 0.14 * h3 : 0.70;
    float turn = flow / life + h2 * 17.0;
    float t = fract(turn) * life;
    float cycle = floor(turn);
    float a = 6.2831853 * fract(h1 + cycle * 0.618034);
    float k = gHash(cycle + h2 * 31.0);
    vec3 v = vec3(0.0);
    vec3 p;
    float r = 0.0035 + 0.0055 * h3 * k;
    vec3 fall;
    if (kind < 0.5) {
      // Up from the ring where the bell comes down.
      float r0 = ${f1(BOWL.r + 0.006)} + mix(0.34, 0.60, bell) * 0.46;
      v = vec3(0.25 * (k - 0.35), 4.9 * life, 0.0);
      p = vec3(r0 + v.x * t, ${f1(POOL)} + v.y * t - 4.9 * t * t, 0.0);
      r *= smoothstep(0.5, 0.9, sheet);
    } else if (kind < 1.5) {
      // Up from where each jet comes down in the bowl.
      float arm = floor(h1 * 9.0);
      a = 1.5707963 + (arm * ${f1(TAU / 9)} + 0.349066) + 0.10 * (k - 0.5);
      v = vec3(-0.12 + 0.3 * (k - 0.5), 4.9 * life, 0.0);
      p = vec3(0.235 + v.x * t, ${f1(BOWL.y - 0.012)} + v.y * t - 4.9 * t * t, 0.0);
      r *= jets * 0.9;
    } else {
      // Let go by the inmost stream, straight down past the bell.
      p = vec3(0.665 + 0.05 * k, ${f1(HEART - 0.25)} - 4.9 * t * t, 0.0);
      r = 0.0052 * step(1.0 - rain, h3);
      v = vec3(0.0);
      if (p.y < ${f1(POOL)}) r = 0.0;
    }
    fall = vec3(v.x, v.y - 9.8 * t, 0.0);
    mat3 round2 = mat3(sin(a), 0.0, cos(a), 0.0, 1.0, 0.0, cos(a), 0.0, -sin(a));
    vec3 e = length(fall) > 1e-3 ? normalize(round2 * fall) : vec3(0.0, 1.0, 0.0);
    vec3 q = position;
    q += e * dot(q, e) * (0.10 * length(fall) + 0.10 * sin(t * 90.0 + h1 * 30.0));
    r = max(r, step(1e-4, r) * 0.0009 * length(vEye - vec3(0.0, 1.2, ${f1(ROUND.at)})));
    at3 = round2 * p + q * r;
    out3 = normal;
    vMore = vec4(t, r, 1.5, 0.0);
  }
`;
// Fine spray over the basin and round the bowl. Where the sun comes through it at the right slant it is a rainbow.
const SPRAY_SHAPE = `
  {
    float life = 1.5 + 1.5 * aDrop.w;
    float turn = flow / life + aDrop.z * 13.0;
    float t = fract(turn);
    float a = 6.2831853 * fract(aDrop.y + floor(turn) * 0.618034 + 0.03 * t);
    bool low = aDrop.x < 0.6;
    float r = low ? 0.62 + 0.20 * (gHash(floor(turn) + aDrop.y * 9.0) - 0.4) * (0.4 + t) : 0.22 + 0.34 * t * aDrop.w;
    float y = low ? ${f1(POOL)} + (0.05 + 0.55 * aDrop.w) * sin(t * 3.1415927) * (0.6 + 0.4 * t) : ${f1(BOWL.y)} + 0.45 * aDrop.w * sin(t * 3.1415927);
    at3 = vec3(sin(a) * r, y, cos(a) * r);
    vMore = vec4(sin(t * 3.1415927) * (low ? sheet : jets), aDrop.w, 0.0, 0.0);
  }
`;
const SPRAY = `
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float soft = max(1.0 - dot(c, c), 0.0);
  vec3 way = normalize(vAt - vEye);
  float slant = degrees(acos(clamp(dot(way, -sunWay), -1.0, 1.0)));
  vec3 bow = gHue(clamp((42.6 - slant) / 3.2, -0.4, 1.4)) * smoothstep(3.4, 1.2, abs(slant - 41.0));
  vec3 to = G_HEART - vAt;
  float far2 = dot(to, to);
  float ahead = pow(max(dot(way, sunWay), 0.0), 12.0);
  vec3 seen = gSun(vAt) * (0.10 + 1.3 * ahead + 3.2 * bow) + G_WARM * heart * (0.10 + 0.5 * pow(max(dot(way, normalize(to)), 0.0), 6.0)) / (0.4 + far2) + bodyTint * 0.03;
  gl_FragColor = vec4(seen * soft * soft * vMore.x * 0.85, 1.0);
`;

// The basin's own water: it ripples from where the bell comes down and where drops fall, throws back the sky and
// the light over it, and shows the glass under it lit in a net.
const SURFACE = `
uniform float sheet;
uniform float bell;
uniform float rain;
uniform float ring;
float gHeight(vec2 c) {
  float r = length(c);
  float a = atan(c.x, c.y);
  float r0 = ${f1(BOWL.r + 0.006)} + mix(0.34, 0.60, bell) * 0.46;
  float off = abs(r - r0);
  float h = 0.0042 * sheet * sin(off * 78.0 - flow * 11.0 + 1.6 * gNoise(vec3(c * 5.0, flow * 0.8))) * exp(-off * 5.5);
  h += 0.0030 * (gNoise(vec3(c * 9.0, flow * 1.1)) - 0.5) + 0.0011 * (gNoise(vec3(c * 31.0, flow * 2.3)) - 0.5) * (0.3 + sheet);
  for (int i = 0; i < 5; i++) {
    float turn = flow / 1.9 + float(i) * 0.2;
    float t = fract(turn) * 1.9;
    float id = floor(turn) * 7.0 + float(i);
    float b = 6.2831853 * gHash(id);
    vec2 at = vec2(sin(b), cos(b)) * (0.665 + 0.05 * gHash(id + 3.0));
    float d = length(c - at);
    h += 0.0052 * rain * sin((d - t * 0.30) * 95.0) * exp(-pow((d - t * 0.30) * 17.0, 2.0)) * exp(-t * 1.6);
  }
  // Sounding: figures that stand.
  float figure = cos(r * 46.0) * cos(a * 9.0) + 0.7 * cos(r * 31.0) * cos(a * 18.0);
  h = mix(h, 0.0065 * figure * sin(flow * 16.0) , ring * 0.8);
  return h;
}
`;
const TOP = `
  vec3 way = normalize(vAt - vEye);
  vec3 sunny = gSun(vAt);
  vec2 c = vec2(vAt.x, vAt.z - ${f1(ROUND.at)});
  float r = length(c);
  float e = 0.004 + 0.0012 * length(vAt - vEye);
  float h = gHeight(c);
  vec2 lean = vec2(gHeight(c + vec2(e, 0.0)) - h, gHeight(c + vec2(0.0, e)) - h) / e;
  float rim = smoothstep(0.045, 0.0, ${f1(LIP - 0.018)} - r);
  lean -= c / max(r, 0.01) * rim * 0.5;               // it climbs the glass a little at its edge
  vec3 n = normalize(vec3(-lean.x, 1.0, -lean.y));
  float cs = clamp(-dot(way, n), 0.0, 1.0);
  float F = 0.035 + 0.965 * pow(1.0 - cs, 5.0);
  vec3 back = reflect(way, n);
  if (back.y < 0.02) back.y = 0.02;
  vec3 seen = gAround(vAt, back, 0.0) * max(F, 0.16);
  // What hangs over it is held in it: the bell, the bowl's lit rim, the light under the lip.
  vec3 d = refract(way, n, 0.75);
  vec2 bed = c + d.xz / max(-d.y, 0.15) * 0.20;
  float net = 1.0 - abs(gNoise(vec3(bed * 11.0, flow * 0.75)) * 2.0 - 1.0);
  net *= 1.0 - abs(gNoise(vec3(bed.yx * 14.0 + 4.0, flow * 0.9)) * 2.0 - 1.0);
  net = pow(net, 3.2) * 1.25;
  float deep = smoothstep(0.86, 0.35, length(bed));
  vec3 lamp = G_WARM * heart * 0.30;
  vec3 under = (vec3(0.004, 0.030, 0.045) + vec3(0.10, 0.52, 0.66) * 0.055 * heart) * (0.5 + deep) + net * (lamp * vec3(0.55, 0.92, 1.0) * 0.40 + sunny * 0.5 + bodyTint * 0.06);
  under += G_LINE * 0.20 * exp(-(${f1(LIP)} - length(bed)) / 0.05) ;
  seen += under * (1.0 - F);
  vec3 to = normalize(G_HEART - vAt);
  seen += G_WARM * heart * pow(max(dot(back, to), 0.0), 500.0) * 3.0 + sunTint * pow(max(dot(back, sunWay), 0.0), 900.0) * 26.0;
  float r0 = ${f1(BOWL.r + 0.006)} + mix(0.34, 0.60, bell) * 0.46;
  // Froth where it comes down: small bubbles in drifts, drawn about so that no grid shows in them.
  vec2 drift = c * 46.0 + 5.0 * (vec2(gNoise(vec3(c * 19.0, flow * 1.1)), gNoise(vec3(c.yx * 21.0 + 7.0, flow * 1.3))) - 0.5);
  float froth = 0.55 * gNoise(vec3(drift, flow * 3.0)) + 0.45 * gNoise(vec3(mat2(0.8, 0.6, -0.6, 0.8) * drift * 2.7, flow * 4.0));
  froth = smoothstep(0.42, 0.95, froth) * 0.8;
  float foam = sheet * smoothstep(0.045, 0.0, abs(r - r0) - 0.022 * gNoise(vec3(c * 16.0, flow * 2.0))) * froth;
  seen += foam * (vec3(0.10, 0.14, 0.16) * heart + 0.4 * sunny + 0.1 * bodyTint);
  // Whoever stands at it (self.js), where no froth lies.
  vec4 me = metIn(toRoom, vAt, way, n, 0.2);
  me.a *= 1.0 - 0.7 * foam;
  seen = mix(seen, me.rgb, me.a);
  gl_FragColor = vec4(seen, max(me.a, clamp(0.62 + 0.38 * F + 0.3 * foam + 0.2 * rim, 0.0, 1.0)));
`;
const BOWLTOP = `
  vec3 way = normalize(vAt - vEye);
  vec2 c = vec2(vAt.x, vAt.z - ${f1(ROUND.at)});
  vec2 lean = (vec2(gNoise(vec3(c * 26.0, flow * 2.4)), gNoise(vec3(c * 26.0 + 9.0, flow * 2.4))) - 0.5) * 0.35;
  for (int i = 0; i < 9; i++) {
    float a = float(i) * ${f1(TAU / 9)} + 0.349066;
    vec2 q = c - vec2(cos(a), -sin(a)) * 0.235;
    float d = length(q);
    lean += q / max(d, 0.01) * 0.30 * sin(d * 110.0 - flow * 16.0 + float(i)) * exp(-d * 17.0);
  }
  vec3 n = normalize(vec3(-lean.x, 1.0, -lean.y));
  float F = 0.05 + 0.95 * pow(1.0 - clamp(-dot(way, n), 0.0, 1.0), 5.0);
  vec3 back = reflect(way, n);
  back.y = abs(back.y);
  vec3 to = normalize(G_HEART - vAt);
  vec3 seen = gAround(vAt, back, 0.0) * max(F, 0.2) + G_WARM * heart * (pow(max(dot(back, to), 0.0), 60.0) * 1.8 + 0.045) + G_WET * 0.03 * heart;
  gl_FragColor = vec4(seen, 0.45 + 0.5 * F);
`;

// Blown and cut glass, thick: clear where one looks square through it, gathering light toward its edges, its
// lower part cut in upright flutes.
const BLOWN = `
uniform vec4 cuts;                                   // how many, how deep, from what height to what
`;
const BLOWN_MAIN = `
  vec3 way = normalize(vAt - vEye);
  vec3 sunny = gSun(vAt);
  vec3 n = normalize(vOut);
  vec2 c = vec2(vAt.x, vAt.z - ${f1(ROUND.at)});
  float a = atan(c.x, c.y);
  float cutting = cuts.y * smoothstep(cuts.z - 0.012, cuts.z + 0.012, vAt.y) * smoothstep(cuts.w + 0.012, cuts.w - 0.012, vAt.y);
  // Each flute a shallow round hollow, a keen edge left between it and the next.
  float f = fract(a / 6.2831853 * cuts.x) * 2.0 - 1.0;
  float px = fwidth(a) * cuts.x / 6.2831853;
  float calm = smoothstep(0.5, 0.15, px);
  vec3 side = normalize(vec3(c.y, 0.0, -c.x));
  n = normalize(n - side * f * cutting * calm);
  float keen = cutting * calm * smoothstep(0.16 + 2.0 * px, 0.0, 1.0 - abs(f));
  float facing = gl_FrontFacing ? 1.0 : -1.0;
  if (dot(n, way) > 0.0) n = -n;
  float cs = clamp(-dot(way, n), 0.0, 1.0);
  float F = 0.045 + 0.955 * pow(1.0 - cs, 5.0);
  vec3 back = reflect(way, n);
  vec3 seen = gAround(vAt, back, 0.0) * F;
  vec3 d = refract(way, n, 0.66);
  float bend = 1.0 - cs;
  vec3 to = G_HEART - vAt;
  float far = length(to);
  to /= far;
  vec3 lamp = G_WARM * heart / (0.5 + 0.45 * far * far);
  // Light runs in it from edge to edge, parted a little into its colours.
  float edge = smoothstep(0.60, 0.04, cs);
  vec3 fan = gHue(fract(0.5 * d.x + 0.9 * d.y + 0.7 * d.z + a * 0.5));
  seen += edge * edge * (lamp * 0.18 + G_WET * (0.02 + 0.07 * heart) + G_LINE * 0.03 + sunTint * 0.12 + bodyTint * 0.06);
  seen += lamp * (pow(max(dot(back, to), 0.0), 300.0) * 9.0 + pow(max(dot(d, to), 0.0), 26.0) * (0.12 + 0.5 * fan) * (0.3 + cutting));
  seen += keen * (lamp * (0.05 + 0.36 * fan) + 0.25 * sunny * (0.4 + fan) + bodyTint * 0.06 + G_LINE * 0.03);
  seen += sunny * pow(max(dot(d, sunWay), 0.0), 60.0) * (0.2 + 1.2 * fan) + sunTint * pow(max(dot(back, sunWay), 0.0), 500.0) * 20.0;
  seen += gFire(vAt) * 0.22;
  // The ring of light under the water's edge, and what it sends down through the wall.
  float lit = cuts.x > 40.0 ? exp(-abs(vAt.y - 0.405) / 0.007) * 0.55 + 0.05 * exp(-(0.42 - vAt.y) / 0.13) * (0.3 + 1.2 * keen + 0.9 * edge) : 0.0;
  seen += G_LINE * lit * (0.6 + 0.4 * heart);
  float cover = clamp(0.10 + 0.75 * edge * edge + 0.35 * keen + F + 0.6 * lit, 0.0, 1.0);
  vec3 much = vec3(0.85) * clamp(0.8 * edge + 0.4 * cutting * calm, 0.0, 1.0) * cover;
  seen += gBehind(d, much);
  seen *= 1.1 / (1.1 + max(seen.r, max(seen.g, seen.b)));
  gl_FragColor = vec4(seen, cover);
`;

// Worlds of solid glass: a clear ball turns all that is behind it upside down; one has its seas cut dull; one has rings.
const WORLD = `
uniform vec3 mid;
uniform mat3 own1;
uniform float kind;
`;
const WORLD_MAIN = `
  vec3 way = normalize(vAt - vEye);
  vec3 sunny = gSun(vAt);
  vec3 n = normalize(vAt - mid);
  vec3 seen = gRound(vAt, n, way, 0.655, vec3(0.97), 0.8);
  vec3 q = own1 * n;
  vec3 lamp = G_WARM * heart / (0.35 + 0.5 * dot(G_HEART - vAt, G_HEART - vAt));
  vec3 to = normalize(G_HEART - vAt);
  float day = max(dot(n, to) * 0.7 + 0.3, 0.0);
  if (kind > 0.5 && kind < 1.5) {
    // Lands left clear and frosted by turns, their coasts cut bright.
    float land = gNoise(q * 2.4 + 3.0) * 0.55 + gNoise(q * 5.3 + 7.0) * 0.3 + gNoise(q * 11.0) * 0.15;
    float shore = smoothstep(0.022, 0.0, abs(land - 0.50));
    float on = smoothstep(0.495, 0.515, land);
    vec3 frost = (lamp * 1.1 * day + gSky(n, 5.0) * 1.2 + sunny * max(dot(n, sunWay), 0.0) * 2.0 + bodyTint * 0.3 * max(dot(n, bodyWay), 0.0)) * vec3(0.72, 0.86, 0.92);
    seen = mix(seen, frost, on * 0.72);
    gShown *= 1.0 - on * 0.72;
    seen += shore * (lamp * 0.8 + 0.05 + 0.3 * sunTint) + vec3(0.02, 0.13, 0.34) * (1.0 - on) * (0.35 + heart * (0.3 + 0.9 * day));
  } else if (kind > 2.5) {
    // Belts, cut in fine lines round it.
    float b = q.y * 9.0;
    float line = pow(0.5 + 0.5 * cos(b * 6.2831853 + 1.4 * sin(q.x * 3.0 + q.z * 2.0) * 0.4), 6.0);
    float belt = smoothstep(0.35, 0.65, gNoise(vec3(q.y * 5.0, 2.0, 1.0)));
    vec3 amber = vec3(1.0, 0.72, 0.38);
    vec3 frost = (lamp * 1.2 * day + gSky(n, 5.0) + sunny * max(dot(n, sunWay), 0.0) * 2.0) * mix(vec3(0.9, 0.88, 0.84), amber, belt);
    float on = 0.12 + 0.45 * belt * (0.5 + 0.5 * line) + 0.25 * line;
    seen = mix(seen, frost, on);
    gShown *= 1.0 - on;
  }
  gl_FragColor = vec4(seen, 1.0);
`;
const RINGS_MAIN = `
  vec3 way = normalize(vAt - vEye);
  vec3 n = normalize(vOut);
  float k = vUvG.x;                                    // 0 at its inner edge, 1 at its outer
  float groove = 0.5 + 0.5 * gNoise(vec3(k * 34.0, 3.5, 0.5));
  groove *= smoothstep(0.0, 0.02, abs(k - 0.62) - 0.03) * smoothstep(0.0, 0.03, k) * smoothstep(1.0, 0.985, k);
  vec3 lamp = G_WARM * heart / (0.35 + 0.5 * dot(G_HEART - vAt, G_HEART - vAt));
  float c = abs(dot(way, n));
  vec3 fan = gHue(fract(k * 3.0 + c * 2.0));
  vec3 seen = (lamp * 0.8 + sunTint * 0.35 + bodyTint * 0.15) * (0.45 + 0.55 * fan) * groove + gAround(vAt, reflect(way, n * sign(-dot(way, n))), 1.0) * (0.06 + 0.9 * pow(1.0 - c, 5.0));
  float edge = smoothstep(0.03, 0.0, k) + smoothstep(0.985, 1.0, k);
  gl_FragColor = vec4(seen + edge * lamp * 0.8, clamp(0.16 + 0.4 * groove + edge, 0.0, 0.8));
`;

// A cut stone, light followed in it from face to face: "planes" are its faces in its own turn, "lamp" 1 with the light at its heart.
const stone = (count) => `
uniform vec4 planes[${count}];
uniform mat3 own1;
uniform vec3 mid;
uniform float inner;
vec3 gOut(vec3 d) {
  vec3 w = d * own1;                                   // back into the room's own directions
  return gSky(w, 1.0) * 1.7 + sunTint * pow(max(dot(w, sunWay), 0.0), 60.0) * 9.0 + bodyTint * 0.5 * pow(max(dot(w, bodyWay), 0.0), 10.0) + (1.0 - inner) * G_WARM * heart * 5.0 * pow(max(dot(w, normalize(G_HEART - mid)), 0.0), 40.0) + G_LINE * 0.5 * smoothstep(-0.35, -0.6, w.y) * smoothstep(-0.95, -0.7, w.y);
}
`;
const STONE_MAIN = (count, bounces) => `
  vec3 way = normalize(vAt - vEye);
  vec3 face = normalize(vOut);
  if (dot(face, way) > 0.0) face = -face;
  float c = clamp(-dot(way, face), 0.0, 1.0);
  float F = 0.10 + 0.90 * pow(1.0 - c, 5.0);
  vec3 seen = gAround(vAt, reflect(way, face), 0.0) * F;
  vec3 o = own1 * (vAt - mid);
  vec3 d = own1 * refract(way, face, 0.52);
  vec3 left = vec3(1.0 - F);
  vec3 last = face;
  for (int b = 0; b < ${bounces}; b++) {
    float t = 1e3;
    vec3 m = vec3(0.0, 1.0, 0.0);
    for (int i = 0; i < ${count}; i++) {
      float s = dot(planes[i].xyz, d);
      if (s < 1e-4) continue;
      float u = (planes[i].w - dot(planes[i].xyz, o)) / s;
      if (u > 1e-5 && u < t) { t = u; m = planes[i].xyz; }
    }
    if (t > 1e2) break;
    // The light at its heart, passed by this stretch of the way.
    if (inner > 0.5) {
      vec3 lamp;
      for (int i = 0; i < 3; i++) {
        vec3 dc = normalize(d + last * (float(i) - 1.0) * (0.02 + 0.075 * float(b)));
        vec3 q = o * vec3(1.0, 0.72, 1.0);
        vec3 e = normalize(dc * vec3(1.0, 0.72, 1.0));
        float miss2 = dot(q, q) - pow(dot(q, e), 2.0);
        float v = 9.0 * exp(-miss2 / 0.00022) + 1.7 * exp(-miss2 / 0.0011) + 0.045 * exp(-miss2 / 0.006);
        if (i == 0) lamp.r = v; else if (i == 1) lamp.g = v; else lamp.b = v;
      }
      seen += left * lamp * mix(vec3(1.0), G_WARM, 0.6) * heart;
    }
    o += d * t;
    vec3 back = reflect(d, m);
    float cs = dot(d, m);
    vec3 through = vec3(0.0);
    for (int i = 0; i < 3; i++) {
      float ior = 1.88 + 0.055 * float(i);
      vec3 e = refract(d, -m, ior);
      if (dot(e, e) < 0.5) continue;
      float f2 = 0.09 + 0.91 * pow(1.0 - dot(e, m), 5.0);
      vec3 one = vec3(i == 0 ? 1.0 : 0.0, i == 1 ? 1.0 : 0.0, i == 2 ? 1.0 : 0.0);
      seen += left * one * (1.0 - f2) * gOut(e);
      through += one * (1.0 - f2);
    }
    left *= 1.0 - through;
    if (max(left.r, max(left.g, left.b)) < 0.03) break;
    d = back;
    last = m;
  }
  seen += left * vec3(0.01, 0.013, 0.02);
  // Each edge ground a hair's breadth flat.
  gl_FragColor = vec4(seen, 1.0);
`;
const HALO = `
  vec2 c = vUvG * 2.0 - 1.0;
  float r = length(c);
  float a = atan(c.y, c.x);
  float rays = 0.6 + 0.4 * sin(a * 9.0 + gemTurn * 2.0) * sin(a * 5.0 - gemTurn * 3.0 + 1.0);
  vec3 seen = G_WARM * heart * (0.05 / (0.03 + r * r) * 0.30 + 0.05 * rays / (0.06 + r)) * pow(max(1.0 - r, 0.0), 1.6);
  gl_FragColor = vec4(seen, 1.0);
`;

///////////////
// Its parts
///////////////

const angled = (el, az, w) => ({ n: [cos(el) * cos(az), sin(el), cos(el) * sin(az)], w });
// The heart: eight sides, long, pointed below and above, its tiers set between one another.
const heartCut = () => {
  const all = [];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU;
    all.push(angled(0, a, 0.142), angled(0.62, a + PI / 8, 0.158), angled(-0.55, a + PI / 8, 0.155), angled(0.98, a, 0.176), angled(-0.93, a, 0.176));
  }
  // Drawn out along its height.
  return all.map(({ n, w }) => { const m = [n[0], n[1] / 1.5, n[2]]; const l = Math.hypot(...m); return { n: m.map((v) => v / l), w: w / l }; });
};
// A round stone of many like faces, as a cut world has.
const roundCut = (r) => {
  const all = [];
  for (const [el, n, off] of [[0, 9, 0], [0.62, 7, 0.4], [-0.62, 7, 0.2], [1.15, 3, 0.1], [-1.15, 3, 0.7]]) for (let i = 0; i < n; i += 1) all.push(angled(el, (i / n) * TAU + off, r * (0.93 + 0.02 * ((i * 7) % 3))));
  return all;
};
// A sleeve of rings, for the vertex work above to lay: (how far along 0 to 1, round it, which). "rest" says
// where a corner lies when it is not worked, so that it can be measured and pointed at.
function sleeve(along, round, count, rest) {
  const [position, normal, tube, index] = [[], [], [], []];
  for (let m = 0; m < count; m += 1) {
    const from = position.length / 3;
    for (let i = 0; i <= along; i += 1) for (let j = 0; j <= round; j += 1) {
      const a = (j / round) * TAU;
      position.push(...rest(i / along, m));
      normal.push(0, 1, 0);
      tube.push(i / along, a, m);
    }
    for (let i = 0; i < along; i += 1) for (let j = 0; j < round; j += 1) {
      const p = from + i * (round + 1) + j;
      const q = p + round + 1;
      index.push(p, q, p + 1, p + 1, q, q + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setAttribute('aTube', new THREE.Float32BufferAttribute(tube, 3));
  g.setIndex(index);
  return g;
}
const rand = (k) => { const v = Math.sin(k * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };

export function fountain(ctx, way, { iron, silver, gold }) {
  const { room, plain } = ctx;
  const far = (n, low) => (plain ? low : n);
  const group = new THREE.Group();
  group.name = 'tardis-glass-fountain';
  group.position.set(0, 0, ROUND.at);
  room.add(group);
  // How it plays now: each a number the shaders read, brought slowly to what is wanted.
  const play = { jets: { value: 0.5 }, sheet: { value: 1 }, bell: { value: 0 }, lift: { value: 1 }, rain: { value: 0.45 }, ring: { value: 0 } };
  const add = (geometry, material, { order = 0, at = [0, 0, 0], shadow = false } = {}) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...at);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const clear = (main, options = {}) => way.seen(main, { ...options, head: CLEAR + (options.head ?? ''), uniforms: { ...play, ...options.uniforms } });

  ///////////////
  // Metal: the vines, the lip, the nozzles, the rings about the heart
  ///////////////
  const pile = heap(group);
  const budsAt = [];
  for (let i = 0; i < 3; i += 1) {
    const a0 = (i / 3) * TAU + 0.5;
    const at = (y, r, turn, thick) => [sin(a0 + turn) * r, y, cos(a0 + turn) * r, thick];
    pile.put(gold, vine([at(0.17, 0.235, 0, 0.034), at(0.30, 0.150, 0.35, 0.027), at(0.55, 0.066, 1.25, 0.0205), at(0.82, 0.050, 2.35, 0.0170), at(1.03, 0.092, 3.2, 0.0165), at(1.17, 0.245, 3.7, 0.0150), at(1.30, 0.385, 3.95, 0.0125), at(1.44, 0.432, 4.1, 0.0100), at(1.545, 0.425, 4.25, 0.0080), at(1.60, 0.460, 4.38, 0.0062), at(1.585, 0.497, 4.47, 0.0050), at(1.555, 0.487, 4.52, 0.0040)], far(132, 48), far(14, 7)), [0, 0, 0]);
    // A finer one winds the other way about it and lets go in a curl, a bead of crystal at its end.
    const b0 = a0 + PI / 3;
    const bt = (y, r, turn, thick) => [sin(b0 - turn) * r, y, cos(b0 - turn) * r, thick];
    const curl = [bt(0.17, 0.30, 0, 0.012), bt(0.36, 0.170, 0.6, 0.0095), bt(0.62, 0.082, 1.8, 0.0080), bt(0.86, 0.074, 3.0, 0.0070), bt(1.02, 0.135, 3.8, 0.0060), bt(1.075, 0.245, 4.2, 0.0050), bt(1.03, 0.315, 4.38, 0.0042), bt(0.965, 0.300, 4.42, 0.0036), bt(0.965, 0.262, 4.36, 0.0030)];
    pile.put(gold, vine(curl, far(110, 40), far(10, 6)), [0, 0, 0]);
    const [x, y, z] = curl.at(-1);
    pile.put(gold, ball(0.0075, 10, 8), [x, y, z]);
    budsAt.push([x, y - 0.024, z]);
  }
  // A low boss they all rise from, under the water; a silver band under the basin's lip; its foot.
  pile.put(iron, turned([[0.30, 0.155], [0.30, 0.172], [0.27, 0.186], [0.20, 0.19], [0.12, 0.21], [0.0, 0.225]], far(48, 24)), [0, 0, 0]);
  pile.put(silver, turned([[LIP - 0.006, 0.386], [LIP + 0.005, 0.389], [LIP + 0.007, 0.396], [LIP + 0.005, 0.403], [LIP - 0.006, 0.406]], far(128, 64)), [0, 0, 0]);
  pile.put(silver, turned([[0.52, 0.004], [0.52, 0.016], [0.505, 0.026], [0.475, 0.030]], far(96, 40)), [0, 0, 0]);
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * TAU + 0.349066;
    const nozzle = turned([[0.020, -0.03], [0.020, 0.0], [0.024, 0.004], [0.024, 0.010], [0.0145, 0.017], [0.0115, 0.043], [0.0135, 0.046], [0.0135, 0.051], [0.0085, 0.052], [0.0085, 0.035]], far(18, 10)).rotateZ(0.105);
    pile.put(gold, nozzle, [cos(a) * 0.78, 0.418, -sin(a) * 0.78], [0, a, 0]);
  }
  pile.done();
  // Two rings of gold about the heart, each turning in the other, notched all round like an old instrument's.
  const gimbals = [[0.305, 0.008], [0.360, 0.009]].map(([r, w]) => {
    const g = new THREE.Group();
    g.position.y = HEART;
    const own = heap(g);
    own.put(gold, turned([[r, -w], [r + 0.0045, -w], [r + 0.0045, w], [r, w], [r, -w]], far(96, 48)), [0, 0, 0]);
    if (!plain) for (let i = 0; i < 72; i += 1) own.put(iron, new THREE.BoxGeometry(0.0016, i % 6 ? w * 0.9 : w * 1.9, 0.0016), [sin((i / 72) * TAU) * (r + 0.005), i % 6 ? -w * 0.5 : 0, cos((i / 72) * TAU) * (r + 0.005)], [0, (i / 72) * TAU, 0]);
    for (const s of [-1, 1]) { own.put(gold, ball(0.012, 14, 10), [s * (r + 0.006), 0, 0]); own.put(gold, bare(new THREE.CylinderGeometry(0.003, 0.003, 0.05, 8)), [s * (r + 0.026), 0, 0], [0, 0, PI / 2]); }
    own.done();
    group.add(g);
    return g;
  });

  ///////////////
  // Glass: the basin, the bowl, the buds
  ///////////////
  const blown = (cuts, uniforms = {}) => clear(BLOWN_MAIN, { head: BLOWN, uniforms: { cuts: { value: new THREE.Vector4(...cuts) }, ...uniforms }, more: { transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide } });
  const outer = [[0.47, 0.028], [0.485, 0.045], [0.475, 0.075], [0.495, 0.115], [0.56, 0.165], [0.655, 0.225], [0.745, 0.295], [0.81, 0.355], [0.848, 0.41], [LIP, 0.424], [0.848, 0.431], [0.838, 0.426]];
  const inside = [[0.838, 0.426], [0.80, 0.37], [0.72, 0.305], [0.62, 0.25], [0.50, 0.205], [0.34, 0.175], [0.0, 0.165]];
  const basin = blown([54, 0.55, 0.085, 0.345]);
  add(turned(inside.slice().reverse(), far(108, 54)), blown([54, 0.30, 0.19, 0.36]), { order: 3 });
  add(turned(outer, far(162, 54)), basin, { order: 6 });
  const bowl = blown([27, 0.6, 1.17, 1.40]);
  add(turned([[0.0, 1.165], [0.07, 1.168], [0.16, 1.188], [0.26, 1.245], [0.34, 1.325], [0.385, 1.41], [BOWL.r, 1.462], [BOWL.r + 0.003, BOWL.y], [BOWL.r - 0.006, BOWL.y + 0.003]], far(108, 48)), bowl, { order: 8 });
  add(turned([[0.0, 1.20], [0.12, 1.21], [0.24, 1.265], [0.33, 1.345], [0.372, 1.42], [BOWL.r - 0.006, BOWL.y + 0.003]], far(72, 36)), bowl, { order: 7 });
  const still = add(new THREE.CircleGeometry(LIP - 0.018, far(96, 48)).rotateX(-PI / 2), clear(TOP, { head: 'uniform mat4 toRoom;\n' + GLIMPSE + SURFACE, more: { transparent: true, premultipliedAlpha: true, depthWrite: false } }), { order: 5, at: [0, POOL, 0] });
  add(new THREE.CircleGeometry(BOWL.r - 0.008, far(64, 32)).rotateX(-PI / 2), clear(BOWLTOP, { more: { transparent: true, premultipliedAlpha: true, depthWrite: false } }), { order: 9, at: [0, BOWL.y - 0.004, 0] });

  ///////////////
  // Water
  ///////////////
  const PIPE = far(8, 6);
  // Where a jet's rings lie, in lengths from the lip: few while it runs whole, then a set for each drop to be,
  // the last of one and the first of the next lying together until they part.
  const stops = [];
  for (let k = 0; k < 21; k += 1) { const n = k < 8 ? far(2, 1) : far(5, 4); for (let i = 0; i < (k < 8 ? n : n + 1); i += 1) stops.push(k + 0.001 + 0.998 * (i / n)); }
  const jetted = sleeve(stops.length - 1, 6, 9, (s, m) => { const a = (m / 9) * TAU + 0.349066; const t = s * 0.9; const r = 0.775 - 0.54 * s; return [cos(a) * r, 0.455 + 5.5 * t - 4.9 * t * t, -sin(a) * r]; });
  { const { aTube } = jetted.attributes; for (let i = 0; i < aTube.count; i += 1) aTube.setX(i, stops[Math.round(aTube.getX(i) * (stops.length - 1))]); }
  add(jetted, clear('  if (vMore.y < 0.5) discard;\n' + WATER.replace('if (vMore.y < 1e-4) discard;', ''), { own: JETS, shape: JETS_SHAPE, more: { transparent: true, premultipliedAlpha: true } }), { order: 11 });
  add(sleeve(far(110, 60), PIPE, 4, (s, m) => { const a = m * (PI / 2) + s * 11; const r = 0.034 + 0.215 * Math.max(0, (s - 0.8) * 5) ** 2; return [cos(a) * r, 1.442 + (HEART - 1.462) * s, sin(a) * r]; }), clear(WATER, { own: ROPES, shape: ROPES_SHAPE, more: { transparent: true, premultipliedAlpha: true } }), { order: 10 });
  const skirt = new THREE.PlaneGeometry(1, 1, far(120, 60), far(22, 14));
  { const { position, uv } = skirt.attributes; for (let i = 0; i < position.count; i += 1) { const [a, t] = [uv.getX(i) * TAU, uv.getY(i) * 0.464]; const r = BOWL.r + 0.006 + 0.34 * t; position.setXYZ(i, sin(a) * r, BOWL.y - 4.9 * t * t, cos(a) * r); } }
  // What it mirrors is taken in an upright plane that keeps before whoever looks, a hand's breadth of nothing.
  const inShip = ctx.toRoom.clone().invert();
  const [axis, above] = [1.24, HEART].map((y) => new THREE.Vector3(0, y, ROUND.at).applyMatrix4(inShip));
  const face = { faceAt: { value: new THREE.Vector3() }, faceWay: { value: new THREE.Vector3(0, 0, 1) } };
  const pane = add(new THREE.PlaneGeometry(0.01, 0.01), new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false, depthWrite: false, depthTest: false }), { order: 1 });
  pane.frustumCulled = pane.matrixWorldAutoUpdate = false;
  const [across, upward] = [new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
  pane.onBeforeRender = (renderer, scene, camera) => {
    const to = face.faceWay.value.setFromMatrixPosition(camera.matrixWorld).sub(axis).setY(0).normalize();
    face.faceAt.value.copy(axis).addScaledVector(to, 0.52);
    pane.matrixWorld.makeBasis(across.crossVectors(upward, to), upward, to).setPosition(face.faceAt.value);
    if (play.sheet.value < 0.05) pane.matrixWorld.setPosition(across.copy(to).multiplyScalar(-99));    // no curtain, nothing to take
  };
  const own = glimpse(pane, { reach: 4.5, light: { sky: '#7A8498', side: '#4A5468', ground: '#6C8C94', lamps: [{ at: above.toArray(), color: '#FFE6C2', power: 12 }] } });
  Object.assign(still.material.uniforms, glimpse(still, { normal: [0, 1, 0], reach: 3, px: 384, light: { sky: '#8A94A8', side: '#6E6A60', ground: '#54686C', lamps: [{ at: above.toArray(), color: '#FFE6C2', power: 9 }] }, ahead: onWater(still) }).uniforms);
  add(skirt, clear(BELL, { uniforms: { ...own.uniforms, ...face }, head: 'uniform float sheet;\nuniform vec3 faceAt;\nuniform vec3 faceWay;\n' + GLIMPSE, own: 'uniform float bell;', shape: BELL_SHAPE, more: { transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide } }), { order: 10 });
  const grain = (count, geometry, seeds, main, options, order) => {
    const mesh = new THREE.InstancedMesh(geometry, clear(main, options), count);
    const small = new THREE.Matrix4().makeScale(0.004, 0.004, 0.004).setPosition(0, HEART, 0);
    for (let i = 0; i < count; i += 1) mesh.setMatrixAt(i, small);
    for (const [name, size, of] of seeds) { const list = new Float32Array(count * size); for (let i = 0; i < count; i += 1) list.set(of(i), i * size); geometry.setAttribute(name, new THREE.InstancedBufferAttribute(list, size)); }
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    group.add(mesh);
    return mesh;
  };
  const drop = () => bare(new THREE.IcosahedronGeometry(1, 1));
  const drops = far(196, 90);
  grain(drops, drop(), [['aDrop', 4, (i) => [i < drops * 0.52 ? 0 : i < drops * 0.8 ? 1 : 2, rand(i), rand(i + 0.37), rand(i + 0.71)]]], WATER, { own: DROPS, shape: DROPS_SHAPE, more: { transparent: true, premultipliedAlpha: true } }, 12);
  if (!plain) {
    const mist = new THREE.BufferGeometry();
    const many = 1100;
    mist.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from({ length: many * 3 }, (_, i) => (i % 3 === 1 ? 0.6 : 0)), 3));
    mist.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(many * 3), 3));
    mist.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(many * 2), 2));
    mist.setAttribute('aDrop', new THREE.Float32BufferAttribute(Float32Array.from({ length: many * 4 }, (_, i) => rand(i * 0.317 + 5)), 4));
    const material = clear(SPRAY, { own: DROPS, shape: SPRAY_SHAPE, more: { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } });
    material.vertexShader = material.vertexShader.replace(/}\s*$/, '  gl_PointSize = clamp((1.4 + 3.2 * vMore.y) * 1.6 / max(gl_Position.w, 0.2), 1.0, 7.0);\n}');
    const points = new THREE.Points(mist, material);
    points.frustumCulled = false;
    points.renderOrder = 11;
    group.add(points);
  }

  ///////////////
  // The heart, and the worlds with their streams
  ///////////////
  const faced = (planes, bounces, inner, at) => {
    const own1 = { value: new THREE.Matrix3() };
    const mid = { value: new THREE.Vector3() };
    const mesh = add(cut(planes), clear(STONE_MAIN(planes.length, bounces), { head: stone(planes.length), uniforms: { planes: { value: planes.map(({ n, w }) => new THREE.Vector4(...n, w)) }, own1, mid, inner: { value: inner } } }), { at, order: 1 });
    return { mesh, own1, mid };
  };
  const gem = faced(heartCut(), far(5, 2), 1, [0, HEART, 0]);
  add(new THREE.PlaneGeometry(2.6, 2.6), way.seen(HALO, { shape: `  { mat3 back2 = transpose(mat3(modelMatrix)); at3 = back2 * (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * position.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * position.y); }`, more: { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } }), { at: [0, HEART, 0], order: 12 });
  // A bead of crystal in the end of each silver curl.
  const buds = budsAt.map((at) => faced([...Array.from({ length: 6 }, (_, i) => angled(0.35, (i / 6) * TAU, 0.0125)), ...Array.from({ length: 6 }, (_, i) => angled(-0.95, (i / 6) * TAU + 0.5, 0.0145))], far(3, 1), 0, at));
  const worlds = WORLDS.map((w, k) => {
    const own = { lie: { value: new THREE.Matrix3() }, out1: { value: w.out }, at1: { value: w.at }, ballR: { value: w.r }, wide: { value: w.wide } };
    const base = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(w.tip, w.turn, 0, 'YXZ'));
    const spot = new THREE.Vector3();
    const holder = (mesh) => { mesh.position.y = HEART; return mesh; };
    holder(add(sleeve([far(200, 90), far(260, 110), far(320, 130), far(380, 150)][k], PIPE, 1, (s) => { const a = w.at - s * TAU * 0.71; return spot.set(cos(a) * w.out, 0, sin(a) * w.out).applyMatrix4(base).toArray(); }), clear(WATER, { own: STREAM, shape: STREAM_SHAPE, uniforms: own, more: { transparent: true, premultipliedAlpha: true } }), { order: 12 }));
    holder(grain(far(34, 16), drop(), [['aTube', 3, (i) => [(i + 0.6 * rand(i + k)) / far(34, 16), 0, 0]]], WATER, { own: STREAM, shape: BEADS_SHAPE, uniforms: own, more: { transparent: true, premultipliedAlpha: true } }, 12)).instanceMatrix.needsUpdate = true;
    const mid = { value: new THREE.Vector3() };
    const own1 = { value: new THREE.Matrix3() };
    let ball2;
    if (w.id === 'cut') {
      const made = faced(roundCut(w.r), far(4, 2), 0, [0, 0, 0]);
      ball2 = made.mesh;
      Object.assign(own1, { made });
    } else ball2 = add(ball(w.r, far(36, 22), far(24, 14)), clear(WORLD_MAIN, { head: WORLD, uniforms: { mid, own1, kind: { value: k } } }), { order: 1 });
    let rings = null;
    if (w.id === 'ringed') {
      const flat = new THREE.RingGeometry(w.r * 1.32, w.r * 2.15, far(96, 48), 1).rotateX(-PI / 2);
      const { position, uv } = flat.attributes;
      for (let i = 0; i < position.count; i += 1) uv.setXY(i, Math.hypot(position.getX(i), position.getZ(i)) > w.r * 1.7 ? 1 : 0, 0);
      rings = add(flat, clear(RINGS_MAIN, { more: { transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide } }), { order: 4 });
    }
    return { w, own, base, ball: ball2, rings, mid, own1 };
  });

  ///////////////
  // Its time, and how it answers
  ///////////////
  const state = { flow: 40, rate: 1, still: 0, bright: 1, mode: 0, since: 0, last: null, near: false, told: 0, back: false, hour: null, sounding: 0 };
  const PLAYS = [
    { jets: 0.5, sheet: 1, bell: 0, lift: 1, rain: 0.45, level: 0 },       // as it is found
    { jets: 0.0, sheet: 1, bell: 1, lift: 1, rain: 0.0, level: 1 },        // the jets rest, the bell opens wide, the orbits lie down in one plane
    { jets: 1.0, sheet: 0, bell: 0, lift: 1, rain: 0.0, level: 0.35 },     // all nine leap at once and nothing runs over
    { jets: 0.0, sheet: 0, bell: 0, lift: 1, rain: 1.0, level: 0 },        // only rain, and the still basin with the sky in it
  ];
  const turn = new THREE.Matrix4();
  const level = new THREE.Quaternion();
  const tilt = new THREE.Quaternion();
  const world = new THREE.Matrix3();
  const near = new THREE.Vector3();
  const fit = new THREE.Matrix4();
  const spun = new THREE.Matrix4();
  const own3 = (mesh, into) => into.setFromMatrix4(fit.makeRotationFromQuaternion(mesh.quaternion)).transpose();
  const toward = (now, want, dt, pace) => now + (want - now) * (1 - Math.exp(-dt * pace));

  return {
    group,
    state,
    play,
    // A touch: on to its next play.
    touched() { state.mode = (state.mode + 1) % PLAYS.length; state.since = 0; state.flash = 1; },
    // Shown a sonic: it rings for a while, and its water stands in figures.
    sound(seconds = 7) { state.sounding = Math.max(state.sounding, seconds); },
    // `off` how far the feet are from its middle (metres), or nothing when nobody is by.
    move(t, off, hour = false) {
      const dt = state.last === null ? 0 : Math.min(0.1, Math.max(0, t - state.last));
      if (state.last === null || t - state.last > 3) state.flow = 40 + (state.flow % 7);
      state.last = t;
      // Whoever comes in to it is met: it stands still in the air, and brightens.
      const close = off !== null && off < 3.1;
      if (close && !state.near && t - state.told > 25) { state.still = 3.6; state.told = t; }
      if (off !== null && (off < 3.1 || off > 5)) state.near = close;
      if (close) state.told = Math.max(state.told, t - 20);
      state.still = Math.max(0, state.still - dt);
      state.sounding = Math.max(0, state.sounding - dt);
      state.since += dt;
      if (state.mode && state.since > 45) { state.mode = 0; state.since = 0; }
      // At the turn of the hour its time runs back, a minute long.
      const back = state.back || hour;
      const rate = state.still > 0.9 ? 0.012 : back ? -1 : 1;
      state.rate = toward(state.rate, rate, dt, state.still > 0.9 ? 5 : 1.6);
      state.flow += dt * state.rate;
      state.flash = Math.max(0, (state.flash ?? 0) - dt * 1.2);
      state.bright = toward(state.bright, state.still > 0.4 ? 1.75 : back ? 1.5 : 1, dt, 2.4);
      const want = PLAYS[state.mode];
      for (const k of ['jets', 'sheet', 'bell', 'lift', 'rain']) play[k].value = toward(play[k].value, want[k], dt, 1.1);
      play.ring.value = toward(play.ring.value, state.sounding > 0 ? 1 : 0, dt, 2.2);
      const { shared } = way;
      const flow = state.flow;
      shared.flow.value = flow;
      shared.heart.value = state.bright * (0.95 + 0.05 * Math.sin(t * 1.3)) + 0.9 * state.flash + 0.25 * play.ring.value;
      shared.gemTurn.value = flow * 0.17;
      state.level = toward(state.level ?? 0, back ? 1 : want.level, dt, 0.7);

      gem.mesh.rotation.set(0.12 * Math.sin(flow * 0.21), flow * 0.17, 0.10 * Math.sin(flow * 0.17 + 1));
      gem.mesh.position.y = HEART + 0.012 * Math.sin(flow * 0.7);
      own3(gem.mesh, gem.own1.value);
      gem.mid.value.set(0, gem.mesh.position.y, ROUND.at);
      gimbals[0].rotation.set(flow * 0.31, 0, 0.4 + flow * 0.13);
      gimbals[1].rotation.set(0.6, flow * 0.11, flow * 0.23, 'ZYX');
      buds.forEach((b, i) => { b.mesh.rotation.y = 0.3 * Math.sin(flow * 0.6 + i * 2); own3(b.mesh, b.own1.value); b.mid.value.copy(b.mesh.position).z += ROUND.at; });
      for (const { w, own, base, ball: globe, rings, mid, own1 } of worlds) {
        // Their orbits lean each its own way and lie down in one plane when asked.
        const angle = w.at + (flow / w.year) * TAU;
        tilt.setFromRotationMatrix(base);
        level.setFromEuler(new THREE.Euler(0.16, 0.6, 0, 'YXZ'));
        turn.makeRotationY(flow * 0.013 * (w.tip > 0 ? 1 : -1));
        tilt.slerp(level, state.level * state.level * (3 - 2 * state.level));
        turn.multiply(fit.makeRotationFromQuaternion(tilt));
        world.setFromMatrix4(turn);
        own.lie.value.copy(world);
        own.at1.value = angle % (TAU * 64);
        globe.position.set(cos(angle) * w.out, 0, sin(angle) * w.out).applyMatrix4(turn).setY(globe.position.y);
        near.set(cos(angle) * w.out, 0, sin(angle) * w.out).applyMatrix4(turn);
        globe.position.set(near.x, near.y + HEART, near.z);
        // It rolls along its stream.
        globe.quaternion.setFromRotationMatrix(turn).multiply(level.setFromRotationMatrix(spun.makeRotationFromEuler(new THREE.Euler(0.3, -angle * (w.id === 'ringed' ? 1.5 : 3), 0.35, 'ZXY'))));
        mid.value.copy(globe.position).z += ROUND.at;
        own3(globe, own1.value);
        if (own1.made) { own1.made.mid.value.copy(mid.value); own1.made.own1.value.copy(own1.value); }
        if (rings) { rings.position.copy(globe.position); rings.quaternion.copy(globe.quaternion); }
      }
    },
  };
}
