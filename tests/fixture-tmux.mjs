// The fixture's fleet as real panes: a tmux server of its own, in each pane a stand-in for
// Claude Code (tests/tmux-agent.mjs), and bridge/herdr-tmux.mjs as the command the bridge runs.
// HERDR_WORLD_FIXTURE=tmux makes tests/fixture.mjs use it, so the same tests hold over tmux.
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = (file) => fileURLToPath(new URL(file, import.meta.url));
const RULE = '─'.repeat(100);

// Claude Code's own layout for what a test says is on the screen.
export function screenOf(status, text, turn = 1) {
  const said = text.split('\n');
  if (status === 'blocked') {
    const lines = said.map((line) => (/^1\. /.test(line) ? ` \u276f ${line}` : /^\d\. /.test(line) ? `   ${line}` : ` ${line}`));
    return { title: '\u2733 Claude Code', lines: [RULE, ...lines, '', ' esc to cancel'] };
  }
  const box = [RULE, '\u276f ', RULE];
  const words = ['', ...said.map((line, i) => (i ? `  ${line}` : `⏺ ${line}`)), ''];
  if (status === 'working') return { title: '◐ Claude Code', lines: [...words, '\u273b Pondering… (12s · ↓ 20 tokens)', '', ...box, '  esc to interrupt'] };
  return { title: '\u2733 Claude Code', lines: [...words, `\u273b Worked for ${turn}s · done 9:00 AM`, '', ...box, '  ? for shortcuts'] };
}

export function overTmux(t, home, state) {
  const socket = join(home, 'tmux');
  const folder = join(home, 'panes');
  mkdirSync(folder);
  const agent = join(folder, 'claude');
  symlinkSync(here('tmux-agent.mjs'), agent);
  const env = { PATH: process.env.PATH, HOME: home, SHELL: '/bin/sh', TERM: 'xterm-256color' };
  const tmux = (...args) => execFileSync('tmux', ['-u', '-S', socket, '-f', '/dev/null', ...args], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const file = (pane, name) => join(folder, `${pane.replace(':', '_')}.${name}`);
  const until = (what, ready) => {
    for (const end = Date.now() + 10000; !ready(); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10)) if (Date.now() > end) throw Error(`${what} took too long`);
  };
  t.after(() => { try { tmux('kill-server'); } catch { /* it had gone already */ } });

  // The tests name their panes themselves (w1:p1); tmux gives its own names. The command below
  // turns one into the other on the way through and does nothing else.
  const real = new Map();
  const names = join(home, 'names.json');
  const herdr = join(home, 'herdr-tmux.mjs');
  writeFileSync(herdr, `#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const names = JSON.parse(readFileSync(${JSON.stringify(names)}));
const swap = (text, pairs) => pairs.reduce((all, [from, to]) => all.replaceAll('"' + from + '"', '"' + to + '"'), text);
const args = process.argv.slice(2).map((word) => names.find(([, test]) => test === word)?.[0] ?? word);
const run = spawnSync(process.execPath, [${JSON.stringify(here('../bridge/herdr-tmux.mjs'))}, ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
process.stdout.write(swap(run.stdout, names));
process.stderr.write(swap(run.stderr, names));
process.exitCode = run.status ?? 1;
`);
  chmodSync(herdr, 0o700);
  const look = () => JSON.parse(execFileSync(process.execPath, [here('../bridge/herdr-tmux.mjs'), 'api', 'snapshot'], { env: { ...env, HERDR_TMUX_SOCKET: socket }, encoding: 'utf8' })).result.snapshot;

  const save = () => {
    for (const [i, one] of state.agents.entries()) {
      const space = state.workspaces.find((item) => item.workspace_id === one.workspace_id);
      const text = JSON.stringify(screenOf(one.agent_status, state.screens[one.pane_id], one.state_change_seq));
      writeFileSync(file(one.pane_id, 'part'), text);
      renameSync(file(one.pane_id, 'part'), file(one.pane_id, 'screen'));
      if (!real.has(one.pane_id)) {
        const beside = [...real.values()].find((item) => item.space === one.workspace_id);
        const program = ['-P', '-F', '#{session_id} #{window_id} #{pane_id}', '-n', one.name, process.execPath, agent, folder, one.pane_id];
        const [session, window, pane] = tmux(...(beside ? ['new-window', '-d', '-t', `${beside.session}:`] : ['new-session', '-d', '-x', '120', '-y', '40', '-s', space.label]), ...program).split(' ');
        real.set(one.pane_id, { session, window, pane, space: one.workspace_id, tab: one.tab_id, label: space.label, name: one.name });
      }
      const known = real.get(one.pane_id);
      if (known.name !== one.name) tmux('rename-window', '-t', known.window, one.name);
      if (known.label !== space.label && i === state.agents.findIndex((item) => item.workspace_id === one.workspace_id)) tmux('rename-session', '-t', known.session, space.label);
      Object.assign(known, { name: one.name, label: space.label });
      until(`drawing ${one.pane_id}`, () => existsSync(file(one.pane_id, 'drawn')) && readFileSync(file(one.pane_id, 'drawn'), 'utf8') === text
        && tmux('capture-pane', '-p', '-t', known.pane).includes(JSON.parse(text).lines.at(-1).trim()));
    }
    // Then what tmux calls each of them, and the seq each has, as the tests' own agents carry it.
    const snapshot = look();
    const pairs = [];
    for (const one of state.agents) {
      const found = snapshot.panes.find((item) => item.pane_id.endsWith(`:p${real.get(one.pane_id).pane.slice(1)}`));
      pairs.push([found.pane_id, one.pane_id], [found.tab_id, one.tab_id], [found.workspace_id, one.workspace_id]);
      one.state_change_seq = found.state_change_seq;
    }
    writeFileSync(`${names}.part`, JSON.stringify(pairs));
    renameSync(`${names}.part`, names);
  };

  // What reached the agents' own terminals, told back as the keys and prompts it amounts to.
  const KEYS = { '\r': 'enter', '\x1b': 'esc', '\t': 'tab', ' ': 'space', '\x7f': 'backspace', '\x1b[A': 'up', '\x1b[B': 'down', '\x1b[C': 'right', '\x1b[D': 'left' };
  const inputs = () => {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);   // for a byte still on its way, or one that should not have been
    return state.agents.flatMap(({ pane_id: pane }) => {
      const typed = existsSync(file(pane, 'amounts')) ? readFileSync(file(pane, 'amounts'), 'utf8') : '';
      return [...typed.matchAll(/\x1b\[200~([\s\S]*?)\x1b\[201~\r|\x1b\[[A-D]|[\s\S]/g)].map(([all, text]) => (text === undefined ? { cmd: 'send-keys', pane, args: [KEYS[all] ?? all] } : { cmd: 'prompt', pane, args: [text] }));
    });
  };
  save();
  return { bin: herdr, env: { HERDR_TMUX_SOCKET: socket }, save, inputs };
}
