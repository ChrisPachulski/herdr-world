// What a waiting agent's folder says of itself, for the line under its question on the desk
// (bridge/advice.mjs asks, and only when the owner has turned suggested answers on): the branch,
// the commits not pushed, and what is changed. The same small script runs wherever the folder is,
// here through sh and on another machine through that machine's ssh, always on sh's standard
// input, so the only thing that is ever part of a command is the folder's name, quoted.
//
// It only reads, and a folder an agent works in is not trusted to run code for the bridge. git
// takes no optional locks, so not even `git status` writes into the repository; it is told not to
// run the repository's file-watcher hook, its hooks, a pager, an external diff or a text converter,
// not to look into submodules, and not to fetch what a partial clone has left out, which would run
// whatever the repository names as the way to its remote. A repository whose own settings name a
// filter, or say it is a partial clone, is not read at all. The machine's own filters (git-lfs is
// the usual one) are switched off for the read too, since such a filter takes its orders from the
// repository's settings; a file under one that was touched and not changed can then count as
// changed. A folder that is not there, is in no repository, or that git says nothing whole about
// gives no facts and no error.

export const NAMES = 8;                              // changed files named; the rest are counted
export const ROWS = 400;                             // rows of git's status read; a folder with more says "at least"
export const FACTS_WAIT = 15000;                     // ms a folder is given to answer, the way to its machine included

// Run by sh with the folder as its first argument. It holds no quote of its own.
export const FACTS = `cd -- "$1" 2>/dev/null || exit 0
g() { LC_ALL=C GIT_OPTIONAL_LOCKS=0 GIT_TERMINAL_PROMPT=0 GIT_NO_LAZY_FETCH=1 git --no-pager --no-optional-locks -c core.fsmonitor=false -c core.hooksPath=/dev/null -c core.quotepath=off "$@" 2>/dev/null; }
[ "$(g rev-parse --is-inside-work-tree)" = true ] || exit 0
own=$(g config --show-scope --includes --get-regexp "^(filter[.].*[.](clean|smudge|process)|extensions[.]partialclone|remote[.].*[.](promisor|partialclonefilter))$") || [ $? = 1 ] || exit 0
printf "%s\\n" "$own" | grep -Eq "^(local|worktree)" && exit 0
set -f; set --; IFS="
"
for name in $(g config --includes --name-only --get-regexp "^filter[.].*[.](clean|smudge|process)$" | sed -E "s/^filter[.](.*)[.][a-z]+$/\\\\1/" | sort -u); do
  case $name in *=*) exit 0;; esac
  set -- "$@" -c "filter.$name.clean=" -c "filter.$name.smudge=" -c "filter.$name.process=" -c "filter.$name.required=false"
done
echo "--status"; g "$@" status --porcelain=v1 --branch --untracked-files=normal --ignore-submodules=all | head -n ${ROWS + 2}
echo "--stat"; g "$@" diff --no-ext-diff --no-textconv --ignore-submodules=all --shortstat HEAD
echo "--end"
`;

// The command that runs the script: sh reads it from its standard input, and the folder, already
// quoted as one word (advice.mjs, placeOf), is its first argument.
export const factsCommand = (place) => 'sh -s -- ' + place;

const tidy = (words, most) => String(words ?? '').replace(/[\x00-\x1f\x7f]+/g, ' ').trim().slice(0, most);

// What the script printed, as { branch, ahead, files, names, added, removed, atLeast }: the branch
// ('' with none checked out), the commits on it not pushed, how many files are changed or new,
// the first few by name, and the lines in and out against the last commit. Null when there is
// nothing whole to say. Every word in it is the repository's own, so the page shows it as text.
export function factsOf(said) {
  const parts = {};
  let at = null;
  for (const row of String(said ?? '').split('\n')) {
    const mark = row.match(/^--(status|stat|end)$/);
    if (mark) parts[at = mark[1]] ??= [];
    else if (at) parts[at].push(row);
  }
  if (!('end' in parts) || !parts.status) return null;
  const status = parts.status.filter((row) => row.trim());
  const head = status.find((row) => row.startsWith('## '));
  if (!head) return null;
  const named = head.match(/^## (?:No commits yet on )?(.+?)(?:\.\.\.\S+)?(?: \[(.+)\])?$/);
  // git puts a name with a space or a quote in it in double quotes, and a renamed file after its old name.
  const bare = (name) => (/^".*"$/.test(name) ? name.slice(1, -1).replace(/\\(["\\])/g, '$1') : name);
  const rows = status.filter((row) => !row.startsWith('## ') && !row.startsWith('!! '));
  const names = rows.slice(0, ROWS).map((row) => tidy(bare(row.slice(3).replace(/^.* -> /, '')), 200));
  const count = (word) => Number((parts.stat ?? []).join(' ').match(new RegExp('(\\d+) ' + word))?.[1] ?? 0);
  return {
    branch: !named || /^HEAD \(no branch\)/.test(named[1]) ? '' : tidy(named[1], 120),
    ahead: Number(named?.[2]?.match(/ahead (\d+)/)?.[1] ?? 0),
    files: names.length,
    names: names.slice(0, NAMES),
    added: count('insertion'),
    removed: count('deletion'),
    ...(rows.length > ROWS && { atLeast: true }),
  };
}
