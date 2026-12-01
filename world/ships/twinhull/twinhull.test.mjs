// The Twinhull's own tests: its airstair is where its floor says, its floor plan joins up from the
// stair to every room, its ladder lands on floors, its controls are whole, its drives and lift nozzles
// follow the flight, and its burn is the same every time.
//
//   node --test world/ships/twinhull/twinhull.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { indexProbeMeshes } from './probe-bvh.mjs';

// The hull's lettering and the displays are drawn on a canvas; here one that draws nothing.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { standAt, floorsAt, walkStep } = await import('../../floorplan.js');
const { missedJoins } = await import('../testkit.mjs');
const { default: twinhull, driveLevel, liftLevel } = await import('../twinhull.js');
const P = await import('./plan.js');
const { stage, create } = await import('./burn.js');
const { idle: hullIdle } = await import('./hull.js');

const plan = twinhull.interior.plan;
const controls = twinhull.interior.controls;
const { STAIR, SILL, MAIN, POD, LAYOUT, LADDER, stepY } = P;

// The plan with every door open: its door strips walked like any floor.
const opened = { ...plan, areas: plan.areas.map((area) => ({ ...area, shapes: area.shapes.map(({ door, ...shape }) => shape) })) };

// The hull, built, with the airstair `ajar` of the way down.
function hullAt(ajar) {
  const g = new THREE.Group();
  const parts = twinhull.build(g, kit(twinhull.accent, twinhull.paint));
  twinhull.interior.doors(ajar, parts, {});
  g.updateMatrixWorld(true);
  return { g, parts };
}

// The meshes of the hull's airstair.
const stairMeshes = (parts) => {
  const found = [];
  parts.stair.upper.traverse((child) => {
    if (child.isMesh) found.push(child);
  });
  return found;
};

test('the airstair down has its treads where the floor says, from the deck at its foot to the bay floor at its head', () => {
  const { parts } = hullAt(1);
  const treads = stairMeshes(parts).filter((mesh) => mesh.name.endsWith('-tread'));
  const caster = new THREE.Raycaster();
  for (let k = 1; k <= STAIR.steps; k += 1) {
    const z = STAIR.hinge[2] + (k - 0.5) * STAIR.going;
    caster.set(new THREE.Vector3(0, MAIN + 1, z), new THREE.Vector3(0, -1, 0));
    const hit = caster.intersectObjects(treads, false)[0];
    assert.ok(hit, `tread ${k} is there`);
    assert.ok(Math.abs(hit.point.y - stepY(z)) < 0.005, `tread ${k} stands at ${stepY(z).toFixed(3)} (it is at ${hit.point.y.toFixed(3)})`);
  }
  assert.equal(stepY(STAIR.foot - 0.05), 0, 'the foot plate rests on the deck');
  assert.equal(stepY(STAIR.hinge[2] - 0.05), MAIN, 'the head meets the bay floor');
});

test('the airstair stowed lies in its well, flush with the bay floor and up out of the tunnel', () => {
  const { parts } = hullAt(0);
  const box = new THREE.Box3().setFromObject(parts.stair.upper, true);
  assert.ok(box.min.y > P.BELLY - 0.45, `nothing hangs below the tunnel's roof (lowest ${box.min.y.toFixed(2)})`);
  assert.ok(box.max.y < MAIN + 0.25, `nothing stands far over the bay floor (highest ${box.max.y.toFixed(2)})`);
  assert.ok(box.min.z > STAIR.hinge[2] - 0.15 && box.max.z < STAIR.end + 0.15, `it lies within the well, ${STAIR.hinge[2]} to ${STAIR.end.toFixed(2)} (it is ${box.min.z.toFixed(2)} to ${box.max.z.toFixed(2)})`);
});

test('the porch has no floor on the stair while it moves, its treads once it is down, and the deck clear under it while shut', () => {
  const z = SILL[2] + 0.3;
  assert.equal(plan.porch.floor(0, z, 0.5), null, 'no tread to stand on until it is down');
  assert.equal(plan.porch.floor(0, STAIR.foot - 0.1, 0.5), 0, 'the deck runs on to the foot while it moves');
  assert.equal(plan.porch.floor(0, z, 1), stepY(z));
  assert.equal(plan.porch.floor(0, STAIR.foot - 0.1, 0), 0, 'the deck where the stair comes down within a step of it');
  assert.equal(plan.porch.floor(0, SILL[2] + 0.2, 0), null, 'not where it comes down over the head');
  assert.equal(plan.porch.floor(0, 0, 1), null, 'never behind the doorway');
  assert.equal(plan.porch.floor(0, plan.porch.stand[2], 0), 0, 'the deck where the owner is brought to stand');
});

test('boarding sets the owner down where the stair lowers by itself, facing up it', () => {
  const { stand, look } = plan.porch;
  const [x, , z] = plan.threshold.ship;
  const far = Math.hypot(stand[0] - x, stand[2] - z);
  const ahead = [look[0] - stand[0], look[2] - stand[2]];
  const toward = -(ahead[0] * Math.sin(plan.threshold.out) + ahead[1] * Math.cos(plan.threshold.out)) / Math.hypot(...ahead);
  assert.ok(far < 4.15, `within reach of the doors that open by themselves, 4.2 m, with room to spare (${far.toFixed(2)})`);
  assert.ok(toward > 0.45, `facing the doorway (${toward.toFixed(2)})`);
});

test('walking straight on at any pace goes from the deck up the stair the moment it is down', () => {
  for (const stride of [0.04, 0.09, 0.275]) {
    let z = plan.porch.stand[2];
    while (z - stride > SILL[2] && plan.porch.floor(0, z - stride, 0.5) !== null) z -= stride;
    let y = plan.porch.floor(0, z, 0.5);
    while (z - stride > SILL[2]) {
      z -= stride;
      const next = plan.porch.floor(0, z, P.DOWN);
      assert.ok(next !== null && Math.abs(next - y) <= plan.climb, `a stride of ${stride} is stopped at ${z.toFixed(2)}`);
      y = next;
    }
  }
});

test('a stride at any pace from the last tread outside lands on a tread past the sill, so the doorway takes the feet in', () => {
  const half = plan.threshold.half;
  for (const stride of [0.04, 0.09, 0.275]) {
    for (let z = SILL[2] + 0.001; z < SILL[2] + stride; z += 0.002) {
      const y = plan.porch.floor(0, z, 1);
      const next = plan.porch.floor(0, z - stride, 1);
      assert.ok(next !== null && Math.abs(next - y) <= plan.climb, `a stride of ${stride} from ${z.toFixed(3)} is stopped at the sill`);
      assert.ok(standAt(plan, 0, z - stride, next, true), `the room has the tread at ${(z - stride).toFixed(3)}`);
    }
  }
  assert.equal(plan.porch.floor(half + 0.02, SILL[2] - 0.1, 1), null, 'not past the sill beside the doorway');
  assert.equal(plan.porch.floor(0, SILL[2] - 0.1, 0.5), null, 'not past the sill until the stair is down');
  assert.equal(plan.porch.floor(0, SILL[2] - 2 * STAIR.going - 0.05, 1), null, 'no further in than a stride');
});

test('boarding says nothing on arrival, F on the porch only lowers the stair, and the owner is set down astern facing her', () => {
  assert.equal(plan.porch.hint, false, 'false shows no plate at all; a string or null shows one');
  assert.equal(plan.porch.opensOnly, true);
  const [x, , z] = plan.porch.exit;
  assert.ok(Math.abs(x) < 0.5, 'on the tunnel\'s line, so the way out faces up it');
  assert.ok(z < P.ENGINES.hull.at[2] - 1.5 && z > P.ENGINES.hull.at[2] - 3, 'astern of the drives, within a few metres of them');
  assert.equal(plan.porch.via(plan.porch.exit).length, 0, 'the walk back in from there is straight up the tunnel');
});

test('the glide in keeps a metre clear of both hulls and their engines from every side', () => {
  const clear = (x, z) => [-1, 1].every((side) => {
    const e = P.ENGINES.hull;
    if (Math.hypot(x - side * e.at[0], z - e.at[2]) < e.r + 0.3) return false;
    if (z < P.HULL.stern - 0.3 || z > P.HULL.stem + 0.3) return true;
    return Math.abs(x - side * P.HULL.x) >= P.HULL.half * P.hullAt(z).k + 0.3;
  });
  for (let a = 0; a < 360; a += 10) {
    for (const r of [11, 15, 22]) {
      const start = [Math.sin((a * Math.PI) / 180) * r, P.EYE, Math.cos((a * Math.PI) / 180) * r];
      if (!clear(start[0], start[2])) continue;
      const route = [start, ...plan.porch.via(start), plan.porch.stand];
      for (let i = 1; i < route.length; i += 1) {
        for (let k = 0; k <= 40; k += 1) {
          const x = route[i - 1][0] + ((route[i][0] - route[i - 1][0]) * k) / 40;
          const z = route[i - 1][2] + ((route[i][2] - route[i - 1][2]) * k) / 40;
          assert.ok(clear(x, z), `from ${start.map((v) => v.toFixed(1))} the leg ${i} passes ${x.toFixed(2)}, ${z.toFixed(2)}`);
        }
      }
    }
  }
});

test('the airstair stands still, every tread and rail in place, from the moment the feet may climb it', () => {
  const pose = (ajar) => {
    const { parts } = hullAt(ajar);
    return stairMeshes(parts).map((mesh) => mesh.matrixWorld.elements.map((v) => v.toFixed(6)).join());
  };
  assert.deepEqual(pose(P.DOWN), pose(1));
  assert.equal(plan.porch.floor(0, SILL[2] + 0.2, P.DOWN), stepY(SILL[2] + 0.2));
});

test('the airstair coming down stays clear of the eye of someone walking up to it', () => {
  const eyes = [];
  for (let z = STAIR.foot + 0.05; z >= SILL[2]; z -= 0.05) {
    if (plan.porch.floor(0, z, 0.5) === 0) for (const x of [-0.5, 0, 0.5]) eyes.push(new THREE.Vector3(x, P.EYE, z));
  }
  assert.ok(eyes.length > 0);
  const face = new THREE.Triangle();
  const on = new THREE.Vector3();
  for (let i = 0; i <= 40; i += 1) {
    for (const mesh of stairMeshes(hullAt(i / 40).parts)) {
      mesh.geometry.computeBoundingBox();
      const { index, attributes: { position } } = mesh.geometry;
      const corner = (n) => (index ? index.getX(n) : n);
      for (const eye of eyes) {
        const near = mesh.worldToLocal(eye.clone());
        if (mesh.geometry.boundingBox.distanceToPoint(near) > 0.06) continue;
        for (let n = 0; n < (index ?? position).count; n += 3) {
          face.a.fromBufferAttribute(position, corner(n));
          face.b.fromBufferAttribute(position, corner(n + 1));
          face.c.fromBufferAttribute(position, corner(n + 2));
          const clear = face.closestPointToPoint(near, on).distanceTo(near);
          assert.ok(clear > 0.06, `${mesh.name || 'a part of it'} at ${i / 40} open reaches the eye at ${eye.toArray().map((v) => v.toFixed(2))}`);
        }
      }
    }
  }
});

test('the doorway is on the stair at the riser under tread 11, its room the same point as its hull', () => {
  assert.deepEqual(plan.threshold.ship, plan.threshold.room);
  assert.equal(plan.threshold.scale, 1);
  assert.ok(Math.abs(SILL[1] - stepY(SILL[2] - 0.01)) < 1e-9, 'its sill is the tread just inside');
  assert.ok(stepY(SILL[2] + 0.01) + P.EYE + 0.07 <= P.BELLY + 1e-9, 'just outside it, the eye is under the tunnel\'s roof');
  assert.ok(stepY(SILL[2] - STAIR.going - 0.01) + P.EYE > P.BELLY, 'a step inside, the eye is up in the well');
});

test('a stride crosses each floor join of the Twinhull both ways', () => {
  const d = LAYOUT.doors;
  const joins = [
    ['stair head onto the bay floor', opened, MAIN, [0, STAIR.hinge[2] + 0.1], [0, STAIR.hinge[2] - 0.15]],
    ['stair tread to tread', opened, stepY(0.0), [0, -0.1], [0, 0.2]],
    ['stair through the doorway', opened, SILL[1], [0, SILL[2] - 0.1], [0, SILL[2] + 0.2]],
    ['bay through the port door into the cabin', plan, MAIN, [1.8, d.z], [2.9, d.z]],
    ['bay through the starboard door into the middeck', plan, MAIN, [-1.8, d.z], [-2.9, d.z]],
    ['flight deck to the aft station', plan, POD, [0, 1.35], [0, 1.0]],
  ];
  assert.deepEqual(missedJoins(joins), []);
});

test('the ladder sets the owner down on the flight deck going up and on the bay floor going down', () => {
  for (const [name, to] of [['up', LADDER.up], ['down', LADDER.down]]) {
    const on = standAt(plan, to.at[0], to.at[2], to.at[1], true);
    assert.ok(on && Math.abs(on.y - to.at[1]) < 1e-6, `${name} lands on a floor`);
  }
  assert.equal(standAt(plan, LADDER.up.at[0], LADDER.up.at[2], POD, true).area, 'flightdeck');
  assert.equal(standAt(plan, LADDER.down.at[0], LADDER.down.at[2], MAIN, true).area, 'bay');
});

test("each of the Twinhull's seats has the pod's floor under its eye at a sitting height, and the feet cannot walk in under the jump seat", () => {
  for (const control of controls.filter((c) => c.act === 'sit')) {
    const [ex, ey, ez] = control.seat.eye;
    const under = standAt(plan, ex, ez, ey - 1.2, true);
    assert.ok(under, `${control.id}: a floor of the plan lies under the seated eye`);
    assert.ok(ey - under.y >= 0.8 && ey - under.y <= 1.6, `${control.id}: the eye is 0.8 to 1.6 m over it (${(ey - under.y).toFixed(2)})`);
  }
  const { JUMP } = P;
  const [ex, ey, ez] = JUMP.eye;
  const under = standAt(plan, ex, ez, POD, true);
  assert.equal(under.area, 'aftstation');
  assert.ok(Math.abs(ey - under.y - 1.15) < 1e-9, 'the jump seat is sat in 1.15 m over the aft station');
  const aft = plan.areas.find((area) => area.id === 'aftstation');
  const sat = aft.shapes.find((shape) => shape.seat);
  assert.ok(sat, 'the floor under the jump seat is marked as sat over');
  // Nothing of it can be stood on but the hole round the eye.
  const open = [];
  for (let x = sat.at[0] - sat.half[0]; x <= sat.at[0] + sat.half[0] + 1e-9; x += 0.01) {
    for (let z = sat.at[1] - sat.half[1]; z <= sat.at[1] + sat.half[1] + 1e-9; z += 0.01) if (standAt(plan, x, z, POD, true)) open.push([x, z]);
  }
  assert.ok(open.length > 0 && open.every(([x, z]) => Math.hypot(x - ex, z - ez) < 0.1), `only the hole round the eye is open (${open.length} points)`);
  // Walked at from where the seat stands the owner up, in strides of 5 cm: the feet stop where the
  // walked floor always stopped, 0.75 m off the middle line.
  const standing = (x, z) => standAt(plan, x, z, POD, true);
  for (const z of [ez - 0.2, ez, ez + 0.2]) {
    const feet = { x: JUMP.stand[0], y: POD, z };
    for (let n = 0; n < 40; n += 1) {
      const step = walkStep(feet, -0.05, 0, standing, plan);
      if (!step) break;
      Object.assign(feet, { x: step.x, z: step.z });
    }
    assert.ok(feet.x >= -0.75 - 1e-6, `at z ${z.toFixed(1)} the feet stop at the walked floor's edge (x ${feet.x.toFixed(3)})`);
  }
});

test("the Twinhull's controls all have their parts, with one helm seat, one way out, one way home and the stair", () => {
  const scene = new THREE.Scene();
  twinhull.interior.build(scene, kit(twinhull.accent, twinhull.paint));
  for (const control of controls) assert.ok(scene.getObjectByName(control.part), `${control.id} has its part ${control.part}`);
  assert.equal(controls.filter((c) => c.act === 'sit' && c.seat?.helm).length, 1);
  assert.equal(controls.filter((c) => c.act === 'depart').length, 1);
  assert.equal(controls.filter((c) => c.act === 'home').length, 1);
  assert.equal(controls.filter((c) => c.act === 'doors').length, 1);
  assert.equal(controls.filter((c) => c.act === 'go').length, 2);
});

test('the drives are banked low on the berth and full through the burn; the lift nozzles blow only leaving and settling', () => {
  assert.ok(driveLevel({ phase: 'docked' }) < 0.15);
  assert.equal(driveLevel({ phase: 'jump' }), 1);
  assert.equal(liftLevel({ phase: 'lift', flight: 0 }), 1);
  assert.equal(liftLevel({ phase: 'lift', flight: 1 }), 0);
  assert.equal(liftLevel({ phase: 'land', flight: 0.1 }), 1);
  for (const phase of ['docked', 'jump', 'drop', 'orbit']) assert.equal(liftLevel({ phase, flight: 1 }), 0, phase);
});

test("the Twinhull's burn shows the same at the same moment, kicks in, cuts out, and lets go of what it made", () => {
  assert.deepEqual(stage(0.4), stage(0.4));
  assert.equal(stage(0).kick, 0);
  assert.ok(stage(0.5).kick > 0.99 && stage(0.5).trail > 0.99);
  assert.equal(stage(1).kick, 0);
  const effect = create({ outbound: true });
  const eye = new THREE.PerspectiveCamera();
  for (const p of [0, 0.3, 0.6, 1]) effect.frame(p, eye, true);
  effect.dispose();
});

// The middeck built alone into a zone of its own, and its airlock control.
async function middeckAlone() {
  const middeck = await import('./middeck.js');
  const zone = new THREE.Group();
  zone.userData.zone = 'middeck';
  const own = middeck.build({ zones: { middeck: zone } });
  zone.updateMatrixWorld(true);
  return { middeck, zone, own, airlock: middeck.controls.find((c) => c.id === 'middeck-airlock') };
}

test('the middeck airlock hatch swings open into the chamber, clear of the walked floor, and back shut', async () => {
  const { own, airlock, middeck } = await middeckAlone();
  const fore = Math.max(...plan.areas.find((a) => a.id === 'middeck').shapes[0].points.map(([, z]) => z));
  airlock.move(1, own, { on: true, count: 1 });
  assert.equal(own.airlock.hinge.rotation.y, middeck.AIRLOCK_OPEN);
  own.airlock.part.updateMatrixWorld(true);
  const open = new THREE.Box3().setFromObject(own.airlock.leaf);
  assert.ok(open.min.z > fore, `the open hatch stands forward of the floor's end at ${fore} (it reaches back to ${open.min.z.toFixed(2)})`);
  assert.ok(open.max.z < LAYOUT.airlock.at[2] + 1.3, 'and inside the chamber, about 1.2 m deep');
  airlock.move(0.5, own, { on: false, count: 2 });
  assert.ok(own.airlock.hinge.rotation.y > 0 && own.airlock.hinge.rotation.y < middeck.AIRLOCK_OPEN, 'it swings back from where it stood');
  airlock.move(1, own, { on: false, count: 2 });
  assert.equal(own.airlock.hinge.rotation.y, 0);
});

test("the middeck's ports are windows on the outboard wall at the plan's LAYOUT.ports, 4.1 m up", async () => {
  const { zone } = await middeckAlone();
  const panes = zone.children.filter((child) => child.userData.outside === 'window');
  assert.equal(panes.length, 1);
  const caster = new THREE.Raycaster();
  for (const z of LAYOUT.ports) {
    caster.set(new THREE.Vector3(LAYOUT.middeck.x, MAIN + 1.1, z), new THREE.Vector3(-1, 0, 0));
    const hit = caster.intersectObjects(panes, false)[0];
    assert.ok(hit, `a pane at z ${z}`);
    assert.ok(hit.point.x < LAYOUT.lockers2.x, 'set back in the hull, outboard of the lockers');
  }
});

test("the middeck's lamps go out when another part puts them out, and light again", async () => {
  const { middeck, own } = await middeckAlone();
  assert.equal(own.lamps.lights.length, 2);
  own.lamps.lit = false;
  middeck.idle(0, own, { zone: 'middeck' });
  assert.ok(own.lamps.lights.every((light) => light.intensity === 0));
  own.lamps.lit = true;
  middeck.idle(0, own, { zone: 'middeck' });
  assert.ok(own.lamps.lights.every((light) => light.intensity > 0));
  assert.equal(own.fill.visible, true, 'its fill is on while the owner is in it');
  middeck.idle(0, own, { zone: 'bay' });
  assert.equal(own.fill.visible, false, 'and off from the bay');
});

// The ramp bay built alone into a zone of its own.
async function rampAlone() {
  const ramp = await import('./ramp.js');
  const zone = new THREE.Group();
  zone.userData.zone = 'bay';
  const own = ramp.build({ zones: { bay: zone } });
  zone.updateMatrixWorld(true);
  const lights = [];
  zone.traverse((child) => {
    if (child.isPointLight) lights.push(child);
  });
  return { ramp, zone, own, lights, control: (id) => ramp.controls.find((c) => c.id === id) };
}

test('the ramp bay holds four lamps: three cool strips where the plan puts them and the warm one over the well', async () => {
  const { lights } = await rampAlone();
  assert.equal(lights.length, 4);
  const near = (light, [x, y, z]) => Math.hypot(light.position.x - x, light.position.z - z) < 0.05 && Math.abs(light.position.y - y) < 0.4;
  for (const at of LAYOUT.bayLamps) assert.ok(lights.some((light) => near(light, at) && light.color.getHexString() === 'e6eeff'), `a cool strip at ${at}`);
  assert.ok(lights.some((light) => near(light, LAYOUT.stairLamp) && light.color.getHexString() === 'ffc877'), 'the warm lamp over the well');
});

test("the bay's light switch puts the strip lamps out and lights them again, and leaves the stair's lamp lit", async () => {
  const { ramp, own, lights, control } = await rampAlone();
  const lit = own.lights.map((light) => light.intensity);
  const warm = lights.find((light) => !own.lights.includes(light));
  const work = (on, from) => {
    control('bay-lights').move(1, own, { on, count: 1 });
    for (let t = from; t <= from + 1; t += 0.05) ramp.idle(t, own, { zone: 'bay' });
  };
  work(true, 0);
  assert.ok(own.lights.every((light) => light.intensity === 0), 'out');
  assert.ok(warm.intensity > 0, "the stair's lamp still lit");
  work(false, 2);
  assert.deepEqual(own.lights.map((light) => light.intensity), lit, 'lit again');
});

test('the stair lever stands up while the stair is stowed and swings down with it', async () => {
  const { ramp, own } = await rampAlone();
  const tip = () => {
    own.lever.updateMatrixWorld(true);
    return own.lever.localToWorld(new THREE.Vector3(0, 0.18, 0));
  };
  ramp.doors(0, own);
  const up = tip();
  ramp.doors(1, own);
  const down = tip();
  assert.ok(up.y > LAYOUT.rampLever[1] + 0.05 && down.y < LAYOUT.rampLever[1] - 0.05);
  assert.ok(up.z < LAYOUT.rampLever[2] && down.z < LAYOUT.rampLever[2], 'toward whoever stands at it, aft');
});

test("the bay's placards each have a place of their own on the canvas", async () => {
  const { PLATES, ATLAS } = await import('./ramp.js');
  const rects = Object.values(PLATES).map((plate) => plate.at);
  for (const [x, y, w, h] of rects) assert.ok(x >= 0 && y >= 0 && x + w <= ATLAS[0] && y + h <= ATLAS[1]);
  for (let i = 0; i < rects.length; i += 1) {
    for (let k = i + 1; k < rects.length; k += 1) {
      const [a, b] = [rects[i], rects[k]];
      assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], `${i} and ${k} apart`);
    }
  }
});

test('what hangs round the hull while boarding lines the well, inside its opening in the tunnel roof', async () => {
  const ramp = await import('./ramp.js');
  const g = new THREE.Group();
  ramp.cockpit(g);
  const wall = g.getObjectByName('twinhull-well-wall');
  assert.ok(wall, 'the well is lined');
  wall.geometry.computeBoundingBox();
  const box = wall.geometry.boundingBox;
  assert.ok(box.max.x <= LAYOUT.well.half && box.min.x >= -LAYOUT.well.half);
  assert.ok(box.min.z >= LAYOUT.well.aft && box.max.z <= LAYOUT.well.fore && box.max.y <= MAIN);
});

// The cabin's rooms built, and its own module, for the cabin's tests.
const cabinPart = await import('./cabin.js');
function cabinBuilt() {
  const scene = new THREE.Scene();
  const parts = twinhull.interior.build(scene, kit(twinhull.accent, twinhull.paint));
  scene.updateMatrixWorld(true);
  return { scene, parts, zone: scene.getObjectByName('zone:cabin') };
}
const lampsIn = (zone) => {
  const found = [];
  zone.traverse((child) => {
    if (child.isPointLight) found.push(child);
  });
  return found;
};

test("the cabin's switch puts its two lamps out and lights them again, and the flight deck's switch puts them out too", () => {
  const { parts, zone } = cabinBuilt();
  const lamps = lampsIn(zone);
  assert.equal(lamps.length, 2);
  for (const [i, at] of LAYOUT.cabinLamps.entries()) assert.ok(Math.hypot(lamps[i].position.x - at[0], lamps[i].position.z - at[2]) < 1e-6, `lamp ${i} under ${at}`);
  const control = controls.find((c) => c.id === 'cabin-lights');
  assert.ok(lamps.every((lamp) => lamp.intensity > 0), 'lit as found');
  control.move(1, parts, { on: true, count: 1 });
  assert.ok(lamps.every((lamp) => lamp.intensity === 0), 'out after one click');
  control.move(1, parts, { on: false, count: 2 });
  assert.ok(lamps.every((lamp) => lamp.intensity > 0), 'lit after two');
  zone.userData.lampsOff = true;
  cabinPart.idle(0, parts.cabin, { zone: 'cabin', phase: 'docked' });
  assert.ok(lamps.every((lamp) => lamp.intensity === 0), 'out while the flight deck says so');
  zone.userData.lampsOff = false;
  cabinPart.idle(0, parts.cabin, { zone: 'cabin', phase: 'docked' });
  assert.ok(lamps.every((lamp) => lamp.intensity > 0), 'lit again once it does not');
});

test("the cabin's controls each name a part of the cabin's own", () => {
  const { scene, zone } = cabinBuilt();
  for (const control of controls.filter((c) => c.id.startsWith('cabin-'))) {
    const part = scene.getObjectByName(control.part);
    let inCabin = false;
    for (let at = part; at; at = at.parent) inCabin ||= at === zone;
    assert.ok(inCabin, `${control.id}'s part ${control.part} is the cabin's`);
  }
});

test('the cabin has a window that looks out at every window place down the flank, in the window band', () => {
  const { zone } = cabinBuilt();
  const glass = zone.getObjectByName('twinhull-cabin-windows');
  assert.equal(glass.userData.outside, 'window');
  const p = glass.geometry.attributes.position;
  const [sill, head] = LAYOUT.windowBand;
  for (let i = 0; i < p.count; i += 1) assert.ok(p.getY(i) >= sill - 1e-6 && p.getY(i) <= head + 1e-6, 'within the band');
  for (const z of LAYOUT.cabinWindows) {
    let near = false;
    for (let i = 0; i < p.count && !near; i += 1) near = Math.abs(p.getZ(i) - z) < 0.2;
    assert.ok(near, `a window at z ${z}`);
  }
});

test('a seat is built over every seat the cabin floor blocks off', () => {
  const { zone } = cabinBuilt();
  const fabric = zone.getObjectByName('twinhull-cabin-fabric');
  const caster = new THREE.Raycaster();
  for (const z of LAYOUT.rows) for (const x of LAYOUT.seat.at) {
    caster.set(new THREE.Vector3(x, MAIN + 2, z + 0.03), new THREE.Vector3(0, -1, 0));
    const hit = caster.intersectObject(fabric, false)[0];
    assert.ok(hit && Math.abs(hit.point.y - (MAIN + 0.525)) < 0.03, `the cushion at [${x}, ${z}] (${hit?.point.y.toFixed(3)})`);
  }
});

test('each ring frame stands proud of the outboard wall by its flange, and the aisle runner has its stripes', async () => {
  const { zone } = cabinBuilt();
  const caster = new THREE.Raycaster();
  const first = (x, y, z, dir) => { caster.set(new THREE.Vector3(x, y, z), dir); return caster.intersectObject(zone, true).find((h) => h.object.isMesh && h.object.visible); };
  const rib = first(LAYOUT.cabin.x, 4.3, LAYOUT.rows[0], new THREE.Vector3(1, 0, 0));
  const edge = LAYOUT.cabin.x + (await import('./plan.js')).hullInside(0);
  assert.ok(rib && edge - rib.point.x > 0.03, `the frame at row 1 stands ${(edge - rib?.point.x).toFixed(3)} m proud of the wall`);
  const stripe = first(LAYOUT.cabin.x + 0.33, MAIN + 1, LAYOUT.rows[2] + 0.2, new THREE.Vector3(0, -1, 0));
  const plain = first(LAYOUT.cabin.x, MAIN + 1, LAYOUT.rows[2] + 0.2, new THREE.Vector3(0, -1, 0));
  assert.ok(stripe.point.y > plain.point.y + 0.001, 'the runner stripe lies over the runner');
});

test("a window's shade pulls down to close it and pushes back up", () => {
  const { parts } = cabinBuilt();
  const shades = parts.cabin.shades;
  const control = controls.find((c) => c.id === 'cabin-shade-1');
  const [sill, head] = LAYOUT.windowBand;
  control.move(1, parts, { on: true, count: 1 });
  assert.ok(shades.drop[0] > head - sill - 0.05, `drawn down (${shades.drop[0].toFixed(2)})`);
  control.move(1, parts, { on: false, count: 2 });
  assert.ok(shades.drop[0] < 0.05, `pushed up (${shades.drop[0].toFixed(2)})`);
});

test('a zone\'s windows are drawn only where the owner can see into it', () => {
  const at = (x, z, yaw = Math.PI) => ({ x, z, yaw });
  assert.ok(P.seesInto('pod', 'pod', at(0, 3)), 'its own');
  assert.ok(!P.seesInto('pod', 'bay', at(0, -2.4)), 'not through the bay ceiling');
  assert.ok(P.seesInto('pod', 'bay', at(LADDER.down.at[0], LADDER.down.at[2])), 'up the hatch from the ladder');
  assert.ok(!P.seesInto('pod', 'cabin', at(3.8, 0.5)), 'not from a hull');
  assert.ok(P.seesInto('cabin', 'bay', at(0, LAYOUT.doors.z, -Math.PI / 2)), 'through the port door, facing it');
  assert.ok(!P.seesInto('cabin', 'bay', at(0, LAYOUT.doors.z, Math.PI / 2)), 'not with the back to it');
  assert.ok(P.seesInto('middeck', 'cabin', at(3.0, LAYOUT.doors.z)), 'across the bay through both doors');
  assert.ok(!P.seesInto('middeck', 'cabin', at(3.8, 2.0)), 'not down the cabin');
  assert.ok(P.seesInto('cabin', null, undefined), 'all of them before anyone is aboard');
});

test("the middeck's ceiling carries panel seams and a lamp line, with no light added", async () => {
  const { zone, own } = await middeckAlone();
  const ceil = (name) => {
    const m = zone.children.find((c) => c.name === name);
    m.geometry.computeBoundingBox();
    return m.geometry.boundingBox;
  };
  const dark = ceil('twinhull-middeck-dark');
  assert.ok(Math.abs(dark.max.y - P.CEIL) < 0.01, 'seams lie against the ceiling');
  assert.ok(ceil('twinhull-middeck-lens').max.z - ceil('twinhull-middeck-lens').min.z > 8, 'the lamp line runs the room');
  assert.equal(own.lamps.lights.length, 2, 'still two lights');
});

test('the stair well is lined down to the tunnel and glazed below it, so looking down the stair shows no black', async () => {
  const { zone } = await rampAlone();
  const shaft = zone.children.find((c) => c.name === 'twinhull-bay-shaft-windows');
  assert.ok(shaft, 'the windows beside and under the stair');
  assert.equal(shaft.userData.outside, 'window');
  shaft.geometry.computeBoundingBox();
  const box = shaft.geometry.boundingBox;
  assert.ok(box.min.y <= 0.01 && box.max.y >= P.tunnelY(STAIR.well) - 0.05, 'from the deck up to the tunnel roof');
  assert.ok(Math.abs(box.min.x + STAIR.well) < 0.01 && Math.abs(box.max.x - STAIR.well) < 0.01, 'at the well cheeks');
  assert.ok(box.max.z >= STAIR.foot, 'along the whole stair to its foot');
});

///////////////
// The flight deck
///////////////

const cockpitPart = await import('./cockpit.js');
function podBuilt() {
  const zone = new THREE.Group();
  zone.userData.zone = 'pod';
  const own = cockpitPart.build({ zones: { pod: zone } });
  zone.updateMatrixWorld(true);
  return { zone, own };
}
// The cockpit's solid meshes: not glass or anything that shows the outside, not the unseen boxes
// round the controls, seen from both sides.
function solids(zone) {
  const found = [];
  zone.traverse((child) => {
    if (!child.isMesh || child.userData.outside || child.material.visible === false) return;
    child.material = child.material.clone();
    child.material.side = THREE.DoubleSide;
    found.push(child);
  });
  return found;
}
// Every vertex of the solids, in the room.
function vertices(zone) {
  const out = [];
  for (const mesh of solids(zone)) {
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 1) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld));
  }
  return out;
}

test('from the helm seat nothing of the cockpit stands between the eye and either bow\'s stem lamp or deck', () => {
  const { zone } = podBuilt();
  const meshes = solids(zone);
  const eye = new THREE.Vector3(...P.HELM.eye);
  const targets = [...P.NAV.stem.map(([x, y, z]) => [x, y, z]), ...[3.8, -3.8].map((x) => [x, 5.5, 7.0])];
  assert.equal(targets.length, 4);
  for (const t of targets) {
    const to = new THREE.Vector3(...t);
    const ray = new THREE.Raycaster(eye, to.clone().sub(eye).normalize(), 0, eye.distanceTo(to));
    const hit = ray.intersectObjects(meshes, false)[0];
    assert.equal(hit ?? null, null, `the ray to ${t} is stopped by ${hit?.object.name} at ${hit?.point.toArray().map((v) => v.toFixed(2))}`);
  }
});

test('the glare shield is a hood over the displays: z 4.4 to 4.8, no wider than 0.75 at its forward edge', () => {
  const { zone } = podBuilt();
  const high = vertices(zone).filter((v) => v.y > POD + 0.93 && v.y < POD + 1.0 && v.z > 4.3 && v.z < 6.5 && Math.abs(v.x) < 1.2);
  assert.ok(high.length > 4, 'a hood is there');
  const zs = high.map((v) => v.z);
  assert.ok(Math.min(...zs) >= 4.39 && Math.max(...zs) <= 4.801, `from ${Math.min(...zs)} to ${Math.max(...zs)}`);
  const edge = high.filter((v) => v.z > Math.max(...zs) - 0.01);
  assert.ok(Math.max(...edge.map((v) => Math.abs(v.x))) <= 0.75, 'narrow at its forward edge');
});

test('the room builds no second bow where the hull draws one, and no centre post stands on the seated eye line', () => {
  const { zone } = podBuilt();
  const all = vertices(zone);
  const bowAt = (z) => all.filter((v) => Math.abs(v.z - z) < 0.04 && v.y > P.CANOPY.sill + 0.5 && Math.abs(v.x) > 0.2);
  for (const z of P.CANOPY.bows) {
    if (z === P.CANOPY.aft) assert.ok(bowAt(z).length > 20, 'the aft arch stands inside');
    else assert.equal(bowAt(z).length, 0, `no arch at z ${z}`);
  }
  const post = all.filter((v) => v.z > P.CANOPY.post + 0.1 && v.y > P.CANOPY.sill + 0.1 && Math.abs(v.x) < 0.05);
  assert.equal(post.length, 0, 'nothing of the room stands on the middle line ahead of the bow, over the sill');
});

test('the pilot\'s seat is blue under its harness, not a black slab: covers, a shaped headrest, and side rails', () => {
  const { zone } = podBuilt();
  const cover = zone.children.find((c) => c.name === 'twinhull-pilot-cover');
  assert.ok(cover, 'the covers');
  assert.ok(cover.material.color.b > cover.material.color.r * 1.5, 'blue');
  cover.geometry.computeBoundingBox();
  const box = cover.geometry.boundingBox;
  assert.ok(box.max.y >= P.POD + 1.1 && box.max.x - box.min.x > 0.5, 'headrest over the back, cheeks at each side');
  // Behind the seat the first thing a ray meets at the back is blue: the shell or the cover.
  const meshes = solids(zone);
  const ray = new THREE.Raycaster(new THREE.Vector3(0.05, POD + 0.85, 2.6), new THREE.Vector3(0, 0, 1), 0, 2);
  const hit = ray.intersectObjects(meshes, false)[0];
  assert.ok(hit, 'the back is there');
  const colour = hit.object.geometry.attributes.color ? new THREE.Color().fromBufferAttribute(hit.object.geometry.attributes.color, hit.face.a) : hit.object.material.color;
  assert.ok(colour.b > colour.r * 1.3 && colour.b > 0.1, `the seat's back is blue, not ${colour.getHexString()}`);
});

test('the panel carries the plan display, the attitude display and the thrust arcs, and the stick rocks in idle', () => {
  const { zone, own } = podBuilt();
  for (const n of ['twinhull-plan', 'twinhull-attitude', 'twinhull-drives', 'twinhull-nav', 'twinhull-screen']) assert.ok(zone.children.find((c) => c.name === n), `${n} on the panel`);
  assert.ok(own.stick, 'the stick');
  const seen = new Set();
  for (let t = 0; t < 8; t += 0.5) {
    cockpitPart.idle(t, own, { phase: 'docked', flight: 0 });
    seen.add(own.stick.rotation.z.toFixed(3));
  }
  assert.ok(seen.size > 4, 'it rocks');
  assert.ok(Math.abs(own.stick.rotation.z) < 0.1, 'gently');
  const before = own.screens.plan.shown;
  cockpitPart.idle(10.3, own, { phase: 'docked', flight: 0 });
  assert.notEqual(own.screens.plan.shown, before, 'the sweep turns');
  const drivesBefore = own.screens.drives.shown;
  cockpitPart.idle(11, own, { phase: 'jump', flight: 0.5 });
  assert.notEqual(own.screens.drives.shown, drivesBefore, 'the arcs follow the drives');
});

///////////////
// The hull, outside: the bubble's contents, the stem heads, the tunnel, the bows, the ports, the gear in flight
///////////////

const hullTrisOf = (mesh) => (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count) / 3;
const hullNamed = (root, name) => {
  const found = [];
  root.traverse((child) => {
    if (child.name === name) found.push(child);
  });
  return found;
};

test('the bubble holds low proxies of the seat, panel, shield and pedestal: 300 triangles at most, in the pod, round the plan places', () => {
  const { g } = hullAt(0);
  const meshes = [...hullNamed(g, 'twinhull-proxy'), ...hullNamed(g, 'twinhull-seat')];
  assert.equal(meshes.length, 2, 'a proxy mesh and a seat mesh');
  assert.ok(meshes.reduce((sum, m) => sum + hullTrisOf(m), 0) <= 300, 'at most 300 triangles');
  const box = new THREE.Box3();
  for (const m of meshes) box.union(new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position));
  assert.ok(box.min.y >= POD - 0.01 && box.max.y <= POD + 1.6, 'between the flight deck and the headrest');
  assert.ok(box.min.z >= LAYOUT.pilot[1] - 0.6 && box.max.z <= 6.2, 'from the seat to the nose');
  assert.ok(Math.abs(box.min.x + box.max.x) < 1e-6 && box.max.x < 1.4, 'on the middle line, inside the pod');
});

test("no corner of a bubble proxy is seen from the helm: the cockpit's own seat, panel or shield stands in front of it", () => {
  const { g } = hullAt(0);
  const { scene } = cabinBuilt();
  const zone = scene.getObjectByName('zone:pod');
  const solids = [];
  zone.traverse((child) => {
    let shown = child.isMesh && !child.userData.outside;
    for (let up = child; up && shown; up = up.parent) shown = up.visible;
    if (shown && !child.material?.transparent) solids.push(child);
  });
  if (process.env.DBLSIDE) for (const m of solids) m.material.side = THREE.DoubleSide;
  const caster = new THREE.Raycaster();
  const eyes = [P.HELM.eye, [P.HELM.eye[0], P.HELM.eye[1] - 0.1, P.HELM.eye[2]]];
  const seen = [];
  for (const proxy of [...hullNamed(g, 'twinhull-proxy'), ...hullNamed(g, 'twinhull-seat')]) {
    const p = proxy.geometry.attributes.position;
    for (const eye of eyes) {
      const from = new THREE.Vector3(...eye);
      for (let i = 0; i < p.count; i += 1) {
        const to = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
        const way = to.clone().sub(from);
        caster.set(from, way.clone().normalize());
        caster.far = way.length() - 0.005;
        if (!caster.intersectObjects(solids, false).length) seen.push(`${to.x.toFixed(2)},${to.y.toFixed(2)},${to.z.toFixed(2)}`);
      }
    }
  }
  assert.deepEqual([...new Set(seen)], [], 'every corner has the room in front of it');
});

test('the stem-head lamp stands on a short mast with a glow of at most 0.35 m', () => {
  const { g } = hullAt(0);
  const glows = [];
  g.traverse((child) => {
    if (child.isSprite && Math.abs(Math.abs(child.position.x) - P.HULL.x) < 0.01 && child.position.z > 9) glows.push(child);
  });
  assert.equal(glows.length, 2);
  for (const sprite of glows) assert.ok(sprite.scale.x <= 0.35 + 1e-9, `glow ${sprite.scale.x}`);
  for (const [, y, z] of P.NAV.stem) assert.ok(y - P.ROOF < 0.5 && z >= P.HULL.stem - 0.1, 'a short mast at the stem head');
});

test('the tunnel is lit by itself: grey self-lit arch and inner flanks, a light strip on each rib, and no point light on the hull', () => {
  const { g } = hullAt(0);
  for (const name of ['twinhull-tunnel', 'twinhull-inner']) {
    const [mesh] = hullNamed(g, name);
    assert.ok(mesh, name);
    assert.ok(mesh.material.emissiveIntensity >= 0.25 && mesh.material.emissiveMap, `${name} glows by its own paint`);
  }
  const [strips] = hullNamed(g, 'twinhull-strip');
  assert.ok(strips && hullTrisOf(strips) >= 2 * 9 * 2, 'a strip on every rib of both flanks');
  let lamps = 0;
  g.traverse((child) => {
    if (child.isPointLight) lamps += 1;
  });
  assert.equal(lamps, 0, 'no point lights');
});

test('each bow deck has its cleat pair over the plating', () => {
  const { g } = hullAt(0);
  g.updateMatrixWorld(true);
  const trim = hullNamed(g, 'twinhull-trim');
  const caster = new THREE.Raycaster();
  for (const cx of [-P.HULL.x, P.HULL.x]) {
    let high = 0;
    for (const [z, sign] of [[7.0, -1], [7.25, 1]]) {
      const w = 0.5 * P.hullAt(z).k * P.HULL.half;
      caster.set(new THREE.Vector3(cx + sign * w, P.ROOF + 1, z), new THREE.Vector3(0, -1, 0));
      const hit = caster.intersectObjects(trim, false)[0];
      if (hit && hit.point.y > P.ROOF + 0.05) high += 1;
    }
    assert.ok(high >= 1, `cleats on the bow at ${cx}`);
  }
});

test('in flight the legs fold into the keels, the doors shut over the wells, and nothing hangs below the keel line', async () => {
  const { setGear } = await import('../index.js');
  const { g, parts } = hullAt(0);
  const craft = new THREE.Group();
  craft.userData.hull = g;
  craft.add(g);
  let found = '';
  const lowest = () => {
    craft.updateMatrixWorld(true);
    let low = Infinity;
    found = '';
    g.traverse((child) => {
      let shown = child.isMesh;
      for (let up = child; up && shown; up = up.parent) shown = up.visible;
      if (!shown || child.name === 'twinhull-haze' || child.name === 'twinhull-lift-haze') return;
      const box = new THREE.Box3().setFromObject(child);
      if (!box.isEmpty() && box.min.y < low) [low, found] = [box.min.y, child.name];
    });
    return low;
  };
  setGear(craft, 0);
  hullIdle(0, parts, { phase: 'docked', flight: 0 });
  assert.ok(lowest() < 0.1, `on the berth the wheels reach the deck (${lowest()})`);
  setGear(craft, 1);
  hullIdle(0, parts, { phase: 'orbit', flight: 1 });
  assert.ok(lowest() >= P.KEEL - 0.1, `in flight nothing is below the keel line (${lowest()} ${found})`);
  for (const door of parts.gearDoors) {
    assert.ok(Math.abs(Math.abs(door.rotation.z) - Math.PI / 2) < 0.02, 'a door shut');
    let shown = true;
    for (let up = door; up; up = up.parent) shown = shown && up.visible;
    assert.ok(shown, 'the doors stay on after the legs are gone');
  }
});

test("the hull's round ports and cabin windows are at the plan's places and face outward only, so from inside they are culled and never show as a black disc", () => {
  const { g } = hullAt(0);
  const [windows] = hullNamed(g, 'twinhull-window');
  assert.equal(windows.material.side, THREE.FrontSide, 'culled from behind');
  const p = windows.geometry.attributes.position;
  const index = windows.geometry.index;                 // the model's meshes are indexed, code-built ones not
  const corner = (i) => (index ? index.getX(i) : i);
  const count = index ? index.count : p.count;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < count; i += 3) {
    a.fromBufferAttribute(p, corner(i));
    b.fromBufferAttribute(p, corner(i + 1));
    c.fromBufferAttribute(p, corner(i + 2));
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    if (Math.abs(a.x) < 3) continue;                 // the pod's own windows face fore and aft
    assert.ok(n.x * Math.sign(a.x) > 0, `a pane turned inward at z ${a.z.toFixed(2)}`);
  }
  for (const [side, z] of [...LAYOUT.ports.map((v) => [-1, v]), ...LAYOUT.cabinWindows.map((v) => [1, v])]) {
    let near = false;
    for (let i = 0; i < p.count && !near; i += 1) near = Math.sign(p.getX(i)) === side && Math.abs(p.getZ(i) - z) < 0.3;
    assert.ok(near, `a pane at z ${z}`);
  }
});

///////////////
// The probe: what the judges do
///////////////

// The whole ship as drawn: the hull with the airstair down, and every zone of the inside. Solid meshes
// only (no glass or window that shows the outside, nothing hidden).
function drawnShip() {
  const { g, parts: hull } = hullAt(1);
  const scene = new THREE.Scene();
  const parts = twinhull.interior.build(scene, kit(twinhull.accent, twinhull.paint));
  twinhull.interior.doors(1, hull, parts);
  g.updateMatrixWorld(true);
  scene.updateMatrixWorld(true);
  const meshes = [];
  for (const root of [g, scene]) {
    root.traverse((child) => {
      if (!child.isMesh || child.userData.outside || child.material.visible === false || child.material.transparent && child.material.opacity < 0.3) return;
      child.geometry.computeBoundingSphere();
      meshes.push(child);
    });
  }
  indexProbeMeshes(meshes);
  return meshes;
}

// Every point of the plan's walkable floors on a 10 cm grid, the doorways and the stair heads with
// the doors open: [x, z, y, area].
function floorGrid() {
  const points = [];
  for (const area of opened.areas) {
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const shape of area.shapes) {
      const [cx, cz] = shape.at ?? [0, 0];
      const pts = shape.points ?? (shape.half ? [[cx - shape.half[0], cz - shape.half[1]], [cx + shape.half[0], cz + shape.half[1]]] : [[cx - (shape.r ?? shape.r1), cz - (shape.r ?? shape.r1)], [cx + (shape.r ?? shape.r1), cz + (shape.r ?? shape.r1)]]);
      for (const [x, z] of pts) {
        box[0] = Math.min(box[0], x - (shape.half?.length ? 0 : shape.half ?? 0));
        box[1] = Math.min(box[1], z - (shape.half?.length ? 0 : shape.half ?? 0));
        box[2] = Math.max(box[2], x + (shape.half?.length ? 0 : shape.half ?? 0));
        box[3] = Math.max(box[3], z + (shape.half?.length ? 0 : shape.half ?? 0));
      }
    }
    for (let x = Math.ceil(box[0] * 10) / 10; x <= box[2]; x += 0.1) {
      for (let z = Math.ceil(box[1] * 10) / 10; z <= box[3]; z += 0.1) {
        for (const floor of floorsAt(opened, x, z, true)) {
          if (floor.area !== area || floor.shape.seat) continue;  // a floor under a seat is sat over, not walked
          const stand = standAt(opened, x, z, floor.y, true);
          if (stand && Math.abs(stand.y - floor.y) < 1e-6) points.push([x, z, floor.y, area.id]);
        }
      }
    }
  }
  return points;
}

test('a ray straight down from half a metre over every walkable point of the plan hits a drawn floor within 5 cm of the plan\'s height', async () => {
  const meshes = drawnShip();
  const caster = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const grid = floorGrid();
  assert.ok(grid.length > 5000, `a grid of ${grid.length} points`);
  const bad = [];
  for (const [x, z, y, id] of grid) {
    caster.set(new THREE.Vector3(x, y + 0.5, z), down);
    caster.far = 0.55 + 1e-6;
    let [hit] = caster.intersectObjects(meshes, false);
    caster.far = Infinity;
    if (!hit) [hit] = caster.intersectObjects(meshes, false);
    if (!hit || Math.abs(hit.point.y - y) > 0.05) bad.push(`${id} (${x.toFixed(1)}, ${z.toFixed(1)}) plan ${y.toFixed(2)} drawn ${hit ? hit.point.y.toFixed(2) : 'none'} ${hit?.object.name ?? ''} ${hit ? new THREE.Box3().setFromObject(hit.object).min.toArray().map((v) => v.toFixed(2)) + ' / ' + new THREE.Box3().setFromObject(hit.object).max.toArray().map((v) => v.toFixed(2)) : ''}`);
  }
  if (process.env.PROBE_DUMP) (await import('node:fs')).writeFileSync(process.env.PROBE_DUMP, bad.join('\n'));
  assert.deepEqual(bad.slice(0, 20), [], `${bad.length} of ${grid.length} points`);
});

test('walking at each wall and doorway jamb stops the eye 15 cm or more from a drawn face and keeps the feet inside the drawn walls', async () => {
  const meshes = drawnShip();
  const caster = new THREE.Raycaster();
  const grid = floorGrid();
  const standing = (x, z, y) => standAt(opened, x, z, y, true);
  const headings = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071]];
  const bad = [];
  const seen = new Set();
  for (const [x, z, y] of grid) {
    for (const [hx, hz] of headings) {
      if (standing(x + hx * 0.1, z + hz * 0.1, y)) continue;                     // not a wall heading
      const key = `${x.toFixed(1)},${z.toFixed(1)},${y.toFixed(2)},${hx.toFixed(1)},${hz.toFixed(1)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      let feet = { x, y, z };
      for (let i = 0; i < 6; i += 1) {
        const next = walkStep(feet, hx * 0.1, hz * 0.1, (px, pz) => standAt(opened, px, pz, feet.y, true), opened);
        if (!next || Math.hypot(next.x - feet.x, next.z - feet.z) < 1e-6) break;
        feet = next;
      }
      const eye = new THREE.Vector3(feet.x, feet.y + P.EYE, feet.z);
      for (const turn of [0, 0.5, -0.5, 1.0, -1.0]) {
        const c = Math.cos(turn), s = Math.sin(turn);
        caster.set(eye, new THREE.Vector3(hx * c - hz * s, 0, hx * s + hz * c).normalize());
        caster.far = 0.15;
        const [hit] = caster.intersectObjects(meshes, false);
        caster.far = Infinity;
        if (hit && hit.distance < 0.15) bad.push(`eye ${hit.distance.toFixed(2)} from ${hit.object.name} at (${feet.x.toFixed(2)}, ${feet.z.toFixed(2)}) y ${feet.y.toFixed(2)} heading ${turn}`);
      }
      for (const lift of [0.3, 1.0]) {
        const from = new THREE.Vector3(x, Math.max(y, feet.y) + lift, z);
        const reach = Math.hypot(feet.x - x, feet.z - z);
        if (reach < 1e-6) continue;
        caster.set(from, new THREE.Vector3(feet.x - x, 0, feet.z - z).normalize());
        caster.far = reach;
        const [hit] = caster.intersectObjects(meshes, false);
        caster.far = Infinity;
        if (hit && hit.distance < reach - 0.05) bad.push(`feet ${(reach - hit.distance).toFixed(2)} past ${hit.object.name} at (${feet.x.toFixed(2)}, ${feet.z.toFixed(2)}) y ${feet.y.toFixed(2)} at ${lift} m`);
      }
    }
  }
  const unique = [...new Set(bad)];
  if (process.env.PROBE_DUMP) (await import('node:fs')).writeFileSync(process.env.PROBE_DUMP, unique.join('\n'));
  const kinds = {};
  for (const line of unique) {
    const k = line.replace(/ [\d.]+ past/, ' past').replace(/ at \(.*$/, '').replace(/^eye [\d.]+ from/, 'eye from');
    (kinds[k] ??= []).push(line);
  }
  const summary = Object.entries(kinds).map(([k, v]) => {
    const at = v.map((line) => /\((-?[\d.]+), (-?[\d.]+)\) y ([\d.]+)/.exec(line).slice(1).map(Number));
    const r = (i) => `${Math.min(...at.map((a) => a[i])).toFixed(2)}..${Math.max(...at.map((a) => a[i])).toFixed(2)}`;
    return `${v.length} x ${k}; x ${r(0)} z ${r(1)} y ${r(2)}; e.g. ${v[0]}`;
  });
  assert.deepEqual(summary, [], `${unique.length} failures`);
});
