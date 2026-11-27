// The Razor Crest's own tests: its ramp lands on the deck and tucks under the overhang, the way up
// it to the sill has no step too tall to climb, the doorway sits on the sill, its floors join, the
// ramp, its rams and its steam follow the doors, the ramp control's lamp tells the ramp's state,
// the alcove's walls stand clear of its floor, and the pilot's eye is at a seated height.
//
//   node --test world/ships/razorcrest/razorcrest.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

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
const { missedJoins } = await import('../testkit.mjs');
const { default: razorcrest } = await import('../razorcrest.js');
const { DECK, STERN, RAMP, RAMS, TAIL, THRESHOLD, PORCH, ALCOVE, CORRIDOR, COCKPIT, PILOT, LADDER, rampY, halfAt, alcoveWall } = await import('./plan.js');
const ramp = await import('./ramp.js');

const plan = razorcrest.interior.plan;
const CLIMB = 0.45;
const materials = () => ({ hull: new THREE.MeshStandardMaterial(), plate: new THREE.MeshStandardMaterial(), dark: new THREE.MeshStandardMaterial(), accent: new THREE.MeshStandardMaterial(), glass: new THREE.MeshStandardMaterial() });

test("the Razor Crest's lowered ramp rests its lip on the deck, and shut its top tucks under the stern's overhang", () => {
  assert.ok(Math.abs(rampY(RAMP.foot) - RAMP.thick) < 1e-9, `lip ${rampY(RAMP.foot)} m over the deck`);
  assert.equal(rampY(STERN.z), DECK);
  assert.equal(rampY(RAMP.crank), DECK);
  const [top, at] = RAMP.top;
  assert.ok(Math.abs(top - TAIL.under) < 0.05, `shut top at ${top}, overhang's underside at ${TAIL.under}`);
  assert.ok(at > TAIL.z && at < STERN.z, `shut top at z ${at}, between the overhang's end and the sill`);
});

test("the Razor Crest's way from the stand point up the lowered ramp to the sill has no step taller than a climb", () => {
  const [, , from] = PORCH.stand;
  assert.ok(from < RAMP.foot - 0.3, 'the stand point is out on the deck past the ramp');
  let last = PORCH.floor(0, from, 1);
  const steps = Math.round((STERN.z - from) / 0.05);
  for (let i = 0; i <= steps; i += 1) {
    const z = i === steps ? STERN.z : from + i * 0.05;
    for (const x of [-RAMP.half + 0.1, 0, RAMP.half - 0.1]) {
      const y = PORCH.floor(x, z, 1);
      assert.notEqual(y, null, `no floor at [${x}, ${z.toFixed(2)}]`);
      if (x === 0) {
        assert.ok(Math.abs(y - last) <= CLIMB, `step of ${(y - last).toFixed(2)} m at z ${z.toFixed(2)}`);
        last = y;
      }
    }
  }
  assert.ok(Math.abs(PORCH.floor(0, STERN.z, 1) - THRESHOLD.ship[1]) < 1e-9, 'the ramp tops out level with the sill');
});

test('the Razor Crest ramp has no floor while it moves, and shut leaves no deck under where its tread comes down high', () => {
  for (const z of [RAMP.foot + 0.2, RAMP.crank - 0.2, STERN.z - 0.1]) assert.equal(PORCH.floor(0, z, 0.5), null, `z ${z}`);
  assert.equal(PORCH.floor(0, STERN.z - 0.4, 0), null);
  assert.equal(PORCH.floor(0, RAMP.foot + 0.1, 0), 0);
});

test("the Razor Crest's doorway sits on the stern sill, as wide as the opening and as high as its lintel", () => {
  assert.deepEqual(THRESHOLD.ship, [0, DECK, STERN.z]);
  assert.deepEqual(THRESHOLD.room, [0, 0, STERN.z]);
  assert.equal(THRESHOLD.half, STERN.half);
  assert.ok(Math.abs(THRESHOLD.high - (STERN.lintel - DECK)) < 1e-9);
  assert.equal(THRESHOLD.out, Math.PI);
});

test("the Razor Crest's ramp sill joins the hold, and the hold its alcove at the berth's nook", () => {
  const joins = [
    ['ramp apron into the hold', plan, 0, [0.3, -10.45], [0.34, -10.15]],
    ['ramp sill across', plan, 0, [-0.6, STERN.z + 0.1], [0.6, STERN.z + 0.1]],
    ['bunk sill', plan, 0, [-1.6, 3.8], [-1.55, 4.5]],
  ];
  assert.deepEqual(missedJoins(joins), []);
});

test('the Razor Crest ramp follows its rams and vents briefly after it touches down', () => {
  const g = new THREE.Group();
  const parts = razorcrest.build(g, materials());
  const { stern } = parts;
  assert.ok(stern?.ramp && stern.rams.length === 2 && stern.steam.length > 0);
  const lugAt = (ram) => ram.rod.position.clone().multiplyScalar(2).sub(ram.top);
  razorcrest.interior.doors(0, parts);
  assert.equal(stern.ramp.rotation.x, RAMP.shut);
  assert.ok(stern.steam.every((puff) => puff.material.opacity === 0));
  const shut = stern.rams.map(lugAt);
  razorcrest.interior.doors(0.5, parts);
  assert.ok(stern.steam.every((puff) => puff.material.opacity > 0));
  razorcrest.interior.doors(1, parts);
  assert.equal(stern.ramp.rotation.x, RAMP.down);
  assert.ok(stern.steam.every((puff) => puff.material.opacity > 0.04));
  razorcrest.idle(10, parts, {}, null, { ajar: 1, phase: 'docked' });
  razorcrest.idle(14, parts, {}, null, { ajar: 1, phase: 'docked' });
  assert.ok(stern.steam.every((puff) => puff.material.opacity < 1e-9));
  const down = stern.rams.map(lugAt);
  for (let i = 0; i < 2; i += 1) {
    assert.ok(down[i].y < shut[i].y - 0.5, 'the lug comes down as the ramp lowers');
    assert.ok(Math.abs(Math.abs(down[i].x) - RAMS.across) < 1e-6, 'each ram stays in its own plane');
  }
});

test("the Razor Crest ramp control's lamp is red in orbit, green with the ramp down and blinks while it moves", () => {
  const own = ramp.build({ zones: { hold: new THREE.Group() } });
  const colour = () => `#${own.lamp.color.getHexString()}`;
  ramp.idle(0, own, { ajar: 1 });
  const green = colour();
  ramp.idle(0, own, { ajar: 0, outside: 'orbit' });
  const red = colour();
  ramp.idle(0, own, { ajar: 0 });
  const amber = colour();
  assert.equal(new Set([green, red, amber]).size, 3);
  assert.equal(own.shut.visible, true);
  const blink = new Set([0, 0.25, 0.5, 0.75].map((t) => (ramp.idle(t, own, { ajar: 0.5 }), colour())));
  assert.equal(blink.size, 2);
  assert.equal(own.shut.visible, false);
});

test("the Razor Crest alcove's walls stand clear of its floor's edge and, but for the berth's nook, inside the hull", () => {
  for (let z = ALCOVE.aft; z <= ALCOVE.fore; z += 0.1) {
    for (const side of [-1, 1]) {
      const nook = side < 0 && z >= ALCOVE.nookFrom - 0.1 && z <= ALCOVE.nookTo + 0.1;
      const edge = nook ? -ALCOVE.nook : ALCOVE.floor;
      for (const y of [0, 1, ALCOVE.roof]) {
        const wall = alcoveWall(z, y, side);
        assert.ok(wall >= edge + 0.12 - 1e-9, `wall at ${wall} by a floor edge at ${edge}, z ${z.toFixed(1)}`);
        if (!nook) assert.ok(wall <= Math.max(halfAt(z, y + DECK) - 0.06, edge + 0.12) + 1e-9);
      }
    }
  }
});

test("the Razor Crest pilot's eye is at a seated height over the cockpit floor, looking ahead, and the ladder spans hold to cockpit", () => {
  const over = PILOT.eye[1] - COCKPIT.floor;
  assert.ok(over >= 0.8 && over <= 1.6, `${over} m over the floor`);
  assert.ok(PILOT.look[2] > PILOT.eye[2] + 5);
  assert.ok(PILOT.eye[2] > COCKPIT.back && PILOT.eye[2] < COCKPIT.front);
  assert.equal(LADDER.foot[1], 0);
  assert.equal(LADDER.head[1], COCKPIT.floor);
  assert.ok(LADDER.foot[2] > CORRIDOR.aft && LADDER.foot[2] < CORRIDOR.fore, 'the ladder stands in the corridor');
  assert.ok(LADDER.head[2] > COCKPIT.back && LADDER.head[2] < COCKPIT.front, 'and lets the owner off in the cockpit');
});

///////////////
// The probe
///////////////

// The rooms as drawn, probed the way the judges walk them. Every triangle the room draws, in the
// room, bucketed by 0.25 m cells of x and z, and of the hull only the lowered ramp, which the feet
// cross past the sill; the doors open, everything else at rest.
const { floorsAt, standAt, walkStep } = await import('../../floorplan.js');
const NEAR = 0.1;                                   // the walking camera's near plane (world/main.js)
const CELL = 0.25;                                  // the probe's buckets of triangles
const GRID = 0.1;                                   // the probe's spacing over every floor
function drawn() {
  const m = materials();
  const scene = new THREE.Scene();
  const inner = razorcrest.interior.build(scene, m);
  const parts = razorcrest.build(new THREE.Group(), m);
  razorcrest.interior.doors(1, parts);
  ramp.idle(0, inner.ramp, { ajar: 1 });
  const hatch = inner.bunk;
  hatch.want = true;
  for (let step = 0; step <= 30; step += 1) razorcrest.idle(step * 0.1, parts, {}, inner, { ajar: 1 });
  hatch.door.window.visible = false;                // the open doorway's view into the hangar is a render surface
  const tread = new THREE.Group();
  tread.position.set(...THRESHOLD.room.map((v, i) => v - THRESHOLD.ship[i]));
  const lowered = parts.stern.ramp;
  const kept = lowered.parent;
  lowered.removeFromParent();
  tread.add(lowered);
  scene.add(tread);
  scene.updateMatrixWorld(true);
  const shown = (o) => { for (let at = o; at; at = at.parent) if (!at.visible) return false; return true; };
  const cells = new Map();
  scene.traverse((o) => {
    if (!o.isMesh || !shown(o) || o.material.visible === false) return;
    const { position } = o.geometry.attributes;
    const index = o.geometry.index;
    const n = index ? index.count : position.count;
    for (let i = 0; i < n; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(o.matrixWorld));
      const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
      if (normal.lengthSq() < 1e-14) continue;
      const t = { a, b, c, n: normal.normalize(), side: o.material.side, name: o.name || o.parent?.name || o.type };
      const [x0, x1] = [Math.min(a.x, b.x, c.x), Math.max(a.x, b.x, c.x)].map((v) => Math.floor(v / CELL));
      const [z0, z1] = [Math.min(a.z, b.z, c.z), Math.max(a.z, b.z, c.z)].map((v) => Math.floor(v / CELL));
      for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) {
        const key = `${x},${z}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(t);
      }
    }
  });
  tread.remove(lowered);
  kept.add(lowered);
  return (x, z, r) => {
    const found = new Set();
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i += 1) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j += 1) for (const t of cells.get(`${i},${j}`) ?? []) found.add(t);
    return found;
  };
}

// The height where a line straight down at (x, z) meets a triangle drawn facing it, or null.
function under(t, x, z) {
  if (Math.abs(t.n.y) < 1e-6 || (t.side === THREE.FrontSide && t.n.y < 0) || (t.side === THREE.BackSide && t.n.y > 0)) return null;
  const { a, b, c } = t;
  const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
  const l1 = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d;
  const l2 = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d;
  const l3 = 1 - l1 - l2;
  return Math.min(l1, l2, l3) < -1e-6 ? null : l1 * a.y + l2 * b.y + l3 * c.y;
}

// Whether the segment p to q passes through a triangle from the side it is drawn on.
function through(t, p, q) {
  const dir = new THREE.Vector3().subVectors(q, p);
  const long = dir.length();
  const ray = new THREE.Ray(p, dir.divideScalar(long));
  const hit = new THREE.Vector3();
  const got = t.side === THREE.BackSide ? ray.intersectTriangle(t.c, t.b, t.a, true, hit) : ray.intersectTriangle(t.a, t.b, t.c, t.side === THREE.FrontSide, hit);
  return !!got && hit.distanceTo(p) <= long;
}

// Beyond either sill the cabin steps onto ship coordinates and the exterior tread.
const inRoom = (x, z, y) => {
  if (z < THRESHOLD.room[2] - 1e-9 || x > plan.sideEntry.room[0] + 1e-9) return null;
  return standAt(plan, x, z, y, true);
};

// Every point of a 10 cm grid the feet can get to: on a floor of the plan, the doorway's sill and
// the ladder's well's rims included, clear of the blocks, and reached a stride at a time from a
// spawn or the doorway. The pockets no walk reaches (the gap round a seated eye) are left out.
function walkable() {
  const xs = [], zs = [];
  for (const area of plan.areas) for (const shape of area.shapes) {
    const r = shape.kind === 'poly' ? 0 : shape.kind === 'path' ? shape.half : shape.r ?? shape.r1 ?? Math.hypot(...shape.half);
    for (const [x, z] of shape.points ?? [shape.at]) {
      xs.push(x - r, x + r);
      zs.push(z - r, z + r);
    }
  }
  const points = new Map();
  const key = (x, z, y) => `${Math.round(x / GRID)},${Math.round(z / GRID)},${y.toFixed(3)}`;
  for (let i = Math.ceil(Math.min(...xs) / GRID); i <= Math.floor(Math.max(...xs) / GRID); i += 1) {
    for (let j = Math.ceil(Math.min(...zs) / GRID); j <= Math.floor(Math.max(...zs) / GRID); j += 1) {
      const [x, z] = [+(i * GRID).toFixed(2), +(j * GRID).toFixed(2)];
      for (const y of new Set(floorsAt(plan, x, z, true).map((floor) => floor.y))) {
        const stood = inRoom(x, z, y);
        if (stood && Math.abs(stood.y - y) < 1e-9) points.set(key(x, z, y), { area: stood.area, x, z, y });
      }
    }
  }
  const snap = (v) => +(Math.round(v / GRID) * GRID).toFixed(2);
  const seeds = [...plan.areas.map((area) => area.spawn.at), THRESHOLD.room].map(([x, y, z]) => {
    const stood = inRoom(snap(x), snap(z), y);
    return stood && points.get(key(snap(x), snap(z), stood.y));
  }).filter(Boolean);
  const reached = new Set(seeds);
  const queue = [...seeds];
  while (queue.length) {
    const p = queue.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const [x, z] = [snap(p.x + dx * GRID), snap(p.z + dz * GRID)];
      const next = walkStep({ x: p.x, y: p.y, z: p.z }, x - p.x, z - p.z, (px, pz) => inRoom(px, pz, p.y), plan);
      const q = next && Math.hypot(next.x - x, next.z - z) < 1e-6 ? points.get(key(x, z, next.y)) : null;
      if (q && !reached.has(q)) {
        reached.add(q);
        queue.push(q);
      }
    }
  }
  return [...reached];
}

test("wherever the Razor Crest's feet may go there is a drawn floor at the plan's height, the eye clears every face by the near plane and 5 cm, and no walk passes through a face", () => {
  const near = drawn();
  const points = walkable();
  for (const id of ['ramp', 'hold', 'alcove', 'corridor', 'cockpit']) assert.ok(points.some((p) => p.area === id), `no point probed in ${id}`);
  assert.ok(points.length > 3000, `only ${points.length} points probed`);
  const where = (p) => `${p.area} [${p.x.toFixed(2)}, ${p.z.toFixed(2)}]`;
  // A line straight down from 0.5 m over the plan's height strikes a drawn floor within 5 cm of it.
  const floors = [];
  for (const p of points) {
    let top = -Infinity;
    let face = null;
    for (const t of near(p.x, p.z, 0.01)) {
      const y = under(t, p.x, p.z);
      if (y !== null && y <= p.y + 0.5 && y > top) [top, face] = [y, t.name];
    }
    if (Math.abs(top - p.y) > 0.05) floors.push(`${where(p)} floor at ${top.toFixed(2)} (${face})`);
  }
  // The eye, over the feet, is at least the near plane and 5 cm from every face.
  const clear = NEAR + 0.05;
  const eyes = [];
  const eyeAt = (p) => {
    const eye = new THREE.Vector3(p.x, p.y + plan.eye, p.z);
    const closest = new THREE.Vector3();
    for (const t of near(p.x, p.z, clear + 0.01)) {
      new THREE.Triangle(t.a, t.b, t.c).closestPointToPoint(eye, closest);
      if (closest.distanceTo(eye) < clear) return eyes.push(`${where(p)} ${closest.distanceTo(eye).toFixed(3)} m from ${t.name}`);
    }
    return null;
  };
  for (const p of points) eyeAt(p);
  // Walks toward the walls, jambs and doorways from every half metre, eight ways, until they stop:
  // the feet, the knees and the eye never pass through a face, and the eye where they stop is clear.
  const crossed = [];
  for (const s of points.filter((p) => Number.isInteger(Math.round(p.x * 100) / 50) && Number.isInteger(Math.round(p.z * 100) / 50))) {
    for (let k = 0; k < 8; k += 1) {
      const [dx, dz] = [Math.sin((k * Math.PI) / 4) * 0.05, Math.cos((k * Math.PI) / 4) * 0.05];
      let feet = { x: s.x, y: s.y, z: s.z };
      for (let i = 0; i < 300; i += 1) {
        const next = walkStep(feet, dx, dz, (x, z) => inRoom(x, z, feet.y), plan);
        if (!next || Math.hypot(next.x - feet.x, next.z - feet.z) < 1e-4) break;
        for (const h of [0.3, 1.0, 1.6]) {
          const [p, q] = [new THREE.Vector3(feet.x, feet.y + h, feet.z), new THREE.Vector3(next.x, next.y + h, next.z)];
          const face = [...near((feet.x + next.x) / 2, (feet.z + next.z) / 2, 0.1)].find((t) => through(t, p, q));
          if (face) crossed.push(`from ${where(s)} at [${next.x.toFixed(2)}, ${next.z.toFixed(2)}] ${h} m up through ${face.name}`);
        }
        feet = { ...feet, ...next };
      }
      eyeAt({ ...feet, area: inRoom(feet.x, feet.z, feet.y)?.area });
    }
  }
  assert.deepEqual(floors.slice(0, 12), [], `${floors.length} points with no floor drawn under them`);
  assert.deepEqual(eyes.slice(0, 12), [], `${eyes.length} places the eye is too near a face`);
  assert.deepEqual(crossed.slice(0, 12), [], `${crossed.length} strides through a face`);
});

test('the port route has a continuous deck-to-alcove sill and closes its walking floor with the hatch', () => {
  const side = plan.sideEntry;
  assert.ok(side, 'the cabin has a second threshold');
  const [x, y, z] = side.ship;
  const [rx, ry, rz] = side.room;
  assert.deepEqual([rx, ry + DECK, rz], [x, y, z]);
  const level = (hatch) => side.level({ bunk: { hatch } });
  assert.equal(level(0.5) < 0.97, true);
  assert.equal(level(1), 1);
  assert.equal(side.floor(x, z, 1), y);
  assert.equal(side.floor(x, z, 0.5), null);
  assert.equal(side.floor(x + 4, z, 1), undefined);
  assert.ok(standAt(plan, rx - 0.04, rz, ry, true));
  assert.ok(standAt(plan, rx + 0.04, rz, ry, true));
});

test('a request to close the port hatch waits for feet to clear its ramp and sill', async () => {
  const bunk = await import('./bunk.js');
  const side = plan.sideEntry;
  const own = bunk.build({ zones: { hold: new THREE.Group() } });
  const [x, , z] = side.ship;
  const drive = { where: 'porch', outside: 'hangar', feet: { x: x + 1.0, z, y: side.floor(x + 1.0, z, 1) } };
  own.want = true;
  for (let frame = 0; frame <= 30; frame += 1) bunk.idle(frame * 0.1, own, drive);
  assert.equal(own.hatch, 1);
  own.want = false;
  for (let frame = 31; frame <= 45; frame += 1) bunk.idle(frame * 0.1, own, drive);
  assert.equal(own.hatch, 1);
  assert.equal(side.floor(x + 1.0, z, own.hatch), drive.feet.y);
  drive.where = 'room';
  drive.feet = { x: x - 0.2, z, y: 0 };
  bunk.idle(4.6, own, drive);
  assert.equal(own.hatch, 1);
  drive.feet.x = x - 0.8;
  for (let frame = 47; frame <= 75; frame += 1) bunk.idle(frame * 0.1, own, drive);
  assert.equal(own.hatch, 0);
});

test('the stern stands a person above the berth and rises from the nose', async () => {
  const { bodyAt } = await import('./plan.js');
  assert.ok(DECK >= 2 && DECK <= 2.2);
  assert.ok(bodyAt(9.2).keel[1] >= 1.0 && bodyAt(9.2).keel[1] <= 1.2);
  assert.ok(bodyAt(STERN.z).keel[1] - bodyAt(9.2).keel[1] > 0.85);
});

test('the five landing legs turn about their roots and return to the same pads', async () => {
  const { buildShip, setGear } = await import('../index.js');
  const craft = buildShip('razorcrest');
  const { legs } = craft.userData.parts;
  const down = legs.map((leg) => leg.quaternion.clone());
  const low = (leg) => new THREE.Box3().setFromObject(leg, true).min.y;
  const parked = legs.map(low);
  for (let step = 1; step < 20; step += 1) {
    const travel = step / 20;
    setGear(craft, travel);
    for (const [i, leg] of legs.entries()) {
      assert.ok(low(leg) >= parked[i] - 0.001, `leg ${i} sweeps through the deck at ${travel}`);
    }
  }
  setGear(craft, 0.5);
  assert.ok(legs.every((leg, i) => leg.visible && leg.quaternion.angleTo(down[i]) > 0.25));
  setGear(craft, 1);
  assert.ok(legs.every((leg) => !leg.visible));
  setGear(craft, 0);
  assert.ok(legs.every((leg, i) => leg.visible && leg.quaternion.angleTo(down[i]) < 1e-6));
  assert.deepEqual(legs.map(low), parked);
  craft.userData.parts.setFit('ice');
  assert.ok(legs.every((leg) => leg.userData.ski.visible));
  craft.userData.parts.setFit('repaired');
  assert.ok(legs.every((leg) => !leg.userData.ski.visible));
});

test('the nozzles ignite before the landing gear moves and sustain a separate full burn', async () => {
  const { buildShip, setGear } = await import('../index.js');
  const craft = buildShip('razorcrest');
  const { parts, spec } = craft.userData;
  const { core, ring, rim } = parts.exhaust;
  const burn = spec.interior.flight.burn;
  assert.equal(core.opacity, 0);
  burn(parts, 0.5, 0);
  const ignition = core.opacity;
  const amber = ring.color.r;
  assert.ok(ignition > 0.2 && ignition < 0.5);
  assert.equal(rim.opacity, 0);
  setGear(craft, 1);
  burn(parts, 0.5, 0);
  assert.equal(core.opacity, ignition);
  burn(parts, 1, 1);
  assert.equal(core.opacity, 1);
  assert.ok(ring.color.r > amber && rim.opacity > 0.9);
});

test('the ice runners replace all five flat pads and meet the berth along the middle of each ski', async () => {
  const { buildShip } = await import('../index.js');
  const craft = buildShip('razorcrest');
  const { parts } = craft.userData;
  const canopy = craft.getObjectByName('razorcrest-hull-glass');
  const clear = canopy.material;
  parts.setFit('ice');
  assert.notEqual(canopy.material.map, clear.map, 'the ice fit uses a distinct frost texture');
  assert.ok(canopy.material.opacity > clear.opacity && canopy.material.roughness > clear.roughness);
  for (const leg of parts.legs) {
    const { ski, footPad } = leg.userData;
    assert.ok(footPad && !footPad.visible, 'the ski replaces the standard deck pad');
    ski.updateWorldMatrix(true, false);
    const bounds = new THREE.Box3().setFromObject(ski, true);
    assert.ok(Math.abs(bounds.min.y) < 0.001, 'the ski lies on the deck');
    assert.ok(bounds.max.z - bounds.min.z > 2.5, 'the raised ends extend past the foot');
  }
  parts.setFit('repaired');
  assert.equal(canopy.material, clear);
  assert.ok(parts.legs.every(({ userData }) => userData.footPad.visible && !userData.ski.visible));
});

test('the main hull and the closed port leaf use the same finish in each fit', async () => {
  const { buildShip } = await import('../index.js');
  const craft = buildShip('razorcrest');
  const skin = craft.getObjectByName('razorcrest-hull-skin');
  const hatch = craft.getObjectByName('razorcrest-side-hatch-skin');
  const standard = skin.material;
  assert.equal(hatch.material, standard);
  craft.userData.parts.setFit('repaired');
  assert.notEqual(skin.material, standard);
  assert.equal(hatch.material, skin.material);
  craft.userData.parts.setFit('standard');
  assert.equal(hatch.material, standard);
});

test('the lowered port ramp ends at deck height without sinking its toe through the deck', async () => {
  const { buildShip } = await import('../index.js');
  const { sideHatch } = await import('./hull.js');
  const { parts } = buildShip('razorcrest').userData;
  sideHatch(parts, 1);
  const leaf = parts.hatch.userData.leaf;
  leaf.updateWorldMatrix(true, true);
  const bounds = new THREE.Box3().setFromObject(leaf, true);
  assert.ok(Math.abs(bounds.min.y) < 0.01, `port ramp toe ends at ${bounds.min.y.toFixed(3)} m`);
});

test('the flight prompts describe the current maneuver while the Crest is in transit', () => {
  const control = (id) => razorcrest.interior.controls.find((item) => item.id === id);
  const throttle = control('cockpit-hyperdrive');
  const home = control('cockpit-home');
  assert.match(throttle.tip(null, { phase: 'docked' }), /take off/);
  assert.match(throttle.tip(null, { phase: 'jump' }), /hyperspace/i);
  assert.match(throttle.tip(null, { phase: 'land' }), /landing/i);
  assert.match(home.tip(null, { phase: 'jump' }), /hyperspace/i);
});
