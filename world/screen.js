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

const EDGE = (line) => BORDER.test(line) && /[─━╌]/.test(line);   // a rule of a box or a table, not a row of empty cells
const JOINT = /[┬┼┴]/;                              // where a table's columns meet its rules
const QUOTE = /^\s*▎ ?(.*)$/;
const PIPED = /^\s*\|.*\|\s*$/;                      // a row of a table written out in bars                       // the bar the agent draws down the left of a quotation

// The terminal's styling, where the bridge sends it. Bold, italic and coloured words are carried
// through the digest between marks from Unicode's private use area, which no screen prints: the
// reader works on the plain words and the window draws the marks.
const MARKS = /[\uE000-\uE005]/g;
const ESCAPE = /\x1b\[[0-9;:?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-Z\\^_]|\r/g;
const opens = (ch) => ch === '\uE000' || ch === '\uE002' || ch === '\uE004';
const closes = (ch) => ch === '\uE001' || ch === '\uE003' || ch === '\uE005';
const closer = (ch) => String.fromCharCode(ch.charCodeAt(0) + 1);
export const plainOf = (text) => text.replace(ESCAPE, '');
export const unmarked = (text) => text.replace(MARKS, '');

// The colour of one of the terminal's 256 numbered inks, as red, green and blue.
function inkOf(n) {
  if (n >= 232) return Array(3).fill(8 + (n - 232) * 10);
  if (n >= 16) return [Math.floor((n - 16) / 36), Math.floor((n - 16) / 6) % 6, (n - 16) % 6].map((step) => (step ? 55 + step * 40 : 0));
  return [[0, 0, 0], [205, 0, 0], [0, 205, 0], [205, 205, 0], [0, 0, 238], [205, 0, 205], [0, 205, 205], [229, 229, 229], [127, 127, 127], [255, 0, 0], [0, 255, 0], [255, 255, 0], [92, 92, 255], [255, 0, 255], [0, 255, 255], [255, 255, 255]][n] ?? [255, 255, 255];
}

// A screen read with its styling, line by line: the plain words, the same words with marks
// round what is bold (E000, E001), italic (E002, E003) or in a colour of its own (E004, E005,
// which is how Claude Code shows code), and whether the whole line is greyed out, as Claude
// Code's own notes are. A screen read without styling comes back as it is.
function styled(text) {
  const rows = text.split('\n');
  if (!text.includes('\x1b')) {
    const lines = rows.map((row) => row.replace(/\r/g, ''));
    return { lines, fancy: lines, faint: lines.map(() => false) };
  }
  const lines = [];
  const fancy = [];
  const faint = [];
  for (const row of rows) {
    let bold = false;
    let dim = false;
    let em = false;
    let hue = false;
    let grey = false;
    let plain = '';
    let marked = '';
    let open = [];
    let inked = 0;
    let pale = 0;
    const turn = (want) => {
      if (want.join('') === open.join('')) return;
      marked += [...open].reverse().map(closer).join('') + want.join('');
      open = want;
    };
    const piece = (words) => {
      if (!words) return;
      const ink = words.replace(/\s/g, '').length;
      if (ink) turn([bold && '\uE000', em && '\uE002', hue && '\uE004'].filter(Boolean));
      plain += words;
      marked += words;
      inked += ink;
      if (dim || grey) pale += ink;
    };
    const set = (params) => {
      const codes = params ? params.split(/[;:]/).map(Number) : [0];
      for (let i = 0; i < codes.length; i += 1) {
        const code = codes[i];
        if (code === 0) bold = dim = em = hue = grey = false;
        else if (code === 1) bold = true;
        else if (code === 2) dim = true;
        else if (code === 3) em = true;
        else if (code === 22) bold = dim = false;
        else if (code === 23) em = false;
        else if (code === 39) hue = grey = false;
        else if (code === 38 || code === 48) {
          const ink = codes[i + 1] === 2 ? codes.slice(i + 2, i + 5) : codes[i + 1] === 5 ? inkOf(codes[i + 2]) : null;
          i += codes[i + 1] === 2 ? 4 : codes[i + 1] === 5 ? 2 : 0;
          if (code === 38 && ink) {
            const spread = Math.max(...ink) - Math.min(...ink);
            hue = spread > 24;
            grey = !hue && Math.max(...ink) < 215;
          }
        } else if ((code >= 30 && code <= 37) || (code >= 90 && code <= 97)) {
          hue = ![30, 37, 90, 97].includes(code);
          grey = code === 90;
        }
      }
    };
    let last = 0;
    for (const hit of row.matchAll(ESCAPE)) {
      piece(row.slice(last, hit.index));
      last = hit.index + hit[0].length;
      const sgr = hit[0].match(/^\x1b\[([0-9;:]*)m$/);
      if (sgr) set(sgr[1]);
    }
    piece(row.slice(last));
    turn([]);
    lines.push(plain);
    fancy.push(marked);
    faint.push(inked > 0 && pale === inked);
  }
  return { lines, fancy, faint };
}

// A marked line cut after its first n plain characters: what is before the cut, with what was
// open closed, and what is after it, with the same opened again.
function cutAt(marked, n) {
  const open = [];
  let at = 0;
  for (let seen = 0; at < marked.length && seen < n; at += 1) {
    if (opens(marked[at])) open.push(marked[at]);
    else if (closes(marked[at])) open.pop();
    else seen += 1;
  }
  for (; at < marked.length && closes(marked[at]); at += 1) open.pop();
  return [marked.slice(0, at) + [...open].reverse().map(closer).join(''), open.join('') + marked.slice(at)];
}

// A marked line without the spaces at its ends, and without marks left round nothing.
function tidy(marked) {
  const bare = (edge) => edge.replace(/\s/g, '');
  return marked.replace(/^[\s\uE000-\uE005]*/, bare).replace(/[\s\uE000-\uE005]*$/, bare).replace(/([\uE000\uE002\uE004])([\uE001\uE003\uE005])/g, (pair, a, b) => (b === closer(a) ? '' : pair));
}

// A run of marked words as the pieces to draw: each with whether it is bold, italic or code.
export function spansOf(marked) {
  const runs = [];
  const on = [0, 0, 0];
  let text = '';
  const flush = () => {
    if (text) runs.push({ text, bold: on[0] > 0, em: on[1] > 0, code: on[2] > 0 });
    text = '';
  };
  for (const ch of marked) {
    const n = ch.charCodeAt(0) - 0xE000;
    if (n < 0 || n > 5) {
      text += ch;
    } else {
      flush();
      on[n >> 1] = Math.max(0, on[n >> 1] + (n % 2 ? -1 : 1));
    }
  }
  flush();
  return runs;
}

// What the agent said, as the terminal lays it out: paragraphs, quotations (the lines it draws a
// bar beside) and headings (a line of its own that is bold from end to end). Each has its lines,
// still marked.
export function blocksOf(text) {
  const blocks = [];
  for (const para of text.split(/\n{2,}/)) {
    let block = null;
    for (const line of para.split('\n')) {
      const kind = line.startsWith('▎') ? 'quote' : 'para';
      if (!block || block.kind !== kind) blocks.push(block = { kind, lines: [] });
      block.lines.push(kind === 'quote' ? line.replace(/^▎ ?/, '') : line);
    }
  }
  for (const block of blocks) {
    const whole = block.kind === 'para' && block.lines.length === 1 && unmarked(block.lines[0]).trim() && !LIST.test(unmarked(block.lines[0]));
    if (whole && spansOf(block.lines[0]).every((run) => run.bold || !run.text.trim())) block.kind = 'head';
  }
  return blocks;
}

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
  const head = unmarked(text).split(/\s/).pop();
  const tail = next.trim().split(/\s/)[0];
  return width && prev.length >= width - 1 && head.length + tail.length > row && NAMED.test(head) && NAMED.test(tail) ? '' : ' ';
}

// Some screens carry a second column (a diff, a file list) to the right of a vertical rule
// that runs the whole height. Only the left column is the conversation: this is where it ends,
// or -1. A table's own columns are not such a rule, however much of the screen the table fills:
// its rules cross them.
function leftCut(lines) {
  const seen = new Map();
  const crossed = new Set();
  let filled = 0;
  for (const line of lines) {
    if (!line.trim()) continue;
    filled += 1;
    for (let at = line.indexOf('│', 40); at !== -1; at = line.indexOf('│', at + 1)) seen.set(at, (seen.get(at) ?? 0) + 1);
    if (EDGE(line)) for (const hit of line.matchAll(/[┬┼┴┐┤┘]/g)) crossed.add(hit.index);
  }
  let cut = -1;
  for (const [at, count] of seen) if (count >= 8 && count >= filled * 0.8 && !crossed.has(at) && (cut === -1 || at < cut)) cut = at;
  return cut;
}

// Drop the input box at the bottom, everything under it, and the status lines above it. Gives
// the lines kept and where the first of them stood.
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
  return { from: logo + 1, kept };
}

// Where a waiting agent's question starts, or -1. A narrow pane breaks it over several lines, with a
// bar down their left, and a question may have blank lines in it.
function askedAt(lines, question) {
  const bare = (text) => text.replace(/[\s│]+/g, '');
  const want = bare(question);
  for (let end = lines.length - 1; end >= 0 && want; end -= 1) {
    let have = '';
    for (let at = end; at >= 0 && have.length < want.length; at -= 1) {
      have = bare(lines[at]) + have;
      if (have === want) return at;
    }
  }
  return -1;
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
  const read = styled(text.replace(/\s+$/, ''));
  const cut = leftCut(read.lines);
  const screen = read.lines.map((line) => (cut < 0 ? line : line.slice(0, cut)).replace(/\s+$/, ''));
  const width = paneWidth(screen);
  const { from: start, kept } = body(screen);
  let lines = kept;
  const fancy = read.fancy.slice(start, start + kept.length).map((line) => (cut < 0 ? line : cutAt(line, cut)[0]));
  const faint = read.faint.slice(start, start + kept.length);
  let wants = '';
  let why = '';
  if (question) {
    const asked = askedAt(lines, question);
    if (asked >= 0) {
      let top = asked;
      while (top > 0 && asked - top < 90 && !SOLID.test(lines[top])) top -= 1;
      // A plan stands in a box of its own above its question, under a thin rule along its top.
      if (/^\s+─/.test(lines[top])) {
        const thin = lines.findLastIndex((line, at) => at < top && /^▔{10,}$/.test(line));
        if (thin >= 0) top = thin;
      }
      const from = SOLID.test(lines[top]) || lines[top].startsWith('▔') ? top : asked;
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
  let quoted = false;                               // the line above was part of a quotation
  let gap = false;                                  // and was a bar with nothing beside it
  const add = (kind, words) => {
    open = { kind, text: words, more: 0 };
    quoted = gap = false;
    items.push(open);
  };
  // lines[at] with its styling, less its first `skip` characters and the spaces at its ends.
  const rich = (at, skip = 0) => tidy(skip ? cutAt(fancy[at], skip)[1] : fancy[at]);
  // A table the agent left as it wrote it, in bars and dashes: a row to a line, the head first
  // and a line of dashes under it.
  const pipedAt = (at, first) => {
    let end = at + 1;
    while (end < lines.length && PIPED.test(lines[end])) end += 1;
    if (end - at < 3 || !/^[\s|:-]+$/.test(lines[at + 1]) || !lines[at + 1].includes('-')) return null;
    const cellsOf = (i) => (i === at ? tidy(cutAt(fancy[i], lines[i].length - first.trimStart().length)[1]) : tidy(fancy[i])).replace(/^\||\|$/g, '').split('|').map(tidy);
    const rows = [at, ...Array.from({ length: end - at - 2 }, (_, n) => at + 2 + n)].map(cellsOf);
    const across = Math.max(...rows.map((cells) => cells.length));
    const grid = rows.map((cells) => Array.from({ length: across }, (_, n) => cells[n] ?? ''));
    const head = grid.shift();
    const text = [head, ...grid].map((cells) => cells.map(unmarked).join(' | ')).join('\n');
    return { item: { kind: 'table', text, head, rows: grid, more: 0 }, end: end - 1 };
  };
  // The table that starts at lines[at], if one does: the agent draws its tables as a grid, a rule
  // between every two rows, and breaks a cell's words over as many lines as the cell needs. Gives
  // the rows with each cell's words joined again, the first row apart as the head when the top of
  // the table is on the screen, and the last line used. A tool's own output, which sits deeper,
  // and a box with a single column are not the agent's tables.
  const tableAt = (at) => {
    const first = lines[at].replace(/^[⏺●]\s/, '  ');
    if (first.search(/\S/) > 3) return null;
    if (PIPED.test(first)) return pipedAt(at, first);
    if (!EDGE(first) && !/^\s*│/.test(first)) return null;
    let end = at + 1;
    while (end < lines.length && lines[end].trim() && (EDGE(lines[end]) || /^\s*│/.test(lines[end]))) end += 1;
    const run = [first, ...lines.slice(at + 1, end)];
    if (!run.some((line) => EDGE(line) && JOINT.test(line)) || run.some((line) => /[╭╮╰╯]/.test(line))) return null;
    const rows = [];
    let row = null;
    for (let i = 0; i < run.length; i += 1) {
      if (EDGE(run[i])) {
        if (row) rows.push(row);
        row = null;
        continue;
      }
      const cells = fancy[at + i].split('│').slice(1);
      if (/│\s*$/.test(run[i])) cells.pop();
      row ??= [];
      cells.forEach((cell, n) => {
        const words = tidy(cell);
        row[n] = row[n] && words ? `${row[n]} ${words}` : row[n] || words;
      });
    }
    if (row) rows.push(row);
    if (!rows.length) return null;
    const across = Math.max(...rows.map((cells) => cells.length));
    const grid = rows.map((cells) => Array.from({ length: across }, (_, n) => cells[n] ?? ''));
    const head = EDGE(first) && /[┌┬┐]/.test(first) ? grid.shift() : null;
    const text = [head, ...grid].filter(Boolean).map((cells) => cells.map(unmarked).join(' | ')).join('\n');
    return { item: { kind: 'table', text, head, rows: grid, more: 0 }, end: end - 1 };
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
    if (/[│┌├└|]/.test(line) && !RULE.test(line) && (hit = tableAt(at))) {
      items.push(hit.item);
      open = null;
      at = hit.end;
    } else if (!line.trim() || RULE.test(line) || BORDER.test(line)) {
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
      else if (ASIDE.test(words)) add('did', words);
      else add('said', rich(at, line.length - hit[1].length));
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
      const bar = line.match(QUOTE);
      // The same words as the terminal styles them, a quotation's under one bar of its own.
      const fine = bar ? `▎ ${rich(at, line.length - bar[1].length)}`.trimEnd() : rich(at);
      if (open && open.kind === 'did') {
        open.more += 1;
      } else if (open && open.kind !== 'said') {
        open.text += (LIST.test(line) ? '\n' : glue(open.text, lines[at - 1], line, width)) + words;
      } else if (faint[at] && !bar) {
        add('did', words);             // a note of Claude Code's own, greyed out on its screen
        open = null;
      } else if (open) {
        // A quotation starts a line of its own, and so does what follows one; inside it a bare
        // bar parts two paragraphs.
        if (bar && !bar[1]) open.text += '\n▎';
        else if (!!bar !== quoted || gap || LIST.test(bar ? bar[1] : line)) open.text += `\n${fine}`;
        else open.text += glue(open.text, lines[at - 1], bar ? line.replace('▎', ' ') : line, width) + (bar ? fine.slice(2) : fine);
        gap = !!bar && !bar[1];
        quoted = !!bar;
      } else if (!prior) {
        add('said', fine);             // the rest of a message whose start has scrolled off the top
        quoted = !!bar;
      } else if (prior.kind === 'said') {
        prior.text += `\n\n${fine}`;   // the next paragraph of what it was saying
        open = prior;
        quoted = !!bar;
        gap = false;
      } else if (PROSE.test(line)) {
        add('said', fine);             // its message going on after a table or a tool's output
        quoted = !!bar;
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
