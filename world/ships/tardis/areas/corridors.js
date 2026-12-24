// The corridors out of the console room: long hexagons of pale board through thick frames, as in
// "The Doctor's Wife" (frames 46-52), running from
// the arch across from the doors to the wardrobe, the library and the zero room. They branch at
// vaulted crossings held up by coral, loop round a shaft that drops out of sight below and climbs
// out of sight above, and pass doors to rooms that are not there: the observatory, the squash
// court, the cloister room. Three of them end where the corridor plainly goes on: behind a glass
// door, up a stair through an open gate, and behind the cloister room's door. The light changes
// along the way: amber by the console room, ember on the west loop, green on the east, teal at the
// glass door, pale toward the zero room. A slow swell runs out along every wall from the console,
// and runs harder while the TARDIS flies; while a session waits on the owner the cloister bell
// tolls red out along every wall and lamp. Brass plates over each crossing's mouths say what lies
// that way, and a chart at the hub shows the whole of it. The doors are locked.
import { THREE, std, basic, canvasTex, text, fitFont, glow } from '../../../../storyboard/rig.js';
import { TAU, FACE, coral, merge, heap, roundel, gallifreyan, ring, disc, said } from '../kit.js';
import { metal, plain } from '../worn.js';
import { skinned, laySkin, floorMaps, bare } from '../blender/hall/relief.js';
import { LEVEL, CORRIDOR, ARCH, WALL, WARDROBE, ZERO, LIBRARY, POOL, HALLS, HUB, GROWN, MOUTH, LECTERN_AT, laid, mouthOver, UPPER, CLOSETS, LATCH, ROOM_HALF, DOOR_PLANE, tollAt } from '../plan.js';

const R = CORRIDOR.radius;
const A = CORRIDOR.axis;
const SPREAD = Math.acos(-A / R);                     // from the crown to where the first round wall met the floor
const FLOOR = R * Math.sin(SPREAD);                   // half the floor's width between the walls: the round wall's, kept
const PLANE = DOOR_PLANE;                             // how far out a door's face stands from the middle
// The corridors' cross-section (46, 47, 48): a long hexagon. From the floor the walls lean out to a
// waist a little under half its height, then lean back in to a flat ceiling about as wide as the
// floor; 46 and 47 put the waist at about a standing woman's hip, the ceiling a head and a half over
// her. Read against her it is about 3.0 m across at the waist, 1.8 m across the floor and 2.3 m
// tall; here it is walked wider, so the floor keeps its first width (the round wall's foot) and the
// rest is grown in the same proportion, and the ceiling stands high enough over a side door's face.
const WAIST = [2.05, 1.1];                            // the waist: how far out from the middle, how high
const ROOF = [1.35, 3.05];                            // a ceiling corner
// Where a side door's face meets the upper wall, and the walls round from the left foot, split there.
const LINTEL = WAIST[1] + ((WAIST[0] - PLANE) / (WAIST[0] - ROOF[0])) * (ROOF[1] - WAIST[1]);
const HEX = [[-FLOOR, 0], [-WAIST[0], WAIST[1]], [-PLANE, LINTEL], [-ROOF[0], ROOF[1]], [ROOF[0], ROOF[1]], [PLANE, LINTEL], [WAIST[0], WAIST[1]], [FLOOR, 0]];
const END = { half: R + 0.25, tall: A + R + 0.3 };    // a flat face across a corridor's end or a crossing's mouth: past the walls, over the ceiling
const TILE = [2.4, 2.4];                              // metres of wall one board tile covers, round and along
const G = GROWN;                                      // the corridors' first layout, grown about its hub (plan.js laid)
const PAVED = 4;                                      // metres of floor its baked surface covers
const EVERY = 0.8 * G;                                // metres between a corridor's rings

///////////////
// Light
///////////////

// Where the corridors' light changes: [x, z, colour, reach in metres, strength], then the colour and
// strength it has at the lowest graphics level, whose painted boards take it whole, where they differ. Every wall,
// floor and lamp glass takes its glow from the sum of these where it stands. FIRST is given in
// the corridors' first layout and stands where plan.js's `laid` puts it.
const FIRST = [
  [0, -16, '#FFB070', 5, 0.55, '#FFC27A', 0.9],           // the hub over the shaft
  [0, -25, '#FF9448', 9, 0.45],                     // the shaft
  [-8, -18.8, '#FF5E2C', 6, 0.34, '#FF9A48', 0.75],       // west: deepening orange
  [-14, -20, '#FF6430', 5, 0.62, '#FF9A48', 0.85],        // the west crossing: orange-gold under its lamp
  [-18.6, -20, '#FFD08A', 3.5, 1.0],                // the wardrobe door: lamplight
  [-14, -25, '#FF5C28', 6, 0.72, '#F07A34', 0.95],        // the west loop: ember
  [-9, -31.5, '#D07A48', 6, 0.7],                   // and on, browner
  [-24, -33.5, '#5A9CFF', 6, 1.2],                  // the stair up: cold light from above
  [-26.5, -38.6, '#7AB4FF', 5, 1.6],
  [7, -18.8, '#F0CC78', 6, 0.55, '#FFC860', 0.9],         // east: gold
  [12, -20, '#F4C070', 5, 0.58, '#FFB04A', 0.9],
  [19.4, -20, '#FFE0A0', 4, 1.0],                   // the library door: lamplight
  [16, -12, '#5FD8B8', 6, 0.4, '#3FE0CC', 1.1],           // the glass door: teal
  [26, -6.5, '#2FC8C0', 9, 0.9],                    // the corridor behind it, on and on
  [44, 4, '#2AA8C0', 12, 0.8],
  [14, -26, '#90DC9C', 6, 0.4, '#5FE0A8', 0.95],          // the east loop: the rotor's green
  [6, -33, '#A8C890', 5, 0.4, '#9FE0C0', 0.7],
  [0, -34.5, '#FFB890', 4.5, 0.5, '#FFB890', 0.8],        // the far crossing
  [0, -40, '#CCB4F4', 4.5, 0.46, '#D4CCFF', 1.15],        // toward the zero room: pale
  [11.5, -42.5, '#FF3A2A', 5, 0.9],                 // the cloister room: red
].map(([x, z, color, reach, strength, ...first]) => [...laid(x, z), color, reach * G, strength, ...first]);
const GLOWS = [
  [0, -WALL, '#FFB060', 7, 0.28, '#FFB060', 1.0],         // the mouth: the console room's amber
  [0, -WALL - 9, '#B4C46C', 8, 0.1, '#B0C880', 0.75],     // and on down the long corridor to the hub: the frames' olive green-white (46, 47, 48)
  [0, HUB[1] + 8, '#B0C06C', 8, 0.1],
  ...FIRST,
].map(([x, z, color, reach, strength, first = color, full = strength]) => ({ x, z, color: new THREE.Color(plain ? first : color), reach, strength: plain ? full : strength }));
const BASE = new THREE.Color('#4E5A40').multiplyScalar(0.7);  // the corridors' own dim grey-green between the lamps (46, 49, 52)

// The colour of the corridors' own light at (x, z).
export function tintAt(x, z, out = new THREE.Color()) {
  out.copy(BASE);
  for (const glow of GLOWS) {
    const d = ((x - glow.x) ** 2 + (z - glow.z) ** 2) / (glow.reach * glow.reach);
    if (d > 9) continue;
    const k = glow.strength * Math.exp(-d);
    out.r += glow.color.r * k;
    out.g += glow.color.g * k;
    out.b += glow.color.b * k;
  }
  // A little of each colour given up to grey of the same weight: the show's corridors are tinted,
  // not dyed (46 to 52).
  const grey = 0.3 * out.r + 0.55 * out.g + 0.15 * out.b;
  return out.lerp(TINTLESS.setRGB(grey, grey, grey), 0.18).multiplyScalar(1.18);
}
const TINTLESS = new THREE.Color();

// A lamp's colour where it hangs: the corridors' light there at full strength.
export function lampTint(x, z) {
  const c = tintAt(x, z);
  return `#${c.multiplyScalar(1 / Math.max(c.r, c.g, c.b, 1e-3)).getHexString()}`;
}

// The swell that runs out from the console along every glowing wall: its clock, how hard it runs,
// and `alarm`, 1 while the cloister bell tolls.
export const hum = { time: { value: 0 }, surge: { value: 0.2 }, alarm: { value: 0 } };

// Make a standard material take its glow from a `glow` colour on each vertex, swelling with `hum`.
// The shade in a corridor's joins: dark where two faces of the hexagon meet, where the floor meets
// the walls and at the foot of each frame, and gone a hand's breadth out: shade in a corner, never a
// band across a face (46, 50). Left off at the lowest graphics level.
const SEAMED = plain ? '' : [
  'outgoingLight *= (1.0 - 0.6 * exp(-max(vSeam.x, 0.0) / 0.075)) * (1.0 - 0.6 * exp(-max(vSeam.y, 0.0) / 0.075)) * (1.0 - 0.5 * exp(-max(vSeam.z - 0.18, 0.0) / 0.07));',
  '',
].join('\n');

// The board's round dishes as the console room's roundels: amber glass pressed in rings at the bottom
// of each, a bronze seat round it, and its light lying on the board about it, some burning brighter
// than others, each leaning to the corridor's own colour. Worked out on the baked board where the eye's
// ray lands (blender/hall/relief.js), so the glass sits down in its dish and the dish's lip hides it.
const ROUNDELS = plain ? '' : `
#ifdef HALL_PANELS
{
  vec3 own = mix(vec3(1.0, 0.56, 0.17), vGlow / max(most, 1e-3), 0.3);
  own = mix(own, vec3(1.0, 0.1, 0.05), bell);
  for (int i = 0; i < 3; i++) {
    vec3 dish = i == 0 ? vec3(0.55, 1.78, 0.27) : i == 1 ? vec3(1.75, 0.62, 0.25) : vec3(1.95, 1.92, 0.17);
    vec2 cell = floor(hallAt - dish.xy / 2.4 + 0.5);
    float d = length((hallAt - cell) * 2.4 - dish.xy) / dish.z;
    float burn = 0.6 + 0.5 * hallHash(cell * 1.7 + float(i) * 3.1);
    float glass = 1.0 - smoothstep(0.7, 0.74, d);
    float rings = 0.95 + 0.05 * cos(d * 44.0);
    vec3 lens = mix(own * vec3(1.0, 0.62, 0.3), mix(own, vec3(1.0, 0.8, 0.4), 0.7), exp(-d * d * 4.5)) * rings * (0.62 + 0.85 * exp(-d * d * 3.5));
    float seat = smoothstep(0.72, 0.78, d) * (1.0 - smoothstep(0.96, 1.02, d));
    outgoingLight = mix(outgoingLight, lens * burn * (0.92 + 0.5 * humSurge * swell), glass);
    outgoingLight += seat * burn * vec3(0.16, 0.08, 0.025) * (1.25 - d);
    // The hexagon of bronze it stands in, bevelled: its upper edges lit, its lower in shade.
    vec2 off = abs(hallAt - cell - dish.xy / 2.4) * 2.4 / dish.z;
    float hex = max(off.y * 0.866 + off.x * 0.5, off.x);
    float rim = smoothstep(1.0, 1.03, d) * (1.0 - smoothstep(1.17, 1.2, hex));
    float bevel = 0.55 + 0.75 * smoothstep(1.02, 1.1, hex) - 0.6 * smoothstep(1.13, 1.2, hex);
    outgoingLight += (1.0 - glass) * hallInk * own * burn * 1.9 * exp(-max(d - 0.8, 0.0) * 1.8) * hallDim;
    outgoingLight = mix(outgoingLight, bevel * vec3(0.1, 0.045, 0.016) * (0.6 + burn), rim);
  }
}
#endif
`;

// The frames' casting: u runs 4.21 m from the crown to a foot, v 0.52 m across the band.
const CAST = `
{
  vec3 raw = textureGrad(map, hallAt, hallDx, hallDy).rgb;
  float clamped = smoothstep(0.24, 0.38, raw.r - raw.b);
  hallRub = smoothstep(0.5, 0.68, raw.r) * (1.0 - clamped);
  vec2 on = fract(hallAt);
  float v = min(on.y, 1.0 - on.y);
  float way = on.y < 0.5 ? 1.0 : -1.0;
  float grey = dot(raw, vec3(0.3, 0.55, 0.15)) * 2.6;
  float mottle = 0.5 + 0.25 * sin(on.x * 61.0 + 3.0 * sin(on.y * 9.0)) + 0.25 * sin(on.x * 23.0 - on.y * 17.0);
  vec3 metal = mix(vec3(0.19, 0.2, 0.17), vec3(0.34, 0.27, 0.17), mottle) * grey * grey;
  metal = mix(metal, vec3(0.78, 0.6, 0.34), hallRub * 0.8);
  float groove = (v - 0.265) * 0.5236 / 0.006;
  float cut = exp(-groove * groove);
  metal *= 1.0 - 0.65 * cut;
  hallKnob.y += way * groove * cut * 1.1;
  vec2 stud = vec2((fract(on.x * 21.0) - 0.5) / 21.0 * 4.21, (v - 0.215) * 0.5236);
  float studR = length(stud) / 0.011;
  float studOn = (1.0 - smoothstep(0.85, 1.0, studR)) * (1.0 - clamped);
  hallKnob += vec2(stud.x, way * stud.y) / 0.011 * 0.9 * studOn;
  metal = mix(metal * (1.0 - 0.5 * exp(-pow(abs(studR - 1.2) / 0.25, 2.0))), vec3(0.5, 0.38, 0.2), studOn);
  float patina = smoothstep(0.55, 0.9, mottle) * 0.6;
  vec3 copper = mix(vec3(0.62, 0.27, 0.12), vec3(0.2, 0.36, 0.28), patina) * (0.75 + 0.5 * raw.g / 0.24);
  float mid = on.x < 0.287 ? 0.1463 : on.x < 0.5175 ? 0.4275 : on.x < 0.74 ? 0.6075 : 0.8715;
  vec2 bolt = vec2((abs(on.x - mid) - 0.0155) * 4.21, (v - 0.085) * 0.5236);
  float boltR = length(bolt) / 0.015;
  float boltOn = (1.0 - smoothstep(0.88, 1.0, boltR)) * clamped;
  hallKnob += vec2(sign(on.x - mid) * bolt.x, way * bolt.y) / 0.015 * boltOn;
  copper *= 1.0 - 0.7 * exp(-pow(abs(boltR - 1.2) / 0.22, 2.0));
  copper = mix(copper, vec3(0.8, 0.6, 0.36), boltOn);
  hallInk = mix(metal, copper, clamped) * hallTone;
}
diffuseColor.rgb *= hallInk;`;

// What the material already does to its shader (wear's grime, worn.js) is done first.
export function glowing(material) {
  const worn = material.onBeforeCompile;
  const skin = material.userData.skin;
  const key = skin ? 'tardis-glow-skin' : material.userData.wear ? 'tardis-glow-worn' : 'tardis-glow';
  material.onBeforeCompile = (shader, renderer) => {
    worn?.call(material, shader, renderer);
    if (skin) laySkin(shader, skin);
    // The frames are worn cast bronze, grooved and riveted along the band, bright where the edge is
    // rubbed, with aged copper clamps bolted on; laid over the baked band by where it lies on it.
    if (skin && 'HALL_CAST' in material.defines) shader.fragmentShader = shader.fragmentShader
      .replace('float hallDown = 0.0;', 'float hallDown = 0.0;\nvec2 hallKnob = vec2(0.0);\nfloat hallRub = 0.0;')
      .replace('diffuseColor.rgb *= hallInk;', CAST)
      .replace('hallN.xy *= HALL_BUMP;', 'hallN.xy = hallN.xy * HALL_BUMP + hallKnob;')
      .replace('+ hallLight.z * hallGlint * hallDim;', '+ hallLight.z * hallGlint * hallDim * (1.0 + 2.0 * hallRub) * vec3(1.0, 0.86, 0.62);');
    // The board's dishes are painted ochre and catch the light as the board does, and its small raised
    // plates are a brighter ochre (48, 49, 52): told apart by how deep the eye's ray lands.
    if (skin) shader.fragmentShader = shader.fragmentShader
      .replace('diffuseColor.rgb *= hallInk;', [
        '#ifdef HALL_PANELS',
        'float hallDisc = smoothstep(0.32, 0.5, hallDown / HALL_DEEP);',
        'float hallPlate = 1.0 - smoothstep(0.05, 0.1, hallUnder(hallAt) / HALL_DEEP);',
        'float hallGrey = dot(hallInk, vec3(0.3, 0.55, 0.15));',
        'hallInk = mix(hallInk, hallGrey * vec3(2.35, 1.72, 0.6), hallDisc);',
        'hallInk = mix(hallInk, hallGrey * vec3(2.6, 1.85, 0.6), hallPlate);',
        '#endif',
        'diffuseColor.rgb *= hallInk;',
      ].join('\n'))
      .replace('vec3 hallUp = viewMatrix[1].xyz;', [
        'vec3 hallUp = viewMatrix[1].xyz;',
        '#ifdef HALL_PANELS',
        'hallDim = mix(hallDim, max(hallDim, 0.7), hallDisc);',
        '#endif',
      ].join('\n'));
    shader.uniforms.humTime = hum.time;
    shader.uniforms.humSurge = hum.surge;
    shader.uniforms.humAlarm = hum.alarm;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 glow;\nvarying vec3 vGlow;\nvarying vec2 vPlace;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGlow = glow;\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xz;\nvSeam = seam;')
      .replace('attribute vec3 glow;', 'attribute vec3 glow;\nattribute vec3 seam;\nvarying vec3 vSeam;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float humTime;\nuniform float humSurge;\nuniform float humAlarm;\nvarying vec3 vGlow;\nvarying vec2 vPlace;\nvarying vec3 vSeam;')
      .replace('#include <opaque_fragment>', SEAMED + (skin ? ROUNDELS : '') + '#include <opaque_fragment>')
      .replace('#include <emissivemap_fragment>', [
        '#include <emissivemap_fragment>',
        'float swell = pow(0.5 + 0.5 * sin(length(vPlace) * 0.5 - humTime * 1.6), 6.0);',
        'float bell = humAlarm * exp(-mod(humTime - length(vPlace) * 0.06, 2.6) * 2.2);',
        'float most = max(vGlow.r, max(vGlow.g, vGlow.b));',
        'vec3 red = vec3(0.3 + 1.5 * most, 0.1 * most, 0.05 * most);',
        'totalEmissiveRadiance *= mix(vGlow, red, bell) * (0.9 + humSurge * swell);',
      ].join('\n'));
  };
  material.customProgramCacheKey = () => key;
  return material;
}

///////////////
// Surfaces
///////////////

// The corridors' wall as three canvases of one tile, TILE metres square: its colour, its glow and
// its relief. Pale grey-white board (46, 49, 50) carrying big dull ochre discs about half a metre
// across and small ochre plates, a seam where one board meets the next. No lamp is in it: the
// corridors' lamps are fittings of their own (tube), as few as the frames show.
function hallTile(up = [0, -1]) {
  const w = 512;
  const h = 512;
  const px = w / TILE[0];                             // pixels to a metre
  const discs = [[0.55, 0.62, 0.27], [1.75, 1.78, 0.25], [1.95, 0.48, 0.17]];
  const plates = [[1.35, 1.0], [0.42, 1.8], [1.05, 2.22]];
  const speck = (i) => {
    const v = Math.sin(i * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  };
  const paint = (draw) => {
    const texture = canvasTex(w, h, draw);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  };
  const each = (pen, disc0, plate0, seam) => {
    if (seam) {
      pen.fillStyle = seam;
      pen.fillRect(0, 0, w, 4);
      pen.fillRect(0, 0, 4, h);
      pen.fillRect(w / 2 - 2, 0, 3, h);
    }
    for (const [x, y, r] of discs) {
      pen.fillStyle = disc0;
      disc(pen, x * px, y * px, r * px);
    }
    for (const [x, y] of plates) {
      pen.fillStyle = plate0;
      pen.fillRect(x * px - 0.12 * px, y * px - 0.07 * px, 0.24 * px, 0.14 * px);
    }
  };
  const map = paint((pen) => {
    pen.fillStyle = '#7C887C';                    // the board's grey-green under the corridors' green light (46, 48)
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i += 1) {
      pen.fillStyle = speck(i * 0.71) > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(70,74,68,0.14)';
      pen.fillRect(speck(i * 1.7) * w, speck(i * 3.3) * h, 1 + 2 * speck(i * 5.1), 1 + 2 * speck(i * 6.3));
    }
    each(pen, '#748074', '#7A6230', 'rgba(52,58,50,0.6)');
    // Each disc a shallow bowl pressed into the board, in the board's own colour, the board round
    // it grimed a little where hands and dust have gathered (46, 49, 50).
    for (const [x, y, r] of discs) {
      bowl(pen, x * px, y * px, r * px, up);
      const round = pen.createRadialGradient(x * px, y * px, r * px, x * px, y * px, r * px * 1.35);
      round.addColorStop(0, 'rgba(40,36,24,0.18)');
      round.addColorStop(1, 'rgba(40,36,24,0)');
      pen.fillStyle = round;
      pen.fillRect((x - r * 1.4) * px, (y - r * 1.4) * px, r * 2.8 * px, r * 2.8 * px);
    }
    // Grime run down from the seams and gathered along them.
    for (let i = 0; i < 60; i += 1) {
      const x = speck(i * 9.1) * w;
      const y = speck(i * 4.7) * h;
      const g = pen.createLinearGradient(x, y, x, y + 30 + 90 * speck(i * 2.2));
      g.addColorStop(0, 'rgba(40,40,30,0.22)');
      g.addColorStop(1, 'rgba(40,40,30,0)');
      pen.fillStyle = g;
      pen.fillRect(x, y, 4 + 14 * speck(i * 3.9), 30 + 90 * speck(i * 2.2));
    }
  });
  // The board gives back the corridors' light evenly; the discs and plates a little less.
  const emissive = paint((pen) => {
    pen.fillStyle = '#707070';
    pen.fillRect(0, 0, w, h);
    each(pen, '#646464', '#585858', '#404040');
    for (const [x, y, r] of discs) bowl(pen, x * px, y * px, r * px, up);
  });
  const bump = paint((pen) => {
    pen.fillStyle = '#808080';
    pen.fillRect(0, 0, w, h);
    each(pen, '#5E5E5E', '#B0B0B0', '#2A2A2A');   // the discs sunk, the plates proud, the seams cut
  });
  return { map, emissive, bump };
}

// A dish pressed into the board, drawn over its disc at (x, y), `r` across, in pixels: in the
// board's own colour, shaded as a bowl lit from above, a dark crescent inside its upper rim
// lightening toward its foot, and a thin lit lip along its lower rim. Never black (46, 49, 50).
// `up` is the way up the wall on the canvas: [1, 0] on a corridor's left-hand walls, whose board runs
// round from the floor, [-1, 0] on its right-hand ones, [0, -1] on a flat face (hallTile).
function bowl(pen, x, y, r, up) {
  pen.save();
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.clip();
  pen.fillStyle = 'rgba(22,18,8,0.16)';            // the bowl's inside, out of the light a little all over
  pen.fillRect(x - r, y - r, 2 * r, 2 * r);
  const shade = pen.createRadialGradient(x - up[0] * r * 0.45, y - up[1] * r * 0.45, 0, x - up[0] * r * 0.45, y - up[1] * r * 0.45, r * 1.45);
  shade.addColorStop(0, 'rgba(255,252,236,0.12)');
  shade.addColorStop(0.4, 'rgba(0,0,0,0)');
  shade.addColorStop(0.7, 'rgba(16,20,12,0.38)');
  shade.addColorStop(1, 'rgba(10,12,8,0.6)');
  pen.fillStyle = shade;
  pen.fillRect(x - r, y - r, 2 * r, 2 * r);
  pen.restore();
  pen.strokeStyle = 'rgba(226,230,210,0.22)';          // the rim caught all round, faintly
  pen.lineWidth = Math.max(1, r * 0.025);
  pen.beginPath();
  pen.arc(x, y, r * 0.985, 0, TAU);
  pen.stroke();
  pen.strokeStyle = 'rgba(236,240,220,0.55)';
  pen.lineWidth = Math.max(1.5, r * 0.05);
  pen.beginPath();
  const a = Math.atan2(up[1], up[0]);
  pen.arc(x, y, r * 0.97, a + Math.PI * 0.62, a + Math.PI * 1.38);
  pen.stroke();
  pen.strokeStyle = 'rgba(14,16,10,0.4)';
  pen.lineWidth = Math.max(1, r * 0.03);
  pen.beginPath();
  pen.arc(x, y, r, a - Math.PI * 0.4, a + Math.PI * 0.4);
  pen.stroke();
}

// A number from 0 to 1 that is always the same for the same `i`.
const hashed = (i) => {
  const v = Math.sin(i * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

// The corridors' floor: smooth sealed concrete (46, 48, 52), broad low mottling, a few hairline
// cracks and scuffs, a tile 4 m square. No chips.
function hallFloor() {
  const texture = canvasTex(1024, 1024, (pen, w, h) => {
    pen.fillStyle = '#5C665C';
    pen.fillRect(0, 0, w, h);
    // Broad mottling, each blob drawn again a tile over where it crosses an edge, so none shows.
    const blob = (x, y, r, color) => {
      for (const dx of [-w, 0, w]) {
        for (const dy of [-h, 0, h]) {
          const g = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
          g.addColorStop(0, color);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          pen.fillStyle = g;
          pen.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
        }
      }
    };
    for (let i = 0; i < 70; i += 1) blob(hashed(i * 1.3) * w, hashed(i * 2.9) * h, 60 + 160 * hashed(i * 4.7), hashed(i * 0.37) > 0.5 ? 'rgba(200,210,190,0.07)' : 'rgba(30,34,26,0.09)');
    // Fine grit and wear: small soft flecks, lighter and darker, round, never square.
    for (let i = 0; i < 2600; i += 1) {
      const [x, y] = [hashed(i * 3.17) * w, hashed(i * 5.41) * h];
      const r = 3 + 9 * hashed(i * 7.9);
      const g = pen.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, hashed(i * 1.11) > 0.5 ? 'rgba(214,220,200,0.09)' : 'rgba(22,24,18,0.11)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = g;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // Hairline cracks, wandering.
    pen.lineWidth = 1;
    for (let i = 0; i < 7; i += 1) {
      let [x, y] = [hashed(i * 9.1) * w, hashed(i * 7.3) * h];
      let a = hashed(i * 5.5) * TAU;
      pen.strokeStyle = `rgba(24,26,20,${(0.25 + 0.2 * hashed(i * 3.1)).toFixed(2)})`;
      pen.beginPath();
      pen.moveTo(x, y);
      for (let k = 0; k < 14; k += 1) {
        a += (hashed(i * 31 + k) - 0.5) * 0.9;
        x += Math.cos(a) * 14;
        y += Math.sin(a) * 14;
        pen.lineTo(x, y);
      }
      pen.stroke();
    }
    // Fine scratches, pale where the seal is worn through.
    for (let i = 0; i < 160; i += 1) {
      const [x, y] = [hashed(i * 17.3) * w, hashed(i * 19.1) * h];
      const a = hashed(i * 23.7) * TAU;
      const long = 10 + 50 * hashed(i * 29.3);
      pen.strokeStyle = `rgba(210,206,180,${(0.12 + 0.18 * hashed(i * 31.1)).toFixed(2)})`;
      pen.lineWidth = 1;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + Math.cos(a) * long, y + Math.sin(a) * long);
      pen.stroke();
    }
    // Scuffs: short soft arcs, lighter and darker.
    for (let i = 0; i < 50; i += 1) {
      const [x, y] = [hashed(i * 11.7) * w, hashed(i * 13.9) * h];
      pen.strokeStyle = hashed(i * 2.3) > 0.5 ? 'rgba(220,226,210,0.1)' : 'rgba(26,28,22,0.12)';
      pen.lineWidth = 2 + 4 * hashed(i * 6.1);
      pen.beginPath();
      pen.arc(x, y, 20 + 50 * hashed(i * 8.3), hashed(i * 4.1) * TAU, hashed(i * 4.1) * TAU + 0.4 + 0.6 * hashed(i * 1.9));
      pen.stroke();
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(0.25, 0.25);
  texture.anisotropy = 8;
  return texture;
}

// A pool of light thrown on the floor by an overhead lamp (46, 48, 52): soft, its edge worn and
// uneven where the concrete takes it more or less.
function poolTex(seed = 1) {
  return canvasTex(128, 128, (pen, w, h) => {
    pen.fillStyle = '#000000';                      // its strength in its grey, nothing at its edge
    pen.fillRect(0, 0, w, h);
    const lit = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    lit.addColorStop(0, 'rgba(255,255,255,0.9)');
    lit.addColorStop(0.4, 'rgba(255,255,255,0.45)');
    lit.addColorStop(0.75, 'rgba(255,255,255,0.12)');
    lit.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = lit;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i += 1) {
      const a = hashed(seed * 97 + i) * TAU;
      const d = 30 + 34 * hashed(seed * 53 + i * 1.7);
      const x = 64 + Math.cos(a) * d;
      const y = 64 + Math.sin(a) * d;
      const r = 6 + 14 * hashed(seed * 29 + i * 2.3);
      const g = pen.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = g;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  });
}

// A lamp's lens: glass pressed in concentric rings round a bright middle, in `light` fading to
// `rim` at its edge; `ribs` radial ribs across it (the ceiling's).
function lensTex(middle, light, rim, ribs = 0, brass = false) {
  return canvasTex(128, 128, (pen, w, h) => {
    const g = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, middle);
    g.addColorStop(0.3, light);
    g.addColorStop(1, rim);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    for (let k = 1; k < 8; k += 1) {
      pen.strokeStyle = k % 2 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.16)';
      pen.lineWidth = 2;
      pen.beginPath();
      pen.arc(64, 64, k * 8, 0, TAU);
      pen.stroke();
    }
    pen.strokeStyle = 'rgba(60,30,10,0.3)';
    pen.lineWidth = 1.5;
    for (let k = 0; k < ribs; k += 1) {
      const a = (k / ribs) * TAU;
      pen.beginPath();
      pen.moveTo(64 + Math.cos(a) * 16, 64 + Math.sin(a) * 16);
      pen.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62);
      pen.stroke();
    }
    if (!brass) return;
    // A rolled ring: dark where it meets the glass and the door, lit from above between.
    for (const [r, width, high, low] of [[54, 21, '#2A1808', '#120A04'], [55, 14, '#B4803C', '#5A3814'], [54, 5, '#F0C880', '#8A5C28']]) {
      const lit = pen.createLinearGradient(0, 4, 0, 124);
      lit.addColorStop(0, high);
      lit.addColorStop(1, low);
      pen.strokeStyle = lit;
      pen.lineWidth = width;
      pen.beginPath();
      pen.arc(64, 64, r, 0, TAU);
      pen.stroke();
    }
  });
}

// A soft patch of a wall lamp's light on the floor beside it, longer along the corridor than across.
function patchTex() {
  return canvasTex(128, 64, (pen, w, h) => {
    pen.save();
    pen.scale(1, 0.5);
    const g = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,0.8)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.3)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, 128, 128);
    pen.restore();
  });
}

// A low wall lamp's light on the board: full at the lamp's hood and dying a hand's breadth out (47, 49).
function haloOf(color = '#D8FFC8', strength = 2.2) {
  const texture = canvasTex(64, 64, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    // Soft all the way out: no edge where it ends (the target).
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.2, '#B4B4B4');
    g.addColorStop(0.45, '#424242');
    g.addColorStop(0.7, '#0E0E0E');
    g.addColorStop(1, '#000000');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  texture.colorSpace = THREE.NoColorSpace;
  const material = basic(color, { opacity: 1, depthWrite: false, fog: false });
  material.map = texture;
  material.blending = THREE.CustomBlending;
  material.blendEquation = THREE.AddEquation;
  material.blendSrc = THREE.DstColorFactor;
  material.blendDst = THREE.OneFactor;
  material.polygonOffset = true;
  material.polygonOffsetFactor = -1;
  material.polygonOffsetUnits = -4;
  material.color.multiplyScalar(strength);
  return material;
}
const HALO = new THREE.PlaneGeometry(1.6, 1.6);

// The soft cone of a ceiling lamp's light down through the air (46, 51): brightest under the lens,
// fading toward the floor and toward its own edges as seen. Added over what is behind it.
function coneOf(color) {
  return new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(color) } },
    vertexShader: `
      varying vec3 seen;
      varying vec3 facing;
      varying float high;
      varying float away;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        seen = world.xyz;
        facing = normalize(mat3(modelMatrix) * normal);
        high = uv.y;
        // The cone's own axis, in from this point by its radius here: an eye standing under it sees none.
        vec2 axis = world.xz - normalize(facing.xz) * mix(0.85, 0.2, uv.y);
        away = smoothstep(1.0, 2.0, distance(cameraPosition.xz, axis));
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      varying vec3 seen;
      varying vec3 facing;
      varying float high;
      varying float away;
      void main() {
        vec3 v = normalize(cameraPosition - seen);
        float edge = abs(dot(normalize(facing), v));
        float a = pow(high, 1.6) * edge * edge * 0.09 * smoothstep(0.0, 0.25, high);
        a *= away;
        gl_FragColor = vec4(tint * a, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

// The sealed floor's low sheen: each lamp of `lamps` ([x, y, z, strength, r, g, b]) lying in it as a
// soft streak drawn out toward the eye, and the lit walls as a faint film where it is looked along,
// both broken by the floor's own scratches and dulled where its seal is worn away (blender/hall).
// Added over the floor it shares its faces with; `film` is the walls' light in it.
function sheen(lamps, film) {
  const maps = floorMaps();
  return new THREE.ShaderMaterial({
    uniforms: {
      lamps: { value: lamps.map(([x, y, z, w]) => new THREE.Vector4(x, y, z, w)) },
      tints: { value: lamps.map(([, , , , r, g, b]) => new THREE.Vector3(r, g, b)) },
      film: { value: film },
      worn: { value: maps?.color ?? null },
      slopes: { value: maps?.normal ?? null },
    },
    vertexShader: `
      varying vec3 seen;
      varying vec2 laid;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        seen = world.xyz;
        laid = uv;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform vec4 lamps[${lamps.length}];
      uniform vec3 tints[${lamps.length}];
      uniform vec3 film;
      uniform sampler2D worn;
      uniform sampler2D slopes;
      varying vec3 seen;
      varying vec2 laid;
      void main() {
        vec3 v = normalize(cameraPosition - seen);
        vec2 tilt = texture2D(slopes, laid).xy * 2.0 - 1.0;
        float pale = dot(texture2D(worn, laid).rgb, vec3(0.3, 0.55, 0.15));
        float sealed = mix(1.0, 0.45, smoothstep(0.24, 0.42, pale));
        vec2 across = normalize(vec2(v.z, -v.x) + 1e-5);
        float bent = 1.6 * dot(tilt, across);
        // Damp lies on it in patches: there each lamp is mirrored nearly sharp.
        float damp = 0.45 + 0.55 * smoothstep(-0.5, 0.7, sin(seen.x * 1.9 + 1.7 * sin(seen.z * 0.8)) + sin(seen.z * 1.3 + 1.1 * sin(seen.x * 2.3)));
        float wavy = 0.35 * dot(tilt, across);
        vec3 wet = vec3(0.0);
        vec3 lit = vec3(0.0);
        for (int i = 0; i < ${lamps.length}; i++) {
          vec3 t = normalize(lamps[i].xyz - seen);
          float side = dot(t.xz, across) - bent;
          float up = t.y - v.y;
          lit += tints[i] * lamps[i].w * exp(-side * side / 0.005) * exp(-up * up / 0.03);
          float still = dot(t.xz, across) - wavy;
          float rise = up + 0.35 * dot(tilt, v.xz);
          wet += tints[i] * lamps[i].w * exp(-still * still / 0.0011) * exp(-rise * rise / 0.0028);
        }
        float glance = 0.25 + 0.75 * pow(1.0 - v.y, 2.0);
        float edge = pow(1.0 - v.y, 2.5) * exp(-distance(cameraPosition, seen) / 7.0) * 1.6 * (1.0 + 1.2 * dot(tilt, v.xz));
        gl_FragColor = vec4((lit * glance * 0.24 * exp(-distance(cameraPosition, seen) / 9.0) + film * max(edge, 0.0)) * sealed + min(wet, vec3(1.0)) * damp * 0.7 * exp(-distance(cameraPosition, seen) / 6.0), 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

// Mix a material's colour toward `color` with distance from the eye: nothing within 4 m, over half by 24.
function hazed(material, color) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey?.call(material) ?? '';
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    shader.uniforms.hazeColor = { value: color };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 hazeColor;')
      .replace('#include <dithering_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeColor, 0.55 * smoothstep(4.0, 24.0, length(vViewPosition)));\n#include <dithering_fragment>');
  };
  material.customProgramCacheKey = () => key + '-haze';
  return material;
}


// Brass name plates, every one on one canvas, a row each.
const ROOMS = ['BOOT CUPBOARD', 'OBSERVATORY', 'SICK BAY', 'ART GALLERY', 'SQUASH COURT', 'SECONDARY CONSOLE ROOM', 'LAUNDRY', 'GREENHOUSE', 'BATHROOM', 'ARCHITECTURAL RECONFIGURATION', 'CLOISTER ROOM', 'UPPER CORRIDORS', 'STAR CHARTS', 'WARDROBE', 'ZERO ROOM', 'LIBRARY', 'CONSOLE ROOM', 'SWIMMING POOL'];
function plates() {
  const rowH = 64;
  const texture = canvasTex(512, rowH * ROOMS.length, (pen, w) => {
    ROOMS.forEach((words, i) => {
      const y = i * rowH;
      const face = pen.createLinearGradient(0, y, 0, y + rowH);
      face.addColorStop(0, '#E8C878');
      face.addColorStop(0.5, '#B8903E');
      face.addColorStop(1, '#8A6828');
      pen.fillStyle = face;
      pen.fillRect(0, y, w, rowH);
      pen.strokeStyle = '#5A3E14';
      pen.lineWidth = 4;
      pen.strokeRect(6, y + 6, w - 12, rowH - 12);
      text(pen, words, w / 2, y + rowH * 0.68, { font: fitFont(pen, words, w * 0.86, 30, FACE, 600, 2), color: '#2A1A08', align: 'center', track: '2px' });
    });
  });
  // The plates glow a little of themselves, so a name reads away from a lamp.
  const material = std('#FFFFFF', { rough: 0.45, metal: 0.4, emissive: '#FFFFFF', ei: 0.25 });
  material.map = texture;
  material.emissiveMap = texture;
  return { material, row: (name) => ROOMS.indexOf(name), rows: ROOMS.length };
}

// Brass name plates one above the other, `wide` metres across, facing +z from `at` ([x, y, z],
// the middle of the lowest) in their own group's coordinates. Returns the meshes.
function plate(parent, kit, names, at = [0, 0, 0], wide = 0.62) {
  const tall = wide / 8;
  // Held on two iron brackets that stand a little over the stack's edges, behind it.
  const span = (names.length - 1) * tall * 1.25 + tall * 1.7;
  const mid = at[1] + ((names.length - 1) * tall * 1.25) / 2;
  merge(parent, [-1, 1].map((side) => new THREE.BoxGeometry(0.028, span, 0.034).translate(at[0] + side * wide * 0.36, mid, at[2] - 0.006).toNonIndexed()), kit.iron);
  return names.map((name, i) => {
    const geometry = new THREE.PlaneGeometry(wide, tall);
    const uv = geometry.attributes.uv;
    const row = kit.plates.row(name);
    for (let k = 0; k < uv.count; k += 1) uv.setY(k, 1 - (row + 1 - uv.getY(k)) / kit.plates.rows);
    const sign = new THREE.Mesh(geometry, kit.plates.material);
    sign.position.set(at[0], at[1] + (names.length - 1 - i) * tall * 1.25, at[2]);
    parent.add(sign);
    return sign;
  });
}

// Gallifreyan seals for the crossings' floors, four on one canvas.
function seals() {
  const texture = canvasTex(512, 512, (pen) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4; i += 1) gallifreyan(pen, 128 + (i % 2) * 256, 128 + Math.floor(i / 2) * 256, 112, '#FFD8A0', 3 + i * 2);
  });
  // Worn paint let into the floor, lit as the floor is; at the lowest graphics level a faint glow.
  const material = plain ? basic('#FFFFFF', { additive: true, opacity: 0.55 }) : basic('#FFFFFF', { opacity: 0.92, depthWrite: false });
  if (plain) material.map = texture;
  else {
    material.alphaMap = texture;
    material.polygonOffset = true;
    material.polygonOffsetFactor = -2;
    material.polygonOffsetUnits = -4;
  }
  return material;
}

// Everything the corridors, the wardrobe and the zero room share.
function surfaces() {
  // The board three ways, so each dish is lit from above wherever it is: on flat faces, and on a
  // corridor's left-hand and right-hand walls, whose board runs round from one foot to the other.
  // Those are the painted boards of the lowest graphics level; at the rest one baked board serves
  // every face, its dishes truly sunk and lit from where the lamps hang (blender/hall).
  const tile = bare ? hallTile() : null;
  const tileLeft = bare ? hallTile([1, 0]) : null;
  const tileRight = bare ? hallTile([-1, 0]) : null;
  const ground = bare ? hallFloor() : null;
  // The board, the floor and the frames are made again for each zone (place), so each corridor's
  // shade (worn.js shadeRoom) is its own: worn board, grimed in its seams and round its discs; a
  // floor scuffed and grimed toward the walls; the frames' board grimed in their corners.
  const wallOf = (laid = tile) => {
    if (!bare) return glowing(skinned(std('#A8A29A', { rough: 0.42, metal: 0.12 }), 'board', [0.48, 1.35, 0.24, 0.42]));
    const wall = metal(std('#A8B4A6', { rough: 0.7, metal: 0.05, flat: true, emissive: '#FFFFFF', ei: 0.4 }), { scale: 1.6, grime: 0.85, chips: 0.015, relief: 0.45, bare: '#C8C4B4', bareRough: 0.6, bareMetal: 0.1, dirt: '#2E2A1E', contrast: 1.2 });
    wall.map = laid.map;
    wall.emissiveMap = laid.emissive;
    wall.bumpMap = laid.bump;
    wall.bumpScale = 2.5;
    return glowing(wall);
  };
  const floorOf = () => {
    if (!bare) return glowing(skinned(std('#A0A0A0', { rough: 0.46, metal: 0 }), 'floor'));
    const floor = metal(std('#9AA49A', { rough: 0.38, metal: 0.1, flat: true, emissive: '#FFFFFF', ei: 0.36 }), { scale: 1.2, grime: 0.9, chips: 0, relief: 0.2, bare: '#B8B6A8', bareRough: 0.4, bareMetal: 0.1, dirt: '#262418', contrast: 1.15 });
    floor.map = ground;
    floor.emissiveMap = ground;
    return glowing(floor);
  };
  const castOf = (material) => { material.defines = { ...material.defines, HALL_CAST: '' }; return material; };
  const frameOf = () => !bare ? glowing(castOf(skinned(std('#A0A0A0', { rough: 0.38, metal: 0.05 }), 'frame', [0.6, 1.5, 0.4, 0.44]))) : metal(std('#8E9A8E', { rough: 0.7, metal: 0.05, emissive: '#4C5E4E', ei: 0.4 }), { scale: 2, grime: 0.8, chips: 0.03, relief: 0.3, bare: '#C0C4B4', bareRough: 0.6, bareMetal: 0.1, dirt: '#262418' });
  const boneOf = (color) => bare ? null : glowing(skinned(std(color, { rough: 0.55 }), 'bone'));
  const wall = wallOf();
  const floor = floorOf();
  const glass = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const dark = basic('#0A0604');
  const pane = new THREE.MeshStandardMaterial({ color: '#9FE8E0', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.22, depthWrite: false });
  const iron = std('#1E1A18', { rough: 0.5, metal: 0.4 });
  const oak = std('#5A341A', { rough: 0.7 });
  const cable = std('#4A3626', { rough: 0.35, metal: 0.25, emissive: '#3A2616', ei: 0.35 });
  const pale = std('#D8D0C2', { rough: 0.8 });
  const jamb = std('#3A2E24', { rough: 0.95 });       // the inside of a doorway's edge, in its own shade
  // The frames' board and their ochre plates and fittings, lit a little of themselves as the walls are.
  const frame = frameOf();
  const ochre = std('#8C6A2C', { rough: 0.6, metal: 0.2, emissive: '#4A3812', ei: 0.4 });
  // Each ceiling lamp's light on the floor under it, warming what is there (drawn as the halos are),
  // three of them with differently worn edges, taken in turn.
  const pool = [1, 2, 3].map((seed) => {
    const lay = haloOf('#FFFFFF', 0.9);
    lay.map = poolTex(seed);
    lay.map.colorSpace = THREE.NoColorSpace;
    return lay;
  });
  const poolPlain = basic('#F4FFF0', { additive: true, opacity: 0.3 });   // at the lowest graphics level, as it was
  poolPlain.map = poolTex();
  // The light each low wall lamp throws on the board round it: drawn over the board by multiplying
  // what is there (room.js's halo), so it lights the grime as it is.
  const halo = haloOf(plain ? '#98F058' : '#A4E08C', plain ? 2.0 : 1.15);
  const overhead = haloOf('#FFD8A8', 0.7);         // the ceiling lamp's warm light on the board round its hood
  // The lamps' bronze frames, faceted, and their lenses: pressed glass in rings, the ceiling's
  // ribbed too; at the lowest graphics level plain glass of the lamps' colours.
  const bronze = std('#C89450', { rough: 0.28, metal: 0.6, emissive: '#7A4C1E', ei: 0.55, flat: true, side: THREE.DoubleSide });
  const lowLens = plain ? basic(GREEN) : new THREE.MeshBasicMaterial({ map: lensTex('#FFFFF4', '#E2FF9A', '#9CDC3C', 0, true), toneMapped: false });
  const highLens = plain ? basic(WARM) : new THREE.MeshBasicMaterial({ map: lensTex('#FFFFFA', '#FFF2D6', '#9A7A50', 16), toneMapped: false });
  // A wall lamp's light lying on the floor beside it, and the soft cone of the ceiling lamp's.
  const patch = basic('#8CD04C', { additive: true, opacity: 0.3, side: THREE.DoubleSide });
  patch.map = patchTex();
  const cone = coneOf('#FFDCA8');
  return { tile, tileLeft, tileRight, wall, floor, glass, dark, pane, iron, oak, cable, pale, jamb, frame, ochre, pool, poolPlain, halo, overhead, bronze, lowLens, highLens, patch, cone, plates: plates(), seals: seals(), wallOf, floorOf, frameOf, boneOf };
}

///////////////
// Sheets
///////////////

// One mesh built a triangle at a time, each vertex taking its glow from where it stands. `name`
// is the attribute the glow is written to: 'glow' for a glowing standard material, 'color' for
// lamp glass.
// Where a point of a corridor's walls or floor lies against its joins, for the shade glowing()
// draws there, in metres: [from the join at one edge of its face, from the join at the other, along
// the corridor to the nearest frame]. OPEN is far from every join.
const OPEN = [99, 99, 99];
// `tone` turns the corridor's light at a point toward the surface's own look in it. Each vertex
// carries the way to the lamp that lights it (blender/hall/relief.js): the one it is given, or for a
// face given none, the nearest hanging before it, found once the zone's lamps are all hung (done()).
function sheet(name = 'glow', fixed = null, tone = null) {
  const lamps = [];
  const faces = [];
  const position = [];
  const normal = [];
  const uv = [];
  const glow = [];
  const seams = [];
  const index = [];
  const tint = new THREE.Color();
  return {
    vertex(p, n, t, bright = 1, seam = OPEN, lamp = null) {
      position.push(p[0], p[1], p[2]);
      lamps.push(lamp);
      seams.push(seam[0], seam[1], seam[2]);
      normal.push(n[0], n[1], n[2]);
      uv.push(t[0], t[1]);
      if (fixed) tint.set(fixed);
      else tintAt(p[0], p[2], tint);
      tone?.(tint);
      glow.push(tint.r * bright, tint.g * bright, tint.b * bright);
      return position.length / 3 - 1;
    },
    tri(a, b, c) {
      index.push(a, b, c);
    },
    // A flat convex polygon, fanned from its first corner and turned to face `facing`.
    flat(points, facing, uvOf, bright = 1, lamp = null) {
      const e1 = points[1].map((v, k) => v - points[0][k]);
      const e2 = points[2].map((v, k) => v - points[0][k]);
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const flip = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] < 0;
      if (!lamp) faces.push([position.length / 3, points.length]);
      const ids = points.map((p) => this.vertex(p, facing, uvOf(p), bright, OPEN, lamp));
      for (let i = 1; i < ids.length - 1; i += 1) {
        if (flip) this.tri(ids[0], ids[i + 1], ids[i]);
        else this.tri(ids[0], ids[i], ids[i + 1]);
      }
    },
    // A whole geometry moved by `matrix`, its uv scaled by `scale`.
    add(geometry, matrix, bright = 1, scale = [1, 1], lamp = null) {
      geometry.applyMatrix4(matrix);
      const p = geometry.attributes.position;
      const n = geometry.attributes.normal;
      const t = geometry.attributes.uv;
      const base = position.length / 3;
      if (!lamp) faces.push([base, p.count]);
      for (let i = 0; i < p.count; i += 1) this.vertex([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], t ? [t.getX(i) * scale[0], t.getY(i) * scale[1]] : [0, 0], bright, OPEN, lamp);
      if (geometry.index) for (let i = 0; i < geometry.index.count; i += 1) index.push(base + geometry.index.getX(i));
      else for (let i = 0; i < p.count; i += 1) index.push(base + i);
      geometry.dispose();
    },
    done(parent, material, hung = []) {
      if (!index.length) return null;
      const ways = new Float32Array(position.length);
      if (name === 'glow') {
        for (const [from, count] of faces) {
          const mid = [0, 1, 2].map((k) => { let sum = 0; for (let i = from; i < from + count; i += 1) sum += position[i * 3 + k]; return sum / count; });
          let near = Infinity;
          let best = null;
          for (const l of hung) {
            const way = l.map((v, k) => v - mid[k]);
            const far = Math.hypot(...way);
            const before = way[0] * normal[from * 3] + way[1] * normal[from * 3 + 1] + way[2] * normal[from * 3 + 2];
            if (before > 0.05 * far && far < near) [near, best] = [far, l];
          }
          for (let i = from; best && i < from + count; i += 1) lamps[i] ??= best;
        }
        for (let i = 0; i < lamps.length; i += 1) for (let k = 0; k < 3; k += 1) ways[i * 3 + k] = lamps[i] ? lamps[i][k] - position[i * 3 + k] : normal[i * 3 + k] * 1.6 + (k === 1 ? 2.2 : 0);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(glow, 3));
      geometry.setAttribute('seam', new THREE.Float32BufferAttribute(seams, 3));
      if (name === 'glow' && !bare) geometry.setAttribute('lamp', new THREE.Float32BufferAttribute(ways, 3));
      geometry.setIndex(index);
      const mesh = new THREE.Mesh(geometry, material);
      parent.add(mesh);
      return mesh;
    },
  };
}

// A surface's own look in the corridors' light: the colour it leans to, how far, and how brightly it
// takes the light. The frames keep a grey-green patina whatever the corridor's colour, and the coral
// its warm bone, tan where it is lit and umber on the ribs between (the targets).
const leaning = (color, share, bright) => {
  const own = new THREE.Color(color);
  own.multiplyScalar(1 / (0.3 * own.r + 0.55 * own.g + 0.15 * own.b));
  return (tint) => {
    const light = 0.3 * tint.r + 0.55 * tint.g + 0.15 * tint.b;
    tint.lerp(LEAN.copy(own).multiplyScalar(light), share).multiplyScalar(bright);
  };
};
const LEAN = new THREE.Color();
const PATINA = leaning('#B4B490', 0.6, 1.6);
const PATINA_IN = { hall: leaning('#A6B2B0', 0.75, 1.5) };   // cooler in the corridor from the console room (46, 48)
const BONY = leaning('#E8BC84', 0.8, 1.1);
const ROOTY = leaning('#B49878', 0.7, 0.42);
const PAVING = leaning('#C4C8AC', 0.35, 0.95);
const PAVED_IN = { hall: leaning('#B4C49C', 0.5, 0.95), east: leaning('#B4C49C', 0.45, 0.95), loopEast: leaning('#98C89C', 0.7, 0.95) };   // greener where the light is

// What one zone is built into: its group and a sheet or heap for each material.
function place(group, mats, kit, id) {
  const own = { ...kit, pool: kit.pool.map((lay) => lay.clone()), highLens: plain ? kit.highLens : kit.highLens.clone(), wall: kit.wallOf(), floor: kit.floorOf(), frame: kit.frameOf(), bone: kit.boneOf('#B4A690'), root: kit.boneOf('#5E5044') };
  own.wallLeft = bare ? kit.wallOf(kit.tileLeft) : own.wall;
  own.wallRight = bare ? kit.wallOf(kit.tileRight) : own.wall;
  const walls = sheet();
  return { group, mats, kit: own, walls, lefts: bare ? sheet() : walls, rights: bare ? sheet() : walls, floor: sheet('glow', null, bare ? null : PAVED_IN[id] ?? PAVING), frames: sheet('glow', null, PATINA_IN[id] ?? PATINA), bones: sheet('glow', null, BONY), roots: sheet('glow', null, ROOTY), trims: sheet(), hung: [], glass: sheet('color'), green: sheet('color', GREEN), warm: sheet('color', WARM), seal: [], pile: heap(group), lamps: [], shine: [], sum: [0, 0, 0] };
}

// Where a corridor's dark board wants its lamps' pools and far haze stronger to read as the
// target's do: the west loop's, whose far end fades to a warm haze over soft patches of light.
const LIFT = { loopWest: { pool: 1.7, haze: 0.55, floor: '#B09878', glow: '#FFCCA8' }, west: { floor: '#B09878', glow: '#FFD0AC' } };
// The pools each corridor's ceiling lamps throw on the worn floor, in linear red, green and blue, and
// how much of one its crossing's own lamp does (the targets).
const FALLS = { hall: [2.1, 1.9, 1.55, 0], west: [2.5, 1.0, 0.32, 0.8], east: [1.6, 1.4, 0.82, 0], loopWest: [1.25, 0.6, 0.42, 0], loopEast: [1.75, 1.65, 0.85, 0], south: [2.7, 2.05, 1.5, 0] };
// Each corridor's own look over the shared surfaces, as the targets have it: what its board's and its
// floor's colours are multiplied by, how much its frames are dimmed, its ceiling lamps' glass, and the walls' light in its floor.
const LOOKS = {
  hall: { wall: [1.2, 0.94, 1.12], floor: [0.42, 0.5, 0.56], film: [0.06, 0.075, 0.06] },
  west: { wall: [0.84, 0.74, 0.64], floor: [0.68, 0.6, 0.56], film: [0.06, 0.03, 0.013] },
  east: { wall: [1.04, 0.95, 0.88], floor: [0.86, 1.02, 1.14], film: [0.085, 0.09, 0.056] },
  loopWest: { wall: [0.84, 0.66, 0.56], floor: [0.92, 0.8, 0.8], film: [0.06, 0.029, 0.017], glass: '#FFB4BC', frame: 0.72 },
  loopEast: { wall: [0.68, 0.75, 0.84], floor: [0.48, 0.67, 0.78], film: [0.022, 0.034, 0.02], glass: '#A8FFD8', frame: 0.88 },
  south: { wall: [0.78, 0.7, 0.68], floor: [0.55, 0.55, 0.62], film: [0.036, 0.03, 0.027], frame: 0.85 },
};
function finish(at) {
  // Far down a corridor the light thickens to a warm haze (52): over its own board, floor and frames.
  // Its ceiling lamps' glass takes the corridor's own light, half toward white (46, 51, 52).
  if (!plain) {
    const [x, z] = at.sum[2] ? [at.sum[0] / at.sum[2], at.sum[1] / at.sum[2]] : [0, 0];
    const own = new THREE.Color(lampTint(x, z)).lerp(new THREE.Color('#FFF0DC'), 0.55);
    at.kit.highLens.color.copy(own);
    const look = LOOKS[at.id];
    if (!bare) {
      if (look.glass) at.kit.highLens.color.set(look.glass);
      at.kit.wall.userData.skin.hallTone.value.set(...look.wall);
      at.kit.floor.userData.skin.hallTone.value.set(...look.floor);
      at.kit.frame.userData.skin.hallTone.value.setScalar(look.frame ?? 1);
    }
    if (bare) for (const lay of at.kit.pool) lay.color.setScalar(LIFT[at.id]?.pool ?? 0.9);
    else at.kit.floor.userData.skin.hallPool.value.set(...(FALLS[at.id] ?? FALLS.hall));
    if (bare && LIFT[at.id]?.floor) {
      at.kit.floor.color.set(LIFT[at.id].floor);    // concrete warm brown under warm light, not olive
      at.kit.floor.emissive.set(LIFT[at.id].glow);
    }
    const haze = tintAt(x, z).lerp(new THREE.Color('#C8A878'), 0.5).multiplyScalar(LIFT[at.id]?.haze ?? 0.36);
    if (!bare) haze.multiply(new THREE.Color().setRGB(...look.wall));
    for (const material of new Set([at.kit.wall, at.kit.wallLeft, at.kit.wallRight, at.kit.floor, at.kit.frame, at.kit.bone, at.kit.root])) if (material) hazed(material, haze);
  }
  at.walls.done(at.group, at.kit.wall, at.hung);
  if (at.lefts !== at.walls) {
    at.lefts.done(at.group, at.kit.wallLeft);
    at.rights.done(at.group, at.kit.wallRight);
  }
  at.frames.done(at.group, at.kit.frame, at.hung);
  at.trims.done(at.group, at.kit.frame, at.hung);
  at.bones.done(at.group, at.kit.bone ?? at.mats.coral);
  at.roots.done(at.group, at.kit.root ?? at.mats.coralDark);
  const ground = at.floor.done(at.group, at.kit.floor, at.hung);
  if (!plain && ground && at.shine.length) {
    const shine = new THREE.Mesh(ground.geometry, sheen(at.shine, new THREE.Vector3(...LOOKS[at.id].film)));
    shine.name = 'tardis-corridor-sheen';
    shine.renderOrder = 2;
    at.group.add(shine);
  }
  at.glass.done(at.group, at.kit.glass);
  at.green.done(at.group, at.kit.glass);
  at.warm.done(at.group, at.kit.glass);
  at.pile.done();
}

///////////////
// Shapes
///////////////

// The edge of an opening in a flat face, as [across, up] from its left foot over the top to its
// right foot: 'tube' the corridor's own hexagon, 'arch' that hexagon cut to `w` wide, 'door' a
// round-headed door `w` wide and `t` tall, 'mouth' the way through the console room's wall.
export function outline(kind, w = 2, t = 2.2) {
  const points = [];
  if (kind === 'mouth') {
    // The way through the console room's wall (plan.js MOUTH): a round-headed arch under the eave.
    const reach = Math.acos(-MOUTH.axis / MOUTH.r);
    for (let j = 0; j <= 20; j += 1) {
      const a = -reach + (2 * reach * j) / 20;
      points.push([MOUTH.r * Math.sin(a), Math.max(0, MOUTH.axis + MOUTH.r * Math.cos(a))]);
    }
  } else if (kind === 'tube') {
    for (const [i, p] of HEX.entries()) if (i !== 2 && i !== 5) points.push([...p]);
  } else if (kind === 'arch') {
    const top = (x) => (x <= ROOF[0] ? ROOF[1] : WAIST[1] + ((WAIST[0] - x) / (WAIST[0] - ROOF[0])) * (ROOF[1] - WAIST[1]));
    points.push([-w / 2, 0], [-w / 2, top(w / 2)]);
    if (w / 2 > ROOF[0]) points.push([-ROOF[0], ROOF[1]], [ROOF[0], ROOF[1]]);
    points.push([w / 2, top(w / 2)], [w / 2, 0]);
  } else {
    points.push([-w / 2, 0]);
    for (let j = 0; j <= 12; j += 1) {
      const a = Math.PI - (Math.PI * j) / 12;
      points.push([(w / 2) * Math.cos(a), t - w / 2 + (w / 2) * Math.sin(a)]);
    }
    points.push([w / 2, 0]);
  }
  return points;
}

// A flat face `half` either side of its middle and `tall` high, with `hole` (an outline) cut up
// from its foot.
function faceShape(half, tall, hole) {
  const points = [[half, 0], [half, tall], [-half, tall], [-half, 0], ...(hole ?? [])];
  return new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
}

// The matrix that stands a face drawn in its own [across, up] on the floor at `at` ([x, y, z]),
// looking along `look` ([x, z]).
export function standing(at, look) {
  const [nx, nz] = look;
  return new THREE.Matrix4().makeBasis(new THREE.Vector3(nz, 0, -nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)).setPosition(...at);
}

// A flat face of roundel wall: the end of a corridor, a crossing's side, a bay's front.
function face(at, where, look, half, tall, hole, bright = 1) {
  at.walls.add(new THREE.ShapeGeometry(faceShape(half, tall, hole), 1), standing(where, look), bright, [1 / TILE[0], 1 / TILE[1]]);
}

// The inside of an opening's edge, `deep` metres from a face back into it.
function reveal(at, where, look, hole, deep, material) {
  const m = standing(where, look);
  const geometry = new THREE.BufferGeometry();
  const position = [];
  for (let i = 0; i < hole.length - 1; i += 1) {
    const [a0, h0] = hole[i];
    const [a1, h1] = hole[i + 1];
    position.push(a0, h0, 0, a1, h1, -deep, a1, h1, 0, a0, h0, 0, a0, h0, -deep, a1, h1, -deep);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry.applyMatrix4(m), material);
  at.group.add(mesh);
  return mesh;
}

// Points down the middle of a corridor, each with the way across it (stretched where two
// straights meet, so their walls join in a mitre), and how far along it lies. `breaks` are
// distances along that must have a point of their own. No point between two corners comes
// nearer a corner than the mitre's inside reaches back from it, so no ring stands across the
// inside of a turn.
function stations(points, breaks = [], every = EVERY) {
  const out = [];
  let run = 0;
  // How far the round wall's mitre at point j reaches back along each straight on the inside of the turn.
  const mitre = (j) => {
    if (j <= 0 || j >= points.length - 1) return 0;
    const into = Math.atan2(points[j][0] - points[j - 1][0], points[j][1] - points[j - 1][1]);
    const out = Math.atan2(points[j + 1][0] - points[j][0], points[j + 1][1] - points[j][1]);
    return R * Math.tan(Math.abs(Math.atan2(Math.sin(out - into), Math.cos(out - into))) / 2);
  };
  for (let i = 0; i < points.length - 1; i += 1) {
    const [ax, az, ay = LEVEL] = points[i];
    const [bx, bz, by = LEVEL] = points[i + 1];
    const length = Math.hypot(bx - ax, bz - az);
    const dx = (bx - ax) / length;
    const dz = (bz - az) / length;
    const steps = Math.max(1, Math.ceil(length / every));
    const [clear0, clear1] = [mitre(i) / length, 1 - mitre(i + 1) / length];
    const us = new Set();
    for (let k = i === 0 ? 0 : 1; k <= steps; k += 1) {
      const u = k / steps;
      if (u === 0 || u === 1 || (u > clear0 && u < clear1)) us.add(u);
    }
    for (const b of breaks) if (b > run + 0.02 && b < run + length - 0.02) us.add((b - run) / length);
    const sorted = [...us].sort((p, q) => p - q).filter((u, k, all) => k === 0 || u - all[k - 1] > 0.01);
    for (const u of sorted) {
      let side = [-dz, dx];
      const corner = u === 1 && i < points.length - 2;
      if (corner) {
        const [cx, cz] = points[i + 2];
        const nl = Math.hypot(cx - bx, cz - bz);
        const mx = side[0] - (cz - bz) / nl;
        const mz = side[1] + (cx - bx) / nl;
        const ml = Math.hypot(mx, mz);
        const scale = 1 / ((mx / ml) * side[0] + (mz / ml) * side[1]);
        side = [(mx / ml) * scale, (mz / ml) * scale];
      }
      out.push({ x: ax + (bx - ax) * u, z: az + (bz - az) * u, y: ay + (by - ay) * u, side, ahead: [dx, dz], along: run + length * u, corner });
    }
    run += length;
  }
  return out;
}

// The frames the corridors run through (46, 47, 48): a thick band of pale board round the walls and
// ceiling, open at the floor, standing DEEP along the corridor and BAND in from the walls, with
// small ochre plates along its faces (46, 49, 50). One stands every other point down a corridor.
// The film's bands stand further in; these keep 35 cm clear of a head at the walk's edge.
const BAND = 0.09;
const DEEP = 0.36;
const FRAME_ACROSS = 0.5236;                          // its section laid flat: face, bevel, inside, bevel, face
const HANG = 0.4;                                     // how far under a ceiling lamp's glass its light is taken to come from, so it rakes the ceiling too
const GREEN = '#9CFF8C';                              // the lamps low in the walls (46, 47, 49): pale green
const inward = (a, b) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
};
// The hexagon's corners brought `inset` in from its walls, the feet staying on the floor.
function inset(by) {
  const outer = outline('tube');
  return outer.map((p, j) => {
    const prev = outer[j - 1];
    const next = outer[j + 1];
    if (!prev || !next) {
      const [a, b] = prev ? [prev, p] : [p, next];
      const n = inward(a, b);
      const d = [b[0] - a[0], b[1] - a[1]];
      const k = (0 - (a[1] + n[1] * by)) / d[1];
      return [a[0] + n[0] * by + d[0] * k, 0];
    }
    const n0 = inward(prev, p);
    const n1 = inward(p, next);
    const m = [n0[0] + n1[0], n0[1] + n1[1]];
    const s = by / (m[0] * n0[0] + m[1] * n0[1]);
    return [p[0] + m[0] * s, p[1] + m[1] * s];
  });
}
// The band's section, from the wall over one face, a bevel, the inside, a bevel and the other face:
// [in from the wall, along the corridor], the bevels rounded. In three parts, its two faces and its
// inside, as each is lit by a lamp of its own; laid out flat for its baked surface
// (blender/hall/hall.py frame()), the crown's middle at u 0 and each foot at 1.
const BEVEL = 0.014;
const [FRAME_BACK, FRAME_IN, FRAME_FORE] = (() => {
  const c = BEVEL;
  const section = [[[0, -DEEP / 2], [BAND - c, -DEEP / 2], [BAND, -DEEP / 2 + c]], [[BAND, -DEEP / 2 + c], [BAND, DEEP / 2 - c]], [[BAND, DEEP / 2 - c], [BAND - c, DEEP / 2], [0, DEEP / 2]]];
  const looks = [[[0, -1], [0, -1], [1, 0]], [[1, 0], [1, 0]], [[1, 0], [0, 1], [0, 1]]];   // the way each point of the section faces
  const outer = outline('tube');
  const lengths = outer.slice(1).map((p, i) => Math.hypot(p[0] - outer[i][0], p[1] - outer[i][1]));
  const half = lengths.reduce((a, b) => a + b, 0) / 2;
  let v = 0;
  return section.map((points, part) => {
    const [position, normal, uv] = [[], [], []];
    const vs = points.map((p, i) => (i ? (v += Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1])) : v));
    let run = 0;
    lengths.forEach((length, e) => {
      const [a, b] = [outer[e], outer[e + 1]];
      const d = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      const n = inward(a, b);
      // The ceiling's piece is parted at the crown, where its surface is mirrored.
      const cuts = run < half && run + length > half + 0.01 ? [[0, 0.5], [0.5, 1]] : [[0, 1]];
      for (const [from, to] of cuts) {
        for (let i = 0; i < points.length - 1; i += 1) {
          const corner = (k, end) => {
            const ring = inset(points[k][0]);
            const at = [0, 1].map((q) => ring[e][q] + (ring[e + 1][q] - ring[e][q]) * end);
            const s = run + (at[0] - a[0]) * d[0] + (at[1] - a[1]) * d[1];
            const [w, z] = looks[part][k];
            return { p: [at[0], at[1], points[k][1]], n: [n[0] * w, n[1] * w, z], t: [Math.abs(s - half) / half, vs[k] / FRAME_ACROSS] };
          };
          const [p0, p1, q0, q1] = [corner(i, from), corner(i + 1, from), corner(i, to), corner(i + 1, to)];
          for (const c3 of [p0, p1, q0, q0, p1, q1]) {
            position.push(...c3.p);
            normal.push(...c3.n);
            uv.push(...c3.t);
          }
        }
      }
      run += length;
    });
    // Each triangle wound to face the way its corners do.
    for (let i = 0; i < position.length; i += 9) {
      const [a, b, c3] = [0, 3, 6].map((k) => new THREE.Vector3(...position.slice(i + k, i + k + 3)));
      const facing = b.sub(a).cross(c3.sub(a));
      if (facing.dot(new THREE.Vector3(normal[i] + normal[i + 3], normal[i + 1] + normal[i + 4], normal[i + 2] + normal[i + 5])) >= 0) continue;
      for (const [list, size] of [[position, 3], [normal, 3], [uv, 2]]) {
        const j = (i / 9) * 3 * size;
        for (let k = 0; k < size; k += 1) [list[j + size + k], list[j + 2 * size + k]] = [list[j + 2 * size + k], list[j + size + k]];
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return geometry;
  });
})();
// The ochre plates on both faces of a frame, along the middle of its band: two up each upper wall,
// two across the ceiling, one on each lower wall.
const PLATES = (() => {
  const outer = outline('tube');
  const inner = inset(BAND);
  const mid = outer.map((p, j) => [(p[0] + inner[j][0]) / 2, (p[1] + inner[j][1]) / 2]);
  const at = [[0, 0.5], [1, 0.3], [1, 0.7], [2, 0.25], [2, 0.75], [3, 0.3], [3, 0.7], [4, 0.5]];
  const pieces = [];
  for (const side of [-1, 1]) {
    for (const [e, u] of at) {
      const a = mid[e];
      const b = mid[e + 1];
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const plate = new THREE.PlaneGeometry(0.24, 0.12);
      if (side < 0) plate.rotateY(Math.PI);
      plate.rotateZ(angle);
      pieces.push(plate.translate(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, side * (DEEP / 2 + 0.004)).toNonIndexed());
    }
  }
  const position = [];
  const normal = [];
  for (const piece of pieces) {
    position.push(...piece.attributes.position.array);
    normal.push(...piece.attributes.normal.array);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return geometry;
})();
// The fittings between the frames: a round lens in an ochre hexagon on the ceiling (49, 51), and
// a green lens in a smaller one low in each lower wall (46, 47, 48, 49).
// A lamp's frame: a bevelled band of `sides` facets round its lens, `r` out at its foot and
// standing `proud` off the face it is set in, along +y, the lens sunk a little inside it.
function bezel(r, sides, proud, wide = 0.36) {      // `wide`: the band's width, as a share of r
  const profile = [[r, 0], [r * (1 - 0.11 * wide), proud * 0.7], [r * (1 - 0.44 * wide), proud], [r * (1 - 0.83 * wide), proud], [r * (1 - wide), wide < 0.3 ? 0 : proud * 0.35]];
  return new THREE.LatheGeometry(profile.map(([a, b]) => new THREE.Vector2(a, b)), sides, Math.PI / sides);
}
// The ceiling's: a round lens 38 cm across in a bronze hexagon standing 4.5 cm down from it (49, 51).
const LENS = new THREE.CircleGeometry(0.19, 20).rotateX(Math.PI / 2);
const HOOD = bezel(0.3, 6, 0.045).rotateX(Math.PI);
// The walls': a lens in a bronze hexagon standing 5 cm proud, a little taller than wide (46, 47, 49).
const LOW = new THREE.CircleGeometry(0.16, 20).translate(0, 0, 0.012).scale(1, 1.15, 1);
const LOW_HOOD = bezel(0.29, 6, 0.045, 0.2).rotateX(Math.PI / 2).scale(1, 1.15, 1);
// The round ring close about the lens is drawn with it (lensTex's brass), the board showing between ring and hexagon (49, 52).
const SPILL = new THREE.PlaneGeometry(1.9, 1.9).rotateX(-Math.PI / 2);
const CEILING_POOL = new THREE.PlaneGeometry(1.8, 1.8).rotateX(Math.PI / 2);
const PATCH = new THREE.PlaneGeometry(1.7, 1.1).rotateX(-Math.PI / 2);
// The ceiling lamp's cone of light, from its lens nearly to the floor.
const CONE_HIGH = ROOF[1] - 0.25;
const CONE = new THREE.CylinderGeometry(0.2, 0.85, CONE_HIGH, 16, 1, true);
const WARM = '#FFC888';                              // the ceiling lamps' glass (46, 51)

// What the roundels' dishes stand in: a bronze hexagon round each, a metre across to be scaled, its
// inner edge at the dish's lip (the dishes' places are the board's: blender/hall/hall.py DISCS).
const DISHES = [[0.55, 1.78, 0.27], [1.75, 0.62, 0.25], [1.95, 1.92, 0.17]];
const SEAT = new THREE.LatheGeometry([[1.38, 0], [1.31, 0.17], [1.18, 0.17], [1.14, -0.02]].map(([a, b]) => new THREE.Vector2(a, b)), 6, Math.PI / 6);
// The bronze seats of a corridor's roundels, on every wall where one stands whole; the coral that climbs
// beside its frames and over the ceiling; and the cables slung along its ceiling's corners.
function dressed(at, line, round, bays, clear, frames, lampBy) {
  const long = line[line.length - 1].along;
  const spans = [[0, 0], [1, 2], [3, 3], [4, 5], [6, 6]].map(([i, j]) => ({ ...round[i], b: round[j].b, u: [round[i].u[0], round[j].u[1]] }));
  const corners = line.filter((st) => st.corner).map((st) => st.along);
  for (const wall of spans) {
    if (at.id !== 'hall') break;                      // cast in the round in the long corridor; drawn on the board in the rest
    if (wall.a[1] === wall.b[1]) continue;            // the ceiling's have its lamps' hoods between them
    for (const [dx, dy, r] of DISHES) {
      for (let u = dx; u < wall.u[1]; u += TILE[0]) {
        if (u - 1.2 * r < wall.u[0] || u + 1.2 * r > wall.u[1]) continue;
        for (let v = dy; v < long; v += TILE[1]) {
          if (v < 1.4 * r || v > long - 1.4 * r || corners.some((c) => Math.abs(c - v) < 1.6)) continue;
          if (frames.some((f) => Math.abs(f - v) < DEEP / 2 + r)) continue;
          if (bays.some((b) => Math.sign(wall.a[0]) === b.side && wall.a[0] * wall.b[0] > 0 && Math.abs(b.at - v) < (b.half ?? 0.85) + 1.4 * r)) continue;
          const st = pose(line, v);
          const side = [-st.ahead[1], st.ahead[0]];
          const k = (u - wall.u[0]) / (wall.u[1] - wall.u[0]);
          const [s, h] = [wall.a[0] + (wall.b[0] - wall.a[0]) * k, wall.a[1] + (wall.b[1] - wall.a[1]) * k];
          if (wall.a[1] < 0.01 || wall.b[1] < 0.01) if (clear[wall.a[0] < 0 ? 0 : 1].some((c) => Math.hypot(c - v, u - (wall.u[0] + wall.u[1]) / 2) < 0.29 + 1.2 * r)) continue;
          const out = new THREE.Vector3(side[0] * wall.n[0], wall.n[1], side[1] * wall.n[0]);
          const along = new THREE.Vector3(st.ahead[0], 0, st.ahead[1]);
          const m = new THREE.Matrix4().makeBasis(along, out, new THREE.Vector3().crossVectors(along, out)).setPosition(st.x + side[0] * s, st.y + h, st.z + side[1] * s);
          at.pile.put(at.kit.bronze, SEAT.clone().scale(r, r, r).applyMatrix4(m), [0, 0, 0]);
        }
      }
    }
  }
  // The coral: a limb from the floor up the wall beside each frame and in over the ceiling.
  const from = (st, s, h, on) => [st.x + st.side[0] * s + st.ahead[0] * on, st.y + h, st.z + st.side[1] * s + st.ahead[1] * on];
  line.forEach((st, i) => {
    if (!frames.includes(st.along)) return;
    for (const k of at.id === 'hall' ? [-1, 1] : [(i / 2) % 2 ? 1 : -1]) {
      const way = ((i / 2 + (k > 0 ? 1 : 0)) % 2 ? 1 : -1) * (DEEP / 2 + 0.06);
      const bone = limb([from(st, k * (FLOOR + 0.06), -0.03, way), from(st, k * (WAIST[0] - 0.19), 0.6, way * 1.15), from(st, k * (WAIST[0] - 0.07), WAIST[1] + 0.02, way * 1.3), from(st, k * 1.72, 2.0, way * 1.1), from(st, k * (ROOF[0] - 0.1), ROOF[1] - 0.14, way * 1.25), from(st, k * 0.75, ROOF[1] - 0.05, way * 1.7), from(st, k * 0.3, ROOF[1] + 0.02, way * 2.3)], 0.1, i * 1.9 + k, 12, 7);
      at.bones.add(shown(bone, [st.x, st.y + 1.6, st.z], -0.12), new THREE.Matrix4(), 1, [1, 1], lampBy(st.along, Math.sign(way)) ?? from(st, 0, ROOF[1] - HANG, way));
    }
  });
  // The cables: one to a corner, sagging between the frames.
  const laidAlong = line.filter((st) => !st.corner);
  if (corners.length === 0 && laidAlong.length > 2) for (const k of [-1, 1]) {
    const [s, h, r, sag] = [1.3, 2.93, 0.034, 0.1];
    const points = laidAlong.map((st) => new THREE.Vector3(...from(st, k * s, h - (frames.includes(st.along) ? 0 : sag), 0)));
    at.pile.put(at.kit.cable, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), Math.ceil(points.length * 1.5), r, 4, false), [0, 0, 0]);
  }
}

// A corridor along `points` ([x, z] or [x, z, y]), its walls the long hexagon of HEX. Options:
// `bays`, doors let into its side ({ at, side: 1 right or -1 left, ... } see bay()); `start`
// and `end`, a way across to lay the first or last ring along, for a corridor that meets a
// slanting face; `floor: false` to leave its floor to steps.
function tube(at, points, o = {}) {
  const bays = o.bays ?? [];
  const line = stations(points, bays.flatMap((b) => [b.at - (b.half ?? 0.85), b.at + (b.half ?? 0.85)]), o.every);
  if (o.start) line[0].side = o.start;
  if (o.end) line[line.length - 1].side = o.end;
  const bright = o.bright ?? 1;
  // Each wall a flat face of its own: two points of its own on every ring, round the hexagon.
  const round = [];
  let run = 0;
  for (let j = 0; j < HEX.length - 1; j += 1) {
    const [a, b] = [HEX[j], HEX[j + 1]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    round.push({ a, b, n: inward(a, b), u: [run, run + length], sheet: Math.min(a[0], b[0]) >= 0 ? at.rights : at.lefts });
    run += length;
  }  // Where the frames stand (as the loop at the end puts them), and how far each point is from one.
  const framed = line.map((st, i) => i > 0 && i < line.length - 1 && !st.corner && i % 2 === 0 && !bays.some((b) => Math.abs(st.along - b.at) < (b.half ?? 0.85) + 0.3));
  const frameAlong = line.filter((st, i) => framed[i]).map((st) => st.along);
  const toFrame = (st) => Math.min(9, ...frameAlong.map((f) => Math.abs(st.along - f)));
  // The points a lamp hangs at, between the frames, and the one nearest `along` the corridor, only
  // ahead of there (1) or behind (-1) where asked.
  const lit = line.filter((st, i) => i > 0 && i < line.length - 1 && !st.corner && !framed[i] && !bays.some((b) => Math.abs(st.along - b.at) < (b.half ?? 0.85) + 0.3));
  // The lamps slide along from there, clear of the roundels' dishes on the board behind them: the
  // ceiling's and each lower wall's, by as little as will do.
  const slid = (st, u, r) => {
    if (plain) return 0;
    const gap = (d) => Math.min(...DISHES.map(([dx, dy, dish]) => {
      const off = (a, per) => a - per * Math.round(a / per);
      return Math.hypot(off(u - dx, TILE[0]), off(st.along + d - dy, TILE[1])) - 1.2 * dish - r;
    }));
    const most = EVERY - DEEP / 2 - r - 0.03;
    let best = 0;
    for (let k = 1; k <= 24 && gap(best) < 0.03; k += 1) for (const d of [(k / 24) * most, (-k / 24) * most]) if (gap(d) > gap(best) + 1e-6) best = d;
    return best;
  };
  const middle = (wall) => (wall.u[0] + wall.u[1]) / 2;
  const slides = new Map(lit.map((st) => [st, { top: slid(st, middle(round[3]), 0.3), low: [slid(st, middle(round[0]), 0.33), slid(st, middle(round[round.length - 1]), 0.33)] }]));
  const hangs = lit.map((st) => [st.x + st.ahead[0] * slides.get(st).top, st.y + ROOF[1] - HANG, st.z + st.ahead[1] * slides.get(st).top]);
  at.hung.push(...hangs);
  const lampBy = (along, way = 0) => {
    let best = null;
    lit.forEach((st, i) => {
      const d = st.along - along;
      if ((way === 0 || d * way > 0) && (!best || Math.abs(d) < best.d)) best = { d: Math.abs(d), at: hangs[i] };
    });
    return best && best.d < 6 ? best.at : null;
  };
  // How far a wall's edge is taken to stand from the join there: none at a door's lintel, where the
  // wall runs straight on, and little at the waist, a wide corner.
  const joint = (p) => (Math.abs(p[1] - LINTEL) < 0.01 ? 99 : Math.abs(p[1] - WAIST[1]) < 0.01 ? 0.07 : p[1] < 0.01 ? 0 : 0.03);
  const ringOf = (st, lamp) => {
    const sl = Math.hypot(...st.side);
    const d = toFrame(st);
    return round.map((wall) => [wall.a, wall.b].map(([s, h], k) => {
      const p = [st.x + st.side[0] * s, st.y + h, st.z + st.side[1] * s];
      const n = [(st.side[0] / sl) * wall.n[0], wall.n[1], (st.side[1] / sl) * wall.n[0]];
      return wall.sheet.vertex(p, n, [wall.u[k] / TILE[0], st.along / TILE[1]], bright * (bare ? 0.6 + 0.4 * (h / ROOF[1]) : 1), [(k ? wall.u[1] - wall.u[0] : 0) + joint(wall.a), (k ? 0 : wall.u[1] - wall.u[0]) + joint(wall.b), d], lamp);
    }));
  };
  for (let i = 0; i < line.length - 1; i += 1) {
    const mid = (line[i].along + line[i + 1].along) / 2;
    const lamp = lampBy(mid);
    const [from, to] = [ringOf(line[i], lamp), ringOf(line[i + 1], lamp)];
    round.forEach((wall, j) => {
      const beyond = Math.min(Math.abs(wall.a[0]), Math.abs(wall.b[0])) >= PLANE - 0.01 && wall.a[0] * wall.b[0] > 0;
      if (beyond && bays.some((b) => Math.abs(mid - b.at) < (b.half ?? 0.85) && Math.sign(wall.a[0]) === b.side)) return;
      const [p0, p1] = from[j];
      const [q0, q1] = to[j];
      wall.sheet.tri(p0, q0, p1);
      wall.sheet.tri(p1, q0, q1);
    });
  }
  if (o.floor !== false) {
    const edge = (st, lamp) => [-1, 1].map((k) => at.floor.vertex([st.x + st.side[0] * FLOOR * k, st.y + 0.005, st.z + st.side[1] * FLOOR * k], [0, 1, 0], bare ? [FLOOR * k, st.along] : [(st.x + st.side[0] * FLOOR * k) / PAVED, (st.z + st.side[1] * FLOOR * k) / PAVED], 0.9, [(k + 1) * FLOOR, (1 - k) * FLOOR, lamp ? 10 + Math.min(20, st.along, line[line.length - 1].along - st.along) : 200], lamp));   // 10 and how far the corridor's end is, where its lamps' pools fade; 200 under no lamp
    for (let i = 0; i < line.length - 1; i += 1) {
      const lamp = lampBy((line[i].along + line[i + 1].along) / 2);
      const [a, b] = [edge(line[i], lamp), edge(line[i + 1], lamp)];
      at.floor.tri(a[0], a[1], b[0]);
      at.floor.tri(a[1], b[1], b[0]);
    }
  }
  // A frame every other point on a straight, none at a corner, where the walls simply meet in a
  // mitre (50); between the frames the fittings, and the pool of light the ceiling's throws.
  const kit = at.kit;
  line.forEach((st, i) => {
    if (i === 0 || i === line.length - 1 || st.corner) return;
    if (bays.some((b) => Math.abs(st.along - b.at) < (b.half ?? 0.85) + 0.3)) return;
    const sl = Math.hypot(...st.side);
    if (framed[i]) {
      const turn = Math.atan2(-st.side[1], st.side[0]);
      const m = new THREE.Matrix4().makeRotationY(turn).setPosition(st.x, st.y, st.z);
      const ahead1 = Math.sin(turn) * st.ahead[0] + Math.cos(turn) * st.ahead[1] > 0 ? 1 : -1;   // whether its fore face looks on along the corridor
      at.frames.add(FRAME_FORE.clone(), m, 1, [1, 1], lampBy(st.along, ahead1));
      at.frames.add(FRAME_BACK.clone(), m, 1, [1, 1], lampBy(st.along, -ahead1));
      at.frames.add(FRAME_IN.clone(), m, 0.85, [1, 1], [st.x, st.y + 1.9, st.z]);
      if (bare) at.pile.put(kit.ochre, PLATES, [st.x, st.y, st.z], [0, turn, 0]);
      return;
    }
    const slide = slides.get(st) ?? { top: 0, low: [0, 0] };
    const [hx, hz] = [st.x + st.ahead[0] * slide.top, st.z + st.ahead[1] * slide.top];
    at.pile.put(kit.highLens, LENS, [hx, st.y + ROOF[1] - 0.03, hz]);   // a warm ribbed lens sunk in its hood (46, 51)
    if (!plain) at.pile.put(kit.overhead, CEILING_POOL, [hx, st.y + ROOF[1] - 0.004, hz]);
    at.pile.put(kit.bronze, HOOD, [hx, st.y + ROOF[1] - 0.002, hz]);
    if (!plain) at.pile.put(kit.cone, CONE, [hx, st.y + ROOF[1] - 0.05 - CONE_HIGH / 2, hz]);
    if (o.floor !== false && bare) at.pile.put(plain ? kit.poolPlain : kit.pool[i % 3], SPILL, [st.x, st.y + 0.012, st.z]);
    at.shine.push([hx, st.y + ROOF[1] - 0.05, hz, 1.0, 1.0, 0.86, 0.66]);
    at.sum[0] += st.x;
    at.sum[1] += st.z;
    at.sum[2] += 1;
    const across = new THREE.Vector3(st.side[0] / sl, 0, st.side[1] / sl);
    const slant = Math.hypot(WAIST[0] - FLOOR, WAIST[1]);
    for (const k of [-1, 1]) {
      const wall = round[k < 0 ? 0 : round.length - 1];
      const face = across.clone().multiplyScalar(wall.n[0]).add(new THREE.Vector3(0, wall.n[1], 0)).normalize();
      const up = across.clone().multiplyScalar((k * (WAIST[0] - FLOOR)) / slant).add(new THREE.Vector3(0, WAIST[1] / slant, 0));
      const side = new THREE.Vector3().crossVectors(up, face);
      const s = (k * (FLOOR + WAIST[0])) / 2;
      const [lx, lz] = [0, 1].map((i) => (i ? st.z : st.x) + st.ahead[i] * slide.low[k < 0 ? 0 : 1]);
      const m = new THREE.Matrix4().makeBasis(side, up, face).setPosition(lx + across.x * s + face.x * 0.01, st.y + WAIST[1] / 2 + face.y * 0.01, lz + across.z * s + face.z * 0.01);
      at.pile.put(kit.lowLens, LOW.clone().applyMatrix4(m), [0, 0, 0]);
      if (!plain) at.pile.put(kit.halo, HALO.clone().applyMatrix4(m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.007))), [0, 0, 0]);   // on the board round the lamp, dying away within its width
      at.pile.put(kit.bronze, LOW_HOOD.clone().applyMatrix4(m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.008))), [0, 0, 0]);
      // Its light lying soft on the floor beside it, drawn out along the corridor.
      const foot = [lx + across.x * k * (FLOOR - 0.45), st.y + 0.014, lz + across.z * k * (FLOOR - 0.45)];
      const along = new THREE.Vector3(-across.z, 0, across.x);
      if (!plain && o.floor !== false) at.pile.put(kit.patch, PATCH.clone().applyMatrix4(new THREE.Matrix4().makeBasis(along, new THREE.Vector3(0, 1, 0), across).setPosition(...foot)), [0, 0, 0]);
      at.shine.push([m.elements[12], m.elements[13], m.elements[14], 0.35, 0.7, 1.0, 0.62]);
    }
  });
  if (!plain && !o.every) dressed(at, line, round, bays, [-1, 1].map((k) => lit.map((st) => st.along + slides.get(st).low[k < 0 ? 0 : 1])), frameAlong, lampBy);
  for (const b of bays) bay(at, line, b);
  return line;
}

// Where a corridor's line is, `along` metres from its start: the point and the way ahead.
function pose(line, along) {
  for (let i = 0; i < line.length - 1; i += 1) {
    const a = line[i];
    const b = line[i + 1];
    if (along <= b.along || i === line.length - 2) {
      const u = (along - a.along) / (b.along - a.along || 1);
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u, ahead: b.ahead };
    }
  }
  return null;
}

// A door let into a corridor's side: a flat face across the walls' bulge at the waist with a door in
// it, set back in its frame, with a name plate. `kind` 'door' is shut, and rattles when tried.
function bay(at, line, b) {
  const half = b.half ?? 0.85;
  const { x, y, z, ahead } = pose(line, b.at);
  const right = [-ahead[1], ahead[0]];
  const out = [right[0] * b.side, right[1] * b.side];
  const where = [x + out[0] * PLANE, y, z + out[1] * PLANE];
  const look = [-out[0], -out[1]];
  const w = b.w ?? 1.1;
  const t = b.t ?? 2.2;
  const hole = outline('door', w, t);
  face(at, where, look, half, LINTEL, hole);
  // The ends of the bay, from its face back to the walls.
  for (const k of [-1, 1]) {
    const c = [x + ahead[0] * half * k, y, z + ahead[1] * half * k];
    const pts = [[PLANE, 0], [FLOOR, 0], WAIST, [PLANE, LINTEL]].map(([s, h]) => [c[0] + out[0] * s, c[1] + h, c[2] + out[1] * s]);
    at.walls.flat(pts, [ahead[0] * k, 0, ahead[1] * k], (p) => [(c[0] + c[2] + (p[0] - c[0]) * out[0] + (p[2] - c[2]) * out[1]) / TILE[0], p[1] / TILE[1]]);
  }
  door(at, where, look, w, t, b);
}

// A door in a frame: the frame's inside edge, the leaf set back `deep`, its roundel and handle,
// and its name plate. Returns the group it is all in, named for picking.
function door(at, where, look, w, t, b) {
  const deep = b.deep ?? 0.1;
  const hole = outline('door', w, t);
  const group = new THREE.Group();
  group.name = `tardis-door-${b.id}`;
  at.group.add(group);
  const holder = { group };
  group.userData.holder = holder;
  reveal(holder, where, look, hole, deep, plain ? at.mats.bronze : at.kit.jamb);
  const leaf = new THREE.Group();
  const hinge = [where[0] - look[0] * deep, where[1], where[2] - look[1] * deep];
  leaf.matrixAutoUpdate = false;
  const base = standing(hinge, look);
  const material = b.material ?? at.mats.drum;
  const shape = new THREE.Shape(hole.map(([p, q]) => new THREE.Vector2(p, q)));
  const panes = [];
  if (b.panes) {
    for (const k of [-1, 1]) {
      const x0 = k < 0 ? -w / 2 + 0.12 : 0.05;
      const x1 = k < 0 ? -0.05 : w / 2 - 0.12;
      const pane = [[x0, 0.5], [x1, 0.5], [x1, t - w / 2], [x0, t - w / 2]];
      shape.holes.push(new THREE.Path(pane.map(([p, q]) => new THREE.Vector2(p, q))));
      panes.push(pane);
    }
  }
  const slab = new THREE.Mesh(new THREE.ShapeGeometry(shape, 1), material);
  leaf.add(slab);
  if (!bare) boarded(slab, where, WOOD.has(b.id) ? '#A88460' : '#6A6660');
  for (const pane of panes) {
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(pane[1][0] - pane[0][0], pane[2][1] - pane[0][1]), at.kit.pane);
    glass.position.set((pane[0][0] + pane[1][0]) / 2, (pane[0][1] + pane[2][1]) / 2, -0.01);
    leaf.add(glass);
  }
  const round = b.panes ? 0.12 : 0.17;
  const eye = b.panes ? t - w / 2 + w * 0.2 : t - w / 2 - 0.05;
  const light = new THREE.Mesh(new THREE.CircleGeometry(round, 18), plain ? basic(b.glow ?? '#FFC870') : pressed(b.glow ?? '#FFC870'));
  light.position.set(0, eye, 0.012);
  leaf.add(light);
  // Its brass: two round push bars on brackets, a lipped ring round the light, and a lock.
  const fittings = [bezel(round * 1.32, 18, 0.03).rotateX(Math.PI / 2).translate(0, eye, 0.002)];
  for (const h of [0.35, t - w / 2 - 0.1]) fittings.push(...pushBar(w * 0.86, 0, h, 0.002));
  fittings.push(new THREE.BoxGeometry(0.075, 0.19, 0.014).translate(w * 0.36, 1.0, 0.007), new THREE.CylinderGeometry(0.02, 0.026, 0.034, 10).rotateX(Math.PI / 2).translate(w * 0.36, 1.03, 0.03));
  merge(leaf, fittings, at.mats.brass);
  architrave(at, where, look, hole);
  if (b.name) plate(leaf, at.kit, [b.name], [0, b.panes ? 1.5 : eye - 0.34, 0.015]);   // under its light, clear of the ring and the bar
  leaf.userData.base = base;
  leaf.matrix.copy(base);
  group.add(leaf);
  holder.leaf = leaf;
  holder.w = w;
  holder.t = t;
  holder.frame = base;
  holder.open = 0;
  return holder;
}

// A round brass bar `wide` across a door's face at [x, y, z], held off it on a bracket near each end.
export function pushBar(wide, x, y, z) {
  const bar = new THREE.CylinderGeometry(0.019, 0.019, wide, 8).rotateZ(Math.PI / 2).translate(x, y, z + 0.04);
  const knobs = [-1, 1].map((k) => new THREE.CylinderGeometry(0.026, 0.026, 0.03, 8).rotateZ(Math.PI / 2).translate(x + k * wide * 0.5, y, z + 0.04));
  const feet = [-1, 1].map((k) => new THREE.CylinderGeometry(0.017, 0.028, 0.04, 6).rotateX(Math.PI / 2).translate(x + k * wide * 0.4, y, z + 0.02));
  return [bar, ...knobs, ...feet];
}

// A door's light: glass pressed in rings, `color` through it; `rim` draws a brass ring round it on the
// same face, for a door whose room has no triangles to spare for one.
export function pressed(color, rim = false) {
  const c = new THREE.Color(color);
  const toward = (share, dim = 1) => `#${c.clone().lerp(new THREE.Color('#FFFFFF'), share).multiplyScalar(dim).getHexString()}`;
  return new THREE.MeshBasicMaterial({ map: lensTex(toward(0.65), toward(0.15), toward(0, 0.42), 0, rim), toneMapped: false });
}

// Give a door's leaf what the baked surfaces read (blender/hall/relief.js), in its own coordinates,
// its face toward +z: `tint` the light on it, from a lamp over the way before it, and `back` on its
// other side, from one behind it. `size` the metres its surface's tile covers.
export function lampLit(geometry, tint, size, back = tint) {
  const p = geometry.attributes.position;
  const n = geometry.attributes.normal;
  const uv = geometry.attributes.uv;
  const [glows, seams, lamps] = [0, 1, 2].map(() => new Float32Array(p.count * 3));
  for (let i = 0; i < p.count; i += 1) {
    const side = n.getZ(i) < -0.5 ? -1 : 1;
    (side < 0 ? back : tint).toArray(glows, i * 3);
    seams.fill(99, i * 3, i * 3 + 3);
    lamps.set([-p.getX(i), 3.0 - p.getY(i), side * 1.5 - p.getZ(i)], i * 3);
    uv.setXY(i, p.getX(i) / size[0], p.getY(i) / size[1]);
  }
  for (const [name, array] of [['glow', glows], ['seam', seams], ['lamp', lamps]]) geometry.setAttribute(name, new THREE.BufferAttribute(array, 3));
  return geometry;
}
export const DOOR_TILE = [0.8, 1.6];                  // metres the planks' surface covers (blender/hall/hall.py PLANKS)

// A leaf of dark upright planks in place of its flat colour.
function boarded(slab, where, color) {
  lampLit(slab.geometry, tintAt(where[0], where[2]), DOOR_TILE);
  slab.material = glowing(skinned(std(color, { rough: 0.5, metal: 0.05 }), 'door'));
}

// The worn lip round a doorway: proud of the wall by a finger's width, bevelled down into the opening.
function architrave(at, where, look, hole) {
  const out = (i, by) => {
    const [a, b] = [hole[Math.max(0, i - 1)], hole[Math.min(hole.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [hole[i][0] - ((b[1] - a[1]) / l) * by, Math.max(0, hole[i][1] + ((b[0] - a[0]) / l) * by)];
  };
  // Out from the opening, proud of the wall, and v on the frames' surface, whose worn edge it wears.
  const section = [[0.07, 0, 0.32], [0.056, 0.009, 0.27], [0.013, 0.009, 0.19], [0, 0.001, 0.166]];
  const [position, normal, uv] = [[], [], []];
  let run = 0;
  for (let i = 0; i < hole.length - 1; i += 1) {
    const long = Math.hypot(hole[i + 1][0] - hole[i][0], hole[i + 1][1] - hole[i][1]);
    const u = [run / 4.61, (run + long) / 4.61];
    for (let k = 0; k < section.length - 1; k += 1) {
      const corner = (j, q) => new THREE.Vector3(...out(i + j, section[q][0]), section[q][1]);
      const [a, b, c, d] = [corner(0, k), corner(1, k), corner(0, k + 1), corner(1, k + 1)];
      const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      const quad = [[a, 0, k], [b, 1, k], [c, 0, k + 1], [c, 0, k + 1], [b, 1, k], [d, 1, k + 1]];
      if (n.z < 0) {
        n.negate();
        [quad[1], quad[2], quad[4], quad[5]] = [quad[2], quad[1], quad[5], quad[4]];
      }
      for (const [p, j, q] of quad) {
        position.push(p.x, p.y, p.z);
        normal.push(n.x, n.y, n.z);
        uv.push(u[j], section[q][2]);
      }
    }
    run += long;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  at.trims.add(geometry, standing(where, look));
}

// Swing a door's leaf `open` (0 shut to 1 wide) about its left edge, and shake it by `rattle`.
function swingLeaf(holder, open, rattle = 0) {
  const leaf = holder.leaf;
  const turn = new THREE.Matrix4().makeTranslation(-holder.w / 2, 0, 0)
    .multiply(new THREE.Matrix4().makeRotationY(-open * 1.75 + rattle))
    .multiply(new THREE.Matrix4().makeTranslation(holder.w / 2, 0, 0));
  leaf.matrix.copy(leaf.userData.base).multiply(turn);
  leaf.matrixWorldNeedsUpdate = true;
}

// A limb of coral bone along a smooth curve through `points`, `girth` round where it climbs the
// wall: spread wide and lobed at its foot, thinning up the vault, gently swollen and twisted on the
// way, and round enough that its edge shows no corners. Its uv run twice round it and once a metre along
// (blender/hall/hall.py bone()).
function limb(points, girth, seed, segs = 20, sides = 9) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const fine = 8 * segs;
  const frames = curve.computeFrenetFrames(fine, false);
  const length = curve.getLength();
  const position = [];
  const uv = [];
  const index = [];
  const c = new THREE.Vector3();
  for (let i = 0; i <= segs; i += 1) {
    const k = Math.round((i / segs) ** 1.3 * fine);   // its rings closer at the foot, where it spreads
    const u = k / fine;
    curve.getPointAt(u, c);
    const n = frames.normals[k];
    const b = frames.binormals[k];
    const up = u * length;
    // Broad at its root, narrowing all the way up the wall, a knuckle where it turns into the vault.
    const r = girth * (0.72 - 0.26 * smooth(Math.min(1, u * 1.2)) + 0.42 * Math.exp(-up / 1.15) + 0.72 * Math.exp(-up / 0.24) + 0.2 * Math.exp(-(((up - 3.4) / 0.5) ** 2))) * (1 + 0.07 * Math.sin(up * 1.7 + seed) + 0.04 * Math.sin(up * 4.1 + seed * 2));
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * TAU;
      const out = r * (1 + (0.07 + 0.12 * Math.exp(-up / 0.4)) * Math.sin(a * 3 + up * 0.9 + seed) + 0.07 * Math.sin(a * 2 - up * 0.6 + seed * 1.7));
      const [cos, sin] = [Math.cos(a) * out, Math.sin(a) * out];
      position.push(c.x + cos * n.x + sin * b.x, c.y + cos * n.y + sin * b.y, c.z + cos * n.z + sin * b.z);
      uv.push((j / sides) * 2, up + seed);
    }
  }
  for (let i = 0; i < segs; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // The first and last points of each ring are one place: one normal, so no seam runs up it.
  const normal = geometry.attributes.normal;
  for (let i = 0; i <= segs; i += 1) {
    const [a, b] = [i * (sides + 1), i * (sides + 1) + sides];
    const sum = [0, 1, 2].map((k) => normal.array[a * 3 + k] + normal.array[b * 3 + k]);
    const l = Math.hypot(...sum);
    for (const v of [a, b]) normal.setXYZ(v, sum[0] / l, sum[1] / l, sum[2] / l);
  }
  return geometry;
}

// A limb without the back of it that lies against the wall, which no eye in the room reaches: only
// the faces turned toward `room` ([x, y, z]) by more than `least`.
function shown(geometry, room, least) {
  const [p, from] = [geometry.attributes.position, geometry.index.array];
  const [a, b, c, n, way] = [0, 1, 2, 3, 4].map(() => new THREE.Vector3());
  const kept = [];
  for (let i = 0; i < from.length; i += 3) {
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, from[i + k]));
    n.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
    if (n.dot(way.set(...room).sub(a).normalize()) > least) kept.push(from[i], from[i + 1], from[i + 2]);
  }
  geometry.setIndex(kept);
  return geometry;
}

// A crossing where corridors meet: a polygon of flat faces, one across each corridor's mouth
// and plain walls between them, under a vault of coral ribs that meet in a lamp. Each entry is
// { id, from: [x, z], toward: [x, z], d, half, hole, signs }: its face stands `d` along the line
// from `from` toward `toward`, and looks back in, with a brass plate over the mouth for each of
// `signs`, the names of what lies that way.
function crossing(at, centre, entries, o = {}) {
  const tall = o.tall ?? END.tall;
  const rise = o.rise ?? 1.4;
  const y = LEVEL;
  const faces = {};
  const angle = (p) => Math.atan2(p[0] - centre[0], p[1] - centre[1]);
  const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const ring = [];
  for (const e of entries) {
    const ul = Math.hypot(e.toward[0] - e.from[0], e.toward[1] - e.from[1]);
    const u = [(e.toward[0] - e.from[0]) / ul, (e.toward[1] - e.from[1]) / ul];
    const q = [e.from[0] + u[0] * e.d, e.from[1] + u[1] * e.d];
    const across = [-u[1], u[0]];
    const half = e.half ?? END.half;
    const f = { ...e, u, q, across, half };
    faces[e.id] = f;
    const ends = [-1, 1].map((k) => ({ p: [q[0] + across[0] * half * k, q[1] + across[1] * half * k], f }));
    ends.sort((a, b) => turn(angle(a.p) - angle(q)) - turn(angle(b.p) - angle(q)));
    ring.push({ at: angle(q), ends });
    const hole = e.hole === null ? null : e.hole ?? outline('tube');
    face(at, [q[0], y, q[1]], [-u[0], -u[1]], half, tall, hole);
    if (e.signs) {
      const band = new THREE.Group();
      band.matrixAutoUpdate = false;
      band.matrix.copy(standing([q[0] - u[0] * 0.012, y, q[1] - u[1] * 0.012], [-u[0], -u[1]]));
      at.group.add(band);
      plate(band, at.kit, e.signs, [0, A + R + 0.07, 0], 1.04 * G);
    }
  }
  ring.sort((a, b) => a.at - b.at);
  const corners = ring.flatMap((entry) => entry.ends);
  const apex = [centre[0], y + tall + rise, centre[1]];
  const beam = [apex[0], apex[1] - 0.9, apex[2]];     // where its lamp's light is taken to come from
  at.hung.push(beam);
  corners.forEach((c, i) => {
    const d = corners[(i + 1) % corners.length];
    const inward = [centre[0] - (c.p[0] + d.p[0]) / 2, 0, centre[1] - (c.p[1] + d.p[1]) / 2];
    const il = Math.hypot(inward[0], inward[2]);
    const facing = [inward[0] / il, 0, inward[2] / il];
    if (c.f !== d.f && Math.hypot(d.p[0] - c.p[0], d.p[1] - c.p[1]) > 0.02) {
      const run = [(d.p[0] - c.p[0]), (d.p[1] - c.p[1])].map((v) => v / Math.hypot(d.p[0] - c.p[0], d.p[1] - c.p[1]));
      at.walls.flat([[c.p[0], y, c.p[1]], [d.p[0], y, d.p[1]], [d.p[0], y + tall, d.p[1]], [c.p[0], y + tall, c.p[1]]], facing, (p) => [(c.p[0] + c.p[1] + (p[0] - c.p[0]) * run[0] + (p[2] - c.p[1]) * run[1]) / TILE[0], p[1] / TILE[1]]);   // along the wall itself, so its dishes stay round
    }
    at.floor.flat([[centre[0], y + 0.005, centre[1]], [c.p[0], y + 0.005, c.p[1]], [d.p[0], y + 0.005, d.p[1]]], [0, 1, 0], (p) => (bare ? [p[0], p[2]] : [p[0] / PAVED, p[2] / PAVED]), 0.9, beam);
    // The vault: a face from each side up to the lamp, glowing less than the walls. Its roundels
    // run along its foot and up its slope, so they keep their shape on it.
    const under = [facing[0] * rise, -il, facing[2] * rise];
    const ul = Math.hypot(...under);
    const el = Math.hypot(d.p[0] - c.p[0], d.p[1] - c.p[1]) || 1;
    const edge = [(d.p[0] - c.p[0]) / el, 0, (d.p[1] - c.p[1]) / el];
    const slope = (p) => {
      const w = [p[0] - c.p[0], p[1] - y - tall, p[2] - c.p[1]];
      const run = w[0] * edge[0] + w[2] * edge[2];
      const up = Math.hypot(w[0] - edge[0] * run, w[1], w[2] - edge[2] * run);
      return [run / TILE[0], (tall + up) / TILE[1]];
    };
    at.walls.flat([[c.p[0], y + tall, c.p[1]], [d.p[0], y + tall, d.p[1]], apex], under.map((v) => v / ul), slope, bare ? 0.45 : 0.6, beam);
  });
  // A coral rib up each corner and over the vault to the lamp, one where two corners meet, `inset`
  // in from the corner toward the middle and `girth` round at its foot before it flares.
  const ribbed = corners.filter((c, i) => corners.findIndex((other) => Math.hypot(other.p[0] - c.p[0], other.p[1] - c.p[1]) < 0.1) === i);
  ribbed.forEach((c, i) => {
    const toward = [centre[0] - c.p[0], centre[1] - c.p[1]];
    const tl = Math.hypot(...toward);
    const k = (o.inset ?? 0.12) / tl;
    const p = [c.p[0] + toward[0] * k, c.p[1] + toward[1] * k];
    const lean = (u, h) => [p[0] + toward[0] * u, y + tall * h, p[1] + toward[1] * u];
    const lerp = (u, lift) => [p[0] + (apex[0] - p[0]) * u, y + tall + rise * u - lift, p[1] + (apex[2] - p[1]) * u];
    const girth = o.girth ?? 0.18;
    const bone = limb([[p[0], y - 0.03, p[1]], lean(0.008, 0.3), lean(0.014, 0.6), lean(0.016, 0.84), lerp(0.075, 0.24), lerp(0.22, 0.17), lerp(0.5, 0.13), lerp(0.78, 0.13), lerp(0.93, 0.2)], girth, i * 2.3 + centre[0], ...(plain ? [] : [17, 8]));
    (i % 2 ? at.bones : at.roots).add(plain ? bone : shown(bone, [centre[0], y + 1.6, centre[1]], -0.45), new THREE.Matrix4(), 1, [1, 1], beam);
  });
  // The lamp where the ribs meet, and a seal let into the floor.
  const boss = new THREE.SphereGeometry(0.22, 10, 6);
  at.pile.put(at.mats.brass, boss, [apex[0], apex[1] - 0.2, apex[2]]);
  if (plain) at.glass.add(new THREE.CircleGeometry(0.3, 16).rotateX(Math.PI / 2), new THREE.Matrix4().setPosition(apex[0], apex[1] - 0.36, apex[2]), 2.4);
  else {
    // Glass pressed in rings, in a deep cast collar the ribs run into.
    const glass = at.kit.highLens.clone();
    glass.color.set(lampTint(centre[0], centre[1])).lerp(new THREE.Color('#FFD89A'), 0.4).multiplyScalar(1.5);
    at.pile.put(glass, new THREE.CircleGeometry(0.31, 24).rotateX(Math.PI / 2), [apex[0], apex[1] - 0.47, apex[2]]);
    at.pile.put(at.kit.bronze, bezel(0.46, 20, 0.12).rotateX(Math.PI), [apex[0], apex[1] - 0.4, apex[2]]);
  }
  const seal = new THREE.Mesh(new THREE.CircleGeometry(0.85, 28).rotateX(-Math.PI / 2), plain ? at.kit.seals : at.kit.seals.clone());
  if (!plain) {
    seal.material.color.set(lampTint(centre[0], centre[1])).lerp(new THREE.Color('#D8BC84'), 0.8).multiplyScalar(at.id === 'west' ? 1.9 : 1.15);   // paler in the west, where the lamp's pool lies round it
    seal.renderOrder = 3;                             // over the lamp's pool, never lit up by it
  }
  const uv = seal.geometry.attributes.uv;
  const cell = o.seal ?? 0;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) + (cell % 2)) / 2, (uv.getY(i) + 1 - Math.floor(cell / 2)) / 2);
  seal.position.set(centre[0], y + 0.012, centre[1]);
  seal.rotation.y = centre[0] * 0.7;
  at.group.add(seal);
  const lamp = new THREE.PointLight(lampTint(centre[0], centre[1]), o.lamp ?? 1.6, 11, 1);
  lamp.position.set(apex[0], apex[1] - 0.8, apex[2]);
  at.group.add(lamp);
  at.lamps.push(lamp);
  return faces;
}

///////////////
// Features
///////////////

// The shaft in the middle of the loop: a well of roundels dropping out of sight and climbing out
// of sight, crossed by walkways far below and far above, with the mouths of other corridors in
// its walls. It is seen from the balcony off the hub.
const SHAFT = { at: laid(0, -24.5), r: 5.6 * G, gap: R + 0.05, sill: A + R + 0.2 };  // its middle, its round wall, and the half width and height of the balcony's opening in it
function shaft(at) {
  const [cx, cz] = SHAFT.at;
  const r = SHAFT.r;
  const rows = [-44, -32, -22, -14, -8, -3.5, 0, SHAFT.sill, 6, 11, 17, 25, 35, 46];
  const around = 40;
  const gap = Math.asin(SHAFT.gap / r);
  const fade = (h) => Math.max(0.06, Math.exp(-(((h - 1) / 9) ** 2))) + (h < -20 ? 0.7 * Math.exp(-(((h + 44) / 10) ** 2)) : 0);
  const ids = rows.map((h) => {
    const ring = [];
    for (let k = 0; k <= around; k += 1) {
      const a = Math.PI + (k / around) * TAU;
      const p = [cx + r * Math.sin(a), LEVEL + h, cz + r * Math.cos(a)];
      ring.push(at.walls.vertex(p, [-Math.sin(a), 0, -Math.cos(a)], [(k * r * TAU) / around / TILE[0] / 2, h / TILE[1] / 2], fade(h) * 0.9));
    }
    return ring;
  });
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let k = 0; k < around; k += 1) {
      const a = Math.PI + ((k + 0.5) / around) * TAU;
      if (rows[i] === 0 && Math.abs(a - TAU) < gap + 0.05) continue;
      at.walls.tri(ids[i][k], ids[i + 1][k], ids[i][k + 1]);
      at.walls.tri(ids[i][k + 1], ids[i + 1][k], ids[i + 1][k + 1]);
    }
  }
  // The mouths of other corridors, dark, each with a lit rim.
  const mouths = [[0.9, -8], [2.3, -8], [3.6, -8], [5.2, -8], [1.6, 11], [3.0, 11], [4.4, 11], [5.6, 11], [2.0, -22], [4.6, -22], [0.4, 17], [3.4, 17]];
  for (const [a, h] of mouths) {
    const n = [-Math.sin(a), -Math.cos(a)];
    const where = [cx + r * Math.sin(a) + n[0] * 0.03, LEVEL + h, cz + r * Math.cos(a) + n[1] * 0.03];
    const m = standing(where, n);
    const inner = outline('tube').map(([p, q]) => new THREE.Vector2(p * 0.9, q * 0.9 + 0.06));
    const dark = new THREE.ShapeGeometry(new THREE.Shape(inner), 1).applyMatrix4(m);
    at.pile.put(at.kit.dark, dark, [0, 0, 0]);
    const rim = new THREE.Shape(outline('tube').map(([p, q]) => new THREE.Vector2(p, q)));
    rim.holes.push(new THREE.Path(inner));
    at.glass.add(new THREE.ShapeGeometry(rim, 1), m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.005)), 1.4 * fade(h));
  }
  // Walkways across, far below and far above, with lamps along them.
  for (const [h, turn] of [[-8, 0.5], [11, 2.1], [-22, 1.2]]) {
    const length = r * 2;
    const deck = new THREE.BoxGeometry(1.3, 0.14, length);
    at.pile.put(at.mats.iron, deck, [cx, LEVEL + h - 0.07, cz], [0, turn, 0]);
    for (const k of [-1, 1]) {
      const rail = new THREE.BoxGeometry(0.05, 0.05, length);
      at.pile.put(at.mats.brass, rail, [cx + Math.cos(turn) * 0.62 * k, LEVEL + h + 0.95, cz - Math.sin(turn) * 0.62 * k], [0, turn, 0]);
    }
    for (let i = 1; i < 8; i += 1) {
      const u = (i / 8 - 0.5) * length;
      const dot = new THREE.BoxGeometry(0.08, 0.04, 0.08);
      at.glass.add(dot, new THREE.Matrix4().setPosition(cx + Math.sin(turn) * u, LEVEL + h + 0.02, cz + Math.cos(turn) * u), 2 * fade(h));
    }
  }
  // Ledges round the walls, every few storeys.
  for (const h of [-16, -5.5, 5.2, 14]) {
    const ledge = new THREE.TorusGeometry(r - 0.25, 0.18, 3, 32).rotateX(Math.PI / 2);
    at.pile.put(at.mats.bronze, ledge, [cx, LEVEL + h, cz]);
    const lights = new THREE.RingGeometry(r - 0.5, r - 0.42, 32, 1).rotateX(-Math.PI / 2);
    at.glass.add(lights, new THREE.Matrix4().setPosition(cx, LEVEL + h + 0.19, cz), 2.0 * fade(h) + 0.2);
  }
  // The glow of the engine far below and a pale light far above.
  at.glass.add(new THREE.CircleGeometry(r, 32).rotateX(-Math.PI / 2), new THREE.Matrix4().setPosition(cx, LEVEL - 43, cz), 1.1);
  at.glass.add(new THREE.CircleGeometry(r, 32).rotateX(Math.PI / 2), new THREE.Matrix4().setPosition(cx, LEVEL + 45, cz), 0.5);
  // Cables hanging down through it.
  for (const [ox, oz, sway] of [[-2.2, 1.4, 0.6], [2.4, -1.6, -0.8]]) {
    const pts = [];
    for (let i = 0; i <= 10; i += 1) {
      const h = 44 - i * 9;
      pts.push(new THREE.Vector3(cx + ox + Math.sin(i * 0.7) * sway, LEVEL + h, cz + oz + Math.cos(i * 0.5) * sway));
    }
    at.pile.put(at.mats.iron, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.07, 4, false), [0, 0, 0]);
  }
}

// A railing across a corridor's end, at `where` looking along `look`.
function railing(at, where, look, half = 1.0) {
  const across = [look[1], -look[0]];
  for (const h of [0.5, 1.0]) {
    const bar = new THREE.CylinderGeometry(0.03, 0.03, half * 2, 6).rotateZ(Math.PI / 2);
    at.pile.put(at.mats.brass, bar, [where[0], where[1] + h, where[2]], [0, Math.atan2(across[0], across[1]) + Math.PI / 2, 0]);
  }
  for (let k = -2; k <= 2; k += 1) {
    const post = new THREE.CylinderGeometry(0.025, 0.025, 1.0, 6);
    at.pile.put(at.mats.brass, post, [where[0] + across[0] * k * half * 0.48, where[1] + 0.5, where[2] + across[1] * k * half * 0.48]);
  }
}

// The end of a corridor: a face across it with a door, or with a gate. The gate stands open, its
// two leaves swung back against the stair's walls, under a plate saying where it goes. Returns
// the door's holder, or null.
function ending(at, where, look, kind, b) {
  if (kind === 'gate') {
    // The arch is the corridor's whole floor wide, so the stair is walked up its middle clear of both leaves.
    const wide = FLOOR * 2;
    const hole = outline('arch', wide);
    face(at, where, look, END.half, END.tall, hole);
    reveal(at, where, look, hole, 0.12, at.mats.bronze);
    const across = [look[1], -look[0]];
    const hung = wide / 2 - 0.03;  // the hinges, just in from the arch's sides
    for (const side of [-1, 1]) {
      // A leaf hinged at the arch's side, swung through flat back along the stair's wall.
      const hinge = [where[0] + across[0] * side * hung - look[0] * 0.14, where[2] + across[1] * side * hung - look[1] * 0.14];
      const out = [-look[0], -look[1]];
      for (let k = 0; k <= 4; k += 1) {
        const s = k * 0.21;
        const h = A + Math.sqrt(R * R - hung * hung) - 0.08;
        const bar = new THREE.CylinderGeometry(0.02, 0.02, h, 5);
        at.pile.put(at.kit.iron, bar, [hinge[0] + out[0] * s, where[1] + h / 2, hinge[1] + out[1] * s]);
      }
      for (const h of [0.15, 1.05, 2.0]) {
        const bar = new THREE.BoxGeometry(0.03, 0.05, 0.86);
        at.pile.put(at.kit.iron, bar, [hinge[0] + out[0] * 0.42, where[1] + h, hinge[1] + out[1] * 0.42], [0, Math.atan2(out[0], out[1]), 0]);
      }
    }
    // The plate, hung from the arch's crown on two short rods.
    const sign = new THREE.Group();
    sign.matrixAutoUpdate = false;
    sign.matrix.copy(standing([where[0] + look[0] * 0.02, where[1], where[2] + look[1] * 0.02], look));
    at.group.add(sign);
    plate(sign, at.kit, ['UPPER CORRIDORS'], [0, A + R - 0.3, 0], 0.88);
    for (const k of [-1, 1]) {
      const rod = new THREE.CylinderGeometry(0.008, 0.008, 0.26, 4);
      at.pile.put(at.mats.brass, rod, [where[0] + look[0] * 0.02 + across[0] * k * 0.36, where[1] + A + R - 0.12, where[2] + look[1] * 0.02 + across[1] * k * 0.36]);
    }
    return null;
  }
  const w = b.w ?? 1.2;
  const t = b.t ?? 2.2;
  const hole = outline('door', w, t);
  face(at, where, look, END.half, END.tall, hole);
  return door(at, where, look, w, t, b);
}

///////////////
// Behind the doors
///////////////

// A number from 0 to 1 that is always the same for the same `n`.
const scatter = (n) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// Stars on a dark sky, for the observatory's dome.
function starry(pen, w, h, seed, top = '#0A1030', bottom = '#1A1440') {
  const sky = pen.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, top);
  sky.addColorStop(1, bottom);
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i += 1) {
    const r = scatter(seed + i * 3.1) ** 3 * 2.2 + 0.4;
    pen.fillStyle = `rgba(255,${230 + Math.round(scatter(seed + i) * 25)},${200 + Math.round(scatter(i + 9) * 55)},${0.5 + scatter(seed + i * 7) * 0.5})`;
    disc(pen, scatter(seed + i * 1.7) * w, scatter(seed + i * 2.3) * h, r);
  }
}

// The back walls of the rooms behind the doors, each a canvas of its own: [id, draw(pen, w, h)].
const BACKS = {
  observatory(pen, w, h) {
    starry(pen, w, h, 4);
    const glowing = pen.createRadialGradient(w * 0.3, h * 0.35, 0, w * 0.3, h * 0.35, w * 0.4);
    glowing.addColorStop(0, 'rgba(160,90,220,0.45)');
    glowing.addColorStop(0.5, 'rgba(60,160,200,0.18)');
    glowing.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = glowing;
    pen.fillRect(0, 0, w, h);
    // A ringed planet and its moon, seen through the dome.
    pen.fillStyle = '#E8B070';
    disc(pen, w * 0.68, h * 0.3, w * 0.09);
    pen.fillStyle = 'rgba(80,40,20,0.35)';
    pen.fillRect(w * 0.59, h * 0.29, w * 0.18, h * 0.015);
    pen.strokeStyle = 'rgba(255,230,190,0.85)';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.ellipse(w * 0.68, h * 0.3, w * 0.17, w * 0.035, -0.25, 0, TAU);
    pen.stroke();
    pen.fillStyle = '#D8DCE8';
    disc(pen, w * 0.86, h * 0.14, w * 0.025);
    // The dome's brass ribs, meeting overhead, and its rim.
    pen.strokeStyle = '#B8903E';
    pen.lineWidth = 6;
    for (let k = -3; k <= 3; k += 1) {
      pen.beginPath();
      pen.moveTo(w / 2, -h * 0.4);
      pen.quadraticCurveTo(w / 2 + k * w * 0.2, h * 0.3, w / 2 + k * w * 0.32, h);
      pen.stroke();
    }
    pen.fillStyle = '#3A2A18';
    pen.fillRect(0, h * 0.86, w, h * 0.14);
    pen.fillStyle = '#B8903E';
    pen.fillRect(0, h * 0.86, w, 6);
  },
  greenhouse(pen, w, h) {
    const air = pen.createLinearGradient(0, 0, 0, h);
    air.addColorStop(0, '#CFF0B0');
    air.addColorStop(0.6, '#4E9A4A');
    air.addColorStop(1, '#1E4A22');
    pen.fillStyle = air;
    pen.fillRect(0, 0, w, h);
    // Leaves pressed against the glass from outside.
    for (let i = 0; i < 70; i += 1) {
      const x = scatter(i * 2.7) * w;
      const y = h * 0.3 + scatter(i * 5.3) * h * 0.7;
      const a = scatter(i * 1.9) * TAU;
      const l = 20 + scatter(i * 3.3) * 50;
      pen.fillStyle = `rgba(${20 + Math.round(scatter(i) * 40)},${70 + Math.round(scatter(i * 4) * 90)},${30 + Math.round(scatter(i * 6) * 30)},0.85)`;
      pen.beginPath();
      pen.ellipse(x, y, l, l * 0.28, a, 0, TAU);
      pen.fill();
    }
    // The glazing bars.
    pen.strokeStyle = '#E8F0E0';
    pen.lineWidth = 7;
    for (let k = 0; k <= 4; k += 1) {
      pen.beginPath();
      pen.moveTo((k * w) / 4, 0);
      pen.lineTo((k * w) / 4, h);
      pen.stroke();
    }
    for (let k = 0; k <= 5; k += 1) {
      pen.beginPath();
      pen.moveTo(0, (k * h) / 5);
      pen.lineTo(w, (k * h) / 5);
      pen.stroke();
    }
  },
  squash(pen, w, h) {
    pen.fillStyle = '#F2F0EA';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(30,30,30,0.5)';
    for (let i = 0; i < 40; i += 1) disc(pen, scatter(i * 3.7) * w, h * 0.25 + scatter(i * 1.3) * h * 0.55, 2 + scatter(i) * 3);
    pen.fillStyle = '#C8201C';
    pen.fillRect(0, h * 0.06, w, 8);                // the out line
    pen.fillRect(0, h * 0.5, w, 7);                 // the service line
    pen.fillRect(0, h * 0.8, w, 8);                 // the top of the tin
    pen.fillStyle = '#D8D4CC';
    pen.fillRect(0, h * 0.8 + 8, w, h * 0.2);
  },
  kitchen(pen, w, h) {
    pen.fillStyle = '#6A4A2E';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = 'rgba(30,18,8,0.7)';
    pen.lineWidth = 3;
    for (let k = 1; k < 6; k += 1) {
      pen.beginPath();
      pen.moveTo((k * w) / 6, 0);
      pen.lineTo((k * w) / 6, h);
      pen.stroke();
    }
    // A rail of pegs, a duffel coat, an umbrella and a cricket jumper.
    pen.fillStyle = '#B8903E';
    pen.fillRect(w * 0.08, h * 0.2, w * 0.84, 10);
    pen.fillStyle = '#4A3A30';
    pen.fillRect(w * 0.16, h * 0.22, w * 0.22, h * 0.45);
    pen.fillStyle = '#1A2A4A';
    pen.beginPath();
    pen.moveTo(w * 0.5, h * 0.22);
    pen.lineTo(w * 0.46, h * 0.68);
    pen.lineTo(w * 0.54, h * 0.68);
    pen.fill();
    pen.fillStyle = '#EDE6D2';
    pen.fillRect(w * 0.64, h * 0.22, w * 0.2, h * 0.3);
    pen.fillStyle = '#4A6A3A';
    pen.fillRect(w * 0.64, h * 0.24, w * 0.2, 6);
  },
  art(pen, w, h) {
    pen.fillStyle = '#5A1E22';
    pen.fillRect(0, 0, w, h);
    const frames = [[0.08, 0.12, 0.38, 0.4, '#3A5A8A'], [0.54, 0.08, 0.38, 0.5, '#D8A040'], [0.12, 0.6, 0.3, 0.28, '#2A6A4A'], [0.5, 0.66, 0.42, 0.24, '#8A3A6A']];
    for (const [x, y, fw, fh, color] of frames) {
      pen.fillStyle = '#C8A048';
      pen.fillRect(x * w - 8, y * h - 8, fw * w + 16, fh * h + 16);
      pen.fillStyle = color;
      pen.fillRect(x * w, y * h, fw * w, fh * h);
      pen.fillStyle = 'rgba(255,240,200,0.5)';
      disc(pen, (x + fw * 0.6) * w, (y + fh * 0.35) * h, fh * h * 0.16);
    }
  },
  sickbay(pen, w, h) {
    pen.fillStyle = '#DDE6E2';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(w * 0.1, h * 0.62, w * 0.8, h * 0.12);
    pen.fillStyle = '#9AA8B0';
    pen.fillRect(w * 0.1, h * 0.74, w * 0.04, h * 0.2);
    pen.fillRect(w * 0.86, h * 0.74, w * 0.04, h * 0.2);
    pen.strokeStyle = '#3A9A6A';
    pen.lineWidth = 4;
    pen.beginPath();
    for (let x = 0; x < w * 0.6; x += 4) pen.lineTo(w * 0.2 + x, h * 0.3 - (x % 60 < 8 ? 40 : 0));
    pen.stroke();
  },
  bathroom(pen, w, h) {
    pen.fillStyle = '#E8EEF2';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = 'rgba(120,150,170,0.5)';
    pen.lineWidth = 2;
    for (let y = 0; y < h; y += 26) for (let x = (y / 26) % 2 ? 13 : 0; x < w; x += 26) pen.strokeRect(x, y, 26, 26);
    pen.fillStyle = '#FFFFFF';
    pen.beginPath();
    pen.ellipse(w * 0.5, h * 0.72, w * 0.38, h * 0.12, 0, 0, Math.PI);
    pen.fill();
    pen.fillStyle = '#B8903E';
    for (const x of [0.2, 0.8]) disc(pen, w * x, h * 0.9, 8);
  },
  reconfiguration(pen, w, h) {
    pen.fillStyle = '#0E2A4A';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#8AC8FF';
    pen.lineWidth = 2;
    for (let k = 1; k <= 7; k += 1) {
      const s = 1 - k * 0.12;
      pen.strokeRect(w * (0.5 - s * 0.45) + k * 6, h * (0.5 - s * 0.45), w * s * 0.9, h * s * 0.9);
    }
    gallifreyan(pen, w * 0.5, h * 0.5, w * 0.14, '#BFE4FF', 6);
  },
  laundry(pen, w, h) {
    pen.fillStyle = '#C8C0B0';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#5A4A3A';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(0, h * 0.24);
    pen.quadraticCurveTo(w / 2, h * 0.3, w, h * 0.24);
    pen.stroke();
    const shirts = ['#FFFFFF', '#3A6AB0', '#C8402E', '#E8D8B0'];
    shirts.forEach((color, k) => {
      pen.fillStyle = color;
      pen.fillRect(w * (0.08 + k * 0.23), h * 0.27, w * 0.17, h * 0.3);
    });
  },
  starcharts(pen, w, h) {
    starry(pen, w, h, 11, '#101828', '#18203A');
    pen.strokeStyle = 'rgba(200,220,255,0.7)';
    pen.lineWidth = 1.5;
    for (let k = 0; k < 4; k += 1) ring(pen, w * (0.25 + (k % 2) * 0.5), h * (0.3 + Math.floor(k / 2) * 0.4), w * 0.18);
    pen.beginPath();
    for (let i = 0; i < 9; i += 1) pen.lineTo(scatter(i * 9.1) * w, scatter(i * 4.4) * h);
    pen.stroke();
  },
};

// The rooms behind the metal doors, walked into through the leaf: a throat the door's width, then
// a room with its own walls, ceiling and floor at the corridor's level, each lit by its own walls
// and shown only while its door stands open. Each is built in the door's own coordinates: +z back
// toward the corridor, the leaf's hinge line at z = 0, the room running off along -z, on exactly
// the floors plan.js's CLOSETS gives it.
const FRONT = 0.5;                                    // where the throat ends and the room begins
const FLOOR_UP = 0.004;                               // the floor stands just clear of the corridor's, which runs under the throat
const TONES = {                                       // wall, floor and ceiling of each room
  art: ['#E6DCC8', '#6A5238', '#F2EADA'],
  sickbay: ['#DCE8E4', '#B8C8C4', '#F2F6F4'],
  observatory: ['#232A5A', '#2A1E14', '#10143A'],
  bathroom: ['#CCE0E0', '#E6E2DA', '#F0F4F2'],
  reconfiguration: ['#2E4450', '#1C2A30', '#3A545C'],
  squash: ['#E4E2DC', '#C8A878', '#EDEBE4'],
  laundry: ['#D8D0BC', '#9A9484', '#ECE6D6'],
  greenhouse: ['#86AE7A', '#5A3420', '#CFE6D8'],
  kitchen: ['#8A6A44', '#3A2818', '#A8885C'],
  starcharts: ['#1C2444', '#241A12', '#0E1430'],
};
const shade = (color, k) => new THREE.Color(color).multiplyScalar(k).getStyle();

// A wall's drawing: the stars of the observatory and the star-chart room, the leaves of the greenhouse.
function wallMap(id) {
  if (id === 'observatory') return canvasTex(128, 128, (pen, w, h) => starry(pen, w, h, 21));
  if (id === 'starcharts') return canvasTex(128, 128, (pen, w, h) => starry(pen, w, h, 33, '#10183A', '#1C2650'));
  if (id === 'greenhouse') return canvasTex(128, 128, (pen, w, h) => BACKS.greenhouse(pen, w, h));
  return null;
}

// The throat through a door: its two jambs, ceiling and floor, from the leaf back to FRONT.
function throat(pile, wallMat, floorMat, ceilMat, w, t) {
  const run = FRONT;
  pile.put(wallMat, new THREE.PlaneGeometry(run, t).rotateY(Math.PI / 2), [-w / 2, t / 2, -run / 2]);
  pile.put(wallMat, new THREE.PlaneGeometry(run, t).rotateY(-Math.PI / 2), [w / 2, t / 2, -run / 2]);
  pile.put(ceilMat, new THREE.PlaneGeometry(w, run).rotateX(Math.PI / 2), [0, t, -run / 2]);
  pile.put(floorMat, new THREE.PlaneGeometry(w, run).rotateX(-Math.PI / 2), [0, FLOOR_UP, -run / 2]);
}

function closet(at, holder, id) {
  const c = CLOSETS[id];
  const room = new THREE.Group();
  room.matrixAutoUpdate = false;
  room.matrix.copy(holder.frame);
  room.visible = false;
  at.group.add(room);
  holder.room = id === 'glass' ? glassWalk(room, at, c) : chamber(room, at, id, c);
  return holder.room;
}

function chamber(room, at, id, c) {
  const wall = ROOM_HALF + 0.3;
  const deep = c.deep;
  const tall = Math.max(c.t + 0.5, 2.7);
  const w = c.w;
  const [wallTone, floorTone, ceilTone] = TONES[id];
  const map = wallMap(id);
  const long = deep - FRONT;
  const mid = -(FRONT + deep) / 2;
  const base = lit(wallTone, wallTone, 0.62);
  const sides = map ? lit('#FFFFFF', '#FFFFFF', 0.75, { map }) : base;
  const floorMat = lit(floorTone, floorTone, id === 'squash' ? 0.55 : 0.42);
  const ceilMat = lit(ceilTone, ceilTone, id === 'observatory' || id === 'starcharts' ? 0.9 : 0.7);
  const backMat = lit('#FFFFFF', '#FFFFFF', 0.75, { map: canvasTex(256, Math.round(256 * (tall / (wall * 2))), (pen, pw, ph) => BACKS[id](pen, pw, ph)) });
  const pile = heap(room);
  throat(pile, base, floorMat, ceilMat, w, c.t);
  pile.put(floorMat, new THREE.PlaneGeometry(wall * 2, long).rotateX(-Math.PI / 2), [0, FLOOR_UP, mid]);
  pile.put(ceilMat, new THREE.PlaneGeometry(wall * 2, long).rotateX(Math.PI / 2), [0, tall, mid]);
  pile.put(sides, new THREE.PlaneGeometry(long, tall).rotateY(Math.PI / 2), [-wall, tall / 2, mid]);
  pile.put(sides, new THREE.PlaneGeometry(long, tall).rotateY(-Math.PI / 2), [wall, tall / 2, mid]);
  pile.put(backMat, new THREE.PlaneGeometry(wall * 2, tall), [0, tall / 2, -deep]);
  // The wall the throat goes through: the two sides of it and the lintel over, facing into the room.
  const side = wall - w / 2;
  pile.put(base, new THREE.PlaneGeometry(side, tall).rotateY(Math.PI), [-(wall + w / 2) / 2, tall / 2, -FRONT]);
  pile.put(base, new THREE.PlaneGeometry(side, tall).rotateY(Math.PI), [(wall + w / 2) / 2, tall / 2, -FRONT]);
  pile.put(base, new THREE.PlaneGeometry(w, tall - c.t).rotateY(Math.PI), [0, (tall + c.t) / 2, -FRONT]);
  // A skirting and a picture rail round the walls, in the room's darker tone, and a lamp panel overhead.
  const trim = lit(shade(wallTone, 0.55), shade(wallTone, 0.55), 0.5, { metal: 0.3 });
  for (const s of [-1, 1]) {
    pile.put(trim, new THREE.BoxGeometry(0.03, 0.14, long), [s * (wall - 0.015), 0.07, mid]);
    pile.put(trim, new THREE.BoxGeometry(0.03, 0.05, long), [s * (wall - 0.015), tall - 0.25, mid]);
    pile.put(trim, new THREE.BoxGeometry((wall - w / 2) * 2 / 2, 0.14, 0.03), [s * (wall + w / 2) / 2, 0.07, -FRONT + 0.015]);
  }
  pile.put(trim, new THREE.BoxGeometry(wall * 2, 0.14, 0.03), [0, 0.07, -deep + 0.015]);
  pile.put(basic(shade(ceilTone, 1.05)), new THREE.PlaneGeometry(0.7, 0.5).rotateX(Math.PI / 2), [0, tall - 0.01, mid]);
  // Roundels in the side walls, the finned frames round their ringed lenses.
  const round = roundel(0.17);
  const frames = heap(room);
  const lenses = heap(room);
  const count = id === 'reconfiguration' ? 3 : 2;
  for (let k = 0; k < count; k += 1) {
    const z = -FRONT - 0.5 - (k * (long - 1.0)) / Math.max(1, count - 1);
    for (const s of [-1, 1]) {
      frames.put(at.mats.fins, round.frame, [s * (wall - 0.002), 1.55, z], [0, -s * Math.PI / 2, 0]);
      lenses.put(at.mats.lens, round.lens, [s * (wall - 0.002), 1.55, z], [0, -s * Math.PI / 2, 0]);
    }
  }
  frames.done();
  lenses.done();
  pile.done();
  // Coral ribs over the ceiling, as the corridors carry them.
  for (let k = 0; k < 2; k += 1) {
    const z = mid + (k - 0.5) * (long * 0.55);
    coral(room, [[-wall + 0.03, tall - 0.25, z], [-wall * 0.5, tall - 0.06, z], [0, tall - 0.02, z], [wall * 0.5, tall - 0.06, z], [wall - 0.03, tall - 0.25, z]], 0.06, 0.06, k % 2 ? at.mats.coralDark : at.mats.coral, 10, 5, k * 3.1 + c.deep);
  }
  const made = { group: room, deep, half: wall, tall };
  FILL[id]?.(room, made, at.mats);
  return made;
}

// The glass door's corridor: a walled-in way of glass panes in brass frames, `wide` either side of
// its middle, over a floor with lamps let in, the night outside and a lit way on at its end. It
// stands inside the round wall of the corridor that goes on behind the door, its roof's edges
// just under it.
function glassWalk(room, at, c) {
  const wall = c.wide;
  const tall = A + Math.sqrt(R * R - wall * wall) - 0.02;
  const deep = c.deep;
  const mid = -(FRONT + deep) / 2;
  const long = deep - FRONT;
  const dark = lit('#1C2A34', '#1C2A34', 0.4, { metal: 0.4 });
  const floorMat = lit('#FFFFFF', '#FFFFFF', 0.6, { metal: 0.3, map: canvasTex(64, 256, (pen, w, h) => {
    pen.fillStyle = '#26343E';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#6AC0D8';
    pen.fillRect(w * 0.08, 0, 3, h);
    pen.fillRect(w * 0.92 - 3, 0, 3, h);
    pen.fillStyle = '#42586A';
    for (let y = 0; y < h; y += 32) pen.fillRect(0, y, w, 2);
  }) });
  const pile = heap(room);
  throat(pile, dark, floorMat, dark, c.w, c.t);
  pile.put(floorMat, new THREE.PlaneGeometry(wall * 2, long).rotateX(-Math.PI / 2), [0, FLOOR_UP, mid]);
  const front = (c.w / 2);
  pile.put(dark, new THREE.PlaneGeometry(wall - front, tall).rotateY(Math.PI), [-(wall + front) / 2, tall / 2, -FRONT]);
  pile.put(dark, new THREE.PlaneGeometry(wall - front, tall).rotateY(Math.PI), [(wall + front) / 2, tall / 2, -FRONT]);
  pile.put(dark, new THREE.PlaneGeometry(c.w, tall - c.t).rotateY(Math.PI), [0, (tall + c.t) / 2, -FRONT]);
  // Brass frames: posts every metre, rails at the foot, the waist and the head, hoops overhead.
  const brass = at.mats.brass;
  const posts = Math.floor(long / 1.0);
  for (let k = 0; k <= posts; k += 1) {
    const z = -FRONT - (k * long) / posts;
    for (const s of [-1, 1]) pile.put(brass, new THREE.BoxGeometry(0.05, tall, 0.05), [s * wall, tall / 2, z]);
    pile.put(brass, new THREE.BoxGeometry(wall * 2, 0.05, 0.05), [0, tall, z]);
  }
  for (const s of [-1, 1]) {
    for (const y of [0.06, 1.0, tall - 0.03]) pile.put(brass, new THREE.BoxGeometry(0.04, 0.05, long), [s * wall, y, mid]);
  }
  // Lamps in the ceiling, one to each bay.
  for (let k = 0; k < posts; k += 1) {
    const z = -FRONT - ((k + 0.5) * long) / posts;
    pile.put(basic('#DFF6FF'), new THREE.PlaneGeometry(0.4, 0.22).rotateX(Math.PI / 2), [0, tall - 0.01, z]);
  }
  pile.done();
  const pane = basic('#9FE8FF', { opacity: 0.13, side: THREE.DoubleSide });
  pane.depthWrite = false;
  for (const s of [-1, 1]) {
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(long, tall).rotateY(s * Math.PI / 2), pane);
    glass.position.set(s * wall, tall / 2, mid);
    room.add(glass);
  }
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(wall * 2, long).rotateX(Math.PI / 2), pane);
  roof.position.set(0, tall, mid);
  room.add(roof);
  // The night outside the glass: a shell round the walk, and the way on lit at the far end. The
  // shell's face across the door's plane has the doorway cut out of it, so the owner walks through
  // the doorway and not through the night, and looking back from the walk sees the corridor.
  const night = basic('#FFFFFF', { side: THREE.BackSide });
  night.map = canvasTex(256, 128, (pen, w, h) => starry(pen, w, h, 51, '#04061C', '#120C34'));
  const box = new THREE.BoxGeometry(wall * 2 + 5, tall + 5, long + 3);
  const across = box.groups[4];
  box.setIndex([...box.index.array].filter((_, i) => i < across.start || i >= across.start + across.count));
  box.clearGroups();
  const shell = new THREE.Mesh(box, night);
  shell.position.set(0, tall / 2, mid - 1.0);
  room.add(shell);
  const [sx, sy] = [wall + 2.5, tall / 2 + (tall + 5) / 2];
  const cut = new THREE.Shape([[-sx, -2.5], [sx, -2.5], [sx, sy], [-sx, sy]].map(([p, q]) => new THREE.Vector2(p, q)));
  cut.holes.push(new THREE.Path(outline('door', c.w, c.t).map(([p, q]) => new THREE.Vector2(p, q))));
  const doorway = new THREE.Mesh(new THREE.ShapeGeometry(cut, 4), night);
  doorway.position.z = mid - 1.0 + (long + 3) / 2;
  room.add(doorway);
  const onward = basic('#FFFFFF');
  onward.map = canvasTex(64, 128, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h * 0.55, 2, w / 2, h * 0.55, h * 0.6);
    g.addColorStop(0, 'rgba(255,248,220,1)');
    g.addColorStop(0.45, 'rgba(255,200,130,0.8)');
    g.addColorStop(1, 'rgba(60,30,40,1)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  const end = new THREE.Mesh(new THREE.PlaneGeometry(wall * 2, tall), onward);
  end.position.set(0, tall / 2, -deep - 0.02);
  room.add(end);
  return { group: room, deep, half: wall, tall };
}

// A material lit mostly by itself, as nothing lights the rooms behind the doors.
function lit(color, glowColor, ei = 0.55, o = {}) {
  const material = std(color, { rough: 0.5, metal: o.metal ?? 0.1, emissive: glowColor, ei, flat: false, side: o.side, opacity: o.opacity });
  if (o.map) {
    material.map = o.map;
    material.emissiveMap = o.map;
  }
  return material;
}

// What stands in each room, in its own coordinates (see closet()).
const FILL = {
  art(room, { deep, half }) {
    const frame = lit('#B88A3C', '#4A3410', 0.6, { metal: 0.5 });
    const plinth = lit('#EDE8DC', '#5A5850', 0.5);
    const bronze = lit('#9A6A3A', '#3A2410', 0.6, { metal: 0.6 });
    const pile = heap(room);
    const skies = ['#2A3A6A', '#C8603A', '#3A6A58'];
    [-1, 1].forEach((s) => {
      [-1.0, -1.6, -2.2].forEach((z, k) => {
        if (z < -deep + 0.3) return;
        const seed = (k + (s > 0 ? 1 : 0)) % 3;
        pile.put(frame, new THREE.BoxGeometry(0.03, 0.62, 0.5), [s * (half - 0.03), 1.45, z]);
        pile.put(frame, new THREE.BoxGeometry(0.05, 0.03, 0.18), [s * (half - 0.07), 1.8, z]);
        pile.put(frame, new THREE.BoxGeometry(0.02, 0.02, 0.16), [s * (half - 0.04), 1.8, z], [0, 0, 0]);
        const canvas = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.52), new THREE.MeshBasicMaterial({ map: canvasTex(96, 128, (pen, w, h) => {
          const sky = pen.createLinearGradient(0, 0, 0, h);
          sky.addColorStop(0, skies[seed]);
          sky.addColorStop(1, '#E8C888');
          pen.fillStyle = sky;
          pen.fillRect(0, 0, w, h);
          pen.fillStyle = '#FFF0C0';
          disc(pen, w * (0.3 + 0.4 * scatter(seed + k)), h * 0.3, w * 0.1);
          ['#4A5A48', '#2E3E34', '#1A2A24'].forEach((tone, i) => {
            pen.fillStyle = tone;
            pen.beginPath();
            pen.moveTo(0, h);
            pen.lineTo(0, h * (0.62 + i * 0.1));
            pen.quadraticCurveTo(w * (0.3 + 0.2 * scatter(seed + i)), h * (0.48 + i * 0.1), w, h * (0.64 + i * 0.1));
            pen.lineTo(w, h);
            pen.fill();
          });
        }), toneMapped: false }));
        canvas.position.set(s * (half - 0.047), 1.45, z);
        canvas.rotation.y = -s * Math.PI / 2;
        room.add(canvas);
      });
    });
    // Two plinths at the back, each with a figure on it.
    [-0.55, 0.55].forEach((x, k) => {
      pile.put(plinth, new THREE.BoxGeometry(0.3, 0.9, 0.3), [x, 0.45, -deep + 0.2]);
      pile.put(bronze, new THREE.SphereGeometry(0.1, 10, 8), [x, 1.0, -deep + 0.2], [0, 0, 0], [1, 1.3, 1]);
      pile.put(bronze, new THREE.CylinderGeometry(0.03, 0.09, 0.22, 8), [x, 0.93, -deep + 0.2], [0, 0, 0.1 * (k ? 1 : -1)]);
    });
    pile.done();
  },
  sickbay(room, { deep, half }) {
    const white = lit('#F2F6F4', '#5A6460', 0.5);
    const steel = lit('#B8C4C8', '#3A4448', 0.5, { metal: 0.6 });
    const blanket = lit('#3A6AA0', '#10243A', 0.5);
    const red = lit('#C23A2E', '#6A1810', 0.8);
    const pile = heap(room);
    // A trolley bed at the back, with a blanket, and a cabinet down each wall.
    pile.put(steel, new THREE.BoxGeometry(1.5, 0.05, 0.34), [0, 0.52, -deep + 0.2]);
    pile.put(white, new THREE.BoxGeometry(1.46, 0.1, 0.32), [0, 0.6, -deep + 0.2]);
    pile.put(blanket, new THREE.BoxGeometry(1.0, 0.07, 0.33), [0.22, 0.68, -deep + 0.2]);
    for (const x of [-0.7, 0.7]) for (const z of [-deep + 0.07, -deep + 0.33]) pile.put(steel, new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), [x, 0.25, z]);
    for (const s of [-1, 1]) {
      pile.put(white, new THREE.BoxGeometry(0.26, 1.1, 0.7), [s * (half - 0.14), 0.95, -1.2]);
      pile.put(steel, new THREE.BoxGeometry(0.02, 0.1, 0.5), [s * (half - 0.28), 1.0, -1.2]);
      pile.put(red, new THREE.BoxGeometry(0.01, 0.16, 0.05), [s * (half - 0.275), 1.35, -1.2]);
      pile.put(red, new THREE.BoxGeometry(0.01, 0.05, 0.16), [s * (half - 0.275), 1.35, -1.2]);
      pile.put(steel, new THREE.BoxGeometry(0.2, 0.04, 0.6), [s * (half - 0.14), 1.52, -2.0]);
      for (let k = 0; k < 4; k += 1) pile.put(lit(['#C23A2E', '#3A8A5A', '#E8E4DC', '#C8A040'][k], '#202020', 0.5), new THREE.CylinderGeometry(0.03, 0.03, 0.09 + 0.02 * k, 8), [s * (half - 0.14), 1.58, -1.82 - k * 0.12]);
    }
    // A drip stand with its bag, and a monitor with its trace.
    pile.put(steel, new THREE.CylinderGeometry(0.012, 0.012, 1.7, 6), [0.78, 0.85, -deep + 0.45]);
    pile.put(steel, new THREE.CylinderGeometry(0.1, 0.12, 0.03, 10), [0.78, 0.015, -deep + 0.45]);
    pile.put(lit('#DFF0F4', '#4A6068', 0.6, { opacity: 0.8 }), new THREE.BoxGeometry(0.1, 0.2, 0.04), [0.78, 1.62, -deep + 0.45]);
    pile.done();
    const trace = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.24), new THREE.MeshBasicMaterial({ map: canvasTex(128, 96, (pen, w, h) => {
      pen.fillStyle = '#06140E';
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = '#4AF08A';
      pen.lineWidth = 2;
      pen.beginPath();
      pen.moveTo(0, h * 0.6);
      for (let x = 0; x < w; x += 4) pen.lineTo(x, h * (0.6 - (x % 32 === 12 ? 0.35 : x % 32 === 16 ? -0.2 : 0.02)));
      pen.stroke();
    }), toneMapped: false }));
    trace.position.set(-0.7, 1.45, -deep + 0.03);
    room.add(trace);
  },
  bathroom(room, { deep, half }) {
    const china = lit('#F4F4EE', '#5A5A54', 0.55);
    const brass = lit('#C89C48', '#6A4A18', 0.7, { metal: 0.6 });
    const tile = lit('#9FC8C8', '#2A4444', 0.6);
    const pile = heap(room);
    // A hip bath at the back on its four feet, with taps, a basin on a pedestal and a towel rail.
    pile.put(china, new THREE.CylinderGeometry(0.3, 0.24, 0.42, 14, 1, true).rotateZ(Math.PI / 2), [0, 0.5, -deep + 0.2], [0, 0, 0], [1, 1, 0.55]);
    pile.put(china, new THREE.BoxGeometry(1.5, 0.05, 0.34), [0, 0.3, -deep + 0.2]);
    pile.put(china, new THREE.CylinderGeometry(0.12, 0.12, 0.05, 12).rotateZ(Math.PI / 2), [0.72, 0.5, -deep + 0.2]);
    for (const x of [-0.65, 0.65]) for (const z of [-deep + 0.1, -deep + 0.3]) pile.put(brass, new THREE.SphereGeometry(0.04, 6, 5), [x, 0.2, z], [0, 0, 0], [1, 2, 1]);
    pile.put(brass, new THREE.CylinderGeometry(0.015, 0.015, 0.2, 6), [0.0, 0.85, -deep + 0.04]);
    pile.put(brass, new THREE.CylinderGeometry(0.015, 0.015, 0.12, 6).rotateX(Math.PI / 2), [0.0, 0.95, -deep + 0.1]);
    pile.put(china, new THREE.CylinderGeometry(0.1, 0.07, 0.8, 10), [half - 0.18, 0.4, -1.3]);
    pile.put(china, new THREE.CylinderGeometry(0.2, 0.12, 0.14, 12), [half - 0.18, 0.87, -1.3]);
    pile.put(brass, new THREE.CylinderGeometry(0.012, 0.012, 0.14, 6), [half - 0.06, 1.0, -1.3]);
    pile.put(brass, new THREE.CylinderGeometry(0.014, 0.014, 0.8, 6).rotateX(Math.PI / 2), [-half + 0.08, 1.1, -1.8]);
    pile.put(lit('#E8E0D0', '#5A5648', 0.5), new THREE.BoxGeometry(0.03, 0.5, 0.36), [-half + 0.1, 0.9, -1.85]);
    pile.put(tile, new THREE.BoxGeometry(0.02, 0.9, 1.0), [-half + 0.011, 0.45, -1.3]);
    pile.done();
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.55), new THREE.MeshBasicMaterial({ color: '#BCD8E0', toneMapped: false }));
    glass.position.set(half - 0.021, 1.55, -1.3);
    glass.rotation.y = -Math.PI / 2;
    room.add(glass);
  },
  reconfiguration(room, { deep, half }) {
    const metal = lit('#4A5E68', '#14262E', 0.5, { metal: 0.6 });
    const cyan = basic('#6AE0F0');
    const amber = basic('#FFC060');
    const pile = heap(room);
    // A plinth at the back and a stack of turning rings over it, round a light.
    pile.put(metal, new THREE.CylinderGeometry(0.2, 0.26, 0.5, 12), [0, 0.25, -deep + 0.25]);
    for (let k = 0; k < 3; k += 1) pile.put(cyan, new THREE.TorusGeometry(0.14 + k * 0.06, 0.012, 5, 18).rotateX(Math.PI / 2), [0, 0.75 + k * 0.2, -deep + 0.25]);
    pile.put(amber, new THREE.SphereGeometry(0.07, 10, 8), [0, 0.95, -deep + 0.25]);
    // Wall panels of lit switches and slim columns of light, down both walls.
    for (const s of [-1, 1]) {
      pile.put(metal, new THREE.BoxGeometry(0.06, 1.1, 1.9), [s * (half - 0.04), 1.1, -1.5]);
      for (let r = 0; r < 4; r += 1) for (let q = 0; q < 8; q += 1) pile.put((q + r) % 3 ? cyan : amber, new THREE.BoxGeometry(0.012, 0.04, 0.06), [s * (half - 0.075), 0.7 + r * 0.22, -0.75 - q * 0.22]);
      pile.put(cyan, new THREE.BoxGeometry(0.02, 2.0, 0.03), [s * (half - 0.02), 1.3, -0.62]);
    }
    pile.done();
  },
  laundry(room, { deep, half }) {
    const white = lit('#F2F0EA', '#5A5A56', 0.5);
    const dark = lit('#2A3038', '#0A0E12', 0.4);
    const wicker = lit('#B8884A', '#4A3410', 0.5);
    const pile = heap(room);
    // Two washing machines against the left wall, a basket and an ironing board on the right.
    [-1.1, -1.8].forEach((z) => {
      pile.put(white, new THREE.BoxGeometry(0.3, 0.85, 0.6), [-half + 0.16, 0.425, z]);
      pile.put(dark, new THREE.CylinderGeometry(0.18, 0.18, 0.03, 14).rotateZ(Math.PI / 2), [-half + 0.32, 0.45, z]);
      pile.put(lit('#9ABCCC', '#2A4650', 0.7), new THREE.CylinderGeometry(0.14, 0.14, 0.02, 14).rotateZ(Math.PI / 2), [-half + 0.335, 0.45, z]);
      pile.put(dark, new THREE.BoxGeometry(0.02, 0.08, 0.3), [-half + 0.32, 0.78, z]);
    });
    pile.put(wicker, new THREE.CylinderGeometry(0.2, 0.15, 0.4, 10, 1, true), [half - 0.25, 0.2, -deep + 0.4]);
    pile.put(lit('#F4F0E8', '#5A5850', 0.5), new THREE.CylinderGeometry(0.2, 0.2, 0.05, 10), [half - 0.25, 0.38, -deep + 0.4]);
    pile.put(lit('#6A7A8A', '#202830', 0.5), new THREE.BoxGeometry(0.34, 0.03, 1.1), [half - 0.16, 0.85, -1.2], [0, 0, 0.05]);
    pile.put(dark, new THREE.CylinderGeometry(0.015, 0.015, 0.85, 5), [half - 0.16, 0.42, -0.9]);
    pile.put(dark, new THREE.CylinderGeometry(0.015, 0.015, 0.85, 5), [half - 0.16, 0.42, -1.5]);
    // A line across the room with shirts pegged along it, their hems over head height.
    pile.put(lit('#E8E0D0', '#4A4640', 0.5), new THREE.CylinderGeometry(0.008, 0.008, half * 2 - 0.1, 5).rotateZ(Math.PI / 2), [0, 2.58, -1.5]);
    ['#FFFFFF', '#3A6AB0', '#C8402E', '#E8D8B0', '#F4F0E8'].forEach((color, k) => {
      const shirt = lit(color, color, 0.5, { side: THREE.DoubleSide });
      pile.put(shirt, new THREE.PlaneGeometry(0.32, 0.4), [-0.9 + k * 0.44, 2.36, -1.5]);
      pile.put(shirt, new THREE.PlaneGeometry(0.14, 0.2), [-0.9 + k * 0.44 - 0.2, 2.46, -1.5], [0, 0, 0.5]);
      pile.put(shirt, new THREE.PlaneGeometry(0.14, 0.2), [-0.9 + k * 0.44 + 0.2, 2.46, -1.5], [0, 0, -0.5]);
    });
    pile.done();
  },
  starcharts(room, { deep, half }) {
    const brass = lit('#C89C48', '#6A4A18', 0.7, { metal: 0.6 });
    const oak = lit('#6A4A2A', '#2A1A0A', 0.5);
    const paper = lit('#E8DCC0', '#6A6048', 0.6);
    const pile = heap(room);
    // A chart table at the back, a brass orrery over it, and racks of rolled charts on the walls.
    pile.put(oak, new THREE.BoxGeometry(1.3, 0.05, 0.34), [0, 0.85, -deep + 0.2]);
    for (const x of [-0.58, 0.58]) pile.put(oak, new THREE.BoxGeometry(0.05, 0.85, 0.3), [x, 0.425, -deep + 0.2]);
    pile.put(brass, new THREE.SphereGeometry(0.06, 10, 8), [0, 1.35, -deep + 0.22]);
    for (let k = 0; k < 3; k += 1) pile.put(brass, new THREE.TorusGeometry(0.14 + k * 0.07, 0.007, 4, 20), [0, 1.35, -deep + 0.22], [k * 0.5, k * 0.9, 0.2 * k]);
    pile.put(brass, new THREE.CylinderGeometry(0.01, 0.01, 0.5, 5), [0, 1.1, -deep + 0.22]);
    for (const s of [-1, 1]) {
      pile.put(oak, new THREE.BoxGeometry(0.28, 0.04, 1.8), [s * (half - 0.16), 1.0, -1.5]);
      pile.put(oak, new THREE.BoxGeometry(0.28, 0.04, 1.8), [s * (half - 0.16), 1.5, -1.5]);
      for (let k = 0; k < 7; k += 1) {
        for (const y of [1.06, 1.56]) pile.put(paper, new THREE.CylinderGeometry(0.035, 0.035, 0.24, 7).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), [s * (half - 0.16), y, -0.75 - k * 0.24], [0, 0, 0], [1, 1, 1]);
      }
    }
    pile.done();
    const chart = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTex(256, 64, (pen, w, h) => {
      pen.fillStyle = '#E8DCC0';
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = '#3A3A5A';
      pen.lineWidth = 1;
      for (let k = 0; k < 14; k += 1) ring(pen, scatter(k) * w, scatter(k + 5) * h, 6 + scatter(k + 9) * 16);
      pen.beginPath();
      for (let i = 0; i < 12; i += 1) pen.lineTo(scatter(i * 3.3) * w, scatter(i * 7.7) * h);
      pen.stroke();
    }), toneMapped: false }));
    chart.position.set(0, 0.88, -deep + 0.2);
    room.add(chart);
  },
  observatory(room, { deep }) {
    const brass = lit('#C89C48', '#6A4A18', 0.7, { metal: 0.5 });
    const scope = new THREE.Group();
    scope.position.set(0.78, 1.05, -deep * 0.5);
    scope.rotation.set(0.62, 0.25, 0, 'YXZ');
    room.add(scope);
    const pile = heap(scope);
    pile.put(brass, new THREE.CylinderGeometry(0.055, 0.08, 1.0, 10).rotateX(-Math.PI / 2), [0, 0, -0.2]);
    pile.put(brass, new THREE.CylinderGeometry(0.02, 0.025, 0.12, 6).rotateX(-Math.PI / 2), [0, 0, 0.35]);
    pile.put(brass, new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6).rotateX(-Math.PI / 2), [0, 0.085, -0.05]);
    pile.done();
    const legs = heap(room);
    for (let k = 0; k < 3; k += 1) {
      const a = (k * TAU) / 3 + 0.4;
      const foot = [0.78 + Math.sin(a) * 0.42, 0, -deep * 0.5 + Math.cos(a) * 0.42];
      const top = [0.78, 1.0, -deep * 0.5];
      const mid = [(foot[0] + top[0]) / 2, 0.5, (foot[2] + top[2]) / 2];
      const leg = new THREE.CylinderGeometry(0.014, 0.018, Math.hypot(0.42, 1.0), 5);
      const lean = Math.atan2(0.42, 1.0);
      legs.put(brass, leg, mid, [Math.cos(a) * -lean, 0, Math.sin(a) * lean]);
    }
    legs.done();
  },
  greenhouse(room, { deep, half }) {
    const pot = lit('#A8582E', '#3A1A0A', 0.5);
    const fronds = [lit('#3E9A3A', '#1E5A1A', 0.6, { side: THREE.DoubleSide }), lit('#6ABA4A', '#2A6A1A', 0.6, { side: THREE.DoubleSide })];
    const leaf = new THREE.Shape();
    leaf.moveTo(0, 0);
    leaf.quadraticCurveTo(0.09, 0.3, 0, 0.62);
    leaf.quadraticCurveTo(-0.09, 0.3, 0, 0);
    const blade = new THREE.ShapeGeometry(leaf, 3);
    const pile = heap(room);
    [[-half + 0.3, -deep + 0.35, 1.0], [half - 0.32, -deep + 0.4, 0.8], [half - 0.3, -1.0, 0.65], [-half + 0.3, -1.4, 0.7]].forEach(([x, z, size], n) => {
      pile.put(pot, new THREE.CylinderGeometry(0.17, 0.12, 0.3, 8), [x, 0.15, z], [0, 0, 0], [size, size, size]);
      for (let k = 0; k < 7; k += 1) {
        const a = (k * TAU) / 7 + n;
        pile.put(fronds[k % 2], blade, [x, 0.28 * size, z], [0, a, -0.55 - 0.25 * scatter(k + n * 7)], [size * 1.1, size * (1.0 + 0.4 * scatter(k * 3 + n)), size]);
      }
    });
    pile.done();
  },
  squash(room, made, mats) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), lit('#141414', '#000000', 0));
    room.add(ball);
    made.ball = ball;
    const pile = heap(room);
    const frame = lit('#2A2A2A', '#101010', 0.3);
    pile.put(frame, new THREE.TorusGeometry(0.11, 0.009, 3, 14), [made.half - 0.2, 0.62, -0.3], [0.2, Math.PI / 2, 0], [0.8, 1.25, 1]);
    pile.put(lit('#E8E2D2', '#3A3A30', 0.4), new THREE.CylinderGeometry(0.014, 0.014, 0.3, 5), [made.half - 0.2, 0.3, -0.3 + 0.05], [0.18, 0, 0]);
    pile.done();
  },
  kitchen(room, { deep, half }) {
    const green = lit('#2E5A2A', '#102A0E', 0.5);
    const cream = lit('#EDE4C8', '#5A5444', 0.5);
    const white = lit('#F8F6EE', '#5A5A54', 0.5);
    const black = lit('#1A1A1A', '#000000', 0);
    const shelf = lit('#7A5A3A', '#2A1A0A', 0.5);
    const pile = heap(room);
    pile.put(shelf, new THREE.BoxGeometry(half * 2 - 0.04, 0.03, 0.34), [0, 0.62, -deep + 0.2]);
    // The wellingtons, standing on the floor.
    for (const x of [-0.28, -0.12]) {
      pile.put(green, new THREE.CylinderGeometry(0.058, 0.064, 0.36, 8), [x, 0.2, -deep + 0.45]);
      pile.put(green, new THREE.BoxGeometry(0.11, 0.07, 0.26), [x, 0.035, -deep + 0.4]);
    }
    // And on the shelf, a pair of cream Converse, the tenth Doctor's own.
    for (const x of [0.06, 0.22]) {
      pile.put(cream, new THREE.BoxGeometry(0.085, 0.06, 0.24), [x, 0.68, -deep + 0.2]);
      pile.put(white, new THREE.BoxGeometry(0.095, 0.022, 0.26), [x, 0.646, -deep + 0.2]);
      pile.put(white, new THREE.SphereGeometry(0.045, 6, 3, 0, TAU, 0, Math.PI / 2), [x, 0.657, -deep + 0.315], [0, 0, 0], [1, 0.8, 0.9]);
      pile.put(black, new THREE.BoxGeometry(0.087, 0.005, 0.2), [x, 0.66, -deep + 0.19]);
    }
    pile.done();
  },
};

///////////////
// The chart
///////////////

// The plan of the corridors and rooms, engraved on brass, drawn from the plan itself so it can
// never be wrong. Seen from the hub looking away from the console: +x to the right, -z up.
const MAP = { x: [-46, 50], z: [-80, 9], px: 7 };
function engraving() {
  const w = (MAP.x[1] - MAP.x[0]) * MAP.px;
  const h = (MAP.z[1] - MAP.z[0]) * MAP.px;
  const X = (x) => (x - MAP.x[0]) * MAP.px;
  const Y = (z) => (z - MAP.z[0]) * MAP.px;
  return canvasTex(w, h, (pen) => {
    const face = pen.createLinearGradient(0, 0, w, h);
    face.addColorStop(0, '#D8B464');
    face.addColorStop(0.5, '#B48C3E');
    face.addColorStop(1, '#8E6A28');
    pen.fillStyle = face;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#4A3410';
    pen.lineWidth = 6;
    pen.strokeRect(8, 8, w - 16, h - 16);
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    const line = (points, width, color) => {
      pen.strokeStyle = color;
      pen.lineWidth = width;
      pen.beginPath();
      points.forEach(([x, z], i) => (i ? pen.lineTo(X(x), Y(z)) : pen.moveTo(X(x), Y(z))));
      pen.stroke();
    };
    const halls = [...Object.values(HALLS), [HALLS.westSpur[2], UPPER.turn, UPPER.end]];
    for (const points of halls) line(points, CORRIDOR.half * 2 * MAP.px + 6, '#3A2808');
    for (const points of halls) line(points, CORRIDOR.half * 2 * MAP.px - 4, '#E6C878');
    pen.strokeStyle = '#3A2808';
    pen.fillStyle = '#E6C878';
    pen.lineWidth = 4;
    const round = (x, z, r) => {
      pen.beginPath();
      pen.arc(X(x), Y(z), r * MAP.px, 0, TAU);
      pen.fill();
      pen.stroke();
    };
    const box = (x, z, hx, hz) => {
      pen.fillRect(X(x - hx), Y(z - hz), hx * 2 * MAP.px, hz * 2 * MAP.px);
      pen.strokeRect(X(x - hx), Y(z - hz), hx * 2 * MAP.px, hz * 2 * MAP.px);
    };
    round(0, 0, WALL);
    round(WARDROBE.at[0], WARDROBE.at[1], WARDROBE.r);
    round(ZERO.at[0], ZERO.at[1], ZERO.r);
    box(LIBRARY.at[0], LIBRARY.at[1], LIBRARY.half[0], LIBRARY.half[1]);
    box(POOL.at[0], POOL.at[1], POOL.half[0], POOL.half[1]);
    pen.fillStyle = '#6A9AA0';
    box(POOL.water.at[0], POOL.water.at[1], POOL.water.half[0], POOL.water.half[1]);
    // The console in the console room, and the shaft in the loop.
    pen.fillStyle = '#4A3410';
    pen.beginPath();
    for (let k = 0; k <= 6; k += 1) pen.lineTo(X(1.6 * Math.sin((k * TAU) / 6)), Y(1.6 * Math.cos((k * TAU) / 6)));
    pen.fill();
    pen.setLineDash([8, 8]);
    pen.lineWidth = 3;
    ring(pen, X(SHAFT.at[0]), Y(SHAFT.at[1]), SHAFT.r * MAP.px);
    pen.setLineDash([]);
    gallifreyan(pen, X(SHAFT.at[0]), Y(SHAFT.at[1]), (SHAFT.r - 2.4) * MAP.px, 'rgba(74,52,16,0.7)', 4);
    // The names.
    const name = (words, x, z, size = 22) => text(pen, words, X(x), Y(z), { font: `700 ${size}px ${FACE}`, color: '#2A1A06', align: 'center', track: '1px' });
    name('CONSOLE ROOM', 0, 3.2);
    name('WARDROBE', WARDROBE.at[0], WARDROBE.at[1] + 1);
    name('LIBRARY', LIBRARY.at[0], LIBRARY.at[1] + 1);
    name('SWIMMING POOL', POOL.at[0], POOL.at[1] + 5.6, 20);
    name('ZERO ROOM', ZERO.at[0], ZERO.at[1] + 1);
    name('CLOISTER', HALLS.southSpur.at(-1)[0] + 2.2, HALLS.southSpur.at(-1)[1] + 3.2, 20);
    name('UPPER', UPPER.end[0] - 0.6, UPPER.end[1] + 3.4, 20);
    name('CORRIDORS', UPPER.end[0] - 0.6, UPPER.end[1] + 5.4, 20);
  });
}

// The chart on its lectern by the hub's balcony, slanted toward the owner, with a light that
// shows where they stand. Returns what idle moves.
const CHART = { at: LECTERN_AT, wide: 0.76, slant: 0.62, high: 1.02 };
function chart(at) {
  const lectern = new THREE.Group();
  lectern.position.set(CHART.at[0], LEVEL, CHART.at[1]);
  lectern.rotation.y = -0.25;
  at.group.add(lectern);
  const pile = heap(lectern);
  pile.put(at.mats.brass, new THREE.CylinderGeometry(0.035, 0.05, CHART.high - 0.08, 8), [0, (CHART.high - 0.08) / 2, -0.05]);
  pile.put(at.mats.bronze, new THREE.CylinderGeometry(0.2, 0.24, 0.05, 10), [0, 0.025, -0.05]);
  pile.done();
  const tall = CHART.wide * ((MAP.z[1] - MAP.z[0]) / (MAP.x[1] - MAP.x[0]));
  const board = new THREE.Group();
  board.position.set(0, CHART.high, 0);
  board.rotation.x = -CHART.slant;
  lectern.add(board);
  const engraved = std('#FFFFFF', { rough: 0.4, metal: 0.45, emissive: '#FFFFFF', ei: 0.3 });
  engraved.map = engraving();
  engraved.emissiveMap = engraved.map;
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(CHART.wide, tall), engraved);
  board.add(plateMesh);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(CHART.wide + 0.05, tall + 0.05, 0.03), at.mats.bronze);
  rim.position.z = -0.02;
  board.add(rim);
  const here = glow(board, '#FF6A30', 0.07, 0, 0, 0.01, 1);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.009, 10), basic('#FFF2D0'));
  board.add(dot);
  return { here, dot, wide: CHART.wide, tall };
}

// Put the chart's light where the feet are.
function showFeet(c, feet, t) {
  if (!feet) return;
  const u = Math.min(1, Math.max(0, (feet.x - MAP.x[0]) / (MAP.x[1] - MAP.x[0])));
  const v = Math.min(1, Math.max(0, (feet.z - MAP.z[0]) / (MAP.z[1] - MAP.z[0])));
  const x = (u - 0.5) * c.wide;
  const y = (0.5 - v) * c.tall;
  c.here.position.set(x, y, 0.012);
  c.dot.position.set(x, y, 0.004);
  c.here.material.opacity = 0.7 + 0.3 * Math.sin(t * 3);
}

///////////////
// The network
///////////////

const unit = (a, b) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};
const ahead = (p, u, d) => [p[0] + u[0] * d, p[1] + u[1] * d];

// Fill each corridor's zone.
export function build({ zones, mats }) {
  const kit = surfaces();
  const parts = { kit, doors: [], lamps: [], cloister: null, rooms: {} };
  for (const id of Object.keys(CLOSETS)) LATCH[id] = 0;
  const zoneOf = (id) => ({ ...place(zones[id], mats, kit, id), id });
  const hall = zoneOf('hall');
  const west = zoneOf('west');
  const east = zoneOf('east');
  const loopWest = zoneOf('loopWest');
  const loopEast = zoneOf('loopEast');
  const south = zoneOf('south');

  // The hub at the end of the corridor from the console room, open on the shaft.
  const hub = crossing(hall, HUB, [
    { id: 'n', from: HUB, toward: HALLS.hall[0], d: 1.9 * G, signs: ['CONSOLE ROOM'] },
    { id: 'w', from: HALLS.west[0], toward: HALLS.west[1], d: 2.0 * G, signs: ['WARDROBE'] },
    { id: 'e', from: HALLS.east[0], toward: HALLS.east[1], d: 2.0 * G, signs: ['LIBRARY', 'SWIMMING POOL'] },
    { id: 's', from: HUB, toward: laid(0, -20), d: 2.4 * G, half: 1.8 * G, hole: outline('arch', 1.5 * R) },   // three quarters of the corridor's round across, as first built
  ], { seal: 0, inset: 0, girth: 0.14 });  // its ribs stand slim in its corners, clear of the corridors west and east beside them
  // The corridor from the console room starts MOUTH.deep behind that room's wall, at a face of its
  // own with the way through the wall cut in it: seen from the corridor, the console room at its end.
  const start = -(WALL + MOUTH.deep);
  tube(hall, [[0, start], hub.n.q]);
  face(hall, [0, LEVEL, start], [0, -1], END.half, END.tall, outline('mouth'));
  tube(hall, [hub.s.q, ahead(hub.s.q, hub.s.u, 0.5 * G)], { bright: 0.8 });
  railing(hall, [0, LEVEL, hub.s.q[1] - 0.42], [0, 1], 1.4 * G);
  shaft(hall);
  parts.chart = chart(hall);
  const hallLamp = new THREE.PointLight(lampTint(0, (start + HUB[1]) / 2), 1.6, 16, 1);
  hallLamp.position.set(0, LEVEL + 3.2, (start + HUB[1]) / 2);
  zones.hall.add(hallLamp);
  hall.lamps.push(hallLamp);

  // West: from the hub to the crossing, the wardrobe beyond it, the loop south from it.
  const westAt = HALLS.west[3];
  const cw = crossing(west, westAt, [
    { id: 'e', from: westAt, toward: HALLS.west[2], d: 2.35 * G, signs: ['CONSOLE ROOM'] },
    { id: 'w', from: westAt, toward: HALLS.west.at(-1), d: 2.35 * G, signs: ['WARDROBE'] },
    { id: 's', from: westAt, toward: HALLS.loopWest[1], d: 2.35 * G, signs: ['ZERO ROOM', 'UPPER CORRIDORS'] },
    { id: 'n', from: westAt, toward: laid(-14, -15), d: 2.35 * G, hole: outline('door', 1.2, 2.2) },
  ], { seal: 1, lamp: 2.2 });   // its lamp bright over the coral and the upper walls (the target's orange-gold)
  parts.doors.push(door(west, [cw.n.q[0], LEVEL, cw.n.q[1]], [0, -1], 1.2, 2.2, { id: 'art', name: 'ART GALLERY' }));
  tube(west, [hub.w.q, HALLS.west[1], HALLS.west[2], cw.e.q], { bays: [{ at: 3.4 * G, side: -1, id: 'sickbay', name: 'SICK BAY' }, { at: 6.0 * G, side: 1, id: 'observatory', name: 'OBSERVATORY' }] });
  const wardrobeDoor = HALLS.west.at(-1);
  tube(west, [cw.w.q, wardrobeDoor]);
  face(west, [wardrobeDoor[0], LEVEL, wardrobeDoor[1]], [1, 0], END.half, END.tall, outline('door', WARDROBE.door, ARCH.tall));
  reveal(west, [wardrobeDoor[0], LEVEL, wardrobeDoor[1]], [1, 0], outline('door', WARDROBE.door, ARCH.tall), 0.32, plain ? mats.bronze : kit.jamb);
  architrave(west, [wardrobeDoor[0], LEVEL, wardrobeDoor[1]], [1, 0], outline('door', WARDROBE.door, ARCH.tall));
  const westLamp = new THREE.PointLight(lampTint(...laid(-7, -18.6)), 1.4, 10 * G, 1);
  westLamp.position.set(laid(-7, -18.6)[0], LEVEL + 3.2, laid(-7, -18.6)[1]);
  zones.west.add(westLamp);
  west.lamps.push(westLamp);
  if (!plain && bare) west.pile.put(west.kit.pool[0], SPILL, [westAt[0], LEVEL + 0.013, westAt[1]], [0, 0, 0], [1.8, 1, 1.8]);   // and its light on the floor under it

  // East: from the hub to the crossing, the library beyond it, the spur north to the glass
  // door and the corridor that goes on behind it, the loop south.
  const spurFrom = HALLS.eastSpur[0];
  const eastAt = HALLS.east[3];
  const ce = crossing(east, laid(12, -19.6), [
    { id: 'w', from: spurFrom, toward: HALLS.east[1], d: 2.7 * G, signs: ['CONSOLE ROOM'] },
    { id: 'n', from: spurFrom, toward: HALLS.eastSpur[1], d: 2.7 * G },
    { id: 's', from: eastAt, toward: HALLS.loopEast[1], d: 2.35 * G, signs: ['ZERO ROOM', 'CLOISTER ROOM'] },
    { id: 'e', from: eastAt, toward: HALLS.east.at(-1), d: 2.35 * G, signs: ['LIBRARY', 'SWIMMING POOL'] },
  ], { seal: 2 });
  tube(east, [hub.e.q, HALLS.east[1], ce.w.q], { bays: [{ at: 3.2 * G, side: 1, id: 'bathroom', name: 'BATHROOM' }] });
  const libraryDoor = HALLS.east.at(-1);
  tube(east, [ce.e.q, libraryDoor]);
  face(east, [libraryDoor[0], LEVEL, libraryDoor[1]], [-1, 0], END.half, END.tall, outline('door', 2 * LIBRARY.entry.half, LIBRARY.entry.spring + LIBRARY.entry.half));
  const glassAt = HALLS.eastSpur.at(-1);
  const spurU = unit(HALLS.eastSpur.at(-2), glassAt);
  const glass = CLOSETS.glass;
  tube(east, [ce.n.q, HALLS.eastSpur[1], glassAt], { bays: [{ at: 6.91 * G, side: -1, id: 'reconfiguration', name: 'ARCHITECTURAL RECONFIGURATION', w: 1.0 }] });
  parts.doors.push(ending(east, [glassAt[0], LEVEL, glassAt[1]], [-spurU[0], -spurU[1]], 'door', { id: 'glass', w: glass.w, t: glass.t, panes: true, material: kit.iron }));
  // Behind the glass, the corridor goes on further than anyone will walk.
  const far = ahead(glassAt, spurU, 0.14);
  const beyond = ahead(far, spurU, 46);
  tube(east, [far, beyond], { every: 4 * G, bright: 1.1 });
  face(east, [beyond[0], LEVEL, beyond[1]], [-spurU[0], -spurU[1]], END.half, END.tall, null, 0.8);
  const eastLamp = new THREE.PointLight(lampTint(...laid(15.5, -12)), 1.6, 10 * G, 1);
  eastLamp.position.set(laid(15.5, -12)[0], LEVEL + 3.2, laid(15.5, -12)[1]);
  zones.east.add(eastLamp);
  east.lamps.push(eastLamp);

  // The west loop: south from the west crossing to the bend where the spur leaves for the stair.
  const loopAt = HALLS.loopWest[1];
  const cl = crossing(loopWest, loopAt, [
    { id: 'n', from: loopAt, toward: HALLS.loopWest[0], d: 2.1 * G, signs: ['WARDROBE', 'CONSOLE ROOM'] },
    { id: 'se', from: loopAt, toward: HALLS.loopWest[2], d: 2.1 * G, signs: ['ZERO ROOM', 'CLOISTER ROOM'] },
    { id: 'w', from: loopAt, toward: HALLS.westSpur[1], d: 2.1 * G, signs: ['UPPER CORRIDORS'] },
  ], { seal: 3 });
  tube(loopWest, [cw.s.q, cl.n.q], { bays: [{ at: 1.275 * G, side: 1, id: 'squash', name: 'SQUASH COURT' }] });
  const stairU = UPPER.u;
  const gateAt = UPPER.gate;
  tube(loopWest, [cl.w.q, HALLS.westSpur[1], gateAt], { bays: [{ at: 2.7 * G, side: -1, id: 'laundry', name: 'LAUNDRY' }] });
  ending(loopWest, [gateAt[0], LEVEL, gateAt[1]], [-stairU[0], -stairU[1]], 'gate');
  // The stair beyond the gate, climbing to a level landing that runs on a corridor's half floor
  // past the last step, where it turns away toward the cold light: its walls and roof turn clear
  // of the stair below them.
  const s0 = ahead(gateAt, stairU, 0.14);
  const s1 = ahead(gateAt, stairU, 1.0);
  const s2 = ahead(gateAt, stairU, 5.0);
  const top = LEVEL + UPPER.rise;
  tube(loopWest, [[...s0, LEVEL], [...s1, LEVEL], [...s2, top], [...UPPER.turn, top], [...UPPER.end, top]], { floor: false, every: 1.0 });
  // Solid steps of brass-edged iron, catching the cold light from above.
  const tread = std('#3A4250', { rough: 0.55, metal: 0.4, emissive: '#22344E', ei: 0.6 });
  const wide = FLOOR * 2 + 0.2;  // the treads and the landing, under the round wall's foot
  for (let i = 0; i < 14; i += 1) {
    const u = (i + 0.5) / 14;
    const p = ahead(s1, stairU, u * UPPER.run);
    const h = UPPER.rise * ((i + 1) / 14);
    at3(loopWest.pile, tread, new THREE.BoxGeometry(wide, h, 0.3), [p[0], LEVEL + h / 2, p[1]], Math.atan2(stairU[0], stairU[1]));
    at3(loopWest.pile, mats.brass, new THREE.BoxGeometry(wide, 0.03, 0.04), [p[0] - stairU[0] * 0.14, LEVEL + h - 0.012, p[1] - stairU[1] * 0.14], Math.atan2(stairU[0], stairU[1]));
  }
  // The floor from the gate to the first step, at the corridor's level.
  const apron = ahead(gateAt, stairU, 0.55);
  at3(loopWest.pile, tread, new THREE.BoxGeometry(wide, 0.06, 1.1), [apron[0], LEVEL - 0.03, apron[1]], Math.atan2(stairU[0], stairU[1]));
  // The landing: on from the last step to the far wall of the turn, then along to the blind end,
  // the two overlapping a hand's breadth so no seam opens between them. Neither reaches back over the stair.
  const reach = Math.hypot(UPPER.turn[0] - s2[0], UPPER.turn[1] - s2[1]) + FLOOR + 0.1;
  const level = ahead(s2, stairU, reach / 2);
  at3(loopWest.pile, tread, new THREE.BoxGeometry(wide, 0.06, reach), [level[0], top - 0.03, level[1]], Math.atan2(stairU[0], stairU[1]));
  const run = Math.hypot(UPPER.end[0] - UPPER.turn[0], UPPER.end[1] - UPPER.turn[1]) - FLOOR;
  const landing = ahead(UPPER.end, UPPER.on, -run / 2);
  at3(loopWest.pile, tread, new THREE.BoxGeometry(wide, 0.06, run), [landing[0], top - 0.03, landing[1]], Math.atan2(UPPER.on[0], UPPER.on[1]));
  face(loopWest, [UPPER.end[0], top, UPPER.end[1]], [-UPPER.on[0], -UPPER.on[1]], END.half, END.tall, null, 1.2);
  const stairLamp = new THREE.PointLight('#8AB8FF', 2.0, 9, 1);
  stairLamp.position.set(landing[0], LEVEL + 4.6, landing[1]);
  zones.loopWest.add(stairLamp);
  loopWest.lamps.push(stairLamp);
  const loopWestBend = HALLS.loopWest[2];

  // The far crossing, where both loops come in and the corridor leaves for the zero room.
  const cs = crossing(south, HALLS.south[0], [
    { id: 'w', from: HALLS.loopWest[3], toward: HALLS.loopWest[2], d: 1.3 * G, signs: ['WARDROBE'] },
    { id: 'e', from: HALLS.loopEast[3], toward: HALLS.loopEast[2], d: 1.3 * G, signs: ['LIBRARY', 'CLOISTER ROOM'] },
    { id: 's', from: HALLS.south[0], toward: HALLS.south.at(-1), d: 2.0 * G, signs: ['ZERO ROOM'] },
  ], { seal: 1, rise: 1.6 });
  tube(loopWest, [cl.se.q, loopWestBend, cs.w.q], { bays: [{ at: 2.9 * G, side: 1, id: 'secondary', name: 'SECONDARY CONSOLE ROOM', material: kit.oak, w: 1.3, t: 2.15 }] });
  // The east loop: south from the east crossing to the bend where the spur leaves for the
  // cloister room, and on in to the far crossing.
  const bend = HALLS.southSpur[0];
  const cb = crossing(loopEast, bend, [
    { id: 'ne', from: bend, toward: HALLS.loopEast[1], d: 2.35 * G, signs: ['LIBRARY', 'CONSOLE ROOM'] },
    { id: 'w', from: bend, toward: HALLS.loopEast[3], d: 2.35 * G, signs: ['ZERO ROOM', 'WARDROBE'] },
    { id: 's', from: bend, toward: HALLS.southSpur.at(-1), d: 2.35 * G, signs: ['CLOISTER ROOM'] },
  ], { seal: 3 });
  tube(loopEast, [ce.s.q, HALLS.loopEast[1], cb.ne.q], { bays: [{ at: 2.0 * G, side: 1, id: 'greenhouse', name: 'GREENHOUSE' }] });
  tube(loopEast, [cb.w.q, cs.e.q], { bays: [{ at: 1.2 * G, side: -1, id: 'kitchen', name: 'BOOT CUPBOARD' }] });
  // One lamp down the loop's straight; the bend's crossing lights the rest.
  for (const [x, z] of [laid(14, -23.6)]) {
    const lamp = new THREE.PointLight(lampTint(x, z), 1.4, 10 * G, 1);
    lamp.position.set(x, LEVEL + 3.2, z);
    zones.loopEast.add(lamp);
    loopEast.lamps.push(lamp);
  }

  // South to the zero room, and the spur to the cloister room.
  const zeroDoor = HALLS.south.at(-1);
  tube(south, [cs.s.q, zeroDoor]);
  face(south, [zeroDoor[0], LEVEL, zeroDoor[1]], [0, 1], END.half, END.tall, outline('door', ZERO.door, ARCH.tall));
  reveal(south, [zeroDoor[0], LEVEL, zeroDoor[1]], [0, 1], outline('door', ZERO.door, ARCH.tall), 0.32, plain ? mats.bronze : kit.jamb);
  architrave(south, [zeroDoor[0], LEVEL, zeroDoor[1]], [0, 1], outline('door', ZERO.door, ARCH.tall));
  const cloisterAt = HALLS.southSpur.at(-1);
  const cloisterU = unit(bend, cloisterAt);
  tube(south, [cb.s.q, cloisterAt], { bays: [{ at: 4.0 * G, side: -1, id: 'starcharts', name: 'STAR CHARTS', w: 1.0 }] });
  parts.cloister = ending(south, [cloisterAt[0], LEVEL, cloisterAt[1]], [-cloisterU[0], -cloisterU[1]], 'door', { id: 'cloister', name: 'CLOISTER ROOM', w: 1.4, t: 2.4, material: kit.oak, glow: '#FF5040' });
  parts.doors.push(parts.cloister);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.05), basic('#FF2A1A', { additive: true, opacity: 0.0 }));
  under.position.set(cloisterAt[0] - cloisterU[0] * 0.02, LEVEL + 0.03, cloisterAt[1] - cloisterU[1] * 0.02);
  under.rotation.y = Math.atan2(-cloisterU[0], -cloisterU[1]);
  zones.south.add(under);
  parts.cloisterGlow = under;
  const cloisterLamp = new THREE.PointLight('#FF4030', 0.6, 7, 1);
  cloisterLamp.position.set(cloisterAt[0] - cloisterU[0] * 1.2, LEVEL + 1.0, cloisterAt[1] - cloisterU[1] * 1.2);
  zones.south.add(cloisterLamp);
  parts.cloisterLamp = cloisterLamp;

  // Every door, those let into the corridors' sides too, and the rooms behind the metal ones,
  // seen when one opens.
  for (const at of [hall, west, east, loopWest, loopEast, south]) {
    const doors = [];
    at.group.traverse((child) => {
      if (child.name.startsWith('tardis-door-')) doors.push(child);
    });
    for (const child of doors) {
      const id = child.name.slice(12);
      parts.rooms[child.name] = child.userData.holder;
      if (CLOSETS[id]) closet(at, child.userData.holder, id);
    }
  }
  for (const at of [hall, west, east, loopWest, loopEast, south]) {
    finish(at);
    for (const lamp of at.lamps) {
      lamp.userData.base = { color: lamp.color.clone(), intensity: lamp.intensity, far: Math.hypot(lamp.position.x, lamp.position.z) };
      parts.lamps.push(lamp);
    }
  }
  parts.doors = Object.values(parts.rooms);
  return parts;
}

// Put a geometry into a heap at `at`, turned `turn` about y.
function at3(pile, material, geometry, at, turn) {
  pile.put(material, geometry, at, [0, turn, 0]);
}

// The corridors' doors are locked; trying one rattles it. A metal door that
// does give swings open on the room behind it and stays open until it is tried again. The cloister room's door opens the list of who is waiting.
const SHUT = [
  ['art', 'Art gallery'], ['observatory', 'Observatory'], ['sickbay', 'Sick bay'], ['bathroom', 'Bathroom'],
  ['reconfiguration', 'Architectural reconfiguration'], ['glass', 'Glass door: the corridor goes on'], ['squash', 'Squash court'],
  ['laundry', 'Laundry'], ['secondary', 'Secondary console room'], ['greenhouse', 'Greenhouse'], ['kitchen', 'Boot cupboard'],
  ['starcharts', 'Star charts'], ['cloister', 'Cloister room'],
];
const WOOD = new Set(['secondary', 'cloister']);
const SWING = 0.9;                                    // how far an opened leaf turns, as a share of swingLeaf's full swing
const RATTLE = 0.7;                                   // seconds a locked door rattles for
const smooth = (p) => p * p * (3 - 2 * p);
// Whether the feet stand in a room's footprint, from its doorway to its back wall.
function standingIn(id, feet) {
  const c = CLOSETS[id];
  if (!feet || !c) return false;
  const dx = feet.x - c.at[0];
  const dz = feet.z - c.at[1];
  const along = dx * c.in[0] + dz * c.in[1];
  const across = Math.abs(dx * c.in[1] - dz * c.in[0]);
  return along > (c.from ?? -0.25) - 0.1 && along < c.deep + 0.3 && across < (id === 'glass' ? c.wide + 0.3 : ROOM_HALF + 0.4);
}

export const controls = SHUT.map(([id, label]) => ({
  id: `door-${id}`,
  part: `tardis-door-${id}`,
  kind: 'door',
  ...(id === 'cloister' ? { act: 'sessions' } : {}),
  label: id === 'cloister' ? 'Cloister room: who is waiting' : WOOD.has(id) ? `${label}: ${said('bG9ja2VkLiBUaGUgc29uaWMgZG9lcyBub3QgZG8gd29vZA==')}` : `${label}: ${said('bG9ja2VkLiBUcnkgdGhlIHNvbmlj')}`,
  // What the door says now: open, or giving to what is in the hand, or locked.
  ...(id === 'cloister' ? {} : {
    tip(parts) {
      const holder = parts?.rooms?.[`tardis-door-${id}`];
      if (parts?.tool && !WOOD.has(id)) return `${label}: ${said('dGhlIHNvbmljIHdvcmtzIGl0cyBsb2Nr')}`;
      if (holder && holder.open > 0.5) return `${label}: open`;
      return undefined;
    },
  }),
  seconds: 1.1,
  move(p, parts, state) {
    const holder = parts?.rooms?.[`tardis-door-${id}`];
    if (!holder) return;
    // A new try: open it if it gives, shut it if it stands open, or rattle it. A door never
    // shuts on the owner standing in the room behind it.
    if (holder.tried !== state.count) {
      holder.tried = state.count;
      holder.from = holder.open;
      holder.to = holder.open > 0.5 ? (standingIn(id, parts.feet) ? holder.open : 0) : parts.tool && !WOOD.has(id) ? 1 : holder.open;
    }
    if (holder.to < holder.from && standingIn(id, parts.feet)) {
      holder.to = holder.from = 1;
      holder.open = 1;
      swingLeaf(holder, -SWING);
      LATCH[id] = 1;
      return;
    }
    if (holder.to === holder.from) {
      if (holder.open > 0.5) return;
      const q = Math.min(1, (p * 1.1) / RATTLE);
      swingLeaf(holder, -SWING * holder.open, Math.sin(q * Math.PI * 7) * 0.035 * (1 - q));
      return;
    }
    holder.open = holder.from + (holder.to - holder.from) * smooth(p);
    swingLeaf(holder, -SWING * holder.open);
    if (holder.room) holder.room.group.visible = holder.open > 0.001;
    LATCH[id] = holder.open;
  },
}));

// The swell along the walls, harder in flight. While a session waits on the owner the cloister
// bell tolls: red out along every wall from the console, every lamp with it, and the cloister
// room's door glows. The squash ball keeps bouncing.
const RED = new THREE.Color('#FF2A18');
export function idle(t, parts, drive = {}, inner) {
  hum.time.value = t;
  hum.surge.value = 0.22 + 0.9 * (drive.flight ?? 0);
  hum.alarm.value = drive.cloister ? 1 : 0;
  if (!parts?.cloisterGlow) return;
  parts.tool = inner?.eggs?.finds?.tool?.mode === 'held';
  parts.feet = drive.feet;
  for (const lamp of parts.lamps) {
    const base = lamp.userData.base;
    const bell = drive.cloister ? tollAt(t, base.far) : 0;
    lamp.color.copy(base.color).lerp(RED, bell);
    lamp.intensity = base.intensity * (1 + bell * 0.8);
  }
  const waiting = drive.cloister ? 0.25 + 0.75 * tollAt(t, 43) : 0;
  parts.cloisterGlow.material.opacity = waiting * 0.9;
  parts.cloisterLamp.intensity = 0.4 + waiting * 3.2;
  showFeet(parts.chart, drive.feet, t);
  const ball = parts.rooms['tardis-door-squash']?.room;
  if (ball?.group.visible) {
    ball.ball.position.set(Math.sin(t * 1.3) * (ball.half - 0.15), 0.03 + Math.abs(Math.sin(t * 3.4)) * 1.1, -ball.deep / 2 + Math.sin(t * 2.1) * (ball.deep / 2 - 0.15));
  }
}
