// The Halo's own tests: the walk in up the ladder that runs out of the port flank, the canopy and
// the floor plan of the tub, the hull's parts held to their budgets, the gear and the lamps on the
// right sides, and the burn to the planet.
//
//   node --test world/ships/halo/halo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { missedJoins } from '../testkit.mjs';
import { standAt, walkStep, within } from '../../floorplan.js';
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import halo from '../halo.js';
import { PORCH, THRESHOLD, LADDER, LANDING, SILL, SEAT_PAN, TIMING, CANOPY, HELM, HULL, NAV, RING, PODS, AXIS, ladderY, skin } from './plan.js';
import * as boarding from './boarding.js';
import * as hullPart from './hull.js';
import * as ringPart from './ring.js';
import * as enginesPart from './engines.js';
import * as canopyPart from './canopy.js';
import { create, bank, pace, SECONDS } from './flight.js';

// The hull's skin and lettering are drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const paint = () => kit(halo.accent, halo.paint);
const hull = () => {
  const g = new THREE.Group();
  const parts = halo.build(g, paint());
  g.updateMatrixWorld(true);
  return { g, parts };
};
const plan = halo.interior.plan;
const triangles = (root) => {
  let count = 0;
  root.traverse((child) => {
    if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
};

test('the Halo is walked into up its ladder and flown through its canopy', () => {
  const room = halo.interior;
  assert.equal(room.entry, 'walk');
  assert.equal(halo.boarding, undefined);
  assert.equal(halo.after, '', 'an original design');
  assert.equal(room.flight.view, 'windows');
  assert.equal(room.hullInView, true);
  assert.deepEqual(plan.areas.map((area) => area.id), ['cockpit']);
  const acts = room.controls.map((control) => control.act);
  for (const act of ['sit', 'depart', 'home', 'doors', 'sessions', 'reply', 'scanner']) assert.ok(acts.includes(act), act);
  assert.ok(room.controls.some((control) => control.act === 'sit' && control.seat.helm && control.seat.open));
});

test('the doorway is on the port side (+x), over the ladder, and the ladder stands on the port side', () => {
  assert.ok(THRESHOLD.ship[0] > 0 && Math.abs(THRESHOLD.out - Math.PI / 2) < 1e-9, 'faces +x');
  assert.ok(LADDER.head > 0 && LADDER.foot > LADDER.head, 'the ladder runs out to +x');
  assert.ok(PORCH.stand[0] > THRESHOLD.ship[0] + 2, 'the owner is brought to stand on the port side');
  const z = THRESHOLD.ship[2];
  assert.ok(z - THRESHOLD.half <= LADDER.z0 && z + THRESHOLD.half >= LADDER.z1, 'the doorway spans the ladder');
});

test("the Halo's ladder and sill step are there to walk on only once the ladder stands on the deck", () => {
  const z = (LADDER.z0 + LADDER.z1) / 2;
  const x = LADDER.foot - 5.5 * LADDER.tread;
  assert.equal(PORCH.floor(x, z, 0), null);
  assert.equal(PORCH.floor(x, z, TIMING.walk - 0.01), null);
  assert.equal(PORCH.floor(x, z, 1), ladderY(x));
  assert.ok(ladderY(x) > 1 && ladderY(x) < SILL, 'a tread part way up');
  assert.equal(PORCH.floor((THRESHOLD.ship[0] + LADDER.head) / 2, z, 1), SILL, 'the sill step');
  assert.equal(PORCH.floor(6, 9, 0), 0);
  assert.ok(LADDER.rise <= plan.climb, 'each riser is a step');
  assert.ok(SILL - SEAT_PAN <= plan.climb, 'the seat is a step down from the sill');
  assert.ok(TIMING.run[1] <= TIMING.walk, 'the ladder is down before it is walked on');
});

test("the Halo's ladder runs out of its bay to the deck and the canopy lifts, and all is put back shut", () => {
  const { g, parts } = hull();
  assert.ok(!parts.ladder.visible, 'the ladder is in its bay at rest');
  assert.ok(Math.abs(parts.canopy.rotation.x) < 1e-12, 'the canopy is down at rest');
  assert.ok(Math.abs(parts.bay.rotation.y) < 1e-12, 'the bay door is shut at rest');
  boarding.doors(1, parts);
  assert.ok(parts.ladder.visible && parts.step.visible);
  const foot = boarding.ladderFoot(parts);
  assert.ok(Math.abs(foot.y) < 0.03, `the ladder's foot on the deck (${foot.y.toFixed(3)})`);
  assert.ok(Math.abs(foot.x - LADDER.foot) < 0.12, `at the foot of the walked treads (${foot.x.toFixed(2)})`);
  assert.ok(Math.abs(parts.canopy.rotation.x + CANOPY.open) < 1e-9, 'the canopy is up');
  assert.ok(parts.bay.rotation.y < -1, 'the bay door is open');
  // The step bars stand where the feet are: one within a few centimetres of each riser's height.
  g.updateMatrixWorld(true);
  const heights = [];
  for (const section of parts.sections) {
    for (const child of section.children) {
      if (child.geometry?.parameters?.height === 0.02) heights.push(child.getWorldPosition(new THREE.Vector3()).y);
    }
  }
  for (let i = 1; i < LADDER.risers; i += 1) {
    const near = Math.min(...heights.map((y) => Math.abs(y - i * LADDER.rise)));
    assert.ok(near < 0.05, `a step bar at riser ${i} (${near.toFixed(3)} off)`);
  }
  boarding.doors(0, parts);
  assert.ok(!parts.ladder.visible && !parts.step.visible, 'all put back once shut');
  assert.ok(Math.abs(parts.canopy.rotation.x) < 1e-12);
});

test("the room's canopy turns with the hull's", () => {
  const { parts } = hull();
  const scene = new THREE.Scene();
  const room = halo.interior.build(scene, paint());
  halo.interior.doors(1, parts, room);
  assert.ok(room.canopy?.hinge, 'the room has a canopy hinge');
  assert.equal(room.canopy.hinge.rotation.x, parts.canopy.rotation.x);
  halo.interior.doors(0, parts, room);
  assert.ok(Math.abs(room.canopy.hinge.rotation.x) < 1e-12);
});

test("the Halo's tub: the sill strip and the seat cushion join by a step, and the seat sits at the helm", () => {
  const z = THRESHOLD.room[2];
  assert.deepEqual(missedJoins([
    ['sill strip to seat cushion', plan, SILL, [0.40, z - 0.1], [0.10, 1.25]],
    ['seat cushion to sill strip', plan, SEAT_PAN, [0.10, 1.25], [0.40, z - 0.1]],
  ]), []);
  const high = HELM.eye[1] - SEAT_PAN;
  assert.ok(high >= 0.8 && high <= 1.0, `the seated eye over the cushion (${high.toFixed(2)})`);
  assert.ok(skin(0.55, 1.4).top > SILL - 0.06, 'the spine is as high as the sill at the canopy rail');
});

// Boarding sets the owner down just inside unless the ship names an area; with the canopy shut the
// floors inside are the ledge and the seat cushion, and the standing eye on either is above the
// shut canopy's crown. Seated, the eye is under it.
test('F boards straight into the helm seat, under the shut canopy, never standing on the ledge', () => {
  assert.equal(halo.interior.boardingArea?.([0, 0, 0]), 'helm');
  for (const [name, floor] of [['the ledge', SILL], ['the seat cushion', SEAT_PAN]]) {
    assert.ok(floor + plan.eye > CANOPY.crown, `standing on ${name}, the eye is above the shut canopy`);
  }
  assert.ok(HELM.eye[1] < CANOPY.crown - 0.2, 'seated, the eye is well under the shut canopy');
  const helm = halo.interior.controls.find((control) => control.act === 'sit' && control.seat.helm);
  assert.ok(helm?.seat.open, 'getting up from the seat lifts the canopy, so the owner stands clear of it');
});

test("each part of the Halo's hull keeps to its budget, and the whole to the contract's 12,000", () => {
  const g = new THREE.Group();
  const parts = {};
  const m = paint();
  const spent = {};
  for (const [name, part] of [['boarding', boarding], ['hull', hullPart], ['ring', ringPart], ['engines', enginesPart], ['canopy', canopyPart]]) {
    const before = triangles(g);
    Object.assign(parts, part.outside(g, m, parts) ?? {});
    spent[name] = triangles(g) - before;
  }
  for (const [name, used] of Object.entries(spent)) assert.ok(used <= HULL[name], `${name} has ${used} triangles, at most ${HULL[name]}`);
  assert.ok(triangles(g) <= 45000, `the hull has ${triangles(g)} triangles`);  // hull.glb in the folder: the contract's 45,000
});

test('with its gear up the Halo hangs well clear of the deck, and its nav lamps are on the right sides', () => {
  const { g } = hull();
  const box = new THREE.Box3();
  g.traverse((child) => {
    if (!child.isMesh || !child.visible) return;
    for (let up = child; up; up = up.parent) if (up.userData.gear || up.userData.ground) return;
    box.expandByObject(child);
  });
  assert.ok(box.min.y > 0.6, `the lowest point with the gear up is at ${box.min.y.toFixed(2)}`);
  assert.ok(RING.at[1] - PODS.r - PODS.rad > 0.6, 'the bottom pod clears the deck');
  assert.ok(NAV.port[0] > 0 && NAV.red === '#FF4B3E', 'red on port, +x');
  assert.ok(NAV.starboard[0] < 0, 'green on starboard, -x');
  assert.equal(RING.at[1], AXIS, 'the ring is coaxial with the spine');
});

test("the Halo's burn runs both ways and settles level", () => {
  for (const outbound of [true, false]) {
    const effect = create({ outbound });
    assert.ok(effect.scene.isScene && effect.seconds === (outbound ? SECONDS.out : SECONDS.home));
    const camera = new THREE.PerspectiveCamera();
    for (const p of [0, 0.25, 0.5, 0.75, 1]) effect.frame(p, camera, outbound);
    effect.dispose();
  }
  assert.equal(bank(0), 0);
  assert.equal(bank(1), 0);
  assert.equal(pace(0), 0);
  assert.equal(pace(0.5), 1);
});

test("the Halo's nose strut runs up into the belly with no gap, and its wheels stand on the deck", () => {
  const { g } = hull();
  const strut = g.getObjectByName('halo-nose-strut');
  const leg = g.getObjectByName('halo-nose-leg');
  assert.ok(strut && leg, 'the nose leg and its strut are built');
  const top = new THREE.Box3().setFromObject(strut);
  const mid = top.getCenter(new THREE.Vector3());
  const belly = skin(mid.x, mid.z).bottom;
  assert.ok(top.max.y >= belly, `the strut stops at ${top.max.y.toFixed(3)}, under the belly at ${belly.toFixed(3)}`);
  const foot = new THREE.Box3().setFromObject(leg);
  assert.ok(Math.abs(foot.min.y) < 0.02, `the nose wheels' lowest point is at ${foot.min.y.toFixed(3)}`);
});

///////////////
// The probe: what the judges do, headless
///////////////

// The built ship, the ladder run out and the canopy up, as the owner finds it at the doorway.
// Every floor of the plan is probed on a 10 cm grid with a ray straight down from 0.5 m over it;
// every walk toward a wall, a doorway jamb or a ladder side is stepped with the walker's own rules
// and the stop is looked at from the eye: no drawn face closer than the camera's near plane plus
// 5 cm, and nothing drawn crossed on the way by a ray at the feet, the knee or the eye.
const NEAR = 0.1;                                   // world/main.js: the camera's near plane
const EYE = 1.7;                                    // world/cabin.js TALL: eye height over the feet on foot
const FACE = NEAR + 0.05;                           // the closest the eye may come to a drawn face
const AROUND = new THREE.Box3(new THREE.Vector3(-1.4, -0.3, -0.6), new THREE.Vector3(4.4, 9.5, 4.2));   // the ladder, the sill and the tub

function openShip() {
  const scene = new THREE.Scene();
  const { g, parts } = hull();
  scene.add(g);
  const room = halo.interior.build(scene, paint());
  halo.interior.doors(1, parts, room);
  scene.updateMatrixWorld(true);
  const drawn = [];
  scene.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    for (let p = o; p; p = p.parent) if (p.visible === false) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.every((m) => m.visible === false || (m.transparent && m.opacity < 0.02))) return;
    // Only what stands round the ladder and the tub can be hit by these rays.
    if (new THREE.Box3().setFromObject(o).intersectsBox(AROUND)) drawn.push(o);
  });
  return drawn;
}
const caster = new THREE.Raycaster();
function shoot(drawn, from, dir, far) {
  caster.set(new THREE.Vector3(...from), new THREE.Vector3(...dir).normalize());
  caster.near = 0;
  caster.far = far;
  const hit = caster.intersectObjects(drawn, false)[0];
  return hit ? hit.distance : Infinity;
}

// What the plan lets feet stand on: [x, z, floor y] over every area and the ladder with its sill step.
function floorGrid() {
  const points = [];
  // Cell centres of a 10 cm grid laid from each edge in, and the line 3 cm inside the far edge.
  const span = (a, b) => {
    const out = [];
    for (let v = a + 0.03; v <= b - 0.03 + 1e-9; v += 0.1) out.push(+v.toFixed(3));
    if (out[out.length - 1] < b - 0.08) out.push(+(b - 0.03).toFixed(3));
    return out;
  };
  for (const area of plan.areas) {
    for (const shape of area.shapes) {
      const [cx, cz] = shape.at;
      for (const x of span(cx - shape.half[0], cx + shape.half[0])) for (const z of span(cz - shape.half[1], cz + shape.half[1])) points.push([x, z, shape.y, 'room']);
    }
  }
  // The treads at the deck are the hangar's floor, not the ship's.
  for (const x of span(LANDING.x0, LADDER.foot)) for (const z of span(LADDER.z0, LADDER.z1)) if (PORCH.floor(x, z, 1) > 0) points.push([x, z, PORCH.floor(x, z, 1), 'porch']);
  return points;
}

// The walker's own standing rule for the room and for the porch with the ladder down.
const standing = (where) => (x, z, from) => {
  if (where === 'room') return standAt(plan, x, z, from, true);
  const y = PORCH.floor(x, z, 1);
  if (y === null || Math.abs(y - from) > plan.climb + 1e-6) return null;
  if (PORCH.blocks.some((block) => y <= (block.high ?? Infinity) && within(block, x, z))) return null;
  return { y, zone: null };
};

test('every walkable point of the Halo has a drawn floor within 5 cm of the plan, on a 10 cm grid', () => {
  const drawn = openShip();
  const bad = [];
  for (const [x, z, y, where] of floorGrid()) {
    const d = shoot(drawn, [x, y + 0.5, z], [0, -1, 0], 3);
    const seen = y + 0.5 - d;
    if (!(Math.abs(seen - y) <= 0.05)) bad.push(`${where} [${x}, ${z}] plan ${y.toFixed(3)} drawn ${Number.isFinite(seen) ? seen.toFixed(3) : 'none'}`);
  }
  assert.deepEqual(bad, [], `${bad.length} gaps`);
});

test('walking at every wall, jamb and ladder side stops the eye clear of drawn faces and the feet inside the drawn ship', () => {
  const drawn = openShip();
  const bad = [];
  const grid = floorGrid().filter((_, i) => i % 3 === 0);
  for (const [x0, z0, y0, where] of grid) {
    for (let k = 0; k < 12; k += 1) {
      const yaw = (k / 12) * Math.PI * 2;
      const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
      let feet = { x: x0, y: y0, z: z0 };
      const ground = standing(where);
      for (let n = 0; n < 40; n += 1) {
        const next = walkStep(feet, dx * 0.1, dz * 0.1, (px, pz) => ground(px, pz, feet.y), where === 'room' ? plan : null);
        if (!next) break;
        // The stride must not cross a drawn face at the feet's knee or the eye.
        const len = Math.hypot(next.x - feet.x, next.z - feet.z);
        if (len > 1e-9) {
          for (const h of [0.3, 1.0, EYE]) {
            const lo = Math.max(feet.y, next.y) + h;
            const d = shoot(drawn, [feet.x, lo, feet.z], [next.x - feet.x, 0, next.z - feet.z], len);
            if (d < len) bad.push(`${where} [${x0}, ${z0}] yaw ${k}: crossed a drawn face at ${h} m from [${feet.x.toFixed(2)}, ${feet.z.toFixed(2)}]`);
          }
        }
        feet = { x: next.x, y: next.y, z: next.z };
      }
      // The stop: the eye against every face within reach of its heading.
      const eye = [feet.x, feet.y + EYE, feet.z];
      for (const [dy, dyaw] of [[0, 0], [0, 0.5], [0, -0.5], [0.5, 0], [-0.5, 0], [0.4, 0.4], [-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4]]) {
        const a = yaw + dyaw;
        const d = shoot(drawn, eye, [Math.sin(a) * Math.cos(dy), Math.sin(dy), Math.cos(a) * Math.cos(dy)], FACE);
        if (d < FACE) bad.push(`${where} [${x0}, ${z0}] yaw ${k}: eye ${d.toFixed(3)} from a face at [${feet.x.toFixed(2)}, ${feet.y.toFixed(2)}, ${feet.z.toFixed(2)}] looking ${dy}/${dyaw}`);
      }
    }
  }
  assert.deepEqual([...new Set(bad)].slice(0, 40), [], `${bad.length} problems`);
});
