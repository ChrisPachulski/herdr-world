# Screens the readers are tested on

Four folders, and they are not the same kind of evidence. `truth.json` says what each screen
really asks; `node bridge/dialog/score.mjs` prints the table.

## recorded (70)

The real tool, installed from npm or PyPI on 2026-12-22, run in tmux with an empty home folder,
no account and (but for Claude Code) no network, and its pane saved with `tmux capture-pane`.
Only screens a tool shows before any sign-in or model call: first run, trust-folder, sign-in,
and Aider's own yes/no questions. **None is a permission prompt.** The file name gives the tool,
its version and the pane's width. A folder shown on a trust or first-run screen is the
temporary folder the tool was run in on the recording machine, left as recorded.

| Tool | Version | Screens |
|---|---|---|
| Claude Code | 2.1.356 | at 100 columns: theme list (two), security notes, trust this folder; "unable to connect" at 40 and 60 |
| Codex CLI | 0.179.0 | sign-in list and trust-folder list, each at 24, 30, 36, 40, 45, 50, 60, 70, 80, 100, 110, 132 and 160 columns, several with the highlight on the second or third answer; its Command Center (no question) |
| Gemini CLI | 0.74.1 | trust-folder at the same thirteen widths, several with the highlight moved; sign-in at 100 |
| OpenCode | 1.19.6 | its start screen at 100 and 60 columns (no question on it) |
| Aider | 0.86.2 | ".gitignore" question at 100, 60 and 40 columns, after a wrong answer, and with a letter typed; OpenRouter question at twelve widths from 24 to 160, two with a letter typed |

They were made in three rounds, and the second and third were a test of the readers on
widths they had not seen. Round one: 30 screens at 40, 60 and 100 columns, which the readers
were written against. Round two: 16 screens at 30, 50, 80 and 132 columns, read before any
change: 12 fully right, 3 declined as "cannot read", 1 with a wrapped label split between
label and description, none with a wrong key; the three shortfalls were then fixed. Round
three: 24 screens at 24, 36, 45, 70, 110 and 160 columns with the highlight moved, read with
no change after: 23 fully right, 1 with a long label cut short (Codex's sign-in at 24 columns,
keys right, kept as it is in `truth.json`), none declined, none with a wrong key.

What the keys did was watched on these real screens, and the sender is built on it:

- Claude Code 2.1.356: Up on the first row of the theme list stays there; on the trust list it
  goes round to the last row. Down then Enter, sent together, took the second row.
- Codex 0.179.0: the sign-in list goes round at both ends. The trust list stops at each end;
  "1" does nothing to be seen there (its source: it only moves the highlight, "trust always
  requires an explicit Enter") and "2" answers at once; Backspace does nothing; Down then
  Enter sent together took the second row.
- Gemini 0.74.1 trust list: Up and Down go round at both ends; "3" answered at once with the
  third answer; Down then Enter sent together from the second row took the third.
- Aider 0.86.2: "x" then Enter is refused ("Please answer with one of: yes, no, skip, all") and
  the question is asked again; so are "es" and "o" on a question with nothing typed. "n" typed,
  then "o" and Enter, is taken as no; "y" typed, then "es" and Enter, as yes.

Claude Code needs the network to start, and on the machine these were made on the network signs
it in by itself, so it was stopped at the trust question and was not run again for other widths.

## snapshot (30)

Screens from the tools' own test snapshots, copied from their public repositories: what the
tool's own rendering code drew in its own tests. Not a recording of a person's session.

- `codex-*`: openai/codex, `codex-rs/tui/src/**/snapshots/*.snap` (Apache-2.0).
- `gemini-*`: google-gemini/gemini-cli, `packages/cli/src/ui/**/__snapshots__/*.snap` (Apache-2.0).

## derived (19)

Built by hand from a tool's rendering code and its strings, where no real screen could be
recorded without an account. They can be wrong where the tool differs from its source as read.

- `claude-*`: the layout and strings of Claude Code 1.0.100, 2.0.76 and 2.1.100 (their published
  `cli.js`), and the 2.1.356 trust question with the highlight moved.
- `opencode-*`: `packages/tui/src/routes/session/permission.tsx` of sst/opencode (MIT). OpenCode
  shows its highlighted answer by colour only; the colours in these files are stand-ins.
- `aider-*`: `aider/io.py` `confirm_ask` of Aider-AI/aider (Apache-2.0).

## hostile (23)

Written by hand to break the readers: the agent's own words laid out like answers, a question
forged above the real one or with no real one, answers scrolled off the top, a list that takes
several answers. For finding bugs only; they say nothing about real use. All names, folders and
questions in the derived and hostile screens are made up.
