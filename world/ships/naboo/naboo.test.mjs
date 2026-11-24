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
const { HOLD, CORRIDOR, STORAGE, EYE, RAMP_WAY } = await import('./plan.js');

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
  assert.ok(over.some(([id, x, , z]) => id === 'cockpit' && Math.hypot(x - T.room[0], z - T.room[2]) < NEAR_DOORS), 'the cockpit over the doorway comes within walking-up reach of it');
  assert.ok(over.some(([id]) => id === 'lift') && over.some(([id]) => id === 'cockpit'), 'the lift car and the cockpit are within the ramp\'s reach in plan');
  const counted = over.filter(([, , y]) => onStorey(T, y));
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

test('the passage, the curved corridor and the storage bay join the main deck through their doorways, both ways', () => {
  const arch = HOLD.corridorArch;
  const end = CORRIDOR.path.at(-1);
  const bay = STORAGE.door.at;
  assert.deepEqual(missedJoins([
    ['hold to the passage', plan, 0, [0.6, HOLD.aft + 0.3], [0.6, HOLD.aft - 0.3]],
    ['hold to the corridor', plan, 0, [arch.x + 0.4, arch.z], [arch.x - 0.4, arch.z]],
    ['corridor to the storage bay', plan, 0, [end[0], bay[1] + 0.3], [end[0], bay[1] - 0.5]],
  ]), []);
  const zones = new Set(plan.areas.map((area) => area.zone ?? area.id));
  for (const zone of ['passage', 'corridor', 'storage']) assert.ok(zones.has(zone), `the plan has the ${zone} zone`);
  const doorways = new Set(plan.doorways.map((doorway) => doorway.between.slice().sort().join('|')));
  for (const pair of [['hold', 'passage'], ['corridor', 'hold'], ['corridor', 'storage']]) assert.ok(doorways.has(pair.join('|')), `a doorway joins ${pair.join(' and ')}`);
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
  group.traverse((o) => { if (o.isMesh && o.visible !== false && o.material?.visible !== false && !/hologram/.test(o.name)) list.push(o); });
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
