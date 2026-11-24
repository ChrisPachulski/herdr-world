// What the TIE/ln stands in and is boarded from on its berth, all of it ground equipment that stays
// behind when the ship flies: the two cradles its wings stand in, and the Imperial boarding gantry
// on the starboard quarter. No frame shows a TIE/ln landed or boarded; the gantry and the top hatch
// are the direction already built, dressed as the films' Imperial structure (31; the Andor hangar,
// 32, for mood only): solid panelled sides, white light strips, dark grey plate, no scaffold.
//
// The cradles: a low steel rail under each wing's flat bottom edge, the wing's rim resting in it.
// The gantry: a stair up its side with solid stringers and a light strip along each, a platform
// level with the hatch on a solid panelled tower, the fixed boarding tube (the housing) on the
// platform with its door at the after end, carried forward on a panelled column, and the arm that
// telescopes out of the housing over the ball, its rounded head (the cupola) over the hatch, and
// lowers a seal onto the hatch rim. doors(ajar) runs the arm out, slides the door down and swings
// the hull's hatch lid open to rest against the cupola's front wall.
import { THREE, std, basic, box, glow, place, canvasTex } from '../../../storyboard/rig.js';
import { between, ground } from '../stock.js';
import { PAL, batch, imperialPanel, lightBars } from './kit.js';
import {
  WX, HATCH, DECK, STAIR, STRINGER, PLATFORM, HOUSING, ARM, DOOR, TIMING, PIERS, BRACES, CRADLE,
} from './plan.js';

// The cradles the wings stand in: a rail with a dark pad along its top, flared feet at its ends and
// middle, and a yellow edge along each side at the deck.
function cradles(kit, steel, pad, warn) {
  const { high, wide, long } = CRADLE;
  for (const side of [-1, 1]) {
    const x = side * WX;
    kit.add(new THREE.BoxGeometry(wide, high - 0.025, long), steel, x, (high - 0.025) / 2, 0);
    kit.add(new THREE.BoxGeometry(wide * 0.6, 0.025, long - 0.1), pad, x, high - 0.0125, 0);
    for (const z of [-long / 2 + 0.2, 0, long / 2 - 0.2]) kit.add(new THREE.BoxGeometry(wide + 0.3, 0.04, 0.3), steel, x, 0.02, z);
    for (const edge of [-1, 1]) kit.add(new THREE.BoxGeometry(0.02, 0.03, long), warn, x + edge * (wide / 2 + 0.01), 0.015, 0);
  }
}

// A flat panel of a shape in the stair's plane (x along it, y up), `thick` across z, at z.
function panel(shape, thick, z) {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
  geometry.translate(0, 0, z - thick / 2);
  return geometry;
}

// The gantry, the boarding tube and the cradles: all of it stays on the berth. Returns the parts
// the way in moves: the arm, its seal and the door.
export function gantry(g) {
  const stand = ground(g);
  const kit = batch();
  const steel = std('#3A4047', { rough: 0.65, metal: 0.3 });
  const deck = std('#30353B', { rough: 0.75, metal: 0.3 });
  const tube = std('#565E68', { rough: 0.6, metal: 0.2 });
  const pad = std('#15181B', { rough: 0.9 });
  const warn = std(PAL.warning, { rough: 0.6 });
  const strip = basic('#F2F0F4', { fog: false });
  const lamp = basic(PAL.red, { fog: false });
  const slit = basic('#0B1118');
  const plated = std('#FFFFFF', { rough: 0.7, metal: 0.2 });
  plated.map = canvasTex(256, 512, (pen, w, h) => imperialPanel(pen, w, h, 11));
  plated.map.wrapS = THREE.RepeatWrapping;
  plated.map.wrapT = THREE.RepeatWrapping;
  const bars = basic('#FFFFFF', { fog: false });
  bars.map = canvasTex(64, 256, (pen, w, h) => lightBars(pen, w, h, 3, 3));

  cradles(kit, steel, pad, warn);

  // The stair: treads between two solid stringers that run from the deck up to the platform and
  // hang STAIR.skirt under the treads, a white light strip along each stringer's top, a handrail
  // over each on three posts, and newels at the foot.
  const mid = (STAIR.z0 + STAIR.z1) / 2;
  const wide = STAIR.z1 - STAIR.z0;
  for (let i = 1; i < STAIR.risers; i += 1) {
    kit.add(new THREE.BoxGeometry(STAIR.tread, 0.05, wide), deck, STAIR.foot + (i + 0.5) * STAIR.tread, i * STAIR.rise - 0.025, mid);
  }
  const slope = DECK / (STAIR.head - STAIR.foot);
  const stringer = new THREE.Shape();
  const x0 = STAIR.foot + STRINGER;                            // the stringers start above the first treads, so the feet never meet a low stub
  stringer.moveTo(x0, slope * STRINGER - STAIR.skirt);
  stringer.lineTo(x0, slope * STRINGER + 0.12);
  stringer.lineTo(STAIR.head, DECK + 0.12);
  stringer.lineTo(STAIR.head, DECK - STAIR.skirt);
  stringer.closePath();
  for (const z of [STAIR.z0 - 0.04, STAIR.z1 + 0.04]) {
    kit.add(panel(stringer, 0.07, z), steel);
    const out = z < mid ? -1 : 1;
    kit.bar([x0 + 0.05, slope * STRINGER + 0.06, z + out * 0.04], [STAIR.head, DECK + 0.06, z + out * 0.04], 0.012, 0.04, strip);
    kit.bar([STAIR.foot, 1.0, z], [STAIR.head, DECK + 1.0, z], 0.05, 0.05, steel, 0.05);
    for (const k of [0, 0.5, 1]) {
      const x = STAIR.foot + k * (STAIR.head - STAIR.foot);
      kit.add(new THREE.BoxGeometry(0.05, 0.9, 0.05), steel, x, k * DECK + 0.55, z);
    }
  }

  // The platform at the head, on its two piers: the deck plate with a warning edge at the housing's
  // door, the piers' panelled sides with a column of light bars on the outboard one's face and on
  // each one's after end, solid parapets round its open sides, and a red lamp on each after corner.
  const px = PLATFORM.x;
  const pz = (PLATFORM.z0 + PLATFORM.z1) / 2;
  const pd = PLATFORM.z1 - PLATFORM.z0;
  kit.add(new THREE.BoxGeometry(px * 2, 0.14, pd), deck, 0, DECK - 0.07, pz);
  kit.add(new THREE.BoxGeometry(px * 2, 0.02, 0.1), warn, 0, DECK + 0.005, PLATFORM.z1 - 0.06);
  const tall = DECK - 0.14;
  for (const { at: [x, z], half: [hx, hz] } of PIERS) {
    const pier = new THREE.BoxGeometry(hx * 2, tall, hz * 2);
    const uv = pier.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i) * 2.5);
    kit.add(pier, plated, x, tall / 2, z);
    kit.add(new THREE.PlaneGeometry(0.14, 2.4).rotateY(Math.PI), bars, x, 2.1, z - hz - 0.006);
    if (x < 0) kit.add(new THREE.PlaneGeometry(0.3, 2.4).rotateY(-Math.PI / 2), bars, x - hx - 0.006, 2.1, z);
  }
  // The parapets: the after edge, the outboard (port) edge, and the starboard edge either side of
  // the stair's head; each a panel a metre high with a steel cap.
  const parapets = [
    [[-px, PLATFORM.z0], [px, PLATFORM.z0]],
    [[px, PLATFORM.z0], [px, PLATFORM.z1]],
    [[-px, PLATFORM.z0], [-px, STAIR.z0 - 0.08]],
    [[-px, STAIR.z1 + 0.08], [-px, PLATFORM.z1]],
  ];
  for (const [[ax, az], [bx, bz]] of parapets) {
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 0.05) continue;
    kit.bar([ax, DECK + 0.5, az], [bx, DECK + 0.5, bz], 0.05, 1.0, tube, 0.05);
    kit.bar([ax, DECK + 1.02, az], [bx, DECK + 1.02, bz], 0.09, 0.05, steel, 0.09);
  }
  for (const [x, z] of [[-px, PLATFORM.z0], [px, PLATFORM.z0]]) {
    kit.add(new THREE.BoxGeometry(0.1, 0.07, 0.1), lamp, x, DECK + 1.08, z);
    glow(stand, PAL.red, 0.4, x, DECK + 1.1, z, 0.6);
  }
  // The braces from the piers' forward ends up under the housing's forward run.
  const floor = DECK - (HOUSING.outer[1] - HOUSING.inner[1]) / 2;
  for (const side of [-1, 1]) kit.bar([side * BRACES.x, BRACES.foot[0], BRACES.foot[1]], [side * BRACES.x, floor - 0.02, BRACES.head], 0.1, 0.14, steel, 0.1);
  // The sill box under the platform's forward edge, which the door slides down into.
  kit.add(new THREE.BoxGeometry(1.3, 2.2, 0.22), steel, 0, DECK - 1.18, DOOR.z + DOOR.slot / 2);

  // The housing: a fixed tube from the door forward, open at its forward end for the arm, with a
  // white light strip along each side under its roofline.
  const [ow, oh] = HOUSING.outer;
  const [iw, ih] = HOUSING.inner;
  const hz = (HOUSING.z0 + HOUSING.z1) / 2;
  const hl = HOUSING.z1 - HOUSING.z0;
  const roof = DECK + ih;
  kit.add(new THREE.BoxGeometry(ow, DECK - floor, hl - DOOR.slot), tube, 0, (DECK + floor) / 2, hz + DOOR.slot / 2);
  kit.add(new THREE.BoxGeometry(ow, floor + oh - roof, hl), tube, 0, (roof + floor + oh) / 2, hz);
  for (const side of [-1, 1]) {
    kit.add(new THREE.BoxGeometry((ow - iw) / 2, ih, hl), tube, (side * (ow + iw)) / 4, DECK + ih / 2, hz);
    kit.add(new THREE.BoxGeometry((iw - DOOR.wide) / 2 + 0.01, ih, 0.1), tube, (side * (iw + DOOR.wide)) / 4, DECK + ih / 2, HOUSING.z0 + DOOR.slot / 2);
    kit.add(new THREE.BoxGeometry(0.012, 0.05, hl - 0.2), strip, side * (ow / 2 + 0.006), roof - 0.25, hz);
    kit.add(new THREE.BoxGeometry(0.04, 0.12, hl), warn, side * (ow / 2 + 0.01), DECK + 0.04, hz);
  }
  kit.add(new THREE.BoxGeometry(iw, ih - DOOR.high, 0.1), tube, 0, DECK + (ih + DOOR.high) / 2, HOUSING.z0 + DOOR.slot / 2);
  // Three frame bands round the outside, each a top, a bottom and two sides.
  for (let k = 0; k < 3; k += 1) {
    const z = HOUSING.z0 + 0.3 + k * 0.95;
    for (const y of [floor - 0.02, floor + oh + 0.02]) kit.add(new THREE.BoxGeometry(ow + 0.08, 0.04, 0.08), steel, 0, y, z);
    for (const side of [-1, 1]) kit.add(new THREE.BoxGeometry(0.04, oh + 0.08, 0.08), steel, side * (ow / 2 + 0.02), floor + oh / 2, z);
  }
  kit.done(stand);

  // The door: a leaf in the slot at the housing's after end; it slides down into the sill box.
  const door = new THREE.Group();
  stand.add(door);
  box(door, DOOR.wide, DOOR.high, 0.06, steel, 0, DECK + DOOR.high / 2, DOOR.z + DOOR.slot / 2, false);
  for (const y of [0.5, 1.0, 1.55]) box(door, DOOR.wide - 0.1, 0.04, 0.02, deck, 0, DECK + y, DOOR.z + DOOR.slot / 2 - 0.04, false);
  box(door, DOOR.wide, 0.08, 0.02, warn, 0, DECK + DOOR.high - 0.06, DOOR.z + DOOR.slot / 2 - 0.04, false);

  // The arm: a lighter tube nested in the housing, run out over the ball. Its floor has a hole over
  // the hatch, a slit viewport runs along each side in a heavy frame, and its head over the hatch
  // is the cupola: the roof rounds down into a closed front with a round port in it and a lamp
  // over it, all inside the tube's own section, so that it still slides into the housing. The
  // seal ring under the hole lowers onto the hatch rim.
  const arm = new THREE.Group();
  stand.add(arm);
  const armKit = batch();
  const [aw, ah] = ARM.outer;
  const [a0, a1] = ARM.out;
  const base = DECK - 0.06;
  const top = base + ah;
  const head = 0.46;                                // the cupola's radius, where the roof rounds into the front
  armKit.add(new THREE.BoxGeometry(aw, 0.06, -0.5 - a0), tube, 0, base + 0.03, (a0 - 0.5) / 2);
  armKit.add(new THREE.BoxGeometry(aw, 0.06, a1 - 0.5), tube, 0, base + 0.03, (a1 + 0.5) / 2);
  const profile = new THREE.Shape();
  profile.moveTo(a0, base);
  profile.lineTo(a1, base);
  profile.lineTo(a1, top - head);
  profile.absarc(a1 - head, top - head, head, 0, Math.PI / 2, false);
  profile.lineTo(a0, top);
  profile.closePath();
  const flank = new THREE.ExtrudeGeometry(profile, { depth: 0.04, bevelEnabled: false, curveSegments: 8 });
  flank.rotateY(-Math.PI / 2);
  const sz = (ARM.slit.z0 + ARM.slit.z1) / 2;
  const sl = ARM.slit.z1 - ARM.slit.z0;
  for (const side of [-1, 1]) {
    armKit.add(new THREE.BoxGeometry(aw / 2 - 0.5, 0.06, 1.0), tube, side * (aw / 4 + 0.25), base + 0.03, 0);
    armKit.add(flank.clone(), tube, side * (aw / 2) + (side < 0 ? 0.04 : 0), 0, 0);
    armKit.add(new THREE.BoxGeometry(0.06, ARM.slit.high + 0.1, sl + 0.1), steel, side * (aw / 2 + 0.005), ARM.slit.y, sz);
    armKit.add(new THREE.BoxGeometry(0.08, 0.03, sl + 0.16), steel, side * (aw / 2 + 0.01), ARM.slit.y + ARM.slit.high / 2 + 0.07, sz);
    armKit.add(new THREE.PlaneGeometry(sl, ARM.slit.high).rotateY((side * Math.PI) / 2), slit, side * (aw / 2 + 0.04), ARM.slit.y, sz);
    for (const z of [a0 + 0.3, (a0 + a1) / 2 - 0.2, a1 - head - 0.06]) armKit.add(new THREE.BoxGeometry(0.03, ah, 0.08), steel, side * (aw / 2 + 0.01), base + ah / 2, z);
  }
  flank.dispose();
  armKit.add(new THREE.BoxGeometry(aw, 0.04, a1 - head - a0), tube, 0, top - 0.02, (a0 + a1 - head) / 2);
  armKit.add(new THREE.CylinderGeometry(head, head, aw, 10, 1, true, 0, Math.PI / 2).rotateZ(Math.PI / 2), tube, 0, top - head, a1 - head);
  armKit.add(new THREE.BoxGeometry(aw, ah - head, 0.04), tube, 0, base + (ah - head) / 2, a1 - 0.02);
  for (const side of [-1, 1]) armKit.add(new THREE.CylinderGeometry(head + 0.02, head + 0.02, 0.05, 10, 1, true, 0, Math.PI / 2).rotateZ(Math.PI / 2), steel, side * (aw / 2 - 0.02), top - head, a1 - head);
  armKit.add(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 16).rotateX(Math.PI / 2), steel, 0, base + 1.2, a1 + 0.01);
  armKit.add(new THREE.CircleGeometry(0.15, 16), slit, 0, base + 1.2, a1 + 0.035);
  armKit.add(new THREE.BoxGeometry(aw * 0.5, 0.03, 0.03), lamp, 0, top - head * 0.3, a1 - head * 0.3 + 0.01, 0, -Math.PI / 4);
  armKit.done(arm);
  const seal = new THREE.Group();
  arm.add(seal);
  place(seal, new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 24, 1, true), steel), 0, base - 0.03, 0, false);
  place(seal, new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 24).rotateX(Math.PI / 2), steel), 0, base - 0.08, 0, false);
  return { arm, seal, door };
}

// How far one part of the way in has moved, at ajar, by its span of TIMING.
const span = (ajar, [start, end]) => between(ajar, start, end);

// How far the hull's hatch lid swings open: HATCH.open, or as far short of it as keeps the lid out
// of the cupola's front wall, against which it then rests. The lid's furthest corners from its
// hinge, as [up, along] in the lid's own frame: its outer face's far edge and the top of its dome.
// Fitted once, by narrowing the turn until every corner is inside the wall.
function lean() {
  const corners = [
    [0.08, -HATCH.hinge - HATCH.lid],               // the far edge of the lid's outer face
    [0.14, -HATCH.hinge - 0.30],                    // the dome's top, over its far half
  ];
  const room = ARM.out[1] - 0.05 - HATCH.hinge;     // from the hinge to the front wall's inside face, less a hair
  const reach = (turn) => Math.max(...corners.map(([up, along]) => up * Math.sin(turn) + along * Math.cos(turn)));
  let turn = HATCH.open;
  while (turn > Math.PI / 2 && reach(turn) > room) turn -= 0.005;
  return turn;
}
export const LEAN = lean();

// The way in, as the doors open (ajar 0 shut to 1 open) or shut: the arm runs out of the housing
// over the ball, its seal lowers onto the hatch rim, the door slides down into the sill box, and
// the hull's hatch lid swings up and forward to stand open inside the arm.
export function doors(ajar, parts) {
  if (parts.arm) parts.arm.position.z = -ARM.back * (1 - span(ajar, TIMING.arm));
  if (parts.seal) parts.seal.position.y = -0.08 * span(ajar, TIMING.seal);
  if (parts.door) parts.door.position.y = DOOR.travel * span(ajar, TIMING.door);
  if (parts.lid) parts.lid.rotation.x = LEAN * span(ajar, TIMING.lid);
}
