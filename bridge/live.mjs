// What the open pages see. A late terminal read must never replace a newer question.
import { createHash, randomBytes } from 'node:crypto';
import { digest, topicOf } from '../world/screen.js';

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

// A read owns its slot until another read, a state change or the pane going away
// replaces it. A fresh check of the very same dialog keeps the owner's selection.
export function createDialogs(view = digest) {
  const entries = new Map();
  const current = (agent) => {
    const item = entries.get(agent.key);
    return agent.status === 'blocked' && item?.seq === agent.seq ? item : null;
  };
  const get = (agent) => current(agent)?.dialog ?? null;
  return {
    get,
    delete: (key) => entries.delete(key),
    needsRead(agent) {
      const item = current(agent);
      return !item || !!item.dialog?.error && !item.pending;
    },
    matches(agent, body) {
      const revision = get(agent)?.revision;
      return !!revision && body.seq === agent.seq && body.revision === revision;
    },
    async read(agent, fetchScreen) {
      const before = current(agent);
      // A read in flight stands in for the dialog it replaces, digest included: a second read
      // that starts before this one ends must still find an unchanged screen unchanged, or the
      // owner's pick would be refused for a question that never moved.
      const item = { seq: agent.seq, pending: true, dialog: before?.dialog, content: before?.content };
      entries.set(agent.key, item);
      try {
        const screen = await fetchScreen();
        if (entries.get(agent.key) !== item) return null;
        if (!screen.trim()) throw Error('The waiting pane has an empty screen.');
        const dialog = parseDialog(screen);
        // The display parser truncates long lines. Bind the decision to the
        // whole unabridged visible read, retaining only its digest here.
        item.content = createHash('sha256').update(screen).digest('hex');
        const revision = item.content === before?.content ? before.dialog.revision : randomBytes(16).toString('hex');
        // What the session is on is only shown beside the question. If it cannot be worked
        // out the question stays answerable: the receipt is bound to the whole read above.
        let shown = {};
        try {
          const seen = view(screen, dialog.question);
          shown = { topic: topicOf(seen), why: seen.why, wants: seen.wants };
        } catch {
          shown = { topic: null };
        }
        item.dialog = { ...dialog, ...shown, revision };
        return screen;
      } catch (error) {
        if (entries.get(agent.key) === item) {
          item.dialog = { question: '', options: [], choices: [], context: [], tail: [], error: error.message || 'The question could not be read.' };
        }
        return null;
      } finally {
        item.pending = false;
      }
    },
  };
}

// Keep the real lastSeen for new connections and for transitions offline. While
// a machine answers, advancing that timestamp alone changes nothing on the page.
export function createStream(picture) {
  const clients = new Set();
  const content = (state) => JSON.stringify({
    ...state,
    machines: state.machines.map((m) => m.online ? { ...m, lastSeen: null } : m),
  });
  let previous;
  return {
    clients,
    connect(client) {
      const state = picture();
      if (!clients.size) previous = content(state);
      clients.add(client);
      client.write(`data: ${JSON.stringify(state)}\n\n`);
    },
    disconnect(client) {
      clients.delete(client);
      if (!clients.size) previous = undefined;
    },
    publish() {
      if (!clients.size) return;
      const state = picture();
      const key = content(state);
      if (key === previous) return;
      previous = key;
      const message = `data: ${JSON.stringify(state)}\n\n`;
      for (const client of clients) client.write(message);
    },
  };
}

// Index a machine once. A pane can be one of several sessions sharing a tab.
// Walk tabs in Herdr's order, then append agents whose tabs weren't listed.
export function indexSnapshot(snapshot) {
  const spaces = new Map();
  const labels = new Map();
  function space(id) {
    if (!spaces.has(id)) spaces.set(id, { tabs: new Map(), rest: [], folder: '', shells: 0 });
    return spaces.get(id);
  }
  for (const workspace of snapshot.workspaces ?? []) space(workspace.workspace_id);
  for (const pane of snapshot.panes ?? []) {
    const item = space(pane.workspace_id);
    if (!pane.agent) item.shells++;
    if (!item.folder && pane.cwd) item.folder = pane.cwd;
    if (pane.label) labels.set(pane.pane_id, pane.label);
  }
  for (const tab of snapshot.tabs ?? []) {
    const { tabs } = space(tab.workspace_id);
    const place = tabs.size + 1;
    const label = tab.label || String(place);
    tabs.set(tab.tab_id, { info: { id: tab.tab_id, place, label, named: label !== String(place), shared: false }, rows: [] });
  }
  for (const agent of snapshot.agents) {
    const item = space(agent.workspace_id);
    const tab = item.tabs.get(agent.tab_id);
    const row = { agent, label: labels.get(agent.pane_id) ?? null, tab: tab?.info ?? null };
    if (!tab) item.rest.push(row);
    else {
      tab.rows.push(row);
      tab.info.shared = tab.rows.length > 1;
    }
  }
  const index = new Map();
  for (const [id, { tabs, rest, folder, shells }] of spaces) {
    const list = [...tabs.values()].flatMap((tab) => tab.rows).concat(rest);
    const last = list.reduce((best, item) => !best || (item.agent.state_change_seq ?? 0) > (best.agent.state_change_seq ?? 0) ? item : best, null);
    index.set(id, { list, latest: last?.agent.pane_id ?? null, folder, shells });
  }
  return index;
}
