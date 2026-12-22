// The desk's queue and the day's figures. Every machine, session and question here is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { questionKey, groupKey, deskCards, answersOf, confirmLine, readable } from './queue.js';
import { figures, figureParts, todayFigures, lasted, hoursLost, dayStart } from './figures.js';

const MIN = 60000;
const T0 = new Date(2026, 11, 22, 10, 0, 0).getTime();
const bash = (command, extra = {}) => ({
  question: 'Do you want to proceed?', wants: `Bash command\n${command}`, why: '', revision: `r-${command}`,
  options: [{ key: '1', label: 'Yes', detail: '' }, { key: '2', label: 'No', detail: '' }], choices: [], context: ['Bash command', command], ...extra,
});
const agent = (key, since, dialog, more = {}) => ({ key, pane: key.split('/')[1], name: `Made-up ${key}`, kind: 'claude', status: 'blocked', since, approx: false, seq: 1, folder: '~/made-up', dialog, ...more });
const fleet = (...machines) => ({ machines: machines.map(([id, agents, online = true]) => ({ id, name: id.toUpperCase(), short: id.toUpperCase(), online, workspaces: [{ id: 'w1', label: `Space on ${id}`, agents }] })) });

test('the same question from three agents is one card that lists every pane, oldest wait first', () => {
  const state = fleet(
    ['tower', [agent('tower/w1:p1', T0 - 3 * MIN, bash('npm test')), agent('tower/w1:p2', T0 - 9 * MIN, bash('git push'))]],
    ['studio', [agent('studio/w1:p1', T0 - 5 * MIN, bash('npm test')), agent('studio/w1:p2', T0, null, { status: 'working' })]],
    ['laptop', [agent('laptop/w1:p1', T0 - 1 * MIN, bash('npm test'))]],
  );
  const cards = deskCards(state);
  assert.deepEqual(cards.map((card) => card.members.map((member) => member.agent.key)), [['tower/w1:p2'], ['studio/w1:p1', 'tower/w1:p1', 'laptop/w1:p1']]);
  assert.equal(cards[1].since, T0 - 5 * MIN);
  assert.deepEqual(cards[1].answers.map((answer) => answer.say), ['1 Yes', '2 No', 'Esc']);
  assert.equal(confirmLine('1 Yes', cards[1].members), 'Enter sends \u201c1 Yes\u201d to 3 sessions: Made-up studio/w1:p1 in Space on studio on STUDIO; Made-up tower/w1:p1 in Space on tower on TOWER; Made-up laptop/w1:p1 in Space on laptop on LAPTOP. Any other key drops it.');
  assert.equal(confirmLine('2 No', cards[0].members), 'Enter sends \u201c2 No\u201d to Made-up tower/w1:p2 in Space on tower on TOWER. Any other key drops it.');
});

test('questions that only look alike are not joined', () => {
  const base = bash('npm test');
  const same = (other, kind = 'claude') => groupKey('claude', base, {}) === groupKey(kind, other, {});
  assert.ok(same(bash('npm test')));
  assert.ok(same(bash('npm test', { wants: 'Bash command  \nnpm test   \n\n', revision: 'another' })), 'only spaces a terminal leaves at a line\'s end are let go');
  assert.equal(same(bash('npm  test')), false, 'the command is compared word for word, space for space');
  assert.equal(same(bash('npm test --watch')), false);
  assert.equal(same(bash('npm test', { question: 'Do you want to proceed with this?' })), false);
  assert.equal(same(bash('npm test', { why: 'A hook asks before every test run.' })), false);
  assert.equal(same(bash('npm test', { options: [{ key: '1', label: 'Yes' }, { key: '2', label: 'Yes, and don\'t ask again for npm test commands in /srv/other' }, { key: '3', label: 'No' }] })), false, 'another answer on offer is another question');
  assert.equal(same(bash('npm test'), 'codex'), false, 'another agent tool draws its own dialog');
});

test('a question that shows nothing of what it wants is only the same in the same folder on the same machine', () => {
  const bare = { question: 'Do you want to proceed?', wants: '', revision: 'r', options: [{ key: '1', label: 'Yes' }, { key: '2', label: 'No' }], choices: [], context: ['Edit file', 'package.json'] };
  const key = (machine, folder, dialog = bare) => groupKey('claude', dialog, { machine, folder });
  assert.equal(key('tower', '~/a'), key('tower', '~/a'));
  assert.notEqual(key('tower', '~/a'), key('tower', '~/b'));
  assert.notEqual(key('tower', '~/a'), key('studio', '~/a'));
  assert.notEqual(key('tower', '~/a'), key('tower', '~/a', { ...bare, context: ['Edit file', 'README.md'] }));
});

test('a list worked with the arrow keys is one card only while Enter accepts the same answer everywhere', () => {
  const list = (on) => ({ question: 'Which branch?', wants: 'Pick one', revision: `r${on}`, options: [], choices: ['main', 'release'].map((label, i) => ({ label, on: i === on })) });
  assert.equal(groupKey('claude', list(0), {}), groupKey('claude', list(0), {}));
  assert.notEqual(groupKey('claude', list(0), {}), groupKey('claude', list(1), {}));
  assert.equal(questionKey('claude', list(0), {}), questionKey('claude', list(1), {}), 'moving the pointer does not make it another question in the log');
  assert.deepEqual(answersOf(list(1)).map((answer) => [answer.key, answer.say]), [['up', 'Up Answer above'], ['down', 'Down Answer below'], ['enter', 'Enter Accept \u201crelease\u201d'], ['esc', 'Esc']]);
});

test('a question that has not been read stands alone, offers no answers, and keeps its place in the queue', () => {
  const state = fleet(['tower', [
    agent('tower/w1:p1', T0 - 4 * MIN, null),
    agent('tower/w1:p2', T0 - 3 * MIN, null),
    agent('tower/w1:p3', T0 - 6 * MIN, { question: '', options: [], choices: [], error: 'The waiting pane has an empty screen.' }),
    agent('tower/w1:p4', T0 - 2 * MIN, { question: 'Anything?', options: [], choices: [], revision: 'r' }),
    agent('tower/w1:p5', T0 - 1 * MIN, bash('npm test', { revision: '' })),
  ]]);
  const cards = deskCards(state);
  assert.deepEqual(cards.map((card) => [card.members.length, card.readable, card.answers.length]), [[1, false, 0], [1, false, 0], [1, false, 0], [1, false, 0], [1, false, 0]]);
  assert.deepEqual(cards.map((card) => card.members[0].agent.pane), ['w1:p3', 'w1:p1', 'w1:p2', 'w1:p4', 'w1:p5']);
  assert.equal(readable(bash('npm test')), true);
});

test('a machine that is not answering has no cards, and a card\'s signature changes with anything a choice rested on', () => {
  const state = fleet(['tower', [agent('tower/w1:p1', T0, bash('npm test'))]], ['studio', [agent('studio/w1:p1', T0, bash('npm test'))], false]);
  const [card, ...rest] = deskCards(state);
  assert.equal(rest.length, 0);
  assert.equal(card.members.length, 1);
  const moved = fleet(['tower', [agent('tower/w1:p1', T0, bash('npm test'), { seq: 2 })]]);
  const reread = fleet(['tower', [agent('tower/w1:p1', T0, bash('npm test', { revision: 'again' }))]]);
  assert.notEqual(deskCards(moved)[0].sig, card.sig);
  assert.notEqual(deskCards(reread)[0].sig, card.sig);
  assert.equal(deskCards(reread)[0].key, card.key, 'it is still the same card');
  assert.deepEqual(deskCards(null), []);
});

test('the day\'s figures: median, worst, too long, agent-hours lost, the desk\'s share', () => {
  const from = dayStart(T0);
  const wait = (startMin, minutes, how = 'window') => ({ start: from + startMin * MIN, end: minutes === null ? null : from + (startMin + minutes) * MIN, how: minutes === null ? null : how, floor: false });
  const now = from + 600 * MIN;                      // ten in the morning
  const fig = figures([wait(60, 2, 'desk'), wait(120, 4, 'desk'), wait(180, 30, 'elsewhere'), wait(240, 1, 'gone'), wait(585, null)], { from, to: from + 1440 * MIN, now });
  assert.deepEqual([fig.waits, fig.answered, fig.open], [5, 4, 1]);
  assert.equal(fig.medianMs, 3 * MIN);
  assert.equal(fig.worstMs, 30 * MIN);
  assert.equal(fig.tooLong, 2, 'the thirty minutes, and the one still open after fifteen');
  assert.equal(fig.lostMs, (2 + 4 + 30 + 1 + 15) * MIN);
  assert.equal(fig.perHour, 0.5);
  assert.deepEqual([fig.fromDesk, fig.deskShare], [2, 2 / 3]);
  assert.deepEqual(figureParts(fig), ['MEDIAN WAIT 3 MIN', '2 WAITED TOO LONG', '0.9 AGENT-HOURS LOST']);
});

test('a wait belongs to the day it began in, and the time it cost to each day it ran through', () => {
  const from = dayStart(T0);
  const over = { start: from - 30 * MIN, end: from + 20 * MIN, how: 'window', floor: false };
  const today = figures([over], { from, to: from + 1440 * MIN, now: from + 60 * MIN });
  const yesterday = figures([over], { from: from - 1440 * MIN, to: from, now: from + 60 * MIN });
  assert.deepEqual([today.waits, today.lostMs], [0, 20 * MIN]);
  assert.deepEqual([yesterday.waits, yesterday.medianMs, yesterday.lostMs], [1, 50 * MIN, 30 * MIN]);
});

test('today, as the page works it out: what the bridge says ended, and what still waits', () => {
  const from = dayStart(T0);
  const state = {
    ledger: { ended: [[from + 60 * MIN, from + 62 * MIN, 'desk', 0], [from + 90 * MIN, from + 96 * MIN, 'window', 1]] },
    ...fleet(['tower', [agent('tower/w1:p1', T0 - 12 * MIN, bash('npm test')), agent('tower/w1:p2', T0, null, { status: 'working' })]], ['studio', [agent('studio/w1:p1', T0 - 50 * MIN, bash('x'))], false]),
  };
  const fig = todayFigures(state, T0);
  assert.deepEqual([fig.waits, fig.answered, fig.open, fig.medianMs, fig.tooLong, fig.floors], [3, 2, 1, 4 * MIN, 1, 1]);
  assert.equal(fig.lostMs, (2 + 6 + 12) * MIN);
  assert.deepEqual(figureParts(todayFigures({ machines: [] }, T0)), ['NO WAITS TODAY']);
  assert.deepEqual(figureParts({ waits: 2, medianMs: null, tooLong: 0, lostMs: 4 * MIN }), ['2 WAITING, NONE ANSWERED YET', '0 WAITED TOO LONG', '0.1 AGENT-HOURS LOST']);
});

test('times and agent-hours are worded short', () => {
  assert.deepEqual([lasted(40000), lasted(3 * MIN), lasted(80 * MIN), lasted(120 * MIN), lasted(null)], ['40 S', '3 MIN', '1 H 20 MIN', '2 H', '']);
  assert.deepEqual([hoursLost(18 * MIN), hoursLost(150 * MIN), hoursLost(14.2 * 60 * MIN)], ['0.3', '2.5', '14']);
});
