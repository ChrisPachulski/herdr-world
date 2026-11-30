// The hangar's own tests (hangar.js): the hangar, the catwalk and the airlock, their budgets and
// lamps, the dog on the bench, the gate's inner slats with the gate, and the drawn-room checks of
// testroom.mjs for its areas.
import test from 'node:test';
import assert from 'node:assert/strict';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: bebop } = await import('../bebop.js');
const hull = await import('./hull.js');
const plan = await import('./plan.js');
const hangar = await import('./hangar.js');
const { floorsDrawn, clearOfWalls, flickers, HANGAR_BANDS } = await import('./testroom.mjs');
const paint = () => kit(hull.ACCENT, hull.PAINT);

function bay() {
  const scene = new THREE.Scene();
  const parts = bebop.interior.build(scene, paint());
  const control = (id) => bebop.interior.controls.find((entry) => entry.id === id);
  // Work a control `times` times, each to its end, as the cabin does: the state flips and counts.
  const work = (id, times) => {
    const state = { on: false, count: 0 };
    for (let i = 0; i < times; i += 1) {
      state.on = !state.on;
      state.count += 1;
      for (const p of [0, 0.5, 1]) control(id).move(p, parts, state);
    }
  };
  const zone = (name) => scene.children.find((child) => child.userData.zone === name);
  return { scene, parts, own: parts.hangar, work, zone };
}

test('the hangar, the catwalk and the airlock each keep to their triangle budgets and are not left bare', () => {
  const { own } = bay();
  const budget = Object.fromEntries(hangar.AREAS.map((area) => [area.id, area.budget]));
  assert.deepEqual(Object.keys(own.spent).sort(), ['airlock', 'catwalk', 'hangar']);
  for (const [id, used] of Object.entries(own.spent)) {
    assert.ok(used <= budget[id], `${id} uses ${used} of ${budget[id]}`);
    assert.ok(used >= budget[id] / 3, `${id} uses ${used}, under a third of ${budget[id]}`);
  }
});

test('the hangar zone hangs four lamps and the airlock one, as their areas allow', () => {
  const { zone } = bay();
  const lamps = (name) => {
    let count = 0;
    zone(name).traverse((child) => {
      if (child.isPointLight || child.isSpotLight) count += 1;
    });
    return count;
  };
  const allowed = (name) => hangar.AREAS.filter((area) => (area.zone ?? area.id) === name).reduce((sum, area) => sum + area.lights, 0);
  assert.equal(lamps('hangar'), 4);
  assert.equal(lamps('airlock'), 1);
  assert.ok(lamps('hangar') <= allowed('hangar') && lamps('airlock') <= allowed('airlock'));
});

test('the dog lies on the workbench, over its top and inside its footprint', () => {
  const { own } = bay();
  const [x, y, z] = plan.LAYOUT.bench.ein;
  const at = own.dog.root.position;
  assert.deepEqual([at.x, at.y, at.z], [x, y, z]);
  const [bx, bz] = plan.LAYOUT.bench.at;
  const [hx, hz] = plan.LAYOUT.bench.half;
  assert.ok(Math.abs(x - bx) <= hx && Math.abs(z - bz) <= hz);
  assert.equal(y, plan.LAYOUT.bench.top);
  const box = new THREE.Box3().setFromObject(own.dog.root);
  assert.ok(box.min.y >= plan.LAYOUT.bench.top - 0.01, `the dog dips to ${box.min.y.toFixed(3)}, under the bench top`);
});

test('scratching the dog lifts his head and wags his tail, and he settles again', () => {
  const { own, work } = bay();
  const control = bebop.interior.controls.find((entry) => entry.id === 'hangar-dog');
  assert.equal(control.part, 'bebop-hangar-dog');
  control.move(0.5, { hangar: own });
  assert.ok(own.dog.alert > 0.9 && own.dog.wag > 0.9);
  work('hangar-dog', 1);
  assert.ok(own.dog.alert < 1e-9 && own.dog.wag < 1e-9);
});

test('the gate inside follows the doors: its slats fill the opening shut and are all rolled away open', () => {
  const { parts } = bay();
  const shown = () => {
    const m = new THREE.Matrix4();
    const scale = new THREE.Vector3();
    let count = 0;
    for (let i = 0; i < plan.GATE.slats; i += 1) {
      parts.hangar.slats.getMatrixAt(i, m);
      scale.setFromMatrixScale(m);
      if (scale.y > 0.01 && scale.z > 0.01) count += 1;
    }
    return count;
  };
  hangar.doors(0, parts.hangar);
  assert.equal(shown(), plan.GATE.slats);
  hangar.doors(0.5, parts.hangar);
  const half = shown();
  assert.ok(half > 0 && half < plan.GATE.slats, `${half} slats half open`);
  hangar.doors(1, parts.hangar);
  assert.equal(shown(), 0);
  hangar.idle(1, parts.hangar, { ajar: 0 });
  assert.equal(shown(), plan.GATE.slats);
});

test('the gate, the cockpit and the claw controls name parts the hangar builds', () => {
  const { scene } = bay();
  for (const id of ['hangar-gate', 'hangar-swordfish', 'hangar-harpoon', 'hangar-dog']) {
    const control = bebop.interior.controls.find((entry) => entry.id === id);
    assert.ok(control, id);
    assert.ok(scene.getObjectByName(control.part), `${id} names ${control.part}`);
  }
  const seat = bebop.interior.controls.find((entry) => entry.id === 'hangar-swordfish').seat;
  assert.deepEqual(seat, { eye: plan.SWORDFISH_SEAT.eye, look: plan.SWORDFISH_SEAT.look, stand: plan.SWORDFISH_SEAT.stand });
});

test('firing the claw swings the arm out, flies the claw on its chain and brings both home', () => {
  const { own } = bay();
  const control = bebop.interior.controls.find((entry) => entry.id === 'hangar-harpoon');
  const rest = own.harpoon.turret.rotation.y;
  control.move(0.4, { hangar: own });
  assert.ok(Math.abs(own.harpoon.turret.rotation.y - rest) > 1);
  assert.ok(own.harpoon.chain.count > 10);
  control.move(1, { hangar: own });
  assert.ok(Math.abs(own.harpoon.turret.rotation.y - rest) < 1e-9);
  assert.equal(own.harpoon.chain.count, 0);
});

test('a floor is drawn under every walkable point of the hangar, the catwalk and the airlock', () => {
  assert.deepEqual(floorsDrawn(['hangar', 'catwalk', 'airlock']), []);
});

// Walking the hangar a band at a time, then the catwalk and the airlock.
for (const [where, band] of HANGAR_BANDS) {
  test(`walking the hangar ${where} keeps the eye clear of every wall, rail and jamb`, () => {
    assert.deepEqual(clearOfWalls(['hangar'], band), []);
  });
}

test('walking the catwalk keeps the eye clear of every wall, rail and jamb', () => {
  assert.deepEqual(clearOfWalls(['catwalk']), []);
});

test('walking the airlock keeps the eye clear of every wall, rail and jamb', () => {
  assert.deepEqual(clearOfWalls(['airlock']), []);
});

test('no two meshes of the hangar or the airlock draw faces in one plane over each other', () => {
  assert.deepEqual(flickers(['hangar', 'airlock']), []);
});
