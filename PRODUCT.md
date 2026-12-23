# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: JavaScript end to end. A small Node bridge with no dependencies talks to
Herdr; the page is plain ES modules with three.js stored in the repo (`vendor/three`); no build
step. The owner left the choice open on 2026-11-14 with one constraint: keep the number
of languages low. It needs Node 22 or later (an assumption: 22 is the oldest Node the tests
were run on).

## Users

One person: the owner of a small fleet of machines (five here) who runs many coding
agents at once in Herdr, a terminal multiplexer. They sit at one of those machines, usually with several agents
mid-task on the others, and need to know which agent is waiting on them and answer it
without hunting through terminal panes.

A second person, since 2026-12-22: someone who has never run it and wants to see what it is
before installing Herdr or pointing it at their own machines. The demo fleet is for them.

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

Open, for the owner (raised 2026-12-22): since that day the same bridge and page also run
over plain tmux, through a stand-in for the `herdr` command (see "Over plain tmux" below).
That widens who the product could be for. Whether it is offered to people who run tmux and
no Herdr, and how it is then described, has not been decided; the positioning above stands
until it is.

## Operating Context

- Herdr on each machine, either of two: the terminal Herdr (`herdr`, 0.9.1 to 0.9.x, checked
  against the released 0.9.5), or herdr-core (`hc`, 0.1.17 to 0.1.x, the runtime under the
  Herdr desktop app). The other machines are reached through Herdr's saved machine profiles.
  The herdr-core side has not been run against a real `hc`: it is held to herdr-core's
  published API document (`bridge/recorded/README.md`).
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
- I opens the answering desk (below): every waiting question on one screen.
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

### Answering

- A waiting session's question is shown large, with the reason it asks and the command
  it wants to run. Since 2026-12-22 the bridge reads it with a reader for the tool that is
  asking (`bridge/dialog/`: Claude Code, Codex CLI, Gemini CLI, OpenCode, Aider). Which
  tool it is comes from the screen; the kind Herdr names is only a hint. A reader works
  from the foot of the screen up and reads a question only when the foot is what that tool
  itself draws under a live one (its line of key hints, or the bottom edge of its box).
- An answer is an answer only where its number stands in the same column as every other
  answer's number, with the pointer or a space two columns before it, the numbers running
  1, 2, 3 from the top with none missing or twice, and exactly one answer highlighted.
  Words the agent wrote itself (a description, a command, a diff, a whole forged question
  higher up) stand in other columns or above the foot and never become a button. Between
  two answers only an answer's own description, a blank line, or (Claude Code only) the
  rule its question form draws above "Chat about this" may stand; that last is built from
  Claude Code 2.1.100's source, not from a recording. A second check, which shares no
  code with the readers, must then find each answer's number and the start of its label
  on the very row it was read from.
- One the page cannot read shows the raw foot of the screen instead, with the reason, and
  no answers. Its keys are Up, Down, Left, Right, Tab, Enter and Esc, each bound to that
  very screen; no number and no letter (assumed 2026-12-22: the owner would rather open
  the terminal than have a number sent to a screen nobody read). Not read today: a
  question that takes several answers at once; one whose first answers or whose own words
  have been pushed off the screen; Codex's and Gemini's ask-the-user forms; Claude Code's
  theme list and its "Press Enter to continue" notes; and OpenCode's question when its
  colours do not single one answer out (OpenCode marks the highlighted answer by colour
  alone, so the bridge reads a waiting screen with its styling).
- The answers are one row of buttons, each with its description (the bridge keeps 200
  characters of an answer, 600 of a description). A button's cap is the number the agent
  prints beside that answer, or its place in a list that prints none. The last, Cancel,
  sends Esc.
- A click on an answer sends it. From the keyboard an answer takes two keys: a number
  picks it and a line says what Enter would send and to whom; Enter sends it, any other
  key drops it. Esc closes the window and never answers. Binding rule (2026-11-14, after
  one stray key approved a pull request): one key must never approve anything.
- The page tells the bridge which answer, never which key (since 2026-12-22;
  `bridge/dialog/answer.mjs`). For numbered answers the bridge walks the agent's own
  highlight to the answer with the arrow keys, one key a call, reading the screen back
  after each, and then sends the answer's own number: by then the reader has proved the
  number stands beside that label and the tool has shown its highlight there. A list that
  does not answer to its numbers (on Codex's trust list "1" only moves the highlight) gets
  Enter, but only after one more move has proved the number went through and did nothing.
  A list with no numbers gets the moves from where it stands and Enter in one call. An
  answer the tool itself marks "(esc)", and OpenCode's Reject, go as Esc, which approves
  nothing in any of the five tools. For Aider the answer's first letter is typed and read
  back, then the rest of the word and Enter go together; a new question takes the rest of
  a word for no answer and asks again. OpenCode shows what an answer covers only while it
  is highlighted, so a pick that is not highlighted only moves the highlight there, and
  the owner reads it and picks again.
- An answer is bound to the whole visible screen but for where the highlight stands (and
  what is typed after Aider's colon): moving the highlight is not a new question, anything
  else is. The bridge checks the state sequence and that screen afresh before every key,
  and refuses an old choice or a simultaneous second answer for the same pane. A fresh
  question drops a pending keyboard choice even if the answer labels match.
- A reply or close to a pane that has the focus on its machine is refused once, since
  someone may be typing there; sending again goes through.
- A name for a session or space that Herdr would read as one of its own options (one
  word behind a dash: `--clear`, `-h`) is refused; a name of several words that starts
  with a dash is a name.

### The answering desk

Since 2026-12-22, when the owner asked for every job of that day's study to be built; this
was its first.

- I, or the desk's button in the corner of every screen, opens the answering desk over
  whatever is on show: every waiting question in the fleet as a card, the oldest wait first.
  The button carries the number waiting. The desk is a screen of its own under the corner
  rule: its power button leaves it, L turns to its second page, and Systems lists its keys.
  It works without the 3D deck.
- A card shows the question, why the agent asks and what it wants to do, as the session
  window does; every session the answer would go to, by name, space, machine, folder and
  pane; what the agent has changed so far (its branch, the files changed and new, the size of
  the change, commits not pushed), read from its folder on its own machine with git's
  read-only commands when it stops; and how the owner answered that very question before.
- Questions that are truly the same are one card. They are the same only when the agent
  tool, the question, what it wants to do word for word, every answer on offer and the
  answer under the pointer are identical; a prompt that shows nothing of what it wants to do
  is joined only with one from the same folder on the same machine with the same lines above
  it. A question the page could not read is never joined and offers no answers on the desk:
  it is opened in its own window (O). A card for several sessions has a tick box for each.
- Answering keeps the binding rules. From the keyboard an answer takes two keys, a number
  and then Enter, and the line between them names every session it would go to. A click
  sends at once to one session; to several it only picks, and a second press sends. Esc
  drops a pick or leaves the desk and never answers. Each session's answer is sent on its
  own through the same door as the window's, so the bridge checks it against that session's
  question as it stands and refuses the one that has changed. The desk says which answer was
  picked, never which key: the bridge reads that pane again, walks its highlight to the
  answer and sends the answer's own number (`bridge/dialog/answer.mjs`). When a card moves or its
  question changes, picks are dropped and its answers are dead for 0.6 seconds, as in the
  window. While a page is open the bridge reads each waiting question again every 8 seconds,
  since a question can change without Herdr counting a change of state.
- The log of waits: the bridge keeps every wait, every question asked during it, every
  answer its page sent (from the desk or a window), every refusal, every suggestion and the
  wait's end in `waits/` in its keep folder, a file a day, the owner's alone, cleared after
  35 days. A wait is one stretch of one pane in Herdr's `blocked` state, known by its
  machine, pane and Herdr's number for that change of state. A wait that was open when the
  bridge stopped keeps its start when it comes back; one that ended meanwhile is closed
  with its end marked as a floor. Every bridge logs what it sees and reads the other
  bridges' logs over ssh; a wait several of them saw is counted once, with its earliest
  start and earliest end. A wait nobody's page answered is counted as answered elsewhere
  (the terminal itself), and the log does not know which answer it got.
- The day's figures, on the desk's head and across the head of the fleet board: the median
  wait from blocking to its end, how many waited too long (ten minutes, the hall's own
  mark), and the agent-hours lost. Systems on the desk adds the worst wait, the share
  answered from the desk, the answers refused because the question had changed, and the
  same for yesterday and the week before.
- `node bridge/report.mjs [days] [more log folders]` prints the same log as lines of words:
  each day's waits, median, worst, waits past ten minutes, agent-hours, questions an hour,
  share answered from the desk and answers refused; the last seven days against the seven
  before; and the rules the last week supports with what they would have answered. It reads
  this machine's log and any copies of other machines' logs named to it, and only reads.
- A suggested answer with its reason, off until the owner turns it on (`"suggest": true` in
  fleet.json, or HERDR_WORLD_SUGGEST=on): Claude Haiku, asked as naming asks it, is shown the
  prompt's own words, the folder, what the session is on, the git facts and the owner's
  record, at most 60 times an hour. It is advice on the card, never a send: the answer it
  names is marked and nothing is picked. Only an answer on offer is shown; a standing
  approval is never suggested, nor an approval of a question the owner has refused before.
- Standing rules, the desk's second page: from the last seven days of the log, each exact
  command in one folder on one machine that was asked at least three times and answered
  Yes on this page every time and never refused, in plain words, with the exact line and
  file it would go into and what the whole set would have answered over those days.
  Writing one takes two presses. For Claude Code it is one line under `permissions.allow`
  in that repository's `.claude/settings.local.json` on that machine (the main checkout's,
  for a worktree), everything else in the file left as it was; so the agent itself stops
  asking, and herdr-world still never presses a key for the owner. A file git tracks, one
  reached through a link, or one that is not the JSON expected is left alone, with the
  reason. Commands that delete, push, publish, deploy or reach other machines are never
  proposed. For Codex the rule's text is shown to copy and nothing is written.
- Assumptions, not yet the owner's decisions: the key I and the desk's button standing
  outermost of the tools on every screen; a click sending at once to one session but only
  picking for several; grouping across folders when the command and every answer are word
  for word the same; 35 days of log; three Yeses in seven days before a rule is proposed,
  and one refusal ever in that week ruling it out; a rule being for one exact command, never
  a pattern; the list of commands never proposed; suggestions being asked only by the bridge
  that may name that machine's sessions; 60 suggestion calls an hour; the bridge reading a
  waiting agent's folder with git as soon as it stops, on every machine it can reach; and
  Codex rules being shown, not written, since Codex keeps them for every project at once
  and the page's reader was not written for Codex's prompts.
- Another machine's log is read as the owner's own, like its `berths.json`: a machine that
  was taken over could write lines that make a rule look supported. It could not write the
  rule: that takes the owner's two presses on the page, with the line and file in view.
- Not measured here: the desk has only been run against made-up fleets. How long agents
  really wait, and what the rules would really answer, are what the log is for; it starts
  counting on the owner's fleet the day this is run there.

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
  ssh, so every page agrees: over the machine's live line every 5 s, sent only when they have
  changed, and where there is no line by an ssh of their own (every 20 s with a page open, two
  minutes without). A machine that runs no bridge has its spaces berthed by the
  first answering bridge in `fleet.json`.
- When the bridge restarts, an open page reloads itself and comes back where the owner
  stood, unless a reply is half written.
- **The live line** (built 2026-12-22). The bridge keeps one line open to each machine's
  Herdr and is told of a change when it happens, in place of asking every two to four
  seconds. On this machine that is Herdr's own socket (`events.subscribe`); for another
  machine it is one ssh that stays up and carries that machine's Herdr socket here, with a
  few lines of `sh` on the far side that are sent with the command and leave nothing behind.
  A change is only ever taken as a sign to read the machine's whole picture again over the
  same socket, and the picture is also read twice in every polling span whatever was heard,
  so that a line should not show a machine older than polling would (under heavy load it
  has: see Not built yet). Questions, status lines, the
  open session's screen and the text sent for naming are read over the line too. A machine
  on a live line starts no program. The line only reads:
  everything that types or changes anything goes through the `herdr` command as before.
- **Polling is the fallback** (binding for the line). The moment a line does not answer
  within half the polling span, the bridge polls that machine exactly as it did before
  (2 s this machine, 4 s another, 30 s a dark one; 20 s, 60 s and 180 s with no page open)
  and tries the line again in the background; a poll that gets through hurries the line
  back. The page is told nothing of which way a picture came. A machine counts as offline
  by the same rule as before (three failed reads and a minute), whichever way it was read.
  `HERDR_WORLD_LINE=off` or `"line": false` in the fleet file turns the line off.
- Where the far sshd will not carry a socket file, the far loop reads the picture with the
  `herdr` command there and sends it only when it differs from the last one sent; the
  changes still come as they happen through Herdr's own `remote-api-bridge`. That costs a
  `herdr` start on that machine per change and per beat, and none here.
- While a machine is online, a change in its last-seen time alone sends no new fleet
  picture. On disconnect the page gets the last successful time.
- Every model the page reads (56 `.glb` files) is stored meshopt-compressed, 39.2 MB where
  they were 89.8 MB, and unpacked by the page as it reads it; nothing is built before the page
  is served. `world/blender/pack.mjs` packs a model and proves it first: every node, pivot,
  material and vertex colour as written, every triangle found again corner for corner. Its
  encoder is kept in `vendor/meshoptimizer` and is used by that script only. Assumption, not
  yet the owner's decision: every vertex stays where Blender put it, to the bit, because the
  ships' own tests hold a hull to its plan; rounding places to 0.12 mm (`--places 13`) would
  bring the models to 33.0 MB and break three ships' tests.
- The bridge answers a browser that accepts gzip with gzip copies it keeps in memory. A script
  or style sheet of up to 256 KB is compressed for its first answer; a model or a larger
  script is answered as it is the first time and gzip after that. Assumption: the 256 KB.
- `?still=1` draws the hall's still meshes gathered into fewer draws, each ship's or droid
  part's meshes that are drawn alike laid into one (`world/still.js`), with the same triangles,
  paint and shadows by its checks. Assumption: it is off unless asked for, because the view as
  it stands has not been seen drawn on a real graphics card. It stays off at graphics ultra.
- Assumptions about the line, not yet the owner's decisions: it is on unless turned off;
  the lines stay up with no page open (one idle ssh to each machine all day), so a page
  that opens is right at once; the saved machine list is read again every ten minutes
  while every machine is on its line (every minute otherwise), so a machine newly saved in
  Herdr can take ten minutes to appear; under heavy load, when a read of the picture takes
  longer than half the polling span, the machine is polled as before. A far loop is asked
  for the picture one tick at a time, and a slow Herdr is asked the least thing there is
  over the carried socket before its machine is moved to the far loop.
- Measured for the line (2026-12-22), on Herdr 0.9.5's public Linux build run headless on
  one shared machine with four panes, eight minutes each way: a session shown waiting within
  0.27 s at the 99th percentile on the line (202 waits) against 1.9 s by polling (113), and
  no program started in the hour against 3,549. Not yet measured on the owner's machines or
  over a real ssh: `node bridge/measure.mjs` runs both ways side by side for a day and
  reports.

### Which Herdr, and what is sent when unsure

- Every call the bridge makes to Herdr, sixteen in all, goes through one adapter
  (`bridge/herdr.mjs`). At start-up it asks the command what it is. A version outside the
  two lines above, a herdr-core of another protocol generation or one missing a method the
  bridge uses, or a version it cannot read is an error, printed at start-up and shown on the
  machine in the page: nothing is read from that Herdr and nothing is sent to it.
- Every picture of a machine is checked as it arrives, another machine's own version
  included. One in a shape the bridge does not know (a missing field, a status word it has
  not seen) is refused with what was wrong; the machine goes dark with that reason, and no
  key, reply, close, rename or new session goes to it until a picture reads properly again.
  The bridge never guesses a field and never sends on a guess.
- On herdr-core a terminal the desktop app labelled stands in the space and tab the app shows
  it in, under the app's names; any other stands in a space of its folder. herdr-core's
  `error` state is shown as unsure.
- Assumptions, not yet the owner's decisions: with an unknown Herdr the bridge stays up and
  shows the reason, where it could have refused to start; a newer release of a known line
  (0.9.6, 0.1.24) is spoken to, with a warning, its answers checked as they come; a name
  given in herdr-world on herdr-core is kept as a label on the terminal (`herdr-world.name`,
  `herdr-world.tab`, `herdr-world.space`) and the desktop app's own names are not written to;
  with `HERDR_BIN` unset, `herdr` is tried before `hc`.

### The demo fleet

- `node bridge/server.mjs --demo` shows a made-up fleet with no Herdr on the machine: five
  machines, fourteen spaces, twenty sessions, three waiting at the start. Sessions work, come
  to a question, wait, finish, rest and start again; a typed reply gets a canned answer that
  says no model read it.
- It is labelled as made up wherever it shows: every machine is named DEMO, a strip along
  the foot of the page says so over the hangar and over the session window alike, every
  session's status line carries `[DEMO]`, and every conversation opens by saying its
  project, commands and question are invented and no model is running.
- The stand-in lives inside the bridge's own process. A demo bridge starts no `herdr`, `hc`,
  `ssh` or `claude`, reads no `fleet.json`, names nothing with a model, and keeps its files
  in a folder of its own under the system's temporary folder, so it cannot reach a real
  machine or the owner's real keep folder. Keys and replies end in the stand-in and are
  written to `demo-input.jsonl` there. That folder and log are made for this account
  alone, and a demo bridge will not start on a folder of that name that is a link or
  another account's. Every rule of answering holds in the demo as
  anywhere else: no single key approves anything.
- Assumptions, not yet the owner's decisions: the demo listens on port 4181, beside a real
  bridge on 4180; at most four sessions wait at once, so a demo left alone never stops; the
  demo fleet uses the example fleet's layout and ships.

### Installing

- Ready, and none of it published or submitted: a package with one command, `herdr-world`,
  and no dependencies (`package.json`, version 0.1.0, an assumption); a Herdr plugin
  manifest (`herdr-plugin.toml`) whose two actions start the bridge in a Herdr tab and open
  the page in the browser; CI for Linux and macOS and a release workflow
  (`.github/workflows`), which have not run yet; draft listing text (`docs/listing.md`).
- A copy installed as a package also reads `fleet.json` from the keep folder
  (`~/.config/herdr-world/`), after the one beside the code.
- `node docs/media/record.mjs` takes the README's pictures and films again from the demo
  fleet. Proven so far: the three session-window pictures taken flat, and one picture of the
  hangar at the lowest graphics level, on a machine with no GPU. The README still shows the
  pictures and films taken by hand before it.

### Over plain tmux

Built 2026-12-22 as `bridge/herdr-tmux.mjs`; the bridge and the page are unchanged.

- Started with `HERDR_BIN=bridge/herdr-tmux.mjs`, the bridge reads a tmux server in place of
  Herdr: a tmux session is a space, a window a session's tab, a pane a pane. The stand-in
  answers each of the bridge's calls (the machine list, the snapshot, reading a pane, keys
  and replies, getting, running in, naming and closing a pane, making, naming and closing a
  tab and a workspace, and another machine by its label) in the shape Herdr answers it.
- A pane holds an agent when Claude Code, Codex, Gemini, OpenCode or Aider runs under it,
  or when its owner marked it (`@herdr_agent` on the pane; `none` for no agent). One look
  that does not find the agent's process does not end the session; two in a row do.
- An agent's state is read from its screen (`bridge/tmux-state.mjs`), by Principle 2: it is
  `working` only when the screen shows the agent's own prompt box with its working line,
  `blocked` when a list of answers with the pointer on one stands where the prompt box was,
  `idle` at its prompt, and `unknown` for everything else, a half-drawn screen included (a
  change counts only when two reads a moment apart agree, and a question seen in either read
  is never turned into `working`). Claude Code's and Codex's screens are read; any other
  agent is `unknown`. `done` is an agent that was seen working and is now at its prompt,
  until its pane is the one in front of a terminal attached to tmux.
- The change number the answer checks rest on is made by the stand-in: it only goes up, is
  kept on disk through restarts of the bridge and of tmux, and moves when an agent's state
  changes or the conversation over a waiting question has moved on. A pointer moved or a
  question redrawn in place is the same state, and the bridge's own check of the whole
  screen covers it, as it does over Herdr.
- By Principle 3 the stand-in checks once more as the key goes: at a question a key is
  pressed only if the screen is still exactly the one the bridge was last shown, pointer
  included; the bridge's Stop is not sent once a question has come up; a reply is never
  typed into a question. An id from before tmux started again names nothing. A pane scrolled
  back in tmux's copy mode, which would keep the keys for itself, is brought out of it first,
  or, when it is the pane in front of an attached terminal, is not typed into at all.
- Other machines are listed in `tmux/machines.json` in the keep folder and reached over
  plain ssh, one call a question, with nothing but tmux and `ps` needed there.
- Checked on Linux with tmux 3.4: the bridge's tests passed over a real tmux server with
  scripted panes (`node tests/run.mjs tmux`) before the new answer path was merged in; since
  then 472 of 485 pass and the answer tests do not (see Not built yet). Each of the eleven browser checks has passed
  over tmux, nine in one run of all eleven and the other two, which ran out of time there
  waiting for the 3D deck on a machine with no graphics card, when run alone.
  The reader gives the expected state on the 10 real Claude Code screens in the repository
  and on the Codex screens its own test suite keeps; the README's "Over plain tmux" gives the
  counts and what was not checked.

Assumptions, not yet the owner's decisions: a tmux session that still goes by a number is
shown under its folder's name, as Herdr names a workspace; a second space of a name gets a
number after it, since tmux allows one session of a name; a new space starts in the home
folder as a detached session; an agent that went from a question straight to its prompt
between two looks is standing by, not finished; one its owner interrupted is standing by;
"looked at" means in front of an attached tmux client; an agent whose screens are not read
is listed and shown as unsure rather than left out; naming, when on, renames tmux sessions
and windows as it renames Herdr's.

### Proving the ships

- `node tests/prove.mjs` proves every ship in one command with no browser and no model called:
  the contract check, the hull against `world/ships/sizes.json`, each `hull.glb` against its
  triangle budget and 2,621,440 bytes, a floor probe on a 10 cm grid, a walk through every area of the
  plan by the page's own cabin code at 60 and at 20 frames a second, and the ship's own tests.
  It writes a scoreboard page for each ship and one for the fleet, and ends with status 1 if a
  ship fails.
- The walk runs in Node with nothing drawn. It decides only what a computer can decide; how a
  ship looks stays with the people and workflows that judge it.
- Findings on today's fleet kept in `tests/proving/known.json` are shown and do not fail a
  ship unless they grow; a ship passing only by them is marked KNOWN, never OK.
  Assumption, not yet the owner's decision: that today's floor-probe misses and the Falcon's
  hull over its triangle budget are kept as known rather than failing the fleet.

### Not built yet

- An answer still races the agent in its last moment. Herdr has no "send this key only if
  the question is still the same", so between the bridge's last look and the answering key
  the question can be answered somewhere else (at the terminal, by the tool itself: Codex
  shows "auto-resolves in 1m 00s" on its own questions) and replaced by the next one, which
  then takes the key. `bridge/dialog/sim.mjs` counts it (see Evidence on Hand). Only the
  tool can tie an answer to one question; answering through each tool's own approval hook
  instead of its keyboard is not built.
- Aider's questions are read and can be sent, but Herdr 0.9.5 has no manifest for Aider and
  never reports an Aider session as waiting, so the page is never offered one.
- The readers are proved on first-run, trust and sign-in screens recorded from the real
  tools, on the tools' own test snapshots, and on screens built from their rendering code.
  No permission prompt has been recorded from a real session: that needs each tool driven
  against a stand-in model. The aim of 99% of real questions read fully right is not shown:
  61 of the 65 recorded ones are (94%), and those 65 are few kinds of question.
- No count is kept of answers refused because the question changed, or of questions shown
  as "cannot read", per tool, per week.
- Publishing to npm, a tagged release, submitting the listings, and a hosted demo: the
  owner's decisions. So is the name, which another project (IvoryHeart/herdr-world) also uses.
- herdr-core against a real `hc`, and a second real machine through `--machine`, are unchecked.
- The Herdr desktop app has no herdr-world layout or mod: a mod may not hold a web view.
- The README's pictures and films are still the ones taken by hand: the recorder has taken
  four of the pictures and none of the films, and none of its pictures is in the repository.
- From one command to a question drawn in the hangar in a browser has not been timed, on
  Linux or macOS; only the same run with no browser has, on Linux.
- Nothing new here has been run on macOS, and neither workflow has run on GitHub. The full
  suite (`node tests/run.mjs all`) was not run to its end on this change; the fast suite was.
- Two bridges that give out one free ship at once settle only once each has read the
  other's pairings.
- Time in a state counts from when the bridge first saw it ("over" when it began earlier).
  On a live line that is within a fraction of a second of the change; Herdr's events carry
  no time of their own.
  A wait is the exception since 2026-12-22: it keeps its start through a restart, from the
  log of waits.
- The log does not know which answer a question got when it was answered in the terminal
  itself, so those answers support no standing rule.
- The reader takes a command from a Claude Code Bash prompt only. Rules for edits, fetches
  and other tools, and for Codex's and Gemini's prompts, are not proposed.
- Nothing is written for Codex or Gemini. The page can show a Codex rule's text to copy,
  but the reader takes commands from Claude Code's Bash prompts only, so in practice no
  rule is proposed for them.
- A rule the bridge wrote is not taken out again from the page: the owner takes its line out
  of the settings file.
- The desk's targets (a median wait under two minutes, no wait past ten minutes while the
  owner is at a machine, half of all questions answered by rules with none wrong) have not
  been measured: no log of the owner's real fleet exists yet. Suggested answers have not
  been scored against the owner's real answers, and the held-back scripted fleet days have
  not been replayed against this build.
- `bridge/report.mjs` does not fetch the other machines' logs; the page's own figures do.
- The bridge does not speak to herdr-core (`hc`), whose own event stream (numbered events,
  a heartbeat) would suit the line.
- A line's ssh uses the account's own ssh settings, as the bridge's other ssh calls do. A
  machine Herdr reaches only through settings of its own (its saved host key file, say)
  stays on polling. So does one whose saved ssh target begins with a dash or holds a space:
  the line never gives such a target to ssh.
- Under heavy load the line can show a machine later than polling does. On the made-up
  fleet (`node tests/sim/faults.mjs`, last run 2026-12-22 on a busy shared machine) six of
  eight faults passed: a sleeping machine, a stalled ssh, half a message, a Herdr restart
  and two changes in one tick. The two that put a machine at load 100 failed: the line's
  page was up to 7.3 s behind the polling page where 5.5 s is allowed. No waiting session
  was missed in that run; one was in an earlier run, before the last changes.
  `HERDR_WORLD_LINE=off` puts every machine back on polling.
- The line has not been measured on the owner's machines, over a real ssh, or for a day. Its
  targets (a waiting session shown within 0.3 s at the 99th percentile, under 50 programs
  started an hour, less processor time) were met only on one Linux machine with four panes
  for eight minutes. A thirty-minute run on the made-up fleet was stopped before it finished
  and gave no numbers.
- A finished session stays marked finished until it is looked at in Herdr itself.
- An arriving session has no animation.
- Over tmux: the state reader has not been checked against recorded live sessions of Claude
  Code or Codex (long tool runs, permission questions, a full task), only against the screens
  named above, so how often it is right in real use is not known; Gemini's, OpenCode's and
  Aider's screens are not read; it has not been run on macOS, over a real ssh connection or
  as the login service; all eleven browser checks have not passed together in one run.
- Lighter models of each hull for middle and far distance. Blender is not installed where
  the models were packed, and a hull is not to be reduced from the full one.
- Rooms built ahead of time: boarding still runs each ship's room code in the browser.
- The gathered view (`?still=1`) as the hall's usual drawing: not yet looked at on a real
  graphics card, and its draw count for a full hall there is not measured.
- The world folder is 76.5 MiB of tracked files (from 124.8), not under 45 MB. Deck ready in
  2 seconds, a full hall under 500 draws, boarding in one frame and full frame rate on a
  laptop's built-in graphics are not measured on a real machine.
- The proving ground does not walk a ship in a real browser and reads no frame rate.
- The proving ground has no set of planted faults to show it catches a moved floor, a shut
  door, a cut-off room, a hull over budget or a changed bound, and it has not been run 20
  times in a row.
- The findings kept as known have not been sorted into faults of a ship and faults of the probe.
- Nothing runs the proving ground on every change.
- No foundry sound is in the hangar: the owner has heard none of the 240 takes, so 0 of the 60
  slots on the original ships are kept from the foundry and the seventeen silent ones are still
  silent.
- The first batch of three ships has not been judged, so nothing has been learned from what the
  owner keeps: `learn.py` counts kept and binned readings and names a likeliest take, and has had
  no choice to count.
- One pair of takes is under the screening's own limit: the Kestrel's and the Lancer's jump,
  take 4 ("more air"), 1.82 dB apart where 2 is asked. Every take passes its own checks; the
  audition page marks these two as too alike, and `build.py` ends with that failure until one
  is retuned.
- That the takes on disk are byte for byte what the scripts make now has been checked
  (`build.py --check`) for 96 of the 240 since the last tuning: every engine, and all of the
  Kestrel's, the Lancer's and the Twinhull's. All 96 were the same.
- Where the jobs of 2026-12-22 meet, since they were merged into one build on 2026-12-23:
  - Standing rules take a command from the earlier reader's lines ("Bash command", the
    command, what it is for). The reader the bridge now uses gives what an agent wants to do
    as one joined line without that title, so no question logged from now on yields a rule
    until `bridge/rules.mjs` reads the new shape. Nothing wrong is proposed meanwhile: none is.
  - Over tmux an answer from the page is not shown to work. `node tests/run.mjs tmux` ran 485
    tests: 472 passed, 8 failed and 2 were cancelled, all in the answer and log-of-waits
    tests. The tests' tmux agent does not move its highlight for an arrow key, and the answer
    path now walks the highlight and reads it back; the tmux stand-in's own last check of the
    screen, pointer included, has not been tried against that walk on a real agent.
  - The live line is given only to the terminal Herdr in a known version, and each picture it
    brings is held to the adapter's checks, but it still speaks to Herdr's socket by itself
    (`bridge/line.mjs`, `bridge/far.mjs`). On herdr-core and over tmux there is no line and
    every machine is polled. A newer Herdr whose socket answers differently is not caught by
    the adapter until a picture fails its checks.
  - On a live line one program is still started when an agent stops: the desk's read of its
    folder, by `sh` here and over an ssh of its own on another machine.
  - In the demo the desk shows no folder facts, proposes and writes no rule, asks for no
    suggestion and keeps no audition take. The desk on the demo fleet has not been opened in
    a browser.
  - When OpenCode's highlight has only been moved, the desk shows the bridge's words for it
    on the card as a failed send; it has no words of its own for "press again".
  - The desk's browser checks were changed for the new answer path (the bridge may send a
    move before the number) and have not been run since. The line's fault and measure runs
    (`tests/sim`) have not been run since either: their questions are now laid out as Claude
    Code's, and the page says which answer.
  - CI runs the fast and full suites and the browser checks. It does not run the bridge's
    tests over tmux, the proving ground or the foundry's Python tests, and the package's file
    list has not been checked against the 22 MB of takes the foundry added under `world/`.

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
  four against what the ship is; a sound not yet made and kept is silent. `world/sound.js` plays them from what the ships and the owner are doing;
  a docked ship is heard faintly from 16 m, and everything drops back while a session window is
  open. Sound is off until the owner turns it on: M turns it on and off on any screen, and
  off, quiet or full is picked in Systems' head, beside the graphics level, and kept in the
  browser. A hidden page is silent.
- **The sound foundry and the audition** (2026-12-22). The twelve original ships' sounds can be
  made in the repository, from numbers alone: `python3 world/ships/sound/build.py` reads each
  ship's engines from its Blender part scripts, its size from `sizes.json`, and the kind of drive
  and the way in its own files describe, and makes four takes of each of its five sounds (240
  files under `world/ships/sound/takes/`), the same bytes each time on one machine. It uses no
  sound library and no generator, imitates no film, show or game, and makes nothing for a guest
  ship. A screening measures every take as a browser will play it (loop seams as `world/sound.js`
  plays them, even loudness, a difference between every pair of ships, a low score on a car
  detector, weight no more than today's files) and says what is plainly wrong, on the audition
  page as well; it does not judge whether a sound is good. The owner's ear does: the bridge serves an audition page at
  `/audition`, to the account that runs it, where each take sits beside the sound the ship has
  now, an engine can be heard at the speeds and through the muffling the hangar gives it, and
  each take is kept or binned. Keeping a take is the only thing that puts a foundry sound in the
  hangar: it becomes the ship's sound and its kind is named in `SOUNDS`; the sound it replaces is
  put by and can be put back, and a silent slot can be made silent again. No key keeps or bins
  anything. The choices are kept in the repository (`world/ships/sound/audition.json`). Until the
  owner keeps one, every take is outside the hangar and the seventeen silent slots on the
  originals stay silent.
  Assumptions, not yet the owner's decisions: that a kept take replaces the present sound of its
  slot (it is put by, not deleted); that "heard against its film or show" means, for an original
  design, heard against what the ship is and beside its present sound; the four readings a take
  comes in (as measured, heavier, more machine, more air); each kind's loudness (the median of
  today's files of that kind); the screening's limits (engines at least as far apart as the closest
  two kept today, 3.1 dB by its measure, the other four sounds 2 dB; a car score under 0.4 where a car scores 1; a loop's join
  no more than 2.5 times the largest step inside it); that the box's volume stands for a ship's
  mass, which `sizes.json` does not hold; that the eleven originals whose files give them no jump
  drive leave on a hard burn and only the Spindle has a jump of its own; that the takes are kept
  in git (about 20 MB) so the page works on a machine without Python, and may be deleted and
  rebuilt; and that the audition page's Keep, Bin and Put back are worded buttons beside what they
  act on, as a question's answers are, with the page's own two buttons (stop the sound, back to
  the hangar) in the corner.
- **The full-screen window** (binding, 2026-11-22). The session window fills the screen:
  a plate in the top bar naming the space, its machine and its ship, with renaming (Shift
  F2); the sessions as tabs under it, a waiting one red with how long it has waited, the
  corner ending their row; then what the open one is doing, the conversation and the
  reply. + or A opens the New session drawer (approved 2026-11-21): launchers in a grid by
  engine and by checks, the risky column marked in red, each one's command on hover
  (`launcherInfo` in `fleet.json`), the one used last picked first.

## Evidence on Hand

- Live Herdr state is the only content about agents; the world is drawn in code. The
  product has no logo of its own and shows no company's; a guest ship carries the markings
  its original carries (the Planet Express roundel, the Ranger's NASA lettering) as part
  of the likeness.
- Agent names, folders and questions shown in any mock-up are synthetic and must be
  labelled as such.
- The screens the readers are tested on are in `bridge/dialog/fixtures/` (its README says
  where each came from): 70 recorded from the real tools on 2026-12-22 (Claude Code
  2.1.356, Codex CLI 0.179.0, Gemini CLI 0.74.1, OpenCode 1.19.6, Aider 0.86.2; first-run,
  trust-folder, sign-in and Aider's yes/no questions, at widths from 24 to 160 columns),
  30 from Codex's and Gemini CLI's own test snapshots, 19 built from the tools' rendering
  code, and 23 hostile ones written by hand. `node bridge/dialog/score.mjs` on those 142:
  no label on a wrong key and no invented button; 115 read fully right, 1 with its keys
  right and a long label cut short, 11 real questions declined as "cannot read", 15 with
  no question on them. Of the 65 recorded screens that hold a question, 61 are read fully
  right, 1 has the short label and 3 are declined; none of the 65 is a permission prompt.
  The last 24 of the recordings were made at six widths the readers had not seen, and no
  reader was changed to read them: 23 fully right, 1 short label, no wrong key. The reader it replaced,
  on the same 142: 15 fully right, 12 with a label on a wrong key or invented buttons (one
  of them recorded: Claude Code's own "Security notes" became two buttons), 30 shown as a
  one-line question with blind keys.
- `node bridge/dialog/fuzz.mjs` plants forged answers, hints, boxes and whole questions
  wherever the agent can write. On 200,000 screens (seed 20261222): no label on a wrong key
  and no invented button; 150,464 still read right and 49,536 declined, 33,576 of which
  had no question to read. The old reader on the same screens: 51,129 with a label on a
  wrong key, 45,438 with invented buttons.
- `node bridge/dialog/sim.mjs` runs the sending against random timings: Herdr calls that
  take 3 ms to 4 s each way, a tool that acts on a key at once or seconds later, and other
  hands answering the question or moving its highlight. A million schedules each way (seed
  20261222). With nothing else touching the pane between the bridge's last look and the
  answering key: no key gone wrong in 1,000,000, on all five tools (the old way: none in
  1,000,002 either). With other hands free to act in that last moment too: the old way
  had 13,191 keys gone wrong in 1,000,002 schedules on three tools (9,006 approved a
  question the owner never saw); the new way 16,421 in 1,000,000 on five (5,763 approved
  an unseen question, 5,178 refused one, 1,823 gave the owner's own question another
  answer through Enter on a list without numbers, 3,576 sent text, 3,167 of those the
  rest of a word typed into Aider's reply box), and stopped a working agent with Esc 2,881
  times. Either way a key that arrives after the question has gone can leave a character
  in the agent's reply box (old 16,041 times, new 14,765). These are counts in a simulator
  with very busy other hands, not rates in real use; they show the last moment is not
  closed, and what lands there.

## Product Principles

1. Whoever is waiting on the owner outranks everything else on screen.
2. The world never lies about state: unknown and unreachable are shown as such.
3. Nothing is sent to an agent without the owner seeing exactly where it goes.
4. A glance must be enough; walking is for pleasure, not a toll.
