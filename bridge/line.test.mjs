import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ask, asRequest, createLine, first } from './line.mjs';
import { Herdr, nap } from '../tests/simfleet.mjs';

async function herdr(t, agents = 2) {
  const dir = mkdtempSync(join(tmpdir(), 'hl-'));
  const server = new Herdr('SAMPLE', dir, agents);
  await server.start();
  t.after(async () => {
    await server.stop().catch(() => {});
    rmSync(dir, { recursive: true, force: true });
  });
  return server;
}

// A line to it, with what it was told, in order.
function lineTo(t, server, more = {}) {
  const told = [];
  const line = createLine({ find: async () => server.path, pause: () => 30, onUp: () => told.push('up'), onNews: (urgent) => told.push(urgent ? 'urgent' : 'small'), onDown: () => told.push('down'), ...more });
  t.after(() => line.close());
  return { line, told };
}

async function until(test, ms = 5000) {
  for (const end = Date.now() + ms; Date.now() < end; await nap(5)) if (test()) return;
  assert.fail('it did not come in time');
}

test('only commands that read go over the line, and each asks for what its words say', () => {
  assert.equal(asRequest(['api', 'snapshot']).method, 'session.snapshot');
  assert.deepEqual(asRequest(['agent', 'read', 'w1:p1', '--source', 'recent-unwrapped', '--lines', '60', '--format', 'ansi']).params, { target: 'w1:p1', source: 'recent_unwrapped', lines: 60, format: 'ansi' });
  for (const args of [['agent', 'send-keys', 'w1:p1', '1'], ['agent', 'prompt', 'w1:p1', 'go on'], ['pane', 'close', 'w1:p1'], ['machine', 'list', '--json'], ['agent', 'read', 'w1:p1'], ['agent', 'read', 'w1:p1', '--source', 'visible', '--new', 'x']]) assert.equal(asRequest(args), null, args.join(' '));
});

test('a request gives what the command would print, and a refusal of Herdr\'s is told from a line that broke', async (t) => {
  const server = await herdr(t);
  const { params, print } = asRequest(['agent', 'read', 'w1:p2', '--source', 'visible', '--lines', '10']);
  assert.equal(print(await ask(server.path, 'agent.read', params, 1000)), 'Working on sample 2.');
  await assert.rejects(ask(server.path, 'agent.read', { target: 'w1:p9', source: 'visible' }, 1000), (error) => error.said && JSON.parse(error.stderr).error.code === 'agent_not_found');
  server.faults = { cut: true };
  await assert.rejects(ask(server.path, 'session.snapshot', {}, 1000), (error) => !error.said && /half way/.test(error.message));
  server.faults = { half: true };
  await assert.rejects(ask(server.path, 'session.snapshot', {}, 100), (error) => !error.said && /in time/.test(error.message));
  await server.stop();
  await assert.rejects(ask(server.path, 'ping', {}, 1000), (error) => !error.said);
  await server.start();
});

test('a line tells of a change of state at once, also in a pane that came after it opened', async (t) => {
  const server = await herdr(t);
  const { line, told } = lineTo(t, server);
  await until(() => told.includes('up'));
  line.watch(['w1:p1', 'w1:p2']);
  await until(() => told.includes('urgent'));
  told.length = 0;
  server.set('w1:p1', 'blocked');
  await until(() => told.includes('urgent'));
  const pane = server.add();
  told.length = 0;
  line.watch(['w1:p1', 'w1:p2', pane]);
  await until(() => told.includes('urgent'));
  told.length = 0;
  server.set(pane, 'blocked');
  await until(() => told.includes('urgent'));
  assert.ok(!told.includes('down'));
});

test('a pane that has gone by the time it is watched asks for another look, not another line', async (t) => {
  const server = await herdr(t);
  const { line, told } = lineTo(t, server);
  await until(() => told.includes('up'));
  line.watch(['w1:p1', 'w1:p7']);
  await until(() => told.includes('urgent'));
  assert.equal(line.up, true);
  line.watch(['w1:p1']);
  await nap(50);
  told.length = 0;
  server.set('w1:p1', 'blocked');
  await until(() => told.includes('urgent'));
});

test('a line that ends says so and opens again when Herdr is back', async (t) => {
  const server = await herdr(t);
  const { line, told } = lineTo(t, server);
  await until(() => told.includes('up'));
  line.watch(['w1:p1']);
  await until(() => told.includes('urgent'));
  await server.restart(100);
  await until(() => told.filter((word) => word === 'up').length === 2);
  assert.ok(told.indexOf('down') < told.lastIndexOf('up'));
  assert.equal(line.up, true);
});

test('a request left over from a line that ended does not end the next one', async (t) => {
  const server = await herdr(t);
  const { line, told } = lineTo(t, server);
  await until(() => told.includes('up'));
  server.faults = { half: true };
  const old = line.ask('session.snapshot', {}, 400);
  old.catch(() => {});
  line.drop('test');
  server.faults = {};
  await until(() => told.filter((word) => word === 'up').length === 2);
  await assert.rejects(old);
  await nap(450);
  assert.equal(line.up, true);
});

test('the second way starts when the first is late or broke, and Herdr\'s own refusal stands', async () => {
  const after = (ms, value) => nap(ms).then(() => { if (value instanceof Error) throw value; return value; });
  let started = 0;
  const second = (ms, value) => () => { started += 1; return after(ms, value); };
  assert.equal(await first(after(5, 'line'), 50, second(5, 'command')), 'line');
  await nap(60);
  assert.equal(started, 0, 'nothing is started when the line answers in time');
  let late = 0;
  assert.equal(await first(after(200, 'line'), 20, second(5, 'command'), () => (late += 1)), 'command');
  assert.equal(late, 1);
  assert.equal(await first(after(60, 'line'), 20, second(200, 'command'), () => (late += 1)), 'line', 'a line that is only slow still wins');
  await nap(200);
  assert.equal(late, 1);
  const began = Date.now();
  assert.equal(await first(after(5, new Error('broke')), 5000, second(5, 'command')), 'command');
  assert.ok(Date.now() - began < 2000, 'a line that broke is not waited for');
  started = 0;
  await assert.rejects(first(after(5, Object.assign(new Error('gone'), { said: true })), 50, second(5, 'command')), /gone/);
  await nap(60);
  assert.equal(started, 0);
  await assert.rejects(first(after(5, new Error('broke')), 50, second(5, new Error('down'))), /down/);
});
