// Runs the herdr-world bridge as a login service, so the world is at
// http://127.0.0.1:4180 whenever you are logged in. On a Mac that is a launchd agent; on
// Linux with systemd it is a user service.
//
//   node bridge/service.mjs install    start it now and at every login
//   node bridge/service.mjs remove     stop it and forget it
//   node bridge/service.mjs status     say whether it is installed and answering
//   node bridge/service.mjs restart    stop and start it again
//   node bridge/service.mjs update     fetch this copy's code again from where it came from
//
// On a Mac the service is one file, ~/Library/LaunchAgents/com.herdr-world.bridge.plist,
// and logs to ~/Library/Logs/herdr-world.log. On Linux it is
// ~/.config/systemd/user/herdr-world.service and logs to the journal
// (journalctl --user -u herdr-world). Where there is neither, start the bridge by hand.
//
// A copy on another machine keeps the place it was copied from in
// ~/.config/herdr-world/origin, as an rsync source such as someone@host:herdr-world/.
// `update` reads that file; the machine holding the original has none. It takes the
// original's last commit (git archive over ssh), not its folder as it stands, so edits
// still being made there stay there; a machine's own fleet.json and keep folder are left
// alone. An original that is not a git checkout is copied as it stands, with a warning. What the
// repository leaves out and a copy needs all the same (LOCAL, the ships' pilots and crew) comes
// with either, as it stands at the original.
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const LABEL = 'com.herdr-world.bridge';
const PORT = Number(process.env.PORT || 4180);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const agents = path.join(os.homedir(), 'Library', 'LaunchAgents');
const plist = path.join(agents, `${LABEL}.plist`);
const log = path.join(os.homedir(), 'Library', 'Logs', 'herdr-world.log');
const domain = `gui/${os.userInfo().uid}`;
const originFile = path.join(os.homedir(), '.config', 'herdr-world', 'origin');
const mac = process.platform === 'darwin';
const UNIT = 'herdr-world.service';
const unit = path.join(os.homedir(), '.config', 'systemd', 'user', UNIT);
const systemd = !mac && systemctl('--version') !== null;
const where = mac ? log : 'journalctl --user -u herdr-world';

function findHerdr() {
  if (process.env.HERDR_BIN) return process.env.HERDR_BIN;
  const places = [...(process.env.PATH || '').split(path.delimiter), '/opt/homebrew/bin', '/usr/local/bin', path.join(os.homedir(), '.local', 'bin')];
  // The terminal Herdr first, then herdr-core, as the bridge itself looks (bridge/herdr.mjs).
  return ['herdr', 'hc'].flatMap((name) => places.map((place) => path.join(place, name))).find((candidate) => existsSync(candidate)) || null;
}

function xml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function launchctl(...args) {
  try {
    return execFileSync('launchctl', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    return null;
  }
}

function systemctl(...args) {
  try {
    return execFileSync('systemctl', ['--user', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    return null;
  }
}

function answering() {
  return new Promise((resolve) => {
    const request = http.get({ host: '127.0.0.1', port: PORT, path: '/', timeout: 2000 }, (response) => {
      response.resume();
      resolve(response.statusCode === 200);
    });
    request.on('error', () => resolve(false));
    request.on('timeout', () => {
      request.destroy();
      resolve(false);
    });
  });
}

async function waitUntilAnswering(seconds) {
  for (let i = 0; i < seconds * 2; i += 1) {
    if (await answering()) return true;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

// The service runs as Interactive: a page waits on every call the bridge makes, and as
// Background it was held to the lowest CPU priority on the machine (4 against 20), so a
// busy Mac starved it and its reads of other machines timed out.
function macPlist(herdr, search) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${xml(process.execPath)}</string>
    <string>${xml(path.join(root, 'bridge', 'server.mjs'))}</string>
  </array>
  <key>WorkingDirectory</key><string>${xml(root)}</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>${xml(search)}</string>
    <key>HERDR_BIN</key><string>${xml(herdr)}</string>
    <key>PORT</key><string>${PORT}</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>ProcessType</key><string>Interactive</string>
  <key>StandardOutPath</key><string>${xml(log)}</string>
  <key>StandardErrorPath</key><string>${xml(log)}</string>
</dict>
</plist>
`;
}

function installMac(herdr, search) {
  return loadMac(macPlist(herdr, search));
}

function loadMac(body) {
  mkdirSync(agents, { recursive: true });
  mkdirSync(path.dirname(log), { recursive: true });
  launchctl('bootout', `${domain}/${LABEL}`);
  writeFileSync(plist, body);
  for (let tries = 0; tries < 20; tries++) {             // bootout returns before the old job is gone
    if (launchctl('bootstrap', domain, plist) !== null) return true;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
  }
  return false;
}

function installLinux(herdr, search) {
  const quote = (value) => `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
  const body = `[Unit]
Description=herdr-world bridge

[Service]
ExecStart=${quote(process.execPath)} ${quote(path.join(root, 'bridge', 'server.mjs'))}
WorkingDirectory=${root}
Environment=${quote(`PATH=${search}`)}
Environment=${quote(`HERDR_BIN=${herdr}`)}
Environment=${quote(`PORT=${PORT}`)}
Restart=always
RestartSec=30

[Install]
WantedBy=default.target
`;
  mkdirSync(path.dirname(unit), { recursive: true });
  writeFileSync(unit, body);
  return systemctl('daemon-reload') !== null && systemctl('enable', UNIT) !== null && systemctl('restart', UNIT) !== null;
}

function searchPath(herdr) {
  return [...new Set([path.dirname(process.execPath), path.dirname(herdr), '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin', '/usr/sbin', '/sbin'])].join(':');
}

async function install() {
  const herdr = findHerdr();
  if (!herdr) {
    console.error('FAILED: neither the herdr nor the hc command was found. Set HERDR_BIN to its full path and run this again.');
    process.exit(1);
  }
  const search = searchPath(herdr);
  if (!(mac ? installMac(herdr, search) : installLinux(herdr, search))) {
    console.error(`FAILED: ${mac ? `launchctl would not load ${plist}` : `systemctl would not start ${unit}`}`);
    process.exit(1);
  }
  const up = await waitUntilAnswering(15);
  console.log(up ? `PASS: herdr-world is running at http://127.0.0.1:${PORT} and will start at every login.` : `FAILED: the service was loaded but is not answering on port ${PORT}. See ${where}`);
  process.exit(up ? 0 : 1);
}

async function remove() {
  if (mac) {
    launchctl('bootout', `${domain}/${LABEL}`);
    rmSync(plist, { force: true });
  } else {
    systemctl('disable', '--now', UNIT);
    rmSync(unit, { force: true });
    systemctl('daemon-reload');
  }
  console.log(`PASS: the login service is removed. ${await answering() ? `Something else is still answering on port ${PORT}.` : 'Nothing is answering on the port.'}`);
}

function loaded() {
  return mac ? launchctl('print', `${domain}/${LABEL}`) !== null : systemctl('is-active', UNIT) !== null;
}

async function status() {
  console.log(`installed: ${existsSync(mac ? plist : unit) ? 'yes' : 'no'}  loaded: ${loaded() ? 'yes' : 'no'}  answering on port ${PORT}: ${await answering() ? 'yes' : 'no'}`);
}

// A restart also moves a Mac's service file to the ProcessType this copy writes, so update
// carries it to every machine. The rest of the file (which node, which herdr) stays as installed.
const PROCESS_TYPE = /(<key>ProcessType<\/key><string>)([^<]*)(<\/string>)/;

async function restart() {
  const old = mac && existsSync(plist) ? readFileSync(plist, 'utf8') : '';
  const kind = old.match(PROCESS_TYPE)?.[2];
  if (kind && kind !== 'Interactive') {
    if (!loadMac(old.replace(PROCESS_TYPE, '$1Interactive$3'))) {
      console.error(`FAILED: launchctl would not load ${plist}`);
      process.exit(1);
    }
    console.log(`PASS: rewrote ${plist}`);
  } else if ((mac ? launchctl('kickstart', '-k', `${domain}/${LABEL}`) : existsSync(unit) ? systemctl('restart', UNIT) : null) === null) {
    console.error('FAILED: the login service is not installed here.');
    process.exit(1);
  }
  const up = await waitUntilAnswering(15);
  console.log(up ? 'PASS: restarted and answering.' : `FAILED: restarted but not answering on port ${PORT}. See ${where}`);
  process.exit(up ? 0 : 1);
}

async function update() {
  if (!existsSync(originFile)) {
    console.error(`FAILED: ${originFile} is missing, so this copy does not know where it came from. The original has no such file.`);
    process.exit(1);
  }
  const origin = readFileSync(originFile, 'utf8').trim();
  const at = origin.indexOf(':');
  const host = at > 0 ? origin.slice(0, at) : null;
  const folder = (at > 0 ? origin.slice(at + 1) : origin).replace(/\/+$/, '') || '.';
  const archive = ['git', '-C', folder, 'archive', '--format=tar', 'HEAD'];
  let tar = null;
  try {
    tar = host
      ? execFileSync('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', host, archive.map((word) => `'${word.replace(/'/g, "'\\''")}'`).join(' ')], { maxBuffer: 1024 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
      : execFileSync(archive[0], archive.slice(1), { maxBuffer: 1024 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    tar = null;                                       // not a git checkout there, or git is missing
  }
  if (tar) {
    try {
      execFileSync('tar', ['-x', '-C', root], { input: tar, stdio: ['pipe', 'inherit', 'inherit'] });
    } catch {
      console.error(`FAILED: could not unpack the last commit of ${origin}`);
      process.exit(1);
    }
    console.log(`PASS: copied the last commit of ${origin}`);
    for (const own of LOCAL) copyLocal(origin, host, folder, own);
  } else {
    console.error(`WARNING: ${origin} is not a git checkout this machine can read, so it is copied as it stands, edits in progress included`);
    try {
      execFileSync('rsync', rsyncArgs(origin, root), { stdio: ['ignore', 'inherit', 'inherit'] });
    } catch {
      console.error(`FAILED: could not copy from ${origin}`);
      process.exit(1);
    }
    console.log(`PASS: copied from ${origin}`);
  }
  if ((mac || systemd) && loaded()) await restart();
}

// What the repository leaves out and a copy needs all the same: the original's own folders, copied
// as they stand once its last commit is unpacked and kept the same as the original's, so what it
// no longer has goes here too. world/people/cast holds the ships' pilots and crew, which stay out
// of the repository (world/people/.gitignore): a copy without it has no pilots by its ships and
// nobody aboard them, and one copied by hand never hears of a change.
export const LOCAL = ['world/people/cast'];

// rsync's words for one such folder of the origin's, over this copy's.
export function localArgs(origin, root, folder) {
  const base = origin.endsWith(':') ? origin : `${origin.replace(/\/+$/, '')}/`;
  return ['-a', '--delete', '-e', 'ssh -o BatchMode=yes -o ConnectTimeout=10', `${base}${folder}/`, `${path.join(root, folder)}${path.sep}`];
}

// One of the original's own folders, where it has it: said when it is copied and when it could not
// be, and never the update's failure. `base` is the original's folder there, `host` its machine or null.
function copyLocal(origin, host, base, folder) {
  const there = path.posix.join(base, folder);
  try {
    if (host) execFileSync('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', host, `test -d '${there.replace(/'/g, "'\\''")}'`], { stdio: 'ignore' });
    else if (!existsSync(there)) return;
  } catch {
    return;                                           // the original has none, as a fresh checkout of the repository has none
  }
  try {
    mkdirSync(path.join(root, folder), { recursive: true });
    execFileSync('rsync', localArgs(origin, root, folder), { stdio: ['ignore', 'inherit', 'inherit'] });
    console.log(`PASS: copied ${folder} as it stands at ${origin}`);
  } catch {
    console.error(`WARNING: could not copy ${folder} from ${origin}, so this copy keeps what it had`);
  }
}

// rsync's words for copying the origin's folder as it stands over this copy. The origin is read
// as a folder whose contents are copied (a trailing slash is added when it has none), so the
// excludes that start with a slash are anchored at its top: only the top-level fleet.json,
// this machine's own, is kept out, and a fleet.json deeper in is copied like any file.
export function rsyncArgs(origin, root) {
  const from = origin.endsWith('/') ? origin : `${origin}/`;
  return ['-a', '-e', 'ssh -o BatchMode=yes -o ConnectTimeout=10', '--exclude', '.git', '--exclude', '.impeccable', '--exclude', '/fleet.json', from, `${root}${path.sep}`];
}

// Run only as `node bridge/service.mjs ...`, so a test can import what is above.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const action = { install, remove, status, restart, update }[process.argv[2]];
  if (!action) {
    console.error('Usage: node bridge/service.mjs install | remove | status | restart | update');
    process.exit(2);
  }
  if (!mac && !systemd && action !== update) {
    console.error('This machine has neither launchd nor a systemd user session, so there is no login service to set up. Start the bridge by hand: node bridge/server.mjs');
    process.exit(1);
  }
  await action();
}
