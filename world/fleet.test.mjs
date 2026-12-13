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
