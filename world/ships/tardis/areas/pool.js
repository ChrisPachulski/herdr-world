// The swimming pool, through the arch at the end of the library's aisle: a tiled bath hall under a
// vault that stands open on the space round the ship, live, between a frame of coffers and fine chrome
// ribs, with a thermal window on the same at each end,
// water that moves and shows the vault and its lamps, light off the water rippling over the tiles
// and the vault, a Gallifreyan seal in mosaic on the far wall and another on the pool's floor, a
// springboard at the deep end that bows under the owner, steps down into the shallow end, chrome
// ladders, a bench and towels, palms, a life ring, and a clock whose second hand runs backwards.
// Walk down the steps and along the floor to the deep end and the eye goes under: the water
// turns the hall blue-green, its surface overhead shows the vault through a bright window, and the
// light off it plays harder over the tiles.
import { THREE, std, basic, canvasTex, sign, glow, text, fitFont } from '../../../../storyboard/rig.js';
import { TAU, FACE, heap, gallifreyan } from '../kit.js';
import { LEVEL, POOL, DOORWAYS, BATH, BOARD, MOUNT, GROTTO, LOUNGERS, CHEST, bathY, tollAt } from '../plan.js';
import { createWater } from './water.js';
import * as depths from './depths.js';
import { dice, arched, PASS } from './library.js';
import { metal, shadeRoom, plain } from '../worn.js';
import { relief } from '../../../../storyboard/shipkit.js';
import { loadProp, placed } from '../props/props.js';
import { openOnSpace, SPACE_LOOK } from '../openspace.js';
import { shine } from '../self.js';
import * as trim from './pool-trim.js';

const [CX, CZ] = POOL.at;
const X0 = CX - POOL.half[0];                       // the west end
const X1 = CX + POOL.half[0];                       // the east end, the deep end
const Z0 = CZ - POOL.half[1];                       // the south wall, with the mosaic
const Z1 = CZ + POOL.half[1];                       // the north wall, with the arch from the library
const TOP = LEVEL + POOL.tall;                      // the crown of the vault
const SPRING = LEVEL + 3.6;                         // where the vault springs from the long walls
const RISE = TOP - SPRING;
// The radius of the vault.
const BEND = (POOL.half[1] ** 2 + RISE ** 2) / (2 * RISE);
const SURFACE = LEVEL - 0.15;                       // the water's surface
const WATER = { x0: POOL.water.at[0] - POOL.water.half[0], x1: POOL.water.at[0] + POOL.water.half[0], z0: POOL.water.at[1] - POOL.water.half[1], z1: POOL.water.at[1] + POOL.water.half[1] };
const LIP = 0.3;                                    // the coping round the water
const ARCH = DOORWAYS.find((entry) => entry.id === 'pool').at;
const GAP = Z1 - ARCH[2];                           // between the library's wall and the pool's, negative: the arch's depth
// The vault's ribs, evenly along the long walls, the outermost 80 cm in from the end walls.
const RIBS = [-3, -2, -1, 0, 1, 2, 3].map((k) => CX + (k * (POOL.half[0] - 0.8)) / 3);
const SKY = (POOL.half[1] * 9) / 16;                // half the width of the opening over the hall, on a line of the vault's own rows
// The thermal windows in the end walls: half their width, their sill, and how far inside the
// vault their heads keep.
const FAN = { half: 3.2, sill: SPRING + 0.1, inset: 0.35 };
const SHADOW = { out: 0.8, high: 1.85, wide: 2.2, tall: 2.4 };   // each crown's shadow on its two walls: metres from the trunk along the wall, its middle's height, its size
const PALMS = [[X0 + 0.45, Z1 - 0.45], [X1 - 0.45, Z1 - 0.45], [X0 + 0.45, Z0 + 0.45], [X1 - 0.45, Z0 + 0.45]];   // in the corners, on plan.js's pots
const CORNICE_BAND = 0.16;                          // metres: the dark band along the top of the long walls
const CAPITAL_TOP = 0.026;                          // metres: the lit band along the top of each capital
const NICHE = { half: 0.62, sill: 1.6, spring: 0.95 };   // the blind arches: half their width, their sill's height, and how far over it their round heads start
const GLOBE = { high: 2.45, out: 0.32, r: 0.16 };   // the pilasters' opal lamps: their height, how far they stand from the wall, their radius
const CUBE = new THREE.BoxGeometry(1, 1, 1);
const POST = new THREE.CylinderGeometry(1, 1, 1, 8);
// A box with only the sides that are ever seen: +x, -x, up, down, toward the hall, toward the wall.
const sides = (...kept) => {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const all = Array.from(box.index.array);
  box.setIndex(kept.flatMap((k) => all.slice(k * 6, k * 6 + 6)));
  return box;
};
const HUNG = sides(0, 1, 3);                        // seen from below
const BEAM = sides(3, 4, 5);                        // seen from below, along the hall
const HEAD = sides(0, 1, 3, 4);                     // a capital's step
const vault = (z) => SPRING + Math.sqrt(Math.max(0, BEND * BEND - (z - CZ) ** 2)) - (BEND - RISE);


///////////////
// Drawing
///////////////

// Glazed tiles `across` to the picture, each a little different, with pale grout between.
function tiles(across, colors, grout, seed) {
  return (pen, w, h) => {
    const rand = dice(seed);
    const s = w / across;
    pen.fillStyle = grout;
    pen.fillRect(0, 0, w, h);
    for (let r = 0; r < across; r += 1) {
      for (let c = 0; c < across; c += 1) {
        pen.fillStyle = colors[Math.floor(rand() * colors.length)];
        const g = Math.max(1.5, s * 0.05);          // grout about a twentieth of a tile, so the grid holds at a distance
        pen.fillRect(c * s + g, r * s + g, s - 2 * g, s - 2 * g);
        pen.fillStyle = `rgba(255,255,255,${0.05 + rand() * 0.08})`;
        pen.fillRect(c * s + 2, r * s + 2, s * 0.5, s * 0.18);
      }
    }
  };
}

// Tiles with a face to them: each glazed a little apart from its neighbours, clouded, its edges
// bevelled (lit along the top and left, dark along the foot) and sunk in dark grout. `rows` courses
// of `across` tiles, every other course set half a tile on when `brick`.
function glazed(across, rows, colors, grout, seed, brick = false) {
  return (pen, w, h) => {
    const rand = dice(seed);
    const [tw, th] = [w / across, h / rows];
    const g = Math.max(1.5, Math.min(tw, th) * 0.035);
    const lip = Math.min(tw, th) * 0.07;
    pen.fillStyle = grout;
    pen.fillRect(0, 0, w, h);
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < across; c += 1) {
        const ink = colors[Math.floor(rand() * colors.length)];
        const cloud = rand();
        const start = (c + (brick && r % 2 ? 0.5 : 0)) * tw;
        for (const x of start + tw > w ? [start, start - w] : [start]) {   // a course's cut tile runs on at the picture's other side
          const y = r * th;
          pen.fillStyle = ink;
          pen.fillRect(x + g, y + g, tw - 2 * g, th - 2 * g);
          const sheen = pen.createLinearGradient(x, y, x + tw * 0.6, y + th);
          sheen.addColorStop(0, `rgba(255,255,255,${(0.1 + 0.2 * cloud).toFixed(3)})`);
          sheen.addColorStop(0.55, 'rgba(255,255,255,0)');
          sheen.addColorStop(1, `rgba(0,0,0,${(0.06 + 0.12 * (1 - cloud)).toFixed(3)})`);
          pen.fillStyle = sheen;
          pen.fillRect(x + g, y + g, tw - 2 * g, th - 2 * g);
          pen.fillStyle = 'rgba(255,255,255,0.4)';
          pen.fillRect(x + g, y + g, tw - 2 * g, lip * 0.6);
          pen.fillRect(x + g, y + g, lip * 0.5, th - 2 * g);
          pen.fillStyle = 'rgba(20,10,0,0.3)';
          pen.fillRect(x + g, y + th - g - lip, tw - 2 * g, lip);
          pen.fillRect(x + tw - g - lip * 0.6, y + g, lip * 0.6, th - 2 * g);
        }
      }
    }
  };
}

// A coffer of the vault: a stepped frame of teal glaze round a sunk field of deep blue-green
// tesserae, a gilt line round it and a gilt star of eight points in its middle.
function drawCoffer(pen, w, h, writing = 0) {
  const rand = dice(53 + writing);
  pen.fillStyle = '#1C5458';
  pen.fillRect(0, 0, w, h);
  const step = (k, light, dark, field) => {
    const a = w * k;
    const b = w - a;
    for (const [ink, points] of [[dark, [[a, a], [b, a], [a, b]]], [light, [[b, b], [b, a], [a, b]]]]) {
      pen.fillStyle = ink;
      pen.beginPath();
      points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
      pen.fill();
    }
    pen.fillStyle = field;
    pen.fillRect(a + w * 0.02, a + w * 0.02, b - a - w * 0.04, b - a - w * 0.04);
  };
  step(0.06, '#5FB4AC', '#0E3034', '#2A7274');
  step(0.13, '#D8AE58', '#8A6424', '#174A52');
  step(0.17, '#3E9490', '#0A2A32', '#123E4C');
  const s = w / 40;
  for (let y = w * 0.2; y < w * 0.79; y += s) {
    for (let x = w * 0.2; x < w * 0.79; x += s) {
      const near = 1 - Math.min(1, Math.hypot(x - w / 2, y - w / 2) / (w * 0.42));
      const v = rand() * 22 + near * 46;
      pen.fillStyle = `rgb(${Math.round(16 + v * 0.5)}, ${Math.round(70 + v)}, ${Math.round(88 + v)})`;
      pen.fillRect(x + 1, y + 1, s - 2, s - 2);
    }
  }
  if (writing) {
    gallifreyan(pen, w / 2, h / 2, w * 0.25, '#F0CC78', writing);
    return;
  }
  for (const [reach, waist, ink, turn] of [[0.2, 0.06, '#A87A30', Math.PI / 8], [0.24, 0.065, '#F0CC78', 0]]) {
    pen.fillStyle = ink;
    pen.beginPath();
    for (let k = 0; k < 16; k += 1) {
      const a = (k / 16) * TAU + turn;
      const r = w * (k % 2 ? waist : reach);
      pen.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r);
    }
    pen.fill();
  }
  pen.fillStyle = '#FFF0C0';
  pen.beginPath();
  pen.arc(w / 2, w / 2, w * 0.035, 0, TAU);
  pen.fill();
}

// Four coffers to the picture, stars and Gallifreyan writing by turns.
function drawCoffers(pen, w, h) {
  [[0, 0, 0], [1, 0, 7], [0, 1, 22], [1, 1, 0]].forEach(([c, r, writing]) => {
    pen.save();
    pen.translate((c * w) / 2, (r * h) / 2);
    drawCoffer(pen, w / 2, h / 2, writing);
    pen.restore();
  });
}

// The height of square tiles `across` to the picture as a normal map: each a low pillow tipped a
// little its own way, as laid by hand, in a sunk grout. Null where there is no canvas.
function tileRelief(across, size, seed, strength) {
  if (plain) return null;
  const drawn = canvasTex(size, size, (pen, w, h) => {
    const rand = dice(seed);
    const s = w / across;
    pen.fillStyle = 'rgb(70,70,70)';
    pen.fillRect(0, 0, w, h);
    for (let r = 0; r < across; r += 1) {
      for (let c = 0; c < across; c += 1) {
        const x = c * s;
        const y = r * s;
        const a = rand() * TAU;
        const tip = pen.createLinearGradient(x + s / 2 - Math.cos(a) * s / 2, y + s / 2 - Math.sin(a) * s / 2, x + s / 2 + Math.cos(a) * s / 2, y + s / 2 + Math.sin(a) * s / 2);
        tip.addColorStop(0, 'rgb(168,168,168)');
        tip.addColorStop(1, 'rgb(188,188,188)');
        for (const [inset, ink] of [[1.5, 'rgb(130,130,130)'], [3, tip]]) {
          pen.fillStyle = ink;
          pen.fillRect(x + inset, y + inset, s - 2 * inset, s - 2 * inset);
        }
      }
    }
  });
  const normal = drawn.image?.getContext ? relief(drawn.image, { strength, wrap: true }) : null;
  if (!normal) return null;
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.anisotropy = 8;
  return normal;
}

// Every wall tile its own: no two neighbours the same shade or the same polish, one in fourteen
// fired honey and one in twenty pale celadon, and the lamps at the pilasters' heads mirrored in the
// glaze, broken from tile to tile because each is set a hair out of true.
function glaze(material, lamps) {
  if (plain) return;
  const worn = material.onBeforeCompile;
  const key = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    worn?.call(material, shader, renderer);
    shader.uniforms.glazeLamps = { value: lamps };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlazeAt;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGlazeAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vGlazeAt;
uniform vec3 glazeLamps[${lamps.length}];
vec3 glazeDice(vec2 c) { return fract(sin(vec3(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)), dot(c, vec2(419.2, 371.9)))) * 43758.5453); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
vec3 glazeOwn = glazeDice(floor(vMapUv * 8.0));
diffuseColor.rgb *= mix(0.86, 1.1, glazeOwn.x);
diffuseColor.rgb *= glazeOwn.y > 0.93 ? vec3(1.0, 0.8, 0.54) : glazeOwn.y < 0.05 ? vec3(0.72, 0.93, 0.82) : vec3(1.0);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor *= mix(0.6, 1.9, glazeOwn.z);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance *= mix(0.86, 1.1, glazeOwn.x);
{
  vec2 inTile = abs(fract(vMapUv * 8.0) - 0.5);
  float onGlaze = 1.0 - smoothstep(0.43, 0.47, max(inTile.x, inTile.y));
  vec3 out3 = normalize(cameraPosition - vGlazeAt);
  vec3 flat3 = normalize(cross(dFdx(vGlazeAt), dFdy(vGlazeAt)));
  flat3 *= sign(dot(flat3, out3));
  vec2 pillow = (fract(vMapUv * 8.0) - 0.5) * 0.05;
  vec3 side3 = normalize(cross(vec3(0.0, 1.0, 0.0), flat3));
  vec3 set3 = normalize(flat3 + side3 * ((glazeOwn.y - 0.5) * 0.07 + pillow.x) + vec3(0.0, (glazeOwn.z - 0.5) * 0.09 + pillow.y, 0.0));
  vec3 off3 = reflect(-out3, set3);
  float glint = 0.0;
  for (int i = 0; i < ${lamps.length}; i++) {
    float hot = max(dot(off3, normalize(glazeLamps[i] - vGlazeAt)), 0.0);
    glint += pow(hot, 1400.0) * 1.5 + pow(hot, 140.0) * 0.16;
  }
  totalEmissiveRadiance += vec3(1.0, 0.76, 0.42) * min(glint, 1.6) * onGlaze * mix(1.0, 0.45, glazeOwn.z);
}`);
  };
  material.customProgramCacheKey = () => `${key ? key.call(material) : ''}-pool-glaze`;
}

// The coping wet from the pool: the lamps' streaks in the deck run on across its stone, broken by
// the damp, as wetDeck() lays them on the tiles beside it.
function wetStone(material, lamps) {
  if (plain) return;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wetLamps = { value: lamps };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWetAt;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWetAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWetAt;\nuniform vec3 wetLamps[${lamps.length}];`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 eye3 = normalize(cameraPosition - vWetAt);
  vec3 back3 = vec3(-eye3.x, eye3.y, -eye3.z);
  vec2 across2 = normalize(vec2(-back3.z, back3.x));
  float damp = 0.65 + 0.35 * sin(vWetAt.x * 5.1 + 1.7 * sin(vWetAt.z * 4.3)) * sin(vWetAt.z * 6.7 + 1.3 * sin(vWetAt.x * 3.1));
  float lit = 0.0;
  for (int i = 0; i < ${lamps.length}; i++) {
    vec3 t = normalize(wetLamps[i] - vWetAt);
    float side = dot(t.xz, across2);
    float up = t.y - back3.y;
    lit += (exp(-side * side / 0.00022) + 0.25 * exp(-side * side / 0.003)) * exp(-up * up / 0.12);
  }
  totalEmissiveRadiance += vec3(1.0, 0.78, 0.46) * min(lit, 1.5) * damp * 0.5;
}`);
  };
  material.customProgramCacheKey = () => 'tardis-pool-wetstone';
}

// The deck's tiles: squares of pale blue-grey stone, clouded, with dark grout.
function drawDeck(pen, w, h) {
  // Quarter-metre squares (four to the metre) of one even pale blue-grey stone, softly mottled,
  // with thin grout and a fine speckle where the wet catches the light.
  const rand = dice(23);
  pen.fillStyle = '#5E7080';
  pen.fillRect(0, 0, w, h);
  const s = w / 4;
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const x = c * s + 1;
      const y = r * s + 1;
      pen.fillStyle = '#CCD8E0';
      pen.fillRect(x, y, s - 2, s - 2);
      pen.save();
      pen.beginPath();
      pen.rect(x, y, s - 2, s - 2);
      pen.clip();
      for (let k = 0; k < 10; k += 1) {
        const cx = x + rand() * s;
        const cy = y + rand() * s;
        const rr = 10 + rand() * 40;
        const cloud = pen.createRadialGradient(cx, cy, 0, cx, cy, rr);
        cloud.addColorStop(0, rand() < 0.6 ? 'rgba(92,122,146,0.16)' : 'rgba(240,250,255,0.16)');
        cloud.addColorStop(1, 'rgba(0,0,0,0)');
        pen.fillStyle = cloud;
        pen.fillRect(cx - rr, cy - rr, 2 * rr, 2 * rr);
      }
      pen.restore();
    }
  }
  // A small lozenge of blue glaze with a pale edge let in where four tiles meet, one to the metre.
  for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
    for (const [r, ink] of [[0.42, '#3E5262'], [0.37, '#B4C6D2'], [0.31, '#185A74'], [0.2, '#2A86A0']]) {
      pen.fillStyle = ink;
      pen.beginPath();
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) pen.lineTo(cx + dx * r * s, cy + dy * r * s);
      pen.fill();
    }
  }
  for (let k = 0; k < 1400; k += 1) {
    pen.fillStyle = rand() < 0.55 ? `rgba(240,250,255,${(0.25 + rand() * 0.45).toFixed(2)})` : 'rgba(60,84,104,0.25)';
    pen.fillRect(rand() * w, rand() * h, 1.2, 1.2);
  }
}

// A slab of the coping, 60 by 30 cm: pale blue-grey stone with a grout line at its end and a
// rounded, lit front edge.
function drawCoping(pen, w, h) {
  const face = pen.createLinearGradient(0, 0, 0, h);
  face.addColorStop(0, '#D6E0E6');
  face.addColorStop(0.85, '#C8D6DE');
  face.addColorStop(1, '#EAF2F6');
  pen.fillStyle = face;
  pen.fillRect(0, 0, w, h);
  const rand = dice(29);
  for (let k = 0; k < 10; k += 1) {
    const cx = rand() * w;
    const cy = rand() * h;
    const rr = 10 + rand() * 40;
    const cloud = pen.createRadialGradient(cx, cy, 0, cx, cy, rr);
    cloud.addColorStop(0, 'rgba(90,120,146,0.14)');
    cloud.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = cloud;
    pen.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
  }
  // Fine veins through the stone, and each slab's ends eased: a lit arris one side of the joint, a
  // shaded one the other.
  for (let k = 0; k < 9; k += 1) {
    let x = rand() * w;
    let y = rand() * h;
    pen.strokeStyle = `rgba(${rand() < 0.5 ? '84,112,136' : '240,250,255'},${(0.22 + rand() * 0.28).toFixed(2)})`;
    pen.lineWidth = 0.6 + rand() * 1.4;
    pen.beginPath();
    pen.moveTo(x, y);
    for (let i = 0; i < 7; i += 1) { x += 6 + rand() * 14; y += (rand() - 0.5) * 18; pen.lineTo(x, y); }
    pen.stroke();
  }
  pen.fillStyle = 'rgba(90,64,40,0.35)';
  pen.fillRect(w - 5, 0, 5, h);
  pen.fillStyle = 'rgba(255,252,244,0.75)';
  pen.fillRect(4, 0, 4, h);
  pen.fillStyle = '#4E4030';
  pen.fillRect(0, 0, 4, h);
}

// A brass plate with engraved words.
function plate(words) {
  return (pen, w, h) => {
    const face = pen.createLinearGradient(0, 0, 0, h);
    face.addColorStop(0, '#D8B468');
    face.addColorStop(1, '#8A6A2E');
    pen.fillStyle = face;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#4A3414';
    pen.lineWidth = h * 0.06;
    pen.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h - h * 0.2);
    text(pen, words, w / 2, h * 0.68, { font: fitFont(pen, words, w * 0.84, Math.round(h * 0.5), FACE, 600, 3), color: '#2A1A08', align: 'center', track: '3px' });
  };
}

// The soft shadow of a palm's crown on a wall: white (no change) with a blurred fan of darker
// fronds about its middle, for multiplying the tiles under it.
function drawFrondShadow(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  pen.filter = 'blur(4px)';
  pen.lineCap = 'round';
  pen.strokeStyle = 'rgba(115,105,90,0.42)';
  // Each frond's own shadow hangs from the crown and droops down the wall: a midrib and a comb of
  // leaflets either side of it, separate streaks with the lit wall between them (the target).
  const seed = dice(17);
  const [ox, oy] = [w / 2, h * 0.12];
  for (let k = 0; k < 9; k += 1) {
    const a = Math.PI * (0.04 + 0.92 * (k / 8)) + (seed() - 0.5) * 0.15;   // fanned out to both sides, all hanging
    const reach = h * (0.5 + 0.2 * seed());
    const end = [ox + Math.cos(a) * reach * 1.15, oy + reach * (0.25 + 0.4 * Math.sin(a))];
    const bend = [ox + Math.cos(a) * reach * 0.6, oy + reach * 0.05];
    const at = (t) => [(1 - t) ** 2 * ox + 2 * (1 - t) * t * bend[0] + t * t * end[0], (1 - t) ** 2 * oy + 2 * (1 - t) * t * bend[1] + t * t * end[1]];
    pen.lineWidth = 5;
    pen.beginPath();
    pen.moveTo(ox, oy);
    pen.quadraticCurveTo(bend[0], bend[1], end[0], end[1]);
    pen.stroke();
    pen.lineWidth = 4.5;
    for (let t = 0.1; t < 0.98; t += 0.04) {
      const [px, py] = at(t);
      const [qx, qy] = at(Math.min(1, t + 0.02));
      const along = Math.atan2(qy - py, qx - px);
      const size = w * 0.075 * Math.sin(Math.PI * (0.15 + 0.85 * t));       // longest mid-frond, short at its base and tip
      for (const side of [-1, 1]) {
        const leaf = along + side * 0.75 + 0.35;                         // swept back and drooping
        pen.beginPath();
        pen.moveTo(px, py);
        pen.lineTo(px + Math.cos(leaf) * size, py + Math.sin(leaf) * size);
        pen.stroke();
      }
    }
  }
  pen.filter = 'none';
  const edge = pen.createRadialGradient(ox, h * 0.42, Math.min(w, h) * 0.32, ox, h * 0.42, Math.min(w, h) * 0.62);
  edge.addColorStop(0, 'rgba(255,255,255,0)');
  edge.addColorStop(1, 'rgba(255,255,255,1)');
  pen.fillStyle = edge;
  pen.fillRect(0, 0, w, h);
}

// A palm frond seen from above: a midrib and tapering leaflets swept toward the tip, clear
// between them. The tip is at the top.
function drawFrond(pen, w, h) {
  // Many thin leaflets, gaps of light between them, so a frond reads feathery (the target).
  pen.clearRect(0, 0, w, h);
  const mid = w / 2;
  pen.lineCap = 'round';
  for (let k = 0; k < 40; k += 1) {
    const y = h * (0.04 + k * 0.0235);
    const reach = w * 0.5 * Math.sin(Math.PI * (0.08 + 0.86 * (1 - y / h)));
    pen.strokeStyle = ['#6E9036', '#7EA040', '#5E7E2E', '#8CAE4A'][k % 4];
    pen.lineWidth = 9 - 4 * (y / h);
    for (const side of [-1, 1]) {
      pen.beginPath();
      pen.moveTo(mid, y + h * 0.012);
      pen.quadraticCurveTo(mid + side * reach * 0.55, y - h * 0.008, mid + side * reach, y - h * 0.03);
      pen.stroke();
    }
  }
  pen.strokeStyle = '#6A6A2A';
  pen.lineWidth = 5;
  pen.beginPath();
  pen.moveTo(mid, h);
  pen.lineTo(mid, h * 0.02);
  pen.stroke();
}

///////////////
// Shapes
///////////////

// A four-cornered face through a, b, c, d (counter-clockwise as seen from the side it faces),
// its texture `per` metres to a repeat.
function face(a, b, c, d, per = 1) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const C = new THREE.Vector3(...c);
  const D = new THREE.Vector3(...d);
  const n = B.clone().sub(A).cross(C.clone().sub(A)).normalize();
  const across = B.clone().sub(A).normalize();
  const upward = n.clone().cross(across);
  const uv = (p) => [p.clone().sub(A).dot(across) / per, p.clone().sub(A).dot(upward) / per];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([A, B, C, A, C, D].flatMap((p) => p.toArray()), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 2, 3, 4, 5].flatMap(() => n.toArray()), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([A, B, C, A, C, D].flatMap(uv), 2));
  return geometry;
}

// Texture coordinates in metres over `per`, for a shape geometry laid in a wall.
function metres(geometry, per) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / per, uv.getY(i) / per);
  return geometry;
}

// How many coffers up a point of the vault lies, `z` from the hall's middle: 0 at the glass's edge;
// and where the edge of the k-th is.
const COFFERS = 2;
const LEAN = [Math.asin(SKY / BEND), Math.asin(POOL.half[1] / BEND)];
const cofferAt = (z) => (COFFERS * (Math.asin(Math.min(1, Math.abs(z) / BEND)) - LEAN[0])) / (LEAN[1] - LEAN[0]);
const cofferEdge = (k) => BEND * Math.sin(LEAN[0] + ((LEAN[1] - LEAN[0]) * k) / COFFERS);

// A piece of the vault from x0 to x1 and from z0 to z1 (from the hall's middle), `drop` below its true
// surface, facing down.
function vaultPiece(drop, x0, x1, z0, z1, rows) {
  const geometry = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, rows).rotateX(Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i += 1) points.setY(i, vault(CZ + points.getZ(i)) - drop);
  // Its coffers: two to a bay along the hall, COFFERS up each side from the opening to the wall.
  const uv = geometry.attributes.uv;
  for (let i = 0; i < points.count; i += 1) {
    const z = points.getZ(i);
    uv.setXY(i, (2 * (points.getX(i) - RIBS[0])) / (RIBS[1] - RIBS[0]), Math.abs(z) < SKY - 1e-3 ? (z * COFFERS) / (POOL.half[1] - SKY) : cofferAt(z));
  }
  geometry.translate(0, 0, CZ);
  geometry.computeVertexNormals();
  return geometry;
}
const OPEN = [RIBS[0], RIBS[RIBS.length - 1]];      // the opening's two ends
// The vault about its opening: two rows of coffers along each side and a strip across each end.
function vaulting(drop) {
  const wide = POOL.half[1];
  return mergeGeometries([[X0, X1, -wide, -SKY, 7], [X0, X1, SKY, wide, 7], [X0, OPEN[0], -SKY, SKY, 18], [OPEN[1], X1, -SKY, SKY, 18]].map((piece) => vaultPiece(drop, ...piece)));
}

// An end wall, from the floor to the vault, with its thermal window cut out. `run` is as in
// library.js: { at: [x, z], n, length }.
function endWall(run) {
  const t = [run.n[1], -run.n[0]];
  const zAt = (u) => run.at[1] + t[1] * u;
  const outline = new THREE.Shape();
  outline.moveTo(0, 0);
  outline.lineTo(run.length, 0);
  for (let k = 0; k <= 32; k += 1) {                // as many as the vault's rows, so the two meet
    const u = run.length * (1 - k / 32);
    outline.lineTo(u, vault(zAt(u)) - LEVEL);
  }
  outline.closePath();
  outline.holes.push(fanOutline(run, 0));
  const geometry = new THREE.ShapeGeometry(outline);
  geometry.rotateY(Math.atan2(run.n[0], run.n[1]));
  geometry.translate(run.at[0], LEVEL, run.at[1]);
  return geometry;
}

// The thermal window's outline in an end wall's own coordinates, `grow` larger all round.
function fanOutline(run, grow) {
  const t = [run.n[1], -run.n[0]];
  const mid = run.length / 2;
  const path = new THREE.Path();
  path.moveTo(mid - FAN.half - grow, FAN.sill - LEVEL - grow);
  path.lineTo(mid + FAN.half + grow, FAN.sill - LEVEL - grow);
  for (let k = 0; k <= 16; k += 1) {
    const u = mid + (FAN.half + grow) * (1 - (2 * k) / 16);
    path.lineTo(u, vault(run.at[1] + t[1] * u) - FAN.inset + grow - LEVEL);
  }
  path.closePath();
  return path;
}

// A box from a to b, `w` by `d` across.
const up = new THREE.Vector3(0, 1, 0);
function strut(pile, material, a, b, w, d, shape = CUBE) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, to.clone().sub(from).normalize()));
  pile.put(material, shape, from.clone().lerp(to, 0.5).toArray(), [turn.x, turn.y, turn.z], [w, from.distanceTo(to), d]);
}

///////////////
// Water and the light off it
///////////////

// Fog as the rest of the room has it, for the two materials drawn here by hand.
const FOGGED = {
  vertex: ['#include <fog_pars_vertex>', 'varying vec3 seen;', 'void main() {', '  vec4 world = modelMatrix * vec4(position, 1.0);', '  seen = world.xyz;', '  vec4 mvPosition = viewMatrix * world;', '  gl_Position = projectionMatrix * mvPosition;', '  #include <fog_vertex>', '}'].join('\n'),
};

// The light the waves throw up: read from the very picture of it the water makes (water.js), laid along
// the vault in broad wavering bands, brightest over the water, and up the tiled walls, strongest low
// down and nearest the pool; warmer where the pilasters' lamps are.
function thrownMaterial(water) {
  return new THREE.ShaderMaterial({
    uniforms: water.shared,
    vertexShader: FOGGED.vertex.replace('#include <fog_pars_vertex>', '').replace('#include <fog_vertex>', ''),
    fragmentShader: `
      varying vec3 seen;
      ${water.LIGHT}
      void main() {
        vec2 mid = uPool.xy + uPool.zw * 0.5;
        vec2 span = uPool.zw * 0.5;
        vec3 facing = abs(normalize(cross(dFdx(seen), dFdy(seen))));
        float high = seen.y - uLevel;
        float away = length(max(abs(seen.xz - mid) - span, 0.0));
        bool wall = facing.y < 0.3;
        vec2 q = mid + (seen.xz - mid) * vec2(0.62, 0.55);
        if (wall) q = facing.x > facing.z
          ? vec2(mid.x + sign(seen.x - mid.x) * (span.x - 0.2 - high * 0.85), mid.y + (seen.z - mid.y) * 0.72)
          : vec2(mid.x + (seen.x - mid.x) * 0.80, mid.y + sign(seen.z - mid.y) * (span.y - 0.2 - high * 0.85));
        float c = netAt(q, 3.0, 1.6) * 0.55 + netAt(q, 3.0, 3.4) * 0.45;
        float lit = max(0.0, c - 0.6);
        lit = min(lit * 0.9, 1.6);
        float strength = wall
          ? 0.16 * exp(-away * 0.17) * exp(-high * 0.36)
          : 0.24 * exp(-away * 0.20) * smoothstep(${(SPRING - 0.2).toFixed(3)}, ${(SPRING + 1.2).toFixed(3)}, seen.y);
        float side = exp(-pow(min(seen.z - ${Z0.toFixed(3)}, ${Z1.toFixed(3)} - seen.z) / 2.2, 2.0));
        float post = 1.0 - smoothstep(0.4, 1.4, abs(mod(seen.x - ${(RIBS[0] - (RIBS[1] - RIBS[0]) / 2).toFixed(3)}, ${(RIBS[1] - RIBS[0]).toFixed(3)}) - ${((RIBS[1] - RIBS[0]) / 2).toFixed(3)}));
        vec3 tone = mix(vec3(0.62, 1.0, 0.95), vec3(1.0, 0.86, 0.60), 0.6 * side * post);
        gl_FragColor = vec4(uFall * tone * lit * strength, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

///////////////
// The hall
///////////////

// Walls, deck, vault, ribs, the opening on space and the thermal windows. `sky` is given its shape here.
function hall(room, pile, glare, m, sky) {
  const north = { at: [X1, Z1], n: [0, -1], length: X1 - X0 };
  const south = { at: [X0, Z0], n: [0, 1], length: X1 - X0 };
  const east = { at: [X1, Z0], n: [-1, 0], length: Z1 - Z0 };
  const west = { at: [X0, Z1], n: [1, 0], length: Z1 - Z0 };
  const arch = [X1 - ARCH[0], PASS.half, PASS.spring];
  const tall = SPRING - LEVEL;
  pile.put(m.tile, metres(arched(north, tall, [arch]), 1.2), [0, 0, 0]);
  pile.put(m.tile, metres(arched(south, tall, []), 1.2), [0, 0, 0]);
  for (const run of [east, west]) pile.put(m.tile, metres(endWall(run), 1.2), [0, 0, 0]);
  glare.put(m.caustic, arched({ ...north, at: [X1, Z1 - 0.012] }, tall, [arch]), [0, 0, 0]);
  glare.put(m.caustic, arched({ ...south, at: [X0, Z0 + 0.012] }, tall, []), [0, 0, 0]);
  glare.put(m.caustic, endWall({ ...east, at: [X1 - 0.012, Z0] }), [0, 0, 0]);
  glare.put(m.caustic, endWall({ ...west, at: [X0 + 0.012, Z1] }), [0, 0, 0]);
  // The arch's depth back to the library: its sides, its round head and its floor.
  const pass = [ARCH[2], Z1];
  for (const side of [-1, 1]) {
    const x = ARCH[0] + side * PASS.half;
    pile.put(m.tile, side > 0 ? face([x, LEVEL, pass[1]], [x, LEVEL, pass[0]], [x, LEVEL + PASS.spring, pass[0]], [x, LEVEL + PASS.spring, pass[1]], 1.2) : face([x, LEVEL, pass[0]], [x, LEVEL, pass[1]], [x, LEVEL + PASS.spring, pass[1]], [x, LEVEL + PASS.spring, pass[0]], 1.2), [0, 0, 0]);
  }
  pile.put(m.reveal, new THREE.CylinderGeometry(PASS.half, PASS.half, -GAP, 16, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), [ARCH[0], LEVEL + PASS.spring, (pass[0] + pass[1]) / 2]);
  pile.put(m.deck, new THREE.PlaneGeometry(PASS.half * 2, -GAP).rotateX(-Math.PI / 2), [ARCH[0], LEVEL + 0.004, (pass[0] + pass[1]) / 2]);
  // Its jambs of long and short stones, an impost on each, and over them a ring of voussoirs with a shell on the key.
  for (const side of [-1, 1]) {
    const tall = PASS.spring - 0.09;
    for (let k = 0; k < 5; k += 1) {
      const wide = k % 2 ? 0.25 : 0.32;
      pile.put(m.marble, trim.block(wide, tall / 5 - 0.008, k % 2 ? 0.105 : 0.115, 0.012, k + side * 3), [ARCH[0] + side * (PASS.half + wide / 2 - 0.004), LEVEL + (k + 0.5) * (tall / 5), Z1 - 0.052]);
    }
    pile.put(m.marble, trim.wrapped([[0, 0], [0.012, 0.004], [0.016, 0.02], [0.034, 0.042], [0.040, 0.05], [0.040, 0.082], [-0.1, 0.084]], 0.31, 0.10), [ARCH[0] + side * (PASS.half + 0.151), LEVEL + tall, Z1], [0, Math.PI, 0]);
  }
  trim.voussoirs(PASS.half, 0.21, 0.105, 19, (stone, key) => {
    pile.put(m.marble, stone, [ARCH[0], LEVEL + PASS.spring, Z1], [0, Math.PI, 0]);
    if (key) pile.put(m.polished, trim.shell(0.16, plain), [ARCH[0], LEVEL + PASS.spring + PASS.half + 0.045, Z1 - key[1]], [0, Math.PI, 0]);
  });
  // The deck round the water, its border of blue, and the stone lip at the water's edge.
  const deck = new THREE.Shape();
  deck.moveTo(X0, -Z0);
  deck.lineTo(X1, -Z0);
  deck.lineTo(X1, -Z1);
  deck.lineTo(X0, -Z1);
  deck.closePath();
  const hole = new THREE.Path();
  hole.moveTo(WATER.x0 - LIP, -(WATER.z0 - LIP));
  hole.lineTo(WATER.x0 - LIP, -(WATER.z1 + LIP));
  hole.lineTo(WATER.x1 + LIP, -(WATER.z1 + LIP));
  hole.lineTo(WATER.x1 + LIP, -(WATER.z0 - LIP));
  hole.closePath();
  deck.holes.push(hole);
  pile.put(m.deck, metres(new THREE.ShapeGeometry(deck), 1.0).rotateX(-Math.PI / 2), [0, LEVEL + 0.004, 0]);
  const rim = (inset, wide, y, material, tallness) => {
    const x0 = WATER.x0 - inset;
    const x1 = WATER.x1 + inset;
    const z0 = WATER.z0 - inset;
    const z1 = WATER.z1 + inset;
    pile.put(material, CUBE, [(x0 + x1) / 2, y, z1 - wide / 2], [0, 0, 0], [x1 - x0, tallness, wide]);
    pile.put(material, CUBE, [(x0 + x1) / 2, y, z0 + wide / 2], [0, 0, 0], [x1 - x0, tallness, wide]);
    pile.put(material, CUBE, [x0 + wide / 2, y, (z0 + z1) / 2], [0, 0, 0], [wide, tallness, z1 - z0 - wide * 2]);
    pile.put(material, CUBE, [x1 - wide / 2, y, (z0 + z1) / 2], [0, 0, 0], [wide, tallness, z1 - z0 - wide * 2]);
  };
  rim(LIP, LIP, LEVEL + 0.015, m.stone, 0.05);
  // Over the coping its slabs, and a band of dark teal mosaic round the deck a tile's width out
  // from it (the target), each laid as a strip whose texture runs in metres along it.
  const band = (inset, wide, y, material, per) => {
    const x0 = WATER.x0 - inset;
    const x1 = WATER.x1 + inset;
    const z0 = WATER.z0 - inset;
    const z1 = WATER.z1 + inset;
    const strip = (length, turn, at) => {
      const plane = new THREE.PlaneGeometry(length, wide).rotateX(-Math.PI / 2);
      const uv = plane.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * (length / per));
      plane.rotateY(turn);
      pile.put(material, plane, at);
    };
    strip(x1 - x0, 0, [(x0 + x1) / 2, y, z1 - wide / 2]);
    strip(x1 - x0, Math.PI, [(x0 + x1) / 2, y, z0 + wide / 2]);
    strip(z1 - z0 - wide * 2, Math.PI / 2, [x0 + wide / 2, y, (z0 + z1) / 2]);
    strip(z1 - z0 - wide * 2, -Math.PI / 2, [x1 - wide / 2, y, (z0 + z1) / 2]);
  };
  band(LIP, LIP, LEVEL + 0.0405, m.coping, 0.6);
  band(LIP + 0.25, 0.25, LEVEL + 0.006, m.mosaic, 0.25);
  // And beyond that the drain the splashes run to, a slotted strip of brass.
  band(LIP + 0.336, 0.07, LEVEL + 0.0075, m.grate, 0.5);
  // The coping's rounded nose along its deck side, lit along its top.
  for (const [a, b] of [[[WATER.x0 - LIP, WATER.z1 + LIP], [WATER.x1 + LIP, WATER.z1 + LIP]], [[WATER.x1 + LIP, WATER.z0 - LIP], [WATER.x0 - LIP, WATER.z0 - LIP]], [[WATER.x0 - LIP, WATER.z0 - LIP], [WATER.x0 - LIP, WATER.z1 + LIP]], [[WATER.x1 + LIP, WATER.z1 + LIP], [WATER.x1 + LIP, WATER.z0 - LIP]]]) {
    strut(pile, m.nose, [a[0], LEVEL + 0.026, a[1]], [b[0], LEVEL + 0.026, b[1]], 0.024, 0.024, POST);
  }
  for (const [a, b] of [[[WATER.x0, WATER.z1], [WATER.x1, WATER.z1]], [[WATER.x1, WATER.z0], [WATER.x0, WATER.z0]], [[WATER.x0, WATER.z0], [WATER.x0, WATER.z1]], [[WATER.x1, WATER.z1], [WATER.x1, WATER.z0]]]) {
    strut(pile, m.stone, [a[0], LEVEL - 0.01, a[1]], [b[0], LEVEL - 0.01, b[1]], 0.05, 0.05, POST);
  }
  // Bands of tile round the walls: green at the foot, the frieze of glass at the dado, green
  // again under the vault.
  const lot = dice(1605);
  const BOSSES = Array.from({ length: 8 }, (_, k) => trim.boss(k, plain));
  for (const run of [north, south, east, west]) {
    const t = [run.n[1], -run.n[0]];
    const turn = [0, Math.atan2(run.n[0], run.n[1]), 0];
    const pieces = run === north ? [[0, arch[0] - PASS.half - 0.25], [arch[0] + PASS.half + 0.25, run.length]] : [[0, run.length]];
    for (const [a, b] of pieces) {
      const mid = (a + b) / 2;
      const at = (off, y) => [run.at[0] + t[0] * mid + run.n[0] * off, y, run.at[1] + t[1] * mid + run.n[1] * off];
      pile.put(m.green, trim.moulding(trim.SKIRT, b - a), at(0, LEVEL), turn);
      // A wainscot of sea-green glazed bricks from the skirting to the frieze, gilt mouldings over
      // the skirting and along both edges of the frieze, and a cornice under the vault.
      const dado = new THREE.PlaneGeometry(b - a, 1.01);
      const over = dado.attributes.uv;
      for (let i = 0; i < over.count; i += 1) over.setX(i, over.getX(i) * (b - a));
      pile.put(m.dado, dado, at(0.006, LEVEL + 0.705), turn);
      for (const y of [0.198, 1.185, 1.485]) pile.put(m.polished, trim.moulding(trim.BEAD, b - a), at(0.004, LEVEL + y), turn);
      pile.put(m.cornice, trim.moulding(trim.CORNICE, b - a), at(0, SPRING - 0.161), turn);
      pile.put(m.polished, trim.moulding(trim.BEAD.map(([o, y]) => [o * 0.6, y * 0.7]), b - a), at(0.002, SPRING - 0.185), turn);
      // The frieze: cream faience between the pilasters, and along it bosses of amber glass, no two neighbours poured alike.
      const posts = run === north || run === south ? RIBS.map((x) => Math.abs(x - run.at[0])).filter((u) => run !== south || Math.abs(u - (CX - X0)) > 0.1).map((u) => [u - 0.2, u + 0.2]) : [];
      if (run === south) posts.push([CX - X0 - 0.93, CX - X0 + 0.93]);          // the seal's foot
      let from = a;
      for (const [p, q] of [...posts.filter(([p, q]) => q > a && p < b).sort((s, t2) => s[0] - t2[0]), [b, b]]) {
        const [s, e] = [from, Math.min(p, b)];
        from = Math.max(from, q);
        if (e - s < 0.1) continue;
        const count = Math.max(1, Math.round((e - s) / 0.42));
        const step = (e - s) / count;
        const spot = (u, y, off) => [run.at[0] + t[0] * u + run.n[0] * off, y, run.at[1] + t[1] * u + run.n[1] * off];
        const frieze = new THREE.PlaneGeometry(e - s, 0.28);
        const uv = frieze.attributes.uv;
        for (let i = 0; i < uv.count; i += 1) uv.setX(i, (uv.getX(i) * count) / 5);
        pile.put(m.frieze, frieze, spot((s + e) / 2, LEVEL + 1.35, 0.012), turn);
        for (let k = 0; k < count; k += 1) {
          const { glass, ring } = BOSSES[Math.floor(lot() * 8)];
          const at2 = spot(s + (k + 0.5) * step, LEVEL + 1.35, 0.012);
          pile.put(m.amber, glass, at2, [turn[0], turn[1], turn[2]]);
          pile.put(m.polished, ring, at2, turn);
        }
      }
    }
  }
  // Blind arches along the walls, one to a bay and four to an end: in each its own picture of the sea in small tesserae,
  // deep in a gilt moulding, a shell at its crown, over a moulded sill on two brackets.
  let picture = 0;
  const FRAME = [[-0.014, 0.012], [-0.012, 0.060], [-0.002, 0.070], [0.012, 0.066], [0.022, 0.054], [0.034, 0.052], [0.052, 0.070], [0.074, 0.082], [0.096, 0.074], [0.110, 0.050], [0.114, 0.012]];
  const niche = (at, turn) => {
    pile.put(m.pictures, trim.panel(ORDER[picture], NICHE.half, NICHE.spring), at(0, NICHE.sill, 0.014), turn);
    picture += 1;
    pile.put(m.polished, trim.hoop(plain ? [FRAME[0], FRAME[2], FRAME[7], FRAME[10]] : FRAME, NICHE.half, NICHE.spring, plain), at(0, NICHE.sill, 0), turn);
    pile.put(m.polished, trim.shell(0.17, plain), at(0, NICHE.sill + NICHE.spring + NICHE.half + 0.015, 0.045), turn);
    pile.put(m.marble, trim.wrapped([[-0.05, -0.012], [0.0, -0.008], [0.004, 0.006], [0.026, 0.018], [0.034, 0.026], [0.034, 0.052], [0.026, 0.060], [-0.12, 0.062]], NICHE.half * 2 + 0.28, 0.115), at(0, NICHE.sill - 0.06, 0), turn);
    for (const s of [-1, 1]) pile.put(m.marble, trim.wrapped([[-0.05, 0], [-0.03, 0.01], [-0.026, 0.03], [-0.004, 0.06], [0, 0.075], [0, 0.09]], 0.11, 0.09), at(s * 0.5, NICHE.sill - 0.158, 0), turn);
  };
  for (let k = 0; k < RIBS.length - 1; k += 1) {
    const x = (RIBS[k] + RIBS[k + 1]) / 2;
    if (Math.abs(x - CX) > 1.9) niche((u, y, off) => [x + u, LEVEL + y, Z0 + off], [0, 0, 0]);   // clear of the mosaic
    if (Math.abs(x - ARCH[0]) > PASS.half + NICHE.half + 0.45) niche((u, y, off) => [x - u, LEVEL + y, Z1 - off], [0, Math.PI, 0]);
  }
  for (const dz of [-4, -1.8, 1.8, 4]) {
    niche((u, y, off) => [X0 + off, LEVEL + y, CZ + dz - u], [0, Math.PI / 2, 0]);
    niche((u, y, off) => [X1 - off, LEVEL + y, CZ + dz + u], [0, -Math.PI / 2, 0]);
  }
  // The coffers' gilt bars: along the vault between the rows, and up it halfway between the ribs.
  // The glass is left clear.
  for (const side of [-1, 1]) {
    for (let k = 1; k < COFFERS; k += 1) {
      const z = side * cofferEdge(k);
      pile.put(m.gilt, BEAM, [CX, vault(CZ + z) - 0.02, CZ + z], [Math.asin(z / BEND), 0, 0], [X1 - X0, 0.05, 0.07]);
    }
    for (let k = 0; k < RIBS.length - 1; k += 1) {
      const line = Array.from({ length: 7 }, (_, s) => {
        const z = CZ + side * (SKY + ((POOL.half[1] - SKY) * s) / 6);
        return new THREE.Vector3((RIBS[k] + RIBS[k + 1]) / 2, vault(z) - 0.015, z);
      });
      pile.put(m.gilt, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 4, 0.04, 3, false), [0, 0, 0]);
    }
  }
  // The vault, its ribs, and the pilasters they spring from.
  pile.put(m.plaster, vaulting(0), [0, 0, 0]);
  glare.put(m.caustic, vaulting(0.015), [0, 0, 0]);
  for (const x of RIBS) {
    // The ribs chrome, finer where they cross the open sky.
    const outer = x === OPEN[0] || x === OPEN[1];
    pile.put(m.polished, along(x, Z0, CZ - SKY, 0.07, 3), [0, 0, 0]);
    pile.put(m.polished, along(x, CZ - SKY, CZ + SKY, outer ? 0.07 : 0.042, 9), [0, 0, 0]);
    pile.put(m.polished, along(x, CZ + SKY, Z1, 0.07, 3), [0, 0, 0]);
    for (const [z, n] of [[Z0, 1], [Z1, -1]]) {
      if (n < 0 && Math.abs(x - ARCH[0]) < PASS.half + 0.4) {
        pile.put(m.stone, CUBE, [x, SPRING - 0.06, z + n * 0.12], [0, 0, 0], [0.34, 0.2, 0.24]);
        continue;
      }
      // Over the mosaic the rib lands on a corbel of three steps, so nothing stands before it.
      if (n > 0 && x === RIBS[3]) {
        for (const [y, w, d] of [[SPRING - 0.035, 0.52, 0.27], [SPRING - 0.1, 0.4, 0.2], [SPRING - 0.15, 0.28, 0.14]]) pile.put(m.pilaster, HEAD, [x, y, z + (n * d) / 2], [0, 0, 0], [w, 0.07, d]);
        continue;
      }
      const turn = [0, n > 0 ? 0 : Math.PI, 0];
      // A pilaster 36 cm wide of pale blue-grey marble, its flutes cut in it, on an attic base, under a capital with a shell on its
      // neck; a chrome collar at the head and the foot of the flutes, and on it an opal globe in a chrome cup.
      const own = (material, geometry, at = [0, 0, 0], way = [0, 0, 0]) => { const g = geometry.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...way)).setPosition(...at)); pile.put(material, g, [x, LEVEL, z], turn); };
      const top = SPRING - LEVEL;
      const [shaft, hollows] = trim.fluted(0.36, 0.16, 0.28, top - 0.33, plain);
      own(m.marble, shaft);
      own(m.hollow, hollows);
      own(m.marble, trim.wrapped(trim.PLINTH, 0.36, 0.16), [0, 0, 0]);
      own(m.marble, trim.wrapped(trim.HEAD, 0.36, 0.16), [0, top - 0.342, 0]);
      for (const y of [0.296, top - 0.352]) own(m.polished, trim.wrapped([[0, 0], [0.009, 0.002], [0.014, 0.010], [0.009, 0.018], [0, 0.02]], 0.36, 0.16), [0, y, 0]);
      own(m.polished, trim.shell(0.125, plain), [0, top - 0.296, 0.162]);
      trim.lamp(own, m.polished, m.opal, { d: 0.16, high: GLOBE.high, out: GLOBE.out, r: GLOBE.r }, plain);
    }
  }
  // The opening: a gilt roll along its sides, two fine bars its whole length and one across each bay
  // between the ribs, and beyond them space itself.
  for (const side of [-1, 1]) {
    const run = (z, y, r) => strut(pile, m.polished, [X0, y, z], [X1, y, z], r, r, POST);
    run(CZ + side * SKY, vault(CZ + SKY) - 0.02, 0.06);
    run(CZ + (side * SKY) / 3, vault(CZ + SKY / 3) - 0.05, 0.022);
  }
  for (let k = 0; k < RIBS.length - 1; k += 1) pile.put(m.polished, along((RIBS[k] + RIBS[k + 1]) / 2, CZ - SKY, CZ + SKY, 0.016, 9, 3), [0, 0, 0]);
  const beyond = [vaultPiece(-0.1, X0, X1, -SKY - 0.6, SKY + 0.6, 18)];
  // The thermal windows: the same space beyond, chrome glazing bars in a fan.
  for (const run of [east, west]) {
    const t = [run.n[1], -run.n[0]];
    const turn = [0, Math.atan2(run.n[0], run.n[1]), 0];
    const mid = run.length / 2;
    const spot = (u, y, off) => [run.at[0] + t[0] * u + run.n[0] * off, y, run.at[1] + t[1] * u + run.n[1] * off];
    const top = vault(CZ) - FAN.inset;
    beyond.push(new THREE.PlaneGeometry(FAN.half * 2 + 0.4, top - FAN.sill + 0.4).rotateY(turn[1]).translate(...spot(mid, (top + FAN.sill) / 2, -0.4)));
    for (let k = 0; k <= 6; k += 1) {
      const u = mid - FAN.half + (k / 6) * FAN.half * 2;
      const head = vault(run.at[1] + t[1] * u) - FAN.inset;
      strut(pile, m.brass, spot(mid, FAN.sill, 0.03), spot(u, head, 0.03), 0.05, 0.05);
    }
    const arc = [];
    for (let k = 0; k <= 16; k += 1) {
      const u = mid - FAN.half + (k / 16) * FAN.half * 2;
      arc.push(new THREE.Vector3(...spot(u, vault(run.at[1] + t[1] * u) - FAN.inset, 0.03)));
    }
    pile.put(m.brass, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arc), 14, 0.05, 3, false), [0, 0, 0]);
    pile.put(m.brass, CUBE, spot(mid, FAN.sill, 0.03), turn, [FAN.half * 2, 0.08, 0.08]);
    pile.put(m.stone, CUBE, spot(mid, FAN.sill - 0.08, 0.1), turn, [FAN.half * 2 + 0.3, 0.12, 0.22]);
    const inner = [];
    for (let k = 0; k <= 12; k += 1) {
      const a = Math.PI * (k / 12);
      inner.push(new THREE.Vector3(...spot(mid - Math.cos(a) * 0.9, FAN.sill + Math.sin(a) * 0.75, 0.03)));
    }
    pile.put(m.brass, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(inner), 12, 0.04, 3, false), [0, 0, 0]);
  }
  const { geometry } = sky;
  sky.geometry = mergeGeometries(beyond);
  geometry.dispose();
}
// A bar along the vault at `x` from z0 to z1.
function along(x, z0, z1, r, steps = 6, round = 5) {
  const points = Array.from({ length: steps + 1 }, (_, k) => { const z = z0 + ((z1 - z0) * k) / steps; return new THREE.Vector3(x, vault(z) - 0.06, z); });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, r, round, false);
}

///////////////
// The light of space
///////////////

const fix = (value) => value.toFixed(4);
// How much of the way `d` from a point of the hall goes out by the opening, a light `wide` across (the
// tangent of half its angle) laying the shadows of the ribs and bars the softer the further they are.
const SKY_OPEN = `
float skyVault(float z) { return ${fix(SPRING)} + sqrt(max(0.0, ${fix(BEND * BEND)} - (z - ${fix(CZ)}) * (z - ${fix(CZ)}))) - ${fix(BEND - RISE)}; }
float skyBar(float off, float thick, float soft) { return 1.0 - min(1.0, thick / soft) * (1.0 - smoothstep(max(0.0, thick - soft), thick + soft, off)); }
float skyOpen(vec3 p, vec3 d, float wide) {
  if (d.y < 0.03) return 0.0;
  float t = (${fix(TOP - 0.3)} - p.y) / d.y;
  for (int i = 0; i < 3; i++) t = (skyVault(clamp(p.z + d.z * t, ${fix(Z0)}, ${fix(Z1)})) - p.y) / d.y;
  vec2 q = p.xz + d.xz * t;
  float soft = 0.012 + wide * t;
  float on = smoothstep(-soft, soft, ${fix(OPEN[1] - CX)} - abs(q.x - ${fix(CX)})) * smoothstep(-soft, soft, ${fix(SKY)} - abs(q.y - ${fix(CZ)}));
  float bay = abs(mod(q.x - ${fix(OPEN[0])} + ${fix((RIBS[1] - RIBS[0]) / 2)}, ${fix(RIBS[1] - RIBS[0])}) - ${fix((RIBS[1] - RIBS[0]) / 2)});
  return on * skyBar(bay, 0.045, soft) * skyBar(abs(abs(q.y - ${fix(CZ)}) - ${fix(SKY / 3)}), 0.025, soft);
}`;
// Lays what falls in from space on a material of the hall: the stars' own faint light, the great
// world's, broad and soft, and the sun's, which goes over the tiles in panes between the ribs' shadows. What
// is wet gives back the sky itself (`wet`).
function skylit(material, uniforms, wet = false) {
  const [before, key] = [material.onBeforeCompile, material.customProgramCacheKey];
  const was = key.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 vSkyAt;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvSkyAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = `varying vec3 vSkyAt;
uniform vec4 spaceSun;
uniform vec3 spaceSunTint;
uniform vec4 spaceBody;
uniform vec3 spaceBodyTint;
uniform float spaceBodyWide;
${wet ? SPACE_LOOK : ''}${SKY_OPEN}
` + shader.fragmentShader.replace('#include <opaque_fragment>', `{
  vec3 sn = inverseTransformDirection(normal, viewMatrix);
  vec3 own = diffuseColor.rgb * (1.0 - 0.75 * metalnessFactor);
  // The dark hours, with neither the world nor the sun over the hall: the stars tell more, as in the library.
  float dark = 1.0 - clamp(1.4 * spaceBody.w + spaceSun.w * smoothstep(0.0, 0.4, spaceSun.y), 0.0, 1.0);
  vec3 falls = vec3(0.30, 0.40, 0.66) * 0.10 * (1.0 + 0.6 * dark) * (0.6 + 0.4 * sn.y);
  falls += spaceBodyTint * ${fix(SHINE.body)} * spaceBody.w * skyOpen(vSkyAt, spaceBody.xyz, spaceBodyWide) * max((dot(sn, spaceBody.xyz) + 0.25) / 1.25, 0.0);
  if (spaceSun.w > 0.0) {
    falls += spaceSunTint * ${fix(SHINE.sun)} * spaceSun.w * skyOpen(vSkyAt, spaceSun.xyz, 0.009) * max(dot(sn, spaceSun.xyz), 0.0);
    falls += spaceSunTint * 0.12 * spaceSun.w * smoothstep(0.1, 0.7, spaceSun.y);   // and what the lit floor throws back on the rest
  }
  outgoingLight += own * falls;
  ${wet ? `vec3 sv = normalize(cameraPosition - vSkyAt);
  vec3 back = reflect(-sv, sn);
  float gives = (0.05 + 0.75 * pow(1.0 - max(dot(sn, sv), 0.0), 4.0)) * clamp(1.15 - 2.0 * roughnessFactor, 0.0, 1.0);
  outgoingLight += gives * skyOpen(vSkyAt, back, 0.04) * min(spaceFrom(back, 0.22), vec3(2.0));` : ''}
}
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `${was}-pool-sky${wet ? '-wet' : ''}`;
}
const SHINE = { body: 1.5, sun: 1.25 };               // how strongly the great world's light and the sun's fall in
// How dark it is over the hall, 0 to 1: all of it with neither the great world nor the sun up (skylit has the same).
const darkOver = ({ sun, body }) => 1 - Math.min(1, 1.4 * body.w + sun.w * near01(sun.y, 0, 0.4));
// The eye opened to the dark: over the opening, what is faint in the live picture of space (the small stars, the
// clouds between them) told more, the more `uDark`; what is bright there, a moon or a near world, is left as it is.
function starsOut(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uDark: { value: 0 } },
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${SPACE_LOOK}
uniform float uDark;
void main() {
  vec2 at = gl_FragCoord.xy;
  float px = max(1.0, spaceSize.y / 900.0);
  vec3 here = spaceAt(at);
  vec3 near = (spaceAt(at + vec2(px, 0.0)) + spaceAt(at - vec2(px, 0.0)) + spaceAt(at + vec2(0.0, px)) + spaceAt(at - vec2(0.0, px))) * 0.25;
  // Four looks a little way off: a star stands over all of them and has the dark round it; nothing on a moon has.
  vec3 a = spaceAt(at + 4.0 * vec2(px, px)), b = spaceAt(at - 4.0 * vec2(px, px)), c = spaceAt(at + 4.0 * vec2(px, -px)), d = spaceAt(at - 4.0 * vec2(px, -px));
  vec3 high = max(max(a, b), max(c, d));
  vec3 low = min(here, min(min(a, b), min(c, d)));
  vec3 star = max(max(here, near * 1.8 - high * 0.8) - high - 0.006, 0.0) * (1.0 - smoothstep(0.16, 0.34, max(high.r, max(high.g, high.b))));   // less the picture's own grain
  gl_FragColor = vec4((star * 3.2 + low * 0.8 * (1.0 - smoothstep(0.14, 0.32, max(low.r, max(low.g, low.b))))) * uDark + vec3(0.02, 0.10, 0.30) * (1.0 - clamp(here, 0.0, 1.0)), 1.0);   // and the night over the bath is a deep blue one
}`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -16,   // it lies on the opening itself
  });
}

// The ladders and the steps' rail, over the water and under it (depths.js), in the hall's own chrome.
function chromed(material) {
  material.color.set('#B4BEC6');
  material.emissive.set('#161C22');
  const [before, key] = [material.onBeforeCompile, `${material.customProgramCacheKey()}-chrome`];
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('vec3(0.95, 0.72, 0.34)', 'vec3(0.62, 0.76, 0.86)');
  };
  material.customProgramCacheKey = () => key;
}

// The springboard at the deep end: a wooden board on a pedestal and a roller, overhanging the
// water, and a step up onto its back end. It bows under the owner, the more the further out they
// stand, and bounces when clicked.
function springboard(room, pile, m) {
  const base = [WATER.x1 + 2.3, POOL.water.at[1]];
  const y = BOARD.top - 0.036;
  // The block its back end is hinged to: marble, eased, a brass plate and two straps on it.
  pile.put(m.marble, trim.block(0.50, 0.42, 0.62, 0.016, 2), [base[0], LEVEL + 0.25, base[1]]);
  pile.put(m.marble, trim.block(0.60, 0.075, 0.74, 0.014, 5), [base[0], LEVEL + 0.0385, base[1]]);
  pile.put(m.polished, trim.block(0.46, 0.022, 0.58, 0.005, 1), [base[0], LEVEL + 0.471, base[1]]);
  for (const side of [-1, 1]) pile.put(m.polished, trim.bar([[0, 0, -0.28], [0, 0, 0.28]], 0.017, 1, plain ? 6 : 14), [base[0] + 0.05 + side * 0.09, LEVEL + 0.495, base[1]]);
  const near = (material, geometry, [px, py, pz] = [0, 0, 0], turn = [0, 0, 0]) => pile.put(material, geometry, [BOARD.back + px, LEVEL + py, base[1] + pz], turn);
  trim.boardStand(near, m, { roller: base[0] - 1.1 - BOARD.back, top: BOARD.top - 0.078 - LEVEL, half: BOARD.half, rail: [base[0] - 0.6 - BOARD.back, base[0] - 1.72 - BOARD.back] }, plain);
  // The step up onto it: a block of marble with a nosing of brass, small tiles let into its tread.
  pile.put(m.marble, trim.block(MOUNT.half[0] * 2, 0.285, MOUNT.half[1] * 2, 0.014, 8), [MOUNT.at[0], LEVEL + 0.1425, MOUNT.at[1]]);
  pile.put(m.polished, trim.block(MOUNT.half[0] * 2 - 0.05, 0.010, MOUNT.half[1] * 2 - 0.05, 0.003, 8), [MOUNT.at[0], LEVEL + 0.2855, MOUNT.at[1]]);
  pile.put(m.mosaic, new THREE.PlaneGeometry(MOUNT.half[0] * 2 - 0.08, MOUNT.half[1] * 2 - 0.08).rotateX(-Math.PI / 2), [MOUNT.at[0], LEVEL + 0.2915, MOUNT.at[1]]);
  const board = new THREE.Group();
  board.name = 'tardis-pool-board';
  board.position.set(BOARD.back, y, base[1]);
  room.add(board);
  const plank = heap(board);
  trim.plank((material, geometry, at = [0, 0, 0], turn = [0, 0, 0]) => plank.put(material, geometry, at, turn), m, 3.4, BOARD.half, plain);
  plank.done();
  return board;
}

// Along the walls: a bench under the mosaic with towels on it, a palm in each corner, a life ring
// and a clock on the west wall, and a name over the arch back to the library.
function fittings(room, pile, m, stands) {
  const seal = new THREE.Mesh(new THREE.CircleGeometry(1.18, 64), new THREE.MeshStandardMaterial({ map: canvasTex(plain ? 512 : 1280, plain ? 512 : 1280, trim.drawSealGround), roughness: 0.35, metalness: 0.1, emissive: '#FFFFFF', emissiveIntensity: 0.4 }));
  seal.material.emissiveMap = seal.material.map;
  seal.position.set(CX, LEVEL + 2.2, Z0 + 0.05);     // proud of the frieze's mouldings
  room.add(seal);
  // Its writing and its frame, in the round.
  trim.sealWork((material, geometry, at, turn = [0, 0, 0]) => pile.put(material, geometry, [CX + at0(at)[0], LEVEL + 2.2 + at0(at)[1], Z0 + 0.05 + at0(at)[2]], turn), m.polished, m.polished, 1.2, plain);
  function at0(at) { return at ?? [0, 0, 0]; }
  // The bench under it, and on it what two people left: towels folded at either end, one thrown over the back.
  const seat = new THREE.Group();
  seat.name = 'tardis-pool-bench';
  room.add(seat);
  const joinery = heap(seat);
  trim.bench((material, geometry, at, turn) => joinery.put(material, geometry, [CX + at0(at)[0], LEVEL + at0(at)[1], Z0 + at0(at)[2]], turn), m, plain);
  joinery.done();
  pile.put(m.towelA, trim.folded(0.44, 0.30, 0.088, 1), [CX - 1.12, LEVEL + 0.534, Z0 + 0.43], [0, 0.07, 0]);
  pile.put(m.towelB, trim.folded(0.40, 0.27, 0.072, 2), [CX - 1.10, LEVEL + 0.622, Z0 + 0.42], [0, -0.10, 0]);
  pile.put(m.towelC, trim.folded(0.46, 0.30, 0.095, 3), [CX + 1.08, LEVEL + 0.534, Z0 + 0.44], [0, -0.05, 0]);
  pile.put(m.towelB, trim.draped([[0.232, 0.62], [0.205, 0.72], [0.172, 0.86], [0.150, 0.955], [0.118, 0.985], [0.088, 0.95], [0.082, 0.80], [0.080, 0.66]], 0.46, 4, plain), [CX + 0.92, LEVEL + 0.004, Z0]);
  // On the walls and about the deck (plan.js keeps the feet off what stands on it).
  const by = (x, z, turn) => (material, geometry, at, way) => { const g = geometry.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(way ?? [0, 0, 0]))).setPosition(...at0(at))); pile.put(material, g, [x, LEVEL + 0.004, z], [0, turn, 0]); };
  for (const { at: [x, z], turn, k } of LOUNGERS) trim.lounger(by(x, z, turn), m, k, plain);
  trim.seaChest(by(...CHEST.at, CHEST.turn), m, plain);
  trim.towelRail(by(X0, CZ, Math.PI / 2), m, RAIL_WIDE, plain);
  trim.hooks(by(X1, CZ, -Math.PI / 2), m, plain);
  // Palms in terracotta pots in the corners: a ringed trunk and a full crown of about twenty
  // fronds, each rising from the crown and arching over to droop at its tip, their tips over the
  // eye (the target). The room's own at the lowest graphics level, above it stand-ins for the
  // modelled palms (furnish()).
  const grove = stands.palms?.pile ?? pile;
  const frond = m.frond;
  const pot = std('#A0582E', { rough: 0.8, emissive: '#2A1408', ei: 1 });   // terracotta
  const fronds = [];
  for (const [x, z] of PALMS) {
    grove.put(pot, new THREE.CylinderGeometry(0.26, 0.19, 0.46, 16), [x, LEVEL + 0.23, z]);   // within the pot's footprint in plan.js
    grove.put(pot, new THREE.TorusGeometry(0.255, 0.025, 5, 16).rotateX(Math.PI / 2), [x, LEVEL + 0.46, z]);
    grove.put(m.soil, new THREE.CylinderGeometry(0.24, 0.24, 0.02, 14), [x, LEVEL + 0.44, z]);
    for (let k = 0; k < 7; k += 1) grove.put(m.trunk, new THREE.CylinderGeometry(0.065 - k * 0.003, 0.085 - k * 0.004, 0.32, 7), [x, LEVEL + 0.6 + k * 0.3, z], [0, k, 0.03 * (k % 2 ? 1 : -1)]);
    const crown = LEVEL + 2.6;
    const seed = dice(Math.round(x * 10 + z));
    for (let k = 0; k < 20; k += 1) {
      const a = (k / 20) * TAU + seed() * 0.3;
      const length = 1.5 + seed() * 0.45;
      const rise = 0.9 + (k % 3) * 0.3 + seed() * 0.25;      // how steeply it leaves the crown
      const segs = 7;
      const position = [];
      const uv = [];
      let [px, py] = [0, 0];
      for (let s = 0; s <= segs; s += 1) {
        const t = s / segs;
        const w = 0.3 * Math.sin(Math.PI * (0.12 + 0.82 * t)) + 0.02;
        position.push(px, py + w * 0.45, -w * 0.9, px, py, 0, px, py + w * 0.45, w * 0.9);   // its leaflets rise from the midrib in a V, so it reads from the side
        uv.push(0, t, 0.5, t, 1, t);
        const pitch = rise - t * (rise + 1.1);                // it arches over and droops toward its tip
        px += Math.cos(pitch) * (length / segs);
        py += Math.sin(pitch) * (length / segs);
      }
      const index = [];
      for (let s = 0; s < segs; s += 1) {
        const b = 3 * s;
        index.push(b, b + 1, b + 4, b, b + 4, b + 3, b + 1, b + 2, b + 5, b + 1, b + 5, b + 4);
      }
      const leaf = new THREE.BufferGeometry();
      leaf.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      leaf.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      leaf.setIndex(index);
      leaf.rotateX(0.35 * (seed() - 0.5)).rotateY(a).translate(x, crown + (seed() - 0.5) * 0.12, z);
      fronds.push(leaf.toNonIndexed());
    }
  }
  for (const leaf of fronds) {
    leaf.computeVertexNormals();
    grove.put(frond, leaf, [0, 0, 0]);
  }
  for (const stand of Object.values(stands)) stand?.pile.done();
  // The soft shadow each crown casts on the two walls of its corner, from the lamps along the walls
  // (above the lowest level): a blur of fronds, darkening the tiles it falls on.
  if (!plain) {
    const shade = basic('#FFFFFF', { opacity: 1, depthWrite: false, fog: false });
    shade.map = canvasTex(512, 384, drawFrondShadow);
    shade.blending = THREE.CustomBlending;
    shade.blendEquation = THREE.AddEquation;
    shade.blendSrc = THREE.ZeroFactor;
    shade.blendDst = THREE.SrcColorFactor;
    shade.polygonOffset = true;
    shade.polygonOffsetFactor = -1;
    shade.polygonOffsetUnits = -4;
    shade.transparent = true;                       // drawn after the tiles it darkens
    const crowns = [[X0 + 0.45, Z1 - 0.45, 1, -1], [X1 - 0.45, Z1 - 0.45, -1, -1], [X0 + 0.45, Z0 + 0.45, 1, 1], [X1 - 0.45, Z0 + 0.45, -1, 1]];
    for (const [x, z, sx, sz] of crowns) {
      const y = LEVEL + SHADOW.high;                // a little above the wall's mid-height, under the crown (the target)
      pile.put(shade, new THREE.PlaneGeometry(SHADOW.wide, SHADOW.tall).rotateY(sx > 0 ? Math.PI / 2 : -Math.PI / 2), [x - sx * 0.44, y, z + sz * SHADOW.out]);   // on the end wall, beside the crown
      pile.put(shade, new THREE.PlaneGeometry(SHADOW.wide, SHADOW.tall).rotateY(sz > 0 ? 0 : Math.PI), [x + sx * SHADOW.out, y, z - sz * 0.43]);                    // on the long wall, past the pilaster
    }
  }
  // A life ring, red and white, on the west wall, clear of the pictures.
  trim.lifeRing((material, geometry, at, way = [0, 0, 0]) => { const g = geometry.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...way)).setPosition(...at0(at))); pile.put(material, g, [X0 + 0.012, LEVEL + 2.12, Z1 - 2.35], [0, Math.PI / 2, 0]); }, m, 0.29, 0.062, plain);
  pile.put(m.polished, trim.bar([[0, 0, 0], [0, -0.012, 0.09], [0, 0.03, 0.16]], 0.011, plain ? 4 : 10, plain ? 6 : 10), [X0, LEVEL + 2.36, Z1 - 2.35], [0, Math.PI / 2, 0]);
  // The clock on the west wall, under the window.
  const clock = new THREE.Group();
  clock.position.set(X0 + 0.004, LEVEL + 2.9, CZ);
  clock.rotation.y = Math.PI / 2;
  room.add(clock);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.345, 64), new THREE.MeshStandardMaterial({ map: canvasTex(768, 768, trim.drawDial), roughness: 0.28, emissive: '#FFFFFF', emissiveIntensity: 0.32 }));
  dial.material.emissiveMap = dial.material.map;
  dial.position.z = 0.03;
  clock.add(dial);
  const rimmed = heap(clock);
  trim.clockCase((material, geometry, at, way) => rimmed.put(material, geometry, at0(at), way), m, 0.35, plain);
  rimmed.done();
  const hand = (length, wide, material, kind, lift) => {
    const pivot = new THREE.Group();
    pivot.position.z = 0.034 + lift;
    clock.add(pivot);
    const bar = new THREE.Mesh(trim.hand(length, wide, kind), material);
    pivot.add(bar);
    return pivot;
  };
  const hands = { hour: hand(0.19, 0.020, m.steel, 'hour', 0), minute: hand(0.295, 0.014, m.steel, 'minute', 0.007), second: hand(0.30, 0.004, m.red, 'second', 0.014) };
  // The way back, named over the arch.
  sign(room, 1.3, 0.26, plate('LIBRARY'), { x: ARCH[0], y: LEVEL + PASS.spring + PASS.half + 0.38, z: Z1 - 0.03, ry: Math.PI, ppm: 300 });
  return hands;
}

///////////////
// Building it
///////////////

export function build({ scene, zones, mats }) {
  const room = zones.pool;
  const parts = {};
  // Space round the ship, live, over the hall and at its two ends: one opening (openspace.js).
  const sky = new THREE.Mesh(new THREE.BufferGeometry(), basic('#05070F', { fog: false }));
  sky.name = 'tardis-pool-sky';
  sky.userData.tightWindow = true;
  room.add(sky);
  const space = openOnSpace(sky, { centre: [CX, LEVEL + 1.7, CZ], round: true, rim: 0.6, seen: (eye) => eye.z < Z1 + 4 });
  const leave = [sky];                              // left out of the picture the water keeps of the hall: space, which it looks up as it is now, and the thrown light
  const water = createWater({
    rect: WATER, level: SURFACE, plain, lamps: depths.SUNK_LAMPS.map((lamp) => ({ ...lamp, color: '#58D0FF', level: lamp.level * 2.4 })),   // its light is cyan
    bed: `float u = max(0.0, x - ${WATER.x0.toFixed(4)});
  float p = clamp((u - ${BATH.shelf.toFixed(4)}) / ${(BATH.foot - BATH.shelf).toFixed(4)}, 0.0, 1.0);
  float shelf = ${BATH.shallow.toFixed(4)} - ${BATH.dip.toFixed(4)} * min(1.0, u / ${BATH.shelf.toFixed(4)});
  return mix(shelf, ${BATH.deep.toFixed(4)}, p * p * (3.0 - 2.0 * p));`,
    hall: { at: [POOL.water.at[0], LEVEL + 1.5, POOL.water.at[1] + 1], room: [X0, Z0, X1, Z1], spring: SPRING, rise: RISE, bend: BEND, midz: CZ, leave, space, open: SKY_OPEN },
    chamber: { at: GROTTO.at, r: GROTTO.r - 0.05, floor: BATH.deep, top: BATH.deep + GROTTO.wall + GROTTO.rise * 0.7 },
  });
  const m = {
    ...mats,
    tile: new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1024, glazed(8, 8, ['#E2ECF0', '#D4E2EA', '#ECF4F6', '#C6D8E2', '#DAE8EE', '#B8CCD8'], '#667E8C', 3)), roughness: 0.3, side: THREE.DoubleSide }),
    dado: new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1024, glazed(5, 10, ['#1C6E8A', '#185E7C', '#227C98', '#14506E', '#2A8AA2'], '#0A2636', 47, true)), roughness: 0.16 }),
    pictures: new THREE.MeshStandardMaterial({ map: canvasTex(plain ? 1024 : 2048, plain ? 1280 : 2560, trim.drawPictures), roughness: 0.2, metalness: 0.08 }),
    amber: new THREE.MeshStandardMaterial({ map: canvasTex(plain ? 256 : 768, plain ? 128 : 384, trim.drawGlass), roughness: 0.1 }),
    marble: new THREE.MeshStandardMaterial({ color: '#A8C2DC', map: canvasTex(plain ? 256 : 1024, plain ? 256 : 1024, trim.drawMarble), roughness: 0.3 }),
    grate: new THREE.MeshStandardMaterial({ map: canvasTex(512, 72, trim.drawGrate), roughness: 0.3, metalness: 0.4 }),
    teak: new THREE.MeshStandardMaterial({ map: canvasTex(256, 512, trim.drawTeak), roughness: 0.34 }),
    tread: new THREE.MeshStandardMaterial({ map: canvasTex(256, 512, trim.drawTread), roughness: 0.7 }),
    towelA: new THREE.MeshStandardMaterial({ map: canvasTex(192, 384, trim.drawTowel('#EFE6D2', '#2A5C92')), roughness: 1, side: THREE.DoubleSide }),
    towelB: new THREE.MeshStandardMaterial({ map: canvasTex(192, 384, trim.drawTowel('#2F6C8E', '#E9DCC0')), roughness: 1, side: THREE.DoubleSide }),
    towelC: new THREE.MeshStandardMaterial({ map: canvasTex(192, 384, trim.drawTowel('#C4553A', '#F0E2C4')), roughness: 1, side: THREE.DoubleSide }),
    canvasA: new THREE.MeshStandardMaterial({ map: canvasTex(192, 192, awning('#F0E6CE', '#1F6E74')), roughness: 0.95, side: THREE.DoubleSide }),
    canvasB: new THREE.MeshStandardMaterial({ map: canvasTex(192, 192, awning('#F0E6CE', '#B8492E')), roughness: 0.95, side: THREE.DoubleSide }),
    canvasW: std('#EFE7D4', { rough: 0.8, flat: false, emissive: '#3A362C', ei: 1 }),
    copper: std('#C87A48', { rough: 0.26, metal: 0.6, flat: false, emissive: '#5A2C14', ei: 1 }),
    glass: std('#0E2A30', { rough: 0.04, metal: 0.2, flat: false, emissive: '#0C2E34', ei: 1 }),
    dark: std('#3A2414', { rough: 0.5, metal: 0.3, flat: false, emissive: '#120A05', ei: 1 }),
    steel: std('#16203A', { rough: 0.25, metal: 0.6, flat: false }),
    rope: std('#D2BC8C', { rough: 0.95, flat: false, emissive: '#3A3018', ei: 1 }),
    gilt: std('#8496A4', { rough: 0.3, metal: 0.5, emissive: '#1E2A34', ei: 1 }),   // the vault's bars: steel that holds its colour where no lamp reaches
    opal: trim.opal(),                              // the pilasters' globes
    deck: new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, drawDeck), roughness: 0.5 }),
    frieze: new THREE.MeshStandardMaterial({ map: canvasTex(plain ? 640 : 1280, plain ? 85 : 170, trim.drawFaience), roughness: 0.3 }),
    stone: std('#E2D8C2', { rough: 0.5 }),
    pilaster: std('#D6E0E6', { rough: 0.6, emissive: '#36424C', ei: 1 }),   // pale blue-grey stone, lit by the lamp on it (the target)
    nose: std('#CCD8E0', { rough: 0.2, emissive: '#222E38', ei: 1 }),
    coping: new THREE.MeshStandardMaterial({ map: canvasTex(256, 128, drawCoping), roughness: 0.12, metalness: 0.05 }),
    mosaic: new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, tiles(2, ['#2A8CA4', '#267E98', '#3498B0'], '#143644', 41)), roughness: 0.12, emissive: '#164A5C', emissiveIntensity: 1 }),   // glazed teal, two tiles to each of the deck's quarter metres
    plaster: new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1024, drawCoffers), roughness: 0.45 }),   // glazed coffers
    reveal: std('#E2D8C2', { rough: 0.5, side: THREE.DoubleSide }),
    green: std('#1E5A50', { rough: 0.3, emissive: '#10403A', ei: 1 }),
    cornice: std('#365A4C', { rough: 0.5, emissive: '#1C4A42', ei: 1 }),   // the cornice's dull dark green-grey, dark but not black under the vault (the target)
    red: std('#C02A1E', { rough: 0.6, flat: false, emissive: '#2E0806', ei: 1 }),
    soil: std('#2A1A10', { rough: 1 }),
    trunk: std('#5A4028', { rough: 1 }),
    caustic: thrownMaterial(water),
    frond: new THREE.MeshStandardMaterial({ map: canvasTex(256, 512, drawFrond), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7, emissive: '#4E6428', emissiveIntensity: 0.6 }),
    // The ladders', the handrail's and the mouldings' chrome: pale and bright, a hard highlight along each tube.
    polished: std('#B4BEC6', { rough: 0.16, metal: 0.7, flat: false, emissive: '#161C22', ei: 1 }),
  };
  // Polished: the chrome gives back a cold bright reflection toward its edges and a hard highlight
  // down its middle where it faces the eye, as a mirror-bright tube does (the target).
  if (!plain) {
    m.polished.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));\n  totalEmissiveRadiance += vec3(0.62, 0.76, 0.86) * (0.3 * pow(1.0 - facing, 2.0) + 0.6 * pow(facing, 30.0));');
    };
    m.polished.customProgramCacheKey = () => 'tardis-pool-polished';
  }
  m.hollow = new THREE.MeshStandardMaterial({ color: '#7C9AB8', map: m.marble.map, roughness: 0.5, emissive: '#161E26' });   // the marble in the deep of its flutes
  for (const [material, per] of [[m.tile, 1], [m.deck, 1], [m.frieze, 1], [m.coping, 1], [m.mosaic, 1], [m.dado, 1], [m.plaster, 0.5], [m.marble, 0.8], [m.grate, 1], [m.teak, 2], [m.tread, 1], [m.towelA, 1], [m.towelB, 1], [m.towelC, 1], [m.canvasA, 1.8], [m.canvasB, 1.8]]) {
    material.map.wrapS = THREE.RepeatWrapping;
    material.map.wrapT = THREE.RepeatWrapping;
    material.map.repeat.set(per, per);
    material.map.anisotropy = 8;                    // the grout holds at a grazing angle, no checkerboard
  }
  // Wet: the deck round the water glossy and splashed, mirroring the hall's lamps, grime in its
  // grout and dry patches duller; the tiled walls and the stone a little grimed, the plaster vault
  // stained. Worn, the room's shade takes them all.
  m.deck.roughness = 0.14;
  m.coping.color.set('#B8D2EC');                   // the coping's stone as the deck's
  m.coping.emissiveMap = m.coping.map;             // the coping's own stone as low light, so it stays pale beside the water
  m.coping.emissive.set('#E8F2FF');
  m.coping.emissiveIntensity = 0.16;
  m.deck.color.set('#AEC4DC');                     // pale blue-grey stone (what warmth it has is the tiles' own)
  metal(m.deck, { scale: 1.4, grime: 0.2, chips: 0, relief: 0, spread: 0.35, dirt: '#66788A', mirror: 0.0, room: 'room' });   // pale tile, wet
  m.tile.roughness = 0.22;
  m.tile.color.set('#BCD2E6');                     // pale blue-grey, the night's colour on it
  // The walls' and the vault's own colours given back as a little light, so neither goes brown or black.
  for (const [material, own] of [[m.tile, 0.2], [m.dado, 0.4], [m.marble, 0.1], [m.grate, 0.3], [m.frieze, 0.3], [m.pictures, 0.42], [m.amber, 1.05], [m.teak, 0.3], [m.tread, 0.4], [m.towelA, 0.08], [m.towelB, 0.12], [m.towelC, 0.12], [m.canvasA, 0.24], [m.canvasB, 0.24], [m.plaster, 0.5], [m.deck, 0.2]]) {
    material.emissive.set('#FFFFFF');
    material.emissiveMap = material.map;
    material.emissiveIntensity = own;
  }
  m.tile.roughness = 0.14;
  m.tile.normalMap = tileRelief(8, 512, 53, 2.2);  // each tile catches the lamps its own way
  if (!plain) {
    for (const [material, map, strength] of [[m.dado, m.dado.map, 1.5], [m.deck, m.deck.map, 0.9], [m.teak, m.teak.map, 0.8], [m.tread, m.tread.map, 2.4], [m.frieze, m.frieze.map, 1.2]]) {
      const normal = map.image?.getContext ? relief(map.image, { strength, wrap: true }) : null;
      if (normal) normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
      normal?.repeat.copy(material.map.repeat);
      material.normalMap = normal;
    }
  }
  m.grate.color.set('#7C94BC');                    // steel, not brass, in the drain round it
  m.grate.emissive.set('#7C94BC');
  // Each tessera of the pictures set its own way.
  m.pictures.normalMap = tileRelief(16, 512, 61, 1.6);
  m.pictures.normalMap?.repeat.set((4 * trim.TESSERAE[0]) / 16, (4 * trim.TESSERAE[1]) / 16);
  m.frieze.roughness = 0.14;
  metal(m.tile, { scale: 1.6, grime: 0.2, chips: 0, relief: 0.08, spread: 0.12, dirt: '#566A7A', mirror: 0.45, room: 'room' });
  const heads = POSTS.map(({ x, z, n }) => new THREE.Vector3(x, SPRING + 0.005, z + n * 0.2));
  glaze(m.tile, heads);
  wetStone(m.coping, heads);
  metal(m.stone, { scale: 2, grime: 0.5, chips: 0.01, relief: 0.2, bare: '#F0E8D8', dirt: '#5A4A30' });
  metal(m.plaster, { scale: 0.8, grime: 0.3, chips: 0, relief: 0.2, dirt: '#4A3E2A' });
  const pile = heap(room);
  const glare = heap(room);
  hall(room, pile, glare, m, sky);
  const sunk = depths.build(room, { water, plain, tileRelief });
  chromed(sunk.m.rail);
  sunk.m.lens.color.set('#DCFBFF');                // its lamps burn as the water is lit: cyan
  sunk.m.lens.emissive.set('#48D4FF');
  const board = springboard(room, pile, m);
  // The hand-built palms and bench: above the lowest graphics level each set is its own group, a
  // stand-in that goes once the modelled piece is read (furnish()); at it, they are the room's own
  // and nothing is read.
  const standIn = (name) => {
    if (plain) return null;
    const group = new THREE.Group();
    group.name = 'tardis-pool-standin-' + name;
    room.add(group);
    return { pile: heap(group), group };
  };
  const stands = { palms: standIn('palms') };
  const hands = fittings(room, pile, m, stands);
  pile.done();
  glare.done();
  const thrown = room.children.find((child) => child.material === m.caustic);
  thrown.renderOrder = 1;
  leave.push(thrown);
  // A pool of warm light on the tiles at the head of each pilaster, as a lamp over each would throw
  // (the target): drawn over the tiles by multiplying what is there, so they keep their grime.
  // A small lamp at each pilaster's capital (plain geometry, at every level).
  // A brass cup on each capital with a warm bulb in it (plain geometry, at every level), and over
  // it the glow of its light (above the lowest level).
  // The lamp hides in the capital's top where the rib lands: a warm lit strip along the capital
  // (plain geometry, at every level) and the glow of it (above the lowest level).
  const lampAt = (x, z, n) => [x, SPRING + 0.005, z + n * 0.2];
  const bulbs = POSTS.map(({ x, z, n }) => new THREE.BoxGeometry(0.5, CAPITAL_TOP, 0.14).translate(x, SPRING - CAPITAL_TOP / 2 + 0.002, z + n * 0.206));   // the capital's lit top, its face just proud of the capital's (the target)
  room.add(new THREE.Mesh(mergeGeometries(bulbs), basic('#D4ECF6')));
  if (!plain) for (const { x, z, n } of POSTS) glow(room, '#BCE6FF', 0.5, x, SPRING + 0.06, z + n * 0.3, 0.45);   // a pale cold bloom
  // The globes' own bright bloom, close round each.
  m.opal.toneMapped = false;
  if (!plain) for (const { x, z, n } of POSTS) if (!(n > 0 && x === RIBS[3])) glow(room, '#CDEBFF', 1.1, x, LEVEL + GLOBE.high, z + n * (GLOBE.out + 0.02), 0.5);
  if (!plain) {
    const washes = POSTS.map(({ x, z, n }) => new THREE.PlaneGeometry(WASH.wide, SPRING - LEVEL).rotateY(n > 0 ? 0 : Math.PI).translate(x, (SPRING + LEVEL) / 2, z + n * 0.02));
    const lit = new THREE.Mesh(mergeGeometries(washes), wallPool());
    lit.renderOrder = 3;
    room.add(lit);
    // And the end walls, which have no pilasters: warm under the vault, fading down (the target).
    const ends = [[X0 + 0.02, Math.PI / 2], [X1 - 0.02, -Math.PI / 2]].map(([x, turn]) => new THREE.PlaneGeometry(Z1 - Z0 - 0.04, SPRING - LEVEL).rotateY(turn).translate(x, (SPRING + LEVEL) / 2, CZ));
    const warmed = new THREE.Mesh(mergeGeometries(ends), wallPool(true));
    warmed.renderOrder = 3;
    room.add(warmed);
    // The long walls' top under the cornice in shade, the pools of light starting below it (the target).
    const tops = [[Z0 + 0.021, 0], [Z1 - 0.021, Math.PI]].map(([z, turn]) => new THREE.PlaneGeometry(X1 - X0 - 0.04, CORNICE.tall).rotateY(turn).translate(CX, SPRING - CORNICE.tall / 2, z));
    const shaded = new THREE.Mesh(mergeGeometries(tops), corniceShade());
    shaded.renderOrder = 3;
    room.add(shaded);
    // The wet deck mirrors every pilaster's lamp as a soft streak toward the eye, plainest on the
    // deck nearest it (the target).
    const sheen = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0).rotateX(-Math.PI / 2), wetDeck(POSTS.map(({ x, z, n }) => new THREE.Vector3(...lampAt(x, z, n)))));
    sheen.position.set(CX, LEVEL + 0.009, CZ);
    sheen.renderOrder = 3;
    room.add(sheen);
  }

  // Three lamps: high over the water, under the water, and warm by the arch from the library.
  const high = new THREE.PointLight('#C4E0FF', 1.9, 20, 1.2);   // the blue of the sky over it
  high.position.set(CX, TOP - 0.9, POOL.water.at[1]);
  room.add(high);
  const under = new THREE.PointLight('#48DCFF', 3.0, 11, 1);
  under.position.set(POOL.water.at[0], SURFACE - 0.7, POOL.water.at[1]);
  room.add(under);
  const warm = new THREE.PointLight('#FFC890', 2.6, 11, 1.2);
  warm.position.set(ARCH[0], LEVEL + 2.4, Z1 - 1.6);
  room.add(warm);
  for (const mesh of water.meshes) room.add(mesh);
  // The fronds cast no shade of their own on the walls: at the bake's coarse cells their cut-out
  // leaves read as solid dark blots (the target's palms throw only a soft lit shadow).
  const fronds = [];
  room.traverse((child) => child.material === m.frond && fronds.push(child));
  shadeRoom(room.parent ?? room, room, { strength: 1.2, spread: 1, cell: 0.08, skip: [...fronds, sky] });
  for (const material of [m.tile, m.dado, m.marble, m.hollow, m.pilaster, m.frieze, m.pictures, m.mosaic, m.stone, m.nose, m.green]) skylit(material, space.uniforms);
  for (const material of [m.deck, m.coping]) skylit(material, space.uniforms, true);
  // Whoever stands on the wet deck is in it, where it is wet (self.js); by the water's edge they are in the water
  // instead, and there are never two of them.
  const floor = room.children.find((child) => child.material === m.deck);
  if (floor) shine(floor, { normal: [0, 1, 0], at: [CX, LEVEL + 0.004, CZ], strong: 0.5, edge: 0.75, soft: 0.012, broken: 0.2, reach: 3, by: BY_WATER, light: { sky: '#7C8A8E', side: '#5A5040', ground: '#3A3228', strong: 0.75 } });   // darker than the pale tiles, or it is lost in them
  const stars = new THREE.Mesh(sky.geometry, starsOut(space.uniforms));
  stars.name = 'tardis-pool-stars';
  room.add(stars);
  leave.push(stars);
  if (!plain) furnish(scene, room, stands);
  return Object.assign(parts, { room, water, space, stars, depths: sunk, under, board, hands, high, base: high.color.clone(), bend: 0, bounce: 0, later: [], guest: { x: CX, z: WATER.z1 - 0.5, up: 0, still: 0 }, last: null, drip: 0, next: 3, puff: 0, duck: { x: 0, z: 0, vx: 0, vz: 0, last: 0, shown: null } });
}

// How far off the water a spot of the deck is, as GLSL: none of the deck's own mirror within a stride of it, all of it at two.
const BY_WATER = `smoothstep(0.9, 2.2, length(max(abs(vSelfAt.xz - vec2(${POOL.water.at.map((v) => v.toFixed(3)).join(', ')})) - vec2(${POOL.water.half.map((v) => v.toFixed(3)).join(', ')}), 0.0)))`;

// The modelled palms and bench (props/) each in its hand-built stand-in's place once its file is
// read; the stand-in goes then. A file that cannot be read leaves its stand-in. The scene's
// `ready` waits for them, and its count of the pool's triangles is put right as each comes, so the
// ship's check counts what is drawn.
// Which picture each blind arch has, in the order they are built: no two of a kind, nor two by night, side by side.
const ORDER = [0, 10, 6, 2, 5, 3, 1, 7, 4, 14, 9, 8, 11, 13, 12, 15];
const RAIL_WIDE = 1.3;                              // the towel rail's width
// Canvas striped for a deck chair's cushion.
const awning = (pale, ink) => (pen, w, h) => {
  const r = dice(ink.charCodeAt(3));
  pen.fillStyle = pale;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = ink;
  for (const [x, wide] of [[0.08, 0.2], [0.33, 0.03], [0.41, 0.03], [0.58, 0.2], [0.83, 0.03], [0.91, 0.03]]) pen.fillRect(x * w, 0, wide * w, h);
  for (let y = 0; y < h; y += 2) for (let x = y % 4 ? 0 : 1; x < w; x += 2) { pen.fillStyle = r() < 0.5 ? 'rgba(40,28,14,0.10)' : 'rgba(255,255,255,0.09)'; pen.fillRect(x, y, 1, 1); }
};

const PALM_TURNS = [0.6, 2.4, 4.3, 5.5];             // each palm turned its own way, so the four do not read as copies
const PROP_FILL = { palm: 0.55 };                  // each model's own colour added as light, as the room's glow lights the hand-built pieces
function trianglesIn(object) {
  let count = 0;
  object.traverse((child) => {
    if (child.isMesh) count += ((child.isInstancedMesh ? child.count : 1) * (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count)) / 3;
  });
  return Math.round(count);
}
function furnish(scene, room, stands) {
  const frameOf = (prop, at, facing) => new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromAxisAngle(up, facing + prop.turn), new THREE.Vector3(1, 1, 1));
  const lit = (material, name) => {
    if (material.userData.lit) return;
    material.userData.lit = true;
    if (material.map && PROP_FILL[name] > 0) {
      material.emissiveMap = material.map;
      material.emissive.setRGB(1, 1, 1);
      material.emissiveIntensity = PROP_FILL[name];
    }
    material.metalness = 1;                         // the files' own metal maps say where
    material.needsUpdate = true;
  };
  const swap = (name, stand, frames, dress = () => {}) => loadProp(name).then((prop) => {
    lit(prop.material, name);
    const was = trianglesIn(stand.group);
    const mesh = placed(prop, frames(prop));
    mesh.name = 'tardis-pool-' + name;
    dress(mesh);
    room.remove(stand.group);
    stand.group.traverse((child) => child.isMesh && child.geometry.dispose());
    room.add(mesh);
    const spent = scene?.userData?.spent;
    if (spent && spent.pool !== undefined) spent.pool += trianglesIn(mesh) - was;
  }).catch((error) => console.warn('pool: the ' + name + ' stays hand-built: ' + error.message));
  const ready = Promise.all([
    swap('palm', stands.palms, (prop) => PALMS.map(([x, z], i) => frameOf(prop, [x, LEVEL, z], PALM_TURNS[i]))),
  ]);
  if (scene) scene.userData.ready = Promise.all([scene.userData.ready, ready]);
}

// Where each pilaster's lamp hangs: at the head of every pilaster on the long walls, the arch's
// left clear. Its light washes the pilaster and the tiles beside it (wallPool), lies in the wet deck
// as a streak toward the eye (wetDeck) and warms the caustics near it.
const POSTS = RIBS.flatMap((x) => [[Z0, 1], [Z1, -1]].filter(([, n]) => !(n < 0 && Math.abs(x - ARCH[0]) < PASS.half + 0.4)).map(([z, n]) => ({ x, z, n })));

// The wet deck's mirror of the pilasters' lamps: for each point of the deck, how near the view
// bounced off it comes to each lamp, sharp across and long along the way to the eye, so each lamp
// lies on the deck as a soft warm streak toward whoever looks, broken by the wet. Added over the
// deck; nothing over the water.
function wetDeck(lamps) {
  const f = (value) => value.toFixed(3);
  return new THREE.ShaderMaterial({
    uniforms: { lamps: { value: lamps } },
    vertexShader: FOGGED.vertex.replace('#include <fog_pars_vertex>', '').replace('#include <fog_vertex>', ''),
    fragmentShader: `
      uniform vec3 lamps[${lamps.length}];
      varying vec3 seen;
      float hash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        if (seen.x > ${f(WATER.x0 - LIP)} && seen.x < ${f(WATER.x1 + LIP)} && seen.z > ${f(WATER.z0 - LIP)} && seen.z < ${f(WATER.z1 + LIP)}) discard;
        vec3 v = normalize(cameraPosition - seen);
        vec3 r = vec3(-v.x, v.y, -v.z);
        vec2 across = normalize(vec2(-r.z, r.x));
        float lit = 0.0;
        for (int i = 0; i < ${lamps.length}; i++) {
          vec3 t = normalize(lamps[i] - seen);
          float side = dot(t.xz, across);
          float up = t.y - r.y;
          lit += exp(-side * side / 0.00015) * exp(-up * up / 0.12);   // one narrow streak under each lamp, never a blot
        }
        float wet = 0.85 + 0.15 * sin(seen.x * 1.3 + seen.z * 0.7);   // even: no pattern of its own to read as a checkerboard
        gl_FragColor = vec4(vec3(0.6, 0.88, 1.0) * lit * wet * 0.4, 1.0);   // pale blue streaks of the lamps in the wet
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

// The warm wash a pilaster's lamp throws down the pilaster and the wall beside it, multiplying the
// tiles under it.
const WASH = { wide: 2.6, across: 0.045, down: 0.05, top: 0.12, at: 0.32, rgb: [150, 176, 190] };   // each pilaster's pool of light: metres across, its spread across and down, how far under the head it is full, and how much it adds
const END_WASH = { down: 0.25, edge: 0.06, rgb: [10, 13, 16] };   // the end walls' warm light, strongest under the vault and soft toward the corners
const CORNICE = { tall: 0.9, least: 0.62 };   // the shade under the cornice: metres down the wall, and the light left at its top
function corniceShade() {
  const material = basic('#FFFFFF', { opacity: 1, depthWrite: false, fog: false });
  material.map = canvasTex(4, 64, (pen, w, h) => {
    const fade = pen.createLinearGradient(0, 0, 0, h);
    const least = Math.round(255 * CORNICE.least);
    fade.addColorStop(0, `rgb(${least},${least - 4},${least - 10})`);
    fade.addColorStop(1, 'rgb(255,255,255)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, w, h);
  });
  material.map.colorSpace = THREE.NoColorSpace;
  material.blending = THREE.CustomBlending;
  material.blendEquation = THREE.AddEquation;
  material.blendSrc = THREE.ZeroFactor;
  material.blendDst = THREE.SrcColorFactor;
  material.polygonOffset = true;
  material.polygonOffsetFactor = -1;
  material.polygonOffsetUnits = -4;
  material.transparent = true;                      // drawn after the tiles it darkens
  return material;
}
function wallPool(end = false) {
  const texture = canvasTex(64, 96, (pen, w, h) => {
    // Even down the pilaster and the wall beside it, a little stronger under the lamp, soft at its
    // sides: no edge anywhere (the target).
    const img = pen.createImageData(w, h);
    if (!img?.data) return;                         // no canvas to draw on (Node)
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const u = (x + 0.5) / w;
        const across = end ? Math.min(1, u / END_WASH.edge, (1 - u) / END_WASH.edge) : Math.exp(-((u - 0.5) ** 2) / WASH.across);
        const t = (y + 0.5) / h;
        const under = end ? 1 : Math.min(1, t / WASH.top) ** 2;   // the wall just under the cornice in the capital's shade (the target)
        const down = under * Math.exp(-((end ? t : t - WASH.at) ** 2) / (end ? END_WASH.down : WASH.down));   // strongest round the globe, gone about a metre from it
        const v = across * down;
        const rgb = end ? END_WASH.rgb : WASH.rgb;
        const i = (y * w + x) * 4;
        img.data[i] = Math.min(255, rgb[0] * v);
        img.data[i + 1] = Math.min(255, rgb[1] * v);
        img.data[i + 2] = Math.min(255, rgb[2] * v);
        img.data[i + 3] = 255;
      }
    }
    pen.putImageData(img, 0, 0);
  });
  texture.colorSpace = THREE.NoColorSpace;
  const material = basic('#FFFFFF', { opacity: 1, depthWrite: false, fog: false });
  material.map = texture;
  material.blending = THREE.CustomBlending;
  material.blendEquation = THREE.AddEquation;
  material.blendSrc = THREE.DstColorFactor;
  material.blendDst = THREE.OneFactor;
  material.polygonOffset = true;
  material.polygonOffsetFactor = -1;
  material.polygonOffsetUnits = -4;
  return material;
}
const mergeGeometries = (list, names = ['position', 'normal', 'uv']) => {
  const flat = list.map((g) => g.toNonIndexed());
  const out = new THREE.BufferGeometry();
  for (const name of names) {
    const size = flat[0].attributes[name].itemSize;
    const all = new Float32Array(flat.reduce((n, g) => n + g.attributes[name].count * size, 0));
    let at = 0;
    for (const g of flat) { all.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  return out;
};

// The water moves and the light off it with it; the lamp under the water shimmers; the clock goes,
// its second hand backwards. The lamp over the water goes red with each stroke of the cloister bell.
// With the eye under the water the hall is tinted round it, deeper the deeper it is, and the light
// off the water plays harder. The springboard bows under the owner's feet.
const RED = new THREE.Color('#FF2A18');
const DRY = { how: 'dry', under: false, depth: 0, x: 0, y: 99, z: 0, vx: 0, vy: 0, vz: 0, air: { faint: 0 }, events: [] };
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };
const near01 = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));

// What the water does with what the owner did (cabin.js drive.water): the crown and the cloud of
// bubbles of a dive, the rings of a stroke, the drops off the view on coming up.
function answer(t, parts, told) {
  const { water } = parts;
  for (const event of told.events) {
    const { kind, x, z } = event;
    if (kind === 'splash') {
      const v = Math.min(1, event.speed / 8) * (event.dive ? 0.62 : 1);
      water.drop(x, z, 0.30 + 0.12 * v, -(0.05 + 0.17 * v));
      water.throwUp(Math.round(30 + 190 * v), [x, z], 1.4 + 3.4 * v, event.dive ? 0.35 : 0.6);
      parts.later.push([t + 0.2, () => { water.drop(x, z, 0.20, 0.05 + 0.20 * v); water.throwUp(Math.round(50 * v), [x, z], 1.5 + 2.6 * v, 0.16); }], [t + 0.42, () => water.drop(x, z, 0.4, -0.06 * v)]);
      const down = Math.max(bathY(x), SURFACE - 1.5);
      for (const [k, wait] of [[0.25, 0.02], [0.55, 0.12], [0.95, 0.24]]) parts.later.push([t + wait, () => water.puff(Math.round(60 * v), [x, SURFACE + (down - SURFACE) * k, z], { spread: 0.30, small: 0.0015, big: 0.013, over: 0.35 })]);
    } else if (kind === 'in') {
      water.puff(26, [x, SURFACE - 0.2, z], { spread: 0.2, big: 0.009 });
      // Going in fast, a rush of them past the eye, wherever it is by then.
      if (event.speed > 2) for (const wait of [0, 0.05, 0.1, 0.16, 0.24, 0.34]) parts.later.push([t + wait, () => {
        const { yaw = 0, pitch = 0 } = parts.look ?? {};
        water.puff(26, [parts.eye.x - Math.sin(yaw) * Math.cos(pitch) * 0.55, parts.eye.y + Math.sin(pitch) * 0.55 - 0.12, parts.eye.z - Math.cos(yaw) * Math.cos(pitch) * 0.55], { spread: 0.36, small: 0.002, big: 0.014, over: 0.1 });
      }]);
      water.drop(x, z, 0.26, -0.035);
    } else if (kind === 'out') {
      parts.drip = 1;
      water.drop(x, z, 0.26, 0.05);
      water.throwUp(16, [x, z], 0.9, 1.1);
    } else if (kind === 'stroke') {
      if (told.under) water.puff(7, [x - told.vx * 0.12, event.y - 0.45, z - told.vz * 0.12], { spread: 0.14, big: 0.007 });
      else {
        const side = parts.hand = -(parts.hand ?? 1);
        const pace = Math.hypot(told.vx, told.vz) || 1;
        const at = [x + (told.vx / pace) * 0.5 + (told.vz / pace) * 0.35 * side, z + (told.vz / pace) * 0.5 - (told.vx / pace) * 0.35 * side];
        water.drop(...at, 0.13, -0.035);
        water.throwUp(9, at, 1.0, 0.8);
      }
    } else if (kind === 'puff') {
      const pace = Math.hypot(told.vx, told.vz);
      const [dx, dz] = pace > 0.3 ? [told.vx / pace, told.vz / pace] : [-Math.sin(event.yaw ?? 0), -Math.cos(event.yaw ?? 0)];
      const ceil = overhead(x, z);
      for (const wait of [0, 0.16, 0.3]) parts.later.push([t + wait, () => water.puff(5, [x + dx * 0.3, event.y - 0.16, z + dz * 0.3], { spread: 0.035, small: 0.003, big: 0.013, over: 0.12, ceil })]);
    } else if (kind === 'climb') {
      parts.drip = Math.max(parts.drip, 0.7);
      water.drop(x, z, 0.3, -0.05);
      water.throwUp(22, [x, z], 0.8, 0.9);
    } else if (kind === 'wade') water.drop(x, z, 0.2, -0.03);
  }
}
// How high a bubble may rise from here: to the surface, or in the round room to its ceiling.
const overhead = (x, z) => (x < WATER.x1 ? SURFACE - 0.01 : BATH.deep + GROTTO.wall + GROTTO.rise * Math.sqrt(Math.max(0, 1 - (Math.hypot(x - GROTTO.at[0], z - GROTTO.at[1]) / GROTTO.r) ** 2)) - 0.03);

// The water leans to whoever stands quietly at its edge, and lets go when they move off.
function lean(parts, told, dt) {
  const { guest } = parts;
  const [mx, mz] = POOL.water.at;
  const off = [Math.max(Math.abs(told.x - mx) - POOL.water.half[0], 0), Math.max(Math.abs(told.z - mz) - POOL.water.half[1], 0)];
  const waits = told.how === 'dry' && told.y > SURFACE + 1 && Math.hypot(...off) < 1.15 && Math.hypot(told.vx, told.vz) < 0.15;
  guest.still = waits ? guest.still + dt : 0;
  const want = guest.still > 1.6 ? (calm.matches ? 0.05 : 0.17) : 0;
  if (waits && guest.up < 0.01) {
    guest.x = Math.min(WATER.x1 - 0.5, Math.max(WATER.x0 + 0.5, told.x));
    guest.z = Math.min(WATER.z1 - 0.5, Math.max(WATER.z0 + 0.5, told.z));
  }
  const was = guest.up;
  guest.up += (want - guest.up) * (1 - Math.exp(-dt * (want ? 0.9 : 3.2)));
  if (!want && was > 0.06 && guest.up <= 0.06) parts.water.drop(guest.x, guest.z, 0.2, 0.05);
  return [guest.x, guest.z, 0.40, guest.up];
}

// Something light afloat at (x, z) on its own way about the pool (the rubber duck, eggs/duck.js, asks this
// every frame it is on the water): where the waves have it, how they tip it, and how far whoever comes by
// has pushed it off. The water answers its wake.
function afloat(parts, told, t, x0, z0) {
  const d = parts.duck;
  const dt = Math.min(0.05, Math.max(0, t - d.last));
  d.last = t;
  const [x, z] = [x0 + d.x, z0 + d.z];
  const far = Math.hypot(x - told.x, z - told.z);
  if (told.how !== 'dry' && far < 0.9 && far > 1e-3 && Math.abs(told.y - SURFACE) < 1) {
    const k = ((0.9 - far) / far) * 5 * dt;
    d.vx += (x - told.x) * k + told.vx * dt * 0.8;
    d.vz += (z - told.z) * k + told.vz * dt * 0.8;
  }
  d.vx *= Math.exp(-dt * 0.8);
  d.vz *= Math.exp(-dt * 0.8);
  d.x = (d.x + d.vx * dt) * Math.exp(-dt * 0.03);
  d.z = (d.z + d.vz * dt) * Math.exp(-dt * 0.03);
  const to = [Math.min(WATER.x1 - 0.2, Math.max(WATER.x0 + 2.8, x)), Math.min(WATER.z1 - 0.35, Math.max(WATER.z0 + 0.2, z))];
  if (Math.hypot(to[0] - x, to[1] - z) > 0) {
    [d.vx, d.vz] = [-d.vx * 0.4, -d.vz * 0.4];
    [d.x, d.z] = [to[0] - x0, to[1] - z0];
  }
  const e = 0.12;
  const h = (px, pz) => parts.water.swellAt(px, pz, t);
  d.shown = { x: to[0], y: SURFACE + h(...to), z: to[1], rx: (h(to[0], to[1] + e) - h(to[0], to[1] - e)) / (2 * e), rz: -(h(to[0] + e, to[1]) - h(to[0] - e, to[1])) / (2 * e) };
  return d.shown;
}
// And something dropped in: its rings and its drops.
function dropped(parts, x, z, { r = 0.13, h = -0.075, spray = 16 } = {}) {
  parts.water.drop(x, z, Math.max(0.05, r), h);
  if (!spray) return;
  parts.water.throwUp(spray, [x, z], 1.3, 0.5);
  parts.later.push([(parts.last ?? 0) + 0.16, () => parts.water.drop(x, z, r * 0.9, -h * 0.66)]);
}

function soakRoom(t, parts, drive) {
  const { water } = parts;
  const told = drive.water ?? DRY;
  const dt = parts.last === null ? 0 : Math.min(0.05, Math.max(0, t - parts.last));
  parts.last = t;
  const eye = parts.eye = { x: told.x, y: told.y, z: told.z };
  parts.look = drive.feet;
  const stir = 1 + 1.6 * (drive.shake ?? 0);
  if (drive.water) {
    drive.water.afloat = (x, z) => afloat(parts, told, parts.last ?? t, x, z);
    drive.water.dropped = (x, z, how) => dropped(parts, x, z, how);
    drive.water.lap = (x, z) => (Math.abs(x - POOL.water.at[0]) < POOL.water.half[0] && Math.abs(z - POOL.water.at[1]) < POOL.water.half[1] ? water.swellAt(x, z, t, stir) : 0);
    drive.water.near = 1 - near01(Math.hypot(Math.max(Math.abs(told.x - POOL.water.at[0]) - POOL.water.half[0], 0), Math.max(Math.abs(told.z - POOL.water.at[1]) - POOL.water.half[1], 0)), 1, 9);
  }
  answer(t, parts, told);
  for (let i = parts.later.length - 1; i >= 0; i -= 1) if (parts.later[i][0] <= t) parts.later.splice(i, 1)[0][1]();
  // A drip off the vault now and then, and a ring round whoever floats still.
  if (t > parts.next) {
    parts.next = t + 1.4 + water.rand() * 3.4;
    const at = [WATER.x0 + 0.5 + water.rand() * 9, WATER.z0 + 0.5 + water.rand() * 7];
    water.drop(...at, 0.055, -0.045);
    water.throwUp(4, at, 0.8, 0.4);
  }
  const wet = told.how === 'wade' || told.how === 'swim';
  const reach = told.how === 'wade' ? near01(told.depth, 0.05, 0.7) : 1 - near01(SURFACE - told.y, 0.1, 1.4);
  water.tick(t, dt, {
    eye, stir, here: drive.zone === 'pool' || !drive.zone, guest: lean(parts, told, dt),
    body: wet ? [told.x, told.z, told.vx * reach, told.vz * reach] : null,
    second: parts.duck.shown ? [parts.duck.shown.x, parts.duck.shown.z, parts.duck.vx * 0.3, parts.duck.vz * 0.3] : null,
  });
  parts.duck.shown = null;                          // set again as it asks where it is; in the hand it does not
  // What the eye is given of it.
  const inside = told.x > WATER.x0 && told.x < WATER.x1 && told.z > WATER.z0 && told.z < WATER.z1;
  const stands = water.shared.uEyeLevel.value;
  depths.show(parts.depths, told.under || (inside && told.y < SURFACE + 0.45));
  water.shared.uEyeWet.value = told.under ? 1 : 0;
  water.motes.visible = told.under;
  water.bubbles.visible = water.spray.visible = true;
  parts.drip = told.under ? 0 : Math.max(0, parts.drip - dt / 2.4);
  const veil = water.veil.material.uniforms;
  veil.uNear.value = inside && Math.abs(told.y - stands) < 0.16 ? 1 : 0;
  veil.uDrip.value = parts.drip;
  veil.uFaint.value = told.air.faint;
  veil.uHeart.value = told.heart ?? 0;
  veil.uCalm.value = calm.matches ? 1 : 0;
  water.veil.visible = told.under || veil.uNear.value > 0 || parts.drip > 0.01 || told.air.faint > 0;
  depths.idle(t, dt, parts.depths, { eye, pace: Math.hypot(told.vx, told.vy, told.vz), water });
}
function bow(parts, feet) {
  const on = feet && Math.abs(feet.z - POOL.water.at[1]) < BOARD.half + 0.05 && feet.x > BOARD.tip && feet.x < BOARD.back && feet.y > LEVEL + 0.4;
  const bend = on ? BOARD.bow * (BOARD.back - feet.x) : 0;
  parts.bend += (bend - parts.bend) * 0.2;
  parts.board.rotation.z = parts.bend + parts.bounce;
}
export function idle(t, parts, drive = {}) {
  if (!parts?.water) return;
  if (parts.room.visible) soakRoom(t, parts, drive);
  else {
    parts.last = null;
    if (drive.water) drive.water.afloat = drive.water.dropped = null;
  }
  bow(parts, drive.feet);
  const bell = drive.cloister ? tollAt(t, Math.hypot(CX, CZ)) : 0;
  parts.high.color.copy(parts.base).lerp(RED, bell);
  // The hall's own light is turned down a little under the great world, for the sky's sake, and comes up again in
  // the dark, when the stars tell more.
  const { sun } = parts.space.light;
  const dark = darkOver(parts.space.light);
  parts.high.intensity = (2.0 + 1.0 * sun.w * near01(sun.y, 0, 0.5) + 0.5 * dark) * (1 + 0.8 * bell);
  // The stars never go in: there is no air out there, so the sun over the hall leaves most of them.
  parts.stars.material.uniforms.uDark.value = 0.7 + 0.3 * dark;
  parts.water.shared.uBell.value = bell;
  parts.under.intensity = 4.2 * (1 + 0.06 * Math.sin(t * 2.3) + 0.04 * Math.sin(t * 3.7 + 1));
  const { hour, minute, second } = parts.hands;
  second.rotation.z = (t / 60) * TAU;
  minute.rotation.z = -((t + 1500) / 3600) * TAU;
  hour.rotation.z = -((t + 1500) / 43200) * TAU - (10 / 12) * TAU;
}

// The springboard bounces.
export const controls = [
  ...depths.controls,
  {
    id: 'pool-board',
    part: 'tardis-pool-board',
    label: 'Springboard',
    seconds: 1.8,
    move(p, parts) {
      parts.bounce = 0.07 * Math.sin(p * Math.PI * 7) * (1 - p) ** 1.5;
      parts.board.rotation.z = parts.bend + parts.bounce;
    },
  },
];
