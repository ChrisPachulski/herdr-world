// The Tug's way aboard, outside and in: the bow stair, the catwalk and the cab door. The owner
// climbs the stair from its foot on the hangar deck, aft through the slot in the bow to the head
// of the catwalk, walks aft along the catwalk between the cab and the grapple turret, and the cab
// door swings open on its aft edge and lies back along the deckhouse wall. The room's side of the
// door is built here too, as a part of the inside. Boarding makes that climb for them and leaves
// them on the landing square before the door as it swings open (PORCH in plan.js).
//
// The stair is a hauler's (frames 02, 18): open steel treads with yellow nosings between yellow
// stringers, tubular rails both sides, a chequer plate at its foot; its lowest flight folds up into
// the bow as the ship lifts (a leg of the landing gear). The catwalk is the crawler's (05, 19, 20):
// a grated walkway with yellow rails, a toe board, a handrail on the deckhouse wall and a lamp at
// the stair's head. The door is a working craft's heavy door (24): a thick frame proud of the wall
// with a raised sill, the leaf a plate with stiffener ribs, a small window, a lever handle and a
// chevron band; two levers on the jamb, red and amber lamps over it and its sign.
import { THREE, std, box, cyl, canvasTex, glow, sign } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { between, hinge, leg } from '../stock.js';
import { PAL, lit, grating, chequer, chevrons, stencil, bar, plate, pane, rail, gather, compact } from './kit.js';
import { STAIR, STAIRWELL, soffit, CATWALK, LANDING, STEP, DOOR, TIMING, LEVEL, HULL, CAB } from './plan.js';

export const AREAS = [];
export const DOORWAYS = [];

const DROP_Z = STAIR.foot - STAIR.drop / (STAIR.rise / STAIR.going);  // where the folding flight ends, 11.83
const MID = (STAIR.x0 + STAIR.x1) / 2;
const WIDE = STAIR.x1 - STAIR.x0;
const OPEN = (DOOR.z0 + DOOR.z1) / 2;

// How the way in is worn, over the photographed set each part takes: grimed and knocked to the
// steel at its edges, as the rest of the cab.
const WORN = { ship: 'tug', room: 'room', ahead: 0, dirt: '#3A2E22', bare: '#8E9296', scale: 1.6, contrast: 1.3 };

///////////////
// Outside
///////////////

// One tread of the bow stair, k risers up: open grating with a yellow nosing at its front edge.
function tread(parent, k, mats) {
  const y = k * STAIR.rise;
  const front = STAIR.foot - k * STAIR.going;
  box(parent, WIDE, 0.04, STAIR.going + 0.02, mats.tread, MID, y - 0.02, front - (STAIR.going + 0.02) / 2, false);
  box(parent, WIDE + 0.006, 0.049, 0.048, mats.yellow, MID, y - 0.0185, front - 0.021, false);   // proud of the grating on every face it shares
}

// A stringer along one side of the stair, from height y0 to y1 of the nosing line, a channel
// 0.28 deep hung under it.
function stringer(parent, x, y0, y1, material) {
  const z = (y) => STAIR.foot - y / (STAIR.rise / STAIR.going);
  bar(parent, [x, y0 - 0.16, z(y0) + 0.04], [x, y1 - 0.16, z(y1) + 0.04], 0.08, material, 0.28);
}

// The stair's handrail and mid-rail on one side over the nosings from height y0 to y1, with a
// post at each end and between.
function stairRail(parent, x, y0, y1, material, posts) {
  const z = (y) => STAIR.foot - y / (STAIR.rise / STAIR.going);
  for (const up of [0.95, 0.5]) bar(parent, [x, y0 + up, z(y0)], [x, y1 + up, z(y1)], 0.045, material);
  for (const y of posts) box(parent, 0.045, 0.95, 0.045, material, x, y + 0.475, z(y), false);
}

// The cab door's leaf, hung on its hinge group: built in the hinge's coordinates, the leaf lying
// along +z from the hinge when shut. The outer face looks +x.
function leaf(parent, mats) {
  const [hx, hz] = DOOR.hinge;
  const z0 = DOOR.z0 - hz;
  const z1 = DOOR.z1 - hz;
  const mid = (z0 + z1) / 2;
  const tall = DOOR.head - DOOR.sill - 0.05;
  const x = DOOR.x + 0.05 - hx;                     // the leaf's middle, local x, flush in the frame
  box(parent, DOOR.leaf, tall, z1 - z0, mats.door, x, DOOR.sill + 0.025 + tall / 2, mid, false);
  for (const y of [5.75, 6.15, 6.55, 7.25]) box(parent, 0.035, 0.06, z1 - z0 - 0.08, mats.door, x + DOOR.leaf / 2 + 0.015, y, mid, false);  // stiffener ribs
  box(parent, 0.02, 0.32, 0.24, mats.glass, x + DOOR.leaf / 2 + 0.005, 6.9, mid, false);                                                    // the small window
  box(parent, 0.04, 0.05, 0.2, mats.dark, x + DOOR.leaf / 2 + 0.05, 6.4, z1 - 0.16, false);                                                 // the lever handle
  box(parent, 0.05, 0.06, 0.05, mats.dark, x + DOOR.leaf / 2 + 0.025, 6.4, z1 - 0.07, false);
  sign(parent, z1 - z0 - 0.06, 0.16, (pen, w, h) => chevrons(pen, w, h, { stripe: Math.round(h * 0.7) }), { x: x + DOOR.leaf / 2 + 0.004, y: 5.62, z: mid, ry: Math.PI / 2, ppm: 160 });
}

// The plate over the door.
function doorSign(pen, w, h) {
  pen.fillStyle = '#1E2227';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = PAL.yellow;
  pen.fillRect(0, 0, w, h * 0.08);
  pen.fillRect(0, h * 0.92, w, h * 0.08);
  stencil(pen, 'CAB  TG-16', w * 0.5, h * 0.52, h * 0.5, PAL.paper, 'center', w * 0.9);
}

// The arrow labels by the jamb levers.
function leverLabels(pen, w, h) {
  pen.fillStyle = PAL.yellow;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = PAL.hazard;
  for (const [cy, up] of [[0.3, true], [0.72, false]]) {
    pen.beginPath();
    pen.moveTo(w * 0.5, h * (up ? cy - 0.14 : cy + 0.14));
    pen.lineTo(w * 0.78, h * (up ? cy + 0.08 : cy - 0.08));
    pen.lineTo(w * 0.22, h * (up ? cy + 0.08 : cy - 0.08));
    pen.closePath();
    pen.fill();
  }
  stencil(pen, 'OPEN', w * 0.5, h * 0.06, h * 0.08, PAL.hazard, 'center', w * 0.9);
  stencil(pen, 'SHUT', w * 0.5, h * 0.95, h * 0.08, PAL.hazard, 'center', w * 0.9);
}

function outsideMats(m) {
  const tread = std('#9AA0A8', { rough: 0.75, metal: 0.3 });
  tread.map = grating(4, 1);
  const walk = std('#9AA0A8', { rough: 0.75, metal: 0.3 });
  walk.map = grating(2, 14);
  const foot = std(PAL.chequer, { rough: 0.6, metal: 0.4 });
  foot.map = chequer(2, 1);
  // The landing and the stair's foot are photographed deck plate, as dark as the drawn plate was. The
  // model wears a material as it was made only if it holds a picture, so this one holds a plain one.
  const landing = std(PAL.chequer, { rough: 0.6, metal: 0.4, flat: false });
  landing.color.multiplyScalar(0.55);
  landing.map = canvasTex(4, 4, (pen, w, h) => {
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, 0, w, h);
  });
  wear(landing, { ...WORN, set: 'plate', setScale: 1.1, setStrength: [1.6, 2.6, 1], grime: 0.4, chips: 0, relief: 0.2, mirror: 0.3, fill: 0.4 });
  return {
    tread,
    walk,
    foot,
    landing,
    yellow: std(PAL.yellow, { rough: 0.55 }),
    lining: std('#3A3F46', { rough: 0.9, side: THREE.DoubleSide }),
    frame: std('#5E656E', { rough: 0.6, metal: 0.25 }),
    door: std('#8C939C', { rough: 0.55, metal: 0.2 }),
    seal: std(PAL.fender, { rough: 0.95 }),
    dark: m.dark,
    glass: m.glass,
    post: std('#2B3036', { rough: 0.7 }),
  };
}

// The way aboard on the hull: the stair, the catwalk, the door. Returns the parts doors() moves.
export function outside(g, m) {
  const mats = outsideMats(m);
  const fixed = new THREE.Group();
  g.add(fixed);

  // The stair's lowest flight, which folds up into the bow: its treads, its stringers and rails
  // up to `drop`, and the chequer plate at its foot.
  const flight = leg(g, [MID, STAIR.drop + 0.1, DROP_Z]);
  const lowest = Math.floor(STAIR.drop / STAIR.rise);
  for (let k = 1; k <= lowest; k += 1) tread(flight, k, mats);
  for (const x of [STAIR.x0 - 0.05, STAIR.x1 + 0.05]) {
    stringer(flight, x, 0.32, STAIR.drop, mats.yellow);
    stairRail(flight, x - Math.sign(MID - x) * 0.04, 0, STAIR.drop, mats.yellow, [0]);
  }
  box(flight, WIDE + 0.3, 0.03, 0.4, mats.foot, MID, 0.015, STAIR.foot + 0.15, false);
  compact(flight);

  // The rest of the stair, up through the slot in the bow to the catwalk.
  for (let k = lowest + 1; k < STAIR.risers; k += 1) tread(fixed, k, mats);
  for (const x of [STAIR.x0 - 0.05, STAIR.x1 + 0.05]) {
    stringer(fixed, x, STAIR.drop, LEVEL.upper, mats.yellow);
    stairRail(fixed, x - Math.sign(MID - x) * 0.04, STAIR.drop, LEVEL.upper, mats.yellow, [3.0, 4.2, LEVEL.upper]);
  }
  // The stairwell's lining: its two sides from the deck down under the stringers, and the soffit
  // under the stair, so the slot in the bow shows no more of the hull than its own walls.
  for (const x of [STAIRWELL.x0 - 0.12, STAIRWELL.x1 + 0.12]) {
    plate(fixed, [[x, LEVEL.deck, STAIRWELL.z0], [x, LEVEL.deck, HULL.bow], [x, soffit(HULL.bow), HULL.bow], [x, soffit(STAIRWELL.z0), STAIRWELL.z0]], mats.lining);
  }
  plate(fixed, [[STAIRWELL.x0 - 0.12, soffit(STAIRWELL.z0), STAIRWELL.z0], [STAIRWELL.x1 + 0.12, soffit(STAIRWELL.z0), STAIRWELL.z0], [STAIRWELL.x1 + 0.12, soffit(HULL.bow), HULL.bow], [STAIRWELL.x0 - 0.12, soffit(HULL.bow), HULL.bow]], mats.lining);
  // Guard rails round the stairwell at deck level, both sides, from the catwalk's head to the bow.
  for (const x of [STAIRWELL.x0 - 0.1, STAIRWELL.x1 + 0.08]) rail(fixed, [[x, LEVEL.deck, STAIRWELL.z0 + 0.1], [x, LEVEL.deck, HULL.bow + 0.3]], mats.yellow, { high: 1.1, mid: 0.55 });

  // The catwalk: grating on short stanchions over the deck, the step down at its aft end, a
  // chequer landing at the door, the rail and toe board along its port edge, a handrail on the
  // deckhouse wall.
  const length = CATWALK.z1 - CATWALK.z0;
  const width = CATWALK.x1 - CATWALK.x0;
  box(fixed, width, 0.05, length, mats.walk, (CATWALK.x0 + CATWALK.x1) / 2, CATWALK.y - 0.025, (CATWALK.z0 + CATWALK.z1) / 2, false);
  for (let z = CATWALK.z0 + 0.3; z < CATWALK.z1; z += 2.4) {
    for (const x of [CATWALK.x0 + 0.15, CATWALK.x1 - 0.15]) box(fixed, 0.1, CATWALK.y - LEVEL.deck - 0.05, 0.1, mats.post, x, (CATWALK.y + LEVEL.deck) / 2 - 0.025, z, false);
  }
  box(fixed, width, STEP.y - LEVEL.deck, STEP.z1 - STEP.z0, mats.landing, (CATWALK.x0 + CATWALK.x1) / 2, (STEP.y + LEVEL.deck) / 2, (STEP.z0 + STEP.z1) / 2, false);
  box(fixed, 1.0, 0.012, DOOR.z1 - DOOR.z0 + 0.5, mats.landing, CATWALK.x0 + 0.5, CATWALK.y + 0.006, OPEN, false);
  // The landing widens it to port at the door, the rail jogging out round it.
  const edge = CATWALK.x1 + 0.03;
  const jog = [[edge, CATWALK.y, LANDING.z0], [LANDING.x1, CATWALK.y, LANDING.z0], [LANDING.x1, CATWALK.y, LANDING.z1], [STAIRWELL.x1 + 0.08, CATWALK.y, LANDING.z1]];
  plate(fixed, [[LANDING.x0, CATWALK.y, LANDING.z1], [LANDING.x1, CATWALK.y, LANDING.z1], [LANDING.x1, CATWALK.y, LANDING.z0], [LANDING.x0, CATWALK.y, LANDING.z0]], mats.landing);
  rail(fixed, [[edge, CATWALK.y, LANDING.z0], [edge, CATWALK.y, CATWALK.z0 + 0.15]], mats.yellow, { toe: mats.yellow, every: 2.2 });
  rail(fixed, jog, mats.yellow, { every: 2.2 });
  const wall = CATWALK.x0 + 0.07;
  bar(fixed, [wall, 6.3, CATWALK.z0 + 0.3], [wall, 6.3, DOOR.hinge[1] - 1.1], 0.045, mats.yellow);
  for (let z = CATWALK.z0 + 0.6; z < DOOR.hinge[1] - 1.2; z += 2.6) box(fixed, 0.07, 0.04, 0.04, mats.yellow, wall - 0.035, 6.3, z, false);

  // The lamp at the stair's head, on a post at the stairwell's port corner, lighting the head of
  // the stair and the catwalk.
  const lampAt = [STAIRWELL.x1 + 0.16, LEVEL.deck, STAIRWELL.z0 + 0.15];
  box(fixed, 0.08, 2.5, 0.08, mats.post, lampAt[0], lampAt[1] + 1.25, lampAt[2], false);
  box(fixed, 0.22, 0.16, 0.26, mats.dark, lampAt[0] - 0.06, lampAt[1] + 2.5, lampAt[2] + 0.04, false);
  box(fixed, 0.2, 0.02, 0.22, lit(PAL.cool), lampAt[0] - 0.06, lampAt[1] + 2.415, lampAt[2] + 0.04, false);
  const headGlow = glow(g, PAL.cool, 1.4, lampAt[0] - 0.06, lampAt[1] + 2.35, lampAt[2] + 0.04, 0.5);

  // The door's frame, proud of the cab wall, with its raised sill; the dark seal round the opening.
  const proud = DOOR.hinge[0] - DOOR.x - 0.02;
  const fx = DOOR.x + proud / 2;
  box(fixed, proud, DOOR.head - DOOR.sill + 0.15, 0.1, mats.frame, fx, (DOOR.sill + DOOR.head + 0.15) / 2, DOOR.z0 - 0.05, false);
  box(fixed, proud, DOOR.head - DOOR.sill + 0.15, 0.1, mats.frame, fx, (DOOR.sill + DOOR.head + 0.15) / 2, DOOR.z1 + 0.05, false);
  box(fixed, proud, 0.15, DOOR.z1 - DOOR.z0 + 0.2, mats.frame, fx, DOOR.head + 0.075, OPEN, false);
  box(fixed, proud + 0.04, 0.05, DOOR.z1 - DOOR.z0 + 0.2, mats.frame, fx + 0.02, DOOR.sill + 0.025, OPEN, false);
  box(fixed, 0.02, 0.03, DOOR.z1 - DOOR.z0, mats.seal, DOOR.x + 0.01, DOOR.head - 0.015, OPEN, false);
  // The jamb levers and their labels on the forward jamb, the sign and the lamps over the door.
  box(fixed, 0.04, 0.34, 0.16, mats.dark, DOOR.x + 0.02, 6.4, DOOR.z1 + 0.22, false);
  for (const [y, lean] of [[6.5, 0.5], [6.3, -0.5]]) box(fixed, 0.035, 0.16, 0.03, mats.yellow, DOOR.x + 0.07, y, DOOR.z1 + 0.22, false).rotation.x = lean;
  sign(fixed, 0.12, 0.34, leverLabels, { x: DOOR.x + 0.005, y: 6.4, z: DOOR.z1 + 0.4, ry: Math.PI / 2, ppm: 260 });
  sign(fixed, 0.9, 0.18, doorSign, { x: DOOR.x + 0.005, y: DOOR.head + 0.3, z: OPEN, ry: Math.PI / 2, ppm: 260 });
  const red = lit('#3A1210');
  const amber = lit('#3A2A08');
  const lamps = [];
  for (const [z, material, color] of [[DOOR.z0 + 0.12, red, PAL.lampRed], [DOOR.z1 - 0.12, amber, PAL.amber]]) {
    box(fixed, 0.1, 0.12, 0.12, mats.dark, DOOR.x + 0.05, DOOR.head + 0.27, z, false);
    box(fixed, 0.03, 0.08, 0.08, material, DOOR.x + 0.11, DOOR.head + 0.27, z, false);
    lamps.push({ material, color: new THREE.Color(color), off: material.color.clone(), halo: glow(g, color, 0.5, DOOR.x + 0.16, DOOR.head + 0.27, z, 0) });
  }
  // The grab bar on the cab wall forward of the door, under the inboard windows.
  bar(fixed, [DOOR.x + 0.09, 6.15, DOOR.z1 + 0.6], [DOOR.x + 0.09, 6.15, DOOR.z1 + 1.15], 0.04, mats.yellow);
  for (const z of [DOOR.z1 + 0.62, DOOR.z1 + 1.13]) box(fixed, 0.09, 0.04, 0.04, mats.yellow, DOOR.x + 0.045, 6.15, z, false);
  gather(fixed, g);

  // The leaf on its hinge.
  const door = hinge(g, DOOR.hinge[0], 0, DOOR.hinge[1]);
  leaf(door, mats);
  compact(door);
  const parts = { door, lamps, headGlow, state: { ajar: -1 }, mats, flight };
  doors(0, parts);
  return parts;
}

// The way in as the doors open (ajar 0 shut to 1 open) or shut: the leaf swings out and round
// aft onto the deckhouse wall; the red lamp over it burns while it is shut, the amber while it
// moves or stands open.
export function doors(ajar, parts) {
  if (!parts?.door || parts.state.ajar === ajar) return;
  parts.state.ajar = ajar;
  parts.door.rotation.y = DOOR.swing * between(ajar, ...TIMING.swing);
  const [red, amber] = parts.lamps;
  const shut = ajar <= 0.001;
  red.material.color.copy(shut ? red.color : red.off);
  red.halo.material.opacity = shut ? 0.6 : 0;
  amber.material.color.copy(shut ? amber.off : amber.color);
  amber.halo.material.opacity = shut ? 0 : 0.7;
}

///////////////
// Inside
///////////////

function insideMats() {
  const smooth = (color, rough, metal, how) => wear(std(color, { rough, metal, flat: false }), { ...WORN, ...how });
  return {
    face: smooth('#7E858E', 0.6, 0.2, { set: 'painted', setScale: 1.1, setStrength: [0.3, 1.2, 0.7], grime: 0.45, chips: 0.02, relief: 0.35, mirror: 0.2 }),
    trim: smooth(PAL.trim, 0.6, 0, { set: 'steel', setScale: 0.9, setStrength: [0.5, 1.2, 0.8], grime: 0.4, chips: 0.02, relief: 0.35, mirror: 0.2 }),
    tread: smooth(PAL.trim, 0.55, 0.3, { set: 'plate', setScale: 0.7, setStrength: [1.2, 2.4, 1], grime: 0.4, chips: 0, relief: 0.2, mirror: 0.3 }),
    steel: smooth('#8C939C', 0.45, 0.5, { set: 'metal', setScale: 0.4, setStrength: [1.4, 2, 1.2], grime: 0.3, chips: 0, relief: 0.15, mirror: 0.5 }),
    lever: smooth(PAL.red, 0.5, 0, { set: 'plastic', setScale: 0.4, setStrength: [0.8, 2.5, 1.2], grime: 0.25, chips: 0.02, relief: 0.2, mirror: 0.25 }),
    seal: std('#1C1E21', { rough: 0.95, flat: false }),
  };
}

// A rounded rectangle from (x0, y0) to (x1, y1) onto a shape or a path.
function rounded(path, x0, y0, x1, y1, r) {
  path.moveTo(x0 + r, y0);
  path.lineTo(x1 - r, y0);
  path.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x1, y1 - r);
  path.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  path.lineTo(x0 + r, y1);
  path.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x0, y0 + r);
  path.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}

// A plate with an opening through it, `outer` and `hole` as [x0, y0, x1, y1, corner], standing from
// `back` to `front` along z, every edge rolled over `roll`: both outlines are its finished size.
function pierced(outer, hole, back, front, roll) {
  const inset = ([x0, y0, x1, y1, r], by) => [x0 + by, y0 + by, x1 - by, y1 - by, Math.max(0.002, r - by)];
  const shape = rounded(new THREE.Shape(), ...inset(outer, roll));
  shape.holes.push(rounded(new THREE.Path(), ...inset(hole, -roll)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: front - back - roll * 2, bevelEnabled: true, bevelThickness: roll, bevelSize: roll, bevelSegments: 2, curveSegments: 4 });
  geometry.translate(0, 0, back + roll);
  return smoothed(geometry, 0.7);
}

// The room's side of the cab door: the inner face of the leaf over the opening while it is shut,
// its handle and window, and the frame's lining round the opening on the cab's inside. Each is
// built looking at it from the cab: x forward along the wall from the door's middle, y up from the
// deck, z out of the wall into the room.
export function build({ zones }) {
  const zone = zones.cab;
  if (!zone) return {};
  const mats = insideMats();
  const inner = DOOR.x - CAB.wall;
  const tall = DOOR.head - DOOR.sill;
  const half = (DOOR.z1 - DOOR.z0) / 2;
  const facing = (x) => {
    const group = new THREE.Group();
    group.position.set(x, 0, OPEN);
    group.rotation.y = -Math.PI / 2;
    zone.add(group);
    return group;
  };
  const put = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // The lining: one moulding round the opening, through the wall and 2 cm proud of it, and the
  // tread plate on its sill.
  const lining = facing(DOOR.x - CAB.wall / 2);
  const deep = (CAB.wall + 0.04) / 2;
  put(lining, pierced([-half - 0.1, DOOR.sill, half + 0.1, DOOR.head + 0.1, 0.045], [-half, DOOR.sill + 0.04, half, DOOR.head, 0.035], -deep, deep, 0.018), mats.trim);
  put(lining, roundedBox(half * 2 - 0.06, 0.012, deep * 2 - 0.05, 0.004, 1), mats.tread, 0, DOOR.sill + 0.037);
  gather(lining, zone);

  // The leaf: a plate with a rolled edge in a rubber gasket, its stiffeners, the window in its
  // rim, and the lever on its rose.
  const liner = facing(inner + 0.01);
  const low = DOOR.sill;
  put(liner, pierced([-half + 0.012, low + 0.012, half - 0.012, DOOR.head - 0.012, 0.04], [-0.12, 6.74, 0.12, 7.06, 0.045], -0.06, 0, 0.01), mats.face);
  for (const x of [-half + 0.03, half - 0.03]) box(liner, 0.06, tall, 0.03, mats.seal, x, low + tall / 2, -0.035, false);
  for (const y of [low + 0.03, DOOR.head - 0.03]) box(liner, half * 2 - 0.12, 0.06, 0.03, mats.seal, 0, y, -0.035, false);
  for (const y of [5.9, 6.6, 7.2]) put(liner, roundedBox(half * 2 - 0.1, 0.05, 0.03, 0.013, 1), mats.face, 0, y, 0.01);
  put(liner, pierced([-0.15, 6.71, 0.15, 7.09, 0.07], [-0.12, 6.74, 0.12, 7.06, 0.045], -0.01, 0.015, 0.006), mats.trim);
  pane(liner, [[-0.12, 6.74, -0.03], [0.12, 6.74, -0.03], [0.12, 7.06, -0.03], [-0.12, 7.06, -0.03]]);
  const grip = half - 0.16;
  put(liner, roundedBox(0.075, 0.13, 0.012, 0.006, 1), mats.steel, grip + 0.06, 6.4, 0.005);
  cyl(liner, 0.018, 0.022, 0.03, mats.steel, grip + 0.06, 6.4, 0.022, 16, false).rotation.x = Math.PI / 2;
  put(liner, roundedBox(0.2, 0.05, 0.04, 0.019, 2), mats.lever, grip, 6.4, 0.04);
  compact(liner);
  return { liner, ajar: 0 };
}

// The room's side as the doors move: the inner face is there only while the door is shut; open,
// the doorway shows the hull's own leaf swinging.
export function inner(ajar, own) {
  if (!own?.liner) return;
  own.ajar = ajar;
  own.liner.visible = ajar <= 0.001;
}

export function cockpit() {
  return {};
}
