// The Trident's hull, seen from outside: the after block with its two decks, the tapered bridge
// housing on its roof with the survey dome on top, the fork of three prongs out of its front
// bulkhead with the yoke bar across them, the two engines on its aft face and the lift jets in its
// belly, the sensor dish and the whip mast, the four thruster quads, the splayed tricycle gear and
// what stands on the berth round it, and the way in (hatch.js).
//
// It is built to plan.js's datum at true size, so the rooms inside line up with it at scale 1.
// Every face of it is seen only from outside: from a room, through its windows, the hull is drawn
// and none of it may stand between the eye and the glass (design.md, the hull's rules). Its paint
// is drawn once on canvases (panel seams, rivets, the markings, scuffs and scorch), and everything
// that does not move is joined into one mesh for each material, so the hull costs few draws in
// every window it shows in.
//
// What this file gives:
//   build(g, m)            the hull; returns the parts the doors, the engines and idle move
//   burn(parts, level)     lights the lift jets and the engines: { jets, mains }, each 0 to 1
//   idle(t, parts, drive)  the hull's own motion every frame aboard: the beacons, the glow in the
//                          bells, the gear wells' doors
import { THREE, std, basic, box, cyl, ball, glow, text } from '../../../storyboard/rig.js';
import { taper, nav } from '../../../storyboard/shipkit.js';
import { leg, between } from '../stock.js';
import { read, hull, legs, grounded } from '../hullglb.js';
import { BLOCK, HOUSING, DOME, FORK, ENGINES, JETS, QUADS, GEAR, SENSORS, PORTS, HATCH, DECK, frontAt, prongAt } from './plan.js';
import { outside } from './hatch.js';
import { HULL, COLOURS, LAMPS, FACE, hash, lit, orient, rounded, bar } from './kit.js';

const TAU = Math.PI * 2;
const PLUME = { mains: '#9FD8FF', jets: '#FFD9A0', bell: '#CFEAFF' };
const LONG = BLOCK.front - BLOCK.back;                  // the after block's length
const TALL = BLOCK.roof - BLOCK.belly;                  // and its height
const TRIM = {
  boot: BLOCK.belly + 0.28,                             // the boot-top's upper edge
  pin: [1.9, 1.97],                                     // the navy trim band over it
  stripe: [3.91, 4.03],                                 // the blue accent stripe along the top
  fine: [3.85, 3.88],                                   // the navy pin line under the stripe
};
const CHEAT = { y: 3.1, h: 0.08 };                       // the blue cheat line along each prong
const WELL = { main: [1.0, 1.4], nose: [0.6, 1.2], open: 1.48, shut: [0.05, 0.35] };  // the wells, how far their doors stand open, the flight over which they shut
const BEACON = { on: '#FF2A1A', off: '#3C0A07', period: 1.3, flash: 0.14 };
const LAMP = { landing: '#FFF4DC', tail: '#F4F8FF' };
const CUP = { lip: 6.35, shoulder: 6.97, rim: 0.72, ring: 0.56, swing: (140 * Math.PI) / 180 };  // the dome: skirt top, facets' top, their top corners' radius, crown frame radius, shutters' swing out and down from the sill
const PANES = { mullion: 0.517, bar: 0.08, deep: 0.05 };  // the forward windows: three panes, mullions at +- mullion
const SIDE = { pane: { z: -3.42, y: 5.45, w: 0.6, h: 0.78, r: 0.1 }, brow: { z: -3.52, y: 6.07, w: 0.42, h: 0.13, r: 0.04 } };  // the housing's side window and eyebrow
const CART = { at: [-5.4, -10.6], socket: [-2.92, BLOCK.belly, -10.05] };  // the ground power cart, and the belly socket its hose runs to

///////////////
// Making
///////////////

const vec = (a) => new THREE.Vector3(...a);

// A mesh of `geometry` in `material`, added to `parent` at `at`.
function put(parent, geometry, material, at = [0, 0, 0]) {
  const made = new THREE.Mesh(geometry, material);
  made.position.set(...at);
  parent.add(made);
  return made;
}

// Loose triangles, every three points one, each wound to face `facing`; `uv(point)` gives each
// corner's texture coordinates.
function soup(points, facing, uv = () => [0, 0]) {
  const n = vec(facing);
  const position = [];
  const uvs = [];
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  for (let i = 0; i < points.length; i += 3) {
    let [a, b, c] = points.slice(i, i + 3);
    if (ab.subVectors(b, a).cross(ac.subVectors(c, a)).dot(n) < 0) [b, c] = [c, b];
    for (const p of [a, b, c]) {
      position.push(p.x, p.y, p.z);
      uvs.push(...uv(p));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

// A flat convex face through `corners`, in order, facing `facing`.
function face(corners, facing, uv) {
  const p = corners.map((c) => (c.isVector3 ? c : vec(c)));
  const points = [];
  for (let i = 1; i < p.length - 1; i += 1) points.push(p[0], p[i], p[i + 1]);
  return soup(points, facing, uv);
}

// A flat shape (holes and all) laid where `place(a, b)` puts each of its points, facing `facing`.
function flat(shape, place, facing, uv, segments = 4) {
  const made = new THREE.ShapeGeometry(shape, segments).toNonIndexed();
  const from = made.attributes.position;
  const points = [];
  for (let i = 0; i < from.count; i += 1) points.push(vec(place(from.getX(i), from.getY(i))));
  made.dispose();
  return soup(points, facing, uv);
}

const outline = (points) => new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));

// An open round tube from a to b, radius r at a and `end` at b: a strut, a hose, a rail.
function tube(parent, a, b, r, material, sides = 6, end = r) {
  const from = vec(a);
  const to = vec(b);
  const made = new THREE.Mesh(new THREE.CylinderGeometry(end, r, from.distanceTo(to), sides, 1, true), material);
  made.position.copy(from).lerp(to, 0.5);
  made.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  parent.add(made);
  return made;
}

// A tube through each of the points in turn.
function hose(parent, points, r, material, sides = 6) {
  for (let i = 0; i < points.length - 1; i += 1) tube(parent, points[i], points[i + 1], r, material, sides);
}

// A mesh turned so its own +y points along `dir`.
function aim(mesh, dir) {
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vec(dir).normalize());
  return mesh;
}

// Everything under `group` joined into one mesh for each material, so a hull of many small parts
// costs a draw for each material and no more. Only meshes go into a group that is joined.
function bake(group, shadow = true) {
  group.updateMatrixWorld(true);
  const into = group.matrixWorld.clone().invert();
  const piles = new Map();
  const meshes = [];
  group.traverse((child) => {
    if (child.isMesh) meshes.push(child);
  });
  for (const mesh of meshes) {
    const piece = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(into, mesh.matrixWorld));
    if (!piece.attributes.normal) piece.computeVertexNormals();
    if (!piles.has(mesh.material)) piles.set(mesh.material, []);
    piles.get(mesh.material).push(piece);
    mesh.geometry.dispose();
  }
  group.clear();
  for (const [material, pieces] of piles) {
    const mapped = pieces.every((piece) => piece.attributes.uv);
    let count = 0;
    for (const piece of pieces) count += piece.attributes.position.count;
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
    const made = new THREE.Mesh(geometry, material);
    made.castShadow = shadow && !material.transparent;
    made.receiveShadow = true;
    group.add(made);
  }
  return group;
}

///////////////
// Paint
///////////////

const CANVASES = new Map();

// A canvas drawn once and kept: every build of the hull (the berth, the flight scene) paints from
// the same picture.
function canvasOf(key, w, h, draw) {
  if (!CANVASES.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d'), w, h);
    CANVASES.set(key, canvas);
  }
  return CANVASES.get(key);
}

// A lit material painted with a picture of w by h pixels. `shine` lets a face no lamp reaches (an
// underside) still show its paint, as the light thrown up off the deck would.
function painted(key, w, h, draw, { rough = 0.5, metal = 0, shine = 0, repeat = false, side = THREE.FrontSide } = {}) {
  const map = new THREE.CanvasTexture(canvasOf(key, w, h, draw));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  if (repeat) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const made = std('#FFFFFF', { rough, metal, side });
  made.map = map;
  if (shine) {
    made.emissive.set('#FFFFFF');
    made.emissiveMap = map;
    made.emissiveIntensity = shine;
  }
  return made;
}

function rgba(hex, a) {
  const v = parseInt(hex.slice(1), 16);
  return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`;
}

function line(pen, x0, y0, x1, y1) {
  pen.beginPath();
  pen.moveTo(x0, y0);
  pen.lineTo(x1, y1);
  pen.stroke();
}

function dot(pen, x, y, r) {
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
}

// A row of rivet heads from one point to another, `step` pixels apart.
function rivets(pen, x0, y0, x1, y1, step, r = 1, colour = 'rgba(64,70,78,0.5)') {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
  pen.fillStyle = colour;
  for (let i = 0; i <= n; i += 1) dot(pen, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, r);
}

// A panel seam: a dark line with a lit edge beside it, and a row of rivets either side.
function seam(pen, x0, y0, x1, y1, ppm) {
  const k = Math.max(1, ppm / 110);
  pen.lineWidth = 1.5 * k;
  pen.strokeStyle = 'rgba(52,58,66,0.5)';
  line(pen, x0, y0, x1, y1);
  pen.lineWidth = k;
  pen.strokeStyle = 'rgba(255,255,255,0.4)';
  line(pen, x0 + k, y0 + k, x1 + k, y1 + k);
  const along = Math.hypot(x1 - x0, y1 - y0) || 1;
  const [nx, ny] = [(-(y1 - y0) / along) * 3.5 * k, ((x1 - x0) / along) * 3.5 * k];
  for (const side of [-1, 1]) rivets(pen, x0 + nx * side, y0 + ny * side, x1 + nx * side, y1 + ny * side, 0.1 * ppm, 0.9 * k);
}

// An access panel w by h pixels, its top left corner at x, y: its outline and a screw at each corner.
function hatchway(pen, x, y, w, h, ppm) {
  const k = Math.max(1, ppm / 110);
  pen.fillStyle = 'rgba(40,44,50,0.05)';
  pen.fillRect(x, y, w, h);
  pen.lineWidth = 1.4 * k;
  pen.strokeStyle = 'rgba(52,58,66,0.6)';
  pen.strokeRect(x, y, w, h);
  pen.fillStyle = 'rgba(58,64,72,0.75)';
  const inset = 3.5 * k;
  for (const [cx, cy] of [[x + inset, y + inset], [x + w - inset, y + inset], [x + inset, y + h - inset], [x + w - inset, y + h - inset]]) dot(pen, cx, cy, 1.3 * k);
}

// A soft stain, an ellipse fading out from its middle.
function stain(pen, x, y, rx, ry, colour, a) {
  pen.save();
  pen.translate(x, y);
  pen.scale(1, ry / rx);
  const fade = pen.createRadialGradient(0, 0, 0, 0, 0, rx);
  fade.addColorStop(0, rgba(colour, a));
  fade.addColorStop(1, rgba(colour, 0));
  pen.fillStyle = fade;
  pen.beginPath();
  pen.arc(0, 0, rx, 0, TAU);
  pen.fill();
  pen.restore();
}

// Scuffs: short strokes scattered over a box of the picture.
function scuffs(pen, x0, y0, x1, y1, count, seed, colour, a = 0.3) {
  for (let i = 0; i < count; i += 1) {
    const x = x0 + (x1 - x0) * hash(seed + i * 3.1);
    const y = y0 + (y1 - y0) * hash(seed + i * 5.7);
    const l = 3 + 16 * hash(seed + i * 7.3);
    pen.strokeStyle = rgba(colour, a * (0.4 + 0.6 * hash(seed + i * 9.9)));
    pen.lineWidth = 0.8 + 1.4 * hash(seed + i * 11.3);
    line(pen, x, y, x + l, y + (hash(seed + i * 13.7) - 0.5) * 5);
  }
}

// Chipped paint: small ragged flecks of what is under it.
function chips(pen, x0, y0, x1, y1, count, seed, colour, size = 1) {
  pen.fillStyle = colour;
  for (let i = 0; i < count; i += 1) {
    const x = x0 + (x1 - x0) * hash(seed + i * 2.3);
    const y = y0 + (y1 - y0) * hash(seed + i * 4.1);
    const r = size * (1 + 3.5 * hash(seed + i * 6.7));
    pen.beginPath();
    for (let k = 0; k < 5; k += 1) {
      const a = (k / 5) * TAU;
      const rr = r * (0.5 + hash(seed + i * 17 + k));
      if (k) pen.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else pen.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    pen.fill();
  }
}

// Words `high` pixels in cap height, their middle at x, y, shrunk to fit `wide` pixels.
function words(pen, string, x, y, high, colour, { align = 'center', weight = 700, italic = false, track = 0.04, wide = Infinity } = {}) {
  let size = Math.max(6, Math.round(high / 0.72));
  const font = (px) => `${italic ? 'italic ' : ''}${weight} ${px}px ${FACE}`;
  for (;;) {
    pen.font = font(size);
    pen.letterSpacing = `${Math.round(size * track)}px`;
    const width = pen.measureText(string).width;
    pen.letterSpacing = '0px';
    if (width <= wide || size <= 6) break;
    size -= 1;
  }
  text(pen, string, x, y, { font: font(size), color: colour, align, base: 'middle', track: `${Math.round(size * track)}px` });
}

// A stencilled warning: red words in a red box.
function warning(pen, string, x, y, high) {
  pen.font = `700 ${Math.round(high / 0.72)}px ${FACE}`;
  const w = pen.measureText(string).width + high * 1.2;
  pen.strokeStyle = rgba(HULL.orange, 0.9);
  pen.lineWidth = Math.max(1, high * 0.12);
  pen.strokeRect(x - w / 2, y - high * 0.95, w, high * 1.9);
  words(pen, string, x, y, high, '#B8281E');
}

// The Trident's own insignia: a three-tined fork standing in a ring, an orbit swept round it.
function insignia(pen, cx, cy, r) {
  pen.fillStyle = HULL.navy;
  dot(pen, cx, cy, r);
  pen.fillStyle = '#F4F5F6';
  dot(pen, cx, cy, r * 0.8);
  pen.strokeStyle = HULL.blue;
  pen.lineWidth = r * 0.05;
  pen.beginPath();
  pen.arc(cx, cy, r * 0.9, 0, TAU);
  pen.stroke();
  pen.save();
  pen.translate(cx, cy);
  pen.rotate(-0.38);
  pen.scale(1, 0.3);
  pen.lineWidth = r * 0.16;
  pen.beginPath();
  pen.arc(0, 0, r * 0.7, 0, TAU);
  pen.stroke();
  pen.restore();
  pen.fillStyle = HULL.navy;
  pen.fillRect(cx - r * 0.06, cy, r * 0.12, r * 0.62);
  pen.fillRect(cx - r * 0.36, cy - r * 0.04, r * 0.72, r * 0.11);
  for (const [x, top] of [[-0.31, -0.4], [0, -0.55], [0.31, -0.4]]) {
    pen.fillRect(cx + (x - 0.05) * r, cy + top * r, r * 0.1, -top * r);
    pen.beginPath();
    pen.moveTo(cx + (x - 0.1) * r, cy + top * r);
    pen.lineTo(cx + (x + 0.1) * r, cy + top * r);
    pen.lineTo(cx + x * r, cy + (top - 0.17) * r);
    pen.fill();
  }
}

// The block's paint bands, the same on every face round it so they meet at the corners: white,
// grime toward the belly, the dark boot-top, the navy pin over it, and the blue stripe along the top.
function bands(pen, w, py, ppm) {
  pen.fillStyle = HULL.white;
  pen.fillRect(0, 0, w, py(BLOCK.belly));
  const dirt = pen.createLinearGradient(0, py(2.7), 0, py(BLOCK.belly));
  dirt.addColorStop(0, 'rgba(70,66,58,0)');
  dirt.addColorStop(1, 'rgba(70,66,58,0.18)');
  pen.fillStyle = dirt;
  pen.fillRect(0, py(2.7), w, py(BLOCK.belly) - py(2.7));
  pen.fillStyle = HULL.boot;
  pen.fillRect(0, py(TRIM.boot), w, py(BLOCK.belly) - py(TRIM.boot) + 1);
  pen.fillStyle = HULL.navy;
  pen.fillRect(0, py(TRIM.pin[1]), w, (TRIM.pin[1] - TRIM.pin[0]) * ppm);
  pen.fillStyle = HULL.blue;
  pen.fillRect(0, py(TRIM.stripe[1]), w, (TRIM.stripe[1] - TRIM.stripe[0]) * ppm);
  pen.fillStyle = HULL.navy;
  pen.fillRect(0, py(TRIM.fine[1]), w, (TRIM.fine[1] - TRIM.fine[0]) * ppm);
  chips(pen, 0, py(TRIM.boot), w, py(BLOCK.belly), Math.round(w / 14), 41, '#9AA2AC');
}

// A flank of the after block, s +1 port, -1 starboard, seen from its own side: its nose on the left
// to port and on the right to starboard. Seams and rivets, the shadow round each window, access
// panels, TR-05 and the insignia, stencils, scuffs, and the stains under the lift jets.
function flankPaint(s) {
  const ppm = 110;
  const W = Math.round(LONG * ppm);
  const H = Math.round(TALL * ppm);
  return painted(`trident-flank-${s}`, W, H, (pen) => {
    const px = (z) => (s > 0 ? BLOCK.front - z : z - BLOCK.back) * ppm;
    const py = (y) => (BLOCK.roof - y) * ppm;
    const jets = JETS.filter(([x]) => Math.sign(x) === s);
    bands(pen, W, py, ppm);
    for (const [, z] of jets) stain(pen, px(z), py(1.75), 0.55 * ppm, 0.3 * ppm, '#4A443C', 0.28);
    for (const y of [2.55, 3.7]) seam(pen, 0, py(y), W, py(y), ppm);
    for (const z of [-3.0, -4.25, -5.05, -6.1, -7.0, -9.2, -10.35]) seam(pen, px(z), py(TRIM.fine[0]), px(z), py(TRIM.pin[1]), ppm);
    for (const [z, y] of PORTS.at) {
      pen.fillStyle = 'rgba(30,36,44,0.2)';
      const [w, h] = [(PORTS.w + 0.16) * ppm, (PORTS.h + 0.16) * ppm];
      pen.fillRect(px(z) - w / 2, py(y) - h / 2, w, h);
      const streak = pen.createLinearGradient(0, py(y - PORTS.h / 2), 0, py(y - PORTS.h / 2 - 0.6));
      streak.addColorStop(0, 'rgba(84,80,70,0.16)');
      streak.addColorStop(1, 'rgba(84,80,70,0)');
      pen.fillStyle = streak;
      pen.fillRect(px(z) - PORTS.w * 0.4 * ppm, py(y - PORTS.h / 2), PORTS.w * 0.8 * ppm, 0.6 * ppm);
    }
    for (const [z, y, w, h] of [[-3.4, 2.2, 0.36, 0.26], [-5.6, 2.18, 0.5, 0.24], [-7.55, 2.25, 0.4, 0.3], [-8.6, 2.2, 0.66, 0.5], [-10.1, 2.3, 0.3, 0.32], [-2.72, 3.25, 0.22, 0.4]]) hatchway(pen, px(z) - (w * ppm) / 2, py(y) - (h * ppm) / 2, w * ppm, h * ppm, ppm);
    words(pen, 'TR-05', px(-8.05), py(3.12), 0.6 * ppm, HULL.ink, { italic: true, weight: 800, wide: 1.9 * ppm, track: 0.06 });
    insignia(pen, px(-4.65), py(3.05), 0.43 * ppm);
    words(pen, 'NO PUSH', px(-2.72), py(3.62), 0.055 * ppm, '#4A5058');
    words(pen, 'GEAR', px(-8.6), py(2.56), 0.06 * ppm, '#4A5058');
    for (const [, z] of jets) words(pen, 'DANGER  LIFT JET BLAST', px(z), py(2.1), 0.06 * ppm, '#B8281E');
    scuffs(pen, 0, py(2.3), W, py(1.6), 60, 13 + s, '#7A7F86', 0.32);
    scuffs(pen, 0, py(4.0), W, py(2.5), 30, 77 + s, '#9AA0A8', 0.2);
    stain(pen, px(-10.6), py(4.1), 0.5 * ppm, 0.25 * ppm, HULL.scorch, 0.12);
  });
}

// The front bulkhead, seen from ahead (port on the right): the bands, seams, the RESCUE placard
// over the hatch's lamp and CREW HATCH under its sill, a service panel in the starboard slot,
// boot scuffs at the sill.
function frontPaint() {
  const ppm = 110;
  const W = Math.round(BLOCK.half * 2 * ppm);
  const H = Math.round(TALL * ppm);
  return painted('trident-front', W, H, (pen) => {
    const px = (x) => (x + BLOCK.half) * ppm;
    const py = (y) => (BLOCK.roof - y) * ppm;
    bands(pen, W, py, ppm);
    const [x0, x1] = [HATCH.x - HATCH.half - 0.08, HATCH.x + HATCH.half + 0.08];
    for (const y of [2.1, 3.98]) {
      seam(pen, 0, py(y), px(x0), py(y), ppm);
      seam(pen, px(x1), py(y), W, py(y), ppm);
    }
    for (const x of [-3.25, 0, 3.25]) seam(pen, px(x), py(TRIM.fine[0]), px(x), py(TRIM.pin[1]), ppm);
    const [rx0, rx1] = [px(HATCH.x - 0.37), px(HATCH.x + 0.37)];
    pen.fillStyle = '#F4F4EE';
    pen.fillRect(rx0, py(4.3), rx1 - rx0, 0.24 * ppm);
    pen.strokeStyle = '#C8322A';
    pen.lineWidth = 0.025 * ppm;
    pen.strokeRect(rx0 + 2, py(4.3) + 2, rx1 - rx0 - 4, 0.24 * ppm - 4);
    words(pen, 'RESCUE', px(HATCH.x), py(4.18), 0.12 * ppm, '#C8322A', { weight: 800, wide: 0.5 * ppm });
    pen.fillStyle = '#C8322A';
    for (const x of [HATCH.x - 0.3, HATCH.x + 0.3]) {
      pen.beginPath();
      pen.moveTo(px(x - 0.04), py(4.22));
      pen.lineTo(px(x + 0.04), py(4.22));
      pen.lineTo(px(x), py(4.12));
      pen.fill();
    }
    pen.fillStyle = '#E8B923';
    pen.fillRect(rx0, py(1.8), rx1 - rx0, 0.2 * ppm);
    words(pen, 'CREW HATCH', px(HATCH.x), py(1.7), 0.09 * ppm, '#14171C', { weight: 800, wide: 0.66 * ppm });
    hatchway(pen, px(-1.65), py(3.3), 0.62 * ppm, 0.72 * ppm, ppm);
    words(pen, 'SERVICE', px(-1.34), py(3.18), 0.06 * ppm, '#4A5058');
    words(pen, 'STATIC GROUND', px(-1.34), py(2.3), 0.05 * ppm, '#4A5058');
    scuffs(pen, px(HATCH.x - 0.45), py(2.05), px(HATCH.x + 0.45), py(1.86), 26, 5, '#5E636A', 0.45);
    scuffs(pen, 0, py(2.4), W, py(1.6), 30, 19, '#7A7F86', 0.3);
  });
}

// The aft face, seen from astern (port on the left): the bands, soot round each engine's mount and
// streaking out from it, panels, the fuelling point and its placard.
function aftPaint() {
  const ppm = 100;
  const W = Math.round(BLOCK.half * 2 * ppm);
  const H = Math.round(TALL * ppm);
  return painted('trident-aft', W, H, (pen) => {
    const px = (x) => (BLOCK.half - x) * ppm;
    const py = (y) => (BLOCK.roof - y) * ppm;
    bands(pen, W, py, ppm);
    for (const x of [-3.0, 0, 3.0]) seam(pen, px(x), py(TRIM.fine[0]), px(x), py(TRIM.pin[1]), ppm);
    seam(pen, 0, py(3.95), W, py(3.95), ppm);
    for (const s of [-1, 1]) {
      const [cx, cy] = [px(s * ENGINES.x), py(ENGINES.y)];
      stain(pen, cx, cy, 1.3 * ppm, 1.05 * ppm, HULL.scorch, 0.75);
      for (let i = 0; i < 26; i += 1) {
        const a = hash(i * 3 + s * 7) * TAU;
        const r0 = 0.8 * ppm;
        const r1 = (1.05 + 0.5 * hash(i * 5 + s)) * ppm;
        pen.strokeStyle = rgba(HULL.scorch, 0.25 + 0.3 * hash(i * 7 + s * 3));
        pen.lineWidth = 1 + 2.5 * hash(i * 11 + s);
        line(pen, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      }
      words(pen, 'DANGER  EXHAUST', cx, py(3.78), 0.06 * ppm, '#B8281E');
      hatchway(pen, px(s * 3.0) - 0.22 * ppm, py(3.4), 0.44 * ppm, 0.62 * ppm, ppm);
    }
    hatchway(pen, px(0) - 0.24 * ppm, py(3.85), 0.48 * ppm, 0.4 * ppm, ppm);
    pen.strokeStyle = 'rgba(52,58,66,0.6)';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.arc(px(0), py(ENGINES.y), 0.2 * ppm, 0, TAU);
    pen.stroke();
    const [fx, fy] = [px(-2.85), py(2.15)];
    pen.fillStyle = '#E8B923';
    pen.fillRect(fx - 0.22 * ppm, fy - 0.22 * ppm, 0.44 * ppm, 0.44 * ppm);
    pen.fillStyle = HULL.white;
    pen.fillRect(fx - 0.17 * ppm, fy - 0.17 * ppm, 0.34 * ppm, 0.34 * ppm);
    words(pen, 'FUEL', fx, fy + 0.11 * ppm, 0.06 * ppm, '#14171C', { weight: 800 });
    scuffs(pen, 0, py(2.4), W, py(1.6), 40, 23, '#6A6F76', 0.3);
  });
}

// The block's roof, seen from above, nose up the picture: seams, the walkways and their yellow
// edges, NO STEP where nothing should be stood on, TR-05 aft, the escape hatch's ring.
function roofPaint() {
  const ppm = 90;
  const W = Math.round(BLOCK.half * 2 * ppm);
  const H = Math.round(LONG * ppm);
  return painted('trident-roof', W, H, (pen) => {
    const px = (x) => (BLOCK.half - x) * ppm;
    const pz = (z) => (BLOCK.front - z) * ppm;
    pen.fillStyle = '#E1E3E5';
    pen.fillRect(0, 0, W, H);
    for (const x of [-2.6, 2.6]) seam(pen, px(x), 0, px(x), H, ppm);
    for (const x of [-1.0, 1.0]) seam(pen, px(x), pz(HOUSING.back), px(x), H, ppm);
    for (const z of [-3.6, -5.2, -7.2, -9.0, -10.3]) seam(pen, 0, pz(z), W, pz(z), ppm);
    const walk = (x0, x1, z0, z1) => {
      pen.fillStyle = '#646A71';
      pen.fillRect(px(x1), pz(z0), (x1 - x0) * ppm, (z0 - z1) * ppm);
      pen.fillStyle = 'rgba(160,166,172,0.5)';
      for (let x = px(x1) + 3; x < px(x0) - 1; x += 5) for (let z = pz(z0) + 3; z < pz(z1) - 1; z += 5) pen.fillRect(x, z, 1, 1);
      pen.strokeStyle = '#E2B93B';
      pen.lineWidth = 0.03 * ppm;
      pen.strokeRect(px(x1), pz(z0), (x1 - x0) * ppm, (z0 - z1) * ppm);
      scuffs(pen, px(x1), pz(z0), px(x0), pz(z1), 14, Math.round(x0 * 10 + z0), '#3A3F45', 0.4);
    };
    walk(-0.25, 0.25, HOUSING.back - 0.05, -7.9);
    walk(-0.25, 0.25, -8.9, -9.35);
    for (const s of [-1, 1]) walk(s > 0 ? 2.2 : -2.65, s > 0 ? 2.65 : -2.2, -2.75, -6.9);
    pen.strokeStyle = 'rgba(52,58,66,0.55)';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.arc(px(0), pz(-8.4), 0.55 * ppm, 0, TAU);
    pen.stroke();
    words(pen, 'ESCAPE', px(0.85), pz(-8.4), 0.06 * ppm, '#B8281E');
    for (const [x, z] of [[2.95, -9.45], [-2.95, -8.35], [3.0, -3.15], [-3.0, -3.15], [1.35, -7.4]]) warning(pen, 'NO STEP', px(x), pz(z), 0.07 * ppm);
    words(pen, 'TR-05', px(0), pz(-10.1), 0.7 * ppm, HULL.ink, { italic: true, weight: 800, wide: 2.6 * ppm, track: 0.06 });
    stain(pen, px(SENSORS.mast.at[0]), pz(SENSORS.mast.at[2]), 0.4 * ppm, 0.4 * ppm, '#6A665E', 0.16);
    stain(pen, px(SENSORS.dish.at[0]), pz(SENSORS.dish.at[2]), 0.45 * ppm, 0.45 * ppm, '#6A665E', 0.14);
    scuffs(pen, 0, 0, W, H, 60, 31, '#8A9098', 0.2);
  });
}

// The belly, seen from below, nose up the picture (port on the right): its darker paint, seams,
// the outlines round the gear wells and the floor port, the lift jets' heat rings, TR-05 across the
// middle, the ground power socket, oil streaks running aft.
function bellyPaint() {
  const ppm = 80;
  const W = Math.round(BLOCK.half * 2 * ppm);
  const H = Math.round(LONG * ppm);
  return painted('trident-belly', W, H, (pen) => {
    const px = (x) => (x + BLOCK.half) * ppm;
    const pz = (z) => (BLOCK.front - z) * ppm;
    pen.fillStyle = HULL.belly;
    pen.fillRect(0, 0, W, H);
    for (let i = 0; i < 18; i += 1) {
      const x = W * hash(i * 3.3 + 5);
      const z0 = H * hash(i * 5.1) * 0.6;
      pen.strokeStyle = `rgba(70,64,54,${0.06 + 0.1 * hash(i * 7.7)})`;
      pen.lineWidth = 1 + 3 * hash(i * 9.1);
      line(pen, x, z0, x + (hash(i) - 0.5) * 6, z0 + (0.2 + 0.4 * hash(i * 13)) * H);
    }
    for (const x of [-2.9, -1.2, 1.2, 2.9]) seam(pen, px(x), 0, px(x), H, ppm);
    for (const z of [-3.0, -4.35, -5.4, -7.4, -10.3]) seam(pen, 0, pz(z), W, pz(z), ppm);
    for (const [x, z] of JETS) {
      stain(pen, px(x), pz(z), 0.62 * ppm, 0.62 * ppm, '#5A4630', 0.4);
      stain(pen, px(x), pz(z), 0.45 * ppm, 0.45 * ppm, '#3E5A78', 0.18);
      words(pen, 'LIFT JET', px(x), pz(z - 0.55), 0.07 * ppm, '#B8281E');
    }
    pen.strokeStyle = 'rgba(40,44,50,0.55)';
    pen.lineWidth = 2;
    for (const s of [-1, 1]) {
      const [x, , z] = GEAR.main.well;
      const [w, l] = WELL.main;
      pen.strokeRect(px(s * x) - ((w + 0.1) * ppm) / 2, pz(z) - ((l + 0.1) * ppm) / 2, (w + 0.1) * ppm, (l + 0.1) * ppm);
    }
    pen.beginPath();
    pen.arc(px(SENSORS.port[0]), pz(SENSORS.port[2]), 0.3 * ppm, 0, TAU);
    pen.stroke();
    words(pen, 'TR-05', px(0), pz(-6.4), 0.9 * ppm, HULL.ink, { italic: true, weight: 800, wide: 2.8 * ppm, track: 0.06 });
    const [sx, , sz] = CART.socket;
    hatchway(pen, px(sx) - 0.16 * ppm, pz(sz) - 0.16 * ppm, 0.32 * ppm, 0.32 * ppm, ppm);
    words(pen, 'EXT PWR', px(sx), pz(sz - 0.28), 0.06 * ppm, '#14171C');
    scuffs(pen, 0, 0, W, H, 70, 53, '#6A6F76', 0.3);
  }, { shine: 0.3 });
}

// The bridge housing's side, s +1 port, -1 starboard, seen from its own side: seams, the navy band
// along its foot with the ship's name in white, the shadows round its window and eyebrow.
function housingPaint(s) {
  const ppm = 120;
  const W = Math.round((HOUSING.foot - HOUSING.back) * ppm);
  const H = Math.round((HOUSING.roof - BLOCK.roof) * ppm);
  return painted(`trident-housing-${s}`, W, H, (pen) => {
    const pz = (z) => (s > 0 ? HOUSING.foot - z : z - HOUSING.back) * ppm;
    const py = (y) => (HOUSING.roof - y) * ppm;
    pen.fillStyle = HULL.white;
    pen.fillRect(0, 0, W, H);
    for (const z of [-4.3, -5.9]) seam(pen, pz(z), 0, pz(z), py(4.78), ppm);
    seam(pen, 0, py(5.95), W, py(5.95), ppm);
    pen.fillStyle = HULL.navy;
    pen.fillRect(0, py(4.72), W, 0.35 * ppm);
    pen.fillStyle = HULL.blue;
    pen.fillRect(0, py(4.77), W, 0.03 * ppm);
    words(pen, 'TRIDENT', pz(-5.25), py(4.545), 0.2 * ppm, '#F4F5F6', { weight: 800, track: 0.22, wide: 1.9 * ppm });
    for (const p of [SIDE.pane, SIDE.brow]) {
      pen.fillStyle = 'rgba(30,36,44,0.22)';
      pen.fillRect(pz(p.z) - ((p.w + 0.18) * ppm) / 2, py(p.y) - ((p.h + 0.18) * ppm) / 2, (p.w + 0.18) * ppm, (p.h + 0.18) * ppm);
    }
    const streak = pen.createLinearGradient(0, py(SIDE.pane.y - SIDE.pane.h / 2), 0, py(4.8));
    streak.addColorStop(0, 'rgba(84,80,70,0.18)');
    streak.addColorStop(1, 'rgba(84,80,70,0)');
    pen.fillStyle = streak;
    pen.fillRect(pz(SIDE.pane.z) - 0.22 * ppm, py(SIDE.pane.y - SIDE.pane.h / 2), 0.44 * ppm, (SIDE.pane.y - SIDE.pane.h / 2 - 4.8) * ppm);
    hatchway(pen, pz(-6.45) - 0.2 * ppm, py(5.6), 0.4 * ppm, 0.5 * ppm, ppm);
    scuffs(pen, 0, 0, W, H, 24, 61 + s, '#9AA0A8', 0.2);
  });
}

// The housing's sloping front, seen from ahead, its top at the brow: the dark window band, the
// navy band under it with TRIDENT in white capitals, a blue line between.
function frontHousingPaint() {
  const ppm = 120;
  const slope = Math.hypot(HOUSING.roof - BLOCK.roof, HOUSING.foot - HOUSING.brow);
  const W = Math.round(HOUSING.half * 2 * ppm);
  const H = Math.round(slope * ppm);
  return painted('trident-housing-front', W, H, (pen) => {
    const px = (x) => (x + HOUSING.half) * ppm;
    const py = (y) => ((HOUSING.roof - y) / (HOUSING.roof - BLOCK.roof)) * H;
    pen.fillStyle = HULL.white;
    pen.fillRect(0, 0, W, H);
    pen.fillStyle = HULL.navy;
    pen.fillRect(0, py(HOUSING.sill - PANES.bar / 2), W, H - py(HOUSING.sill - PANES.bar / 2));
    pen.fillStyle = HULL.blue;
    pen.fillRect(0, py(HOUSING.sill - PANES.bar / 2) + 2, W, 0.025 * ppm);
    words(pen, 'TRIDENT', px(0), (py(HOUSING.sill - PANES.bar / 2) + H) / 2 + 2, 0.18 * ppm, '#F4F5F6', { weight: 800, track: 0.3, wide: 2.6 * ppm });
    pen.fillStyle = '#141B22';
    pen.fillRect(px(-HOUSING.inner - 0.05), py(HOUSING.head + 0.06), (HOUSING.inner + 0.05) * 2 * ppm, py(HOUSING.sill - 0.06) - py(HOUSING.head + 0.06));
    pen.fillStyle = HULL.navy;
    pen.fillRect(0, py(6.2), W, 0.025 * ppm);
  });
}

// The housing's roof, from above, nose up: a seam, the bolt circle round the dome's foot, NO STEP.
function housingRoofPaint() {
  const ppm = 100;
  const W = Math.round(HOUSING.half * 2 * ppm);
  const H = Math.round((HOUSING.brow - HOUSING.back) * ppm);
  return painted('trident-housing-roof', W, H, (pen) => {
    const px = (x) => (HOUSING.half - x) * ppm;
    const pz = (z) => (HOUSING.brow - z) * ppm;
    pen.fillStyle = '#E1E3E5';
    pen.fillRect(0, 0, W, H);
    seam(pen, 0, pz(-6.35), W, pz(-6.35), ppm);
    const [cx, cz] = DOME.at;
    for (let k = 0; k < DOME.sides; k += 1) {
      const a0 = ((k + 0.5) * TAU) / DOME.sides;
      const a1 = ((k + 1.5) * TAU) / DOME.sides;
      const r = DOME.r + 0.08;
      rivets(pen, px(cx + r * Math.sin(a0)), pz(cz + r * Math.cos(a0)), px(cx + r * Math.sin(a1)), pz(cz + r * Math.cos(a1)), 0.09 * ppm, 1.4, 'rgba(58,64,72,0.7)');
    }
    for (const x of [-1.25, 1.25]) warning(pen, 'NO STEP', px(x), pz(-6.62), 0.06 * ppm);
    scuffs(pen, 0, 0, W, H, 16, 71, '#8A9098', 0.2);
  });
}

// The housing's back face: white, a seam and an access panel.
function housingBackPaint() {
  const ppm = 100;
  const W = Math.round(HOUSING.half * 2 * ppm);
  const H = Math.round((HOUSING.roof - BLOCK.roof) * ppm);
  return painted('trident-housing-back', W, H, (pen) => {
    pen.fillStyle = HULL.white;
    pen.fillRect(0, 0, W, H);
    seam(pen, 0, H * 0.18, W, H * 0.18, ppm);
    seam(pen, W / 2, H * 0.18, W / 2, H, ppm);
    hatchway(pen, W * 0.62, H * 0.35, 0.5 * ppm, 0.6 * ppm, ppm);
    scuffs(pen, 0, H * 0.5, W, H, 14, 83, '#8A9098', 0.25);
  });
}

// The prongs' white skin, 4 m along by one face across, repeated: seams across every 2 m and one
// along the middle, rivets, scuffs.
function prongPaint(shine = 0) {
  return painted('trident-prong', 512, 128, (pen, w, h) => {
    pen.fillStyle = HULL.white;
    pen.fillRect(0, 0, w, h);
    for (const x of [1, w / 2]) seam(pen, x, 0, x, h, 128);
    seam(pen, 0, h / 2, w, h / 2, 128);
    scuffs(pen, 0, 0, w, h, 30, 91, '#8A9098', 0.25);
  }, { repeat: true, shine });
}

// The white skin as the model lays it, over its uv in metres (one tile a metre and a half across,
// whichever two axes the face runs along): faint tone that varies from panel to panel, fine rivet
// rows a hand in from each edge, scuffs and a few stains. The model's own seams are the panel
// breaks; this draws none of its own.
function skinPaint() {
  return painted('trident-skin', 384, 384, (pen, w, h) => {
    pen.fillStyle = HULL.white;
    pen.fillRect(0, 0, w, h);
    const cells = 3;
    const cell = w / cells;
    for (let i = 0; i < cells; i += 1) {
      for (let j = 0; j < cells; j += 1) {
        const k = hash(i * 7 + j * 13 + 5);
        pen.fillStyle = k > 0.5 ? rgba('#FFFFFF', (k - 0.5) * 0.18) : rgba('#7E8790', (0.5 - k) * 0.16);
        pen.fillRect(i * cell, j * cell, cell, cell);
      }
    }
    for (let i = 0; i <= cells; i += 1) {
      rivets(pen, i * cell + 6, 0, i * cell + 6, h, 9, 1.1, 'rgba(70,76,84,0.38)');
      rivets(pen, 0, i * cell + 6, w, i * cell + 6, 9, 1.1, 'rgba(70,76,84,0.38)');
    }
    scuffs(pen, 0, 0, w, h, 26, 97, '#8A9098', 0.22);
    stain(pen, w * 0.3, h * 0.72, w * 0.16, h * 0.05, '#9A9282', 0.12);
    stain(pen, w * 0.78, h * 0.25, w * 0.1, h * 0.04, '#9A9282', 0.1);
  }, { repeat: true });
}

// The prongs' blue tips, from where the blue begins (left) to the sensor head (right): clean gloss
// blue, with fine flecks chipped back to the primer only along the leading end.
function tipPaint(shine = 0) {
  return painted('trident-tip', 256, 64, (pen, w, h) => {
    pen.fillStyle = HULL.blue;
    pen.fillRect(0, 0, w, h);
    seam(pen, w * 0.5, 0, w * 0.5, h, 110);
    chips(pen, w * 0.9, 0, w, h, 18, 131, '#E4E8EE', 0.3);   // fine flecks, only on the leading end, at the belly band's scale
    chips(pen, w * 0.95, 0, w, h, 10, 151, '#9AA2AC', 0.3);
  }, { shine });
}

// Gold blanket, crinkled: the gear's sleeves and pads.
function foilPaint() {
  return painted('trident-foil', 128, 128, (pen, w, h) => {
    pen.fillStyle = HULL.foil;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i += 1) {
      const x = w * hash(i * 1.7);
      const y = h * hash(i * 2.9);
      const l = 4 + 18 * hash(i * 4.3);
      const a = hash(i * 6.1) * Math.PI;
      pen.strokeStyle = hash(i * 8.3) > 0.5 ? 'rgba(255,236,170,0.55)' : 'rgba(90,58,12,0.45)';
      pen.lineWidth = 1 + 2 * hash(i * 9.7);
      line(pen, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l);
    }
    scuffs(pen, 0, h * 0.6, w, h, 20, 7, '#3A3026', 0.4);
  }, { rough: 0.4, metal: 0.25, repeat: true, shine: 0.15 });
}

// White insulating blanket, quilted: the dome's shutters and skirt.
function blanketPaint() {
  return painted('trident-blanket', 128, 128, (pen, w, h) => {
    pen.fillStyle = '#E9E7DF';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = 'rgba(120,118,108,0.5)';
    pen.lineWidth = 1;
    pen.setLineDash([3, 3]);
    for (const v of [w * 0.25, w * 0.75]) {
      line(pen, v, 0, v, h);
      line(pen, 0, v, w, v);
    }
    pen.setLineDash([]);
    for (let i = 0; i < 8; i += 1) stain(pen, w * hash(i * 3), h * hash(i * 5), 10 + 14 * hash(i * 7), 8 + 10 * hash(i * 9), '#9A968A', 0.12);
    pen.strokeStyle = '#A9AEB4';
    pen.lineWidth = 4;
    pen.strokeRect(2, 2, w - 4, h - 4);
  }, { rough: 0.85, repeat: true });
}

// A dome facet's frame: black, studded with bolts round the pane. The picture runs from the facet's
// bottom edge (u 0 to 1) up to its top (u narrowed to `narrow` either side of the middle).
function cupFramePaint(narrow) {
  return painted('trident-cup-frame', 256, 160, (pen, w, h) => {
    pen.fillStyle = COLOURS.frame;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#8E969E';
    const at = (u, v) => [u * w, (1 - v) * h];
    const side = (v) => 0.5 * (1 - v) + narrow * v;
    const inset = 0.06;
    const ring = [[0.5 - side(inset) + inset * 0.6, inset], [0.5 + side(inset) - inset * 0.6, inset], [0.5 + side(1 - inset) - inset * 0.6, 1 - inset], [0.5 - side(1 - inset) + inset * 0.6, 1 - inset]];
    for (let i = 0; i < 4; i += 1) {
      const [a, b] = [ring[i], ring[(i + 1) % 4]];
      const n = 7;
      for (let k = 0; k < n; k += 1) dot(pen, ...at(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n), 2.2);
    }
  }, { rough: 0.5, metal: 0.3 });
}

// The crown window's frame ring, from above: black with a ring of bolts.
function crownPaint() {
  return painted('trident-crown', 128, 128, (pen, w, h) => {
    pen.fillStyle = COLOURS.frame;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#8E969E';
    for (let k = 0; k < 18; k += 1) {
      const a = (k / 18) * TAU;
      dot(pen, w / 2 + Math.cos(a) * w * 0.44, h / 2 + Math.sin(a) * h * 0.44, 2.4);
    }
  }, { rough: 0.5, metal: 0.3 });
}

// A remove-before-flight tag: red, white bands, the words down its length.
function tagPaint() {
  return painted('trident-tag', 32, 192, (pen, w, h) => {
    pen.fillStyle = '#C8322A';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#F4F4EE';
    pen.fillRect(0, h * 0.04, w, 3);
    pen.fillRect(0, h * 0.94, w, 3);
    pen.save();
    pen.translate(w / 2, h / 2);
    pen.rotate(Math.PI / 2);
    words(pen, 'REMOVE BEFORE FLIGHT', 0, 0, w * 0.42, '#F4F4EE', { weight: 800, wide: h * 0.84 });
    pen.restore();
  }, { rough: 0.8, side: THREE.DoubleSide, shine: 0.2 });
}

// The ground power cart's panel: two dials, a lamp and its name.
function cartPaint() {
  return painted('trident-cart', 192, 112, (pen, w, h) => {
    pen.fillStyle = '#3A3F46';
    pen.fillRect(0, 0, w, h);
    for (const x of [w * 0.25, w * 0.55]) {
      pen.fillStyle = '#E8E8E0';
      dot(pen, x, h * 0.55, h * 0.2);
      pen.strokeStyle = '#14171C';
      pen.lineWidth = 2;
      line(pen, x, h * 0.55, x + h * 0.14, h * 0.45);
    }
    pen.fillStyle = '#6DFFA8';
    dot(pen, w * 0.82, h * 0.55, h * 0.07);
    words(pen, 'GROUND POWER', w / 2, h * 0.16, h * 0.12, '#E8B923', { weight: 800, wide: w * 0.9 });
  });
}

///////////////
// Materials
///////////////

// A plain material that still shows a little of its colour where no lamp reaches.
function shaded(color, o = {}, shine = 0.2) {
  const made = std(color, o);
  made.emissive.set(color);
  made.emissiveIntensity = shine;
  return made;
}

// The hull's materials besides the ship kit's own (m): made for each build, painted from the kept
// canvases.
function materials(m) {
  return {
    ...m,
    under: shaded(HULL.belly, { rough: 0.6 }, 0.24),
    turret: shaded(HULL.white, { rough: 0.35 }, 0.22),
    metal: shaded(HULL.metal, { rough: 0.4, metal: 0.3 }, 0.12),
    burnt: std('#3B3631', { rough: 0.7, metal: 0.2, side: THREE.BackSide }),
    black: std(COLOURS.frame, { rough: 0.5, metal: 0.3 }),
    orange: std(HULL.orange, { rough: 0.5 }),
    gold: std(HULL.foil, { rough: 0.35, metal: 0.35 }),
    port: basic('#385B7A', { fog: false }),
    glint: basic('#A9CDE8', { fog: false }),
    glass: std('#3A5A70', { rough: 0.05, metal: 0.2, opacity: 0.32 }),  // clear enough to show the lit deck (lounge) behind it
    well: std('#0D1014', { rough: 1 }),
    rubber: std('#1B1D20', { rough: 0.9 }),
    yellow: shaded('#E5B526', { rough: 0.6 }, 0.15),
    hazard: std('#1B1D20', { rough: 0.8 }),
    handle: std(COLOURS.handle, { rough: 0.45 }),
    dish: shaded('#E9EBEC', { rough: 0.5, side: THREE.DoubleSide }, 0.18),
    aperture: std('#0A0E12', { rough: 0.1, metal: 0.6 }),
    flank: [flankPaint(-1), flankPaint(1)],
    front: frontPaint(),
    aft: aftPaint(),
    roof: roofPaint(),
    belly: bellyPaint(),
    housing: [housingPaint(-1), housingPaint(1)],
    housingFront: frontHousingPaint(),
    housingRoof: housingRoofPaint(),
    housingBack: housingBackPaint(),
    skin: skinPaint(),
    prong: prongPaint(),
    prongUnder: prongPaint(0.3),
    tip: tipPaint(),
    tipUnder: tipPaint(0.3),
    foil: foilPaint(),
    blanket: blanketPaint(),
    cupFrame: cupFramePaint(CUP.rim / (2 * DOME.r)),
    crown: crownPaint(),
    tag: tagPaint(),
    cart: cartPaint(),
  };
}

///////////////
// The model
///////////////

// The hull as Blender models it (blender/ beside this file, measures.py its source of record):
// read once as the module loads.
const BYTES = await read(new URL('./hull.glb', import.meta.url));

// Each livery face's picture laid over the model's own uv, which is in metres: the two axes other
// than the face's normal, in x, y, z order (a +-x face (y, z), a +-y face (x, z), a +-z face
// (x, y)). Each row maps those metres onto the picture's 0..1 as the picture's own px/py/pz do;
// the canvas is flipped, so v 1 is its top row. [a, b, c, d, e, f]: u' = aU + bV + c, v' = dU + eV + f.
const HOUSE = { long: HOUSING.foot - HOUSING.back, tall: HOUSING.roof - BLOCK.roof, wide: HOUSING.half * 2, top: HOUSING.brow - HOUSING.back };
const LAID = {
  flank_port: [0, -1 / LONG, BLOCK.front / LONG, 1 / TALL, 0, -BLOCK.belly / TALL],
  flank_stbd: [0, 1 / LONG, -BLOCK.back / LONG, 1 / TALL, 0, -BLOCK.belly / TALL],
  front: [1 / (2 * BLOCK.half), 0, 0.5, 0, 1 / TALL, -BLOCK.belly / TALL],
  aft: [-1 / (2 * BLOCK.half), 0, 0.5, 0, 1 / TALL, -BLOCK.belly / TALL],
  roof: [-1 / (2 * BLOCK.half), 0, 0.5, 0, 1 / LONG, -BLOCK.back / LONG],
  belly: [1 / (2 * BLOCK.half), 0, 0.5, 0, 1 / LONG, -BLOCK.back / LONG],
  housing_port: [0, -1 / HOUSE.long, HOUSING.foot / HOUSE.long, 1 / HOUSE.tall, 0, -BLOCK.roof / HOUSE.tall],
  housing_stbd: [0, 1 / HOUSE.long, -HOUSING.back / HOUSE.long, 1 / HOUSE.tall, 0, -BLOCK.roof / HOUSE.tall],
  housing_front: [1 / HOUSE.wide, 0, 0.5, 0, 1 / HOUSE.tall, -BLOCK.roof / HOUSE.tall],
  housing_roof: [-1 / HOUSE.wide, 0, 0.5, 0, 1 / HOUSE.top, -HOUSING.back / HOUSE.top],
  housing_back: [-1 / HOUSE.wide, 0, 0.5, 0, 1 / HOUSE.tall, -BLOCK.roof / HOUSE.tall],
};

// A livery material with its picture laid by metres as LAID says.
function laid(material, name) {
  const [a, b, c, d, e, f] = LAID[name];
  material.map.matrixAutoUpdate = false;
  material.map.matrix.set(a, b, c, d, e, f, 0, 0, 1);
  if (material.emissiveMap) material.emissiveMap = material.map;
  return material;
}

// A tiling picture at `metres` to one tile, over the model's uv in metres.
function tiled(material, metres) {
  material.map.wrapS = material.map.wrapT = THREE.RepeatWrapping;
  material.map.repeat.set(1 / metres, 1 / metres);
  material.map.needsUpdate = true;
  if (material.emissiveMap) material.emissiveMap = material.map;
  return material;
}

const hex = ([r, g, b]) => '#' + new THREE.Color(r, g, b).getHexString();
const SEAM = [0.536, 0.541, 0.546];                             // measures.py PAINTS seam: the white at 0.6
const ACCENT_SEAM = [0.179, 0.294, 0.6];                        // and accent_seam: the blue at 0.6

// The skins in riveted sheets of clean enamel (hullglb.js, "Plating"), the prongs' wrapped round them
// and the livery faces' under their own drawn canvases (pictured). At the lowest graphics level the
// plain paint is drawn.
const sheets = (plain, more) => ({ plain, plated: { finish: 'painted', sheet: 0.7, bumps: 1.2, ...more } });
const faced = (material, name) => sheets(laid(material, name), { map: false });
const ROUND = { from: 'round', about: FORK.prongs.map(([x, w]) => [x, FORK.y, w / 2]) };
function pictured(made, paints) {
  made.root.traverse((child) => {
    const paint = paints[child.userData.surface?.paint];
    if (paint?.plated?.map === false && child.material.userData.plated) child.material.map = paint.plain.map;
  });
}

// How each of the model's material names is painted: the livery faces wear today's drawn canvases,
// the rest the ship's own palette.
function paintsOf(m, mats) {
  return {
    flank_port: faced(mats.flank[1], 'flank_port'),
    flank_stbd: faced(mats.flank[0], 'flank_stbd'),
    front: faced(mats.front, 'front'),
    aft: faced(mats.aft, 'aft'),
    roof: faced(mats.roof, 'roof'),
    belly: faced(mats.belly, 'belly'),
    housing_port: faced(mats.housing[1], 'housing_port'),
    housing_stbd: faced(mats.housing[0], 'housing_stbd'),
    housing_front: faced(mats.housingFront, 'housing_front'),
    housing_roof: faced(mats.housingRoof, 'housing_roof'),
    housing_back: faced(mats.housingBack, 'housing_back'),
    hull: sheets(tiled(mats.skin, 1.5), { color: HULL.white, ...ROUND }),
    plate: m.plate,
    dark: m.dark,
    accent: sheets(m.accent, ROUND),
    seam: { color: hex(SEAM), rough: 0.6 },
    accent_seam: { color: hex(ACCENT_SEAM), rough: 0.5 },
    under: { color: HULL.belly, rough: 0.6 },
    metal: { color: HULL.metal, rough: 0.4, metal: 0.3 },            // light grey satin, as today's bells and collars
    bright: { color: '#DBDEE0', rough: 0.15, kind: 'metal' },
    burnt: { color: '#3B3631', rough: 0.7, metal: 0.2 },
    black: { color: COLOURS.frame, rough: 0.5, metal: 0.3 },
    orange: { color: HULL.orange, rough: 0.5 },
    foil: tiled(mats.foil, 0.3),
    blanket: tiled(mats.blanket, 0.5),
    gold: { color: HULL.foil, rough: 0.35, kind: 'metal' },
    handle: { color: COLOURS.handle, rough: 0.45 },
    yellow: { color: '#E5B526', rough: 0.6 },
    rubber: { color: '#1B1D20', rough: 0.9, kind: 'dark' },
    well: { color: '#0D1014', kind: 'dark' },
    turret: { color: HULL.white, rough: 0.35 },
    aperture: { color: '#0A0E12', kind: 'glass' },
    dish: { color: '#E9EBEC', rough: 0.5 },
    glass: mats.glass,
    port: { color: '#385B7A', kind: 'glass', rough: 0.06, mirror: 1.1 },  // the hangar's lights glint in the panes
    lamp_landing: lit(LAMP.landing),
    lamp_amber: lit(LAMPS.amber),
  };
}

// The well doors, hung on the model's hinges (built shut at rotation 0), each opening away from
// the well's middle: `toward` is the way the leaf reaches across the well from its hinge.
const DOORS = { well_port_in: 1, well_port_out: -1, well_stbd_in: -1, well_stbd_out: 1, well_nose_port: -1, well_nose_stbd: 1 };

// The remove-before-flight tags (measures.py TAGS), each a leg group of its own so it goes in with
// the gear: a lanyard and the drawn flag.
const TAGS = [[0, 3.0, 10.41], [2.5, 3.02, 7.26], [-2.5, 3.02, 7.26], [0.3, 1.3, -3.4]];
const LANDING = [[3.607, 1.593, -8.6, 'gear_port'], [-3.607, 1.593, -8.6, 'gear_stbd'], [0.12, 1.97, 4.68, 'gear_nose'], [-0.12, 1.97, 4.68, 'gear_nose']];
const NAV = [[2.75, 3.0, 5.9, '#FF4B3E'], [-2.75, 3.0, 5.9, '#52FF8A']];
const BEACONS = [[0, HOUSING.roof + 0.09, -6.62], [0, BLOCK.belly - 0.09, -7.2]];
const JET_LIP = 1.43;                                           // a lift jet's nozzle ends here
const THROAT = { r: 0.42, z: -11.22 };                          // the bells' throats

function tagged(g, mats) {
  return TAGS.map((at) => {
    const tag = leg(g, at);
    box(tag, 0.01, 0.06, 0.01, mats.dark, at[0], at[1] - 0.04, at[2]);
    const flag = put(tag, new THREE.PlaneGeometry(0.055, 0.3), mats.tag, [at[0], at[1] - 0.22, at[2]]);
    flag.rotation.y = Math.PI / 2;
    return bake(tag, false);
  });
}


///////////////
// Engines and jets
///////////////

// A plume: a lit cone and a halo in a group of its own, pointing along `dir` from its lip; hidden
// and shrunk to its lip at rest.
function plume(parent, at, dir, r, long, color) {
  const fire = new THREE.Group();
  fire.position.set(...at);
  fire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
  parent.add(fire);
  const cone = cyl(fire, r * 0.15, r * 0.8, long, basic(color, { opacity: 0.55, additive: true, fog: false }), 0, long / 2, 0, 12, false);
  cone.material.depthWrite = false;
  const halo = glow(fire, color, r * 4, 0, 0.1, 0, 0.8);
  fire.visible = false;
  fire.scale.setScalar(0.001);
  return { fire, cone, halo };
}

function engines(g) {
  const flames = [-1, 1].map((s) => plume(g, [s * ENGINES.x, ENGINES.y, ENGINES.lip], [0, 0, -1], ENGINES.r, 6, PLUME.mains));
  const jets = JETS.map(([x, z]) => plume(g, [x, BLOCK.belly - 0.12, z], [0, -1, 0], 0.26, 1.4, PLUME.jets));
  return { flames, jets };
}

///////////////
// The deck behind the glass
///////////////

// What the dome's panes and the bridge windows show from outside: the dome deck lit, its floor,
// walls, the side consoles, the helm chair and the chart table, in flat lit colours in one mesh.
// The room itself is built only aboard; while it is (`seen`, stamped by the ship's idle), this
// draws nothing, so the two never stand in each other.
const LOUNGE = { floor: '#5A616B', wall: '#D9D8CF', back: '#CFCEC4', ceiling: '#E6E3D6', console: '#8C9399', top: '#5B6168', chair: '#A9AFB5', table: '#4A5058', chart: '#3F86B8', lamp: '#FFF4DA', amber: '#FFB627', green: '#6DFFA8' };
function deckBehindGlass(g) {
  const F = DECK.dome;
  const top = HOUSING.roof;
  const IN = HOUSING.inner - 0.02;
  const [zf, za] = [HOUSING.brow - 0.05, HOUSING.back + 0.2];
  const parts = [];
  const slab = (w, h, d, colour, x, y, z) => parts.push([new THREE.BoxGeometry(w, h, d).translate(x, y, z), colour]);
  slab(IN * 2, 0.02, za - zf, LOUNGE.floor, 0, F + 0.01, (zf + za) / 2);                    // the floor
  for (const s of [-1, 1]) slab(0.02, top - F, Math.abs(za - zf), LOUNGE.wall, s * IN, (F + top) / 2, (zf + za) / 2);  // the side walls
  slab(IN * 2, top - F, 0.02, LOUNGE.back, 0, (F + top) / 2, za);                            // the back wall
  slab(IN * 2, 0.02, Math.abs(za - zf), LOUNGE.ceiling, 0, top - 0.01, (zf + za) / 2);       // the ceiling round the dome's foot
  for (const s of [-1, 1]) {
    slab(0.45, 0.8, 1.2, LOUNGE.console, s * 1.3, F + 0.4, -3.9);                            // the side consoles
    slab(0.45, 0.03, 1.2, LOUNGE.top, s * 1.3, F + 0.81, -3.9);
    for (let k = 0; k < 4; k += 1) slab(0.05, 0.02, 0.05, k % 2 ? LOUNGE.green : LOUNGE.amber, s * 1.2, F + 0.83, -3.5 - k * 0.25);
    slab(0.03, 0.5, 1.0, LOUNGE.top, s * (IN - 0.02), F + 1.05, -3.9);                       // the panels on the walls above them
  }
  slab(0.55, 0.12, 0.55, LOUNGE.chair, 0, F + 0.5, -4.1);                                    // the helm chair: pan, back and headrest
  slab(0.55, 0.85, 0.12, LOUNGE.chair, 0, F + 0.95, -4.42);
  slab(0.3, 0.2, 0.1, LOUNGE.chair, 0, F + 1.45, -4.44);
  slab(0.12, 0.45, 0.12, LOUNGE.top, 0, F + 0.22, -4.1);
  slab(1.4, 0.5, 0.4, LOUNGE.table, 0, F + 0.3, -3.25);                                      // the chart table and its lit chart
  slab(1.3, 0.02, 0.36, LOUNGE.chart, 0, F + 0.56, -3.25);
  slab(0.6, 0.02, 0.3, LOUNGE.lamp, 0, top - 0.03, -5.9);                                    // the ceiling lamp
  let count = 0;
  const made = parts.map(([geometry, colour]) => {
    const flat = geometry.toNonIndexed();
    const c = new THREE.Color(colour);
    flat.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: flat.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
    count += flat.attributes.position.count;
    return flat;
  });
  const position = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  let at = 0;
  for (const flat of made) {
    position.set(flat.attributes.position.array, at * 3);
    color.set(flat.attributes.color.array, at * 3);
    at += flat.attributes.position.count;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.computeBoundingSphere();
  const lounge = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true }));
  lounge.name = 'trident-deck-behind-glass';
  lounge.userData.seen = -Infinity;
  lounge.userData.aboard = false;                          // drawn only from outside: the tests that look from the room leave it out
  lounge.onBeforeRender = () => geometry.setDrawRange(0, performance.now() - lounge.userData.seen < 300 ? 0 : Infinity);
  g.add(lounge);
  return lounge;
}

///////////////
// The hull
///////////////

export function build(g, m) {
  const mats = materials(m);
  const paints = paintsOf(m, mats);
  const made = hull(g, BYTES, paints);
  pictured(made, paints);
  const { nodes } = made;
  const gearBy = legs(made, { gear_port: GEAR.main.well, gear_stbd: [-GEAR.main.well[0], GEAR.main.well[1], GEAR.main.well[2]], gear_nose: [0, 2.6, 4.0] });
  const { riser } = legs(made, { riser: [-2.92, BLOCK.belly, -10.05] });
  const { yard } = grounded(made, ['yard']);
  const cart = put(nodes.yard, new THREE.PlaneGeometry(0.5, 0.29), mats.cart, [-5.4, 0.42, -10.02]);
  cart.castShadow = false;
  for (const [x, y, z, name] of LANDING) {
    const ahead = name === 'gear_nose' ? vec([0, 0, 1]) : vec([Math.sign(x) * 0.45, -0.15, 1]).normalize();  // the way each lamp looks, as the model aims it
    glow(gearBy[name], LAMP.landing, 0.55, ...vec([x, y, z]).addScaledVector(ahead, 0.08).toArray(), 0.55);
  }
  const gearLegs = [gearBy.gear_port, gearBy.gear_stbd, gearBy.gear_nose];
  const tags = tagged(g, mats);
  const wells = Object.entries(DOORS).map(([name, toward]) => {
    const node = nodes[name];
    const open = -toward * WELL.open;
    node.rotation.z = open;
    return { hinge: node, open };
  });
  const heat = basic(PLUME.jets, { opacity: 0, additive: true, fog: false });
  const throats = JETS.map(([jx, jz]) => {
    const throat = put(g, new THREE.CircleGeometry(0.22, 24), heat, [jx, JET_LIP + 0.03, jz]);
    throat.rotation.x = Math.PI / 2;
    throat.visible = false;
    return throat;
  });
  const bells = [-1, 1].map((s) => {
    const throat = put(g, new THREE.CircleGeometry(THROAT.r, 24), basic(PLUME.bell, { opacity: 0, additive: true, fog: false }), [s * ENGINES.x, ENGINES.y, THROAT.z]);
    throat.rotation.y = Math.PI;
    throat.visible = false;
    return throat;
  });
  ball(g, 0.045, lit(LAMP.tail), 0, ENGINES.y, -12.4, 8, 6, false);
  glow(g, LAMP.tail, 0.5, 0, ENGINES.y, -12.44, 0.7);
  for (const [x, y, z, colour] of NAV) nav(g, x, y, z, colour);
  const lens = lit(BEACON.off);
  const halos = BEACONS.map((at) => {
    ball(g, 0.055, lens, ...at, 10, 6, false);
    return glow(g, BEACON.on, 1.1, ...at, 0);
  });
  const fires = engines(g);
  const way = outside(g, m, nodes);
  const lounge = deckBehindGlass(g);
  // `legs` holds everything that is not under the ship in flight (the gear, the tags and the power
  // hose, and the ground equipment), which the flight scene (flight.js) hides.
  return {
    ...way,
    ...fires,
    legs: [...gearLegs, riser, ...tags, yard],
    gear: gearLegs,
    stands: [yard],
    wells,
    throats,
    bells,
    beacon: { lens, halos, on: false },
    level: { jets: 0, mains: 0, wells: 0 },
    lounge,
  };
}

// The well doors, k 0 open to 1 shut.
function shut(parts, k) {
  if (!parts.wells || Math.abs(parts.level.wells - k) < 1e-4) return;
  parts.level.wells = k;
  for (const { hinge, open } of parts.wells) hinge.rotation.z = open * (1 - k);
}

// Lights the lift jets and the engines: each plume's length and brightness follow its thrust, and
// at 0 it is gone, so the berth is dark and nothing hangs past the hull. The glow in the jets'
// throats and the engines' bells follows with them; and a burn on the mains means the ship is
// flying, so the gear wells are shut (idle opens them again on the berth).
export function burn(parts, { jets = 0, mains = 0 } = {}) {
  if (!parts?.level) return;
  const set = (list, k, long) => {
    for (const { fire, cone, halo } of list) {
      fire.visible = k > 0.003;
      if (!fire.visible) {
        fire.scale.setScalar(0.001);
        continue;
      }
      fire.scale.set(0.6 + 0.4 * k, long * k, 0.6 + 0.4 * k);
      cone.material.opacity = 0.55 * k;
      halo.material.opacity = 0.85 * k;
    }
  };
  const heat = (list, k) => {
    for (const made of list ?? []) {
      made.visible = k > 0.003;
      made.material.opacity = Math.min(1, k * 1.1);
    }
  };
  if (Math.abs(jets - parts.level.jets) > 1e-4) {
    parts.level.jets = jets;
    set(parts.jets, jets, 1);
    heat(parts.throats, jets);
  }
  if (Math.abs(mains - parts.level.mains) > 1e-4) {
    parts.level.mains = mains;
    set(parts.flames, mains, 1);
    heat(parts.bells, mains);
    if (mains > 0.003) shut(parts, 1);
  }
}

// The hull's own motion every frame the owner is aboard (trident.js idle): what the cabin is doing
// is in drive (contract.md, "Flying from inside"). The well doors shut as the gear folds (between
// flight 0.05 and 0.35) and open again as it settles; the red beacons flash; the glow in the bells
// flickers as the mains spool, steadying at full burn.
export function idle(t, parts, drive = {}) {
  if (!parts?.level) return;
  shut(parts, between(drive.flight ?? 0, ...WELL.shut));
  const on = t % BEACON.period < BEACON.flash;
  if (parts.beacon && on !== parts.beacon.on) {
    parts.beacon.on = on;
    parts.beacon.lens.color.set(on ? BEACON.on : BEACON.off);
    for (const halo of parts.beacon.halos) halo.material.opacity = on ? 0.95 : 0;
  }
  const k = parts.level.mains;
  if (k > 0.003) {
    parts.bells?.forEach((made, i) => {
      const flicker = 0.5 + 0.5 * Math.sin(t * 47 + i * 1.7) * Math.sin(t * 13 + i);
      made.material.opacity = Math.min(1, k * 1.1) * (1 - (0.08 + 0.3 * (1 - k)) * flicker);
    });
  }
}
