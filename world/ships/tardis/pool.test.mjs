// The pool: wherever the water can be swum no drawn face comes near enough to be seen through, the band
// of its floor that is waded is the floor that is drawn, and what lives in the drain is as shy as it should be.
import test from 'node:test';
import assert from 'node:assert/strict';

const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => { kept[key] = value; return true; },
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
const { THREE } = await import('../../../storyboard/rig.js');
const { build, shyness } = await import('./areas/depths.js');
const { PLAN, POOL, BATH, GROTTO, LEVEL } = await import('./plan.js');
const { cellsAt } = await import('../../swim.js');
const water = PLAN.areas.find((area) => area.water).water;
const room = new THREE.Group();
const depths = build(room, { water: { soak: (material) => material }, plain: false, tileRelief: () => null });
room.updateMatrixWorld(true);

// Every triangle that stands still under the water, by quarter-metre cells.
const cells = new Map();
const small = new Set([depths.shy, depths.toy, depths.lost]);
room.traverse((mesh) => {
  if (!mesh.isMesh) return;
  for (let up = mesh; up; up = up.parent) if (small.has(up) || up.name === 'tardis-pool-wishes') return;
  const { position } = mesh.geometry.attributes;
  const index = mesh.geometry.index;
  for (let i = 0; i < (index ? index.count : position.count); i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld));
    const triangle = new THREE.Triangle(a, b, c);
    const box = new THREE.Box3().setFromPoints([a, b, c]);
    for (let x = Math.floor(box.min.x * 4); x <= Math.floor(box.max.x * 4); x += 1) for (let y = Math.floor(box.min.y * 4); y <= Math.floor(box.max.y * 4); y += 1) for (let z = Math.floor(box.min.z * 4); z <= Math.floor(box.max.z * 4); z += 1) {
      const key = `${x},${y},${z}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(triangle);
    }
  }
});
const nearest = (eye, reach) => {
  let least = Infinity;
  const at = new THREE.Vector3();
  for (let x = Math.floor((eye.x - reach) * 4); x <= Math.floor((eye.x + reach) * 4); x += 1) for (let y = Math.floor((eye.y - reach) * 4); y <= Math.floor((eye.y + reach) * 4); y += 1) for (let z = Math.floor((eye.z - reach) * 4); z <= Math.floor((eye.z + reach) * 4); z += 1) {
    for (const triangle of cells.get(`${x},${y},${z}`) ?? []) least = Math.min(least, triangle.closestPointToPoint(eye, at).distanceTo(eye));
  }
  return least;
};

test('wherever the eye can swim, no drawn face comes within 17 cm of it', () => {
  const [cx, cz] = POOL.water.at;
  const near = [];
  let count = 0;
  for (let x = cx - 5; x < cx + 6 + GROTTO.r * 2; x += 0.21) for (let z = cz - 4; z < cz + 4; z += 0.21) {
    for (const { cell, lo, hi } of cellsAt(water, x, z)) {
      const block = (water.blocks ?? []).some((b) => Math.abs(x - b.at[0]) <= b.half[0] && Math.abs(z - b.at[1]) <= b.half[1]);
      if (block) continue;
      const top = cell.open ? BATH.surface + 0.1 : hi;
      for (const y of [lo, (lo + top) / 2, top]) {
        if (top <= lo) continue;
        count += 1;
        const d = nearest(new THREE.Vector3(x, y, z), 0.18);
        if (d < 0.17) near.push(`(${(x - cx).toFixed(2)}, ${(y - LEVEL).toFixed(2)}, ${(z - cz).toFixed(2)}) ${d.toFixed(3)} m`);
      }
    }
  }
  assert.ok(count > 4000);
  assert.deepEqual(near.slice(0, 8), [], `${near.length} of ${count} too near`);
});

test('what lives in the drain comes out for whoever keeps still, and is gone when they rush it', () => {
  const it = { calm: 0, out: 0 };
  const wait = (seconds, look) => { for (let t = 0; t < seconds; t += 1 / 60) shyness(it, 1 / 60, look); return it.out; };
  assert.ok(wait(2, { far: 2, pace: 0 }) < 0.01, 'not at once');
  assert.ok(wait(12, { far: 2, pace: 0.1 }) > 0.9, 'out in a while');
  assert.ok(wait(0.5, { far: 2, pace: 2.5 }) < 0.05, 'gone at a rush');
  assert.ok(wait(20, { far: 0.5, pace: 0 }) < 0.01, 'and not with a face over the drain');
});
