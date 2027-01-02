// The audit of 2026-12-02: with the keyboard on an answer button, one Space or Enter clicked it
// and sent the answer to the agent. These hold the rule that cancels the browser's own press.
//
//   node --test world/answer-keys.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { answersOf, cancelOf, cancelOnAnswer, guardAnswer, notesOf, numbered } from './answer-keys.js';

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

const keys = (dialog) => answersOf({ options: [], choices: [], ...dialog }).map(({ cap, label, detail }) => [cap, label, detail].filter(Boolean).join(' | '));

test('the buttons are the answers the bridge read, each under its own key, and nothing else', () => {
  assert.deepEqual(keys({ options: [{ key: '1', label: 'Blue', detail: 'As the logo' }, { key: '2', label: 'Green' }] }), ['1 | Blue | As the logo', '2 | Green']);
  assert.deepEqual(keys({ options: [{ key: '10', label: 'Tenth' }, { key: '', label: 'No key reaches this' }] }), ['10 | Tenth']);
  assert.deepEqual(keys({ choices: [{ label: 'No, exit', on: true }, { label: 'Yes', on: false }] }), ['Up | Answer above', 'Down | Answer below', 'Enter | Accept “No, exit”']);
  assert.deepEqual(keys({ options: [{ key: '1', label: 'Unit tests', checked: true }, { key: '2', label: 'Spelling', checked: false }], sends: { label: 'Submit', on: false } }), ['1 | Untick “Unit tests”', '2 | Tick “Spelling”', 'Enter | Submit the ticked answers']);
  assert.deepEqual(keys({ options: [{ key: '1', label: 'Spelling', checked: false }, { key: '2', label: 'Type something else', checked: false }], count: 2, sends: { label: 'Submit', on: false } }), ['1 | Tick “Spelling”', '2 | Type something else', 'Enter | Submit the ticked answers']);
  assert.deepEqual(keys({ options: [{ key: '2', label: 'Two' }], more: 3 }), ['2 | Two', 'Up | Answer above', 'Down | Answer below']);
});

test('a screen that could not be read gives keys that say only which key they press', () => {
  assert.deepEqual(keys({ sure: false }), ['Up | Press Up', 'Down | Press Down', 'Enter | Press Enter', '1 | Press 1', '2 | Press 2', '3 | Press 3']);
  assert.deepEqual(keys({ sure: false, tool: 'opencode' }).slice(0, 3), ['Left | Press Left', 'Right | Press Right', 'Enter | Press Enter']);
  assert.deepEqual(answersOf(null), []);
  assert.deepEqual(answersOf({ error: 'no answer' }), []);
});

test('Grok is given no Cancel, a way back from a reply, and Tab where its card has lost the keyboard', () => {
  assert.deepEqual(cancelOf({ tool: 'grok' }), []);
  assert.deepEqual(cancelOf({ tool: 'claude' }).map(({ key }) => key), ['esc']);
  assert.deepEqual(cancelOf(null).map(({ key }) => key), ['esc']);
  assert.deepEqual(keys({ tool: 'grok', typing: 'use tabs' }), ['Esc | Back to the answers', 'Enter | Send “use tabs”']);
  assert.equal(keys({ tool: 'grok', sure: false })[0], 'Tab | Press Tab');
});

test('with the cursor in a text field there is no numbered button, and the window says why', () => {
  assert.deepEqual(keys({ typing: 'Type something else' }), ['Up | Back to the answers']);
  assert.deepEqual(keys({ typing: 'use tabs' }), ['Up | Back to the answers', 'Enter | Send “use tabs”']);
  assert.match(notesOf({ typing: '' })[0], /a number would be typed/);
  assert.deepEqual(notesOf({ more: 1, cut: true }), ['One more answer is off its screen. Up and Down bring them in.', 'Part of this question is not on its screen.']);
  assert.deepEqual(notesOf({ sure: false }), []);
});

test('a second digit carries the first on to an answer past the ninth, and picks by itself where there is none', () => {
  const twelve = [...Array.from({ length: 12 }, (_, i) => String(i + 1)), 'esc'];
  assert.deepEqual(numbered(twelve, null, '1'), { key: '1' });
  assert.deepEqual(numbered(twelve, '1', '0'), { key: '10' });
  assert.deepEqual(numbered(twelve, '1', '2'), { key: '12' });
  assert.deepEqual(numbered(twelve, '1', '5'), { key: '5' }, 'there is no fifteenth');
  assert.deepEqual(numbered(twelve, '12', '3'), { key: '3' });
  assert.deepEqual(numbered(twelve, 'enter', '2'), { key: '2' });
  assert.equal(numbered(twelve, '2', '0'), null);
  assert.deepEqual(numbered(['1', '2', '3'], '1', '2'), { key: '2' }, 'a short list is as it was');
  // A long list scrolled past its first answers.
  assert.deepEqual(numbered(['8', '9', '10', '11'], null, '1'), { begun: '1' });
  assert.deepEqual(numbered(['8', '9', '10', '11'], '1', '1'), { key: '11' });
  assert.equal(numbered(['8', '9', '10', '11'], '1', '7'), null);
});
