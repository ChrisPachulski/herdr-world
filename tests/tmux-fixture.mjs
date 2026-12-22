// The test fleet of tests/fixture.mjs, stood up in a real tmux server instead of a file.
//
// The same `state` the stand-in CLI serves from state.json is made real here: each workspace is
// a tmux session, each tab a window, and each agent a pane running tests/tmux-agent.mjs, which
// draws the screen the state gives it, laid out as its agent lays one out, and writes down the
// keys that reach it. The bridge under test is given bridge/herdr-tmux.mjs as its herdr
// command, so everything it learns it learns from those panes' screens.
//
// The tmux server is this fixture's own: a socket of its own name in the fixture's scratch
// home, started with no configuration file. No other tmux server is touched.
//
// The screens are made up. They follow the layout of Claude Code's and Codex's screens (see
// bridge/tmux-state.mjs for where that was taken from) and say nothing of real sessions.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RULE = '─'.repeat(60);
const numbered = (line) => /^\s*\d+\.\s/.test(line);

// One screen, as an agent of `kind` would lay out `text` while in `status`. For 'blocked' the
// text is a question and its answers, as in tests/fixture.mjs: 'Read A?\n1. Yes\n2. No'.
export function frame(status, text, kind = 'claude') {
  // A question tests/fixture.mjs has already laid out as Claude Code does (its asks()) is drawn
  // as it stands: the bridge's reader takes a question only in a tool's own layout.
  if (status === 'blocked' && kind !== 'codex' && /^\u2500{10,}$/m.test(String(text)) && /^ [\u276f ] \d+\. /m.test(String(text))) return String(text);
  const lines = String(text ?? '').split('\n');
  const at = lines.findIndex(numbered);
  const asked = at < 0 ? lines : lines.slice(0, at);
  const answers = at < 0 ? [] : lines.slice(at);
  if (kind === 'codex') {
    const composer = ['', '\u203a Ask Codex to do anything', '', '  gpt-5 default \u00b7 /tmp/project', '  ? for shortcuts'];
    if (status === 'blocked') return ['', ...asked.map((line) => `  ${line}`), '', ...answers.map((line, i) => `${i ? ' ' : '\u203a'} ${line.trim()}`), '', '  Press enter to confirm or esc to cancel'].join('\n');
    if (status === 'working') return [`\u2022 ${lines.join('\n  ')}`, '', '\u2022 Working (3s \u2022 esc to interrupt)', '', ...composer].join('\n');
    if (status === 'unknown') return lines.join('\n');
    return [`\u2022 ${lines.join('\n  ')}`, '', ...composer].join('\n');
  }
  const box = [RULE, '\u276f ', RULE, '  ? for shortcuts'];
  if (status === 'blocked') {
    const list = answers.length ? answers.map((line, i) => ` ${i ? ' ' : '\u276f'} ${line.trim()}`) : asked.splice(1).map((line) => ` ${line}`);
    return [RULE, ...asked.map((line) => ` ${line}`), ...list, '', answers.length ? ' Esc to cancel' : ' Enter to select \u00b7 Esc to cancel'].join('\n');
  }
  if (status === 'working') return [`\u23fa ${lines.join('\n  ')}`, '', '\u273b Working\u2026 (3s \u00b7 esc to interrupt)', '', ...box].join('\n');
  if (status === 'unknown') return lines.join('\n');
  return [`\u23fa ${lines.join('\n  ')}`, '', ...box].join('\n');
}

export const hasTmux = () => spawnSync('tmux', ['-V'], { encoding: 'utf8' }).status === 0;

// A tmux server of the caller's own under `home`, and the fleet in `state` made real in it.
// Gives what tests/fixture.mjs needs: the herdr command and environment for the bridge,
// save() to make the server match `state` again (it returns once every pane shows its new
// screen), inputs() for the keys that reached the panes, and close(). With `slow`, the agents
// draw their screens a line at a time, that many ms apart.
export function tmuxBackend(home, state, { socket = 'hangar', slow = 0 } = {}) {
  // A socket's whole path must fit in about a hundred characters, so the server's socket has
  // a short folder of its own when the scratch home's path is long.
  const sockets = mkdtempSync(join(home.length < 50 ? home : '/tmp', 'hwt-'));
  const env = { ...process.env, TMUX_TMPDIR: sockets, HOME: home };
  delete env.TMUX;
  const tmux = (...args) => {
    const done = spawnSync('tmux', ['-L', socket, '-f', '/dev/null', ...args], { env, encoding: 'utf8' });
    if (done.status !== 0) throw new Error(`tmux ${args[0]}: ${(done.stderr || done.stdout || '').trim()}`);
    return done.stdout;
  };
  const agentFile = fileURLToPath(new URL('tmux-agent.mjs', import.meta.url));
  const log = join(home, 'input');
  const folder = join(home, 'sample');
  mkdirSync(folder, { recursive: true });
  const made = { spaces: new Map(), tabs: new Map(), panes: new Map() };
  const write = (file, text) => {
    writeFileSync(`${file}.part`, text);
    renameSync(`${file}.part`, file);
  };
  const shown = (pane) => tmux('capture-pane', '-p', '-t', pane).replace(/\s+$/, '').split('\n').map((line) => line.replace(/\s+$/, '')).join('\n');
  // The agent is started under the name its kind goes by, as the real one would be, so the
  // stand-in finds it the way it finds a real one: among the pane's processes.
  const command = (agent, file) => ['bash', '-c', `exec -a ${agent.agent === 'codex' ? 'codex' : 'claude'} "$0" "$@"`, process.execPath, agentFile, file, log, agent.pane_id, ...(slow ? [String(slow)] : [])];
  const kindOf = (agent) => (agent.agent === 'codex' ? 'codex' : 'claude');

  function save() {
    const waiting = [];
    const screenOf = (agent) => frame(agent.agent_status, state.screens[agent.pane_id] ?? '', kindOf(agent));
    for (const tab of state.tabs) {
      if (made.tabs.has(tab.tab_id)) continue;
      const agents = state.agents.filter((agent) => agent.tab_id === tab.tab_id);
      const space = state.workspaces.find((item) => item.workspace_id === tab.workspace_id);
      agents.forEach((agent, i) => {
        const file = join(home, `screen-${agent.pane_id.replace(/\W/g, '-')}`);
        write(file, screenOf(agent));
        const session = made.spaces.get(tab.workspace_id);
        const print = ['-P', '-F', '#{session_id} #{window_id} #{pane_id}'];
        const start = i > 0
          ? ['split-window', '-d', '-t', made.tabs.get(tab.tab_id), '-c', folder, ...print]
          : session
            ? ['new-window', '-d', '-t', `${session.id}:`, '-c', folder, ...print]
            : ['new-session', '-d', '-s', space.label, '-x', '100', '-y', '40', '-c', folder, ...print];
        const [sessionId, windowId, paneId] = tmux(...start, ...command(agent, file)).trim().split(' ');
        if (!session) made.spaces.set(tab.workspace_id, { id: sessionId, label: space.label });
        made.tabs.set(tab.tab_id, windowId);
        made.panes.set(agent.pane_id, { id: paneId, file, screen: screenOf(agent), name: undefined });
        waiting.push(agent.pane_id);
      });
    }
    for (const space of state.workspaces) {
      const known = made.spaces.get(space.workspace_id);
      if (known && known.label !== space.label) {
        tmux('rename-session', '-t', known.id, '--', space.label);
        known.label = space.label;
      }
    }
    for (const agent of state.agents) {
      const pane = made.panes.get(agent.pane_id);
      if (!pane) continue;
      if (pane.name !== agent.name) {
        tmux('set-option', '-p', '-t', pane.id, '@herdr_name', agent.name ?? '');
        pane.name = agent.name;
      }
      const screen = screenOf(agent);
      if (screen !== pane.screen) {
        write(pane.file, screen);
        pane.screen = screen;
        waiting.push(agent.pane_id);
      }
    }
    // A test changes the state and goes straight on, as it does with the stand-in's file, so
    // this returns only once each pane really shows what it was given.
    const until = Date.now() + 8000;
    for (const id of waiting) {
      const pane = made.panes.get(id);
      while (shown(pane.id) !== pane.screen.replace(/\s+$/, '').split('\n').map((line) => line.replace(/\s+$/, '')).join('\n')) {
        if (Date.now() > until) throw new Error(`The pane for ${id} never showed its screen`);
        spawnSync('sleep', ['0.03']);
      }
    }
  }

  return {
    socket,
    tmux,
    made,
    bin: fileURLToPath(new URL('../bridge/herdr-tmux.mjs', import.meta.url)),
    env: { HERDR_TMUX_SOCKET: socket, TMUX_TMPDIR: sockets },
    save,
    inputs: () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line)) : []),
    close() {
      // The shells in the panes write to the scratch home as they go, so wait until they have
      // gone before the caller clears it away.
      const shells = spawnSync('tmux', ['-L', socket, 'list-panes', '-a', '-F', '#{pane_pid}'], { env, encoding: 'utf8' }).stdout.split('\n').filter(Boolean).map(Number);
      spawnSync('tmux', ['-L', socket, 'kill-server'], { env });
      const alive = (pid) => {
        try {
          process.kill(pid, 0);
          return true;
        } catch {
          return false;
        }
      };
      for (const until = Date.now() + 3000; shells.some(alive) && Date.now() < until;) spawnSync('sleep', ['0.03']);
      rmSync(sockets, { recursive: true, force: true });
    },
  };
}
