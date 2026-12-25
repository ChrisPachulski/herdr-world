// The corridors out of the console room: long hexagons of deep cast bronze panels between thick ribs,
// their roundels glass at the bottom of worn brass dishes, coral grown up out of the deck beside the
// ribs and over the vault (halls/), in the measure of "The Doctor's Wife" (frames 46-52), running from
// the arch across from the doors to the wardrobe, the library and the zero room. They branch at
// vaulted crossings held up by coral, loop round a shaft that drops out of sight below and climbs
// out of sight above, and pass doors to rooms that are not there: the observatory, the squash
// court, the cloister room. Two of them end where the corridor plainly goes on: up a stair through
// an open gate, and behind the cloister room's door; a third at a glass door, its room seen through it. The light changes
// along the way: amber by the console room, ember on the west loop, green on the east, teal at the
// glass door, pale toward the zero room. A slow swell runs out along every wall from the console,
// and runs harder while the TARDIS flies; while a session waits on the owner the cloister bell
// tolls red out along every wall and lamp. Brass plates over each crossing's mouths say what lies
// that way, and a chart at the hub shows the whole of it. The doors are locked.
import { THREE, std, basic, canvasTex, text, fitFont, glow } from '../../../../storyboard/rig.js';
import { TAU, FACE, merge, heap, gallifreyan, ring, said } from '../kit.js';
import { ROOMS as CLOSET } from './closets/index.js';
import { metal, plain } from '../worn.js';
import { laySkin, floorMaps } from '../blender/hall/relief.js';
import { pieces, cast, inside, M, WIDE, SLIM, FRAME } from './halls/shapes.js';
import { finishes } from './halls/light.js';
import { layer, plated } from './halls/lay.js';
import { sight } from './halls/sight.js';
import { within } from '../../../floorplan.js';
import { hang, surround, stirred, tend, pulse } from './doors.js';
import { AREAS, inRoom, LEVEL, CORRIDOR, ARCH, WALL, WARDROBE, ZERO, LIBRARY, POOL, HALLS, HUB, GROWN, MOUTH, LECTERN_AT, laid, UPPER, CLOSETS, LATCH, DOOR_PLANE, tollAt, roomAt } from '../plan.js';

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
// Where a side door's face meets the upper wall; and the whole section round from the left foot.
const LINTEL = WAIST[1] + ((WAIST[0] - PLANE) / (WAIST[0] - ROOF[0])) * (ROOF[1] - WAIST[1]);
const HEX = [[-FLOOR, 0], [-WAIST[0], WAIST[1]], [-ROOF[0], ROOF[1]], [ROOF[0], ROOF[1]], [WAIST[0], WAIST[1]], [FLOOR, 0]];
const END = { half: R + 0.25, tall: A + R + 0.3 };    // a flat face across a corridor's end or a crossing's mouth: past the walls, over the ceiling
const G = GROWN;                                      // the corridors' first layout, grown about its hub (plan.js laid)
const PAVED = 4;                                      // metres the picture of worn floor under the doors' light covers

///////////////
// Light
///////////////

// Where the corridors' light changes: [x, z, colour, reach in metres, strength], then the colour and
// strength it has at the lowest graphics level, where they differ. Every wall,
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
  [0, -WALL - 9, '#E0A860', 8, 0.16],                     // and on down the long corridor to the hub: old gold
  [0, HUB[1] + 8, '#D49A5C', 8, 0.16],
  ...FIRST,
].map(([x, z, color, reach, strength, first = color, full = strength]) => ({ x, z, color: new THREE.Color(plain ? first : color), reach, strength: plain ? full : strength }));
const BASE = new THREE.Color('#5E543E').multiplyScalar(0.7);  // the corridors' own dim light between the lamps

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
export const hum = { time: { value: 0 }, surge: { value: 0.2 }, alarm: { value: 0 }, front: { value: new THREE.Vector3(0, 0, 1) } };

// Make a standard material take its glow from a `glow` colour on each vertex, swelling with `hum`:
// the doors' leaves and the copper round them (blender/doors).
// What the material already does to its shader (wear's grime, worn.js) is done first.
export function glowing(material) {
  const worn = material.onBeforeCompile;
  const skin = material.userData.skin;
  const key = skin ? 'tardis-glow-skin' : material.userData.wear ? 'tardis-glow-worn' : 'tardis-glow';
  material.onBeforeCompile = (shader, renderer) => {
    worn?.call(material, shader, renderer);
    if (skin) laySkin(shader, skin);
    shader.uniforms.humTime = hum.time;
    shader.uniforms.humSurge = hum.surge;
    shader.uniforms.humAlarm = hum.alarm;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 glow;\nvarying vec3 vGlow;\nvarying vec2 vPlace;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGlow = glow;\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xz;\nvSeam = seam;')
      .replace('attribute vec3 glow;', 'attribute vec3 glow;\nattribute vec3 seam;\nvarying vec3 vSeam;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float humTime;\nuniform float humSurge;\nuniform float humAlarm;\nvarying vec3 vGlow;\nvarying vec2 vPlace;\nvarying vec3 vSeam;')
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

// A number from 0 to 1 that is always the same for the same `i`.
const hashed = (i) => {
  const v = Math.sin(i * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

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
      text(pen, words, w / 2, y + rowH * 0.68, { font: fitFont(pen, words, w * 0.8, 34, FACE, 600, 2), color: '#2A1A08', align: 'center', track: '2px' });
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
  // Held on two iron brackets near its ends, clear of the longest name (plates() fits each between them).
  const span = (names.length - 1) * tall * 1.25 + tall * 1.7;
  const mid = at[1] + ((names.length - 1) * tall * 1.25) / 2;
  merge(parent, [-1, 1].map((side) => new THREE.BoxGeometry(0.028, span, 0.034).translate(at[0] + side * wide * 0.462, mid, at[2] - 0.006).toNonIndexed()), kit.iron);
  return names.map((name, i) => {
    const geometry = new THREE.PlaneGeometry(wide, tall);
    const uv = geometry.attributes.uv;
    const row = kit.plates.row(name);
    for (let k = 0; k < uv.count; k += 1) uv.setY(k, 1 - (row + 1 - uv.getY(k)) / kit.plates.rows);
    const sign = new THREE.Mesh(geometry, kit.plates.material);
    sign.userData.name = name;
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

// Everything the corridors share: their pieces, made once (halls/shapes.js), and what they are drawn in.
function surfaces() {
  let looks = null;
  const crossings = [];                               // [x, z, how far its corners stand from its middle], told by crossing()
  return {
    crossings,
    eyes: () => (looks ??= sight(crossings)),
    made: pieces({ foot: FLOOR, waist: WAIST, roof: ROOF, low: plain }),
    plainer: pieces({ foot: FLOOR, waist: WAIST, roof: ROOF, far: true }),
    finish: finishes(hum, plain),
    dark: basic('#0A0604'),
    glass: basic('#FFFFFF', { toneMapped: false }),
    iron: std('#1E1A18', { rough: 0.5, metal: 0.4 }),
    bronze: metal(std('#8A6236', { rough: 0.4, metal: 0.5, emissive: '#2A1A0C', ei: 0.6, side: THREE.DoubleSide, flat: false })),
    cone: coneOf('#FFDCA8'),
    plates: plates(),
    seals: seals(),
  };
}

// What one zone is built into: its group, the layer its pieces are set in (halls/lay.js), a heap for its
// fittings, and where its lamps hang.
function place(group, mats, kit, id) {
  return { group, mats, kit, id, lay: layer(group, kit.made, kit.plainer, kit.finish, (x, z) => tintAt(x, z, LAID), kit.eyes), hung: [], burning: [], signs: [], pile: heap(group), lamps: [] };
}
const LAID = new THREE.Color();
function finish(at) {
  at.lay.done();
  at.lay.near(null);                                  // all of it as from afar until the feet are known (idle)
  at.pile.done();
}

///////////////
// Shapes
///////////////

// The edge of an opening in a flat face, as [across, up] from its left foot over the top to its
// right foot: 'tube' the corridor's own hexagon, 'arch' that hexagon cut to `w` wide, 'door' a
// round-headed door `w` wide and `t` tall, its head of `sides` sides, 'mouth' the way through the
// console room's wall.
export function outline(kind, w = 2, t = 2.2, sides = 12) {
  const points = [];
  if (kind === 'mouth') {
    // The way through the console room's wall (plan.js MOUTH): a round-headed arch under the eave.
    const reach = Math.acos(-MOUTH.axis / MOUTH.r);
    for (let j = 0; j <= 20; j += 1) {
      const a = -reach + (2 * reach * j) / 20;
      points.push([MOUTH.r * Math.sin(a), Math.max(0, MOUTH.axis + MOUTH.r * Math.cos(a))]);
    }
  } else if (kind === 'tube') {
    for (const p of HEX) points.push([...p]);
  } else if (kind === 'arch') {
    const top = (x) => (x <= ROOF[0] ? ROOF[1] : WAIST[1] + ((WAIST[0] - x) / (WAIST[0] - ROOF[0])) * (ROOF[1] - WAIST[1]));
    points.push([-w / 2, 0], [-w / 2, top(w / 2)]);
    if (w / 2 > ROOF[0]) points.push([-ROOF[0], ROOF[1]], [ROOF[0], ROOF[1]]);
    points.push([w / 2, top(w / 2)], [w / 2, 0]);
  } else {
    points.push([-w / 2, 0]);
    for (let j = 0; j <= sides; j += 1) {
      const a = Math.PI - (Math.PI * j) / sides;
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

// How far out a corridor's wall stands from its middle, `h` up.
const wallAt = (h) => (h < WAIST[1] ? FLOOR + ((WAIST[0] - FLOOR) * Math.max(0, h)) / WAIST[1] : WAIST[0] - ((WAIST[0] - ROOF[0]) * (h - WAIST[1])) / (ROOF[1] - WAIST[1]));

// What lights something built where no stretch says: the two lamps of the zone that hang nearest.
function litNear(at, [x, , z], look) {
  const near = at.burning.map((l) => [Math.hypot(l[0] - x, l[2] - z), l]).sort((a, b) => a[0] - b[0]);
  return { a: near[0]?.[1], b: near[1]?.[1], lane: [x, z, look[0], look[1]] };
}

// A flat face of cast plate with an opening in it, a rail along its head.
function face(at, where, look, half, tall, hole, lit = litNear(at, where, look), metalled = M.dull) {
  const m = standing(where, look);
  at.lay.add(plated(new THREE.ShapeGeometry(faceShape(half, tall, hole), 1), metalled), m, lit);
  const c = cast();
  c.plate(-half, half, tall - 0.07, tall, 0, 0.05, M.bronze, 0.012);
  at.lay.add(c.done(false), m, lit);
}

// A roundel by itself on a face: `x`, `y` on it, `size` from its middle to a corner, `proud` its thickness where that is not to go with its size.
const boss = (at, m, x, y, size, lit, name = 'boss', proud = size) => at.lay.put(name, m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, 0)).multiply(new THREE.Matrix4().makeScale(size, size, proud)), lit);

// The face a corridor ends at with a doorway `w` by `t` in it: roundels one over another between the
// doorway's frame and the walls that meet the face (`reach(h)` out from its middle, `h` up).
function flanked(at, where, look, half, tall, hole, w, t, reach, lit = litNear(at, where, look)) {
  // The wall lies a hand's breadth back from the doorway's own surround, so nothing on it stands nearer the feet.
  const back = 0.06;
  face(at, [where[0] - look[0] * back, where[1], where[2] - look[1] * back], look, half, tall, hole, lit);
  const edge = w / 2 + 0.17;
  const c = cast();
  c.steps(inside([[-edge, -0.3], [edge, -0.3], [edge, t + 0.1], [edge * 0.72, t + 0.3], [-edge * 0.72, t + 0.3], [-edge, t + 0.1]]), [[0, -back, M.dull, 0.4], [0, -0.012, M.bronze, 0.8], [0.012, 0, M.edge, 1]], false);
  at.lay.add(c.done(false), standing(where, look), lit);
  at.lay.add(plated(new THREE.ShapeGeometry(new THREE.Shape([[edge - 0.012, 0], [edge - 0.012, t + 0.095], [edge * 0.72 - 0.006, t + 0.288], [-edge * 0.72 + 0.006, t + 0.288], [-edge + 0.012, t + 0.095], [-edge + 0.012, 0], ...hole].map(([x, y]) => new THREE.Vector2(x, y))), 1), M.bronze), standing(where, look), lit);
  const m = standing([where[0] - look[0] * back, where[1], where[2] - look[1] * back], look);
  let h = 0.12;
  for (const want of [0.2, 0.34, 0.24]) {
    let size = want;
    // As large as there is room for between the frame and the wall at its foot, its middle and its head.
    for (; size > 0.07; size -= 0.01) if (Math.min(reach(h), reach(h + size), reach(h + 2 * size)) - 0.06 - edge > 2 * size * 0.9) break;
    if (size <= 0.07 || h + 2 * size > t + 0.4) continue;
    const y = h + size;
    const x = (edge + Math.min(reach(h), reach(y), reach(h + 2 * size)) - 0.06) / 2;
    for (const s of [-1, 1]) boss(at, m, s * x, y, size, { ...lit, seed: y * 3.7 + s + where[0] }, 'boss', 0.21);
    h += 2 * size + 0.06;
  }
}

// A flat wall `wide` across, its foot's middle at `where`, of the corridors' own panels stood upright: as
// many stretches as fit it, one row over another, and a plain head over them up to `tall`.
function panelled(at, where, look, wide, tall, lit, seed) {
  const m = standing(where, look);
  const n = wide <= 2.9 ? 1 : Math.ceil(wide / 2.7);
  const each = wide / n;
  const size = each >= 1.76 ? WIDE : SLIM;
  const lower = Math.hypot(WAIST[0] - FLOOR, WAIST[1]);
  const upper = Math.hypot(WAIST[0] - ROOF[0], ROOF[1] - WAIST[1]);
  if (each < 0.6) {
    const c = cast();
    c.plate(-wide / 2, wide / 2, 0, tall, -0.05, 0, M.dull);
    if (each > 0.3) c.plate(-wide / 2 + 0.07, wide / 2 - 0.07, 0.3, tall - 0.3, 0, 0.025, M.bronze, 0.014);
    at.lay.add(c.done(false), m, lit);
    return;
  }
  for (let i = 0; i < n; i += 1) {
    const x = -wide / 2 + each * (i + 0.5);
    const set = (name, y, k) => at.lay.put(name, m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, -0.03)), { ...lit, fit: each / 2 - size.half, seed: seed + i * 1.7 + k });
    set(pick(size === WIDE ? LOWER : SLIM_LOWER, seed + i * 3.1), 0, 0);
    set(pick(size === WIDE ? UPPER_ : SLIM_UPPER, seed + i * 2.3 + 0.5), lower, 0.4);
  }
  const c = cast();
  c.plate(-wide / 2, wide / 2, lower + upper - 0.01, tall, -0.05, 0.02, M.bronze, 0.014);
  at.lay.add(c.done(false), m, lit);
}
// The panels to choose from, those that cost most less often.
const UPPER_ = ['upperThree', 'upperGreat', 'upperPipes', 'upperLouvre', 'upperThree', 'upperComb', 'upperGreat', 'upperPipes'];
const LOWER = ['lowerTwo', 'lowerGrille', 'lowerHatch', 'lowerTwo', 'lowerCables', 'lowerGrille'];
const SLIM_UPPER = ['slimTwo', 'slimPipes', 'slimTwo'];
const SLIM_LOWER = ['slimLow', 'slimRibs', 'slimLow'];
const pick = (list, n) => list[Math.floor(hashed(n * 1.37 + 0.11) * list.length)];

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

///////////////
// A corridor
///////////////

// How thick the coral has grown in each corridor: the share of its ribs a buttress stands by.
const GROWTH = { hall: 0.5, west: 0.45, east: 0.42, loopWest: 0.7, loopEast: 0.62, south: 0.6 };

// A corridor along `points` ([x, z] or [x, z, y]). Each straight is parted by ribs into stretches, a rib
// either side of every door, one in the mitre of every turn; each stretch has a panel of its own on
// every wall, a lamp in every other ceiling, and a deck. Options: `bays`, doors let into its side
// ({ at, side: 1 right or -1 left, ... } see bay()); `floor: false` to leave its floor to steps.
function tube(at, points, o = {}) {
  const bays = o.bays ?? [];
  const seed = points[0][0] * 0.37 + points[0][1] * 0.71;
  // The straights, each with where it starts, the way along it (its rise in the middle, a metre level at a time)
  // and to its right, how long it is, and how far its last rib keeps back from a turn at either end.
  const line = [];
  let run = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    const [ax, az, ay = LEVEL] = points[i];
    const [bx, bz, by = LEVEL] = points[i + 1];
    const long = Math.hypot(bx - ax, bz - az);
    line.push({ from: [ax, ay, az], ahead: [(bx - ax) / long, (by - ay) / long, (bz - az) / long], side: [-(bz - az) / long, (bx - ax) / long], long, run });
    run += long;
  }
  const turned = (a, b) => Math.atan2(a.ahead[0] * b.ahead[2] - a.ahead[2] * b.ahead[0], a.ahead[0] * b.ahead[0] + a.ahead[2] * b.ahead[2]);
  line.forEach((st, i) => {
    st.turn = [i ? turned(line[i - 1], st) / 2 : 0, i < line.length - 1 ? turned(st, line[i + 1]) / 2 : 0];
    const at3d = (d, s, h) => [st.from[0] + st.ahead[0] * d + st.side[0] * s, st.from[1] + st.ahead[1] * d + h, st.from[2] + st.ahead[2] * d + st.side[1] * s];
    st.on = at3d;
    st.lane = [st.from[0], st.from[2], st.ahead[0], st.ahead[2]];
    const keep = st.turn.map((a) => (Math.abs(a) > 1e-4 ? WAIST[0] * Math.tan(Math.abs(a)) + 0.14 : 0) + FRAME.deep / 2);
    const own = bays.filter((b) => b.at >= st.run && b.at < st.run + st.long).map((b) => ({ ...b, on: b.at - st.run }));
    const doors = own.flatMap((b) => [b.on - 1.05, b.on + 1.05]);
    // A rib at each end unless a door's own stands close by, and one either side of every door.
    const ends = [keep[0], st.long - keep[1]].filter((d) => doors.every((e) => Math.abs(e - d) > 0.78));
    st.stops = [...ends, ...doors].sort((p, q) => p - q);
    st.ribs = [];
    st.cells = [];
    if (st.long - keep[0] - keep[1] < 0.5) st.stops = [];
    st.stops.forEach((d, k) => {
      st.ribs.push(d);
      const next = st.stops[k + 1];
      if (next === undefined) return;
      const door = own.find((b) => Math.abs((d + next) / 2 - b.on) < 0.05);
      const gap = next - d;
      let n = Math.max(1, Math.round(gap / 2.45));
      while (gap / n > 2.95) n += 1;
      for (let j = 0; j < n; j += 1) {
        st.cells.push({ from: d + (gap * j) / n, to: d + (gap * (j + 1)) / n, door });
        if (j) st.ribs.push(d + (gap * j) / n);
      }
    });
  });
  // The lamps: one in a stretch, the next not under 4 m on, some burning lower than others.
  const lamps = [];
  let last = -3;
  for (const st of line) for (const cell of st.cells) {
    const mid = st.run + (cell.from + cell.to) / 2;
    if (mid - last < 4.0 || cell.to - cell.from < 1.0) continue;
    last = mid;
    const own = hashed(mid * 3.1 + seed);
    cell.lamp = [...st.on(mid - st.run, 0, ROOF[1] - 0.09), (own < 0.2 ? 0.5 : 0.85 + 0.4 * own) * (o.lamp ?? 1)];
    lamps.push(cell.lamp);
    at.burning.push(cell.lamp);
    at.hung.push([cell.lamp[0], cell.lamp[1] - HANG, cell.lamp[2]]);
    if (!plain) at.pile.put(at.kit.cone, CONE, [cell.lamp[0], cell.lamp[1] - 0.05 - CONE_HIGH / 2, cell.lamp[2]]);
  }
  if (!lamps.length) {
    // Too short for one of its own: lit from where one would hang.
    const st = line[0];
    lamps.push([...st.on(st.long / 2, 0, ROOF[1] - 0.09), 0.45]);
    at.burning.push(lamps[0]);
  }
  const litAt = (p, st) => {
    const near = lamps.map((l) => [Math.hypot(l[0] - p[0], l[2] - p[2]), l]).sort((a, b) => a[0] - b[0]);
    return { a: near[0][1], b: near[1]?.[1], lane: st.lane };
  };
  // Where a piece drawn on its own face stands (halls/shapes.js): `d` along, on the wall whose foot is [across,
  // up] and which climbs along `way`; `k` which side.
  const lay = (st, d, foot, x, y, z) => {
    const mix = (v) => new THREE.Vector3(st.side[0] * v[0], v[1], st.side[1] * v[0]);
    return new THREE.Matrix4().makeBasis(new THREE.Vector3(...st.ahead).multiplyScalar(x), mix(y), mix(z)).setPosition(...st.on(d, ...foot));
  };
  const slope = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const [low, high] = [slope([FLOOR, 0], WAIST), slope(WAIST, ROOF)];
  const wall = (st, d, k, foot, way) => lay(st, d, [k * foot[0], foot[1]], -k, [k * way[0], way[1]], [-k * way[1], way[0]]);
  // A rib's: x across, z back along the corridor. In a turn it stands in the mitre, drawn out across it.
  const across = (st, d, k = 1, wide = 1, turn = 0) => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const side = [st.side[0] * c - st.ahead[0] * s, st.side[1] * c - st.ahead[2] * s];
    const back = [-(st.ahead[0] * c + st.side[0] * s), -(st.ahead[2] * c + st.side[1] * s)];
    return new THREE.Matrix4().makeBasis(new THREE.Vector3(side[0] * k * wide, 0, side[1] * k * wide), new THREE.Vector3(0, 1, 0), new THREE.Vector3(back[0] * k, 0, back[1] * k)).setPosition(...st.on(d, 0, 0));
  };
  const before = { '-1': '', 1: '' };
  let cells = 0;
  line.forEach((st, i) => {
    const flat = (d, long = 1) => lay(st, d, [0, UP], long, [-1, 0], [0, 1]);
    const roofed = (d) => lay(st, d, [0, ROOF[1]], 1, [1, 0], [0, -1]);
    const rib = (d, wide = 1, turn = 0) => {
      const lit = litAt(st.on(d, 0, 0), st);
      at.lay.put('frame', across(st, d, 1, wide, turn), lit);
      if (o.floor === false) return;
      const e = across(st, d, 1, wide, turn).elements;
      at.lay.put('sill', new THREE.Matrix4().makeBasis(new THREE.Vector3(-e[8], 0, -e[10]), new THREE.Vector3(-e[0], 0, -e[2]), new THREE.Vector3(0, 1, 0)).setPosition(e[12], e[13] + UP, e[14]).scale(new THREE.Vector3(1.05, 1, 1)), lit);   // lapping the plates either side
    };
    for (const d of st.ribs) rib(d);
    if (i < line.length - 1) rib(st.long, 1 / Math.cos(st.turn[1]) + (Math.abs(st.turn[1]) > 0.3 ? 0.012 : 0), st.turn[1]);
    // Between the last rib and a turn, or the whole of a straight too short for any: the walls' mouldings run on.
    const [first, end] = st.stops.length ? [st.stops[0] - FRAME.deep / 2, st.stops.at(-1) + FRAME.deep / 2] : [null, null];
    if (first === null) moulded(at, st, 0, st.long, st.turn, litAt(st.on(st.long / 2, 0, 0), st), o.floor !== false, wall, low, high);
    else {
      if (i > 0 || first > 0.05) moulded(at, st, 0, first, [st.turn[0], 0], litAt(st.on(0, 0, 0), st), o.floor !== false, wall, low, high);
      if (i < line.length - 1 || st.long - end > 0.05) moulded(at, st, end, st.long, [0, st.turn[1]], litAt(st.on(st.long, 0, 0), st), o.floor !== false, wall, low, high);
    }
    for (const cell of st.cells) {
      cells += 1;
      const d = (cell.from + cell.to) / 2;
      const wide = cell.to - cell.from;
      const size = wide >= 2.08 ? WIDE : SLIM;
      const own = seed + st.run + d;
      const lit = { ...litAt(st.on(d, 0, 0), st), fit: (wide - FRAME.deep) / 2 - size.half };
      for (const k of [-1, 1]) {
        if (cell.door?.side === k) continue;
        const choose = (list, n) => { let name = pick(list, n); if (before[k] === name || before[-k] === name) name = list[(list.indexOf(name) + 1) % list.length]; return name; };
        const up = choose(size === WIDE ? UPPER_ : SLIM_UPPER, own + k * 5.3);
        at.lay.put(up, wall(st, d, k, WAIST, high), { ...lit, seed: own * 1.3 + k });
        at.lay.put(pick(size === WIDE ? LOWER : SLIM_LOWER, own * 1.9 + k * 2.1), wall(st, d, k, [FLOOR, 0], low), { ...lit, seed: own * 1.7 + k * 0.3 });
        before[k] = up;
      }
      const lamped = cell.lamp ? { ...lit, a: cell.lamp, b: lit.a === cell.lamp ? lit.b : lit.a } : lit;
      at.lay.put(size === WIDE ? (cell.lamp ? 'roofLamp' : hashed(own * 2.7) < 0.6 ? 'roofTray' : 'roofVent') : cell.lamp ? 'slimLamp' : 'slimRoof', roofed(d), lamped);
      // The deck is drawn out whole to the stretch's length, not slid as the walls are, so it is under every step
      // as it is made; the ring let into it only where that leaves it round.
      if (o.floor !== false) {
        const long = ((wide - FRAME.deep) / 2 + 0.004) / size.half;
        const plates = hashed(own * 4.1);
        const kind = size === SLIM ? (cell.lamp || plates < 0.6 ? 'deckSlim' : 'deckOpenSlim') : cell.lamp || cell.door ? 'deck' : plates < 0.34 ? 'deckOpen' : plates > 0.66 && Math.abs(long - 1) < 0.08 ? 'deckSeal' : 'deck';
        at.lay.put(kind, flat(d, long), { ...lit, fit: 0 });
      }
      // The waist and the ceiling's corners, where one wall's panels meet the next.
      const c = cast();
      const half = wide / 2 - FRAME.deep / 2 + 0.04;
      for (const k of [-1, 1]) {
        if (cell.door?.side !== k) c.pipe([[-half, WAIST[1], k * (WAIST[0] - 0.012)], [half, WAIST[1], k * (WAIST[0] - 0.012)]], 0.042, M.brass, plain ? 6 : 10);
        c.pipe([[-half, ROOF[1] - 0.01, k * (ROOF[0] - 0.005)], [half, ROOF[1] - 0.01, k * (ROOF[0] - 0.005)]], 0.05, M.bronze, plain ? 5 : 8);
      }
      at.lay.add(c.done(false), new THREE.Matrix4().makeBasis(new THREE.Vector3(...st.ahead), new THREE.Vector3(0, 1, 0), new THREE.Vector3(st.side[0], 0, st.side[1])).setPosition(...st.on(d, 0, 0)), lit);
      // Cables slung along one corner or the other, or both, or neither.
      for (const k of [-1, 1]) if (hashed(own * 0.9 + k * 4.4) < 0.52) at.lay.put(hashed(own + k) < 0.5 ? 'loomA' : 'loomB', lay(st, d, [k * ROOF[0], ROOF[1] - 0.02], -k * (wide / 2.4), [-k, 0], [0, -1]), lit);
    }
    // The coral, by a rib, never where its limbs would cross a door.
    if (o.floor !== false) for (const d of st.ribs) for (const k of [-1, 1]) {
      const own = hashed((seed + st.run + d) * 2.9 + k * 7.7);
      if (own > GROWTH[at.id]) continue;
      if (bays.some((b) => b.side === k && Math.abs(b.at - st.run - d) < 2.4) || d < 0.6 || d > st.long - 0.6) continue;
      const way = hashed(own * 91) < 0.5 ? -1 : 1;
      const m = across(st, d + way * 0.24, k);
      at.lay.put(own < GROWTH[at.id] * 0.36 ? 'coralA' : own < GROWTH[at.id] * 0.66 && !bays.some((b) => Math.abs(b.at - st.run - d) < 2.4) ? 'coralB' : 'coralC', m, litAt(st.on(d, 0, 0), st));
    }
    // In a turn, on its outer side.
    if (o.floor !== false && i < line.length - 1 && Math.abs(st.turn[1]) > 0.15) {
      const k = st.turn[1] > 0 ? -1 : 1;
      const m = across(st, st.long, k, 1, st.turn[1]);
      at.lay.put('coralA', m.multiply(new THREE.Matrix4().makeTranslation(WAIST[0] * (1 / Math.cos(st.turn[1]) - 1), 0, 0.22)), litAt(st.on(st.long, 0, 0), st));
    }
  });
  const poses = line.map((st) => ({ x: st.from[0], y: st.from[1], z: st.from[2], along: st.run, ahead: [st.ahead[0], st.ahead[2]] }));
  const tail = line.at(-1);
  const [ex, ey, ez] = tail.on(tail.long, 0, 0);
  poses.push({ x: ex, y: ey, z: ez, along: run, ahead: [tail.ahead[0], tail.ahead[2]] });
  poses.forEach((p, i) => { if (i) p.ahead = [line[i - 1].ahead[0], line[i - 1].ahead[2]]; });
  for (const b of bays) bay(at, poses, b, litAt([pose(poses, b.at).x, 0, pose(poses, b.at).z], line.find((st) => b.at >= st.run && b.at < st.run + st.long)));
  return poses;
}
const UP = 0.005;                                     // the deck stands this clear of whatever else lies at the corridors' level
const HANG = 0.4;                                     // how far under a ceiling lamp's glass its light is taken to come from, for the doors
const CONE_HIGH = ROOF[1] - 0.25;
const CONE = new THREE.CylinderGeometry(0.2, 0.85, CONE_HIGH, 16, 1, true);   // the ceiling lamps' cone of light, from the glass nearly to the floor

// The walls, ceiling and deck of straight `st` from `d0` to `d1` along it with no rib between: the panels'
// mouldings run on by themselves to where they meet the next straight's, `turn` half the turn at either end.
// Each part's outline goes up the wall: [how far up it, how far out of it, its metal].
const RUNS = {
  low: [[0, 0.05], [0.16, 0.05, M.iron], [0.175, 0.035, M.steel], [0.2, 0.03, M.dull], [0.25, 0.03, M.bronze], [0.262, 0.018, M.edge], [0.268, -0.05, M.dull], [1.02, -0.05, M.dull], [1.026, 0.018, M.dull], [1.038, 0.03, M.edge], [1.189, 0.03, M.bronze]],
  high: [[0, 0.03], [0.09, 0.03, M.bronze], [0.102, 0.018, M.edge], [0.108, -0.05, M.dull], [0.96, -0.05, M.dull], [0.966, 0.018, M.dull], [0.978, 0.03, M.edge], [1.1, 0.03, M.bronze], [1.112, 0.018, M.edge], [1.118, -0.05, M.dull], [1.96, -0.05, M.dull], [1.966, 0.018, M.dull], [1.978, 0.03, M.edge], [2.072, 0.03, M.bronze]],
  roof: [[0, 0.03], [0.16, 0.03, M.bronze], [0.172, 0.018, M.edge], [0.178, -0.05, M.dull], [0.96, -0.05, M.dull], [0.966, 0.018, M.dull], [0.978, 0.03, M.edge], [1.35, 0.03, M.bronze]],
};
function moulded(at, st, d0, d1, turn, lit, floored, wall, low, high) {
  const c = cast();
  const ends = (s) => [d0 + s * Math.tan(turn[0]), d1 - s * Math.tan(turn[1])];
  const strip = (p, q, m, open) => {
    const [[a0, a1], [b0, b1]] = [ends(p[0]), ends(q[0])];
    if (a1 - a0 < 1e-3 && b1 - b0 < 1e-3) return;
    const at4 = (s, h, d) => [d, h, s];
    c.quad(at4(...p, a0), at4(...p, Math.max(a0, a1)), at4(...q, Math.max(b0, b1)), at4(...q, b0), m, open);
  };
  for (const k of [-1, 1]) for (const [part, foot, way] of [['low', [FLOOR, 0], low], ['high', WAIST, high], ['roof', ROOF, [-1, 0]]]) {
    const on = ([t, w]) => [k * (foot[0] + way[0] * t - way[1] * w), foot[1] + way[1] * t + way[0] * w];
    RUNS[part].forEach((step, i, all) => {
      if (!i) return;
      const [p, q] = [on(all[i - 1]), on(step)];
      const open = step[2] === M.dull ? 0.55 : 0.95;
      if (k < 0) strip(p, q, step[2], open); else strip(q, p, step[2], open);
    });
  }
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...st.ahead), new THREE.Vector3(0, 1, 0), new THREE.Vector3(st.side[0], 0, st.side[1])).setPosition(...st.from);
  at.lay.add(c.done(false), m, lit);
  // A roundel or two where there is wall enough for them.
  for (const k of [-1, 1]) for (const [foot, way, t, size] of [[[FLOOR, 0], low, 0.645, 0.3], [WAIST, high, 0.535, 0.32], [WAIST, high, 1.54, 0.32]]) {
    const s = k * (foot[0] + way[0] * t);
    const [a, b] = ends(s);
    if (b - a < 2 * size + 0.1) continue;
    const n = Math.floor((b - a - 0.05) / (2 * size + 0.06));
    for (let j = 0; j < n; j += 1) boss(at, wall(st, a + ((b - a) * (j + 0.5)) / n, k, foot, way).multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.05)), 0, t, size, { ...lit, seed: st.run + t * 3 + j + k });
  }
  if (!floored) return;
  const g = cast();
  // Three plates abreast, and the bottom of the seams between them.
  for (const [s0, s1, y] of [[-1.7, -1.0, UP], [-0.992, 0.992, UP], [1.0, 1.7, UP], [-1.003, -0.989, UP - 0.012], [0.989, 1.003, UP - 0.012]]) {
    const [[a0, a1], [b0, b1]] = [ends(s0), ends(s1)];
    g.quad([a0, y, s0], [b0, y, s1], [Math.max(b0, b1), y, s1], [Math.max(a0, a1), y, s0], y < UP ? M.deep : M.tread, y < UP ? 0.15 : 0.95);
  }
  at.lay.add(g.done(false), m, lit, 'deck');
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

// A door let into a corridor's side: a flat face across the walls' bulge at the waist, of plain cast
// plate, edged in bronze, with a door in it (doors.js), and over it the lean of the wall on to the ceiling.
function bay(at, line, b, lit) {
  const half = b.half ?? 0.85;
  const { x, y, z, ahead } = pose(line, b.at);
  const right = [-ahead[1], ahead[0]];
  const out = [right[0] * b.side, right[1] * b.side];
  const where = [x + out[0] * PLANE, y, z + out[1] * PLANE];
  const look = [-out[0], -out[1]];
  const w = b.w ?? 1.1;
  const t = b.t ?? 2.2;
  const m = standing(where, look);
  at.lay.add(plated(new THREE.ShapeGeometry(faceShape(half, LINTEL, outline('door', w + 0.17, t + 0.085, 32)), 1)), m, lit);
  const c = cast();
  // The ends of the bay, from its face back to the walls, and what of the walls shows past them.
  for (const k of [-1, 1]) {
    const pts = [[0, 0], [FLOOR - PLANE, 0], [WAIST[0] - PLANE, WAIST[1]], [0, LINTEL]].map(([s, h]) => [k * half, h, -s]);
    if (k > 0) c.quad(pts[0], pts[1], pts[2], pts[3], M.dull, 0.6);
    else c.quad(pts[3], pts[2], pts[1], pts[0], M.dull, 0.6);
  }
  // Bolts up both sides of the face, out of the door's own frame.
  if (!plain) for (const s of [-1, 1]) for (let h = 0.15; h < LINTEL - 0.1; h += 0.29) if (half - 0.09 > w / 2 + 0.17) c.bolt(s * (half - 0.075), h, 0, 0.013);
  at.lay.add(c.done(false), m, lit);
  const lean = Math.hypot(PLANE - ROOF[0], ROOF[1] - LINTEL);
  const over = m.clone().multiply(new THREE.Matrix4().makeTranslation(0, LINTEL, 0)).multiply(new THREE.Matrix4().makeRotationX(Math.asin((PLANE - ROOF[0]) / lean)));
  const h = cast();
  h.steps((d) => [[-half - 0.06 + d, d], [half + 0.06 - d, d], [half + 0.06 - d, lean - d], [-half - 0.06 + d, lean - d]], [[0, 0, M.dull, 0.5], [0.085, 0, M.dull, 0.8], [0.095, -0.03, M.deep, 0.5], [0.12, -0.03, M.dull, 0.6]]);
  at.lay.add(h.done(false), over, lit);
  for (const s of [-1, 0, 1]) boss(at, over.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.03)), s * 0.42, lean / 2, 0.165, { ...lit, seed: b.at * 1.7 + s });
  door(at, where, look, w, t, { ...b, side: { half, lintel: LINTEL, roof: [PLANE - ROOF[0], ROOF[1]] } });
}

// The lamps that hang nearest before a face, in its own coordinates (`base`).
function lampsBefore(at, base) {
  const into = base.clone().invert();
  return at.hung.map((p) => new THREE.Vector3(...p).applyMatrix4(into)).filter((p) => p.z > 0.3).sort((p, q) => p.length() - q.length()).slice(0, 2).map((p) => p.toArray());
}

// A door in its frame (doors.js), its leaf set back 10 cm from the face it is let into, all in a group
// named for picking. Returns what swings it: its leaf, its measures, and the matrix it hangs by.
function door(at, where, look, w, t, b) {
  const deep = b.deep ?? 0.1;
  const group = new THREE.Group();
  group.name = `tardis-door-${b.id}`;
  at.group.add(group);
  const base = standing([where[0] - look[0] * deep, where[1], where[2] - look[1] * deep], look);
  const maps = floorMaps();
  const made = hang(group, { id: b.id, name: b.name, w, t, base, tint: tintAt(where[0], where[2]), lamps: lampsBefore(at, base), far: Math.hypot(where[0], where[2]), side: b.side && typeof b.side === 'object' ? b.side : null, ground: maps && { map: maps.color, per: PAVED } });
  const holder = { group, door: made, leaf: made.leaf, w, t, frame: base, open: 0, at: [where[0], where[2]] };
  group.userData.holder = holder;
  return holder;
}

// The cast frame round a way through that has no door of doors.js in it, or leaves of its room's own; its timber
// lining goes `deep` back from the hinge line.
function archway(at, where, look, w, t, deep) {
  const base = standing([where[0] - look[0] * 0.1, where[1], where[2] - look[1] * 0.1], look);
  surround(at.group, { w, t, base, tint: tintAt(where[0], where[2]), lamps: lampsBefore(at, base), far: Math.hypot(where[0], where[2]), deep });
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

// Swing a door's leaf `open` (0 shut to 1 wide) about its left edge, and shake it by `rattle`.
function swingLeaf(holder, open, rattle = 0) {
  const leaf = holder.leaf;
  const turn = new THREE.Matrix4().makeTranslation(-holder.w / 2, 0, 0)
    .multiply(new THREE.Matrix4().makeRotationY(-open * 1.75 + rattle))
    .multiply(new THREE.Matrix4().makeTranslation(holder.w / 2, 0, 0));
  leaf.matrix.copy(leaf.userData.base).multiply(turn);
  leaf.matrixWorldNeedsUpdate = true;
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
  const pending = [];                                 // the faces, built once the lamp that lights them hangs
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
    pending.push(() => {
      if (e.door) {
        const near = e.door[0] / 2 + 0.34;
        face(at, [q[0], y, q[1]], [-u[0], -u[1]], near, tall, outline('door', e.door[0] + 0.17, e.door[1] + 0.085, 32), lit);
        for (const k of [-1, 1]) panelled(at, [q[0] + across[0] * k * (near + half) / 2, y, q[1] + across[1] * k * (near + half) / 2], [-u[0], -u[1]], half - near, tall, lit, centre[0] + k * 1.9);
      } else {
        // Close about the opening, its own face and a moulding round it; panels of the wall beside that where there is room.
        const open = hole[hole.length - 1][0];
        const near = half - open > 0.9 ? open + 0.16 : half;
        const look = [-u[0], -u[1]];
        face(at, [q[0], y, q[1]], look, near, tall, hole, lit, M.dull);
        const c = cast();
        c.steps(inside([[hole[0][0], -0.4], [hole.at(-1)[0], -0.4], ...hole.slice(1).reverse()]), [[-0.1, 0, M.dull, 0.5], [-0.1, 0.05, M.dull, 0.8], [-0.088, 0.062, M.edge, 1], [-0.03, 0.062, M.bronze, 1], [-0.018, 0.05, M.edge, 1], [-0.012, 0, M.dull, 0.7]], false);
        at.lay.add(c.done(false), standing([q[0], y, q[1]], look), lit);
        for (const k of near < half ? [-1, 1] : []) panelled(at, [q[0] + across[0] * k * (near + half) / 2, y, q[1] + across[1] * k * (near + half) / 2], look, half - near, tall, lit, centre[0] + k);
      }
    });
    if (e.signs) {
      const band = new THREE.Group();
      band.matrixAutoUpdate = false;
      band.matrix.copy(standing([q[0] - u[0] * 0.012, y, q[1] - u[1] * 0.012], [-u[0], -u[1]]));
      at.group.add(band);
      // Side by side where there are two: one over the other, the upper stood up through the vault's foot.
      const wide = e.signs.length > 1 ? 1.4 : 1.04 * G;
      e.signs.forEach((name, i) => at.signs.push(...plate(band, at.kit, [name], [(i - (e.signs.length - 1) / 2) * (wide + 0.1), A + R + 0.07, 0], wide)));
    }
  }
  ring.sort((a, b) => a.at - b.at);
  const corners = ring.flatMap((entry) => entry.ends);
  at.kit.crossings.push([...centre, Math.max(...corners.map((c) => Math.hypot(c.p[0] - centre[0], c.p[1] - centre[1])))]);
  const apex = [centre[0], y + tall + rise, centre[1]];
  const beam = [apex[0], apex[1] - 0.9, apex[2]];     // where its lamp's light is taken to come from
  at.hung.push(beam);
  const lit = { a: [apex[0], apex[1] - 0.55, apex[2], 1.9 * (o.lamp ?? 1.6)], lane: [centre[0], centre[1], 0, 0] };
  for (const build of pending) build();
  const ground = cast();
  corners.forEach((c, i) => {
    const d = corners[(i + 1) % corners.length];
    const toward = [centre[0] - (c.p[0] + d.p[0]) / 2, centre[1] - (c.p[1] + d.p[1]) / 2];
    const wide = Math.hypot(d.p[0] - c.p[0], d.p[1] - c.p[1]);
    if (wide < 0.02) return;
    // The way a wall between them would look: square to it, toward the middle.
    let look = [(d.p[1] - c.p[1]) / wide, -(d.p[0] - c.p[0]) / wide];
    if (look[0] * toward[0] + look[1] * toward[1] < 0) look = look.map((v) => -v);
    const mid = [(c.p[0] + d.p[0]) / 2, y, (c.p[1] + d.p[1]) / 2];
    const il = Math.abs(toward[0] * look[0] + toward[1] * look[1]);
    if (c.f !== d.f) panelled(at, mid, look, wide, tall, lit, centre[0] + i * 2.3);
    const [e, f] = (c.p[1] - centre[1]) * (d.p[0] - centre[0]) - (c.p[0] - centre[0]) * (d.p[1] - centre[1]) > 0 ? [c.p, d.p] : [d.p, c.p];
    const at0 = (q, k) => [centre[0] + (q[0] - centre[0]) * k, y, centre[1] + (q[1] - centre[1]) * k];
    const edge = c.f === d.f && c.f.hole !== null && !c.f.door ? 0.95 : 0.3;   // shut in under a wall, and not where a corridor runs on
    ground.quad([centre[0], y, centre[1]], [centre[0], y, centre[1]], ...[e, f].map((q) => at0(q, 0.88)), M.tread, [1, 1, 0.95, 0.95]);
    ground.quad(at0(f, 0.88), at0(e, 0.88), at0(e, 1), at0(f, 1), M.tread, [0.95, 0.95, edge, edge]);
    // The vault: from each side a panel of cast plate leans up to the lamp, sunk within a rim, a few
    // roundels in it, fewer toward the top.
    const m = standing([mid[0], y + tall, mid[2]], look);
    const slope = Math.hypot(il, rise);
    m.multiply(new THREE.Matrix4().makeRotationX(Math.atan2(il, rise)));
    const skew = ((apex[0] - mid[0]) * look[1] - (apex[2] - mid[2]) * look[0]);
    const out = [[-wide / 2, 0], [wide / 2, 0], [skew, slope]];
    const c3 = cast();
    c3.steps(inside(out), wide > 1 ? [[0, 0.0, M.dull, 0.4], [0.11, 0, M.dull, 0.8], [0.122, 0.012, M.edge, 1], [0.16, 0.012, M.bronze, 1], [0.172, -0.05, M.dull, 0.5], [0.2, -0.05, M.dull, 0.7]] : [[0, 0, M.dull, 0.6]]);
    at.lay.add(c3.done(false), m, lit);
    if (wide < 1.2) return;
    const field = m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.05));
    for (const [v, size] of [[0.48, 0.3], [1.12, 0.26], [1.68, 0.2]]) {
      const across = wide * (1 - (v + size) / slope) - 0.5;
      const n = Math.min(5, Math.floor((across + 0.1) / (2 * size + 0.12)));
      for (let j = 0; j < n; j += 1) boss(at, field, (skew * v) / slope + (j - (n - 1) / 2) * (2 * size + 0.12), v, size, { ...lit, seed: centre[0] * 0.3 + i + j * 2.1 + v }, 'bossHigh');
    }
  });
  at.lay.add(ground.done(false), new THREE.Matrix4().makeTranslation(0, UP, 0), lit, 'deck');
  // Coral up each corner and over the vault to the lamp, one where two corners meet, `inset` in from
  // the corner toward the middle and `girth` round at its foot before it spreads, and a limb or two of each
  // off across the vault, grown into it.
  const ribbed = corners.filter((c, i) => corners.findIndex((other) => Math.hypot(other.p[0] - c.p[0], other.p[1] - c.p[1]) < 0.1) === i);
  ribbed.forEach((c, i) => {
    const toward = [centre[0] - c.p[0], centre[1] - c.p[1]];
    const tl = Math.hypot(...toward);
    const k = (o.inset ?? 0.12) / tl;
    const p = [c.p[0] + toward[0] * k, c.p[1] + toward[1] * k];
    const lean = (u, h) => [p[0] + toward[0] * u, y + tall * h, p[1] + toward[1] * u];
    const lerp = (u, lift, off = 0) => [p[0] + (apex[0] - p[0]) * u - (toward[1] / tl) * off, y + tall + rise * u - lift, p[1] + (apex[2] - p[1]) * u + (toward[0] / tl) * off];
    const girth = o.girth ?? 0.18;
    const seed = i * 2.3 + centre[0];
    const c3 = cast();
    // It faces the middle up the wall, and turns to face the floor as it runs in under the vault.
    const away = (c0) => { const down = smooth(Math.min(1, Math.max(0, (c0.y - y - tall * 0.8) / 0.9))); return new THREE.Vector3((toward[0] / tl) * (1 - down), -down, (toward[1] / tl) * (1 - down)); };
    const g = girth;
    c3.coral([[p[0], y - 0.04, p[1]], lean(0.008, 0.3), lean(0.014, 0.6), lean(0.016, 0.84), lerp(0.075, 0.24), lerp(0.22, 0.17), lerp(0.5, 0.13), lerp(0.78, 0.13), lerp(0.93, 0.2)], [[g * 0.95, g * 0.95], [g * 0.82, g * 0.82], [g * 0.8, g * 0.78], [g * 0.85, g * 0.85], [g * 0.8, g * 0.75], [g * 0.66, g * 0.6], [g * 0.6, g * 0.5]], { segs: plain ? 18 : 30, sides: plain ? 7 : 11, seed, root: 0.45, end: 0.3, away });
    c3.crust([p[0], y + UP, p[1]], [toward[0] / tl * 0.2, 1, toward[1] / tl * 0.2], g * 1.7, seed, M.root);
    for (const s of plain ? [] : i % 2 ? [-1, 1] : [1]) {
      c3.coral([lean(0.016, 0.86), lerp(0.1, 0.16, s * 0.16), lerp(0.22, 0.1, s * (0.5 + 0.2 * hashed(seed))), lerp(0.3, 0.05, s * (0.76 + 0.2 * hashed(seed + 3))), lerp(0.38, 0.02, s * (0.86 + 0.2 * hashed(seed + 3))), lerp(0.42, -0.08, s * (0.88 + 0.2 * hashed(seed + 3))), lerp(0.43, -0.22, s * (0.89 + 0.2 * hashed(seed + 3)))], [[g * 0.55, g * 0.5], [g * 0.42, g * 0.38], [g * 0.3, g * 0.24], [g * 0.2, g * 0.17]], { segs: 14, sides: 8, seed: seed + s, root: 0.1, end: 0, away });
    }
    at.lay.add(c3.done(false), new THREE.Matrix4(), lit, 'coral');
  });
  // The lamp where the ribs meet, and a seal let into the floor.
  const knob = new THREE.SphereGeometry(0.22, 14, 9);
  at.pile.put(at.mats.brass, knob, [apex[0], apex[1] - 0.2, apex[2]]);
  // Glass pressed in rings, in a deep cast collar the ribs run into.
  const crown = cast();
  const glass = { ink: [1, 1, 1], metal: 0, gloss: 0.9, glass: 2 };
  crown.turned(0, 0, [[0.52, 0, M.dull, 0.5], [0.5, 0.1, M.bronze], [0.46, 0.125, M.edge], [0.4, 0.125, M.bronze], [0.38, 0.1, M.brass], [0.34, 0.1, M.brass], [0.31, 0.05, M.brass]], plain ? 16 : 36);
  crown.turned(0, 0, [[0.31, 0.05, glass, 1, 0, 0.31], [0.2, 0.085, glass, 1, 0, 0.31], [0.1, 0.105, glass, 1, 0, 0.31], [0, 0.11, glass, 1, 0, 0.31]], plain ? 16 : 36);
  at.lay.add(crown.done(false), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(apex[0], apex[1] - 0.36, apex[2]), lit);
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
  const lit = (h) => ({ lane: [cx, cz, 0, 0], bright: 4.5 * fade(h), seed: h * 0.37 });
  const on = (a, h, out = r) => [cx + out * Math.sin(a), LEVEL + h, cz + out * Math.cos(a)];
  for (let i = 0; i < rows.length - 1; i += 1) {
    const c = cast();
    for (let k = 0; k < around; k += 1) {
      const [a, b] = [Math.PI + (k / around) * TAU, Math.PI + ((k + 1) / around) * TAU];
      if (rows[i] === 0 && Math.abs((a + b) / 2 - TAU) < gap + 0.05) continue;
      c.quad(on(b, rows[i]), on(a, rows[i]), on(a, rows[i + 1]), on(b, rows[i + 1]), M.dull, 0.8);
    }
    at.lay.add(c.done(false), new THREE.Matrix4(), lit((rows[i] + rows[i + 1]) / 2));
  }
  // Its roundels, on the side seen from the balcony, thinning out of sight up and down, and the ribs between them.
  const across = plain ? 9 : 13;
  for (let k = 0; k <= across; k += 1) {
    const a = Math.PI + (k / across - 0.5) * 2.5;
    const ribbed = cast();
    ribbed.pipe([on(a + 1.25 / across, -14, r - 0.05), on(a + 1.25 / across, 17, r - 0.05)], 0.16, M.bronze, 8);
    at.lay.add(ribbed.done(false), new THREE.Matrix4(), { ...lit(0), bright: 2.2 });
    for (let h = -9 + (k % 2) * 0.85; h < 9.5; h += 1.7) at.lay.put('farRoundel', standing(on(a, h, r - 0.05), [-Math.sin(a), -Math.cos(a)]), { ...lit(h), seed: k * 1.7 + h });
  }
  // What shines there of itself, as strong as given.
  const burning = (geometry, strong) => at.lay.add(plated(geometry, { ink: [Math.sqrt(0.8 * strong), Math.sqrt(0.42 * strong), Math.sqrt(0.14 * strong)], metal: 0, gloss: 0, glass: 3 }), new THREE.Matrix4(), lit(0));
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
    burning(new THREE.ShapeGeometry(rim, 1).applyMatrix4(m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.005))), 0.7 * fade(h));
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
      burning(dot.translate(cx + Math.sin(turn) * u, LEVEL + h + 0.02, cz + Math.cos(turn) * u), 1.2 * fade(h));
    }
  }
  // Ledges round the walls, every few storeys.
  for (const h of [-16, -5.5, 5.2, 14]) {
    const ledge = new THREE.TorusGeometry(r - 0.25, 0.18, 3, 32).rotateX(Math.PI / 2);
    at.pile.put(at.mats.bronze, ledge, [cx, LEVEL + h, cz]);
    const lights = new THREE.RingGeometry(r - 0.5, r - 0.42, 32, 1).rotateX(-Math.PI / 2);
    burning(lights.translate(cx, LEVEL + h + 0.19, cz), fade(h) + 0.1);
  }
  // The glow of the engine far below and a pale light far above.
  burning(new THREE.CircleGeometry(r, 32).rotateX(-Math.PI / 2).translate(cx, LEVEL - 43, cz), 0.8);
  burning(new THREE.CircleGeometry(r, 32).rotateX(Math.PI / 2).translate(cx, LEVEL + 45, cz), 0.35);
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
    at.signs.push(...plate(sign, at.kit, ['UPPER CORRIDORS'], [0, A + R - 0.3, 0], 0.88));
    for (const k of [-1, 1]) {
      const rod = new THREE.CylinderGeometry(0.008, 0.008, 0.26, 4);
      at.pile.put(at.mats.brass, rod, [where[0] + look[0] * 0.02 + across[0] * k * 0.36, where[1] + A + R - 0.12, where[2] + look[1] * 0.02 + across[1] * k * 0.36]);
    }
    return null;
  }
  const w = b.w ?? 1.2;
  const t = b.t ?? 2.2;
  flanked(at, where, look, END.half, END.tall, outline('door', w + 0.17, t + 0.085, 32), w, t, wallAt);
  return door(at, where, look, w, t, b);
}

///////////////
// Behind the doors
///////////////

// The rooms behind the metal doors, walked into through the leaf: a throat the door's width, then
// a room with its own walls, ceiling and floor at the corridor's level, each lit by its own walls
// and shown only while its door stands open. Each is built in the door's own coordinates: +z back
// toward the corridor, the leaf's hinge line at z = 0, the room running off along -z, on exactly
// the floors plan.js's CLOSETS gives it.
function closet(at, holder, id) {
  const c = CLOSETS[id];
  const room = new THREE.Group();
  room.matrixAutoUpdate = false;
  room.matrix.copy(holder.frame);
  room.visible = false;
  at.group.add(room);
  const made = { group: room, deep: c.deep, half: c.half, front: c.front ?? 0.5, shift: c.shift ?? 0, tall: c.tall ?? A + Math.sqrt(R * R - c.half * c.half) - 0.02 };
  // toRoom takes a point of the ship to the room's own coordinates.
  const ctx = { ...made, room, c, mats: at.mats, plain, toRoom: holder.frame.clone().invert() };
  holder.room = Object.assign(made, CLOSET[id].build(ctx));
  return holder.room;
}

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

// The upper stair's plate: dark bronze raised in a chequer of lozenges, rubbed pale where feet go.
function drawChequer(pen, w, h) {
  pen.fillStyle = '#4A3C2C';
  pen.fillRect(0, 0, w, h);
  const step = w / 32;
  for (let j = 0; j < 32; j += 1) {
    for (let i = 0; i < 32; i += 1) {
      const [x, y] = [(i + 0.5) * step, (j + 0.5) * step];
      const worn = Math.exp(-(((x / w - 0.5) / 0.24) ** 2));
      pen.save();
      pen.translate(x, y);
      pen.rotate((i + j) % 2 ? Math.PI / 4 : -Math.PI / 4);
      for (const [off, color] of [[1.6, 'rgba(14,10,6,0.85)'], [0, `rgb(${Math.round(116 + 92 * worn)},${Math.round(94 + 76 * worn)},${Math.round(66 + 50 * worn)})`], [-1, `rgba(255,226,170,${(0.12 + 0.4 * worn).toFixed(2)})`]]) {
        pen.fillStyle = color;
        pen.beginPath();
        pen.ellipse(off, off, step * (off < 0 ? 0.3 : 0.42), step * (off < 0 ? 0.05 : 0.14), 0, 0, TAU);
        pen.fill();
      }
      pen.restore();
    }
  }
  for (let i = 0; i < 90; i += 1) {
    const [x, y, r] = [hashed(i * 3.3) * w, hashed(i * 5.9) * h, 8 + 34 * hashed(i * 7.1)];
    const g = pen.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hashed(i * 1.7) > 0.4 ? 'rgba(12,8,4,0.28)' : 'rgba(150,80,34,0.2)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = g;
    pen.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}

// One of its risers: a bronze band riveted at its ends, pierced with a row of hexagons; `light` draws
// only what glows, amber behind them and a little of the metal's own colour round each.
function drawRiser(pen, w, h, light) {
  const metalled = pen.createLinearGradient(0, 0, 0, h);
  for (const [at, color] of light ? [[0, '#0C0804'], [1, '#120B05']] : [[0, '#2A2016'], [0.3, '#7A5E3C'], [1, '#4A3824']]) metalled.addColorStop(at, color);
  pen.fillStyle = metalled;
  pen.fillRect(0, 0, w, h);
  const count = 15;
  for (let k = 0; k < count; k += 1) {
    const [x, y, r] = [((k + 0.5) / count) * w, h * 0.54, h * 0.29];
    const hexagon = (size) => {
      pen.beginPath();
      for (let a = 0; a < 6; a += 1) pen.lineTo(x + size * Math.cos((a * TAU) / 6), y + size * Math.sin((a * TAU) / 6));
      pen.closePath();
      pen.fill();
    };
    if (light) {
      const spill = pen.createRadialGradient(x, y, r * 0.8, x, y, r * 2);
      spill.addColorStop(0, 'rgba(255,150,50,0.4)');
      spill.addColorStop(1, 'rgba(255,150,50,0)');
      pen.fillStyle = spill;
      pen.fillRect(x - r * 2, 0, r * 4, h);
    } else {
      pen.fillStyle = '#B08A52';
      hexagon(r * 1.2);
    }
    const burn = 0.62 + 0.38 * hashed(k * 4.1);
    const glass = pen.createRadialGradient(x, y, 0, x, y, r);
    glass.addColorStop(0, `rgba(255,226,160,${burn.toFixed(2)})`);
    glass.addColorStop(1, `rgba(214,112,30,${burn.toFixed(2)})`);
    pen.fillStyle = light ? glass : '#20140A';
    hexagon(r);
  }
}

// Fill each corridor's zone.
export function build({ zones, mats }) {
  const kit = surfaces();
  const parts = { kit, doors: [], lamps: [], cloister: null, rooms: {}, lays: [] };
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
  // The shaft in a layer of its own, as three rooms behind sonic doors stand in the same space (settle).
  parts.shaft = new THREE.Group();
  parts.shaft.name = 'tardis-shaft';
  zones.hall.add(parts.shaft);
  // It is seen where the opening on to it is, and from nowhere else.
  const opening = () => { const { squares, round } = kit.eyes(); return { round, squares: () => squares([-1, 0, 1].map((k) => [hub.s.q[0] + k * R, hub.s.q[1]])) }; };
  const deep = { ...place(parts.shaft, mats, { ...kit, eyes: opening }, 'hall'), id: 'hall' };
  shaft(deep);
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
    { id: 'n', from: westAt, toward: laid(-14, -15), d: 2.35 * G, door: [1.2, 2.2] },
  ], { seal: 1, lamp: 2.2 });   // its lamp bright over the coral and the upper walls (the target's orange-gold)
  parts.doors.push(door(west, [cw.n.q[0], LEVEL, cw.n.q[1]], [0, -1], 1.2, 2.2, { id: 'art', name: 'ART GALLERY' }));
  tube(west, [hub.w.q, HALLS.west[1], HALLS.west[2], cw.e.q], { bays: [{ at: 3.4 * G, side: -1, id: 'sickbay', name: 'SICK BAY' }, { at: 6.0 * G, side: 1, id: 'observatory', name: 'OBSERVATORY' }] });
  const wardrobeDoor = HALLS.west.at(-1);
  tube(west, [cw.w.q, wardrobeDoor]);
  flanked(west, [wardrobeDoor[0], LEVEL, wardrobeDoor[1]], [1, 0], END.half, END.tall, outline('door', WARDROBE.door + 0.17, ARCH.tall + 0.085, 32), WARDROBE.door, ARCH.tall, wallAt);
  archway(west, [wardrobeDoor[0], LEVEL, wardrobeDoor[1]], [1, 0], WARDROBE.door, ARCH.tall);
  const westLamp = new THREE.PointLight(lampTint(...laid(-7, -18.6)), 1.4, 10 * G, 1);
  westLamp.position.set(laid(-7, -18.6)[0], LEVEL + 3.2, laid(-7, -18.6)[1]);
  zones.west.add(westLamp);
  west.lamps.push(westLamp);

  // East: from the hub to the crossing, the library beyond it, the spur north to the glass
  // door, the loop south.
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
  const [entryWide, entryTall] = [2 * LIBRARY.entry.half, LIBRARY.entry.spring + LIBRARY.entry.half];
  flanked(east, [libraryDoor[0], LEVEL, libraryDoor[1]], [-1, 0], END.half, END.tall, outline('door', entryWide + 0.17, entryTall + 0.085, 32), entryWide, entryTall, wallAt);
  archway(east, [libraryDoor[0], LEVEL, libraryDoor[1]], [-1, 0], entryWide, entryTall);
  const glassAt = HALLS.eastSpur.at(-1);
  const spurU = unit(HALLS.eastSpur.at(-2), glassAt);
  const glass = CLOSETS.glass;
  tube(east, [ce.n.q, HALLS.eastSpur[1], glassAt], { bays: [{ at: 6.91 * G, side: -1, id: 'reconfiguration', name: 'ARCHITECTURAL RECONFIGURATION', w: 1.0 }] });
  parts.doors.push(ending(east, [glassAt[0], LEVEL, glassAt[1]], [-spurU[0], -spurU[1]], 'door', { id: 'glass', w: glass.w, t: glass.t }));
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
  // Solid steps of brass-edged iron, their tops raised in a chequer worn bright down the middle, and
  // a row of lit cells pierced in each riser, as under the console.
  const tread = metal(std('#FFFFFF', { rough: 0.42, metal: 0.45, emissive: '#FFFFFF', ei: 0.3, flat: false }), { grime: 0.4, chips: 0, relief: 0.1 });
  tread.map = canvasTex(512, 512, drawChequer);
  tread.map.wrapS = tread.map.wrapT = THREE.RepeatWrapping;
  tread.emissiveMap = tread.map;
  const riser = metal(std('#FFFFFF', { rough: 0.45, metal: 0.4, emissive: '#FFFFFF', ei: 0.75, flat: false }), { grime: 0.3, chips: 0, relief: 0.1 });
  riser.map = canvasTex(1024, 96, (pen, w, h) => drawRiser(pen, w, h, false));
  riser.emissiveMap = canvasTex(1024, 96, (pen, w, h) => drawRiser(pen, w, h, true));
  // A slab whose picture runs in metres over its top, one repeat to the stair's width across it.
  const slab = (w, h, d) => {
    const box = new THREE.BoxGeometry(w, h, d);
    const uv = box.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setY(i, uv.getY(i) * (i >= 8 && i < 16 ? d / wide : h / wide));
    return box;
  };
  const wide = FLOOR * 2 + 0.2;  // the treads and the landing, under the round wall's foot
  for (let i = 0; i < 14; i += 1) {
    const u = (i + 0.5) / 14;
    const p = ahead(s1, stairU, u * UPPER.run);
    const h = UPPER.rise * ((i + 1) / 14);
    at3(loopWest.pile, tread, slab(wide, h, 0.3), [p[0], LEVEL + h / 2, p[1]], Math.atan2(stairU[0], stairU[1]));
    at3(loopWest.pile, riser, new THREE.PlaneGeometry(wide, UPPER.rise / 14 - 0.03).rotateY(Math.PI), [p[0] - stairU[0] * 0.153, LEVEL + h - UPPER.rise / 28 - 0.012, p[1] - stairU[1] * 0.153], Math.atan2(stairU[0], stairU[1]));
    at3(loopWest.pile, mats.brass, new THREE.BoxGeometry(wide, 0.03, 0.04), [p[0] - stairU[0] * 0.14, LEVEL + h - 0.012, p[1] - stairU[1] * 0.14], Math.atan2(stairU[0], stairU[1]));
  }
  // The floor from the gate to the first step, at the corridor's level.
  const apron = ahead(gateAt, stairU, 0.55);
  at3(loopWest.pile, tread, slab(wide, 0.06, 1.1), [apron[0], LEVEL - 0.03, apron[1]], Math.atan2(stairU[0], stairU[1]));
  // The landing: on from the last step to the far wall of the turn, then along to the blind end,
  // the two overlapping a hand's breadth so no seam opens between them. Neither reaches back over the stair.
  const reach = Math.hypot(UPPER.turn[0] - s2[0], UPPER.turn[1] - s2[1]) + FLOOR + 0.1;
  const level = ahead(s2, stairU, reach / 2);
  at3(loopWest.pile, tread, slab(wide, 0.06, reach), [level[0], top - 0.03, level[1]], Math.atan2(stairU[0], stairU[1]));
  const run = Math.hypot(UPPER.end[0] - UPPER.turn[0], UPPER.end[1] - UPPER.turn[1]) - FLOOR;
  const landing = ahead(UPPER.end, UPPER.on, -run / 2);
  at3(loopWest.pile, tread, slab(wide, 0.06, run), [landing[0], top - 0.03, landing[1]], Math.atan2(UPPER.on[0], UPPER.on[1]));
  panelled(loopWest, [UPPER.end[0], top, UPPER.end[1]], [-UPPER.on[0], -UPPER.on[1]], 2 * END.half, END.tall, litNear(loopWest, [UPPER.end[0], top, UPPER.end[1]], [-UPPER.on[0], -UPPER.on[1]]), 3);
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
  tube(loopWest, [cl.se.q, loopWestBend, cs.w.q], { bays: [{ at: 2.9 * G, side: 1, id: 'secondary', name: 'SECONDARY CONSOLE ROOM', w: 1.3, t: 2.15 }] });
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
  flanked(south, [zeroDoor[0], LEVEL, zeroDoor[1]], [0, 1], END.half, END.tall, outline('door', ZERO.door + 0.17, ARCH.tall + 0.085, 32), ZERO.door, ARCH.tall, wallAt);
  archway(south, [zeroDoor[0], LEVEL, zeroDoor[1]], [0, 1], ZERO.door, ARCH.tall, 0.0965);   // the bedroom lines its own way through (zero-door.js)
  const cloisterAt = HALLS.southSpur.at(-1);
  const cloisterU = unit(bend, cloisterAt);
  tube(south, [cb.s.q, cloisterAt], { bays: [{ at: 4.0 * G, side: -1, id: 'starcharts', name: 'STAR CHARTS', w: 1.0 }] });
  parts.cloister = ending(south, [cloisterAt[0], LEVEL, cloisterAt[1]], [-cloisterU[0], -cloisterU[1]], 'door', { id: 'cloister', name: 'CLOISTER ROOM', w: 1.4, t: 2.4 });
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
  for (const at of [hall, deep, west, east, loopWest, loopEast, south]) {
    finish(at);
    parts.lays.push(at.lay);
    for (const lamp of at.lamps) {
      lamp.userData.base = { color: lamp.color.clone(), intensity: lamp.intensity, far: Math.hypot(lamp.position.x, lamp.position.z) };
      parts.lamps.push(lamp);
    }
  }
  parts.doors = Object.values(parts.rooms);
  parts.signs = [hall, west, east, loopWest, loopEast, south].flatMap((at) => at.signs);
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
  ['reconfiguration', 'Architectural reconfiguration'], ['glass', 'Glass door: the glass way'], ['squash', 'Squash court'],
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
  const [across, along] = inRoom(c, feet.x, feet.z);
  if (along > (c.from ?? -0.25) - 0.1 && along < c.deep + 0.3 && Math.abs(across - (along < (c.front ?? 0.5) ? 0 : c.shift ?? 0)) < c.half + 0.15) return true;
  return AREAS.find((area) => area.id === c.hall).shapes.some((shape) => shape.latch === id && within(shape, feet.x, feet.z));
}

// Bigger on the inside: these rooms stand where the shaft does, and the two are never both there. In
// the hub, the only place that looks into the shaft, it is drawn and the rooms are not; anywhere
// else it gives way to whichever of them stands open.
const THROUGH_SHAFT = ['observatory', 'kitchen', 'squash'];
function settle(parts, zone) {
  let gives = false;
  for (const id of THROUGH_SHAFT) {
    const holder = parts.rooms[`tardis-door-${id}`];
    if (!holder?.room) continue;
    holder.room.group.visible = holder.open > 0.001 && zone !== 'hall';
    gives ||= holder.room.group.visible;
  }
  if (parts.shaft) parts.shaft.visible = !gives;
}

// A door in a corridor's side is drawn only where it can be seen from, or stands open.
function look(parts, feet) {
  if (!parts.looked || Math.hypot(feet.x - parts.looked.x, feet.z - parts.looked.z) >= 0.5) parts.looked = { x: feet.x, z: feet.z };
  const { round, squares } = parts.kit.eyes();
  const sees = round(parts.looked);
  for (const holder of Object.values(parts.rooms)) {
    holder.squares ??= { of: squares([-1, 0, 1].map((k) => [holder.at[0] + k * holder.frame.elements[0], holder.at[1] + k * holder.frame.elements[2]])) };
    holder.group.visible = holder.open > 0.001 || sees(holder.squares.of);
  }
}

// The doors, then what the rooms behind them have to touch, each moved with what its room's build() gave.
export const controls = [...SHUT.map(([id, label]) => ({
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
      stirred(holder.door, holder.open, hum.time.value, holder.to > holder.open ? 'sonic' : holder.open < 0.5 ? 'refused' : null);
    }
    if (holder.to < holder.from && standingIn(id, parts.feet)) {
      holder.to = holder.from = 1;
      holder.open = 1;
      stirred(holder.door, 1, hum.time.value);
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
    stirred(holder.door, holder.open, hum.time.value);
    if (holder.room) holder.room.group.visible = holder.open > 0.001;
    settle(parts, parts.zone);
    LATCH[id] = holder.open;
  },
})), ...Object.entries(CLOSET).flatMap(([id, room]) => (room.controls ?? []).map((control) => ({
  ...control,
  move: (p, parts, state) => control.move?.(p, parts?.rooms?.[`tardis-door-${id}`]?.room, state, parts),
})))];

// The swell along the walls, harder in flight. While a session waits on the owner the cloister
// bell tolls: red out along every wall from the console, every lamp with it, and the cloister
// room's door glows. The rooms behind the doors that stand open keep moving.
const RED = new THREE.Color('#FF2A18');
export function idle(t, parts, drive = {}, inner) {
  hum.time.value = t;
  hum.surge.value = 0.22 + 0.9 * (drive.flight ?? 0);
  hum.alarm.value = drive.cloister ? 1 : 0;
  if (!parts?.cloisterGlow) return;
  parts.tool = inner?.eggs?.finds?.tool?.mode === 'held';
  parts.feet = drive.feet;
  parts.zone = drive.zone;
  LATCH.within = roomAt(drive.feet);                  // what is walled off from that room is not drawn (plan.js DOORWAYS)
  const own = CLOSETS[LATCH.within];                  // nor what of a corridor stands past its front wall (halls/light.js)
  if (own) hum.front.value.set(own.in[0], own.in[1], own.at[0] * own.in[0] + own.at[1] * own.in[1] + 0.43);
  else hum.front.value.set(0, 0, 1);
  settle(parts, drive.zone);
  // The corridors' pieces near the feet are drawn in full, the rest more simply, those out of sight not at all.
  if (drive.feet) for (const lay of parts.lays) lay.near(drive.feet, undefined, t);
  if (drive.feet) look(parts, drive.feet);
  // The doors' own lights, those near the owner.
  pulse(t, hum.surge.value, hum.alarm.value);
  for (const holder of Object.values(parts.rooms)) {
    if (!holder.door) continue;
    tend(holder.door, t, drive.feet ? Math.hypot(drive.feet.x - holder.at[0], drive.feet.z - holder.at[1]) : 0, parts.tool);
  }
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
  // The glass way is seen through its door's panes while it is shut, from anywhere before it.
  const pane = parts.rooms['tardis-door-glass'];
  if (pane?.room && drive.feet) {
    const [across, along] = inRoom(CLOSETS.glass, drive.feet.x, drive.feet.z);
    pane.room.group.visible = !pane.room.holding?.(pane.open > 0.5) && (pane.open > 0.001 || (along < 0 && along > -16 && Math.abs(across) < 3 && Math.abs(drive.feet.y - LEVEL) < 1));
  }
  for (const id of Object.keys(CLOSET)) {
    const room = parts.rooms[`tardis-door-${id}`]?.room;
    if (room?.group.visible) room.idle?.(t, { ...drive, tool: parts.tool });   // and whether a sonic is in the hand
  }
}
