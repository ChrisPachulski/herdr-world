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
//
// What the eye meets is not cut square: panels, bags, boots and cases have their edges rolled over (pad,
// mound, eased, ring), rails and webbing are bent round (sweep), the suits are lofted (loft), and every
// surface wears the grain of what it is made of (MADE). To keep to the room's triangles, no face that
// lies against a wall is made.
import { THREE, std, basic, box, cyl, ball, glow, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { wear, relief, roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { between, hinge } from '../stock.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, HATCH, PORCH_DECK, LADDER, TIMING, BLOCK, DECK, CEILING, LAYOUT, PORTS, rungAt } from './plan.js';
import { surfaces, frame, plate, rounded, lamp, hitBox, lit, hash, LAMPS, COLOURS, HULL, ACCENT, FACE } from './kit.js';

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

// What this file's surfaces are made of close to: a photographed set (storyboard/wear/sets) laid over
// the colour each has, under the same light handling dirt as the ship's shared surfaces (kit.js). None
// glows by itself: the fill stands in for what the white liner throws back.
const KEPT = { ship: 'trident', room: 'room', ahead: 0, scale: 1.3, grime: 0.16, chips: 0, relief: 0.06, spread: 0.08, dirt: '#2C2B2A', mirror: 0.03 };
const MADE = {
  padding: { set: 'canvas', setScale: 0.3, setStrength: [0.5, 1.2, 0.7] },                 // the liner's cloth face
  overhead: { set: 'canvas', setScale: 0.3, setStrength: [0.4, 0.5, 0.6], fill: 4, tint: '#FFF3E2' },  // the same on the ceiling, which the pale walls light
  jamb: { set: 'metal', setScale: 0.35, setStrength: [0.9, 1.6, 1.2], mirror: 0.4, fill: 3 },  // the crew hatch's black mouth, which the liner's light reaches
  carpet: { set: 'carpet', setScale: 0.5, setStrength: [0.9, 1.6, 0.6], grime: 0.28 },
  enamel: { set: 'plastic', setScale: 0.6, setStrength: [1.2, 2.6, 1.4], mirror: 0.2 },    // the helmets, the cases
  drawn: { set: 'plastic', setScale: 0.35, setStrength: [1, 1.8, 1.4], mirror: 0.12 },     // placards and panel faces
  brushed: { set: 'metal', setScale: 0.35, setStrength: [1.5, 2, 1.4], mirror: 0.45 },     // bare aluminium
  gilt: { set: 'metal', setScale: 0.35, setStrength: [0.6, 0.8, 0.8], mirror: 0.9 },       // the helmets' visors
  plate: { set: 'plate', setScale: 0.5, setStrength: [1, 1.4, 1], mirror: 0.2 },           // the porch's tread
  suit: { set: 'canvas', setScale: 0.16, setStrength: [0.8, 2, 0.8] },                     // the dry suits
  sack: { set: 'canvas', setScale: 0.22, setStrength: [0.9, 1.6, 0.8], fill: 3 },          // bags and webbing
  rubber: { set: 'plastic', setScale: 0.15, setStrength: [0.8, 1.6, 1.2] },                // boots, gloves, hose, cable
};
const worn = (material, made) => wear(material, { ...KEPT, ...MADE[made] });

// A lit surface painted with a canvas drawing: a face that keeps its shading in the lamps' light,
// where sign() would glow. What is drawn stands in relief by `bumps`, light up and dark in.
function drawn(w, h, ppm, draw, { rough = 0.6, metal = 0, repeat = null, offset = [0, 0], made = 'drawn', bumps = 0 } = {}) {
  const map = canvasTex(Math.max(8, Math.round(w * ppm)), Math.max(8, Math.round(h * ppm)), draw);
  const raised = bumps ? relief(map.image, { strength: bumps, wrap: Boolean(repeat) }) : null;
  if (repeat) {
    for (const texture of [map, raised]) {
      if (!texture) continue;
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(...repeat);
      texture.offset.set(...offset);
    }
  }
  const material = Object.assign(std('#FFFFFF', { rough, metal, flat: false }), { map });
  if (raised) material.normalMap = raised;
  return worn(material, made);
}

// The liner's padding as a normal map, one panel to the whole of it: full in the middle, drawn down
// to its seams, the cloth puckered along them. Null where there is no page to draw in.
function quilting(size = 256) {
  if (typeof document.createElementNS !== 'function') return null;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [size, size];
  const pen = canvas.getContext('2d');
  const pixels = pen.createImageData(size, size);
  const wide = 0.62;                                // a panel's usual width, in metres
  const swell = (t) => 1 - Math.abs(2 * t - 1) ** 5;
  const seam = (t) => Math.exp((-Math.min(t, 1 - t) * wide) / 0.04);
  const high = (x, y) => 0.016 * swell(x) * swell(y)
    + 0.0009 * (seam(y) * Math.sin(x * TAU * 11 + 1.7 * Math.sin(x * TAU * 3)) + seam(x) * Math.sin(y * TAU * 10 + 1.9 * Math.sin(y * TAU * 2)));
  const step = 0.002;
  for (let j = 0; j < size; j += 1) {
    for (let i = 0; i < size; i += 1) {
      const [x, y] = [(i + 0.5) / size, 1 - (j + 0.5) / size];
      const n = [high(x - step, y) - high(x + step, y), high(x, y - step) - high(x, y + step), 2 * step * wide];
      const long = Math.hypot(...n);
      for (let k = 0; k < 3; k += 1) pixels.data[(j * size + i) * 4 + k] = 127.5 * (1 + n[k] / long);
      pixels.data[(j * size + i) * 4 + 3] = 255;
    }
  }
  pen.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

// A length of corrugated hose round its bore: a rib and the groove beside it, one to a repeat.
function corrugation(pen, w, h) {
  const along = pen.createLinearGradient(0, 0, w, 0);
  along.addColorStop(0, '#6E6E6E');
  along.addColorStop(0.3, '#FFFFFF');
  along.addColorStop(0.62, '#FFFFFF');
  along.addColorStop(0.9, '#6E6E6E');
  along.addColorStop(1, '#6E6E6E');
  pen.fillStyle = along;
  pen.fillRect(0, 0, w, h);
}

// The blue panelling round both hatches, one sheet of it 1.2 by 0.55 m: a seam along its foot and up
// its edge, and a row of fasteners inside each. Drawn pale, for the blue to be laid on.
const SHEET = [1.2, 0.55];
function sheeting(pen, w, h) {
  const k = w / SHEET[0];
  pen.fillStyle = '#EDEDED';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#7C7C7C';
  pen.fillRect(0, h - 0.005 * k, w, 0.005 * k);
  pen.fillRect(0, 0, 0.005 * k, h);
  const stud = (x, y) => {
    pen.fillStyle = '#A8A8A8';
    pen.beginPath();
    pen.arc(x * k, y * k, 0.0085 * k, 0, TAU);
    pen.fill();
    pen.fillStyle = '#FFFFFF';
    pen.beginPath();
    pen.arc(x * k, y * k, 0.006 * k, 0, TAU);
    pen.fill();
  };
  for (let i = 0; i < 8; i += 1) for (const y of [0.025, SHEET[1] - 0.03]) stud(0.075 + i * 0.15, y);
}

// The overhead lamp's moulded diffuser: brightest over the tube behind it, falling off to its edges,
// ribbed across.
function diffuser(pen, w, h) {
  pen.fillStyle = LAMPS.strip;
  pen.fillRect(0, 0, w, h);
  for (const [x1, y1, ends] of [[0, h, 0.4], [w, 0, 0.1]]) {
    const fall = pen.createLinearGradient(0, 0, x1, y1);
    fall.addColorStop(0, 'rgba(110,128,168,0.42)');
    fall.addColorStop(ends, 'rgba(110,128,168,0)');
    fall.addColorStop(1 - ends, 'rgba(110,128,168,0)');
    fall.addColorStop(1, 'rgba(110,128,168,0.42)');
    pen.fillStyle = fall;
    pen.fillRect(0, 0, w, h);
  }
  pen.fillStyle = 'rgba(110,128,168,0.12)';
  for (let x = 0; x < w; x += 8) pen.fillRect(x, 0, 3, h);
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

// The cabin carpet: deep blue with a small woven fleck (frame 37), one tile 0.4 m square.
function carpetWeave(pen, w, h) {
  pen.fillStyle = COLOURS.carpet;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i += 1) {
    pen.fillStyle = hash(i) > 0.5 ? 'rgba(14,20,38,0.4)' : 'rgba(96,118,165,0.28)';
    pen.fillRect(hash(i * 3) * w, hash(i * 7) * h, 2, 2);
  }
  const n = 10;
  const r = w / n / 9;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const [x, y] = [((i + 0.5) / n) * w, ((j + 0.5) / n) * h];
      pen.fillStyle = (i + j) % 2 ? 'rgba(96,120,176,0.6)' : 'rgba(26,36,60,0.6)';
      pen.beginPath();
      pen.moveTo(x, y - r);
      pen.lineTo(x + r, y);
      pen.lineTo(x, y + r);
      pen.lineTo(x - r, y);
      pen.closePath();
      pen.fill();
    }
  }
}

// The materials of this file, made once and shared by both leaves and the room.
let paint = null;
function paints() {
  if (paint) return paint;
  const made = (colour, as, o) => worn(std(colour, { flat: false, ...o }), as);
  const hose = drawn(0.04, 0.02, 1600, corrugation, { rough: 0.7, made: 'rubber', repeat: [52, 1], bumps: 1.6 });
  hose.color.set('#C2462C');
  const surround = drawn(...SHEET, 640, sheeting, { rough: 0.5, metal: 0.2, made: 'enamel', bumps: 1.4, repeat: [1 / SHEET[0], 1 / SHEET[1]], offset: [-I.x / SHEET[0], -FLOOR / SHEET[1]] });
  surround.color.set(COLOURS.hatch);
  const padded = made('#E9E8E2', 'padding', { rough: 0.9 });
  padded.normalMap = quilting();
  const overhead = made('#E9E8E2', 'overhead', { rough: 0.9 });
  overhead.normalMap = padded.normalMap;
  paint = {
    white: made(HULL.white, 'enamel', { rough: 0.55 }),
    jamb: made(COLOURS.frame, 'jamb', { rough: 0.45, metal: 0.4 }),
    metal: made(HULL.metal, 'brushed', { rough: 0.4, metal: 0.6 }),
    glass: std('#2E4658', { rough: 0.12, metal: 0.55 }),
    pocket: std('#16191D', { rough: 0.8 }),
    outer: drawn(LEAF.w - 0.1, LEAF.h - 0.1, 300, outerFace, { rough: 0.55, bumps: 1.2 }),
    inner: drawn(LEAF.w - 0.1, LEAF.h - 0.1, 400, innerFace, { rough: 0.45, metal: 0.35, made: 'brushed', bumps: 1.6 }),
    tread: made('#868D94', 'plate', { rough: 0.45, metal: 0.55 }),
    carpet: drawn(0.4, 0.4, 640, carpetWeave, { rough: 0.95, made: 'carpet', repeat: [(A.x[1] - A.x[0]) / 0.4, (A.z[0] - A.z[1]) / 0.4] }),
    padded,
    overhead,
    surround,
    net: made('#A3202C', 'sack', { rough: 0.85 }),
    cloth: made('#E3E1D9', 'suit', { rough: 0.95 }),
    sack: made('#E3E1D9', 'sack', { rough: 0.95 }),
    shell: made('#F1F0EA', 'enamel', { rough: 0.35 }),
    boot: made('#4A5058', 'rubber', { rough: 0.8 }),
    visor: made(HULL.foil, 'gilt', { rough: 0.2, metal: 0.8 }),
    bag: made('#2A4C9C', 'sack', { rough: 0.9 }),
    strap: made('#D8642A', 'sack', { rough: 0.85 }),
    hose,
    cable: made('#E8E8E2', 'rubber', { rough: 0.7 }),
    case: made(HULL.orange, 'enamel', { rough: 0.6 }),
    patch: made(HULL.navy, 'sack', { rough: 0.8 }),
    diffuser: Object.assign(basic('#FFFFFF', { fog: false }), { map: canvasTex(256, 128, diffuser) }),
  };
  return paint;
}

///////////////
// Shapes
///////////////

// A round rod from a to b, open-ended, `sides` round: a rung, an upright, a bracket. Returns the mesh.
const RODS = new Map();
function rod(parent, a, b, r, material, sides = 10) {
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

// Loose triangles gathered corner by corner, each corner a point, the way it faces and its place in
// a drawing; and the mesh they make.
const gathered = () => ({ position: [], normal: [], uv: [] });
// The flat face through the corners [point, normal, uv], turned to face the way its normals do.
function facet(into, ...corners) {
  const [a, b, c] = corners.map(([p]) => new THREE.Vector3(...p));
  const turn = b.sub(a).cross(c.sub(a));
  const out = corners.reduce((sum, [, n]) => sum + turn.x * n[0] + turn.y * n[1] + turn.z * n[2], 0) >= 0;
  const round = out ? corners : [...corners].reverse();
  for (let i = 2; i < round.length; i += 1) {
    for (const [p, n, t = [0, 0]] of [round[0], round[i - 1], round[i]]) {
      into.position.push(...p);
      into.normal.push(...n);
      into.uv.push(...t);
    }
  }
}
const solid = ({ position, normal, uv }) => new THREE.BufferGeometry()
  .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
function put(parent, geometry, material, x = 0, y = 0, z = 0, ry = 0) {
  const made = new THREE.Mesh(geometry, material);
  made.position.set(x, y, z);
  made.rotation.y = ry;
  parent.add(made);
  return made;
}

// A panel w by h standing `deep` off the face it is on, facing +z with its back on z = 0 and left
// open there, its edges rolled over by `ease`: fewer faces than a box, and none of them unseen. A
// drawing on it runs once across it.
function pad(w, h, deep, ease = Math.min(deep * 0.6, 0.012)) {
  const into = gathered();
  const at = (sx, sy, inset, z, n) => {
    const p = [sx * (w / 2 - inset), sy * (h / 2 - inset), z];
    return [p, n, [p[0] / w + 0.5, p[1] / h + 0.5]];
  };
  const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  facet(into, ...ring.map(([sx, sy]) => at(sx, sy, ease, deep, [0, 0, 1])));
  ring.forEach(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % 4];
    const side = [(ax + bx) / 2, (ay + by) / 2, 0];
    facet(into, at(ax, ay, 0, 0, side), at(bx, by, 0, 0, side), at(bx, by, ease, deep, [0, 0, 1]), at(ax, ay, ease, deep, [0, 0, 1]));
  });
  return solid(into);
}

// The outline of a rectangle w by h with its corners rounded to r in `fine` faces (its lower two in
// `foot`), as points in order round it, each with its way out.
function outline(w, h, r, fine = 2, foot = fine) {
  const ways = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], corner) => Array.from({ length: (corner < 2 ? fine : foot) + 1 }, (_, i) => {
    const t = i / (corner < 2 ? fine : foot);
    const [from, to] = [ways[corner], ways[(corner + 1) % 4]];
    // The curve of kit.js's rounded(), so a pane or a hole cut to that fits it.
    const n = from.map((v, k) => v * (1 - t) + to[k] * t);
    const long = Math.hypot(...n);
    const out = from.map((v, k) => v * (1 - t * t) + to[k] * (2 * t - t * t));
    return [[sx * (w / 2 - r) + out[0] * r, sy * (h / 2 - r) + out[1] * r], n.map((v) => v / long)];
  }));
}
// A frame round a rounded opening w by h, `wide` across and `deep` thick, facing +z with its back on
// z = 0: kit.js's frame in the faces this room can spare. Its edges are rolled over; the back is made
// only where the frame goes `through` a wall and is met from both sides.
function ring(parent, w, h, r, wide, deep, material, x, y, z, { fine = 8, foot = 2, through = false } = {}) {
  const points = outline(w, h, r, fine, foot);
  const e = Math.min(wide * 0.3, deep * 0.6, 0.016);
  const rows = [
    ...(through ? [[wide - e, 0, 0, -1], [e, 0, 0, -1], [0, e, -1, 0]] : [[0, 0, -1, 0]]),
    ...(deep > 0.01 ? [[0, deep - e, -1, 0]] : []), [e, deep, 0, 1], [wide - e, deep, 0, 1], ...(deep > 0.01 ? [[wide, deep - e, 1, 0]] : []),
    ...(through ? [[wide, e, 1, 0], [wide - e, 0, 0, -1]] : [[wide, 0, 1, 0]]),
  ];
  const at = ([out, high, lean, over], i) => {
    const [q, n] = points[i % points.length];
    return [[q[0] + n[0] * out, q[1] + n[1] * out, high], [n[0] * lean, n[1] * lean, over]];
  };
  const into = gathered();
  for (let k = 1; k < rows.length; k += 1) for (let i = 0; i < points.length; i += 1) facet(into, at(rows[k - 1], i), at(rows[k - 1], i + 1), at(rows[k], i + 1), at(rows[k], i));
  return put(parent, solid(into), material, x, y, z);
}
// A mound w by h with rounded corners, `deep` off the face it is on, its edge rolled right over in
// `steps`: a packed bag, a boot. Facing +z, open at its back. Keep `ease` under 0.7 of `r`: the corners
// are parabolas, and one moved further in than that crosses itself.
function mound(w, h, deep, { r = Math.min(w, h) * 0.3, ease = Math.min(deep * 0.7, r), steps = 2, fine = 2 } = {}) {
  const into = gathered();
  const points = outline(w, h, r, fine);
  const rings = [[0, 0, 0]];
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * (PI / 2);
    rings.push([ease * (1 - Math.cos(a)), deep - ease * (1 - Math.sin(a)), a]);
  }
  const at = ([inset, z, a], i) => {
    const [p, n] = points[i % points.length];
    const q = [p[0] - n[0] * inset, p[1] - n[1] * inset, z];
    return [q, [n[0] * Math.cos(a), n[1] * Math.cos(a), Math.sin(a)], [q[0] / w + 0.5, q[1] / h + 0.5]];
  };
  for (let k = 1; k < rings.length; k += 1) for (let i = 0; i < points.length; i += 1) facet(into, at(rings[k - 1], i), at(rings[k - 1], i + 1), at(rings[k], i + 1), at(rings[k], i));
  facet(into, ...points.map((_, i) => at(rings.at(-1), i)));
  return solid(into);
}
// A strap round something w by h: a band `wide` along z, `thick` through, its edges rolled over.
function band(parent, w, h, r, wide, thick, material, x, y, z) {
  const into = gathered();
  const points = outline(w, h, r, 3);
  const rows = [[0, -wide / 2, 0, -1], [thick, thick * 0.6 - wide / 2, 1, 0], [thick, wide / 2 - thick * 0.6, 1, 0], [0, wide / 2, 0, 1]];
  const at = ([out, along, over, way], i) => {
    const [p, n] = points[i % points.length];
    return [[p[0] + n[0] * out, p[1] + n[1] * out, along], [n[0] * over, n[1] * over, way]];
  };
  for (let k = 1; k < rows.length; k += 1) for (let i = 0; i < points.length; i += 1) facet(into, at(rows[k - 1], i), at(rows[k - 1], i + 1), at(rows[k], i + 1), at(rows[k], i));
  return put(parent, solid(into), material, x, y, z);
}
// Webbing `wide` across z and `thick` through, laid along the stops [point, the way out there], its
// edges rolled over: a harness strap following what it lies on.
function webbing(parent, stops, wide, thick, material) {
  const rows = stops.map(([p, n]) => [[-wide / 2, 0, [0, 0, -1]], [thick * 0.6 - wide / 2, thick, n], [wide / 2 - thick * 0.6, thick, n], [wide / 2, 0, [0, 0, 1]]]
    .map(([along, out, way]) => [[p[0] + n[0] * out, p[1] + n[1] * out, p[2] + along + n[2] * out], way]));
  const into = gathered();
  for (let i = 1; i < rows.length; i += 1) for (let k = 1; k < 4; k += 1) facet(into, rows[i - 1][k - 1], rows[i - 1][k], rows[i][k], rows[i][k - 1]);
  return put(parent, solid(into), material);
}

// A box whose edges are rolled over by `ease`, one face to an edge, lit from the flat either side.
function eased(parent, w, h, d, material, x, y, z, ease = Math.min(w, h, d) * 0.28) {
  const half = [w / 2, h / 2, d / 2];
  const into = gathered();
  const signs = [-1, 1];
  const corner = (axis, s) => [s.map((k, i) => k * (half[i] - (i === axis ? 0 : ease))), s.map((k, i) => (i === axis ? k : 0))];
  for (let axis = 0; axis < 3; axis += 1) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const at = (a, b, c) => {
      const s = [0, 0, 0];
      [s[axis], s[u], s[v]] = [a, b, c];
      return s;
    };
    for (const a of signs) {
      facet(into, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([b, c]) => corner(axis, at(a, b, c))));
      for (const b of signs) facet(into, corner(axis, at(a, b, -1)), corner(axis, at(a, b, 1)), corner(u, at(a, b, 1)), corner(u, at(a, b, -1)));
    }
  }
  for (const a of signs) for (const b of signs) for (const c of signs) facet(into, ...[0, 1, 2].map((axis) => corner(axis, [a, b, c])));
  return put(parent, solid(into), material, x, y, z);
}

// A body of rings one over the other, each { y, r: [across x, across z], at: [x, z] }, skinned and
// lit as one smooth shape: a suit's torso, its arms and legs.
function loft(parent, rings, material, x, z, sides = 10) {
  const into = gathered();
  const at = ({ y, r, at: [dx, dz] = [0, 0] }, i) => {
    const a = (i / sides) * TAU;
    return [[dx + Math.cos(a) * r[0], y, dz + Math.sin(a) * r[1]], [Math.cos(a), 0, Math.sin(a)]];
  };
  for (let k = 1; k < rings.length; k += 1) for (let i = 0; i < sides; i += 1) facet(into, at(rings[k - 1], i), at(rings[k - 1], i + 1), at(rings[k], i + 1), at(rings[k], i));
  return put(parent, smoothed(solid(into), 1.5), material, x, 0, z);
}

// A tube bent round at each corner of the points, open at its ends: a handrail let into the wall at
// either end, a grab handle, webbing.
function sweep(parent, points, r, material, sides = 10, turn = r * 2.4) {
  const at = points.map((p) => new THREE.Vector3(...p));
  const ways = at.slice(1).map((p, i) => p.clone().sub(at[i]).normalize());
  const stops = [[at[0], ways[0]]];
  for (let i = 1; i < ways.length; i += 1) {
    if (ways[i - 1].dot(ways[i]) > 0.93) stops.push([at[i], ways[i - 1].clone().add(ways[i]).normalize()]);
    else stops.push([at[i].clone().addScaledVector(ways[i - 1], -turn), ways[i - 1]], [at[i].clone().addScaledVector(ways[i], turn), ways[i]]);
  }
  stops.push([at.at(-1), ways.at(-1)]);
  let side = new THREE.Vector3(...(Math.abs(ways[0].y) > 0.9 ? [1, 0, 0] : [0, 1, 0])).cross(ways[0]).normalize();
  let before = ways[0];
  const rings = stops.map(([p, way]) => {
    // Turned with the bend, not laid flat against it: a right angle would leave nothing of it.
    side = side.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(before, way));
    before = way;
    const up = way.clone().cross(side);
    return Array.from({ length: sides }, (_, i) => {
      const n = side.clone().multiplyScalar(Math.cos((i / sides) * TAU)).addScaledVector(up, Math.sin((i / sides) * TAU));
      return [p.clone().addScaledVector(n, r).toArray(), n.toArray()];
    });
  });
  const into = gathered();
  for (let k = 1; k < rings.length; k += 1) for (let i = 0; i < sides; i += 1) facet(into, rings[k - 1][i], rings[k - 1][(i + 1) % sides], rings[k][(i + 1) % sides], rings[k][i]);
  return put(parent, solid(into), material);
}

// A round line drawn smoothly through the points, `pieces` long: a hose, a cable, a cord.
const curve = (parent, points, r, material, sides, pieces) => put(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), pieces, r, sides), material);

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

// A drawing on a thin plate with rolled edges, w by h, its face just off (x, y, z), lit by the room's
// lamps like the wall it is on. Returns the mesh.
function plaque(parent, w, h, draw, { x, y, z, ry = 0, ppm = 500, rough = 0.5, bumps = 0.8, proud = 0.003 }) {
  const made = put(parent, pad(w, h, proud + 0.002, 0.002), drawn(w, h, ppm, draw, { rough, bumps }), x, y, z, ry);
  made.translateZ(-0.002);
  return made;
}
// A placard: words on a plate of `ground`, in `ink`, fitted to its width.
function placard(parent, words, w, h, { ground = '#F2F2EC', ink = '#14171C', ...where }) {
  return plaque(parent, w, h, (pen, pw, ph) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, pw, ph);
    pen.strokeStyle = ink;
    pen.lineWidth = Math.max(2, ph * 0.06);
    pen.strokeRect(ph * 0.08, ph * 0.08, pw - ph * 0.16, ph * 0.84);
    const size = fitFont(pen, words, pw * 0.86, ph * 0.56, FACE, 700, 1);
    text(pen, words, pw / 2, ph * 0.56, { font: `700 ${size}px ${FACE}`, color: ink, align: 'center', base: 'middle', track: '1px' });
  }, where);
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

  // The outer face. The room's own copy is only ever seen from the room, so it goes without the trim.
  face(door, LEAF.w - 0.1, LEAF.h - 0.1, p.outer, CX, CY, FRONT + 0.001);
  if (!room) {
    frame(door, LEAF.w - 0.1, LEAF.h - 0.1, HATCH.corner - 0.05, 0.05, 0.016, rim, CX, CY, FRONT);
    frame(door, 0.17, 0.17, 0.085, 0.03, 0.018, black, CX, HUB, FRONT);
    const outPane = new THREE.Mesh(new THREE.CircleGeometry(0.086, 16), p.glass);
    outPane.position.set(CX, HUB, FRONT + 0.004);
    door.add(outPane);
    put(door, pad(0.09, 0.24, 0.008, 0.003), p.pocket, CX - 0.25, CY + 0.02, FRONT);
    put(door, pad(0.022, 0.17, 0.021, 0.006), p.metal, CX - 0.25, CY + 0.02, FRONT);
    for (const y of [2.3, 3.4]) rod(door, [0, y - 0.1, 0], [0, y + 0.1, 0], 0.024, p.metal, 8);
  }

  // The inner face.
  face(door, LEAF.w - 0.1, LEAF.h - 0.1, p.inner, CX, CY, BACK - 0.001, PI);
  const inPane = new THREE.Mesh(new THREE.CircleGeometry(0.088, room ? 24 : 16), p.glass);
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
    put(door, pad(0.026, long, 0.019, 0.008), p.metal, CX + dx * (0.17 + long / 2), HUB + dy * (0.17 + long / 2), BACK, PI).rotation.z = a;
    put(door, pad(0.07, 0.045, 0.031, 0.009), black, CX + dx * (t - 0.03), HUB + dy * (t - 0.03), BACK, PI).rotation.z = a;
  }
  for (const y of [CY + LEAF.h / 2 - 0.17, CY - LEAF.h / 2 + 0.24]) sweep(door, [[CX - 0.13, y, BACK], [CX - 0.13, y, BACK - 0.048], [CX + 0.13, y, BACK - 0.048], [CX + 0.13, y, BACK]], 0.012, handle, room ? 9 : 6, 0.02);
  plaque(door, 0.15, 0.1, closing, { x: CX - 0.176, y: HUB + 0.243, z: BACK - 0.002, ry: PI, ppm: 1600 });
  plaque(door, 0.15, 0.1, closing, { x: CX + 0.247, y: HUB - 0.34, z: BACK - 0.002, ry: PI, ppm: 1600 });

  // The hub, a ring round the viewport with lugs on it, and the latch lever beside it: both turn.
  const hub = new THREE.Group();
  hub.position.set(CX, HUB, BACK);
  hub.userData.moves = true;
  door.add(hub);
  frame(hub, 0.18, 0.18, 0.09, 0.07, 0.026, p.metal, 0, 0, -0.026, room ? 6 : 4);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + PI / 4;
    put(hub, pad(0.05, 0.026, 0.018, 0.006), black, Math.sin(a) * 0.125, Math.cos(a) * 0.125, -0.024, PI).rotation.z = a;
  }
  const lever = new THREE.Group();
  lever.position.set(CX - 0.27, HUB - 0.3, BACK);
  lever.userData.moves = true;
  door.add(lever);
  const boss = cyl(lever, 0.028, 0.028, 0.02, black, 0, 0, -0.01, room ? 12 : 10, false);
  boss.rotation.x = PI / 2;
  if (room) {
    eased(lever, 0.03, 0.2, 0.018, handle, 0, -0.1, -0.03, 0.006);
    eased(lever, 0.045, 0.05, 0.026, black, 0, -0.19, -0.034, 0.009);
  } else {
    box(lever, 0.03, 0.2, 0.018, handle, 0, -0.1, -0.03, false);
    box(lever, 0.045, 0.05, 0.026, black, 0, -0.19, -0.034, false);
  }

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
// The way in on the model (hull.js): the hatch's leaf hung on its hinge, the amber lamp's glow and
// the porch flood's lit beam, and the tread picture on the model's porch. The frame, the lamp's
// hood, the flood's head, the porch and the ladder are the model's own nodes: the porch built out,
// the ladder down.
export function outside(g, m, nodes) {
  const p = paints();
  const top = DECK.main + HATCH.high;
  const door = leaf(g, { edge: m.hull, rim: m.plate });
  glow(g, LAMPS.amber, 0.8, HATCH.x, top + 0.12, BLOCK.front + 0.12, 0.6);
  const head = new THREE.Group();
  head.position.set(HATCH.x + 0.33, top + 0.31, BLOCK.front + 0.1);
  head.rotation.x = -0.55;
  g.add(head);
  const flood = new THREE.Group();
  flood.userData.moves = true;
  head.add(flood);
  const beam = new THREE.Mesh(new THREE.CircleGeometry(0.058, 24), lit(LAMPS.strip));
  beam.position.set(0, -0.043, 0);
  beam.rotation.x = PI / 2;
  flood.add(beam);
  glow(flood, LAMPS.strip, 0.9, 0, -0.1, 0.02, 0.55);
  const { porch, ladder } = nodes;
  porch.userData.rest = porch.position.z;
  porch.userData.moves = true;
  ladder.userData.moves = true;
  const [x0, x1] = PORCH_DECK.x;
  const [z0, z1] = PORCH_DECK.z;
  const tread = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 0.02, z1 - z0 - 0.02), p.tread);
  tread.rotation.x = -PI / 2;
  tread.position.set((x0 + x1) / 2 - porch.position.x, PORCH_DECK.y + 0.004 - porch.position.y, (z0 + z1) / 2 - porch.position.z);
  porch.add(tread);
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
  parts.porch.position.z = (parts.porch.userData.rest ?? 0) + STOW.porch * (1 - out);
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
// wall's plane, with `gap` left round it and its edges rolled over by `ease`: a padded panel, a kick
// strip, a backing.
function slab(parent, side, [u0, u1], [v0, v1], deep, material, { gap = 0, from = 0, ease = Math.min(deep * 0.6, 0.012) } = {}) {
  const s = SIDES[side];
  const [a, b] = [Math.min(u0, u1) + gap / 2, Math.max(u0, u1) - gap / 2];
  const [c, d] = [Math.min(v0, v1) + gap / 2, Math.max(v0, v1) - gap / 2];
  const [u, v, off] = [(a + b) / 2, (c + d) / 2, s.at + s.dir * from];
  const made = put(parent, pad(b - a, d - c, deep, ease), material);
  if (s.axis === 'x') made.position.set(off, v, u);
  else if (s.axis === 'z') made.position.set(u, v, off);
  else made.position.set(u, off, v);
  if (s.axis === 'y') made.rotation.x = PI / 2;
  else made.rotation.y = s.axis === 'x' ? s.dir * (PI / 2) : s.dir < 0 ? PI : 0;
  return made;
}

// The white padded liner over a wall: a panel in every cell of the cuts along it (us) and up it
// (vs), with a seam between each two.
function liner(parent, side, us, vs) {
  const p = paints();
  const padded = side === 'roof' ? p.overhead : p.padded;
  for (let i = 0; i < us.length - 1; i += 1) {
    for (let j = 0; j < vs.length - 1; j += 1) slab(parent, side, [us[i], us[i + 1]], [vs[j], vs[j + 1]], PAD.deep, padded, { gap: PAD.gap, ease: 0.016 });
  }
}

// A blue bag hung overhead (frame 23): the bag, two orange straps round it, its label and the
// strap it hangs by.
function bag(parent, [x, y, z], [w, h, d]) {
  const p = paints();
  put(parent, roundedBox(w, h, d, 0.085, 2), p.bag, x, y, z);
  // The straps' corners are drawn a little rounder than the bag's, whose curve is a true circle's.
  for (const s of [-1, 1]) band(parent, w, h, 0.1, 0.035, 0.005, p.strap, x, y, z + s * d * 0.25);
  put(parent, pad(d * 0.3, h * 0.36, 0.006, 0.003), p.sack, x + w / 2, y, z, PI / 2);
  box(parent, 0.025, ROOF - (y + h / 2), 0.012, p.strap, x, (ROOF + y + h / 2) / 2, z, false);
}

// A dry suit's torso, ring by ring from the neck down: [height, half through, half across].
const TORSO = [[3.49, 0.045, 0.07], [3.43, 0.074, 0.21], [3.28, 0.092, 0.196], [3.12, 0.095, 0.188], [2.98, 0.086, 0.176], [2.88, 0.094, 0.18], [2.74, 0.092, 0.172]];
// Its half through and half across at the height y.
function girth(y) {
  const k = Math.max(1, TORSO.findIndex(([low]) => low <= y));
  const [[y0, ...from], [y1, ...to]] = [TORSO[k - 1], TORSO[k]];
  return from.map((v, i) => v + (to[i] - v) * ((y0 - y) / (y0 - y1)));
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
  for (const s of [-1, 1]) rod(parent, [front, FLOOR, z + s * BAY.half], [front, ROOF, z + s * BAY.half], 0.016, rack, 10);
  const across = BAY.half * 2 - 0.02;
  eased(parent, deep, 0.02, across, rack, mid, BAY.shelf, z, 0.006);
  eased(parent, 0.02, 0.05, across, rack, front + 0.01, BAY.shelf + 0.025, z, 0.009);
  eased(parent, deep, 0.03, across, rack, mid, FLOOR + 0.015, z, 0.008);

  // The dry suit on its hanger, its front toward the aisle: a rounded torso flattened front to
  // back, round arms and legs creased at the elbow and the knee, with red bands, gloves, a metal
  // waist ring and the harness.
  const sx = 2.82;
  sweep(parent, [[sx, 3.475, z - 0.2], [sx, 3.525, z - 0.05], [sx, 3.525, z + 0.05], [sx, 3.475, z + 0.2]], 0.009, rack, 8);
  rod(parent, [sx, 3.52, z], [sx, 3.61, z], 0.007, rack, 6);
  loft(parent, TORSO.map(([y, a, b]) => ({ y, r: [a, b] })), p.cloth, sx, z, 18);
  loft(parent, [{ y: 2.822, r: [0.092, 0.17] }, { y: 2.815, r: [0.1, 0.182] }, { y: 2.785, r: [0.1, 0.182] }, { y: 2.778, r: [0.092, 0.17] }], p.metal, sx, z, 18);
  const neck = put(parent, new THREE.TorusGeometry(0.062, 0.009, 4, 14), p.metal, sx, 3.488, z);
  neck.rotation.x = PI / 2;
  neck.scale.x = 0.75;
  for (const s of [-1, 1]) {
    const arm = [[3.465, 0.025, -0.07], [3.41, 0.058, -0.018], [3.24, 0.064, 0], [3.13, 0.055, 0.004], [3.1, 0.063, 0.004], [2.94, 0.058, 0], [2.78, 0.052, 0]];
    loft(parent, arm.map(([y, r, out]) => ({ y, r: [r, r], at: [0, s * out] })), p.cloth, sx, z + s * 0.235, 12);
    loft(parent, [[2.879, 0.057], [2.874, 0.063], [2.846, 0.063], [2.841, 0.056]].map(([y, r]) => ({ y, r: [r, r] })), red, sx, z + s * 0.235, 12);
    ball(parent, 0.055, p.boot, sx - 0.01, 2.74, z + s * 0.235, 10, 6, false).scale.set(0.8, 1.15, 1);
    const leg = [[2.79, 0.086], [2.58, 0.084], [2.45, 0.072], [2.41, 0.082], [2.2, 0.078], [2.0, 0.07]];
    loft(parent, leg.map(([y, r]) => ({ y, r: [r, r] })), p.cloth, sx, z + s * 0.085, 12);
    loft(parent, [[2.322, 0.078], [2.317, 0.084], [2.284, 0.084], [2.279, 0.077]].map(([y, r]) => ({ y, r: [r, r] })), red, sx, z + s * 0.085, 12);
    // The harness strap up the chest, over the shoulder and down the back, lying on the suit.
    const lies = (y, side, up = 0) => {
      const [a, b] = girth(y);
      const out = Math.sqrt(Math.max(0, 1 - (0.085 / b) ** 2));
      const n = [(side * out) / a, 0, (s * 0.085) / b ** 2];
      const long = Math.hypot(...n);
      return [[sx + side * a * out, y, z + s * 0.085], [(n[0] / long) * Math.sqrt(1 - up * up), up, (n[2] / long) * Math.sqrt(1 - up * up)]];
    };
    webbing(parent, [...[2.9, 2.98, 3.12, 3.28, 3.4].map((y) => lies(y, -1)), lies(3.43, -1, 0.4), lies(3.465, -1, 0.75), [[sx, 3.484, z + s * 0.085], [0, 1, 0]], lies(3.465, 1, 0.75), lies(3.43, 1, 0.4), lies(3.28, 1)], 0.04, 0.007, handle);
    const boot = put(parent, mound(0.24, 0.11, 0.12, { r: 0.05, ease: 0.033, steps: 2, fine: 3 }), p.boot, sx - 0.03, FLOOR + 0.03, z + s * 0.085);
    boot.rotation.x = -PI / 2;
  }
  const [through, wide] = girth(2.9);
  loft(parent, [[2.873, 0], [2.879, 0.009], [2.921, 0.009], [2.927, 0]].map(([y, out]) => ({ y, r: [through + out, wide + out] })), handle, sx, z, 18);
  put(parent, mound(0.075, 0.06, 0.016, { r: 0.012, ease: 0.006, steps: 1 }), p.metal, sx - through - 0.005, 2.9, z, -PI / 2);
  put(parent, pad(0.06, 0.07, 0.007, 0.003), p.patch, sx - 0.068, 3.27, z - 0.137, -PI / 2 - 0.42);

  // The helmet with its gold visor toward the aisle, its neck ring on the shelf, and the case.
  const hz = z - 0.08;
  ball(parent, 0.13, p.shell, sx, BAY.shelf + 0.14, hz, 16, 10, false);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.134, 12, 5, -0.95, 1.9, 1.0, 0.85), p.visor);
  visor.position.set(sx, BAY.shelf + 0.14, hz);
  parent.add(visor);
  rod(parent, [sx, BAY.shelf + 0.01, hz], [sx, BAY.shelf + 0.04, hz], 0.09, p.metal, 16);
  eased(parent, 0.2, 0.12, 0.15, p.case, sx + 0.04, BAY.shelf + 0.07, z + 0.18, 0.018);
  put(parent, pad(0.06, 0.03, 0.01, 0.004), p.metal, sx - 0.06, BAY.shelf + 0.09, z + 0.18, -PI / 2);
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
  slab(still, 'roof', A.x, A.z, 0.02, mats.seam, { from: -0.02, ease: 0 });
  liner(still, 'roof', [A.x[0], 0.9, 2.1, A.x[1]], [A.z[1], -4.0, -3.3, A.z[0]]);
  for (const x of [0.9, 2.1]) {
    put(still, pad(0.056, A.z[0] - A.z[1] - 0.07, 0.018, 0.006), mats.panelDark, x, ROOF - PAD.deep + 0.01, az).rotation.x = PI / 2;
    put(still, pad(0.03, A.z[0] - A.z[1] - 0.1, 0.012, 0.006), mats.lamp, x, ROOF - PAD.deep, az).rotation.x = PI / 2;
  }
  const [lx, ly, lz] = LAYOUT.lamps.airlock[0];
  put(still, mound(0.46, 0.26, 0.02, { r: 0.03, ease: 0.008, steps: 1 }), mats.panelDark, lx, ROOF - PAD.deep, lz).rotation.x = PI / 2;
  put(still, pad(0.4, 0.2, 0.012, 0.01), p.diffuser, lx, ROOF - PAD.deep - 0.014, lz).rotation.x = PI / 2;
  lamp(still, [lx, ly, lz], LAMPS.strip, { power: 6, distance: 6.5, lens: false });

  // The inboard wall (the galley's, whose far face quarters.js builds): liner over a kick strip,
  // the two handrails, the checklist, and the cycle panel by the inner hatch.
  slab(still, 'inboard', A.z, [FLOOR, ROOF], 0.02, mats.seam, { from: -0.02, ease: 0 });
  slab(still, 'inboard', A.z, [FLOOR, KICK], 0.035, mats.panelDark);
  liner(still, 'inboard', [A.z[1], -4.0, -3.3, A.z[0]], ROWS);
  const rx = WALL.inboard + PAD.deep + 0.06;
  for (const y of RAILS) {
    sweep(still, [[WALL.inboard + PAD.deep, y, -2.75], [rx, y, -2.75], [rx, y, -3.85], [WALL.inboard + PAD.deep, y, -3.85]], 0.016, mats.hatch, 10, 0.036);
    rod(still, [WALL.inboard + PAD.deep, y, -3.3], [rx, y, -3.3], 0.011, mats.hatch, 8);
  }
  plaque(still, 0.2, 0.28, checklist, { x: WALL.inboard + PAD.deep + 0.001, y: 3.15, z: -3.55, ry: PI / 2, ppm: 900, rough: 0.8, bumps: 0 });
  put(still, pad(0.07, 0.03, 0.014, 0.005), mats.dark, WALL.inboard + PAD.deep, 3.29, -3.55, PI / 2);
  put(still, mound(CYCLE.w + 0.05, CYCLE.h + 0.05, 0.03, { r: 0.03, ease: 0.012, steps: 1 }), mats.panelDark, CYCLE.x, CYCLE.y, CYCLE.z, PI / 2);
  plaque(still, CYCLE.w, CYCLE.h, cyclePanel, { x: CYCLE.x + 0.029, y: CYCLE.y, z: CYCLE.z, ry: PI / 2, ppm: 900, bumps: 1.6 });
  const lamps = [LAMPS.green, LAMPS.amber, LAMPS.red].map((colour, i) => {
    const chip = put(zone, pad(0.05, 0.035, 0.013, 0.007), basic('#202428', { fog: false }), CYCLE.x + 0.031, CYCLE.y + CYCLE.h / 2 - LAMPY * CYCLE.h, CYCLE.z + CYCLE.w / 2 - LAMP[i] * CYCLE.w, PI / 2);
    chip.userData.on = new THREE.Color(colour);
    chip.userData.off = new THREE.Color(colour).multiplyScalar(0.22);
    chip.userData.lit = null;
    return chip;
  });
  const valve = cyl(still, 0.012, 0.012, 0.07, mats.track, CYCLE.x + 0.035, CYCLE.y - CYCLE.h / 2 - 0.09, CYCLE.z, 12, false);
  valve.rotation.z = PI / 2;
  eased(still, 0.02, 0.022, 0.13, mats.red, CYCLE.x + 0.07, CYCLE.y - CYCLE.h / 2 - 0.09, CYCLE.z, 0.007);
  hitBox(zone, 'trident-cycle', 0.14, CYCLE.h + 0.06, CYCLE.w + 0.06, CYCLE.x + 0.04, CYCLE.y, CYCLE.z);

  // The outboard wall: liner round the flank window and at either end, the window in its white
  // reveal, the two gear sets either side of it, and the handrails across their fronts.
  slab(still, 'outboard', A.z, [FLOOR, ROOF], 0.02, mats.seam, { from: -0.02, ease: 0 });
  slab(still, 'outboard', A.z, [FLOOR, KICK], 0.035, mats.panelDark);
  const pz = [PORT.z - PORT.w / 2 - 0.06, PORT.z + PORT.w / 2 + 0.06];
  const py = [PORT.y - PORT.h / 2 - 0.06, PORT.y + PORT.h / 2 + 0.06];
  liner(still, 'outboard', [A.z[1], BAYS[1] - BAY.half], ROWS);
  liner(still, 'outboard', [BAYS[0] + BAY.half, A.z[0]], ROWS);
  liner(still, 'outboard', pz, [KICK, py[0]]);
  liner(still, 'outboard', pz, [py[1], ROOF]);
  const reveal = ring(still, PORT.w, PORT.h, PORT.r, 0.06, 0.07, p.white, 0, 0, 0, { fine: 9, foot: 9 });
  reveal.rotation.y = -PI / 2;
  reveal.position.set(WALL.outboard, PORT.y, PORT.z);
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(rounded(PORT.w, PORT.h, PORT.r), 12), mats.glass);
  pane.rotation.y = -PI / 2;
  pane.position.set(WALL.outboard - 0.004, PORT.y, PORT.z);
  pane.userData.outside = 'window';
  zone.add(pane);
  for (const z of BAYS) gear(still, z);
  const ox = BAY.front - 0.05;
  for (const y of RAILS) {
    const [from, to] = [BAYS[0] + BAY.half + 0.05, BAYS[1] - BAY.half];
    sweep(still, [[BAY.front, y, from], [ox, y, from], [ox, y, to], [BAY.front, y, to]], 0.016, mats.hatch, 10, 0.034);
    for (const z of [BAYS[0] - BAY.half, BAYS[1] + BAY.half]) rod(still, [ox, y, z], [BAY.front, y, z], 0.011, mats.hatch, 8);
  }

  // The forward wall and the room's side of the crew hatch: the frame through the bulkhead with
  // its red seal, a blue surround with its placard, the pressure gauge and equalizing valve on the
  // inboard side, the intercom and its handset on the outboard side; and the leaf (frame 22).
  const fore = WALL.fore;
  const cut = [CREW.x - CREW.w / 2 - CREW.band, CREW.x + CREW.w / 2 + CREW.band];
  slab(still, 'fore', [A.x[0], cut[0]], [FLOOR, ROOF], 0.02, mats.seam, { from: -0.02, ease: 0 });
  slab(still, 'fore', [cut[1], A.x[1]], [FLOOR, ROOF], 0.02, mats.seam, { from: -0.02, ease: 0 });
  slab(still, 'fore', [A.x[0], 0.72], [FLOOR, KICK], 0.035, mats.panelDark);
  slab(still, 'fore', [1.98, A.x[1]], [FLOOR, KICK], 0.035, mats.panelDark);
  liner(still, 'fore', [A.x[0], 0.72], ROWS);
  liner(still, 'fore', [1.98, 2.54, A.x[1]], ROWS);
  arch(still, [0.72, 1.98], [FLOOR, ROOF], { x: CREW.x, w: CREW.w + CREW.band * 2, top: DECK.main + CREW.h + CREW.band, r: HATCH.corner + CREW.band }, 0.025, p.surround, fore - 0.025);
  for (const s of [-1, 1]) box(still, 0.08, 0.16, 0.02, mats.hatch, CREW.x + s * (CREW.w / 2 + 0.04), FLOOR + 0.08, fore - 0.01, false);
  ring(still, CREW.w, CREW.h, HATCH.corner, CREW.band, BLOCK.front - fore + 0.05, p.jamb, CREW.x, CREW.y, BLOCK.front, { fine: 11, foot: 3 }).rotation.y = PI;
  // The seal, a round bead of red rubber standing out of the frame's face.
  ring(still, CREW.w + 0.006, CREW.h + 0.006, HATCH.corner + 0.003, 0.018, 0.01, mats.red, CREW.x, CREW.y, fore - 0.048, { fine: 11, foot: 3 }).rotation.y = PI;
  placard(still, 'CREW HATCH', 0.44, 0.08, { x: CREW.x, y: ROOF - 0.1, z: fore - 0.027, ry: PI });
  put(still, mound(0.16, 0.16, 0.02, { r: 0.02, ease: 0.007, steps: 1 }), mats.panelDark, 0.56, 3.2, fore - PAD.deep, PI);
  plaque(still, 0.13, 0.13, dial, { x: 0.56, y: 3.2, z: fore - PAD.deep - 0.019, ry: PI, ppm: 1200, bumps: 1.6 });
  placard(still, 'HATCH PRESS', 0.26, 0.05, { x: 0.56, y: 3.33, z: fore - PAD.deep - 0.002, ry: PI });
  const stem = cyl(still, 0.014, 0.014, 0.06, mats.track, 0.56, 2.92, fore - PAD.deep - 0.03, 12, false);
  stem.rotation.x = PI / 2;
  eased(still, 0.14, 0.022, 0.022, mats.red, 0.56, 2.92, fore - PAD.deep - 0.06, 0.007);
  placard(still, 'EQUALIZE', 0.22, 0.05, { x: 0.56, y: 2.82, z: fore - PAD.deep - 0.002, ry: PI });
  put(still, mound(0.2, 0.26, 0.03, { r: 0.022, ease: 0.01, steps: 1 }), mats.panelDark, 2.3, 3.15, fore - PAD.deep, PI);
  plaque(still, 0.17, 0.23, intercom, { x: 2.3, y: 3.15, z: fore - PAD.deep - 0.029, ry: PI, ppm: 1000, bumps: 1.6 });
  eased(still, 0.06, 0.2, 0.05, mats.dark, 2.48, 3.12, fore - PAD.deep - 0.03, 0.016);
  const coil = [];
  for (let i = 0; i <= 56; i += 1) {
    const a = i * 0.9;
    coil.push([2.48 - 0.13 * (i / 56) + Math.cos(a) * 0.013, 3.03 - 0.2 * Math.sin((i / 56) * PI), fore - PAD.deep - 0.024 + Math.sin(a) * 0.013]);
  }
  curve(still, coil, 0.004, mats.dark, 3, 76);
  const door = leaf(zone, { edge: p.white, rim: mats.panel }, true);
  door.name = 'trident-hatch-leaf';
  hitBox(zone, 'trident-hatch', 0.9, 1.9, 0.3, HATCH.x, DECK.main + 1.0, BLOCK.fore - 0.1);

  // The aft wall: the inner hatch's frame through the bulkhead, the blue surround (frame 39) with
  // HATCH, EXIT, DECK and TO BAY; outboard of it, the stowage behind the red cargo net (frame 37).
  const aft = WALL.aft;
  const hole = { x: INNER.x, w: INNER.w + INNER.band * 2, top: DECK.main + INNER.h + INNER.band, r: 0.18 };
  arch(still, [A.x[0], 2.0], [FLOOR, ROOF], hole, 0.025, p.surround, aft);
  for (const s of [-1, 1]) box(still, 0.08, 0.16, 0.02, mats.hatch, INNER.x + s * (INNER.w / 2 + 0.04), FLOOR + 0.08, aft + 0.01, false);
  ring(still, INNER.w, INNER.h, 0.12, INNER.band, 0.2, mats.rack, INNER.x, INNER.y, I.z - 0.08, { through: true, fine: 10 });
  placard(still, 'HATCH', 0.28, 0.08, { x: INNER.x - 0.25, y: ROOF - 0.11, z: aft + 0.027 });
  placard(still, 'EXIT', 0.28, 0.08, { x: INNER.x + 0.25, y: ROOF - 0.11, z: aft + 0.027 });
  placard(still, 'DECK', 0.3, 0.08, { x: 0.62, y: FLOOR + 0.4, z: aft + 0.027, ground: HULL.navy, ink: '#F2F2EC' });
  placard(still, 'TO BAY', 0.3, 0.08, { x: 0.62, y: FLOOR + 0.28, z: aft + 0.027 });
  slab(still, 'aft', [2.0, A.x[1]], [FLOOR, ROOF], 0.02, mats.panelDark);
  const stow = [[2.32, FLOOR + 0.2, 0.5, 0.3, p.sack], [2.78, FLOOR + 0.55, 0.42, 0.34, p.bag], [2.3, FLOOR + 0.75, 0.38, 0.22, p.case], [2.72, FLOOR + 1.12, 0.5, 0.4, p.sack], [2.34, FLOOR + 1.36, 0.42, 0.3, p.bag], [2.78, FLOOR + 1.62, 0.4, 0.24, mats.handle]];
  for (const [x, y, w, h, material] of stow) put(still, mound(w, h, 0.14, material === p.case || material === mats.handle ? { r: 0.03, ease: 0.018, fine: 3 } : { r: 0.085, ease: 0.056, steps: 3, fine: 3 }), material, x, y, aft + 0.02);
  for (let i = 0; i <= 5; i += 1) {
    const x = NET.x[0] + ((NET.x[1] - NET.x[0]) * i) / 5;
    sweep(still, [0, 1 / 3, 2 / 3, 1].map((f) => NET.y[0] + (NET.y[1] - NET.y[0]) * f).map((y) => [x, y, NET.z + 0.012 * bulge(x, y)]), i % 5 ? 0.008 : 0.013, p.net, i % 5 ? 5 : 8);
  }
  for (let j = 0; j <= 7; j += 1) {
    const y = NET.y[0] + ((NET.y[1] - NET.y[0]) * j) / 7;
    sweep(still, [0, 0.25, 0.5, 0.75, 1].map((f) => NET.x[0] + (NET.x[1] - NET.x[0]) * f).map((x) => [x, y - 0.02 * droop(x), NET.z + 0.012 * bulge(x, y)]), j % 7 ? 0.008 : 0.013, p.net, j % 7 ? 5 : 8);
  }
  for (const x of NET.x) for (const y of NET.y) eased(still, 0.04, 0.04, 0.03, p.metal, x, y, NET.z - 0.005, 0.008);

  // Overhead: two blue bags, the red hose across the outboard side and a run of cables.
  bag(still, [0.66, 3.88, -3.05], [0.32, 0.26, 0.5]);
  bag(still, [0.66, 3.88, -4.4], [0.32, 0.26, 0.42]);
  curve(still, [[2.8, 3.97, -2.66], [2.36, 3.87, -3.25], [2.3, 3.87, -3.95], [2.7, 3.97, -4.62]], 0.047, p.hose, 12, 18);
  // The hose's end fittings, a flange on the wall at either end of it.
  put(still, mound(0.13, 0.13, 0.03, { r: 0.065, ease: 0.01, steps: 1, fine: 4 }), mats.panelDark, 2.8, 3.95, fore - PAD.deep, PI);
  put(still, mound(0.13, 0.13, 0.03, { r: 0.065, ease: 0.01, steps: 1, fine: 4 }), mats.panelDark, 2.7, 3.95, aft + 0.02);
  for (const x of [1.04, 1.08]) curve(still, [[x, ROOF - PAD.deep - 0.01, -2.66], [x, 3.95, -3.6], [x, ROOF - PAD.deep - 0.01, -4.62]], 0.009, p.cable, 5, 6);
  for (const z of [-2.7, -4.58]) box(still, 0.1, 0.02, 0.03, mats.dark, 1.06, ROOF - PAD.deep - 0.012, z, false);

  join(still);

  // The bay's face of the inner hatch, in the bay's zone: the blue surround and its placards, read
  // from the bay.
  const bay = new THREE.Group();
  zones.bay.add(bay);
  arch(bay, [0.5, 2.1], [FLOOR, ROOF - 0.02], hole, 0.025, p.surround, BAYFACE - 0.025);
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
