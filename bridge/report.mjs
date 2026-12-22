// The log of waits as figures, day by day and week against week, and what the standing rules
// would have answered over it.
//
//   node bridge/report.mjs [days] [more log folders...]
//
// It reads this machine's own log (waits/ in the keep folder) for the last `days` days (14 by
// default) and any other log folders named after it, such as copies of the other machines'
// waits/ folders; a wait several bridges saw is counted once. It only reads.
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readDays, daysBack, fold, WAITS } from './waits.mjs';
import { figures, dayStart, lasted, hoursLost } from '../world/figures.js';
import { propose, replay, DAYS, LEAST } from './rules.mjs';

// One period's figures as a row of words: how many waited, the median and the worst wait, how
// many passed ten minutes, the agent-hours lost, questions an hour, the share answered from the
// desk, and the answers the bridge refused because the question had changed.
export function row(name, waits, period) {
  const fig = figures(waits, period);
  const refused = waits.filter((wait) => wait.start >= period.from && wait.start < period.to).reduce((sum, wait) => sum + wait.refused, 0);
  if (!fig.waits) return `${name}  no waits`;
  return [
    name,
    `${fig.waits} waits`,
    fig.medianMs === null ? 'none ended' : `median ${lasted(fig.medianMs).toLowerCase()}`,
    `worst ${lasted(fig.worstMs).toLowerCase()}`,
    `${fig.tooLong} past 10 min`,
    `${hoursLost(fig.lostMs)} agent-hours`,
    `${fig.perHour.toFixed(1)} an hour`,
    fig.deskShare === null ? 'none answered' : `${Math.round(fig.deskShare * 100)}% from the desk`,
    `${refused} refused`,
    fig.floors ? `${fig.floors} began unseen` : '',
  ].filter(Boolean).join('  ');
}

// The whole report as lines, for the last `days` days up to `now`.
export function report(waits, now, days = 14) {
  const today = dayStart(now);
  const lines = [`The log of waits: ${waits.length} waits read, ${waits.filter((wait) => wait.seenBy.length > 1).length} of them seen by more than one bridge and counted once.`, ''];
  for (let back = days - 1; back >= 0; back -= 1) {
    const from = dayStart(today - back * 86400000 + 43200000);
    const date = new Date(from);
    const name = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    lines.push(row(name, waits, { from, to: dayStart(from + 36 * 3600000), now }));
  }
  const week = (n) => ({ from: dayStart(today - (7 * n + 6) * 86400000 + 43200000), to: dayStart(today - 7 * n * 86400000 + 36 * 3600000), now });
  lines.push('', row('the last 7 days  ', waits, week(0)), row('the 7 days before', waits, week(1)), '');
  const period = { from: now - DAYS * 86400000, to: now + 1 };
  const rules = propose(waits, period);
  const done = replay(waits, rules, period);
  lines.push(`Standing rules the last ${DAYS} days support (asked at least ${LEAST} times, answered Yes each time, never refused): ${rules.length}.`);
  for (const rule of rules) lines.push(`  ${rule.machine}  ${rule.folder}  ${rule.tool}: ${rule.command}  (Yes ${rule.yes} times)`);
  lines.push(done.questions
    ? `Of ${done.questions} questions answered in those days they would have answered ${done.covered} as the owner did (${Math.round((done.covered / done.questions) * 100)}%), ${done.wrong} that the owner refused, and ${done.silent} where the log cannot tell; ${done.unknown} were answered out of the log's sight.`
    : 'No answered question is in the log for those days.');
  return lines;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [first, ...rest] = process.argv.slice(2);
  const days = /^\d+$/.test(first ?? '') ? Math.max(1, Math.min(35, Number(first))) : 14;
  const folders = [path.join(process.env.HERDR_WORLD_KEEP || path.join(os.homedir(), '.config', 'herdr-world'), WAITS), ...(/^\d+$/.test(first ?? '') ? rest : [first, ...rest].filter(Boolean))];
  const now = Date.now();
  const events = folders.flatMap((folder) => readDays(folder, daysBack(now, days + 1)));
  for (const line of report(fold(events), now, days)) console.log(line);
}
