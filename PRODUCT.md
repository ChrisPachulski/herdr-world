# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: JavaScript end to end. A small Node bridge with no dependencies talks to
Herdr; the page is plain ES modules with three.js stored in the repo (`vendor/three`); no build
step. The owner left the choice open on 2026-11-14 with one constraint: keep the number
of languages low.

## Users

One person: the owner of a small fleet of machines (five here) who runs many coding
agents at once in Herdr, a terminal multiplexer. They sit at one of those machines, usually with several agents
mid-task on the others, and need to know which agent is waiting on them and answer it
without hunting through terminal panes.

## Product Purpose

herdr-world turns the fleet's live agent state into one first-person 3D place: a hangar
deck. Each machine has a wedge of the hangar, each Herdr workspace (a space) is a ship
berthed there, and each agent (a session) is one of that space's tabs. A session that is
waiting on the owner is visible from across the hangar and can be answered on the spot.
Success: the owner sees who needs them within a few seconds of looking, reaches that
session in one move, and answers it without opening the terminal.

## Positioning

It is a view over the terminal Herdr the owner already runs, not a separate agent
runner: every session in the world is a real pane on a real machine, and every reply
typed in the world goes to that pane or is refused with the reason.

## Operating Context

- Herdr 0.9.5 on each machine; the other machines are reached through Herdr's saved
  machine profiles.
- herdr-core (`hc` from 0.1.21) in place of Herdr where only it is there, or where `HERDR_BIN`
  names it. Every call to either goes through `bridge/herdr.mjs`, which checks the version and
  the shape of each answer, says what it does not know, and types nothing into a Herdr it does
  not know.
- Herdr reports each agent as `idle`, `working`, `blocked`, `done` or `unknown`, with
  no timestamps, so time-in-state is tracked by the bridge.
- The bridge refuses a typed reply to a blocked agent; a dialog is answered with keys.
- The always-on machine holds the hub of the hangar.
- A machine that is often unreachable is shown dark, not hidden.
- Each machine that runs a bridge has its own copy of the code and its own `fleet.json`
  (not in git; `fleet.example.json` is the template). Setting one up is in the
  [README](README.md). A bridge running on the example fleet puts this machine at the hub
  under its own host name and leaves the other four as examples that match nothing and stay
  dark, so no saved Herdr machine or host is ever taken for one; a machine without Herdr
  starts the bridge anyway, says so, and is shown as having no Herdr.

- `herdr-world demo` runs the real bridge and page on a made-up fleet of five machines and
  twenty sessions (`demo/`), with no Herdr needed. It says on every screen that it is made up, and
  has no way to reach a real Herdr: answers go to the stand-in's input log.

## Capabilities and Constraints

### The hangar

- A round hall: the ship podium in the middle of a plaza, the fleet round it nose in on
  two tiers, each machine a wedge under its own name, level on a horizontal banner hung high
  behind it above its ships and their banners. Only ships that hold a space are out; the rest
  wait in the stores, under the fleet wall of machines and urgent sessions.
- A horizontal banner above each ship names its space and ship, with a lamp for each
  session in its state's colour: needs you, finished, unsure, working, standing by. Every
  name in the hall, a machine's or a space's, hangs level (owner's request, 2026-11-30):
  wide and readable across the hall, turned to face the owner, grown with distance and drawn
  solid in an open-hall overlay pass over ships and hulls—depth-tested against each other and
  behind the fleet board ring—so every name stays readable without flickering. A waiting
  session raises a projection over the nose with its question and answers; after ten minutes
  it says "WAITING TOO LONG". A machine that does not answer is dark, with when it was last
  seen.
- The hall is sleek and open (owner's request, 2026-11-25): the glass wall has one slim
  post under each of the dome's ribs and nothing across it, with no catwalk. The dome has
  20 slim ribs and nothing hung from them, with one lit rim round its open eye (since
  2026-11-26). Every machine with ships has a grand ramp up to its terrace,
  splitting its floor ships either side, between low glass rails lit in the machine's
  colour, with a few lit chevrons flat on it pointing up and the way up on the floor at the
  foot. Berths are marked with a fine line; no corner brackets and no wedge tints.
- A crew gallery runs all the way round under the terrace, behind its whole face (owner's
  request, 2026-11-26), so the owner can walk the full loop, crossing the stores lane
  through a door at each end. Its glass is one-way: a dark mirror of the hall from the
  plaza, clear from inside, where the hangar is seen through it; it is solid only where a
  ramp leans on it. Each machine has its own stretch, its crew bay, with a sliding door in
  from the plaza beside its ramp (no cut), its name level over the door, benches and racks of
  parts along the back wall, and a thruster in a cradle under a hoist. A console by the
  glass lists the machine's sessions, most urgent first; F on it opens the first.
- The hangar is one end of a station: behind the stores rise its tower and the spine to a
  turning habitat ring with solar wings, and docking arms climb away from both flanks,
  with nav lights and shuttles on their rounds (since 2026-11-24).
- The giant is the fifth world of eight round its sun, Lantern (since 2026-11-24). The
  near worlds show as small discs in their phases, the far ones as steady coloured points
  that keep to the sun's path and creep against the stars; there is a belt, a red
  companion star, a comet, and now and then a meteor. The giant has four moons. A live
  chart of the whole system hangs over the stores' doorway, marking where the hangar is.
- The hangar is in orbit round a ringed gas giant (since 2026-11-24): the giant holds
  its place in the window while the stars, the ring and the sun wheel past, about eleven
  minutes a time round. Each time the sun rises on the left, crosses the glass ahead of
  the podium, sets behind the giant for most of a minute, and is down for about three
  and a half minutes, when the hall's own light comes up. The giant's face goes full to
  crescent and back, and the moons' with it; the hall's shadows follow the sun.
- A compass points to whoever needs the owner, and shows only while someone does.
- Getting about: walking builds to a jog, Shift runs, Space jumps, G glides up to 90 m,
  and 1 to 5 glide to a lookout over a machine's ships. N answers the waiting session
  faced; on a ship faced it walks up to the ship and opens its session that needs the
  owner longest, or else its first; on a crew bay's console it opens that machine's most
  urgent session; with none of those faced it goes to the next one that needs the owner
  and opens its window. Tab always goes to the next one that needs the owner, whatever is
  faced.
- Twelve service droids roam the floor as scenery, with no state colour: seven astromechs
  and five protocol droids, modelled in Blender (`world/droids`). An astromech stands
  upright on two legs and leans back onto a third to roll; a protocol droid walks in short,
  stiff steps with its hands held before it. Most often they go to a job, beside a docked
  ship or at a bay's bench or thruster, and work there for a while with an arm out and a
  spark at its tip; they go in and out of the bays' doors.
- A pilot stands by each ship that holds a space with a session (since 2026-12-07, the owner's
  wish for "pilots ... milling about around their ships when they're active"; `world/people`):
  a skinned, animated figure that idles, strolls about its ship, stops to look the ship over,
  and stays inside the box painted round its ship on the floor or the terrace (the owner,
  2026-12-07: "The pilots need to be inside their square of their ship"), 0.65 m in from the
  line so not even a saluting elbow crosses it, in what the hull leaves free there; it never
  leaves the box to reach the owner, it turns to them where it stands. It keeps off the hull, a waiting session's emitter and beacon, the ramps,
  the droids' working places and the owner. By gesture alone it follows the ship's sessions: one
  needing the owner and it turns to the owner and salutes, again after a gap of its own (8 to 14 seconds), the salute and the figure's own greeting by turns when it has one; one working and it is busy at the
  ship; else it strolls. It wears no state colour. It goes when its ship takes off and is back
  when the ship is home. It can be met (since 2026-12-07, the owner: "animated figures that can
  be interacted with"; then "they should simply salute"): an owner who comes within about 12 m on
  its floor is noticed, and the pilot stops, turns to them, salutes once and stands easy turned to
  them while they stay, then goes back to what it was doing (let go at 15 m); a pilot whose ship
  needs the owner turns and salutes from any distance. It is faced as a ship or its sign is, by
  the dot and from as far (110 m), the dot near the figure enough, and F or a click on it (N too) opens
  its ship's session by N's rule on a ship (the one that has needed the owner longest, else the
  first); of two pilots by one ship the second opens the session after that one if there is
  another. Opening approves nothing. While the window is open the pilot stays turned to the owner
  and idles; when it closes the pilot carries on. Systems lists the key on the deck screen.
  No two pilots move as one (the owner, 2026-12-08: "All the pilots do the same action - it's more than a little off putting"): each keeps its own steady timings, plays its standing clips from its own point and at its own rate, picks among its figure's idles, looks and habits when the figure has more than one, and greets after a delay of its own, a second pilot of the ship at least half a second after the first.
  Assumptions the owner may change: the 12 m (let go again at 15 m), one salute per approach, the
  8 to 14 seconds between salutes for a ship that needs the owner, N on a
  pilot doing what F does, and the second pilot's session. The twelve original-design ships (the
  first twelve of `world/ships/index.js`) each have one pilot, a copy of `world/people/pilot.glb`
  (`world/people/README.md` says what a file must be): the helmeted astronaut, generated and
  auto-rigged with a paid generator the owner approved and written by `world/people/pilot.py`
  in one command (the owner, 2026-12-07: "the astronaut for the default spaceships is great").
  A guest ship, modelled on a film, show or game, has a pilot only when the ships' own cast
  names one or two for it, and nobody otherwise, also when its cast files do not load (the
  owner, 2026-12-07: "we shouldn't have the default astronauts out there for everyone - just the default ships - every IP ship should/will get their own"). The owner confirmed the astronaut's licence to publish on
  2026-12-08. The plain stand-in made in Blender here stays beside it as `standin.glb`,
  read in its place when `pilot.glb` is not there.
  Assumptions, not yet the owner's decisions: a finished or unsure session leaves the pilot strolling; pilots come and
  go with the crew's graphics setting (not at low); the droids do not give way to pilots, so a
  pilot steps aside when a droid comes up to it; later figures come from an image-to-3D
  generator and an auto-rigger, with the Mixamo bone names.
- Built in Blender (since 2026-11-30, the owner's request; `world/blender`, with the droids' own
  kit): what stands in a crew bay (the thruster in its cradle under the hoist, the benches, the
  racks and their crates, the console), the ship podium, the face and great door of the ship
  stores, the tow's two lifters, the station outside the glass (its tower, spine, habitat wheel,
  solar wings and docking arms) with its shuttles, and the rocks of every belt. Each is a model
  with bevelled edges and its own shade baked in, painted by the page; the page keeps what is
  light or drawn on them (signs, screens, stripes, numbers, glows, beams). The gas giants' cloud
  tops and the moons' and solid worlds' ground are read from maps of structure baked in Blender
  (`world/blender/worlds`): each world keeps its own colours and shows its own face of the map,
  by its seed. The hall's shell (its glass, posts, ribs, rails, ramps and terrace) stays as
  drawn: sleek and open, as the owner asked on 2026-11-25.

### Boarding and the rooms aboard

- F or a click on a ship or its sign boards it; B boards the ship nearest the middle of
  the view. A dip to dark of under half a second and the owner stands inside. Nothing is
  asked or announced (owner's decision, 2026-11-22).
- Every one of the 32 ships has rooms of its own, walked into or (Duck Dodgers' Ship,
  the USS Enterprise, The Iron Giant) beamed into. F works the control under the dot. One
  Esc steps outside. On foot, in a room or before the doors, Space jumps as on the deck, at
  the room's measure (about 0.9 m up), with the head kept under whatever is drawn over it.
- In a room's water (the TARDIS's pool) one wades down the steps, floats where it is too deep to
  stand, and swims the way one looks with W A S D. Space goes up, and out over the side where the
  owner faces it; C or Ctrl goes down; walking at a ladder climbs it. The corner has a button for
  the same and shows its keys by itself the first time. A breath lasts three and a half minutes:
  after the first a ring of bubbles shows what is left, in the last half minute the view's edge
  softens, and at its end one floats up to the air. Nothing is lost by it, and any breath above water
  fills it in seconds. In the water C does not change the ship.
- Sitting at the helm shows the seat's card (Take off, the sessions, "New session here")
  and opens the latest session's window. A ship with no space offers to start one.
- Getting out sets the owner down on the deck beside the ship; turned to it, F boards it
  again, though they stand inside its outline. Sitting down under a canopy shuts it, and
  take-off first shuts whatever stands open (the canopy, the ramp, the ladder) and leaves
  the berth once it is shut (since 2026-11-29).
- H, or the wheel button in the corner, goes straight to the helm (since 2026-11-24): from
  the deck it boards the ship faced, or the one B would board, and sits the owner at its
  helm; aboard, from any room, a dip to dark and they are sitting there. The card and the
  latest session's window come up as on sitting down. The TARDIS, flown from anywhere in
  its console room, puts the owner by the console with its monitor listing the sessions.
- Aboard any ship, N does the same as H (owner's call, 2026-11-28: "pressing N should
  immediately take you to the pilot chair for work"), from any room, the porch, orbit, or
  a flight seen through the windows; the dip to dark lasts under half a second. With a
  window open N is still the next that needs the owner, and in the seat it does nothing.

### Finding a session

- The start screen lists the fleet while the deck loads. Sessions remain usable if the
  3D view cannot start. A click or Enter on a search result opens its window.
- The magnifier or K opens search. Command K or Ctrl K works in a reply box too.
  Search includes machine, space, ship, session, pane, folder, status and question.
  The oldest waiting question comes first, then other questions, finished sessions,
  runs of at least 30 minutes, unsure sessions, other work and idle sessions.
- The browser tab shows the number waiting. Systems offers desktop alerts while the
  page is hidden, off by default. They announce a new wait or finish without naming
  the session or including terminal contents.

### The session window

Its layout is a binding commitment (see Brand Commitments). Beyond that:

- Sessions are tabs in Herdr's tab order; Left and Right (or [ and ]) move between them, from the reply box too while it is empty.
- The open session gets one plain sentence on what it is doing, a note of the last thing
  this page sent it, and what it is for ("Goal: ..." or "You last asked: ..."). The
  conversation follows as prose, the terminal's furniture left out. There is no raw
  screen view.
- The conversation keeps the layout the agent's terminal gives it (owner, 2026-12-01: "it
  should mirror this viewport"): a table is a table, with its head and each cell's words
  whole; a heading is a heading; bold, code and a quotation are shown as the agent styled
  them; and Claude Code's own grey notes ("Thought for 15s") are dimmed. The bridge reads
  the screen with its styling for this.
- The reply box names where the reply goes. Ctrl C stops a working agent (the page sends
  it Esc). The agent's status line heads the window's Systems page.
- Draft text belongs to its machine and pane and survives a reload in the same browser
  tab when session storage is available. Images stay with that pane while the page
  remains open. A late send result leaves later edits and attachments alone.
- Images go with a reply (since 2026-11-25): pasted into the reply box or dropped on the
  window, up to four, PNG, JPEG, GIF or WebP up to 10 MB each, shown as thumbnails that
  can be taken out again. Each is written at once to the agent's own machine, under
  ~/.cache/herdr-world/pastes (over ssh for another machine); its path goes into the reply
  under the text. Pastes older than seven days are cleared out of this machine's folder at
  the bridge's start-up, once a day while it runs and before each paste, and out of another
  machine's folder only when the next image is pasted to that machine. Claude Code attaches
  it as an image; Codex opens it with its view_image tool.
- The Razor Crest, the Millennium Falcon, the Enterprise and the TARDIS skin the window
  in their own look; every other ship shows the deck's colours.

### The answering desk

- J, or the tray in the corner, on any screen: one full-screen queue of every waiting question
  across the fleet, oldest first. A card says on its left how long and where the answer goes
  (session, machine, space, folder), and on its right what is asked, why, what would run and
  the answers as buttons. It works without the 3D view. Esc leaves it and answers nothing; O opens
  the session's own window, and the desk is back when that closes.
- Questions that are the same to the letter share one card, which lists every session it goes
  to; any of them can be unticked. The same means the whole dialog as the agent's screen shows
  it, the same kind of agent and the same folder. A dialog that is not whole on its screen is
  never put with another. Each send is checked by the bridge on its own, so a session whose
  question has changed is refused while the rest go through, and the card says which.
- The answers, and what is said when a question could not be read or its cursor is in a text field,
  are the session window's own. Nothing is suggested in either of those two cases.
- A click on an answer sends it; from the keyboard it takes a number, then Enter. An answer
  counts only on a card that has stood still with the same words for 0.7 seconds, and an
  answered card keeps its place while the pointer is on it, so a second click never lands on
  the question that moves up.

- **Suggested answers** are advice and are off until the owner turns them on, for that machine, in
  Systems on the desk: off, your past answers, or those and Claude. Turned on, a line under a
  question's answers says which one the owner has always given to the very same command, and how
  often, and, on a card for one session, the branch its folder is on, the commits not pushed and
  what the agent has changed there so far (`bridge/facts.mjs`). The folder is read once for a
  question, while it waits, one folder of a machine at a time and for at most fifteen seconds, with
  git alone over the path the rules use (another machine's over its ssh); a folder is not
  trusted to run code for the bridge, so git takes no locks, runs no file-watcher hook, hook,
  pager, external diff or text converter of the repository's, fetches nothing a partial clone
  left out, and has the machine's own filters (git-lfs) switched off for the read; a repository
  whose own settings name a filter or say it is a partial clone is not read at all. These are the
  ways git is known to run a repository's programs, each with a test; it is not a proof that
  there is no other. A read that fails says nothing, and the demo reads no folder.
  Assumptions, not yet the owner's decisions: these facts stay part of suggested answers, so
  with those off no folder is read; the branch and the commits not pushed are not sent to
  Claude. With Claude, a question the log
  cannot speak to goes to Claude Haiku with what it would run, the folder and the names of the
  changed files, at most 40 times an hour, and what the command touches comes back with it. A
  suggestion is no button: it never picks, sends or moves an answer. A yes is never suggested to
  what the owner has refused before, nor to a command that deletes, publishes, pushes, or reaches
  beyond the project.
- **Standing rules** (R on the desk) are drawn from the wait log: a command with at least three
  yeses in one folder, on at least two different days, and not one no anywhere, put in plain words with the line it would be in the
  agent's own settings. What deletes, publishes, pushes or reaches beyond the project is never put,
  and only commands that check or build are put with anything after them. The page says what the
  rules would have done to the log so far, right and wrong, what it cannot know (an answer given at
  the terminal is not recorded), and the same with each day judged only by the days before it.
- herdr-world writes a rule only with `"rules": true` in the fleet file, and only once the owner has
  been shown its very line and file: Claude Code's `.claude/settings.local.json` in that
  repository, or a rules file of its own for Codex, which holds on the whole machine. It can be
  taken back from the same page. Then the agent itself stops asking; herdr-world still presses
  nothing for the owner.

### Answering

- A waiting session's question is shown large, with the reason it asks and the command
  it wants to run. One the bridge is not sure it read says so and shows the foot of the screen
  instead, with keys that name only themselves.
- The answers are one row of buttons: each numbered answer with its description (the
  bridge keeps 600 characters of each), or Up, Down and a named Enter for an arrow-key list. The
  last, Cancel, sends Esc. No button carries the words of another key's answer and none is made
  from what the agent wrote: Claude Code, Codex CLI and Grok are read by rules written against
  recordings of the real tools (`bridge/screens`, scored by `node bridge/screens/score.mjs`).
  `node bridge/fuzz.mjs` hunts for bugs in those rules on made-up screens, with look-alike answers
  planted wherever the agent can write; what it counts is never a score.
  Grok has no Cancel, as its Esc answers nothing, and its last answer, which turns all asking
  off, is never a button. A question of Grok's that takes several ticks has none, as Herdr calls
  that session working.
  A tool nobody has recorded, such as Gemini CLI, Aider or OpenCode, gets no answers to press: its
  question is shown as one that could not be read, by the foot of its screen and plain keys.
- A click on an answer sends it. From the keyboard an answer takes two keys: a number
  (both digits of one past the ninth) picks it and a line says what Enter would send and to whom; Enter sends it, any other
  key drops it. Esc closes the window and never answers. Binding rule (2026-11-14, after
  one stray key approved a pull request): one key must never approve anything.
- A reply or close to a pane that has the focus on its machine is refused once, since
  someone may be typing there; sending again goes through.
- A fresh question drops a pending keyboard choice even if the answer labels match.
  The bridge rechecks the state sequence and the dialog before sending an answer,
  and refuses an old choice or a simultaneous second answer for the same pane.
- An answer to Claude Code, Codex CLI or Grok is sent so that losing a race is harmless
  (`bridge/answer.mjs`): the bridge moves the tool's pointer, reads the dialog again, and takes
  the answer with keys that on any question come up since end on its refusal or its empty text
  field. Such a question can be refused, and is never approved. With Grok
  it is left unanswered: an answer is given from inside the card's own text field. On a question that could not be read a key is
  pressed as it is, once its screen is seen not to have changed. Known and not mended: when someone
  moves the pointer at the terminal itself while an answer is on its way, the keys take the row
  the pointer was moved to, which can be another answer, or an approval of a question that came up
  since (`node bridge/race.mjs 30000 1 hands`; kept as a todo test in `bridge/answer.test.mjs`).

### Sessions and spaces

- New session (+ or A in the window, or "New session here" at the seat): a launcher from
  the drawer, or any other one word (a letter first, up to 32 characters), is typed as it stands into a new tab in the same
  workspace and folder, so its meaning stays in that machine's shell profile. If no agent
  comes up the tab is closed and the shell's words are shown.
- Closing a session closes its pane. X or the window's red power button only asks; the
  closing takes a second press, on a button the keyboard does not start on. The bridge will not close a
  machine's last terminal.
- F2 renames the session (its Herdr tab, or its pane when other sessions share the tab), Shift F2 the space (its workspace), in place.
  A blank name hands it back to the namer.
- Sessions and spaces name themselves (since 2026-11-25). A machine with a bridge has its
  own named by that bridge alone; one without, by the first bridge that answers: a session once it has done something, from its screen and its
  agent's own title; a space from its sessions. Names are two or three words in Title Case,
  written into Herdr as tab and workspace labels, so the Herdr window shows them too. A
  named session is looked at again only after it has moved on and half an hour has passed,
  and renamed only when its topic has changed. A name the owner gave is never touched.
  Claude Haiku names them, run on the bridge's own machine with no tools, hooks or plugins,
  at most 40 times an hour; `"names": false` in fleet.json, or HERDR_WORLD_NAMES=off, turns
  it off, and the bridge says at start-up which it is. The example fleet ships with it off.
- New space (F at the podium, Shift N, or the New space button): a ship from the stores,
  shown turning over the podium, then the machine it will serve, a folder, a name and a
  launcher. The bridge makes the workspace, `cd`s to the folder and types the launcher;
  if no agent comes up it closes the workspace again.
- Change ship (C facing a ship that holds a space, or its button; the owner's request,
  2026-12-08): the same sheet, showing only the ships in the stores. The space, and any
  sharing its ship, moves to the one picked; droids take the old ship back to the stores and
  bring the new one out to its berth. It works aboard too (C or its button in the seat or
  the room, while the ship stands docked; the owner's call, 2026-12-08): once the bridge has
  moved the space, the owner is set down on the deck beside the ship, as getting out does,
  since no ship is towed with the owner aboard.
- A new space whose ship could not be told to the bridge that berths its machine still
  starts, and says so (the owner's call, 2026-12-08): that bridge may berth it with another
  ship until it answers, and Change ship then sets it.
- Droids then tow the ship out of the stores to its berth, one tow at a time. When a
  space closes its ship is towed back in, once it is home and empty.

### Flights and systems

- Take off (T) flies to one place: the system of the space berthed with the ship.
- Every flight is a short film (owner's request, 2026-11-25), paced to be enjoyed, not
  rushed (2026-11-26), but without dead air (2026-11-28): the rise off the berth takes a
  second and a half, so it is about twenty seconds from spool-up to the jump. A Skip button (or Space) during any of it goes straight to the end: the helm
  in orbit going out, the ship on its berth coming home. The owner is taken outside
  to watch the ship wind up and lift from the plaza, pass a camera beside its way out,
  be chased out of the mouth, and hang in space with the station behind before it jumps; back
  in the room for the ship's own jump through its windows, and still in the room as it
  comes out into its path round the planet, in orbit: no shot from outside there
  (2026-11-28). Home is watched from outside the same way: pulling away from the planet,
  in for the jump, then in through the mouth and settling on its berth, watched from the
  plaza, before the owner is back in the seat. Each cut comes up out of black. The TARDIS keeps its own: fading from
  its berth and into orbit, and the time vortex between.
- Every space has its own solar system, worked out by rule from its name as first seen
  (`world/systems.js`), so every machine shows the same sky and a rename keeps it.
- The space's first session is the planet; every other session is a moon. A waiting body
  pulses red. The ship circles whichever session is open; 1 to 9 fly to one and open its
  window, which works there as on the deck. V looks out and back in. B is home.
- The TARDIS is flown from its console (a lever out, the handbrake home). The box fades
  from its berth into the time vortex, the space's sessions rising through it as credits.

### The bridge, berths and machines

- The bridge serves the page on 127.0.0.1 only, and gives it only to the account that runs the
  bridge (macOS and Linux let it tell); where the system gives no way to tell, the page is
  refused to everyone unless the bridge is started with HERDR_WORLD_ANY_ACCOUNT=1, which gives
  it to any account on the machine. No other site may frame it.
- One pool of 32 ships serves every machine, one space to a ship. A bay has eight berths
  (four at the hub); a ship keeps its berth, and one new to a bay takes the lowest free
  berth that fits by `world/ships/sizes.json`. Guest ships go first: a space on a default ship
  moves to a guest as soon as one is free, unless the owner picked it with Change ship, or
  picked that ship for a new space while a guest was free (the owner's call, 2026-12-08). Only when a bay or the pool runs out do spaces
  share a ship.
- A machine's spaces are berthed by its own bridge; the others read those pairings over
  ssh (every 20 s with a page open, two minutes without), so every page agrees. A machine that runs no bridge has its spaces berthed by the
  first answering bridge in `fleet.json`.
- When the bridge restarts, an open page reloads itself and comes back where the owner
  stood, unless a reply is half written.
- The bridge keeps a wait log on disk: every wait, every question and every answer sent from a
  page, refused ones too. Time in a state counts from when the bridge first saw it ("over" when
  it began earlier) and goes on through a restart of the bridge. A waiting question is read
  again, since it can change while the agent's state does not: six seconds after it came up with a
  page open, then less and less often, down to once in 45 seconds, in place of the read of that
  session's status line. With no page open it is once in 20 seconds down to once in five minutes.
  The other bridges' logs come behind the read of their pairings.
- The day's figures, off that log, stand at the head of the fleet board in the hall and in Systems
  on the desk: the median and the worst time from waiting to answered, the hours sessions have
  stood waiting, and the share answered from the desk. An answer counts on the day it was given;
  "over" marks a wait that began before any bridge was looking.
  `node bridge/report.mjs` prints the same figures a row a day, the last seven days against the
  seven before, and the commands that have support for a standing rule, by the desk's own rule. It
  only reads the log.
- The bridge hears of changes on this machine as they happen, over a line kept open to its
  Herdr's socket. Lines to the other machines, each that machine's socket brought here by one shared
  ssh, are off until `"lines": true` in the fleet file. Nothing is installed there. Where there is
  no line, or it is down or late, the machine is polled at the usual rate instead, so the page is
  never behind what polling alone would show. While a machine is online, a change in its last-seen
  time alone sends no new fleet picture. On disconnect the page gets the last successful time.

### Not built yet

- Two bridges that give out one free ship at once settle only once each has read the
  other's pairings.
- A finished session stays marked finished until it is looked at in Herdr itself.
- An arriving session has no animation.

## Brand Commitments

- Original look. It must not copy Steve Edson's Herdr world.
- Look chosen by the owner on 2026-11-14: the Station Deck take of Outpost, a hangar deck with a
  heavy Star Wars theme. The theme comes from the setting; the
  twelve default ships, the station and the lettering are original designs;
  none copies a film's character, craft or logo.
- The crew's droids: since 2026-11-30 (the owner's call) each is a likeness of a film's
  droid, as close as a model allows, built from that film's own frames: the R2-series
  astromech and the 3PO-series protocol droid. They carry no name and no film's character;
  their shells and panels are in the crew's own colours, and their lamps stay plain white,
  never a state colour.
- Guest ships: twenty ships the owner named. Since 2026-11-15 (the owner's call) each is a
  likeness of the ship it was named for, as close as simple shapes allow, under that
  ship's own name: Rocinante, Slave I, Ebon Hawk, Millennium Falcon, USS Enterprise,
  Arwing, Milano, Naboo Royal Starship, Duck Dodgers' Ship, Hail Mary, Ranger, Endurance,
  Invisible Jet, The Iron Giant, Serenity, TIE Fighter, Planet Express Ship, Razor Crest,
  Bebop and TARDIS.
- The TARDIS is the owner's easter egg (2026-11-15): the tenth Doctor's, bigger on the
  inside: a police box at twice the size of the show's prop, opening on the console room,
  corridors, a wardrobe, a library, a pool and the zero room.
- Shown publicly (the owner's call, 2026-12-02). The guest ships and the droids stay, under
  their names, as fan-made likenesses in a public repository, and the README says so: the
  names and designs belong to their owners, herdr-world is not affiliated with or endorsed
  by any of them, and its licence (MIT) covers only its own code and original designs. The
  page itself is still served on localhost only.
- **The corner** (binding, 2026-11-22). Every screen's buttons sit together in one row at
  the top right, all one size, as icons, ordered by importance with the most important
  outermost: a screen's red power button is always outermost, Systems sits just inside
  it, and the rest run inward in falling order. A button's name and key show only on
  hover or keyboard focus. Y opens Systems over the whole screen and lists every option
  and every key of that screen, a button's key taken from the button itself. Nothing else
  on a screen explains keys: no key strip, legend or worded button, and no explanation of
  keys everyone knows (Enter, Esc, the arrows, Ctrl C). `world/corner.js` is the one element
  that does this, on every screen. Two exceptions stand (the owner's call, 2026-12-08): the
  facing prompt on the deck, which names what the dot is on and the key that acts on it, and
  the Skip button of a flight or a tow.
- **Graphics** (2026-12-06). Systems' head on every screen, the start screen's too, carries
  the graphics level: low, medium, high and ultra in a row, least to most, the one drawn now
  in copper, what each leaves out on hover or focus, and one line saying a new level draws
  the picture again. Ultra is everything, the curved glass's reflections included; each
  level below leaves out more. Medium until the owner picks one; the bridge keeps the pick
  for that machine, and the page loads again where the owner stood.
- **Ship sounds** (2026-12-17, redone 2026-12-18). A ship may have up to five sounds of its own,
  in `world/ships/<id>/sound/`: the way in, the cabin, the engine, the launch and the jump.
  Only sounds the owner has heard against the ship's film or show and kept go in; `SOUNDS` in
  `world/sound.js` lists them, and anything not listed is silent. The first round (160 files)
  was taken out the day it went in: every ship sounded like a car. Every ship but the
  TARDIS has an engine, picked against its film or show where the library has one and
  otherwise against what the ship is; the TARDIS has its wheeze for its launch and jump, made
  from nothing but numbers. Most ships also have their way in, cabin, launch and jump, each picked from
  four against what the ship is; a sound not yet made and kept is silent. On 2026-12-22 the owner took,
  as made and without hearing them first, the even take of the synthesiser (`world/ships/synth/`) for the
  seventeen slots the twelve original ships still had silent: eleven on the Tug, the Twinhull and the
  Wasp, and the Mule's and the Trident's launch, the Lancer's cabin, the Halo's way in and the Spindle's
  cabin and way in. Every original ship now has all five sounds. `world/sound.js` plays them from what the ships and the owner are doing;
  a docked ship is heard faintly from 16 m, and everything drops back while a session window is
  open. Sound is off until the owner turns it on: M turns it on and off on any screen, and
  off, quiet or full is picked in Systems' head, beside the graphics level, and kept in the
  browser. A hidden page is silent.
- **The full-screen window** (binding, 2026-11-22). The session window fills the screen:
  a plate in the top bar naming the space, its machine and its ship, with renaming (Shift
  F2); the sessions as tabs under it, a waiting one red with how long it has waited, the
  corner ending their row; then what the open one is doing, the conversation and the
  reply. + or A opens the New session drawer (approved 2026-11-21): launchers in a grid by
  engine and by checks, the risky column marked in red, each one's command on hover
  (`launcherInfo` in `fleet.json`), the one used last picked first.

## Evidence on Hand

- Live Herdr state is the only content about agents; the world is drawn in code. Where a
  surface wants real grain (leather, wood, brushed metal, moulded enamel) it wears a
  photographed public-domain material set (`storyboard/wear/sets`, sources listed there). The
  product has no logo of its own and shows no company's; a guest ship carries the markings
  its original carries (the Planet Express roundel, the Ranger's NASA lettering) as part
  of the likeness.
- Agent names, folders and questions shown in any mock-up are synthetic and must be
  labelled as such.

## Product Principles

1. Whoever is waiting on the owner outranks everything else on screen.
2. The world never lies about state: unknown and unreachable are shown as such.
3. Nothing is sent to an agent without the owner seeing exactly where it goes.
4. A glance must be enough; walking is for pleasure, not a toll.
