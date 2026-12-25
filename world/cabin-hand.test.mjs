// Checks on a small thing held up before the eye (cabin.js drive.hand) and on one that is worn (drive.worn): the
// view draws in on it and out again, the arrows turn it and not the owner, Space and F work it, Esc puts
// it back and does nothing else, the feet still walk, and what steers the view elsewhere puts it back.
//
//   node --test world/cabin-hand.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { boardShip } from './cabinkit.mjs';

function holding() {
  const kit = boardShip('tardis', { area: null });
  kit.cabin.goTo('console');
  kit.run(4);
  const { drive } = kit.cabin;
  const did = { clicks: 0, turned: [0, 0], back: 0 };
  drive.hand = { fov: 30, point: () => 'A small thing', click: () => { did.clicks += 1; }, turn: (x, y) => { did.turned[0] += x; did.turned[1] += y; }, back: () => { did.back += 1; drive.hand = null; } };
  kit.run(0.1);
  return { kit, drive, did };
}

test('the view draws in on what is held and opens again when it is put back', () => {
  const { kit, did } = holding();
  assert.ok(Math.abs(kit.camera.fov - 30) < 0.01);
  assert.ok(kit.send('keydown', 'Escape'), 'Esc is taken');
  kit.run(1.2);
  assert.equal(did.back, 1);
  assert.ok(Math.abs(kit.camera.fov - 62) < 0.01);
  assert.equal(kit.cabin.where(), 'room', 'and the owner is still in the room');
  kit.cabin.stow();
});

test('the arrows turn the thing and neither the head nor the feet; Space and F work it', () => {
  const { kit, drive, did } = holding();
  const was = { ...drive.feet };
  kit.send('keydown', 'ArrowLeft');
  kit.run(0.3);
  kit.send('keyup', 'ArrowLeft');
  kit.send('keydown', 'ArrowUp');
  kit.run(0.3);
  kit.send('keyup', 'ArrowUp');
  const turned = [...did.turned];
  kit.run(0.3);
  assert.ok(turned[0] < -0.3 && turned[1] < -0.3, String(turned));
  assert.deepEqual(did.turned, turned, 'let go, it stays as it was turned');
  assert.deepEqual([drive.feet.x, drive.feet.z, drive.feet.yaw], [was.x, was.z, was.yaw]);
  kit.key('Space');
  kit.key('KeyF');
  assert.equal(did.clicks, 2);
  assert.ok(kit.cabin.click(), 'a click on the view goes to it');
  assert.equal(did.clicks, 3);
  assert.equal(kit.cabin.hop(), 0, 'and Space does not jump');
  kit.cabin.stow();
});

test('the feet still walk with it in the hand, and a flight watched from elsewhere puts it back', () => {
  const { kit, drive, did } = holding();
  const { x, z } = drive.feet;
  kit.key('KeyS', 0.5);
  assert.ok(Math.hypot(drive.feet.x - x, drive.feet.z - z) > 0.5);
  kit.cabin.steer(false);
  assert.equal(did.back, 1);
  kit.cabin.steer(true);
  kit.run(0.1);
  assert.ok(Math.abs(kit.camera.fov - 62) < 0.01);
  kit.cabin.stow();
});

test('what is worn comes off with Esc, once, and leaves everything else as it is', () => {
  const { kit, drive } = holding();
  drive.hand.back();
  kit.run(0.1);
  let off = 0;
  drive.worn = { back: () => { off += 1; drive.worn = null; } };
  const was = drive.feet.yaw;
  kit.key('ArrowLeft', 0.3);
  assert.ok(Math.abs(drive.feet.yaw - was) > 0.2, 'one looks about as ever');
  assert.ok(kit.send('keydown', 'Escape'));
  assert.equal(off, 1);
  assert.equal(kit.cabin.where(), 'room');
  kit.cabin.stow();
});
