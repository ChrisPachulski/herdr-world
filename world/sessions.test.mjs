import test from 'node:test';
import assert from 'node:assert/strict';
import { sessionRows, arrivals } from './sessions.js';

const now = 60 * 60 * 1000;
const agents = [
  ['Map', 'working', 32], ['Notes', 'idle', 0], ['UI', 'working', 8],
  ['Review', 'blocked', 2], ['Refactor', 'done', 5], ['Tests', 'blocked', 12],
  ['Unnamed', 'unknown', 10],
].map(([name, status, minutes], i) => ({
  key: 'lab/w1:p' + i, kind: 'Codex', name, pane: 'w1:p' + i, status, since: now - minutes * 60000,
  dialog: status === 'blocked' ? { question: 'Use sample ' + i + '?' } : null, folder: '~/work/app',
}));
const state = { machines: [{ id:'lab', short:'LAB', name:'Workshop', online:true, workspaces:[{ ship:'mule', label:'Shipping', agents }] }] };
const rows = (query = '') => sessionRows(state, query, now);

test('waiting longest comes first, then finished work and long runs, and every session is reachable', () => {
  assert.deepEqual(rows().map((r) => r.agent.name), ['Tests', 'Review', 'Refactor', 'Map', 'Unnamed', 'UI', 'Notes']);
  assert.equal(rows()[3].long, true);
  assert.equal(rows()[5].long, false);
  assert.equal(sessionRows(null, '', now).length, 0);
});

test('search matches across ship, folder, machine, pane, status, agent and question', () => {
  assert.deepEqual(rows('LAB ship Mule tEsts sample').map((r) => r.agent.name), ['Tests']);
  assert.deepEqual(rows('workshop codex w1:p0 ~/work long').map((r) => r.agent.name), ['Map']);
  assert.deepEqual(rows('needs you').map((r) => r.agent.name), ['Tests','Review']);
  assert.deepEqual(rows('finished').map((r) => r.agent.name), ['Refactor']);
  assert.deepEqual(rows('never existed'), []);
});

test('notifications only mark new transitions and never replay the first snapshot or an existing blocked session', () => {
  const before = rows();
  assert.deepEqual(arrivals(null, before), []);
  assert.deepEqual(arrivals(before, rows()), []);
  const next = structuredClone(state);
  const list = next.machines[0].workspaces[0].agents;
  list[0].status = 'done';
  list[1].status = 'blocked';
  list[3].dialog.question = 'Read notes?';
  assert.deepEqual(arrivals(before, sessionRows(next, '', now)).map((r) => r.agent.name), ['Notes','Map']);
});
