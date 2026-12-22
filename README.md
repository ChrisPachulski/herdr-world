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
- **Start and close work.** New sessions and new spaces start from the page with your own launcher aliases; a new space's ship is towed out of the stores by droids.
- **Fly to a space.** Every space has its own solar system: its first session is the planet, the rest are moons.
- **Thirty-two ships, walked or beamed into.** Twelve original designs and twenty guests built as likenesses of the ships they are named for, each with rooms of its own. The TARDIS is bigger on the inside.
- **Ship sounds.** Every ship has an engine sound of its own, picked against the ship's film or show where there is one, and most also have their way in, cabin, launch and jump; the TARDIS has its wheeze. Sound is off until you turn it on: **M** turns it on and off, and **Y** (Systems) sets it to quiet or full. Nothing plays before your first click or key.
- **Plain JavaScript.** A Node bridge with no dependencies and a page of ES modules with three.js kept in `vendor/`. No build step.

## Quick start

You need Node, [Herdr](https://herdr.dev) and a browser on the machine (tested with Node 26 and Herdr 0.9.5 on macOS). The 3D deck requires WebGL 2. Session search and replies also work without it. Run this from the repository root.

```sh
node bridge/server.mjs
```

Then open http://127.0.0.1:4180. The bridge serves the page on localhost only, and says in the terminal if Herdr was not found.

If your agents run in tmux and you have no Herdr, the same bridge and page run over a stand-in command: see [Over plain tmux](#over-plain-tmux).

The first run needs no setup: without a `fleet.json` the bridge uses `fleet.example.json` and stands this machine at the hub under its own host name, beside four made-up machines that stay dark. Which machines sit where in the hangar, how many berths each bay has, the pool of ships and the launchers offered for new sessions are set in `fleet.json`: copy `fleet.example.json` to `fleet.json` and put your own machines in it. `fleet.json` stays out of git.

The launchers are yours to change on the page: in the New space sheet, **Edit launchers** opens the list, where each one gets the engine it starts (Claude, Codex, Gemini or your own word, and the sheets group them by it), whether it skips the agent's own checks, and what it runs. A saved list is kept for that machine in `~/.config/herdr-world/launchers.json` and wins over `fleet.json`'s. A launcher is typed into the new tab's shell as it stands, so it has to be an alias or command that machine's shell knows.

## The session window

Choose a session on the start screen or press **K** on the deck. **⌘K** or **Ctrl K** works while typing a reply. Search by machine, space, ship, session, folder, pane, status or question. Use the arrow keys and Enter to open a result. The list puts waiting sessions first, then finished sessions and work running for at least 30 minutes.

Each session keeps its own draft. Unsent text survives reloading the same tab when session storage is available. Image attachments stay with their session as you switch and must be added again after a reload. Sending a reply clears only the text and images sent.

**Y** opens Systems outside a text box. Optional desktop alerts are off by default. Enable them there to hear when a session needs you or finishes while the page is in the background. The alerts omit session names and screen text.

When you pick an answer, the bridge checks the session and its visible terminal again before sending a key. If either has changed, review the current question and choose again. After updating an existing installation, restart its bridge to enable verified answers.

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

The bridge asks Herdr on this machine and on every other machine in `fleet.json` that has a saved Herdr profile what their agents are doing, keeps one picture of the fleet and streams it to the page. It types the owner's replies and keys into the pane they name, and refuses a typed reply to an agent waiting at a dialog.

Each machine that runs a bridge (`"bridge": true` in `fleet.json`) berths its own spaces with ships from the fleet's one pool. The other bridges read those pairings over ssh, so once they have read each other (every 20 seconds while a page is open) and any claim in flight is settled, a space stands at the same ship on every machine's page. A ship picked for a new space on another machine that runs a bridge is sent there as a claim; for a machine that runs none, the claim goes to the bridge that berths it. `node bridge/check.mjs` prints, for each machine, whose bridge gives its ships.

## Over plain tmux

On a machine that has tmux and no Herdr, start the bridge with a stand-in for the `herdr` command:

```sh
HERDR_BIN=bridge/herdr-tmux.mjs node bridge/server.mjs
```

`bridge/herdr-tmux.mjs` answers every call the bridge makes of Herdr, in the shape Herdr answers it, from a tmux server. The bridge and the page are unchanged and do not know the difference. A tmux session is a space, a window is a session's tab, and a pane is a pane. It has no dependencies.

**Which panes hold an agent.** A pane holds an agent when one runs under it: `claude`, `codex`, `gemini`, `opencode` or `aider`, by the name it was started under or the package it runs from. Where that does not find yours (an agent reached through ssh inside the pane, a wrapper of your own), say so on the pane: `tmux set -p @herdr_agent claude`. `tmux set -p @herdr_agent none` says a pane holds none. `tmux set -p @herdr_name "Parser work"` gives a session a name of its own. Every other pane is a shell.

**What each agent is doing** is read from its pane's screen, since tmux does not know. Claude Code's and Codex's screens are read; any other agent is always shown as unsure.

- *Working* is said only when the screen shows the agent's own prompt box with its working line over it. A question takes the prompt box away, so a question is never read as work.
- *Needs you* is a list of answers with the pointer on one of them, where the prompt box was.
- *Finished* is not on any screen: it is an agent that was seen working and is now at its prompt. It stays finished until its pane is the one in front of a terminal attached to tmux, or it starts work again. An agent first seen at its prompt, or one you interrupted, is standing by.
- Anything else is *unsure*: a set-up or log-in screen, a menu you opened, a screen caught half drawn twice running, a shell where the agent was.

**Answering.** Herdr numbers every change of state, and the bridge lets an answer through only if that number and the visible screen are still the ones your page showed. tmux has no such number, so the stand-in keeps one, on disk, that only ever goes up: it moves when an agent's state changes and when the conversation over a waiting question has moved on. It also checks once more at the last moment, which Herdr gives no way to do: a key is pressed at a question only if the screen is still, to the character and the pointer's place, the one the bridge was last shown; Stop is not sent if a question has come up; and a reply is never typed into a question. In each case the page says the session changed and shows it again.

A pane you have scrolled back in tmux (its copy mode) keeps the keys sent to it for itself, so an answer would never reach the agent. The stand-in brings a pane out of copy mode before it types, unless that pane is the one in front of an attached terminal: then nothing is typed and the page is told why.

**What is different from Herdr.**

- Ids like `w3:p2` are the stand-in's own. They are never handed on to another pane, and all of them are new after the tmux server starts again, so a space made again under its old name gets its old ship and sky back, as it does with Herdr.
- tmux allows one session of a name: a second space of the same name gets a number after it, and renaming a space to a name another has is refused. A tmux session that still goes by a number is shown under its folder's name.
- tmux fills in `#{...}` and runs `#(...)` in a name or folder it is given. The stand-in gives it every name and folder as plain text, so a space called `Issue #12` is called that, and nothing in a name is ever run.
- A new space is a detached tmux session started in your home folder. It is 80 columns by 24 lines until you attach to it, as any detached tmux session is.
- When naming is on, the two or three words the bridge gets back are written into tmux as session and window names (`"names": false` in `fleet.json` turns naming off).
- `HERDR_TMUX_SOCKET` (a socket name, as `tmux -L` takes it) or `HERDR_TMUX_SOCKET_PATH` (as `-S`) picks another tmux server than your default one. The stand-in keeps its notes in `~/.config/herdr-world/tmux/` (`HERDR_TMUX_KEEP` for another folder), readable by your account only.

**Other machines** have no saved Herdr profiles to be reached by, so they are listed in `~/.config/herdr-world/tmux/machines.json` and reached over plain ssh:

```json
[{ "label": "studio", "target": "me@studio.local" }]
```

`label` is matched against a machine's `match` words in `fleet.json`, as a saved Herdr machine's label is. Only tmux and `ps` are needed on the far machine, and each question is one ssh call over a connection kept open between calls. `HERDR_TMUX_SSH` names another ssh command.

**How far this has been checked.** All of it on Linux with tmux 3.4, against real tmux servers.

- Every call the bridge makes is answered and tested, and the bridge's own tests pass over it: `node tests/run.mjs tmux`.
- Of the eleven browser checks in `tests/browser.mjs`, run over tmux, the six that draw no 3D pass, and so do three of the five that draw the hangar. The other two ran past their own time limits (60 and 90 seconds) while waiting for the 3D deck, on a shared machine with no graphics card where they take 38 and 54 seconds at best over the tests' own stand-in, and where one of them ran out of time over that stand-in as well. What each of the two asks of the bridge was seen to work over tmux apart from the deck: the question shown before the deck loads, and a space added while the page is open found and read.
- The state reader gives the expected state for the 10 real Claude Code screens kept in the repository (five of the owner's panes from 25 to 109 columns wide, and Claude Code 2.1.356 from its first start to its prompt, its "Trust this folder?" question included). No Claude Code session was recorded while it worked or asked for a permission, so those screens are only known from the five panes and from the dialogs the bridge's tests are written against.
- For Codex it was run over the 1,662 screens Codex's own test suite keeps (openai/codex at `acf9ff2`): the 38 that show one working line over the prompt are all read as working; of the 32 that show a question's footer, 31 are read as a question and one as unsure; none of the 274 with a pointed list of answers is read as working. Those are screens a test suite draws, not recorded sessions.
- Other machines over ssh were tested against a stand-in for ssh that runs the far side's command in a local shell. No real ssh connection was made, and nothing was tried on macOS. Nor was the login service: `bridge/service.mjs install` keeps the `HERDR_BIN` it is run with, so giving it the stand-in's full path should be all it takes, but that was not run.
- The scripted agents the tests put in tmux panes draw made-up screens in the layout of the real ones.

herdr-world is described, here and in [PRODUCT.md](PRODUCT.md), as a view over Herdr. Whether it is also offered to people who run tmux and no Herdr is the owner's decision, and it has not been made: this section says what the code does, and nothing else in this README has been changed to say more.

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
- `claims/`: ships other bridges have picked for new spaces on this machine, or on a machine with no bridge that this one berths.
- `graphics.json`: the graphics level chosen on the page for this machine, low, medium, high or ultra; without it the page is drawn at medium.
- `seen.json`: when each machine last answered, so a machine that is not answering when the bridge starts still has its ships drawn dark in its bay with the time it was last seen.
- `origin`: where this copy came from, for `update`.

Environment: `PORT` (default 4180), `HERDR_BIN` (the herdr command, or `bridge/herdr-tmux.mjs` for tmux), `HERDR_WORLD_CLAUDE` (the claude command that names sessions), `HERDR_WORLD_NAMES=off` (no naming), `HERDR_WORLD_ANY_ACCOUNT=1` (give the page to any account on this machine), `HERDR_WORLD_FLEET` (another fleet file in place of `fleet.json`), `HERDR_WORLD_KEEP` (another folder in place of `~/.config/herdr-world`, so a trial leaves this machine's real pairings alone; a ship claimed for another machine still goes to that machine's real claims folder).

In the page's address, `?graphics=low` (or `medium`, `high`, `ultra`) draws that one visit at that graphics level without changing the one kept for the machine, to compare.

The bridge sends its scripts, styles and models gzip-compressed to a browser that accepts it, from copies it makes in memory in the background after sending a file raw, so a response never waits for compression: the first answer for each file after the bridge starts is raw, and later ones are gzip. The page connects to the bridge before starting the renderer. It loads ships as they get berths or previews and reads pilot files for occupied ships. The deck is drawn without waiting for the crew's two droid models, and the droids appear once their models have arrived. A still deck targets 30 frames per second, the background behind a session targets 8, and a hidden tab suspends drawing. Moving, towing and flight use the display's available frame rate.

## Tests

Use `node tests/run.mjs fast` for the bridge and session interface. Use `node tests/run.mjs all` for the full bridge and world suites, including the ship checks and `tests/*.test.mjs`. Both use the example fleet with naming off.

`tests/clearance.test.mjs` checks that no pilot's skin enters its ship, against each ship's real hull. Its check of the TARDIS pilot's fade needs the cast: set `HERDR_WORLD_CAST` to the cast's `cast.json`, or that test is skipped.

For the optional browser checks, run `node tests/browser.mjs` with Playwright and Chromium available. `PLAYWRIGHT_MODULE` can point to an existing Playwright module entry file and `CHROMIUM` to a browser executable. These tests start a loopback bridge with a temporary home, simulated panes and a stand-in CLI. No running Herdr session is needed.

`node tests/run.mjs tmux` runs the bridge's tests with that same test fleet stood up in a real tmux server of the tests' own, on a socket of its own, and the bridge given `bridge/herdr-tmux.mjs` as its herdr command: each simulated pane is a real tmux pane running `tests/tmux-agent.mjs`, which draws a made-up screen and writes down the keys that reach it. `HERDR_WORLD_TESTS_OVER=tmux node tests/browser.mjs` runs the browser checks the same way. The tests that need tmux are skipped where it is not installed.

You can also run the tests and ship checker directly.

```sh
node --test $(git ls-files --cached --others --exclude-standard | grep -E '\.test\.mjs$')
node world/ships/check.mjs
```

The first runs every `*.test.mjs` file that git tracks or would add. The second checks every ship against the ship contract without a browser; give it ship ids to check only those. It prints each ship's id, then its WARNING and FAIL lines and a PASS when nothing failed, and exits with status 1 on any FAIL.

## Ships

- `world/ships/contract.md` says what a ship's file must give: hull, seat, boarding, cockpit, and the rooms of a ship walked or beamed into.
- `node world/ships/sizes.mjs --write` rewrites `world/ships/sizes.json`, each ship's size as the tow measures it, which the bridge berths ships by. Without `--write` it checks the file is up to date.
- `.claude/walks/` holds the walk and shot scripts kept from ship reworks. The runner they name, `run.mjs`, is not in the repository.
- `.claude/workflows/` holds the ship workflows: `ship-treatment.js`, `ship-reference.js`, `ship-blender.js`, `fleet-blender.js` and `fleet-verify.js`. Like the walks, they are kept as the record of how the ships were made and lean on tools that are not in the repository.
- `python3 .claude/ship-timings.py <workflow record>` prints the minutes per stage of a finished ship-treatment run, from its saved workflow record or a task output file.

## Docs

- [PRODUCT.md](PRODUCT.md): what the product is and does today.
- [world/ships/contract.md](world/ships/contract.md): the ship contract.

## Licence and credits

herdr-world's own code and original designs are under the [MIT licence](LICENSE).

- three.js, in `vendor/three/`, is under the MIT licence (`vendor/three/LICENSE`); the copy of Mapbox Earcut inside it is under the ISC licence (`vendor/three/LICENSE-earcut`).
- The fonts in `world/fonts/` are under the SIL Open Font License 1.1; each family's notice and licence text is in `world/fonts/licenses/`.
- The engine sounds in `world/ships/*/sound/` were generated for this project with ElevenLabs from written descriptions; none is taken from a film, series or game. They are not under the MIT licence: ElevenLabs' terms let them be used only as part of herdr-world, not taken out and used or passed on as sound files on their own. The TARDIS's sounds were synthesised for this project from scratch and are under the MIT licence like the code.
- This is a fan-made project. The twenty guest ships and the crew's two droids are likenesses built by hand for it, in code and in Blender, after the films, series and games they come from, down to the markings their originals carry. Their names, designs and marks belong to their owners. herdr-world is not affiliated with, sponsored by or endorsed by any of them, and the MIT licence does not cover those names, designs and marks.
