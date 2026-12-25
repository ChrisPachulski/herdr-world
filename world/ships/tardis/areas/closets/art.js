// The art gallery, behind its sonic door (kit.js has the room's coordinates; d below is how far in
// from the door): a long gallery of three bays under a glazed lantern, each hung in silk of its own
// over walnut, the ship's coral grown up the arches between them. The moon stands beyond the far end
// and comes down through the glass onto the first bay's floor and the statue in the second; the third
// has only its pictures' own lights. The pictures are painted in art-paintings.js, framed in
// art-frames.js and hung here; the one at the far end is painted in depth, and looks different from
// every step. The sculpture is art-statues.js's, the cloth and wood art-surfaces.js's.
import { FLOOR_UP, THREE, std, basic, canvasTex, heap, lighting, shadows, shell, tiling, FRONT } from './kit.js';
import { TAU, disc, hash } from '../../kit.js';
import { bone as worn } from '../../worn.js';
import { PICTURES, farSky, city, nearGrass, bloom, dice, mix, smooth, clamp } from './art-paintings.js';
import { FRAMES, PER, frame, joined, sheet, strip, wide } from './art-frames.js';
import { blocks, bristles, damask, gilding, leaves, moon, pressed, rose, soft, stucco, veined, walnut } from './art-surfaces.js';
import { circling, clock, round } from './orbits.js';
import { weeper } from './angel.js';
import { model, soldier } from './art-statues.js';
import { weathered } from './art-stone.js';
import { belled, eggs } from './art-cases.js';
import { showcase } from './showcase.js';
import { LEVEL } from '../../plan.js';
import { shine } from '../../self.js';

const { PI, abs, cos, hypot, max, min, sin, sqrt } = Math;

const [X0, X1, CX] = [-4.5, 7.5, 1.5];                // the side walls, and the middle the arches and the lantern stand on
const DEEP = 18;
const SCREENS = [6.3, 12.1];                          // the walls between the bays, THICK either side of there
const THICK = 0.25;
const GATE = { half: 3.8, spring: 4.3, rise: 2.4 };   // the arch through each
const BAYS = [[FRONT, SCREENS[0] - THICK], [SCREENS[0] + THICK, SCREENS[1] - THICK], [SCREENS[1] + THICK, DEEP]];
const DYES = ['#4CB488', '#DC3E48', '#3A74C4'];       // each bay's silk: bottle green, crimson, midnight blue
const RAIL = 1.12;                                    // the top of the panelling
const CORNICE = 5.35;                                 // where the silk stops
const COVE = { out: 1.5, foot: CORNICE + 0.42 };      // how far the ceiling curves in from each side wall, and where it starts
const LANTERNS = [[1.3, 5.5], [7.1, 11.3], [12.9, 17.2]];   // the glazed openings, GLASS either side of the middle
const GLASS = 2.6;
const KERB = 0.5;
const RIDGE = 1.15;                                   // how high the glass climbs over its kerb
const MOON = [0.17, 1, -0.6];                         // the way to the moon, for each metre up, where its light is first laid down
const goes = circling([0, 1, -0.2], MOON, 432);       // it goes round a point high over the lantern, and never sets
const STATUE = { x: CX, d: 10.4, y: 0.98 };           // the angel's plinth
const SETTEE = { x: CX + 0.1, d: 3.45 };
const BENCH = { x: CX, d: 14.7 };
const ROPE = { d: 16.45, x: [-1.3, 0.57, 2.43, 4.3] };
const STANDS = [[-1.42, 5.12], [4.42, 5.12]];         // either side of the first arch: a bust, and a maker's model under glass
const EASEL = [-3.72, 13.95];
const FALTER = 1.4;                                   // how long the lamps fail once the angel has moved
const VITRINE = { x: -2.5, d: 2.95, turn: 0.85 };       // the eggs' case, facing the door aslant

const archAt = (x) => (abs(x - CX) < GATE.half ? GATE.spring + GATE.rise * sqrt(1 - ((x - CX) / GATE.half) ** 2) : 0);

// Where each picture hangs: a point of its wall, the way that wall faces, its height, its size and its frame.
const [LEFT, RIGHT, IN, BACK] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const HUNG = [
  { id: 'gallifrey', on: [CX, DEEP], out: BACK, y: 3.16, w: 4.70, h: 2.79, frame: 'grand' },
  { id: 'gold', on: [-3.18, DEEP], out: BACK, y: 2.75, w: 1.24, h: 1.77, frame: 'inlay' },
  { id: 'sunflowers', on: [6.18, DEEP], out: BACK, y: 2.75, w: 1.36, h: 1.70, frame: 'plain' },
  { id: 'canal', on: [X0, 3.28], out: LEFT, y: 4.17, w: 3.20, h: 1.20, frame: 'leaf' },
  { id: 'still', on: [X0, 2.18], out: LEFT, y: 2.21, w: 1.42, h: 1.065, frame: 'ebony' },
  { id: 'winter', on: [X0, 4.42], out: LEFT, y: 2.21, w: 1.46, h: 1.054, frame: 'plain' },
  { id: 'sunset', on: [X1, 3.28], out: RIGHT, y: 3.00, w: 3.36, h: 2.24, frame: 'swept' },
  { id: 'walker', on: [-2.62, FRONT], out: IN, y: 2.85, w: 1.42, h: 1.826, frame: 'silver' },
  { id: 'lilies', on: [4.10, FRONT], out: IN, y: 2.70, w: 4.60, h: 1.671, frame: 'leaf' },
  { id: 'portrait', on: [-3.44, BAYS[0][1]], out: BACK, y: 2.78, w: 1.18, h: 1.475, frame: 'dark' },
  { id: 'stars', on: [6.42, BAYS[0][1]], out: BACK, y: 2.72, w: 1.54, h: 1.225, frame: 'leaf' },
  { id: 'storm', on: [X0, 9.2], out: LEFT, y: 3.10, w: 3.60, h: 2.353, frame: 'swept' },
  { id: 'burst', on: [X1, 9.2], out: RIGHT, y: 3.20, w: 2.44, h: 2.825, frame: 'swept' },
  { id: 'dots', on: [-3.44, BAYS[1][0]], out: IN, y: 2.62, w: 1.40, h: 1.05, frame: 'white' },
  { id: 'profile', on: [6.42, BAYS[1][0]], out: IN, y: 2.66, w: 1.16, h: 1.16, frame: 'round' },
  { id: 'circles', on: [6.42, BAYS[1][1]], out: BACK, y: 2.86, w: 1.36, h: 1.813, frame: 'white' },
  { id: 'dreams0', on: [-3.92, BAYS[1][1]], out: BACK, y: 3.30, w: 0.70, h: 0.56, frame: 'dark' },
  { id: 'dreams1', on: [-2.92, BAYS[1][1]], out: BACK, y: 3.30, w: 0.70, h: 0.56, frame: 'dark' },
  { id: 'dreams2', on: [-3.92, BAYS[1][1]], out: BACK, y: 2.36, w: 0.70, h: 0.56, frame: 'dark' },
  { id: 'dreams3', on: [-2.92, BAYS[1][1]], out: BACK, y: 2.36, w: 0.70, h: 0.56, frame: 'dark' },
  { id: 'late', on: [X0, 16.15], out: LEFT, y: 2.90, w: 2.70, h: 1.507, frame: 'silver' },
  { id: 'wave', on: [X1, 15.35], out: RIGHT, y: 2.95, w: 3.30, h: 2.255, frame: 'inlay' },
];
const ACROSS = 6;                                     // the floor's own small copies of them, so many to a row of its sheet
const DOWN = 4;
const CELL = [128, 96];

///////////////
// The lights
///////////////

const MANY = 26;
const HEAD = (mirrored) => `
uniform vec3 poolAt[${MANY}];
uniform vec3 poolAim[${MANY}];
uniform vec3 poolLong[${MANY}];
uniform vec3 poolKind[${MANY}];
uniform vec3 poolTint;
uniform sampler2D moonMap;
uniform vec3 moonWay;
uniform vec4 moonSpan;
uniform vec3 moonLaid;
uniform vec3 moonTint;
` + (mirrored ? `
uniform sampler2D hungMap;
uniform vec3 hungAt[${HUNG.length}];
uniform vec3 hungLong[${HUNG.length}];
uniform vec2 hungHalf[${HUNG.length}];
uniform vec4 postAt[12];
uniform vec4 postTint[12];
uniform vec3 dyes[3];
uniform vec3 skyTint;
bool solid(vec2 p) {
  float x = (p.x - ${CX.toFixed(2)}) / ${GATE.half.toFixed(2)};
  return abs(x) > 1.0 || p.y > ${GATE.spring.toFixed(2)} + ${GATE.rise.toFixed(2)} * sqrt(1.0 - x * x);
}
` : '');
// The moon through the lantern: where the ray to it left the floor's plane tells which pane it came by,
// or that the statue stood in its way. Then each picture's light, a lit bar thrown down across the paint.
// Each bay's lights stop at its walls, so a point reads only those of the bay it is in: from and to are where each bay's begin in the list.
const WITHIN = (name, z, [a, b, c, d]) => `int ${name}0 = ${z} > ${(-SCREENS[0]).toFixed(2)} ? ${a} : ${z} > ${(-SCREENS[1]).toFixed(2)} ? ${b} : ${c};
    int ${name}1 = ${z} > ${(-SCREENS[0]).toFixed(2)} ? ${b} : ${z} > ${(-SCREENS[1]).toFixed(2)} ? ${c} : ${d};`;
// The statue's own shade on itself, near enough: what lies on the far side of it from the moon, under its head, has it in the way.
const SELF = `in1 *= 0.75 * max(smoothstep(-0.07, 0.07, dot(vInRoom.xz - vec2(${STATUE.x.toFixed(2)}, ${(-STATUE.d).toFixed(2)}), normalize(moonWay.xz))), smoothstep(1.56, 1.70, vInRoom.y - ${STATUE.y.toFixed(2)}));`;
const POOLS = (o, bounds) => `
  {
    vec2 foot = (vInRoom.xz - moonWay.xz / moonWay.y * vInRoom.y - moonSpan.xy) * moonSpan.zw;
    vec4 pane = texture2D(moonMap, foot);
    // The sheet was laid down for where the moon stood a moment ago; the glass is moonLaid.z over the floor.
    foot += (moonWay.xz / moonWay.y - moonLaid.xy) * moonLaid.z * moonSpan.zw;
    pane.r = texture2D(moonMap, foot).r;
    float in1 = step(0.0, foot.x) * step(foot.x, 1.0) * step(0.0, foot.y) * step(foot.y, 1.0) * pane.r ${o.cast ? '' : '* (1.0 - pane.g)'} ${o.waxed ? '* (1.0 - pane.b)' : ''};
    vec3 way = normalize(moonWay);
    ${o.cast ? SELF : ''}
    float on = max(dot(n, way), 0.0);
    vec3 mid = normalize(way + eye);
    float glint = pow(max(dot(n, mid), 0.0), power) * (0.05 + 1.1 * sharp * sharp) * step(0.001, on);
    got += moonTint * in1 * (body * on + gloss * glint * 2.0);
    ${o.silk ? 'got += moonTint * in1 * on * body * 0.8 * satin(way);' : ''}
  }
  ${WITHIN('pool', 'vInRoom.z', bounds.pool)}
  for (int i = pool0; i < pool1; i++) {
    vec3 far = vInRoom - poolAt[i];
    if (dot(far, far) > poolKind[i].z) continue;
    vec3 on1 = poolAt[i] + poolLong[i] * clamp(dot(far, poolLong[i]) / max(dot(poolLong[i], poolLong[i]), 1e-4), -1.0, 1.0);
    vec3 way = on1 - vInRoom;
    float d = length(way);
    way /= max(d, 1e-3);
    float cone = smoothstep(0.10, 0.88, dot(-way, poolAim[i]));
    float ratio = d / poolKind[i].x;
    float fall = poolKind[i].y * cone / (0.30 + ratio * ratio) * (1.0 - smoothstep(0.6, 1.0, dot(far, far) / poolKind[i].z));
    float on = max(dot(n, way), 0.0);
    vec3 mid = normalize(way + eye);
    float glint = pow(max(dot(n, mid), 0.0), power) * (0.05 + 1.1 * sharp * sharp) * step(0.001, on);
    got += poolTint * fall * (body * (0.10 + 0.90 * on) + gloss * glint);
    ${o.silk ? 'got += poolTint * fall * body * satin(way);' : ''}
  }`;
// Damask: its figure's threads run up and lie close, its ground's run across, so each shines along
// a line of its own and which is the brighter changes with where one stands.
const SILK = `
  float figure = smoothstep(0.30, 0.55, sampledDiffuseColor.g);
  vec3 weft = normalize(cross(n, vec3(0.0, 1.0, 0.0)) + vec3(1e-4));
  vec3 warp = cross(weft, n);
  #define satin(way) (figure * 2.0 * pow(max(1.0 - pow(dot(warp, normalize(way + eye)), 2.0), 0.0), 26.0) + (1.0 - figure) * 1.5 * pow(max(1.0 - pow(dot(weft, normalize(way + eye)), 2.0), 0.0), 40.0))
  got += body * mix(0.10, 0.42, figure) * pow(1.0 - max(dot(n, eye), 0.0), 2.5) * vec3(1.0, 0.92, 0.80);`;
// Velvet: dark where one looks into the pile, pale along its edges.
const PILE = `
  got = got * 0.72 + body * (0.05 + 1.1 * pow(1.0 - max(dot(n, eye), 0.0), 3.0)) * vec3(1.0, 0.86, 0.72);`;
// What polished metal gives back: the floor under it, silk at eye height, the pale cove with the pictures' lights below it, the night over.
const GLEAM = `
  {
    vec3 seen = mix(vec3(0.16, 0.070, 0.028), vec3(0.055, 0.045, 0.035), smoothstep(-0.30, -0.05, back.y));
    seen = mix(seen, vec3(0.36, 0.28, 0.20), smoothstep(0.42, 0.52, back.y) * (1.0 - smoothstep(0.60, 0.80, back.y)));
    seen = mix(seen, vec3(0.16, 0.22, 0.42), smoothstep(0.80, 0.92, back.y));
    seen += vec3(1.7, 1.15, 0.66) * pow(abs(sin(atan(back.x, back.z) * 2.0 + 0.6)), 10.0) * smoothstep(0.05, 0.18, back.y) * (1.0 - smoothstep(0.26, 0.42, back.y));
    got += seen * gloss * sharp * 2.7 * metalnessFactor;
  }`;
// What a waxed floor gives back: the walls over it with every picture where it hangs, the arches
// between the bays, what stands about, and the night in the lantern with the moon in it.
const MIRROR = (bounds) => `
  {
    vec3 ray = reflect(-eye, normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.55)));
    vec3 reach = (mix(roomLow, roomHigh, step(0.0, ray)) - vInRoom) / (sign(ray) * max(abs(ray), 1e-4));
    float hit = min(reach.x, min(reach.y, reach.z));
    for (int k = 0; k < 2; k++) {
      float z1 = (k == 0 ? ${(-SCREENS[0]).toFixed(2)} : ${(-SCREENS[1]).toFixed(2)}) - sign(ray.z) * ${THICK.toFixed(2)};
      float t = (z1 - vInRoom.z) / (abs(ray.z) < 1e-4 ? 1e-4 : ray.z);
      if (t > 0.0 && t < hit && solid(vInRoom.xy + ray.xy * t)) hit = t;
    }
    vec3 there = vInRoom + ray * hit;
    float soft = 0.010 + 0.030 * hit;
    vec3 dye = there.z > ${(-SCREENS[0]).toFixed(2)} ? dyes[0] : there.z > ${(-SCREENS[1]).toFixed(2)} ? dyes[1] : dyes[2];
    vec3 seen = mix(vec3(0.034, 0.014, 0.006), dye, smoothstep(${RAIL.toFixed(2)} - soft, ${RAIL.toFixed(2)} + soft, there.y));
    seen = mix(seen, vec3(0.10, 0.09, 0.08), smoothstep(${CORNICE.toFixed(2)} - soft, ${(CORNICE + 0.4).toFixed(2)} + soft, there.y));
    ${WITHIN('seen', 'there.z', bounds.hung)}
    for (int i = seen0; i < seen1; i++) {
      vec3 off = there - hungAt[i];
      float along = dot(off, hungLong[i]);
      if (length(vec2(off.x, off.z) - hungLong[i].xz * along) > 0.35) continue;
      vec2 q = vec2(along, off.y);
      vec2 past = max(abs(q) - hungHalf[i], 0.0);
      seen += dye * 5.0 * exp(-length(past * vec2(1.0, q.y > 0.0 ? 0.8 : 1.6)) * 1.7);
      vec2 gilt = 1.0 - smoothstep(hungHalf[i] + 0.12 - soft, hungHalf[i] + 0.12 + soft, abs(q));
      seen = mix(seen, vec3(0.34, 0.20, 0.07), gilt.x * gilt.y);
      vec2 in1 = 1.0 - smoothstep(hungHalf[i] - soft, hungHalf[i] + soft, abs(q));
      vec2 uv = clamp(q / hungHalf[i] * 0.5 + 0.5, 0.04, 0.96);
      vec3 paint = textureLod(hungMap, (vec2(mod(float(i), ${ACROSS}.0), float(${DOWN - 1} - i / ${ACROSS})) + uv) / vec2(${ACROSS}.0, ${DOWN}.0), log2(max(1.0, soft * 110.0 / hungHalf[i].x))).rgb;
      seen = mix(seen, paint * 0.95, in1.x * in1.y);
    }
    // The night: panes and bars, and the moon where it stands.
    if (there.y > roomHigh.y - 0.1) {
      float z = -there.z;
      float in2 = (1.0 - smoothstep(${GLASS.toFixed(2)} - soft, ${GLASS.toFixed(2)} + soft, abs(there.x - ${CX.toFixed(2)}))) * (${LANTERNS.map(([a, b]) => `smoothstep(${a.toFixed(2)} - soft, ${a.toFixed(2)} + soft, z) * (1.0 - smoothstep(${b.toFixed(2)} - soft, ${b.toFixed(2)} + soft, z))`).join(' + ')});
      float bars = smoothstep(0.0, 0.05 + soft, abs(fract(z / 1.05) - 0.5) * 1.05 - 0.02);
      seen = mix(seen, skyTint * bars, in2);
      seen += moonTint * (pow(max(dot(ray, normalize(moonWay)), 0.0), 1400.0) * 5.0 + pow(max(dot(ray, normalize(moonWay)), 0.0), 40.0) * 0.05) * in2;
    }
    for (int i = 0; i < 12; i++) {
      vec2 to = postAt[i].xy - vInRoom.xz;
      float t = dot(to, ray.xz) / max(dot(ray.xz, ray.xz), 1e-5);
      if (t < 0.0 || t > hit + (i > 7 ? 0.7 : 0.0)) continue;
      float s1 = 0.02 + 0.05 * t;
      float y = vInRoom.y + ray.y * t;
      float in3 = (1.0 - smoothstep(postAt[i].z - s1, postAt[i].z + s1, length(to - ray.xz * t))) * (1.0 - smoothstep(postAt[i].w - s1, postAt[i].w + s1, y)) * smoothstep(postTint[i].w - s1, postTint[i].w + s1, y + 0.001);
      seen = mix(seen, postTint[i].rgb, in3);
    }
    float edge = pow(1.0 - max(dot(n, eye), 0.0), 3.6);
    got += seen * (0.075 + 1.25 * edge) * wax;
  }`;
// The floor where it is walked: dull down the middle of the way through, bright along the walls, two
// ebony lines and a band of maple laid round each bay a stride from its walls.
const LAID = `
  float wax = 1.0;
  {
    vec2 p = vec2(vInRoom.x, -vInRoom.z);
    float side = min(p.x - ${X0.toFixed(2)}, ${X1.toFixed(2)} - p.x);
    vec2 bay = p.y < ${SCREENS[0].toFixed(2)} ? vec2(${BAYS[0].map((v) => v.toFixed(2)).join(', ')}) : p.y < ${SCREENS[1].toFixed(2)} ? vec2(${BAYS[1].map((v) => v.toFixed(2)).join(', ')}) : vec2(${BAYS[2].map((v) => v.toFixed(2)).join(', ')});
    float rim = min(side, min(p.y - bay.x, bay.y - p.y));
    float w1 = fwidth(rim) * 0.7 + 0.001;
    float line = smoothstep(0.42 - w1, 0.42 + w1, rim) * (1.0 - smoothstep(0.455 - w1, 0.455 + w1, rim)) + smoothstep(0.56 - w1, 0.56 + w1, rim) * (1.0 - smoothstep(0.575 - w1, 0.575 + w1, rim));
    float pale = smoothstep(0.455 - w1, 0.455 + w1, rim) * (1.0 - smoothstep(0.56 - w1, 0.56 + w1, rim));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.55, 1.5, 1.35) + vec3(0.03, 0.02, 0.01), pale * 0.8);
    diffuseColor.rgb *= 1.0 - 0.88 * clamp(line, 0.0, 1.0);
    float worn = 0.5 + 0.25 * sin(p.x * 1.7 + sin(p.y * 0.9) * 1.3) + 0.25 * sin(p.y * 1.3 + p.x * 0.7 + 1.0);
    float trod = exp(-pow((p.x - 1.5 - 1.7 * sin(p.y * 0.5)) / 1.5, 2.0));
    wax = mix(1.0, 0.62, clamp(trod * (0.45 + 0.6 * worn), 0.0, 1.0));
    diffuseColor.rgb *= mix(0.80, 1.06, worn) * mix(1.0, 1.10, trod);
  }`;
// Paint: what is light stands up a little off the canvas and catches its lamp.
const IMPASTO = (from) => `#include <normal_fragment_maps>
  {
    float up1 = dot(${from}, vec3(0.34, 0.45, 0.21));
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
    vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
    float det = dot(sx, r1);
    vec3 slant = sign(det) * (dFdx(up1) * r1 + dFdy(up1) * r2) * 0.0050;
    normal = normalize(abs(det) * normal - slant);
  }`;

///////////////
// The room
///////////////

export function build(ctx) {
  const { room, tall, plain, c } = ctx;
  const V = (a) => new THREE.Vector3(...a);
  const studio = [];                                  // what is drawn, painted and carved when there is time for it
  // The stuffs first, then what is seen from the door, then the rest; what is asked for later goes in at its rank.
  const later = (task, rank = 0) => { const after = studio.findIndex((each) => each.rank > rank); studio.splice(after < 0 ? studio.length : after, 0, Object.assign(task, { rank })); };
  const base = lighting(ctx, {
    lamps: [
      { at: [CX, 6.6, -3.4], color: '#7A94E8', power: 0.55, reach: 3.2 },
      { at: [CX, 6.6, -9.2], color: '#7A94E8', power: 0.55, reach: 3.0 },
      { at: [CX, 6.4, -15.0], color: '#7A8CE0', power: 0.28, reach: 3.0 },
      { at: [CX, 2.6, -15.9], color: '#FF9A50', power: 1.15, reach: 2.5 },
      { at: [CX, 3.0, -3.2], color: '#FFC088', power: 0.62, reach: 2.8 },
      { at: [CX, 3.0, -8.4], color: '#FFB888', power: 0.55, reach: 2.8 },
    ],
    sky: '#4C4E60',
    bounce: '#7C5E42',
  });
  const bayOf = (d) => (d < SCREENS[0] ? 0 : d < SCREENS[1] ? 1 : 2);
  const hung = [...HUNG].sort((p, q) => bayOf(p.on[1]) - bayOf(q.on[1])).map((p) => { const [ox, oz] = [p.out[0], -p.out[1]]; return { ...p, at: [p.on[0], p.y, -p.on[1]], face: [ox, 0, oz], along: [oz, 0, -ox], turn: Math.atan2(ox, oz), edge: wide(p.frame) }; });

  // A light over every picture, as long as its shade, thrown down across the paint; the four leaves
  // share two. Then what is lit on its stand.
  const lamps = hung.filter((p) => p.id !== 'dreams2' && p.id !== 'dreams3').map((p) => {
    const top = p.y + p.h / 2 + p.edge;
    const arm = 0.40 + 0.06 * p.h;
    const h = p.id.startsWith('dreams') ? 1.5 : p.h;
    const from = [p.at[0] + p.face[0] * arm, top + 0.12, p.at[2] + p.face[2] * arm];
    const aim = V([p.at[0], top - h * 0.62, p.at[2]]).sub(V(from)).normalize();
    return { p, from, aim, arm, long: p.along.map((v) => v * p.w * 0.36), reach: 0.46 + 0.52 * h, power: 0.56 + 0.13 * h, far: (2.8 + 1.7 * h) ** 2 };
  });
  const spot = (from, to, power, reach = 1.6, far = 5) => ({ from, aim: V(to).sub(V(from)).normalize(), long: [0, 0, 0], reach, power, far: far * far });
  const pools = [
    ...lamps,
    spot([CX + 1.6, 5.4, -(STATUE.d - 3.1)], [CX, 2.0, -STATUE.d], 0.46, 3.2, 6.5),
    ...STANDS.map(([x, d], k) => spot([x + (k ? -0.7 : 0.7), 3.6, -(d - 1.5)], [x, 1.3, -d], 0.42, 1.9, 4.2)),
    spot([EASEL[0] + 1.3, 3.0, -(EASEL[1] + 0.8)], [EASEL[0] - 0.1, 1.0, -(EASEL[1] - 0.5)], 0.75, 1.7, 4.2),
  ].sort((p, q) => bayOf(-p.from[2]) - bayOf(-q.from[2])).slice(0, MANY);
  const ranges = (list) => [0, 1, 2, 3].map((b) => list.filter((d) => bayOf(d) < b).length);
  const bounds = { pool: ranges(pools.map((p) => -p.from[2])), hung: ranges(hung.map((p) => p.on[1])) };
  while (pools.length < MANY) pools.push({ from: [0, -99, 0], aim: V([0, -1, 0]), long: [0, 0, 0], reach: 1, power: 0, far: 0 });
  const night = moonlight(later);
  const uniforms = {
    poolAt: { value: pools.map((p) => V(p.from)) },
    poolAim: { value: pools.map((p) => p.aim) },
    poolLong: { value: pools.map((p) => V(p.long)) },
    poolKind: { value: pools.map((p) => new THREE.Vector3(p.reach, p.power, p.far)) },
    poolTint: { value: new THREE.Color('#FFD6A0') },
    moonMap: { value: night.map },
    moonWay: { value: V(MOON) },
    moonSpan: { value: night.span },
    moonLaid: { value: night.laid },
    moonTint: { value: new THREE.Color('#98B8FF') },
  };
  const small = canvasTex(ACROSS * CELL[0], DOWN * CELL[1], () => {});
  const posts = [
    [STATUE.x, STATUE.d, 0.50, 0, STATUE.y, '#1C3A2C'], [STATUE.x, STATUE.d, 0.30, STATUE.y, 2.7, '#7884A0'], [STATUE.x, STATUE.d + 0.2, 0.46, 1.8, 3.1, '#5A6480'],
    [SETTEE.x, SETTEE.d, 0.92, 0.12, 0.47, '#3E0A12'], [SETTEE.x, SETTEE.d, 0.34, 0.4, 1.08, '#4A0E16'],
    [...STANDS[0], 0.17, 0, 1.55, '#3A2A1A'], [...STANDS[1], 0.17, 0, 1.45, '#3A2A1A'], [BENCH.x, BENCH.d, 0.5, 0.36, 0.5, '#3E0A12'],
    ...SCREENS.flatMap((s) => [-1, 1].map((k) => [CX + k * (GATE.half - 0.05), s, 0.30, 0, 4.6, '#7A6A56'])),
  ];
  const mirror = {
    hungMap: { value: small },
    hungAt: { value: hung.map((p) => V(p.at)) },
    hungLong: { value: hung.map((p) => V(p.along)) },
    hungHalf: { value: hung.map((p) => new THREE.Vector2(p.w / 2, p.h / 2)) },
    postAt: { value: posts.map(([x, d, r, , y1]) => new THREE.Vector4(x, -d, r, y1)) },
    postTint: { value: posts.map(([, , , y0, , tint]) => { const t = new THREE.Color(tint); return new THREE.Vector4(t.r, t.g, t.b, y0); }) },
    dyes: { value: DYES.map((dye) => new THREE.Color(dye).multiplyScalar(0.075)) },
    skyTint: { value: new THREE.Color('#2A3C78') },
  };
  // Nothing but these lights it: a lamp of the ship's that three would let through the walls is left out.
  // The kit's light, and over it the moon and the pictures' lights, each stuff taking them its own way:
  // o.waxed the floor, o.silk, o.pile velvet, o.paint a picture, o.cast what the statue's own shadow does not fall on.
  const light = (material, o = {}) => {
    base(material);
    const was = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      was.call(material, shader, renderer);
      const mirrored = o.waxed && !plain;
      Object.assign(shader.uniforms, uniforms, mirrored ? mirror : {});
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', () => HEAD(mirrored) + 'void main() {')
        .replace('  outgoingLight += got;', () => (o.silk ? SILK : '') + POOLS(o, bounds) + (o.pile ? PILE : '') + (material.metalness > 0 ? GLEAM : '') + (mirrored ? MIRROR(bounds) : '') + '\n  outgoingLight = totalEmissiveRadiance + got;');
      if (o.waxed) shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', () => '#include <color_fragment>\n' + LAID);
      if (o.paint) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', () => IMPASTO('sampledDiffuseColor.rgb'));
    };
    material.customProgramCacheKey = () => 'gallery ' + JSON.stringify(o) + (material.metalness > 0) + key;
    return material;
  };
  const surface = ([map, normal], o = {}, how = {}) => {
    const material = std(o.color ?? '#FFFFFF', { flat: false, ...o });
    material.map = map;
    if (normal && !plain) {
      material.normalMap = normal;
      material.normalScale.setScalar(o.deep ?? 1);
    }
    material.vertexColors = !!o.tinted;
    return light(material, how);
  };
  // The same drawing laid at another scale.
  const again = (map, x, y) => { const copy = map.clone(); copy.repeat.set(x, y); copy.needsUpdate = true; later(() => { copy.needsUpdate = true; }); return copy; };
  const scaled = (pair, per, up = per) => { for (const t of pair) if (t) tiling(t, per, up); return pair; };

  // The stuffs.
  const silk = surface(scaled(pressed(512, 1024, damask, 0, later, '#A0A0A0'), 0.74, 1.48), { rough: 0.62, tinted: true }, { silk: true });
  const wood = surface(scaled(pressed(512, 512, walnut, 0, later, '#6E4226'), 0.8), { rough: 0.32, color: '#FFF4E4', tinted: true });
  const oakSheets = [pressed(640, 640, blocks(false), 0, later, '#9A6C3C')[0], pressed(640, 640, blocks(true), 0, later, '#8080FF')[0]];
  for (const t of oakSheets) { tiling(t, 1.45); t.rotation = PI / 4; }
  oakSheets[1].colorSpace = THREE.NoColorSpace;
  const oak = surface(oakSheets, { rough: 0.24, color: '#A89880' }, { waxed: true });
  const giltSheet = pressed(768, 384, gilding, 2.6, later, '#B8883A');
  const gilt = surface(giltSheet, { rough: 0.32, metal: 0.58, tinted: true, emissive: '#0E0803' });
  const plaster = surface(scaled(pressed(512, 256, stucco, 1.6, later, '#C4BCAA'), 1, 1), { rough: 0.82, color: '#D6D0C6', tinted: true, side: THREE.DoubleSide });
  const rosy = surface(pressed(256, 256, rose, 1.8, later, '#8E8678'), { rough: 0.8, color: '#D6D0C6', tinted: true, side: THREE.DoubleSide });
  const bare = light(std('#A8A298', { rough: 0.85, flat: false, side: THREE.DoubleSide }));
  bare.vertexColors = true;
  const brass = light(std('#C89040', { rough: 0.20, metal: 0.85, flat: false, side: THREE.DoubleSide, emissive: '#0C0702' }));
  const iron = light(std('#4E5A52', { rough: 0.42, metal: 0.4, flat: false }));
  const dark = light(std('#241A14', { rough: 0.5, flat: false, emissive: '#060302' }));
  const polished = surface([again(wood.map, 3, 1), null], { rough: 0.24, color: '#C8A890', emissive: '#080301' });
  const marble = surface(pressed(320, 320, veined, 0, later, '#2E5A44'), { rough: 0.14 });
  marble.map.repeat.set(2, 1);
  const glowing = basic('#FFE2AC');
  const plate = surface(pressed(128, 40, engraved, 1.4, later, '#B07E34'), { rough: 0.26, metal: 0.5, emissive: '#0C0702' });
  const velvet = light(std('#7E1018', { rough: 0.85, flat: false, emissive: '#0C0102' }), { pile: true });
  velvet.vertexColors = true;
  const WHITE = new THREE.Color('#FFFFFF');
  const pile = heap(room);
  const under = shadows(room);
  const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
  const put = (geometry, x, d, y = 0, turn = 0) => geometry.applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, -d));

  shell(ctx, { floor: oak, ceiling: null, sides: null, back: null, front: null, throat: null });

  // The walls' line on the plan, from the left of the door round to its right, in and out of the arches' piers.
  const jamb = c.w / 2 + 0.17;
  const [L, R] = [CX - GATE.half, CX + GATE.half];
  const half = (wall, pier) => [[wall, FRONT], ...SCREENS.flatMap((s) => [[wall, s - THICK], [pier, s - THICK], [pier, s + THICK], [wall, s + THICK]]), [wall, DEEP]];
  const line = [[-jamb, FRONT], ...half(X0, L), ...half(X1, R).reverse(), [jamb, FRONT]];
  const heading = (p, q) => { const l = hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l, l]; };
  // A moulding run along a line of the plan, mitred at its corners: bands of points [out from the wall, height].
  const run = (into, path, bands, pick = strip) => {
    const ways = path.slice(1).map((q, i) => heading(path[i], q));
    const mitre = path.map((_, i) => {
      const [a, b] = [ways[max(0, i - 1)], ways[min(ways.length - 1, i)]];
      const [n1, n2] = [[a[1], -a[0]], [b[1], -b[0]]];
      const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
      return [(n1[0] + n2[0]) / k, (n1[1] + n2[1]) / k];
    });
    let from = 0;
    ways.forEach((way, i) => {
      for (const band of bands) into.grid(2, band.at.length, (e, j) => {
        const [o, y] = band.at[j];
        const [p, m] = [path[i + e], mitre[i + e]];
        const f = j / (band.at.length - 1);
        return [p[0] + m[0] * o, y, -(p[1] + m[1] * o), (from + e * way[2]) / (band.per ?? PER), band.row === undefined ? y : pick(band.row, f), band.shade?.[j] ?? 0.72 + 0.34 * sin(((j + 0.35) / (band.at.length - 0.3)) * PI)];
      }, new THREE.Color(band.tone ?? '#FFFFFF'), true);
      from += way[2];
    });
  };
  const gold = sheet();
  const joinery = sheet();
  const cloth = sheet();
  const cast = sheet();                               // the stucco
  const flats = sheet();                              // the coffers' roses
  const smoothed = sheet();                           // plain plaster

  // The silk, a length to each wall, its bay's dye; darker in the corners, toward the floor and up under the cornice.
  let from = 0;
  line.slice(1).forEach((q, i) => {
    const p = line[i];
    const [, , l] = heading(p, q);
    const d = (p[1] + q[1]) / 2;
    const pier = SCREENS.some((s) => abs(d - s) < 0.01);
    const dye = new THREE.Color(DYES[d < SCREENS[0] ? 0 : d < SCREENS[1] ? 1 : 2]);
    const most = pier ? GATE.spring + 0.3 : CORNICE + 0.02;
    const cols = [0, min(0.5, l / 2), max(l - 0.5, l / 2), l];
    if (pier) joinery.grid(2, 2, (e, j) => [mix(p[0], q[0], e), j ? most : RAIL, -mix(p[1], q[1], e), e * l, j * 3, 0.6], WHITE, true);
    else cloth.grid(4, 4, (e, j) => { const t = cols[e] / l; const y = [RAIL - 0.02, RAIL + 0.45, most - 0.5, most][j]; return [mix(p[0], q[0], t), y, -mix(p[1], q[1], t), from + cols[e], y, (e === 0 || e === 3 ? 0.55 : 1) * (j === 0 || j === 3 ? 0.62 : 1)]; }, dye, true);
    from += l;
  });
  // Over the door.
  cloth.grid(2, 2, (e, j) => [e ? -jamb : jamb, j ? CORNICE + 0.02 : c.t + 0.3, -FRONT, e * jamb * 2, j ? CORNICE : c.t + 0.3], new THREE.Color(DYES[0]), true);
  for (const s of [-1, 1]) joinery.grid(2, 2, (e, j) => [s * (s > 0 === !!e ? c.w / 2 : jamb), j ? c.t + 0.02 : 0, -FRONT, e * 0.17, j * 2.2, 0.8], WHITE, true);

  // The cornice, the picture rail and the panelling's rails.
  const reach = 0.42;
  const cornice = [
    { row: 3, at: [[0, CORNICE - 0.05], [0.032, CORNICE - 0.043], [0.038, CORNICE - 0.016], [0.018, CORNICE]] },
    { row: 1, at: [[0.018, CORNICE], [0.045, CORNICE + 0.03], [0.075, CORNICE + 0.085]] },
    { row: 3, tone: '#D8CDB4', at: [[0.075, CORNICE + 0.085], [0.150, CORNICE + 0.095], [0.158, CORNICE + 0.15], [0.17, CORNICE + 0.16]] },
    { row: 0, at: [[0.17, CORNICE + 0.16], [0.215, CORNICE + 0.22], [0.260, CORNICE + 0.31], [0.268, CORNICE + 0.33]] },
    { row: 3, tone: '#D8CDB4', at: [[0.268, CORNICE + 0.33], [0.29, CORNICE + 0.34], [0.29, CORNICE + 0.375], [0.05, CORNICE + 0.42]] },
  ];
  const [f0, b0, f1, b1] = SCREENS.flatMap((s) => [s - THICK, s + THICK]);
  for (const path of [
    [[L + reach, f0], [X0, f0], [X0, FRONT], [X1, FRONT], [X1, f0], [R - reach, f0]].reverse(),
    [[L + reach, b0], [X0, b0], [X0, f1], [L + reach, f1]],
    [[R - reach, f1], [X1, f1], [X1, b0], [R - reach, b0]],
    [[L + reach, b1], [X0, b1], [X0, DEEP], [X1, DEEP], [X1, b1], [R - reach, b1]],
  ]) run(gold, path, cornice);
  const short = (x) => (x === L ? L - 0.18 : x === R ? R + 0.18 : x);
  const side = (wall, pier) => half(wall, pier).map(([x, d]) => [short(x), d]);
  const bays = [[[-jamb, FRONT], ...side(X0, L).slice(0, 3)], side(X0, L).slice(3, 7), [...side(X0, L).slice(7), ...side(X1, R).slice(7).reverse()], side(X1, R).slice(3, 7).reverse(), [...side(X1, R).slice(0, 3).reverse(), [jamb, FRONT]]];
  for (const path of bays) run(gold, path, [{ row: 2, at: [[0.030, RAIL - 0.120], [0.040, RAIL - 0.100], [0.040, RAIL - 0.055], [0.030, RAIL - 0.040]] }]);
  const board = (at, shade) => ({ at, shade, per: 1 });
  for (const path of bays) run(joinery, path, [
    board([[0.030, 0.20], [0.030, RAIL - 0.120]], [0.75, 0.9]),
    board([[0.030, RAIL - 0.040], [0.070, RAIL - 0.030], [0.092, RAIL - 0.012], [0.095, RAIL + 0.006], [0.082, RAIL + 0.020], [0.0, RAIL + 0.028]], [0.5, 0.8, 1.15, 1.2, 1.0, 0.7]),
    board([[0.070, 0.0], [0.070, 0.150], [0.058, 0.168], [0.044, 0.200], [0.030, 0.206]], [0.55, 1, 1.15, 0.8, 0.5]),
  ]);
  // The panels, raised and fielded, each cut from its own part of the tree.
  const carved = [];
  const fielded = (w, h, k) => {
    const out = sheet();
    const rings = [[0, 0.030, 0.8], [0.012, 0.050, 1.25], [0.030, 0.048, 1.0], [0.045, 0.012, 0.42], [0.125, 0.034, 1.05], [0.128, 0.040, 1.2], [min(w, h) / 2 - 0.002, 0.040, 1.0]];
    const tone = 0.86 + 0.26 * hash(k * 5 + 2);
    const [du, dv, turned] = [hash(k * 3) * 7, hash(k * 7) * 7, k % 2 ? -1 : 1];
    for (let side = 0; side < 4; side += 1) {
      const [a, b] = side % 2 ? [h / 2, w / 2] : [w / 2, h / 2];
      const [co, si] = [[1, 0], [0, -1], [-1, 0], [0, 1]][side];
      out.grid(2, rings.length, (i, j) => { const [o, p, s] = rings[j]; const x = (i * 2 - 1) * (a - o); const y = b - o; const X = x * co - y * si; const Y = x * si + y * co; return [X, Y, p, turned * X + du, Y + dv, s * tone]; }, WHITE);
    }
    return out.make();
  };
  let count = 0;
  line.slice(1).forEach((q, i) => {
    const p = line[i];
    const [hx, hd, l] = heading(p, q);
    if (l < 0.6) return;
    const n = max(1, Math.round((l - 0.16) / 0.96));
    const w = (l - 0.16) / n;
    for (let k = 0; k < n; k += 1) {
      const s = 0.08 + (k + 0.5) * w;
      carved.push(put(fielded(w - 0.15, RAIL - 0.44, count), p[0] + hx * s, p[1] + hd * s, (0.20 + RAIL - 0.12) / 2, Math.atan2(hd, hx)));
      count += 1;
    }
  });

  // The arches: their faces up to the ceiling, their soffits, and a gilt moulding round each.
  const N = 22;
  const curve = Array.from({ length: N + 1 }, (_, i) => { const a = PI - (i / N) * PI; return [CX + GATE.half * cos(a), GATE.spring + GATE.rise * sin(a), a]; });
  for (const s of SCREENS) {
    for (const way of [-1, 1]) {
      const d = s + way * THICK;
      smoothed.grid(N + 1, 2, (i, j) => { const [x, y] = curve[i]; return [x, j ? tall : y, -d, x, j ? tall : y, j ? 0.55 : 0.95]; }, WHITE, way < 0);
      for (const [x0, x1] of [[X0, L], [R, X1]]) smoothed.grid(2, 2, (i, j) => [i ? x1 : x0, j ? tall : CORNICE, -d, i, j, j ? 0.55 : 0.8], WHITE, way < 0);
      for (const band of [{ row: 1, at: [[-0.02, 0.0], [0.0, 0.05], [0.03, 0.055]] }, { row: 3, tone: '#D8CDB4', at: [[0.03, 0.055], [0.05, 0.04], [0.16, 0.045], [0.18, 0.06]] }, { row: 0, at: [[0.18, 0.06], [0.23, 0.085], [0.29, 0.07], [0.30, 0.0]] }]) gold.grid(N + 1, band.at.length, (i, j) => {
        const [x, y, a] = curve[i];
        const [o, p] = band.at[j];
        const [nx, ny] = [cos(a) / GATE.half, sin(a) / GATE.rise];
        const l = hypot(nx, ny);
        return [x + (nx / l) * o, y + (ny / l) * o, -(d + way * p), (i / N) * 23, strip(band.row, j / (band.at.length - 1)), 0.75 + 0.3 * sin(((j + 0.4) / band.at.length) * PI)];
      }, new THREE.Color(band.tone ?? '#FFFFFF'), way < 0);
    }
    cast.grid(N + 1, 2, (i, j) => { const [x, y] = curve[i]; return [x, y, -(s + (j ? THICK : -THICK)), (i / N) * 8, j, 0.7]; }, WHITE, true);
  }
  for (const [d, flip] of [[FRONT, true], [DEEP, false]]) smoothed.grid(2, 2, (i, j) => [i ? X1 : X0, j ? tall : CORNICE, -d, i, j, j ? 0.6 : 1], WHITE, !flip);

  // The cove along either side, and the flat: a border, two rows of coffers and the lantern's kerb to each bay.
  const bow = Array.from({ length: 10 }, (_, i) => { const a = (i / 9) * (PI / 2); return [0.06 + (COVE.out - 0.06) * (1 - cos(a)), COVE.foot + (tall - COVE.foot) * sin(a)]; });
  const [g0, g1] = [CX - GLASS, CX + GLASS];
  const coffers = [];
  BAYS.forEach(([d0, d1], b) => {
    const [l0, l1] = LANTERNS[b];
    for (const s of [-1, 1]) {
      const wall = s < 0 ? X0 : X1;
      cast.grid(2, bow.length, (e, j) => [wall - s * bow[j][0], bow[j][1], -(e ? d1 : d0), (e * (d1 - d0)) / 1.18 + (b ? 0 : 0.35), 1 - j / 9, 0.66 + 0.34 * sin((j / 9) * PI)], WHITE, s > 0);
      const [a, z] = s < 0 ? [X0 + COVE.out, g0] : [g1, X1 - COVE.out];
      const many = Math.round((d1 - d0) / 0.95);
      for (let i = 0; i < many; i += 1) for (const j of [0, 1]) coffers.push([mix(a, z, j / 2), mix(a, z, (j + 1) / 2), mix(d0, d1, i / many), mix(d0, d1, (i + 1) / many), (i * 2 + j + b) % 5 === 1]);
    }
    for (const [a, z] of [[d0, l0], [l1, d1]]) if (z - a > 0.3) for (let i = 0; i < 6; i += 1) coffers.push([mix(g0, g1, i / 6), mix(g0, g1, (i + 1) / 6), a, z, false]);
  });
  const lens = ctx.mats.lens;
  for (const [xa, xb, da, db, lit] of coffers) {
    const [x, d, w, l] = [(xa + xb) / 2, (da + db) / 2, (xb - xa) / 2, (db - da) / 2];
    const ring = [[0, 0, 0.95], [0.080, 0, 0.95], [0.12, 0.17, 0.42]];
    for (let side = 0; side < 4; side += 1) {
      const [m, n] = side % 2 ? [l, w] : [w, l];
      const [co, si] = [[1, 0], [0, 1], [-1, 0], [0, -1]][side];
      smoothed.grid(2, ring.length, (i, j) => { const [o, up, k] = ring[j]; const u = (i * 2 - 1) * (m - o); const v = n - o; return [x + u * co - v * si, tall + up, -(d + u * si + v * co), u, v, k]; }, WHITE, false);
    }
    flats.grid(2, 2, (i, j) => [x + (i * 2 - 1) * (w - 0.12), tall + 0.17, -(d + (j * 2 - 1) * (l - 0.12)), i, j, 0.62], WHITE, true);
    if (lit) {
      pile.put(brass, new THREE.RingGeometry(0.195, 0.245, 16, 1).rotateX(PI / 2), [x, tall + 0.158, -d]);
      pile.put(lens, new THREE.CircleGeometry(0.20, 16).rotateX(PI / 2), [x, tall + 0.163, -d]);
    }
  }
  room.add(new THREE.Mesh(cloth.make(), silk));
  room.add(new THREE.Mesh(cast.make(), plaster));
  room.add(new THREE.Mesh(flats.make(), rosy));

  // The lantern: a kerb, iron ribs up to a ridge, and the night beyond every pane.
  const skies = [];
  LANTERNS.forEach(([d0, d1]) => {
    const l = d1 - d0;
    const mid = (d0 + d1) / 2;
    const top = tall + KERB;
    for (const s of [-1, 1]) {
      smoothed.grid(2, 2, (i, j) => [CX + s * GLASS, j ? top : tall, -(i ? d1 : d0), i, j, j ? 1.3 : 0.7], WHITE, s > 0);
      smoothed.grid(2, 2, (i, j) => [i ? g1 : g0, j ? top : tall, -(s < 0 ? d0 : d1), i, j, j ? 1.3 : 0.7], WHITE, s > 0);
      pile.put(iron, new THREE.BoxGeometry(0.09, 0.09, l), [CX + s * GLASS, top, -mid]);
      pile.put(iron, new THREE.BoxGeometry(GLASS * 2, 0.09, 0.09), [CX, top, -(mid + (s * l) / 2)]);
      for (const f of [0.36, 0.70]) pile.put(iron, new THREE.BoxGeometry(0.035, 0.045, l), [CX + s * GLASS * (1 - f), top + RIDGE * f, -mid]);
      const slope = new THREE.PlaneGeometry(hypot(GLASS, RIDGE), l).rotateX(PI / 2).rotateZ(-s * Math.atan2(RIDGE, GLASS)).translate(CX + (s * GLASS) / 2, top + RIDGE / 2 + 0.05, -mid);
      skies.push(slope.toNonIndexed());
      const gable = new THREE.BufferGeometry();
      gable.setAttribute('position', new THREE.Float32BufferAttribute([g0, top, 0, g1, top, 0, CX, top + RIDGE, 0].map((v, i) => (i % 3 === 2 ? -(mid + (s * l) / 2) : v)), 3));
      gable.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      gable.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
      skies.push(gable);
    }
    pile.put(iron, new THREE.BoxGeometry(0.07, 0.10, l), [CX, top + RIDGE, -mid]);
    const n = Math.round(l / 1.05);
    for (let k = 0; k <= n; k += 1) for (const s of [-1, 1]) pile.put(iron, new THREE.BoxGeometry(hypot(GLASS, RIDGE), k % n ? 0.055 : 0.08, k % n ? 0.03 : 0.05), [CX + (s * GLASS) / 2, top + RIDGE / 2, -(d0 + (k * l) / n)], [0, 0, -s * Math.atan2(RIDGE, GLASS)]);
    // A tie across each, with a ring at its middle.
    for (let k = 1; k < n; k += 1) pile.put(iron, new THREE.BoxGeometry(GLASS * 2, 0.02, 0.02), [CX, top + 0.05, -(d0 + (k * l) / n)]);
  });
  const sky = nightSky(skies);
  room.add(sky);
  room.add(new THREE.Mesh(smoothed.make(), bare));

  // The gilt: every frame, the lantern's surrounds, each picture's shade on the silk behind it.
  const gilded = [gold.make()];
  const shade1 = soft();
  for (const p of hung) {
    gilded.push(put(frame(p.w, p.h, p.frame, !plain), p.at[0] + p.face[0] * 0.004, -(p.at[2] + p.face[2] * 0.004), p.y, p.turn));
    const [w, h] = [p.w + p.edge * 2 + 0.34, p.h + p.edge * 2 + 0.40];
    pile.put(shade1, new THREE.PlaneGeometry(w, h), [p.at[0] + p.face[0] * 0.005, p.y - 0.10, p.at[2] + p.face[2] * 0.005], [0, p.turn, 0]);
  }
  for (const [d0, d1] of LANTERNS) gilded.push(frame(GLASS * 2, d1 - d0, 'plain').rotateX(PI / 2).translate(CX, tall, -(d0 + d1) / 2));
  // High on either end wall a seal of the ship's builders, in a wreath.
  for (const [d, turn] of [[FRONT, PI], [DEEP, 0]]) {
    const seal = sheet();
    for (const [r0, r1, p0, p1, r] of [[0.46, 0.56, 0.05, 0.02, 0], [0.38, 0.46, 0.03, 0.055, 0], [0.32, 0.38, 0.045, 0.03, 1], [0.0, 0.32, 0.02, 0.02, 3]]) seal.grid(29, 2, (i, j) => { const a = (i / 28) * TAU; const q = j ? r1 : r0; return [cos(a) * q, sin(a) * q, j ? p1 : p0, i / 5, strip(r, j ? 0.95 : 0.05), r === 3 ? 0.35 : 1]; }, new THREE.Color('#FFF0D0'), false);
    for (const [x, y, q] of [[0, 0, 0.27], [0.11, 0.07, 0.10], [-0.10, 0.12, 0.075], [-0.08, -0.12, 0.12], [0.13, -0.13, 0.055]]) seal.grid(21, 2, (i, j) => { const a = (i / 20) * TAU; const o = q + (j - 0.5) * 0.024; return [x + cos(a) * o, y + sin(a) * o, 0.035, i / 5, strip(3, 0.5), 1.15]; }, new THREE.Color('#FFF0D0'), false);
    gilded.push(put(seal.make(), CX, d + (turn ? 0.02 : -0.02), 6.55, turn));
  }

  // The door's case: fluted jambs, a frieze, a shelf on scrolls, all walnut, a bead of gilt round the way out.
  {
    const [w, t] = [c.w / 2, c.t];
    const box = (x, y, bw, bh, proud, k = 1) => { const g = new THREE.BoxGeometry(bw, bh, proud); const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(k), 3)); for (let i = 0; i < n; i += 1) g.attributes.uv.setXY(i, g.attributes.position.getX(i) + x, g.attributes.position.getY(i) + y); carved.push(g.translate(x, y, -FRONT - proud / 2)); };
    for (const s of [-1, 1]) {
      box(s * (w + 0.13), t / 2, 0.24, t, 0.05);
      for (let k = 0; k < 4; k += 1) box(s * (w + 0.055 + k * 0.05), t / 2 + 0.06, 0.026, t - 0.42, 0.068, 1.15);
      box(s * (w + 0.13), 0.15, 0.27, 0.30, 0.085);
      box(s * (w + 0.13), t + 0.13, 0.27, 0.26, 0.09);
      box(s * (w + 0.13), t + 0.36, 0.15, 0.20, 0.17, 1.1);
    }
    box(0, t + 0.13, c.w, 0.22, 0.055, 0.8);
    box(0, t + 0.35, c.w + 0.52, 0.20, 0.06, 0.9);
    box(0, t + 0.49, c.w + 0.74, 0.05, 0.20, 1.1);
    box(0, t + 0.54, c.w + 0.86, 0.05, 0.26, 1.2);
    gilded.push(put(frame(c.w - 0.02, c.t * 2, 'plain', false).scale(0.55, 0.5, 0.8).scale(1 / 0.55, 2, 1), 0, FRONT + 0.05, 0, PI));
    // A lamp of the ship's in the frieze, and the throat's lining.
    pile.put(brass, new THREE.TorusGeometry(0.075, 0.014, 6, 24), [0, t + 0.35, -FRONT - 0.062]);
    pile.put(lens, new THREE.CircleGeometry(0.072, 22).rotateY(PI), [0, t + 0.35, -FRONT - 0.064]);
    for (const s of [-1, 1]) joinery.grid(2, 2, (i, j) => [s * w, j * t, -(i ? FRONT : 0), i * FRONT, j * t, i ? 0.8 : 0.5], WHITE, s < 0);
    joinery.grid(2, 2, (i, j) => [(i * 2 - 1) * w, t, -(j ? FRONT : 0), i, j, 0.6], WHITE, false);
  }
  joined(room, [joinery.make(), ...carved], wood);
  joined(room, gilded, gilt);

  // The pictures, primed now and painted when there is time.
  const covered = [];                                 // shown two a frame as the door opens, so that no frame has them all to load
  const easel = (w, h, scale, ground, paint, rank = 2) => {
    const texture = canvasTex(Math.round(w * scale), Math.round(h * scale), (pen, W, H) => {
      if (!ground) return;
      pen.fillStyle = ground;
      pen.fillRect(0, 0, W, H);
    });
    later(() => {
      const pen = texture.image.getContext('2d');
      pen.save();
      pen.scale(scale, scale);
      paint(pen, w, h);
      pen.restore();
      texture.needsUpdate = true;
    }, rank);
    return texture;
  };
  // Each painted, its small copy goes on the floor's sheet.
  const copied = (i, textures, rank) => later(() => {
    const pen = small.image.getContext('2d');
    for (const [t, crop] of textures) pen.drawImage(t.image, ...(crop ?? [0, 0, t.image.width, t.image.height]), (i % ACROSS) * CELL[0], Math.floor(i / ACROSS) * CELL[1], ...CELL);
    small.needsUpdate = true;
  }, rank);
  const ridges = plain ? null : pressed(384, 384, bristles, 1.5, later)[1];
  const painted = new Map();
  hung.forEach((p, i) => {
    const leaf = p.id.startsWith('dreams') ? Number(p.id.slice(6)) : -1;
    const id = leaf < 0 ? p.id : 'dreams';
    const rank = ['gallifrey', 'portrait', 'circles', 'sunflowers', 'burst', 'dreams'].includes(id) ? 1 : 2;
    let material = painted.get(id);
    if (!material) {
      const picture = PICTURES[id];
      if (picture) {
        const scale = { sunset: 0.95, storm: 1, burst: 1, lilies: 0.92, portrait: 0.92, dreams: 0.72 }[id] ?? 0.8;
        material = std('#FFFFFF', { flat: false, rough: { gold: 0.3, winter: 0.6, dots: 0.6, wave: 0.7, dreams: 0.9, lilies: 0.55 }[id] ?? 0.36, metal: id === 'gold' ? 0.35 : 0, emissive: '#FFFFFF', ei: 0.08 });
        material.map = easel(...picture.px, scale, picture.ground, picture.paint, rank);
        material.emissiveMap = material.map;
        if (ridges && id !== 'wave' && id !== 'dreams') {
          material.normalMap = again(ridges, p.w / 0.62, p.h / 0.62);
          material.normalScale.setScalar(0.5);
        }
        light(material, { paint: !plain });
      } else material = depths((m) => light(m, { deep: true }), easel, [p.w, p.h], ridges && again(ridges, p.w / 0.7, p.h / 0.7));
      painted.set(id, material);
    }
    const own = material.userData.layers ?? [material.map];
    const crop = leaf < 0 ? null : [(leaf % 2) * 0.5, leaf < 2 ? 0 : 0.5, 0.5, 0.5].map((v, k) => v * (k % 2 ? material.map.image.height : material.map.image.width));
    copied(i, own.map((t) => [t, crop]), rank);
    const face = p.frame === 'round' ? new THREE.CircleGeometry(p.w / 2 + 0.003, 40) : new THREE.PlaneGeometry(p.w + 0.006, p.h + 0.006);
    if (leaf >= 0) { const uv = face.attributes.uv; for (let k = 0; k < uv.count; k += 1) uv.setXY(k, ((leaf % 2) + uv.getX(k)) / 2, ((leaf < 2 ? 1 : 0) + uv.getY(k)) / 2); }
    const canvas = new THREE.Mesh(face, material);
    canvas.position.set(p.at[0] + p.face[0] * 0.020, p.y, p.at[2] + p.face[2] * 0.020);
    canvas.rotation.y = p.turn;
    canvas.name = 'picture-' + p.id;
    canvas.visible = false;
    covered.push(canvas);
    room.add(canvas);
  });

  // Each picture's light: brass arms out over the frame, a trough across them, its lit slot; and a plate under the picture.
  for (const { p, arm } of lamps) {
    const y = p.y + p.h / 2 + p.edge;
    const l = min(2.4, p.w * 0.66);
    const r = l > 1.4 ? 0.050 : 0.036;
    const to = (x, up, out) => [p.at[0] + p.along[0] * x + p.face[0] * out, up, p.at[2] + p.along[2] * x + p.face[2] * out];
    const flat = [0, p.turn, 0];
    pile.put(brass, new THREE.CylinderGeometry(r, r, l, 9, 1, true, -PI * 0.42, PI * 1.32).rotateZ(PI / 2), to(0, y + 0.105, arm - 0.10), flat);
    for (const s of [-1, 1]) pile.put(brass, new THREE.CircleGeometry(r, 9).rotateY((s * PI) / 2), to((s * l) / 2, y + 0.105, arm - 0.10), flat);
    pile.put(glowing, new THREE.CylinderGeometry(r * 0.38, r * 0.38, l * 0.95, 4, 1, true).rotateZ(PI / 2), to(0, y + 0.092, arm - 0.108), flat);
    for (const s of l > 0.9 ? [-0.30, 0.30] : [0]) {
      const bent = new THREE.CatmullRomCurve3([[s * l, y - 0.02, 0.03], [s * l, y + 0.10, 0.07], [s * l, y + 0.20, arm * 0.45], [s * l, y + 0.13, arm - 0.10]].map((q) => V(to(...q))));
      pile.put(brass, new THREE.TubeGeometry(bent, 5, 0.0085, 3), [0, 0, 0]);
    }
    if (!p.id.startsWith('dreams') && p.id !== 'canal') pile.put(plate, new THREE.PlaneGeometry(0.19, 0.060), to(0, p.y - p.h / 2 - p.edge - 0.10 - (FRAMES[p.frame].swell ? 0.07 : 0), 0.010), flat);
  }

  coralled(room, ctx, light, under, brass);

  // The settee under the first lantern, round, deep-buttoned, its back a cone with a walnut cap; a bag of sweets left on it.
  {
    const { x, d } = SETTEE;
    const buttons = (u, v, across, rows) => { let least = 9; const c0 = u * across; const r0 = v * rows; for (let r = Math.floor(r0) - 1; r <= r0 + 2; r += 1) for (let k = Math.floor(c0) - 1; k <= c0 + 2; k += 1) least = min(least, hypot((c0 - k - (r % 2 ? 0.5 : 0)) * 1.05, r0 - r)); return least; };
    const turned = (profile, across, rows, deep, many, steps) => {
      const out = sheet();
      const at = (t) => { const s = t * (profile.length - 1); const i = min(profile.length - 2, Math.floor(s)); return [0, 1].map((k) => mix(profile[i][k], profile[i + 1][k], s - i)); };
      out.grid(many + 1, steps + 1, (i, j) => {
        const [u, t] = [i / many, j / steps];
        const near = buttons(u, t, across, rows);
        const dip = deep * Math.exp(-near * near * 7);
        const [[r, y], [r1, y1], [r2, y2]] = [at(t), at(max(0, t - 0.03)), at(min(1, t + 0.03))];
        const l = hypot(r2 - r1, y2 - y1) || 1;
        const [nr, ny] = [(y2 - y1) / l, -(r2 - r1) / l];
        const a = u * TAU;
        const R0 = r - nr * dip + nr * deep * 0.5;
        return [sin(a) * R0, y - ny * dip + ny * deep * 0.5, cos(a) * R0, u, t, clamp(0.28 + 0.95 * smooth(0.0, 0.62, near), 0, 1.1)];
      }, WHITE, true);
      return out.make();
    };
    const soft1 = [
      turned([[0.90, 0.20], [0.935, 0.26], [0.945, 0.34], [0.93, 0.41], [0.89, 0.455], [0.80, 0.475], [0.66, 0.475], [0.52, 0.46], [0.42, 0.44]], 18, 5, 0.034, 56, 11),
      turned([[0.415, 0.42], [0.405, 0.50], [0.385, 0.62], [0.36, 0.76], [0.335, 0.88], [0.325, 0.96], [0.30, 1.01], [0.24, 1.03]], 12, 5, 0.034, 40, 10),
    ];
    for (const g of soft1) put(g, x, d);
    joined(room, soft1, velvet);
    pile.put(polished, lathe([[0.74, 0.07], [0.86, 0.07], [0.90, 0.08], [0.915, 0.12], [0.90, 0.16], [0.905, 0.20], [0.88, 0.21]], 40), [x, 0, -d]);
    pile.put(polished, lathe([[0.25, 1.02], [0.275, 1.035], [0.275, 1.055], [0.23, 1.075], [0.10, 1.085], [0.085, 1.10], [0.095, 1.12], [0.07, 1.15], [0.03, 1.16], [0.036, 1.18], [0.03, 1.205], [0, 1.215]], 20), [x, 0, -d]);
    for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU + 0.3; pile.put(brass, lathe([[0.024, 0], [0.038, 0.035], [0.028, 0.08]], 7), [x + sin(a) * 0.80, 0, -d + cos(a) * 0.80]); }
    for (let k = 0; k < 30; k += 1) { const a = (k / 30) * TAU; pile.put(brass, new THREE.ConeGeometry(0.011, 0.010, 4, 1, true).rotateX(PI / 2), [x + sin(a) * 0.918, 0.205, -d + cos(a) * 0.918], [0, a, 0]); }
    under.put(x, -d, 2.7, 2.7);
    under.put(x, -d, 2.1, 2.1);
    // The bag, its mouth open, and what has rolled out of it.
    const paper = light(std('#F0EADA', { rough: 0.9, flat: false, side: THREE.DoubleSide, emissive: '#2A2620' }));
    const bag = new THREE.CylinderGeometry(0.052, 0.048, 0.125, 16, 5, true);
    const q = bag.attributes.position;
    for (let i = 0; i < q.count; i += 1) { const t = q.getY(i) / 0.125 + 0.5; const a = Math.atan2(q.getX(i), q.getZ(i)); const k = 1 + 0.12 * sin(a * 7 + t * 5) + 0.10 * sin(a * 3 + 1) * t; q.setXYZ(i, q.getX(i) * k, q.getY(i) + (t > 0.9 ? 0.012 * sin(a * 9) : 0), q.getZ(i) * k); }
    bag.computeVertexNormals();
    const [bx, bz] = [x - 0.42, -d + 0.54];
    pile.put(paper, bag, [bx, 0.552, bz], [0.12, 0.4, 0.10]);
    ['#C82A2A', '#E8A020', '#3A8A3A', '#7A2A8A', '#D8501E', '#E8C83A', '#C82A5A', '#3A8A3A', '#E8A020', '#C82A2A'].forEach((tint, k) => {
      const sweet = light(std(tint, { rough: 0.25, flat: false, emissive: tint, ei: 0.05 }));
      const [sx, sz] = k < 5 ? [bx + (hash(k * 3) - 0.5) * 0.045, bz + (hash(k * 7) - 0.5) * 0.045] : [bx + 0.06 + hash(k * 5) * 0.14, bz + (hash(k * 3) - 0.35) * 0.16];
      const y = k < 5 ? 0.600 : 0.500;
      pile.put(sweet, new THREE.SphereGeometry(0.0110, 6, 3).scale(1, 0.8, 1.4), [sx, y, sz], [0, k * 1.3, 0]);
      pile.put(sweet, new THREE.SphereGeometry(0.0080, 5, 3), [sx + 0.013 * sin(k * 1.3), y + 0.002, sz + 0.013 * cos(k * 1.3)]);
    });
  }

  // The bench before the great picture, and left on it the catalogue, open, and somebody's spectacles, one eye red and one blue.
  {
    const { x, d } = BENCH;
    const [hx, hz, top] = [0.92, 0.26, 0.47];
    const pad = sheet();
    pad.grid(37, 9, (i, j) => {
      const [u, v] = [sin(((i / 36) * 2 - 1) * PI * 0.5) * 0.35 + ((i / 36) * 2 - 1) * 0.65, sin(((j / 8) * 2 - 1) * PI * 0.5)];
      const [cu, cv] = [(u * 0.5 + 0.5) * 11, (v * 0.5 + 0.5) * 3];
      let near = 9;
      for (let r = 0; r <= 3; r += 1) for (let k = -1; k <= 12; k += 1) near = min(near, hypot(cu - k - (r % 2 ? 0.5 : 0), cv - r));
      const y = 0.095 * (1 - abs(u) ** 14) ** 0.5 * (1 - abs(v) ** 5) ** 0.5 - 0.030 * Math.exp(-near * near * 7);
      return [u * hx, max(0, y), -v * hz, u, v, clamp(0.28 + 0.95 * smooth(0, 0.62, near), 0, 1.1)];
    }, WHITE, true);
    joined(room, [put(pad.make(), x, d, top - 0.012)], velvet);
    const z = -d;
    for (const s of [-1, 1]) {
      pile.put(polished, new THREE.BoxGeometry(hx * 2, 0.085, 0.026), [x, top - 0.050, z + s * (hz - 0.006)]);
      pile.put(polished, new THREE.BoxGeometry(0.026, 0.085, hz * 2), [x + s * (hx - 0.006), top - 0.050, z]);
      for (let k = 0; k < 14; k += 1) pile.put(brass, new THREE.ConeGeometry(0.0115, 0.010, 4, 1, true).rotateX((s * PI) / 2), [x - hx + 0.04 + k * ((hx * 2 - 0.08) / 13), top - 0.016, z + s * (hz + 0.011)]);
      for (const l of [-0.84, 0.84]) {
        pile.put(polished, lathe([[0.015, 0], [0.018, 0.02], [0.012, 0.045], [0.028, 0.27], [0.017, 0.30], [0.032, 0.325], [0.017, 0.35], [0.030, 0.365], [0.030, 0.40]], 7), [x + l, 0, z + s * (hz - 0.05)]);
        under.put(x + l, z + s * (hz - 0.05), 0.18, 0.18);
      }
    }
    under.put(x, z, 2.4, 0.95);
    const paper = surface(pressed(256, 176, leaves, 0, later, '#E6DABC'), { rough: 0.8 });
    const [px, pz, py] = [x - 0.42, z + 0.02, top + 0.072];
    for (const s of [-1, 1]) {
      const leafs = new THREE.PlaneGeometry(0.15, 0.21, 6, 1).rotateX(-PI / 2);
      const lp = leafs.attributes.position;
      for (let i = 0; i < lp.count; i += 1) { const t = (lp.getX(i) * s) / 0.15 + 0.5; lp.setY(i, 0.018 * sin(min(1, t * 1.25) * PI * 0.8) + 0.004); leafs.attributes.uv.setX(i, 0.5 + s * t * 0.5); }
      leafs.computeVertexNormals();
      pile.put(paper, leafs, [px + s * 0.075 * cos(0.3), py + 0.010, pz - s * 0.075 * sin(0.3)], [0, 0.3, 0]);
    }
    pile.put(dark, new THREE.BoxGeometry(0.33, 0.010, 0.23), [px, py + 0.006, pz], [0, 0.3, 0]);
    // The spectacles, of card, lying on their backs with their arms out.
    const card = light(std('#E8E8E4', { rough: 0.7, flat: false }));
    const lie = new THREE.Matrix4().makeRotationY(-0.5).multiply(new THREE.Matrix4().makeRotationX(-1.42)).setPosition(x + 0.40, top + 0.088, z + 0.04);
    const laid1 = (material, geometry, px1, py1, pz1) => pile.put(material, geometry.translate(px1, py1, pz1).applyMatrix4(lie), [0, 0, 0]);
    for (const [s, tint] of [[-1, '#D8202A'], [1, '#1E9AD8']]) {
      laid1(light(std(tint, { rough: 0.2, flat: false, emissive: tint, ei: 0.16, side: THREE.DoubleSide })), new THREE.PlaneGeometry(0.052, 0.036), s * 0.038, 0, 0);
      for (const [q, y, w, h] of [[0.038, 0.022, 0.078, 0.010], [0.038, -0.022, 0.078, 0.010], [0.070, 0, 0.012, 0.050], [0.006, 0.006, 0.012, 0.036]]) laid1(card, new THREE.BoxGeometry(w, h, 0.003), s * q, y, 0);
      laid1(card, new THREE.BoxGeometry(0.014, 0.120, 0.003).rotateZ(s * 0.18), s * 0.090, -0.070, 0.002);
    }
  }

  // A rope before the great picture, plum velvet on brass posts, no two swags alike.
  const cord = light(std('#5A1430', { rough: 0.8, flat: false, emissive: '#0A0105' }), { pile: true });
  for (const x of ROPE.x) {
    pile.put(brass, lathe([[0.152, 0], [0.152, 0.014], [0.065, 0.044], [0.021, 0.075], [0.020, 0.84], [0.034, 0.864], [0.021, 0.888], [0.042, 0.955], [0.030, 1.0], [0, 1.015]], 14), [x, 0, -ROPE.d]);
    under.put(x, -ROPE.d, 0.5, 0.5);
  }
  for (let k = 0; k < ROPE.x.length - 1; k += 1) {
    const [a, b] = [ROPE.x[k] + 0.030, ROPE.x[k + 1] - 0.030];
    const sag = 0.24 + 0.07 * hash(k * 5 + 2);
    const points = Array.from({ length: 11 }, (_, i) => { const t = i / 10; return [mix(a, b, t), 0.910 - sag * (Math.cosh(1) - Math.cosh(t * 2 - 1)) / (Math.cosh(1) - 1), -ROPE.d + 0.014 * sin(t * 5 + k)]; });
    pile.put(cord, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(p))), 12, 0.021, 6), [0, 0, 0]);
    for (const i of [0, 10]) pile.put(brass, new THREE.CylinderGeometry(0.025, 0.025, 0.05, 7, 1, true), points[i], [0, 0, i ? -0.9 : 0.9]);
  }

  // The plinths: a turned one under each bust, a broad drum under the statue.
  const column = [[0.21, 0], [0.21, 0.07], [0.195, 0.085], [0.20, 0.11], [0.142, 0.165], [0.136, 0.20], [0.124, 0.80], [0.152, 0.855], [0.152, 0.875], [0.19, 0.92], [0.19, 0.97], [0, 0.97]];
  for (const [x, d] of STANDS) {
    pile.put(marble, lathe(column, 22), [x, 0, -d]);
    pile.put(brass, new THREE.TorusGeometry(0.133, 0.009, 4, 20).rotateX(PI / 2), [x, 0.828, -d]);
    under.put(x, -d, 0.95, 0.95);
    under.put(x, -d, 0.60, 0.60);
  }
  pile.put(marble, lathe([[0.60, 0], [0.60, 0.10], [0.575, 0.12], [0.58, 0.15], [0.535, 0.19], [0.50, 0.215], [0.495, 0.25], [0.475, 0.80], [0.485, 0.83], [0.52, 0.85], [0.52, 0.875], [0.555, 0.91], [0.565, 0.925], [0.565, STATUE.y - 0.006], [0.559, STATUE.y]], 36), [STATUE.x, 0, -STATUE.d]);
  // Its top is one slab, the veins running straight across it.
  const slab = new THREE.CircleGeometry(0.559, 36).rotateX(-PI / 2);
  const across = slab.attributes.position;
  for (let i = 0; i < across.count; i += 1) slab.attributes.uv.setXY(i, 0.5 + across.getX(i) * 0.8, 0.5 + across.getZ(i) * 0.8);
  pile.put(marble, slab, [STATUE.x, STATUE.y, -STATUE.d]);
  // The dark it stands in, close about the hem.
  const foot = basic('#FFFFFF', { opacity: 1, depthWrite: false });
  foot.map = canvasTex(128, 128, (pen, w, h) => { const g = pen.createRadialGradient(w / 2, h / 2, w * 0.24, w / 2, h / 2, w * 0.49); g.addColorStop(0, 'rgba(3,5,4,0.86)'); g.addColorStop(0.35, 'rgba(3,5,4,0.45)'); g.addColorStop(1, 'rgba(3,5,4,0)'); pen.clearRect(0, 0, w, h); pen.fillStyle = g; pen.fillRect(0, 0, w, h); });
  const dim = new THREE.Mesh(new THREE.CircleGeometry(0.556, 36).rotateX(-PI / 2), foot);
  dim.position.set(STATUE.x, STATUE.y + 0.003, -STATUE.d);
  room.add(dim);
  pile.put(brass, new THREE.TorusGeometry(0.490, 0.012, 4, 36).rotateX(PI / 2), [STATUE.x, 0.232, -STATUE.d]);
  under.put(STATUE.x, -STATUE.d, 2.0, 2.0);
  under.put(STATUE.x, -STATUE.d, 1.5, 1.5);

  // Behind the second arch on the left somebody has been at work: a canvas half done on its easel,
  // and others stood with their faces to the wall, one of them written on.
  {
    const [x, d] = EASEL;
    const at = new THREE.Matrix4().makeRotationY(2.15).setPosition(x, 0, -d);
    const stand = heap(room);
    const place = (material, geometry) => stand.put(material, geometry.applyMatrix4(at), [0, 0, 0]);
    const bar = (a, b, w, t = w) => { const [p, q] = [V(a), V(b)]; const l = p.distanceTo(q); const g = new THREE.BoxGeometry(w, l, t); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize())); return g.translate(...p.add(q).multiplyScalar(0.5).toArray()); };
    const pine = light(std('#8A6238', { rough: 0.7, flat: false }));
    for (const s of [-1, 1]) place(pine, bar([s * 0.36, 0, 0.22], [s * 0.05, 1.95, -0.10], 0.045, 0.028));
    place(pine, bar([0, 0, -0.62], [0, 1.80, -0.12], 0.045, 0.028));
    place(pine, bar([-0.42, 0.72, 0.135], [0.42, 0.72, 0.135], 0.05, 0.08));
    place(pine, bar([-0.24, 1.35, 0.0], [0.24, 1.35, 0.0], 0.04, 0.028));
    const unfinished = pressed(256, 320, unpainted, 0, later, '#DCD0B4')[0];
    const board1 = surface([unfinished, null], { rough: 0.8 });
    const lean = 0.165;
    place(board1, new THREE.PlaneGeometry(0.72, 0.90).translate(0, 0.45, 0.012).rotateX(-lean).translate(0, 0.75, 0.155));
    place(pine, new THREE.BoxGeometry(0.72, 0.90, 0.022).translate(0, 0.45, 0).rotateX(-lean).translate(0, 0.75, 0.155));
    const rag = light(std('#8A8478', { rough: 0.95, flat: false, side: THREE.DoubleSide }));
    const cloth1 = new THREE.PlaneGeometry(0.20, 0.34, 8, 6);
    const cp = cloth1.attributes.position;
    for (let i = 0; i < cp.count; i += 1) cp.setZ(i, 0.022 * sin(cp.getX(i) * 60 + cp.getY(i) * 5) + 0.01);
    cloth1.computeVertexNormals();
    place(rag, cloth1.translate(0.30, 0.57, 0.185));
    // His palette on the ledge, the brushes in a jar on a stool.
    const daubs = [['#D8501E', 0], ['#F0C030', 1], ['#1E4A9A', 2], ['#E8E4DA', 3], ['#7A1A1E', 4], ['#2E6A3A', 5]];
    const plate = new THREE.CylinderGeometry(0.13, 0.13, 0.008, 28).scale(1.35, 1, 1);
    place(pine, plate.rotateY(0.3).translate(-0.62, 0.508, 0.30));
    for (const [tint, k] of daubs) place(light(std(tint, { rough: 0.3, flat: false })), new THREE.SphereGeometry(0.017, 9, 5).scale(1.2, 0.5, 1).translate(-0.62 + cos(k * 0.62 + 0.4) * 0.12, 0.514, 0.30 - sin(k * 0.62 + 0.4) * 0.085));
    place(polished, lathe([[0, 0.47], [0.20, 0.47], [0.205, 0.485], [0.20, 0.503], [0, 0.505]], 26).translate(-0.62, 0, 0.30));
    for (let k = 0; k < 3; k += 1) { const a = k * 2.09 + 0.4; place(polished, bar([-0.62 + cos(a) * 0.19, 0, 0.30 + sin(a) * 0.19], [-0.62 + cos(a) * 0.12, 0.47, 0.30 + sin(a) * 0.12], 0.030)); }
    place(brass, lathe([[0, 0.505], [0.036, 0.505], [0.038, 0.60], [0.034, 0.602], [0.032, 0.52]], 18).translate(-0.70, 0, 0.40));
    for (let k = 0; k < 6; k += 1) { const a = k * 1.05; const top = [-0.70 + cos(a) * 0.05, 0.74 + 0.05 * hash(k), 0.40 + sin(a) * 0.05]; place(pine, bar([-0.70 + cos(a) * 0.01, 0.53, 0.40 + sin(a) * 0.01], top, 0.007)); place(dark, new THREE.SphereGeometry(0.0095, 7, 5).scale(1, 2.0, 1).translate(...top)); }
    stand.done();
    under.put(x, -d, 1.5, 1.5);
    // The stacked canvases, on the pier's back.
    const raw = surface([pressed(320, 256, stretched, 0, later, '#A8946E')[0], null], { rough: 0.95 });
    const plainBack = surface([pressed(256, 256, (pen, w, h) => stretched(pen, w, h, false), 0, later, '#A8946E')[0], null], { rough: 0.95 });
    [[-4.02, 0.98, 1.24, 0.20, plainBack], [-3.86, 0.80, 0.92, 0.27, plainBack], [-3.72, 0.94, 0.75, 0.35, raw]].forEach(([cx, w, h, out, face], k) => {
      const tip = -Math.atan2(out - 0.04 - k * 0.03, h);
      const g = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0.012).rotateX(tip);
      const b = new THREE.BoxGeometry(w, h, 0.022).translate(0, h / 2, 0).rotateX(tip);
      pile.put(face, g.rotateY(PI), [cx, 0.004, -(BAYS[2][0] + 0.09 + out)]);
      pile.put(pine, b.rotateY(PI), [cx, 0.004, -(BAYS[2][0] + 0.09 + out)]);
    });
    under.put(-3.86, -(BAYS[2][0] + 0.32), 1.6, 0.7);
  }

  // Under glass (art-cases.js): the eggs' own case where the bay opens on the left; the maker's model on the
  // right-hand plinth, and on the other the soldier's bell, his head to come.
  const beat = { value: 0 };
  eggs(room, [VITRINE.x, 0, -VITRINE.d], VITRINE.turn, beat);
  under.put(VITRINE.x, -VITRINE.d, 2.3, 1.3, VITRINE.turn);
  under.put(VITRINE.x, -VITRINE.d, 1.7, 0.8, VITRINE.turn);
  {
    const made = model();
    belled(room, [STANDS[1][0], 0.968, -STANDS[1][1]], -0.35, beat, { name: 'art-model', words: 'MAKER’S MODEL', small: 'NOT TO BE WOUND', r: 0.17, tall: 0.5, light: '#FFD8A8', cloth: '#1A0C2A', throws: 1.5 }, (s) => s.in([0, 0.064, 0], [0, -0.25, 0], () => {
      for (const g of made.body) s.put({ color: '#C08A3E', rough: 0.24, metal: 0.9, kind: 2 }, g);
      for (const g of made.gold) s.put('gold', g);
      for (const g of made.dark) s.put({ color: '#15110F', rough: 0.35 }, g);
      s.put({ color: '#5CC0FF', glow: 2.6 }, new THREE.SphereGeometry(0.0085, 12, 8), [0, 0.3565, 0.1325]);
      for (const e of [-1, 1]) s.put({ color: '#FFE6B0', glow: 1.8 }, new THREE.SphereGeometry(0.0085, 10, 8), [e * 0.0535, 0.376, 0]);
      s.lamp([0, 0.36, 0.165], '#58B4FF', 1.5, 0.25);
    }));
  }
  const SOLDIER = { name: 'art-soldier-bell', words: 'SOLDIER', small: 'HE HAD A NAME', r: 0.24, tall: 0.7, light: '#8CC4FF', cloth: '#0A1420', throws: 2.0 };
  belled(room, [STANDS[0][0], 0.968, -STANDS[0][1]], 0.45, beat, SOLDIER, () => {});

  // The sculpture, carved a piece at a time when there is time for it.
  const stone = light(weathered(std('#FFFFFF', { rough: 0.97, flat: false, side: THREE.DoubleSide }), plain), { cast: true });
  let faltering = 0;                                  // how much longer the lamps fail, in seconds
  const figure = weeper({ room, at: STATUE, stone, later, night, plain, falter: () => { faltering = FALTER; } });
  later(() => {
    const made = soldier(0.86);
    const s = showcase(room, { name: 'art-soldier', at: [STANDS[0][0], 1.026, -STANDS[0][1]], turn: 0.5, sky: '#4A5068', bounce: '#241C1C', power: 1.5, fill: 0.05, key: [-0.9, 2.0, 1.6], time: beat });
    for (const g of made.bronze) s.put({ color: '#B4BAC4', rough: 0.25, metal: 0.95, kind: 2 }, g);
    s.put({ color: '#A8DCFF', glow: 1.5 }, made.lamp);
    for (const g of made.pits) s.put({ color: '#050608', rough: 0.2 }, g);
    for (const [x, y, z, power] of [[-0.26, 0.34, -0.2, 5], [0.28, 0.46, -0.18, 5], [0.06, 0.02, 0.24, 1.0]]) s.lamp([x, y, z], z > 0 ? '#FFE8D0' : '#7CBCFF', power, 0.55);
    s.done();
  }, 1);
  under.done();
  pile.done();

  // Dust in the moonlight.
  let motes = null;
  if (!plain) {
    const many = 170;
    motes = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: '#C8D6FF', size: 0.013, map: canvasTex(16, 16, (pen) => bloom(pen, 8, 8, 8, [255, 255, 255], 1)), transparent: true, opacity: 0.5, depthWrite: false }));
    motes.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(many * 3), 3));
    motes.userData.home = Array.from({ length: many }, (_, k) => { const y = hash(k * 5.3) * 5; const b = k % 2 ? 9.9 : 4.4; return [CX - 1.0 + (hash(k * 3.1) - 0.5) * 4.6, y, -(b + (hash(k * 7.7) - 0.5) * 3.8), hash(k * 2.3) * TAU]; });
    motes.frustumCulled = false;
    room.add(motes);
  }

  // The painting and the carving are done a piece at a time while the browser has nothing else to
  // do, and whatever is left when the door opens is done then, a little each frame.
  const work = (ms) => { const until = globalThis.performance.now() + ms; do studio.shift()?.(); while (studio.length && globalThis.performance.now() < until); };
  if (typeof globalThis.requestIdleCallback === 'function') {
    const next = (free) => {
      work(Math.max(4, free.timeRemaining() - 20));
      if (studio.length) globalThis.requestIdleCallback(next, { timeout: 500 });
    };
    globalThis.requestIdleCallback(next, { timeout: 500 });
  } else work(Infinity);

  // Who walks here, in the waxed floor. (What hangs is hung too high to show an eye itself.)
  {
    let floor = null;
    room.traverse((o) => { if (o.isMesh && o.material === oak) floor ??= o; });
    if (floor) shine(floor, { normal: [0, 1, 0], at: [ctx.c.at[0], LEVEL + FLOOR_UP, ctx.c.at[1]], strong: 0.64, edge: 0.75, soft: 0.02, broken: 0.43, grain: 0.08, run: ctx.c.in, reach: 3 });
  }

  const here = new THREE.Vector3();
  const silver = uniforms.moonTint.value.clone();
  const warm = uniforms.poolTint.value.clone();
  const glows = base.lamps.map((tint) => tint.clone());
  let last = 0;
  let whole = 1;
  return {
    idle(t, drive = {}) {
      beat.value = t;
      if (studio.length) work(14);
      for (const next of covered.splice(0, 2)) next.visible = true;
      // Clouds go over the moon, and its light on the floor goes down and comes up with them.
      const veil = smooth(0.55, 1, 0.5 + 0.5 * sin(t * 0.13 + 4) * sin(t * 0.047 + 1.2) + 0.12 * sin(t * 0.31));
      sky.material.uniforms.t.value = t;
      sky.material.uniforms.veil.value = veil;
      const now = clock(t, drive);
      sky.material.uniforms.spun.value = round(now, 1440);
      sky.material.uniforms.moonWay.value.copy(goes(now, uniforms.moonWay.value));
      if (!studio.length) night.follow(uniforms.moonWay.value);
      uniforms.moonTint.value.copy(silver).multiplyScalar(2.7 * (1 - 0.62 * veil));
      if (motes) {
        const at = motes.geometry.attributes.position;
        motes.userData.home.forEach(([x, y, z, a], k) => { const h = 0.15 + ((y + t * 0.012 + 0.05 * sin(t * 0.3 + a)) % 5); at.setXYZ(k, x + h * MOON[0] + 0.16 * sin(t * 0.11 + a), h, z + h * MOON[2] * 0.4 + 0.16 * cos(t * 0.09 + a * 2)); });
        at.needsUpdate = true;
      }
      // The lamps sink twice and come back, never fast enough to be a flash; the moon does not.
      faltering = Math.max(0, faltering - Math.min(0.1, Math.max(0, t - last)));
      last = t;
      const on = 1 - faltering / FALTER;
      const lit = faltering ? 1 - 0.88 * smooth(0, 0.10, on) * smooth(0.42, 0.22, on) - 0.62 * smooth(0.45, 0.58, on) * smooth(1, 0.72, on) : 1;
      if (lit !== whole) { whole = lit; uniforms.poolTint.value.copy(warm).multiplyScalar(lit); glows.forEach((tint, k) => base.lamps[k].copy(tint).multiplyScalar(lit)); }
      if (drive.feet) figure(t, here.set(drive.feet.x, drive.feet.y ?? 0, drive.feet.z).applyMatrix4(ctx.toRoom));
    },
  };
}

///////////////
// The moon and the night
///////////////

// What the moon lays down through the lantern, drawn on the floor's plane as it falls there: red
// where it comes in between the bars and under the arches, green where the statue stands in its way,
// blue where something low does (the floor alone reads that). span is where the sheet lies.
function moonlight(later) {
  const [x0, z0, w, h] = [-4, -13.6, 13, 17.6];
  const [W, H] = [576, 784];
  const way = [MOON[0], MOON[2]];                     // the moon's way for each metre up, as the sheet is being drawn
  const X = (x, y) => ((x - way[0] * y - x0) / w) * W;
  const Y = (y, z) => (1 - (z - way[1] * y - z0) / h) * H;
  const to = (pen, points) => { pen.beginPath(); points.forEach(([x, y, z], i) => (i ? pen.lineTo(X(x, y), Y(y, z)) : pen.moveTo(X(x, y), Y(y, z)))); pen.closePath(); };
  const top = 7.4 + KERB;
  const panes = document.createElement('canvas');
  [panes.width, panes.height] = [W, H];
  const draw = (pen) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, W, H);
    LANTERNS.forEach(([d0, d1], b) => {
      pen.save();
      if (b) for (const way of [-THICK, THICK]) {     // under the arch before it, both its edges
        const s = SCREENS[b - 1] + way;
        pen.beginPath();
        pen.rect(0, Y(0, -s), W, H);
        const gate = [[CX - GATE.half, 0], ...Array.from({ length: 41 }, (_, i) => { const a = PI - (i / 40) * PI; return [CX + GATE.half * cos(a), GATE.spring + GATE.rise * sin(a)]; }), [CX + GATE.half, 0]];
        gate.forEach(([x, y], i) => (i ? pen.lineTo(X(x, y), Y(y, -s)) : pen.moveTo(X(x, y), Y(y, -s))));
        pen.closePath();
        pen.clip();
      }
      to(pen, [[CX - GLASS, 7.4, -d0], [CX + GLASS, 7.4, -d0], [CX + GLASS, 7.4, -d1], [CX - GLASS, 7.4, -d1]]);
      pen.clip();
      // Pane by pane, some with a hundred years more on them than others.
      const n = Math.round((d1 - d0) / 1.05);
      const roll = dice(31 + b);
      const rows = [[-1, 0], [-0.64, 0.36], [-0.30, 0.70], [0, 1], [0.30, 0.70], [0.64, 0.36], [1, 0]];
      for (let k = 0; k < n; k += 1) for (let i = 0; i < 6; i += 1) {
        const [a, z] = [d0 + (k * (d1 - d0)) / n, d0 + ((k + 1) * (d1 - d0)) / n];
        const v = Math.floor(255 * (0.62 + 0.38 * roll()));
        pen.fillStyle = 'rgb(' + v + ',0,0)';
        to(pen, [[rows[i], a], [rows[i + 1], a], [rows[i + 1], z], [rows[i], z]].map(([[f, up], d]) => [CX + f * GLASS, top + up * RIDGE, -d]));
        pen.fill();
      }
      pen.strokeStyle = '#000000';
      const bar = (p, q, wide1) => { pen.lineWidth = (wide1 / w) * W; to(pen, [p, q]); pen.stroke(); };
      for (let k = 0; k <= n; k += 1) for (const s of [-1, 1]) bar([CX + s * GLASS, top, -(d0 + (k * (d1 - d0)) / n)], [CX, top + RIDGE, -(d0 + (k * (d1 - d0)) / n)], 0.075);
      for (const [f, up] of rows) bar([CX + f * GLASS, top + up * RIDGE, -d0], [CX + f * GLASS, top + up * RIDGE, -d1], up === 1 ? 0.12 : 0.055);
      // Leaves lying on the glass, and one long branch of something over the last of it.
      pen.fillStyle = 'rgba(0,0,0,0.75)';
      for (let k = 0; k < 26; k += 1) { const [x, z, a] = [CX + (roll() - 0.5) * GLASS * 2, -mix(d0, d1, roll()), roll() * TAU]; pen.beginPath(); pen.ellipse(X(x, top), Y(top, z), 3.2 + roll() * 3, 1.6 + roll() * 1.4, a, 0, TAU); pen.fill(); }
      pen.restore();
    });
    // The furniture's shade on the boards, a slice at a time up its height.
    pen.globalCompositeOperation = 'lighter';
    pen.fillStyle = '#0000FF';
    const slices = (x, d, shape) => { for (const [r, y0, y1] of shape) for (let y = y0; y <= y1; y += 0.05) { pen.beginPath(); pen.ellipse(X(x, y), Y(y, -d), (r / w) * W, (r / h) * H, 0, 0, TAU); pen.fill(); } };
    slices(SETTEE.x, SETTEE.d, [[0.92, 0.1, 0.46], [0.36, 0.46, 1.0], [0.27, 1.0, 1.08], [0.07, 1.08, 1.2]]);
    slices(STATUE.x, STATUE.d, [[0.58, 0, 0.14], [0.49, 0.14, 0.84], [0.565, 0.84, STATUE.y]]);
    for (const [x, d] of STANDS) slices(x, d, [[0.21, 0, 0.12], [0.13, 0.12, 0.84], [0.19, 0.84, 0.97], [0.05, 0.97, 1.05], [0.19, 1.07, 1.20], [0.06, 1.20, 1.28], [0.095, 1.28, 1.52]]);
    pen.globalCompositeOperation = 'source-over';
  };
  const sheet1 = canvasTex(W, H, (pen) => { pen.fillStyle = '#000000'; pen.fillRect(0, 0, W, H); });
  sheet1.colorSpace = THREE.NoColorSpace;
  later(() => { draw(panes.getContext('2d')); sheet1.image.getContext('2d').drawImage(panes, 0, 0); sheet1.needsUpdate = true; });
  let stood = [];                                     // the statue as it was last drawn on it
  let fresh = null;                                   // the next sheet, while it is being drawn
  const spare = document.createElement('canvas');
  [spare.width, spare.height] = [W, H];
  // The statue's shadow from its own faces, sixty of them at a time.
  function* shade(pen, meshes) {
    const p = new THREE.Vector3();
    for (const mesh of meshes) {
      mesh.updateMatrix();
      mesh.parent.updateMatrix();
      const m = mesh.parent.matrix.clone().multiply(mesh.matrix);
      const at = mesh.geometry.attributes.position;
      for (let i = 0; i < at.count;) {
        pen.globalCompositeOperation = 'lighter';
        pen.fillStyle = '#00FF00';
        for (const end = Math.min(at.count, i + 180); i < end; i += 3) {
          pen.beginPath();
          for (let k = 0; k < 3; k += 1) { p.fromBufferAttribute(at, i + k).applyMatrix4(m); if (k) pen.lineTo(X(p.x, p.y), Y(p.y, p.z)); else pen.moveTo(X(p.x, p.y), Y(p.y, p.z)); }
          pen.fill();
        }
        pen.globalCompositeOperation = 'source-over';
        yield;
      }
    }
  }
  const laid = new THREE.Vector3(...way, top + RIDGE / 2);
  return {
    map: sheet1,
    span: new THREE.Vector4(x0, z0, 1 / w, 1 / h),
    laid,
    // Drawn afresh as the moon goes on, a few milliseconds a frame on a sheet put by, which is laid down
    // once it is done; until then the panes' light slides on by itself.
    follow({ x, y, z }) {
      const kept = [...way];
      if (!fresh && hypot(x / y - way[0], z / y - way[1]) < 0.02) return;
      fresh ??= { way: [x / y, z / y], left: null };
      [way[0], way[1]] = fresh.way;
      const pen = spare.getContext('2d');
      if (!fresh.left) {
        draw(pen);
        fresh.left = shade(pen, stood);
      } else {
        const until = performance.now() + 2.5;
        let done = false;
        while (!done && performance.now() < until) ({ done } = fresh.left.next());
        if (done) {
          sheet1.image.getContext('2d').drawImage(spare, 0, 0);
          sheet1.needsUpdate = true;
          laid.set(...way, laid.z);
          fresh = null;
          return;
        }
      }
      [way[0], way[1]] = kept;
    },
    // The statue's shadow, drawn afresh from its own faces as it stands.
    cast(meshes) {
      stood = meshes;
      fresh = null;
      draw(panes.getContext('2d'));
      const pen = sheet1.image.getContext('2d');
      pen.globalCompositeOperation = 'source-over';
      pen.drawImage(panes, 0, 0);
      for (const _ of shade(pen, meshes));
      sheet1.needsUpdate = true;
    },
  };
}

// The night in every pane, as far off as nights are: stars, a cloud of young ones, and the moon, with cloud going over it.
function nightSky(pieces) {
  const count = pieces.reduce((n, g) => n + g.attributes.position.count, 0);
  const all = new THREE.BufferGeometry();
  const position = new Float32Array(count * 3);
  let at = 0;
  for (const g of pieces) { position.set(g.attributes.position.array, at); at += g.attributes.position.array.length; }
  all.setAttribute('position', new THREE.BufferAttribute(position, 3));
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: { t: { value: 0 }, veil: { value: 0 }, spun: { value: 0 }, moonWay: { value: new THREE.Vector3(...MOON).normalize() }, face: { value: canvasTex(256, 256, moon) } },
    vertexShader: 'varying vec3 vAt; varying vec3 vEye; void main() { vAt = position; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float t; uniform float veil; uniform float spun; uniform vec3 moonWay; uniform sampler2D face; varying vec3 vAt; varying vec3 vEye;
      float hash1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise1(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float s = 0.0, k = 0.5; for (int i = 0; i < 5; i++) { s += k * noise1(p); p = p * 2.03 + 17.1; k *= 0.5; } return s; }
      void main() {
        vec3 dir = normalize(vAt - vEye);
        vec2 drift = dir.xz / max(dir.y + 0.25, 0.08);
        vec2 q = mat2(cos(spun), sin(spun), -sin(spun), cos(spun)) * drift;   // the stars go round overhead
        vec3 c = mix(vec3(0.030, 0.050, 0.140), vec3(0.008, 0.013, 0.050), smoothstep(0.1, 0.9, dir.y));
        float dust = fbm(q * 2.2 + 3.0);
        float band = exp(-pow((q.x * 0.8 + q.y * 0.6 + 0.35 + 0.25 * dust) * 2.0, 2.0));
        c += band * (vec3(0.16, 0.07, 0.22) * smoothstep(0.35, 0.75, dust) + vec3(0.03, 0.09, 0.16) * smoothstep(0.4, 0.8, fbm(q * 3.1 + 9.0)));
        for (int k = 0; k < 2; k++) {
          vec2 g = q * (k == 0 ? 26.0 : 60.0); vec2 id = floor(g); float r = hash1(id + float(k) * 7.0);
          vec2 o = vec2(hash1(id + 3.1), hash1(id + 5.7)) * 0.7 + 0.15;
          float big = pow(fract(r * 57.0), 6.0);
          float s = smoothstep(k == 0 ? 0.030 + 0.045 * big : 0.075, 0.0, length(fract(g) - o));
          c += s * step(0.72 - band * 0.35, r) * (0.30 + 2.2 * big) * (0.8 + 0.2 * sin(t * 2.0 + r * 90.0)) * mix(vec3(1.0, 0.86, 0.7), vec3(0.75, 0.86, 1.0), fract(r * 31.0));
        }
        float near = max(dot(dir, moonWay), 0.0);
        vec3 a = normalize(cross(moonWay, vec3(0, 0, 1))), b = cross(a, moonWay);
        vec2 on = vec2(dot(dir, a), dot(dir, b)) / 0.110 + 0.5;
        vec4 disc1 = texture2D(face, clamp(on, 0.0, 1.0)) * step(0.5, near);
        c = mix(c, pow(disc1.rgb, vec3(1.5)) * 1.25, disc1.a);
        c += vec3(0.42, 0.52, 0.85) * (pow(near, 260.0) * 0.55 + pow(near, 24.0) * 0.14);
        float cloud1 = smoothstep(0.52 - 0.20 * veil, 0.78, fbm(drift * 1.5 + vec2(t * 0.012, t * 0.006)) + 0.12 * fbm(drift * 7.0 - t * 0.02));
        vec3 lit1 = vec3(0.030, 0.038, 0.075) + vec3(0.34, 0.40, 0.56) * (pow(near, 14.0) * 0.8 + pow(near, 90.0));
        c = mix(c, lit1, cloud1 * (0.55 + 0.35 * veil));
        c *= 0.80 + 0.26 * noise1(vAt.xz * 2.3 + vAt.y) + 0.10 * noise1(vAt.xz * 19.0);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(all, material);
  mesh.name = 'gallery-night';
  mesh.frustumCulled = false;
  return mesh;
}

///////////////
// The ship's coral
///////////////

// Grown up the arches' piers: a flattened trunk on each jamb, bony and pitted, that forks where the
// arch springs; one limb follows the arch to meet its twin at the crown, the others climb the wall
// either side and reach for the lantern.
function grown(points, [w0, h0], [w1, h1], segs, sides, seed, twist, flare) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(segs, false);
  const [position, uv, color, index] = [[], [], [], []];
  const round = max(1, Math.round((PI * (w0 + h0 + w1 + h1)) / 2 / 0.25));
  const length = curve.getLength() / 0.25;
  const p = new THREE.Vector3();
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    curve.getPointAt(u, p);
    const [n, b] = [frames.normals[i], frames.binormals[i]];
    const swell = (1 + flare * (1 - u) ** 7) * (1 + 0.11 * sin(u * 13 + seed) + 0.07 * sin(u * 31 + seed * 2) + 0.05 * sin(u * 57 + seed * 3));
    const [w, h] = [mix(w0, w1, u) * swell, mix(h0, h1, u) * swell];
    const turn = seed + twist * TAU * u;
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * TAU;
      const flute = 0.13 * sin(a * 3 + u * 7 + seed) + 0.07 * sin(a * 5 - u * 13 + seed * 2);
      const [x, y] = [cos(a) * w * (1 + flute), sin(a) * h * (1 + flute)];
      const [rx, ry] = [x * cos(turn) - y * sin(turn), x * sin(turn) + y * cos(turn)];
      const q = [p.x + rx * n.x + ry * b.x, p.y + rx * n.y + ry * b.y, p.z + rx * n.z + ry * b.z];
      position.push(...q);
      uv.push((j / sides) * round, u * length + seed);
      const stain = 0.5 + 0.25 * sin(q[0] * 2.3 + q[1] * 1.1) * sin(q[2] * 2.9 - q[1] * 0.7) + 0.25 * sin(q[0] * 5.1 - q[2] * 4.3 + q[1] * 3.7);
      const k = clamp(0.78 + flute * 1.9 - 0.30 * max(0, stain - 0.5)) * (0.60 + 0.40 * smooth(0, 0.7, q[1]));
      color.push(k, k * (1 - 0.05 * stain), k * (1 - 0.13 * stain));
    }
  }
  for (let i = 0; i < segs; i += 1) for (let j = 0; j < sides; j += 1) { const a = i * (sides + 1) + j; const b = a + sides + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  out.setIndex(index);
  out.computeVertexNormals();
  return out;
}
function coralled(room, ctx, light, under, brass) {
  // A copy without what the coral carries: copied with it, its pictures would each be written out as a PNG.
  const { coral } = ctx.mats;
  const kept = coral.userData;
  coral.userData = {};
  const skin = coral.clone();
  coral.userData = kept;
  skin.vertexColors = true;
  skin.color.setRGB(1.75, 1.72, 1.62);
  skin.bumpScale = 1.4;
  skin.emissive.set('#3A3228');
  skin.emissiveMap = skin.map;
  worn(skin, { relief: 1.2, grime: 0.18, scale: 0.9 });
  light(skin);
  const made = [];
  SCREENS.forEach((s, k) => {
    for (const side of [-1, 1]) {
      const seed = k * 3.1 + side * 1.7;
      const at = (o, y, d) => [CX + side * (GATE.half - o), y, -(s + d)];
      // One rib from the floor to the crown, hardly thinner at its top than at its foot, set against the pier.
      const arch = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * (PI / 2) * 1.03; return at(GATE.half * (1 - cos(a)) + 0.05 + 0.03 * sin(i * 2 + seed), GATE.spring - 0.1 + (GATE.rise + 0.03) * sin(a), 0.05 * sin(i * 1.7 + seed)); });
      made.push(grown([at(-0.10, -0.10, 0), at(0.02, 0.7, 0.02), at(0.05, 1.9, -0.03), at(0.03, 3.1, 0.02), ...arch], [0.30, 0.33], [0.15, 0.17], 26, 11, seed, 0.10, 0.42));
      // From its shoulder a second either way, over the wall and up to the lantern's edge.
      for (const way of [-1, 1]) {
        const q = way * THICK;
        made.push(grown([at(0.03, 2.75, 0), at(0.01, 3.55, q * 0.5), at(-0.02, 4.2, q * 1.1), at(-0.02, 5.0, q * 1.7), at(0.10, 6.1, q * 2.4), at(0.48, 7.0, q * 3.2), at(1.16, 7.42, q * 3.8)], [0.155, 0.14], [0.10, 0.09], 13, 8, seed + way, 0.15, 0));
      }
      under.put(at(0, 0, 0)[0], -s, 1.5, 1.7);
    }
    // A lamp of the ship's own for a keystone.
    for (const way of [-1, 1]) for (const [material, r0, r1, out] of [[brass, 0.150, 0.215, 0.275], [ctx.mats.lens, 0, 0.160, 0.268]]) {
      const face = r0 ? new THREE.RingGeometry(r0, r1, 20, 1) : new THREE.CircleGeometry(r1, 18);
      if (way > 0) face.rotateY(PI);
      const lamp = new THREE.Mesh(face, material);
      lamp.position.set(CX, GATE.spring + GATE.rise - 0.08, -(s + way * out));
      room.add(lamp);
    }
  });
  joined(room, made, skin);
}

///////////////
// Odds and ends
///////////////

// A picture's plate: its name and its painter's, for whoever reads round writing.
function engraved(pen, w, h) {
  pen.fillStyle = '#C08C3C';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#6A4414';
  pen.lineWidth = 2;
  pen.strokeRect(3, 3, w - 6, h - 6);
  pen.lineWidth = 1.5;
  for (let k = 0; k < 6; k += 1) { const [x, r] = [24 + k * 16, 5 + (k % 3)]; pen.beginPath(); pen.arc(x, h * 0.42, r, k, k + 5); pen.stroke(); pen.beginPath(); pen.arc(x + (k % 2 ? 2 : -2), h * 0.42 + 1, r * 0.4, 0, TAU); pen.stroke(); }
  for (const x of [8, w - 8]) { pen.fillStyle = '#5A3A10'; disc(pen, x, h / 2, 2.2); }
  pen.fillStyle = '#6A4414';
  pen.fillRect(w * 0.28, h * 0.74, w * 0.44, 2);
}

// The back of a canvas: linen on its stretcher, wedges in the corners; and on one of them a word to whoever buys it.
function stretched(pen, w, h, words = true) {
  const roll = dice(words ? 141 : 143);
  pen.fillStyle = '#A8946E';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 40; k += 1) bloom(pen, roll() * w, roll() * h, 20 + roll() * 50, roll() > 0.5 ? [190, 172, 134] : [112, 92, 62], 0.3);
  pen.strokeStyle = 'rgba(50,36,18,0.16)';
  pen.lineWidth = 1;
  pen.beginPath();
  for (let x = 0; x < w; x += 3) { pen.moveTo(x + 0.5, 0); pen.lineTo(x + 0.5, h); }
  for (let y = 0; y < h; y += 3) { pen.moveTo(0, y + 0.5); pen.lineTo(w, y + 0.5); }
  pen.stroke();
  const bar = (x, y, bw, bh) => { pen.fillStyle = 'rgba(20,10,4,0.45)'; pen.fillRect(x + 3, y + 4, bw, bh); pen.fillStyle = '#7A5630'; pen.fillRect(x, y, bw, bh); for (let k = 0; k < 14; k += 1) { pen.fillStyle = k % 2 ? 'rgba(50,28,10,0.25)' : 'rgba(210,170,110,0.18)'; if (bw > bh) pen.fillRect(x + roll() * bw * 0.5, y + roll() * bh, bw * 0.5, 1.2); else pen.fillRect(x + roll() * bw, y + roll() * bh * 0.5, 1.2, bh * 0.5); } };
  const s = 24;
  bar(0, 0, w, s);
  bar(0, h - s, w, s);
  bar(0, 0, s, h);
  bar(w - s, 0, s, h);
  if (!words) bar(0, h / 2 - s / 2, w, s);
  pen.fillStyle = '#C89A5A';
  for (const [x, y] of [[s, s], [w - s, s], [s, h - s], [w - s, h - s]]) { pen.save(); pen.translate(x, y); pen.rotate(PI / 4); pen.fillRect(-5, -9, 10, 18); pen.restore(); }
  pen.fillStyle = '#E4D8B8';
  pen.fillRect(w * 0.60, h * 0.72, w * 0.22, h * 0.11);
  pen.fillStyle = 'rgba(50,40,34,0.7)';
  for (let k = 0; k < 4; k += 1) pen.fillRect(w * 0.615, h * (0.74 + k * 0.021), w * (0.10 + roll() * 0.08), 1.4);
  if (!words) return;
  pen.save();
  pen.translate(w / 2, h * 0.42);
  pen.rotate(-0.05);
  pen.textAlign = 'center';
  pen.fillStyle = '#14100E';
  pen.font = '700 44px "Marker Felt", "Comic Sans MS", "Chalkboard SE", sans-serif';
  pen.fillText('THIS IS', 0, -8);
  pen.fillText('A FAKE', 0, 40);
  pen.restore();
}

// The picture on the easel, no further on than its blue: a box on a hill, the rest still pencil.
function unpainted(pen, w, h) {
  const roll = dice(151);
  pen.fillStyle = '#DCD0B4';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(80,60,40,0.10)';
  pen.beginPath();
  for (let x = 0; x < w; x += 3) { pen.moveTo(x + 0.5, 0); pen.lineTo(x + 0.5, h); }
  for (let y = 0; y < h; y += 3) { pen.moveTo(0, y + 0.5); pen.lineTo(w, y + 0.5); }
  pen.stroke();
  pen.lineCap = 'round';
  const stroke = (x, y, a, l, t, c) => { pen.strokeStyle = c; pen.lineWidth = t; pen.beginPath(); pen.moveTo(x - cos(a) * l, y - sin(a) * l); pen.lineTo(x + cos(a) * l, y + sin(a) * l); pen.stroke(); };
  const pick = (list) => list[Math.floor(roll() * list.length)];
  for (let k = 0; k < 380; k += 1) { const [x, y] = [roll() * w, roll() ** 1.3 * h * 0.62]; if (x > w * (0.80 - 0.3 * roll()) && y > h * 0.2) continue; stroke(x, y, -0.35 + roll() * 0.5, 9 + roll() * 14, 3 + roll() * 6, pick(['rgba(246,190,120,0.7)', 'rgba(232,150,110,0.6)', 'rgba(150,140,170,0.6)', 'rgba(250,222,170,0.7)'])); }
  for (let k = 0; k < 200; k += 1) { const x = roll() * w * 0.62; const y = h * (0.66 + 0.10 * sin((x / w) * 4) + roll() ** 1.6 * 0.26); stroke(x, y, -0.2 + roll() * 0.4, 8 + roll() * 12, 3 + roll() * 5, pick(['rgba(90,110,60,0.75)', 'rgba(60,82,52,0.75)', 'rgba(150,150,80,0.6)'])); }
  for (let k = 0; k < 210; k += 1) stroke(w * (0.40 + roll() * 0.21), h * (0.36 + roll() * 0.35), PI / 2, 6 + roll() * 9, 3 + roll() * 3, pick(['#1E3F8A', '#2A56A8', '#16306E', '#3466BC']));
  pen.fillStyle = '#1A3576';
  pen.fillRect(w * 0.385, h * 0.335, w * 0.245, h * 0.035);
  pen.fillStyle = '#F4E6B0';
  for (const x of [0.425, 0.525]) pen.fillRect(w * x, h * 0.40, w * 0.055, h * 0.055);
  pen.strokeStyle = 'rgba(50,44,40,0.55)';
  pen.lineWidth = 1.2;
  for (let k = 0; k < 3; k += 1) { const j = () => (roll() - 0.5) * 4; pen.beginPath(); pen.moveTo(w * 0.60 + j(), h * 0.70 + j()); pen.quadraticCurveTo(w * 0.8 + j(), h * 0.60 + j(), w, h * 0.70 + j()); pen.moveTo(w * 0.72 + j(), h * 0.64); pen.lineTo(w * 0.74 + j(), h * 0.30 + j()); pen.lineTo(w * 0.86, h * 0.18 + j()); pen.moveTo(w * 0.74, h * 0.40 + j()); pen.lineTo(w * 0.66 + j(), h * 0.26); pen.moveTo(w * 0.40, h * 0.94 + j()); pen.lineTo(w * 0.95, h * 0.90 + j()); pen.stroke(); }
}

// The picture painted in depth: the sky far behind its frame, the city nearer, the grass at the
// sill, each sliding by its own distance as one walks.
function depths(light, easel, [w, h], ridges) {
  const far = easel(1024, 608, 1, '#8A2A14', farSky, 1);
  const own = { farther: easel(896, 384, 1, null, city, 1), nearer: easel(896, 320, 1, null, nearGrass, 1) };
  for (const texture of Object.values(own)) texture.premultiplyAlpha = true;
  const material = std('#FFFFFF', { rough: 0.40, flat: false });
  material.map = far;
  if (ridges) {
    material.normalMap = ridges;
    material.normalScale.setScalar(0.45);
  }
  material.userData.layers = [far, own.farther, own.nearer];
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { cityMap: { value: own.farther }, grassMap: { value: own.nearer } });
    shader.fragmentShader = 'uniform sampler2D cityMap;\nuniform sampler2D grassMap;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', `
        vec3 fromEye = vInRoom - (toRoom * vec4(cameraPosition, 1.0)).xyz;
        vec2 slope = fromEye.xy / max(-fromEye.z, 0.3);
        slope /= 1.0 + 0.4 * abs(slope);
        vec2 onIt = vMapUv - 0.5;
        vec2 size = vec2(${w.toFixed(3)}, ${h.toFixed(3)});
        vec2 a = 0.5 + (onIt * size + slope * ${(0.200 * w).toFixed(3)}) / (size * vec2(1.44, 1.30));
        vec2 b = 0.5 + ((onIt + vec2(0.0, 0.10)) * size + slope * ${(0.112 * w).toFixed(3)}) / (size * vec2(1.283, 0.925));
        vec2 e = 0.5 + ((onIt + vec2(0.0, 0.215)) * size + slope * ${(0.030 * w).toFixed(3)}) / (size * vec2(1.104, 0.663));
        vec3 seen = texture2D(map, clamp(a, 0.002, 0.998)).rgb;
        vec4 town = texture2D(cityMap, clamp(b, 0.002, 0.998)) * step(b.y, 0.998);
        seen = town.rgb + seen * (1.0 - town.a);
        vec4 grass = texture2D(grassMap, clamp(e, 0.002, 0.998)) * step(e.y, 0.998);
        seen = grass.rgb + seen * (1.0 - grass.a);
        diffuseColor.rgb *= seen;`)
      .replace('#include <normal_fragment_maps>', () => IMPASTO('seen'))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += seen * (0.07 + 0.45 * smoothstep(0.80, 1.0, dot(seen, vec3(0.34, 0.45, 0.21))));');
  };
  material.customProgramCacheKey = () => 'gallery-depths';
  return light(material);
}
