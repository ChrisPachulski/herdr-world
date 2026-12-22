#!/usr/bin/env node
// herdr-tmux: the hangar over plain tmux.
//
//   HERDR_BIN=bridge/herdr-tmux.mjs node bridge/server.mjs
//
// The bridge asks one command, `herdr`, everything it knows and has it do everything it does
// (bridge/server.mjs, run()). This is a stand-in for that command on a machine that has tmux
// and no Herdr. It answers each call the bridge makes, in the shape Herdr answers it, from a
// tmux server: a tmux session is a space (Herdr's workspace), a window is a session's tab, and
// a pane is a pane. The bridge and the page do not know the difference.
//
// tmux does not say what an agent is doing, so that is read from the pane's screen
// (tmux-state.mjs) and is 'unknown' whenever it cannot be told. Nor does tmux number its
// changes, so the number the bridge's answer checks rest on is made here: see `seq` below.
//
// Calls answered, each with an optional `--machine <label>` in front:
//   machine list --json
//   api snapshot
//   agent read <pane> --source visible|recent|recent-unwrapped --lines N [--format ansi]
//   agent prompt <pane> <text>          agent send-keys <pane> <key>...
//   pane get <pane>                      pane read <pane> --source visible --lines N
//   pane run <pane> <line>               pane close <pane>
//   pane rename <pane> <name>|--clear
//   tab create --workspace <id> [--cwd <folder>] --no-focus
//   tab close <tab>                      tab rename <tab> <name>
//   workspace create --label <name> --no-focus
//   workspace close <id>                 workspace rename <id> <name>
//
// Environment: HERDR_TMUX_SOCKET (a tmux socket name, as tmux -L takes it) or
// HERDR_TMUX_SOCKET_PATH (as -S), HERDR_TMUX_TMUX (the tmux command, default "tmux"),
// HERDR_TMUX_KEEP (the folder its own notes are kept in; default tmux/ in the bridge's keep folder),
// HERDR_TMUX_SSH (the ssh command, default "ssh"). It has no dependencies.
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { stateOf, settle, differs, shotOf } from './tmux-state.mjs';

// The Herdr release whose command and answers this file stands in for.
const SPEAKS = '0.9.5';

const SEP = '\x1f';                                 // between the fields tmux is asked for; tmux prints it as \037
const SETTLE = 150;                                 // ms between the two reads of a screen that seems to have changed
const LOCK_WAIT = 8000;                             // ms to wait for another call to finish with the notes
const LOCK_STALE = 15000;                           // ms after which a lock left by a call that died is taken over
const PASTE_GAP = 120;                              // ms between a pasted reply and the Enter that sends it
const KEYS = { enter: 'Enter', esc: 'Escape', tab: 'Tab', space: 'Space', up: 'Up', down: 'Down', left: 'Left', right: 'Right', backspace: 'BSpace' };

// A failure, said as Herdr says one: JSON on stderr, which the bridge reads for its message.
export class Refusal extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

// ---- which agent a pane holds ----
// tmux knows the program in a pane only by its first word, and an agent is often started by a
// shell or runs on node. So the processes under the pane's own are looked through, nearest
// first, for one that is an agent: by the name it was started under, or for one running on a
// JavaScript runtime, by the script or package it runs.
const AGENTS = [
  { kind: 'claude', name: /^claude(?:-code)?$/, pack: /@anthropic-ai\/claude-code(?:\/|$)/ },
  { kind: 'codex', name: /^codex$/, pack: /@openai\/codex(?:\/|$)/ },
  { kind: 'gemini', name: /^gemini$/, pack: /@google\/gemini-cli(?:\/|$)/ },
  { kind: 'opencode', name: /^opencode$/, pack: /(?:^|\/)opencode-ai(?:\/|$)/ },
  { kind: 'aider', name: /^aider$/, pack: /(?:^|\/)aider-chat(?:\/|$)/ },
];
const RUNTIME = /^(?:node|nodejs|bun|deno|python[\d.]*)$/;

// The kind of agent a process is, from its command line as ps prints it, or null.
export function agentOf(args) {
  const words = String(args ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const base = (word) => word.replace(/^-/, '').split('/').pop();
  const named = (word) => AGENTS.find((agent) => agent.name.test(base(word)) || agent.pack.test(word))?.kind ?? null;
  const first = named(words[0]);
  if (first) return first;
  if (!RUNTIME.test(base(words[0]))) return null;
  const script = words.slice(1).find((word) => !word.startsWith('-'));
  return script ? named(script) : null;
}

// What `ps -A -o pid= -o ppid= -o args=` printed, as pid -> { parent, args } and parent -> pids.
export function processTable(text) {
  const byPid = new Map();
  const children = new Map();
  for (const line of String(text ?? '').split('\n')) {
    const hit = line.match(/^\s*(\d+)\s+(\d+)\s+(.*)$/);
    if (!hit) continue;
    const [pid, parent] = [Number(hit[1]), Number(hit[2])];
    byPid.set(pid, { parent, args: hit[3] });
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(pid);
  }
  return { byPid, children };
}

// The agent running in a pane whose own process is `pid`: the nearest process under it (or
// itself) that is one, looked for six generations down. Null for a pane that is only a shell.
export function agentUnder(table, pid) {
  let level = [pid];
  for (let depth = 0; depth < 6 && level.length; depth += 1) {
    for (const item of level) {
      const kind = agentOf(table.byPid.get(item)?.args);
      if (kind) return kind;
    }
    level = level.flatMap((item) => table.children.get(item) ?? []);
  }
  return null;
}

// ---- reading what tmux prints ----
// tmux prints a control character, a backslash and (outside UTF-8) other bytes in a name as a
// backslash escape, so a name cannot break a line of fields. Put them back, the escaped bytes
// of one character together.
export function unvis(text) {
  const plain = { a: 7, b: 8, t: 9, n: 10, v: 11, f: 12, r: 13, s: 32, 0: 0, '\\': 92 };
  const bytes = [];
  const parts = text.split(/(\\(?:\\|[0-7]{3}|[abtnvfrs0]))/);
  for (const [i, part] of parts.entries()) {
    if (i % 2 === 0) bytes.push(...Buffer.from(part, 'utf8'));
    else bytes.push(part.length === 4 ? parseInt(part.slice(1), 8) & 0xff : plain[part[1]]);
  }
  return Buffer.from(bytes).toString('utf8');
}

const FIELDS = ['pid', 'start_time', 'session_id', 'session_attached', 'window_id', 'window_index', 'automatic-rename', 'window_active', 'pane_id', 'pane_index', 'pane_pid', 'pane_active', 'pane_dead', '@herdr_agent', '@herdr_label', '@herdr_name', 'session_name', 'window_name', 'pane_title', 'pane_current_path', 'host_short', 'pane_current_command'];
const FORMAT = FIELDS.map((field) => `#{${field}}`).join(SEP);

// One line of `tmux list-panes -a -F FORMAT` as an object, or null for a line that is not one.
export function paneRow(line) {
  const parts = unvis(line).split(SEP);
  if (parts.length !== FIELDS.length) return null;
  const row = Object.fromEntries(FIELDS.map((field, i) => [field, parts[i]]));
  if (!/^\$\d+$/.test(row.session_id) || !/^@\d+$/.test(row.window_id) || !/^%\d+$/.test(row.pane_id)) return null;
  return row;
}

// ---- its own notes ----
// Kept in one file per tmux server asked: which Herdr-shaped id each tmux session, window and
// pane was given, what each agent was last said to be doing, and `seq`.
//
// Ids. The bridge keeps a space's ship and sky by its workspace id and types an answer into a
// pane by its pane id, so an id must never come to mean something else. tmux's own numbers
// start again when its server does. So ids are given out here, in Herdr's shape (w3, w3:t1,
// w3:p2), from counters that only go up, and are forgotten with the tmux server they were
// given under (`server`: its process id and start time).
//
// seq. Herdr numbers every state change on a machine, and the bridge lets an answer through
// only if the agent's number is still the one the owner's page saw. Here the number goes up
// whenever what is told about an agent changes: its state, or, while it waits at a question,
// the conversation over the question (tmux-state.mjs, markOf), which is how a new question is
// told from the one before when the work between them fell between two looks. A screen caught
// half drawn is read twice before it counts as a change. The number is kept on disk and never
// goes back, across restarts of this command, of the bridge and of tmux.
//
// Beside the number, each agent's note holds `shot`, its whole screen at the last snapshot,
// and `reads`, the screens the bridge has been shown since the snapshot before that, each as a
// short hash. sendKeys presses a key at a question only while the screen is still exactly
// that one.
function fresh() {
  return { version: 1, server: null, seq: 0, spaces: 0, sessions: {}, windows: {}, panes: {} };
}

export function loadNotes(file) {
  try {
    const read = JSON.parse(readFileSync(file, 'utf8'));
    if (read?.version !== 1 || !Number.isInteger(read.seq)) return fresh();
    return { ...fresh(), ...read };
  } catch {
    return fresh();                                 // nothing kept yet, or unreadable: start again, ids and all
  }
}

function saveNotes(file, notes) {
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const part = `${file}.${process.pid}.part`;
  writeFileSync(part, `${JSON.stringify(notes)}\n`, { mode: 0o600 });
  renameSync(part, file);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// One call at a time reads the notes, changes them and writes them back. The lock is a folder,
// which only one caller can make; one left behind by a call that died is taken over.
async function locked(file, work) {
  const lock = `${file}.lock`;
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const until = Date.now() + LOCK_WAIT;
  for (;;) {
    try {
      mkdirSync(lock, { mode: 0o700 });
      break;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      let age = 0;
      try {
        age = Date.now() - statSync(lock).mtimeMs;
      } catch {
        continue;                                   // gone again: try at once
      }
      if (age > LOCK_STALE) {
        try {
          rmdirSync(lock);
        } catch {
          // another caller took it over first
        }
        continue;
      }
      if (Date.now() > until) throw new Refusal('busy', 'Another call has been holding the tmux notes for too long.');
      await sleep(15);
    }
  }
  try {
    return await work();
  } finally {
    try {
      rmdirSync(lock);
    } catch {
      // taken over as stale: nothing to give back
    }
  }
}

// Bring the notes up to date with the panes tmux has now: forget everything when the tmux
// server is another one, forget what has gone, and give an id to whatever is new, the lowest
// tmux number first so the ids come out the same however the panes were listed.
export function adopt(notes, rows) {
  const server = rows.length ? `${rows[0].pid}.${rows[0].start_time}` : notes.server;
  if (server !== notes.server) {
    notes.server = server;
    notes.sessions = {};
    notes.windows = {};
    notes.panes = {};
  }
  const number = (id) => Number(id.slice(1));
  const sorted = [...rows].sort((a, b) => number(a.pane_id) - number(b.pane_id));
  const live = { sessions: new Set(), windows: new Set(), panes: new Set() };
  for (const row of [...sorted].sort((a, b) => number(a.session_id) - number(b.session_id))) {
    live.sessions.add(row.session_id);
    if (!notes.sessions[row.session_id]) {
      notes.spaces += 1;
      notes.sessions[row.session_id] = { id: `w${notes.spaces}`, tabs: 0, panes: 0 };
    }
  }
  for (const row of [...sorted].sort((a, b) => number(a.window_id) - number(b.window_id))) {
    live.windows.add(row.window_id);
    const space = notes.sessions[row.session_id];
    if (!notes.windows[row.window_id]) {
      space.tabs += 1;
      notes.windows[row.window_id] = `${space.id}:t${space.tabs}`;
    }
  }
  for (const row of sorted) {
    live.panes.add(row.pane_id);
    const space = notes.sessions[row.session_id];
    if (!notes.panes[row.pane_id]) {
      space.panes += 1;
      notes.panes[row.pane_id] = { id: `${space.id}:p${space.panes}` };
    }
  }
  for (const kind of ['sessions', 'windows', 'panes']) {
    for (const id of Object.keys(notes[kind])) if (!live[kind].has(id)) delete notes[kind][id];
  }
  return notes;
}

// ---- where the tmux server is ----
// This machine's, or another machine's over plain ssh. Every question is a list of commands, each
// a list of words. Here they are run one after another with no shell. On another machine they
// go as one ssh call, each word quoted for the shell on the far side, with a line after each
// command's output saying how it ended.
const quote = (word) => `'${String(word).replace(/'/g, `'\\''`)}'`;

// tmux reads a name or a folder it is given as one of its formats: #{...} is filled in, and
// #(...) is run as a shell command (seen with tmux 3.4 for new-session -s, rename-session,
// rename-window and -c). A name is a name, so every # in one is doubled, which tmux reads
// as a plain #.
export const literal = (text) => String(text).replace(/#/g, '##');

export function remoteScript(commands, token) {
  return commands.map((words) => `{ ${words.map(quote).join(' ')}; } 2>&1; printf '\\n%s %s\\n' ${token} $?`).join('\n');
}

// What a remoteScript printed, as [{ code, out }] in the order the commands were given.
export function remoteResults(text, token, count) {
  const results = [];
  let rest = text;
  for (let i = 0; i < count; i += 1) {
    const hit = rest.match(new RegExp(`\\n${token} (\\d+)\\n`));
    if (!hit) {
      results.push({ code: 255, out: rest.trim() || 'no answer' });
      rest = '';
      continue;
    }
    results.push({ code: Number(hit[1]), out: rest.slice(0, hit.index) });
    rest = rest.slice(hit.index + hit[0].length);
  }
  return results;
}

function exec(file, args, timeout = 9000) {
  return new Promise((resolve) => {
    execFile(file, args, { timeout, maxBuffer: 32 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (!error) resolve({ code: 0, out: stdout });
      else if (error.code === 'ENOENT' || error.code === 'EACCES') resolve({ code: 127, out: `${file} was not found` });
      else resolve({ code: typeof error.code === 'number' ? error.code : 1, out: `${stdout}${stderr}` || (error.killed ? 'no answer in time' : 'no answer') });
    });
  });
}

export function hostFor(env, keep, target = null) {
  // -u: names come back as they are written whatever this process's language settings say;
  // without it tmux prints every letter outside ASCII in a name as an underscore.
  const tmux = [env.HERDR_TMUX_TMUX || 'tmux', '-u', ...(env.HERDR_TMUX_SOCKET_PATH ? ['-S', env.HERDR_TMUX_SOCKET_PATH] : env.HERDR_TMUX_SOCKET ? ['-L', env.HERDR_TMUX_SOCKET] : [])];
  const local = async (commands) => {
    const results = [];
    for (const words of commands) results.push(await exec(words[0], words.slice(1)));
    return results;
  };
  const remote = async (commands) => {
    const token = `hw${randomBytes(8).toString('hex')}`;
    // One connection is kept open between calls, so a machine asked every few seconds does
    // not sign in each time. Its socket is in the keep folder, which only this account reads.
    const options = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', '-o', 'ControlMaster=auto', '-o', `ControlPath=${path.join(keep, 'ssh-%C')}`, '-o', 'ControlPersist=120'];
    mkdirSync(keep, { recursive: true, mode: 0o700 });
    const answer = await exec(env.HERDR_TMUX_SSH || 'ssh', [...options, '--', target, remoteScript(commands, token)], 18000);
    if (!answer.out.includes(token)) throw new Refusal('unreachable', (answer.out.trim().split('\n').pop() || 'no answer over ssh').slice(0, 300));
    return remoteResults(answer.out, token, commands.length);
  };
  return { tmux, run: target ? remote : local, remote: Boolean(target), home: target ? null : os.homedir() };
}

const noServer = (text) => /no server running|error connecting to|No such file or directory|can't find session|no sessions/i.test(text);

function check(result, what) {
  if (result.code === 0) return result.out;
  if (result.code === 127) throw new Refusal('no_tmux', 'tmux was not found on this machine.');
  throw new Refusal('tmux_failed', `${what}: ${(result.out.trim().split('\n').pop() || 'tmux gave no reason').slice(0, 240)}`);
}

// ---- the picture ----
const PS = ['ps', '-A', '-ww', '-o', 'pid=', '-o', 'ppid=', '-o', 'args='];

async function look(host) {
  const [listed, procs] = await host.run([[...host.tmux, 'list-panes', '-a', '-F', FORMAT], PS]);
  if (listed.code === 127) throw new Refusal('no_tmux', 'tmux was not found on this machine.');
  // No tmux server is a machine with no sessions yet, not a machine that cannot be read.
  if (listed.code !== 0 && !noServer(listed.out)) check(listed, 'tmux could not list its panes');
  const rows = listed.code === 0 ? listed.out.split('\n').map(paneRow).filter(Boolean).filter((row) => row.pane_dead !== '1') : [];
  return { rows, table: processTable(procs.code === 0 ? procs.out : '') };
}

// The screens of several panes, asked for together: over ssh that is one call for all of them.
// A pane that could not be read comes back as null.
async function screens(host, panes, more = []) {
  if (!panes.length) return new Map();
  const results = await host.run(panes.map((pane) => [...host.tmux, 'capture-pane', '-p', ...more, '-t', pane]));
  return new Map(panes.map((pane, i) => [pane, results[i].code === 0 ? results[i].out : null]));
}

// The kind of agent in a pane: what its owner marked it as (`tmux set -p @herdr_agent claude`;
// `none` says it is no agent whatever runs in it), else what is found running in it.
//
// One look at the processes that does not find the agent does not end it: a list of processes
// that came back short, or an agent between one program and the next, would otherwise take a
// session off the page and bring it back as a new one. `note` is what is kept of the pane; an
// agent seen there before is gone once two looks in a row have not found it.
function kindOf(row, table, note) {
  const marked = row['@herdr_agent'].trim().toLowerCase();
  if (/^(?:none|off|no)$/.test(marked)) return null;
  if (/^[a-z][a-z0-9-]{0,23}$/.test(marked)) return marked;
  const found = agentUnder(table, Number(row.pane_pid));
  if (found || !note?.kind) {
    if (note) delete note.missed;
    return found;
  }
  const listed = table.byPid.has(Number(row.pane_pid));
  if (listed && note.missed) return null;
  if (listed) note.missed = 1;
  return note.kind;
}

// A pane's title as Herdr gives it, without the mark an agent puts in front while it works.
// Two things tmux shows as a title are none: the host's name, which it fills in until a
// program sets one, and the question Claude Code 2.1 asks a terminal about its graphics
// (Gi=31,s=1,...), which tmux 3.4 takes for a title until Claude Code sets a real one.
export function titleOf(title, hosts = []) {
  const text = String(title ?? '').trim();
  if (hosts.includes(text) || /^G[A-Za-z]=[^,;]*(?:,[A-Za-z]=[^,;]*)*;/.test(text)) return '';
  return text.replace(/^[^\p{L}\p{N}]+\s*/u, '').trim();
}

// A window's name, when someone gave it one. tmux names a window after the program in it and
// keeps doing so (automatic-rename) until the window is named by hand. Where that is turned
// off for every window, a window still carries the name of the shell it was opened with, which
// is nobody's choice either.
export function tabLabel(row) {
  const name = String(row.window_name ?? '').trim();
  if (row['automatic-rename'] !== '0') return '';
  if (/^-?(?:sh|bash|zsh|fish|dash|ksh|tcsh|csh|nu|login|tmux)$/.test(name) || name === row.pane_current_command) return '';
  return name;
}

// A tmux session nobody named is called by a number. Herdr's own name for a workspace is its
// folder's, and the bridge treats that as a name it may improve on, so such a session is
// called by its folder here.
function spaceLabel(row, home) {
  if (!/^\d+$/.test(row.session_name)) return row.session_name;
  const folder = row.pane_current_path.replace(/\/+$/, '');
  if (!folder) return row.session_name;
  return home && folder === home ? '~' : folder.split('/').pop() || row.session_name;
}

// Read every pane, settle what each agent is doing, and give the snapshot Herdr would. The
// notes are changed in place; the caller writes them.
async function picture(host, notes) {
  const { rows, table } = await look(host);
  adopt(notes, rows);
  const agents = rows.map((row) => ({ row, kind: kindOf(row, table, notes.panes[row.pane_id]) })).filter((item) => item.kind);
  const first = await screens(host, agents.map((item) => item.row.pane_id));
  for (const item of agents) {
    item.note = notes.panes[item.row.pane_id];
    item.was = item.note.status ? { status: item.note.status, mark: item.note.mark ?? '' } : null;
    item.shot = first.get(item.row.pane_id) ?? '';
    item.first = stateOf(item.shot, item.kind);
  }
  const unsure = agents.filter((item) => differs(item.was, item.first));
  if (unsure.length) {
    await sleep(SETTLE);
    const second = await screens(host, unsure.map((item) => item.row.pane_id));
    for (const item of unsure) {
      item.shot = second.get(item.row.pane_id) ?? '';
      item.second = stateOf(item.shot, item.kind);
    }
  }
  const home = host.home;
  const focused = (row) => row.pane_active === '1' && row.window_active === '1' && Number(row.session_attached) > 0;
  for (const item of agents) {
    const now = settle(item.was, item.first, item.second ?? null, focused(item.row));
    if (!item.was || item.was.status !== now.status || item.was.mark !== now.mark) {
      notes.seq += 1;
      item.note.seq = notes.seq;
    }
    item.note.status = now.status;
    item.note.mark = now.mark;
    item.note.kind = item.kind;
    item.note.shot = shotOf(item.shot);
    item.note.reads = [item.note.reads?.[1] ?? [], []];
  }
  // A pane whose agent has gone is a shell again, and an agent that comes up in it later is new.
  const held = new Set(agents.map((item) => item.row.pane_id));
  for (const [id, note] of Object.entries(notes.panes)) if (!held.has(id) && note.status) notes.panes[id] = { id: note.id };
  const workspaces = [];
  const tabs = [];
  const seen = { sessions: new Set(), windows: new Set() };
  const byWindow = [...rows].sort((a, b) => Number(a.session_id.slice(1)) - Number(b.session_id.slice(1)) || Number(a.window_index) - Number(b.window_index) || Number(a.pane_index) - Number(b.pane_index));
  for (const row of byWindow) {
    const space = notes.sessions[row.session_id];
    if (!seen.sessions.has(row.session_id)) {
      seen.sessions.add(row.session_id);
      workspaces.push({ workspace_id: space.id, label: spaceLabel(row, home), number: Number(space.id.slice(1)) });
    }
    if (!seen.windows.has(`${row.session_id}/${row.window_id}`)) {
      seen.windows.add(`${row.session_id}/${row.window_id}`);
      tabs.push({ tab_id: notes.windows[row.window_id], workspace_id: space.id, label: tabLabel(row) });
    }
  }
  const kinds = new Map(agents.map((item) => [item.row.pane_id, item.kind]));
  const paneOf = (row) => {
    const note = notes.panes[row.pane_id];
    const kind = kinds.get(row.pane_id) ?? null;
    return {
      pane_id: note.id,
      workspace_id: notes.sessions[row.session_id].id,
      tab_id: notes.windows[row.window_id],
      agent: kind,
      agent_status: kind ? note.status : null,
      state_change_seq: kind ? note.seq : null,
      label: row['@herdr_label'] || null,
      name: row['@herdr_name'] || null,
      terminal_title_stripped: titleOf(row.pane_title, [row.host_short, os.hostname()]),
      cwd: row.pane_current_path,
      focused: focused(row),
    };
  };
  // A window linked into two sessions is listed once for each; a pane is told of once.
  const once = new Set();
  const panes = byWindow.filter((row) => !once.has(row.pane_id) && once.add(row.pane_id)).map(paneOf);
  return { version: SPEAKS, workspaces, tabs, panes, agents: panes.filter((pane) => pane.agent) };
}

// ---- finding what an id names ----
function findIn(notes, kind, id) {
  const hit = Object.entries(notes[kind]).find(([, value]) => (typeof value === 'string' ? value : value.id) === id);
  return hit ? hit[0] : null;
}

// The tmux id an id of ours names, looked up in the notes, which are brought up to date
// first if it is not in them (a pane made a moment ago, by this command or in tmux itself).
async function resolve(ctx, kind, id) {
  const known = findIn(loadNotes(ctx.file), kind, id);
  if (known) return known;
  return locked(ctx.file, async () => {
    const notes = loadNotes(ctx.file);
    adopt(notes, (await look(ctx.host)).rows);
    saveNotes(ctx.file, notes);
    return findIn(notes, kind, id);
  });
}

const GONE = { panes: ['pane_not_found', 'That pane is no longer there.'], windows: ['tab_not_found', 'That tab is no longer there.'], sessions: ['workspace_not_found', 'That workspace is no longer there.'] };

// The same, and checked with tmux itself: the pane, window or session must be there now, in
// the tmux server the id was given under. An id from an earlier tmux server names nothing,
// whatever pane has its number today.
async function target(ctx, kind, id) {
  const found = typeof id === 'string' ? await resolve(ctx, kind, id) : null;
  if (!found) throw new Refusal(...GONE[kind]);
  const field = { panes: 'pane_id', windows: 'window_id', sessions: 'session_id' }[kind];
  const [asked] = await ctx.host.run([[...ctx.host.tmux, 'display-message', '-p', '-t', found, `#{pid}.#{start_time} #{${field}}`]]);
  const server = loadNotes(ctx.file).server;
  if (asked.code !== 0 || asked.out.trim() !== `${server} ${found}`) throw new Refusal(...GONE[kind]);
  return found;
}

// ---- the calls ----
function option(args, name) {
  const at = args.indexOf(name);
  return at >= 0 && at + 1 < args.length ? args[at + 1] : null;
}

async function snapshot(ctx) {
  return locked(ctx.file, async () => {
    const notes = loadNotes(ctx.file);
    const made = await picture(ctx.host, notes);
    saveNotes(ctx.file, notes);
    return made;
  });
}

async function read(ctx, pane, args) {
  const id = await target(ctx, 'panes', pane);
  const source = option(args, '--source') ?? 'visible';
  if (!['visible', 'recent', 'recent-unwrapped'].includes(source)) throw new Refusal('bad_source', `There is no source called ${String(source).slice(0, 40)}.`);
  const lines = Math.min(5000, Math.max(1, Number(option(args, '--lines')) || 200));
  const ansi = option(args, '--format') === 'ansi';
  const more = [...(ansi ? ['-e'] : []), ...(source === 'visible' ? [] : ['-S', `-${lines}`]), ...(source === 'recent-unwrapped' ? ['-J'] : [])];
  const capture = [...ctx.host.tmux, 'capture-pane', '-p', '-t', id];
  // What is shown of a waiting agent's screen is noted, plain, for sendKeys to hold a key to.
  const noted = source === 'visible' && loadNotes(ctx.file).panes[id]?.status === 'blocked';
  const [shot, plain] = await ctx.host.run([[...capture, ...more], ...(noted && ansi ? [capture] : [])]);
  const text = check(shot, 'tmux could not read that pane');
  if (noted && (!ansi || plain?.code === 0)) {
    await locked(ctx.file, async () => {
      const notes = loadNotes(ctx.file);
      const note = notes.panes[id];
      if (!note?.status) return;
      const hash = shotOf(ansi ? plain.out : text);
      note.reads ??= [[], []];
      if (!note.reads[1].includes(hash)) note.reads[1].push(hash);
      saveNotes(ctx.file, notes);
    });
  }
  const rows = text.split('\n');
  // The foot of a screen that is not full is empty lines; styling alone does not make a line.
  // eslint-disable-next-line no-control-regex
  const empty = (row) => !row.replace(/\x1b\[[0-9;:]*m/g, '').trim();
  while (rows.length && empty(rows[rows.length - 1])) rows.pop();
  return `${rows.slice(-lines).join('\n')}\n`;
}

// A pane scrolled back in tmux (its copy mode) takes the keys sent to it for itself: seen with
// tmux 3.4, a digit, a letter and Enter sent to such a pane never reach the program in it. So
// before anything is typed the pane is brought out of that mode, unless it is the pane in front
// of an attached terminal, where someone is reading: then nothing is typed and the reason is given.
async function outOfMode(ctx, id) {
  for (let tries = 0; tries < 3; tries += 1) {
    const [asked] = await ctx.host.run([[...ctx.host.tmux, 'display-message', '-p', '-t', id, '#{pane_in_mode} #{pane_active} #{window_active} #{session_attached}']]);
    const [mode, active, front, attached] = check(asked, 'tmux could not say what that pane is doing').trim().split(' ');
    if (mode !== '1') return;
    if (active === '1' && front === '1' && Number(attached) > 0) throw new Refusal('pane_in_mode', 'That pane is scrolled back in tmux, where keys do not reach the agent. Leave its copy mode there (q) and send again.');
    await ctx.host.run([[...ctx.host.tmux, 'send-keys', '-t', id, '-X', 'cancel']]);
  }
  throw new Refusal('pane_in_mode', 'That pane would not leave tmux\'s copy mode, so nothing was sent.');
}

// What an agent pane's screen says right now, and what the last snapshot said of it.
async function nowAt(ctx, id) {
  const note = loadNotes(ctx.file).panes[id];
  if (!note?.status) return { note: null, now: null, shot: null };
  const [shot] = await ctx.host.run([[...ctx.host.tmux, 'capture-pane', '-p', '-t', id]]);
  const text = shot.code === 0 ? shot.out : '';
  return { note, now: stateOf(text, note.kind), shot: shotOf(text) };
}

// Press keys in a pane. Only the keys the bridge may send are known here.
//
// The bridge checks the owner's answer against a snapshot and a read of the screen, and then
// asks for the key, which leaves a moment in which the agent can move on to another question.
// Herdr gives no way to say "only if nothing changed". Here the screen is read once more just
// before the key goes. At a question, the key is pressed only if the screen is still, to the
// character and the pointer's place, the one the last snapshot saw and every one the bridge
// has been shown since the snapshot before it. A key for an agent that was not at a question
// (the bridge's Stop) is not pressed if a question has come up. The bridge then tells the page
// that the session changed, and the owner looks again.
async function sendKeys(ctx, pane, keys) {
  if (!keys.length) throw new Refusal('no_keys', 'No key was given.');
  const words = keys.map((key) => (/^[0-9a-z]$/.test(key) ? ['-l', key] : KEYS[key] ? [KEYS[key]] : null));
  if (words.includes(null)) throw new Refusal('bad_key', 'That is not a key this command sends.');
  const id = await target(ctx, 'panes', pane);
  const { note, now, shot } = await nowAt(ctx, id);
  if (note) {
    const asked = note.status === 'blocked';
    const same = asked && now.status === 'blocked' && shot === note.shot && (note.reads ?? []).flat().every((seen) => seen === shot);
    if (asked ? !same : now.status === 'blocked') throw new Refusal('state_changed', 'The session changed just before the key was sent, so it was not sent. Check it again.');
  }
  await outOfMode(ctx, id);
  const results = await ctx.host.run(words.map((word) => [...ctx.host.tmux, 'send-keys', '-t', id, ...word]));
  for (const result of results) check(result, 'tmux could not send the key');
  return { result: { pane_id: pane, sent: keys } };
}

// Type a reply and send it. The text is pasted, between the marks a terminal puts round a
// paste where the program in the pane asks for them, so a reply of several lines arrives as
// one; then Enter. A reply is never typed into a question: its letters would answer it.
async function prompt(ctx, pane, text) {
  if (typeof text !== 'string' || !text) throw new Refusal('no_text', 'No reply was given.');
  const id = await target(ctx, 'panes', pane);
  const { now } = await nowAt(ctx, id);
  if (now?.status === 'blocked') throw new Refusal('agent_blocked', 'This agent is waiting at a question. Answer it with a key instead.');
  await outOfMode(ctx, id);
  const buffer = `herdr-world-${process.pid}`;
  const [set, paste] = await ctx.host.run([[...ctx.host.tmux, 'set-buffer', '-b', buffer, '--', text], [...ctx.host.tmux, 'paste-buffer', '-d', '-p', '-b', buffer, '-t', id]]);
  check(set, 'tmux could not take the reply');
  check(paste, 'tmux could not type the reply');
  await sleep(PASTE_GAP);
  const [enter] = await ctx.host.run([[...ctx.host.tmux, 'send-keys', '-t', id, 'Enter']]);
  check(enter, 'tmux could not send the reply');
  return { result: { pane_id: pane, characters: text.length } };
}

// Type a line into a pane's shell and run it, as the bridge does with a launcher.
async function runLine(ctx, pane, line) {
  if (typeof line !== 'string' || !line.trim() || /[\u0000-\u001f\u007f]/.test(line)) throw new Refusal('bad_line', 'That is not one line to run.');
  const id = await target(ctx, 'panes', pane);
  await outOfMode(ctx, id);
  const results = await ctx.host.run([[...ctx.host.tmux, 'send-keys', '-t', id, '-l', '--', line], [...ctx.host.tmux, 'send-keys', '-t', id, 'Enter']]);
  for (const result of results) check(result, 'tmux could not type the line');
  return { result: { pane_id: pane } };
}

async function paneGet(ctx, pane) {
  const made = await snapshot(ctx);
  const found = made.panes.find((item) => item.pane_id === pane);
  if (!found) throw new Refusal(...GONE.panes);
  return { result: { pane: found } };
}

async function simple(ctx, kind, id, words, what) {
  const found = await target(ctx, kind, id);
  const [done] = await ctx.host.run([[...ctx.host.tmux, ...words(found)]]);
  check(done, what);
  return { result: {} };
}

// A name as tmux will take it for a session: it turns . and : into _ itself, and two sessions
// cannot share a name, so a second one of a name gets a number after it.
async function sessionNamed(ctx, name, make) {
  const base = String(name ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 60);
  if (!base) throw new Refusal('bad_name', 'A workspace needs a name.');
  for (let n = 1; n <= 30; n += 1) {
    const [done] = await ctx.host.run([[...ctx.host.tmux, ...make(n === 1 ? base : `${base} ${n}`)]]);
    if (done.code === 0) return done.out;
    if (!/duplicate session/i.test(done.out)) check(done, 'tmux could not do that');
  }
  throw new Refusal('tmux_failed', `There are too many tmux sessions called ${base}.`);
}

// The ids of what tmux just made, from the `#{session_id} #{window_id} #{pane_id}` it printed.
async function made(ctx, printed) {
  const [session, window, pane] = printed.trim().split(/\s+/);
  return locked(ctx.file, async () => {
    const notes = loadNotes(ctx.file);
    adopt(notes, (await look(ctx.host)).rows);
    saveNotes(ctx.file, notes);
    const space = notes.sessions[session];
    if (!space || !notes.windows[window] || !notes.panes[pane]) throw new Refusal('tmux_failed', 'tmux made it, but it was gone again at once.');
    return { workspace: { workspace_id: space.id, number: Number(space.id.slice(1)) }, tab: { tab_id: notes.windows[window], workspace_id: space.id }, root_pane: { pane_id: notes.panes[pane].id, workspace_id: space.id, tab_id: notes.windows[window] } };
  });
}

const PRINT = ['-P', '-F', '#{session_id} #{window_id} #{pane_id}'];

// The machines reached over ssh, for `machine list --json`: machines.json in this command's
// keep folder, a list of { "label", "target" } and, to leave one out for now, "enabled": false.
export function machinesIn(file) {
  try {
    const read = JSON.parse(readFileSync(file, 'utf8'));
    return (Array.isArray(read) ? read : []).filter((item) => item && typeof item.label === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(item.label) && typeof item.target === 'string' && /^[A-Za-z0-9][A-Za-z0-9@._:-]{0,200}$/.test(item.target))
      .map((item) => ({ label: item.label, target: item.target, enabled: item.enabled !== false }));
  } catch {
    return [];                                      // no such file: this machine alone
  }
}

export const USAGE = `herdr-tmux stands in for the herdr command over a tmux server.
Start the bridge with it:  HERDR_BIN=bridge/herdr-tmux.mjs node bridge/server.mjs
It answers: machine list --json, api snapshot, agent read|prompt|send-keys, pane get|read|run|close|rename,
tab create|close|rename, workspace create|close|rename, each with an optional --machine <label> first.`;

// Answer one call. `argv` is the command line after the command's own name. Gives the text to
// print; a call that cannot be answered throws a Refusal.
export async function answer(argv, env = process.env) {
  const keep = env.HERDR_TMUX_KEEP || path.join(env.HERDR_WORLD_KEEP || path.join(os.homedir(), '.config', 'herdr-world'), 'tmux');
  let args = [...argv];
  let machine = null;
  if (args[0] === '--machine') {
    machine = args[1];
    args = args.slice(2);
  }
  const [group, verb, ...rest] = args;
  const machines = machinesIn(path.join(keep, 'machines.json'));
  if (group === 'machine' && verb === 'list') return JSON.stringify(machines);
  // The bridge asks which Herdr this is before anything else (bridge/herdr.mjs), and reads and
  // sends nothing to one it does not know. This stand-in answers in the shapes of Herdr 0.9.5.
  if (group === '--version') return `herdr ${SPEAKS}+tmux`;
  if (!group || group === '--help' || group === 'help') return USAGE;
  const saved = machine === null ? null : machines.find((item) => item.label === machine && item.enabled);
  if (machine !== null && !saved) throw new Refusal('machine_not_found', `No saved machine is called ${String(machine).slice(0, 60)}.`);
  const where = env.HERDR_TMUX_SOCKET_PATH || env.HERDR_TMUX_SOCKET || 'default';
  const file = path.join(keep, `${saved ? `ssh-${saved.label}` : 'local'}-${where.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80)}.json`);
  const ctx = { host: hostFor(env, keep, saved?.target ?? null), file };
  const call = `${group} ${verb}`;
  const [first, ...more] = rest;
  const json = (value) => JSON.stringify(value);
  const { tmux } = ctx.host;
  if (call === 'api snapshot') return json({ result: { snapshot: await snapshot(ctx) } });
  if (call === 'agent read' || call === 'pane read') return read(ctx, first, more);
  if (call === 'agent send-keys') return json(await sendKeys(ctx, first, more));
  if (call === 'agent prompt') return json(await prompt(ctx, first, more[0]));
  if (call === 'pane get') return json(await paneGet(ctx, first));
  if (call === 'pane run') return json(await runLine(ctx, first, more[0]));
  if (call === 'pane close') return json(await simple(ctx, 'panes', first, (id) => ['kill-pane', '-t', id], 'tmux could not close that pane'));
  if (call === 'pane rename') {
    const clear = more[0] === '--clear' || !String(more[0] ?? '').trim();
    return json(await simple(ctx, 'panes', first, (id) => ['set-option', '-p', ...(clear ? ['-u'] : []), '-t', id, '@herdr_label', ...(clear ? [] : [more[0]])], 'tmux could not name that pane'));
  }
  if (call === 'tab close') return json(await simple(ctx, 'windows', first, (id) => ['kill-window', '-t', id], 'tmux could not close that tab'));
  if (call === 'tab rename') {
    // No name hands the name back: tmux names the window after its program again.
    const name = String(more[0] ?? '').trim();
    return json(await simple(ctx, 'windows', first, (id) => (name ? ['rename-window', '-t', id, '--', literal(name)] : ['set-option', '-w', '-u', '-t', id, 'automatic-rename']), 'tmux could not name that tab'));
  }
  if (call === 'tab create') {
    const session = await target(ctx, 'sessions', option(rest, '--workspace'));
    const cwd = option(rest, '--cwd');
    const [done] = await ctx.host.run([[...tmux, 'new-window', '-d', '-t', `${session}:`, ...(cwd ? ['-c', literal(cwd)] : []), ...PRINT]]);
    const { tab, root_pane } = await made(ctx, check(done, 'tmux could not open a window'));
    return json({ result: { tab, root_pane } });
  }
  if (call === 'workspace create') {
    const printed = await sessionNamed(ctx, option(rest, '--label'), (name) => ['new-session', '-d', '-s', literal(name), ...(ctx.host.home ? ['-c', literal(ctx.host.home)] : []), ...PRINT]);
    return json({ result: await made(ctx, printed) });
  }
  if (call === 'workspace close') return json(await simple(ctx, 'sessions', first, (id) => ['kill-session', '-t', id], 'tmux could not close that session'));
  if (call === 'workspace rename') {
    const session = await target(ctx, 'sessions', first);
    const name = String(more[0] ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
    if (!name) throw new Refusal('bad_name', 'A workspace needs a name.');
    const [done] = await ctx.host.run([[...tmux, 'rename-session', '-t', session, '--', literal(name)]]);
    if (/duplicate session/i.test(done.out)) throw new Refusal('name_taken', `Another tmux session is called ${name.slice(0, 60)} already.`);
    check(done, 'tmux could not name that session');
    return json({ result: {} });
  }
  throw new Refusal('unknown_command', `herdr-tmux does not answer "${String(call).slice(0, 60)}".`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const out = await answer(process.argv.slice(2));
    process.stdout.write(out.endsWith('\n') ? out : `${out}\n`);
  } catch (error) {
    const refusal = error instanceof Refusal ? error : new Refusal('failed', error?.message || 'herdr-tmux failed');
    process.stderr.write(`${JSON.stringify({ error: { code: refusal.code, message: refusal.message } })}\n`);
    process.exitCode = 1;
  }
}
