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
- **Try it without Herdr.** `node bridge/server.mjs --demo` shows a made-up fleet of five machines and twenty sessions that work, ask, finish and start again. Everything in it is labelled as made up, and your answers go to a stand-in, nowhere else.
- **Both Herdrs.** It speaks to the terminal Herdr (`herdr`, 0.9.x) and to herdr-core (`hc`), checks which one it has at start-up, and sends nothing to a Herdr whose answers it cannot make sense of.
- **Plain JavaScript.** A Node bridge with no dependencies and a page of ES modules with three.js kept in `vendor/`. No build step.

## Look first: the demo fleet

You need Node 22 or later and a browser. Herdr is not needed. From the repository root:

```sh
node bridge/server.mjs --demo
```

Then open http://127.0.0.1:4181. You are in the hangar of a made-up fleet: five machines, fourteen spaces and twenty sessions, three of them waiting on you when it starts. The sessions work, come to a question, wait for your answer, finish, rest and start again, so the hangar keeps changing while you look round it; at most four wait at once, so a demo left alone never comes to a stop.

Nothing in it is real, and it says so everywhere: every machine is called DEMO, a strip along the foot of every screen says the fleet is made up, every session's status line carries `[DEMO]`, and each conversation opens by saying that its project, commands and question are invented and that no model is running. The screens are drawn the way Claude Code draws its own, so the page reads them exactly as it reads real ones.

The demo is a stand-in for Herdr inside the bridge's own process (`bridge/demo.mjs`). In demo mode the bridge starts no `herdr`, no `hc`, no `ssh` and no `claude`, reads no `fleet.json`, and keeps its files in a folder of its own under the system's temporary folder, so it can run beside your real bridge and touch nothing of it. A key or a reply you send ends in the stand-in, and is written, a line of JSON each, to `demo-input.jsonl` in that folder; the bridge prints the path when it starts. The folder and that log are readable by your account only, and the demo will not start if a folder of that name is a link or belongs to another account. A typed reply gets a canned answer that says no model read it.

`node tests/first-answer.mjs` starts the demo this way, reads the first waiting question from the page's stream, sends one answer as the page does, and checks it arrived in that log: on the Linux container this was written in, under a second from the command to the answer in the log, with no browser in the way (`PORT` names the port it uses). The same run with a browser drawing the hangar has not been timed.

## Quick start

You need Node 22 or later, [Herdr](https://herdr.dev) and a browser on the machine. The 3D deck requires WebGL 2. Session search and replies also work without it. Run this from the repository root.

```sh
node bridge/server.mjs
```

Then open http://127.0.0.1:4180. The bridge serves the page on localhost only, and says in the terminal which Herdr it found, or that it found none.

It was written and is used on macOS with Node 26 and Herdr 0.9.5; its tests also run on Linux with Node 22, against the released Herdr 0.9.5 binary for Linux.

The first run needs no setup: without a `fleet.json` the bridge uses `fleet.example.json` and stands this machine at the hub under its own host name, beside four made-up machines that stay dark. Which machines sit where in the hangar, how many berths each bay has, the pool of ships and the launchers offered for new sessions are set in `fleet.json`: copy `fleet.example.json` to `fleet.json` and put your own machines in it. `fleet.json` stays out of git.

The launchers are yours to change on the page: in the New space sheet, **Edit launchers** opens the list, where each one gets the engine it starts (Claude, Codex, Gemini or your own word, and the sheets group them by it), whether it skips the agent's own checks, and what it runs. A saved list is kept for that machine in `~/.config/herdr-world/launchers.json` and wins over `fleet.json`'s. A launcher is typed into the new tab's shell as it stands, so it has to be an alias or command that machine's shell knows.

## Which Herdr it speaks to

Everything the bridge asks of Herdr, sixteen calls in all, goes through one file, `bridge/herdr.mjs`. It knows two Herdrs:

- **The terminal Herdr**, the `herdr` command, 0.9.1 to 0.9.x. Checked against the released 0.9.5 binary: `bridge/recorded/herdr-0.9.5.json` is that binary's own output for every call, the adapter is held to it, and `bridge/herdr.real.test.mjs` runs the adapter and then the whole bridge against a real Herdr when `HERDR_REAL_BIN` names one.
- **herdr-core**, the `hc` command the Herdr desktop app runs on, 0.1.17 to 0.1.x, spoken to through `hc connect`. A terminal the desktop app labelled stands in the space and tab the app shows it in; any other stands in a space of its folder. A name you give in herdr-world is kept as a label on the terminal (`herdr-world.name`, `herdr-world.tab`, `herdr-world.space`), so the page shows it and the app's own names are left alone. **This side has not been run against a real `hc`.** It was checked against herdr-core's published API document only; `bridge/recorded/README.md` says exactly what was checked and what that leaves unknown.

With `HERDR_BIN` unset the bridge tries `herdr`, then `hc`. At start-up it asks the command its version (and asks herdr-core which generation of its protocol it speaks and which methods it has). A Herdr of another line, 0.10 or 1.0 say, a core of another generation, or a `--version` it cannot read is an error printed at start-up: the bridge reads nothing from that Herdr and sends nothing to it, and stays up only so that the page can show the reason on the dark machine. A newer release of a known line is spoken to, with a warning. Every picture of a machine is then checked field by field as it arrives, another machine's own version included, and one in a shape the bridge does not know, a new status word say, darkens that machine with what was wrong and stops every key, reply, close, rename and new session to it until a picture reads properly again.

`node bridge/herdr.mjs` says which Herdr this machine has and whether its answers are in a known shape, and exits with status 1 when they are not.

## Installing it

A checkout is all it needs, and three other ways in are ready. None of them has been published or submitted anywhere; [docs/listing.md](docs/listing.md) holds the drafts and what is still the owner's to decide.

- **A package.** `package.json` gives one command, `herdr-world`, with no dependencies and no build step: `herdr-world demo`, `herdr-world` (the bridge), `herdr-world check`, `herdr-world doctor`, `herdr-world service install`. Once the package is published, `npx herdr-world demo` is the one line; packed, it is 55 MB, most of it the ships. A copy installed this way has no folder of its own to edit, so it also reads `fleet.json` from `~/.config/herdr-world/`.
- **A Herdr plugin**, for the terminal Herdr: `herdr-plugin.toml` is the manifest `herdr plugin install ChrisPachulski/herdr-world` reads. It adds two actions, "Open the hangar" and "Open the hangar on a made-up demo fleet"; each starts the bridge in a Herdr tab of its own, where closing the tab stops it, and opens the page in the browser. A real Herdr 0.9.5 linked the manifest, opened the demo pane and ran the action (`node tests/plugin-link.mjs <herdr binary>`); the install from GitHub itself has not been run, since the manifest is not on GitHub yet.
- **A login service**, from a checkout, as under [Running it on each machine](#running-it-on-each-machine).

The Herdr desktop app's layouts and mods are not among them: a mod may not hold a web view or WebGL, and the hangar is a WebGL page.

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

`node docs/media/record.mjs` takes every picture and film on this page again from the demo fleet above, into `docs/media`: it starts the demo with its clock held still and its ships set, opens the page in Chromium through Playwright, and does what a person would do to reach each view. `--stills` takes only the three session windows, flat, with no 3D behind them, on any machine in a few seconds; `--list` names what it can take. The full set needs a machine with a GPU, and the films need ffmpeg with an AV1 encoder. So far the command has taken the three session windows flat, and `hangar` at the lowest graphics level, on a machine with no GPU (that one picture took three and a half minutes, drawn in software); the other pictures and the films have not been taken with it, and the pictures and films on this page are still the ones taken by hand before it existed. Its `hangar` is the view from the lookout over the hub's ships, lower than the hand-taken one.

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

Environment: `PORT` (default 4180, the demo 4181), `HERDR_BIN` (the herdr or hc command; unset, `herdr` is tried, then `hc`), `HERDR_WORLD_DEMO=1` (the same as `--demo`), `HERDR_WORLD_DEMO_LOG` (another file for the demo's input log), `HERDR_WORLD_CLAUDE` (the claude command that names sessions), `HERDR_WORLD_NAMES=off` (no naming), `HERDR_WORLD_ANY_ACCOUNT=1` (give the page to any account on this machine), `HERDR_WORLD_FLEET` (another fleet file in place of `fleet.json`), `HERDR_WORLD_KEEP` (another folder in place of `~/.config/herdr-world`, so a trial leaves this machine's real pairings alone; a ship claimed for another machine still goes to that machine's real claims folder).

In the page's address, `?graphics=low` (or `medium`, `high`, `ultra`) draws that one visit at that graphics level without changing the one kept for the machine, to compare.

The bridge sends its scripts, styles and models gzip-compressed to a browser that accepts it, from copies it makes in memory in the background after sending a file raw, so a response never waits for compression: the first answer for each file after the bridge starts is raw, and later ones are gzip. The page connects to the bridge before starting the renderer. It loads ships as they get berths or previews and reads pilot files for occupied ships. The deck is drawn without waiting for the crew's two droid models, and the droids appear once their models have arrived. A still deck targets 30 frames per second, the background behind a session targets 8, and a hidden tab suspends drawing. Moving, towing and flight use the display's available frame rate.

## Tests

Use `node tests/run.mjs fast` for the bridge, the demo fleet, the Herdr adapter, the `herdr-world` command and the session interface. Use `node tests/run.mjs all` for the full bridge and world suites, including the ship checks and `tests/*.test.mjs`. Both use the example fleet with naming off.

To hold the bridge to a real Herdr, with no stand-in for Herdr anywhere:

```sh
HERDR_REAL_BIN=$(node tests/fetch-herdr.mjs) node --test bridge/herdr.real.test.mjs
```

`tests/fetch-herdr.mjs` fetches the released Herdr 0.9.5 for this machine from Herdr's GitHub release and keeps it only if its SHA-256 is the one Herdr published. The test starts that Herdr headless in a scratch home; the only made-up thing is the agent, `tests/standin/claude`, a script that draws a permission prompt and writes down the keys it gets. Herdr itself lists it as an agent and reads it as waiting, the bridge reads its question and sends the answer through Herdr, and the script's own log shows the key arrived. `node bridge/recorded/record.mjs <herdr binary>` records a release's answers to every call again. Set `HERDR_WORLD_TMP` to a short folder if the system's temporary folder has a long path: a Unix socket's path is limited to about a hundred characters.

`.github/workflows/ci.yml` runs, on every push and pull request: the fast suite on Linux and macOS; the real-Herdr test and the plugin check against Herdr 0.9.5 on both; the package packed, installed from its tarball and made to answer one made-up question (`tests/first-answer.mjs`); the browser checks; and the full suite. `.github/workflows/release.yml` makes a GitHub release with the tarball when a tag `v<version>` is pushed, and publishes to npm only if the owner has turned that on. Neither workflow has run yet: they are in the repository, and GitHub has not been given them.

`tests/clearance.test.mjs` checks that no pilot's skin enters its ship, against each ship's real hull. Its check of the TARDIS pilot's fade needs the cast: set `HERDR_WORLD_CAST` to the cast's `cast.json`, or that test is skipped.

For the optional browser checks, run `node tests/browser.mjs` with Playwright and Chromium available. `PLAYWRIGHT_MODULE` can point to an existing Playwright module entry file and `CHROMIUM` to a browser executable. These tests start a loopback bridge with a temporary home, simulated panes and a stand-in CLI. No running Herdr session is needed.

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
- [bridge/recorded/README.md](bridge/recorded/README.md): what each Herdr was checked against.
- [docs/listing.md](docs/listing.md): draft text for the plugin marketplace, awesome-herdr and npm. Nothing in it has been submitted.
- [world/ships/contract.md](world/ships/contract.md): the ship contract.

## Licence and credits

herdr-world's own code and original designs are under the [MIT licence](LICENSE).

- `bridge/recorded/herdr-core-0.1.23.openrpc.json` is herdr-core's own description of its API, copied unchanged from [herdrdev/herdr-core](https://github.com/herdrdev/herdr-core), and is under the Apache License 2.0 as herdr-core is. It is used by tests only and is left out of the package.
- three.js, in `vendor/three/`, is under the MIT licence (`vendor/three/LICENSE`); the copy of Mapbox Earcut inside it is under the ISC licence (`vendor/three/LICENSE-earcut`).
- The fonts in `world/fonts/` are under the SIL Open Font License 1.1; each family's notice and licence text is in `world/fonts/licenses/`.
- The engine sounds in `world/ships/*/sound/` were generated for this project with ElevenLabs from written descriptions; none is taken from a film, series or game. They are not under the MIT licence: ElevenLabs' terms let them be used only as part of herdr-world, not taken out and used or passed on as sound files on their own. The TARDIS's sounds were synthesised for this project from scratch and are under the MIT licence like the code.
- This is a fan-made project. The twenty guest ships and the crew's two droids are likenesses built by hand for it, in code and in Blender, after the films, series and games they come from, down to the markings their originals carry. Their names, designs and marks belong to their owners. herdr-world is not affiliated with, sponsored by or endorsed by any of them, and the MIT licence does not cover those names, designs and marks.
