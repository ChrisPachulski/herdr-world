// The way in: the lift pad, its three threads and the shaft it rises through (design.md, "The way
// aboard"). The pad rests on the deck under the needle nose: a grey tread plate with a yellow and
// black chevron rim and two yellow foot marks, a waist-high hand post at its aft-port edge with a
// yellow grip and a box of two buttons, UP lit green and DOWN amber. Its three threads run from its
// rim up to their reels in the shaft's wall under the vestibule's floor. Round its ride under the
// belly, window planes show the hangar and the hull live (hullInView), so the eye stays open all
// the way up: the platters and the belly slide down past, the pad rises into the shaft, white
// fastened panels with three lit rings, and stops flush with the vestibule's floor.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the lift; the shaft up into the vestibule
//   build({ zones })       builds into zones.lift and returns what idle moves (own.pad: the pad's
//                          group, whose y the vestibule's hatch lid reads)
//   controls               UP and DOWN on the hand post
//   idle(t, own, drive)    the pad with the owner, its threads, STATE.afloat, the buttons
//   doors(ajar, own)       how far the doors are open (spindle.js calls it)
//   cockpit(g, m, parts)   nothing outside: the hull's own lift is what is seen
import { THREE, basic } from '../../../storyboard/rig.js';
import { surfaces, lamps, bin, mesh, meshes, cube, rod, quad, plate, hitBox, lamp, circle, unit, LAMPS } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, LIFT, RIDE, STATE, F } from './plan.js';

export const AREAS = PLAN_AREAS.lift;
export const DOORWAYS = PLAN_DOORWAYS.lift;

const PI = Math.PI;
const TAU = PI * 2;
const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

///////////////
// Measurements
///////////////

const P = LAYOUT.pad;
const [PX, PZ] = P.at;                              // the pad's middle
const W = LAYOUT.windows;
const S = LAYOUT.shaft;
const POST = { x: P.post[0], z: P.post[1], top: P.grip + 0.1 };
const REEL = { r: S.r - 0.07, y: F - 0.28 };        // the reels, in the shaft's wall under the floor
const STALE = 0.5;                                  // seconds unmoved before a ride is taken as cut short

///////////////
// The parts
///////////////

// The pad, built round its own top at y = 0: the tread plate, the chevron rim, the foot marks, the
// hand post with its grip and button box, and a slack umbilical from the post down to the rim.
function pad(zone, mats, own) {
  const group = new THREE.Group();
  group.position.set(PX, 0, PZ);
  zone.add(group);
  const into = { floor: bin(), dark: bin(), rail: bin(), steel: bin() };
  // The plate's top, and its edge down to its underside.
  plate(into.floor, circle(P.r - 0.06, 40), -0.002);
  const edge = circle(P.r, 40);
  for (let i = 0; i < edge.length; i += 1) {
    const [a, b] = [edge[i], edge[(i + 1) % edge.length]];
    quad(into.dark, [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], -P.thick, b[1]], [a[0], -P.thick, a[1]]], unit([a[0] + b[0], 0, a[1] + b[1]]));
  }
  plate(into.dark, edge, -P.thick, -1);
  // The chevron rim: alternate yellow and black segments of a ring.
  const segs = 24;
  for (let i = 0; i < segs; i += 1) {
    const a0 = (i / segs) * TAU;
    const a1 = ((i + 1) / segs) * TAU;
    const pt = (a, r) => [r * Math.sin(a), 0.004, r * Math.cos(a)];
    quad(i % 2 ? into.dark : into.rail, [pt(a0, P.r - 0.06), pt(a1, P.r - 0.06), pt(a1, P.r), pt(a0, P.r)], [0, 1, 0]);
  }
  // Two foot marks, side by side, toes forward.
  for (const s of [-1, 1]) plate(into.rail, [[s * 0.13 - 0.05, 0.1], [s * 0.13 + 0.05, 0.1], [s * 0.13 + 0.05, -0.16], [s * 0.13 - 0.05, -0.16]], 0.006);
  // The hand post, its grip and its button box.
  const [hx, hz] = [POST.x - PX, POST.z - PZ];
  cube(into.dark, 0.14, 0.04, 0.14, hx, 0.02, hz);
  rod(into.steel, [hx, 0.04, hz], [hx, POST.top - 0.12, hz], 0.03, 8);
  rod(into.rail, [hx, P.grip - 0.2, hz], [hx, P.grip + 0.02, hz], 0.04, 8);
  cube(into.dark, 0.12, 0.16, 0.1, hx, POST.top - 0.04, hz);
  // The slack umbilical: from the post's foot in a low loop round to the rim.
  const loop = [[hx, 0.05, hz], [hx + 0.05, 0.03, hz + 0.12], [hx - 0.05, 0.025, hz + 0.25], [hx - 0.2, 0.03, hz + 0.3]];
  for (let i = 0; i < loop.length - 1; i += 1) rod(into.dark, loop[i], loop[i + 1], 0.018, 5);
  meshes(group, into, mats, 'pad');
  // The two buttons, facing forward and inboard, lit.
  const face = unit([-hx, 0, -hz]);
  const buttons = {};
  for (const [name, dy, colour] of [['up', 0.03, lamps().green.color], ['down', -0.03, lamps().amber.color]]) {
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), basic(colour.getStyle(), { fog: false }));
    cap.position.set(hx + face[0] * 0.052, POST.top - 0.04 + dy, hz + face[2] * 0.052);
    cap.lookAt(cap.position.x + face[0], cap.position.y, cap.position.z + face[2]);
    cap.userData.lit = cap.material.color.clone();
    group.add(cap);
    buttons[name] = cap;
  }
  Object.assign(own, { pad: group, buttons });
}

// The three threads: a rod each, from the pad's rim to its reel, run again whenever the pad moves.
function threads(zone, own) {
  const material = basic('#C8F6FF', { fog: false });
  const shape = new THREE.CylinderGeometry(0.012, 0.012, 1, 5);
  own.threads = P.threads.map((a) => {
    const made = new THREE.Mesh(shape, material);
    made.userData.bearing = a;
    zone.add(made);
    return made;
  });
}
function runThreads(own) {
  const y = own.pad.position.y;
  for (const line of own.threads) {
    const a = line.userData.bearing;
    const from = new THREE.Vector3(PX + Math.sin(a) * (P.r - 0.05), y + 0.01, PZ + Math.cos(a) * (P.r - 0.05));
    const to = new THREE.Vector3(PX + Math.sin(a) * REEL.r, REEL.y, PZ + Math.cos(a) * REEL.r);
    const span = from.distanceTo(to);
    line.visible = span > 0.05 && REEL.y - y > 0.05;
    line.scale.set(1, Math.max(0.001, span), 1);
    line.position.copy(from).lerp(to, 0.5);
    line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  }
}

// The window planes round the ride under the belly: an eight-sided prism from just under the deck
// to the belly, a ring over the deck round the pad, and a ring under the belly round the shaft.
// They show what lies outside, the hangar and the hull (world/outside.js).
function windows(zone) {
  const into = bin();
  const sides = 8;
  const ring = circle(W.r, sides, P.at);
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [ring[i], ring[(i + 1) % sides]];
    quad(into, [[a[0], -0.05, a[1]], [b[0], -0.05, b[1]], [b[0], W.top, b[1]], [a[0], W.top, a[1]]], unit([PX - (a[0] + b[0]) / 2, 0, PZ - (a[1] + b[1]) / 2]));
  }
  plate(into, ring, -0.01, 1, [circle(P.r + 0.005, 32, P.at)]);
  plate(into, ring, W.top, -1, [circle(S.r, 32, P.at)]);
  const made = mesh(zone, into, basic('#9FC4D8', { opacity: 0.1, side: THREE.DoubleSide }), 'sp-lift-windows');
  made.userData.outside = 'window';
  return made;
}

// The shaft in the hull from the belly up to the vestibule's floor: its wall of white fastened
// panels, three lit rings up its height, the three reels in their recesses under the floor, and
// the lamp at its head.
function shaft(zone, mats) {
  const into = { white: bin(), rib: bin(), dark: bin(), steel: bin() };
  const sides = 24;
  const wall = circle(S.r, sides, P.at);
  const [y0, y1] = S.y;
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [wall[i], wall[(i + 1) % sides]];
    const inward = unit([PX - (a[0] + b[0]) / 2, 0, PZ - (a[1] + b[1]) / 2]);
    quad(into.white, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1 - 0.12, b[1]], [a[0], y1 - 0.12, a[1]]], inward);
    // The panels' seams, standing a little proud, every third facet.
    if (i % 3 === 0) quad(into.rib, [[a[0] + inward[0] * 0.01, y0, a[1] + inward[2] * 0.01], [a[0] + inward[0] * 0.01 + (b[0] - a[0]) * 0.08, y0, a[1] + inward[2] * 0.01 + (b[1] - a[1]) * 0.08], [a[0] + inward[0] * 0.01 + (b[0] - a[0]) * 0.08, y1 - 0.12, a[1] + inward[2] * 0.01 + (b[1] - a[1]) * 0.08], [a[0] + inward[0] * 0.01, y1 - 0.12, a[1] + inward[2] * 0.01]], inward);
  }
  // The shaft's mouth at the belly: a dark collar round the opening.
  plate(into.dark, circle(S.r + 0.12, sides, P.at), y0 - 0.01, -1, [circle(S.r, sides, P.at)]);
  // The reels: a short drum each on its axle, in the wall, across the thread's bearing.
  for (const a of P.threads) {
    const c = [PX + Math.sin(a) * REEL.r, REEL.y, PZ + Math.cos(a) * REEL.r];
    const across = [Math.cos(a), 0, -Math.sin(a)];
    rod(into.steel, [c[0] - across[0] * 0.07, c[1], c[2] - across[2] * 0.07], [c[0] + across[0] * 0.07, c[1], c[2] + across[2] * 0.07], 0.055, 10);
    rod(into.dark, [c[0] - across[0] * 0.1, c[1], c[2] - across[2] * 0.1], [c[0] + across[0] * 0.1, c[1], c[2] + across[2] * 0.1], 0.015, 6);
  }
  meshes(zone, into, mats, 'shaft');
  // The lit rings: thin bands round the wall, in the core's colour.
  const lit = basic(LAMPS.core, { fog: false, side: THREE.DoubleSide });
  const rings = [];
  for (let k = 0; k < S.rings; k += 1) {
    const y = y0 + ((y1 - y0 - 0.3) * (k + 0.6)) / S.rings;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(S.r - 0.012, S.r - 0.012, 0.035, sides, 1, true), lit);
    band.position.set(PX, y, PZ);
    zone.add(band);
    rings.push(band);
  }
  return { rings, lit };
}

///////////////
// Building it
///////////////

export function build({ zones }) {
  const mats = surfaces();
  const zone = zones.lift;
  const own = { last: null, trip: null, ajar: 0 };
  pad(zone, mats, own);
  threads(zone, own);
  windows(zone);
  own.rings = shaft(zone, mats).lit;
  for (const at of LAYOUT.lamps.lift) lamp(zone, at, LAMPS.white, { power: 4, distance: 7, lens: false });
  // UP where the post's buttons are at the deck, DOWN where they are at the top: each is in reach
  // only where the pad stands.
  hitBox(zone, 'sp-lift-up', 0.2, 0.3, 0.2, POST.x, POST.top - 0.1, POST.z);
  hitBox(zone, 'sp-lift-down', 0.2, 0.3, 0.2, POST.x, F + POST.top - 0.1, POST.z);
  runThreads(own);
  return own;
}

// How far the doors are open; nothing in the room moves with them.
export function doors(ajar, own) {
  if (own) own.ajar = ajar;
}

///////////////
// The controls
///////////////

// The ride: the pad rises or falls by the same smooth(p) the climb carries the owner by, and idle
// keeps it under their feet while they are carried. The trip is stamped with the frame it was last
// moved in, so a ride cut short is let go by idle rather than ridden for ever.
const riding = (up) => (p, own) => {
  if (!own?.pad) return;
  own.trip = p < 1 ? { up, p, at: own.last } : null;
  own.pad.position.y = F * (up ? smooth(p) : 1 - smooth(p));
  runThreads(own);
};

export const controls = [
  { id: 'lift-up', part: 'sp-lift-up', kind: 'button', act: 'go', label: 'Lift: up into Spindle', seconds: RIDE, to: LIFT.up, move: riding(true) },
  { id: 'lift-down', part: 'sp-lift-down', kind: 'button', act: 'go', label: 'Lift: down to the hangar deck', seconds: RIDE, to: LIFT.down, move: riding(false) },
];

///////////////
// Every frame aboard
///////////////

// Whether the feet stand in the pad's column, anywhere from the deck to the top.
const inColumn = (f) => Math.hypot(f.x - PX, f.z - PZ) <= P.r + 0.1 && f.y >= -0.1 && f.y <= F + 0.1;

// The pad with the owner, its threads, STATE.afloat, the buttons and the shaft's rings.
export function idle(t, own, drive = {}) {
  if (!own?.pad || !own.threads) return;
  const phase = drive.phase ?? 'docked';
  STATE.afloat = phase !== 'docked';
  const first = own.last === null;
  own.last = t;
  const f = drive.feet;
  // The pad: under the feet while they are carried; at the level they stand at in its column; up
  // at the top whenever the owner is up in the ship and out of the column, as is right for coming
  // back down to it; and down at the deck when the owner is out on the porch (feet in the hull's
  // coordinates, by the deck).
  if (own.trip && own.trip.at !== null && t - own.trip.at > STALE) own.trip = null;
  if (f && own.trip) own.pad.position.y = clamp(f.y, 0, F);
  else if (f && inColumn(f)) own.pad.position.y = f.y > F / 2 ? F : 0;
  else if (f && f.y > F - 1) own.pad.position.y = F;
  else if (f && first) own.pad.position.y = f.y > F / 2 ? F : 0;
  own.ajar = drive.ajar ?? own.ajar;
  runThreads(own);
  // The buttons: the one worked blinks while the pad rides; at rest the one that can be worked is
  // lit and the other dim. The shaft's rings run brighter while the pad rides.
  const blink = Math.sin(t * 9) > 0;
  const low = own.pad.position.y < F / 2;
  for (const [name, cap] of Object.entries(own.buttons)) {
    const lit = own.trip ? own.trip.up === (name === 'up') && blink : (name === 'up') === low;
    cap.material.color.copy(cap.userData.lit).multiplyScalar(lit ? 1 : 0.25);
  }
  const k = own.trip ? 1 : 0.55 + 0.1 * Math.sin(t * 1.3);
  own.rings.color.set(LAMPS.core).multiplyScalar(k);
}

///////////////
// Outside
///////////////

// Nothing is hung round the hull while boarding: the pad, the threads, the opening and the
// floodlamps are the hull's own.
export function cockpit() {
  return {};
}
