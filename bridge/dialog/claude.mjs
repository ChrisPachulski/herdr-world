// Claude Code's questions. Read from the foot of the screen up, and only when the foot is what
// Claude Code itself draws under a live question; anything else there means this is not one.
//
// What it draws, by version (see fixtures/README.md for where each shape comes from):
//   1.0.x  a box (│ … │) holding a title, what it wants, the question and "❯ 1. Yes" answers;
//          the box's bottom edge is the last thing on the screen.
//   2.x    no box: a rule, the same body, the answers, then one line of key hints
//          ("Esc to cancel · Tab to amend · ctrl+e to explain").
//   2.1.356 (recorded) the trust question has no numbers: "❯ No, exit" over "Yes, I trust this
//          folder", then "enter to confirm · esc to cancel".
import { asked, boxEnd, boxTop, boxed, lastInk, listed, numbered, paragraphs, questionAt, squeeze, unbox } from './screen.mjs';

export const id = 'claude';
export const name = 'Claude Code';
const POINTERS = '❯';

// Claude Code's key hints: "key to do this" joined by middle dots, each action a few plain words.
const HINT = /^(?:[\w↑↓/+⏎]+(?: [\w↑↓/+]+)? to [a-z']+(?: [a-z']+){0,3})(?: · (?:[\w↑↓/+⏎]+(?: [\w↑↓/+]+)? to [a-z']+(?: [a-z']+){0,3}))*$/i;
const CLOSES = /\besc to (?:cancel|exit|go back)\b/i;
const ACCEPTS = /\benter to (?:confirm|select|continue|submit)\b/i;

// A question with a preview shows it in a box beside the answers (seen on the owner's screens,
// bridge/server.test.mjs): what stands two or more spaces to the right of a line, from a box's
// edge on, is that preview and no part of the answer.
const beside = (line) => line.replace(/\s{2,}[│┃┌┐└┘├┤╭╮╰╯].*$/, '');

export function read(raw) {
  const lines = raw.map((line) => beside(unbox(line)));
  let end = lastInk(lines);
  if (end < 0) return null;
  // Under a live question stand its key hints (a narrow pane wraps them over two or three
  // lines), or the bottom edge of its box, or the hints under the box. Nothing else.
  let hints = '';
  let from = end;
  while (from > 0 && end - from < 2 && lines[from - 1].trim() && !boxEnd(raw[from - 1])) from -= 1;
  for (let at = from; at <= end; at += 1) {
    const joined = squeeze(lines.slice(at, end + 1).join(' '));
    if (HINT.test(joined) && !lines.slice(at, end + 1).some((line) => /^\s*[❯›>●]?\s*\d{1,2}\.\s/.test(line))) {
      hints = joined;
      end = lastInk(lines, at - 1);
      break;
    }
  }
  // With a preview, a line about notes stands between the answers and the hints.
  if (hints && end >= 0 && /^\s*Notes: [\w ]+$/.test(lines[end])) end = lastInk(lines, end - 1);
  const inBox = end >= 0 && boxEnd(raw[end]);
  if (inBox) end = lastInk(lines, end - 1);
  else if (!CLOSES.test(hints) && !ACCEPTS.test(hints)) return claims(raw) ? { unread: 'the foot of the screen is not a question Claude Code is asking now' } : null;
  if (end < 0) return null;
  // Its own question form rules off "Chat about this" from the answers above it, under a blank
  // line (2.1.100's source), so a rule may stand between two answers.
  let found = numbered(lines, end, { pointers: POINTERS, gaps: 2, parted: true });
  let kind = 'numbered';
  if (found.why) {
    if (inBox && !claims(raw)) return null;
    // A list with no numbers is only read under the hints that go with one.
    const plainList = !inBox && ACCEPTS.test(hints) && CLOSES.test(hints) ? listed(lines, end, { pointers: POINTERS }) : { why: found.why };
    if (plainList.why) return { unread: found.why };
    found = plainList;
    kind = 'list';
  }
  // A question that takes several answers shows a box to tick before each: a number there only
  // ticks, and Enter does not answer, so it is not offered as one-press answers.
  if (found.rows.some((row) => /^(?:\[.?\]|[☐☑☒✔✓◯◉○●])\s/u.test(row.label))) return { unread: 'this question takes several answers at once' };
  if (inBox && !found.rows.every((row) => boxed(raw[row.line]))) return { unread: 'the answers are not inside the box at the foot of the screen' };
  // The body: from the rule or the box's top edge above the answers down to them.
  let top = found.first - 1;
  const solid = (line) => /^\s*─{10,}\s*$/.test(line);
  while (top >= 0 && found.first - top < 80 && !solid(raw[top]) && !boxTop(raw[top])) top -= 1;
  const body = top >= 0 && (solid(raw[top]) || boxTop(raw[top])) ? lines.slice(top + 1, found.first) : lines.slice(Math.max(0, found.first - 3), found.first);
  // A dashed rule parts a diff or a plan from what stands round it.
  const parts = paragraphs(body.map((line) => (/^[\s╌┄─]*$/.test(line) ? '' : line)));
  const above = lastInk(body);
  // The question stands just above the answers; where what stands there does not ask anything,
  // it is the first thing in the body that does, and failing that the body's title.
  const question = (above >= 0 && /\?$/.test(body[above]) ? questionAt(body, above) : '') || parts.map(asked).find(Boolean) || parts[0] || '';
  const at = parts.findIndex((part) => part.endsWith(question));
  const wants = kind === 'numbered' && at > 0 ? parts.slice(1, at).join('\n').slice(0, 600) : '';
  return {
    kind,
    question: question.slice(0, 200),
    wants,
    // A long refusal wraps: its "(esc)" is then at the end of the line under it.
    options: found.rows.map((row) => ({ ...row, esc: /\(esc\)$/i.test(row.label) || /^No\b/.test(row.label) && /\(esc\)$/i.test(row.detail) })),
  };
}

// Whether the screen's foot looks like Claude Code at all, so that a failed read is reported as
// Claude Code's and not as nobody's.
function claims(raw) {
  const tail = raw.slice(-30).join('\n');
  return /❯ \d\. /.test(tail) || CLOSES.test(tail) && /❯/.test(tail);
}

export const facts = {
  // How its lists take keys, for the sender. Arrow keys move the highlight in every version
  // read here; whether Up at the top goes round to the bottom differs from list to list
  // (recorded on 2.1.356: the theme list stops, the trust list goes round), so the sender never
  // counts on either and reads the screen back after every move.
  moves: { up: 'up', down: 'down' },
  accept: 'enter',
};
