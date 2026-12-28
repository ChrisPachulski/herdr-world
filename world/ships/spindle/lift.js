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
import { THREE, basic, std } from '../../../storyboard/rig.js';
import { wear, smoothed, roundedBox } from '../../../storyboard/shipkit.js';
import { surfaces, lamps, bin, mesh, meshes, quad, plate, hitBox, lamp, circle, unit, LAMPS, COLOURS } from './kit.js';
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

const HEAD = LAYOUT.lamps.lift[0][1];               // the lamp's height at the shaft's head
const ROUND = 72;                                   // flats round the pad: none is seen as one
const WALL = 48;                                    // flats round the shaft

///////////////
// Shapes
///////////////

// A three.js shape put into a heap, moved and turned by `place`.
const STILL = new THREE.Matrix4();
function put(into, shape, place = STILL) {
  const part = (shape.index ? shape.toNonIndexed() : shape).applyMatrix4(place);
  const { position, normal } = part.attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i), position.getY(i), position.getZ(i));
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(0, 0);
  }
}
const at = (x, y, z, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);

// A quarter of a circle about [r, y] from one angle to another (0 outward, a quarter turn up), as
// the points of a profile.
const bend = (r, y, radius, from, to, steps = 3) => Array.from({ length: steps + 1 }, (_, i) => {
  const a = (from + ((to - from) * i) / steps) * (PI / 2);
  return [r + radius * Math.cos(a), y + radius * Math.sin(a)];
});

// A profile of [radius, height] points swept round an upright axis from bearing a0 to a1, lit as
// round, its bends smooth and its corners sharp. Going up it faces outward, going down inward.
function turned(profile, { a0 = 0, a1 = TAU, steps = ROUND } = {}) {
  const ways = profile.slice(1).map(([r, y], i) => unit([y - profile[i][1], profile[i][0] - r, 0]));
  const lit = (i, end) => {
    const [own, other] = [ways[i], ways[end ? i + 1 : i - 1]];
    return other && own[0] * other[0] + own[1] * other[1] > 0.7 ? unit([own[0] + other[0], own[1] + other[1], 0]) : own;
  };
  const position = [];
  const normal = [];
  for (let i = 0; i < ways.length; i += 1) {
    const [low, high] = [[profile[i], lit(i, 0)], [profile[i + 1], lit(i, 1)]];
    for (let k = 0; k < steps; k += 1) {
      const [a, b] = [k, k + 1].map((n) => a0 + ((a1 - a0) * n) / steps);
      // At a point on the axis one of the two triangles has no size, and is left out.
      const ends = [...(low[0][0] ? [[low, a], [low, b], [high, b]] : []), ...(high[0][0] ? [[low, a], [high, b], [high, a]] : [])];
      for (const [[[r, y], n], bearing] of ends) {
        position.push(r * Math.sin(bearing), y, r * Math.cos(bearing));
        normal.push(n[0] * Math.sin(bearing), n[1], n[0] * Math.cos(bearing));
      }
    }
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
}

// A lens that is brightest at its middle: its colour carried on its corners, dimmer at `edge`.
function lens(material, shape, bright) {
  const { position } = shape.attributes;
  const colours = Array.from({ length: position.count }, (_, i) => bright(position.getX(i), position.getY(i), position.getZ(i))).flatMap((k) => [k, k, k]);
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  material.vertexColors = true;
  return shape;
}

// What only the lift is made of: the pad's diamond plate, its grip's grained cover and the cable's braid.
const WORN = { ship: 'spindle', room: 'room', ahead: 0, scale: 1.4, grime: 0.3, chips: 0, relief: 0.12, spread: 0.12, dirt: '#2E2A26' };
let made = null;
function finishes() {
  made ??= {
    ...surfaces(),
    tread: wear(std(COLOURS.floor, { rough: 0.62, metal: 0.35, flat: false }), { ...WORN, set: 'plate', setScale: 0.5, setStrength: [0.7, 1.6, 0.9], mirror: 0.25 }),
    grip: wear(std(COLOURS.rail, { rough: 0.7, flat: false }), { ...WORN, set: 'leather', setScale: 0.2, setStrength: [0.5, 4, 1] }),
    cable: wear(std(COLOURS.dark, { rough: 0.8, flat: false }), { ...WORN, set: 'canvas', setScale: 0.08, setStrength: [0.6, 1, 0.8] }),
  };
  return made;
}

///////////////
// The parts
///////////////

// The outline of a boot's sole, its toe toward +z, within the foot mark's 0.1 by 0.26.
const SOLE = [[-0.036, -0.13], [0.036, -0.13], [0.043, -0.085], [0.034, -0.03], [0.05, 0.05], [0.036, 0.13], [-0.036, 0.13], [-0.05, 0.05], [-0.034, -0.03], [-0.043, -0.085]];
const sole = new THREE.CatmullRomCurve3(SOLE.map(([x, z]) => new THREE.Vector3(x, 0, z)), true).getPoints(40).slice(0, -1);

// The pad, built round its own top at y = 0: the tread plate, the chevron rim, the foot marks, the
// hand post with its grip and button box, and a slack umbilical from the post down to the rim.
function pad(zone, mats, own) {
  const group = new THREE.Group();
  group.position.set(PX, 0, PZ);
  zone.add(group);
  const into = { tread: bin(), dark: bin(), rail: bin(), steel: bin(), grip: bin(), cable: bin() };
  // The plate's top, its edge down from the rim and rolled under, and its underside.
  plate(into.tread, circle(P.r - 0.058, ROUND), -0.002);
  put(into.dark, turned([[P.r - 0.012, -P.thick], ...bend(P.r - 0.012, -P.thick + 0.012, 0.012, -1, 0), [P.r, -0.009]]));
  plate(into.dark, circle(P.r - 0.012, ROUND), -P.thick, -1);
  // The chevron rim: yellow and black by turns, standing over the plate and rolled over its edge.
  const segs = 24;
  const rim = [...bend(P.r - 0.012, -0.008, 0.012, 0, 1), [P.r - 0.055, 0.004], [P.r - 0.06, -0.003]];
  for (let i = 0; i < segs; i += 1) put(i % 2 ? into.dark : into.rail, turned(rim, { a0: (i / segs) * TAU, a1: ((i + 1) / segs) * TAU, steps: ROUND / segs }));
  // Two foot marks, side by side, toes forward.
  for (const s of [-1, 1]) plate(into.rail, sole.map((p) => [s * (0.13 + p.x), p.z - 0.03]), 0.004);
  // The plate's screws, and the shoe each thread is made fast in at the rim.
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) / 8) * TAU;
    put(into.steel, turned([[0.013, -0.002], [0.011, 0.002], [0.004, 0.003], [0, 0.003]], { steps: 9 }), at((P.r - 0.09) * Math.sin(a), 0, (P.r - 0.09) * Math.cos(a)));
  }
  for (const a of P.threads) put(into.steel, turned([[0.036, 0.002], [0.036, 0.007], [0.03, 0.012], [0.021, 0.014], [0.019, 0.034], [0.013, 0.038]], { steps: 14 }), at((P.r - 0.05) * Math.sin(a), 0, (P.r - 0.05) * Math.cos(a)));
  // The hand post on its bolted foot, a turned collar at each end of its grip, and the button box
  // turned to face the one who rides.
  const [hx, hz] = [POST.x - PX, POST.z - PZ];
  const face = unit([-hx, 0, -hz]);
  const turn = Math.atan2(face[0], face[2]);
  put(into.dark, roundedBox(0.14, 0.04, 0.14, 0.013, 2), at(hx, 0.02, hz));
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(into.steel, turned([[0.011, 0.038], [0.011, 0.044], [0.008, 0.047], [0, 0.048]], { steps: 8 }), at(hx + x * 0.051, 0, hz + z * 0.051));
  put(into.steel, turned([[0.046, 0.038], [0.046, 0.05], [0.041, 0.057], [0.033, 0.062], [0.03, 0.075], [0.03, POST.top - 0.1]], { steps: 24 }), at(hx, 0, hz));
  const [low, high] = [P.grip - 0.2, P.grip - 0.015];
  put(into.grip, turned([[0.03, low], ...bend(0.032, low + 0.008, 0.008, -1, 0), ...bend(0.032, high - 0.008, 0.008, 0, 1), [0.03, high]], { steps: 24 }), at(hx, 0, hz));
  for (const y of [low - 0.009, high + 0.009]) put(into.steel, new THREE.TorusGeometry(0.034, 0.009, 7, 24).rotateX(PI / 2), at(hx, y, hz));
  put(into.dark, roundedBox(0.12, 0.16, 0.1, 0.02, 3), at(hx, POST.top - 0.04, hz, turn));
  // The slack umbilical: from the post's foot in a low loop round to the rim.
  const loop = [[hx, 0.034, hz], [hx + 0.05, 0.023, hz + 0.12], [hx - 0.05, 0.025, hz + 0.25], [hx - 0.2, 0.03, hz + 0.3]].map((p) => new THREE.Vector3(...p));
  put(into.cable, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop), 24, 0.018, 9));
  const end = loop.at(-1);
  put(into.steel, new THREE.SphereGeometry(0.025, 12, 7), at(end.x, 0.022, end.z));
  meshes(group, into, mats, 'pad');
  // The two buttons, facing forward and inboard, lit, each in a turned steel rim.
  const rims = bin();
  const buttons = {};
  for (const [name, dy, colour] of [['up', 0.03, lamps().green.color], ['down', -0.03, lamps().amber.color]]) {
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.022, 28), basic(colour.getStyle(), { fog: false }));
    lens(cap.material, cap.geometry, (x, y) => (Math.hypot(x, y) < 0.01 ? 1 : 0.5));
    cap.position.set(hx + face[0] * 0.052, POST.top - 0.04 + dy, hz + face[2] * 0.052);
    cap.lookAt(cap.position.x + face[0], cap.position.y, cap.position.z + face[2]);
    cap.userData.lit = cap.material.color.clone();
    group.add(cap);
    buttons[name] = cap;
    put(rims, new THREE.TorusGeometry(0.0235, 0.004, 6, 22), at(cap.position.x, cap.position.y, cap.position.z, turn));
  }
  mesh(group, rims, mats.steel, 'sp-pad-rims');
  Object.assign(own, { pad: group, buttons });
}

// The three threads: a rod each, from the pad's rim to its reel, run again whenever the pad moves.
// Each is a bright core in a halo that thins outward, so it reads as a round of light and not a
// flat strip.
const HALO = [0.012, 0.0108, 0.0096, 0.0084, 0.0072, 0.006];
function threads(zone, own) {
  const tube = (r) => new THREE.CylinderGeometry(r, r, 1, 14, 1, true);
  const heap = bin();
  for (const r of HALO) put(heap, tube(r));
  const halo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(heap.position, 3));
  const each = heap.position.length / 3 / HALO.length;
  halo.setAttribute('color', new THREE.Float32BufferAttribute(HALO.flatMap((_, k) => Array.from({ length: each }, () => [1, 1, 1, 0.1 + 0.07 * k]).flat()), 4));
  const glow = basic('#C8F6FF', { fog: false, opacity: 1, depthWrite: false });
  glow.vertexColors = true;
  const shells = [{ shape: halo, material: glow }, { shape: tube(0.005), material: basic('#C8F6FF', { fog: false }) }];
  own.threads = P.threads.map((a) => {
    const made = new THREE.Group();
    for (const { shape, material } of shells) made.add(new THREE.Mesh(shape, material));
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
  plate(into, ring, -0.01, 1, [circle(P.r + 0.002, ROUND, P.at)]);
  plate(into, ring, W.top, -1, [circle(S.r, WALL, P.at)]);
  const made = mesh(zone, into, basic('#9FC4D8', { opacity: 0.1, side: THREE.DoubleSide }), 'sp-lift-windows');
  made.userData.outside = 'window';
  return made;
}

// Moulded panels on the shaft's wall, eight round it and one over another between the lit rings:
// each stands out of the grey backing in a rolled rim, a screw at each corner.
function wallPanels(into, screws, tiers) {
  const PROUD = 0.012;
  const GAP = 0.007;
  const RIM = [[0, 0], [0.003, 0.7], [0.012, 1]];
  const part = { position: [] };
  const spanOf = (from, to, middle) => {
    const across = Array.from({ length: middle }, (_, i) => [from + RIM.at(-1)[0] + ((to - from - 2 * RIM.at(-1)[0]) * (i + 1)) / (middle + 1), 1]);
    return [...RIM.map(([d, k]) => [from + d, k]), ...across, ...RIM.map(([d, k]) => [to - d, k]).reverse()];
  };
  const wide = (TAU * S.r) / 8;
  for (let i = 0; i < 8; i += 1) {
    for (const [y0, y1] of tiers) {
      const us = spanOf(i * wide + GAP / 2, (i + 1) * wide - GAP / 2, 5);
      const vs = spanOf(y0, y1, 0);
      const point = ([u, ku], [v, kv]) => {
        const r = S.r - PROUD * Math.min(ku, kv);
        return [PX + r * Math.sin(u / S.r), v, PZ + r * Math.cos(u / S.r)];
      };
      for (let j = 1; j < us.length; j += 1) {
        for (let k = 1; k < vs.length; k += 1) {
          const [a, b, c, d] = [point(us[j - 1], vs[k - 1]), point(us[j], vs[k - 1]), point(us[j], vs[k]), point(us[j - 1], vs[k])];
          part.position.push(...a, ...c, ...b, ...a, ...d, ...c);
        }
      }
      for (const u of [i * wide + 0.045, (i + 1) * wide - 0.045]) {
        for (const v of [y0 + 0.032, y1 - 0.032]) {
          const [x, , z] = point([u, 1], [v, 1]);
          const inward = new THREE.Vector3(PX - x, 0, PZ - z).normalize();
          const place = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), inward)).setPosition(x, v, z);
          put(screws, turned([[0.008, 0], [0.006, 0.003], [0, 0.0038]], { steps: 6 }), place);
        }
      }
    }
  }
  put(into, smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(part.position, 3)), 1));
}

// The shaft in the hull from the belly up to the vestibule's floor: its wall of white fastened
// panels, three lit rings up its height, the three reels in their recesses under the floor, and
// the dark collar at its mouth.
function shaft(zone, mats) {
  const into = { white: bin(), rib: bin(), dark: bin(), steel: bin() };
  const [y0, y1] = S.y;
  const top = y1 - 0.12;
  const middle = at(PX, 0, PZ);
  const bands = Array.from({ length: S.rings }, (_, k) => y0 + ((y1 - y0 - 0.3) * (k + 0.6)) / S.rings);
  const BAND = 0.0175;                              // half a ring's height
  const LIP = 0.007;                                // the steel lip over and under it
  put(into.rib, turned([[S.r + 0.002, top], [S.r + 0.002, y0]], { steps: WALL }), middle);
  const edges = [y0 + 0.006, ...bands.flatMap((y) => [y - BAND - 2 * LIP - 0.003, y + BAND + 2 * LIP + 0.003]), top - 0.004];
  wallPanels(into.white, into.steel, edges.flatMap((y, i) => (i % 2 ? [] : [[y, edges[i + 1]]])));
  // The shaft's mouth at the belly: a dark collar rolled round the opening.
  put(into.dark, turned([[S.r, y0 + 0.004], ...bend(S.r + 0.012, y0, 0.012, 2, 3, 4), [S.r + 0.108, y0 - 0.012], ...bend(S.r + 0.108, y0, 0.012, 3, 4, 2)], { steps: WALL }), middle);
  // The reels: a flanged drum each on its axle, in the wall, across the thread's bearing.
  const drum = [[0, -0.07], ...bend(0.049, -0.064, 0.006, -1, 1, 2), [0.04, -0.052], [0.04, 0.052], ...bend(0.049, 0.064, 0.006, -1, 1, 2), [0, 0.07]];
  const axle = [[0, -0.1], [0.012, -0.1], [0.015, -0.097], [0.015, 0.097], [0.012, 0.1], [0, 0.1]];
  for (const a of P.threads) {
    const across = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
    const place = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), across)).setPosition(PX + Math.sin(a) * REEL.r, REEL.y, PZ + Math.cos(a) * REEL.r);
    put(into.steel, turned(drum, { steps: 20 }), place);
    put(into.dark, turned(axle, { steps: 10 }), place);
  }
  // The lit rings: thin bands round the wall, in the core's colour, each between two steel lips.
  const lit = basic(LAMPS.core, { fog: false, side: THREE.DoubleSide });
  const rings = [];
  for (const y of bands) {
    for (const s of [-1, 1]) put(into.steel, turned(bend(S.r, y + s * (BAND + LIP), LIP * 1.7, 1, 3, 4).map(([r, h]) => [r, y + s * (BAND + LIP) + (h - y - s * (BAND + LIP)) / 1.7]), { steps: WALL }), middle);
    const band = new THREE.Mesh(lens(lit, new THREE.CylinderGeometry(S.r - 0.006, S.r - 0.006, BAND * 2, WALL, 4, true), (x, h) => 1 - 0.55 * Math.abs(h / BAND) ** 2), lit);
    band.position.set(PX, y, PZ);
    zone.add(band);
    rings.push(band);
  }
  meshes(zone, into, mats, 'shaft');
  return { rings, lit };
}

///////////////
// Building it
///////////////

export function build({ zones }) {
  const mats = finishes();
  const zone = zones.lift;
  const own = { last: null, trip: null, ajar: 0 };
  pad(zone, mats, own);
  threads(zone, own);
  windows(zone);
  own.rings = shaft(zone, mats).lit;
  own.lamp = lamp(zone, LAYOUT.lamps.lift[0], LAMPS.white, { power: 4, distance: 7, lens: false });
  // UP where the post's buttons are at the deck, DOWN where they are at the top: each is in reach
  // only where the pad stands.
  hitBox(zone, 'sp-lift-up', 0.2, 0.3, 0.2, POST.x, POST.top - 0.1, POST.z);
  hitBox(zone, 'sp-lift-down', 0.2, 0.3, 0.2, POST.x, F + POST.top - 0.1, POST.z);
  runThreads(own);
  follow(own);
  return own;
}

// The lift's one lamp goes down with the pad, over the rider's head, and is back at the shaft's head
// when the pad is up: weaker there, where the white wall stands close round it.
function follow(own) {
  const y = own.pad.position.y;
  own.lamp.position.y = Math.min(HEAD, y + 2.6);
  own.lamp.intensity = 9 - 7.6 * clamp(y / (HEAD - 2.6));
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
  follow(own);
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
  follow(own);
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
