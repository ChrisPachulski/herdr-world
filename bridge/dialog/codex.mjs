// Codex CLI's questions. Its approvals are a numbered list under a title, pointed at with "›", and
// the last line on the screen is its own hint ("Press enter to confirm or esc to cancel"). The
// sign-in and trust screens of a first run are the same list with their own last lines. Shapes
// come from Codex's own test snapshots and from a recording of 0.179.0 (fixtures/README.md).
import { blank, indent, lastInk, numbered, paragraphs, questionAt, squeeze } from './screen.mjs';

export const id = 'codex';
export const name = 'Codex CLI';
const POINTERS = '›>';

// The last line under a live question, whole. Codex writes nothing under it.
const FOOT = [
  /^\s*Press enter to confirm or esc to cancel$/i,
  /^\s*Press enter to continue$/i,
  /^\s*enter continue(?: [a-z ]+)? · esc (?:quit|skip|cancel|back)(?: · \^c quit)?$/i,
];
const APPROVAL = FOOT[0];

export function read(lines) {
  let footAt = lastInk(lines);
  if (footAt < 1) return null;
  // A narrow pane wraps the hint onto a second line (Codex's own 40-column snapshots).
  let hint = lines[footAt];
  const over = lastInk(lines, footAt - 1);
  if (!FOOT.some((shape) => shape.test(hint)) && over === footAt - 1 && FOOT.some((shape) => shape.test(squeeze(`${lines[over]} ${hint}`)))) {
    hint = squeeze(`${lines[over]} ${hint}`);
    footAt = over;
  }
  if (!FOOT.some((shape) => shape.test(hint))) {
    // "› 1. Yes" with no hint under it is Codex's shape with something else at the foot.
    return /^› \d\. /m.test(lines.slice(-30).join('\n')) ? { unread: 'the foot of the screen is not a question Codex is asking now' } : null;
  }
  const end = lastInk(lines, footAt - 1);
  // The first-run screens wrap a long description to the left edge (recorded at 40 and 60
  // columns); approvals indent what they wrap.
  const found = numbered(lines, end, { pointers: POINTERS, loose: true, gaps: 1 });
  if (found.why) return { unread: found.why };
  // The body above the answers: Codex indents all of it by two, and what the agent said before
  // starts at the left edge, so the body ends there.
  // A first-run screen has the pane to itself and wraps to the left edge, so all of it is body.
  const whole = APPROVAL.test(hint);
  let top = found.first - 1;
  while (top >= 0 && found.first - top < 40 && (!whole || blank(lines[top]) || indent(lines[top]) >= 2)) top -= 1;
  const body = lines.slice(top + 1, found.first);
  // The question is the body's first line that asks one and is not the command or the reason.
  // An approval whose question has been pushed off a short pane is not answered blind. A first-run
  // screen that asks nothing in so many words is headed by its last line when that stands alone,
  // and otherwise by its title.
  const asks = body.findIndex((line) => line.includes('?') && !/^\s*(?:\$ |Reason:|Input:|Permission rule:|\[…)/.test(line));
  const parts = paragraphs(body);
  let question = asks >= 0 ? questionAt(body, asks) : '';
  if (!question) {
    if (APPROVAL.test(hint)) return { unread: 'the question itself is not on the screen' };
    // Its last paragraph, when that is a line or two; otherwise its title.
    const lastLine = lastInk(body);
    const short = lastLine >= 0 && (lastLine < 2 || blank(body[lastLine - 1]) || blank(body[lastLine - 2]));
    question = short && parts.length > 1 ? parts[parts.length - 1] : squeeze(body.find((line) => !blank(line)) ?? '');
  }
  const from = body.findIndex((line) => /^\s*\$ /.test(line));
  let wants = '';
  if (from >= 0) {
    let to = from;
    while (to + 1 < body.length && !blank(body[to + 1])) to += 1;
    wants = body.slice(from, to + 1).map((line) => line.replace(/^ {2}/, '')).join('\n').replace(/^\$ /, '').slice(0, 600);
  }
  // Only the sign-in list describes its answers, and it leaves a blank line between them. In
  // every other list a line under an answer is the rest of a long one (Codex's own 40-column
  // snapshots; the trust list recorded at 30 columns), so it is put back on its label.
  const spaced = found.rows.some((row, i) => i && lines.slice(found.rows[i - 1].line + 1, row.line).some(blank));
  const options = found.rows.map((row) => {
    const label = !spaced && row.detail ? `${row.label} ${row.detail}` : row.label;
    return { ...row, label, detail: spaced ? row.detail : '', esc: /\(esc\)$/i.test(label) };
  });
  return { kind: 'numbered', question: question.slice(0, 200), wants, options };
}

// Codex's lists differ among themselves (all recorded on 0.179.0, and in its source): the sign-in
// list goes round at both ends; the trust list stops at each end, its "1" only moves the
// highlight ("trust always requires an explicit Enter", onboarding/trust_directory.rs) and its "2"
// answers at once; an approval's numbers answer (list_selection_view.rs). So the sender counts on
// none of it: it reads the screen back after every key.
export const facts = { moves: { up: 'up', down: 'down' }, accept: 'enter' };
