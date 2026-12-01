// The Arwing's own tests: the measurements every part of the ship builds to (plan.js) and the solids
// the hull and the flight's wingmen share (kit.js). The tests of its cockpit, boost, roll and run
// are in ships.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../../../storyboard/rig.js';
import { BLADE, SKIN, NOSE, TAIL, WINGS, wingAt, STAND, LIFT, PORCH, THRESHOLD, BUBBLE, HINGE, OPEN, HELM, FLIGHT_HELM, DECK, LANDING, OUTLET, TAILFIN, atBerth } from './plan.js';
import { walkStep, standAt, floorsAt, hullMap } from '../../floorplan.js';
import { missedJoins } from '../testkit.mjs';
import { skinRings, bladeRings, wingPanel, finShape, loftShape, WELL_RINGS } from './kit.js';

///////////////
// Helpers
///////////////

// A blade's section at z, each value in line between the rows either side.
function bladeAt(z) {
  const rows = BLADE.rows;
  if (z <= rows[0][0] || z >= rows[rows.length - 1][0]) return null;
  const i = rows.findIndex((row) => row[0] > z);
  const [a, b] = [rows[i - 1], rows[i]];
  const k = (z - a[0]) / (b[0] - a[0]);
  const [, w, yb, ym, yt] = a.map((v, j) => v + (b[j] - v) * k);
  return { w, yb, ym, yt };
}

// How many faces of a closed solid face away from its middle, and how many toward it.
function facing(geometry) {
  geometry.computeBoundingBox();
  const mid = geometry.boundingBox.getCenter(new THREE.Vector3());
  const p = geometry.attributes.position;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let out = 0;
  let toward = 0;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    const from = a.clone().add(b).add(c).divideScalar(3).sub(mid);
    if (normal.dot(from) >= 0) out += 1;
    else toward += 1;
  }
  return { out, toward };
}

///////////////
// Tests
///////////////

test('the Arwing lies flat on the keels of its blades, its belly just off the deck', () => {
  const lowest = Math.min(...BLADE.rows.map(([, , yb]) => yb));
  assert.equal(lowest, 0);
  const belly = Math.min(...SKIN.map(([, , yb]) => yb));
  assert.ok(belly >= 0.1 && belly <= 0.3, `the belly is ${belly} m up`);
});

test("the Arwing's proportions are the source's: span 1.3 to 1.45 times the length, the tips level with the pod's lower third", () => {
  const length = NOSE - TAIL;
  const span = 2 * WINGS.tip[0];
  assert.ok(span / length >= 1.3 && span / length <= 1.45, `span ${span} over length ${length}`);
  const deepest = SKIN.reduce((best, row) => (row[8] > best[8] ? row : best));
  const third = deepest[2] + (deepest[8] - deepest[2]) / 3;
  assert.ok(Math.abs(wingAt(WINGS.tip[0]).y - third) < 0.15, `tip ${wingAt(WINGS.tip[0]).y} against ${third}`);
  const crown = Math.max(...BUBBLE.map(([, , yb, h]) => yb + h));
  const blade = Math.max(...BLADE.rows.map(([, , , , yt]) => yt));
  assert.ok(blade >= crown && blade - crown <= 0.6, `blade tops ${blade} over the crown ${crown}`);
  const fin = Math.max(...TAILFIN.outline.map(([, y]) => y));
  assert.ok(Math.abs(fin - crown) <= 0.15, `the fin's top ${fin} by the crown ${crown}`);
});

test("the work platform's deck passes over the left blade's low front ridge", () => {
  for (let z = STAND.z0; z <= STAND.z1 + 1e-9; z += 0.05) {
    const blade = bladeAt(z);
    if (!blade) continue;
    assert.ok(blade.yt < LIFT.under - 0.1, `the ridge is ${blade.yt.toFixed(2)} m up at z ${z.toFixed(2)}, under a deck whose underside is ${LIFT.under}`);
  }
  assert.ok(LIFT.x0 > BLADE.x + Math.max(...BLADE.rows.map(([, w]) => w)), 'the scissor lift stands outboard of the blade');
});

test('the way from where the owner is brought to stand to the gate keeps inboard of the left blade', () => {
  const [sx, , sz] = PORCH.stand;
  const [gx, , gz] = THRESHOLD.ship;
  for (let k = 0; k <= 20; k += 1) {
    const x = sx + ((gx - sx) * k) / 20;
    const z = sz + ((gz - sz) * k) / 20;
    if (z <= STAND.z1) continue;
    const blade = bladeAt(z);
    if (!blade) continue;
    assert.ok(x < BLADE.x - blade.w - 0.03, `at z ${z.toFixed(2)} the way is at x ${x.toFixed(2)}, the blade's inner face at ${(BLADE.x - blade.w).toFixed(2)}`);
  }
});

test("the canopy's hinge is its aft top, and it opens clear of the cockpit's floor", () => {
  const aft = BUBBLE[0];
  assert.ok(Math.abs(HINGE[2] - aft[0]) < 1e-9 && Math.abs(HINGE[1] - (aft[2] + aft[3])) < 0.05);
  const front = BUBBLE[BUBBLE.length - 1];
  const [y, z] = [front[2] - HINGE[1], front[0] - HINGE[2]];
  const lift = y * Math.cos(-OPEN) - z * Math.sin(-OPEN) - y;
  assert.ok(lift > 1.6, `the front lifts ${lift.toFixed(2)} m`);
  assert.ok(FLIGHT_HELM.eye[1] < Math.min(...BUBBLE.slice(1, 4).map(([, , yb, h]) => yb + h)) - 0.2, 'headroom over the seated eye');
});

test('the shared solids of the airframe are closed and face outward', () => {
  const pod = loftShape(skinRings(), (i, j) => i >= WELL_RINGS[0] && i < WELL_RINGS[1] && (j === 1 || j === 2));
  for (const [name, geometry] of [['pod', pod], ['left blade', loftShape(bladeRings(1))], ['right blade', loftShape(bladeRings(-1))], ['fin', finShape()]]) {
    const { out, toward } = facing(geometry);
    assert.ok(toward === 0, `${name}: ${toward} of ${out + toward} faces turn inward`);
  }
  // A wing panel slopes along its span, so each face is judged against the wing's middle surface
  // where it lies: a face over it turns up, a face under it turns down.
  for (const side of [1, -1]) {
    for (const panel of ['inner', 'outer', 'spike']) {
      const p = wingPanel(WINGS[panel], side).attributes.position;
      const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      for (let i = 0; i < p.count; i += 3) {
        a.fromBufferAttribute(p, i);
        b.fromBufferAttribute(p, i + 1);
        c.fromBufferAttribute(p, i + 2);
        const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
        const mid = a.clone().add(b).add(c).divideScalar(3);
        const over = mid.y - wingAt(Math.abs(mid.x)).y;
        if (Math.abs(normal.y) > 0.9) assert.ok(Math.sign(normal.y) === Math.sign(over), `${panel} wing on side ${side}: a face ${over > 0 ? 'over' : 'under'} the middle turns ${normal.y > 0 ? 'up' : 'down'}`);
      }
    }
  }
});

///////////////
// The berth
///////////////

// The berth built alone, with a canvas that draws nothing for the cart's screen, and every mesh's
// world-space vertices.
async function berthBuilt() {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
  const { berth } = await import('./berth.js');
  const g = new THREE.Group();
  const made = berth(g);
  g.updateMatrixWorld(true);
  const meshes = [];
  made.base.traverse((child) => {
    if (child.isMesh) meshes.push(child);
  });
  return { ...made, meshes };
}
const trianglesOf = (mesh) => (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count) / 3;

test('the assembled craft plants both feet at the berth and returns to the same pose after flight', async () => {
  await berthBuilt();
  const { buildShip, setGear } = await import('../index.js');
  const craft = buildShip('arwing');
  const { parts } = craft.userData;
  const at = (object) => object.getWorldPosition(new THREE.Vector3()).toArray();
  assert.equal(parts.fold, 0);
  const parked = parts.walker.legs.map(({ foot }) => at(foot));
  for (const { foot, root } of parts.walker.legs) {
    assert.equal(root.visible, true);
    assert.ok(Math.abs(new THREE.Box3().setFromObject(foot, true).min.y) < 0.015, 'foot meets the deck');
  }
  assert.notEqual(parked[0][2], parked[1][2], 'parked feet are staggered');
  assert.ok(DECK > 3.5 && LANDING.sill[1] === DECK, 'the service sill follows the raised cabin');
  assert.deepEqual(at(parts.canopy), atBerth(HINGE), 'the docked cockpit stays aligned with the boarding route');
  for (const { shin, thigh, lengths } of parts.walker.legs) {
    assert.ok(at(thigh)[1] > 2.8, 'the hips stand over the knees');
    assert.ok(shin.scale.z * (lengths?.[1] ?? 1) > 2.2, 'the long lower link exposes the ankle');   // its drawn length: the link's own length, stretched
    assert.ok(at(parts.canopy)[1] - at(thigh)[1] > 1.5, 'the raised cabin clears the hips');
    assert.ok(shin.getWorldDirection(new THREE.Vector3()).z > 0.30, 'the shin angles forward from the knee');
    assert.ok(thigh.getWorldDirection(new THREE.Vector3()).z < -0.55, 'the upper link angles back to the knee');
  }
  setGear(craft, 0.45);
  const halfway = parts.walker.legs.map(({ foot }) => at(foot));
  assert.notDeepEqual(halfway, parked);
  assert.ok(parts.frame.nose.rotation.x > 0);
  assert.ok(parts.frame.pivot.rotation.x < -0.35, 'the cabin pitches through the handoff');
  assert.ok(parts.walker.centre.rotation.x - parts.frame.pivot.rotation.x > 0.85, 'the cockpit turns independently of the centre body');
  assert.ok(halfway[0][1] + 0.45 < halfway[1][1], 'the two legs tuck at separate beats');
  for (const fold of [0.55, 0.575, 0.775]) {
    setGear(craft, fold);
    craft.updateMatrixWorld(true);
    for (const { slide } of parts.sides) {
      assert.ok(new THREE.Box3().setFromObject(slide, true).min.y >= 0, 'the sliding shin clears the deck while folding');
    }
  }
  setGear(craft, 1);
  assert.equal(parts.fold, 1);
  assert.equal(parts.frame.nose.rotation.x, 0);
  assert.ok(parts.walker.legs.every(({ root }) => !root.visible));
  const exhaust = new THREE.Raycaster(new THREE.Vector3(0, OUTLET.at[1], -9), new THREE.Vector3(0, 0, 1));
  const aftSkin = [];
  craft.updateMatrixWorld(true);
  parts.frame.body.traverseVisible((part) => { if (part.isMesh) aftSkin.push(part); });
  assert.ok(exhaust.intersectObjects(aftSkin, false)[0]?.object === parts.burner.disc, 'the tapered tail leaves the exhaust throat open');
  setGear(craft, 0.45);
  assert.deepEqual(parts.walker.legs.map(({ foot }) => at(foot)), halfway);
  setGear(craft, 0);
  assert.deepEqual(parts.walker.legs.map(({ foot }) => at(foot)), parked);
  parts.stand.visible = false;
  craft.updateMatrixWorld(true);
  craft.traverseVisible((item) => {
    if (!item.isMesh) return;
    const { min } = new THREE.Box3().setFromObject(item, true);
    assert.ok(min.y > -0.015, `${item.parent.name} reaches below the deck`);
  });
});

test('one trigger press tracks hits in both lanes at different ranges', async () => {
  await berthBuilt();
  const { default: arwing } = await import('../arwing.js');
  const { kit } = await import('../../../storyboard/shipkit.js');
  const { rest } = await import('./kit.js');
  rest();
  const room = arwing.interior.build(new THREE.Scene(), kit(arwing.accent, arwing.paint));
  const { combat } = room;
  const control = (id) => arwing.interior.controls.find((item) => item.id === id);
  const tick = (t) => arwing.idle(t, {}, {}, room, { phase: 'orbit', seated: true });
  try {
    tick(1);
    control('arwing-range').move(0, room, { count: 1 });
    const lane = BLADE.x * 0.83;
    combat.targets[0].home.splice(0, 3, -lane, 2.1, 17);
    combat.targets[1].home.splice(0, 3, lane, 2.5, 30);
    combat.targets[2].home.splice(0, 3, -8, 3, 20);
    tick(1.01);
    control('arwing-fire').move(0, room, { count: 1 });
    tick(1.13);
    assert.equal(combat.hits, 1);
    const live = combat.volleys.find((volley) => Number.isFinite(volley.at));
    assert.ok(live?.tracks[1].set.visible, 'the far lane is still traveling');
    assert.ok(live.tracks[1].from.x - live.tracks[0].from.x >= 4, 'the tracks start on opposite blue flanks');
    tick(1.26);
    assert.equal(combat.hits, 2);
    assert.equal(combat.effects.children.filter((item) => item.name === 'arwing-impact' && item.visible).length, 2);
  } finally {
    rest();
  }
});

test('fresh cockpit controls can each fire their first trigger and boost', async () => {
  const { controls } = await import('./cockpit.js');
  const { motion, rest, track } = await import('./kit.js');
  rest();
  const use = (own, t) => {
    track(t);
    for (const id of ['arwing-fire', 'arwing-boost']) {
      const { move } = controls.find((control) => control.id === id);
      move(0, own, { count: 1 });
      move(0.5, own, { count: 1 });
    }
  };
  try {
    use({}, 1);
    use({}, 11);
    assert.equal(motion.shots, 2);
    assert.equal(motion.boosts, 2);
  } finally {
    rest();
  }
});

test('the Walker advances, acquires and loses a moving target, and scores only on impact', async () => {
  await berthBuilt();
  const { default: arwing } = await import('../arwing.js');
  const { kit } = await import('../../../storyboard/shipkit.js');
  const { rest } = await import('./kit.js');
  const { HELM, WALKER_MUZZLE } = await import('./plan.js');
  rest();
  const room = arwing.interior.build(new THREE.Scene(), kit(arwing.accent, arwing.paint));
  const { combat } = room;
  const counts = new Map();
  const press = (id) => {
    const count = (counts.get(id) ?? 0) + 1;
    counts.set(id, count);
    arwing.interior.controls.find((item) => item.id === id).move(0, room, { count });
  };
  const tick = (t) => arwing.idle(t, {}, {}, room, { phase: 'docked', seated: true });
  const aim = (x, y, z) => {
    combat.camera.lookAt(x, y, z);
    combat.camera.updateMatrixWorld(true);
  };
  combat.camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 90);
  combat.camera.position.set(...HELM.eye);
  try {
    aim(...HELM.look);
    tick(1);
    press('arwing-range');
    tick(1.01);
    assert.equal(combat.lock.status, 'acquiring');
    tick(1.26);
    const before = combat.lock.target.at.clone();
    assert.equal(combat.lock.status, 'locked');
    press('arwing-advance');
    tick(1.36);
    assert.ok(combat.walk.distance > 0 && combat.eye.z > HELM.eye[2]);
    assert.notDeepEqual(combat.lock.target.at.toArray(), before.toArray());
    aim(10, 4.8, 13);
    tick(1.46);
    assert.equal(combat.lock.status, 'idle');
    press('arwing-fire');
    tick(1.47);
    const fired = combat.volleys.find((volley) => Number.isFinite(volley.at));
    assert.equal(fired.tracks[1].done, true);
    assert.equal(fired.tracks[0].material.map, combat.greenTrail);
    assert.ok(fired.tracks[0].from.z > WALKER_MUZZLE[2]);
    tick(2.5);
    assert.equal(combat.hits, 0, 'wall impacts leave score unchanged');
    aim(...HELM.look);
    tick(2.6);
    tick(2.9);
    assert.equal(combat.lock.status, 'locked');
    press('arwing-fire');
    tick(3.3);
    assert.equal(combat.hits, 1);
    tick(5.6);
    tick(6.6);
    assert.ok(combat.shield < 1, 'sentry damage drains the shield');
  } finally {
    rest();
  }
});

test('course advance alternates swing feet and holds the other foot on the deck', async () => {
  await berthBuilt();
  const { default: arwing } = await import('../arwing.js');
  const { kit } = await import('../../../storyboard/shipkit.js');
  const scene = new THREE.Scene();
  const room = arwing.interior.build(scene, kit(arwing.accent, arwing.paint));
  const tick = (t) => arwing.idle(t, {}, {}, room, { phase: 'docked', seated: true });
  const press = (id) => arwing.interior.controls.find((item) => item.id === id).move(0, room, { count: 1 });

  tick(1);
  press('arwing-range');
  tick(1.01);
  const walker = room.combat.walker;
  assert.ok(walker, 'the live course has an articulated Walker');
  const feet = () => walker.parts.walker.legs.map(({ foot }) => foot.getWorldPosition(new THREE.Vector3()));
  const initial = feet();
  press('arwing-advance');
  tick(1.11);
  const first = feet();
  tick(1.21);
  tick(1.31);
  const second = feet();
  assert.ok(first[1].y > initial[1].y + 0.2 && first[0].distanceTo(initial[0]) < 1e-8);
  assert.ok(second[0].y > initial[0].y + 0.1 && Math.abs(second[1].y - initial[1].y) < 1e-8);
  for (let i = 1; i <= 15; i += 1) tick(1.31 + i * 0.1);
  const stopped = feet();
  stopped.forEach((foot, index) => {
    assert.ok(Math.abs(foot.y - initial[index].y) < 1e-8);
    assert.ok(Math.abs(foot.z - initial[index].z - room.combat.walk.distance) < 1e-8);
  });
});

test('green fighter fire keeps both lanes and the Nova consumes one charge and damages nearby ships', async () => {
  await berthBuilt();
  const { default: arwing } = await import('../arwing.js');
  const { kit } = await import('../../../storyboard/shipkit.js');
  const { rest } = await import('./kit.js');
  rest();
  const room = arwing.interior.build(new THREE.Scene(), kit(arwing.accent, arwing.paint));
  const { combat } = room;
  const press = (id, count = 1) => arwing.interior.controls.find((item) => item.id === id).move(0, room, { count });
  const tick = (t) => arwing.idle(t, {}, {}, room, { phase: 'orbit', seated: true });
  try {
    tick(1);
    press('arwing-laser-mode');
    press('arwing-fire');
    tick(1.10);
    const live = combat.volleys.find((volley) => Number.isFinite(volley.at));
    assert.ok(live.tracks.every((track) => track.set.visible && track.material.map === combat.greenTrail));
    press('arwing-range');
    combat.targets[1].home[2] = 36;
    combat.targets[2].home[0] = -18;
    tick(1.2);
    tick(1.45);
    press('arwing-bomb');
    assert.equal(combat.nova, 3);
    press('arwing-bomb', 2);
    assert.equal(combat.nova, 2);
    tick(1.87);
    assert.ok(combat.ordnance[0].flare.visible && combat.ring.visible);
    assert.ok(combat.hits >= 2);
    const hits = combat.hits;
    const front = combat.ring.scale.x;
    const [relay] = combat.targets;
    const struckAt = relay.at.clone();
    assert.ok(relay.set.visible, 'the scored craft remains visible for its reaction');
    assert.ok(relay.set.children[0].material.emissiveIntensity > 0, 'the same blast lights the target hull');
    tick(2.15);
    assert.ok(combat.ring.scale.x > front, 'the blast front expands');
    assert.ok(relay.at.y < struckAt.y - 0.15 && Math.abs(relay.set.rotation.z) > 0.25, 'the craft falls away and rolls');
    assert.equal(combat.hits, hits, 'the visible reaction does not score twice');
    assert.equal(combat.lock.status, 'idle', 'disabled craft cannot hold a lock');
    tick(2.64);
    assert.equal(relay.set.visible, false);
    press('arwing-range', 2);
    assert.ok(!combat.ordnance[0].flare.visible && !combat.ring.visible, 'closing the range clears the blast');
    assert.equal(relay.set.children[0].material.emissiveIntensity, 0);
  } finally {
    rest();
  }
});

test('the open gate strip meets the sill in both directions', async () => {
  const { default: arwing } = await import('../arwing.js');
  const { plan } = arwing.interior;
  const open = { ...plan, areas: plan.areas.map((area) => ({
    ...area,
    shapes: area.shapes.map((shape) => ({ ...shape, door: false })),
  })) };
  const [x, , z] = THRESHOLD.room;
  const floor = plan.areas.find((area) => area.id === 'sill').spawn.at[1];
  assert.deepEqual(missedJoins([['sill to gate', open, floor, [x - 0.1, z], [x + 0.1, z]]]), []);
});

test('the canopy closes when the helm is occupied and opens again at the sill', async () => {
  const { rest, track, opened } = await import('./kit.js');
  rest();
  try {
    const [x, y, z] = LANDING.sill;
    const sill = { x, y, z };
    for (let i = 1; i <= 90; i += 1) track(i / 30, { phase: 'docked', seated: true, feet: sill });
    assert.equal(opened(), 0);
    for (let i = 91; i <= 120; i += 1) track(i / 30, { phase: 'docked', seated: false, feet: sill });
    assert.equal(opened(), 1);
  } finally {
    rest();
  }
});

test('the seated window pass hides the duplicate canopy and distant hulls only for that render', async () => {
  const { default: arwing } = await import('../arwing.js');
  const scene = new THREE.Scene();
  const fleet = new THREE.Group();
  scene.add(fleet);
  function parked(x, id) {
    const anchor = new THREE.Group();
    const craft = new THREE.Group();
    const hull = new THREE.Group();
    anchor.position.x = x;
    fleet.add(anchor);
    anchor.add(craft);
    craft.add(hull);
    craft.userData = { spec: { id }, hull, parts: {} };
    return craft;
  }
  const craft = parked(0, 'arwing');
  const canopy = new THREE.Group();
  craft.userData.hull.add(canopy);
  craft.userData.parts.canopy = canopy;
  const neighbour = parked(15, 'wasp').userData.hull;
  const distant = parked(55, 'falcon').userData.hull;
  const hidden = parked(56, 'mule').userData.hull;
  hidden.visible = false;
  const outside = { scene, craft, kind: 'hangar' };
  assert.equal(arwing.interior.prepareWindows(outside, { seated: false, phase: 'docked' }), undefined);
  const restore = arwing.interior.prepareWindows(outside, { seated: true, phase: 'docked' });
  assert.equal(craft.userData.hull.visible, true);
  assert.equal(canopy.visible, false);
  assert.equal(neighbour.visible, true);
  assert.equal(distant.visible, false);
  restore();
  assert.equal(canopy.visible, true);
  assert.equal(distant.visible, true);
  assert.equal(hidden.visible, false);
});

test('the seated window follows the moving pod through lift-off and flight', async () => {
  await berthBuilt();
  const { buildShip, setGear } = await import('../index.js');
  const craft = buildShip('arwing');
  const { spec, parts } = craft.userData;
  const eye = new THREE.Vector3(...hullMap(spec.interior.plan).toShip(HELM.eye));
  const roomEye = new THREE.Vector3(...FLIGHT_HELM.eye);
  const scene = new THREE.Scene();
  craft.position.set(11, 3, -8);
  craft.rotation.y = 0.72;
  scene.add(craft);
  for (const fold of [0, 0.38, 1, 0.38, 0]) {
    setGear(craft, fold);
    const outside = { scene, craft, kind: 'hangar' };
    const restore = spec.interior.prepareWindows(outside, { seated: true, phase: 'lift' });
    outside.craft.updateWorldMatrix(true, false);
    const seen = eye.clone().applyMatrix4(outside.craft.matrixWorld);
    assert.ok(seen.distanceTo(parts.frame.body.localToWorld(roomEye.clone())) < 1e-8);
    restore();
    assert.equal(outside.craft, craft);
    assert.ok(parts.canopy.visible);
  }
});

test('the sublight run shows a short launch streak and a renewed manual boost streak', async () => {
  const { base } = await berthBuilt();              // supplies the canvas stand-in for the flight
  const { create } = await import('./burn.js');
  const { rest, motion } = await import('./kit.js');
  const flight = create();
  base.clear();
  rest();
  try {
    const rays = flight.scene.getObjectByName('arwing-surge-lines');
    assert.ok(rays?.isLineSegments);
    flight.frame(0.02);
    assert.ok(rays.visible && rays.material.opacity > 0);
    flight.frame(0.5);
    assert.equal(rays.visible, false);
    motion.boost = 1;
    flight.frame(0.5);
    assert.ok(rays.visible && rays.material.opacity > 0);
  } finally {
    flight.dispose();
    rest();
  }
});

test("the Arwing's berth keeps to its budget: at most 3,500 triangles, no point lights, merged into few meshes", async () => {
  const { base, meshes } = await berthBuilt();
  const triangles = meshes.reduce((sum, mesh) => sum + trianglesOf(mesh), 0);
  assert.ok(triangles <= 3500, `${triangles} triangles`);
  let lights = 0;
  base.traverse((child) => {
    if (child.isLight) lights += 1;
  });
  assert.equal(lights, 0);
  assert.ok(meshes.length <= 24, `${meshes.length} meshes`);
});

test("the Arwing's berth stays on the deck and inside the berth's limits", async () => {
  const { base } = await berthBuilt();
  const box = new THREE.Box3().setFromObject(base, true);
  assert.ok(box.min.y >= -0.002, `it reaches down to ${box.min.y}`);
  assert.ok(box.min.x >= -11 && box.max.x <= 11, `x ${box.min.x} to ${box.max.x}`);
  assert.ok(box.min.z >= -12.5 && box.max.z <= 14, `z ${box.min.z} to ${box.max.z}`);
});

test("the platform's stair treads stand where the porch's floor says the stair is", async () => {
  const { STAIR, stairY } = await import('./plan.js');
  const { meshes } = await berthBuilt();
  const caster = new THREE.Raycaster();
  const z = (STAIR.z0 + STAIR.z1) / 2;
  for (let i = 1; i < STAIR.risers; i += 1) {
    const x = STAIR.foot - (i + 0.5) * STAIR.tread;
    caster.set(new THREE.Vector3(x, 4, z), new THREE.Vector3(0, -1, 0));
    const hit = caster.intersectObjects(meshes, false)[0];
    assert.ok(hit && Math.abs(hit.point.y - stairY(x)) < 0.01, `tread ${i} at x ${x.toFixed(2)}: ${hit?.point.y.toFixed(3)} against ${stairY(x).toFixed(3)}`);
  }
});

test("the platform's guard rails and column stay inside the deck's fore and aft planes, clear of the way to the gate", async () => {
  const { meshes } = await berthBuilt();
  const caster = new THREE.Raycaster();
  // Straight up from the deck just fore and aft of the platform, inboard to outboard of the gate:
  // nothing of the berth under a head's height.
  for (const z of [STAND.z0 - 0.08, STAND.z1 + 0.08]) {
    for (let x = STAND.gate - 0.1; x <= STAND.gate + 0.6; x += 0.05) {
      caster.set(new THREE.Vector3(x, 0.05, z), new THREE.Vector3(0, 1, 0));
      caster.far = 1.8;
      assert.equal(caster.intersectObjects(meshes, false).length, 0, `something over x ${x.toFixed(2)}, z ${z}`);
    }
  }
});

test("the service column under the platform's deck is closed on every face round the doorway's box", async () => {
  const { meshes } = await berthBuilt();
  const caster = new THREE.Raycaster();
  const [, y0, zm] = THRESHOLD.ship;
  const middle = new THREE.Vector3(THRESHOLD.ship[0] - THRESHOLD.hollow.deep / 2, y0 + THRESHOLD.high / 2, zm);
  // From 3 m off toward the box's middle, from every side the eye could look from: a face of the
  // berth stands between (faces are drawn from their outer side only, so the look is inward).
  for (const way of [[1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0.7, 0.7, 0], [0.7, 0, 0.7], [0.7, 0, -0.7]]) {
    const from = middle.clone().addScaledVector(new THREE.Vector3(...way).normalize(), 3);
    caster.set(from, middle.clone().sub(from).normalize());
    caster.far = 3;
    assert.ok(caster.intersectObjects(meshes, false).length > 0, `open toward ${way}`);
  }
});

test("the padded lip's bumper hangs down to the pod's flank all along the lip", async () => {
  const { podY } = await import('./berth.js');
  const { meshes } = await berthBuilt();
  const caster = new THREE.Raycaster();
  for (let z = STAND.z0 + 0.1; z <= STAND.z1 - 0.1; z += 0.1) {
    caster.set(new THREE.Vector3(STAND.lip + 0.03, 2.0, z), new THREE.Vector3(0, 1, 0));
    const hit = caster.intersectObjects(meshes, false)[0];
    const flank = podY(STAND.lip + 0.03, z);
    assert.ok(hit && hit.point.y - flank < 0.03, `at z ${z.toFixed(2)} the bumper ends at ${hit?.point.y.toFixed(3)}, the flank at ${flank.toFixed(3)}`);
  }
});

test("the hose leaves from the cart's port and runs along the berth's dressing to the lift", async () => {
  const { DRESS } = await import('./plan.js');
  const { onCart, PORT } = await import('./berth.js');
  const [px, , pz] = onCart(PORT.to);
  const [hx, hz] = DRESS.hose[0];
  assert.ok(Math.hypot(hx - px, hz - pz) < 0.5, `the hose's first point is ${Math.hypot(hx - px, hz - pz).toFixed(2)} m from the port`);
  const [ex, ez] = DRESS.hose[DRESS.hose.length - 1];
  assert.ok(ex >= LIFT.x0 && ex <= LIFT.x1 && Math.abs(ez - LIFT.z1) < 0.1, "the hose ends at the lift's chassis");
  const [cx, cz] = DRESS.cart.at;
  const reach = Math.hypot(...DRESS.cart.half);
  for (const [x, z] of DRESS.hose) assert.ok(Math.hypot(x - cx, z - cz) > Math.min(...DRESS.cart.half), `hose point ${x}, ${z} inside the cart (${reach.toFixed(2)})`);
});

///////////////
// The probe
///////////////

// Every triangle the cockpit, the hull and the berth draw with the gate and the canopy open, bucketed
// by 0.25 m cells of x and z. The camera's near plane is 0.1 m.
const NEAR = 0.1;
const CELL = 0.25;
async function drawn() {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
  const { kit } = await import('../../../storyboard/shipkit.js');
  const { default: arwing } = await import('../arwing.js');
  const m = kit(arwing.accent, arwing.paint);
  const scene = new THREE.Scene();
  arwing.interior.build(scene, m);
  const { buildShip } = await import('../index.js');
  const hull = buildShip('arwing');
  const { parts } = hull.userData;
  arwing.interior.doors(1, parts);
  hull.position.set(...hullMap(arwing.interior.plan).toRoom([0, 0, 0]));
  scene.add(hull);
  scene.updateMatrixWorld(true);
  const shown = (o) => { for (let at = o; at; at = at.parent) if (!at.visible) return false; return true; };
  const cells = new Map();
  scene.traverse((o) => {
    if (!o.isMesh || !shown(o) || o.material.visible === false) return;
    const { position } = o.geometry.attributes;
    const index = o.geometry.index;
    const n = index ? index.count : position.count;
    for (let i = 0; i < n; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(o.matrixWorld));
      const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
      if (normal.lengthSq() < 1e-14) continue;
      const t = { a, b, c, n: normal.normalize(), side: o.material.side, name: o.name || o.parent?.name || o.type };
      const [x0, x1] = [Math.min(a.x, b.x, c.x), Math.max(a.x, b.x, c.x)].map((v) => Math.floor(v / CELL));
      const [z0, z1] = [Math.min(a.z, b.z, c.z), Math.max(a.z, b.z, c.z)].map((v) => Math.floor(v / CELL));
      for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) {
        const key = `${x},${z}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(t);
      }
    }
  });
  const near = (x, z, r) => {
    const found = new Set();
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i += 1) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j += 1) for (const t of cells.get(`${i},${j}`) ?? []) found.add(t);
    return found;
  };
  return { near, plan: arwing.interior.plan };
}

// The height where a line straight down at (x, z) meets a triangle drawn facing it, or null.
function under(t, x, z) {
  if (Math.abs(t.n.y) < 1e-6 || (t.side === THREE.FrontSide && t.n.y < 0) || (t.side === THREE.BackSide && t.n.y > 0)) return null;
  const { a, b, c } = t;
  const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
  const l1 = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d;
  const l2 = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d;
  const l3 = 1 - l1 - l2;
  return Math.min(l1, l2, l3) < -1e-6 ? null : l1 * a.y + l2 * b.y + l3 * c.y;
}

// Whether the segment p to q passes through a triangle from the side it is drawn on.
function through(t, p, q) {
  const dir = new THREE.Vector3().subVectors(q, p);
  const long = dir.length();
  const ray = new THREE.Ray(p, dir.divideScalar(long));
  const hit = new THREE.Vector3();
  const got = t.side === THREE.BackSide ? ray.intersectTriangle(t.c, t.b, t.a, true, hit) : ray.intersectTriangle(t.a, t.b, t.c, t.side === THREE.FrontSide, hit);
  return !!got && hit.distanceTo(p) <= long;
}

// Every point of a 10 cm grid the feet can stand on, with the gate open.
function walkable(PLAN) {
  const points = [];
  for (let i = -60; i <= 60; i += 1) {
    for (let j = 0; j <= 400; j += 1) {
      const [x, z] = [i / 10, j / 10];
      for (const y of new Set(floorsAt(PLAN, x, z, true).map((floor) => floor.y))) {
        const stood = standAt(PLAN, x, z, y, true);
        if (stood && Math.abs(stood.y - y) < 1e-9) points.push({ area: stood.area, x, z, y });
      }
    }
  }
  return points;
}

test("wherever the feet may go there is a drawn floor at the plan's height, the eye clears every face by the near plane and 5 cm, and no walk passes through a face", async () => {
  const { near, plan: PLAN } = await drawn();
  const points = walkable(PLAN);
  assert.ok(points.length > 50, `${points.length} points`);
  const where = (p) => `${p.area} [${p.x}, ${p.z}]`;
  const floors = [];
  for (const p of points) {
    let top = -Infinity;
    for (const t of near(p.x, p.z, 0.01)) {
      const y = under(t, p.x, p.z);
      if (y !== null && y <= p.y + 0.5 && y > top) top = y;
    }
    if (Math.abs(top - p.y) > 0.05) floors.push(`${where(p)} floor at ${top.toFixed(2)}`);
  }
  const clear = NEAR + 0.05;
  const eyes = [];
  const eyeAt = (p) => {
    const eye = new THREE.Vector3(p.x, p.y + PLAN.eye, p.z);
    const closest = new THREE.Vector3();
    for (const t of near(p.x, p.z, clear + 0.01)) {
      new THREE.Triangle(t.a, t.b, t.c).closestPointToPoint(eye, closest);
      if (closest.distanceTo(eye) < clear) return eyes.push(`${where(p)} ${closest.distanceTo(eye).toFixed(3)} m from ${t.name}`);
    }
    return null;
  };
  for (const p of points) eyeAt(p);
  const crossed = [];
  for (const s of points.filter((p) => Number.isInteger(p.x * 2) && Number.isInteger(p.z * 2))) {
    for (let k = 0; k < 8; k += 1) {
      const [dx, dz] = [Math.sin((k * Math.PI) / 4) * 0.05, Math.cos((k * Math.PI) / 4) * 0.05];
      let feet = { x: s.x, y: s.y, z: s.z };
      for (let i = 0; i < 300; i += 1) {
        const next = walkStep(feet, dx, dz, (x, z) => standAt(PLAN, x, z, feet.y, true), PLAN);
        if (!next || Math.hypot(next.x - feet.x, next.z - feet.z) < 1e-4) break;
        for (const h of [0.3, 1.0, 1.6]) {
          const [p, q] = [new THREE.Vector3(feet.x, feet.y + h, feet.z), new THREE.Vector3(next.x, next.y + h, next.z)];
          const face = [...near((feet.x + next.x) / 2, (feet.z + next.z) / 2, 0.1)].find((t) => through(t, p, q));
          if (face) crossed.push(`from ${where(s)} at [${next.x.toFixed(2)}, ${next.z.toFixed(2)}] ${h} m up through ${face.name}`);
        }
        feet = { ...feet, ...next };
      }
      eyeAt({ ...feet, area: standAt(PLAN, feet.x, feet.z, feet.y, true)?.area });
    }
  }
  const found = { floors: floors.slice(0, 10), eyes: eyes.slice(0, 10), crossed: crossed.slice(0, 10) };
  assert.deepEqual(found, { floors: [], eyes: [], crossed: [] }, `${floors.length} points with no floor drawn under them, ${eyes.length} places the eye is too near a face, ${crossed.length} strides through a face`);
});
