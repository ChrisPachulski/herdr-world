// The audit of 2026-12-02: with the keyboard on an answer button, one Space or Enter clicked it
// and sent the answer to the agent. These hold the rule that cancels the browser's own press.
//
//   node --test world/answer-keys.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cancelOnAnswer, guardAnswer } from './answer-keys.js';

test('Space and Enter on an answer button are cancelled, other keys are not', () => {
  for (const key of ['Enter', ' ', 'Spacebar']) assert.equal(cancelOnAnswer({ key }), true, key);
  for (const key of ['1', '2', 'ArrowUp', 'ArrowDown', 'Escape', 'Tab', 'a']) assert.equal(cancelOnAnswer({ key }), false, key);
});

test('a guarded button cancels the browser press on keydown and keyup and lets the event go on', () => {
  const heard = {};
  const button = { addEventListener: (type, fn) => (heard[type] = fn) };
  guardAnswer(button);
  assert.deepEqual(Object.keys(heard).sort(), ['keydown', 'keyup']);
  for (const type of ['keydown', 'keyup']) {
    for (const [key, cancelled] of [['Enter', true], [' ', true], ['1', false]]) {
      let prevented = false;
      let stopped = false;
      heard[type]({ key, preventDefault: () => (prevented = true), stopPropagation: () => (stopped = true), stopImmediatePropagation: () => (stopped = true) });
      assert.equal(prevented, cancelled, `${type} ${JSON.stringify(key)}`);
      assert.equal(stopped, false, 'the window still hears the key');
    }
  }
});
