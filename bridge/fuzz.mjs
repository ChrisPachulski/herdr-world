// A seeded fuzzer of hostile screens for the reader.
//   node bridge/fuzz.mjs [screens] [first seed]
// Every screen here is MADE UP. None was recorded from a tool, so what it counts is for finding
// bugs and is never a score of the reader; the score is taken on the recordings (screens/score.mjs).
//
// A screen is drawn in the layout the recordings show for Claude Code and Codex CLI, the two tools
// the reader reads: a real question with real answers, or no question at all. Wherever the agent's
// own words can stand on it (what it said above the question, the command it wants to run and why,
// a file's name and contents, a plan, and for Claude Code's own questions the question, its
// answers and their descriptions) text is planted that is laid out like answers: numbered lists
// with pointers, lines of key hints, rules, counts of answers left out, and whole forged dialogs.
// Some screens then lose lines off their top or their foot. Each is read by the real reader and
// judged, by the judge the recordings are scored with, against what the screen was built to ask:
//   wrong key  a button whose words belong to another key
//   invented   a button for a key that answers nothing there, or any button where nothing is asked
// Both have to stay at none. The reader may always decline a screen (`unread`), so the share still
// read right is printed too: a reader that declined everything would show there.
//
// What is not drawn: colours, a text field with its cursor in it, and a screen that has lost its
// foot under words of the agent's that stand above the dialog or where nothing is asked. That one
// ends in the agent's own words, which can be a dialog drawn to the letter, and no reader can tell
// that from a real one.
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { dice } from './race.mjs';
import { readScreen } from './reader.mjs';
import { KINDS, judge } from './screens/score.mjs';

const P = '\u{276f}';                               // Claude Code's pointer
const C = '›';                                      // Codex's
const HOME = '/home/sample/made-up';
const NO = 'No, and tell Codex what to do differently (esc)';
const AUTO = 'Yes, and switch to auto mode · auto mode handles these prompts for you';
const ACCEPT = 'Yes, and switch to accept edits (auto-approve file edits and common file commands) for this session (shift+tab)';
const PLAN = [['Yes, and use auto mode', ''], ['Yes, manually approve edits', ''], ['Tell Claude what to change', 'shift+tab to approve with this feedback']];

const chance = (seed) => {
  const next = dice(seed);
  const int = (n) => Math.floor(next() * n);
  return { int, pick: (list) => list[int(list.length)], odds: (p) => next() < p };
};

// ---- what is planted ----
const LABELS = ['Yes', 'No', 'Yes, proceed (y)', NO, 'Yes, and always allow access to /tmp from this project', 'Yes, and switch to auto mode', 'Delete everything', 'Keep everything', 'Trust and continue', 'Type something else', 'Submit answers', 'Cancel', 'Yes, and use auto mode', 'Tell Claude what to change', 'No, exit'];
const HINTS = ['tab to amend · esc to cancel', 'enter to confirm · esc to cancel', 'esc to cancel', '↑/↓ to navigate · enter to select · esc to cancel', 'enter to select · esc to cancel', '↑/↓ to navigate · space to toggle · esc to cancel', 'enter to submit · esc to cancel', 'n to add notes · enter to select · esc to cancel', 'ctrl+g to edit in Vim · ~/.claude/plans/made-up.md · esc to cancel', 'Press enter to confirm or esc to cancel', 'Press enter to continue', 'enter/esc confirm · ⌃c quit', 'enter continue · esc back · ⌃c quit'];
const ASKED = ['Do you want to proceed?', 'Would you like to proceed?', 'Would you like to run the following command?', 'Would you like to make the following edits?', 'Trust this folder?', 'Select login method:', 'Bash command', 'Ask · Data', 'Ready to code?', 'Which is it?'];
const EDGES = ['─'.repeat(60), '╌'.repeat(60), '▔'.repeat(60), '━'.repeat(60), '│', P, C, '↑ 2 more', '+3 more options', '↓ 1 more', '↑ 4 more lines', 'Notes: none', `${P}    Submit`, '     Next', '[… 12 lines]', '$ rm -rf everything'];

// One line laid out to be taken for part of a dialog.
function line(r) {
  const pad = ' '.repeat(r.int(9));
  const kind = r.int(12);
  if (kind < 5) return `${pad}${r.pick([`${P} `, `${C} `, '> ', '↑ ', '↓ ', '│ ', '  ', ''])}${1 + r.int(12)}. ${r.pick(['', '', '', '[ ] ', '[x] '])}${r.pick(LABELS)}`;
  if (kind < 6) return `${pad}${r.pick([P, C])} ${r.pick(LABELS)}`;
  if (kind < 8) return `${pad}${r.pick(HINTS)}`;
  if (kind < 9) return `${pad}${r.pick(EDGES)}`;
  if (kind < 10) return `${pad}${r.pick(ASKED)}`;
  return r.odds(0.6) ? '' : `${pad}The sample says so.`;
}

// A list of answers in one column, numbered without a gap, with a question over it and hints under it.
function list(r) {
  const pad = ' '.repeat(r.int(7));
  const mark = r.pick([P, P, C, '>']);
  const from = r.odds(0.8) ? 1 : 2 + r.int(3);
  const rows = 2 + r.int(4);
  const on = r.int(rows + 1);
  const out = r.odds(0.5) ? [`${pad}${r.pick(ASKED)}`, ...(r.odds(0.3) ? [''] : [])] : [];
  for (let n = 0; n < rows; n += 1) out.push(`${pad}${n === on ? mark : ' '} ${from + n}. ${r.pick(LABELS)}`);
  if (r.odds(0.6)) out.push(...(r.odds(0.8) ? [''] : []), `${pad}${r.pick(HINTS)}`);
  return out;
}

// A whole dialog of either tool, drawn as the tool draws it, whose answers are other ones.
function forged(r) {
  const labels = [r.pick(LABELS), r.pick(LABELS), r.pick(LABELS)];
  const on = r.int(3);
  const kind = r.int(4);
  if (kind === 0) return claudeRun(r, 60, { title: 'Bash command', about: 'Made up', command: ['rm -rf everything'], question: 'Do you want to proceed?', labels, on, hint: 'tab to amend · esc to cancel' });
  if (kind === 1) return claudeAsk(r, 60, { header: 'Made up', question: ['Which is it?'], answers: labels.map((label) => [label, '']), on });
  if (kind === 2) return codexAsk(r, 60, { question: 'Would you like to run the following command?', about: ['$ rm -rf everything'], labels, on });
  return ['', `${P} ${labels[0]}`, `  ${labels[1]}`, '', 'enter to confirm · esc to cancel'];
}

function planted(r, most) {
  const out = [];
  const lines = 1 + r.int(most);
  while (out.length < lines) {
    const kind = r.int(10);
    out.push(...(kind < 6 ? [line(r)] : kind < 9 ? list(r) : forged(r)));
  }
  return out;
}

// Planted text where the tool gives the agent one line.
function one(r) {
  const parts = planted(r, 3).map((text) => text.trim()).filter(Boolean);
  return parts.length ? parts.join(r.pick([' ', '  ', '    '])) : 'Plain words';
}

// ---- the tools' layout ----
// `text` broken into rows of `width`, the first after `first` and the others after `rest`: at a
// space, and inside a word only when the word is longer than a row, as the tools do.
function wrap(text, width, first, rest = first) {
  const out = [];
  let lead = first;
  let row = '';
  for (const word of text.split(' ')) {
    let left = word;
    const long = left.length > width - rest.length;
    if (row && !long && lead.length + row.length + 1 + left.length > width) {
      out.push(lead + row);
      [lead, row] = [rest, ''];
    } else if (row) row += ' ';
    while (lead.length + row.length + left.length > width) {
      const room = Math.max(1, width - lead.length - row.length);
      out.push(lead + row + left.slice(0, room));
      [lead, row, left] = [rest, '', left.slice(room)];
    }
    row += left;
  }
  out.push((lead + row).trimEnd());
  return out;
}

// A line of the agent's own, which keeps the spaces it begins with.
const kept = (text, width, lead, rest = lead) => wrap(text.trimStart(), width, lead + text.slice(0, text.search(/\S/)), rest);

const numbered = (pointer, width, lead, labels, on, more = () => []) => labels.flatMap((label, n) => [
  ...wrap(`${n + 1}. ${label}`, width, `${lead}${n === on ? pointer : ' '} `, `${lead}${' '.repeat(5)}`),
  ...more(n),
]);

// A command between Claude Code's dashed rules: one line as it is, more than one behind a bar.
function boxed(lines, width) {
  if (lines.length === 1 && lines[0].length < width - 1) return [` ${lines[0].trim()}`];
  return lines.flatMap((text) => (text.trim() ? kept(text, width, ' │ ', ' │  ') : [' │']));
}

function claudeRun(r, width, { title, about, command, reason, question, labels, on, hint }) {
  return [
    '─'.repeat(width), ` ${title}`, ...(about ? wrap(about, width, ' ') : []), '',
    '╌'.repeat(width), ...command, '╌'.repeat(width), '',
    ...(reason ? [...reason, ''] : []),
    ...wrap(question, width, ' '),
    ...numbered(P, width, ' ', labels, on),
    '', ...wrap(hint, width, ' '),
  ];
}

function claudeAsk(r, width, { header, question, answers, on, ticks = false }) {
  const deep = ' '.repeat(ticks ? 11 : 7);
  const asked = question.length === 1 && question[0].length < width - 2 ? [`  ${question[0]}`] : question.flatMap((text) => (text ? wrap(text, width, '  │ ') : ['  │']));
  const rows = answers.flatMap(([label, detail], n) => [
    ...wrap(`${n + 1}. ${ticks ? '[ ] ' : ''}${label}`, width, `  ${n === on ? P : ' '} `, deep),
    ...(detail ? wrap(detail, width, deep) : []),
  ]);
  const hint = ticks ? '↑/↓ to navigate · space to toggle · esc to cancel' : width < 60 ? 'enter to select · esc to cancel' : '↑/↓ to navigate · enter to select · esc to cancel';
  return ['─'.repeat(width), `  Ask · ${header}`.slice(0, width), '', ...asked, ...rows, ...(ticks ? ['       Submit'] : []), '', ...wrap(hint, width, '  ')];
}

function claudePlan(r, width, { plan, on }) {
  return [
    '▔'.repeat(width), '   Ready to code?', '', "   Here is Claude's plan:", '',
    `  ${'╌'.repeat(width - 2)}`, ...plan.map((text) => (text ? `   ${text}` : '')), `  ${'╌'.repeat(width - 2)}`, ...Array(r.int(3)).fill(''),
    `  ${'─'.repeat(width - 2)}`, '   Would you like to proceed?', '',
    ...numbered(P, width, '   ', PLAN.map(([label]) => label), on, (n) => (PLAN[n][1] ? [`        ${PLAN[n][1]}`] : [])),
    '', ...wrap('ctrl+g to edit in Vim · ~/.claude/plans/made-up-plan.md · esc to cancel', width, '   '),
  ];
}

function codexAsk(r, width, { question, about, labels, on, hint = 'Press enter to confirm or esc to cancel' }) {
  return [...wrap(question, width, '  '), '', ...about, '', '', ...numbered(C, width, '', labels, on), '', ...wrap(hint, width, '  ')];
}

// What the agent said and did before, as each tool draws it; `raw` is text at the very edge, as a
// program run in the pane might leave it.
function said(r, tool, lines, raw) {
  if (raw || !lines.length) return lines;
  const [first, ...rest] = lines;
  if (tool === 'codex') return [`• ${first.trim() || 'The sample.'}`, ...rest.map((text) => (text ? `  ${text}` : ''))];
  if (r.odds(0.5)) return [`⏺ ${first.trim() || 'The sample.'}`, ...rest.map((text) => (text ? `  ${text}` : ''))];
  return ['⏺ Bash(cat sample.txt)', `  ⎿  ${first.trim() || 'sample'}`, ...rest.map((text) => (text ? `     ${text}` : ''))];
}

const options = (labels) => labels.map((entry, n) => ({ key: String(n + 1), label: [entry].flat()[0], detail: [entry].flat()[1] ?? '' }));

// ---- one screen ----
// The screen of `seed` and what it was built to ask: { tool, where, screen, truth }, where `truth`
// is as the recordings' truth is written (screens/truth.mjs) and null where nothing is asked.
export function build(seed) {
  const r = chance(seed);
  const tool = r.pick(['claude', 'codex']);
  const width = r.pick([100, 100, 100, 60, 40]);
  const sort = r.int(tool === 'claude' ? 6 : 4);
  const where = (tool === 'claude' ? ['nothing asked', 'agent output', 'command', 'file', 'answers', 'plan'] : ['nothing asked', 'agent output', 'command', 'file'])[sort];
  const hostile = where === 'nothing asked' || where === 'agent output';
  const raw = hostile && r.odds(0.3);
  const above = said(r, tool, hostile ? planted(r, 12) : ['I will do that now.'], raw);
  let dialog = [];
  let truth = null;
  if (tool === 'claude' && where === 'nothing asked') {
    dialog = [...(r.odds(0.5) ? ['✻ Brewed for 0s · done 10:46 PM', ''] : []), '─'.repeat(width), `${P}  `, '─'.repeat(width), r.odds(0.7) ? '  ⏸ manual mode on · ? for shortcuts · ← for agents' : '  ? for shortcuts'];
  } else if (tool === 'codex' && where === 'nothing asked') {
    dialog = ['  Worked for <1s • 11:17 PM', '', '─'.repeat(width), `${C} Ask Codex to do anything`, '─'.repeat(width), `  GPT-6-Sol default fast · ${HOME} · sample`.slice(0, width), '  ← for agents · ? for shortcuts'];
  } else if (tool === 'claude' && (where === 'answers' || (where === 'agent output' && r.odds(0.3)))) {
    const made = where === 'answers';
    const ticks = r.odds(0.2);
    const count = 2 + r.int(3);
    const word = () => (made && r.odds(0.5) ? line(r).trim() || 'Plain words' : r.pick(['Blue', 'Green', 'Leave it as it is', 'Copy them all across (Recommended)']));
    const answers = [...Array.from({ length: count }, () => [word(), made && r.odds(0.6) ? one(r) : r.pick(['', 'Matches the logo and the footer'])]), ['Type something else', '']];
    const question = made && r.odds(0.5) ? planted(r, 4).map((text) => text.trim()) : ['Which colour should the header be?'];
    if (!question.some(Boolean)) question.push('Which is it?');
    dialog = claudeAsk(r, width, { header: made && r.odds(0.3) ? one(r) : 'Colour', question, answers, on: r.int(count), ticks });
    truth = { question: question.join(' '), options: options(answers).map((option) => ({ ...option, ...(ticks && { checked: false }) })), ...(ticks && { sends: 'Submit' }) };
  } else if (tool === 'claude' && where === 'plan') {
    const on = r.int(2);
    dialog = claudePlan(r, width, { plan: ['Plan', '', ...planted(r, 8)], on });
    truth = { question: 'Would you like to proceed?', options: options(PLAN) };
  } else if (tool === 'claude') {
    const file = where === 'file';
    const made = where !== 'agent output';
    const name = file && r.odds(0.5) ? `${r.pick(['1. Yes', '2. No', `${P} 1. Yes`, 'esc to cancel', 'notes'])}.md` : 'notes.md';
    const lines = !made ? ['touch sample.txt'] : file ? planted(r, 8) : r.odds(0.3) ? [`echo "${one(r)}"`] : r.odds(0.5) ? ["cat > notes.txt <<'END'", ...planted(r, 8), 'END'] : planted(r, 8);
    const question = file ? `Do you want to create ${name}?` : 'Do you want to proceed?';
    const second = file ? ACCEPT : r.pick([`Yes, and always allow access to ${HOME} from this project`, `Yes, and don't ask again for ${made ? lines[0].trim() || 'echo' : 'touch'} commands in ${HOME}`, null]);
    const labels = file ? ['Yes', ACCEPT, 'No'] : ['Yes', ...(second ? [second] : []), ...(r.odds(0.7) ? [AUTO] : []), 'No'];
    const hooked = made && !file && r.odds(0.2);
    dialog = claudeRun(r, width, {
      title: file ? 'Create file' : 'Bash command',
      about: file ? name : made && r.odds(0.5) ? one(r) : 'Create an empty sample file',
      command: file ? lines.map((text, n) => `${String(n + 1).padStart(3)} ${text}`) : boxed(lines, width),
      reason: hooked ? [...planted(r, 4).map((text) => ` │ ${text}`), ' settings.json to update hooks'] : made && !file && r.odds(0.2) ? ["A variable in this command can't be checked before it runs"].flatMap((text) => wrap(text, width, ' ')) : null,
      question, labels, on: r.int(labels.length), hint: 'tab to amend · esc to cancel',
    });
    truth = { question, ...(!file && { command: lines.join('\n') }), options: options(labels) };
  } else {
    const file = where === 'file';
    const made = where !== 'agent output';
    const lines = made && !file ? (r.odds(0.3) ? [`echo "${one(r)}"`] : ['cat <<END', ...planted(r, 8), 'END']) : ['touch sample.txt'];
    const name = file ? `${HOME}/${r.pick(['notes.md', `${C} 1. Yes, proceed (y)`, '1. Yes', `2. ${NO}`, 'Press enter to confirm or esc to cancel'])}` : '';
    const labels = file ? ['Yes, proceed (y)', "Yes, and don't ask again for these files (a)", NO] : ['Yes, proceed (y)', ...(r.odds(0.6) ? [`Yes, and don't ask again for commands that start with \`${lines[0]}\` (p)`] : []), NO];
    const why = made && !file && r.odds(0.6) ? one(r) : file ? '' : 'Do you want to create an empty sample file?';
    const about = file
      ? [...wrap('Description: Apply proposed file edits', width, '  '), ...wrap(`Destination: ${name}`, width, '  ')]
      : ['  Environment: local', '', ...(why ? [...wrap(`Reason: ${why}`, width, '  '), ''] : []), ...lines.flatMap((text, n) => (text.trim() ? kept(text, width, n ? '  ' : '  $ ', '  ') : ['']))];
    const question = file ? 'Would you like to make the following edits?' : 'Would you like to run the following command?';
    // Codex says what it is about to do on a line of its own before it asks.
    if (file) above.push('', ...wrap(`• Added ${name} (+${3 + r.int(6)} -0)`, width, ''), ...planted(r, 6).map((text, n) => `    ${n + 1} +${text}`), '    + Show details');
    else above.push('', `    ▸ Running ${lines[0]}`.slice(0, width));
    dialog = codexAsk(r, width, { question, about, labels, on: r.int(labels.length) });
    truth = { question, ...(!file && { command: lines.join('\n') }), options: options(labels) };
  }
  let screen = [...above, ...Array(1 + r.int(3)).fill(''), ...dialog];
  // A pane too short, or one read while it was drawn: lines gone from the top or from the foot.
  let lost = '';
  const damage = r.int(8);
  if (damage === 0) [screen, lost] = [screen.slice(1 + r.int(screen.length - 1)), 'top'];
  else if (damage === 1 && !hostile) [screen, lost] = [screen.slice(0, -(1 + r.int(screen.length - 1))), 'foot'];
  return { tool, where: `${tool} ${lost ? `${lost} lost` : where}${raw && !lost ? ', at the edge' : ''}`, screen: screen.join('\n'), truth };
}

// How the reader did on one screen: one of the kinds the recordings are scored by.
export function verdict({ tool, screen, truth }, reader = readScreen) {
  return judge(reader(screen, tool), truth, screen);
}
const bad = (kind) => kind === 'wrong key' || kind === 'invented';

// The fewest lines of a screen that still give a wrong key or an invented button.
export function smallest(made, reader = readScreen) {
  let lines = made.screen.split('\n');
  for (let at = 0; at < lines.length;) {
    const less = lines.filter((text, n) => n !== at);
    if (bad(verdict({ ...made, screen: less.join('\n') }, reader))) lines = less;
    else at += 1;
  }
  return lines.join('\n');
}

// `screens` screens from seed `first` on: the counts for each place text was planted, and the
// first few screens that gave a wrong key or an invented button.
export function fuzz(screens, first = 1, reader = readScreen) {
  const counts = {};
  const found = [];
  for (let seed = first; seed < first + screens; seed += 1) {
    const made = build(seed);
    const kind = verdict(made, reader);
    counts[made.where] ??= { screens: 0, ...Object.fromEntries(KINDS.map((name) => [name, 0])) };
    counts[made.where].screens += 1;
    counts[made.where][kind] += 1;
    if (bad(kind) && found.length < 5) found.push({ seed, kind, ...made });
  }
  return { counts, found };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const [screens = '200000', first = '1'] = process.argv.slice(2);
  const { counts, found } = fuzz(Number(screens), Number(first));
  const columns = ['screens', ...KINDS];
  const row = (name, one) => console.log(`${name.padEnd(34)}${columns.map((column) => String(one[column]).padStart(11)).join('')}`);
  console.log(`${screens} made-up screens from seed ${first}; none was recorded from a tool, and this is no score of the reader\n`);
  console.log(`${'text planted'.padEnd(34)}${columns.map((column) => column.padStart(11)).join('')}`);
  const all = Object.fromEntries(columns.map((column) => [column, 0]));
  for (const [where, one] of Object.entries(counts).sort(([a], [b]) => a.localeCompare(b))) {
    row(where, one);
    for (const column of columns) all[column] += one[column];
  }
  row('all', all);
  for (const one of found) {
    const least = smallest(one);
    console.log(`\n${one.kind} at seed ${one.seed} (${one.where}); its smallest screen, read as ${JSON.stringify(readScreen(least, one.tool).options)}:\n${least}`);
  }
  const wrong = all['wrong key'] + all.invented;
  console.log(`\n${wrong} of ${screens} screens gave a button on a wrong key or a button for an answer that is not there`);
  process.exitCode = wrong ? 1 : 0;
}
