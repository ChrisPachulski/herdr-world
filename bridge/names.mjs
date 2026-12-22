// Names for sessions and spaces, chosen by a model from what each is doing, so the owner
// need not keep naming them. Every bridge names the sessions and spaces of the machines it
// looks after (its own, and those with no bridge of their own whose deputy it is, as
// berthing has it), and writes the names into Herdr itself as tab, pane and workspace
// labels: a session is named by its tab, or by its pane when other sessions share the tab.
//
// A name is two or three words in Title Case, letters and digits only. A session is named
// once it has done something, and looked at again only when it has moved on and half an
// hour has passed; it is renamed only when the model judges its topic has changed. A space
// is named from its sessions. A label the owner gave by hand is never touched: the bridge
// keeps a ledger of the names it gave, and anything else that is not Herdr's own default
// (a tab's number, a workspace's folder name, a pane with no label) is the owner's. Renaming
// to nothing in herdr-world hands a name back.
//
// The model is Claude Haiku, run headless on the bridge's machine with the owner's settings
// left out (no hooks, plugins or MCP servers) and no tools: it only reads and answers.
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { digest } from '../world/screen.js';

export const RECHECK = 30 * 60 * 1000;               // ms before a named session or space is looked at again
export const HOURLY = 40;                           // model calls one bridge may make in an hour
const WORDS = /^[A-Za-z0-9]+(?: [A-Za-z0-9]+){1,2}$/;
const SCREEN = 3500;                                // characters of a session's screen the model is shown

const SYSTEM = 'You name coding-agent sessions and the workspaces that hold them, so their owner can tell them apart at a glance. ' +
  'Reply with the name only: two or three words, Title Case, letters and digits only, no punctuation, no quotes, no explanation. ' +
  'Name what the work is about, specifically enough to tell it from its neighbours; never name the tool or the agent.';

// The model's reply as a name, or 'KEEP' or 'NONE', or '' when it is none of these.
export function tidyName(reply) {
  const said = String(reply ?? '').trim().split('\n').filter((line) => line.trim()).pop()?.trim() ?? '';
  const bare = said.replace(/^["'`*]+|["'`*.!]+$/g, '').trim();
  if (/^keep$/i.test(bare)) return 'KEEP';
  if (/^none$/i.test(bare)) return 'NONE';
  if (!WORDS.test(bare) || bare.length > 32) return '';
  // Title Case, leaving a word that already has capitals (iPhone, TARDIS, MDD) as it is.
  return bare.split(' ').map((word) => (word === word.toLowerCase() ? word[0].toUpperCase() + word.slice(1) : word)).join(' ');
}

// Herdr's own label for a tab nobody has named is its number.
export function defaultTab(label) {
  return !label || /^\d+$/.test(String(label).trim());
}

// Herdr's own label for a workspace is its folder's name, or ~ for the home folder; for a
// folder inside a git repository it is the repository's folder name (~/src/repo/Python is
// labelled repo). The repository is not looked up, since the folder may be on another
// machine: any folder on the path counts as Herdr's label.
export function defaultSpace(label, folder) {
  const said = String(label ?? '').trim().toLowerCase();
  if (!said || said === '~') return true;
  const folders = folder === '~' || !folder ? [] : String(folder).split('/').filter(Boolean);
  return folders.some((name) => name.toLowerCase() === said);
}

// Whether the bridge may name what carries `label`: Herdr's default, or the name the bridge
// itself gave last. Anything else is the owner's.
export function mayName(label, given, isDefault) {
  return isDefault || (Boolean(given) && label === given);
}

// Whether a session is due a look. `entry` is the ledger's for it, `agent` as the bridge
// polled it. It has to be at rest; a session never named is looked at once it has moved on
// since it was last found to have nothing to go on; a named one once it has moved on and
// RECHECK has passed.
export function due(entry, agent, now) {
  if (!['done', 'idle'].includes(agent.status)) return false;
  if (!entry) return true;
  if (entry.seq === agent.seq) return false;
  return !entry.name || now - entry.at >= RECHECK;
}

// What the model is shown of a session's screen: the conversation as herdr-world reads it,
// when that reading finds something the owner asked; otherwise (an agent whose screen it does
// not know, as Codex's) the screen's last lines.
export function screenText(screen) {
  let said = [];
  try {
    said = digest(screen).items.filter((item) => ['you', 'said', 'recap', 'did'].includes(item.kind)).map((item) => `${item.kind === 'you' ? 'Owner' : 'Agent'}: ${item.text}`);
  } catch {
    said = [];
  }
  const text = said.some((line) => line.startsWith('Owner: ')) ? said.join('\n') : String(screen).split('\n').map((line) => line.trimEnd()).filter((line) => line.trim()).slice(-80).join('\n');
  return text.length > SCREEN ? text.slice(-SCREEN) : text;
}

// `mates` (optional) is the shown names of the sessions in the same tab, and `tab` that tab's
// name, if it has one; a session in a shared tab is named for what it does that they do not.
export function sessionPrompt({ folder, title, others, current, screen, mates = [], tab = '' }) {
  const rest = others.filter((other) => !mates.includes(other));
  return [
    `Name this session.`,
    `Folder: ${folder || 'unknown'}`,
    title ? `The agent's own title for it: ${title}` : '',
    mates.length ? `It shares ${tab ? `the tab ${tab}` : 'its tab'} with: ${mates.join('; ')}. Its name must say what this session does that its tab-mates do not.` : '',
    rest.length ? `Other sessions in the same workspace, which this name must differ from: ${rest.join('; ')}` : '',
    current ? `Its current name: ${current}. If that still fits what the session is doing now, reply KEEP.` : '',
    `If the screen does not yet show what the session is about, reply NONE.`,
    '',
    `The session's screen:`,
    screen,
  ].filter((line) => line !== '').join('\n');
}

export function spacePrompt({ folder, sessions, others, current }) {
  return [
    `Name this workspace from the sessions in it.`,
    `Folder: ${folder || 'unknown'}`,
    `Its sessions: ${sessions.join('; ')}`,
    others.length ? `Other workspaces on the same machine, which this name must differ from: ${others.join('; ')}` : '',
    current ? `Its current name: ${current}. If that still fits, reply KEEP.` : '',
  ].filter((line) => line !== '').join('\n');
}

// The Claude Code binary: HERDR_WORLD_CLAUDE, or the first on the PATH or in ~/.local/bin.
// The shell may wrap `claude` in a function; only a file is any use here.
export function findClaude(env = process.env) {
  if (env.HERDR_WORLD_CLAUDE) return env.HERDR_WORLD_CLAUDE;
  const places = [...(env.PATH || '').split(path.delimiter), path.join(os.homedir(), '.local', 'bin'), '/opt/homebrew/bin', '/usr/local/bin'];
  return places.filter(Boolean).map((place) => path.join(place, 'claude')).find((candidate) => existsSync(candidate)) || null;
}

// The environment the model runs in: this one, less anything that would tie it to a Herdr
// pane or a Claude session the bridge happens to have been started from.
export function quietEnv(env = process.env) {
  return Object.fromEntries(Object.entries(env).filter(([key]) => !/^HERDR_(?!WORLD_)|^CLAUDECODE$|^CLAUDE_CODE_(?:ENTRYPOINT|EXPERIMENTAL_CODE_MODE)$/.test(key)));
}

// Ask the model; resolves its reply. Calls are counted against HOURLY. The suggested answers
// (bridge/advise.mjs) ask the same way, under their own instructions and their own count:
// `system` is what the model is told it is for, `hourly` how many calls an hour it may make,
// and `what` names them in the one message that says the hour's calls are used up.
export function asker(bin, { system = SYSTEM, hourly = HOURLY, what = 'naming' } = {}) {
  const calls = [];
  const ask = (prompt) => new Promise((resolve, reject) => {
    const now = Date.now();
    while (calls.length && now - calls[0] > 3600000) calls.shift();
    if (calls.length >= hourly) {
      reject(new Error(`the hour's ${what} calls are used up`));
      return;
    }
    calls.push(now);
    // The prompt goes in on stdin: `--tools` takes a list, and some versions read a prompt
    // argument after it as one more tool.
    const args = ['-p', '--model', 'haiku', '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence', '--system-prompt', system, '--tools', ''];
    const child = spawn(bin, args, { cwd: os.tmpdir(), env: quietEnv(), stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => child.kill(), 60000);
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      // The reason is the last line that is not the warning about Code Mode.
      const said = stderr.split('\n').map((line) => line.trim()).filter((line) => line && !/^Warning: Code Mode/.test(line)).pop();
      if (code === 0) resolve(stdout);
      else reject(new Error(said || stdout.trim().split('\n').pop() || (signal ? 'no answer in time' : 'no answer')));
    });
    child.stdin.on('error', () => {});
    child.stdin.end(prompt);
  });
  ask.spare = () => {
    const now = Date.now();
    return hourly - calls.filter((at) => now - at <= 3600000).length;
  };
  return ask;
}
