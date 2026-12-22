// Standing rules, as advice: what the owner has always answered the same way, put as a rule for
// the agent tool's own settings, so that the agent itself stops asking. Nothing here answers a
// question. A rule is only proposed; it goes into an agent's settings when the owner has read
// the very line and file and says so, and only with "rules": true in the fleet file
// (bridge/advice.mjs).
//
//   Claude Code   permissions.allow in .claude/settings.local.json at the repository's root, the
//                 file its own "Yes, and don't ask again" writes to: holds in that repository
//   Codex         prefix_rule(...) in ~/.codex/rules/herdr-world.rules, a file of our own:
//                 holds in every folder on that machine, and for anything that starts so
import { createHash } from 'node:crypto';

const LEAST = 3;                                    // approvals before a rule is worth proposing
const DAYS = 2;                                     // different days they must fall on: one long sitting is no habit
const DASHED = /^\s*[╌┄]{10,}\s*$/;
const RULED = /^\s*[─━]{10,}\s*$/;

// ---- reading the command off a dialog ----
// The one command a permission question is about, or null when it cannot be told to the letter:
// a script of several lines, a line that may have been wrapped by the pane, or a layout this
// does not know. Claude Code sets the command between two dashed rules under "Bash command";
// Codex writes it after a "$".
export function commandOf(screen) {
  const lines = String(screen).split('\n').map((line) => line.replace(/\s+$/, ''));
  const one = (block, width) => {
    const said = block.filter((line) => line.trim());
    return said.length === 1 && !/…$/.test(said[0]) && said[0].length < width - 1 ? said[0].replace(/^\s*[│┃] ?/, '').trim() || null : null;
  };
  const head = lines.findLastIndex((line, i) => /^\s*Bash command\s*$/.test(line) && RULED.test(lines[i - 1] ?? ''));
  if (head > 0) {
    const from = lines.findIndex((line, i) => i > head && DASHED.test(line));
    const to = lines.findIndex((line, i) => i > from && DASHED.test(line));
    return from > 0 && to > 0 ? one(lines.slice(from + 1, to), lines[head - 1].length) : null;
  }
  const asked = lines.findLastIndex((line) => /^\s*Would you like to run the following command\?\s*$/.test(line));
  if (asked < 0) return null;
  const from = lines.findIndex((line, i) => i > asked && /^\s*\$ \S/.test(line));
  if (from < 0) return null;
  const to = lines.findIndex((line, i) => i > from && !line.trim());
  // Codex draws no rule to tell the pane's width by: the longest line on the screen stands in.
  return one([lines[from].replace(/^(\s*)\$ /, '$1'), ...lines.slice(from + 1, to < 0 ? undefined : to)], Math.max(60, ...lines.map((line) => line.length)));
}

// ---- what the owner answered ----
export function verdictOf(key, label) {
  if (key === 'esc') return 'no';
  if (/^(?:yes|allow|approve|accept|proceed)\b/i.test(label ?? '')) return 'yes';
  if (/^(?:no|deny|reject|decline|cancel|don.t)\b/i.test(label ?? '')) return 'no';
  return label ? 'other' : null;
}

// The agent's own offer to stop asking for a command: only a question that has it is one a
// standing permission would have settled. The rest are asked for another reason, such as a hook
// of the owner's or a folder outside the project.
const offers = (options) => (options ?? []).some((option) => /don.t ask again for/i.test(option.label + ' ' + (option.detail ?? '')));
const POINTER = new Set(['up', 'down', 'left', 'right', 'tab', 'space', 'backspace']);

// Every question of the log that has been dealt with, oldest first, with the answer the owner
// gave: verdict 'yes', 'no', 'other', or null when it is not known, as for one answered at the
// agent's own terminal, whose key no bridge sees.
export function casesOf(waits) {
  const cases = [];
  for (const wait of waits) wait.questions.forEach((asked, i) => {
    const next = wait.questions[i + 1];
    if (!next && !wait.end) return;                 // still waiting
    const until = next?.at ?? Infinity;
    const send = wait.sends.filter((item) => item.same === asked.same && item.result === 'sent' && !POINTER.has(item.key) && item.at >= asked.at && item.at <= until).at(-1);
    const mine = send && (next || (wait.answered !== null && wait.via !== 'terminal'));
    cases.push({
      at: asked.at, machine: wait.machine, kind: wait.kind, folder: wait.folder, same: asked.same,
      question: asked.question, command: asked.command ?? null, offered: offers(asked.options),
      key: mine ? send.key : null, label: mine ? send.label : '', verdict: mine ? verdictOf(send.key, send.label) : null,
    });
  });
  return cases.sort((a, b) => a.at - b.at);
}

// ---- what may never become a rule ----
// Whatever deletes, publishes, reaches another machine, raises rights or runs a program handed to
// it in words: the owner answers these each time, however often he has said yes.
const NEVER = new Set(('rm rmdir unlink shred dd mkfs diskutil truncate mv ln chmod chown chflags sudo doas su kill pkill killall shutdown reboot launchctl systemctl crontab '
  + 'ssh scp sftp rsync curl wget nc telnet osascript open defaults security eval exec source sh bash zsh fish env xargs nohup time watch npx bunx uvx pipx '
  + 'gh aws gcloud az kubectl helm terraform pulumi docker podman vercel netlify fly heroku wrangler psql mysql sqlite3 mongosh redis-cli herdr tmux').split(' '));
const GIT = new Set(['status', 'log', 'diff', 'show', 'fetch', 'add', 'blame', 'ls-files', 'rev-parse', 'describe']);
const WORDS = new Set('deploy publish unpublish release push prod production delete destroy drop purge wipe uninstall force hard reset rm sudo login logout token secret password credentials'.split(' '));
const PLAIN = /^[A-Za-z0-9_./@:=,+-]+(?: [A-Za-z0-9_./@:=,+-]+)*$/;

// Why a command must stay the owner's to answer each time, in words, or null when it may be a rule.
export function keptBack(command) {
  if (!PLAIN.test(command) || command.length > 200) return 'it is more than one plain command';
  const words = command.split(' ');
  const program = words[0].split('/').at(-1);
  if (words[0].includes('=') || words[0].startsWith('-') || !/^[A-Za-z]/.test(program)) return 'it is more than one plain command';
  if (NEVER.has(program)) return program + ' can delete, publish or reach beyond the project';
  if (program === 'git' && !GIT.has(words[1])) return 'git ' + (words[1] ?? '') + ' changes what others see or cannot be undone';
  if (/^(?:node|deno|bun|python[\d.]*|ruby|perl|php)$/.test(program) && words.some((word) => /^(?:-[a-z]*[ecpr]|--eval|--print|--require|--import|eval)$/.test(word))) return 'it runs a program written on the line';
  if (/^(?:npm|pnpm|yarn|bun)$/.test(program) && /^(?:exec|dlx|x)$/.test(words[1] ?? '')) return 'it fetches a program and runs it';
  const risky = words.filter((word) => word !== '--release').flatMap((word) => word.toLowerCase().split(/[^a-z]+/)).find((word) => WORDS.has(word));
  return risky ? 'it says "' + risky + '"' : null;
}

// The first word in what an agent wants to run, script or single line, that says the owner should
// read it himself; null when there is none.
export function touchy(text) {
  if (/\bgit\b[^\n]*\b(?:push|reset|clean|rebase|filter-branch|restore|checkout)\b/.test(text)) return 'git';
  return String(text).toLowerCase().split(/[^a-z0-9_-]+/).find((word) => NEVER.has(word) || WORDS.has(word)) ?? null;
}

// Commands that check or build and nothing else, where what follows them changes only which part.
// Only these are ever put as "anything that starts with".
const WIDE = ('npm test|npm run test|npm run lint|npm run build|npm run typecheck|pnpm test|pnpm lint|pnpm build|yarn test|yarn lint|yarn build|node --test|pytest|python -m pytest|python3 -m pytest|uv run pytest|'
  + 'cargo test|cargo check|cargo build|cargo clippy|go test|go vet|go build|swift test|swift build|make test|make check|make lint|ruff check|mypy|git status').split('|');
const starts = (command, start) => command === start || command.startsWith(start + ' ');
const wideOf = (command) => WIDE.find((start) => starts(command, start)) ?? null;

// ---- proposing ----
const day = (ms) => new Date(ms).toDateString();
const covers = (rule, item) => !!item.command && item.offered && item.machine === rule.machine && item.kind === rule.kind && (rule.folder === null || item.folder === rule.folder)
  && keptBack(item.command) === null && (rule.wide ? starts(item.command, rule.command) : item.command === rule.command);
const toolOf = (kind) => (/^claude/i.test(kind) ? 'claude' : /^codex/i.test(kind) ? 'codex' : null);

function made({ machine, kind, folder, command, wide }) {
  const id = createHash('sha256').update(JSON.stringify([machine, kind, folder, command, wide])).digest('hex').slice(0, 16);
  return { id, machine, kind, tool: toolOf(kind), folder, command, wide, line: lineOf(toolOf(kind), command, wide) };
}

// The rules worth proposing from a list of cases, the ones that would have settled most first.
// Each has at least LEAST approvals behind it, on at least DAYS different days, and not one refusal, of that command or anything
// that begins with it, by any agent anywhere in the log: a no in one place is reason enough to
// go on asking in every other.
export function propose(cases, least = LEAST) {
  const groups = new Map();
  const add = (parts) => {
    const rule = made(parts);
    groups.set(rule.id, rule);
  };
  for (const item of cases) {
    const tool = toolOf(item.kind);
    if (item.verdict !== 'yes' || !tool || !item.command || !item.offered || keptBack(item.command)) continue;
    const start = wideOf(item.command);
    // Codex knows no rule for one exact command, so for it only the wide ones can be put.
    if (tool === 'claude' && item.folder && item.folder !== '~') {
      add({ machine: item.machine, kind: item.kind, folder: item.folder, command: item.command, wide: false });
      if (start) add({ machine: item.machine, kind: item.kind, folder: item.folder, command: start, wide: true });
    }
    if (tool === 'codex' && start) add({ machine: item.machine, kind: item.kind, folder: null, command: start, wide: true });
  }
  const against = cases.filter((item) => item.command && item.verdict !== 'yes' && item.verdict !== null);
  const rules = [...groups.values()].flatMap((rule) => {
    const mine = cases.filter((item) => covers(rule, item));
    const yes = mine.filter((item) => item.verdict === 'yes');
    const days = new Set(yes.map((item) => day(item.at))).size;
    if (yes.length < least || days < DAYS || against.some((item) => item.command.startsWith(rule.command))) return [];
    if (rule.wide && rule.tool === 'claude' && new Set(yes.map((item) => item.command)).size < 2) return [];
    return [{ ...rule, yes: yes.length, unseen: mine.length - yes.length, days, last: yes.at(-1).at, says: saysOf(rule) }];
  });
  // One that a wider rule already holds is not put as well.
  return rules
    .filter((rule) => rule.wide || !rules.some((other) => other.wide && other.machine === rule.machine && other.kind === rule.kind && other.folder === rule.folder && starts(rule.command, other.command)))
    .sort((a, b) => b.yes - a.yes || (a.command < b.command ? -1 : 1));
}

// A rule in plain words. The machine is named by the page, which knows its short name.
function saysOf({ tool, folder, command, wide }) {
  const what = wide ? command + ', with anything after it' : command;
  return tool === 'claude' ? 'In ' + folder + ' and the rest of its repository, let Claude Code run ' + what + '.'
    : 'In every folder on this machine, let Codex run ' + what + ', outside its sandbox.';
}

// ---- the replay ----
// The log played again with the rules in place: of all the questions, how many a rule would have
// answered as the owner did (right), how many he answered otherwise (wrong), and how many he
// answered at the terminal, where no answer is recorded (unseen).
export function replay(cases, rules) {
  const sums = { asked: cases.length, known: 0, right: 0, wrong: 0, unseen: 0 };
  for (const item of cases) {
    if (item.verdict !== null) sums.known += 1;
    if (!rules.some((rule) => covers(rule, item))) continue;
    if (item.verdict === 'yes') sums.right += 1;
    else if (item.verdict === null) sums.unseen += 1;
    else sums.wrong += 1;
  }
  return sums;
}

// The same without looking ahead: each day answered by the rules that the days before it would
// have given. This is what the rules are worth on questions they have not seen.
export function foretell(cases) {
  const sums = { asked: 0, known: 0, right: 0, wrong: 0, unseen: 0 };
  const days = new Map();
  for (const item of cases) days.set(day(item.at), [...(days.get(day(item.at)) ?? []), item]);
  for (const today of days.values()) {
    const part = replay(today, propose(cases.filter((item) => item.at < today[0].at)));
    for (const key of Object.keys(sums)) sums[key] += part[key];
  }
  return sums;
}

// ---- an agent tool's own settings ----
export function lineOf(tool, command, wide) {
  if (tool === 'claude') return 'Bash(' + command + (wide ? ' *' : '') + ')';
  if (tool === 'codex') return 'prefix_rule(pattern = [' + command.split(' ').map((word) => JSON.stringify(word)).join(', ') + '], decision = "allow")';
  return '';
}

// The text of a settings file with the line in it, or with it taken out again. Everything else in
// the file is left as it was; a file that cannot be read for what it is, is not touched.
export function withLine(tool, text, line, on) {
  if (tool === 'codex') {
    const has = text.split('\n').some((item) => item.trim() === line);
    if (has === on) return text;
    if (!on) return text.split('\n').filter((item) => item.trim() !== line).join('\n');
    const head = text.trim() ? text + (text.endsWith('\n') ? '' : '\n') : '# Standing rules the owner approved in herdr-world. Take one out by deleting its line.\n';
    return head + line + '\n';
  }
  let held;
  try {
    held = text.trim() ? JSON.parse(text) : {};
  } catch {
    throw new Error('The settings file is not plain JSON, so it was left as it is.');
  }
  const plain = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  if (!plain(held) || (held.permissions !== undefined && !plain(held.permissions)) || (held.permissions?.allow !== undefined && !Array.isArray(held.permissions.allow))) throw new Error('The settings file is not laid out as expected, so it was left as it is.');
  const allow = held.permissions?.allow ?? [];
  if (allow.includes(line) === on) return text;
  const indent = text.match(/^\{\r?\n([ \t]+)/)?.[1] ?? 2;
  return JSON.stringify({ ...held, permissions: { ...held.permissions, allow: on ? [...allow, line] : allow.filter((item) => item !== line) } }, null, indent) + (text && !text.endsWith('\n') ? '' : '\n');
}
