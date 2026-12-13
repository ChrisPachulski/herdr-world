// Checks on tinting the terrace (deck.js tint): when only the machines' colours, names or states
// change, the terrace is changed in place to what dress would have built, and nothing of a machine
// whose state stayed is built again or disposed. fleet.test.mjs checks the fleet choosing tint
// or dress (fleet.js redress).
//
//   node --test world/deck.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// The signs and plates are drawn on canvases. Here each canvas keeps a running hash of what was
// drawn on it ("ink"), so a texture drawn in another colour or with other words tells.
const mix = (h, words) => {
  for (let i = 0; i < words.length; i += 1) h = Math.imul(h ^ words.charCodeAt(i), 16777619) >>> 0;
  return h;
};
function canvas() {
  const sheet = { width: 0, height: 0, style: {}, ink: 2166136261 };
  const kept = {};
  const pen = new Proxy(kept, {
    get: (store, key) => {
      if (key === 'measureText') return (words) => ({ width: String(words).length * 50 });
      if (key === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
      if (key === 'canvas') return sheet;
      if (key in store) return store[key];
      return (...args) => {
        sheet.ink = mix(sheet.ink, String(key) + '(' + args.map(String).join(',') + ')');
        return { addColorStop: (...stop) => { sheet.ink = mix(sheet.ink, 'stop' + stop.join(',')); } };
      };
    },
    set: (store, key, value) => {
      store[key] = value;
      sheet.ink = mix(sheet.ink, String(key) + '=' + String(value));
      return true;
    },
  });
  sheet.getContext = () => pen;
  return sheet;
}
globalThis.document = { createElement: () => canvas(), addEventListener() {} };
globalThis.window = { addEventListener() {}, innerWidth: 1280, innerHeight: 800, location: { search: '' } };
const { THREE } = await import('../storyboard/rig.js');
await import('./bays.js');                          // first: baykit.js and deck.js import each other
const { buildDeck } = await import('./deck.js');
const { planBowl, ORDER } = await import('./bowl.js');

// Five machines, three ships each, every hull the same size: the layout is the deck's, not the ships'.
const foot = () => ({ minX: -5, maxX: 5, minZ: -8, maxZ: 8, top: 4, below: 0 });
const plan = planBowl(ORDER.map((slot, i) => ({ id: 'm' + i, slot, ships: ['s' + i + 'a', 's' + i + 'b', 's' + i + 'c'] })), foot);
const ACCENTS = ['#3FA9F5', '#F5A623', '#7ED321', '#BD10E0', '#50E3C2'];
const base = plan.wedges.map((wedge, i) => ({ ...wedge, accent: ACCENTS[i], name: 'Machine ' + i, lit: true, hot: false }));
const change = (wedges, i, what) => wedges.map((wedge, k) => (k === i ? { ...wedge, ...what } : wedge));

// The terrace: the last thing dress adds to the scene.
const terraceOf = (scene) => scene.children[scene.children.length - 1];

// The terrace as short lines, one per mesh: its place in the tree, its type and name, its
// geometry's corners, each material's colour, opacity, see-through and what is drawn on its map,
// whether it is drawn, and where it stands. And the lamps over the wedges.
function summary(deck, scene) {
  const lines = [];
  const walk = (object, path) => {
    if (object.isMesh) {
      const materials = [].concat(object.material);
      const looks = materials.map((m) => [m.color ? '#' + m.color.getHexString() : '-', m.opacity, m.transparent ? 't' : 's', m.map?.image?.ink ?? '-', m.emissiveMap?.image?.ink ?? '-'].join(' '));
      const p = new THREE.Vector3();
      object.getWorldPosition(p);
      lines.push([path, object.type, object.name || '-', object.geometry.attributes.position.count, object.count ?? '', looks.join(' | '), object.visible ? 'shown' : 'hidden', p.toArray().map((v) => v.toFixed(3)).join(',')].join(' '));
    }
    object.children.forEach((child, i) => walk(child, path + '/' + i));
  };
  const terrace = terraceOf(scene);
  terrace.updateMatrixWorld(true);
  walk(terrace, '');
  lines.push('lamps ' + deck.lamps.map((lamp) => lamp.intensity).join(','));
  return lines;
}

// Two summaries the same, line by line: the first differing line is shown, never the whole.
function same(a, b, what) {
  assert.equal(a.length, b.length, what + ': as many meshes');
  const at = a.findIndex((line, i) => line !== b[i]);
  assert.equal(at, -1, at < 0 ? '' : what + ': mesh ' + at + ' differs: ' + a[at] + '  against  ' + b[at]);
}

const one = { scene: new THREE.Scene() };
one.deck = buildDeck(one.scene, null);
const other = { scene: new THREE.Scene() };
other.deck = buildDeck(other.scene, null);

// Dressed for a, then tinted for b; and dressed for b alone.
function tinted(a, b) {
  one.deck.dress(plan, a);
  const before = terraceOf(one.scene);
  one.deck.tint(b);
  assert.equal(terraceOf(one.scene), before, 'the terrace is the one that stood, not built again');
  const after = summary(one.deck, one.scene);
  other.deck.dress(plan, b);
  return [after, summary(other.deck, other.scene)];
}

const CASES = {
  'a machine stops answering': [base, change(base, 1, { lit: false })],
  'a machine starts answering': [change(base, 1, { lit: false }), base],
  'a session starts asking': [base, change(base, 2, { hot: true })],
  'the last asking session stops': [change(base, 2, { hot: true }), base],
  "a machine's colour changes": [base, change(base, 3, { accent: '#E02D2D' })],
  "a machine's name changes": [base, change(base, 4, { name: 'Renamed' })],
  'two machines change at once': [base, change(change(base, 0, { lit: false }), 3, { hot: true, accent: '#E02D2D' })],
};
for (const [what, [a, b]] of Object.entries(CASES)) {
  test('tinted when ' + what + ', the terrace is what dress would have built', () => {
    const [after, alone] = tinted(a, b);
    same(after, alone, what);
  });
}

// Every geometry, material and map under the terrace, by its mesh's place in the tree.
function objectsOf(scene) {
  const out = new Map();
  const walk = (object, path) => {
    if (object.isMesh) {
      const materials = [].concat(object.material);
      out.set(path, [object.geometry, ...materials, ...materials.flatMap((m) => [m.map, m.emissiveMap, m.roughnessMap].filter(Boolean))]);
    }
    object.children.forEach((child, i) => walk(child, path + '/' + i));
  };
  walk(terraceOf(scene), '');
  return out;
}

for (const [what, i, to] of [['a session starts asking', 2, { hot: true }], ['a machine stops answering', 1, { lit: false }], ["a machine's name changes", 4, { name: 'Renamed' }]]) {
  test('tinted when ' + what + ', nothing of the other machines is built again or disposed', () => {
    const b = change(base, i, to);
    // What the change shows: the meshes that differ between the terrace dressed for each.
    other.deck.dress(plan, base);
    const was = summary(other.deck, other.scene);
    other.deck.dress(plan, b);
    const now = summary(other.deck, other.scene);
    const moved = new Set(was.filter((line, k) => line !== now[k]).map((line) => line.split(' ')[0]));
    assert.ok(moved.size > 0 && moved.size < 60, 'the change shows on a few meshes (' + moved.size + ')');
    one.deck.dress(plan, base);
    const before = objectsOf(one.scene);
    let disposed = 0;
    let kept = 0;
    const count = () => { disposed += 1; };
    for (const [path, objects] of before) if (!moved.has(path)) for (const object of objects) object.addEventListener('dispose', count);
    one.deck.tint(b);
    const after = objectsOf(one.scene);
    assert.equal(after.size, before.size, 'as many meshes');
    for (const [path, objects] of before) {
      if (moved.has(path)) continue;
      const next = after.get(path);
      assert.ok(next && next.length === objects.length && objects.every((object, k) => object === next[k]), 'the very same geometry, materials and maps at ' + path);
      kept += 1;
    }
    for (const [, objects] of before) for (const object of objects) object.removeEventListener('dispose', count);
    assert.ok(kept > 100, 'the rest is checked (' + kept + ' meshes)');
    assert.equal(disposed, 0, 'nothing of theirs disposed');
  });
}

// Not a check: what tint saves, measured here.
test('time: dress against tint for one machine starting and stopping asking', () => {
  const median = (list) => [...list].sort((p, q) => p - q)[Math.floor(list.length / 2)];
  const dresses = [];
  const tints = [];
  const hot = change(base, 2, { hot: true });
  one.deck.dress(plan, base);
  for (let run = 0; run < 20; run += 1) {
    let t = performance.now();
    one.deck.dress(plan, run % 2 ? base : hot);
    dresses.push(performance.now() - t);
    t = performance.now();
    one.deck.tint(run % 2 ? hot : base);
    tints.push(performance.now() - t);
  }
  console.log('deck.test time: median of 20 runs, dress ' + median(dresses).toFixed(2) + ' ms, tint ' + median(tints).toFixed(3) + ' ms');
});
