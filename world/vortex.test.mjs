// Checks on the time vortex (vortex.js): the curl of light the box trails winds round the box
// and never passes into it, at any turn of the ribbon about the box.
//
//   node --test world/vortex.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// The box's signs are drawn on a canvas. Here a canvas that draws nothing stands in, as in
// world/bowl.test.mjs.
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
const { curl, reachOf } = await import('./vortex.js');

// The box centred as createVortex centres it, and its body's corners.
function centred() {
  const craft = buildShip('tardis');
  const middle = new THREE.Box3().setFromObject(craft).getCenter(new THREE.Vector3());
  craft.position.set(-middle.x, -middle.y, -middle.z);
  const pivot = new THREE.Group();
  pivot.add(craft);
  const all = new THREE.Box3().setFromObject(craft);
  return { craft, tall: all.max.y - all.min.y };
}

test('the curl keeps clear of every corner of the box, whichever way the ribbon has turned', () => {
  const { craft, tall } = centred();
  const reach = reachOf(craft);
  assert.ok(reach > 1.5 && reach < 3, `the box's corners stand ${reach.toFixed(2)} m from its middle line`);
  const ribbon = new THREE.CatmullRomCurve3(curl(tall, reach));
  const skin = tall * 0.012;
  let least = Infinity;
  for (let i = 0; i <= 400; i += 1) {
    const at = ribbon.getPoint(i / 400);
    least = Math.min(least, Math.hypot(at.x, at.z) - skin);
  }
  // The ribbon turns about the box's upright line, so a point's distance from that line is the
  // same at every turn: clear of the farthest corner here is clear of every face at any turn.
  assert.ok(least > reach + 0.2, `the ribbon's skin comes within ${(least - reach).toFixed(2)} m of the corners`);
});
