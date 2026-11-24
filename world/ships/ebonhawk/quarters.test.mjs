// The quarters' own tests: the footlocker lids and what they show, the med console's kolto and
// its screen, the dorms' sloping ceilings and their three bunks under pale-blue panels, the zones'
// budgets, and the walk through all three rooms.
import test from 'node:test';
import assert from 'node:assert/strict';
import { walkedRoom } from './walkcheck.mjs';
import { standAt } from '../../floorplan.js';

// The panels and displays are drawn on canvases. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: ebonhawk } = await import('../ebonhawk.js');
const plan = await import('./plan.js');

const built = () => {
  const scene = new THREE.Scene();
  const parts = ebonhawk.interior.build(scene, kit(ebonhawk.accent, ebonhawk.paint));
  scene.updateMatrixWorld(true);
  return { scene, parts };
};

test('a footlocker lid swings up 100 degrees and shows what lies inside, the med console brings the kolto up to READY, and both go back when worked again', () => {
  const { parts } = built();
  const own = parts.quarters;
  const work = (id, on, count) => ebonhawk.interior.controls.find((control) => control.id === id).move(0, parts, { on, count });
  let t = 0;
  const run = (seconds) => {
    for (const end = t + seconds; t < end; t += 1 / 30) ebonhawk.idle(t, {}, {}, parts, { t });
  };
  run(0.1);
  assert.equal(own.chests.port.goods.visible, false);
  assert.ok(Math.abs(own.kolto.light.intensity - 0.2) < 0.02);
  assert.ok(own.vitals.key.startsWith('STANDBY'), own.vitals.key);
  work('quarters-footlocker-port', true, 1);
  work('medbay-kolto', true, 1);
  run(2.6);
  const lid = own.chests.port.hinge.rotation.x;
  assert.ok(Math.abs(lid - (100 * Math.PI) / 180) < 1e-6, `the lid stands at ${lid}`);
  assert.equal(own.chests.port.goods.visible, true);
  assert.equal(own.chests.stbd.goods.visible, false);
  assert.ok(own.kolto.light.intensity > 1.1, `the kolto light is at ${own.kolto.light.intensity}`);
  assert.ok(own.vitals.key.startsWith('READY'), own.vitals.key);
  work('quarters-footlocker-port', false, 2);
  work('medbay-kolto', false, 2);
  run(2.6);
  assert.ok(Math.abs(own.chests.port.hinge.rotation.x) < 1e-9);
  assert.equal(own.chests.port.goods.visible, false);
  assert.ok(own.vitals.key.startsWith('STANDBY'), own.vitals.key);
});

test('each dorm ceiling slopes from 2.7 m inboard to 1.95 m outboard, and three bunks along its outboard wall each lie under a pale-blue lit panel', () => {
  const { scene } = built();
  const { dorms } = plan.LAYOUT;
  const ray = new THREE.Raycaster();
  ray.camera = new THREE.PerspectiveCamera();
  const hit = (zone, from, dir) => {
    ray.set(new THREE.Vector3(...from), new THREE.Vector3(...dir));
    return ray.intersectObject(scene.getObjectByName(`zone:${zone}`), true).find((h) => h.object.visible && h.object.material.visible !== false) ?? null;
  };
  const slope = (dorms.roof[1] - dorms.roof[0]) / (dorms.port.x[1] - dorms.port.x[0]);
  for (const [zone, s] of [['portdorm', 1], ['stbddorm', -1]]) {
    // Straight up between the beams, from the aisle and from over the bunks.
    for (const x of [dorms.port.x[0] + 0.15, dorms.port.x[1] - 0.15]) {
      const want = dorms.roof[0] + slope * (x - dorms.port.x[0]);
      const up = hit(zone, [s * x, 1.0, 1.6], [0, 1, 0]);
      assert.ok(up && Math.abs(up.point.y - want) < 0.01, `${zone}: the ceiling over x ${s * x} is at ${up?.point.y.toFixed(3)}, not ${want.toFixed(3)}`);
    }
    for (const z of dorms.bunks.z) {
      // Down onto the mattress, and out at the wall over it: the panel, drawn in its pale light.
      const down = hit(zone, [s * 9.0, 1.5, z], [0, -1, 0]);
      assert.ok(down && Math.abs(down.point.y - dorms.bunks.top) < 0.02, `${zone}: the mattress at z ${z} is at ${down?.point.y.toFixed(3)}`);
      const out = hit(zone, [s * 8.6, 1.18, z], [s, 0, 0]);
      assert.ok(out?.object.material.map, `${zone}: nothing lit on the wall over the bunk at z ${z}`);
      assert.ok(Math.abs(out.point.x - s * (dorms.port.x[1] - 0.012)) < 0.02, `${zone}: the panel over z ${z} is at x ${out.point.x.toFixed(3)}`);
    }
  }
});

test('every zone of the quarters keeps to its budget and its lamps', () => {
  const { scene } = built();
  const count = (root) => {
    let n = 0;
    root.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    return n;
  };
  const lamps = (root) => {
    let n = 0;
    root.traverse((o) => { if (o.isPointLight) n += 1; });
    return n;
  };
  let all = 0;
  for (const area of plan.AREAS.quarters) {
    const zone = scene.getObjectByName(`zone:${area.zone}`);
    assert.ok(count(zone) <= area.budget, `${area.id} has ${count(zone)} triangles, over ${area.budget}`);
    assert.ok(lamps(zone) <= area.lights, `${area.id} has ${lamps(zone)} lamps, over ${area.lights}`);
    all += count(zone);
  }
  assert.ok(all <= plan.BUDGET.quarters, `the quarters have ${all} triangles, over ${plan.BUDGET.quarters}`);
});

// The walks from these rooms run on out through their doorways into the rooms of the other parts;
// a face crossed there is that part's to answer for. A crossing counts here when it is of a face
// this part builds, or when it happens on the floor of one of these rooms.
const OURS = ['portdorm', 'stbddorm', 'medbay'];
const ownFace = /through ebonhawk-(portdorm|stbddorm|medbay|footlocker|kolto)/;
function ours(line) {
  if (ownFace.test(line)) return true;
  const [, x, z] = line.match(/ at \[(-?[\d.]+), (-?[\d.]+)\]/) ?? [];
  return x !== undefined && OURS.includes(standAt(ebonhawk.interior.plan, Number(x), Number(z), 0, true)?.area.id);
}

test('the dorms and the med bay are walked: a drawn floor under every step, the eye clear of every face, no walk through one', () => {
  const got = walkedRoom(OURS, { most: Infinity });
  assert.ok(got.points > 500, `only ${got.points} points walked`);
  assert.deepEqual(got.floors, []);
  assert.deepEqual(got.eyes, []);
  assert.deepEqual(got.crossed.filter(ours), []);
});
