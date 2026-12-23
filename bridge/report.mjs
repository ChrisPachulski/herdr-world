// The wait log over more than a day: a row of figures for each day, the last seven days against
// the seven before, and the commands that have support for a standing rule.
//
//   node bridge/report.mjs [folder ...] [--days 14] [--json]
//
// It reads the logs bridge/waits.mjs reads, the same way, and counts as it counts: an answer on
// the day it was given, a wait several bridges saw once. Rules are drawn as the desk draws them
// (bridge/rules.mjs), from every day of the log there is. It only reads: nothing is written, and
// nothing is sent to an agent or to anything else.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dayOf, figures, readBook, rounded } from './waits.mjs';
import { casesOf, foretell, propose, replay } from './rules.mjs';
import { dayParts } from '../world/words.js';

const MOST = 366;                                   // days of rows that can be asked for

// Midnight of the day that many days before the one now falls in, by this machine's own clock.
function startOf(now, back) {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - back);
  return date.getTime();
}

// The figures the report is made of, for the days up to the one now falls in. began is the waits
// that began within a period; the rest of a period is figures() of it, as the page shows them.
export function reckon(book, now, days = 14) {
  const over = (name, from, to) => ({ name, from, to, began: book.waits.filter((wait) => wait.since >= from && wait.since < to).length, ...rounded(figures(book, from, to)) });
  const cases = casesOf(book.waits);
  const rules = propose(cases);
  return {
    waits: book.waits.length,
    since: book.waits[0]?.since ?? null,
    days: Array.from({ length: days }, (_, i) => days - 1 - i).map((back) => over(dayOf(startOf(now, back)), startOf(now, back), back ? startOf(now, back - 1) : now)),
    weeks: [over('the last 7 days', startOf(now, 6), now), over('the 7 days before', startOf(now, 13), startOf(now, 6))],
    rules,
    asked: cases[0]?.at ?? null,
    score: replay(cases, rules),
    ahead: foretell(cases),
  };
}

const many = (n, what) => n + ' ' + what + (n === 1 ? '' : 's');

// One period as a row of words, in the page's own words for a day (world/words.js).
export function row({ name, began, answered, refused, failed, ...sums }) {
  const parts = [
    began && began + ' began',
    answered && answered + ' answered',
    ...dayParts({ answered, ...sums }).map((part) => part.toLowerCase()),
    refused && many(refused, 'send') + ' refused',
    failed && many(failed, 'send') + ' failed',
  ].filter(Boolean);
  return name + '  ' + (parts.length ? parts.join('  ') : 'nothing began or was answered');
}

// The whole report as lines.
export function report({ waits, since, days, weeks, rules, asked, score, ahead }) {
  if (!waits) return ['The wait log holds no wait.'];
  const wide = Math.max(...weeks.map((week) => week.name.length));
  const share = (n) => n + ' (' + Math.round(100 * n / score.asked) + '%)';
  const lost = score.asked - score.known;
  return [
    'The wait log: ' + many(waits, 'wait') + ' since ' + dayOf(since) + '.',
    '',
    ...days.map(row),
    '',
    ...weeks.map((week) => row({ ...week, name: week.name.padEnd(wide) })),
    '',
    'Commands with support for a standing rule (three yeses on at least two different days, and not one no anywhere): ' + rules.length + '.',
    ...rules.map((rule) => '  ' + rule.machine + '  ' + (rule.folder ?? 'every folder') + '  ' + rule.line + '  ' + rule.yes + ' yeses on ' + rule.days + ' days'),
    !score.asked ? 'No question has been answered in the log, so there is nothing to draw a rule from.'
      : 'Of ' + many(score.asked, 'question') + ' since ' + dayOf(asked) + ', ' + (rules.length ? 'these rules would have answered ' + share(score.right) + ' as the owner did and ' + score.wrong + ' otherwise' : 'no command has that yet')
        + (lost ? '; ' + lost + (lost === 1 ? ' was' : ' were') + ' answered at the terminal, where the answer is not recorded' : '') + '.'
        + (rules.length ? ' With each day judged only by the days before it: ' + share(ahead.right) + ' as the owner did, ' + ahead.wrong + ' otherwise.' : ''),
  ];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const fail = (message) => {
    console.error('FAILED: ' + message);
    process.exit(1);
  };
  const days = args.includes('--days') ? Number(args[args.indexOf('--days') + 1]) : 14;
  if (!Number.isInteger(days) || days < 1 || days > MOST) fail('--days takes a number from 1 to ' + MOST);
  let book;
  try {
    book = readBook(args.filter((arg, i) => !arg.startsWith('--') && args[i - 1] !== '--days'));
  } catch (error) {
    fail(error.code === 'ENOENT' ? 'there is no wait log at ' + error.path : error.message);
  }
  const told = reckon(book, Date.now(), days);
  console.log(args.includes('--json') ? JSON.stringify(told, null, 2) : report(told).join('\n'));
}
