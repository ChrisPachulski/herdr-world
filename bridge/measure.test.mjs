// What the day's measurement adds up to, on made-up notes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spread, summarize } from './measure.mjs';

test('the spread of a list is its least, median, 90th, 99th and most', () => {
  assert.equal(spread([]), null);
  assert.deepEqual(spread([5]), { n: 1, least: 5, median: 5, p90: 5, p99: 5, most: 5 });
  const hundred = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.deepEqual(spread(hundred), { n: 100, least: 1, median: 50, p90: 90, p99: 99, most: 100 });
});

test('the report sets the line against polling: programs an hour, processor time, and how much sooner each wait showed', () => {
  const seen = {
    polling: new Map([['mac/w1:p1#4', 5000], ['mac/w1:p2#7', 9000], ['tower/w2:p1#3', 20000]]),
    line: new Map([['mac/w1:p1#4', 2100], ['mac/w1:p2#7', 9300], ['tower/w2:p1#3', 16100], ['tower/w2:p1#5', 30000]]),
  };
  const at = (all, total, cpu, machines = []) => ({ starts: { all, total }, cpu: { user: cpu, system: 0 }, machines });
  const first = { polling: at(100, { herdr: 90, ssh: 10 }, 1e6), line: at(20, { herdr: 12, ssh: 8 }, 1e6) };
  const last = {
    polling: at(6600, { herdr: 6400, ssh: 200 }, 61e6),
    line: at(32, { herdr: 18, ssh: 14 }, 13e6, [{ id: 'mac', source: 'local', line: { state: 'live', via: 'socket', falls: 0, reason: null, trip: { median: 1, p99: 3, worst: 9 } } }, { id: 'none', source: 'none', line: null }]),
  };
  const report = summarize(seen, first, last, 2 * 3600000);
  assert.equal(report.hours, 2);
  assert.deepEqual(report.polling, { programsStartedAnHour: 3250, programsStarted: { herdr: 6310, ssh: 190 }, processorSecondsAnHour: 30 });
  assert.deepEqual(report.line, { programsStartedAnHour: 6, programsStarted: { herdr: 6, ssh: 6 }, processorSecondsAnHour: 6 });
  assert.equal(report.waitsBothShowed, 3);
  assert.deepEqual(report.lineSoonerByMs, { n: 3, least: -300, median: 2900, p90: 3900, p99: 3900, most: 3900 });
  assert.equal(report.lineLaterByOverAQuarterSecond, 1);
  assert.equal(report.waitsOnlyTheLineShowed, 1, 'a wait too short for a poll to catch');
  assert.equal(report.waitsOnlyPollingShowed, 0);
  assert.deepEqual(report.lineSoonerByMsByMachine.tower, { n: 1, least: 3900, median: 3900, p90: 3900, p99: 3900, most: 3900 });
  assert.deepEqual(report.lines, [{ machine: 'mac', source: 'local', state: 'live', via: 'socket', fell: 0, reason: null, readTookMs: { median: 1, p99: 3, worst: 9 } }, { machine: 'none', source: 'none', state: 'none' }]);
});
