// Checks on the jump on foot aboard (cabin.js): Space lifts the eye the deck's jump at the room's
// measure, 1.7 / 2.3 of it (about 0.9 m up and 0.7 s in the air), the same at 30, 60 and 144
// frames a second and after a frame of no length; once a press; only on foot, never seated,
// carried, beamed, with a control or a box holding the keyboard, a panel open or a flight's skip
// holding Space; the feet walk on below it as they would without it; and the head stops at what
// is drawn over it, in rooms of different heights (the Ranger's cabin, whose plan gives its
// headroom, the Ebon Hawk's corridor, the Anvil's bay), and coming in through a doorway.
//
//   node --test world/cabin-jump.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { boardShip } from './cabinkit.mjs';

const { THREE } = await import('../storyboard/rig.js');

const TALL = 1.7;                                   // the eye on foot aboard (cabin.js)
const SHARE = TALL / 2.3;                           // of the deck's eye (bowl.js EYE)
const LEAP = 7 * SHARE;                             // the deck's figures (walker.js) at the room's measure
const FALL = 20 * SHARE;
const APEX = LEAP * LEAP / (2 * FALL);              // about 0.905 m
const AIRTIME = 2 * LEAP / FALL;                    // 0.7 s
const CROWN = 0.15;                                 // the top of the head over the eye (walker.js)

// Board `id` standing in `area` (an area of its plan, 'porch', or null for where boarding puts
// the owner), the view settled. Each test stows the ship again, so its listeners stop answering.
function aboard(id, area = null, more = {}) {
  const kit = boardShip(id, { area: area === 'porch' ? 'porch' : null, ...more });
  if (area && area !== 'porch') assert.ok(kit.cabin.goTo(area), `${id} has no area ${area}`);
  kit.run(0.2);
  return kit;
}
const leave = (kit) => kit.cabin.stow();
// Press Space: whether it was taken.
const space = (kit, more = {}) => kit.send('keydown', 'Space', more);
// Frames of `dt` until the eye is back on the floor: the most it rose over standing height, and
// for how long it was up.
function flight(kit, dt, most = 3) {
  const feet = kit.cabin.drive.feet;
  let top = 0;
  for (let t = dt; t <= most + 1e-9; t += dt) {
    kit.run(dt, dt);
    top = Math.max(top, kit.cabin.hop());
    if (kit.cabin.hop() === 0) return { top, air: t, eye: kit.camera.position.y - feet.y };
  }
  return { top, air: Infinity, eye: kit.camera.position.y - feet.y };
}
// What is drawn straight over the eye, as the page draws it: metres up from `at` to the first
// face, either side of it, or Infinity. The room's scene in a room, the hangar's on the porch.
function overhead(kit, at, far = 5) {
  const root = kit.cabin.scene() ?? kit.scene;
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse((child) => {
    if (!child.isMesh || child.isSprite) return;
    for (let up = child; up && up !== root; up = up.parent) if (!up.visible && !up.userData.zone) return;
    if (![].concat(child.material).some((material) => material.visible !== false && material.blending !== THREE.AdditiveBlending)) return;
    meshes.push(child);
  });
  const sides = meshes.map((mesh) => [].concat(mesh.material).map((material) => material.side));
  for (const mesh of meshes) for (const material of [].concat(mesh.material)) material.side = THREE.DoubleSide;
  const ray = new THREE.Raycaster(at.clone(), new THREE.Vector3(0, 1, 0), 0, far);
  const hit = ray.intersectObjects(meshes, false)[0];
  meshes.forEach((mesh, i) => [].concat(mesh.material).forEach((material, j) => (material.side = sides[i][j])));
  return hit ? hit.distance : Infinity;
}

test('a jump aboard rises 0.9 m and is back on the floor in 0.7 s at 30, 60 and 144 frames a second', () => {
  for (const hz of [30, 60, 144]) {
    const kit = aboard('tardis', 'console');
    const stood = kit.camera.position.y - kit.cabin.drive.feet.y;
    assert.ok(space(kit), `${hz} Hz: Space was not taken`);
    const { top, air, eye } = flight(kit, 1 / hz);
    assert.ok(Math.abs(top - APEX) / APEX < 0.03, `${hz} Hz: the eye rose ${top.toFixed(3)} m, not ${APEX.toFixed(3)} m`);
    assert.ok(Math.abs(air - AIRTIME) / AIRTIME < 0.03, `${hz} Hz: ${air.toFixed(3)} s in the air, not ${AIRTIME} s`);
    assert.equal(eye, stood, `${hz} Hz: the eye did not come down exactly to standing height`);
    leave(kit);
  }
});

test('a frame of no length just after the press does not end the jump before it starts', () => {
  for (const zeros of [1, 2]) {
    const kit = aboard('tardis', 'console');
    assert.ok(space(kit));
    for (let i = 0; i < zeros; i += 1) kit.cabin.tick(0, kit.cabin.drive.t);
    const { top, air } = flight(kit, 1 / 60);
    assert.ok(Math.abs(top - APEX) / APEX < 0.03, `after ${zeros} empty frame(s) the eye rose ${top.toFixed(3)} m`);
    assert.ok(Math.abs(air - AIRTIME) / AIRTIME < 0.03, `after ${zeros} empty frame(s) ${air.toFixed(3)} s in the air`);
    leave(kit);
  }
});

test('on the porch outside the doors the jump is the same', () => {
  const kit = aboard('tardis', 'porch');
  assert.equal(kit.cabin.where(), 'porch');
  assert.ok(space(kit));
  const { top, air } = flight(kit, 1 / 60);
  assert.ok(Math.abs(top - APEX) / APEX < 0.03, `the eye rose ${top.toFixed(3)} m`);
  assert.ok(Math.abs(air - AIRTIME) / AIRTIME < 0.03, `${air.toFixed(3)} s in the air`);
  leave(kit);
});

test('one jump a press: a held key does not jump again, nor a press in the air', () => {
  const kit = aboard('tardis', 'console');
  assert.ok(space(kit));
  let again = 0;
  for (let i = 0; i < 20; i += 1) {
    kit.run(1 / 60, 1 / 60);
    if (space(kit, { repeat: true })) again += 1;
  }
  assert.ok(kit.cabin.hop() > 0, 'the owner should still be in the air');
  if (space(kit)) again += 1;
  assert.equal(again, 0, 'a held key or a press in the air jumped again');
  flight(kit, 1 / 60);
  for (let i = 0; i < 20; i += 1) {
    assert.equal(space(kit, { repeat: true }), false, 'a key held from before the landing jumped again');
    kit.run(1 / 60, 1 / 60);
    assert.equal(kit.cabin.hop(), 0);
  }
  kit.send('keyup', 'Space');
  assert.ok(space(kit), 'a fresh press on the floor did not jump');
  leave(kit);
});

test('no jump, and Space left alone, when the owner is not simply on foot or something else has the key', () => {
  const refused = (what, kit, more = {}) => {
    const before = kit.camera.position.y;
    assert.equal(space(kit, more), false, `Space was cancelled though no jump was taken: ${what}`);
    kit.run(0.2, 1 / 60);
    assert.equal(kit.cabin.hop(), 0, `the owner jumped: ${what}`);
    return before;
  };
  let kit = aboard('tardis', 'console');
  refused('a button has the keyboard', kit, { target: { tagName: 'BUTTON' } });
  refused('a text box has the keyboard', kit, { target: { tagName: 'INPUT' } });
  refused('Ctrl is held', kit, { ctrlKey: true });
  // A ladder: working it carries the owner, and Space does nothing on the way.
  assert.ok(kit.cabin.press('ladder-down'), 'the TARDIS\'s ladder did not work');
  assert.ok(kit.cabin.carried(), 'the ladder did not carry the owner');
  refused('on a ladder', kit);
  kit.until(() => !kit.cabin.carried(), 5);
  // The dip to the helm carries the owner too.
  assert.ok(kit.cabin.toHelm(), 'the TARDIS did not take the owner to its console');
  refused('carried to the helm', kit);
  leave(kit);
  // Seated.
  kit = aboard('falcon', null);
  kit.cabin.toHelm();
  kit.until(() => !!kit.cabin.sitting(), 3);
  assert.ok(kit.cabin.sitting(), 'the owner did not sit at the Falcon\'s helm');
  refused('seated at the helm', kit);
  leave(kit);
  // Beamed: on the room's pad, working it.
  kit = aboard('enterprise', null);
  kit.until(() => !kit.cabin.beaming(), 3);
  assert.ok(kit.cabin.beam(), 'the Enterprise did not beam from its pad');
  refused('beaming', kit);
  leave(kit);
  // A panel holding the keyboard, a flight holding Space, the view handed to the flight.
  kit = aboard('tardis', 'console', { busy: () => true });
  refused('a panel has the keyboard', kit);
  leave(kit);
  kit = aboard('tardis', 'console', { spoken: () => true });
  refused('a flight\'s skip has Space', kit);
  leave(kit);
  kit = aboard('tardis', 'console');
  kit.cabin.steer(false);
  refused('the flight has the view', kit);
  leave(kit);
});

test('the feet walk on below a jump exactly as they would without it', () => {
  const walks = [false, true].map((jump) => {
    const kit = aboard('tardis', 'console');
    const feet = kit.cabin.drive.feet;
    feet.yaw += Math.PI;                            // away from the console, across the floor
    kit.send('keydown', 'KeyW');
    if (jump) assert.ok(space(kit));
    const track = [];
    for (let i = 0; i < 40; i += 1) {
      kit.run(1 / 60, 1 / 60);
      track.push([feet.x, feet.y, feet.z]);
    }
    kit.send('keyup', 'KeyW');
    leave(kit);
    return track;
  });
  assert.ok(Math.hypot(walks[0][39][0] - walks[0][0][0], walks[0][39][2] - walks[0][0][2]) > 1, 'the owner did not walk');
  assert.deepEqual(walks[1], walks[0]);
});

// Rooms of different heights, each lower than a whole jump: the head comes up against what is
// drawn over it and goes no further.
const LOW = [
  ['ranger', 'cabin'],
  ['ebonhawk', 'corridor'],
  ['anvil', 'bay'],
];
for (const [id, area] of LOW) {
  test(`in the ${id}'s ${area} the head stops at what is over it`, () => {
    const kit = aboard(id, area);
    const up = overhead(kit, kit.camera.position);
    assert.ok(up < APEX + CROWN, `the ${id}'s ${area} is not lower than a whole jump (${up.toFixed(2)} m over the eye)`);
    assert.ok(space(kit), `Space was not taken in the ${id}'s ${area}`);
    const { top } = flight(kit, 1 / 60);
    assert.ok(top + CROWN <= up + 1e-6, `the head rose ${(top + CROWN).toFixed(3)} m over the eye, through what is ${up.toFixed(3)} m over it`);
    assert.ok(top + CROWN > up - 0.02, `the head stopped ${(up - top - CROWN).toFixed(3)} m short of what is over it`);
    const plan = kit.cabin.scene().userData.floorplan ?? kit.spec.interior.plan;
    const own = plan.areas.find((entry) => entry.id === area)?.headroom;
    if (own) assert.ok(TALL + top + CROWN <= own + 0.01, `the head rose to ${(TALL + top + CROWN).toFixed(2)} m, over the plan's own headroom of ${own} m`);
    leave(kit);
  });
}

test('where the head already meets what is over it (the Milano\'s tube) there is no jump', () => {
  const kit = aboard('milano', 'tube');
  assert.ok(overhead(kit, kit.camera.position) < CROWN, 'the Milano\'s tube is higher than a head');
  assert.equal(space(kit), false);
  kit.run(0.2, 1 / 60);
  assert.equal(kit.cabin.hop(), 0);
  leave(kit);
});

// Doorways lower than a jump: the Heron's (1.95 m), the Planet Express ship's (1.95 m, at the head
// of its stair) and Slave I's (2.1 m).
for (const id of ['heron', 'planetexpress', 'slave1']) {
  test(`jumping in through the ${id}'s doorway from the porch, the head never goes through anything drawn over it`, () => {
    const kit = aboard(id, 'porch');
    const { threshold } = kit.spec.interior.plan;
    const out = threshold.out ?? 0;
    const feet = kit.cabin.drive.feet;
    kit.cabin.doors(true);
    kit.run(3);
    // From a step and a half before the sill, straight in, with one jump at the start: in the air
    // the feet wait under the lintel's edge until the head is low enough, and then go on in.
    assert.ok(kit.walkTo([threshold.ship[0] + Math.sin(out) * 1.5, threshold.ship[2] + Math.cos(out) * 1.5], { tol: 0.1 }), `the owner could not walk up to the ${id}'s doorway`);
    const into = [threshold.ship[0] - Math.sin(out), threshold.ship[2] - Math.cos(out)];
    kit.send('keydown', 'KeyW');
    let jumps = 0;
    let worst = -Infinity;
    let near = Infinity;                            // how near the head came to what is over it
    for (let i = 0; i < 600 && kit.cabin.where() === 'porch'; i += 1) {
      if (i === 0 && space(kit)) jumps += 1;
      feet.yaw = Math.atan2(-(into[0] - feet.x), -(into[1] - feet.z));
      kit.run(1 / 60, 1 / 60);
      const hop = kit.cabin.hop();
      if (hop > 0 && kit.cabin.where() === 'porch') {
        const stood = kit.camera.position.clone().setY(kit.camera.position.y - hop);
        const up = overhead(kit, stood, 3);
        worst = Math.max(worst, hop + CROWN - up);
        near = Math.min(near, up - hop - CROWN);
      }
    }
    kit.send('keyup', 'KeyW');
    assert.equal(kit.cabin.where(), 'room', `the owner never got in through the ${id}'s doorway`);
    assert.equal(jumps, 1, 'the owner did not jump at the start');
    assert.ok(near < 0.1, `the head never came near the ${id}'s lintel (${near.toFixed(2)} m)`);
    assert.ok(worst <= 1e-6, `the head went ${worst.toFixed(3)} m into what is over it`);
    leave(kit);
  });
}
