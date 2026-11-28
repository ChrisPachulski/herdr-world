// Turns a coding agent's terminal screen into something a person can read: what the owner
// said, what the agent said, what it did, and what it is doing now, with the terminal's
// own furniture (input box, status lines, rules) taken out. It knows how Claude Code
// lays out its screen, down to a pane only a few dozen columns wide, where Claude Code
// breaks its own lines (a tool call, the spinner, a sentence, even a long word) and the
// pieces have to be put back together. A screen it does not recognise comes back as
// cleaned plain text.
const RULE = /^\s*[─━╌]{10,}\s*$/;
const SOLID = /^\s*[─━]{10,}\s*$/;                 // the top of a dialog; a dashed rule only divides one
const LOGO = /[▐▛▜▝▘█]/;                             // the banner an agent prints when it starts
const MARK = '[^\\w\\s⏺●❯›>⎿※]';                    // the changing glyph in front of a status line
const SAID = /^[⏺●]\s+(.*)$/;
const TOOL = /^([A-Z][A-Za-z]+)\((.*?)\)?$/;
const TOOLS = { Bash: 'Shell command', Read: 'Read', Write: 'Wrote', Edit: 'Edited', Grep: 'Searched', Glob: 'Looked for files', WebFetch: 'Fetched', WebSearch: 'Searched the web', Agent: 'Started a helper', Task: 'Started a helper' };
const ASIDE = /^(Background command|Compacted|cache-clock:|Skills restored)/;
const RESULT = /^\s*⎿\s*(.*)$/;
const YOU = /^[❯›>]\s+(\S.*)$/;
const ENDED = new RegExp(`^${MARK}\\s+\\S+ for (.+?) · done (.+)$`);
const SPIN = new RegExp(`^${MARK}\\s+\\S+…\\s*\\((.*)\\)\\s*$`);
const RECAP = /^※\s*recap:\s*(.*)$/i;
const FURNITURE = /│|· \/restart|^\s*git \d+ dirty|^\s*⏵|^\s*\[[A-Z]+\]|auth-health:/;
// The first of the owner's status rows; a narrow pane breaks them into several.
const STATUSROW = /^git \d+(?: dirty|\s+│)/;
// Where the spinner starts, though its closing bracket may be lines away.
const SPINNING = new RegExp(`^${MARK}\\s+\\S+…\\s*\\(`);
// What the agent prints in place of output it has folded away.
const FOLDED = /^\s*… \+\d+ lines?/;
// The agent's hints, which are not part of what it said.
const FOLD = /\s*\((?:ctrl\+\w to |disable recaps|turn off recaps)[^)]*\)/g;
// What a break in the middle of a word can leave at its edge: the end of a path or a name.
const NAMED = /[/._:'"…)\],-]/;
// A line that goes on from the one above, as the rest of a tool call does.
const CARRIED = (line) => /^\s{3,}[^\s⎿]/.test(line) && !FOLDED.test(line);
const BAR = /^\s*│ ?/;                              // the bar down the left of a quoted command
const BORDER = /^[\s╭╮╰╯┌┐└┘├┤┬┴┼─━╌│]+$/;          // a line that is nothing but the edge of a box
const BOXED = /^\s*│\s?(.*?)\s*│?\s*$/;             // a line inside a box, such as a notice the agent has put up
const LIST = /^\s*(?:[-*•]|\d+[.)])\s/;
const PROSE = /^ {2}[^\s⎿│├└┌]/;                    // the agent's own words sit two spaces in; a tool's output sits deeper

const STATUS = /│.*\bctx\s+\d+%/;                   // the status line: parts divided by bars, one of them the context gauge
const TAGGED = /^\s*\[[A-Z][A-Z -]*\]\s+\S.*│/;     // a new session's status line: no gauge yet, but it opens with its tag
const GAUGE = /^(.+?)\s+(\d{1,3})%(\?)?(?:\s+(\S+))?$/;
const BLOCKS = /[█▉▊▋▌▍▎▏░▒▓]+/g;                   // the bar an agent draws beside a gauge
const MODE = /^\s*[⏵⏸]+\s*(.+)$/;

// What an agent's own status line says, under its input box: the model, the project, its
// gauges (context used, account, week) and the permission mode with whatever it lists
// after it. Null when the screen shows no such line, as for an agent that draws none.
export function meterOf(text) {
  const lines = text.replace(/\s+$/, '').split('\n').slice(-14);
  let at = lines.findLastIndex((line) => STATUS.test(line));
  if (at < 0) {
    // No context gauge: a session that has not been spoken to yet. Its status line is the
    // first line under the input box, and is taken only when it opens with a tag.
    const rule = lines.findLastIndex((line) => RULE.test(line));
    const under = lines.findIndex((line, i) => i > rule && line.trim());
    if (rule < 0 || under < 0 || !TAGGED.test(lines[under])) return null;
    at = under;
  }
  // A notice pushed to the far right of a line is not part of it.
  const parts = lines[at].split('│').map((part) => part.replace(BLOCKS, ' ').trim().split(/\s{3,}/)[0]);
  const head = parts[0].match(/^(?:\[([^\]]+)\]\s*)?(.*)$/);
  const gauges = [];
  let project = '';
  for (const part of parts.slice(1)) {
    const hit = part.match(GAUGE);
    if (hit) gauges.push({ name: hit[1], pct: Math.min(100, Number(hit[2])), unsure: !!hit[3], detail: hit[4] ?? '' });
    else if (!project && !gauges.length) project = part;
  }
  const below = lines.slice(at + 1).map((line) => line.match(MODE)).find(Boolean);
  const listed = below ? below[1].split(/\s{3,}/)[0].split(' · ').map((item) => item.replace(/\s*\(shift\+tab[^)]*\)/, '').replace(/^←\s*/, '').trim()).filter(Boolean) : [];
  return { tag: head[1] ?? '', model: head[2].trim(), project, gauges, mode: listed[0] ?? '', extras: listed.slice(1) };
}

// How wide the pane is: the rules that draw the input box span it. A screen with no rule
// is measured by its widest line.
function paneWidth(lines) {
  const rules = lines.filter((line) => RULE.test(line)).map((line) => line.length);
  return Math.max(0, ...(rules.length ? rules : lines.map((line) => line.length)));
}

// What goes between a line the pane broke and the line that carries on from it. Claude
// Code breaks at a space, which it drops, and breaks a word of its own only when the word
// is longer than a row. A line that fills its row and a word that follows it look the
// same either way, so a break is taken as mid-word only when the line above reached the
// width (give or take a column), the pieces on either side add up to more than a row
// holds, and what carries on looks like the end of a path or a name, not a plain word.
function glue(text, prev, next, width) {
  const row = width - (next.length - next.trimStart().length);
  const head = text.split(/\s/).pop();
  const tail = next.trim().split(/\s/)[0];
  return width && prev.length >= width - 1 && head.length + tail.length > row && NAMED.test(head) && NAMED.test(tail) ? '' : ' ';
}

// Some screens carry a second column (a diff, a file list) to the right of a vertical rule
// that runs the whole height. Only the left column is the conversation.
function leftColumn(lines) {
  const seen = new Map();
  let filled = 0;
  for (const line of lines) {
    if (!line.trim()) continue;
    filled += 1;
    for (let at = line.indexOf('│', 40); at !== -1; at = line.indexOf('│', at + 1)) seen.set(at, (seen.get(at) ?? 0) + 1);
  }
  let cut = -1;
  for (const [at, count] of seen) if (count >= 8 && count >= filled * 0.8 && (cut === -1 || at < cut)) cut = at;
  return cut === -1 ? lines : lines.map((line) => line.slice(0, cut));
}

// Drop the input box at the bottom, everything under it, and the status lines above it.
function body(lines) {
  let cut = lines.length;
  for (let i = lines.length - 1; i >= 1 && cut === lines.length; i -= 1) {
    if (!RULE.test(lines[i])) continue;
    let top = i - 1;
    while (top >= 0 && i - top <= 8 && !RULE.test(lines[top])) top -= 1;
    if (top >= 0 && RULE.test(lines[top]) && lines.slice(top + 1, i).some((line) => /^\s*[❯›>]/.test(line))) cut = top;
  }
  const logo = lines.findLastIndex((line, i) => i < cut && LOGO.test(line));
  const kept = lines.slice(logo + 1, cut);
  // The owner's status rows sit under the conversation and, in a narrow pane, run to
  // several lines that no pattern catches one by one. Nothing from the first of them on is
  // the agent's.
  const rows = kept.findIndex((line, i) => i >= kept.length - 8 && STATUSROW.test(line));
  if (rows >= 0) kept.length = rows;
  while (kept.length && (!kept[kept.length - 1].trim() || FURNITURE.test(kept[kept.length - 1]))) kept.pop();
  return kept;
}

// What an agent is on now, from its digested screen: its latest recap if one is showing,
// or else the last thing the owner typed to it. Null when the screen shows neither.
export function topicOf(view) {
  const last = (kind) => view.items.findLast((item) => item.kind === kind);
  const found = last('recap') ?? last('you');
  return found ? { kind: found.kind === 'recap' ? 'recap' : 'asked', text: found.text.replace(/\s+/g, ' ').replace(/\s*\(disable recaps in \/config\)/, '').trim().slice(0, 400) } : null;
}

// `question` is the question a waiting agent is asking, when there is one. Its dialog is
// cut out of the conversation: what the agent wants to do comes back as `wants`, and the
// reason it has to ask, when the dialog gives one, as `why`.
export function digest(text, question) {
  const screen = leftColumn(text.replace(/\s+$/, '').split('\n')).map((line) => line.replace(/\s+$/, ''));
  const width = paneWidth(screen);
  let lines = body(screen);
  let wants = '';
  let why = '';
  if (question) {
    let asked = lines.length - 1;
    while (asked >= 0 && lines[asked].trim() !== question.trim()) asked -= 1;
    if (asked >= 0) {
      let top = asked;
      while (top > 0 && asked - top < 90 && !SOLID.test(lines[top])) top -= 1;
      const from = SOLID.test(lines[top]) ? top : asked;
      // What it wants to do is everything in the dialog above the question, less the
      // tip the agent prints there: the line that starts "Tip:" and the line or two that
      // carry on from it in lower case. Dashed rules divide the dialog into parts.
      const parts = [[]];
      let tip = 0;
      for (const line of lines.slice(from + 1, asked)) {
        if (/^\s*Tip:/.test(line)) tip = 2;
        else if (tip && /^\s*[a-z"\u201c]/.test(line)) tip -= 1;
        else {
          tip = 0;
          if (RULE.test(line)) parts.push([]);
          else if (line.trim()) parts[parts.length - 1].push(BAR.test(line) ? line.replace(BAR, '') : line.replace(/^\s{1,3}/, ''));
        }
      }
      const filled = parts.filter((part) => part.length);
      // A dialog in three parts ends with why it is asking: a hook's warning, as a rule.
      if (filled.length > 2) why = filled.pop().join(' ').replace(/\s+/g, ' ').trim();
      wants = filled.map((part) => part.join('\n')).join('\n\n');
      lines = lines.slice(0, from);
    }
  }
  const items = [];
  let open = null;
  let spin = null;
  const add = (kind, words) => {
    open = { kind, text: words, more: 0 };
    items.push(open);
  };
  // The lines after lines[at] that carry on from it, while `unfinished` says the text so far
  // is not whole, joined the way the pane broke them. Gives the text and the last line used.
  const carry = (at, words, unfinished, goes, room) => {
    let end = at;
    while (unfinished(words) && end - at < room && end + 1 < lines.length && goes(lines[end + 1])) {
      words += glue(words, lines[end], lines[end + 1], width) + lines[end + 1].trim();
      end += 1;
    }
    return { words, end };
  };
  // A tool call is whole when its brackets close; a long one is broken over several lines.
  const unclosed = (words) => !words.endsWith(')') || (words.match(/\(/g) ?? []).length > (words.match(/\)/g) ?? []).length;
  for (let at = 0; at < lines.length; at += 1) {
    const line = lines[at];
    let hit;
    if (!line.trim() || RULE.test(line) || BORDER.test(line)) {
      open = null;
    } else if ((hit = line.match(BOXED))) {
      // A notice in a box is not part of the conversation: keep its words, dimmed, without the box.
      add('other', hit[1].replace(/^(?:│\s*)+/, ''));
      open = null;
    } else if ((hit = line.match(RECAP))) {
      add('recap', hit[1]);
    } else if ((hit = line.match(ENDED))) {
      add('ended', `Finished ${hit[2]}, after ${hit[1]}`);
      open = null;
    } else if (SPINNING.test(line) && (hit = carry(at, line, (words) => !SPIN.test(words), (next) => next.trim() && !RULE.test(next), 4).words.match(SPIN))) {
      // The spinner closes the conversation: what is under it is the agent's tip and the
      // owner's status rows.
      spin = hit[1].split('·')[0].trim();
      break;
    } else if ((hit = line.match(YOU))) {
      add('you', hit[1]);
    } else if ((hit = line.match(SAID))) {
      let words = hit[1];
      if (TOOL.test(words)) {
        const call = carry(at, words, unclosed, CARRIED, 40);
        words = call.words;
        at = call.end;
      }
      const tool = words.match(TOOL);
      if (tool) add('did', `${TOOLS[tool[1]] ?? tool[1]}: ${tool[2]}`);
      else add(ASIDE.test(words) ? 'did' : 'said', words);
    } else if ((hit = line.match(RESULT))) {
      if (/^Interrupted/.test(hit[1])) {
        add('note', 'Interrupted. It is waiting to be told what to do instead.');
        open = null;
      } else if (open && open.kind === 'did') {
        open.more += 1;
      } else if (/^\$ /.test(hit[1])) {
        // The command a tool is running, broken over lines like a call.
        const echo = carry(at, hit[1], () => true, CARRIED, 12);
        add('did', echo.words);
        at = echo.end;
      } else {
        add('did', hit[1]);
      }
    } else if (/^\s{2,}\S/.test(line)) {
      const words = line.trim();
      const prior = items[items.length - 1];
      if (open && open.kind === 'did') {
        open.more += 1;
      } else if (open) {
        open.text += (LIST.test(line) ? '\n' : glue(open.text, lines[at - 1], line, width)) + line.trim();
      } else if (!prior) {
        add('said', words);            // the rest of a message whose start has scrolled off the top
      } else if (prior.kind === 'said') {
        prior.text += `\n\n${words}`;  // the next paragraph of what it was saying
        open = prior;
      } else if (PROSE.test(line)) {
        add('said', words);            // its message going on after a table or a tool's output
      } else {
        add('did', words);
      }
    } else {
      add('other', line.trim());
    }
  }
  for (const item of items) if (item.kind !== 'you') item.text = item.text.replace(FOLD, '').trim();
  const known = items.filter((item) => ['you', 'said', 'did', 'recap', 'ended'].includes(item.kind)).length;
  const last = [...items].reverse().find((item) => item.kind === 'did');
  return {
    plain: known < 2,
    clean: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    items,
    wants,
    why,
    working: spin,                                  // how long it has been at it, in its own words, or null
    doing: spin && last ? last.text : '',
  };
}
