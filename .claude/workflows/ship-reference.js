export const meta = {
  name: 'ship-reference',
  description: 'Rework one ship against frames of its source footage: references, matched shots, audit, plan, build, verify, judge, fix',
  phases: [
    { title: 'References', detail: 'frames of the ship from its source, inside and out', model: 'sonnet' },
    { title: 'Concepts', detail: 'generated concept references, kept on hand (Codex image tool)', model: 'haiku' },
    { title: 'Plans', detail: 'canonical deck plans, the layout source of record', model: 'sonnet' },
    { title: 'Match', detail: 'shots of the current ship matched to each reference frame', model: 'sonnet' },
    { title: 'Score', detail: 'the fleet instrument: live ship first, the build last (Codex Sol)', model: 'haiku' },
    { title: 'Audit', detail: 'every difference from the source (Codex Sol)', model: 'haiku' },
    { title: 'Plan', detail: 'the rework, split into parts (Codex Sol)', model: 'haiku' },
    { title: 'Build', detail: 'one Codex Sol lane per part, the hull among them', model: 'haiku' },
    { title: 'Verify', detail: 'check, tests, walk, probes, fresh pairs', model: 'sonnet' },
    { title: 'Judge', detail: 'fidelity against the frames, and craft (Codex Sol)', model: 'haiku' },
    { title: 'Fix', detail: 'apply findings in Codex Sol, re-verify in Sonnet' },
    { title: 'Rejudge', detail: 'final verdict (Codex Sol)', model: 'haiku' },
  ],
}

const S = args
// Fix rounds run until the rejudge says ship at TARGET or better, at most ROUNDS in all.
const TARGET = S.target ?? 7
const ROUNDS = S.rounds ?? 2
const CAP = "\n\nBudget: finish in about 60 tool calls. If the job is not done by then, stop and return what is left in problems; a fresh agent picks it up."
const D = S.dir
const R = S.refs
const H = S.ships
// While an agent works it runs only the ship's own tests: its folder's and ships.test.mjs, which holds
// every ship's shared tests (about 90 s). The full suite takes 15 minutes or more on the shared
// machine, and fleet.sh merge runs it before any merge anyway. Both go through the machine's heavy-job
// runner (one suite at a time on the machine, queued by priority, lane = the ship); its last line gives the
// run, exit, verdict and log, and the same command again attaches to a run in progress or reuses it.
const HEAVY = `bash ~/.claude/tools/heavy/heavy suite --lane ${S.id} --no-stream`
const SHIP_TESTS = `cd ${D}/wt && ${HEAVY} -- world/ships/ships.test.mjs $(git ls-files --cached --others --exclude-standard world/ships/${S.id}/ | grep -E 'test\\.mjs$')`
const FULL_TESTS = `cd ${D}/wt && ${HEAVY}`
const TESTS = `the ship's own tests green (green: heavy's last line says exit 0 and verdict pass or known-todo; if the call times out, run the same command again and it picks the run up; \`${SHIP_TESTS}\`, the only tests to run while you work; the full suite, \`${FULL_TESTS}\`, runs once, as your last step, and only when \`git status --short\` shows a change outside world/ships/${S.id}/, world/ships/${S.id}.js, world/ships/sizes.json and .claude/walks/)`
// A wall-clock limit for the Sonnet stages: past it, what is left goes to the next fix round.
// A walk is green on more than its own lines: the rig's run.mjs also fails a run (exit 1, a FAILED:
// line each) for a shader that did not compile or link and for anything the page wrote with
// console.error, since what such a shader should draw is simply missing and no leg notices.
const WALK_GREEN = `WALK PASSED, AREAS MISSED: none, no FAILED: line, and heavy's last line for the run says exit 0 and verdict pass. A FAILED: line that names a shader program or a console.error is never the walk's fault: fix it where this ship's own code causes it, report it in problems where it does not, and never change the walk to hide it`
const TIMEBOX = (min) => `\n\nTime limit: run \`date\` first and return within ${min} minutes of it. Give any one failure two attempts at most; then leave it, name it in problems with its failing line, and move on: the fix round after the judges takes it. At the limit, stop and return what you have.`
// An original design has no source to match: its references are real craft of its kind, and it is
// held to the TARDIS's standard instead of to a film.
const SOURCE = S.original ? 'real craft of its kind (the references) and the standard of the TARDIS interior' : 'its source'
const OWNER = S.original
  ? 'It is an original design and stays one. The owner judged every ship but the TARDIS "subpar" and asked for the TARDIS level of care for all of them; with no footage to follow, references of real craft of its kind make it believable.'
  : 'The owner judged every ship but the TARDIS "subpar" and asked for the TARDIS level of care, using the actual source footage as reference: "I want to stay as faithful to the actual spaceships as possible."'
const CTX = `
You are working on ONE ship in herdr-world, a three.js world: ${S.name} (id \`${S.id}\`), modelled on ${S.after}. It is already built and live. ${OWNER}

Paths (absolute; use these, never ~/herdr-world itself):
- Worktree (branch ship-${S.id}, off main): ${D}/wt
- Private walk rig: ${D}/rig (run.mjs, lib.mjs, walk.mjs, common.mjs, walk-with-berth.mjs; reference walk w-falcon.mjs; read ${D}/rig/README.md first). It uses the PORT you give it.
- Private keep: ${D}/keep
- Scratch for notes, logs and screenshots: ${D}
- Reference board (frames of ${SOURCE}): ${R}/board.md, frames in ${R}/frames/
- Matched pairs (reference left, ours right): ${D}/pairs/
- Design file: ${D}/design.md

Required reading before any code: ${D}/wt/world/ships/contract.md (all of it), the PRODUCT.md entries about ships, the ship's code (${D}/wt/world/ships/${S.id}.js and ${D}/wt/world/ships/${S.id}/), and as structure references world/ships/falcon/ and world/ships/tardis/. Match their structure: rooms(pieces, base) from stock.js, plan.js shared by part files, kit.js for the ship's own materials.

Hard rules:
- Touch only world/ships/${S.id}.js, world/ships/${S.id}/, the ship's own tests in world/ships/${S.id}/${S.id}.test.mjs (never ships.test.mjs; floor joins via missedJoins from world/ships/testkit.mjs), world/ships/sizes.json (only via \`node world/ships/sizes.mjs --write\`, only if the hull changes) and .claude/walks/ (the ship's walk and shot scripts, committed so they outlive the run). If a shared file (cabin.js, stock.js, floorplan.js, check.mjs, contract.md, walker.js, anything in bridge/) truly needs a change, keep it minimal and backward compatible, keep every other ship's behaviour identical, and list it in your return.
- Never git add, commit, push, reset, checkout or stash. Never touch ~/herdr-world, ~/.config/herdr-world or port 4180.
- No sound. No droids standing in front of ships. No people or characters modelled. Faithful to the source as the frames show it: silhouette, proportions, colours, markings, the rooms, their layout and the props that make it this ship.
- Code style: match the existing files. No emojis. Inline comments in a block aligned to one column. Paths built at runtime, never hardcoded user names.
- Browser checks: start your own bridge only as \`cd ${D}/wt && PORT=${S.port} HERDR_WORLD_KEEP=${D}/keep node bridge/server.mjs\` in the background, record its pid, and kill it when you finish; if port ${S.port} already answers, use that bridge and leave it running. Run the rig with \`cd ${D}/rig && PORT=${S.port} UNCAP=1 node run.mjs "" <steps.mjs> <outdir>\`. Never POST to /api/keys, /api/prompt, /api/open or /api/close (the rig refuses non-GET anyway). Never press a digit followed by Enter, never Enter in a reply box. One headless browser at a time: \`mkdir ${D}/rig/.browser-lock\` before a browser run (wait and retry while it exists), \`rmdir\` it right after. The bridge may berth no ${S.name}: run with BERTH=${S.id} for a browser-local berth (rig/README.md).
- Screens and pictures: look at every screenshot you take (Read it) before you rely on it. Nothing cramped, clipped or lost against its background.
- Quality bar: check.mjs PASS for the ship (triangle and light budgets), ${TESTS}, and frame rate within 10% of the Falcon's corridor in the same rig (measured once; readings are noisy on a shared machine; act only on a gap that also shows in draw calls or triangles).
`

const ShipSpec = `
Deck plans, when the folder exists: ${S.refs}/plans/plans.md and the images beside it. They are the source of record for the LAYOUT: which rooms, their order, sides, decks, connections and sizes. The frames stay the source of record for the LOOK. Where a plan and the frames disagree, follow the more canonical (plans.md ranks them) and say so in design.md.
Ship-specific direction from the orchestrator (decided; the frames settle details):
${S.direction}
`

const KEEP = `
The owner's own choices are kept: every control, interaction, boarding and flight the owner's plan entry or the current build has. A frame that does not show one is never a reason to remove or replace it; only a frame that shows it differently is, and then you reshape it to match, keeping what it does. Removing or replacing one is not yours to decide: keep it and name it in problems for the owner.
Every file you add under .claude/walks/ carries the ship id in its name (f-falcon-<id>.mjs, never f-falcon.mjs): other ships merge their own walk files into the same folder.
`

const REFS_SCHEMA = {
  type: 'object',
  properties: {
    frames: { type: 'number' },
    covered: { type: 'array', items: { type: 'string' }, description: 'Views and rooms the board shows' },
    gaps: { type: 'array', items: { type: 'string' }, description: 'Views or rooms no source frame shows' },
    features: { type: 'array', items: { type: 'string' }, description: 'Identifying features read from the frames: counts, colours, markings, room layout' },
  },
  required: ['frames', 'covered', 'gaps', 'features'],
}

const MATCH_SCHEMA = {
  type: 'object',
  properties: {
    pairs: { type: 'array', items: { type: 'string' }, description: 'Absolute paths of the pair images' },
    script: { type: 'string' },
    walkScript: { type: 'string' },
    walkPassed: { type: 'boolean' },
    notes: { type: 'string' },
  },
  required: ['pairs', 'script', 'walkScript', 'walkPassed', 'notes'],
}

const FINDINGS = { type: 'array', items: { type: 'object', properties: { severity: { type: 'string', enum: ['must', 'should'] }, where: { type: 'string' }, what: { type: 'string' }, frame: { type: 'string', description: 'The reference frame or pair that shows it' } }, required: ['severity', 'where', 'what'] } }

const JUDGE_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['ship', 'fix'] },
    score: { type: 'number' },
    fixes: FINDINGS,
  },
  required: ['verdict', 'score', 'fixes'],
}

const PLAN_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    parts: { type: 'array', items: { type: 'object', properties: { file: { type: 'string' }, areas: { type: 'array', items: { type: 'string' } }, brief: { type: 'string' } }, required: ['file', 'areas', 'brief'] } },
    coreChanges: { type: 'string', description: 'Changes to plan.js, kit.js, the entry file, boarding or flight, done by the plan agent itself before the parts start; empty if none' },
    sharedChanges: { type: 'array', items: { type: 'string' } },
  },
  required: ['summary', 'parts', 'coreChanges', 'sharedChanges'],
}

const BUILD_SCHEMA = {
  type: 'object',
  properties: {
    files: { type: 'array', items: { type: 'string' } },
    sharedFilesTouched: { type: 'array', items: { type: 'string' } },
    checkPass: { type: 'boolean' },
    testsPass: { type: 'boolean' },
    notes: { type: 'string' },
  },
  required: ['files', 'sharedFilesTouched', 'checkPass', 'testsPass', 'notes'],
}

const VERIFY_SCHEMA = {
  type: 'object',
  properties: {
    checkPass: { type: 'boolean' },
    testsPass: { type: 'boolean' },
    testsLine: { type: 'string' },
    walkPassed: { type: 'boolean' },
    areasMissed: { type: 'string' },
    fps: { type: 'string' },
    pairs: { type: 'array', items: { type: 'string' } },
    screenshots: { type: 'array', items: { type: 'string' } },
    problems: { type: 'array', items: { type: 'string' } },
    sharedFilesTouched: { type: 'array', items: { type: 'string' }, description: 'Every changed file outside this ship\'s own folder, entry file and .claude/walks/, read from `git status --short` in the worktree, not from memory; empty if none.' },
  },
  required: ['checkPass', 'testsPass', 'walkPassed', 'areasMissed', 'fps', 'pairs', 'screenshots', 'problems', 'sharedFilesTouched'],
}

// Codex Sol judges and writes the code on the owner's Codex plan (owner, 2026-11-25: Claude's weekly
// limit stood at 80%); a Haiku agent only carries each prompt to Sol and the JSON back. Sol judges
// harder than the Fable judges did (Mule's 40 pairs: Sol 4, Fable 7), so a run's scores compare only
// with its own audit, never with a Fable score in runs.md. Chromium cannot start inside Codex's
// sandbox, so the walk and the pairs stay with the Sonnet stages.
const SOL = `${H}/judge`
const slug = (label) => label.replace(/[^A-Za-z0-9.-]+/g, '-')
const LANE = `

You run in Codex's sandbox inside the worktree, where the browser cannot start from your shell. Photograph the ship through the herdr-rig MCP tool shoot (ship "${S.id}", frames as a comma list of board frame numbers, like "01,07"): it returns pairs, the reference frame left and the ship as your worktree builds it now on the right; open each with your image viewer. Run no walk; the Verify stage walks. Run check.mjs and the tests yourself.`
const carry = (prompt, command, { label, phase, schema }) => {
  const md = `${D}/sol/${slug(label)}.md`, out = `${D}/sol/${slug(label)}.json`
  return agent(`You carry one job to Codex and bring its answer back. Do no other work, and judge nothing yourself.
1. Use the Write tool to save the text between the lines PROMPT-START and PROMPT-END, exactly as written, to ${md}. It is ${prompt.length} characters: check with \`wc -c ${md}\` and write it again if the count differs by more than 1%.
2. It can take an hour. Start it detached, so it outlives this call, your script and your turn: one Bash call (timeout 30000) running exactly \`mkdir -p "$(dirname ${out})" && ( nohup ${command(md, out)} > ${out}.log 2>&1 & ) ; echo started\`. Never start it any other way: an unawaited command inside a REPL script, or a background job, is killed when the script or your turn ends, and the exit file then never appears.
   Then wait for it in the foreground, never by ending your turn (a background job stops when you give your final response): run Bash with timeout 280000 and the command \`bash ${SOL}/wait-exit.sh ${out}.exit\`. It prints the job's exit code once the job has ended, or WAITING after 270 s: run that same command again each time it prints WAITING or times out, for up to 120 minutes in all. Do not poll with sleep followed by cat, and do not answer before ${out}.exit exists.
3. When ${out}.exit holds 0, Read ${out} and return its JSON unchanged as your structured result. When it holds anything else, start step 2 once more; if that fails too, return the error in notes or problems and leave the other fields empty or false.
PROMPT-START
${prompt}
PROMPT-END`, { label, phase, schema, model: 'haiku' })
}
const solJudge = (prompt, opts, images) => carry(prompt, (md, out) => `bash ${SOL}/sol-judge.sh ${md} ${out} ${images.join(' ')}`, { ...opts, schema: JUDGE_SCHEMA })
// The fleet's one scoring instrument (sol-score.sh: blind, fixed prompt, two passes averaged, logged to
// scores.tsv): the live ship before any change and the build at the end, so runs and ships compare.
const scoreRun = (label, pairs) => agent(`You run one script and report. Do no other work.
Start it detached, so it outlives this call, your script and your turn: one Bash call (timeout 30000) running exactly \`mkdir -p ${D}/sol && ( nohup bash ${SOL}/sol-score.sh ${S.id} ${pairs} ${D}/sol/score-${label}.json ${label} > ${D}/sol/score-${label}.json.log 2>&1 & ) ; echo started\`. Never start it any other way: an unawaited command inside a REPL script, or a background job, is killed when the script or your turn ends, and the exit file then never appears.
Then wait for it in the foreground, never by ending your turn (a background job stops when you give your final response): run Bash with timeout 280000 and the command \`bash ${SOL}/wait-exit.sh ${D}/sol/score-${label}.json.exit\`. It prints the job's exit code once the job has ended, or WAITING after 270 s: run that same command again each time it prints WAITING or times out, for up to 40 minutes in all. Do not poll with sleep followed by cat, and do not answer before ${D}/sol/score-${label}.json.exit exists. Read ${D}/sol/score-${label}.json and return its score and passes.`, { label: `score-${label}:${S.id}`, phase: 'Score', schema: { type: 'object', properties: { score: { type: 'number' }, passes: { type: 'array', items: { type: 'number' } } }, required: ['score', 'passes'] }, model: 'haiku' })
const solLane = (prompt, opts, schemaFile, images = []) => carry(prompt + LANE, (md, out) => `bash ${SOL}/sol-lane.sh ${D}/wt ${md} ${out} ${SOL}/${schemaFile} ${images.join(' ')}`, opts)
// Generated concepts: for an original, the quality bar beside the photos of real craft; for a film or
// game ship, fill-ins for the views its frames lack. The frames win wherever they differ.
const GEN = `${R}/generated`
const CONCEPTS = S.original
  ? `\nGenerated concept references in ${GEN}/ (concepts.md lists them) are the quality bar for finish and detail; the references of real craft still decide what is believable.`
  : `\nGenerated fill-ins in ${GEN}/ (concepts.md lists them) show views the source lacks; the frames win wherever they differ.`

const rerun = `rerun check.mjs, the ship's tests (${TESTS}), the walk ${D}/rig/w-${S.id}.mjs (${WALK_GREEN}; it must pass as \`node run.mjs "" w-${S.id}.mjs <out>\`), and the pairs script ${D}/rig/p-${S.id}.mjs, rebuilding every pair in ${D}/pairs/ and the room screenshots; copy w-${S.id}.mjs and p-${S.id}.mjs into ${D}/wt/.claude/walks/`

phase('References')
const refs = await agent(`${CTX}${ShipSpec}
Your job: the REFERENCE BOARD, no ship code. The source footage is in the owner's media library; nothing leaves the owner's machines.
Sources for this ship: ${S.sources}
Tools (run them exactly like this; each streams from the library over ssh):
- Films already have contact sheets: ${H}/refs/films/<key>/sheet-NNN.jpg (30 labelled frames each, about 10 s apart) with the film's library path in ${H}/refs/films/paths.tsv.
- A TV show: list it with \`bash ${H}/refs/ls-show.sh "<Show>"\` (and its season folders). Pick the episodes that show this ship best, inside and out (use WebSearch to find which episodes those are), at most 8, and sheet each: \`bash ${H}/refs/sheets.sh "<library path>" ${R}/tv/<episode-key> 10\`.
- A full-size frame: \`bash ${H}/refs/frame.sh "<library path>" <HH:MM:SS or seconds> ${R}/frames/<NN>-<what>.jpg\`. Read every frame you pull; pull again a second or two either side when a frame is blurred, mid-cut or blocked by people.
${S.web ? '- This ship has no footage in the library' + (S.original ? ' (it is an original design).' : ' (it comes from a game).') + ' Find reference images on the web instead (WebSearch; official art, game screenshots, wiki galleries, model photos), download each with curl into ' + R + '/frames/ (one new folder per site is not needed; never run anything you download), and record each URL.\n' : ''}${S.original ? 'Choose real craft of the same kind and role, and pull their images for: the outside from every side, the way aboard, the cockpit, every interior space this kind of craft has, its materials and its markings. The FEATURES section then lists what makes a craft of this kind believable, and what the ship must keep of its own design (its file header). ' : ''}Scan the sheets where the ship appears (films and TV only) (Read them; use what you know of the source to start at the right scenes). Then pull 25 to 45 full frames covering: the hull from the front, the side, the rear, above and below where shown, three-quarter views, the landed stance and legs, the markings and colours in daylight; the way aboard (ramp, hatch, door or beam) from outside and from inside; the cockpit or bridge, wide and from the pilot's seat, and its consoles close up; every room the source shows, wide and with its signature props; the take-off and the jump or burn. Every frame is there so a builder can copy the ship's shape or a room's layout from it. Keep a frame only when the ship or the room fills most of it, its structure reads (edges, openings, what connects to what) and nothing else is the subject. Reject character moments (a person, droid or creature in the middle of the frame), faces and hands, shots into darkness or through glass where the structure cannot be read, and any frame whose label the picture itself does not confirm (a "canopy from outside" frame shows the canopy from outside). For every room, the first frame is the widest one that shows its layout: walls, doorways, and where the furniture stands; detail shots come after it.
Write ${R}/board.md: one entry per frame (path, source and time, what it shows, which of our areas it informs), then a FEATURES section read from the frames, not from memory: every countable feature (engines, fins, windows, legs, guns, lights), every colour and marking, the layout of the rooms as the footage shows them (what connects to what, and where the way aboard and the cockpit sit), and each room's signature props. Mark anything you take from outside the frames as such. Also build ${R}/board.jpg (magick montage of all frames, labelled with their numbers). Return the structured result.`, { label: `refs:${S.id}`, phase: 'References', schema: REFS_SCHEMA, model: 'sonnet' })

phase('Concepts')
const views = S.original
  ? ['01-hull-front: the hull from three-quarters front, landed', '02-hull-side: the hull in side profile, landed', '03-hull-rear: the hull from three-quarters behind, engines and stern', '04-way-aboard: the way aboard from outside, open', '05-cockpit: the cockpit or bridge from the pilot seat', ...(refs?.covered ?? []).filter((c) => !/hull|exterior|outside|cockpit|bridge/i.test(c)).slice(0, 4).map((c, i) => `${String(6 + i).padStart(2, '0')}-room: ${c}, wide`)]
  : (refs?.gaps ?? []).slice(0, 4).map((g, i) => `${String(i + 1).padStart(2, '0')}-gap: ${g}`)
if (views.length) {
  await agent(`You run one script and report. Do no other work.
1. Write ${GEN}/views.txt with exactly these lines, each as the part before the first ": " (spaces made hyphens), a TAB, then the rest:
${views.join('\n')}
2. Start it detached, so it outlives this call, your script and your turn: one Bash call (timeout 30000) running exactly \`mkdir -p ${GEN} && ( nohup bash ${SOL}/sol-images.sh ${GEN} ${R}/board.md ${GEN}/views.txt "${S.name}, after ${S.after}" > ${GEN}/sol-images.log 2>&1 & ) ; echo started\`. Never start it any other way: an unawaited command inside a REPL script, or a background job, is killed when the script or your turn ends, and the exit file then never appears.
   Then wait for it in the foreground, never by ending your turn (a background job stops when you give your final response): run Bash with timeout 280000 and the command \`bash ${SOL}/wait-exit.sh ${GEN}/.exit\`. It prints the job's exit code once the job has ended, or WAITING after 270 s: run that same command again each time it prints WAITING or times out, for up to 60 minutes in all. Do not poll with sleep followed by cat, and do not answer before ${GEN}/.exit exists.
3. Read ${GEN}/concepts.md and return it as notes.`, { label: `concepts:${S.id}`, phase: 'Concepts', schema: { type: 'object', properties: { notes: { type: 'string' } }, required: ['notes'] }, model: 'haiku' })
}
log(`${S.id}: ${refs?.frames ?? 0} reference frames, ${(refs?.gaps ?? []).length} gaps`)

phase('Plans')
await agent(`Deck plans for ${S.name} (id \`${S.id}\`), modelled on ${S.after}. If ${R}/plans/plans.md exists, check it covers every room on ${R}/board.md and return. Otherwise find the canonical deck plans, cutaways, floor plans or in-game maps (best first: official books and studio blueprints or set plans, licensed RPG deck plans, the game's own map; then set photos that show how rooms join; fan reconstructions only when nothing official covers a room, labelled fan-made). Download images with curl into ${R}/plans/; look at each and keep only plans of this ship. Never pay, log in, download video or run anything downloaded. Write ${R}/plans/plans.md: one row per file (file, source URL, what it shows, canon level, scale, rooms covered), a Layout section (rooms and connections deck by deck, citing files; disagreements ranked by canon), and a Gaps section. For an original design, plans of real craft of its kind that fix a believable layout. Touch nothing else. Return a one-paragraph summary.${CAP}`, { label: `plans:${S.id}`, phase: 'Plans', model: 'sonnet' })

phase('Match')
const match = await agent(`${CTX}
The reference board is ${R}/board.md (Read it and every frame in it). Your job: MATCHED SHOTS of the ship as it is now, no ship code changes.
1. If ${D}/rig/w-${S.id}.mjs does not exist, write it, modelled on w-falcon.mjs: board the ship as it boards now, walk every area of its plan (REACHED lines, AREAS MISSED line, WALK PASSED/FAILED line), work each control once (point(part) for controls the owner must reach from a seat or a tight spot), take off and return, walk back out. Do any browser-local berth inside the walk itself, so \`node run.mjs "" w-${S.id}.mjs <out>\` passes as is. Run it; fix the walk (never the ship) until it passes.
2. Write ${D}/rig/p-${S.id}.mjs: for each board frame, put the camera where it best matches that frame's view of our ship (outside: orbit the berthed hull at the frame's angle and framing; inside: board, stand where the frame's camera stands, look where it looks; the seat view from the seat) and shoot ${D}/ours/<NN>.png. Then for each NN build ${D}/pairs/<NN>.jpg: the reference frame left, ours right, the same height (magick: both -resize x600, +append, label each half). Frames with nothing in our ship to match (a room we lack) still get a pair with ours showing the nearest place, labelled "missing".
3. Read every pair. Copy both scripts into ${D}/wt/.claude/walks/. Return the structured result.`, { label: `match:${S.id}`, phase: 'Match', schema: MATCH_SCHEMA, model: 'sonnet' })

phase('Score')
const scoreLive = await scoreRun('live', `${D}/pairs`)
log(`${S.id}: live ship scores ${scoreLive?.score ?? '?'} on the fleet instrument`)

phase('Audit')
const audit = await solJudge(`You are an independent judge in herdr-world, a three.js world. The ship is ${S.name}, modelled on ${S.after}. The owner called it subpar against ${SOURCE}. Read ${R}/board.md, then every pair in ${D}/pairs/ (reference frame left, our ship right): ${(match?.pairs ?? []).join(', ')}. Code is in ${D}/wt/world/ships/${S.id}/ and ${D}/wt/world/ships/${S.id}.js.
${S.original ? 'It is an original design and must stay one; judge it against the TARDIS interior (world/ships/tardis/, the standard of care) and against how real craft of its kind look and work. List everything that makes it thin, unbelievable or unfinished,' : 'List every difference a fan of the source would notice,'} pair by pair, then across the ship: silhouette and proportions; every countable feature and its count; colours, markings, weathering; the landed stance; the way aboard; the cockpit or bridge (shape, seats, consoles, windows, what the pilot sees); every room's shape, size, layout and connections; each room's signature props; lighting and materials; the take-off and jump or burn; rooms the source shows that we lack, and rooms we have that the source does not. "must" = a fan would call it wrong or missing, or it is a signature element of the ship. "should" = it would make it closer. Name the frame for each. Score how close it is to the source today, 0-10. Return structured; verdict is always "fix" in this audit.${CONCEPTS}`, { label: `audit:${S.id}`, phase: 'Audit' }, [`${D}/pairs`, GEN])
const auditFixes = audit?.fixes ?? []
log(`${S.id}: audit ${audit?.score ?? '?'}/10, ${auditFixes.filter((f) => f.severity === 'must').length} must, ${auditFixes.filter((f) => f.severity === 'should').length} should`)

phase('Plan')
const plan = await solLane(`${CTX}${ShipSpec}${KEEP}${CONCEPTS}
The reference board is ${R}/board.md; the pairs are in ${D}/pairs/. The audit found (score ${audit?.score}/10):
${JSON.stringify(auditFixes, null, 1)}
Your job: PLAN the rework and do the core. Write ${D}/design.md (the source of record for the builders): for every area, what it becomes and which frames it follows, with real dimensions read from the frames (scale from a door, a seat or a person); the floor plan and connections as the source has them; the hull changes; the way aboard and the seat; the flight; lighting and materials; triangle and light budgets per area. Split the building into part files, each owning its areas and the audit findings for them (at most 5 parts; the hull is a part of its own whenever the audit found anything outside). Then do the core yourself, before the parts start: plan.js (the whole floor plan, every area and doorway, for every part), kit.js (materials and shared fittings), the entry file, boarding and flight; leave each part file loading and passing check.mjs (an existing file stays as it is until its part agent rebuilds it; a new one starts as a stub with an empty build). Run check.mjs and the full tests until both pass. Return the structured plan.`, { label: `plan:${S.id}`, phase: 'Plan', schema: PLAN_SCHEMA }, 'plan.schema.json', [`${D}/pairs`, GEN])

phase('Build')
const partList = (plan?.parts ?? []).filter((p) => !/(^|\/)(plan|kit)\.js$/.test(p.file) && !p.file.endsWith(`ships/${S.id}.js`) && p.file !== `${S.id}.js`)
if (partList.length < (plan?.parts ?? []).length) log(`${S.id}: ${(plan?.parts ?? []).length - partList.length} core files dropped from the parts`)
const parts = await parallel(partList.map((p) => () => solLane(`${CTX}${ShipSpec}${KEEP}${CONCEPTS}
Design: ${D}/design.md (source of record). Reference board: ${R}/board.md; the frames for your areas are named there; Read each before you build and again when you compare. The core (plan.js, kit.js, the entry file, boarding, flight) is done; do not change plan.js or kit.js unless your area cannot work otherwise, and then only additively, saying so.
Your job: rebuild world/ships/${S.id}/${p.file} completely: areas ${p.areas.join(', ')}. ${p.brief}
Every prop as the frames show it, every control the design lists for these areas working, within the area budgets. Other agents are building the other part files in the same worktree at the same time: touch no file but yours (and additive plan/kit changes if unavoidable). Run \`node world/ships/check.mjs ${S.id}\` until it passes. Then compare: call shoot with the frame numbers of your areas, open each pair, fix what differs, and repeat at most twice. Fix, before returning: any prop that renders as a flat dark or flat light silhouette with no edges or shading, anything lost against what stands behind it, any panel or console face left blank, any lettering that runs past its plate. Report each area's triangle count against its budget. Return the structured result.${CAP}`, { label: `part:${S.id}:${p.file}`, phase: 'Build', schema: BUILD_SCHEMA }, 'build.schema.json', [GEN])))

phase('Verify')
const verify1 = await agent(`${CTX}
The rework is built (design ${D}/design.md). Your job: VERIFY end to end and integrate.
1. Run check.mjs for ${S.id} and the ship's tests; fix integration breaks between the part files (smallest change).
2. Update ${D}/rig/w-${S.id}.mjs for the new plan (every area, every control, the flight, out again) and run it; require ${WALK_GREEN}. Fix ship geometry (never loosen the walk's tolerances) until it passes.
3. Probe the built ship headless as the judges do: on a 10 cm grid over every walkable polygon of the plan, including doorways and stair heads, a ray straight down from 0.5 m must hit a drawn floor within 5 cm of the plan's height; walking toward each wall and doorway jamb stops the eye at least the camera's near plane plus 5 cm from any drawn face, and never lets the feet past a wall into undrawn space. Fix every gap, and keep the probe as a test in the ship's own test file.
4. Update ${D}/rig/p-${S.id}.mjs for the new plan and rebuild every pair in ${D}/pairs/; also shoot one wide view per area into ${D}/shots/. Read them all. Record fps for the largest area and the Falcon corridor in the same run, once, with draw calls and triangles.
5. Copy w-${S.id}.mjs and p-${S.id}.mjs into ${D}/wt/.claude/walks/.
Tests: ${TESTS}. Whatever is left unfinished, rebuild the pairs and shots (step 4) before you return: the judges need them, and the fix rounds take what you leave in problems.
Return the structured result with absolute paths.${CAP}${TIMEBOX(90)}`, { label: `verify:${S.id}`, phase: 'Verify', schema: VERIFY_SCHEMA, model: 'sonnet' })

phase('Judge')
const judgeImages = (v) => [`${D}/pairs`, `${D}/shots`, GEN]
const judgePrompt = (lens, v) => `You are an independent judge of ${S.name} in herdr-world, a three.js world, modelled on ${S.after}. ${S.original ? 'It is an original design held to the TARDIS standard and made believable by real craft of its kind (the references); the owner called the last version subpar.' : 'The owner wants it as faithful to the source as possible, and called the last version subpar.'} Read the reference board ${R}/board.md, then every pair (the source frame left, our ship right): ${(v?.pairs ?? []).join(', ')}, and the room shots ${(v?.screenshots ?? []).join(', ')}. The audit before the rework found: ${JSON.stringify(auditFixes.filter((f) => f.severity === 'must'))}. Code is in ${D}/wt/world/ships/${S.id}/ and ${D}/wt/world/ships/${S.id}.js; the walk log and fps are in ${D}.
Your lens: ${lens}
Judge harshly, from the pairs, not from the code's intentions. "must" = blocks shipping. Verdict "ship" only if there are no musts. Score 0-10 for closeness to the source. Name the pair for each finding. Return structured.`
const judges = await parallel([
  () => solJudge(judgePrompt('FIDELITY: pair by pair, is this the ship in the frame? Silhouette, proportions, counts, colours, markings, stance, the way aboard, the cockpit, every room\'s shape, layout and props, the flight. Check each audit must is fixed.', verify1) + CONCEPTS, { label: `judge-fidelity:${S.id}`, phase: 'Judge' }, judgeImages(verify1)),
  () => solJudge(judgePrompt('CRAFT: lighting, materials, scale, empty or flat surfaces, z-fighting, things floating or clipping, cramped or lost detail, walkability (stalls, cracks between floor pieces, unreachable areas), controls that do not respond, frame rate against the Falcon. Read the code for bugs too.', verify1) + CONCEPTS, { label: `judge-craft:${S.id}`, phase: 'Judge' }, judgeImages(verify1)),
])
// What Verify left unfinished goes to the fix round with the judges' findings.
const fixes = [...judges.filter(Boolean).flatMap((j) => j.fixes), ...(verify1?.problems ?? []).map((what) => ({ severity: 'should', where: 'left unfinished by Verify', what, frame: '' }))]
log(`${S.id}: judges ${judges.filter(Boolean).map((j) => j.score).join(' / ')}, ${fixes.filter((f) => f.severity === 'must').length} must, ${fixes.filter((f) => f.severity === 'should').length} should`)

// A stage that returns without a passing walk on its final code gets a walk-only stage, so no judge
// or merge sees an unwalked ship.
const walked = async (v, label) => {
  if (!v || v.walkPassed === true) return v
  log(`${S.id}: ${label} returned without a passing walk; walking it to the end`)
  const w = await agent(`${CTX}
The last stage of ${S.name} (${label}) returned without a passing full walk on its final code. Its report: ${JSON.stringify({ walkPassed: v.walkPassed, areasMissed: v.areasMissed, problems: v.problems }).slice(0, 4000)}
Change nothing visual. Run ${D}/rig/w-${S.id}.mjs to the end on the current code. For each failing leg decide whether the ship or the walk is wrong (a straight route through furniture an owner would walk around is the walk's fault: add the waypoint) and fix that one, then rerun the whole walk until it is green (${WALK_GREEN}); rerun check.mjs and the tests if you changed ship code; copy the walk into ${D}/wt/.claude/walks/. Tests: ${TESTS}. Return the structured result, with the last stage's pairs and screenshots.${CAP}${TIMEBOX(60)}`, { label: `walk:${S.id}`, phase: 'Fix', schema: VERIFY_SCHEMA, model: 'sonnet' })
  return w ? { ...v, ...w, pairs: v.pairs, screenshots: v.screenshots, sharedFilesTouched: [...(v.sharedFilesTouched ?? []), ...(w.sharedFilesTouched ?? [])] } : v
}

phase('Fix')
const fixCode = (round, found) => solLane(`${CTX}${KEEP}${CONCEPTS}
${round > 1 ? `Round ${round}. The rejudge still blocks shipping. ` : ''}Judges' findings for ${S.name}, each naming the pair or frame that shows it (fix every "must"; fix each "should" unless it conflicts with the source or the budgets, and say why if skipped; a must is not yours to skip: fix it, or show in problems the evidence that it is already met):
${S.notes ? 'Orchestrator notes, which settle any disagreement: ' + S.notes + '\n' : ''}${JSON.stringify(found, null, 1)}
Design: ${D}/design.md; reference board ${R}/board.md. Read the named frames before you change anything. Apply the fixes, then rerun check.mjs and the ship's tests until both pass. Tests: ${TESTS}. Return the structured result: in notes every finding you did not fix and why; in sharedFilesTouched every changed file outside world/ships/${S.id}/, world/ships/${S.id}.js and .claude/walks/ as \`git status --short\` shows it.${CAP}`, { label: `fix${round > 1 ? round : ''}:${S.id}`, phase: 'Fix', schema: BUILD_SCHEMA }, 'build.schema.json', [`${D}/pairs`, GEN])
const fixStage = async (round, found) => {
  const code = await fixCode(round, found)
  return agent(`${CTX}${KEEP}
Round ${round} of fixes for ${S.name} was applied in Codex: ${JSON.stringify(code ?? { notes: 'the fix lane returned nothing' }).slice(0, 4000)}
Your job: change nothing visual unless a check fails, then ${rerun}. Return the structured result; carry the fix lane's notes into problems, and list in sharedFilesTouched every changed file outside world/ships/${S.id}/, world/ships/${S.id}.js and .claude/walks/ as \`git status --short\` shows it.${CAP}${TIMEBOX(60)}`, { label: `refix${round > 1 ? round : ''}:${S.id}`, phase: 'Fix', schema: VERIFY_SCHEMA, model: 'sonnet' })
}
const verify2 = fixes.length ? await walked(await fixStage(1, fixes), 'fix') : await walked(verify1, 'verify')

phase('Rejudge')
const finalLens = (round, last) => `FINAL${round > 1 ? ' round ' + round : ''}: fidelity and craft together. The last findings were: ${JSON.stringify(last)}. Check each "must" is fixed, against its pair. A "must" in this round is only one of: an earlier must still not fixed, a regression the fixes caused, or something that stops the walk, a control or the flight. Anything you notice for the first time is a "should", however clearly you see it; the orchestrator fixes those by hand.`
let final = await solJudge(judgePrompt(finalLens(1, fixes), verify2) + CONCEPTS, { label: `rejudge:${S.id}`, phase: 'Rejudge' }, judgeImages(verify2))
let verifyN = verify2
const rounds = []
for (let round = 2; round <= ROUNDS; round++) {
  const musts = (final?.fixes ?? []).filter((f) => f.severity === 'must')
  if (!final || ((final.verdict === 'ship' || !musts.length) && (final.score ?? 0) >= TARGET)) break
  log(`${S.id}: round ${round}, ${musts.length} must left`)
  const v = await fixStage(round, final.fixes)
  if (v) verifyN = await walked(v, `round ${round}`)
  const j = await solJudge(judgePrompt(finalLens(round, final.fixes), verifyN) + CONCEPTS, { label: `rejudge${round}:${S.id}`, phase: 'Rejudge' }, judgeImages(verifyN))
  rounds.push({ round, verify: v, final: j })
  if (j) final = j
}

phase('Score')
const scoreBuild = await scoreRun('build', `${D}/pairs`)
log(`${S.id}: build scores ${scoreBuild?.score ?? '?'} against the live ship's ${scoreLive?.score ?? '?'} on the fleet instrument`)

return {
  id: S.id, scoreLive: scoreLive?.score, scoreBuild: scoreBuild?.score, branch: `ship-${S.id}`, worktree: `${D}/wt`,
  refs, auditScore: audit?.score, auditMusts: auditFixes.filter((f) => f.severity === 'must').length,
  plan: plan?.summary,
  sharedChanges: [...new Set([...(plan?.sharedChanges ?? []), ...parts.filter(Boolean).flatMap((p) => p.sharedFilesTouched ?? []), ...[verify1, verify2, ...rounds.map((r) => r.verify), verifyN].flatMap((v) => v?.sharedFilesTouched ?? [])])],
  verify: verifyN, judges: judges.map((j) => j && { score: j.score, musts: j.fixes.filter((f) => f.severity === 'must').length }), rounds: rounds.map((r) => ({ round: r.round, score: r.final?.score })), final,
}
