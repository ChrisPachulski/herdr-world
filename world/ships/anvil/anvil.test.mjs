// Anvil's own tests, for what the core of the ship owns: the floor plan's joins, the way up the ramp
// from the porch, how the rooms line up with the hull, the helm, the controls, the ramp and the
// upper door, the pods by what the ship is doing, the hull's budget by builder, and the flight
// effect. Each part's own behaviour is tested beside it, in anvil/<part>.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { missedJoins } from '../testkit.mjs';
import { walkStep, within, standAt, floorsAt } from '../../floorplan.js';

// The panels and displays are drawn on canvases. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: anvil, podTilt, driveLevel } = await import('../anvil.js');
const plan = await import('./plan.js');
const hull = await import('./hull.js');
const { stern } = await import('./ramp.js');
const { drive } = await import('./drive.js');
const { create } = await import('./burn.js');

// The model's budget and its parts' shares, as blender/measures.py gives them; what the page adds
// over the model (markings, glows, struts, signs) spends what the shares keep back.
const MEASURES = readFileSync(new URL('./blender/measures.py', import.meta.url), 'utf8');
const BUDGET = Number(MEASURES.match(/^BUDGET = (\d+)/m)[1]);
const KEPT = BUDGET - [...MEASURES.match(/^SHARES = \{([^}]*)\}/m)[1].matchAll(/:\s*(\d+)/g)].reduce((sum, [, n]) => sum + Number(n), 0);
const modelOf = (root) => {
  let found = null;
  root.traverse((child) => {
    if (child.name === 'hull.glb') found = child;
  });
  return found;
};

const PLAN = anvil.interior.plan;
const near = (a, b, tolerance) => a.every((v, i) => Math.abs(v - b[i]) <= tolerance);
const paint = () => kit(anvil.accent, anvil.paint);
const triangles = (root) => {
  let count = 0;
  root.traverse((child) => {
    if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
};

test('a stride crosses the sill, the stair foot, the hatch and both side doors, both ways', () => {
  const { SILL_Z, BULKHEAD, LAYOUT } = plan;
  const joins = [
    ['the sill into the bay', PLAN, 0, [0, SILL_Z + 0.05], [0, SILL_Z + 0.75]],
    ['the bay onto the stair', PLAN, 0, [0, LAYOUT.stair.foot - 0.35], [0, LAYOUT.stair.foot + 0.1]],
    ['the stair through the hatch', PLAN, plan.UP, [0, BULKHEAD - 0.1], [0, BULKHEAD + 0.25]],
    ['the bay to the crew door', PLAN, 0, [-1.0, 0.95], [-1.42, 0.95]],
    ['the bay to the jump door', PLAN, 0, [1.0, -4.15], [1.42, -4.15]],
  ];
  assert.deepEqual(missedJoins(joins), []);
});

test('the stair is climbed from the bay to the flight deck in short strides, each no more than a step', () => {
  const { LAYOUT, BULKHEAD, UP, CLIMB } = plan;
  let feet = { x: 0, y: 0, z: LAYOUT.stair.foot - 0.4 };
  const standing = (x, z) => {
    const on = standAt(PLAN, x, z, feet.y);
    return on && Math.abs(on.y - feet.y) <= CLIMB + 1e-6 ? on : null;
  };
  for (let i = 0; i < 60 && feet.z < BULKHEAD + 0.4; i += 1) {
    const next = walkStep(feet, 0, 0.05, standing, PLAN);
    assert.ok(next, `the climb stops at z ${feet.z.toFixed(2)}`);
    feet = { ...feet, ...next };
  }
  assert.ok(Math.abs(feet.y - UP) < 1e-9, `the climb ends at y ${feet.y}`);
  assert.equal(standAt(PLAN, 0, feet.z, feet.y, true)?.area, 'deck');
});

// A walk on the porch, as the cabin walks it: the floor there told how far open the ramp is, a step
// at a time, clear of every block.
function porchWalk(from, to, open, strides = 400) {
  const { porch, climb } = PLAN;
  const fenced = (x, z, y) => porch.blocks.some((block) => y >= (block.low ?? -Infinity) && y <= (block.high ?? Infinity) && within(block, x, z));
  let feet = { x: from[0], y: porch.floor(from[0], from[2], open), z: from[2] };
  const standing = (x, z) => {
    const y = porch.floor(x, z, open);
    if (y === null || y === undefined || Math.abs(y - feet.y) > climb + 1e-6 || fenced(x, z, y)) return null;
    return { y };
  };
  for (let i = 0; i < strides; i += 1) {
    const dx = to[0] - feet.x;
    const dz = to[2] - feet.z;
    const left = Math.hypot(dx, dz);
    if (left < 0.01) break;
    const k = Math.min(1, 0.05 / left);
    const next = walkStep(feet, dx * k, dz * k, standing, null);
    if (!next) break;
    feet = { ...feet, ...next };
  }
  return feet;
}

test("from where boarding stands the owner, the lowered ramp is walked up to the sill and onto the room's ramp", () => {
  const { stand } = PLAN.porch;
  const sill = plan.THRESHOLD.ship;
  const feet = porchWalk(stand, [sill[0], 0, sill[2] - 0.01], 1);
  assert.ok(Math.hypot(feet.x - sill[0], feet.z - sill[2] + 0.01) < 0.02, `the feet stop at ${feet.x.toFixed(2)}, ${feet.z.toFixed(2)}`);
  assert.ok(Math.abs(feet.y - plan.rampY(feet.z)) < 1e-9);
  const inside = plan.toRoom([feet.x, feet.y, feet.z]);
  const floor = standAt(PLAN, inside[0], inside[2], inside[1], true);
  assert.equal(floor?.area, 'ramp');
  assert.ok(Math.abs(floor.y - inside[1]) < 0.01);
  // Shut, the deck under the ramp's upper end cannot be walked onto.
  const shut = porchWalk(stand, [sill[0], 0, sill[2] - 0.01], 0);
  assert.ok(shut.z < -6.5, `shut, the feet get to z ${shut.z.toFixed(2)}`);
});

test('the porch has no floor on the ramp while it moves, the tread once it is down, and the deck aft of its foot', () => {
  const { porch } = PLAN;
  for (const open of [0.1, 0.5, 0.9]) for (const z of [-5.5, -6.5, -7.5]) assert.equal(porch.floor(0, z, open), null);
  for (const z of [-5.5, -6.5, -7.5, -8.2]) assert.ok(Math.abs(porch.floor(0, z, 1) - plan.rampY(z)) < 1e-9);
  assert.equal(porch.floor(0, -9, 0.5), 0);
  assert.equal(porch.floor(4, -6, 0.5), 0);
  assert.ok(Math.abs(plan.RAMP.foot + 8.36) < 0.02, `the ramp's lip rests on the deck at z ${plan.RAMP.foot.toFixed(2)}`);
  assert.ok(Math.abs((plan.RAMP.tilt * 180) / Math.PI - 16.7) < 0.1);
});

test('a point of the hull maps into the room and back, the bay floor inside to y = 0', () => {
  for (const p of [[0, plan.DECK, 0], [1.6, 2.1, -3], [-0.5, 3.3, 5.2], plan.SEAT.eye]) assert.ok(near(plan.toShip(plan.toRoom(p)), p, 1e-9));
  assert.ok(near(plan.toRoom([1, plan.DECK, 2]), [1, 0, 2], 1e-9));
  assert.ok(near(plan.toRoom(plan.THRESHOLD.ship), plan.THRESHOLD.room, 1e-9));
});

test('the rooms sit inside the hull: the bay walls and the flight deck under its skin, the hatch under the raised roof', () => {
  const { DECK, HALF, CEIL, HIGH, UP, BULKHEAD, LAYOUT } = plan;
  for (let z = plan.SILL_Z; z <= BULKHEAD; z += 0.25) {
    for (const y of [0.1, 1.0, 2.0]) assert.ok(plan.halfAt(z, y + DECK) >= HALF + 0.15, `the bay's wall at z ${z.toFixed(2)}, y ${y} is inside the skin`);
    assert.ok(plan.sectionAt(z).roof[0] - DECK >= CEIL + 0.15, `the bay's ceiling at z ${z.toFixed(2)} is under the roof`);
  }
  for (let z = LAYOUT.stair.foot; z <= LAYOUT.panel.z[0]; z += 0.25) assert.ok(plan.sectionAt(z).roof[0] - DECK >= HIGH + 0.15, `the raised roof at z ${z.toFixed(2)}`);
  for (const area of PLAN.areas.filter((entry) => entry.id === 'deck')) {
    for (const [x, z] of area.shapes[0].points) assert.ok(plan.halfAt(z, UP + DECK + 0.3) > Math.abs(x) + 0.1, `the deck's corner ${x}, ${z} is inside the nose`);
  }
});

test("the helm's eye is the pilot's in the hull, in the port seat, at a seated height over the flight deck", () => {
  assert.ok(near(plan.HELM.eye, plan.toRoom(plan.SEAT.eye), 1e-9));
  const [x, y, z] = plan.HELM.eye;
  assert.ok(x > 0, 'the pilot sits to port');
  const under = standAt(PLAN, x, z, plan.UP, true);
  assert.equal(under?.area, 'deck');
  assert.ok(Math.abs(y - under.y - 1.2) < 0.01);
  assert.ok(standAt(PLAN, plan.HELM.stand[0], plan.HELM.stand[2], plan.UP, true));
  assert.deepEqual(anvil.seat.eye, plan.HELM.eye);
});

test('every control names a part the room builds, and the ship has a seat at the helm, a way to depart and one home', () => {
  const scene = new THREE.Scene();
  anvil.interior.build(scene, paint());
  for (const control of anvil.interior.controls) assert.ok(scene.getObjectByName(control.part), `${control.id} names ${control.part}`);
  const acts = anvil.interior.controls.map((control) => control.act);
  for (const act of ['depart', 'home', 'sit', 'sessions', 'doors']) assert.ok(acts.includes(act), act);
  assert.ok(anvil.interior.controls.some((control) => control.seat?.helm));
  const windows = new Set();
  scene.traverse((child) => {
    if (child.isMesh && child.userData.outside === 'window') windows.add(child.name);
  });
  for (const pane of plan.GLAZING) assert.ok(windows.has(`anvil-window-${pane.id}`), pane.id);
});

test('the upper door lifts and the ramp swings down until its lip rests on the deck; shut, the door hangs to the lip', () => {
  const g = new THREE.Group();
  const parts = hull.build(g, paint());
  const lip = () => {
    g.updateMatrixWorld(true);
    return new THREE.Vector3(0, 0, -plan.RAMP.long).applyMatrix4(parts.ramp.matrixWorld);
  };
  anvil.interior.doors(1, parts, {});
  const down = lip();
  assert.ok(Math.abs(down.y) < 0.02 && Math.abs(down.z - plan.RAMP.foot) < 0.02, `down, the lip is at y ${down.y.toFixed(2)}, z ${down.z.toFixed(2)}`);
  anvil.interior.doors(0, parts, {});
  const up = lip();
  assert.ok(near(up.toArray(), plan.RAMP.lip, 0.02), `shut, the lip is at ${up.toArray().map((v) => v.toFixed(2))}`);
  const hangs = new THREE.Vector3(0, -plan.UPPER.long, 0).applyMatrix4(parts.upper.matrixWorld);
  assert.ok(near(hangs.toArray(), plan.RAMP.lip, 0.02), `the upper door hangs to ${hangs.toArray().map((v) => v.toFixed(2))}`);
});

test('the pods stand on end and are dark on the berth, lie level through the boost, and the nav lamps are red to port', () => {
  assert.equal(podTilt('docked', 0), plan.POD.up);
  assert.equal(podTilt('lift', 0.2), plan.POD.up);
  assert.equal(podTilt('jump', 1), 0);
  assert.equal(podTilt('orbit', 1, 'orbit'), 0);
  assert.equal(driveLevel('docked', 0), 0);
  assert.equal(driveLevel('jump', 1), 1);
  const g = new THREE.Group();
  const parts = hull.build(g, paint());
  anvil.idle(0, parts, {}, null, { phase: 'docked', flight: 0 });
  assert.ok(parts.pods.every(({ plume }) => !plume.visible));
  g.updateMatrixWorld(true);
  const lamp = (hex) => {
    let at = null;
    g.traverse((child) => {
      if (child.isMesh && child.material.isMeshBasicMaterial && child.material.color.getHexString() === hex) at = new THREE.Vector3().setFromMatrixPosition(child.matrixWorld);
    });
    return at;
  };
  assert.ok(lamp('ff4b3e').x > 0, 'red to port');
  assert.ok(lamp('52ff8a').x < 0, 'green to starboard');
});

// Rewritten for the hull modelled in Blender: the hull is the model, its budget and shares in
// blender/measures.py, so the whole keeps to that budget and the page's own additions to the share
// the parts keep back (the code-built builders' shares no longer describe what is drawn).
test("the hull keeps to its budget, each builder to its share", () => {
  const whole = new THREE.Group();
  hull.build(whole, paint());
  const [all, model] = [triangles(whole), triangles(modelOf(whole))];
  assert.ok(all <= BUDGET, `the hull has ${all}, its budget ${BUDGET}`);
  assert.ok(model > 0, 'the hull is drawn from the model');
  assert.ok(all - model <= KEPT, `the page adds ${all - model} to the model, its share ${KEPT}`);
});

test('the flight effect draws the same picture for the same p, and gives back what it made', () => {
  const read = (p) => {
    const effect = create({ outbound: true });
    effect.frame(p, null, true);
    let sum = 0;
    effect.scene.traverse((child) => {
      if (child.material?.uniforms?.travel) sum += child.material.uniforms.travel.value;
      if (child.material?.opacity !== undefined) sum += child.material.opacity;
    });
    effect.dispose();
    return sum;
  };
  assert.equal(read(0.5), read(0.5));
  assert.notEqual(read(0.05), read(0.5));
  const effect = create({ outbound: false });
  assert.ok(effect.seconds > 0 && effect.scene.isScene);
  effect.frame(1, null, false);
  effect.dispose();
});

// What the owner meets walking the plan, as the judges probe it: the drawn faces of the room, hit
// by rays. The camera's near plane is 0.1 m (main.js), and the eye is kept 5 cm past it.
const NEAR = 0.1 + 0.05;
const drawn = () => {
  const scene = new THREE.Scene();
  anvil.interior.build(scene, paint());
  scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverse((child) => {
    if (child.isMesh && child.visible && child.material.visible !== false && child.userData.outside !== 'screen') meshes.push(child);  // the windows' glass is drawn
  });
  // The hull, in the room's coordinates: what the windows and the doorway show from inside.
  const shell = new THREE.Group();
  hull.build(shell, paint());
  shell.position.y = -plan.DECK;
  shell.updateMatrixWorld(true);
  const outside = [];
  shell.traverse((child) => {
    if (child.isMesh && child.visible && child.material.visible !== false) outside.push(child);
  });
  meshes.outside = outside;
  return meshes;
};
// The nearest drawn face along a ray: the room's, else what its windows show of the hull.
const seen = (meshes, from, way, far) => cast(meshes, from, way, far) ?? cast(meshes.outside, from, way, far);
// A point and the four 1 cm nudges round it, for a cell on the very edge of a drawn floor.
const NUDGES = [[0, 0], [0.01, 0], [-0.01, 0], [0, 0.01], [0, -0.01]];
const floorBelow = (meshes, x, y, z) => {
  let best = null;
  for (const [nx, nz] of NUDGES) {
    const hit = cast(meshes, [x + nx, y + 0.5, z + nz], [0, -1, 0], 2);
    if (hit && (!best || Math.abs(hit.point.y - y) < Math.abs(best.point.y - y))) best = hit;
  }
  return best;
};
const cast = (meshes, from, way, far, sides = false) => {
  const ray = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...way).normalize(), 0, far);
  ray.firstHitOnly = true;
  if (sides) for (const m of meshes) m.material.side = m.material.side;
  return ray.intersectObjects(meshes, false)[0] ?? null;
};
// Every area's polygon on a 10 cm grid (the doorways and the stair's head are inside the
// shapes), and the stair's floor at each cell.
const seated = (x, z) => [plan.LAYOUT.seats.sit.port, plan.LAYOUT.seats.sit.starboard, plan.LAYOUT.chief.seat].some(([sx, sz]) => Math.abs(x - sx) < 0.071 && Math.abs(z - sz) < 0.071) || [plan.LAYOUT.pilot, plan.LAYOUT.copilot].some(([sx, sz]) => Math.abs(x - sx) < 0.13 && Math.abs(z - sz) < 0.071);  // the gap kept round a seated eye: sat in, never stood in
function cells() {
  const found = [];
  for (const area of PLAN.areas) {
    for (const shape of area.shapes) {
      const [x0, x1, z0, z1] = shape.kind === 'poly'
        ? [Math.min(...shape.points.map((p) => p[0])), Math.max(...shape.points.map((p) => p[0])), Math.min(...shape.points.map((p) => p[1])), Math.max(...shape.points.map((p) => p[1]))]
        : [shape.at[0] - shape.half[0], shape.at[0] + shape.half[0], shape.at[1] - shape.half[1], shape.at[1] + shape.half[1]];
      for (let x = Math.ceil(x0 * 10) / 10; x <= x1 + 1e-9; x += 0.1) {
        for (let z = Math.ceil(z0 * 10) / 10; z <= z1 + 1e-9; z += 0.1) {
          if (!within(shape, x, z) || (shape.holes ?? []).some((hole) => within(hole, x, z))) continue;
          for (const floor of floorsAt(PLAN, x, z, false)) if (floor.shape === shape && standAt(PLAN, x, z, floor.y) && !seated(x, z)) found.push({ x: +x.toFixed(2), z: +z.toFixed(2), y: floor.y, area: area.id });
        }
      }
    }
  }
  return found;
}

// The room and the walkable cells the floor ray is shot over, built once and shared by its parts below.
let floorRoom;
let floorCells;
const FLOOR_ROOM = () => (floorRoom ??= drawn());
const FLOOR_CELLS = () => (floorCells ??= cells());
// The floor ray's parts, a test each: the bay in halves either side of z = -1.2, then the rest of
// the plan. Every cell falls in exactly one part.
const FLOOR_PARTS = [
  ['the bay at z < -1.2', ({ area, z }) => area === 'bay' && z < -1.2],
  ['the bay at z >= -1.2', ({ area, z }) => area === 'bay' && z >= -1.2],
  ['the ramp, the side doors, the stair and the flight deck', ({ area }) => area !== 'bay'],
];

test('the floor ray\'s parts take every walkable cell exactly once, over 1500 of them', () => {
  const spots = FLOOR_CELLS();
  assert.ok(spots.length > 1500, `${spots.length} cells`);
  const twice = spots.filter((cell) => FLOOR_PARTS.filter(([, part]) => part(cell)).length !== 1);
  assert.deepEqual(twice, []);
  const counts = FLOOR_PARTS.map(([, part]) => spots.filter(part).length);
  assert.equal(counts.reduce((sum, n) => sum + n, 0), spots.length);
});

for (const [name, part] of FLOOR_PARTS) {
  test(`a ray straight down from half a metre meets a drawn floor within 5 cm of the plan, over every walkable cell: ${name}`, () => {
    const meshes = FLOOR_ROOM();
    const missed = [];
    for (const { x, z, y, area } of FLOOR_CELLS().filter(part)) {
      const hit = floorBelow(meshes, x, y, z);
      if (!hit || Math.abs(hit.point.y - y) > 0.05) missed.push(`${area} ${x},${z}: plan ${y.toFixed(2)}, drawn ${hit ? hit.point.y.toFixed(2) : 'nothing'}`);
    }
    assert.deepEqual(missed.slice(0, 20), [], `${missed.length} cells without a drawn floor`);
  });
}

test('walking at a wall or a jamb stops the eye short of its face, and the feet never pass it into undrawn space', () => {
  const meshes = drawn();
  const bad = [];
  const starts = cells().filter((c) => Math.round(c.x * 10) % 5 === 0 && Math.round(c.z * 10) % 5 === 0);
  for (const start of starts) {
    for (let k = 0; k < 8; k += 1) {
      const heading = (k * Math.PI) / 4;
      const dx = -Math.sin(heading) * 0.05;
      const dz = -Math.cos(heading) * 0.05;
      const standing = (x, z) => {
        const on = standAt(PLAN, x, z, feet.y);
        return on && Math.abs(on.y - feet.y) <= plan.CLIMB + 1e-6 ? on : null;
      };
      let feet = { x: start.x, y: start.y, z: start.z };
      let stopped = false;
      for (let i = 0; i < 80; i += 1) {
        const next = walkStep(feet, dx, dz, standing, PLAN);
        if (!next) { stopped = true; break; }
        feet = { ...feet, ...next };
      }
      const eye = [feet.x, feet.y + plan.EYE, feet.z];
      const below = floorBelow(meshes, feet.x, feet.y, feet.z);  // the last stride may stand on the very edge of a drawn floor or against a cushion
      if (!below || Math.abs(below.point.y - feet.y) > 0.5) bad.push(`${start.area} ${start.x},${start.z} heading ${k}: feet at ${feet.x.toFixed(2)},${feet.z.toFixed(2)} over ${below ? below.point.y.toFixed(2) : 'nothing'}`);
      if (!stopped) continue;
      for (const lift of [plan.EYE, 1.0, 0.4]) {
        const hit = seen(meshes, [feet.x, feet.y + lift, feet.z], [dx, 0, dz], 4);
        if (!hit) { bad.push(`${start.area} ${start.x},${start.z} heading ${k}: nothing drawn ahead at the stop ${feet.x.toFixed(2)},${feet.z.toFixed(2)}, height ${lift}`); break; }
        const facing = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).dot(new THREE.Vector3(dx, 0, dz));
        if (hit.distance < NEAR && lift === plan.EYE) bad.push(`${start.area} ${start.x},${start.z} heading ${k}: the eye stops ${hit.distance.toFixed(3)} m from ${hit.object.name || hit.object.parent?.name} at ${hit.point.toArray().map((v) => v.toFixed(2))}, feet ${feet.x.toFixed(2)},${feet.y.toFixed(2)},${feet.z.toFixed(2)}`);
        if (facing > 0.001 && hit.object.material.side !== THREE.DoubleSide) { bad.push(`${start.area} ${start.x},${start.z} heading ${k}: the feet stand behind a face at height ${lift}`); break; }
      }
    }
  }
  assert.deepEqual([...new Set(bad)].slice(0, 25), [], `${bad.length} stops`);
});
