// The hall's pin (pin.mjs): what it holds and what it lets through.
//   bash ~/.claude/tools/heavy/heavy suite --cwd <rig> -- pin.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { pinner } from './pin.mjs';

const space = (id, ship = null, slot = null, agents = []) => ({ id, label: id, ship, slot, agents });
const machine = (id, slot, workspaces, more = {}) => ({ id, slot, berths: 8, source: 'herdr', online: true, error: null, workspaces, ...more });
const picture = (machines, free = []) => ({ host: 'here', free, machines });
const layout = (state) => state.machines.map((m) => [m.id, m.slot, m.workspaces.filter((w) => w.ship).map((w) => [w.ship, w.slot])]);
const first = () => picture([machine('a', 'hub', [space('w1', 'falcon', 0), space('w2', 'bebop', 1), space('w3')]), machine('b', 'near-left', [space('v1', 'tardis', 4)])], ['heron']);

test('nothing is pinned until every machine has answered or failed once', () => {
  const hall = pinner();
  const early = picture([machine('a', 'hub', [space('w1', 'falcon', 0)]), machine('b', 'near-left', [], { online: false, error: 'not polled yet' })]);
  assert.equal(hall.take(early, 10), false);
  assert.deepEqual(hall.log.waiting, ['b']);
  assert.equal(hall.log.at, null);
  const grown = picture([machine('a', 'hub', [space('w1', 'falcon', 0), space('w2', 'bebop', 1)]), machine('b', 'near-left', [space('v1', 'tardis', 4)])]);
  const before = JSON.stringify(grown);
  assert.equal(hall.take(grown, 900), false);
  assert.equal(JSON.stringify(grown), before);
  assert.deepEqual([hall.log.at, hall.log.machines, hall.log.ships], [900, 2, 3]);
});

test('a machine that failed its first read, or has no source, does not keep the pin waiting', () => {
  const hall = pinner();
  hall.take(picture([machine('a', 'hub', [space('w1', 'falcon', 0)]), machine('b', 'near-left', [], { online: false, error: 'no answer in time' }), machine('c', 'far-left', [], { online: false, source: 'none', error: 'not polled yet' })]), 5);
  assert.equal(hall.log.at, 5);
});

test('the same layout passes untouched, with its sessions as sent', () => {
  const hall = pinner();
  hall.take(first(), 1);
  const next = first();
  next.machines[0].workspaces[0].agents = [{ key: 'k', status: 'working' }];
  next.machines[1].online = false;
  const before = JSON.stringify(next);
  assert.equal(hall.take(next, 2), false);
  assert.equal(JSON.stringify(next), before);
  assert.deepEqual(hall.log.held, []);
});

test('a space that closes keeps its ship on its berth, and the ship is not offered as free', () => {
  const hall = pinner();
  hall.take(first(), 1);
  const next = first();
  next.machines[0].workspaces.splice(1, 1);
  next.free.push('bebop');
  assert.equal(hall.take(next, 2), true);
  assert.deepEqual(layout(next), layout(first()));
  assert.deepEqual(next.free, ['heron']);
  assert.deepEqual(hall.log.held, ['a: the space on bebop closed']);
});

test('a new space gets no ship, a changed berth and a moved pairing go back', () => {
  const hall = pinner();
  hall.take(first(), 1);
  const next = first();
  next.machines[0].workspaces[2].ship = 'heron';
  next.machines[0].workspaces[2].slot = 2;
  next.machines[0].workspaces[0].slot = 5;
  next.machines[1].workspaces[0].ship = 'wasp';
  next.free = [];
  assert.equal(hall.take(next, 2), true);
  assert.deepEqual(layout(next), layout(first()));
  assert.equal(next.machines[0].workspaces[2].ship, null);
  assert.deepEqual(hall.log.held.sort(), ['a: a new space on heron', 'a: falcon changed berth', 'b: tardis left its space']);
});

test('a ship that moves to another machine stays where it stood', () => {
  const hall = pinner();
  hall.take(first(), 1);
  const next = first();
  next.machines[1].workspaces = [];
  next.machines[0].workspaces.push(space('w9', 'tardis', 3));
  hall.take(next, 2);
  assert.deepEqual(layout(next), layout(first()));
});

test('a machine that leaves stands as it stood, and one that joins stays off the deck', () => {
  const hall = pinner();
  hall.take(first(), 1);
  const next = first();
  next.machines.splice(1, 1, machine('c', 'far-right', [space('x1', 'wasp', 0)]));
  assert.equal(hall.take(next, 2), true);
  assert.deepEqual(layout(next), [['a', 'hub', [['falcon', 0], ['bebop', 1]]], ['b', 'near-left', [['tardis', 4]]], ['c', null, []]]);
  assert.deepEqual(hall.log.held.sort(), ['b left the fleet', 'b: the space on tardis closed', 'c joined the fleet']);
});

test('the held layout stays held message after message, and a space that comes back is live again', () => {
  const hall = pinner();
  hall.take(first(), 1);
  const gone = first();
  gone.machines[0].workspaces.splice(1, 1);
  hall.take(gone, 2);
  hall.take(JSON.parse(JSON.stringify(gone)), 3);
  const back = first();
  back.machines[0].workspaces[1].agents = [{ key: 'new', status: 'idle' }];
  assert.equal(hall.take(back, 4), false);
  assert.deepEqual(back.machines[0].workspaces[1].agents, [{ key: 'new', status: 'idle' }]);
});
