// The Falcon's own tests: the lower gun turret's floor round the ladder's foot and the gunner's
// seat post, as the owner walks round it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { standAt, walkStep, seenFrom, zonesAt } from '../../floorplan.js';
import { missedJoins } from '../testkit.mjs';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { default: falcon } = await import('../falcon.js');
const { COCKPIT, DOWN, HOLD_FOOTPRINT, HOLD_JOINS, LAYOUT, LIFT, PLATES, RAMP, RAMP_LONG, SIDE, SMUGGLING, THRESHOLD, overRamp, plateSpot, toRoom, rampPoint } = await import('./plan.js');
const { idle: updateSmuggling } = await import('./smuggling.js');

const PLAN = falcon.interior.plan;
const BOTTOM = LAYOUT.turrets.bottom;
const STRIDE = 5.5 / 60;                            // a frame's walk at 60 frames a second (cabin.js WALK)
const FACE = LAYOUT.well.bearing + Math.PI;         // the way the turrets look out (turrets.js)
const D = [Math.sin(FACE), Math.cos(FACE)];
const E = [Math.cos(FACE), -Math.sin(FACE)];
const [OX, OZ] = LAYOUT.turrets.well;
const at = (out, across = 0) => [OX + out * D[0] + across * E[0], OZ + out * D[1] + across * E[1]];
const SEAT = at(0.9);                               // the gunner's seat post (turrets.js SEAT_OUT)

// Walks from `from` through each of `to` in turn, turned toward the next one every stride, as the
// owner steers. Returns where the feet stopped, or null when every point was reached.
function walk(from, to, tol = 0.15) {
  const feet = { x: from[0], y: BOTTOM, z: from[1] };
  const standing = (x, z) => standAt(PLAN, x, z, feet.y);
  assert.ok(standing(feet.x, feet.z), `the walk starts on the lower turret's floor at ${from}`);
  for (const [tx, tz] of to) {
    for (let n = 0; Math.hypot(tx - feet.x, tz - feet.z) >= tol; n += 1) {
      const d = Math.hypot(tx - feet.x, tz - feet.z);
      const k = Math.min(STRIDE, d) / d;
      const next = walkStep(feet, (tx - feet.x) * k, (tz - feet.z) * k, standing, PLAN);
      if (!next || n > 400) return [feet.x, feet.z];
      Object.assign(feet, { x: next.x, z: next.z, y: next.y });
    }
  }
  return null;
}

test('walked straight at the gunner\'s seat post, the feet stop at the post itself, not short of it on open floor', () => {
  // The line from the seat's far side over to the hatch side runs through the post's middle.
  const from = at(1.05, -0.408);
  const to = at(0.75, 0.45);
  const stop = walk(from, [to]);
  assert.ok(stop, 'a head-on walk at the post stops');
  const gap = Math.hypot(stop[0] - SEAT[0], stop[1] - SEAT[1]);
  const block = PLAN.areas.find((a) => a.id === 'turret-bottom').blocks.find((b) => Math.hypot(b.at[0] - SEAT[0], b.at[1] - SEAT[1]) < 1e-9);
  assert.ok(block, 'the seat post is a block of the lower turret');
  assert.ok(Math.abs(gap - block.r) < 0.02, `stopped ${gap.toFixed(3)} m from the post's middle, its block ${block.r} m`);
});

test('the lower turret leaves a lane straight across between the ladder\'s foot and the gunner\'s seat post', () => {
  const joins = [];
  for (let across = -0.5; across < 0.45; across += 0.1) joins.push([`across the lane at ${across.toFixed(1)}`, PLAN, BOTTOM, at(0.62, across), at(0.62, across + 0.1)]);
  assert.deepEqual(missedJoins(joins), []);
});

test('the walk round the lower turret gets through that lane from anywhere on the seat\'s far side', () => {
  // From each place the walk round can leave the feet beyond the seat (on the line in from the
  // ladder's far side, carried past the seat), through the lane and on to the hatch side.
  const lane = at(0.62, 0);
  for (let out = 0.6; out <= 1.25001; out += 0.01) {
    const from = at(out, -0.7 + (out - 0.1) * (0.2 / 0.65));
    assert.equal(walk(from, [lane, at(0.75, 0.45), at(0.2, 0.62)]), null, `stopped walking round from out ${out.toFixed(2)}`);
  }
});

test('the forward hold joins both ends of the ring corridor at deck level', () => {
  const doors = PLAN.doorways.filter(({ between }) => between.includes('hold'));
  assert.equal(doors.length, 2);
  assert.deepEqual(missedJoins(doors.map(({ id, at: [x, y, z], facing }) => {
    const dx = 0.08 * Math.sin(facing);
    const dz = 0.08 * Math.cos(facing);
    return [id, PLAN, y, [x + dx, z + dz], [x - dx, z - dz]];
  })), []);
  for (const { landing } of HOLD_JOINS) {
    const [start, , , end] = landing;
    assert.equal(standAt(PLAN, start[0], start[2], 0)?.area, 'corridor');
    assert.equal(standAt(PLAN, end[0], end[2], 0)?.area, 'hold');
  }
});

///////////////////////////////////////////////////////////////////////////////
// The probe the judges run: the room as built, walked and looked at the way the camera does.

const { THREE } = await import('../../../storyboard/rig.js');
const { buildShip, setGear } = await import('../index.js');
const { within, reachable } = await import('../../floorplan.js');
const { createPortal } = await import('../../portal.js');

const NEAR = 0.1;                                   // the camera's near plane (world/main.js)
const EYE = PLAN.eye;
const room = new THREE.Scene();
const roomParts = falcon.interior.build(room, buildShip('falcon').userData.paint);
room.updateMatrixWorld(true);
// Every mesh the camera draws: visible all the way up, and not a clear pane.
const drawn = [];
room.traverse((o) => {
  if (!o.isMesh || !o.geometry) return;
  for (let p = o; p; p = p.parent) if (p.visible === false) return;
  if (o.material?.transparent && o.material.opacity < 0.6) return;
  o.geometry.computeBoundingSphere();
  o.geometry.computeBoundingBox();
  drawn.push(o);
});
const caster = new THREE.Raycaster();
const shoot = (from, to, far, meshes = drawn) => {
  caster.set(new THREE.Vector3(...from), new THREE.Vector3(...to).normalize());
  caster.far = far;
  return caster.intersectObjects(meshes, false)[0] ?? null;
};

test('all five green ramp lamps are visible from the room side of the landing', () => {
  const lamps = room.getObjectByName('falcon-ramp-doorLamp');
  const positions = lamps.geometry.getAttribute('position');
  const verticesPerLens = 8 * 6;
  assert.equal(positions.count, 5 * verticesPerLens);
  const bearing = -1.41;
  const eye = new THREE.Vector3(7.34 * Math.sin(bearing), EYE, 7.34 * Math.cos(bearing));
  const ring = drawn.filter((mesh) => mesh.parent === lamps.parent && mesh.material.visible);
  for (let i = 0; i < 5; i += 1) {
    const lens = new THREE.Box3();
    for (let j = 0; j < verticesPerLens; j += 1) {
      lens.expandByPoint(new THREE.Vector3().fromBufferAttribute(positions, i * verticesPerLens + j));
    }
    const centre = lens.getCenter(new THREE.Vector3());
    centre.y = lens.max.y - 0.01;
    const direction = centre.sub(eye);
    const hit = shoot(eye.toArray(), direction.toArray(), direction.length() + 0.03, ring);
    assert.equal(hit?.object, lamps, `green lens ${i + 1} is in front of the header and hoop`);
  }
});

// Where the owner can walk to, from just inside the doors with every door and hatch open, ladders
// and lifts taken (the same walk check.mjs makes).
const [DX, DY, DZ] = falcon.interior.plan.threshold.room;
const BEARING = (falcon.interior.plan.threshold.out ?? 0) + (falcon.interior.plan.threshold.turn ?? 0);
const LINKS = falcon.interior.controls.filter((c) => c.act === 'go' && c.to?.at).map((c) => {
  const part = room.getObjectByName(c.part);
  return { at: part ? part.getWorldPosition(new THREE.Vector3()).toArray() : c.to.at, reach: 3.4, to: c.to.at };
});
const WALKED = reachable(PLAN, [DX - 0.6 * Math.sin(BEARING), DY, DZ - 0.6 * Math.cos(BEARING)], 0.1, LINKS);

// The grid of 10 cm cells over every floor of the plan the feet can walk to with the doors shut,
// as [area, x, z, y].
function cells(step = 0.1) {
  const out = [];
  for (const area of PLAN.areas) {
    for (const shape of area.shapes) {
      if (shape.door) continue;
      const pts = shape.points ?? [];
      const c = shape.at ?? [0, 0];
      const reach = shape.r ?? shape.r1 ?? Math.max(...(shape.half ? [].concat(shape.half) : [0]), ...pts.map(([x, z]) => Math.hypot(x - c[0], z - c[1])));
      const box = pts.length ? [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))] : [c[0] - reach - (shape.half?.[0] ?? 0), c[0] + reach + (shape.half?.[0] ?? 0), c[1] - reach - (shape.half?.[1] ?? 0), c[1] + reach + (shape.half?.[1] ?? 0)];
      const pad = shape.kind === 'path' ? shape.half : 0;
      for (let x = Math.ceil((box[0] - pad) / step) * step; x <= box[1] + pad; x += step) {
        for (let z = Math.ceil((box[2] - pad) / step) * step; z <= box[3] + pad; z += step) {
          if (!within(shape, x, z) || (shape.holes ?? []).some((h) => within(h, x, z))) continue;
          const y = shape.floor ? shape.floor(x, z) : shape.y ?? 0;
          const stand = standAt(PLAN, x, z, y);
          if (stand && stand.area === area.id && Math.abs(stand.y - y) < 1e-6 && WALKED.reached(x, y, z)) out.push([area.id, +x.toFixed(3), +z.toFixed(3), y]);
        }
      }
    }
  }
  return out;
}

// Something the owner sits in or lies on: its cushion stands where the plan lets the feet go, and
// the seated eye is carried to it by its control, never walked to.
const AT_STATION = (id, x, z) => id === 'hold' && x >= 2.8 && x <= 4.4 && z >= -2.9 && z <= -0.8;   // the engineering station's chair and desk, where the walk goes to point at them
const SITS = new Set(falcon.interior.controls.filter((c) => c.act === 'sit').map((c) => c.part));
const sat = (object) => {
  for (let p = object; p; p = p.parent) if (SITS.has(p.name)) return true;
  return false;
};

// The cells the floor ray is shot over, worked out once and shared by its parts below.
let floorCells;
const FLOOR_CELLS = () => (floorCells ??= cells());
// The floor ray's parts, a test each: the ring corridor in halves either side of x = 0, the hold,
// the cockpit with its tube, then the other areas together. Every cell falls in exactly one part.
const FLOOR_PARTS = [
  ['the ring corridor at x < 0', (id, x) => id === 'corridor' && x < 0],
  ['the ring corridor at x >= 0', (id, x) => id === 'corridor' && x >= 0],
  ['the hold', (id) => id === 'hold'],
  ['the cockpit and its tube', (id) => id === 'cockpit' || id === 'tube'],
  ['the ramp, the well, the turrets, the smuggling holds, the bunks, the engine and the hyperdrive', (id) => !['corridor', 'hold', 'cockpit', 'tube'].includes(id)],
];

test('the floor ray\'s parts take every 10 cm cell the feet can reach exactly once', () => {
  const all = FLOOR_CELLS();
  const twice = all.filter(([id, x, z]) => FLOOR_PARTS.filter(([, part]) => part(id, x, z)).length !== 1);
  assert.deepEqual(twice, []);
  const counts = FLOOR_PARTS.map(([, part]) => all.filter(([id, x, z]) => part(id, x, z)).length);
  assert.equal(counts.reduce((sum, n) => sum + n, 0), all.length);
});

for (const [name, part] of FLOOR_PARTS) {
  test(`a ray straight down from half a metre over every 10 cm cell the feet can reach hits a drawn floor within 5 cm of the plan's height: ${name}`, () => {
    const bad = [];
    for (const [id, x, z, y] of FLOOR_CELLS()) {
      if (!part(id, x, z)) continue;
      const hit = shoot([x, y + 0.5, z], [0, -1, 0], 2);
      if (AT_STATION(id, x, z) || (hit && sat(hit.object))) continue;
      if (!hit || Math.abs(hit.point.y - y) > 0.05) bad.push([id, x, z, y, hit ? +hit.point.y.toFixed(3) : null]);
    }
    assert.deepEqual(bad, []);
  });
}

test('both deck plates start flush and ask the owner to step off before lifting', () => {
  const { smuggling } = roomParts;
  const surfaces = drawn.filter((mesh) => mesh.material?.visible !== false);
  for (const plate of PLATES) {
    const [x, z] = plate.at;
    const hit = shoot([x, 0.5, z], [0, -1, 0], 1, surfaces);
    assert.ok(hit, `the ${plate.id} plate covers its opening`);
    assert.ok(Math.abs(hit.point.y) < 0.001, `the ${plate.id} plate is flush with the deck`);
  }
  const [aft] = PLATES;
  const control = falcon.interior.controls.find(({ id }) => id === 'smuggling-aft');
  updateSmuggling(0, smuggling, { feet: { x: aft.at[0], y: 0, z: aft.at[1] } });
  assert.equal(control.tip(roomParts), 'Step off the deck plate to lift it');
  control.move(1, roomParts, { count: 1 });
  assert.equal(smuggling.plates[0].target, false);
  const [x, y, z] = PLAN.areas.find(({ id }) => id === 'smuggling').anchors.aft.at;
  updateSmuggling(0, smuggling, { feet: { x, y, z } });
  assert.equal(control.tip(roomParts), 'Loose deck plate: lift');
  control.move(1, roomParts, { count: 2 });
  for (let i = 1; i <= 15; i += 1) updateSmuggling(i / 10, smuggling);
  assert.ok(smuggling.plates[0].hinge.rotation.x < -0.5);
  assert.ok(Math.abs(smuggling.plates[1].hinge.rotation.x) < 1e-6, 'the neighbouring plate stays flush');
  control.move(1, roomParts, { count: 3 });
  for (let i = 16; i <= 30; i += 1) updateSmuggling(i / 10, smuggling);
  assert.equal(PLAN.areas.find(({ id }) => id === 'smuggling').shapes[0].holes.length, 0);
});

// Walks from each cell of a 2 m grid toward 8 bearings until the feet stop (or 3 m), as the
// owner steers straight at a wall or a jamb. Returns each walk as { id, from, to, dir }.
function stops(grid = 2) {
  const out = [];
  for (const [id, x, z, y] of cells(grid)) {
    for (let k = 0; k < 8; k += 1) {
      const dir = [Math.sin((k * Math.PI) / 4), Math.cos((k * Math.PI) / 4)];
      const feet = { x, y, z };
      let last = { ...feet };
      for (let n = 0; n < 3 / STRIDE; n += 1) {
        const next = walkStep(feet, dir[0] * STRIDE, dir[1] * STRIDE, (px, pz) => standAt(PLAN, px, pz, feet.y), PLAN);
        if (!next || Math.hypot(next.x - feet.x, next.z - feet.z) < STRIDE * 0.5) break;
        last = { ...feet };
        Object.assign(feet, { x: next.x, y: next.y, z: next.z });
      }
      out.push({ id, from: [x, y, z], to: [feet.x, feet.y, feet.z], dir });
    }
  }
  return out;
}
const WALKS = stops();

test('walking at a wall or a jamb stops the eye at least the near plane and 5 cm from every drawn face', () => {
  const close = [];
  for (const { id, to, dir } of WALKS) {
    const eye = [to[0], to[1] + EYE, to[2]];
    let nearest = Infinity;
    for (const turn of [-1.4, -0.9, -0.45, 0, 0.45, 0.9, 1.4]) {
      for (const pitch of [-0.5, 0, 0.5]) {
        const a = Math.atan2(dir[0], dir[1]) + turn;
        const hit = shoot(eye, [Math.sin(a) * Math.cos(pitch), Math.sin(pitch), Math.cos(a) * Math.cos(pitch)], NEAR + 0.05);
        if (hit) nearest = Math.min(nearest, hit.distance);
      }
    }
    if (nearest < NEAR + 0.05) close.push([id, +to[0].toFixed(2), +to[2].toFixed(2), +nearest.toFixed(3)]);
  }
  assert.deepEqual(close.slice(0, 20), []);
});

test('walking at a wall or a jamb never lets the feet past a drawn wall into undrawn space', () => {
  const through = [];
  for (const { id, from, to } of WALKS) {
    const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
    if (length < 0.05) continue;
    for (const lift of [0.3, 1.0, 1.7]) {
      const a = [from[0], from[1] + lift, from[2]];
      const b = [to[0], to[1] + lift, to[2]];
      const line = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const hit = shoot(a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], line);
      if (hit && !sat(hit.object)) { through.push([id, +from[0].toFixed(2), +from[2].toFixed(2), +to[0].toFixed(2), +to[2].toFixed(2), lift]); break; }
    }
  }
  assert.deepEqual(through.slice(0, 20), []);
});

test('the stern burn and ramp follow landing gear before any render callback', () => {
  const craft = buildShip('falcon');
  const { parts } = craft.userData;
  const { band, halo, puffs } = parts.burn;
  falcon.interior.doors(1, parts);
  const down = parts.ramp.rotation.z;
  const height = parts.ramp.position.y;
  setGear(craft, 0.5);
  craft.updateMatrixWorld(true);
  assert.ok(puffs.some((puff) => puff.visible));
  setGear(craft, 1);
  craft.updateMatrixWorld(true);
  assert.ok(band.material.opacity > 0.9);
  assert.ok(halo.visible);
  assert.ok(puffs.every((puff) => !puff.visible));
  assert.notEqual(parts.ramp.rotation.z, down);
  assert.equal(parts.ramp.position.y, 0);
  setGear(craft, 0);
  craft.updateMatrixWorld(true);
  assert.equal(band.material.opacity, 0);
  assert.equal(halo.visible, false);
  assert.equal(parts.ramp.rotation.z, down);
  assert.equal(parts.ramp.position.y, height);
  setGear(craft, 1);
  craft.updateMatrixWorld(true);
  const closed = parts.ramp.rotation.z;
  falcon.interior.doors(0, parts);
  setGear(craft, 0);
  craft.updateMatrixWorld(true);
  assert.equal(parts.ramp.rotation.z, closed);
});

test('the Falcon can light the stern arc as it spools up with the gear down', () => {
  const craft = buildShip('falcon');
  const { parts } = craft.userData;
  falcon.interior.flight.burn(parts, 0.4);
  assert.ok(parts.burn.band.material.opacity > 0);
  assert.ok(parts.burn.halo.visible);
  assert.ok(parts.burn.puffs.every((puff) => !puff.visible));
  falcon.interior.flight.burn(parts, 0);
  assert.equal(parts.burn.band.visible, false);
});

test('the ramp portal leaves the space below the rising tread open from the side', () => {
  const { half, high, hollow, ship, out } = THRESHOLD;
  const portal = createPortal(half * 2, high, hollow);
  const ray = new THREE.Raycaster(new THREE.Vector3(-2, hollow.rise * 0.25, -hollow.deep / 2), new THREE.Vector3(1, 0, 0), 0, 2);
  assert.equal(ray.intersectObject(portal.mesh).length, 0);
  ray.ray.origin.y = 2.5;
  assert.ok(ray.intersectObject(portal.mesh).length > 0);
  portal.mesh.position.set(...ship);
  portal.mesh.rotation.y = out;
  portal.mesh.updateMatrixWorld();
  const cross = new THREE.Vector3(SIDE[0], 0, SIDE[1]);
  const point = new THREE.Vector3(...rampPoint(RAMP_LONG / 2, 0, DOWN, LIFT));
  point.y += 0.27;
  ray.set(point.clone().addScaledVector(cross, -1), cross);
  assert.equal(ray.intersectObject(portal.mesh).length, 0, 'the portal only lines the opening at the sill');
  const front = new THREE.Vector3(Math.sin(out), 0, Math.cos(out));
  ray.set(new THREE.Vector3(...ship).addScaledVector(front, 1).add(new THREE.Vector3(0, 0.8, 0)), front.negate());
  assert.ok(ray.intersectObject(portal.mesh).length > 0);
  portal.dispose();
});

test('the middle of the deployed ramp is open above the tread from either flank', () => {
  const craft = buildShip('falcon');
  const { parts, paint } = craft.userData;
  const entry = new THREE.Group();
  craft.add(entry);
  falcon.cockpit(entry, paint, parts);
  falcon.interior.doors(1, parts);
  craft.updateMatrixWorld(true);
  const solids = [];
  for (const group of [entry, parts.ramp]) {
    group.traverseVisible((object) => {
      if (object.isMesh && object.material.visible) solids.push(object);
    });
  }
  const point = new THREE.Vector3(...rampPoint(RAMP_LONG / 2, 0, DOWN, LIFT));
  point.y += 0.22;
  const cross = new THREE.Vector3(SIDE[0], 0, SIDE[1]);
  for (const side of [-1, 1]) {
    const ray = new THREE.Raycaster(point.clone().addScaledVector(cross, side), cross.clone().multiplyScalar(-side), 0, 2);
    assert.equal(ray.intersectObjects(solids, false).length, 0);
  }
});

test('the boarding ramp has a shallow approach and its walking surface lands on the deck', () => {
  const craft = buildShip('falcon');
  const { parts } = craft.userData;
  falcon.interior.doors(1, parts);
  assert.ok(Math.abs(parts.ramp.rotation.z) <= Math.PI / 7);
  const [x, y, z] = rampPoint(RAMP_LONG, 0, DOWN, LIFT);
  assert.ok(Math.abs(y) < 0.01);
  assert.equal(falcon.interior.plan.porch.floor(x, z, 1), 0);
  assert.ok(RAMP.foot > RAMP.door);
});

test('boarding steam reaches the deck beside the moving toe and clears at rest', () => {
  const craft = buildShip('falcon');
  const { parts, paint } = craft.userData;
  const entry = new THREE.Group();
  falcon.cockpit(entry, paint, parts);
  const steam = entry.children.filter((object) => object.isSprite);
  falcon.interior.doors(0.76, parts);
  const toe = rampPoint(RAMP_LONG, 0, parts.ramp.rotation.z, parts.ramp.position.y);
  assert.ok(steam.some((puff) => puff.visible && puff.material.opacity > 0.1
    && puff.position.y < 0.35 && Math.hypot(puff.position.x - toe[0], puff.position.z - toe[2]) < 1.8));
  for (const rest of [1, 0]) {
    falcon.interior.doors(rest, parts);
    assert.ok(steam.every((puff) => !puff.visible));
  }
});

test('the boarding passage lining stays above the exposed toe from either flank', () => {
  const h = RAMP.door - 0.15;
  const inRoom = new THREE.Vector3(...toRoom(overRamp(h, 0, 0.55)));
  const across = new THREE.Vector3(SIDE[0], 0, SIDE[1]);
  const lining = drawn.filter((mesh) => mesh.name === 'falcon-ramp-lining' || mesh.name === 'falcon-ramp-passage');
  assert.ok(lining.length > 0);
  for (const side of [-1, 1]) {
    const ray = new THREE.Raycaster(inRoom.clone().addScaledVector(across, side * 1.3), across.clone().multiplyScalar(-side), 0, 2.6);
    assert.equal(ray.intersectObjects(lining).length, 0);
  }
});

test('the hold bench landing is a walkable step with grating beside it at the main deck level', () => {
  const low = [2.68, 3.15];
  const high = [2.86, 3.15];
  const rise = HOLD_FOOTPRINT.platform.rise;
  assert.equal(standAt(PLAN, ...low, 0)?.y, 0);
  assert.equal(standAt(PLAN, ...high, 0)?.y, rise);
  assert.deepEqual(missedJoins([['bench landing', PLAN, 0, low, high]]), []);
  const deck = drawn.filter((mesh) => mesh.parent === room.getObjectByName('zone:hold'));
  for (const [[x, z], y] of [[low, 0], [high, rise]]) {
    const top = shoot([x, 0.55, z], [0, -1, 0], 1, deck)?.point.y;
    assert.ok(Math.abs(top - y) < 0.01, `floor at [${x}, ${z}] expected ${y} m, drawn at ${top} m`);
  }
});

test('the aft compartment has a clear place to stand outside the projection of the deck opening', () => {
  const [aft] = PLATES;
  const clear = plateSpot(aft, 0, 0.62);
  const deck = -SMUGGLING.deep;
  assert.deepEqual(standAt(PLAN, ...clear, deck), { area: 'smuggling-aft', zone: 'ring', y: deck });
  assert.deepEqual(missedJoins([['aft compartment', PLAN, deck, aft.at, clear]]), []);
  const bay = room.getObjectByName('falcon-smuggling-bay-aft');
  const hit = shoot([clear[0], deck + 0.5, clear[1]], [0, -1, 0], 1, [bay]);
  assert.ok(Math.abs(hit?.point.y - deck) < 0.001);
  const feet = { x: clear[0], y: deck, z: clear[1] };
  const eye = (at) => at.y + (PLAN.eyeAt?.(at, EYE) ?? EYE);
  assert.ok(eye(feet) + NEAR < -0.14, 'the walking eye stays below the solid shoulder of the deck');
  assert.equal(eye({ ...feet, y: 0 }), EYE);
});

test('the upper climb eye clears the side-entry vault and hatch lip', () => {
  const climb = falcon.interior.controls.find(({ id }) => id === 'turret-up').to;
  const landing = PLAN.areas.find(({ id }) => id === 'well').spawn.at;
  const zones = ['zone:well', 'zone:turretTop'];
  const solids = drawn.filter((o) => zones.includes(o.parent.name) && o.material.visible !== false);
  const eye = ([x, y, z]) => [x, y + EYE, z];
  for (const floor of [landing, [-2.8 * D[0], 0, -2.8 * D[1]]]) {
    const points = [floor, climb.from, climb.at].map(eye);
    for (let i = 1; i < points.length; i += 1) {
      const start = points[i - 1];
      const change = points[i].map((value, j) => value - start[j]);
      const reverse = change.map((value) => -value);
      const span = Math.hypot(...change);
      for (const [from, direction] of [[start, change], [points[i], reverse]]) {
        const hit = shoot(from, direction, span - 0.002, solids);
        assert.ok(!hit, `the eye crosses ${hit?.object.name || hit?.object.type} at ${hit?.point.toArray()}`);
      }
    }
  }
});

test('the hold leaves a standing sightline between the two padded entrances', () => {
  const [near, far] = HOLD_JOINS;
  const eye = [near.at[0] - 0.21, 1.58, near.at[2] + 0.36];
  const aim = [far.at[0], 1.33, far.at[2]];
  const ray = aim.map((value, i) => value - eye[i]);
  const surfaces = drawn.filter((o) => o.material.visible !== false);
  const hit = shoot(eye, ray, Math.hypot(...ray) - 0.1, surfaces);
  assert.ok(!hit, `the opening is hidden by ${hit?.object.name || hit?.object.material.name || hit?.object.type} at ${hit?.point.toArray()}`);
});

// The tube's floor runs on under the cockpit's first metre, so standAt names the tube there. One
// step forward from behind the seats, the doorway behind the eye, drew nothing at all (2026-11-28).
test('everywhere on the cockpit floor behind the seats the cockpit is drawn, with the doorway out of view', () => {
  for (let z = COCKPIT.back + 0.32; z <= 12.4; z += 0.05) {
    for (let dx = -0.4; dx <= 0.4; dx += 0.1) {
      const x = COCKPIT.cx + dx;
      const feet = standAt(PLAN, x, z, 0);
      if (!feet) continue;
      const drawn = seenFrom(PLAN, [feet.zone, ...zonesAt(PLAN, x, z, 0)], () => false);
      assert.ok(drawn.has('cockpit'), `standing at ${[x, z].map((v) => v.toFixed(2))} (zone ${feet.zone}) the cockpit is not drawn`);
    }
  }
});

// The hold's shade (shade.js) is baked from the room's own triangles into distances to the
// nearest surface, and read a little off each face: what reads nearer than the face is in a crease.
const { bake } = await import('../../../storyboard/wear/shade.js');
function shadeAt(baked, [x, y, z]) {
  const { size: [nx, ny, nz], origin, extent, reach } = baked;
  const data = baked.texture.image.data;
  const g = [(x - origin.x) / extent.x * nx - 0.5, (y - origin.y) / extent.y * ny - 0.5, (z - origin.z) / extent.z * nz - 0.5];
  const [i, j, k] = g.map(Math.floor);
  const [fx, fy, fz] = g.map((v, a) => v - [i, j, k][a]);
  let sum = 0;
  for (let c = 0; c < 8; c += 1) {
    const [a, b, d] = [c & 1, (c >> 1) & 1, (c >> 2) & 1];
    sum += data[((k + d) * ny + (j + b)) * nx + (i + a)] * (a ? fx : 1 - fx) * (b ? fy : 1 - fy) * (d ? fz : 1 - fz);
  }
  return sum / 255 * reach;
}
const wallWithBox = (extra = []) => {
  const zone = new THREE.Group();
  zone.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshStandardMaterial()));
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshStandardMaterial());
  box.position.set(0.4, 0, 0.15);
  zone.add(box, ...extra);
  return zone;
};

test('the shade reads open a little off a flat wall and near where a box stands against it', () => {
  const baked = bake(wallWithBox(), { cell: 0.06 });
  const open = shadeAt(baked, [-0.5, 0.1, 0.06]);
  assert.ok(Math.abs(open - 0.06) < 0.012, `6 cm off the open wall the nearest surface reads ${open.toFixed(3)} m`);
  const crease = shadeAt(baked, [0.22, 0, 0.06]);
  assert.ok(crease < 0.045, `6 cm off the wall, 3 cm from the box's side, the nearest surface reads ${crease.toFixed(3)} m`);
});

test('the shade reads a plate laid on a wall as open as the wall, not crowded by the wall behind it', () => {
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.01), new THREE.MeshStandardMaterial());
  plate.position.set(-0.5, 0.1, 0.005);
  const baked = bake(wallWithBox([plate]), { cell: 0.06 });
  const off = shadeAt(baked, [-0.5, 0.1, 0.07]);
  assert.ok(Math.abs(off - 0.06) < 0.012, `6 cm off the plate the nearest surface reads ${off.toFixed(3)} m`);
});

test('the shade bakes only about what it is for, and reads the same there', () => {
  const zone = wallWithBox();
  const whole = bake(zone, { cell: 0.06 });
  const around = new THREE.Box3(new THREE.Vector3(0.1, -0.2, 0), new THREE.Vector3(0.6, 0.2, 0.3));
  const part = bake(zone, { cell: 0.06, around });
  const cells = ({ size }) => size[0] * size[1] * size[2];
  assert.ok(cells(part) < cells(whole) / 3, `${cells(part)} cells about the box against ${cells(whole)} for the whole wall`);
  const point = [0.22, 0, 0.06];
  assert.ok(Math.abs(shadeAt(part, point) - shadeAt(whole, point)) < 0.005, 'the crease by the box reads the same in both');
});
