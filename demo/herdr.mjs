#!/usr/bin/env node
// The herdr command of the made-up fleet: it answers the calls the bridge makes in the shapes
// Herdr 0.9.5 answers in, from demo/play.mjs. It starts no program, opens no connection and reads
// no file but its own folder's, so nothing sent to it can reach a real agent: whatever would type
// or change something is written to the input log in that folder, one JSON line each.
//
//   node demo/herdr.mjs <folder> [--machine <label>] <command...>
//
// The folder holds demo.json, { start, still }: when the demo started, and, for pictures, the
// moment to stand still at (both ms since the epoch).
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FLEET } from './tasks.mjs';
import { machineAt, plain } from './play.mjs';

export const labelOf = (machine) => 'demo fleet ' + machine.id;   // never a host's name: it holds spaces
const ROWS = 50;                                    // rows in every made-up pane

const [folder, ...argv] = process.argv.slice(2);
const named = argv[0] === '--machine' ? argv.splice(0, 2)[1] : null;
const [group, verb, target, ...rest] = argv;
const doing = group + ' ' + verb;
const out = (value) => console.log(typeof value === 'string' ? value : JSON.stringify(value));
const result = (value) => out({ id: 'cli:' + group + ':' + verb, result: value });
const refuse = (code, message, status = 1) => {
  console.error(JSON.stringify({ error: { code, message }, id: 'cli:' + group + ':' + verb }));
  process.exit(status);
};

const { start, still } = JSON.parse(readFileSync(join(folder, 'demo.json'), 'utf8'));
const now = still ?? Date.now();
const log = join(folder, 'input.jsonl');
const written = named === null ? FLEET[0] : FLEET.find((machine) => labelOf(machine) === named);

if (group === '--version') out('herdr 0.9.5 (the herdr-world demo, no Herdr)');
else if (doing === 'machine list') out(FLEET.slice(1).map((machine) => ({ id: machine.id, label: labelOf(machine), target: null, session: null, enabled: true, selected: false })));
else if (!written) refuse('unknown_machine', "unknown machine '" + named + "'", 2);
else {
  let sent = '';
  try {
    sent = readFileSync(log, 'utf8');
  } catch {
    // Nothing has been sent yet.
  }
  const events = sent.split('\n').filter(Boolean).map((line) => JSON.parse(line)).filter((event) => event.machine === written.id && !event.refused);
  const { spaces, panes } = machineAt(written, events, { start, now });
  const pane = panes.find((item) => item.id === target);
  const flag = (name, otherwise) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : otherwise);
  const send = (made) => {
    appendFileSync(log, JSON.stringify({ at: now, machine: written.id, command: argv, ...(made && { made }) }) + '\n');
  };
  const agentOf = (item) => ({
    agent: 'claude', agent_session: { agent: 'claude', kind: 'id', source: 'demo', value: written.id + item.id }, agent_status: item.now.status,
    cwd: item.folder, focused: false, foreground_cwd: item.folder, pane_id: item.id, revision: item.now.changes, state_change_seq: item.seq, tab_id: item.tab,
    terminal_id: 'term_' + item.id.replace(':', ''), terminal_title: item.session.name, terminal_title_stripped: item.session.name, workspace_id: item.space,
  });
  const paneOf = (item) => ({
    ...(item.agent ? agentOf(item) : { agent_status: 'unknown', cwd: item.folder, focused: false, foreground_cwd: item.folder, pane_id: item.id, revision: 0, tab_id: item.tab, terminal_id: 'term_' + item.id.replace(':', ''), workspace_id: item.space }),
    ...(item.label && { label: item.label }), scroll: { max_offset_from_bottom: 0, offset_from_bottom: 0, viewport_rows: ROWS },
  });
  const worst = (items) => ['blocked', 'done', 'working', 'idle'].find((status) => items.some((item) => item.agent && item.now.status === status)) ?? 'unknown';
  const spaceOf = (space) => {
    const inside = panes.filter((item) => item.space === space.id);
    return { active_tab_id: inside[0].tab, agent_status: worst(inside), focused: false, label: space.label, number: spaces.indexOf(space) + 1, pane_count: inside.length, tab_count: new Set(inside.map((item) => item.tab)).size, workspace_id: space.id };
  };
  const tabOf = (item) => {
    const place = panes.filter((other) => other.space === item.space).indexOf(item) + 1;
    return { agent_status: worst([item]), focused: false, label: item.tabLabel || String(place), number: place, pane_count: 1, tab_id: item.tab, workspace_id: item.space };
  };
  const again = () => machineAt(written, [...events, JSON.parse(readFileSync(log, 'utf8').trim().split('\n').pop())], { start, now });
  if (doing === 'api snapshot') {
    result({ type: 'session_snapshot', snapshot: {
      agents: panes.filter((item) => item.agent).map(agentOf), focused_pane_id: null, focused_tab_id: null, focused_workspace_id: null, layouts: [],
      panes: panes.map(paneOf), protocol: 22, tabs: panes.map(tabOf), version: '0.9.5', workspaces: spaces.map(spaceOf),
    } });
  } else if (['agent read', 'pane read', 'pane get', 'pane run', 'pane close', 'pane rename', 'agent prompt', 'agent send-keys'].includes(doing) && !(pane && (group === 'pane' || pane.agent))) {
    refuse(group + '_not_found', group + ' target ' + target + ' not found');
  } else if (verb === 'read') {
    const lines = Math.max(1, Number(flag('--lines', ROWS)) || ROWS);
    const rows = pane.screen.split('\n');
    const seen = rows.slice(-(flag('--source', 'recent') === 'visible' ? Math.min(lines, ROWS) : lines)).join('\n');
    out(flag('--format', 'text') === 'ansi' ? seen : plain(seen));
  } else if (doing === 'pane get') result({ type: 'pane', pane: paneOf(pane) });
  else if (doing === 'agent prompt') {
    if (pane.now.status === 'blocked') refuse('agent_blocked', 'agent is waiting at a question');
    send();
    result({ type: 'agent_prompt', pane_id: target });
  } else if (['agent send-keys', 'pane run', 'pane rename', 'pane close'].includes(doing)) {
    send();
    result({ type: 'ok' });
  } else if ((doing === 'tab rename' || doing === 'tab close') && panes.some((item) => item.tab === target)) {
    send();
    result({ type: 'ok' });
  } else if ((doing === 'workspace rename' || doing === 'workspace close') && spaces.some((item) => item.id === target)) {
    send();
    result({ type: 'ok' });
  } else if (doing === 'workspace create' || doing === 'tab create') {
    const mark = now.toString(36).slice(-6) + process.pid.toString(36);
    const space = doing === 'tab create' ? spaces.find((item) => item.id === flag('--workspace')) : { id: 'w' + mark };
    if (!space) refuse('workspace_not_found', 'workspace not found');
    send({ space: space.id, tab: doing === 'tab create' ? mark : '1', label: flag('--label', 'home'), folder: flag('--cwd', space.folder) });
    const after = again();
    const made = after.panes.at(-1);
    const place = after.panes.filter((item) => item.space === made.space).length;
    result({
      type: group + '_created', ...(group === 'workspace' && { workspace: { active_tab_id: made.tab, agent_status: 'unknown', focused: false, label: flag('--label', 'home'), number: after.spaces.length, pane_count: 1, tab_count: 1, workspace_id: made.space } }),
      tab: { agent_status: 'unknown', focused: false, label: String(place), number: place, pane_count: 1, tab_id: made.tab, workspace_id: made.space }, root_pane: paneOf(made),
    });
  } else refuse('unknown_command', 'the demo fleet has no such command: ' + argv.join(' '), 2);
}
