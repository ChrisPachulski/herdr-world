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
import { THREE, basic, box, glow, sign, text } from '../../../storyboard/rig.js';
import { surfaces, lamps, bin, meshes, cube, rod, pipe, hitBox, placard, stencil, FACE, LAMPS } from './kit.js';
import { LAYOUT, THRESHOLD, CEILING, GROW, wall } from './plan.js';
import { SILL, DOOR } from './hull.js';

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
  const bins = { lining: bin(), rib: bin(), bulkhead: bin(), dark: bin(), steel: bin(), trim: bin(), orange: bin(), strip: bin(), caution: bin(), stencil: bin() };
  const mid = (C.x[0] + C.x[1]) / 2;
  const long = C.x[1] - LINING;

  // The chamber's two side walls, clad in padded panels between ribs, with a handhold and a
  // stencil on each; and its raised ceiling with two strips.
  for (const side of [-1, 1]) {
    const z = side * C.half;
    cube(bins.lining, long, TOP, 0.06, (LINING + C.x[1]) / 2, TOP / 2, z + side * 0.03, [side > 0 ? '+w' : '-w'], true);
    rod(bins.orange, [LINING + 0.35, 1.6, z - side * 0.09], [mid + 0.07, 1.6, z - side * 0.09], 0.018, 5);
    for (const x of [LINING + 0.35, mid + 0.07]) rod(bins.orange, [x, 1.6, z - side * 0.09], [x, 1.6, z], 0.016, 5);
    if (side > 0) stencil(bins.stencil, 4, [mid, 2.35, z - 0.002], [0, 0, -1], [0, 1, 0], 0.72);
    for (const x of [LINING + 0.25, mid, C.x[1] - 0.2]) cube(bins.rib, 0.1, TOP, 0.06, x, TOP / 2, z - side * 0.02);
    cube(bins.rib, long, 0.08, 0.06, (LINING + C.x[1]) / 2, 1.1, z - side * 0.02);
    cube(bins.strip, long - 0.4, 0.03, 0.06, (LINING + C.x[1]) / 2, TOP - 0.05, z - side * 0.04);
  }
  cube(bins.bulkhead, long, 0.06, C.half * 2, (LINING + C.x[1]) / 2, TOP, 0, ['+v']);
  // The lining's port face over the doorway, and the doorway's reveal through the hull.
  cube(bins.bulkhead, 0.06, TOP - HIGH, C.half * 2, LINING, (TOP + HIGH) / 2, 0, ['-u']);
  for (const side of [-1, 1]) cube(bins.rib, LINING - PORT + 0.06, HIGH, 0.06, (LINING + PORT) / 2, HIGH / 2, side * (HALF + 0.03));
  cube(bins.rib, LINING - PORT + 0.06, 0.06, HALF * 2 + 0.12, (LINING + PORT) / 2, HIGH + 0.03, 0);
  cube(bins.rib, LINING - PORT + 0.06, 0.04, HALF * 2 + 0.12, (LINING + PORT) / 2, -0.022, 0, ['-v']);  // its floor, just under the deck's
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
  for (const side of [-1, 1]) cube(bins.trim, 0.12, IN.high, 0.06, bx, IN.high / 2, side * (IN.half + 0.03));
  cube(bins.trim, 0.12, 0.06, IN.half * 2 + 0.12, bx, IN.high + 0.03, 0);
  for (const z of [zb + 0.3, zf - 0.3]) cube(bins.rib, 0.14, 3.0, 0.1, bx, 1.5, z);

  // The pressure gauge on the chamber's keel-side wall, facing across it: its round dial in a
  // steel bezel, its needle turned by the cycle.
  const [gx, gy, gz] = LAYOUT.gauge;
  sign(zone, 0.3, 0.3, dial, { x: gx, y: gy, z: gz, ppm: 400, transparent: true, fog: false });
  const bezel = Array.from({ length: 17 }, (_, k) => [gx + 0.152 * Math.cos((k / 16) * PI * 2), gy + 0.152 * Math.sin((k / 16) * PI * 2), gz + 0.004]);
  pipe(bins.steel, bezel, 0.014, 5);
  for (const dx of [-1, 1]) cube(bins.rib, 0.04, 0.06, 0.03, gx + dx * 0.17, gy, gz - 0.01);
  const needle = new THREE.Group();
  needle.position.set(gx, gy, gz + 0.008);
  zone.add(needle);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.11, 0.004), mats.black);
  hand.position.y = 0.05;
  needle.add(hand);
  needle.rotation.z = -PI * 0.75;
  sign(zone, 0.7, 0.26, (pen, w, h) => placard(pen, w, h, 'AIRLOCK 1', 'PORT  ·  CYCLE BEFORE OPENING'), { x: mid, y: 2.7, z: C.half - 0.05, ry: PI, ppm: 220, fog: false });

  // The cycle panel on the locker room's side, with its lamp; and one by the outer door inside.
  const [cx, cy, cz] = LAYOUT.cycle;
  cube(bins.dark, 0.06, 0.5, 0.32, cx - 0.01, cy, cz);
  sign(zone, 0.28, 0.44, cyclePanel, { x: cx + 0.025, y: cy, z: cz, ry: PI / 2, ppm: 400, fog: false });
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.14), basic(LAMPS.amber, { fog: false }));
  lamp.position.set(cx + 0.03, cy + 0.3, cz);
  zone.add(lamp);
  hitBox(zone, 'roci-cycle', 0.3, 0.7, 0.5, cx + 0.1, cy, cz);
  cube(bins.dark, 0.2, 0.36, 0.05, mid, 1.4, -C.half + 0.03);
  const inside = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.02), lamp.material);
  inside.position.set(mid, 1.62, -C.half + 0.06);
  zone.add(inside);

  // The outer doors as they are seen from inside, in the doorway's plane, parting into the
  // chamber's walls; and the inner pair on the locker room's face of the bulkhead.
  const leaf = (x, w, h, half, side) => {
    const group = new THREE.Group();
    group.position.set(x, h / 2, side * half / 2);
    zone.add(group);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, half), mats.bulkhead);
    group.add(face);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, half), mats.trim);
    bar.position.y = -h * 0.04;
    group.add(bar);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.3, 0.05), mats.dark);
    grip.position.set(0, 0, -side * (half / 2 - 0.1));
    group.add(grip);
    group.userData = { side, rest: side * half / 2, travel: half + 0.02 };
    return group;
  };
  const outer = [-1, 1].map((side) => leaf(PORT + 0.06, 0, HIGH, HALF, side));
  const inner = [-1, 1].map((side) => leaf(bx + 0.08, 0, IN.high, IN.half, side));

  meshes(zone, bins, { ...mats, strip: live.strip, caution: live.caution }, 'airlock-hatch');
  return { outer, inner, lamp, inside, needle, ajar: 0 };
}

// Both pairs of doors at `ajar` (0 shut, 1 open): the outer pair with the doors on the hull, the
// inner pair a beat behind; and the cycle lamp, amber until the lock is open, then green.
export function doors(ajar, own) {
  if (!own?.outer) return;
  own.ajar = ajar;
  const out = smooth(clamp(ajar / 0.6));
  const inn = smooth(clamp((ajar - 0.15) / 0.5));
  for (const group of own.outer) group.position.z = group.userData.rest + group.userData.side * group.userData.travel * out;
  for (const group of own.inner) group.position.z = group.userData.rest + group.userData.side * group.userData.travel * inn;
  own.lamp.material.color.copy(ajar >= 0.6 ? GREEN : AMBER);
}

export const controls = [
  {
    id: 'airlock-cycle',
    part: 'roci-cycle',
    kind: 'button',
    act: 'doors',
    label: 'Airlock: cycle the doors',
    seconds: 1.4,
    // The gauge's needle sweeps down to vacuum as the chamber is pumped and back up as it fills.
    move: (p, own) => {
      if (own?.needle) own.needle.rotation.z = -PI * 0.75 + PI * 1.5 * 0.95 * Math.sin(PI * p);
    },
  },
];

// The chamber's lamp takes the cycle's colour over the ship's (spine.js sets that first).
export function idle(t, own, drive, all) {
  const light = all?.spine?.lights?.airlock?.[0];
  if (!light || !own) return;
  const k = (own.ajar ?? 0) >= 0.6 ? GREEN : AMBER;
  light.color.lerp(k, 0.35);
}

// From outside while boarding, in the hull's coordinates: the lamp along the sill and the two in the
// dock collar's jambs, and the warm light spilling from the doorway.
export function cockpit(g) {
  const lit = basic(LAMPS.strip, { fog: false });
  const x = SILL[0] - 0.12;
  box(g, 0.06, 0.03, DOOR.half * 2 - 0.1, lit, x, DOOR.y0 + 0.02, 0, false);
  for (const side of [-1, 1]) box(g, 0.04, 0.5, 0.04, basic(LAMPS.amber, { fog: false }), x, DOOR.y0 + 1.6, side * (DOOR.half + 0.12), false);
  glow(g, '#FFE2B8', 1.6, x - 0.2, DOOR.y0 + 0.4, 0, 0.35);
  return {};
}
