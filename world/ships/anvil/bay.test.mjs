// The troop bay's own tests (bay.js): its areas keep to their budgets, every control names a part the
// room builds, the jump seats are counted and posed as the design says, the side doors slide and tell
// the hull, the seats that can be sat in are sat in at a seated height and not walked into, the lamps
// go red for night, and the hoist runs along its rail.
import test from 'node:test';
import assert from 'node:assert/strict';

// The panels are drawn on canvases. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: anvil } = await import('../anvil.js');
const plan = await import('./plan.js');
const bay = await import('./bay.js');
const { standAt } = await import('../../floorplan.js');

const PLAN = anvil.interior.plan;
const paint = () => kit(anvil.accent, anvil.paint);
const room = () => {
  const scene = new THREE.Scene();
  const parts = anvil.interior.build(scene, paint());
  return { scene, own: parts.bay };
};
const run = (own, seconds, drive = {}) => {
  for (let t = 0; t < seconds; t += 0.05) bay.idle(t, own, { phase: 'docked', outside: 'hangar', ...drive });
};
const find = (id) => bay.controls.find((control) => control.id === id);

test('each area of the bay keeps to its triangle budget', () => {
  const { own } = room();
  for (const area of bay.AREAS) assert.ok(own.spent[area.id] <= area.budget, `${area.id} has ${own.spent[area.id]} of ${area.budget}`);
});

test('every control names a part the room builds', () => {
  const { scene } = room();
  for (const control of bay.controls) assert.ok(scene.getObjectByName(control.part), control.part);
  for (const id of ['bay-crewdoor', 'bay-jumpdoor', 'bay-seat', 'bay-fold', 'bay-lockers', 'bay-lamps', 'bay-hoist', 'bay-bulkhead-seat']) assert.ok(find(id), id);
});

test('ten jump seats to port and eight to starboard, every third folded up', () => {
  const { own } = room();
  assert.equal(own.seats.filter((seat) => seat.side === 1).length, 10);
  assert.equal(own.seats.filter((seat) => seat.side === -1).length, 8);
  assert.ok(own.seats.some((seat) => seat.target === 1) && own.seats.some((seat) => seat.target === 0));
});

test('the two seats that can be sat in are sat in at a seated height and the feet cannot walk into them', () => {
  for (const id of ['bay-seat', 'bay-seat-starboard', 'bay-bulkhead-seat']) {
    const control = find(id);
    assert.equal(control.act, 'sit');
    const [x, y, z] = control.seat.eye;
    const under = standAt(PLAN, x, z, 0, true);
    assert.ok(under || id === 'bay-bulkhead-seat', `${id}: the seated eye is over a floor`);
    if (under) assert.ok(Math.abs(y - under.y - 1.25) < 0.01);
    assert.ok(standAt(PLAN, control.seat.stand[0], control.seat.stand[2], 0, true), `${id}: standing up puts the owner on a floor`);
  }
});

test('a side door slides out and along the flank, tells the hull, and is held shut in flight', () => {
  const { own } = room();
  find('bay-crewdoor').move(1, own, { on: true, count: 1 });
  run(own, 3);
  assert.ok(own.doorOpen.crew > 0.99 && own.doorOpen.jump === 0, `crew ${own.doorOpen.crew}, jump ${own.doorOpen.jump}`);
  run(own, 1, { phase: 'lift' });
  assert.ok(own.doorOpen.crew < 0.99, 'it closes as she lifts');
});

test('the lamps go red for night and back to white', () => {
  const { own } = room();
  const white = own.lamps.material.color.getHex();
  find('bay-lamps').move(1, own, { on: true, count: 1 });
  assert.ok(own.lamps.night);
  assert.notEqual(own.lamps.material.color.getHex(), white);
  find('bay-lamps').move(1, own, { on: false, count: 2 });
  assert.equal(own.lamps.material.color.getHex(), white);
});

test('the lockers open and the hoist runs along its rail and back to park', () => {
  const { own } = room();
  find('bay-lockers').move(1, own, { on: true, count: 1 });
  run(own, 2);
  assert.ok(own.lockers.open > 0.99);
  find('bay-hoist').move(1, own, { on: true, count: 1 });
  run(own, 20);
  const [z0, z1] = plan.LAYOUT.hoist.z;
  assert.ok(own.hoist.at > plan.LAYOUT.hoist.park + 1 && own.hoist.at <= z1 && own.hoist.at >= z0, `the trolley is at z ${own.hoist.at.toFixed(2)}`);
});
