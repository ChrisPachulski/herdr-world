// The Naboo royal starship's own tests: which floors near the ramp's doorway are on its storey,
// so that walking up to the doorway opens the ramp and walking about the decks over it does not.
//
//   node --test world/ships/naboo/naboo.test.mjs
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

const { within, onStorey, standAt, walkStep } = await import('../../floorplan.js');
const { THREE } = await import('../../../storyboard/rig.js');
const { default: naboo } = await import('../naboo.js');
const { missedJoins } = await import('../testkit.mjs');
const { EYE, RAMP_WAY } = await import('./plan.js');

const plan = naboo.interior.plan;
const T = plan.threshold;
const NEAR_DOORS = 2.8;                             // world/cabin.js: how near the doorway walking up to it opens the ramp
const FAR_DOORS = 7;                                // world/cabin.js: how far from it the ramp swings shut again

// Every floor point of the plan, on a 10 cm grid, within `reach` of the doorway in plan: [area id, x, y, z].
function floorsNear(reach) {
  const [dx, , dz] = T.room;
  const points = [];
  for (const area of plan.areas) {
    for (const shape of area.shapes) {
      for (let i = -reach * 10; i <= reach * 10; i += 1) {
        for (let k = -reach * 10; k <= reach * 10; k += 1) {
          const [x, z] = [dx + i / 10, dz + k / 10];
          if (Math.hypot(x - dx, z - dz) > reach || !within(shape, x, z)) continue;
          const y = shape.floor ? shape.floor(x, z) : shape.y;
          if (y !== null && y !== undefined) points.push([area.id, x, y, z]);
        }
      }
    }
  }
  return points;
}

test('the main deck, the lift car and the cockpit over the ramp are not on its doorway\'s storey, so standing there never lowers the ramp', () => {
  const over = floorsNear(FAR_DOORS).filter(([id]) => id !== 'ramp');
  assert.ok(over.some(([id]) => id === 'hold'), 'the main deck comes within the ramp\'s reach beside its slot');
  assert.ok(over.some(([id]) => id === 'lift'), 'the lift car is within the ramp\'s reach in plan');
  assert.ok(Math.hypot(...[0, 1].map((i) => plan.areas.find((a) => a.id === 'cockpit').spawn.at[2 * i] - T.room[2 * i])) > NEAR_DOORS, 'the cockpit, on the main deck aft of the ramp\'s head, is beyond walking-up reach of the doorway');
  const counted = over.filter(([id, , y]) => onStorey(T, y) && id !== 'lower-lift');       // the lower deck is under the doorway's sill; checked below
  assert.ok(over.filter(([id]) => id === 'lower-lift').every(([, x, , z]) => Math.hypot(x - T.room[0], z - T.room[2]) > NEAR_DOORS), 'the lower lift landing is beyond walking-up reach, so standing there never lowers the ramp');
  assert.deepEqual(counted.slice(0, 5).map(([id, x, y, z]) => `${id} ${x.toFixed(1)}, ${y.toFixed(2)}, ${z.toFixed(1)}`), []);
});

test('the ramp\'s tread within reach of the doorway is on its storey, so walking down it still lowers the ramp', () => {
  const tread = floorsNear(NEAR_DOORS).filter(([id, , y]) => id === 'ramp' && y < 0);
  assert.ok(tread.length > 100, 'the tread comes within reach of the doorway');
  assert.deepEqual(tread.filter(([, , y]) => !onStorey(T, y)).slice(0, 5).map(([, x, y, z]) => `${x.toFixed(1)}, ${y.toFixed(2)}, ${z.toFixed(1)}`), []);
});

test('the ramp control at the ramp\'s head stands within the ramp\'s reach, so the ramp it lowers stays down while the owner stands at it', () => {
  const [cx, , cz] = RAMP_WAY.control;
  const HAND = 1.2;                                 // the owner stands this near the post to press it
  const far = Math.hypot(cx - T.room[0], cz - T.room[2]) + HAND;
  assert.ok(T.far > FAR_DOORS, 'the Naboo sets its own reach past the default');
  assert.ok(far < T.far, `the control's stand is ${far.toFixed(2)} m from the doorway, past the ramp's reach of ${T.far} m`);
});

test('the cockpit, the passage, the curved corridor and the storage bay join the main deck through their doorways, both ways', () => {
  const door = (id) => plan.doorways.find((d) => d.id === id).at;
  const [hc, cc] = [door('hold-corridor'), door('corridor-storage')];
  assert.deepEqual(missedJoins([
    ['hold to the cockpit', plan, 0, [0, door('hold-cockpit')[2] + 0.3], [0, door('hold-cockpit')[2] - 0.3]],
    ['cockpit to the passage', plan, 0, [0, door('cockpit-passage')[2] + 0.3], [0, door('cockpit-passage')[2] - 0.3]],
    ['passage to the throne', plan, 0, [0, door('throne-doors')[2] + 0.3], [0, door('throne-doors')[2] - 0.3]],
    ['hold to the corridor', plan, 0, [hc[0] + 0.4, hc[2]], [hc[0] - 0.4, hc[2]]],
    ['corridor to the storage bay', plan, 0, [cc[0], cc[2] - 0.3], [cc[0], cc[2] + 0.3]],
    ['hold to the hyperdrive bay', plan, 0, [door('hold-hyperdrive')[0] + 0.4, door('hold-hyperdrive')[2]], [door('hold-hyperdrive')[0] - 0.4, door('hold-hyperdrive')[2]]],
  ]), []);
  const zones = new Set(plan.areas.map((area) => area.zone ?? area.id));
  for (const zone of ['passage', 'corridor', 'storage']) assert.ok(zones.has(zone), `the plan has the ${zone} zone`);
  const doorways = new Set(plan.doorways.map((doorway) => doorway.between.slice().sort().join('|')));
  for (const pair of [['hold', 'hyperdrive'], ['cockpit', 'hold'], ['cockpit', 'passage'], ['passage', 'throne'], ['corridor', 'hold'], ['corridor', 'storage']]) assert.ok(doorways.has(pair.join('|')), `a doorway joins ${pair.join(' and ')}`);
});

// The drawn inside, seen as the judges see it: every walkable point of the plan has a drawn floor
// under it, and walking at a wall or a jamb stops the eye clear of every drawn face. Each area is
// cast against its own zone and the zones through its doorways, the ones drawn with it.
const NEAR = 0.1;                                   // world/main.js: the camera's near plane
const SKIN = 0.05;                                  // how far past the near plane the eye must stay
const room = new THREE.Scene();
naboo.interior.build(room, {});
room.updateMatrixWorld(true);
const drawn = new Map();
for (const group of room.children) {
  if (!group.userData.zone) continue;
  const list = [];
  group.traverse((o) => {
    if (o.isMesh && o.visible !== false && o.material?.visible !== false && o.material?.colorWrite !== false && !/hologram/.test(o.name)) list.push(o);
  });
  drawn.set(group.userData.zone, list);
}
const seenFrom = (area) => {
  const zone = area.zone ?? area.id;
  const zones = new Set([zone, ...plan.doorways.flatMap((d) => (d.between.includes(zone) ? d.between : []))]);
  return [...zones].flatMap((z) => drawn.get(z) ?? []);
};
const caster = new THREE.Raycaster();
const cast = (list, from, toward, far) => {
  caster.set(new THREE.Vector3(...from), new THREE.Vector3(...toward));
  caster.far = far;
  return caster.intersectObjects(list, false)[0] ?? null;
};
const reachOf = (shape) => {
  const c = shape.at ?? [0, 0];
  if (shape.points) {
    const h = shape.half ?? 0;
    return [[Math.min(...shape.points.map((p) => p[0])) - h, Math.max(...shape.points.map((p) => p[0])) + h], [Math.min(...shape.points.map((p) => p[1])) - h, Math.max(...shape.points.map((p) => p[1])) + h]];
  }
  const r = shape.r ?? shape.r1 ?? (Array.isArray(shape.half) ? Math.hypot(...shape.half) : shape.half ?? 0);
  return [[c[0] - r, c[0] + r], [c[1] - r, c[1] + r]];
};
// Every point of every walkable shape on a grid `every` apart: [area, shape, x, y, z], the floor
// the feet would stand on there (clear of the blocks).
function* walkable(every) {
  for (const area of plan.areas) {
    for (const shape of area.shapes) {
      const [[x0, x1], [z0, z1]] = reachOf(shape);
      for (let i = Math.ceil(x0 / every); i * every <= x1; i += 1) {
        for (let k = Math.ceil(z0 / every); k * every <= z1; k += 1) {
          const [x, z] = [i * every, k * every];
          if (!within(shape, x, z)) continue;
          const y = shape.floor ? shape.floor(x, z) : shape.y;
          if (y === null || y === undefined) continue;
          const stand = standAt(plan, x, z, y, true);
          if (stand && Math.abs(stand.y - y) < 1e-6) yield [area, shape, x, y, z];
        }
      }
    }
  }
}

test('every walkable point of the Naboo plan has a drawn floor under it, within 5 cm of the plan\'s height, doorways and ramp included', () => {
  const gaps = [];
  let points = 0;
  for (const [area, , x, y, z] of walkable(0.1)) {
    points += 1;
    const hit = cast(seenFrom(area), [x + 0.0013, y + 0.5, z + 0.0017], [0, -1, 0], 3);   // off the seams of the drawn quads
    if (!hit || Math.abs(hit.point.y - y) > 0.05) gaps.push(`${area.id} (${x.toFixed(1)}, ${z.toFixed(1)}) plan ${y.toFixed(2)} drawn ${hit ? hit.point.y.toFixed(2) : 'none'}`);
  }
  assert.ok(points > 10000, 'the grid covers the plan');
  assert.deepEqual(gaps.slice(0, 10), []);
});

test('walking at every wall and jamb of the Naboo stops the eye clear of the drawn faces by the near plane and a hand, and the feet on a drawn floor', () => {
  const eight = Array.from({ length: 8 }, (_, i) => [Math.sin((i * Math.PI) / 4), Math.cos((i * Math.PI) / 4)]);
  const fan = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0.7, 0, 0.7], [-0.7, 0, 0.7], [0.7, 0, -0.7], [-0.7, 0, -0.7]];
  const stops = new Set();
  const close = [];
  for (const [area, , x, y, z] of walkable(2)) {
    const list = seenFrom(area);
    for (const [dx, dz] of eight) {
      let feet = { x, y, z };
      for (let step = 0; step < 120; step += 1) {
        const next = walkStep(feet, dx * 0.05, dz * 0.05, (px, pz) => standAt(plan, px, pz, feet.y, true), plan);
        if (!next || (next.x - feet.x) * dx + (next.z - feet.z) * dz < 0.01) break;
        feet = next;
      }
      const key = `${area.id} ${Math.round(feet.x * 20)} ${Math.round(feet.z * 20)}`;
      if (stops.has(key)) continue;
      stops.add(key);
      const seen = list.map((m) => m.material.side);
      for (const m of list) m.material.side = THREE.DoubleSide;
      const near = list.filter((m) => !/throne-leaf/.test(m.name));                                // the oval door's leaves slide away from feet that come up to them
      const eye = [feet.x, feet.y + EYE, feet.z];
      for (const way of fan) {
        const hit = cast(near, eye, way, NEAR + SKIN);
        if (hit) { close.push(`${area.id} (${feet.x.toFixed(2)}, ${feet.z.toFixed(2)}) ${hit.distance.toFixed(3)} m from ${hit.object.name}`); break; }
      }
      list.forEach((m, i) => { m.material.side = seen[i]; });
    }
  }
  assert.ok(stops.size > 100, 'the walks end at many walls');
  assert.deepEqual(close.slice(0, 10), []);
});

test('the rework puts the helm between hold and throne on the same walkable deck', async () => {
  const { TARGET_PLAN, TARGET_HELM } = await import('./plan.js');
  const { reachable } = await import('../../floorplan.js');
  const area = (id) => TARGET_PLAN.areas.find((entry) => entry.id === id);
  const hold = area('hold').spawn.at;
  const throne = area('throne').spawn.at;
  assert.equal(hold[1], TARGET_HELM.stand[1]);
  assert.equal(throne[1], TARGET_HELM.stand[1]);
  assert.ok(hold[2] > TARGET_HELM.stand[2] && TARGET_HELM.stand[2] > throne[2]);
  assert.deepEqual(missedJoins([
    ['hold to cockpit', TARGET_PLAN, 0, [0, 1.95], [0, 1.45]],
    ['cockpit to aft lobby', TARGET_PLAN, 0, [0, -3.85], [0, -4.35]],
    ['aft lobby to throne', TARGET_PLAN, 0, [0, -5.15], [0, -5.65]],
  ]), []);
  const route = reachable(TARGET_PLAN, hold);
  for (const id of ['ramp', 'cockpit', 'throne', 'storage', 'astromech', 'droid-lift']) {
    assert.ok(route.reached(...area(id).spawn.at), id);
  }
});

test('the outside flight uses the two ship drives and eases the wash to zero at both ends', async () => {
  const { build } = naboo;
  assert.equal(typeof naboo.interior.flight.burn, 'function');
  const parts = build(new THREE.Group());
  const burn = naboo.interior.flight.burn;
  assert.equal(parts.burns.length, 2);
  burn(parts, 0.7, 'lifting', 0.35);
  assert.equal(parts.wash.pool.visible, true);
  assert.equal(parts.burns[0].face.color.getHex(), parts.burns[1].face.color.getHex());
  burn(parts, 1, 'jumping', 0.65);
  assert.equal(parts.wash.pool.visible, false);
  for (const engine of parts.burns) {
    assert.ok(engine.face.color.b > engine.face.color.r);
    assert.ok(engine.core.material.opacity < 0.25);
  }
  burn(parts, 0, 'docked', 0);
  assert.equal(parts.wash.pool.visible, false);
  assert.ok(parts.burns[0].face.color.r > parts.burns[0].face.color.b);
});

test('the live ramp portal has open sides and its lower tunnel surfaces stay within the belly', async () => {
  const { GROW, toRoom } = await import('./plan.js');
  const { under } = await import('./hull.js');
  assert.equal(T.hollow.open, true);
  assert.ok(T.hollow.deep < 1.1, 'the side of the opening spans only the short recess');
  const mask = room.getObjectByName('naboo-ramp-portal-mask');
  assert.equal(mask.material.colorWrite, false);
  mask.onBeforeRender({ getRenderTarget: () => ({ texture: { name: 'outside-portal' } }) });
  assert.equal(mask.material.depthWrite, true);
  mask.onBeforeRender({ getRenderTarget: () => null });
  assert.equal(mask.material.depthWrite, false);
  const { position } = room.getObjectByName('naboo-ramp-tunnel').geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i) / GROW;
    const z = position.getZ(i) / GROW;
    assert.ok(position.getY(i) >= toRoom([x, under(x, z), z])[1] - 0.01);
  }
});

test('the exterior service platform reaches the same landing as the interior lift', async () => {
  const { toShip } = await import('./plan.js');
  const model = new THREE.Group();
  const parts = naboo.build(model);
  const scene = new THREE.Scene();
  const inner = naboo.interior.build(scene);
  const lift = inner.corridor.movement;
  const control = naboo.interior.controls.find(({ id }) => id === 'hold-droid-lift');
  control.move(1, inner, { on: true });
  for (let i = 0; i <= 40; i += 1) naboo.idle(i / 10, parts, {}, inner);
  const [x, y, z] = toShip(lift.platform.position.toArray());
  const deck = model.getObjectByName('naboo-trench-bed');
  assert.ok(parts.serviceLift, 'the exterior platform is animated');
  assert.ok(Math.abs(parts.serviceLift.position.x - x) < 1e-6);
  assert.ok(Math.abs(parts.serviceLift.position.z - z) < 1e-6);
  assert.ok(Math.abs(parts.serviceLift.position.y - y) < 1e-6);
  assert.ok(Math.abs(deck.geometry.attributes.position.getY(0) - y) < 0.025);
});

test('the helm yoke enters the default seated viewport', () => {
  const helm = naboo.interior.controls.find(({ id }) => id === 'cockpit-helm').seat;
  const reach = room.getObjectByName('naboo-yoke-reach');
  const eye = new THREE.PerspectiveCamera(52, 1.6, 0.06, 50);
  eye.position.set(...helm.eye);
  eye.lookAt(new THREE.Vector3(...helm.look));
  eye.updateMatrixWorld(true);
  const projected = reach.getWorldPosition(new THREE.Vector3()).project(eye);
  assert.ok(Math.abs(projected.x) < 0.9 && projected.y > -0.9 && projected.y < 0.1, `yoke at screen y=${projected.y.toFixed(2)}`);
});
