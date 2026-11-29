// Checks on the hall's ships (fleet.js) for a machine that is not answering: its ships stay on
// their berths, dark, rather than vanishing, and light up again in place when it answers.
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
const { wanted, darken } = await import('./fleet.js');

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
