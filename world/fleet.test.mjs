// Checks on the hall's ships (fleet.js) for a machine that is not answering: its ships stay on
// their berths, dark, rather than vanishing, and light up again in place when it answers. And on
// the fleet dressing the deck again only when the layout moved, tinting it when only a machine's
// colour, name or state changed (fleet.js redress).
//
//   node --test world/fleet.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// The hull lettering and signs are drawn on a canvas. Here a canvas that draws nothing stands
// in, as in world/bowl.test.mjs.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
const { THREE } = await import('../storyboard/rig.js');
const { buildShip } = await import('./ships/index.js');
const { wanted, darken, createFleet } = await import('./fleet.js');

// 2026-11-28: eight ships held by machines that were not answering were drawn nowhere.
test('a machine that is not answering still wants its ships on the berths they hold', () => {
  const machine = {
    id: 'studio',
    online: false,
    workspaces: [
      { id: 'w1', ship: 'tie', slot: 2, agents: [] },
      { id: 'w2', ship: 'bebop', slot: 5, agents: [] },
      { id: 'w3', ship: 'tie', slot: 2, agents: [] },
      { id: 'w4', ship: 'no-such-ship', slot: 1, agents: [] },
    ],
  };
  assert.deepEqual([...wanted(machine)], [['tie', 2], ['bebop', 5]]);
  assert.deepEqual([...wanted({ ...machine, online: true })], [...wanted(machine)], 'a ship stands on the same berth lit or dark');
});

// What a ship gives off: its glows and lights, and its materials drawn at full light or glowing.
function lights(craft) {
  const out = { sprites: 0, lights: 0, bright: 0 };
  craft.traverse((child) => {
    if (child.isSprite && child.visible) out.sprites += 1;
    if (child.isLight && child.intensity > 0) out.lights += 1;
    if (!child.isMesh) return;
    for (const material of [].concat(child.material)) {
      if (material.isMeshBasicMaterial && Math.max(material.color.r, material.color.g, material.color.b) > 0.1) out.bright += 1;
      if (material.emissive && material.emissiveIntensity > 0 && (material.emissiveMap || material.emissive.getHex() !== 0)) out.bright += 1;
    }
  });
  return out;
}

for (const id of ['falcon', 'tie', 'enterprise']) {
  test(`${id} stands dark with its lights out, and lights up again as it was`, () => {
    const craft = buildShip(id);
    const before = new Map();
    craft.traverse((child) => before.set(child, child.material));
    const lit = lights(craft);
    assert.ok(lit.sprites + lit.lights + lit.bright > 0, `${id} gives off no light to put out`);
    darken(craft, true);
    assert.deepEqual(lights(craft), { sprites: 0, lights: 0, bright: 0 });
    darken(craft, true);
    darken(craft, false);
    assert.deepEqual(lights(craft), lit);
    craft.traverse((child) => assert.equal(child.material, before.get(child)));
  });
}

// A state the bridge sends: machines by slot, each with its colour, name and sessions.
const machine = (id, slot, o = {}) => ({ id, slot, name: id.toUpperCase(), accent: '#33AAFF', online: true, workspaces: [], ...o });
const asking = (status) => [{ id: 'w', ship: null, slot: 0, agents: [{ key: 'k', status }] }];

test('the fleet tints the deck when only a state changes, dresses it when the layout does, and leaves it when neither', () => {
  const calls = { dress: 0, tint: 0 };
  const deck = { dress: () => { calls.dress += 1; }, tint: () => { calls.tint += 1; } };
  const fleet = createFleet(deck, () => {}, { scene: new THREE.Scene() });
  const counts = () => calls.dress + ' dress, ' + calls.tint + ' tint';
  fleet.update({ machines: [machine('a', 'hub'), machine('b', 'far-left')] });
  assert.equal(counts(), '1 dress, 0 tint', 'the first layout is dressed');
  fleet.update({ machines: [machine('a', 'hub', { workspaces: asking('working') }), machine('b', 'far-left')] });
  assert.equal(counts(), '1 dress, 0 tint', 'a session that is not asking changes nothing the deck shows');
  fleet.update({ machines: [machine('a', 'hub', { workspaces: asking('blocked') }), machine('b', 'far-left')] });
  assert.equal(counts(), '1 dress, 1 tint', 'a session asking is tinted');
  fleet.update({ machines: [machine('a', 'hub', { workspaces: asking('blocked') }), machine('b', 'far-left', { online: false })] });
  assert.equal(counts(), '1 dress, 2 tint', 'a machine going dark is tinted');
  fleet.update({ machines: [machine('a', 'hub', { workspaces: asking('blocked'), accent: '#FF0000', name: 'Other' }), machine('b', 'far-left', { online: false })] });
  assert.equal(counts(), '1 dress, 3 tint', 'a colour and a name are tinted');
  fleet.update({ machines: [machine('a', 'hub'), machine('b', 'far-left'), machine('c', 'near-left')] });
  assert.equal(counts(), '2 dress, 3 tint', 'a machine more moves the wedges: dressed');
});

// Hulls built ahead of their ships (prepare): hangar.js builds each ship's hull as its file
// arrives, and the fleet takes it when the ship stands. A fleet is made here as the hangar makes
// it, with no tow, so every ship stands at once.
const { SHIPS } = await import('./ships/index.js');

const machineOf = (id, slot, ships) => ({
  id, slot, name: id, accent: '#3399ff', online: true, source: 'test',
  workspaces: ships.map((ship, i) => ({ id: `${id}-${i}`, label: `space ${i}`, ship, agents: [{ key: `${id}:${i}`, status: 'idle', since: 0 }] })),
});
// Ten ships on three machines, the TIE fighter on two of them.
const FIRST = { machines: [machineOf('one', 'near-left', ['kestrel', 'tie', 'mule', 'lancer']), machineOf('two', 'hub', ['tie', 'halo', 'anvil']), machineOf('three', 'far-right', ['falcon', 'manta', 'wasp'])] };
// Where main stands each ship at first sight: machine, ship, x, y, z, yaw.
const MAIN = [
  ['one', 'kestrel', 23.2407, 0, -65.713, 3.9479], ['one', 'tie', 54.2, 7, -78.2415, 4.5788], ['one', 'mule', 58.9632, 7, -59.9, 4.2677], ['one', 'lancer', 33.0623, 0, -95.0232, 4.9217],
  ['two', 'tie', -13.4663, 0, -112.5012, 6.8737], ['two', 'halo', 1.6714, 7, -150.2443, 6.2563], ['two', 'anvil', 16.2057, 0, -118.372, 5.793],
  ['three', 'falcon', -62.8447, 7, -70.3852, 8.1273], ['three', 'manta', -32.3248, 0, -90.8479, 7.7661], ['three', 'wasp', -17.5285, 0, -65.7565, 8.7574],
];

function makeFleet() {
  const scene = new THREE.Scene();
  return { scene, fleet: createFleet({ dress() {}, tint() {} }, () => {}, { scene }) };
}

// Counts the hulls of a ship built from now on, at its file's own build.
function countBuilds(id) {
  const spec = SHIPS.find((ship) => ship.id === id);
  const build = spec.build;
  const count = { n: 0, stop: () => { spec.build = build; } };
  spec.build = (...args) => {
    count.n += 1;
    return build(...args);
  };
  return count;
}

function standsAsMain(fleet) {
  const berths = fleet.berths();
  assert.equal(berths.length, MAIN.length);
  for (const [machine, id, x, y, z, yaw] of MAIN) {
    const berth = berths.find((item) => item.machine === machine && item.id === id);
    assert.ok(berth, `${machine}:${id} does not stand`);
    const got = [...berth.anchor.position.toArray(), berth.anchor.rotation.y];
    [x, y, z, yaw].forEach((want, i) => assert.ok(Math.abs(got[i] - want) < 1e-3, `${machine}:${id} ${'xyzw'[i]} is ${got[i]}, main gives ${want}`));
  }
}

test('a hull built ahead is the very one its ship stands in, and is built once', () => {
  const { fleet } = makeFleet();
  const count = countBuilds('kestrel');
  try {
    const craft = fleet.prepare('kestrel', FIRST);
    assert.ok(craft, 'no hull was built ahead');
    assert.ok(craft.parent === null, 'a hull built ahead stands in no scene');
    fleet.update(FIRST);
    assert.equal(count.n, 1);
    assert.ok(fleet.berths().find((item) => item.id === 'kestrel').craft === craft, 'the ship stands in another hull');
  } finally {
    count.stop();
  }
});

test('with every hull built ahead, every ship stands where main stands it', () => {
  const { fleet } = makeFleet();
  for (const machine of FIRST.machines) for (const workspace of machine.workspaces) fleet.prepare(workspace.ship, FIRST);
  fleet.update(FIRST);
  standsAsMain(fleet);
});

test('with no hull built ahead, every ship stands where main stands it', () => {
  const { fleet } = makeFleet();
  fleet.update(FIRST);
  standsAsMain(fleet);
});

test('a ship on two machines has two hulls built ahead, each taken by one of them', () => {
  const { fleet } = makeFleet();
  const count = countBuilds('tie');
  try {
    const one = fleet.prepare('tie', FIRST);
    const two = fleet.prepare('tie', FIRST);
    assert.ok(one && two && one !== two, 'two hulls were not built');
    assert.equal(fleet.prepare('tie', FIRST), null, 'a third hull was built for two ships');
    fleet.update(FIRST);
    assert.equal(count.n, 2);
    const crafts = fleet.berths().filter((item) => item.id === 'tie').map((item) => item.craft);
    assert.equal(crafts.length, 2);
    assert.ok(crafts.includes(one) && crafts.includes(two) && crafts[0] !== crafts[1], 'the two ships do not stand in the two hulls built ahead');
  } finally {
    count.stop();
  }
});

test('a hull built ahead that the next state does not want is let go at the next update', () => {
  const { scene, fleet } = makeFleet();
  const craft = fleet.prepare('wasp', FIRST);
  assert.ok(craft, 'no hull was built ahead');
  let freed = 0;
  craft.traverse((child) => {
    if (child.isMesh) child.geometry.addEventListener('dispose', () => { freed += 1; });
  });
  const next = { machines: FIRST.machines.map((machine) => ({ ...machine, workspaces: machine.workspaces.filter((workspace) => workspace.ship !== 'wasp') })) };
  fleet.update(next);
  assert.ok(freed > 0, 'the hull was not let go');
  assert.ok(craft.parent === null);
  let found = false;
  scene.traverse((child) => { if (child === craft) found = true; });
  assert.equal(found, false, 'the hull stands in the hall');
  assert.equal(fleet.berths().some((item) => item.id === 'wasp'), false);
  assert.equal(fleet.berths().length, MAIN.length - 1);
});

test('a space on a machine not answering that changes ship leaves the old one, and the new one stands there dark', () => {
  const { fleet } = makeFleet();
  const dark = (ships) => ({ machines: [{ ...machineOf('one', 'near-left', ships), online: false }, machineOf('two', 'hub', ['halo'])] });
  fleet.update(dark(['tie', 'mule']));
  const was = fleet.berths().find((item) => item.id === 'tie');
  fleet.update(dark(['falcon', 'mule']));
  const berths = fleet.berths();
  assert.deepEqual(berths.filter((item) => item.machine === 'one').map((item) => item.id).sort(), ['falcon', 'mule']);
  assert.equal(was.craft.parent?.parent ?? null, null, 'the old ship still stands in the hall');
  assert.deepEqual(lights(berths.find((item) => item.id === 'falcon').craft), { sprites: 0, lights: 0, bright: 0 });
  assert.ok(lights(berths.find((item) => item.id === 'halo').craft).bright > 0, 'the machine that answers stays lit');
});
