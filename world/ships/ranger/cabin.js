// The Ranger's crew cabin and its rear airlock (areas cabin and airlock).
//
// The crew cabin, behind the cockpit and one compartment with it (zone cabin): the inner shell
// under the sloping side walls, padded grey; Doyle's and Romilly's seats behind the two front
// seats; equipment racks low along both sides; the room side of the port hatch, its well walled
// off between the racks, with its jambs through the hull, its frame, a grab handle, the hatch
// lever and its status lamp, and the door's inner liner while the door is shut; TARS clamped
// upright on his floor track in the aft starboard corner, four brushed aluminium slabs with a
// small screen and his cue light ("I have a cue light I can turn on when I'm joking"); the aft
// bulkhead with its labelled lockers and the inner airlock door, a sliding door parked open in
// its pocket; grab rails along the roof and the ceiling strip lamp.
//
// The rear airlock behind it (zone airlock), where "Tars ... MOVES to the rear airlock": a
// narrow compartment with its own walls and ceiling, the suit lockers either side, one open on a
// white EVA suit, a flush hatch in the floor, the docking trunk overhead up into the dorsal
// collar with its hatch wheel and the rungs up to it, and the airlock control on the starboard
// wall, Mann's lever: pulled, it springs back and the wheel turns a quarter, but the hatch never
// opens. Docked on the berth it reads IMPERFECT CONTACT - HATCH LOCKOUT; in flight, NO DOCKING
// TARGET.
//
// Everything is in the hull's own coordinates (plan.js): +z the nose, +x port, the floor at
// FLOOR. Pieces that never move are merged into one mesh for each material.
import { THREE, std, canvasTex, sign } from '../../../storyboard/rig.js';
import { slab } from '../../../storyboard/shipkit.js';
import { between } from '../stock.js';
import { CABIN, AIRLOCK, DOORWAYS as ALL, SEATS, HATCH, FLOOR, TILE, TIMING, sec, seatBlocks } from './plan.js';
import { PAL, mats, shell, crewSeat, ring, surf, overU, headU, onBand, drawLockers, lockerDoor, stencil, plateOn, compact, lit, SHELL } from './kit.js';

// The cabin as plan.js gives it, with each rear seat blocked round a gap where its seated eye is,
// as the front seats are, so the eye is over the floor though the feet cannot walk into the seat.
export const AREAS = [
  { ...CABIN, blocks: [...seatBlocks(SEATS.doyle.at), ...seatBlocks(SEATS.romilly.at), ...CABIN.blocks.slice(2)] },
  AIRLOCK,
];
export const DOORWAYS = ALL.filter((doorway) => doorway.id === 'cabin-airlock');

///////////////
// Measurements
///////////////

const [DOORWAY] = DOORWAYS;
const AFT = DOORWAY.at[2];                                     // the aft bulkhead's cabin face, and the doorway in it
const FORE = CABIN.shapes[0].at[1] + CABIN.shapes[0].half[1];  // where the cabin meets the cockpit
const SIDE = CABIN.shapes[0].half[0];                          // the racks' fronts, either side of the cabin's floor
const DOOR = { half: DOORWAY.span[0] / 2, top: FLOOR + DOORWAY.span[1] };
const BULK = 0.15;                                               // the bulkhead's thickness: the door's pocket is in it
const RACK = FLOOR + 0.82;                                       // the racks' tops
// The lockers on the bulkhead either side of the door: half their width, the middle of each, how
// far they stand out from it, and their tops.
const LOCKER = { half: 0.45, x: 1.0, deep: 0.16, top: FLOOR + 1.9 };
// TARS: the middle of his footprint, his slabs (wide, tall, deep, the gap between) and how high
// his clamps hold him off the floor.
const TARS = { at: [CABIN.anchors.tars.at[0], CABIN.anchors.tars.at[2] + 0.12], wide: 0.12, tall: 1.5, deep: 0.26, gap: 0.014, clamp: 0.04, joint: 0.03 };
// The airlock: its walls either side, its aft wall, the face of the bulkhead on its side, its
// ceiling; the suit lockers' bays along each wall and how far in they stand; the floor hatch.
const LOCK = { x: 1.0, aft: 0.2, fore: AFT - BULK, top: 4.05, bays: [3.55, 4.45, 5.35], face: 0.75, hatch: 3.0 };
// The docking trunk up to the collar: its middle, radius, and the height of its hatch.
const TRUNK = { z: 1.0, r: 0.78, top: 4.45 };
const PANEL = { z: 1.9, y: 2.95 };                  // the airlock control on the starboard wall
const LEVER = (70 * Math.PI) / 180;                 // how far the hatch lever is thrown
const PULL = 1.25;                                  // how far the airlock lever is pulled
const FLASH = 2.5;                                  // seconds the airlock display flashes its warning

const TAU = Math.PI * 2;
const ease = (p) => p * p * (3 - 2 * p);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// The inner shell's section at z, as kit.shell has it: top, shoulder and chine on the +x side.
const inner = (z) => ring(sec(z), SHELL);
// How far out the inner wall stands at height y, at z.
function wallAt(z, y) {
  const [[tx, ty], [sx, sy], [cx, cy]] = inner(z);
  if (y <= sy) return cx + ((y - cy) / (sy - cy)) * (sx - cx);
  return sx + ((y - sy) / (ty - sy)) * (tx - sx);
}
// How high the inner roof is over x, at z.
function roofAt(z, x) {
  const [[tx, ty], [sx, sy]] = inner(z);
  const ax = Math.abs(x);
  if (ax <= tx) return ty;
  return ty + ((ax - tx) / (sx - tx)) * (sy - ty);
}

///////////////
// Merged pieces
///////////////

const CUBE = new THREE.BoxGeometry(1, 1, 1);
const ROUND = new THREE.CylinderGeometry(1, 1, 1, 12);
const FINE = new THREE.CylinderGeometry(1, 1, 1, 6);
const spot = new THREE.Vector3();
const size = new THREE.Vector3();
const spin = new THREE.Quaternion();
const tilt = new THREE.Euler();
const shift = new THREE.Matrix4();

// A copy of a shape, scaled, turned (Euler angles or a quaternion) and moved into a pile of
// pieces to be merged into one mesh.
function put(pile, shape, x, y, z, sx = 1, sy = 1, sz = 1, turn = null) {
  const piece = shape.index ? shape.toNonIndexed() : shape.clone();
  if (turn?.isQuaternion) spin.copy(turn);
  else spin.setFromEuler(tilt.set(...(turn ?? [0, 0, 0])));
  piece.applyMatrix4(shift.compose(spot.set(x, y, z), spin, size.set(sx, sy, sz)));
  pile.push(piece);
  return piece;
}
const cube = (pile, w, h, d, x, y, z, turn) => put(pile, CUBE, x, y, z, w, h, d, turn);
const rod = (pile, r, h, x, y, z, turn, shape = ROUND) => put(pile, shape, x, y, z, r, h, r, turn);

// A bar of square section t from a to b.
function beam(pile, a, b, t) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const way = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.clone().sub(from).normalize());
  return put(pile, CUBE, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, t, t, from.distanceTo(to), way);
}

// A flat convex piece through the given corners, turned to face `facing`; its texture laid in
// metres, TILE to a sheet, as the shell's is.
function poly(pile, corners, facing) {
  const p = corners.map((c) => new THREE.Vector3(...c));
  const n = new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[2], p[0])).normalize();
  const flip = n.dot(new THREE.Vector3(...facing)) < 0;
  if (flip) n.negate();
  const [ax, ay, az] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
  const uv = (v) => (ax >= ay && ax >= az ? [v.z / TILE, v.y / TILE] : ay >= az ? [v.x / TILE, v.z / TILE] : [v.x / TILE, v.y / TILE]);
  const position = [];
  const normal = [];
  const uvs = [];
  for (let i = 1; i < p.length - 1; i += 1) {
    for (const v of flip ? [p[0], p[i + 1], p[i]] : [p[0], p[i], p[i + 1]]) {
      position.push(v.x, v.y, v.z);
      normal.push(n.x, n.y, n.z);
      uvs.push(...uv(v));
    }
  }
  const piece = new THREE.BufferGeometry();
  piece.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  piece.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  piece.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  pile.push(piece);
  return piece;
}

// A flat outline [x, y] (any shape, holes allowed) in the plane z, facing +z; `back` turns it to
// face -z. Its texture in metres, TILE to a sheet.
function outline(pile, points, z, { holes = [], back = false } = {}) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  const piece = new THREE.ShapeGeometry(shape);
  const uv = piece.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / TILE, uv.getY(i) / TILE);
  if (back) piece.rotateY(Math.PI);
  piece.translate(0, 0, z);
  return put(pile, piece, 0, 0, 0);
}

// The pile made into one mesh, or nothing when it is empty.
function bake(parent, pile, material, name = '') {
  if (!pile.length) return null;
  const total = pile.reduce((sum, piece) => sum + piece.getAttribute('position').count, 0);
  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  let at = 0;
  for (const piece of pile) {
    const count = piece.getAttribute('position').count;
    position.set(piece.getAttribute('position').array, at * 3);
    normal.set(piece.getAttribute('normal').array, at * 3);
    if (piece.getAttribute('uv')) uv.set(piece.getAttribute('uv').array, at * 2);
    at += count;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

// A printed face, lit by the room as a painted panel is (a sign glows; this does not): w by h
// metres facing +z, drawn on a canvas. `cut` keeps only what is drawn.
function printed(parent, w, h, draw, { ppm = 200, cut = false, rough = 0.8, x = 0, y = 0, z = 0, ry = 0, rx = 0 } = {}) {
  const material = std('#FFFFFF', { rough });
  material.map = canvasTex(Math.max(2, Math.round(w * ppm)), Math.max(2, Math.round(h * ppm)), draw);
  if (cut) material.alphaTest = 0.5;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, 0);
  parent.add(mesh);
  return mesh;
}

// A point lamp.
function lamp(parent, color, power, reach, decay, at) {
  const light = new THREE.PointLight(color, power, reach, decay);
  light.position.set(...at);
  parent.add(light);
  return light;
}

///////////////
// Faces, drawn on canvas
///////////////

// TARS's brushed metal: a fine vertical grain.
function brushed() {
  return canvasTex(64, 256, (pen, w, h) => {
    pen.fillStyle = '#F2F2F2';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 1) {
      const v = 214 + Math.round(36 * Math.abs(Math.sin(i * 12.9898) * Math.cos(i * 4.1414)));
      pen.fillStyle = `rgba(${v},${v},${v},0.8)`;
      pen.fillRect(i, 0, 1, h);
    }
  });
}

// A rack's front: drawers and hatches in a row, each stencilled, with a latch.
function rackFront(names) {
  return (pen, w, h) => {
    pen.fillStyle = '#6C7178';
    pen.fillRect(0, 0, w, h);
    const each = w / names.length;
    names.forEach((name, i) => {
      const [x0, x1] = [i * each + 4, (i + 1) * each - 4];
      plateOn(pen, x0, h * 0.08, x1, h * 0.92, i % 2 ? '#80858C' : '#7A7F86', h * 0.02);
      pen.fillStyle = '#E2E4E2';
      pen.fillRect(x0 + (x1 - x0) * 0.12, h * 0.18, (x1 - x0) * 0.76, h * 0.2);
      pen.fillStyle = '#2A2D32';
      pen.fillRect((x0 + x1) / 2 - each * 0.12, h * 0.62, each * 0.24, h * 0.06);
      stencil(pen, name, (x0 + x1) / 2, h * 0.28, h * 0.13, '#1E2125', 'center', (x1 - x0) * 0.7);
    });
  };
}

// The lockers on the starboard side of the bulkhead, laid out as kit.drawLockers lays the port.
const STORES = [[0.02, 0.03, 0.48, 0.48, 'FOOD'], [0.52, 0.03, 0.98, 0.48, 'H2O'], [0.02, 0.52, 0.48, 0.97, 'TOOLS'], [0.52, 0.52, 0.98, 0.97, 'STOWAGE C']];
const LOCKERS = [[0.02, 0.03, 0.32, 0.48], [0.35, 0.03, 0.65, 0.48], [0.68, 0.03, 0.98, 0.48], [0.02, 0.52, 0.48, 0.97], [0.52, 0.52, 0.98, 0.97]];
function drawStores(pen, w, h) {
  pen.fillStyle = '#5F646B';
  pen.fillRect(0, 0, w, h);
  for (const [x0, y0, x1, y1, name] of STORES) lockerDoor(pen, x0 * w, y0 * h, x1 * w, y1 * h, name);
}

// The largest letter size, up to `most`, at which `words` stencilled fit `wide`: about 0.66 of the
// size a letter, the tracking included.
const fit = (words, wide, most) => Math.min(most, wide / (0.66 * Math.max(1, words.length)));

// A short stencilled placard: dark letters on a pale plate, or pale on dark.
function placard(lines, { back = '#C9CCD0', ink = '#1E2125', edge = '#43474D' } = {}) {
  return (pen, w, h) => {
    pen.fillStyle = back;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = edge;
    pen.lineWidth = Math.max(2, h * 0.05);
    pen.strokeRect(1, 1, w - 2, h - 2);
    lines.forEach((words, i) => stencil(pen, words, w / 2, (h * (i + 0.5)) / lines.length, fit(words, w * 0.88, (h / lines.length) * 0.56), ink));
  };
}

// The inner door liner's placard: how the hatch is worked.
function hatchPlacard(pen, w, h) {
  placard(['SIDE HATCH', 'LEVER DOWN TO OPEN'], { back: '#D8DADC' })(pen, w * 0.88, h);
  pen.fillStyle = '#D8DADC';
  pen.fillRect(w * 0.88, 0, w * 0.12, h);
  pen.strokeStyle = '#43474D';
  pen.lineWidth = Math.max(2, h * 0.05);
  pen.strokeRect(1, 1, w - 2, h - 2);
  pen.fillStyle = '#C21F1A';
  pen.beginPath();
  pen.moveTo(w * 0.9, h * 0.3);
  pen.lineTo(w * 0.98, h * 0.3);
  pen.lineTo(w * 0.94, h * 0.78);
  pen.closePath();
  pen.fill();
}

// TARS's screen: his setting in two short lines, pale on black. The cursor is a lamp of its own.
function tarsScreen(top, value) {
  return (pen, w, h) => {
    pen.fillStyle = '#04070A';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#1C2228';
    pen.lineWidth = 3;
    pen.strokeRect(1, 1, w - 2, h - 2);
    stencil(pen, top, w * 0.08, h * 0.3, fit(top, w * 0.62, h * 0.3), '#DDEBF2', 'left');
    stencil(pen, value, w * 0.08, h * 0.72, fit(value, w * 0.62, h * 0.34), '#DDEBF2', 'left');
  };
}

// The airlock control's display: one or two lines in a colour, on black.
function lockScreen(lines, color) {
  return (pen, w, h) => {
    pen.fillStyle = '#060605';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#26282B';
    pen.lineWidth = 4;
    pen.strokeRect(2, 2, w - 4, h - 4);
    lines.forEach((words, i) => stencil(pen, words, w / 2, (h * (i + 0.5)) / lines.length, fit(words, w * 0.86, Math.min(h * 0.3, (h / lines.length) * 0.58)), color));
  };
}

// The airlock control's face: its name, the display's bezel, the lockout lamp's legend, and the
// lever's slot in a black and yellow border.
function lockPanel(pen, w, h) {
  pen.fillStyle = '#6F747B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = PAL.edge;
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  stencil(pen, 'AIRLOCK CONTROL', w / 2, h * 0.06, h * 0.045);
  pen.fillStyle = '#1A1C1F';
  pen.fillRect(w * 0.08, h * 0.11, w * 0.84, h * 0.24);
  stencil(pen, 'DOCK HATCH', w * 0.3, h * 0.42, h * 0.04);
  stencil(pen, 'LOCKOUT', w * 0.72, h * 0.5, h * 0.038);
  const [x0, y0, x1, y1] = [w * 0.1, h * 0.47, w * 0.5, h * 0.95];
  const band = 10;
  pen.save();
  pen.beginPath();
  pen.rect(x0, y0, x1 - x0, y1 - y0);
  pen.clip();
  for (let k = -h; k < w + h; k += band * 2) {
    pen.fillStyle = '#E8B21C';
    pen.beginPath();
    pen.moveTo(k, y0);
    pen.lineTo(k + band, y0);
    pen.lineTo(k + band + (y1 - y0), y1);
    pen.lineTo(k + (y1 - y0), y1);
    pen.closePath();
    pen.fill();
  }
  pen.restore();
  pen.fillStyle = '#15171A';
  pen.fillRect(x0 + 8, y0 + 8, x1 - x0 - 16, y1 - y0 - 16);
  stencil(pen, 'PULL', (x0 + x1) / 2, y1 - 20, h * 0.04, '#E8B21C');
  for (let i = 0; i < 3; i += 1) {
    pen.fillStyle = '#2A2D32';
    pen.beginPath();
    pen.arc(w * 0.6 + i * w * 0.13, h * 0.72, h * 0.03, 0, TAU);
    pen.fill();
    stencil(pen, ['EQUAL', 'VENT', 'PRESS'][i], w * 0.6 + i * w * 0.13, h * 0.8, fit('EQUAL', w * 0.12, h * 0.026));
  }
  stencil(pen, '101.3 kPa', w * 0.73, h * 0.9, h * 0.034, '#1E2125');
}

// The white EVA suit hanging in the open locker on side s (+1 port), as the Endurance's crew wear
// them, in the round: its life support pack against the locker's back, the torso with the chest
// unit, the neck ring and the helmet with its gold visor, the arms at its sides with grey rings
// at the joints and orange patches, grey gloves, the legs and grey boots, on its hanger bar.
// Its helmet is kept an eye's reach back from the locker's front, where the owner can stand.
function suit(piles, s, z) {
  const x = (v) => s * v;
  cube(piles.suitGrey, 0.11, 0.62, 0.42, x(0.925), FLOOR + 1.27, z);       // the pack
  cube(piles.suit, 0.24, 0.5, 0.44, x(0.77), FLOOR + 1.2, z);              // the torso
  cube(piles.suit, 0.22, 0.2, 0.36, x(0.77), FLOOR + 0.86, z);             // the hips
  put(piles.suitGrey, ROUND, x(0.77), FLOOR + 0.96, z, 0.13, 0.04, 0.23);  // the waist ring
  cube(piles.suitGrey, 0.05, 0.2, 0.24, x(0.64), FLOOR + 1.18, z);         // the chest unit
  cube(piles.suitOrange, 0.01, 0.03, 0.08, x(0.613), FLOOR + 1.24, z - 0.06);
  rod(piles.suitGrey, 0.15, 0.05, x(0.81), FLOOR + 1.42, z);                          // the neck ring
  put(piles.suit, new THREE.SphereGeometry(0.15, 14, 10), x(0.88), FLOOR + 1.58, z);  // the helmet
  put(piles.visor, new THREE.SphereGeometry(0.152, 14, 8, s > 0 ? -0.9 : Math.PI - 0.9, 1.8, 0.9, 1.0), x(0.88), FLOOR + 1.58, z);
  for (const side of [-1, 1]) {
    const dz = side * 0.28;
    rod(piles.suit, 0.065, 0.3, x(0.77), FLOOR + 1.27, z + dz);                             // upper arm
    rod(piles.suitGrey, 0.07, 0.04, x(0.77), FLOOR + 1.11, z + dz);                         // elbow ring
    rod(piles.suit, 0.06, 0.28, x(0.76), FLOOR + 0.95, z + dz);                             // forearm
    cube(piles.suitOrange, 0.02, 0.06, 0.07, x(0.69), FLOOR + 1.3, z + dz);
    cube(piles.suitGrey, 0.08, 0.13, 0.07, x(0.75), FLOOR + 0.74, z + dz);                  // glove
    const lz = side * 0.11;
    rod(piles.suit, 0.085, 0.36, x(0.77), FLOOR + 0.56, z + lz);                            // thigh
    rod(piles.suitGrey, 0.088, 0.04, x(0.77), FLOOR + 0.36, z + lz);                        // knee ring
    rod(piles.suit, 0.075, 0.26, x(0.77), FLOOR + 0.21, z + lz);                            // shin
    cube(piles.suitOrange, 0.02, 0.06, 0.08, x(0.685), FLOOR + 0.55, z + lz);
    cube(piles.suitGrey, 0.24, 0.1, 0.13, x(0.74), FLOOR + 0.05, z + lz);                   // boot
  }
  beam(piles.frame, [x(0.94), FLOOR + 2.0, z - 0.36], [x(0.94), FLOOR + 2.0, z + 0.36], 0.03);   // the hanger bar
  beam(piles.frame, [x(0.94), FLOOR + 2.0, z], [x(0.93), FLOOR + 1.58, z], 0.02);
}

// A suit locker's door: its edge, the suit's number high on it, a vent low down.
function suitDoor(label) {
  return (pen, w, h) => {
    plateOn(pen, 0, 0, w, h, '#B9BEC4', w * 0.02);
    pen.fillStyle = '#E2E4E2';
    pen.fillRect(w * 0.15, h * 0.06, w * 0.7, h * 0.07);
    pen.strokeStyle = '#43474D';
    pen.lineWidth = 2;
    pen.strokeRect(w * 0.15, h * 0.06, w * 0.7, h * 0.07);
    stencil(pen, label, w / 2, h * 0.095, h * 0.045, '#1E2125', 'center', w * 0.62);
    stencil(pen, 'EMU', w / 2, h * 0.17, h * 0.03, '#2A2D32', 'center', w * 0.6);
    pen.fillStyle = '#E8B21C';
    pen.fillRect(w * 0.1, h * 0.22, w * 0.8, h * 0.012);
    pen.fillStyle = '#5A5F66';
    for (let k = 0; k < 6; k += 1) pen.fillRect(w * 0.22, h * (0.8 + k * 0.025), w * 0.56, h * 0.01);
  };
}

// The flush hatch in the airlock floor: its seam, the recessed handle and its stencil.
function drawFloorHatch(pen, w, h) {
  const [cx, cy, rr] = [w / 2, h / 2, w * 0.47];
  pen.fillStyle = '#2A2D32';
  pen.beginPath();
  pen.arc(cx, cy, rr, 0, TAU);
  pen.fill();
  pen.fillStyle = '#5A5F66';
  pen.beginPath();
  pen.arc(cx, cy, rr * 0.93, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#43474D';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.arc(cx, cy, rr * 0.7, 0, TAU);
  pen.stroke();
  pen.fillStyle = '#15171A';
  pen.fillRect(cx - w * 0.12, cy - h * 0.04, w * 0.24, h * 0.08);
  pen.fillStyle = '#7D8289';
  pen.fillRect(cx - w * 0.09, cy - h * 0.01, w * 0.18, h * 0.02);
  stencil(pen, 'AFT ACCESS', cx, cy - h * 0.2, h * 0.05, '#C9CCD0');
  stencil(pen, 'DO NOT OPEN IN FLIGHT', cx, cy + h * 0.2, h * 0.035, '#C9CCD0');
}

///////////////
// The crew cabin
///////////////

// One equipment rack along the side wall between z0 and z1 on side s (+1 port), from the cabin's
// edge out to the wall: its top, its front and its two ends.
function rack(pile, s, z0, z1) {
  const out = (z, y) => s * (wallAt(z, y) + 0.02);
  const x = s * SIDE;
  poly(pile, [[x, RACK, z0], [out(z0, RACK), RACK, z0], [out(z1, RACK), RACK, z1], [x, RACK, z1]], [0, 1, 0]);
  poly(pile, [[x, FLOOR, z0], [x, RACK, z0], [x, RACK, z1], [x, FLOOR, z1]], [-s, 0, 0]);
  for (const [z, way] of [[z0, -1], [z1, 1]]) poly(pile, [[x, FLOOR, z], [out(z, FLOOR), FLOOR, z], [out(z, RACK), RACK, z], [x, RACK, z]], [0, 0, way]);
}

// A wall of the hatch well at z, 4 cm thick, from the cabin's edge out to the inner shell and up
// to the roof.
function wellWall(pile, z) {
  const [, [sx, sy], [cx]] = inner(z);
  const pts = [[SIDE, FLOOR], [cx - 0.01, FLOOR], [sx - 0.01, sy], [SIDE, roofAt(z, SIDE) - 0.01]];
  const piece = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.04, bevelEnabled: false });
  const uv = piece.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / TILE, uv.getY(i) / TILE);
  return put(pile, piece, 0, 0, z);
}

// TARS, upright in his floor clamps, facing into the cabin: four gunmetal slabs side by side,
// each in three segments with dark joints between them, that catch the cabin's light; his
// display across the middle of his face, the cue light under it, the blinking cursor. Returns
// what moves: the group that lifts, the slabs that part, the screens to swap, the cue light and
// the cursor.
function tars(zone, m, piles) {
  const [x, z] = TARS.at;
  const group = new THREE.Group();
  group.name = 'ranger-tars';
  group.position.set(x, FLOOR, z);
  group.rotation.y = Math.PI / 2;                   // his front, +z here, faces +x: inboard
  zone.add(group);
  const skin = std('#7A8189', { rough: 0.3, metal: 0.85 });
  skin.map = brushed();
  skin.envMap = m.sheen;
  const joint = std(PAL.joint, { rough: 0.8 });
  const pitch = TARS.wide + TARS.gap;
  const segment = (TARS.tall - 2 * TARS.joint) / 3;
  const slabs = [-1.5, -0.5, 0.5, 1.5].map((k) => {
    const piece = new THREE.Group();
    piece.position.set(k * pitch, TARS.clamp, 0);
    piece.userData.home = k * pitch;
    group.add(piece);
    for (let i = 0; i < 3; i += 1) {
      const block = new THREE.Mesh(CUBE, skin);
      block.scale.set(TARS.wide, segment, TARS.deep);
      block.position.y = segment / 2 + i * (segment + TARS.joint);
      piece.add(block);
    }
    for (let i = 1; i < 3; i += 1) {
      const gap = new THREE.Mesh(CUBE, joint);
      gap.scale.set(TARS.wide - 0.02, TARS.joint, TARS.deep - 0.03);
      gap.position.y = i * (segment + TARS.joint) - TARS.joint / 2;
      piece.add(gap);
    }
    return piece;
  });
  // The dark core that shows between the slabs.
  const core = new THREE.Mesh(CUBE, joint);
  core.scale.set(4 * TARS.wide, TARS.tall - 0.04, TARS.deep - 0.05);
  core.position.y = TARS.clamp + TARS.tall / 2;
  group.add(core);
  // The display across the middle of his face, the four faces it can show, the cue light under it
  // and the cursor.
  const face = TARS.deep / 2;
  const high = TARS.clamp + TARS.tall - 0.26;
  const bezel = new THREE.Mesh(CUBE, joint);
  bezel.scale.set(0.47, 0.19, 0.014);
  bezel.position.set(0, high, face + 0.005);
  group.add(bezel);
  const screens = [['TARS', 'READY'], ['HUMOR', '100%'], ['HUMOR', '75%'], ['HONESTY', '90%']].map(([top, value], i) => {
    const screen = sign(group, 0.43, 0.15, tarsScreen(top, value), { x: 0, y: high, z: face + 0.0125, ppm: 900, fog: false });
    screen.visible = i === 0;
    return screen;
  });
  const cursor = new THREE.Mesh(CUBE, lit('#DDEBF2'));
  cursor.scale.set(0.018, 0.034, 0.002);
  cursor.position.set(0.15, high - 0.028, face + 0.0135);
  group.add(cursor);
  const cue = new THREE.Mesh(CUBE, lit('#1A1E22'));
  cue.scale.set(0.02, 0.02, 0.006);
  cue.position.set(0, high - 0.13, face + 0.004);
  group.add(cue);
  // Small fittings on his outer slabs: a grille low on each, and a port near the top.
  for (const [slab, y, h] of [[slabs[0], 0.3, 0.12], [slabs[3], 0.3, 0.12], [slabs[3], TARS.tall - 0.12, 0.05]]) {
    const fit = new THREE.Mesh(CUBE, joint);
    fit.scale.set(0.07, h, 0.006);
    fit.position.set(0, y, face + 0.002);
    slab.add(fit);
  }
  for (const slab of slabs) compact(slab);
  // The floor track and its clamps, which stay put as he lifts.
  const turn = (lx, lz) => [x + lz, z - lx];        // his frame to the hull's: +z his front is +x, +x his right is -z
  for (const lz of [-0.09, 0.09]) {
    const [ax, az] = turn(-0.42, lz);
    const [bx, bz] = turn(0.42, lz);
    beam(piles.deep, [ax, FLOOR + 0.012, az], [bx, FLOOR + 0.012, bz], 0.035);
  }
  for (const k of [-1.5, -0.5, 0.5, 1.5]) {
    for (const lz of [-1, 1]) {
      const [cx, cz] = turn(k * pitch, lz * (TARS.deep / 2 + 0.012));
      cube(piles.hazard, 0.03, TARS.clamp + 0.05, TARS.wide * 0.7, cx, FLOOR + (TARS.clamp + 0.05) / 2, cz);
    }
  }
  const [px, pz] = turn(0, TARS.deep / 2 + 0.11);
  cube(piles.edge, 0.2, 0.004, 0.62, px, FLOOR + 0.002, pz);
  return { group, slabs, screens, cue, cueOn: lit('#F4FAFF'), cueOff: cue.material, cursor };
}

function buildCabin(zone, m, own) {
  const padded = m.wall;
  const well = std('#4A4F56', { rough: 0.85 });
  const plate = std('#6E737A', { rough: 0.6, metal: 0.3 });
  const piles = { wall: [], console: [], deep: [], trim: [], edge: [], well: [], plate: [], frame: [], light: [], warm: [], hazard: [], fire: [], bag: [], strap: [], loom: [], bottle: [] };

  // The inner shell from the cockpit's edge back to the bulkhead, the side hatch's opening left
  // open in it, and the floor.
  shell(zone, FORE, AFT, m, { hatch: true, wall: padded });

  // The aft bulkhead round the airlock door, padded as the walls are.
  const back = inner(AFT);
  const [[tx, ty], [sx, sy], [cx]] = back;
  outline(piles.wall, [[DOOR.half, FLOOR], [cx, FLOOR], [sx, sy], [tx, ty], [-tx, ty], [-sx, sy], [-cx, FLOOR], [-DOOR.half, FLOOR], [-DOOR.half, DOOR.top], [DOOR.half, DOOR.top]], AFT);
  // The doorway through it: its sides, its head and the floor across it; the frame round it on
  // the cabin side; and the sliding door, parked open in its pocket to starboard, its leading edge
  // just showing, with its rubber seal and a pull.
  for (const s of [-1, 1]) poly(piles.deep, [[s * DOOR.half, FLOOR, AFT], [s * DOOR.half, DOOR.top, AFT], [s * DOOR.half, DOOR.top, AFT - BULK], [s * DOOR.half, FLOOR, AFT - BULK]], [-s, 0, 0]);
  poly(piles.deep, [[-DOOR.half, DOOR.top, AFT], [DOOR.half, DOOR.top, AFT], [DOOR.half, DOOR.top, AFT - BULK], [-DOOR.half, DOOR.top, AFT - BULK]], [0, -1, 0]);
  cube(piles.plate, DOOR.half * 2, 0.012, BULK + 0.02, 0, FLOOR + 0.006, AFT - BULK / 2);
  for (const s of [-1, 1]) cube(piles.trim, 0.06, DOOR.top - FLOOR + 0.06, 0.03, s * (DOOR.half + 0.03), (FLOOR + DOOR.top + 0.06) / 2, AFT + 0.015);
  cube(piles.trim, DOOR.half * 2 + 0.12, 0.06, 0.03, 0, DOOR.top + 0.03, AFT + 0.015);
  cube(piles.console, 0.9, DOOR.top - FLOOR - 0.01, 0.05, -DOOR.half - 0.45 + 0.03, (FLOOR + DOOR.top) / 2, AFT - BULK / 2);
  cube(piles.trim, 0.016, DOOR.top - FLOOR - 0.02, 0.07, -DOOR.half + 0.03 + 0.008, (FLOOR + DOOR.top) / 2, AFT - BULK / 2);
  cube(piles.trim, 0.012, 0.3, 0.02, -DOOR.half + 0.02, FLOOR + 1.05, AFT - BULK / 2 + 0.03);
  printed(zone, 0.56, 0.12, placard(['AIRLOCK']), { x: 0, y: DOOR.top + 0.16, z: AFT + 0.004, ppm: 300 });

  // The lockers either side of the door, labelled.
  for (const s of [-1, 1]) {
    const x = s * LOCKER.x;
    cube(piles.console, LOCKER.half * 2, LOCKER.top - FLOOR, LOCKER.deep, x, (FLOOR + LOCKER.top) / 2, AFT + LOCKER.deep / 2);
    const [w, h, y] = [LOCKER.half * 2 - 0.02, LOCKER.top - FLOOR - 0.02, (FLOOR + LOCKER.top) / 2];
    const face = AFT + LOCKER.deep + 0.002;
    printed(zone, w, h, s > 0 ? drawLockers : drawStores, { x, y, z: face, ppm: 450 });
    // Each door's latch handle and hinges standing off the face, and the frame between doors.
    for (const [x0, y0, x1, y1] of s > 0 ? LOCKERS : STORES) {
      const at = (fx, fy) => [x - w / 2 + fx * w, y + h / 2 - fy * h];
      const [hx, hy] = at(x1 - (x1 - x0) * 0.125, y0 + (y1 - y0) * 0.55);
      cube(piles.frame, 0.018, 0.07, 0.03, hx, hy, face + 0.015);
      for (const fy of [0.36, 0.84]) {
        const [gx, gy] = at(x0 + 0.01, y0 + (y1 - y0) * fy);
        cube(piles.trim, 0.016, 0.05, 0.016, gx, gy, face + 0.008);
      }
    }
    cube(piles.edge, w, 0.025, 0.02, x, y, face + 0.006);
  }

  // The racks along both sides, the port one broken by the hatch well, and what they carry.
  const wellAft = HATCH.aft - 0.04;
  const wellFore = HATCH.fore + 0.04;
  rack(piles.console, 1, wellFore, FORE);
  rack(piles.console, 1, AFT, wellAft);
  rack(piles.console, -1, AFT, FORE);
  printed(zone, FORE - wellFore - 0.04, RACK - FLOOR - 0.06, rackFront(['CO2 SCRUB', 'BATT 2']), { x: SIDE - 0.003, y: (FLOOR + RACK) / 2, z: (wellFore + FORE) / 2, ry: -Math.PI / 2, ppm: 420 });
  printed(zone, FORE - AFT - 0.06, RACK - FLOOR - 0.06, rackFront(['H2O', 'FOOD', 'O2 CANS', 'FIRST AID']), { x: -SIDE + 0.003, y: (FLOOR + RACK) / 2, z: (AFT + FORE) / 2, ry: Math.PI / 2, ppm: 420 });
  for (const s of [-1, 1]) {
    const z0 = s > 0 ? wellFore : AFT;
    beam(piles.trim, [s * (SIDE - 0.005), RACK + 0.01, z0 + 0.02], [s * (SIDE - 0.005), RACK + 0.01, FORE - 0.02], 0.025);
  }
  // On the racks: white stowage bags strapped down, two oxygen bottles in their cradle and a
  // tool case on the starboard one; a medical case and a cargo bag on the port one; a strap
  // rail along each top.
  cube(piles.bag, 0.42, 0.22, 0.55, -1.75, RACK + 0.11, 7.55);
  cube(piles.bag, 0.36, 0.18, 0.45, -1.72, RACK + 0.09, 6.95);
  for (const z of [7.4, 7.7, 6.85, 7.05]) cube(piles.strap, 0.46, 0.012, 0.04, -1.74, RACK + (z > 7.2 ? 0.225 : 0.185), z);
  for (const z of [7.55, 6.95]) cube(piles.hazard, 0.08, 0.05, 0.02, -1.52, RACK + 0.1, z);
  for (const dx of [0, 0.2]) {
    rod(piles.bottle, 0.08, 0.62, -1.62 - dx, RACK + 0.085, 6.25, [Math.PI / 2, 0, 0]);
    rod(piles.trim, 0.03, 0.06, -1.62 - dx, RACK + 0.085, 6.59, [Math.PI / 2, 0, 0], FINE);
  }
  for (const z of [6.05, 6.45]) cube(piles.strap, 0.48, 0.012, 0.03, -1.72, RACK + 0.172, z);
  for (const z of [6.05, 6.45]) cube(piles.trim, 0.46, 0.06, 0.04, -1.72, RACK + 0.02, z);
  cube(piles.console, 0.3, 0.14, 0.24, -1.7, RACK + 0.07, 5.82);
  cube(piles.frame, 0.34, 0.16, 0.42, 1.72, RACK + 0.08, 7.75);
  cube(piles.bag, 0.38, 0.2, 0.36, 1.72, RACK + 0.1, 7.27);
  cube(piles.strap, 0.4, 0.012, 0.035, 1.72, RACK + 0.205, 7.27);
  for (const s of [-1, 1]) {
    const [z0, z1] = s > 0 ? [wellFore, FORE] : [AFT, FORE];
    for (const y of [RACK + 0.25]) beam(piles.frame, [s * (wallAt(z0 + 0.1, y) - 0.03), y, z0 + 0.1], [s * (wallAt(z1 - 0.1, y) - 0.03), y, z1 - 0.1], 0.02);
  }

  // Along each shoulder: the cable loom in its clamps, a switch panel, a warm floodlight under
  // the shoulder; on the port side the loom stops short of the hatch.
  const shoulder = (z, u, lift) => surf(z, 1, 2, u, -lift, SHELL).at;
  for (const s of [-1, 1]) {
    const spans = s > 0 ? [[AFT + 0.02, HATCH.aft - 0.05], [HATCH.fore + 0.05, FORE]] : [[AFT + 0.02, FORE]];
    const mirror = (v) => [s * v.x, v.y, v.z];
    for (const [z0, z1] of spans) {
      for (let k = 0; k < 3; k += 1) beam(piles.loom, mirror(shoulder(z0, 0.03 + k * 0.025, 0.025)), mirror(shoulder(z1, 0.03 + k * 0.025, 0.025)), 0.022);
      for (let z = z0 + 0.1; z < z1; z += 0.45) {
        const at = shoulder(z, 0.055, 0.02);
        cube(piles.trim, 0.07, 0.07, 0.03, s * at.x, at.y, z);
      }
    }
    const flood = shoulder(7.6, 0.14, 0.045);
    cube(piles.trim, 0.16, 0.05, 0.1, s * flood.x, flood.y, 7.6);
    cube(piles.warm, 0.12, 0.012, 0.07, s * flood.x, flood.y - 0.027, 7.6);
  }
  const wallPanel = onBand(zone, 7.0, 5, 6, 0.55, 0.02, SHELL);
  printed(wallPanel, 0.62, 0.36, placard(['AVIONICS BAY 2', 'MDM  FF3  -  CB 14-22'], { back: '#7D8289', ink: PAL.ink, edge: '#43474D' }), { z: 0.004, ppm: 450 });
  const avionics = onBand(zone, 7.6, 2, 1, 0.55, 0.02, SHELL);
  printed(avionics, 0.5, 0.3, placard(['CABIN PRESS', 'CHECK  101.3 kPa'], { back: '#7D8289', ink: PAL.ink, edge: '#43474D' }), { z: 0.004, ppm: 450 });

  // The fire extinguisher on its bracket by the hatch, and its placard.
  const fx = 1.62;
  rod(piles.fire, 0.06, 0.42, fx, FLOOR + 0.55, HATCH.aft + 0.08);
  rod(piles.trim, 0.025, 0.06, fx, FLOOR + 0.79, HATCH.aft + 0.08, null, FINE);
  cube(piles.trim, 0.1, 0.02, 0.05, fx, FLOOR + 0.83, HATCH.aft + 0.1);
  for (const dy of [0.42, 0.68]) cube(piles.frame, 0.14, 0.025, 0.02, fx, FLOOR + dy, HATCH.aft + 0.015);
  printed(zone, 0.16, 0.08, placard(['FIRE', 'EXT'], { back: PAL.fire, ink: '#FFFFFF', edge: '#5A0E0A' }), { x: fx, y: FLOOR + 0.98, z: HATCH.aft + 0.006, ppm: 600 });
  printed(zone, 0.2, 0.12, (pen, w, h) => {
    pen.fillStyle = '#ECEEEF';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#C21F1A';
    pen.fillRect(w * 0.42, h * 0.15, w * 0.16, h * 0.7);
    pen.fillRect(w * 0.3, h * 0.38, w * 0.4, h * 0.24);
  }, { x: 1.549, y: RACK + 0.08, z: 7.75, ry: -Math.PI / 2, ppm: 300 });

  // The hatch well between the racks: its walls fore and aft, its floor plate out to the sill,
  // the rubber seal along the sill.
  wellWall(piles.well, HATCH.aft - 0.04);
  wellWall(piles.well, HATCH.fore);
  const wellMid = (HATCH.fore + HATCH.aft) / 2;
  const sill = surf(wellMid, 2, 1, 0).at.x;
  cube(piles.plate, sill - SIDE, 0.012, HATCH.fore - HATCH.aft, (sill + SIDE) / 2, FLOOR + 0.006, wellMid);
  for (let i = 0; i < 6; i += 1) cube(piles.deep, 0.02, 0.004, HATCH.fore - HATCH.aft - 0.12, SIDE + 0.2 + i * 0.25, FLOOR + 0.013, wellMid);
  cube(piles.trim, 0.05, 0.03, HATCH.fore - HATCH.aft, sill - 0.03, FLOOR + 0.015, wellMid);

  // The jambs through the hull's thickness round the opening, from the inner shell out to the
  // skin, and the frame round it on the room side. The head is cut level through the thickness.
  const over = overU(wellMid);
  const head = (d) => (d > 0 ? headU(wellMid, d) : over);
  const rim = (z, d) => [surf(z, 2, 1, 0, 0, d).at, surf(z, 2, 1, 1, 0, d).at, surf(z, 1, 0, head(d), 0, d).at].map((v) => v.toArray());
  const edges = {};
  for (const z of [HATCH.fore, HATCH.aft]) {
    const [out, ins] = [rim(z, 0), rim(z, SHELL)];
    edges[z] = { out, ins };
    for (let i = 0; i < 2; i += 1) poly(piles.well, [out[i], out[i + 1], ins[i + 1], ins[i]], [0, 0, z === HATCH.fore ? -1 : 1]);
    const frame = rim(z, SHELL + 0.02);
    for (let i = 0; i < 2; i += 1) beam(piles.trim, frame[i], frame[i + 1], 0.05);
  }
  const [F, A] = [edges[HATCH.fore], edges[HATCH.aft]];
  const down = new THREE.Vector3(...F.out[1]).sub(new THREE.Vector3(...F.out[2])).toArray();
  poly(piles.well, [F.out[2], A.out[2], A.ins[2], F.ins[2]], down);
  beam(piles.trim, rim(HATCH.fore, SHELL + 0.02)[2], rim(HATCH.aft, SHELL + 0.02)[2], 0.05);

  // The door's inner liner, over the opening while the door is shut: padded, with its pull and
  // its placard. Hidden from the first crack (doors).
  const liner = new THREE.Group();
  zone.add(liner);
  const pad = std('#C2C6CA', { rough: 0.9 });
  pad.map = padded.map;
  const lined = [];
  const sheet = (a, b, u0, u1) => {
    const p = [[HATCH.fore, u0], [HATCH.fore, u1], [HATCH.aft, u1], [HATCH.aft, u0]].map(([z, u]) => surf(z, a, b, u, 0, SHELL + 0.004).at.toArray());
    const want = surf(wellMid, a, b, (u0 + u1) / 2, 0, SHELL).n.negate().toArray();
    poly(lined, p, want);
  };
  sheet(2, 1, 0, 1);
  sheet(1, 0, 0, head(SHELL));
  bake(liner, lined, pad);
  const pull = onBand(liner, HATCH.aft + 0.16, 2, 1, 0.52, 0.03, SHELL);
  const grip = [];
  cube(grip, 0.05, 0.32, 0.04, 0, 0, 0.02);
  for (const dy of [-0.14, 0.14]) cube(grip, 0.04, 0.04, 0.05, 0, dy, -0.005);
  bake(pull, grip, m.trim);
  const tag = onBand(liner, wellMid + 0.08, 2, 1, 0.72, 0.012, SHELL);
  printed(tag, 0.46, 0.13, hatchPlacard, { ppm: 360 });

  // The hatch lever on the well's aft wall, its status lamp over it and its placard; and a grab
  // handle by the opening for climbing in.
  const lever = new THREE.Group();
  lever.name = 'ranger-hatch-lever';
  lever.position.set(1.78, FLOOR + 1.05, HATCH.aft + 0.005);
  zone.add(lever);
  const mount = [];
  cube(mount, 0.16, 0.24, 0.03, 0, 0, 0.015);
  rod(mount, 0.03, 0.05, 0, 0.05, 0.045, [Math.PI / 2, 0, 0]);
  bake(lever, mount, m.console);
  const arm = new THREE.Group();
  arm.position.set(0, 0.05, 0.06);
  lever.add(arm);
  const handle = [];
  cube(handle, 0.24, 0.035, 0.03, 0.12, 0, 0);
  rod(handle, 0.022, 0.1, 0.24, 0, 0.035, [Math.PI / 2, 0, 0]);
  bake(arm, handle, std('#C21F1A', { rough: 0.6 }));
  const hatchLamp = new THREE.Mesh(CUBE, lit(PAL.green));
  hatchLamp.scale.set(0.04, 0.04, 0.01);
  hatchLamp.position.set(1.78, FLOOR + 1.27, HATCH.aft + 0.01);
  zone.add(hatchLamp);
  printed(zone, 0.2, 0.07, placard(['HATCH', 'LOCK  /  OPEN']), { x: 1.78, y: FLOOR + 1.38, z: HATCH.aft + 0.006, ppm: 400 });
  for (const dy of [0.45, 1.25]) beam(piles.frame, [2.2, FLOOR + dy, HATCH.aft], [2.2, FLOOR + dy, HATCH.aft + 0.07], 0.025);
  beam(piles.frame, [2.2, FLOOR + 0.45, HATCH.aft + 0.07], [2.2, FLOOR + 1.25, HATCH.aft + 0.07], 0.032);

  // Doyle's and Romilly's seats behind the front two.
  const seats = {};
  for (const name of ['doyle', 'romilly']) {
    const seat = crewSeat(zone, SEATS[name].at, m);
    seat.group.name = `ranger-seat-${name}`;
    seats[name] = { straps: seat.straps, k: 0 };
  }

  // TARS in the aft starboard corner.
  const robot = tars(zone, m, piles);

  // The roof: two grab rails on their standoffs, the strip lamp's diffuser between them, and the
  // lamp over the hatch well.
  for (const s of [-1, 1]) {
    const x = s * 0.85;
    const y = (z) => roofAt(z, x) - 0.09;
    beam(piles.frame, [x, y(FORE - 0.15), FORE - 0.15], [x, y(AFT + 0.25), AFT + 0.25], 0.03);
    for (let z = AFT + 0.35; z < FORE - 0.1; z += 0.6) beam(piles.frame, [x, y(z), z], [x, roofAt(z, x), z], 0.022);
  }
  cube(piles.trim, 0.18, 0.04, 2.1, 0, roofAt(7.0, 0) - 0.02, 6.95);
  cube(piles.light, 0.12, 0.012, 2.0, 0, roofAt(7.0, 0) - 0.045, 6.95);
  cube(piles.trim, 0.16, 0.04, 0.24, 1.9, roofAt(6.45, 1.9) - 0.03, 6.45, [0, 0, 0.53]);
  cube(piles.light, 0.12, 0.012, 0.18, 1.89, roofAt(6.45, 1.89) - 0.055, 6.45, [0, 0, 0.53]);
  lamp(zone, '#FFF0DE', 4.6, 6.5, 1.1, [0, 4.1, 7.0]);
  lamp(zone, '#DDE6F0', 1.8, 2.8, 1.3, [1.9, 3.6, 6.45]);

  bake(zone, piles.wall, padded);
  bake(zone, piles.console, m.console);
  bake(zone, piles.deep, m.deep);
  bake(zone, piles.trim, m.trim);
  bake(zone, piles.edge, m.edge);
  bake(zone, piles.well, well);
  bake(zone, piles.plate, plate);
  bake(zone, piles.frame, m.frame);
  bake(zone, piles.light, lit('#FFF0DC'));
  bake(zone, piles.warm, lit('#FFE2B8'));
  bake(zone, piles.hazard, m.hazard);
  bake(zone, piles.fire, m.fire);
  bake(zone, piles.bag, m.bag);
  bake(zone, piles.strap, m.strap);
  bake(zone, piles.loom, std('#1C1E21', { rough: 0.8 }));
  bake(zone, piles.bottle, Object.assign(std('#3E6E46', { rough: 0.4, metal: 0.3 }), { envMap: m.sheen }));

  Object.assign(own, { liner, lever: arm, hatchLamp, seats, tars: robot, green: hatchLamp.material, red: lit(PAL.red), ajar: 0, pull: 0 });
}

///////////////
// The rear airlock
///////////////

function buildAirlock(zone, m, own) {
  const metal = m.wall;
  const dark = std('#2A2D32', { rough: 0.8 });
  const piles = { wall: [], console: [], trim: [], deep: [], frame: [], dark: [], light: [], hatch: [], bottle: [], strap: [], bag: [], hazard: [], loom: [], suit: [], suitGrey: [], suitOrange: [], visor: [] };
  const width = LOCK.x * 2;
  const tall = LOCK.top - FLOOR;

  // The floor, the walls, the face of the bulkhead round the door, and the ceiling round the
  // trunk's opening.
  slab(zone, [[-LOCK.x, LOCK.aft], [LOCK.x, LOCK.aft], [LOCK.x, AFT], [-LOCK.x, AFT]], 0.06, m.floor, FLOOR).castShadow = false;
  for (const s of [-1, 1]) poly(piles.wall, [[s * LOCK.x, FLOOR, LOCK.aft], [s * LOCK.x, LOCK.top, LOCK.aft], [s * LOCK.x, LOCK.top, LOCK.fore], [s * LOCK.x, FLOOR, LOCK.fore]], [-s, 0, 0]);
  poly(piles.wall, [[-LOCK.x, FLOOR, LOCK.aft], [LOCK.x, FLOOR, LOCK.aft], [LOCK.x, LOCK.top, LOCK.aft], [-LOCK.x, LOCK.top, LOCK.aft]], [0, 0, 1]);
  outline(piles.wall, [[DOOR.half, FLOOR], [LOCK.x, FLOOR], [LOCK.x, LOCK.top], [-LOCK.x, LOCK.top], [-LOCK.x, FLOOR], [-DOOR.half, FLOOR], [-DOOR.half, DOOR.top], [DOOR.half, DOOR.top]], LOCK.fore, { back: true });
  const hole = [];
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * TAU;
    hole.push([Math.sin(a) * TRUNK.r, TRUNK.z + Math.cos(a) * TRUNK.r]);
  }
  const ceiling = [];
  outline(ceiling, [[-LOCK.x, LOCK.aft], [LOCK.x, LOCK.aft], [LOCK.x, LOCK.fore], [-LOCK.x, LOCK.fore]], 0, { holes: [hole] });
  for (const piece of ceiling) {
    piece.rotateX(Math.PI / 2);
    piece.translate(0, LOCK.top, 0);
  }
  piles.wall.push(...ceiling);
  for (const s of [-1, 1]) cube(piles.dark, 0.02, 0.12, LOCK.fore - LOCK.aft, s * (LOCK.x - 0.01), FLOOR + 0.06, (LOCK.aft + LOCK.fore) / 2);
  cube(piles.dark, width, 0.12, 0.02, 0, FLOOR + 0.06, LOCK.aft + 0.01);
  for (const s of [-1, 1]) cube(piles.trim, 0.06, DOOR.top - FLOOR + 0.06, 0.03, s * (DOOR.half + 0.03), (FLOOR + DOOR.top + 0.06) / 2, LOCK.fore - 0.015);
  cube(piles.trim, DOOR.half * 2 + 0.12, 0.06, 0.03, 0, DOOR.top + 0.03, LOCK.fore - 0.015);
  printed(zone, 0.5, 0.11, placard(['CABIN']), { x: 0, y: DOOR.top + 0.14, z: LOCK.fore - 0.004, ry: Math.PI, ppm: 300 });

  // The suit lockers along both walls: posts between the bays, a header and a plinth, closed
  // doors stencilled with their suit, and the port bay nearest the door open, its shutter rolled
  // up, a white EVA suit hanging in it.
  const [b0, b1, b2] = LOCK.bays;
  const deep = LOCK.x - LOCK.face;
  for (const s of [-1, 1]) {
    const x = s * (LOCK.face + deep / 2);
    for (const z of LOCK.bays) cube(piles.console, deep, tall - 0.2, 0.04, x, FLOOR + (tall - 0.2) / 2, z);
    cube(piles.console, deep, 0.2, b2 - b0 + 0.04, x, LOCK.top - 0.1, (b0 + b2) / 2);
    cube(piles.trim, deep, 0.08, b2 - b0 + 0.04, x, FLOOR + 0.04, (b0 + b2) / 2);
    [[b0, b1], [b1, b2]].forEach(([z0, z1], i) => {
      const open = s > 0 && i === 1;
      const label = `EVA ${s > 0 ? i + 1 : i + 3}`;
      const [mid, wide, high, y] = [(z0 + z1) / 2, z1 - z0 - 0.04, LOCK.top - 0.2 - FLOOR - 0.08, (FLOOR + 0.08 + LOCK.top - 0.2) / 2];
      if (!open) {
        printed(zone, wide, high, suitDoor(label), { x: s * (LOCK.face - 0.002), y, z: mid, ry: -s * Math.PI / 2, ppm: 420 });
        for (const dy of [-0.05, 0.05]) cube(piles.trim, 0.02, 0.03, 0.14, s * (LOCK.face - 0.01), FLOOR + 1.0 + dy, z1 - 0.12);
        for (let k = 0; k < 5; k += 1) cube(piles.dark, 0.006, 0.02, wide * 0.6, s * (LOCK.face - 0.002), FLOOR + 0.3 + k * 0.05, mid);
        return;
      }
      poly(piles.dark, [[s * (LOCK.x - 0.01), FLOOR + 0.08, z0], [s * (LOCK.x - 0.01), LOCK.top - 0.2, z0], [s * (LOCK.x - 0.01), LOCK.top - 0.2, z1], [s * (LOCK.x - 0.01), FLOOR + 0.08, z1]], [-s, 0, 0]);
      rod(piles.console, 0.065, wide, s * (LOCK.face + 0.07), LOCK.top - 0.27, mid, [Math.PI / 2, 0, 0]);
      beam(piles.frame, [s * (LOCK.face + 0.13), LOCK.top - 0.42, z0 + 0.02], [s * (LOCK.face + 0.13), LOCK.top - 0.42, z1 - 0.02], 0.02);
      suit(piles, s, mid);
      printed(zone, 0.3, 0.07, placard([label]), { x: s * (LOCK.face + 0.002), y: LOCK.top - 0.1, z: mid, ry: -s * Math.PI / 2, ppm: 300 });
    });
  }

  // The hatch in the floor: its painted face, the raised ring round it, the dogs on the ring, and
  // the recessed handle's bar.
  printed(zone, 0.9, 0.9, drawFloorHatch, { x: 0, y: FLOOR + 0.003, z: LOCK.hatch, rx: -Math.PI / 2, ppm: 400, cut: true });
  put(piles.trim, new THREE.TorusGeometry(0.43, 0.022, 6, 28), 0, FLOOR + 0.01, LOCK.hatch, 1, 0.5, 1, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + 0.26;
    cube(piles.frame, 0.07, 0.018, 0.035, Math.sin(a) * 0.43, FLOOR + 0.012, LOCK.hatch + Math.cos(a) * 0.43, [0, a, 0]);
  }
  cube(piles.frame, 0.2, 0.02, 0.025, 0, FLOOR + 0.014, LOCK.hatch);

  // The frames that ring the airlock, the handrails along both walls, the conduit under the
  // ceiling's edges, and the fittings on the walls aft of the suit lockers: oxygen bottles in
  // their rack and a stowage net over bags on the port wall; a tether reel, a vent and the
  // first aid kit on the starboard wall.
  for (const z of [0.42, 2.45, 3.25]) {
    for (const s of [-1, 1]) cube(piles.console, 0.08, tall, 0.1, s * (LOCK.x - 0.04), FLOOR + tall / 2, z);
    if (Math.abs(z - TRUNK.z) > TRUNK.r + 0.08) cube(piles.console, width, 0.08, 0.1, 0, LOCK.top - 0.04, z);
  }
  for (const s of [-1, 1]) {
    beam(piles.frame, [s * (LOCK.x - 0.12), FLOOR + 1.1, 0.3], [s * (LOCK.x - 0.12), FLOOR + 1.1, 3.4], 0.03);
    for (const z of [0.6, 1.5, 2.2, 3.0]) beam(piles.frame, [s * (LOCK.x - 0.12), FLOOR + 1.1, z], [s * (LOCK.x - 0.01), FLOOR + 1.1, z], 0.025);
    for (let k = 0; k < 2; k += 1) beam(piles.loom, [s * (LOCK.x - 0.04 - k * 0.035), LOCK.top - 0.1, LOCK.aft + 0.05], [s * (LOCK.x - 0.04 - k * 0.035), LOCK.top - 0.1, LOCK.fore - 0.05], 0.025);
  }
  for (const z of [2.0, 2.18]) {
    rod(piles.bottle, 0.075, 0.7, LOCK.x - 0.1, FLOOR + 0.55, z);
    rod(piles.trim, 0.03, 0.08, LOCK.x - 0.1, FLOOR + 0.94, z, null, FINE);
  }
  for (const y of [0.35, 0.75]) cube(piles.strap, 0.17, 0.035, 0.36, LOCK.x - 0.1, FLOOR + y, 2.09);
  cube(piles.bag, 0.06, 0.42, 0.7, LOCK.x - 0.035, FLOOR + 1.6, 1.05);
  cube(piles.bag, 0.06, 0.3, 0.45, LOCK.x - 0.035, FLOOR + 1.25, 1.2);
  for (let k = 0; k < 6; k += 1) beam(piles.strap, [LOCK.x - 0.075, FLOOR + 1.05 + k * 0.17, 0.65], [LOCK.x - 0.075, FLOOR + 1.05 + k * 0.17, 1.55], 0.012);
  for (let k = 0; k < 6; k += 1) beam(piles.strap, [LOCK.x - 0.075, FLOOR + 1.0, 0.65 + k * 0.18], [LOCK.x - 0.075, FLOOR + 1.9, 0.65 + k * 0.18], 0.012);
  put(piles.console, new THREE.CylinderGeometry(0.16, 0.16, 0.08, 18), -LOCK.x + 0.05, FLOOR + 1.2, 2.85, 1, 1, 1, [0, 0, Math.PI / 2]);
  put(piles.hazard, new THREE.CylinderGeometry(0.11, 0.11, 0.09, 18), -LOCK.x + 0.06, FLOOR + 1.2, 2.85, 1, 1, 1, [0, 0, Math.PI / 2]);
  cube(piles.dark, 0.02, 0.18, 0.4, -LOCK.x + 0.01, FLOOR + 0.3, 1.0);
  for (let k = 0; k < 5; k += 1) cube(piles.console, 0.025, 0.012, 0.36, -LOCK.x + 0.02, FLOOR + 0.23 + k * 0.035, 1.0);
  cube(piles.bag, 0.08, 0.26, 0.34, -LOCK.x + 0.05, FLOOR + 1.55, 0.7);
  printed(zone, 0.2, 0.12, (pen, w, h) => {
    pen.fillStyle = '#ECEEEF';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#C21F1A';
    pen.fillRect(w * 0.42, h * 0.15, w * 0.16, h * 0.7);
    pen.fillRect(w * 0.3, h * 0.38, w * 0.4, h * 0.24);
  }, { x: -LOCK.x + 0.091, y: FLOOR + 1.55, z: 0.7, ry: Math.PI / 2, ppm: 300 });

  // The docking trunk up to the collar: its walls, the rim where it meets the ceiling, its hatch
  // with the dogs round its edge, and the rungs up the aft wall and into it.
  const trunk = std('#7F858C', { rough: 0.7, side: THREE.BackSide });
  const tube = [];
  put(tube, new THREE.CylinderGeometry(TRUNK.r, TRUNK.r, TRUNK.top - LOCK.top, 24, 1, true), 0, (LOCK.top + TRUNK.top) / 2, TRUNK.z);
  bake(zone, tube, trunk);
  put(piles.trim, new THREE.TorusGeometry(TRUNK.r, 0.035, 6, 24), 0, LOCK.top, TRUNK.z, 1, 1, 1, [Math.PI / 2, 0, 0]);
  put(piles.trim, new THREE.TorusGeometry(TRUNK.r - 0.03, 0.03, 6, 24), 0, TRUNK.top - 0.03, TRUNK.z, 1, 1, 1, [Math.PI / 2, 0, 0]);
  put(piles.hatch, new THREE.CircleGeometry(TRUNK.r, 24), 0, TRUNK.top, TRUNK.z, 1, 1, 1, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU + 0.2;
    cube(piles.console, 0.08, 0.05, 0.12, Math.sin(a) * (TRUNK.r - 0.08), TRUNK.top - 0.04, TRUNK.z + Math.cos(a) * (TRUNK.r - 0.08), [0, a, 0]);
  }
  for (let y = FLOOR + 0.42; y < TRUNK.top - 0.05; y += 0.3) {
    const wall = y < LOCK.top ? LOCK.aft : TRUNK.z - Math.sqrt(TRUNK.r ** 2 - 0.2 ** 2);
    const z = wall + 0.13;
    beam(piles.frame, [-0.2, y, z], [0.2, y, z], 0.03);
    for (const x of [-0.2, 0.2]) beam(piles.frame, [x, y, wall], [x, y, z], 0.025);
  }
  printed(zone, 0.5, 0.11, placard(['DOCKING PORT']), { x: 0.6, y: FLOOR + 1.5, z: LOCK.aft + 0.004, ppm: 300 });
  const wheel = new THREE.Group();
  wheel.position.set(0, TRUNK.top - 0.12, TRUNK.z);
  zone.add(wheel);
  const spokes = [];
  put(spokes, new THREE.TorusGeometry(0.27, 0.024, 6, 20), 0, 0, 0, 1, 1, 1, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 3; i += 1) cube(spokes, 0.54, 0.025, 0.03, 0, 0, 0, [0, (i * Math.PI) / 3, 0]);
  rod(spokes, 0.05, 0.08, 0, 0.02, 0);
  rod(spokes, 0.025, 0.1, 0, 0.08, 0, null, FINE);
  bake(wheel, spokes, std('#C9CCD0', { rough: 0.4, metal: 0.6 }));

  // The airlock control on the starboard wall: its plate and face, the display and the warnings
  // it can show, the LOCKOUT lamp, and Mann's lever.
  const x = -LOCK.x;
  cube(piles.console, 0.05, 0.8, 0.62, x + 0.025, PANEL.y, PANEL.z);
  printed(zone, 0.6, 0.78, lockPanel, { x: x + 0.051, y: PANEL.y, z: PANEL.z, ry: Math.PI / 2, ppm: 400 });
  const at = (u, v) => [x + 0.053, PANEL.y + 0.39 - v * 0.78, PANEL.z + 0.3 - u * 0.6];
  const [, dy, dz] = at(0.5, 0.23);
  const show = (lines, color) => sign(zone, 0.48, 0.17, lockScreen(lines, color), { x: x + 0.054, y: dy, z: dz, ry: Math.PI / 2, ppm: 500, fog: false });
  const displays = {
    idle: show(['DOCK HATCH', 'SEALED'], PAL.screen),
    lockout: show(['IMPERFECT CONTACT', 'HATCH LOCKOUT'], PAL.red),
    none: show(['NO DOCKING', 'TARGET'], PAL.amber),
  };
  displays.lockout.visible = false;
  displays.none.visible = false;
  const [, ly, lz] = at(0.72, 0.6);
  const lockout = new THREE.Mesh(CUBE, lit(PAL.red));
  lockout.scale.set(0.012, 0.05, 0.08);
  lockout.position.set(x + 0.058, ly, lz);
  zone.add(lockout);
  const handle = new THREE.Group();
  handle.name = 'ranger-airlock-lever';
  const [, hy, hz] = at(0.3, 0.84);
  handle.position.set(x + 0.06, hy, hz);
  zone.add(handle);
  const base = [];
  cube(base, 0.03, 0.1, 0.12, 0, 0, 0);
  bake(handle, base, m.trim);
  const pivot = new THREE.Group();
  handle.add(pivot);
  const grip = [];
  cube(grip, 0.03, 0.26, 0.03, 0.02, 0.13, 0);
  rod(grip, 0.022, 0.16, 0.02, 0.26, 0, [Math.PI / 2, 0, 0]);
  bake(pivot, grip, std('#E8B21C', { rough: 0.55 }));

  // The trunk lamp, cold, on the ceiling just forward of the trunk, and the strip lights along
  // the ceiling's edges.
  cube(piles.trim, 0.34, 0.03, 0.16, 0, LOCK.top - 0.015, TRUNK.z + TRUNK.r + 0.18);
  cube(piles.light, 0.3, 0.008, 0.12, 0, LOCK.top - 0.034, TRUNK.z + TRUNK.r + 0.18);
  for (const s of [-1, 1]) cube(piles.light, 0.04, 0.01, 1.6, s * (LOCK.x - 0.06), LOCK.top - 0.01, 2.6);
  lamp(zone, '#D6E2F0', 3.6, 6.0, 1.1, [0, LOCK.top - 0.12, TRUNK.z + TRUNK.r + 0.2]);

  bake(zone, piles.wall, metal);
  bake(zone, piles.console, m.console);
  bake(zone, piles.trim, m.trim);
  bake(zone, piles.deep, m.deep);
  bake(zone, piles.frame, m.frame);
  bake(zone, piles.dark, dark);
  bake(zone, piles.light, lit('#D6E2F0'));
  bake(zone, piles.hatch, std('#8A9097', { rough: 0.6, metal: 0.3, side: THREE.DoubleSide }));
  bake(zone, piles.bottle, Object.assign(std('#3E6E46', { rough: 0.4, metal: 0.3 }), { envMap: m.sheen }));
  bake(zone, piles.strap, m.strap);
  bake(zone, piles.bag, m.bag);
  bake(zone, piles.hazard, m.hazard);
  bake(zone, piles.loom, std('#1C1E21', { rough: 0.8 }));
  bake(zone, piles.suit, std('#E9EAE6', { rough: 0.85, flat: false }));
  bake(zone, piles.suitGrey, std('#8E959C', { rough: 0.7, flat: false }));
  bake(zone, piles.suitOrange, std('#D8641E', { rough: 0.7 }));
  bake(zone, piles.visor, Object.assign(std('#1A1508', { rough: 0.08, metal: 0.9 }), { envMap: m.sheen }));

  Object.assign(own, { wheel, turned: 0, airlock: pivot, displays, lockout, lockoutOn: lockout.material, lockoutOff: lit('#2A0B09'), docked: true, flash: null });
}

///////////////
// Built, worked, idle
///////////////

export function build({ zones }) {
  const m = mats();
  const own = {};
  buildCabin(zones.cabin, m, own);
  buildAirlock(zones.airlock, m, own);
  doors(0, own);
  return own;
}

// The hatch lever's throw: down as the hatch cracks (doors), or while the owner works it.
function throwLever(own) {
  own.lever.rotation.z = -LEVER * Math.max(between(own.ajar, TIMING.crack[0], TIMING.crack[1]), own.pull);
}

// TARS's setting after `count` presses: 0 ready, then humor 100%, humor 75% with the cue light,
// honesty 90%, round again.
const setting = (count) => (count > 0 ? ((count - 1) % 3) + 1 : 0);

export const controls = [
  {
    id: 'ranger-hatch',
    part: 'ranger-hatch-lever',
    kind: 'lever',
    act: 'doors',
    label: 'Hatch: open or shut',
    seconds: 1.0,
    move: (p, own) => {
      if (!own?.lever) return;
      own.pull = p < 0.5 ? ease(p / 0.5) : 1 - ease((p - 0.5) / 0.5);
      throwLever(own);
    },
  },
  {
    id: 'ranger-seat-doyle',
    part: 'ranger-seat-doyle',
    kind: 'seat',
    act: 'sit',
    label: "Doyle's seat: sit",
    seat: { eye: SEATS.doyle.eye, look: SEATS.doyle.look, stand: SEATS.doyle.stand },
    move: (p, own) => {
      if (own?.seats) own.sitting = 'doyle';
    },
  },
  {
    id: 'ranger-seat-romilly',
    part: 'ranger-seat-romilly',
    kind: 'seat',
    act: 'sit',
    label: "Romilly's seat: sit",
    seat: { eye: SEATS.romilly.eye, look: SEATS.romilly.look, stand: SEATS.romilly.stand },
    move: (p, own) => {
      if (own?.seats) own.sitting = 'romilly';
    },
  },
  {
    id: 'ranger-tars',
    part: 'ranger-tars',
    kind: 'robot',
    label: 'TARS: humor and honesty settings',
    seconds: 1.2,
    move: (p, own, state) => {
      const robot = own?.tars;
      if (!robot) return;
      const now = setting(state?.count ?? 0);
      robot.screens.forEach((screen, i) => {
        screen.visible = i === now;
      });
      robot.cue.material = now === 2 ? robot.cueOn : robot.cueOff;
      const lift = Math.sin(Math.PI * clamp01(p));
      robot.group.position.y = FLOOR + 0.02 * lift;
      for (const slab of robot.slabs) {
        const home = slab.userData.home;
        slab.position.x = home + Math.sign(home) * (Math.abs(home) > 0.1 ? 0.012 : 0.004) * lift;
      }
    },
  },
  {
    id: 'ranger-airlock',
    part: 'ranger-airlock-lever',
    kind: 'lever',
    label: 'Airlock control: dock hatch',
    seconds: 1.2,
    move: (p, own, state) => {
      if (!own?.airlock) return;
      const q = clamp01(p);
      own.airlock.rotation.z = -PULL * (q < 0.5 ? ease(q / 0.5) : 1 - ease((q - 0.5) / 0.5));
      const count = state?.count ?? 1;
      own.wheel.rotation.y = (Math.PI / 2) * (count - 1 + ease(clamp01((q - 0.2) / 0.5)));
      if (own.pressed !== count) {
        own.pressed = count;
        own.flash = 'start';
      }
    },
  },
];

// TARS's cursor blinks; the hatch lamp is green shut and red while the hatch is open at all; the
// LOCKOUT lamp glows steady while docked; the airlock display flashes its warning after the lever
// is pulled; a rear seat's harness comes over the shoulders while the owner sits in it.
export function idle(t, own, drive = {}) {
  if (!own?.tars) return;
  const phase = drive.phase ?? 'docked';
  own.docked = phase === 'docked' && (drive.outside ?? 'hangar') === 'hangar';
  own.tars.cursor.visible = Math.floor(t * 1.6) % 2 === 0;
  own.hatchLamp.material = (drive.ajar ?? own.ajar) > 0.001 ? own.red : own.green;
  own.lockout.material = own.docked ? own.lockoutOn : own.lockoutOff;
  if (own.flash === 'start') {
    own.flash = t;
  }
  const since = typeof own.flash === 'number' ? t - own.flash : Infinity;
  const warn = since >= 0 && since < FLASH;
  const blink = warn && Math.floor(since * 4) % 2 === 0;
  own.displays.idle.visible = !warn;
  own.displays.lockout.visible = blink && own.docked;
  own.displays.none.visible = blink && !own.docked;
  if (!warn && own.flash !== null) own.flash = null;
  if (!drive.seated) own.sitting = null;
  const dt = Math.min(0.1, Math.max(0, t - (own.t ?? t)));
  own.t = t;
  for (const [name, seat] of Object.entries(own.seats)) {
    const want = drive.seated && own.sitting === name ? 1 : 0;
    seat.k += Math.sign(want - seat.k) * Math.min(Math.abs(want - seat.k), dt / 0.6);
    const k = ease(seat.k);
    seat.straps.position.set(0, 0.24 * k, 0.07 * k);
    seat.straps.scale.x = 1 - 0.5 * k;
  }
}

// The room side of the hatch as the doors move: the door's inner liner is there only while it
// is shut, the hatch lever is thrown as it cracks, and the lamp over it turns red.
export function doors(ajar, own) {
  if (!own?.liner) return;
  own.ajar = ajar;
  own.liner.visible = ajar <= 0.001;
  own.hatchLamp.material = ajar > 0.001 ? own.red : own.green;
  throwLever(own);
}

export function cockpit() {
  return {};
}
