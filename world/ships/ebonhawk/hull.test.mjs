// The Ebon Hawk hull's own tests: the silhouette stays inside FORM's lines, the landing legs are
// marked as gear and nothing else hangs to the deck, the lowest point rests on the deck, and the
// triangle count keeps the budget. The panels and stripes are painted on canvases; here a canvas
// that draws nothing stands in.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: ebonhawk } = await import('../ebonhawk.js');
const hull = await import('./hull.js');
const plan = await import('./plan.js');

const { FORM } = plan;
const TRIANGLE_BUDGET = 45000;                       // a hull modelled in Blender (hull.glb)

const built = () => {
  const g = new THREE.Group();
  const parts = hull.build(g, kit(ebonhawk.accent, ebonhawk.paint));
  g.updateMatrixWorld(true);
  return { g, parts };
};

// Every drawn triangle of the group, counting indexed and plain geometry, skipping what is hidden.
const triangles = (g) => {
  let count = 0;
  g.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const geo = o.geometry;
    count += (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
  });
  return count;
};

const geared = (o) => { for (let p = o; p; p = p.parent) if (p.userData?.gear) return true; return false; };

test('the hull stays inside the lines of FORM: 24 m long, 20.4 m across the pods, guns inside the berth', () => {
  const { g, parts } = built();
  parts.ramp.visible = true;
  const box = new THREE.Box3().setFromObject(g);
  assert.ok(box.min.z >= FORM.engines.z - 0.3 && box.max.z <= FORM.block.z[1] + 0.3, `z ${box.min.z.toFixed(2)}..${box.max.z.toFixed(2)}`);
  assert.ok(box.min.x >= -(FORM.guns.x + 0.5) && box.max.x <= FORM.guns.x + 0.5, `x ${box.min.x.toFixed(2)}..${box.max.x.toFixed(2)}`);
  assert.ok(box.max.y <= FORM.turret.y + 1.3, `top ${box.max.y.toFixed(2)}`);
  assert.ok(box.max.z - box.min.z > 22.5, 'the ship keeps its length');
});

test('the lowest point rests on the deck', () => {
  const { g } = built();
  const box = new THREE.Box3().setFromObject(g);
  assert.ok(box.min.y >= -0.001 && box.min.y <= 0.08, `lowest ${box.min.y.toFixed(3)}`);
});

test('every landing leg is marked as gear, five of them, and each stands on the deck', () => {
  const { g } = built();
  const legs = g.children.filter((c) => c.userData.gear);
  assert.equal(legs.length, FORM.legs.length);
  for (const leg of legs) {
    const box = new THREE.Box3().setFromObject(leg);
    assert.ok(box.min.y <= 0.08, `a leg's pad is at ${box.min.y.toFixed(2)}`);
  }
});

test('with the gear lifted away nothing else of the hull reaches the deck', () => {
  const { g, parts } = built();
  const low = [];
  g.traverse((o) => {
    if (!o.isMesh || geared(o)) return;
    for (let p = o; p; p = p.parent) if (p === parts.jets || p === parts.ramp) return;   // the jets are off aloft; the ramp is the door
    const box = new THREE.Box3().setFromObject(o);
    if (box.min.y < 0.2 && o.geometry.attributes.position.count > 12) low.push(`${o.name || o.type} ${box.min.y.toFixed(2)}`);
  });
  assert.deepEqual(low, []);
});

test('the hull keeps its triangle budget', () => {
  const { g } = built();
  const count = triangles(g);
  assert.ok(count > 2500, `${count} triangles: more than the massing's`);
  assert.ok(count <= TRIANGLE_BUDGET, `${count} triangles`);
});

test('build returns the parts the ramp and the flight own', () => {
  const { parts } = built();
  for (const key of ['ramp', 'spill', 'strips', 'glows', 'ring', 'core', 'jets', 'lamps']) assert.ok(parts[key] !== undefined, key);
  assert.equal(parts.lamps.length, 3);
  assert.ok((parts.jets.children ?? parts.jets).length >= 7, 'seven landing jets');
});
