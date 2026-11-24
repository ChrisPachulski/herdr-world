// The Trident's own tests: the hatch, its porch and ladder, the walk up from the deck into the
// airlock and through every floor, the ladder up to the dome, the view from the helm over the fork,
// the jets and engines through a flight, and the flight effect. Each part file's own tests follow,
// each under its own heading.
//
//   node --test world/ships/trident/trident.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { walkStep, standAt } from '../../floorplan.js';
import { missedJoins } from '../testkit.mjs';
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import trident from '../trident.js';
import { PORCH, THRESHOLD, LADDER, PORCH_DECK, HATCH, TIMING, DECK, CEILING, HELM, LAYOUT, CLIMBS, FORK, HOUSING, STATE, ladderY, rungAt, prongAt, frontAt } from './plan.js';
import { doors, ladderFoot } from './hatch.js';
import { burn } from './hull.js';
import { create, thrust, climb, planetAt, SECONDS } from './flight.js';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const hull = () => {
  const g = new THREE.Group();
  const parts = trident.build(g, kit(trident.accent, trident.paint));
  return { g, parts };
};
const plan = trident.interior.plan;

///////////////
// The ship
///////////////

test('the Trident is walked into through its crew hatch and flown through its windows', () => {
  const room = trident.interior;
  assert.equal(room.entry, 'walk');
  assert.equal(trident.boarding, undefined);
  assert.equal(trident.after, '');
  assert.equal(room.flight.view, 'windows');
  assert.deepEqual(plan.areas.map((area) => area.id), ['airlock', 'bay', 'galley', 'bunks', 'dome']);
  const acts = room.controls.map((control) => control.act);
  for (const act of ['sit', 'depart', 'home', 'sessions', 'reply', 'scanner', 'go', 'doors']) assert.ok(acts.includes(act), act);
  assert.ok(room.controls.some((control) => control.act === 'sit' && control.seat.helm));
  assert.equal(THRESHOLD.scale, 1, 'the rooms are at the hull’s own size');
});

test("the Trident's hatch is in the port slot, and its red lamp is on the port prong", () => {
  assert.ok(HATCH.x > 0, 'port is +x, the pilot’s left');
  const [middle, port] = FORK.prongs;
  const root = HATCH.x - HATCH.half;
  assert.ok(root > prongAt(middle, -2.3).half && HATCH.x + HATCH.half < port[0] - prongAt(port, -2.3).half, 'the hatch lies between the middle and port prongs');
  const { g } = hull();
  g.updateMatrixWorld(true);
  let red = null;
  g.traverse((child) => {
    if (child.isMesh && child.material.color?.getHexString() === 'ff4b3e') red = child.getWorldPosition(new THREE.Vector3());
  });
  assert.ok(red && red.x > 0, 'red on the port side');
});

///////////////
// The way in
///////////////

test("the Trident's porch and ladder are there to walk on only once the doors are open", () => {
  const x = HATCH.x;
  const z = LADDER.foot - 4.5 * LADDER.tread;
  assert.equal(PORCH.floor(x, z, 0), null, 'shut, the ladder is stowed and its ground is never deck');
  assert.equal(PORCH.floor(x, z, TIMING.walk - 0.01), null);
  assert.equal(PORCH.floor(x, z, 1), ladderY(z));
  assert.ok(ladderY(z) > 0.5 && ladderY(z) < DECK.main, 'a tread part way up');
  assert.equal(PORCH.floor(x, (PORCH_DECK.z[0] + PORCH_DECK.z[1]) / 2, 1), DECK.main);
  assert.equal(PORCH.floor(x, (PORCH_DECK.z[0] + PORCH_DECK.z[1]) / 2, 0), null);
  assert.equal(PORCH.floor(0, -6, 0), null, 'not under the after block');
  assert.equal(PORCH.floor(6, 9, 0), 0);
  assert.ok(LADDER.rise <= plan.climb, 'each riser is a step');
  assert.equal(LADDER.risers - 1, 9, 'nine rungs');
  for (let k = 1; k < LADDER.risers; k += 1) {
    const [rz, ry] = rungAt(k);
    assert.ok(ladderY(rz) >= ry && ladderY(rz) < ry + LADDER.rise, `rung ${k} is just under the slope the feet climb`);
  }
});

test("the Trident's hatch swings out against the port prong, the porch slides out and the ladder reaches the deck", () => {
  const { g, parts } = hull();
  const doorBox = () => {
    g.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(parts.door, true);
  };
  const shut = doorBox();
  assert.ok(!parts.porch.visible, 'the porch is in at rest');
  doors(1, parts);
  const open = doorBox();
  assert.ok(open.max.z > shut.max.z + 0.7, 'the leaf swings out');
  assert.ok(open.min.x > HATCH.x + HATCH.half - 0.1, 'and lies at the outboard side of the slot');
  assert.ok(parts.porch.visible);
  const foot = ladderFoot(parts);
  assert.ok(Math.abs(foot.y) < 0.03, `the ladder's feet on the deck (${foot.y.toFixed(3)})`);
  assert.ok(Math.abs(foot.z - LADDER.foot) < 0.15, `at the ladder's foot (${foot.z.toFixed(2)})`);
  doors(0, parts);
  assert.ok(!parts.porch.visible);
  const back = doorBox();
  assert.ok(back.max.z - shut.max.z < 1e-6, 'the leaf is home');
});

// The cabin's own rules on the porch, frame by frame, as the owner holds W from the moment boarding
// sets them down: the doors opening by themselves, and the feet stepped against the eased ajar.
test('boarding asks nothing: the hatch opens unasked, and W held from arriving walks aboard at any frame rate', () => {
  const [NEAR, PASS, SWING, PACE, OPEN_F] = [4.2, 0.6, 1.6, 5.5, /press F/i];                 // cabin.js: NEAR_PORCH, PASS, SWING, STROLL
  const [sx, , sz] = PORCH.stand;
  const [dx, , dz] = THRESHOLD.ship;
  assert.ok(Math.hypot(sx - dx, sz - dz) < NEAR, 'set down near enough that the hatch opens unasked');
  const yaw = Math.atan2(-(PORCH.look[0] - sx), -(PORCH.look[2] - sz));
  assert.ok(Math.cos(yaw - THRESHOLD.out) > 0.45, 'and facing it');
  assert.ok(PORCH.hint === undefined && !OPEN_F.test(PORCH.hint ?? ''), 'boarding puts up no hint: no toast, nothing asked or offered');
  const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
  const fenced = (x, z, y) => PORCH.blocks.some((block) => y <= (block.high ?? Infinity) && (block.r !== undefined ? Math.hypot(x - block.at[0], z - block.at[1]) <= block.r : Math.abs(x - block.at[0]) <= block.half[0] && Math.abs(z - block.at[1]) <= block.half[1]));
  for (const rate of [144, 60, 30, 24, 20]) {                                                   // main.js caps a frame at 1/20 s
    for (const offset of [-0.25, -0.1, 0, 0.1, 0.25]) {
      for (const late of [0, 0.4, 2.5]) {
        let feet = { x: sx + offset, y: 0, z: sz };
        let ajar = 0;
        let aboard = null;
        const standing = (x, z) => {
          const y = PORCH.floor(x, z, ease(ajar));
          return y === null || Math.abs(y - feet.y) > plan.climb + 1e-6 || fenced(x, z, y) ? null : { y };
        };
        for (let t = 0; t < late + 4 && aboard === null; t += 1 / rate) {
          if (t >= late) {
            const next = walkStep(feet, 0, -PACE / rate, standing, null);
            if (next && next.z < THRESHOLD.ship[2]) {
              assert.ok(standAt(plan, next.x, next.z, next.y, ajar > PASS), 'the airlock takes the feet at the sill');
              aboard = t;
            } else if (next) {
              feet = { x: next.x, y: next.y, z: next.z };
            }
            assert.ok(feet.z > LADDER.foot || ease(ajar) >= TIMING.walk, 'never under the ladder before it is down');
          }
          ajar = Math.min(1, ajar + 1 / rate / SWING);
        }
        assert.ok(aboard !== null, `not aboard at ${rate} fps, ${offset} m off the middle, walking from ${late} s (stopped at z ${feet.z.toFixed(2)}, y ${feet.y.toFixed(2)})`);
        assert.ok(aboard < late + 2.2, `aboard in a walk, not a wait (${aboard.toFixed(2)} s)`);
      }
    }
  }
});

test('boarding can set the owner straight down in the airlock, and getting out on open deck', () => {
  const [airlock] = plan.areas;
  const [x, y, z] = airlock.spawn.at;
  const [dx, , dz] = THRESHOLD.room;
  assert.equal(airlock.id, 'airlock', 'the first area is the one just inside');
  assert.ok(Math.hypot(x - dx, z - dz) <= 4 && z < dz - 0.7, 'a step inside the hatch');
  assert.ok(standAt(plan, x, z, y, false), 'on a floor that is there with the hatch shut');
  assert.ok(Math.abs(Math.sin(airlock.spawn.facing)) < 1e-9 && Math.cos(airlock.spawn.facing) > 0, 'facing in');
  const [ex, , ez] = PORCH.exit;
  assert.equal(PORCH.floor(ex, ez, 0), 0, 'out on the deck');
  assert.ok(Math.hypot(ex, ez) < PORCH.away);
  const { g } = hull();
  g.updateMatrixWorld(true);
  const solid = [];
  g.traverse((child) => { if (child.isMesh && child.visible && child.userData.aboard !== false) solid.push(child); });
  const eye = new THREE.Vector3(ex, 2.3, ez);                                                   // the eye on the deck
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const near = new THREE.Raycaster(eye, new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), 0, 1.5).intersectObjects(solid, false)[0];
    assert.ok(!near, `nothing of the ship is in the face on getting out (bearing ${i * 30})`);
  }
});

test('stepping ashore asks nothing: W held from the airlock walks out and down to the deck at any frame rate', () => {
  const PACE = 5.5;                                                                             // cabin.js: WALK and STROLL
  for (const rate of [144, 60, 30, 24, 20]) {
    for (const offset of [-0.2, 0, 0.2]) {
      for (const from of [0, 0.03, 0.07, 0.11]) {                                               // wherever in a stride the sill falls
        let feet = { x: HATCH.x + offset, y: DECK.main, z: -3.4 + from };
        let outside = false;
        const standing = (x, z) => {
          if (!outside) return standAt(plan, x, z, feet.y, true);
          const y = PORCH.floor(x, z, 1);
          const railed = PORCH.blocks.some((block) => block.kind === 'rect' && y <= (block.high ?? Infinity) && Math.abs(x - block.at[0]) <= block.half[0] && Math.abs(z - block.at[1]) <= block.half[1]);
          return y === null || railed || Math.abs(y - feet.y) > plan.climb + 1e-6 ? null : { y };
        };
        for (let t = 0; t < 4 && !(outside && feet.y === 0); t += 1 / rate) {
          const next = walkStep(feet, 0, PACE / rate, standing, outside ? null : plan);
          if (!next) continue;
          feet = { x: next.x, y: next.y, z: next.z };
          if (next.z > THRESHOLD.ship[2]) outside = true;
        }
        assert.ok(outside && feet.y === 0, `not ashore at ${rate} fps, ${offset} m off the middle, from ${from} (stopped at z ${feet.z.toFixed(2)}, y ${feet.y.toFixed(2)})`);
      }
    }
  }
});

test('walk from where boarding leaves the owner up the ladder, across the porch, into the airlock and back', () => {
  const fenced = (x, z, y) => PORCH.blocks.some((block) => y <= (block.high ?? Infinity) && (block.r !== undefined ? Math.hypot(x - block.at[0], z - block.at[1]) <= block.r : Math.abs(x - block.at[0]) <= block.half[0] && Math.abs(z - block.at[1]) <= block.half[1]));
  const go = (points) => {
    let feet = { x: points[0][0], y: points[0][1], z: points[0][2] };
    const standing = (x, z) => {
      const y = PORCH.floor(x, z, 1);
      if (y === null || Math.abs(y - feet.y) > plan.climb + 1e-6 || fenced(x, z, y)) return null;
      return { y };
    };
    for (const [x, y, z] of points.slice(1)) {
      for (let frame = 0; frame < 900; frame += 1) {
        const dx = x - feet.x;
        const dz = z - feet.z;
        const distance = Math.hypot(dx, dz);
        if (distance < 1e-6) break;
        const k = Math.min(1, 1.6 / 60 / distance);
        const next = walkStep(feet, dx * k, dz * k, standing, null);
        assert.ok(next, `stopped at (${feet.x.toFixed(2)}, ${feet.y.toFixed(2)}, ${feet.z.toFixed(2)}) on the way to (${x}, ${y}, ${z})`);
        feet = next;
      }
      assert.ok(Math.hypot(x - feet.x, y - feet.y, z - feet.z) < 1e-5, `reach (${x}, ${y}, ${z})`);
    }
  };
  const [sx, , sz] = PORCH.stand;
  const [dx, , dz] = THRESHOLD.ship;
  const up = [[sx, 0, sz], [HATCH.x, 0, LADDER.foot + 0.3], [dx, DECK.main, dz + 0.02]];
  go(up);
  go([...up].reverse());
  // Inside, the hatch's strip runs out past the sill while the hatch is open; shut, it is not there.
  const sill = standAt(plan, dx, dz - 0.05, DECK.main, true);
  const inner = standAt(plan, dx, dz - 0.6, DECK.main);
  assert.ok(sill && inner && sill.area === 'airlock' && inner.area === 'airlock');
  assert.equal(standAt(plan, dx, dz - 0.05, DECK.main, false), null);
});

test("a stride crosses each of the Trident's floor joins both ways", () => {
  const I = LAYOUT.inner;
  const D = LAYOUT.galleyDoor;
  const H = LAYOUT.aftHatch;
  const joins = [
    ['Trident airlock through the inner hatch into the bay', plan, DECK.main, [I.x, -4.45], [I.x, -4.95]],
    ['Trident galley into the bay', plan, DECK.main, [D.x, -4.45], [D.x, -4.95]],
    ['Trident bay through the aft hatch into the lobby', plan, DECK.main, [H.x, -8.8], [H.x, -9.3]],
  ];
  for (const b of LAYOUT.booths) joins.push([`Trident lobby into the ${b.name} booth`, plan, DECK.main, [b.s * 0.5, -9.6], [b.s * 1.1, -9.6]]);
  assert.deepEqual(missedJoins(joins), []);
});

test("a shut booth door leaves no floor in its doorway, and opening it brings the floor back", () => {
  const b = LAYOUT.booths[0];
  const at = [b.x[0], -9.6];
  assert.ok(standAt(plan, ...at, DECK.main));
  STATE.booths[0] = false;
  assert.equal(standAt(plan, ...at, DECK.main), null);
  STATE.booths[0] = true;
  assert.ok(standAt(plan, ...at, DECK.main));
});

///////////////
// The ladder up to the dome
///////////////

test("the climb to the dome and back takes the eye through the hatch, never through the slab", () => {
  const W = LAYOUT.well;
  const slab = [CEILING.main, DECK.dome];
  for (const [name, to] of Object.entries(CLIMBS)) {
    const [from, end] = [to.from, to.at];
    for (let i = 0; i <= 100; i += 1) {
      const k = i / 100;
      const y = from[1] + (end[1] - from[1]) * k + plan.eye;
      const z = from[2] + (end[2] - from[2]) * k;
      if (y < slab[0] - 0.15 || y > slab[1] + 0.15) continue;
      assert.ok(z < W.z[0] - 0.15 && z > W.z[1] + 0.15, `${name}: the eye at y ${y.toFixed(2)} is over the hatch (z ${z.toFixed(2)})`);
    }
    assert.ok(standAt(plan, end[0], end[2], end[1], true), `${name} ends on a floor`);
  }
});

///////////////
// The view from the helm
///////////////

test('from the helm the three prong tips and the yoke bar are in the forward windows, over the chart table', () => {
  const eye = HELM.eye;
  const targets = [...FORK.prongs.map(([x, , , , z1]) => [x, FORK.y, z1]), [0, FORK.y + FORK.yoke.h / 2, FORK.yoke.z]];
  for (const t of targets) {
    // Where the line of sight crosses the forward windows' face, and the table's far edge.
    const along = (z) => eye[1] + ((t[1] - eye[1]) * (z - eye[2])) / (t[2] - eye[2]);
    let y = HOUSING.head;
    for (let i = 0; i < 30; i += 1) y = along(frontAt(y));
    assert.ok(y > HOUSING.sill + 0.05 && y < HOUSING.head, `the line to ${t.map((v) => v.toFixed(1))} crosses the windows at y ${y.toFixed(2)}`);
    assert.ok(along(LAYOUT.table.z[0]) > LAYOUT.table.top + 0.05, `and clears the chart table (${along(LAYOUT.table.z[0]).toFixed(2)})`);
    assert.ok(t[1] < HELM.look[1], 'under the line ahead');
  }
});

///////////////
// The engines and the flight
///////////////

test('the Trident rises on its belly jets before its engines light, and is dark on its berth', () => {
  const { parts } = hull();
  const lit = (list) => list.some(({ fire }) => fire.visible);
  burn(parts, thrust({ phase: 'docked' }));
  assert.ok(!lit(parts.jets) && !lit(parts.flames), 'dark on the berth');
  burn(parts, thrust({ phase: 'lift', flight: 0.3 }));
  assert.ok(lit(parts.jets) && !lit(parts.flames), 'jets first');
  burn(parts, thrust({ phase: 'lift', flight: 0.9 }));
  assert.ok(lit(parts.flames), 'then the engines spool up');
  burn(parts, thrust({ phase: 'jump', flight: 1 }));
  assert.ok(lit(parts.flames) && !lit(parts.jets), 'burning in the run');
  burn(parts, thrust({ phase: 'orbit', flight: 1 }));
  assert.ok(!lit(parts.jets) && !lit(parts.flames), 'quiet in orbit');
  const g = new THREE.Group();
  for (const { fire } of [...parts.jets, ...parts.flames]) g.add(fire.clone());
  const box = new THREE.Box3().setFromObject(g);
  assert.ok(box.isEmpty() || (box.min.y >= 0 && box.min.z >= -12.5), 'unlit, nothing hangs below the deck or past the tail');
});

test("the Trident's plume grows with its thrust", () => {
  const { parts } = hull();
  burn(parts, { mains: 0.3 });
  const short = parts.flames[0].fire.scale.y;
  burn(parts, { mains: 1 });
  assert.ok(parts.flames[0].fire.scale.y > short * 2);
});

test("the Trident's run climbs nose up and levels, grows the planet, and plays both ways", () => {
  assert.ok(climb(0.3).pitch > 0.15, 'nose up in the climb');
  assert.ok(climb(1).pitch < 1e-6, 'level over the planet');
  assert.ok(climb(0.3).mains > climb(1).mains, 'the burn eases as it comes over the planet');
  assert.ok(planetAt(1).size > planetAt(0).size * 10);
  for (const outbound of [true, false]) {
    const effect = create({ outbound });
    assert.ok(effect.scene.isScene && effect.seconds === (outbound ? SECONDS.out : SECONDS.home));
    const eye = new THREE.PerspectiveCamera();
    for (const p of [0, 0.3, 0.6, 1]) effect.frame(p, eye, outbound);
    effect.dispose();
  }
});

///////////////
// hull.js
///////////////

// The hull's solid meshes as the world sees them, leaving out what is under `skip`.
const solids = (g, skip = []) => {
  g.updateMatrixWorld(true);
  const found = [];
  const visit = (object) => {
    if (!object.visible || skip.includes(object)) return;
    if (object.isMesh && !object.material.transparent) found.push(object);
    for (const child of object.children) visit(child);
  };
  visit(g);
  return found;
};
const triangles = (object) => {
  let count = 0;
  object.traverse((child) => {
    if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
};

test("the Trident's gear wells stand open on the berth, shut as it lifts and open again as it settles", async () => {
  const { idle } = await import('./hull.js');
  const { parts } = hull();
  const angles = () => parts.wells.map(({ hinge }) => Math.abs(hinge.rotation.z));
  assert.equal(parts.wells.length, 6, 'two doors to each of the three wells');
  idle(0, parts, { phase: 'docked', flight: 0 });
  assert.ok(angles().every((a) => a > 1.3), 'open on the berth');
  idle(1, parts, { phase: 'lift', flight: 0.2 });
  assert.ok(angles().every((a) => a > 0.05 && a < 1.3), 'closing as the gear folds');
  idle(2, parts, { phase: 'lift', flight: 0.5 });
  assert.ok(angles().every((a) => a < 1e-6), 'shut above 0.35');
  idle(3, parts, { phase: 'land', flight: 0 });
  assert.ok(angles().every((a) => a > 1.3), 'open again on the berth');
});

test("the Trident's burn shuts the wells, so the flight scene flies with them closed", () => {
  const { parts } = hull();
  burn(parts, { jets: 0, mains: 0.6 });
  assert.ok(parts.wells.every(({ hinge }) => Math.abs(hinge.rotation.z) < 1e-6));
});

test("the Trident's beacons flash and the glow in its bells follows the mains", async () => {
  const { idle } = await import('./hull.js');
  const { parts } = hull();
  const lit = [];
  for (let t = 0; t < 2.6; t += 0.05) {
    idle(t, parts, { phase: 'docked', flight: 0 });
    lit.push(parts.beacon.halos[0].material.opacity > 0.5);
  }
  assert.ok(lit.some(Boolean) && lit.some((on) => !on), 'on and off');
  assert.ok(lit.filter(Boolean).length < lit.length / 4, 'a short flash');
  assert.ok(parts.bells.every((bell) => !bell.visible), 'dark at rest');
  burn(parts, { jets: 0, mains: 0.3 });
  const low = parts.bells[0].material.opacity;
  burn(parts, { jets: 0, mains: 1 });
  assert.ok(parts.bells.every((bell) => bell.visible) && parts.bells[0].material.opacity > low, 'brighter as the mains rise');
  burn(parts, { jets: 0.5, mains: 0 });
  assert.ok(parts.bells.every((bell) => !bell.visible) && parts.throats.every((throat) => throat.visible), 'the jets glow on their own');
});

test("nothing of the Trident's hull faces up into the floor viewsight's line down to the deck", () => {
  const { g } = hull();
  const caster = new THREE.Raycaster(new THREE.Vector3(...LAYOUT.viewsight).add(new THREE.Vector3(0, -0.05, 0)), new THREE.Vector3(0, -1, 0));
  const hits = caster.intersectObjects(solids(g), false).filter((hit) => hit.point.y > 0.1);
  assert.deepEqual(hits.map((hit) => hit.point.y.toFixed(2)), []);
});

test("nothing of the Trident's hull faces into the dome's drum", async () => {
  const { DOME } = await import('./plan.js');
  const { g } = hull();
  const meshes = solids(g);
  const [cx, cz] = DOME.at;
  // Inside the drum: within the six sides, under the line from the foot's sides to the crown's.
  const apothem = (r) => r * Math.cos(Math.PI / DOME.sides);
  const across = (p) => Math.max(...Array.from({ length: DOME.sides }, (_, i) => (p.x - cx) * Math.sin((i * 2 * Math.PI) / DOME.sides) + (p.z - cz) * Math.cos((i * 2 * Math.PI) / DOME.sides)));
  const within = (p) => p.y > HOUSING.roof + 0.01 && p.y < DOME.top - 0.01 && across(p) < apothem(DOME.r) - ((p.y - DOME.base) / (DOME.top - DOME.base)) * (apothem(DOME.r) - apothem(DOME.crown)) - 0.02;
  const caster = new THREE.Raycaster();
  const inward = [];
  for (let k = 0; k < 48; k += 1) {
    const a = (k / 48) * Math.PI * 2;
    for (const rise of [-0.3, 0, 0.4, 1.2, 4]) {
      caster.set(new THREE.Vector3(cx, 6.5, cz), new THREE.Vector3(Math.sin(a), rise, Math.cos(a)).normalize());
      for (const hit of caster.intersectObjects(meshes, false)) if (within(hit.point)) inward.push(hit.point.toArray().map((v) => v.toFixed(2)).join(','));
    }
  }
  assert.deepEqual(inward.slice(0, 5), []);
});

test("the Trident's prong roots and collars keep clear of the slot over the porch and ladder", () => {
  const { g, parts } = hull();
  const meshes = solids(g, [parts.door, parts.porch, parts.ladder]);
  const caster = new THREE.Raycaster();
  const low = [];
  for (let x = 0.9; x <= 1.75; x += 0.05) {
    for (let z = -2.2; z <= -0.5; z += 0.05) {
      caster.set(new THREE.Vector3(x, 0.05, z), new THREE.Vector3(0, 1, 0));
      const hit = caster.intersectObjects(meshes, false)[0];
      if (hit && hit.point.y < 4.0) low.push(`${x.toFixed(2)},${z.toFixed(2)}@${hit.point.y.toFixed(2)}`);
    }
  }
  assert.deepEqual(low.slice(0, 5), []);
});

test("the Trident's hull keeps to its triangle budget: 10,000 for hull.js, 12,000 with the way in", async () => {
  const { outside } = await import('./hatch.js');
  const { g } = hull();
  const way = new THREE.Group();
  outside(way, kit(trident.accent, trident.paint));
  const all = triangles(g);
  assert.ok(all <= 12000, `the hull has ${all}`);
  assert.ok(all - triangles(way) <= 10000, `hull.js adds ${all - triangles(way)}`);
});

test("the Trident's tags and power hose go with the gear, and what stays on the berth is ground", () => {
  const { parts } = hull();
  assert.ok(parts.stands.every((stand) => stand.userData.ground), 'chocks, rings and the cart are ground equipment');
  const pulled = parts.legs.filter((part) => part.userData.gear && !parts.gear.includes(part));
  assert.equal(pulled.length, 5, 'three pitot tags, the turret tag and the hose riser');
  for (const part of parts.legs) assert.ok(part.userData.gear || part.userData.ground, 'flight.js hides every one of them');
});

///////////////
// hatch.js
///////////////

const { outside: hatchOutside, controls: hatchControls, idle: hatchIdle } = await import('./hatch.js');

// The airlock as the room builds it, with its own parts.
const airlock = () => {
  const scene = new THREE.Scene();
  const parts = trident.interior.build(scene, kit(trident.accent, trident.paint));
  scene.updateMatrixWorld(true);
  return { scene, zone: scene.getObjectByName('zone:airlock'), own: parts.hatch };
};
const drawnTriangles = (object) => {
  let count = 0;
  object.traverse((child) => {
    if (child.isMesh && child.material.visible !== false) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
};

test('the airlock keeps to its budget: 9,000 triangles and 1 light', () => {
  const { zone } = airlock();
  let lights = 0;
  zone.traverse((child) => {
    if (child.isLight) lights += 1;
  });
  const count = drawnTriangles(zone);
  assert.ok(count <= 9000, `the airlock draws ${count} triangles`);
  assert.equal(lights, 1, `the airlock has ${lights} lights`);
});

test('the way in on the hull keeps to 1,800 triangles: hatch, porch, ladder and lamps', () => {
  const way = new THREE.Group();
  hatchOutside(way, kit(trident.accent, trident.paint));
  const count = drawnTriangles(way);
  assert.ok(count <= 1800, `the way in draws ${count} triangles`);
});

test("the ladder's round rungs stand just under the slope, none above the feet where it is", () => {
  const m = kit(trident.accent, trident.paint);
  const way = new THREE.Group();
  const parts = hatchOutside(way, m);
  doors(1, parts);
  way.updateMatrixWorld(true);
  const points = [];
  parts.ladder.traverse((child) => {
    if (!child.isMesh || child.material !== m.plate) return;
    const at = child.geometry.attributes.position;
    for (let i = 0; i < at.count; i += 1) points.push(new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(child.matrixWorld));
  });
  assert.ok(points.length > 0, 'the rungs are drawn');
  for (let k = 1; k < LADDER.risers; k += 1) {
    const [z, y] = rungAt(k);
    const near = points.filter((p) => Math.abs(p.z - z) < 0.05 && Math.abs(p.y - (y - 0.017)) < 0.05);
    assert.ok(near.length >= 6, `rung ${k} is at its tread (${z.toFixed(2)}, ${y.toFixed(2)})`);
    const xs = near.map((p) => p.x);
    assert.ok(Math.min(...xs) <= LADDER.x[0] + 0.01 && Math.max(...xs) >= LADDER.x[1] - 0.01, `rung ${k} spans the rails`);
  }
  for (const p of points) assert.ok(p.y <= ladderY(p.z) + 0.01, `nothing of a rung stands above its tread at z ${p.z.toFixed(2)}`);
});

test("the room's side of the crew hatch swings and unlatches with the hull's", () => {
  const { parts } = hull();
  const { own } = airlock();
  doors(0, parts, own);
  assert.equal(own.door.rotation.y, 0);
  const shut = own.door.userData.turns.lever.rotation.z;
  doors(1, parts, own);
  assert.ok(Math.abs(own.door.rotation.y - HATCH.swing) < 1e-9, 'it lies open with the hull’s');
  assert.equal(own.door.rotation.y, parts.door.rotation.y);
  assert.notEqual(own.door.userData.turns.lever.rotation.z, shut, 'its lever turns');
  doors(0, parts, own);
  assert.equal(own.door.rotation.y, 0);
});

test("the cycle panel's lamps show the hatch: green shut, amber blinking as it moves, red open", () => {
  const { own } = airlock();
  const lit = () => own.lamps.map((chip) => chip.userData.lit);
  hatchIdle(0, own, { ajar: 0 });
  assert.deepEqual(lit(), [true, false, false]);
  const blinks = new Set();
  for (let t = 0; t < 1; t += 0.05) {
    hatchIdle(t, own, { ajar: TIMING.walk / 2 });
    blinks.add(lit()[1]);
    assert.equal(lit()[0], false);
  }
  assert.deepEqual([...blinks].sort(), [false, true], 'amber blinks');
  hatchIdle(0, own, { ajar: 1 });
  assert.deepEqual(lit(), [false, false, true]);
});

test("the airlock's controls name parts it builds, and both open or shut the doors", () => {
  const { zone } = airlock();
  for (const id of ['trident-hatch', 'trident-cycle']) {
    const control = hatchControls.find((c) => c.id === id);
    assert.ok(control, `the airlock keeps ${id}`);
    assert.equal(control.act, 'doors');
    assert.ok(zone.getObjectByName(control.part), `${id} names ${control.part}`);
  }
});

test('nothing of the airlock stands in the way from the crew hatch to the inner hatch, at any height a walker fills', () => {
  const { zone, own } = airlock();
  const I_HIGH = LAYOUT.inner.high;
  doors(1, null, own);
  zone.updateMatrixWorld(true);
  const solid = [];
  zone.traverse((child) => {
    if (child.isMesh && child.material.visible !== false && !child.userData.outside && child.userData.aboard !== false) solid.push(child);
  });
  const I = LAYOUT.inner;
  const ray = new THREE.Raycaster();
  // Up to 2 cm short of the inner hatch's head: a ray along the head itself grazes its frame.
  for (const up of [0.1, 0.3, 0.5, 0.7, 0.9, 1.1, 1.3, 1.5, 1.7, I_HIGH - 0.02]) {
    for (const s of [-0.2, 0, 0.2]) {
      const from = new THREE.Vector3(HATCH.x + s, DECK.main + up, LAYOUT.airlock.z[0] - 0.12);
      const to = new THREE.Vector3(I.x + s, DECK.main + up, I.z + 0.12);
      const along = to.clone().sub(from);
      ray.set(from, along.clone().normalize());
      ray.far = along.length();
      const hit = ray.intersectObjects(solid, false)[0];
      assert.ok(!hit, `blocked ${up.toFixed(1)} m up, ${s} m across${hit ? ` by ${hit.object.name || hit.object.material.name} at z ${hit.point.z.toFixed(2)}` : ''}`);
    }
  }
});

///////////////
// bay.js
///////////////

const { controls: bayControls, idle: bayIdle } = await import('./bay.js');
const { PORTS } = await import('./plan.js');

// The survey bay as the room builds it, and its own parts.
const surveyBay = () => {
  const scene = new THREE.Scene();
  const parts = trident.interior.build(scene, kit(trident.accent, trident.paint));
  const zone = scene.getObjectByName('zone:bay');
  zone.updateMatrixWorld(true);
  return { zone, own: parts.bay };
};
const bayTriangles = (mesh) => (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count) / 3;

test('the survey bay keeps to its budget: 26,000 triangles and 3 lights', () => {
  const { zone } = surveyBay();
  let [count, lights] = [0, 0];
  zone.traverse((child) => {
    if (child.isMesh && child.material.visible !== false) count += bayTriangles(child);
    if (child.isLight) lights += 1;
  });
  assert.ok(count <= 26000, `the bay draws ${count} triangles`);
  assert.ok(lights >= 1 && lights <= 3, `the bay has ${lights} lights`);
});

test("the bay's flank windows stand at their ports beside the stations, each flagged for the outside", () => {
  const { zone } = surveyBay();
  const panes = [];
  zone.traverse((child) => {
    if (child.userData.outside === 'window') panes.push(child);
  });
  assert.equal(panes.length, LAYOUT.stations.length);
  const port = PORTS.at.find(([z]) => z === LAYOUT.stations[0].z);
  for (const { s, z } of LAYOUT.stations) {
    const pane = panes.find((p) => Math.sign(p.getWorldPosition(new THREE.Vector3()).x) === s);
    assert.ok(pane, `a window on the ${s > 0 ? 'port' : 'starboard'} flank`);
    const at = pane.getWorldPosition(new THREE.Vector3());
    assert.ok(Math.abs(at.z - z) < 1e-6 && Math.abs(at.y - port[1]) < 1e-6, `the window stands at z ${at.z.toFixed(2)}, y ${at.y.toFixed(2)}`);
  }
});

test("the bay's screens of the belly camera are flagged for the outside and retaken 8 to 10 times a second", () => {
  const { zone, own } = surveyBay();
  const screens = [];
  zone.traverse((child) => {
    if (child.userData.outside === 'screen') screens.push(child);
  });
  assert.ok(screens.length >= 3, 'both stations and a rack show the belly camera');
  assert.deepEqual(screens.map((screen) => screen.name).sort(), own.screens.map((screen) => screen.name).sort());
  for (const screen of screens) assert.ok(zone.getObjectByName(`${screen.name}-held`), `${screen.name} has its held twin`);
  const takes = own.screens.map(() => 0);
  for (let frame = 0; frame < 120; frame += 1) {
    bayIdle(frame / 120, own);
    own.screens.forEach((screen, i) => {
      if (screen.visible) takes[i] += 1;
    });
  }
  for (const [i, n] of takes.entries()) assert.ok(n >= 8 && n <= 10, `${own.screens[i].name} is retaken ${n} times in a second`);
});

test("the bay's controls name parts it builds, and its ladder goes up to the dome", () => {
  const { zone } = surveyBay();
  for (const id of ['trident-ladder-up', 'trident-station-port', 'trident-station-starboard', 'trident-tube']) {
    const control = bayControls.find((c) => c.id === id);
    assert.ok(control, `the bay keeps ${id}`);
    assert.ok(zone.getObjectByName(control.part), `${id} names ${control.part}`);
  }
  assert.equal(bayControls.find((control) => control.id === 'trident-ladder-up').to, CLIMBS.up);
});

test('nothing of the bay closes the well over the ladder: straight up from the bay into the hatch is open', () => {
  const { zone } = surveyBay();
  const W = LAYOUT.well;
  const rungs = LAYOUT.ladder.rungs + 0.05;
  const ray = new THREE.Raycaster();
  ray.far = DECK.dome - 0.05 - 3.0;
  const solid = [];
  zone.traverse((child) => {
    if (child.isMesh && child.material.visible !== false && !child.userData.outside && child.userData.aboard !== false) solid.push(child);
  });
  for (let x = W.x[0] + 0.12; x <= W.x[1] - 0.12; x += 0.11) {
    for (let z = W.z[1] + 0.12; z <= W.z[0] - 0.12; z += 0.11) {
      if (Math.abs(z - rungs) < 0.08) continue;
      ray.set(new THREE.Vector3(x, 3.0, z), new THREE.Vector3(0, 1, 0));
      const hit = ray.intersectObjects(solid, false)[0];
      assert.ok(!hit, `the bay's ${hit?.object.name} closes the well over (${x.toFixed(2)}, ${z.toFixed(2)}) at y ${hit?.point.y.toFixed(2)}`);
    }
  }
});

test('the launch tube drops one sonde from the rack each time, and its cap shuts after', () => {
  const { own } = surveyBay();
  const tube = bayControls.find((control) => control.id === 'trident-tube');
  const stowed = () => own.stock.filter((sonde) => sonde.visible).length;
  const full = stowed();
  assert.ok(full > 0, 'sondes stand in the rack');
  tube.move(0.35, own, { count: 1 });
  assert.ok(own.tube.cap.rotation.x > 1, 'the cap swings open');
  assert.ok(own.tube.sonde.visible, 'a sonde is in the tube');
  tube.move(1, own, { count: 1 });
  assert.ok(Math.abs(own.tube.cap.rotation.x) < 1e-9, 'the cap shuts');
  assert.equal(own.tube.sonde.visible, false);
  assert.equal(stowed(), full - 1);
  tube.move(1, own, { count: 2 });
  assert.equal(stowed(), full - 2);
  assert.match(tube.tip(own), /\d+ in the rack/);
});

///////////////
// quarters.js
///////////////

const { controls: quartersControls, idle: quartersIdle } = await import('./quarters.js');

// The galley and the crew quarters as the room builds them, and their own parts.
const crewRooms = () => {
  const scene = new THREE.Scene();
  const parts = trident.interior.build(scene, kit(trident.accent, trident.paint));
  const galley = scene.getObjectByName('zone:galley');
  const bunks = scene.getObjectByName('zone:bunks');
  scene.updateMatrixWorld(true);
  return { scene, galley, bunks, own: parts.quarters };
};
const meshTriangles = (mesh) => (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count) / 3;
const tally = (zone) => {
  let [count, lamps] = [0, 0];
  zone.traverse((child) => {
    if (child.isMesh && child.material.visible !== false) count += meshTriangles(child);
    if (child.isPointLight) lamps += 1;
  });
  return { count, lamps };
};

test('the galley keeps to 6,000 triangles and one lamp, the crew quarters to 9,000 and two', () => {
  const { galley, bunks } = crewRooms();
  const [g, b] = [tally(galley), tally(bunks)];
  assert.ok(g.count <= 6000, `the galley draws ${g.count} triangles`);
  assert.equal(g.lamps, 1);
  assert.ok(b.count <= 9000, `the crew quarters draw ${b.count} triangles`);
  assert.equal(b.lamps, 2);
});

test("the galley's window and each booth's stand at their ports, flagged for the outside", () => {
  const { galley, bunks } = crewRooms();
  const panes = (zone) => {
    const found = [];
    zone.traverse((child) => {
      if (child.userData.outside === 'window') found.push(child.getWorldPosition(new THREE.Vector3()));
    });
    return found;
  };
  const kitchen = panes(galley);
  assert.equal(kitchen.length, 1);
  assert.ok(Math.abs(kitchen[0].z - -3.6) < 1e-6 && kitchen[0].x < LAYOUT.galley.x[0] + 0.05, `the galley's window stands at x ${kitchen[0].x.toFixed(2)}, z ${kitchen[0].z.toFixed(2)}`);
  const booths = panes(bunks);
  assert.equal(booths.length, LAYOUT.booths.length);
  for (const { s } of LAYOUT.booths) {
    const pane = booths.find((p) => Math.sign(p.x) === s);
    assert.ok(pane && Math.abs(pane.z - -9.9) < 1e-6 && Math.abs(pane.x) > 2.9, `a window in the ${s > 0 ? 'port' : 'starboard'} booth's outer wall`);
  }
});

test('every quarters control names a part the room builds, and the seats say where the eye goes', () => {
  const { scene } = crewRooms();
  const ids = ['trident-stool', 'trident-bunk-surveyor', 'trident-bunk-pilot', 'trident-booth-surveyor', 'trident-booth-pilot'];
  assert.deepEqual(quartersControls.map((control) => control.id).sort(), [...ids].sort());
  for (const control of quartersControls) assert.ok(scene.getObjectByName(control.part), control.part);
  for (const id of ids.slice(0, 3)) {
    const seat = quartersControls.find((control) => control.id === id);
    assert.equal(seat.act, 'sit');
    assert.ok(seat.seat.eye && seat.seat.look && seat.seat.stand, id);
  }
});

test('a booth door records its state only once it has finished moving, and folds its panels out of the doorway', () => {
  const { own } = crewRooms();
  const door = quartersControls.find((control) => control.id === 'trident-booth-pilot');
  const [i, b] = [1, LAYOUT.booths[1]];
  const kept = [...STATE.booths];
  try {
    STATE.booths[i] = true;
    door.move(0.5, own, { on: true });
    assert.equal(STATE.booths[i], true, 'half shut is not yet shut');
    door.move(1, own, { on: true });
    assert.equal(STATE.booths[i], false, 'shut once the move ends');
    const middle = (b.door[0] + b.door[1]) / 2;
    const across = own.booths[i].doors.panels.flat().map((panel) => Math.abs(panel.position.z - middle));
    assert.ok(Math.min(...across) < 0.3, 'shut, the panels stand across the doorway');
    door.move(1, own, { on: false });
    assert.equal(STATE.booths[i], true, 'open again');
    for (const panel of own.booths[i].doors.panels.flat()) {
      const z = panel.position.z;
      assert.ok(z < Math.min(...b.door) + 0.02 || z > Math.max(...b.door) - 0.02, `open, no panel stands in the doorway (one at z ${z.toFixed(2)})`);
    }
  } finally {
    STATE.booths.splice(0, STATE.booths.length, ...kept);
  }
});

test("the galley's water heater lamp is lit six seconds in every ten", () => {
  const { own } = crewRooms();
  quartersIdle(2, own);
  const on = own.heaterLamp.material;
  quartersIdle(8, own);
  assert.notEqual(own.heaterLamp.material, on);
  quartersIdle(12, own);
  assert.equal(own.heaterLamp.material, on);
});

///////////////
// dome.js
///////////////

const { readings, idle: domeIdle, controls: domeControls } = await import('./dome.js');

// The dome deck as the room builds it, its own parts, and every triangle of what is solid in it
// (not glass, not a faint pane, not a hit box) in room coordinates.
const domeDeck = () => {
  const scene = new THREE.Scene();
  const parts = trident.interior.build(scene, kit(trident.accent, trident.paint));
  const zone = scene.getObjectByName('zone:dome');
  zone.updateMatrixWorld(true);
  const solid = [];
  zone.traverse((child) => {
    if (!child.isMesh || child.material.visible === false || child.userData.outside) return;
    if (child.material.transparent && child.material.opacity < 0.6) return;
    const g = child.geometry;
    const at = (i) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, g.index ? g.index.getX(i) : i).applyMatrix4(child.matrixWorld);
    const count = g.index ? g.index.count : g.attributes.position.count;
    for (let i = 0; i < count; i += 3) solid.push({ name: child.name, tri: new THREE.Triangle(at(i), at(i + 1), at(i + 2)) });
  });
  return { zone, own: parts.dome, solid };
};
// Whether the segment from a to b passes through a triangle.
const pierces = (a, b, { a: p, b: q, c: r }) => {
  const d = b.clone().sub(a);
  const e1 = q.clone().sub(p);
  const e2 = r.clone().sub(p);
  const h = d.clone().cross(e2);
  const det = e1.dot(h);
  if (Math.abs(det) < 1e-12) return false;
  const s = a.clone().sub(p);
  const u = s.dot(h) / det;
  if (u < 0 || u > 1) return false;
  const k = s.clone().cross(e1);
  const v = d.dot(k) / det;
  if (v < 0 || u + v > 1) return false;
  const t = e2.dot(k) / det;
  return t > 0 && t < 1;
};

test('nothing solid of the dome deck comes within 0.18 m of the seated eye', () => {
  const { solid } = domeDeck();
  const eye = new THREE.Vector3(...HELM.eye);
  const spot = new THREE.Vector3();
  let nearest = { gap: Infinity, name: '' };
  for (const { name, tri } of solid) {
    const gap = tri.closestPointToPoint(eye, spot).distanceTo(eye);
    if (gap < nearest.gap) nearest = { gap, name };
  }
  assert.ok(nearest.gap >= 0.18, `${nearest.name} is ${nearest.gap.toFixed(3)} m from the eye`);
});

test('from the helm nothing of the dome deck stands between the eye and the prong tips or the yoke bar', () => {
  const { solid } = domeDeck();
  const eye = new THREE.Vector3(...HELM.eye);
  const targets = [...FORK.prongs.map(([x, , , , z1]) => [x, FORK.y, z1]), [0, FORK.y + FORK.yoke.h / 2, FORK.yoke.z]];
  for (const t of targets) {
    const hit = solid.find(({ tri }) => pierces(eye, new THREE.Vector3(...t), tri));
    assert.ok(!hit, `the line to ${t.map((v) => v.toFixed(1))} is blocked by ${hit?.name}`);
  }
});

test("the dome deck's windows are the forward panes, the dome's seven and the viewsight, each flagged for the outside", () => {
  const { zone } = domeDeck();
  const panes = [];
  zone.traverse((child) => {
    if (child.isMesh && child.userData.outside === 'window') panes.push(child.name);
  });
  assert.ok(panes.length >= 11, `${panes.length} windows`);
  assert.ok(panes.filter((name) => name === 'trident-forward-window').length >= 3, 'three forward panes or more');
  assert.equal(panes.filter((name) => name.startsWith('trident-dome-window-')).length, 6, "the drum's six side windows");
  assert.ok(panes.includes('trident-dome-top') && panes.includes('trident-viewsight'), 'the top window and the viewsight');
});

test("the scanner's waterfall faces the seated eye and stands upright to it", () => {
  const { zone } = domeDeck();
  const screen = zone.getObjectByName('trident-scanner-screen');
  const at = screen.getWorldPosition(new THREE.Vector3());
  const turn = screen.getWorldQuaternion(new THREE.Quaternion());
  const facing = new THREE.Vector3(0, 0, 1).applyQuaternion(turn);
  const across = new THREE.Vector3(1, 0, 0).applyQuaternion(turn);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(turn);
  assert.ok(facing.dot(new THREE.Vector3(...HELM.eye).sub(at).normalize()) > 0.9, 'turned to the eye');
  assert.ok(Math.abs(across.y) < 1e-6, 'its rows level');
  assert.ok(up.y > 0.9, 'its top up');
});

test('nothing solid stands over the chart table up to the sight line', () => {
  const { solid } = domeDeck();
  const over = new THREE.Box3(new THREE.Vector3(-0.7, LAYOUT.table.top + 1e-3, LAYOUT.table.z[1]), new THREE.Vector3(0.7, 5.5, LAYOUT.table.z[0]));
  const hit = solid.find(({ tri }) => over.intersectsTriangle(tri));
  assert.ok(!hit, `${hit?.name} stands over the table`);
});

test("the dome deck follows the drive: the chart's values change in flight, the sweep turns, the throttles go forward", () => {
  const { own } = domeDeck();
  const berth = readings({ phase: 'docked' }, 10);
  const run = readings({ phase: 'jump', flight: 0.6, sessions: [1, 2] }, 10);
  for (const key of ['phase', 'alt', 'speed', 'swath']) assert.notEqual(berth[key], run[key], key);
  assert.equal(run.sessions, 2);
  domeIdle(1, own, { phase: 'docked' });
  const sweep = own.sweep.rotation.z;
  const rest = own.levers.map((lever) => lever.rotation.x);
  domeIdle(2, own, { phase: 'docked' });
  assert.notEqual(own.sweep.rotation.z, sweep, 'the sweep turns while the ship stands');
  for (let t = 3; t < 40; t += 1) domeIdle(t, own, { phase: 'jump', flight: 0.5 });
  own.levers.forEach((lever, i) => assert.ok(lever.rotation.x > rest[i] + 0.5, `lever ${i + 1} goes forward with the mains`));
});

test("the dome deck's controls name parts it builds, and its ladder goes down to the bay", () => {
  const { zone } = domeDeck();
  for (const control of domeControls) assert.ok(zone.getObjectByName(control.part), `${control.id} names ${control.part}`);
  assert.equal(domeControls.find((control) => control.id === 'trident-ladder-down').to, CLIMBS.down);
});

///////////////
// Probed as a judge probes it
///////////////

const NEAR = 0.1;                                   // the camera's near plane (world/main.js)
const CELL = 0.25;
const REACH = { x: [-6, 6], y: [-0.5, 7.5], z: [-12.5, 12] };

// Everything drawn in the rooms with the hatch open, the booths open and the ship on its berth:
// its faces as triangles in a grid of 0.25 m cells.
const drawnAboard = () => {
  const m = kit(trident.accent, trident.paint);
  const scene = new THREE.Scene();
  const room = trident.interior.build(scene, m);
  const hull = new THREE.Group();
  scene.add(hull);
  const parts = trident.build(hull, m);
  trident.interior.doors(1, parts, room);
  for (let t = 0; t <= 4; t += 0.1) trident.idle(t, parts, {}, room, { phase: 'docked', feet: { x: 0, y: DECK.main, z: -5 }, zone: 'bay', ajar: 1 });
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
    let best = { d: r, name: null, at: null };
    for (const face of near(point, r)) {
      const d = face.closestPointToPoint(point, spot).distanceTo(point);
      if (d < best.d) best = { d, name: face.name, at: spot.clone() };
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

// Every 10 cm of floor the plan walks, doors open: each shape of each area (the hatch's strip, the inner
// doors', the ladder's heads among them), and which of them the feet can walk to from each area's
// spawn and from where each ladder sets them down.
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
          if (!at || byKey.has(key(x, z, at.y))) continue;
          const point = { x, y: at.y, z, where: at.area, standing: standing(at.y) };
          byKey.set(key(x, z, at.y), point);
          points.push(point);
        }
      }
    }
  }
  const seeds = [...plan.areas.map((area) => area.spawn.at), ...trident.interior.controls.filter((control) => control.act === 'go').map((control) => control.to.at)];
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
const tallyOf = (rows) => {
  const groups = new Map();
  const widen = (range, v) => (v === undefined ? range : [Math.min(range[0], v), Math.max(range[1], v)]);
  for (const { group, d, x, z, at } of rows) {
    const kept = groups.get(group) ?? { n: 0, d: Infinity, x: [Infinity, -Infinity], z: [Infinity, -Infinity], hit: [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]] };
    groups.set(group, { n: kept.n + 1, d: Math.min(kept.d, d ?? Infinity), x: widen(kept.x, x), z: widen(kept.z, z), hit: kept.hit.map((range, k) => widen(range, at?.getComponent(k))) });
  }
  const span = ([a, b]) => `${a.toFixed(2)} to ${b.toFixed(2)}`;
  return [...groups].map(([group, { n, d, x, z, hit }]) => `${group}: ${n}${Number.isFinite(d) ? `, nearest ${d.toFixed(3)} m, the face at x ${span(hit[0])}, y ${span(hit[1])}, z ${span(hit[2])}` : ''}, x ${span(x)}, z ${span(z)}`).join('; ');
};

const drawn = drawnAboard();
const points = footing();

test("Trident: a drawn floor lies within 5 cm under every 10 cm of floor the plan walks, doorways and ladder heads included", () => {
  assert.ok(points.length > 2500, `${points.length} points`);
  assert.ok(points.filter((point) => point.reached).length > 0.9 * points.length, 'nearly all of it is walked to');
  const missed = [];
  for (const { x, y, z, where, reached } of points) {
    if (!reached) continue;                                 // the pinholes over each seat and bunk are an eye's, not a foot's
    const at = drawn.floor(x, y, z);
    if (at === null || Math.abs(at - y) > 0.05) missed.push({ group: `${where} at ${y.toFixed(2)}`, x, z, text: `${where} (${x.toFixed(1)}, ${z.toFixed(1)}) floor ${y.toFixed(2)}: ${at === null ? 'nothing drawn' : `drawn at ${at.toFixed(3)}`}` });
  }
  assert.deepEqual(missed.slice(0, 60).map((row) => row.text), [], `${missed.length} points with no drawn floor: ${tallyOf(missed)}`);
});

test("Trident: walking at every wall and jamb keeps the eye past the near plane and the feet on drawn floor", () => {
  const tight = [];
  const through = [];
  for (const point of points) {
    const seen = drawn;
    for (const end of [point, ...strides(point)]) {
      const eye = new THREE.Vector3(end.x, end.y + plan.eye, end.z);
      const near = seen.clear(eye, NEAR + 0.05 - 1e-6);                 // the plane and 5 cm, to a micrometre of rounding
      if (near.name) tight.push({ group: `${point.where} ${near.name}`, d: near.d, x: end.x, z: end.z, at: near.at, text: `${point.where} (${end.x.toFixed(2)}, ${end.z.toFixed(2)}): ${near.name} ${near.d.toFixed(3)} m from the eye, at (${near.at.toArray().map((v) => v.toFixed(2)).join(', ')})` });
      if (!end.moved || !point.reached) continue;
      const at = seen.floor(end.x, end.y, end.z);
      if (at === null || Math.abs(at - end.y) > 0.05) through.push({ group: `${point.where} no floor`, x: end.x, z: end.z, text: `${point.where} (${end.x.toFixed(2)}, ${end.z.toFixed(2)}): no drawn floor` });
      const level = Math.max(point.y, end.y);
      for (const lift of [0.3, 1.0]) {
        const wall = seen.crosses(new THREE.Vector3(point.x, level + lift, point.z), new THREE.Vector3(end.x, level + lift, end.z));
        if (wall) through.push({ group: `${point.where} through ${wall.name}`, x: end.x, z: end.z, text: `${point.where} (${point.x.toFixed(2)}, ${point.z.toFixed(2)}) to (${end.x.toFixed(2)}, ${end.z.toFixed(2)}): through ${wall.name} at ${lift} m, (${wall.at.toArray().map((v) => v.toFixed(2)).join(', ')})` });
      }
    }
  }
  assert.deepEqual(tight.slice(0, 40).map((row) => row.text), [], `${tight.length} places too near the eye: ${tallyOf(tight)}`);
  assert.deepEqual(through.slice(0, 60).map((row) => row.text), [], `${through.length} strides past a wall: ${tallyOf(through)}`);
});
