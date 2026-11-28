// Checks on the crew gallery as bays.js builds it over the storyboard's layout: nothing it puts
// below head height stands on floor the owner may walk (bowl.js walkPlan), so the walk that
// c7f8604 opened (walker.test.mjs) is never walked through anything; and every pane the mirror
// reads is flat, faces the plaza and stands just past the gallery's face.
//
//   node --test world/bays.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// The gallery's lettering and textures are drawn on canvases; here stand-ins that do nothing.
const pen = new Proxy({}, {
  get: (kept, key) => {
    if (key === 'measureText') return (words) => ({ width: String(words).length * 50 });
    if (key === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
    if (key in kept) return kept[key];
    return () => ({ addColorStop() {} });
  },
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }), addEventListener() {} };
globalThis.window = { addEventListener() {}, innerWidth: 1280, innerHeight: 800, location: { search: '' } };
const { THREE } = await import('../storyboard/rig.js');
const { buildShip } = await import('./ships/index.js');
const B = await import('./bowl.js');
const { standAt } = await import('./floorplan.js');
const { buildBays } = await import('./bays.js');
const { mirrorReport } = await import('./mirror.js');

// The storyboard's machines and the ships docked on 2026-11-21, as world/walker.test.mjs has them.
const STORYBOARD = {
  hub: ['dodgers', 'invisiblejet'],
  'far-left': ['ranger', 'falcon'],
  'near-left': ['tardis', 'enterprise', 'endurance', 'razorcrest'],
  'far-right': ['tie'],
  'near-right': ['irongiant', 'bebop', 'rocinante', 'hailmary', 'ebonhawk'],
};
const feet = new Map();
for (const id of Object.values(STORYBOARD).flat()) {
  const craft = buildShip(id);
  craft.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(craft);
  feet.set(id, { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, top: box.max.y, below: Math.max(0, -box.min.y) });
}
const plan = B.planBowl(Object.entries(STORYBOARD).map(([slot, ships]) => ({ id: slot, slot, ships })), (id) => feet.get(id));
const walk = B.walkPlan(plan);
const root = buildBays(plan, []);
root.updateMatrixWorld(true);

const HEAD = 2.4;                                   // metres: the owner's eye is at 2.3, so nothing under this may be in the way
const PAINT = 0.06;                                 // what lies lower than this on the floor is paint, a plate or a lamp's pool

// Points along every triangle of every mesh under root, in the world: its corners, its middle
// and every "step" metres along its edges.
function* pointsOf(object, step = 0.15) {
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const along = new THREE.Vector3();
  for (const mesh of object.children.flatMap(function all(o) { return [o, ...o.children.flatMap(all)]; })) {
    if (!mesh.isMesh) continue;
    const position = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 3) {
      const at = (k) => (index ? index.getX(i + k) : i + k);
      a.fromBufferAttribute(position, at(0)).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(position, at(1)).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(position, at(2)).applyMatrix4(mesh.matrixWorld);
      if (Math.max(a.y, b.y, c.y) < PAINT || Math.min(a.y, b.y, c.y) > HEAD) continue;
      yield { mesh, p: a.clone().add(b).add(c).divideScalar(3) };
      for (const [p, q] of [[a, b], [b, c], [c, a]]) {
        const n = Math.max(1, Math.ceil(p.distanceTo(q) / step));
        for (let k = 0; k < n; k += 1) yield { mesh, p: along.lerpVectors(p, q, k / n).clone() };
      }
    }
  }
}

test('nothing in the crew gallery under head height stands on floor the owner may walk', () => {
  const found = [];
  let looked = 0;
  for (const { mesh, p } of pointsOf(root)) {
    if (p.y < PAINT || p.y > HEAD) continue;
    looked += 1;
    // Doors shut: a doorway's floor is walked only through open doors, whose leaves slide aside.
    if (standAt(walk, p.x, p.z, 0, false)) found.push({ what: mesh.material?.color?.getHexString?.() ?? '?', at: [p.x, p.y, p.z].map((v) => v.toFixed(2)).join(', ') });
  }
  assert.ok(looked > 10000, `only ${looked} points looked at: the gallery was not built`);
  const spots = [...new Set(found.map((f) => f.at.split(', ').filter((_, i) => i !== 1).join(', ')))];
  assert.deepEqual(spots.slice(0, 12), [], `${found.length} points of the gallery, at ${spots.length} places, stand where the owner walks`);
});

test('every pane the mirror reads is flat, upright and faces out of the gallery: the face\'s to the plaza, standing just past its edge; the lane ends\' across the lane', () => {
  const { panes } = mirrorReport();
  const { r0 } = B.galleryOf(plan);
  assert.ok(panes.length > 20, `only ${panes.length} panes`);
  for (const pane of panes) {
    const [x, , z] = pane.c;
    assert.ok(Math.abs(pane.n[1]) < 1e-6, 'a pane leans');
    if (Math.abs(pane.n[0]) > 0.999 && Math.abs(x) < B.STREET + 1) {
      assert.ok(pane.n[0] * x < 0, 'a lane end\'s pane faces into the gallery, not the lane');
      continue;
    }
    const out = [x, z - B.CZ];
    const r = Math.hypot(...out);
    assert.ok(r > r0 + 0.05 && r < r0 + 0.7, `a pane stands at ${r.toFixed(2)} m, not just past the plaza's edge at ${r0.toFixed(2)} m`);
    const facing = -(pane.n[0] * out[0] + pane.n[2] * out[1]) / r;
    assert.ok(facing > 0.99, `a pane faces ${facing.toFixed(3)} toward the plaza, not straight at it`);
  }
});
