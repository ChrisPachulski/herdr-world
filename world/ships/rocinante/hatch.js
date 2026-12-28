// The way in, from inside: the Rocinante's crew airlock. The chamber through the port flank of the
// engineering block, padded and lit, its outer doors (the ones on the hull, seen from inside), the
// bulkhead between the chamber and the locker room with the inner door pair in it, the cycle panel
// beside them with its lamp, amber while the lock is cycling and green once it is open, and the
// pressure gauge on the chamber's side. The locker room beyond the bulkhead is lower.js's.
//
// It also lights the doorway from outside while boarding (cockpit: the sill lamp and the jamb lamps
// in the dock collar), and parts both pairs of doors here as the doors on the hull part (doors).
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     none: the airlock's area is lower.js's
//   build({ zones })       builds into zones.airlock and returns what idle moves
//   controls               the cycle panel, which works the doors
//   idle(t, own, drive)    the chamber's lamp, by the cycle
//   doors(ajar, own)       both pairs of doors and the cycle lamp (rocinante.js calls it)
//   cockpit(g, m, parts)   what it adds round the hull outside while boarding
import { THREE, basic, glow, sign, text } from '../../../storyboard/rig.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';
import { surfaces, lamps, bin, meshes, cube, pipe, hitBox, placard, stencil, FACE, LAMPS } from './kit.js';
import { LAYOUT, THRESHOLD, CEILING, GROW, SILL_OVERLAP, wall } from './plan.js';
import { SILL, DOOR } from './hull.js';
import { command, interlock } from './airlock.js';

export const AREAS = [];
export const DOORWAYS = [];

const PI = Math.PI;
const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (v) => Math.min(1, Math.max(0, v));
const C = LAYOUT.chamber;
const IN = LAYOUT.inner;
const PORT = THRESHOLD.room[0];                     // the outer doorway's plane, in the room
const HALF = DOOR.half * GROW;                      // its half width
const HIGH = (DOOR.y1 - DOOR.y0) * GROW;            // and its height
const LINING = -wall(1.5).hw;                       // the lining's port face
const TOP = CEILING.airlockChamber;
const AMBER = new THREE.Color(LAMPS.amber);
const GREEN = new THREE.Color(LAMPS.green);

// A moulded part put in a heap: a box `w` by `h` by `d` about [x, y, z] with its edges rounded to
// `radius`, the light rolling round them. What stands wholly in a wall, a floor or a ceiling
// (`buried`, each surface's own test of a point) is left out.
function moulded(into, w, h, d, x, y, z, radius = 0.02, buried = []) {
  heap(into, roundedBox(w, h, d, radius), x, y, z, buried);
}
const inLining = [(x, y, z) => Math.abs(z) >= C.half];
const inWall = [...inLining, (x, y) => y <= 0.023, (x, y) => y >= TOP - 0.053];
const inBulkhead = [(x) => Math.abs(x - IN.x) <= 0.04, (x, y) => y <= 0.031, (x, y) => y >= 2.969];
const inHousing = [(x, y, z) => Math.abs(z) >= C.half - 0.04, (x, y) => y >= TOP - 0.036];

function heap(into, made, x, y, z, buried = []) {
  const geometry = made.index ? made.toNonIndexed() : made;
  const { position, normal } = geometry.attributes;
  for (let i = 0; i < position.count; i += 3) {
    const corners = [i, i + 1, i + 2].map((k) => [position.getX(k) + x, position.getY(k) + y, position.getZ(k) + z]);
    if (buried.some((inside) => corners.every((at) => inside(...at)))) continue;
    corners.forEach((at, k) => {
      into.position.push(...at);
      into.normal.push(normal.getX(i + k), normal.getY(i + k), normal.getZ(i + k));
      into.uv.push(0, 0);
    });
  }
  geometry.dispose();
}

// A door leaf's body or fitting: rounded, and still giving its sizes as a plain box does, since the
// refit (service.js) lays the leaf's faces by them.
function eased(width, height, depth, radius) {
  const geometry = roundedBox(width, height, depth, radius);
  geometry.parameters = { width, height, depth };
  return geometry;
}

// An indicator's lens: domed, and dimmer toward its rim, over whatever colour the lamp is given.
function lens(w, h, d) {
  const geometry = roundedBox(w, h, d, Math.min(w, h, d) * 0.5);
  const { position, normal } = geometry.attributes;
  const thin = [w, h, d].indexOf(Math.min(w, h, d));
  const shade = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) shade.fill(0.35 + 0.65 * Math.abs(normal.getComponent(i, thin)) ** 1.5, i * 3, i * 3 + 3);
  return geometry.setAttribute('color', new THREE.BufferAttribute(shade, 3));
}

// The cycle panel's face: the lock's name, the pressure bar and the state.
function cyclePanel(pen, w, h) {
  pen.fillStyle = '#12171C';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#1D4652';
  pen.lineWidth = w * 0.02;
  pen.strokeRect(w * 0.05, h * 0.04, w * 0.9, h * 0.92);
  text(pen, 'AIRLOCK 1', w * 0.5, h * 0.14, { font: `700 ${Math.round(h * 0.09)}px ${FACE}`, color: '#E8ECEF', align: 'center', base: 'middle', track: '3px' });
  text(pen, 'CYCLE', w * 0.5, h * 0.82, { font: `600 ${Math.round(h * 0.08)}px ${FACE}`, color: '#9FB3BF', align: 'center', base: 'middle', track: '3px' });
  pen.fillStyle = '#0F2229';
  pen.fillRect(w * 0.2, h * 0.3, w * 0.6, h * 0.08);
  pen.fillStyle = LAMPS.cyan;
  pen.fillRect(w * 0.2, h * 0.3, w * 0.48, h * 0.08);
  text(pen, '101 KPA', w * 0.5, h * 0.5, { font: `600 ${Math.round(h * 0.08)}px ${FACE}`, color: LAMPS.cyan, align: 'center', base: 'middle', track: '2px' });
}

// The gauge's dial: a scale from vacuum to a full atmosphere.
function dial(pen, w, h) {
  pen.fillStyle = '#E2E6E8';
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.48, 0, PI * 2);
  pen.fill();
  pen.strokeStyle = '#1A1C1E';
  pen.lineWidth = w * 0.02;
  for (let i = 0; i <= 10; i += 1) {
    const a = PI * 0.75 + (i / 10) * PI * 1.5;
    pen.beginPath();
    pen.moveTo(w / 2 + Math.cos(a) * w * 0.36, h / 2 + Math.sin(a) * h * 0.36);
    pen.lineTo(w / 2 + Math.cos(a) * w * 0.44, h / 2 + Math.sin(a) * h * 0.44);
    pen.stroke();
  }
  pen.fillStyle = '#C8452C';
  pen.fillRect(w * 0.3, h * 0.66, w * 0.4, h * 0.04);
  text(pen, 'KPA', w * 0.5, h * 0.78, { font: `700 ${Math.round(h * 0.1)}px ${FACE}`, color: '#1A1C1E', align: 'center', base: 'middle' });
}

export function build({ zones }) {
  const zone = zones.airlock;
  const mats = surfaces();
  const live = lamps();
  const bins = { lining: bin(), tread: bin(), rib: bin(), bulkhead: bin(), dark: bin(), steel: bin(), trim: bin(), strip: bin(), caution: bin(), stencil: bin() };
  const mid = (C.x[0] + C.x[1]) / 2;
  const long = C.x[1] - LINING;

  // The chamber's two side walls, clad in moulded panels between rounded ribs, with a handhold on
  // each and the lock's plates on one; and its raised ceiling with two strips.
  for (const side of [-1, 1]) {
    const z = side * C.half;
    cube(bins.lining, long, TOP, 0.06, (LINING + C.x[1]) / 2, TOP / 2, z + side * 0.03, [side > 0 ? '+w' : '-w'], true);
    const grab = z - side * 0.062;
    pipe(bins.steel, [[LINING + 0.35, 1.6, z], [LINING + 0.35, 1.6, grab], [mid + 0.07, 1.6, grab], [mid + 0.07, 1.6, z]], 0.012, 10);
    for (const x of [LINING + 0.35, mid + 0.07]) moulded(bins.steel, 0.05, 0.05, 0.016, x, 1.6, z - side * 0.034, 0.008, inLining);
    const ribs = [LINING + 0.25, mid, C.x[1] - 0.2];
    for (const x of ribs) moulded(bins.rib, 0.1, TOP, 0.06, x, TOP / 2, z - side * 0.02, 0.022, inWall);
    for (let i = 1; i < ribs.length; i += 1) {
      const [a, b] = [ribs[i - 1] + 0.062, ribs[i] - 0.062];
      for (const [low, high] of [[0.07, 1.05], [1.152, 2.13], [2.154, TOP - 0.09]]) {
        moulded(bins.lining, b - a, high - low, 0.05, (a + b) / 2, (low + high) / 2, z - side * 0.003, 0.02, inLining);
      }
    }
    moulded(bins.rib, long, 0.08, 0.06, (LINING + C.x[1]) / 2, 1.1, z - side * 0.02, 0.022, inLining);
    moulded(bins.rib, long - 0.34, 0.07, 0.05, (LINING + C.x[1]) / 2, TOP - 0.05, z - side * 0.022, 0.014, inLining);
    moulded(bins.strip, long - 0.4, 0.03, 0.06, (LINING + C.x[1]) / 2, TOP - 0.05, z - side * 0.028, 0.014, inHousing);
  }
  cube(bins.bulkhead, long, 0.06, C.half * 2, (LINING + C.x[1]) / 2, TOP, 0, ['+v']);
  // The lining's port face over the doorway, and the doorway's reveal through the hull.
  cube(bins.bulkhead, 0.06, TOP - HIGH, C.half * 2, LINING, (TOP + HIGH) / 2, 0, ['-u']);
  for (const side of [-1, 1]) moulded(bins.rib, LINING - PORT + 0.06, HIGH, 0.06, (LINING + PORT) / 2, HIGH / 2, side * (HALF + 0.03));
  moulded(bins.rib, LINING - PORT + 0.06, 0.06, HALF * 2 + 0.12, (LINING + PORT) / 2, HIGH + 0.03, 0);
  const tread = PORT - SILL_OVERLAP;
  cube(bins.tread, LINING - tread + 0.06, 0.04, HALF * 2 + 0.12, (LINING + tread) / 2, -0.022, 0, ['-v']);
  // Caution stripes on the floor at both thresholds.
  const stripe = (x0, x1, half) => {
    const corners = [[x0, 0.004, -half], [x1, 0.004, -half], [x1, 0.004, half], [x0, 0.004, half]];
    bins.caution.position.push(...[0, 2, 1, 0, 3, 2].flatMap((k) => corners[k]));
    for (let k = 0; k < 6; k += 1) bins.caution.normal.push(0, 1, 0);
    bins.caution.uv.push(0, 0, half * 8, 1, half * 8, 0, 0, 0, 0, 1, half * 8, 1);
  };
  stripe(PORT + 0.05, LINING + 0.15, HALF);
  stripe(C.x[1] - 0.16, C.x[1] - 0.02, IN.half);

  // The bulkhead between the chamber and the locker room, across the deck, with the inner doorway.
  const room = wall(1.5);
  const [zb, zf] = [room.zb, room.zf];
  const bx = IN.x;
  cube(bins.bulkhead, 0.08, 3.0, -IN.half - zb, bx, 1.5, (zb - IN.half) / 2);
  cube(bins.bulkhead, 0.08, 3.0, zf - IN.half, bx, 1.5, (zf + IN.half) / 2);
  cube(bins.bulkhead, 0.08, 3.0 - IN.high, IN.half * 2, bx, (3.0 + IN.high) / 2, 0);
  for (const side of [-1, 1]) moulded(bins.trim, 0.12, IN.high, 0.06, bx, IN.high / 2, side * (IN.half + 0.03), 0.02, inBulkhead);
  moulded(bins.trim, 0.12, 0.06, IN.half * 2 + 0.12, bx, IN.high + 0.03, 0, 0.02, inBulkhead);
  for (const z of [zb + 0.3, zf - 0.3]) moulded(bins.rib, 0.14, 3.0, 0.1, bx, 1.5, z, 0.03, inBulkhead);
  // Its face on the locker room's side, in moulded panels either side of the doorway, parted on the
  // keel side round the builder's plate (lower.js), which stands on the bulkhead itself.
  for (const [a, b, part, next] of [[zb + 0.37, -IN.half - 0.08, 1.78, 2.12], [IN.half + 0.08, zf - 0.37, 2.08, 2.104]]) {
    for (const [low, high] of [[0.08, 0.98], [1.004, part], [next, 2.94]]) {
      moulded(bins.bulkhead, 0.04, high - low, b - a, bx + 0.034, (low + high) / 2, (a + b) / 2, 0.018, inBulkhead);
    }
  }

  // The pressure gauge on the chamber's keel-side wall, facing across it: its round dial in a
  // steel bezel, its needle turned by the cycle.
  const [gx, gy, gz] = LAYOUT.gauge;
  sign(zone, 0.13, 0.13, dial, { x: gx, y: gy, z: gz, ppm: 2000, transparent: true, fog: false });
  heap(bins.steel, new THREE.TorusGeometry(0.066, 0.014, 6, 28), gx, gy, gz + 0.004);
  for (const dx of [-1, 1]) moulded(bins.rib, 0.05, 0.035, 0.03, gx + dx * 0.0875, gy, gz - 0.01, 0.01);
  const needle = new THREE.Group();
  needle.position.set(gx, gy, gz + 0.008);
  zone.add(needle);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.048, 0.004), mats.black);
  hand.position.y = 0.024;
  needle.add(hand);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 4), mats.black);
  hub.scale.z = 0.6;
  needle.add(hub);
  needle.rotation.z = -PI * 0.75;
  // The lock's name and the pressure stencil, each on a plate carried across the middle rib.
  moulded(bins.dark, 0.83, 0.31, 0.03, mid, 2.7, C.half - 0.05, 0.012);
  sign(zone, 0.78, 0.26, (pen, w, h) => placard(pen, w, h, 'AIRLOCK 1', 'PORT  ·  CYCLE BEFORE OPENING'), { x: mid, y: 2.7, z: C.half - 0.067, ry: PI, ppm: 700, fog: false });
  moulded(bins.lining, 0.83, 0.22, 0.03, mid, 2.4, C.half - 0.05, 0.012);
  stencil(bins.stencil, 4, [mid, 2.4, C.half - 0.065], [0, 0, -1], [0, 1, 0], 0.68);

  // The cycle panel on the locker room's side, with its lamp; and one by the outer door inside.
  const [cx, cy, cz] = LAYOUT.cycle;
  moulded(bins.dark, 0.06, 0.5, 0.32, cx - 0.01, cy, cz, 0.02);
  const rim = [[-0.225, -0.145], [-0.225, 0.145], [0.225, 0.145], [0.225, -0.145], [-0.225, -0.145]];
  pipe(bins.steel, rim.map(([dy, dz]) => [cx + 0.022, cy + dy, cz + dz]), 0.006, 6);
  moulded(bins.dark, 0.04, 0.09, 0.18, cx + 0.005, cy + 0.3, cz, 0.016);
  sign(zone, 0.28, 0.44, cyclePanel, { x: cx + 0.025, y: cy, z: cz, ry: PI / 2, ppm: 900, fog: false });
  const lamp = new THREE.Mesh(lens(0.03, 0.05, 0.14), basic(LAMPS.amber, { fog: false }));
  lamp.material.vertexColors = true;
  lamp.position.set(cx + 0.03, cy + 0.3, cz);
  zone.add(lamp);
  hitBox(zone, 'roci-cycle', 0.3, 0.7, 0.5, cx + 0.1, cy, cz);
  moulded(bins.dark, 0.2, 0.36, 0.05, mid, 1.4, -C.half + 0.03, 0.02, inLining);
  moulded(bins.dark, 0.15, 0.065, 0.02, mid, 1.62, -C.half + 0.05, 0.009);
  for (const dy of [-0.08, -0.03, 0.02, 0.07]) moulded(bins.rib, 0.13, 0.018, 0.02, mid, 1.4 + dy, -C.half + 0.054, 0.008);
  const inside = new THREE.Mesh(lens(0.12, 0.04, 0.02), lamp.material);
  inside.position.set(mid, 1.62, -C.half + 0.06);
  zone.add(inside);

  // The outer doors as they are seen from inside, in the doorway's plane, parting into the
  // chamber's walls; and the inner pair on the locker room's face of the bulkhead.
  const leaf = (x, w, h, half, side) => {
    const group = new THREE.Group();
    group.name = `roci-pressure-${w}-${side > 0 ? 'starboard' : 'port'}`;
    group.position.set(x, h / 2, side * half / 2);
    zone.add(group);
    const face = new THREE.Mesh(eased(0.05, h, half, 0.012), mats.bulkhead);
    group.add(face);
    const bar = new THREE.Mesh(eased(0.074, 0.06, half - 0.02, 0.014), mats.trim);
    bar.position.y = -h * 0.04;
    group.add(bar);
    const grip = new THREE.Mesh(eased(0.09, 0.3, 0.05, 0.022), mats.dark);
    grip.position.set(0, 0, -side * (half / 2 - 0.1));
    group.add(grip);
    group.userData = { side, rest: side * half / 2, travel: half + 0.02 };
    return group;
  };
  const outer = [-1, 1].map((side) => leaf(PORT + 0.06, 'outer', HIGH, HALF, side));
  const inner = [-1, 1].map((side) => leaf(bx + 0.08, 'inner', IN.high, IN.half, side));

  // The sill's tread: the ribs' painted steel, rolled in the diamond pattern of a boarding step.
  const diamond = mats.rib.clone();
  wear(diamond, { ship: 'rocinante', ...diamond.userData.wearWith, set: 'plate', setScale: 0.5, setStrength: [0.6, 1.4, 0.9] });

  // The chamber's cladding: the pressure shell's enamel, kept cleaner than the rest of the deck, so
  // its panels show their edges and not a speckle of dents.
  const cladding = mats.pressureShell.clone();
  wear(cladding, { ship: 'rocinante', ...cladding.userData.wearWith, grime: 0.16, chips: 0, relief: 0.06 });

  meshes(zone, bins, { ...mats, tread: diamond, lining: cladding, strip: live.strip, caution: live.caution }, 'airlock-hatch');
  return { outer, inner, lamp, inside, needle, lock: interlock() };
}

export function doors(ajar, own, side = 'outer') {
  if (!own?.[side]) return;
  const travel = side === 'outer' ? smooth(clamp(ajar / 0.6)) : smooth(ajar);
  for (const group of own[side]) group.position.z = group.userData.rest + group.userData.side * group.userData.travel * travel;
}

export const controls = [
  {
    id: 'airlock-cycle',
    part: 'roci-cycle',
    kind: 'button',
    label: 'Airlock: cycle the doors',
    move: (p, own, { count }) => {
      const lock = own.lock;
      if (lock.counts.cycle === count) return;
      lock.counts.cycle = count;
      command(lock, lock.want === 'inner' ? 'outer' : 'inner');
    },
  },
];

// The chamber's lamp takes the cycle's colour over the ship's (spine.js sets that first).
export function idle(t, own, drive, all) {
  const light = all?.spine?.lights?.airlock?.[0];
  if (!light || !own) return;
  const { lock } = own;
  const k = Math.max(lock.inner, lock.outer) >= 0.99 ? GREEN : AMBER;
  own.lamp.material.color.copy(k);
  own.needle.rotation.z = PI * 0.75 - PI * 1.5 * lock.pressure;
  light.color.lerp(k, 0.35);
}

// From outside while boarding, in the hull's coordinates: the lamp along the sill and the two in the
// dock collar's jambs, and the warm light spilling from the doorway.
export function cockpit(g) {
  const lit = basic(LAMPS.strip, { fog: false });
  const x = SILL[0] - 0.12;
  const lampAt = (w, h, d, material, y, z) => {
    const made = new THREE.Mesh(roundedBox(w, h, d, Math.min(w, h, d) * 0.45), material);
    made.position.set(x, y, z);
    g.add(made);
  };
  lampAt(0.06, 0.03, DOOR.half * 2 - 0.1, lit, DOOR.y0 + 0.02, 0);
  for (const side of [-1, 1]) lampAt(0.04, 0.5, 0.04, basic(LAMPS.amber, { fog: false }), DOOR.y0 + 1.6, side * (DOOR.half + 0.12));
  glow(g, '#FFE2B8', 1.6, x - 0.2, DOOR.y0 + 0.4, 0, 0.35);
  return {};
}
