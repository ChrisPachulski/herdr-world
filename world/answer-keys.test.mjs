// The audit of 2026-12-02: with the keyboard on an answer button, one Space or Enter clicked it
// and sent the answer to the agent. These hold the rule that cancels the browser's own press.
//
//   node --test world/answer-keys.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { answerButtons, cancelOnAnswer, guardAnswer } from './answer-keys.js';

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

test('each answer the bridge read is a button that asks for that answer by its place, never by a key', () => {
  const dialog = { options: [{ key: '1', label: 'Yes', detail: '' }, { key: '2', label: 'Yes, always', detail: 'For this folder' }, { key: '3', label: 'No (esc)', detail: '' }] };
  assert.deepEqual(answerButtons(dialog), [
    ['1', '1', 'Yes', '', { answer: 0 }],
    ['2', '2', 'Yes, always', 'For this folder', { answer: 1 }],
    ['3', '3', 'No (esc)', '', { answer: 2 }],
    ['esc', 'Esc', 'Cancel', '', { keys: ['esc'] }],
  ]);
});

test('a list with no numbers gets its places as caps, and answers past the ninth cannot be picked by one digit', () => {
  const plain = answerButtons({ options: [{ key: '', label: 'No, exit' }, { key: '', label: 'Yes, I trust this folder' }] });
  assert.deepEqual(plain.map(([key, cap, , , what]) => [key, cap, what]), [['1', '1', { answer: 0 }], ['2', '2', { answer: 1 }], ['esc', 'Esc', { keys: ['esc'] }]]);
  const many = answerButtons({ options: Array.from({ length: 12 }, (_, i) => ({ key: String(i + 1), label: `Answer ${i + 1}` })) });
  assert.deepEqual(many.slice(9, 12).map(([key]) => key), ['10', '11', '12']);
  assert.equal(many.filter(([key]) => /^\d$/.test(key)).length, 9);
});

test('a question that could not be read gets moving keys, Enter and Esc, and no number or letter', () => {
  for (const dialog of [{ options: [], unread: 'the answers do not start at 1 on this screen' }, { options: [] }, null, undefined]) {
    const buttons = answerButtons(dialog);
    assert.deepEqual(buttons.map(([key]) => key), ['up', 'down', 'left', 'right', 'tab', 'enter', 'esc']);
    assert.ok(buttons.every(([key, , , , what]) => what.keys.length === 1 && what.keys[0] === key && what.answer === undefined));
  }
});
