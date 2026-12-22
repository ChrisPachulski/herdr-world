// What the open pages see. A late terminal read must never replace a newer question.
import { createHash, randomBytes } from 'node:crypto';
import { digest, topicOf } from '../world/screen.js';
import { readScreen } from './reader.mjs';

// The dialog on a waiting agent's screen, as the page shows it (reader.mjs reads it, by the tool
// that drew it). Numbered answers come back as `options`, each with its key, and an arrow-key list
// as `choices`; a screen the reader is not sure of has neither, no question, and its foot in `tail`.
const MOST = 600;
const short = (text) => (text.length > MOST ? `${text.slice(0, MOST - 1)}…` : text);
export const parseDialog = (screen, tool) => shownAs(readScreen(screen, tool));
function shownAs({ seal, pointer, ...read }) {
  return { ...read, question: short(read.question), options: read.options.map((option) => ({ ...option, label: short(option.label), detail: short(option.detail) })) };
}

// What a receipt is bound to: what the dialog says and what each key answers. Where Enter takes the
// row the pointer is on, the pointer too.
const signed = (dialog) => createHash('sha256').update(JSON.stringify([dialog.seal, dialog.options, dialog.choices, dialog.typing ?? null, dialog.count ?? 0, dialog.sends ? dialog.sends.on : null])).digest('hex');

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
    // The whole reading behind the dialog now shown, as answer.mjs compares it.
    reading: (agent) => current(agent)?.read ?? null,
    delete: (key) => entries.delete(key),
    needsRead(agent) {
      const item = current(agent);
      // A screen that could not be read may have been caught while it was being drawn.
      return !item || !item.pending && (!!item.dialog?.error || item.dialog?.sure === false);
    },
    matches(agent, body) {
      const revision = get(agent)?.revision;
      return !!revision && body.seq === agent.seq && body.revision === revision;
    },
    async read(agent, fetchScreen) {
      const before = current(agent);
      const item = { seq: agent.seq, pending: true, dialog: before?.dialog, read: before?.read };
      entries.set(agent.key, item);
      try {
        const screen = await fetchScreen();
        if (entries.get(agent.key) !== item) return null;
        if (!screen.trim()) throw Error('The waiting pane has an empty screen.');
        item.read = readScreen(screen, agent.kind);
        const dialog = shownAs(item.read);
        // The decision is bound to the whole dialog, unabridged, and to nothing above it: a dot
        // that blinks beside a running call there is no new question.
        item.content = signed(item.read);
        const revision = item.content === before?.content ? before.dialog.revision : randomBytes(16).toString('hex');
        // What the session is on is only shown beside the question. If it cannot be worked
        // out the question stays answerable: the receipt is bound to the whole read above.
        let shown = {};
        try {
          const seen = view(screen, dialog.question);
          shown = { topic: topicOf(seen), why: dialog.why ?? seen.why, wants: dialog.wants ?? seen.wants };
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
