export const meta = {
  name: 'fleet-verify',
  description: 'Each Blender ship checked and mended: check.mjs, its tests, its bounds, its walk; first another modelling round for the ships given a plan',
  phases: [{ title: 'Verify', detail: 'a verify-and-mend lane per ship, repeated until clean or three tries' }],
}
const VERIFY = {
  type: 'object', required: ['clean', 'check', 'summary'],
  properties: {
    clean: { type: 'boolean', description: 'check PASS, no failing test of this ship, bounds match, walk passed or no walk exists' },
    check: { type: 'string' }, own: { type: 'array', items: { type: 'string' }, description: 'tests still failing that are this ship’s' },
    foreign: { type: 'array', items: { type: 'string' }, description: 'tests failing that fail the same way on the kit worktree' },
    sizes: { type: 'boolean' }, walk: { type: 'string' }, commit: { type: 'string' }, reshot: { type: 'boolean' },
    changed: { type: 'array', items: { type: 'string' } }, summary: { type: 'string' },
  },
}
const brief = (S, tries, last) => [
  "You are one lane of a job in herdr-world, the owner's own first-person three.js hangar world, where live terminal agents are shown as docked ships the owner walks round, boards and flies. Every ship's hull has just been remodelled in Blender (world/ships/<id>/blender/*.py write world/ships/<id>/hull.glb; the ship's JavaScript draws it through world/ships/hullglb.js) by lanes that ran out of time before proving the ship still works. Yours is " + S.name + " (id " + S.id + "): prove it works, and mend what does not.",
  "Worktree (work here only): " + S.lane + "/wt, branch bl-" + S.id + ". Lane folder for anything not in the repo: " + S.lane + ". The kit worktree " + S.kit + "/wt (branch ships-blender) has every ship with today's code-built hull: it is your reference for what passed before, read-only. Blender: " + S.blender + ". Read world/ships/blender/README.md and the section on a hull modelled in Blender in world/ships/contract.md before changing anything, and " + S.kit + "/rig/SHOTS.md before running the rig.",
  "YOUR FILES: world/ships/" + S.id + ".js and everything under world/ships/" + S.id + "/ (model, page code, the ship's own tests). Never the shared kit, world/ships/sizes.json, world/ships/ships.test.mjs, world/cabin.js, another ship, or .claude/walks (copy a walk into a rig to run it). No emojis in source; inline comments aligned to one column per block; no hardcoded user name or home path in the repo; nothing personal in files or commit messages (the repo is public). Never port 4180, never a POST to a bridge. Tests run as plain node --test. The machine is busy: a run that times out once is run again.",
  "DO, in this order:\n1. cd " + S.lane + "/wt; commit anything left uncommitted that belongs to the ship (not __pycache__); git merge --no-edit ships-blender (the kit moved; a conflict in a kit file is resolved to the kit's side).\n2. node world/ships/check.mjs " + S.id + " must end PASS.\n3. node --test world/ships/" + S.id + "/*.test.mjs world/ships/ships.test.mjs world/ships/hullglb.test.mjs world/helm.test.mjs world/boarding.test.mjs world/canopy.test.mjs world/exits.test.mjs. For every failure, run the same test in " + S.kit + "/wt: failing there the same way, it is foreign (the test 'N aboard tardis2 puts the owner in the helm seat' is known to fail on main); passing there, it is YOURS and you mend it in the ship's files: the model (the part's .py, then rebuild: " + S.blender + " --background --factory-startup --python world/ships/blender/build.py -- " + S.id + ") or the page code. A test of the ship's own that pins the inside of the old code-built hull (triangle shares of hull.js's parts, a raycast through the hull group's direct children, a part found by its place in a list) may be rewritten to hold the SAME property on the new hull; never delete a test, never loosen what it protects (floors, walls, clearances, doorways, sight lines, seats, controls), and name each test you rewrote and why.\n4. Bounds: node world/ships/sizes.mjs must give this ship exactly what world/ships/sizes.json has (" + JSON.stringify(S.size) + "); if not, the model is at fault: bring the part that grew or shrank back, never the file.\n5. The walk: if .claude/walks/w-" + S.id + ".mjs exists, copy the rig once (cp -R " + S.kit + "/rig " + S.lane + "/rig) and the walk into it, and run it against a bridge on this ship's port as SHOTS.md describes for a walk. Every leg must pass. A leg that fails: run the same walk against " + S.kit + "/wt; failing there too, it is not yours (say so); passing there, mend the ship (the hull is in the way of the feet or the eye, a moving part sits wrong, a control cannot be pointed at).\n6. If you changed the model or how the page draws it: shoot it again (LOOKS=" + S.lane + "/looks.json bash " + S.kit + "/rig/shots.sh " + S.lane + "/wt " + S.id + " " + S.lane + "/final, then bash " + S.kit + "/rig/pair.sh " + S.lane + "/before " + S.lane + "/final " + S.lane + "/pairs-final), Read two pairs, and make sure nothing got worse to look at and no FAILED line (a shader, a console error) remains.\n7. Commit on bl-" + S.id + " with a plain message saying what was mended. git status clean.",
  last ? "A LANE BEFORE YOU LEFT THIS (try " + tries + " of 3 in this pass; start from it, do not redo what it proved; where it says a walk leg is flaky or not attributed, settle it: run that walk on the kit worktree too, and on this ship twice):\n" + last : "",
  "TIME BOX: 20 minutes, then report and stop. Report exactly what you ran and saw: clean (true only if check is PASS, no test of this ship's fails, the bounds match, and the walk passed or there is none), check's last line, own (this ship's tests still failing, each with its one-line cause), foreign, sizes, walk (WALK PASSED with the leg count, or the legs that fail and whose they are, or none), the commit, reshot, changed (files), and what the next lane should do first if you are not clean.",
].filter(Boolean).join("\n\n")

phase('Verify')
const queue = args.ships.slice()
const done = []
const worker = async () => {
  while (queue.length) {
    const S = queue.shift()
    let again = null
    if (S.plan) {
      try { again = await workflow({ scriptPath: args.child }, S) } catch (error) { again = { ok: false, summary: String(error && error.message || error) } }
      log(S.id + ': another round, verdict ' + (again && again.verdict ? again.verdict.before + ' -> ' + again.verdict.after : 'none'))
    }
    let last = S.last ? { clean: false, summary: S.last } : null
    let tries = 0
    while (tries < 3 && !(last && last.clean)) {
      tries += 1
      const note = last ? last.summary + (last.own && last.own.length ? ' Own tests failing: ' + last.own.join('; ') : '') + ' Walk: ' + (last.walk || '?') + ' Check: ' + (last.check || '?') : ''
      const got = await agent(brief(S, tries, note), { label: S.id + ': verify ' + tries, phase: 'Verify', schema: VERIFY, model: 'opus', effort: 'high' })
      if (got) last = got
    }
    done.push({ id: S.id, tries, again: again ? { verdict: again.verdict || null } : null, verify: last })
    log(S.id + ': ' + (last && last.clean ? 'clean' : 'NOT clean') + ' after ' + tries)
  }
}
await parallel(Array.from({ length: args.pool || 10 }, () => worker))
return done
