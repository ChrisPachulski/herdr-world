export const meta = {
  name: 'ship-treatment',
  description: 'Give one famous ship the TARDIS/Falcon/Enterprise treatment: design, build, walk, judge, fix, rejudge',
  phases: [
    { title: 'Design', detail: 'read the contract and the three treated ships; write the ship design' },
    { title: 'Core', detail: 'ship file, plan, kit, hull, entry and flight' },
    { title: 'Parts', detail: 'one agent per part file' },
    { title: 'Verify', detail: 'check, tests, live walk, screenshots, fps' },
    { title: 'Judge', detail: 'fidelity and craft judges', model: 'fable' },
    { title: 'Fix', detail: 'apply the judges findings and re-verify' },
    { title: 'Rejudge', detail: 'final verdict', model: 'fable' },
  ],
}

const S = args
const D = S.dir
// Suites go through the machine's heavy-job runner (one at a time on this Mac, lane = the ship); its
// last line gives the run, exit, verdict and log, and the same command again picks up a run in progress.
const HEAVY = `bash ${S.ships ?? D.replace(/\/[^/]+\/?$/, '')}/heavy/heavy suite --lane ${S.id} --no-stream`
const CTX = `
You are working on ONE ship in herdr-world, a three.js world. Ship: ${S.name} (id \`${S.id}\`), modelled on ${S.after}.
Owner's request: give it "the same unique individualized treatment" the TARDIS, Millennium Falcon and USS Enterprise got. Owner: "I want to stay as faithful to the actual spaceships as possible."

Paths (absolute; use these, never ~/herdr-world itself):
- Worktree (branch ship-${S.id}, off main): ${D}/wt
- Private walk rig: ${D}/rig (run.mjs, lib.mjs, walk.mjs, common.mjs, walk-with-berth.mjs; reference walk w-falcon.mjs; read ${D}/rig/README.md first). It uses the PORT you give it.
- Private keep: ${D}/keep
- Scratch for notes, logs and screenshots: ${D}
- Design file: ${D}/design.md

Required reading before any code: ${D}/wt/world/ships/contract.md (all of it), the PRODUCT.md entries dated 2026-11-15 and 2026-11-17 about ships, ${D}/wt/world/ships/${S.id}.js, and the reference ships: world/ships/falcon.js + world/ships/falcon/ (walked in up a ramp, rooms, jump to lightspeed), world/ships/enterprise.js + enterprise/ (beamed in), world/ships/tardis.js + tardis/ (the first). Match their structure: rooms(pieces, base) from stock.js, plan.js shared by part files, kit.js for the ship's own materials.

Hard rules:
- Touch only world/ships/${S.id}.js, world/ships/${S.id}/ (new folder), the ship's own tests in world/ships/${S.id}/${S.id}.test.mjs (never ships.test.mjs; floor joins via missedJoins from world/ships/testkit.mjs, see contract.md Rules), and world/ships/sizes.json (only via \`node world/ships/sizes.mjs --write\`, only if the hull changes). If a shared file (cabin.js, stock.js, floorplan.js, check.mjs, contract.md, walker.js, anything in bridge/) truly needs a change, keep it minimal and backward compatible, keep every other ship's behaviour identical, and list it in your return.
- Never git add, commit, push, reset, checkout or stash. Never touch ~/herdr-world, ~/.config/herdr-world or port 4180.
- No sound. No droids standing in front of ships. Faithful to the source: right silhouette, proportions, colours, markings, the rooms and props that make it this ship.
- Code style: match the existing files. No emojis. Inline comments in a block aligned to one column. Paths built at runtime, never hardcoded user names.
- Browser checks: start your own bridge only as \`cd ${D}/wt && PORT=${S.port} HERDR_WORLD_KEEP=${D}/keep node bridge/server.mjs\` in the background, record its pid, and kill it when you finish. Run the rig with \`cd ${D}/rig && PORT=${S.port} UNCAP=1 node run.mjs "" <steps.mjs> <outdir>\`. Never POST to /api/keys, /api/prompt, /api/open or /api/close (the rig refuses non-GET anyway). Never press a digit followed by Enter, never Enter in a reply box. At most one headless browser at a time. The bridge may berth no ${S.name}: run with BERTH=${S.id} for a browser-local berth (rig/README.md), which steps aside if a bridge already berths it; otherwise as rig/walk-with-berth.mjs does for the Falcon.
- Quality bar: check.mjs PASS for the ship (triangle and light budgets), all tests green (\`cd ${D}/wt && ${HEAVY}\`: exit 0 and verdict pass or known-todo), and frame rate within 10% of the Falcon's corridor in the same rig.
`

const ShipSpec = `
Ship-specific direction from the orchestrator (decided; refine details, do not drop items):
${S.direction}
`

const DESIGN_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    entry: { type: 'string' },
    flight: { type: 'string' },
    parts: { type: 'array', items: { type: 'object', properties: { file: { type: 'string' }, areas: { type: 'array', items: { type: 'string' } }, brief: { type: 'string' } }, required: ['file', 'areas', 'brief'] } },
    interactions: { type: 'array', items: { type: 'string' } },
    sharedChanges: { type: 'array', items: { type: 'string' } },
  },
  required: ['summary', 'entry', 'flight', 'parts', 'interactions', 'sharedChanges'],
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
    walkScript: { type: 'string' },
    fps: { type: 'string' },
    sheet: { type: 'string' },
    screenshots: { type: 'array', items: { type: 'string' } },
    problems: { type: 'array', items: { type: 'string' } },
    sharedFilesTouched: { type: 'array', items: { type: 'string' }, description: 'Every changed file outside this ship\'s own folder and entry file, read from `git status --short` in the worktree, not from memory; empty if none.' },
  },
  required: ['checkPass', 'testsPass', 'walkPassed', 'areasMissed', 'fps', 'sheet', 'screenshots', 'problems', 'sharedFilesTouched'],
}

const JUDGE_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['ship', 'fix'] },
    score: { type: 'number' },
    fixes: { type: 'array', items: { type: 'object', properties: { severity: { type: 'string', enum: ['must', 'should'] }, where: { type: 'string' }, what: { type: 'string' } }, required: ['severity', 'where', 'what'] } },
  },
  required: ['verdict', 'score', 'fixes'],
}

phase('Design')
const design = await agent(`${CTX}${ShipSpec}
Your job: DESIGN only, no code. Study the source material (you may use WebSearch for reference descriptions of the ship's interior, cockpit and boarding), the contract and the three reference ships. Then write ${D}/design.md: areas with real dimensions, the floor plan in outline, how the owner gets aboard and settles into the pilot's seat, the flight (take-off and the jump/burn to the planet), each interaction that plays, lighting and materials, triangle and light budgets per area, and which part files build what (each part file owns its areas; plan.js and kit.js are shared and built first by the core agent). Keep parts to at most 4 files. Return the structured design.`, { label: `design:${S.id}`, phase: 'Design', schema: DESIGN_SCHEMA })

phase('Core')
const core = await agent(`${CTX}${ShipSpec}
Design: read ${D}/design.md (the source of record). Your job: the CORE. Convert world/ships/${S.id}.js into the folder shape the reference ships use: world/ships/${S.id}.js stays the entry point; add world/ships/${S.id}/plan.js (the whole floor plan, areas and doorways for every part), kit.js (materials and shared fittings), hull.js (the hull, faithful, within the berth limits; keep the existing hull if it already meets the bar, improve it if not), and the entry and flight (boarding or ramp/hatch/beam, the seat, the take-off and the jump or burn). Leave each part file listed in the design as a stub that exports the shape stock.js expects with an empty build, so the ship loads and passes check.mjs now. Run \`node world/ships/check.mjs ${S.id}\` and the full test suite until both pass. Last, on your own bridge, shoot the berthed hull from outside into ${D}/hull-shots/front.png, side.png and aft.png (front quarter, broadside, aft quarter; one browser run, a browser-local berth as walk-with-berth.mjs does). Return the structured result.`, { label: `core:${S.id}`, phase: 'Core', schema: BUILD_SCHEMA })

// The silhouette is judged as soon as the hull exists, so a wrong shape is fixed alongside the parts
// instead of after the whole build.
const hullJudge = await agent(`You are an independent judge in herdr-world, a three.js world. Judge ONLY the outside of ${S.name}, modelled on ${S.after}: silhouette, proportions, colours, markings, landing stance. Look at ${D}/hull-shots/front.png, side.png and aft.png (Read each image) and the design ${D}/design.md; First, from WebSearch reference descriptions of ${S.after} (not from the design, which may share the builder's mistakes), list its identifying features: every countable one (fingers, engines, guns, windows, legs, fins), every permanent mark (dents, scorches, decals), and its colour under daylight. Then check each against the shots and say for each whether it is there and right. A missing or miscounted identifying feature, or a colour a fan would call wrong, is a "must"; so is anything else a fan would call the wrong ship; everything else is a "should". Be brief.`, { label: `hull-judge:${S.id}`, phase: 'Core', schema: JUDGE_SCHEMA, model: 'fable' })
const hullMusts = (hullJudge?.fixes ?? []).filter((f) => f.severity === 'must')
log(`${S.id}: hull check ${hullJudge?.verdict ?? 'none'}, ${hullMusts.length} must`)

phase('Parts')
// The core builds plan.js, kit.js and the entry file; a design that lists them as parts would
// start an agent with nothing to do.
const partList = (design?.parts ?? []).filter((p) => !/(^|\/)(plan|kit)\.js$/.test(p.file) && !p.file.endsWith(`ships/${S.id}.js`) && p.file !== `${S.id}.js`)
if (partList.length < (design?.parts ?? []).length) log(`${S.id}: ${(design?.parts ?? []).length - partList.length} core files dropped from the parts`)
const hullOwned = partList.some((p) => /hull\.js$/.test(p.file))
const hullFix = hullMusts.length && !hullOwned ? [() => agent(`${CTX}${ShipSpec}
Design: ${D}/design.md (source of record). The judge of the outside found: ${JSON.stringify(hullJudge.fixes)}. Fix every "must" and the cheap "should"s in world/ships/${S.id}/hull.js only (kit.js additively if unavoidable; other agents are building the part files in the same worktree right now, so touch nothing else). Keep it within the berth limits; rerun \`node world/ships/check.mjs ${S.id}\` and, if the hull's size changed, \`node world/ships/sizes.mjs --write\`. Reshoot ${D}/hull-shots/. Return the structured result.`, { label: `hull-fix:${S.id}`, phase: 'Parts', schema: BUILD_SCHEMA })] : []
const parts = await parallel([...hullFix, ...partList.map((p) => () => agent(`${CTX}${ShipSpec}${/hull\.js$/.test(p.file) && hullMusts.length ? '\nThe judge of the outside has already looked at the core hull. Fix every "must" and the cheap "should"s it found as part of your file: ' + JSON.stringify(hullJudge.fixes) + '. Reshoot ' + D + '/hull-shots/ when done.' : ''}
Design: ${D}/design.md (source of record). The core (plan.js, kit.js, hull.js, entry, flight) is already built; do not change plan.js or kit.js unless your area cannot work otherwise, and then only additively, saying so.
Your job: build world/ships/${S.id}/${p.file} completely: areas ${p.areas.join(', ')}. ${p.brief}
Every prop faithful to the source, every control that the design lists for these areas working, within the area budgets. Other agents are building the other part files in the same worktree at the same time: touch no file but yours (and additive plan/kit changes if unavoidable). Run \`node world/ships/check.mjs ${S.id}\` until it passes for your areas. Then look at your own areas the way the judges will: berth the ship on a browser-local page as the rig examples do. Other part agents share the bridge and the one-browser rule with you: if port ${S.port} already answers, use that bridge and leave it running; start it only if it does not answer. Take the browser in turn: \`mkdir ${D}/rig/.browser-lock\` before your shots (wait and retry while it exists), \`rmdir\` it right after. Shoot each area from the eye height the walk stands at, looking each way, and Read every shot. Fix, before returning: any prop that renders as a flat dark or flat light silhouette with no edges or shading, any prop that disappears against what stands behind it, any panel or console face left blank, and any lettering that runs past its plate or into its neighbour. Report each area's triangle count against its budget; under a third of the budget is too sparse unless the source room is bare. Return the structured result.`, { label: `part:${S.id}:${p.file}`, phase: 'Parts', schema: BUILD_SCHEMA }))])

phase('Verify')
const verify1 = await agent(`${CTX}
The ship is built (design ${D}/design.md). Your job: VERIFY end to end and integrate.
1. Run check.mjs for ${S.id} and the full test suite; fix integration breaks between the part files (smallest change).
2. Write ${D}/rig/w-${S.id}.mjs modelled on w-falcon.mjs: board the way the design says, walk every area (REACHED lines, AREAS MISSED line, WALK PASSED/FAILED line), work each interaction once, take off and return, walk back out. Do the browser-local berth inside w-${S.id}.mjs itself (as walk-with-berth.mjs does it), not in a separate wrapper: the orchestrator reruns exactly \`node run.mjs "" w-${S.id}.mjs <out>\` before merging, and the walk must pass that way.
3. Run it on your own bridge; require WALK PASSED and AREAS MISSED: none. Fix ship geometry (never loosen the walk tolerances) until it passes.
3b. Build the ship headless and probe it the way the judges do: (a) on a 10 cm grid over every walkable polygon of the plan, including doorways and stair heads, a ray straight down from 0.5 m must hit a drawn floor within 5 cm of the plan's height; (b) walking toward each wall and doorway jamb stops the eye at least the camera's near plane plus 5 cm from any drawn face, and never lets the feet past a wall into undrawn space. Fix every gap in the geometry or the plan, then add the probe as a test in your ship's own test file.
4. Write ${D}/rig/s-${S.id}.mjs taking one screenshot per area plus the boarding scene, the seat view and the flight, into ${D}/shots/, and a contact sheet ${D}/sheet.png (magick montage). Also record fps for the largest area and the Falcon corridor in the same run for comparison, once: other builds share this machine, so readings are noisy; do not rerun to chase noise. Report draw calls and triangles beside the fps, and act only on a gap that also shows in those counts.
Return the structured result with absolute screenshot paths.`, { label: `verify:${S.id}`, phase: 'Verify', schema: VERIFY_SCHEMA })

phase('Judge')
const judgePrompt = (lens) => `You are an independent judge of a ship interior in herdr-world, a three.js world: ${S.name}, modelled on ${S.after}. The owner wants it as faithful to the real ship as possible and at the standard of the TARDIS, Millennium Falcon and USS Enterprise interiors already in the world.
Look at the screenshots (Read each image): ${(verify1?.screenshots ?? []).join(', ')} and the sheet ${verify1?.sheet ?? D + '/sheet.png'}. Compare with the Falcon's sheet at ${S.falconSheet}. Code is in ${D}/wt/world/ships/${S.id}/ and ${D}/wt/world/ships/${S.id}.js; the design is ${D}/design.md; the walk log and fps are in ${D}/rig and ${D}.
Your lens: ${lens}
Judge harshly. "must" = blocks shipping. Verdict "ship" only if there are no musts. Score 0-10. Return structured.`
const judges = await parallel([
  () => agent(judgePrompt('FIDELITY: is this recognisably that ship, inside and out? Silhouette, proportions, colours, markings, the rooms and props a fan expects, the boarding and flight moments. Name each missing or wrong signature element.'), { label: `judge-fidelity:${S.id}`, phase: 'Judge', schema: JUDGE_SCHEMA, model: 'fable' }),
  () => agent(judgePrompt('CRAFT: lighting, materials, scale, clutter, empty or flat surfaces, z-fighting, things floating or clipping, walkability (stalls, cracks between floor pieces, unreachable areas), controls that do not respond, frame rate against the Falcon. Read the code for bugs too.'), { label: `judge-craft:${S.id}`, phase: 'Judge', schema: JUDGE_SCHEMA, model: 'fable' }),
])
const fixes = judges.filter(Boolean).flatMap((j) => j.fixes)
log(`${S.id}: ${fixes.filter((f) => f.severity === 'must').length} must, ${fixes.filter((f) => f.severity === 'should').length} should`)

phase('Fix')
const verify2 = fixes.length ? await agent(`${CTX}
Judges' findings for ${S.name} (fix every "must"; fix each "should" unless it conflicts with the source or the budgets, and say why if skipped):
${JSON.stringify(fixes, null, 1)}
Design: ${D}/design.md. Apply the fixes, then rerun check.mjs, the full tests, the walk ${D}/rig/w-${S.id}.mjs (WALK PASSED, AREAS MISSED: none) and the screenshots script ${D}/rig/s-${S.id}.mjs, rebuilding ${D}/sheet.png. Return the structured result, listing in problems any finding you did not fix and why, and in sharedFilesTouched every changed file outside world/ships/${S.id}/ and world/ships/${S.id}.js as \`git status --short\` shows it.`, { label: `fix:${S.id}`, phase: 'Fix', schema: VERIFY_SCHEMA }) : verify1

// A fix stage that returns without a passing full walk on its final code gets a walk-only stage:
// run it to the end and fix what fails, so no judge or merge sees an unwalked ship.
const walked = async (v, label) => {
  if (!v || v.walkPassed === true) return v
  log(`${S.id}: ${label} returned without a passing walk; walking it to the end`)
  const w = await agent(`${CTX}
The last stage of ${S.name} (${label}) returned without a passing full walk on its final code. Its report: ${JSON.stringify({ walkPassed: v.walkPassed, areasMissed: v.areasMissed, problems: v.problems }).slice(0, 4000)}
Change nothing visual. Run the walk ${D}/rig/w-${S.id}.mjs to the end on the current code. For each leg that fails, decide whether the ship or the walk script is wrong (a straight route through furniture that an owner would walk around is the script's fault: add the waypoint) and fix that one, then rerun the whole walk until WALK PASSED and AREAS MISSED: none; rerun check.mjs and the full tests if you changed ship code. Return the structured result, with the last stage's screenshots and sheet.`, { label: `walk:${S.id}`, phase: 'Fix', schema: VERIFY_SCHEMA })
  return w ? { ...v, ...w, screenshots: v.screenshots, sheet: v.sheet, sharedFilesTouched: [...(v.sharedFilesTouched ?? []), ...(w.sharedFilesTouched ?? [])] } : v
}

phase('Rejudge')
const final = await agent(`${judgePrompt('FINAL: both fidelity and craft. The first round of findings was: ' + JSON.stringify(fixes) + '. Check each "must" is fixed. A \"must\" in this round is only one of: an earlier must still not fixed, a regression the fixes caused, or something that stops the walk, a control or the flight from working. Anything else you notice for the first time is a \"should\", however clearly you see it; the orchestrator fixes those by hand. Report only what still blocks shipping or clearly falls short of the Falcon standard.')}
Current screenshots: ${(verify2?.screenshots ?? []).join(', ')}; sheet ${verify2?.sheet}.`, { label: `rejudge:${S.id}`, phase: 'Rejudge', schema: JUDGE_SCHEMA, model: 'fable' })

// More rounds while the rejudge still names a must: fix only what it found, then rejudge again.
let verifyN = await walked(verify2, 'fix'), finalN = final
const rounds = []
for (let round = 2; round <= 3; round++) {
  const musts = (finalN?.fixes ?? []).filter((f) => f.severity === 'must')
  if (!finalN || finalN.verdict === 'ship' || !musts.length) break
  log(`${S.id}: round ${round}, ${musts.length} must left`)
  const v = await agent(`${CTX}
Round ${round}. The rejudge of ${S.name} still blocks shipping. Fix every "must" below; fix each "should" unless it conflicts with the source or the budgets, and say why if skipped. A must is not yours to skip: if you think one is wrong, fix it anyway or show in problems the evidence that it is already met.
${S.notes ? 'Orchestrator notes, which settle any disagreement: ' + S.notes + '\n' : ''}Findings: ${JSON.stringify(finalN.fixes, null, 1)}
Design: ${D}/design.md. Apply the fixes, then rerun check.mjs, the full tests, the walk ${D}/rig/w-${S.id}.mjs (WALK PASSED, AREAS MISSED: none) and the screenshots script ${D}/rig/s-${S.id}.mjs, rebuilding ${D}/sheet.png. Return the structured result, listing in problems any finding you did not fix and why, and in sharedFilesTouched every changed file outside world/ships/${S.id}/ and world/ships/${S.id}.js as \`git status --short\` shows it.`, { label: `fix${round}:${S.id}`, phase: 'Fix', schema: VERIFY_SCHEMA })
  if (v) verifyN = await walked(v, `round ${round}`)
  const j = await agent(`${judgePrompt('FINAL round ' + round + ': both fidelity and craft. The last findings were: ' + JSON.stringify(finalN.fixes) + '. Check each "must" is fixed. A \"must\" in this round is only one of: an earlier must still not fixed, a regression the fixes caused, or something that stops the walk, a control or the flight from working. Anything else you notice for the first time is a \"should\", however clearly you see it; the orchestrator fixes those by hand. Report only what still blocks shipping or clearly falls short of the Falcon standard.')}
Current screenshots: ${(verifyN?.screenshots ?? []).join(', ')}; sheet ${verifyN?.sheet}.`, { label: `rejudge${round}:${S.id}`, phase: 'Rejudge', schema: JUDGE_SCHEMA, model: 'fable' })
  rounds.push({ round, verify: v, final: j })
  if (j) finalN = j
}

return {
  id: S.id, branch: `ship-${S.id}`, worktree: `${D}/wt`,
  design: design?.summary, sharedChanges: [...new Set([...(core?.sharedFilesTouched ?? []), ...parts.filter(Boolean).flatMap((p) => p.sharedFilesTouched ?? []), ...[verify1, verify2, ...rounds.map((r) => r.verify), verifyN].flatMap((v) => v?.sharedFilesTouched ?? [])])],
  verify: verifyN, firstJudges: judges, firstFinal: final, rounds, final: finalN,
}
