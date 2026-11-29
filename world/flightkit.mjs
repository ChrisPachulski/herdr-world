// For the tests: every ship flown out of the hangar and home again through the real sorties.js,
// sampled every frame, against everything in the hall (clutter.js). Nothing here touches a page;
// a canvas that draws nothing stands in for the hull lettering, as in world/ships/sizes.mjs.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
globalThis.performance ??= { now: () => 0 };

const { THREE } = await import('../storyboard/rig.js');
const { SHIPS, buildShip } = await import('./ships/index.js');
const B = await import('./bowl.js');
const { createSorties } = await import('./sorties.js');
const { clutterOf, fieldOf, hitsIn, linesIn } = await import('./clutter.js');
const { noseOf } = await import('./turns.js');
const { marginAt } = await import('./airway.js');
const { hullBox, hullPieces } = await import('./hullbox.js');
export { hullBox, hullPieces };

export { THREE, SHIPS, B };

// Every ship built once, and its footprint at rest (fleet.js footOf).
const crafts = new Map();
const feet = new Map();
for (const spec of SHIPS) {
  const craft = buildShip(spec.id);
  craft.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(craft);
  crafts.set(spec.id, craft);
  feet.set(spec.id, { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, top: box.max.y, below: Math.max(0, -box.min.y), tail: Math.max(-box.min.z, spec.interior?.flight?.hangarBounds?.aft ?? 0) });
}
export const footprint = (id) => feet.get(id);
export const machinesOf = (docked) => Object.keys(BAYS).map((slot) => ({ id: slot, slot, ships: docked[slot] ?? [] }));

// Each machine's slot and how many berths its bay has (fleet.json).
export const BAYS = { hub: 4, 'near-left': 8, 'near-right': 8, 'far-left': 8, 'far-right': 8 };
export const STORYBOARD = {
  hub: ['dodgers', 'invisiblejet'],
  'far-left': ['ranger', 'falcon'],
  'near-left': ['tardis', 'enterprise', 'endurance', 'razorcrest'],
  'far-right': ['tie'],
  'near-right': ['irongiant', 'bebop', 'rocinante', 'hailmary', 'ebonhawk'],
};

// The pieces of a craft that fly apart from its hull (userData.apart), shown, each as a solid of
// its own.
export function apartOf(craft) {
  const out = [];
  craft.traverseVisible((object) => {
    if (object === craft || !object.userData.apart) return;
    let shown = true;
    for (let o = object; o; o = o.parent) shown &&= o.visible;
    if (!shown) return;
    const box = hullBox(object);
    if (!box.isEmpty()) out.push({ name: object.name || 'piece', solid: solidOfHull(object, box) });
  });
  return out;
}

// A hull's box in the world as a clutter.js solid, from its box in its own coordinates (turned
// by `turn` in them, for a piece of hullPieces()).
const centre = new THREE.Vector3();
const axis = new THREE.Vector3();
const held = new THREE.Matrix4();
export function solidOfHull(craft, local, turn = null) {
  craft.updateMatrixWorld(true);
  held.copy(craft.matrixWorld);
  if (turn) held.multiply(new THREE.Matrix4().makeRotationFromQuaternion(turn));
  local.getCenter(centre).applyMatrix4(held);
  const m = held.elements;
  const u = [];
  const e = [];
  const size = local.getSize(new THREE.Vector3());
  for (let k = 0; k < 3; k += 1) {
    axis.set(m[k * 4], m[k * 4 + 1], m[k * 4 + 2]);
    const scale = axis.length();
    axis.divideScalar(scale || 1);
    u.push([axis.x, axis.y, axis.z]);
    e.push((size.getComponent(k) / 2) * scale);
  }
  return { c: [centre.x, centre.y, centre.z], u, e };
}

// A layout stood in a hall of its own: every ship of `docked` on its berth, and the sorties.js
// that flies them. Gives { plan, placed (each berth's ship: { machine, id, craft, anchor, berth }),
// sorties }.
export function standLayout(docked) {
  const plan = B.planBowl(machinesOf(docked), footprint);
  const scene = new THREE.Scene();
  const placed = plan.berths.map((berth) => {
    const anchor = new THREE.Group();
    anchor.position.set(berth.x, berth.y, berth.z);
    anchor.rotation.set(0, berth.yaw, 0);
    scene.add(anchor);
    const craft = crafts.get(berth.id);
    craft.removeFromParent();
    craft.position.set(0, 0, 0);
    craft.quaternion.identity();
    craft.scale.set(1, 1, 1);
    anchor.add(craft);
    anchor.updateMatrixWorld(true);
    return { machine: berth.machine, id: berth.id, craft, anchor, berth, still: true };
  });
  const fleet = { plan: () => plan, berths: () => placed };
  return { plan, placed, sorties: createSorties(scene, fleet, { shadow: () => {} }) };
}

// Fly the ships of a layout (`only`: those ids, or every one) out of the hangar and home, one at
// a time with the rest on their berths. `watch(sample)` is handed every frame of every flight:
// { id, berth, state, t, solid (the hull in the world, one box), solids (the same, a box for
// each part turned its own way), at, nose, upright, craft, plan, field }.
// Gives the layout. A ship's own sign, projection and beacon count from the moment it moves off.
export function flyLayout(docked, watch, { only = null, home = true, dt = 1 / 60 } = {}) {
  const { plan, placed, sorties } = standLayout(docked);
  sorties.tick(0, 0);
  for (const entry of placed) {
    if (only && !only.includes(entry.id)) continue;
    const spec = SHIPS.find((ship) => ship.id === entry.id);
    if (spec?.depart?.style === 'vanish') continue;  // it never leaves its berth
    const field = fieldOf(clutterOf(plan, { own: entry.berth }));
    const key = `${entry.machine}:${entry.id}`;
    const moving = !!spec?.interior?.flight?.hangar;
    let local = null;
    let pieces = null;
    let lastState = null;
    let since = 0;
    const sample = (seconds) => {
      const track = sorties.track(key);
      if (!track || track.state === 'docked' || track.state === 'away') return track?.state;
      // The hull's own box again whenever what it is doing changes, and often for a ship that
      // moves its own parts as it flies.
      since += dt;
      if (!local || track.state !== lastState || (moving && since > 0.2) || ['lifting', 'landing'].includes(track.state) && since > 0.2) {
        local = hullBox(entry.craft);
        pieces = hullPieces(entry.craft);
        since = 0;
      }
      lastState = track.state;
      const q = entry.craft.getWorldQuaternion(new THREE.Quaternion());
      watch({ id: entry.id, berth: entry.berth, state: track.state, t: seconds, solid: solidOfHull(entry.craft, local), solids: pieces.map((piece) => solidOfHull(entry.craft, piece.box, piece.turn)), apart: apartOf(entry.craft), at: entry.craft.getWorldPosition(new THREE.Vector3()), nose: noseOf(q, track.upright), upright: track.upright, craft: entry.craft, track, plan, field, key, sorties });
      return track.state;
    };
    if (!sorties.launch(key, 'test')) throw new Error(`${entry.id} would not take off`);
    let seconds = 0;
    for (let n = 0; n < 60 / dt; n += 1) {
      seconds += dt;
      sorties.tick(dt, seconds);
      if (sample(seconds) === 'away') break;
    }
    if (sorties.track(key).state !== 'away') throw new Error(`${entry.id} never got away`);
    if (!sorties.recall(key)) throw new Error(`${entry.id} would not come home`);
    if (home) {
      for (let n = 0; n < 60 / dt; n += 1) {
        seconds += dt;
        sorties.tick(dt, seconds);
        if (sample(seconds) === 'docked') break;
      }
    }
    sorties.land(key);
    if (sorties.track(key).state !== 'docked') throw new Error(`${entry.id} never came home`);
  }
  return plan;
}

// What a hull runs into at one frame: the solids it comes within `margin` of. While it rises off
// or settles onto its berth it is let come nearer what stands round the berth (its neighbours
// stand GAP apart), and its own sign, projection and beacon do not count.
export function struck(sample, margin = null) {
  const { state, berth, solids, field, plan, at } = sample;
  // The air it keeps for its size (airway.js, its footprint's diagonal), opening off its berth as
  // it moves away.
  const f = berth.foot;
  if (margin === null) margin = marginAt(Math.hypot(f.maxX - f.minX, f.top + f.below, f.maxZ - f.minZ), Math.hypot(at.x - berth.x, at.z - berth.z));
  const berthWork = state === 'winding' || state === 'lifting' || state === 'landing';
  // On its berth a hull stands on the floor or deck under it, and its own sign, projection and
  // beacon stand round it.
  const mine = (item) => (item.name.endsWith(` ${berth.id}`) && !item.name.startsWith('ship ')) || item.name === 'terrace';
  const keep = berthWork ? (item) => !mine(item) : () => true;
  const found = [...new Set(solids.flatMap((solid) => hitsIn(field, solid, berthWork ? 0.3 : margin, keep).map((item) => item.name)))];
  for (const piece of sample.apart ?? []) for (const item of hitsIn(field, piece.solid, berthWork ? 0.3 : margin, keep)) found.push(`${piece.name}: ${item.name}`);
  // The roof: a hull inside the hall stays CLEAR under the dome's rim.
  for (const solid of solids) {
    let top = -Infinity;
    for (let k = 0; k < 8; k += 1) {
      const s = [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1];
      const y = solid.c[1] + s[0] * solid.e[0] * solid.u[0][1] + s[1] * solid.e[1] * solid.u[1][1] + s[2] * solid.e[2] * solid.u[2][1];
      top = Math.max(top, y);
    }
    if (B.radius(solid.c[0], solid.c[2]) < plan.wall + 2 && top > B.HIGH - (berthWork ? 0.3 : margin)) {
      found.push('roof');
      break;
    }
  }
  return found;
}

export { linesIn, fieldOf, clutterOf };
