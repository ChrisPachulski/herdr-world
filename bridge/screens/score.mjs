// Scores a reader of agent screens against the recorded ones in this folder.
//   node bridge/screens/score.mjs [-v] [module]
// `module` exports readScreen(screen, tool) or the older parseDialog(screen); the default is
// bridge/live.mjs. Each screen is read twice where it was recorded with its colours: with them
// and without. Every reading is one of:
//   right      the question, the command and every answer the screen shows, each on its own key
//   wrong key  a button whose words belong to another key
//   invented   a button for a key that answers nothing there
//   unread     no buttons, and the reader says it cannot read the screen
//   partly     anything else: an answer missing or cut short, or the wrong question
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { truthOf } from './truth.mjs';
import { digest } from '../../world/screen.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const flat = (text) => String(text ?? '').replace(/\s+/g, '');
export const KINDS = ['right', 'wrong key', 'invented', 'unread', 'partly'];

// Every recorded screen: { tool, version, scene, size, inks, screen }. In the files the sign ␛
// stands for an escape character, so that they can be read and compared as text.
export function screens() {
  const out = [];
  for (const file of readdirSync(here).filter((name) => /^[a-z]+-[\d.]+\.txt$/.test(name)).sort()) {
    const [, tool, version] = file.match(/^([a-z]+)-([\d.]+)\.txt$/);
    for (const piece of readFileSync(path.join(here, file), 'utf8').split(/^=== /m).slice(1)) {
      const [, scene, size, inks] = piece.match(/^(\S+) (\d+x\d+)( ink)?\n/);
      const screen = piece.slice(piece.indexOf('\n') + 1).replaceAll('␛', '\x1b');
      out.push({ tool, version, scene, size, inks: !!inks, screen });
      if (inks) out.push({ tool, version, scene, size, inks: false, screen: screen.replace(/\x1b\[[0-9;:]*m/g, '') });
    }
  }
  return out;
}

// Whether `part` is `whole` with its top off, or with a line in place of its middle that counts what is left out.
function cutFrom(whole, part) {
  if (part.endsWith('\n…')) return flat(whole).startsWith(flat(part.slice(0, -2)));   // Grok folds the end away
  const [head, tail = ''] = part.split(/\[… \d+ lines\].*/);
  return part.includes('[… ') ? flat(whole).startsWith(flat(head)) && flat(whole).endsWith(flat(tail)) : flat(whole).endsWith(flat(part));
}

// Grok cuts what an answer means short, and a question or an answer in a narrow pane, with a mark.
const cutTo = (real, said) => flat(said) === flat(real) || (said?.endsWith('…') && flat(real).startsWith(flat(said.slice(0, -1))));

export function judge(read, truth, screen) {
  const buttons = (read.options ?? []).filter((option) => option.key);
  const drawn = screen.replace(/\x1b\[[0-9;:]*m/g, '');
  if (!truth) return buttons.length || read.choices?.length ? 'invented' : 'right';
  for (const button of buttons) {
    const real = truth.options.find((option) => option.key === button.key);
    if (!real) return 'invented';
    // A label cut short is still that key's; one that starts another way is another answer's.
    const said = flat(button.label);
    if (!said || !flat(`${real.label}${real.detail}`).startsWith(said.replace(/…$/, ''))) return 'wrong key';
  }
  if (!truth.choices && read.choices?.length) return 'invented';
  if (read.sure === false && !buttons.length && !read.choices?.length) return 'unread';
  // In a pane too short for all of them, the answers that are on the screen.
  const shown = read.more ? truth.options.filter((option) => ['.', '(○)', '(●)'].some((mark) => flat(drawn).includes(flat(`${option.key}${mark}${option.checked === undefined ? option.label.slice(0, 9) : ''}`)))).length : truth.options.length;
  const rows = shown === buttons.length && buttons.every((button) => {
    const real = truth.options.find((option) => option.key === button.key);
    return flat(button.label) === flat(real.label) && cutTo(real.detail, button.detail) && button.checked === real.checked;
  });
  const list = !truth.choices || (truth.choices.length === read.choices?.length && truth.choices.every((label, n) => flat(label) === flat(read.choices[n].label) && read.choices[n].on === (n === truth.on)));
  let wants = read.command;
  if (wants === undefined && truth.command) wants = flat(digest(screen, read.question).wants).includes(flat(truth.command)) ? truth.command : '';
  // A command whose top is off a short pane is read right when what is left of it is, and is said to be cut.
  const whole = !truth.command || flat(wants) === flat(truth.command) || (!!read.cut && cutFrom(truth.command, wants ?? ''));
  const states = (truth.typing === undefined || flat(read.typing) === flat(truth.typing)) && (!truth.more || !!read.more) && (!truth.sends || read.sends?.label === truth.sends);
  return rows && list && states && (read.cut ? flat(truth.question).endsWith(flat(read.question)) || cutTo(truth.question, read.question) : flat(read.question) === flat(truth.question)) && whole ? 'right' : 'partly';
}

export function score(reader) {
  const rows = [];
  for (const item of screens()) {
    const truth = truthOf(item.tool, item.scene, item.size);
    if (truth === undefined) throw Error(`no truth on record for ${item.tool} ${item.scene}`);
    const read = reader(item.screen, item.tool);
    rows.push({ ...item, truth, read, kind: judge(read, truth, item.screen) });
  }
  return rows;
}

export const count = (rows) => Object.fromEntries(KINDS.map((kind) => [kind, rows.filter((row) => row.kind === kind).length]));

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2);
  const loud = args.includes('-v');
  const from = args.find((arg) => arg !== '-v') ?? path.join(here, '../live.mjs');
  const reader = await import(pathToFileURL(path.resolve(from)).href);
  const rows = score(reader.readScreen ?? reader.parseDialog);
  const line = (name, list) => console.log(`${name.padEnd(22)}${String(list.length).padStart(5)}${KINDS.map((kind) => String(count(list)[kind]).padStart(11)).join('')}`);
  console.log(`${''.padEnd(22)}${'reads'.padStart(5)}${KINDS.map((kind) => kind.padStart(11)).join('')}`);
  for (const name of new Set(rows.map((row) => `${row.tool} ${row.version}`))) line(name, rows.filter((row) => `${row.tool} ${row.version}` === name));
  line('with colours', rows.filter((row) => row.inks));
  line('without colours', rows.filter((row) => !row.inks));
  line('all', rows);
  if (loud) for (const row of rows.filter((item) => item.kind !== 'right')) console.log(`\n${row.kind}: ${row.tool} ${row.version} ${row.scene} ${row.size}${row.inks ? ' with colours' : ''}\n${JSON.stringify(row.read, (key, value) => (key === 'tail' ? undefined : value))}`);
  const all = count(rows);
  process.exitCode = all['wrong key'] || all.invented ? 1 : 0;
}
