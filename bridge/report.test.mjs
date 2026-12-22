// The report on the log of waits. The waits here are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fold } from './waits.mjs';
import { report, row } from './report.mjs';

const NOW = new Date(2026, 11, 22, 18, 0, 0).getTime();
const MIN = 60000;
const DAY = 86400000;
let n = 0;
function waited(daysAgo, minutes, { via = 'desk', by = 'tower', key = '1', command = 'npm test' } = {}) {
  n += 1;
  const at = NOW - daysAgo * DAY - 6 * 60 * MIN;
  const id = `studio/w1:p1#${n}`;
  return [
    { t: 'wait', id, at, machine: 'studio', pane: 'w1:p1', seq: n, kind: 'claude', cwd: '/home/me/src/app', folder: '~/src/app', by },
    { t: 'ask', id, at: at + 1000, q: command, question: 'Do you want to proceed?', options: [['1', 'Yes'], ['3', 'No']], wants: `Bash command\n${command}`, by },
    ...(key ? [{ t: 'answer', id, at: at + minutes * MIN - 1000, key, label: key === '1' ? 'Yes' : 'No', via, q: command, by }] : []),
    { t: 'end', id, at: at + minutes * MIN, to: 'working', by },
  ];
}

test('a day\'s row says how many waited, for how long, and who answered', () => {
  const waits = fold([...waited(0, 2), ...waited(0, 4, { via: 'window' }), ...waited(0, 30, { key: null })]);
  const from = new Date(2026, 11, 22).getTime();
  assert.equal(row('2026-12-22', waits, { from, to: from + DAY, now: NOW }), '2026-12-22  3 waits  median 4 min  worst 30 min  1 past 10 min  0.6 agent-hours  0.2 an hour  33% from the desk  0 refused');
  assert.equal(row('2026-12-21', waits, { from: from - DAY, to: from, now: NOW }), '2026-12-21  no waits');
});

test('the report sets one week against the one before and says what the rules would have answered', () => {
  const events = [0, 1, 2, 3].flatMap((day) => waited(day, 2 + day));
  events.push(...[8, 9, 10].flatMap((day) => waited(day, 12, { via: 'window' })));
  // The same wait as another bridge saw it: counted once.
  const twin = waited(0, 5, { by: 'studio' }).map((event) => ({ ...event, id: events[0].id })).filter((event) => event.t !== 'answer');
  const lines = report(fold([...events, ...twin]), NOW, 3);
  assert.equal(lines[0], 'The log of waits: 7 waits read, 1 of them seen by more than one bridge and counted once.');
  assert.deepEqual(lines.slice(2, 5).map((line) => line.split('  ').slice(0, 3).join('  ')), ['2026-12-20  1 waits  median 4 min', '2026-12-21  1 waits  median 3 min', '2026-12-22  1 waits  median 2 min']);
  assert.match(lines[6], /^the last 7 days {4}4 waits {2}median 4 min .* 100% from the desk/);
  assert.match(lines[7], /^the 7 days before {2}3 waits {2}median 12 min .* 3 past 10 min .* 0% from the desk/);
  assert.equal(lines[9], 'Standing rules the last 7 days support (asked at least 3 times, answered Yes each time, never refused): 1.');
  assert.equal(lines[10], '  studio  ~/src/app  Claude Code: npm test  (Yes 4 times)');
  assert.equal(lines[11], 'Of 4 questions answered in those days they would have answered 4 as the owner did (100%), 0 that the owner refused, and 0 where the log cannot tell; 0 were answered out of the log\'s sight.');
});
