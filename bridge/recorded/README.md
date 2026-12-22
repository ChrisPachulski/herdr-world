# What Herdr was checked against

`bridge/herdr.mjs` speaks to two Herdrs. This folder holds what each was checked against, and says plainly which of the two was a real program and which was a document.

## The terminal Herdr, 0.9.5: the released binary

`herdr-0.9.5.json` is what the released Herdr 0.9.5 binary printed for each call the bridge makes, recorded on 2026-12-22 on Linux x86_64 from `https://github.com/herdrdev/herdr/releases/download/v0.9.5/herdr-linux-x86_64` (sha256 `14d9e8bc8b4a9e0118d77c32266f76d461f09b40342eb23752960bd89f59929d`, the one Herdr publishes in `distribution/latest.json`). Thirty calls: the sixteen the bridge makes, some twice, and five that fail. The only change made to the output is that the scratch home's path is written `<home>`.

The workspace, the agent and its question in it are made up: the agent is `tests/standin/claude`, a shell script that draws a permission prompt the way Claude Code does and writes down the keys it gets. Herdr itself listed that script as a `claude` agent and read its screen as `blocked`, which is also the evidence that the demo fleet's screens (`bridge/demo.mjs`, drawn the same way) are ones Herdr's own detector takes for a waiting agent.

To record a release again, or another one:

```sh
node bridge/recorded/record.mjs <a released herdr binary>
```

`bridge/herdr.test.mjs` replays the file: the adapter has to word every call exactly as it was recorded, and read every answer. `bridge/herdr.real.test.mjs` goes further and needs no recording: with `HERDR_REAL_BIN` set to a released binary it starts that Herdr and runs the adapter, and then the whole bridge, against it. CI does that on Linux and macOS.

Not recorded: `herdr --machine <label> ...` against a second machine (there was one machine; only the error for a machine that is not saved is in the file), and `herdr machine list --json` with machines in it (the list was empty, so the fields the bridge reads from an entry, `label`, `enabled` and `target`, are as the owner's own fleet gives them, not as recorded here).

## herdr-core, 0.1.23: its published schema, not a program

`herdr-core-0.1.23.openrpc.json` is herdr-core's own description of its API, copied unchanged from `schema/released.openrpc.json` in [herdrdev/herdr-core](https://github.com/herdrdev/herdr-core) at commit `cd340397dc6d38fd2883e702262e0a8ed70a1b93` (2026-12-22). It is under the Apache License 2.0, as herdr-core is; herdr-world's MIT licence does not cover it.

No released `hc` was run. herdr-core's releases are published on `releases.herdr.dev` only, not as GitHub release files, and the machine this was written on could not reach that host. So for herdr-core the adapter is checked against the document and nothing else:

- every request it makes is held to the document's parameters for that method, and every answer the tests' stand-in core gives is held to the document's result type (`tests/standin/core.mjs`, `tests/standin/schema.mjs`);
- the way terminals are read as spaces and tabs follows the desktop app's own account of its labels (`herdr.space`, `herdr.tab`, `herdr.seen`) in herdr-app's `defaults/AGENTS.md` and `docs/labels.md`, and of its `herdr-app` document in `src/mirror.rs`, at commit `3178841720b12451d9a09e21ec2a09a6b5279776`;
- how `hc connect` carries the API (JSON-RPC 2.0, a message a line) is from herdr-core's `schema/README.md`, and is run for real only against `tests/standin/hc.mjs`.

What that leaves unknown until it is run against a real `hc`: whether `hc connect` answers a single request and exits cleanly when the bridge lets go of it; how long a `terminal.keys` call takes (the document says it waits for about three seconds of quiet first); and anything the document does not say. The bridge fails loudly rather than guess: a core of another protocol generation, one that lacks a method the bridge needs, or an answer that is not in the document's shape is an error at start-up or on the first read, and nothing is sent to it.
