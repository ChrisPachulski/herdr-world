// The blue room, galley, crew quarters and supply closet off the main deck (32, 33, 38–40).
// The hall doors slide as the owner approaches; the closet door lights the shelves when opened.
// The game table's display and the aft bench preserve the existing controls.
import { THREE, basic, canvasTex, glow, ball, text, fitFont } from '../../../storyboard/rig.js';
import { roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { SOURCE, FACE, lit, batch, barMatrix, hash, cushion, cel, rivets, roundLeaf } from './kit.js';
import { OWN, LAYOUT, CLEAR_OF_WALLS, DOOR_BLOCKS, REFIT, GROW, MAIN, within } from './plan.js';

const L = LAYOUT.lounge;
const G = LAYOUT.galley;
const Q = LAYOUT.quarters;
const K = LAYOUT.closet;
const SWING = (100 * Math.PI) / 180;
const REDRAW = 0.1;
const OPEN = 0.45;
const WALL = 0.088;
const LINE = 0.12;
const JAMB = 0.1;
const GAME = { ceil: 2.45 };
const TABLE = { at: [L.table[0], L.table[2]], wide: L.tableSize[0], deep: L.tableSize[1], top: 0.62 };
const BOARD = { at: [TABLE.at[0], TABLE.top + 0.008, TABLE.at[1]], wide: TABLE.wide - 0.12, deep: TABLE.deep - 0.09 };
const CHANNELS = ['off', 'THE RACE IS ON', 'THE LAST LAP'];
const GLOWING = { at: [BOARD.at[0], 1.25, BOARD.at[2]], power: 1.6, reach: 3.2 };
const BULB = { at: [1.72, 1.977, K.door[2] - 0.023], color: '#FFE1A8', power: 0.68, reach: 2.6 };

// What this file gives is the plan's (OWN.lounge).
export const AREAS = OWN.lounge.areas;
export const DOORWAYS = OWN.lounge.doorways;

const smooth = (p) => p * p * (3 - 2 * p);
const BOX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (top, bottom, high, sides) => new THREE.CylinderGeometry(top, bottom, high, sides);
const SOFT = (w, h, d, r = Math.min(w, h, d) * 0.4, steps = 2) => roundedBox(w, h, d, r, steps);

// A round rod from a to b.
const rod = (kit, a, b, r, material, sides = 12) => kit.put(CYL(r, r, 1, sides).rotateX(Math.PI / 2), material, barMatrix(a, b));
// A low dome facing +z, `r` round and `high` proud: a rivet, a lamp, a button.
const dome = (r, high = r * 0.5, sides = 10, rings = 2) => new THREE.SphereGeometry(r, sides, rings, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, high / r);
// A line of [x, y] points with each corner between its ends cut to two, for a rounder profile.
const eased = (points) => points.flatMap(([x, y], i) => {
  if (i === 0 || i === points.length - 1) return [[x, y]];
  return [points[i - 1], points[i + 1]].map(([u, v]) => [x + (u - x) * 0.22, y + (v - y) * 0.22]);
});
const turned = (points, sides) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides);
// A shape cut from a slab `deep` thick, centred on z = 0, its edges rolled over inside its outline.
function moulded(shape, deep, roll, curveSegments = 6) {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: deep - 2 * roll, bevelEnabled: true, bevelThickness: roll, bevelSize: roll, bevelOffset: -roll, bevelSegments: 2, curveSegments });
  return smoothed(geometry.translate(0, 0, roll - deep / 2), 0.9);
}
// A door surround seen from the front, its feet on y = 0: `thick` wide round an opening of w by h
// whose upper corners turn at `corner`.
function arch(w, h, thick, top, corner, outer = 0.012) {
  const [a, b, c] = [w / 2, w / 2 + thick, h + top];
  const shape = new THREE.Shape();
  shape.moveTo(-b, 0).lineTo(-a, 0).lineTo(-a, h - corner).quadraticCurveTo(-a, h, -a + corner, h);
  shape.lineTo(a - corner, h).quadraticCurveTo(a, h, a, h - corner).lineTo(a, 0).lineTo(b, 0);
  shape.lineTo(b, c - outer).quadraticCurveTo(b, c, b - outer, c).lineTo(-b + outer, c).quadraticCurveTo(-b, c, -b, c - outer);
  return shape;
}
// A wooden crate, `size` [w, h, d], its foot at `at`: a rounded box in two dark battens.
function crate(kit, at, [w, h, d], wood, batten, steps = 2) {
  kit.add(SOFT(w, h, d, 0.018, steps), wood, at[0], at[1] + h / 2, at[2]);
  for (const y of [0.06, h - 0.06]) kit.add(SOFT(w + 0.02, 0.07, d + 0.02, 0.014, steps), batten, at[0], at[1] + y, at[2]);
}

function addLight(zone, color, power, reach, at) {
  const light = new THREE.PointLight(color, power, reach, 1.5);
  light.position.set(...at);
  zone.add(light);
  return light;
}

// How far out to port the hull's skin is, in the room, at z and y: the widest point of the body
// at that height, found by halving.
function skinX(z, y) {
  const hz = z / GROW;
  const hy = y / GROW + MAIN;
  if (!within([0, hy, hz])) return 0;
  let lo = 0;
  let hi = 4;
  for (let k = 0; k < 28; k += 1) {
    const mid = (lo + hi) / 2;
    if (within([mid, hy, hz])) lo = mid;
    else hi = mid;
  }
  return lo * GROW;
}
// The outer wall's distance from the middle at z and y: upright at `vert` low down, following the
// skin `LINE` inside it higher up.
const wallX = (z, y, vert) => Math.min(skinX(z, y) - LINE, vert);
// The height where the outer wall leaves the upright and follows the skin.
function breakY(z, vert, ceil) {
  if (skinX(z, ceil) - LINE >= vert) return ceil;
  if (skinX(z, 0) - LINE <= vert) return 0;
  let lo = 0;
  let hi = ceil;
  for (let k = 0; k < 24; k += 1) {
    const mid = (lo + hi) / 2;
    if (skinX(z, mid) - LINE > vert) lo = mid;
    else hi = mid;
  }
  return lo;
}

///////////////
// Drawings
///////////////

// Grey deck plates with their seams and a rivet at each corner.
function plates(base, seam) {
  return (pen, w, h) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = seam;
    pen.lineWidth = 3;
    pen.strokeRect(1.5, 1.5, w - 3, h - 3);
    pen.fillStyle = seam;
    for (const [x, y] of [[8, 8], [w - 8, 8], [8, h - 8], [w - 8, h - 8]]) {
      pen.beginPath();
      pen.arc(x, y, 2.5, 0, Math.PI * 2);
      pen.fill();
    }
  };
}

// A door's keypad: an olive-grey plate, two green lamps, a block of yellow keys and a strip of lit
// cells (31).
function keypad(pen, w, h) {
  pen.fillStyle = '#5C6248';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#23261A';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  for (const x of [0.35, 0.65]) {
    pen.fillStyle = '#7CF08A';
    pen.beginPath();
    pen.arc(w * x, h * 0.13, w * 0.09, 0, Math.PI * 2);
    pen.fill();
  }
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      pen.fillStyle = SOURCE.keypad;
      pen.fillRect(w * (0.18 + c * 0.24), h * (0.27 + r * 0.15), w * 0.17, h * 0.1);
    }
  }
  pen.fillStyle = '#1A2230';
  pen.fillRect(w * 0.14, h * 0.78, w * 0.72, h * 0.1);
  for (let k = 0; k < 4; k += 1) {
    pen.fillStyle = '#7FC8F0';
    pen.fillRect(w * (0.18 + k * 0.17), h * 0.8, w * 0.12, h * 0.06);
  }
}

// A plate of words, fitted to it with a margin so the letters never run past its edge.
function plate(words, ground, ink, edge = null) {
  return (pen, w, h) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, w, h);
    if (edge) {
      pen.strokeStyle = edge;
      pen.lineWidth = Math.max(3, h * 0.06);
      pen.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
    }
    const lines = words.split('\n');
    const size = Math.round((h * 0.62) / lines.length);
    lines.forEach((line, k) => {
      const font = fitFont(pen, line, w * 0.8, size, FACE, 900, 2);
      text(pen, line, w / 2, h * (0.5 + (k - (lines.length - 1) / 2) * (0.78 / lines.length)) + size * 0.36, { font, color: ink, align: 'center', track: '2px' });
    });
  };
}

// The game room's switch plate: a round green lamp over two green bars (38).
function switches(pen, w, h) {
  pen.fillStyle = '#5E6C80';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#1B2448';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.fillStyle = '#7CF0B0';
  pen.beginPath();
  pen.arc(w / 2, h * 0.24, w * 0.2, 0, Math.PI * 2);
  pen.fill();
  pen.strokeStyle = '#1B2448';
  pen.lineWidth = 2;
  pen.stroke();
  pen.fillStyle = '#7CF0B0';
  pen.fillRect(w * 0.28, h * 0.48, w * 0.14, h * 0.36);
  pen.fillRect(w * 0.58, h * 0.56, w * 0.14, h * 0.28);
  pen.strokeRect(w * 0.28, h * 0.48, w * 0.14, h * 0.36);
  pen.strokeRect(w * 0.58, h * 0.56, w * 0.14, h * 0.28);
}

// The poster on the quarters' after wall: a red figure of bands against pale grey, in a grey
// frame with its corners pinned (32).
function poster(pen, w, h) {
  pen.fillStyle = '#7E8794';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#C9CED6';
  pen.fillRect(w * 0.08, h * 0.05, w * 0.84, h * 0.84);
  pen.save();
  pen.translate(w * 0.5, h * 0.47);
  for (let k = 0; k < 9; k += 1) {
    pen.fillStyle = k % 2 ? '#7A1E2A' : '#D0384A';
    pen.save();
    pen.rotate(Math.sin(k * 0.9) * 0.35);
    pen.fillRect(-w * (0.16 - k * 0.008), -h * 0.36 + k * h * 0.08, w * (0.32 - k * 0.016), h * 0.07);
    pen.restore();
  }
  pen.restore();
  pen.fillStyle = '#4A5260';
  for (const [x, y] of [[0.14, 0.92], [0.86, 0.92]]) pen.fillRect(w * x - 4, h * y - 4, 8, 8);
}

// The MARS U pennant: an olive green triangle, a cord at its staff, red letters (32).
function pennant(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = '#7E8A3A';
  pen.beginPath();
  pen.moveTo(w * 0.04, h * 0.08);
  pen.lineTo(w * 0.98, h * 0.5);
  pen.lineTo(w * 0.04, h * 0.92);
  pen.closePath();
  pen.fill();
  pen.strokeStyle = '#2A2E14';
  pen.lineWidth = 3;
  pen.stroke();
  pen.fillStyle = '#4A3A1A';
  pen.fillRect(0, 0, w * 0.05, h);
  const font = fitFont(pen, 'MARS U', w * 0.56, Math.round(h * 0.32), FACE, 900, 1);
  pen.save();
  pen.lineWidth = 3;
  pen.strokeStyle = '#2A1408';
  pen.font = font;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.strokeText('MARS U', w * 0.38, h * 0.52);
  pen.fillStyle = '#D8402C';
  pen.fillText('MARS U', w * 0.38, h * 0.52);
  pen.restore();
}

// A bottle's label, a tissue box's face: a band of colour with an oval on it.
function oval(ground, mark) {
  return (pen, w, h) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = mark;
    pen.beginPath();
    pen.ellipse(w / 2, h / 2, w * 0.3, h * 0.32, 0, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    pen.lineWidth = 2;
    pen.stroke();
  };
}

///////////////
// The board game
///////////////

// The board's path: squares snaking from the start at one corner to the finish at the other, in
// board units (0 to 1 across, 0 to 1 deep).
const STEPS = 44;
const TRACK = new THREE.CatmullRomCurve3([
  [0.12, 0.76], [0.28, 0.80], [0.45, 0.84], [0.67, 0.82], [0.82, 0.71], [0.79, 0.57],
  [0.62, 0.48], [0.46, 0.55], [0.35, 0.68], [0.18, 0.61], [0.13, 0.47], [0.21, 0.32],
  [0.43, 0.27], [0.56, 0.38], [0.75, 0.38], [0.86, 0.28], [0.78, 0.16], [0.63, 0.14],
].map(([x, z]) => new THREE.Vector3(x, 0, z)));
const PATH = TRACK.getSpacedPoints(STEPS - 1).map(({ x, z }) => [x, z]);
const HUES = ['#E8443A', '#F2A03A', '#F2E04A', '#4AC46A', '#3A8EE8', '#9A5AD8'];
// The pieces: their colours (38: blue, red, orange) and the square each stands on, set out.
const PIECES = [{ color: '#4FA8E8', home: 8 }, { color: '#E8443A', home: 40 }, { color: '#F28A2A', home: 2 }];

// The board at t: green, framed, the rainbow path of squares with a star at the start and a
// chequered finish. In play a light runs along the path; on the last lap it flashes gold.
function boardFace(pen, w, h, t, mode) {
  pen.fillStyle = '#2C6A2A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = mode ? '#7AE04A' : '#5FCB3A';
  pen.fillRect(w * 0.03, h * 0.04, w * 0.94, h * 0.92);
  const run = (t * 9) % STEPS;
  const flash = mode === 2 ? 0.5 + 0.5 * Math.sin(t * 9) : 0;
  PATH.forEach(([u, v], k) => {
    const near = mode === 1 ? Math.max(0, 1 - Math.abs(k - run) / 3) : 0;
    const [ax, az] = PATH[Math.max(0, k - 1)];
    const [bx, bz] = PATH[Math.min(STEPS - 1, k + 1)];
    const angle = Math.atan2((bz - az) * h, (bx - ax) * w);
    const s = w * 0.049;
    pen.save();
    pen.translate(u * w, v * h);
    pen.rotate(angle);
    pen.fillStyle = mode === 2 && flash > 0.5 ? '#FFD84A' : HUES[k % HUES.length];
    pen.fillRect(-s / 2, -s * 0.61, s, s * 1.22);
    pen.strokeStyle = '#1E3A1C';
    pen.lineWidth = 1.8;
    pen.strokeRect(-s / 2, -s * 0.61, s, s * 1.22);
    if (near > 0) {
      pen.fillStyle = `rgba(255, 255, 240, ${0.85 * near})`;
      pen.fillRect(-s / 2, -s * 0.61, s, s * 1.22);
    }
    pen.restore();
  });
  // the start's star
  const [su, sv] = PATH[0];
  pen.fillStyle = '#FFF2A0';
  pen.beginPath();
  for (let k = 0; k < 10; k += 1) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
    const r = (k % 2 ? 0.018 : 0.042) * w;
    pen.lineTo(w * su + Math.cos(a) * r, h * (sv - 0.13) + Math.sin(a) * r);
  }
  pen.fill();
  // the finish's chequers
  const [fu, fv] = PATH[STEPS - 1];
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) {
    pen.fillStyle = (i + j) % 2 ? '#111111' : '#F4F4F4';
    pen.fillRect(w * (fu - 0.05) + i * w * 0.025, h * (fv + 0.08) + j * w * 0.025, w * 0.025, w * 0.025);
  }
}

// Draw the board as the game stands at t.
function tune(game, t) {
  boardFace(game.pen, game.w, game.h, t, game.channel);
  game.texture.needsUpdate = true;
  game.monitor.material = game.channel ? game.material : game.standby;
  game.drawn = t;
  game.draws += 1;
}

// A playing piece standing up: a little figure with a round head and its arms out, cut from a
// board, `thick` deep.
function meeple(size, thick) {
  const s = size;
  const shape = new THREE.Shape();
  shape.moveTo(-0.5 * s, 0);
  shape.lineTo(-0.15 * s, 0.38 * s);
  shape.lineTo(-0.5 * s, 0.5 * s);
  shape.lineTo(-0.42 * s, 0.66 * s);
  shape.lineTo(-0.14 * s, 0.68 * s);
  shape.absarc(0, 0.82 * s, 0.18 * s, -Math.PI * 0.75, Math.PI * 1.75, true);
  shape.lineTo(0.14 * s, 0.68 * s);
  shape.lineTo(0.42 * s, 0.66 * s);
  shape.lineTo(0.5 * s, 0.5 * s);
  shape.lineTo(0.15 * s, 0.38 * s);
  shape.lineTo(0.5 * s, 0);
  shape.lineTo(0.08 * s, 0);
  shape.lineTo(0, 0.18 * s);
  shape.lineTo(-0.08 * s, 0);
  shape.closePath();
  return moulded(shape, thick, 0.004, 10);
}

// Where on the board a square is, in the game's own frame (its middle on the board's top).
const square = (k) => {
  const [u, v] = PATH[((k % STEPS) + STEPS) % STEPS];
  return [(u - 0.5) * BOARD.wide, (v - 0.5) * BOARD.deep];
};

// The board game on its table: the board drawn on a canvas, its pieces, the die and a pile of pink
// cards; its glow on the room while a game is on.
function boardGame(zone, M) {
  const group = new THREE.Group();
  group.name = 'lounge-game';
  group.position.set(...BOARD.at);
  zone.add(group);
  const [w, h] = [420, 308];
  const texture = canvasTex(w, h, (pen, cw, ch) => boardFace(pen, cw, ch, 0, 0));
  const material = new THREE.MeshToonMaterial({ map: texture, emissiveMap: texture, emissive: new THREE.Color(0.55, 0.55, 0.55) });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.wide, BOARD.deep).rotateX(-Math.PI / 2), material);
  screen.position.y = 0.006;
  screen.name = 'lounge-game-board';
  group.add(screen);
  const under = new THREE.Mesh(SOFT(BOARD.wide + 0.02, 0.012, BOARD.deep + 0.02, 0.005), M.boardEdge);
  under.position.y = -0.003;                                         // its top a hair under the board's face
  group.add(under);
  const pieces = PIECES.map(({ color, home }, i) => {
    const piece = new THREE.Mesh(meeple(0.071, 0.018), cel(color, { floor: 0.35 }));
    const [x, z] = square(home);
    piece.position.set(x, 0.007, z);
    piece.rotation.y = Math.PI / 2 + i * 0.3;
    group.add(piece);
    return { piece, home, at: home };
  });
  const die = new THREE.Group();
  const dieKit = batch();
  dieKit.add(SOFT(0.033, 0.033, 0.033, 0.006), M.die);
  const pip = new THREE.CircleGeometry(0.0035, 12);
  for (const [x, z] of [[-0.008, -0.008], [0, 0], [0.008, 0.008]]) dieKit.add(pip.clone(), M.pips, x, 0.0167, z, 0, -Math.PI / 2);
  dieKit.add(pip, M.pips, 0, 0, -0.0167, Math.PI);
  dieKit.done(die);
  die.position.set(-BOARD.wide * 0.42, 0.02, -BOARD.deep * 0.24);
  group.add(die);
  const cards = batch();
  for (let i = 0; i < 3; i += 1) cards.add(cushion(0.091, 0.068, 0.004, 0.008, 0.0015).rotateX(Math.PI / 2), i === 1 ? M.cardPage : M.cards,
    BOARD.wide * 0.41 - i * 0.003, 0.01 + i * 0.004, BOARD.deep * 0.36, 0.16 - i * 0.08);
  cards.done(group);
  const game = { group, screen, texture, material, pen: texture.image.getContext('2d'), w, h, channel: 0, drawn: -1, draws: 0, shown: false, light: null, pieces, die };
  screen.onBeforeRender = () => {
    game.shown = true;
  };
  const light = new THREE.PointLight('#C8F8A0', 0, GLOWING.reach, 1.5);
  light.position.set(...GLOWING.at);
  zone.add(light);
  game.light = light;
  return game;
}

///////////////
// Shells
///////////////

// The outer wall of a room: the inside of the hull's skin, upright low down and following the
// skin above, from the floor to the ceiling, z0 to z1, on `side` (1 port, -1 starboard). Its uv runs
// a bay of panelling to one across and, up it, to `split` at the turn and 1 at the ceiling; or in
// metres both ways with `metres`.
function shell({ side, z0, z1, vert, ceil, nz = 10, ny = 10, bay = 1, split = 0.5, metres = false }) {
  const at = [];
  const uv = [];
  const index = [];
  const nb = Math.round(ny / 2);
  for (let i = 0; i <= nz; i += 1) {
    const z = z0 + ((z1 - z0) * i) / nz;
    const turn = Math.max(0.05, breakY(z, vert, ceil));
    let run = 0;
    let last = null;
    for (let j = 0; j <= ny; j += 1) {
      const y = j <= nb ? (turn * j) / nb : turn + ((ceil - turn) * (j - nb)) / (ny - nb);
      const x = side * wallX(z, y, vert);
      if (last) run += Math.hypot(x - last[0], y - last[1]);
      last = [x, y];
      at.push(x, y, z);
      uv.push(metres ? z - z0 : (z - z0) / bay, metres ? run : j <= nb ? (split * j) / nb : split + ((1 - split) * (j - nb)) / (ny - nb));
    }
  }
  for (let i = 0; i < nz; i += 1) {
    for (let j = 0; j < ny; j += 1) {
      const a = i * (ny + 1) + j;
      const b = a + ny + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// An end wall of a room, across it at z: from its inner wall out to the outer wall's line, up to
// the ceiling. Its uv: `bay` metres across to one, the height to one (or metres both ways).
function endWall({ side, vert, ceil, inner, z, bay = 1, metres = false }) {
  const outline = new THREE.Shape();
  outline.moveTo(inner, 0);
  const n = 8;
  for (let k = 0; k <= n; k += 1) {
    const y = (ceil * k) / n;
    outline.lineTo(side * (wallX(z, y, vert) + 0.03), y);
  }
  outline.lineTo(inner, ceil);
  outline.closePath();
  const geometry = new THREE.ShapeGeometry(outline);
  const p = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, metres ? p.getX(i) : p.getX(i) / bay, metres ? p.getY(i) : p.getY(i) / ceil);
  geometry.translate(0, 0, z);
  return geometry;
}

// A flat wall facing along x (at x, from z0 to z1, y0 to y1), its uv as endWall's.
function sideWall(x, z0, z1, y0, y1, { bay = 1, ceil = 1, metres = false } = {}) {
  const geometry = new THREE.PlaneGeometry(z1 - z0, y1 - y0).rotateY(Math.PI / 2);
  geometry.translate(x, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, metres ? p.getZ(i) : p.getZ(i) / bay, metres ? p.getY(i) : p.getY(i) / ceil);
  return geometry;
}

// The inner wall of a room on the line x, broken by its doorway (z, wide, high): the wall's ends
// stop inside the door's frame.
function innerWall(kit, material, x, z0, z1, door, ceil, o) {
  const [a, b] = [door.z - door.wide / 2 - 0.02, door.z + door.wide / 2 + 0.02];
  kit.add(sideWall(x, z0, a, 0, ceil, { ...o, ceil }), material);
  kit.add(sideWall(x, b, z1, 0, ceil, { ...o, ceil }), material);
  kit.add(sideWall(x, a, b, door.high + JAMB - 0.02, ceil, { ...o, ceil }), material);
}

// A floor of deck plates from x0 to x1 and z0 to z1, a hair over the deck so it never shares a
// face with the hall's or the hatch room's.
function floor(kit, material, x0, x1, z0, z1) {
  const geometry = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2);
  const p = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, (p.getX(i) + (x0 + x1) / 2) / 0.6, (p.getZ(i) + (z0 + z1) / 2) / 0.6);
  kit.add(geometry, material, (x0 + x1) / 2, 0.003, (z0 + z1) / 2);
}

///////////////
// Doors
///////////////

// A keypad's face (keypad above) at `at`, w by h, facing `way` along x, its keys and its two lamps
// standing proud where they are drawn.
function keys(kit, M, [x, y, z], w, h, way) {
  const yaw = (way * Math.PI) / 2;
  const on = (geometry, material, u, v) => kit.add(geometry, material, x, y + (0.5 - v) * h, z - way * (u - 0.5) * w, yaw);
  on(new THREE.PlaneGeometry(w, h), M.keypad, 0.5, 0.5);
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) on(BOX(w * 0.18, h * 0.11, 0.016), M.key, 0.265 + c * 0.24, 0.32 + r * 0.15);
  }
  for (const u of [0.35, 0.65]) on(dome(w * 0.09), M.keyLamp, u, 0.13);
}

// A door's olive frame through the wall on the line x, its room toward `room` along x (1 or -1):
// two jambs, the head with its corners chamfered as the leaf's are, and a keypad beside it on the
// corridor's side (31) and a small one on the room's. Built into a group of its own, which stays
// drawn while the room behind it is hidden.
function frame(zone, M, { x, z, wide, high, room, pad }) {
  const group = new THREE.Group();
  group.name = `${zone.userData.zone ?? 'room'}-door-frame`;
  zone.add(group);
  const kit = batch();
  const out = x - room * 0.083;
  const inn = x + room * (WALL + 0.031);
  const deep = Math.abs(inn - out);
  const mid = (inn + out) / 2;
  kit.add(moulded(arch(wide, high, JAMB, JAMB, 0.24), deep, 0.016), M.olive, mid, 0, z, Math.PI / 2);
  // the frame's lip round the opening, a shade darker, on each face
  for (const face of [out - room * 0.004, inn + room * 0.004]) {
    kit.add(moulded(arch(wide + 2 * JAMB, high + JAMB * 1.6, 0.035, 0.035, 0.012, 0.03), 0.01, 0.004, 4), M.oliveDeep, face, 0, z, Math.PI / 2);
  }
  // the keypads: a plate standing off the corridor's face, and a smaller one inside
  const side = pad ?? 1;
  const kz = z + side * (wide / 2 + JAMB + 0.17);
  kit.add(SOFT(0.03, 0.3, 0.19, 0.01), M.oliveDeep, out - room * 0.015, 1.25, kz);
  keys(kit, M, [out - room * 0.031, 1.25, kz], 0.17, 0.28, -room);
  const iz = z - side * (wide / 2 + JAMB + 0.1);
  kit.add(SOFT(0.02, 0.2, 0.13, 0.008), M.oliveDeep, inn + room * 0.01, 1.25, iz);
  keys(kit, M, [inn + room * 0.021, 1.25, iz], 0.11, 0.18, room);
  kit.done(group);
  return group;
}

// A door's leaf, standing in its opening on the line x: a slab with rounded corners, and a
// recessed pull on each face toward its leading edge (`lead`, 1 or -1 along z from its middle).
function leafMesh(M, wide, high, lead) {
  const group = new THREE.Group();
  const kit = batch();
  kit.add(roundLeaf(wide, high, 0.04, 0.16), M.leaf, 0, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    // its back sunk deeper in the leaf than the inset's, so the two share no plane
    kit.add(SOFT(0.014, 0.26, 0.05, 0.005, 1), M.oliveDeep, s * 0.021, 1.05, lead * (wide / 2 - 0.13));
    kit.add(SOFT(0.01, 0.2, 0.022, 0.0048, 1), M.pull, s * 0.028, 1.05, lead * (wide / 2 - 0.13));
    kit.add(roundLeaf(wide - 0.26, high - 0.4, 0.01, 0.07), M.leafInset, s * 0.021, 0.2, 0, Math.PI / 2);
  }
  kit.done(group);
  return group;
}

// A sliding door: its frame and its leaf, which runs `travel` along z toward `run` (1 or -1) into
// the wall's pocket as it opens.
function slidingDoor(zone, M, o) {
  const holder = frame(zone, M, o);
  const leaf = leafMesh(M, o.wide + 0.06, o.high + 0.03, -o.run);
  leaf.name = `${o.name}-leaf`;
  leaf.position.set(o.x + o.room * 0.045, 0, o.z);
  zone.add(leaf);
  const leaves = [{ leaf, k: o.run, base: o.z, travel: o.travel }];
  const clear = o.wide + 0.03 - CLEAR_OF_WALLS + 0.01;
  return { at: [o.x, 0, o.z], block: o.block, leaves, frame: holder, ajar: 0, clear };
}

///////////////
// The game room
///////////////

// A panel with a thin dark gasket and a smaller blue insert. Upper panes mount on the slope.
function bluePanel(kit, M, at, w, h, yaw, pitch, detail) {
  const [x, y, z] = at;
  const base = new THREE.Vector3(0, 0, 0.018).applyEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
  kit.add(roundLeaf(w, h, 0.028, Math.min(0.055, h * 0.18)), M.panelGasket, x, y, z, yaw, pitch);
  const face = new THREE.Vector3(0, 0.017, 0.012).applyEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
  kit.add(roundLeaf(w - 0.034, h - 0.034, 0.02, Math.min(0.04, h * 0.13)), detail ?? M.bluePanel,
    x + base.x + face.x, y + face.y, z + base.z + face.z, yaw, pitch);
}

function blueWall(kit, M, at, wide, bays, yaw) {
  const [x, , z] = at;
  const [dx, dz] = [Math.cos(yaw), -Math.sin(yaw)];
  const [nx, nz] = [Math.sin(yaw), Math.cos(yaw)];
  const bay = wide / bays;
  const eave = 1.96;
  const pitch = Math.atan2(0.21, GAME.ceil - eave);
  const slope = Math.hypot(0.21, GAME.ceil - eave);
  kit.add(BOX(wide, eave, 0.07), M.strut, x, eave / 2, z, yaw);
  kit.add(BOX(wide, slope + 0.02, 0.055), M.strut,
    x + nx * 0.105, (GAME.ceil + eave) / 2, z + nz * 0.105, yaw, pitch);
  for (let i = 0; i < bays; i += 1) {
    const along = (i + 0.5) * bay - wide / 2;
    const px = x + along * dx;
    const pz = z + along * dz;
    bluePanel(kit, M, [px + nx * 0.035, 0.29, pz + nz * 0.035], bay - 0.055, 1.59, yaw, 0);
    bluePanel(kit, M, [px + nx * 0.062, eave + 0.045, pz + nz * 0.062], bay - 0.055, slope - 0.1, yaw, pitch, M.upperBlue);
  }
  kit.add(BOX(wide - 0.032, 0.21, 0.026), M.blueBase, x + nx * 0.043, 0.135, z + nz * 0.043, yaw);
  for (const y of [0.082, 0.137, 0.192]) kit.add(SOFT(wide - 0.085, 0.01, 0.01, 0.0048, 1), M.baseEdge, x + nx * 0.059, y, z + nz * 0.059, yaw);
}

// The dark lining behind the paired red-dotted pillars, closed beyond the short run.
function bluePassage(kit, M, x, z, half) {
  const back = x + REFIT.lounge.recess.depth;
  const y = 2.29;
  kit.add(BOX(0.055, y, half * 1.36), M.recessBack, back - 0.035, y / 2, z - half * 0.26, 0.18);
  kit.add(BOX(0.055, y, half * 2), M.recessBack, back + 0.15, y / 2, z);
  kit.add(BOX(back - x, 0.06, half * 2), M.recessBack, (x + back) / 2, y, z);
  kit.add(BOX(back - x, 0.018, half * 2), M.recessDeck, (x + back) / 2, 0.016, z);
  for (const s of [-1, 1]) {
    const pz = z + s * half;
    kit.add(BOX(back - x, y, 0.045), M.recessWall, (x + back) / 2, y / 2, pz);
    kit.add(SOFT(0.085, y, 0.09, 0.024, 3), M.pillar, x - 0.015, y / 2, pz);
    kit.add(BOX(0.013, y, 0.02), M.baseEdge, x - 0.062, y / 2, pz + s * 0.035);
    for (const level of [0.38, 1.08, 1.78]) {
      kit.add(turned(eased([[0.036, 0], [0.036, 0.016], [0.025, 0.016], [0.022, 0.004]]), 12).scale(1, 1, 1.46), M.panelGasket, x - 0.056, level, pz, 0, 0, Math.PI / 2);
      kit.add(dome(0.026, 0.02, 12, 3).scale(1.46, 1, 1), M.redLamp, x - 0.062, level, pz, -Math.PI / 2);
    }
    for (const level of [0.46, 1.22, 1.94]) {
      kit.add(SOFT(0.023, 0.026, half * 2 - 0.05, 0.01), M.pillar, back - 0.043, level, z);
      kit.add(CYL(0.011, 0.011, 0.025, 6), M.baseEdge, back - 0.064, level + 0.045, pz - s * 0.075, 0, 0, Math.PI / 2);
    }
    kit.add(BOX(back - x - 0.07, 0.023, 0.025), lit('#559A78'), (x + back) / 2, y - 0.04, pz - s * 0.058);
  }
}

// The hull's portholes seen from inside (06, 15): each at the height and station of the hull's own
// (plan.js LAYOUT), straight inboard of it across the lining, on a wall at `x` facing inboard. A
// flange, a rim, the reveal and a live pane, as the hall has them (corridor.js); a wall in the
// way is cut to `cut` round each.
const PORT = { flange: 0.374, rim: [0.265, 0.349], glass: 0.271, cut: 0.28 };
function portholes(zone, kit, list, x, m, name) {
  const group = new THREE.Group();
  group.name = name;
  zone.add(group);
  for (const [, y, z] of list) {
    // turned about the pane's axis, out from the wall: the flange, the rounded rim, the reveal
    const ring = (points, material) => kit.add(turned(points, 48).rotateZ(Math.PI / 2), material, x, y, z);
    const [inside, outside] = PORT.rim;
    const [middle, half] = [(inside + outside) / 2, (outside - inside) / 2];
    ring(eased([[PORT.flange, -0.006], [PORT.flange, 0.026], [outside + 0.004, 0.042], [outside - 0.004, 0.042]]), m.flange);
    ring(Array.from({ length: 7 }, (_, i) => (i / 6) * Math.PI).map((a) => [middle + Math.cos(a) * half, 0.041 + Math.sin(a) * 0.017]), m.rim);
    ring([[inside, 0.042], [inside + 0.002, 0.034], [PORT.glass + 0.016, 0.007]], m.edge);
    const pane = new THREE.Mesh(new THREE.CircleGeometry(PORT.glass, 48), basic('#2E4952'));
    pane.position.set(x - 0.033, y, z);
    pane.rotation.y = -Math.PI / 2;
    pane.name = `${name}-pane`;
    pane.userData.outside = 'window';
    group.add(pane);
  }
  return group;
}

// The blue room's game console (54). Its deck projects over the end of the
// forward bench, keeping the aisle by the table clear. Both faces of the same
// game can be clicked, and only one canvas is drawn for each turn.
function gameConsole(game, M) {
  const cabinet = new THREE.Group();
  cabinet.name = 'pe-game-console';
  const [x, y, z] = L.monitor;
  cabinet.position.set(x - BOARD.at[0], -BOARD.at[1], z - BOARD.at[2]);
  cabinet.rotation.y = Math.PI;
  game.group.add(cabinet);
  const kit = batch();
  const trim = cel('#174144');
  const casework = cel('#536680');
  const [wide, high] = L.screenSize;
  kit.add(BOX(0.66, 0.82, 0.12), casework, 0, 0.41, 0.021);
  kit.add(BOX(0.76, 0.07, 0.13), M.benchBase, 0, 0.04, 0.021);
  const top = y - high / 2 + 0.01;
  kit.add(CYL(0.12, 0.083, top - 0.87, 16), trim, 0, (top + 0.87) / 2, 0.024);
  kit.add(BOX(0.024, 0.17, 0.014), M.batten, 0, 1.01, 0.136);
  kit.add(BOX(0.024, 0.04, 0.014), M.batten, 0, 0.882, 0.136);
  kit.add(cushion(wide, high, 0.13, 0.045, 0.021), M.benchBase, 0, y, 0);
  kit.add(BOX(wide - 0.047, high - 0.047, 0.023), trim, 0, y, 0.067);
  kit.add(BOX(wide - 0.094, high - 0.094, 0.012), M.panelGasket, 0, y, 0.083);

  // The curved lip carries six green keys and a red start button between the arrows.
  const desk = new THREE.Shape();
  desk.moveTo(-0.53, 0.06).lineTo(0.53, 0.06);
  desk.bezierCurveTo(0.52, -0.36, -0.12, -0.39, -0.53, 0.06);
  kit.add(new THREE.ExtrudeGeometry(desk, { depth: 0.058, bevelEnabled: false, curveSegments: 16 }), trim, 0, 0.821, 0.04, 0, -Math.PI / 2);
  for (const [dx, dz] of [[-0.32, 0.048], [-0.18, 0.048], [-0.04, 0.18], [0.17, 0.048], [0.31, 0.048], [0.36, 0.16]]) {
    kit.add(CYL(0.048, 0.055, 0.012, 14), M.benchCap, dx, 0.885, dz);
    kit.add(CYL(0.039, 0.039, 0.008, 14), M.switchLamp, dx, 0.895, dz);
  }
  for (const side of [-1, 1]) {
    kit.add(CYL(0.046, 0.046, 0.012, 3), M.benchCap, side < 0 ? -0.18 : 0.466, 0.885, 0.149, side * Math.PI / 2);
    kit.add(CYL(0.019, 0.029, 0.093, 8), M.benchBase, side * 0.46, 0.915, 0.071);
    kit.add(CYL(0.029, 0.027, 0.153, 10), M.red, side * 0.46, 1.016, 0.071);
    kit.add(CYL(0.019, 0.019, 0.015, 8), M.batten, side * 0.46, 1.1, 0.071);
  }
  kit.add(CYL(0.086, 0.1, 0.026, 18), M.benchCap, 0.15, 0.892, 0.209);
  kit.add(CYL(0.052, 0.057, 0.02, 18), M.red, 0.15, 0.915, 0.209);
  kit.done(cabinet);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(wide - 0.11, high - 0.11), lit('#193879'));
  glass.name = 'pe-game-monitor';
  glass.position.set(0, y, 0.091);
  glass.onBeforeRender = game.screen.onBeforeRender;
  cabinet.add(glass);
  game.monitor = glass;
  game.standby = glass.material;
}

function gameRoom(zone, M) {
  const kit = batch();
  const inner = L.x0 + WALL;
  const [z0, z1] = [L.z0 + 0.025, L.z1 - 0.025];
  const [recess, , az] = REFIT.lounge.recess.at;
  const ax = recess + 0.12;
  const half = 0.29;
  const door = { z: L.door[2], wide: 1.2, high: 2.2 };
  floor(kit, M.gameFloor, inner - 0.01, ax + REFIT.lounge.recess.depth, L.z0, L.z1);
  floor(kit, M.gameFloor, L.x0 - 0.002, inner + 0.01, door.z - door.wide / 2, door.z + door.wide / 2);
  kit.add(BOX(ax - inner + 0.05, 0.04, z1 - z0), M.gameCeiling, (ax + inner) / 2, GAME.ceil + 0.002, (z0 + z1) / 2);
  innerWall(kit, M.gameCeiling, inner, z0, z1, door, GAME.ceil, {});

  for (const [end, yaw] of [[z0, 0], [z1, Math.PI]]) blueWall(kit, M, [(inner + ax) / 2, 0, end], ax - inner, 3, yaw);
  // The passage is centered on the table. Both banks carry three full-height panes.
  for (const [side, end] of [[-1, z0], [1, z1]]) {
    const reach = Math.abs(end - az) - half;
    blueWall(kit, M, [ax, 0, az + side * (half + reach / 2)], reach, 3, -Math.PI / 2);
  }
  bluePassage(kit, M, ax, az, half);
  const ports = portholes(zone, kit, L.portholes, ax - 0.075, { flange: M.strut, rim: M.panelGasket, edge: M.baseEdge }, 'pe-game-ports');
  kit.add(BOX(0.22, GAME.ceil - 2.29, half * 2 + 0.1), M.pillar, ax - 0.07, (GAME.ceil + 2.29) / 2, az);
  kit.add(SOFT(0.026, 0.32, 0.16, 0.01), M.panelGasket, ax - 0.08, 1.53, az + half + 0.13);
  kit.add(dome(0.028, 0.012, 20, 4), M.switchLamp, ax - 0.095, 1.6054, az + half + 0.13, -Math.PI / 2);
  for (const [dz, dy, high] of [[-0.021, -0.0464, 0.104], [0.021, -0.058, 0.081]]) kit.add(SOFT(0.014, high, 0.02, 0.006), M.switchLamp, ax - 0.096, 1.53 + dy, az + half + 0.13 + dz);
  kit.add(new THREE.PlaneGeometry(0.14, 0.29), M.switches, ax - 0.095, 1.53, az + half + 0.13, -Math.PI / 2);

  kit.add(SOFT(1.16, 0.045, 0.3, 0.018), M.pillar, 1.83, GAME.ceil - 0.028, az);
  kit.add(cushion(1.08, 0.22, 0.02, 0.05, 0.008), M.blueDiffuser, 1.83, GAME.ceil - 0.05, az, 0, Math.PI / 2);
  kit.add(cushion(1.53, 2.06, 0.014, 0.09, 0.006), M.rug, 1.94, 0.008, 2.2, 0, Math.PI / 2);

  const [wide, high] = REFIT.lounge.bench;
  const benches = L.benches.map(([bx, , bz], i) => {
    const face = i === 0 ? 1 : -1;
    const group = new THREE.Group();
    group.name = i === 0 ? 'lounge-couch' : 'lounge-bench';
    zone.add(group);
    const b = batch();
    const back = bz - face * 0.19;
    for (const dx of [-0.38, 0.38]) b.add(SOFT(0.13, 0.25, 0.34, 0.022), M.benchBase, bx + dx, 0.125, bz);
    b.add(cushion(wide, 0.49, 0.10, 0.035, 0.02), M.benchBase, bx, 0.29, bz + face * 0.025, 0, Math.PI / 2);
    b.add(cushion(wide - 0.06, 0.39, 0.07, 0.035, 0.018), M.bench, bx, 0.35, bz + face * 0.047, 0, Math.PI / 2);
    b.add(cushion(wide, high - 0.27, 0.13, 0.062, 0.024), M.benchBase, bx, (high + 0.27) / 2, back, 0, -face * 0.09);
    b.add(cushion(wide - 0.065, high - 0.35, 0.032, 0.042, 0.012), M.bench, bx, (high + 0.25) / 2, back + face * 0.068, 0, -face * 0.09);
    b.add(SOFT(wide - 0.14, 0.018, 0.029, 0.008), M.benchCap, bx, high - 0.032, back + face * 0.025);
    b.done(group);
    return group;
  });

  const [tx, tz] = TABLE.at;
  kit.add(cushion(TABLE.wide, TABLE.deep, 0.103, 0.044, 0.019), M.table, tx, TABLE.top - 0.0515, tz, 0, Math.PI / 2);
  kit.add(BOX(TABLE.wide - 0.047, 0.044, TABLE.deep - 0.047), M.benchBase, tx, TABLE.top - 0.107, tz);
  kit.add(SOFT(0.13, TABLE.top - 0.12, 0.16, 0.03, 3), M.benchBase, tx, (TABLE.top - 0.12) / 2, tz);
  kit.add(SOFT(0.031, TABLE.top - 0.13, 0.105, 0.012), M.benchCap, tx - 0.076, (TABLE.top - 0.13) / 2, tz);
  kit.add(SOFT(0.22, 0.04, 0.42, 0.017), M.benchBase, tx, 0.021, tz);

  crate(kit, [1.14, 0, 3.26], [0.43, 0.37, 0.42], M.crate, M.batten);
  crate(kit, [1.13, 0.37, 3.24], [0.37, 0.25, 0.37], M.crate, M.batten);
  const ox = 1.14;
  kit.add(SOFT(0.43, 0.3, 0.13, 0.02, 3), M.o2, ox, 1.49, z1 - 0.118);
  kit.add(SOFT(0.45, 0.035, 0.145, 0.014), M.strut, ox, 1.65, z1 - 0.118);
  kit.add(new THREE.PlaneGeometry(0.357, 0.206), M.o2Label, ox, 1.495, z1 - 0.184, Math.PI);
  kit.add(SOFT(0.08, 0.022, 0.014, 0.006), M.benchBase, ox, 1.375, z1 - 0.188);
  rod(kit, [ox - 0.12, 1.66, z1 - 0.12], [ox - 0.12, 1.92, z1 - 0.12], 0.015, M.pipe, 14);

  const cam = [1.64, 2.06, z0 + 0.17];
  kit.add(SOFT(0.12, 0.12, 0.022, 0.009), M.camera, cam[0], cam[1], z0 + 0.072);
  rod(kit, [cam[0], cam[1], z0 + 0.085], [cam[0], cam[1] + 0.08, cam[2]], 0.014, M.pipe, 14);
  kit.add(SOFT(0.15, 0.1, 0.17, 0.024, 3), M.camera, cam[0], cam[1] + 0.078, cam[2] + 0.06, 0.4, 0.25);
  kit.add(CYL(0.037, 0.043, 0.034, 24), M.benchBase, cam[0] + 0.043, cam[1] + 0.054, cam[2] + 0.142, 0.4, Math.PI / 2 + 0.25);
  kit.add(CYL(0.025, 0.025, 0.036, 20), M.lens, cam[0] + 0.047, cam[1] + 0.051, cam[2] + 0.153, 0.4, Math.PI / 2 + 0.25);

  kit.done(zone);
  const game = boardGame(zone, M);
  gameConsole(game, M);
  addLight(zone, '#DBEFFF', 1.45, 5.6, [1.83, GAME.ceil - 0.22, az]);
  const doorway = slidingDoor(zone, M, { name: 'lounge-door', x: L.x0, z: door.z, wide: door.wide, high: door.high, room: 1, run: -1, travel: 1.07, pad: 1, block: DOOR_BLOCKS.lounge });
  return { game, doorway, seat: benches[0], ports };
}

///////////////
// The galley
///////////////

function galley(zone, M) {
  const kit = batch();
  const inner = G.x0 + WALL;
  const x = G.x1;                                   // the outboard wall, against the hull's lining
  const z = G.table[2];
  const door = { z: G.door[2], wide: 1, high: 2.2 };
  const ceil = 2.38;
  const eave = 1.94;
  const [z0, z1] = [G.z0 + 0.022, G.z1 - 0.022];
  const [tx, , tz] = G.table;
  floor(kit, M.messFloor, inner - 0.01, x, G.z0, G.z1);
  floor(kit, M.messFloor, G.x0 - 0.002, inner + 0.01, door.z - door.wide / 2, door.z + door.wide / 2);
  innerWall(kit, M.messWall, inner, z0, z1, door, ceil, { metres: true });
  kit.add(BOX(x - inner - 0.12, 0.05, z1 - z0), M.messCeiling, (x + inner - 0.12) / 2, ceil + 0.022, (z0 + z1) / 2);

  for (const end of [z0, z1]) {
    kit.add(BOX(x - inner, ceil, 0.05), M.tanRim, (x + inner) / 2, ceil / 2, end);
    kit.add(BOX(x - inner - 0.15, ceil - 0.14, 0.036), M.messWall,
      (x + inner) / 2, ceil / 2, end + Math.sign(tz - end) * 0.02);
  }
  const bay = new THREE.Shape();
  bay.moveTo(z0 - z, 0).lineTo(z1 - z, 0).lineTo(z1 - z, eave).lineTo(z0 - z, eave).closePath();
  for (const [, py, pz] of G.portholes) bay.holes.push(new THREE.Path().absarc(pz - z, py, PORT.cut, 0, Math.PI * 2, true));
  kit.add(new THREE.ShapeGeometry(bay, 6), M.messWall, x, 0, z, -Math.PI / 2);
  const slope = Math.atan2(0.14, ceil - eave);
  kit.add(BOX(z1 - z0, Math.hypot(ceil - eave, 0.14) + 0.016, 0.06), M.tanRim, x - 0.07, (ceil + eave) / 2, (z0 + z1) / 2, -Math.PI / 2, slope);
  kit.add(BOX(0.047, 0.095, z1 - z0), M.messEdge, x - 0.037, 0.17, (z0 + z1) / 2);

  // The hull's two portholes over the table (39: the diners' window on the hull's side).
  const ports = portholes(zone, kit, G.portholes, x, { flange: M.messFrame, rim: M.tanRim, edge: M.windowGasket }, 'pe-galley-ports');
  const mint = '#A4EBCD';
  kit.add(cushion(1.34, 1.72, 0.051, 0.12, 0.014), M.messFrame, 1.84, ceil - 0.027, tz, 0, Math.PI / 2);
  kit.add(cushion(1.22, 1.59, 0.018, 0.103, 0.007), lit(mint), 1.84, ceil - 0.054, tz, 0, Math.PI / 2);
  kit.add(BOX(1.2, 0.012, 0.023), M.messFrame, 1.84, ceil - 0.064, tz + 0.14);

  // A low stores cabinet against the return carries provisions below the window line.
  const storageZ = z1 - 0.155;
  kit.add(cushion(0.66, 0.72, 0.26, 0.035, 0.018), M.messFrame, 2.26, 0.39, storageZ);
  kit.add(SOFT(0.7, 0.055, 0.29, 0.02), M.messEdge, 2.26, 0.77, storageZ);
  for (const cx of [2.1, 2.42]) {
    kit.add(cushion(0.267, 0.58, 0.022, 0.024, 0.009), M.tanRim, cx, 0.387, storageZ - 0.142);
    kit.add(SOFT(0.05, 0.15, 0.024, 0.01), M.handle, cx, 0.44, storageZ - 0.156);
    for (const y of [0.17, 0.21, 0.25]) kit.add(SOFT(0.16, 0.009, 0.013, 0.004, 1), M.windowGasket, cx, y, storageZ - 0.156);
  }

  const top = 0.74;
  kit.add(cushion(0.88, 1.1, 0.062, 0.084, 0.02), M.messTable, tx, top - 0.031, tz, 0, Math.PI / 2);
  kit.add(BOX(0.79, 0.033, 1.0), M.messEdge, tx, top - 0.066, tz);
  kit.add(CYL(0.08, 0.105, top - 0.08, 28), M.handle, tx, (top - 0.08) / 2, tz);
  kit.add(turned(eased([[0.225, 0], [0.225, 0.022], [0.19, 0.04], [0.08, 0.044]]), 36), M.messEdge, tx, 0.003, tz);
  const bx = x - 0.195;
  for (const bz of [tz - 0.49, tz + 0.49]) kit.add(SOFT(0.29, 0.28, 0.14, 0.024), M.messBench, bx, 0.14, bz);
  kit.add(cushion(1.32, 0.34, 0.1, 0.06, 0.025), M.messBench, bx, 0.318, tz, Math.PI / 2, Math.PI / 2);
  kit.add(cushion(1.28, 0.31, 0.042, 0.06, 0.014), M.messSeat, bx - 0.008, 0.378, tz, Math.PI / 2, Math.PI / 2);
  kit.add(cushion(1.31, 0.42, 0.082, 0.07, 0.02), M.messSeat, x - 0.06, 0.59, tz, -Math.PI / 2, -0.1);

  for (const [i, pz] of [tz - 0.28, tz + 0.26].entries()) {
    const px = tx + 0.14;
    kit.add(CYL(0.126, 0.102, 0.016, 36), M.messEdge, px, top + 0.01, pz);
    kit.add(new THREE.LatheGeometry([
      new THREE.Vector2(0, 0), new THREE.Vector2(0.091, 0), new THREE.Vector2(0.118, 0.014),
      new THREE.Vector2(0.126, 0.017), new THREE.Vector2(0.126, 0.021), new THREE.Vector2(0.09, 0.011),
      new THREE.Vector2(0, 0.011),
    ], 36), M.plate, px, top + 0.014, pz);
    for (let k = 0; k < 7; k += 1) {
      const a = (k / 7) * Math.PI * 2;
      const green = k % 2 ? M.greens : M.herbs;
      kit.add(new THREE.IcosahedronGeometry(0.043, 1).scale(1.0, 0.34, 0.6), green,
        px + Math.cos(a) * 0.059, top + 0.034 + 0.008 * hash(k + i), pz + Math.sin(a) * 0.059, a);
    }
    kit.add(new THREE.IcosahedronGeometry(0.06, 3).scale(1.13, 0.45, 0.73), i ? M.roast : M.red, px, top + 0.053, pz + 0.008, 0.35);
    const kz = pz - 0.145;
    kit.add(SOFT(0.143, 0.007, 0.011, 0.003, 1), M.steel, px - 0.021, top + 0.01, kz, -0.1);
    kit.add(SOFT(0.059, 0.009, 0.025, 0.004, 1), M.steel, px + 0.033, top + 0.01, kz - 0.007, -0.1);
    const fz = pz + 0.145;
    kit.add(SOFT(0.116, 0.009, 0.01, 0.004, 1), M.steel, px - 0.041, top + 0.011, fz, 0.1);
    kit.add(SOFT(0.022, 0.008, 0.028, 0.0035, 1), M.steel, px + 0.021, top + 0.011, fz - 0.008, 0.1);
    for (const dz of [-0.01, 0, 0.01]) kit.add(BOX(0.024, 0.006, 0.004), M.steel, px + 0.039, top + 0.016, fz - 0.011 + dz, 0.1);
  }
  for (const [gx, gz] of [[tx - 0.23, tz - 0.39], [tx - 0.17, tz + 0.02], [tx - 0.09, tz + 0.45]]) {
    kit.add(new THREE.CylinderGeometry(0.047, 0.035, 0.116, 28, 1, true), M.glass, gx, top + 0.061, gz);
    kit.add(CYL(0.041, 0.033, 0.07, 28), M.water, gx, top + 0.039, gz);
    kit.add(new THREE.TorusGeometry(0.046, 0.003, 6, 28).rotateX(Math.PI / 2), M.glassEdge, gx, top + 0.12, gz);
  }
  kit.done(zone);
  addLight(zone, '#DAFCE5', 1.22, 5.2, [1.72, ceil - 0.26, tz]);
  const doorway = slidingDoor(zone, M, { name: 'galley-door', x: G.x0, z: door.z, wide: door.wide, high: door.high, room: 1, run: 1, travel: 0.88, pad: -1, block: DOOR_BLOCKS.galley });
  return { doorway, ports };
}

///////////////
// The crew quarters
///////////////

// Two crossed sets of rope strands on a sagging cradle, with thick edging, spreaders and hooks.
function hammock(kit, M, x, y, z, sag) {
  const [length, wide] = REFIT.quarters.hammock;
  const spread = length * 0.38;
  const bed = (u, v) => {
    const bow = Math.sin(Math.PI * u);
    return [
      x + (v - 0.5) * wide * (0.91 + bow * 0.09),
      y - sag * bow * (1 - 0.3 * (2 * v - 1) ** 2),
      z + (2 * u - 1) * spread,
    ];
  };
  const cord = (a, b, segments, radius, material) => {
    const points = Array.from({ length: segments + 1 }, (_, i) => {
      const t = i / segments;
      return new THREE.Vector3(...bed(THREE.MathUtils.lerp(a[0], b[0], t), THREE.MathUtils.lerp(a[1], b[1], t)));
    });
    kit.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, radius > 0.01 ? 8 : 5, false), material);
  };
  for (const flip of [0, 1]) {
    for (let i = -2; i < 12; i += 1) {
      const start = Math.max(0, -i / 3);
      const end = Math.min(1, (12 - i) / 3);
      const a = [(i + 3 * start) / 12, Math.abs(flip - start)];
      const b = [(i + 3 * end) / 12, Math.abs(flip - end)];
      cord(a, b, Math.ceil((end - start) * 5), 0.006, M.netCord[flip]);
    }
  }
  for (const v of [0, 1]) cord([0, v], [1, v], 26, 0.016, M.cord);

  for (const s of [-1, 1]) {
    const bz = z + s * spread;
    const end = z + s * length / 2;
    const hookZ = z + s * (length / 2 + 0.126);
    const hookY = y + 0.142;
    kit.add(CYL(0.024, 0.024, wide * 0.94 + 0.067, 18), M.spreader, x, y, bz, 0, 0, Math.PI / 2);
    kit.add(SOFT(0.105, 0.104, 0.028, 0.01, 1), M.hook, x, hookY, hookZ);
    kit.add(new THREE.TorusGeometry(0.026, 0.009, 6, 16), M.spreader, x, hookY, hookZ - s * 0.024);
    for (const v of [0, 0.5, 1]) {
      const at = bed(s < 0 ? 0 : 1, v);
      rod(kit, at, [x, hookY, end + s * 0.089], 0.0075, M.cord, 8);
      kit.add(BOX(0.021, 0.049, 0.047), M.netCord[1], at[0], y, bz);
    }
    for (const dx of [-0.027, 0.027]) kit.add(dome(0.009), M.ladderEdge, x + dx, hookY + 0.033, hookZ - s * 0.018, s > 0 ? Math.PI : 0);
  }
}

function quarters(zone, M) {
  const kit = batch();
  const inner = Q.x1 - WALL;
  const ceil = 2.25;
  const shellOf = { side: -1, z0: Q.z0, z1: Q.z1, vert: 2.75, ceil };
  const door = { z: Q.door[2], wide: 0.8, high: 2.1 };
  const [az, fz] = [Q.z0 + 0.022, Q.z1 - 0.022];
  floor(kit, M.bunkFloor, -shellOf.vert - 0.02, inner + 0.01, Q.z0, Q.z1);
  floor(kit, M.bunkFloor, inner - 0.01, Q.x1 + 0.002, door.z - door.wide / 2, door.z + door.wide / 2);
  kit.add(shell({ ...shellOf, nz: 8, ny: 6 }), M.bunkWall);
  for (const z of [az, fz]) kit.add(endWall({ ...shellOf, inner, z }), M.bunkWall);
  innerWall(kit, M.bunkWall, inner, Q.z0, Q.z1, door, ceil, { metres: true });

  for (const z of [az + 0.027, fz - 0.027]) {
    kit.add(BOX(1.62, 0.073, 0.046), M.bunkRib, -1.91, 0.056, z);
    for (const x of [-1.64, -2.53]) {
      kit.add(BOX(0.054, ceil - 0.08, 0.046), M.bunkRib, x, (ceil + 0.08) / 2, z);
      for (let i = 0; i < 7; i += 1) kit.add(dome(0.01), M.bunkBolt, x, 0.2 + 0.28 * i, z + Math.sign(door.z - z) * 0.026, z === az + 0.027 ? 0 : Math.PI);
    }
    for (let i = 0; i < 7; i += 1) kit.add(dome(0.01), M.bunkBolt, -1.2 - 0.22 * i, 0.057, z + Math.sign(door.z - z) * 0.026, z === az + 0.027 ? 0 : Math.PI);
  }

  const [ladderHigh, spacing] = REFIT.quarters.ladder;
  const [lx, lz] = [-1.35, Q.z0 + 0.255];
  const shaft = { x0: lx - 0.26, x1: lx + 0.245, z0: az + 0.035, z1: lz + 0.24, depth: 0.26 };
  const roof = (x0, x1, z0, z1) => {
    kit.add(BOX(x1 - x0, 0.035, z1 - z0), M.bunkCeiling, (x0 + x1) / 2, ceil + 0.015, (z0 + z1) / 2);
  };
  const roofX = -Math.min(wallX(az, ceil, shellOf.vert), wallX(fz, ceil, shellOf.vert));
  roof(roofX - 0.045, shaft.x0, az, fz);
  roof(shaft.x1, inner + 0.022, az, fz);
  roof(shaft.x0, shaft.x1, az, shaft.z0);
  roof(shaft.x0, shaft.x1, shaft.z1, fz);
  kit.add(BOX(shaft.x1 - shaft.x0, 0.038, shaft.z1 - shaft.z0), M.hatchDark, lx, ceil + shaft.depth, (shaft.z0 + shaft.z1) / 2);
  for (const x of [shaft.x0, shaft.x1]) {
    kit.add(BOX(0.038, shaft.depth, shaft.z1 - shaft.z0), M.hatchDark, x, ceil + shaft.depth / 2, (shaft.z0 + shaft.z1) / 2);
    kit.add(BOX(0.061, 0.043, shaft.z1 - shaft.z0 + 0.075), M.bunkRib, x, ceil - 0.01, (shaft.z0 + shaft.z1) / 2);
  }
  for (const z of [shaft.z0, shaft.z1]) {
    kit.add(BOX(shaft.x1 - shaft.x0, shaft.depth, 0.034), M.hatchDark, lx, ceil + shaft.depth / 2, z);
    kit.add(BOX(shaft.x1 - shaft.x0, 0.043, 0.059), M.bunkRib, lx, ceil - 0.01, z);
  }
  kit.add(BOX(0.31, 0.023, 0.019), lit('#6C8A79'), lx, ceil + 0.16, shaft.z0 + 0.021);

  for (const s of [-1, 1]) {
    const x = lx + s * 0.192;
    const rail = ladderHigh + 0.22;
    kit.add(CYL(0.024, 0.024, rail, 18), M.ladder, x, 0.113 + rail / 2, lz);
    kit.add(new THREE.TorusGeometry(0.044, 0.024, 12, 10, Math.PI * 0.55), M.ladder, x, 0.115, lz - 0.044, Math.PI / 2);
    for (const y of [0.13, 0.98, 1.94]) {
      kit.add(SOFT(0.072, 0.07, 0.023, 0.009, 1), M.bunkBolt, x, y, az + 0.021);
      rod(kit, [x, y, az + 0.03], [x, y, lz], 0.017, M.ladder, 14);
    }
  }
  for (let i = 0; i < 8; i += 1) {
    kit.add(CYL(0.018, 0.018, 0.38, 14), M.ladder, lx, 0.275 + spacing * i, lz, 0, 0, Math.PI / 2);
    kit.add(SOFT(0.303, 0.01, 0.016, 0.0045, 1), M.ladderEdge, lx, 0.287 + spacing * i, lz + 0.008);
  }

  hammock(kit, M, -2.225, 0.72, -4.125, REFIT.quarters.hammock[2]);
  hammock(kit, M, -2.225, 1.96, -4.125, REFIT.quarters.hammock[2] * 0.91);
  kit.add(SOFT(0.37, 0.61, 0.025, 0.01), M.bunkBolt, -1.86, 1.77, az + 0.017);
  kit.add(new THREE.PlaneGeometry(0.343, 0.57), M.poster, -1.86, 1.77, az + 0.031);
  kit.add(new THREE.PlaneGeometry(0.49, 0.19), M.pennant, -1.981, 1.18, az + 0.025);

  // Green-edged writing desk with two drawers and a small work lamp.
  const desk = { x: inner - 0.192, z: fz - 0.26, wide: 0.36, deep: 0.43 };
  kit.add(SOFT(desk.wide, 0.69, desk.deep, 0.022), M.desk, desk.x, 0.348, desk.z);
  kit.add(cushion(desk.wide + 0.05, desk.deep + 0.055, 0.048, 0.024, 0.012), M.deskTop, desk.x, 0.715, desk.z, 0, Math.PI / 2);
  for (const y of [0.32, 0.534]) {
    kit.add(cushion(0.355, 0.176, 0.024, 0.02, 0.009), M.drawer, desk.x - 0.183, y, desk.z, -Math.PI / 2);
    kit.add(SOFT(0.032, 0.018, 0.12, 0.008), M.ladderEdge, desk.x - 0.198, y + 0.032, desk.z);
  }
  kit.add(SOFT(0.15, 0.026, 0.105, 0.007), M.red, desk.x, 0.756, desk.z - 0.08, 0.22);
  kit.add(BOX(0.136, 0.012, 0.085), M.plate, desk.x, 0.759, desk.z - 0.08, 0.22);
  kit.add(CYL(0.034, 0.05, 0.025, 24), M.ladder, desk.x + 0.06, 0.751, desk.z + 0.11);
  rod(kit, [desk.x + 0.06, 0.762, desk.z + 0.11], [desk.x - 0.043, 0.985, desk.z + 0.086], 0.007, M.ladderEdge, 10);
  kit.add(CYL(0.034, 0.066, 0.064, 28), M.shade, desk.x - 0.045, 0.988, desk.z + 0.085, 0, 0, -0.25);

  // The dropped shirt has a collar and distinct folded sleeves.
  const shirt = [ [-0.16, -0.08], [-0.117, -0.18], [-0.046, -0.14], [-0.009, -0.155], [0.078, -0.117],
    [0.128, -0.142], [0.17, -0.058], [0.104, -0.022], [0.102, 0.102], [-0.079, 0.112], [-0.1, -0.031] ];
  const cloth = new THREE.Shape(eased([...shirt, shirt[0]]).slice(0, -1).map(([x, z]) => new THREE.Vector2(x, z)));
  const garment = new THREE.ExtrudeGeometry(cloth, { depth: 0.015, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 4 });
  kit.add(smoothed(garment, 0.9), M.shirt, -1.8, 0.015, -3.79, 0.31, -Math.PI / 2);
  kit.add(new THREE.TorusGeometry(0.033, 0.007, 8, 24), M.shirtHem, -1.791, 0.038, -3.676, 0, Math.PI / 2);
  kit.bar([-1.846, 0.038, -3.807], [-1.772, 0.032, -3.855], 0.011, 0.009, M.shirtHem);

  kit.add(SOFT(0.48, 0.035, 0.15, 0.015), M.bunkRib, -1.88, ceil - 0.03, -4.15);
  kit.add(SOFT(0.4, 0.02, 0.097, 0.009), M.bunkDiffuser, -1.88, ceil - 0.056, -4.15);
  kit.done(zone);
  addLight(zone, '#B4C8F1', 0.65, 4.5, [-1.57, ceil - 0.26, -3.67]);
  const doorway = slidingDoor(zone, M, { name: 'quarters-door', x: Q.x1, z: door.z, wide: door.wide, high: door.high, room: -1, run: -1, travel: 0.66, pad: 1, block: DOOR_BLOCKS.quarters });
  return { doorway };
}

///////////////
// The supply closet
///////////////

// The closet's hinged door: an olive leaf hung on its after edge, swinging in against the after
// wall (33). Its frame and keypads are a sliding door's.
function closetDoor(zone, M, door) {
  const holder = frame(zone, M, { x: K.x0, z: door.z, wide: door.wide, high: door.high, room: 1, pad: 1 });
  const hinge = new THREE.Group();
  hinge.name = 'closet-door';
  hinge.position.set(K.x0 + WALL + 0.032, 0, door.z - door.wide / 2);
  zone.add(hinge);
  const leaf = leafMesh(M, door.wide + 0.01, door.high + 0.03, 1);
  leaf.position.z = (door.wide + 0.01) / 2;
  hinge.add(leaf);
  return { hinge, holder };
}

function closet(zone, M) {
  const kit = batch();
  const inner = K.x0 + WALL;
  const door = { z: K.door[2], wide: 0.8, high: 2.1 };
  const back = K.x1;
  const [z0, z1] = [K.z0 - 0.015, K.z1 + 0.01];
  const ceil = 2.22;
  floor(kit, M.storeFloor, inner - 0.01, back + 0.01, z0, z1);
  floor(kit, M.storeFloor, K.x0 - 0.002, inner + 0.01, door.z - door.wide / 2, door.z + door.wide / 2);
  kit.add(BOX(back - inner + 0.02, 0.04, z1 - z0), M.storeWall, (inner + back) / 2, ceil + 0.017, door.z);
  kit.add(sideWall(back, z0, z1, 0, ceil, { metres: true }), M.storeWall);
  for (const z of [z0, z1]) kit.add(BOX(back - inner + 0.02, ceil, 0.045), M.storeWall, (inner + back) / 2, ceil / 2, z);
  innerWall(kit, M.storeWall, inner, z0, z1, door, ceil, { metres: true });

  const sx = back - 0.17;
  const front = 1.971;
  const shelves = [0.24, 0.7, 1.17, 1.85];
  kit.add(BOX(0.046, 1.91, 1.015), M.shelfBack, back - 0.036, 1.1, door.z);
  for (const z of [z0 + 0.048, z1 - 0.048]) {
    kit.add(BOX(0.322, 1.9, 0.036), M.shelf, sx, 1.095, z);
    kit.add(SOFT(0.021, 1.89, 0.047, 0.009, 1), M.shelfLip, front, 1.092, z);
  }
  for (const y of shelves) {
    kit.add(BOX(0.31, 0.039, 1.025), M.shelf, sx, y - 0.02, door.z);
    kit.add(SOFT(0.022, 0.036, 1.047, 0.01, 1), M.shelfLip, front, y - 0.019, door.z);
  }
  for (const y of [0.53, 1.04, 1.57, 1.98]) {
    kit.add(BOX(0.61, 0.029, 0.19), M.shelf, 1.681, y - 0.015, z0 + 0.105);
    kit.add(SOFT(0.64, 0.029, 0.02, 0.009, 1), M.shelfLip, 1.681, y - 0.016, z0 + 0.205);
  }

  const bottle = (x, y, z, w, h, kind, mat, facing) => {
    const profiles = {
      spray: [[0, 0], [0.9, 0], [1, 0.14], [0.9, 0.68], [0.48, 0.84], [0.35, 1]],
      flask: [[0, 0], [0.68, 0], [0.92, 0.10], [1, 0.58], [0.85, 0.78], [0.36, 1]],
      can: [[0, 0], [0.94, 0], [1, 0.06], [1, 0.79], [0.88, 0.91], [0.51, 1]],
      tall: [[0, 0], [0.84, 0], [1, 0.14], [1, 0.76], [0.58, 0.9], [0.48, 1]],
    };
    const yaw = facing === 'fore' ? 0 : -Math.PI / 2;
    const thickness = kind === 'spray' || kind === 'flask' ? 0.66 : 1;
    kit.add(turned(eased(profiles[kind]).map(([r, v]) => [w * r, h * v]), 14).scale(1, 1, thickness), mat, x, y, z, yaw);
    const cap = kind === 'spray' ? M.white : kind === 'can' ? M.shelfLip : M.cap;
    kit.add(CYL(w * 0.39, w * 0.45, 0.037, 12), cap, x, y + h + 0.012, z);
    if (kind === 'spray') {
      const nx = Math.sin(yaw);
      const nz = Math.cos(yaw);
      kit.add(SOFT(w * 1.02, 0.041, w * 1.61, 0.014, 1), M.white, x + nx * 0.021, y + h + 0.042, z + nz * 0.021, yaw);
      kit.add(BOX(w * 0.27, 0.044, w * 0.22), M.cap, x + nx * 0.042, y + h + 0.018, z + nz * 0.042, yaw, 0.2);
    }
    const label = kind === 'can' ? M.canLabel : kind === 'spray' ? M.sprayLabel : M.label;
    const [round, half] = [w + 0.0015, 0.63];       // wrapped round the front, not a card before it
    kit.add(new THREE.CylinderGeometry(round, round, h * (kind === 'can' ? 0.55 : 0.42), 6, 1, true, -half, half * 2).scale(1, 1, thickness), label,
      x, y + h * 0.44, z, yaw);
  };

  // Tissues and staggered rolls share the tall compartment at eye height.
  for (const [i, z] of [z0 + 0.17, z0 + 0.37].entries()) {
    for (let j = 0; j < 2; j += 1) {
      const y = shelves[2] + j * 0.137 + 0.068;
      kit.add(SOFT(0.18, 0.132, 0.164, 0.014), i === 0 ? M.tissue : M.tissueAlt, sx - 0.01 + j * 0.015, y, z + j * 0.014, j * 0.18);
      kit.add(new THREE.PlaneGeometry(0.083, 0.044), M.tissueLabel, sx - 0.103 + j * 0.008, y, z + j * 0.014, -Math.PI / 2);
      if (j === 1) {
        kit.add(SOFT(0.095, 0.012, 0.035, 0.005, 1), M.shelfBack, sx, y + 0.064, z + 0.01);
        kit.add(cushion(0.071, 0.044, 0.011, 0.02, 0.005), M.white, sx, y + 0.084, z + 0.01, 0.28, 0.33);
      }
    }
  }
  const roll = (x, y, z, h, r, tilt = 0) => {
    const points = [[r - 0.006, 0], [r, 0.007], [r, h - 0.012], [r - 0.004, h - 0.003], [r - 0.012, h], [0.03, h], [0.026, h - 0.027]];
    kit.add(turned(points, 24), M.roll, x, y, z, 0, 0, tilt);
    kit.add(new THREE.CircleGeometry(0.027, 20).rotateX(-Math.PI / 2).translate(0, h - 0.028, 0), M.core, x, y, z, 0, 0, tilt);
  };
  for (const [i, z] of [z1 - 0.14, z1 - 0.288, z1 - 0.43].entries()) {
    for (let j = 0; j < (i === 2 ? 2 : 3); j += 1) {
      roll(sx + (i === 2 ? 0.055 : 0.015 * (j - 1)), shelves[2] + j * 0.149, z + j * 0.012, 0.149, 0.073, (j - 1) * 0.045);
    }
  }
  const towels = (x, y, z, n, yaw = 0) => {
    for (let i = 0; i < n; i += 1) {
      const w = 0.108 + 0.009 * hash(i + 3);
      const d = 0.09;
      const fold = SOFT(w * 2, d * 2, 0.034, 0.0165, 1);
      kit.add(fold, i % 3 ? M.towel : M.towelEdge, x + 0.018 * (hash(i + 5) - 0.5), y + 0.017 + i * 0.034, z + 0.02 * (hash(i) - 0.5), yaw + 0.05 * i, -Math.PI / 2);
    }
  };
  towels(sx, shelves[1], z0 + 0.22, 5, Math.PI / 2);
  towels(sx, shelves[3], z1 - 0.27, 4, Math.PI / 2);
  towels(1.64, 1.98, z0 + 0.112, 4);
  for (const [i, z] of [z1 - 0.133, z1 - 0.275, z1 - 0.413].entries()) {
    bottle(sx + 0.014 * (i % 2), shelves[1], z, 0.047 + 0.003 * i, 0.174 + 0.022 * (i % 2), 'can', M.can, 'side');
  }
  for (const [z, r, h, kind, mat] of [
    [z0 + 0.12, 0.065, 0.244, 'flask', M.bPink],
    [z0 + 0.295, 0.054, 0.26, 'spray', M.bTeal],
    [z0 + 0.46, 0.06, 0.192, 'tall', M.bYellow],
    [z1 - 0.13, 0.066, 0.222, 'flask', M.bGreen],
  ]) bottle(sx, shelves[0], z, r, h, kind, mat, 'side');
  for (const [y, x, r, h, kind, mat] of [
    [1.57, 1.49, 0.045, 0.23, 'tall', M.bGreen],
    [1.57, 1.61, 0.055, 0.25, 'flask', M.bYellow],
    [1.57, 1.755, 0.059, 0.245, 'spray', M.bTeal],
    [1.57, 1.884, 0.047, 0.212, 'flask', M.bBlue],
    [1.04, 1.52, 0.057, 0.216, 'spray', M.bPink],
    [1.04, 1.665, 0.055, 0.195, 'flask', M.bGreen],
    [1.04, 1.828, 0.057, 0.227, 'can', M.can],
  ]) bottle(x, y, z0 + 0.12, r, h, kind, mat, 'fore');

  crate(kit, [1.81, 0, z0 + 0.19], [0.27, 0.29, 0.3], M.storeBox, M.batten, 1);
  kit.add(SOFT(0.021, 0.13, 0.06, 0.009), M.towel, 1.665, 0.182, z0 + 0.19, 0, -0.2);
  const broom = [1.85, 0.095, z1 - 0.133];
  rod(kit, broom, [1.94, 1.56, z1 - 0.051], 0.0125, M.mopStick, 14);
  kit.add(CYL(0.038, 0.054, 0.041, 20), M.shelfLip, broom[0], 0.11, broom[2]);
  for (let i = 0; i < 8; i += 1) {
    const a = i * Math.PI / 4;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    rod(kit, [broom[0] + 0.026 * dx, 0.1, broom[2] + 0.027 * dz],
      [broom[0] + 0.084 * dx, 0.021, broom[2] + 0.064 * dz], 0.0105, i % 2 ? M.mop : M.towelEdge);
  }
  const [bx, bz] = [2.04, z1 - 0.255];
  kit.add(new THREE.CylinderGeometry(0.126, 0.103, 0.221, 32, 1, true), M.bucket, bx, 0.118, bz);
  kit.add(CYL(0.104, 0.104, 0.012, 32), M.shelfBack, bx, 0.033, bz);
  kit.add(new THREE.TorusGeometry(0.126, 0.009, 6, 28).rotateX(Math.PI / 2), M.shelfLip, bx, 0.226, bz);
  kit.add(new THREE.TorusGeometry(0.124, 0.006, 6, 18, Math.PI), M.steel, bx, 0.181, bz, Math.PI / 2, 0, -0.63);
  kit.add(CYL(0.035, 0.035, 0.044, 20), M.cap, BULB.at[0], BULB.at[1] + 0.055, BULB.at[2]);
  rod(kit, [BULB.at[0], BULB.at[1] + 0.074, BULB.at[2]], [BULB.at[0], ceil, BULB.at[2]], 0.0065, M.cap, 8);
  kit.done(zone);

  const hung = closetDoor(zone, M, door);
  const bulb = ball(zone, 0.043, basic('#5A5650'), BULB.at[0], BULB.at[1], BULB.at[2], 20, 14, false);
  const halo = glow(zone, BULB.color, 0.4, BULB.at[0], BULB.at[1], BULB.at[2], 0);
  const light = addLight(zone, BULB.color, 0, BULB.reach, [BULB.at[0], BULB.at[1] - 0.08, BULB.at[2]]);
  return { door: hung.hinge, frame: hung.holder, bulb, halo, light };
}

///////////////
// Building
///////////////

// A canvas texture with the same emissive floor as the solid fittings.
function printed(w, h, draw, { floor = 0.3, clear = false } = {}) {
  const map = canvasTex(w, h, draw);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  const material = cel('#FFFFFF', { floor, side: THREE.DoubleSide });
  material.map = map;
  material.emissiveMap = map;
  if (clear) {
    map.generateMipmaps = false;
    map.minFilter = THREE.LinearFilter;
    material.alphaTest = 0.5;
    material.transparent = false;
  }
  return material;
}

function materials() {
  const sided = (color, floor = 0.26) => cel(color, { floor, side: THREE.DoubleSide });
  const room = (color, seam) => printed(128, 128, plates(color, seam), { floor: 0.3 });
  const soft = (color) => cel(color, { floor: 0.24 });
  const bunkWall = sided('#FFFFFF', 0.18);
  bunkWall.map = rivets('#374454', 48);
  bunkWall.emissiveMap = bunkWall.map;
  return {
    gameFloor: room('#888B85', '#747872'),
    gameCeiling: sided('#4C6477'),
    strut: soft('#657D93'),
    panelGasket: soft('#142F40'),
    bluePanel: soft('#285B7D'),
    upperBlue: soft('#244E6B'),
    blueBase: soft('#4E7589'),
    baseEdge: soft('#527B89'),
    pillar: soft('#3A575F'),
    recessBack: soft('#203832'),
    recessWall: soft('#2E443F'),
    recessDeck: soft('#37292E'),
    redLamp: soft('#AB394B'),
    blueDiffuser: lit('#AAC8DB'),
    rug: soft('#656765'),
    bench: soft('#3C515A'),
    benchBase: soft('#283A43'),
    benchCap: soft('#576E76'),
    table: soft('#324750'),
    boardEdge: soft('#243C28'),
    die: soft('#F2EEE0'),
    pips: soft('#2C3140'),
    cards: soft('#DA8CB6'),
    cardPage: soft('#F2B7CF'),
    crate: soft('#96795D'),
    batten: soft('#715D4E'),
    o2: soft('#849496'),
    o2Label: printed(256, 140, plate('OXYGEN\nSUPPLY', '#D3B44E', '#272927', '#34352B'), { floor: 0.35 }),
    switches: printed(64, 128, switches, { floor: 0.42 }),
    camera: soft('#526575'),
    lens: soft('#9B4651'),
    pipe: soft('#708391'),
    messWall: room('#858469', '#70725D'),
    messCeiling: sided('#86846A'),
    messFloor: room('#9C9D86', '#858772'),
    messFrame: soft('#565C49'),
    tanRim: soft('#ADA389'),
    windowGasket: soft('#384941'),
    handle: soft('#59694F'),
    messTable: soft('#8CBD90'),
    messEdge: soft('#658F73'),
    messBench: soft('#536C53'),
    messSeat: soft('#729278'),
    plate: soft('#E4E8D9'),
    greens: soft('#5E9D49'),
    herbs: soft('#397340'),
    red: soft('#9F4946'),
    roast: soft('#684334'),
    steel: soft('#A8B6B5'),
    glass: basic('#83D8D0', { opacity: 0.3 }),
    glassEdge: soft('#92D5C5'),
    water: soft('#58B9AA'),
    bunkWall,
    bunkFloor: room('#353A42', '#292E35'),
    bunkCeiling: soft('#354352'),
    bunkRib: soft('#485A65'),
    bunkBolt: soft('#657482'),
    netCord: [soft('#887253'), soft('#786248')],
    spreader: soft('#877455'),
    cord: soft('#997F52'),
    hook: soft('#53616A'),
    ladder: soft('#425960'),
    ladderEdge: soft('#75888D'),
    hatchDark: soft('#27353E'),
    bunkDiffuser: soft('#758FAE'),
    poster: printed(128, 208, poster, { floor: 0.27 }),
    pennant: printed(256, 100, pennant, { floor: 0.31, clear: true }),
    desk: soft('#343E58'),
    drawer: soft('#404F6A'),
    deskTop: soft('#4D7659'),
    shade: soft('#A09564'),
    shirt: soft('#8C3E50'),
    shirtHem: soft('#B05C6C'),
    storeWall: room('#394553', '#303B48'),
    storeFloor: room('#3E454C', '#323940'),
    shelf: soft('#465462'),
    shelfLip: soft('#63707D'),
    shelfBack: soft('#313D49'),
    bGreen: soft('#507D67'),
    bYellow: soft('#A99559'),
    bBlue: soft('#556F99'),
    bPink: soft('#976576'),
    bTeal: soft('#4D8591'),
    label: printed(64, 40, oval('#AEAD94', '#77464F'), { floor: 0.3 }),
    sprayLabel: printed(48, 64, oval('#AAC1BF', '#698F96'), { floor: 0.3 }),
    canLabel: printed(64, 64, oval('#996F61', '#663F4C'), { floor: 0.3 }),
    cap: soft('#46515E'),
    white: soft('#C3C9CA'),
    can: soft('#886254'),
    tissue: soft('#4C797A'),
    tissueAlt: soft('#576B7D'),
    tissueLabel: printed(64, 40, oval('#587F84', '#B1BFC3'), { floor: 0.31 }),
    towel: soft('#A2AAB7'),
    towelEdge: soft('#8796A5'),
    roll: soft('#B0B5C3'),
    core: sided('#726755'),
    mopStick: soft('#9A7A53'),
    mop: soft('#B5A993'),
    bucket: sided('#536F8D'),
    storeBox: soft('#82735E'),
    olive: soft(SOURCE.olive),
    oliveDeep: soft(SOURCE.oliveDeep),
    leaf: soft('#535745'),
    leafInset: soft('#454C42'),
    pull: soft('#778279'),
    keypad: printed(64, 104, keypad, { floor: 0.42 }),
    key: cel(SOURCE.keypad, { floor: 0.42 }),
    keyLamp: cel('#7CF08A', { floor: 0.42 }),
    switchLamp: cel('#7CF0B0', { floor: 0.42 }),
  };
}

export function build({ zones }) {
  const M = materials();
  const game = gameRoom(zones.lounge, M);
  const mess = galley(zones.galley, M);
  const bunk = quarters(zones.quarters, M);
  const den = closet(zones.closet, M);
  tune(game.game, 0);
  return {
    tv: game.game,
    seat: game.seat,
    doors: [game.doorway, mess.doorway, bunk.doorway],
    zones,
    rooms: null,
    closet: { door: den.door, frame: den.frame, bulb: den.bulb, halo: den.halo, light: den.light, block: DOOR_BLOCKS.closet, ajar: 0, from: 0, count: 0 },
    started: false,
    last: null,
  };
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'lounge-tv',
    part: 'lounge-game',
    kind: 'button',
    label: 'Board game: deal a game',
    tip: (own) => {
      const on = own?.tv?.channel ?? 0;
      return on === 0 ? 'Board game: deal a game' : on === 1 ? `Board game: ${CHANNELS[1].toLowerCase()}. Play the last lap` : `Board game: ${CHANNELS[2].toLowerCase()}. Pack it away`;
    },
    seconds: 0.5,
    // A click steps the game on: dealt, the last lap, packed away; the die tumbles with it.
    move: (p, own, state) => {
      const game = own?.tv;
      if (!game) return;
      const channel = (state?.count ?? 0) % CHANNELS.length;
      if (channel !== game.channel) {
        game.channel = channel;
        tune(game, game.drawn < 0 ? 0 : game.drawn);
        if (!channel) rest(game);
      }
      const roll = ((state?.count ?? 0) - 1 + smooth(p)) * Math.PI;
      game.die.rotation.set(roll, roll * 0.5, 0);
      game.die.position.y = 0.02 + 0.1 * Math.sin(Math.PI * p);
    },
  },
  {
    id: 'lounge-couch',
    part: 'lounge-couch',
    kind: 'seat',
    act: 'sit',
    label: 'Bench: sit at the game',
    seat: { eye: L.couch.eye, look: [BOARD.at[0], BOARD.at[1], BOARD.at[2] + 0.1], stand: L.couch.stand },
  },
  {
    id: 'closet-door',
    part: 'closet-door',
    kind: 'button',
    label: 'Supply closet: open the door',
    tip: (own) => ((own?.closet?.ajar ?? 0) > 0.5 ? 'Supply closet: shut the door' : 'Supply closet: open the door'),
    seconds: 0.9,
    // It swings from wherever it is toward open or shut.
    move: (p, own, state) => {
      const door = own?.closet;
      if (!door) return;
      if (door.count !== state?.count) {
        door.count = state?.count;
        door.from = door.ajar;
      }
      door.ajar = door.from + ((state?.on ? 1 : 0) - door.from) * smooth(p);
      hang(door);
    },
  },
];

// The closet's door at how far it is open, its block, and the bulb, lit as it opens.
function hang(door) {
  door.door.rotation.y = SWING * door.ajar;
  door.block.low = door.ajar > 0.5 ? Infinity : -Infinity;
  const on = Math.min(1, door.ajar * 3);
  door.light.intensity = BULB.power * on;
  door.halo.material.opacity = 0.7 * on;
  door.bulb.material.color.set(on > 0.05 ? '#FFF0C4' : '#5A5650');
}

// The pieces back on their squares, the game packed away.
function rest(game) {
  for (const [i, p] of game.pieces.entries()) {
    const [x, z] = square(p.home);
    p.piece.position.set(x, 0.007, z);
    p.piece.rotation.y = Math.PI / 2 + i * 0.3;
    p.at = p.home;
  }
}

///////////////
// Every frame
///////////////

// The sliding doors open while the owner comes up to one facing it, or stands in its doorway while
// it is open, and shut otherwise; a block stops the feet until its door is more than half open
// (enterprise/quarters.js).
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
    const k = smooth(door.ajar);
    // The trailing edge must pass the whole walkable sill before a stride can enter.
    door.block.low = door.leaves.every(({ travel }) => k * travel >= door.clear) ? Infinity : -Infinity;
    for (const { leaf, k: run, base, travel } of door.leaves) leaf.position.z = base + run * travel * k;
  }
}

// The game's glow on the room while it is on: the board's green-white, flickering with the light
// running along the path; gold, pulsing, on the last lap.
const GREEN = new THREE.Color('#C8F8A0');
const GOLD = new THREE.Color('#FFD84A');
function shine(game, t) {
  if (!game.channel) {
    game.light.intensity = 0;
    game.material.emissive.setScalar(0.55);
    return;
  }
  const flicker = game.channel === 1 ? 0.85 + 0.15 * hash(Math.floor(t * 9)) : 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(t * 9));
  game.light.color.copy(game.channel === 1 ? GREEN : GOLD);
  game.light.intensity = GLOWING.power * flicker;
  game.material.emissive.setScalar(0.9);
}

// The pieces in play: each hops a square at a time round the path at its own pace; on the last
// lap they gather at the finish and turn on the spot.
function play(game, t) {
  if (!game.channel) return;
  game.pieces.forEach((p, i) => {
    if (game.channel === 2) {
      const [x, z] = square(STEPS - 2 + (i % 2));
      p.piece.position.set(x + (i - 1) * 0.03, 0.007 + 0.015 * Math.abs(Math.sin(t * 6 + i)), z);
      p.piece.rotation.y = t * 2 + i;
      return;
    }
    const pace = 1.1 + 0.35 * i;
    const go = t * pace + i * 0.37;
    const step = Math.floor(go);
    const f = go - step;
    const [ax, az] = square(p.home + step);
    const [bx, bz] = square(p.home + step + 1);
    const e = smooth(Math.min(1, f * 2.5));
    p.piece.position.set(ax + (bx - ax) * e, 0.007 + 0.03 * Math.sin(Math.PI * Math.min(1, f * 2.5)), az + (bz - az) * e);
  });
}

// The rooms and the boxes they stand in, for telling whether the owner is in one.
const BOUNDS = {
  lounge: [L.x0, 3.5, L.z0, L.z1],
  galley: [G.x0, 3.5, G.z0, G.z1],
  quarters: [-3.2, Q.x1, Q.z0, Q.z1],
  closet: [K.x0, K.x1, K.z0, K.z1],
};
const inRoom = (feet, id) => {
  const [x0, x1, z0, z1] = BOUNDS[id];
  return !!feet && Math.abs(feet.y ?? 0) < 1.4 && feet.x > x0 && feet.x < x1 && feet.z > z0 && feet.z < z1;
};

// What of each room lies behind its door: every part but the door itself and the lamps (which the
// cabin pools and lights by itself). A room hides these while its door is shut and the owner is
// outside it, so that from the hall or the passage a shut door costs no more than its frame and
// leaf.
function behind(zone, keep) {
  return zone.children.filter((child) => !keep.includes(child) && !child.isPointLight);
}

export function idle(t, own, drive = {}) {
  if (!own?.tv) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  // Aboard, the closet's door is shut until it is worked.
  if (!own.started) {
    own.started = true;
    hang(own.closet);
  }
  slide(own.doors, drive.feet, dt);
  if (!own.rooms) {
    const [game, mess, bunk] = own.doors;
    const keep = (door) => [door.frame, ...door.leaves.map(({ leaf }) => leaf)];
    own.rooms = [
      { id: 'lounge', door: game, parts: behind(own.zones.lounge, keep(game)) },
      { id: 'galley', door: mess, parts: behind(own.zones.galley, keep(mess)) },
      { id: 'quarters', door: bunk, parts: behind(own.zones.quarters, keep(bunk)) },
      { id: 'closet', door: own.closet, parts: behind(own.zones.closet, [own.closet.frame, own.closet.door]) },
    ];
  }
  // A room is drawn only while it can be seen: from inside it, or through its door while the door
  // is open. Until the owner is placed on the plan it is all drawn.
  for (const room of own.rooms) {
    const seen = !drive.zone || drive.zone === room.id || room.door.ajar > 0 || inRoom(drive.feet, room.id);
    for (const part of room.parts) part.visible = seen;
  }
  // The board is drawn only while a game is on and it was seen in the last picture, ten times a
  // second at most.
  const game = own.tv;
  if (game.channel && game.shown && t - game.drawn >= REDRAW) tune(game, t);
  game.shown = false;
  shine(game, t);
  play(game, t);
}
