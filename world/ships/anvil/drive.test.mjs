// Anvil's drive and gear (drive.js): the pods' budget, their tilt and spool, the nav lamps by side,
// the three legs with their twin wheels on the deck, the bay doors following the legs as they fold,
// and the ground wash.
import test from 'node:test';
import assert from 'node:assert/strict';

// The nacelle's paint and the stencil are drawn on canvases. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { drive, tilt, spool } = await import('./drive.js');
const { PAINT, ACCENT } = await import('./hull.js');
const plan = await import('./plan.js');

const built = () => {
  const g = new THREE.Group();
  const parts = drive(g, kit(ACCENT, PAINT));
  g.updateMatrixWorld(true);
  return { g, parts };
};
const world = (object, local = [0, 0, 0]) => {
  object.updateWorldMatrix(true, false);
  return new THREE.Vector3(...local).applyMatrix4(object.matrixWorld);
};
const triangles = (root) => {
  let count = 0;
  root.traverse((child) => {
    if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
};

test('the drive keeps to its share of the hull', () => {
  const { g } = built();
  assert.ok(triangles(g) <= plan.HULL_BUDGET.drive, `the drive has ${triangles(g)}`);
});

test('the pods stand on end, intake up and nozzle down, and lie level with the intake forward', () => {
  const { parts } = built();
  for (const { pod } of parts.pods) {
    tilt(parts, plan.POD.up);
    const [intake, nozzle] = [world(pod, [0, 0, plan.POD.fore]), world(pod, [0, 0, -plan.POD.aft])];
    assert.ok(intake.y > plan.POD.y + 1.4 && nozzle.y < plan.POD.y - 2.5, `on end the intake is at y ${intake.y.toFixed(2)}`);
    assert.ok(nozzle.y > 1.0, 'standing on end the nozzle clears the deck');
    tilt(parts, 0);
    const ahead = world(pod, [0, 0, plan.POD.fore]);
    assert.ok(Math.abs(ahead.y - plan.POD.y) < 1e-6 && ahead.z > plan.POD.z + 1.4, 'level, the intake looks forward');
  }
});

test('parked the pods are dark and still; spooled up the fans turn, the throats glow and the plumes grow aft from the nozzles', () => {
  const { parts } = built();
  spool(parts, 0, 5);
  for (const { plume, core, light, fan, hot } of parts.pods) {
    assert.ok(!plume.visible && !core.visible && !light.visible);
    assert.equal(Math.abs(fan.rotation.z), 0);
    assert.ok(hot.material.color.getHSL({}).l < 0.1, 'the throat is dark');
  }
  spool(parts, 0.5, 2);
  const half = parts.pods.map(({ plume }) => plume.scale.y);
  spool(parts, 1, 2.05);
  const [port, starboard] = parts.pods;
  assert.ok(port.fan.rotation.z !== 0 && Math.sign(port.fan.rotation.z) === -Math.sign(starboard.fan.rotation.z), 'the fans turn, each its own way');
  parts.pods.forEach(({ plume, core, light, hot, pod }, i) => {
    assert.ok(plume.visible && core.visible && light.visible);
    assert.ok(plume.scale.y > half[i], 'the plume grows with the level');
    assert.ok(hot.material.color.getHSL({}).l > 0.6, 'the throat glows');
    tilt(parts, 0);
    const base = world(plume);
    const tip = world(plume, [0, 3.2, 0]);
    const nozzle = world(pod, [0, 0, -plan.POD.aft]);
    assert.ok(base.distanceTo(nozzle) < 0.05, `the plume sits on the nozzle, ${base.distanceTo(nozzle).toFixed(2)} off`);
    assert.ok(tip.z < base.z - 2, 'and reaches aft');
  });
});

test('the nav lamps are red on the port pod and green on the starboard, on the outer faces, on end and level', () => {
  const { g, parts } = built();
  const lamps = () => {
    g.updateMatrixWorld(true);
    const found = {};
    g.traverse((child) => {
      if (child.isMesh && child.material.isMeshBasicMaterial) found[child.material.color.getHexString()] = world(child);
    });
    return found;
  };
  for (const angle of [plan.POD.up, 0]) {
    tilt(parts, angle);
    const found = lamps();
    assert.ok(found.ff4b3e.x > plan.POD.x, 'red outboard of the port pod');
    assert.ok(found['52ff8a'].x < -plan.POD.x, 'green outboard of the starboard pod');
  }
});

test('BEWARE OF BLAST is on each pod, outboard and upright as the pod stands on end', () => {
  const { parts } = built();
  tilt(parts, plan.POD.up);
  for (const { pod, side } of parts.pods) {
    const plate = pod.getObjectByName(`${pod.name}-stencil`);
    assert.ok(plate, `${pod.name} has its stencil`);
    const at = world(plate);
    const up = world(plate, [0, 1, 0]).sub(at);
    const out = world(plate, [0, 0, 1]).sub(at);
    assert.ok(side * at.x > plan.POD.x + 0.85, 'on the outer face');
    assert.ok(up.y > 0.95, 'its lettering upright');
    assert.ok(side * out.x > 0.95, 'facing out');
  }
});

test('three legs, each folding into a point in the hull, stand on twin wheels on the deck', () => {
  const { g, parts } = built();
  const legs = [];
  g.traverse((child) => {
    if (child.userData.gear) legs.push(child);
  });
  assert.equal(legs.length, 3);
  assert.equal(parts.gear.length, 3);
  const spots = [plan.GEAR.nose, ...plan.GEAR.main];
  for (const [i, leg] of legs.entries()) {
    const { into } = leg.userData.gear;
    const [x, z] = spots[i];
    assert.ok(Math.abs(into[0] - x) < 1e-9, 'it folds in line with itself');
    assert.ok(into[2] < z - 0.2 && into[2] > z - 0.6, `it folds aft and up into its bay, ${(z - into[2]).toFixed(2)} aft`);
    const hinges = parts.gear[i].doors.map(({ door }) => world(door.parent));
    assert.ok(hinges.every((hinge) => Math.abs(hinge.z - into[2]) < 0.1), 'its doors are on the bay it folds into');
    const box = new THREE.Box3().setFromObject(leg);
    assert.ok(Math.abs(box.min.y) < 0.01, `its wheels stand on the deck, at y ${box.min.y.toFixed(3)}`);
    assert.ok(into[1] > box.max.y - 0.05, 'what it folds into is inside the hull, above the leg');
    const tyres = leg.children.find((child) => child.name.endsWith('-tyre'));
    const halves = new THREE.Box3().setFromObject(tyres);
    assert.ok(halves.max.x - halves.min.x > 0.5, 'two wheels side by side');
  }
});

test('the bay doors hang open while the legs are out, shut as they fold in, and open again as they come down', () => {
  const { g, parts } = built();
  const lowest = () => {
    g.updateMatrixWorld(true);
    let low = Infinity;
    for (const { doors } of parts.gear) for (const { door } of doors) low = Math.min(low, new THREE.Box3().setFromObject(door).min.y);
    return low;
  };
  const fold = (left) => {
    for (const { leg } of parts.gear) {
      leg.scale.setScalar(Math.max(left, 0.001));
      leg.visible = left > 0.03;
    }
    spool(parts, 0.5, 1);
  };
  fold(1);
  for (const { doors } of parts.gear) for (const { door } of doors) assert.ok(Math.abs(door.rotation.z) > 1.2, 'down and locked, the doors hang open');
  assert.ok(lowest() > 0.2, `open, the doors clear the deck at y ${lowest().toFixed(2)}`);
  fold(0);
  for (const { doors } of parts.gear) for (const { door } of doors) assert.equal(Math.abs(door.rotation.z), 0);
  assert.ok(lowest() > plan.SPONSON.low - 0.06, 'stowed, nothing hangs below the belly');
  fold(0.6);
  for (const { doors } of parts.gear) for (const { door } of doors) assert.ok(Math.abs(door.rotation.z) > 1.2, 'coming down, the doors are open');
});

test('the ground wash shows only while she blows dust off the deck, and hidden keeps to the berth', () => {
  const { parts } = built();
  spool(parts, 0.8, 3, 0);
  assert.ok(!parts.wash.visible && !parts.swirl.visible);
  assert.equal(parts.wash.scale.x, 1);
  spool(parts, 0.8, 3, 0.7);
  assert.ok(parts.wash.visible && parts.swirl.visible);
  assert.ok(parts.wash.material.opacity > 0.3);
});
