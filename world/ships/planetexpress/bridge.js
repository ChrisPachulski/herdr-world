// The forward command room, from the episode frames 20–25 and 27–29. The shell,
// fittings and live stations share one zone with the controls built by helm.js.
import { THREE, std, basic, sign, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { FACE, lit, batch, hash, cel, tube, behind } from './kit.js';
import { OWN, LAYOUT, REFIT, DOOR_BLOCKS, WIN, toRoom, winAt } from './plan.js';
import { SECONDS as BURN, shine } from './darkmatter.js';

const TAU = Math.PI * 2;
const ROOM = LAYOUT.bridge;
const AFT = ROOM.bulkhead;
const CEIL = 2.48;
const ARCH_X = ROOM.arch.x;
const ARCH = { z: ROOM.arch.z, half: ROOM.arch.half, spring: 1.64, frame: 0.12 };
const TRAVEL = ARCH.half + 0.025;
const OPEN = 0.45;
const DOOR_BLOCK = DOOR_BLOCKS.bridge;            // the plan's, in the arch; slide() shuts and opens it
const RETURN = [
  [-0.48, AFT + 0.02], [0.36, AFT + 0.02], [0.68, AFT + 0.205],
  [1.76, AFT + 0.205], [1.76, ARCH.z + 0.25], [-0.68, ARCH.z - 0.16],
  [-0.68, AFT + 0.27],
];
const SIDE = [
  [AFT - 0.005, 2.91],
  [AFT + 0.72, 2.86],
  [8.2, 2.79],
  [8.8, 2.67],
  [9.42, 2.49],
];
const [EDGE_Z, EDGE_X] = SIDE.at(-1);
const [VISOR_WIDE] = REFIT.bridge.visor;
const WIDE = VISOR_WIDE / 2;
const MULLION = WIN.mid / WIN.half;
const FORWARD = toRoom(winAt(0, 1))[2] - 0.95;
const FILL = { color: '#CFEFE6', power: 1.55, reach: 6.5, at: [0, 1.75, 10.55] };
const AIR = { sky: '#DCE9DB', ground: '#586055', power: 0.57 };
const SCREEN = { w: 0.36, h: 0.25 };
const CREW = ROOM.crew.map((at, i) => ({
  id: i ? 'bridge-seat-stbd' : 'bridge-seat-port',
  name: i ? 'pe-seat-stbd' : 'pe-seat-port',
  at,
  side: Math.sign(at[0]),
}));
const TONE = {
  wall: '#466955',
  ceiling: '#425C4E',
  deck: '#4E6159',
  eye: '#666A7C',
  scope: '#D6BE3E',
};
const PHASE = { docked: 'DOCKED', lift: 'LIFTING OFF', jump: 'DARK MATTER DRIVE', drop: 'ARRIVING', land: 'LANDING', orbit: 'IN ORBIT' };
const STATE_HUE = { blocked: '#FF5A4A', done: '#6DFFA8', unknown: '#FFD24A', working: '#6CC6FF', idle: '#A8C8BC' };
const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNKNOWN', working: 'WORKING', idle: 'STANDING BY' };
const GLOW = '#D8F0EF';

export const AREAS = OWN.bridge.areas.map((area) => ({
  ...area,
  spawn: { ...area.spawn, at: [0, 0, ARCH.z + 0.4] },
  shapes: [...area.shapes, { kind: 'poly', points: RETURN, y: 0, sill: 0 }],
  blocks: [
    ...area.blocks,
    { at: [-0.69, AFT + 0.25], half: [0.305, 0.175] },
    { at: [-1.08, ARCH.z], half: [1.61, 0.14] },
    { at: [2.35, ARCH.z], half: [0.64, 0.14] },
  ],
}));
export const DOORWAYS = OWN.bridge.doorways;

const v = (x, y) => new THREE.Vector2(x, y);
const shapeOf = (points) => new THREE.Shape(points.map(([x, y]) => v(x, y)));
// A rectangle 2x by 2y round the origin, its corners turned to `c` in `steps`.
const turned = (x, y, c, steps) => shapeOf([[x, y, 0], [-x, y, 1], [-x, -y, 2], [x, -y, 3]].flatMap(([cx, cy, quarter]) => Array.from({ length: steps + 1 }, (_, i) => {
  const a = (Math.PI / 2) * (quarter + i / steps);
  return [cx - Math.sign(cx) * c + c * Math.cos(a), cy - Math.sign(cy) * c + c * Math.sin(a)];
})));

// A fitting made from rounded rectangular stock, w by h and d deep: its corners turned to `r` and its
// edges rolled over by `pad`, in more steps the larger they are. `turns` gives the steps of the
// corners, for one whose outline is seen close to.
function cushion(w, h, d, r, pad, turns = 0) {
  const x = w / 2 - pad;
  const y = h / 2 - pad;
  const c = Math.min(r, x, y);
  const steps = c + pad > 0.03 ? 4 : 2;
  const profile = turned(x, y, c, turns || steps);
  const depth = Math.max(0.001, d - 2 * pad);
  const rolls = pad > 0.02 ? 3 : pad > 0.007 ? 2 : 1;
  return smoothed(new THREE.ExtrudeGeometry(profile, { depth, bevelEnabled: true, bevelThickness: pad, bevelSize: pad, bevelSegments: rolls }).translate(0, 0, -depth / 2), 0.9);
}

// A cushion seen close to: its normals are taken from its own round corners and rolls, so its flats
// are wholly flat and the light runs evenly round each corner.
function panel(w, h, d, r, pad, turns = 8) {
  const part = cushion(w, h, d, r, pad, turns);
  const c = Math.min(r, w / 2 - pad, h / 2 - pad);
  const [x, y, z] = [w / 2 - pad - c, h / 2 - pad - c, d / 2 - pad];
  const { position, normal } = part.attributes;
  const beyond = (value, edge) => Math.sign(value) * Math.max(0, Math.abs(value) - edge);
  for (let i = 0; i < position.count; i += 1) {
    const [px, py] = [beyond(position.getX(i), x), beyond(position.getY(i), y)];
    const far = Math.hypot(px, py);
    const out = THREE.MathUtils.clamp((far - c) / pad, 0, 1);
    const [nx, ny, nz] = [(px / far) * out, (py / far) * out, beyond(position.getZ(i), z) / pad];
    const long = Math.hypot(nx, ny, nz);
    normal.setXYZ(i, nx / long, ny / long, nz / long);
  }
  return part;
}

// A slot let into a ring of radius r from angle a0 to a1: w wide, d deep, its edges rolled over by
// `pad` and its two ends turned round.
function ringSlot(r, a0, a1, w, d, pad) {
  const half = w / 2 - pad;
  const inset = w / 2 / r;                         // the ends' middles lie half a width in
  const from = a0 + inset;
  const to = a1 - inset;
  const arc = (radius, start, end) => Array.from({ length: 7 }, (_, i) => {
    const a = THREE.MathUtils.lerp(start, end, i / 6);
    return [radius * Math.cos(a), radius * Math.sin(a)];
  });
  const cap = (a, way) => Array.from({ length: 7 }, (_, i) => {
    const b = a + way + (Math.PI * (i + 1)) / 8;
    return [r * Math.cos(a) + half * Math.cos(b), r * Math.sin(a) + half * Math.sin(b)];
  });
  const outline = shapeOf([...arc(r + half, from, to), ...cap(to, 0), ...arc(r - half, to, from), ...cap(from, Math.PI)]);
  const depth = d - 2 * pad;
  return smoothed(new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: true, bevelThickness: pad, bevelSize: pad, bevelSegments: 1 }).translate(0, 0, -depth / 2), 0.9);
}

const smooth = (geometry) => {
  geometry.computeVertexNormals();
  return geometry;
};

function place(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function surface(rows) {
  const across = rows[0].length;
  const index = [];
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let j = 0; j < across - 1; j += 1) {
      const a = i * across + j;
      const b = a + across;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
  geometry.setIndex(index);
  return smooth(geometry);
}

// A moulding of w by h run along a line in one piece, its long edges rounded and its bends smooth.
const ALONG = new THREE.Vector3(0, 0, 1);
function barRun(kit, line, w, h, mat) {
  const points = line.map((p) => new THREE.Vector3(...p));
  const r = Math.min(w, h) * 0.3;
  const section = [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].flatMap(([sx, sy, quarter]) => [0, 1, 2].map((i) => {
    const a = (Math.PI / 2) * (quarter + i / 2);
    return { at: [sx * (w / 2 - r) + r * Math.cos(a), sy * (h / 2 - r) + r * Math.sin(a)], out: [Math.cos(a), Math.sin(a)] };
  }));
  const rings = points.map((point, i) => {
    const way = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(i - 1, 0)]).normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(ALONG, way);
    const end = i === 0 ? -0.006 : i === points.length - 1 ? 0.006 : 0;
    return {
      way,
      middle: point.clone().addScaledVector(way, end),
      ring: section.map(({ at, out }) => ({
        p: new THREE.Vector3(...at, end).applyQuaternion(turn).add(point),
        n: new THREE.Vector3(...out, 0).applyQuaternion(turn),
      })),
    };
  });
  const position = [];
  const normal = [];
  const corner = ({ p, n }) => {
    position.push(p.x, p.y, p.z);
    normal.push(n.x, n.y, n.z);
  };
  const count = section.length;
  for (let i = 1; i < rings.length; i += 1) {
    const [near, far] = [rings[i - 1].ring, rings[i].ring];
    for (let k = 0; k < count; k += 1) {
      const next = (k + 1) % count;
      [near[k], near[next], far[next], near[k], far[next], far[k]].forEach(corner);
    }
  }
  for (const [end, side] of [[rings[0], -1], [rings.at(-1), 1]]) {
    const n = end.way.clone().multiplyScalar(side);
    for (let k = 0; k < count; k += 1) {
      const pair = [end.ring[k].p, end.ring[(k + 1) % count].p];
      if (side < 0) pair.reverse();
      [end.middle, ...pair].forEach((p) => corner({ p, n }));
    }
  }
  kit.add(new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)), mat);
}

function groupAt(parent, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

// A flat shape cut from a sign's card w by h: the card's own drawing, at the card's own size.
export function drawn(shape, w, h) {
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i += 1) shape.attributes.uv.setXY(i, at.getX(i) / w + 0.5, at.getY(i) / h + 0.5);
  return shape;
}

// A flat card w by h, its corners turned to `corner`.
const cardOf = (w, h, corner) => drawn(new THREE.ShapeGeometry(turned(w / 2, h / 2, corner, 6)), w, h);

// A sign on such a card.
function roundSign(parent, w, h, corner, draw, o) {
  const card = sign(parent, w, h, draw, o);
  card.geometry.dispose();
  card.geometry = cardOf(w, h, corner);
  return card;
}

function crt(pen, w, h) {
  const glass = pen.createLinearGradient(0, 0, w * 0.16, h);
  glass.addColorStop(0, '#517A8D');
  glass.addColorStop(0.33, '#34556E');
  glass.addColorStop(1, '#234157');
  pen.fillStyle = glass;
  pen.fillRect(0, 0, w, h);
}

function scan(pen, w, h) {
  pen.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// The sessions: every session of the spaces berthed, its state lamp, its name and its state.
function drawSessions(pen, w, h, view) {
  crt(pen, w, h);
  const u = w / 512;
  pen.fillStyle = 'rgba(124,224,176,0.16)';
  pen.fillRect(0, 0, w, 56 * u);
  text(pen, 'SESSIONS', 18 * u, 40 * u, { font: `700 ${Math.round(32 * u)}px ${FACE}`, color: GLOW, track: `${Math.round(3 * u)}px` });
  const phase = PHASE[view.phase] ?? 'DOCKED';
  text(pen, phase, w - 18 * u, 40 * u, { font: fitFont(pen, phase, w * 0.46, Math.round(24 * u), FACE, 600, 2), color: '#FFC9A8', align: 'right', track: `${Math.round(2 * u)}px` });
  if (view.empty) {
    const words = 'No space yet: press Shift N';
    text(pen, words, w / 2, h * 0.58, { font: fitFont(pen, words, w * 0.9, Math.round(44 * u), FACE, 700, 1), color: GLOW, align: 'center' });
  } else if (!view.sessions.length) {
    text(pen, 'NO SESSIONS', w / 2, h * 0.58, { font: `700 ${Math.round(40 * u)}px ${FACE}`, color: GLOW, align: 'center', track: `${Math.round(3 * u)}px` });
  } else {
    const most = 6;
    const shown = view.sessions.slice(0, view.sessions.length > most ? most - 1 : most);
    const slot = (h - 70 * u) / most;
    shown.forEach((entry, i) => {
      const y = 66 * u + slot * (i + 0.66);
      const hue = STATE_HUE[entry.status] ?? STATE_HUE.unknown;
      pen.fillStyle = hue;
      pen.beginPath();
      pen.arc(28 * u, y - 9 * u, 9 * u, 0, TAU);
      pen.fill();
      const word = WORD[entry.status] ?? WORD.unknown;
      pen.font = `600 ${Math.round(24 * u)}px ${FACE}`;
      const room = w - 70 * u - pen.measureText(word).width - 32 * u;
      const name = `${i + 1}  ${entry.name ?? ''}`;
      pen.font = fitFont(pen, name, room, Math.round(30 * u), FACE, 700, 0);
      pen.textAlign = 'left';
      pen.textBaseline = 'alphabetic';
      pen.fillStyle = GLOW;
      pen.fillText(name, 48 * u, y, room);
      text(pen, word, w - 18 * u, y, { font: `600 ${Math.round(24 * u)}px ${FACE}`, color: hue, align: 'right', track: `${Math.round(u)}px` });
    });
    if (view.sessions.length > most) {
      const more = `+ ${view.sessions.length - shown.length} MORE`;
      text(pen, more, 48 * u, 66 * u + slot * (most - 0.34), { font: `600 ${Math.round(24 * u)}px ${FACE}`, color: GLOW, track: `${Math.round(2 * u)}px` });
    }
  }
  scan(pen, w, h);
}

// The course plot: Earth on the left, the destination on the right, and the course between them.
// Docked, the ship sits on Earth at the company's dock; on the way out the course is drawn and the
// ship runs along it with the burn; in orbit it goes round the destination; with the course set
// for home the course runs back the other way.
function drawNav(pen, w, h, view) {
  crt(pen, w, h);
  pen.strokeStyle = 'rgba(124,224,176,0.2)';
  pen.lineWidth = Math.max(1, h / 300);
  for (let x = 0; x <= w; x += w / 10) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
  for (let y = 0; y <= h; y += h / 7) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y);
    pen.stroke();
  }
  const earth = [w * 0.2, h * 0.64];
  const there = [w * 0.8, h * 0.44];
  const r = h * 0.11;
  pen.fillStyle = '#3D7FB5';
  pen.beginPath();
  pen.arc(...earth, r, 0, TAU);
  pen.fill();
  pen.fillStyle = '#6DCB8E';
  pen.beginPath();
  pen.arc(earth[0] - r * 0.3, earth[1] - r * 0.2, r * 0.45, 0, TAU);
  pen.fill();
  pen.fillStyle = '#D98A4E';
  pen.beginPath();
  pen.arc(...there, r * 0.85, 0, TAU);
  pen.fill();
  text(pen, 'EARTH', earth[0], earth[1] + r + h * 0.1, { font: `700 ${Math.round(h * 0.08)}px ${FACE}`, color: GLOW, align: 'center', track: '2px' });
  const bow = (k) => {
    const [a, b] = view.home ? [there, earth] : [earth, there];
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(Math.PI * k) * h * 0.2];
  };
  const plotted = view.phase !== 'docked' || view.home;
  if (plotted) {
    pen.strokeStyle = view.home ? '#FFD24A' : '#FF8A5C';
    pen.lineWidth = h * 0.025;
    pen.setLineDash([h * 0.05, h * 0.04]);
    pen.beginPath();
    for (let k = 0; k <= 24; k += 1) pen.lineTo(...bow(k / 24));
    pen.stroke();
    pen.setLineDash([]);
  }
  let ship = view.home ? there : earth;
  if (view.phase === 'orbit') {
    const a = view.t * 0.8;
    ship = [there[0] + Math.cos(a) * r * 1.6, there[1] + Math.sin(a) * r * 1.6];
    pen.strokeStyle = 'rgba(230,255,244,0.5)';
    pen.lineWidth = 1.5;
    pen.beginPath();
    pen.arc(...there, r * 1.6, 0, TAU);
    pen.stroke();
  } else if (plotted && view.phase !== 'docked') {
    ship = bow(view.along);
  }
  pen.fillStyle = '#FF4B3E';
  pen.beginPath();
  pen.arc(...ship, h * 0.045, 0, TAU);
  pen.fill();
  const head = view.home ? 'COURSE: HOME' : view.phase === 'docked' ? 'DOCKED: NEW NEW YORK' : 'COURSE: DELIVERY';
  text(pen, 'NAV', w * 0.05, h * 0.15, { font: `800 ${Math.round(h * 0.1)}px ${FACE}`, color: '#FFC9A8', track: '2px' });
  text(pen, head, w * 0.95, h * 0.15, { font: fitFont(pen, head, w * 0.7, Math.round(h * 0.09), FACE, 700, 2), color: GLOW, align: 'right', track: '2px' });
  scan(pen, w, h);
}

// The starboard station's readout: what the ship is doing, and its dark matter, hull and cargo.
function drawStatus(pen, w, h, view) {
  crt(pen, w, h);
  pen.fillStyle = 'rgba(108,198,255,0.14)';
  pen.fillRect(0, 0, w, h * 0.25);
  const word = PHASE[view.phase] ?? 'DOCKED';
  text(pen, word, w / 2, h * 0.17, { font: fitFont(pen, word, w * 0.9, Math.round(h * 0.13), FACE, 800, 2), color: GLOW, align: 'center', track: '2px' });
  const rows = [['DARK MATTER', 0.78, '#C9B8FF'], ['HULL', 0.64, '#6DFFA8'], ['CARGO', 0.4, '#FFD24A']];
  rows.forEach(([name, level, color], k) => {
    const y = h * (0.36 + k * 0.21);
    text(pen, name, w * 0.06, y + h * 0.08, { font: fitFont(pen, name, w * 0.36, Math.round(h * 0.1), FACE, 700, 1), color: GLOW });
    pen.fillStyle = '#1E3540';
    pen.fillRect(w * 0.45, y, w * 0.49, h * 0.1);
    pen.fillStyle = color;
    pen.fillRect(w * 0.45, y, w * 0.49 * level, h * 0.1);
  });
  scan(pen, w, h);
}

// The radar scope's face (20): a yellow disc, its rings and cross-hairs, and the red circle.
function drawScope(pen, w) {
  const c = w / 2;
  pen.fillStyle = '#3A3F3A';
  pen.fillRect(0, 0, w, w);
  pen.fillStyle = TONE.scope;
  pen.beginPath();
  pen.arc(c, c, c * 0.96, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#5E521A';
  pen.lineWidth = w * 0.018;
  for (const r of [0.32, 0.62, 0.9]) {
    pen.beginPath();
    pen.arc(c, c, c * r, 0, TAU);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(c, c * 0.06);
  pen.lineTo(c, w - c * 0.06);
  pen.moveTo(c * 0.06, c);
  pen.lineTo(w - c * 0.06, c);
  pen.stroke();
  pen.strokeStyle = '#C8302A';
  pen.lineWidth = w * 0.03;
  pen.beginPath();
  pen.arc(c, c, c * 0.2, 0, TAU);
  pen.stroke();
}

// The eye panel's card: its size, and its corners, which run round inside its plate's own.
const EYE = { wide: 0.154, high: 0.498, corner: 0.022 };
// The eye panel (24): a grey plate, the slot over the lens, the dark ring round it, the lower grille,
// and the two knobs and the green lamp at its foot. The lens is a part of its own.
function drawEye(pen, w, h) {
  pen.fillStyle = TONE.eye;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#2C2E3A';
  pen.lineWidth = w * 0.05;
  pen.beginPath();
  pen.roundRect(w * 0.04, w * 0.04, w * 0.92, h - w * 0.08, w * (EYE.corner / EYE.wide - 0.04));
  pen.stroke();
  const slab = (color, x, y, wide, high, corner) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.roundRect(x, y, wide, high, corner);
    pen.fill();
  };
  slab('#9A9DAE', w * 0.2, h * 0.06, w * 0.6, h * 0.1, w * 0.09);
  slab('#3A3C4A', w * 0.3, h * 0.09, w * 0.4, h * 0.04, w * 0.05);
  pen.fillStyle = '#2C2E3A';
  pen.beginPath();
  pen.arc(w / 2, h * 0.3, w * 0.3, 0, TAU);
  pen.fill();
  slab('#8E91A2', w * 0.16, h * 0.62, w * 0.68, h * 0.16, w * 0.09);
  for (let k = 0; k < 4; k += 1) slab('#5A5D6C', w * 0.2, h * (0.64 + k * 0.035), w * 0.6, h * 0.012, h * 0.006);
  slab('#2C2E3A', w * 0.14, h * 0.82, w * 0.72, h * 0.12, w * 0.1);
  for (const [x, color] of [[0.3, '#B8BCC8'], [0.5, '#4CD47A'], [0.7, '#B8BCC8']]) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(w * x, h * 0.88, w * 0.06, 0, TAU);
    pen.fill();
  }
}

// A keyboard's keys (23): blue keys in rows on a dark plate.
function drawKeys(pen, w, h) {
  pen.fillStyle = '#1A2630';
  pen.fillRect(0, 0, w, h);
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 9; c += 1) {
      pen.fillStyle = (r * 9 + c) % 7 === 3 ? '#9FD8FF' : '#3E7FD6';
      pen.beginPath();
      pen.roundRect(w * (0.04 + c * 0.106), h * (0.08 + r * 0.225), w * 0.09, h * 0.18, h * 0.04);
      pen.fill();
    }
  }
}

// A station's face, its size and its corners: a plate of toggles in their slots and two round dials (20).
const STATION = { wide: 1.07, high: 0.19, corner: 0.036 };
function drawFace(pen, w, h) {
  pen.fillStyle = '#183634';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3B6460';
  pen.lineWidth = h * 0.04;
  pen.beginPath();
  pen.roundRect(h * 0.04, h * 0.04, w - h * 0.08, h - h * 0.08, h * (STATION.corner / STATION.high - 0.04));
  pen.stroke();
  const slab = (color, x, y, wide, high, corner) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.roundRect(x, y, wide, high, corner);
    pen.fill();
  };
  for (let k = 0; k < 7; k += 1) {
    const x = w * (0.12 + k * 0.08);
    slab('#0B1716', x - w * 0.02, h * 0.22, w * 0.04, h * 0.3, h * 0.07);
    slab('#D9DED6', x - w * 0.008, h * (k % 2 ? 0.2 : 0.32), w * 0.016, h * 0.16, h * 0.035);
  }
  for (const [x, color] of [[0.78, '#FFB347'], [0.9, '#7CE0B0']]) {
    pen.fillStyle = '#2C3B35';
    pen.beginPath();
    pen.arc(w * x, h * 0.42, h * 0.18, 0, TAU);
    pen.fill();
    pen.strokeStyle = color;
    pen.lineWidth = h * 0.05;
    pen.beginPath();
    pen.moveTo(w * x, h * 0.42);
    pen.lineTo(w * x + h * 0.12, h * 0.32);
    pen.stroke();
  }
  slab('#0B1716', w * 0.1, h * 0.7, w * 0.8, h * 0.12, h * 0.06);
}

// A screen of w by h metres with its own canvas, ppm pixels to the metre, redrawn when what it
// shows changes (repaint). `corner` turns its corners.
function display(parent, name, w, h, ppm, o = {}) {
  const texture = canvasTex(Math.round(w * ppm), Math.round(h * ppm), () => {});
  const glass = o.corner ? cardOf(w, h, o.corner) : new THREE.PlaneGeometry(w, h);
  const mesh = new THREE.Mesh(glass, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  mesh.name = name;
  mesh.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
  mesh.rotation.set(o.rx ?? 0, o.ry ?? 0, 0);
  parent.add(mesh);
  return { mesh, texture, shown: '' };
}

function repaint(item, key, paint, view) {
  if (item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

// The room's glazing follows the hull visor's three-pane split. Inside, the sill and head
// turn back into the shoulders, with the deep nose structure screened below the sightline.
function visor(u, t) {
  const turn = Math.abs(u) ** 2.65;
  const x = u * (WIDE + (EDGE_X - WIDE) * turn - (1 - t) * 0.12);
  const y = THREE.MathUtils.lerp(2.19 - 0.45 * turn, 0.74 + 0.11 * turn, t);
  const z = THREE.MathUtils.lerp(FORWARD - 0.56 * (1 - t), EDGE_Z, turn);
  return [x, y, z];
}

const across = Array.from({ length: 25 }, (_, i) => -1 + i / 12);
const along = (t) => across.map((u) => visor(u, t));
const raised = (line, y) => line.map(([x, , z]) => [x, y, z]);

// The window band's glass, head to sill, for the pane helm.js hangs in it.
export const glazing = () => surface([0, 0.33, 0.67, 1].map(along));

function shell(zone, kit, m) {
  const head = along(0);
  const sill = along(1);
  const front = raised(sill, 0);
  // The deck starts at the bulkhead's line, where the hall's ends, so the two never overlap.
  const port = SIDE.slice(0, -1).reverse().map(([z, x]) => [x, Math.max(AFT, z)]);
  const starboard = SIDE.slice(0, -1).map(([z, x]) => [-x, Math.max(AFT, z)]);
  const deck = [...starboard, ...front.map(([x, , z]) => [x, z]), ...port];
  const floor = place(zone, new THREE.ShapeGeometry(shapeOf(deck.map(([x, z]) => [x, -z]))), m.deck);
  floor.name = 'bridge-deck';
  floor.rotation.x = -Math.PI / 2;

  kit.add(surface([sill, sill.map(([x, y, z]) => [x, y - 0.075, z - 0.1]), front.map(([x, y, z]) => [x, y, z - 0.105])]), m.fascia);
  kit.add(surface([head, head.map(([x, , z]) => [x * 0.96, CEIL - 0.18, z - 0.21]), head.map(([x, , z]) => [x * 0.94, CEIL, z - 0.49])]), m.crown);
  kit.add(surface([head.map(([x, , z]) => [x * 0.94, CEIL, z - 0.49]), head.map(([x]) => [x * 0.94, CEIL, AFT - 0.01])]), m.ceiling);
  barRun(kit, head, 0.042, 0.044, m.olive);
  barRun(kit, sill, 0.045, 0.045, m.olive);
  for (const u of [-1, -MULLION, MULLION, 1]) {
    const line = [0, 0.33, 0.67, 1].map((t) => visor(u, t));
    barRun(kit, line, 0.039, 0.042, m.olive);
  }
  const trim = sill.map(([x, y, z]) => [x, y - 0.085, z - 0.112]);
  barRun(kit, trim, 0.028, 0.04, m.sill);
  barRun(kit, trim.map(([x, y, z]) => [x, y - 0.24, z - 0.035]), 0.029, 0.028, m.rail);
  for (const u of [-0.77, -0.54, -0.3, 0.3, 0.54, 0.77]) {
    const [x, y, z] = visor(u, 1);
    kit.add(new THREE.CylinderGeometry(0.023, 0.023, 0.04, 8).rotateX(Math.PI / 2), m.steel, x, y - 0.325, z - 0.1);
  }

  for (const side of [-1, 1]) {
    const knee = SIDE.map(([z, x]) => [side * (x - 0.02), 0.78, z]);
    const foot = SIDE.map(([z, x]) => [side * x, 0, z - 0.001]);
    const ledge = SIDE.map(([z, x]) => [side * (x - 0.055), 1.12, z]);
    const shoulder = SIDE.map(([z, x]) => [side * (x - 0.14), 1.82, z]);
    const eave = SIDE.map(([z, x]) => [side * (x - 0.35), 2.2, z]);
    const roof = SIDE.map(([z, x]) => [side * Math.min(2.21, x - 0.37), CEIL, z]);
    kit.add(surface([foot, knee, ledge]), m.wall);
    kit.add(surface([shoulder, eave, roof]), m.wall);
    kit.add(surface([ledge.slice(0, 2), shoulder.slice(0, 2)]), m.wall);
    const sideGlass = place(zone, surface([ledge.slice(1), shoulder.slice(1)]), basic('#A1BAC8', { opacity: 0.12, fog: false }));
    sideGlass.userData.outside = 'window';
    sideGlass.name = side > 0 ? 'pe-bridge-port-window' : 'pe-bridge-starboard-window';
    barRun(kit, ledge.slice(1), 0.061, 0.052, m.olive);
    barRun(kit, shoulder.slice(1), 0.062, 0.06, m.olive);
    for (const k of [1, 3, 4]) kit.bar(ledge[k], shoulder[k], 0.065, 0.063, m.olive, 0.025);
    barRun(kit, foot.map(([x, , z]) => [x - side * 0.022, 0.09, z]), 0.055, 0.11, m.housing);
    barRun(kit, eave.map(([x, y, z]) => [x - side * 0.04, y - 0.035, z]), 0.08, 0.105, m.housing);
    const end = [visor(side, 0), visor(side, 0.42), visor(side, 1), [side * EDGE_X, 0, EDGE_Z]];
    kit.add(surface([[eave.at(-1), shoulder.at(-1), knee.at(-1), foot.at(-1)], end]), m.wall);
  }

  // The season-one forward bench fits below the glass and behind the walkable command area.
  kit.add(cushion(1.82, 0.34, 0.13, 0.10, 0.023), m.tan, 0, 0.60, FORWARD - 0.68, 0, -0.12);
  kit.add(cushion(1.85, 0.37, 0.10, 0.09, 0.022).rotateX(Math.PI / 2), m.seatPad, 0, 0.44, FORWARD - 0.49);
  kit.add(cushion(1.77, 0.26, 0.24, 0.04, 0.017), m.pedestal, 0, 0.27, FORWARD - 0.49);
  for (const x of [-0.64, 0.64]) kit.add(new THREE.BoxGeometry(0.11, 0.18, 0.18), m.pedestal, x, 0.09, FORWARD - 0.49);
}

function overhead(kit, m) {
  // Segmented blue lenses follow the curved brow; six downlights sit just inside them.
  const brow = (u) => {
    const [x, , z] = visor(u, 0);
    return [x * 0.975, 2.23 - 0.055 * Math.abs(u), z - 0.237];
  };
  for (const [left, right] of [[-0.97, -0.48], [-0.36, 0.36], [0.48, 0.97]]) {
    const points = Array.from({ length: 9 }, (_, i) => brow(THREE.MathUtils.lerp(left, right, i / 8)));
    barRun(kit, points, 0.13, 0.05, m.housing);
    for (let i = 1; i < points.length; i += 1) {
      const a = new THREE.Vector3(...points[i - 1]);
      const b = new THREE.Vector3(...points[i]);
      const at = a.clone().lerp(b, 0.5);
      const yaw = -Math.atan2(b.z - a.z, b.x - a.x);
      const width = a.distanceTo(b) - 0.007;
      const lens = i === 1 || i === points.length - 1
        ? cushion(width, 0.084, 0.022, 0.021, 0.006).rotateX(Math.PI / 2)
        : new THREE.BoxGeometry(width, 0.019, 0.084);
      kit.add(lens, lit('#64ADD4'), at.x, at.y - 0.027, at.z, yaw);
    }
  }
  for (const u of [-0.84, -0.62, -0.30, 0.30, 0.62, 0.84]) {
    const [x, y, z] = brow(u);
    kit.add(new THREE.CylinderGeometry(0.068, 0.083, 0.037, 16), m.housing, x * 0.96, y + 0.065, z - 0.24);
    kit.add(new THREE.CylinderGeometry(0.061, 0.061, 0.013, 12), lit('#97C855'), x * 0.96, y + 0.042, z - 0.24);
    kit.add(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 10), lit('#E3E782'), x * 0.96, y + 0.039, z - 0.24);
  }

  for (const side of [-1, 1]) {
    const rail = [side * 1.92, 2.353, 8.54];
    kit.add(cushion(0.17, 1.95, 0.09, 0.06, 0.023).rotateX(Math.PI / 2), m.housing, ...rail);
    kit.add(new THREE.CylinderGeometry(0.043, 0.043, 1.74, 12).rotateX(Math.PI / 2), lit('#C3D76B'), rail[0], rail[1] - 0.04, rail[2]);
  }
  for (const [z, length] of [[7.75, 0.8], [8.8, 1.18], [9.85, 0.72]]) {
    kit.add(cushion(1.66, length, 0.023, 0.11, 0.008).rotateX(Math.PI / 2), m.housing, 0, CEIL - 0.015, z);
    kit.add(cushion(1.52, length - 0.13, 0.025, 0.09, 0.008).rotateX(Math.PI / 2), m.inset, 0, CEIL - 0.031, z);
  }
  const fascia = [0, 2.28, 10.51];
  kit.add(cushion(0.8, 0.112, 0.086, 0.025, 0.012), m.housing, ...fascia);
  for (const [x, color] of [[-0.035, '#D15D9D'], [0.155, '#AE579B']]) {
    const triangle = new THREE.ExtrudeGeometry(shapeOf([[-0.053, 0.032], [0.053, 0.032], [0, -0.036]]), { depth: 0.002, bevelEnabled: true, bevelSize: 0.006, bevelOffset: -0.006, bevelThickness: 0.004, bevelSegments: 3 });
    kit.add(smoothed(triangle, 0.9), lens(color), x, fascia[1], fascia[2] - 0.045, Math.PI);
  }
  for (const x of [-0.3, -0.195]) kit.add(roundedBox(0.068, 0.052, 0.018, 0.008), lens('#4987AB'), x, fascia[1], fascia[2] - 0.043);
  kit.add(new THREE.CylinderGeometry(0.019, 0.024, 0.27, 10), m.dark, -0.79, 2.345, 9.1);
  for (const y of [2.32, 2.35, 2.38, 2.41]) kit.add(new THREE.CylinderGeometry(0.028, 0.028, 0.016, 10), m.cable, -0.79, y, 9.1);
  kit.add(cushion(0.145, 0.094, 0.105, 0.02, 0.012), m.bevel, -0.79, 2.204, 9.1);
  kit.add(new THREE.BoxGeometry(0.055, 0.042, 0.009), lit('#81B4CB'), -0.812, 2.205, 9.047);
  kit.add(new THREE.CylinderGeometry(0.013, 0.013, 0.014, 10).rotateX(Math.PI / 2), m.dark, -0.75, 2.204, 9.044);

  const curve = new THREE.CatmullRomCurve3([[-2.1, 2.41, 8.98], [-2.29, 2.13, 9.24], [-2.32, 1.45, 9.7], [-2.17, 0.98, 10.05]].map((p) => new THREE.Vector3(...p)));
  kit.add(new THREE.TubeGeometry(curve, 28, 0.031, 14, false), m.hose);
  for (const t of [0.04, 0.24, 0.46, 0.7, 0.94]) {
    const orient = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangent(t));
    kit.put(new THREE.TorusGeometry(0.032, 0.009, 8, 18), m.steel, new THREE.Matrix4().compose(curve.getPoint(t), orient, new THREE.Vector3(1, 1, 1)));
  }
}

function sideFittings(kit, m) {
  for (const side of [-1, 1]) {
    for (const [z, material] of [[8.13, m.redPanel], [8.46, m.tan]]) {
      kit.add(panel(0.29, 0.66, 0.047, 0.038, 0.013), material, side * 2.67, 0.68, z, -side * 1.4);
    }
  }
}

function monitor(zone, kit, m, side, name) {
  const x = side * 1.15;
  const y = 2.222;
  const z = 10.12;
  kit.add(new THREE.BoxGeometry(0.29, 0.06, 0.16), m.housing, x, 2.44, z + 0.03);
  for (const dx of [-0.145, 0.145]) kit.add(new THREE.BoxGeometry(0.038, 0.21, 0.1), m.bevel, x + dx, 2.345, z + 0.03);
  const group = groupAt(zone, x, y, z);
  group.rotation.set(-0.22, side * 0.14, 0);
  const body = batch();
  body.add(cushion(0.46, 0.335, 0.34, 0.06, 0.035), m.monitor, 0, 0, 0.025);
  body.add(cushion(0.42, 0.293, 0.05, 0.05, 0.014), m.bevel, 0, 0, -0.136);
  body.add(cushion(0.386, 0.269, 0.022, 0.049, 0.007), m.dark, 0, 0, -0.157);
  body.add(new THREE.BoxGeometry(0.025, 0.011, 0.013), lit('#91BEA0'), 0.173, -0.143, -0.162);
  body.done(group);
  return display(group, name, SCREEN.w, SCREEN.h, 1100, { z: -0.17, ry: Math.PI, corner: 0.038 });
}
// The stations make two arms of a shallow console arc, with a clear space around the helm.
function desk(zone, m, side) {
  const { at: [x, z] } = ROOM.stations.find((station) => station.side === side);
  const group = groupAt(zone, x, 0, z);
  group.rotation.y = side * -0.10;
  const front = 0.69;
  const back = 0.83;
  const width = 1.3;
  const depth = 0.55;
  const profile = shapeOf([[-0.23, 0], [0.24, 0], [0.29, back], [-0.26, front]]);
  const body = new THREE.ExtrudeGeometry(profile, { depth: width, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.021, bevelSegments: 3 });
  place(group, smoothed(body.translate(0, 0, -width / 2).rotateY(-Math.PI / 2), 0.7), m.desk);
  const top = groupAt(group, 0, (front + back) / 2 + 0.028, 0.015);
  top.name = side > 0 ? 'pe-scope-desk' : 'pe-keyboard-desk';
  top.rotation.x = -Math.atan2(back - front, depth);
  const trim = batch();
  trim.add(cushion(1.366, 0.575, 0.054, 0.043, 0.014).rotateX(Math.PI / 2), m.deskTop, 0, 0, 0);
  trim.add(cushion(1.14, 0.085, 0.028, 0.025, 0.009), m.dark, 0, 0.1, -0.265);
  trim.add(cushion(1.22, 0.1, 0.05, 0.03, 0.012), m.tan, 0, 0.059, 0.225);
  for (let i = 0; i < 14; i += 1) {
    trim.add(roundedBox(0.031, 0.017, 0.039, 0.006), i % 5 === 4 ? m.housing : lens('#70BF91'), (i - 6.5) * 0.078, 0.109, 0.22);
  }
  trim.done(top);
  const returnX = -side * 0.725;
  place(group, cushion(0.27, 0.27, 0.65, 0.069, 0.007).rotateX(Math.PI / 2), m.desk, returnX, 0.329, 0.14);
  place(group, cushion(0.29, 0.281, 0.038, 0.066, 0.014).rotateX(Math.PI / 2), m.deskTop, returnX, 0.665, 0.14);
  // The switch plate belongs on the vertical skirt. Parenting it to the raked top
  // would stand it upright between the operator's face and the instruments.
  const skirt = groupAt(group, 0, 0.39, -0.271);
  skirt.rotation.x = -Math.atan2(0.03, front);
  place(skirt, cushion(1.15, 0.23, 0.035, 0.028, 0.012), m.inset);
  roundSign(skirt, STATION.wide, STATION.high, STATION.corner, drawFace, { z: -0.019, ry: Math.PI, ppm: 960 });
  return top;
}

function stationLamps(top, x, z) {
  return ['#70BF91', '#C9A34E', '#B85D48', '#69A2C5', '#75B990'].map((tone, i) =>
    place(top, roundedBox(0.033, 0.016, 0.03, 0.006), lens(tone), x + (i % 3) * 0.054, 0.033, z + Math.floor(i / 3) * 0.045));
}

function portStation(zone, m) {
  const top = desk(zone, m, 1);
  const parts = batch();
  const face = groupAt(top, 0.23, 0.138, 0.064);
  face.rotation.x = 0.73;
  parts.add(new THREE.CylinderGeometry(0.183, 0.186, 0.083, 40).rotateX(Math.PI / 2), m.monitor, 0, 0, 0);
  parts.add(new THREE.TorusGeometry(0.15, 0.021, 12, 40), m.bevel, 0, 0, -0.046);
  parts.done(face);
  const dial = sign(face, 0.28, 0.28, drawScope, { z: -0.047, ry: Math.PI, ppm: 640, transparent: true });
  dial.name = 'pe-radar-face';
  dial.geometry.dispose();
  dial.geometry = new THREE.CircleGeometry(0.14, 40);
  const sweep = groupAt(face, 0, 0, -0.049);
  place(sweep, new THREE.PlaneGeometry(0.004, 0.126).translate(0, 0.063, 0), lit('#FAEDAB')).rotation.y = Math.PI;

  const kit = batch();
  kit.add(cushion(0.199, 0.15, 0.093, 0.028, 0.012), m.monitor, -0.096, 0.108, 0.124);
  kit.add(cushion(0.166, 0.114, 0.014, 0.019, 0.004, 5), m.dark, -0.096, 0.108, 0.074);
  for (let i = 0; i < 14; i += 1) {
    const x = -0.493 + i * 0.077;
    const z = -0.193 + 0.098 * (x / 0.58) ** 2;
    kit.add(roundedBox(0.071, 0.029, 0.094, 0.008), m.keys, x, 0.036, z, 0, i % 2 ? 0.06 : 0);
    kit.add(roundedBox(0.061, 0.011, 0.024, 0.004), m.tan, x, 0.053, z + 0.025);
  }
  kit.done(top);
  roundSign(top, 0.143, 0.086, 0.012, (pen, w, h) => {
    pen.fillStyle = '#293E53';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#77B5CA';
    pen.lineWidth = h * 0.04;
    pen.beginPath();
    pen.moveTo(w * 0.06, h * 0.65);
    pen.lineTo(w * 0.31, h * 0.66);
    pen.lineTo(w * 0.38, h * 0.39);
    pen.lineTo(w * 0.50, h * 0.75);
    pen.lineTo(w * 0.59, h * 0.52);
    pen.lineTo(w * 0.94, h * 0.51);
    pen.stroke();
    scan(pen, w, h);
  }, { x: -0.096, y: 0.109, z: 0.065, ry: Math.PI, ppm: 700 });
  const caution = groupAt(top, -0.464, 0.029, 0.031);
  caution.name = 'pe-caution';
  place(caution, new THREE.CylinderGeometry(0.046, 0.05, 0.023, 16), m.bevel, 0, 0.012, 0);
  const dome = place(caution, new THREE.SphereGeometry(0.037, 16, 8, 0, TAU, 0, Math.PI / 2), std('#8A3C34', { rough: 0.32 }), 0, 0.025, 0);
  return { sweep, caution: dome, lamps: stationLamps(top, -0.31, -0.06) };
}

function starboardStation(zone, m) {
  const top = desk(zone, m, -1);
  const screen = groupAt(top, 0.09, 0.154, 0.112);
  screen.rotation.x = 0.55;
  const body = batch();
  body.add(cushion(0.305, 0.266, 0.144, 0.045, 0.023), m.monitor);
  body.add(cushion(0.271, 0.224, 0.024, 0.04, 0.008), m.dark, 0, 0, -0.07);
  body.add(cushion(0.101, 0.092, 0.083, 0.019, 0.012), m.monitor, 0, 0.152, 0.018);
  body.add(new THREE.CylinderGeometry(0.022, 0.025, 0.015, 14).rotateX(Math.PI / 2), m.dark, 0, 0.163, -0.03);
  body.done(screen);
  const status = display(screen, 'pe-status', 0.241, 0.195, 850, { z: -0.084, ry: Math.PI, corner: 0.03 });
  const kit = batch();
  kit.add(cushion(0.42, 0.17, 0.026, 0.039, 0.009).rotateX(Math.PI / 2), m.bevel, 0.09, 0.034, -0.082);
  for (const x of [-0.06, 0.24]) {
    kit.add(new THREE.BoxGeometry(0.033, 0.015, 0.102), m.dark, x, 0.048, -0.082);
    kit.add(new THREE.CylinderGeometry(0.01, 0.013, 0.105, 10), m.steel, x, 0.096, -0.09, 0, -0.2);
    kit.add(cushion(0.078, 0.026, 0.026, 0.012, 0.007), m.orange, x, 0.149, -0.105);
  }
  for (const x of [0.036, 0.071, 0.106, 0.141]) kit.add(roundedBox(0.026, 0.016, 0.032, 0.005), m.keys, x, 0.052, -0.091);
  kit.add(cushion(0.347, 0.193, 0.035, 0.025, 0.009).rotateX(Math.PI / 2), m.bevel, -0.371, 0.031, -0.009);
  kit.done(top);
  roundSign(top, 0.319, 0.166, 0.02, drawKeys, { x: -0.371, y: 0.051, z: -0.009, rx: -Math.PI / 2, ppm: 1400 });
  return { status, lamps: stationLamps(top, 0.38, -0.102) };
}

function crewSeat(zone, m, { at, name }) {
  const seat = groupAt(zone, at[0], 0, at[1]);
  seat.name = name;
  const kit = batch();
  kit.add(new THREE.CylinderGeometry(0.174, 0.223, 0.069, 36), m.pedestal, 0, 0.037, 0);
  kit.add(new THREE.CylinderGeometry(0.057, 0.077, 0.36, 16), m.bevel, 0, 0.225, 0);
  kit.add(cushion(0.515, 0.46, 0.105, 0.081, 0.026, 8).rotateX(Math.PI / 2), m.tan, 0, 0.441, 0.035);
  kit.add(cushion(0.437, 0.385, 0.08, 0.074, 0.027, 8).rotateX(Math.PI / 2), m.seatPad, 0, 0.512, 0.029);
  kit.add(cushion(0.498, 0.575, 0.13, 0.104, 0.032, 9), m.tan, 0, 0.742, -0.206, 0, -0.17);
  kit.add(cushion(0.408, 0.455, 0.076, 0.09, 0.025, 8), m.seatPad, 0, 0.765, -0.143, 0, -0.17);
  kit.add(cushion(0.275, 0.155, 0.114, 0.06, 0.026, 8), m.tan, 0, 1.078, -0.26, 0, -0.14);
  for (const x of [-0.153, 0.153]) {
    for (const y of [0.67, 0.87]) kit.add(cushion(0.036, 0.113, 0.012, 0.01, 0.004), m.seam, x, y, -0.275 - (y - 0.74) * 0.17, 0, -0.17);
  }
  kit.done(seat);
  return seat;
}

// The helm (helm.js) places the chair, the column and the throttle and keeps what moves and answers
// to a hand. Here each is built round those parts in the room's materials.
function captainChair({ seat }, m) {
  const [wide, high] = REFIT.bridge.chair;
  const hw = wide / 2;
  const shell = new THREE.Shape();
  shell.moveTo(-0.29, 0.44);
  shell.bezierCurveTo(-0.42, 0.46, -0.45, 0.58, -0.37, 0.67);
  shell.bezierCurveTo(-0.25, 0.76, -hw, 0.86, -hw, 1.01);
  shell.bezierCurveTo(-hw, 1.18, -0.31, 1.245, -0.16, 1.245);
  shell.lineTo(0.16, 1.245);
  shell.bezierCurveTo(0.31, 1.245, hw, 1.18, hw, 1.01);
  shell.bezierCurveTo(hw, 0.86, 0.25, 0.76, 0.37, 0.67);
  shell.bezierCurveTo(0.45, 0.58, 0.42, 0.46, 0.29, 0.44);
  shell.quadraticCurveTo(0, 0.38, -0.29, 0.44);
  const opening = new THREE.Path();
  opening.moveTo(-0.205, 1.105);
  opening.bezierCurveTo(-0.26, 0.99, -0.17, 0.605, -0.078, 0.54);
  opening.quadraticCurveTo(0, 0.494, 0.078, 0.54);
  opening.bezierCurveTo(0.17, 0.605, 0.26, 0.99, 0.205, 1.105);
  opening.quadraticCurveTo(0, 1.16, -0.205, 1.105);
  shell.holes.push(opening);

  const kit = batch();
  kit.add(new THREE.CylinderGeometry(0.213, 0.273, 0.073, 40), m.pedestal, 0, 0.041, 0.012);
  kit.add(new THREE.CylinderGeometry(0.08, 0.09, 0.33, 18), m.hose, 0, 0.23, 0.012);
  kit.add(new THREE.CylinderGeometry(0.265, 0.277, 0.018, 40), m.bevel, 0, 0.011, 0.012);
  kit.add(cushion(0.66, 0.56, 0.097, 0.098, 0.025).rotateX(Math.PI / 2), m.chair, 0, 0.455, 0.023);
  kit.add(cushion(0.575, 0.513, 0.1, 0.09, 0.031).rotateX(Math.PI / 2), m.upholstery, 0, 0.523, 0.035);
  const back = groupAt(seat, 0, 0, -0.2);
  back.rotation.x = -0.16;
  const molding = new THREE.ExtrudeGeometry(shell, { depth: 0.105, bevelEnabled: true, bevelThickness: 0.027, bevelSize: 0.025, bevelSegments: 4, curveSegments: 8 });
  place(back, smoothed(molding.translate(0, 0, -0.0525), 0.9), m.chair);
  const trim = batch();
  trim.add(cushion(0.297, 0.157, 0.142, 0.065, 0.026, 8), m.chair, 0, high - 0.073, 0.018);
  const pads = [0.174, 0.254, 0.319, 0.376, 0.408];
  for (let i = 0; i < pads.length; i += 1) {
    const y = 0.58 + 0.115 * i;
    trim.add(cushion(pads[i] + 0.026, 0.121, 0.081, 0.046, 0.017), m.seam, 0, y, 0);
    trim.add(cushion(pads[i], 0.109, 0.098, 0.05, 0.037), m.upholstery, 0, y, 0.002);
  }
  // the arms, each with its button plate lying along the crown of its padding, in the arm's own tilt
  for (const side of [-1, 1]) {
    const arm = (part, material) => kit.add(part, material, side * 0.333, 0.665, 0.064, side * -0.04, -0.08);
    arm(cushion(0.135, 0.103, 0.438, 0.049, 0.029), m.chair);
    arm(cushion(0.074, 0.13, 0.015, 0.014, 0.005).rotateX(Math.PI / 2).translate(0, 0.0525, 0.1), m.seam);
    for (const [i, tone] of ['#7AB68A', '#C9AD56', '#AA6157'].entries()) arm(roundedBox(0.024, 0.014, 0.024, 0.005).translate(0, 0.0635, 0.062 + i * 0.038), lens(tone));
  }
  trim.done(back);
  kit.done(seat);
}

// The card on the hood's plate: its size, and its corners, which run round inside the plate's own.
const HOOD = { wide: 0.357, high: 0.264, corner: 0.072 };
function hoodFace(pen, w, h) {
  pen.fillStyle = '#5C6068';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#797D80';
  pen.lineWidth = h * 0.032;
  pen.beginPath();
  pen.roundRect(h * 0.075, h * 0.075, w - h * 0.15, h * 0.85, h * (HOOD.corner / HOOD.high - 0.075));
  pen.stroke();
  pen.fillStyle = '#333F43';
  pen.beginPath();
  pen.arc(w * 0.5, h * 0.28, h * 0.218, 0, TAU);
  pen.fill();
  pen.fillStyle = '#7FB68B';
  pen.beginPath();
  pen.arc(w * 0.5, h * 0.28, h * 0.181, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#305943';
  pen.lineWidth = h * 0.013;
  for (let i = 0; i < 8; i += 1) {
    const a = Math.PI * (0.83 + i * 0.19);
    pen.beginPath();
    pen.moveTo(w * 0.5 + Math.cos(a) * h * 0.135, h * 0.28 + Math.sin(a) * h * 0.135);
    pen.lineTo(w * 0.5 + Math.cos(a) * h * 0.16, h * 0.28 + Math.sin(a) * h * 0.16);
    pen.stroke();
  }
  pen.strokeStyle = '#172B22';
  pen.lineWidth = h * 0.025;
  pen.beginPath();
  pen.moveTo(w * 0.5, h * 0.28);
  pen.lineTo(w * 0.537, h * 0.16);
  pen.stroke();
}

function helmColumn({ column, panel, home }, m) {
  const kit = batch();
  const outline = new THREE.Shape();
  outline.moveTo(-0.239, 0.08);
  outline.bezierCurveTo(-0.286, 0.24, -0.28, 0.45, -0.211, 0.72);
  outline.bezierCurveTo(-0.161, 0.989, -0.075, 1.017, 0, 1.024);
  outline.bezierCurveTo(0.075, 1.017, 0.161, 0.989, 0.211, 0.72);
  outline.bezierCurveTo(0.28, 0.45, 0.286, 0.24, 0.239, 0.08);
  outline.lineTo(-0.239, 0.08);
  kit.add(smoothed(new THREE.ExtrudeGeometry(outline, { depth: 0.18, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.037, bevelSegments: 5, curveSegments: 10 }), 0.9), m.column, 0, 0, -0.018);
  kit.add(cushion(0.535, 0.46, 0.069, 0.061, 0.016).rotateX(Math.PI / 2), m.bevel, 0, 0.039, -0.023);
  kit.add(cushion(0.44, 0.37, 0.053, 0.045, 0.014).rotateX(Math.PI / 2), m.dark, 0, 0.08, -0.021);

  place(panel, cushion(0.418, 0.322, 0.075, 0.084, 0.018, 9), m.bevel, 0, 0, -0.04);
  roundSign(panel, HOOD.wide, HOOD.high, HOOD.corner, hoodFace, { z: -0.083, ry: Math.PI, ppm: 850 });
  for (const x of [-0.122, -0.072, 0.083, 0.134]) {
    place(panel, new THREE.CylinderGeometry(0.016, 0.017, 0.009, 12).rotateX(Math.PI / 2), m.dark, x, -0.09, -0.089);
    place(panel, new THREE.CylinderGeometry(0.0055, 0.0065, 0.038, 8), m.steel, x, -0.081, -0.105).rotation.x = -0.64;
  }
  for (const x of [-0.118, 0.118]) {
    place(panel, new THREE.CylinderGeometry(0.023, 0.025, 0.01, 14).rotateX(Math.PI / 2), m.dark, x, -0.032, -0.088);
    place(panel, new THREE.SphereGeometry(0.019, 14, 6, 0, TAU, 0, Math.PI / 2).rotateX(-Math.PI / 2), m.keys, x, -0.032, -0.094);
  }

  const yoke = [[-0.206, 0.984, -0.257], [-0.184, 0.89, -0.257], [-0.126, 0.854, -0.26], [0, 0.838, -0.264], [0.126, 0.854, -0.26], [0.184, 0.89, -0.257], [0.206, 0.984, -0.257]];
  kit.add(new THREE.CylinderGeometry(0.042, 0.048, 0.19, 16).rotateX(Math.PI / 2), m.dark, 0, 0.823, -0.185);
  kit.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(yoke.map((p) => new THREE.Vector3(...p))), 32, 0.023, 14), m.grip);
  for (const side of [-1, 1]) {
    kit.add(cushion(0.057, 0.138, 0.057, 0.022, 0.018), m.grip, side * 0.208, 1.01, -0.255, 0, 0, -side * 0.17);
    kit.add(new THREE.SphereGeometry(0.019, 12, 8), m.tan, side * 0.218, 1.079, -0.254);
  }
  kit.add(cushion(0.155, 0.069, 0.076, 0.029, 0.015), m.deskTop, 0, 0.838, -0.27);
  kit.done(column);
  place(home, cushion(0.122, 0.144, 0.032, 0.02, 0.009), m.dark, 0, 0, -0.018);
}

function throttleScale(pen, w, h) {
  pen.fillStyle = '#8ABD89';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#315E45';
  pen.lineWidth = h * 0.075;
  for (let i = 0; i < 11; i += 1) {
    const x = w * (0.07 + i * 0.085);
    pen.beginPath();
    pen.moveTo(x, h * 0.12);
    pen.lineTo(x, h * (i % 5 === 0 ? 0.7 : 0.52));
    pen.stroke();
  }
}

function helmThrottle({ top, throttle }, m) {
  const kit = batch();
  kit.add(cushion(0.303, 0.303, 0.034, 0.035, 0.008).rotateX(Math.PI / 2), m.bevel, -0.003, 0.006, -0.02);
  kit.add(cushion(0.205, 0.252, 0.012, 0.028, 0.004).rotateX(Math.PI / 2), m.dark, -0.035, 0.024, -0.03);
  kit.add(cushion(0.059, 0.244, 0.014, 0.023, 0.005, 8).rotateX(Math.PI / 2), m.deskTop, 0.105, 0.024, -0.025);
  for (const [i, mat] of [m.keys, m.buttonBlue, m.buttonYellow].entries()) {
    const z = -0.097 + i * 0.073;
    kit.add(new THREE.CylinderGeometry(0.024, 0.024, 0.009, 16), m.dark, 0.105, 0.034, z);
    kit.add(new THREE.SphereGeometry(0.02, 16, 8).scale(1, 0.32, 1), mat, 0.105, 0.04, z);
  }
  kit.done(top);
  roundSign(top, 0.164, 0.051, 0.013, throttleScale, { x: -0.036, y: 0.04, z: 0.056, rx: -Math.PI / 2, ppm: 1050 });
  const paddles = batch();
  for (const x of [-0.045, 0.045]) {
    paddles.add(cushion(0.067, 0.076, 0.105, 0.025, 0.021), m.paddle, x, 0.027, -0.005);
    paddles.add(new THREE.BoxGeometry(0.012, 0.008, 0.056), m.keys, x, 0.068, -0.004);
  }
  paddles.done(throttle);
}
function arched(x, half, spring) {
  return [[x - half, 0], ...Array.from({ length: 25 }, (_, i) => {
    const a = Math.PI * (1 - i / 24);
    return [x + half * Math.cos(a), spring + half * Math.sin(a)];
  }), [x + half, 0]];
}

function bulkheadFace(parent, mat, z, opening) {
  const outline = [[2.93, -0.018], [2.89, 1.79], [2.59, 2.23], [2.25, CEIL], [-2.25, CEIL], [-2.59, 2.23], [-2.89, 1.79], [-2.93, -0.018], ...opening];
  return place(parent, new THREE.ShapeGeometry(shapeOf(outline)), mat, 0, 0, z);
}

// The hall's centerline opening turns inside the rear partition to the blue arch to port.
function aftBulkhead(zone, fittings, m) {
  const aft = groupAt(zone, 0, 0, 0);
  bulkheadFace(aft, m.wall, AFT - 0.006, arched(0, LAYOUT.bridge.door[0] / 2, 1.71));
  bulkheadFace(aft, m.bridgeWall, ARCH.z + 0.065, arched(ARCH_X, ARCH.half, ARCH.spring));
  const frame = batch();
  frame.add(new THREE.BoxGeometry(0.35, 2.38, 0.055), m.wall, -0.693, 1.19, AFT + 0.25);
  frame.add(new THREE.BoxGeometry(2.46, 0.022, 0.77), m.deck, 0.51, -0.014, AFT + 0.36);
  frame.add(new THREE.BoxGeometry(2.2, 0.055, 0.77), m.ceiling, 0.52, CEIL - 0.055, AFT + 0.36);
  frame.add(new THREE.BoxGeometry(0.79, 0.022, 0.10), lit('#C5D9A8'), 0.43, CEIL - 0.094, AFT + 0.37);
  const outer = arched(0, ARCH.half + ARCH.frame, ARCH.spring);
  const inner = arched(0, ARCH.half, ARCH.spring).reverse();
  const arch = shapeOf([...outer, ...inner]);
  frame.add(smoothed(new THREE.ExtrudeGeometry(arch, { depth: 0.174, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3 })), m.doorFrame, ARCH_X, 0, ARCH.z - 0.09);

  // The long slots follow the jambs and the curve of the arch.
  const r = ARCH.half + ARCH.frame * 0.55;
  for (const face of [-1, 1]) {
    const z = ARCH.z + face * 0.098;
    for (const side of [-1, 1]) {
      for (const y of [0.26, 0.65, 1.04, 1.43]) {
        frame.add(panel(0.019, 0.255, 0.011, 0.009, 0.004, 4), m.dark, ARCH_X + side * r, y, z);
      }
    }
    for (let i = 0; i < 7; i += 1) {
      const a0 = Math.PI * (i + 0.16) / 7;
      const a1 = Math.PI * (i + 0.84) / 7;
      const end = 0.006 / r;
      frame.add(ringSlot(r, a0 - end, a1 + end, 0.015, 0.012, 0.004), m.dark, ARCH_X, ARCH.spring, z);
    }
  }
  frame.done(aft);

  const leaves = [-1, 1].map((side) => {
    const leaf = groupAt(zone, ARCH_X, 0, ARCH.z);
    const w = ARCH.half + 0.01;
    const top = Array.from({ length: 15 }, (_, i) => {
      const a = (i * Math.PI) / 28;
      return [side * w * Math.cos(a), ARCH.spring + w * Math.sin(a)];
    });
    const panel = shapeOf([[side * 0.006, 0], [side * w, 0], ...top, [side * 0.006, ARCH.spring + w]]);
    const trim = batch();
    trim.add(smoothed(new THREE.ExtrudeGeometry(panel, { depth: 0.042, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.003, bevelSegments: 3 })), m.door, 0, 0, -0.021);
    for (const dir of [-1, 1]) {
      const symbol = shapeOf([[0, 1.69], [dir * side * 0.101, 1.858], [0, 1.884]]);
      trim.add(smoothed(new THREE.ExtrudeGeometry(symbol, { depth: 0.005, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.004, bevelSegments: 2 }), 0.9), m.mark, 0, 0, dir * 0.033, dir < 0 ? Math.PI : 0);
    }
    trim.done(leaf);
    return { leaf, side };
  });

  const service = batch();
  const z = ARCH.z + 0.069;
  const ex = 0.105;
  const fx = -0.53;
  for (const x of [0.34, -0.21, -1.18, -2.02]) {
    service.add(new THREE.BoxGeometry(0.008, 2.23, 0.007), m.housing, x, 1.115, z);
    for (let i = 0; i < 7; i += 1) service.add(new THREE.SphereGeometry(0.0088, 8, 6), m.bevel, x - 0.02, 0.18 + i * 0.31, z + 0.004);
  }
  service.add(cushion(0.198, 0.55, 0.045, 0.022, 0.009, 8), m.bevel, ex, 1.365, z + 0.015);
  service.add(new THREE.TorusGeometry(0.036, 0.009, 10, 28), m.steel, ex, 1.474, z + 0.048);
  service.add(new THREE.SphereGeometry(0.03, 18, 9, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), m.eyeLens, ex, 1.474, z + 0.053);
  service.add(new THREE.SphereGeometry(0.007, 10, 5), lit('#F7B384'), ex - 0.008, 1.482, z + 0.081);

  service.add(panel(0.34, 0.46, 0.125, 0.032, 0.016), m.fuse, fx, 1.44, z + 0.047);
  service.add(panel(0.293, 0.407, 0.033, 0.026, 0.011), m.bevel, fx, 1.44, z + 0.116);
  service.add(panel(0.262, 0.376, 0.023, 0.022, 0.008), m.fuse, fx, 1.44, z + 0.135);
  service.add(new THREE.BoxGeometry(0.022, 0.074, 0.024), m.dark, fx + 0.103, 1.44, z + 0.152);
  for (const dx of [-0.089, 0.089]) {
    service.add(new THREE.CylinderGeometry(0.019, 0.019, 0.78, 10), m.cable, fx + dx, 2.066, z + 0.061);
    service.add(new THREE.CylinderGeometry(0.024, 0.024, 0.054, 10), m.steel, fx + dx, 1.69, z + 0.061);
  }

  // Two red pressure bottles on a common bracket and the connecting pipe (21, 25).
  const tx = -1.52;
  for (const y of [1.48, 1.74]) {
    service.add(new THREE.CapsuleGeometry(0.102, 0.42, 8, 28).rotateZ(Math.PI / 2), m.tank, tx, y, z + 0.151);
    for (const dx of [-0.17, 0.15]) {
      service.add(new THREE.TorusGeometry(0.104, 0.014, 8, 28).rotateY(Math.PI / 2), m.steel, tx + dx, y, z + 0.151);
      service.add(new THREE.BoxGeometry(0.035, 0.256, 0.06), m.housing, tx + dx, y, z + 0.027);
    }
    service.add(new THREE.CylinderGeometry(0.029, 0.029, 0.075, 12).rotateZ(Math.PI / 2), m.dark, tx + 0.319, y, z + 0.151);
  }
  barRun(service, [[tx + 0.33, 1.48, z + 0.151], [tx + 0.37, 1.54, z + 0.151], [tx + 0.37, 1.68, z + 0.151], [tx + 0.33, 1.74, z + 0.151]], 0.036, 0.035, m.steel);
  service.add(new THREE.CylinderGeometry(0.041, 0.043, 0.047, 10).rotateZ(Math.PI / 2), m.dark, tx + 0.405, 1.61, z + 0.151);
  for (const y of [1.37, 1.57]) {
    service.add(new THREE.CylinderGeometry(0.035, 0.035, 0.20, 10).rotateZ(Math.PI / 2), m.cable, fx - 0.257, y, z + 0.068);
    for (let i = 0; i < 4; i += 1) service.add(new THREE.TorusGeometry(0.036, 0.008, 8, 18).rotateY(Math.PI / 2), m.steel, fx - 0.185 - i * 0.04, y, z + 0.068);
  }
  tube(service, [0.96, CEIL - 0.104, ARCH.z + 0.22], 1.19, '#BDD575', m.housing);
  service.done(fittings);
  roundSign(fittings, EYE.wide, EYE.high, EYE.corner, drawEye, { x: ex, y: 1.375, z: z + 0.039, ppm: 600 });
  roundSign(fittings, 0.131, 0.037, 0.01, (pen, w, h) => {
    pen.fillStyle = '#344343';
    pen.fillRect(0, 0, w, h);
    const label = 'COMMS';
    text(pen, label, w / 2, h * 0.67, { font: fitFont(pen, label, w * 0.79, Math.round(h * 0.53), FACE), color: '#ADC1AE', align: 'center' });
  }, { x: ex, y: 1.052, z: z + 0.012, ppm: 750 });
  return { leaves, aft };
}

// A lit key or lens: moulded in its own colour and glowing from within, so its edges still show.
const lenses = new Map();
function lens(color) {
  if (!lenses.has(color)) lenses.set(color, std(color, { rough: 0.3, flat: false, emissive: color, ei: 0.55 }));
  return lenses.get(color);
}

// The fittings made here in the same light as the kit's surfaces: flat drawn colour, no photographed grain.
const HANDLED = { ship: 'planetexpress', room: 'room', ahead: 0, dirt: '#3B3A2C', scale: 1.4, grime: 0, chips: 0, relief: 0, spread: 0, fill: 0.5 };
const STUFF = {
  enamel: { rough: 0.5, mirror: 0.25 },
  metal: { rough: 0.42, metal: 0.25, mirror: 0.45 },
  hide: { rough: 0.6, mirror: 0.2 },
};
function made(color, stuff, o = {}) {
  const { rough, metal = 0, ...grain } = { ...STUFF[stuff], ...o };
  const tone = new THREE.Color(color);
  const tint = new THREE.Color(1, 1, 1).lerp(tone.multiplyScalar(1 / Math.max(tone.r, tone.g, tone.b)), 0.6);
  return wear(std(color, { rough, metal, flat: false }), { ...HANDLED, ...grain, tint });
}

function materials() {
  return {
    wall: cel(TONE.wall, { side: THREE.DoubleSide, floor: 0.24 }),
    bridgeWall: cel('#52745E', { floor: 0.28, side: THREE.DoubleSide }),
    ceiling: cel(TONE.ceiling, { side: THREE.DoubleSide, floor: 0.27 }),
    crown: cel('#4C6959', { side: THREE.DoubleSide, floor: 0.29 }),
    fascia: cel('#447561', { side: THREE.DoubleSide, floor: 0.3 }),
    deck: cel(TONE.deck, { floor: 0.25 }),
    olive: cel('#777A42', { floor: 0.31 }),
    sill: cel('#7CA584', { floor: 0.44 }),
    rail: cel('#815047', { floor: 0.35 }),
    housing: cel('#3A5951', { floor: 0.32 }),
    inset: cel('#43565A', { floor: 0.35 }),
    monitor: made('#4B7479', 'enamel'),
    bevel: made('#6F8790', 'metal'),
    desk: cel('#284B50', { floor: 0.38 }),
    deskTop: made('#588288', 'enamel'),
    dark: cel('#29333B', { floor: 0.44 }),
    cable: cel('#42424A', { floor: 0.39 }),
    hose: made('#64484B', 'hide'),
    steel: made('#83999D', 'metal'),
    doorFrame: made('#456171', 'enamel'),
    door: made('#345C6D', 'enamel'),
    mark: cel('#B7BEB8', { floor: 0.42 }),
    fuse: made('#747F72', 'enamel'),
    eyeLens: std('#A43732', { rough: 0.31, flat: false }),
    tank: made('#A24948', 'enamel', { rough: 0.36, mirror: 0.5 }),
    redPanel: cel('#834440', { floor: 0.4 }),
    orange: made('#B87B49', 'enamel'),
    tan: made('#9E895C', 'hide'),
    seatPad: made('#786849', 'hide'),
    chair: made('#9A884F', 'enamel'),
    upholstery: made('#765942', 'hide'),
    seam: cel('#594C3A', { floor: 0.37 }),
    pedestal: made('#485456', 'metal'),
    column: made('#555862', 'enamel'),
    grip: made('#713740', 'hide'),
    paddle: made('#35373C', 'enamel'),
    keys: made('#B5535C', 'enamel'),
    buttonBlue: std('#4983B1', { rough: 0.49, flat: false }),
    buttonYellow: std('#C5A356', { rough: 0.49, flat: false }),
  };
}

export function build({ zones, parts }) {
  const zone = zones.bridge;
  const helm = parts.helm;
  const m = materials();
  const kit = batch();
  const structure = groupAt(zone, 0, 0, 0);
  structure.name = 'pe-bridge-structure';
  shell(structure, kit, m);
  overhead(kit, m);
  sideFittings(kit, m);
  const sessions = monitor(structure, kit, m, 1, 'pe-display');
  const nav = monitor(structure, kit, m, -1, 'pe-nav');
  kit.done(structure);
  const stations = groupAt(zone, 0, 0, 0);
  stations.name = 'pe-crew-stations';
  const scope = portStation(stations, m);
  const readout = starboardStation(stations, m);
  const seats = CREW.map((seat) => crewSeat(stations, m, seat));
  captainChair(helm, m);
  helmColumn(helm, m);
  helmThrottle(helm, m);
  const aft = aftBulkhead(zone, structure, m);
  const fill = new THREE.PointLight(FILL.color, FILL.power, FILL.reach, 1.5);
  fill.position.set(...FILL.at);
  zone.add(fill);
  zone.add(new THREE.HemisphereLight(AIR.sky, AIR.ground, AIR.power));
  return {
    sessions,
    nav,
    status: readout.status,
    sweep: scope.sweep,
    lamps: [...scope.lamps, ...readout.lamps],
    caution: scope.caution,
    seats,
    door: { at: [ARCH_X, 0, ARCH.z], block: DOOR_BLOCK, leaves: aft.leaves, ajar: 0, aft: aft.aft },
    zone,
    hidden: null,
    fill,
    tint: new THREE.Color(FILL.color),
    sky: new THREE.Color(),
    last: null,
    tick: null,
    jumpAt: null,
    settled: 'docked',
    homeward: false,
  };
}

const crewControl = ({ id, name, at: [x, z] }) => ({
  id,
  part: name,
  kind: 'seat',
  act: 'sit',
  label: 'Crew seat: sit',
  seat: {
    eye: [x + 0.03, 1.2, z + 0.04],
    look: [x, 1.2, z + 4],
    stand: [x, 0, z - 0.62],
  },
});
export const controls = [
  ...CREW.map(crewControl),
  { id: 'bridge-display', part: 'pe-display', kind: 'screen', act: 'sessions', label: 'Monitor: every session', seconds: 0.4 },
  {
    id: 'bridge-caution',
    part: 'pe-caution',
    kind: 'button',
    act: 'sessions',
    label: 'Caution: lit while a session waits on you',
    seconds: 0.3,
    move: (p, own) => {
      if (own?.caution) own.caution.position.y = 0.025 - 0.01 * Math.sin(Math.PI * p);
    },
  },
];

///////////////
// Every frame aboard
///////////////

// The door slides open while the owner comes up to it facing it, or stands in its doorway while
// it is open, and shuts otherwise. The feet wait until both halves clear the arch.
function slide(door, feet, dt) {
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
  const k = door.ajar * door.ajar * (3 - 2 * door.ajar);
  door.block.low = k * TRAVEL >= ARCH.half ? Infinity : -Infinity;
  for (const { leaf, side } of door.leaves) leaf.position.x = door.at[0] + side * k * TRAVEL;
}

export function idle(t, own, drive = {}, inner = {}) {
  if (!own?.door) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  const flying = ['lift', 'jump', 'drop', 'land'].includes(phase);
  const alarm = !!drive.cloister;
  slide(own.door, drive.feet, dt);
  // The bridge, and its window live, is drawn only while it can be seen: from the bridge, or through
  // its door while the door is open. Shut, from the hall, only the leaves and the bulkhead's after
  // face and frame are drawn, and the hangar is not drawn for the window. Until the owner is placed
  // on the plan it is all drawn, and forward of the bulkhead it is drawn whichever zone the doorway
  // counts the feet in. (The helm's parts are built into the same zone, so they are hidden with it.)
  const seen = !drive.zone || own.door.ajar > 0 || (drive.feet?.z ?? ARCH.z + 1) > ARCH.z;
  own.hidden ??= behind(own.zone, [...own.door.leaves, { leaf: own.door.aft }]);
  for (const part of own.hidden) part.visible = seen;
  const pane = inner?.helm?.pane;
  if (pane) pane.visible = seen;

  // Which way the ship is going: home once it lifts from orbit, out once it lifts from the dock.
  if (phase === 'docked' || phase === 'orbit') own.settled = phase;
  own.homeward = flying && own.settled === 'orbit';
  if (phase === 'jump' && own.jumpAt === null) own.jumpAt = t;
  if (phase !== 'jump') own.jumpAt = null;
  const seconds = own.homeward ? BURN.home : BURN.out;
  const p = own.jumpAt === null ? 0 : Math.min(1, (t - own.jumpAt) / seconds);

  // The radar sweeps; the stations' lamps step in a fixed pattern, quicker in flight.
  own.sweep.rotation.z = -t * (flying ? 4 : 1.6);
  const tick = Math.floor(t * (flying ? 5 : 1.6));
  if (tick !== own.tick) {
    own.tick = tick;
    own.lamps.forEach((lamp, k) => {
      lamp.visible = hash(tick * 7 + k * 3) > 0.3;
    });
  }

  // The caution lamp, flashing while a session waits on the owner.
  const flash = alarm && (t * 2.4) % 1 < 0.55;
  own.caution.material.color.set(flash ? '#FF2A1A' : alarm ? '#9D4A39' : '#88483F');

  // The fill: cool off the window, washed by the burn's light through it.
  const sky = phase === 'jump' ? shine(p, !own.homeward) : { amount: 0, color: FILL.color };
  own.fill.intensity = FILL.power * (1 + (alarm ? 0.2 * Math.sin(t * 2.4 * TAU) : 0)) + 7 * sky.amount;
  own.fill.color.copy(own.tint).lerp(own.sky.set(sky.color), Math.min(1, sky.amount * 1.2));

  // The screens, painted again only when what they show changes.
  const sessions = drive.sessions ?? [];
  const home = own.homeward || !!inner?.helm?.homing;
  const view = { phase, sessions, empty: !!drive.empty, t, home, along: 0 };
  repaint(own.sessions, JSON.stringify([phase, view.empty, sessions.map((entry) => [entry.key, entry.name, entry.status])]), drawSessions, view);
  if (phase === 'lift') view.along = 0.06 * flight;
  else if (phase === 'jump') view.along = 0.06 + 0.88 * p;
  else if (phase === 'drop' || phase === 'land') view.along = 0.94 + 0.06 * (1 - flight);
  repaint(own.nav, [phase, home, Math.round(view.along * 60), phase === 'orbit' ? Math.floor(t * 4) : ''].join('|'), drawNav, view);
  repaint(own.status, phase, drawStatus, view);
}
