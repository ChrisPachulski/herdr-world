// The hull's own tests (hull.js): the body keeps to its share and builds only finite points, every
// pane of the glazing has its glass over a cut skin with the mock flight deck behind it, the side
// doors step out and slide along their tracks and back, the beacon on the port fin flashes only
// while the drive runs, and the stern's flanks close down to the shut ramp's edge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The skin, the livery and the screens are drawn on canvases. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: anvil } = await import('../anvil.js');
const plan = await import('./plan.js');
const hull = await import('./hull.js');
const { stern } = await import('./ramp.js');
const { drive } = await import('./drive.js');

// The model's budget and its parts' shares, as blender/measures.py gives them; what the page adds
// over the model (markings, glows, struts, signs) spends what the shares keep back.
const MEASURES = readFileSync(new URL('./blender/measures.py', import.meta.url), 'utf8');
const BUDGET = Number(MEASURES.match(/^BUDGET = (\d+)/m)[1]);
const KEPT = BUDGET - [...MEASURES.match(/^SHARES = \{([^}]*)\}/m)[1].matchAll(/:\s*(\d+)/g)].reduce((sum, [, n]) => sum + Number(n), 0);
const modelOf = (root) => {
  let found = null;
  root.traverse((child) => {
    if (child.name === 'hull.glb') found = child;
  });
  return found;
};

const paint = () => kit(anvil.accent, anvil.paint);
const triangles = (root) => {
  let count = 0;
  root.traverse((child) => {
    if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
};
const built = () => {
  const g = new THREE.Group();
  const parts = hull.build(g, paint());
  g.updateMatrixWorld(true);
  return { g, parts };
};
const inThrough = (object) => {
  for (let at = object; at; at = at.parent) if (at.name === 'anvil-through') return true;
  return false;
};
// What a ray from `from` along `way` meets on the hull, nearest first, sprites left out.
const along = (g, from, way) => {
  const ray = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...way).normalize());
  const meshes = [];
  g.traverse((child) => {
    if (child.isMesh) meshes.push(child);
  });
  return ray.intersectObjects(meshes, false);
};
// A pane's middle on the skin and the way out of the skin there.
const paneMiddle = (pane) => {
  const points = plan.paneCorners(pane).map((p) => new THREE.Vector3(...p));
  const middle = points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).multiplyScalar(0.25);
  const normal = new THREE.Vector3().crossVectors(points[1].clone().sub(points[0]), points[3].clone().sub(points[0])).normalize();
  if (normal.dot(new THREE.Vector3(middle.x, middle.y - 2.2, 0)) < 0) normal.negate();
  return { middle, normal };
};

// Rewritten for the hull modelled in Blender: the body is the model's, its share in
// blender/measures.py; what hull.js lays over it (the livery, the glows) keeps to the share kept back.
test("the body keeps to its own share of the hull's triangles", () => {
  const { g } = built();
  const model = triangles(modelOf(g));
  assert.ok(triangles(g) - model <= KEPT, `the page adds ${triangles(g) - model}`);
  assert.ok(triangles(g) <= BUDGET, `the hull has ${triangles(g)}`);
});

test('every point, normal and texture place the hull builds is a finite number', () => {
  const { g } = built();
  g.traverse((child) => {
    if (!child.isMesh) return;
    for (const name of ['position', 'normal', 'uv']) {
      const values = child.geometry.attributes[name]?.array ?? [];
      assert.ok(values.every(Number.isFinite), `${child.name} has a ${name} that is not a number`);
    }
  });
});

test('every pane of the glazing is glass seen from outside, the skin under it cut away', () => {
  const { g } = built();
  for (const pane of plan.GLAZING) {
    const { middle, normal } = paneMiddle(pane);
    const hits = along(g, middle.clone().addScaledVector(normal, 0.6).toArray(), normal.clone().negate().toArray());
    assert.ok(hits.length, `nothing meets a ray into ${pane.id}`);
    assert.equal(hits[0].object.name, 'anvil-hull-glass', `${pane.id} shows ${hits[0].object.name} first`);
    const skin = hits.find((hit) => hit.distance < hits[0].distance + 0.1 && /anvil-hull-(hull|plate)$/.test(hit.object.name));
    assert.equal(skin, undefined, `${pane.id} has the skin left behind its glass`);
  }
});

test('through the windscreen from outside the mock flight deck is seen, and it sits inside the nose', () => {
  const { g, parts } = built();
  for (const pane of plan.GLAZING.filter(({ id }) => id.startsWith('screen-'))) {
    const { middle, normal } = paneMiddle(pane);
    const hits = along(g, middle.clone().addScaledVector(normal, 0.6).toArray(), normal.clone().negate().toArray());
    const behind = hits.find((hit) => hit.object.name !== 'anvil-hull-glass');
    assert.ok(behind && inThrough(behind.object), `behind ${pane.id} is ${behind?.object.name}`);
  }
  const box = new THREE.Box3().setFromObject(parts.through);
  assert.ok(box.min.z >= plan.BULKHEAD - 0.05, `the mock deck reaches aft to z ${box.min.z.toFixed(2)}`);
  assert.ok(box.max.z <= plan.NOSE_TIP[2], `the mock deck reaches forward to z ${box.max.z.toFixed(2)}`);
});

test('each side door steps out of its frame, slides along its track, and shuts back into its frame', () => {
  const { parts } = built();
  assert.deepEqual(Object.keys(parts.doors).sort(), Object.keys(plan.DOORS).sort());
  hull.slideDoors(parts, { crew: 1, jump: 1 });
  for (const [name, leaf] of Object.entries(parts.doors)) {
    const door = plan.DOORS[name];
    const { out, along: slid } = plan.slideOf(1);
    assert.ok(Math.abs(leaf.position.x - door.side * out) < 1e-9, `${name} stands out ${leaf.position.x}`);
    assert.ok(Math.abs(leaf.position.z - door.way * slid) < 1e-9, `${name} slid ${leaf.position.z}`);
  }
  hull.slideDoors(parts, { crew: 0.1 });
  assert.ok(Math.abs(parts.doors.crew.position.z) < 1e-9 && Math.abs(parts.doors.crew.position.x) > 0, 'part open, the crew door steps out before it slides');
  hull.slideDoors(parts, {});
  for (const leaf of Object.values(parts.doors)) assert.ok(leaf.position.length() < 1e-9);
});

test('the beacon on the port fin stays dark on the berth and flashes while the drive runs', () => {
  const { parts } = built();
  const { lens, halo } = parts.beacon;
  assert.ok(lens.position.x > 0 && lens.position.y > 6, 'the beacon is on the port fin, at its tip');
  const times = Array.from({ length: 40 }, (_, i) => i * 0.05);
  for (const t of times) {
    hull.lamps(parts, t, { phase: 'docked' });
    assert.equal(halo.visible, false);
  }
  const lit = times.map((t) => {
    hull.lamps(parts, t, { phase: 'boost' });
    return halo.visible;
  });
  assert.ok(lit.includes(true) && lit.includes(false), 'running, the beacon flashes');
});

test("the stern's flanks close down to the shut ramp's edge on both sides", () => {
  const { g } = built();
  for (const z of [-5.8, -6.8, -7.8]) {
    const y = plan.rampLine(z) + 0.08;
    for (const side of [-1, 1]) {
      const hits = along(g, [side * 6, y, z], [-side, 0, 0]);
      assert.ok(hits.length && Math.abs(hits[0].point.x) <= plan.RAMP.wide / 2 + 1.2, `at z ${z} on side ${side} the ray finds ${hits[0]?.object.name ?? 'nothing'}`);
    }
  }
});
