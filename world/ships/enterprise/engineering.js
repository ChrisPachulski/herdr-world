// Engineering, in the engineering hull (plan.js, LAYOUT.engineering), as the engine room set of
// the series had it. The owner steps out of the turbolift on the forward wall and looks aft down
// the room to the engine: a railing, and behind it a grille that runs back a long way into the
// hull, light pulsing up it toward the room. It is a short room: the chamber behind the grille
// is seven metres deep, built smaller and closer as it goes back, as the set built it, so from
// the railing it looks ten times as deep. Down the port side, the bank of consoles; on the
// starboard side, the chief engineer's station with its intermix lever and the board above it
// that says what the engines are doing, and forward of it a gallery up on the wall, reached by a
// red ladder. In the middle of the floor, the dilithium unit: its covers open on the crystals,
// and feeding them brightens the engines. The needles of the dials swing. In the port wall, aft,
// the hatch of the Jefferies tube: worked, it swings open on the tube, a steep crawlway lined with
// trays of circuit cards and lit by a warm lamp, and its ladder climbs to a junction at the top,
// where a tray of cards pulls out of the wall and Scotty has left a tool. While a session of the
// space is waiting on the owner the alert panel over the doors flashes and the lamps go red.
//
// The turbolift that stops here is turbolift.js's. Its car is set against the forward wall at
// DOOR below; the doors in the wall are this file's and open as the owner comes to them. When
// turbolift.js has an area whose floor is just outside those doors, the doorway between the two
// is given here by itself. While turbolift.js has no areas at all, two stand-in lift panels,
// one in the transporter room and one by these doors, carry the owner here and back, so the
// room can be walked to and its check passes; they go as soon as the lift is built.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the areas of the floor plan it builds and the doorways into them
//   build({ zones, mats, parts })   builds into zones[<zone>] and returns what idle moves
//   controls               the controls in it
//   idle(t, own, drive, all)        every frame aboard
//
// It also gives the few drawing and shape helpers sickbay.js shares (pile, quad, hash, FACE).
import { THREE, std, basic, box, cyl, glow, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { within } from '../../floorplan.js';
import { LAYOUT } from './plan.js';
import { AREAS as LIFT } from './turbolift.js';
import { alarm, alertPanel, flash, found, findable, hitBox } from './kit.js';

const [X, Y, Z] = LAYOUT.engineering.at;
const HALF = [7, 6];                                // the room's half width (x) and half length (z), to the walls
const TALL = 5;                                     // floor to ceiling
const AFT = Z - HALF[1];                            // the aft wall, where the engine's chamber opens
const FORE = Z + HALF[1];                           // the forward wall, with the turbolift's doors
const PORT = X + HALF[0];
const STARBOARD = X - HALF[0];
const MOUTH = { half: 3.0, high: 4.2 };                          // the opening of the engine's chamber in the aft wall
const DEEP = { z: AFT - 7, half: 0.5, low: 1.3, high: 2.2 };     // its far end: how far back, how wide, its floor and roof
const RINGS = 12;                                                // frames of the chamber, mouth to far end
const RAIL = AFT + 0.75;                                         // the railing in front of it
const HATCH = { z: Z - 3.6, wide: 1.1, high: 2.2, sill: 0.15 };  // the Jefferies tube's hatch in the port wall
const TUBE = { from: [PORT + 0.45, Y + HATCH.sill], to: [PORT + 4.5, Y + 3.6], wide: 1.5, high: 2.3 };
const LANDING = { at: [PORT + 5.9, Y + 3.6, HATCH.z], half: [1.4, 1.0], tall: 2.3 };
const DOOR = { at: [X, Y, FORE], wide: 1.4, high: 2.4 };                                // the turbolift's doors; its car's floor is to be just outside them
const UNIT = { at: [X, Z + 0.4], half: [0.8, 0.5], high: 0.95 };                        // the dilithium unit in the middle of the floor
const GALLERY = { x: STARBOARD + 0.75, z: [Z + 2.3, Z + 5.4], y: Y + 2.4, half: 0.6 };  // the gallery up on the starboard wall
const LADDER = { x: GALLERY.x + GALLERY.half + 0.12, z: Z + 4.6 };                      // its red ladder, against its edge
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

// Static parts put one at a time and joined into one mesh for each material when done, so a
// room of many boxes is drawn in a few calls. `turn` is [x, y, z] in radians.
export function pile(parent) {
  const piles = new Map();
  const put = (material, geometry, at = [0, 0, 0], turn = [0, 0, 0]) => {
    dummy.position.set(...at);
    dummy.rotation.set(...turn);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    const piece = geometry.index ? geometry.toNonIndexed() : geometry;
    if (piece !== geometry) geometry.dispose();
    piece.applyMatrix4(dummy.matrix);
    if (!piles.has(material)) piles.set(material, []);
    piles.get(material).push(piece);
  };
  return {
    put,
    box: (material, w, h, d, at, turn) => put(material, new THREE.BoxGeometry(w, h, d), at, turn),
    cyl: (material, r0, r1, h, at, turn, sides = 10) => put(material, new THREE.CylinderGeometry(r0, r1, h, sides), at, turn),
    // A round bar from a to b.
    rod(material, a, b, r, sides = 8) {
      const from = new THREE.Vector3(...a);
      const to = new THREE.Vector3(...b);
      const geometry = new THREE.CylinderGeometry(r, r, from.distanceTo(to), sides).toNonIndexed();
      const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
      geometry.applyMatrix4(turn);
      put(material, geometry, from.lerp(to, 0.5).toArray());
    },
    done() {
      const meshes = [];
      for (const [material, pieces] of piles) {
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
        const mesh = new THREE.Mesh(geometry, material);
        parent.add(mesh);
        meshes.push(mesh);
      }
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

///////////////
// The floor plan
///////////////

const floorOf = (shape, x, z) => (shape.floor ? shape.floor(x, z) : shape.y ?? 0);
// The turbolift's area at this stop, if turbolift.js gives one: the one whose floor runs just
// outside the doors, at this deck's height.
const OUT = [DOOR.at[0], DOOR.at[2] + 0.45];
const CAR = LIFT.find((area) => area.shapes.some((shape) => within(shape, OUT[0], OUT[1]) && Math.abs(floorOf(shape, OUT[0], OUT[1]) - Y) < 0.5));
const ALONE = LIFT.length === 0;                    // no lift built yet: the stand-in panels carry the owner

const UP = [LANDING.at[0] - 0.2, LANDING.at[1], LANDING.at[2]];
const FOOT = [PORT - 0.95, Y, HATCH.z];             // where the ladder sets the owner down, before the hatch
const T = LAYOUT.transporter;
const STAND_IN = { call: [T.at[0] + T.half[0] - 0.06, T.at[1] + 1.4, T.at[2] + 2.6], back: [T.at[0] + 2.6, T.at[1], T.at[2] + 2.2] };

export const AREAS = [
  {
    id: 'engineering',
    name: 'Engineering',
    zone: 'engineering',
    origin: [X, Y, Z],
    budget: 31000,
    lights: 4,
    spawn: { at: [X, Y, FORE - 0.9], facing: 0 },
    shapes: [
      { kind: 'rect', at: [X, Z], half: [HALF[0] - 0.4, HALF[1] - 0.4], y: Y },
      { kind: 'rect', at: [DOOR.at[0], FORE + 0.05], half: [DOOR.wide / 2 - 0.1, 0.5], y: Y },   // through the turbolift's doors
    ],
    blocks: [
      { at: [X, RAIL - 0.1], half: [MOUTH.half + 0.8, 0.45] },            // the railing before the engine
      { at: [PORT - 0.75, Z + 1.6], half: [0.75, 3.75] },                 // the bank of consoles, port
      { at: [STARBOARD + 1.05, Z], half: [0.95, 1.7] },                   // the chief engineer's station
      { at: UNIT.at, half: [UNIT.half[0] + 0.05, UNIT.half[1] + 0.05] },  // the dilithium unit
      { at: [LADDER.x, LADDER.z], half: [0.1, 0.32] },                    // the gallery's ladder
    ],
    anchors: {
      railing: { at: [X, Y, RAIL + 0.6], facing: 0 },
      chief: { at: [STARBOARD + 2.6, Y, Z], facing: Math.PI / 2 },
      hatch: { at: FOOT, facing: -Math.PI / 2 },
    },
  },
  {
    id: 'jefferies',
    name: 'Jefferies tube',
    zone: 'engineering',
    origin: LANDING.at,
    budget: 4000,
    lights: 1,
    spawn: { at: UP, facing: -Math.PI / 2 },
    shapes: [{ kind: 'rect', at: [LANDING.at[0], LANDING.at[2]], half: LANDING.half, y: LANDING.at[1] }],
    blocks: [],
    anchors: { junction: { at: UP, facing: -Math.PI / 2 } },
  },
  {
    id: 'engineering-gallery',
    name: 'Engineering gallery',
    zone: 'engineering',
    origin: [GALLERY.x, GALLERY.y, (GALLERY.z[0] + GALLERY.z[1]) / 2],
    budget: 1500,
    lights: 0,
    spawn: { at: [GALLERY.x, GALLERY.y, LADDER.z], facing: -Math.PI / 2 },
    shapes: [{ kind: 'rect', at: [GALLERY.x, (GALLERY.z[0] + GALLERY.z[1]) / 2], half: [GALLERY.half - 0.2, (GALLERY.z[1] - GALLERY.z[0]) / 2 - 0.25], y: GALLERY.y }],
    blocks: [],
  },
];

export const DOORWAYS = CAR ? [{ id: 'engineering-lift', between: [CAR.id, 'engineering'], at: DOOR.at, span: [DOOR.wide, DOOR.high], facing: 0 }] : [];

///////////////
// Surfaces
///////////////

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

// The light behind the grille: bands of amber running to red, repeated down the chamber.
function bands(pen, w, h) {
  const fade = pen.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, '#3A0804');
  fade.addColorStop(0.3, '#C2361A');
  fade.addColorStop(0.5, '#FFC75A');
  fade.addColorStop(0.7, '#C2361A');
  fade.addColorStop(1, '#3A0804');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, w, h);
}

// Lit strips down a column: a stack of bars, brighter at the middle.
function strips(pen, w, h) {
  pen.fillStyle = '#120806';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i += 1) {
    pen.fillStyle = i % 3 === 1 ? '#FFD27A' : '#FF7A2E';
    pen.fillRect(w * 0.18, (i + 0.2) * (h / 14), w * 0.64, (h / 14) * 0.55);
  }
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

// The Jefferies tube's walls: circuit cards in rows, each with its lit parts.
function circuits(pen, w, h) {
  pen.fillStyle = '#1C2026';
  pen.fillRect(0, 0, w, h);
  const hues = ['#C93A2B', '#E8A62A', '#3E9C5A', '#3576C2', '#D9D2BE'];
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const x = c * (w / 3) + 5;
      const y = r * (h / 2) + 5;
      const cw = w / 3 - 10;
      const ch = h / 2 - 10;
      pen.fillStyle = '#2D333B';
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
    keys(41, 1, 12, '#121519')(pen, w * 0.58, h * 0.22);
    pen.save();
    pen.translate(w * 0.04, h * 0.66);
    keys(43, 2, 10, '#121519')(pen, w * 0.54, h * 0.26);
    pen.restore();
  };
}

///////////////
// Building
///////////////

// The rings of the engine's chamber, mouth (k = 0) to far end (k = RINGS). Each is nearer the
// next than the one before, as equal lengths of a long chamber would look from the railing, and
// smaller toward the far end, so the walls run straight to it.
function ringAt(k, out = 0) {
  const f = 1 / (1 + k * 0.5);
  const q = (1 - f) / (1 - 1 / (1 + RINGS * 0.5));
  const e = out * (1 - 0.85 * q);
  return {
    z: AFT + (DEEP.z - AFT) * q,
    half: MOUTH.half + (DEEP.half - MOUTH.half) * q + e,
    low: Y + DEEP.low * q - e,
    high: Y + MOUTH.high + (DEEP.high - MOUTH.high) * q + e,
    q,
  };
}

// The chamber's four sides, ring to ring, into a pile: floor, roof, and the two walls. `across`
// is how many times the texture repeats over a side, `along` how many times over each length.
function chamber(heap, material, out, across, along) {
  for (let k = 0; k < RINGS; k += 1) {
    const a = ringAt(k, out);
    const b = ringAt(k + 1, out);
    const v0 = k * along;
    const v1 = (k + 1) * along;
    heap.put(material, quad([-a.half, a.low, a.z], [a.half, a.low, a.z], [b.half, b.low, b.z], [-b.half, b.low, b.z], [[0, v0], [across, v0], [across, v1], [0, v1]]));
    heap.put(material, quad([-b.half, b.high, b.z], [b.half, b.high, b.z], [a.half, a.high, a.z], [-a.half, a.high, a.z], [[0, v1], [across, v1], [across, v0], [0, v0]]));
    heap.put(material, quad([-a.half, a.high, a.z], [-a.half, a.low, a.z], [-b.half, b.low, b.z], [-b.half, b.high, b.z], [[0, v0], [across, v0], [across, v1], [0, v1]]));
    heap.put(material, quad([a.half, a.low, a.z], [a.half, a.high, a.z], [b.half, b.high, b.z], [b.half, b.low, b.z], [[0, v0], [across, v0], [across, v1], [0, v1]]));
  }
}

// A side of the chamber at a ring, as the line across it: floor, roof, port wall, starboard wall.
const SIDES = [
  [(r) => [-r.half, r.low], (r) => [r.half, r.low], 8],
  [(r) => [-r.half, r.high], (r) => [r.half, r.high], 8],
  [(r) => [-r.half, r.low], (r) => [-r.half, r.high], 6],
  [(r) => [r.half, r.low], (r) => [r.half, r.high], 6],
];

// The grille: flat bars lying in the chamber's sides, some running its length to the far end and
// some across it between the frames, every one narrower the further back it is.
function grille(heap, material) {
  const first = ringAt(0);
  const last = ringAt(RINGS);
  const width = (r) => 0.05 * (1 - 0.85 * r.q);
  for (const [from, to, count] of SIDES) {
    const [ax, ay] = from(first);
    const [bx, by] = to(first);
    const span = Math.hypot(bx - ax, by - ay);
    const [dx, dy] = [(bx - ax) / span, (by - ay) / span];
    for (let j = 1; j < count; j += 1) {
      const f = j / count;
      const at = (r) => {
        const [sx, sy] = from(r);
        const [ex, ey] = to(r);
        return [sx + (ex - sx) * f, sy + (ey - sy) * f];
      };
      const [px, py] = at(first);
      const [qx, qy] = at(last);
      const w0 = width(first);
      const w1 = width(last);
      heap.put(material, quad([px - dx * w0, py - dy * w0, first.z], [px + dx * w0, py + dy * w0, first.z], [qx + dx * w1, qy + dy * w1, last.z], [qx - dx * w1, qy - dy * w1, last.z]));
    }
    for (let k = 0; k < RINGS; k += 1) {
      const mid = ringAt(k + 0.5);
      const reach = 0.5 * width(mid) / Math.max(0.05, Math.abs(ringAt(k + 1).z - ringAt(k).z));
      const a = ringAt(k + 0.5 - reach);
      const b = ringAt(k + 0.5 + reach);
      heap.put(material, quad([...from(a), a.z], [...to(a), a.z], [...to(b), b.z], [...from(b), b.z]));
    }
  }
}

// The great conduits behind the grille: two pipes that run back from the mouth and up toward the
// pylons, thinner and closer together the further back they go, ringed at every frame of the
// chamber, with the light running down them toward the room.
function conduits(zone) {
  const metal = std('#5A6168', { rough: 0.4, metal: 0.6, flat: false });
  metal.emissive.set('#FFFFFF');
  metal.emissiveMap = tiled(128, bands, 1, 3);
  metal.emissiveIntensity = 0.7;
  const collar = std('#2A2F35', { rough: 0.5, metal: 0.4, flat: false });
  const heap = pile(zone);
  const near = AFT - 0.1;
  const far = DEEP.z + 0.4;
  for (const side of [-1, 1]) {
    const from = new THREE.Vector3(side * (MOUTH.half + 0.7), Y + 0.9, near);
    const to = new THREE.Vector3(side * 0.18, Y + 2.0, far);
    const r0 = 0.6;
    const r1 = 0.07;
    const length = from.distanceTo(to);
    const along = to.clone().sub(from).normalize();
    const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along));
    const pipe = new THREE.CylinderGeometry(r1, r0, length, 24, 1, true).toNonIndexed();
    pipe.applyMatrix4(turn);
    heap.put(metal, pipe, from.clone().lerp(to, 0.5).toArray());
    for (let k = 1; k < RINGS; k += 1) {
      const r = ringAt(k);
      const f = (r.z - near) / (far - near);
      if (f <= 0.02 || f >= 0.98) continue;
      const radius = (r0 + (r1 - r0) * f) * 1.14;
      const band = new THREE.CylinderGeometry(radius, radius, 0.1 * (1 - 0.85 * r.q), 20, 1, false).toNonIndexed();
      band.applyMatrix4(turn);
      heap.put(collar, band, from.clone().lerp(to, f).toArray());
    }
  }
  const meshes = heap.done();
  return meshes.find((mesh) => mesh.material === metal);
}

// The grille across the mouth: a diamond mesh of thin bars, through which the chamber is seen.
function screen(zone) {
  const heap = pile(zone);
  const bar = std('#1C2024', { rough: 0.5, metal: 0.5 });
  const [x0, x1] = [-MOUTH.half, MOUTH.half];
  const [y0, y1] = [Y, Y + MOUTH.high];
  const z = AFT - 0.06;
  const cell = 0.42;
  // Each line x + d * y = c, clipped to the mouth.
  for (const d of [-1, 1]) {
    for (let c = -12; c <= 12; c += cell) {
      const ends = [];
      for (const x of [x0, x1]) {
        const y = (c - x) / d + Y;
        if (y >= y0 - 1e-6 && y <= y1 + 1e-6) ends.push([x, y]);
      }
      for (const y of [y0, y1]) {
        const x = c - d * (y - Y);
        if (x > x0 + 1e-6 && x < x1 - 1e-6) ends.push([x, y]);
      }
      if (ends.length < 2) continue;
      const [[ax, ay], [bx, by]] = ends;
      if (Math.hypot(bx - ax, by - ay) < 0.05) continue;
      heap.rod(bar, [ax, ay, z], [bx, by, z], 0.016, 4);
    }
  }
  for (const y of [y0 + 0.02, y1 - 0.02]) heap.box(bar, MOUTH.half * 2, 0.06, 0.06, [X, y, z]);
  heap.done();
}

// The engine: the chamber's grille and the light behind it, its frames getting smaller and
// closer to the far end, where the core burns; the railing before it, and a lit column each side.
function engine(zone, own) {
  const heap = pile(zone);
  const metal = std('#3A4148', { rough: 0.55, metal: 0.4 });
  const bars = std('#1E2226', { rough: 0.6, metal: 0.3, side: THREE.DoubleSide });
  const light = basic('#FFFFFF', { side: THREE.DoubleSide });
  light.map = tiled(128, bands);
  grille(heap, bars);
  // The frames of the chamber, one at each ring, thinner as they go back.
  for (let k = 1; k < RINGS; k += 1) {
    const r = ringAt(k);
    const t = 0.12 * (1 - 0.82 * r.q);
    const mid = (r.low + r.high) / 2;
    heap.box(metal, r.half * 2 + t, t, t, [0, r.high, r.z]);
    heap.box(metal, r.half * 2 + t, t, t, [0, r.low, r.z]);
    heap.box(metal, t, r.high - r.low, t, [-r.half, mid, r.z]);
    heap.box(metal, t, r.high - r.low, t, [r.half, mid, r.z]);
  }
  heap.done();
  // The light behind the grille, apart so its bands can run toward the room.
  const shell = pile(zone);
  chamber(shell, light, 0.16, 1, 0.25);
  const [glowing] = shell.done();
  glowing.name = 'engineering-chamber';
  // The far end: the core, a hot disc behind its own lattice.
  const core = basic('#FFE7A8');
  const end = ringAt(RINGS, 0.16);
  const disc = cyl(zone, end.half * 0.9, end.half * 0.9, 0.04, core, 0, (end.low + end.high) / 2, end.z + 0.03, 24, false);
  disc.rotation.x = Math.PI / 2;
  const backing = box(zone, end.half * 2 + 0.3, end.high - end.low + 0.3, 0.05, basic('#5A1608'), 0, (end.low + end.high) / 2, end.z - 0.03, false);
  backing.name = 'engineering-core-back';
  const halo = glow(zone, '#FFB45A', 2.6, 0, (end.low + end.high) / 2, end.z + 0.3, 0.9);
  // The railing: posts and two rails of red tube, and a return to the wall at each end.
  const rail = std('#B8302A', { rough: 0.45, metal: 0.2, flat: false });
  const posts = pile(zone);
  const ends = MOUTH.half + 0.7;
  for (let i = -4; i <= 4; i += 1) posts.cyl(rail, 0.035, 0.035, 1.05, [(i / 4) * ends, Y + 0.525, RAIL], [0, 0, 0], 8);
  for (const high of [0.55, 1.05]) {
    posts.rod(rail, [-ends, Y + high, RAIL], [ends, Y + high, RAIL], 0.042, 10);
    for (const side of [-1, 1]) posts.rod(rail, [side * ends, Y + high, RAIL], [side * ends, Y + high, AFT + 0.02], 0.042, 10);
  }
  // The lit columns either side of the mouth.
  const column = basic('#FFFFFF');
  column.map = canvasTex(64, 512, strips);
  for (const side of [-1, 1]) {
    const x = side * (MOUTH.half + 0.38);
    posts.box(metal, 0.5, MOUTH.high, 0.24, [x, Y + MOUTH.high / 2, AFT + 0.12]);
    posts.put(column, new THREE.PlaneGeometry(0.3, MOUTH.high - 0.3), [x, Y + MOUTH.high / 2, AFT + 0.245]);
  }
  const lit = posts.done().find((mesh) => mesh.material === column);
  own.chamber = glowing;
  own.pipes = conduits(zone);
  screen(zone);
  own.columns = lit;
  own.core = core;
  own.halo = halo;
}

// The room's shell: deck, ceiling and its light panels, the four walls with their ribs, the
// opening of the engine's chamber, the hatch's opening and the turbolift's doorway.
function shell(zone) {
  const heap = pile(zone);
  const deck = std('#FFFFFF', { rough: 0.8 });
  deck.map = tiled(256, plates, HALF[0], HALF[1]);
  const wall = std('#8C969E', { rough: 0.85 });
  const rib = std('#59636B', { rough: 0.7 });
  const band = std('#3E464E', { rough: 0.7 });
  const roof = std('#2B3037', { rough: 0.9 });
  const panel = basic('#AEBBC8');
  box(zone, HALF[0] * 2, 0.1, HALF[1] * 2, deck, X, Y - 0.05, Z, false);
  heap.box(roof, HALF[0] * 2, 0.1, HALF[1] * 2, [X, Y + TALL + 0.05, Z]);
  for (const x of [-3.5, 0, 3.5]) heap.box(panel, 0.4, 0.03, HALF[1] * 2 - 2, [X + x, Y + TALL - 0.01, Z]);
  const skin = 0.2;
  // Aft wall, round the mouth.
  const side = (HALF[0] - MOUTH.half) / 2;
  for (const s of [-1, 1]) heap.box(wall, side * 2, TALL, skin, [X + s * (MOUTH.half + side), Y + TALL / 2, AFT - skin / 2]);
  heap.box(wall, MOUTH.half * 2, TALL - MOUTH.high, skin, [X, Y + (TALL + MOUTH.high) / 2, AFT - skin / 2]);
  heap.box(band, MOUTH.half * 2 + 0.6, 0.4, 0.3, [X, Y + MOUTH.high + 0.2, AFT + 0.05]);
  // Starboard wall, whole.
  heap.box(wall, skin, TALL, HALF[1] * 2, [STARBOARD - skin / 2, Y + TALL / 2, Z]);
  // Port wall, round the hatch.
  const h0 = HATCH.z - HATCH.wide / 2;
  const h1 = HATCH.z + HATCH.wide / 2;
  heap.box(wall, skin, TALL, h0 - AFT, [PORT + skin / 2, Y + TALL / 2, (AFT + h0) / 2]);
  heap.box(wall, skin, TALL, FORE - h1, [PORT + skin / 2, Y + TALL / 2, (h1 + FORE) / 2]);
  heap.box(wall, skin, TALL - HATCH.sill - HATCH.high, HATCH.wide, [PORT + skin / 2, Y + (TALL + HATCH.sill + HATCH.high) / 2, HATCH.z]);
  heap.box(wall, skin, HATCH.sill, HATCH.wide, [PORT + skin / 2, Y + HATCH.sill / 2, HATCH.z]);
  // The hatch's frame.
  heap.box(band, 0.08, 0.12, HATCH.wide + 0.24, [PORT - 0.04, Y + HATCH.sill + HATCH.high + 0.06, HATCH.z]);
  for (const s of [-1, 1]) heap.box(band, 0.08, HATCH.high + 0.12, 0.12, [PORT - 0.04, Y + HATCH.sill + HATCH.high / 2, HATCH.z + s * (HATCH.wide / 2 + 0.06)]);
  // Forward wall, two skins with the doors' pocket between them.
  const dw = DOOR.wide / 2;
  for (const face of [-0.11, 0.11]) {
    for (const s of [-1, 1]) heap.box(wall, HALF[0] - dw, TALL, 0.06, [X + s * (dw + (HALF[0] - dw) / 2), Y + TALL / 2, FORE + face]);
    heap.box(wall, DOOR.wide, TALL - DOOR.high, 0.06, [X, Y + (TALL + DOOR.high) / 2, FORE + face]);
  }
  for (const s of [-1, 1]) heap.box(band, 0.08, DOOR.high, 0.3, [X + s * (dw - 0.04), Y + DOOR.high / 2, FORE]);
  heap.box(band, DOOR.wide, 0.1, 0.3, [X, Y + DOOR.high - 0.05, FORE]);
  // Ribs down the side walls, a band at waist height and a cornice under the ceiling.
  for (let z = AFT + 1.2; z < FORE - 0.5; z += 1.6) {
    heap.box(rib, 0.16, TALL, 0.18, [STARBOARD + 0.08, Y + TALL / 2, z]);
    if (Math.abs(z - HATCH.z) > 1) heap.box(rib, 0.16, TALL, 0.18, [PORT - 0.08, Y + TALL / 2, z]);
  }
  for (const x of [STARBOARD + 0.03, PORT - 0.03]) {
    heap.box(band, 0.06, 0.12, HALF[1] * 2, [x, Y + TALL - 0.45, Z]);
    heap.box(band, 0.06, 0.1, HALF[1] * 2, [x, Y + 0.12, Z]);
  }
  heap.box(band, HALF[0] * 2, 0.12, 0.06, [X, Y + TALL - 0.45, FORE - 0.17]);
  for (const x of [-5.2, -2.6, 2.6, 5.2]) heap.box(rib, 0.18, TALL, 0.14, [X + x, Y + TALL / 2, FORE - 0.18]);
  for (const x of [-5.6, 5.6]) heap.box(rib, 0.18, TALL - MOUTH.high, 0.14, [X + x, Y + (TALL + MOUTH.high) / 2, AFT + 0.07]);
  // Pipes up the corners and a duct along the top of the starboard wall.
  const pipe = std('#7C858E', { rough: 0.45, metal: 0.5, flat: false });
  for (const [x, z] of [[STARBOARD + 0.3, AFT + 0.3], [PORT - 0.3, AFT + 0.3], [STARBOARD + 0.3, FORE - 0.3], [PORT - 0.3, FORE - 0.3]]) {
    heap.cyl(pipe, 0.11, 0.11, TALL, [x, Y + TALL / 2, z], [0, 0, 0], 10);
    for (const y of [0.4, 2.2, 4.0]) heap.cyl(band, 0.14, 0.14, 0.1, [x, Y + y, z], [0, 0, 0], 10);
  }
  heap.rod(pipe, [STARBOARD + 0.35, Y + TALL - 0.25, AFT + 0.6], [STARBOARD + 0.35, Y + TALL - 0.25, FORE - 0.6], 0.16, 10);
  heap.done();
  // Boards of dials either side of the turbolift's doors, their needles real.
  for (const x of [-3.9, 3.9]) {
    sign(zone, 2.0, 1.1, gauges(60 + x, false), { x: X + x, y: Y + 1.7, z: FORE - 0.15, ry: Math.PI, ppm: 200 });
    needles(zone, [X + x, Y + 1.7, FORE - 0.15], Math.PI, 2.0, 1.1);
  }
}

// The needles of a board of dials (gauges), each on its pivot over its dial's middle, for idle to
// swing. `at` is the board's middle and `turn` the way it faces.
const NEEDLE = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0, 0);
let needleLook = null;
const swung = [];
function needles(zone, at, turn, w, h) {
  needleLook ??= basic('#C8241C');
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
function consoles(zone) {
  const heap = pile(zone);
  const body = std('#6E7881', { rough: 0.7 });
  const trim = std('#2C3238', { rough: 0.6 });
  const slope = 0.5;
  for (let i = 0; i < 3; i += 1) {
    const z = Z - 0.75 + i * 2.35;
    heap.box(body, 0.75, 0.82, 2.2, [PORT - 0.4, Y + 0.41, z]);
    heap.box(trim, 0.8, 0.06, 2.24, [PORT - 0.42, Y + 0.85, z]);
    heap.box(trim, 0.06, 0.14, 2.2, [PORT - 0.78, Y + 0.07, z]);
    for (const dz of [-0.75, 0, 0.75]) heap.box(trim, 0.02, 0.5, 0.6, [PORT - 0.785, Y + 0.45, z + dz]);
    const face = sign(zone, 2.1, 0.5, keys(10 + i, 3, 14), { ppm: 260 });
    face.position.set(PORT - 0.47, Y + 0.97, z);
    face.lookAt(PORT - 0.47 - Math.sin(slope), Y + 0.97 + Math.cos(slope), z);
    heap.box(trim, 0.06, 0.32, 2.2, [PORT - 0.25, Y + 1.04, z], [0, 0, 0.35]);
    sign(zone, 2.0, 1.1, gauges(20 + i, false), { x: PORT - 0.03, y: Y + 1.85, z, ry: -Math.PI / 2, ppm: 220 });
    needles(zone, [PORT - 0.03, Y + 1.85, z], -Math.PI / 2, 2.0, 1.1);
  }
  heap.done();
}

// The chief engineer's station on the starboard side: a desk of keys with the intermix lever on
// it, and over it the board that says what the engines are doing.
function station(zone, own) {
  const heap = pile(zone);
  const body = std('#66707A', { rough: 0.7 });
  const trim = std('#2C3238', { rough: 0.6 });
  const x = STARBOARD + 0.55;
  heap.box(body, 0.8, 0.9, 2.6, [x, Y + 0.45, Z]);
  heap.box(trim, 0.86, 0.07, 2.66, [x + 0.02, Y + 0.93, Z]);
  heap.box(trim, 0.06, 0.14, 2.6, [x + 0.41, Y + 0.07, Z]);
  for (const dz of [-0.9, 0, 0.9]) heap.box(trim, 0.02, 0.5, 0.7, [x + 0.405, Y + 0.47, Z + dz]);
  heap.box(body, 0.5, 1.6, 2.8, [STARBOARD + 0.25, Y + 1.7, Z]);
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
  cyl(pivot, 0.03, 0.03, 0.42, std('#C9CED3', { rough: 0.3, metal: 0.8, flat: false }), 0, 0.21, 0, 8, false);
  const knob = cyl(pivot, 0.06, 0.06, 0.12, std('#C8352B', { rough: 0.4, flat: false }), 0, 0.44, 0, 10, false);
  knob.rotation.z = Math.PI / 2;
  box(zone, 0.18, 0.06, 0.22, trim, x + 0.3, Y + 0.99, Z + 0.85, false);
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
  const leaf = box(hinge, 0.06, HATCH.high, HATCH.wide, panel, 0, HATCH.high / 2, HATCH.wide / 2, false);
  leaf.name = 'engineering-hatch';
  box(hinge, 0.07, 0.1, HATCH.wide - 0.1, edge, 0, HATCH.high - 0.12, HATCH.wide / 2, false);
  box(hinge, 0.07, 0.1, HATCH.wide - 0.1, edge, 0, 0.12, HATCH.wide / 2, false);
  box(hinge, 0.09, 0.08, 0.3, std('#B9BEC3', { rough: 0.3, metal: 0.8 }), -0.04, HATCH.high * 0.5, HATCH.wide - 0.18, false);
  sign(zone, 1.3, 0.2, placard('JEFFERIES TUBE'), { x: PORT - 0.02, y: Y + HATCH.sill + HATCH.high + 0.32, z: HATCH.z, ry: -Math.PI / 2, ppm: 300 });
  own.hatch = hinge;
  // The tube: a floor rising at its slope, and two walls leaning in to meet over it, so it is a
  // triangle seen end on, as tall as the hatch.
  const [fx, fy] = TUBE.from;
  const [tx, ty] = TUBE.to;
  const w = TUBE.wide / 2;
  const top = TUBE.high;
  const along = Math.hypot(tx - fx, ty - fy);
  const heap = pile(zone);
  const cards = std('#FFFFFF', { rough: 0.6, side: THREE.DoubleSide });
  cards.map = tiled(256, circuits, 1, 1);
  cards.emissive.set('#FFFFFF');
  cards.emissiveMap = cards.map;
  cards.emissiveIntensity = 0.5;
  const panels = cards.clone();
  panels.map = tiled(256, circuits, 2.4, 2);
  panels.emissiveMap = panels.map;
  const floor = std('#30363D', { rough: 0.8, side: THREE.DoubleSide });
  const z = HATCH.z;
  const run = along / 1.2;
  heap.put(floor, quad([fx, fy, z + w], [tx, ty, z + w], [tx, ty, z - w], [fx, fy, z - w]));
  heap.put(cards, quad([fx, fy, z - w], [tx, ty, z - w], [tx, ty + top, z], [fx, fy + top, z], [[0, 0], [run, 0], [run, 1.6], [0, 1.6]]));
  heap.put(cards, quad([fx, fy + top, z], [tx, ty + top, z], [tx, ty, z + w], [fx, fy, z + w], [[0, 1.6], [run, 1.6], [run, 0], [0, 0]]));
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
  const rungs = pile(foot);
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
  const room = pile(zone);
  room.box(floor, hx * 2 + 0.3, 0.08, hz * 2 + 0.3, [lx, ly - 0.04, lz]);
  room.box(floor, hx * 2 + 0.3, 0.08, hz * 2 + 0.3, [lx, ly + tall, lz]);
  room.box(panels, 0.08, tall, hz * 2 + 0.3, [lx + hx + 0.15, ly + tall / 2, lz]);
  for (const s of [-1, 1]) room.box(panels, hx * 2 + 0.3, tall, 0.08, [lx, ly + tall / 2, lz + s * (hz + 0.15)]);
  // The wall the tube comes up through, either side of its triangle.
  const wx = lx - hx;
  const edge0 = hz + 0.15;
  room.put(cards, quad([wx, ly, lz - edge0], [wx, ly, lz - w], [wx, ly + top, lz], [wx, ly + tall, lz - edge0]));
  room.put(cards, quad([wx, ly, lz + w], [wx, ly, lz + edge0], [wx, ly + tall, lz + edge0], [wx, ly + top, lz]));
  room.done();
  const head = new THREE.Group();
  head.name = 'engineering-ladder-top';
  head.position.set(wx + 0.12, ly + 0.9, lz);
  zone.add(head);
  for (const s of [-1, 1]) cyl(head, 0.025, 0.025, 1.1, steel, 0, 0, s * 0.45, 6, false);
  cyl(head, 0.022, 0.022, 0.9, steel, 0, 0.5, 0, 6, false).rotation.x = Math.PI / 2;
  sign(zone, 1.2, 0.5, gauges(77), { x: lx + hx + 0.1, y: ly + 1.4, z: lz, ry: -Math.PI / 2, ppm: 200 });
  sign(zone, 1.0, 0.18, placard('JUNCTION 7'), { x: lx, y: ly + 1.9, z: lz - hz - 0.1, ppm: 300 });
  // A tray of cards in the far wall that pulls out.
  const drawer = new THREE.Group();
  drawer.name = 'engineering-junction-tray';
  drawer.position.set(lx + hx + 0.05, ly + 0.85, lz + 0.55);
  zone.add(drawer);
  box(drawer, 0.5, 0.04, 0.42, std('#3A4048', { rough: 0.5, metal: 0.3 }), -0.25, 0, 0, false);
  box(drawer, 0.03, 0.12, 0.42, std('#C8352B', { rough: 0.5 }), -0.5, 0.04, 0, false);
  for (let c = 0; c < 5; c += 1) box(drawer, 0.3, 0.12, 0.008, cardLook[c % cardLook.length], -0.25, 0.08, -0.16 + c * 0.08, false);
  hitBox(drawer, '', 0.6, 0.22, 0.5, -0.25, 0.06, 0);
  own.drawer = drawer;
  // Scotty's tool, left on the junction's floor in the corner.
  const tool = findable(zone, 'find:engineering-scotty-tool', [lx + 0.7, ly, lz - 0.6], [0.4, 0.12, 0.3], 0.5);
  box(tool, 0.34, 0.025, 0.05, std('#B9BEC3', { rough: 0.3, metal: 0.8 }), 0, 0.02, 0, false);
  box(tool, 0.08, 0.03, 0.09, std('#2C3238', { rough: 0.6 }), -0.17, 0.02, 0, false);
  own.toolTip = box(tool, 0.03, 0.03, 0.03, basic('#3A2410'), 0.18, 0.02, 0, false);
}

// The faces of circuit cards in the trays.
const cardLook = ['#2E6B3C', '#7A5A1E', '#2E4E7A', '#6A2E2A'].map((color) => std(color, { rough: 0.6, emissive: color, ei: 0.4 }));

// The dilithium unit in the middle of the floor: a grey cabinet with two covers that open up on
// the crystals glowing in their cradle.
function dilithium(zone, own) {
  const [ux, uz] = UNIT.at;
  const [hx, hz] = UNIT.half;
  const heap = pile(zone);
  const body = std('#6E7881', { rough: 0.7 });
  const trim = std('#2C3238', { rough: 0.6 });
  heap.box(body, hx * 2, UNIT.high - 0.05, hz * 2, [ux, Y + (UNIT.high - 0.05) / 2, uz]);
  heap.box(trim, hx * 2 + 0.06, 0.06, hz * 2 + 0.06, [ux, Y + 0.03, uz]);
  heap.box(trim, hx * 2 - 0.2, 0.02, hz * 2 - 0.2, [ux, Y + UNIT.high - 0.04, uz]);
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
    box(hinge, hx * 2 - 0.04, 0.03, hz - 0.02, std('#8E98A2', { rough: 0.45, metal: 0.4 }), 0, 0.015, -s * (hz / 2), false);
    box(hinge, 0.3, 0.035, 0.04, trim, 0, 0.035, -s * (hz - 0.08), false);
    hinge.userData.side = s;
    return hinge;
  });
  hitBox(zone, 'engineering-dilithium', hx * 2 + 0.1, 0.3, hz * 2 + 0.1, ux, Y + UNIT.high, uz);
}

// The gallery on the starboard wall forward of the chief engineer's station: a deck on brackets
// with a red rail along its edge, and the red ladder up to it.
function gallery(zone) {
  const heap = pile(zone);
  const deck = std('#4E565F', { rough: 0.7, metal: 0.3 });
  const red = std('#B8322A', { rough: 0.5 });
  const [z0, z1] = GALLERY.z;
  const mid = (z0 + z1) / 2;
  const x0 = STARBOARD + 0.16;
  const x1 = GALLERY.x + GALLERY.half;
  heap.box(deck, x1 - x0, 0.08, z1 - z0, [(x0 + x1) / 2, GALLERY.y - 0.04, mid]);
  heap.box(red, 0.04, 0.12, z1 - z0, [x1, GALLERY.y - 0.04, mid]);
  for (const z of [z0 + 0.1, mid, z1 - 0.1]) heap.box(deck, x1 - x0, 0.06, 0.06, [(x0 + x1) / 2, GALLERY.y - 0.2, z], [0, 0, -0.35]);
  // The rail along its edge and its ends, leaving the head of the ladder open.
  for (const z of [z0, z0 + 0.8, z1 - 0.5, z1]) heap.cyl(red, 0.025, 0.025, 1.0, [x1 - 0.02, GALLERY.y + 0.5, z], [0, 0, 0], 8);
  heap.rod(red, [x1 - 0.02, GALLERY.y + 1.0, z0], [x1 - 0.02, GALLERY.y + 1.0, LADDER.z - 0.4], 0.025, 8);
  heap.rod(red, [x1 - 0.02, GALLERY.y + 1.0, LADDER.z + 0.4], [x1 - 0.02, GALLERY.y + 1.0, z1], 0.025, 8);
  for (const z of [z0, z1]) heap.rod(red, [x0, GALLERY.y + 1.0, z], [x1 - 0.02, GALLERY.y + 1.0, z], 0.025, 8);
  // The ladder: two red rails from the floor to over the deck's edge, and rungs between them.
  for (const s of [-1, 1]) heap.rod(red, [LADDER.x, Y, LADDER.z + s * 0.24], [LADDER.x, GALLERY.y + 1.0, LADDER.z + s * 0.24], 0.03, 8);
  for (let y = 0.3; y < GALLERY.y - Y + 0.1; y += 0.3) heap.rod(red, [LADDER.x, Y + y, LADDER.z - 0.24], [LADDER.x, Y + y, LADDER.z + 0.24], 0.02, 6);
  heap.done();
  sign(zone, 1.2, 0.2, placard('GALLERY  ·  DECK 18'), { x: STARBOARD + 0.04, y: GALLERY.y + 1.5, z: mid, ry: Math.PI / 2, ppm: 300 });
  hitBox(zone, 'engineering-gallery-ladder', 0.3, 1.8, 0.6, LADDER.x, Y + 1.1, LADDER.z);
  hitBox(zone, 'engineering-gallery-ladder-top', 0.3, 0.9, 0.6, LADDER.x - 0.05, GALLERY.y + 0.5, LADDER.z);
}

// The turbolift's doors in the forward wall, which open as the owner comes to them, and a
// placard over them.
function doors(zone, own) {
  const red = std('#A8322C', { rough: 0.5 });
  own.leaves = [-1, 1].map((s) => {
    const leaf = box(zone, DOOR.wide / 2, DOOR.high, 0.06, red, X + s * (DOOR.wide / 4), Y + DOOR.high / 2, FORE, false);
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

export function build({ zones }) {
  const zone = zones.engineering;
  const own = { hatchOpen: 0, hatchWant: 0, hatchCount: 0, open: 0, surge: 0, phase: 'docked', last: null };
  swung.length = 0;
  shell(zone);
  engine(zone, own);
  consoles(zone);
  station(zone, own);
  jefferies(zone, own);
  dilithium(zone, own);
  gallery(zone);
  own.swung = swung;
  doors(zone, own);
  if (ALONE) standIn(zones);
  // The light of the core at the mouth, the room's ceiling lamps, and one in the junction.
  own.lamp = new THREE.PointLight('#FF8A3A', 14, 13, 1.5);
  own.lamp.position.set(X, Y + 2.2, AFT - 0.4);
  zone.add(own.lamp);
  const lamps = [[-3.5, Z - 2], [3.5, Z - 2], [0, Z + 3.5]].map(([x, z]) => {
    const lamp = new THREE.PointLight('#DCE6F0', 18, 12, 1.4);
    lamp.position.set(X + x, Y + TALL - 0.6, z);
    zone.add(lamp);
    return lamp;
  });
  own.alert = alarm(lamps);
  alertPanel(zone, own.alert, 1.2, 0.1, X, Y + DOOR.high + 0.85, FORE - 0.17, Math.PI);
  const up = new THREE.PointLight('#FFE2B8', 7, 4.5, 1.5);
  up.position.set(LANDING.at[0], LANDING.at[1] + LANDING.tall - 0.4, LANDING.at[2]);
  zone.add(up);
  zone.add(new THREE.HemisphereLight('#B4C6D8', '#3A3430', 0.9));
  return own;
}

///////////////
// Controls
///////////////

const ease = (p) => p * p * (3 - 2 * p);

export const controls = [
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

// The light runs up the chamber toward the room, faster and brighter at warp and when the lever
// is pulled; the hatch swings; the doors open as the owner comes to them; the board over the
// chief engineer's station is drawn again only when the phase changes.
export function idle(t, own, drive = {}) {
  if (!own?.chamber) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  const phase = drive.phase ?? 'docked';
  const level = (ENGINES[phase] ?? ENGINES.docked)[2];
  own.surge = Math.max(0, (own.surge ?? 0) - dt * 0.5);
  const drive2 = Math.min(1, level + own.surge * 0.8);
  own.run = (own.run ?? 0) + dt * (0.25 + 1.4 * drive2);
  own.chamber.material.map.offset.y = own.run % 1;
  const beat = 0.5 + 0.5 * Math.sin(t * (2.2 + 4 * drive2));
  const bright = 0.55 + 0.3 * drive2 + 0.15 * beat;
  own.chamber.material.color.setScalar(bright * 0.6);
  own.pipes.material.emissiveMap.offset.y = (own.run * 1.5) % 1;
  own.pipes.material.emissiveIntensity = 0.25 + 0.4 * bright;
  own.columns?.material.color.setScalar(0.6 + 0.4 * beat * (0.5 + drive2 / 2));
  own.halo.material.opacity = 0.6 + 0.4 * beat;
  own.lamp.intensity = 10 + 10 * drive2 + 5 * beat;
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
