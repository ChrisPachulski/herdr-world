// The reader as it was before the five tools each got their own: one grammar, grown from Claude
// Code's screens, kept word for word so the new readers can be scored against it and the timing
// simulator can run the old way of sending. Nothing in the bridge uses it.
function clean(line) {
  return line
    .replace(/\s{2,}[│┃┌┐└┘├┤╭╮╰╯].*$/, '')       // a box beside the text, as a preview stands beside a question's answers
    .replace(/^\s*[│┃] ?/, '')
    .replace(/[╭╮╰╯┌┐└┘├┤─╌━│┃]+/g, ' ')
    .replace(/\s+$/, '');
}

// A list answered with the arrow keys: the row holding the pointer and the rows lined up
// with it. `on` marks the row Enter would accept. One row alone is not a list.
function pickList(lines) {
  const pointer = /^(\s*)[\u276f›>]\s(\S.*)$/;
  const from = Math.max(0, lines.length - 14);
  let at = lines.length - 1;
  while (at >= from && !pointer.test(lines[at])) at -= 1;
  if (at < from) return [];
  const row = new RegExp(`^\\s{${lines[at].match(pointer)[1].length + 2}}(\\S.*)$`);
  let first = at;
  while (first > from && row.test(lines[first - 1])) first -= 1;
  let end = at;
  while (end < lines.length - 1 && row.test(lines[end + 1])) end += 1;
  if (end === first) return [];
  return lines.slice(first, end + 1).map((line, i) => ({ label: (first + i === at ? line.match(pointer)[2] : line.match(row)[1]).trim().slice(0, 80), on: first + i === at }));
}

// Pull the question and its answers out of a waiting agent's screen. Numbered answers come
// back as `options`, each pressed by its number, with its first line as `label` and the
// lines under it (an answer's description, or the rest of a long one) as `detail`, whole;
// an arrow-key list comes back as `choices`.
export function parseDialog(screen) {
  const lines = screen.split('\n').map(clean).filter((line) => line.trim());
  const option = /^(\s*(?:[\u276f›>]\s*)?)(\d)\.\s+(.+)$/;
  let last = -1;
  for (let i = lines.length - 1; i >= Math.max(0, lines.length - 14); i -= 1) {
    if (option.test(lines[i])) {
      last = i;
      break;
    }
  }
  const tail = lines.slice(-16).map((line) => line.slice(0, 220));
  if (last < 0) {
    const asked = [...lines].reverse().slice(0, 10).find((line) => line.includes('?'));
    return { question: (asked || lines[lines.length - 1] || '').trim().slice(0, 200), options: [], choices: pickList(lines), context: [], tail };
  }
  // Walk up from the last answer. A long answer wraps onto lines of its own, indented to
  // where its text began, so those lines belong to the answer above them.
  const found = [];
  let first = last;
  let carried = [];
  for (let i = last; i >= Math.max(0, last - 24); i -= 1) {
    const hit = lines[i].match(option);
    if (hit) {
      found.unshift({ key: hit[2], label: hit[3].replace(/\s+/g, ' ').trim().slice(0, 200), detail: carried.join(' ').replace(/\s+/g, ' ').trim().slice(0, 600) });
      carried = [];
      first = i;
      if (hit[2] === '1') break;
    } else if (/^\s{4,}\S/.test(lines[i]) && i > 0) {
      carried.unshift(lines[i].trim());
    } else {
      break;
    }
  }
  // Text after the last answer that is indented like a wrapped line belongs to it too.
  for (let i = last + 1; i < lines.length && /^\s{4,}\S/.test(lines[i]) && !option.test(lines[i]); i += 1) {
    const end = found[found.length - 1];
    end.detail = `${end.detail} ${lines[i].trim()}`.trim().slice(0, 600);
  }
  const question = (lines[first - 1] || '').trim().slice(0, 200);
  const context = lines.slice(Math.max(0, first - 5), Math.max(0, first - 1)).map((line) => line.trim().slice(0, 220));
  return { question, options: found, choices: [], context, tail };
}
