// Kelvin engineering plant and the service crawlway. Static machinery is batched by finish.
import { THREE, std, basic, box, cyl, glow, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { ENGINEERING, SHUTTLEBAY } from './plan.js';
import { alarm, alertPanel, flash, found, findable, hitBox, mirrorRoom, roundedBox, smoothed } from './kit.js';
import { occlude, palette, reflect, surroundings, wear } from '../../../storyboard/shipkit.js';
import { join, made, markOf } from '../fixed.js';

const { X, Y, Z, FORE, PORT, STARBOARD, RAIL, HATCH, TUBE, LANDING, DOOR, UNIT, GALLERY, LADDER, OUT, ALONE, UP, FOOT, STAND_IN, PLANT, galleries } = ENGINEERING;
export const { AREAS, DOORWAYS } = ENGINEERING;

const TAU = Math.PI * 2;
export const FACE = '"Helvetica Neue", Helvetica, Arial, sans-serif';

///////////////
// Helpers shared with sickbay.js
///////////////

// A number from 0 to 1 worked out from n alone, the same every time.
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const dummy = new THREE.Object3D();

// What takes a soft edge: a worn surface, painted all over (a picture keeps the plain part's
// texture coordinates) and not a sliver, on which nothing would show.
const softens = (material, thin) => material.isMeshStandardMaterial && !material.map && thin >= 0.018;

// A box with its edges rounded to `r`, less where it is thin.
const softBox = (w, h, d, r = Math.min(w, h, d) > 0.3 ? 0.02 : 0.012) => roundedBox(w, h, d, Math.min(r, Math.min(w, h, d) * 0.34));

// A turned part with its two rims eased.
function softDrum(top, base, h, sides) {
  const r = Math.min(0.014, h * 0.3, top * 0.4, base * 0.4);
  const profile = [[0, -h / 2], [base - r, -h / 2], [base, r - h / 2], [top, h / 2 - r], [top - r, h / 2], [0, h / 2]];
  const point = (i, [out, y]) => [out * Math.sin((TAU * i) / sides), y, out * Math.cos((TAU * i) / sides)];
  const positions = [];
  for (let i = 0; i < sides; i += 1) {
    for (let j = 1; j < profile.length; j += 1) {
      const [a, b, c, d] = [point(i, profile[j - 1]), point(i + 1, profile[j - 1]), point(i + 1, profile[j]), point(i, profile[j])];
      if (j > 1) positions.push(...a, ...b, ...c);
      if (j < profile.length - 1) positions.push(...a, ...c, ...d);
    }
  }
  return smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)), 0.9);
}

// Static parts put one at a time and joined into one mesh for each material when done, so a
// room of many boxes is drawn in a few calls. `turn` is [x, y, z] in radians. With `soft`, boxes
// and drums have eased edges and round parts more sides, and the sizes count in the join's mark.
export function pile(parent, { soft = false } = {}) {
  const piles = new Map();
  const put = (material, geometry, at = [0, 0, 0], turn = [0, 0, 0], size = []) => {
    if (!piles.has(material)) piles.set(material, []);
    piles.get(material).push({ geometry, at, turn, size: soft ? size : [] });
  };
  const round = (material, r, sides) => {
    if (!soft || !material.isMeshStandardMaterial || sides === 6) return sides;
    return Math.max(sides, r > 1 ? 60 : r > 0.3 ? 40 : r > 0.1 ? 28 : 12);
  };
  const placed = ({ geometry: given, at, turn }) => {
    const geometry = made(given);
    dummy.position.set(...at);
    dummy.rotation.set(...turn);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    const piece = geometry.index ? geometry.toNonIndexed() : geometry;
    if (piece !== geometry) geometry.dispose();
    return piece.applyMatrix4(dummy.matrix);
  };
  const joined = (list) => {
    const pieces = list.map(placed);
    let count = 0;
    for (const piece of pieces) count += piece.attributes.position.count;
    const mapped = pieces.every((piece) => piece.attributes.uv);
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const uv = mapped ? new Float32Array(count * 2) : null;
    let at = 0;
    for (const piece of pieces) {
      position.set(piece.attributes.position.array, at * 3);
      normal.set(piece.attributes.normal.array, at * 3);
      if (uv) uv.set(piece.attributes.uv.array, at * 2);
      at += piece.attributes.position.count;
      piece.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    if (uv) geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return geometry;
  };
  return {
    put,
    box: (material, w, h, d, at, turn) => put(material, () => (soft && softens(material, Math.min(w, h, d)) ? softBox(w, h, d) : new THREE.BoxGeometry(w, h, d)), at, turn, [w, h, d]),
    cyl(material, r0, r1, h, at, turn, sides = 10) {
      const n = round(material, Math.max(r0, r1), sides);
      const eased = soft && Math.min(r0, r1) > 0.1 && softens(material, h);
      put(material, () => (eased ? softDrum(r0, r1, h, n) : new THREE.CylinderGeometry(r0, r1, h, n)), at, turn, [r0, r1, h]);
    },
    // A round bar from a to b.
    rod(material, a, b, r, sides = 8) {
      const from = new THREE.Vector3(...a);
      const to = new THREE.Vector3(...b);
      put(material, () => {
        const geometry = new THREE.CylinderGeometry(r, r, from.distanceTo(to), soft && material.isMeshStandardMaterial ? Math.max(sides, 12) : sides).toNonIndexed();
        const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
        return geometry.applyMatrix4(turn);
      }, from.clone().lerp(to, 0.5).toArray(), [0, 0, 0], [r, from.distanceTo(to)]);
    },
    done() {
      const lists = [...piles.values()];
      const pieces = lists.flat();
      const mark = pieces.reduce((sum, { at, turn, size }) => markOf(size, markOf(turn, markOf(at, sum))), 0);
      const geometries = join({ finishes: lists.length, pieces: pieces.length, mark }, () => lists.map(joined));
      const meshes = [...piles.keys()].map((material, i) => new THREE.Mesh(geometries[i], material));
      if (meshes.length) parent.add(...meshes);
      piles.clear();
      return meshes;
    },
  };
}

// A flat four-cornered piece through a, b, c, d (in order round it), with texture coordinates
// [u, v] at each corner. Its front is the side from which a, b, c run anticlockwise.
export function quad(a, b, c, d, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]), 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([...uv[0], ...uv[1], ...uv[2], ...uv[0], ...uv[2], ...uv[3]]), 2));
  geometry.computeVertexNormals();
  return geometry;
}

// A texture drawn once, repeated `across` by `along` times over whatever wears it.
export function tiled(size, draw, across = 1, along = 1) {
  const texture = canvasTex(size, size, draw);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(across, along);
  return texture;
}

// A sign that can be drawn again: the mesh, and redraw(draw) to paint it anew.
export function board(parent, w, h, draw, o) {
  const mesh = sign(parent, w, h, draw, o);
  const texture = mesh.material.map;
  mesh.userData.redraw = (paint) => {
    const canvas = texture.image;
    const pen = canvas.getContext('2d');
    pen.clearRect(0, 0, canvas.width, canvas.height);
    paint(pen, canvas.width, canvas.height);
    texture.needsUpdate = true;
  };
  return mesh;
}

// Rows of the series' square lit keys on a black face, some lit and some dark: `seed` picks
// their colours and which are lit.
export function keys(seed, rows = 3, cols = 10, back = '#0B0D10') {
  const hues = ['#E8402E', '#F5B323', '#F2E35B', '#4FC36B', '#3F8FE0', '#F1EFE6'];
  return (pen, w, h) => {
    pen.fillStyle = back;
    pen.fillRect(0, 0, w, h);
    const cw = w / cols;
    const rh = h / rows;
    const size = Math.min(cw, rh) * 0.62;
    for (let r = 0; r < rows; r += 1) {
      const hue = hues[Math.floor(hash(seed * 3 + r) * hues.length)];
      for (let c = 0; c < cols; c += 1) {
        const k = hash(seed * 31 + r * 7 + c);
        pen.fillStyle = k < 0.25 ? hues[Math.floor(hash(seed + r * 13 + c * 3) * hues.length)] : hue;
        pen.globalAlpha = k > 0.45 ? 1 : 0.3;
        pen.fillRect(c * cw + (cw - size) / 2, r * rh + (rh - size) / 2, size, size);
      }
    }
    pen.globalAlpha = 1;
  };
}

// Deck plates: dark blue-grey squares with lighter seams and a bolt at each corner.
function plates(pen, w, h) {
  pen.fillStyle = '#2D343C';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i += 1) {
    pen.fillStyle = i % 2 ? '#323A43' : '#2A3138';
    pen.fillRect((i % 2) * w / 2, Math.floor(i / 2) * h / 2, w / 2, h / 2);
  }
  pen.strokeStyle = '#4A545E';
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, w / 2 - 3, h / 2 - 3);
  pen.strokeRect(w / 2 + 1.5, 1.5, w / 2 - 3, h / 2 - 3);
  pen.strokeRect(1.5, h / 2 + 1.5, w / 2 - 3, h / 2 - 3);
  pen.strokeRect(w / 2 + 1.5, h / 2 + 1.5, w / 2 - 3, h / 2 - 3);
  pen.fillStyle = '#5D6873';
  for (const x of [8, w / 2 - 8, w / 2 + 8, w - 8]) for (const y of [8, h / 2 - 8, h / 2 + 8, h - 8]) pen.fillRect(x - 2, y - 2, 4, 4);
}

// A board of the series' dials and level gauges over a row of keys.
function gauges(seed, painted = true) {
  return (pen, w, h) => {
    pen.fillStyle = '#16191D';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#59626B';
    pen.lineWidth = 4;
    pen.strokeRect(6, 6, w - 12, h - 12);
    const dials = 3;
    for (let i = 0; i < dials; i += 1) {
      const cx = w * (0.18 + i * 0.22);
      const cy = h * 0.32;
      const r = h * 0.17;
      pen.fillStyle = '#E9E4D2';
      pen.beginPath();
      pen.arc(cx, cy, r, 0, TAU);
      pen.fill();
      pen.strokeStyle = '#1B1B1B';
      pen.lineWidth = 2;
      for (let k = 0; k <= 10; k += 1) {
        const a = Math.PI * (0.8 + k * 0.14);
        pen.beginPath();
        pen.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
        pen.lineTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95);
        pen.stroke();
      }
      if (!painted) continue;
      const a = Math.PI * (0.85 + hash(seed + i) * 1.3);
      pen.strokeStyle = '#C8241C';
      pen.lineWidth = 4;
      pen.beginPath();
      pen.moveTo(cx, cy);
      pen.lineTo(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85);
      pen.stroke();
    }
    for (let i = 0; i < 4; i += 1) {
      const x = w * (0.76 + i * 0.05);
      pen.fillStyle = '#05070A';
      pen.fillRect(x, h * 0.12, w * 0.03, h * 0.44);
      const level = 0.3 + hash(seed * 5 + i) * 0.65;
      pen.fillStyle = i % 2 ? '#4FC36B' : '#F5B323';
      pen.fillRect(x, h * (0.56 - 0.44 * level), w * 0.03, h * 0.44 * level);
    }
    keys(seed + 3, 2, 14, '#16191D')(pen, w, h * 0.3);
    pen.save();
    pen.translate(0, h * 0.62);
    keys(seed + 9, 2, 14, '#16191D')(pen, w, h * 0.34);
    pen.restore();
  };
}

// The Jefferies tube's walls: circuit cards in rows, each with its lit parts; `lampsOnly` draws
// those alone on black, which is what glows.
function circuits(pen, w, h, lampsOnly = false) {
  pen.fillStyle = lampsOnly ? '#000000' : '#1C2026';
  pen.fillRect(0, 0, w, h);
  const hues = ['#C93A2B', '#E8A62A', '#3E9C5A', '#3576C2', '#D9D2BE'];
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const x = c * (w / 3) + 5;
      const y = r * (h / 2) + 5;
      const cw = w / 3 - 10;
      const ch = h / 2 - 10;
      pen.fillStyle = lampsOnly ? '#000000' : '#3A424B';
      pen.fillRect(x, y, cw, ch);
      pen.fillStyle = hues[Math.floor(hash(r * 11 + c) * hues.length)];
      pen.globalAlpha = 0.85;
      pen.fillRect(x + cw * 0.1, y + ch * 0.15, cw * (0.3 + hash(r + c * 5) * 0.5), ch * 0.25);
      pen.globalAlpha = 0.6;
      pen.fillRect(x + cw * 0.1, y + ch * 0.55, cw * 0.8, ch * 0.08);
      pen.fillRect(x + cw * 0.1, y + ch * 0.72, cw * 0.5, ch * 0.08);
      pen.globalAlpha = 1;
    }
  }
}

// A placard in the series' lettering: pale words on a dark plate.
export function placard(words, color = '#E9E2C8', back = '#1E2329') {
  return (pen, w, h) => {
    pen.fillStyle = back;
    pen.fillRect(0, 0, w, h);
    text(pen, words, w / 2, h * 0.7, { font: fitFont(pen, words, w * 0.9, Math.round(h * 0.62), FACE, 700, 2), color, align: 'center', track: '2px' });
  };
}

// What the engines are doing, by the ship's phase.
const ENGINES = {
  docked: ['STANDING BY', 'ENGINES IDLE IN THE HANGAR', 0.2],
  lift: ['IMPULSE', 'CLEARING THE HANGAR', 0.45],
  jump: ['WARP', 'WARP DRIVE ENGAGED', 1],
  vortex: ['WARP', 'WARP DRIVE ENGAGED', 1],
  drop: ['IMPULSE', 'DROPPING OUT OF WARP', 0.55],
  land: ['IMPULSE', 'SETTLING ON THE BERTH', 0.35],
  orbit: ['STANDARD ORBIT', 'HOLDING ORBIT', 0.3],
};

// The board over the chief engineer's station: the engines' state, and a level for each of the
// two nacelles and the intermix.
function engineBoard(phase) {
  const [state, line, level] = ENGINES[phase] ?? ENGINES.docked;
  return (pen, w, h) => {
    pen.fillStyle = '#121519';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#C8352B';
    pen.lineWidth = 6;
    pen.strokeRect(8, 8, w - 16, h - 16);
    text(pen, 'WARP DRIVE', w * 0.06, h * 0.2, { font: `700 ${Math.round(h * 0.11)}px ${FACE}`, color: '#E9E2C8', track: '3px' });
    text(pen, state, w * 0.06, h * 0.4, { font: fitFont(pen, state, w * 0.5, Math.round(h * 0.15), FACE, 700, 2), color: phase === 'jump' || phase === 'vortex' ? '#FFB14A' : '#7FD48E', track: '2px' });
    text(pen, line, w * 0.06, h * 0.52, { font: fitFont(pen, line, w * 0.5, Math.round(h * 0.06), FACE, 600, 1), color: '#9AA4AE', track: '1px' });
    const names = ['PORT', 'STBD', 'INTERMIX'];
    names.forEach((name, i) => {
      const x = w * (0.64 + i * 0.11);
      pen.fillStyle = '#05070A';
      pen.fillRect(x, h * 0.14, w * 0.07, h * 0.62);
      const k = Math.min(1, level * (i === 2 ? 1 : 0.92));
      pen.fillStyle = k > 0.8 ? '#FF9A3A' : '#4FC36B';
      pen.fillRect(x, h * (0.76 - 0.62 * k), w * 0.07, h * 0.62 * k);
      text(pen, name, x + w * 0.035, h * 0.86, { font: `700 ${Math.round(h * 0.055)}px ${FACE}`, color: '#B8C0C8', align: 'center' });
    });
    pen.save();
    pen.translate(w * 0.04, h * 0.66);
    keys(43, 2, 10, '#121519')(pen, w * 0.54, h * 0.26);
    pen.restore();
  };
}

// A part on its own, not in a pile: a box with soft edges where they would show.
function fitting(parent, w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(softens(material, Math.min(w, h, d)) ? softBox(w, h, d) : new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

const ceiling = Y + PLANT.height;
const span = FORE - PLANT.aft;
const middle = (PLANT.aft + FORE) / 2;
const steel = std('#526267', { rough: 0.4, metal: 0.28 });
const edgeSteel = std('#6B7C7B', { rough: 0.34, metal: 0.38 });
const blackSteel = std('#243136', { rough: 0.55, metal: 0.22 });
const tealPipe = std('#286C74', { rough: 0.31, metal: 0.32 });
const paleTank = std('#93A49C', { rough: 0.43, metal: 0.25 });
const yellow = std('#C59D41', { rough: 0.49, metal: 0.17 });
const flange = std('#A8462D', { rough: 0.47, metal: 0.24 });
const amber = basic('#F8C381');
const white = basic('#C2DEDB');
const red = basic('#E43C2D');

function painted(color, draw, across, along, options = {}) {
  const mat = std(color, options);
  mat.map = tiled(256, draw, across, along);
  return mat;
}

function grate(pen, w, h) {
  pen.fillStyle = '#161E22';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i += 1) {
    pen.fillStyle = '#626C6B';
    pen.fillRect(i * w / 16, 0, 2, h);
    pen.fillStyle = '#3A4648';
    pen.fillRect(0, i * h / 16, w, 3);
  }
  for (let i = 0; i < 4; i += 1) {
    pen.fillStyle = '#818D8B';
    pen.fillRect(i * w / 4, 0, 4, h);
    pen.fillRect(0, i * h / 4, w, 4);
  }
}

function perforations(pen, w, h) {
  const shade = pen.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, '#72969F');
  shade.addColorStop(0.48, '#416E80');
  shade.addColorStop(1, '#254650');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  for (let row = 0; row < 27; row += 1) {
    for (let col = -1; col < 24; col += 1) {
      const x = (col + (row % 2) * 0.5) * w / 24;
      const y = (row + 0.25) * h / 27;
      pen.fillStyle = '#8DB0B7';
      pen.fillRect(x, y + 2, 4.5, 3.5);
      pen.fillStyle = '#132B33';
      pen.fillRect(x, y, 4.5, 3.5);
    }
  }
}

function seamSkin(pen, w, h) {
  const gradient = pen.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, '#657475');
  gradient.addColorStop(0.06, '#D2D9CD');
  gradient.addColorStop(0.26, '#B0B7A8');
  gradient.addColorStop(0.75, '#939E95');
  gradient.addColorStop(1, '#79877E');
  pen.fillStyle = gradient;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#73827B';
  pen.fillRect(0, 0, 2, h);
  for (let i = 0; i < 400; i += 1) {
    pen.fillStyle = i % 2 ? 'rgba(40,49,43,0.15)' : 'rgba(220,225,211,0.18)';
    pen.fillRect(hash(i * 7.1) * w, hash(i * 3.4 + 2) * h, 1 + hash(i * 11.9) * 5, 1);
  }
}

function pipe(heap, material, points, radius, turns = 18, sides = 10) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  heap.put(material, () => new THREE.TubeGeometry(curve, Math.round(turns * 1.25), radius, Math.max(sides, 16), false));
}

function rail(heap, from, to, material = yellow, posts = 3) {
  const [x, y, z] = from;
  const bar = (a, b, radius) => {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const direction = end.clone().sub(start);
    const section = new THREE.CylinderGeometry(radius, radius, direction.length(), 12, 1, true);
    section.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
    heap.put(material, section, start.lerp(end, 0.5).toArray());
  };
  for (const h of [0.56, 1.04]) {
    bar([x, y + h, z], [to[0], to[1] + h, to[2]], 0.033);
  }
  for (let i = 0; i < posts; i += 1) {
    const a = i / (posts - 1);
    const at = from.map((n, j) => n + a * (to[j] - n));
    bar(at, [at[0], at[1] + 1.04, at[2]], 0.03);
  }
}

// The walls' enamelled panels, four high in every bay between the ribs, 20 mm proud of the wall and
// a hand's breadth clear of the doors and the Jefferies tube.
const enamel = std('#26353A', { rough: 0.45, metal: 0.12 });
function panelling(heap, tube) {
  const tall = (PLANT.height - 0.3) / 4;
  const bay = (from, to, place) => {
    const count = Math.max(1, Math.round((to - from) / 1.6));
    const wide = (to - from) / count;
    for (let i = 0; i < count; i += 1) for (let k = 0; k < 4; k += 1) place(from + (i + 0.5) * wide, Y + 0.16 + (k + 0.5) * tall, wide - 0.03);
  };
  const high = tall - 0.03;
  bay(-PLANT.half + 0.3, PLANT.half - 0.3, (x, y, w) => heap.box(enamel, w, high, 0.05, [x, y, PLANT.aft + 0.075]));
  for (const s of [-1, 1]) {
    bay(0.92, PLANT.half - 0.12, (x, y, w) => heap.box(enamel, w, high, 0.05, [s * x, y, FORE - 0.11]));
    const ribs = [PLANT.aft + 1.4, Z - 3.4, Z, FORE - 1.3];
    const bays = [[PLANT.aft + 0.12, ribs[0] - 0.27], [ribs[0] + 0.27, s > 0 ? tube[0] - 0.05 : ribs[1] - 0.27],
      [s > 0 ? tube[1] + 0.05 : ribs[1] + 0.27, ribs[2] - 0.27], [ribs[2] + 0.27, ribs[3] - 0.27], [ribs[3] + 0.27, FORE - 0.14]];
    for (const [a, b] of bays) bay(a, b, (z, y, w) => heap.box(enamel, 0.05, high, w, [s * (PLANT.half - 0.075), y, z]));
  }
}

function shell(zone) {
  const heap = pile(zone, { soft: true });
  const deck = painted('#A7B1AD', plates, 7, 6, { rough: 0.55, metal: 0.18 });
  deck.userData.finish = 'deck';
  const liner = painted('#718588', plates, 3, 1.3, { rough: 0.6 });
  const tray = painted('#606966', grate, 1, 8, { rough: 0.49, metal: 0.26 });
  heap.box(deck, PLANT.half * 2, 0.18, span + 0.04, [0, Y - 0.09, middle]);
  heap.box(deck, DOOR.wide, 0.08, 0.9, [X, Y - 0.04, FORE + 0.28]);
  heap.box(blackSteel, PLANT.half * 2, 0.15, span, [0, ceiling + 0.04, middle]);
  const tubeSides = [HATCH.z - TUBE.wide / 2 - 0.09, HATCH.z + TUBE.wide / 2 + 0.09];
  const [tubeFoot, tubeHead] = [TUBE.from, TUBE.to];
  const passY = tubeFoot[1] + (tubeHead[1] - tubeFoot[1]) * (PLANT.half - tubeFoot[0]) / (tubeHead[0] - tubeFoot[0]);
  for (const s of [-1, 1]) {
    const runs = s > 0 ? [[PLANT.aft, tubeSides[0]], [tubeSides[1], FORE]] : [[PLANT.aft, FORE]];
    for (const [a, b] of runs) {
      heap.box(liner, 0.15, PLANT.height, b - a, [s * PLANT.half, Y + PLANT.height / 2, (a + b) / 2]);
    }
    heap.box(liner, PLANT.half - DOOR.wide / 2, PLANT.height, 0.22, [s * (PLANT.half + DOOR.wide / 2) / 2, Y + PLANT.height / 2, FORE]);
    for (const z of [FORE - 1.3, Z, Z - 3.4, PLANT.aft + 1.4]) {
      if (s > 0 && z > tubeSides[0] && z < tubeSides[1]) continue;
      heap.box(blackSteel, 0.45, PLANT.height, 0.5, [s * 8.8, Y + PLANT.height / 2, z]);
      heap.box(edgeSteel, 0.15, PLANT.height, 0.11, [s * 8.54, Y + PLANT.height / 2, z]);
      heap.box(blackSteel, 0.22, 0.6, 0.16, [s * 8.44, Y + 2, z]);
      heap.box(amber, 0.03, 0.35, 0.055, [s * 8.31, Y + 2.04, z]);
    }
  }
  for (const [a, b] of [[Y, passY - 0.13], [passY + TUBE.high + 0.14, ceiling]]) {
    heap.box(liner, 0.15, b - a, tubeSides[1] - tubeSides[0], [PLANT.half, (a + b) / 2, HATCH.z]);
  }
  heap.box(liner, PLANT.half * 2, PLANT.height, 0.15, [0, Y + PLANT.height / 2, PLANT.aft]);
  heap.box(blackSteel, DOOR.wide, PLANT.height - DOOR.high, 0.24, [X, Y + (DOOR.high + PLANT.height) / 2, FORE]);
  for (const s of [-1, 1]) {
    heap.box(edgeSteel, 0.19, DOOR.high + 0.21, 0.26, [s * (DOOR.wide + 0.12) / 2, Y + DOOR.high / 2, FORE - 0.02]);
    heap.box(white, 0.045, DOOR.high * 0.77, 0.018, [s * (DOOR.wide + 0.14) / 2, Y + DOOR.high / 2, FORE - 0.16]);
  }
  heap.box(edgeSteel, DOOR.wide + 0.33, 0.16, 0.28, [X, Y + DOOR.high + 0.08, FORE]);
  for (const s of [-1, 1]) {
    heap.box(blackSteel, 0.61, 0.53, span, [s * 2.8, ceiling - 0.21, middle]);
    heap.box(tray, 0.74, 0.071, span - 0.25, [s * 4.53, ceiling - 0.63, middle]);
    for (const [i, shift] of [-0.20, 0, 0.20].entries()) {
      heap.rod(i === 1 ? edgeSteel : blackSteel, [s * 4.53 + shift, ceiling - 0.75, PLANT.aft + 0.1],
        [s * 4.53 + shift, ceiling - 0.75, FORE - 0.24], 0.041, 6);
    }
    for (const offset of [-0.28, 0.28]) heap.box(steel, 0.054, 0.09, span, [s * 4.53 + offset, ceiling - 0.59, middle]);
  }
  for (let i = 0; i < 6; i += 1) {
    const z = FORE - 0.8 - i * 2.85;
    for (const s of [-1, 1]) {
      heap.box(edgeSteel, 0.36, 0.06, 2.8, [s * 2.8, ceiling - 0.4, z]);
      heap.box(steel, 3.16, 0.13, 1.78, [s * 1.53, ceiling - 0.15, z - 1.1]);
      for (let bar = -1; bar <= 1; bar += 1) {
        heap.box(i % 3 === 2 || bar !== 0 ? steel : white, 0.99, 0.055, 1.55, [s * 1.53 + bar * 1.02, ceiling - 0.22, z - 1.1]);
      }
    }
    heap.box(blackSteel, PLANT.half * 2, 0.48, 0.34, [0, ceiling - 0.27, z]);
    heap.box(steel, PLANT.half * 2, 0.06, 0.53, [0, ceiling - 0.53, z]);
    for (let bolt = -8; bolt <= 8; bolt += 2) {
      heap.cyl(edgeSteel, 0.035, 0.035, 0.048, [bolt, ceiling - 0.54, z - 0.18], [0, 0, 0], 6);
    }
    heap.box(blackSteel, 0.36, 0.14, 0.25, [i % 2 ? -2.8 : 2.8, ceiling - 0.54, z]);
    heap.box(red, 0.23, 0.045, 0.08, [i % 2 ? -2.8 : 2.8, ceiling - 0.62, z]);
    for (const s of [-1, 1]) {
      heap.box(blackSteel, 0.31, 0.39, 0.26, [s * 4.53, ceiling - 0.76, z]);
      heap.box(blackSteel, 0.22, 0.44, 0.13, [s * 6.4, ceiling - 0.81, z]);
      heap.box(i % 3 ? amber : red, 0.083, 0.27, 0.04, [s * 6.4, ceiling - 0.86, z + 0.071]);
      heap.box(blackSteel, 0.16, 0.21, 0.31, [s * 2.8, ceiling - 0.75, z - 0.94]);
      heap.box(i % 2 ? red : amber, 0.069, 0.033, 0.18, [s * 2.8, ceiling - 0.871, z - 0.94]);
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const x = s * (5.7 + 0.26 * i);
      const y = ceiling - 0.78 - 0.17 * i;
      pipe(heap, i === 1 ? edgeSteel : blackSteel, [[x, Y + 1.2, PLANT.aft + 0.48], [x, y - 0.7, PLANT.aft + 0.48], [x, y, PLANT.aft + 1.2], [x, y, FORE - 0.35]], 0.08);
    }
  }
  // The old maintenance sill is inside a projecting steel service enclosure.
  for (const s of [-1, 1]) {
    heap.box(liner, 0.22, 3.25, 0.85, [PORT + 0.07, Y + 1.62, HATCH.z + s * 0.98]);
    heap.box(steel, 0.24, 3.28, 0.16, [PORT - 0.06, Y + 1.64, HATCH.z + s * (HATCH.wide / 2 + 0.04)]);
    heap.box(amber, 0.018, 0.55, 0.045, [PORT - 0.19, Y + 1.85, HATCH.z + s * 0.68]);
  }
  heap.box(steel, 0.24, 0.73, HATCH.wide + 0.2, [PORT + 0.02, Y + 2.77, HATCH.z]);
  heap.box(blackSteel, 1.62, 0.15, 2.98, [PORT + 0.59, Y + 3.24, HATCH.z]);
  heap.box(liner, 1.5, 3.21, 0.16, [PORT + 0.69, Y + 1.6, HATCH.z - 1.42]);
  heap.box(liner, 1.5, 3.21, 0.16, [PORT + 0.69, Y + 1.6, HATCH.z + 1.42]);
  for (const x of [-2.6, 2.6]) {
    heap.box(yellow, 0.045, 0.008, 4.35, [x, Y + 0.004, FORE - 3.15]);
    heap.box(blackSteel, 0.19, 0.012, 4.35, [x + Math.sign(x) * 0.2, Y + 0.004, FORE - 3.15]);
  }
  rail(heap, [-3.65, Y, RAIL - 0.1], [3.65, Y, RAIL - 0.1], edgeSteel, 6);
  panelling(heap, tubeSides);
  heap.done();
}

function pressureVessels(zone) {
  const heap = pile(zone, { soft: true });
  const skin = painted('#D3E0D3', seamSkin, 10, 2, { rough: 0.39, metal: 0.24 });
  const filterSkin = painted('#C5DCDF', perforations, 5, 1, { rough: 0.42, metal: 0.28 });
  for (const [i, { at: [x, z], r }] of PLANT.tanks.entries()) {
    const rimY = Y + (i === 0 ? 1.63 : 2.04);
    heap.cyl(blackSteel, r - 0.1, r + 0.02, 0.18, [x, Y + 0.1, z], [0, 0, 0], 32);
    heap.cyl(skin, r, r, rimY - Y - 0.18, [x, (rimY + Y + 0.18) / 2, z], [0, 0, 0], 36);
    const profile = [[0, 0.64], [0.18, 0.63], [0.44, 0.58], [0.66, 0.48], [0.84, 0.31], [0.95, 0.14], [1, 0]]
      .reverse().map(([u, v]) => new THREE.Vector2(u * r, v));
    heap.put(paleTank, () => new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(14), 60), [x, rimY, z]);
    heap.cyl(edgeSteel, r + 0.035, r + 0.035, 0.08, [x, rimY + 0.02, z], [0, 0, 0], 36);
    heap.cyl(edgeSteel, 0.57, 0.67, 0.12, [x, rimY + 0.63, z], [0, 0, 0], 20);
    heap.cyl(blackSteel, 0.42, 0.51, 0.08, [x, rimY + 0.72, z], [0, 0, 0], 18);
    for (let n = 0; n < 18; n += 1) {
      const a = TAU * n / 18;
      heap.cyl(blackSteel, 0.033, 0.033, 0.028, [x + 0.52 * Math.cos(a), rimY + 0.697, z + 0.52 * Math.sin(a)], [0, 0, 0], 6);
    }
    const sx = Math.sign(x);
    pipe(heap, edgeSteel, [[x, rimY + 0.8, z], [x, rimY + 1.1, z], [x + sx * 0.4, rimY + 1.5, z], [x + sx * 2.2, rimY + 1.5, z], [x + sx * 2.65, rimY + 1.22, z], [x + sx * 2.65, Y + 0.2, z]], 0.155, 22);
    sign(zone, 0.61, 0.16, placard(i === 0 ? 'RESERVOIR 01' : 'RESERVOIR 02', '#26271F', '#AD9464'), { x, y: rimY - 0.32, z: z + r + 0.015, ppm: 240 });
  }
  const { at: [x, z], r, height } = PLANT.filter;
  heap.cyl(blackSteel, r + 0.04, r + 0.075, 0.31, [x, Y + 0.16, z], [0, 0, 0], 40);
  for (let i = 0; i < 5; i += 1) {
    const y = Y + 0.32 + i * 0.75;
    heap.cyl(filterSkin, r, r, 0.75, [x, y + 0.375, z], [0, 0, 0], 40);
    heap.cyl(edgeSteel, r + 0.031, r + 0.036, 0.097, [x, y, z], [0, 0, 0], 40);
  }
  heap.cyl(paleTank, r * 0.82, r + 0.03, 0.24, [x, Y + height - 0.24, z], [0, 0, 0], 40);
  heap.cyl(edgeSteel, r * 0.63, r * 0.82, 0.12, [x, Y + height - 0.06, z], [0, 0, 0], 32);
  for (const a of [-1.7, -0.18, 1.35, 3.0]) {
    const cx = x + Math.sin(a) * r;
    const cz = z + Math.cos(a) * r;
    heap.box(steel, 0.075, 3.74, 0.07, [cx, Y + 2.17, cz], [0, a, 0]);
    heap.box(edgeSteel, 0.035, 3.72, 0.02, [cx + Math.sin(a) * 0.044, Y + 2.17, cz + Math.cos(a) * 0.044], [0, a, 0]);
  }
  heap.done();
}

function valve(heap, x, y, z, turn, material) {
  const radius = 0.2;
  heap.put(material, () => new THREE.TorusGeometry(radius, 0.021, 10, 32), [x, y, z], [0, turn, 0]);
  for (let i = 0; i < 3; i += 1) {
    const a = TAU * i / 3;
    const h = radius * Math.cos(a);
    heap.rod(material, [x, y, z], [x + h * Math.cos(turn), y + radius * Math.sin(a), z - h * Math.sin(turn)], 0.014, 5);
  }
  heap.cyl(edgeSteel, 0.048, 0.048, 0.085, [x, y, z], [Math.PI / 2, 0, -turn], 10);
}

function flowTexture(pen, w, h) {
  pen.fillStyle = 'rgba(22,66,79,0.37)';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 36; i += 1) {
    const x = hash(i * 71 + 9) * w;
    const y = hash(i * 13 + 61) * h;
    const radius = 9 + hash(i * 17 + 31) * 31;
    pen.save();
    pen.translate(x, y);
    pen.rotate(-0.16 + Math.sin(i * 7.82) * 0.33);
    pen.scale(0.33 + hash(i * 41) * 0.7, 1.36);
    const eddy = pen.createRadialGradient(0, 0, 0, 0, 0, radius);
    eddy.addColorStop(0, i % 3 ? 'rgba(164,233,226,0.38)' : 'rgba(8,43,62,0.74)');
    eddy.addColorStop(0.61, i % 3 ? 'rgba(79,168,178,0.36)' : 'rgba(17,65,75,0.43)');
    eddy.addColorStop(1, 'rgba(3,26,25,0)');
    pen.fillStyle = eddy;
    pen.fillRect(-radius, -radius, radius * 2, radius * 2);
    pen.restore();
  }
  for (let i = 0; i < 73; i += 1) {
    const x = hash(i * 73 + 21) * w;
    const y = hash(i * 11 + 23) * h;
    const length = 8 + hash(i * 9 + 3) * 63;
    pen.strokeStyle = i % 4 === 0 ? 'rgba(222,252,250,0.57)' : 'rgba(128,217,219,0.24)';
    pen.lineWidth = 0.7 + hash(i * 19 + 9) * 2;
    for (const d of [-h, 0, h]) {
      pen.beginPath();
      pen.moveTo(x, y + d);
      pen.bezierCurveTo(x + 6, y + d + length * 0.31, x - 7, y + d + length * 0.76, x + 4, y + d + length);
      pen.stroke();
    }
  }
  for (let i = 0; i < 62; i += 1) {
    pen.strokeStyle = 'rgba(192,246,243,0.39)';
    pen.lineWidth = 1;
    pen.beginPath();
    pen.arc(hash(i * 7 + 3) * w, hash(i * 5 + 1) * h, 0.8 + hash(i * 3 + 5) * 2, 0, TAU);
    pen.stroke();
  }
}

function coolant(zone, own) {
  const heap = pile(zone, { soft: true });
  const { at: [x, z], diameter, span: length } = PLANT.coolant;
  const r = diameter / 2;
  const y = Y + 0.83;
  const along = [0, 0, Math.PI / 2];
  const flow = tiled(256, flowTexture, 2, 2.3);
  const water = basic('#B2ECE9', { opacity: 0.88, side: THREE.DoubleSide, depthWrite: false });
  water.map = flow;
  own.flow = flow;
  const glass = basic('#96C9D0', { opacity: 0.13, depthWrite: false });
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(r, r, length, 56, 1, true), glass);
  outer.position.set(x, y, z);
  outer.rotation.z = Math.PI / 2;
  outer.renderOrder = 4;
  zone.add(outer);
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.91, r * 0.91, length - 0.04, 48, 1, true), water);
  liquid.position.set(x, y - 0.014, z);
  liquid.rotation.z = Math.PI / 2;
  liquid.renderOrder = 3;
  zone.add(liquid);
  const tint = basic('#88DFE0', { opacity: 0.24, depthWrite: false });
  const streak = basic('#D5F1E9', { opacity: 0.58, depthWrite: false });
  for (const [a, m, width] of [[0.55, tint, 0.023], [0.7, streak, 0.009], [1.12, tint, 0.014], [2.12, streak, 0.008]]) {
    heap.rod(m, [x - length / 2, y + r * Math.sin(a), z + r * Math.cos(a)], [x + length / 2, y + r * Math.sin(a), z + r * Math.cos(a)], width, 4);
  }
  for (const s of [-1, 1]) {
    const end = x + s * length / 2;
    heap.cyl(flange, r + 0.115, r + 0.115, 0.15, [end, y, z], along, 28);
    heap.cyl(edgeSteel, r + 0.06, r + 0.06, 0.055, [end - s * 0.1, y, z], along, 28);
    heap.cyl(blackSteel, r - 0.035, r - 0.035, 0.4, [end + s * 0.2, y, z], along, 20);
    heap.cyl(flange, r + 0.045, r + 0.045, 0.055, [end + s * 0.41, y, z], along, 24);
    for (let i = 0; i < 12; i += 1) {
      const a = TAU * i / 12;
      heap.cyl(edgeSteel, 0.028, 0.028, 0.19, [end, y + Math.sin(a) * (r + 0.076), z + Math.cos(a) * (r + 0.076)], along, 6);
    }
    heap.box(blackSteel, 0.38, 0.12, 0.97, [end, Y + 0.06, z]);
    heap.box(steel, 0.17, 0.56, 0.41, [end, Y + 0.37, z]);
  }
  // The red instrument cage, counter and finned valve actuator share the tube's skid.
  const cx = x + length / 2 + 0.51;
  heap.box(steel, 0.54, 1.14, 0.56, [cx, Y + 0.57, z]);
  heap.box(blackSteel, 0.69, 0.71, 0.53, [cx, Y + 1.44, z]);
  for (const s of [-1, 1]) {
    heap.box(flange, 0.071, 0.72, 0.56, [cx + s * 0.33, Y + 1.44, z]);
    heap.box(flange, 0.69, 0.056, 0.56, [cx, Y + 1.44 + s * 0.35, z]);
  }
  for (let i = 0; i < 6; i += 1) {
    heap.box(edgeSteel, 0.18, 0.026, 0.06, [cx + 0.16, Y + 0.37 + i * 0.074, z + 0.29]);
    heap.box(blackSteel, 0.13, 0.026, 0.018, [cx - 0.145, Y + 0.37 + i * 0.074, z + 0.29]);
  }
  heap.cyl(edgeSteel, 0.115, 0.115, 0.06, [cx - 0.13, Y + 0.93, z + 0.3], [Math.PI / 2, 0, 0], 16);
  heap.cyl(blackSteel, 0.083, 0.083, 0.062, [cx - 0.13, Y + 0.93, z + 0.315], [Math.PI / 2, 0, 0], 14);
  heap.done();
  sign(zone, 0.56, 0.61, (pen, w, h) => {
    pen.fillStyle = '#182932';
    pen.fillRect(0, 0, w, h);
    text(pen, 'FLOW / 03', w / 2, h * 0.19, { font: fitFont(pen, 'FLOW / 03', w * 0.8, h * 0.115, FACE, 700), color: '#B1C2B9', align: 'center' });
    text(pen, '88', w / 2, h * 0.69, { font: `700 ${Math.round(h * 0.55)}px monospace`, color: '#DEC180', align: 'center' });
    pen.fillStyle = '#719DAD';
    for (let i = 0; i < 5; i += 1) pen.fillRect(w * (0.18 + i * 0.14), h * 0.82, w * 0.08, h * 0.04);
  }, { x: cx, y: Y + 1.44, z: z + 0.282, ppm: 320 });
}

function machinery(zone) {
  const heap = pile(zone, { soft: true });
  const z = PLANT.coolant.at[1] - 0.73;
  pipe(heap, tealPipe, [[-4.13, Y + 2.37, z], [-2.3, Y + 2.37, z], [-1.95, Y + 2.79, z], [-1.95, Y + 4.22, z], [-1.55, Y + 4.73, z], [0.85, Y + 4.73, z]], 0.17, 26);
  pipe(heap, tealPipe, [[-0.26, Y + 0.18, z], [-0.26, Y + 3.93, z], [0.23, Y + 4.3, z], [2.75, Y + 4.3, z], [3.11, Y + 4.78, z], [3.11, Y + 4.78, z - 2.5]], 0.19, 28);
  pipe(heap, edgeSteel, [[-4.3, Y + 1.97, z - 0.29], [0.47, Y + 1.97, z - 0.29], [0.86, Y + 2.38, z - 0.29], [0.86, Y + 5.84, z - 0.29], [1.42, Y + 6.18, z - 0.29]], 0.085, 22);
  for (const [x, h] of [[-0.26, 1.77], [-1.95, 3.56], [2.52, 4.3]]) {
    heap.cyl(edgeSteel, 0.22, 0.22, 0.08, [x, Y + h, z], [0, 0, x === 2.52 ? Math.PI / 2 : 0], 14);
    heap.cyl(tealPipe, 0.12, 0.12, 0.33, [x, Y + h, z + 0.18], [Math.PI / 2, 0, 0], 12);
    valve(heap, x, Y + h, z + 0.35, 0, h > 4 ? yellow : edgeSteel);
  }
  for (const x of [-2.55, 2.58]) {
    heap.box(steel, 0.14, 5.44, 0.17, [x, Y + 2.72, z - 0.36]);
    heap.box(edgeSteel, 0.32, 0.09, 0.34, [x, Y + 0.045, z - 0.36]);
    heap.box(amber, 0.06, 0.25, 0.045, [x, Y + 3.7, z - 0.255]);
  }
  heap.box(steel, 5.28, 0.16, 0.18, [0, Y + 3.2, z - 0.36]);
  heap.box(blackSteel, 4.47, 0.15, 0.27, [0, Y + 5.34, z - 0.36]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i += 1) {
      const x = s * (3.4 + 0.44 * i);
      const end = Y + 5.16 + (i % 3) * 0.33;
      const back = PLANT.aft + 0.42 + 0.14 * (i % 2);
      pipe(heap, i % 3 === 1 ? edgeSteel : tealPipe, [[x, Y + 0.1, back], [x, end - 0.34, back], [x, end, back + 0.38], [x, end, back + 2.7 + i * 0.28]], 0.117, 15, 9);
      for (const h of [0.36, 1.48, 3.7, 4.45]) {
        heap.cyl(edgeSteel, 0.157, 0.157, 0.054, [x, Y + h, back], [0, 0, 0], 12);
      }
      if (i % 2 === 0) valve(heap, x, Y + 1.55, back + 0.15, 0, yellow);
    }
  }
  heap.box(blackSteel, 2.02, 4.45, 0.62, [0, Y + 2.23, PLANT.aft + 0.56]);
  for (let k = 0; k < 6; k += 1) {
    const x = (k - 2.5) * 0.27;
    heap.box(steel, 0.20, 3.8, 0.15, [x, Y + 2.25, PLANT.aft + 0.92]);
    heap.box(k % 2 ? white : amber, 0.052, 0.22, 0.018, [x, Y + 2.7, PLANT.aft + 1.0]);
  }
  heap.done();
}

const NEEDLE = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0, 0);
const needleLook = basic('#C8241C');
function needles(zone, swung, at, turn, w, h) {
  const across = [Math.cos(turn), -Math.sin(turn)];
  const out = [Math.sin(turn), Math.cos(turn)];
  for (let i = 0; i < 3; i += 1) {
    const u = (0.18 + i * 0.22 - 0.5) * w;
    const pivot = new THREE.Group();
    pivot.position.set(at[0] + across[0] * u + out[0] * 0.012, at[1] + (0.5 - 0.32) * h, at[2] + across[1] * u + out[1] * 0.012);
    pivot.rotation.y = turn;
    zone.add(pivot);
    const needle = new THREE.Mesh(NEEDLE, needleLook);
    needle.scale.set(0.17 * h * 0.85, 0.012, 0.006);
    pivot.add(needle);
    swung.push({ needle, seed: hash(swung.length + 3) });
  }
}

// The bank of consoles down the port side: three desks with sloping faces of lit keys, and a
// board of dials and gauges on the wall over each.
function consoles(zone, own) {
  own.swung = [];
  const heap = pile(zone, { soft: true });
  const body = std('#6E7881', { rough: 0.7 });
  const trim = std('#2C3238', { rough: 0.6 });
  const slope = 0.5;
  for (let i = 0; i < 3; i += 1) {
    const z = Z - 0.75 + i * 2.35;
    heap.box(steel, 0.34, 2.24, 2.22, [PORT + 0.14, Y + 1.44, z]);
    heap.box(edgeSteel, 0.04, 0.12, 2.13, [PORT - 0.039, Y + 2.54, z]);
    heap.box(blackSteel, 0.04, 1.18, 2.08, [PORT - 0.046, Y + 1.85, z]);
    heap.box(body, 0.75, 0.82, 2.2, [PORT - 0.4, Y + 0.41, z]);
    heap.box(trim, 0.8, 0.06, 2.24, [PORT - 0.42, Y + 0.85, z]);
    heap.box(trim, 0.06, 0.14, 2.2, [PORT - 0.78, Y + 0.07, z]);
    for (const dz of [-0.75, 0, 0.75]) heap.box(trim, 0.02, 0.5, 0.6, [PORT - 0.785, Y + 0.45, z + dz]);
    const face = sign(zone, 2.1, 0.5, keys(10 + i, 3, 14), { ppm: 260 });
    face.position.set(PORT - 0.47, Y + 0.97, z);
    face.lookAt(PORT - 0.47 - Math.sin(slope), Y + 0.97 + Math.cos(slope), z);
    heap.box(trim, 0.06, 0.32, 2.2, [PORT - 0.25, Y + 1.04, z], [0, 0, 0.35]);
    sign(zone, 2.0, 1.1, gauges(20 + i, false), { x: PORT - 0.069, y: Y + 1.85, z, ry: -Math.PI / 2, ppm: 220 });
    needles(zone, own.swung, [PORT - 0.069, Y + 1.85, z], -Math.PI / 2, 2.0, 1.1);
    // A brushed bezel round the board, cheeks at the ends of the keys, and a pull on every door.
    for (const s of [-1, 1]) {
      heap.box(edgeSteel, 0.05, 0.045, 2.09, [PORT - 0.078, Y + 1.85 + s * 0.572, z]);
      heap.box(edgeSteel, 0.05, 1.1, 0.045, [PORT - 0.078, Y + 1.85, z + s * 1.022]);
      heap.box(edgeSteel, 0.5, 0.045, 0.04, [PORT - 0.48, Y + 0.975, z + s * 1.075], [0, 0, slope]);
    }
    for (const dz of [-0.75, 0, 0.75]) heap.rod(edgeSteel, [PORT - 0.81, Y + 0.62, z + dz - 0.12], [PORT - 0.81, Y + 0.62, z + dz + 0.12], 0.012);
  }
  heap.done();
}

// The chief engineer's station on the starboard side: a desk of keys with the intermix lever on
// it, and over it the board that says what the engines are doing.
function station(zone, own) {
  const heap = pile(zone, { soft: true });
  const body = std('#66707A', { rough: 0.7 });
  const trim = std('#2C3238', { rough: 0.6 });
  const x = STARBOARD + 0.55;
  heap.box(body, 0.8, 0.9, 2.6, [x, Y + 0.45, Z]);
  heap.box(trim, 0.86, 0.07, 2.66, [x + 0.02, Y + 0.93, Z]);
  heap.box(trim, 0.06, 0.14, 2.6, [x + 0.41, Y + 0.07, Z]);
  for (const dz of [-0.9, 0, 0.9]) heap.box(trim, 0.02, 0.5, 0.7, [x + 0.405, Y + 0.47, Z + dz]);
  heap.box(body, 0.5, 1.6, 2.8, [STARBOARD + 0.25, Y + 1.7, Z]);
  for (const s of [-1, 1]) {
    heap.box(edgeSteel, 0.05, 0.045, 2.69, [STARBOARD + 0.515, Y + 1.95 + s * 0.672, Z]);
    heap.box(edgeSteel, 0.05, 1.3, 0.045, [STARBOARD + 0.515, Y + 1.95, Z + s * 1.322]);
  }
  for (const dz of [-0.9, 0, 0.9]) heap.rod(edgeSteel, [x + 0.43, Y + 0.64, Z + dz - 0.14], [x + 0.43, Y + 0.64, Z + dz + 0.14], 0.012);
  heap.done();
  const face = sign(zone, 2.4, 0.56, keys(55, 3, 16), { ppm: 260 });
  face.position.set(x + 0.08, Y + 1.0, Z);
  face.lookAt(x + 0.08 + Math.sin(0.55), Y + 1.0 + Math.cos(0.55), Z);
  const status = board(zone, 2.6, 1.3, engineBoard('docked'), { x: STARBOARD + 0.52, y: Y + 1.95, z: Z, ry: Math.PI / 2, ppm: 220 });
  status.name = 'engineering-status';
  // The intermix lever: a handle on a pivot at the front of the desk.
  const pivot = new THREE.Group();
  pivot.name = 'engineering-lever';
  pivot.position.set(x + 0.3, Y + 1.0, Z + 0.85);
  zone.add(pivot);
  cyl(pivot, 0.03, 0.03, 0.42, std('#C9CED3', { rough: 0.3, metal: 0.8, flat: false }), 0, 0.21, 0, 20, false);
  const knob = cyl(pivot, 0.06, 0.06, 0.12, std('#C8352B', { rough: 0.4, flat: false }), 0, 0.44, 0, 24, false);
  knob.rotation.z = Math.PI / 2;
  fitting(zone, 0.18, 0.06, 0.22, trim, x + 0.3, Y + 0.99, Z + 0.85);
  own.lever = pivot;
  own.status = status;
}

// The Jefferies tube: the hatch on its hinge, the steep crawlway behind it lined with circuit
// cards, its ladder of rungs, and the junction at the top with the ladder back down.
function jefferies(zone, own) {
  const panel = std('#6B737B', { rough: 0.6, metal: 0.2 });
  const edge = std('#C8352B', { rough: 0.5 });
  const hinge = new THREE.Group();
  hinge.position.set(PORT - 0.03, Y + HATCH.sill, HATCH.z - HATCH.wide / 2);
  zone.add(hinge);
  const leaf = fitting(hinge, 0.06, HATCH.high, HATCH.wide, panel, 0, HATCH.high / 2, HATCH.wide / 2);
  leaf.name = 'engineering-hatch';
  fitting(hinge, 0.07, 0.1, HATCH.wide - 0.1, edge, 0, HATCH.high - 0.12, HATCH.wide / 2);
  fitting(hinge, 0.07, 0.1, HATCH.wide - 0.1, edge, 0, 0.12, HATCH.wide / 2);
  fitting(hinge, 0.09, 0.08, 0.3, std('#B9BEC3', { rough: 0.3, metal: 0.8 }), -0.04, HATCH.high * 0.5, HATCH.wide - 0.18);
  sign(zone, 1.3, 0.2, placard('JEFFERIES TUBE'), { x: PORT - 0.109, y: Y + HATCH.sill + HATCH.high + 0.32, z: HATCH.z, ry: -Math.PI / 2, ppm: 300 });
  own.hatch = hinge;
  // The tube: a floor rising at its slope, and two walls leaning in to meet over it, so it is a
  // triangle seen end on, as tall as the hatch.
  const [fx, fy] = TUBE.from;
  const [tx, ty] = TUBE.to;
  const w = TUBE.wide / 2;
  const top = TUBE.high;
  const along = Math.hypot(tx - fx, ty - fy);
  const heap = pile(zone, { soft: true });
  const cards = std('#FFFFFF', { rough: 0.6, side: THREE.DoubleSide });
  cards.map = tiled(256, circuits, 1, 1);
  cards.emissive.set('#FFFFFF');
  const lampsOnly = (pen, w, h) => circuits(pen, w, h, true);
  cards.emissiveMap = tiled(256, lampsOnly, 1, 1);
  cards.emissiveIntensity = 0.45;
  cards.userData.finish = 'cards';
  const panels = cards.clone();
  panels.map = tiled(256, circuits, 2.4, 2);
  panels.emissiveMap = tiled(256, lampsOnly, 2.4, 2);
  panels.userData.finish = 'cards';
  const floor = std('#30363D', { rough: 0.8, side: THREE.DoubleSide });
  const z = HATCH.z;
  const run = along / 1.2;
  heap.put(floor, () => quad([fx, fy, z + w], [tx, ty, z + w], [tx, ty, z - w], [fx, fy, z - w]));
  heap.put(cards, () => quad([fx, fy, z - w], [tx, ty, z - w], [tx, ty + top, z], [fx, fy + top, z], [[0, 0], [run, 0], [run, 1.6], [0, 1.6]]));
  heap.put(cards, () => quad([fx, fy + top, z], [tx, ty + top, z], [tx, ty, z + w], [fx, fy, z + w], [[0, 1.6], [run, 1.6], [run, 0], [0, 0]]));
  // The short level way through the wall to the foot of the tube.
  heap.box(floor, fx - PORT + 0.05, 0.06, HATCH.wide, [(PORT + fx) / 2, Y + HATCH.sill - 0.02, z]);
  for (const s of [-1, 1]) heap.box(floor, fx - PORT, HATCH.high, 0.05, [(PORT + fx) / 2, Y + HATCH.sill + HATCH.high / 2, z + s * HATCH.wide / 2]);
  heap.box(floor, fx - PORT, 0.05, HATCH.wide, [(PORT + fx) / 2, Y + HATCH.sill + HATCH.high, z]);
  // The ladder up its floor: rungs between two rails.
  const steel = std('#9AA2AA', { rough: 0.35, metal: 0.7 });
  const at = (s, up = 0.1) => [fx + ((tx - fx) * s) / along, fy + ((ty - fy) * s) / along + up];
  for (const side of [-1, 1]) heap.rod(steel, [...at(0.1), z + side * w * 0.55], [...at(along), z + side * w * 0.55], 0.03, 6);
  for (let s = 1.3; s < along - 0.1; s += 0.32) {
    const [x, y] = at(s);
    heap.rod(steel, [x, y, z - w * 0.55], [x, y, z + w * 0.55], 0.022, 6);
  }
  // Six trays of cards out of each wall, down the tube, their front edges lit.
  const slope = Math.atan2(ty - fy, tx - fx);
  const tray = std('#3A4048', { rough: 0.5, metal: 0.3 });
  const edges = [basic('#E8A62A'), basic('#3E9C5A'), basic('#C93A2B')];
  for (const side of [-1, 1]) {
    for (let k = 0; k < 6; k += 1) {
      const [x, y] = at(along * (0.14 + k * 0.13), 0.75);
      const zz = z + side * (w * 0.62 - 0.08);
      heap.box(tray, 0.4, 0.03, 0.2, [x, y, zz], [0, 0, slope]);
      heap.box(edges[(k + (side > 0 ? 1 : 0)) % 3], 0.4, 0.02, 0.01, [x, y + 0.012, zz - side * 0.1], [0, 0, slope]);
      for (let c = 0; c < 3; c += 1) heap.box(cardLook[(k + c) % cardLook.length], 0.006, 0.14, 0.14, [x - 0.12 + c * 0.12, y + 0.08, zz], [0, 0, slope]);
    }
  }
  // Ribs up both walls to the ridge, which carry the cards.
  for (let k = 1; k < 7; k += 1) {
    const [x, y] = at((along * k) / 7, 0);
    for (const side of [-1, 1]) heap.rod(edgeSteel, [x, y, z + side * (w - 0.02)], [x, y + top - 0.03, z], 0.022);
  }
  // The warm lamp under the tube's ridge, halfway up.
  const [mx, my] = at(along * 0.55, 0);
  heap.box(basic('#FFC27A'), 0.5, 0.04, 0.08, [mx, my + top - 0.12, z], [0, 0, slope]);
  glow(zone, '#FFB45A', 1.4, mx, my + top - 0.25, z, 0.65);
  heap.done();
  // The rungs at the foot, which the owner takes hold of to climb.
  const foot = new THREE.Group();
  foot.name = 'engineering-ladder';
  const [bx, by] = at(0.3);
  foot.position.set(bx, by, z);
  zone.add(foot);
  const rungs = pile(foot, { soft: true });
  for (let i = 0; i < 4; i += 1) {
    const [x, y] = at(0.3 + i * 0.32);
    rungs.rod(steel, [x - bx, y - by, -w * 0.55], [x - bx, y - by, w * 0.55], 0.022, 6);
  }
  rungs.done();
  hitBox(foot, '', 0.9, 0.9, 1.0, 0.35, 0.3, 0);
  // The junction at the top: a small square room of circuit cards with the tube's head in one wall.
  const [lx, ly, lz] = LANDING.at;
  const [hx, hz] = LANDING.half;
  const tall = LANDING.tall;
  const room = pile(zone, { soft: true });
  room.box(floor, hx * 2 + 0.3, 0.08, hz * 2 + 0.3, [lx, ly - 0.04, lz]);
  room.box(floor, hx * 2 + 0.3, 0.08, hz * 2 + 0.3, [lx, ly + tall, lz]);
  room.box(panels, 0.08, tall, hz * 2 + 0.3, [lx + hx + 0.15, ly + tall / 2, lz]);
  for (const s of [-1, 1]) room.box(panels, hx * 2 + 0.3, tall, 0.08, [lx, ly + tall / 2, lz + s * (hz + 0.15)]);
  // The wall the tube comes up through, either side of its triangle.
  const wx = lx - hx;
  const edge0 = hz + 0.15;
  room.put(cards, () => quad([wx, ly, lz - edge0], [wx, ly, lz - w], [wx, ly + top, lz], [wx, ly + tall, lz - edge0]));
  room.put(cards, () => quad([wx, ly, lz + w], [wx, ly, lz + edge0], [wx, ly + tall, lz + edge0], [wx, ly + top, lz]));
  // The racks the cards sit in: a steel bar along every gap between them, and a frame round the
  // tube's head.
  const inset = 0.045;
  for (let k = 0; k <= 7; k += 1) {
    const across = 1 - (2 * k) / 7.2;
    // In two lengths where the board of gauges or the placard hangs.
    const lengths = (off, half, low, high) => (Math.abs(off) < half ? [[0, low], [high, tall]] : [[0, tall]]);
    for (const s of [-1, 1]) {
      const x = s * (hx + 0.15) * across;
      for (const [a, b] of lengths(x, s < 0 ? 0.52 : 0, 1.8, 2)) room.box(blackSteel, 0.032, b - a, 0.03, [lx + x, ly + (a + b) / 2, lz + s * (hz + 0.15 - inset)]);
    }
    const z = -(hz + 0.15) * across;
    for (const [a, b] of lengths(z, 0.62, 1.15, 1.66)) room.box(blackSteel, 0.03, b - a, 0.032, [lx + hx + 0.15 - inset, ly + (a + b) / 2, lz + z]);
  }
  for (let k = 0; k <= 4; k += 1) {
    const y = ly + (tall * k) / 4;
    for (const s of [-1, 1]) room.box(blackSteel, hx * 2 + 0.2, 0.036, 0.034, [lx, y, lz + s * (hz + 0.15 - inset)]);
    room.box(blackSteel, 0.034, 0.036, hz * 2 + 0.2, [lx + hx + 0.15 - inset, y, lz]);
  }
  for (const s of [-1, 1]) room.rod(edgeSteel, [wx, ly, lz + s * w], [wx, ly + top, lz], 0.032);
  const benchX = lx + 0.04;
  const benchZ = lz + 0.9;
  room.box(blackSteel, 1.03, 0.82, 0.36, [benchX, ly + 0.42, benchZ]);
  room.box(edgeSteel, 1.13, 0.083, 0.44, [benchX, ly + 0.86, benchZ]);
  room.box(steel, 1.02, 0.41, 0.05, [benchX, ly + 0.57, benchZ - 0.19]);
  for (const x of [-0.27, 0.27]) {
    room.box(blackSteel, 0.32, 0.12, 0.03, [benchX + x, ly + 0.55, benchZ - 0.224]);
    room.box(edgeSteel, 0.19, 0.028, 0.035, [benchX + x, ly + 0.58, benchZ - 0.246]);
  }
  room.box(steel, 0.34, 0.15, 0.16, [benchX + 0.28, ly + 0.98, benchZ + 0.04]);
  room.box(amber, 0.075, 0.026, 0.012, [benchX + 0.26, ly + 0.99, benchZ - 0.049]);
  room.box(edgeSteel, 0.53, 0.08, 0.21, [benchX, ly + 1.81, benchZ + 0.11]);
  room.box(white, 0.43, 0.022, 0.075, [benchX, ly + 1.759, benchZ + 0.09]);
  room.done();
  const head = new THREE.Group();
  head.name = 'engineering-ladder-top';
  head.position.set(wx + 0.12, ly + 0.9, lz);
  zone.add(head);
  for (const s of [-1, 1]) cyl(head, 0.025, 0.025, 1.1, steel, 0, 0, s * 0.45, 14, false);
  cyl(head, 0.022, 0.022, 0.9, steel, 0, 0.5, 0, 14, false).rotation.x = Math.PI / 2;
  sign(zone, 1.2, 0.5, gauges(77), { x: lx + hx + 0.1, y: ly + 1.4, z: lz, ry: -Math.PI / 2, ppm: 200 });
  sign(zone, 1.0, 0.18, placard('JUNCTION 7'), { x: lx, y: ly + 1.9, z: lz - hz - 0.1, ppm: 300 });
  // A tray of cards in the far wall that pulls out.
  const drawer = new THREE.Group();
  drawer.name = 'engineering-junction-tray';
  drawer.position.set(lx + hx + 0.05, ly + 0.85, lz + 0.55);
  zone.add(drawer);
  fitting(drawer, 0.5, 0.04, 0.42, std('#3A4048', { rough: 0.5, metal: 0.3 }), -0.25, 0, 0);
  fitting(drawer, 0.03, 0.12, 0.42, std('#C8352B', { rough: 0.5 }), -0.5, 0.04, 0);
  for (let c = 0; c < 5; c += 1) fitting(drawer, 0.3, 0.12, 0.008, cardLook[c % cardLook.length], -0.25, 0.08, -0.16 + c * 0.08);
  hitBox(drawer, '', 0.6, 0.22, 0.5, -0.25, 0.06, 0);
  own.drawer = drawer;
  // Scotty's tool, left on the junction's floor in the corner.
  const tool = findable(zone, 'find:engineering-scotty-tool', [lx + 0.7, ly, lz - 0.6], [0.4, 0.12, 0.3], 0.5);
  fitting(tool, 0.34, 0.025, 0.05, std('#B9BEC3', { rough: 0.3, metal: 0.8 }), 0, 0.02, 0);
  fitting(tool, 0.08, 0.03, 0.09, std('#2C3238', { rough: 0.6 }), -0.17, 0.02, 0);
  own.toolTip = fitting(tool, 0.03, 0.03, 0.03, basic('#3A2410'), 0.18, 0.02, 0);
}

// The faces of circuit cards in the trays.
const cardLook = ['#2E6B3C', '#7A5A1E', '#2E4E7A', '#6A2E2A'].map((color) => std(color, { rough: 0.6 }));

// The dilithium unit in the middle of the floor: a grey cabinet with two covers that open up on
// the crystals glowing in their cradle.
function dilithium(zone, own) {
  const [ux, uz] = UNIT.at;
  const [hx, hz] = UNIT.half;
  const heap = pile(zone, { soft: true });
  const body = std('#6E7881', { rough: 0.7 });
  const trim = std('#2C3238', { rough: 0.6 });
  const base = UNIT.high - 0.31;
  heap.box(body, hx * 2, base, hz * 2, [ux, Y + base / 2, uz]);
  for (const s of [-1, 1]) {
    heap.box(body, 0.08, 0.31, hz * 2, [ux + s * (hx - 0.04), Y + base + 0.155, uz]);
    heap.box(body, hx * 2 - 0.16, 0.31, 0.07, [ux, Y + base + 0.155, uz + s * (hz - 0.035)]);
  }
  heap.box(trim, hx * 2 + 0.06, 0.06, hz * 2 + 0.06, [ux, Y + 0.03, uz]);
  heap.box(trim, hx * 2 - 0.2, 0.02, hz * 2 - 0.2, [ux, Y + base + 0.04, uz]);
  for (const s of [-1, 1]) heap.box(trim, 0.02, 0.5, hz * 1.4, [ux + s * (hx + 0.005), Y + 0.45, uz]);
  heap.done();
  sign(zone, hx * 1.6, 0.22, keys(91, 2, 12), { x: ux, y: Y + 0.62, z: uz + hz + 0.006, ppm: 260 });
  const crystals = std('#E07AE8', { rough: 0.2, emissive: '#B03ACB', ei: 0.6 });
  const cradle = new THREE.Group();
  cradle.position.set(ux, Y + UNIT.high - 0.26, uz);
  zone.add(cradle);
  for (let i = 0; i < 5; i += 1) {
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.07 + 0.02 * hash(i + 50), 0), crystals);
    crystal.position.set(-0.4 + i * 0.2, 0.04, (hash(i + 60) - 0.5) * 0.2);
    crystal.scale.y = 1.4;
    cradle.add(crystal);
  }
  own.crystals = crystals;
  own.covers = [-1, 1].map((s) => {
    const hinge = new THREE.Group();
    hinge.position.set(ux, Y + UNIT.high, uz + s * hz);
    zone.add(hinge);
    fitting(hinge, hx * 2 - 0.04, 0.03, hz - 0.02, std('#8E98A2', { rough: 0.45, metal: 0.4 }), 0, 0.015, -s * (hz / 2));
    fitting(hinge, 0.3, 0.035, 0.04, trim, 0, 0.035, -s * (hz - 0.08));
    hinge.userData.side = s;
    return hinge;
  });
  hitBox(zone, 'engineering-dilithium', hx * 2 + 0.1, 0.3, hz * 2 + 0.1, ux, Y + UNIT.high, uz);
}

function gallery(zone) {
  const heap = pile(zone, { soft: true });
  const { stair } = PLANT;
  const material = std('#4E5958', { rough: 0.5, metal: 0.3 });
  const iron = std('#4E5958', { rough: 0.5, metal: 0.3 });
  material.userData.finish = 'gallery';
  iron.userData.finish = 'gallery';
  const y = GALLERY.y;
  const [z0, z1] = GALLERY.z;
  const west = STARBOARD + 0.16;
  const east = GALLERY.x + GALLERY.half;
  const mid = (z0 + z1) / 2;
  const [landing, crosswalk, other] = galleries;
  const decks = [{ x: [west, east], z: [crosswalk.z[1], z1] }, { ...landing, z: [stair.z[1], z0] }, crosswalk, other];
  for (const { x: [a, b], z: [c, d] } of decks) {
    const x = (a + b) / 2;
    const z = (c + d) / 2;
    heap.box(material, b - a, 0.085, d - c, [x, y - 0.043, z]);
    heap.box(edgeSteel, 0.07, 0.15, d - c, [a, y - 0.075, z]);
    heap.box(edgeSteel, 0.07, 0.15, d - c, [b, y - 0.075, z]);
    heap.box(steel, b - a, 0.12, 0.12, [x, y - 0.15, c + 0.1]);
    heap.box(steel, b - a, 0.12, 0.12, [x, y - 0.15, d - 0.1]);
  }
  rail(heap, [west, y, z1], [east, y, z1], edgeSteel, 2);
  rail(heap, [west, y, z0], [west, y, z1], edgeSteel);
  rail(heap, [east, y, crosswalk.z[1]], [east, y, LADDER.z - 0.42], edgeSteel, 2);
  rail(heap, [east, y, LADDER.z + 0.42], [east, y, z1], edgeSteel, 2);
  rail(heap, [east, y, crosswalk.z[1]], [crosswalk.x[1], y, crosswalk.z[1]], edgeSteel, 5);
  rail(heap, [west, y, z0], [landing.x[0], y, z0], edgeSteel, 2);
  rail(heap, [landing.x[1], y, z0], [other.x[0], y, z0], edgeSteel, 5);
  for (const x of landing.x) rail(heap, [x, y, stair.z[1]], [x, y, z0], yellow, 2);
  for (const x of other.x) rail(heap, [x, y, other.z[0]], [x, y, other.z[1]], edgeSteel, 5);
  rail(heap, [other.x[0], y, other.z[0]], [other.x[1], y, other.z[0]], edgeSteel, 2);
  for (const [x, z] of [[west, z1], [other.x[1], -152.0], [other.x[1], other.z[0]]]) {
    heap.box(steel, 0.12, 2.33, 0.12, [x, Y + 1.165, z]);
    heap.box(edgeSteel, 0.23, 0.063, 0.23, [x, Y + 0.032, z]);
  }
  const tread = (stair.z[1] - stair.z[0]) / stair.steps;
  const rise = (y - Y) / stair.steps;
  for (let i = 0; i < stair.steps; i += 1) {
    const z = stair.z[0] + (i + 0.5) * tread;
    const stepY = Y + (i + 1) * rise;
    heap.box(iron, stair.width, 0.09, tread + 0.004, [stair.x, stepY - 0.045, z]);
    heap.box(yellow, stair.width, 0.045, 0.055, [stair.x, stepY - 0.018, z - tread / 2 + 0.025]);
  }
  for (const x of landing.x) {
    const low = [x, Y + rise, stair.z[0]];
    const high = [x, y, stair.z[1]];
    rail(heap, low, high, yellow, 4);
    heap.rod(steel, [x, low[1] - 0.15, low[2]], [x, high[1] - 0.2, high[2]], 0.065, 4);
  }
  for (const s of [-1, 1]) {
    heap.rod(flange, [LADDER.x, Y, LADDER.z + s * 0.24], [LADDER.x, y + 1, LADDER.z + s * 0.24], 0.03, 6);
  }
  for (let h = 0.3; h <= y - Y + 0.02; h += 0.3) {
    heap.rod(edgeSteel, [LADDER.x, Y + h, LADDER.z - 0.24], [LADDER.x, Y + h, LADDER.z + 0.24], 0.021, 5);
  }
  heap.done();
  fitting(zone, 0.07, 0.22, 1.28, steel, west - 0.07, y + 1.54, mid);
  sign(zone, 1.2, 0.18, placard('GALLERY / DECK 18'), { x: west - 0.026, y: y + 1.54, z: mid, ry: Math.PI / 2, ppm: 240 });
  hitBox(zone, 'engineering-gallery-ladder', 0.3, 1.8, 0.6, LADDER.x, Y + 1.1, LADDER.z);
  hitBox(zone, 'engineering-gallery-ladder-top', 0.3, 0.9, 0.6, LADDER.x - 0.05, y + 0.5, LADDER.z);
}

// The turbolift's doors in the forward wall, which open as the owner comes to them, and a
// placard over them.
function doors(zone, own) {
  const red = std('#A8322C', { rough: 0.5 });
  own.leaves = [-1, 1].map((s) => {
    const leaf = fitting(zone, DOOR.wide / 2, DOOR.high, 0.06, red, X + s * (DOOR.wide / 4), Y + DOOR.high / 2, FORE);
    leaf.userData.side = s;
    return leaf;
  });
  sign(zone, 1.8, 0.24, placard('MAIN ENGINEERING'), { x: X, y: Y + DOOR.high + 0.5, z: FORE - 0.15, ry: Math.PI, ppm: 300 });
}

// Until the turbolift is built: a lift panel on the transporter room's wall that brings the
// owner here, and one beside these doors that takes them back.
function standIn(zones) {
  const plate = std('#2C3238', { rough: 0.6 });
  const lamp = basic('#E8402E');
  const call = box(zones.transporter, 0.06, 0.5, 0.36, plate, STAND_IN.call[0], STAND_IN.call[1], STAND_IN.call[2], false);
  call.name = 'engineering-standin-call';
  box(call, 0.02, 0.16, 0.16, lamp, -0.04, 0.08, 0, false);
  const back = box(zones.engineering, 0.36, 0.5, 0.06, plate, X + DOOR.wide / 2 + 0.6, Y + 1.3, FORE - 0.15, false);
  back.name = 'engineering-standin-back';
  box(back, 0.16, 0.16, 0.02, lamp, 0, 0.08, -0.04, false);
}

function group(parent, name) {
  const child = new THREE.Group();
  child.name = name;
  parent.add(child);
  return child;
}

function lamp(zone, color, power, reach, at) {
  const light = new THREE.PointLight(color, power, reach, 1.45);
  light.position.set(...at);
  zone.add(light);
  return light;
}

function transferPanel(zone) {
  const [x, y, z] = SHUTTLEBAY.engineering.at;
  const post = new THREE.Group();
  zone.add(post);
  post.position.set(x + 1.27, y, z - 0.95);
  fitting(post, 0.46, 0.08, 0.34, blackSteel, 0, 0.04, 0);
  fitting(post, 0.16, 1.02, 0.19, edgeSteel, 0, 0.55, 0);
  fitting(post, 0.38, 0.38, 0.19, steel, 0, 1.19, 0).name = 'engineering-shuttle-transfer';
  sign(post, 0.33, 0.29, placard('SHUTTLE', '#D1DFDB', '#253438'), { y: 1.2, z: 0.099, ppm: 265 });
  fitting(post, 0.22, 0.025, 0.016, amber, 0, 1.07, 0.104);
}

export function build({ zones }) {
  const zone = zones.engineering;
  const own = { hatchOpen: 0, hatchWant: 0, hatchCount: 0, open: 0, surge: 0, phase: 'docked', last: null };
  const plant = group(zone, 'enterprise-engineering-plant');
  const service = group(zone, 'enterprise-engineering-maintenance');
  const walkways = group(zone, 'enterprise-engineering-galleries');
  shell(plant);
  pressureVessels(plant);
  machinery(plant);
  coolant(plant, own);
  consoles(plant, own);
  station(plant, own);
  jefferies(service, own);
  dilithium(plant, own);
  gallery(walkways);
  doors(plant, own);
  transferPanel(plant);
  if (ALONE) standIn(zones);
  own.run = 0;
  own.lamp = lamp(plant, '#8DDAE1', 16, 6.1, [-0.55, Y + 2.55, Z - 0.9]);
  const lamps = [
    lamp(plant, '#E9AC72', 24, 5.8, [-3.7, Y + 3.24, Z - 7.04]),
    lamp(plant, '#8EBFC4', 24, 6.2, [4.06, Y + 4.32, Z - 5.38]),
    lamp(plant, '#E4D4B5', 24, 7.4, [-2.65, Y + 4.64, Z + 2.5]),
  ];
  own.alert = alarm(lamps);
  alertPanel(plant, own.alert, 1.2, 0.1, X, Y + DOOR.high + 0.85, FORE - 0.17, Math.PI);
  lamp(service, '#F5BC82', 10.5, 5.8, [LANDING.at[0] - 0.8, LANDING.at[1] + LANDING.tall - 0.28, LANDING.at[2]]);
  zone.add(new THREE.HemisphereLight('#A2B7B4', '#455451', 0.55));
  worn(zone, own, [plant, service, walkways]);
  return own;
}

// The plant's metal is worn as the Falcon's rooms are (wear.js): grime gone dark and green-grey in
// the seams of the plates, paint chipped through on the rails and flanges, and over it the grain of
// photographed sets: brushed steel, moulded enamel, diamond plate underfoot. Nothing here glows from
// within but the lamps, the screens, the crystals and the lit parts of the circuit cards. Then the
// room's own shade (shade.js), leaving out what moves: the hatch, the lift's doors, the crystals'
// covers, the drawer, the lever, the needles.
function worn(zone, own, groups) {
  const ship = 'enterprise-engineering';
  palette(ship, {
    sky: new THREE.Color('#3A5357').multiplyScalar(0.5),
    ground: new THREE.Color('#2A3436').multiplyScalar(0.45),
    ahead: new THREE.Color('#7FB4BA').multiplyScalar(0.4),
  });
  // What its wet deck and steel mirror: a dark teal hall, cold white panels overhead, red warning
  // lamps high round it, teal-lit machinery and amber wall lamps at eye height.
  surroundings(ship, mirrorRoom({
    ceiling: [0.02, 0.035, 0.04], floor: [0.005, 0.008, 0.009], walls: [0.05, 0.16, 0.17], bays: 6,
    lamps: [[[5, 5.6, 6], 1.0, 4, 0.01], [[5, 0.4, 0.25], 0.5, 9, 0.004], [[6, 3.6, 1.5], 0.1, 11, 0.004], [[1.2, 4, 4.2], 0.2, 5, 0.03]],
  }));
  const base = { ship, room: ship, ahead: 0, tint: '#E6F2F0', dirt: '#1C2422', scale: 2, grime: 0.9, chips: 0.025, relief: 0.5, bare: '#9AA6A8', contrast: 1.5, mirror: 0.25, fill: 1 };
  // The sets (wear.js SETS), each laid a little larger than life and stronger than photographed, so
  // that its grain shows from across the hall.
  const moulded = { set: 'plastic', setScale: 0.6, setStrength: [2.5, 3.5, 3.5] };
  const brushed = { set: 'metal', setScale: 0.45, setStrength: [2.2, 2, 2.5] };
  const diamond = { set: 'plate', setScale: 0.9, setStrength: [1.6, 1.6, 1.5] };
  const tuned = new Map([
    [steel, { ...brushed, grime: 0.7, chips: 0.02, relief: 0.4, contrast: 1.6, mirror: 0.5 }],
    [blackSteel, { ...brushed, grime: 0.6, chips: 0.01, relief: 0.4, bare: '#6E7A7C', mirror: 0.45 }],
    [edgeSteel, { ...brushed, setScale: 0.3, grime: 0.6, chips: 0.015, relief: 0.3, contrast: 1.6, mirror: 0.8, bare: '#B4BEC0' }],
    [tealPipe, { ...moulded, grime: 0.45, chips: 0.01, relief: 0.25, bare: '#A8B4B2', mirror: 0.6 }],
    [paleTank, { ...moulded, setScale: 0.9, grime: 0.6, chips: 0.01, relief: 0.3, mirror: 0.45 }],
    [yellow, { ...moulded, grime: 0.6, chips: 0.03, bare: '#8E8A80', dirt: '#2A2418' }],
    [flange, { ...moulded, grime: 0.5, chips: 0.03, bare: '#9A8E80', dirt: '#3A2418', mirror: 0.4 }],
    [enamel, { ...moulded, setScale: 1, setStrength: [1, 4, 1.2], grime: 0.3, chips: 0.004, relief: 0.12, contrast: 1.2, mirror: 0.35 }],
  ]);
  // The deck wet, mirroring the teal and red lamps; the galleries' and stair's plate the grimiest;
  // the circuit cards clean, on brushed backs.
  const finishes = {
    deck: { ...diamond, setStrength: [1.6, 0.4, 1], scale: 1.4, grime: 0.5, chips: 0.01, relief: 0.3, mirror: 0.3, spread: 0.08, contrast: 1.6, fill: 0.5 },
    gallery: { ...diamond, grime: 0.7, chips: 0.02, relief: 0.4, contrast: 1.6, bare: '#B0B8B8', mirror: 0.6 },
    cards: { ...brushed, grime: 0.25, chips: 0, relief: 0.15, mirror: 0.2 },
  };
  const finish = (m) => {
    m.flatShading = false;
    if (m === steel || m === blackSteel) m.roughness = 0.3;
    if (m.userData.finish === 'deck') Object.assign(m, { roughness: 0.08, metalness: 0.55 });
    const cabinet = { ...(m.metalness > 0.35 ? brushed : moulded), grime: 0.4, chips: 0.006, relief: 0.2, mirror: 0.45 };
    wear(m, { ...base, ...(tuned.get(m) ?? finishes[m.userData.finish] ?? cabinet) });
  };
  const done = new Set();
  const each = (root, take) => root.traverse((mesh) => {
    const m = mesh.material;
    if (!mesh.isMesh || !m?.isMeshStandardMaterial || done.has(m)) return;
    done.add(m);
    if (!m.transparent && !m.userData.wear) take(m);
  });
  for (const part of groups) each(part, (m) => { if (m !== own.crystals) finish(m); });
  // What other files have put in this zone and not worn themselves, the lift's car among it.
  each(zone, (m) => {
    if (m.emissiveMap || m.emissiveIntensity >= 0.35) return;
    m.emissiveIntensity *= 0.75;
    wear(m, base);
  });
  const skip = [own.hatch, own.drawer, own.lever, ...(own.leaves ?? []), ...(own.covers ?? []), ...(own.swung ?? []).map(({ needle }) => needle)].filter(Boolean);
  occlude(zone, { skip });
  // The wet deck mirrors the hall itself (probe.js): its teal and red lamps where they hang.
  reflect(zone, { only: (o) => o.material?.userData?.finish === 'deck', mirror: 1.2, bulbs: 0.1, glow: 40, dim: 0.6, sharp: 1, streak: 0.14, contrast: 1.3, pivot: 0.15 });
}

///////////////
// Controls
///////////////

const ease = (p) => p * p * (3 - 2 * p);

export const controls = [
  {
    id: 'engineering-to-shuttle',
    part: 'engineering-shuttle-transfer',
    kind: 'panel',
    act: 'go',
    label: 'Service transfer to the shuttle arrival hall',
    to: { ...SHUTTLEBAY.transfer, seconds: 1.25 },
  },
  {
    id: 'engineering-hatch',
    part: 'engineering-hatch',
    kind: 'hatch',
    label: 'Jefferies tube hatch',
    seconds: 0.4,
    move: (p, own, state) => {
      if (own.hatchCount === state.count) return;
      own.hatchCount = state.count;
      own.hatchWant = own.hatchWant ? 0 : 1;
    },
  },
  {
    id: 'engineering-climb',
    part: 'engineering-ladder',
    kind: 'ladder',
    act: 'go',
    label: 'Ladder: up the Jefferies tube',
    to: { at: UP, facing: -Math.PI / 2, seconds: 3.4, how: 'climb' },
    move: (p, own) => {
      own.hatchWant = 1;
    },
  },
  {
    id: 'engineering-descend',
    part: 'engineering-ladder-top',
    kind: 'ladder',
    act: 'go',
    label: 'Ladder: down to engineering',
    to: { at: FOOT, facing: Math.PI / 2, seconds: 3.4, how: 'climb' },
    move: (p, own) => {
      own.hatchWant = 1;
    },
  },
  {
    id: 'engineering-dilithium',
    part: 'engineering-dilithium',
    kind: 'lever',
    label: 'Dilithium crystals: open the covers and feed the engines',
    seconds: 2.4,
    move: (p, own) => {
      if (!own?.covers) return;
      const open = Math.sin(Math.PI * p);
      for (const hinge of own.covers) hinge.rotation.x = hinge.userData.side * 1.6 * ease(Math.min(1, open * 1.5));
      own.crystals.emissiveIntensity = 0.6 + 1.6 * open;
      own.surge = Math.max(own.surge ?? 0, open);
    },
  },
  {
    id: 'engineering-gallery-up',
    part: 'engineering-gallery-ladder',
    kind: 'ladder',
    act: 'go',
    label: 'Red ladder: up to the gallery',
    to: { at: [GALLERY.x, GALLERY.y, LADDER.z], facing: Math.PI / 2, seconds: 2.4, how: 'climb' },
  },
  {
    id: 'engineering-gallery-down',
    part: 'engineering-gallery-ladder-top',
    kind: 'ladder',
    act: 'go',
    label: 'Red ladder: down to engineering',
    to: { at: [LADDER.x + 0.7, Y, LADDER.z], facing: Math.PI / 2, seconds: 2.4, how: 'climb' },
  },
  {
    id: 'engineering-junction-tray',
    part: 'engineering-junction-tray',
    kind: 'drawer',
    label: 'Junction 7: pull out the tray of cards',
    seconds: 0.8,
    move: (p, own, state) => {
      if (!own?.drawer) return;
      if (own.drawer.userData.rest === undefined) own.drawer.userData.rest = own.drawer.position.x;
      const out = state?.on ? ease(p) : 1 - ease(p);
      own.drawer.position.x = own.drawer.userData.rest - 0.38 * out;
    },
  },
  {
    id: 'engineering-scotty-tool',
    part: 'find:engineering-scotty-tool',
    kind: 'find',
    label: "Scotty's spanner, left where he was working",
    seconds: 1.2,
    move: (p, own) => {
      if (own?.toolTip) own.toolTip.material.color.set(p < 1 && Math.floor(p * 8) % 2 === 0 ? '#7CCBFF' : '#3A2410');
      if (p >= 1) found('scotty-tool');
    },
  },
  {
    id: 'engineering-intermix',
    part: 'engineering-lever',
    kind: 'lever',
    label: "Chief engineer's station: intermix",
    seconds: 1.4,
    move: (p, own) => {
      if (!own.lever) return;
      own.lever.rotation.z = -0.7 * Math.sin(Math.PI * p);
      own.surge = Math.max(own.surge ?? 0, Math.sin(Math.PI * p));
    },
  },
  ...(ALONE ? [
    {
      id: 'engineering-standin-in',
      part: 'engineering-standin-call',
      kind: 'panel',
      act: 'go',
      label: 'Lift to engineering (until the turbolift is built)',
      to: { at: [X, Y, FORE - 0.9], facing: 0, seconds: 1.4, how: 'dip' },
    },
    {
      id: 'engineering-standin-out',
      part: 'engineering-standin-back',
      kind: 'panel',
      act: 'go',
      label: 'Lift to the transporter room (until the turbolift is built)',
      to: { at: STAND_IN.back, facing: Math.PI, seconds: 1.4, how: 'dip' },
    },
  ] : []),
];

///////////////
// Every frame
///////////////

// Intermix and crystal charge increase the flow through the coolant sight tube.
export function idle(t, own, drive = {}) {
  if (!own?.flow) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  const phase = drive.phase ?? 'docked';
  const level = (ENGINES[phase] ?? ENGINES.docked)[2];
  own.surge = Math.max(0, own.surge - dt * 0.5);
  const drive2 = Math.min(1, level + own.surge * 0.8);
  own.run = (own.run + dt * (0.27 + 1.6 * drive2)) % 1;
  own.flow.offset.y = own.run;
  const beat = 0.5 + 0.5 * Math.sin(t * (2.2 + 4 * drive2));
  own.lamp.intensity = 19 + 6 * drive2 + 3 * beat;
  // The needles of the dials swing, wider as the engines work harder.
  for (const { needle, seed } of own.swung ?? []) needle.rotation.z = -Math.PI * (1.5 + (0.25 + 0.3 * drive2) * Math.sin(t * (0.6 + seed * 1.4 + drive2 * 2) + seed * 9));
  own.crystals.emissiveIntensity = Math.max(0.6 + 0.3 * beat * drive2, own.crystals.emissiveIntensity - dt);
  flash(own.alert, t, !!drive.cloister);
  // The hatch.
  const step = dt / 0.9;
  own.hatchOpen += Math.max(-step, Math.min(step, own.hatchWant - own.hatchOpen));
  own.hatch.rotation.y = -1.75 * ease(own.hatchOpen);
  // The turbolift's doors.
  const feet = drive.feet;
  const near = feet && Math.abs(feet.y - Y) < 1.5 && Math.hypot(feet.x - DOOR.at[0], feet.z - DOOR.at[2]) < 2.6;
  const slide = dt / 0.35;
  own.open += Math.max(-slide, Math.min(slide, (near ? 1 : 0) - own.open));
  for (const leaf of own.leaves) leaf.position.x = X + leaf.userData.side * (DOOR.wide / 4 + (DOOR.wide / 2) * ease(own.open));
  // The board.
  if (own.phase !== phase) {
    own.phase = phase;
    own.status.userData.redraw(engineBoard(phase));
  }
}
