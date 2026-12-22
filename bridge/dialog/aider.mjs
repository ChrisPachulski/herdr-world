// Aider's questions. Aider asks on one line and reads a line back:
//   Run shell command? (Y)es/(N)o/(D)on't ask again [Yes]:
// The live question is the last line on the screen (a question already answered stays above it,
// with what was typed after its colon). A narrow pane breaks the line wherever it runs out of
// room, in the middle of a word if need be (recorded on 0.86.2 at 40 columns), so the lines that
// reach the pane's full width are put back together first.
import { lastInk, squeeze } from './screen.mjs';

export const id = 'aider';
export const name = 'Aider';

// Greedy on purpose: when the question's own words imitate the answers, the real ones are the last.
const PROMPT = /^(.*\S)\s*\(Y\)es\/\(N\)o((?:\/\([A-Z]\)[A-Za-z' ]+)*) \[(Yes|No)\]:(?: (.*))?$/;
// What Aider takes for each answer: any beginning of one of these words (its io.py confirm_ask).
// "don" stands for "don't": it is a beginning of it, and has no apostrophe to send.
const WORDS = { y: 'yes', n: 'no', a: 'all', s: 'skip', d: 'don' };

export function read(lines) {
  const end = lastInk(lines);
  if (end < 0) return null;
  // The pane's width is the longest line on it; Aider rules it off from edge to edge at start-up
  // and after each answer. A line as long as that was broken by the terminal, not by Aider; so
  // was one a single character short, whose last character was a space the screen read drops
  // (recorded at 30 columns: "...or create" then "a free account? (Y)es/(N)o [Ye" then "s]:").
  const width = Math.max(...lines.map((line) => [...line].length));
  const broken = (line) => !/^[─━]+$/.test(line) && [...line].length >= width - 1;
  let start = end;
  while (start > 0 && end - start < 6 && broken(lines[start - 1])) start -= 1;
  // Aider itself breaks before the answers when the question fills the line (recorded at 40
  // columns: the answers start the next line with a space).
  if (start === end && end > 0 && /^ \(Y\)es\/\(N\)o/.test(lines[end])) start = end - 1;
  const text = lines.slice(start, end + 1).map((line, i, all) => (i < all.length - 1 && [...line].length === width - 1 ? `${line} ` : line)).join('');
  const hit = text.match(PROMPT);
  if (!hit) return null;
  const typed = hit[4] ?? '';
  const offered = ['y', 'n', ...[...hit[2].matchAll(/\/\(([A-Z])\)/g)].map((found) => found[1].toLowerCase())];
  if (new Set(offered).size !== offered.length || offered.some((key) => !WORDS[key])) return { unread: 'Aider offers an answer this page does not know' };
  const labels = ['Yes', 'No', ...hit[2].split('/').filter(Boolean).map((part) => part.replace(/^\(([A-Z])\)/, '$1'))];
  const preset = hit[3] === 'Yes' ? 'y' : 'n';
  return {
    kind: 'line',
    question: squeeze(hit[1]).slice(0, 200),
    wants: '',
    typed,
    options: offered.map((key, i) => ({ key, label: labels[i], detail: key === preset ? 'What Enter alone gives' : '', on: key === preset, esc: false, line: start, span: end - start + 1, word: WORDS[key] })),
  };
}

export const facts = { words: WORDS };
