import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange, listing } from './corner.js';

const tools = [
  { id: 'power', name: 'Close session', key: 'X', icon: 'power', power: true },
  { id: 'take-off', name: 'Take off', key: 'T', icon: 'takeOff' },
  { id: 'new', name: 'New session', key: 'Shift N', icon: 'add' },
];

test('the row runs from least important inward to Systems, with power outermost', () => {
  assert.deepEqual(arrange(tools).map((tool) => tool.id), ['new', 'take-off', 'systems', 'power']);
});

test('a screen with no buttons of its own still has Systems in its corner', () => {
  assert.deepEqual(arrange([]).map((tool) => tool.id), ['systems']);
});

test('a button not on offer now leaves the row but stays on Systems', () => {
  const off = [{ ...tools[1], when: () => false }];
  assert.deepEqual(arrange(off).map((tool) => tool.id), ['systems']);
  assert.deepEqual(listing({ tools: off })[0].rows, [['Y', 'Systems'], ['T', 'Take off']]);
});

test('Systems lists every button with its key, before the screen\'s other keys', () => {
  const groups = listing({ title: 'Seat', tools, keys: [{ title: 'Moving', rows: [['W A S D', 'Walk']] }] });
  assert.deepEqual(groups.map((group) => group.title), ['Seat', 'Moving']);
  assert.deepEqual(groups[0].rows, [['X', 'Close session'], ['Y', 'Systems'], ['T', 'Take off'], ['Shift N', 'New session']]);
});
