// Checks on getting out of a ship and taking off in one again (cabin.js, voyage.js, facing.js),
// run on the real cabin with no browser (cabinkit.mjs):
//   - a porch that says what to face from where Esc sets the owner down (exitLook: the Tug, the
//     Twinhull) has them face its own hull, whichever way they came;
//   - from where Esc sets the owner down, looking at the ship they left, that ship is the one
//     faced, though they stand inside its own box and another ship stands behind it;
//   - the list of sessions a room's monitor brought up goes when the owner steps out onto the porch;
//   - sitting down again under a canopy shuts it, and every ship flown from its room has its doors
//     shut within the time a take-off waits for them;
//   - a plain walk off the Wasp's sill reaches its wing walk.
//
//   node --test world/exits.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

import { boardShip } from './cabinkit.mjs';
import { SHIPS } from './ships/index.js';
import { THREE } from '../storyboard/rig.js';
import { EYE } from './bowl.js';
import { hullBox } from './hullbox.js';
import * as floorplan from './floorplan.js';
import * as cabin from './cabin.js';
import * as WASP from './ships/wasp/plan.js';

const facing = await import('./facing.js').catch(() => null);
const walkedHalf = floorplan.walkedHalf ?? ((threshold) => threshold.half);
const TURNS = [0, 0.7, Math.PI / 2, 2.4, Math.PI, -1.1];           // the turns of a berth each ship is tried on
const BERTH = [30, 7, -40];                                        // a berth on the upper tier, off the hall's middle
const roomed = SHIPS.filter((spec) => ['walk', 'beam'].includes(spec.interior?.entry));
const helmOf = (spec) => (spec.interior.controls ?? []).find((control) => control.act === 'sit' && control.seat?.helm) ?? null;

// Out of `id` with Esc from where boarding left the owner: what the cabin hands voyage.js, and
// the eye the deck's walker then stands them at.
function gotOut(id, yaw) {
  const kit = boardShip(id, { at: BERTH, yaw, area: null });
  kit.cabin.leave();
  kit.run(1);
  kit.scene.updateMatrixWorld(true);
  const out = kit.told.left[0]?.out ?? null;
  const eye = out ? out.stand.clone().setY(BERTH[1] + EYE) : null;
  return { kit, out, eye };
}

test('the facing module is there for the deck to ask', () => {
  assert.ok(facing, 'world/facing.js');
});

for (const spec of roomed.filter((ship) => ship.interior.plan?.porch?.exitLook)) {
  test(`Esc sets the owner down off ${spec.id} facing it, whichever way they came and however its berth is turned`, () => {
    for (const yaw of TURNS) {
      const { kit, out, eye } = gotOut(spec.id, yaw);
      assert.ok(out, 'a place on the deck');
      assert.equal(out.fixed, true, 'the porch says what to face, so the way they came does not');
      const ray = new THREE.Ray(eye, out.look.clone().sub(eye).normalize());
      const far = facing.hullStruck(ray, kit.craft.userData.hull);
      assert.ok(far !== null && far < 30, `turned ${yaw}: the look strikes the ship's own hull (${far})`);
    }
  });
}

test('the Tug and the Twinhull, whose plans say they are faced on getting out, give what to face', () => {
  for (const id of ['tug', 'twinhull']) assert.ok(SHIPS.find((spec) => spec.id === id).interior.plan.porch.exitLook, id);
});

// The rule as it was: a ship whose box holds the eye is never faced.
function facedBefore(ray, docked) {
  const at = new THREE.Vector3();
  let best = null;
  for (const ship of docked) {
    if (ship.box.containsPoint(ray.origin) || !ray.intersectBox(ship.box, at)) continue;
    const far = at.distanceTo(ray.origin);
    if (!best || far < best.reach) best = { ship, reach: far };
  }
  return best;
}

// From where Esc sets the owner down, a line of sight onto the ship's own hull, with another
// ship's box 40 m on along it: [own, behind] as the deck holds its docked ships, and the line.
function lookingBack(spec, yaw) {
  const { kit, out, eye } = gotOut(spec.id, yaw);
  if (!out) return null;
  const { craft } = kit;
  const hull = craft.userData.hull;
  const own = { name: spec.id, box: new THREE.Box3().setFromObject(craft), hull };
  const porch = spec.interior.plan.porch;
  // What the porch has them look at, then places about the hull's middle: dead centre can be the
  // seam between two doors (the TARDIS) or under a hull that stands high on its legs.
  const solid = hullBox(craft);                     // in the hull's own coordinates
  const middle = solid.getCenter(new THREE.Vector3());
  const size = solid.getSize(new THREE.Vector3());
  const aims = [out.fixed ? out.look : null, porch.look ? craft.localToWorld(new THREE.Vector3(...porch.look)) : null].filter(Boolean);
  for (const up of [0.5, 0.7, 0.3]) for (const across of [0, 0.15, -0.15, 0.3, -0.3]) for (const along of [0, 0.2, -0.2]) aims.push(craft.localToWorld(new THREE.Vector3(middle.x + across * size.x, solid.min.y + up * size.y, middle.z + along * size.z)));
  for (const aim of aims) {
    const ray = new THREE.Ray(eye, aim.clone().sub(eye).normalize());
    if (facing.hullStruck(ray, hull) === null) continue;
    const beyond = ray.at(40 + own.box.getSize(new THREE.Vector3()).length(), new THREE.Vector3());
    const behind = { name: 'behind', box: new THREE.Box3().setFromCenterAndSize(beyond, new THREE.Vector3(24, 16, 24)), hull: null };
    return { own, behind, ray, inside: own.box.containsPoint(eye) };
  }
  return { own, ray: null };
}

let setDownInside = 0;
for (const spec of roomed.filter((ship) => ship.interior.plan?.porch)) {
  test(`out of ${spec.id} and looking at it, it is the ship faced, not one behind it`, () => {
    for (const yaw of TURNS) {
      const seen = lookingBack(spec, yaw);
      if (!seen) return;                             // no place of its own on the deck: back where they boarded
      assert.ok(seen.ray, `turned ${yaw}: some line from where they stand strikes the hull`);
      if (seen.inside) setDownInside += 1;
      assert.equal(facing.shipFaced(seen.ray, [seen.behind, seen.own])?.ship.name, spec.id, `turned ${yaw}, inside its own box ${seen.inside}`);
    }
  });
}

test('most ships set the owner down inside their own box, and the rule as it was offered the ship behind', () => {
  assert.ok(setDownInside > 60, `${setDownInside} of the berths tried`);
  const seen = lookingBack(SHIPS.find((spec) => spec.id === 'wasp'), 0.7);
  assert.equal(seen.inside, true, 'the Wasp: between its pod and its port engine');
  assert.equal(facedBefore(seen.ray, [seen.behind, seen.own])?.ship.name, 'behind');
  assert.equal(facing.shipFaced(seen.ray, [seen.behind, seen.own])?.ship.name, 'wasp');
});

test('looking away from the ship just left, out of its box, it is not faced', () => {
  const spec = SHIPS.find((ship) => ship.id === 'wasp');
  const seen = lookingBack(spec, 0.7);
  const away = new THREE.Ray(seen.ray.origin, seen.ray.direction.clone().negate());
  assert.equal(facing.shipFaced(away, [seen.own]), null);
});

test("a room's list of sessions stays up only in the room, within reach of its monitor", () => {
  assert.equal(typeof cabin.listKept, 'function', 'cabin.js listKept');
  for (const spec of roomed.filter((ship) => ship.interior.monitor && ship.interior.plan?.porch)) {
    const { monitor, plan: { porch } } = spec.interior;
    const [x, , z] = porch.stand;
    assert.equal(cabin.listKept({ where: 'porch', feet: { x, z }, monitor }), false, `${spec.id}: put away on the porch`);
    assert.equal(cabin.listKept({ where: 'room', feet: { x: monitor.at[0], z: monitor.at[2] }, monitor }), true, `${spec.id}: up beside the monitor`);
    assert.equal(cabin.listKept({ where: 'room', feet: { x: monitor.at[0] + monitor.reach + 0.1, z: monitor.at[2] }, monitor }), false, `${spec.id}: put away past its reach`);
  }
  // The Wasp's porch is inside its monitor's reach, which is what kept the card up out there.
  const wasp = SHIPS.find((spec) => spec.id === 'wasp').interior;
  assert.ok(Math.hypot(WASP.PORCH.stand[0] - wasp.monitor.at[0], WASP.PORCH.stand[2] - wasp.monitor.at[2]) < wasp.monitor.reach);
});

test('a take-off waits for the doors, and goes once they are shut or the wait is up', () => {
  assert.equal(typeof cabin.departCall, 'function', 'cabin.js departCall');
  assert.equal(cabin.departCall({ shut: true, age: 0 }), 'go');
  assert.equal(cabin.departCall({ shut: false, age: 0 }), 'wait');
  assert.equal(cabin.departCall({ shut: false, age: cabin.CLOSING - 0.1 }), 'wait');
  assert.equal(cabin.departCall({ shut: false, age: cabin.CLOSING + 0.1 }), 'go');
});

const canopied = roomed.filter((spec) => helmOf(spec)?.seat.open);

test('the ships with a seat under a canopy are the six that say so', () => {
  assert.deepEqual(canopied.map((spec) => spec.id).sort(), ['halo', 'invisiblejet', 'kestrel', 'lancer', 'manta', 'wasp']);
});

for (const spec of canopied) {
  test(`sitting down again at ${spec.id}'s helm shuts the canopy that standing up opened`, () => {
    const kit = boardShip(spec.id, { area: 'helm' });
    assert.ok(kit.report().sitting, 'boarded into the seat');
    assert.equal(kit.report().ajar, 0, 'shut over the owner at first');
    assert.equal(kit.cabin.rise(), true);
    assert.ok(kit.until(() => kit.report().ajar === 1 && !kit.report().going, 30), 'standing up opens it');
    assert.equal(kit.cabin.toHelm(), true);
    assert.ok(kit.until(() => !!kit.report().sitting, 10), 'sat again');
    assert.ok(kit.until(() => kit.report().ajar === 0, cabin.CLOSING), `shut again within ${cabin.CLOSING} s (ajar ${kit.report().ajar})`);
  });
}

for (const spec of roomed.filter((ship) => ship.interior.entry === 'walk' && ship.interior.flight?.view === 'windows' && helmOf(ship))) {
  test(`seated at ${spec.id}'s helm with the way in open, asking it shut has it shut before a take-off stops waiting`, () => {
    const kit = boardShip(spec.id, { area: 'helm' });
    assert.equal(typeof kit.cabin.shut, 'function', 'cabin.shut');
    assert.equal(kit.cabin.shut(), true, 'shut on boarding');
    kit.cabin.doors(true);
    if (!kit.until(() => kit.report().ajar > 0, 5)) return;        // the helm is too far from the doors for them to open from it
    kit.until(() => kit.report().ajar === 1, 30);
    assert.equal(kit.cabin.shut(), false, 'open');
    kit.cabin.doors(false);
    assert.ok(kit.until(() => kit.cabin.shut(), cabin.CLOSING), `shut within ${cabin.CLOSING} s (ajar ${kit.report().ajar})`);
  });
}

test("the part of the Wasp's doorway that is walked through is its ladder's width, and the way round it onto the head platform is 0.2 m of sill", () => {
  const { THRESHOLD, LADDER, SILL_PLATE } = WASP;
  const [, , mid] = THRESHOLD.ship;
  const walked = walkedHalf(THRESHOLD);
  assert.ok(Math.abs(mid - walked - LADDER.z0) < 1e-9 && Math.abs(mid + walked - LADDER.z1) < 1e-9, 'the ladder, edge to edge');
  assert.ok(THRESHOLD.half > 0.4 && walked <= THRESHOLD.half, 'inside a doorway as wide as the contract asks');
  assert.ok(mid - walked - SILL_PLATE.z0 >= 0.2 - 1e-9, `${(mid - walked - SILL_PLATE.z0).toFixed(2)} m of sill aft of it`);
});

test("a plain walk off the Wasp's sill, outboard and aft, reaches the wing walk", () => {
  const { SILL, WALK_Y } = WASP;
  const kit = boardShip('wasp');
  kit.cabin.rise();
  assert.ok(kit.until(() => kit.report().ajar === 1, 20), 'up from the seat, the canopy open');
  assert.ok(kit.walkTo([0.56, 0.28]), 'aft along the sill');
  assert.ok(kit.walkTo([0.88, 0.28]), `outboard onto the head platform (${kit.report().feet}, ${kit.report().where})`);
  assert.equal(kit.report().where, 'room');
  assert.ok(Math.abs(kit.report().feet[1] - SILL) < 0.01, 'still at the sill');
  assert.ok(kit.walkTo([0.92, 0.02]) && kit.walkTo([1.05, -0.45]), 'down aft onto the strake');
  assert.equal(kit.report().where, 'room');
  assert.ok(Math.abs(kit.report().feet[1] - WALK_Y) < 0.01, `on the wing walk (${kit.report().feet})`);
  // And the ladder is still the way out: through the doorway, onto the porch.
  assert.ok(kit.walkTo([0.92, 0.02]) && kit.walkTo([0.88, 0.28]) && kit.walkTo([0.56, 0.68]), 'back onto the sill');
  kit.walkTo([1.6, 0.68], { tol: 0.1 });
  assert.equal(kit.report().where, 'porch', 'out over the ladder');
});
