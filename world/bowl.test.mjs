// Checks on the bowl hangar's layout (bowl.js): berths never overlap whatever is docked, every
// ship of the storyboard's fleet is in sight from where the owner arrives, every berth can be
// walked to, the stores lane is clear for a tow, and a ship taking off clears everything.
//
//   node --test world/bowl.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in, as in
// world/ships/sizes.mjs.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
const { THREE } = await import('../storyboard/rig.js');
const { SHIPS, buildShip, stanceOf, setGear, leaveGround, takeGround } = await import('./ships/index.js');
const B = await import('./bowl.js');
const { reachable } = await import('./floorplan.js');

const crafts = new Map();
const feet = new Map();
for (const spec of SHIPS) {
  const craft = buildShip(spec.id);
  craft.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(craft);
  crafts.set(spec.id, craft);
  feet.set(spec.id, { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, top: box.max.y, below: Math.max(0, -box.min.y) });
}
const footprint = (id) => feet.get(id);
const sizeOf = (id) => {
  const f = footprint(id);
  return { fore: f.maxZ, aft: -f.minZ, half: Math.max(-f.minX, f.maxX), tall: f.top, below: f.below, off: (f.minX + f.maxX) / 2 };
};
// As sorties.js has it: a ship much taller than it is long flies tipped onto its back.
const uprightOf = (id) => {
  const f = footprint(id);
  return f.top > 10 && f.top > B.lengthOf(f) * 1.2;
};

// Each machine's slot and how many berths its bay has (fleet.json), and the ships docked on
// 2026-11-21, as the storyboard has them.
const BAYS = { hub: 4, 'near-left': 8, 'near-right': 8, 'far-left': 8, 'far-right': 8 };
const STORYBOARD = {
  hub: ['dodgers', 'invisiblejet'],
  'far-left': ['ranger', 'falcon'],
  'near-left': ['tardis', 'enterprise', 'endurance', 'razorcrest'],
  'far-right': ['tie'],
  'near-right': ['irongiant', 'bebop', 'rocinante', 'hailmary', 'ebonhawk'],
};
const machinesOf = (docked) => Object.keys(BAYS).map((slot) => ({ id: slot, slot, ships: docked[slot] ?? [] }));

// Docked sets from none to the whole pool, each ship to a machine with a berth free, the same
// sets every run.
function sets() {
  let seed = 20261122;
  const chance = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const out = [];
  const ids = SHIPS.map((spec) => spec.id);
  for (let n = 0; n <= Math.min(32, ids.length); n += 1) {
    for (let k = 0; k < 6; k += 1) {
      const pick = [...ids].sort(() => chance() - 0.5).slice(0, n);
      const docked = Object.fromEntries(Object.keys(BAYS).map((slot) => [slot, []]));
      for (const id of pick) {
        const open = Object.keys(BAYS).filter((slot) => docked[slot].length < BAYS[slot]);
        docked[open[Math.floor(chance() * open.length)]].push(id);
      }
      out.push(docked);
    }
  }
  // The widest ships packed into the smallest bay, and every bay full of the longest.
  const wide = [...ids].sort((a, b) => B.widthOf(footprint(b)) - B.widthOf(footprint(a)));
  out.push({ hub: wide.slice(0, 4), 'near-left': wide.slice(4, 12), 'near-right': wide.slice(12, 20), 'far-left': wide.slice(20, 28), 'far-right': wide.slice(28, 32) });
  out.push(STORYBOARD);
  return out;
}
const SETS = sets();

// The storyboard had the plaza at 31.25 m and the terrace tier at 60.6 m; since each bay keeps
// its middle clear for a grand ramp, the ring needs a little more room for the same fleet.
test('the storyboard fleet stands round a plaza of 32.25 m, terrace tier at 62.6 m, each bay split by its ramp', () => {
  const plan = B.planBowl(machinesOf(STORYBOARD), footprint);
  assert.equal(plan.r0, 32.25);
  assert.ok(Math.abs(plan.r[1] - 62.609) < 0.01, `${plan.r[1]}`);
  // A ramp up the middle of every bay with a ship, landing on the terrace's edge.
  assert.equal(plan.ramps.length, plan.wedges.filter((wedge) => !wedge.empty).length);
  for (const ramp of plan.ramps) {
    const wedge = plan.wedges.find((item) => item.machine === ramp.machine);
    assert.ok(ramp.phi > wedge.arc[0] && ramp.phi < wedge.arc[1], `${ramp.machine}'s ramp outside its bay`);
    assert.equal(ramp.to, plan.terrace.r0);
  }
  assert.equal(plan.berths.length, 14);
  assert.deepEqual(plan.berths.filter((berth) => berth.tier === 1).map((berth) => berth.id).sort(), ['dodgers', 'endurance', 'falcon', 'hailmary', 'rocinante', 'enterprise'].sort());
});

test('berths never overlap, and every hull stands on its own tier inside the hall, at every docked set from 0 to 32 ships', () => {
  for (const docked of SETS) {
    const plan = B.planBowl(machinesOf(docked), footprint);
    const count = Object.values(docked).flat().length;
    assert.equal(plan.berths.length, count);
    const rects = plan.berths.map((berth) => B.rectOf(berth));
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) {
        assert.ok(!B.overlaps(rects[i], rects[j], 1), `${plan.berths[i].id} and ${plan.berths[j].id} with ${count} docked`);
      }
      const berth = plan.berths[i];
      for (const [x, z] of B.cornersOf(rects[i])) {
        const r = B.radius(x, z);
        assert.ok(r < B.HALL - 2, `${berth.id} reaches ${r.toFixed(1)} m, past the hall's wall, with ${count} docked`);
        assert.ok(r < plan.wall - 1, `${berth.id} reaches ${r.toFixed(1)} m, through the glass at ${plan.wall.toFixed(1)} m, with ${count} docked`);
        if (berth.tier === 0) assert.ok(r < plan.terrace.r0 - 0.3, `${berth.id} runs into the terrace's face with ${count} docked`);
        else {
          assert.ok(r > plan.terrace.r0 + 0.3, `${berth.id} hangs off the terrace with ${count} docked`);
          assert.ok(Math.abs(x) > B.STREET + 1 || z < B.CZ, `${berth.id} hangs over the stores lane with ${count} docked`);
        }
      }
      // Every ramp up to the terrace is clear of every hull.
      for (const ramp of plan.ramps) assert.ok(!B.overlaps(B.rampRect(ramp, 0.6), rects[i], 0.8), `a ramp runs into ${berth.id} with ${count} docked`);
    }
    // The wedges run round in order without meeting, clear of the lane.
    for (let i = 0; i < plan.wedges.length; i += 1) {
      const [a0, a1] = plan.wedges[i].arc;
      assert.ok(a0 >= plan.lane - 1e-9 && a1 <= Math.PI * 2 - plan.lane + 1e-9, `${plan.wedges[i].slot} in the lane`);
      if (i) assert.ok(a0 > plan.wedges[i - 1].arc[1], `${plan.wedges[i].slot} meets the one before`);
    }
  }
});

test('from the arrival point every ship of the storyboard fleet is in sight, ten within 60 m', () => {
  const plan = B.planBowl(machinesOf(STORYBOARD), footprint);
  const scene = new THREE.Scene();
  const placed = new Map();
  for (const berth of plan.berths) {
    const anchor = new THREE.Group();
    anchor.position.set(berth.x, berth.y, berth.z);
    anchor.rotation.y = berth.yaw;
    const craft = crafts.get(berth.id);             // each ship is docked once, so the one built is placed
    anchor.add(craft);
    scene.add(anchor);
    placed.set(berth, craft);
  }
  // What else stands between: the terrace's face, the dais's steps and its emitter column, and
  // every berth's sign on its legs.
  const solid = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const occluders = [];
  const face = new THREE.Mesh(new THREE.CylinderGeometry(plan.terrace.r0, plan.terrace.r0, B.RISE, 96, 1, true), solid);
  face.position.set(0, B.RISE / 2, B.CZ);
  occluders.push(face);
  for (const [r, top] of [[10.6, 0.3], [8.2, 0.6], [5.6, 0.9]]) {
    const step = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.15, top, 64), solid);
    step.position.set(0, top / 2, B.CZ);
    occluders.push(step);
  }
  const column = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.6, 1.05, 32), solid);
  column.position.set(0, 0.9 + 0.525, B.CZ);
  occluders.push(column);
  for (const berth of plan.berths) {
    const sign = B.signOf(berth);
    const board = new THREE.Mesh(new THREE.BoxGeometry(sign.w, sign.h, 0.2), solid);
    board.position.set(sign.x, sign.low + sign.h / 2, sign.z);
    board.rotation.y = sign.face;
    occluders.push(board);
  }
  for (const item of occluders) scene.add(item);
  scene.updateMatrixWorld(true);
  const eye = new THREE.Vector3(B.START.x, B.EYE, B.START.z);
  const ray = new THREE.Raycaster();
  ray.camera = new THREE.PerspectiveCamera();
  const targets = [...placed.values(), ...occluders];
  const hidden = [];
  for (const berth of plan.berths) {
    const craft = placed.get(berth);
    const box = new THREE.Box3().setFromObject(craft);
    const mid = box.getCenter(new THREE.Vector3());
    const front = B.frontOf(berth, 8);
    const samples = [mid, new THREE.Vector3(mid.x, box.max.y - 0.3, mid.z), new THREE.Vector3(front.x, mid.y, front.z).lerp(mid, 0.75)];
    const seen = samples.some((point) => {
      ray.set(eye, point.clone().sub(eye).normalize());
      ray.far = eye.distanceTo(point) + 30;
      const first = ray.intersectObjects(targets, true)[0];
      let object = first?.object;
      while (object && object !== craft) object = object.parent;
      return !!object;
    });
    if (!seen) hidden.push(berth.id);
  }
  assert.deepEqual(hidden, []);
  // Measured as the storyboard measures them: to the ship, and to the spot 8 m before its nose.
  const near = plan.berths.filter((berth) => Math.hypot(berth.x - B.START.x, berth.z - B.START.z) <= 60).length;
  const far = Math.max(...plan.berths.map((berth) => {
    const [x, z] = B.at(berth.phi, berth.nose - 8);
    return Math.hypot(x - B.START.x, z - B.START.z);
  }));
  assert.ok(near >= 10, `${near} within 60 m`);
  assert.ok(far < 71, `farthest ${far.toFixed(1)} m`);
});

test('every berth can be walked to from the arrival point, the terrace ones up the ramps', () => {
  for (const docked of [STORYBOARD, SETS[SETS.length - 2], SETS[6 * 20 + 3]]) {
    const plan = B.planBowl(machinesOf(docked), footprint);
    const walk = B.walkPlan(plan);
    const { reached } = reachable(walk, [B.START.x, 0, B.START.z], 0.5);
    for (const berth of plan.berths) {
      // Somewhere beside the hull on its own tier: off its sides, its nose or its tail.
      const rect = B.rectOf(berth, 1.6);
      const c = Math.cos(rect.turn);
      const s = Math.sin(rect.turn);
      const round = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([u, v]) => {
        const lx = u * rect.half[0];
        const lz = v * rect.half[1];
        return [rect.at[0] + lx * c + lz * s, rect.at[1] - lx * s + lz * c];
      });
      assert.ok(round.some(([x, z]) => reached(x, berth.y, z)), `${berth.id} on tier ${berth.tier} cannot be walked to`);
      // And the spot before its nose, where the owner stands to board it: on the terrace's edge
      // for a terrace berth, whose sign hangs below that edge and leaves it open.
      const front = B.frontOf(berth, berth.tier ? 1 : 3.2);
      assert.ok(reached(front.x, berth.y, front.z), `the spot before ${berth.id}'s nose on tier ${berth.tier} cannot be walked to`);
    }
    // The ramps' tops are reached on the terrace.
    for (const ramp of plan.ramps) {
      const [x, z] = B.at(ramp.phi, ramp.to + 1);
      assert.ok(reached(x, B.RISE, z), 'the top of a ramp');
    }
  }
});

test('a crew bay\'s door stands in its own machine\'s wedge, clear of every ramp, the stores lane and the floor ships before it, and no bay\'s things reach into the lane or onto another\'s', () => {
  for (const docked of SETS) {
    const plan = B.planBowl(machinesOf(docked), footprint);
    const bays = B.baysOf(plan);
    const ships = plan.berths.filter((berth) => !berth.tier).map((berth) => B.rectOf(berth));
    const r0 = plan.terrace.r0;
    const things = bays.flatMap((bay) => bay.parts.map((part) => ({ bay, rect: B.bayRect(bay, part.u, part.v, part.hu, part.hv) })));
    for (const bay of bays) {
      const wedge = plan.wedges.find((item) => item.machine === bay.machine);
      const half = B.BAY.door / 2 / r0;
      assert.ok(bay.phi - half >= wedge.arc[0] && bay.phi + half <= wedge.arc[1], `${bay.machine}'s door leaves its wedge`);
      for (const ramp of plan.ramps) {
        const apart = Math.abs(Math.atan2(Math.sin(bay.phi - ramp.phi), Math.cos(bay.phi - ramp.phi))) * r0;
        assert.ok(apart > B.BAY.door / 2 + ramp.half + 1, `${bay.machine}'s door is on a ramp`);
      }
      const [x, z] = B.inBay(bay, 0, 0);
      assert.ok(Math.abs(x) > B.STREET + 1 || z < B.CZ, `${bay.machine}'s door is in the stores lane`);
      const before = B.bayRect(bay, 0, -2.5, B.BAY.door / 2, 2.5);
      assert.ok(!ships.some((ship) => B.overlaps(ship, before)), `a ship stands before ${bay.machine}'s door`);
      assert.ok(bay.parts.some((part) => part.name === 'console') || bays.length > 4, `${bay.machine}'s bay has no console`);
    }
    for (const a of things) {
      assert.ok(B.cornersOf(a.rect).every(([x, z]) => Math.abs(x) > B.STREET + 0.6 || z < B.CZ), `${a.bay.machine}'s things reach into the lane`);
      for (const b of things) if (a.bay !== b.bay) assert.ok(!B.overlaps(a.rect, b.rect), `${a.bay.machine}'s things stand on ${b.bay.machine}'s`);
    }
  }
  // In the fleet as it stood on 2026-11-21, every machine has its bay and its console.
  const plan = B.planBowl(machinesOf(STORYBOARD), footprint);
  const bays = B.baysOf(plan);
  assert.equal(bays.length, plan.wedges.length);
  for (const bay of bays) assert.ok(bay.parts.some((part) => part.name === 'console'), `${bay.machine}'s console was left out`);
});

test('the crew gallery is walked into only through its doors, and all the way round it through the lane', () => {
  const plan = B.planBowl(machinesOf(STORYBOARD), footprint);
  const walk = B.walkPlan(plan);
  const doorless = { ...walk, areas: walk.areas.map((area) => ({ ...area, shapes: area.shapes.filter((shape) => !shape.door) })) };
  const through = reachable(walk, [B.START.x, 0, B.START.z], 0.3).reached;
  const sealed = reachable(doorless, [B.START.x, 0, B.START.z], 0.3).reached;
  const { r0, ends } = B.galleryOf(plan);
  // Round the gallery's walk, between the consoles at the glass and the cradles behind them.
  const r = r0 + 3.2;
  const n = 120;
  let walked = 0;
  for (let i = 0; i <= n; i += 1) {
    const a = ends + 0.05 + ((Math.PI * 2 - 2 * ends - 0.1) * i) / n;
    const [x, z] = B.at(a, r);
    assert.ok(!sealed(x, 0, z), `the gallery at bearing ${a.toFixed(2)} is walked to with its doors shut out`);
    if (through(x, 0, z)) walked += 1;
  }
  assert.equal(walked, n + 1, 'the gallery is not walked all the way round');
  for (const side of [-1, 1]) {
    const door = B.laneDoorOf(plan, side);
    assert.ok(through(door.x + side * 2, 0, door.z), 'the gallery is not reached from the lane');
  }
});

// The hull's floor at a stop, as a rect, and how high its keel is.
function towed(stop, id) {
  return B.rectOf({ x: stop.x, z: stop.z, yaw: stop.yaw, foot: footprint(id) });
}

test('a ship towed between the stores and any berth comes down a clear lane and is carried over everything else', () => {
  for (const docked of SETS) {
    const plan = B.planBowl(machinesOf(docked), footprint);
    for (const berth of plan.berths) {
      const size = sizeOf(berth.id);
      const stops = B.towWay(plan, berth, size);
      for (let i = 1; i < stops.length; i += 1) {
        const a = stops[i - 1];
        const b = stops[i];
        const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z, b.y - a.y)));
        for (let k = 0; k <= n; k += 1) {
          const t = k / n;
          const stop = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t, yaw: a.yaw + (b.yaw - a.yaw) * t };
          const foot = towed(stop, berth.id);
          assert.ok(stop.y + size.tall < B.HIGH - 1, `${berth.id} into the roof`);
          for (const other of plan.berths) {
            if (other === berth || !B.overlaps(foot, B.rectOf(other), 0.4)) continue;
            assert.ok(b.leg !== 'lane', `${berth.id} meets ${other.id} in the stores lane, ${Object.values(docked).flat().length} docked`);
            assert.ok(stop.y - size.below > other.y + other.foot.top + 0.3, `${berth.id} is carried into ${other.id} on its ${b.leg} leg`);
          }
          // The terrace: only its own berth's height, or over it.
          const onTerrace = B.cornersOf(foot).some(([x, z]) => B.radius(x, z) > plan.terrace.r0 && Math.abs(x) > B.STREET);
          if (onTerrace && b.leg !== 'down') assert.ok(stop.y > B.RISE + 0.3, `${berth.id} is carried into the terrace`);
          if (b.leg === 'lane') for (const [x] of B.cornersOf(foot)) assert.ok(Math.abs(x) < B.STREET, `${berth.id} is wider than the lane`);
        }
      }
    }
  }
});

test('a ship taking off from any berth clears every other ship, the terrace, the truss and the roof, and leaves through the mouth', () => {
  for (const docked of [STORYBOARD, ...SETS.filter((_, i) => i % 9 === 0)]) {
    const plan = B.planBowl(machinesOf(docked), footprint);
    for (const berth of plan.berths) {
      const size = sizeOf(berth.id);
      const fly = B.flightSize(size, uprightOf(berth.id));
      const way = B.flightWay(plan, berth, berth, fly);
      const points = [[berth.x, berth.y, berth.z], ...way.points];
      let crossed = false;
      for (let i = 1; i < points.length; i += 1) {
        const [ax, ay, az] = points[i - 1];
        const [bx, by, bz] = points[i];
        const heading = Math.atan2(bx - ax, bz - az);
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
        for (let k = 0; k <= n; k += 1) {
          const t = k / n;
          const [x, y, z] = [ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t];
          const r = B.radius(x, z);
          const moving = Math.hypot(bx - ax, bz - az) > 0.01;
          const body = moving ? { kind: 'rect', at: [x, z], half: [fly.side, fly.along], turn: heading } : B.rectOf(berth);
          if (r < B.HALL - 1) assert.ok(y + fly.above < B.HIGH - 0.5, `${berth.id} (tier ${berth.tier}) into the roof at ${y.toFixed(1)}, leg ${i}, r ${r.toFixed(0)}, ${JSON.stringify(docked)}`);
          if (moving) {
            for (const other of plan.berths) {
              if (other === berth || !B.overlaps(body, B.rectOf(other))) continue;
              assert.ok(y - fly.below > other.y + other.foot.top + 1, `${berth.id} flies into ${other.id}`);
            }
            // The truss over the podium: a ring 13 m out, 36 m up.
            if (Math.abs(r - B.HALO.r) < Math.hypot(fly.side, fly.along) + B.HALO.tube) assert.ok(y + fly.above < B.HALO.y - B.HALO.tube - 0.5 || y - fly.below > B.HALO.y + 1, `${berth.id} flies into the truss`);
          }
          if (!crossed && r > B.HALL) {
            crossed = true;
            assert.ok(Math.abs(x) + fly.side < B.MOUTH.half, `${berth.id} leaves beside the mouth`);
            assert.ok(y - fly.below > B.MOUTH.low && y + fly.above < B.MOUTH.high, `${berth.id} leaves through the mouth's sill or lintel: ${(y - fly.below).toFixed(1)} to ${(y + fly.above).toFixed(1)}`);
          }
        }
      }
      assert.ok(crossed, `${berth.id} never leaves`);
    }
  }
});

// A terrace berth stands its ship 7 m up, on a turned anchor. Whatever a ship stands on (its
// gear, the ground equipment it leaves behind when it lifts: a cradle, a gantry, a beam pad)
// is found and moved in the anchor's own coordinates, so it must stand on the terrace with the
// hull, stay there while the hull is away, and come back to the same place.
test('a ship on a terrace berth stands on the terrace, and its gear and ground equipment go and come back there', () => {
  const near = (a, b, label) => assert.ok(a.distanceTo(b) < 0.02, `${label}: ${a.toArray().map((v) => v.toFixed(3))} against ${b.toArray().map((v) => v.toFixed(3))}`);
  for (const id of ['dodgers', 'falcon', 'tardis']) {
    const anchor = new THREE.Group();
    anchor.position.set(40, B.RISE, -60);
    anchor.rotation.y = 2.2;
    const craft = buildShip(id);
    anchor.add(craft);
    anchor.updateMatrixWorld(true);
    const rest = new THREE.Box3().setFromObject(craft);
    assert.ok(Math.abs(rest.min.y - B.RISE) < 0.3, `${id} stands on the terrace: its lowest point is at ${rest.min.y.toFixed(2)} m`);
    const stance = stanceOf(craft);
    const ground = stance.ground.map((item) => new THREE.Box3().setFromObject(item.object));
    // It lifts off: the ground equipment stays on the terrace, the gear folds into the hull.
    leaveGround(craft, anchor);
    craft.position.set(0, 12, 0);
    setGear(craft, 1);
    anchor.updateMatrixWorld(true);
    stance.ground.forEach((item, i) => {
      const now = new THREE.Box3().setFromObject(item.object);
      near(now.min, ground[i].min, `${id}'s ground equipment stays put (low corner)`);
      near(now.max, ground[i].max, `${id}'s ground equipment stays put (high corner)`);
    });
    const flying = new THREE.Box3().setFromObject(craft);
    assert.ok(flying.min.y > B.RISE + 12 - 1.5, `${id}'s gear is folded away as it flies: its lowest point is ${(flying.min.y - B.RISE - 12).toFixed(2)} m under its keel line`);
    // Home: down on the berth, gear down, the ground equipment taken back.
    craft.position.set(0, 0, 0);
    setGear(craft, 0);
    takeGround(craft);
    anchor.updateMatrixWorld(true);
    const back = new THREE.Box3().setFromObject(craft);
    near(back.min, rest.min, `${id} is home where it stood (low corner)`);
    near(back.max, rest.max, `${id} is home where it stood (high corner)`);
  }
});
