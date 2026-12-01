// The Bebop's core tests, for what plan.js, kit.js, gate.js and bebop.js own: the floor plan's joins
// and stairs, the way aboard up the dock stair and in through the hangar gate, how the bridge's helm
// and its three panes line up with the hull, the gate jump, the controls, and that nothing draws on
// chance or the clock. Each part's own behaviour and its drawn rooms are tested in that part's own
// file (hull.test.mjs, hangar.test.mjs, bridge.test.mjs, living.test.mjs), the drawn rooms with the
// checks in testroom.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { missedJoins } from '../testkit.mjs';
import { standAt, reachable } from '../../floorplan.js';
import { createCabin } from '../../cabin.js';
import { buildShip } from '../index.js';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const here = path.dirname(fileURLToPath(import.meta.url));
const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: bebop } = await import('../bebop.js');
const hull = await import('./hull.js');
const plan = await import('./plan.js');
const jump = await import('./gate.js');
const { swordfishLaunch } = await import('./hangar.js');

const PLAN = bebop.interior.plan;
const near = (a, b, tolerance) => a.every((v, i) => Math.abs(v - b[i]) <= tolerance);
const paint = () => kit(hull.ACCENT, hull.PAINT);
const L = plan.LAYOUT;
const LL = plan.LIVING_LAYOUT;  // the living room as built: the kitchen to starboard, the gallery stair at the pit's aft wall

// Strides from `from` to `to` along one line, each `step` long, the level carried by `level(x, z)`.
function strides(name, plan_, from, to, level, step = 0.15) {
  const joins = [];
  const n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / step);
  for (let i = 0; i < n; i += 1) {
    const a = [from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n];
    const b = [from[0] + ((to[0] - from[0]) * (i + 1)) / n, from[1] + ((to[1] - from[1]) * (i + 1)) / n];
    joins.push([`${name} at ${a.map((v) => v.toFixed(2)).join(', ')}`, plan_, level(...a), a, b]);
  }
  return joins;
}

///////////////
// The floor plan
///////////////

test('a stride crosses every join of the plan both ways: the gate, the catwalk stair, the landing and the bridge door, the pathway, the kitchen door, the airlock door, and both living-room stairs', () => {
  const S = L.stair;
  const sx = (S.x[0] + S.x[1]) / 2;
  const GS = LL.galleryStair;
  const gz = (GS.z[0] + GS.z[1]) / 2 - 0.05;
  const BD = L.bridgeDoor;
  const joins = [
    ['through the gate into the hangar', PLAN, plan.HANGAR, [0, -0.1], [0, -0.6]],
    ['out through the gate onto the sill', PLAN, plan.HANGAR, [0, -0.6], [0, 0.3]],
    ...strides('up the catwalk stair', PLAN, [sx, S.foot - 0.3], [sx, S.head + 0.3], (_, z) => (z < S.foot ? plan.HANGAR : plan.catwalkY(z))),
    ['from the catwalk onto the landing', PLAN, plan.BRIDGE, [4.45, -5.0], [3.9, -5.0]],
    ['across the landing to the bridge door', PLAN, plan.BRIDGE, [3.3, BD.at[1]], [2.85, BD.at[1]]],
    ['through the bridge door', PLAN, plan.BRIDGE, [2.85, BD.at[1]], [2.2, BD.at[1]]],
    ['from the hangar into the pathway', PLAN, plan.HANGAR, [0, -19.4], [0, -19.8]],
    ['along the pathway', PLAN, plan.PLATFORM, [0, -19.8], [0, -24.0]],
    ['from the pathway onto the platform', PLAN, plan.PLATFORM, [0, -29.9], [0, -30.6]],
    ['from the pathway to the kitchen door', PLAN, plan.PLATFORM, [0, LL.kitchenDoor.z], [-1.2, LL.kitchenDoor.z]],
    ['through the kitchen door', PLAN, plan.PLATFORM, [-1.2, LL.kitchenDoor.z], [-2.4, LL.kitchenDoor.z]],
    ['from the hangar to the airlock door', PLAN, plan.HANGAR, [L.airlockDoor.at[0], -19.0], [L.airlockDoor.at[0], -19.9]],
    ['through the airlock door', PLAN, plan.HANGAR, [L.airlockDoor.at[0], -19.9], [L.airlockDoor.at[0], -20.6]],
    ...strides('down the living-room steps', PLAN, [(L.livingStair.x[0] + L.livingStair.x[1]) / 2, L.livingStair.top + 0.3], [(L.livingStair.x[0] + L.livingStair.x[1]) / 2, L.livingStair.foot - 0.3], (_, z) => plan.livingStairY(Math.max(z, L.livingStair.foot))),
    ...strides('up the gallery stair', PLAN, [GS.foot - 0.4, gz], [GS.head + 0.6, gz], (x) => (x < GS.foot ? plan.LOUNGE : Math.min(plan.GALLERY, plan.galleryStairY(x)))),
  ];
  assert.deepEqual(missedJoins(joins), []);
});

test('the sill has a fixed floor on both sides of the shutter', () => {
  assert.equal(standAt(PLAN, 0, -0.1, 0)?.y, plan.HANGAR);
  assert.equal(plan.PORCH.floor(0, plan.FACE_Z - 0.1, 0), plan.DECK);
});

test('the moving shutter blocks below head clearance and waits for feet on either side of the sill', (t) => {
  const keys = new Map();
  const document = globalThis.document;
  const window = globalThis.window;
  t.after(() => {
    globalThis.document = document;
    globalThis.window = window;
  });
  globalThis.document = { ...document, documentElement: { addEventListener() {} }, addEventListener() {} };
  globalThis.window = { addEventListener(name, listener) { keys.set(name, listener); } };
  const scene = new THREE.Scene();
  const craft = buildShip('bebop');
  scene.add(craft);
  const camera = new THREE.PerspectiveCamera(62, 1.6, 0.05, 1000);
  const cabin = createCabin({
    canvas: { addEventListener() {} },
    camera, scene, sorties: { craft: () => ({ craft }) }, shade: { style: {} },
    onSeated() {}, busy: () => false, typing: () => false,
  });
  let seconds = 0;
  const tick = (dt) => cabin.tick(dt, seconds += dt);
  const step = () => {
    keys.get('keydown')({ code: 'KeyW' });
    tick(0.045);
    keys.get('keyup')({ code: 'KeyW' });
  };
  const slatBottom = () => {
    const mesh = cabin.scene().getObjectByName('bebop-gate-slats');
    const matrix = new THREE.Matrix4();
    mesh.geometry.computeBoundingBox();
    mesh.getMatrixAt(0, matrix);
    return mesh.geometry.boundingBox.clone().applyMatrix4(matrix).min.y;
  };
  assert.ok(cabin.enter('bebop'));
  tick(0.2);
  assert.ok(cabin.goTo([0, 0, -0.52], Math.PI));
  cabin.doors(true);
  tick(1.6 * 0.601);
  assert.ok(slatBottom() < 3.4, 'the shutter still overlaps the eye at the sill');
  step();
  assert.deepEqual(cabin.report().feet, [0, 0, -0.52], 'the moving shutter blocks the step');

  tick(0.24);
  assert.ok(slatBottom() > 3.55, 'the bottom slat has cleared the standing camera');
  const hullBottom = new THREE.Box3().setFromObject(craft.userData.parts.gate.userData.slats[0]).min.y;
  assert.ok(Math.abs(slatBottom() - (hullBottom - plan.DECK) * plan.GROW) < 0.015, 'the two shutters rise together');
  assert.ok(cabin.goTo([0, 0, -0.08], Math.PI));
  const open = cabin.report().ajar;
  cabin.doors(false);
  tick(0.65);
  assert.equal(cabin.report().ajar, open, 'the gate waits while the inside sill is occupied');
  step();
  assert.equal(cabin.where(), 'porch');
  assert.equal(cabin.report().feet[1], plan.DECK);
  assert.equal(cabin.report().ajar, open, 'the gate also waits just outside the sill');
  for (let i = 0; i < 4; i += 1) step();
  tick(1.6);
  assert.equal(cabin.report().ajar, 0, 'the pending close completes after the sill clears');
});

test('the Swordfish preview clears the open shutter before climbing back over the head', () => {
  const { root, frame } = swordfishLaunch(new THREE.Group());
  const { half, high } = L.gate;
  const corner = new THREE.Vector3();
  let crossing = 0;
  for (let i = 30; i <= 55; i += 1) {
    frame(i / 100);
    root.updateMatrixWorld(true);
    root.traverseVisible((mesh) => {
      if (!mesh.isMesh) return;
      const pos = mesh.geometry.attributes.position;
      for (let k = 0; k < pos.count; k += 1) {
        corner.fromBufferAttribute(pos, k).applyMatrix4(mesh.matrixWorld);
        if (Math.abs(corner.z) > 0.66) continue;
        crossing += 1;
        assert.ok(Math.abs(corner.x) < half && corner.y >= 0 && corner.y < high, 'the craft fits under the canopy');
      }
    });
  }
  assert.ok(crossing > 0);
  frame(0.99);
  const overhead = new THREE.Box3().setFromObject(root, true);
  assert.ok(overhead.min.z < 0 && overhead.max.z > -8, 'the craft passes back over the head');
  assert.ok(overhead.min.y > 8.1, 'the hull clears the bridge roof');
});

test('every area is walked to from inside the gate and back, and every area holds its spawn and anchors on its own floor', () => {
  const walked = reachable(PLAN, [0, plan.HANGAR, -0.6]);
  for (const area of PLAN.areas) {
    assert.ok(walked.reached(...area.spawn.at), `${area.id} is reached`);
    for (const [name, anchor] of Object.entries({ spawn: area.spawn, ...(area.anchors ?? {}) })) {
      const at = standAt(PLAN, anchor.at[0], anchor.at[2], anchor.at[1]);
      assert.equal(at?.area, area.id, `${area.id} ${name} stands in its area`);
      assert.ok(Math.abs(at.y - anchor.at[1]) < 1e-9, `${area.id} ${name} on its floor`);
    }
  }
});

test('every step of every stair, the dock stair outside among them, is no higher than a step the feet take, and each ends on its floor', () => {
  const S = L.stair;
  const LS = L.livingStair;
  const GS = L.galleryStair;
  for (const [rise, from, to, ends] of [
    [plan.catwalkY, S.foot, S.head, plan.BRIDGE],
    [plan.livingStairY, LS.top, LS.foot, plan.LOUNGE],
    [plan.galleryStairY, GS.foot, GS.head, plan.GALLERY],
    [plan.dockY, plan.DOCK.foot, plan.DOCK.head, plan.DECK],
  ]) {
    let was = rise(from);
    for (let i = 1; i <= 400; i += 1) {
      const y = rise(from + ((to - from) * i) / 400);
      assert.ok(Math.abs(y - was) <= 0.3 + 1e-9, `a step of ${(y - was).toFixed(3)} m`);
      was = y;
    }
    assert.ok(Math.abs(was - ends) < 1e-9, `ends at ${was}`);
  }
  assert.equal(plan.dockY(plan.DOCK.foot), 0);
});

test('the porch floor covers the dock stair, its platform, the flight deck and the fixed sill', () => {
  const { floor } = plan.PORCH;
  const mid = (plan.DOCK.x[0] + plan.DOCK.x[1]) / 2;
  for (let z = plan.DOCK.head + 0.01; z <= plan.DOCK.foot; z += 0.1) assert.ok(Math.abs(floor(mid, z) - plan.dockY(z)) < 1e-9);
  assert.equal(floor(4.0, 4.5), plan.DECK);
  assert.equal(floor(0, 8.0), plan.DECK);
  assert.equal(floor(0, plan.FACE_Z - 0.1, 0), plan.DECK);
  assert.equal(floor(0, plan.FACE_Z - 0.1, 1), plan.DECK);
  assert.equal(floor(plan.GATE.half - 0.05, plan.FACE_Z - 0.1, 1), null, 'the porch does not admit feet into the hangar jamb');
  assert.equal(floor(0, 0), null);
  assert.equal(floor(0, -10.5), null);
  assert.equal(floor(plan.NACELLES.x, -7.0), null);
  assert.equal(floor(plan.PORCH.stand[0], plan.PORCH.stand[2]), 0);
  // The straight way up from where the owner stands to the gate goes over the dock and the deck, never
  // across bare ground beside the hull or under it.
  const [sx, , sz] = plan.PORCH.stand;
  const [gx, , gz] = plan.SILL;
  let climbed = false;
  for (let k = 0; k <= 200; k += 1) {
    const [x, z] = [sx + ((gx - sx) * k) / 200, sz + ((gz - sz) * k) / 200];
    const y = floor(x, z, 1);
    if (y > 0) climbed = true;
    if (climbed) assert.ok(y > 0, `the way up drops to the ground at [${x.toFixed(2)}, ${z.toFixed(2)}]`);
  }
});

test('the room is the hull grown by GROW about the gate sill, and the bridge sits in the crown of the hangar vault', () => {
  assert.ok(near(plan.toRoom(plan.SILL), [0, 0, 0], 1e-9));
  assert.ok(near(plan.toShip([0, 2, -4]), [0, plan.DECK + 2 / plan.GROW, plan.FACE_Z - 4 / plan.GROW], 1e-9));
  // The bridge's floor clears the gate's opening and its roof stays inside the hangar's vault.
  assert.ok(plan.BRIDGE > plan.THRESHOLD.high * plan.GROW);
  const V = L.hangar;
  const out = V.x[1] * Math.max(0, 1 - (L.bridge.roof / V.rise) ** V.power) ** (1 / V.power);
  assert.ok(out >= L.bridge.x[1], `the vault is ${out.toFixed(2)} m out at the bridge's roof`);
  assert.ok(L.hangar.rise > L.bridge.roof);
});

///////////////
// The helm and the panes
///////////////

test("Jet's seat is 1.2 m over the bridge floor, mapped to the hull seat, and the ship's seat is the helm", () => {
  assert.ok(Math.abs(plan.HELM.eye[1] - plan.BRIDGE - 1.2) < 1e-9);
  assert.ok(near(plan.toRoom(plan.HULL_SEAT.eye), plan.HELM.eye, 1e-9));
  assert.deepEqual(bebop.seat.eye, plan.HELM.eye);
  assert.deepEqual(bebop.hullSeat.eye, plan.HULL_SEAT.eye);
  assert.ok(standAt(PLAN, plan.HELM.eye[0], plan.HELM.eye[2], plan.BRIDGE), 'the seated eye is over the floor');
  for (const [dx, dz] of [[0, 0.2], [0, -0.2], [0.2, 0], [-0.2, 0]]) assert.equal(standAt(PLAN, plan.HELM.eye[0] + dx, plan.HELM.eye[2] + dz, plan.BRIDGE), null, 'the seat round the eye is not walked into');
  assert.equal(standAt(PLAN, plan.HELM.stand[0], plan.HELM.stand[2], plan.BRIDGE)?.area, 'bridge');
});

test("the bridge's three panes stand on the bay's plan, each from sill to head, leaning back, and map to the hull's", () => {
  assert.equal(plan.PANES.length, 3);
  plan.PANES.forEach((pane, i) => {
    const [a, b, c, d] = pane;
    assert.ok(near([a[0], a[2]], plan.BAY.corners[i], 1e-9) && near([b[0], b[2]], plan.BAY.corners[i + 1], 1e-9));
    for (const p of [a, b]) assert.equal(p[1], plan.BAY.sill);
    for (const p of [c, d]) assert.equal(p[1], plan.BAY.head);
    // Leaning back: the head is further into the room than the sill, from the middle of the bridge.
    const sill = Math.hypot((a[0] + b[0]) / 2, (a[2] + b[2]) / 2 + 3);
    const head = Math.hypot((c[0] + d[0]) / 2, (c[2] + d[2]) / 2 + 3);
    assert.ok(head < sill);
    for (const corner of pane) {
      assert.ok(plan.HULL_PANES[i].some((point) => near(plan.toRoom(point), corner, 1e-9)));
    }
  });
  // From the seated eye, each pane's middle lies ahead of the eye.
  for (const pane of plan.PANES) {
    const middle = [0, 1, 2].map((d) => pane.reduce((sum, corner) => sum + corner[d], 0) / 4);
    assert.ok(middle[2] > plan.HELM.eye[2]);
  }
});

///////////////
// The gate jump
///////////////

// A moment of the gate film going out, given in tenths of its first ten seconds (the arrival runs on after).
const at = (q) => (q * 10) / jump.SECONDS.out;

test('the gate jump is still before the gate is closed on, flashes going in and coming out, and is calm among the stars after', () => {
  for (let p = 0; p < at(0.08); p += 0.01) {
    const s = jump.stage(p);
    assert.equal(s.approach, 0);
    assert.equal(s.tunnel, 0);
    assert.equal(s.flash, 0);
    assert.equal(s.stars, 1);
  }
  assert.ok(jump.stage(at(0.316)).flash > 0.85);
  // In the lane: the streaks at full and the stars faint behind them (frame 41).
  assert.ok(jump.stage(at(0.6)).tunnel === 1 && jump.stage(at(0.6)).stars > 0.2 && jump.stage(at(0.6)).stars < 0.5);
  assert.ok(jump.stage(at(0.845)).flash > 0.4);
  for (let p = at(0.88); p <= 1; p += 0.01) {
    const s = jump.stage(p);
    assert.equal(s.tunnel, 0);
    assert.equal(s.flash, 0);
    assert.equal(s.stars, 1);
  }
  for (let p = 0; p <= 1; p += 0.01) assert.ok(jump.shine(p).amount >= 0 && jump.shine(p).amount <= 1);
});

test('the gate jump draws the same for the same p every time, within its triangle budget', () => {
  const read = (effect, p) => {
    effect.frame(p, null, true);
    const out = [];
    effect.scene.traverse((child) => {
      if (!child.material) return;
      out.push(child.visible, child.position.toArray().join(), child.material.opacity ?? 0);
      for (const [name, u] of Object.entries(child.material.uniforms ?? {})) out.push(name, u.value);
    });
    return JSON.stringify(out);
  };
  const a = jump.create({ outbound: true });
  const b = jump.create({ outbound: true });
  for (const p of [0.9, 0.1, 0.33, 0.6, 0.845]) assert.equal(read(a, p), read(b, p));
  let triangles = 0;
  a.scene.traverse((child) => {
    if (child.isMesh) triangles += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  assert.ok(triangles <= 12000 * 2, `${triangles} triangles`);
  assert.equal(a.seconds, jump.SECONDS.out);
  a.dispose();
  b.dispose();
});

test('the exit gate opens dead ahead as a white disc, and the entry gate has its lane of beacons', () => {
  const effect = jump.create({ outbound: true });
  effect.frame(at(0.83), null, true);
  const groups = effect.scene.children[0].children.filter((child) => child.isGroup);
  const [entry, exit] = groups;
  assert.equal(exit.position.x, 0);
  assert.equal(exit.position.y, 0);
  assert.ok(exit.visible);
  const sheen = exit.children.find((child) => child.material?.uniforms?.white);
  assert.equal(sheen.material.uniforms.white.value, 1);
  assert.ok(sheen.material.uniforms.glow.value > 0.5);
  assert.equal(entry.children.length, exit.children.length + 1);
  effect.dispose();
});

test('the exit flash peaks while the disc is still framed and sends stronger light into the room than the lane', () => {
  const peak = jump.stage(at(0.845));
  assert.ok(peak.exit > 180 && peak.exit < 240, 'the exit core leaves room for rays inside the bridge glazing');
  assert.ok(peak.burst > 0.9 && jump.stage(at(0.87)).burst === 0);
  assert.ok(jump.shine(at(0.845)).amount > jump.shine(at(0.6)).amount);
  assert.ok(jump.shine(at(0.845)).flash > 0.9);

  const scene = new THREE.Scene();
  const room = bebop.interior.build(scene, paint());
  const light = scene.getObjectByProperty('isDirectionalLight', true);
  const effect = bebop.interior.flight.create();
  assert.equal(light.visible, false);
  room.gateLight(jump.shine(at(0.6)));
  const lane = light.intensity;
  bebop.idle(0, {}, null, room, { phase: 'jump' });
  effect.frame(at(0.845));
  assert.ok(light.visible && light.intensity > lane);
  const layer = effect.scene.children[0];
  const exit = layer.children.filter((child) => child.isGroup)[1];
  const wash = layer.children.find((child) => child.geometry?.type === 'SphereGeometry');
  const core = exit.children.find((child) => child.material?.uniforms?.white);
  const rays = layer.children.find((child) => child.material?.uniforms?.burst);
  const angle = 2 * Math.atan(core.geometry.parameters.radius * exit.scale.x / -exit.position.z);
  assert.ok(exit.visible && angle > 0.55 && angle < 0.74, 'the exit disc spans roughly 32–42 degrees at peak');
  assert.ok(rays.visible && rays.scale.x / (core.geometry.parameters.radius * exit.scale.x) < 10, 'the ray field fits around the exit core');
  assert.ok(wash.visible && wash.material.opacity > 0.15 && wash.material.opacity < 0.45, 'the wash leaves the disc and rays distinct');
  effect.frame(at(0.88));
  assert.equal(exit.scale.x, 1);
  assert.equal(wash.visible, false);
  effect.dispose();
  assert.equal(light.visible, false);
});

test('the four engine cores sit behind the exhaust mouths and leave a dark throat around them', () => {
  const { nozzles } = buildShip('bebop').userData.parts;
  assert.equal(nozzles.cores.length, 4);
  for (const [i, core] of nozzles.cores.entries()) {
    const beam = nozzles.beams[i];
    const { r } = plan.NOZZLES[i % plan.NOZZLES.length];
    assert.ok(core.position.z - beam.position.z >= r * 0.95);
    core.geometry.computeBoundingBox();
    assert.ok(core.geometry.boundingBox.max.x < r * 0.7);
  }
});

///////////////
// The controls
///////////////

test('every control names a part the room builds, the helm, the way out and the way home are on the bridge, and the bridge has its three panes', () => {
  const scene = new THREE.Scene();
  bebop.interior.build(scene, paint());
  for (const control of bebop.interior.controls) assert.ok(scene.getObjectByName(control.part), `${control.id} names ${control.part}`);
  const zoneOf = (name) => {
    let at = scene.getObjectByName(name);
    while (at && !at.userData.zone) at = at.parent;
    return at?.userData.zone;
  };
  for (const act of ['sit', 'depart', 'home']) assert.equal(zoneOf(bebop.interior.controls.find((control) => control.act === act && (act !== 'sit' || control.seat?.helm)).part), 'bridge');
  let panes = 0;
  scene.traverse((child) => {
    if (child.isMesh && child.userData.outside === 'window') panes += 1;
  });
  assert.equal(panes, plan.PANES.length);
});

test('each part keeps to its budget, each zone to the sum of its areas, and the lamps to their areas', () => {
  const scene = new THREE.Scene();
  bebop.interior.build(scene, paint());
  for (const [part, used] of Object.entries(scene.userData.spent)) assert.ok(used <= plan.BUDGET[part], `${part} uses ${used} of ${plan.BUDGET[part]}`);
  for (const zone of scene.children.filter((child) => child.userData.zone)) {
    const areas = PLAN.areas.filter((area) => (area.zone ?? area.id) === zone.userData.zone);
    let lamps = 0;
    zone.traverse((child) => {
      if (child.isPointLight || child.isSpotLight) lamps += 1;
    });
    assert.ok(lamps <= areas.reduce((sum, area) => sum + area.lights, 0), `${zone.userData.zone} has ${lamps} lamps`);
  }
});

test('nothing in the folder draws on chance or the clock', () => {
  const files = [path.join(here, '..', 'bebop.js'), ...readdirSync(here).filter((name) => name.endsWith('.js')).map((name) => path.join(here, name))];
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    assert.ok(!/Math\.random|Date\.now|new Date|performance\.now/.test(source), path.basename(file));
  }
});

///////////////
// The drawn ship against the plan, every area at once
///////////////

// The probe the judges run, over every walkable polygon of the plan: a ray straight down from 0.5 m
// over each 10 cm point (doorways and stair heads among them) meets a drawn floor within 5 cm of the
// plan's height; and walking at every wall, rail and doorway jamb keeps the eye at least the camera's
// near plane (0.1) and 5 cm clear of every drawn face, never lets the feet through a wall into undrawn
// space. The parts test their own rooms in their own files; this is the whole of it.
const { floorsDrawn, clearOfWalls, wallStarts, inBand, HANGAR_BANDS } = await import('./testroom.mjs');
test('a floor is drawn under every walkable point of every area, within 5 cm of the plan', () => assert.deepEqual(floorsDrawn(), []));
// Walking at the walls, an area at a time, and the hangar a band at a time: together every area.
test('the hangar bands take in every start of the hangar wall walk exactly once', () => {
  const starts = wallStarts(['hangar']);
  const perBand = HANGAR_BANDS.map(([, band]) => starts.filter(([, z]) => inBand(z, band)).length);
  for (const [x, z] of starts) assert.equal(HANGAR_BANDS.filter(([, band]) => inBand(z, band)).length, 1, `start [${x}, ${z}] lies in one band`);
  assert.equal(perBand.reduce((sum, n) => sum + n, 0), starts.length);
  assert.ok(perBand.every((n) => n > 0), `every band walks from a start: ${perBand.join(', ')}`);
});
for (const [where, band] of HANGAR_BANDS) {
  test(`walking at every wall and doorway jamb of the hangar ${where} keeps the eye 15 cm clear of what is drawn and the feet in drawn space`, () => assert.deepEqual(clearOfWalls(['hangar'], band), []));
}
for (const area of PLAN.areas.filter((each) => each.id !== 'hangar')) {
  const name = area.id === 'living' ? 'living room' : area.id;
  test(`walking at every wall and doorway jamb of the ${name} keeps the eye 15 cm clear of what is drawn and the feet in drawn space`, () => assert.deepEqual(clearOfWalls([area.id]), []));
}
