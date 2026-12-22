// A stand-in for one machine's Herdr: what it knows of its spaces, tabs, panes and agents, and
// the socket it answers on. Every name, folder and question in it is made up.
//
// The answers and events are shaped as Herdr 0.9.5's own were when its Linux build was run and
// asked on 2026-12-22: one question to a connection, the answer, and the connection is closed;
// `events.subscribe` answers `subscription_started` and then sends a line per change, lifecycle
// events named with underscores (`pane_created`) and an agent's state named with dots
// (`pane.agent_status_changed`), the latter only for panes the subscription names; a pane's
// new label sends nothing; a subscription naming a pane that is not there is refused whole.
//
// On top of that it can be made to misbehave, which is what it is for: answer late, answer
// with nothing, stop mid-message, sleep, or quit and come back.
import net from 'node:net';
import { existsSync, unlinkSync } from 'node:fs';

const LIFECYCLE = new Set([
  'workspace.created', 'workspace.updated', 'workspace.metadata_updated', 'workspace.renamed', 'workspace.moved', 'workspace.reordered', 'workspace.closed', 'workspace.focused',
  'worktree.created', 'worktree.opened', 'worktree.removed',
  'tab.created', 'tab.closed', 'tab.focused', 'tab.renamed', 'tab.moved',
  'pane.created', 'pane.closed', 'pane.updated', 'pane.focused', 'pane.moved', 'pane.exited', 'pane.agent_detected', 'layout.updated',
]);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createHerdr({ socket, version = '0.9.5' }) {
  const state = { workspaces: [], tabs: [], panes: [], seq: 0, screens: new Map() };
  // delay: ms before each answer and each event, a number or a function giving one.
  // drop: the share of snapshot answers that come back as nothing at all.
  // half: how many of the next messages are cut off in the middle; halfThen says what follows:
  //   'close' the connection ends, 'hang' it stays open and silent, 'go' the next message
  //   follows straight on with no newline between.
  // asleep: nothing is read and nothing is answered until it is set false again (wake()).
  // known: the lifecycle changes this Herdr knows, when it is to stand in for an older one.
  const faults = { delay: 0, drop: 0, half: 0, halfThen: 'close', asleep: false, known: null };
  const conns = new Set();
  const subs = new Set();
  let server = null;
  const waking = [];
  let counts = { connections: 0, snapshots: 0, reads: 0, subscribes: 0, events: 0 };

  const delayOf = () => (typeof faults.delay === 'function' ? faults.delay() : faults.delay);
  const whileAsleep = async () => {
    while (faults.asleep) await new Promise((resolve) => waking.push(resolve));
  };

  // What a connection is sent goes out in order, each line after the delay in force when it
  // was written, and not at all while the machine sleeps.
  function sender(conn) {
    let tail = Promise.resolve();
    return (line, then) => {
      const due = Date.now() + delayOf();
      tail = tail.then(async () => {
        await whileAsleep();
        const wait = due - Date.now();
        if (wait > 0) await pause(wait);
        await whileAsleep();
        if (conn.destroyed) return;
        if (faults.half > 0) {
          faults.half -= 1;
          conn.write(line.slice(0, Math.max(1, Math.floor(line.length / 2))));
          if (faults.halfThen === 'close') conn.destroy();
          else if (faults.halfThen === 'hang') conn.muted = true;
          return;
        }
        if (conn.muted) return;
        conn.write(`${line}\n`);
        then?.();
      });
    };
  }

  const agentOf = (pane) => ({
    agent: pane.agent, agent_status: pane.agent_status, cwd: pane.cwd, focused: pane.focused, foreground_cwd: pane.cwd, pane_id: pane.pane_id,
    revision: 0, state_change_seq: pane.seq, tab_id: pane.tab_id, terminal_id: pane.terminal, workspace_id: pane.workspace_id,
    ...(pane.name && { name: pane.name }), ...(pane.title && { terminal_title_stripped: pane.title }),
  });
  const paneOf = (pane) => ({
    ...(pane.agent && { agent: pane.agent }), agent_status: pane.agent ? pane.agent_status : 'unknown', cwd: pane.cwd, focused: pane.focused, foreground_cwd: pane.cwd,
    ...(pane.label && { label: pane.label }), pane_id: pane.pane_id, revision: 0, tab_id: pane.tab_id, terminal_id: pane.terminal, workspace_id: pane.workspace_id,
  });
  const tabOf = (tab) => ({ agent_status: 'unknown', focused: false, label: tab.label, number: tab.number, pane_count: state.panes.filter((pane) => pane.tab_id === tab.tab_id).length, tab_id: tab.tab_id, workspace_id: tab.workspace_id });

  function snapshot() {
    return {
      agents: state.panes.filter((pane) => pane.agent).map(agentOf),
      layouts: [],
      panes: state.panes.map(paneOf),
      protocol: 22,
      tabs: state.tabs.map(tabOf),
      version,
      workspaces: state.workspaces.map((workspace) => ({ agent_status: 'unknown', focused: false, label: workspace.label, number: workspace.number, pane_count: state.panes.filter((pane) => pane.workspace_id === workspace.workspace_id).length, workspace_id: workspace.workspace_id })),
    };
  }

  function emit(type, event, data) {
    for (const sub of subs) {
      if (sub.conn.destroyed) {
        subs.delete(sub);
        continue;
      }
      const wanted = type === 'pane.agent_status_changed' ? sub.panes.has(data.pane_id) : sub.types.has(type);
      if (!wanted) continue;
      counts.events += 1;
      sub.send(JSON.stringify({ data, event }));
    }
  }

  function answer(conn, send, line) {
    let said;
    try {
      said = JSON.parse(line);
    } catch {
      send(JSON.stringify({ id: '', error: { code: 'invalid_request', message: 'invalid request: not JSON' } }), () => conn.end());
      return;
    }
    const { id = '', method, params = {} } = said;
    const ok = (result) => send(JSON.stringify({ id, result }), () => conn.end());
    const no = (code, message) => send(JSON.stringify({ id, error: { code, message } }), () => conn.end());
    if (method === 'ping') ok({ type: 'pong', version, protocol: 22 });
    else if (method === 'session.snapshot') {
      counts.snapshots += 1;
      // A Herdr under load now and then answers a snapshot with nothing.
      if (Math.random() < faults.drop) send('', () => conn.end());
      else ok({ snapshot: snapshot(), type: 'session_snapshot' });
    } else if (method === 'agent.read' || method === 'pane.read') {
      counts.reads += 1;
      const id_ = params.target ?? params.pane_id;
      const pane = state.panes.find((item) => item.pane_id === id_);
      // The socket names its sources with an underscore; the command's hyphen is no source here.
      if (!['visible', 'recent', 'recent_unwrapped', 'detection'].includes(params.source ?? 'recent')) no('invalid_request', `invalid request: unknown variant \`${params.source}\`, expected one of \`visible\`, \`recent\`, \`recent_unwrapped\`, \`detection\``);
      else if (!pane) no('pane_not_found', `pane ${id_} not found`);
      else {
        const all = (state.screens.get(pane.pane_id) ?? '').split('\n');
        const text = `${all.slice(-(params.lines ?? all.length)).join('\n')}\n`;
        ok({ type: 'pane_read', read: { pane_id: pane.pane_id, workspace_id: pane.workspace_id, tab_id: pane.tab_id, source: params.source ?? 'recent', format: params.format ?? 'text', text, revision: 0, truncated: false } });
      }
    } else if (method === 'events.subscribe') {
      counts.subscribes += 1;
      const list = Array.isArray(params.subscriptions) ? params.subscriptions : [];
      const types = new Set();
      const panes = new Set();
      for (const item of list) {
        if (item.type === 'pane.agent_status_changed') {
          if (!state.panes.some((pane) => pane.pane_id === item.pane_id)) {
            no('pane_not_found', `pane ${item.pane_id} not found`);
            return;
          }
          panes.add(item.pane_id);
        } else if ((faults.known ?? LIFECYCLE).has(item.type)) types.add(item.type);
        else {
          no('invalid_request', `invalid request: unknown variant \`${item.type}\``);
          return;
        }
      }
      const sub = { conn, send, types, panes };
      subs.add(sub);
      conn.subscribed = true;
      send(JSON.stringify({ id, result: { type: 'subscription_started' } }));
    } else no('invalid_request', `invalid request: unknown variant \`${method}\``);
  }

  function accept(conn) {
    counts.connections += 1;
    conns.add(conn);
    const send = sender(conn);
    let buffer = '';
    let asked = false;
    conn.setEncoding('utf8');
    conn.on('data', async (chunk) => {
      buffer += chunk;
      for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
        const line = buffer.slice(0, at);
        buffer = buffer.slice(at + 1);
        if (asked) {
          conn.destroy();                           // one question to a connection, as Herdr has it
          return;
        }
        asked = true;
        await whileAsleep();
        answer(conn, send, line);
      }
    });
    conn.on('error', () => {});
    conn.on('close', () => {
      conns.delete(conn);
      for (const sub of subs) if (sub.conn === conn) subs.delete(sub);
    });
  }

  const pick = (id) => state.panes.find((pane) => pane.pane_id === id);
  const next = (list, key, prefix) => {
    let n = list.length + 1;
    while (list.some((item) => item[key] === `${prefix}${n}`)) n += 1;
    return n;
  };

  const herdr = {
    socket,
    faults,
    state,
    snapshot,
    counts: () => ({ ...counts }),
    resetCounts() {
      counts = { connections: 0, snapshots: 0, reads: 0, subscribes: 0, events: 0 };
    },
    async start() {
      if (server) return;
      if (existsSync(socket)) unlinkSync(socket);
      server = net.createServer(accept);
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(socket, resolve);
      });
    },
    // Herdr quits: its socket goes, and every connection with it. With `forget`, as after a
    // real restart, the agents are gone from its panes until something reports them again.
    async stop({ forget = false } = {}) {
      if (!server) return;
      const was = server;
      server = null;
      for (const conn of conns) conn.destroy();
      subs.clear();
      await new Promise((resolve) => was.close(resolve));
      if (existsSync(socket)) unlinkSync(socket);
      if (forget) for (const pane of state.panes) {
        pane.agent = null;
        pane.agent_status = 'unknown';
      }
    },
    running: () => !!server,
    sleep() {
      faults.asleep = true;
    },
    wake() {
      faults.asleep = false;
      for (const resolve of waking.splice(0)) resolve();
    },
    // Tell every subscriber its events were lost and hang up on it, as Herdr does to a reader
    // that fell behind.
    lose() {
      for (const sub of [...subs]) {
        sub.send(JSON.stringify({ id: 'herdr-world:events', error: { code: 'events_lost', message: 'event history overrun' } }), () => sub.conn.end());
        subs.delete(sub);
      }
    },
    space(label, cwd = '/sample') {
      const number = next(state.workspaces, 'workspace_id', 'w');
      const workspace = { workspace_id: `w${number}`, label, number, cwd };
      state.workspaces.push(workspace);
      emit('workspace.created', 'workspace_created', { type: 'workspace_created', workspace: { label, number, workspace_id: workspace.workspace_id } });
      return workspace.workspace_id;
    },
    // A new tab in a space with one pane in it, and an agent in the pane unless `agent` is null.
    session(workspaceId, { status = 'idle', name = null, agent = 'claude', screen = '' } = {}) {
      const workspace = state.workspaces.find((item) => item.workspace_id === workspaceId);
      const inSpace = state.tabs.filter((item) => item.workspace_id === workspaceId);
      const tabNumber = next(inSpace, 'tab_id', `${workspaceId}:t`);
      const tab = { tab_id: `${workspaceId}:t${tabNumber}`, workspace_id: workspaceId, label: String(inSpace.length + 1), number: inSpace.length + 1 };
      state.tabs.push(tab);
      const paneNumber = next(state.panes.filter((item) => item.workspace_id === workspaceId), 'pane_id', `${workspaceId}:p`);
      const pane = { pane_id: `${workspaceId}:p${paneNumber}`, tab_id: tab.tab_id, workspace_id: workspaceId, cwd: workspace.cwd, focused: false, terminal: `term_${workspaceId}_${paneNumber}`, agent, agent_status: agent ? status : 'unknown', seq: 0, name, label: null, title: null };
      if (agent) pane.seq = (state.seq += 1);
      state.panes.push(pane);
      state.screens.set(pane.pane_id, screen);
      emit('tab.created', 'tab_created', { tab: tabOf(tab), type: 'tab_created' });
      emit('pane.created', 'pane_created', { pane: paneOf(pane), type: 'pane_created' });
      if (agent) emit('pane.agent_detected', 'pane_agent_detected', { agent, pane_id: pane.pane_id, type: 'pane_agent_detected', workspace_id: workspaceId });
      return pane.pane_id;
    },
    // An agent's state changes, as when it stops at a question. Herdr numbers every such
    // change on the machine. `screen`, when given, is what its pane shows from then on.
    set(paneId, status, screen) {
      const pane = pick(paneId);
      if (!pane) throw new Error(`no pane ${paneId}`);
      if (!pane.agent) {
        pane.agent = 'claude';
        emit('pane.agent_detected', 'pane_agent_detected', { agent: pane.agent, pane_id: paneId, type: 'pane_agent_detected', workspace_id: pane.workspace_id });
      }
      pane.agent_status = status;
      pane.seq = (state.seq += 1);
      if (screen !== undefined) state.screens.set(paneId, screen);
      emit('pane.agent_status_changed', 'pane.agent_status_changed', { agent: pane.agent, agent_status: status, pane_id: paneId, workspace_id: pane.workspace_id });
      return pane.seq;
    },
    screen(paneId, text) {
      state.screens.set(paneId, text);
    },
    // A pane's label: the one change this stand-in, like Herdr 0.9.5, sends no event for.
    label(paneId, text) {
      pick(paneId).label = text;
    },
    rename(workspaceId, label) {
      state.workspaces.find((item) => item.workspace_id === workspaceId).label = label;
      emit('workspace.renamed', 'workspace_renamed', { label, type: 'workspace_renamed', workspace_id: workspaceId });
    },
    close(paneId) {
      const pane = pick(paneId);
      state.panes = state.panes.filter((item) => item !== pane);
      state.tabs = state.tabs.filter((tab) => state.panes.some((item) => item.tab_id === tab.tab_id));
      state.screens.delete(paneId);
      emit('pane.closed', 'pane_closed', { pane_id: paneId, type: 'pane_closed', workspace_id: pane.workspace_id });
    },
  };
  return herdr;
}
