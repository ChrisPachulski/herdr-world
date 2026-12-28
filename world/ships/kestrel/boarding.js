// The way aboard the Kestrel, as its header has it: the owner walks up on the +x side (the pilot's
// left), the ladder swings down out of its bay under the +x wing's leading edge and its lower
// section slides out to the deck, the canopy swings over on its hinge along the far (-x) rail; they
// climb the ladder onto the walkway on the wing root, up two kick steps that fold out of the body
// side to the sill landing on the coaming, through the open side of the canopy (the doorway) onto
// the sill, and over the rail down into the left-hand seat.
//
// Outside (the hull's own, in the hull group; frames 21, 22, 23):
//   outside(g, m, parts)   the ladder (yellow rails, six flat black rungs, rubber feet, a sliding
//                          lower section), its bay and the bay's door, the walkway's non-slip strip
//                          and outline on the wing root, the two kick steps on their hinges, the
//                          grab handle that pops up from the wing at the ladder's head, and the
//                          fixed grab handle on the canopy rail by the sill
//   ladder(parts, k)       sets all of it, k 0 stowed to 1 down (kit.js ladderOut by default)
//
// The inside (stock.js rooms piece): the sill area, the two climbs over the rail and their grab
// handles; and, from outside, the cockpit's light spilling over the sill as the canopy opens.
import { THREE, std, glow } from '../../../storyboard/rig.js';
import { wear } from '../../../storyboard/shipkit.js';
import { hinge } from '../stock.js';
import { PAL, batch, ladderOut, opened, smooth, clamp } from './kit.js';
import { LADDER, WALKWAY, KICK, GRAB, RAIL, SILL_AREA, LANDING, wingTop, wingBottom, leAt } from './plan.js';

export const AREAS = [SILL_AREA];
export const DOORWAYS = [];

// When each part of the ladder moves as k runs 0 to 1: the bay door drops, the ladder swings down
// and forward, its lower section slides out to the deck; the kick steps and the wing's grab handle
// come out with the last of it.
export const TIMING = { bay: [0, 0.25], swing: [0.18, 0.7], slide: [0.68, 1], steps: [0.5, 0.95] };
const BAY_OPEN = 1.75;                              // the bay door's swing, radians
// The rungs' distance from the hinge along the ladder, top rung first: each on the line from the
// hinge to the feet at the height of its riser of the walk up (plan.js ladderY), 0.25 m apart.
const RUNGS = Array.from({ length: LADDER.rungs }, (_, i) => ((LADDER.hinge[1] - (LADDER.rungs - i) * LADDER.rise) / LADDER.hinge[1]) * LADDER.long);
const SLIDE = LADDER.long - LADDER.sections[0];     // how far the lower section slides out: 0.83
// The stays: how far down the upper section they leave the rails, and where they meet the wing's
// underside, [down, along z] from the hinge (aft is -z), with the ladder down.
const STAY = { at: 0.62, wing: [-0.12, -0.42] };
const span = (k, [a, b]) => smooth(clamp((k - a) / (b - a)));

// The photographed grain each part wears over its own colour: moulded enamel on the yellow rails and
// grips, brushed metal on the lugs and posts, moulded rubber on the black sleeves and feet, non-slip
// coating on what is trodden on. Out on the wing the hangar's lamps are the only light (OPEN_AIR).
const GRAIN = {
  enamel: { set: 'plastic', setScale: 0.4, setStrength: [1.5, 3, 2], grime: 0.3 },
  metal: { set: 'metal', setScale: 0.25, setStrength: [1.6, 2, 1.5], grime: 0.2 },
  rubber: { set: 'plastic', setScale: 0.25, setStrength: [1, 3.5, 1.5], grime: 0.2 },
  grit: { set: 'grit', setScale: 0.5, setStrength: [0.8, 1.6, 1], grime: 0.3 },
};
const OPEN_AIR = { fill: 0, ahead: 0 };
const worn = (material, grain, how = {}) => wear(material, { ship: 'kestrel', chips: 0, relief: 0.15, spread: 0.1, ...grain, ...how });

// A grab handle lying along z about the middle of its bar: a round bar `long` with domed ends, on
// two posts `apart` from the middle that go `down` to a square flange each.
function grabBar(kit, { long, r, apart, down, bar, post, foot }, x = 0, y = 0, z = 0) {
  kit.add(new THREE.CapsuleGeometry(r, long - 2 * r, 4, 14).rotateX(Math.PI / 2), bar, x, y, z);
  for (const dz of [-apart, apart]) {
    kit.add(new THREE.CylinderGeometry(r * 0.7, r * 0.7, down, 12), post, x, y - down / 2, z + dz);
    kit.add(new THREE.BoxGeometry(3.2 * r, 0.012, 3.2 * r), foot, x, y - down + 0.006, z + dz);
  }
}

///////////////
// Outside
///////////////

// With `made` (the Blender hull, hullglb.js) the ladder, its bay door, the kick steps and the wing's
// grab handle are the model's nodes on their pivots, and only the walkway and the rail's grab
// handle are built here.
export function outside(g, m, made = null) {
  const rail = worn(std(PAL.ladder, { rough: 0.5, metal: 0.2 }), GRAIN.enamel, OPEN_AIR);
  const tread = worn(std('#1C1E21', { rough: 0.95 }), GRAIN.grit, OPEN_AIR);
  const steel = worn(std(PAL.metal, { rough: 0.4, metal: 0.6 }), GRAIN.metal, OPEN_AIR);
  const bayLining = std('#1A1D21', { rough: 0.9 });
  const grit = worn(std('#4A4F55', { rough: 1 }), GRAIN.grit, OPEN_AIR);
  const line = std('#14171A', { rough: 0.8 });
  const [hx, hy, hz] = LADDER.hinge;
  const w = LADDER.half;

  // The ladder: built down its own -z from the hinge, turned down about x. The upper section's
  // rails and four rungs; the lower section, which slides along the upper, with the last two rungs,
  // the feet and their rubber pads.
  const swing = hinge(g, hx, hy, hz);
  swing.name = 'kestrel-ladder';
  const upper = batch();
  const [up, low] = LADDER.sections;
  for (const x of [-w, w]) {
    upper.add(new THREE.BoxGeometry(0.035, 0.05, up), rail, x, 0, -up / 2);
    upper.add(new THREE.BoxGeometry(0.06, 0.07, 0.06), steel, x, 0, -0.02);           // the hinge lug
  }
  const level = (s) => upper.add(new THREE.BoxGeometry(2 * w, 0.025, 0.09), tread, 0, 0, -s, 0, -LADDER.down);
  for (const s of RUNGS.filter((s) => s <= up - 0.03)) level(s);
  upper.done(swing, false);
  const lower = new THREE.Group();
  lower.name = 'kestrel-ladder-lower';
  swing.add(lower);
  const slide = batch();
  for (const x of [-w + 0.035, w - 0.035]) {
    slide.add(new THREE.BoxGeometry(0.03, 0.04, low), rail, x, -0.03, -low / 2);
    slide.add(new THREE.BoxGeometry(0.06, 0.05, 0.12), tread, x, -0.05, -low + 0.05, 0, -LADDER.down);
  }
  for (const s of RUNGS.filter((s) => s > up - 0.03)) slide.add(new THREE.BoxGeometry(2 * w - 0.07, 0.025, 0.09), tread, 0, -0.03, -(s - SLIDE), 0, -LADDER.down);
  slide.done(lower, false);

  // The two stays that hold the ladder off the wing (frames 22, 23): from each rail of the upper
  // section back to the wing's underside aft of the hinge. Each runs along its own -z from the
  // rail, so it can draw out of the rail as the lower section slides down and is gone while the
  // ladder is stowed in its bay.
  const downTurn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), LADDER.down).invert();
  const stays = [-w, w].map((x) => {
    const from = new THREE.Vector3(x, 0, -STAY.at);
    const to = new THREE.Vector3(x, STAY.wing[0], STAY.wing[1]).applyQuaternion(downTurn);
    const way = to.clone().sub(from);
    const stay = new THREE.Group();
    stay.name = 'kestrel-ladder-stay';
    stay.position.copy(from);
    stay.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), way.clone().normalize());
    const rod = batch();
    rod.add(new THREE.BoxGeometry(0.022, 0.022, way.length()), steel, 0, 0, -way.length() / 2);
    rod.add(new THREE.BoxGeometry(0.05, 0.05, 0.03), tread, 0, 0, -way.length());
    rod.done(stay, false);
    swing.add(stay);
    return stay;
  });

  // The bay under the wing's leading edge, lined dark, and its door hinged along the outboard edge.
  const bz = (LADDER.bay[0] + LADDER.bay[1]) / 2;
  const blong = LADDER.bay[1] - LADDER.bay[0];
  const kit = batch();
  kit.add(new THREE.BoxGeometry(2 * w + 0.08, 0.012, blong), bayLining, hx, wingBottom(hx) - 0.004, bz);
  const bay = hinge(g, hx + w + 0.04, wingBottom(hx + w + 0.04) - 0.01, bz);
  bay.name = 'kestrel-ladder-bay';
  const door = new THREE.Mesh(new THREE.BoxGeometry(2 * w + 0.08, 0.015, blong), m.hull);
  door.position.set(-(w + 0.04), 0, 0);
  bay.add(door);

  // The walkway: a dark non-slip strip on the wing root from the ladder's head inboard, outlined in
  // black, laid on the wing's top in its dihedral.
  const slope = Math.atan(wingTop(2) - wingTop(1));
  const [x0, x1] = WALKWAY.x;
  const [z0, z1] = [WALKWAY.z[0] + 0.05, Math.min(WALKWAY.z[1], leAt(x1)) - 0.08];
  const xm = (x0 + x1) / 2;
  const across = (x1 - x0) / Math.cos(slope);
  kit.add(new THREE.BoxGeometry(across - 0.1, 0.006, z1 - z0 - 0.1), grit, xm, wingTop(xm) + 0.004, (z0 + z1) / 2, 0, 0, slope);
  for (const z of [z0, z1]) kit.add(new THREE.BoxGeometry(across, 0.008, 0.04), line, xm, wingTop(xm) + 0.005, z, 0, 0, slope);
  for (const x of [x0, x1]) kit.add(new THREE.BoxGeometry(0.04, 0.008, z1 - z0), line, x, wingTop(x) + 0.005, (z0 + z1) / 2, 0, 0, slope);

  // The fixed grab handle on the canopy rail by the sill: one bent round tube on two flanges, drawn
  // close over the thin faceted one the model's body has there.
  const [gx, gy, gz] = GRAB.rail;
  const bend = [[-0.14, -0.09], [-0.125, -0.045], [-0.11, 0], [-0.055, 0.004], [0, 0.005], [0.055, 0.004], [0.11, 0], [0.125, -0.045], [0.14, -0.09]];
  const tube = new THREE.CatmullRomCurve3(bend.map(([z, y]) => new THREE.Vector3(gx, gy + y, gz + z)), false, 'centripetal');
  kit.add(new THREE.TubeGeometry(tube, 28, 0.017, 14), rail);
  for (const dz of [-0.137, 0.137]) kit.add(new THREE.BoxGeometry(0.052, 0.012, 0.052), steel, gx, gy - 0.074, gz + dz);
  kit.done(g, false);

  // The kick steps, each a plate on a hinge along the body side, folded up flush against it.
  const kicks = KICK.map((step, i) => {
    const turn = hinge(g, step.x[0], step.y, (step.z[0] + step.z[1]) / 2);
    turn.name = `kestrel-kick-${i}`;
    const deep = step.x[1] - step.x[0];
    const plate = batch();
    plate.add(new THREE.BoxGeometry(deep, 0.025, step.z[1] - step.z[0] - 0.04), rail, deep / 2, -0.0125, 0);
    plate.add(new THREE.BoxGeometry(deep - 0.04, 0.004, step.z[1] - step.z[0] - 0.1), tread, deep / 2, 0.002, 0);
    plate.done(turn, false);
    return turn;
  });

  // The grab handle that rises from the wing's top at the ladder's head.
  const handle = new THREE.Group();
  handle.name = 'kestrel-wing-grip';
  handle.position.set(...GRAB.wing);
  g.add(handle);
  const hk = batch();
  for (const dz of [-0.12, 0.12]) hk.add(new THREE.BoxGeometry(0.03, 0.5, 0.03), rail, 0, -0.25, dz);
  hk.add(new THREE.BoxGeometry(0.03, 0.03, 0.27), rail, 0, -0.01, 0);
  hk.done(handle, false);

  let parts = { ladder: swing, lower, bay, kicks, handle, stays };
  if (made) {
    for (const built of [swing, bay, ...kicks, handle]) g.remove(built);
    const { nodes } = made;
    parts = { ladder: nodes.ladder, lower: nodes.ladder_lower, bay: nodes.ladder_bay, kicks: [nodes.kick_0, nodes.kick_1], handle: nodes.grip, stays: [] };
  }
  ladder(parts, 0);
  return parts;
}

// The ladder and what comes out with it, k 0 stowed to 1 down on the deck.
export function ladder(parts, k = ladderOut()) {
  if (!parts?.ladder) return;
  parts.bay.rotation.z = BAY_OPEN * span(k, TIMING.bay);
  parts.ladder.rotation.x = LADDER.down * span(k, TIMING.swing);
  parts.lower.position.z = -SLIDE * span(k, TIMING.slide);
  parts.ladder.visible = k > 0.01;
  const brace = span(k, TIMING.slide);
  for (const stay of parts.stays ?? []) {
    stay.scale.set(1, 1, Math.max(0.001, brace));
    stay.visible = brace > 0.02;
  }
  const out = span(k, TIMING.steps);
  for (const kick of parts.kicks) kick.rotation.z = (Math.PI / 2) * (1 - out);
  parts.handle.position.y = GRAB.wing[1] + 0.5 * out;
  parts.handle.visible = out > 0.02;
}

// Where the ladder's feet are now, in the hull's coordinates (the tests read it).
export function ladderFoot(parts) {
  parts.ladder.updateMatrixWorld(true);
  return parts.ladder.localToWorld(new THREE.Vector3(0, -0.075, -LADDER.sections[1] + parts.lower.position.z));
}

///////////////
// The inside
///////////////

// The two climbs' grab handles in the room: on the windscreen arch's +x post, worked from the sill
// to climb down into the seat; on the canopy rail by the pilot's left hand, worked from the seat to
// climb out onto the sill.
export function build({ zones }) {
  const zone = zones.cockpit;
  const yellow = worn(std(PAL.ladder, { rough: 0.5 }), GRAIN.enamel);
  const black = worn(std('#15181B', { rough: 0.8 }), GRAIN.rubber);
  const steel = worn(std(PAL.metal, { rough: 0.4, metal: 0.6 }), GRAIN.metal);
  const climbIn = new THREE.Group();
  climbIn.name = 'kestrel-climb-in';
  climbIn.position.set(0.84, 3.18, 3.5);
  zone.add(climbIn);
  // An upright yellow bar with domed ends, a black sleeve round its middle, and a peg near each end
  // going forward to the arch.
  const post = batch();
  post.add(new THREE.CapsuleGeometry(0.022, 0.54 - 0.044, 5, 18), yellow);
  post.add(new THREE.LatheGeometry([[0.021, -0.09], [0.0238, -0.0885], [0.025, -0.085], [0.025, 0.085], [0.0238, 0.0885], [0.021, 0.09]].map(([r, y]) => new THREE.Vector2(r, y)), 18), black);
  for (const y of [-0.2, 0.2]) post.add(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 12).rotateX(Math.PI / 2), steel, 0, y, 0.025);
  post.done(climbIn, false);
  const climbOut = new THREE.Group();
  climbOut.name = 'kestrel-climb-out';
  climbOut.position.set(0.8, RAIL + 0.1, 2.55);
  zone.add(climbOut);
  const grip = batch();
  grabBar(grip, { long: 0.3, r: 0.02, apart: 0.12, down: 0.1, bar: yellow, post: steel, foot: black });
  grip.done(climbOut, false);
  return { climbIn, climbOut };
}

export const controls = [
  {
    id: 'kestrel-climb-in',
    part: 'kestrel-climb-in',
    kind: 'ladder',
    act: 'go',
    label: 'Grab handle: over the rail into the seat',
    seconds: 2.6,
    to: { at: LANDING.left, from: LANDING.over, facing: Math.PI, pitch: -0.05, seconds: 2.6, how: 'climb', turn: true },
  },
  {
    id: 'kestrel-climb-out',
    part: 'kestrel-climb-out',
    kind: 'ladder',
    act: 'go',
    label: 'Canopy rail: climb out onto the sill',
    seconds: 3.0,
    to: { at: LANDING.sill, from: LANDING.over, facing: -Math.PI / 2, seconds: 3.0, how: 'climb', turn: true },
  },
];

// Each climb is offered only where it starts: in from the sill, out from down in the cockpit.
export function idle(t, own, drive = {}) {
  if (!own?.climbIn) return;
  const high = (drive.feet?.y ?? RAIL) > 2.4;
  own.climbIn.visible = high;
  own.climbOut.visible = !high && !drive.seated;
}

// From outside: the cockpit's warm light spilling over the sill as the canopy opens.
export function cockpit(g) {
  const spill = glow(g, '#FFD9A8', 2.4, 0.2, 3.3, 2.4, 0);
  spill.onBeforeRender = () => {
    spill.material.opacity = 0.3 * opened();
  };
  return { spill };
}
