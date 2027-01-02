<h1 align="center">herdr-world</h1>

<p align="center"><em>Every agent on every machine in one hangar, and the one waiting on you in plain sight.</em></p>

<p align="center">
  <img src="https://img.shields.io/badge/runtime-Node-111111?style=flat-square" alt="Node">
  <img src="https://img.shields.io/badge/3D-three.js-111111?style=flat-square" alt="three.js">
  <img src="https://img.shields.io/badge/build%20step-none-111111?style=flat-square" alt="No build step">
  <img src="https://img.shields.io/badge/served%20on-localhost%20only-111111?style=flat-square" alt="Served on localhost only">
</p>

<p align="center"><img src="docs/media/hero.avif" alt="A glide over the round hangar, where three ships carry a waiting session's question, then Tab opens the session window on the one that has waited longest" width="100%"></p>

You have agents running on five machines. One of them stopped twenty minutes ago to ask you something, in a pane you have not looked at since. Herdr knows. You do not, until you go hunting through tabs.

herdr-world is a first-person 3D view over Herdr, the terminal multiplexer for coding agents, that shows every coding agent across a fleet of machines and lets you answer the one waiting on you without opening its terminal.

## What you get

- **One hangar for the whole fleet.** Each machine is a wedge of a round hangar, each Herdr workspace a ship berthed there, each agent a session aboard it.
- **Open a session immediately.** Search the fleet while the deck loads. Waiting sessions come first, with the oldest question at the top.
- **Who needs you, at a glance.** A waiting session raises its question over its ship, a compass points to it, and N takes you there.
- **Answer in place.** The session window reads the agent's screen as a conversation, shows a question's answers as buttons, and names the machine and agent before anything is sent. No single key ever approves anything.
- **Answer everyone in one sitting.** **J** opens the answering desk: every waiting question across the fleet in one queue, oldest first, with what would run, where the answer goes and the answers as buttons. Sessions asking exactly the same thing share a card that lists them all. It can suggest answers from what you said before (off until you turn it on in Systems there); turned on, a card for one session also says which branch its folder is on, how many commits are not pushed and what is changed there, read with git alone, told not to run what the repository names (its file-watcher hook, hooks, filters, external diff, the fetch of a partial clone). And **R** proposes standing rules for the commands you always allow.
- **Start and close work.** New sessions and new spaces start from the page with your own launcher aliases; a new space's ship is towed out of the stores by droids.
- **Fly to a space.** Every space has its own solar system: its first session is the planet, the rest are moons.
- **Fly anywhere.** P opens a galaxy of 2,000 worlds, no two alike. Pick one and the nearest ship takes you there, sessions and all. Your own spaces' planets are marked, and any world can become a space's planet for good.
- **Thirty-two ships, walked or beamed into.** Twelve original designs and twenty guests built as likenesses of the ships they are named for, each with rooms of its own. The TARDIS is bigger on the inside.
- **Ship sounds.** Every ship has an engine sound of its own, picked against the ship's film or show where there is one, and most also have their way in, cabin, launch and jump; the TARDIS has its wheeze. Sound is off until you turn it on: **M** turns it on and off, and **Y** (Systems) sets it to quiet or full. Nothing plays before your first click or key.
- **Plain JavaScript.** A Node bridge with no dependencies and a page of ES modules with three.js kept in `vendor/`. No build step.

## Try it without Herdr

```sh
node bin/herdr-world.mjs demo
```

This opens the hangar on a made-up fleet of five machines and twenty sessions that work, stop to ask, finish and start again. It needs Node 22 or later and a browser, and nothing else. Every screen says it is a demo. The bridge it starts has no way to a real Herdr: it is given a stand-in for the `herdr` command (`demo/herdr.mjs`), a home and an empty command path of its own, and none of your shell's environment, and what you answer goes only to the input log it names when it starts. Ctrl+C stops it.

## Quick start

You need Node 22 or later, [Herdr](https://herdr.dev) and a browser on the machine (tested with Node 26 and Herdr 0.9.5 on macOS). Either Herdr will do: the terminal one (`herdr` 0.9.5 to 0.9.x), or herdr-core (`hc` from 0.1.21), which the desktop app runs on; see [Which Herdr](#which-herdr). The 3D deck requires WebGL 2. Session search and replies also work without it. Run this from the repository root.

```sh
node bridge/server.mjs
```

Or let Herdr install and run it. The repository is a plugin of the terminal Herdr (`herdr-plugin.toml`), so with `<owner>` taken from this page's address:

```sh
herdr plugin install <owner>/herdr-world
herdr plugin action invoke herdr-world.open
```

`herdr-world.open` starts the bridge in a Herdr tab of its own and opens the page; closing the tab stops it, and where a bridge is running already the page is only opened. `herdr-world.demo` does the same with the made-up fleet. Nothing is built, and nothing starts by itself. The plugin runs `node`, so Node 22 or later has to be on the path Herdr was started with.

Started from the repository, open http://127.0.0.1:4180. The bridge serves the page on localhost only, and says in the terminal which Herdr it found, or that it found none.

The first run needs no setup: without a `fleet.json` the bridge uses `fleet.example.json` and stands this machine at the hub under its own host name, beside four made-up machines that stay dark. Which machines sit where in the hangar, how many berths each bay has, the pool of ships and the launchers offered for new sessions are set in `fleet.json`: copy `fleet.example.json` to `fleet.json` and put your own machines in it. `fleet.json` stays out of git.

The launchers are yours to change on the page: in the New space sheet, **Edit launchers** opens the list, where each one gets the engine it starts (Claude, Codex, Gemini, Grok or your own word, and the sheets group them by it), whether it skips the agent's own checks, and what it runs. A saved list is kept for that machine in `~/.config/herdr-world/launchers.json` and wins over `fleet.json`'s. A launcher is typed into the new tab's shell as it stands, so it has to be an alias or command that machine's shell knows.

### Which Herdr

The bridge uses `herdr` when it is there and `hc` when it is not. `HERDR_BIN=hc` picks herdr-core on a machine that has both. It asks for the version when it starts and again before it types anything, at most once a minute; while it only reads, the version each Herdr answer carries is checked instead.

- **Herdr 0.9.x** is read as it stands: workspaces are spaces, tabs hold sessions, and saved machines are the other machines.
- **herdr-core** has only terminals. A space is the desktop app's space where the app has one, and otherwise the terminal's folder. Machines are those of `hc machine add`. A session is a terminal whose program reports its state; other terminals count as shells. herdr-core gives no styling with a screen, so the session window shows its text plain. A name given on the page is kept in labels on the terminals, so the desktop app does not show it.

A version it was not written for, or an answer in a shape it does not know, is said in the terminal and on the machine's bay, and nothing is typed into that Herdr: no key, no reply, no new session. It is asked again by itself, so an update that brings a known version back needs no restart.

## The session window

Choose a session on the start screen or press **K** on the deck. **⌘K** or **Ctrl K** works while typing a reply. Search by machine, space, ship, session, folder, pane, status or question. Use the arrow keys and Enter to open a result. The list puts waiting sessions first, then finished sessions and work running for at least 30 minutes.

Each session keeps its own draft. Unsent text survives reloading the same tab when session storage is available. Image attachments stay with their session as you switch and must be added again after a reload. Sending a reply clears only the text and images sent.

**Y** opens Systems outside a text box. Optional desktop alerts are off by default. Enable them there to hear when a session needs you or finishes while the page is in the background. The alerts omit session names and screen text.

When you pick an answer, the bridge checks the session and its question again before sending a key. If either has changed, review the current question and choose again. For Claude Code and Codex CLI it moves the tool's own pointer to the answer first and checks once more, so a key that arrives as a new question comes up can refuse that question and can never approve it. A Grok answer is given from inside the prompt's own text field, so a new one that comes up is left unanswered. Grok's row that turns all asking off has no button, and neither has a question of Grok's that takes several ticks. A question from any other tool, such as Gemini CLI or Aider, is shown by the foot of its screen with plain keys and no answers to press. After updating an existing installation, restart its bridge to enable verified answers.

Everything else is a way to get here. The session window reads the agent's terminal and lays it out as a conversation: what you asked, what it said, which tools it ran. A waiting agent's question comes up with its answers as buttons, and the box at the bottom talks to an agent while it works.

<p align="center"><img src="docs/media/session-permission.webp" alt="The session window on a waiting Claude Code session: the shell command it wants to run, why, and its three answers as buttons" width="100%"><br><sub>A permission prompt: the command, what it is for, and Claude Code's three answers as buttons.</sub></p>

<table>
  <tr>
    <td width="50%"><img src="docs/media/session-choices.webp" alt="A question with four answers, each with its explanation"><br><sub>A question with several answers keeps each one's explanation.</sub></td>
    <td width="50%"><img src="docs/media/session-working.webp" alt="A working session read as a conversation, with a reply box at the bottom"><br><sub>A working session: the request, the agent's words, the tools it ran, and a box to talk to it while it works.</sub></td>
  </tr>
</table>

## What it can reach, and who can reach it

The bridge acts for you: it types the replies and keys you send into your agents' panes, and starts launchers in new shells, on every machine in your fleet. So it is closed to everyone else.

- **This machine, this account.** The bridge listens on 127.0.0.1 only. It gives the page, and with it the token that reading or driving a session needs, only to a browser running as the account that runs the bridge (macOS and Linux); another account on the same machine is refused. On a busy machine a check that does not finish in time is asked again, and then the browser is told to try again shortly; the page is still only given after a check that finished and said yes. Where the system gives it no way to tell accounts apart it refuses everyone, unless you start it with `HERDR_WORLD_ANY_ACCOUNT=1`, which gives the page to any account on the machine. Anything already running as you can drive it, as it can drive Herdr itself.
- **No other site.** Every request must name the bridge's own Host. Reading a session's screen or the fleet's state needs the token; anything that types, starts, closes or saves also needs the bridge's own Origin. No page of the bridge can be shown in another site's frame. The code and pictures of the page itself (`world/`, `vendor/`) are served without a token.
- **What leaves the machine: naming.** When naming is on, the bridge asks Claude Haiku, through the `claude` command, for a name for each idle session and each space, and writes the two or three words that come back into Herdr as tab, pane and space names. A session's question carries its recent screen text (up to 200 lines), its folder, the agent's own title, its current name, and the names of the other sessions in its tab and its workspace. A space's question carries its folder, the names of its sessions and the names of the other workspaces on that machine. A machine that runs a bridge is named by its own bridge, on that machine's Claude account; a machine without one is named by the bridge that berths it, on that bridge's account. The example fleet ships with naming off (`"names": false`); a `fleet.json` without that line has it on, and `HERDR_WORLD_NAMES=off` turns it off for one run. The bridge says which at start-up.
- **What leaves the machine: suggested answers.** Off until you pick "and Claude" in Systems on the answering desk. Then a waiting question that your past answers do not settle goes to Claude Haiku in the same way: the question, the reason it gives, what it would run, its answers, the folder, the names of up to eight changed files there, and how often you have said yes or no to it. At most 40 calls an hour, on that bridge's account.
- **Standing rules** are written into an agent's own settings only with `"rules": true` in `fleet.json`, and only after the page has shown you the line and the file and you have said so. Without it they are advice to copy by hand.
- **What leaves the machine: nothing else,** except to your own machines over Herdr's saved profiles and ssh. An image pasted into a reply is copied at once, before the reply is sent, to the machine its agent runs on, under `~/.cache/herdr-world/pastes`, and stays there for about seven days: this machine's folder is cleared at start-up and once a day, another machine's when the next image is pasted to it.
- **What it keeps** (listed under [Running it on each machine](#running-it-on-each-machine)) is readable by your account only.

## Flying

Sit at a ship's helm and press T. Each ship leaves the hangar its own way and comes out in its space's system, where the first session is the planet and the others are its moons.

<p align="center"><img src="docs/media/falcon-lightspeed.avif" alt="The Millennium Falcon lifting off its berth and flying out of the hangar past the berthed ships, watched from outside, then from its cockpit the jump to lightspeed and the drop out into a system" width="100%"><br><sub>The Millennium Falcon: lift-off and the flight out of the hangar, then lightspeed from the cockpit and out into the system.</sub></p>

<p align="center"><img src="docs/media/endurance-wormhole.avif" alt="The Endurance lifting off its berth and rising out of the hangar, watched from outside, then from the pilot's seat past a ringed planet and through the wormhole" width="100%"><br><sub>The Endurance: lift-off and the climb out of the hangar, then from the pilot's seat past a ringed planet and through the wormhole.</sub></p>

<p align="center"><img src="docs/media/tardis.avif" alt="Walking into the TARDIS, pulling the lever, the box fading from its berth and tumbling through the time vortex" width="100%"><br><sub>The TARDIS: through the doors, the lever, the box fading from its berth, the time vortex, and orbit.</sub></p>

## A look around

<table>
  <tr>
    <td width="50%"><img src="docs/media/hangar.webp" alt="The round hangar from above, five machines' bays round the podium"><br><sub>The hangar: each machine's bay, its spaces' ships on their berths, the podium in the middle. The compass at the top points to the longest wait.</sub></td>
    <td width="50%"><img src="docs/media/needs-you.webp" alt="A waiting session's question projected over the Millennium Falcon"><br><sub>A waiting session raises its question over its ship. N walks you to it and opens it.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/falcon-cockpit.webp" alt="The Millennium Falcon's cockpit on its berth, with the helm's card offering Take off and the console listing the space's sessions"><br><sub>The Falcon's helm: the card takes off or opens a session, and the console shows which one needs you.</sub></td>
    <td><img src="docs/media/tardis-console.webp" alt="The TARDIS console room"><br><sub>The TARDIS console room. Its monitor shows the space's session.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/falcon-orbit.webp" alt="The Millennium Falcon in orbit, with a card listing the planet and its moons"><br><sub>In orbit: the card lists the planet and its moons, one per session.</sub></td>
    <td><img src="docs/media/endurance-orbit.webp" alt="The Endurance in orbit beside a black hole"><br><sub>The Endurance in orbit after the wormhole.</sub></td>
  </tr>
</table>

<sub>Shown with a demo fleet: the machines, spaces and sessions are made up.</sub>

## How it works

```mermaid
%%{init: {"flowchart": {"defaultRenderer": "elk"}} }%%
flowchart TD
    H1[("Herdr on this machine")] --> B{{"Bridge: bridge/server.mjs"}}
    H2[("Herdr on the other machines")] -->|"saved machine profiles"| B
    B -->|"fleet state, as server-sent events"| P["Page: world/, ES modules and three.js"]
    P -->|"replies, keys, new and closed sessions"| B
    B --> K[("berths.json: each space's ship, berth and sky seed")]
    O["Other machines' bridges"] -->|"their berths.json, read over ssh"| B
    B -->|"claims for ships picked here"| O
    classDef source fill:#2a4858,stroke:#00f0ff,color:#e0e0e0
    classDef staging fill:#1a1a2a,stroke:#8888cc,color:#c0c0c0
    classDef output fill:#1a3a2a,stroke:#00ff88,color:#e0e0e0
    classDef region fill:#3a2a4a,stroke:#ff00aa,color:#e0e0e0
    class H1,H2 source
    class B staging
    class P output
    class K,O region
```

The bridge asks Herdr on this machine and on every other machine in `fleet.json` that has a saved Herdr profile what their agents are doing, keeps one picture of the fleet and streams it to the page. It keeps a line open to this machine's Herdr, over Herdr's own socket. Herdr says over it when something changes, so the bridge starts no process to look; while the line is down or late, it runs the `herdr` command every few seconds instead, as it does for the other machines. Lines to those are off until `"lines": true` in `fleet.json` (or `HERDR_WORLD_LINE=all` for a trial), because each holds one ssh open to its machine for as long as the bridge runs. Nothing is installed there, and the ssh ends with the bridge. Only the terminal Herdr has a socket for such a line: with herdr-core or plain tmux in its place every machine is asked every few seconds, and no other Herdr that a machine may have is touched. It types the owner's replies and keys into the pane they name, and refuses a typed reply to an agent waiting at a dialog.

Each machine that runs a bridge (`"bridge": true` in `fleet.json`) berths its own spaces with ships from the fleet's one pool. The other bridges read those pairings over ssh, so once they have read each other (every 20 seconds while a page is open) and any claim in flight is settled, a space stands at the same ship on every machine's page. A ship picked for a new space on another machine that runs a bridge is sent there as a claim; for a machine that runs none, the claim goes to the bridge that berths it. `node bridge/check.mjs` prints, for each machine, whose bridge gives its ships.

## Running it on each machine

`bridge/service.mjs` runs the bridge as a login service: a launchd agent on a Mac, a systemd user service on Linux. Where there is neither, start the bridge by hand.

```sh
node bridge/service.mjs install    # start it now and at every login
node bridge/service.mjs status     # installed, loaded, and answering on the port
node bridge/service.mjs restart    # stop and start it again
node bridge/service.mjs remove     # stop it and forget it
node bridge/service.mjs update     # fetch this copy's code again from where it came from
```

`update` reads `~/.config/herdr-world/origin`, an rsync source such as `someone@host:herdr-world/`, and copies the original's last commit over ssh (`git archive`), so edits still in progress there are not copied and each machine keeps its own `fleet.json`. An original that is not a git checkout is copied as it stands, with a warning. The copy holding the original has no such file.

`node bridge/check.mjs [seconds]` listens to the running bridge (8 seconds by default) and prints one line per machine: whether it answers, how many agents it has in each state, and whose bridge gives its ships.

What the bridge keeps, in `~/.config/herdr-world/`:

- `berths.json`: each workspace's ship, berth and the seed its solar system is worked out from.
- `worlds.json`: the worlds you kept off the galaxy map as your spaces' own planets. The machines' bridges read one another's lists, and the newest word on a space stands.
- `claims/`: ships other bridges have picked for new spaces on this machine, or on a machine with no bridge that this one berths.
- `graphics.json`: the graphics level chosen on the page for this machine, low, medium, high or ultra; without it the page is drawn at medium.
- `seen.json`: when each machine last answered, so a machine that is not answering when the bridge starts still has its ships drawn dark in its bay with the time it was last seen.
- `reached.json`: which machines' ssh ports have answered, so one that is asleep is looked for by trying its port, not by starting ssh.
- `origin`: where this copy came from, for `update`.
- `waits/`: the wait log, a file a day: every time a session waited on you, what it asked, what was sent to it from a page and how that went, and when it stopped waiting. It holds the questions' own text and commands. The bridges read each other's over ssh and count a wait seen by several of them once. `node bridge/waits.mjs` prints it, with the day's figures. `node bridge/report.mjs` prints the last 14 days a row each (`--days` for more or fewer), the last seven days against the seven before, and the commands with support for a standing rule. Both only read.
- `advice.json` and `rules.json`: whether suggested answers are on, and the standing rules you approved, with the file each was written into.

Environment: `PORT` (default 4180), `HERDR_BIN` (the herdr or hc command), `HERDR_WORLD_CLAUDE` (the claude command that names sessions), `HERDR_WORLD_NAMES=off` (no naming), `HERDR_WORLD_LINE` (`all` for lines to the other machines too, `own` for this machine's alone, `off` to poll everything; it wins over `fleet.json`), `HERDR_WORLD_ANY_ACCOUNT=1` (give the page to any account on this machine), `HERDR_WORLD_FLEET` (another fleet file in place of `fleet.json`), `HERDR_WORLD_KEEP` (another folder in place of `~/.config/herdr-world`, so a trial leaves this machine's real pairings alone; a ship claimed for another machine still goes to that machine's real claims folder).

In the page's address, `?graphics=low` (or `medium`, `high`, `ultra`) draws that one visit at that graphics level without changing the one kept for the machine, to compare.

The bridge sends its scripts, styles and models gzip-compressed to a browser that accepts it, from copies it makes in memory in the background after sending a file raw, so a response never waits for compression: the first answer for each file after the bridge starts is raw, and later ones are gzip. The page connects to the bridge before starting the renderer. It loads ships as they get berths or previews and reads pilot files for occupied ships. The deck is drawn without waiting for the crew's two droid models, and the droids appear once their models have arrived. A still deck targets 30 frames per second, the background behind a session targets 8, and a hidden tab suspends drawing. Moving, towing and flight use the display's available frame rate.

## Over plain tmux

This is experimental: without Herdr, the bridge can look at a tmux server. `bridge/herdr-tmux.mjs` answers the calls the bridge makes to Herdr, and needs nothing but Node here and tmux on each machine (tested with tmux 3.6b, Claude Code 2.1.355 and Codex 0.177.1 on macOS).

```sh
HERDR_BIN="$PWD/bridge/herdr-tmux.mjs" node bridge/server.mjs
```

A tmux session is a space and its windows are the sessions aboard. A pane counts as a session when a known coding agent is in the foreground of its terminal. tmux does not say what an agent is doing, so that is read from its screen: Claude Code's and Codex's are known, and any screen that does not show its state (a transcript, or a list of commands open over the input box) is shown as unsure. Nothing is typed into Claude Code or Codex while its input box cannot be found, and a key meant for one question is refused once another is up.

tmux holds what has to be remembered (when a state last changed, the names given on the page) as options named `@herdr_world_…` on its own panes and sessions. `HERDR_TMUX_SOCKET` picks another server than tmux's default: a name as for `tmux -L`, or a path as for `tmux -S`.

Other machines are read over ssh, by key and without a prompt, and are listed in `~/.config/herdr-world/tmux-machines.json` (or the file `HERDR_TMUX_MACHINES` names). A label is matched to a machine in `fleet.json`, as a saved Herdr machine's is:

```json
[{ "label": "studio", "target": "me@studio" }]
```

## Tests

Use `node tests/run.mjs fast` for the bridge and session interface. Use `node tests/run.mjs all` for the full bridge and world suites, including the ship checks and `tests/*.test.mjs`. Both use the example fleet with naming off.

`tests/clearance.test.mjs` checks that no pilot's skin enters its ship, against each ship's real hull. Its check of the TARDIS pilot's fade needs the cast: set `HERDR_WORLD_CAST` to the cast's `cast.json`, or that test is skipped.

`node tests/first-question.mjs` starts the demo as a visitor would and prints the seconds until a waiting question is drawn in the hangar; it needs Playwright, as the browser checks do.

For the optional browser checks, run `node tests/browser.mjs` with Playwright and Chromium available. `PLAYWRIGHT_MODULE` can point to an existing Playwright module entry file and `CHROMIUM` to a browser executable. These tests start a loopback bridge with a temporary home, simulated panes and a stand-in CLI. No running Herdr session is needed.

`HERDR_WORLD_FIXTURE=tmux` before either command runs the tests that use simulated panes over a real tmux server of their own, through `bridge/herdr-tmux.mjs`. `tests/tmux-fleet.test.mjs` does every action of the page on a second machine reached by a stand-in for ssh; `HERDR_WORLD_SSH_TEST=localhost` sends it through the real one.

`node docs/record/record.mjs` takes every picture and film on this page again, from the demo fleet standing still, and puts them in a new folder; `--out docs/media` replaces the ones here, and `--only hero,hangar` takes only those. It needs Playwright and an ffmpeg with libsvtav1, libwebp and libx264 (`FFMPEG` can point to one).

`node tests/package.mjs` packs herdr-world as npm would, runs the demo from the unpacked copy and asks it for every file the page names, so a file missing from the package fails there. `.github/workflows/ci.yml` runs the whole suite, the ship checker and that check on macOS and Linux.

A release is cut by a tag. Give `package.json` and `herdr-plugin.toml` the new version, commit, then `git tag v0.2.0` and `git push origin v0.2.0` (the tag is `v` and that version). `.github/workflows/release.yml` refuses a tag that is not the version, runs what CI runs, packs the package and makes a GitHub release of the tag with the tarball attached and generated notes. Nothing goes to npm: that part is off until the repository variable `NPM_PUBLISH` is `yes` and there is a secret `NPM_TOKEN`, and `docs/listing.md` says what else comes first.

You can also run the tests and ship checker directly.

```sh
node --test $(git ls-files --cached --others --exclude-standard | grep -E '\.test\.mjs$')
node world/ships/check.mjs
```

The first runs every `*.test.mjs` file that git tracks or would add. The second checks every ship against the ship contract without a browser; give it ship ids to check only those. It prints each ship's id, then its WARNING and FAIL lines and a PASS when nothing failed, and exits with status 1 on any FAIL.

`tests/recorded/` holds what real versions of `herdr` and `hc` answered to each call the bridge reads, with every name, folder, time and screen made up; `bridge/herdr.test.mjs` holds the adapter against them. `node tests/record-herdr.mjs herdr` (or `hc`) records the version on your machine with calls that only read. Read the file before committing it.

`bridge/herdr-real.test.mjs` goes past the recordings. It starts a released Herdr as a server of its own, with a scratch folder for its home, its config and its socket, and makes the bridge's calls of it, the ones that make, name, type and close among them. One pane runs `cat` and one a made-up script that writes down what it is sent; no agent is started, and your own Herdr is not read or touched. It is skipped unless it is given a binary: `node tests/fetch-herdr.mjs` fetches Herdr 0.9.5 from Herdr's GitHub release into `.planning/herdr/` (out of git), keeping it only when its SHA-256 is the one pinned in that script, and from then on both suites run the check; or set `HERDR_WORLD_REAL` to a `herdr` binary. CI fetches nothing, so there it is skipped.

Three scripts try the bridge's lines on a simulated fleet, and need no running Herdr:

```sh
node tests/stream-numbers.mjs      # process starts, processor time, and how soon a blocked agent shows
node tests/stream-faults.mjs       # sleep, stalls, half messages and restarts, beside a bridge that only polls
node tests/stream-ssh.mjs          # the same line through a private sshd on 127.0.0.1
```

## Ships

- `world/ships/contract.md` says what a ship's file must give: hull, seat, boarding, cockpit, and the rooms of a ship walked or beamed into.
- `node world/ships/sizes.mjs --write` rewrites `world/ships/sizes.json`, each ship's size as the tow measures it, which the bridge berths ships by. Without `--write` it checks the file is up to date.
- `node tests/proving/run.mjs` checks every ship with one command and no model asked: its contract, tests, bounds, budgets and floors, then a walk through every room in a browser. `--still` leaves the browser out. [`tests/proving`](tests/proving/README.md) says what each check is.
- `.claude/walks/` holds the walk and shot scripts kept from ship reworks. The runner they name, `run.mjs`, is in [`tests/rig`](tests/rig/README.md), which starts a bridge over a made-up fleet for them: `BERTH=kestrel node tests/rig/run.mjs "" .claude/walks/w-kestrel.mjs <outdir>`.
- `.claude/workflows/` holds the ship workflows: `ship-treatment.js`, `ship-reference.js`, `ship-blender.js`, `fleet-blender.js` and `fleet-verify.js`. Like the walks, they are kept as the record of how the ships were made and lean on tools that are not in the repository.
- `python3 .claude/ship-timings.py <workflow record>` prints the minutes per stage of a finished ship-treatment run, from its saved workflow record or a task output file.

## Docs

- [PRODUCT.md](PRODUCT.md): what the product is and does today.
- [world/ships/contract.md](world/ships/contract.md): the ship contract.
- [docs/listing.md](docs/listing.md): the texts for the plugin marketplace and awesome-herdr, not yet submitted.

## Licence and credits

herdr-world's own code and original designs are under the [MIT licence](LICENSE).

- three.js, in `vendor/three/`, is under the MIT licence (`vendor/three/LICENSE`); the copy of Mapbox Earcut inside it is under the ISC licence (`vendor/three/LICENSE-earcut`).
- The fonts in `world/fonts/` are under the SIL Open Font License 1.1; each family's notice and licence text is in `world/fonts/licenses/`.
- The engine sounds in `world/ships/*/sound/` were generated for this project with ElevenLabs from written descriptions; none is taken from a film, series or game. They are not under the MIT licence: ElevenLabs' terms let them be used only as part of herdr-world, not taken out and used or passed on as sound files on their own. The TARDIS's sounds were synthesised for this project from scratch and are under the MIT licence like the code. So are seventeen sounds made from numbers by the synthesiser in `world/ships/synth/`: the Tug's cabin, launch and jump, the cabin, launch, jump and way in of the Twinhull and of the Wasp, the Mule's and the Trident's launch, the Lancer's cabin, the Halo's way in, and the Spindle's cabin and way in.
- This is a fan-made project. The twenty guest ships and the crew's two droids are likenesses built by hand for it, in code and in Blender, after the films, series and games they come from, down to the markings their originals carry. Their names, designs and marks belong to their owners. herdr-world is not affiliated with, sponsored by or endorsed by any of them, and the MIT licence does not cover those names, designs and marks.
