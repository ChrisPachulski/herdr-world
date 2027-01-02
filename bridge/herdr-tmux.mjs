#!/usr/bin/env node
// Plain tmux in Herdr's place: a stand-in for the herdr command that answers, over a tmux
// server, the calls the bridge makes. The bridge and the page are told nothing of it:
//
//   HERDR_BIN=$PWD/bridge/herdr-tmux.mjs node bridge/server.mjs
//
// A tmux session is a workspace, its windows are tabs, and a window's panes are panes. An agent
// is a pane with a known coding agent in the foreground of its terminal, told from the process
// list; a pane that is only a shell is a pane with no agent. What an agent is doing is read
// from its screen (bridge/tmux-state.mjs), and is unknown whenever the screen does not say.
//
// What it remembers it keeps in the tmux server itself, as options of its own on the panes
// (@herdr_world_state, @herdr_world_label) and sessions (@herdr_world_name), so it needs no
// files, every bridge that looks sees the same, and it all goes when the pane does.
//
// Ids are tmux's own numbers with the time the server started: w3xab12cd:p7 is pane %7 in
// session $3. tmux counts from nothing again after a restart, and a reply written to a pane
// from before one must not find another pane under the same id.
//
// Another machine is reached by plain ssh and needs tmux and nothing else. The machines are a
// list in ~/.config/herdr-world/tmux-machines.json: [{ "label": "studio", "target": "me@studio" }],
// with "enabled": false for one to leave alone and "socket" for a tmux server not its default.
//
// Environment: HERDR_TMUX_SOCKET (the tmux server: a name as for tmux -L, or a path as for
// tmux -S; tmux's own default without it), HERDR_TMUX_MACHINES (another list of machines),
// HERDR_TMUX_IDS=plain (ids without the server's start time, for tests).
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { advance, pack, readScreen, statusOf, steady, unpack } from './tmux-state.mjs';

const machinesFile = process.env.HERDR_TMUX_MACHINES || path.join(os.homedir(), '.config', 'herdr-world', 'tmux-machines.json');
const LIMIT = 18000;                                // ms one look or one act may take: under what the bridge gives a snapshot
const TYPED = 1000;                                 // bytes of one line a terminal takes at once on macOS

// A failure as Herdr gives one: a code, and words for the owner.
class Refusal extends Error {
  constructor(code, message, exit = 1) {
    super(message);
    Object.assign(this, { code, exit });
  }
}

// One word of a shell command. A tmux command line also ends at a word's closing semicolon,
// which would take it off a reply that ends in one.
const quote = (word) => `'${String(word).replaceAll("'", "'\\''")}'`;
const word = (text) => quote(String(text).replace(/;$/, '\\;'));
// A name tmux is given is read as a format, in which #(...) runs a command.
const plain = (name) => String(name).replaceAll('#', '##');

// Runs a script in sh, here or over ssh, and gives what it printed: not what a login on the other
// machine printed before it.
function shell(machine, script) {
  const begun = `@${randomBytes(9).toString('hex')}@`;
  return new Promise((resolve, reject) => {
    const [bin, args] = machine ? ['ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', machine.target, 'sh', '-s']] : ['sh', ['-s']];
    const child = spawn(bin, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    const stop = () => child.kill();
    const late = setTimeout(stop, LIMIT);
    process.once('SIGTERM', () => { stop(); process.exit(1); });
    let out = '';
    let said = '';
    child.stdout.setEncoding('utf8').on('data', (chunk) => { out += chunk; });
    child.stderr.setEncoding('utf8').on('data', (chunk) => { said += chunk; });
    child.stdin.on('error', () => {});
    child.on('error', (error) => reject(new Refusal('not_started', `${bin} could not be started: ${error.message}`)));
    child.on('close', (code, signal) => {
      clearTimeout(late);
      if (code === 0 && out.includes(begun)) resolve(out.slice(out.indexOf(begun) + begun.length + 1));
      else reject(new Refusal('no_answer', said.trim().split('\n').pop() || (signal ? 'no answer in time' : `${bin} ended with ${code}`)));
    });
    child.stdin.end(`echo '${begun}'\n${script}`);
  });
}

// tmux as every script here calls it. A shell opened by ssh often has a short PATH and no
// UTF-8 locale, without which tmux prints an underscore for every other letter.
function opening(machine) {
  const socket = machine ? machine.socket : process.env.HERDR_TMUX_SOCKET;
  const which = socket ? `${socket.includes('/') ? '-S' : '-L'} ${quote(socket)}` : '';
  return `PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
T() { tmux -u ${which} "$@" </dev/null; }
`;
}

const FIELDS = {
  session: 'session_id', sessionName: 'session_name', attached: 'session_attached', name: '@herdr_world_name', nameAs: '@herdr_world_name_as',
  window: 'window_id', index: 'window_index', windowName: 'window_name', auto: 'automatic-rename', windowActive: 'window_active',
  pane: 'pane_id', paneActive: 'pane_active', tty: 'pane_tty', cwd: 'pane_current_path', title: 'pane_title',
  dead: 'pane_dead', off: 'pane_input_off', together: 'pane_synchronized', alternate: 'alternate_on',
  state: '@herdr_world_state', label: '@herdr_world_label', started: 'start_time', host: 'host', version: 'version',
};

// The agents known by the name of their command. Which of them can be read is for
// bridge/tmux-state.mjs; one that cannot is there, and its state is unknown.
const KINDS = { claude: 'claude', codex: 'codex', gemini: 'gemini', opencode: 'opencode', aider: 'aider', goose: 'goose', amp: 'amp', copilot: 'copilot', 'cursor-agent': 'cursor', agy: 'antigravity', grok: 'grok', gork: 'grok', qwen: 'qwen' };

// The agent a process is, from its command line, or null: the command itself, or the script an
// interpreter was given. A name further along, as in "vim claude.md", is only a word.
export function agentOf(command) {
  const words = command.trim().split(/\s+/);
  const base = (file) => path.basename(file ?? '').replace(/\.(?:exe|[cm]?js|py)$/, '');
  if (/\/claude\/versions\/[\d.]+$/.test(words[0])) return 'claude';
  if (Object.hasOwn(KINDS, base(words[0]))) return KINDS[base(words[0])];
  if (!/^(?:node|bun|deno|python[\d.]*)$/i.test(base(words[0]))) return null;
  const script = words.slice(1).find((item) => !item.startsWith('-')) ?? '';
  if (/@anthropic-ai\/claude-code\//.test(script)) return 'claude';
  if (/@openai\/codex\//.test(script)) return 'codex';
  return Object.hasOwn(KINDS, base(script)) ? KINDS[base(script)] : null;
}

// Everything there is on a tmux server in one reading: its panes, the processes in front on
// their terminals (asked for by terminal: a machine may run thousands of others), and the
// screens of those that look like agents. only: the number of the one pane whose screen is
// wanted. Lines are marked with a word made up for this call, so nothing on a screen can pass
// for one of the marks.
async function gather(machine, only = null) {
  const mark = `@${randomBytes(9).toString('hex')}@`;
  const format = Object.values(FIELDS).map((field) => `#{${field}}`).join(mark);
  const wanted = only === null ? '' : ` | grep -x '%${only}'`;
  const out = await shell(machine, `${opening(machine)}
command -v tmux >/dev/null 2>&1 || { echo '${mark}missing'; exit 0; }
if panes=$(T list-panes -a -F ${quote(format)} 2>&1); then echo '${mark}panes'; printf '%s\n' "$panes"
else echo '${mark}failed'; printf '%s\n' "$panes"; exit 0; fi
ttys=$(T list-panes -a -F '#{?pane_dead,,#{s|^/dev/||:pane_tty}}' | sort -u | grep .)
P() { ps -ww -o tty= -o stat= -o command= -t "$1" 2>/dev/null; }
# ps on a Mac gives nothing at all when one terminal of the list has just gone.
procs=$({ P "$(printf '%s' "$ttys" | tr '\n' ',')" || for tty in $ttys; do P "$tty"; done; } | awk '$2 ~ /[+]/ { print substr($0, 1, 600) }')
echo '${mark}home'; printf '%s\n' "$HOME"
echo '${mark}procs'; printf '%s\n' "$procs"
echo '${mark}from'; date +%s
{ T list-panes -a -F '#{pane_tty} #{pane_id}'; echo; printf '%s\n' "$procs"; } | awk 'NF == 0 { rest = 1; next } !rest { pane[substr($1, 6)] = $2; next } tolower($0) ~ /${Object.keys(KINDS).join('|')}/ && ($1 in pane) { print pane[$1]; delete pane[$1] }'${wanted} | while read -r id; do
  echo "${mark}screen $id"; T capture-pane -p -t "$id" 2>/dev/null
done
echo '${mark}to'; date +%s
`);
  const parts = {};
  const screens = new Map();
  for (const part of `\n${out}`.split(`\n${mark}`).slice(1)) {
    const cut = part.indexOf('\n');
    const head = cut < 0 ? part : part.slice(0, cut);
    const body = cut < 0 ? '' : part.slice(cut + 1);
    if (head.startsWith('screen ')) screens.set(head.slice(7).trim(), body);
    else parts[head.trim()] = body.trimEnd();
  }
  if ('missing' in parts) throw new Refusal('tmux_not_found', 'tmux was not found on this machine');
  // No server is no sessions, which is an answer: New space on the page starts one.
  if ('failed' in parts) {
    if (/no server running|No such file or directory|Connection refused|no sessions/i.test(parts.failed)) return { rows: [], procs: new Map(), screens, home: '', at: undefined };
    throw new Refusal('tmux_failed', parts.failed.split('\n').pop() || 'tmux gave no answer');
  }
  if (!('to' in parts)) throw new Refusal('no_answer', 'tmux did not finish its answer');
  const names = Object.keys(FIELDS);
  const rows = parts.panes.split('\n').map((line) => line.split(mark)).filter((cells) => cells.length === names.length).map((cells) => Object.fromEntries(cells.map((cell, i) => [names[i], cell])));
  // tmux 3.4, and no other, puts a backslash before a $ that begins a name in what it is given to keep
  // (an option, a window's name), and gives a window's name back with that backslash doubled. Taken
  // out again here, so a label reads as it was given.
  for (const row of rows) {
    if (!/^3\.4/.test(row.version)) continue;
    for (const key of ['name', 'label']) row[key] = row[key].replace(/\\(?=\$[A-Za-z_{])/g, '');
    row.windowName = row.windowName.replace(/\\+(?=\$[A-Za-z_{])/g, '');
  }
  const procs = new Map();
  for (const line of parts.procs.split('\n')) {
    const hit = line.match(/^\s*(\S+)\s+\S+\s+(.*)$/);
    const kind = hit && agentOf(hit[2]);
    if (kind && !procs.has(hit[1])) procs.set(hit[1], kind);
  }
  // Every terminal has a program in front. None at all is ps failing, not every agent gone.
  if (!parts.procs && rows.some((row) => row.dead !== '1')) throw new Refusal('no_answer', 'the list of running programs could not be read');
  return { rows, procs, screens, home: parts.home, at: [Number(parts.from), Number(parts.to)] };
}

const number = (id) => Number(id.slice(1));

// The agent's own title for its work, without the mark in front that turns while it works. A
// terminal nobody has given a title to has the machine's name, or the shell's.
function titleOf(row) {
  const bare = row.title.replace(/^\[ . \] Action Required \| /, '').replace(/^[^\p{L}\p{N}\s/~"'([{<#]+\s+/u, '').trim();
  return !bare || bare === row.host || bare === row.host.split('.')[0] || /^\S+@\S+:/.test(bare) ? '' : bare;
}

// The picture in Herdr's shapes, with each agent's state as its screen shows it now set beside
// what is remembered of it. Gives also what has to be remembered anew.
function picture({ rows, procs, screens, home, at }, now) {
  const stamp = process.env.HERDR_TMUX_IDS === 'plain' || !rows.length ? '' : `x${Number(rows[0].started).toString(36)}`;
  const space = (row) => `w${number(row.session)}${stamp}`;
  // A window can be shown by several sessions, as when a second terminal joins one with
  // "tmux new -t": it belongs to the oldest of them, once, and has the focus if it has it in any.
  const owner = new Map();
  const watched = new Set();
  for (const row of rows) {
    if (!owner.has(row.window) || number(row.session) < number(owner.get(row.window))) owner.set(row.window, row.session);
    if (row.paneActive === '1' && row.windowActive === '1' && Number(row.attached) > 0) watched.add(row.pane);
  }
  const own = rows.filter((row) => owner.get(row.window) === row.session)
    .sort((a, b) => number(a.session) - number(b.session) || Number(a.index) - Number(b.index));
  const workspaces = new Map();
  const tabs = new Map();
  const panes = [];
  const remember = [];
  for (const row of own) {
    const workspace_id = space(row);
    if (!workspaces.has(row.session)) {
      const folder = row.cwd === home ? '~' : path.basename(row.cwd) || row.cwd;
      const named = row.name && row.nameAs === row.sessionName ? row.name : /^\d+$/.test(row.sessionName) ? folder || row.sessionName : row.sessionName;
      workspaces.set(row.session, { workspace_id, label: named, number: workspaces.size + 1, focused: false, tab_count: 0, pane_count: 0, active_tab_id: null });
    }
    const workspace = workspaces.get(row.session);
    const tab_id = `${workspace_id}:t${number(row.window)}`;
    if (!tabs.has(row.window)) {
      workspace.tab_count += 1;
      // A window nobody has named goes by its place, as a Herdr tab does.
      const unnamed = row.auto === '1' || !row.windowName;
      tabs.set(row.window, { workspace_id, tab_id, number: workspace.tab_count, label: unnamed ? String(workspace.tab_count) : row.windowName, focused: false, pane_count: 0 });
    }
    const tab = tabs.get(row.window);
    tab.pane_count += 1;
    workspace.pane_count += 1;
    if (row.windowActive === '1') workspace.active_tab_id = tab_id;
    const focused = watched.has(row.pane);
    if (focused) workspace.focused = tab.focused = true;
    const pane = { workspace_id, tab_id, pane_id: `${workspace_id}:p${number(row.pane)}`, cwd: row.cwd, focused, terminal_title: row.title, terminal_title_stripped: titleOf(row), ...(row.label && { label: row.label }) };
    let memory = null;
    const kind = row.dead === '1' ? null : procs.get(row.tty.replace(/^\/dev\//, ''));
    if (kind) {
      const before = unpack(row.state);
      const screen = screens.get(row.pane);
      // A pane whose screen was not asked for, or could not be had, is as it was last seen.
      memory = screen === undefined && before ? before : advance(before, readScreen({ kind, screen, title: row.title }), now, focused, at);
      if (pack(memory) !== row.state) remember.push({ row, word: pack(memory) });
      Object.assign(pane, { agent: kind, agent_status: statusOf(memory), state_change_seq: memory.seq });
    } else if (row.state) {
      // The agent has gone. The next one in this pane has not finished what this one was at.
      remember.push({ row, word: '' });
    }
    panes.push({ pane, row, kind, memory, screen: screens.get(row.pane) });
  }
  return { panes, remember, snapshot: { workspaces: [...workspaces.values()], tabs: [...tabs.values()], panes: panes.map((item) => item.pane), agents: panes.filter((item) => item.kind).map((item) => item.pane) } };
}

// Looks, and keeps what is new. Two looks can cross: each writes only over the memory it read,
// in one step inside tmux, and one that finds it changed looks again, so a pane has one story.
async function look(machine, only = null) {
  for (let turn = 0; ; turn += 1) {
    const seen = picture(await gather(machine, only), Date.now());
    const mine = only === null ? seen.remember : seen.remember.filter(({ row }) => number(row.pane) === only);
    // A screen caught half drawn says nothing. One that could be read a moment ago is read once more.
    const torn = turn === 0 && mine.some(({ row, word: next }) => unpack(next)?.state === 'unknown' && ['working', 'blocked', 'idle'].includes(unpack(row.state)?.state));
    if (torn) continue;
    if (!mine.length) return seen;
    const script = mine.map(({ row, word: next }) => `T if-shell -F -t ${quote(row.pane)} ${quote(`#{==:#{@herdr_world_state},${row.state}}`)} ${quote(next ? `set-option -p -t ${row.pane} @herdr_world_state ${next}` : `set-option -pu -t ${row.pane} @herdr_world_state`)} \\; display-message -p -t ${quote(row.pane)} '#{pane_id} #{@herdr_world_state}' 2>/dev/null`).join('\n');
    const kept = new Map((await shell(machine, `${opening(machine)}${script}\ntrue\n`)).split('\n').map((line) => line.split(' ')));
    const crossed = mine.some(({ row, word: next }) => kept.has(row.pane) && kept.get(row.pane) !== next);
    if (!crossed || turn >= 4) return seen;
  }
}

async function onePane(machine, id, { agent = false } = {}) {
  const hit = String(id ?? '').match(/^w\d+(?:x[0-9a-z]+)?:p(\d+)$/);
  const found = hit && (await look(machine, Number(hit[1]))).panes.find((item) => item.pane.pane_id === id);
  if (!found || (agent && !found.kind)) throw new Refusal(agent ? 'agent_not_found' : 'pane_not_found', agent ? `agent target ${id} not found` : `pane ${id} not found`);
  return found;
}

async function snapshotOf(machine) {
  return (await look(machine)).snapshot;
}

// tmux ids for a workspace or a tab as they are now, or a refusal when it has gone.
async function oneOf(machine, what, id) {
  const { panes } = await look(machine, -1);
  const found = panes.find(({ pane }) => pane[`${what}_id`] === id);
  if (!found) throw new Refusal(`${what}_not_found`, `${what} ${id} not found`);
  return found.row;
}

async function act(machine, ...lines) {
  return shell(machine, `${opening(machine)}set -e\n${lines.join('\n')}\n`);
}

// What a terminal holds, bottom lines last. The rows under the last one written on are no part
// of it: an agent at the top of a tall pane would else be read as nothing.
async function read(machine, id, options, agent) {
  const { row, kind } = await onePane(machine, id, { agent });
  const source = options.source ?? 'recent';
  if (!['visible', 'recent', 'recent-unwrapped', 'detection'].includes(source)) throw new Refusal('invalid_source', `unknown source ${source}`, 2);
  const most = Math.max(1, Number.parseInt(options.lines ?? '', 10) || (source === 'visible' ? Infinity : 200));
  const ansi = options.ansi || options.format === 'ansi';
  // A program on the alternate screen has no history of its own: what is over it is the shell's.
  const back = source.startsWith('recent') && row.alternate !== '1';
  const out = await act(machine, `T capture-pane -p ${ansi ? '-e' : ''} ${source === 'recent-unwrapped' ? '-J' : ''} ${back ? `-S -${Math.min(most, 10000)}` : ''} -t ${quote(row.pane)}`);
  // Links and the switches of character set are no part of the text or its style.
  const lines = out.replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|[\x0e\x0f]/g, '').split('\n').map((line) => line.replace(/ +$/, ''));
  if (!ansi && kind === 'claude') lines.splice(0, Infinity, ...steady(lines));
  while (lines.length && !lines.at(-1).replace(/\x1b\[[\d;:]*m/g, '').trim()) lines.pop();
  if (lines.length <= most) return lines.join('\n');
  // tmux writes a style once and lets it run on, so a cut keeps the style it cut into.
  const style = lines.slice(0, -most).join('').match(/\x1b\[[\d;:]*m/g)?.join('') ?? '';
  const from = Math.max(style.lastIndexOf('\x1b[0m'), style.lastIndexOf('\x1b[m'), 0);
  return style.slice(from) + lines.slice(-most).join('\n');
}

const KEYS = { enter: 'Enter', return: 'Enter', esc: 'Escape', escape: 'Escape', tab: 'Tab', space: 'Space', up: 'Up', down: 'Down', left: 'Left', right: 'Right', backspace: 'BSpace', delete: 'DC', home: 'Home', end: 'End', pageup: 'PPage', pagedown: 'NPage' };
function keyOf(name) {
  const known = KEYS[name.toLowerCase()];
  if (known) return known;
  const held = name.match(/^(ctrl|alt|shift)\+(.+)$/i);
  if (held && (KEYS[held[2].toLowerCase()] || /^[a-z0-9]$/i.test(held[2]))) return `${{ ctrl: 'C', alt: 'M', shift: 'S' }[held[1].toLowerCase()]}-${KEYS[held[2].toLowerCase()] ?? held[2].toLowerCase()}`;
  if (/^[\x21-\x7e]$/.test(name)) return name;
  throw new Refusal('invalid_key', `unknown key ${name}`, 2);
}

// Before anything is typed: keys go to this pane and no other, and to its program, not to a
// tmux mode somebody left it in.
function ready(row) {
  if (row.dead === '1') throw new Refusal('pane_dead', 'The program in that pane has ended.');
  if (row.off === '1') throw new Refusal('pane_input_off', 'That pane takes no input: tmux has it switched off (select-pane -e turns it on).');
  if (row.together === '1') throw new Refusal('pane_synchronized', 'Typing in that window goes to all its panes at once (synchronize-panes), so nothing was sent.');
  return `T if-shell -F -t ${quote(row.pane)} '#{pane_in_mode}' ${quote(`copy-mode -q -t ${row.pane}`)}`;
}

async function sendKeys(machine, id, names) {
  if (!names.length) throw new Refusal('invalid_key', 'no key was given', 2);
  const keys = names.map(keyOf);
  const { row, pane, memory, screen } = await onePane(machine, id, { agent: true });
  // Whoever sends a key has looked first, and that look is what the pane remembers. If the
  // agent has moved on since, the key was meant for something else.
  const before = unpack(row.state);
  const changed = () => new Refusal('agent_changed', 'The agent moved on as the key was sent, so nothing was sent.');
  if (before && before.seq !== memory.seq) throw changed();
  const lines = [ready(row)];
  if (pane.agent_status === 'blocked') {
    // And once more in the same breath as the key: the question's own rows, from the last rule
    // across the screen, are still those just read. What is over it may blink.
    const all = screen.split('\n');
    const from = Math.max(0, all.findLastIndex((line) => /^\s?[─━]{8,}/.test(line)));
    lines.push(`[ "$(T capture-pane -p -t ${quote(row.pane)} | tail -n ${all.length - from})" = ${quote(all.slice(from).join('\n').replace(/\n+$/, ''))} ] || { echo changed; exit 0; }`);
  }
  // A key that can answer ends this question as far as anyone can tell: what is asked after it
  // is a new one, even in the same words. Keys that move about inside a question do not.
  if (pane.agent_status === 'blocked' && names.some((name) => !/^(?:up|down|left|right|tab|space|backspace)$/i.test(name))) {
    lines.push(`T set-option -p -t ${quote(row.pane)} @herdr_world_state ${quote(pack({ ...memory, ask: 'answered' }))}`);
  }
  if ((await act(machine, ...lines, `T send-keys -t ${quote(row.pane)} ${keys.map(word).join(' ')}`)).trim() === 'changed') throw changed();
}

// Text goes in as one paste, marked as one where the program asks for that, and then Enter.
async function prompt(machine, id, text) {
  if (!text?.trim()) throw new Refusal('empty_prompt', 'There is nothing to send.', 2);
  if (/[\x00-\x08\x0b-\x1f\x7f]/.test(text)) throw new Refusal('invalid_text', 'The text holds control characters.', 2);
  const { row, pane, kind } = await onePane(machine, id, { agent: true });
  if (pane.agent_status === 'blocked') throw new Refusal('agent_blocked', 'agent is blocked and cannot accept a prompt');
  // Enter would choose for the owner in a dialog that could not be recognised.
  if (pane.agent_status === 'unknown' && (kind === 'claude' || kind === 'codex')) throw new Refusal('agent_not_ready', 'Its input box could not be found on its screen, so nothing was typed. Look at it in tmux.');
  const buffer = `herdr-world-${randomBytes(6).toString('hex')}`;
  await act(machine, ready(row), `T set-buffer -b ${buffer} -- ${word(text)}`, `T paste-buffer -d -p -r -b ${buffer} -t ${quote(row.pane)} \\; send-keys -t ${quote(row.pane)} Enter`);
}

async function runIn(machine, id, command) {
  if (!command.trim() || /[\x00-\x1f\x7f]/.test(command)) throw new Refusal('invalid_command', 'A command is one line of text.', 2);
  if (Buffer.byteLength(command) > TYPED) throw new Refusal('command_too_long', 'That command is longer than a terminal takes in one line.');
  const { row } = await onePane(machine, id);
  await act(machine, ready(row), `T send-keys -l -t ${quote(row.pane)} -- ${word(command)} \\; send-keys -t ${quote(row.pane)} Enter`);
}

// tmux allows no two sessions of one name and no : or . in one. The name the owner gave is kept
// beside it and shown for as long as the session goes by the name made from it.
function nameSession(label, taken) {
  // No $ and no backslash in a session's own name: tmux before 3.5 keeps such a name differently from
  // how it was given, and a second space of one name then meets the first. The label has them still.
  const clean = label.replace(/[:.$\\]/g, '_').replace(/^[=@%-]+/, '_').trim() || '_';
  let name = clean;
  for (let i = 2; taken.has(name); i += 1) name = `${clean}-${i}`;
  return { name, keep: (id) => [`T set-option -t ${id} @herdr_world_name ${word(label)}`, `T set-option -F -t ${id} @herdr_world_name_as '#{session_name}'`] };
}

const MADE = "'#{session_id} #{window_id} #{pane_id}'";
async function made(machine, out) {
  const [, window, pane] = out.trim().split('\n').pop().split(' ');
  const { snapshot, panes } = await look(machine, -1);
  const found = panes.find((item) => item.row.pane === pane && item.row.window === window);
  if (!found) throw new Refusal('not_created', 'tmux made it and it was gone at once.');
  return {
    workspace: snapshot.workspaces.find((item) => item.workspace_id === found.pane.workspace_id),
    tab: snapshot.tabs.find((item) => item.tab_id === found.pane.tab_id),
    root_pane: found.pane,
  };
}

const folder = (cwd) => (cwd ? `-c ${word(plain(cwd))}` : '-c "$HOME"');
const COMMANDS = {
  'machine list': async () => machines().map(({ label, target, enabled }) => ({ id: label, label, target, session: 'default', enabled, selected: false })),
  'api snapshot': async (machine) => ({ snapshot: await snapshotOf(machine) }),
  'agent list': async (machine) => ({ agents: (await snapshotOf(machine)).agents }),
  'agent read': (machine, [id], options) => read(machine, id, options, true),
  'agent send-keys': async (machine, [id, ...keys]) => { await sendKeys(machine, id, keys); return {}; },
  'agent prompt': async (machine, [id, text]) => { await prompt(machine, id, text); return {}; },
  'pane get': async (machine, [id]) => ({ pane: (await onePane(machine, id)).pane }),
  'pane read': (machine, [id], options) => read(machine, id, options, false),
  'pane run': async (machine, [id, ...command]) => { await runIn(machine, id, command.join(' ')); return {}; },
  'pane rename': async (machine, [id, ...label], options) => {
    const { row } = await onePane(machine, id);
    const name = label.join(' ').trim();
    await act(machine, options.clear || !name ? `T set-option -pu -t ${quote(row.pane)} @herdr_world_label` : `T set-option -p -t ${quote(row.pane)} @herdr_world_label ${word(name)}`);
    return {};
  },
  'pane close': async (machine, [id]) => { await act(machine, `T kill-pane -t ${quote((await onePane(machine, id)).row.pane)}`); return {}; },
  'tab create': async (machine, args, options) => {
    const row = await oneOf(machine, 'workspace', options.workspace);
    // The colon asks for the next free place in that session.
    return made(machine, await act(machine, `T new-window -d -P -F ${MADE} -t ${quote(`${row.session}:`)} ${options.label ? `-n ${word(plain(options.label))}` : ''} ${folder(options.cwd)}`));
  },
  'tab close': async (machine, [id]) => { await act(machine, `T kill-window -t ${quote((await oneOf(machine, 'tab', id)).window)}`); return {}; },
  'tab rename': async (machine, [id, ...label]) => {
    const { window } = await oneOf(machine, 'tab', id);
    const name = label.join(' ').trim();
    await act(machine, name ? `T rename-window -t ${quote(window)} -- ${word(plain(name))}` : `T set-option -w -t ${quote(window)} automatic-rename on`);
    return {};
  },
  'workspace create': async (machine, args, options) => {
    const { panes } = await look(machine, -1);
    const name = options.label?.trim() ? nameSession(options.label.trim(), new Set(panes.map((item) => item.row.sessionName))) : null;
    // Wide enough that an agent draws itself whole with no terminal attached yet.
    return made(machine, await act(machine, `made=$(T new-session -d -P -F ${MADE} -x 160 -y 50 ${name ? `-s ${word(plain(name.name))}` : ''} ${folder(options.cwd)})`, 'id=${made%% *}', ...(name ? name.keep('"$id"') : []), 'printf "%s\\n" "$made"'));
  },
  'workspace close': async (machine, [id]) => { await act(machine, `T kill-session -t ${quote((await oneOf(machine, 'workspace', id)).session)}`); return {}; },
  'workspace rename': async (machine, [id, ...label]) => {
    const { session } = await oneOf(machine, 'workspace', id);
    const { panes } = await look(machine, -1);
    const said = label.join(' ').trim();
    if (!said) throw new Refusal('invalid_label', 'A workspace needs a name.', 2);
    const name = nameSession(said, new Set(panes.filter((item) => item.row.session !== session).map((item) => item.row.sessionName)));
    await act(machine, `T rename-session -t ${quote(session)} -- ${word(plain(name.name))}`, ...name.keep(quote(session)));
    return {};
  },
};

// The saved machines, those of the file that can be used: a label, and an ssh target that is
// one word and no option.
function machines() {
  let text;
  try {
    text = readFileSync(machinesFile, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw new Refusal('machines_unreadable', `${machinesFile} could not be read: ${error.message}`);
  }
  let list;
  try {
    list = JSON.parse(text);
  } catch (error) {
    throw new Refusal('machines_unreadable', `${machinesFile} is not JSON: ${error.message}`);
  }
  if (!Array.isArray(list)) throw new Refusal('machines_unreadable', `${machinesFile} holds no list of machines`);
  return list.filter((item) => typeof item?.label === 'string' && item.label && typeof item.target === 'string' && /^[^\s-]\S*$/.test(item.target))
    .map((item) => ({ label: item.label, target: item.target, enabled: item.enabled !== false, socket: typeof item.socket === 'string' ? item.socket : '' }));
}

const SWITCHES = new Set(['ansi', 'raw', 'clear', 'focus', 'no-focus', 'json', 'wait', 'group', 'current']);
const VALUES = new Set(['source', 'lines', 'format', 'workspace', 'cwd', 'label', 'env', 'until', 'timeout', 'machine']);
// Options may stand anywhere, as Herdr takes them; after -- all is text.
function parse(argv) {
  const words = [];
  const options = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--') { words.push(...argv.slice(i + 1)); break; }
    const [, name, given] = argv[i].match(/^--([a-z][a-z-]*)(?:=([\s\S]*))?$/) ?? [];
    if (!name) words.push(argv[i]);
    else if (SWITCHES.has(name)) options[name] = true;
    else if (VALUES.has(name) && (given !== undefined || i + 1 < argv.length)) options[name] = given ?? argv[(i += 1)];
    else throw new Refusal('usage', `unexpected argument --${name}`, 2);
  }
  return { words, options };
}

async function main(argv) {
  if (argv.length === 1 && ['--version', '-V'].includes(argv[0])) return 'herdr-tmux (tmux in the place of Herdr)';
  const { words: [group, name, ...args], options } = parse(argv);
  const command = Object.hasOwn(COMMANDS, `${group} ${name}`) ? COMMANDS[`${group} ${name}`] : null;
  if (!command) throw new Refusal('usage', `${[group, name].filter(Boolean).join(' ') || 'nothing'} is not something tmux can stand in for here`, 2);
  const machine = options.machine === undefined ? null : machines().find((item) => item.label === options.machine && item.enabled);
  if (machine === undefined) throw new Refusal('machine_not_found', `no enabled machine is called ${options.machine}`);
  const result = await command(machine, args, options);
  if (typeof result === 'string') return result;
  return JSON.stringify(Array.isArray(result) ? result : { id: `cli:${group}:${name}`, result });
}

if (process.argv[1] && import.meta.filename === (await import('node:fs')).realpathSync(process.argv[1])) {
  try {
    process.stdout.write(`${await main(process.argv.slice(2))}\n`);
  } catch (error) {
    process.stderr.write(`${JSON.stringify({ error: { code: error.code ?? 'failed', message: error.message } })}\n`);
    process.exitCode = error.exit ?? 1;
  }
}
