#!/usr/bin/env node
// The herdr-world command.
//
//   herdr-world [start]      the hangar over this machine's own Herdr
//   herdr-world demo         the hangar over a made-up fleet; needs no Herdr
//   herdr-world check        what the running bridge sees, one line per machine
//   herdr-world service ...  start it at every login: install, status, restart, remove, update
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const HELP = [
  'herdr-world: every coding agent on every machine in one 3D hangar, over Herdr', '',
  'Usage: herdr-world [command] [--port <port>]', '',
  '  start      start the bridge on this machine\'s own Herdr (the default)',
  '  demo       start it on a made-up fleet: 5 machines, 20 sessions, no Herdr needed',
  '  check      print what the running bridge sees, one line per machine',
  '  service    run it at every login: install, status, restart, remove or update', '',
  '  --open          start: open the browser too; one that is running already is only opened',
  '  --port <port>   the port to serve on (start: 4180; demo: the first free one from 4280)',
  '  --no-open       demo: do not open the browser',
  '  --version, --help',
].join('\n');

const at = (file) => fileURLToPath(new URL('../' + file, import.meta.url));
const args = process.argv.slice(2);
const fail = (message) => {
  console.error('FAILED: ' + message);
  process.exit(1);
};
const flag = (name) => args.includes(name) && Boolean(args.splice(args.indexOf(name), 1));
let port = null;
if (args.includes('--port')) {
  const [, given] = args.splice(args.indexOf('--port'), 2);
  port = Number(given);
  if (!Number.isInteger(port) || port < 1 || port > 65535) fail('--port takes a number from 1 to 65535');
}

// The bridge and its two helpers are run as they always were, as commands of their own.
function hand(file, rest, onLine = null) {
  // A Herdr plugin's command is told which herdr is the one it runs in.
  const herdr = process.env.HERDR_BIN ?? process.env.HERDR_BIN_PATH;
  const child = spawn(process.execPath, [at(file), ...rest], { stdio: ['inherit', onLine ? 'pipe' : 'inherit', 'inherit'], env: { ...process.env, ...(herdr && { HERDR_BIN: herdr }), ...(port && { PORT: String(port) }) } });
  child.stdout?.on('data', (chunk) => {
    process.stdout.write(chunk);
    onLine(String(chunk));
  });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill(signal));
  child.on('close', (code, signal) => process.exit(signal ? 0 : code));
}

function browse(url) {
  const [command, ...rest] = process.platform === 'darwin' ? ['open', url] : ['xdg-open', url];
  spawn(command, rest, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

// Start the bridge and open the page, or only open it where one is running already.
async function open() {
  const url = 'http://127.0.0.1:' + (port ?? (Number(process.env.PORT) || 4180));
  const page = await fetch(url, { signal: AbortSignal.timeout(5000) }).then((answer) => answer.text()).catch(() => '');
  if (page.includes('herdr-world')) {
    console.log('herdr-world is running already at ' + url);
    browse(url);
    return;
  }
  let opened = false;
  hand('bridge/server.mjs', [], (line) => {
    if (opened || !line.includes(url)) return;
    opened = true;
    browse(url);
  });
}

// An action of the Herdr plugin (herdr-plugin.toml): open the pane that runs the bridge.
function plugin(entry) {
  if (!['hangar', 'demo'].includes(entry)) fail('the plugin has no pane ' + entry);
  const { status } = spawnSync(process.env.HERDR_BIN_PATH ?? 'herdr', ['plugin', 'pane', 'open', '--plugin', process.env.HERDR_PLUGIN_ID ?? 'herdr-world', '--entrypoint', entry], { stdio: 'inherit' });
  process.exitCode = status ?? 1;
}

async function demo() {
  const { startDemo } = await import('../demo/start.mjs');
  const quiet = flag('--no-open') || !process.stdout.isTTY || Boolean(process.env.CI);
  if (args.length) fail('demo takes no ' + args[0]);
  const running = await startDemo({ port: port ?? (Number(process.env.PORT) || 0), onLine: (text) => /WARNING|FAILED/.test(text) && process.stderr.write(text) });
  console.log('herdr-world demo: a made-up fleet of 5 machines and 20 sessions. Nothing in it is real and nothing is run.');
  console.log('  open     ' + running.base);
  console.log('  answers  go only to ' + running.log);
  console.log('  stop     Ctrl+C');
  let stopping = false;
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, async () => {
    if (stopping) return;
    stopping = true;
    await running.stop();
    process.exit(0);
  });
  running.closed.then(() => !stopping && fail('the bridge stopped'));
  if (!quiet) browse(running.base);
}

const major = Number(process.versions.node.split('.')[0]);
const command = args[0]?.startsWith('-') ? args[0] : args.shift() ?? 'start';
if (major < 22) fail('herdr-world needs Node 22 or later; this is Node ' + process.versions.node);
else if (command === '--help' || command === '-h' || command === 'help') console.log(HELP);
else if (command === '--version' || command === '-V') console.log('herdr-world ' + JSON.parse(readFileSync(at('package.json'), 'utf8')).version);
else if (command === 'demo') await demo().catch((error) => fail(error.message));
else if (command === 'start' && flag('--open')) await open();
else if (command === 'plugin' && args.length === 1) plugin(args[0]);
else if (command === 'start' && !args.length) hand('bridge/server.mjs', []);
else if (command === 'check') hand('bridge/check.mjs', args);
else if (command === 'service') hand('bridge/service.mjs', args);
else {
  console.error(HELP);
  process.exitCode = 1;
}
