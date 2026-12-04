// Checks on the jump (walker.js): Space lifts the eye about 1.2 m and has it back on the floor in
// 0.7 s, the same at 30, 60 and 144 frames a second; once a press, from the floor only, and only
// while the owner walks freely with nothing else holding the key; the feet walk on below it as
// they would without it; it comes down on the floor as it is by then, one that rose or fell
// under it included; and the head keeps under what is over it.
//
//   node --test world/jump.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// The walker listens on the window and the document. Here stand-ins that do nothing, as in
// world/walker.test.mjs.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
const heard = { keydown: [], keyup: [] };          // the window's key listeners, to press keys with
const listen = (type, fn) => heard[type]?.push(fn);
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), addEventListener() {}, pointerLockElement: null };
globalThis.window = { addEventListener: listen };
globalThis.HTMLTextAreaElement = class {};
globalThis.HTMLInputElement = class {};
const { THREE } = await import('../storyboard/rig.js');
const { EYE } = await import('./bowl.js');
const { createWalker } = await import('./walker.js');

const LEAP = 7;                                     // the figures the jump is held to
const FALL = 20;
const APEX = LEAP * LEAP / (2 * FALL);              // 1.225 m
const AIRTIME = 2 * LEAP / FALL;                    // 0.7 s
const CROWN = 0.15;                                 // walker.js: the head over the eye
const LINTEL = 2.9;                                 // a doorway's height, as bowl.js DOOR_H

// A floor 100 m square, level where z is over 0 and rising 0.3 m a metre toward -z (a ramp),
// with a doorway's lintel over the strip -0.9 < x < 0.9 at the far side of it, z 20 to 22.
const lintel = { kind: 'rect', at: [0, 21], half: [0.9, 1], turn: 0, low: LINTEL, high: 6 };
const floor = { kind: 'rect', at: [0, 0], half: [50, 50], floor: (x, z) => (z < 0 ? -z * 0.3 : 0) };
const plan = { climb: 0.7, eye: EYE, areas: [{ id: 'floor', zone: 'floor', shapes: [floor], blocks: [], overhead: [lintel] }], doorways: [] };

// A walker on that floor, standing at (x, z) facing -z. `busy` and `spoken` as main.js gives them.
function owner({ at = [0, 30], busy = () => false, spoken = () => false } = {}) {
  heard.keydown.length = 0;
  heard.keyup.length = 0;
  const camera = new THREE.PerspectiveCamera(70, 1.6, 0.1, 2000);
  const walker = createWalker(camera, { addEventListener() {} }, busy, () => plan, () => true, () => [], spoken);
  walker.go(new THREE.Vector3(at[0], 0, at[1]), new THREE.Vector3(at[0], EYE, at[1] - 10), 0);
  walker.update(1 / 60);
  return { walker, camera };
}
// Press a key: whether the page's own action for it was cancelled.
function press(code, more = {}) {
  let cancelled = false;
  for (const fn of heard.keydown) fn({ code, target: null, repeat: false, preventDefault: () => (cancelled = true), ...more });
  return cancelled;
}
const lift = (code) => heard.keyup.forEach((fn) => fn({ code }));
// Run frames of `dt` until the eye is back on the floor or `most` seconds pass: the highest the
// eye rose over walking height, and how long it was off the floor.
function flight(walker, camera, dt, most = 2) {
  let top = 0;
  for (let t = dt; t <= most + 1e-9; t += dt) {
    walker.update(dt);
    top = Math.max(top, camera.position.y - walker.feet.y - EYE);
    if (walker.hop() === 0) return { top, air: t };
  }
  return { top, air: Infinity };
}

test('a jump rises about 1.2 m and is back on the floor in 0.7 s at 30, 60 and 144 frames a second', () => {
  for (const hz of [30, 60, 144]) {
    const { walker, camera } = owner();
    assert.ok(press('Space'), `${hz} Hz: Space was not taken for a jump`);
    const { top, air } = flight(walker, camera, 1 / hz);
    assert.ok(Math.abs(top - APEX) / APEX < 0.03, `${hz} Hz: the eye rose ${top.toFixed(3)} m, not ${APEX} m`);
    assert.ok(Math.abs(air - AIRTIME) / AIRTIME < 0.03, `${hz} Hz: the eye was ${air.toFixed(3)} s in the air, not ${AIRTIME} s`);
    assert.equal(camera.position.y, walker.feet.y + EYE, `${hz} Hz: the eye did not come down exactly to walking height`);
  }
});

test('a frame as long as the world ever takes (0.05 s) still lands the jump on time and on the floor', () => {
  const { walker, camera } = owner();
  press('Space');
  const { top, air } = flight(walker, camera, 0.05);
  assert.ok(Math.abs(top - APEX) / APEX < 0.03, `the eye rose ${top.toFixed(3)} m`);
  assert.ok(Math.abs(air - AIRTIME) / AIRTIME < 0.08, `the eye was ${air.toFixed(3)} s in the air`);
  assert.equal(camera.position.y, walker.feet.y + EYE);
});

test('one jump a press: a held key does not jump again, nor a press in the air', () => {
  const { walker, camera } = owner();
  assert.ok(press('Space'));
  let again = 0;
  for (let i = 0; i < 30; i += 1) {
    walker.update(1 / 60);
    if (press('Space', { repeat: true })) again += 1;  // the key held down: the browser's repeats
  }
  assert.ok(walker.hop() > 0, 'the owner should still be in the air');
  if (press('Space')) again += 1;                   // pressed again in the air: no double jump
  assert.equal(again, 0, 'a held key or a press in the air was taken for another jump');
  const { air } = flight(walker, camera, 1 / 60);
  assert.ok(air < 1, 'the owner did not come down');
  for (let i = 0; i < 30; i += 1) {
    assert.equal(press('Space', { repeat: true }), false, 'a key held from before the landing jumped again');
    walker.update(1 / 60);
    assert.equal(walker.hop(), 0);
  }
  lift('Space');
  assert.ok(press('Space'), 'a fresh press on the floor did not jump');
});

test('no jump while a box, button or control has the keyboard, the walker is not the owner\'s, the towing takes Space, or a glide or lookout is under way', () => {
  const cases = [
    ['a text box has the keyboard', () => owner(), { target: new HTMLInputElement() }],
    ['a reply box has the keyboard', () => owner(), { target: new HTMLTextAreaElement() }],
    ['a button has the keyboard (an answer, say)', () => owner(), { target: { tagName: 'BUTTON' } }],
    ['a window, seat or helm holds the owner (busy)', () => owner({ busy: () => true }), {}],
    ['the droids are towing, and Space skips it', () => owner({ spoken: () => true }), {}],
    ['Ctrl is held', () => owner(), { ctrlKey: true }],
    ['a glide is under way', () => {
      const made = owner();
      made.walker.go(new THREE.Vector3(0, 0, 10), new THREE.Vector3(0, EYE, 0));
      made.walker.update(1 / 60);
      return made;
    }, {}],
    ['the owner stands on a lookout', () => {
      const made = owner();
      made.walker.go(new THREE.Vector3(0, 0, 30), new THREE.Vector3(0, EYE, 0), 0, 6);
      made.walker.update(1 / 60);
      return made;
    }, {}],
  ];
  for (const [what, make, more] of cases) {
    const { walker, camera } = make();
    const before = camera.position.y;
    assert.equal(press('Space', more), false, `Space was cancelled though no jump is taken when ${what}`);
    for (let i = 0; i < 10; i += 1) walker.update(1 / 60);
    assert.equal(walker.hop(), 0, `the owner jumped when ${what}`);
    if (!what.startsWith('a glide')) assert.ok(camera.position.y <= before + 1e-9, `the eye rose when ${what}`);
  }
});

test('the feet walk on below a jump exactly as they would without it', () => {
  const walks = [false, true].map((jump) => {
    const { walker } = owner({ at: [0, 40] });
    press('KeyW');
    if (jump) assert.ok(press('Space'));
    const track = [];
    for (let i = 0; i < 60; i += 1) {
      walker.update(1 / 60);
      track.push([walker.feet.x, walker.feet.y, walker.feet.z]);
    }
    lift('KeyW');
    return track;
  });
  assert.deepEqual(walks[1], walks[0]);
});

test('a jump up a ramp comes down on the ramp where the feet are by then, sooner than on the level, without a jump in the eye', () => {
  const { walker, camera } = owner({ at: [0, 0] });
  press('KeyW');
  press('Space');
  let last = camera.position.y;
  let worst = 0;
  let frames = 0;
  while (frames < 120 && (frames === 0 || walker.hop() > 0)) {
    walker.update(1 / 60);
    worst = Math.max(worst, Math.abs(camera.position.y - last));
    last = camera.position.y;
    frames += 1;
  }
  lift('KeyW');
  assert.ok(walker.feet.y > 1, `the feet were not up the ramp (${walker.feet.y.toFixed(2)} m)`);
  assert.ok(frames / 60 > 0.4 && frames / 60 < AIRTIME, `the jump up the ramp lasted ${(frames / 60).toFixed(3)} s`);
  assert.ok(worst < (LEAP + 3) / 60, `the eye moved ${worst.toFixed(3)} m in one frame`);
  for (let i = 0; i < 120; i += 1) walker.update(1 / 60);
  assert.equal(camera.position.y, walker.feet.y + EYE, 'the eye did not settle at walking height on the ramp');
});

test('a floor that rises or falls under a jump is landed on as it is then, without a jump in the eye', () => {
  for (const by of [0.8, -0.8]) {
    const { walker, camera } = owner();
    press('Space');
    for (let i = 0; i < 12; i += 1) walker.update(1 / 60);
    walker.feet.y += by;                            // a lift under the owner moves while they are in the air
    let last = camera.position.y;
    let worst = 0;
    let frames = 0;
    while (frames < 240 && walker.hop() > 0) {
      walker.update(1 / 60);
      worst = Math.max(worst, Math.abs(camera.position.y - last));
      last = camera.position.y;
      frames += 1;
    }
    assert.ok(walker.hop() === 0, `a floor moved ${by} m: the owner never came down`);
    assert.ok(worst < (LEAP + 6) / 60, `a floor moved ${by} m: the eye moved ${worst.toFixed(3)} m in one frame`);
    for (let i = 0; i < 120; i += 1) walker.update(1 / 60);
    assert.equal(camera.position.y, walker.feet.y + EYE, `a floor moved ${by} m: the eye did not settle at walking height over it`);
  }
});

test('under a doorway\'s lintel the head meets it, and in the air the owner does not go in under it', () => {
  const inside = (x, z) => Math.abs(x - lintel.at[0]) <= lintel.half[0] && Math.abs(z - lintel.at[1]) <= lintel.half[1];
  // Standing in the doorway: the jump is cut short at the lintel.
  {
    const { walker, camera } = owner({ at: [0, 21] });
    assert.ok(press('Space'));
    const { top } = flight(walker, camera, 1 / 60);
    assert.ok(top > 0.3, `the hop in the doorway was only ${top.toFixed(3)} m`);
    assert.ok(EYE + top + CROWN <= LINTEL + 1e-9, `the head rose to ${(EYE + top + CROWN).toFixed(3)} m under a ${LINTEL} m lintel`);
    assert.equal(camera.position.y, walker.feet.y + EYE);
  }
  // Walking at it from the room: in the air the feet wait at its edge until the head is low enough,
  // then go on through.
  {
    const { walker, camera } = owner({ at: [0, 24] });
    press('KeyW');
    press('Space');
    let through = false;
    for (let i = 0; i < 120; i += 1) {
      walker.update(1 / 60);
      if (inside(walker.feet.x, walker.feet.z)) assert.ok(camera.position.y + CROWN <= LINTEL + 1e-9, `the head was at ${(camera.position.y + CROWN).toFixed(3)} m under the lintel`);
      if (walker.feet.z < lintel.at[1] - lintel.half[1]) through = true;
    }
    lift('KeyW');
    assert.ok(through, 'the owner never got through the doorway');
  }
});

test('a frame of no length just after the press (the key heard after the frame\'s own time) does not end the jump before it starts', () => {
  for (const hz of [30, 60, 144]) {
    for (const zeros of [1, 2]) {
      const { walker, camera } = owner();
      assert.ok(press('Space'));
      for (let i = 0; i < zeros; i += 1) walker.update(0);
      assert.ok(walker.hop() > 0 || camera.position.y === walker.feet.y + EYE, 'the eye moved in a frame of no length');
      const { top, air } = flight(walker, camera, 1 / hz);
      assert.ok(Math.abs(top - APEX) / APEX < 0.03, `${hz} Hz after ${zeros} empty frame(s): the eye rose ${top.toFixed(3)} m, not ${APEX} m`);
      assert.ok(Math.abs(air - AIRTIME) / AIRTIME < 0.03, `${hz} Hz after ${zeros} empty frame(s): the eye was ${air.toFixed(3)} s in the air, not ${AIRTIME} s`);
      assert.equal(camera.position.y, walker.feet.y + EYE);
    }
  }
});
