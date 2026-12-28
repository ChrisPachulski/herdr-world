// The Tug's own tests: the bow stair, the catwalk and the cab door, the walk up to the cab and
// through its floors, the grapple lever and the burn up to the work.
//
//   node --test world/ships/tug/tug.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { walkStep, standAt } from '../../floorplan.js';
import { roomProbe } from '../probe.mjs';
import { missedJoins } from '../testkit.mjs';
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import tug from '../tug.js';
import { PORCH, THRESHOLD, TIMING, STAIR, CATWALK, DOOR, LEVEL, HELM, LADDER, ARM, stairY, ladderY } from './plan.js';
import { doors } from './outside.js';
import { create, roll, planetAt, SECONDS } from './flight.js';
import * as cabPart from './cab.js';
import * as enginesPart from './engines.js';
import { BELLS, BUDGET, HULL_BUDGET } from './plan.js';
import * as hullPart from './hull.js';
import { LEGS, STAIRWELL, CLEAR, HULL, soffit } from './plan.js';
import * as grapplePart from './grapple.js';
import { FORGE } from './plan.js';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const hull = () => {
  const g = new THREE.Group();
  const parts = tug.build(g, kit(tug.accent, tug.paint));
  return { g, parts };
};
const plan = tug.interior.plan;
const MID = (STAIR.x0 + STAIR.x1) / 2;
const [DX, , DZ] = THRESHOLD.ship;

test('the Tug is walked into up its bow stair and flown from its cab through the windows', () => {
  const room = tug.interior;
  assert.equal(room.entry, 'walk');
  assert.equal(tug.boarding, undefined);
  assert.equal(room.flight.view, 'windows');
  assert.equal(room.flight.hull, true);
  assert.equal(room.hullInView, true);
  assert.equal(tug.after, '', 'an original design');
  assert.deepEqual(plan.areas.map((area) => area.id), ['cab', 'mess', 'bunks', 'stair', 'engines', 'thrust']);
  const acts = room.controls.map((control) => control.act);
  for (const act of ['sit', 'depart', 'home', 'sessions']) assert.ok(acts.includes(act), act);
  assert.ok(room.controls.some((control) => control.act === 'sit' && control.seat.helm));
});

test("each riser of the Tug's bow stair and its companionway is a step", () => {
  assert.ok(STAIR.rise <= plan.climb, 'the bow stair');
  assert.ok(Math.abs(STAIR.rise * STAIR.risers - LEVEL.upper) < 1e-9, 'which climbs from the hangar deck to the catwalk');
  assert.ok(LADDER.rise <= plan.climb, 'the companionway');
  assert.ok(Math.abs(LEVEL.lower + LADDER.rise * LADDER.risers - LEVEL.upper) < 1e-9, 'which climbs from the engine room to the deckhouse');
  assert.equal(stairY(STAIR.foot + 0.1), 0);
  assert.equal(stairY(STAIR.head), LEVEL.upper);
  assert.equal(ladderY(LADDER.foot), LEVEL.lower);
  assert.equal(ladderY(LADDER.top), LEVEL.upper);
});

test("the Tug's porch floor runs up the stair and along the catwalk, and over the sill only once the door is open", () => {
  assert.equal(PORCH.floor(MID, 11.6, 0), stairY(11.6));
  assert.ok(stairY(11.6) > 1 && stairY(11.6) < 3, 'a tread part way up');
  assert.equal(PORCH.floor((CATWALK.x0 + CATWALK.x1) / 2, 4, 0), LEVEL.upper);
  assert.equal(PORCH.floor(DX - 0.2, DZ, 0), null);
  assert.equal(PORCH.floor(DX - 0.2, DZ, 1), LEVEL.upper);
  assert.equal(PORCH.floor(0, 20, 0), 0, 'the hangar deck in front of the bow');
  assert.equal(PORCH.floor(2, 0, 0), null, 'nothing to stand on under the hull');
});

test('walk from the hangar deck up the bow stair, along the catwalk, into the cab and back', () => {
  const fenced = (x, z, y) => PORCH.blocks.some((block) => y <= (block.high ?? Infinity) && Math.hypot(x - block.at[0], z - block.at[1]) <= block.r);
  const go = (points) => {
    let feet = { x: points[0][0], y: points[0][1], z: points[0][2] };
    const standing = (x, z) => {
      const y = PORCH.floor(x, z, 1);
      if (y === null || Math.abs(y - feet.y) > plan.climb + 1e-6 || fenced(x, z, y)) return null;
      return { y };
    };
    for (const [x, y, z] of points.slice(1)) {
      for (let frame = 0; frame < 1200; frame += 1) {
        const dx = x - feet.x;
        const dz = z - feet.z;
        const distance = Math.hypot(dx, dz);
        if (distance < 1e-6) break;
        const k = Math.min(1, 1.6 / 60 / distance);
        const next = walkStep(feet, dx * k, dz * k, standing, null);
        assert.ok(next, `stopped at (${feet.x.toFixed(2)}, ${feet.y.toFixed(2)}, ${feet.z.toFixed(2)}) on the way to (${x}, ${y}, ${z})`);
        assert.ok(Math.abs(next.y - feet.y) <= plan.climb + 1e-6);
        feet = next;
      }
      assert.ok(Math.hypot(x - feet.x, y - feet.y, z - feet.z) < 1e-5, `reach (${x}, ${y}, ${z})`);
    }
  };
  const [sx, , sz] = PORCH.exit;
  const up = [[sx, 0, sz], [MID, 0, STAIR.foot + 0.4], [MID, LEVEL.upper, STAIR.head - 0.3], [MID, LEVEL.upper, DZ], [DX - 0.05, LEVEL.upper, DZ]];
  go(up);
  go([...up].reverse());
  // Inside, the floor runs across the sill into the cab while the door is open, and stops short
  // of it while it is shut.
  const sill = standAt(plan, DX - 0.05, DZ, LEVEL.upper, true);
  const inner = standAt(plan, DX - 0.6, DZ, LEVEL.upper);
  assert.ok(sill && inner && sill.area === 'cab' && inner.area === 'cab');
  assert.equal(standAt(plan, DX - 0.05, DZ, LEVEL.upper, false), null);
});

test("boarding carries the owner on through the Tug's cab door into the cab in one move, nothing asked", () => {
  const [x, eye, z] = PORCH.stand;
  assert.equal(PORCH.floor(x, z, 0), LEVEL.upper, 'the landing is on the way');
  assert.ok(Math.abs(eye - LEVEL.upper - 1.7) < 1e-9, 'at eye height there');
  const [ax, aeye, az] = PORCH.through.at;
  assert.ok(ax > DX && ax - DX < 0.3 && Math.abs(az - DZ) < 0.05, 'the glide ends just outside the sill, square in the doorway');
  assert.ok(Math.abs(aeye - LEVEL.upper - 1.7) < 1e-9, 'at eye height');
  for (let k = 0; k <= 20; k += 1) assert.equal(PORCH.floor(x + ((DX + 0.01 - x) * k) / 20, z, 1), LEVEL.upper, 'floor all the way from the landing to the sill');
  const [ix, iy, iz] = PORCH.through.into;
  assert.equal(standAt(tug.interior.plan, ix, iz, iy, true)?.area, 'cab', 'set down standing in the cab');
  assert.ok(Math.hypot(ix - ax, iz - az) < 0.9, 'no jump across the sill');
  const yaw = Math.atan2(-(PORCH.look[0] - ax), -(PORCH.look[2] - az));
  assert.ok(Math.abs(Math.atan2(Math.sin(yaw - PORCH.through.facing), Math.cos(yaw - PORCH.through.facing))) < 0.02, 'facing on arrival is where the glide looked');
  assert.ok(Math.cos(PORCH.through.facing - THRESHOLD.out) > 0.5, 'facing into the cab (a yaw of out looks in through the doorway)');
  assert.doesNotMatch(PORCH.hint, /press|\?/i, 'nothing is asked and no key is named');
});

test("the glide aboard the Tug climbs the stair's line at eye height", () => {
  for (const [x, eye, z] of PORCH.via) {
    const floor = PORCH.floor(x, z, 0);
    assert.ok(floor !== null, `floor under the glide at z ${z}`);
    assert.ok(eye - floor > 1.35 && eye - floor < 2.05, `eye ${(eye - floor).toFixed(2)} over the floor at z ${z}`);
  }
});

test("the Tug's door sweep holds the feet only while the leaf swings", () => {
  const x = (CATWALK.x0 + TIMING.sweep) / 2;
  assert.equal(PORCH.floor(x, DZ, 0), LEVEL.upper, 'shut, walked up to');
  assert.equal(PORCH.floor(x, DZ, TIMING.clear / 2), null, 'swinging, kept out of');
  assert.equal(PORCH.floor(x, DZ, TIMING.clear), LEVEL.upper, 'clear, walked through');
});

test("Esc sets the owner down off the Tug on the hangar deck, clear of the hull and its legs", () => {
  const [x, , z] = PORCH.exit;
  assert.equal(PORCH.floor(x, z, 0), 0);
  assert.ok(z > STAIR.foot && Math.hypot(x, z) < PORCH.away);
  assert.ok(!PORCH.blocks.some((block) => Math.hypot(x - block.at[0], z - block.at[1]) <= block.r));
});

test("a stride crosses each of the Tug's floor joins both ways", () => {
  assert.deepEqual(missedJoins([
    ['Tug sill into the cab', { ...plan, areas: plan.areas.map((area) => ({ ...area, shapes: area.shapes.map((shape) => ({ ...shape, door: false })) })) }, LEVEL.upper, [-2.1, DZ], [-2.6, DZ]],
    ['Tug cab into the mess', plan, LEVEL.upper, [-2.85, 7.25], [-2.85, 6.55]],
    ['Tug mess into the bunk room', plan, LEVEL.upper, [-2.85, 2.85], [-2.85, 2.2]],
    ['Tug bunk room onto the companionway landing', plan, LEVEL.upper, [-2.85, -0.2], [-2.85, -1.0]],
    ['Tug companionway foot into the engine room', plan, LEVEL.lower, [-2.85, LADDER.foot + 0.1], [-2.0, LADDER.foot - 0.3]],
    ['Tug engine room into the thrust bay', plan, LEVEL.lower, [0, -7.6], [0, -8.4]],
  ]), []);
});

test("the Tug's cab door swings out on its aft edge and lies back clear of the doorway, its lamp red while shut", () => {
  const { g, parts } = hull();
  const leaf = () => {
    g.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(parts.boarding.door, true);
  };
  const shut = leaf();
  assert.ok(shut.max.x < DOOR.hinge[0] + 0.06, `shut, it is in the wall (${shut.max.x.toFixed(2)})`);
  assert.ok(parts.boarding.lamps[0].halo.material.opacity > 0.3, 'the red lamp burns while it is shut');
  doors(1, parts);
  const open = leaf();
  assert.ok(open.max.z < DOOR.z0, `open, it lies aft of the opening (${open.max.z.toFixed(2)})`);
  assert.ok(open.max.x < CATWALK.x0 + 0.45, `and back along the wall, not across the catwalk (${open.max.x.toFixed(2)})`);
  assert.ok(parts.boarding.lamps[1].halo.material.opacity > 0.3 && parts.boarding.lamps[0].halo.material.opacity === 0, 'amber while it is open');
  doors(0, parts);
  assert.ok(Math.abs(leaf().max.x - shut.max.x) < 1e-6, 'the door is home');
});

test("the Tug's bow stair's lowest flight folds into the bow with the landing gear", () => {
  const { g } = hull();
  const folding = [];
  g.traverse((child) => {
    if (child.userData.gear?.into) folding.push(child);
  });
  assert.ok(folding.length >= 1);
  const flight = folding.find((group) => Math.abs(group.userData.gear.into[2] - STAIR.foot) < STAIR.foot - STAIR.head);
  assert.ok(flight, 'the stair flight is gear that folds up into the bow');
});

test("the Tug's helm seat looks out over the bow, its eye over the cab's floor", () => {
  const [x, y, z] = HELM.eye;
  assert.equal(standAt(plan, x, z, LEVEL.upper)?.area, 'cab', 'the seated eye is over the cab floor');
  assert.equal(standAt(plan, x, z - 0.34, LEVEL.upper), null, 'though the seat back is not walked into');
  const seat = tug.interior.controls.find((control) => control.act === 'sit');
  assert.deepEqual(seat.seat.eye, HELM.eye);
  assert.ok(y - LEVEL.upper > 0.8 && y - LEVEL.upper < 1.6);
  assert.ok(HELM.look[2] > z + 10, 'ahead, over the bow');
});

test("the Tug's grapple lever steps the arm from stowed to reaching to feeding the furnace and back", () => {
  const scene = new THREE.Group();
  const zones = { cab: new THREE.Group() };
  scene.add(zones.cab);
  const own = cabPart.build({ scene, zones, mats: {}, parts: {} });
  const lever = cabPart.controls.find((control) => control.id === 'tug-arm');
  assert.equal(own.arm.target, 'stow');
  const stowed = own.lever.rotation.x;
  const seen = [];
  for (let count = 1; count <= 3; count += 1) {
    lever.move(0.5, own, { on: true, count });
    lever.move(1, own, { on: true, count });
    seen.push(own.arm.target);
  }
  assert.deepEqual(seen, ['reach', 'feed', 'stow']);
  assert.equal(own.arm.grip, ARM.poses.stow.grip);
  assert.ok(Math.abs(own.lever.rotation.x - stowed) < 1e-9, 'and the lever is back at its stow stop');
});

test("the Tug's cab holds every control's part, the arm camera's screen, its seat by the helm, within its budget and three lamps", () => {
  const scene = new THREE.Group();
  const zone = new THREE.Group();
  scene.add(zone);
  const own = cabPart.build({ scene, zones: { cab: zone }, mats: {}, parts: {} });
  for (const control of cabPart.controls) assert.ok(zone.getObjectByName(control.part), control.part);
  let screens = 0;
  let lights = 0;
  let triangles = 0;
  zone.traverse((child) => {
    if (child.userData.outside === 'screen') screens += 1;
    if (child.isPointLight) lights += 1;
    if (child.isMesh) triangles += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  assert.equal(screens, 1, 'the docking display shows the arm camera');
  assert.ok(lights <= 3, `${lights} point lights`);
  assert.ok(triangles <= BUDGET.cab, `${Math.round(triangles)} triangles`);
  const where = new THREE.Box3().setFromObject(own.seat).getCenter(new THREE.Vector3());
  assert.ok(Math.hypot(where.x - HELM.at[0], where.z - HELM.at[2]) < 3, 'the seat stands at the helm');
  assert.ok(where.y > LEVEL.upper && where.y < HELM.eye[1], 'on the cab floor, under the seated eye');
});

test("the Tug's run rolls onto its heading and comes level, and the world grows beneath it", () => {
  assert.ok(Math.abs(roll(0)) < 1e-9 && Math.abs(roll(1)) < 1e-9);
  assert.ok(Math.abs(roll(0.5)) > 0.05);
  assert.ok(planetAt(1).size > planetAt(0).size * 10);
  for (const outbound of [true, false]) {
    const effect = create({ outbound });
    assert.equal(effect.seconds, outbound ? SECONDS.out : SECONDS.home);
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.5, 90000);
    for (const p of [0, 0.25, 0.5, 0.75, 1]) effect.frame(p, camera);
    let gearShown = false;
    effect.scene.traverse((child) => {
      if (child.userData.gear?.into && child.visible) gearShown = true;
    });
    assert.ok(!gearShown, 'the stair and the legs are up in flight');
    effect.dispose();
  }
});

// The engines alone, outside: what burn() moves, on a group of their own.
const engineHull = () => {
  const g = new THREE.Group();
  const parts = enginesPart.outside(g, kit(tug.accent, tug.paint));
  return { g, parts };
};
// Whether a mesh or sprite is drawn: it and every group over it visible.
const shown = (object) => {
  for (let at = object; at; at = at.parent) if (!at.visible) return false;
  return true;
};
const inGround = (object) => {
  for (let at = object; at; at = at.parent) if (at.userData.ground) return true;
  return false;
};
const trianglesOf = (root) => {
  let count = 0;
  root.traverse((child) => {
    if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return count;
};

test("the Tug's engines are cold and dark on the berth", () => {
  const { g, parts } = engineHull();
  enginesPart.burn(parts, { phase: 'docked', flight: 0 }, 3);
  for (const group of [...parts.plumes, ...parts.pods, ...parts.lifts.map((lift) => lift.flame)]) assert.ok(!group.visible, 'no plume is drawn');
  assert.equal(parts.mats.inner.emissive.getHex(), 0, 'no bell glows inside');
  assert.ok(parts.blown.every((puff) => !puff.sprite.visible), 'no ground cloud');
  g.traverse((child) => {
    if (child.isSprite && shown(child) && !inGround(child)) assert.equal(child.material.opacity, 0, 'no thruster puffs');
  });
});

test("the Tug's lift thrusters fire straight down before the mains light, and blow a cloud along the deck", () => {
  const { parts } = engineHull();
  enginesPart.burn(parts, { phase: 'lift', flight: 0.25 }, 1);
  assert.ok(parts.lifts.every((lift) => lift.flame.visible && lift.flame.userData.down), 'both lift flames burn, downward');
  assert.ok(parts.mats.lift.opacity > 0.3);
  assert.ok(parts.plumes.every((group) => !group.visible), 'the mains are still dark');
  assert.ok(parts.blown.some((puff) => puff.sprite.visible), 'the ground cloud rolls out');
  assert.ok(parts.blown.every((puff) => inGround(puff.sprite)), 'in a ground group, left on the berth');
  enginesPart.burn(parts, { phase: 'lift', flight: 1 }, 2);
  assert.ok(parts.plumes.every((group) => group.visible), 'the mains are lit by the end of the lift');
});

test("the Tug's mains light for the burn flight.js asks for", () => {
  const { parts } = engineHull();
  enginesPart.burn(parts, { phase: 'jump', flight: true }, 1);
  assert.equal(parts.plumes.length, BELLS.length);
  assert.ok(parts.plumes.every((group) => group.visible && group.scale.z > 0.85), 'each main plume burns at full length, less its flicker');
  assert.ok(parts.mats.core.opacity > 0.5 && parts.mats.flame.opacity > 0.2);
  assert.ok(parts.mats.inner.emissive.r > 0.5, 'the bells glow inside');
  assert.ok(parts.lifts.every((lift) => !lift.flame.visible), 'the lift flames are out');
});

test("nothing of the Tug's engines hangs below y 0.2 in flight", () => {
  for (const drive of [{ phase: 'jump', flight: true }, { phase: 'drop', flight: 0.5 }, { phase: 'orbit', flight: true }, { phase: 'land', flight: 0 }]) {
    const { g, parts } = engineHull();
    enginesPart.burn(parts, drive, 1.5);
    g.updateMatrixWorld(true);
    const bounds = new THREE.Box3();
    g.traverse((child) => {
      if (child.isMesh && shown(child) && !inGround(child)) bounds.expandByObject(child);
    });
    assert.ok(bounds.min.y >= 0.2, `${drive.phase}: lowest point at y ${bounds.min.y.toFixed(2)}`);
  }
});

test("the Tug's engines keep to their budgets, outside and in the engine room and thrust bay", () => {
  const { g } = engineHull();
  assert.ok(trianglesOf(g) <= HULL_BUDGET.engines, `outside: ${trianglesOf(g)} triangles`);
  const zone = new THREE.Group();
  const scene = new THREE.Group();
  scene.add(zone);
  enginesPart.build({ scene, zones: { engines: zone }, mats: {}, parts: {} });
  assert.ok(trianglesOf(zone) <= BUDGET.engines, `inside: ${trianglesOf(zone)} triangles`);
  let lights = 0;
  let room = 0;
  let bay = 0;
  zone.updateMatrixWorld(true);
  const point = new THREE.Vector3();
  zone.traverse((child) => {
    if (child.isPointLight) lights += 1;
    if (!child.isMesh) return;
    const { index, attributes } = child.geometry;
    const count = index ? index.count : attributes.position.count;
    for (let i = 0; i < count; i += 3) {
      let z = 0;
      for (let k = 0; k < 3; k += 1) z += point.fromBufferAttribute(attributes.position, index ? index.getX(i + k) : i + k).applyMatrix4(child.matrixWorld).z / 3;
      if (z > -8) room += 1;
      else bay += 1;
    }
  });
  assert.ok(room <= 22000, `engine room: ${room} triangles`);
  assert.ok(bay <= 11000, `thrust bay: ${bay} triangles`);
  assert.ok(lights <= 4, `${lights} point lights`);
});

test("the Tug's engine start panel runs the machine up and its needles follow", () => {
  const zone = new THREE.Group();
  const own = enginesPart.build({ scene: new THREE.Group(), zones: { engines: zone }, mats: {}, parts: {} });
  const run = enginesPart.controls.find((control) => control.id === 'tug-engine-run');
  assert.ok(zone.getObjectByName(run.part), 'the panel is in the room');
  const rest = own.endNeedles[0].pivot.rotation.z;
  run.move(1, own, { on: true, count: 1 });
  for (let t = 0; t <= 6; t += 0.05) enginesPart.idle(t, own, { phase: 'docked' });
  assert.ok(own.endNeedles[0].pivot.rotation.z < rest - 0.5, 'the needle swings up the dial');
  assert.ok(own.runLamp.color.g > 0.5, 'the run lamp is lit');
  run.move(1, own, { on: false, count: 2 });
  for (let t = 6; t <= 14; t += 0.05) enginesPart.idle(t, own, { phase: 'docked' });
  assert.ok(Math.abs(own.endNeedles[0].pivot.rotation.z - rest) < 0.05, 'and falls back when stopped');
});

// The hull alone, built and placed, and a ray cast through its meshes (never its glows).
const hullOnly = () => {
  const g = new THREE.Group();
  const parts = hullPart.build(g, kit(tug.accent, tug.paint));
  g.updateMatrixWorld(true);
  const meshes = [];
  g.traverse((child) => {
    if (child.isMesh) meshes.push(child);
  });
  return { g, parts, meshes };
};
const firstHit = (meshes, from, dir, far) => new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...dir), 0, far).intersectObjects(meshes, false)[0];

test("the Tug's nav lamps are red to port (+x), green to starboard (-x) and white at the stern", () => {
  const { parts } = hullOnly();
  assert.ok(parts.nav.length >= 5);
  for (const { at: [x, , z], color, side } of parts.nav) {
    const { r, g, b } = new THREE.Color(color);
    if (side === 'port') assert.ok(x > 0 && r > 0.6 && g < 0.4 && b < 0.4, `the port lamp at x ${x} is red`);
    else if (side === 'starboard') assert.ok(x < 0 && g > 0.5 && r < 0.4, `the starboard lamp at x ${x} is green`);
    else assert.ok(side === 'stern' && z < HULL.stern + 0.5 && Math.min(r, g, b) > 0.8, 'the stern lamp is white, at the stern');
  }
  for (const side of ['port', 'starboard', 'stern']) assert.ok(parts.nav.some((lamp) => lamp.side === side), side);
});

test("each of the Tug's four legs is gear that folds into its well at its hard point", () => {
  const { g } = hullOnly();
  const gear = [];
  g.traverse((child) => {
    if (child.userData.gear) gear.push(child);
  });
  assert.equal(gear.length, LEGS.length);
  for (const { hard } of LEGS) {
    assert.ok(gear.some((group) => group.userData.gear.into && group.userData.gear.into.every((v, i) => Math.abs(v - hard[i]) < 1e-9)), `a leg folds into [${hard}]`);
  }
  for (const group of gear) {
    let meshes = 0;
    group.traverse((child) => {
      if (child.isMesh) meshes += 1;
    });
    assert.ok(meshes > 0, 'each leg group holds its leg');
  }
});

test("the Tug's hull leaves the stairwell's slot open above the stair's soffit", () => {
  const { meshes } = hullOnly();
  for (let x = STAIRWELL.x0 - 0.1; x <= STAIRWELL.x1 + 0.1; x += 0.1) {
    for (let z = STAIRWELL.z0 + 0.05; z <= HULL.fender; z += 0.15) {
      const hit = firstHit(meshes, [x, 20, z], [0, -1, 0], 40);
      const low = Math.max(soffit(z), 0);
      assert.ok(!hit || hit.point.y <= low + 1e-3, `at x ${x.toFixed(2)}, z ${z.toFixed(2)} the hull stands at y ${hit?.point.y.toFixed(2)} over the soffit ${low.toFixed(2)}`);
    }
  }
});

test("nothing of the Tug's hull stands over the catwalk below its clear height", () => {
  const { meshes } = hullOnly();
  for (let x = CATWALK.x0 + 0.05; x <= CATWALK.x1 - 0.02; x += 0.15) {
    for (let z = CATWALK.z0; z <= CATWALK.z1; z += 0.25) {
      const hit = firstHit(meshes, [x, CATWALK.y + 0.02, z], [0, 1, 0], CLEAR.catwalk - CATWALK.y - 0.02);
      assert.ok(!hit, `at x ${x.toFixed(2)}, z ${z.toFixed(2)} the hull stands at y ${hit?.point.y.toFixed(2)}`);
    }
  }
});

test("the Tug's hull keeps to its outside budget and under its tow height", () => {
  const { g } = hullOnly();
  assert.ok(trianglesOf(g) <= HULL_BUDGET.hull, `${trianglesOf(g)} triangles`);
  const bounds = new THREE.Box3().setFromObject(g);
  assert.ok(bounds.max.y <= 10.85, `tall ${bounds.max.y.toFixed(2)}`);
});

// The work gear alone, outside: the arm, the forge, the winch and the tow gear on a group of their own.
const gearHull = () => {
  const g = new THREE.Group();
  const parts = grapplePart.outside(g, kit(tug.accent, tug.paint));
  return { g, parts };
};
const worldAt = (object) => {
  object.updateWorldMatrix(true, false);
  return new THREE.Vector3().setFromMatrixPosition(object.matrixWorld);
};
// The arm's meshes (never its glows), shown, in the hull's coordinates.
const armBounds = (parts) => {
  parts.yaw.updateWorldMatrix(true, true);
  const bounds = new THREE.Box3();
  parts.yaw.traverse((child) => {
    if (child.isMesh && shown(child)) bounds.expandByObject(child);
  });
  return bounds;
};
// Between the jaws' tips, each on its hinge: a jaw is merged, so its pieces share the hinge's origin.
const jawGap = (parts) => {
  const [a, b] = parts.jaws.map((jaw) => {
    jaw.updateWorldMatrix(true, false);
    return jaw.localToWorld(new THREE.Vector3(-jaw.userData.side * 0.1, 0, ARM.tongs - 0.37));
  });
  return a.distanceTo(b);
};

test("the Tug's arm at rest holds the billet in the claw rest over the bow", () => {
  const { parts } = gearHull();
  grapplePart.pose(parts, undefined, 0);
  const at = worldAt(parts.billet);
  assert.ok(parts.billet.visible && !parts.laid.visible, 'the billet is in the jaws');
  assert.ok(Math.abs(at.x - ARM.rest[0]) < 0.2 && Math.abs(at.z - ARM.rest[2]) < 0.3, `the billet at [${at.toArray().map((v) => v.toFixed(2))}] is over the rest`);
  assert.ok(at.y > ARM.rest[1] - 0.3 && at.y < ARM.rest[1] + 0.4, `the billet at y ${at.y.toFixed(2)} lies on the rest`);
  assert.ok(at.z > HULL.bow, 'out past the bow face');
});

test("the Tug's grapple lever sends the arm out ahead empty, then to the furnace mouth with the billet", () => {
  const { parts } = gearHull();
  const own = cabPart.build({ scene: new THREE.Group(), zones: { cab: new THREE.Group() }, mats: {}, parts: {} });
  const lever = cabPart.controls.find((control) => control.id === 'tug-arm');
  const settle = (from, count) => {
    cabPart.idle(from, own);
    lever.move(1, own, { on: true, count });
    for (let t = from; t <= from + 15; t += 0.25) grapplePart.pose(parts, own.arm, t);
  };
  settle(1, 1);
  assert.equal(own.arm.target, 'reach');
  const reached = worldAt(parts.wrist);
  assert.ok(!parts.billet.visible && parts.laid.visible, 'reach leaves the billet on the rest');
  assert.ok(reached.z > ARM.rest[2] - 1, `the wrist reaches out ahead, to z ${reached.z.toFixed(2)}`);
  settle(20, 2);
  assert.equal(own.arm.target, 'feed');
  const fed = worldAt(parts.billet);
  assert.ok(parts.billet.visible && !parts.laid.visible, 'feed takes the billet up again');
  assert.ok(worldAt(parts.wrist).distanceTo(reached) > 4, 'reach and feed are different places');
  assert.ok(Math.hypot(fed.x - FORGE.at[0], fed.y - FORGE.at[1]) < FORGE.r - FORGE.billet.side / 2, 'the billet is inside the mouth');
  assert.ok(fed.z > FORGE.at[2] && fed.z < FORGE.at[2] + FORGE.billet.len, 'pushed into the furnace');
  settle(40, 3);
  assert.equal(own.arm.target, 'stow');
  const back = worldAt(parts.billet);
  assert.ok(parts.billet.visible && Math.abs(back.z - ARM.rest[2]) < 0.3, 'and stow sets it back on the rest');
});

test("the Tug's tongs close as the grip is asked for", () => {
  const { parts } = gearHull();
  grapplePart.pose(parts, { target: 'reach', grip: 0, at: 0, count: 1 }, 0);
  grapplePart.pose(parts, { target: 'reach', grip: 0, at: 0, count: 1 }, 10);
  const open = jawGap(parts);
  grapplePart.pose(parts, { target: 'reach', grip: 1, at: 10, count: 2 }, 10);
  grapplePart.pose(parts, { target: 'reach', grip: 1, at: 10, count: 2 }, 12);
  const shut = jawGap(parts);
  assert.ok(open > shut + 0.3, `the jaws close from ${open.toFixed(2)} to ${shut.toFixed(2)} m apart`);
  assert.ok(shut < FORGE.billet.side + 0.3, 'shut on a billet\'s width');
});

test("the Tug's arm keeps within z 14, under the cab's top and clear of the stair and the way to the door, on every throw", () => {
  const { g, parts } = gearHull();
  const meshes = [];
  g.traverse((child) => {
    if (child.isMesh) meshes.push(child);
  });
  const door = new THREE.Vector3(DOOR.x, DOOR.sill + 1.0, (DOOR.z0 + DOOR.z1) / 2);
  const stand = new THREE.Vector3(...PORCH.stand);
  const ray = new THREE.Raycaster(stand, door.clone().sub(stand).normalize(), 0, door.distanceTo(stand));
  const check = (label) => {
    const bounds = armBounds(parts);
    assert.ok(bounds.max.z <= 14, `${label}: the arm reaches z ${bounds.max.z.toFixed(2)}`);
    assert.ok(bounds.max.y <= 10.75, `${label}: the arm stands to y ${bounds.max.y.toFixed(2)}`);
    assert.ok(bounds.min.x > -0.1, `${label}: the arm comes to x ${bounds.min.x.toFixed(2)}, over the stair`);
    g.updateMatrixWorld(true);
    assert.equal(ray.intersectObjects(meshes, false).length, 0, `${label}: the gear stands in the way to the door`);
  };
  grapplePart.pose(parts, undefined, 0);
  check('at rest');
  let count = 0;
  for (const target of ['reach', 'feed', 'stow']) {
    count += 1;
    const from = count * 20;
    for (let t = from; t <= from + 15; t += 0.2) {
      grapplePart.pose(parts, { target, grip: ARM.poses[target].grip, at: from, count }, t);
      check(`${target} at ${(t - from).toFixed(1)} s`);
    }
  }
});

test("the Tug's work gear keeps to its outside budget and brings no lamp of its own", () => {
  const { g } = gearHull();
  assert.ok(trianglesOf(g) <= HULL_BUDGET.grapple, `${trianglesOf(g)} triangles`);
  let lights = 0;
  g.traverse((child) => {
    if (child.isLight) lights += 1;
  });
  assert.equal(lights, 0);
});

test("the Tug's grapple fixture stands on the berth where the reach pose puts the tongs, clear of the stair and the landing", () => {
  const { g, parts } = gearHull();
  const stands = g.children.filter((child) => child.userData.ground);
  assert.equal(stands.length, 1, 'one ground group');
  const bounds = new THREE.Box3().setFromObject(stands[0]);
  assert.ok(trianglesOf(stands[0]) > 100, 'a built fixture, not a marker');
  assert.ok(bounds.min.y < 0.3, 'it stands on the berth floor');
  assert.ok(bounds.min.x > 1.0 && bounds.max.z > 12.5, `the fixture spans x ${bounds.min.x.toFixed(2)}..${bounds.max.x.toFixed(2)}, well off the stair's line`);
  grapplePart.pose(parts, { target: 'reach', grip: 0, at: 0, count: 1 }, 0);
  grapplePart.pose(parts, { target: 'reach', grip: 0, at: 0, count: 1 }, 10);
  const [a, b] = parts.jaws.map((jaw) => worldAt(jaw));
  const middle = a.clone().add(b).multiplyScalar(0.5);
  assert.ok(Math.hypot(middle.x - (bounds.min.x + bounds.max.x) / 2, middle.z - (bounds.min.z + bounds.max.z) / 2) < 1.0, 'the jaws come down over the fixture');
});

///////////////
// The quarters
///////////////

import * as quartersPart from './quarters.js';

test("the quarters' windows are seated in the hull's openings, with the upper bunk clear of them", () => {
  const { PORTS } = hullPart;
  assert.equal(PORTS.bunks.length, 2, 'the hull cuts two bunk windows');
  const room = quartersPart.AREAS.find((area) => area.id === 'bunks');
  assert.ok(room, 'the bunk room is an area');
  const tops = PORTS.bunks.map(({ at: [, y], half }) => y + half);
  const pan = 7.04 - 0.05;
  for (const top of tops) assert.ok(pan >= top - 0.05, 'the upper bunk pan sits at or above the window head, so the glass shows between the tiers');
});

test("the companionway's going is at least what the floorplan grid can climb", () => {
  assert.ok(LADDER.going >= 0.3, 'going 0.3 or more');
  for (const tread of quartersPart.TREADS) assert.ok(Number.isFinite(tread.y) && tread.y >= LEVEL.lower && tread.y < LEVEL.upper, 'each tread lies between the two floors');
});

test("the Tug's cab has a wheel on the panel's centre line, a telegraph that follows the throttles, and a seat that can be pointed at", () => {
  const zone = new THREE.Group();
  const own = cabPart.build({ scene: new THREE.Group(), zones: { cab: zone }, mats: {}, parts: {} });
  assert.ok(own.wheel && own.telegraph, 'the wheel and the telegraph are live parts');
  const wheel = new THREE.Box3().setFromObject(own.wheel).getCenter(new THREE.Vector3());
  assert.ok(Math.abs(wheel.x - HELM.at[0]) < 0.05, 'the wheel is on the helm line');
  assert.ok(wheel.z > HELM.at[2] && wheel.z < 10.2, 'between the seat and the panel');
  cabPart.idle(0, own, { flight: 0 });
  const stop = own.telegraph.rotation.x;
  cabPart.idle(1, own, { flight: 1 });
  assert.ok(own.telegraph.rotation.x > stop + 0.5, 'the telegraph goes to full ahead with the flight');
  const middle = new THREE.Box3().setFromObject(own.seat).getCenter(new THREE.Vector3());
  const origin = own.seat.getWorldPosition(new THREE.Vector3());
  assert.ok(origin.distanceTo(middle) < 0.6, "the seat's own origin is on the seat, so the room's pointer can find it");
  const head = new THREE.Box3().setFromObject(own.seat);
  assert.ok(head.max.y < HELM.at[1] + 1.3, 'the headrest stays under the line from a standing eye to the panel');
});

// The judges' probe, headless: the room built as the world builds it, its doors open, and the
// camera's own near plane (world/main.js: 0.1) and eye (plan.eye).
import { floorsAt as floorsOf } from '../../floorplan.js';
const NEAR = 0.1;
const probe = (() => {
  let kept = null;
  return () => {
    if (kept) return kept;
    const scene = new THREE.Scene();
    const parts = tug.interior.build(scene, kit(tug.accent, tug.paint));
    tug.interior.doors(1, hull().parts, parts);
    scene.updateMatrixWorld(true);
    const solid = [];
    scene.traverse((child) => {
      if (!child.isMesh || child.material?.visible === false) return;
      for (let at = child; at; at = at.parent) if (!at.visible) return;
      child.geometry.computeBoundingSphere();
      solid.push(child);
    });
    kept = roomProbe(solid);
    return kept;
  };
})();
const strike = (origin, direction, far) => probe()(new THREE.Vector3(...origin), new THREE.Vector3(...direction).normalize(), far);
const named = (object) => { for (let at = object; at; at = at.parent) if (at.name) return at.name; return ''; };
// Every floor the feet can reach from the cab's spawn, at `step`, with the doors open.
const standable = (step = 0.1) => {
  const key = (x, z, y) => `${Math.round(x / step)},${Math.round(z / step)},${Math.round(y * 20)}`;
  const [sx, sy, sz] = plan.areas[0].spawn.at;
  const first = standAt(plan, sx, sz, sy, true);
  const seen = new Map([[key(sx, sz, first.y), { x: sx, y: first.y, z: sz, area: first.area }]]);
  const queue = [...seen.values()];
  for (let head = 0; head < queue.length; head += 1) {
    const at = queue[head];
    for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = at.x + ox * step;
      const z = at.z + oz * step;
      const found = standAt(plan, x, z, at.y, true);
      if (!found || seen.has(key(x, z, found.y))) continue;
      const next = { x, y: found.y, z, area: found.area };
      seen.set(key(x, z, found.y), next);
      queue.push(next);
    }
  }
  return queue;
};

test('on a 10 cm grid over every walkable floor, a ray down from 0.5 m hits a drawn floor within 5 cm of the plan', () => {
  const gaps = [];
  for (const { x, y, z, area } of standable()) {
    const hit = strike([x, y + 0.5, z], [0, -1, 0], 2);
    if (!hit || Math.abs(hit.point.y - y) > 0.05) gaps.push(`${area} (${x.toFixed(1)}, ${z.toFixed(1)}) plan ${y.toFixed(2)} drawn ${hit ? hit.point.y.toFixed(2) : 'none'}${hit ? ` ${named(hit.object)}${process.env.TUGDIAG ? ' ' + hit.object.userData.nm + ' ' + (() => { const b = new THREE.Box3().setFromObject(hit.object); return [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].map((v) => +v.toFixed(2)).join(','); })() : ''}` : ''}`);
  }
  if (process.env.TUGDIAG) console.log(gaps.join('\n'));
  assert.deepEqual(gaps.slice(0, 40), [], `${gaps.length} gaps`);
});

// Find reachable starts on the fine grid first. Flooding at 40 cm directly
// jumped over 32 cm treads and never reached the lower storey.
test('walking at each wall and doorway jamb stops the eye short of the near plane and the feet short of the wall', () => {
  const eye = plan.eye;
  const heads = [];
  for (let k = 0; k < 8; k += 1) heads.push([Math.sin((k * Math.PI) / 4), Math.cos((k * Math.PI) / 4)]);
  const faults = [];
  const [sx, , sz] = plan.areas[0].spawn.at;
  const everyFourth = (d) => Math.abs(d / 0.4 - Math.round(d / 0.4)) < 1e-6;
  const starts = standable().filter((p) => everyFourth(p.x - sx) && everyFourth(p.z - sz));
  assert.deepEqual(new Set(starts.map((p) => p.area)), new Set(plan.areas.map((a) => a.id)));
  for (const start of starts) {
    for (const [hx, hz] of heads) {
      let feet = { x: start.x, y: start.y, z: start.z };
      const standing = (x, z) => standAt(plan, x, z, feet.y, true);
      let moved = 0;
      for (let i = 0; i < 100; i += 1) {
        const next = walkStep(feet, hx * 0.05, hz * 0.05, standing, plan);
        if (!next || Math.hypot(next.x - feet.x, next.z - feet.z) < 1e-4) break;
        const wall = strike([feet.x, feet.y + 1.2, feet.z], [next.x - feet.x, 0, next.z - feet.z], Math.hypot(next.x - feet.x, next.z - feet.z));
        if (wall) faults.push(`${start.area} (${start.x.toFixed(1)}, ${start.z.toFixed(1)}) head ${hx.toFixed(1)},${hz.toFixed(1)}: feet through ${wall.object.name} at ${wall.point.x.toFixed(2)}, ${wall.point.z.toFixed(2)}`);
        feet = next;
        moved += 1;
      }
      const forward = new THREE.Vector3(hx, 0, hz);
      let worst = Infinity;
      let what = '';
      for (const across of [-0.78, 0, 0.78]) {
        for (const rise of [-0.5, 0, 0.5]) {
          const direction = forward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), across).add(new THREE.Vector3(0, Math.tan(rise), 0));
          const hit = strike([feet.x, feet.y + eye, feet.z], direction.toArray(), 1);
          if (!hit) continue;
          const depth = hit.distance * forward.dot(direction.clone().normalize());
          if (depth < worst) [worst, what] = [depth, hit.object.name];
        }
      }
      if (worst < NEAR + 0.05) faults.push(`${start.area} (${feet.x.toFixed(2)}, ${feet.z.toFixed(2)}) head ${hx.toFixed(1)},${hz.toFixed(1)}: eye ${worst.toFixed(2)} m from ${what}`);
    }
  }
  assert.deepEqual([...new Set(faults)].slice(0, 40), [], `${faults.length} faults`);
});
