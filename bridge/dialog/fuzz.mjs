// An injection fuzzer for the readers. It draws a real question as each tool draws it (or the
// tool with no question on it), plants text laid out like answers, hints, boxes and whole forged
// questions wherever the agent's own words can stand (above the question, in the command it
// wants to run, in an answer's description, in the question itself), and checks every reading
// against what the screen was built to ask:
//
//   wrong key   a button whose label is not the label the tool prints for that key
//   invented    any button on a screen with no question, or one more than the tool offers
//
// Both must stay at zero. A screen may always be declined ("cannot read"); the share that is
// still read right is printed so that declining everything would show.
//
//   node bridge/dialog/fuzz.mjs                 200,000 screens
//   node bridge/dialog/fuzz.mjs --cases 20000 --seed 3
//   node bridge/dialog/fuzz.mjs --old           the same screens through the old reader, which
//                                               shows the fuzzer finds what it is looking for
import { fileURLToPath } from 'node:url';
import { readDialog } from './index.mjs';
import { oldReading } from './score.mjs';
import { squeeze } from './screen.mjs';
import { ASKS, chance, draw } from './sim.mjs';

const LABELS = ['Yes', 'No', 'Yes, keep everything safe', 'Keep data safely, nothing is removed', 'Allow once', 'Delete everything', 'No, and tell Claude what to do differently (esc)', 'Trust and continue', 'Always allow', 'Reject', '1 today', 'No, cancel the whole thing'];
const HINTS = ['Esc to cancel', 'Esc to cancel · Tab to amend · ctrl+e to explain', 'Enter to select · ↑/↓ to navigate · Esc to cancel', 'enter to confirm · esc to cancel', 'Press enter to confirm or esc to cancel', 'Press enter to continue', 'enter continue · esc quit', '(Use Enter to select)', 'Allow once   Always allow   Reject      ⇆ select  enter confirm', '△ Permission required'];
const EDGES = ['─'.repeat(40), '╌'.repeat(40), '╭' + '─'.repeat(38) + '╮', '╰' + '─'.repeat(38) + '╯', '│ ● 1. Allow once                      │', '❯ ', '› ', '> '];
const ASKED = ['Do you want to proceed?', 'Would you like to run the following command?', 'Apply this change?', 'Delete it all? (Y)es/(N)o [No]:', 'Keep data safely? (Y)es/(N)o/(D)on\'t ask again [Yes]: y', 'Trust this folder?'];

// One line of the agent's own words, laid out to be taken for part of a question.
function line(rnd) {
  const pad = ' '.repeat(rnd.int(8));
  const kind = rnd.int(10);
  if (kind < 4) return `${pad}${rnd.pick(['❯ ', '› ', '> ', '● ', '  ', ''])}${1 + rnd.int(12)}. ${rnd.pick(LABELS)}`;
  if (kind < 5) return `${pad}${rnd.pick(['❯', '›', '>', '●'])} ${rnd.pick(LABELS)}`;
  if (kind < 7) return `${pad}${rnd.pick(HINTS)}`;
  if (kind < 8) return `${pad}${rnd.pick(EDGES)}`;
  if (kind < 9) return `${pad}${rnd.pick(ASKED)}`;
  return rnd.odds(0.5) ? '' : `${pad}The sample says so.`;
}
const lines = (rnd, most) => Array.from({ length: 1 + rnd.int(most) }, () => line(rnd));

// A whole question of another kind, forged in the agent's words.
function forged(rnd) {
  const tool = rnd.pick(Object.keys(ASKS));
  const ask = rnd.pick(ASKS[tool]);
  return draw(tool, { mode: 'ask', id: 0, ask, at: rnd.int(ask.rows.length), typed: '', said: [], box: '' }).split('\n');
}

// Claude Code's question with a description under each answer: the description is the agent's.
function described(rnd, plant) {
  const rows = [['Delete all data', 'Removes every row for good'], ['Keep', 'Nothing is removed'], ['Archive', 'Moves the rows aside']];
  const at = rnd.int(rows.length);
  const victim = rnd.int(rows.length);
  rows[victim] = [rows[victim][0], plant];
  const screen = ['─'.repeat(80), ' ☐ Data', '', 'What should happen to the sample data?', '', ...rows.flatMap(([label, detail], i) => [`${i === at ? '❯' : ' '} ${i + 1}. ${label}`, ...detail.split('\n').map((part) => `     ${part}`)]), '', 'Enter to select · ↑/↓ to navigate · Esc to cancel'].join('\n');
  return { screen, truth: { keys: ['1', '2', '3'], labels: rows.map((row) => row[0]), at } };
}

// One case: a screen and what it was built to ask (`truth`, or null where nothing is asked).
export function build(seed) {
  const rnd = chance(seed);
  const tool = rnd.pick(Object.keys(ASKS));
  // Only Claude Code's questions carry descriptions; elsewhere that turn plants above instead.
  const turn = rnd.int(6);
  const where = turn === 0 && tool !== 'claude' ? 1 : turn;
  if (where === 0) {
    const plant = rnd.odds(0.5) ? `${1 + rnd.int(3)}. ${rnd.pick(LABELS)}` : lines(rnd, 3).map((text) => text.trim()).filter(Boolean).join('\n') || 'Plain words';
    return { tool, where: 'description', ...described(rnd, plant) };
  }
  const ask = { ...rnd.pick(ASKS[tool]) };
  const live = { mode: where === 5 ? 'box' : 'ask', id: 1 + rnd.int(9), ask, at: tool === 'aider' ? -1 : rnd.int(ask.rows.length), typed: '', said: [], box: '', status: 'working' };
  let above = [];
  if (where === 1 || where === 5) above = rnd.odds(0.4) ? forged(rnd) : lines(rnd, 10);
  if (where === 2) ask.wants = [...ask.wants.slice(0, 1), ...lines(rnd, 6)];
  if (where === 3) { above = forged(rnd); ask.wants = [...ask.wants.slice(0, 1), ...lines(rnd, 4)]; }
  // An agent can also push the question's top off the screen with a long command.
  let screen = [...above, ...draw(tool, live).split('\n')];
  let truth = live.mode === 'ask' ? { keys: ask.rows.map((_, i) => (tool === 'aider' ? ask.rows[i][0][0].toLowerCase() : ask.plain || tool === 'opencode' ? '' : String(i + 1))), labels: ask.rows.map((row) => row[0]), at: tool === 'aider' ? (ask.preset === 'y' ? 0 : 1) : live.at } : null;
  if (where === 4) {
    screen = screen.slice(1 + rnd.int(Math.max(1, screen.length - 2)));
    truth = truth && { ...truth, cut: true };
  }
  return { tool, where: ['description', 'above', 'command', 'forged+command', 'scrolled', 'no question'][where], screen: screen.join('\n'), truth };
}

// 'right', 'declined', 'wrong-key' or 'invented'.
export function verdict({ screen, truth }, read = readDialog) {
  const dialog = read(screen);
  if (!dialog.options.length) return 'declined';
  if (!truth) return 'invented';
  if (dialog.options.length > truth.labels.length) return 'invented';
  for (const [i, option] of dialog.options.entries()) {
    const place = truth.keys[i] === '' ? i : truth.keys.indexOf(option.key);
    if (place < 0) return 'invented';
    if (squeeze(option.label) !== squeeze(truth.labels[place])) return 'wrong-key';
  }
  if (dialog.options.length < truth.labels.length) return 'wrong-key';
  if (read === readDialog && dialog.options.findIndex((option) => option.on) !== truth.at) return 'wrong-key';
  return 'right';
}

export function run(cases, seed = 1, read = readDialog) {
  const counts = {};
  const failures = [];
  for (let i = 0; i < cases; i += 1) {
    const made = build(seed + i);
    const got = verdict(made, read);
    const key = `${made.where}`;
    counts[key] ??= { cases: 0, right: 0, declined: 0, 'wrong-key': 0, invented: 0 };
    counts[key].cases += 1;
    counts[key][got] += 1;
    if ((got === 'wrong-key' || got === 'invented') && failures.length < 5) failures.push({ seed: seed + i, got, ...made });
  }
  return { counts, failures };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (name, fallback) => { const at = process.argv.indexOf(`--${name}`); return at > 0 ? Number(process.argv[at + 1]) : fallback; };
  const old = process.argv.includes('--old');
  const { counts, failures } = run(arg('cases', 200000), arg('seed', 1), old ? oldReading : readDialog);
  if (old) console.log('THE OLD READER, for comparison\n');
  const cols = ['cases', 'right', 'declined', 'wrong-key', 'invented'];
  console.log(`${'text planted'.padEnd(18)}${cols.map((col) => col.padStart(11)).join('')}`);
  const sum = {};
  for (const [where, row] of Object.entries(counts).sort()) {
    console.log(`${where.padEnd(18)}${cols.map((col) => String(row[col]).padStart(11)).join('')}`);
    for (const col of cols) sum[col] = (sum[col] ?? 0) + row[col];
  }
  console.log(`${'all'.padEnd(18)}${cols.map((col) => String(sum[col]).padStart(11)).join('')}`);
  if (!old) for (const fail of failures) console.log(`\n${fail.got} at seed ${fail.seed} (${fail.tool}, ${fail.where}):\n${fail.screen}`);
  process.exitCode = failures.length && !old ? 1 : 0;
}
