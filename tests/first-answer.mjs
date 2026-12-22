// From one command to a made-up question answered: the demo fleet started the way a stranger
// starts it, its first waiting question read from the page's own stream, one answer sent the
// way the page sends it, and that answer found in the stand-in's input log.
//
//   node tests/first-answer.mjs [the herdr-world command]     default: this checkout's bin/herdr-world.mjs
//
// It prints how long each step took and exits 1 if any did not happen. CI runs it against the
// package as installed from its tarball (.github/workflows/ci.yml).
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const given = process.argv[2];
const [command, first] = given ? [given, []] : [process.execPath, [fileURLToPath(new URL('../bin/herdr-world.mjs', import.meta.url))]];
const home = mkdtempSync(join(tmpdir(), 'world-first-'));
// PORT names the port to use; without it, any free one on this machine.
let port = Number(process.env.PORT) || 0;
if (!port) {
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
}
const base = `http://127.0.0.1:${port}`;
const began = Date.now();
const since = () => `${((Date.now() - began) / 1000).toFixed(2)} s`;
const child = spawn(command, [...first, 'demo', '--no-open', '--port', String(port)], { env: { PATH: process.env.PATH, HOME: home, HERDR_WORLD_KEEP: join(home, 'keep') }, stdio: 'ignore' });
process.once('exit', () => child.kill());
const fail = (why) => {
  console.error(`FAILED: ${why}`);
  process.exit(1);
};
const limit = setTimeout(() => fail('not done within 60 s'), 60000);
try {
  let token = null;
  while (!token) {
    token = await fetch(base).then((response) => response.text()).then((page) => page.match(/herdr-world-token" content="([0-9a-f]+)"/)?.[1] ?? null).catch(() => null);
    if (!token) await new Promise((resolve) => setTimeout(resolve, 50));
  }
  console.log(`the page was served ${since()} after the command was started`);
  const reader = (await fetch(`${base}/events?t=${token}`)).body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  let asked = null;
  while (!asked) {
    const { value, done } = await reader.read();
    if (done) fail('the bridge stopped sending');
    buffer += value;
    for (const frame of buffer.split('\n\n').slice(0, -1)) {
      if (!frame.startsWith('data: ')) continue;
      for (const machine of JSON.parse(frame.slice(6)).machines) for (const space of machine.workspaces) for (const agent of space.agents) if (!asked && agent.dialog?.revision && agent.dialog.options.length) asked = { ...agent, machine: machine.id, where: machine.name };
    }
    buffer = buffer.slice(buffer.lastIndexOf('\n\n') + 2);
  }
  console.log(`a waiting question reached the page ${since()} after the command was started: "${asked.dialog.question}" on ${asked.where} (made up)`);
  const sent = await fetch(`${base}/api/keys`, {
    method: 'POST', headers: { 'x-herdr-world': token, origin: base, 'content-type': 'application/json' },
    body: JSON.stringify({ machine: asked.machine, pane: asked.pane, keys: [asked.dialog.options[0].key], seq: asked.seq, revision: asked.dialog.revision }),
  });
  if (sent.status !== 200) fail(`the answer was refused with ${sent.status}: ${await sent.text()}`);
  const log = join(home, 'keep', 'demo-input.jsonl');
  const lines = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map((line) => JSON.parse(line)) : [];
  const landed = lines.find((line) => line.machine === asked.machine && line.pane === asked.pane && line.cmd === 'send-keys' && line.args[0] === asked.dialog.options[0].key);
  if (!landed || lines.length !== 1) fail(`the stand-in's input log does not hold exactly that answer: ${JSON.stringify(lines)}`);
  console.log(`the answer "${asked.dialog.options[0].label}" was in the stand-in's input log ${since()} after the command was started, and nowhere else`);
  reader.cancel().catch(() => {});
} finally {
  clearTimeout(limit);
  child.kill();
  await once(child, 'close').catch(() => {});
  rmSync(home, { recursive: true, force: true });
}
