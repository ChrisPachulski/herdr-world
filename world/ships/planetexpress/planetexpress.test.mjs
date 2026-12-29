// The Planet Express ship's own tests: that its rooms fit inside its hull, that every doorway of
// the main deck can be walked through both ways, that each area is given by one part file, and
// that the dark matter jump shows its coloured streaks, its star cloud and its glare when it
// should. The rest of the ship's behaviour is pinned in ships.test.mjs.
//
//   node --test world/ships/planetexpress/planetexpress.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';

// The hull's lettering and the screens are drawn on a canvas; here one that draws nothing.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const { missedJoins } = await import('../testkit.mjs');
const { THREE } = await import('../../../storyboard/rig.js');
const { default: ship } = await import('../planetexpress.js');
const P = await import('./plan.js');
const { within } = await import('./shape.js');
const { create, STAGE } = await import('./darkmatter.js');
const parts = {
  stair: await import('./stair.js'),
  helm: await import('./helm.js'),
  hold: await import('./hold.js'),
  bridge: await import('./bridge.js'),
  corridor: await import('./corridor.js'),
  lounge: await import('./lounge.js'),
};

const plan = ship.interior.plan;
const EYE = 1.8;                                    // a standing eye over the floor, with a margin over the plan's 1.7
const SKIN = 0.08;                                  // how far inside the hull's skin, in hull metres, the eye keeps

// The corners of a shape's floor, [x, y, z] in the room; none for a stair.
function corners(shape) {
  if (shape.floor) return [];
  if (shape.kind === 'poly') return shape.points.map(([x, z]) => [x, shape.y, z]);
  if (shape.kind !== 'rect') return [];
  const [x, z] = shape.at;
  const [hx, hz] = shape.half;
  return [[x - hx, z - hz], [x + hx, z - hz], [x - hx, z + hz], [x + hx, z + hz]].map(([a, b]) => [a, shape.y, b]);
}

test('every floor of the plan lies inside the hull, with a standing eye over it still inside', () => {
  const out = [];
  for (const area of plan.areas) {
    for (const shape of area.shapes) {
      for (const [x, y, z] of corners(shape)) {
        for (const up of [0.05, EYE]) {
          if (!within(P.toShip([x, y + up, z]), SKIN)) out.push(`${area.id} ${x.toFixed(2)}, ${(y + up).toFixed(2)}, ${z.toFixed(2)}`);
        }
      }
    }
  }
  assert.deepEqual(out, []);
});

test('each area of the plan is given by exactly one part file, as plan.js OWN says', () => {
  const given = Object.entries(parts).flatMap(([name, part]) => part.AREAS.map((area) => [area.id, name]));
  const ids = given.map(([id]) => id);
  assert.equal(new Set(ids).size, ids.length, `an area is given twice: ${ids.join(', ')}`);
  assert.deepEqual([...ids].sort(), plan.areas.map((area) => area.id).sort());
  for (const [name, part] of Object.entries(parts)) {
    assert.deepEqual(part.AREAS.map((area) => area.id), P.OWN[name].areas.map((area) => area.id), `${name}.js gives its own areas`);
    assert.deepEqual(part.DOORWAYS.map((door) => door.id), P.OWN[name].doorways.map((door) => door.id), `${name}.js gives its own doorways`);
  }
});

test('the main deck has the source\'s rooms: bridge, hall, game room, galley, hatch room, passage, quarters, supply closet and engine room', () => {
  const ids = plan.areas.map((area) => area.id);
  for (const id of ['bridge', 'corridor', 'lounge', 'galley', 'hatch', 'passage', 'quarters', 'closet', 'engine', 'hold']) assert.ok(ids.includes(id), id);
});

test('every doorway on the main deck can be stridden through both ways, its doors open', () => {
  const joins = plan.doorways.filter((door) => door.at[1] === 0).map((door) => {
    const [x, , z] = door.at;
    const dx = -Math.sin(door.facing) * 0.5;
    const dz = -Math.cos(door.facing) * 0.5;
    return [door.id, plan, 0, [x + dx, z + dz], [x - dx, z - dz]];
  });
  assert.ok(joins.length >= 8, 'the main deck\'s doorways');
  assert.deepEqual(missedJoins(joins), []);
});

test('the wider deck joins every pair of rooms at the new jambs in both directions', () => {
  const deck = P.DECK.plan;
  const joins = deck.doorways.filter((door) => door.at[1] === 0).map((door) => {
    const [x, , z] = door.at;
    const dx = -Math.sin(door.facing) * 0.5;
    const dz = -Math.cos(door.facing) * 0.5;
    return [door.id, deck, 0, [x + dx, z + dz], [x - dx, z - dz]];
  });
  assert.ok(joins.length >= 8, 'the main deck\'s doorways');
  assert.deepEqual(missedJoins(joins), []);
  assert.deepEqual(deck.areas.map((area) => area.id).sort(), plan.areas.map((area) => area.id).sort());
  const { rooms } = P.DECK;
  assert.ok(rooms.lounge.x1 - rooms.lounge.x0 >= 5);
  assert.ok(rooms.passage.half * 2 >= 3.5);
  const [left, right] = rooms.engine.drums;
  assert.ok(right[0] - left[0] - 2 * rooms.engine.flange >= 1, 'at least a metre between the flanges');
});

test('walking out of the hold through the open stair doors crosses the doorway at any stride a frame takes', async () => {
  const { standAt, walkStep } = await import('../../floorplan.js');
  const [x, y, z] = plan.threshold.room;
  const stuck = [];
  for (const stride of [0.05, 0.1, 0.2, 0.275]) {       // 5.5 m/s for up to the 0.05 s a frame is held to
    for (let k = 0; k < 20; k += 1) {
      const from = { x, y, z: z - (stride * k) / 20 };  // from the doorway itself to a stride short of it
      const feet = walkStep(from, 0, stride, (px, pz) => standAt(plan, px, pz, y, true), plan);
      if (!feet || feet.z <= z) stuck.push(`stride ${stride} from ${from.z.toFixed(3)}`);
    }
  }
  assert.deepEqual(stuck, []);
});

test('each doorway joins the two areas it names: one side of it is on each', () => {
  const area = (id) => plan.areas.find((a) => a.id === id);
  const on = (a, x, z) => a.shapes.some((shape) => {
    if (shape.kind === 'rect') return Math.abs(x - shape.at[0]) <= shape.half[0] && Math.abs(z - shape.at[1]) <= shape.half[1];
    if (shape.kind !== 'poly') return false;
    let inside = false;
    const pts = shape.points;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
      const [xi, zi] = pts[i];
      const [xj, zj] = pts[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  });
  for (const door of plan.doorways.filter((d) => d.at[1] === 0)) {
    const [x, , z] = door.at;
    const dx = -Math.sin(door.facing) * 0.45;
    const dz = -Math.cos(door.facing) * 0.45;
    assert.ok(on(area(door.between[0]), x + dx, z + dz), `${door.id}: ${door.between[0]} lies the way it faces`);
    assert.ok(on(area(door.between[1]), x - dx, z - dz), `${door.id}: ${door.between[1]} lies behind it`);
  }
});

test('the dark matter jump\'s streaks are coloured, not all white', () => {
  const burn = create({ outbound: true });
  let hues = null;
  burn.scene.traverse((thing) => {
    if (thing.geometry?.attributes?.hue) hues = thing.geometry.attributes.hue.array;
  });
  assert.ok(hues, 'the streaks carry a colour each');
  const seen = new Set();
  for (let i = 0; i < hues.length; i += 3) seen.add(`${hues[i].toFixed(2)},${hues[i + 1].toFixed(2)},${hues[i + 2].toFixed(2)}`);
  assert.ok(seen.size >= 4, `four colours of streak, saw ${seen.size}`);
  burn.dispose();
});

test('the jump\'s glare shows only in the flash, and its star cloud only while the universe moves', () => {
  const burn = create({ outbound: true });
  const fields = burn.scene.getObjectByName('pe-burn-fields');
  const shown = (p) => {
    burn.frame(p, null);
    const lit = [];
    burn.scene.traverse((thing) => {
      if (thing.isSprite && thing.visible && thing.material.opacity > 0.5 && thing.position.x === 0 && thing.position.y === 0) lit.push('sprite');
      if (thing.isPoints && thing.material.transparent && thing.visible) lit.push('cloud');
    });
    return lit;
  };
  const peak = shown(STAGE.flash[1]);
  assert.ok(peak.includes('sprite'), 'the glare at the flash\'s peak');
  assert.ok(fields?.visible, 'orange and magenta spill accompany ignition');
  assert.ok(Math.max(...burn.scene.background.toArray()) < 0.4, 'the sky stays dark around the white flare');
  assert.ok(!shown(0).includes('sprite') && !shown(0).includes('cloud'), 'nothing before the burn');
  assert.ok(shown((STAGE.move[0] + STAGE.move[1]) / 2).includes('cloud'), 'the cloud while it moves');
  assert.ok(fields.visible, 'the fields persist during the burn');
  assert.ok(!shown(0.99).includes('cloud'), 'no cloud once it stops');
  assert.equal(fields.visible, false, 'the fields clear for arrival');
  burn.dispose();
});

test('the arrival crescent covers the night side in a single pass after the streaks stop', () => {
  const burn = create({ outbound: true });
  const face = burn.scene.getObjectByName('pe-arrival-disc');
  const streaks = burn.scene.getObjectByName('pe-burn-streaks');
  burn.frame(0.43, null);
  assert.ok(streaks.visible && !face.parent.visible);
  burn.frame(0.94, null);
  assert.ok(!streaks.visible && face.parent.visible);
  assert.deepEqual(face.parent.children, [face]);
  assert.equal(face.material.blending, THREE.NormalBlending);
  assert.ok(face.material.map && face.scale.x > 0);
  burn.frame(0.94, null, false);
  assert.equal(face.parent.visible, false);
  burn.dispose();
});

///////////////
// The built rooms as the judges probe them
///////////////

const STEP = 0.1;                                   // the probe grid, metres
const FLOOR_TOL = 0.05;                             // how far a drawn floor may lie from the plan's height
const NEAR = 0.1;                                   // the camera's near plane (main.js)
const CLEAR = NEAR + 0.05;                          // how far the eye must stay from any drawn face
const WALL_REACH = 0.9;                             // a wall must be drawn this far past where the feet stop
const EYE_HIGH = 1.6;                               // the eye walking, a little under the plan's 1.7

// Every mesh of the rooms that is drawn solid, seen from both sides (a wall is as much a wall from
// behind). Glass, the portals and the light shafts are left out: they are not faces to stand against.
function solids() {
  const scene = new THREE.Scene();
  ship.interior.build(scene, {});
  scene.updateMatrixWorld(true);
  const out = [];
  scene.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.geometry?.attributes?.position) return;
    const m = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!m || (m.transparent && m.opacity < 0.5) || m.blending === THREE.AdditiveBlending || mesh.userData.outside) return;
    const probe = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    probe.matrixWorld.copy(mesh.matrixWorld);
    probe.box = new THREE.Box3().setFromObject(mesh);
    probe.leaf = /door/i.test(`${mesh.parent?.name}${mesh.parent?.parent?.name}${mesh.name}`);
    probe.src = `${mesh.name || '-'}/${mesh.parent?.name || '-'}/${mesh.parent?.parent?.name || '-'}`;
    out.push(probe);
  });
  return out;
}

// The solids a ray from `at` along `dir` could strike within `reach`: those whose box it meets.
const nearby = (solid, at, dir, reach) => {
  const ray = new THREE.Ray(at, dir);
  const hit = new THREE.Vector3();
  return solid.filter((mesh) => {
    const box = mesh.box.clone().expandByScalar(0.02);
    return box.containsPoint(at) || (ray.intersectBox(box, hit) && hit.distanceTo(at) <= reach);
  });
};

const inPoly = (points, x, z) => {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, zi] = points[i];
    const [xj, zj] = points[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
};
const rectPoly = (shape) => {
  const [x, z] = shape.at;
  const [hx, hz] = shape.half;
  return [[x - hx, z - hz], [x + hx, z - hz], [x + hx, z + hz], [x - hx, z + hz]];
};
const outline = (shape) => (shape.kind === 'poly' ? shape.points : rectPoly(shape));
const heightOf = (shape, x, z) => (shape.floor ? shape.floor(x, z) : shape.y);
// A block fences the feet when the floor under them is within its heights (world/cabin.js `fenced`):
// a shut door is open as written, and a rail over a tread stops only the feet on the tread.
const blocked = (area, x, z, y) => area.blocks.some((b) => {
  if (b.low === Infinity || y < (b.low ?? -Infinity) || y > (b.high ?? Infinity)) return false;
  return b.r !== undefined ? Math.hypot(x - b.at[0], z - b.at[1]) < b.r : Math.abs(x - b.at[0]) <= b.half[0] && Math.abs(z - b.at[1]) <= b.half[1];
});
// Where the feet may stand: on a shape, off its holes and every block, with the plan's height.
const standing = (area, x, z) => {
  for (const shape of area.shapes) {
    if (!inPoly(outline(shape), x, z)) continue;
    if ((shape.holes ?? []).some((hole) => inPoly(outline(hole), x, z))) continue;
    const y = heightOf(shape, x, z);
    if (blocked(area, x, z, y)) continue;
    return y;
  }
  return null;
};
// The cells of the 10 cm grid the feet can reach in an area from where the owner spawns in it: a
// gap among blocks that no stride enters (the gap of a seat, where the seated eye is) is not one.
const reach = (area) => {
  const key = (i, k) => `${i},${k}`;
  const cells = new Map();
  const at = (i, k) => {
    const x = i * STEP;
    const z = k * STEP;
    const y = standing(area, x, z);
    return y === null ? null : { x, z, y };
  };
  const [sx, , sz] = area.spawn.at;
  let start = null;
  for (let r = 0; r < 8 && !start; r += 1) {
    for (let i = Math.round(sx / STEP) - r; i <= Math.round(sx / STEP) + r && !start; i += 1) {
      for (let k = Math.round(sz / STEP) - r; k <= Math.round(sz / STEP) + r && !start; k += 1) if (at(i, k)) start = [i, k];
    }
  }
  assert.ok(start, `${area.id}: the owner spawns on the floor`);
  const queue = [start];
  cells.set(key(...start), at(...start));
  while (queue.length) {
    const [i, k] = queue.pop();
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = at(i + di, k + dk);
      if (next && !cells.has(key(i + di, k + dk)) && Math.abs(next.y - cells.get(key(i, k)).y) <= plan.climb + 1e-6) {
        cells.set(key(i + di, k + dk), next);
        queue.push([i + di, k + dk]);
      }
    }
  }
  return [...cells.values()];
};
const anywhere = (x, z, y) => plan.areas.some((area) => {
  const h = standing(area, x, z);
  return h !== null && Math.abs(h - y) < 0.35;
});

test('a ray straight down from half a metre over every 10 cm of the plan\'s floor, doorways and stair heads too, strikes a drawn floor within 5 cm of its height', () => {
  const solid = solids();
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const gaps = [];
  let probes = 0;
  for (const area of plan.areas) {
    for (const cell of reach(area)) {
      if (area.shapes.some((shape) => shape.door && inPoly(outline(shape), cell.x, cell.z))) continue;      // under the stair's doors, drawn shut here; the strip is the feet's only while they are open
      // across a riser the plan's height changes within a hair of the tread's edge: either side's will do
      const wants = [cell.y, ...area.shapes.filter((shape) => shape.floor && inPoly(outline(shape), cell.x, cell.z)).flatMap((shape) => [shape.floor(cell.x, cell.z - 0.03), shape.floor(cell.x, cell.z + 0.03)])];
      const at = new THREE.Vector3(cell.x, cell.y + 0.5, cell.z);
      ray.set(at, down);
      const hit = ray.intersectObjects(nearby(solid.filter((entry) => !entry.leaf), at, down, 3), false)[0];
      probes += 1;
      if (!hit || !wants.some((want) => Math.abs(hit.point.y - want) <= FLOOR_TOL)) gaps.push(`${area.id} ${cell.x.toFixed(2)}, ${cell.z.toFixed(2)}: floor ${cell.y.toFixed(2)}, drawn ${hit ? `${hit.point.y.toFixed(2)} by ${hit.object.src}` : 'none'}`);
    }
  }
  if (process.env.PROBE_DUMP) writeFileSync(`${process.env.PROBE_DUMP}.floor.json`, JSON.stringify(gaps));
  assert.ok(probes > 2000, `the grid covers the plan (${probes} probes)`);
  assert.deepEqual(gaps.slice(0, 40), [], `${gaps.length} gaps in the floor`);
});

test('walking at every wall and doorway jamb of the plan, the eye stops clear of any drawn face and the feet stop before undrawn space', () => {
  const solid = solids();
  const ray = new THREE.Raycaster();
  const faults = [];
  const detail = [];
  let probes = 0;
  const aim = (x, y, z, dx, dz) => {
    const at = new THREE.Vector3(x, y, z);
    const dir = new THREE.Vector3(dx, 0, dz);
    ray.set(at, dir);
    return ray.intersectObjects(nearby(solid, at, dir, 3), false)[0]?.distance ?? Infinity;
  };
  for (const area of plan.areas) {
    for (const [si, shape] of area.shapes.entries()) {
      if (shape.door || shape.fixed) continue;
      const box = outline(shape);
      // each edge of the floor, and each hole, walked along in 10 cm steps: the walker leaves at the edge's outward side
      const loops = [{ pts: box, out: 1 }, ...(shape.holes ?? []).map((hole) => ({ pts: outline(hole), out: -1 }))];
      for (const [li, { pts, out }] of loops.entries()) {
        for (let i = 0; i < pts.length; i += 1) {
          const [ax, az] = pts[i];
          const [bx, bz] = pts[(i + 1) % pts.length];
          const length = Math.hypot(bx - ax, bz - az);
          if (length < 1e-6) continue;
          let nx = (bz - az) / length;
          let nz = -(bx - ax) / length;
          if (!inPoly(pts, (ax + bx) / 2 - nx * 0.02, (az + bz) / 2 - nz * 0.02)) { nx = -nx; nz = -nz; }
          nx *= out;
          nz *= out;
          for (let d = 0; d <= length; d += STEP) {
            const x = ax + ((bx - ax) * d) / length - nx * 0.01 * out;
            const z = az + ((bz - az) * d) / length - nz * 0.01 * out;
            const y = standing(area, x - nx * 0.05, z - nz * 0.05);
            if (y === null) continue;
            if (anywhere(x + nx * 0.25, z + nz * 0.25, y)) continue;        // a doorway or an edge that goes on into another area
            if ([0.03, 0.06, 0.09, 0.12, 0.2, 0.3].some((d) => blocked(area, x + nx * d, z + nz * d, y))) continue;   // a rail or a fitting stops the feet first
            probes += 1;
            const eye = aim(x, y + EYE_HIGH, z, nx, nz);
            const knee = aim(x, y + 0.3, z, nx, nz);
            if (eye < CLEAR) { faults.push(`${area.id} ${x.toFixed(2)}, ${z.toFixed(2)}: a face ${eye.toFixed(2)} m from the eye`); detail.push({ area: area.id, si, li, i, x, z, eye, d: eye, kind: 'near' }); }
            else if (out > 0 && shape.sill === undefined && ![0.2, 0.4, 0.6, 0.8, 1.0].some((d) => blocked(area, x + nx * d, z + nz * d, y)) && eye > WALL_REACH && knee > WALL_REACH) { faults.push(`${area.id} ${x.toFixed(2)}, ${z.toFixed(2)}: nothing drawn within ${WALL_REACH} m past the feet`); detail.push({ area: area.id, si, li, i, x, z, d: Infinity, kind: 'void' }); }
          }
        }
      }
    }
  }
  if (process.env.PROBE_DUMP) writeFileSync(`${process.env.PROBE_DUMP}.wall.json`, JSON.stringify(detail));
  assert.ok(probes > 500, `the walls are covered (${probes} probes)`);
  assert.deepEqual(faults.slice(0, 40), [], `${faults.length} faults at the walls`);
});

test('every area of the plan can be walked to on foot from the stair\'s doors, the stair\'s head and the hold\'s stripe included', async () => {
  const { standAt } = await import('../../floorplan.js');
  const STEP = 0.05;
  const key = (x, z, y) => `${Math.round(x / STEP)},${Math.round(z / STEP)},${Math.round(y * 20)}`;
  const start = [0, P.HOLD_Y, 4.6];
  const seen = new Map([[key(start[0], start[2], start[1]), start]]);
  const queue = [start];
  const perArea = new Map();
  while (queue.length) {
    const [x, y, z] = queue.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx * STEP;
      const nz = z + dz * STEP;
      const at = standAt(plan, nx, nz, y, true);
      if (!at) continue;
      const k = key(nx, nz, at.y);
      if (seen.has(k)) continue;
      seen.set(k, [nx, at.y, nz]);
      perArea.set(at.area, (perArea.get(at.area) ?? 0) + 1);
      queue.push([nx, at.y, nz]);
    }
  }
  const missed = plan.areas.map((area) => area.id).filter((id) => (perArea.get(id) ?? 0) < 20);
  assert.deepEqual(missed, [], `areas the feet cannot reach from the hold: ${missed.join(', ')}`);
  for (const [name, [x, z, y]] of Object.entries({ hatchDeck: [0, -2.65, 0], passage: [0, -4.1, 0], engine: [0, -6.1, 0], bridge: [0, 8.0, 0], helmStand: [P.HELM.stand[0], P.HELM.stand[2], 0] })) {
    assert.ok(seen.has(key(x, z, y)), `${name} at ${x}, ${z} is reachable`);
  }
});

test('the berth cradle pitches the ship after stowing the stair and the ship lands level', async () => {
  const { buildShip, leaveGround, setGear, stanceOf } = await import('../index.js');
  const craft = buildShip('planetexpress');
  const parts = craft.userData.parts;
  const berth = new THREE.Group();
  berth.add(craft);
  const [ground] = stanceOf(craft).ground;
  assert.ok(ground, 'there is ground equipment on the berth');
  leaveGround(craft, berth);
  assert.equal(ground.object.parent, berth);

  const launch = ship.interior.flight.hangar;
  launch(parts, 0, { state: 'winding', progress: 0.2 });
  assert.ok(Math.abs(parts.frame.rotation.x) < 1e-6);
  craft.position.y = 0.28;
  launch(parts, 1, { state: 'winding', progress: 0.95 });
  assert.ok(Math.abs(parts.frame.rotation.x + 50 * Math.PI / 180) < 1e-6);
  const pivot = parts.frame.localToWorld(new THREE.Vector3(...P.PIVOT));
  assert.ok(Math.abs(pivot.y) < 1e-6, 'the airframe stays on the berth pivot through ignition');
  assert.equal(parts.stair.visible, false);
  assert.ok(parts.door.every((leaf) => Math.abs(leaf.position.x) === P.DOOR.half / 2));

  launch(parts, 1, { state: 'lifting', progress: 0.2 });
  assert.ok(parts.frame.rotation.x < -0.8, 'hold the pitch through release');
  launch(parts, 1, { state: 'lifting', progress: 1 });
  assert.ok(Math.abs(parts.frame.rotation.x) < 1e-6);
  setGear(craft, 0.5);
  launch(parts, 0.2, { state: 'landing', progress: 0.5 });
  assert.ok(Math.abs(parts.frame.rotation.x) < 1e-6, 'land level');
  setGear(craft, 0);
  launch(parts, 0, { state: 'docked' });
  assert.equal(parts.stair.visible, true);
  assert.equal(ground.object.parent, berth, 'the equipment stayed on the berth throughout the sortie');
});

test('the top bubble hatch is open on the berth and shuts before the hull tips', async () => {
  const { buildShip, setGear } = await import('../index.js');
  const craft = buildShip('planetexpress');
  const { parts } = craft.userData;
  assert.ok(parts.hatch.rotation.x < -Math.PI / 3);
  ship.interior.flight.hangar(parts, 0, { state: 'winding', progress: 0.25 });
  assert.ok(Math.abs(parts.hatch.rotation.x) < 1e-6);
  assert.ok(Math.abs(parts.frame.rotation.x) < 1e-6);
  setGear(craft, 1);
  assert.ok(Math.abs(parts.hatch.rotation.x) < 1e-6);
  setGear(craft, 0);
  ship.interior.flight.hangar(parts, 0, { state: 'docked' });
  assert.ok(parts.hatch.rotation.x < -Math.PI / 3);
});

test('the powered nozzles still emit a compact plume at cruise', async () => {
  const { buildShip, setGear } = await import('../index.js');
  const craft = buildShip('planetexpress');
  const { parts } = craft.userData;
  assert.equal(parts.plumes.visible, false);
  assert.equal(parts.pilot.visible, true);
  setGear(craft, 1);
  assert.equal(parts.pilot.visible, false);
  assert.equal(parts.plumes.visible, true);
  assert.ok(parts.plumes.scale.z > 0.1 && parts.plumes.scale.z < 0.6);
  assert.ok(parts.burn.material.color.b > parts.face.emissive.b);
});

test('the galley\'s portholes keep the live outside material through flight', async () => {
  const { createWindows } = await import('../../outside.js');
  const scene = new THREE.Scene();
  const room = ship.interior.build(scene);
  const panes = scene.getObjectByName('pe-galley-ports').children;
  assert.equal(panes.length, 2);
  assert.ok(panes.every((pane) => pane.userData.outside === 'window'));
  const windows = createWindows(scene);
  const glass = panes.map((pane) => pane.material);
  parts.lounge.idle(1, room.lounge, { zone: 'galley', outside: 'orbit' });
  assert.ok(panes.every((pane, i) => pane.material === glass[i]));
  windows.dispose();
});

// The hull shows six portholes a side (shape.js PORTS; 06 the port flank, 02 the starboard). Aft of
// the bridge's side windows, each is seen from inside the room behind it, at its own height and
// station and straight inboard of it: the hall's to starboard, the game room's and the galley's to port.
test('every porthole the hull shows aft of the bridge is seen from inside, in line with the hull\'s', () => {
  const scene = new THREE.Scene();
  ship.interior.build(scene);
  scene.updateMatrixWorld(true);
  const panes = ['pe-hall-ports', 'pe-game-ports', 'pe-galley-ports'].flatMap((name) => scene.getObjectByName(name)?.children ?? []);
  const at = panes.map((pane) => pane.getWorldPosition(new THREE.Vector3()));
  const missing = [];
  for (const side of [-1, 1]) {
    for (const i of [2, 3, 4, 5]) {
      const [x, y, z] = P.toRoom(P.portAt(i, side));
      const seen = at.filter((p) => Math.sign(p.x) === side && Math.abs(p.x) < Math.abs(x) && Math.abs(p.y - y) < 0.01 && Math.abs(p.z - z) < 0.01);
      if (seen.length !== 1) missing.push(`${side > 0 ? 'port' : 'starboard'} ${i}: ${seen.length}`);
    }
  }
  assert.deepEqual(missing, [], 'one pane inside each');
  assert.equal(panes.length, 8, 'and none where the hull has no porthole');
  assert.ok(panes.every((pane) => pane.userData.outside === 'window'), 'each a live window');
  for (const room of ['lounge', 'galley']) assert.equal(P.LAYOUT[room].portholes.length, scene.getObjectByName(room === 'lounge' ? 'pe-game-ports' : 'pe-galley-ports').children.length, `${room}: LAYOUT's portholes are the ones built`);
});

// No door block in the plan stands where no door drives it: each is one a door's idle shuts and opens.
test('every door block of the plan is driven by a door the rooms build', () => {
  const room = ship.interior.build(new THREE.Scene(), {});
  const driven = new Set();
  const seen = new Set();
  const look = (value, depth) => {
    if (!value || typeof value !== 'object' || value.isObject3D || value.isMaterial || value.isBufferGeometry || seen.has(value) || depth > 4) return;
    seen.add(value);
    if ('ajar' in value && value.block) driven.add(value.block);
    for (const next of Array.isArray(value) ? value : Object.values(value)) look(next, depth + 1);
  };
  look(room, 0);
  const stray = Object.entries(P.DOOR_BLOCKS).filter(([, block]) => !driven.has(block)).map(([id]) => id);
  assert.deepEqual(stray, [], 'no blocker without its door');
  const [x, z] = P.DOOR_BLOCKS.bridge.at;
  assert.deepEqual([x, z], [P.LAYOUT.bridge.arch.x, P.LAYOUT.bridge.arch.z], 'the bridge\'s is in its arched door (21, 24)');
  assert.equal(room.bridge.door.block, P.DOOR_BLOCKS.bridge, 'and is the one the bridge door drives');
});

// Test the actual camera and drawn instruments together. A clear line over the
// dash alone misses a plate hanging in front of the keys (25 port and starboard).
test('both seated crew see through the glass and can read their own instruments', () => {
  const scene = new THREE.Scene();
  ship.interior.build(scene, {});
  scene.updateMatrixWorld(true);
  const bridge = scene.getObjectByName('zone:bridge');
  const ray = new THREE.Raycaster();
  for (const [side, part] of [['port', 'pe-radar-face'], ['stbd', 'pe-status']]) {
    const { seat } = ship.interior.controls.find((c) => c.id === `bridge-seat-${side}`);
    const from = new THREE.Vector3(...seat.eye);
    const first = (to) => {
      ray.set(from, to.sub(from).normalize());
      return ray.intersectObject(bridge, true).find(({ object }) => object.isMesh && object.material.opacity > 0.05)?.object;
    };
    assert.equal(first(new THREE.Vector3(...seat.look))?.name, 'pe-window', side);
    const display = scene.getObjectByName(part);
    assert.equal(first(display.getWorldPosition(new THREE.Vector3()))?.name, part, side);
  }
});

test('both six-slot furnaces respond together and the pilot and valve still work', () => {
  const scene = new THREE.Scene();
  const room = ship.interior.build(scene, {});
  const { engine } = room.corridor;
  const byDrum = P.LAYOUT.engine.drums.map(([x]) => {
    const slots = [];
    scene.getObjectByName('zone:engine').traverse((part) => {
      if (part.material === engine.slotMat && Math.sign(part.position.x) === Math.sign(x)) slots.push(part);
    });
    return slots.length;
  });
  assert.deepEqual(byDrum, [6, 6]);
  const turn = (id) => ship.interior.controls.find((c) => c.id === id).move(0.5, room);
  turn('engine-valve');
  turn('engine-pilot');
  assert.ok(Math.abs(engine.valve.rotation.z) > 3);
  assert.equal(room.corridor.boost, 1);
  parts.corridor.idle(1, room.corridor, { zone: 'engine' });
  assert.equal(engine.heats.length, 2);
  assert.ok(engine.heats.every((heat) => heat.material.opacity > 0.3));
});

test('the game monitor follows the board through a deal, a final lap and a reset', () => {
  const scene = new THREE.Scene();
  const room = ship.interior.build(scene, {});
  const control = ship.interior.controls.find((c) => c.id === 'lounge-tv');
  const glass = scene.getObjectByName('pe-game-monitor');
  const board = scene.getObjectByName('lounge-game-board');
  const blue = glass.material;
  assert.equal(blue.color.getHexString(), '193879');
  for (const count of [1, 2, 3]) {
    control.move(1, room, { count });
    assert.equal(room.lounge.tv.channel, count % 3);
    assert.equal(glass.material === (count === 3 ? blue : board.material), true);
  }
});

test('the underside shows a green trapezoid with a continuous dark joint inside its rim (12)', async () => {
  const { buildShip, setGear } = await import('../index.js');
  const craft = buildShip('planetexpress');
  setGear(craft, 1);
  craft.updateMatrixWorld(true);
  const body = craft.getObjectByName('pe-hull-body');
  const ray = new THREE.Raycaster();
  const below = (x, z) => {
    ray.set(new THREE.Vector3(x, 0, z), new THREE.Vector3(0, 1, 0));
    return ray.intersectObject(body, true)[0]?.object.userData.surface?.paint;
  };
  for (const z of [-1, 0, 1, 2, 3]) {
    assert.equal(below(0, z), 'bay', `skin covers the panel at ${z}`);
    for (const side of [-1, 1]) {
      const edge = Array.from({ length: 41 }, (_, k) => below(side * (0.65 + k * 0.02), z));
      assert.ok(edge.includes('dark'), `missing side seam at ${side}, ${z}`);
      assert.ok(!edge.includes('cream'), 'the raised surround shows through');
    }
  }
});

// The two lower fins are fixed to the hull (05, 06, 12): landed, the ship stands on them and on the
// struts and stair that fold. The contract's check is told so (rests), and finds nothing else low.
test('the Planet Express ship stands on its two fixed lower fins: with the gear up, nothing else of the hull reaches the deck', async () => {
  const { buildShip, stanceOf, setGear } = await import('../index.js');
  const { lowPoints } = await import('../lowest.mjs');
  const { within: over } = await import('../../floorplan.js');
  const { RESTS, TIPS } = await import('./shape.js');
  assert.equal(ship.rests, RESTS, 'the ship names its rests');
  assert.equal(RESTS.length, TIPS.length);
  TIPS.forEach(([x, z], i) => assert.ok(over(RESTS[i], x, z), `the fin tip at ${x}, ${z} is in its rest`));
  const craft = buildShip('planetexpress');
  const { hull } = craft.userData;
  const stance = stanceOf(craft);
  setGear(craft, 1);
  for (const item of stance.ground) item.object.visible = false;
  const flying = lowPoints(THREE, hull, RESTS);
  assert.equal(flying.stray, null, `nothing off the fins reaches the deck (${JSON.stringify(flying.stray)})`);
  flying.rests.forEach((y, i) => assert.ok(y !== null && y < 0.05, `the fin at ${RESTS[i].at} is on the deck (${y})`));
  // Without the rests named, the fins are what is found on the deck: they are why the check warned.
  const unnamed = lowPoints(THREE, hull, []);
  assert.ok(unnamed.stray && unnamed.stray.y < 0.05 && RESTS.some((rest) => over(rest, ...unnamed.stray.at)), 'unnamed, a fin is what reaches the deck');
  // A rest named where no fin stands is not reached, and the fin it missed is still found.
  const moved = RESTS.map((rest) => ({ ...rest, at: [rest.at[0], rest.at[1] + 6] }));
  const missed = lowPoints(THREE, hull, moved);
  assert.deepEqual(missed.rests, [null, null], 'a rest in the wrong place has no hull on it');
  assert.ok(missed.stray, 'and the fins are found off it');
  // The legs that fold are not hidden by the rests: gear down, the struts and the stair are found.
  setGear(craft, 0);
  const landed = lowPoints(THREE, hull, RESTS);
  assert.ok(landed.stray && landed.stray.y < 0.05, 'gear down, the struts and the stair reach the deck off the rests');
});
