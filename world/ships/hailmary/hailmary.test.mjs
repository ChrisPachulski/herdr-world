// The Hail Mary's own tests: its floor plan joins up, every deck of the stack down to the observation
// room, its airlock is shut to the feet in flight, its controls are whole, its burn is the same every
// time, its gate closes, and the hull is left out of pictures taken from inside it.
//
//   node --test world/ships/hailmary/hailmary.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// The hull's lettering and the screens are drawn on a canvas; here one that draws nothing.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { standAt, walkStep, within } = await import('../../floorplan.js');
const { missedJoins } = await import('../testkit.mjs');
const { default: hailmary } = await import('../hailmary.js');
const { DECKS, LAYOUT, STATE, HELM, PORCH, toShip } = await import('./plan.js');
const { stage, shine } = await import('./burn.js');
const { build, doors, inShaft, inCrew } = await import('./hull.js');
const { beetleStates } = await import('./beetle.js');
const { systemOf } = await import('../../systems.js');

const plan = hailmary.interior.plan;
const controls = hailmary.interior.controls;
const head = LAYOUT.ladder.head;

// Past the car's gate the feet are on the porch: a stride that lands on the strip's overrun crosses
// the sill (cabin.js cross) and is stood on the porch's floor, in the hull, never on the room's.
// onPorch is whether such a landing is on that floor within a step and clear of its blocks.
const pastGate = (z, y) => Math.abs(y - DECKS.car) < 1e-6 && z > LAYOUT.car.gate;
const onPorch = (x, y, z) => {
  const [hx, hy, hz] = toShip([x, y, z]);
  const at = PORCH.floor(hx, hz, 1);
  if (at === null || at === undefined || Math.abs(at - hy) > plan.climb + 1e-6) return false;
  return !PORCH.blocks.some((block) => at >= (block.low ?? -Infinity) && at <= (block.high ?? Infinity) && within(block, hx, hz));
};

test("Hail Mary's car, airlock and control room join, and every deck's spawn joins its ladder", () => {
  const joins = [
    ['the car from its gate to its back', plan, DECKS.car, [0, 6.6], [0, 4.6]],
    ['the car at the top to the airlock', plan, DECKS.top, [0, 5.0], [0, 3.6]],
    ['the airlock through the inner door to the control room', plan, DECKS.control, [0, 3.0], [0, 1.9]],
  ];
  for (const id of ['control', 'lab', 'dorm', 'observation']) {
    const area = plan.areas.find((entry) => entry.id === id);
    const [x, y, z] = area.spawn.at;
    joins.push([`${id} to its ladder`, plan, y, [x, z], head]);
  }
  assert.deepEqual(missedJoins(joins), []);
});

test("Hail Mary's car gate can be walked out through only while it is open, a stride from the car landing past the gate", () => {
  const gate = LAYOUT.car.gate;
  assert.equal(standAt(plan, 0, gate + 0.002, DECKS.car, false), null);
  assert.equal(standAt(plan, 0, gate + 0.002, DECKS.car, true)?.area, 'lift');
  const standing = (x, z) => standAt(plan, x, z, DECKS.car, true);
  const out = walkStep({ x: 0, y: DECKS.car, z: gate - 0.1 }, 0, 0.104, standing, plan);
  assert.ok(out && out.z > gate, `the stride lands at z ${out?.z}, past the gate at ${gate}`);
  assert.equal(standAt(plan, 0, gate + 0.002, DECKS.top, true), null, 'no way out of the car at the top of the gantry');
});

// The walk flaked here: the strip ran 5 mm past the gate, so a stride out crossed only when it
// happened to land in those 5 mm, and at 60 frames a second (7 cm strides) the feet stopped at the
// sill nearly every time. Every stride out, of any length up to the longest a frame takes, from
// anywhere on the strip, must land past the gate, on the porch's floor.
test("Hail Mary's car gate is crossed by every stride out, from anywhere on its strip, at any frame rate", () => {
  const gate = LAYOUT.car.gate;
  const standing = (x, z) => standAt(plan, x, z, DECKS.car, true);
  const stuck = [];
  for (const x of [-0.5, 0, 0.5]) {
    for (const turn of [-0.35, 0, 0.35]) {
      for (let z = 6.6; z <= gate + 1e-9; z += 0.0025) {
        for (let stride = 0.01; stride <= 0.21 + 1e-9; stride += 0.01) {
          const [dx, dz] = [stride * Math.sin(turn), stride * Math.cos(turn)];
          const out = walkStep({ x, y: DECKS.car, z }, dx, dz, standing, plan);
          // A stride that ends short of the gate is still under way; one refused past it is stuck.
          if (z + dz > gate && !(out && out.z > gate)) stuck.push(`x ${x} z ${z.toFixed(4)} stride ${stride.toFixed(2)} turn ${turn}`);
          else if (out && out.z > gate && !onPorch(out.x, out.y, out.z)) stuck.push(`x ${x} z ${z.toFixed(4)} stride ${stride.toFixed(2)} turn ${turn}: off the porch`);
        }
      }
    }
  }
  assert.deepEqual(stuck.slice(0, 10), [], `${stuck.length} strides refused at the gate`);
});

test("Hail Mary's inner door has no floor in reach while the ship is off its berth, and has again once it is back", () => {
  assert.equal(standAt(plan, 0, 2.6, DECKS.control)?.area, 'airlock');
  STATE.afloat = true;
  try {
    assert.equal(standAt(plan, 0, 2.6, DECKS.control), null);
    assert.deepEqual(missedJoins([['the airlock to the control room in flight', plan, DECKS.control, [0, 3.0], [0, 1.9]]]).length, 2);
  } finally {
    STATE.afloat = false;
  }
  assert.equal(standAt(plan, 0, 2.6, DECKS.control)?.area, 'airlock');
});

test("Hail Mary's plan has the lift car, the airlock, the control room, the lab, the Medical Bay and the observation room, one to a zone", () => {
  assert.deepEqual(plan.areas.map((area) => area.id), ['lift', 'airlock', 'control', 'lab', 'dorm', 'observation']);
  assert.deepEqual(plan.areas.map((area) => area.zone), ['lift', 'airlock', 'control', 'lab', 'dorm', 'observation']);
});

test('Hail Mary has one helm seat, a depart and a home control, and no two controls share an id', () => {
  assert.equal(controls.filter((control) => control.act === 'sit' && control.seat?.helm).length, 1);
  assert.equal(controls.filter((control) => control.act === 'depart').length, 1);
  assert.equal(controls.filter((control) => control.act === 'home').length, 1);
  assert.equal(new Set(controls.map((control) => control.id)).size, controls.length);
});

test("Every one of Hail Mary's lifts and ladders sets the owner down on a floor of the deck it goes to", () => {
  const go = controls.filter((control) => control.act === 'go');
  assert.ok(go.length >= 6);
  for (const control of go) {
    const [x, y, z] = control.to.at;
    assert.ok(standAt(plan, x, z, y), `${control.id} lands at ${control.to.at}`);
    assert.ok(Object.values(DECKS).includes(y), `${control.id} lands on a deck`);
  }
});

test("Hail Mary's burn is the same every time, still at both ends, its speed climbing to 0.92 c at 0.8", () => {
  for (const p of [0, 0.05, 0.2, 0.5, 0.8, 0.95, 1]) {
    assert.deepEqual(stage(p), stage(p));
    assert.deepEqual(shine(p), shine(p));
  }
  assert.ok(stage(0).beta < 1e-9 && stage(1).beta < 1e-9);
  for (let p = 0.15; p <= 0.8; p += 0.05) assert.ok(stage(p).beta > stage(p - 0.05).beta, `beta climbs at ${p}`);
  assert.ok(Math.abs(stage(0.8).beta - 0.92) < 1e-9);
  assert.ok(stage(0.5).beta - stage(0.2).beta > 0.3 && stage(0.8).beta - stage(0.5).beta > 0.1, 'the crowd tightens from 0.2 to 0.5 to 0.8');
  assert.ok(stage(0.5).level > 0.99 && stage(0).level < 1e-9);
  const effect = hailmary.interior.flight.create({ outbound: true });
  for (const p of [0, 0.5, 1]) effect.frame(p, new THREE.PerspectiveCamera(), true);
  effect.dispose();
});

// Whether a triangle's picture is mapped the right way round on screen for an eye looking along
// `ahead` (u toward the eye's right, v toward its up), as signs: [unmirrored, upright].
function readsFrom(eye, ahead, corners, uvs) {
  const look = new THREE.Vector3(...ahead).normalize();
  const right = new THREE.Vector3().crossVectors(look, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, look);
  const screen = corners.map((c) => {
    const d = new THREE.Vector3(...c).sub(eye);
    const deep = d.dot(look);
    return [d.dot(right) / deep, d.dot(up) / deep];
  });
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const det = (a, b) => a[0] * b[1] - a[1] * b[0];
  const [e1, e2] = [sub(screen[1], screen[0]), sub(screen[2], screen[0])];
  const [f1, f2] = [sub(uvs[1], uvs[0]), sub(uvs[2], uvs[0])];
  const area = det(e1, e2);
  const vUp = (f2[1] * e1[0] - f1[1] * e2[0]) / area;
  return [area * det(f1, f2) > 0, vUp > 0];
}

test("Hail Mary's wall stencils read left to right from inside, on every deck and in the airlock barrel", () => {
  const scene = new THREE.Scene();
  const m = { hull: new THREE.MeshStandardMaterial(), plate: new THREE.MeshStandardMaterial(), dark: new THREE.MeshStandardMaterial(), accent: new THREE.MeshStandardMaterial(), glass: new THREE.MeshStandardMaterial() };
  hailmary.interior.build(scene, m);
  const wrong = [];
  for (const [name, floor] of [['hm-control-lining', DECKS.control], ['hm-lab-lining', DECKS.lab], ['hm-dorm-lining', DECKS.dorm], ['hm-observation-lining', DECKS.observation], ['hm-airlock-lining', DECKS.top]]) {
    const mesh = scene.getObjectByName(name);
    const { position, uv } = mesh.geometry.attributes;
    let seen = 0;
    for (let t = 0; t < position.count / 3; t += 1) {
      const corners = [0, 1, 2].map((k) => [position.getX(t * 3 + k), position.getY(t * 3 + k), position.getZ(t * 3 + k)]);
      const uvs = [0, 1, 2].map((k) => [uv.getX(t * 3 + k), uv.getY(t * 3 + k)]);
      const mid = corners.reduce((a, c) => a.map((v, i) => v + c[i] / 3), [0, 0, 0]);
      // A sliver, as cutting round an opening leaves, carries no lettering and its projected
      // gradient is all noise: it is not read.
      const [p0, p1, p2] = corners.map((c) => new THREE.Vector3(...c));
      const longest = Math.max(p0.distanceTo(p1), p1.distanceTo(p2), p2.distanceTo(p0));
      if (new THREE.Triangle(p0, p1, p2).getArea() < 0.02 * longest * longest) continue;
      // A deck's wall from its middle, looking straight at it; the barrel from its mouth, looking in.
      const barrel = name === 'hm-airlock-lining';
      const eye = barrel ? new THREE.Vector3(0, LAYOUT.barrel.y, LAYOUT.barrel.z[1] + 0.3) : new THREE.Vector3(0, mid[1], 0);
      if (barrel && eye.z - mid[2] < 0.3) continue;
      const ahead = barrel ? [0, 0, -1] : [mid[0], 0, mid[2]];
      const [unmirrored, upright] = readsFrom(eye, ahead, corners, uvs);
      seen += 1;
      if (!unmirrored || (!upright && !(barrel && mid[1] < LAYOUT.barrel.y))) wrong.push(`${name} triangle ${t}: ${unmirrored ? '' : 'mirrored '}${upright ? '' : 'upside down'}`);
    }
    assert.ok(seen > 20, `${name}: ${seen} triangles checked`);
  }
  assert.deepEqual(wrong.slice(0, 20), [], `${wrong.length} lining triangles read wrong`);
});

test("Hail Mary's car gate shuts across its opening at doors(0), on the hull and in the room", () => {
  const g = new THREE.Group();
  const m = { hull: new THREE.MeshStandardMaterial(), plate: new THREE.MeshStandardMaterial(), dark: new THREE.MeshStandardMaterial(), accent: new THREE.MeshStandardMaterial(), glass: new THREE.MeshStandardMaterial() };
  const parts = build(g, m);
  doors(1, parts);
  assert.ok(parts.leaves.every((leaf) => Math.abs(leaf.position.x) > Math.abs(leaf.userData.rest) + 0.5));
  doors(0, parts);
  for (const leaf of parts.leaves) assert.equal(leaf.position.x, leaf.userData.rest);
  const scene = new THREE.Scene();
  const room = hailmary.interior.build(scene, m);
  hailmary.interior.doors(1, parts, room);
  hailmary.interior.doors(0, parts, room);
  for (const leaf of room.lift.leaves) assert.equal(leaf.position.x, leaf.userData.rest);
});

test("Hail Mary's hull leaves its car out of what is seen from the lift, and its crew module out of what is seen from the decks", () => {
  assert.ok(inShaft(toShip([0, DECKS.car + 1.7, 5.6])));
  assert.ok(inShaft(toShip([0, DECKS.top + 1.7, 5.0])));
  assert.ok(!inCrew(toShip([0, DECKS.car + 1.7, 5.6])));
  assert.ok(inCrew(toShip(HELM.eye)));
  assert.ok(inCrew(toShip([0, DECKS.top + 1.7, 3.4])));
  assert.ok(inCrew(toShip([0, DECKS.dorm + 1.7, 0])));
  assert.ok(!inShaft(PORCH.stand) && !inCrew(PORCH.stand));
});

test("Hail Mary's lift car is back at the deck for the owner who left the ship from the control room, and a ride cut short lets go", async () => {
  const lift = await import('./lift.js');
  const own = lift.build({ zones: { lift: new THREE.Group(), airlock: new THREE.Group() } });
  const up = lift.controls.find((entry) => entry.id === 'lift-up').move;
  const docked = (feet, zone) => ({ phase: 'docked', feet, zone, ajar: 1 });
  let t = 0;
  const frames = (seconds, drive) => {
    for (const end = t + seconds; t < end; t += 0.05) lift.idle(t, own, drive);
  };
  // Boarding: on the porch, into the car, up the gantry, through the airlock into the control room.
  frames(1, docked({ x: PORCH.stand[0], y: 0, z: PORCH.stand[2] }, null));
  assert.equal(own.car.position.y, DECKS.car);
  for (let p = 0; p <= 1; p += 0.05) {
    up(Math.min(1, p), own);
    lift.idle(t, own, docked({ x: 0, y: DECKS.top * p, z: 5.2 }, 'lift'));
    t += 0.05;
  }
  frames(1, docked({ x: 0, y: DECKS.top, z: 5.0 }, 'lift'));
  frames(4, docked({ x: 0, y: DECKS.control, z: 0 }, 'control'));
  assert.equal(own.car.position.y, DECKS.top);
  // Leaving from the control room puts the owner on the porch: the car comes down for them.
  frames(1, docked({ x: PORCH.stand[0], y: 0, z: PORCH.stand[2] }, null));
  assert.equal(own.car.position.y, DECKS.car);
  // Boarding again: the car rides up from the deck.
  up(0.5, own);
  lift.idle(t, own, docked({ x: 0, y: DECKS.top / 2, z: 5.2 }, 'lift'));
  assert.ok(own.car.position.y > DECKS.car + 1);
  // A ride cut short (the owner leaves mid-ride): the trip is let go, the car back at the deck.
  t += 0.05;
  frames(1, docked({ x: PORCH.stand[0], y: 0, z: PORCH.stand[2] }, null));
  assert.equal(own.trip, null);
  assert.equal(own.car.position.y, DECKS.car);
});

test("Hail Mary's airlock gauge reads a full atmosphere on the berth, the lock ready for the ride", async () => {
  const lift = await import('./lift.js');
  const own = lift.build({ zones: { lift: new THREE.Group(), airlock: new THREE.Group() } });
  const up = lift.controls.find((entry) => entry.id === 'lift-up').move;
  lift.idle(0, own, { phase: 'docked', feet: { x: 0, y: DECKS.car, z: 5.5 }, zone: 'lift' });
  up(0.9, own);
  assert.equal(own.word, 'READY');
  assert.equal(own.kpa, 101);
});

test("Hail Mary's closed inner hatch has a glazed opening through the leaf", async () => {
  const lift = await import('./lift.js');
  const own = lift.build({ zones: { lift: new THREE.Group(), airlock: new THREE.Group() } });
  const port = own.inner.getObjectByName('hm-inner-porthole');
  assert.ok(port?.material.transparent);
  own.inner.updateWorldMatrix(true, true);
  const eye = port.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0.02, 0.01, 0.5));
  const ray = new THREE.Raycaster(eye, new THREE.Vector3(0, 0, -1), 0, 0.75);
  assert.deepEqual(ray.intersectObject(own.inner, true).map(({ object }) => object.name), ['hm-inner-porthole']);
});

test("Hail Mary's control room has its nine controls, each on a part that is built there", async () => {
  const control = await import('./control.js');
  const ids = ['pilot', 'drives', 'home', 'mission', 'reply', 'beetles', 'petrovascope', 'centrifuge', 'ladder-down-lab'];
  assert.deepEqual(control.controls.map((entry) => entry.id), ids);
  const zone = new THREE.Group();
  control.build({ zones: { control: zone } });
  for (const entry of control.controls) assert.ok(zone.getObjectByName(entry.part), `${entry.id} names ${entry.part}`);
});

test("Hail Mary's three queued Beetles leave together in orbit and a fifth press stows all four", () => {
  const room = hailmary.interior.build(new THREE.Scene());
  const berth = build(new THREE.Group());
  const orbit = build(new THREE.Group());
  const launch = controls.find(({ id }) => id === 'beetles');
  const tick = (t, phase) => hailmary.idle(t, berth, null, room, { phase }, orbit);
  const probes = orbit.exterior.probes;
  const displacements = () => probes.map(({ craft, dock }) => craft.position.distanceTo(dock));
  tick(0, 'docked');
  for (let count = 1; count <= 3; count += 1) launch.move(0, room, { count });
  tick(20, 'docked');
  assert.deepEqual(beetleStates(room.control.beetle.ages).states, ['STOWED', 'STOWED', 'STOWED', 'STOWED']);
  assert.deepEqual(displacements(), [0, 0, 0, 0]);
  tick(21, 'orbit');
  assert.deepEqual(probes.map(({ craft }) => craft.visible), [true, true, true, true]);
  tick(23.4, 'orbit');
  assert.deepEqual(beetleStates(room.control.beetle.ages).states, ['LAUNCH', 'LAUNCH', 'LAUNCH', 'STOWED']);
  assert.ok(displacements().slice(0, 3).every((d) => d > 1));
  const locations = probes.slice(0, 3).map(({ craft }) => craft.getWorldPosition(new THREE.Vector3()));
  assert.ok(locations.every((p, i) => locations.slice(i + 1).every((other) => p.distanceTo(other) > 1)));
  assert.ok(probes.slice(0, 3).every(({ craft, fins }) => craft.visible && fins.every((fin) => fin.scale.y > 0.9)));
  assert.equal(displacements()[3], 0);
  assert.ok(berth.exterior.probes.every(({ craft, dock }) => craft.position.equals(dock)));
  launch.move(0, room, { count: 4 });
  tick(23.45, 'orbit');
  tick(24.7, 'orbit');
  assert.ok(displacements()[3] > 0);
  tick(29, 'orbit');
  assert.deepEqual(beetleStates(room.control.beetle.ages).states, ['AWAY', 'AWAY', 'AWAY', 'AWAY']);
  assert.ok(probes.every(({ craft }) => !craft.visible));
  launch.move(0, room, { count: 5 });
  tick(30, 'orbit');
  assert.deepEqual(displacements(), [0, 0, 0, 0]);
  assert.ok(probes.every(({ craft }) => craft.visible));
});

test("Hail Mary's Adrian damage and propulsion spill follow the orbital flight state", () => {
  const prepare = hailmary.interior.flight.prepareSystem;
  const normal = systemOf('station/ordinary');
  assert.equal(prepare(normal, { label: 'Ordinary' }), normal);
  const destination = prepare(systemOf('station/adrian'), { label: 'Adrian' });
  assert.equal(destination.planet.name, 'Adrian');
  assert.equal(destination.planet.hue, 108);
  const custom = systemOf('station/fieldwork', { planet: { name: 'Adrian', hue: 124 } });
  assert.equal(prepare(custom, { label: 'Fieldwork' }), custom);
  const berth = build(new THREE.Group());
  const orbit = build(new THREE.Group());
  const scene = new THREE.Scene();
  const room = hailmary.interior.build(scene);
  hailmary.idle(1, berth, null, room, { phase: 'drop', flight: 1, planet: destination.planet }, orbit);
  assert.equal(orbit.exterior.damage.group.visible, false);
  assert.ok(orbit.drive.group.children.some((child) => child.isPointLight && child.intensity > 0));
  hailmary.idle(2, berth, null, room, { phase: 'orbit', planet: destination.planet }, orbit);
  assert.equal(orbit.exterior.damage.group.visible, false);
  scene.userData.hailmaryStory = 'tank-cut';
  hailmary.idle(3, berth, null, room, { phase: 'orbit', planet: destination.planet }, orbit);
  assert.equal(orbit.exterior.damage.group.visible, true);
  assert.equal(berth.exterior.damage.group.visible, false);
  assert.ok(orbit.exterior.damage.positions.array.some((v) => v !== 0));
  hailmary.idle(4, berth, null, room, { phase: 'orbit', planet: normal.planet }, orbit);
  assert.equal(orbit.exterior.damage.group.visible, false);
  hailmary.idle(5, berth, null, room, { phase: 'docked', planet: destination.planet }, orbit);
  assert.equal(orbit.exterior.damage.group.visible, false);
  assert.equal(orbit.drive.group.visible, false);
});

test("Hail Mary's orbital hull holds two taut tethers from first separation until return", () => {
  const room = hailmary.interior.build(new THREE.Scene());
  const berth = build(new THREE.Group());
  const orbit = build(new THREE.Group());
  const tick = (t, phase) => hailmary.idle(t, berth, null, room, { phase }, orbit);
  tick(0, 'orbit');
  controls.find(({ id }) => id === 'centrifuge').move(0, room, { count: 1 });
  for (let i = 1; i <= 200; i += 1) {
    tick(i * 0.05, 'orbit');
    const { crew, tethers } = orbit.exterior;
    assert.ok(crew.position.length() > 0);
    assert.equal(berth.exterior.crew.position.length(), 0);
    for (const { mesh, driveAnchor, crewAnchor } of tethers) {
      assert.equal(mesh.visible, true);
      mesh.updateMatrix();
      assert.ok(new THREE.Vector3(0, -0.5, 0).applyMatrix4(mesh.matrix).distanceTo(driveAnchor) < 1e-6);
      assert.ok(new THREE.Vector3(0, 0.5, 0).applyMatrix4(mesh.matrix).distanceTo(crewAnchor.clone().applyMatrix4(crew.matrix)) < 1e-6);
    }
  }
  assert.equal(orbit.exterior.crew.rotation.z, -Math.PI / 2);
  tick(10.05, 'lift');
  assert.equal(orbit.exterior.crew.position.length(), 0);
  assert.ok(orbit.exterior.tethers.every(({ mesh }) => !mesh.visible));
});

test("Hail Mary's lab opens onto the service bay and bore, with collision following the chosen layout", () => {
  const scene = new THREE.Scene();
  const room = hailmary.interior.build(scene);
  const press = (id, count) => controls.find((entry) => entry.id === id).move(0, room, { count });
  const tick = (t) => hailmary.idle(t, null, null, room, {});
  const at = (x, z) => standAt(scene.userData.floorplan, x, z, DECKS.lab);
  tick(0);
  assert.ok(at(0.43, -2.47));
  assert.deepEqual(missedJoins([
    ['bench to service frame', scene.userData.floorplan, DECKS.lab, [-0.3, -1.7], [-0.3, -3.8]],
    ['service frame into bore', scene.userData.floorplan, DECKS.lab, [-0.2, -3.8], [-0.2, -5.4]],
  ]), []);
  press('xenonite', 1);
  tick(0.5);
  assert.equal(room.control.podAssembly.visible, true);
  assert.equal(room.lab.shell.visible, false);
  press('lab-layout', 1);
  tick(1);
  assert.equal(room.control.podAssembly.visible, false);
  assert.equal(room.lab.shell.visible, true);
  assert.equal(at(0.43, -2.47), null);
  assert.ok(at(-0.55, -2.47));
  press('lab-layout', 2);
  tick(1.5);
  assert.equal(room.lab.shell.visible, false);
  assert.equal(room.lab.xenonite.visible, true);
  assert.equal(at(0, -3.15), null);
  assert.ok(at(0, -3.8));
  press('lab-layout', 3);
  tick(2);
  assert.ok(at(0, -3.15));
  assert.equal(room.lab.lit, true);
});

test("Hail Mary's centrifuge stays locked on the berth and spins up only in orbit", async () => {
  const control = await import('./control.js');
  const own = control.build({ zones: { control: new THREE.Group() } });
  const fuge = control.controls.find((entry) => entry.id === 'centrifuge');
  control.idle(0, own, { phase: 'docked' });
  fuge.move(0, own, { on: true, count: 1 });
  for (let t = 0.05; t < 12; t += 0.05) control.idle(t, own, { phase: 'docked' });
  assert.equal(own.fuge.k, 0);
  for (let t = 12; t < 12.5; t += 0.05) control.idle(t, own, { phase: 'orbit' });
  fuge.move(0, own, { on: false, count: 2 });
  for (let t = 12.5; t < 23; t += 0.05) control.idle(t, own, { phase: 'orbit' });
  assert.equal(own.fuge.k, 1);
  for (let t = 23; t < 30; t += 0.05) control.idle(t, own, { phase: 'lift', flight: 0.5 });
  assert.equal(own.fuge.k, 0);
});

test("Hail Mary's observation camera updates its physical screen on view and holds between ticks", () => {
  const scene = new THREE.Scene();
  const room = hailmary.interior.build(scene);
  const monitor = scene.getObjectByName('hm-observation-monitor');
  const legend = scene.getObjectByName('hm-observation-camera-legend');
  const zone = monitor.parent;
  const view = new THREE.PerspectiveCamera(55, 16 / 9, 0.05, 100);
  view.position.set(0.8, 11.55, 0.88);
  const point = (x, z) => {
    view.lookAt(x, 11.55, z);
    view.updateMatrixWorld();
  };
  scene.updateMatrixWorld(true);
  const outerTarget = new THREE.WebGLRenderTarget(16, 16);
  let target = outerTarget;
  let captures = 0;
  const renderer = {
    xr: { enabled: false },
    shadowMap: { autoUpdate: true },
    info: { autoReset: true },
    autoClear: true,
    getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0,
    setRenderTarget: (next) => { target = next; },
    render: (root, camera) => {
      assert.equal(target.texture, monitor.material.map);
      assert.equal(monitor.visible || legend.visible, false);
      captures += 1;
      root.onBeforeRender(renderer, root, camera, target);
    },
  };
  const draw = () => scene.onBeforeRender(renderer, scene, view, target);
  point(-1, 0.88);
  draw();
  assert.equal(captures, 0);
  point(1.55, 0.88);
  draw();
  draw();
  assert.equal(captures, 1);
  hailmary.idle(0.25, null, null, room);
  zone.visible = false;
  draw();
  assert.equal(captures, 1);
  zone.visible = true;
  draw();
  assert.equal(captures, 2);
  assert.equal(target, outerTarget);
  assert.equal(monitor.visible && legend.visible, true);
  outerTarget.dispose();
});

///////////////
// Probed as a judge probes it
///////////////

const { kit } = await import('../../../storyboard/shipkit.js');
const NEAR = 0.1;                                   // the camera's near plane (world/main.js)
const CELL = 0.25;
const REACH = { x: [-3, 3], y: [-0.5, 23.5], z: [-7.3, 8] };

// Everything drawn in the rooms with the car at the deck, its gate open, or at the top, the outer
// hatch open, the ship on its berth: its faces as triangles in a grid of 0.25 m cells.
const drawnAboard = (level) => {
  const m = kit(hailmary.accent, hailmary.paint);
  const scene = new THREE.Scene();
  const room = hailmary.interior.build(scene, m);
  const parts = build(new THREE.Group(), m);
  const feet = level === 'top' ? { x: 0, y: DECKS.top, z: 5.0 } : { x: 0, y: DECKS.car, z: 5.6 };
  hailmary.interior.doors(1, parts, room);
  for (let t = 0; t <= 4; t += 0.1) hailmary.idle(t, parts, {}, room, { phase: 'docked', feet, zone: 'lift', ajar: 1 });
  scene.updateMatrixWorld(true);
  const shown = (object) => {
    for (let at = object; at; at = at.parent) if (!at.visible) return false;
    return true;
  };
  const solid = [];
  scene.traverse((child) => {
    if (!child.isMesh || !shown(child)) return;
    if ([].concat(child.material).every((material) => material.visible === false || (material.transparent && material.opacity < 0.02))) return;
    solid.push(child);
  });
  const cells = new Map();
  const cell = (v, axis) => Math.floor(Math.min(REACH[axis][1], Math.max(REACH[axis][0], v)) / CELL);
  const each = (box, visit) => {
    for (let i = cell(box.min.x, 'x'); i <= cell(box.max.x, 'x'); i += 1) {
      for (let j = cell(box.min.y, 'y'); j <= cell(box.max.y, 'y'); j += 1) {
        for (let k = cell(box.min.z, 'z'); k <= cell(box.max.z, 'z'); k += 1) visit(`${i},${j},${k}`);
      }
    }
  };
  const reach = new THREE.Box3(new THREE.Vector3(REACH.x[0], REACH.y[0], REACH.z[0]), new THREE.Vector3(REACH.x[1], REACH.y[1], REACH.z[1]));
  const place = new THREE.Matrix4();
  for (const mesh of solid) {
    const { position } = mesh.geometry.attributes;
    const index = mesh.geometry.index;
    const count = index ? index.count : position.count;
    const copies = mesh.isInstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(copy, place).premultiply(mesh.matrixWorld);
      else place.copy(mesh.matrixWorld);
      for (let i = 0; i + 2 < count; i += 3) {
        const corner = (n) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + n) : i + n).applyMatrix4(place);
        const face = new THREE.Triangle(corner(0), corner(1), corner(2));
        const box = new THREE.Box3().setFromPoints([face.a, face.b, face.c]);
        if (!box.intersectsBox(reach)) continue;
        face.name = mesh.name || mesh.parent?.name || 'unnamed';
        face.side = [].concat(mesh.material)[0].side;
        each(box, (key) => {
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(face);
        });
      }
    }
  }
  const near = (point, r) => {
    const seen = new Set();
    const out = [];
    each(new THREE.Box3(point.clone().subScalar(r), point.clone().addScalar(r)), (key) => {
      for (const face of cells.get(key) ?? []) if (!seen.has(face)) { seen.add(face); out.push(face); }
    });
    return out;
  };
  const spot = new THREE.Vector3();
  // How far the nearest drawn face is from a point, out to r, and which it is.
  const clear = (point, r) => {
    let best = { d: r, name: null };
    for (const face of near(point, r)) {
      const d = face.closestPointToPoint(point, spot).distanceTo(point);
      if (d < best.d) best = { d, name: face.name };
    }
    return best;
  };
  // The first drawn face a ray from `from` toward `to` meets before it, or null. `sided`, as
  // THREE.Raycaster does it: a face is met only from the side its material draws.
  const crosses = (from, to, sided = false) => {
    const ray = new THREE.Ray(from, to.clone().sub(from).normalize());
    const long = from.distanceTo(to);
    const box = new THREE.Box3().setFromPoints([from, to]);
    let hit = null;
    for (const face of near(box.getCenter(new THREE.Vector3()), long / 2 + CELL)) {
      const front = !sided || face.side === THREE.DoubleSide || face.side === undefined;
      const [a, c] = sided && face.side === THREE.BackSide ? [face.c, face.a] : [face.a, face.c];
      if (!ray.intersectTriangle(a, face.b, c, !front, spot)) continue;
      const d = spot.distanceTo(from);
      if (d < long - 0.001 && (!hit || d < hit.d)) hit = { d, name: face.name, at: spot.clone() };
    }
    return hit;
  };
  // The drawn floor straight down from 0.5 m over (x, y, z): its height, or null.
  const down = new THREE.Vector3(0, -1, 0);
  const floor = (x, y, z) => {
    const from = new THREE.Vector3(x, y + 0.5, z);
    const hit = crosses(from, from.clone().addScaledVector(down, 1.5), true);
    return hit ? y + 0.5 - hit.d : null;
  };
  return { clear, crosses, floor };
};

// Every 10 cm of floor the plan walks, doors open, by the car's level it is seen at: each shape of
// each area (the gate's strip, the inner door's, the ladder's heads among them), and which of them
// the feet can walk to from each area's spawn and from where each lift and ladder sets them down.
// The strip's overrun past the gate is the porch's to stand on, and is left out.
const footing = () => {
  const standing = (y) => (x, z) => standAt(plan, x, z, y, true);
  const points = [];
  const bounds = (shape) => {
    if (shape.kind === 'rect') return [shape.at[0] - shape.half[0], shape.at[0] + shape.half[0], shape.at[1] - shape.half[1], shape.at[1] + shape.half[1]];
    if (shape.kind === 'circle') return [shape.at[0] - shape.r, shape.at[0] + shape.r, shape.at[1] - shape.r, shape.at[1] + shape.r];
    const xs = shape.points.map(([x]) => x);
    const zs = shape.points.map(([, z]) => z);
    return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  };
  const key = (x, z, y) => `${Math.round(x * 10)},${Math.round(z * 10)},${y.toFixed(2)}`;
  const byKey = new Map();
  for (const area of plan.areas) {
    for (const shape of area.shapes) {
      const [x0, x1, z0, z1] = bounds(shape);
      for (let i = Math.ceil(x0 * 10 - 1e-9); i <= Math.floor(x1 * 10 + 1e-9); i += 1) {
        for (let j = Math.ceil(z0 * 10 - 1e-9); j <= Math.floor(z1 * 10 + 1e-9); j += 1) {
          const [x, z] = [i / 10, j / 10];
          const y = shape.floor ? shape.floor(x, z) : shape.y;
          const at = standAt(plan, x, z, y, true);
          if (!at || pastGate(z, at.y) || byKey.has(key(x, z, at.y))) continue;
          const point = { x, y: at.y, z, where: at.area, level: at.y < DECKS.dorm - 1 ? 'deck' : 'top', standing: standing(at.y) };
          byKey.set(key(x, z, at.y), point);
          points.push(point);
        }
      }
    }
  }
  const seeds = [...plan.areas.map((area) => area.spawn.at), ...controls.filter((control) => control.act === 'go').map((control) => control.to.at)];
  const queue = [];
  for (const [x, y, z] of seeds) {
    const start = points.find((point) => Math.abs(point.y - y) < 0.05 && Math.hypot(point.x - x, point.z - z) < 0.08);
    if (start && !start.reached) { start.reached = true; queue.push(start); }
  }
  while (queue.length) {
    const from = queue.pop();
    for (const [dx, dz] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) {
      const step = walkStep({ x: from.x, y: from.y, z: from.z }, dx, dz, from.standing, plan);
      if (!step || Math.hypot(step.x - from.x - dx, step.z - from.z - dz) > 1e-6) continue;
      const to = byKey.get(key(step.x, step.z, step.y));
      if (to && !to.reached) { to.reached = true; queue.push(to); }
    }
  }
  return points;
};

// From each point a stride of 12 cm in each of eight ways, as walkStep takes it: where the feet
// stop against a wall or a jamb, or where they get to.
const strides = (point) => {
  const ends = [];
  for (let k = 0; k < 8; k += 1) {
    const a = (k * Math.PI) / 4;
    const [dx, dz] = [Math.sin(a) * 0.12, Math.cos(a) * 0.12];
    const step = walkStep({ x: point.x, y: point.y, z: point.z }, dx, dz, point.standing, plan);
    if (step) { ends.push({ x: step.x, y: step.y, z: step.z, moved: true }); continue; }
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 20; i += 1) {
      const mid = (lo + hi) / 2;
      if (point.standing(point.x + dx * mid, point.z + dz * mid)) lo = mid; else hi = mid;
    }
    ends.push({ x: point.x + dx * lo, y: point.y, z: point.z + dz * lo, moved: false });
  }
  return ends;
};

// What failed, counted by area and part, the nearest first: the message of a failing probe.
const tally = (rows) => {
  const groups = new Map();
  for (const { group, d, x, z } of rows) {
    const kept = groups.get(group) ?? { n: 0, d: Infinity, x: [Infinity, -Infinity], z: [Infinity, -Infinity] };
    groups.set(group, { n: kept.n + 1, d: Math.min(kept.d, d ?? Infinity), x: [Math.min(kept.x[0], x), Math.max(kept.x[1], x)], z: [Math.min(kept.z[0], z), Math.max(kept.z[1], z)] });
  }
  const span = ([a, b]) => `${a.toFixed(2)} to ${b.toFixed(2)}`;
  return [...groups].map(([group, { n, d, x, z }]) => `${group}: ${n}${Number.isFinite(d) ? `, nearest ${d.toFixed(3)} m` : ''}, x ${span(x)}, z ${span(z)}`).join('; ');
};

const drawn = { deck: drawnAboard('deck'), top: drawnAboard('top') };
const points = footing();

test("Hail Mary: a drawn floor lies within 5 cm under every 10 cm of floor the plan walks, doorways and ladder heads included", () => {
  assert.ok(points.length > 3800, `${points.length} points`);
  assert.ok(points.filter((point) => point.reached).length > 0.9 * points.length, 'nearly all of it is walked to');
  const missed = [];
  for (const { x, y, z, where, level } of points) {
    const at = drawn[level].floor(x, y, z);
    if (at === null || Math.abs(at - y) > 0.05) missed.push({ group: `${where} at ${y.toFixed(2)}`, x, z, text: `${where} (${x.toFixed(1)}, ${z.toFixed(1)}) floor ${y.toFixed(2)}: ${at === null ? 'nothing drawn' : `drawn at ${at.toFixed(3)}`}` });
  }
  assert.deepEqual(missed.slice(0, 60).map((row) => row.text), [], `${missed.length} points with no drawn floor: ${tally(missed)}`);
});

// The wall walk from some of the points: places too near the eye, and strides that go through a
// wall, off the drawn floor or off the porch.
const walkFrom = (some) => {
  const tight = [];
  const through = [];
  for (const point of some) {
    const seen = drawn[point.level];
    for (const end of [point, ...strides(point)]) {
      const eye = new THREE.Vector3(end.x, end.y + plan.eye, end.z);
      const near = seen.clear(eye, NEAR + 0.05);
      if (near.name) tight.push({ group: `${point.where} ${near.name}`, d: near.d, x: end.x, z: end.z, text: `${point.where} (${end.x.toFixed(2)}, ${end.z.toFixed(2)}): ${near.name} ${near.d.toFixed(3)} m from the eye` });
      if (!end.moved || !point.reached) continue;
      if (pastGate(end.z, end.y)) {
        if (!onPorch(end.x, end.y, end.z)) through.push({ group: `${point.where} off the porch`, x: end.x, z: end.z, text: `${point.where} (${end.x.toFixed(2)}, ${end.z.toFixed(2)}): past the gate, not on the porch's floor` });
      } else {
        const at = seen.floor(end.x, end.y, end.z);
        if (at === null || Math.abs(at - end.y) > 0.05) through.push({ group: `${point.where} no floor`, x: end.x, z: end.z, text: `${point.where} (${end.x.toFixed(2)}, ${end.z.toFixed(2)}): no drawn floor` });
      }
      const level = Math.max(point.y, end.y);
      for (const lift of [0.3, 1.0]) {
        const wall = seen.crosses(new THREE.Vector3(point.x, level + lift, point.z), new THREE.Vector3(end.x, level + lift, end.z));
        if (wall) through.push({ group: `${point.where} through ${wall.name}`, x: end.x, z: end.z, text: `${point.where} (${point.x.toFixed(2)}, ${point.z.toFixed(2)}) to (${end.x.toFixed(2)}, ${end.z.toFixed(2)}): through ${wall.name} at ${lift} m, (${wall.at.toArray().map((v) => v.toFixed(2)).join(', ')})` });
      }
    }
  }
  return { tight, through };
};

// The points cut into the parts the wall walk is taken in: an area at a time, a big area in bands
// of at most BAND points in the order they were laid down, so no one part runs long.
const BAND = 400;
const walkParts = (() => {
  const byArea = new Map();
  for (const point of points) byArea.set(point.where, [...(byArea.get(point.where) ?? []), point]);
  const parts = [];
  for (const [where, some] of byArea) {
    const n = Math.ceil(some.length / BAND);
    for (let i = 0; i < n; i += 1) parts.push({ name: n > 1 ? `${where}, band ${i + 1} of ${n}` : where, points: some.slice(i * BAND, (i + 1) * BAND) });
  }
  return parts;
})();

test("Hail Mary: the wall walk's parts take every point the plan walks exactly once", () => {
  assert.equal(walkParts.reduce((sum, part) => sum + part.points.length, 0), points.length);
  assert.equal(new Set(walkParts.flatMap((part) => part.points)).size, points.length);
});

for (const part of walkParts) {
  test(`Hail Mary: walking at every wall and jamb in ${part.name} keeps the eye past the near plane and the feet on drawn floor`, () => {
    const { tight, through } = walkFrom(part.points);
    assert.deepEqual(tight.slice(0, 40).map((row) => row.text), [], `${tight.length} places too near the eye: ${tally(tight)}`);
    assert.deepEqual(through.slice(0, 60).map((row) => row.text), [], `${through.length} strides past a wall: ${tally(through)}`);
  });
}
