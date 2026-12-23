// Standing rules: what the log shows the owner has always answered the same way, proposed in
// plain words, and written, when the owner says so, into the agent tool's own permission
// settings on that machine, so the agent itself stops asking. herdr-world never answers for the
// owner: a rule is a line in a file the agent tool reads, put there on the owner's word.
//
// A rule is proposed for one exact command, in one folder, on one machine, for one agent tool,
// when the log of the last DAYS days has it asked at least LEAST times, answered Yes on this
// page each time, and never refused. Only a plain command is ever proposed: one the reader took
// from the dialog with certainty, with no shell operators, wildcards or quoting in it, and not
// one of the kinds that destroy, publish or reach out (NEVER); those are the owner's to judge
// each time.
//
// Claude Code (confirmed against its public documentation, code.claude.com/docs/en/permissions
// and /settings, read 2026-12-22): a rule is a string in `permissions.allow` of a JSON settings
// file; `Bash(npm test)`, with no `*`, allows exactly that command; the project's own local file
// is `.claude/settings.local.json` at the root of the git repository (the main checkout's, for a
// worktree), or in the starting folder outside a repository or when the root is the home folder;
// a running session picks an edit up without a restart.
//
// Codex: its public source gives the rule's form (`prefix_rule(pattern = [...], decision =
// "allow")`, codex-rs/execpolicy/README.md) but its rules are for every project at once, not one
// folder, and herdr-world's reader does not know Codex's prompts well enough to take a command
// from one with certainty. So nothing is written for Codex: the rule's text is shown to copy.
import { shortKey } from './waits.mjs';
import { refuses, standing } from './advise.mjs';

export const DAYS = 7;                              // days of the log a proposal looks back over
export const LEAST = 3;                             // times asked and answered Yes before a rule is proposed
const PLAIN = /^[A-Za-z0-9_./:=@,+-]+(?: [A-Za-z0-9_./:=@,+-]+)*$/;  // words of letters, digits and a few marks, one space apart
// Never proposed, whatever the log says: commands that delete, take powers, reach other
// machines, publish or rewrite history.
const NEVER = [
  /^(?:rm|rmdir|sudo|doas|su|dd|mkfs\S*|shutdown|reboot|halt|kill|killall|pkill|chmod|chown|curl|wget|ssh|scp|rsync|eval|exec|sh|bash|zsh|nc|ncat)\b/,
  /^git (?:push|reset|clean|rebase|checkout|restore|branch -D|tag -d|stash drop|stash clear|filter-branch|update-ref)\b/,
  /^(?:npm|pnpm|yarn|cargo|twine|gem) (?:publish|login|adduser|owner|unpublish)\b/,
  /^(?:terraform|tofu) (?:apply|destroy|import|state)\b/,
  /^(?:kubectl|helm|docker|podman|gh|aws|gcloud|az|flyctl|vercel|netlify|heroku)\b/,
  /(?:^| )(?:--force|-f|-rf|-fr|--hard|--no-verify|deploy|release|publish|drop|truncate|migrate)(?: |$)/,
];

export function risky(command) {
  return NEVER.some((pattern) => pattern.test(command));
}

// The command a Claude Code Bash prompt asks to run, as the log kept the prompt, or null when it
// cannot be taken with certainty. The reader gives what the agent wants to do as lines: "Bash
// command", the command, and often a line saying what it is for. More lines than that may be a
// command that wrapped or ran over several lines, so it is left alone. Where the prompt's own
// standing answer names the command ("don't ask again for npm test commands in ..."), the two
// have to agree.
export function bashCommand(ask) {
  const lines = String(ask?.wants ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2 || lines.length > 3 || !/^bash command$/i.test(lines[0])) return null;
  const command = lines[1];
  if (!PLAIN.test(command) || command.length > 200) return null;
  const named = (ask.options ?? []).map(([, label]) => String(label).match(/don[\u2019']?t ask again for (.+?) commands? in /i)?.[1]).find(Boolean);
  const stem = named?.replace(/:\*$/, '');
  if (stem && command !== stem && !command.startsWith(`${stem} `)) return null;
  return command;
}

export const claudeRule = (command) => `Bash(${command})`;
export const codexRule = (command) => `prefix_rule(pattern = [${command.split(' ').map((word) => JSON.stringify(word)).join(', ')}], decision = "allow")`;

const TOOLS = { claude: 'Claude Code', codex: 'Codex' };

// Every answered question in the log as { wait, ask, verdict, machine, kind, cwd, command }:
// `verdict` is 'yes' when this page sent an approving answer to it, 'no' for a refusal, 'unknown'
// when it was answered somewhere the log cannot see. A standing approval given in the prompt
// itself counts as yes: the agent tool wrote its own rule then. A question still waiting, one
// that gave way to another before it was answered, and one whose pane closed were not answered
// at all, and are left out.
function asked(waits, from, to) {
  const list = [];
  for (const wait of waits) {
    for (const [i, ask] of wait.asks.entries()) {
      if (ask.at < from || ask.at >= to || !ask.question) continue;
      const answer = wait.answers.findLast((item) => item.q === ask.q && !['up', 'down'].includes(item.key));
      if (!answer && (i < wait.asks.length - 1 || wait.end === null || wait.to === 'gone')) continue;
      const verdict = !answer ? 'unknown' : refuses(answer.key, answer.label) ? 'no' : /^yes\b/i.test(answer.label) || standing(answer.label) ? 'yes' : 'unknown';
      const kind = String(wait.kind ?? '').toLowerCase();
      list.push({ wait, ask, verdict, machine: wait.machine, kind, cwd: wait.cwd || '', folder: wait.folder || wait.cwd || '', command: TOOLS[kind] ? bashCommand(ask) : null });
    }
  }
  return list;
}

const ruleId = (item) => shortKey([item.machine, item.cwd, item.kind, item.command].join('\n'));

// The rules the log supports, most asked first. `written` and `dismissed` are what the owner has
// already written or turned down (bridge/rules.json), by id: those are not proposed again.
export function propose(waits, { from, to, least = LEAST, written = [], dismissed = [] } = {}) {
  const groups = new Map();
  for (const item of asked(waits, from, to)) {
    if (!item.command || !item.cwd.startsWith('/')) continue;
    const id = ruleId(item);
    if (!groups.has(id)) groups.set(id, { id, machine: item.machine, kind: item.kind, tool: TOOLS[item.kind], cwd: item.cwd, folder: item.folder, command: item.command, yes: 0, no: 0, unknown: 0, last: 0 });
    const group = groups.get(id);
    group[item.verdict] += 1;
    group.last = Math.max(group.last, item.ask.at);
  }
  const gone = new Set([...written.map((rule) => rule.id), ...dismissed]);
  return [...groups.values()]
    .filter((group) => group.yes >= least && group.no === 0 && !risky(group.command) && !gone.has(group.id))
    .map((group) => ({
      ...group,
      asked: group.yes + group.unknown,
      rule: group.kind === 'claude' ? claudeRule(group.command) : codexRule(group.command),
      words: `In ${group.folder}, let ${group.tool} run \u201c${group.command}\u201d without asking.`,
      basis: `Asked ${group.yes + group.unknown} times in the last ${DAYS} days. You answered Yes ${group.yes === group.yes + group.unknown ? 'every time' : `${group.yes} times here`}, and never No.${group.unknown ? ` ${group.unknown} more ${group.unknown === 1 ? 'was' : 'were'} answered in a terminal, where the log cannot see what was pressed.` : ''}`,
    }))
    .sort((a, b) => b.yes - a.yes || a.id.localeCompare(b.id));
}

// What a set of rules would have done over the log: of `questions` asked, `covered` are those a
// rule would have answered as the owner did (Yes), `wrong` those it would have approved though
// the owner refused, `silent` those it would have answered where the log cannot tell how the
// owner did; `unknown` is every question answered out of the log's sight.
export function replay(waits, rules, { from, to }) {
  const ids = new Set(rules.map((rule) => rule.id));
  const out = { questions: 0, covered: 0, wrong: 0, silent: 0, unknown: 0 };
  for (const item of asked(waits, from, to)) {
    out.questions += 1;
    if (item.verdict === 'unknown') out.unknown += 1;
    if (!item.command || !ids.has(ruleId(item))) continue;
    if (item.verdict === 'yes') out.covered += 1;
    else if (item.verdict === 'no') out.wrong += 1;
    else out.silent += 1;
  }
  return out;
}

// How often a written rule's question has been asked since it was written: none, if the agent
// tool took the rule.
export function askedSince(waits, rule) {
  return asked(waits, rule.at, Infinity).filter((item) => item.command && ruleId(item) === rule.id).length;
}

// Where a folder's place for the rule is found, run by sh with the folder as its first argument.
export const WHERE_SCRIPT = `cd -- "$1" 2>/dev/null || { echo "!nofolder"; exit 0; }
g() { GIT_OPTIONAL_LOCKS=0 git --no-optional-locks -c core.fsmonitor=false "$@" 2>/dev/null; }
echo "--home"; echo "$HOME"
echo "--top"; g rev-parse --show-toplevel
echo "--common"; g rev-parse --path-format=absolute --git-common-dir
echo "--end"
`;

// The settings file Claude Code reads a folder's own local rules from, given what WHERE_SCRIPT
// printed for that folder: the repository's root, the main checkout's for a worktree; the folder
// itself outside a repository or when the root is the home folder. Null when it cannot be told.
export function settingsFile(out, folder) {
  const text = String(out ?? '');
  if (text.startsWith('!nofolder') || !/^--end$/m.test(text)) return null;
  // Each part is the line after its mark, unless that line is the next mark: git said nothing.
  const lines = text.split('\n');
  const part = (name) => {
    const next = lines[lines.indexOf(`--${name}`) + 1] ?? '';
    return next.startsWith('--') ? '' : next.trim();
  };
  const common = part('common');
  const top = part('top');
  const root = /\/\.git$/.test(common) ? common.slice(0, -5) : top;
  const base = !root || root === part('home') ? folder : root;
  return base.startsWith('/') ? `${base.replace(/\/+$/, '')}/.claude/settings.local.json` : null;
}

// The file as it stands, and what git and the folder say of it, run by sh with the file as its
// first argument. The file's own text comes last, to the end of what is printed. git is told not
// to run the repository's own file-watcher hook, which it would on any read of the index: a
// folder an agent works in is not trusted to run code for the bridge (bridge/facts.mjs).
export const READ_SCRIPT = `d=$(dirname -- "$1"); r=$(dirname -- "$d")
g() { GIT_OPTIONAL_LOCKS=0 git --no-optional-locks -c core.fsmonitor=false "$@"; }
echo "--tracked"; (cd -- "$r" 2>/dev/null && g ls-files --error-unmatch .claude/settings.local.json >/dev/null 2>&1 && echo yes || echo no)
echo "--ignored"; (cd -- "$r" 2>/dev/null && g check-ignore -q .claude/settings.local.json 2>/dev/null && echo yes || echo no)
echo "--inrepo"; (cd -- "$r" 2>/dev/null && g rev-parse --git-dir >/dev/null 2>&1 && echo yes || echo no)
echo "--link"; if [ -L "$d" ] || [ -L "$1" ]; then echo yes; else echo no; fi
echo "--text"; cat -- "$1" 2>/dev/null; true
`;

export function readSettings(out) {
  const text = String(out ?? '');
  const flag = (name) => text.match(new RegExp(`^--${name}\\n(yes|no)$`, 'm'))?.[1] === 'yes';
  const at = text.indexOf('--text\n');
  if (at < 0) return null;
  return { tracked: flag('tracked'), ignored: flag('ignored'), inRepo: flag('inrepo'), link: flag('link'), text: text.slice(at + 7) };
}

// The file's new text with `rule` under permissions.allow, everything else in it left as it
// was. Gives { text, changed }, or { error } for a file the bridge will not touch: one that is
// not the JSON it expects, or that already holds the same rule under deny or ask.
export function mergeAllow(text, rule) {
  let settings = {};
  if (String(text ?? '').trim()) {
    try {
      settings = JSON.parse(text);
    } catch {
      return { error: 'that file is not valid JSON as it stands, so it is left alone' };
    }
  }
  const plain = (value) => value && typeof value === 'object' && !Array.isArray(value);
  if (!plain(settings)) return { error: 'that file does not hold a settings object, so it is left alone' };
  const permissions = settings.permissions ?? {};
  if (!plain(permissions)) return { error: 'its permissions are not in the form Claude Code documents, so it is left alone' };
  for (const list of ['allow', 'deny', 'ask']) if (permissions[list] !== undefined && !Array.isArray(permissions[list])) return { error: `its permissions.${list} is not a list, so it is left alone` };
  for (const list of ['deny', 'ask']) if ((permissions[list] ?? []).includes(rule)) return { error: `the same rule is under permissions.${list} in that file: take it out there first` };
  if ((permissions.allow ?? []).includes(rule)) return { text: String(text), changed: false };
  const next = { ...settings, permissions: { ...permissions, allow: [...(permissions.allow ?? []), rule] } };
  return { text: `${JSON.stringify(next, null, 2)}\n`, changed: true };
}

// Writes what it is given on its standard input over the file named by its first argument, by
// way of a file beside it, so Claude Code never reads half a file. It holds no single quote, so
// it can be one quoted word in a command for another machine.
export const WRITE_SCRIPT = 'umask 077; d=$(dirname -- "$1"); mkdir -p -- "$d" && cat > "$1.herdr-world.part" && mv -f -- "$1.herdr-world.part" "$1" && echo written';
