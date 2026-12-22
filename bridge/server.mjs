// herdr-world bridge.
//
//   node bridge/server.mjs          then open http://127.0.0.1:4180
//   node bridge/server.mjs --demo   a made-up fleet with no Herdr, at http://127.0.0.1:4181
//   node bridge/service.mjs install start it at every login instead
//
// It asks Herdr on this machine and on every saved machine what their agents are doing,
// keeps one picture of the fleet, serves the world page on localhost only, and types the
// owner's replies into the pane they name. When the owner says so on the page it also
// starts a new session in a workspace, and closes one. It gives every workspace a ship from
// the fleet's one pool (never one that a space on another machine holds), a berth in its
// machine's bay, and the seed its solar system is worked out from, and keeps them in
// ~/.config/herdr-world/berths.json. It keeps a log of every wait, question and answer in
// waits/ beside it, reads what a waiting agent has changed in its folder, and, only when the
// owner says so, asks a model for a suggested answer and writes a standing rule into an agent
// tool's own settings. It has no dependencies.
//
// It also serves the audition page at /audition (world/audition.html), where the owner hears the
// takes the sound foundry made for the twelve original ships and keeps or bins them; keeping one
// copies it into the ship's sound folder and names it in world/sound.js (bridge/audition.mjs).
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
// It speaks to Herdr through bridge/herdr.mjs alone: the terminal Herdr (`herdr`, 0.9.x) or
// herdr-core (`hc`), whichever this machine has, and to neither when it cannot tell what
// their answers mean. With --demo it speaks to bridge/demo.mjs, a made-up fleet inside this
// process, and starts no herdr, ssh or claude at all.
//
// Environment: PORT (default 4180, the demo 4181), HERDR_BIN (default "herdr", then "hc"),
// HERDR_WORLD_DEMO=1 (the same as --demo), HERDR_WORLD_DEMO_LOG (a file the demo also writes
// each key and reply it was sent to, a line of JSON each), HERDR_WORLD_FLEET (another
// fleet file to read in place of fleet.json, for looking at ships that are not docked),
// HERDR_WORLD_KEEP (another folder to keep the pairings in, so a trial leaves the real ones alone),
// HERDR_WORLD_LINE=off (ask every machine by polling alone, as the bridge did before it had a
// live line; `"line": false` in the fleet file does the same).
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { meterOf, plainOf } from '../world/screen.js';
import { createDialogs, createStream, indexSnapshot, readDialog as readScreen } from './live.mjs';
import { RAW_KEYS, deliver, deliverKey } from './dialog/answer.mjs';
import { createLine, createLocalWay } from './line.mjs';
import { createFarWay, hereSocket } from './far.mjs';
import { starts } from './starts.mjs';
import { createPacked } from './packed.mjs';
import { act as audition, state as auditionState } from './audition.mjs';
export { readDialog as parseDialog } from './live.mjs';
import { CATALOG } from '../world/ships/catalog.js';
import { LEVELS, DEFAULT } from '../world/graphics.js';
import { createHerdr, execOnce, foundLines, notInstalled, reason } from './herdr.mjs';
import { createDemo, demoFleet, demoOptions } from './demo.mjs';
export { notInstalled } from './herdr.mjs';
import { tidyName, defaultTab, defaultSpace, mayName, due, screenText, sessionPrompt, spacePrompt, findClaude, asker, RECHECK } from './names.mjs';
import { createLedger, waitId, shortKey, lockLog, daysBack, parseLines, theirsCommand, WAITS } from './waits.mjs';
import { questionKey, readable } from '../world/queue.js';
import { readFactsHere, factsCommand, parseFacts, quoted, FACTS_SCRIPT } from './facts.mjs';
import { propose, replay, askedSince, settingsFile, readSettings, mergeAllow, WHERE_SCRIPT, READ_SCRIPT, WRITE_SCRIPT, DAYS as RULE_DAYS, LEAST as RULE_LEAST } from './rules.mjs';
import { adviceOn, advicePrompt, tidyAdvice, guarded, SYSTEM as ADVICE_SYSTEM, HOURLY as ADVICE_HOURLY } from './advise.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// A guest goes first. Reading the names needs neither 3D code nor a scan of the ship sources.
export const KNOWN = new Set(CATALOG.filter((ship) => ship.after).map((ship) => ship.id));
// Each ship's size, from world/ships/sizes.json (world/ships/sizes.mjs keeps it), so a ship
// is never berthed where it and the one in front of it or behind it cannot both be.
export const SIZES = shipSizes(path.join(root, 'world', 'ships', 'sizes.json'));
const ROOF = 32 - 0.5;                              // metres a towed ship's top may reach: HEIGHT in world/deck.js, less the tow's margin
const OVER = 0.4;                                   // metres a towed ship is held over the one it is lifted over (CLEAR in world/tow.js)
const ROWS = 26;                                    // metres from a front-row berth to the back-row one behind it (slotAt in world/fleet.js)
// Whether this file is the program being run, not a test reading its rules.
const MAIN = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
// The demo: a made-up fleet answered from inside this process (bridge/demo.mjs). It asks no
// Herdr, runs no ssh and no claude, reads no fleet.json and keeps its files in a folder of its
// own, so it can be started beside the owner's real bridge and touch nothing of it.
export const DEMO = process.env.HERDR_WORLD_DEMO === '1' || (MAIN && process.argv.includes('--demo'));
const PORT = Number(process.env.PORT || (DEMO ? 4181 : 4180));
// How often each machine is asked, in ms, when it has to be polled: one `herdr api snapshot`
// each time. With no page open the bridge only looks often enough to keep its count of how
// long each agent has waited. A machine on a live line (bridge/line.mjs) is not polled at
// all; its line hears of each change as it happens, and reads the picture over the same
// socket twice in each of these spans, so that what it shows should not be older than
// polling's (on a machine under heavy load it has been: PRODUCT.md, Not built yet).
const PACE = {
  watched: { local: 2000, remote: 4000, retry: 30000 },
  idle: { local: 20000, remote: 60000, retry: 180000 },
};
const SOURCES_EVERY = 60000;                        // ms between re-reads of the saved machine list
const SOURCES_CALM = 600000;                        // the same while every machine that has a source is on a live line
const METER_EVERY = 45000;                          // ms before an agent's status line is read again
const METER_GAP = 2500;                             // ms between two such reads on one machine
const DIALOG_EVERY = 8000;                          // ms before a waiting agent's question is read again, while a page is open
const FACTS_EVERY = 60000;                          // ms before a waiting agent's folder is read again, while a page is open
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
const KEY = /^(?:[0-9a-z]|enter|esc|tab|space|up|down|left|right|backspace)$/;
const PANE = /^[A-Za-z0-9]+:p[0-9A-Za-z]+$/;
const LAUNCHER = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/;   // one word: the alias or command that starts an agent
export const FOLDER = /^(~|~?(\/[A-Za-z0-9._ -]+)+\/?)$/;  // a folder from home or from the root, plain names only, nothing to quote
export const NAME = /^[^\u0000-\u001f\u007f]{1,60}$/;  // a name the owner gives a space or a session: one line, up to 60 characters
export const ENGINE = /^[A-Za-z][A-Za-z0-9 .+-]{0,23}$/;  // a launcher's engine: Claude, Codex, Gemini, or the owner's own word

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
      engine: ENGINE.test(engine) ? engine : /^claude/i.test(name) ? 'Claude' : /^codex/i.test(name) ? 'Codex' : /^gemini/i.test(name) ? 'Gemini' : 'Other',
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
const TOLD_LINE = 15000;                            // ms a far loop's last word on them stands in for a read over ssh
const CLAIM_LIFE = 600000;                          // ms a claim for a ship is kept waiting for its space
const ID = /^[A-Za-z0-9]{1,24}$/;                   // a Herdr workspace id, or a ship's

// Where the bridge keeps its own files. The demo keeps its own apart, under the system's
// temporary folder, so a look at the demo never changes what the owner's bridge has kept.
const keepDir = process.env.HERDR_WORLD_KEEP || (DEMO ? path.join(os.tmpdir(), `herdr-world-demo-${typeof process.getuid === 'function' ? process.getuid() : 'me'}`) : path.join(os.homedir(), '.config', 'herdr-world'));
// This machine's fleet.json: beside the code in a checkout (not in git), or in the keep folder
// for a copy that was installed as a package and has no folder of its own to edit; else the
// example fleet that ships with the code.
const fleetFile = DEMO ? path.join(root, 'fleet.example.json') : process.env.HERDR_WORLD_FLEET || [path.join(root, 'fleet.json'), path.join(keepDir, 'fleet.json'), path.join(root, 'fleet.example.json')].find((f) => existsSync(f));
const onExample = !DEMO && !process.env.HERDR_WORLD_FLEET && fleetFile === path.join(root, 'fleet.example.json');
const config = DEMO ? demoFleet(JSON.parse(await readFile(fleetFile, 'utf8')), os.hostname().split('.')[0]) : exampleHub(JSON.parse(await readFile(fleetFile, 'utf8')), os.hostname(), onExample);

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
const launcherFile = path.join(keepDir, 'launchers.json');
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
for (const [id, at] of Object.entries(readJsonOr(seenFile, {}))) {
  const machine = fleet.find((item) => item.id === id);
  if (machine && Number.isFinite(at)) machine.lastSeen = at;
}
const berths = loadBerths();                        // machine id -> { workspace id -> { ship, slot, label, system, gone, chosen } }
// The fleet's ships, one pool for every machine. A fleet file written before the pool held a
// list of ships under each machine; those lists together are the pool.
const POOL = [...new Set(Array.isArray(config.ships) ? config.ships : config.machines.flatMap((machine) => machine.ships ?? []))];
const claims = new Map();                           // ship -> machine id, while a new space is being set up with it
const told = new Map();                             // machine id -> { at, kept }: that machine's own bridge's pairings
const claimed = new Map();                          // 'machine/workspace' -> { ship, at }: ships this bridge asked another for
const claimDir = path.join(keepDir, 'claims');
const held = new Map();                             // agent key -> { status, seq, since, approx }
// Every wait, question and answer, kept on disk in the keep folder's waits/ (bridge/waits.mjs),
// so how long a pane has waited outlives a restart and the day's figures can be worked out.
// It writes under this machine's own id in the fleet file, so each bridge's lines are told from
// the others' when the logs are read as one; a machine the fleet file does not name, under its host name.
const hostName = os.hostname().split('.')[0].toLowerCase();
const ledger = createLedger({ dir: path.join(keepDir, WAITS), by: config.machines.find((machine) => machine.match?.includes(hostName))?.id ?? hostName });
const LOG_EVERY = { watched: 30000, idle: 300000 };  // ms between reads of another bridge's log of waits
const LOG_DAYS = 8;                                  // days of it read: today, and the week the figures and rules look back over
const dialogs = createDialogs();
const sendingKeys = new Set();                     // one decision in flight per pane, across all open pages
const meters = new Map();                           // agent key -> { at, seq, meter }: its status line, and when it was read
const origins = new Map();                          // agent key -> { workspace, cwd }: where a new session beside it goes
const { clients, publish, connect, disconnect } = createStream(picture);

function pace() {
  return clients.size ? PACE.watched : PACE.idle;
}

// The demo's stand-in fleet, and the one way to Herdr. In the demo every call ends in the
// stand-in; otherwise in the herdr or hc command, checked for a version and a shape this
// bridge knows (bridge/herdr.mjs).
const demo = DEMO ? createDemo({ log: process.env.HERDR_WORLD_DEMO_LOG || path.join(keepDir, 'demo-input.jsonl'), ...demoOptions(process.env) }) : null;
const herdr = createHerdr({
  bin: process.env.HERDR_BIN || null,
  standIn: demo,
  // Every herdr started is counted, for `node bridge/measure.mjs` (bridge/starts.mjs).
  exec: (bin, argv, options) => {
    starts.count('herdr');
    return execOnce(bin, argv, options);
  },
});

function label(machine) {
  return machine.source.kind === 'remote' ? machine.source.label : null;
}

function home(folder) {
  return (folder || '').replace(/^\/(?:Users|home)\/[^/]+/, '~');
}

export const NO_HERDR = 'Herdr was not found on this machine';
export const DEMO_SAYS = 'Demo: a made-up fleet. No machine, session or question here is real, and answers go to a stand-in.';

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
let unsureSaid = null;                              // what start-up or the last look said is wrong with this Herdr; null before start-up has spoken

// Match each deck machine to this host or to one of Herdr's saved machines.
async function resolveSources() {
  const host = os.hostname().split('.')[0].toLowerCase();
  let saved = [];
  try {
    const listed = savedList(await herdr.machines());
    saved = listed.saved;
    if (listed.warning) console.error(`WARNING: ${listed.warning}`);
    herdrMissing = false;
    unsureSaid = '';
  } catch (error) {
    // A Herdr this bridge cannot make sense of is said once at start-up, and once more here
    // when what is wrong with it changes; a line a minute would bury everything else.
    if (error.code === 'unsure') {
      if (unsureSaid !== error.message && unsureSaid !== null) console.error(`ERROR: ${error.message}`);
      unsureSaid = error.message;
    } else if (!notInstalled(error)) console.error(`WARNING: could not list saved machines: ${reason(error)}`);
    else if (!herdrMissing) console.error(foundLines(herdr.found).lines.join('\n'));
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
      soon(machine);
    }
    if (machine.source.kind === 'local' && herdrMissing && !machine.online) machine.error = NO_HERDR;
    setLine(machine);
  }
  lastResolved = Date.now();
}

// Where a deck machine is read from: this host when one of its match words is this host's short
// name, else the enabled saved Herdr machine whose label it matches, else nowhere.
export function sourceFor(machine, host, saved) {
  const hit = saved.find((entry) => entry.enabled && machine.match.includes(entry.label.toLowerCase()));
  if (machine.match.includes(host)) return { kind: 'local' };
  if (hit) return { kind: 'remote', label: hit.label, target: hit.target, ...(typeof hit.session === 'string' && { session: hit.session }) };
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
  if (DEMO) return Promise.reject(new Error('the demo reaches no machine'));
  return new Promise((resolve, reject) => {
    starts.count('ssh');
    execFile('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', target, command], { timeout, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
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
const pasteDir = DEMO ? path.join(keepDir, 'pastes') : path.join(os.homedir(), ...PASTES);

// ---- files only this account reads ----
// The bridge's own files say which agents run where, what the owner named them and what was
// pasted to them, so no other account on the machine may read them: their folders are 0700 and
// the files 0600. Other bridges read berths.json over ssh as the same account, which still works.
export const PRIVATE_DIR = 0o700;
export const PRIVATE_FILE = 0o600;
export const KEPT = ['berths.json', 'launchers.json', 'names.json', 'seen.json', 'planets.json', 'graphics.json', 'rules.json', 'demo-input.jsonl'];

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
  if (DEMO) return Promise.reject(new Error('the demo reaches no machine'));
  return new Promise((resolve, reject) => {
    starts.count('ssh');
    const child = spawn('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', target, command], { stdio: ['pipe', 'pipe', 'pipe'] });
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
  // The demo's machines are all this process, so an image pasted there stays in the demo's own folder.
  if (DEMO) return keepPaste(bytes, name, pasteDir);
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

// Read another machine's own pairings from its bridge's file.
async function readTold(machine) {
  machine.telling = true;
  try {
    const read = JSON.parse(await ssh(machine.source.target, 'cat ~/.config/herdr-world/berths.json', POLL_TIMEOUT));
    const was = told.get(machine.id);
    told.set(machine.id, { at: Date.now(), kept: read[machine.id] ?? {}, all: read });
    if (!was) console.log(`reading ${machine.id}'s pairings from its own bridge`);
    machine.toldError = null;
  } catch (error) {
    if (machine.toldError !== error.message) console.error(`WARNING: could not read ${machine.id}'s pairings, so its spaces are berthed here by this bridge's rule: ${error.message}`);
    machine.toldError = error.message;
  }
  machine.nextTold = Date.now() + (clients.size ? TOLD_EVERY.watched : TOLD_EVERY.idle);
  machine.telling = false;
  if (machine.online) berth(machine);
  publish();
}

// Read another machine's own log of waits from its bridge's files, as its pairings are read: the
// last LOG_DAYS days, whole. That bridge sees every pane this one sees, and what its own page
// answered only it knows; bridge/waits.mjs reads the two logs as one.
async function readTheirLog(machine) {
  machine.logging = true;
  try {
    ledger.setTheirs(machine.id, parseLines(await ssh(machine.source.target, theirsCommand(daysBack(Date.now(), LOG_DAYS)), POLL_TIMEOUT)));
    machine.logError = null;
  } catch (error) {
    if (machine.logError !== error.message) console.error(`WARNING: could not read ${machine.id}'s log of waits, so the figures count only what this bridge saw of it: ${error.message}`);
    machine.logError = error.message;
  }
  machine.nextLog = Date.now() + (clients.size ? LOG_EVERY.watched : LOG_EVERY.idle);
  machine.logging = false;
  publish();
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
    return held;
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
    .map((agent) => ({ agent, known: meters.get(agent.key) }))
    .filter(({ agent, known }) => !known || now - known.at > METER_EVERY || (known.seq !== agent.seq && now - known.at > METER_GAP * 2))
    .sort((a, b) => (a.known?.at ?? 0) - (b.known?.at ?? 0))[0];
  machine.nextMeter = now + METER_GAP;
  if (!due) return;
  machine.metering = true;
  try {
    keepMeter(due.agent, await screenOf(machine, due.agent.pane, 10));
  } catch {
    keepMeter(due.agent, '');
  }
  machine.metering = false;
  publish();
}

// What is on a pane's screen, its last `lines` lines, from `source` (visible, recent or
// recent-unwrapped), with the terminal's styling when `format` is 'ansi': asked over the
// machine's live line when it has one that can carry a read, and with the herdr command when
// it has none or the line does not answer. Both are the same read by the same Herdr, so a question read one way is
// letter for letter the question read the other way.
async function screenOf(machine, pane, lines, source = 'visible', format = null) {
  const entry = links.get(machine.id);
  if (entry?.line.live() && entry.way.reads) {
    try {
      return await entry.line.read(pane, lines, source, format);
    } catch {
      // The line did not answer this once: ask the old way.
    }
  }
  return herdr.read(pane, { source, lines, ansi: format === 'ansi' }, label(machine));
}

// A waiting pane's visible screen, with its styling where Herdr gives it: OpenCode shows which
// answer is highlighted by colour alone. Over the machine's live line when it has one.
function waitingScreen(machine, agent) {
  return screenOf(machine, agent.pane, 120, 'visible', 'ansi').catch(() => screenOf(machine, agent.pane, 120));
}

const dialogAt = new Map();                         // agent key -> when its question was last read
const changes = new Map();                          // agent key -> { seq, at, facts }: what a waiting agent has changed so far

// Read what one waiting agent has changed so far (bridge/facts.mjs): the one on this machine
// whose folder has not been read for this wait, else, while a page is open, the one read longest
// ago. It is read as soon as the agent stops, so the card is whole before the owner looks.
async function readChanges(machine) {
  const now = Date.now();
  const due = machine.workspaces.flatMap((workspace) => workspace.agents)
    .filter((agent) => agent.status === 'blocked')
    .map((agent) => ({ agent, known: changes.get(agent.key) }))
    .filter(({ agent, known }) => !known || known.seq !== agent.seq || (clients.size && now - known.at > FACTS_EVERY))
    .sort((a, b) => (a.known?.seq === a.agent.seq ? a.known.at : 0) - (b.known?.seq === b.agent.seq ? b.known.at : 0))[0];
  if (!due) return;
  machine.reading = true;
  const folder = origins.get(due.agent.key)?.cwd ?? '';
  let found;
  try {
    if (DEMO) found = { error: 'the demo\'s folders are made up, so none is read' };
    else if (!folder) found = { error: 'Herdr did not say which folder it is in' };
    else if (machine.source.kind === 'local') found = await readFactsHere(folder);
    else if (machine.source.kind !== 'remote' || !machine.source.target) found = { error: `${machine.name} cannot be reached to read it` };
    else if (!factsCommand(folder)) found = { error: 'the folder has a name the bridge will not use' };
    else found = parseFacts(await sshWrite(machine.source.target, factsCommand(folder), FACTS_SCRIPT, 15000));
  } catch (error) {
    found = { error: error.message };
  }
  changes.set(due.agent.key, { seq: due.agent.seq, at: Date.now(), facts: found });
  machine.reading = false;
  publish();
}

async function readDialog(machine, agent) {
  dialogAt.set(agent.key, Date.now());
  const screen = await dialogs.read(agent, () => waitingScreen(machine, agent));
  if (screen !== null) keepMeter(agent, screen);
  const dialog = dialogs.get(agent);
  if (dialog && !dialog.error) ledger.asked(waitId(machine.id, agent.pane, agent.seq), agent.kind, dialog, { machine: machine.id, folder: agent.folder }, Date.now());
  publish();
}

// A question can change on a waiting agent's screen without Herdr counting a change of state: a
// pointer moves down a list, or the agent draws another prompt in the same breath. So while a
// page is open each waiting agent's question is read again every DIALOG_EVERY ms, one read at a
// time on a machine; a read that finds the same screen leaves the owner's pick standing.
async function rereadDialog(machine) {
  const now = Date.now();
  const due = machine.workspaces.flatMap((workspace) => workspace.agents)
    .filter((agent) => agent.status === 'blocked' && !sendingKeys.has(agent.key) && now - (dialogAt.get(agent.key) ?? 0) > DIALOG_EVERY)
    .sort((a, b) => (dialogAt.get(a.key) ?? 0) - (dialogAt.get(b.key) ?? 0))[0];
  if (!due) return;
  machine.asking = true;
  try {
    await readDialog(machine, due);
  } finally {
    machine.asking = false;
  }
}

// One agent as the page is told about it. `fresh` is true on the first look at a machine,
// when how long an agent has been in its state can only be a floor. `blind` is true on the
// first look after the machine stopped answering: what changed meanwhile changed unseen, so
// the log marks those times as floors too.
function entryOf(machine, snapshot, agent, tab, label, now, fresh, blind = false) {
  const key = `${machine.id}/${agent.pane_id}`;
  const was = held.get(key);
  const waiting = agent.agent_status === 'blocked';
  const id = waitId(machine.id, agent.pane_id, agent.state_change_seq);
  // What the log keeps of the pane a wait began in: enough to say later whose wait it was.
  const logged = () => ({
    machine: machine.id, pane: agent.pane_id, seq: agent.state_change_seq ?? 0, space: agent.workspace_id,
    spaceName: snapshot.workspaces?.find((workspace) => workspace.workspace_id === agent.workspace_id)?.label ?? '',
    name: label || (tab?.named && !tab.shared && tab.label) || agent.name || agent.terminal_title_stripped || '',
    kind: agent.agent || 'agent', folder: home(agent.cwd), cwd: agent.cwd || '',
  });
  if (!was) {
    // A wait the log already has open, from before this bridge was restarted, keeps its start.
    const kept = waiting ? ledger.known(id) : null;
    held.set(key, { status: agent.agent_status, seq: agent.state_change_seq, since: kept?.start ?? now, approx: kept ? kept.floor : fresh });
    if (waiting && !kept) ledger.began(id, logged(), now, fresh);
  } else if (was.status !== agent.agent_status || was.seq !== agent.state_change_seq) {
    if (was.status === 'blocked') ledger.ended(waitId(machine.id, agent.pane_id, was.seq), agent.agent_status, now, blind);
    held.set(key, { status: agent.agent_status, seq: agent.state_change_seq, since: now, approx: blind });
    if (waiting) ledger.began(id, logged(), now, blind);
  }
  if (waiting && held.get(key) !== was) noteBlock(machine, key, agent.state_change_seq ?? 0, now);
  const mark = held.get(key);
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

// Take in one picture of a machine, as Herdr gave it, however it came: by a poll or over
// the machine's live line. `now` is when the bridge learned of it.
function take(machine, snapshot, now) {
  const fresh = !machine.polled;
  const blind = !fresh && !machine.online;
  const index = indexSnapshot(snapshot);
  machine.workspaces = [...snapshot.workspaces].sort((a, b) => a.number - b.number).map((workspace) => {
    const { list, latest, folder, shells } = index.get(workspace.workspace_id);
    return {
      id: workspace.workspace_id,
      label: workspace.label || workspace.workspace_id,
      shells,
      folder,
      latest: latest ? `${machine.id}/${latest}` : null,
      agents: list.map(({ agent, tab, label }) => entryOf(machine, snapshot, agent, tab, label, now, fresh, blind)),
    };
  });
  berth(machine);
  const live = new Set(machine.workspaces.flatMap((workspace) => workspace.agents.map((agent) => agent.key)));
  // A pane that went away while it waited: its wait ends here, answered by nobody.
  for (const [key, mark] of held) if (key.startsWith(`${machine.id}/`) && !live.has(key) && mark.status === 'blocked') ledger.ended(waitId(machine.id, key.slice(machine.id.length + 1), mark.seq), 'gone', now, blind);
  for (const known of [held, meters, origins, dialogAt, changes]) for (const key of known.keys()) if (key.startsWith(`${machine.id}/`) && !live.has(key)) {
    known.delete(key);
    dialogs.delete(key);
  }
  // The first reading since the bridge started: a wait the log had open that is no longer
  // there ended while nobody was watching.
  if (fresh) ledger.settle(machine.id, new Set(machine.workspaces.flatMap((workspace) => workspace.agents.filter((agent) => agent.status === 'blocked').map((agent) => waitId(machine.id, agent.pane, agent.seq)))), now);
  machine.panes = snapshot.panes.length;
  machine.tabIds = (snapshot.tabs ?? []).map((tab) => tab.tab_id);
  machine.paneIds = snapshot.panes.map((pane) => pane.pane_id);
  machine.online = true;
  machine.polled = true;
  machine.lastSeen = now;
  machine.misses = 0;
  machine.error = null;
  machine.settled = now;
  if (now - (machine.seenSaved ?? 0) > SEEN_EVERY) saveSeen(machine, now);
  machine.nextPoll = now + (machine.source.kind === 'local' ? pace().local : pace().remote);
}

async function poll(machine) {
  machine.busy = true;
  const now = Date.now();
  try {
    const snapshot = await herdr.snapshot(label(machine), POLL_TIMEOUT);
    // A poll that was on its way when the machine's line came up is older than what the line
    // has shown since, and is let go. So is one begun before the line's last picture was asked
    // for, when the line has fallen since: on a slow machine it can come back after that
    // picture, and would put the page back. The machine is then polled again at once.
    if (covered(machine)) machine.nextPoll = 0;
    else if (now < (machine.lineAsked ?? 0)) machine.nextPoll = 0;
    else {
      take(machine, snapshot, now);
      links.get(machine.id)?.line.nudge();
    }
  } catch (error) {
    const was = machine.online;
    if (!covered(machine)) Object.assign(machine, failed(machine, notInstalled(error) && machine.source.kind === 'local' ? NO_HERDR : reason(error), now, pace()));
    if (was && !machine.online) {
      console.error(`WARNING: ${machine.id} has not answered ${machine.misses} reads in a row since ${new Date(machine.lastSeen ?? now).toISOString()}; its ships stand dark until it does: ${machine.error}`);
      saveSeen(machine, now);
    }
  }
  machine.busy = false;
  publish();
}

// ---- the live line ----
// One line to each machine that has a source (bridge/line.mjs): this machine's Herdr by its
// own socket, another machine's through one ssh that stays up (bridge/far.mjs). While a
// machine's line is live the bridge does not poll it; the moment the line falls, polling takes
// over where it left off, and the page is shown the same picture either way.
export function lineOn(config, env) {
  return config?.line !== false && env?.HERDR_WORLD_LINE !== 'off';
}
// The demo's fleet is made up and answered from inside this process: it has no line.
const LINE_ON = !DEMO && lineOn(config, process.env);
const links = new Map();                           // machine id -> { line, way, key }
const blocks = [];                                  // the last times an agent was seen to start waiting: { key, seq, at, via }
const LINE_NOTE_EVERY = 60000;                      // ms between two warnings about one machine's line falling
let lastResolved = 0;
let resolving = false;

function covered(machine) {
  return links.get(machine.id)?.line.live() === true;
}

// Ask a machine again soon: at once over its line, or at the next tick by a poll.
function soon(machine) {
  machine.nextPoll = 0;
  links.get(machine.id)?.line.kick();
}

// Look at a machine now and wait for the look: over its line, or by a poll when it has none.
async function look(machine) {
  if (await links.get(machine.id)?.line.refresh()) return;
  if (machine.busy) machine.nextPoll = 0;
  else await poll(machine);
}

function noteBlock(machine, key, seq, at) {
  blocks.push({ key, seq, at, via: links.get(machine.id)?.taking ? 'line' : 'poll' });
  if (blocks.length > 400) blocks.splice(0, blocks.length - 400);
}

// How often a machine's line reads the picture whatever it hears, and how long a read may
// take before the line is given up for polling: half the polling span each, so that from the
// last picture the line showed to the first poll after it fell is never longer than polling's
// own span. A far side with no stream of changes is read on a quick beat while a page is open.
function linePace(machine, way) {
  const span = machine.source.kind === 'local' ? pace().local : pace().remote;
  const quick = clients.size ? way.beat?.() : null;
  return { every: quick ? Math.min(quick, span / 2) : span / 2, deadline: span / 2 };
}

// A picture came over a machine's line. One that is letter for letter the last one changes
// nothing: the machine answered, and claims are looked at as often as polling looked.
function heard(machine, snapshot, about) {
  const now = Date.now();
  const entry = links.get(machine.id);
  // A picture from the line is held to the same checks as one the bridge asked for itself
  // (bridge/herdr.mjs): one in a shape or from a version it does not know ends the line, and
  // polling, which says why, takes over. Nothing is sent to that machine meanwhile.
  try {
    herdr.heard(label(machine), snapshot);
  } catch (error) {
    entry?.line.lost(error.message);
    return;
  }
  if (!about.changed && machine.online && machine.polled) {
    machine.lineAsked = about.asked;
    machine.lastSeen = now;
    machine.misses = 0;
    if (now - (machine.seenSaved ?? 0) > SEEN_EVERY) saveSeen(machine, now);
    if (now - (machine.settled ?? 0) < (machine.source.kind === 'local' ? pace().local : pace().remote)) return;
    machine.settled = now;
    berth(machine);
    for (const agent of machine.workspaces.flatMap((workspace) => workspace.agents)) if (agent.status === 'blocked' && dialogs.needsRead(agent)) readDialog(machine, agent);
    publish();
    return;
  }
  machine.lineAsked = about.asked;
  if (entry) entry.taking = true;
  try {
    take(machine, snapshot, now);
  } finally {
    if (entry) entry.taking = false;
  }
  publish();
}

function lineState(machine, state, why) {
  const entry = links.get(machine.id);
  if (state === 'live') {
    entry?.way.worked?.();
    if (entry && entry.said !== entry.line.info().via) console.log(`${machine.id} is on a live line (${entry.line.info().via}): it is no longer polled`);
    if (entry) entry.said = entry.line.info().via;
    return;
  }
  const now = Date.now();
  if (entry && now - (entry.warned ?? 0) > LINE_NOTE_EVERY) {
    entry.warned = now;
    console.error(`WARNING: ${machine.id}'s live line fell (${why}); it is polled as before until the line is back`);
  }
  machine.nextPoll = 0;
  if (!machine.busy && machine.source.kind !== 'none') poll(machine);
}

// Another machine's own pairings, as its far loop read them: `text` when they have changed,
// null when a tick found them as they were.
function toldBy(machine, text) {
  if (!ownBridge(machine)) return;
  const now = Date.now();
  machine.toldLine = now;
  if (text === null) {
    const was = told.get(machine.id);
    if (was && !machine.toldError) was.at = now;
    return;
  }
  try {
    const read = JSON.parse(text);
    const was = told.get(machine.id);
    told.set(machine.id, { at: now, kept: read[machine.id] ?? {}, all: read });
    if (!was) console.log(`reading ${machine.id}'s pairings from its own bridge`);
    machine.toldError = null;
  } catch (error) {
    const said = text.trim() ? error.message : 'no berths.json there';
    if (machine.toldError !== said) console.error(`WARNING: could not read ${machine.id}'s pairings, so its spaces are berthed here by this bridge's rule: ${said}`);
    machine.toldError = said;
  }
  if (machine.online) berth(machine);
  publish();
}

// Give a machine the line its source calls for, and take away one it no longer has a source for.
function setLine(machine) {
  const key = JSON.stringify(machine.source);
  const had = links.get(machine.id);
  if (had?.key === key) return;
  had?.line.stop();
  links.delete(machine.id);
  machine.toldLine = 0;
  if (!LINE_ON || machine.source.kind === 'none' || (machine.source.kind === 'remote' && !machine.source.target)) return;
  // Only the terminal Herdr, in a version this bridge knows (bridge/herdr.mjs), is given a line:
  // herdr-core has no such socket, and nothing is read from a Herdr the bridge is unsure of.
  if (!herdr.lineable()) return;
  const entry = { key };
  entry.way = machine.source.kind === 'local'
    ? createLocalWay({ status: () => herdr.status() })
    : createFarWay({
      id: machine.id,
      target: machine.source.target,
      session: machine.source.session,
      here: hereSocket(keepDir, machine.id),
      count: starts.count,
      onTold: (text) => toldBy(machine, text),
      onLost: (why) => entry.line.lost(why),
    });
  entry.line = createLine({
    name: machine.id,
    way: entry.way,
    pace: () => linePace(machine, entry.way),
    onSnapshot: (snapshot, about) => heard(machine, snapshot, about),
    onState: (state, why) => lineState(machine, state, why),
  });
  links.set(machine.id, entry);
  entry.line.start();
}

// What `node bridge/check.mjs` and `node bridge/measure.mjs` read from the running bridge: each
// machine's line, the programs started, the processor time used, and when each of the last
// waits was first seen and how.
function lineReport() {
  return {
    at: Date.now(),
    on: LINE_ON,
    up: Math.round(process.uptime()),
    watched: clients.size,
    cpu: process.cpuUsage(),
    starts: starts.report(),
    machines: fleet.map((machine) => ({ id: machine.id, source: machine.source.kind, online: machine.online, line: links.get(machine.id)?.line.info() ?? null })),
    blocks: blocks.slice(-200),
  };
}

// Wait for Herdr to recognise an agent in a pane a launcher was just typed into. Gives
// the agent's state once it is up, or what the shell last said when it never came up.
async function agentUp(machine, pane) {
  const until = Date.now() + START_WAIT;
  let said = '';
  while (Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    try {
      const found = await herdr.paneGet(pane, label(machine));
      if (found.agent) return { up: true, status: found.status };
      said = (await herdr.paneRead(pane, 8, label(machine))).split('\n').map((line) => line.trim()).filter(Boolean).slice(-2).join(' / ').slice(0, 240);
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

// A name the owner typed, tidied: one line, its ends trimmed. '' when it is not one Herdr
// should be given.
export function cleanName(text) {
  const name = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '';
  return NAME.test(name) ? name : '';
}

// A name that Herdr's command line would take for one of its own options and not for a name:
// one word that starts with a dash, such as --clear (which Herdr 0.9.5 reads as "clear the
// name" when it stands where the name goes), -h or --machine=other. A name of several words
// that starts with a dash is a name; Herdr reads it as text.
export function flagLike(name) {
  return /^-{1,2}[A-Za-z][A-Za-z0-9-]*(?:=.*)?$/.test(name);
}
const FLAG_NAME = 'Herdr would read that name as one of its own options. Put a word before the dash.';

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
  if (flagLike(named)) {
    send(res, 400, { error: FLAG_NAME });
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
    await herdr.spaceClose(made.workspace.workspace_id, label(machine)).catch(() => {});
  };
  claims.set(body.ship, machine.id);
  try {
    made = await herdr.spaceCreate({ name }, label(machine), 20000);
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
    await herdr.paneRun(made.root_pane.pane_id, `${cdLine(folder)} && ${launcher}`, label(machine), 20000);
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
  await look(machine);
  send(res, 200, { ok: true, key: `${machine.id}/${pane}`, waiting: came.status === 'blocked', ...(unsent && { unsent }) });
}

// Move a space to another ship from the stores, as the owner picked on the page: the spaces
// sharing its ship move with it, and the old ship goes back to the stores (see reship). The
// ship must be one no space holds and none is being set up with. For a machine whose spaces
// another bridge berths, the pick is sent to that bridge as a claim, and the spaces moved stand
// here at the new ship until it says the same; when the claim cannot be sent, nothing moves and
// the page is told whose bridge could not be reached.
async function moveSpace(res, body) {
  const machine = fleet.find((entry) => entry.id === body.machine && entry.online);
  if (!machine) {
    send(res, 404, { error: 'That machine is not answering.' });
    return;
  }
  const kept = (berths[machine.id] ??= Object.create(null));
  const space = typeof body.workspace === 'string' ? machine.workspaces.find((workspace) => workspace.id === body.workspace) : null;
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
  if (flagLike(name)) {
    send(res, 400, { error: FLAG_NAME });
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
  // A space handed back its name takes its folder's, unless that reads as an option to Herdr.
  const folderName = space ? spaceName(space.folder) : '';
  const fallback = space ? (folderName && !flagLike(folderName) ? folderName : space.id) : '';
  const byPane = !space && agent.tab.shared;
  try {
    if (space) await herdr.spaceRename(space.id, name || fallback, label(machine), 20000);
    else if (byPane) await herdr.paneRename(agent.pane, blank ? null : name, label(machine), 20000);
    else await herdr.tabRename(agent.tab.id, name, label(machine), 20000);
  } catch (error) {
    send(res, 502, { error: reason(error) });
    return;
  }
  if (blank) {
    given.delete(space ? `${machine.id}/space/${space.id}` : byPane ? `${machine.id}/pane/${agent.pane}` : `${machine.id}/tab/${agent.tab.id}`);
    saveNames();
  }
  console.log(`${blank ? 'handed back the name of' : 'renamed'} ${space ? `the space ${machine.id}/${space.id}` : `the session at ${machine.id}/${agent.pane}`}${blank ? '' : ` (${name.length} characters)`}`);
  await look(machine);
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

// What a waiting agent's card shows beyond its question: what it has changed so far, how the
// owner answered the same question before, and the suggested answer when those are on.
function waitingFacts(machine, agent) {
  const known = changes.get(agent.key);
  const dialog = dialogs.get(agent);
  const q = shortKey(questionKey(agent.kind, dialog, { machine: machine.id, folder: agent.folder }));
  const record = ledger.record(q);
  // This bridge's own suggestion, or the one the machine's own bridge wrote into its log.
  const told = advice.get(`${q}|${agent.folder}`) ?? ledger.adviceFor(waitId(machine.id, agent.pane, agent.seq), q);
  return {
    facts: known?.seq === agent.seq ? known.facts : null,
    record,
    advice: told && q ? guarded({ key: told.key, reason: told.reason }, record, dialog?.options ?? []) : null,
  };
}

function picture() {
  return {
    host: os.hostname().split('.')[0],
    // Said on every screen of the page while it is true: nothing shown is a real machine or session.
    ...(DEMO && { demo: DEMO_SAYS }),
    launchers,
    launcherInfo,
    ships: POOL,
    // The waits that ended today, and the figures of the days before, from the log of waits.
    ledger: ledger.picture(),
    // Whether this bridge asks a model for suggested answers (off until the owner turns it on).
    suggesting: Boolean(askAdvice),
    // The ships no space holds, on any machine: the ones the podium offers for a new space.
    free: (() => {
      const { taken } = heldElsewhere(null);
      return POOL.filter((ship) => !taken.has(ship));
    })(),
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
        agents: workspace.agents.map((agent) => ({ ...agent, meter: meters.get(agent.key)?.meter ?? agent.meter, dialog: dialogs.get(agent), ...(agent.status === 'blocked' ? waitingFacts(machine, agent) : {}) })),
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

// ---- standing rules ----
// What the log shows the owner has always answered the same way, and the rules already written
// (bridge/rules.mjs). rules.json in the keep folder holds what this bridge wrote and what the
// owner turned down: { written: [{ id, at, machine, folder, command, rule, file, ... }], dismissed: [id] }.
const ruleFile = path.join(keepDir, 'rules.json');
const ruleState = (() => {
  const kept = readJsonOr(ruleFile, {});
  return { written: Array.isArray(kept?.written) ? kept.written : [], dismissed: Array.isArray(kept?.dismissed) ? kept.dismissed : [] };
})();
const WHERE_LIFE = 600000;                          // ms a folder's settings file, once found, is taken as found
const whereKnown = new Map();                       // `<machine>|<folder>` -> { at, file }

// Run one of the bridge's own small scripts by sh on a machine, with one argument: here
// directly, on another machine over ssh. With nothing to send, the script goes on standard
// input; with `input`, the script is one quoted word of the command and `input` goes on it.
function shOn(machine, script, arg, input = null, timeout = 15000) {
  if (DEMO) return Promise.reject(new Error('the demo reaches no machine'));
  if (!quoted(arg)) return Promise.reject(new Error('that folder has a name the bridge will not use'));
  if (machine.source.kind === 'local') {
    return new Promise((resolve, reject) => {
      const child = execFile('sh', ['-c', script, 'sh', arg], { timeout, maxBuffer: 4 * 1024 * 1024 }, (error, stdout) => (error ? reject(new Error(error.killed ? 'no answer in time' : 'the script could not be run')) : resolve(stdout)));
      child.stdin.on('error', () => {});
      child.stdin.end(input ?? '');
    });
  }
  if (machine.source.kind !== 'remote' || !machine.source.target) return Promise.reject(new Error(`${machine.name} cannot be reached`));
  return input === null ? sshWrite(machine.source.target, `sh -s -- ${quoted(arg)}`, script, timeout) : sshWrite(machine.source.target, `sh -c '${script}' sh ${quoted(arg)}`, input, timeout);
}

// The settings file a folder's rule would go into on its machine, or null when the machine
// cannot say just now.
async function whereFor(machine, folder) {
  const key = `${machine.id}|${folder}`;
  const known = whereKnown.get(key);
  if (known && Date.now() - known.at < WHERE_LIFE) return known.file;
  try {
    const file = settingsFile(await shOn(machine, WHERE_SCRIPT, folder), folder);
    if (file) whereKnown.set(key, { at: Date.now(), file });
    return file;
  } catch {
    return null;
  }
}

// What the rules page shows: the proposals, each with the exact file its line would go into or,
// where the bridge does not write, the text to copy; what they would have done over the log;
// and the rules written so far with how often each has been asked since.
async function rulesNow() {
  const now = Date.now();
  const period = { from: now - RULE_DAYS * 86400000, to: now + 1 };
  const waits = ledger.waits();
  const proposals = await Promise.all(propose(waits, { ...period, written: ruleState.written, dismissed: ruleState.dismissed }).map(async (proposal) => {
    const machine = fleet.find((item) => item.id === proposal.machine);
    const named = { ...proposal, machineName: machine?.name ?? proposal.machine };
    if (proposal.kind !== 'claude') {
      return { ...named, copy: { says: `Codex keeps its rules for every project at once, in ~/.codex/rules/default.rules on ${named.machineName}, not for one folder. herdr-world does not write there: add this line yourself if you want it.`, text: proposal.rule } };
    }
    const file = machine?.online ? await whereFor(machine, proposal.cwd) : null;
    return file ? { ...named, file } : { ...named, copy: { says: `${named.machineName} is not answering, so the settings file for that folder cannot be found just now. The line would go under permissions.allow in its .claude/settings.local.json.`, text: JSON.stringify(proposal.rule) } };
  }));
  return {
    days: RULE_DAYS,
    least: RULE_LEAST,
    proposals,
    replay: replay(waits, proposals, period),
    written: ruleState.written.map((rule) => ({ ...rule, machineName: fleet.find((item) => item.id === rule.machine)?.name ?? rule.machine, since: askedSince(waits, rule) })),
  };
}

function saveRules() {
  try {
    mkdirSync(path.dirname(ruleFile), { recursive: true, mode: PRIVATE_DIR });
    keepFile(ruleFile, `${JSON.stringify(ruleState, null, 2)}\n`);
  } catch (error) {
    console.error(`could not save ${ruleFile}: ${error.message}`);
  }
}

// The owner's word on one proposal: turn it down, or write it. A rule is written only as the
// owner was shown it: the same line, into the same file. The file is read on its machine, the
// line added under permissions.allow with everything else left as it was, and the whole written
// back by way of a file beside it. A file git tracks, one reached through a link, or one that is
// not the JSON Claude Code documents is left alone, with the reason.
async function decideRule(res, body) {
  const proposal = (await rulesNow()).proposals.find((item) => item.id === body.id);
  if (!proposal) {
    send(res, 404, { error: 'That rule is no longer proposed. Look at the list again.' });
    return;
  }
  if (body.act === 'dismiss') {
    ruleState.dismissed.push(proposal.id);
    saveRules();
    send(res, 200, { ok: true });
    return;
  }
  if (body.act !== 'write' || !proposal.file) {
    send(res, 400, { error: 'herdr-world does not write that rule itself.' });
    return;
  }
  if (body.rule !== proposal.rule || body.file !== proposal.file) {
    send(res, 409, { error: 'The rule or its file is no longer the one you were shown. Look at it again.' });
    return;
  }
  const machine = fleet.find((item) => item.id === proposal.machine && item.online);
  if (!machine) {
    send(res, 502, { error: `${proposal.machineName} is not answering.` });
    return;
  }
  try {
    const found = readSettings(await shOn(machine, READ_SCRIPT, proposal.file));
    const refusal = !found ? 'the file could not be read'
      : found.link ? 'the .claude folder or the file there is a link to somewhere else, so it is left alone'
        : found.tracked ? 'git tracks that file in its repository, so the change would show there and Claude Code would hold the rule back until the folder is trusted. Add the line yourself'
          : null;
    const merged = refusal ? { error: refusal } : mergeAllow(found.text, proposal.rule);
    if (merged.error) {
      send(res, 409, { error: `Nothing was written to ${proposal.file} on ${proposal.machineName}: ${merged.error}.` });
      return;
    }
    if (merged.changed && !(await shOn(machine, WRITE_SCRIPT, proposal.file, merged.text)).includes('written')) throw new Error('the file was not written');
    const at = Date.now();
    const { id, kind, tool, folder, cwd, command, rule, file, words } = proposal;
    ruleState.written.push({ id, at, machine: machine.id, kind, tool, folder, cwd, command, rule, file, words });
    saveRules();
    ledger.note({ t: 'rule', at, machine: machine.id, folder: cwd, kind, rule, file });
    console.log(`wrote the standing rule ${rule} into ${file} on ${machine.id}`);
    const note = !merged.changed ? 'That line was already in the file.'
      : found.inRepo && !found.ignored ? `Written. git does not ignore ${file} yet: Claude Code keeps it out of git when it makes the file itself, so add .claude/settings.local.json to your git ignores before you commit there.`
        : 'Written. Claude Code reads the file again by itself. A session already waiting on this question still has to be answered this once.';
    send(res, 200, { ok: true, note });
  } catch (error) {
    send(res, 502, { error: `The rule could not be written on ${proposal.machineName}: ${reason(error)}` });
  }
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
  if (req.method === 'GET' && url.pathname === '/api/line') {
    send(res, 200, lineReport());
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
    // Over the machine's live line where it has one: an open session window reads every four
    // seconds, and each of those used to start a herdr.
    const read = (source, format = null) => screenOf(machine, agent.pane, lines, source, format);
    // With the terminal's styling where Herdr gives it, so the window can show a heading, bold,
    // code and a quotation as the terminal does; `text` is the same screen without it.
    const styled = async (source) => {
      const ansi = await read(source, 'ansi').catch(() => null);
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
  if (req.method === 'GET' && url.pathname === '/api/rules') {
    send(res, 200, { ok: true, ...(await rulesNow()) });
    return;
  }
  if (url.pathname === '/api/attach') {
    await attach(req, res, url);
    return;
  }
  // The audition page's picture: each original ship's sounds, the foundry's takes of them and
  // what the owner has kept or binned (bridge/audition.mjs).
  if (req.method === 'GET' && url.pathname === '/api/audition') {
    send(res, 200, auditionState(root));
    return;
  }
  if (req.method !== 'POST' || !ORIGINS.has(req.headers.origin) || !(req.headers['content-type'] || '').startsWith('application/json')) {
    send(res, 403, { error: 'Not allowed.' });
    return;
  }
  const body = await json(req);
  if (url.pathname === '/api/rename') {
    await rename(res, body);
    return;
  }
  // Keep a take, bin it, or put a sound back: the one place a foundry sound enters the world.
  if (url.pathname === '/api/audition') {
    // Keeping a take writes into the repository's own sound folders and world/sound.js. The demo
    // changes nothing outside its own folder, so it keeps none.
    if (DEMO) {
      send(res, 409, { error: 'The demo keeps no take. Start the bridge without --demo to audition.' });
      return;
    }
    const { status, payload } = audition(root, body);
    if (status === 200) console.log(`audition: ${body.action} ${payload.ship}/${payload.kind}${Number.isInteger(body.take) ? ` take ${body.take}` : ''}`);
    send(res, status, payload);
    return;
  }
  if (url.pathname === '/api/launchers') {
    saveLaunchers(res, body);
    return;
  }
  if (url.pathname === '/api/rules') {
    await decideRule(res, body);
    return;
  }
  if (url.pathname === '/api/graphics') {
    const { status, payload } = saveGraphics(graphicsFile, body);
    if (status === 200) console.log(`graphics kept: ${payload.level}`);
    send(res, status, payload);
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
      made = await herdr.tabCreate({ workspace: from.workspace, cwd: from.cwd }, label(machine), 20000);
      await herdr.paneRun(made.root_pane.pane_id, launcher, label(machine), 20000);
    } catch (error) {
      if (made) await herdr.tabClose(made.tab.tab_id, label(machine)).catch(() => {});
      send(res, 502, { error: `The new tab could not be set up: ${reason(error)}` });
      return;
    }
    const pane = made.root_pane.pane_id;
    const came = await agentUp(machine, pane);
    if (!came.up) {
      // The tab is one this page just made, so it is closed again rather than left as a stray shell.
      await herdr.tabClose(made.tab.tab_id, label(machine)).catch(() => {});
      send(res, 502, { error: `No agent came up after \u201c${launcher}\u201d was typed on ${machine.name}, so the tab was closed again.${came.said ? ` Its shell said: ${came.said}` : ''}` });
      return;
    }
    console.log(`started a session with ${launcher} at ${machine.id}/${pane}`);
    await look(machine);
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
      await herdr.paneClose(agent.pane, label(machine), 20000);
      console.log(`closed the session at ${machine.id}/${agent.pane}`);
      await look(machine);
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
      const out = await herdr.prompt(agent.pane, text, label(machine), 20000);
      console.log(`sent a reply to ${machine.id}/${agent.pane} (${text.length} characters)`);
      ledger.note({ t: 'reply', at: Date.now(), machine: machine.id, pane: agent.pane, chars: text.length });
      soon(machine);
      send(res, 200, { ok: true, result: out.trim().slice(0, 400) });
    } catch (error) {
      console.log(`FAILED: a reply to ${machine.id}/${agent.pane} did not go through: ${reason(error)}`);
      send(res, 502, { error: reason(error) });
    }
    return;
  }
  if (url.pathname === '/api/keys') {
    // Three things come here. An answer to a question the page read: `answer`, the place of the
    // answer the owner picked, and the bridge works out the keys (dialog/answer.mjs). One bare key
    // for a question the page could not read, or Esc to cancel one it could. And Stop: Esc to a
    // working agent. The page never names a number or a letter key.
    const keys = Array.isArray(body.keys) ? body.keys : [];
    const answering = Number.isInteger(body.answer);
    if (answering ? keys.length || body.answer < 0 : keys.length !== 1 || typeof keys[0] !== 'string' || !KEY.test(keys[0])) {
      send(res, 400, { error: 'Those keys are not ones this page may send.' });
      return;
    }
    // Stop and Cancel both send Esc, but are decisions about different states.
    const stopping = body.stop === true && keys[0] === 'esc';
    const matches = (now) => now && (stopping
      ? now.status === 'working' && now.seq === body.seq
      : dialogs.matches(now, body));
    // Where on the page the answer was given, for the log: the desk, or a session's own window.
    const via = body.via === 'desk' ? 'desk' : 'window';
    const wait = waitId(machine.id, agent.pane, agent.seq);
    const changed = (more = {}) => {
      soon(machine);
      if (!stopping) ledger.refused(wait, via, Date.now());
      send(res, 409, { code: 'question_changed', error: 'The session changed. Check it again before sending.', ...more });
    };
    if (sendingKeys.has(agent.key) || !matches(agent)) return changed();
    const seen = stopping ? null : dialogs.seen(agent);
    if (!stopping) {
      const fits = !seen ? false : answering ? !seen.unread && body.answer < seen.options.length : seen.unread ? RAW_KEYS.has(keys[0]) : keys[0] === 'esc';
      if (!fits) {
        send(res, 400, { error: seen && !seen.unread ? 'Pick one of the answers shown. A bare key is not sent to a question this page can read.' : 'That is not one of the answers shown.' });
        return;
      }
    }
    sendingKeys.add(agent.key);
    try {
      // A snapshot can be several seconds old, so every look is a fresh one: the agent's state
      // and question number from Herdr, and the screen itself.
      const snapshotNow = async () => (await herdr.snapshot(label(machine), POLL_TIMEOUT)).agents.find((item) => item.pane_id === agent.pane);
      const sent = [];
      const io = {
        async look() {
          const [fresh, screen] = await Promise.all([snapshotNow(), waitingScreen(machine, agent)]);
          if (!fresh || fresh.agent_status !== agent.status || (fresh.state_change_seq ?? 0) !== agent.seq) return null;
          return readScreen(screen, { hint: agent.kind });
        },
        async send(batch) {
          sent.push(batch);
          await herdr.keys(agent.pane, batch, label(machine), 20000);
        },
        wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      };
      let out;
      if (stopping) {
        const fresh = await snapshotNow();
        if (!fresh || fresh.agent_status !== agent.status || (fresh.state_change_seq ?? 0) !== agent.seq || !matches(find(machine.id, agent.pane).agent)) return changed();
        await io.send(keys);
        out = { sent: true, how: 'stop' };
      } else {
        out = answering ? await deliver(seen, body.answer, io) : await deliverKey(seen, keys[0], io);
      }
      const what = sent.map((batch) => `[${batch.join(' ')}]`).join(' ');
      if (!out.sent) {
        // Keys that went before it stopped only moved the highlight (or typed a letter with no
        // Enter); the page is told, and reads the question again.
        if (sent.length) console.log(`moved the highlight on ${machine.id}/${agent.pane} with ${what}, then stopped: ${out.why}`);
        dialogs.delete(agent.key);
        if (out.why === 'moved') {
          soon(machine);
          send(res, 409, { code: 'highlight_moved', error: 'Its highlight is on that answer now. Read what it says, then press again to send it.', moved: sent.length, why: out.why });
          return;
        }
        return changed({ moved: sent.length, why: out.why });
      }
      if (!stopping) dialogs.delete(agent.key);        // never accept this receipt twice
      console.log(`sent keys ${what} to ${machine.id}/${agent.pane} (${out.how})`);
      // The answer in the words the owner was shown, for the log: the answer's own number and
      // label as the bridge read them, whatever keys it took to give it.
      if (!stopping) {
        const picked = answering ? seen.options[body.answer] : null;
        const said = picked ? { key: picked.key || String(body.answer + 1), label: picked.label } : { key: keys[0], label: keys[0] === 'esc' ? 'Cancel' : keys[0] };
        ledger.answered(wait, { ...said, via, group: Number.isInteger(body.group) && body.group > 1 && body.group <= 99 ? body.group : 1 }, Date.now());
      }
      // Look again before the page hears back. If the key answered the dialog, the agent
      // is no longer waiting and its answers must go. If it only moved the pointer, the
      // agent's state is unchanged, so the dialog is read again to show what Enter accepts.
      if (agent.status === 'blocked') {
        await new Promise((resolve) => setTimeout(resolve, 350));
        if (covered(machine)) await look(machine);
        else if (!machine.busy) await poll(machine);
        const now = find(machine.id, agent.pane).agent;
        if (now?.status === 'blocked' && dialogs.needsRead(now)) await readDialog(machine, now);
      }
      soon(machine);
      send(res, 200, { ok: true, how: out.how, keys: sent });
    } catch (error) {
      soon(machine);
      dialogs.delete(agent.key);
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
      starts.count('who');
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
// gzip copies of the static files, kept in memory only: a small script or style sheet is packed
// for its first answer; a model or a large script is answered raw first and packed in the
// background, so later answers for it are gzip (packed.mjs).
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
      // The first page to open wakes every machine's polling at once, and has the other
      // bridges' logs of waits read again, so the day's figures are current when it looks.
      if (!clients.size) for (const machine of fleet) if (machine.online || !machine.polled) soon(machine);
      if (!clients.size) for (const machine of fleet) machine.nextLog = 0;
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
    // The world, and the audition page: both carry the token, so both go to this account only.
    if (url.pathname === '/' || url.pathname === '/audition') {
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
      const page = fillPage(await readFile(path.join(root, 'world', url.pathname === '/' ? 'index.html' : 'audition.html'), 'utf8'), TOKEN, readGraphics(graphicsFile));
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
    // Only a small text file's answer waits for its gzip copy, a millisecond or two; for anything
    // larger the copy is sent only once it is ready, and the first answer is the file as it is.
    const type = TYPES[path.extname(file)] || 'application/octet-stream';
    const wants = packed.wants(req, file, Number(size));
    let gz = wants ? packed.take(file, etag) : null;
    const data = gz ? null : await readFile(file);
    if (!gz && wants && packed.waits(file, data.length)) gz = await packed.now(file, etag, data);
    if (gz) {
      res.writeHead(200, { 'content-type': type, 'content-encoding': 'gzip', 'content-length': gz.length });
      res.end(gz);
      return;
    }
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
const claudeBin = !DEMO && namingOn(config, process.env) ? findClaude() : null;
const askClaude = claudeBin ? asker(claudeBin) : null;
const askModel = askClaude && Object.assign((prompt) => {
  starts.count('claude');
  return askClaude(prompt);
}, { spare: askClaude.spare });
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
      const screen = await screenOf(job.machine, job.agent.pane, 200, 'recent');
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
      if (job.kind === 'space') await herdr.spaceRename(job.workspace.id, reply, label(job.machine), 20000);
      else if (job.kind === 'pane') await herdr.paneRename(job.agent.pane, reply, label(job.machine), 20000);
      else await herdr.tabRename(job.agent.tab.id, reply, label(job.machine), 20000);
      looked(reply);
      console.log(`named ${where} (${reply.split(' ').length} words)`);
      job.machine.namedAt = Date.now();
      soon(job.machine);
    }
  } catch (error) {
    // A failure is no look: the session or space is tried again once the pause is over.
    nextNaming = Date.now() + NAME_BACKOFF;
    console.error(`WARNING: could not name ${where}: ${reason(error)}`);
  }
  saveNames();
  naming = false;
}

// Suggested answers (bridge/advise.mjs): one model call at a time, for a waiting question on a
// machine this bridge may show a model, once its folder has been read. Off unless the fleet
// file says `"suggest": true` or HERDR_WORLD_SUGGEST=on.
const ADVICE_GAP = 1000;                            // ms between two looks for a question to advise on
const ADVICE_LIFE = 30 * 60 * 1000;                 // ms a suggestion is shown again for the same question in the same folder
const FACTS_WAIT = 6000;                            // ms a new question waits for its folder to be read before the model is asked without it
const adviceBin = !DEMO && adviceOn(config, process.env) ? findClaude() : null;
const askAdvice = adviceBin ? asker(adviceBin, { system: ADVICE_SYSTEM, hourly: ADVICE_HOURLY, what: 'suggesting' }) : null;
const advice = new Map();                           // `<question key>|<folder>` -> { key, reason, at }
const advisedWaits = new Set();                     // the waits whose suggestion is in the log
let advising = false;
let nextAdvice = 0;

// Whose questions this bridge may show a model: this machine's own, and those of a machine it
// names sessions for (one with no bridge of its own, when this is the first bridge that answers).
function advisesHere(machine) {
  return machine.source.kind === 'local' || namesHere(machine);
}

async function adviseNext() {
  const now = Date.now();
  nextAdvice = now + ADVICE_GAP;
  let job = null;
  for (const machine of fleet) {
    if (!machine.online || !machine.polled || !advisesHere(machine)) continue;
    for (const agent of machine.workspaces.flatMap((workspace) => workspace.agents)) {
      const dialog = agent.status === 'blocked' ? dialogs.get(agent) : null;
      if (!readable(dialog) || !dialog.options?.length) continue;
      const q = shortKey(questionKey(agent.kind, dialog, { machine: machine.id, folder: agent.folder }));
      const key = `${q}|${agent.folder}`;
      const id = waitId(machine.id, agent.pane, agent.seq);
      const known = advice.get(key);
      if (known && now - known.at < ADVICE_LIFE) {
        // The same question in the same folder: the suggestion already made stands for this wait too.
        if (!advisedWaits.has(id)) {
          advisedWaits.add(id);
          ledger.advised(id, q, known.key, known.reason, now);
        }
        continue;
      }
      const folder = changes.get(agent.key);
      if (folder?.seq !== agent.seq && now - agent.since < FACTS_WAIT) continue;
      job ??= { machine, agent, dialog, q, key, id, facts: folder?.seq === agent.seq ? folder.facts : null };
    }
  }
  if (!job || askAdvice.spare() <= 0) return;
  advising = true;
  try {
    const record = ledger.record(job.q);
    const topic = job.dialog.topic?.text ?? '';
    const said = await askAdvice(advicePrompt({ kind: job.agent.kind, folder: job.agent.folder, topic, dialog: job.dialog, facts: job.facts, record }));
    // A reply that is not in the form asked for is no advice; the question is not asked about again.
    const found = guarded(tidyAdvice(said, job.dialog.options), record, job.dialog.options) ?? { key: '', reason: '' };
    advice.set(job.key, { ...found, at: Date.now() });
    if (found.reason) {
      advisedWaits.add(job.id);
      ledger.advised(job.id, job.q, found.key, found.reason, Date.now());
      console.log(`suggested ${found.key ? 'an answer' : 'no answer'} for the question at ${job.machine.id}/${job.agent.pane}`);
    }
    publish();
  } catch (error) {
    nextAdvice = Date.now() + NAME_BACKOFF;
    console.error(`WARNING: could not get a suggestion for ${job.machine.id}/${job.agent.pane}: ${reason(error)}`);
  }
  advising = false;
}

async function tick() {
  const now = Date.now();
  for (const machine of fleet) {
    // A machine on a live line is not polled, and one whose far loop reads its pairings is
    // not asked for them over an ssh of its own.
    if (machine.source.kind !== 'none' && !machine.busy && now >= machine.nextPoll && !covered(machine)) poll(machine);
    if (ownBridge(machine) && !machine.telling && now >= (machine.nextTold ?? 0) && now - (machine.toldLine ?? 0) > TOLD_LINE) readTold(machine);
    if (ownBridge(machine) && !machine.logging && now >= (machine.nextLog ?? 0)) readTheirLog(machine);
    // Status lines are only read while somebody has the world open.
    if (clients.size && machine.online && !machine.metering && now >= (machine.nextMeter ?? 0)) readMeter(machine);
    if (clients.size && machine.online && !machine.asking) rereadDialog(machine);
    if (machine.online && !machine.reading) readChanges(machine);
  }
  if (askModel && !naming && now >= nextNaming) nameNext();
  if (askAdvice && !advising && now >= nextAdvice) adviseNext();
  // The saved machine list is read again every minute while any machine is being polled, and
  // every ten while every machine that has a source is on its line.
  const sourced = fleet.filter((machine) => machine.source.kind !== 'none');
  const calm = sourced.length > 0 && sourced.every(covered);
  if (!resolving && now - lastResolved >= (calm ? SOURCES_CALM : SOURCES_EVERY)) {
    resolving = true;
    resolveSources().finally(() => {
      resolving = false;
    });
  }
}

if (MAIN) {
  if (DEMO) mkdirSync(keepDir, { recursive: true, mode: PRIVATE_DIR });
  // The demo's own folder has a name anyone on this machine could guess and make first, in a
  // folder everyone may write to. One that is a link, or another account's, is not used.
  if (DEMO && !process.env.HERDR_WORLD_KEEP) {
    const made = lstatSync(keepDir);
    if (!made.isDirectory() || (typeof process.getuid === 'function' && made.uid !== process.getuid())) {
      console.error(`ERROR: ${keepDir} is not a folder of this account's own, so the demo will not keep its files there. Remove it, or set HERDR_WORLD_KEEP to a folder of yours.`);
      process.exit(1);
    }
  }
  lockDown(keepDir, pasteDir);
  const notes = accountNotes(gate.any, canTell());
  if (notes.warning) console.error(notes.warning);
  prunePastes(pasteDir);
  lockLog(ledger.dir);
  ledger.prune();
  setInterval(() => {
    prunePastes(pasteDir);
    ledger.prune();
  }, 86400000);
  // Which Herdr this is, said before anything is asked of it. One whose version or answers
  // this bridge does not know is an error said here, loudly, and nothing is read from it or
  // sent to it; the bridge still starts, so the page can show the owner the reason.
  const said = foundLines(await herdr.probe());
  unsureSaid = herdr.found.state === 'unknown' ? `${herdr.found.why}. Nothing is read from it or sent to it.` : '';
  if (!DEMO && (said.error || herdr.found.state === 'missing')) console.error(said.lines.join('\n'));
  herdrMissing = herdr.found.state === 'missing';
  await resolveSources();
  setInterval(tick, 500);
  setInterval(() => {
    for (const client of clients) client.write(': still here\n\n');
  }, 20000);
  tick();
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`herdr-world is at http://127.0.0.1:${PORT} (${notes.reach})`);
    if (DEMO) {
      const has = demo.summary();
      console.log(`  DEMO: a made-up fleet of ${has.machines} machines, ${has.spaces} spaces and ${has.sessions} sessions, ${has.waiting} of them waiting on you. Nothing here is real.`);
      console.log('  No Herdr is asked, and no ssh or claude is run: every key and reply you send ends in the stand-in inside this process');
      console.log(`  and is written to ${process.env.HERDR_WORLD_DEMO_LOG || path.join(keepDir, 'demo-input.jsonl')}`);
    } else if (!said.error && herdr.found.state !== 'missing') console.log(said.lines.join('\n'));
    for (const machine of fleet) console.log(`  ${machine.name}: ${machine.source.kind === 'remote' ? `saved machine ${machine.source.label}` : machine.source.kind === 'local' ? 'this machine' : 'no source'}`);
    if (onExample) console.log(`  using fleet.example.json: this machine stands at the hub as ${fleet.find((machine) => machine.slot === 'hub')?.name}. Copy it to fleet.json, here or in ${keepDir}, to name your own machines.`);
    if (askModel) console.log(`  names sessions and spaces with ${claudeBin}: each idle session's recent screen text goes to Claude Haiku ("names": false in the fleet file turns this off)`);
    else if (DEMO) console.log('  the demo names nothing: its names are made up already');
    else if (!namingOn(config, process.env)) console.log('  sessions and spaces are not named ("names": true in the fleet file turns it on)');
    else console.error('WARNING: Claude Code was not found (set HERDR_WORLD_CLAUDE), so sessions and spaces are not named');
    if (askAdvice) console.log(`  suggests answers with ${adviceBin}: each waiting question, what it wants to run and what its folder has changed go to Claude Haiku ("suggest": false in the fleet file turns this off)`);
    else if (adviceOn(config, process.env)) console.error('WARNING: Claude Code was not found (set HERDR_WORLD_CLAUDE), so no answers are suggested');
    else console.log('  answers are not suggested ("suggest": true in the fleet file turns it on)');
  });
}
