// The swimming pool, through the arch at the end of the library's aisle: a tiled bath hall under a
// vault with a strip of glass to the stars along its crown, a thermal window of stars at each end,
// water that moves and shows the vault and its lamps, light off the water rippling over the tiles
// and the vault, a Gallifreyan seal in mosaic on the far wall and another on the pool's floor, a
// springboard at the deep end that bows under the owner, steps down into the shallow end, brass
// ladders, a bench and towels, palms, a life ring, and a clock whose second hand runs backwards.
// Walk down the steps and along the floor to the deep end and the eye goes under: the water
// turns the hall blue-green, its surface overhead shows the vault through a bright window, and the
// light off it plays harder over the tiles.
import { THREE, std, basic, canvasTex, sign, glow, text, fitFont } from '../../../../storyboard/rig.js';
import { TAU, FACE, heap, gallifreyan } from '../kit.js';
import { LEVEL, POOL, DOORWAYS, BATH, BOARD, MOUNT, LADDERS, PLAN, tollAt } from '../plan.js';
import { dice, arched, PASS } from './library.js';
import { metal, shadeRoom, plain } from '../worn.js';
import { relief } from '../../../../storyboard/shipkit.js';
import { loadProp, placed } from '../props/props.js';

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
const SHALLOW = SURFACE - 1.0;                      // the floor of the pool at the west end
const DEEPEST = SURFACE - 2.3;                      // and at the east end, under the springboard
const LIP = 0.3;                                    // the coping round the water
const ARCH = DOORWAYS.find((entry) => entry.id === 'pool').at;
const GAP = Z1 - ARCH[2];                           // between the library's wall and the pool's, negative: the arch's depth
// The vault's ribs, evenly along the long walls, the outermost 80 cm in from the end walls.
const RIBS = [-3, -2, -1, 0, 1, 2, 3].map((k) => CX + (k * (POOL.half[0] - 0.8)) / 3);
const SKY = 1.4;                                    // half the width of the glass along the crown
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
const SLAB = sides(0, 1, 2, 3, 4);                  // against a wall
const SHAFT = sides(0, 1, 4);                       // and running from the floor up
const RAIL = sides(2, 3, 4);                        // and running the wall's whole length
const HUNG = sides(0, 1, 3);                        // seen from below
const BEAM = sides(3, 4, 5);                        // seen from below, along the hall
const HEAD = sides(0, 1, 3, 4);                     // a capital's step
const FOOT = sides(0, 1, 2, 4);                     // a base's step
const ARM = sides(0, 1, 2, 3);                      // out from a wall, its ends hidden
const vault = (z) => SPRING + Math.sqrt(Math.max(0, BEND * BEND - (z - CZ) ** 2)) - (BEND - RISE);
const floorAt = (x) => SHALLOW + (DEEPEST - SHALLOW) * ((x - WATER.x0) / (WATER.x1 - WATER.x0));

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

// An opal globe lit from within: white-hot low in its middle over the lamp, amber round its rim.
function drawGlobe(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const r = w / 2;
  const light = pen.createRadialGradient(r, r * 1.15, 0, r, r, r);
  light.addColorStop(0, '#FFFFFF');
  light.addColorStop(0.45, '#FFF2D0');
  light.addColorStop(0.8, '#FFD690');
  light.addColorStop(1, '#D8914A');
  pen.fillStyle = light;
  pen.beginPath();
  pen.arc(r, r, r - 1, 0, TAU);
  pen.fill();
}

// Peacock scales in mosaic, for the blind arches: overlapping fans of turquoise and deep blue, each
// ringed in gold with an amber eye at its foot.
function drawScales(pen, w, h) {
  const rand = dice(61);
  const r = w / 6;
  pen.fillStyle = '#0E3A48';
  pen.fillRect(0, 0, w, h);
  for (let row = -1; row <= Math.ceil(h / (r * 0.75)) + 1; row += 1) {
    for (let c = -1; c <= 3; c += 1) {
      const x = (c + (row % 2 ? 0.5 : 0)) * 2 * r;
      const y = row * r * 0.75;
      const tone = rand();
      for (const [size, ink] of [[1, '#E2B65A'], [0.93, '#0C3040'], [0.88, tone < 0.5 ? '#1F8E92' : '#1A7688'], [0.68, '#58C0B4'], [0.56, '#145468'], [0.36, '#E0A040'], [0.24, '#0E2C58']]) {
        pen.fillStyle = ink;
        pen.beginPath();
        pen.arc(x, y + (1 - size) * r * 0.8, r * size, 0, TAU);
        pen.fill();
      }
    }
  }
  // Cut into tesserae.
  pen.strokeStyle = 'rgba(4,16,22,0.35)';
  pen.lineWidth = 1;
  for (let k = 0; k <= 48; k += 1) {
    pen.beginPath();
    pen.moveTo((k / 48) * w, 0);
    pen.lineTo((k / 48) * w, h);
    pen.moveTo(0, (k / 48) * w);
    pen.lineTo(w, (k / 48) * w);
    pen.stroke();
  }
}

// A pilaster's shaft: cream marble, veined, cut with five flutes down its length. `deep` draws the
// same flutes as a height, for its relief.
function drawShaft(deep) {
  return (pen, w, h) => {
    pen.fillStyle = deep ? 'rgb(190,190,190)' : '#F2ECDF';
    pen.fillRect(0, 0, w, h);
    const rand = dice(67);
    if (!deep) {
      for (let k = 0; k < 26; k += 1) {
        let x = rand() * w;
        let y = rand() * h;
        pen.strokeStyle = `rgba(${rand() < 0.6 ? '150,122,92' : '120,132,128'},${(0.12 + rand() * 0.22).toFixed(2)})`;
        pen.lineWidth = 0.6 + rand() * 1.8;
        pen.beginPath();
        pen.moveTo(x, y);
        for (let i = 0; i < 9; i += 1) { x += (rand() - 0.5) * w * 0.3; y += h * 0.022; pen.lineTo(x, y); }
        pen.stroke();
      }
    }
    const pitch = (w * 0.84) / 5;
    for (let k = 0; k < 5; k += 1) {
      const x = w * 0.08 + pitch * (k + 0.14);
      const wide = pitch * 0.72;
      const cut = pen.createLinearGradient(x, 0, x + wide, 0);
      const inks = deep ? ['rgb(150,150,150)', 'rgb(60,60,60)', 'rgb(150,150,150)'] : ['rgba(74,48,26,0.62)', 'rgba(120,88,56,0.22)', 'rgba(255,250,236,0.5)'];
      inks.forEach((ink, i) => cut.addColorStop(i / 2, ink));
      pen.fillStyle = cut;
      pen.fillRect(x, h * 0.085, wide, h * 0.85);
    }
  };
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

// The deck's tiles: half-metre squares of warm cream stone, clouded and veined, with dark grout (the target).
function drawDeck(pen, w, h) {
  // Quarter-metre squares (four to the metre) of one even warm cream stone, mottled toward
  // terracotta, with thin grout and a fine speckle where the wet catches the light (the target).
  const rand = dice(23);
  pen.fillStyle = '#8A7458';
  pen.fillRect(0, 0, w, h);
  const s = w / 4;
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const x = c * s + 1;
      const y = r * s + 1;
      pen.fillStyle = '#E6D6BC';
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
        cloud.addColorStop(0, rand() < 0.6 ? 'rgba(190,120,80,0.14)' : 'rgba(255,246,226,0.16)');
        cloud.addColorStop(1, 'rgba(0,0,0,0)');
        pen.fillStyle = cloud;
        pen.fillRect(cx - rr, cy - rr, 2 * rr, 2 * rr);
      }
      pen.restore();
    }
  }
  // A small lozenge of teal glaze with a gilt edge let in where four tiles meet, one to the metre.
  for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
    for (const [r, ink] of [[0.42, '#8A6A34'], [0.37, '#D8B060'], [0.31, '#1C5C60'], [0.2, '#2F8684']]) {
      pen.fillStyle = ink;
      pen.beginPath();
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) pen.lineTo(cx + dx * r * s, cy + dy * r * s);
      pen.fill();
    }
  }
  for (let k = 0; k < 1400; k += 1) {
    pen.fillStyle = rand() < 0.55 ? `rgba(255,250,236,${(0.25 + rand() * 0.45).toFixed(2)})` : 'rgba(110,80,50,0.25)';
    pen.fillRect(rand() * w, rand() * h, 1.2, 1.2);
  }
}

// A slab of the coping, 60 by 30 cm: pale cream stone with a grout line at its end and a
// rounded, lit front edge.
function drawCoping(pen, w, h) {
  const face = pen.createLinearGradient(0, 0, 0, h);
  face.addColorStop(0, '#EADAC0');
  face.addColorStop(0.85, '#E2D0B2');
  face.addColorStop(1, '#F6ECD8');
  pen.fillStyle = face;
  pen.fillRect(0, 0, w, h);
  const rand = dice(29);
  for (let k = 0; k < 10; k += 1) {
    const cx = rand() * w;
    const cy = rand() * h;
    const rr = 10 + rand() * 40;
    const cloud = pen.createRadialGradient(cx, cy, 0, cx, cy, rr);
    cloud.addColorStop(0, 'rgba(170,130,90,0.14)');
    cloud.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = cloud;
    pen.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
  }
  // Fine veins through the stone, and each slab's ends eased: a lit arris one side of the joint, a
  // shaded one the other.
  for (let k = 0; k < 9; k += 1) {
    let x = rand() * w;
    let y = rand() * h;
    pen.strokeStyle = `rgba(${rand() < 0.5 ? '146,108,72' : '255,250,238'},${(0.22 + rand() * 0.28).toFixed(2)})`;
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

// A strip of the console room's roundels, small, in amber tile.
function drawFrieze(pen, w, h) {
  pen.fillStyle = '#E8DCC0';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1E5A50';
  pen.fillRect(0, 0, w, h * 0.1);
  pen.fillRect(0, h * 0.9, w, h * 0.1);
  const count = Math.round(w / h);
  for (let k = 0; k < count; k += 1) {
    const x = (k + 0.5) * (w / count);
    const lit = pen.createRadialGradient(x - h * 0.06, h / 2 - h * 0.06, 0, x, h / 2, h * 0.3);
    lit.addColorStop(0, '#FAD088');
    lit.addColorStop(0.5, '#E09A48');
    lit.addColorStop(1, '#A0622A');
    pen.fillStyle = lit;
    pen.beginPath();
    pen.arc(x, h / 2, h * 0.3, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#F0C468';                    // a gold ring round each (the target)
    pen.lineWidth = h * 0.08;
    pen.stroke();
    pen.strokeStyle = '#5A3410';
    pen.lineWidth = h * 0.02;
    pen.beginPath();
    pen.arc(x, h / 2, h * 0.36, 0, TAU);
    pen.stroke();
  }
}

// The Seal of Rassilon's country in mosaic: a gold Gallifreyan seal on deep blue tesserae inside a
// ring of amber.
function drawSeal(pen, w, h) {
  const rand = dice(31);
  const r = w / 2;
  pen.fillStyle = '#0C2A54';
  pen.beginPath();
  pen.arc(r, r, r, 0, TAU);
  pen.fill();
  pen.save();
  pen.beginPath();
  pen.arc(r, r, r * 0.86, 0, TAU);
  pen.clip();
  const s = w / 48;
  for (let y = 0; y < w; y += s) {
    for (let x = 0; x < w; x += s) {
      const v = Math.floor(rand() * 18);
      const near = 1 - Math.min(1, Math.hypot(x - r, y - r) / (r * 0.9));   // lighter toward the middle
      pen.fillStyle = `rgb(${Math.round(14 + v + near * 14)}, ${Math.round(52 + v + near * 52)}, ${Math.round(104 + v * 2 + near * 50)})`;
      pen.fillRect(x + 1, y + 1, s - 2, s - 2);
    }
  }
  gallifreyan(pen, r, r, r * 0.74, '#E8C060', 7);
  pen.restore();
  pen.strokeStyle = '#C88A3A';
  pen.lineWidth = r * 0.1;
  pen.beginPath();
  pen.arc(r, r, r * 0.92, 0, TAU);
  pen.stroke();
  pen.strokeStyle = '#6E4216';
  pen.lineWidth = r * 0.015;
  for (const k of [0.86, 0.98]) {
    pen.beginPath();
    pen.arc(r, r, r * k, 0, TAU);
    pen.stroke();
  }
}

// Gallifreyan writing laid in dark blue tiles on the pool's floor, clear round about it.
function drawFloorSeal(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  gallifreyan(pen, w / 2, h / 2, w * 0.45, 'rgba(6,20,62,1)', 22);   // dark navy lines about two tiles thick (the target)
}

// The sky seen through the glass: deep blue going to violet, a nebula, and stars.
function drawStars(seed, nebula) {
  return (pen, w, h) => {
    const rand = dice(seed);
    const sky = pen.createLinearGradient(0, 0, w, h);
    sky.addColorStop(0, '#060A1E');
    sky.addColorStop(0.5, '#0C1030');
    sky.addColorStop(1, '#140A2A');
    pen.fillStyle = sky;
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < nebula; k += 1) {
      const x = rand() * w;
      const y = rand() * h;
      const r = (0.1 + rand() * 0.25) * Math.max(w, h) * 0.5;
      const cloud = pen.createRadialGradient(x, y, 0, x, y, r);
      cloud.addColorStop(0, rand() < 0.5 ? 'rgba(120,80,200,0.35)' : 'rgba(60,140,220,0.3)');
      cloud.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = cloud;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let k = 0; k < (w * h) / 900; k += 1) {
      const big = rand() < 0.06;
      pen.fillStyle = `rgba(${220 + rand() * 35},${220 + rand() * 35},255,${0.4 + rand() * 0.6})`;
      pen.fillRect(rand() * w, rand() * h, big ? 3 : 1.5, big ? 3 : 1.5);
    }
  };
}

// A clock face with Roman numerals.
function drawClock(pen, w, h) {
  const r = w / 2;
  pen.fillStyle = '#F2ECDC';
  pen.beginPath();
  pen.arc(r, r, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#2A1A0C';
  pen.lineWidth = r * 0.02;
  pen.beginPath();
  pen.arc(r, r, r * 0.92, 0, TAU);
  pen.stroke();
  const numerals = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  numerals.forEach((word, k) => {
    const a = (k / 12) * TAU;
    text(pen, word, r + Math.sin(a) * r * 0.74, r - Math.cos(a) * r * 0.74 + r * 0.06, { font: `600 ${Math.round(r * 0.16)}px ${FACE}`, color: '#2A1A0C', align: 'center' });
  });
  for (let k = 0; k < 60; k += 1) {
    const a = (k / 60) * TAU;
    pen.fillStyle = '#2A1A0C';
    pen.fillRect(r + Math.sin(a) * r * 0.88 - 1, r - Math.cos(a) * r * 0.88 - 1, k % 5 ? 2 : 4, k % 5 ? 2 : 4);
  }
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

// An underwater lamp's lens: a warm glass behind a ring of bright bars, in a chrome bezel (the target).
function lens() {
  const material = basic('#FFFFFF');
  material.toneMapped = false;
  material.color.setScalar(1.0);
  material.map = canvasTex(128, 128, (pen, w, h) => {
    const r = w / 2;
    const glass = pen.createRadialGradient(r, r, 0, r, r, r);
    glass.addColorStop(0, '#FFF0C8');
    glass.addColorStop(0.6, '#FFDC98');
    glass.addColorStop(0.85, '#F4C478');
    glass.addColorStop(1, '#C89858');
    pen.fillStyle = glass;
    pen.fillRect(0, 0, w, h);
    // A warm-white disc, faintly ringed (the target).
  });
  return material;
}

// Soft light round a lamp under the water.
function drawHalo(pen, w, h) {
  const light = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  light.addColorStop(0, 'rgba(255,214,140,0.5)');
  light.addColorStop(0.2, 'rgba(255,196,120,0.3)');
  light.addColorStop(0.5, 'rgba(220,170,100,0.08)');
  light.addColorStop(1, 'rgba(0,80,120,0)');
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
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

// A moulding round a blind arch, up one side, over its round head and down the other, from `a` to
// `b` outside its opening and standing `proud` of the wall: two faces to a roll, lit as one round.
function archMoulding(a, b, proud) {
  const line = [[-1, 0, 0]];
  for (let k = 0; k <= 8; k += 1) line.push([-Math.cos((k / 8) * Math.PI), Math.sin((k / 8) * Math.PI), NICHE.spring]);
  line.push([1, 0, 0]);
  const position = [];
  const normal = [];
  const uv = [];
  const index = [];
  line.forEach(([c, s, y], i) => {
    [[a, 0, -0.9], [(a + b) / 2, proud, 0], [b, 0, 0.9]].forEach(([off, z, tilt], j) => {
      const r = NICHE.half + off;
      position.push(c * r, y + s * r, z);
      normal.push(c * tilt, s * tilt, Math.sqrt(1 - tilt * tilt));
      uv.push(j / 2, i);
    });
    if (i) for (const j of [0, 1]) index.push(3 * i - 3 + j, 3 * i + j, 3 * i + j + 1, 3 * i - 3 + j, 3 * i + j + 1, 3 * i - 2 + j);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

// How many coffers up a point of the vault lies, `z` from the hall's middle: 0 at the glass's edge;
// and where the edge of the k-th is.
const COFFERS = 4;
const LEAN = [Math.asin(SKY / BEND), Math.asin(POOL.half[1] / BEND)];
const cofferAt = (z) => (COFFERS * (Math.asin(Math.min(1, Math.abs(z) / BEND)) - LEAN[0])) / (LEAN[1] - LEAN[0]);
const cofferEdge = (k) => BEND * Math.sin(LEAN[0] + ((LEAN[1] - LEAN[0]) * k) / COFFERS);

// The vault over the hall, `drop` below its true surface, facing down.
function vaulting(drop, rows = 32) {
  const geometry = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, 1, rows).rotateX(Math.PI / 2);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i += 1) points.setY(i, vault(CZ + points.getZ(i)) - drop);
  // Its coffers: two to a bay along the hall, COFFERS up each side from the glass to the wall.
  const uv = geometry.attributes.uv;
  for (let i = 0; i < points.count; i += 1) uv.setXY(i, (2 * (CX + points.getX(i) - RIBS[0])) / (RIBS[1] - RIBS[0]), cofferAt(points.getZ(i)));
  geometry.translate(CX, 0, CZ);
  geometry.computeVertexNormals();
  return geometry;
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

// The water: its surface is a sum of travelling ripples, so it moves without any geometry
// moving. Looked at from above it is clear and turquoise; toward the far side it turns to a
// mirror. What it mirrors is found by following the bounced view out to the hall's walls and
// vault: the tiles and their bands, the mosaic, the arch, the thermal windows and the glass along
// the crown with the stars beyond, the ribs, and the lamps as hard glints.
function waterMaterial(lamps) {
  const f = (value) => value.toFixed(3);
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      time: { value: 0 },
      lamps: { value: lamps.map((lamp) => lamp.position.clone()) },
      tints: { value: lamps.map((lamp) => new THREE.Color(lamp.color)) },
      duck: { value: new THREE.Vector2(POOL.water.at[0] + 1.6, POOL.water.at[1] + 0.8) },
      deep: { value: [LADDERS[0] + 0.1, (WATER.x0 + WATER.x1) / 2, LADDERS[1] - 0.1].map((x) => new THREE.Vector3(x, SURFACE - 0.55, WATER.z0)) },
    }]),
    vertexShader: FOGGED.vertex,
    fragmentShader: `
      uniform float time;
      uniform vec3 lamps[3];
      uniform vec3 tints[3];
      uniform vec2 duck;
      uniform vec3 deep[3];
      varying vec3 seen;
      #include <fog_pars_fragment>

      const vec4 ROOM = vec4(${f(X0)}, ${f(Z0)}, ${f(X1)}, ${f(Z1)});
      const float FLOOR = ${f(LEVEL)};
      const float SPRING = ${f(SPRING)};
      const float RISE = ${f(RISE)};
      const float BEND = ${f(BEND)};
      const float MIDZ = ${f(CZ)};
      const float MIDX = ${f(CX)};
      const float SKY = ${f(SKY)};
      const vec2 RIBS = vec2(${f(RIBS[0])}, ${f(RIBS[1] - RIBS[0])});
      const vec3 FAN = vec3(${f(FAN.half)}, ${f(FAN.sill)}, ${f(FAN.inset)});
      const vec2 ARCH = vec2(${f(PASS.half)}, ${f(LEVEL + PASS.spring)});

      vec2 ripple(vec2 p, vec2 d, float k, float a, float w) {
        return normalize(d) * (k * a * cos(dot(normalize(d), p) * k - w * time));
      }

      float hash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }

      float vault(float z) { return SPRING + sqrt(max(0.0, BEND * BEND - (z - MIDZ) * (z - MIDZ))) - (BEND - RISE); }

      vec3 stars(vec2 p) {
        float star = step(0.982, hash(floor(p * 16.0)));
        return vec3(0.03, 0.04, 0.12) + vec3(0.1, 0.06, 0.2) * hash(floor(p * 1.5)) + vec3(star);
      }

      // The tiled walls at height y, their bands of green and the roundel frieze.
      vec3 tiles(float y, float along) {
        vec3 c = vec3(0.86, 0.80, 0.68);
        if (y < FLOOR + 1.2 || abs(y - (SPRING - 0.08)) < 0.08) c = vec3(0.05, 0.30, 0.28);   // the green wainscot, and the cornice
        if (abs(y - (FLOOR + 1.35)) < 0.14) c = mix(vec3(0.86, 0.80, 0.68), vec3(0.85, 0.5, 0.2), step(length(vec2(fract(along / 0.28) - 0.5, (y - FLOOR - 1.35) / 0.28)), 0.3));
        float pilaster = 1.0 - step(0.15, abs(mod(along - RIBS.x + RIBS.y * 0.5, RIBS.y) - RIBS.y * 0.5));
        return mix(c, vec3(0.88, 0.84, 0.74), pilaster * 0.8);
      }

      // A peacock arch laid over the wall c, u from the arch's middle and at height y: its panel and gilt edge.
      vec3 arched(vec3 c, float u, float y) {
        float up = y - FLOOR - ${f(NICHE.sill)};
        float r = up > ${f(NICHE.spring)} ? length(vec2(u, up - ${f(NICHE.spring)})) : abs(u);
        if (up < 0.0 || r > ${f(NICHE.half + 0.11)}) return c;
        return r > ${f(NICHE.half)} ? vec3(0.72, 0.52, 0.22) : vec3(0.08, 0.44, 0.44);
      }

      // The vault's coffers: teal, stepped in gold, a gold star in every other one and a ring between.
      vec3 coffers(vec3 h) {
        vec2 at = vec2(2.0 * (h.x - RIBS.x) / RIBS.y, ${f(COFFERS)} * (asin(clamp(abs(h.z - MIDZ) / BEND, 0.0, 1.0)) - ${f(LEAN[0])}) / ${f(LEAN[1] - LEAN[0])});
        vec2 cell = floor(at);
        vec2 q = fract(at) - 0.5;
        float edge = max(abs(q.x), abs(q.y));
        vec3 c = mix(vec3(0.02, 0.20, 0.26), vec3(0.05, 0.34, 0.38), smoothstep(0.3, 0.44, edge));
        c = mix(c, vec3(0.62, 0.44, 0.18), smoothstep(0.44, 0.47, edge) + 0.5 * (1.0 - smoothstep(0.0, 0.02, abs(edge - 0.37))));
        float r = length(q);
        float star = r / (0.13 + 0.12 * pow(abs(cos(atan(q.y, q.x) * 4.0)), 6.0));
        float mark = mod(cell.x + cell.y, 2.0) < 0.5 ? 1.0 - smoothstep(0.85, 1.05, star) : 1.0 - smoothstep(0.0, 0.03, abs(r - 0.24));
        return mix(c, vec3(0.85, 0.66, 0.30), mark);
      }

      // What the bounced view meets, followed from the water out to the hall.
      vec3 hall(vec3 p, vec3 d) {
        float tx = d.x > 0.0 ? (ROOM.z - p.x) / d.x : (ROOM.x - p.x) / min(d.x, -1e-4);
        float tz = d.z > 0.0 ? (ROOM.w - p.z) / d.z : (ROOM.y - p.z) / min(d.z, -1e-4);
        float tc = (vault(p.z + d.z * (SPRING + RISE * 0.6 - p.y) / d.y) - p.y) / d.y;
        tc = (vault(p.z + d.z * tc) - p.y) / d.y;
        float t = min(tc, min(tx, tz));
        vec3 h = p + d * t;
        float shade = 0.75 + 0.25 * smoothstep(FLOOR, SPRING, h.y);
        if (t == tc) {
          float rib = 1.0 - smoothstep(0.05, 0.1, abs(mod(h.x - RIBS.x + RIBS.y * 0.5, RIBS.y) - RIBS.y * 0.5));
          vec3 c = coffers(h) * (0.6 + 0.4 * smoothstep(MIDZ - ${f(POOL.half[1] - 0.5)}, MIDZ, h.z) * smoothstep(MIDZ + ${f(POOL.half[1] - 0.5)}, MIDZ, h.z));
          if (abs(h.z - MIDZ) < SKY && h.x > RIBS.x && h.x < ROOM.z - (RIBS.x - ROOM.x)) c = stars(h.xz);
          return mix(c, vec3(0.55, 0.42, 0.22), rib);
        }
        if (t == tx) {
          float top = vault(h.z) - FAN.z;
          if (abs(h.z - MIDZ) < FAN.x && h.y > FAN.y && h.y < top) return stars(h.zy);
          float side = abs(h.z - MIDZ);
          return arched(tiles(h.y, h.z), abs(side - 2.9) - 1.1, h.y) * shade;
        }
        if (h.z < MIDZ) {
          float r = length(vec2(h.x - MIDX, h.y - (FLOOR + 2.3)));
          if (r < 1.2) return r > 1.05 ? vec3(0.78, 0.52, 0.22) : mix(vec3(0.06, 0.15, 0.28), vec3(0.9, 0.75, 0.38), step(0.94, fract(r * 3.1)));
        } else {
          float x = abs(h.x - MIDX);
          if (x < ARCH.x && (h.y < ARCH.y || length(vec2(x, h.y - ARCH.y)) < ARCH.x)) return vec3(0.22, 0.12, 0.06);
        }
        vec3 wall = tiles(h.y, h.x);
        if (abs(h.x - MIDX) > 1.9) wall = arched(wall, mod(h.x - RIBS.x, RIBS.y) - RIBS.y * 0.5, h.y);
        return wall * shade;
      }

      void main() {
        vec2 p = seen.xz;
        vec2 g = ripple(p, vec2(1.0, 0.3), 1.3, 0.03, 0.9)
               + ripple(p, vec2(-0.4, 1.0), 2.1, 0.018, 1.3)
               + ripple(p, vec2(0.7, -0.7), 3.4, 0.01, 1.8)
               + ripple(p, vec2(-1.0, -0.2), 5.3, 0.006, 2.4)
               + ripple(p, vec2(0.2, 1.0), 8.1, 0.0035, 3.1)
               + ripple(p, vec2(0.9, 0.45), 12.7, 0.002, 3.9)
               + ripple(p, vec2(-0.6, 0.8), 17.9, 0.0013, 4.8);
        vec2 off = p - duck;
        float r = length(off);
        g += off / max(r, 0.05) * (9.0 * 0.006 * cos(r * 9.0 - time * 3.0)) * exp(-r * 0.9);
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 v = normalize(cameraPosition - seen);
        if (v.y < 0.0) {
          // From under the water: overhead a window onto the hall, bent toward the vertical and
          // shaken by the ripples; round it the surface's underside, a mirror of the water.
          vec3 up = normalize(vec3(-v.x * 0.75 - g.x * 6.0, -v.y, -v.z * 0.75 - g.y * 6.0));
          float window = smoothstep(0.62, 0.78, -v.y);
          vec3 below = vec3(0.05, 0.36, 0.40) + vec3(0.25, 0.45, 0.4) * pow(1.0 - window, 3.0) * 0.4;
          vec3 above = hall(seen, up) * 1.15 + vec3(0.1, 0.16, 0.16);
          gl_FragColor = vec4(mix(below, above, window), mix(0.92, 0.75, window));
          #include <fog_fragment>
          return;
        }
        float facing = clamp(dot(n, v), 0.0, 1.0);
        float fresnel = 0.03 + 0.97 * pow(1.0 - facing, 5.0);
        vec3 bounce = reflect(-v, n);
        bounce.y = max(bounce.y, 0.02);
        vec3 shown = hall(seen, normalize(bounce));
        vec3 glints = vec3(0.0);
        float shine = 0.0;
        for (int i = 0; i < 3; i++) {
          vec3 toward = normalize(lamps[i] - seen);
          float hot = max(dot(bounce, toward), 0.0);
          float s = pow(hot, 1600.0) * 3.0 + pow(hot, 90.0) * 0.18;
          glints += tints[i] * s;
          shine += s;
        }
        vec3 body = mix(vec3(0.05, 0.5, 0.49), vec3(0.02, 0.3, 0.33), smoothstep(${f(WATER.x0)}, ${f(WATER.x1)}, seen.x));
        // Each lamp under the water at the far side lies on the surface as a broken warm streak
        // running from under it toward the eye (the target).
        float streak = 0.0;
        for (int i = 0; i < 3; i++) {
          vec2 toward = normalize(cameraPosition.xz - deep[i].xz);
          vec2 off = p - deep[i].xz;
          float along = dot(off, toward);
          float side = dot(off, vec2(-toward.y, toward.x)) + n.x * 0.5;
          // It starts where the eye's line to the lamp crosses the surface, just under the lamp as seen.
          float reach = length(cameraPosition.xz - deep[i].xz);
          float start = reach * (seen.y - deep[i].y) / max(cameraPosition.y - deep[i].y, 0.1);
          along -= start;
          float wide = 0.07 + along * 0.012;
          float broken = smoothstep(0.2, 0.8, 0.5 + 0.5 * sin(along * 9.0 + n.z * 20.0 - time * 1.5));
          streak += exp(-side * side / (wide * wide)) * smoothstep(0.0, 0.1, along) * exp(-along / 0.55) * broken;   // short, just under the lamp (the target)
        }
        vec3 color = mix(body, shown, max(fresnel, 0.12)) + glints + vec3(1.0, 0.68, 0.3) * streak * 1.1;
        float alpha = clamp(mix(0.52, 0.97, fresnel) + shine * 0.5 + streak * 0.6, 0.0, 1.0);
        gl_FragColor = vec4(color, alpha);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
  });
}

// The light off the water, thrown as a moving net onto the pool's floor and walls below the
// surface and, fainter, onto the walls and vault above it, fading away from the water.
function causticMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      water: { value: new THREE.Vector4(WATER.x0, WATER.z0, WATER.x1, WATER.z1) },
      surface: { value: SURFACE },
      bright: { value: 1 },
      lamps: { value: Array.from({ length: 6 }, () => new THREE.Vector3(0, -99, 0)) },   // the lights under the water (basin)
    },
    vertexShader: FOGGED.vertex.replace('#include <fog_pars_vertex>', '').replace('#include <fog_vertex>', ''),
    fragmentShader: `
      uniform float time;
      uniform vec4 water;
      uniform float surface;
      uniform float bright;
      uniform vec3 lamps[6];
      varying vec3 seen;

      vec2 hash2(vec2 c) { return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453); }

      // The light off the water as a closed cellular net: for a point, how far it lies from the
      // border between its two nearest drifting cells (lines) and from where three cells meet (knots).
      vec2 cells(vec2 p, float t) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        float d1 = 8.0;
        float d2 = 8.0;
        float d3 = 8.0;
        for (int y = -1; y <= 1; y++) {
          for (int x = -1; x <= 1; x++) {
            vec2 o = vec2(float(x), float(y));
            vec2 h = hash2(i + o);
            vec2 r = o + 0.5 + 0.36 * sin(t + 6.2831 * h) - f;
            float d = length(r);
            if (d < d1) { d3 = d2; d2 = d1; d1 = d; } else if (d < d2) { d3 = d2; d2 = d; } else if (d < d3) { d3 = d; }
          }
        }
        return vec2(d2 - d1, d3 - d1);
      }

      // Bright thin lines closing round irregular cells, brighter at the knots where they meet, a
      // soft glow either side; warped only a little, so the cells stay closed and never run into
      // ribbons. Two nets, the second finer and fainter, crossed over the first.
      float net(vec2 q, float t, float thin) {
        q += 0.2 * vec2(sin(q.y * 2.1 + t * 0.6), sin(q.x * 1.8 - t * 0.5)) + 0.07 * vec2(sin(q.y * 5.3 - t * 0.8), sin(q.x * 4.7 + t * 0.7));
        vec2 a = cells(q, t * 0.7);
        vec2 b = cells(q * 1.7 + 3.1, t * 0.9);
        float line = pow(1.0 - smoothstep(0.0, thin * 2.2, a.x), 2.0);   // soft-edged, as light out of focus is, never a drawn line
        float glow = 1.0 - smoothstep(0.0, thin * 4.0, a.x);
        float knot = 1.0 - smoothstep(0.0, thin * 3.0, a.y);
        float fine = 1.0 - smoothstep(0.0, thin * 0.8, b.x);
        float sway = 0.55 + 0.45 * sin(q.x * 1.3 + q.y * 0.9 + t * 0.4) * sin(q.y * 1.1 - q.x * 0.7 - t * 0.3);   // brighter and fainter along the lines, as the surface focuses it
        return (line * 0.55 + glow * 0.26 + knot * line * 1.0) * sway * sway * 1.15 + fine * 0.1;
      }

      void main() {
        bool under = seen.y < surface - 0.02;
        // The net laid in the plane of the surface it falls on: the floor and vault in x and z,
        // the walls along them and up, so on a wall it is a net too, never stretched into streaks.
        vec3 facing = abs(normalize(cross(dFdx(seen), dFdy(seen))));
        vec2 plane = facing.y > 0.7 ? seen.xz : facing.x > facing.z ? seen.zy : seen.xy;
        vec2 q = plane * (under ? 2.9 : 0.9);
        float lit = under ? net(q, time, 0.09) : 0.0;   // under the water cells about three or four tiles across (the target)
        if (!under) {
          // On the vault the same net blurred and wider: soft broad bands, uneven, brightest in the
          // middle round the crown's bloom and fading toward the walls (the target).
          vec2 w = vec2(plane.x * 0.6, plane.y * 1.35) + 0.5 * vec2(sin(plane.y * 0.9 + time * 0.3), sin(plane.x * 0.8 - time * 0.25));   // drawn out along the vault into wavy bands
          vec2 c = cells(w, time * 0.5);
          float band = 1.0 - smoothstep(0.0, 0.42, c.x);
          float uneven = 0.35 + 0.65 * smoothstep(0.2, 0.9, (0.5 + 0.5 * sin(w.x * 2.3 + w.y * 1.4 + time * 0.2)) * (0.5 + 0.5 * sin(w.y * 1.9 - w.x * 1.1)) * 1.6);   // the bands come and go, never a closed even net
          float middle = exp(-pow((seen.x - ${CX.toFixed(3)}) / ${(0.42 * (X1 - X0)).toFixed(3)}, 2.0)) * (0.3 + 0.7 * smoothstep(${SPRING.toFixed(3)}, ${TOP.toFixed(3)}, seen.y));
          lit = band * band * 0.9 * uneven * (0.25 + 1.9 * middle);
        }
        vec2 mid = (water.xy + water.zw) * 0.5;
        vec2 span = (water.zw - water.xy) * 0.5;
        float away = length(max(abs(seen.xz - mid) - span, 0.0));
        float strength = under ? 0.85 : 0.2 * exp(-away * 0.3) * smoothstep(surface + 0.4, surface + 2.5, seen.y) * (0.15 + 0.85 * smoothstep(${(SPRING - 0.3).toFixed(3)}, ${(SPRING + 0.4).toFixed(3)}, seen.y));   // on the vault, barely on the tiled walls (the target)
        // On the tiled walls the net itself, finer, thrown up off the water: strongest low down and
        // nearest the pool, gone by the cornice.
        if (!under) {
          float onWall = 1.0 - smoothstep(${(SPRING - 0.5).toFixed(3)}, ${SPRING.toFixed(3)}, seen.y);
          if (onWall > 0.0) lit = lit * strength + onWall * net(plane * vec2(1.25, 1.7), time * 0.7, 0.13) * 0.3 * exp(-away * 0.16) * exp(-(seen.y - surface) * 0.42);
          else lit *= strength;
          strength = 1.0;
        }
        // Brightest round the lights under the water, and the tiles there lit by them.
        float pool = 0.0;
        if (under) for (int i = 0; i < 6; i++) { vec3 d = seen - lamps[i]; float close = exp(-dot(d, d) / 1.3); strength *= 1.0 + 0.7 * close; pool += close; }
        // Warmer where the pilasters' lamps are: near a long wall, at a pilaster.
        float wall = exp(-pow(min(seen.z - ${Z0.toFixed(3)}, ${Z1.toFixed(3)} - seen.z) / 2.2, 2.0));
        float post = 1.0 - smoothstep(0.4, 1.4, abs(mod(seen.x - ${(RIBS[0] - (RIBS[1] - RIBS[0]) / 2).toFixed(3)}, ${(RIBS[1] - RIBS[0]).toFixed(3)}) - ${((RIBS[1] - RIBS[0]) / 2).toFixed(3)}));
        vec3 tone = mix(under ? vec3(0.62, 0.92, 1.0) : vec3(0.68, 0.95, 0.95), vec3(1.0, 0.82, 0.55), under ? 0.0 : 0.75 * wall * post);
        gl_FragColor = vec4((tone * lit * strength + vec3(0.55, 0.62, 0.36) * pool * 0.45) * bright, 1.0);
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

// Walls, deck, vault, ribs, the glass along the crown and the thermal windows.
function hall(room, pile, glare, m) {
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
  for (const side of [-1, 1]) pile.put(m.stone, CUBE, [ARCH[0] + side * (PASS.half + 0.12), LEVEL + PASS.spring / 2, Z1 - 0.05], [0, 0, 0], [0.24, PASS.spring, 0.1]);
  pile.put(m.stone, new THREE.TorusGeometry(PASS.half + 0.12, 0.12, 4, 18, Math.PI), [ARCH[0], LEVEL + PASS.spring, Z1 - 0.05]);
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
  // The coping's rounded nose along its deck side, lit along its top.
  for (const [a, b] of [[[WATER.x0 - LIP, WATER.z1 + LIP], [WATER.x1 + LIP, WATER.z1 + LIP]], [[WATER.x1 + LIP, WATER.z0 - LIP], [WATER.x0 - LIP, WATER.z0 - LIP]], [[WATER.x0 - LIP, WATER.z0 - LIP], [WATER.x0 - LIP, WATER.z1 + LIP]], [[WATER.x1 + LIP, WATER.z1 + LIP], [WATER.x1 + LIP, WATER.z0 - LIP]]]) {
    strut(pile, m.nose, [a[0], LEVEL + 0.026, a[1]], [b[0], LEVEL + 0.026, b[1]], 0.024, 0.024, POST);
  }
  for (const [a, b] of [[[WATER.x0, WATER.z1], [WATER.x1, WATER.z1]], [[WATER.x1, WATER.z0], [WATER.x0, WATER.z0]], [[WATER.x0, WATER.z0], [WATER.x0, WATER.z1]], [[WATER.x1, WATER.z1], [WATER.x1, WATER.z0]]]) {
    strut(pile, m.stone, [a[0], LEVEL - 0.01, a[1]], [b[0], LEVEL - 0.01, b[1]], 0.05, 0.05, POST);
  }
  // Bands of tile round the walls: green at the foot, the roundel frieze at the dado, green
  // again under the vault.
  for (const run of [north, south, east, west]) {
    const t = [run.n[1], -run.n[0]];
    const turn = [0, Math.atan2(run.n[0], run.n[1]), 0];
    const pieces = run === north ? [[0, arch[0] - PASS.half - 0.25], [arch[0] + PASS.half + 0.25, run.length]] : [[0, run.length]];
    for (const [a, b] of pieces) {
      const mid = (a + b) / 2;
      const at = (off, y) => [run.at[0] + t[0] * mid + run.n[0] * off, y, run.at[1] + t[1] * mid + run.n[1] * off];
      pile.put(m.green, RAIL, at(0.02, LEVEL + 0.1), turn, [b - a, 0.2, 0.04]);
      const frieze = new THREE.PlaneGeometry(b - a, 0.28);
      const uv = frieze.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * ((b - a) / 0.28) / 8);
      pile.put(m.frieze, frieze, at(0.012, LEVEL + 1.35), turn);
      // A wainscot of sea-green glazed bricks from the skirting to the frieze, gilt mouldings over
      // the skirting and along both edges of the frieze, and another under the cornice.
      const dado = new THREE.PlaneGeometry(b - a, 1.01);
      const over = dado.attributes.uv;
      for (let i = 0; i < over.count; i += 1) over.setX(i, over.getX(i) * (b - a));
      pile.put(m.dado, dado, at(0.006, LEVEL + 0.705), turn);
      for (const [y, high, deep] of [[0.212, 0.024, 0.055], [1.2, 0.03, 0.05], [1.5, 0.03, 0.05], [SPRING - LEVEL - CORNICE_BAND - 0.012, 0.024, 0.07]]) pile.put(m.polished, RAIL, at(deep / 2, LEVEL + y), turn, [b - a, high, deep]);
      pile.put(m.cornice, RAIL, at(0.03, SPRING - CORNICE_BAND / 2), turn, [b - a, CORNICE_BAND, 0.06]);   // a thin dark line over the capitals (the target)
    }
  }
  // Blind arches along the walls, one to a bay and four to an end: peacock mosaic over a stone sill,
  // in a gilt moulding.
  const niche = (at, turn) => {
    const panel = new THREE.Shape();
    panel.moveTo(-NICHE.half, 0);
    panel.lineTo(NICHE.half, 0);
    panel.lineTo(NICHE.half, NICHE.spring);
    panel.absarc(0, NICHE.spring, NICHE.half, 0, Math.PI, false);
    panel.closePath();
    pile.put(m.scales, metres(new THREE.ShapeGeometry(panel, 8), 1.2), at(0, NICHE.sill, 0.03), turn);
    pile.put(m.polished, archMoulding(0, 0.11, 0.075), at(0, NICHE.sill, 0.01), turn);
    pile.put(m.pilaster, SLAB, at(0, NICHE.sill - 0.03, 0.07), turn, [NICHE.half * 2 + 0.36, 0.07, 0.14]);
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
    const points = [];
    for (let k = 0; k <= 16; k += 1) {
      const z = Z0 + ((Z1 - Z0) * k) / 16;
      points.push(new THREE.Vector3(x, vault(z) - 0.06, z));
    }
    pile.put(m.polished, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, 0.07, 5, false), [0, 0, 0]);   // the ribs polished gold (the target)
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
      // Fluted down its face, a gilt collar at the head and the foot of the flutes, and on it an opal
      // globe in a brass cup.
      for (const y of [LEVEL + 0.3, SPRING - 0.3]) pile.put(m.polished, SLAB, [x, y, z + n * 0.105], turn, [0.4, 0.05, 0.21]);
      pile.put(m.polished, new THREE.CylinderGeometry(0.1, 0.03, 0.1, 7, 1, true), [x, LEVEL + GLOBE.high - 0.12, z + n * GLOBE.out]);
      pile.put(m.polished, ARM, [x, LEVEL + GLOBE.high - 0.15, z + n * (GLOBE.out / 2 + 0.06)], [0, 0, 0], [0.035, 0.035, GLOBE.out - 0.1]);
      const globe = new THREE.Sprite(m.opal);        // a ball looks the same from everywhere, so it is drawn round toward the eye
      globe.scale.setScalar(GLOBE.r * 2);
      globe.position.set(x, LEVEL + GLOBE.high, z + n * GLOBE.out);
      room.add(globe);
      // A cream pilaster 36 cm wide, its capital and its base each moulded in two steps (the target).
      pile.put(m.fluted, SHAFT, [x, (LEVEL + SPRING) / 2, z + n * 0.08], turn, [0.36, SPRING - LEVEL, 0.16]);
      for (const [y, w, d] of [[SPRING - 0.035, 0.52, 0.27], [SPRING - 0.1, 0.44, 0.22], [LEVEL + 0.05, 0.52, 0.27], [LEVEL + 0.16, 0.44, 0.22]]) {
        const tall = y > SPRING - 0.05 || y < LEVEL + 0.06 ? 0.07 : 0.06;
        pile.put(m.pilaster, y < SPRING - 1 ? FOOT : HEAD, [x, y, z + n * d / 2], turn, [w, y < LEVEL + 0.1 ? 0.1 : y < LEVEL + 0.2 ? 0.12 : tall, d]);
      }
    }
  }
  // The glass along the crown, with the sky beyond it.
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(RIBS[RIBS.length - 1] - RIBS[0], SKY * 2).rotateX(Math.PI / 2), basic('#FFFFFF', { fog: false }));
  sky.material.map = canvasTex(2048, 400, drawStars(5, 9));
  sky.position.set(CX, TOP - 0.1, CZ);
  room.add(sky);
  for (const z of [CZ - SKY, CZ + SKY]) pile.put(m.brass, CUBE, [CX, TOP - 0.13, z], [0, 0, 0], [RIBS[RIBS.length - 1] - RIBS[0], 0.08, 0.1]);
  for (let x = RIBS[0] + 0.6; x < RIBS[RIBS.length - 1]; x += 0.6) pile.put(m.brass, HUNG, [x, TOP - 0.12, CZ], [0, 0, 0], [0.025, 0.03, SKY * 2]);
  // The thermal windows: stars beyond, brass glazing bars in a fan.
  for (const run of [east, west]) {
    const t = [run.n[1], -run.n[0]];
    const turn = [0, Math.atan2(run.n[0], run.n[1]), 0];
    const mid = run.length / 2;
    const spot = (u, y, off) => [run.at[0] + t[0] * u + run.n[0] * off, y, run.at[1] + t[1] * u + run.n[1] * off];
    const top = vault(CZ) - FAN.inset;
    const view = new THREE.Mesh(new THREE.PlaneGeometry(FAN.half * 2 + 0.4, top - FAN.sill + 0.4), basic('#FFFFFF', { fog: false }));
    view.material.map = canvasTex(1024, 256, drawStars(run === east ? 8 : 13, 4));
    view.position.set(...spot(mid, (top + FAN.sill) / 2, -0.4));
    view.rotation.y = turn[1];
    room.add(view);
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
}

// The pool itself: tiled sides and a floor that slopes to the deep end, the lines along it, the
// Gallifreyan seal laid in its floor, and lamps set in its long sides under the water, the outer
// ones just past where the ladders stand.
function basin(room, pile, glare, m) {
  const { x0, x1, z0, z1 } = WATER;
  const top = LEVEL;
  const sides = [
    face([x0, floorAt(x0), z1], [x0, floorAt(x0), z0], [x0, top, z0], [x0, top, z1], 0.5),
    face([x1, floorAt(x1), z0], [x1, floorAt(x1), z1], [x1, top, z1], [x1, top, z0], 0.5),
    face([x1, floorAt(x1), z1], [x0, floorAt(x0), z1], [x0, top, z1], [x1, top, z1], 0.5),
    face([x0, floorAt(x0), z0], [x1, floorAt(x1), z0], [x1, top, z0], [x0, top, z0], 0.5),
    face([x0, floorAt(x0), z0], [x0, floorAt(x0), z1], [x1, floorAt(x1), z1], [x1, floorAt(x1), z0], 0.5),
  ];
  for (const side of sides) {
    glare.put(m.caustic, side.clone(), [0, 0, 0]);
    pile.put(m.pooltile, side, [0, 0, 0]);
  }
  const fall = Math.atan2(SHALLOW - DEEPEST, x1 - x0);
  for (const z of [-2.8, 2.8].map((k) => POOL.water.at[1] + k)) {
    pile.put(m.lane, CUBE, [(x0 + x1) / 2, (SHALLOW + DEEPEST) / 2 + 0.005, z], [0, 0, -fall], [x1 - x0 - 2.0, 0.01, 0.22]);
    pile.put(m.lane, CUBE, [x0 + 1.0, floorAt(x0 + 1.0) + 0.005, z], [0, 0, -fall], [0.22, 0.01, 0.8]);
    pile.put(m.lane, CUBE, [x1 - 1.0, floorAt(x1 - 1.0) + 0.005, z], [0, 0, -fall], [0.22, 0.01, 0.8]);
  }
  const seal = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1024, drawFloorSeal), transparent: true, roughness: 0.4, depthWrite: false }));
  seal.position.set(POOL.water.at[0], floorAt(POOL.water.at[0]) + 0.012, POOL.water.at[1]);
  seal.rotation.z = -fall;
  room.add(seal);
  let lit = 0;
  for (const x of [LADDERS[0] + 0.1, (x0 + x1) / 2, LADDERS[1] - 0.1]) {
    for (const [z, n] of [[z1, -1], [z0, 1]]) {
      pile.put(m.underlamp, new THREE.CylinderGeometry(0.12, 0.12, 0.02, 16).rotateX(Math.PI / 2), [x, SURFACE - 0.55, z + n * 0.01]);
      m.caustic.uniforms.lamps.value[lit++].set(x, SURFACE - 0.55, z);
      pile.put(m.halo, new THREE.PlaneGeometry(1.1, 1.1).rotateY(n > 0 ? 0 : Math.PI), [x, SURFACE - 0.55, z + n * 0.025]);   // a small warm halo round each lamp (the target)
      if (!plain) pile.put(m.under, new THREE.PlaneGeometry(0.36, 0.55).rotateY(n > 0 ? 0 : Math.PI), [x, SURFACE - 0.55 - 0.36, z + n * 0.03]);   // its short warm reflection below it
      pile.put(m.brass, new THREE.TorusGeometry(0.17, 0.025, 4, 16), [x, SURFACE - 0.55, z + n * 0.012]);
    }
  }
}

// Brass ladders down into the water from the north side, each a pair of rails arching over the
// lip and three treads under the water.
function ladders(pile, m) {
  const gold = m.polished;
  for (const x of LADDERS) {
    for (const side of [-1, 1]) {
      const px = x + side * 0.26;
      // Up from its flange on the deck, round in one smooth arch over the coping, and down into the water.
      const arch = [[px, LEVEL, WATER.z1 + 0.42], [px, LEVEL + 0.5, WATER.z1 + 0.42]];
      for (let k = 1; k < 8; k += 1) {
        const a = (k / 8) * Math.PI;
        arch.push([px, LEVEL + 0.58 + Math.sin(a) * 0.3, WATER.z1 + 0.13 + Math.cos(a) * 0.29]);
      }
      arch.push([px, LEVEL + 0.5, WATER.z1 - 0.16], [px, LEVEL - 0.1, WATER.z1 - 0.16], [px, SURFACE - 1.0, WATER.z1 - 0.16]);
      const curve = new THREE.CatmullRomCurve3(arch.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
      pile.put(gold, new THREE.TubeGeometry(curve, 40, 0.027, 10, false), [0, 0, 0]);
      pile.put(gold, new THREE.CylinderGeometry(0.05, 0.055, 0.02, 12), [px, LEVEL + 0.01, WATER.z1 + 0.42]);   // its flange on the deck
    }
    for (const y of [SURFACE - 0.3, SURFACE - 0.6, SURFACE - 0.9]) pile.put(gold, CUBE, [x, y, WATER.z1 - 0.16], [0, 0, 0], [0.5, 0.03, 0.12]);
  }
}

// Steps down into the shallow end in the north-west corner: five tiled treads with a blue line
// along each nose, under the water, and a brass handrail down their open side.
function steps(pile, glare, m) {
  const [x0, x1] = BATH.steps.x;
  const start = WATER.z1;
  const tread = (start - BATH.steps.z[1]) / 5;
  // The treads come down to the floor at their open side, where it lies lowest under them, so the
  // foot of the stair is no taller than a step.
  const foot = floorAt(x1);
  const rise = (LEVEL - foot) / 6;
  for (let k = 1; k <= 5; k += 1) {
    const top = LEVEL - rise * k;
    const z = start - tread * (k - 0.5);
    const bottom = foot - 0.2;
    const block = new THREE.BoxGeometry(x1 - x0, top - bottom, tread).translate((x0 + x1) / 2, (top + bottom) / 2, z);
    glare.put(m.caustic, block.clone(), [0, 0, 0]);
    pile.put(m.pooltile, block, [0, 0, 0]);
    pile.put(m.lane, CUBE, [(x0 + x1) / 2, top + 0.003, z + tread / 2 - 0.05], [0, 0, 0], [x1 - x0, 0.008, 0.08]);
  }
  const x = x1 + 0.05;
  const rail = [[x, LEVEL, BATH.steps.z[0] + 0.15], [x, LEVEL + 0.9, BATH.steps.z[0] - 0.05], [x, LEVEL + 0.9 - rise, start - tread * 0.5], [x, floorAt(x) + 0.95, BATH.steps.z[1] + tread * 0.5], [x, floorAt(x) + 0.95, BATH.steps.z[1] - 0.1], [x, floorAt(x), BATH.steps.z[1] - 0.15]];
  const curve = new THREE.CatmullRomCurve3(rail.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.1);
  pile.put(m.polished, new THREE.TubeGeometry(curve, 24, 0.024, 8, false), [0, 0, 0]);
}

// The springboard at the deep end: a wooden board on a pedestal and a roller, overhanging the
// water, and a step up onto its back end. It bows under the owner, the more the further out they
// stand, and bounces when clicked.
function springboard(room, pile, m) {
  const base = [WATER.x1 + 2.3, POOL.water.at[1]];
  const y = BOARD.top - 0.04;
  const plinth = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2 * 1.25, 1, 4, 1).rotateY(Math.PI / 4);
  pile.put(m.stone, plinth, [base[0], LEVEL + 0.25, base[1]], [0, 0, 0], [0.5, 0.5, 0.72]);
  pile.put(m.brass, CUBE, [base[0], LEVEL + 0.51, base[1]], [0, 0, 0], [0.56, 0.03, 0.76]);
  for (const side of [-1, 1]) pile.put(m.green, CUBE, [base[0] - 1.1, LEVEL + 0.22, base[1] + side * 0.27], [0, 0, side * 0.12], [0.06, 0.46, 0.06]);
  pile.put(m.green, CUBE, [base[0] - 1.1, LEVEL + 0.02, base[1]], [0, 0, 0], [0.4, 0.04, 0.62]);
  pile.put(m.brass, POST.clone().rotateX(Math.PI / 2), [base[0] - 1.1, LEVEL + 0.47, base[1]], [0, 0, 0], [0.06, 0.06, 0.62]);
  // The handrails' posts stand forward of the step up, so it is climbed clear of them.
  for (const side of [-1, 1]) strut(pile, m.polished, [base[0] - 0.6, LEVEL, base[1] + side * 0.45], [base[0] - 0.6, LEVEL + 1.0, base[1] + side * 0.32], 0.03, 0.03, POST);
  for (const side of [-1, 1]) strut(pile, m.polished, [base[0] - 0.6, LEVEL + 1.0, base[1] + side * 0.32], [base[0] - 1.8, LEVEL + 0.95, base[1] + side * 0.3], 0.03, 0.03, POST);
  pile.put(m.stone, CUBE, [MOUNT.at[0], LEVEL + 0.14, MOUNT.at[1]], [0, 0, 0], [MOUNT.half[0] * 2, 0.28, MOUNT.half[1] * 2]);
  pile.put(m.mat, CUBE, [MOUNT.at[0], LEVEL + 0.283, MOUNT.at[1]], [0, 0, 0], [MOUNT.half[0] * 2 - 0.06, 0.006, MOUNT.half[1] * 2 - 0.06]);
  const board = new THREE.Group();
  board.name = 'tardis-pool-board';
  board.position.set(BOARD.back, y, base[1]);
  room.add(board);
  const plank = heap(board);
  plank.put(m.board, CUBE, [-1.7, 0, 0], [0, 0, 0], [3.4, 0.07, 0.52]);
  plank.put(m.mat, CUBE, [-1.95, 0.037, 0], [0, 0, 0], [2.6, 0.005, 0.46]);
  plank.put(m.brass, CUBE, [-3.38, 0, 0], [0, 0, 0], [0.04, 0.08, 0.54]);
  plank.done();
  return board;
}

// Along the walls: a bench under the mosaic with towels on it, a palm in each corner, a life ring
// and a clock on the west wall, and a name over the arch back to the library.
function fittings(room, pile, m, stands) {
  const seal = new THREE.Mesh(new THREE.CircleGeometry(1.2, 48), new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1024, drawSeal), roughness: 0.35, metalness: 0.1, emissive: '#FFFFFF', emissiveIntensity: 0.4 }));
  seal.material.emissiveMap = seal.material.map;
  seal.position.set(CX, LEVEL + 2.2, Z0 + 0.075);     // proud of the frieze's mouldings
  room.add(seal);
  // Its frame: a gilt ring, and inside it a stud at every twelfth of the turn.
  pile.put(m.polished, new THREE.TorusGeometry(1.2, 0.07, 4, 40), [CX, LEVEL + 2.2, Z0 + 0.08]);
  for (let k = 0; k < 12; k += 1) pile.put(m.gilt, new THREE.OctahedronGeometry(0.05), [CX + Math.cos((k / 12) * TAU) * 1.115, LEVEL + 2.2 + Math.sin((k / 12) * TAU) * 1.115, Z0 + 0.075]);
  // The bench, slatted, on iron legs: the room's own at the lowest graphics level, above it a
  // stand-in for the modelled bench (furnish()).
  const seat = stands.bench?.pile ?? pile;
  const bench = [CX, Z0 + 0.3];
  for (let k = 0; k < 4; k += 1) seat.put(m.board, CUBE, [bench[0], LEVEL + 0.45, bench[1] - 0.12 + k * 0.09], [0, 0, 0], [3.2, 0.035, 0.07]);
  for (let k = 0; k < 2; k += 1) seat.put(m.board, CUBE, [bench[0], LEVEL + 0.65 + k * 0.14, Z0 + 0.09], [-0.12, 0, 0], [3.2, 0.09, 0.03]);
  for (const dx of [-1.4, 0, 1.4]) {
    seat.put(m.iron, CUBE, [bench[0] + dx, LEVEL + 0.22, bench[1]], [0, 0, 0], [0.05, 0.44, 0.34]);
    seat.put(m.iron, CUBE, [bench[0] + dx, LEVEL + 0.65, Z0 + 0.07], [0, 0, 0], [0.05, 0.5, 0.04]);
  }
  for (const [dx, count] of [[-1.15, 3], [1.2, 2]]) {
    for (let k = 0; k < count; k += 1) {
      seat.put(k % 2 ? m.towelBlue : m.towel, CUBE, [bench[0] + dx + k * 0.02, LEVEL + 0.5 + k * 0.07, bench[1] + 0.02], [0, 0.05 * k, 0], [0.45, 0.07, 0.32]);
    }
  }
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
  // A life ring, red and white, on the west wall.
  for (let k = 0; k < 4; k += 1) pile.put(k % 2 ? m.towel : m.red, new THREE.TorusGeometry(0.32, 0.075, 5, 5, Math.PI / 2).rotateZ((k * Math.PI) / 2).rotateY(Math.PI / 2), [X0 + 0.08, LEVEL + 1.75, Z1 - 3.0]);
  pile.put(m.iron, CUBE, [X0 + 0.04, LEVEL + 2.1, Z1 - 3.0], [0, 0, 0], [0.06, 0.06, 0.1]);
  // The clock on the west wall, under the window.
  const clock = new THREE.Group();
  clock.position.set(X0 + 0.06, LEVEL + 2.95, CZ);
  clock.rotation.y = Math.PI / 2;
  room.add(clock);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.34, 32), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, drawClock), roughness: 0.5 }));
  clock.add(dial);
  const rimmed = heap(clock);
  rimmed.put(m.brass, new THREE.TorusGeometry(0.35, 0.03, 3, 24), [0, 0, 0.01]);
  rimmed.done();
  const hand = (length, wide, material) => {
    const pivot = new THREE.Group();
    pivot.position.z = 0.02;
    clock.add(pivot);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(wide, length, 0.006).translate(0, length * 0.4, 0), material);
    pivot.add(bar);
    return pivot;
  };
  const hands = { hour: hand(0.2, 0.025, m.iron), minute: hand(0.28, 0.016, m.iron), second: hand(0.3, 0.006, m.red) };
  // The way back, named over the arch.
  sign(room, 1.3, 0.26, plate('LIBRARY'), { x: ARCH[0], y: LEVEL + PASS.spring + PASS.half + 0.38, z: Z1 - 0.03, ry: Math.PI, ppm: 300 });
  return hands;
}

///////////////
// Building it
///////////////

export function build({ scene, zones, mats }) {
  const room = zones.pool;
  const m = {
    ...mats,
    tile: new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1024, glazed(8, 8, ['#F2E8D2', '#EADDC2', '#F6EFDE', '#E2D2B4', '#EFE2C8', '#DCC8A6'], '#8E7A5C', 3)), roughness: 0.3, side: THREE.DoubleSide }),
    pooltile: new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, tiles(5, ['#5EBCB6', '#68C2BC', '#56B4AE', '#72C8C2'], '#2E7E78', 9)), roughness: 0.3, emissive: '#0A4A44', emissiveIntensity: 0.5 }),   // turquoise
    dado: new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1024, glazed(5, 10, ['#1F7A78', '#1A6A6C', '#268884', '#175C62', '#2C948C'], '#0C2C30', 47, true)), roughness: 0.16 }),
    scales: new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1024, drawScales), roughness: 0.2, metalness: 0.1 }),
    gilt: std('#C89A4A', { rough: 0.3, metal: 0.5, emissive: '#4A3410', ei: 1 }),   // the vault's bars: gold that holds its colour where no lamp reaches
    opal: new THREE.SpriteMaterial({ map: canvasTex(128, 128, drawGlobe), alphaTest: 0.5, fog: false }),   // the pilasters' globes
    deck: new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, drawDeck), roughness: 0.5 }),
    frieze: new THREE.MeshStandardMaterial({ map: canvasTex(1024, 128, drawFrieze), roughness: 0.3 }),
    stone: std('#E2D8C2', { rough: 0.5 }),
    pilaster: std('#ECEAE6', { rough: 0.6, emissive: '#4C463C', ei: 1 }),   // pale cream stone, lit by the lamp on it (the target)
    fluted: new THREE.MeshStandardMaterial({ map: canvasTex(128, 1024, drawShaft(false)), roughness: 0.28 }),   // polished marble, fluted
    nose: std('#E8D8BC', { rough: 0.2, emissive: '#3A3020', ei: 1 }),
    coping: new THREE.MeshStandardMaterial({ map: canvasTex(256, 128, drawCoping), roughness: 0.12, metalness: 0.05 }),
    mosaic: new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, tiles(2, ['#2F8C8A', '#2A7E80', '#38989A'], '#16383C', 41)), roughness: 0.12, emissive: '#1C4A4A', emissiveIntensity: 1 }),   // glazed teal, two tiles to each of the deck's quarter metres
    plaster: new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1024, drawCoffers), roughness: 0.45 }),   // glazed coffers
    reveal: std('#E2D8C2', { rough: 0.5, side: THREE.DoubleSide }),
    green: std('#1E5A50', { rough: 0.3, emissive: '#10403A', ei: 1 }),
    cornice: std('#365A4C', { rough: 0.5, emissive: '#1C4A42', ei: 1 }),   // the cornice's dull dark green-grey, dark but not black under the vault (the target)
    lane: std('#14306A', { rough: 0.4 }),
    underlamp: lens(),    // warm yellow, drawn after the water so its green does not cool it (the target)
    halo: new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, drawHalo), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    board: std('#8A5A2E', { rough: 0.35, emissive: '#2E1C0C', ei: 1 }),
    mat: std('#2F8486', { rough: 0.8, emissive: '#164446', ei: 1 }),   // teal, as the wainscot is
    towel: std('#F4F0E6', { rough: 1 }),
    towelBlue: std('#3A6AA0', { rough: 1 }),
    red: std('#C02A1E', { rough: 0.6 }),
    soil: std('#2A1A10', { rough: 1 }),
    trunk: std('#5A4028', { rough: 1 }),
    caustic: causticMaterial(),
    frond: new THREE.MeshStandardMaterial({ map: canvasTex(256, 512, drawFrond), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7, emissive: '#4E6428', emissiveIntensity: 0.6 }),
    // The ladders' and the handrail's polished brass: bright gold, a hard highlight along each tube (the target).
    polished: std('#B88E44', { rough: 0.18, metal: 0.65, flat: false, emissive: '#2A200A', ei: 1 }),
    under: underStreak(),
  };
  // Polished: the brass gives back a bright gold reflection toward its edges and a hard highlight
  // down its middle where it faces the eye, as a mirror-bright tube does (the target).
  if (!plain) {
    m.polished.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));\n  totalEmissiveRadiance += vec3(0.95, 0.72, 0.34) * (0.3 * pow(1.0 - facing, 2.0) + 0.6 * pow(facing, 30.0));');
    };
    m.polished.customProgramCacheKey = () => 'tardis-pool-polished';
  }
  for (const [material, per] of [[m.tile, 1], [m.pooltile, 1], [m.deck, 1], [m.frieze, 1], [m.coping, 1], [m.mosaic, 1], [m.dado, 1], [m.scales, 1], [m.plaster, 0.5]]) {
    material.map.wrapS = THREE.RepeatWrapping;
    material.map.wrapT = THREE.RepeatWrapping;
    material.map.repeat.set(per, per);
    material.map.anisotropy = 8;                    // the grout holds at a grazing angle, no checkerboard
  }
  // Wet: the deck round the water glossy and splashed, mirroring the hall's lamps, grime in its
  // grout and dry patches duller; the tiled walls and the stone a little grimed, the plaster vault
  // stained. Worn, the room's shade takes them all.
  m.deck.roughness = 0.14;
  m.coping.color.set('#CFE0F4');                   // the coping's stone as the deck's: cream, not orange, under the warm lamps (the target)
  m.coping.emissiveMap = m.coping.map;             // the coping's own stone as low light, so it stays cream beside the water
  m.coping.emissive.set('#E8F2FF');
  m.coping.emissiveIntensity = 0.16;
  m.deck.color.set('#D6DEEA');                     // pale cream stone (its warmth is the tiles' own)
  metal(m.deck, { scale: 1.4, grime: 0.2, chips: 0, relief: 0, spread: 0.35, dirt: '#8A806E', mirror: 0.0, room: 'room' });   // pale cream tile, wet
  m.tile.roughness = 0.22;
  m.tile.color.set('#F4F2EE');                     // cream under the warm lamps (the target)
  // The walls' and the vault's own colours given back as a little light, so neither goes brown or black.
  for (const [material, own] of [[m.tile, 0.2], [m.dado, 0.4], [m.fluted, 0.3], [m.frieze, 0.3], [m.scales, 0.6], [m.plaster, 0.5], [m.deck, 0.2]]) {
    material.emissive.set('#FFFFFF');
    material.emissiveMap = material.map;
    material.emissiveIntensity = own;
  }
  m.tile.roughness = 0.14;
  m.tile.normalMap = tileRelief(8, 512, 53, 2.2);  // each tile catches the lamps its own way
  if (!plain) {
    for (const [material, map, strength] of [[m.fluted, canvasTex(128, 1024, drawShaft(true)), 1.5], [m.frieze, m.frieze.map, 1.2]]) {
      const normal = map.image?.getContext ? relief(map.image, { strength, wrap: true }) : null;
      if (normal) normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
      material.normalMap = normal;
    }
  }
  m.frieze.roughness = 0.14;
  metal(m.tile, { scale: 1.6, grime: 0.2, chips: 0, relief: 0.08, spread: 0.12, dirt: '#7A6648', mirror: 0.45, room: 'room' });
  const heads = POSTS.map(({ x, z, n }) => new THREE.Vector3(x, SPRING + 0.005, z + n * 0.2));
  glaze(m.tile, heads);
  wetStone(m.coping, heads);
  metal(m.stone, { scale: 2, grime: 0.5, chips: 0.01, relief: 0.2, bare: '#F0E8D8', dirt: '#5A4A30' });
  metal(m.plaster, { scale: 0.8, grime: 0.3, chips: 0, relief: 0.2, dirt: '#4A3E2A' });
  const pile = heap(room);
  const glare = heap(room);
  hall(room, pile, glare, m);
  basin(room, pile, glare, m);
  ladders(pile, m);
  steps(pile, glare, m);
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
  const stands = { palms: standIn('palms'), bench: standIn('bench') };
  const hands = fittings(room, pile, m, stands);
  pile.done();
  glare.done();
  room.children.find((child) => child.material === m.caustic).renderOrder = 1;
  // The lamps' glow in the water drawn after the water, so it shows through it (as the target has it).
  for (const child of room.children) if (child.material === m.halo || child.material === m.underlamp || child.material === m.under) child.renderOrder = 3;
  // A pool of warm light on the tiles at the head of each pilaster, as a lamp over each would throw
  // (the target): drawn over the tiles by multiplying what is there, so they keep their grime.
  // A small lamp at each pilaster's capital (plain geometry, at every level).
  // A brass cup on each capital with a warm bulb in it (plain geometry, at every level), and over
  // it the glow of its light (above the lowest level).
  // The lamp hides in the capital's top where the rib lands: a warm lit strip along the capital
  // (plain geometry, at every level) and the glow of it (above the lowest level).
  const lampAt = (x, z, n) => [x, SPRING + 0.005, z + n * 0.2];
  const bulbs = POSTS.map(({ x, z, n }) => new THREE.BoxGeometry(0.5, CAPITAL_TOP, 0.14).translate(x, SPRING - CAPITAL_TOP / 2 + 0.002, z + n * 0.206));   // the capital's lit top, its face just proud of the capital's (the target)
  room.add(new THREE.Mesh(mergeGeometries(bulbs), basic('#F2D4A0')));
  if (!plain) for (const { x, z, n } of POSTS) glow(room, '#FFD49A', 0.5, x, SPRING + 0.06, z + n * 0.3, 0.45);   // a pale warm bloom, not orange (the target)
  // The globes' own bright bloom, close round each.
  m.opal.toneMapped = false;
  if (!plain) for (const { x, z, n } of POSTS) if (!(n > 0 && x === RIBS[3])) glow(room, '#FFC878', 1.1, x, LEVEL + GLOBE.high, z + n * (GLOBE.out + 0.02), 0.5);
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
  const high = new THREE.PointLight('#FFE2B8', 1.9, 20, 1.2);   // warm gold at the crown (the target)
  high.position.set(CX, TOP - 0.9, POOL.water.at[1]);
  room.add(high);
  const under = new THREE.PointLight('#5FE0FF', 3.0, 11, 1);
  under.position.set(POOL.water.at[0], SURFACE - 0.7, POOL.water.at[1]);
  room.add(under);
  const warm = new THREE.PointLight('#FFC890', 2.6, 11, 1.2);
  warm.position.set(ARCH[0], LEVEL + 2.4, Z1 - 1.6);
  room.add(warm);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(WATER.x1 - WATER.x0, WATER.z1 - WATER.z0).rotateX(-Math.PI / 2), waterMaterial([high, warm, { position: new THREE.Vector3(CX, TOP - 0.2, CZ), color: '#9AB0FF' }]));
  water.position.set(POOL.water.at[0], SURFACE, POOL.water.at[1]);
  water.renderOrder = 2;
  room.add(water);
  for (const x of [WATER.x0 - 0.6, WATER.x1 + 0.6]) glow(room, '#BFF4FF', 2.2, x, SURFACE - 0.5, POOL.water.at[1], 0.18);
  if (!plain) glow(room, '#FFCC70', 6.0, CX - 0.4, TOP - 0.5, CZ, 0.45);   // the golden bloom at the crown
  // Round the eye when it is under the water: the hall seen through it, tinted.
  const tint = new THREE.MeshBasicMaterial({ color: '#7FD0C8', blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide, fog: false, toneMapped: false });
  const wet = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), tint);
  wet.renderOrder = 10;
  wet.frustumCulled = false;
  wet.visible = false;
  room.add(wet);
  // The fronds cast no shade of their own on the walls: at the bake's coarse cells their cut-out
  // leaves read as solid dark blots (the target's palms throw only a soft lit shadow).
  const fronds = [];
  room.traverse((child) => child.material === m.frond && fronds.push(child));
  shadeRoom(room.parent ?? room, room, { strength: 1.2, spread: 1, cell: 0.08, skip: fronds });
  if (!plain) furnish(scene, room, stands);
  return { water, caustic: m.caustic, under, board, hands, high, base: high.color.clone(), wet, bend: 0, bounce: 0 };
}

// The modelled palms and bench (props/) each in its hand-built stand-in's place once its file is
// read; the stand-in goes then. A file that cannot be read leaves its stand-in. The scene's
// `ready` waits for them, and its count of the pool's triangles is put right as each comes, so the
// ship's check counts what is drawn.
const PALM_TURNS = [0.6, 2.4, 4.3, 5.5];             // each palm turned its own way, so the four do not read as copies
const BENCH_BACK = 0.04;                            // m from the far wall to the bench's back: the middle pilaster takes the back's middle, the seat runs on in front of it (the target)
const PROP_FILL = { palm: 0.55, bench: 0.4 };      // each model's own colour added as light, as the room's glow lights the hand-built pieces
function trianglesIn(object) {
  let count = 0;
  object.traverse((child) => {
    if (child.isMesh) count += ((child.isInstancedMesh ? child.count : 1) * (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count)) / 3;
  });
  return Math.round(count);
}
// Two folded navy towels lying flat on the modelled bench's seat near its ends (the target), in the
// bench file's own frame: each two folds of cloth and a paler line along its fold.
const TOWELS = { at: [-1.12, 1.15], seat: 0.536, across: -0.1, long: 0.5, deep: 0.18, fold: 0.018 };
const CLOTH = new THREE.Color('#3A5A82');
const FOLD = new THREE.Color('#7090B0');
function towels() {
  const parts = [];
  const box = (size, at, colour) => {
    const part = new THREE.BoxGeometry(...size).translate(...at);
    const tint = new Float32Array(part.attributes.position.count * 3);
    for (let i = 0; i < tint.length; i += 3) colour.toArray(tint, i);
    part.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    part.deleteAttribute('uv');
    parts.push(part);
  };
  TOWELS.at.forEach((x, k) => {
    const { seat, across, long, deep, fold } = TOWELS;
    const lean = k ? 0.02 : -0.03;                  // not laid square, as towels are dropped
    box([long, fold, deep], [x, seat + fold / 2, across], CLOTH);
    box([long - 0.02, fold, deep - 0.015], [x + lean, seat + fold * 1.5, across + 0.004], CLOTH);
    box([long - 0.03, 0.004, 0.012], [x + lean, seat + fold * 2 + 0.002, across - deep / 2 + 0.02], FOLD);
  });
  const mesh = new THREE.Mesh(mergeGeometries(parts, ['position', 'normal', 'color']), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, emissive: '#0E1622' }));
  mesh.name = 'tardis-pool-towels';
  return mesh;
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
    swap('bench', stands.bench, (prop) => {
      const deep = prop.box.max.z - prop.box.min.z;
      return [frameOf(prop, [CX, LEVEL, Z0 + BENCH_BACK + deep / 2], Math.PI)];   // its back to the far wall
    }, (bench) => bench.add(towels())),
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
        gl_FragColor = vec4(vec3(1.0, 0.8, 0.5) * lit * wet * 0.5, 1.0);   // warm gold streaks of the lamps in the wet
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

// An underwater lamp's short warm reflection, below it on the pool's wall, drawn after the water.
function underStreak() {
  const texture = canvasTex(32, 64, (pen, w, h) => {
    // Short broken bars of warm light, as the ripples break the lamp's reflection (the target).
    for (let y = 0; y < h; y += 5) {
      const fade = 1 - y / h;
      const half = (0.25 + 0.25 * Math.abs(Math.sin(y * 1.7))) * w;
      pen.fillStyle = `rgba(255,210,120,${(0.9 * fade).toFixed(3)})`;
      pen.fillRect(w / 2 - half + 3 * Math.sin(y * 0.9), y, 2 * half, 3);
    }
    const s = pen.createLinearGradient(0, 0, w, 0);
    s.addColorStop(0, 'rgba(0,0,0,1)');
    s.addColorStop(0.5, 'rgba(0,0,0,0)');
    s.addColorStop(1, 'rgba(0,0,0,1)');
    pen.globalCompositeOperation = 'destination-out';
    pen.fillStyle = s;
    pen.fillRect(0, 0, w, h);
  });
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  material.color.setScalar(1.8);
  return material;
}

// The warm wash a pilaster's lamp throws down the pilaster and the wall beside it, multiplying the
// tiles under it.
const WASH = { wide: 2.6, across: 0.045, down: 0.05, top: 0.12, at: 0.32, rgb: [200, 172, 128] };   // each pilaster's pool of light: metres across, its spread across and down, how far under the head it is full, and how much it adds
const END_WASH = { down: 0.25, edge: 0.06, rgb: [15, 13, 11] };   // the end walls' warm light, strongest under the vault and soft toward the corners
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
const SHOAL = new THREE.Color('#8ADAD0');
const DEPTHS = new THREE.Color('#3E8A98');
function wade(parts, feet) {
  const eye = feet ? feet.y + PLAN.eye : Infinity;
  const inside = feet && feet.x > WATER.x0 && feet.x < WATER.x1 && feet.z > WATER.z0 && feet.z < WATER.z1;
  const under = Boolean(inside && eye < SURFACE - 0.02);
  parts.wet.visible = under;
  parts.caustic.uniforms.bright.value = under ? 2.4 : 1;
  if (!under) return;
  parts.wet.position.set(feet.x, eye, feet.z);
  parts.wet.material.color.copy(SHOAL).lerp(DEPTHS, Math.min(1, (SURFACE - eye) / 1.2));
}
function bow(parts, feet) {
  const on = feet && Math.abs(feet.z - POOL.water.at[1]) < BOARD.half + 0.05 && feet.x > BOARD.tip && feet.x < BOARD.back && feet.y > LEVEL + 0.4;
  const bend = on ? BOARD.bow * (BOARD.back - feet.x) : 0;
  parts.bend += (bend - parts.bend) * 0.2;
  parts.board.rotation.z = parts.bend + parts.bounce;
}
export function idle(t, parts, drive = {}) {
  if (!parts?.water) return;
  wade(parts, drive.feet);
  bow(parts, drive.feet);
  const bell = drive.cloister ? tollAt(t, Math.hypot(CX, CZ)) : 0;
  parts.high.color.copy(parts.base).lerp(RED, bell);
  parts.high.intensity = 3.0 * (1 + 0.8 * bell);
  parts.water.material.uniforms.time.value = t;
  parts.caustic.uniforms.time.value = t;
  parts.under.intensity = 3.0 * (1 + 0.06 * Math.sin(t * 2.3) + 0.04 * Math.sin(t * 3.7 + 1));
  const { hour, minute, second } = parts.hands;
  second.rotation.z = (t / 60) * TAU;
  minute.rotation.z = -((t + 1500) / 3600) * TAU;
  hour.rotation.z = -((t + 1500) / 43200) * TAU - (10 / 12) * TAU;
}

// The springboard bounces.
export const controls = [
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
