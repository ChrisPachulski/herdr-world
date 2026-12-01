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
const { standAt, walkStep } = await import('../../floorplan.js');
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

///////////////
// The ways between and round the three craft
///////////////

// The hangar floor's blocks, each a rect [x0, x1, z0, z1] named for what it stands for: a craft's
// blocks lie over its drawn parts, a prop's over its own span.
const HANGAR_AREA = plan.AREAS.hangar.find((area) => area.id === 'hangar');
const rectOf = (block) => {
  const [hx, hz] = block.half ?? [block.r, block.r];
  return [block.at[0] - hx, block.at[0] + hx, block.at[1] - hz, block.at[1] + hz];
};
const inside = ([x, z], [x0, x1, z0, z1]) => x >= x0 - 1e-9 && x <= x1 + 1e-9 && z >= Math.min(z0, z1) - 1e-9 && z <= Math.max(z0, z1) + 1e-9;
const grown = ({ x, z }) => [Math.min(...x) - plan.SPARE, Math.max(...x) + plan.SPARE, Math.min(...z) - plan.SPARE, Math.max(...z) + plan.SPARE];
const L = plan.LAYOUT;
const OWNERS = {
  swordfish: plan.craftParts(L.swordfish).map(grown),
  hammerhead: plan.craftParts(L.hammerhead).map(grown),
  redtail: plan.craftParts(L.redtail).map(grown),
  bench: [grown({ x: [L.bench.at[0] - L.bench.half[0], L.bench.at[0] + L.bench.half[0]], z: [L.bench.at[1] - L.bench.half[1], L.bench.at[1] + L.bench.half[1]] })],
  drum: [grown({ x: [L.drums.at[0] - L.drums.r, L.drums.at[0] + L.drums.r], z: [L.drums.at[1] - L.drums.r, L.drums.at[1] + L.drums.r] })],
  crate: [grown({ x: [L.crate.at[0] - L.crate.half[0], L.crate.at[0] + L.crate.half[0]], z: [L.crate.at[1] - L.crate.half[1], L.crate.at[1] + L.crate.half[1]] })],
  cage: [grown({ x: [L.cage.at[0] - L.cage.half[0], L.cage.at[0] + L.cage.half[0]], z: [L.cage.at[1] - L.cage.half[1], L.cage.at[1] + L.cage.half[1]] })],
  lockers: [grown(L.lockers)],
};
// The plan's own blocks for a thing: those whose middle lies on what it stands for.
const blocksOf = (name) => HANGAR_AREA.blocks.filter((block) => OWNERS[name].some((r) => inside(block.at, r))).map(rectOf);
const [floor] = HANGAR_AREA.shapes;
const FLOOR_EDGE = { starboard: floor.at[0] - floor.half[0], port: floor.at[0] + floor.half[0], fore: floor.at[1] + floor.half[1], aft: floor.at[1] - floor.half[1] };
const HOLE = rectOf(floor.holes[0]);  // the catwalk stair's hole in the floor
// The clear floor between two sets of rects: the least distance between any two of them.
const between = (as, bs) => Math.min(...as.flatMap(([a0, a1, a2, a3]) => bs.map(([b0, b1, b2, b3]) => Math.hypot(Math.max(0, b0 - a1, a0 - b1), Math.max(0, Math.min(b2, b3) - Math.max(a2, a3), Math.min(a2, a3) - Math.max(b2, b3))))));
const edge = (rects, side) => Math.min(...rects.map(([x0, x1, z0, z1]) => ({ starboard: x0 - FLOOR_EDGE.starboard, port: FLOOR_EDGE.port - x1, fore: FLOOR_EDGE.fore - Math.max(z0, z1), aft: Math.min(z0, z1) - FLOOR_EDGE.aft })[side]));

// Every lane a person takes between and round the craft, and its clear width in metres.
function lanes() {
  const [sf, hh, rt] = ['swordfish', 'hammerhead', 'redtail'].map(blocksOf);
  const wall = ['bench', 'drum', 'crate', 'cage'].flatMap(blocksOf);
  return {
    'centre aisle, Swordfish to Hammerhead': between(sf, hh),
    'Swordfish tail to Redtail': between(sf, rt),
    'behind the Redtail to the end of the floor': edge(rt, 'aft'),
    'Redtail to the starboard wall, its cage and crate': Math.min(between(rt, wall), edge(rt, 'starboard')),
    'Swordfish to the starboard wall, its bench, drum, crate and cage': Math.min(between(sf, wall), edge(sf, 'starboard')),
    'Hammerhead to the stair hole, the lockers and the port wall': Math.min(between(hh, [HOLE]), between(hh, blocksOf('lockers')), edge(hh, 'port')),
    'Redtail to the stair hole': between(rt, [HOLE]),
    'front of the hangar inside the gate, before the noses': Math.min(edge(sf, 'fore'), edge(hh, 'fore')),
  };
}

test('every lane between and round the three craft has room to walk: 1.5 m down the centre aisle, 1.2 m elsewhere', () => {
  const short = Object.entries(lanes()).filter(([name, width]) => width < (name.startsWith('centre aisle') ? 1.5 : 1.2) - 1e-9);
  assert.deepEqual(short.map(([name, width]) => `${name}: ${width.toFixed(2)} m`), []);
});

test('each craft stands on blocks fitted to its drawn parts, and the cockpit is still pierced for Spike\'s seat', () => {
  for (const name of ['swordfish', 'hammerhead', 'redtail']) assert.ok(blocksOf(name).length >= plan.LAYOUT[name].parts.length, name);
  const [ex, , ez] = plan.SWORDFISH_SEAT.eye;
  assert.ok(!HANGAR_AREA.blocks.some((block) => inside([ex, ez], rectOf(block))), 'a block covers the seated eye');
  assert.ok(plan.craftParts(plan.LAYOUT.swordfish).some((p) => p.seat && inside([ex, ez], [...p.x, ...p.z])), 'the seated eye is off the Swordfish');
});

// Walking straight from one point to the next a short stride at a time, as the cabin walks: true
// when every stride is taken whole, never slid along a block or stopped.
const PLAN = bebop.interior.plan;
function walks(points) {
  const feet = { x: points[0][0], y: 0, z: points[0][1] };
  if (!standAt(PLAN, feet.x, feet.z, 0, true)) return `no floor at [${points[0]}]`;
  for (const [tx, tz] of points.slice(1)) {
    for (let n = 0; n < 400 && Math.hypot(tx - feet.x, tz - feet.z) > 1e-6; n += 1) {
      const d = Math.min(0.05, Math.hypot(tx - feet.x, tz - feet.z));
      const [dx, dz] = [((tx - feet.x) / Math.hypot(tx - feet.x, tz - feet.z)) * d, ((tz - feet.z) / Math.hypot(tx - feet.x, tz - feet.z)) * d];
      const step = walkStep(feet, dx, dz, (px, pz) => standAt(PLAN, px, pz, feet.y, true), PLAN);
      if (!step || Math.hypot(step.x - feet.x - dx, step.z - feet.z - dz) > 1e-6 || Math.abs(step.y) > 1e-9) return `stopped at [${feet.x.toFixed(2)}, ${feet.z.toFixed(2)}] on the way to [${tx}, ${tz}]`;
      Object.assign(feet, step);
    }
  }
  return null;
}

for (const name of ['swordfish', 'hammerhead', 'redtail']) {
  test(`a walker goes all the way round the ${name}, 0.6 m off its blocks`, () => {
    const rects = blocksOf(name);
    const [x0, x1, z0, z1] = [Math.min(...rects.map((r) => r[0])) - 0.6, Math.max(...rects.map((r) => r[1])) + 0.6, Math.min(...rects.map((r) => Math.min(r[2], r[3]))) - 0.6, Math.max(...rects.map((r) => Math.max(r[2], r[3]))) + 0.6];
    const ring = [[x0, z1], [(x0 + x1) / 2, z1], [x1, z1], [x1, (z0 + z1) / 2], [x1, z0], [(x0 + x1) / 2, z0], [x0, z0], [x0, (z0 + z1) / 2], [x0, z1]];
    assert.equal(walks(ring), null);
  });
}
