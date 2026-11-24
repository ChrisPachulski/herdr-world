// The Trident's way in: the crew hatch in the front bulkhead between the middle and port prongs,
// the porch that slides out under its sill, the ladder that swings down from the porch to the deck,
// the amber lamp over it and the porch floodlight; and behind the hatch, the airlock, the door bay
// of a survey aircraft (frames 23, 37): a short chamber lined in white padded panels, blue carpet
// with seat tracks, blue handrails along both walls, two survey gear sets stowed upright in their
// frames either side of the flank window, blue bags and a red hose overhead, a red cargo net over
// the stowage beside the inner hatch, a cycle panel, the room's side of the crew hatch (frame 22)
// and the inner hatch aft into the bay in a blue surround with its placards (frame 39).
//
// What this file gives:
//   outside(g, m)                     the hatch, porch, ladder and lamps on the hull (hull.js calls it)
//   doors(ajar, parts, room)          moves them as the doors open, and the room's side of the hatch with them
//   ladderFoot(parts)                 where the ladder's feet stand, for the tests
//   AREAS and DOORWAYS                the airlock; its inner hatch aft into the bay
//   build, controls, idle, cockpit    as rooms() in stock.js wants them
//
// All measures are plan.js's.
import { THREE, std, basic, box, cyl, ball, glow, sign, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { between, hinge } from '../stock.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, HATCH, PORCH_DECK, LADDER, TIMING, BLOCK, DECK, CEILING, LAYOUT, PORTS, rungAt } from './plan.js';
import { surfaces, frame, plate, rounded, bar, placard, lamp, hitBox, lit, hash, LAMPS, COLOURS, HULL, ACCENT, FACE } from './kit.js';

export const AREAS = PLAN_AREAS.hatch;
export const DOORWAYS = PLAN_DOORWAYS.hatch;

const PI = Math.PI;
const TAU = PI * 2;

///////////////
// Measures
///////////////

// How far the porch slides in, and the folded ladder's turn: a quarter turn past its own lean,
// pointing aft under the porch.
const STOW = { porch: -0.8, ladder: Math.PI / 2 + Math.atan2(LADDER.foot - LADDER.head, PORCH_DECK.y - 0.1) };
const LEAF = { w: HATCH.half * 2 - 0.04, h: HATCH.high - 0.04, deep: 0.07 };
const OUT = 0.07;                                   // the hinge stands this far outboard of the jamb, so the leaf swung open keeps off the eye of a walker by the opening
const CX = -HATCH.half - OUT;                       // the leaf's middle across, measured from its hinge
const CY = DECK.main + HATCH.high / 2;              // and its middle up
const HUB = CY + 0.45;                              // the viewport and the latch hub, at the eye of someone on the porch
const BACK = -LEAF.deep / 2;                        // the leaf's inner face (toward the airlock when shut)
const FRONT = LEAF.deep / 2;                        // and its outer face

// The airlock, in the room (plan.js): the faces of its walls, its floor and its ceiling.
const A = LAYOUT.airlock;
const I = LAYOUT.inner;
const FLOOR = DECK.main;
const ROOF = CEILING.main;
const WALL = { fore: A.z[0] - 0.02, aft: I.z + 0.04, inboard: A.x[0] + 0.02, outboard: A.x[1] - 0.02 };
const PAD = { deep: 0.03, gap: 0.014 };             // the padded liner's panels, and the seams between them
const KICK = FLOOR + 0.28;                          // the top of the kick strip along the foot of each wall
const ROWS = [KICK, 2.75, 3.35, ROOF];              // the liner's rows of panels
const RAILS = [FLOOR + 1.0, FLOOR + 1.6];           // the handrails' heights
const PORT = { z: PORTS.at[0][0], y: PORTS.at[0][1], w: PORTS.w, h: PORTS.h, r: PORTS.corner };  // the flank window in the outboard wall
const BAYS = [-3.04, -4.16];                        // the two gear frames' middles, either side of the window
const BAY = { half: 0.28, front: LAYOUT.suits.x[0] + 0.02, shelf: FLOOR + 1.77 };
const CREW = { x: HATCH.x, w: HATCH.half * 2, h: HATCH.high, y: DECK.main + HATCH.high / 2, band: 0.06 };
const INNER = { x: I.x, w: I.half * 2, h: I.high, y: DECK.main + I.high / 2, band: 0.06 };
const BAYFACE = I.z - 0.02;                         // the bay's face of its forward bulkhead, which bay.js builds
const CYCLE = { x: WALL.inboard + PAD.deep, y: 3.1, z: -4.3, w: 0.42, h: 0.6 };
const NET = { x: [2.04, 3.06], y: [FLOOR + 0.1, FLOOR + 2.0], z: WALL.aft + 0.18 };

///////////////
// Paint
///////////////

// A lit surface painted with a canvas drawing: a face that keeps its shading in the lamps' light,
// where sign() would glow.
function drawn(w, h, ppm, draw, { rough = 0.6, metal = 0, repeat = null } = {}) {
  const map = canvasTex(Math.max(8, Math.round(w * ppm)), Math.max(8, Math.round(h * ppm)), draw);
  if (repeat) {
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(...repeat);
  }
  return Object.assign(std('#FFFFFF', { rough, metal }), { map });
}

// The hatch leaf's outer face: hull white in panels, seams riveted across it, the blue cheat
// stripe low down, PULL under the recessed handle.
function outerFace(pen, w, h) {
  const k = w / (LEAF.w - 0.1);
  const top = (LEAF.h - 0.1) / 2;                   // the face's top edge over the leaf's middle
  pen.fillStyle = HULL.white;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = ACCENT;
  pen.fillRect(0, (top + 0.55) * k, w, 0.06 * k);
  pen.strokeStyle = '#A9AEB4';
  pen.lineWidth = Math.max(1, 0.004 * k);
  for (const f of [1 / 3, 2 / 3]) {
    pen.beginPath();
    pen.moveTo(0, h * f);
    pen.lineTo(w, h * f);
    pen.stroke();
    pen.fillStyle = '#B8BDC3';
    for (let x = 0.03 * k; x < w; x += 0.045 * k) {
      pen.beginPath();
      pen.arc(x, h * f - 0.012 * k, 0.004 * k, 0, TAU);
      pen.arc(x, h * f + 0.012 * k, 0.004 * k, 0, TAU);
      pen.fill();
    }
  }
  pen.strokeStyle = '#C9CED4';
  pen.strokeRect(0.01 * k, 0.01 * k, w - 0.02 * k, h - 0.02 * k);
  const size = fitFont(pen, 'PULL', 0.1 * k, 0.03 * k, FACE, 700, 1);
  text(pen, 'PULL', 0.11 * k, (top + 0.15) * k, { font: `700 ${size}px ${FACE}`, color: '#2B3038', align: 'center', base: 'middle', track: '1px' });
}

// The hatch leaf's inner face (frame 22): bare aluminium in wedge panels radiating from the latch
// hub, ribs between them, a ring round the hub, a dark rim round the edge.
function innerFace(pen, w, h) {
  const k = w / (LEAF.w - 0.1);
  const cx = w / 2;
  const cy = (CY + (LEAF.h - 0.1) / 2 - HUB) * k;
  pen.fillStyle = '#C9CDD1';
  pen.fillRect(0, 0, w, h);
  const far = Math.hypot(w, h) * 1.2;
  for (let i = 0; i < 20; i += 1) {
    const a0 = (i / 20) * TAU;
    const a1 = ((i + 1) / 20) * TAU;
    pen.fillStyle = i % 2 ? '#BEC3C8' : '#D3D7DB';
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.sin(a0) * far, cy - Math.cos(a0) * far);
    pen.lineTo(cx + Math.sin(a1) * far, cy - Math.cos(a1) * far);
    pen.closePath();
    pen.fill();
  }
  pen.strokeStyle = '#9AA0A6';
  pen.lineWidth = Math.max(1, 0.006 * k);
  for (let i = 0; i < 20; i += 1) {
    const a = (i / 20) * TAU;
    pen.beginPath();
    pen.moveTo(cx + Math.sin(a) * 0.2 * k, cy - Math.cos(a) * 0.2 * k);
    pen.lineTo(cx + Math.sin(a) * far, cy - Math.cos(a) * far);
    pen.stroke();
  }
  pen.strokeStyle = '#8C9399';
  pen.lineWidth = Math.max(2, 0.012 * k);
  pen.beginPath();
  pen.arc(cx, cy, 0.2 * k, 0, TAU);
  pen.stroke();
  pen.lineWidth = 0.03 * k;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU;
    pen.strokeStyle = i % 2 ? '#F2F2EC' : '#C8322A';
    pen.beginPath();
    pen.arc(cx, cy, 0.225 * k, a - 0.12, a + 0.12);
    pen.stroke();
  }
  pen.strokeStyle = '#2A2E33';
  pen.lineWidth = 0.04 * k;
  pen.strokeRect(0.02 * k, 0.02 * k, w - 0.04 * k, h - 0.04 * k);
  pen.strokeStyle = '#7E858C';
  pen.lineWidth = Math.max(2, 0.008 * k);
  pen.strokeRect(0.044 * k, 0.044 * k, w - 0.088 * k, h - 0.088 * k);
}

// Diamond tread plate, one tile 0.2 m square.
function treadPlate(pen, w, h) {
  pen.fillStyle = '#868D94';
  pen.fillRect(0, 0, w, h);
  const n = 4;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      pen.save();
      pen.translate(((i + 0.5) / n) * w, ((j + 0.5) / n) * h);
      pen.rotate((i + j) % 2 ? PI / 4 : -PI / 4);
      pen.fillStyle = '#5E656C';
      pen.fillRect(-w * 0.09 + 1, -h * 0.022 + 1, w * 0.18, h * 0.044);
      pen.fillStyle = '#C2C7CC';
      pen.fillRect(-w * 0.09, -h * 0.022, w * 0.18, h * 0.044);
      pen.restore();
    }
  }
}

// The cabin carpet: deep blue with a small woven fleck (frame 37), one tile 0.4 m square.
function carpetWeave(pen, w, h) {
  pen.fillStyle = COLOURS.carpet;
  pen.fillRect(0, 0, w, h);
  const n = 10;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const x = ((i + 0.5) / n) * w;
      const y = ((j + 0.5) / n) * h;
      pen.fillStyle = (i + j) % 2 ? '#4C6190' : '#26344F';
      pen.fillRect(x - 1.5, y - 1.5, 3, 3);
      if (hash(i * 31 + j) > 0.7) {
        pen.fillStyle = '#5A6E9A';
        pen.fillRect(x + w / n / 2 - 1, y - 1, 2, 2);
      }
    }
  }
}

// The materials of this file, made once and shared by both leaves and the room.
let paint = null;
function paints() {
  if (paint) return paint;
  paint = {
    white: std(HULL.white, { rough: 0.55 }),
    metal: std(HULL.metal, { rough: 0.4, metal: 0.6 }),
    glass: std('#2E4658', { rough: 0.12, metal: 0.55 }),
    pocket: std('#16191D', { rough: 0.8 }),
    outer: drawn(LEAF.w - 0.1, LEAF.h - 0.1, 300, outerFace, { rough: 0.55 }),
    inner: drawn(LEAF.w - 0.1, LEAF.h - 0.1, 300, innerFace, { rough: 0.45, metal: 0.35 }),
    tread: drawn(0.2, 0.2, 320, treadPlate, { rough: 0.45, metal: 0.55, repeat: [(PORCH_DECK.x[1] - PORCH_DECK.x[0]) / 0.2, (PORCH_DECK.z[1] - PORCH_DECK.z[0]) / 0.2] }),
    carpet: drawn(0.4, 0.4, 320, carpetWeave, { rough: 0.95, repeat: [(A.x[1] - A.x[0]) / 0.4, (A.z[0] - A.z[1]) / 0.4] }),
    net: std('#A3202C', { rough: 0.85 }),
    cloth: std('#E3E1D9', { rough: 0.95 }),
    shell: std('#F1F0EA', { rough: 0.35 }),
    boot: std('#4A5058', { rough: 0.8 }),
    visor: std(HULL.foil, { rough: 0.2, metal: 0.8 }),
    bag: std('#2A4C9C', { rough: 0.9 }),
    strap: std('#D8642A', { rough: 0.85 }),
    hose: std('#C2462C', { rough: 0.7 }),
    cable: std('#E8E8E2', { rough: 0.7 }),
    case: std(HULL.orange, { rough: 0.6 }),
    patch: std(HULL.navy, { rough: 0.8 }),
  };
  return paint;
}

///////////////
// Shapes
///////////////

// A round rod from a to b, open-ended, `sides` round: a rung, a rail, a hose. Returns the mesh.
const RODS = new Map();
function rod(parent, a, b, r, material, sides = 6) {
  if (!RODS.has(sides)) RODS.set(sides, new THREE.CylinderGeometry(1, 1, 1, sides, 1, true));
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const made = new THREE.Mesh(RODS.get(sides), material);
  made.scale.set(r, from.distanceTo(to), r);
  made.position.copy(from).lerp(to, 0.5);
  made.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  parent.add(made);
  return made;
}

// A rod along the points, piece by piece.
function run(parent, points, r, material, sides = 6) {
  for (let i = 0; i < points.length - 1; i += 1) rod(parent, points[i], points[i + 1], r, material, sides);
}

// A wall panel in an x-y plane from x0 to x1 and y0 to y1, `deep` thick, with an opening let into
// its foot: from the floor up to `top`, `w` wide round x, its top corners rounded to r. The back
// is on z; the panel stands out toward +z. A hatch's surround.
function arch(parent, [x0, x1], [y0, y1], { x, w, top, r }, deep, material, z) {
  const [hx0, hx1] = [x - w / 2, x + w / 2];
  const shape = new THREE.Shape();
  shape.moveTo(x0, y0);
  shape.lineTo(hx0, y0);
  shape.lineTo(hx0, top - r);
  shape.quadraticCurveTo(hx0, top, hx0 + r, top);
  shape.lineTo(hx1 - r, top);
  shape.quadraticCurveTo(hx1, top, hx1, top - r);
  shape.lineTo(hx1, y0);
  shape.lineTo(x1, y0);
  shape.lineTo(x1, y1);
  shape.lineTo(x0, y1);
  shape.closePath();
  const made = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: 4 }), material);
  made.position.z = z;
  parent.add(made);
  return made;
}

// A flat drawn face, w by h, at (x, y, z), turned by ry about y. Returns the mesh.
function face(parent, w, h, material, x, y, z, ry = 0) {
  const made = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  made.position.set(x, y, z);
  made.rotation.y = ry;
  parent.add(made);
  return made;
}

///////////////
// Joining
///////////////

// The meshes under `group` that never move relative to it, joined into one mesh for each
// material, so the hatch and the room are drawn in a few calls. A group marked `moves`, a mesh
// with a name (a control's part) or one that is a window is left as it is.
function join(group) {
  group.updateMatrixWorld(true);
  const base = group.matrixWorld.clone().invert();
  const heaps = new Map();
  const visit = (node) => {
    for (const child of node.children) {
      if (child.userData.moves) continue;
      if (child.isMesh && !child.name && !child.userData.outside && !child.children.length && child.material.visible !== false) {
        if (!heaps.has(child.material)) heaps.set(child.material, []);
        heaps.get(child.material).push(child);
      } else {
        visit(child);
      }
    }
  };
  visit(group);
  for (const [material, list] of heaps) {
    if (list.length < 2) continue;
    const pieces = list.map((mesh) => {
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      geometry.applyMatrix4(base.clone().multiply(mesh.matrixWorld));
      return geometry;
    });
    const count = pieces.reduce((sum, g) => sum + g.attributes.position.count, 0);
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    let at = 0;
    for (const g of pieces) {
      position.set(g.attributes.position.array, at * 3);
      if (g.attributes.normal) normal.set(g.attributes.normal.array, at * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, at * 2);
      at += g.attributes.position.count;
      g.dispose();
    }
    for (const mesh of list) mesh.parent.remove(mesh);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.computeBoundingSphere();
    group.add(new THREE.Mesh(geometry, material));
  }
}

///////////////
// The hatch leaf
///////////////

// The words on the leaf's inner face (frame 22): how to close the hatch.
function closing(pen, w, h) {
  pen.fillStyle = '#F2F2EC';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#14171C';
  pen.lineWidth = Math.max(2, h * 0.025);
  pen.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9);
  const title = fitFont(pen, 'CLOSING HATCH', w * 0.82, h * 0.17, FACE, 700, 1);
  text(pen, 'CLOSING HATCH', w / 2, h * 0.2, { font: `700 ${title}px ${FACE}`, color: '#14171C', align: 'center', base: 'middle', track: '1px' });
  pen.fillStyle = '#14171C';
  pen.fillRect(w * 0.09, h * 0.32, w * 0.82, Math.max(1, h * 0.012));
  const lines = ['1  SEAT LEAF ON SEAL', '2  LEVER DOWN TO LATCH', '3  CHECK ALL ARMS ENGAGED', '4  SEALED LAMP GREEN'];
  const size = Math.min(...lines.map((line) => fitFont(pen, line, w * 0.8, h * 0.1, FACE, 600, 0)));
  lines.forEach((line, i) => text(pen, line, w * 0.1, h * (0.44 + i * 0.14), { font: `600 ${size}px ${FACE}`, color: '#14171C', base: 'middle' }));
}

// The hatch leaf, hung on its outboard edge: built in a hinge group at that edge, the leaf running
// back toward -x. Its outer face: a raised rounded frame round the edge, riveted seams, the round
// viewport, a recessed handle, the hinge knuckles. Its inner face (frame 22): a dark rim, wedge
// panels round the latch hub, radial latch arms from the hub to latches at the rim, a yellow grab
// handle top and bottom, the latch lever and two CLOSING HATCH placards. The hub and the lever
// turn as it unlatches. With `room` it is the room's own copy, and its viewport is a window.
function leaf(parent, { edge, rim }, room = false) {
  const door = hinge(parent, HATCH.x + HATCH.half + OUT, 0, BLOCK.front);
  const p = paints();
  const { handle, frame: black } = surfaces();
  plate(door, LEAF.w, LEAF.h, HATCH.corner, LEAF.deep, edge, CX, CY, BACK);

  // The outer face.
  face(door, LEAF.w - 0.1, LEAF.h - 0.1, p.outer, CX, CY, FRONT + 0.001);
  frame(door, LEAF.w - 0.1, LEAF.h - 0.1, HATCH.corner - 0.05, 0.05, 0.016, rim, CX, CY, FRONT);
  frame(door, 0.17, 0.17, 0.085, 0.03, 0.018, black, CX, HUB, FRONT);
  const outPane = new THREE.Mesh(new THREE.CircleGeometry(0.086, 16), p.glass);
  outPane.position.set(CX, HUB, FRONT + 0.004);
  door.add(outPane);
  box(door, 0.09, 0.24, 0.008, p.pocket, CX - 0.25, CY + 0.02, FRONT + 0.004, false);
  box(door, 0.022, 0.17, 0.018, p.metal, CX - 0.25, CY + 0.02, FRONT + 0.012, false);
  for (const y of [2.3, 3.4]) rod(door, [0, y - 0.1, 0], [0, y + 0.1, 0], 0.024, p.metal, 8);

  // The inner face.
  face(door, LEAF.w - 0.1, LEAF.h - 0.1, p.inner, CX, CY, BACK - 0.001, PI);
  const inPane = new THREE.Mesh(new THREE.CircleGeometry(0.088, 16), p.glass);
  inPane.position.set(CX, HUB, BACK - 0.004);
  inPane.rotation.y = PI;
  if (room) inPane.userData.outside = 'window';
  door.add(inPane);

  // The latch arms, from the hub out to a latch at the rim; the placards sit between them.
  const reach = { x: LEAF.w / 2 - 0.1, up: CY + LEAF.h / 2 - 0.1 - HUB, down: HUB - (CY - LEAF.h / 2 + 0.1) };
  for (let i = 0; i < 10; i += 1) {
    const a = ((i + 0.5) / 10) * TAU;
    const [dx, dy] = [Math.sin(a), Math.cos(a)];
    const t = Math.min(reach.x / Math.max(1e-6, Math.abs(dx)), (dy > 0 ? reach.up : reach.down) / Math.max(1e-6, Math.abs(dy)));
    const long = t - 0.06 - 0.17;
    const arm = box(door, 0.026, long, 0.014, p.metal, CX + dx * (0.17 + long / 2), HUB + dy * (0.17 + long / 2), BACK - 0.012, false);
    arm.rotation.z = -a;
    const latch = box(door, 0.07, 0.045, 0.03, black, CX + dx * (t - 0.03), HUB + dy * (t - 0.03), BACK - 0.016, false);
    latch.rotation.z = -a;
  }
  for (const y of [CY + LEAF.h / 2 - 0.17, CY - LEAF.h / 2 + 0.24]) {
    rod(door, [CX - 0.13, y, BACK - 0.048], [CX + 0.13, y, BACK - 0.048], 0.012, handle, 6);
    for (const s of [-1, 1]) box(door, 0.024, 0.024, 0.048, handle, CX + s * 0.13, y, BACK - 0.024, false);
  }
  sign(door, 0.15, 0.1, closing, { x: CX - 0.176, y: HUB + 0.243, z: BACK - 0.003, ry: PI, ppm: 1600, fog: false });
  sign(door, 0.15, 0.1, closing, { x: CX + 0.247, y: HUB - 0.34, z: BACK - 0.003, ry: PI, ppm: 1600, fog: false });

  // The hub, a ring round the viewport with lugs on it, and the latch lever beside it: both turn.
  const hub = new THREE.Group();
  hub.position.set(CX, HUB, BACK);
  hub.userData.moves = true;
  door.add(hub);
  frame(hub, 0.18, 0.18, 0.09, 0.07, 0.026, p.metal, 0, 0, -0.026);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + PI / 4;
    const lug = box(hub, 0.05, 0.026, 0.016, black, Math.sin(a) * 0.125, Math.cos(a) * 0.125, -0.033, false);
    lug.rotation.z = -a;
  }
  const lever = new THREE.Group();
  lever.position.set(CX - 0.27, HUB - 0.3, BACK);
  lever.userData.moves = true;
  door.add(lever);
  const boss = cyl(lever, 0.028, 0.028, 0.02, black, 0, 0, -0.01, 10, false);
  boss.rotation.x = PI / 2;
  box(lever, 0.03, 0.2, 0.018, handle, 0, -0.1, -0.03, false);
  box(lever, 0.045, 0.05, 0.026, black, 0, -0.19, -0.034, false);

  door.userData.turns = { hub, lever };
  join(door);
  return door;
}

// The hub and the lever as the hatch unlatches, k from 0 latched to 1.
function unlatch(door, k) {
  const turns = door?.userData.turns;
  if (!turns) return;
  turns.hub.rotation.z = -0.5 * k;
  turns.lever.rotation.z = 1.4 * k;
}

///////////////
// Outside
///////////////

// The hatch's frame on the bulkhead's face with its hinge knuckles, the leaf, the porch with its
// tread plate and rail and the ladder hung from its front edge, the amber lamp over the hatch and
// the floodlight over the porch. Everything moving is at rest shut: the leaf home, the porch in,
// the ladder folded under it out of sight, the floodlight dark.
export function outside(g, m) {
  const p = paints();
  const { frame: black, handle } = surfaces();
  const fixed = new THREE.Group();
  g.add(fixed);
  const top = DECK.main + HATCH.high;
  frame(fixed, HATCH.half * 2, HATCH.high, HATCH.corner, 0.07, 0.04, black, HATCH.x, CY, BLOCK.front);
  for (const y of [2.3, 3.4]) {
    for (const s of [-1, 1]) rod(fixed, [HATCH.x + HATCH.half, y + s * 0.11, BLOCK.front], [HATCH.x + HATCH.half, y + s * 0.19, BLOCK.front], 0.024, p.metal, 8);
    box(fixed, 0.07, 0.36, 0.012, black, HATCH.x + HATCH.half + 0.055, y, BLOCK.front + 0.046, false);
  }
  const door = leaf(g, { edge: m.hull, rim: m.plate });

  // The amber lamp over the hatch that shows the way in, under its hood.
  box(fixed, 0.34, 0.08, 0.06, black, HATCH.x, top + 0.12, BLOCK.front + 0.03, false);
  box(fixed, 0.38, 0.016, 0.1, black, HATCH.x, top + 0.168, BLOCK.front + 0.05, false);
  box(fixed, 0.28, 0.05, 0.02, lit(LAMPS.amber), HATCH.x, top + 0.12, BLOCK.front + 0.066, false);
  glow(fixed, LAMPS.amber, 0.8, HATCH.x, top + 0.12, BLOCK.front + 0.12, 0.6);

  // The porch floodlight on the bulkhead beside it, tilted down at the porch: lit while the doors
  // are open.
  const fx = HATCH.x + 0.33;
  box(fixed, 0.05, 0.05, 0.1, black, fx, top + 0.37, BLOCK.front + 0.05, false);
  const head = new THREE.Group();
  head.position.set(fx, top + 0.31, BLOCK.front + 0.1);
  head.rotation.x = -0.55;
  fixed.add(head);
  box(head, 0.18, 0.08, 0.14, m.dark, 0, 0, 0, false);
  box(head, 0.2, 0.012, 0.16, black, 0, 0.046, 0, false);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), p.glass);
  lens.position.set(0, -0.041, 0);
  lens.rotation.x = PI / 2;
  head.add(lens);
  const flood = new THREE.Group();
  flood.userData.moves = true;
  head.add(flood);
  const beam = new THREE.Mesh(new THREE.CircleGeometry(0.058, 12), lit(LAMPS.strip));
  beam.position.set(0, -0.043, 0);
  beam.rotation.x = PI / 2;
  flood.add(beam);
  glow(flood, LAMPS.strip, 0.9, 0, -0.1, 0.02, 0.55);
  join(fixed);

  // The porch: a landing with a diamond tread plate and a yellow nosing, sliding out of the
  // bulkhead under the sill on two channels, a rail along its inboard side and a grab post at its
  // outboard front corner, clear of the open leaf.
  const porch = new THREE.Group();
  g.add(porch);
  const [x0, x1] = PORCH_DECK.x;
  const [z0, z1] = PORCH_DECK.z;
  const y = PORCH_DECK.y;
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  box(porch, x1 - x0, 0.06, z1 - z0, m.plate, mx, y - 0.03, mz, false);
  const tread = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 0.02, z1 - z0 - 0.02), p.tread);
  tread.rotation.x = -PI / 2;
  tread.position.set(mx, y + 0.001, mz);
  porch.add(tread);
  box(porch, x1 - x0 - 0.02, 0.006, 0.05, handle, mx, y + 0.004, z1 - 0.035, false);
  for (const x of [x0 + 0.015, x1 - 0.015]) box(porch, 0.03, 0.1, z1 - z0, m.dark, x, y - 0.08, mz, false);
  for (const x of [mx - 0.2, mx + 0.2]) box(porch, 0.05, 0.05, z1 - z0 - 0.06, m.dark, x, y - 0.085, mz, false);
  const rx = x0 + 0.03;
  for (const z of [z0 + 0.1, z1 - 0.06]) {
    rod(porch, [rx, y, z], [rx, y + 1.0, z], 0.018, handle);
    box(porch, 0.06, 0.012, 0.06, m.dark, rx, y + 0.006, z, false);
  }
  rod(porch, [rx, y + 1.0, z0 + 0.1], [rx, y + 1.0, z1 - 0.06], 0.018, handle);
  rod(porch, [rx, y + 0.5, z0 + 0.1], [rx, y + 0.5, z1 - 0.06], 0.014, handle);
  const gx = x1 - 0.1;
  rod(porch, [gx, y, z1 - 0.06], [gx, y + 1.0, z1 - 0.06], 0.018, handle);
  rod(porch, [gx, y + 1.0, z1 - 0.06], [gx, y + 1.0, z1 - 0.3], 0.018, handle);
  box(porch, 0.06, 0.012, 0.06, m.dark, gx, y + 0.006, z1 - 0.06, false);

  // The ladder, hung on the porch's front edge: built as it stands once down, its rails from the
  // deck to the porch, round rungs at rungAt(k) in the middle of their treads, foot pads and
  // brackets at its head; then folded up under the porch.
  const pivot = [(LADDER.x[0] + LADDER.x[1]) / 2, PORCH_DECK.y - 0.08, LADDER.head];
  const ladder = hinge(porch, ...pivot);
  ladder.userData.moves = true;
  const local = ([x, yy, z]) => [x - pivot[0], yy - pivot[1], z - pivot[2]];
  for (const x of LADDER.x) {
    bar(ladder, local([x, 0.02, LADDER.foot]), local([x, PORCH_DECK.y - 0.06, LADDER.head]), 0.032, m.accent);
    box(ladder, 0.08, 0.02, 0.14, m.dark, ...local([x, 0.01, LADDER.foot]), false);
    box(ladder, 0.05, 0.06, 0.06, m.dark, ...local([x, PORCH_DECK.y - 0.08, LADDER.head + 0.02]), false);
  }
  for (let k = 1; k < LADDER.risers; k += 1) {
    const [z, yy] = rungAt(k);
    rod(ladder, local([LADDER.x[0], yy - 0.017, z]), local([LADDER.x[1], yy - 0.017, z]), 0.017, m.plate);
  }
  join(ladder);
  join(porch);

  const parts = { door, porch, ladder, flood, state: { ajar: -1 } };
  doors(0, parts);
  return parts;
}

// The way in as the doors open (ajar 0 shut to 1 open) or shut: the hatch unlatches (its hub and
// lever turn) and swings out until it lies against the port prong, the porch slides out under the
// sill, and the ladder swings down from the porch's front edge to the deck; the floodlight is lit
// while any of it is open. Shutting runs it backward. The room's side of the hatch, if the room
// is built, swings and unlatches with it.
export function doors(ajar, parts, room) {
  const swing = HATCH.swing * between(ajar, ...TIMING.swing);
  const latch = between(ajar, ...TIMING.latch);
  if (room?.door) {
    room.door.rotation.y = swing;
    unlatch(room.door, latch);
  }
  if (!parts?.state || parts.state.ajar === ajar) return;
  parts.state.ajar = ajar;
  parts.door.rotation.y = swing;
  unlatch(parts.door, latch);
  const out = between(ajar, ...TIMING.porch);
  parts.porch.position.z = STOW.porch * (1 - out);
  parts.porch.visible = out > 0.001;
  parts.ladder.rotation.x = STOW.ladder * (1 - between(ajar, ...TIMING.ladder));
  if (parts.flood) parts.flood.visible = ajar > 0.001;
}

// Where the ladder's feet stand once the doors are open, in the hull: for the tests.
export function ladderFoot(parts) {
  parts.ladder.updateWorldMatrix(true, true);
  const bounds = new THREE.Box3().setFromObject(parts.ladder, true);
  return { y: bounds.min.y, z: bounds.max.z };
}

///////////////
// The airlock's walls and fittings
///////////////

// The walls by name: the plane each lies in (x, z or y = at) and which way it faces into the room.
// Along a wall, u runs along z (side walls) or x (end walls and the ceiling), and v up (along z
// for the ceiling).
const SIDES = {
  inboard: { axis: 'x', at: WALL.inboard, dir: 1 },
  outboard: { axis: 'x', at: WALL.outboard, dir: -1 },
  fore: { axis: 'z', at: WALL.fore, dir: -1 },
  aft: { axis: 'z', at: WALL.aft, dir: 1 },
  roof: { axis: 'y', at: ROOF, dir: -1 },
};

// One slab on a wall from u0 to u1 and v0 to v1, `deep` thick, standing out from `from` off the
// wall's plane, with `gap` left round it: a padded panel, a kick strip, a backing.
function slab(parent, side, [u0, u1], [v0, v1], deep, material, { gap = 0, from = 0 } = {}) {
  const s = SIDES[side];
  const [a, b] = [Math.min(u0, u1) + gap / 2, Math.max(u0, u1) - gap / 2];
  const [c, d] = [Math.min(v0, v1) + gap / 2, Math.max(v0, v1) - gap / 2];
  const [u, v, off] = [(a + b) / 2, (c + d) / 2, s.at + s.dir * (from + deep / 2)];
  if (s.axis === 'x') return box(parent, deep, d - c, b - a, material, off, v, u, false);
  if (s.axis === 'z') return box(parent, b - a, d - c, deep, material, u, v, off, false);
  return box(parent, b - a, deep, d - c, material, u, off, v, false);
}

// The white padded liner over a wall: a panel in every cell of the cuts along it (us) and up it
// (vs), with a seam between each two.
function liner(parent, side, us, vs) {
  const { liner: pad } = surfaces();
  for (let i = 0; i < us.length - 1; i += 1) {
    for (let j = 0; j < vs.length - 1; j += 1) slab(parent, side, [us[i], us[i + 1]], [vs[j], vs[j + 1]], PAD.deep, pad, { gap: PAD.gap });
  }
}

// A blue bag hung overhead (frame 23): the bag, two orange straps round it, its label and the
// strap it hangs by.
function bag(parent, [x, y, z], [w, h, d]) {
  const p = paints();
  box(parent, w, h, d, p.bag, x, y, z, false);
  for (const s of [-1, 1]) box(parent, w + 0.012, h + 0.012, 0.035, p.strap, x, y, z + s * d * 0.28, false);
  box(parent, 0.006, h * 0.4, d * 0.3, p.cloth, x + w / 2 + 0.003, y, z, false);
  box(parent, 0.025, ROOF - (y + h / 2), 0.025, p.strap, x, (ROOF + y + h / 2) / 2, z, false);
}

// A survey gear set stowed upright in its frame against the outboard wall, its middle at z
// (frame 23): a blue back panel, two aluminium uprights, a shelf with the helmet and an orange
// instrument case on it, a boot tray, and the dry suit hung on its hanger with its harness, red
// bands and a patch.
function gear(parent, z) {
  const p = paints();
  const { hatch: blue, rack, handle, red } = surfaces();
  const [front, back] = [BAY.front, WALL.outboard - 0.025];
  const deep = back - front;
  const mid = (front + back) / 2;
  slab(parent, 'outboard', [z - BAY.half, z + BAY.half], [FLOOR, ROOF], 0.025, blue);
  for (const s of [-1, 1]) rod(parent, [front, FLOOR, z + s * BAY.half], [front, ROOF, z + s * BAY.half], 0.016, rack, 8);
  box(parent, deep, 0.02, BAY.half * 2 - 0.02, rack, mid, BAY.shelf, z, false);
  box(parent, 0.02, 0.05, BAY.half * 2 - 0.02, rack, front + 0.01, BAY.shelf + 0.025, z, false);
  box(parent, deep, 0.03, BAY.half * 2 - 0.02, rack, mid, FLOOR + 0.015, z, false);

  // The dry suit on its hanger, its front toward the aisle: a rounded torso flattened front to
  // back, round arms and legs with red bands, gloves, a metal waist ring and the harness.
  const sx = 2.82;
  const flat = (mesh, k) => mesh.scale.set(k, 1, 1);
  rod(parent, [sx, 3.52, z - 0.24], [sx, 3.52, z + 0.24], 0.01, rack);
  box(parent, 0.015, 0.08, 0.015, rack, sx, 3.57, z, false);
  const shoulders = cyl(parent, 0.075, 0.075, 0.44, p.cloth, sx, 3.4, z, 8, false);
  shoulders.rotation.x = PI / 2;
  flat(cyl(parent, 0.19, 0.17, 0.62, p.cloth, sx, 3.1, z, 12, false), 0.5);
  flat(cyl(parent, 0.172, 0.172, 0.04, p.metal, sx, 2.8, z, 12, false), 0.55);
  flat(cyl(parent, 0.17, 0.17, 0.08, p.cloth, sx, 2.76, z, 12, false), 0.55);
  for (const s of [-1, 1]) {
    cyl(parent, 0.062, 0.056, 0.6, p.cloth, sx, 3.08, z + s * 0.235, 8, false);
    cyl(parent, 0.066, 0.066, 0.03, red, sx, 2.86, z + s * 0.235, 8, false);
    ball(parent, 0.055, p.boot, sx - 0.01, 2.74, z + s * 0.235, 8, 6, false);
    cyl(parent, 0.085, 0.072, 0.76, p.cloth, sx, 2.39, z + s * 0.085, 8, false);
    cyl(parent, 0.082, 0.082, 0.035, red, sx, 2.3, z + s * 0.085, 8, false);
    box(parent, 0.008, 0.58, 0.04, handle, sx - 0.088, 3.1, z + s * 0.07, false);
    box(parent, 0.24, 0.12, 0.11, p.boot, sx - 0.03, FLOOR + 0.09, z + s * 0.085, false);
  }
  box(parent, 0.008, 0.05, 0.26, handle, sx - 0.088, 2.9, z, false);
  box(parent, 0.012, 0.06, 0.06, p.metal, sx - 0.094, 2.9, z, false);
  box(parent, 0.006, 0.07, 0.09, p.patch, sx - 0.083, 3.27, z - 0.1, false);

  // The helmet with its gold visor toward the aisle, its neck ring on the shelf, and the case.
  const hz = z - 0.08;
  ball(parent, 0.13, p.shell, sx, BAY.shelf + 0.14, hz, 12, 8, false);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.134, 10, 5, -0.95, 1.9, 1.0, 0.85), p.visor);
  visor.position.set(sx, BAY.shelf + 0.14, hz);
  parent.add(visor);
  cyl(parent, 0.09, 0.09, 0.03, p.metal, sx, BAY.shelf + 0.025, hz, 10, false);
  box(parent, 0.2, 0.12, 0.15, p.case, sx + 0.04, BAY.shelf + 0.07, z + 0.18, false);
  box(parent, 0.012, 0.03, 0.06, p.metal, sx - 0.064, BAY.shelf + 0.09, z + 0.18, false);
}

// The cycle panel's face: its title, the pressure gauge, the lamp labels and the switches. The
// three lamps themselves are lit chips in front of it, at LAMP across and LAMPY down.
const LAMP = [0.2, 0.5, 0.8];
const LAMPY = 0.6;
function cyclePanel(pen, w, h) {
  pen.fillStyle = '#7E858C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2A2E33';
  pen.fillRect(0, 0, w, h * 0.12);
  const title = fitFont(pen, 'AIRLOCK CYCLE', w * 0.9, h * 0.07, FACE, 700, 1);
  text(pen, 'AIRLOCK CYCLE', w / 2, h * 0.06, { font: `700 ${title}px ${FACE}`, color: '#F2F2EC', align: 'center', base: 'middle', track: '1px' });
  // The gauge.
  const [gx, gy, gr] = [w * 0.32, h * 0.33, w * 0.18];
  pen.fillStyle = '#101214';
  pen.beginPath();
  pen.arc(gx, gy, gr * 1.15, 0, TAU);
  pen.fill();
  pen.fillStyle = '#F0F0E8';
  pen.beginPath();
  pen.arc(gx, gy, gr, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#14171C';
  pen.lineWidth = Math.max(1, w * 0.006);
  for (let i = 0; i <= 10; i += 1) {
    const a = -PI * 1.25 + (i / 10) * PI * 1.5;
    pen.beginPath();
    pen.moveTo(gx + Math.cos(a) * gr * 0.78, gy + Math.sin(a) * gr * 0.78);
    pen.lineTo(gx + Math.cos(a) * gr * 0.93, gy + Math.sin(a) * gr * 0.93);
    pen.stroke();
  }
  pen.fillStyle = '#2E9E58';
  pen.beginPath();
  pen.arc(gx, gy, gr * 0.93, -PI * 0.25 - 0.5, -PI * 0.25);
  pen.arc(gx, gy, gr * 0.8, -PI * 0.25, -PI * 0.25 - 0.5, true);
  pen.fill();
  pen.strokeStyle = '#C8322A';
  pen.lineWidth = Math.max(2, w * 0.012);
  pen.beginPath();
  pen.moveTo(gx, gy);
  pen.lineTo(gx + Math.cos(-PI * 0.42) * gr * 0.8, gy + Math.sin(-PI * 0.42) * gr * 0.8);
  pen.stroke();
  const small = fitFont(pen, 'CABIN PRESS', w * 0.34, h * 0.04, FACE, 700, 0);
  text(pen, 'CABIN PRESS', gx, gy + gr * 1.42, { font: `700 ${small}px ${FACE}`, color: '#F2F2EC', align: 'center', base: 'middle' });
  // Two breakers and a key switch beside the gauge.
  pen.fillStyle = '#1C1F22';
  for (let i = 0; i < 2; i += 1) {
    pen.beginPath();
    pen.arc(w * 0.72, h * (0.22 + i * 0.12), w * 0.04, 0, TAU);
    pen.fill();
  }
  pen.fillStyle = '#D8D8D0';
  pen.fillRect(w * 0.82, h * 0.2, w * 0.1, h * 0.17);
  // The lamps' sockets and their labels.
  const words = ['SEALED', 'CYCLE', 'OPEN'];
  const label = Math.min(...words.map((word) => fitFont(pen, word, w * 0.26, h * 0.04, FACE, 700, 0)));
  words.forEach((word, i) => {
    pen.fillStyle = '#1C1F22';
    pen.fillRect(w * (LAMP[i] - 0.09), h * (LAMPY - 0.045), w * 0.18, h * 0.09);
    text(pen, word, w * LAMP[i], h * (LAMPY + 0.08), { font: `700 ${label}px ${FACE}`, color: '#F2F2EC', align: 'center', base: 'middle' });
  });
  // The switches along the foot.
  const keys = ['VENT', 'EQUAL', 'LOCK'];
  const tag = Math.min(...keys.map((word) => fitFont(pen, word, w * 0.26, h * 0.035, FACE, 700, 0)));
  keys.forEach((word, i) => {
    const x = w * (0.2 + i * 0.3);
    pen.fillStyle = '#2A2E33';
    pen.fillRect(x - w * 0.05, h * 0.78, w * 0.1, h * 0.07);
    pen.fillStyle = '#E4E4DC';
    pen.fillRect(x - w * 0.018, h * (i === 2 ? 0.75 : 0.8), w * 0.036, h * 0.05);
    text(pen, word, x, h * 0.91, { font: `700 ${tag}px ${FACE}`, color: '#F2F2EC', align: 'center', base: 'middle' });
  });
}

// A gauge face: a round dial on a dark plate.
function dial(pen, w, h) {
  pen.fillStyle = '#23272D';
  pen.fillRect(0, 0, w, h);
  const r = w * 0.42;
  pen.fillStyle = '#F0F0E8';
  pen.beginPath();
  pen.arc(w / 2, h / 2, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#14171C';
  pen.lineWidth = Math.max(1, w * 0.015);
  for (let i = 0; i <= 8; i += 1) {
    const a = -PI * 1.25 + (i / 8) * PI * 1.5;
    pen.beginPath();
    pen.moveTo(w / 2 + Math.cos(a) * r * 0.75, h / 2 + Math.sin(a) * r * 0.75);
    pen.lineTo(w / 2 + Math.cos(a) * r * 0.92, h / 2 + Math.sin(a) * r * 0.92);
    pen.stroke();
  }
  pen.strokeStyle = '#C8322A';
  pen.lineWidth = Math.max(2, w * 0.03);
  pen.beginPath();
  pen.moveTo(w / 2, h / 2);
  pen.lineTo(w / 2 + Math.cos(-PI * 0.6) * r * 0.8, h / 2 + Math.sin(-PI * 0.6) * r * 0.8);
  pen.stroke();
}

// The intercom's face: a speaker grille, its name and a press-to-talk key.
function intercom(pen, w, h) {
  pen.fillStyle = '#5B6168';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1C1F22';
  for (let i = 0; i < 6; i += 1) for (let j = 0; j < 6; j += 1) pen.fillRect(w * (0.2 + i * 0.11), h * (0.12 + j * 0.07), w * 0.05, h * 0.03);
  const size = fitFont(pen, 'INTERCOM', w * 0.84, h * 0.08, FACE, 700, 1);
  text(pen, 'INTERCOM', w / 2, h * 0.64, { font: `700 ${size}px ${FACE}`, color: '#F2F2EC', align: 'center', base: 'middle', track: '1px' });
  pen.fillStyle = '#2E9E58';
  pen.fillRect(w * 0.3, h * 0.74, w * 0.4, h * 0.14);
  const key = fitFont(pen, 'TALK', w * 0.34, h * 0.08, FACE, 700, 0);
  text(pen, 'TALK', w / 2, h * 0.81, { font: `700 ${key}px ${FACE}`, color: '#F2F2EC', align: 'center', base: 'middle' });
}

// The checklist clipped to the inboard wall.
function checklist(pen, w, h) {
  pen.fillStyle = '#F4F2EA';
  pen.fillRect(0, 0, w, h);
  const title = fitFont(pen, 'EGRESS CHECKLIST', w * 0.84, h * 0.06, FACE, 700, 1);
  text(pen, 'EGRESS CHECKLIST', w / 2, h * 0.1, { font: `700 ${title}px ${FACE}`, color: '#14171C', align: 'center', base: 'middle', track: '1px' });
  const lines = ['HARNESS ON', 'HELMET LATCHED', 'SURVEY CASE STOWED', 'CABIN PRESS IN GREEN', 'HATCH LEVER UP', 'LADDER DOWN, LOCKED', 'FLOOD ON'];
  const size = Math.min(...lines.map((line) => fitFont(pen, line, w * 0.66, h * 0.04, FACE, 600, 0)));
  pen.strokeStyle = '#14171C';
  pen.lineWidth = Math.max(1, w * 0.008);
  lines.forEach((line, i) => {
    const y = h * (0.22 + i * 0.1);
    pen.strokeRect(w * 0.08, y - h * 0.02, h * 0.04, h * 0.04);
    text(pen, line, w * 0.2, y, { font: `600 ${size}px ${FACE}`, color: '#14171C', base: 'middle' });
  });
}

// How far the net's cords stand out at x, y: most in its middle, where the stowage presses on it;
// and how far a cross cord droops between its ends.
const bulge = (x, y) => Math.sin(((x - NET.x[0]) / (NET.x[1] - NET.x[0])) * PI) * Math.sin(((y - NET.y[0]) / (NET.y[1] - NET.y[0])) * PI);
const droop = (x) => Math.sin(((x - NET.x[0]) / (NET.x[1] - NET.x[0])) * PI);

///////////////
// The airlock
///////////////

// The airlock in its zone, and the bay's face of the inner hatch in the bay's zone. Everything
// that never moves is built in one group and joined; the room's side of the crew hatch swings
// with the hull's (doors), and the cycle panel's lamps follow the doors (idle).
export function build({ zones }) {
  const zone = zones.airlock;
  const mats = surfaces();
  const p = paints();
  const still = new THREE.Group();
  zone.add(still);

  // The deck: blue carpet, two bare seat tracks along it, a sill plate through each hatch.
  const [ax, az] = [(A.x[0] + A.x[1]) / 2, (A.z[0] + A.z[1]) / 2];
  box(still, A.x[1] - A.x[0], 0.04, A.z[0] - A.z[1], p.carpet, ax, FLOOR - 0.02, az, false);
  for (const x of [1.0, 2.0]) {
    box(still, 0.045, 0.008, A.z[0] - A.z[1] - 0.04, mats.track, x, FLOOR + 0.004, az, false);
    box(still, 0.012, 0.004, A.z[0] - A.z[1] - 0.04, mats.dark, x, FLOOR + 0.009, az, false);
  }
  box(still, CREW.w, 0.02, BLOCK.front - WALL.fore, mats.track, CREW.x, FLOOR - 0.005, (BLOCK.front + WALL.fore) / 2, false);
  box(still, INNER.w, 0.02, 0.2, mats.track, INNER.x, FLOOR - 0.005, I.z, false);

  // The ceiling: padded panels, a strip lamp along each long seam, the lamp's fitting in the
  // middle and the one lamp under it.
  slab(still, 'roof', A.x, A.z, 0.02, mats.seam, { from: -0.02 });
  liner(still, 'roof', [A.x[0], 0.9, 2.1, A.x[1]], [A.z[1], -4.0, -3.3, A.z[0]]);
  for (const x of [0.9, 2.1]) box(still, 0.03, 0.012, A.z[0] - A.z[1] - 0.1, mats.lamp, x, ROOF - PAD.deep + 0.004, az, false);
  const [lx, ly, lz] = LAYOUT.lamps.airlock[0];
  box(still, 0.46, 0.02, 0.26, mats.panelDark, lx, ROOF - PAD.deep - 0.01, lz, false);
  box(still, 0.4, 0.008, 0.2, mats.lamp, lx, ROOF - PAD.deep - 0.022, lz, false);
  lamp(still, [lx, ly, lz], LAMPS.strip, { power: 6, distance: 6.5, lens: false });

  // The inboard wall (the galley's, whose far face quarters.js builds): liner over a kick strip,
  // the two handrails, the checklist, and the cycle panel by the inner hatch.
  slab(still, 'inboard', A.z, [FLOOR, ROOF], 0.02, mats.seam, { from: -0.02 });
  slab(still, 'inboard', A.z, [FLOOR, KICK], 0.035, mats.panelDark);
  liner(still, 'inboard', [A.z[1], -4.0, -3.3, A.z[0]], ROWS);
  const rx = WALL.inboard + PAD.deep + 0.06;
  for (const y of RAILS) {
    rod(still, [rx, y, -2.75], [rx, y, -3.85], 0.016, mats.hatch, 8);
    for (const z of [-2.8, -3.3, -3.8]) box(still, 0.06, 0.025, 0.025, mats.hatch, rx - 0.03, y, z, false);
  }
  sign(still, 0.2, 0.28, checklist, { x: WALL.inboard + PAD.deep + 0.002, y: 3.15, z: -3.55, ry: PI / 2, ppm: 900, fog: false });
  box(still, 0.014, 0.03, 0.07, mats.dark, WALL.inboard + PAD.deep + 0.007, 3.29, -3.55, false);
  box(still, 0.03, CYCLE.h + 0.02, CYCLE.w + 0.02, mats.panelDark, CYCLE.x + 0.015, CYCLE.y, CYCLE.z, false);
  sign(still, CYCLE.w, CYCLE.h, cyclePanel, { x: CYCLE.x + 0.031, y: CYCLE.y, z: CYCLE.z, ry: PI / 2, ppm: 600, fog: false });
  const lamps = [LAMPS.green, LAMPS.amber, LAMPS.red].map((colour, i) => {
    const chip = box(zone, 0.012, 0.035, 0.05, basic('#202428', { fog: false }), CYCLE.x + 0.038, CYCLE.y + CYCLE.h / 2 - LAMPY * CYCLE.h, CYCLE.z + CYCLE.w / 2 - LAMP[i] * CYCLE.w, false);
    chip.userData.on = new THREE.Color(colour);
    chip.userData.off = new THREE.Color(colour).multiplyScalar(0.22);
    chip.userData.lit = null;
    return chip;
  });
  const valve = cyl(still, 0.012, 0.012, 0.07, mats.track, CYCLE.x + 0.035, CYCLE.y - CYCLE.h / 2 - 0.09, CYCLE.z, 8, false);
  valve.rotation.z = PI / 2;
  box(still, 0.02, 0.02, 0.13, mats.red, CYCLE.x + 0.07, CYCLE.y - CYCLE.h / 2 - 0.09, CYCLE.z, false);
  hitBox(zone, 'trident-cycle', 0.14, CYCLE.h + 0.06, CYCLE.w + 0.06, CYCLE.x + 0.04, CYCLE.y, CYCLE.z);

  // The outboard wall: liner round the flank window and at either end, the window in its white
  // reveal, the two gear sets either side of it, and the handrails across their fronts.
  slab(still, 'outboard', A.z, [FLOOR, ROOF], 0.02, mats.seam, { from: -0.02 });
  slab(still, 'outboard', A.z, [FLOOR, KICK], 0.035, mats.panelDark);
  const pz = [PORT.z - PORT.w / 2 - 0.06, PORT.z + PORT.w / 2 + 0.06];
  const py = [PORT.y - PORT.h / 2 - 0.06, PORT.y + PORT.h / 2 + 0.06];
  liner(still, 'outboard', [A.z[1], BAYS[1] - BAY.half], ROWS);
  liner(still, 'outboard', [BAYS[0] + BAY.half, A.z[0]], ROWS);
  liner(still, 'outboard', pz, [KICK, py[0]]);
  liner(still, 'outboard', pz, [py[1], ROOF]);
  const reveal = frame(still, PORT.w, PORT.h, PORT.r, 0.06, 0.07, mats.liner);
  reveal.rotation.y = -PI / 2;
  reveal.position.set(WALL.outboard, PORT.y, PORT.z);
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(rounded(PORT.w, PORT.h, PORT.r), 4), mats.glass);
  pane.rotation.y = -PI / 2;
  pane.position.set(WALL.outboard - 0.004, PORT.y, PORT.z);
  pane.userData.outside = 'window';
  zone.add(pane);
  for (const z of BAYS) gear(still, z);
  const ox = BAY.front - 0.05;
  for (const y of RAILS) {
    rod(still, [ox, y, BAYS[0] + BAY.half + 0.05], [ox, y, BAYS[1] - BAY.half], 0.016, mats.hatch, 8);
    for (const z of [BAYS[0] + BAY.half, BAYS[0] - BAY.half, BAYS[1] + BAY.half, BAYS[1] - BAY.half]) box(still, 0.05, 0.025, 0.025, mats.hatch, ox + 0.025, y, z, false);
  }

  // The forward wall and the room's side of the crew hatch: the frame through the bulkhead with
  // its red seal, a blue surround with its placard, the pressure gauge and equalizing valve on the
  // inboard side, the intercom and its handset on the outboard side; and the leaf (frame 22).
  const fore = WALL.fore;
  const cut = [CREW.x - CREW.w / 2 - CREW.band, CREW.x + CREW.w / 2 + CREW.band];
  slab(still, 'fore', [A.x[0], cut[0]], [FLOOR, ROOF], 0.02, mats.seam, { from: -0.02 });
  slab(still, 'fore', [cut[1], A.x[1]], [FLOOR, ROOF], 0.02, mats.seam, { from: -0.02 });
  slab(still, 'fore', [A.x[0], 0.72], [FLOOR, KICK], 0.035, mats.panelDark);
  slab(still, 'fore', [1.98, A.x[1]], [FLOOR, KICK], 0.035, mats.panelDark);
  liner(still, 'fore', [A.x[0], 0.72], ROWS);
  liner(still, 'fore', [1.98, 2.54, A.x[1]], ROWS);
  arch(still, [0.72, 1.98], [FLOOR, ROOF], { x: CREW.x, w: CREW.w + CREW.band * 2, top: DECK.main + CREW.h + CREW.band, r: HATCH.corner + CREW.band }, 0.025, mats.hatch, fore - 0.025);
  for (const s of [-1, 1]) box(still, 0.08, 0.16, 0.02, mats.hatch, CREW.x + s * (CREW.w / 2 + 0.04), FLOOR + 0.08, fore - 0.01, false);
  frame(still, CREW.w, CREW.h, HATCH.corner, CREW.band, BLOCK.front - fore + 0.05, mats.frame, CREW.x, CREW.y, fore - 0.05);
  frame(still, CREW.w, CREW.h, HATCH.corner, 0.018, 0.006, mats.red, CREW.x, CREW.y, fore - 0.056);
  placard(still, 'CREW HATCH', 0.44, 0.08, { x: CREW.x, y: ROOF - 0.1, z: fore - 0.027, ry: PI });
  box(still, 0.16, 0.16, 0.02, mats.panelDark, 0.56, 3.2, fore - PAD.deep - 0.01, false);
  sign(still, 0.13, 0.13, dial, { x: 0.56, y: 3.2, z: fore - PAD.deep - 0.021, ry: PI, ppm: 800, fog: false });
  placard(still, 'HATCH PRESS', 0.26, 0.05, { x: 0.56, y: 3.33, z: fore - PAD.deep - 0.002, ry: PI });
  const stem = cyl(still, 0.014, 0.014, 0.06, mats.track, 0.56, 2.92, fore - PAD.deep - 0.03, 8, false);
  stem.rotation.x = PI / 2;
  box(still, 0.14, 0.022, 0.022, mats.red, 0.56, 2.92, fore - PAD.deep - 0.06, false);
  placard(still, 'EQUALIZE', 0.22, 0.05, { x: 0.56, y: 2.82, z: fore - PAD.deep - 0.002, ry: PI });
  box(still, 0.2, 0.26, 0.03, mats.panelDark, 2.3, 3.15, fore - PAD.deep - 0.015, false);
  sign(still, 0.18, 0.24, intercom, { x: 2.3, y: 3.15, z: fore - PAD.deep - 0.031, ry: PI, ppm: 700, fog: false });
  box(still, 0.06, 0.2, 0.05, mats.dark, 2.48, 3.12, fore - PAD.deep - 0.03, false);
  const coil = [];
  for (let i = 0; i <= 12; i += 1) {
    const a = i * 1.6;
    coil.push([2.48 - 0.07 * (i / 12) + Math.cos(a) * 0.018, 3.0 - 0.22 * Math.sin((i / 12) * PI), fore - PAD.deep - 0.04 + Math.sin(a) * 0.018]);
  }
  coil.push([2.33, 3.02, fore - PAD.deep - 0.03]);
  run(still, coil, 0.006, mats.dark, 4);
  const door = leaf(zone, { edge: p.white, rim: mats.panel }, true);
  door.name = 'trident-hatch-leaf';
  hitBox(zone, 'trident-hatch', 0.9, 1.9, 0.3, HATCH.x, DECK.main + 1.0, BLOCK.fore - 0.1);

  // The aft wall: the inner hatch's frame through the bulkhead, the blue surround (frame 39) with
  // HATCH, EXIT, DECK and TO BAY; outboard of it, the stowage behind the red cargo net (frame 37).
  const aft = WALL.aft;
  const hole = { x: INNER.x, w: INNER.w + INNER.band * 2, top: DECK.main + INNER.h + INNER.band, r: 0.18 };
  arch(still, [A.x[0], 2.0], [FLOOR, ROOF], hole, 0.025, mats.hatch, aft);
  for (const s of [-1, 1]) box(still, 0.08, 0.16, 0.02, mats.hatch, INNER.x + s * (INNER.w / 2 + 0.04), FLOOR + 0.08, aft + 0.01, false);
  frame(still, INNER.w, INNER.h, 0.12, INNER.band, 0.2, mats.rack, INNER.x, INNER.y, I.z - 0.08);
  placard(still, 'HATCH', 0.28, 0.08, { x: INNER.x - 0.25, y: ROOF - 0.11, z: aft + 0.027 });
  placard(still, 'EXIT', 0.28, 0.08, { x: INNER.x + 0.25, y: ROOF - 0.11, z: aft + 0.027 });
  placard(still, 'DECK', 0.3, 0.08, { x: 0.62, y: FLOOR + 0.4, z: aft + 0.027, ground: HULL.navy, ink: '#F2F2EC' });
  placard(still, 'TO BAY', 0.3, 0.08, { x: 0.62, y: FLOOR + 0.28, z: aft + 0.027 });
  slab(still, 'aft', [2.0, A.x[1]], [FLOOR, ROOF], 0.02, mats.panelDark);
  const stow = [[2.32, FLOOR + 0.2, 0.5, 0.3, p.cloth], [2.78, FLOOR + 0.55, 0.42, 0.34, p.bag], [2.3, FLOOR + 0.75, 0.38, 0.22, p.case], [2.72, FLOOR + 1.12, 0.5, 0.4, p.cloth], [2.34, FLOOR + 1.36, 0.42, 0.3, p.bag], [2.78, FLOOR + 1.62, 0.4, 0.24, mats.handle]];
  for (const [x, y, w, h, material] of stow) box(still, w, h, 0.14, material, x, y, aft + 0.09, false);
  for (let i = 0; i <= 5; i += 1) {
    const x = NET.x[0] + ((NET.x[1] - NET.x[0]) * i) / 5;
    const pts = [0, 0.25, 0.5, 0.75, 1].map((f) => NET.y[0] + (NET.y[1] - NET.y[0]) * f).map((y) => [x, y, NET.z + 0.012 * bulge(x, y)]);
    for (let k = 0; k < pts.length - 1; k += 1) bar(still, pts[k], pts[k + 1], i % 5 ? 0.016 : 0.026, p.net);
  }
  for (let j = 0; j <= 7; j += 1) {
    const y = NET.y[0] + ((NET.y[1] - NET.y[0]) * j) / 7;
    const pts = [0, 0.5, 1].map((f) => NET.x[0] + (NET.x[1] - NET.x[0]) * f).map((x) => [x, y - 0.02 * droop(x), NET.z + 0.012 * bulge(x, y)]);
    for (let k = 0; k < pts.length - 1; k += 1) bar(still, pts[k], pts[k + 1], j % 7 ? 0.016 : 0.026, p.net);
  }
  for (const x of NET.x) for (const y of NET.y) box(still, 0.04, 0.04, 0.03, p.metal, x, y, NET.z - 0.005, false);

  // Overhead: two blue bags, the red hose across the outboard side and a run of cables.
  bag(still, [0.66, 3.88, -3.05], [0.32, 0.26, 0.5]);
  bag(still, [0.66, 3.88, -4.4], [0.32, 0.26, 0.42]);
  const hose = [[2.8, 3.97, -2.66], [2.36, 3.87, -3.25], [2.3, 3.87, -3.95], [2.7, 3.97, -4.62]];
  run(still, hose, 0.042, p.hose, 8);
  for (let i = 0; i < hose.length - 1; i += 1) {
    const [a, b] = [new THREE.Vector3(...hose[i]), new THREE.Vector3(...hose[i + 1])];
    const n = Math.floor(a.distanceTo(b) / 0.11);
    for (let k = 1; k < n; k += 1) rod(still, a.clone().lerp(b, k / n).toArray(), a.clone().lerp(b, (k + 0.18) / n).toArray(), 0.05, p.hose, 8);
  }
  for (const x of [1.04, 1.08]) run(still, [[x, ROOF - PAD.deep - 0.01, -2.66], [x, 3.95, -3.6], [x, ROOF - PAD.deep - 0.01, -4.62]], 0.009, p.cable);
  for (const z of [-2.7, -4.58]) box(still, 0.1, 0.02, 0.03, mats.dark, 1.06, ROOF - PAD.deep - 0.012, z, false);

  join(still);

  // The bay's face of the inner hatch, in the bay's zone: the blue surround and its placards, read
  // from the bay.
  const bay = new THREE.Group();
  zones.bay.add(bay);
  arch(bay, [0.5, 2.1], [FLOOR, ROOF - 0.02], hole, 0.025, mats.hatch, BAYFACE - 0.025);
  for (const s of [-1, 1]) box(bay, 0.08, 0.16, 0.02, mats.hatch, INNER.x + s * (INNER.w / 2 + 0.04), FLOOR + 0.08, BAYFACE - 0.01, false);
  placard(bay, 'HATCH', 0.28, 0.08, { x: INNER.x + 0.25, y: ROOF - 0.12, z: BAYFACE - 0.027, ry: PI });
  placard(bay, 'EXIT', 0.28, 0.08, { x: INNER.x - 0.25, y: ROOF - 0.12, z: BAYFACE - 0.027, ry: PI });
  placard(bay, 'DECK', 0.3, 0.08, { x: 0.68, y: FLOOR + 0.4, z: BAYFACE - 0.027, ry: PI, ground: HULL.navy, ink: '#F2F2EC' });
  placard(bay, 'TO AIRLOCK', 0.3, 0.08, { x: 0.68, y: FLOOR + 0.28, z: BAYFACE - 0.027, ry: PI });
  join(bay);

  return { door, lamps };
}

export const controls = [
  { id: 'trident-hatch', part: 'trident-hatch', kind: 'hatch', act: 'doors', label: 'Crew hatch: open or shut' },
  { id: 'trident-cycle', part: 'trident-cycle', kind: 'panel', act: 'doors', label: 'Airlock cycle: open or shut the crew hatch' },
];

// The cycle panel's lamps follow the doors: green while the hatch is shut and sealed, amber
// blinking while it moves, red once it stands open.
export function idle(t, parts, drive = {}) {
  const lamps = parts?.lamps;
  if (!lamps) return;
  const ajar = drive.ajar ?? 0;
  const states = [ajar <= 0.001, ajar > 0.001 && ajar < TIMING.walk && Math.floor(t * 3) % 2 === 0, ajar >= TIMING.walk];
  lamps.forEach((chip, i) => {
    if (chip.userData.lit === states[i]) return;
    chip.userData.lit = states[i];
    chip.material.color.copy(states[i] ? chip.userData.on : chip.userData.off);
  });
}

// Nothing is hung round the hull outside while boarding: the porch and ladder are the hull's own.
export function cockpit() {
  return {};
}
