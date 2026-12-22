// Reads the question a waiting agent's screen is asking: what it asks, the command it is about, and
// every answer with the key that gives it. Each tool draws its dialogs its own way, so each has a
// reader of its own, written against recordings of the real tool (bridge/screens). They share one
// rule: an answer is taken only from the column the tool draws its answers' numbers in, only when
// the numbers run without a gap, and only from a list that ends the screen with the tool's own
// line of key hints under it. An agent's words stand further in, or higher up, and are never read
// as an answer. A screen no reader is sure of comes back with no answers at all and `sure` false;
// the window then shows the foot of the screen as it is.

// ---- a screen as lines of characters, each with the way it was drawn ----
const SEQUENCE = /\x1b\[([0-9;:]*)m|\x1b\[[0-9;:?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-Z\\^_]|\r/g;

// Every line's plain words, and for each character its ink: the colour, weight and slant as one
// word. `cursor` holds the columns drawn in reverse, which is how a text field shows its cursor.
export function drawn(screen) {
  let hue = '';
  let weight = '';
  let slant = false;
  let back = false;
  const set = (params) => {
    const codes = params ? params.split(/[;:]/).map(Number) : [0];
    for (let i = 0; i < codes.length; i += 1) {
      const code = codes[i];
      if (code === 0) [hue, weight, slant, back] = ['', '', false, false];
      else if (code === 1) weight = 'bold';
      else if (code === 2) weight = 'dim';
      else if (code === 22) weight = '';
      else if (code === 3) slant = true;
      else if (code === 23) slant = false;
      else if (code === 7) back = true;
      else if (code === 27) back = false;
      else if (code === 39) hue = '';
      else if (code === 38 || code === 48) {
        const long = codes[i + 1] === 2 ? 5 : 3;
        if (code === 38) hue = codes.slice(i + 1, i + long).join('.');
        i += long - 1;
      } else if ((code >= 30 && code <= 37) || (code >= 90 && code <= 97)) hue = String(code);
    }
  };
  const styled = screen.includes('\x1b[');
  const lines = screen.split('\n').map((row) => {
    let text = '';
    const ink = [];
    const cursor = [];
    const put = (words) => {
      for (const ch of words) {
        for (let n = 0; n < ch.length; n += 1) {
          if (back) cursor.push(text.length + n);
          ink.push(`${hue}/${weight}/${slant}`);
        }
        text += ch;
      }
    };
    let last = 0;
    for (const hit of row.matchAll(SEQUENCE)) {
      put(row.slice(last, hit.index));
      last = hit.index + hit[0].length;
      if (hit[1] !== undefined) set(hit[1]);
    }
    put(row.slice(last));
    return { text: text.trimEnd(), ink, cursor };
  });
  while (lines.length && !lines.at(-1).text) lines.pop();
  return { lines, styled };
}

const indent = (text) => text.search(/\S/);
const blank = (line) => !line?.text;
const inkAt = (line, column) => line.ink[column];

// A row of a list the pane broke, put together again. The tools break at a space, which they drop,
// or after a hyphen, and inside a word only when the word is longer than a row, as a path can be.
export function join(pieces, width = 0) {
  let out = '';
  let above = '';
  for (const piece of pieces) {
    const words = piece.trim();
    if (!words) continue;
    const tail = above.trim().split(/\s/).pop();
    const broken = above && (/\w-$/.test(above) || (above.trimEnd().length >= width - 2 && width > 0 && /[/._~]/.test(tail) && /^[\w./~-]*[/._-][\w./~-]*(?:\s|$)/.test(words)));
    out += out && !broken ? ` ${words}` : words;
    above = piece;
  }
  return out.replace(/\s+/g, ' ');
}

// The answers of a numbered list whose numbers stand in `column`, read upwards from `last`, or
// null when what stands there is not one whole list. A row is an answer when nothing but the
// pointer or a scroll arrow is before its number and its number is one less than the row's below;
// what is further in than an answer's words belongs to the answer above it.
function listAt(lines, last, column, pointer) {
  const rows = [];
  let under = [];
  for (let at = last; at >= 0; at -= 1) {
    const { text } = lines[at];
    // An answer being typed into can leave an empty line under itself in a narrow pane.
    if (!text && rows.length && at > 0 && pointer.includes(lines[at - 1].text[column - 2]) && /^\d/.test(lines[at - 1].text.slice(column))) continue;
    if (!text) return null;
    const hit = text.slice(column).match(/^(\d{1,2})\.(?:\s+(\S.*))?$/);
    const before = text.slice(0, column);
    const mark = before.trim();
    if (hit && (!mark || (mark.length === 1 && before[column - 2] === mark && (pointer.includes(mark) || '↑↓'.includes(mark))))) {
      const number = Number(hit[1]);
      if (rows.length && number !== rows[0].number - 1) return null;
      rows.unshift({ at, number, on: pointer.includes(mark) && mark !== '', arrow: '↑↓'.includes(mark) ? mark : '', words: column + hit[0].length - (hit[2] ?? '').length, label: hit[2] ?? '', under });
      under = [];
      if (number === 1 || mark === '↑') return { rows, first: at };
    } else if (indent(text) >= column + 3) {
      under.unshift(at);
    } else {
      return rows.length && rows[0].number > 1 ? { rows, first: rows[0].at, topless: true } : null;
    }
  }
  return rows.length && !under.length ? { rows, first: rows[0].at, topless: rows[0].number > 1 } : null;
}

// The list that ends at `last`. Its numbers may stand in any of the columns the tool uses; of two
// that could both be read, the one further out is the tool's, and the other is an answer's text.
function listEnding(lines, last, columns, pointer) {
  for (const column of columns) {
    const list = listAt(lines, last, column, pointer);
    if (list && list.rows.filter((row) => row.on).length <= 1) return { ...list, column };
  }
  return null;
}

// The line of key hints under a dialog, which a narrow pane breaks over several lines: the first
// line of it, and its words. Null when the screen does not end with one.
function hintsOf(lines, isHint, most = 5) {
  let words = '';
  let found = null;
  for (let at = lines.length - 1; at >= Math.max(0, lines.length - most) && !blank(lines[at]); at -= 1) {
    words = `${lines[at].text.trim()} ${words}`.trim();
    if (words.split(/\s*·\s*/).every((part) => isHint(part))) found = { at, words: words.toLowerCase() };
  }
  // A hint cut off from the ones before it: the rest of the line is not one this reader knows.
  return found && lines[found.at - 1]?.text.endsWith('·') ? null : found;
}

// What stands above a list of answers, as one line: the dialog is still the one the owner saw
// while this has not changed, whatever its pointer does and whatever blinks above the dialog.
const seal = (lines, from, to) => lines.slice(from, to).map(({ text }) => text.trim()).filter(Boolean).join('\n');

const nothing = (tool, lines) => ({
  tool, sure: false, question: '', options: [], choices: [], context: [],
  tail: lines.slice(-16).map(({ text }) => text.slice(0, 220)),
  // Unread, the screen is its own seal, less the dots that turn or blink beside a running call.
  seal: seal(lines.map(({ text }) => ({ text: text.replace(/^\s*[⏺●○◐◓◑◒]/u, '') })), 0, lines.length),
});

// ---- Claude Code (recorded: 2.1.352 to 2.1.355) ----
// A dialog takes the place of the input box, so its hints are the last thing on the screen. A
// permission's numbers stand in column 3, a question's in column 4 and a plan's in column 5.
const CLAUDE_HINT = /^(?:(?:(?:ctrl|shift|alt|opt|cmd|meta)\+\S+|tab|esc|enter|space|[a-z?]|[↑↓←→/]+|[⌃⇧⌥⌘]+\S+)(?: [a-z])? (?:to|for) [\w' /-]+|(?:~|…|\/)?\S*\.md)$/i;
const CLAUDE_FREE = ['Type something else'];
const RULE = /^[─━]{10,}$/;
const DASHES = /^\s*╌{10,}$/;

const inset = (lines, top, end) => lines.slice(top + 1, end).every(({ text }) => !text || text[0] === ' ' || DASHES.test(text));

// A picture drawn beside the answers, in a box of its own, is none of their words.
const BESIDE = /(\S)\s{2,}[│┃┌└├╭╰].*$/;

function claude({ lines: all, styled }) {
  const none = nothing('claude', all);
  const lines = all.map((line) => (BESIDE.test(line.text) ? { ...line, text: line.text.replace(BESIDE, '$1') } : line));
  const width = Math.max(0, ...lines.map(({ text }) => text.length));
  // The login choice is the one list with no hints under it, known by its own heading.
  const hinted = hintsOf(lines, (part) => CLAUDE_HINT.test(part));
  const login = hinted ? -1 : lines.findLastIndex(({ text }) => text === ' Select login method:');
  const hints = hinted ?? (login >= 0 ? { at: lines.length, words: 'enter to confirm' } : null);
  if (!hints || !/\b(?:esc|enter) to /.test(hints.words)) return none;
  // Between the hints and the answers: blank lines, and how much the dialog had to leave out.
  let last = hints.at - 1;
  let cut = 0;
  let more = 0;
  // A question with a picture beside its answers takes notes, on a line under them, and has no text
  // field at its end (from a screen of an earlier version; 2.1.354 asks none, so not recorded).
  const pictured = /\bn to add notes\b/.test(hints.words);
  while (last >= 0) {
    const text = lines[last].text.trim();
    if (pictured && /^Notes: /.test(text)) {
      last -= 1;
      continue;
    }
    const counts = text.split(' · ').map((part) => part.match(/^(?:↑ (\d+) more lines?|\+(\d+) more options?|↓ (\d+) more)$/));
    if (text && !counts.every(Boolean)) break;
    for (const hit of text ? counts : []) {
      if (hit[1]) cut = Number(hit[1]);
      else more += Number(hit[2] ?? hit[3]);
    }
    last -= 1;
  }
  if (last < 0) return none;
  // A question that takes several answers ends its list with a row that sends them.
  let sends = null;
  const send = lines[last].text.match(/^ {2}(\u{276f}| ) {4}(Submit|Next)$/u);
  if (send) {
    sends = { label: send[2], on: send[1] === '\u{276f}' };
    last -= 1;
  }
  const list = listEnding(lines, last, [3, 4, 5], '\u{276f}');
  if (!list) return sends ? none : { ...none, ...arrowList(lines, last, hints, '\u{276f}') };
  const { rows, column } = list;
  const pointed = rows.filter((row) => row.on);
  if (pointed.length + (sends?.on ? 1 : 0) !== 1) return none;
  // Answers scrolled off the top of a short dialog leave a line that counts them.
  const gone = lines[list.first - 1]?.text.match(/^\s*↑ (\d+) more$/);
  if (gone) more += Number(gone[1]);
  let top = list.first - 1;
  while (top >= 0 && !/^[─━▔]{10,}$/.test(lines[top].text)) top -= 1;
  // All of a dialog is set in from the edge; words at the edge are the conversation's.
  if (!inset(lines, login >= 0 ? login - 1 : top, list.first)) return none;
  const kind = login >= 0 ? 'login' : pictured ? 'pictured' : column === 5 ? 'plan' : top >= 0 && /^ {2}Ask\b/.test(lines[top + 1].text) || (top < 0 && column === 4) ? 'ask' : 'permission';
  if (!pictured && (kind === 'ask') !== (column === 4)) return none;
  // Hints that belong to another kind of dialog: the screen was read while it was being drawn.
  if (/\.md\b/.test(hints.words) !== (kind === 'plan') || (/tab to amend/.test(hints.words) && kind !== 'permission') || (/to (?:navigate|select|submit|toggle|switch)/.test(hints.words) && kind !== 'ask' && !pictured)) return none;
  if (login >= 0 && lines.slice(login + 1, list.first).some((line) => !blank(line))) return none;
  const quiet = styled && login < 0 ? inkAt(lines[hints.at], indent(lines[hints.at].text)) : null;
  const options = rows.map((row) => {
    let label = [lines[row.at].text];
    const detail = [];
    for (const at of row.under) {
      const own = kind === 'permission' || kind === 'login' || (kind === 'plan' && !/^\s*shift\+tab to\b/.test(lines[at].text)) || (kind === 'ask' && row === rows.at(-1) && !more) || (quiet && kind === 'ask' && inkAt(lines[at], indent(lines[at].text)) !== quiet);
      if (own && !detail.length) label.push(lines[at].text);
      else detail.push(lines[at].text);
    }
    label = [' '.repeat(row.words) + row.label, ...label.slice(1)];
    const box = label[0].trim().match(/^\[( |\u{2714}|x)\] /u);
    if (box) label[0] = label[0].replace(/\[( |\u{2714}|x)\] /u, '');
    return { key: String(row.number), label: join(label, width), detail: join(detail, width), ...(box && { checked: box[1] !== ' ' }) };
  });
  // Boxes to tick and the row that sends them come together.
  if (options.some((option) => 'checked' in option) !== !!sends || (sends && !options.every((option) => 'checked' in option))) return none;
  // A pane too short for a permission or a plan leaves answers off without counting them. Its last
  // one is always the same: a list that does not end with it goes on.
  const open = !more && ((kind === 'permission' && !/^No(?:,|$)/.test(options.at(-1).label)) || (kind === 'plan' && options.length < 2));
  if ((rows[0].number > 1 && !more && kind !== 'permission') || (more && kind !== 'ask')) return none;
  const partial = open || (kind === 'permission' && rows[0].number > 1);
  const on = rows.findIndex((row) => row.on);
  const review = kind === 'ask' && options.length === 2 && options[0].label === 'Submit answers' && options[1].label === 'Cancel';
  // Where a number would be typed and not taken: on a question's own field, on a plan's, and on
  // an answer being added to with Tab, whose words then differ and whose hint is gone.
  const field = rows.some((row) => [row.at, ...row.under].some((at) => lines[at].cursor.length))
    || (kind === 'ask' && !review && (/enter to submit/.test(hints.words) || (on === rows.length - 1 && !more)))
    || (kind === 'plan' && on === rows.length - 1 && !partial)
    || (kind === 'permission' && on >= 0 && !/tab to amend|enter to confirm/.test(hints.words) && /^(?:Yes|No),/.test(options[on].label) && (on === 0 || on === rows.length - 1));
  // The question: under a question's heading, everything down to the answers; otherwise the lines
  // that stand straight on the answers.
  const bare = ({ text }) => text.replace(/^\s*│ ?/, '');
  let from = list.first - (gone ? 2 : 1);
  if (kind === 'plan' || pictured || login >= 0) while (from >= 0 && blank(lines[from])) from -= 1;
  const end = from;
  if (kind === 'ask' && top >= 0) {
    from = top + 1;
    while (from < list.first && !blank(lines[from])) from += 1;
  } else {
    while (from >= 0 && !blank(lines[from]) && !RULE.test(lines[from].text.trim()) && !DASHES.test(lines[from].text)) from -= 1;
  }
  const question = rows[0].number !== 1 && !(kind === 'ask' && top >= 0) ? '' : join(all.slice(from + 1, end + 1).map(bare), width);
  if (kind !== 'ask' && login < 0 && question && !question.endsWith('?')) return none;
  return {
    ...none, sure: true, kind, question,
    options: field ? [] : options,
    pointer: sends?.on ? 'sends' : rows[on]?.number ?? 0,
    count: partial ? null : rows.length + more,
    seal: seal(all, Math.max(0, kind === 'plan' ? top : top + 1), list.first - (gone ? 1 : 0)),
    ...(field && { typing: options[on]?.label ?? '' }),
    ...(sends && { sends }),
    ...((more || partial) && { more: more || true }),
    ...((cut || !question || (!['ask', 'pictured', 'login'].includes(kind) && top < 0)) && { cut: cut || true }),
    wants: '',
    why: '',
    ...(kind === 'permission' && asked(all, top, from)),
    ...(kind === 'plan' && { wants: planned(all.slice(top + 1, from + 1)) }),
  };
}

// As much of a plan as its dialog shows, without the rules round it and the arrow that says there is more.
const planned = (part) => part.map(({ text }) => text.replace(/\s+[↑↓]$/, '')).filter((text) => !DASHES.test(text) && !RULE.test(text.trim())).map((text) => text.replace(/^ {1,3}/, '')).join('\n').replace(/\n{3,}/g, '\n\n').trim();

// What a permission is about: the lines between the dialog's top and its question, which dashed
// rules divide into what kind of thing it is, the thing itself, and why it has to be asked.
function asked(lines, top, end) {
  if (end < 0) return { command: '', wants: '', why: '' };
  const rules = [];
  for (let at = top + 1; at < end + 1; at += 1) if (DASHES.test(lines[at].text)) rules.push(at);
  const words = (from, to) => lines.slice(from, to).map(({ text }) => text.replace(/^ (?:│ ?)?/, ''));
  const trim = (list) => list.join('\n').replace(/^\n+|\s+$/g, '');
  const [open, close] = rules.length > 1 ? [rules[0], rules.at(-1)] : rules.length ? [top, rules[0]] : [end, end];
  const head = rules.length > 1 ? trim(words(top + 1, open)) : '';
  const command = trim(words(open + 1, close));
  const why = rules.length ? join(words(close + 1, end + 1)) : '';
  return { command, wants: [head, command].filter(Boolean).join('\n\n'), why };
}

// A list with no numbers, answered with the arrows and Enter: the row the pointer is on and the
// rows lined up with it, with a blank line above. A row broken over two lines stands in the same
// column as an answer, so it is told from one by its ink, and without ink the list is not read.
function arrowList(lines, last, hints, pointer) {
  if (!/enter to (?:confirm|continue|select)/.test(hints.words)) return {};
  let first = last;
  while (first >= 0 && !blank(lines[first])) first -= 1;
  first += 1;
  const on = lines.slice(first, last + 1).findIndex(({ text }) => pointer.includes(text.trim()[0]) && text.trim()[1] === ' ');
  if (on < 0) return {};
  const column = indent(lines[first + on].text) + 2;
  const rows = [];
  for (let at = first; at <= last; at += 1) {
    const { text } = lines[at];
    const mark = text.slice(0, column).trim();
    if (text[column] === ' ' || (mark && at !== first + on)) return {};
    rows.push({ label: text.slice(column), on: at === first + on });
  }
  let top = first - 1;
  while (top >= 0 && !RULE.test(lines[top].text)) top -= 1;
  if (top < 0 || !inset(lines, top, first)) return {};
  const said = [[]];
  for (const { text } of lines.slice(top + 1, first)) {
    if (!text) said.push([]);
    else said.at(-1).push(text);
  }
  const parts = said.filter((part) => part.length).map((part) => join(part));
  const question = parts.findLast((text) => text.endsWith('?')) ?? parts[0] ?? '';
  return rows.length < 2 || !question ? {} : { sure: true, kind: 'list', choices: rows, question, wants: parts.filter((text) => text !== question).join('\n\n'), why: '' };
}

// ---- Codex CLI (recorded: 0.177.1 and 0.179.0) ----
// Its answers stand at the left edge, the pointer in column 0 and the numbers in column 2; a list
// that explains its answers does so in a second column. The hints say how to confirm.
const REFUSAL = /^No, and tell Codex what to do differently(?: \(esc\))?$/;
const CODEX_HINT = /^(?:Press enter to confirm(?: or esc to (?:cancel|go back|exit|skip))?|enter\/esc confirm|(?:enter|esc|⌃c)(?: to)? (?:confirm|continue|cancel|go back|back|quit|exit|skip))$/i;
const CODEX_PAST = /^\s*[•▸\u{2714}\u{2717}■◦]/u;

function codex({ lines, styled }) {
  const none = nothing('codex', lines);
  const width = Math.max(0, ...lines.map(({ text }) => text.length));
  const hints = hintsOf(lines, (part) => CODEX_HINT.test(part), 4);
  if (!hints) return none;
  let last = hints.at - 1;
  while (last >= 0 && blank(lines[last])) last -= 1;
  const list = listEnding(lines, last, [2], '›');
  if (!list || list.topless || list.rows.filter((row) => row.on).length !== 1) return none;
  const options = list.rows.map((row) => {
    const [label, ...rest] = row.label.split(/\s{2,}/);
    const under = row.under.map((at) => lines[at].text);
    const deep = rest.length > 0 && under.every((text) => indent(text) > row.words + label.length);
    return {
      key: String(row.number),
      label: join([' '.repeat(row.words) + label, ...(deep ? [] : under)], width),
      detail: join([...rest, ...(deep ? under : [])], width),
    };
  });
  // The dialog begins under the last line of what went before, which Codex marks at its start.
  let top = list.first - 1;
  while (top >= 0 && !CODEX_PAST.test(lines[top].text) && !lines[top].text.startsWith('›')) top -= 1;
  const frame = { pointer: list.rows.find((row) => row.on).number, count: list.rows.length, seal: seal(lines, Math.max(0, /^• (?:Added|Edited|Deleted|Updated|Changed|Moved)/.test(lines[top]?.text) ? top : top + 1), list.first) };
  const paragraphs = [];
  for (let at = top + 1; at < list.first; at += 1) {
    if (blank(lines[at])) continue;
    if (at === top + 1 || blank(lines[at - 1])) paragraphs.push([]);
    paragraphs.at(-1)?.push(at);
  }
  const words = (part) => join(part.map((at) => lines[at].text), width);
  const bold = (part) => !styled || part.every((at) => lines[at].ink.every((ink, n) => lines[at].text[n] === undefined || /\s/.test(lines[at].text[n]) || ink.includes('/bold/')));
  const asks = paragraphs.findIndex((part) => /^Would you like to .*\?$/.test(words(part)) && bold(part));
  if (asks < 0) {
    // A notice or a question of another kind: its heading is what it asks.
    const said = paragraphs.filter((part) => part.length).map(words);
    // An approval too tall for its pane has lost its question off the top; what is left is what it is about.
    const approval = REFUSAL.test(options.at(-1).label);
    const asking = said.find((text) => text.endsWith('?')) ?? said.find((text) => text.includes('? '));
    const question = approval ? '' : (asking?.replace(/\?\s.*$/, '?') ?? said[0] ?? '');
    const wants = said.map((text) => (text === asking ? text.slice(question.length).trim() : text)).filter((text) => text && text !== question).join('\n\n');
    // A list shown to its end has an empty line before the hints (99 of 99 recorded); one that a short
    // pane cut has none (8 of 8). An approval is known by its refusal, another list only by that line.
    const whole = approval || blank(lines[hints.at - 1]);
    return { ...none, ...frame, ...(!whole && { count: null }), sure: true, kind: approval ? 'permission' : /press/.test(hints.words) ? 'choice' : 'notice', question, options, wants, why: '', ...(!question && { cut: true }) };
  }
  const about = paragraphs.slice(asks + 1);
  const at = about.findIndex((part) => /^ {2}\$ /.test(lines[part[0]].text));
  const rest = at < 0 ? [] : lines.slice(about[at][0], list.first).map(({ text }) => text.slice(2));
  const command = rest.join('\n').replace(/^\$ /, '').trimEnd();
  // Every approval ends with its refusal. In a short pane Codex leaves the last answers off, and cuts
  // the one before them, without always saying so: such a list is not whole and is not read.
  if (!REFUSAL.test(options.at(-1).label)) return none;
  const facts = (at < 0 ? about : about.slice(0, at)).map(words);
  const reason = facts.find((text) => /^Reason: /.test(text));
  // An edit is shown above the question, as the last thing Codex says it did.
  const edit = command || top < 0 || !lines[top].text.startsWith('•') ? '' : lines.slice(top, (paragraphs[asks] ?? [list.first])[0]).map(({ text }) => text).join('\n').trim();
  return {
    ...none, ...frame, sure: true, kind: 'permission', question: words(paragraphs[asks]), options, command,
    ...(lines.slice(top + 1, list.first).some(({ text }) => /^\s*\[… \d+ lines\]/.test(text)) && { cut: true }),
    wants: [edit, ...facts.filter((text) => text !== reason && !/^Environment: local$/.test(text)), command].filter(Boolean).join('\n\n'),
    why: reason?.replace(/^Reason: /, '') ?? '',
  };
}

// ---- Gemini CLI (from its source, ToolConfirmationMessage and RadioButtonSelect; not recorded) ----
// Its dialogs are boxes, their answers numbered with a dot for the pointer. Only answers in the
// words its source holds are taken, and only a list that ends with its own refusal.
const GEMINI_YES = /^(?:Allow (?:once|for (?:this session|this file in all future sessions|all future sessions)|this command for all future sessions|tool for (?:this session|all future sessions)|all server tools for this session)|Modify with external editor|Trust (?:parent )?folder \(.*\))$/;
const GEMINI_NO = /^(?:No, suggest changes \(esc\)|Don't trust)$/;

function gemini({ lines }) {
  const none = nothing('gemini', lines);
  const foot = lines.findLastIndex(({ text }) => /^\s*╰─+╯$/.test(text));
  if (foot < 0 || lines.length - foot > 8 || lines.slice(foot + 1).some(({ text }) => /[│╭]|^\s*[>*] /.test(text))) return none;
  const inside = ({ text }) => text.replace(/^\s*│/, '').replace(/\s*│$/, '').trimEnd();
  const box = [];
  for (let at = foot - 1; at >= 0 && /^\s*│.*│$/.test(lines[at].text); at -= 1) box.unshift(inside(lines[at]));
  while (box.length && !box.at(-1)) box.pop();
  const rows = [];
  let at = box.length - 1;
  for (; at >= 0; at -= 1) {
    const hit = box[at].match(/^(\s+)(●| ) (\d)\. (\S.*)$/);
    if (!hit || (rows.length && (hit[1] !== rows[0].pad || Number(hit[3]) !== rows[0].number - 1))) return none;
    rows.unshift({ pad: hit[1], on: hit[2] === '●', number: Number(hit[3]), label: hit[4] });
    if (rows[0].number === 1) break;
  }
  if (at < 0 || rows.length < 2 || rows.filter((row) => row.on).length !== 1) return none;
  if (!GEMINI_NO.test(rows.at(-1).label) || !rows.slice(0, -1).every((row) => GEMINI_YES.test(row.label))) return none;
  const above = box.slice(0, at);
  const asks = above.findLastIndex((text) => /^\s*(?:Allow execution of .*\?|Apply this change\?|Do you want to proceed\?|Allow execution of MCP tool .*\?|Do you trust the files in this folder\?)$/.test(text));
  if (asks < 0) return none;
  const command = above.slice(0, asks).filter((text) => /^\s*│.*│?$/.test(text)).map((text) => text.replace(/^\s*│ ?/, '').replace(/\s*│?$/, '')).join('\n');
  return { ...none, sure: true, kind: 'permission', question: above[asks].trim(), options: rows.map((row) => ({ key: String(row.number), label: row.label, detail: '' })), command, wants: command, why: '' };
}

// ---- Aider (from its source, io.confirm_ask; not recorded) ----
// One line that ends the screen, "(Y)es/(N)o [Yes]:", answered by a letter and Enter.
const AIDER = /^(.*\?) \(Y\)es\/\(N\)o(\/\(A\)ll)?(\/\(S\)kip all)?(\/\(D\)on't ask again)? \[(Yes|No)\]:$/;

function aider({ lines }) {
  const none = nothing('aider', lines);
  let words = '';
  for (let at = lines.length - 1; at >= Math.max(0, lines.length - 4) && !blank(lines[at]); at -= 1) {
    words = `${lines[at].text.trim()} ${words}`.trim();
    const hit = words.match(AIDER);
    if (!hit) continue;
    const options = [['y', 'Yes'], ['n', 'No'], hit[2] && ['a', 'All'], hit[3] && ['s', 'Skip all'], hit[4] && ['d', "Don't ask again"]].filter(Boolean).map(([key, label]) => ({ key, label, detail: '' }));
    let from = at - 1;
    while (from >= 0 && !blank(lines[from])) from -= 1;
    const subject = lines.slice(from + 1, at).map(({ text }) => text).join('\n');
    return { ...none, sure: true, kind: 'permission', question: hit[1], options, command: subject, wants: subject, why: '' };
  }
  return none;
}

// ---- any other tool ----
// A numbered list that ends the screen, straight under a question, with nothing under it but a
// line of hints: the plainest dialog there is, and the only one read without knowing the tool.
const PLAIN_HINT = /^(?:press )?(?:[\w↑↓←→⌃+/]+(?: or [\w]+)? (?:to )?(?:select|confirm|cancel|navigate|continue|move|choose|submit|exit|quit|go back)[\w ]*)(?:[,·|•;] ?|\s{2,}|$| or | and )/i;

function plain({ lines }) {
  const none = nothing('', lines);
  let last = lines.length - 1;
  if (last >= 0 && PLAIN_HINT.test(lines[last].text.trim())) last -= 1;
  while (last >= 0 && blank(lines[last])) last -= 1;
  if (last < 0 || lines.length - last > 4) return none;
  for (let column = 0; column <= 8; column += 1) {
    const list = listAt(lines, last, column, '\u{276f}›>●');
    if (!list || list.topless || list.rows.length < 2 || list.rows.some((row) => row.arrow)) continue;
    let end = list.first - 1;
    if (blank(lines[end])) end -= 1;
    if (blank(lines[end]) || CODEX_PAST.test(lines[end].text)) return none;
    let top = end;
    while (top > 0 && !blank(lines[top - 1])) top -= 1;
    const question = lines[end].text.trim();
    if (!/[?:]$/.test(question)) return none;
    return {
      ...none, sure: true, kind: 'choice', question,
      options: list.rows.map((row) => ({ key: row.number <= 9 ? String(row.number) : '', label: row.label, detail: join(row.under.map((at) => lines[at].text)) })),
      wants: lines.slice(top, end).map(({ text }) => text.trim()).join('\n'), why: '',
    };
  }
  const end = lines.length - 1;
  const at = lines.findLastIndex(({ text }) => /^\s*[\u{276f}›>●] \S/u.test(text));
  if (at < 0) return none;
  const column = indent(lines[at].text) + 2;
  const inRow = (n) => n >= 0 && n <= end && (n === at || (indent(lines[n].text) === column));
  let first = at;
  while (inRow(first - 1)) first -= 1;
  let bottom = at;
  while (inRow(bottom + 1)) bottom += 1;
  const question = lines[first - 1]?.text.trim() ?? '';
  if (bottom === first || bottom !== last || !question.endsWith('?')) return none;
  return { ...none, sure: true, kind: 'list', question, choices: lines.slice(first, bottom + 1).map(({ text }, n) => ({ label: text.slice(column), on: first + n === at })) };
}

const READERS = { claude, codex, gemini, aider };

// The dialog on `screen`, which the agent tool `tool` (as Herdr names it) drew. OpenCode shows
// which answer is picked by its colour alone and its answers have no numbers, so its screen is
// always shown as it is. A tool with no reader of its own is tried with each, then plainly.
export function readScreen(screen, tool = '') {
  const seen = drawn(screen);
  if (tool === 'opencode') return nothing(tool, seen.lines);
  if (Object.hasOwn(READERS, tool)) return READERS[tool](seen);
  for (const reader of [claude, codex, gemini, aider, plain]) {
    const read = reader(seen);
    if (read.sure) return read;
  }
  return nothing(tool, seen.lines);
}
