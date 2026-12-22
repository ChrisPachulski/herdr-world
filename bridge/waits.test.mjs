// The log of waits: what is written, what survives a restart, and how several bridges' logs are
// read as one. Every machine, pane and question here is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, appendFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createLedger, fold, parseLines, readDays, appendEvent, pruneDays, dayOf, daysBack, waitId, theirsCommand, lockLog, KEEP_DAYS, SLACK } from './waits.mjs';

const T0 = new Date(2026, 11, 22, 10, 0, 0).getTime();   // a made-up morning
const MIN = 60000;
const dialog = (question, wants = 'Bash command\nnpm test') => ({ question, wants, options: [{ key: '1', label: 'Yes' }, { key: '2', label: 'No' }], choices: [], revision: 'r' });
const pane = (machine, id) => ({ machine, pane: id, seq: 7, space: 'w1', spaceName: 'Made-up space', name: 'Made-up session', kind: 'claude', folder: '~/made-up', cwd: '/home/me/made-up' });

function scratch(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'waits-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'waits');
}

test('a wait, its question, its answer and its end are written, and read back as one wait', (t) => {
  const dir = scratch(t);
  const ledger = createLedger({ dir, by: 'tower', now: () => T0 });
  const id = waitId('studio', 'w1:p1', 7);
  ledger.began(id, pane('studio', 'w1:p1'), T0, false);
  const q = ledger.asked(id, 'claude', dialog('Do you want to proceed?'), { machine: 'studio', folder: '~/made-up' }, T0 + 2000);
  assert.equal(ledger.asked(id, 'claude', dialog('Do you want to proceed?'), { machine: 'studio', folder: '~/made-up' }, T0 + 4000), q, 'the same dialog read again is not another question');
  ledger.answered(id, { key: '1', label: 'Yes', via: 'desk', group: 2 }, T0 + 3 * MIN);
  ledger.ended(id, 'working', T0 + 3 * MIN + 2000);
  const [wait, ...rest] = ledger.waits();
  assert.equal(rest.length, 0);
  assert.deepEqual([wait.id, wait.start, wait.end, wait.how, wait.floor, wait.to], [id, T0, T0 + 3 * MIN + 2000, 'desk', false, 'working']);
  assert.deepEqual(wait.asks.map((ask) => [ask.question, ask.wants, ask.q]), [['Do you want to proceed?', 'Bash command\nnpm test', q]]);
  assert.deepEqual(wait.answers.map((answer) => [answer.key, answer.label, answer.via, answer.group, answer.q]), [['1', 'Yes', 'desk', 2, q]]);
  const lines = readFileSync(path.join(dir, `${dayOf(T0)}.jsonl`), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(lines.map((line) => line.t), ['wait', 'ask', 'answer', 'end']);
  assert.ok(lines.every((line) => line.by === 'tower'));
});

test('the log and its folder are the owner\'s alone', (t) => {
  const dir = scratch(t);
  appendEvent(dir, { t: 'wait', id: 'a/w1:p1#1', at: T0 });
  assert.equal(statSync(dir).mode & 0o777, 0o700);
  assert.equal(statSync(path.join(dir, `${dayOf(T0)}.jsonl`)).mode & 0o777, 0o600);
  // A file left open by a careless copy is shut again at start-up.
  writeFileSync(path.join(dir, '2026-12-01.jsonl'), '', { mode: 0o644 });
  lockLog(dir);
  assert.equal(statSync(path.join(dir, '2026-12-01.jsonl')).mode & 0o777, 0o600);
});

test('a wait that was open when the bridge stopped keeps its start after a restart', (t) => {
  const dir = scratch(t);
  const id = waitId('studio', 'w1:p1', 7);
  const before = createLedger({ dir, by: 'tower', now: () => T0 });
  before.began(id, pane('studio', 'w1:p1'), T0, false);
  before.asked(id, 'claude', dialog('Run it?'), {}, T0 + 1000);
  // The bridge is stopped and started twenty minutes later; the pane still waits.
  const after = createLedger({ dir, by: 'tower', now: () => T0 + 20 * MIN });
  assert.deepEqual(after.known(id), { start: T0, floor: false, q: before.known(id).q, machine: 'studio' });
  after.began(id, pane('studio', 'w1:p1'), T0 + 20 * MIN, true);
  after.settle('studio', new Set([id]), T0 + 20 * MIN);
  after.ended(id, 'working', T0 + 21 * MIN);
  const waits = after.waits();
  assert.equal(waits.length, 1, 'it is still one wait');
  assert.deepEqual([waits[0].start, waits[0].end, waits[0].floor, waits[0].endFloor], [T0, T0 + 21 * MIN, false, false]);
});

test('a wait that ended while the bridge was down is closed with a floor, not left open for ever', (t) => {
  const dir = scratch(t);
  const id = waitId('studio', 'w1:p1', 7);
  const other = waitId('laptop', 'w2:p1', 3);
  const before = createLedger({ dir, by: 'tower', now: () => T0 });
  before.began(id, pane('studio', 'w1:p1'), T0, false);
  before.began(other, pane('laptop', 'w2:p1'), T0, false);
  const after = createLedger({ dir, by: 'tower', now: () => T0 + 30 * MIN });
  after.settle('studio', new Set(), T0 + 30 * MIN);    // STUDIO answers, and the pane no longer waits
  const waits = after.waits();
  assert.deepEqual(waits.map((wait) => [wait.id, wait.end, wait.endFloor]), [[other, null, false], [id, T0 + 30 * MIN, true]].sort((a, b) => a[0].localeCompare(b[0])));
  assert.equal(after.known(other).start, T0, 'a machine that has not answered yet keeps its waits open');
});

test('two bridges that saw the same wait count it once, with the earliest start and end', () => {
  const id = waitId('studio', 'w1:p1', 7);
  const a = [
    { t: 'wait', id, at: T0 + 2000, machine: 'studio', pane: 'w1:p1', seq: 7, by: 'tower' },
    { t: 'ask', id, at: T0 + 3000, q: 'aaa', question: 'Run it?', by: 'tower' },
    { t: 'answer', id, at: T0 + 5 * MIN, key: '1', label: 'Yes', via: 'desk', q: 'aaa', by: 'tower' },
    { t: 'end', id, at: T0 + 5 * MIN + 2000, to: 'working', by: 'tower' },
  ];
  // The other bridge had no page open, so it looked once a minute: it saw the wait late, and
  // saw it end late.
  const b = [
    { t: 'wait', id, at: T0 + 50000, machine: 'studio', pane: 'w1:p1', seq: 7, by: 'studio' },
    { t: 'ask', id, at: T0 + 51000, q: 'aaa', question: 'Run it?', by: 'studio' },
    { t: 'end', id, at: T0 + 5 * MIN + 50000, to: 'working', by: 'studio' },
  ];
  for (const events of [[...a, ...b], [...b, ...a]]) {
    const waits = fold(events);
    assert.equal(waits.length, 1);
    assert.deepEqual([waits[0].start, waits[0].end, waits[0].how, waits[0].asks.length, waits[0].answers.length], [T0 + 2000, T0 + 5 * MIN + 2000, 'desk', 1, 1]);
    assert.deepEqual(waits[0].seenBy, ['studio', 'tower']);
  }
  // A bridge that came up while the pane already waited only knows a floor; the other saw it begin.
  const late = [{ t: 'wait', id, at: T0 + 4 * MIN, floor: true, machine: 'studio', pane: 'w1:p1', seq: 7, by: 'laptop' }];
  const merged = fold([...a, ...late])[0];
  assert.deepEqual([merged.start, merged.floor], [T0 + 2000, false]);
  assert.equal(fold(late)[0].floor, true);
});

test('the same pane and number hours apart, after Herdr was restarted, are two waits', () => {
  const id = waitId('studio', 'w1:p1', 7);
  const once = (at, by) => [{ t: 'wait', id, at, machine: 'studio', pane: 'w1:p1', seq: 7, by }, { t: 'end', id, at: at + MIN, to: 'working', by }];
  assert.equal(fold([...once(T0, 'tower'), ...once(T0 + 3 * 60 * MIN, 'tower')]).length, 2);
  assert.equal(fold([...once(T0, 'tower'), ...once(T0 + 3 * 60 * MIN, 'studio')]).length, 2);
  assert.equal(fold([...once(T0, 'tower'), ...once(T0 + SLACK - 1000, 'studio')]).length, 1);
});

test('a question that changes while the pane waits is kept each time, and an answer keeps the question it answered', (t) => {
  const dir = scratch(t);
  const ledger = createLedger({ dir, by: 'tower', now: () => T0 });
  const id = waitId('studio', 'w1:p1', 7);
  ledger.began(id, pane('studio', 'w1:p1'), T0, false);
  const first = ledger.asked(id, 'claude', dialog('Read A?'), {}, T0 + 1000);
  ledger.refused(id, 'window', T0 + 2000);
  const second = ledger.asked(id, 'claude', dialog('Delete everything?', 'Bash command\nrm -rf build'), {}, T0 + 3000);
  ledger.answered(id, { key: '2', label: 'No', via: 'window', group: 1 }, T0 + 4000);
  ledger.ended(id, 'idle', T0 + 5000);
  const wait = ledger.waits()[0];
  assert.notEqual(first, second);
  assert.deepEqual(wait.asks.map((ask) => ask.question), ['Read A?', 'Delete everything?']);
  assert.deepEqual([wait.refused, wait.answers[0].q, wait.how], [1, second, 'window']);
  assert.deepEqual(ledger.record(second), { asked: 1, answers: [['2', 'No', 1]] });
  assert.equal(ledger.record(first), null, 'nothing was ever answered to the first question');
});

test('a pane that closes while it waits, and one answered in its own terminal, are told apart', () => {
  const gone = waitId('studio', 'w1:p1', 7);
  const typed = waitId('studio', 'w1:p2', 9);
  const waits = fold([
    { t: 'wait', id: gone, at: T0, by: 'tower' }, { t: 'end', id: gone, at: T0 + MIN, to: 'gone', by: 'tower' },
    { t: 'wait', id: typed, at: T0, by: 'tower' }, { t: 'end', id: typed, at: T0 + MIN, to: 'working', by: 'tower' },
  ]);
  assert.deepEqual(waits.map((wait) => wait.how), ['gone', 'elsewhere']);
});

test('what the page is told: the waits that ended today, and yesterday\'s figures', (t) => {
  const dir = scratch(t);
  const yesterday = T0 - 24 * 60 * MIN;
  const ledger = createLedger({ dir, by: 'tower', now: () => T0 });
  for (const [n, at, minutes] of [[1, yesterday, 4], [2, yesterday + 60 * MIN, 12], [3, T0 - 30 * MIN, 2]]) {
    const id = waitId('studio', `w1:p${n}`, n);
    ledger.began(id, pane('studio', `w1:p${n}`), at, false);
    ledger.ended(id, 'working', at + minutes * MIN);
  }
  const told = ledger.picture(T0);
  assert.equal(told.day, dayOf(T0));
  assert.deepEqual(told.ended, [[T0 - 30 * MIN, T0 - 28 * MIN, 'elsewhere', 0]]);
  assert.deepEqual([told.yesterday.waits, told.yesterday.medianMs, told.yesterday.tooLong, told.yesterday.lostMs], [2, 8 * MIN, 1, 16 * MIN]);
  assert.equal(told.week.waits, 2);
});

test('another bridge\'s log is read in beside this one\'s, and its own lines are not counted twice', (t) => {
  const dir = scratch(t);
  const ledger = createLedger({ dir, by: 'tower', now: () => T0 });
  const id = waitId('studio', 'w1:p1', 7);
  ledger.began(id, pane('studio', 'w1:p1'), T0 + 3000, false);
  ledger.setTheirs('studio', [
    { t: 'wait', id, at: T0, machine: 'studio', pane: 'w1:p1', seq: 7, by: 'studio' },
    { t: 'answer', id, at: T0 + MIN, key: '1', label: 'Yes', via: 'window', q: '', by: 'studio' },
    { t: 'end', id, at: T0 + MIN + 1000, to: 'working', by: 'studio' },
    { t: 'wait', id: 'echo', at: T0, by: 'tower' },   // this bridge's own line, come back round: left out
  ]);
  const waits = ledger.waits();
  assert.equal(waits.length, 1);
  assert.deepEqual([waits[0].start, waits[0].end, waits[0].how], [T0, T0 + MIN + 1000, 'window']);
  // Read again, the whole of it replaces what was read before.
  ledger.setTheirs('studio', []);
  assert.deepEqual([ledger.waits()[0].start, ledger.waits()[0].end], [T0 + 3000, null]);
});

test('half a line left by a bridge stopped mid-write is skipped, and the rest is read', (t) => {
  const dir = scratch(t);
  mkdirSync(dir, { recursive: true });
  appendFileSync(path.join(dir, `${dayOf(T0)}.jsonl`), `${JSON.stringify({ t: 'wait', id: 'a/w1:p1#1', at: T0 })}\n{"t":"end","id":"a/w1:p1#1","a`);
  assert.deepEqual(readDays(dir, [dayOf(T0)]).map((event) => event.t), ['wait']);
  assert.deepEqual(parseLines('not json\n{"t":"other","at":1}\n{"t":"end","at":"soon"}\n'), []);
});

test('day files older than five weeks are cleared out, and nothing else in the folder is', (t) => {
  const dir = scratch(t);
  mkdirSync(dir, { recursive: true });
  const days = daysBack(T0, KEEP_DAYS + 3);
  for (const day of days) writeFileSync(path.join(dir, `${day}.jsonl`), '');
  writeFileSync(path.join(dir, 'notes.txt'), 'the owner\'s own');
  const removed = pruneDays(dir, T0);
  assert.equal(removed.length, 3);
  assert.deepEqual(readdirSync(dir).sort(), [...days.slice(0, KEEP_DAYS).map((day) => `${day}.jsonl`), 'notes.txt'].sort());
});

test('the command that reads another bridge\'s log holds day names only', () => {
  assert.equal(theirsCommand(['2026-12-22', '2026-12-21', '; rm -rf ~']), 'cd ~/.config/herdr-world/waits 2>/dev/null && cat 2026-12-21.jsonl 2026-12-22.jsonl 2>/dev/null; true');
  assert.deepEqual(daysBack(new Date(2026, 2, 1, 0, 30).getTime(), 3), ['2026-03-01', '2026-02-28', '2026-02-27']);
});

test('a log that cannot be written says so once and the bridge carries on', () => {
  const said = [];
  const ledger = createLedger({ dir: '/nowhere', by: 'tower', now: () => T0, write: () => { throw new Error('disk full'); }, warn: (line) => said.push(line) });
  ledger.began('a/w1:p1#1', pane('a', 'w1:p1'), T0, false);
  ledger.ended('a/w1:p1#1', 'working', T0 + MIN);
  assert.equal(said.length, 1);
  assert.match(said[0], /could not be written.*disk full/);
  assert.equal(ledger.waits().length, 1, 'what it saw is still counted while it runs');
});
