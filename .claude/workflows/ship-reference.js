export const meta = {
  name: 'ship-reference',
  description: 'Rework one ship against frames of its source footage: references, matched shots, audit, plan, build, verify, judge, fix',
  phases: [
    { title: 'References', detail: 'frames of the ship from its source, inside and out' },
    { title: 'Plans', detail: 'canonical deck plans, the layout source of record', model: 'sonnet' },
    { title: 'Match', detail: 'shots of the current ship matched to each reference frame' },
    { title: 'Audit', detail: 'every difference from the source', model: 'fable' },
    { title: 'Plan', detail: 'the rework, split into parts' },
    { title: 'Build', detail: 'one agent per part, the hull among them' },
    { title: 'Verify', detail: 'check, tests, walk, probes, fresh pairs' },
    { title: 'Judge', detail: 'fidelity against the frames, and craft', model: 'fable' },
    { title: 'Fix', detail: 'apply findings, re-verify' },
    { title: 'Rejudge', detail: 'final verdict', model: 'fable' },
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
- Quality bar: check.mjs PASS for the ship (triangle and light budgets), all tests green (\`cd ${D}/wt && node --test $(git ls-files --cached --others --exclude-standard | grep -E 'test\\.mjs$')\`), and frame rate within 10% of the Falcon's corridor in the same rig (measured once; readings are noisy on a shared machine; act only on a gap that also shows in draw calls or triangles).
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

const rerun = `rerun check.mjs, the full tests, the walk ${D}/rig/w-${S.id}.mjs (WALK PASSED, AREAS MISSED: none; it must pass as \`node run.mjs "" w-${S.id}.mjs <out>\`), and the pairs script ${D}/rig/p-${S.id}.mjs, rebuilding every pair in ${D}/pairs/ and the room screenshots; copy w-${S.id}.mjs and p-${S.id}.mjs into ${D}/wt/.claude/walks/`

phase('References')
const refs = await agent(`${CTX}${ShipSpec}
Your job: the REFERENCE BOARD, no ship code. The source footage is in the owner's media library; nothing leaves the owner's machines.
Sources for this ship: ${S.sources}
Tools (run them exactly like this; each streams from the library over ssh):
- Films already have contact sheets: ${H}/refs/films/<key>/sheet-NNN.jpg (30 labelled frames each, about 10 s apart) with the film's library path in ${H}/refs/films/paths.tsv.
- A TV show: list it with \`bash ${H}/refs/ls-show.sh "<Show>"\` (and its season folders). Pick the episodes that show this ship best, inside and out (use WebSearch to find which episodes those are), at most 8, and sheet each: \`bash ${H}/refs/sheets.sh "<library path>" ${R}/tv/<episode-key> 10\`.
- A full-size frame: \`bash ${H}/refs/frame.sh "<library path>" <HH:MM:SS or seconds> ${R}/frames/<NN>-<what>.jpg\`. Read every frame you pull; pull again a second or two either side when a frame is blurred, mid-cut or blocked by people.
${S.web ? '- This ship has no footage in the library' + (S.original ? ' (it is an original design).' : ' (it comes from a game).') + ' Find reference images on the web instead (WebSearch; official art, game screenshots, wiki galleries, model photos), download each with curl into ' + R + '/frames/ (one new folder per site is not needed; never run anything you download), and record each URL.\n' : ''}${S.original ? 'Choose real craft of the same kind and role, and pull their images for: the outside from every side, the way aboard, the cockpit, every interior space this kind of craft has, its materials and its markings. The FEATURES section then lists what makes a craft of this kind believable, and what the ship must keep of its own design (its file header). ' : ''}Scan the sheets where the ship appears (films and TV only) (Read them; use what you know of the source to start at the right scenes). Then pull 25 to 45 full frames covering: the hull from the front, the side, the rear, above and below where shown, three-quarter views, the landed stance and legs, the markings and colours in daylight; the way aboard (ramp, hatch, door or beam) from outside and from inside; the cockpit or bridge, wide and from the pilot's seat, and its consoles close up; every room the source shows, wide and with its signature props; the take-off and the jump or burn. Prefer frames where the ship or room is clear, lit and unobstructed.
Write ${R}/board.md: one entry per frame (path, source and time, what it shows, which of our areas it informs), then a FEATURES section read from the frames, not from memory: every countable feature (engines, fins, windows, legs, guns, lights), every colour and marking, the layout of the rooms as the footage shows them (what connects to what, and where the way aboard and the cockpit sit), and each room's signature props. Mark anything you take from outside the frames as such. Also build ${R}/board.jpg (magick montage of all frames, labelled with their numbers). Return the structured result.`, { label: `refs:${S.id}`, phase: 'References', schema: REFS_SCHEMA })
log(`${S.id}: ${refs?.frames ?? 0} reference frames, ${(refs?.gaps ?? []).length} gaps`)

phase('Plans')
await agent(`Deck plans for ${S.name} (id \`${S.id}\`), modelled on ${S.after}. If ${R}/plans/plans.md exists, check it covers every room on ${R}/board.md and return. Otherwise find the canonical deck plans, cutaways, floor plans or in-game maps (best first: official books and studio blueprints or set plans, licensed RPG deck plans, the game's own map; then set photos that show how rooms join; fan reconstructions only when nothing official covers a room, labelled fan-made). Download images with curl into ${R}/plans/; look at each and keep only plans of this ship. Never pay, log in, download video or run anything downloaded. Write ${R}/plans/plans.md: one row per file (file, source URL, what it shows, canon level, scale, rooms covered), a Layout section (rooms and connections deck by deck, citing files; disagreements ranked by canon), and a Gaps section. For an original design, plans of real craft of its kind that fix a believable layout. Touch nothing else. Return a one-paragraph summary.${CAP}`, { label: `plans:${S.id}`, phase: 'Plans', model: 'sonnet' })

phase('Match')
const match = await agent(`${CTX}
The reference board is ${R}/board.md (Read it and every frame in it). Your job: MATCHED SHOTS of the ship as it is now, no ship code changes.
1. If ${D}/rig/w-${S.id}.mjs does not exist, write it, modelled on w-falcon.mjs: board the ship as it boards now, walk every area of its plan (REACHED lines, AREAS MISSED line, WALK PASSED/FAILED line), work each control once (point(part) for controls the owner must reach from a seat or a tight spot), take off and return, walk back out. Do any browser-local berth inside the walk itself, so \`node run.mjs "" w-${S.id}.mjs <out>\` passes as is. Run it; fix the walk (never the ship) until it passes.
2. Write ${D}/rig/p-${S.id}.mjs: for each board frame, put the camera where it best matches that frame's view of our ship (outside: orbit the berthed hull at the frame's angle and framing; inside: board, stand where the frame's camera stands, look where it looks; the seat view from the seat) and shoot ${D}/ours/<NN>.png. Then for each NN build ${D}/pairs/<NN>.jpg: the reference frame left, ours right, the same height (magick: both -resize x600, +append, label each half). Frames with nothing in our ship to match (a room we lack) still get a pair with ours showing the nearest place, labelled "missing".
3. Read every pair. Copy both scripts into ${D}/wt/.claude/walks/. Return the structured result.`, { label: `match:${S.id}`, phase: 'Match', schema: MATCH_SCHEMA })

phase('Audit')
const audit = await agent(`You are an independent judge in herdr-world, a three.js world. The ship is ${S.name}, modelled on ${S.after}. The owner called it subpar against ${SOURCE}. Read ${R}/board.md, then every pair in ${D}/pairs/ (reference frame left, our ship right): ${(match?.pairs ?? []).join(', ')}. Code is in ${D}/wt/world/ships/${S.id}/ and ${D}/wt/world/ships/${S.id}.js.
${S.original ? 'It is an original design and must stay one; judge it against the TARDIS interior (world/ships/tardis/, the standard of care) and against how real craft of its kind look and work. List everything that makes it thin, unbelievable or unfinished,' : 'List every difference a fan of the source would notice,'} pair by pair, then across the ship: silhouette and proportions; every countable feature and its count; colours, markings, weathering; the landed stance; the way aboard; the cockpit or bridge (shape, seats, consoles, windows, what the pilot sees); every room's shape, size, layout and connections; each room's signature props; lighting and materials; the take-off and jump or burn; rooms the source shows that we lack, and rooms we have that the source does not. "must" = a fan would call it wrong or missing, or it is a signature element of the ship. "should" = it would make it closer. Name the frame for each. Score how close it is to the source today, 0-10. Return structured; verdict is always "fix" in this audit.`, { label: `audit:${S.id}`, phase: 'Audit', schema: JUDGE_SCHEMA, model: 'fable' })
const auditFixes = audit?.fixes ?? []
log(`${S.id}: audit ${audit?.score ?? '?'}/10, ${auditFixes.filter((f) => f.severity === 'must').length} must, ${auditFixes.filter((f) => f.severity === 'should').length} should`)

phase('Plan')
const plan = await agent(`${CTX}${ShipSpec}${KEEP}
The reference board is ${R}/board.md; the pairs are in ${D}/pairs/. The audit found (score ${audit?.score}/10):
${JSON.stringify(auditFixes, null, 1)}
Your job: PLAN the rework and do the core. Write ${D}/design.md (the source of record for the builders): for every area, what it becomes and which frames it follows, with real dimensions read from the frames (scale from a door, a seat or a person); the floor plan and connections as the source has them; the hull changes; the way aboard and the seat; the flight; lighting and materials; triangle and light budgets per area. Split the building into part files, each owning its areas and the audit findings for them (at most 5 parts; the hull is a part of its own whenever the audit found anything outside). Then do the core yourself, before the parts start: plan.js (the whole floor plan, every area and doorway, for every part), kit.js (materials and shared fittings), the entry file, boarding and flight; leave each part file loading and passing check.mjs (an existing file stays as it is until its part agent rebuilds it; a new one starts as a stub with an empty build). Run check.mjs and the full tests until both pass. Return the structured plan.`, { label: `plan:${S.id}`, phase: 'Plan', schema: PLAN_SCHEMA })

phase('Build')
const partList = (plan?.parts ?? []).filter((p) => !/(^|\/)(plan|kit)\.js$/.test(p.file) && !p.file.endsWith(`ships/${S.id}.js`) && p.file !== `${S.id}.js`)
if (partList.length < (plan?.parts ?? []).length) log(`${S.id}: ${(plan?.parts ?? []).length - partList.length} core files dropped from the parts`)
const parts = await parallel(partList.map((p) => () => agent(`${CTX}${ShipSpec}${KEEP}
Design: ${D}/design.md (source of record). Reference board: ${R}/board.md; the frames for your areas are named there; Read each before you build and again when you compare. The core (plan.js, kit.js, the entry file, boarding, flight) is done; do not change plan.js or kit.js unless your area cannot work otherwise, and then only additively, saying so.
Your job: rebuild world/ships/${S.id}/${p.file} completely: areas ${p.areas.join(', ')}. ${p.brief}
Every prop as the frames show it, every control the design lists for these areas working, within the area budgets. Other agents are building the other part files in the same worktree at the same time: touch no file but yours (and additive plan/kit changes if unavoidable). Run \`node world/ships/check.mjs ${S.id}\` until it passes. Then compare: shoot each of your areas from the camera place of its reference frames (${D}/rig/p-${S.id}.mjs shows how; take the browser lock), put each shot beside its frame and Read the pair; fix what differs, and repeat at most twice. Fix, before returning: any prop that renders as a flat dark or flat light silhouette with no edges or shading, anything lost against what stands behind it, any panel or console face left blank, any lettering that runs past its plate. Report each area's triangle count against its budget. Return the structured result.${CAP}`, { label: `part:${S.id}:${p.file}`, phase: 'Build', schema: BUILD_SCHEMA, model: 'sonnet' })))

phase('Verify')
const verify1 = await agent(`${CTX}
The rework is built (design ${D}/design.md). Your job: VERIFY end to end and integrate.
1. Run check.mjs for ${S.id} and the full tests; fix integration breaks between the part files (smallest change).
2. Update ${D}/rig/w-${S.id}.mjs for the new plan (every area, every control, the flight, out again) and run it; require WALK PASSED and AREAS MISSED: none. Fix ship geometry (never loosen the walk's tolerances) until it passes.
3. Probe the built ship headless as the judges do: on a 10 cm grid over every walkable polygon of the plan, including doorways and stair heads, a ray straight down from 0.5 m must hit a drawn floor within 5 cm of the plan's height; walking toward each wall and doorway jamb stops the eye at least the camera's near plane plus 5 cm from any drawn face, and never lets the feet past a wall into undrawn space. Fix every gap, and keep the probe as a test in the ship's own test file.
4. Update ${D}/rig/p-${S.id}.mjs for the new plan and rebuild every pair in ${D}/pairs/; also shoot one wide view per area into ${D}/shots/. Read them all. Record fps for the largest area and the Falcon corridor in the same run, once, with draw calls and triangles.
5. Copy w-${S.id}.mjs and p-${S.id}.mjs into ${D}/wt/.claude/walks/.
Return the structured result with absolute paths.${CAP}`, { label: `verify:${S.id}`, phase: 'Verify', schema: VERIFY_SCHEMA, model: 'sonnet' })

phase('Judge')
const judgePrompt = (lens, v) => `You are an independent judge of ${S.name} in herdr-world, a three.js world, modelled on ${S.after}. ${S.original ? 'It is an original design held to the TARDIS standard and made believable by real craft of its kind (the references); the owner called the last version subpar.' : 'The owner wants it as faithful to the source as possible, and called the last version subpar.'} Read the reference board ${R}/board.md, then every pair (the source frame left, our ship right): ${(v?.pairs ?? []).join(', ')}, and the room shots ${(v?.screenshots ?? []).join(', ')}. The audit before the rework found: ${JSON.stringify(auditFixes.filter((f) => f.severity === 'must'))}. Code is in ${D}/wt/world/ships/${S.id}/ and ${D}/wt/world/ships/${S.id}.js; the walk log and fps are in ${D}.
Your lens: ${lens}
Judge harshly, from the pairs, not from the code's intentions. "must" = blocks shipping. Verdict "ship" only if there are no musts. Score 0-10 for closeness to the source. Name the pair for each finding. Return structured.`
const judges = await parallel([
  () => agent(judgePrompt('FIDELITY: pair by pair, is this the ship in the frame? Silhouette, proportions, counts, colours, markings, stance, the way aboard, the cockpit, every room\'s shape, layout and props, the flight. Check each audit must is fixed.', verify1), { label: `judge-fidelity:${S.id}`, phase: 'Judge', schema: JUDGE_SCHEMA, model: 'fable' }),
  () => agent(judgePrompt('CRAFT: lighting, materials, scale, empty or flat surfaces, z-fighting, things floating or clipping, cramped or lost detail, walkability (stalls, cracks between floor pieces, unreachable areas), controls that do not respond, frame rate against the Falcon. Read the code for bugs too.', verify1), { label: `judge-craft:${S.id}`, phase: 'Judge', schema: JUDGE_SCHEMA, model: 'fable' }),
])
const fixes = judges.filter(Boolean).flatMap((j) => j.fixes)
log(`${S.id}: judges ${judges.filter(Boolean).map((j) => j.score).join(' / ')}, ${fixes.filter((f) => f.severity === 'must').length} must, ${fixes.filter((f) => f.severity === 'should').length} should`)

// A stage that returns without a passing walk on its final code gets a walk-only stage, so no judge
// or merge sees an unwalked ship.
const walked = async (v, label) => {
  if (!v || v.walkPassed === true) return v
  log(`${S.id}: ${label} returned without a passing walk; walking it to the end`)
  const w = await agent(`${CTX}
The last stage of ${S.name} (${label}) returned without a passing full walk on its final code. Its report: ${JSON.stringify({ walkPassed: v.walkPassed, areasMissed: v.areasMissed, problems: v.problems }).slice(0, 4000)}
Change nothing visual. Run ${D}/rig/w-${S.id}.mjs to the end on the current code. For each failing leg decide whether the ship or the walk is wrong (a straight route through furniture an owner would walk around is the walk's fault: add the waypoint) and fix that one, then rerun the whole walk until WALK PASSED and AREAS MISSED: none; rerun check.mjs and the tests if you changed ship code; copy the walk into ${D}/wt/.claude/walks/. Return the structured result, with the last stage's pairs and screenshots.${CAP}`, { label: `walk:${S.id}`, phase: 'Fix', schema: VERIFY_SCHEMA })
  return w ? { ...v, ...w, pairs: v.pairs, screenshots: v.screenshots, sharedFilesTouched: [...(v.sharedFilesTouched ?? []), ...(w.sharedFilesTouched ?? [])] } : v
}

phase('Fix')
const fixStage = (round, found) => agent(`${CTX}${KEEP}
${round > 1 ? `Round ${round}. The rejudge still blocks shipping. ` : ''}Judges' findings for ${S.name}, each naming the pair or frame that shows it (fix every "must"; fix each "should" unless it conflicts with the source or the budgets, and say why if skipped; a must is not yours to skip: fix it, or show in problems the evidence that it is already met):
${S.notes ? 'Orchestrator notes, which settle any disagreement: ' + S.notes + '\n' : ''}${JSON.stringify(found, null, 1)}
Design: ${D}/design.md; reference board ${R}/board.md. Read the named frames before you change anything. Apply the fixes, then ${rerun}. Return the structured result, listing in problems any finding you did not fix and why, and in sharedFilesTouched every changed file outside world/ships/${S.id}/, world/ships/${S.id}.js and .claude/walks/ as \`git status --short\` shows it.${CAP}`, { label: `fix${round > 1 ? round : ''}:${S.id}`, phase: 'Fix', schema: VERIFY_SCHEMA })
const verify2 = fixes.length ? await walked(await fixStage(1, fixes), 'fix') : await walked(verify1, 'verify')

phase('Rejudge')
const finalLens = (round, last) => `FINAL${round > 1 ? ' round ' + round : ''}: fidelity and craft together. The last findings were: ${JSON.stringify(last)}. Check each "must" is fixed, against its pair. A "must" in this round is only one of: an earlier must still not fixed, a regression the fixes caused, or something that stops the walk, a control or the flight. Anything you notice for the first time is a "should", however clearly you see it; the orchestrator fixes those by hand.`
let final = await agent(judgePrompt(finalLens(1, fixes), verify2), { label: `rejudge:${S.id}`, phase: 'Rejudge', schema: JUDGE_SCHEMA, model: 'fable' })
let verifyN = verify2
const rounds = []
for (let round = 2; round <= ROUNDS; round++) {
  const musts = (final?.fixes ?? []).filter((f) => f.severity === 'must')
  if (!final || ((final.verdict === 'ship' || !musts.length) && (final.score ?? 0) >= TARGET)) break
  log(`${S.id}: round ${round}, ${musts.length} must left`)
  const v = await fixStage(round, final.fixes)
  if (v) verifyN = await walked(v, `round ${round}`)
  const j = await agent(judgePrompt(finalLens(round, final.fixes), verifyN), { label: `rejudge${round}:${S.id}`, phase: 'Rejudge', schema: JUDGE_SCHEMA, model: 'fable' })
  rounds.push({ round, verify: v, final: j })
  if (j) final = j
}

return {
  id: S.id, branch: `ship-${S.id}`, worktree: `${D}/wt`,
  refs, auditScore: audit?.score, auditMusts: auditFixes.filter((f) => f.severity === 'must').length,
  plan: plan?.summary,
  sharedChanges: [...new Set([...(plan?.sharedChanges ?? []), ...parts.filter(Boolean).flatMap((p) => p.sharedFilesTouched ?? []), ...[verify1, verify2, ...rounds.map((r) => r.verify), verifyN].flatMap((v) => v?.sharedFilesTouched ?? [])])],
  verify: verifyN, judges: judges.map((j) => j && { score: j.score, musts: j.fixes.filter((f) => f.severity === 'must').length }), rounds: rounds.map((r) => ({ round: r.round, score: r.final?.score })), final,
}
