// The way in, from inside: the cargo hold's forward bulkhead and the pair of sliding doors in it at
// the head of the nose stair. The bulkhead is the hull's section there, lined in the hold's grey
// riveted plate (36, 37), from the hold's floor to the underside of the main deck, with the purple
// band along its foot that runs round the hold; the doors are two green leaves, each with a round
// window of dark glass in a cream rim, which slide apart over the bulkhead's face; a purple-grey
// frame round them, the lamp beside them (red shut, green open) and the button that works them.
// The rest of the hold (its floor, its walls and ribs, the crates, the companionway) is hold.js's.
//
// It also lights the doorway from outside while boarding (cockpit: the lamp over the doors in the
// shaft and the hold's light spilling out down the stair), and slides the doors' leaves here as the
// doors on the hull slide (doors).
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     none: the hold's area is hold.js's
//   build({ zones })       builds into zones.hold and returns what idle moves
//   controls               the doors' button
//   idle(t, own, drive)    the lamp beside the doors
//   doors(ajar, own)       the leaves, as the doors open (planetexpress.js calls it)
//   cockpit(g, m, parts)   what it adds round the hull outside while boarding
import { THREE, basic, place, glow, canvasTex } from '../../../storyboard/rig.js';
import { roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { between } from '../stock.js';
import { PAL, SOURCE, lit, cel, rivets } from './kit.js';
import { BOARDING, STAIR, GROW, HOLD_Y, LAYOUT, DOOR, LOW, SHAFT, MAIN, within } from './plan.js';

export const AREAS = [];
export const DOORWAYS = [];

const FORE = LAYOUT.hold.fore;                           // the bulkhead's face
const HALF = DOOR.half * GROW;                           // the doorway's half width in the room
const HIGH = DOOR.high * GROW;                           // and its height
const TOP = LAYOUT.holdCeiling;                          // the underside of the main deck
const SKIN = 0.06;                                       // how far inside the hull the hold's lining stands
const SLIDE = { travel: HALF + 0.04, open: BOARDING.slide };
const LAMP = [HALF + 0.32, HOLD_Y + 2.05, FORE - 0.02];
const BAND = 0.3;                                        // the purple band along the foot of the hold's walls (37)
const SHUT = new THREE.Color(PAL.red);
const OPEN = new THREE.Color(PAL.green);
// The colours of the frames: the hold's purple band and ribs (36, 37); the doors' green.
const TONE = {
  band: '#4A4566',                                       // the band along the walls' foot
  frame: '#6D6A86',                                      // the doorway's frame, the ribs' purple-grey
  sill: '#5A5F62',                                       // the sill, the lamp's and the button's plates
  leaf: '#3FA372',                                       // the leaves
  leafDark: '#2C7A55',                                   // their kick plates and meeting edges
  pull: '#C8CEC4',                                       // the pulls
};

// A part of this file's, placed: its geometry in a material, at x, y, z.
const part = (parent, geometry, material, x, y, z) => place(parent, new THREE.Mesh(geometry, material), x, y, z, false);

// The outline of a card w by h, centred on the origin, its corners square or of radius r.
function card(w, h, r = 0) {
  const [x, y] = [w / 2 - r, h / 2 - r];
  const path = new THREE.Shape();
  if (!r) return path.moveTo(-x, -y).lineTo(x, -y).lineTo(x, y).lineTo(-x, y).closePath();
  [[x, y], [-x, y], [-x, -y], [x, -y]].forEach(([cx, cy], k) => path.absarc(cx, cy, r, (k * Math.PI) / 2, ((k + 1) * Math.PI) / 2));
  return path.closePath();
}

// An outline made `deep` metres thick about z = 0, the edges of its face toward -z rolled over by
// `pad` in `rolls` steps (0 leaves them square). Its back is left open: it stands against a wall or
// a leaf, where nobody sees it, and the hold's triangles go on what shows.
function moulded(shape, deep, pad = 0, rolls = pad ? 2 : 0, curveSegments = 1) {
  const solid = new THREE.ExtrudeGeometry(shape, { depth: deep - pad, bevelEnabled: rolls > 0, bevelThickness: pad, bevelSize: pad, bevelOffset: -pad, bevelSegments: rolls, curveSegments });
  const at = solid.translate(0, 0, pad - deep / 2).attributes.position.array;
  const shown = [];
  for (let i = 0; i < at.length; i += 9) if (Math.min(at[i + 2], at[i + 5], at[i + 8]) < deep / 2 - 1e-5) shown.push(...at.slice(i, i + 9));
  return smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(shown, 3)), 0.9);
}

// Half a ring of radius r and tube `tube` lying on a face, toward -z, its feet sunk in the face.
function rimmed(r, tube, around, over) {
  const profile = Array.from({ length: over + 1 }, (_, k) => {
    const turn = -0.35 + ((Math.PI + 0.7) * k) / over;
    return new THREE.Vector2(r + tube * Math.cos(turn), tube * Math.sin(turn));
  });
  return new THREE.LatheGeometry(profile, around).rotateX(-Math.PI / 2);
}

// How far out from the middle the hold's lining stands at room height y and room z: the hull's
// inside, `margin` in from its skin.
function wallX(z, y, margin = SKIN) {
  const at = [0, MAIN + y / GROW, z / GROW];
  const keep = margin / GROW;
  if (!within(at, keep)) return 0;
  let lo = 0;
  let hi = 4;
  for (let k = 0; k < 30; k += 1) {
    const x = (lo + hi) / 2;
    if (within([x, at[1], at[2]], keep)) lo = x;
    else hi = x;
  }
  return lo * GROW;
}

// The bulkhead across the hold's forward end: the hull's section, lined in riveted grey plate, from
// the floor to the main deck's underside, with the doorway cut in it; its frame, and the purple
// band along its foot either side.
function bulkhead(zone) {
  const map = rivets(SOURCE.holdGrey, 32).clone();
  map.needsUpdate = true;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / 1.2, 1 / 1.0);
  const plate = cel('#FFFFFF', { floor: 0, side: THREE.DoubleSide });
  plate.map = map;
  plate.emissiveMap = map;
  plate.emissive.setScalar(0.3);
  // Its edge has the lining's own corners (holdLining in hold.js), so the two meet with no slit.
  const n = 12;
  const foot = HOLD_Y - 0.02;
  const ys = Array.from({ length: n + 1 }, (_, k) => foot + ((TOP + 0.02 - foot) * k) / n);
  const edge = ys.map((y) => wallX(FORE, y));
  // The outline round the doorway, its cut edge hidden in the frame's thickness: up the doorway's
  // one jamb, across its head, down the other, out along the floor and up the lining, across under
  // the deck and down the lining on the far side.
  const hole = HALF + 0.03;
  const points = [
    [-hole, foot], [-hole, HOLD_Y + HIGH + 0.03], [hole, HOLD_Y + HIGH + 0.03], [hole, foot],
    ...ys.map((y, k) => [edge[k], y]),
    ...ys.slice().reverse().map((y, k) => [-edge[n - k], y]),
  ];
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const wall = new THREE.Mesh(new THREE.ShapeGeometry(shape), plate);
  wall.position.set(0, 0, FORE);
  wall.rotation.y = Math.PI;
  zone.add(wall);
  // The doorway's frame: jambs and a header in one moulding, standing off the bulkhead, its feet
  // sunk in the floor.
  const [out, head, round] = [HALF + 0.1, HIGH + 0.08, 0.05];
  const arch = new THREE.Shape();
  arch.moveTo(-out, -0.02);
  arch.lineTo(-HALF, -0.02);
  arch.lineTo(-HALF, HIGH);
  arch.lineTo(HALF, HIGH);
  arch.lineTo(HALF, -0.02);
  arch.lineTo(out, -0.02);
  arch.absarc(out - round, head - round, round, 0, Math.PI / 2);
  arch.absarc(round - out, head - round, round, Math.PI / 2, Math.PI);
  arch.closePath();
  part(zone, moulded(arch, 0.12, 0.024, 2), cel(TONE.frame), 0, HOLD_Y, FORE - 0.05);
  part(zone, new THREE.BoxGeometry(2 * HALF, 0.02, 0.12), cel(TONE.sill), 0, HOLD_Y + 0.01, FORE);
  // The purple band along the foot, from the frame out to the lining each side.
  const reach = wallX(FORE, HOLD_Y + BAND / 2) - 0.02;
  const long = reach - HALF - 0.1;
  for (const side of [-1, 1]) part(zone, moulded(card(long, BAND), 0.02, 0.012, 1), cel(TONE.band), side * (HALF + 0.1 + long / 2), HOLD_Y + BAND / 2, FORE - 0.012);
  return wall;
}

// The doors from the hold: two green leaves, each with a round window of dark glass in a cream rim
// and a pull, a darker kick plate along its foot, sliding apart over the bulkhead's face.
function leaves(zone) {
  const green = cel(TONE.leaf);
  const dark = cel(TONE.leafDark);
  const glass = cel(SOURCE.glass, { floor: 0.35 });
  const rim = cel(SOURCE.rim);
  const pull = cel(TONE.pull);
  return [-1, 1].map((side) => {
    const leaf = new THREE.Group();
    leaf.name = 'pe-stair-door';
    leaf.position.set(side * (HALF / 2), HOLD_Y, FORE - 0.04);
    zone.add(leaf);
    part(leaf, moulded(card(HALF - 0.006, HIGH - 0.01), 0.05, 0.02), green, 0, HIGH / 2, 0);
    part(leaf, moulded(card(HALF - 0.04, 0.24), 0.056, 0.008, 1), dark, 0, 0.14, 0);
    part(leaf, moulded(card(0.05, HIGH - 0.06), 0.056, 0.008, 1), dark, -side * (HALF / 2 - 0.03), HIGH / 2, 0);
    const x = -side * 0.06;
    const pane = new THREE.Mesh(new THREE.CircleGeometry(0.17, 12), glass);
    pane.position.set(x, HIGH * 0.68, -0.027);
    pane.rotation.y = Math.PI;
    leaf.add(pane);
    const shine = new THREE.Mesh(new THREE.ShapeGeometry(card(0.035, 0.2, 0.0174), 1), lit('#7C93A8'));
    shine.position.set(x - 0.05, HIGH * 0.68 + 0.02, -0.028);
    shine.rotation.set(0, Math.PI, -0.6);
    leaf.add(shine);
    const ring = new THREE.Mesh(rimmed(0.19, 0.03, 28, 3), rim);
    ring.position.set(x, HIGH * 0.68, -0.03);
    leaf.add(ring);
    part(leaf, moulded(card(0.045, 0.3), 0.04, 0.02, 3), pull, -side * (HALF / 2 - 0.12), HIGH * 0.46, -0.045);
    leaf.userData.side = side;
    return leaf;
  });
}

// The button beside the doors, on the right as the owner faces them: a plate and a big green
// button that presses in.
function button(zone) {
  const panel = new THREE.Group();
  panel.name = 'pe-stair-button';
  panel.position.set(-(HALF + 0.38), HOLD_Y + 1.2, FORE - 0.02);
  zone.add(panel);
  const plate = cel(TONE.sill);
  part(panel, moulded(card(0.2, 0.3), 0.04, 0.014, 1), plate, 0, 0, 0);
  const push = part(panel, moulded(new THREE.Shape().absarc(0, 0, 0.05, 0, Math.PI * 2), 0.04, 0, 0, 8), lit(PAL.green), 0, 0.03, -0.03);
  part(panel, moulded(card(0.14, 0.03, 0.0149), 0.02), lit(PAL.yellow), 0, -0.1, -0.025);
  return { panel, push };
}

export function build({ zones }) {
  const zone = zones.hold;
  const wall = bulkhead(zone);
  const door = leaves(zone);
  const { panel, push } = button(zone);
  const plate = cel(TONE.sill);
  part(zone, moulded(card(0.18, 0.18), 0.03, 0.012, 1), plate, LAMP[0], LAMP[1], LAMP[2] + 0.005);
  const lamp = part(zone, moulded(card(0.12, 0.12, 0.024), 0.04), basic(PAL.red, { fog: false }), LAMP[0], LAMP[1], LAMP[2] - 0.02);
  const halo = glow(zone, PAL.red, 0.4, LAMP[0], LAMP[1], LAMP[2] - 0.07, 0.6);
  return { wall, door, panel, push, lamp, halo, ajar: null, until: -1 };
}

export const controls = [
  {
    id: 'stair-door',
    part: 'pe-stair-button',
    kind: 'button',
    act: 'doors',
    label: 'Doors: open or shut the nose stair',
    seconds: 0.4,
    move: (p, own) => {
      if (own?.push) own.push.position.z = -0.03 + 0.02 * (between(p, 0, 0.4) - between(p, 0.6, 1));
    },
  },
];

// The lamp beside the doors: red while they are shut, green once open, pulsing while they move.
export function idle(t, own, drive = {}) {
  if (!own?.lamp) return;
  const ajar = drive.ajar ?? 0;
  if (own.ajar !== null && Math.abs(ajar - own.ajar) > 1e-5) own.until = t + 0.25;
  own.ajar = ajar;
  const beat = t < own.until ? 0.35 + 0.65 * Math.max(0, Math.sin(t * Math.PI * 2 * 2)) : 1;
  own.lamp.material.color.copy(SHUT).lerp(OPEN, between(ajar, 0.4, 0.6)).multiplyScalar(beat);
  own.halo.material.color.copy(own.lamp.material.color);
}

// The leaves from the hold, as the doors open (ajar 0 shut to 1 open), with the hull's (hull.js):
// fully apart before the feet may pass at 0.6.
export function doors(ajar, own) {
  if (!own?.door) return;
  const k = between(ajar, ...SLIDE.open);
  for (const leaf of own.door) leaf.position.x = leaf.userData.side * (HALF / 2 + SLIDE.travel * k);
}

///////////////
// Outside: the doorway lit from within
///////////////

// How far the hull's doors have slid apart, 0 shut to 1 open.
const opened = (parts) => {
  const leaf = parts?.door?.[0];
  if (!leaf) return 0;
  return Math.min(1, Math.max(0, (Math.abs(leaf.position.x) - DOOR.half / 2) / BOARDING.travel));
};

// The hold's warm light spilling out of the doorway and down the stair as the doors slide apart,
// a soft glow in the doorway, and the lamp on the shaft's ceiling over the doors, red while they
// are shut and green once open.
export function cockpit(g, m, parts = {}) {
  const pool = canvasTex(128, 128, (pen, w, h) => {
    const r = pen.createRadialGradient(w / 2, 0, 0, w / 2, 0, h);
    r.addColorStop(0, 'rgba(255,255,255,0.9)');
    r.addColorStop(0.4, 'rgba(255,255,255,0.3)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = r;
    pen.fillRect(0, 0, w, h);
  });
  const spill = basic('#FFE6C0', { additive: true, fog: false });
  spill.map = pool;
  spill.opacity = 0;
  // A sheet laid along the stair's nosings, from the sill down four steps.
  const run = BOARDING.litSteps * STAIR.tread;
  const drop = BOARDING.litSteps * STAIR.rise;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2 * STAIR.half - 0.08, Math.hypot(run, drop)), spill);
  sheet.rotation.set(-Math.PI / 2 + Math.atan2(drop, run), 0, 0);
  sheet.position.set(0, LOW - drop / 2 + 0.012, DOOR.z + run / 2);
  g.add(sheet);
  const haze = glow(g, '#FFE6C0', 1.6, 0, LOW + 1.0, DOOR.z + 0.15, 0);
  const lamp = new THREE.Mesh(roundedBox(0.16, 0.03, 0.08, 0.012), basic(PAL.red, { fog: false }));
  lamp.position.set(0, SHAFT.top - 0.02, DOOR.z + 0.2);
  g.add(lamp);
  const halo = glow(g, PAL.red, 0.45, 0, SHAFT.top - 0.08, DOOR.z + 0.2, 0.6);
  const update = () => {
    const k = opened(parts);
    spill.opacity = 0.45 * k;
    haze.material.opacity = 0.3 * k;
    lamp.material.color.copy(SHUT).lerp(OPEN, k);
    halo.material.color.copy(lamp.material.color);
  };
  for (const piece of [sheet, haze, lamp, halo]) piece.onBeforeRender = update;
  update();
  return {};
}
