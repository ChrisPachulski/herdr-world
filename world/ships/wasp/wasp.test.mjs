// The Wasp's own tests: its floor joins, the ladder and the porch, the way the doors move the
// canopy, the engines dark on the berth and lit in flight, the lamps on the right sides, and the
// burn outside the windows.
//
//   node --test world/ships/wasp/wasp.test.mjs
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

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { standAt, walkStep } = await import('../../floorplan.js');
const { missedJoins } = await import('../testkit.mjs');
const { default: wasp } = await import('../wasp.js');
const { SILL, SEAT_PAN, WALK_Y, LADDER, LANDING, ladderY, OPEN, HINGE, PORCH, THRESHOLD, HELM, LAMPS, STAND, SEATED, BUBBLE } = await import('./plan.js');
const { stages, ABOARD } = await import('./boarding.js');
const { level, travelled, SECONDS } = await import('./burn.js');

const plan = wasp.interior.plan;
const built = () => {
  const g = new THREE.Group();
  const parts = wasp.build(g, kit(wasp.accent, wasp.paint));
  return { g, parts };
};

test('a stride crosses each floor join of the Wasp in both directions', () => {
  assert.deepEqual(missedJoins([
    ['sill down onto the wing walk', plan, SILL, [0.88, 0.24], [0.88, 0.10]],
    ['wing walk out to the port engine', plan, WALK_Y, [1.95, -0.353], [2.30, -0.231]],
  ]), []);
});

// The way down into the seat runs under the canopy's rail, walkable only with the canopy up: the
// same stride both ways as missedJoins takes, with the doors open.
test('with the canopy up, a stride crosses from the sill down the console step to the seat pan and back', () => {
  const missed = [];
  for (const [name, level, a, b] of [['sill to console step', SILL, [0.75, 0.50], [0.40, 0.50]], ['console step to seat pan', 1.36, [0.30, 0.50], [0.15, 0.50]]]) {
    for (const [[x, z], [tx, tz]] of [[a, b], [b, a]]) {
      const start = standAt(plan, x, z, level, true);
      const end = standAt(plan, tx, tz, level, true);
      const feet = start && end && walkStep({ x, y: start.y, z }, tx - x, tz - z, (px, pz) => standAt(plan, px, pz, start.y, true), plan);
      if (!feet || Math.hypot(feet.x - tx, feet.y - end.y, feet.z - tz) > 1e-6) missed.push([name, tx, tz]);
    }
  }
  assert.deepEqual(missed, []);
});

test('the seat pan is one step down from the sill and the wing walk one step down from it, inside the climb', () => {
  assert.ok(SILL - SEAT_PAN <= plan.climb && SILL - SEAT_PAN > 0.3);
  assert.ok(SILL - WALK_Y <= plan.climb && SILL - WALK_Y > 0.1);
  const seated = standAt(plan, HELM.eye[0], HELM.eye[2], HELM.eye[1] - 0.8, true);
  assert.ok(seated && HELM.eye[1] - seated.y >= 0.8 && HELM.eye[1] - seated.y <= 1.6, 'the seated eye is 0.8 to 1.6 m over the seat pan');
});

test('the ladder climbs from the deck to the sill in even steps the feet can take, and its head is the doorway\'s floor', () => {
  let last = 0;
  for (let x = LADDER.foot - 0.01; x > LANDING.x0; x -= 0.02) {
    const y = ladderY(x);
    assert.ok(y - last <= plan.climb + 1e-9 && y >= last, `step at x ${x.toFixed(2)}`);
    last = y;
  }
  assert.equal(ladderY(LANDING.x0 + 0.05), SILL);
  assert.equal(PORCH.floor(THRESHOLD.ship[0] + 0.1, THRESHOLD.ship[2], 0), SILL);
  assert.equal(PORCH.floor(LADDER.foot + 0.3, THRESHOLD.ship[2], 0), 0);
  assert.ok(LADDER.risers >= 4 && LADDER.risers <= 5 && LADDER.rise <= plan.climb);
});

test('the ladder is on the port side, the pilot\'s left (+x), and the doorway faces out over it', () => {
  assert.ok(LADDER.foot > 0 && LANDING.x0 > 0 && THRESHOLD.ship[0] > 0);
  assert.ok(Math.abs(THRESHOLD.out - Math.PI / 2) < 1e-9);
  assert.ok(LADDER.z0 >= THRESHOLD.ship[2] - THRESHOLD.half && LADDER.z1 <= THRESHOLD.ship[2] + THRESHOLD.half, 'the ladder lies within the doorway\'s span');
});

test('the step from the sill onto the wing walk lies beside the doorway, not through it', () => {
  const walk = plan.areas.find((area) => area.id === 'wingwalk');
  const front = Math.max(...walk.shapes[0].points.map(([, z]) => z));
  assert.ok(front <= THRESHOLD.ship[2] - THRESHOLD.half - 0.05, `the wing walk's front edge ${front} is aft of the doorway's span`);
});

test('the doors leave the canopy shut at rest, open it to its full swing, and swing the room\'s canopy with it', () => {
  const { parts } = built();
  const room = { cockpit: { canopy: new THREE.Group() } };
  wasp.interior.doors(1, parts, room);
  assert.ok(Math.abs(parts.canopy.rotation.x + OPEN) < 1e-9);
  assert.ok(Math.abs(room.cockpit.canopy.rotation.x + OPEN) < 1e-9);
  wasp.interior.doors(0, parts, room);
  assert.ok(Math.abs(parts.canopy.rotation.x) < 1e-9);
  assert.ok(Math.abs(room.cockpit.canopy.rotation.x) < 1e-9);
  assert.deepEqual(stages(0), { release: 0, latches: 0, canopy: 0 });
  const early = stages(0.15);
  assert.ok(early.release > 0.5 && early.canopy === 0, 'the release is pulled before the canopy moves');
  assert.deepEqual(HINGE.length, 3);
});

test('the engines are cold and dark on the berth, glow with the master on, and burn through the lift', () => {
  assert.equal(level({ phase: 'docked' }, false), 0);
  assert.ok(level({ phase: 'docked' }, true) > 0 && level({ phase: 'docked' }, true) < 0.1);
  assert.ok(level({ phase: 'lift', flight: 0.1 }) < level({ phase: 'lift', flight: 0.9 }));
  assert.equal(level({ phase: 'jump' }), 1);
  const { parts } = built();
  wasp.idle(0, parts, {}, { cockpit: { master: false } }, { phase: 'docked', t: 0 });
  for (const p of parts.plumes) assert.ok(!p.core.visible && !p.sheath.visible && p.diamonds.every((d) => !d.visible));
  wasp.idle(1, parts, {}, { cockpit: { master: true } }, { phase: 'lift', flight: 1, t: 1 });
  for (const p of parts.plumes) assert.ok(p.core.visible && p.sheath.visible && p.diamonds.some((d) => d.visible));
});

test('the navigation lamps are red to port (the pilot\'s left, +x) and green to starboard', () => {
  assert.ok(LAMPS.port.at[0] > 0 && LAMPS.starboard.at[0] < 0);
  const red = new THREE.Color(LAMPS.port.color);
  const green = new THREE.Color(LAMPS.starboard.color);
  assert.ok(red.r > red.g && green.g > green.r);
});

test('the burn outside the windows runs from rest to rest, both ways, and cleans up after itself', () => {
  for (const outbound of [true, false]) {
    const effect = wasp.interior.flight.create({ credits: [], title: 'Somewhere', outbound });
    assert.equal(effect.seconds, outbound ? SECONDS.out : SECONDS.home);
    const eye = new THREE.PerspectiveCamera();
    for (const p of [0, 0.25, 0.5, 0.75, 1]) effect.frame(p, eye, outbound);
    assert.ok(effect.scene.getObjectByName('wasp-standin'));
    effect.dispose();
  }
  let last = -1;
  for (let p = 0; p <= 1; p += 0.05) {
    const now = travelled(p, SECONDS.out);
    assert.ok(now >= last);
    last = now;
  }
});

test('boarding runs on from the ladder\'s foot into the helm seat with no stop, at a walk\'s comfort', () => {
  assert.equal(plan.porch.aboard, ABOARD);
  assert.equal(wasp.interior.controls.find((control) => control.act === 'sit').seat, ABOARD.seat);
  assert.ok(ABOARD.seat.helm && ABOARD.seat.open);
  const near = (a, b) => assert.ok(Math.hypot(...a.map((v, i) => v - b[i])) < 1e-6, `${a} is ${b}`);
  near(ABOARD.frame(0).at, PORCH.stand);
  near(ABOARD.frame(0).look, PORCH.look);
  assert.ok(!ABOARD.frame(0).room && ABOARD.frame(ABOARD.seconds).room, 'the room is drawn from the sill on');
  near(ABOARD.frame(ABOARD.seconds).at, SEATED.eye);
  near(ABOARD.frame(ABOARD.seconds).look, SEATED.look);
  const step = 1 / 30;
  const ahead = ({ at, look }) => new THREE.Vector3(...look).sub(new THREE.Vector3(...at)).normalize();
  let still = 0;
  for (let t = 0; t < ABOARD.seconds - step; t += step) {
    const [a, b] = [ABOARD.frame(t), ABOARD.frame(t + step)];
    const pace = Math.hypot(...a.at.map((v, i) => v - b.at[i])) / step;
    const swing = THREE.MathUtils.radToDeg(ahead(a).angleTo(ahead(b))) / step;
    assert.ok(pace <= 3, `the eye moves at ${pace.toFixed(1)} m/s at ${t.toFixed(2)} s`);
    assert.ok(swing <= 70, `the view swings at ${swing.toFixed(0)} degrees a second at ${t.toFixed(2)} s`);
    if (t > 0.3 && t < ABOARD.seconds - 0.4) still = pace < 0.1 ? still + step : 0;
    assert.ok(still < 0.2, `the climb pauses at ${t.toFixed(2)} s`);
  }
});

// Boarding sets the owner down just inside unless the ship names an area; with the canopy shut the
// only floor inside is the seat pan, where the standing eye is above the shut canopy's crown.
test('F boards straight into the helm seat, never standing in the tub under the shut canopy', () => {
  assert.equal(wasp.interior.boardingArea?.([0, 0, 0]), 'helm');
  assert.ok(SEAT_PAN + plan.eye > Math.max(...BUBBLE.map(([, , sill, crown]) => sill + crown)), 'standing on the seat pan, the eye is above the shut canopy');
  assert.ok(ABOARD.seat.helm, 'the seat boarded into is the helm');
});

test('getting up stands the owner on the sill, clear of the canopy as it swings', () => {
  assert.ok(standAt(plan, STAND[0], STAND[2], STAND[1], true));
  assert.ok(STAND[0] < THRESHOLD.ship[0], 'inboard of the doorway, so a step to port goes out through it');
  const eye = [STAND[0], STAND[1] + plan.eye, STAND[2]];
  const point = new THREE.Vector3();
  for (const [z, half, sill, crown] of BUBBLE) {
    for (let i = 0; i <= 12; i += 1) {
      const a = (i / 12) * Math.PI;
      for (let k = 0; k <= 20; k += 1) {
        point.set(half * Math.cos(a), sill + crown * Math.sin(a) - HINGE[1], z - HINGE[2]).applyAxisAngle(new THREE.Vector3(1, 0, 0), (-OPEN * k) / 20);
        const gap = Math.hypot(point.x - eye[0], point.y + HINGE[1] - eye[1], point.z + HINGE[2] - eye[2]);
        assert.ok(gap >= 0.15, `the canopy passes ${gap.toFixed(2)} m from the eye`);
      }
    }
  }
});

// ---- the probe: what the owner stands on and walks up against is drawn ----
// The hull and the room, built as the page draws them (the room is the hull's own frame: scale 1,
// no turn), and every drawn triangle in world space.
const NEAR = 0.1;                                   // the camera's near plane (world/main.js)
const drawn = (shut) => {
  const { g, parts } = built();
  const scene = new THREE.Scene();
  const inner = wasp.interior.build(scene, kit(wasp.accent, wasp.paint));
  wasp.interior.doors(shut ? 0 : 1, parts, inner);
  const all = new THREE.Group();
  all.add(g, scene);
  all.updateMatrixWorld(true);
  const meshes = [];
  all.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    for (let at = o; at; at = at.parent) if (at.visible === false) return;
    const mats = [o.material].flat();
    if (mats.every((mat) => mat.visible === false || mat.colorWrite === false || (mat.transparent && mat.opacity === 0))) return;   // depth masks and pick boxes draw nothing
    if (o.userData.outside === 'window') return;       // the picture of the outside, not a face
    meshes.push(o);
  });
  return { all, meshes };
};
// The nearest drawn face to a point, by triangle; boxes shut out the meshes too far to matter.
function nearest(meshes, p, reach) {
  const tri = new THREE.Triangle();
  const hit = new THREE.Vector3();
  let best = Infinity;
  for (const mesh of meshes) {
    if (!mesh.userData.box) mesh.userData.box = new THREE.Box3().setFromObject(mesh);
    if (mesh.userData.box.distanceToPoint(p) > Math.min(reach, best)) continue;
    const pos = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    const count = index ? index.count : pos.count;
    for (let i = 0; i < count; i += 3) {
      for (const [k, v] of [[0, tri.a], [1, tri.b], [2, tri.c]]) v.fromBufferAttribute(pos, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld);
      tri.closestPointToPoint(p, hit);
      best = Math.min(best, hit.distanceTo(p));
    }
  }
  return best;
}
const levels = (x, z, open) => [SILL, SEAT_PAN, WALK_Y].map((level) => standAt(plan, x, z, level, open)).filter(Boolean).map((f) => f.y).filter((y, i, all) => all.indexOf(y) === i);
const gridOf = (open) => {
  const points = [];
  for (let x = -0.3; x <= 3.2; x += 0.1) {
    for (let z = -1.1; z <= 1.2; z += 0.1) for (const y of levels(x, z, open)) points.push([x, z, y]);
  }
  return points;
};

for (const [name, shut] of [['shut', true], ['open', false]]) {
  test(`a ray straight down from half a metre over every walkable point finds the drawn floor, canopy ${name}`, () => {
    const { meshes } = drawn(shut);
    const caster = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 3);
    const lost = [];
    for (const [x, z, y] of gridOf(!shut)) {
      caster.set(new THREE.Vector3(x, y + 0.5, z), new THREE.Vector3(0, -1, 0));
      const first = caster.intersectObjects(meshes, false)[0];
      if (!first || Math.abs(first.point.y - y) > 0.05) lost.push(`${x.toFixed(1)},${z.toFixed(1)} at ${y}: ${first ? first.point.y.toFixed(2) : 'nothing'}`);
    }
    assert.deepEqual(lost, []);
  });

  test(`walking at every wall and jamb stops the eye clear of every drawn face and the feet on drawn floor, canopy ${name}`, () => {
    const { meshes } = drawn(shut);
    const caster = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 3);
    const stops = new Map();
    for (const [x, z, y] of gridOf(!shut)) {
      for (let a = 0; a < 8; a += 1) {
        const dx = Math.sin((a * Math.PI) / 4) * 0.05;
        const dz = Math.cos((a * Math.PI) / 4) * 0.05;
        let feet = { x, y, z };
        for (let n = 0; n < 80; n += 1) {
          const next = walkStep(feet, dx, dz, (px, pz) => standAt(plan, px, pz, feet.y, !shut), plan);
          if (!next || Math.hypot(next.x - feet.x, next.z - feet.z) < 1e-4) break;
          feet = next;
        }
        stops.set(`${feet.x.toFixed(2)},${feet.y.toFixed(2)},${feet.z.toFixed(2)}`, feet);
      }
    }
    const close = [];
    const bare = [];
    for (const feet of stops.values()) {
      const eye = new THREE.Vector3(feet.x, feet.y + plan.eye, feet.z);
      const gap = nearest(meshes, eye, NEAR + 0.05);
      if (gap < NEAR + 0.05) close.push(`${feet.x.toFixed(2)},${feet.y.toFixed(2)},${feet.z.toFixed(2)} eye ${gap.toFixed(3)} m from a face`);
      caster.set(new THREE.Vector3(feet.x, feet.y + 0.5, feet.z), new THREE.Vector3(0, -1, 0));
      const first = caster.intersectObjects(meshes, false)[0];
      if (!first || Math.abs(first.point.y - feet.y) > 0.05) bare.push(`${feet.x.toFixed(2)},${feet.z.toFixed(2)} at ${feet.y}`);
    }
    assert.deepEqual(close, [], 'the eye comes within the near plane and 5 cm of a drawn face');
    assert.deepEqual(bare, [], 'the feet stop with no drawn floor under them');
  });
}
