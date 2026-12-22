// How the stand-ins draw and work a question: as Claude Code does, whose dialogs the bridge has
// recordings of. A question of a tool it has none of is shown unread (bridge/reader.mjs).

const RULE = '─'.repeat(100);
const POINTER = '\u{276f}';

// A question as a test writes it, "Read A?\n1. Yes\n2. No" or "Which?\n> One\n  Two", laid out as
// Claude Code would. A screen drawn already, or one that asks nothing, comes back as it is.
export function asks(text) {
  const lines = text.split('\n');
  if (lines.some((line) => /^\s*─{10,}/.test(line)) || !lines.some((line) => /^(?:1\. |> )/.test(line))) return text;
  const first = lines.findIndex((line) => /^(?:\d+\. |> | {2}\S)/.test(line));
  const row = (line) => (/^1\. /.test(line) ? ` ${POINTER} ${line}` : /^\d+\. /.test(line) ? `   ${line}` : line.startsWith('> ') ? ` ${POINTER} ${line.slice(2)}` : ` ${line}`);
  return [RULE, ...lines.map((line, i) => (i < first ? ` ${line}` : row(line))), '', ' esc to cancel'].join('\n');
}

// The rows of the list on a screen and which of them its pointer is on, from 1; at 0 with no list.
export function listOn(screen) {
  const lines = screen.split('\n');
  const on = lines.findLastIndex((line) => /^ *\u{276f} \S/u.test(line));
  if (on < 0) return { lines, rows: [], at: 0, column: 0, numbered: false };
  const column = lines[on].indexOf(POINTER);
  const numbered = /^\d+\. /.test(lines[on].slice(column + 2));
  const isRow = (line) => !line.slice(0, column).trim() && (numbered ? /^[ \u{276f}] \d+\. /u : /^[ \u{276f}] \S/u).test(line.slice(column));
  let rows = lines.flatMap((line, i) => (isRow(line) ? [i] : []));
  if (!numbered) rows = rows.filter((i) => lines.slice(Math.min(i, on), Math.max(i, on)).every(isRow));
  return { lines, rows, at: rows.indexOf(on) + 1, column, numbered };
}

// Where `keys` put the pointer: Up from the first row goes to the last, and Down on the last stays.
export const moved = (at, rows, keys) => keys.reduce((row, key) => (key === 'up' ? (row === 1 ? rows : row - 1) : key === 'down' ? Math.min(rows, row + 1) : row), at);

// The screen once `keys` have been typed at it.
export function pointed(screen, keys) {
  const { lines, rows, at, column } = listOn(screen);
  if (!at) return screen;
  const to = rows[moved(at, rows.length, keys) - 1];
  return lines.map((line, i) => (rows.includes(i) ? line.slice(0, column) + (i === to ? POINTER : ' ') + line.slice(column + 1) : line)).join('\n');
}

// What was typed, told as what it amounts to: the moves and the Enter that take a numbered answer
// are that answer's number. Each entry says where the pointer was (`at`) of how many `rows`.
export function amounts(entries) {
  const told = [];
  const held = new Map();
  for (const { at, rows, numbered, ...entry } of entries) {
    if (entry.cmd !== 'send-keys' || !at) {
      told.push(entry);
      continue;
    }
    let row = at;
    for (const key of entry.args) {
      const moves = held.get(entry.pane) ?? [];
      if (key === 'up' || key === 'down') held.set(entry.pane, [...moves, key]);
      else {
        const taken = key === 'enter';
        if (!taken) told.push(...moves.map((move) => ({ ...entry, args: [move] })));
        told.push({ ...entry, args: [taken && numbered ? String(row) : key] });
        held.delete(entry.pane);
      }
      row = moved(row, rows, [key]);
    }
  }
  for (const [pane, moves] of held) told.push(...moves.map((move) => ({ cmd: 'send-keys', pane, args: [move] })));
  return told;
}
