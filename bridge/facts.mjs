// What an agent has changed so far, for a waiting question's card: read-only git facts from the
// folder its session runs in, on its own machine. The same small script runs there whichever
// machine it is: here through sh, on another machine through ssh with the script on its
// standard input, so nothing but the folder's name, quoted, is ever part of a command.
//
// It only reads. git is told not to take its optional locks, so even `git status` writes
// nothing into the repository, and not to run the repository's own file-watcher hook, external
// diff or text converters: a folder an agent works in is not trusted to run code for the bridge.
import { execFile } from 'node:child_process';
import path from 'node:path';

export const FILES = 12;                            // changed files named on a card; the rest are counted

// Run by sh with the folder as its first argument. Each part is told apart by the line before it.
export const FACTS_SCRIPT = `cd -- "$1" 2>/dev/null || { echo "!nofolder"; exit 0; }
g() { GIT_OPTIONAL_LOCKS=0 git --no-optional-locks -c core.fsmonitor=false -c core.quotepath=off "$@" 2>/dev/null; }
top=$(g rev-parse --show-toplevel) || { echo "!norepo"; exit 0; }
echo "--top"; echo "$top"
echo "--common"; g rev-parse --path-format=absolute --git-common-dir
echo "--status"; g status --porcelain=v1 --branch --untracked-files=normal | head -n 400
echo "--stat"; g diff --no-ext-diff --no-textconv --shortstat HEAD
echo "--last"; g log -1 --format=%s
echo "--end"
`;

// A folder's name as one word for a shell: in single quotes, a quote inside it closed, escaped
// and opened again. Null for a folder the bridge will not put in a command at all: one that is
// not a full path, or that holds a control character.
export function quoted(folder) {
  if (typeof folder !== 'string' || !folder.startsWith('/') || /[\u0000-\u001f\u007f]/.test(folder) || folder.length > 1000) return null;
  return `'${folder.replace(/'/g, `'\\''`)}'`;
}

// What the script printed, as the facts a card shows: { repo, root, main, branch, ahead, behind,
// changed, untracked, insertions, deletions, files: [{ state, path }], more, last }. `root` is
// the top of the checkout the folder is in and `main` the top of the main checkout when the
// folder is in a worktree of it (Claude Code keeps a repository's local settings there). A
// folder outside any repository gives { repo: '' }; one that is not there, an error.
export function parseFacts(out) {
  const text = String(out ?? '');
  if (text.startsWith('!nofolder')) return { error: 'the folder is not there' };
  if (text.startsWith('!norepo')) return { repo: '' };
  const parts = {};
  let at = null;
  for (const line of text.split('\n')) {
    const mark = line.match(/^--(top|common|status|stat|last|end)$/);
    if (mark) at = mark[1];
    else if (at) (parts[at] ??= []).push(line);
  }
  if (!('end' in parts) && !parts.last) return { error: 'git gave no whole answer' };
  const root = (parts.top ?? [])[0]?.trim() ?? '';
  if (!root) return { repo: '' };
  const common = (parts.common ?? [])[0]?.trim() ?? '';
  const status = (parts.status ?? []).filter((line) => line.length);
  const head = status.find((line) => line.startsWith('## ')) ?? '';
  const named = head.match(/^## (?:No commits yet on )?(.+?)(?:\.\.\.\S+)?(?: \[(.+)\])?$/);
  const branch = !named || /^HEAD \(no branch\)/.test(named[1]) ? '' : named[1];
  // git puts a name with a space or a quote in it in double quotes.
  const bare = (name) => (/^".*"$/.test(name) ? name.slice(1, -1).replace(/\\(["\\])/g, '$1') : name);
  const entries = status.filter((line) => !line.startsWith('## ')).map((line) => ({ state: line.slice(0, 2), path: bare(line.slice(3)) }));
  const fresh = entries.filter((entry) => entry.state === '??');
  const tracked = entries.filter((entry) => entry.state !== '??' && entry.state !== '!!');
  const stat = (parts.stat ?? []).join(' ');
  const word = (state) => (state === '??' ? 'new' : state.includes('D') ? 'deleted' : state.includes('A') ? 'added' : state.includes('R') ? 'renamed' : state.includes('U') ? 'conflict' : 'changed');
  return {
    repo: path.basename(root),
    root,
    main: /\/\.git$/.test(common) ? common.slice(0, -5) : root,
    branch,
    ahead: Number(named?.[2]?.match(/ahead (\d+)/)?.[1] ?? 0),
    behind: Number(named?.[2]?.match(/behind (\d+)/)?.[1] ?? 0),
    changed: tracked.length,
    untracked: fresh.length,
    insertions: Number(stat.match(/(\d+) insertion/)?.[1] ?? 0),
    deletions: Number(stat.match(/(\d+) deletion/)?.[1] ?? 0),
    files: [...tracked, ...fresh].slice(0, FILES).map((entry) => ({ state: word(entry.state), path: entry.path.slice(0, 200) })),
    more: Math.max(0, tracked.length + fresh.length - FILES),
    last: (parts.last ?? [])[0]?.trim().slice(0, 200) ?? '',
  };
}

// Read a folder's facts on this machine. Never throws: what went wrong is the answer.
export function readFactsHere(folder, timeout = 8000) {
  return new Promise((resolve) => {
    if (!quoted(folder)) return resolve({ error: 'the folder has a name the bridge will not use' });
    execFile('sh', ['-c', FACTS_SCRIPT, 'sh', folder], { timeout, maxBuffer: 1024 * 1024 }, (error, stdout) => {
      resolve(error && !stdout ? { error: error.killed ? 'no answer in time' : 'git could not be run' } : parseFacts(stdout));
    });
  });
}

// The command that runs the script on another machine: sh reads it from its standard input,
// and the folder, quoted, is its first argument.
export function factsCommand(folder) {
  const word = quoted(folder);
  return word ? `sh -s -- ${word}` : null;
}
