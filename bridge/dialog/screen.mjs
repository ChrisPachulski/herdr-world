// What every reader shares: a screen as lines that keep their columns, and the one grammar three
// of the five tools draw their answers in (a pointer, a number, a dot, the answer).
//
// Columns matter. An answer is only an answer when its number stands in the same column as every
// other answer's number, with the pointer two columns to its left. Text the agent wrote itself (a
// description, a command, a diff) can say "1. Keep data safely" as often as it likes: it stands in
// some other column, so it is never a button.

const ESCAPE = /\x1b\[[0-9;:?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-_]/g;
export const plain = (text) => text.replace(ESCAPE, '');

// The screen's lines with the styling gone, a tab as one space, and nothing trailing. A full-width
// character is left as it is: it shifts every column of its own line alike, so rows still agree.
export function linesOf(screen) {
  return plain(String(screen ?? '')).replace(/\r/g, '').split('\n').map((line) => line.replace(/\t/g, ' ').replace(/\s+$/, ''));
}

const EDGE = '│┃║';
const CORNERS = '╭╮╰╯┌┐└┘├┤┏┓┗┛';
const RULE = /^[\s─━═╌┄▀▄]*$/;

// A line with the box it stands in taken away, its text left in the columns it had. Up to two boxes
// deep (Gemini draws a diff's box inside the question's), and a scroll bar beside the box.
export function unbox(line) {
  let out = line.replace(/\s*[█▄▀]\s*$/, '');
  for (let depth = 0; depth < 2; depth += 1) {
    const left = out.match(/^(\s*)([│┃║])/);
    if (!left) break;
    out = `${left[1]} ${out.slice(left[0].length)}`.replace(/\s*[│┃║]\s*$/, '');
  }
  return out.replace(/\s+$/, '');
}

export const boxed = (line) => new RegExp(`^\\s*[${EDGE}]`).test(line);
export const boxTop = (line) => /^\s*[│┃║]?\s*[╭┌┏][─━]/.test(line);
export const boxEnd = (line) => /^\s*[│┃║]?\s*[╰└┗][─━]+[╯┘┛]/.test(line);
export const ruled = (line) => line.trim().length >= 3 && RULE.test(line) || new RegExp(`^\\s*[${CORNERS}][─━]`).test(line);
export const blank = (line) => !line.trim();
export const indent = (line) => line.length - line.trimStart().length;
export const squeeze = (text) => text.replace(/\s+/g, ' ').trim();

// The foot of the screen as it stands, for a question this page cannot read.
export function foot(lines, most = 24) {
  let end = lines.length;
  while (end > 0 && blank(lines[end - 1])) end -= 1;
  return lines.slice(Math.max(0, end - most), end).map((line) => line.slice(0, 220));
}

// The last line with anything on it, at or above `from`.
export function lastInk(lines, from = lines.length - 1) {
  let at = from;
  while (at >= 0 && blank(lines[at])) at -= 1;
  return at;
}

// Anything that could be taken for an answer's number: used to refuse a wrapped line that begins
// like one, wherever it stands.
const LOOKS_NUMBERED = /^\s*(?:\S\s)?\d{1,2}[.)]\s/;

// Read a block of numbered answers that ends at line `end` (the last line that may belong to it).
// `pointers` are the glyphs this tool points with. Returns { rows, first, last, column } or
// { why } saying what was wrong. The rules, each of which refuses rather than guesses:
//   - every answer's number starts in one column, the pointer or a space two columns before it;
//   - the numbers run 1, 2, 3 ... from the top with none missing, none twice;
//   - exactly one answer has the pointer;
//   - between answers stand only lines indented deeper than the numbers (an answer's own
//     description or the rest of a long one), blank lines where the tool leaves them, and, where
//     the tool wraps to the left edge (`loose`), the tail of a description just above; and,
//     where the tool rules off its last answers from the rest (`parted`), that rule.
export function numbered(lines, end, { pointers, loose = false, gaps = 1, parted = false }) {
  const glyphs = [...pointers];
  const shape = new RegExp(`^( *)([${pointers} ]) (\\d{1,2})\\. +(\\S.*)$`);
  let last = end;
  let hit = null;
  let skipped = 0;
  // The lowest answer: at `end`, or above lines that can only be its description.
  for (; last >= 0 && skipped <= 8; last -= 1) {
    hit = lines[last].match(shape);
    if (hit) break;
    if (!blank(lines[last])) skipped += 1;
  }
  if (!hit) return { why: 'no numbered answer at the foot of the screen' };
  const column = hit[1].length + 2;
  const rowAt = (line) => {
    if (line.length < column + 3 || line.slice(0, column - 2).trim()) return null;
    const mark = line[column - 2];
    if (mark !== ' ' && !glyphs.includes(mark) || line[column - 1] !== ' ') return null;
    const found = line.slice(column).match(/^(\d{1,2})\. +(\S.*)$/);
    return found ? { key: found[1], label: squeeze(found[2]), on: mark !== ' ' } : null;
  };
  const deeper = (line) => !blank(line) && indent(line) > column;
  // Where the tool wraps to the left edge, the tail of a description: it stands straight under a
  // description or an answer, and does not itself begin like an answer.
  const tail = (at) => loose && indent(lines[at]) === 0 && !LOOKS_NUMBERED.test(lines[at]) && at > 0
    && (deeper(lines[at - 1]) || at - 1 <= last && !!rowAt(lines[at - 1]) || tailAbove(at - 1));
  const tailAbove = (at) => at > 0 && indent(lines[at]) === 0 && !blank(lines[at]) && tail(at);
  const rows = [];
  let carried = [];
  let empty = 0;
  for (let at = end; at >= 0; at -= 1) {
    const line = lines[at];
    const row = at <= last ? rowAt(line) : null;
    if (row) {
      rows.unshift({ ...row, detail: squeeze(carried.join(' ')), line: at });
      carried = [];
      empty = 0;
      if (row.key === '1') break;
    } else if (blank(line) || parted && /^\s*[─━]{3,}$/.test(line)) {
      empty += 1;
      if (empty > gaps) return { why: 'the answers do not start at 1 on this screen' };
    } else if (deeper(line) || tail(at)) {
      carried.unshift(line.trim());
      empty = 0;
    } else if (at > last) {
      return { why: 'something other than an answer stands under the answers' };
    } else {
      return { why: 'the answers do not start at 1 on this screen' };
    }
  }
  if (!rows.length || rows[0].key !== '1') return { why: 'the answers do not start at 1 on this screen' };
  if (rows.some((row, i) => row.key !== String(i + 1))) return { why: 'the answers are not numbered 1, 2, 3 in order' };
  if (rows.length < 2) return { why: 'only one answer is on the screen' };
  if (rows.filter((row) => row.on).length !== 1) return { why: 'the screen does not show one highlighted answer' };
  return { rows, first: rows[0].line, last, column };
}

// A list answered with the arrow keys and no numbers: rows one under the other with no gap, the
// pointer on one of them, every row's words starting two columns after the pointer's column.
export function listed(lines, end, { pointers }) {
  const glyphs = [...pointers];
  let at = lastInk(lines, end);
  if (at < 0) return { why: 'no list at the foot of the screen' };
  const rows = [];
  let column = -1;
  for (; at >= 0 && !blank(lines[at]); at -= 1) {
    const line = lines[at];
    const lead = indent(line);
    const pointed = glyphs.includes(line[lead]) && line[lead + 1] === ' ' && line[lead + 2] && line[lead + 2] !== ' ';
    const col = pointed ? lead : lead - 2;
    if (col < 0 || column >= 0 && col !== column) break;
    column = col;
    rows.unshift({ key: '', label: squeeze(line.slice(col + 2)), detail: '', on: pointed, line: at });
  }
  if (at >= 0 && !blank(lines[at])) return { why: 'no list at the foot of the screen' };
  if (rows.length < 2) return { why: 'no list at the foot of the screen' };
  if (rows.filter((row) => row.on).length !== 1) return { why: 'the screen does not show one highlighted answer' };
  if (rows.some((row) => LOOKS_NUMBERED.test(row.label))) return { why: 'a list row is laid out like a numbered answer' };
  return { rows, first: rows[0].line, last: rows[rows.length - 1].line, column };
}

// Paragraphs of the lines given: runs of lines with no blank between, each joined to one line.
export function paragraphs(lines) {
  const out = [];
  let run = [];
  for (const line of [...lines, '']) {
    if (blank(line)) {
      if (run.length) out.push(squeeze(run.join(' ')));
      run = [];
    } else run.push(line.trim());
  }
  return out;
}

// The last sentence of `text` that ends in a question mark, or ''. A sentence ends at a full stop,
// question mark or exclamation mark with a space after it, so "main.py?" stays whole.
export function asked(text) {
  const sentences = text.split(/(?<=[.?!])\s+/).filter((part) => part.endsWith('?'));
  return sentences.length ? sentences[sentences.length - 1].trim() : '';
}

// A question that ends on line `at`, whole: a narrow pane breaks it over several lines, and every
// line after its first starts in lower case or with a mark, so lines are taken from above until
// one starts with a capital letter. Cut after its question mark.
export function questionAt(lines, at) {
  let text = lines[at].trim();
  for (let up = at - 1, n = 0; up >= 0 && n < 4 && !/^\p{Lu}/u.test(text) && !blank(lines[up]); up -= 1, n += 1) text = `${lines[up].trim()} ${text}`;
  const end = text.indexOf('?');
  return end < 0 ? '' : squeeze(text.slice(0, end + 1));
}

// ---- styling, for the one tool that marks its highlighted answer by colour alone ----

// The background each character of a styled line stands on, as a string per column ('' = none).
export function backgrounds(ansiLine) {
  const out = [];
  let bg = '';
  let reverse = false;
  const parts = String(ansiLine).split(/(\x1b\[[0-9;:]*m)/);
  for (const part of parts) {
    const sgr = part.match(/^\x1b\[([0-9;:]*)m$/);
    if (!sgr) {
      for (const _ of plain(part)) out.push(reverse ? `r${bg}` : bg);
      continue;
    }
    const codes = sgr[1] === '' ? [0] : sgr[1].split(/[;:]/).map(Number);
    for (let i = 0; i < codes.length; i += 1) {
      const code = codes[i];
      if (code === 0) { bg = ''; reverse = false; }
      else if (code === 7) reverse = true;
      else if (code === 27) reverse = false;
      else if (code === 49) bg = '';
      else if (code >= 40 && code <= 47 || code >= 100 && code <= 107) bg = String(code);
      else if (code === 48 || code === 38) {
        const kind = codes[i + 1];
        const take = kind === 2 ? 4 : kind === 5 ? 2 : 0;
        if (code === 48) bg = codes.slice(i + 1, i + 1 + take).join(',');
        i += take;
      }
    }
  }
  return out;
}
