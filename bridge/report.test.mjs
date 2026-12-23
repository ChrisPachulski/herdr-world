// The report on the wait log. Every log here is made up, and written to a folder of the test's own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dayOf, rebuild } from './waits.mjs';
import { reckon, report, row } from './report.mjs';

const MIN = 60000;
const NOW = new Date(2026, 11, 22, 18).getTime();
const COMMAND = fileURLToPath(new URL('./report.mjs', import.meta.url));
const OFFER = [{ key: '1', label: 'Yes' }, { key: '2', label: "Yes, and don't ask again for these commands" }, { key: '3', label: 'No' }];

// One wait as a bridge writes it: it began at 10:00 that many days before now and was let go after so
// many minutes, from the desk, a window or the agent's own terminal, or was never seen to end.
let n = 0;
function waited(daysAgo, minutes, { via = 'desk', key = '1', command = 'npm run docs', by = 'tower:4180', pane = 'w1:p1', seq = (n += 1), ends = true, result = 'sent', approx = false, hour = 10, now = NOW } = {}) {
  const day = new Date(now);
  day.setHours(hour, 0, 0, 0);
  day.setDate(day.getDate() - daysAgo);
  const since = day.getTime();
  const till = since + minutes * MIN;
  const who = { m: 'tower', p: pane, seq };
  const same = 'q' + seq;
  return [
    { at: since, by, t: 'blocked', ...who, since, approx, kind: 'claude', name: 'docs', space: 'w1', folder: '~/app' },
    { at: since + 1000, by, t: 'question', ...who, same, question: 'Do you want to proceed?', command, options: OFFER },
    ...(via === 'terminal' ? [] : [{ at: till - 1000, by, t: 'answer', ...who, same, key, label: OFFER.find((item) => item.key === key).label, via, result, took: 200 }]),
    ...(ends ? [{ at: till, by, t: 'end', ...who, to: 'working', seen: till - 2000 }] : []),
  ];
}
const told = (events, days = 14, now = NOW) => reckon(rebuild(events), now, days);
const day = (daysAgo, now = NOW) => dayOf(new Date(now).setHours(12, 0, 0, 0) - daysAgo * 24 * 60 * MIN);

function keep(t, events) {
  const dir = mkdtempSync(join(tmpdir(), 'report-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'waits'), { mode: 0o700 });
  const files = new Map();
  for (const event of events) files.set(dayOf(event.at), (files.get(dayOf(event.at)) ?? '') + JSON.stringify(event) + '\n');
  for (const [name, text] of files) writeFileSync(join(dir, 'waits', name + '.jsonl'), text, { mode: 0o600 });
  return dir;
}

test('a day\'s row says how many began, how many were answered, how long that took and where from', () => {
  const sums = told([...waited(0, 2), ...waited(0, 4, { via: 'window', pane: 'w1:p2' }), ...waited(0, 30, { via: 'terminal', pane: 'w1:p3' }), ...waited(1, 3, { result: 'refused', pane: 'w1:p4' })], 3);
  assert.deepEqual(sums.days.map((item) => item.name), [day(2), day(1), day(0)]);
  assert.equal(row(sums.days[2]), day(0) + '  3 began  3 answered  median 4 min  worst 30 min  0.6 h blocked  33% from the desk');
  // The bridge refused the only send, and the agent went on: answered at its terminal.
  assert.equal(row(sums.days[1]), day(1) + '  1 began  1 answered  median 3 min  worst 3 min  0.1 h blocked  0% from the desk  1 send refused');
  assert.equal(row(sums.days[0]), day(2) + '  nothing began or was answered');
});

test('an answer counts on the day it was given, and a wait that began unseen makes the worst a floor', () => {
  // It began at 23:00 two days ago and was answered 90 minutes on, the day after.
  const sums = told(waited(2, 90, { hour: 23, approx: true }), 3);
  assert.equal(row(sums.days[0]), day(2) + '  1 began  1 h blocked');
  assert.equal(row(sums.days[1]), day(1) + '  1 answered  median 1 h 30 min  worst over 1 h 30 min  0.5 h blocked  100% from the desk');
});

test('a wait still open counts as begun and is no answer, and its hours run only while somebody sees it', () => {
  const events = waited(0, 5, { ends: false, via: 'terminal' });
  assert.equal(row(told(events, 1, new Date(NOW).setHours(10, 4, 0, 0)).days[0]), day(0) + '  1 began  0.1 h blocked');
  // Eight hours on nobody has seen it since: its time stops where it was last seen.
  assert.equal(row(told(events, 1).days[0]), day(0) + '  1 began');
  assert.equal(row(told(events, 1, NOW + 24 * 60 * MIN).days[0]), day(-1) + '  nothing began or was answered');
});

test('the last seven days stand against the seven before, each wait counted once whoever wrote it', () => {
  const events = [0, 1, 2, 6].flatMap((back) => waited(back, 2 + back));
  events.push(...[7, 9, 13].flatMap((back) => waited(back, 12, { via: 'window' })), ...waited(14, 50));
  // The first wait again as another bridge saw it, and the same bridge's lines read twice.
  const twin = events.slice(0, 4).filter((event) => event.t !== 'answer').map((event) => ({ ...event, by: 'studio:4180' }));
  const sums = told([...events, ...twin, ...events.slice(4, 8)], 2);
  assert.equal(sums.waits, 8);
  const lines = report(sums);
  assert.equal(lines[0], 'The wait log: 8 waits since ' + day(14) + '.');
  assert.deepEqual(lines.slice(1, 8), [
    '',
    day(1) + '  1 began  1 answered  median 3 min  worst 3 min  100% from the desk',
    day(0) + '  1 began  1 answered  median 2 min  worst 2 min  100% from the desk',
    '',
    'the last 7 days    4 began  4 answered  median 4 min  worst 8 min  0.3 h blocked  100% from the desk',
    'the 7 days before  3 began  3 answered  median 12 min  worst 12 min  0.6 h blocked  0% from the desk',
    '',
  ]);
});

test('a command has support for a rule only by the desk\'s own rule: three yeses on two days and not one no', () => {
  const yes = [...waited(0, 2), ...waited(0, 2, { pane: 'w1:p2' }), ...waited(1, 2), ...waited(2, 2, { via: 'terminal' })];
  const lines = report(told(yes));
  assert.deepEqual(lines.slice(-3), [
    'Commands with support for a standing rule (three yeses on at least two different days, and not one no anywhere): 1.',
    '  tower  ~/app  Bash(npm run docs)  3 yeses on 2 days',
    'Of 4 questions since ' + day(2) + ', these rules would have answered 3 (75%) as the owner did and 0 otherwise; 1 was answered at the terminal, where the answer is not recorded. With each day judged only by the days before it: 0 (0%) as the owner did, 0 otherwise.',
  ]);
  const none = (events) => report(told(events)).slice(-2);
  assert.deepEqual(none([...waited(0, 2), ...waited(0, 2, { pane: 'w1:p2' }), ...waited(0, 2, { pane: 'w1:p3' })]), [
    'Commands with support for a standing rule (three yeses on at least two different days, and not one no anywhere): 0.',
    'Of 3 questions since ' + day(0) + ', no command has that yet.',
  ], 'three in one day are no habit');
  assert.match(none([...yes, ...waited(3, 2, { key: '3' })])[0], /: 0\.$/, 'one no stops it');
  assert.match(none([0, 1, 2].flatMap((back) => waited(back, 2, { command: 'git push' })))[0], /: 0\.$/, 'git push is never put');
  assert.deepEqual(none(waited(0, 2, { ends: false, via: 'terminal' })), ['Commands with support for a standing rule (three yeses on at least two different days, and not one no anywhere): 0.', 'No question has been answered in the log, so there is nothing to draw a rule from.']);
  assert.deepEqual(report(told([])), ['The wait log holds no wait.']);
});

test('the command reads a keep folder or several, takes a line cut short, and writes nothing', (t) => {
  // The command goes by the real clock, so these waits are on the three days before today.
  const real = Date.now();
  const events = [1, 2, 3].flatMap((back) => waited(back, 2, { now: real }));
  const dir = keep(t, events);
  // The same waits in another machine's copy, and a line its bridge was killed in the middle of.
  const other = keep(t, events.filter((event) => event.t !== 'answer').map((event) => ({ ...event, by: 'studio:4180' })));
  writeFileSync(join(other, 'waits', day(1, real) + '.jsonl'), readFileSync(join(other, 'waits', day(1, real) + '.jsonl'), 'utf8') + '{"at":17', { mode: 0o600 });
  const before = [dir, other].map((folder) => readdirSync(join(folder, 'waits')).map((name) => [name, statSync(join(folder, 'waits', name)).mtimeMs, statSync(join(folder, 'waits', name)).mode & 0o777]));
  const env = { ...process.env, HERDR_WORLD_KEEP: dir };
  const run = (...args) => execFileSync(process.execPath, [COMMAND, ...args], { encoding: 'utf8', env });
  const lines = run('--days', '4').trimEnd().split('\n');
  assert.equal(lines.length, 13);
  assert.equal(lines[0], 'The wait log: 3 waits since ' + day(3, real) + '.');
  assert.equal(lines[2], day(3, real) + '  1 began  1 answered  median 2 min  worst 2 min  100% from the desk');
  assert.equal(lines[5], dayOf(real) + '  nothing began or was answered');
  assert.equal(lines.at(-2), '  tower  ~/app  Bash(npm run docs)  3 yeses on 3 days');
  assert.equal(run(dir, join(other, 'waits'), '--days', '4'), run('--days', '4'), 'two folders with the same waits count them once');
  const json = JSON.parse(run('--json', '--days', '2'));
  assert.deepEqual([json.waits, json.days.length, json.days[0].answered, json.weeks[0].answered, json.rules[0].line], [3, 2, 1, 3, 'Bash(npm run docs)']);
  assert.deepEqual([dir, other].map((folder) => readdirSync(join(folder, 'waits')).map((name) => [name, statSync(join(folder, 'waits', name)).mtimeMs, statSync(join(folder, 'waits', name)).mode & 0o777])), before);
  assert.deepEqual(readdirSync(dir), ['waits']);
  for (const args of [['--days', '0'], ['--days', 'many'], ['--days'], [join(dir, 'none')]]) {
    const bad = spawnSync(process.execPath, [COMMAND, ...args], { encoding: 'utf8', env });
    assert.equal(bad.status, 1, args.join(' '));
    assert.match(bad.stderr, /^FAILED: (?:--days takes a number from 1 to 366|there is no wait log at )/, args.join(' '));
    assert.equal(bad.stdout, '');
  }
});
