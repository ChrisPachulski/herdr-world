// Deck 5 cabins and briefing room. The captain's cabin keeps its divided bunk alcove
// and desk arrangement, with cloth walls, padded liners, brushed hardware and a dark carpet.
import { THREE, std, basic, box, ball, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { QUARTERS } from './plan.js';
import { EMPTY, WORD, ranked, alarm, alertPanel, flash, found, findable, recall, keep, hitBox, mirrorRoom, roundedBox, smoothed } from './kit.js';
import { occlude, palette, surroundings, wear } from '../../../storyboard/shipkit.js';
import { port } from './turbolift.js';
import { join, made, markOf } from '../fixed.js';

const { Y, FRONT, WALL, DOOR, HEAD, TALL, FACE, TAU, QR, BR, DIVIDE, GAP, DESK, CHAIR, BED, TABLE, HEADCHAIR, BKEYS, BUNK, CHESS, TRIBBLES, DOORS } = QUARTERS;
export const { AREAS, DOORWAYS } = QUARTERS;

///////////////
// Building
///////////////

const BOX = new THREE.BoxGeometry(1, 1, 1);
const SLAB = new THREE.BoxGeometry(1, 1, 1);         // a box whose edges stay sharp: the shell, where a bevel would open its joints
const ROD = new THREE.CylinderGeometry(1, 1, 1, 14);
const DISC = new THREE.CylinderGeometry(1, 1, 1, 24);

// A drum of its real size with its rims eased, its sides as many as its width needs.
function turned(r, h) {
  const sides = r > 0.1 ? 36 : r > 0.03 ? 22 : 14;
  const ease = h < 0.02 || r < 0.023 ? 0 : Math.min(0.01, h * 0.3, r * 0.3);
  if (!ease) return new THREE.CylinderGeometry(r, r, h, sides);
  const [y, k] = [h / 2, ease * 0.3];
  const profile = [[0, -y], [r - ease, -y], [r - k, k - y], [r, ease - y], [r, y - ease], [r - k, y - k], [r - ease, y], [0, y]];
  return smoothed(new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(...p)), sides), 0.9);
}

// A unit box or drum is made at its real size with its edges eased, so they catch the light;
// slivers, lamps and the shell's slabs stay sharp. Null for any other shape.
function eased(geometry, [w, h, d], material) {
  if (geometry === ROD || geometry === DISC) return turned(w, h);
  if (geometry.type !== 'BoxGeometry' || geometry === SLAB || !material.isMeshStandardMaterial) return null;
  const thin = Math.min(w, h, d);
  if (thin < 0.018 || (thin < 0.03 && Math.max(w, h, d) < 0.3)) return null;
  return roundedBox(w, h, d, Math.min(0.012, thin * 0.34));
}

// Shapes of one material gathered and drawn as one mesh each.
const dummy = new THREE.Object3D();
function pile() {
  const by = new Map();
  const placed = (material) => ({ geometry: given, at, turn, size }) => {
    const unit = made(given);
    const soft = eased(unit, size, material);
    const geometry = soft ?? unit;
    dummy.position.set(...at);
    dummy.rotation.set(...turn);
    dummy.scale.set(...(soft ? [1, 1, 1] : size));
    dummy.updateMatrix();
    const piece = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    piece.applyMatrix4(dummy.matrix);
    return (soft ? piece : smoothed(piece)).attributes;
  };
  const joined = ([material, pieces]) => {
    const parts = pieces.map(placed(material));
    const geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'normal']) {
      const all = new Float32Array(parts.reduce((sum, part) => sum + part[name].array.length, 0));
      let at = 0;
      for (const part of parts) {
        all.set(part[name].array, at);
        at += part[name].array.length;
      }
      geometry.setAttribute(name, new THREE.BufferAttribute(all, 3));
    }
    return geometry;
  };
  return {
    put(material, geometry, at, turn = [0, 0, 0], size = [1, 1, 1]) {
      if (!by.has(material)) by.set(material, []);
      by.get(material).push({ geometry, at, turn, size });
    },
    done(parent) {
      const lists = [...by.values()];
      const pieces = lists.flat();
      const mark = pieces.reduce((sum, { at, turn, size }) => markOf(size, markOf(turn, markOf(at, sum))), 0);
      const geometries = join({ finishes: by.size, pieces: pieces.length, mark }, () => [...by].map(joined));
      [...by.keys()].forEach((material, i) => parent.add(new THREE.Mesh(geometries[i], material)));
      by.clear();
    },
  };
}

function roundEdge(edge, width, height, radius) {
  const x = width / 2;
  const y = height / 2;
  const r = Math.min(radius, x, y);
  edge.moveTo(-x + r, -y);
  edge.lineTo(x - r, -y);
  edge.quadraticCurveTo(x, -y, x, -y + r);
  edge.lineTo(x, y - r);
  edge.quadraticCurveTo(x, y, x - r, y);
  edge.lineTo(-x + r, y);
  edge.quadraticCurveTo(-x, y, -x, y - r);
  edge.lineTo(-x, -y + r);
  edge.quadraticCurveTo(-x, -y, -x + r, -y);
  return edge;
}

// A rounded panel, or a rounded frame `rim` wide, its edges turned to `edge` inside its size.
function rounded(w, h, depth, radius, rim = 0, edge = 0.014) {
  const face = roundEdge(new THREE.Shape(), w, h, radius);
  if (rim) face.holes.push(roundEdge(new THREE.Path(), w - rim * 2, h - rim * 2, radius - rim));
  const r = Math.min(edge, depth * 0.36, radius * 0.8, rim ? rim * 0.3 : edge);
  return new THREE.ExtrudeGeometry(face, {
    depth: depth - r * 2, curveSegments: radius > 0.12 ? 8 : 5, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: r > 0.025 ? 3 : 2,
  }).translate(0, 0, r - depth / 2);
}

// Upholstery: a rounded pad whose edges roll over by `edge` and whose +z face swells by `puff`.
function pad(w, h, depth, radius, edge = 0.03, puff = 0.014) {
  const r = Math.min(edge, depth * 0.48);
  const half = Math.min(w, h) / 2;
  const loop = (inset, z) => {
    const line = roundEdge(new THREE.Shape(), w - inset * 2, h - inset * 2, Math.max(radius - inset, (half - inset) * 0.3)).getPoints(4);
    return line.map((p) => [p.x, p.y, z]);
  };
  const roll = [0, 1, 2, 3].map((i) => [r * (1 - Math.sin((i * Math.PI) / 6)), depth / 2 - r * (1 - Math.cos((i * Math.PI) / 6))]);
  const loops = [
    loop(half * 0.998, -depth / 2), ...roll.map(([inset, z]) => loop(inset, -z)), ...roll.toReversed().map(([inset, z]) => loop(inset, z)),
    ...[0.2, 0.5, 0.997].map((t) => loop(r + (half - r) * t, depth / 2 + puff * (1 - (1 - t) ** 2))),
  ];
  const at = [];
  for (let i = 1; i < loops.length; i += 1) {
    for (let j = 1; j < loops[i].length; j += 1) {
      const [a, b, c, d] = [loops[i - 1][j - 1], loops[i - 1][j], loops[i][j], loops[i][j - 1]];
      at.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  return smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), 1);
}

// Nothing here glows but the lamps and the screens: what the lamps do not reach is lit by the
// room's fill (worn, below).
const lit = (color, o = {}) => std(color, { rough: o.rough ?? 0.75, metal: o.metal ?? 0, flat: false, side: THREE.DoubleSide });

function materials() {
  return {
    frame: lit('#465058'),
    trim: lit('#774338', { rough: 0.38 }),
    grey: lit('#8D9198'),
    red: lit('#DCF0F0', { rough: 0.42 }),
    seam: lit('#141416'),
    steel: lit('#ABB5B4', { metal: 0.32, rough: 0.31 }),
    black: lit('#1B1C20'),
    // The quarters.
    qCloth: lit('#CCC2B5', { rough: 0.95 }),
    qWall: lit('#CCC2B5', { rough: 0.5 }),
    qDark: lit('#B5AB9C'),
    qFloor: lit('#4C5054', { rough: 0.95 }),
    liner: lit('#B5AB9C', { rough: 0.9 }),
    lattice: lit('#747E7B', { rough: 0.45, metal: 0.3 }),
    qCeil: lit('#D7CBBE'),
    alcove: lit('#9E9384', { rough: 0.88 }),
    pad: lit('#82594B', { rough: 0.63 }),
    fur: lit('#C9A46A', { rough: 1 }),
    brandy: std('#3FA0C8', { rough: 0.15, metal: 0.1, emissive: '#1C6A90', ei: 0.6, transparent: true, opacity: 0.85 }),
    pale: lit('#D8D4CC'),
    chessGlass: std('#9EC7E8', { rough: 0.2, emissive: '#3C6E9A', ei: 0.3, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    key: basic('#FFE7A8'),
    cover: lit('#536B7C', { rough: 0.91 }),
    sheet: lit('#D9D1C2'),
    wood: lit('#765348', { rough: 0.42 }),
    top: lit('#353E40', { rough: 0.35 }),
    globe: std('#F07A28', { rough: 0.35, emissive: '#C04A10', ei: 0.5 }),
    books: [lit('#7A2620'), lit('#2E4A6E'), lit('#B08A3C'), lit('#3E5A3A'), lit('#5A2E58')],
    // The briefing room.
    bWall: lit('#CFD5D1'),
    bRib: lit('#758992', { rough: 0.45 }),
    bFloor: lit('#70443E', { rough: 0.95 }),
    bCeil: lit('#CCD7D7'),
    table: lit('#5A3828', { rough: 0.24 }),
    seat: lit('#41464B', { rough: 0.5 }),
    glow: basic('#FFF3DC', { side: THREE.DoubleSide }),
    cool: basic('#DFF5FD'),
  };
}

// A room's shell: floor, ceiling and four walls, the doorway cut through the wall toward the
// middle line, a dark skirting and, unless `rule` is false, the red rule round the top of the walls.
function shell(p, m, room, wall, floor, ceil, rule = true) {
  const [du, dz] = room.half;
  const near = WALL;
  const far = room.far;
  const mid = (near + far) / 2;
  const x = room.x;
  p.put(floor, SLAB, [x(mid), Y - 0.02, room.z], [0, 0, 0], [far - near, 0.04, dz * 2]);
  p.put(ceil, SLAB, [x(mid), Y + TALL + 0.02, room.z], [0, 0, 0], [far - near, 0.04, dz * 2]);
  for (const k of [-1, 1]) {
    p.put(wall, SLAB, [x(mid), Y + TALL / 2, room.z + k * (dz + 0.03)], [0, 0, 0], [far - near + 0.12, TALL, 0.06]);
    p.put(m.black, BOX, [x(mid), Y + 0.07, room.z + k * (dz - 0.01)], [0, 0, 0], [far - near, 0.14, 0.03]);
    if (rule) p.put(m.trim, BOX, [x(mid), Y + 2.15, room.z + k * (dz - 0.01)], [0, 0, 0], [far - near, 0.07, 0.03]);
  }
  p.put(wall, SLAB, [x(far + 0.03), Y + TALL / 2, room.z], [0, 0, 0], [0.06, TALL, dz * 2]);
  p.put(m.black, BOX, [x(far - 0.01), Y + 0.07, room.z], [0, 0, 0], [0.03, 0.14, dz * 2]);
  if (rule) p.put(m.trim, BOX, [x(far - 0.01), Y + 2.15, room.z], [0, 0, 0], [0.03, 0.07, dz * 2]);
  // The doorway wall, either side of the doorway and over it, and the doorway's depth through to
  // the corridor: its jambs, its head and the floor between.
  const piece = (dz - DOOR / 2) / 2;
  for (const k of [-1, 1]) {
    p.put(wall, SLAB, [x(near - 0.03), Y + TALL / 2, room.z + k * (DOOR / 2 + piece)], [0, 0, 0], [0.06, TALL, piece * 2]);
    p.put(m.black, BOX, [x(near + 0.01), Y + 0.07, room.z + k * (DOOR / 2 + piece)], [0, 0, 0], [0.03, 0.14, piece * 2]);
    if (rule) p.put(m.trim, BOX, [x(near + 0.01), Y + 2.15, room.z + k * (DOOR / 2 + piece)], [0, 0, 0], [0.03, 0.07, piece * 2]);
    p.put(m.frame, SLAB, [x((FRONT + WALL) / 2), Y + HEAD / 2, room.z + k * (DOOR / 2 + 0.02)], [0, 0, 0], [WALL - FRONT, HEAD, 0.04]);
  }
  p.put(wall, SLAB, [x(near - 0.03), Y + (HEAD + TALL) / 2, room.z], [0, 0, 0], [0.06, TALL - HEAD, DOOR]);
  p.put(m.frame, SLAB, [x((FRONT + WALL) / 2), Y + HEAD + 0.02, room.z], [0, 0, 0], [WALL - FRONT, 0.04, DOOR]);
  p.put(m.black, SLAB, [x((FRONT + WALL) / 2), Y - 0.015, room.z], [0, 0, 0], [WALL - FRONT + 0.1, 0.03, DOOR]);
  // Round the doorway inside, a dark frame edged in red.
  for (const k of [-1, 1]) {
    p.put(m.frame, BOX, [x(near + 0.04), Y + HEAD / 2, room.z + k * (DOOR / 2 + 0.07)], [0, 0, 0], [0.08, HEAD, 0.14]);
    p.put(m.trim, BOX, [x(near + 0.045), Y + HEAD / 2, room.z + k * (DOOR / 2 + 0.005)], [0, 0, 0], [0.09, HEAD, 0.025]);
  }
  p.put(m.frame, BOX, [x(near + 0.04), Y + HEAD + 0.08, room.z], [0, 0, 0], [0.08, 0.16, DOOR + 0.28]);
}

// The doors in the doorway: two leaves meeting in the middle, sliding apart into the walls.
function leaves(zone, m, room, color) {
  const x = room.x((FRONT + WALL) / 2);
  return [-1, 1].map((k) => {
    const leaf = box(zone, 0.05, HEAD, DOOR / 2, color, x, Y + HEAD / 2, room.z + k * DOOR / 4, false);
    box(leaf, 0.052, HEAD, 0.012, m.seam, 0, 0, -k * (DOOR / 4 - 0.006), false);
    return { leaf, k, base: room.z };
  });
}

// A plate of lettering.
function plate(zone, words, at, facing, w, h) {
  const mesh = sign(zone, w, h, (pen, pw, ph) => {
    pen.fillStyle = '#121316';
    pen.fillRect(0, 0, pw, ph);
    pen.fillStyle = '#C63A2E';
    pen.fillRect(0, 0, pw, ph * 0.1);
    pen.fillRect(0, ph * 0.9, pw, ph * 0.1);
    text(pen, words, pw / 2, ph * 0.53, { font: fitFont(pen, words, pw * 0.88, Math.round(ph * 0.52), FACE, 700, 2), color: '#F4F1EA', align: 'center', base: 'middle', track: '2px' });
  }, { ppm: 360 });
  mesh.position.set(...at);
  mesh.rotation.y = facing;
  return mesh;
}

// The grille that parts the quarters: an open lattice of squares, a diamond and a stud in each,
// `x` the plane it stands in, from z0 and y0 for `length` and `height`.
function lattice(p, material, x, [z0, y0], length, height) {
  const [across, up] = [Math.round(length / 0.2), Math.round(height / 0.21)];
  const [dz, dy] = [length / across, height / up];
  for (let i = 0; i <= across; i += 1) p.put(material, SLAB, [x, y0 + height / 2, z0 + i * dz], [0, 0, 0], [0.03, height, 0.016]);
  for (let j = 0; j <= up; j += 1) p.put(material, SLAB, [x, y0 + j * dy, z0 + length / 2], [0, 0, 0], [0.026, 0.016, length]);
  // The diamonds' sides run on from square to square, so each is one long bar, both ways.
  for (let k = -up; k < across; k += 1) {
    const [from, to] = [Math.max(0, k + 0.5), Math.min(across, up + k + 0.5)];
    const long = Math.hypot((to - from) * dz, (to - from) * dy);
    const mid = (from + to) / 2;
    for (const way of [1, -1]) {
      const z = way > 0 ? mid : across - mid;
      p.put(material, SLAB, [x, y0 + (mid - k - 0.5) * dy, z0 + z * dz], [-way * Math.atan2(dy, dz), 0, 0], [0.016, 0.01, long]);
    }
  }
  for (let i = 0; i < across; i += 1) {
    for (let j = 0; j < up; j += 1) p.put(material, SLAB, [x, y0 + (j + 0.5) * dy, z0 + (i + 0.5) * dz], [0, 0, 0], [0.02, 0.026, 0.026]);
  }
}

// A swivel chair: a dark seat and back on a steel post and a round foot, turned by `turn` so that
// whoever sits in it faces the way +z is turned to.
function chair(p, m, at, turn, seat = m.seat, foot = m.steel) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const off = (dx, dz) => [at[0] + dx * c + dz * s, at[2] - dx * s + dz * c];
  p.put(foot, DISC, [at[0], Y + 0.02, at[2]], [0, 0, 0], [0.26, 0.04, 0.26]);
  p.put(foot, ROD, [at[0], Y + 0.24, at[2]], [0, 0, 0], [foot === m.steel ? 0.035 : 0.09, 0.42, foot === m.steel ? 0.035 : 0.09]);
  p.put(foot, () => new THREE.CylinderGeometry(0.05, 0.14, 0.03, 32), [at[0], Y + 0.055, at[2]]);
  const shell = foot === m.pale ? m.pale : seat;
  p.put(shell, () => rounded(0.53, 0.51, 0.10, 0.11, 0, 0.03), [at[0], Y + 0.46, at[2]], [-Math.PI / 2, 0, turn]);
  p.put(seat, () => pad(0.47, 0.46, 0.085, 0.10, 0.035), [at[0], Y + 0.505, at[2]], [-Math.PI / 2, 0, turn]);
  // The back leans the way the sitter does, whichever way the chair is turned.
  const [bx, bz] = off(0, -0.24);
  p.put(shell, () => rounded(0.49, 0.57, 0.095, 0.1, 0, 0.03).rotateX(-0.12), [bx, Y + 0.78, bz], [0, turn, 0]);
  const [px, pz] = off(0, -0.18);
  p.put(seat, () => pad(0.42, 0.48, 0.05, 0.09, 0.022).rotateX(-0.12), [px, Y + 0.79, pz], [0, turn, 0]);
}

// The sessions on a viewer: one row for each of up to five, the one that needs the owner first,
// each with its status; "No space yet" when no space is berthed with the ship.
const RANK = { blocked: 0, done: 1, unknown: 2, working: 3, idle: 4 };
const STATUS = {
  blocked: ['#E8402C', 'NEEDS YOU'],
  done: ['#F2B23A', 'DONE'],
  working: ['#5BD66A', 'AT WORK'],
  idle: ['#5EA8F0', 'IDLE'],
  unknown: ['#8D9198', 'UNKNOWN'],
};
const PHASES = { docked: 'DOCKED', lift: 'UNDER WAY', jump: 'AT WARP', drop: 'DROPPING OUT OF WARP', orbit: 'STANDARD ORBIT', land: 'DOCKING' };
function drawSessions(pen, w, h, view, title) {
  const u = w / 512;
  pen.fillStyle = '#05070A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#C63A2E';
  pen.fillRect(0, 0, w, 54 * u);
  text(pen, title, 16 * u, 37 * u, { font: fitFont(pen, title, w * 0.55, Math.round(30 * u), FACE, 700, 2), color: '#FFF3E6', track: '2px' });
  const count = view.sessions.length;
  const tally = view.empty ? '' : `${count} ${count === 1 ? 'SESSION' : 'SESSIONS'}`;
  text(pen, tally, w - 16 * u, 36 * u, { font: `700 ${Math.round(22 * u)}px ${FACE}`, color: '#FFD9C8', align: 'right' });
  if (view.empty || !count) {
    const line = view.empty ? 'No space yet: press Shift N' : 'No sessions';
    text(pen, line, w / 2, h * 0.56, { font: fitFont(pen, line, w * 0.88, Math.round(34 * u), FACE, 700, 1), color: '#F2C14E', align: 'center', base: 'middle' });
  } else {
    const rows = view.sessions.map((entry, i) => ({ ...entry, i })).sort((a, b) => (RANK[a.status] ?? 2) - (RANK[b.status] ?? 2) || a.i - b.i).slice(0, 5);
    const top = 68 * u;
    const each = Math.min(62 * u, (h - top - 40 * u) / rows.length);
    rows.forEach((entry, i) => {
      const y = top + i * each;
      const [color, word] = STATUS[entry.status] ?? STATUS.unknown;
      pen.fillStyle = 'rgba(255,255,255,0.06)';
      pen.fillRect(10 * u, y, w - 20 * u, each - 8 * u);
      pen.fillStyle = color;
      pen.fillRect(10 * u, y, 18 * u, each - 8 * u);
      const name = String(entry.name ?? entry.key ?? '');
      text(pen, name, 40 * u, y + (each - 8 * u) / 2, { font: fitFont(pen, name, w * 0.56, Math.round(28 * u), FACE, 700, 0), color: '#F4F1EA', base: 'middle' });
      text(pen, word, w - 18 * u, y + (each - 8 * u) / 2, { font: `700 ${Math.round(20 * u)}px ${FACE}`, color, align: 'right', base: 'middle' });
    });
  }
  pen.fillStyle = 'rgba(242,193,78,0.85)';
  text(pen, PHASES[view.phase] ?? 'DOCKED', 16 * u, h - 14 * u, { font: `700 ${Math.round(18 * u)}px ${FACE}`, color: '#F2C14E' });
}

// A viewer's picture of the sessions, drawn on a canvas and painted again only when what it
// shows changes.
function viewer(width, height, title) {
  const texture = canvasTex(width, height, (pen, w, h) => drawSessions(pen, w, h, { sessions: [], empty: false, phase: 'docked' }, title));
  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
  return { texture, material, title, key: '' };
}
function paint(screen, drive) {
  const view = {
    sessions: (drive?.sessions ?? []).map((entry) => ({ key: entry.key, name: entry.name, status: entry.status })),
    empty: !!drive?.empty,
    phase: drive?.phase ?? 'docked',
  };
  const key = JSON.stringify(view);
  if (key === screen.key) return;
  screen.key = key;
  const canvas = screen.texture.image;
  const pen = canvas?.getContext?.('2d');
  if (!pen) return;
  drawSessions(pen, canvas.width, canvas.height, view, screen.title);
  screen.texture.needsUpdate = true;
}

// A tribble: a low mound of fur, flat underneath, its outline ruffled where the fur stands up. Its
// shape is made once and shared.
let mound = null;
function tribble(parent, m, at, size = 1) {
  if (!mound) {
    mound = new THREE.SphereGeometry(0.1, 18, 12);
    const point = mound.attributes.position;
    for (let i = 0; i < point.count; i += 1) {
      const x = point.getX(i);
      const y = point.getY(i);
      const z = point.getZ(i);
      const tuft = 1 + 0.16 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1);   // fur standing up, the same each time
      point.setXYZ(i, x * tuft, Math.max(-0.012, y * 0.5 * tuft), z * tuft);
    }
    mound.computeVertexNormals();
  }
  const fur = new THREE.Mesh(mound, m.fur);
  fur.position.set(at[0], at[1] + 0.012 * size, at[2]);
  fur.scale.setScalar(size);
  fur.userData.size = size;
  parent.add(fur);
  return fur;
}

// The captain's quarters.
function quarters(zone, m) {
  const R = QR;
  const x = R.x;
  const p = pile();
  shell(p, m, R, m.qCloth, m.qFloor, m.qCeil, false);
  const [, dz] = R.half;
  const back = R.z - dz;
  const fore = R.z + dz;
  // The grille: a low wall with a cap, posts at its ends, and the lattice over it to the rail.
  const lowTop = 0.95;
  const rail = 2.3;
  const length = GAP - back;
  // Under it, open shelves facing the desk: a back board, the base and a shelf between end posts,
  // and things kept on them.
  const mid = (back + GAP) / 2;
  p.put(m.qDark, BOX, [x(DIVIDE + 0.08), Y + lowTop / 2, mid], [0, 0, 0], [0.04, lowTop, length]);
  p.put(m.qDark, BOX, [x(DIVIDE), Y + 0.06, mid], [0, 0, 0], [0.24, 0.12, length]);
  p.put(m.wood, BOX, [x(DIVIDE), Y + 0.47, mid], [0, 0, 0], [0.24, 0.03, length]);
  for (const z of [back + 0.04, mid, GAP - 0.04]) p.put(m.qDark, BOX, [x(DIVIDE), Y + lowTop / 2, z], [0, 0, 0], [0.24, lowTop, 0.05]);
  p.put(m.wood, BOX, [x(DIVIDE), Y + lowTop + 0.02, mid], [0, 0, 0], [0.3, 0.04, length + 0.04]);
  m.books.forEach((book, i) => p.put(book, BOX, [x(DIVIDE - 0.02), Y + 0.12 + 0.14, back + 0.3 + i * 0.065], [0, 0, i === 4 ? 0.25 : 0], [0.17, 0.25 + 0.025 * (i % 3), 0.055]));
  p.put(m.globe, () => new THREE.SphereGeometry(1, 28, 20), [x(DIVIDE - 0.02), Y + 0.57, back + 0.55], [0, 0, 0], [0.07, 0.07, 0.07]);
  p.put(m.steel, ROD, [x(DIVIDE - 0.02), Y + 0.6, mid + 0.35], [0, 0, 0], [0.04, 0.24, 0.04]);
  p.put(m.pale, ROD, [x(DIVIDE - 0.02), Y + 0.55, mid + 0.6], [0, 0, 0], [0.06, 0.13, 0.06]);
  p.put(m.pad, BOX, [x(DIVIDE - 0.02), Y + 0.2, mid + 0.55], [0, 0.5, 0], [0.14, 0.14, 0.14]);
  p.put(m.pale, () => new THREE.SphereGeometry(1, 28, 12, 0, TAU, Math.PI / 2, Math.PI / 2), [x(DIVIDE - 0.02), Y + 0.21, GAP - 0.4], [Math.PI, 0, 0], [0.09, 0.07, 0.09]);
  p.put(m.wood, BOX, [x(DIVIDE), Y + rail, (back + GAP) / 2], [0, 0, 0], [0.12, 0.08, length]);
  p.put(m.wood, BOX, [x(DIVIDE), Y + rail / 2, GAP], [0, 0, 0], [0.12, rail, 0.1]);
  lattice(p, m.lattice, x(DIVIDE), [back, Y + lowTop + 0.04], length - 0.05, rail - lowTop - 0.08);
  // The orange globe on the low wall's cap, at the head of the bed.
  ball(zone, 0.13, m.globe, x(DIVIDE), Y + lowTop + 0.17, BED.z1 - 0.2, 36, 24, false);
  p.put(m.wood, DISC, [x(DIVIDE), Y + lowTop + 0.06, BED.z1 - 0.2], [0, 0, 0], [0.09, 0.05, 0.09]);
  // Brushed surround, padded wall liners, drawers and a reading lamp in the existing bunk recess.
  const bedU = (BED.u0 + BED.u1) / 2;
  const bedZ = (BED.z0 + BED.z1) / 2;
  const bedWidth = BED.u1 - BED.u0;
  const bedDepth = BED.z1 - BED.z0;
  p.put(m.alcove, BOX, [x(bedU), Y + 1.23, back + 0.029], [0, 0, 0], [bedWidth + 0.02, 1.65, 0.05]);
  for (let i = 0; i < 4; i += 1) {
    p.put(m.liner, () => pad(bedWidth - 0.10, 0.282, 0.075, 0.06), [x(bedU), Y + 0.73 + i * 0.298, back + 0.06]);
  }
  p.put(m.qWall, () => rounded(bedWidth + 0.13, 0.55, bedDepth + 0.035, 0.08, 0, 0.022), [x(bedU), Y + 0.27, bedZ]);
  p.put(m.steel, () => rounded(bedWidth + 0.12, 1.61, 0.062, 0.16, 0.055), [x(bedU), Y + 1.27, BED.z1 - 0.016]);
  p.put(m.qWall, () => rounded(bedWidth + 0.24, 1.73, 0.075, 0.21, 0.07), [x(bedU), Y + 1.27, BED.z1 - 0.043]);
  p.put(m.qWall, () => rounded(bedWidth + 0.12, bedDepth + 0.035, 0.09, 0.13), [x(bedU), Y + 2.0, bedZ], [-Math.PI / 2, 0, 0]);
  p.put(m.glow, BOX, [x(bedU), Y + 1.952, bedZ + 0.14], [0, 0, 0], [bedWidth - 0.34, 0.014, 0.062]);
  p.put(m.sheet, () => pad(bedWidth - 0.07, bedDepth - 0.095, 0.12, 0.15, 0.05), [x(bedU), Y + 0.498, bedZ], [-Math.PI / 2, 0, 0]);
  p.put(m.cover, () => pad(bedWidth - 0.51, bedDepth - 0.063, 0.075, 0.095, 0.034, 0.02), [x(bedU + 0.22), Y + 0.566, bedZ], [-Math.PI / 2, 0, 0]);
  p.put(m.cover, () => rounded(bedWidth - 0.51, 0.15, 0.025, 0.051), [x(bedU + 0.22), Y + 0.53, BED.z1 - 0.036]);
  p.put(m.sheet, () => pad(0.45, 0.77, 0.14, 0.12, 0.068, 0.045), [x(BED.u0 + 0.31), Y + 0.625, bedZ], [-Math.PI / 2, R.side * 0.13, 0]);
  p.put(m.pad, () => pad(0.95, 0.38, 0.075, 0.11, 0.034, 0.02), [x(BED.u0 + 0.10), Y + 0.67, bedZ], [0, Math.PI / 2, 0]);
  for (const du of [-0.70, 0, 0.70]) {
    p.put(m.qDark, () => rounded(0.65, 0.26, 0.035, 0.046), [x(bedU + du), Y + 0.24, BED.z1 + 0.035]);
    p.put(m.frame, BOX, [x(bedU + du), Y + 0.29, BED.z1 + 0.057], [0, 0, 0], [0.16, 0.027, 0.026]);
  }
  p.put(m.steel, DISC, [x(BED.u0 + 0.26), Y + 1.29, back + 0.108], [Math.PI / 2, 0, 0], [0.079, 0.045, 0.079]);
  p.put(m.glow, DISC, [x(BED.u0 + 0.26), Y + 1.29, back + 0.135], [Math.PI / 2, 0, 0], [0.052, 0.019, 0.052]);
  // A cabinet with a grey top along the far wall, and things kept on it.
  const cab = { u: R.far - 0.28, z0: R.z - 0.4, z1: R.z + 2.4 };
  p.put(m.wood, BOX, [x(cab.u), Y + 0.38, (cab.z0 + cab.z1) / 2], [0, 0, 0], [0.5, 0.76, cab.z1 - cab.z0]);
  p.put(m.top, BOX, [x(cab.u), Y + 0.78, (cab.z0 + cab.z1) / 2], [0, 0, 0], [0.54, 0.04, cab.z1 - cab.z0 + 0.04]);
  m.books.forEach((book, i) => p.put(book, BOX, [x(cab.u), Y + 0.93, cab.z0 + 0.4 + i * 0.07], [0, 0, 0.05 * (i % 2)], [0.22, 0.26 + 0.03 * (i % 3), 0.06]));
  p.put(m.steel, DISC, [x(cab.u), Y + 0.82, cab.z1 - 0.45], [0, 0, 0], [0.12, 0.04, 0.12]);
  p.put(m.qDark, ROD, [x(cab.u), Y + 0.95, cab.z1 - 0.45], [0, 0, 0], [0.025, 0.24, 0.025]);
  // Things kept on the cabinet: a bowl, a small bronze figure on a plinth.
  p.put(m.pale, () => new THREE.SphereGeometry(1, 32, 12, 0, TAU, Math.PI / 2, Math.PI / 2), [x(cab.u), Y + 0.92, cab.z0 + 1.2], [0, 0, 0], [0.16, 0.1, 0.16]);
  p.put(m.black, BOX, [x(cab.u), Y + 0.84, cab.z0 + 1.65], [0, 0, 0], [0.14, 0.08, 0.14]);
  p.put(m.wood, ROD, [x(cab.u), Y + 1.0, cab.z0 + 1.65], [0, 0, 0.2], [0.03, 0.26, 0.03]);
  // The Saurian brandy: a tall blue bottle and a glass.
  const brandy = findable(zone, 'find:quarters-brandy', [x(cab.u), Y + 0.8, cab.z1 - 0.05], [0.2, 0.36, 0.24]);
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, 0.3, 28), m.brandy);
  bottle.position.y = 0.15;
  brandy.add(bottle);
  box(brandy, 0.02, 0.04, 0.02, m.black, 0, 0.32, 0, false);
  const glassCup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.07, 10, 1, true), m.chessGlass);
  glassCup.position.set(0, 0.035, -0.1);
  brandy.add(glassCup);
  const pour = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.02, 0.06, 10), m.brandy);
  pour.position.set(0, 0.032, -0.1);
  pour.scale.y = 0.05;
  brandy.add(pour);
  // Moulded desk and lit shelf, with the live viewer inset into the back of the desk.
  p.put(m.qWall, () => rounded(DESK.w + 0.08, DESK.d + 0.09, 0.11, 0.18), [x(DESK.u), Y + 0.716, DESK.z], [-Math.PI / 2, 0, 0]);
  p.put(m.top, () => rounded(DESK.w - 0.10, DESK.d - 0.04, 0.029, 0.15), [x(DESK.u), Y + 0.766, DESK.z - 0.005], [-Math.PI / 2, 0, 0]);
  for (const k of [-1, 1]) {
    p.put(m.qWall, () => rounded(0.17, 0.68, DESK.d - 0.13, 0.065), [x(DESK.u + k * (DESK.w / 2 - 0.13)), Y + 0.34, DESK.z + 0.045]);
  }
  p.put(m.wood, () => rounded(DESK.w + 0.14, 0.41, 0.10, 0.07), [x(DESK.u), Y + 1.86, fore - 0.076]);
  for (const y of [1.63, 2.09]) p.put(m.qWall, () => rounded(DESK.w + 0.20, 0.08, 0.29, 0.036), [x(DESK.u), Y + y, fore - 0.14]);
  p.put(m.glow, BOX, [x(DESK.u), Y + 2.045, fore - 0.21], [0, 0, 0], [DESK.w - 0.25, 0.012, 0.062]);
  m.books.forEach((book, i) => p.put(book, BOX, [x(DESK.u - 0.6 + i * 0.072), Y + 1.79, fore - 0.15], [0, 0, 0], [0.06, 0.24 + 0.02 * (i % 3), 0.17]));
  const lamp = [x(DESK.u + 0.61), Y, DESK.z + 0.12];
  p.put(m.steel, DISC, [lamp[0], Y + 0.79, lamp[2]], [0, 0, 0], [0.081, 0.037, 0.081]);
  p.put(m.steel, ROD, [lamp[0], Y + 0.93, lamp[2]], [0, 0, 0], [0.018, 0.25, 0.018]);
  p.put(m.steel, () => new THREE.CylinderGeometry(0.048, 0.13, 0.054, 44), [lamp[0], Y + 1.055, lamp[2]]);
  p.put(m.glow, DISC, [lamp[0], Y + 1.024, lamp[2]], [0, 0, 0], [0.104, 0.013, 0.104]);
  const view = viewer(512, 304, "CAPTAIN'S DESK");
  const holder = new THREE.Group();
  holder.position.set(x(DESK.u - 0.13), Y + 1.17, fore - 0.14);
  holder.rotation.set(0.05, Math.PI, 0);
  zone.add(holder);
  const recess = pile();
  recess.put(m.steel, () => rounded(1.08, 0.56, 0.075, 0.075), [0, 0, 0]);
  recess.put(m.black, () => rounded(0.998, 0.48, 0.036, 0.055), [0, 0, 0.039]);
  recess.done(holder);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.42), view.material);
  glass.position.z = 0.060;
  glass.name = 'quarters-viewer';
  holder.add(glass);
  // The recorder for the captain's log: a small grey box on the desk with a red key and a lamp.
  const recorder = new THREE.Group();
  recorder.name = 'quarters-recorder';
  recorder.position.set(x(DESK.u + 0.5), Y + 0.76, DESK.z - 0.1);
  zone.add(recorder);
  box(recorder, 0.2, 0.06, 0.14, m.grey, 0, 0.03, 0, false);
  box(recorder, 0.05, 0.02, 0.04, m.red, -0.05, 0.07, -0.02, false);
  const logLamp = box(recorder, 0.03, 0.015, 0.03, basic('#3A2410'), 0.05, 0.068, -0.02, false);
  box(recorder, 0.12, 0.012, 0.012, m.black, 0, 0.061, 0.04, false);
  hitBox(recorder, '', 0.3, 0.16, 0.24, 0, 0.06, 0);
  const seat = new THREE.Group();
  seat.name = 'quarters-chair';
  zone.add(seat);
  const cp = pile();
  chair(cp, m, [x(CHAIR.u), Y, CHAIR.z], 0, m.pad);
  for (const k of [-1, 1]) cp.put(m.pad, () => rounded(0.09, 0.15, 0.32, 0.035, 0, 0.026), [x(CHAIR.u) + k * 0.264, Y + 0.61, CHAIR.z - 0.03]);
  cp.done(seat);
  // A table and a chair by the door, and on the table the three-level chess set: three glass
  // boards one over another on a post, the pieces on them.
  p.put(m.steel, ROD, [x(CHESS.u), Y + 0.33, CHESS.z], [0, 0, 0], [0.04, 0.66, 0.04]);
  p.put(m.wood, DISC, [x(CHESS.u), Y + 0.68, CHESS.z], [0, 0, 0], [0.38, 0.04, 0.38]);
  chair(p, m, [x(13.0), Y, R.z - 1.55], Math.PI, m.cover);
  const chess = new THREE.Group();
  chess.name = 'quarters-chess';
  chess.position.set(x(CHESS.u), Y + 0.7, CHESS.z);
  zone.add(chess);
  box(chess, 0.04, 0.42, 0.04, m.steel, 0, 0.21, 0, false);
  const levels = [0.12, 0.25, 0.38];
  const squares = canvasTex(64, 64, (pen, w, h) => {
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) {
      pen.fillStyle = (i + j) % 2 ? 'rgba(30, 40, 60, 0.85)' : 'rgba(200, 220, 240, 0.7)';
      pen.fillRect((i * w) / 4, (j * h) / 4, w / 4, h / 4);
    }
  });
  const board = new THREE.MeshBasicMaterial({ map: squares, transparent: true, side: THREE.DoubleSide });
  levels.forEach((h, i) => {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), board);
    plate.rotation.x = -Math.PI / 2;
    plate.position.set((i - 1) * 0.07, h, (1 - i) * 0.05);
    chess.add(plate);
    box(chess, 0.08, 0.01, 0.01, m.steel, (i - 1) * 0.035, h - 0.005, (1 - i) * 0.025, false);
  });
  const pieces = [];
  for (let i = 0; i < 6; i += 1) {
    const level = i % 3;
    const piece = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.013, 0.04, 8), i < 3 ? m.sheet : m.black);
    piece.position.set((level - 1) * 0.07 + (i < 3 ? -0.05 : 0.05), levels[level] + 0.02, (1 - level) * 0.05 + (i % 2 ? 0.04 : -0.03));
    chess.add(piece);
    pieces.push(piece);
  }
  hitBox(chess, '', 0.36, 0.5, 0.36, 0, 0.25, 0);
  // The bunk, to sit on.
  const bunk = hitBox(zone, 'quarters-bunk', BED.u1 - BED.u0 - 0.3, 0.3, BED.z1 - BED.z0 - 0.1, x((BED.u0 + BED.u1) / 2), Y + 0.54, (BED.z0 + BED.z1) / 2);
  // The tribble, where it has got to: on the cabinet at first, and more of them each time it is
  // fed, as many as this browser remembers.
  const herd = new THREE.Group();
  herd.name = 'find:quarters-tribble';
  herd.position.set(x(cab.u), Y + 0.8, cab.z0 + 0.15);
  zone.add(herd);
  const spots = [[0, 0, 0], [0, 0, 0.17], [0, 0, -0.17], [-0.05, 0.1, 0.08], [0, -0.8, 0.5], [0.3, -0.8, 0.9], [-0.1, -0.8, 1.3], [0.4, -0.8, 1.6]];
  const brood = spots.map((at, i) => {
    const one = tribble(herd, m, R.side > 0 ? at : [-at[0], at[1], at[2]], 1 - 0.06 * (i % 3));
    one.visible = false;
    return one;
  });
  hitBox(herd, '', 0.26, 0.2, 0.3, 0, 0.08, 0);
  // In the back wall, the wardrobe: a dark frame round two sliding panels, a gap between them.
  const robe = { u: 15.3, w: 1.5, h: 2.05 };
  for (const k of [-1, 1]) p.put(m.frame, BOX, [x(robe.u + k * (robe.w / 2 + 0.05)), Y + robe.h / 2, back + 0.05], [0, 0, 0], [0.1, robe.h, 0.1]);
  p.put(m.frame, BOX, [x(robe.u), Y + robe.h + 0.05, back + 0.05], [0, 0, 0], [robe.w + 0.2, 0.1, 0.1]);
  for (const k of [-1, 1]) p.put(m.qDark, BOX, [x(robe.u + k * robe.w / 4), Y + robe.h / 2, back + 0.035 + (k > 0 ? 0.03 : 0)], [0, 0, 0], [robe.w / 2 - 0.02, robe.h - 0.02, 0.03]);
  p.put(m.black, BOX, [x(robe.u), Y + robe.h / 2, back + 0.02], [0, 0, 0], [robe.w, robe.h, 0.01]);
  for (const k of [-1, 1]) p.put(m.steel, BOX, [x(robe.u + k * 0.12), Y + 1.05, back + 0.075 + (k > 0 ? 0.03 : 0)], [0, 0, 0], [0.025, 0.3, 0.025]);
  // Beside it, the wall safe: a steel door with its dial and handle.
  const safe = [x(16.75), Y + 1.25, back + 0.03];
  p.put(m.frame, BOX, safe, [0, 0, 0], [0.42, 0.42, 0.04]);
  p.put(m.steel, BOX, [safe[0], safe[1], back + 0.055], [0, 0, 0], [0.34, 0.34, 0.03]);
  p.put(m.black, DISC, [safe[0] - R.side * 0.05, safe[1] + 0.04, back + 0.08], [Math.PI / 2, 0, 0], [0.065, 0.025, 0.065]);
  p.put(m.pale, BOX, [safe[0] - R.side * 0.05, safe[1] + 0.1, back + 0.085], [0, 0, 0], [0.01, 0.025, 0.01]);
  p.put(m.black, BOX, [safe[0] + R.side * 0.1, safe[1] - 0.07, back + 0.08], [0, 0, 0], [0.04, 0.12, 0.03]);
  // By the doorway in the fore wall, the food slot: a grey surround, the dark hatch the meal comes
  // through, and the row of keys under it.
  const slot = [x(12.45), Y + 1.15, fore - 0.03];
  p.put(m.grey, BOX, slot, [0, 0, 0], [0.56, 0.62, 0.05]);
  p.put(m.black, BOX, [slot[0], slot[1] + 0.07, fore - 0.055], [0, 0, 0], [0.42, 0.28, 0.02]);
  p.put(m.frame, BOX, [slot[0], slot[1] - 0.08, fore - 0.07], [0, 0, 0], [0.46, 0.03, 0.06]);
  [m.trim, m.key, m.pad, m.steel].forEach((key, i) => p.put(key, BOX, [slot[0] + (i - 1.5) * 0.09, slot[1] - 0.19, fore - 0.065], [0, 0, 0], [0.06, 0.05, 0.03]));
  p.put(m.wood, BOX, [x((WALL + 14.3) / 2), Y + 0.82, back + 0.055], [0, 0, 0], [14.3 - WALL, 0.055, 0.032]);
  for (const k of [-1, 1]) {
    const z = R.z + k * (DOOR / 2 + 0.12);
    p.put(m.steel, () => rounded(0.11, 1.78, 0.064, 0.045), [x(WALL + 0.097), Y + 1.07, z], [0, Math.PI / 2, 0]);
    p.put(m.glow, () => rounded(0.046, 1.66, 0.022, 0.017), [x(WALL + 0.137), Y + 1.07, z], [0, Math.PI / 2, 0]);
  }
  for (const u of [13.0, 16.2, 19.1]) {
    for (const k of [-1, 1]) {
      p.put(m.steel, DISC, [x(u), Y + TALL - 0.039, R.z + k * 1.52], [0, 0, 0], [0.152, 0.045, 0.152]);
      p.put(m.glow, DISC, [x(u), Y + TALL - 0.063, R.z + k * 1.52], [0, 0, 0], [0.125, 0.018, 0.125]);
    }
    p.put(m.qDark, BOX, [x(u + 0.55), Y + TALL - 0.021, R.z], [0, 0, 0], [0.022, 0.04, 6.72]);
  }
  // The windows in the outer walls: one over the cabinet in the far wall, one beside the desk.
  port(p, { ...m, black: m.seam }, zone, [x(R.far - 0.03), Y + 1.62, R.z + 1.0], -R.side * Math.PI / 2, 'quarters-window-1', 1.0, 0.55);
  port(p, { ...m, black: m.seam }, zone, [x(16.3), Y + 1.62, fore - 0.03], Math.PI, 'quarters-window-2', 0.9, 0.55);
  p.done(zone);
  // The plate outside the doorway is the corridor's; this one is over the doorway inside.
  plate(zone, "CAPTAIN'S QUARTERS", [x(WALL + 0.02), Y + HEAD + 0.36, R.z], R.side * Math.PI / 2, 1.32, 0.16);
  // Lamps: over the desk, over the middle, and the bed's, brighter than the set's own.
  const lamps = [];
  for (const [u, dzz, color, power] of [[14.4, 1.6, '#FFF1DC', 9], [15.2, -1.4, '#F2EEFF', 8], [19.0, -2.4, '#FFC79A', 6]]) {
    const lamp = new THREE.PointLight(color, power, 9, 1.2);
    lamp.position.set(x(u), Y + TALL - 0.8, R.z + dzz);
    zone.add(lamp);
    lamps.push(lamp);
  }
  const alert = alarm(lamps);
  alertPanel(zone, alert, 0.05, 0.08, x(WALL + 0.03), Y + HEAD + 0.6, R.z, Math.PI / 2).scale.set(1, 1, 12);
  const doors = leaves(zone, m, R, m.qDark);
  worn(zone, m, 'enterprise-quarters', [recorder, chess, brandy, herd, ...doors.map(({ leaf }) => leaf)]);
  return { screen: view, leaves: doors, alert, logLamp, pour, pieces, brood, bunk };
}

// The briefing room.
function briefing(zone, m) {
  const R = BR;
  const x = R.x;
  const p = pile();
  shell(p, m, R, m.bWall, m.bFloor, m.bCeil);
  const [, dz] = R.half;
  // Ribs down the long walls.
  for (let u = 12.6; u < R.far - 0.4; u += 1.25) {
    for (const k of [-1, 1]) p.put(m.bRib, BOX, [x(u), Y + 1.07, R.z + k * (dz - 0.03)], [0, 0, 0], [0.13, 1.95, 0.06]);
    p.put(m.cool, BOX, [x(u), Y + 0.11, R.z + dz - 0.025], [0, 0, 0], [0.58, 0.019, 0.018]);
    p.put(m.steel, BOX, [x(u), Y + 0.42, R.z + dz - 0.018], [0, 0, 0], [0.76, 0.48, 0.044]);
    p.put(m.bWall, BOX, [x(u), Y + 0.42, R.z + dz - 0.044], [0, 0, 0], [0.70, 0.42, 0.021]);
  }
  // Recessed ceiling coves and raised, cool fixtures above the near side of the table.
  for (const k of [-1, 1]) {
    const middle = x((WALL + R.far) / 2);
    const z = R.z + k * 1.63;
    p.put(m.bRib, BOX, [middle, Y + TALL - 0.045, z], [0, 0, 0], [R.far - WALL - 0.65, 0.11, 0.37]);
    p.put(m.pale, BOX, [middle, Y + TALL - 0.108, z + k * 0.13], [0, 0, 0], [R.far - WALL - 0.7, 0.065, 0.09]);
    for (const u of [13.7, 16.0, 18.3]) p.put(m.cool, BOX, [x(u), Y + TALL - 0.101, z], [0, 0, 0], [1.9, 0.017, 0.157]);
  }
  // The long table on two pedestals, with a steel edge.
  p.put(m.table, () => rounded(TABLE.long, TABLE.wide, 0.064, 0.30), [x(TABLE.u), Y + TABLE.top - 0.032, TABLE.z], [-Math.PI / 2, 0, 0]);
  p.put(m.steel, () => rounded(TABLE.long + 0.018, TABLE.wide + 0.02, 0.031, 0.31), [x(TABLE.u), Y + TABLE.top - 0.074, TABLE.z], [-Math.PI / 2, 0, 0]);
  p.put(m.pale, () => rounded(TABLE.long - 0.12, TABLE.wide - 0.11, 0.11, 0.27), [x(TABLE.u), Y + TABLE.top - 0.144, TABLE.z], [-Math.PI / 2, 0, 0]);
  for (const k of [-1, 1]) {
    const xPedestal = x(TABLE.u + k * 1.3);
    p.put(m.pale, () => rounded(0.31, 0.67, 0.58, 0.08), [xPedestal, Y + 0.33, TABLE.z]);
    p.put(m.steel, () => rounded(0.58, 0.96, 0.06, 0.15), [xPedestal, Y + 0.036, TABLE.z], [-Math.PI / 2, 0, 0]);
    p.put(m.bRib, () => rounded(0.037, 0.34, 0.034, 0.014), [xPedestal, Y + 0.30, TABLE.z + 0.295]);
  }
  // The chairs round it: four down each side, and one at its head.
  for (let i = 0; i < 4; i += 1) {
    const u = TABLE.u - 1.65 + i * 1.1;
    for (const k of [-1, 1]) chair(p, m, [x(u), Y, TABLE.z + k * (TABLE.wide / 2 + 0.42)], k > 0 ? Math.PI : 0, m.seat, m.pale);
  }
  const head = new THREE.Group();
  head.name = 'briefing-chair';
  zone.add(head);
  const hp = pile();
  chair(hp, m, [x(HEADCHAIR.u), Y, HEADCHAIR.z], R.side * Math.PI / 2, m.seat, m.pale);
  hp.done(head);
  // At the head of the table, a row of lit keys, one for each session: each opens its session.
  const keys = [];
  for (let i = 0; i < BKEYS; i += 1) {
    const key = box(zone, 0.07, 0.025, 0.1, m.key.clone(), x(TABLE.u - TABLE.long / 2 + 0.16), Y + TABLE.top + 0.012, TABLE.z + (i - (BKEYS - 1) / 2) * 0.16, false);
    key.name = `briefing-key-${i + 1}`;
    hitBox(key, '', 0.16, 0.12, 0.15, 0, 0.04, 0);
    keys.push(key);
  }
  p.put(m.black, BOX, [x(TABLE.u - TABLE.long / 2 + 0.16), Y + TABLE.top + 0.004, TABLE.z], [0, 0, 0], [0.16, 0.01, BKEYS * 0.16 + 0.06]);
  // The three-sided viewer in the middle of the table: a dark stand with a screen on each side,
  // leaning back, and a cap over them.
  const view = viewer(512, 400, 'BRIEFING');
  const middle = [x(TABLE.u), Y + TABLE.top, TABLE.z];
  p.put(m.black, DISC, [middle[0], middle[1] + 0.03, middle[2]], [0, 0, 0], [0.24, 0.06, 0.24]);
  p.put(m.steel, ROD, [middle[0], middle[1] + 0.1, middle[2]], [0, 0, 0], [0.05, 0.1, 0.05]);
  const tri = new THREE.Group();
  tri.position.set(middle[0], middle[1] + 0.38, middle[2]);
  zone.add(tri);
  const faceW = 0.52;
  const faceH = 0.4;
  const apothem = faceW / (2 * Math.tan(Math.PI / 3));
  const triPile = pile();
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * TAU + Math.PI / 2;
    const holder = new THREE.Group();
    holder.rotation.y = a;
    tri.add(holder);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(faceW - 0.03, faceH - 0.03), view.material);
    glass.position.set(0, 0, apothem + 0.008);
    holder.add(glass);
  }
  // The case: a three-sided prism whose sides the screens lie on.
  triPile.put(m.black, () => new THREE.CylinderGeometry(apothem * 2, apothem * 2, faceH + 0.02, 3), [0, 0, 0], [0, Math.PI / 6, 0]);
  triPile.put(m.trim, () => new THREE.CylinderGeometry(apothem * 2.1, apothem * 2.1, 0.03, 3), [0, faceH / 2 + 0.02, 0], [0, Math.PI / 6, 0]);
  triPile.put(m.black, () => new THREE.CylinderGeometry(apothem * 2.1, apothem * 1.6, 0.06, 3), [0, -faceH / 2 - 0.03, 0], [0, Math.PI / 6, 0]);
  triPile.done(tri);
  // The library computer's station by the far wall, the framed viewer of the sessions over it,
  // and the ship's chart on the doorway's wall.
  const station = R.far - 0.3;
  p.put(m.black, BOX, [x(station), Y + 0.5, R.z - 1.6], [0, 0, 0], [0.6, 1.0, 1.6]);
  p.put(m.bRib, BOX, [x(station - 0.05), Y + 1.02, R.z - 1.6], [0, 0, R.side * 0.3], [0.62, 0.05, 1.6]);
  for (let i = 0; i < 6; i += 1) p.put([m.trim, m.glow, m.steel][i % 3], BOX, [x(station - 0.2), Y + 1.07, R.z - 2.2 + i * 0.24], [0, 0, 0], [0.1, 0.03, 0.12]);
  sign(zone, 2.4, 1.0, (pen, w, h) => {
    pen.fillStyle = '#0B1220';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#5EA8F0';
    pen.lineWidth = 3;
    pen.strokeRect(6, 6, w - 12, h - 12);
    // The ship from above, drawn as a plan: the saucer's rings, its decks, and where the rooms are.
    const cx = w * 0.32;
    const cy = h * 0.5;
    for (let r = 1; r <= 4; r += 1) {
      pen.strokeStyle = r === 4 ? '#9CCBFF' : 'rgba(94,168,240,0.5)';
      pen.beginPath();
      pen.arc(cx, cy, h * 0.1 * r, 0, TAU);
      pen.stroke();
    }
    pen.fillStyle = '#E8402C';
    for (const [a, r] of [[0.85, 0.32], [-0.85, 0.32], [2.29, 0.32], [-2.29, 0.32]]) pen.fillRect(cx + Math.sin(a) * h * r - 5, cy - Math.cos(a) * h * r - 5, 10, 10);
    pen.fillStyle = '#F2C14E';
    pen.fillRect(cx - 4, cy + h * 0.17 - 4, 8, 8);
    text(pen, 'DECK 5', w * 0.6, h * 0.24, { font: `700 ${Math.round(h * 0.09)}px ${FACE}`, color: '#9CCBFF', track: '3px' });
    const lines = ["CAPTAIN'S QUARTERS", 'BRIEFING ROOM', 'TURBOLIFT', 'DECK 6: TRANSPORTER ROOM', 'DECK 6: SICKBAY'];
    lines.forEach((line, i) => text(pen, line, w * 0.6, h * (0.38 + i * 0.1), { font: fitFont(pen, line, w * 0.36, Math.round(h * 0.05), FACE, 600, 1), color: i === 2 ? '#F2C14E' : '#D8E6F5', track: '1px' }));
  }, { x: x(WALL + 0.01), y: Y + 1.5, z: R.z + 2.25, ry: R.side * Math.PI / 2, ppm: 240 }).scale.set(0.5, 0.75, 1);
  const wall = viewer(960, 400, 'BRIEFING ROOM VIEWER');
  const big = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.0), wall.material);
  big.name = 'briefing-viewer';
  big.position.set(x(R.far - 0.045), Y + 1.72, R.z);
  big.rotation.y = -R.side * Math.PI / 2;
  zone.add(big);
  p.put(m.steel, () => rounded(2.58, 1.16, 0.08, 0.09, 0.07), [x(R.far - 0.06), Y + 1.72, R.z], [0, -R.side * Math.PI / 2, 0]);
  p.put(m.frame, () => rounded(2.48, 1.08, 0.024, 0.063, 0.038), [x(R.far - 0.091), Y + 1.72, R.z], [0, -R.side * Math.PI / 2, 0]);
  p.put(m.cool, BOX, [x(R.far - 0.105), Y + 2.32, R.z], [0, 0, 0], [0.016, 0.023, 2.28]);
  // The windows in the outer walls: one in the far wall beside the viewer, and two in the long wall
  // away from the ship's middle, between its ribs.
  port(p, { ...m, black: m.seam }, zone, [x(R.far - 0.03), Y + 1.62, R.z + 2.4], -R.side * Math.PI / 2, 'briefing-window-1', 0.9, 0.55);
  for (const [i, u] of [15.725, 18.225].entries()) port(p, { ...m, black: m.seam }, zone, [x(u), Y + 1.62, R.z - dz + 0.03], 0, `briefing-window-${i + 2}`, 0.8, 0.55);
  p.done(zone);
  plate(zone, 'BRIEFING ROOM', [x(WALL + 0.02), Y + HEAD + 0.36, R.z], R.side * Math.PI / 2, 0.9, 0.16);
  const lamps = [];
  for (const [u, dzz, power] of [[13.8, 0, 4], [16.5, 1.6, 5], [18.6, -1.2, 4]]) {
    const lamp = new THREE.PointLight('#F4F0FF', power, 8, 1.3);
    lamp.position.set(x(u), Y + TALL - 0.7, R.z + dzz);
    zone.add(lamp);
    lamps.push(lamp);
  }
  const alert = alarm(lamps);
  alertPanel(zone, alert, 0.05, 0.08, x(WALL + 0.03), Y + HEAD + 0.6, R.z, Math.PI / 2).scale.set(1, 1, 12);
  const doors = leaves(zone, m, R, m.red);
  worn(zone, m, 'enterprise-briefing', [...keys, ...doors.map(({ leaf }) => leaf)]);
  return { screen: view, wall, keys, leaves: doors, alert };
}

// The rooms' surfaces wear photographed sets (wear.js SETS), each at about its real size and a
// little stronger than photographed, so that it shows from across the room, and take the room's
// own shade (shade.js), leaving out what moves. The fill stands in for the light the walls throw
// back; `ship` names the room, for its fill and what its polished parts mirror.
const FILLS = {
  'enterprise-quarters': { sky: ['#FFF4E6', 0.76], ground: ['#D8CCC0', 0.54], walls: [0.32, 0.26, 0.2], lamp: [5, 4.4, 3.6] },
  'enterprise-briefing': { sky: ['#EEF4FA', 0.66], ground: ['#C8C4C4', 0.46], walls: [0.24, 0.26, 0.28], lamp: [4.4, 5, 5.4] },
};
function worn(zone, m, ship, moving) {
  const { sky, ground, walls, lamp } = FILLS[ship];
  const light = ([color, power]) => new THREE.Color(color).multiplyScalar(power);
  palette(ship, { sky: light(sky), ground: light(ground), ahead: new THREE.Color(0, 0, 0) });
  surroundings(ship, mirrorRoom({ ceiling: [0.12, 0.11, 0.1], floor: [0.02, 0.018, 0.018], walls, bays: 6, lamps: [[lamp, 0.9, 6, 0.006], [lamp, 0.35, 8, 0.003]] }));
  const base = { ship, room: ship, ahead: 0, tint: '#FBFAF6', dirt: '#4A4038', scale: 2, grime: 0.12, chips: 0, relief: 0.08, contrast: 1, mirror: 0.2, fill: 1 };
  const enamel = { set: 'plastic', setScale: 0.6, setStrength: [2.5, 3.5, 3.5], mirror: 0.5 };
  const ceiling = { ...enamel, setScale: 1.2, setStrength: [1.5, 1.2, 1], mirror: 0 };
  const brushed = { set: 'metal', setScale: 0.3, setStrength: [2, 2, 2.5], spread: 0.15, mirror: 1 };
  const hide = { set: 'leather', setScale: 0.5, setStrength: [1, 6, 3], grime: 0.25, mirror: 0.4 };
  const boards = { set: 'veneer', setScale: 0.7, setStrength: [5, 1.2, 2], mirror: 0.6 };
  const cloth = { set: 'suede', setScale: 0.6, setStrength: [0.4, 2.4, 1], mirror: 0 };
  const pile = { set: 'carpet', setScale: 0.9, setStrength: [1.2, 4, 1], mirror: 0 };
  const sets = {
    qCloth: { ...cloth, setScale: 1.2 }, liner: cloth, alcove: cloth, cover: { ...cloth, setStrength: [0.4, 4, 1] }, sheet: { ...cloth, setScale: 0.4, setStrength: [0.12, 2, 1] },
    qFloor: pile, bFloor: pile, fur: { ...pile, setScale: 0.3 },
    pad: hide, seat: hide, top: { ...hide, setScale: 0.7 },
    wood: boards, trim: boards, table: { ...boards, setScale: 1.2, mirror: 0.8 },
    steel: brushed, bRib: brushed, lattice: brushed, frame: { ...enamel, mirror: 0.3 },
    qWall: enamel, qDark: enamel, qCeil: ceiling, pale: enamel, grey: enamel, red: enamel, black: { ...enamel, mirror: 0.3 },
    bWall: { ...enamel, setScale: 1.2, mirror: 0.2 }, bCeil: ceiling,
  };
  for (const [name, set] of Object.entries(sets)) wear(m[name], { ...base, ...set });
  for (const book of m.books) wear(book, { ...base, ...hide, setScale: 0.25, mirror: 0.2 });
  occlude(zone, { strength: 0.55, spread: 0.45, floor: 0.35, direct: 1, skip: moving });
}

export function build({ zones }) {
  const q = quarters(zones.quarters, materials());
  const b = briefing(zones.briefing, materials());
  return {
    screens: [q.screen, b.screen, b.wall],
    keys: b.keys,
    alerts: [q.alert, b.alert],
    log: q.logLamp,
    pour: q.pour,
    pieces: q.pieces,
    brood: q.brood,
    fed: recall('tribbles', 1),
    listed: [],
    keyed: '',
    doors: [
      { ...DOORS.quarters, leaves: q.leaves, ajar: 0 },
      { ...DOORS.briefing, leaves: b.leaves, ajar: 0 },
    ],
    last: null,
  };
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'quarters-desk',
    part: 'quarters-chair',
    kind: 'seat',
    act: 'sit',
    label: "Captain's desk: sit",
    seat: { eye: [QR.x(CHAIR.u), Y + 1.18, CHAIR.z + 0.26], look: [QR.x(DESK.u - 0.15), Y + 1.17, QR.z + QR.half[1] - 0.14], stand: [QR.x(CHAIR.u), Y, CHAIR.z - 0.7] },
  },
  {
    id: 'quarters-viewer',
    part: 'quarters-viewer',
    kind: 'screen',
    act: 'sessions',
    label: "Captain's desk viewer: every session",
    seconds: 0.4,
  },
  {
    id: 'quarters-recorder',
    part: 'quarters-recorder',
    kind: 'button',
    act: 'reply',
    label: "Captain's log: record a reply",
    seconds: 0.6,
    move: (p, own) => {
      if (own?.log) own.log.material.color.set(p < 1 && Math.floor(p * 6) % 2 === 0 ? '#FF3A24' : '#3A2410');
    },
  },
  {
    id: 'quarters-bunk',
    part: 'quarters-bunk',
    kind: 'seat',
    act: 'sit',
    label: 'Bunk: sit',
    seat: { eye: [QR.x(BUNK.u), Y + 1.12, BUNK.z], look: [QR.x(13.0), Y + 1.1, QR.z + 1.5], stand: [QR.x(DIVIDE - 0.6), Y, QR.z + 1.0] },
  },
  {
    id: 'quarters-chess',
    part: 'quarters-chess',
    kind: 'find',
    label: 'Three-dimensional chess: your move',
    seconds: 1.2,
    move: (p, own, state) => {
      const piece = own?.pieces?.[(state?.count ?? 0) % 6];
      if (!piece) return;
      if (piece.userData.rest === undefined) piece.userData.rest = piece.position.clone();
      const to = own.pieces[((state?.count ?? 0) + 3) % 6].userData.rest ?? piece.userData.rest;
      const k = smooth(p);
      piece.position.lerpVectors(piece.userData.rest, to, 0.5 * k);
      piece.position.y += 0.06 * Math.sin(Math.PI * p);
      if (p >= 1) found('chess');
    },
  },
  {
    id: 'quarters-tribble',
    part: 'find:quarters-tribble',
    kind: 'find',
    label: 'A tribble: feed it',
    tip: () => (current?.fed ?? 1) >= TRIBBLES ? 'Tribbles: too many to feed' : `A tribble: feed it (${current?.fed ?? 1} so far)`,
    seconds: 0.8,
    move: (p, own) => {
      if (!own?.brood) return;
      const fed = own.fed ?? 1;
      own.brood.forEach((one, i) => {
        const size = one.userData.size ?? 1;
        one.scale.set(size * (1 + 0.08 * Math.sin(p * 18 + i)), size * (1 + 0.08 * Math.sin(p * 18 + i + 1)), size);
      });
      if (p >= 1) {
        own.fed = Math.min(TRIBBLES, fed + 1);
        keep('tribbles', own.fed);
        found('tribble');
      }
    },
  },
  {
    id: 'quarters-brandy',
    part: 'find:quarters-brandy',
    kind: 'find',
    label: 'Saurian brandy: pour a glass',
    seconds: 1.4,
    move: (p, own) => {
      if (own?.pour) own.pour.scale.y = 0.05 + 0.95 * smooth(p);
      if (p >= 1) found('brandy');
    },
  },
  {
    id: 'briefing-head',
    part: 'briefing-chair',
    kind: 'seat',
    act: 'sit',
    label: 'Briefing room: sit at the head of the table',
    seat: { eye: [BR.x(HEADCHAIR.u + 0.33), Y + 1.18, HEADCHAIR.z], look: [BR.x(BR.far), Y + 1.55, TABLE.z], stand: [BR.x(HEADCHAIR.u), Y, HEADCHAIR.z + 1.2] },
  },
  {
    id: 'briefing-viewer',
    part: 'briefing-viewer',
    kind: 'screen',
    act: 'sessions',
    label: 'Briefing room viewer: every session',
    seconds: 0.4,
  },
  ...Array.from({ length: BKEYS }, (_, i) => ({
    id: `briefing-key-${i + 1}`,
    part: `briefing-key-${i + 1}`,
    kind: 'key',
    act: 'sessions',
    label: `Briefing key ${i + 1}: open this session`,
    tip: () => {
      if (current?.empty) return `Briefing key ${i + 1}: ${EMPTY.join(' ')}`;
      const entry = current?.listed?.[i];
      return entry ? `Briefing key ${i + 1}: ${entry.name}, ${(WORD[entry.status] ?? WORD.unknown).toLowerCase()}. Open it` : `Briefing key ${i + 1}: no session`;
    },
    seconds: 0.4,
    session: () => current?.listed?.[i]?.key ?? null,
    move: (p, own) => {
      const key = own?.keys?.[i];
      if (key) key.position.y = Y + TABLE.top + 0.012 - 0.008 * Math.sin(Math.PI * p);
    },
  })),
];

// What the rooms hold now, for the tips of their controls to read.
let current = null;
const smooth = (p) => p * p * (3 - 2 * p);

///////////////
// Every frame
///////////////

// Each door slides toward open while the owner comes up to it facing it, or stands in its doorway
// while it is open, and shuts otherwise; its block stops the feet until it is more than half open,
// so a shut door is walked into but not through.
const OPEN = 0.45;                                  // seconds a door takes to open or shut
function slide(doors, feet, dt) {
  for (const door of doors) {
    let want = 0;
    if (feet && Math.abs(feet.y - door.at[1]) < 1.4) {
      const dx = door.at[0] - feet.x;
      const dz = door.at[2] - feet.z;
      const far = Math.hypot(dx, dz);
      const toward = far > 0.01 ? (-Math.sin(feet.yaw) * dx - Math.cos(feet.yaw) * dz) / far : 1;
      const within = Math.abs(dx) <= door.block.half[0] + 0.2 && Math.abs(dz) <= door.block.half[1] + 0.2;
      want = (within && door.ajar > 0) || (far < 2.4 && toward > 0.3) ? 1 : 0;
    }
    door.ajar = Math.max(0, Math.min(1, door.ajar + Math.sign(want - door.ajar) * (dt / OPEN)));
    door.block.low = door.ajar > 0.6 ? Infinity : -Infinity;
    const k = door.ajar * door.ajar * (3 - 2 * door.ajar);
    for (const { leaf, k: side, base } of door.leaves) leaf.position.z = base + side * (DOOR / 4 + k * (DOOR / 2 - 0.04));
  }
}

export function idle(t, own, drive) {
  if (!own?.doors) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  slide(own.doors, drive?.feet, dt);
  for (const screen of own.screens) paint(screen, drive);
  current = own;
  own.empty = !!drive?.empty;
  // The tribbles, as many as have been fed.
  own.brood.forEach((one, i) => {
    one.visible = i < (own.fed ?? 1);
  });
  // The keys at the head of the table, lit in the colour of their session's state.
  own.listed = drive?.empty ? [] : ranked(drive?.sessions).slice(0, BKEYS);
  const lit = JSON.stringify(own.listed.map((entry) => [entry.key, entry.status]));
  if (lit !== own.keyed) {
    own.keyed = lit;
    own.keys.forEach((key, i) => key.material.color.set(own.listed[i] ? STATUS[own.listed[i].status]?.[0] ?? STATUS.unknown[0] : '#2A2B30'));
  }
  for (const alert of own.alerts) flash(alert, t, !!drive?.cloister);
}
