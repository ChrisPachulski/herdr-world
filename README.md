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
- **One desk for every waiting question.** **I** opens the answering desk: every question in the fleet on one screen, oldest first, each with the command it wants to run, what the agent has changed so far and how you answered it before. Questions that are word for word the same are one card that lists every session the answer would go to.
- **A log of every wait.** The bridge keeps every wait, question and answer on disk, so the desk and the fleet board show the day's median wait, how many waited too long and the agent-hours lost, and a restart no longer resets how long anyone has waited.
- **Standing rules, on your word.** From a week of that log the desk proposes rules in plain words for what you have always answered Yes to. One you approve is written into Claude Code's own settings on that machine, so the agent stops asking; herdr-world still never answers for you.
- **Start and close work.** New sessions and new spaces start from the page with your own launcher aliases; a new space's ship is towed out of the stores by droids.
- **Fly to a space.** Every space has its own solar system: its first session is the planet, the rest are moons.
- **Thirty-two ships, walked or beamed into.** Twelve original designs and twenty guests built as likenesses of the ships they are named for, each with rooms of its own. The TARDIS is bigger on the inside.
- **Ship sounds.** Every ship has an engine sound of its own, picked against the ship's film or show where there is one, and most also have their way in, cabin, launch and jump; the TARDIS has its wheeze. The twelve original ships' sounds can also be made from numbers in the repository and auditioned, take by take, at `/audition`. Sound is off until you turn it on: **M** turns it on and off, and **Y** (Systems) sets it to quiet or full. Nothing plays before your first click or key.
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

If your agents run in tmux and you have no Herdr, the same bridge and page run over a stand-in command: see [Over plain tmux](#over-plain-tmux).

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

A question is read by a reader for the tool that asks it: Claude Code, Codex CLI, Gemini CLI, OpenCode or Aider. Each button carries the number the agent prints beside that answer, and words the agent wrote itself (a description, a command, a diff) never become buttons. A question the page cannot read is shown as the raw foot of the agent's screen with the reason, and takes only the arrow keys, Tab, Enter and Esc.

When you pick an answer, the page tells the bridge which answer, not which key. The bridge moves the agent's own highlight to it, reads the screen back after every key, and only then sends the answering key; an answer the agent marks "(esc)" goes as Esc. If the session or its screen has changed on the way, nothing that answers is sent: review the current question and choose again. This cannot close the last moment before the key lands, when a question answered somewhere else can be replaced by the next one; [PRODUCT.md](PRODUCT.md) says what was measured. After updating an existing installation, restart its bridge.

Everything else is a way to get here. The session window reads the agent's terminal and lays it out as a conversation: what you asked, what it said, which tools it ran. A waiting agent's question comes up with its answers as buttons, and the box at the bottom talks to an agent while it works.

<p align="center"><img src="docs/media/session-permission.webp" alt="The session window on a waiting Claude Code session: the shell command it wants to run, why, and its three answers as buttons" width="100%"><br><sub>A permission prompt: the command, what it is for, and Claude Code's three answers as buttons.</sub></p>

<table>
  <tr>
    <td width="50%"><img src="docs/media/session-choices.webp" alt="A question with four answers, each with its explanation"><br><sub>A question with several answers keeps each one's explanation.</sub></td>
    <td width="50%"><img src="docs/media/session-working.webp" alt="A working session read as a conversation, with a reply box at the bottom"><br><sub>A working session: the request, the agent's words, the tools it ran, and a box to talk to it while it works.</sub></td>
  </tr>
</table>

## The answering desk

**I** on any screen, or the desk's button in the corner (it carries the number waiting), opens the desk over whatever is on show. It works without WebGL, like the session list.

Each waiting question is a card, the oldest wait first:

- **The question, what it wants to do and why**, as the session window shows them. A question the page could not read offers no answers on the desk; **O** opens its own window.
- **Every session the answer would go to**, by name, space, machine, folder and pane. Two questions are one card only when the agent tool, the question, what it wants to do (word for word), every answer on offer and the answer under the pointer are the same; a prompt that shows nothing of what it wants to do is joined only with one from the same folder on the same machine. A card for several sessions has a tick box for each, to leave one out.
- **What the agent has changed so far**: its branch, the files changed and new, the size of the change and the commits not pushed, read from its folder on its own machine when it stops. Only git's read-only commands are run there.
- **How you answered this very question before**, from the log.
- **A suggested answer with its reason**, when you have turned suggestions on (below). It marks one answer and says why. It is never sent.

Answering keeps the window's rules. From the keyboard an answer takes two keys: a number picks it, a line names every session it would go to, and Enter sends it; any other key drops it. A click sends at once to one session; for several it only picks, and **Send to N sessions** or Enter sends. Each session's answer goes to the bridge on its own and is checked against that session's question as it stands, so one whose question has changed is refused and stays on the desk. The desk names the answer, never a key: the bridge works out the keys from its own fresh reading of each pane, as it does for the session window. Up and Down move between cards; Esc drops a pick or leaves the desk and never answers. When cards move or a question changes, picks are dropped and answers are dead for a moment.

The desk's head and the fleet board over the podium show the day so far: the median wait, how many waited too long (ten minutes), and the agent-hours lost. Systems on the desk (**Y**) adds the worst wait, the share answered from the desk, answers refused because the question had changed, and the same for yesterday and the week before.

**L** turns the desk to its second page, the standing rules. From the last seven days of the log it lists each command that was asked at least three times and that you answered Yes to on this page every time and never refused: one exact command, in one folder, on one machine. Each says what it would allow in plain words, the exact line, and the exact file it would go into; above them, how many of the week's questions the whole set would have answered as you did, and that none is one you refused. Writing a rule takes two presses (a number, then Enter). For Claude Code the line goes under `permissions.allow` in that repository's `.claude/settings.local.json` on that machine, with everything else in the file left as it was; Claude Code reads the file again by itself. A file that git tracks, one reached through a link, or one that is not the JSON Claude Code documents is left alone, with the reason. Commands that delete, push, publish, deploy or reach other machines are never proposed. For Codex the rule's text is shown for you to copy, and nothing is written. To undo a rule, take its line out of the file.

Suggested answers are off until you turn them on: `"suggest": true` in `fleet.json`, or `HERDR_WORLD_SUGGEST=on` for one run. The bridge says which at start-up.

`node bridge/report.mjs` prints the log as figures without the page: each of the last 14 days (or the number of days you give it, up to 35), the last seven days against the seven before, and the standing rules the last week supports with what they would have answered. It reads this machine's `waits/` folder and any other log folders you name after the number, such as copies of other machines' `waits/` folders; it does not fetch them itself, and it only reads.

The desk has only been run against made-up fleets so far. The figures mean something once the log has days of your own fleet in it.

## What it can reach, and who can reach it

The bridge acts for you: it types the replies and keys you send into your agents' panes, and starts launchers in new shells, on every machine in your fleet. So it is closed to everyone else.

- **This machine, this account.** The bridge listens on 127.0.0.1 only. It gives the page, and with it the token that reading or driving a session needs, only to a browser running as the account that runs the bridge (macOS and Linux); another account on the same machine is refused. On a busy machine a check that does not finish in time is asked again, and then the browser is told to try again shortly; the page is still only given after a check that finished and said yes. Where the system gives it no way to tell accounts apart it refuses everyone, unless you start it with `HERDR_WORLD_ANY_ACCOUNT=1`, which gives the page to any account on the machine. Anything already running as you can drive it, as it can drive Herdr itself.
- **No other site.** Every request must name the bridge's own Host. Reading a session's screen or the fleet's state needs the token; anything that types, starts, closes or saves also needs the bridge's own Origin. No page of the bridge can be shown in another site's frame. The code and pictures of the page itself (`world/`, `vendor/`) are served without a token.
- **What leaves the machine: naming.** When naming is on, the bridge asks Claude Haiku, through the `claude` command, for a name for each idle session and each space, and writes the two or three words that come back into Herdr as tab, pane and space names. A session's question carries its recent screen text (up to 200 lines), its folder, the agent's own title, its current name, and the names of the other sessions in its tab and its workspace. A space's question carries its folder, the names of its sessions and the names of the other workspaces on that machine. A machine that runs a bridge is named by its own bridge, on that machine's Claude account; a machine without one is named by the bridge that berths it, on that bridge's account. The example fleet ships with naming off (`"names": false`); a `fleet.json` without that line has it on, and `HERDR_WORLD_NAMES=off` turns it off for one run. The bridge says which at start-up.
- **What leaves the machine: suggested answers, only if you turn them on.** With `"suggest": true` the bridge asks Claude Haiku, through the `claude` command with no tools, for an answer to each waiting question on the machines it also names sessions for (this machine, and machines without a bridge that it looks after). The question carries the prompt's own words (the question, what the agent wants to do, why, and the answers on offer), the folder, what the session is on, the git facts read from the folder (branch, counts and up to twelve file names, the last commit's subject), and how you answered the same question before. At most 60 calls an hour. What comes back is shown only if it is one of the answers on offer; a standing approval is never suggested, nor an approval of a question you have refused. A suggestion made by another machine's own bridge is read from that bridge's log.
- **What it reads and writes on your machines for the desk.** When an agent stops, the bridge reads its folder with git's read-only commands (no locks taken, none of the repository's hooks or helpers run), on another machine over ssh. A standing rule you approve is the one thing it writes outside its own folders: one line in that repository's `.claude/settings.local.json`.
- **What leaves the machine: nothing else,** except to your own machines over Herdr's saved profiles and ssh. The live line to another machine is one ssh to it that stays up and carries that machine's Herdr socket to a socket file under `~/.config/herdr-world/lines/`, which only your account can open; whoever can open it can drive that Herdr, as whoever can ssh there already can. Nothing is installed or left on the other machine. An image pasted into a reply is copied at once, before the reply is sent, to the machine its agent runs on, under `~/.cache/herdr-world/pastes`, and stays there for about seven days: this machine's folder is cleared at start-up and once a day, another machine's when the next image is pasted to it.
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
    H1[("Herdr on this machine")] -->|"a live line: Herdr's own socket"| B{{"Bridge: bridge/server.mjs"}}
    H2[("Herdr on the other machines")] -->|"a live line: one ssh each that stays up"| B
    H2 -.->|"polling over saved machine profiles, when a line is down"| B
    B -->|"fleet state, as server-sent events"| P["Page: world/, ES modules and three.js"]
    P -->|"replies, keys, new and closed sessions"| B
    B --> K[("berths.json: each space's ship, berth and sky seed")]
    O["Other machines' bridges"] -->|"their berths.json, read over the same ssh"| B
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

The bridge learns what the agents on this machine and on every other machine in `fleet.json` that has a saved Herdr profile are doing, keeps one picture of the fleet and streams it to the page. It types the owner's replies into the pane they name, works out the keys for an answer the owner picked from its own fresh reading of that pane's screen, and refuses a typed reply to an agent waiting at a dialog.

### The live line

The bridge used to learn of an agent by asking: it started `herdr api snapshot` for this machine every two seconds and for each other machine every four, plus a `herdr agent read` every few seconds for the status lines, another every four seconds for a session open in the window, and an ssh every twenty seconds for each other bridge's pairings. Now it keeps one line open to each machine and is told. On its lines the bridge starts a program only to read Herdr's list of saved machines again (every ten minutes), to name sessions when naming is on, and when the owner does something.

- **This machine.** Herdr has a socket of its own beside its command (the [socket API](https://herdr.dev/docs/socket-api), `events.subscribe`). The bridge subscribes to it and hears of each change as it happens. Each time it hears one, and twice in every polling span whether it hears anything or not, it reads the machine's whole picture over the same socket. Questions, status lines, the screen of the session open in the window (read every four seconds while it is open) and the text sent for naming are read over it too. None of that starts a program.
- **Another machine.** One ssh to it stays up and carries that machine's Herdr socket here (`ssh -L`), so the bridge speaks to the far Herdr exactly as to its own. The same ssh runs a very small loop on the far side, a few lines of `sh` sent with the command, which says where Herdr's socket is and, when ticked, reads that machine's own bridge's `berths.json` and sends it if it has changed. Nothing is installed there and nothing is left behind; the loop ends with the ssh.
- **Where the far sshd will not carry a socket file,** the far loop also reads the picture: ticked on each change and on the beat, it runs `herdr api snapshot` there and sends the result only when it differs from the last one it sent. The changes still arrive as they happen, over a second ssh through Herdr's own `remote-api-bridge`. A Herdr too old for that is read by the loop every half second while a page is open.
- **When a line does not answer in time** (a machine asleep, ssh stalled, Herdr restarting, half a message), the bridge polls that machine exactly as before, from that moment, and tries the line again in the background. The page sees one picture either way and is told nothing of the change. `HERDR_WORLD_LINE=off`, or `"line": false` in `fleet.json`, turns the line off altogether: the bridge then polls as it always did.

The line reads only. Replies, keys, new sessions and everything else that changes anything still go through the `herdr` command, one call each, as before.

What was measured, and where:

| | Polling | The live line |
| --- | --- | --- |
| Real Herdr 0.9.5 on one Linux machine, four panes, 8 minutes each: a session shown waiting, 99th percentile | 1.9 s (113 waits) | 0.27 s (202 waits) |
| The same: programs started an hour | 3,549 | 0 |
| The same: processor time a minute, the bridge and the `herdr` programs it started | 271 ms | 141 ms |
| A made-up fleet of five machines (`tests/sim`): see the numbers `node tests/sim/measure.mjs` prints | | |

The first three rows are from Herdr's public Linux build run headless in a scratch home on a shared build machine, with sessions made to wait by `herdr pane report-agent`; the time is from before that command starts to the page being told. They are not the owner's fleet: nothing has been measured on real machines over real ssh yet. `node bridge/measure.mjs` does that (below).

On the made-up fleet the fault run (`node tests/sim/faults.mjs`, below) last passed six of its eight faults. The two that put a machine at load 100 failed: the line's page was up to 7.3 s behind the polling page where 5.5 s is allowed, though no waiting session was missed. Until that is mended, a machine under heavy load may be shown later on its line than polling would show it; `HERDR_WORLD_LINE=off` turns the line off.

Herdr's newer runtime, herdr-core (`hc`), has an event stream of its own with numbered events and a heartbeat. The bridge does not speak to `hc` at all, so that stream is not used.

Each machine that runs a bridge (`"bridge": true` in `fleet.json`) berths its own spaces with ships from the fleet's one pool. The other bridges read those pairings over the line's ssh (every five seconds, sent only when they have changed; over an ssh of their own every 20 seconds while a page is open when there is no line), so once they have read each other and any claim in flight is settled, a space stands at the same ship on every machine's page. A ship picked for a new space on another machine that runs a bridge is sent there as a claim; for a machine that runs none, the claim goes to the bridge that berths it. `node bridge/check.mjs` prints, for each machine, whose bridge gives its ships.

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

- Every call the bridge makes is answered and tested. The bridge's own tests passed over it (`node tests/run.mjs tmux`) before the new answer path was merged in. Since then 472 of 485 pass: the answer tests and the log-of-waits tests do not, because the tests' tmux agent does not move its highlight for an arrow key and the bridge now walks the highlight and reads it back before it sends.
- Each of the eleven browser checks in `tests/browser.mjs` has passed over tmux, but not all in one run. In the one run of all eleven, on a shared machine with no graphics card, nine passed and two ran past their own time limits (60 and 90 seconds) while waiting for the 3D deck. Those two then passed when run alone, in 25 and 52 seconds. One of the two ran out of time over the tests' own stand-in on that machine as well, so the limit is the machine's drawing and not tmux; a run of all eleven passing together over tmux has still to be seen.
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

`node bridge/check.mjs [seconds]` listens to the running bridge (8 seconds by default) and prints one line per machine: whether it answers, how many agents it has in each state, whose bridge gives its ships, and whether it is on a live line or polled (and why). Its last line is how many programs the bridge started in the last hour.

`node bridge/measure.mjs [hours]` measures the live line against polling on your own fleet, 24 hours by default. It starts two bridges of its own on ports 4181 and 4182 beside the one in use, one polling alone and one with its line, each with a throwaway keep folder and naming off, holds a page open on each, and at the end (or at Ctrl-C) prints and saves, in a file only your account can read: programs started an hour by each, processor time each used, for every wait both showed how much sooner the line showed it, the waits only one of them showed, and each line's state, falls and round trip. The two bridges only read; while it runs, the polling one puts the old polling load on the fleet once more.

What the bridge keeps, in `~/.config/herdr-world/`:

- `berths.json`: each workspace's ship, berth and the seed its solar system is worked out from.
- `claims/`: ships other bridges have picked for new spaces on this machine, or on a machine with no bridge that this one berths.
- `graphics.json`: the graphics level chosen on the page for this machine, low, medium, high or ultra; without it the page is drawn at medium.
- `lines/`: the socket files through which the live lines to other machines are reached, one per machine while its ssh is up.
- `seen.json`: when each machine last answered, so a machine that is not answering when the bridge starts still has its ships drawn dark in its bay with the time it was last seen.
- `waits/`: the log of waits, one file a day (`2026-12-22.jsonl`), a line for each wait, each question it asked (with its words, what it wanted to do and the answers on offer), each answer this page sent, each suggestion, and its end. Other bridges read it over ssh, as they read `berths.json`, and a wait several bridges saw is counted once. Files older than 35 days are cleared out.
- `rules.json`: the standing rules this bridge wrote, and the proposals you turned down.
- `origin`: where this copy came from, for `update`.

Environment: `PORT` (default 4180, the demo 4181), `HERDR_BIN` (the herdr or hc command, or `bridge/herdr-tmux.mjs` for tmux; unset, `herdr` is tried, then `hc`), `HERDR_WORLD_DEMO=1` (the same as `--demo`), `HERDR_WORLD_DEMO_LOG` (another file for the demo's input log), `HERDR_WORLD_CLAUDE` (the claude command that names sessions), `HERDR_WORLD_NAMES=off` (no naming), `HERDR_WORLD_SUGGEST=on` or `off` (suggested answers for one run, whatever the fleet file says), `HERDR_WORLD_ANY_ACCOUNT=1` (give the page to any account on this machine), `HERDR_WORLD_FLEET` (another fleet file in place of `fleet.json`), `HERDR_WORLD_KEEP` (another folder in place of `~/.config/herdr-world`, so a trial leaves this machine's real pairings alone; a ship claimed for another machine still goes to that machine's real claims folder), `HERDR_WORLD_LINE=off` (no live line: every machine is polled, as before).

In the page's address, `?graphics=low` (or `medium`, `high`, `ultra`) draws that one visit at that graphics level without changing the one kept for the machine, to compare.

The bridge sends its scripts, styles and models gzip-compressed to a browser that accepts it, from copies it keeps in memory. A script or style sheet of up to 256 KB is compressed for its first answer, which waits a millisecond or two for it. A model or a larger script is never waited for: its first answer after the bridge starts is the file as it is, and later ones are gzip.

Every model the page reads (`*.glb`: the 32 hulls, the hall's Blender parts, the droids, the pilot and the TARDIS's parts and props) is stored meshopt-compressed and unpacked by the page as it reads it, with no build step. `node world/blender/pack.mjs FILE.glb` packs a model in place and proves it first: every triangle found again corner for corner, every vertex where it was to the bit, normals rounded by under 0.03 degrees. Every Blender export here ends with it (`HERDR_WORLD_PACK=off` leaves a file as written, for a model to be opened in Blender again). `node world/blender/pack.mjs --check-all REV` proves every model against the same file in git revision REV.

`?still=1` in the page's address draws the hall's still meshes gathered into fewer draws (`world/still.js`). It is off unless asked for: its checks pass in Node, but it has not been looked at on a real graphics card.

The page connects to the bridge before starting the renderer. It loads ships as they get berths or previews and reads pilot files for occupied ships. The deck is drawn without waiting for the crew's two droid models, and the droids appear once their models have arrived. A still deck targets 30 frames per second, the background behind a session targets 8, and a hidden tab suspends drawing. Moving, towing and flight use the display's available frame rate.

## Tests

Use `node tests/run.mjs fast` for the bridge, the demo fleet, the Herdr adapter, the `herdr-world` command, the session interface and the answering desk's queue, log and rules.
Use `node tests/run.mjs all` for the full bridge and world suites, including the ship checks and `tests/*.test.mjs`. Both use the example fleet with naming off.

To hold the bridge to a real Herdr, with no stand-in for Herdr anywhere:

```sh
HERDR_REAL_BIN=$(node tests/fetch-herdr.mjs) node --test bridge/herdr.real.test.mjs
```

`tests/fetch-herdr.mjs` fetches the released Herdr 0.9.5 for this machine from Herdr's GitHub release and keeps it only if its SHA-256 is the one Herdr published. The test starts that Herdr headless in a scratch home; the only made-up thing is the agent, `tests/standin/claude`, a script that draws a permission prompt and writes down the keys it gets. Herdr itself lists it as an agent and reads it as waiting, the bridge reads its question and sends the answer through Herdr, and the script's own log shows the key arrived. `node bridge/recorded/record.mjs <herdr binary>` records a release's answers to every call again. Set `HERDR_WORLD_TMP` to a short folder if the system's temporary folder has a long path: a Unix socket's path is limited to about a hundred characters.

`.github/workflows/ci.yml` runs, on every push and pull request: the fast suite on Linux and macOS; the real-Herdr test and the plugin check against Herdr 0.9.5 on both; the package packed, installed from its tarball and made to answer one made-up question (`tests/first-answer.mjs`); the browser checks; and the full suite. `.github/workflows/release.yml` makes a GitHub release with the tarball when a tag `v<version>` is pushed, and publishes to npm only if the owner has turned that on. Neither workflow has run yet: they are in the repository, and GitHub has not been given them.

`python3 world/ships/sound/test_foundry.py` checks the sound foundry's tools and measures (it needs numpy, and ffmpeg for one check); the foundry's takes on disk and the audition are checked by the fast suite.

`tests/clearance.test.mjs` checks that no pilot's skin enters its ship, against each ship's real hull. Its check of the TARDIS pilot's fade needs the cast: set `HERDR_WORLD_CAST` to the cast's `cast.json`, or that test is skipped.

`node bridge/dialog/score.mjs` scores the question readers on the 142 screens in `bridge/dialog/fixtures/` (recorded from the real tools, taken from the tools' own test snapshots, built from their rendering code, and hostile ones), beside the reader they replaced. `node bridge/dialog/fuzz.mjs` plants forged answers wherever an agent can write, 200,000 screens by default. `node bridge/dialog/sim.mjs` runs a million random timings of sending an answer against a stand-in Herdr and each tool, the old way and the new; `--seed`, `--schedules` and `--seeds file` choose them. The fast tests run a small part of each.

For the optional browser checks, run `node tests/browser.mjs` with Playwright and Chromium available (`node --test --test-name-pattern=desk tests/browser.mjs` runs the desk's alone, which draw no 3D). `PLAYWRIGHT_MODULE` can point to an existing Playwright module entry file and `CHROMIUM` to a browser executable. These tests start a loopback bridge with a temporary home, simulated panes and a stand-in CLI. No running Herdr session is needed.

`tests/sim/` is a made-up fleet for the live line: a stand-in Herdr that answers as 0.9.5 does and can be made to answer late, with nothing, or with half a message; stand-in `herdr` and `ssh` commands; and a network between the machines that can be slow, stall, or lose a machine to sleep. The far side's script is run by `/bin/sh` as it would be over a real ssh. Two programs use it, each with two bridges on the same fleet, one polling and one on its lines:

```sh
node tests/sim/measure.mjs --dir /tmp/hw-measure --minutes 10   # how long a wait takes to show, programs started, processor time
node tests/sim/faults.mjs --dir /tmp/hw-faults                  # a sleeping machine, a stalled ssh, half a message, a Herdr restart, two changes in one tick, load (the two load faults fail at present)
```

Both take a folder with a short path (a socket file's path cannot be long) and ports from `--port`. What they print is about the code on made-up events with the delays given on the command line, not about any real fleet.

`node tests/run.mjs tmux` runs the bridge's tests with that same test fleet stood up in a real tmux server of the tests' own, on a socket of its own, and the bridge given `bridge/herdr-tmux.mjs` as its herdr command: each simulated pane is a real tmux pane running `tests/tmux-agent.mjs`, which draws a made-up screen and writes down the keys that reach it. `HERDR_WORLD_TESTS_OVER=tmux node tests/browser.mjs` runs the browser checks the same way. Both need tmux installed. In `fast` and `all`, the stand-in's own tests need it too and are skipped where it is not installed.

`node tests/prove.mjs` proves the ships in one command, with no browser and no model called; give it ship ids to prove only those. Each ship gets a process of its own, which runs `world/ships/check.mjs`, measures the hull against `world/ships/sizes.json`, reads each `hull.glb` against its model's triangle budget and the 2,621,440 bytes the Blender build allows, probes the floor on a 10 cm grid (a drawn floor within 5 cm of the plan), walks every area of the plan with the page's own cabin code at 60 and at 20 frames a second, and runs the ship's own tests. A full run also runs the tests the ships share. It prints one line a ship, writes a scoreboard page for each ship and one for the fleet to `.planning/proving/` (`--out DIR` to change it), and exits with status 1 if a ship fails. `--no-tests` leaves the tests out for a quick run, `--jobs N` sets how many ships are proved at once, and `--runs N` proves the fleet N times and says whether every run came out the same.

The walk is taken in Node, not in a browser: nothing is drawn, so it reads no frame rate and cannot see what a room looks like. `tests/proving/known.json` holds findings on today's fleet that are shown on the scoreboard and do not fail a ship unless there are more of them than are kept: a ship that passes only by those is printed KNOWN, not OK. Nobody has yet gone through them to say which are faults in a ship and which are the probe being wrong. `--keep` writes that file again from a run; read the difference before committing it. `tests/proving/rig.test.mjs` tests the rig's own small parts and runs with `node tests/run.mjs all`.

You can also run the tests and ship checker directly.

```sh
node --test $(git ls-files --cached --others --exclude-standard | grep -E '\.test\.mjs$')
node world/ships/check.mjs
```

The first runs every `*.test.mjs` file that git tracks or would add. The second checks every ship against the ship contract without a browser; give it ship ids to check only those. It prints each ship's id, then its WARNING and FAIL lines and a PASS when nothing failed, and exits with status 1 on any FAIL.

## Ships

- `world/ships/contract.md` says what a ship's file must give: hull, seat, boarding, cockpit, and the rooms of a ship walked or beamed into.
- `node world/ships/sizes.mjs --write` rewrites `world/ships/sizes.json`, each ship's size as the tow measures it, which the bridge berths ships by. Without `--write` it checks the file is up to date.
- `.claude/walks/` holds the walk and shot scripts kept from ship reworks. The runner they name, `run.mjs`, is not in the repository. `node tests/prove.mjs` does not run them: it walks each ship from its plan.
- `.claude/workflows/` holds the ship workflows: `ship-treatment.js`, `ship-reference.js`, `ship-blender.js`, `fleet-blender.js` and `fleet-verify.js`. Like the walks, they are kept as the record of how the ships were made and lean on tools that are not in the repository.
- `python3 .claude/ship-timings.py <workflow record>` prints the minutes per stage of a finished ship-treatment run, from its saved workflow record or a task output file.
- `python3 world/ships/sound/build.py` is the sound foundry: it makes four takes of each of the five sounds of each of the twelve original ships from the ship's own measures and nothing else (python3 with numpy, and ffmpeg), and screens them. None is in the hangar until you keep it: with the bridge running, open `http://127.0.0.1:4180/audition`, hear each take beside the sound the ship has now, and keep or bin it. [world/ships/sound/README.md](world/ships/sound/README.md) says how a ship's facts become its sounds and what the screening measures.

## Docs

- [PRODUCT.md](PRODUCT.md): what the product is and does today.
- [bridge/recorded/README.md](bridge/recorded/README.md): what each Herdr was checked against.
- [docs/listing.md](docs/listing.md): draft text for the plugin marketplace, awesome-herdr and npm. Nothing in it has been submitted.
- [world/ships/contract.md](world/ships/contract.md): the ship contract.
- [world/ships/sound/README.md](world/ships/sound/README.md): the sound foundry and the audition.

## Licence and credits

herdr-world's own code and original designs are under the [MIT licence](LICENSE).

- `bridge/recorded/herdr-core-0.1.23.openrpc.json` is herdr-core's own description of its API, copied unchanged from [herdrdev/herdr-core](https://github.com/herdrdev/herdr-core), and is under the Apache License 2.0 as herdr-core is. It is used by tests only and is left out of the package.
- three.js, in `vendor/three/`, is under the MIT licence (`vendor/three/LICENSE`); the copy of Mapbox Earcut inside it is under the ISC licence (`vendor/three/LICENSE-earcut`).
- The meshoptimizer encoder, in `vendor/meshoptimizer/`, is under the MIT licence (`vendor/meshoptimizer/LICENSE.md`). Only `world/blender/pack.mjs` uses it; neither the bridge nor the page loads it.
- The fonts in `world/fonts/` are under the SIL Open Font License 1.1; each family's notice and licence text is in `world/fonts/licenses/`.
- The engine sounds in `world/ships/*/sound/` were generated for this project with ElevenLabs from written descriptions; none is taken from a film, series or game. They are not under the MIT licence: ElevenLabs' terms let them be used only as part of herdr-world, not taken out and used or passed on as sound files on their own. The TARDIS's sounds were synthesised for this project from scratch and are under the MIT licence like the code. So is everything the sound foundry makes (`world/ships/sound/`): its takes are worked out from the original ships' own measures with no sound library or generator, and a take kept on the audition page replaces that ship's generated sound with one under the MIT licence; `world/ships/sound/audition.json` lists the ones kept.
- This is a fan-made project. The twenty guest ships and the crew's two droids are likenesses built by hand for it, in code and in Blender, after the films, series and games they come from, down to the markings their originals carry. Their names, designs and marks belong to their owners. herdr-world is not affiliated with, sponsored by or endorsed by any of them, and the MIT licence does not cover those names, designs and marks.
