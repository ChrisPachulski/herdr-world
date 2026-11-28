// The dark matter engine's burn, as seen through the Planet Express ship's windows: what lies
// outside from the moment the ship clears the hangar until it stops at the planet, or back at the
// hangar's mouth (interior.flight, contract.md, "Flying from inside"). The show's joke is the
// physics: "The engines don't move the ship at all. The ship stays where it is, and the engines
// move the universe around it" (Cubert, "A Clone of My Own"). Nothing shakes: the sky flashes
// violet-white as the engine fires, a white glare with a level beam through it (the board's jump
// frames), then the universe itself comes at the ship and slides past the windows: long streaks of
// teal-green, orange, red and white, a field of magenta and orange stars, two nebulae, three spiral
// galaxies and three cartoon planets with their ink outlines; the planet ahead grows from a point
// and stops dead the instant the engine stops, and the stars hold still round it.
// Coming home the same, with the station's hangar mouth coming at the ship instead, the hangar the
// world draws (world/deck.js) lit inside and running away behind it.
//
// It is drawn in its own coordinates: the ship at the origin, its nose toward -z. Everything is
// carried along with the eye that looks at it. What it looks like depends on p alone: stars and
// streaks are placed by a hash of their number, and each picture sets only a few numbers.
import { THREE, canvasTex } from '../../../storyboard/rig.js';
import { PAL, hash } from './kit.js';

export const SECONDS = { out: 7.0, home: 6.0 };
// The stages, as shares of the burn: the flash rises, peaks and settles; the universe moves from
// the first to the second of `move`, coming up to speed over `rise` and stopping dead; the planet
// ahead grows over `arrive`; coming home, the hangar's mouth shows from `hangar`.
export const STAGE = { flash: [0.05, 0.085, 0.12, 0.19], move: [0.105, 0.86], rise: 0.05, arrive: [0.72, 0.86], hangar: 0.45 };
const SKY = 1500;                                   // the far stars' shell
const STARS = 1500;
const STREAKS = 600;                                // the stars that slide past
const DEEP = 1600;                                  // how far ahead the streaks reach
const NEAR = 6;                                     // and the nearest
const FAR = [900, 1500];                            // a streak fades in from the second distance to the first
const TUBE = [16, 240];                             // the streaks' distance off the line ahead
const LONG = [40, 160];                             // each streak's length, metres: long coloured lines (the jump frames)
const SPEED = 720;                                  // how fast the universe comes at the ship, m/s
// the planet ahead: its distance, its half width at the end, how much further off it starts
const DEST = { at: 1000, half: (13 * Math.PI) / 180, start: 30 };
// The hangar's mouth, the same way; how far the eye is over the hangar's deck, in metres, as it
// comes, so the deck's edge shows just over the window's foot and the eye sinks toward the deck as
// the mouth grows; and how far the ship's nose is up, coming in as a ship lands, so the deck is
// seen rising away inside to the far wall and not edge on. Its shape is the world's own
// hangar's, in metres as world/deck.js builds it (a ship's files import only the rig, the kit and
// stock.js, so the figures are copied): the opening and its height under the shell's top beam, the
// hangar's width, height and depth from the mouth to the wall behind the entrance, the aisle's half
// width, and the stores' doorway in that wall. It is drawn one opening's width to the unit.
const MOUTH = { at: 400, half: (40 * Math.PI) / 180, drop: 8.5, pitch: (10 * Math.PI) / 180, start: 12 };
const HANGAR = { gap: 64, open: 25, wide: 168, tall: 32, deep: 270, aisle: 14, door: [26, 23] };
const SUN = new THREE.Vector3(-0.3, 0.25, -1).normalize();
// the streaks' colours, each with its share: teal-green, orange, red and white (the jump frames)
const HUES = [['#56FAC7', 0.52], ['#FF9A3A', 0.22], ['#FF4A3A', 0.16], ['#F0ECFF', 0.10]];
const CLOUD = { stars: 900, near: 120, far: 900, colors: ['#FF4FD8', '#FF9A3A', '#D84FFF'] };  // the jump's magenta and orange stars
const GLARE = { at: 600, size: 340, beam: [1450, 29] };                                         // the flash's white glare and its level beam
// The things that pass: when each passes the ship, where off the line ahead, and its size.
const PLANETS = [
  { p: 0.3, at: [-365, 98], r: 19, color: '#D9B36A', ring: '#E8D6A8' },
  { p: 0.47, at: [370, -115], r: 22, color: '#E07A3A' },
  { p: 0.62, at: [-280, -145], r: 24, color: '#4A8FD8' },
];
const NEBULAE = [
  { p: 0.4, at: [-660, 160], size: 850, color: '#FF782F' },
  { p: 0.7, at: [625, -170], size: 840, color: '#D93BC8' },
];
const GALAXIES = [
  { p: 0.25, at: [260, 210], size: 260, turn: 0.4 },
  { p: 0.55, at: [-300, -90], size: 220, turn: 1.9 },
  { p: 0.8, at: [180, 260], size: 300, turn: 3.1 },
];

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// How bright the engine's flash is at p, 0 to 1: up to its peak, down to a fifth of it as the
// universe starts to move, and out.
export function flash(p) {
  const [a, b, c, d] = STAGE.flash;
  if (p <= a || p >= d) return 0;
  if (p < b) return ease(a, b, p);
  if (p < c) return 1 - (1 - 0.235) * ease(b, c, p);
  return 0.235 * (1 - ease(c, d, p));
}

// How fast the universe moves at p, 0 to 1 of its full speed: still, up to speed, and stopped
// dead the moment the engine stops.
export function pace(p) {
  const [a, b] = STAGE.move;
  if (p <= a || p >= b) return 0;
  return Math.min(1, (p - a) / STAGE.rise);
}

// How far the universe has come at p, in metres, over a burn of `seconds`.
export function travelled(p, seconds) {
  const [a, b] = STAGE.move;
  const r = STAGE.rise;
  const q = Math.min(Math.max(p, a), b);
  const share = q - a <= r ? ((q - a) * (q - a)) / (2 * r) : r / 2 + (q - a - r);
  return SPEED * seconds * share;
}

// How near a thing coming at the ship is, 0 when it starts at `start` times its last distance to
// 1 when it stops, over [from, to] of the burn: its distance falls evenly, so it grows slowly at
// first and fastest at the end, and stops dead.
function approach(p, from, to, start) {
  const k = clamp((p - from) / (to - from));
  return 1 / (start - (start - 1) * k);
}

// The planet ahead's angular size at p, in radians across: nothing before it shows, then from a
// point to 26 degrees, stopping dead.
export function discAngle(p) {
  const [from, to] = STAGE.arrive;
  if (p <= from) return 0;
  return 2 * Math.atan(Math.tan(DEST.half) * approach(p, from, to, DEST.start));
}

// How the burn lights a room that looks out on it: the flash's violet-white, then a cool
// starlight, brightening to the hangar's white lamps as its mouth fills the windows on the way
// home.
export function shine(p, outbound = true) {
  const bright = flash(p);
  if (bright > 0.05) return { amount: 0.9 * bright, color: PAL.darkMatter };
  if (outbound) return { amount: 0.1, color: '#E8E2F4' };
  return { amount: 0.1 + 0.45 * ease(STAGE.hangar, STAGE.arrive[1], p), color: '#DCE8FF' };
}

// A streak is one short line from a star back the way it came. It fades in far off and out again
// before it comes close, and shows only while the universe moves.
const streakVertex = `
attribute vec4 seed;
attribute float tail;
attribute float edge;
attribute vec3 hue;
uniform float travel;
uniform float pace;
varying float vLight;
varying vec3 vHue;
void main() {
  float ahead = mod(seed.z * ${DEEP.toFixed(1)} - travel, ${DEEP.toFixed(1)});
  float z = -(${NEAR.toFixed(1)} + ahead) - tail * (${LONG[0].toFixed(1)} + ${(LONG[1] - LONG[0]).toFixed(1)} * seed.w);
  vec2 radial = vec2(cos(seed.x), sin(seed.x));
  vec2 crossway = vec2(-radial.y, radial.x);
  vec2 off = radial * seed.y + crossway * edge * (0.25 + 1.04 * seed.w) * (1.0 - 0.82 * tail);
  vLight = (0.6 + 0.4 * seed.w) * (1.0 - smoothstep(${FAR[0].toFixed(1)}, ${FAR[1].toFixed(1)}, ahead)) * smoothstep(8.0, 60.0, ahead) * (1.0 - 0.85 * tail) * step(0.001, pace);
  vHue = hue;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(off, z, 1.0);
}`;

const streakFragment = `
varying float vLight;
varying vec3 vHue;
void main() {
  gl_FragColor = vec4(vHue * vLight, 1.0);
}`;

const fieldVertex = `
varying vec2 fieldUV;
void main() {
  fieldUV = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fieldFragment = `
uniform float power;
varying vec2 fieldUV;
void main() {
  vec2 p = fieldUV;
  float orange = exp(-9.0 * length(vec2((p.x - 0.27) * 1.15, (p.y - 0.53) * 0.47)));
  float pink = exp(-8.0 * length(vec2((p.x - 0.74) * 1.20, (p.y - 0.48) * 0.52)));
  vec3 light = vec3(1.0, 0.25, 0.044) * orange + vec3(0.60, 0.047, 0.50) * pink;
  gl_FragColor = vec4(light * power, 1.0);
}`;

// A streak's colour, by its number: the shares of HUES in turn.
function hueOf(i) {
  let k = hash(i * 5 + 105);
  for (const [color, share] of HUES) {
    if (k < share) return new THREE.Color(color);
    k -= share;
  }
  return new THREE.Color(HUES[HUES.length - 1][0]);
}

///////////////
// Pictures
///////////////

// A nebula: soft overlapping blooms of one colour, brighter at the middle.
function nebula(color) {
  return (pen, w, h) => {
    const c = new THREE.Color(color);
    const rgb = `${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}`;
    for (let k = 0; k < 9; k += 1) {
      const x = w * (0.3 + 0.4 * hash(k * 3 + 71));
      const y = h * (0.3 + 0.4 * hash(k * 3 + 72));
      const r = w * (0.18 + 0.2 * hash(k * 3 + 73));
      const bloom = pen.createRadialGradient(x, y, 0, x, y, r);
      bloom.addColorStop(0, `rgba(${rgb}, 0.35)`);
      bloom.addColorStop(1, `rgba(${rgb}, 0)`);
      pen.fillStyle = bloom;
      pen.fillRect(0, 0, w, h);
    }
    // A fine grain of faint specks over it, so its soft steps do not show as bands up close.
    for (let k = 0; k < 6000; k += 1) {
      pen.fillStyle = `rgba(${rgb}, ${(0.02 + 0.05 * hash(k * 5 + 3)).toFixed(3)})`;
      pen.fillRect(w * hash(k * 5 + 1), h * hash(k * 5 + 2), 2, 2);
    }
  };
}

// The planet's lit edge, drawn over its black disc: a crescent of pale light on the side toward
// the sun, shading off across the face, and the thin glow of its air round the whole limb, brightest
// on the same side. `toward` is the sun's direction across the picture. The disc fills the middle
// `DISC` of the picture's width.
const DISC = 1 / 1.25;
function limb(toward) {
  return (pen, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const R = (w / 2) * DISC;
    const sx = toward.x;
    const sy = -toward.y;
    // the air: a ring outside the disc, brighter toward the sun
    const air = pen.createRadialGradient(cx, cy, R * 0.98, cx, cy, w / 2);
    air.addColorStop(0, 'rgba(190, 210, 235, 0.55)');
    air.addColorStop(0.35, 'rgba(150, 175, 215, 0.16)');
    air.addColorStop(1, 'rgba(120, 140, 190, 0)');
    pen.fillStyle = air;
    pen.fillRect(0, 0, w, h);
    const bias = pen.createLinearGradient(cx + sx * R, cy + sy * R, cx - sx * R, cy - sy * R);
    bias.addColorStop(0, 'rgba(0, 0, 0, 0)');
    bias.addColorStop(0.6, 'rgba(0, 0, 0, 0.75)');
    bias.addColorStop(1, 'rgba(0, 0, 0, 0.9)');
    pen.globalCompositeOperation = 'destination-out';
    pen.fillStyle = bias;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#000000';
    pen.beginPath();
    pen.arc(cx, cy, R * 0.985, 0, Math.PI * 2);
    pen.fill();
    pen.globalCompositeOperation = 'source-over';
    // the crescent: the disc's lit side, cut by a second disc set off away from the sun
    pen.save();
    pen.beginPath();
    pen.arc(cx, cy, R, 0, Math.PI * 2);
    pen.clip();
    const lit = pen.createRadialGradient(cx + sx * R * 0.7, cy + sy * R * 0.7, 0, cx + sx * R * 0.7, cy + sy * R * 0.7, R * 1.1);
    lit.addColorStop(0, 'rgba(215, 225, 240, 0.85)');
    lit.addColorStop(0.5, 'rgba(150, 165, 190, 0.45)');
    lit.addColorStop(1, 'rgba(60, 70, 90, 0)');
    pen.fillStyle = lit;
    pen.fillRect(0, 0, w, h);
    pen.globalCompositeOperation = 'destination-out';
    const shade = pen.createRadialGradient(cx - sx * R * 0.32, cy - sy * R * 0.32, R * 0.6, cx - sx * R * 0.32, cy - sy * R * 0.32, R * 1.02);
    shade.addColorStop(0, 'rgba(0, 0, 0, 1)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    pen.fillStyle = shade;
    pen.fillRect(0, 0, w, h);
    pen.restore();
    pen.globalCompositeOperation = 'source-over';
  };
}

// A spiral galaxy, face on: a bright core and two arms of dots winding out from it.
function galaxy(pen, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const core = pen.createRadialGradient(cx, cy, 0, cx, cy, w * 0.16);
  core.addColorStop(0, 'rgba(255, 244, 220, 1)');
  core.addColorStop(1, 'rgba(255, 244, 220, 0)');
  pen.fillStyle = core;
  pen.fillRect(0, 0, w, h);
  for (let arm = 0; arm < 2; arm += 1) {
    for (let k = 0; k < 160; k += 1) {
      const s = k / 160;
      const a = arm * Math.PI + s * 3.6 + (hash(k * 7 + arm * 991) - 0.5) * 0.4;
      const r = w * (0.06 + 0.4 * s);
      const x = cx + r * Math.cos(a);
      const y = cy + r * Math.sin(a) * 0.9;
      pen.fillStyle = `rgba(${200 + Math.round(55 * hash(k + 3))}, 210, 255, ${0.6 * (1 - s)})`;
      pen.fillRect(x, y, 2 + 3 * (1 - s), 2 + 3 * (1 - s));
    }
  }
}

// The hangar inside, as the world draws it, each face one picture: the deck, dark plates with the
// aisle's edges and the yellow dashes down its middle; a side wall, the white light bars in pairs
// down its length over the dark wall and the catwalk; the ceiling, rows of white panels; the far
// wall, the stores' lit doorway in its middle. Lengths along the hangar run along the picture's
// width for the walls and along its height for the deck and the ceiling.
function deck(pen, w, h) {
  pen.fillStyle = '#2C3139';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(10, 12, 16, 0.5)';
  pen.lineWidth = 1;
  for (let k = 1; k < 12; k += 1) {
    pen.beginPath();
    pen.moveTo((w * k) / 12, 0);
    pen.lineTo((w * k) / 12, h);
    pen.stroke();
  }
  pen.fillStyle = '#59616C';
  for (const side of [-1, 1]) pen.fillRect(w * (0.5 + (side * HANGAR.aisle) / HANGAR.wide) - 1, 0, 2, h);
  pen.fillStyle = '#E0B020';
  for (let z = 14; z < HANGAR.deep - 30; z += 12) pen.fillRect(w / 2 - 1.5, h * (z / HANGAR.deep), 3, h * (6 / HANGAR.deep));
}

function sideWall(pen, w, h) {
  pen.fillStyle = '#353A43';
  pen.fillRect(0, 0, w, h);
  const y = (metres) => h * (1 - metres / HANGAR.tall);
  pen.fillStyle = '#262A31';
  pen.fillRect(0, y(10.7), w, y(10.3) - y(10.7));
  pen.fillStyle = '#EAF2FF';
  for (let z = 8; z < HANGAR.deep - 8; z += 13) {
    const x = w * (z / HANGAR.deep);
    pen.fillRect(x, y(28), Math.max(2, w * (1.1 / HANGAR.deep)), y(13) - y(28));
    pen.fillRect(x, y(7), Math.max(2, w * (1.1 / HANGAR.deep)), y(2) - y(7));
  }
}

function ceiling(pen, w, h) {
  pen.fillStyle = '#1F232A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#DCE6FF';
  for (let z = 12; z < HANGAR.deep - 12; z += 18) {
    for (const x of [-60, -30, 0, 30, 60]) pen.fillRect(w * (0.5 + (x - 5) / HANGAR.wide), h * (z / HANGAR.deep), w * (10 / HANGAR.wide), Math.max(2, h * (3.4 / HANGAR.deep)));
  }
}

function farWall(pen, w, h) {
  pen.fillStyle = '#30353D';
  pen.fillRect(0, 0, w, h);
  const dw = w * (HANGAR.door[0] / HANGAR.wide);
  const dh = h * (HANGAR.door[1] / HANGAR.tall);
  pen.fillStyle = '#7F93AA';
  pen.fillRect((w - dw) / 2, h - dh, dw, dh);
  pen.fillStyle = '#B9C9DC';
  pen.fillRect((w - dw * 0.7) / 2, h - dh * 0.9, dw * 0.7, dh * 0.9);
}

// The hangar's mouth from out in front of it, one opening's width to the unit, its origin the
// middle of the deck's edge in the opening: the hangar inside (a box open at the front, unlit, its
// faces the pictures above), the shell's dark face round the opening, the blue lamps down the
// opening's sides and along its head, and the faint field across it.
function hangarMouth(keep) {
  const group = new THREE.Group();
  const unit = 1 / (2 * HANGAR.gap);
  const wide = HANGAR.wide * unit;
  const tall = HANGAR.tall * unit;
  const deep = HANGAR.deep * unit;
  const open = HANGAR.open * unit;
  const flat = (color, map = null) => keep(new THREE.MeshBasicMaterial({ color, map, side: THREE.BackSide, toneMapped: false }));
  const picture = (w, h, draw) => keep(canvasTex(w, h, draw));
  // +x, -x, +y, -y, +z (the open front, never drawn), -z
  const wall = picture(1024, 128, sideWall);
  const faces = [flat('#FFFFFF', wall), flat('#FFFFFF', wall), flat('#FFFFFF', picture(512, 1024, ceiling)), flat('#FFFFFF', picture(256, 1024, deck)), flat('#000000'), flat('#FFFFFF', picture(512, 128, farWall))];
  faces[4].visible = false;
  const inside = new THREE.Mesh(keep(new THREE.BoxGeometry(wide, tall, deep)), faces);
  inside.position.set(0, tall / 2, -deep / 2);
  group.add(inside);
  // The shell's outside, open at the front: with the nose up the eye sees over the face onto its
  // roof, which must not show the hangar inside.
  const shell = keep(new THREE.MeshLambertMaterial({ color: '#30353D' }));
  const front = keep(new THREE.MeshBasicMaterial({ visible: false }));
  const outside = new THREE.Mesh(keep(new THREE.BoxGeometry(wide + 2 * unit, tall + 2 * unit, deep + unit)), [shell, shell, shell, shell, front, shell]);
  outside.position.set(0, tall / 2, -deep / 2 - unit / 2);
  group.add(outside);
  // The shell's face round the opening, the deck's edge under it, and the lamps.
  const lamp = keep(new THREE.MeshBasicMaterial({ color: '#9FD8FF', toneMapped: false }));
  const bar = (w, h, x, y, material, z = 0) => {
    const piece = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, 2 * unit)), material);
    piece.position.set(x, y, z);
    group.add(piece);
  };
  bar(wide + 2 * unit, tall - open + unit, 0, (tall + open + unit) / 2, shell);
  for (const side of [-1, 1]) bar((wide - 1) / 2 + unit, open, side * (0.5 + ((wide - 1) / 2 + unit) / 2), open / 2, shell);
  bar(wide + 2 * unit, unit, 0, -unit / 2, shell);
  const glint = 1.2 * unit;
  for (const side of [-1, 1]) bar(glint, open, side * (0.5 - glint / 2), open / 2, lamp, 1.5 * unit);
  bar(1, glint, 0, open - glint / 2, lamp, 1.5 * unit);
  const field = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, open)), keep(new THREE.MeshBasicMaterial({ color: '#6FBFFF', transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
  field.position.set(0, open / 2, 0.5 * unit);
  group.add(field);
  return group;
}

export function create({ outbound = true } = {}) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  const black = new THREE.Color('#000004');
  const violet = new THREE.Color(PAL.darkMatter);
  scene.background = black.clone();
  scene.add(new THREE.HemisphereLight('#D8D2F0', '#1A1824', 0.9));
  const key = new THREE.DirectionalLight('#FFF4E0', 1.8);
  key.position.copy(SUN).multiplyScalar(-100);
  scene.add(key);
  const carried = new THREE.Group();
  scene.add(carried);
  const geometries = [];
  const materials = [];
  const textures = [];
  const keep = (thing) => {
    if (thing.isBufferGeometry) geometries.push(thing);
    else if (thing.isTexture) textures.push(thing);
    else materials.push(thing);
    return thing;
  };

  // The far stars: points on a shell all round, a pixel or two across.
  const spread = new Float32Array(STARS * 3);
  const shades = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i += 1) {
    const u = 2 * hash(i * 3 + 11) - 1;
    const a = hash(i * 3 + 12) * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    spread.set([r * Math.cos(a) * SKY, u * SKY, r * Math.sin(a) * SKY], i * 3);
    const k = 0.35 + 0.65 * hash(i * 3 + 13) ** 2;
    shades.set([k * 0.95, k * 0.93, k], i * 3);
  }
  const field = keep(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const stars = new THREE.Points(field, keep(new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, depthWrite: false, toneMapped: false })));
  stars.frustumCulled = false;
  carried.add(stars);

  const fields = new THREE.Mesh(keep(new THREE.PlaneGeometry(3600, 2040)), keep(new THREE.ShaderMaterial({
    uniforms: { power: { value: 0 } }, vertexShader: fieldVertex, fragmentShader: fieldFragment,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })));
  fields.position.z = -1650;
  fields.name = 'pe-burn-fields';
  fields.renderOrder = -1;
  fields.visible = false;
  carried.add(fields);

  // Thin tapered ribbons hold their colour and width across the windshield.
  const seeds = new Float32Array(STREAKS * 4 * 4);
  const tails = new Float32Array(STREAKS * 4);
  const edges = new Float32Array(STREAKS * 4);
  const hues = new Float32Array(STREAKS * 4 * 3);
  const index = [];
  for (let i = 0; i < STREAKS; i += 1) {
    const seed = [hash(i * 5 + 101) * Math.PI * 2, TUBE[0] + (TUBE[1] - TUBE[0]) * hash(i * 5 + 102) ** 1.3, hash(i * 5 + 103), hash(i * 5 + 104)];
    const vertex = i * 4;
    const hue = hueOf(i);
    for (let k = 0; k < 4; k += 1) {
      seeds.set(seed, (vertex + k) * 4);
      hues.set([hue.r, hue.g, hue.b], (vertex + k) * 3);
    }
    tails.set([0, 0, 1, 1], vertex);
    edges.set([-1, 1, -1, 1], vertex);
    index.push(vertex, vertex + 1, vertex + 2, vertex + 1, vertex + 3, vertex + 2);
  }
  const lines = keep(new THREE.BufferGeometry());
  lines.setIndex(index);
  lines.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAKS * 4 * 3), 3));
  lines.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  lines.setAttribute('tail', new THREE.BufferAttribute(tails, 1));
  lines.setAttribute('edge', new THREE.BufferAttribute(edges, 1));
  lines.setAttribute('hue', new THREE.BufferAttribute(hues, 3));
  const streaks = new THREE.Mesh(lines, keep(new THREE.ShaderMaterial({
    uniforms: { travel: { value: 0 }, pace: { value: 0 } },
    vertexShader: streakVertex,
    fragmentShader: streakFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })));
  streaks.frustumCulled = false;
  streaks.renderOrder = 6;
  carried.add(streaks);

  // The jump's own stars: a cloud of magenta and orange points round the way ahead, shown only
  // while the universe moves.
  const cloudAt = new Float32Array(CLOUD.stars * 3);
  const cloudShade = new Float32Array(CLOUD.stars * 3);
  for (let i = 0; i < CLOUD.stars; i += 1) {
    const a = hash(i * 4 + 301) * Math.PI * 2;
    const r = CLOUD.near + (CLOUD.far - CLOUD.near) * hash(i * 4 + 302);
    const z = -CLOUD.far * (0.2 + 1.6 * hash(i * 4 + 303));
    cloudAt.set([Math.cos(a) * r, Math.sin(a) * r * 0.7, z], i * 3);
    const side = Math.cos(a);
    const tone = side < -0.12 ? 1 : side > 0.12 ? 2 : 0;
    const c = new THREE.Color(CLOUD.colors[tone]).multiplyScalar(0.5 + 0.5 * hash(i * 4 + 305));
    cloudShade.set([c.r, c.g, c.b], i * 3);
  }
  const cloudShape = keep(new THREE.BufferGeometry());
  cloudShape.setAttribute('position', new THREE.BufferAttribute(cloudAt, 3));
  cloudShape.setAttribute('color', new THREE.BufferAttribute(cloudShade, 3));
  const cloud = new THREE.Points(cloudShape, keep(new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
  cloud.frustumCulled = false;
  cloud.visible = false;
  carried.add(cloud);

  // The flash's white glare dead ahead, and the level beam of light through it.
  const glareTexture = keep(canvasTex(256, 256, (pen, w, h) => {
    const bloom = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    bloom.addColorStop(0, 'rgba(255, 255, 255, 1)');
    bloom.addColorStop(0.18, 'rgba(255, 252, 245, 0.85)');
    bloom.addColorStop(0.5, 'rgba(235, 225, 255, 0.25)');
    bloom.addColorStop(1, 'rgba(235, 225, 255, 0)');
    pen.fillStyle = bloom;
    pen.fillRect(0, 0, w, h);
  }));
  const glare = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: glareTexture, color: '#FFFFFF', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
  glare.position.set(0, 0, -GLARE.at);
  glare.visible = false;
  carried.add(glare);
  const beam = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), keep(new THREE.MeshBasicMaterial({ map: glareTexture, color: '#A3FFDE', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
  beam.position.set(0, 0, -GLARE.at + 1);
  beam.scale.set(GLARE.beam[0], GLARE.beam[1], 1);
  beam.visible = false;
  carried.add(beam);

  // What passes: each is at its place off the line ahead, as far ahead as the universe has still to
  // come before it passes the ship.
  const passing = [];
  const ball = keep(new THREE.SphereGeometry(1, 24, 16));
  const ink = keep(new THREE.MeshBasicMaterial({ color: '#000000', side: THREE.BackSide }));
  for (const planet of PLANETS) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(ball, keep(new THREE.MeshLambertMaterial({ color: planet.color, flatShading: true })));
    body.scale.setScalar(planet.r);
    group.add(body);
    const line = new THREE.Mesh(ball, ink);
    line.scale.setScalar(planet.r * 1.05);
    group.add(line);
    if (planet.ring) {
      const band = new THREE.Mesh(keep(new THREE.RingGeometry(planet.r * 1.35, planet.r * 2.0, 40)), keep(new THREE.MeshLambertMaterial({ color: planet.ring, side: THREE.DoubleSide, flatShading: true })));
      band.rotation.set(-1.15, 0.25, 0.3);
      group.add(band);
    }
    carried.add(group);
    passing.push({ thing: group, ...planet });
  }
  const sprite = (draw, px, color, size) => {
    const made = keep(new THREE.SpriteMaterial({ map: keep(canvasTex(px, px, draw)), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 }));
    const thing = new THREE.Sprite(made);
    thing.scale.setScalar(size);
    carried.add(thing);
    return thing;
  };
  for (const cloud of NEBULAE) passing.push({ thing: sprite(nebula(cloud.color), 512, '#FFFFFF', cloud.size), ...cloud, soft: true });
  for (const spiral of GALAXIES) {
    const thing = sprite(galaxy, 512, '#FFFFFF', spiral.size);
    thing.material.rotation = spiral.turn;
    passing.push({ thing, ...spiral, soft: true });
  }

  // Ahead, outbound: the planet, a black disc with a pale backlit rim, a crescent lit on its sun's
  // side and the glow of its air round it, colourless on purpose so the system it turns out to be
  // never contradicts it.
  const ahead = new THREE.Group();
  carried.add(ahead);
  const disc = new THREE.Mesh(keep(new THREE.CircleGeometry(1, 64)), keep(new THREE.MeshBasicMaterial({ color: '#000000' })));
  disc.position.set(0, -0.02 * DEST.at, -DEST.at);
  ahead.add(disc);
  const SIDES = 96;
  const rimAt = new Float32Array((SIDES + 1) * 2 * 3);
  const rimColour = new Float32Array((SIDES + 1) * 2 * 3);
  const rimIndex = [];
  const toward = new THREE.Vector2(SUN.x, SUN.y).normalize();
  for (let i = 0; i <= SIDES; i += 1) {
    const a = (i / SIDES) * Math.PI * 2;
    const facing = 0.5 + 0.5 * (Math.cos(a) * toward.x + Math.sin(a) * toward.y);
    const light = 0.25 + 0.75 * facing ** 3;
    const thick = 0.006 + 0.03 * facing ** 4;
    rimAt.set([Math.cos(a) * 0.996, Math.sin(a) * 0.996, 0, Math.cos(a) * (1 + thick), Math.sin(a) * (1 + thick), 0], i * 6);
    rimColour.set([0.92 * light, 0.92 * light, light, 0, 0, 0], i * 6);
    if (i < SIDES) rimIndex.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  const rimShape = keep(new THREE.BufferGeometry());
  rimShape.setAttribute('position', new THREE.BufferAttribute(rimAt, 3));
  rimShape.setAttribute('color', new THREE.BufferAttribute(rimColour, 3));
  rimShape.setIndex(rimIndex);
  const rim = new THREE.Mesh(rimShape, keep(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })));
  rim.position.copy(disc.position);
  rim.position.z += 1;
  ahead.add(rim);
  const face = new THREE.Mesh(keep(new THREE.PlaneGeometry(2 / DISC, 2 / DISC)), keep(new THREE.MeshBasicMaterial({ map: keep(canvasTex(512, 512, limb(toward))), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
  face.position.copy(disc.position);
  face.position.z += 0.5;
  ahead.add(face);
  ahead.visible = outbound;

  // Ahead, coming home: the hangar's mouth, lit inside, its deck under the eye.
  const home = hangarMouth(keep);
  home.position.set(0, -MOUTH.drop, -MOUTH.at);
  home.rotation.x = MOUTH.pitch;
  carried.add(home);
  home.visible = false;

  const eye = new THREE.Vector3();
  return {
    scene,
    seconds,
    depth: { near: 0.1, far: 3000 },
    frame(p, camera, out = outbound) {
      const q = clamp(p);
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      scene.background.copy(black).lerp(violet, 0.25 * flash(q));
      const gone = travelled(q, seconds);
      streaks.material.uniforms.travel.value = gone;
      streaks.material.uniforms.pace.value = pace(q);
      const moving = pace(q);
      cloud.visible = moving > 0;
      cloud.material.opacity = moving;
      const bright = flash(q);
      const fieldPower = Math.max(moving * 0.84, bright * 0.94) * (1 - ease(0.77, 0.88, q));
      fields.visible = fieldPower > 0.01;
      fields.material.uniforms.power.value = fieldPower;
      glare.visible = bright > 0.01;
      glare.material.opacity = bright;
      glare.scale.setScalar(GLARE.size * (0.4 + 0.6 * bright));
      beam.visible = glare.visible;
      beam.material.opacity = bright;
      beam.scale.x = GLARE.beam[0] * (0.3 + 0.7 * bright);
      for (const item of passing) {
        const far = travelled(item.p, seconds) - gone;
        item.thing.position.set(item.at[0], item.at[1], -far);
        item.thing.visible = far < 2800 && far > -400;
        if (item.soft) item.thing.material.opacity = 0.9 * (1 - ease(2000, 2800, far));
      }
      ahead.visible = out && q > STAGE.arrive[0];
      if (ahead.visible) {
        const size = DEST.at * Math.tan(discAngle(q) / 2);
        disc.scale.setScalar(size);
        rim.scale.setScalar(size);
        face.scale.setScalar(size);
      }
      home.visible = !out && q > STAGE.hangar;
      if (home.visible) home.scale.setScalar(2 * MOUTH.at * Math.tan(MOUTH.half) * approach(q, STAGE.hangar, STAGE.arrive[1], MOUTH.start));
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
