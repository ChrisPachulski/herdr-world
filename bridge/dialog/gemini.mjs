// Gemini CLI's questions: a numbered list pointed at with "●", in a box whose bottom edge is the
// last thing on the screen. Shapes come from Gemini CLI's own test snapshots and from a recording
// of 0.74.1 (fixtures/README.md).
import { asked, blank, boxEnd, boxTop, boxed, indent, lastInk, numbered, paragraphs, questionAt, squeeze, unbox } from './screen.mjs';

export const id = 'gemini';
export const name = 'Gemini CLI';
const POINTERS = '●';

export function read(raw) {
  const lines = raw.map(unbox);
  let end = lastInk(lines);
  if (end < 1) return null;
  const mine = /● \d\. /.test(raw.slice(-40).join('\n'));
  const framed = boxEnd(raw[end]);
  if (framed) end = lastInk(lines, end - 1);
  // The sign-in screen says more under its answers, inside the same box; it is read only under
  // its own hint, and only when none of what stands there is laid out like an answer.
  let under = end;
  while (under >= 0 && !/^\s*[● ] \d{1,2}\. /.test(lines[under])) under -= 1;
  if (under < 0) return mine ? { unread: 'the foot of the screen is not a question Gemini is asking now' } : null;
  const below = lines.slice(under + 1, end + 1).filter((line) => !blank(line));
  const hinted = below.some((line) => /^\s*\(Use Enter to select\)$/.test(line) || /^\s*Enter to select · .*Esc to cancel$/.test(line));
  const deepest = lines[under].search(/\d/);
  if (below.some((line) => indent(line) <= deepest) && !(framed && hinted)) {
    return mine ? { unread: 'something other than an answer stands under the answers' } : null;
  }
  if (below.some((line) => /^\s*\S?\s?\d{1,2}[.)]\s/.test(line))) return { unread: 'something laid out like an answer stands under the answers' };
  const found = numbered(lines, framed && hinted ? under : end, { pointers: POINTERS, gaps: 0 });
  if (found.why) return mine ? { unread: found.why } : null;
  if (framed && !found.rows.every((row) => boxed(raw[row.line]))) return { unread: 'the answers are not inside the box at the foot of the screen' };
  // The body: the box the answers stand in, from its top edge. Gemini puts the question straight
  // above the answers ("Apply this change?"); a first-run screen asks it at the top instead.
  let top = found.first - 1;
  let depth = 0;
  for (; top >= 0 && found.first - top < 120; top -= 1) {
    if (boxEnd(raw[top])) depth += 1;
    else if (boxTop(raw[top])) {
      if (!depth) break;
      depth -= 1;
    }
  }
  const body = lines.slice(Math.max(0, top + 1), found.first);
  // An inner box's edges part what is in it from what is under it.
  const parts = paragraphs(body.map((line) => (/^[\s╭╮╰╯─]*$/.test(line) ? '' : line)));
  const above = lastInk(body);
  const question = (above >= 0 && /\?$/.test(body[above]) ? questionAt(body, above) : '') || parts.map(asked).find(Boolean) || parts[0] || '';
  const head = body.find((line) => /^\s*\? \S/.test(line));
  const wants = head ? squeeze(head).replace(/^\? /, '').slice(0, 600) : '';
  return {
    kind: 'numbered',
    question: question.slice(0, 200),
    wants,
    options: found.rows.map((row) => ({ ...row, esc: /\(esc\)$/i.test(row.label) || /^No\b/.test(row.label) && /\(esc\)$/i.test(row.detail) })),
  };
}

// Gemini's list goes round at both ends (recorded on 0.74.1's trust list; useSelectionList.ts).
export const facts = { moves: { up: 'up', down: 'down' }, accept: 'enter' };
