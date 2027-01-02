// herdr-world bridge.
//
//   node bridge/server.mjs          then open http://127.0.0.1:4180
//   node bridge/service.mjs install start it at every login instead
//
// It asks Herdr on this machine and on every saved machine what their agents are doing,
// keeps one picture of the fleet, serves the world page on localhost only, and types the
// owner's replies into the pane they name. When the owner says so on the page it also
// starts a new session in a workspace, and closes one. It gives every workspace a ship from
// the fleet's one pool (never one that a space on another machine holds), a berth in its
// machine's bay, and the seed its solar system is worked out from, and keeps them in
// ~/.config/herdr-world/berths.json. It has no dependencies.
//
// Every machine's spaces are berthed by the bridge on that machine, where one runs (`bridge`
// in fleet.json). The other bridges read its pairings over ssh, the link Herdr itself uses,
// and a ship picked for a new space on another machine's page is sent to it as a claim.
// When the owner moves a space to another ship from the stores, the spaces sharing its ship
// move with it, the old ship goes back to the stores, and the ship the owner chose stays with
// them; for a space on another machine that pick is sent the same way, as a claim.
// Where no such bridge answers, a bridge berths that machine's spaces by its own rule, and a
// machine with no bridge of its own has its claims sent to the bridge that berths it instead.
//
// Environment: PORT (default 4180), HERDR_BIN (default "herdr", or "hc" where there is no herdr:
// bridge/herdr.mjs says which versions of each it knows), HERDR_WORLD_FLEET (another
// fleet file to read in place of fleet.json, for looking at ships that are not docked),
// HERDR_WORLD_KEEP (another folder to keep the pairings in, so a trial leaves the real ones alone).
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { meterOf, plainOf } from '../world/screen.js';
import { createDialogs, createStream, indexSnapshot } from './live.mjs';
import { createHerdr, PANE, socketOf } from './herdr.mjs';
import { answer, stopKeys } from './answer.mjs';
import { readScreen } from './reader.mjs';
import { changed, createFar, createKnock, socketDir } from './far.mjs';
import { asRequest, createLine } from './line.mjs';
import { createPacked } from './packed.mjs';
import { createHearing, createWaits } from './waits.mjs';
import { ADVISER, createAdvice } from './advice.mjs';
export { parseDialog } from './live.mjs';
import { CATALOG } from '../world/ships/catalog.js';
import { LEVELS, DEFAULT } from '../world/graphics.js';
import { MANY } from '../world/galaxy.js';
import { tidyName, defaultTab, defaultSpace, mayName, due, screenText, sessionPrompt, spacePrompt, findClaude, asker, RECHECK } from './names.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// A guest goes first. Reading the names needs neither 3D code nor a scan of the ship sources.
export const KNOWN = new Set(CATALOG.filter((ship) => ship.after).map((ship) => ship.id));
// Each ship's size, from world/ships/sizes.json (world/ships/sizes.mjs keeps it), so a ship
// is never berthed where it and the one in front of it or behind it cannot both be.
export const SIZES = shipSizes(path.join(root, 'world', 'ships', 'sizes.json'));
const ROOF = 32 - 0.5;                              // metres a towed ship's top may reach: HEIGHT in world/deck.js, less the tow's margin
const OVER = 0.4;                                   // metres a towed ship is held over the one it is lifted over (CLEAR in world/tow.js)
const ROWS = 26;                                    // metres from a front-row berth to the back-row one behind it (slotAt in world/fleet.js)
const PORT = Number(process.env.PORT || 4180);
const herdr = createHerdr({ bins: process.env.HERDR_BIN ? [process.env.HERDR_BIN] : ['herdr', 'hc'], over: overLine });
// How often each machine is asked, in ms. With no page open the bridge only looks often
// enough to keep its count of how long each agent has waited.
const PACE = {
  watched: { local: 2000, remote: 4000, retry: 30000 },
  idle: { local: 20000, remote: 60000, retry: 180000 },
};
// The bridge hears of changes over a line to a machine's Herdr (bridge/line.mjs): to this machine's
// own, and to the others' where that is turned on (linesFor). While a line is
// up each look goes over it, as long before it is due by PACE as the line may take to answer
// (leadOf), so that where it does not the herdr command is started when it would have been without one.
const LEAD_MOST = 0.75;                             // of a machine's pace: the longest such lead, so a slow machine still gets a pause between looks
const SMALL_NEWS = { watched: 400, idle: 5000 };    // ms from one look to the next for news that is not a change of state
const KNOCKS = process.env.HERDR_WORLD_LINE !== 'off';  // a machine that does not answer is knocked at, with a line to it or without
const KNOCK_EVERY = 5000;                           // ms between knocks at a machine that does not answer (bridge/far.mjs)
const ANYWAY = 10;                                  // a machine that does not answer a knock is asked in full after this many times its usual pause
const SOURCES_EVERY = 60000;                        // ms between looks at whether the saved machine list has changed
const SOURCES_ANYWAY = 300000;                      // ms after which the list is read again though its file looks the same
const METER_EVERY = 45000;                          // ms before an agent's status line is read again
const METER_GAP = 2500;                             // ms between two such reads on one machine
const CALL_TIMEOUT = 10000;
const POLL_TIMEOUT = 20000;                         // ms a machine's snapshot may take: a loaded Mac answers late, not never
const TOKEN = crypto.randomBytes(24).toString('hex');
const HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);
const ORIGINS = new Set([...HOSTS].map((host) => `http://${host}`));
const STATIC = ['world', 'storyboard', 'vendor'];
// Sent with every answer: no other site may show the bridge's pages in a frame. A framed copy of
// the page holds the token, and one click on an answer button there would press a key in an
// agent's permission prompt. Nothing of the bridge's own frames its pages.
export const NO_FRAMES = { 'x-frame-options': 'DENY', 'content-security-policy': "frame-ancestors 'none'" };
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
};
const KEY = /^(?:[0-9a-z]|[1-9][0-9]|enter|esc|tab|space|up|down|left|right|backspace)$/;  // two digits: an answer past the ninth
const LAUNCHER = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/;   // one word: the alias or command that starts an agent
export const FOLDER = /^(~|~?(\/[A-Za-z0-9._ -]+)+\/?)$/;  // a folder from home or from the root, plain names only, nothing to quote
export const NAME = /^[^\u0000-\u001f\u007f]{1,60}$/;  // a name the owner gives a space or a session: one line, up to 60 characters
export const ENGINE = /^[A-Za-z][A-Za-z0-9 .+-]{0,23}$/;  // a launcher's engine: Claude, Codex, Gemini, Grok, or the owner's own word

// A launcher list as fleet.json or the page gives it, kept to what the bridge will type and the
// page can show: names that are one word, each once, at most 40; for each, an engine, whether
// it checks before acting, and up to 300 characters saying what it does and 200 of what it runs.
// Fields it does not know, such as a launcher's per-machine notes, are kept as they came.
export function cleanLaunchers(source) {
  const names = [...new Set((Array.isArray(source?.launchers) ? source.launchers : ['claude', 'codex']).filter((name) => typeof name === 'string' && LAUNCHER.test(name)))].slice(0, 40);
  const given = source?.launcherInfo && typeof source.launcherInfo === 'object' ? source.launcherInfo : {};
  const line = (value, most) => (typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, most) : '');
  const info = {};
  for (const name of names) {
    const entry = given[name] && typeof given[name] === 'object' ? given[name] : {};
    const engine = line(entry.engine, 24);
    info[name] = {
      ...entry,
      engine: ENGINE.test(engine) ? engine : /^claude/i.test(name) ? 'Claude' : /^codex/i.test(name) ? 'Codex' : /^gemini/i.test(name) ? 'Gemini' : /^(?:grok|gork)/i.test(name) ? 'Grok' : 'Other',
      checks: entry.checks === 'none' ? 'none' : 'reviewed',
      says: line(entry.says, 300),
      runs: line(entry.runs, 200) || name,
    };
  }
  return { launchers: names, launcherInfo: info };
}

function readJsonOr(file, fallback) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return fallback;                                // unreadable: the fleet file's list stands
  }
}
const START_WAIT = 45000;                           // ms to wait for an agent to come up in a new tab
const TOLD_EVERY = { watched: 20000, idle: 120000 };  // ms between reads of another machine's own pairings
const TOLD_FRESH = 300000;                          // ms a reading of them is trusted for
const CLAIM_LIFE = 600000;                          // ms a claim for a ship is kept waiting for its space
const OWED_AGAIN = 30000;                           // ms before a move owed to another bridge is tried again
const ID = /^[A-Za-z0-9]{1,24}$/;                   // a Herdr workspace id, or a ship's

// This machine's fleet.json (not in git), else the example fleet that ships with the code.
const fleetFile = process.env.HERDR_WORLD_FLEET || [path.join(root, 'fleet.json'), path.join(root, 'fleet.example.json')].find((f) => existsSync(f));
const onExample = !process.env.HERDR_WORLD_FLEET && fleetFile === path.join(root, 'fleet.example.json');
const config = exampleHub(JSON.parse(await readFile(fleetFile, 'utf8')), os.hostname(), onExample);

// On the example fleet no machine has a real host name, so a first run would draw five dark
// machines and nothing of this one. There this machine takes the hub: its short host name,
// cut to what an id may hold, becomes the hub's id, match and name. The other four stay as
// examples, each with nothing to match: a made-up machine must never be matched to a real one,
// by a saved Herdr machine of the same label or by this host's name, and poll or drive it. A
// fleet file of the owner's own, by fleet.json or HERDR_WORLD_FLEET, is left as it is.
export function exampleHub(config, hostname, usingExample) {
  if (!usingExample) return config;
  const short = String(hostname ?? '').split('.')[0];
  const reduced = short.replace(/[^A-Za-z0-9]/g, '').slice(0, 24);
  const machines = config.machines.map((machine) => {
    if (machine.slot !== 'hub') return { ...machine, match: [] };
    const clash = config.machines.some((other) => other !== machine && other.id.toLowerCase() === reduced.toLowerCase());
    const id = ID.test(reduced) && !clash ? reduced : machine.id;
    const name = (short || id).toUpperCase();
    return { ...machine, id, match: [short.toLowerCase()], name, short: name };
  });
  return { ...config, machines };
}
// The owner's own words for starting an agent. Each is typed into a new tab's shell as it
// stands; what it does is that machine's shell's business, described for the page only.
// What each launcher does, for the page to group by engine and explain on hover:
// { engine, checks: 'reviewed' | 'none', says, runs }. The list edited on the page is kept in
// launchers.json in the keep folder and wins over fleet.json's; with neither, plain claude and
// codex are offered.
const launcherFile = path.join(process.env.HERDR_WORLD_KEEP || path.join(os.homedir(), '.config', 'herdr-world'), 'launchers.json');
let { launchers, launcherInfo } = cleanLaunchers(existsSync(launcherFile) ? readJsonOr(launcherFile, config) : config);
const fleet = config.machines.map((machine) => ({
  ...machine,
  source: { kind: 'none' },
  online: false,
  polled: false,
  lastSeen: null,
  error: 'not polled yet',
  nextPoll: 0,
  busy: false,
  workspaces: [],
}));
const keepDir = process.env.HERDR_WORLD_KEEP || path.join(os.homedir(), '.config', 'herdr-world');
const berthFile = path.join(keepDir, 'berths.json');
// The names this bridge gave, by `<machine>/tab/<tab>` and `<machine>/space/<workspace>`:
// { name, seq, at, sig }. A label that is not the one kept here, nor Herdr's default, is the
// owner's and is left alone (bridge/names.mjs).
const nameFile = path.join(keepDir, 'names.json');
// When each machine last answered, by id, so a machine that is not answering when the bridge
// starts is still shown with the time it was last seen.
const seenFile = path.join(keepDir, 'seen.json');
// The graphics level chosen on the page for this machine: { level }. Read each time the page
// is served, so the page makes its renderer at the kept level.
const graphicsFile = path.join(keepDir, 'graphics.json');
// The worlds off the galaxy map kept as spaces' own planets: `<machine>/<system>`, a space's seed
// (see pair), to the world's number. By the seed, so a world stays with its space through a rename,
// another ship, or the space being made again. Each with when it was said, so the bridges that read
// one another's lists (hearWorlds) all come to the newest.
const worldFile = path.join(keepDir, 'worlds.json');
let homes = readWorlds(worldFile);
for (const [id, at] of Object.entries(readJsonOr(seenFile, {}))) {
  const machine = fleet.find((item) => item.id === id);
  if (machine && Number.isFinite(at)) machine.lastSeen = at;
}
const berths = loadBerths();                        // machine id -> { workspace id -> { ship, slot, label, system, gone, chosen, owed } }
// The fleet's ships, one pool for every machine. A fleet file written before the pool held a
// list of ships under each machine; those lists together are the pool.
const POOL = [...new Set(Array.isArray(config.ships) ? config.ships : config.machines.flatMap((machine) => machine.ships ?? []))];
const claims = new Map();                           // ship -> machine id, while a new space is being set up with it
const told = new Map();                             // machine id -> { at, kept }: that machine's own bridge's pairings
const claimed = new Map();                          // 'machine/workspace' -> { ship, at }: ships this bridge asked another for
const claimDir = path.join(keepDir, 'claims');
const held = new Map();                             // agent key -> { status, seq, since, approx }
const dialogs = createDialogs();
const owedKeys = new Map();                        // agent key -> a move of its pointer not yet seen to happen (answer.mjs)
// Every wait, question and answer, kept on disk (bridge/waits.mjs), and the other bridges' own.
const waits = createWaits({ dir: path.join(keepDir, 'waits'), by: `${os.hostname().split('.')[0]}:${PORT}` });
const hearing = createHearing(waits);
// ms before a waiting question is read again: it can change while the agent's state does not. With
// a page open such a read stands in for the one of the status line that the session would get.
const REREAD = { watched: { least: 6000, most: METER_EVERY }, idle: { least: 20000, most: 300000 } };
const HEAR_EVERY = { watched: 60000, idle: 300000 };  // ms between reads of another bridge's wait log
const sendingKeys = new Set();                     // one decision in flight per pane, across all open pages
const looking = new Set();                         // panes whose waiting question is being read again (lookAgain)
const meters = new Map();                           // agent key -> { at, seq, meter }: its status line, and when it was read
const origins = new Map();                          // agent key -> { workspace, cwd }: where a new session beside it goes
const { clients, publish, connect, disconnect } = createStream(picture);

function pace() {
  return clients.size ? PACE.watched : PACE.idle;
}

// How long the line to a machine may take to answer before the herdr command is started beside it,
// and how long before it is due a look goes over that line. 0 where there is no line.
function leadOf(label) {
  const line = lines.get(label ?? '');
  return line?.up ? Math.min(line.patience(), LEAD_MOST * (label ? pace().remote : pace().local)) : 0;
}

// A herdr command that only reads, asked over the line to that machine while it is up: what
// bridge/herdr.mjs takes in place of starting the command.
function overLine(args, label, timeout) {
  const line = lines.get(label ?? '');
  const request = line?.up ? asRequest(args) : null;
  if (!request) return null;
  return { asked: line.ask(request.method, request.params, timeout).then(request.print), patience: leadOf(label), late: () => line.drop('it answered too late') };
}

// Every call to Herdr (bridge/herdr.mjs).
function run(args, label, timeout = CALL_TIMEOUT) {
  return herdr.run(args, label, timeout);
}

// Herdr reports a failure as JSON on stderr; give back its message when it parses.
function reason(error) {
  try {
    const parsed = JSON.parse(error.stderr.trim().split('\n').pop());
    return parsed.error?.message || parsed.error?.code || error.message;
  } catch {
    return error.message;
  }
}

function label(machine) {
  return machine.source.kind === 'remote' ? machine.source.label : null;
}

function home(folder) {
  return (folder || '').replace(/^\/(?:Users|home)\/[^/]+/, '~');
}

// The herdr command could not be started at all: it is not installed, or not where
// HERDR_BIN says, or not runnable. Any other failure is Herdr's own answer.
export function notInstalled(error) {
  return error?.code === 'ENOENT' || error?.code === 'EACCES';
}

export const NO_HERDR = 'Herdr was not found on this machine';

// What `herdr machine list --json` gave, as a list of saved machines with a label each.
// Anything but a list is read as none, with a warning saying what came instead.
export function savedList(answer) {
  if (!Array.isArray(answer)) {
    const what = answer === null ? 'null' : typeof answer === 'object' ? 'an object' : `a ${typeof answer}`;
    return { saved: [], warning: `Herdr's list of saved machines was ${what}, not a list, so no saved machines are used` };
  }
  return { saved: answer.filter((entry) => entry && typeof entry.label === 'string'), warning: null };
}

let herdrMissing = false;                           // the herdr command could not be started last time it was asked

// ---- the lines ----
const lines = new Map();                            // a machine's label, '' for this one -> its line
const fars = new Map();                             // an ssh target -> the ssh to it that is kept open
const knocks = new Map();                           // an ssh target -> whether it can be reached
const reachedFile = path.join(keepDir, 'reached.json');  // the ssh targets whose port was seen to answer
let sockets = null;                                 // the folder of the shared connections' sockets

function knockOf(target) {
  if (!knocks.has(target)) {
    knocks.set(target, createKnock(target, {
      right: readJsonOr(reachedFile, {})[target] === true,
      remember: (right) => {
        try {
          mkdirSync(keepDir, { recursive: true, mode: PRIVATE_DIR });
          keepFile(reachedFile, `${JSON.stringify({ ...readJsonOr(reachedFile, {}), [target]: right }, null, 2)}\n`);
        } catch (error) {
          console.error(`could not save ${reachedFile}: ${error.message}`);
        }
      },
    }));
  }
  return knocks.get(target);
}

// The line to another machine: its Herdr's socket, brought here by the ssh that is kept open to it.
// Opening that ssh starts a process here, and finding the socket one there, so while either fails it
// is tried less and less often. A try costs nothing once both are done, or while a knock says the
// machine is away.
function remoteLine(machine) {
  const { target, session } = machine.source;
  sockets ??= socketDir();
  const far = createFar({ target, session, dir: sockets, onDown: (why) => lines.get(machine.source.label)?.drop(why) });
  const knock = knockOf(target);
  fars.set(target, far);
  let failures = 0;                                 // tries in a row that started a process and got no socket
  let asked = 0;
  const line = createLine({
    find: async (tries) => {
      if (!far.up && (await knock.knock()) === false) throw new Error('it cannot be reached');
      const again = tries > 2 && Date.now() - asked > SOCKET_AGAIN;
      if (again || !far.brought) asked = Date.now();
      failures += far.brought ? 0 : 1;
      const socket = await far.socket(again);
      failures = 0;
      return socket;
    },
    pause: (tries) => (failures ? Math.min(1000 * 2 ** (failures - 1), 300000) : Math.min(250 * 2 ** tries, far.up ? LINE_AGAIN : KNOCK_EVERY)),
    ...newsOf(machine),
  });
  line.cheap = () => failures < 3;
  const close = line.close;
  line.close = () => {
    if (fars.get(target) === far) fars.delete(target);
    close();
    far.close();
  };
  return line;
}

const newsOf = (machine) => ({
  onUp: () => {
    machine.nextTold = 0;
    poll(machine);
  },
  onNews: (urgent) => news(machine, urgent),
  onDown: (why) => console.log(`the line to ${machine.id} ended (${why}); it is polled until the line is back`),
});

// Where Herdr's socket on this machine is, as the herdr command says: asked once, and again when
// that path has not answered for a while. A herdr that does not say has no line.
const SOCKET_AGAIN = 300000;                        // ms between such questions while the line is down
const LINE_AGAIN = 1000;                            // ms at most between tries at a socket that is known
function localLine(machine) {
  let socket = null;
  let asked = 0;
  const line = createLine({
    find: async (tries) => {
      if (!socket || (tries > 2 && Date.now() - asked > SOCKET_AGAIN)) {
        asked = Date.now();
        socket = socketOf(await run(['status', '--json'], null)) ?? socket;
      }
      if (!socket) throw new Error('Herdr did not say where its socket is');
      return socket;
    },
    // A try at a known socket costs nothing; a herdr that does not say is asked less and less often.
    pause: (tries) => Math.min(250 * 2 ** tries, socket ? LINE_AGAIN : 300000),
    ...newsOf(machine),
  });
  line.cheap = () => Boolean(socket);
  return line;
}

// Which machines a line is kept open to. This one's own is on: it is a socket beside the bridge. Those to
// others hold an ssh open to each all day, so they are off until the fleet file says `"lines": true`.
// For one run HERDR_WORLD_LINE says it instead: all, own (this machine's alone) or off (none).
export function linesFor(config, env) {
  const word = env?.HERDR_WORLD_LINE;
  if (word === 'off') return { here: false, others: false };
  return { here: true, others: word === 'all' || (word !== 'own' && config?.lines === true) };
}

// Open a line to each machine that is to have one, and close those to machines that are not now.
// Only the terminal Herdr has a socket to open one to. Over anything else in its place (hc, plain
// tmux) every machine is polled, and no machine's own Herdr is ever asked beside it.
function openLines() {
  const to = linesFor(config, process.env);
  const wanted = new Map(fleet.filter(() => herdr.lined()).filter((machine) => (machine.source.kind === 'local' ? to.here : to.others && machine.source.target)).map((machine) => [label(machine) ?? '', machine]));
  for (const [name, line] of lines) {
    if (wanted.has(name) && line.source === JSON.stringify(wanted.get(name).source)) continue;
    lines.delete(name);
    line.close();
  }
  for (const [name, machine] of wanted) {
    if (lines.has(name)) continue;
    try {
      const line = machine.source.kind === 'local' ? localLine(machine) : remoteLine(machine);
      line.source = JSON.stringify(machine.source);
      lines.set(name, line);
    } catch (error) {
      // No folder for the sockets, as on a full disk: this machine is polled, and tried again later.
      console.error(`WARNING: no line to ${machine.id}, so it is polled: ${error.message}`);
    }
  }
}

// Something changed on a machine: look at it now, or for small news a little after the last look.
// A look already under way may have missed it, so one more follows that.
function news(machine, urgent) {
  if (machine.busy) {
    machine.again = urgent || machine.again === true;
    return;
  }
  if (urgent) {
    poll(machine);
    return;
  }
  const wait = (machine.looked ?? 0) + (clients.size ? SMALL_NEWS.watched : SMALL_NEWS.idle);
  machine.nextPoll = Math.min(machine.nextPoll, wait + leadOf(label(machine)));
}

// Herdr's file of saved machines. When it has changed the list is asked for again.
const catalog = path.join(process.env.XDG_STATE_HOME || path.join(os.homedir(), '.local', 'state'), 'herdr', 'client', 'endpoints.json');
let listed = { at: 0, mark: null };
async function checkSources() {
  const mark = await stat(catalog).then((found) => `${found.mtimeMs} ${found.size}`, () => null);
  if (mark === listed.mark && Date.now() - listed.at < SOURCES_ANYWAY) return;
  listed = { at: Date.now(), mark };
  await resolveSources();
  if (!(await herdr.known(true)).kind) listed.at = 0;    // it did not say which program it is: ask again at the next look
}

// Match each deck machine to this host or to one of Herdr's saved machines.
async function resolveSources() {
  const host = os.hostname().split('.')[0].toLowerCase();
  let saved = [];
  try {
    const listed = savedList(JSON.parse(await run(['machine', 'list', '--json'])));
    saved = listed.saved;
    if (listed.warning) console.error(`WARNING: ${listed.warning}`);
    herdrMissing = false;
  } catch (error) {
    if (!notInstalled(error)) console.error(`WARNING: could not list saved machines: ${reason(error)}`);
    else if (!herdrMissing) console.error(`WARNING: Herdr was not found (looked for ${process.env.HERDR_BIN || 'herdr and hc'}). Install it from https://herdr.dev or set HERDR_BIN.`);
    herdrMissing = notInstalled(error);
  }
  for (const machine of fleet) {
    const before = JSON.stringify(machine.source);
    machine.source = sourceFor(machine, host, saved);
    if (machine.source.kind === 'none') {
      machine.online = false;
      machine.error = 'no saved Herdr machine with this name';
      machine.workspaces = [];
    } else if (JSON.stringify(machine.source) !== before) {
      machine.nextPoll = 0;
    }
    if (machine.source.kind === 'local' && herdrMissing && !machine.online) machine.error = NO_HERDR;
  }
  openLines();
}

// Where a deck machine is read from: this host when one of its match words is this host's short
// name, else the enabled saved Herdr machine whose label it matches, else nowhere.
export function sourceFor(machine, host, saved) {
  const hit = saved.find((entry) => entry.enabled && machine.match.includes(entry.label.toLowerCase()));
  if (machine.match.includes(host)) return { kind: 'local' };
  if (hit) return { kind: 'remote', label: hit.label, target: hit.target, ...(hit.session && hit.session !== 'default' && { session: hit.session }) };
  return { kind: 'none' };
}

// Clean one screen line: drop a side panel to the right, box-drawing rules and the gutter.
// What is kept for a machine is workspace id -> { ship, slot, label, system, gone }. A file written before the
// spaces were told apart by id held workspace name -> ship; those are read as spaces that
// have gone, so a space of the same name is found at the same ship. A workspace id may be
// any string, so the pairings are kept in objects that have no names of their own.
function loadBerths() {
  try {
    const read = JSON.parse(readFileSync(berthFile, 'utf8'));
    return Object.fromEntries(Object.entries(read).map(([machine, kept]) => [
      machine,
      Object.assign(Object.create(null), Object.fromEntries(Object.entries(kept).map(([id, entry]) => [id, typeof entry === 'string' ? { ship: entry, label: id } : entry]))),
    ]));
  } catch {
    return {};                                      // nothing kept yet: every workspace is berthed afresh
  }
}

// Pair each workspace with a ship from the fleet's one pool, and give back the ship for
// each, in the order the workspaces came. Any ship can serve any machine, but only one
// space holds a ship at a time: `taken` is every ship that a space on another machine
// holds, and those are never handed out here. `kept` is what was paired before,
// workspace id to its ship, its berth and its name, and is brought up to date. A space
// on a known ship keeps it, and so does a space on a ship the owner chose for it (`chosen`,
// see reship), whatever ship that is. Spaces sharing any other original move together to a
// free known ship when one is usable. A space that loses its ship loses the owner's choice
// with it. A space made again under the same name takes its former ship if it is free and
// either it is known, the owner chose it, or no known ship is usable. Otherwise free ships are
// handed out in fleet order, ships in `known` first. Spaces with a session choose first. A
// machine's bay has `slots` berths. When its spaces outnumber them, or the pool has run
// dry, the extra spaces share the ships here that hold the fewest.
//
// Each ship held here is given a berth, `slot`, numbered from the front row: it keeps the
// berth it had, and a ship that is new to the bay takes the lowest berth that is free and
// fits beside the ship in front of it or behind it (see `berthFor`).
//
// Each pairing also holds `system`: the seed the page works the space's solar system out
// from. It is the space's name when it was first seen, with a number after it if another
// space here already had that name, and it stays the same through a rename, so a space's
// sky never changes; a space made again under an old name gets the old one's sky back.
export function pair(ships, workspaces, kept, known = new Set(), { taken = new Set(), yieldTo = taken, slots = Infinity, sizes = {} } = {}) {
  const here = new Set(workspaces.map((workspace) => workspace.id));
  const nameOf = (workspace) => workspace.label.trim().toLowerCase();
  // A ship gone from the fleet frees its space but not the space's sky: a space still here
  // keeps its seed and is given another ship below. One that has gone as well is forgotten.
  // A space here whose ship another machine's space holds now, and keeps over this one
  // (`yieldTo`, see heldElsewhere), gives it up the same way.
  for (const [id, entry] of Object.entries(kept)) {
    if (ships.includes(entry?.ship) && !(here.has(id) && yieldTo.has(entry.ship))) continue;
    if (here.has(id) && entry) {
      entry.ship = null;
      entry.slot = null;
      delete entry.chosen;
    } else {
      delete kept[id];
    }
  }
  const present = () => Object.entries(kept).filter(([id, entry]) => here.has(id) && entry.ship);
  const holding = () => new Set(present().map(([, entry]) => entry.ship));
  const usable = (ship, mine) => ships.includes(ship) && !taken.has(ship) && !mine.has(ship);
  const order = workspaces.map((workspace, i) => i).sort((a, b) => (workspaces[b].agents.length > 0) - (workspaces[a].agents.length > 0));
  const seedFor = (name) => {
    const taken = new Set(Object.values(kept).map((entry) => entry.system));
    let seed = name;
    for (let n = 2; taken.has(seed); n += 1) seed = `${name} #${n}`;
    return seed;
  };
  for (const i of order) {
    const workspace = workspaces[i];
    const name = nameOf(workspace);
    const current = kept[workspace.id]?.ship;
    // Spaces on a ship the owner chose stay on it, and so does a space sharing that ship with them.
    if (current && !known.has(current) && !present().some(([, entry]) => entry.ship === current && entry.chosen)) {
      const mine = holding();
      const next = ships.find((ship) => known.has(ship) && usable(ship, mine));
      if (next) {
        for (const [, entry] of present()) {
          if (entry.ship !== current) continue;
          entry.ship = next;
          entry.slot = null;
        }
      }
    } else if (!current) {
      const gone = Object.entries(kept).find(([id, entry]) => !here.has(id) && entry.label === name);
      const mine = holding();
      let ship = null;
      if (mine.size < slots) {
        const open = ships.filter((item) => usable(item, mine));
        const former = gone && open.includes(gone[1].ship) ? gone[1].ship : null;
        ship = former && (known.has(former) || gone[1].chosen) ? former : (open.find((item) => known.has(item)) ?? former ?? open[0] ?? null);
      }
      if (!ship && mine.size) {
        // No berth or no ship to spare: share the ship here that holds the fewest.
        const load = (item) => present().filter(([, entry]) => entry.ship === item).length;
        const held = ships.filter((item) => mine.has(item));
        ship = held.find((item) => load(item) === Math.min(...held.map(load))) ?? null;
      }
      if (ship) {
        const system = kept[workspace.id]?.system ?? gone?.[1].system;
        const slot = gone?.[1].ship === ship ? gone[1].slot : null;
        const chosen = Boolean(gone?.[1].chosen) && gone[1].ship === ship;
        // A ship whose space has gone is free again: forget the space that left it.
        for (const [id, entry] of Object.entries(kept)) if (entry.ship === ship && !here.has(id)) delete kept[id];
        if (gone && Object.hasOwn(kept, gone[0])) delete kept[gone[0]];
        kept[workspace.id] = { ship, slot, label: name, system: system ?? seedFor(name), ...(chosen && { chosen: true }) };
      }
    }
    if (Object.hasOwn(kept, workspace.id)) {
      const mine = kept[workspace.id];
      if (mine.label !== name) mine.label = name;
      mine.system ??= seedFor(mine.label);
    }
  }
  // Berths: a ship keeps the one it had, and a ship new to the bay takes the lowest that is free.
  const berthOf = new Map();
  for (const [, entry] of present()) {
    if (berthOf.has(entry.ship)) continue;
    const at = entry.slot;
    if (Number.isInteger(at) && at >= 0 && at < slots && ![...berthOf.values()].includes(at)) berthOf.set(entry.ship, at);
  }
  for (const [, entry] of present()) {
    if (berthOf.has(entry.ship)) continue;
    berthOf.set(entry.ship, berthFor(entry.ship, new Map([...berthOf].map(([ship, at]) => [at, ship])), slots, sizes));
  }
  for (const [, entry] of present()) entry.slot = berthOf.get(entry.ship);
  return workspaces.map(({ id }) => kept[id]?.ship ?? null);
}

// Whether two ships can stand one behind the other in a bay: the back one is towed in and
// out over the front one, under the ceiling, and neither may reach into the other at rest.
// A ship whose size is not known fits anywhere.
export function fitsBehind(front, back, sizes) {
  const a = sizes[front];
  const b = sizes[back];
  if (!a || !b) return true;
  return a.tall + OVER + b.below + b.tall <= ROOF && b.fore + a.aft <= ROWS;
}

// The berth for a ship new to a bay, given `held`, berth -> the ship on it: the lowest free
// one whose partner (the berth in front of it or behind it, in a bay of two rows) is empty
// or holds a ship it fits with; `want` first, if it is free and fits. With none that fits,
// the lowest free berth.
export function berthFor(ship, held, slots, sizes, want = null) {
  const rows = Number.isFinite(slots) && slots > 4;
  const fits = (at) => {
    if (!rows) return true;
    const other = held.get(at < 4 ? at + 4 : at - 4);
    return !other || (at < 4 ? fitsBehind(ship, other, sizes) : fitsBehind(other, ship, sizes));
  };
  const free = [];
  const end = Number.isFinite(slots) ? slots : held.size + 1;
  for (let at = 0; at < end; at += 1) if (!held.has(at)) free.push(at);
  if (Number.isInteger(want) && free.includes(want) && fits(want)) return want;
  return free.find(fits) ?? free[0] ?? Math.max(-1, ...held.keys()) + 1;
}

// Move a space to another ship from the stores, as the owner picked on the page, and with it
// every space here (`ids`) that shares its ship, since spaces share a ship only when a bay or
// the pool has run out; the old ship goes back to the stores. The new ship takes the berth the
// old one stood in when it fits there beside the ship in front or behind, and otherwise the
// lowest that fits (see berthFor). Each space moved is marked `chosen`, so pair() leaves it on
// that ship, and keeps its name and its sky. A space that has gone and still names the new
// ship is forgotten, as when a new space is set up with it. Gives back the old ship and the
// spaces moved.
export function reship(kept, ids, workspace, ship, { slots = Infinity, sizes = {} } = {}) {
  const here = new Set(ids);
  const was = (Object.hasOwn(kept, workspace) && kept[workspace]?.ship) || null;
  const moved = was ? ids.filter((id) => Object.hasOwn(kept, id) && kept[id]?.ship === was) : [];
  if (!moved.includes(workspace)) moved.push(workspace);
  const bay = new Map();
  for (const id of ids) {
    const entry = Object.hasOwn(kept, id) ? kept[id] : null;
    if (entry?.ship && entry.ship !== was && Number.isInteger(entry.slot) && !bay.has(entry.slot)) bay.set(entry.slot, entry.ship);
  }
  const want = was && Number.isInteger(kept[workspace].slot) ? kept[workspace].slot : null;
  const slot = berthFor(ship, bay, slots, sizes, want);
  for (const [id, entry] of Object.entries(kept)) if (!here.has(id) && entry?.ship === ship) delete kept[id];
  for (const id of moved) kept[id] = { ...(Object.hasOwn(kept, id) ? kept[id] : {}), ship, slot, chosen: true };
  return { was, moved };
}

// What reship() would do, worked out on a copy of `kept`, which is left as it is: the
// pairings after the move, the old ship and the spaces moved.
export function reshipped(kept, ids, workspace, ship, bay = {}) {
  const copy = Object.assign(Object.create(null), Object.fromEntries(Object.entries(kept).map(([id, entry]) => [id, entry && { ...entry }])));
  return { kept: copy, ...reship(copy, ids, workspace, ship, bay) };
}

// reship() for a machine that is not answering, whose spaces are those the page is shown dark
// (darkSpaces), so they are known after a restart too. Nothing is told to another bridge now: the
// machine's own sleeps with it, and a deputy would only let the claim lapse. So each space moved
// is marked `owed` beside `chosen`, for berth() to settle once the machine answers. The mark is
// kept in berths.json, where a bridge that reads the file passes it over (adopt copies the fields
// it names). pair() leaves it on a space that keeps its ship, and writes a space that is given
// another ship, or made again under its name, afresh without it.
export function moveDark(kept, seen, workspace, ship, bay = {}) {
  const out = reship(kept, darkSpaces(seen, kept).map((space) => space.id), workspace, ship, bay);
  for (const id of out.moved) kept[id].owed = true;
  return out;
}

// The moves still owed for a machine that answers again with the spaces `ids`, as sendClaim takes
// them: one for each ship, with every space that moved to it. A space that has gone, or has lost
// the ship it was moved to, is owed nothing any more and loses the mark here.
export function owing(kept, ids) {
  const here = new Set(ids);
  const moves = new Map();
  for (const [workspace, entry] of Object.entries(kept)) {
    if (!entry?.owed) continue;
    if (!here.has(workspace) || !entry.ship) {
      delete entry.owed;
      continue;
    }
    if (!moves.has(entry.ship)) moves.set(entry.ship, { workspace, ship: entry.ship, slot: entry.slot, moved: [] });
    moves.get(entry.ship).moved.push(workspace);
  }
  return [...moves.values()];
}

// The ship each space with an owed move stands on, which adopt() is to leave it on.
export function owedShips(kept) {
  return Object.fromEntries(Object.entries(kept).filter(([, entry]) => entry?.owed && entry.ship).map(([id, entry]) => [id, entry.ship]));
}

// The moves to `ship` are settled: the spaces `moved` lose the mark, but for one the owner has
// moved on to yet another ship meanwhile.
export function settled(kept, moved, ship) {
  for (const id of moved) if (Object.hasOwn(kept, id) && kept[id]?.ship === ship) delete kept[id].owed;
}

// What the page is told when a space could not be moved because the bridge that berths its
// machine did not get the claim: `whose` that bridge, `why` what the link said.
export function unsentMove(whose, why) {
  return `The space stays on its ship: ${whose} could not be reached${why ? ` (${String(why).trim().split('\n').pop().slice(0, 200)})` : ''}. Try again once it answers.`;
}

// Whether the ship the owner picked for a new space was a real choice, to be kept as one
// picked in Change ship is: an original (not in `known`) picked while at least one known ship
// in `ships` was free, held by no space anywhere and not being set up (`taken`). A known ship
// needs no keeping, and an original picked because no known ship was free is no choice, so
// that space still moves to a known ship once one frees up.
export function realChoice(ship, ships, known, taken) {
  return !known.has(ship) && ships.some((item) => item !== ship && known.has(item) && !taken.has(item));
}

// What `except`'s spaces must leave alone. `taken` is every ship a space holds on any other
// machine, and those being set up for a new space: a ship new to a space here is never one of
// them. A machine that is not answering still holds the ships its spaces had when it was
// last seen, so no ship is given out twice when it comes back. `yieldTo` is those of them a
// space here gives up if it holds one too, which happens when two bridges berth spaces from
// the pool at once: a machine whose pairings are its own bridge's (this one's, or another's
// read lately) outranks one berthed here by rule, and between equals the one listed first in
// the fleet file keeps the ship. Every bridge applies the same rule, so all of them settle on
// the same ships. With `except` null, `taken` is every ship any space holds.
// The ships a machine's kept pairings hold: those of its spaces that have not gone. A machine
// that is not answering is drawn with exactly these (darkSpaces), so a ship is never both
// held and in the stores, nor drawn in two bays.
export function holds(kept = {}) {
  return Object.values(kept).filter((entry) => entry?.ship && !entry.gone).map((entry) => entry.ship);
}

// The spaces of a machine that is not answering, as the page is told of them: every space its
// kept pairings hold a ship for, on the berth and with the sky kept, named as it was last seen
// (`seen`, the workspaces of its last good answer, may be empty after a restart), with no
// sessions, since what they are doing now is not known. In the order last seen, then kept.
export function darkSpaces(seen, kept = {}) {
  const order = (id) => {
    const at = seen.findIndex((workspace) => workspace.id === id);
    return at < 0 ? seen.length : at;
  };
  return Object.entries(kept)
    .filter(([, entry]) => entry?.ship && !entry.gone)
    .map(([id, entry], i) => ({ id, i, entry, was: seen.find((workspace) => workspace.id === id) }))
    .sort((a, b) => order(a.id) - order(b.id) || a.i - b.i)
    .map(({ id, entry, was }) => ({
      id,
      label: was?.label ?? entry.label ?? id,
      shells: 0,
      latest: null,
      agents: [],
      ship: entry.ship,
      slot: Number.isInteger(entry.slot) ? entry.slot : null,
      system: entry.system ?? was?.system ?? (entry.label ?? id),
      custom: was?.custom ?? null,
      dark: true,
    }));
}

function heldElsewhere(except) {
  const taken = new Set();
  const yieldTo = new Set();
  const me = fleet.find((machine) => machine.id === except);
  const rank = (machine) => (machine && (machine.source.kind === 'local' || (ownBridge(machine) && isFresh(told.get(machine.id)))) ? 1 : 0);
  const order = (machine) => (machine ? fleet.indexOf(machine) : fleet.length);
  const outranks = (machine) => !me || rank(machine) > rank(me) || (rank(machine) === rank(me) && order(machine) < order(me));
  for (const [id, kept] of Object.entries(berths)) {
    if (id === except) continue;
    const machine = fleet.find((item) => item.id === id);
    for (const ship of holds(kept)) {
      taken.add(ship);
      if (outranks(machine)) yieldTo.add(ship);
    }
  }
  for (const [ship, machine] of claims) {
    if (machine === except) continue;
    taken.add(ship);
    yieldTo.add(ship);
  }
  return { taken, yieldTo };
}

const isFresh = (theirs) => Boolean(theirs) && Date.now() - theirs.at < TOLD_FRESH;

const bayOf = (machine) => (Number.isInteger(machine.berths) && machine.berths > 0 ? machine.berths : machine.slot === 'hub' ? 4 : 8);

// Take another machine's own bridge's pairings (`told`, workspace id to { ship, slot, label,
// system, chosen }) for the workspaces it has berthed, so every bridge shows a space at the same
// ship on the same berth, and leaves a ship the owner chose there alone as that bridge does.
// `held` is workspace id to a ship this bridge has just claimed for it, which stands
// until the other bridge has taken the claim. A space here that the other bridge has not
// berthed yet keeps its ship unless the other gave that ship to one it has berthed; then
// it is left without one, and without the owner's choice, for pair() to berth again.
export function adopt(kept, told, ids, ships, held = {}) {
  const here = new Set(ids);
  const taken = new Set();
  for (const id of ids) {
    const theirs = told[id];
    if (!theirs || !ships.includes(theirs.ship)) continue;
    if (held[id] && held[id] !== theirs.ship) {
      taken.add(held[id]);
      continue;
    }
    kept[id] = { ship: theirs.ship, slot: Number.isInteger(theirs.slot) ? theirs.slot : null, label: theirs.label ?? kept[id]?.label ?? '', system: theirs.system ?? kept[id]?.system, ...(theirs.chosen === true && { chosen: true }) };
    taken.add(theirs.ship);
  }
  for (const [id, entry] of Object.entries(kept)) {
    if (!here.has(id) || (told[id] && ships.includes(told[id].ship)) || held[id]) continue;
    if (entry?.ship && taken.has(entry.ship)) {
      entry.ship = null;
      delete entry.chosen;
    }
  }
}

// Of the claims left here, those for one machine this bridge berths. A claim names the machine
// its space is on, or names none and is for this bridge's own machine (`local`), as a claim
// from the bridge of a machine that has one always is. A machine with no bridge of its own
// has its claims sent to the bridge that berths it, so they arrive here naming it.
export function claimsFor(claims, id, local) {
  return claims.filter((claim) => (claim.machine ?? (local ? id : null)) === id);
}

// Give the ships other bridges have claimed for new spaces on a machine, and for spaces the
// owner moved to another ship. A claim is { workspace, ship, slot, at, machine?, chosen?, picked? },
// `slot` the berth the other bridge chose. One is taken when its space is here, the ship is in
// the fleet and no other space here holds it; it keeps the berth it was claimed with if no
// other ship here stands there, and is given one by pair() if not. A claim for a new space
// with `picked` is the owner's real choice of an original (see realChoice): it is taken the
// same way, and its space alone is marked chosen, so pair() leaves it on that ship. A claim
// with `chosen` is the owner's move of a space that is berthed already: it is taken as
// reship() does it, with the spaces sharing that space's ship and the berth worked out here
// in the bay of `slots` berths, and every space moved is marked chosen. One is dropped when
// it is taken, refused, or has waited longer than CLAIM_LIFE for its space. Gives back what
// was done with each.
export function applyClaims(kept, claims, ids, ships, now = Date.now(), { slots = Infinity, sizes = {} } = {}) {
  const here = new Set(ids);
  return claims.map((claim) => {
    if (!here.has(claim.workspace)) return { claim, done: now - claim.at > CLAIM_LIFE ? 'expired' : 'waiting' };
    const mine = Object.hasOwn(kept, claim.workspace) ? kept[claim.workspace] : null;
    if (claim.chosen === true && mine?.ship === claim.ship && ships.includes(claim.ship)) {
      // Moved already, as when the claim was sent twice: the spaces on that ship are the owner's choice.
      for (const id of ids) if (Object.hasOwn(kept, id) && kept[id]?.ship === claim.ship) kept[id].chosen = true;
      return { claim, done: 'taken' };
    }
    const holder = Object.entries(kept).find(([id, entry]) => entry?.ship === claim.ship && id !== claim.workspace && here.has(id));
    if (!ships.includes(claim.ship) || holder) return { claim, done: 'refused' };
    if (claim.chosen === true) {
      reship(kept, ids, claim.workspace, claim.ship, { slots, sizes });
      return { claim, done: 'taken' };
    }
    const berth = Number.isInteger(claim.slot) && !Object.entries(kept).some(([id, entry]) => id !== claim.workspace && here.has(id) && entry?.ship && entry.slot === claim.slot) ? claim.slot : null;
    kept[claim.workspace] = { ...(kept[claim.workspace] ?? {}), ship: claim.ship, slot: berth, ...(claim.picked === true && { chosen: true }) };
    return { claim, done: 'taken' };
  });
}

// The claims other bridges have left here, each in a file of its own. A claim for a machine
// with no bridge of its own is filed as machine--workspace, which no workspace id can be.
// `chosen` and `picked` are each either absent or true; a claim with any other value is none.
function readClaims() {
  try {
    return readdirSync(claimDir).filter((name) => name.endsWith('.json')).flatMap((name) => {
      try {
        const claim = JSON.parse(readFileSync(path.join(claimDir, name), 'utf8'));
        const named = claim.machine === undefined || (typeof claim.machine === 'string' && ID.test(claim.machine));
        // A claim from a bridge that knows no moves of a space has no `chosen`; any other value than true is no claim.
        const chosen = claim.chosen === undefined || claim.chosen === true;
        // Nor has one from a bridge that keeps no pick for a new space any `picked`.
        const picked = claim.picked === undefined || claim.picked === true;
        return named && chosen && picked && ID.test(claim.workspace ?? '') && ID.test(claim.ship ?? '') && Number.isFinite(claim.at) ? [{ ...claim, slot: Number.isInteger(claim.slot) ? claim.slot : null, file: name }] : [];
      } catch {
        return [];
      }
    });
  } catch {
    return [];                                      // no claims folder: nobody has claimed anything
  }
}

function ssh(target, command, timeout = 15000) {
  return new Promise((resolve, reject) => {
    execFile('ssh', [...(fars.get(target)?.through() ?? []), '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', target, command], { timeout, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) reject(new Error((stderr || '').trim().split('\n').pop() || (error.killed ? 'no answer in time' : 'no answer')));
      else resolve(stdout);
    });
  });
}

// ---- images in a reply ----
// An image the owner pastes or drops into a reply is written to a file on the machine its agent
// runs on, and the file's path goes into the reply: Claude Code attaches an image whose path is
// pasted into its prompt, and Codex opens one with its view_image tool. The files are kept under
// the home folder there (PASTES), away from any project, and cleared out after PASTE_DAYS.
export const IMAGE = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };
export const PASTE_MAX = 10 * 1024 * 1024;           // bytes in one image
export const PASTE_DAYS = 7;
export const PASTE_NAME = /^paste-\d{8}-\d{6}-[0-9a-f]{6}\.(png|jpg|gif|webp)$/;
const PASTES = ['.cache', 'herdr-world', 'pastes'];

// ---- files only this account reads ----
// The bridge's own files say which agents run where, what the owner named them and what was
// pasted to them, so no other account on the machine may read them: their folders are 0700 and
// the files 0600. Other bridges read berths.json over ssh as the same account, which still works.
export const PRIVATE_DIR = 0o700;
export const PRIVATE_FILE = 0o600;
export const KEPT = ['berths.json', 'launchers.json', 'names.json', 'seen.json', 'planets.json', 'graphics.json', 'reached.json', 'worlds.json'];

// At start-up, shut what an older bridge left open: the keep folder, its claims and the pasted
// images, folders and the bridge's own files in them. Anything else found there is left alone.
export function lockDown(keep, pastes) {
  const shut = (item, mode) => {
    try {
      chmodSync(item, mode);
    } catch {
      // Not there, or not ours: nothing to shut.
    }
  };
  const inside = (folder, test) => {
    try {
      return readdirSync(folder).filter(test).map((name) => path.join(folder, name));
    } catch {
      return [];
    }
  };
  const claimFolder = path.join(keep, 'claims');
  for (const folder of [keep, claimFolder, pastes]) if (existsSync(folder)) shut(folder, PRIVATE_DIR);
  const files = [...KEPT.map((name) => path.join(keep, name)), ...inside(claimFolder, (name) => name.endsWith('.json')), ...inside(pastes, (name) => PASTE_NAME.test(name))];
  for (const file of files) if (existsSync(file)) shut(file, PRIVATE_FILE);
}

// The command that leaves a pasted image, given on its standard input, on another machine and
// says where. Only `name`, made by pasteName, goes into it. umask 077 makes the folders 0700
// and the file 0600 there too. find's -mtime +6 matches files a full seven days old or more.
export function pasteCommand(name) {
  return `umask 077; d="$HOME/${PASTES.join('/')}"; mkdir -p "$d" && { find "$d" -type f -name 'paste-*' -mtime +${PASTE_DAYS - 1} -delete 2>/dev/null; cat > "$d/${name}"; } && printf '%s\\n' "$d/${name}"`;
}

// The command that files a claim with another machine's bridge. Only ids checked against ID and
// the JSON made of them go into it; umask 077 keeps the claim to the account, as on this machine.
export function claimCommand(file, body) {
  return `umask 077; mkdir -p ~/.config/herdr-world/claims && printf '%s\n' '${body}' > ~/.config/herdr-world/claims/${file}.json`;
}

// What an image's first bytes say it is, whatever the browser called it, or null for anything else.
export function sniff(bytes) {
  const at = (from, to) => bytes.subarray(from, to).toString('latin1');
  if (bytes.length >= 8 && at(0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 6 && (at(0, 6) === 'GIF87a' || at(0, 6) === 'GIF89a')) return 'image/gif';
  if (bytes.length >= 12 && at(0, 4) === 'RIFF' && at(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

// A pasted image's file name: when it came, to the second, and six random hex digits.
export function pasteName(type, when = new Date(), salt = crypto.randomBytes(3).toString('hex')) {
  const two = (n) => String(n).padStart(2, '0');
  const day = `${when.getFullYear()}${two(when.getMonth() + 1)}${two(when.getDate())}`;
  const time = `${two(when.getHours())}${two(when.getMinutes())}${two(when.getSeconds())}`;
  return `paste-${day}-${time}-${salt}.${IMAGE[type]}`;
}

// Clear out of `folder` the pastes older than PASTE_DAYS: only files named as the bridge names a
// paste, nothing else there. Gives the names removed; a folder that is not there yet is no error.
// This machine's folder is cleared at start-up, once a day and before each paste; another
// machine's only when the next image is pasted to it (pasteCommand).
export function prunePastes(folder = path.join(os.homedir(), ...PASTES), now = Date.now()) {
  let entries = [];
  try {
    entries = readdirSync(folder);
  } catch {
    return [];                                        // no pastes yet
  }
  const removed = [];
  for (const entry of entries) {
    if (!PASTE_NAME.test(entry)) continue;
    const file = path.join(folder, entry);
    try {
      if (now - statSync(file).mtimeMs > PASTE_DAYS * 86400000) {
        unlinkSync(file);
        removed.push(entry);
      }
    } catch {
      // gone already, or not ours to remove: it is left
    }
  }
  return removed;
}

// Keep an image on this machine in `folder`, first clearing out pastes older than PASTE_DAYS.
// Gives the file's full path.
export function keepPaste(bytes, name, folder = path.join(os.homedir(), ...PASTES), now = Date.now()) {
  mkdirSync(folder, { recursive: true, mode: PRIVATE_DIR });
  prunePastes(folder, now);
  const file = path.join(folder, name);
  writeFileSync(file, bytes, { mode: PRIVATE_FILE });
  return file;
}

// Run a command over ssh with `bytes` on its standard input.
function sshWrite(target, command, bytes, timeout = 60000) {
  return new Promise((resolve, reject) => {
    const child = spawn('ssh', [...(fars.get(target)?.through() ?? []), '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', target, command], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let said = '';
    const timer = setTimeout(() => child.kill(), timeout);
    child.stdout.on('data', (chunk) => (out += chunk));
    child.stderr.on('data', (chunk) => (said += chunk));
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (code === 0) resolve(out);
      else reject(new Error((said.trim().split('\n').pop() || (signal ? 'no answer in time' : `ssh ended with ${code}`)).slice(0, 300)));
    });
    child.stdin.end(bytes);
  });
}

// Leave an image on the machine `machine`: on this one directly, on another over ssh to the target
// Herdr reaches it by. Gives the file's full path there.
async function storePaste(machine, bytes, name) {
  if (machine.source.kind === 'local') return keepPaste(bytes, name);
  if (machine.source.kind !== 'remote' || !machine.source.target) throw new Error(`${machine.name} cannot be reached to leave the image there.`);
  const out = (await sshWrite(machine.source.target, pasteCommand(name), bytes)).trim().split('\n').pop();
  if (!out || !out.endsWith(`/${name}`)) throw new Error(`${machine.name} did not say where it put the image.`);
  return out;
}

// The body of a request as bytes, or null when it runs past `max`.
async function bytesOf(req, max) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > max) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// POST /api/attach?machine=&pane=, the image itself as the body: kept on that agent's machine,
// and its path given back for the reply.
async function attach(req, res, url) {
  const type = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (req.method !== 'POST' || !ORIGINS.has(req.headers.origin)) {
    send(res, 403, { error: 'Not allowed.' });
    return;
  }
  if (!IMAGE[type]) {
    send(res, 415, { error: 'Only PNG, JPEG, GIF and WebP images can be sent.' });
    return;
  }
  const { machine, agent } = find(url.searchParams.get('machine'), url.searchParams.get('pane'));
  if (!agent) {
    send(res, 404, { error: 'That agent is no longer there.' });
    return;
  }
  const bytes = await bytesOf(req, PASTE_MAX);
  if (!bytes) {
    send(res, 413, { error: `That image is over ${PASTE_MAX / 1024 / 1024} MB.` });
    return;
  }
  const kind = sniff(bytes);
  if (!kind) {
    send(res, 415, { error: 'That file is not a PNG, JPEG, GIF or WebP image.' });
    return;
  }
  try {
    const where = await storePaste(machine, bytes, pasteName(kind));
    console.log(`kept a pasted image for ${machine.id}/${agent.pane} at ${where} (${bytes.length} bytes)`);
    send(res, 200, { ok: true, path: where });
  } catch (error) {
    console.log(`FAILED: a pasted image for ${machine.id}/${agent.pane} was not kept: ${error.message}`);
    send(res, 502, { error: `The image could not be left on ${machine.name}: ${error.message}` });
  }
}

// Whether a machine's spaces are berthed by a bridge of its own that this one can reach.
function ownBridge(machine) {
  return machine.bridge === true && machine.source.kind === 'remote' && Boolean(machine.source.target);
}

// The bridge whose pairings this one shows for a machine that runs no bridge of its own: the
// first machine in the fleet file that runs one and answers, so every bridge shows that
// machine's spaces at the same ships. Null when that is this bridge, which then berths them
// by its own rule, or when it is not a machine without a bridge.
function deputyFor(machine) {
  if (machine.bridge === true) return null;
  const first = fleet.find((item) => item.bridge === true && (item.source.kind === 'local' || (ownBridge(item) && isFresh(told.get(item.id)))));
  return first && first.source.kind !== 'local' ? first : null;
}

// The text of a machine's pairings file: over the ssh that is kept open to it, which sends it only
// when it has changed, or else by an ssh of its own. Null when it is as it was.
const PAIRINGS = '~/.config/herdr-world/berths.json';
async function pairingsOf(machine) {
  const { target } = machine.source;
  const far = fars.get(target);
  const every = clients.size ? HEAR_EVERY.watched : HEAR_EVERY.idle;   // what is new in its wait log comes behind them, this often
  if (!far?.up) {
    if (far && (await knockOf(target).knock()) === false) throw new Error('it cannot be reached');
    return hearing.take(machine.id, await ssh(target, hearing.behind(machine.id, `cat ${PAIRINGS}`, every), POLL_TIMEOUT));
  }
  const text = hearing.take(machine.id, await far.tell(hearing.behind(machine.id, changed(PAIRINGS, !told.has(machine.id) || machine.toldMisses > 0), every), POLL_TIMEOUT));
  return text.trim() === 'same' ? null : text.slice(text.indexOf('\n') + 1);
}

// Read another machine's own pairings from its bridge's file. While it cannot be read it is tried
// less and less often, and again at once when the machine is back.
async function readTold(machine) {
  machine.telling = true;
  try {
    const text = await pairingsOf(machine);
    const read = text === null ? told.get(machine.id).all : JSON.parse(text);
    machine.toldMisses = 0;
    const was = told.get(machine.id);
    told.set(machine.id, { at: Date.now(), kept: read[machine.id] ?? {}, all: read });
    if (!was) console.log(`reading ${machine.id}'s pairings from its own bridge`);
    machine.toldError = null;
  } catch (error) {
    if (machine.toldError !== error.message) console.error(`WARNING: could not read ${machine.id}'s pairings, so its spaces are berthed here by this bridge's rule: ${error.message}`);
    machine.toldError = error.message;
    machine.toldMisses = (machine.toldMisses ?? 0) + 1;
  }
  const usual = clients.size ? TOLD_EVERY.watched : TOLD_EVERY.idle;
  machine.nextTold = Date.now() + (KNOCKS && machine.toldMisses ? Math.max(usual, Math.min(TOLD_FRESH, usual * 2 ** (machine.toldMisses - 1))) : usual);
  machine.telling = false;
  if (machine.online) berth(machine);
  publish();
  if (!machine.toldMisses) await hearWorlds(machine);
}

// Take in the worlds kept on another machine's bridge. A bridge from before there were any has no
// such file and gives nothing; a read that fails is made again with the next.
async function hearWorlds(machine) {
  if (Date.now() < (machine.nextWorlds ?? 0)) return;
  machine.nextWorlds = Date.now() + (clients.size ? HEAR_EVERY.watched : HEAR_EVERY.idle);
  const { target } = machine.source;
  const far = fars.get(target);
  const command = 'cat ~/.config/herdr-world/worlds.json 2>/dev/null || true';
  try {
    const text = await (far?.up ? far.tell(command, POLL_TIMEOUT) : ssh(target, command, POLL_TIMEOUT));
    if (!text.trim() || !takeWorlds(worldFile, JSON.parse(text))) return;
    homes = readWorlds(worldFile);
    console.log(`took in the worlds kept on ${machine.id}`);
    publish();
  } catch (error) {
    console.error(`WARNING: could not take in the worlds kept on ${machine.id}: ${error.message}`);
  }
}

// Ask the bridge that berths another machine to berth a new space there with the ship the owner
// picked, on the berth this bridge chose for it: the machine's own bridge, or for a machine
// with none, the deputy whose pairings this bridge shows for it. `moved`, when the owner moved
// a space that is berthed already, is every space that moved with it: the claim says so
// (`chosen`), so the other bridge moves the spaces sharing its ship too and keeps the owner's
// choice, and each of them stands here at the new ship until that bridge says the same; they
// are held only once the claim is sent, since a move whose claim is not sent is no move.
// `picked`, for a new space, says the owner's pick was a real choice (see realChoice), so the
// other bridge keeps that space on it. A new space is held as soon as the claim is made, and
// the hold is dropped again when the claim is not sent, so no hold stands for a claim the
// other bridge never got. Gives back whether it was sent, and if not, whose bridge could not
// be reached and why.
async function sendClaim(machine, workspace, ship, slot, moved = null, picked = false) {
  const keeper = ownBridge(machine) ? machine : deputyFor(machine);
  if (!keeper || !ID.test(machine.id) || !ID.test(workspace) || !ID.test(ship)) return { sent: false, whose: `the bridge that berths ${machine.name}`, why: 'no claim can be made for that space' };
  const through = keeper === machine ? null : machine.id;
  const hold = () => {
    for (const id of moved ?? [workspace]) if (ID.test(id)) claimed.set(`${machine.id}/${id}`, { ship, at: Date.now() });
  };
  if (!moved) hold();
  const body = JSON.stringify({ workspace, ship, slot: Number.isInteger(slot) ? slot : null, at: Date.now(), ...(moved && { chosen: true }), ...(!moved && picked && { picked: true }), ...(through && { machine: through }) });
  const file = through ? `${through}--${workspace}` : workspace;
  const whose = through ? `${keeper.id}'s bridge, which berths it` : `${machine.id}'s own bridge`;
  try {
    await ssh(keeper.source.target, claimCommand(file, body));
    console.log(`claimed ${ship} for ${machine.id}/${workspace} with ${whose}`);
  } catch (error) {
    console.error(`WARNING: could not claim ${ship} for ${machine.id}/${workspace} with ${whose}, so it may berth that space elsewhere: ${error.message}`);
    if (!moved && claimed.get(`${machine.id}/${workspace}`)?.ship === ship) claimed.delete(`${machine.id}/${workspace}`);
    machine.nextTold = Date.now() + 5000;
    return { sent: false, whose, why: error.message };
  }
  if (moved) hold();
  machine.nextTold = Date.now() + 5000;
  return { sent: true };
}

// Send the moves made while a machine was not answering (moveDark) to the bridge that berths it.
// One that cannot be sent stays owed, and is tried again by the first berth() after OWED_AGAIN.
async function sendOwed(machine, kept, moves) {
  machine.sendingOwed = true;
  for (const { workspace, ship, slot, moved } of moves) {
    const { sent } = await sendClaim(machine, workspace, ship, slot, moved);
    if (sent) settled(kept, moved, ship);
    else machine.nextOwed = Date.now() + OWED_AGAIN;
  }
  save();
  machine.sendingOwed = false;
}

// Berth a machine's workspaces, and keep the pairings on disk when they change.
function berth(machine) {
  const kept = (berths[machine.id] ??= Object.create(null));
  const before = JSON.stringify(kept);
  const ids = machine.workspaces.map((workspace) => workspace.id);
  const local = machine.source.kind === 'local';
  if (local || (machine.bridge !== true && !deputyFor(machine))) {
    for (const { claim, done } of applyClaims(kept, claimsFor(readClaims(), machine.id, local), ids, POOL, Date.now(), { slots: bayOf(machine), sizes: SIZES })) {
      if (done === 'waiting') continue;
      if (done !== 'expired') console.log(`${done === 'taken' ? 'took' : 'refused'} a claim of ${claim.ship} for ${machine.id}/${claim.workspace}`);
      try {
        unlinkSync(path.join(claimDir, claim.file));
      } catch {
        // Gone already. Nothing else reads it.
      }
    }
  }
  // A claim for a machine this bridge does not berth is never applied here; it is cleared
  // once it is twice as old as any claim is kept waiting.
  if (local) {
    for (const claim of readClaims()) {
      if (Date.now() - claim.at <= 2 * CLAIM_LIFE) continue;
      try {
        unlinkSync(path.join(claimDir, claim.file));
      } catch {
        // Gone already.
      }
    }
  }
  const theirs = told.get(machine.id);
  const heldFor = (told) => {
    const held = {};
    for (const [key, claim] of claimed) {
      const [owner, id] = key.split('/');
      if (owner !== machine.id) continue;
      if (Date.now() - claim.at > CLAIM_LIFE || told[id]?.ship === claim.ship) claimed.delete(key);
      else held[id] = claim.ship;
    }
    return { ...held, ...owedShips(kept) };         // a move still owed is newer than any claim sent
  };
  const deputy = deputyFor(machine);
  if (ownBridge(machine) && isFresh(theirs)) {
    adopt(kept, theirs.kept, ids, POOL, heldFor(theirs.kept));
  } else if (deputy) {
    const said = told.get(deputy.id).all?.[machine.id] ?? {};
    adopt(kept, said, ids, POOL, heldFor(said));
  }
  const { taken, yieldTo } = heldElsewhere(machine.id);
  pair(POOL, machine.workspaces, kept, KNOWN, { taken, yieldTo, slots: bayOf(machine), sizes: SIZES }).forEach((ship, i) => {
    const workspace = machine.workspaces[i];
    workspace.ship = ship;
    workspace.slot = Object.hasOwn(kept, workspace.id) ? kept[workspace.id].slot ?? null : null;
    workspace.system = Object.hasOwn(kept, workspace.id) ? kept[workspace.id].system : workspace.label.trim().toLowerCase();
    // Hand-made choices for this space's system, if the fleet file holds any (world/systems.js says which).
    workspace.custom = config.systems?.[`${machine.id}/${workspace.system}`] ?? null;
  });
  // What has gone is kept for a space made again under its name, but holds no ship.
  const here = new Set(machine.workspaces.map((workspace) => workspace.id));
  for (const [id, entry] of Object.entries(kept)) {
    if (here.has(id)) delete entry.gone;
    else entry.gone = true;
  }
  // What the owner moved while the machine was not answering goes to the bridge that berths it, as
  // moveSpace sends it for one that answers. Where that is this bridge, it is done already.
  const moves = owing(kept, ids);
  if (!ownBridge(machine) && !deputy) for (const { moved, ship } of moves) settled(kept, moved, ship);
  else if (moves.length && !machine.sendingOwed && Date.now() >= (machine.nextOwed ?? 0)) sendOwed(machine, kept, moves);
  if (JSON.stringify(kept) === before) return;
  save();
}

// Write one of the bridge's own files whole: into a file beside it, then moved over it, so
// another bridge reading it over ssh never finds it half written.
export function keepFile(file, text) {
  const part = `${file}.${process.pid}.part`;
  writeFileSync(part, text, { mode: PRIVATE_FILE });
  renameSync(part, file);
}

// Keep when each machine last answered, at most every SEEN_EVERY ms while it answers.
const SEEN_EVERY = 60000;
function saveSeen(machine, now) {
  machine.seenSaved = now;
  try {
    mkdirSync(keepDir, { recursive: true, mode: PRIVATE_DIR });
    keepFile(seenFile, `${JSON.stringify(Object.fromEntries(fleet.filter((item) => Number.isFinite(item.lastSeen)).map((item) => [item.id, item.lastSeen])), null, 2)}\n`);
  } catch (error) {
    console.error(`could not save ${seenFile}: ${error.message}`);
  }
}

function save() {
  try {
    mkdirSync(path.dirname(berthFile), { recursive: true, mode: PRIVATE_DIR });
    keepFile(berthFile, `${JSON.stringify(berths, null, 2)}\n`);
  } catch (error) {
    console.error(`could not save ${berthFile}: ${error.message}`);
  }
}

// One workspace's agents in the order of Herdr's tab bar, each with the tab it is in (and
// whether other agents share it), the label on its pane if it has one, and the pane of the
// one whose state changed last. Herdr numbers every state change on a machine, so the
// highest number belongs to the session that was worked in last. A tab's place in Herdr's
// list is its place in the tab bar, and a tab nobody has named is labelled with that place.
export function sessions(snapshot, workspaceId) {
  const { list = [], latest = null } = indexSnapshot(snapshot).get(workspaceId) ?? {};
  return { list, latest };
}

// Keep what an agent's status line said. A screen that shows no status line, as a dialog
// can, leaves the last reading standing.
function keepMeter(agent, screen) {
  const meter = meterOf(screen) ?? meters.get(agent.key)?.meter ?? null;
  meters.set(agent.key, { at: Date.now(), seq: agent.seq, meter });
}

// Read one agent's status line: the one on this machine whose reading is oldest, or whose
// state has changed since it was read.
async function readMeter(machine) {
  const now = Date.now();
  const due = machine.workspaces
    .flatMap((workspace) => workspace.agents)
    .filter((agent) => agent.status !== 'blocked')  // its question is read again as often, status line and all
    .map((agent) => ({ agent, known: meters.get(agent.key) }))
    .filter(({ agent, known }) => !known || now - known.at > METER_EVERY || (known.seq !== agent.seq && now - known.at > METER_GAP * 2))
    .sort((a, b) => (a.known?.at ?? 0) - (b.known?.at ?? 0))[0];
  machine.nextMeter = now + METER_GAP;
  if (!due) return;
  machine.metering = true;
  try {
    keepMeter(due.agent, await run(['agent', 'read', due.agent.pane, '--source', 'visible', '--lines', '10'], label(machine)));
  } catch {
    keepMeter(due.agent, '');
  }
  machine.metering = false;
  publish();
}

// A waiting pane as it stands now, with its colours: they tell an answer's words from what is said about it.
const screenOf = (machine, agent) => run(['agent', 'read', agent.pane, '--source', 'visible', '--lines', '120', '--format', 'ansi'], label(machine));
async function readDialog(machine, agent) {
  noteScreen(machine, agent, await dialogs.read(agent, () => screenOf(machine, agent)));
}

// What a read of a waiting pane says beside its dialog: the status line, the wait log and the
// advice, all of which go by the words alone. Null is a read that failed or came too late.
function noteScreen(machine, agent, screen) {
  const plain = screen === null ? null : plainOf(screen);
  if (plain !== null) keepMeter(agent, plain);
  waits.asked(agent, dialogs.get(agent), plain);
  advice.look(machine.id, agent, dialogs.get(agent));
  publish();
}

// Read a waiting question again, in case it changed while the agent's state did not. The one on
// show stands until the new screen has come, and for good when the read fails, a key is being
// sent to that pane, or another read got there first.
async function lookAgain(machine, agent) {
  const shown = dialogs.get(agent)?.revision;
  if (!shown || looking.has(agent.key) || sendingKeys.has(agent.key)) return;
  looking.add(agent.key);
  const screen = await screenOf(machine, agent).catch(() => '');
  looking.delete(agent.key);
  if (!screen.trim() || sendingKeys.has(agent.key) || dialogs.get(agent)?.revision !== shown) return;
  await dialogs.read(agent, async () => screen);
  noteScreen(machine, agent, screen);
}

// What is kept of an agent's state: { status, seq, since, approx }. This is the one place the
// bridge sees an agent change state, by a line's news or by a poll.
function markState(key, agent, now, fresh) {
  const was = held.get(key);
  if (was && was.status === agent.agent_status && was.seq === agent.state_change_seq) return was;
  const mark = { status: agent.agent_status, seq: agent.state_change_seq, since: now, approx: was ? false : fresh };
  held.set(key, mark);
  return mark;
}

// One agent as the page is told about it. `fresh` is true on the first look at a machine,
// when how long an agent has been in its state can only be a floor.
function entryOf(machine, snapshot, agent, tab, label, now, fresh) {
  const key = `${machine.id}/${agent.pane_id}`;
  const first = !held.has(key);
  const mark = markState(key, agent, now, fresh);
  waits.saw(key, mark, first, { kind: agent.agent, name: label || agent.name || tab?.label, space: agent.workspace_id, folder: home(agent.cwd) }, now);
  const entry = {
    key,
    pane: agent.pane_id,
    name: agent.name || null,
    kind: agent.agent || 'agent',
    title: agent.terminal_title_stripped || '',
    label,
    status: agent.agent_status,
    folder: home(agent.cwd),
    focused: !!agent.focused,
    since: mark.since,
    approx: mark.approx,
    tab,
    seq: agent.state_change_seq ?? 0,
    meter: meters.get(key)?.meter ?? null,
    dialog: null,
  };
  origins.set(key, { workspace: agent.workspace_id, cwd: agent.cwd || '' });
  if (entry.status === 'blocked') {
    if (dialogs.needsRead(entry)) readDialog(machine, entry);
    else if (waits.due(key, now, clients.size ? REREAD.watched : REREAD.idle)) lookAgain(machine, entry);
  } else {
    dialogs.delete(key);
  }
  return entry;
}

// How long a machine that answered stays as it was through bad answers. A busy Herdr now and then
// answers a snapshot with nothing ("Unexpected end of JSON input") or not in time; on 2026-11-27,
// with the Mac's load past 100, that came every few minutes for 11 to 88 s at a time. Each bad
// answer emptied the machine of its spaces, and anyone in orbit round one was told it was gone.
// On 2026-11-28, at load 44 to 78, machines that answered a read in 3.7 s were still counted
// offline. So a machine that answered stays as it was, its last good picture standing, until it
// has failed MISSES reads in a row and FLAKE ms have passed since it last answered: a slow
// machine is not an offline one. Then it goes offline. Its spaces stay, with no sessions, for
// darkSpaces to draw dark in its bay; `misses` counts the reads in a row that failed.
export const FLAKE = 60000;
export const MISSES = 3;
export function failed(machine, error, now, rate) {
  const misses = (machine.misses ?? 0) + 1;
  if (machine.online && (misses < MISSES || now - (machine.lastSeen ?? 0) < FLAKE)) return { misses, nextPoll: now + (machine.source?.kind === 'local' ? rate.local : rate.remote) };
  const workspaces = (machine.workspaces ?? []).map((workspace) => ({ ...workspace, agents: [], latest: null }));
  return { online: false, error, misses, workspaces, nextPoll: now + rate.retry };
}

// A machine has answered: if its line is down, try it now and not when the pause is over, unless
// tries at it start processes and fail.
function nudge(machine) {
  const line = lines.get(label(machine) ?? '');
  if (line && !line.up && line.cheap()) line.nudge();
}

// A machine answers again: read its pairings, and see whether a knock at it can be believed.
function backOnline(machine) {
  machine.nextTold = 0;
  if (KNOCKS && machine.source.target) knockOf(machine.source.target).check();
}

// A machine that does not answer is knocked at before it is asked in full, where a knock can say
// (bridge/far.mjs), so one that is asleep costs no process each time and is seen soon after it
// wakes. It is asked in full now and then all the same.
async function knockFirst(machine) {
  const now = Date.now();
  const full = now - (machine.looked ?? 0) > pace().retry * ANYWAY;
  if (!KNOCKS || full || machine.online || !machine.source.target || !knockOf(machine.source.target).right) {
    poll(machine);
    return;
  }
  machine.busy = true;
  const there = await knockOf(machine.source.target).knock();
  machine.busy = false;
  if (there === false) machine.nextPoll = now + KNOCK_EVERY;
  else poll(machine);
}

// Look at a machine. A line that opens starts a look of its own beside one that hangs, and then
// the later look is the one that counts: an answer to an earlier one than was last shown is
// dropped, and so is its failure.
//
// With `beside` it is a second try at a look that hangs: over the line alone, so that it starts
// nothing, and only its answer counts. The look it was beside is then given up.
async function poll(machine, beside = false) {
  const turn = (machine.turn = (machine.turn ?? 0) + 1);
  const now = Date.now();
  machine.asked = now;
  if (!beside) {
    machine.busy = true;
    machine.again = null;
    machine.main = turn;
    machine.looked = now;
  }
  try {
    const answer = beside ? herdr.overLine(['api', 'snapshot'], label(machine), POLL_TIMEOUT) : run(['api', 'snapshot'], label(machine), POLL_TIMEOUT);
    const snapshot = JSON.parse(await answer).result.snapshot;
    if (turn < (machine.shown ?? 0)) return;
    machine.shown = turn;
    if (beside && machine.main < turn) machine.main = turn;
    const fresh = !machine.polled;
    const index = indexSnapshot(snapshot);
    machine.workspaces = [...snapshot.workspaces].sort((a, b) => a.number - b.number).map((workspace) => {
      const { list, latest, folder, shells } = index.get(workspace.workspace_id);
      return {
        id: workspace.workspace_id,
        label: workspace.label || workspace.workspace_id,
        shells,
        folder,
        latest: latest ? `${machine.id}/${latest}` : null,
        agents: list.map(({ agent, tab, label }) => entryOf(machine, snapshot, agent, tab, label, now, fresh)),
      };
    });
    berth(machine);
    const live = new Set(machine.workspaces.flatMap((workspace) => workspace.agents.map((agent) => agent.key)));
    for (const known of [held, meters, origins, owedKeys]) for (const key of known.keys()) if (key.startsWith(`${machine.id}/`) && !live.has(key)) {
      known.delete(key);
      dialogs.delete(key);
    }
    waits.polled(machine.id, live, now);
    machine.panes = snapshot.panes.length;
    machine.tabIds = (snapshot.tabs ?? []).map((tab) => tab.tab_id);
    machine.paneIds = snapshot.panes.map((pane) => pane.pane_id);
    if (!machine.online) backOnline(machine);
    nudge(machine);
    machine.online = true;
    machine.polled = true;
    machine.lastSeen = now;
    machine.misses = 0;
    machine.error = null;
    if (now - (machine.seenSaved ?? 0) > SEEN_EVERY) saveSeen(machine, now);
    machine.nextPoll = now + (machine.source.kind === 'local' ? pace().local : pace().remote);
    lines.get(label(machine) ?? '')?.watch(machine.paneIds);
  } catch (error) {
    if (turn !== machine.main) return;
    const was = machine.online;
    Object.assign(machine, failed(machine, notInstalled(error) && machine.source.kind === 'local' ? NO_HERDR : reason(error), now, pace()));
    if (was && !machine.online) {
      console.error(`WARNING: ${machine.id} has not answered ${machine.misses} reads in a row since ${new Date(machine.lastSeen ?? now).toISOString()}; its ships stand dark until it does: ${machine.error}`);
      saveSeen(machine, now);
    }
  }
  if (turn === machine.main) machine.busy = false;
  publish();
  if (!machine.busy && machine.again !== null) news(machine, machine.again);
}

// Wait for Herdr to recognise an agent in a pane a launcher was just typed into. Gives
// the agent's state once it is up, or what the shell last said when it never came up.
async function agentUp(machine, pane) {
  const until = Date.now() + START_WAIT;
  let said = '';
  while (Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    try {
      const found = JSON.parse(await run(['pane', 'get', pane], label(machine))).result.pane;
      if (found.agent) return { up: true, status: found.agent_status };
      said = (await run(['pane', 'read', pane, '--source', 'visible', '--lines', '8'], label(machine))).split('\n').map((line) => line.trim()).filter(Boolean).slice(-2).join(' / ').slice(0, 240);
      if (/command not found|not recognized|No such file/i.test(said)) break;
    } catch {
      // The machine did not answer this once. Ask again until the time is up.
    }
  }
  return { up: false, said };
}

// Where a new space's shell goes first, written for the shell on the far side: the home
// folder is left to that shell to expand, and the rest is quoted. FOLDER keeps quotes out.
export function cdLine(folder) {
  if (folder === '~') return 'cd ~';
  return folder.startsWith('~/') ? `cd ~/'${folder.slice(2)}'` : `cd '${folder}'`;
}

// A new space's name: the last folder in its path.
export function spaceName(folder) {
  return folder === '~' ? 'home' : folder.replace(/\/+$/, '').split('/').pop();
}

// A name as herdr's command line is given it. Its parser takes a word that opens with a dash for an
// option wherever it stands: `--clear` as a pane's name takes the name away, and `-h` prints the
// help and names nothing, without an error. A space before it makes it a name.
export const asName = (name) => (name.startsWith('-') ? ` ${name}` : name);

// A name the owner typed, tidied: one line, its ends trimmed. '' when it is not one Herdr
// should be given.
export function cleanName(text) {
  const name = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '';
  return NAME.test(name) ? name : '';
}

// A new space, started from the seat of a ship that has none: a workspace of its own,
// berthed with that ship, whose shell goes to the folder and then runs the owner's
// launcher by name. Herdr does not expand `~` and opens a folder that is not there as the
// home folder without a word, so the shell does the `cd` and a wrong folder stops it
// there. A workspace this makes that never gets an agent is closed again.
// An original the owner picked while a known ship was free is kept as their choice (see
// realChoice), here and, through the claim, on the bridge that berths the machine. When that
// bridge cannot be told, the space still starts, since the workspace and the agent are the
// point and the ship can be changed after: the ship is not held for it (see sendClaim) and
// it keeps no owner's choice here either, so this bridge and that one agree from the start
// and that bridge's pairings show as soon as they are read; the page is told whose bridge
// and why (`unsent`), and Change ship sets the ship once that bridge answers.
async function startSpace(res, body) {
  const machine = fleet.find((entry) => entry.id === body.machine && entry.online);
  const folder = typeof body.folder === 'string' ? body.folder.trim() : '';
  const launcher = typeof body.launcher === 'string' ? body.launcher : '';
  if (!machine || !POOL.includes(body.ship)) {
    send(res, 404, { error: machine ? 'That ship is not in the fleet.' : 'That machine is not answering.' });
    return;
  }
  const kept = (berths[machine.id] ??= Object.create(null));
  const mine = Object.values(kept).filter((entry) => entry?.ship && !entry.gone);
  const { taken } = heldElsewhere(null);
  if (taken.has(body.ship)) {
    send(res, 409, { error: 'Another space has that ship now. Pick another.' });
    return;
  }
  const chosen = realChoice(body.ship, POOL, KNOWN, taken);
  const bay = new Map(mine.filter((entry) => Number.isInteger(entry.slot)).map((entry) => [entry.slot, entry.ship]));
  if (new Set(mine.map((entry) => entry.ship)).size >= bayOf(machine)) {
    send(res, 409, { error: `Every berth in ${machine.name}'s bay is taken. Close a space there first, or pick another machine.` });
    return;
  }
  if (folder.length > 200 || !FOLDER.test(folder)) {
    send(res, 400, { error: 'Write the folder as ~/projects/thing or /Users/me/thing, with plain names (letters, numbers, . _ - and spaces).' });
    return;
  }
  if (!LAUNCHER.test(launcher)) {
    send(res, 400, { error: 'A launcher is one word: the alias or command that starts the agent.' });
    return;
  }
  const named = cleanName(body.name);
  if (typeof body.name === 'string' && body.name.trim() && !named) {
    send(res, 400, { error: 'A name is one line of up to 60 characters.' });
    return;
  }
  const name = named || spaceName(folder);
  // The berth: the one this ship last stood in here, if it is free and it still fits there,
  // or else the lowest free one it fits in (see berthFor).
  const before = Object.values(kept).find((entry) => entry?.gone && entry.ship === body.ship)?.slot;
  const slot = berthFor(body.ship, bay, bayOf(machine), SIZES, before);
  let made = null;
  let unsent = null;
  const undo = async () => {
    if (!made) return;
    delete kept[made.workspace.workspace_id];
    save();
    await run(['workspace', 'close', made.workspace.workspace_id], label(machine)).catch(() => {});
  };
  claims.set(body.ship, machine.id);
  try {
    made = JSON.parse(await run(['workspace', 'create', '--label', asName(name), '--no-focus'], label(machine), 20000)).result;
    for (const [id, entry] of Object.entries(kept)) if (entry?.gone && entry.ship === body.ship) delete kept[id];
    kept[made.workspace.workspace_id] = { ship: body.ship, slot, label: name.trim().toLowerCase(), ...(chosen && { chosen: true }) };
    save();
    const elsewhere = Boolean(ownBridge(machine) || deputyFor(machine));
    const told = await sendClaim(machine, made.workspace.workspace_id, body.ship, slot, null, chosen);
    if (elsewhere && !told.sent) {
      if (Object.hasOwn(kept, made.workspace.workspace_id)) delete kept[made.workspace.workspace_id].chosen;
      save();
      unsent = { whose: told.whose, why: String(told.why ?? '').trim().split('\n').pop().slice(0, 200) };
    }
    await run(['pane', 'run', made.root_pane.pane_id, `${cdLine(folder)} && ${launcher}`], label(machine), 20000);
  } catch (error) {
    await undo();
    claims.delete(body.ship);
    send(res, 502, { error: `The new space could not be set up: ${reason(error)}` });
    return;
  }
  const pane = made.root_pane.pane_id;
  const came = await agentUp(machine, pane);
  claims.delete(body.ship);
  if (!came.up) {
    await undo();
    send(res, 502, { error: `No agent came up in ${folder} on ${machine.name}, so the space was closed again.${came.said ? ` Its shell said: ${came.said}` : ''}` });
    return;
  }
  console.log(`started a space at ${machine.id}/${made.workspace.workspace_id} with ${launcher} in ${folder}, berthed with ${body.ship}`);
  if (machine.busy) machine.nextPoll = 0;
  else await poll(machine);
  send(res, 200, { ok: true, key: `${machine.id}/${pane}`, waiting: came.status === 'blocked', ...(unsent && { unsent }) });
}

// Move a space to another ship from the stores, as the owner picked on the page: the spaces
// sharing its ship move with it, and the old ship goes back to the stores (see reship). The
// ship must be one no space holds and none is being set up with. For a machine whose spaces
// another bridge berths, the pick is sent to that bridge as a claim, and the spaces moved stand
// here at the new ship until it says the same; when the claim cannot be sent, nothing moves and
// the page is told whose bridge could not be reached. On a machine that is not answering, the
// spaces are those it is shown with, dark, and the move is kept here and settled once it answers
// (see moveDark).
async function moveSpace(res, body) {
  const machine = fleet.find((entry) => entry.id === body.machine);
  if (!machine) {
    send(res, 404, { error: 'That machine is not in the fleet.' });
    return;
  }
  const kept = (berths[machine.id] ??= Object.create(null));
  const spaces = machine.online ? machine.workspaces : darkSpaces(machine.workspaces, kept);
  const space = typeof body.workspace === 'string' ? spaces.find((workspace) => workspace.id === body.workspace) : null;
  if (!space || !Object.hasOwn(kept, space.id) || kept[space.id]?.gone) {
    send(res, 404, { error: 'That space is no longer there.' });
    return;
  }
  if (typeof body.ship !== 'string' || !POOL.includes(body.ship)) {
    send(res, 404, { error: 'That ship is not in the fleet.' });
    return;
  }
  if (kept[space.id].ship === body.ship) {
    send(res, 409, { error: 'That space is on that ship already.' });
    return;
  }
  if (heldElsewhere(null).taken.has(body.ship)) {
    send(res, 409, { error: 'Another space has that ship now. Pick another.' });
    return;
  }
  const bay = { slots: bayOf(machine), sizes: SIZES };
  if (!machine.online) {
    const { was, moved } = moveDark(kept, machine.workspaces, space.id, body.ship, bay);
    save();
    publish();
    console.log(`moved ${machine.id}/${space.id}${moved.length > 1 ? ` and the ${moved.length - 1} sharing its ship` : ''} from ${was ?? 'no ship'} to ${body.ship} while ${machine.id} is not answering`);
    send(res, 200, { ok: true, ship: body.ship, was });
    return;
  }
  // A machine another bridge berths moves only once that bridge has the claim: the move is
  // worked out on a copy for the berth and the spaces it takes, the ship is held for it while
  // the claim is sent, and nothing here changes when it cannot be.
  if (ownBridge(machine) || deputyFor(machine)) {
    const plan = reshipped(kept, machine.workspaces.map((workspace) => workspace.id), space.id, body.ship, bay);
    claims.set(body.ship, machine.id);
    const told = await sendClaim(machine, space.id, body.ship, plan.kept[space.id].slot, plan.moved);
    claims.delete(body.ship);
    if (!told.sent) {
      send(res, 502, { error: unsentMove(told.whose, told.why) });
      return;
    }
  }
  const ids = machine.workspaces.map((workspace) => workspace.id);
  const { was, moved } = reship(kept, ids, space.id, body.ship, bay);
  settled(kept, moved, body.ship);                  // told just now, so nothing is owed from before
  save();
  berth(machine);
  publish();
  console.log(`moved ${machine.id}/${space.id}${moved.length > 1 ? ` and the ${moved.length - 1} sharing its ship` : ''} from ${was ?? 'no ship'} to ${body.ship}`);
  send(res, 200, { ok: true, ship: body.ship, was });
}

// Rename a space (its Herdr workspace) or a session (the Herdr tab it is in, or its pane when
// other sessions share the tab). A space keeps its ship and its sky through a rename, since
// both are kept by the workspace's id. A tab or pane keeps its name for as long as it is
// there, whatever the agent in it calls itself.
async function rename(res, body) {
  const machine = fleet.find((entry) => entry.id === body.machine && entry.online);
  // A blank name hands the name back: Herdr's default goes back on, and the namer names it again.
  const blank = typeof body.name === 'string' && !body.name.trim();
  const name = blank ? '' : cleanName(body.name);
  if (!name && !blank) {
    send(res, 400, { error: 'A name is one line of up to 60 characters.' });
    return;
  }
  const space = machine && typeof body.workspace === 'string' ? machine.workspaces.find((workspace) => workspace.id === body.workspace) : null;
  const agent = machine && !space && typeof body.pane === 'string' ? find(machine.id, body.pane).agent : null;
  if (!space && !agent) {
    send(res, 404, { error: 'That is no longer there.' });
    return;
  }
  if (!space && !agent.tab?.id) {
    send(res, 409, { error: 'Herdr did not say which tab that session is in, so it cannot be renamed from here.' });
    return;
  }
  const fallback = space ? spaceName(space.folder) || space.id : '';
  const byPane = !space && agent.tab.shared;
  const args = space ? ['workspace', 'rename', space.id, asName(name || fallback)] : byPane ? ['pane', 'rename', agent.pane, blank ? '--clear' : asName(name)] : ['tab', 'rename', agent.tab.id, asName(name)];
  try {
    await run(args, label(machine), 20000);
  } catch (error) {
    send(res, 502, { error: reason(error) });
    return;
  }
  if (blank) {
    given.delete(space ? `${machine.id}/space/${space.id}` : byPane ? `${machine.id}/pane/${agent.pane}` : `${machine.id}/tab/${agent.tab.id}`);
    saveNames();
  }
  console.log(`${blank ? 'handed back the name of' : 'renamed'} ${space ? `the space ${machine.id}/${space.id}` : `the session at ${machine.id}/${agent.pane}`}${blank ? '' : ` (${name.length} characters)`}`);
  if (machine.busy) machine.nextPoll = 0;
  else await poll(machine);
  send(res, 200, { ok: true, name: name || (space ? fallback : ''), handed: blank });
}

function shipSizes(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    console.error(`WARNING: could not read ${path.basename(file)}, so ships are berthed without regard to their size`);
    return {};
  }
}

function picture() {
  return {
    host: os.hostname().split('.')[0],
    ...(config.demo === true && { demo: true }),   // a made-up fleet (demo/start.mjs): the page says so on every screen
    launchers,
    launcherInfo,
    ships: POOL,
    // The ships no space holds, on any machine: the ones the podium offers for a new space.
    free: (() => {
      const { taken } = heldElsewhere(null);
      return POOL.filter((ship) => !taken.has(ship));
    })(),
    advice: { level: advice.level(), claude: Boolean(adviser) },  // suggested answers on the desk: off, log or claude
    day: waits.today(),                             // today's waits in figures, off the wait log
    machines: fleet.map((machine) => ({
      id: machine.id,
      name: machine.name,
      short: machine.short,
      slot: machine.slot,
      accent: machine.accent,
      berths: bayOf(machine),
      source: machine.source.kind,
      online: machine.online,
      lastSeen: machine.lastSeen,
      error: machine.error,
      berthedBy: machine.source.kind === 'local' ? 'this bridge' : ownBridge(machine) && isFresh(told.get(machine.id)) ? 'its own bridge' : deputyFor(machine) ? `${deputyFor(machine).id}'s bridge, by rule` : 'this bridge, by rule',
      // A machine that is not answering keeps its spaces in its bay, dark, with no sessions.
      workspaces: (machine.online ? machine.workspaces : darkSpaces(machine.workspaces, berths[machine.id]).map((workspace) => ({ ...workspace, custom: workspace.custom ?? config.systems?.[`${machine.id}/${workspace.system}`] ?? null }))).map(({ folder, ...workspace }) => ({
        ...workspace,
        home: homes[`${machine.id}/${workspace.system}`] ?? null,
        agents: workspace.agents.map((agent) => ({ ...agent, meter: meters.get(agent.key)?.meter ?? agent.meter, dialog: dialogs.get(agent) })),
      })),
    })),
  };
}

// The launcher list as edited on the page: kept for this machine in the keep folder, then
// offered to every open page at once.
function saveLaunchers(res, body) {
  const list = Array.isArray(body.launchers) ? body.launchers : null;
  if (!list || !list.length) {
    send(res, 400, { error: 'Keep at least one launcher.' });
    return;
  }
  const bad = list.find((entry) => !entry || typeof entry.name !== 'string' || !LAUNCHER.test(entry.name));
  if (bad) {
    send(res, 400, { error: `\u201c${String(bad?.name ?? '').slice(0, 32)}\u201d cannot be typed as a launcher: one word, a letter first, letters, digits, - and _, up to 32.` });
    return;
  }
  const names = list.map((entry) => entry.name);
  const twice = names.find((name, i) => names.indexOf(name) !== i);
  if (twice) {
    send(res, 400, { error: `${twice} is in the list twice.` });
    return;
  }
  const engine = list.find((entry) => entry.engine && !ENGINE.test(String(entry.engine).trim()));
  if (engine) {
    send(res, 400, { error: `\u201c${String(engine.engine).slice(0, 24)}\u201d is not an engine name: a word or two, a letter first, up to 24.` });
    return;
  }
  // Each kept with what the old list knew of it that the page does not edit (per-machine notes).
  const cleaned = cleanLaunchers({
    launchers: names,
    launcherInfo: Object.fromEntries(list.map(({ name, engine: kind, checks, says, runs }) => [name, { ...(launcherInfo[name] ?? {}), engine: kind, checks, says, runs }])),
  });
  try {
    mkdirSync(path.dirname(launcherFile), { recursive: true, mode: PRIVATE_DIR });
    keepFile(launcherFile, `${JSON.stringify(cleaned, null, 2)}\n`);
  } catch (error) {
    send(res, 500, { error: `The list could not be kept: ${reason(error)}` });
    return;
  }
  ({ launchers, launcherInfo } = cleaned);
  console.log(`launchers kept: ${launchers.join(', ')}`);
  send(res, 200, { ok: true, ...cleaned });
  publish();
}

// The graphics level kept for this machine; a missing, unreadable or unknown one is medium.
export function readGraphics(file) {
  const kept = existsSync(file) ? readJsonOr(file, null) : null;
  return LEVELS.includes(kept?.level) ? kept.level : DEFAULT;
}

// Keep the level chosen on the page, for this machine. Answers with the status and body to send.
export function saveGraphics(file, body) {
  const level = body?.level;
  if (!LEVELS.includes(level)) {
    return { status: 400, payload: { error: `\u201c${String(level ?? '').slice(0, 24)}\u201d is not a graphics level: low, medium, high or ultra.` } };
  }
  try {
    mkdirSync(path.dirname(file), { recursive: true, mode: PRIVATE_DIR });
    keepFile(file, `${JSON.stringify({ level }, null, 2)}\n`);
  } catch (error) {
    return { status: 500, payload: { error: `The level could not be kept: ${reason(error)}` } };
  }
  return { status: 200, payload: { level } };
}

// What is said of spaces' worlds, less anything that is not that: space -> { world, at }, with a null
// world for a space given its first planet back. A bare number is from before the time was kept.
function saidOf(kept, now = Date.now()) {
  return Object.fromEntries(Object.entries(kept && typeof kept === 'object' ? kept : {})
    .map(([space, said]) => [space, onMap(said) ? { world: said, at: 0 } : { world: said?.world, at: said?.at }])
    .filter(([, { world, at }]) => (world === null || onMap(world)) && Number.isFinite(at) && at < now + 86400000));
}
function saidIn(file) {
  return saidOf(existsSync(file) ? readJsonOr(file, null) : null);
}

// The worlds kept as spaces' own planets, space -> world. Two machines can give one world to two
// spaces before either hears of the other: the later has it, and the other its first planet.
function worldsOf(said) {
  const taken = new Set();
  const newest = Object.entries(said).filter(([, { world }]) => world !== null).sort(([a, x], [b, y]) => y.at - x.at || (a < b ? -1 : 1));
  return Object.fromEntries(newest.filter(([, { world }]) => !taken.has(world) && taken.add(world)).map(([space, { world }]) => [space, world]));
}
export function readWorlds(file) {
  return worldsOf(saidIn(file));
}

function writeWorlds(file, said) {
  mkdirSync(path.dirname(file), { recursive: true, mode: PRIVATE_DIR });
  keepFile(file, `${JSON.stringify(said, null, 2)}\n`);
}

// Join another bridge's list to this one's, the newest word on each space standing. Whether that
// changed anything here.
export function takeWorlds(file, theirs) {
  const said = saidIn(file);
  const rank = ({ world, at }) => [at, world ?? -1];
  const newer = Object.entries(saidOf(theirs)).filter(([space, word]) => {
    if (!Object.hasOwn(said, space)) return true;
    const [[at, world], [wasAt, was]] = [rank(word), rank(said[space])];
    return at > wasAt || (at === wasAt && world > was);
  });
  if (newer.length) writeWorlds(file, { ...said, ...Object.fromEntries(newer) });
  return newer.length > 0;
}
function onMap(world) {
  return Number.isInteger(world) && world >= 0 && world < MANY;
}

// Keep world `world` as the planet of the space whose seed is `space`, or with null give the space its
// first planet back. A world is one space's at a time. Answers with the status and body to send, and
// `homes`, what is kept now.
export function saveWorld(file, space, world, now = Date.now()) {
  const said = saidIn(file);
  const kept = worldsOf(said);
  if (world !== null && !onMap(world)) return { status: 400, payload: { error: 'That world is not on the map.' }, homes: kept };
  if (world !== null && Object.entries(kept).some(([id, other]) => other === world && id !== space)) return { status: 409, payload: { error: 'Another space keeps that world. Pick another.' }, homes: kept };
  // Later than what stood, so it is the newest word even where another machine's clock runs ahead.
  const next = { ...said, [space]: { world, at: Math.max(now, (said[space]?.at ?? 0) + 1) } };
  try {
    writeWorlds(file, next);
  } catch (error) {
    return { status: 500, payload: { error: `The world could not be kept: ${reason(error)}` }, homes: kept };
  }
  return { status: 200, payload: { world }, homes: worldsOf(next) };
}

function keepWorld(res, body) {
  const machine = fleet.find((entry) => entry.id === body?.machine);
  const space = machine?.workspaces.find((workspace) => workspace.id === body.workspace);
  if (!space?.system) {
    send(res, 404, { error: 'That space is no longer there.' });
    return;
  }
  const { status, payload, homes: now } = saveWorld(worldFile, `${machine.id}/${space.system}`, body.world);
  homes = now;
  if (status === 200) {
    console.log(`${machine.id}/${space.id} ${body.world === null ? 'has its first planet back' : `keeps world ${body.world}`}`);
    publish();
  }
  send(res, status, payload);
}

// The page as served: the token that lets it read and drive sessions, and the graphics level
// it makes its renderer at.
export function fillPage(html, token, level) {
  return html.replace('__HERDR_WORLD_TOKEN__', token).replace('__HERDR_WORLD_GRAPHICS__', level);
}

function find(machineId, pane) {
  const machine = fleet.find((entry) => entry.id === machineId);
  if (!machine || !machine.online || !PANE.test(pane || '')) return {};
  const agent = machine.workspaces.flatMap((workspace) => workspace.agents).find((entry) => entry.pane === pane);
  return { machine, agent };
}

async function json(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 64 * 1024) throw new Error('request too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function send(res, status, payload) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(payload));
}

async function api(req, res, url) {
  if (req.headers['x-herdr-world'] !== TOKEN) {
    send(res, 403, { error: 'This page is out of date. Reload it.' });
    return;
  }
  if (req.method === 'GET' && url.pathname === '/api/read') {
    const { machine, agent } = find(url.searchParams.get('machine'), url.searchParams.get('pane'));
    if (!agent) {
      send(res, 404, { error: 'That agent is no longer there.' });
      return;
    }
    const lines = Math.min(200, Math.max(20, Number(url.searchParams.get('lines')) || 60));
    // Herdr cannot scroll back through a waiting agent's history, so read what is on its screen.
    const read = (source, ...more) => run(['agent', 'read', agent.pane, '--source', source, '--lines', String(lines), ...more], label(machine));
    // With the terminal's styling where Herdr gives it, so the window can show a heading, bold,
    // code and a quotation as the terminal does; `text` is the same screen without it.
    const styled = async (source) => {
      const ansi = await read(source, '--format', 'ansi').catch(() => null);
      return ansi?.includes('\x1b') ? { text: plainOf(ansi), ansi } : { text: plainOf(ansi ?? await read(source)) };
    };
    try {
      const out = agent.status === 'blocked' ? await styled('visible') : await styled('recent-unwrapped').catch(() => styled('visible'));
      keepMeter(agent, out.text);
      send(res, 200, out);
    } catch (error) {
      send(res, 502, { error: reason(error) });
    }
    return;
  }
  if (url.pathname === '/api/attach') {
    await attach(req, res, url);
    return;
  }
  if (req.method !== 'POST' || !ORIGINS.has(req.headers.origin) || !(req.headers['content-type'] || '').startsWith('application/json')) {
    send(res, 403, { error: 'Not allowed.' });
    return;
  }
  const body = await json(req);
  waits.watch(res, url.pathname, body, find(body?.machine, body?.pane).agent);
  if (url.pathname === '/api/rename') {
    await rename(res, body);
    return;
  }
  if (url.pathname === '/api/launchers') {
    saveLaunchers(res, body);
    return;
  }
  if (url.pathname === '/api/graphics') {
    const { status, payload } = saveGraphics(graphicsFile, body);
    if (status === 200) console.log(`graphics kept: ${payload.level}`);
    send(res, status, payload);
    return;
  }
  if (url.pathname === '/api/advice') {
    const { status, payload } = advice.choose(body?.level);
    if (status === 200) console.log(`suggested answers: ${payload.level}`);
    send(res, status, payload);
    publish();
    return;
  }
  if (url.pathname === '/api/rules') {
    const { status, payload } = await advice.rules(body);
    send(res, status, payload);
    return;
  }
  if (url.pathname === '/api/world') {
    keepWorld(res, body);
    return;
  }
  if (url.pathname === '/api/ship') {
    await moveSpace(res, body);
    return;
  }
  if (url.pathname === '/api/open' && typeof body.ship === 'string') {
    await startSpace(res, body);
    return;
  }
  if (url.pathname === '/api/open') {
    // A new session: a tab in a workspace, in its folder, with the owner's launcher typed
    // into its shell by name. The workspace is named outright, or is the one an existing
    // session is in. The tab is not given the focus, so nobody's typing is interrupted.
    const machine = fleet.find((entry) => entry.id === body.machine && entry.online);
    const beside = machine && typeof body.pane === 'string' ? origins.get(`${machine.id}/${body.pane}`) : null;
    const space = machine && typeof body.workspace === 'string' ? machine.workspaces.find((workspace) => workspace.id === body.workspace) : null;
    const from = beside ?? (space ? { workspace: space.id, cwd: space.folder } : null);
    const launcher = typeof body.launcher === 'string' ? body.launcher : '';
    if (!from) {
      send(res, 404, { error: 'That workspace is no longer there.' });
      return;
    }
    if (!LAUNCHER.test(launcher)) {
      send(res, 400, { error: 'A launcher is one word: the alias or command that starts the agent.' });
      return;
    }
    let made = null;
    try {
      made = JSON.parse(await run(['tab', 'create', '--workspace', from.workspace, ...(from.cwd ? ['--cwd', from.cwd] : []), '--no-focus'], label(machine), 20000)).result;
      await run(['pane', 'run', made.root_pane.pane_id, launcher], label(machine), 20000);
    } catch (error) {
      if (made) await run(['tab', 'close', made.tab.tab_id], label(machine)).catch(() => {});
      send(res, 502, { error: `The new tab could not be set up: ${reason(error)}` });
      return;
    }
    const pane = made.root_pane.pane_id;
    const came = await agentUp(machine, pane);
    if (!came.up) {
      // The tab is one this page just made, so it is closed again rather than left as a stray shell.
      await run(['tab', 'close', made.tab.tab_id], label(machine)).catch(() => {});
      send(res, 502, { error: `No agent came up after \u201c${launcher}\u201d was typed on ${machine.name}, so the tab was closed again.${came.said ? ` Its shell said: ${came.said}` : ''}` });
      return;
    }
    console.log(`started a session with ${launcher} at ${machine.id}/${pane}`);
    if (machine.busy) machine.nextPoll = 0;
    else await poll(machine);
    send(res, 200, { ok: true, key: `${machine.id}/${pane}`, waiting: came.status === 'blocked' });
    return;
  }
  const { machine, agent } = find(body.machine, body.pane);
  if (!agent) {
    send(res, 404, { error: 'That agent is no longer there.' });
    return;
  }
  if (url.pathname === '/api/close') {
    // Closing a session ends its agent and its terminal. The page asks before it sends this.
    if (body.sure !== true) {
      send(res, 400, { error: 'Closing a session has to be confirmed.' });
      return;
    }
    if (machine.panes <= 1) {
      send(res, 409, { error: `This is the last terminal on ${machine.name}. Close it from Herdr itself.` });
      return;
    }
    if (agent.focused && !body.confirmFocused) {
      send(res, 409, { code: 'pane_focused', error: `That pane has the focus on ${machine.name}. Someone may be typing in it.` });
      return;
    }
    try {
      await run(['pane', 'close', agent.pane], label(machine), 20000);
      console.log(`closed the session at ${machine.id}/${agent.pane}`);
      if (machine.busy) machine.nextPoll = 0;
      else await poll(machine);
      send(res, 200, { ok: true });
    } catch (error) {
      send(res, 502, { error: reason(error) });
    }
    return;
  }
  if (url.pathname === '/api/prompt') {
    const text = typeof body.text === 'string' ? body.text.replace(/\r/g, '') : '';
    if (!text.trim() || text.length > 4000 || /[\u0000-\u0008\u000b-\u001f\u007f]/.test(text)) {
      send(res, 400, { error: 'The reply is empty, too long, or holds control characters.' });
      return;
    }
    if (agent.status === 'blocked') {
      send(res, 409, { code: 'agent_blocked', error: 'This agent is waiting at a dialog. Answer it with a key instead.' });
      return;
    }
    if (agent.focused && !body.confirmFocused) {
      send(res, 409, { code: 'pane_focused', error: `That pane has the focus on ${machine.name}. Someone may be typing in it.` });
      return;
    }
    try {
      // A leading space keeps a reply that starts with a dash from being read as an option.
      const out = await run(['agent', 'prompt', agent.pane, text.startsWith('-') ? ` ${text}` : text], label(machine), 20000);
      console.log(`sent a reply to ${machine.id}/${agent.pane} (${text.length} characters)`);
      machine.nextPoll = 0;
      send(res, 200, { ok: true, result: out.trim().slice(0, 400) });
    } catch (error) {
      console.log(`FAILED: a reply to ${machine.id}/${agent.pane} did not go through: ${reason(error)}`);
      send(res, 502, { error: reason(error) });
    }
    return;
  }
  if (url.pathname === '/api/keys') {
    const keys = Array.isArray(body.keys) ? body.keys : [];
    if (keys.length !== 1 || !keys.every((key) => typeof key === 'string' && KEY.test(key))) {
      send(res, 400, { error: 'Those keys are not ones this page may send.' });
      return;
    }
    // Stop and Cancel both come as Esc, but are decisions about different states.
    const stopping = body.stop === true && keys[0] === 'esc';
    const matches = (now) => now && (stopping
      ? now.status === 'working' && now.seq === body.seq
      : dialogs.matches(now, body));
    const changed = () => {
      machine.nextPoll = 0;
      send(res, 409, { code: 'question_changed', error: 'The session changed. Check it again before sending.' });
    };
    if (sendingKeys.has(agent.key) || !matches(agent)) return changed();
    sendingKeys.add(agent.key);
    try {
      // A snapshot can be several seconds old. Verify the state and the actual
      // screen again, including when a pointer has moved without changing seq.
      const [state] = await Promise.all([
        run(['api', 'snapshot'], label(machine), POLL_TIMEOUT),
        stopping ? null : readDialog(machine, agent),
      ]);
      const fresh = JSON.parse(state).result.snapshot.agents.find((item) => item.pane_id === agent.pane);
      if (!fresh || fresh.agent_status !== agent.status || (fresh.state_change_seq ?? 0) !== agent.seq || !matches(find(machine.id, agent.pane).agent)) return changed();
      const press = (list) => run(['agent', 'send-keys', agent.pane, ...list], label(machine), 20000);
      if (stopping) {
        const stops = stopKeys(agent.kind, agent.kind === 'grok' ? await screenOf(machine, agent) : '');
        if (!stops) return changed();
        await press(stops);
      } else {
        const seen = dialogs.reading(agent);
        dialogs.delete(agent.key);                     // never accept this receipt twice
        // The screen may still change after that check: answer.mjs takes the answer so that a key
        // which loses that race can never approve what the owner was not shown.
        if (!owedKeys.has(agent.key)) owedKeys.set(agent.key, {});
        const done = await answer({ owed: owedKeys.get(agent.key), tool: agent.kind, seen, key: keys[0], press, look: async () => readScreen(await screenOf(machine, agent), agent.kind) });
        if (done.changed) return changed();
        if (!done.sent) {
          machine.nextPoll = 0;
          send(res, 409, { code: done.none ? 'no_such_answer' : 'answer_not_reached', error: done.none ? 'That key answers nothing on its screen now. Check it again.' : 'Its pointer was not seen to reach that answer, so nothing was answered. Try once more, or answer it in its terminal.' });
          return;
        }
      }
      console.log(`sent [${keys.join(' ')}] to ${machine.id}/${agent.pane}`);
      // Look again before the page hears back. If the key answered the dialog, the agent
      // is no longer waiting and its answers must go. If it only moved the pointer, the
      // agent's state is unchanged, so the dialog is read again to show what Enter accepts.
      if (agent.status === 'blocked') {
        await new Promise((resolve) => setTimeout(resolve, 350));
        if (!machine.busy) await poll(machine);
        const now = find(machine.id, agent.pane).agent;
        if (now?.status === 'blocked' && dialogs.needsRead(now)) await readDialog(machine, now);
      }
      machine.nextPoll = 0;
      send(res, 200, { ok: true, result: '' });
    } catch (error) {
      machine.nextPoll = 0;
      send(res, 502, { error: reason(error) });
    } finally {
      sendingKeys.delete(agent.key);
    }
    return;
  }
  send(res, 404, { error: 'No such action.' });
}

// ---- who is given the page ----
// The page carries the token that lets its holder type into the owner's agents, and every account
// on this machine reaches 127.0.0.1, so the page goes only to a client whose end of the connection
// belongs to the account that runs the bridge. Linux says who owns each connection in
// /proc/net/tcp; on macOS lsof, run by an ordinary account, lists that account's connections only.
// Where it cannot tell, the page is refused to everyone, unless the owner starts the bridge with
// HERDR_WORLD_ANY_ACCOUNT=1, which skips the check and gives it to any account on this machine.
export const ALONE_WARNING = 'WARNING: this system gives the bridge no way to tell its accounts apart, so the page is refused to everyone. HERDR_WORLD_ANY_ACCOUNT=1 gives it to any account on this machine.';
export const ANY_WARNING = 'WARNING: HERDR_WORLD_ANY_ACCOUNT=1: any account on this machine can open the page and drive your agents';
export const REFUSED = 'This page is only given to the account that runs the bridge.\n';
export const LATE = 'late';
export const BUSY = '<!doctype html>\n<meta charset="utf-8">\n<meta http-equiv="refresh" content="2">\n<title>herdr-world</title>\n<p>This machine is busy, so the bridge could not yet check which account is asking. It tries again by itself in a moment.</p>\n';
export const UNTOLD = 'This system gives the bridge no way to tell its accounts apart, so the page is not given out. Start the bridge with HERDR_WORLD_ANY_ACCOUNT=1 to give it to any account on this machine.\n';
const LSOF = ['/usr/sbin/lsof', '/usr/bin/lsof'].find((file) => existsSync(file)) ?? null;

function v4Bytes(address) {
  const parts = address.split('.');
  return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) < 256) ? parts.map(Number) : null;
}

function v6Bytes(address) {
  if (v4Bytes(address)) return [...Array(10).fill(0), 0xff, 0xff, ...v4Bytes(address)];
  const dotted = address.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  const tail = dotted ? v4Bytes(dotted[2]) : [];
  if (!tail) return null;
  const halves = (dotted ? dotted[1].replace(/([^:]):$/, '$1') : address).split('::');
  if (halves.length > 2) return null;
  const words = (text) => (text ? text.split(':') : []);
  const [left, right] = [words(halves[0]), words(halves[1])];
  const fill = 8 - tail.length / 2 - left.length - right.length;
  if (fill < 0 || (halves.length === 1 && fill !== 0)) return null;
  const all = [...left, ...Array(fill).fill('0'), ...right];
  if (!all.every((word) => /^[0-9a-f]{1,4}$/i.test(word))) return null;
  return [...all.flatMap((word) => [parseInt(word, 16) >> 8, parseInt(word, 16) & 0xff]), ...tail];
}

// An address and port as /proc/net/tcp writes them: an IPv4 address as one little-endian word
// (127.0.0.1 is 0100007F), in /proc/net/tcp6 (`width` 32) as four such words, an IPv4 address
// mapped into IPv6; the port as four hex digits. Null for an address that cannot be written so.
export function procAddress(address, port, width) {
  const bytes = width === 8 ? v4Bytes(address.replace(/^::ffff:/i, '')) : v6Bytes(address);
  if (!bytes) return null;
  const hex = (n) => n.toString(16).padStart(2, '0').toUpperCase();
  const words = [];
  for (let i = 0; i < bytes.length; i += 4) words.push(bytes.slice(i, i + 4).reverse().map(hex).join(''));
  return `${words.join('')}:${port.toString(16).padStart(4, '0').toUpperCase()}`;
}

// The uid that owns the connection from `client` to `bridge` ({ address, port } each) in the
// text of /proc/net/tcp or /proc/net/tcp6, or null when no row holds that connection.
export function procOwner(text, client, bridge) {
  for (const line of text.split('\n')) {
    const cols = line.trim().split(/\s+/);
    if (cols.length < 8 || !/^\d+:$/.test(cols[0])) continue;
    const width = cols[1].indexOf(':');
    if (cols[1] === procAddress(client.address, client.port, width) && cols[2] === procAddress(bridge.address, bridge.port, width)) return Number(cols[7]);
  }
  return null;
}

// Whether lsof's field output (-Fpun) lists the connection from `client` to `bridge` (each
// 'address:port') under the account `uid`. The whole pair must match, in that direction: the
// bridge's own end of the same connection is listed the other way round, under the bridge.
export function lsofOwns(text, client, bridge, uid) {
  let owner = null;
  for (const line of text.split('\n')) {
    if (line.startsWith('p')) owner = null;
    else if (line.startsWith('u')) owner = line.slice(1);
    else if (line === `n${client}->${bridge}` && owner === String(uid)) return true;
  }
  return false;
}

// Whether the client on `socket` runs as this account: true or false, or null when this system
// gives no way to ask (another platform, no /proc, no lsof). A check that ran and found no such
// connection is false; so is an lsof that failed. An lsof that did not finish within `limit` is
// LATE: the server asks once more, then tells the browser to try again shortly. The page is only
// given after a check that finished and said yes. `lsof` and `limit` are for tests.
export async function sameAccount(socket, platform = process.platform, { lsof = LSOF, limit = 3000 } = {}) {
  const plain = (address) => address?.replace(/^::ffff:(?=\d+\.)/i, '');
  const client = { address: plain(socket.remoteAddress), port: socket.remotePort };
  const bridge = { address: plain(socket.localAddress), port: socket.localPort };
  if (typeof process.getuid !== 'function') return null;
  if (!client.address || !bridge.address) return false;
  const uid = process.getuid();
  if (platform === 'linux') {
    const texts = await Promise.all(['/proc/net/tcp', '/proc/net/tcp6'].map((file) => readFile(file, 'utf8').catch(() => null)));
    if (texts.every((text) => text === null)) return null;
    for (const text of texts) {
      const owner = text === null ? null : procOwner(text, client, bridge);
      if (owner !== null) return owner === uid;
    }
    return false;
  }
  if (platform === 'darwin') {
    if (!lsof) return null;
    const hostPort = ({ address, port }) => (address.includes(':') ? `[${address}]:${port}` : `${address}:${port}`);
    return new Promise((resolve) => {
      execFile(lsof, ['-nP', '-a', `-iTCP@${hostPort(bridge)}`, '-sTCP:ESTABLISHED', '-Fpun'], { timeout: limit }, (error, stdout) => {
        if (error?.code === 'ENOENT') resolve(null);
        else if (error?.killed && error.code !== 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') resolve(LATE);
        else resolve(lsofOwns(stdout || '', hostPort(client), hostPort(bridge), uid));
      });
    });
  }
  return null;
}

// Whether this system lets the bridge tell its accounts apart, asked once at start-up.
export function canTell(platform = process.platform) {
  if (typeof process.getuid !== 'function') return false;
  if (platform === 'linux') return existsSync('/proc/net/tcp') || existsSync('/proc/net/tcp6');
  if (platform === 'darwin') return LSOF !== null;
  return false;
}

// Whether the owner has opted to give the page to any account on this machine.
export function anyAccount(env) {
  return env?.HERDR_WORLD_ANY_ACCOUNT === '1';
}

// What start-up says about who gets the page: a warning line or null, and the words that close
// the line naming the bridge's address.
export function accountNotes(any, tells) {
  if (any) return { warning: ANY_WARNING, reach: 'this machine only, any account' };
  if (tells) return { warning: null, reach: 'this machine only, and only the account that runs it' };
  return { warning: ALONE_WARNING, reach: 'this machine only' };
}

// The check the server makes, and the owner's opt-out, in an object so a test can stand in for
// another account or for a system that cannot tell.
export const gate = { sameAccount, any: anyAccount(process.env) };
// gzip copies of the large static files, made in the background after a raw answer and kept
// in memory only: the first answer for a file after the bridge starts is raw, later ones gzip.
export const packed = createPacked();

export const server = http.createServer(async (req, res) => {
  for (const [name, value] of Object.entries(NO_FRAMES)) res.setHeader(name, value);
  try {
    if (!HOSTS.has(req.headers.host)) {
      res.writeHead(403).end('forbidden');
      return;
    }
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname === '/events') {
      if (url.searchParams.get('t') !== TOKEN) {
        res.writeHead(403).end('forbidden');
        return;
      }
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      // The first page to open wakes every machine's polling at once.
      if (!clients.size) for (const machine of fleet) if (machine.online || !machine.polled) machine.nextPoll = 0;
      connect(res);
      req.on('close', () => disconnect(res));
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      await api(req, res, url);
      return;
    }
    if (req.method !== 'GET') {
      res.writeHead(405).end();
      return;
    }
    if (url.pathname === '/') {
      let same = gate.any || (await gate.sameAccount(req.socket));
      if (same === LATE) same = await gate.sameAccount(req.socket);
      if (same === LATE) {
        res.writeHead(503, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'retry-after': '2' }).end(BUSY);
        return;
      }
      if (same !== true) {
        res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }).end(same === null ? UNTOLD : REFUSED);
        return;
      }
      const page = fillPage(await readFile(path.join(root, 'world', 'index.html'), 'utf8'), TOKEN, readGraphics(graphicsFile));
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      res.end(page);
      return;
    }
    const rel = decodeURIComponent(url.pathname).split('/').filter(Boolean);
    const file = path.join(root, ...rel);
    if (!STATIC.includes(rel[0]) || !file.startsWith(path.join(root, rel[0]) + path.sep)) {
      res.writeHead(404).end('not found');
      return;
    }
    // Modules and models can be large and can change between visits. Validate
    // against disk even on a warm load. The page, events and API never enter here.
    const { size, mtimeNs, ctimeNs } = await stat(file, { bigint: true });
    const etag = `W/"${size}-${mtimeNs}-${ctimeNs}"`;
    res.setHeader('cache-control', 'private, no-cache');
    res.setHeader('etag', etag);
    res.setHeader('vary', 'accept-encoding');
    if (req.headers['if-none-match']?.split(',').some((tag) => tag.trim() === etag)) {
      res.writeHead(304).end();
      return;
    }
    // A response never waits for compression: the gzip copy is sent only once it is ready.
    const type = TYPES[path.extname(file)] || 'application/octet-stream';
    const wants = packed.wants(req, file, Number(size));
    const gz = wants ? packed.take(file, etag) : null;
    if (gz) {
      res.writeHead(200, { 'content-type': type, 'content-encoding': 'gzip', 'content-length': gz.length });
      res.end(gz);
      return;
    }
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': type, 'content-length': data.length });
    res.end(data);
    if (wants) packed.pack(file, etag, data);
  } catch (error) {
    if (!res.headersSent) res.writeHead(error.code === 'ENOENT' ? 404 : 500);
    res.end(error.code === 'ENOENT' ? 'not found' : 'error');
  }
});

// Naming: one model call at a time, a pass every few seconds. `"names": false` in the fleet
// file, or HERDR_WORLD_NAMES=off, turns it off.
const NAME_GAP = 5000;                              // ms between naming passes
const NAME_BACKOFF = 5 * 60 * 1000;                 // ms to wait after the model could not be asked
const given = new Map(Object.entries((() => {
  try {
    return JSON.parse(readFileSync(nameFile, 'utf8'));
  } catch {
    return {};
  }
})()));
// Naming is on unless the fleet file says `"names": false` or HERDR_WORLD_NAMES=off; `"names": true`
// is the same as no word at all.
export function namingOn(config, env) {
  return config?.names !== false && env?.HERDR_WORLD_NAMES !== 'off';
}
const claudeBin = namingOn(config, process.env) ? findClaude() : null;
const askModel = claudeBin ? asker(claudeBin) : null;

// ---- advice on the desk ----
// Its own count of calls, apart from naming's; the model is asked nothing until the owner picks it.
const adviser = findClaude();
const advice = createAdvice({
  dir: keepDir, waits, publish,
  ask: adviser ? asker(adviser, { system: ADVISER, what: 'advice' }) : null,
  writes: config.rules === true,
  waiting: () => fleet.flatMap((machine) => (machine.online ? machine.workspaces : []).flatMap((workspace) => workspace.agents)
    .filter((agent) => agent.status === 'blocked').map((agent) => ({ machine: machine.id, agent, dialog: dialogs.get(agent) }))),
  shell: shellOn,
  folders: config.demo !== true,                    // a made-up fleet's folders are made up too: none is read
});

// Run a script in /bin/sh on a machine of the fleet, with `input` on its standard input.
function shellOn(id, script, input, timeout = 20000) {
  const machine = fleet.find((entry) => entry.id === id);
  if (machine?.source.kind === 'remote' && machine.source.target) return sshWrite(machine.source.target, `/bin/sh -c '${script.replace(/'/g, "'\\''")}'`, input, timeout);
  if (machine?.source.kind !== 'local') return Promise.reject(new Error('That machine cannot be reached from here.'));
  return new Promise((resolve, reject) => {
    const child = execFile('/bin/sh', ['-c', script], { timeout, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) reject(new Error((stderr.trim().split('\n').pop() || (error.killed ? 'no answer in time' : 'no answer')).slice(0, 300)));
      else resolve(stdout);
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}
let naming = false;
let nextNaming = 0;
// For a trial: name only these spaces (comma-separated `<machine>/<workspace>`), and their sessions.
const nameOnly = process.env.HERDR_WORLD_NAMES_ONLY ? new Set(process.env.HERDR_WORLD_NAMES_ONLY.split(',').map((item) => item.trim())) : null;

function saveNames() {
  try {
    mkdirSync(path.dirname(nameFile), { recursive: true, mode: PRIVATE_DIR });
    keepFile(nameFile, `${JSON.stringify(Object.fromEntries(given), null, 2)}\n`);
  } catch (error) {
    console.error(`could not save ${nameFile}: ${error.message}`);
  }
}

// Whether this bridge names a machine's sessions and spaces. A machine that runs a bridge is
// named by that bridge alone, even when this one cannot reach it, so its sessions are only ever
// read by the Claude account on that machine. One without a bridge is named by the first
// bridge in the fleet file that answers, as berthing has it.
function namesHere(machine) {
  if (machine.bridge === true) return machine.source.kind === 'local';
  if (machine.source.kind !== 'remote') return false;
  const first = fleet.find((item) => item.bridge === true && (item.source.kind === 'local' || (ownBridge(item) && isFresh(told.get(item.id)))));
  return first?.source.kind === 'local';
}

// What a session goes by on the page: its pane's label, else its tab's name (unless the tab
// is shared), else the agent's own title.
function shownName(agent) {
  return agent.label || (agent.tab && !agent.tab.shared && !defaultTab(agent.tab.label) && agent.tab.label) || agent.title || '';
}

// The sessions a name must differ from: a tab's, those of the other tabs; a pane's, its
// tab-mates first and then those of the other tabs. `mates` is the tab-mates alone.
function neighbours(workspace, agent, byPane) {
  const mates = byPane ? workspace.agents.filter((item) => item.pane !== agent.pane && item.tab?.id === agent.tab?.id) : [];
  const rest = workspace.agents.filter((item) => item.tab?.id !== agent.tab?.id);
  return { mates: mates.map(shownName).filter(Boolean), others: [...mates, ...rest].map(shownName).filter(Boolean) };
}

// The next thing to name: a session that is due, else a space. Null when nothing is.
function nextToName(now) {
  for (const machine of fleet) {
    if (!machine.online || !machine.polled || !namesHere(machine)) continue;
    for (const workspace of machine.workspaces) {
      if (nameOnly && !nameOnly.has(`${machine.id}/${workspace.id}`)) continue;
      const seen = new Set();
      for (const agent of workspace.agents) {
        if (!agent.tab?.id) continue;
        if (!seen.has(agent.tab.id)) {
          seen.add(agent.tab.id);
          const key = `${machine.id}/tab/${agent.tab.id}`;
          const entry = given.get(key);
          if (mayName(agent.tab.label, entry?.name, defaultTab(agent.tab.label)) && due(entry, agent, now)) return { kind: 'session', machine, workspace, agent, key };
        }
        // Sessions that share a tab cannot be told apart by it: each is named by its pane.
        if (agent.tab.shared) {
          const key = `${machine.id}/pane/${agent.pane}`;
          const entry = given.get(key);
          if (mayName(agent.label, entry?.name, !agent.label) && due(entry, agent, now)) return { kind: 'pane', machine, workspace, agent, key };
        }
      }
    }
  }
  for (const machine of fleet) {
    // A session just named here shows under its new name only once the machine is read again.
    if (!machine.online || !machine.polled || !namesHere(machine) || (machine.namedAt ?? 0) >= (machine.lastSeen ?? 0)) continue;
    for (const workspace of machine.workspaces) {
      if (nameOnly && !nameOnly.has(`${machine.id}/${workspace.id}`)) continue;
      const key = `${machine.id}/space/${workspace.id}`;
      const entry = given.get(key);
      if (!mayName(workspace.label, entry?.name, defaultSpace(workspace.label, workspace.folder))) continue;
      const names = workspace.agents.map(shownName).filter(Boolean);
      if (!names.length) continue;
      const sig = [...names].sort().join('|');
      if (!entry || (entry.sig !== sig && (!entry.name || now - entry.at >= RECHECK))) return { kind: 'space', machine, workspace, key, names, sig };
    }
  }
  return null;
}

// The ledger keys of what a machine still has: its spaces, and every tab and pane Herdr
// reports, whether or not an agent is seen in it just now (a session restarting, or one
// Herdr briefly cannot place, keeps the name the bridge gave it).
export function liveNameKeys(machineId, workspaces, tabIds, paneIds) {
  return new Set([
    ...workspaces.map((workspace) => `${machineId}/space/${workspace.id}`),
    ...tabIds.map((id) => `${machineId}/tab/${id}`),
    ...paneIds.map((id) => `${machineId}/pane/${id}`),
  ]);
}

// Forget names for tabs, panes and spaces a machine no longer has.
function pruneNames(machine) {
  const here = liveNameKeys(machine.id, machine.workspaces, machine.tabIds ?? [], machine.paneIds ?? []);
  let changed = false;
  for (const key of given.keys()) {
    if (key.startsWith(`${machine.id}/`) && !here.has(key)) {
      given.delete(key);
      changed = true;
    }
  }
  if (changed) saveNames();
}

// The label a session's tab or pane, or a space, carries now, as the last poll saw it.
function labelNow(job) {
  const workspace = job.machine.workspaces.find((item) => item.id === job.workspace.id);
  if (!workspace) return null;
  if (job.kind === 'space') return { label: workspace.label, isDefault: defaultSpace(workspace.label, workspace.folder), workspace };
  if (job.kind === 'pane') {
    const agent = workspace.agents.find((item) => item.pane === job.agent.pane);
    return agent ? { label: agent.label ?? '', isDefault: !agent.label, workspace, agent } : null;
  }
  const agent = workspace.agents.find((item) => item.tab?.id === job.agent.tab.id);
  return agent ? { label: agent.tab.label, isDefault: defaultTab(agent.tab.label), workspace, agent } : null;
}

async function nameNext() {
  const now = Date.now();
  nextNaming = now + NAME_GAP;
  if (!askModel || askModel.spare() <= 0) return;
  for (const machine of fleet) if (machine.online && machine.polled && namesHere(machine)) pruneNames(machine);
  const job = nextToName(now);
  if (!job) return;
  naming = true;
  const entry = given.get(job.key);
  const where = job.kind === 'space' ? `the space ${job.machine.id}/${job.workspace.id}` : `the session at ${job.machine.id}/${job.agent.pane}`;
  // Whatever happens, this is a look: it is not looked at again until it moves on.
  const looked = (name) => given.set(job.key, { name, seq: job.agent?.seq ?? null, at: Date.now(), sig: job.sig ?? null });
  try {
    let prompt;
    if (job.kind !== 'space') {
      const screen = await run(['agent', 'read', job.agent.pane, '--source', 'recent', '--lines', '200'], label(job.machine));
      const { mates, others } = neighbours(job.workspace, job.agent, job.kind === 'pane');
      const tab = job.agent.tab.named ? job.agent.tab.label : '';
      prompt = sessionPrompt({ folder: job.agent.folder, title: job.agent.title, others, current: entry?.name ?? '', screen: screenText(screen), mates, tab });
    } else {
      const others = job.machine.workspaces.filter((workspace) => workspace.id !== job.workspace.id).map((workspace) => workspace.label);
      prompt = spacePrompt({ folder: home(job.workspace.folder), sessions: job.names, others, current: entry?.name ?? '' });
    }
    const said = await askModel(prompt);
    let reply = tidyName(said);
    // An answer that is no name (four words, say) is asked for once more, with the reason.
    if (!reply && said.trim()) reply = tidyName(await askModel(`${prompt}\n\nYour answer "${said.trim().split('\n').pop().slice(0, 60)}" is not two or three words of letters and digits. Answer again.`));
    const now2 = labelNow(job);
    const others = job.kind === 'space' ? job.machine.workspaces.filter((workspace) => workspace.id !== job.workspace.id).map((workspace) => workspace.label) : now2 ? neighbours(now2.workspace, now2.agent, job.kind === 'pane').others : [];
    const clash = others.some((other) => other.toLowerCase() === reply.toLowerCase());
    if (!now2 || !mayName(now2.label, entry?.name, now2.isDefault)) {
      // Renamed by the owner, or gone, while the model thought: leave it.
    } else if (!reply || reply === 'NONE' || reply === 'KEEP' || clash || reply === now2.label) {
      looked(entry?.name ?? null);
    } else {
      await run(job.kind === 'space' ? ['workspace', 'rename', job.workspace.id, asName(reply)] : job.kind === 'pane' ? ['pane', 'rename', job.agent.pane, asName(reply)] : ['tab', 'rename', job.agent.tab.id, asName(reply)], label(job.machine), 20000);
      looked(reply);
      console.log(`named ${where} (${reply.split(' ').length} words)`);
      job.machine.namedAt = Date.now();
      job.machine.nextPoll = 0;
    }
  } catch (error) {
    // A failure is no look: the session or space is tried again once the pause is over.
    nextNaming = Date.now() + NAME_BACKOFF;
    console.error(`WARNING: could not name ${where}: ${reason(error)}`);
  }
  saveNames();
  naming = false;
}

async function tick() {
  const now = Date.now();
  for (const machine of fleet) {
    if (machine.source.kind !== 'none' && !machine.busy && now >= machine.nextPoll - leadOf(label(machine))) knockFirst(machine);
    else if (machine.busy && lines.get(label(machine) ?? '')?.up && now - machine.asked >= (machine.source.kind === 'local' ? pace().local : pace().remote) + leadOf(label(machine))) poll(machine, true);
    if (ownBridge(machine) && !machine.telling && now >= (machine.nextTold ?? 0)) readTold(machine);
    // Status lines are only read while somebody has the world open.
    if (clients.size && machine.online && !machine.metering && now >= (machine.nextMeter ?? 0)) readMeter(machine);
  }
  if (askModel && !naming && now >= nextNaming) nameNext();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  lockDown(keepDir, path.join(os.homedir(), ...PASTES));
  const notes = accountNotes(gate.any, canTell());
  if (notes.warning) console.error(notes.warning);
  prunePastes();
  setInterval(() => prunePastes(), 86400000);
  await checkSources();
  setInterval(checkSources, SOURCES_EVERY);
  setInterval(tick, 500);
  setInterval(() => {
    for (const client of clients) client.write(': still here\n\n');
  }, 20000);
  tick();
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`herdr-world is at http://127.0.0.1:${PORT} (${notes.reach})`);
    for (const machine of fleet) console.log(`  ${machine.name}: ${machine.source.kind === 'remote' ? `saved machine ${machine.source.label}` : machine.source.kind === 'local' ? 'this machine' : 'no source'}`);
    if (onExample) console.log(`  using fleet.example.json: this machine stands at the hub as ${fleet.find((machine) => machine.slot === 'hub')?.name}. Copy it to fleet.json to name your own machines.`);
    if (askModel) console.log(`  names sessions and spaces with ${claudeBin}: each idle session's recent screen text goes to Claude Haiku ("names": false in the fleet file turns this off)`);
    else if (!namingOn(config, process.env)) console.log('  sessions and spaces are not named ("names": true in the fleet file turns it on)');
    else console.error('WARNING: Claude Code was not found (set HERDR_WORLD_CLAUDE), so sessions and spaces are not named');
  });
}
