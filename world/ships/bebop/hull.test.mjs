// The hull's own tests (hull.js): its moving parts, what it stands on, the dock stair's treads and the
// glass bay, each against the measurement plan.js gives for it.
import test from 'node:test';
import assert from 'node:assert/strict';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const hull = await import('./hull.js');
const plan = await import('./plan.js');
const paint = () => kit(hull.ACCENT, hull.PAINT);

function built() {
  const g = new THREE.Group();
  const parts = hull.build(g, paint());
  g.updateMatrixWorld(true);
  return { g, parts };
}

// Every point of a mesh's geometry, in the hull's coordinates.
function points(object) {
  const p = object.geometry.attributes.position;
  return Array.from({ length: p.count }, (_, i) => new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(object.matrixWorld));
}

test('the gate rolls up into its housing and comes down whole again, the hollow behind it shown only while shut', () => {
  const { parts } = built();
  const slats = parts.gate.userData.slats;
  assert.equal(slats.length, hull.GATE.slats);
  hull.doors(1, parts);
  assert.ok(slats.every((slat) => !slat.visible) && !parts.hollow.visible);
  hull.doors(0.5, parts);
  assert.ok(slats.some((slat) => slat.visible) && slats.some((slat) => !slat.visible));
  hull.doors(0, parts);
  assert.ok(slats.every((slat) => slat.visible && Math.abs(slat.scale.y - 1) < 1e-9) && parts.hollow.visible);
});

test('she has no legs: nothing folds away, and the cradles and the dock stair are ground equipment', () => {
  const { g, parts } = built();
  const gear = [];
  g.traverse((child) => {
    if (child.userData.gear) gear.push(child.name);
  });
  assert.deepEqual(gear, []);
  assert.ok(parts.dock.userData.ground && parts.cradles.userData.ground);
});

test('each tread of the dock stair stands at the height dockY gives over its run, the platform at the deck', () => {
  const { parts } = built();
  const solid = [];
  parts.dock.traverse((child) => {
    if (child.isMesh) solid.push(child);
  });
  const caster = new THREE.Raycaster();
  const x = (plan.DOCK.x[0] + plan.DOCK.x[1]) / 2;
  const heights = [];
  for (let k = 0; k < plan.DOCK.risers; k += 1) {
    for (const f of [0.25, 0.5, 0.75]) {
      const z = plan.DOCK.foot - (k + f) * plan.DOCK.run;
      caster.set(new THREE.Vector3(x, 10, z), new THREE.Vector3(0, -1, 0));
      const hit = caster.intersectObjects(solid, false)[0];
      assert.ok(hit, `a tread under z ${z.toFixed(2)}`);
      assert.ok(Math.abs(hit.point.y - plan.dockY(z)) < 1e-4, `the tread at z ${z.toFixed(2)} is at ${hit.point.y.toFixed(3)}, dockY ${plan.dockY(z).toFixed(3)}`);
      heights.push(hit.point.y);
    }
  }
  assert.ok(Math.abs(heights.at(-1) - plan.DECK) < 1e-4);
  const top = (plan.DOCK.top.z[0] + plan.DOCK.top.z[1]) / 2;
  caster.set(new THREE.Vector3((plan.DOCK.top.x[0] + plan.DOCK.top.x[1]) / 2, 10, top), new THREE.Vector3(0, -1, 0));
  const platform = caster.intersectObjects(solid, false)[0];
  assert.ok(platform && platform.point.y >= plan.DECK && platform.point.y - plan.DECK < 0.05);
});

test('at a burn the nozzles glow and long white beams run aft; on the berth they are cold and drawn in', () => {
  const { g, parts } = built();
  const beams = parts.nozzles.beams;
  assert.equal(beams.length, 2 * plan.NOZZLES.length);
  hull.drive(parts, { phase: 'jump' }, 0);
  g.updateMatrixWorld(true);
  assert.ok(beams.every((beam) => beam.visible && beam.scale.z >= hull.BEAM_LONG * 0.99));
  const hot = parts.nozzles.material.color;
  assert.ok(Math.min(hot.r, hot.g, hot.b) > 0.85, 'the cores are white-hot');
  const aft = Math.min(...beams.flatMap((beam) => points(beam).map((p) => p.z)));
  assert.ok(aft < plan.STERN - hull.BEAM_LONG * 0.9, 'the beams reach far aft');
  hull.drive(parts, { phase: 'docked' }, 0);
  g.updateMatrixWorld(true);
  assert.ok(beams.every((beam) => !beam.visible));
  const cold = parts.nozzles.material.color;
  assert.ok(Math.max(cold.r, cold.g, cold.b) < 0.15, 'the cores are dark');
  const bounds = new THREE.Box3().expandByObject(g);
  assert.ok(bounds.min.z >= plan.STERN - 0.2, `nothing reaches aft of the lips on the berth (${bounds.min.z.toFixed(2)})`);
});

test('the glass bay has the three panes plan.js gives, the middle one notched down to BAY.notch', () => {
  const { parts } = built();
  assert.equal(parts.panes.length, plan.HULL_PANES.length);
  const near = (list, q) => list.some((p) => p.distanceTo(new THREE.Vector3(...q)) < 1e-4);
  parts.panes.forEach((pane, i) => {
    const corners = points(pane);
    for (const q of plan.PANES[i].map(plan.toShip)) assert.ok(near(corners, q), `pane ${i} has its corner ${q.map((v) => v.toFixed(2)).join(', ')}`);
  });
  const notch = plan.BAY_NOTCH.length ? plan.toShip(plan.BAY_NOTCH) : null;
  assert.ok(near(points(parts.panes[1]), notch), 'the middle pane comes down to the notch');
  assert.ok(!near(points(parts.panes[0]), notch) && !near(points(parts.panes[2]), notch));
});
