// The Halo's way aboard: the boarding ladder in its bay in the port flank, the sill step, the grab
// handles at the sill, and the hinges the canopy turns on, outside on the hull and inside in the
// room. canopy.js builds the canopy itself on those hinges.
//
// The ladder is the ship's own, as a fighter's is (the Hornet's, frames 25, 26): six flat slotted
// sections nested in a bay under the port sill. As the doors open, the bay door swings out and
// forward, the pack slides out of the flank already at its slant, and the sections run down one
// out of the next until the last stands on the deck, its rails standing on over the sill as
// handholds; the sill step slides out level with the sill; and the canopy lifts up and back on its
// hinge. The owner climbs, steps across onto the sill step, and in over the sill. Shutting runs it
// all the other way and the ladder is hidden in its bay.
//
// It is also the first part of the inside (stock.js rooms): the window that wraps the cockpit all
// round, so that whatever the room does not build (the open air over the sill, the hangar past the
// raised canopy, the sky in flight) shows what lies outside, as the eye would see it with the
// hull's own nose, ring and engines in it (interior.hullInView). From the ladder's head the
// doorway shows the tub sunk in the spine and the hangar beyond it, not a black box.
//
// What this file gives (halo.js puts the hull together from it and the other outside parts):
//   outside(g, m, parts)            the ladder, the bay, the step, the handles and the canopy's hinge
//   doors(ajar, parts, room)        every part of the way in, 0 shut to 1 open
//   entry(g, m, parts)              the cockpit's light in the doorway, built round the hull while boarding
//   AREAS, DOORWAYS                 none: the cockpit's one area is cockpit.js's
//   build({ zones })                the window round the cockpit, in the room
import { THREE, basic, glow } from '../../../storyboard/rig.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';
import { between, hinge } from '../stock.js';
import { PAL, surfaces, lit, rod, loft, clamp } from './kit.js';
import { AXIS, SILL, LADDER, SLANT, BAY, LANDING, BRIDGE, TIMING, CANOPY, THRESHOLD, section } from './plan.js';

const ENVELOPE = { at: [0, 7.0, 1.4], r: 12, detail: 2 };  // the window round the cockpit: 320 triangles
const LAP = 0.06;                                   // how far each section of the ladder overlaps the next when run out
const SINK = 0.018;                                 // how far each section sits behind the one above it, so they nest
const RAIL = { w: 0.055, t: 0.022 };                // a flat rail: across the band, and its thickness
const STEP = { t: 0.02 };                           // a flat tread plate between the rails: its thickness (its depth is the walked tread, LADDER.tread)
const EASE = 0.007;                                 // how far every edge of the way in is rounded over

let shared = null;
// What the way in is finished in, over the ship's own colours and made once: brushed metal rails,
// perforated treads, a ribbed rubber shoe, and the kit's yellow on the edges.
function finishes() {
  if (shared) return shared;
  const { gear, graphite, tyre, yellow } = surfaces();
  const as = (material, from, how) => wear(material.clone(), { ...from.userData.wearWith, ...how });
  shared = {
    rail: as(gear, gear, { set: 'metal', setScale: 0.3, setStrength: [1.6, 1.8, 1.4], mirror: 0.5 }),
    tread: as(graphite, graphite, { set: 'walkway', setScale: 0.5, setStrength: [0.35, 2.2, 1.2] }),
    shoe: as(tyre, graphite, { set: 'rubber', setScale: 0.4, setStrength: [1, 1.6, 1] }),
    edge: yellow,
  };
  return shared;
}

// A plate or a rail of the ladder: a bar `w` by `h` in section and `d` long, its four long edges
// rounded over with the light rolling round them. `ends` false leaves off the ends, for a bar
// that butts against others. It keeps its size as a box does.
function eased(w, h, d, ends = true) {
  const around = [];
  for (const [k, sx, sy] of [[0, 1, 1], [1, -1, 1], [2, -1, -1], [3, 1, -1]]) {
    for (const turn of [k, k + 1]) {
      const [nx, ny] = [Math.cos((turn * Math.PI) / 2), Math.sin((turn * Math.PI) / 2)];
      around.push({ at: [sx * (w / 2 - EASE) + nx * EASE, sy * (h / 2 - EASE) + ny * EASE], n: [nx, ny, 0] });
    }
  }
  const position = [];
  const normal = [];
  const put = (p, z, n) => {
    position.push(...p.at, z);
    normal.push(...n);
  };
  around.forEach((a, i) => {
    const b = around[(i + 1) % around.length];
    for (const [p, side] of [[a, -1], [b, -1], [b, 1], [a, -1], [b, 1], [a, 1]]) put(p, (side * d) / 2, p.n);
    if (!ends || i === 0 || i === around.length - 1) return;
    for (const p of [around[0], a, b]) put(p, d / 2, [0, 0, 1]);
    for (const p of [around[0], b, a]) put(p, -d / 2, [0, 0, -1]);
  });
  const geometry = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.parameters = { width: w, height: h, depth: d };
  return geometry;
}

// The flank's half-width at height y on the section at z: where the bay door lies.
function flankX(y, z) {
  const [, w, cy, up, down, n] = section(z);
  const h = y >= cy ? up : down;
  const s = Math.min(1, Math.abs(y - cy) / h);
  return w * (1 - s ** n) ** (1 / n);
}

// The slant the ladder's rails run on, in the x-y plane: from the top of its rails (over the sill)
// down to its foot on the deck. `u` points down the slant, `n` out from its face toward the climber.
function slant() {
  const head = new THREE.Vector2(...SLANT.head);
  const foot = new THREE.Vector2(...SLANT.foot);
  const u = foot.clone().sub(head).normalize();
  const top = head.clone().addScaledVector(u, -SLANT.over);
  const total = top.distanceTo(foot);
  const n = new THREE.Vector2(-u.y, u.x);
  if (n.x < 0) n.negate();
  const long = (total + (LADDER.sections - 1) * LAP) / LADDER.sections;
  return { u, n, top, total, long };
}

// The six sections, each a group whose origin is the top of its rails on the slant's line, its
// own y running down the slant. Each holds the step bars that land on the walkable treads once it
// is run out, so the bars are where the feet are.
function ladder(g, s) {
  const mats = finishes();
  const group = new THREE.Group();
  group.name = 'halo-ladder';
  g.add(group);
  const pack = new THREE.Group();                  // slides out of the flank along x
  group.add(pack);
  const { u, n, top, long } = s;
  const angle = Math.atan2(u.x, -u.y);              // turns a section's own down (-y) onto the slant
  const mid = (LADDER.z0 + LADDER.z1) / 2;
  const half = (LADDER.z1 - LADDER.z0) / 2;
  const sections = [];
  // The first section's rails stand over the sill as handholds, so their ends are rounded as well.
  const grip = roundedBox(RAIL.t, long, RAIL.w, EASE);
  const rail = eased(RAIL.t, RAIL.w, long).rotateX(Math.PI / 2);
  const plate = eased(LADDER.tread, STEP.t, 2 * half, false);   // the whole band the plan walks, edge to edge, its ends against the rails
  for (let k = 0; k < LADDER.sections; k += 1) {
    const section = new THREE.Group();
    section.rotation.z = angle;
    pack.add(section);
    const behind = -k * SINK;
    for (const z of [mid - half - RAIL.w / 2, mid + half + RAIL.w / 2]) {   // the rails stand just outside the walked band
      const r = new THREE.Mesh(k === 0 ? grip : rail, mats.rail);
      r.position.set(behind, -long / 2, z - mid);
      section.add(r);
    }
    section.userData.deployed = k * (long - LAP);   // its top's distance down the slant, run out
    sections.push(section);
  }
  // A tread plate at each riser, level, over the x span the plan walks that tread on (LADDER.foot
  // less i treads, going in), put on the outermost section that covers it once run out. The plate
  // is a child of its section, turned back level, so every walked point of the ladder has a drawn
  // tread under it.
  const sx = (y) => SLANT.foot[0] + ((SLANT.head[0] - SLANT.foot[0]) * y) / SLANT.head[1];
  for (let i = 1; i < LADDER.risers; i += 1) {
    const y = i * LADDER.rise;
    const along = (top.y - y) / u.y * -1;
    let k = LADDER.sections - 1;
    while (k > 0 && sections[k].userData.deployed > along - 0.05) k -= 1;
    const section = sections[k];
    const local = along - section.userData.deployed;
    const dx = LADDER.foot - (i + 0.5) * LADDER.tread - sx(y);
    const dy = -STEP.t / 2;
    const slot = new THREE.Mesh(plate, mats.tread);
    slot.rotation.z = -angle;
    slot.position.set(dx * Math.cos(angle) + dy * Math.sin(angle), -local - dx * Math.sin(angle) + dy * Math.cos(angle), 0);
    section.add(slot);
  }
  // A rubber shoe at the foot of the last section.
  const last = sections[LADDER.sections - 1];
  const shoe = new THREE.Mesh(eased(0.08, 0.05, 2 * half + 2 * RAIL.w), mats.shoe);
  shoe.position.set(-(LADDER.sections - 1) * SINK, -long + 0.02, 0);
  last.add(shoe);
  for (const section of sections) section.position.z = mid;
  return { group, pack, sections, top, n };
}

export function outside(g, m, parts) {
  const mats = finishes();
  // The canopy's hinge and the bay door are the model's own nodes (model.js).
  const canopy = parts.canopy;
  const pivot = parts.bay;

  // ---- the ladder ----
  const s = slant();
  const built = ladder(g, s);
  built.group.visible = false;

  // ---- the sill step: a tread plate that slides out level with the sill over the ladder's head ----
  const step = new THREE.Group();
  g.add(step);
  // The plate runs in under its yellow edge, which stands a millimetre proud of it all round.
  const plate = new THREE.Mesh(roundedBox(LANDING.x1 - 0.015 - LANDING.x0, 0.04, LADDER.z1 - LADDER.z0 + 0.04, EASE), mats.tread);
  plate.position.set((LANDING.x0 + LANDING.x1 - 0.015) / 2, SILL - 0.02, (LADDER.z0 + LADDER.z1) / 2);
  step.add(plate);
  const nose = new THREE.Mesh(eased(0.03, 0.042, LADDER.z1 - LADDER.z0 + 0.042), mats.edge);
  nose.position.set(LANDING.x1 - 0.015, SILL - 0.02, (LADDER.z0 + LADDER.z1) / 2);
  step.add(nose);
  step.userData.out = 0;
  step.visible = false;

  // ---- the tongue: a plate that runs out from under the sill step across the left console, level with the sill, to the seat's edge ----
  const tongue = new THREE.Group();
  const slab = new THREE.Mesh(eased(BRIDGE.x1 - BRIDGE.x0, 0.02, BRIDGE.z1 - BRIDGE.z0), mats.tread);
  slab.position.set((BRIDGE.x0 + BRIDGE.x1) / 2, SILL - 0.01, (BRIDGE.z0 + BRIDGE.z1) / 2);
  const lip = new THREE.Mesh(eased(0.03, 0.022, BRIDGE.z1 - BRIDGE.z0), mats.edge);
  lip.position.set(BRIDGE.x0 + 0.015, SILL - 0.01, (BRIDGE.z0 + BRIDGE.z1) / 2);
  tongue.add(slab, lip);
  tongue.visible = false;
  g.add(tongue);

  const own = {
    canopy,
    bay: pivot,
    ladder: built.group,
    pack: built.pack,
    sections: built.sections,
    slant: s,
    step,
    tongue,
  };
  doors(0, own);
  return own;
}

// The ladder's foot, where it stands now, in the hull's coordinates: for the tests.
export function ladderFoot(parts) {
  const s = parts.slant;
  const last = parts.sections[parts.sections.length - 1];
  const along = last.userData.along ?? 0;
  const at = s.top.clone().addScaledVector(s.u, along + s.long);
  return { x: at.x + parts.pack.position.x, y: at.y };
}

// Every part of the way in, ajar 0 shut to 1 open; the room's canopy turns with the hull's.
export function doors(ajar, parts, room) {
  if (!parts?.canopy) return;
  const open = between(ajar, ...TIMING.canopy);
  parts.canopy.rotation.x = -CANOPY.open * open;
  if (room?.canopy?.hinge) room.canopy.hinge.rotation.x = parts.canopy.rotation.x;
  // The bay door swings out and forward; it is shut whenever the ladder is stowed.
  parts.bay.rotation.y = -1.9 * between(ajar, ...TIMING.bay);
  // The pack slides out of the flank at its slant.
  const s = parts.slant;
  const out = between(ajar, ...TIMING.slide);
  parts.pack.position.x = -SLANT.slide * (1 - out);
  parts.ladder.visible = ajar > TIMING.bay[0] + 0.02;
  // The sections run down one out of the next, the second first: each in its share of the run.
  const [r0, r1] = TIMING.run;
  const share = (r1 - r0) / (LADDER.sections - 1);
  let along = 0;
  parts.sections.forEach((section, k) => {
    if (k > 0) along += (s.long - LAP) * between(ajar, r0 + (k - 1) * share, r0 + k * share);
    section.userData.along = along;
    const at = s.top.clone().addScaledVector(s.u, along);
    section.position.x = at.x;
    section.position.y = at.y;
  });
  // The sill step slides out from under the sill.
  const step = between(ajar, ...TIMING.step);
  parts.step.position.x = -(LANDING.x1 - LANDING.x0 + 0.1) * (1 - step);
  parts.step.visible = step > 0.01;
  // The tongue runs out from under the step once the canopy has begun to lift, in time for the walk.
  const run = between(ajar, ...TIMING.tongue);
  parts.tongue.position.x = (LANDING.x1 - BRIDGE.x1) * (1 - run);
  parts.tongue.visible = run > 0.01;
}

// What is built round the hull outside while boarding: the cockpit's light in the doorway, a soft
// warm glow over the sill that comes up as the canopy lifts. Kept on the hull's parts, so each
// ship keeps its own.
export function entry(g, m, parts) {
  const spill = glow(g, PAL.lamp, 1.4, 0.2, SILL + 0.35, THRESHOLD.ship[2], 0);
  spill.visible = false;
  if (parts) parts.entry = spill;
  return {};
}

// The doorway's light, with the canopy.
export function shine(ajar, parts) {
  if (!parts?.entry) return;
  const k = clamp(between(ajar, TIMING.canopy[0], TIMING.canopy[1]));
  parts.entry.material.opacity = 0.35 * k;
  parts.entry.visible = k > 0.01;
}

export const AREAS = [];
export const DOORWAYS = [];

// The window round the cockpit: a ball of glass well outside everything, whose every pixel shows
// what lies outside there (world/outside.js).
export function build({ zones }) {
  const envelope = new THREE.Mesh(new THREE.IcosahedronGeometry(ENVELOPE.r, ENVELOPE.detail), basic('#000000'));
  envelope.position.set(...ENVELOPE.at);
  envelope.name = 'halo-envelope';
  envelope.userData.outside = 'window';
  zones.cockpit.add(envelope);
  return { envelope };
}
