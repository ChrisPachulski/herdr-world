// The captain's quarters and the briefing room, off the straight corridors of deck 5 (plan.js,
// LAYOUT.quarters and LAYOUT.briefing; turbolift.js builds the corridors and the openings in
// their walls). Each room has its doorway on its wall toward the ship's middle line, with doors
// that slide apart as the owner comes up to them facing them, and shut behind.
//
// The captain's quarters as the series shows them: cool grey walls washed with pools of coloured
// light, the grille that parts the desk from the bed alcove over a low wall, the bunk in its recess
// with its padded headboard, cover and pillow and the orange globe at its head, the desk with its
// viewer (it lists the sessions) and the recorder for the captain's log, a chair to sit at it, and
// by the door the three-level chess set. A tribble has got in, and multiplies; there is Saurian
// brandy on the cabinet. The briefing room: the long dark red table with the three-sided viewer in
// its middle, every face of it listing the sessions, a row of lit keys at its head, one for each
// session, the chairs round it on pale pedestals, the framed viewer of the sessions on the far wall
// that the head of the table looks at, and the ship's chart beside the doorway. In both rooms, while
// a session of the space is waiting on the owner, the alert panel over the door flashes and the
// lamps go red.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the areas of the floor plan it builds and the doorways into them
//   build({ zones, mats, parts })   builds into zones[<zone>] and returns what idle moves
//   controls               the controls in it
//   idle(t, own, drive, all)        every frame aboard
import { THREE, std, basic, box, ball, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { DECKS, LAYOUT } from './plan.js';
import { EMPTY, WORD, ranked, alarm, alertPanel, flash, found, findable, recall, keep, hitBox } from './kit.js';
import { port } from './turbolift.js';

const Y = DECKS[5];
const QA = LAYOUT.quarters.at;
const BA = LAYOUT.briefing.at;
const HALF = LAYOUT.corridors.half;
const SPUR = LAYOUT.corridors.spur;                 // the middle of the straight corridor outside
const FRONT = SPUR + HALF;                          // the corridor's wall the doorway is cut in
const WALL = FRONT + 0.4;                           // the room's own wall, the doorway's depth beyond it
const DOOR = 1.3;                                   // the doorway's width
const HEAD = 2.0;                                   // the doorway's height
const TALL = 2.7;                                   // floor to ceiling
const KEEP = 0.3;                                   // how far the feet keep from a wall
const FACE = '"Eurostile", "Microgramma", "Arial Black", "Helvetica Neue", Arial, sans-serif';
const TAU = Math.PI * 2;

// A room is built round its middle, its doorway wall at WALL from the ship's middle line; `side` is
// which side of the ship it is on, `u` how far out from the middle line, `half` half its depth
// fore and aft.
const roomOf = (at, half) => {
  const side = Math.sign(at[0]);
  const deep = Math.abs(at[0]) - WALL;              // from the doorway wall to the middle
  return { at, side, half: [deep, half], x: (u) => side * u, z: at[2], far: Math.abs(at[0]) + deep };
};
const QR = roomOf(QA, 3.4);
const BR = roomOf(BA, 3.6);

// The quarters' furniture, as distances out from the middle line (u) and along z.
const DIVIDE = 17.3;                                // the grille and its low wall, across the room
const GAP = QR.z + 0.3;                             // where the low wall ends, leaving the way into the alcove
const DESK = { u: 14.4, z: QR.z + QR.half[1] - 0.42, w: 1.6, d: 0.7 };
const CHAIR = { u: 14.4, z: DESK.z - 1.0 };
const BED = { u0: DIVIDE + 0.15, u1: DIVIDE + 2.3, z0: QR.z - QR.half[1], z1: QR.z - QR.half[1] + 1.05 };

// The briefing room's table and the chair at its head.
const TABLE = { u: 16.5, z: BR.z, long: 4.4, wide: 1.3, top: 0.74 };
const HEADCHAIR = { u: TABLE.u - TABLE.long / 2 - 0.55, z: BR.z };                    // at the doorway's end, looking down the table to the viewer
const BKEYS = 4;                                                                      // the session keys at the head of the table
const BUNK = { u: (DIVIDE + 0.15 + DIVIDE + 2.3) / 2, z: QR.z - QR.half[1] + 1.25 };  // where one sits on the bunk's edge, the eye over the floor before it
const CHESS = { u: 12.9, z: QR.z - 2.3 };                                             // the table by the door, with the chess set on it
const TRIBBLES = 8;                                                                   // how many the tribble can become

// Every door here, and the block that stops the feet while it is shut (open as written, so the plan
// can be walked; idle shuts them once the owner is aboard).
const doorOf = (room) => {
  const at = [room.x((FRONT + WALL) / 2), Y, room.z];
  return { at, block: { at: [at[0], at[2]], half: [0.14, DOOR / 2 + 0.1], low: Infinity } };
};
const DOORS = { quarters: doorOf(QR), briefing: doorOf(BR) };

///////////////
// The plan
///////////////

function areaOf(id, name, room, blocks, lights, spawnFacing) {
  const [du, dz] = room.half;
  const mid = room.x(WALL + du);
  return {
    id,
    name,
    zone: id,
    origin: [mid, Y, room.z],
    budget: 12500,
    lights,
    spawn: { at: [room.x(WALL + 1.2), Y, room.z], facing: spawnFacing },
    shapes: [
      { kind: 'rect', at: [mid, room.z], half: [du - KEEP, dz - KEEP], y: Y },
      // Through the doorway, from the corridor's floor to the room's.
      { kind: 'rect', at: [room.x((SPUR + 0.9 + WALL + KEEP + 0.2) / 2), room.z], half: [(WALL + KEEP + 0.2 - SPUR - 0.9) / 2, DOOR / 2 - 0.15], y: Y },
    ],
    blocks: [DOORS[id].block, ...blocks],
  };
}

const rect = (room, u0, u1, z0, z1) => ({ at: [room.x((u0 + u1) / 2), (z0 + z1) / 2], half: [(u1 - u0) / 2, (z1 - z0) / 2] });

export const AREAS = [
  areaOf('quarters', "Captain's quarters", QR, [
    rect(QR, DESK.u - DESK.w / 2 - 0.05, DESK.u + DESK.w / 2 + 0.05, DESK.z - DESK.d / 2 - 0.05, DESK.z + DESK.d / 2),
    rect(QR, DIVIDE - 0.18, DIVIDE + 0.18, QR.z - QR.half[1], GAP + 0.1),
    rect(QR, BED.u0, BED.u1 + 0.1, BED.z0, BED.z1 + 0.1),
    rect(QR, QR.far - 0.55, QR.far, QR.z - 0.4, QR.z + 2.4),
    { at: [QR.x(12.9), QR.z - 2.3], r: 0.45 },
  ], 3, -QR.side * Math.PI / 2),
  areaOf('briefing', 'Briefing room', BR, [
    rect(BR, TABLE.u - TABLE.long / 2 - 0.1, TABLE.u + TABLE.long / 2 + 0.1, TABLE.z - TABLE.wide / 2 - 0.1, TABLE.z + TABLE.wide / 2 + 0.1),
    rect(BR, BR.far - 0.6, BR.far, BR.z - 2.6, BR.z + 2.6),
  ], 3, -BR.side * Math.PI / 2),
];

export const DOORWAYS = [
  { id: 'quarters-door', between: ['deck5', 'quarters'], at: DOORS.quarters.at, span: [DOOR, HEAD], facing: QR.side * Math.PI / 2 },
  { id: 'briefing-door', between: ['deck5', 'briefing'], at: DOORS.briefing.at, span: [DOOR, HEAD], facing: BR.side * Math.PI / 2 },
];

///////////////
// Building
///////////////

// Shapes of one material gathered and drawn as one mesh each.
const dummy = new THREE.Object3D();
function pile() {
  const by = new Map();
  return {
    put(material, geometry, at, turn = [0, 0, 0], size = [1, 1, 1]) {
      dummy.position.set(...at);
      dummy.rotation.set(...turn);
      dummy.scale.set(...size);
      dummy.updateMatrix();
      const piece = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      piece.applyMatrix4(dummy.matrix);
      if (!by.has(material)) by.set(material, []);
      by.get(material).push(piece.attributes.position.array);
      piece.dispose();
    },
    done(parent) {
      for (const [material, arrays] of by) {
        const position = new Float32Array(arrays.reduce((sum, array) => sum + array.length, 0));
        let at = 0;
        for (const array of arrays) {
          position.set(array, at);
          at += array.length;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
        geometry.computeVertexNormals();
        parent.add(new THREE.Mesh(geometry, material));
      }
      by.clear();
    },
  };
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const ROD = new THREE.CylinderGeometry(1, 1, 1, 14);
const DISC = new THREE.CylinderGeometry(1, 1, 1, 24);

// The sets were lit flat and bright; each colour glows a little of itself.
const lit = (color, o = {}) => std(color, { rough: o.rough ?? 0.75, metal: o.metal ?? 0, emissive: color, ei: o.ei ?? 0.18, side: THREE.DoubleSide });

function materials() {
  return {
    frame: lit('#2C2D32', { ei: 0.1 }),
    trim: lit('#C63A2E', { ei: 0.35 }),
    grey: lit('#8D9198'),
    red: lit('#B9322A', { ei: 0.3 }),
    seam: lit('#141416', { ei: 0 }),
    steel: lit('#A3A8AE', { metal: 0.5, rough: 0.4, ei: 0.12 }),
    black: lit('#1B1C20', { ei: 0.05 }),
    // The quarters.
    qWall: lit('#8C929C'),
    qDark: lit('#6E5A48'),
    qFloor: lit('#3E4552', { rough: 1, ei: 0.12 }),
    qCeil: lit('#9EA2A8'),
    alcove: lit('#5E4E86', { ei: 0.25 }),
    pad: lit('#B8742E', { ei: 0.22 }),
    fur: lit('#C9A46A', { rough: 1, ei: 0.3 }),
    brandy: std('#3FA0C8', { rough: 0.15, metal: 0.1, emissive: '#1C6A90', ei: 0.6, transparent: true, opacity: 0.85 }),
    pale: lit('#D8D4CC', { ei: 0.2 }),
    chessGlass: std('#9EC7E8', { rough: 0.2, emissive: '#3C6E9A', ei: 0.3, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    key: basic('#FFE7A8'),
    cover: lit('#7A2C22', { ei: 0.2 }),
    sheet: lit('#D9D1C2'),
    wood: lit('#7B5232', { ei: 0.16 }),
    top: lit('#9A9EA4'),
    grilleWood: lit('#A4502C', { ei: 0.25 }),
    globe: std('#F07A28', { rough: 0.35, emissive: '#C04A10', ei: 0.5 }),
    books: [lit('#7A2620'), lit('#2E4A6E'), lit('#B08A3C'), lit('#3E5A3A'), lit('#5A2E58')],
    // The briefing room.
    bWall: lit('#A9ADB3'),
    bRib: lit('#7C8086'),
    bFloor: lit('#646A78', { rough: 1, ei: 0.14 }),
    bCeil: lit('#9C9FA4'),
    table: lit('#4A2A26', { ei: 0.14 }),
    seat: lit('#34353B', { ei: 0.08 }),
    glow: basic('#FFF3DC', { side: THREE.DoubleSide }),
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
  p.put(floor, BOX, [x(mid), Y - 0.02, room.z], [0, 0, 0], [far - near, 0.04, dz * 2]);
  p.put(ceil, BOX, [x(mid), Y + TALL + 0.02, room.z], [0, 0, 0], [far - near, 0.04, dz * 2]);
  for (const k of [-1, 1]) {
    p.put(wall, BOX, [x(mid), Y + TALL / 2, room.z + k * (dz + 0.03)], [0, 0, 0], [far - near + 0.12, TALL, 0.06]);
    p.put(m.black, BOX, [x(mid), Y + 0.07, room.z + k * (dz - 0.01)], [0, 0, 0], [far - near, 0.14, 0.03]);
    if (rule) p.put(m.trim, BOX, [x(mid), Y + 2.15, room.z + k * (dz - 0.01)], [0, 0, 0], [far - near, 0.07, 0.03]);
  }
  p.put(wall, BOX, [x(far + 0.03), Y + TALL / 2, room.z], [0, 0, 0], [0.06, TALL, dz * 2]);
  p.put(m.black, BOX, [x(far - 0.01), Y + 0.07, room.z], [0, 0, 0], [0.03, 0.14, dz * 2]);
  if (rule) p.put(m.trim, BOX, [x(far - 0.01), Y + 2.15, room.z], [0, 0, 0], [0.03, 0.07, dz * 2]);
  // The doorway wall, either side of the doorway and over it, and the doorway's depth through to
  // the corridor: its jambs, its head and the floor between.
  const piece = (dz - DOOR / 2) / 2;
  for (const k of [-1, 1]) {
    p.put(wall, BOX, [x(near - 0.03), Y + TALL / 2, room.z + k * (DOOR / 2 + piece)], [0, 0, 0], [0.06, TALL, piece * 2]);
    p.put(m.black, BOX, [x(near + 0.01), Y + 0.07, room.z + k * (DOOR / 2 + piece)], [0, 0, 0], [0.03, 0.14, piece * 2]);
    if (rule) p.put(m.trim, BOX, [x(near + 0.01), Y + 2.15, room.z + k * (DOOR / 2 + piece)], [0, 0, 0], [0.03, 0.07, piece * 2]);
    p.put(m.frame, BOX, [x((FRONT + WALL) / 2), Y + HEAD / 2, room.z + k * (DOOR / 2 + 0.02)], [0, 0, 0], [WALL - FRONT, HEAD, 0.04]);
  }
  p.put(wall, BOX, [x(near - 0.03), Y + (HEAD + TALL) / 2, room.z], [0, 0, 0], [0.06, TALL - HEAD, DOOR]);
  p.put(m.frame, BOX, [x((FRONT + WALL) / 2), Y + HEAD + 0.02, room.z], [0, 0, 0], [WALL - FRONT, 0.04, DOOR]);
  p.put(m.black, BOX, [x((FRONT + WALL) / 2), Y - 0.015, room.z], [0, 0, 0], [WALL - FRONT + 0.1, 0.03, DOOR]);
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

// The grille that parts the quarters: an open lattice of squares and diamonds, drawn once.
let latticeMaterial = null;
function lattice() {
  if (latticeMaterial) return latticeMaterial;
  const texture = canvasTex(512, 512, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    pen.strokeStyle = '#B4592F';
    pen.lineCap = 'square';
    const cell = w / 4;
    for (let i = 0; i < 4; i += 1) {
      for (let j = 0; j < 4; j += 1) {
        const x = i * cell;
        const y = j * cell;
        pen.lineWidth = cell * 0.07;
        pen.strokeRect(x + cell * 0.04, y + cell * 0.04, cell * 0.92, cell * 0.92);
        pen.lineWidth = cell * 0.05;
        pen.beginPath();
        pen.moveTo(x + cell / 2, y + cell * 0.1);
        pen.lineTo(x + cell * 0.9, y + cell / 2);
        pen.lineTo(x + cell / 2, y + cell * 0.9);
        pen.lineTo(x + cell * 0.1, y + cell / 2);
        pen.closePath();
        pen.stroke();
        pen.fillStyle = '#B4592F';
        pen.fillRect(x + cell * 0.44, y + cell * 0.44, cell * 0.12, cell * 0.12);
      }
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  latticeMaterial = new THREE.MeshStandardMaterial({ map: texture, alphaTest: 0.5, transparent: false, side: THREE.DoubleSide, roughness: 0.6, emissive: '#7A3418', emissiveIntensity: 0.4 });
  return latticeMaterial;
}

// A swivel chair: a dark seat and back on a steel post and a round foot, turned by `turn` so that
// whoever sits in it faces the way +z is turned to.
function chair(p, m, at, turn, seat = m.seat, foot = m.steel) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const off = (dx, dz) => [at[0] + dx * c + dz * s, at[2] - dx * s + dz * c];
  p.put(foot, DISC, [at[0], Y + 0.02, at[2]], [0, 0, 0], [0.26, 0.04, 0.26]);
  p.put(foot, ROD, [at[0], Y + 0.24, at[2]], [0, 0, 0], [foot === m.steel ? 0.035 : 0.09, 0.42, foot === m.steel ? 0.035 : 0.09]);
  p.put(seat, BOX, [at[0], Y + 0.48, at[2]], [0, turn, 0], [0.5, 0.09, 0.48]);
  const [bx, bz] = off(0, -0.24);
  p.put(seat, BOX, [bx, Y + 0.8, bz], [-0.12, turn, 0], [0.48, 0.52, 0.07]);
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

// Soft pools of coloured light on a room's walls, drawn over them: [u, z, facing, colour] each.
const washLook = new Map();
function washes(zone, list) {
  for (const [at, facing, color, size] of list) {
    if (!washLook.has(color)) {
      washLook.set(color, new THREE.MeshBasicMaterial({
        map: canvasTex(128, 128, (pen, w, h) => {
          const glowing = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
          glowing.addColorStop(0, color);
          glowing.addColorStop(1, 'rgba(0, 0, 0, 0)');
          pen.fillStyle = glowing;
          pen.fillRect(0, 0, w, h);
        }),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
    }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), washLook.get(color));
    mesh.position.set(...at);
    mesh.rotation.y = facing;
    mesh.renderOrder = 1;
    zone.add(mesh);
  }
}

// A tribble: a low mound of fur, flat underneath, its outline ruffled where the fur stands up. Its
// shape is made once and shared.
let mound = null;
function tribble(parent, m, at, size = 1) {
  if (!mound) {
    mound = new THREE.SphereGeometry(0.1, 22, 14);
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
  shell(p, m, R, m.qWall, m.qFloor, m.qCeil, false);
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
  p.put(m.globe, new THREE.SphereGeometry(1, 14, 10), [x(DIVIDE - 0.02), Y + 0.57, back + 0.55], [0, 0, 0], [0.07, 0.07, 0.07]);
  p.put(m.steel, ROD, [x(DIVIDE - 0.02), Y + 0.6, mid + 0.35], [0, 0, 0], [0.04, 0.24, 0.04]);
  p.put(m.pale, ROD, [x(DIVIDE - 0.02), Y + 0.55, mid + 0.6], [0, 0, 0], [0.06, 0.13, 0.06]);
  p.put(m.pad, BOX, [x(DIVIDE - 0.02), Y + 0.2, mid + 0.55], [0, 0.5, 0], [0.14, 0.14, 0.14]);
  p.put(m.pale, new THREE.SphereGeometry(1, 14, 8, 0, TAU, Math.PI / 2, Math.PI / 2), [x(DIVIDE - 0.02), Y + 0.21, GAP - 0.4], [Math.PI, 0, 0], [0.09, 0.07, 0.09]);
  p.put(m.wood, BOX, [x(DIVIDE), Y + rail, (back + GAP) / 2], [0, 0, 0], [0.12, 0.08, length]);
  p.put(m.wood, BOX, [x(DIVIDE), Y + rail / 2, GAP], [0, 0, 0], [0.12, rail, 0.1]);
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(length - 0.06, rail - lowTop - 0.06), lattice());
  grille.geometry.attributes.uv.array.forEach((v, i, uv) => {
    uv[i] = i % 2 ? v * ((rail - lowTop) / 0.8) : v * (length / 0.8);
  });
  grille.position.set(x(DIVIDE), Y + (rail + lowTop) / 2, (back + GAP) / 2);
  grille.rotation.y = Math.PI / 2;
  zone.add(grille);
  // The orange globe on the low wall's cap, at the head of the bed.
  ball(zone, 0.13, m.globe, x(DIVIDE), Y + lowTop + 0.17, BED.z1 - 0.2, 20, 14, false);
  p.put(m.wood, DISC, [x(DIVIDE), Y + lowTop + 0.06, BED.z1 - 0.2], [0, 0, 0], [0.09, 0.05, 0.09]);
  // The bed in its recess: the alcove's back and soffit in a warmer colour, the bunk and its cover.
  p.put(m.alcove, BOX, [x((BED.u0 + R.far) / 2), Y + 1.0, back + 0.02], [0, 0, 0], [R.far - BED.u0, 2.0, 0.03]);
  p.put(m.alcove, BOX, [x((BED.u0 + R.far) / 2), Y + 1.86, (back + BED.z1 + 0.1) / 2], [0, 0, 0], [R.far - BED.u0, 0.12, BED.z1 + 0.1 - back]);
  p.put(m.glow, BOX, [x((BED.u0 + R.far) / 2), Y + 1.795, (back + BED.z1) / 2], [0, 0, 0], [R.far - BED.u0 - 0.6, 0.01, 0.14]);
  p.put(m.qDark, BOX, [x((BED.u0 + BED.u1) / 2), Y + 0.2, (BED.z0 + BED.z1) / 2], [0, 0, 0], [BED.u1 - BED.u0, 0.4, BED.z1 - BED.z0]);
  p.put(m.sheet, BOX, [x((BED.u0 + BED.u1) / 2), Y + 0.45, (BED.z0 + BED.z1) / 2], [0, 0, 0], [BED.u1 - BED.u0 - 0.04, 0.1, BED.z1 - BED.z0 - 0.04]);
  p.put(m.cover, BOX, [x((BED.u0 + BED.u1) / 2 + 0.25), Y + 0.51, (BED.z0 + BED.z1) / 2], [0, 0, 0], [BED.u1 - BED.u0 - 0.5, 0.05, BED.z1 - BED.z0 + 0.02]);
  // The pillow, and the padded headboard at the head of the bunk, against the low wall.
  p.put(m.sheet, ROD, [x(BED.u0 + 0.3), Y + 0.56, (BED.z0 + BED.z1) / 2], [Math.PI / 2, 0, 0], [0.13, BED.z1 - BED.z0 - 0.25, 0.07]);
  p.put(m.pad, BOX, [x(BED.u0 + 0.05), Y + 0.72, (BED.z0 + BED.z1) / 2], [0, 0, 0], [0.08, 0.6, BED.z1 - BED.z0 - 0.04]);
  for (let i = 0; i < 3; i += 1) p.put(m.qDark, BOX, [x(BED.u0 + 0.1), Y + 0.72, BED.z0 + 0.2 + i * ((BED.z1 - BED.z0 - 0.4) / 2)], [0, 0, 0], [0.02, 0.56, 0.02]);
  // A cabinet with a grey top along the far wall, and things kept on it.
  const cab = { u: R.far - 0.28, z0: R.z - 0.4, z1: R.z + 2.4 };
  p.put(m.wood, BOX, [x(cab.u), Y + 0.38, (cab.z0 + cab.z1) / 2], [0, 0, 0], [0.5, 0.76, cab.z1 - cab.z0]);
  p.put(m.top, BOX, [x(cab.u), Y + 0.78, (cab.z0 + cab.z1) / 2], [0, 0, 0], [0.54, 0.04, cab.z1 - cab.z0 + 0.04]);
  m.books.forEach((book, i) => p.put(book, BOX, [x(cab.u), Y + 0.93, cab.z0 + 0.4 + i * 0.07], [0, 0, 0.05 * (i % 2)], [0.22, 0.26 + 0.03 * (i % 3), 0.06]));
  p.put(m.steel, DISC, [x(cab.u), Y + 0.82, cab.z1 - 0.45], [0, 0, 0], [0.12, 0.04, 0.12]);
  p.put(m.qDark, ROD, [x(cab.u), Y + 0.95, cab.z1 - 0.45], [0, 0, 0], [0.025, 0.24, 0.025]);
  // Things kept on the cabinet: a bowl, a small bronze figure on a plinth.
  p.put(m.pale, new THREE.SphereGeometry(1, 16, 8, 0, TAU, Math.PI / 2, Math.PI / 2), [x(cab.u), Y + 0.92, cab.z0 + 1.2], [0, 0, 0], [0.16, 0.1, 0.16]);
  p.put(m.black, BOX, [x(cab.u), Y + 0.84, cab.z0 + 1.65], [0, 0, 0], [0.14, 0.08, 0.14]);
  p.put(m.wood, ROD, [x(cab.u), Y + 1.0, cab.z0 + 1.65], [0, 0, 0.2], [0.03, 0.26, 0.03]);
  // The Saurian brandy: a tall blue bottle and a glass.
  const brandy = findable(zone, 'find:quarters-brandy', [x(cab.u), Y + 0.8, cab.z1 - 0.05], [0.2, 0.36, 0.24]);
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, 0.3, 12), m.brandy);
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
  // The desk under a shelf, the viewer on it, and its chair.
  p.put(m.qDark, BOX, [x(DESK.u), Y + 0.36, DESK.z], [0, 0, 0], [DESK.w, 0.72, DESK.d]);
  p.put(m.wood, BOX, [x(DESK.u), Y + 0.74, DESK.z - 0.02], [0, 0, 0], [DESK.w + 0.06, 0.04, DESK.d + 0.06]);
  p.put(m.wood, BOX, [x(DESK.u), Y + 1.72, fore - 0.15], [0, 0, 0], [DESK.w + 0.2, 0.04, 0.3]);
  m.books.forEach((book, i) => p.put(book, BOX, [x(DESK.u - 0.6 + i * 0.07), Y + 1.87, fore - 0.15], [0, 0, 0], [0.06, 0.26 + 0.03 * (i % 3), 0.2]));
  // The viewer: a dark case on a stalk, angled toward the chair.
  const view = viewer(512, 384, "CAPTAIN'S DESK");
  const caseAt = [x(DESK.u - 0.15), Y + 1.0, DESK.z + 0.05];
  const holder = new THREE.Group();
  holder.position.set(...caseAt);
  holder.rotation.set(0.2, 0, 0);
  zone.add(holder);
  box(holder, 0.5, 0.38, 0.24, m.black, 0, 0, 0.13, false);
  box(holder, 0.46, 0.04, 0.02, m.trim, 0, 0.21, 0.0, false);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.33), view.material);
  glass.position.set(0, 0, -0.002);
  glass.rotation.y = Math.PI;
  holder.add(glass);
  glass.name = 'quarters-viewer';
  p.put(m.steel, ROD, [caseAt[0], Y + 0.79, caseAt[2] + 0.08], [0, 0, 0], [0.03, 0.12, 0.03]);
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
  chair(cp, m, [x(CHAIR.u), Y, CHAIR.z], 0, m.cover);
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
  const bunk = hitBox(zone, 'quarters-bunk', BED.u1 - BED.u0 - 0.3, 0.3, BED.z1 - BED.z0 - 0.1, x((BED.u0 + BED.u1) / 2), Y + 0.45, (BED.z0 + BED.z1) / 2);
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
  // A round rug in the open floor between the door, the desk and the chess table.
  const rug = [x(15.2), R.z - 0.2];
  p.put(m.cover, DISC, [rug[0], Y + 0.004, rug[1]], [0, 0, 0], [1.15, 0.008, 1.15]);
  p.put(m.pad, DISC, [rug[0], Y + 0.009, rug[1]], [0, 0, 0], [0.95, 0.008, 0.95]);
  p.put(m.qDark, DISC, [rug[0], Y + 0.013, rug[1]], [0, 0, 0], [0.82, 0.008, 0.82]);
  p.put(m.pad, DISC, [rug[0], Y + 0.017, rug[1]], [0, 0, 0], [0.32, 0.008, 0.32]);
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
  // On the wall behind the desk, under the shelf: a dark panel framed in wood, a bronze plaque in
  // its middle and a lamp either side.
  p.put(m.wood, BOX, [x(DESK.u), Y + 1.28, fore - 0.025], [0, 0, 0], [1.5, 0.66, 0.03]);
  p.put(m.black, BOX, [x(DESK.u), Y + 1.28, fore - 0.04], [0, 0, 0], [1.38, 0.54, 0.02]);
  p.put(m.globe, DISC, [x(DESK.u + 0.45), Y + 1.3, fore - 0.06], [Math.PI / 2, 0, 0], [0.12, 0.03, 0.12]);
  p.put(m.pad, BOX, [x(DESK.u - 0.48), Y + 1.3, fore - 0.055], [0, 0, 0], [0.2, 0.28, 0.02]);
  for (const k of [-1, 1]) p.put(m.glow, ROD, [x(DESK.u + k * 0.95), Y + 1.3, fore - 0.05], [0, 0, 0], [0.04, 0.3, 0.04]);
  // The windows in the outer walls: one over the cabinet in the far wall, one beside the desk.
  port(p, m, zone, [x(R.far - 0.03), Y + 1.62, R.z + 1.0], -R.side * Math.PI / 2, 'quarters-window-1', 1.0, 0.55);
  port(p, m, zone, [x(16.3), Y + 1.62, fore - 0.03], Math.PI, 'quarters-window-2', 0.9, 0.55);
  p.done(zone);
  // Pools of violet, green and amber light up the walls.
  washes(zone, [
    [[x(R.far - 0.02), Y + 1.6, R.z + 1.6], -R.side * Math.PI / 2, 'rgba(150, 80, 220, 0.7)', 2.8],
    [[x(13.4), Y + 1.5, R.z + R.half[1] - 0.02], Math.PI, 'rgba(60, 190, 130, 0.6)', 2.6],
    [[x(15.6), Y + 1.6, R.z - R.half[1] + 0.02], 0, 'rgba(255, 150, 60, 0.4)', 2.4],
    [[x(R.far - 0.02), Y + 1.4, R.z - 2.2], -R.side * Math.PI / 2, 'rgba(255, 120, 60, 0.45)', 2.0],
  ]);
  // The plate outside the doorway is the corridor's; this one is over the doorway inside.
  plate(zone, "CAPTAIN'S QUARTERS", [x(WALL + 0.02), Y + HEAD + 0.36, R.z], R.side * Math.PI / 2, 1.0, 0.16);
  // Lamps: over the desk, over the middle, and the bed's, brighter than the set's own.
  const lamps = [];
  for (const [u, dzz, color, power] of [[14.4, 1.6, '#FFF1DC', 9], [15.2, -1.4, '#F2EEFF', 8], [19.0, -2.4, '#FFC79A', 6]]) {
    const lamp = new THREE.PointLight(color, power, 9, 1.2);
    lamp.position.set(x(u), Y + TALL - 0.5, R.z + dzz);
    zone.add(lamp);
    lamps.push(lamp);
  }
  const alert = alarm(lamps);
  alertPanel(zone, alert, 0.05, 0.08, x(WALL + 0.03), Y + HEAD + 0.6, R.z, Math.PI / 2).scale.set(1, 1, 12);
  return { screen: view, leaves: leaves(zone, m, R, m.red), alert, logLamp, pour, pieces, brood, bunk };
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
  }
  // A lit strip down the middle of the ceiling.
  p.put(m.glow, BOX, [x((WALL + R.far) / 2), Y + TALL - 0.005, R.z], [0, 0, 0], [R.far - WALL - 1.0, 0.01, 0.5]);
  // The long table on two pedestals, with a steel edge.
  p.put(m.table, BOX, [x(TABLE.u), Y + TABLE.top - 0.03, TABLE.z], [0, 0, 0], [TABLE.long, 0.06, TABLE.wide]);
  p.put(m.steel, BOX, [x(TABLE.u), Y + TABLE.top - 0.075, TABLE.z], [0, 0, 0], [TABLE.long + 0.02, 0.03, TABLE.wide + 0.02]);
  for (const k of [-1, 1]) {
    p.put(m.pale, BOX, [x(TABLE.u + k * 1.3), Y + 0.35, TABLE.z], [0, 0, 0], [0.3, 0.7, 0.7]);
    p.put(m.pale, BOX, [x(TABLE.u + k * 1.3), Y + 0.02, TABLE.z], [0, 0, 0], [0.6, 0.04, 1.0]);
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
  triPile.put(m.black, new THREE.CylinderGeometry(apothem * 2, apothem * 2, faceH + 0.02, 3), [0, 0, 0], [0, Math.PI / 6, 0]);
  triPile.put(m.trim, new THREE.CylinderGeometry(apothem * 2.1, apothem * 2.1, 0.03, 3), [0, faceH / 2 + 0.02, 0], [0, Math.PI / 6, 0]);
  triPile.put(m.black, new THREE.CylinderGeometry(apothem * 2.1, apothem * 1.6, 0.06, 3), [0, -faceH / 2 - 0.03, 0], [0, Math.PI / 6, 0]);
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
    lines.forEach((line, i) => text(pen, line, w * 0.6, h * (0.38 + i * 0.1), { font: `600 ${Math.round(h * 0.05)}px ${FACE}`, color: i === 2 ? '#F2C14E' : '#D8E6F5', track: '1px' }));
  }, { x: x(WALL + 0.01), y: Y + 1.5, z: R.z + 2.25, ry: R.side * Math.PI / 2, ppm: 240 }).scale.set(0.5, 0.75, 1);
  const wall = viewer(960, 400, 'BRIEFING ROOM VIEWER');
  const big = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.0), wall.material);
  big.name = 'briefing-viewer';
  big.position.set(x(R.far - 0.045), Y + 1.72, R.z);
  big.rotation.y = -R.side * Math.PI / 2;
  zone.add(big);
  p.put(m.bRib, BOX, [x(R.far - 0.02), Y + 1.72, R.z], [0, 0, 0], [0.03, 1.14, 2.54]);
  p.put(m.trim, BOX, [x(R.far - 0.035), Y + 2.25, R.z], [0, 0, 0], [0.01, 0.025, 2.4]);
  // The windows in the outer walls: one in the far wall beside the viewer, and two in the long wall
  // away from the ship's middle, between its ribs.
  port(p, m, zone, [x(R.far - 0.03), Y + 1.62, R.z + 2.4], -R.side * Math.PI / 2, 'briefing-window-1', 0.9, 0.55);
  for (const [i, u] of [15.725, 18.225].entries()) port(p, m, zone, [x(u), Y + 1.62, R.z - dz + 0.03], 0, `briefing-window-${i + 2}`, 0.8, 0.55);
  p.done(zone);
  plate(zone, 'BRIEFING ROOM', [x(WALL + 0.02), Y + HEAD + 0.36, R.z], R.side * Math.PI / 2, 0.9, 0.16);
  const lamps = [];
  for (const [u, dzz, power] of [[13.8, 0, 4], [16.5, 1.6, 5], [18.6, -1.2, 4]]) {
    const lamp = new THREE.PointLight('#F4F0FF', power, 8, 1.3);
    lamp.position.set(x(u), Y + TALL - 0.45, R.z + dzz);
    zone.add(lamp);
    lamps.push(lamp);
  }
  const alert = alarm(lamps);
  alertPanel(zone, alert, 0.05, 0.08, x(WALL + 0.03), Y + HEAD + 0.6, R.z, Math.PI / 2).scale.set(1, 1, 12);
  return { screen: view, wall, keys, leaves: leaves(zone, m, R, m.red), alert };
}

export function build({ zones }) {
  const m = materials();
  const q = quarters(zones.quarters, m);
  const b = briefing(zones.briefing, m);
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
    seat: { eye: [QR.x(CHAIR.u), Y + 1.18, CHAIR.z + 0.05], look: [QR.x(DESK.u - 0.15), Y + 1.0, DESK.z + 0.6], stand: [QR.x(CHAIR.u), Y, CHAIR.z - 0.7] },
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
    seat: { eye: [BR.x(HEADCHAIR.u), Y + 1.18, HEADCHAIR.z], look: [BR.x(BR.far), Y + 1.55, TABLE.z], stand: [BR.x(HEADCHAIR.u), Y, HEADCHAIR.z + 1.2] },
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
