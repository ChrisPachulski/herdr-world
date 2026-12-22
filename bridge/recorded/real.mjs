// A real Herdr, started headless in a home of its own, for the recorder and for the test that
// holds the bridge to a released binary (bridge/herdr.real.test.mjs). Nothing of the caller's
// own Herdr is touched: the home, the config and the socket are all in a fresh folder.
//
// The folder is made under HERDR_WORLD_TMP, or the system's temporary folder: a Unix socket's
// path may be about a hundred characters at most, so it has to be a short one.
import { execFile, spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const STANDIN = fileURLToPath(new URL('../../tests/standin/claude', import.meta.url));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// `more` is added to the environment the server, and so every pane's shell, starts with.
export async function startReal(bin, more = {}) {
  const home = mkdtempSync(path.join(process.env.HERDR_WORLD_TMP || os.tmpdir(), 'hw-'));
  for (const folder of ['.config', 'run']) mkdirSync(path.join(home, folder), { recursive: true, mode: 0o700 });
  const env = {
    PATH: process.env.PATH, HOME: home, SHELL: '/bin/sh', TERM: 'xterm-256color', XDG_CONFIG_HOME: path.join(home, '.config'), XDG_RUNTIME_DIR: path.join(home, 'run'),
    XDG_STATE_HOME: path.join(home, '.local', 'state'), XDG_DATA_HOME: path.join(home, '.local', 'share'), HERDR_SOCKET_PATH: path.join(home, 'h.sock'), ...more,
  };
  // One command, with what it printed and how it ended, whatever that was.
  const run = (argv, timeout = 20000) => new Promise((resolve) => {
    execFile(bin, argv, { env, timeout, maxBuffer: 32 * 1024 * 1024 }, (error, stdout, stderr) => resolve({ argv, code: error ? error.code ?? 1 : 0, stdout, stderr }));
  });
  const server = spawn(bin, ['server'], { env, stdio: 'ignore' });
  const stop = async () => {
    await run(['server', 'stop'], 5000);
    server.kill();
    rmSync(home, { recursive: true, force: true });
  };
  for (let tries = 0; tries < 50; tries += 1) {
    if (/status: running/.test((await run(['status', 'server'])).stdout)) return { bin, home, env, run, stop };
    await wait(200);
  }
  await stop();
  throw new Error(`the Herdr at ${bin} did not start its server`);
}

// Run `check` until it gives something, at most `limit` ms.
export async function eventually(check, limit = 20000) {
  const until = Date.now() + limit;
  for (;;) {
    const found = await check();
    if (found) return found;
    if (Date.now() > until) throw new Error('waited too long');
    await wait(250);
  }
}
