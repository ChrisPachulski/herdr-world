#!/usr/bin/env node
// The herdr-world command: one word for what the files under bridge/ do.
//
//   npx herdr-world demo       a made-up fleet, no Herdr needed, opened in the browser
//   npx herdr-world            the bridge over your own Herdr, as `node bridge/server.mjs`
//
// It has no dependencies and builds nothing: it starts the same files a checkout runs. It is
// also what the Herdr plugin (herdr-plugin.toml) runs: the plugin's panes are `herdr-world
// bridge` and `herdr-world demo`, and its actions are `herdr-world open`.
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pack = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
export const USAGE = `herdr-world ${pack.version}: every coding agent on every machine in one hangar

Usage: herdr-world [command] [options]

  (no command)      start the bridge over your own Herdr, then open http://127.0.0.1:4180
  demo              a made-up fleet of 5 machines and 20 sessions, with no Herdr, opened in the browser
  open              open the running bridge's page in the browser (--demo: the demo's)
  check [seconds]   one line per machine: what the running bridge sees
  doctor            which Herdr this machine has, and whether herdr-world knows how to speak to it
  service <word>    install, status, restart, remove or update the bridge as a login service

Options:
  --port <n>        the port to serve on or look at (default 4180, the demo 4181); PORT does the same
  --no-open         with demo: do not open the browser
  --start           with open, inside Herdr: if no bridge answers, ask Herdr to open the plugin's pane first
  --version, --help

The page is served on 127.0.0.1 only, and only to the account that runs the bridge.
`;

// The command line as a command, its words and its options. `port` is null unless one was given.
export function parseArgs(argv) {
  const words = [];
  const options = { port: null, open: true, start: false, demo: false, help: false, version: false };
  for (let i = 0; i < argv.length; i += 1) {
    const word = argv[i];
    if (word === '--port') options.port = Number(argv[(i += 1)]);
    else if (word.startsWith('--port=')) options.port = Number(word.slice(7));
    else if (word === '--no-open') options.open = false;
    else if (word === '--start') options.start = true;
    else if (word === '--demo') options.demo = true;
    else if (word === '--help' || word === '-h') options.help = true;
    else if (word === '--version' || word === '-V') options.version = true;
    else if (word.startsWith('-')) return { error: `herdr-world does not know the option ${word}` };
    else words.push(word);
  }
  if (options.port !== null && !(Number.isInteger(options.port) && options.port > 0 && options.port < 65536)) return { error: 'a port is a whole number from 1 to 65535' };
  const command = words[0] === 'demo' ? 'demo' : words[0] ?? (options.demo ? 'demo' : 'bridge');
  if (command === 'demo') options.demo = true;
  if (!['bridge', 'demo', 'open', 'check', 'doctor', 'service'].includes(command)) return { error: `herdr-world has no command ${command}` };
  return { command, words: words.slice(1), options };
}

// The port a command serves on or looks at: the one given, else PORT, else the usual one.
export function portFor(options, env) {
  return options.port ?? (Number(env.PORT) || (options.demo ? 4181 : 4180));
}

// The command that opens an address in this system's browser, or null where there is none to name.
export function opener(platform = process.platform) {
  return platform === 'darwin' ? ['open'] : platform === 'win32' ? ['cmd', '/c', 'start', ''] : platform === 'linux' ? ['xdg-open'] : null;
}

function show(address) {
  const command = opener();
  console.log(`herdr-world: ${address}`);
  if (!command) return;
  // A machine with no browser to open, a server say, just leaves the address printed above.
  spawn(command[0], [...command.slice(1), address], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

// Whether a bridge answers on that port: it gives its page, or refuses another account's.
async function answering(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(1500) });
    return response.status === 200 || response.status === 403 || response.status === 503;
  } catch {
    return false;
  }
}

async function waitFor(port, ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (await answering(port)) return true;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return false;
}

// Start one of this package's own files as the program, with this terminal as its own.
function hand(file, args, env = {}) {
  const child = spawn(process.execPath, [path.join(root, file), ...args], { stdio: 'inherit', env: { ...process.env, ...env } });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill(signal));
  child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
  return child;
}

async function main(argv) {
  const parsed = parseArgs(argv);
  if (parsed.error) {
    console.error(`${parsed.error}\n\n${USAGE}`);
    process.exit(2);
  }
  const { command, words, options } = parsed;
  if (options.help) return void console.log(USAGE);
  if (options.version) return void console.log(`herdr-world ${pack.version}`);
  const port = portFor(options, process.env);
  // Inside a Herdr plugin, Herdr says where its own binary is: that is the Herdr to speak to.
  const herdr = process.env.HERDR_BIN || process.env.HERDR_BIN_PATH;
  if (command === 'bridge') return void hand('bridge/server.mjs', [], { PORT: String(port), ...(herdr && { HERDR_BIN: herdr }) });
  if (command === 'demo') {
    hand('bridge/server.mjs', ['--demo'], { PORT: String(port) });
    if (options.open && (await waitFor(port, 15000))) show(`http://127.0.0.1:${port}`);
    return;
  }
  if (command === 'check') return void hand('bridge/check.mjs', words, { PORT: String(port) });
  if (command === 'doctor') return void hand('bridge/herdr.mjs', [], herdr ? { HERDR_BIN: herdr } : {});
  if (command === 'service') return void hand('bridge/service.mjs', words);
  // open: the page of a bridge that is already running. As a Herdr plugin action it may first
  // ask Herdr to open the plugin's own pane, where the bridge then runs for as long as the pane does.
  if (!(await answering(port)) && options.start && process.env.HERDR_BIN_PATH && process.env.HERDR_PLUGIN_ID) {
    const asked = spawnSync(process.env.HERDR_BIN_PATH, ['plugin', 'pane', 'open', '--plugin', process.env.HERDR_PLUGIN_ID, '--entrypoint', options.demo ? 'demo' : 'bridge', '--no-focus'], { encoding: 'utf8' });
    if (asked.status !== 0) console.error(`herdr-world: Herdr did not open the plugin's pane: ${(asked.stderr || asked.stdout || '').trim().split('\n').pop()}`);
    await waitFor(port, 15000);
  }
  if (!(await answering(port))) {
    console.error(`herdr-world: no bridge answers on port ${port}. Start one with \`herdr-world${options.demo ? ' demo' : ''}\`.`);
    process.exit(1);
  }
  show(`http://127.0.0.1:${port}`);
}

// Installed as a package, the command is a link to this file: it is this file all the same.
const started = (() => {
  try {
    return realpathSync(process.argv[1]);
  } catch {
    return null;
  }
})();
if (started === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
