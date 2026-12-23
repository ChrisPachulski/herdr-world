import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deskCards, givenHere, wordsOf } from './desk.js';
import { adviceWords, scoreWords } from './rules-page.js';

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
  assert.deepEqual(givenHere(ask()).map((item) => [item.key, item.say]), [['1', '1 Yes'], ['2', '2 No'], ['esc', 'Esc']]);
  const list = givenHere(ask({ options: [], choices: [{ label: 'Dark', on: false }, { label: 'Light', on: true }] }));
  assert.deepEqual(list.map((item) => item.key), ['up', 'down', 'enter', 'esc']);
  assert.match(list[2].label, /Light/);
  assert.deepEqual(givenHere(ask({ options: [] })), [], 'nothing to press on a question that was not understood');
  assert.deepEqual(givenHere(null), []);
});

test('a question that could not be read gives keys that name only themselves, and is never put with another', () => {
  const unread = ask({ sure: false, question: '', wants: '', options: [], tail: ['Something'] });
  assert.deepEqual(givenHere(unread).map((item) => item.say), ['Up', 'Down', 'Enter', '1', '2', '3', 'Esc']);
  assert.equal(deskCards(fleet(agent('tower/w1:p1', 1, unread), agent('studio/w1:p1', 2, unread))).length, 2);
});

test('with its cursor in a text field a card has no numbered answer and no advice, and its words say so', () => {
  const field = ask({ options: [], typing: 'Type something else', advice: { answer: '1', why: 'You always say so.' } });
  const [card] = deskCards(fleet(agent('tower/w1:p1', 1, field)));
  assert.deepEqual(card.answers.map((item) => item.key), ['up', 'esc']);
  assert.match(wordsOf(card), /a number would be typed there/);
  assert.equal(adviceWords(card), null);
  const [unread] = deskCards(fleet(agent('tower/w1:p1', 1, ask({ sure: false, options: [], advice: { answer: '1', why: 'You always say so.' } }))));
  assert.equal(adviceWords(unread), null);
});

test('advice is said in words beside the card, and a card with none, or with advice arriving, stays the same card', () => {
  const advice = { answer: '1', why: 'You have said yes to this command 3 times, and never no.', changed: { files: 3, names: ['a.js', 'b.js'], added: 4, removed: 1 } };
  const [bare] = deskCards(fleet(agent('tower/w1:p1', 1, ask())));
  const [told] = deskCards(fleet(agent('tower/w1:p1', 1, ask({ advice }))));
  assert.equal(adviceWords(bare), null);
  assert.equal(wordsOf(bare), wordsOf(told), 'so an answer picked before it came still stands');
  assert.deepEqual(adviceWords(told), { head: true, lines: ['Suggested: 1 Yes. You have said yes to this command 3 times, and never no.', 'Changed in its folder so far: 3 files, 4 lines in and 1 out (a.js, b.js and 1 more).'] });
  assert.equal(adviceWords({ ...told, dialog: ask({ advice: { answer: '7', why: '' } }) }), null, 'an answer the card does not have is not named');
  const on = (changed) => adviceWords({ ...told, dialog: ask({ advice: { answer: null, why: '', changed } }) }).lines;
  assert.deepEqual(on({ branch: 'feature/x', ahead: 2, files: 1, names: ['a.js'], added: 4, removed: 0 }), ['On feature/x, 2 commits not pushed. Changed in its folder so far: 1 file, 4 lines in and 0 out (a.js).']);
  assert.deepEqual(on({ branch: '', ahead: 0, files: 0, names: [], added: 0, removed: 0 }), ['On no branch. Nothing changed in its folder so far.']);
  assert.match(on({ branch: '<b>main</b>', ahead: 1, files: 400, names: ['a.js'], added: 1, removed: 1, atLeast: true })[0], /^On <b>main<\/b>, 1 commit not pushed\. Changed in its folder so far: at least 400 files, .* and 399 more\)\.$/, 'a repository\'s words stay words: the desk puts each line as text');
  const [two] = deskCards(fleet(agent('tower/w1:p1', 1, ask({ advice })), agent('studio/w1:p1', 2, ask({ advice }))));
  assert.equal(adviceWords(two).lines.length, 1, 'each of several has a folder of its own');
});

test('the replay is said with what it cannot know', () => {
  const since = new Date(2026, 0, 12, 9).getTime();
  const sums = { asked: 20, known: 15, right: 11, wrong: 0, unseen: 2 };
  assert.equal(scoreWords({ score: sums, ahead: { ...sums, right: 6, wrong: 1 }, rules: [{}], approved: [], since }),
    'Of 20 questions since January 12, these rules would have answered 11 (55%) as you did and 0 otherwise. 5 of them were answered at the terminal, where the answer is not recorded. With each day judged only by the days before it: 6 (30%) as you did, 1 otherwise.');
  assert.match(scoreWords({ score: { ...sums, asked: 0 }, rules: [], approved: [] }), /nothing to draw a rule from yet/);
  assert.match(scoreWords({ score: sums, ahead: sums, rules: [], approved: [], since }), /no command yet with three yeses on two different days/);
});
