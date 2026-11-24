// The stern ramp's own tests (ramp.js): the stern keeps to its share of the hull, the ramp's toe
// plates and struts follow it down, the floods come on as it opens, the room's ramp stays drawn and
// turns as the hull's does, the jump lamps and the tell-tales say what the ramp is doing, and the crew chief's
// seat can be sat in but not walked into.
import test from 'node:test';
import assert from 'node:assert/strict';

// The panels are drawn on canvases. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: anvil } = await import('../anvil.js');
const plan = await import('./plan.js');
const ramp = await import('./ramp.js');
const { standAt } = await import('../../floorplan.js');

const PLAN = anvil.interior.plan;
const paint = () => kit(anvil.accent, anvil.paint);
const triangles = (root) => {
  let count = 0;
  root.traverse((child) => {
    if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
};
const sternAt = (ajar) => {
  const g = new THREE.Group();
  const parts = ramp.stern(g, paint());
  ramp.lower(parts, ajar);
  g.updateMatrixWorld(true);
  return { g, parts };
};
const room = () => {
  const scene = new THREE.Scene();
  const parts = anvil.interior.build(scene, paint());
  return { scene, own: parts.ramp };
};

test('the stern keeps to its share of the hull', () => {
  const { g } = sternAt(0);
  assert.ok(triangles(g) <= plan.HULL_BUDGET.stern, `the stern has ${triangles(g)}`);
});

test('down, the toe plates lie flat on the deck past the lip and the struts reach from the lip to the frame', () => {
  const { parts } = sternAt(1);
  const toe = new THREE.Vector3(0, 0, -plan.RAMP.toe).applyMatrix4(parts.sternKit.toe.matrixWorld);
  assert.ok(Math.abs(toe.y) < 0.03, `the toe plates' far edge is at y ${toe.y.toFixed(3)}`);
  assert.ok(toe.z < plan.RAMP.foot - 0.25, `the toe plates reach to z ${toe.z.toFixed(2)}`);
  for (const { rod } of parts.sternKit.struts) {
    assert.ok(rod.visible);
    assert.ok(rod.position.y < 0.3, `a strut's foot is at y ${rod.position.y.toFixed(2)}`);
    assert.ok(rod.scale.y > 2, `a strut is ${rod.scale.y.toFixed(2)} m long`);
  }
  assert.ok(parts.floods.every((halo) => halo.material.opacity > 0.5));
  assert.ok(parts.sternKit.spill.visible);
});

test('shut, the struts are put away, the toe plates stand up behind the upper door and the floods are dark', () => {
  const { parts } = sternAt(0);
  assert.ok(parts.sternKit.struts.every(({ rod, sleeve }) => !rod.visible && !sleeve.visible));
  const toe = new THREE.Vector3(0, 0, -plan.RAMP.toe).applyMatrix4(parts.sternKit.toe.matrixWorld);
  assert.ok(toe.z > plan.RAMP.lip[2], `the toe plates stand forward of the lip, to z ${toe.z.toFixed(2)}`);
  assert.ok(parts.floods.every((halo) => halo.material.opacity === 0));
  assert.equal(parts.sternKit.spill.visible, false);
});

test("the room's ramp stays drawn at every opening and turns as the hull's ramp and upper door do", () => {
  const { own } = room();
  const moving = own.shut.userData.moving;
  for (const ajar of [0, 0.3, 0.7, 1]) {
    ramp.doors(ajar, own);
    assert.equal(own.shut.visible, true, `drawn at ajar ${ajar}`);
    assert.equal(moving.leaf.rotation.x, plan.rampTurn(ajar), `leaf at ajar ${ajar}`);
    assert.equal(moving.upper.rotation.x, plan.upperTurn(ajar), `upper door at ajar ${ajar}`);
  }
  ramp.idle(0, own, { ajar: 0 });
  assert.equal(own.shut.visible, true);
});

test('the jump lamps flash red while the ramp moves, show green once it is down, and both light on test', () => {
  const { own } = room();
  const [red, green] = own.jump;
  const lit = (lamp) => lamp.lit.color.equals(lamp.on);
  ramp.idle(0, own, { ajar: 0 });
  assert.ok(!lit(red) && !lit(green), 'dark with the ramp up');
  const flashes = [0, 0.34, 0.67, 1.0].map((t) => {
    ramp.idle(t, own, { ajar: 0.5 });
    return lit(red);
  });
  assert.ok(flashes.includes(true) && flashes.includes(false), 'red flashes while it moves');
  assert.ok(!lit(green));
  ramp.idle(0.34, own, { ajar: 1 });
  assert.ok(lit(green) && !lit(red), 'green once it is down');
  const test = ramp.controls.find((control) => control.id === 'ramp-jumplamps');
  test.move(1, own, { on: true, count: 1 });
  ramp.idle(0.34, own, { ajar: 0 });
  assert.ok(lit(red) && lit(green), 'both on test');
  test.move(1, own, { on: false, count: 2 });
  ramp.idle(0.34, own, { ajar: 0 });
  assert.ok(!lit(red) && !lit(green));
});

test('the ramp lever works the doors and leans with the ramp', () => {
  const lever = ramp.controls.find((control) => control.id === 'ramp-lever');
  assert.equal(lever.act, 'doors');
  const { own } = room();
  ramp.idle(0, own, { ajar: 0 });
  const up = own.lever.rotation.x;
  ramp.idle(0, own, { ajar: 1 });
  assert.ok(up > 0 && own.lever.rotation.x < 0, `the lever leans ${up.toFixed(2)} up and ${own.lever.rotation.x.toFixed(2)} down`);
});

test("the crew chief's seat is sat in at a seated height, and the feet cannot walk into it from the bay", () => {
  const chief = ramp.controls.find((control) => control.id === 'ramp-chief-seat');
  assert.equal(chief.act, 'sit');
  const [x, y, z] = chief.seat.eye;
  const under = standAt(PLAN, x, z, 0, true);
  assert.ok(under, 'the seated eye is over a floor');
  assert.ok(Math.abs(y - under.y - 1.25) < 0.01);
  assert.ok(standAt(PLAN, ...[chief.seat.stand[0], chief.seat.stand[2]], 0, true), 'standing up puts the owner on a floor');
  const [bx, bz] = plan.LAYOUT.chief.block.at;
  const [hx, hz] = plan.LAYOUT.chief.block.half;
  for (const [px, pz] of [[bx, bz - hz + 0.05], [bx + hx - 0.05, z], [bx, bz + hz - 0.05], [bx + hx - 0.05, bz + hz - 0.05]]) {
    assert.equal(standAt(PLAN, px, pz, 0, true), null, `the seat at ${px.toFixed(2)}, ${pz.toFixed(2)} cannot be stood in`);
  }
});

test('the jump lamps hang under the header inside the doorway, and every control names a part the room builds', () => {
  const { scene } = room();
  for (const control of ramp.controls) assert.ok(scene.getObjectByName(control.part), control.part);
  const { half, high } = plan.LAYOUT.frame;
  for (const [x, y] of plan.LAYOUT.jumpLamps) assert.ok(Math.abs(x) < half && y < high && y > high - 0.2, `a jump lamp at ${x}, ${y}`);
});

test("the jump lamps and the lever's quadrant stand clear of the bay's spine ducts and ribs", () => {
  const { scene } = room();
  for (const name of ['anvil-ramp-jumplamp-red', 'anvil-ramp-jumplamp-green']) {
    const lens = scene.getObjectByName(name);
    assert.ok(Math.abs(Math.abs(lens.position.x) - 0.6) > 0.15, `${name} at x ${lens.position.x.toFixed(2)}`);
    assert.ok(Math.abs(lens.position.x) < plan.LAYOUT.frame.half - 0.3);
  }
  const lever = scene.getObjectByName('anvil-ramp-lever');
  for (const rib of [-4.55, -3.8]) assert.ok(Math.abs(lever.position.z - rib) > 0.15, `the lever at z ${lever.position.z.toFixed(2)}, a rib at ${rib}`);
});
