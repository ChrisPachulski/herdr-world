// OpenCode's permission question (packages/tui/src/routes/session/permission.tsx): a head line
// "△ Permission required", what it wants, then its answers as words side by side on one line,
// "Allow once   Always allow   Reject", with "enter confirm" beside or under them. Left and Right
// move between them and Esc is Reject.
//
// OpenCode shows which answer is highlighted by its background colour and nothing else, so the
// answers can only be read whole from a screen read with its styling. Without it, or when the
// colours do not single one answer out, this page says it cannot read the question.
import { backgrounds, blank, lastInk, plain, squeeze } from './screen.mjs';

export const id = 'opencode';
export const name = 'OpenCode';
const ANSWERS = ['Allow once', 'Always allow', 'Reject'];

// The words on a line that stand apart by two spaces or more, each with the column it starts in.
function words(line) {
  return [...line.matchAll(/\S+(?: \S+)*/g)].map((found) => ({ text: found[0], at: found.index }));
}

export function read(lines, { ansi } = {}) {
  let head = -1;
  for (let at = lines.length - 1; at >= Math.max(0, lines.length - 60); at -= 1) {
    if (/^\s*[┃│]?\s*△ Permission required\s*$/.test(lines[at])) { head = at; break; }
  }
  if (head < 0) return null;
  const end = lastInk(lines);
  let row = -1;
  for (let at = end; at > head; at -= 1) {
    const found = words(lines[at].replace(/^\s*[┃│]/, (edge) => ' '.repeat(edge.length))).filter((word) => ANSWERS.includes(word.text));
    if (found.length >= 2) { row = at; break; }
  }
  if (row < 0) return { unread: 'OpenCode’s answers are not on the screen' };
  const offered = words(lines[row].replace(/^\s*[┃│]/, (edge) => ' '.repeat(edge.length))).filter((word) => ANSWERS.includes(word.text));
  const order = offered.map((word) => ANSWERS.indexOf(word.text));
  if (order[0] !== 0 || order[order.length - 1] !== 2 || order.some((n, i) => i && n <= order[i - 1])) return { unread: 'OpenCode’s answers are not the ones this page knows' };
  // Under the answers only OpenCode's own hints may stand, on the same line or the next.
  const after = [lines[row].slice(offered[offered.length - 1].at + 6), ...lines.slice(row + 1, end + 1).map((line) => line.replace(/^\s*[┃│]/, ''))].filter((line) => !blank(line)).map(squeeze);
  if (after.length > 1 || !after.every((line) => /enter confirm$/.test(line) && /^(?:\S+ (?:fullscreen|minimize) )?(?:⇆ select )?enter confirm$/.test(line))) {
    return { unread: 'something other than OpenCode’s own hints stands by its answers' };
  }
  const body = lines.slice(head + 1, row).map((line) => line.replace(/^\s*[┃│]/, '')).filter((line) => !blank(line)).map(squeeze);
  const options = offered.map((word, i) => ({ key: '', label: word.text, detail: '', on: false, esc: word.text === 'Reject', line: row, at: word.at }));
  // Which one is highlighted: the one answer whose background differs from all the others'.
  const styled = ansi ? String(ansi).replace(/\r/g, '').split('\n') : [];
  const twin = styled.length === lines.length || styled.length === lines.length + 1 ? styled[row] : styled.find((line) => plain(line).replace(/\s+$/, '') === lines[row]);
  let on = -1;
  if (twin) {
    const grounds = backgrounds(twin);
    const inks = options.map((option) => grounds[option.at] ?? '');
    const odd = inks.map((ink, i) => (inks.filter((other) => other === ink).length === 1 ? i : -1)).filter((i) => i >= 0);
    if (options.length >= 3 && odd.length === 1) on = odd[0];
  }
  if (on < 0) {
    return { unread: 'OpenCode marks its highlighted answer by colour alone, and this screen’s colours do not single one out' };
  }
  options[on].on = true;
  return {
    kind: 'buttons',
    question: `Permission required${body[0] ? `: ${body[0]}` : ''}`.slice(0, 200),
    wants: body.slice(1).join('\n').slice(0, 600),
    options,
  };
}

// Left and Right go round at both ends; Enter takes the highlighted one; Esc is Reject. What an
// answer covers is shown only while it is highlighted (`unfolds`), so the sender moves first and
// lets the owner read it before Enter.
export const facts = { moves: { up: 'left', down: 'right' }, accept: 'enter', unfolds: true };
