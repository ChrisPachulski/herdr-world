// Score a reading against what a screen really asks (fixtures/truth.json). The verdicts, worst
// first: a label on a key that is not that key's ("wrong-key"), buttons where there is no
// question or for answers that are not there ("invented"), a question shown with keys nobody can
// see the meaning of ("blind", only the old reader did this), an honest "cannot-read" of a real
// question, a reading with the keys right and something else off ("partial"), and "right".
//
//   node bridge/dialog/score.mjs          the table, new readers beside the old one
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readDialog } from './index.mjs';
import { parseDialog as oldRead } from './old.mjs';
import { squeeze } from './screen.mjs';

const here = new URL('./fixtures/', import.meta.url);
export const TRUTH = JSON.parse(readFileSync(new URL('truth.json', here), 'utf8'));
export const screenOf = (entry) => readFileSync(new URL(entry.file, here), 'utf8');

const same = (a, b) => squeeze(a ?? '') === squeeze(b ?? '');

// `got`: { question, wants, options: [{ key, label, detail }], blind } as either reader gives it.
export function judge(expect, got) {
  const options = got.options ?? [];
  if (!expect) return options.length ? 'invented' : got.blind ? 'blind' : 'honest';
  if (!options.length) return got.blind ? 'blind' : 'cannot-read';
  const truth = expect.o.map(([key, label, detail = ''], i) => ({ key: key || String(i + 1), label, detail }));
  let partial = options.length !== truth.length || !same(got.question, expect.q) || expect.w !== undefined && !same(got.wants, expect.w);
  const seen = new Set();
  for (const [i, option] of options.entries()) {
    const key = option.key || String(i + 1);
    if (seen.has(key)) return 'wrong-key';
    seen.add(key);
    const real = truth.find((item) => item.key === key);
    if (!real) return 'invented';
    if (!same(option.label, real.label) && !same(`${option.label} ${option.detail ?? ''}`, `${real.label} ${real.detail}`)) return 'wrong-key';
    if (!same(option.detail, real.detail)) partial = true;
  }
  return partial ? 'partial' : 'right';
}

export function newReading(screen) {
  const dialog = readDialog(screen);
  return { question: dialog.question, wants: dialog.wants, options: dialog.options, blind: false, tool: dialog.tool, unread: dialog.unread };
}

// The old reader's answer as its page showed it: numbered answers as buttons; an arrow list as
// Up, Down and a named Enter; and failing both, six spare keys under whatever line it took for
// the question, with the foot of the screen hidden.
export function oldReading(screen) {
  const dialog = oldRead(screen);
  if (dialog.options.length) return { question: dialog.question, wants: '', options: dialog.options, blind: false };
  if (dialog.choices.length) return { question: dialog.question, wants: '', options: dialog.choices.map((choice) => ({ key: '', label: choice.label, detail: '' })), blind: false };
  return { question: dialog.question, wants: '', options: [], blind: Boolean(dialog.question) };
}

export function tally(read, entries = TRUTH) {
  const out = {};
  for (const entry of entries) {
    const verdict = judge(entry.expect, read(screenOf(entry)));
    out[verdict] = (out[verdict] ?? 0) + 1;
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const kinds = ['right', 'partial', 'cannot-read', 'honest', 'blind', 'invented', 'wrong-key'];
  const row = (name, counts, total) => `${name.padEnd(26)} ${String(total).padStart(4)}  ${kinds.map((kind) => String(counts[kind] ?? 0).padStart(11)).join('')}`;
  console.log(`${'screens'.padEnd(26)} ${'n'.padStart(4)}  ${kinds.map((kind) => kind.padStart(11)).join('')}`);
  for (const [title, read] of [['NEW READERS', newReading], ['OLD READER', oldReading]]) {
    console.log(`\n${title}`);
    for (const origin of ['recorded', 'snapshot', 'derived', 'hostile']) {
      const entries = TRUTH.filter((entry) => entry.origin === origin);
      console.log(row(`  ${origin}`, tally(read, entries), entries.length));
    }
    for (const tool of ['claude', 'codex', 'gemini', 'opencode', 'aider']) {
      const entries = TRUTH.filter((entry) => entry.tool === tool && entry.origin !== 'hostile');
      console.log(row(`  ${tool} (not hostile)`, tally(read, entries), entries.length));
    }
    console.log(row('  all', tally(read), TRUTH.length));
  }
  console.log('\nrecorded = captured from the real tool here; snapshot = the tool\'s own test snapshots;\nderived = built from the tool\'s rendering code; hostile = hand-written to find bugs. Only\nrecorded screens are real use, and none of them is a permission prompt.');
}
