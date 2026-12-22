import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answersOf, deskCards, wordsOf } from './desk.js';

const ask = (over = {}) => ({ question: 'Do you want to proceed?', wants: 'npm test', why: '', options: [{ key: '1', label: 'Yes', detail: '' }, { key: '2', label: 'No', detail: '' }], choices: [], revision: 'r', same: 'npm', alone: false, ...over });
const agent = (key, since, dialog, over = {}) => ({ key, pane: key.split('/')[1], name: key, kind: 'claude', status: 'blocked', since, seq: 1, folder: '~/sample', dialog, ...over });
const fleet = (...agents) => ({ machines: [
  { id: 'tower', short: 'TOWER', online: true, workspaces: [{ id: 'w1', label: 'One', agents: agents.filter((item) => item.key.startsWith('tower')) }] },
  { id: 'studio', short: 'STUDIO', online: true, workspaces: [{ id: 'w1', label: 'Two', agents: agents.filter((item) => item.key.startsWith('studio')) }] },
] });
const keysOf = (cards) => cards.map((card) => card.to.map((to) => to.key));

test('the queue holds only waiting sessions, across the fleet, oldest first', () => {
  const state = fleet(agent('tower/w1:p1', 30, ask({ same: 'a' })), agent('tower/w1:p2', 5, null, { status: 'working' }), agent('studio/w1:p1', 10, ask({ same: 'b' })), agent('studio/w1:p2', 20, null));
  assert.deepEqual(keysOf(deskCards(state)), [['studio/w1:p1'], ['studio/w1:p2'], ['tower/w1:p1']]);
  assert.deepEqual(deskCards(null), []);
});

test('the same question on two machines is one card in the place of its oldest, each session with its own receipt', () => {
  const state = fleet(agent('tower/w1:p1', 30, ask({ revision: 'x' })), agent('studio/w1:p1', 10, ask({ revision: 'y' })), agent('studio/w1:p2', 20, ask({ same: 'other' })));
  const cards = deskCards(state);
  assert.deepEqual(keysOf(cards), [['studio/w1:p1', 'tower/w1:p1'], ['studio/w1:p2']]);
  assert.deepEqual(cards[0].to.map((to) => [to.machine, to.revision]), [['studio', 'y'], ['tower', 'x']]);
});

test('a question that is not whole on its screen, unread, or answered otherwise is never put with another', () => {
  const never = (a, b) => assert.equal(deskCards(fleet(agent('tower/w1:p1', 1, a), agent('studio/w1:p1', 2, b))).length, 2);
  never(ask({ alone: true }), ask({ alone: true }));
  never(ask({ revision: null }), ask({ revision: null }));
  never(null, null);
  never(ask({ same: undefined }), ask({ same: undefined }));
  never(ask(), ask({ options: ask().options.slice(0, 1) }));
  never(ask({ options: [], choices: [] }), ask({ options: [], choices: [] }));
});

test('a card alone keeps its place when its question changes, and its words say that it did', () => {
  const before = deskCards(fleet(agent('tower/w1:p1', 1, ask())))[0];
  const after = deskCards(fleet(agent('tower/w1:p1', 1, ask({ wants: 'npm publish', same: 'c', revision: 's' }))))[0];
  assert.equal(before.id, after.id);
  assert.notEqual(wordsOf(before), wordsOf(after));
});

test('answers are the numbers, or a pointer and an Enter that names what it takes, always with a way out', () => {
  assert.deepEqual(answersOf(ask()).map((item) => [item.key, item.say]), [['1', '1 Yes'], ['2', '2 No'], ['esc', 'Esc']]);
  const list = answersOf(ask({ options: [], choices: [{ label: 'Dark', on: false }, { label: 'Light', on: true }] }));
  assert.deepEqual(list.map((item) => item.key), ['up', 'down', 'enter', 'esc']);
  assert.match(list[2].label, /Light/);
  assert.deepEqual(answersOf(ask({ options: [] })), [], 'nothing to press on a question that was not understood');
  assert.deepEqual(answersOf(null), []);
});
