export const meta = {
  name: 'ship-blender',
  description: 'One ship: its hull remodelled in Blender, part by part, wired into the page and judged in the hangar',
  whenToUse: 'Run by fleet-blender for each ship; args: {id, name, original, after, size, home, kit, lane, refs, blender[, plan]}. With plan (the parts of an earlier run) it starts at the judge: another round for a ship already modelled.',
  phases: [
    { title: 'Plan', detail: 'worktree, before shots, measures.py, the parts and their briefs' },
    { title: 'Parts', detail: 'one lane per part, Blender, build-render-look-compare', model: 'opus' },
    { title: 'Assemble and wire', detail: 'the whole hull inside its budget; hull.glb drawn by the page', model: 'opus' },
    { title: 'Judge', detail: 'after shots from the before stand; a blind forced choice by two judges with no context, new shuffles each; a reader scores it and writes the work list from their tells' },
    { title: 'Match', detail: 'a second round per part and for the page on the defects the judge listed', model: 'opus' },
    { title: 'Finish', detail: 'rebuild, checks, tests, walk, pairs, commit', model: 'opus' },
    { title: 'Verdict', detail: 'the final shots blind-judged twice, scored by blind.mjs, reported' },
  ],
}

const S = args
const WT = S.lane + '/wt'
const BUILD = S.blender + ' --background --factory-startup --python world/ships/blender/build.py -- ' + S.id
const GREP = ' 2>&1 | grep -E "TRIS|WROTE|BYTES|SHEET|WARNING|FAILED|Error|Traceback|File |line "'
const SHOTS = 'bash ' + S.kit + '/rig/shots.sh'
const PAIR = 'bash ' + S.kit + '/rig/pair.sh'
const BLIND = 'node ' + S.kit + '/rig/blind.mjs'
const STAND = 'STAND=' + S.lane + '/before/stand.json '                    // every after shoot stands where the before run stood
const ROUND = S.plan && S.plan.parts && S.plan.parts.length ? 'r2' : 'r1'  // a further round's blind pictures do not overwrite the first's
const again = !!(S.plan && S.plan.parts && S.plan.parts.length)
const tag = (t) => S.id + ': ' + t

const CTX = [
  'You are one lane of a job in herdr-world, the owner\'s own first-person three.js hangar world: a round ship hangar on a space station where live terminal agents are shown as docked ships the owner walks round, boards and flies. The owner asked: "give blender all our spaceships and tell it to do better and be more hyper realistic". Each of the 32 ships gets its own tree of lanes; yours belong to ' + S.name + ' (id ' + S.id + ').',
  'Until now this ship\'s hull is put together in JavaScript from boxes, cylinders and lathes (world/ships/' + S.id + '.js and world/ships/' + S.id + '/). The job: model the hull in Blender, by headless Python scripts that write world/ships/' + S.id + '/hull.glb, so that in the hangar it reads at a glance as a real, built machine and not as primitives, and is plainly better than today\'s hull side by side. The crew\'s droids (world/droids) were remade this way and the owner called it the most impressive result they had seen.',
  S.original
    ? 'This ship is one of the project\'s ORIGINAL designs (a brand rule: originals copy no film\'s craft, set or logo). Its identity is today\'s hull: same silhouette, proportions, layout, colours and livery, made real. The reference for how real is real aerospace hardware; ' + S.refs + '/board.md and ' + S.refs + '/frames hold photographs of real craft and concept pictures chosen for it.'
    : 'This ship is modelled on ' + (S.after || S.name) + '. It is a guest ship of the owner\'s own non-commercial fan project: by the owner\'s recorded decision (PRODUCT.md, Brand Commitments, 2026-11-15) guest ships are faithful likenesses of their sources, and the ship\'s files already say what it is modelled on. Making the likeness closer to the reference frames is the job; do not swap in a design of your own. The references are film frames and drawings kept OUTSIDE the repo in ' + S.refs + ' (board.md says what each picture shows; frames/ holds them): look at them, never copy a file of them into the repo.',
  'Worktree of this ship (work here, nowhere else in any repo): ' + WT + ' (branch bl-' + S.id + '). Lane folder for everything not in the repo (previews, shots, notes): ' + S.lane + '. Blender 5.2: ' + S.blender + '. The shared kit, read-only for you: world/ships/blender/README.md (how a ship is declared and built, every command, the budget, the skins), world/ships/blender/build.py, world/ships/blender/shipkit.py, world/droids/kit.py, world/ships/hullglb.js and the section "A hull modelled in Blender" of world/ships/contract.md (how the page reads and paints the hull), and the shot rig ' + S.kit + '/rig (SHOTS.md there).',
  'WHAT THE FIRST FOUR SHIPS TAUGHT (independent judges compared their first Blender hulls with today\'s in the hangar and scored every one of them no better; these are the reasons, do not repeat them):\n- Likeness and identity come first. From 30 m the ship must read as itself at a glance: today\'s silhouette and proportions (or the reference\'s where today\'s is wrong), its colours, and above all its LIVERY: names, numbers, stripes, stencils, anti-glare panels, lamps, see-through canopies with the seats behind them. A Blender hull that dropped these read as an anonymous model and lost to the code-built one.\n- Real hulls are smooth. Skins are continuous curved surfaces with HAIRLINE seams a little darker than the paint (shipkit.seamed(), the README\'s first recommendation), not armour slabs with hand-wide black gaps. Use plated() only where the reference has real stepped plating. Never put a dark core under a skin and never cut triangles by loosening a skin\'s fit: both showed as black shards through white paint. Never decimate a mesh to fit the budget either (it tore plates and smeared fittings): build it with fewer faces.\n- Detail belongs at joints, openings and fittings: flanges, fairings, intake lips with wall thickness and depth, nozzle bells with a throat, hinges, latches, fastener rows, gear legs stout enough to carry the ship. Round things need enough sides to be round (tyres, nozzles, lips: 24 or more). No random greebles, no stacks of slabs, no stray spikes.\n- The paint must be as rich as today\'s. Three more ships were judged "a clean pale plastic toy", "chalk-white, an unpainted kit", "cold blue-white where today\'s is warm panelled plating": their page lanes had thrown away the hull\'s drawn plating, weathering and warm colours and painted flat clean paint. Today\'s worked skins, colours, lit windows, glows and lamp pools are kept and laid on the new shapes; the model adds form under them, it does not replace them with blankness.\n- Big forms before small ones. One ship lost outright (5 to 3) because its main forms were wrong: constant-section box girders where the reference tapers to thin tips, a flat-topped drum where the reference is a lens with a narrow rim band, open black voids where the reference has a dense band of machinery. Get the silhouette, the section and the taper of every main form right against the frames FIRST (compare the front, side and top previews with the reference before adding anything), and where today\'s hull has dense machinery relief keep that density, as shallow relief on a closed wall, never as a few boxes over a black hole.\n- Budget first (README "Budget first"). A part over its triangle share is NOT finished; say so rather than hand it on. The whole hull is 40000 triangles and 2.5 MB at most, and the check fails at 45000.\n- The page paints by the ship\'s own palette. Colours on screen come from the ship\'s materials and hexes as today\'s hull uses them; PAINTS in measures.py are for the previews and should be the same colours.',
  'Rules that bind every lane: touch only the files named as yours; never edit the shared kit, world/ships/sizes.json, world/cabin.js, any other ship, or anything else outside world/ships/' + S.id + ' and world/ships/' + S.id + '.js. No emojis in source. Inline comments aligned to one column per block. No hardcoded user name or home path in any file of the repo: build paths from the file\'s own location. Nothing personal (machine names, people\'s names) in files or commit messages: the repo is public. Never use port 4180 and never POST to a bridge. Tests run as plain "node --test <files>". The machine is busy (many lanes render at once): a slow start or a shot that times out once is the machine, run it again. TIME BOX: 20 minutes of wall clock, then report and stop; working beats complete, and what is not done is said plainly in your report.',
].concat(S.note ? ['ABOUT THIS SHIP IN PARTICULAR: ' + S.note] : []).join('\n\n')

const PLAN = {
  type: 'object',
  required: ['parts', 'summary'],
  properties: {
    summary: { type: 'string' },
    parts: {
      type: 'array', minItems: 2, maxItems: 4,
      items: {
        type: 'object', required: ['name', 'nodes', 'triangles', 'brief'],
        properties: {
          name: { type: 'string', description: 'the part module name, a python identifier: world/ships/<id>/blender/<name>.py' },
          nodes: { type: 'array', items: { type: 'string' } },
          triangles: { type: 'number' },
          brief: { type: 'string', description: 'the whole brief of this part for its lane' },
          views: { type: 'array', items: { type: 'string' }, description: 'VIEW=/absolute/reference.jpg pairs for --compare' },
        },
      },
    },
    wiring: { type: 'string', description: 'notes for the lane that wires hull.glb into the page: what must keep working, by file and function, and the livery list' },
  },
}
const PART = { type: 'object', required: ['built', 'summary'], properties: { built: { type: 'boolean' }, triangles: { type: 'number' }, summary: { type: 'string' }, open: { type: 'array', items: { type: 'string' } } } }
const WORK = { type: 'object', required: ['done', 'summary'], properties: { done: { type: 'boolean' }, check: { type: 'string' }, tests: { type: 'string' }, triangles: { type: 'number' }, summary: { type: 'string' }, problems: { type: 'array', items: { type: 'string' } } } }
const COUNTS = {
  type: 'object', required: ['after', 'of', 'glanceFar', 'far'], description: 'from the blind score.json; all 0 when no blind picture was scored',
  properties: { after: { type: 'number' }, of: { type: 'number' }, glanceFar: { type: 'number' }, far: { type: 'array', items: { type: 'number' }, description: '[won, of] of the far pictures' } },
}
const MADE = {
  type: 'object', required: ['ran', 'pass1', 'pass2', 'summary'],
  properties: {
    ran: { type: 'array', items: { type: 'string' }, description: 'each command run and its last line' },
    pass1: { type: 'array', items: { type: 'string' }, description: 'absolute paths of the pass1 pictures, as blind.mjs printed them after BLIND' },
    pass2: { type: 'array', items: { type: 'string' }, description: 'the same for pass2' },
    key: { type: 'string' }, problems: { type: 'array', items: { type: 'string' } }, summary: { type: 'string' },
  },
}
const PICKS = {
  type: 'object', required: ['pictures'],
  properties: {
    pictures: {
      type: 'array',
      items: {
        type: 'object', required: ['name', 'pick', 'sure', 'glance', 'tells', 'flaw'],
        properties: { name: { type: 'string' }, pick: { type: 'string', enum: ['A', 'B'] }, sure: { type: 'number' }, glance: { type: 'boolean' }, tells: { type: 'array', items: { type: 'string' } }, flaw: { type: 'string' } },
      },
    },
  },
}
const JUDGE = {
  type: 'object', required: ['better', 'before', 'after', 'blind', 'parts', 'summary'],
  properties: {
    better: { type: 'boolean' }, before: { type: 'number' }, after: { type: 'number' }, blind: COUNTS, summary: { type: 'string' },
    parts: { type: 'array', items: { type: 'object', required: ['name', 'defects'], properties: { name: { type: 'string' }, defects: { type: 'array', items: { type: 'string' } } } } },
    page: { type: 'array', items: { type: 'string' }, description: 'defects of the wiring, the paints, the livery or the page, not of a part' },
  },
}
const FINISH = {
  type: 'object', required: ['committed', 'check', 'summary'],
  properties: {
    committed: { type: 'boolean' }, commit: { type: 'string' }, check: { type: 'string' }, tests: { type: 'string' }, walk: { type: 'string' }, fps: { type: 'string' },
    sheet: { type: 'string' }, triangles: { type: 'number' }, summary: { type: 'string' },
    leftovers: { type: 'array', items: { type: 'string' } }, blind1: { type: 'array', items: { type: 'string' }, description: 'absolute paths of the pass1 blind pictures' }, blind2: { type: 'array', items: { type: 'string' }, description: 'the same for pass2' }, outside: { type: 'array', items: { type: 'string' }, description: 'files changed outside the ship' },
  },
}
const VERDICT = { type: 'object', required: ['better', 'before', 'after', 'blind', 'summary'], properties: { better: { type: 'boolean' }, before: { type: 'number' }, after: { type: 'number' }, blind: COUNTS, summary: { type: 'string' }, worst: { type: 'array', items: { type: 'string' } }, best: { type: 'string', description: 'the one pair that shows the difference best, absolute path' } } }

// The blind test: two judges with no context, one per pass, each shown only its pass's pictures
const nameOf = (p) => String(p).split('/').pop().replace(/\.jpg$/, '')
const blindBrief = (paths) => [
  "You judge pictures. You need no other context, and the test is void if you look for any: read ONLY the picture files listed below (with the Read tool), run no shell command, search nothing, open no other file or folder. Each picture shows two versions of the same spacecraft model standing in the same hangar of a browser 3D scene, shot from the same stand: version A is the left half, version B is the right half. The two versions were built separately. Which half holds which version changes at random from picture to picture, so judge every picture on its own and carry nothing over from one picture to the next. Ignore everything that is not the craft itself: the sky, the station and gantries behind, the deck, the boarding stairs, the name tag and the icons at the top.",
  "For every picture, answer one question: which version looks like the work of the more skilled, professional modeller, the one that reads more as a real machine and as this ship? You must pick; no ties. pick: A or B. sure: a whole number from 50 (a coin toss) to 100 (certain). glance: true if the difference is plain within two seconds at this size, false if it takes a careful look. tells: up to three concrete things on the WEAKER version that gave it away: where on the craft, what is wrong (not 'less detail': 'the engine bells are plain cones with flat black discs'). flaw: the one thing on the STRONGER version that still looks least professional.",
  "THE PICTURES (name: file), one answer each, under its name:\n" + paths.map((p) => '- ' + nameOf(p) + ': ' + p).join('\n'),
].join('\n\n')
const blindPass = (paths, label, ph) => (paths && paths.length ? agent(blindBrief(paths), { label, phase: ph, schema: PICKS, effort: 'high' }) : Promise.resolve(null))
const picksOf = (pass, r) => ({ [pass]: Object.fromEntries((r && r.pictures ? r.pictures : []).map((x) => [nameOf(x.name), { pick: x.pick, sure: x.sure, glance: x.glance, tells: x.tells || [], flaw: x.flaw || '' }])) })
const both = (a, b) => [a, b].every((r) => !!(r && r.pictures && r.pictures.length))   // both blind judges gave picks
const plain = (b, two) => !!(two && b && b.of > 0 && b.after * 8 >= b.of * 7)             // the blind rule for better: seven pictures in eight, both judges counted
const RULE = "better is not your opinion: it is true only if both blind judges gave picks AND the Blender (after) hull won at least seven pictures in eight of all the blind pictures (after / of at least 0.875: 14 of 16). One judge alone decides nothing: on a close ship two judges have split 7 of 8 against 2 of 8. The judges' glance marks are reported (glanceFar) but do not count: a hull that won every picture has had none. blind.mjs prints the counts and score.json holds them. The script applies the same rule to the counts you report."
const scoreSteps = (base, p1, p2) => {
  const files = [[1, p1], [2, p2]].filter(([, r]) => r && r.pictures && r.pictures.length)
  return files.length
    ? "Write these files exactly as given (the picks of judges who saw only the unlabelled pictures of one pass each, A the left half, B the right; the key says which half held the Blender hull):\n" +
      files.map(([k, r]) => base + '.picks-pass' + k + '.json:\n' + JSON.stringify(picksOf('pass' + k, r))).join('\n') +
      "\nThen run " + BLIND + " score " + base + ".key.json " + files.map(([k]) => base + '.picks-pass' + k + '.json').join(' ') + " and read " + base + ".score.json (its pictures list says per picture who won, and carries the tells and the flaw). " +
      (files.length < 2 ? "One judge gave nothing back, so score prints FAILED lines for that pass and exits 1: that is expected; the counts in score.json cover the pictures that were picked. " : "A FAILED line for a picture a judge left out is expected; the counts cover what was picked. ") +
      "blind: after, of, glanceFar and far exactly as score.json has them."
    : "No blind picks came back (the pictures were not made, or both blind judges failed): say so in summary, report blind as after 0, of 0, glanceFar 0, far [0, 0], and better false."
}

const note = (r) => (r ? (r.summary || '') + (r.open && r.open.length ? ' Open: ' + r.open.join('; ') : '') + (r.problems && r.problems.length ? ' Problems: ' + r.problems.join('; ') : '') : 'the lane gave nothing back')

// ---- Plan
let plan = again ? S.plan : null
if (!again) {
  phase('Plan')
  plan = await agent(CTX + '\n\n' + [
    'YOUR LANE: the plan. You write no model; you set every other lane of this ship up so their parts meet, as the coordinator did for the droids (world/droids/astromech.py and astromech_parts/measures.py are the worked example).',
    '1. Make the worktree: cd ' + S.home + ' && git worktree add -b bl-' + S.id + ' ' + WT + ' ships-blender (if it already exists, use it as it is). Check git -C ' + WT + ' merge-base HEAD main prints a commit of main.',
    '2. Before pictures of today\'s hull in the hangar: ' + SHOTS + ' ' + WT + ' ' + S.id + ' ' + S.lane + '/before (SHOTS.md says what it does; it takes one to four minutes; start it first and read the code while it runs; if it fails once on a timeout, run it again). Read the pictures.',
    '3. Read: world/ships/contract.md; world/ships/blender/README.md; world/ships/' + S.id + '.js and every file of world/ships/' + S.id + '/ that takes part in the hull (what build(g, m) makes, what it returns as moving parts, what doors(), idle(), the gear, the burn, the markings and livery drawn on canvases, and the cockpit or interior attach to or look at); ' + S.refs + '/board.md and the 6 to 12 frames that show the hull best (Read the images). world/ships/sizes.json gives this ship\'s size today: ' + JSON.stringify(S.size) + ' (fore and aft of the middle along z, half width, height, metres).',
    '4. Write world/ships/' + S.id + '/blender/measures.py: the frame (the contract\'s: +z nose, +y up, deck y = 0), every measure two parts share, taken from today\'s code so the new hull keeps its overall bounds (sizes.json must not change), its stance on the deck, and every point the page relies on: gear feet, hinges and pivots of each moving part, the hatch, ramp or canopy the owner boards by, openings the owner walks or looks through, engine and lamp positions, and the faces the livery is drawn on. NODES: one for the fixed hull and one for each thing the page moves or treats apart today (each landing leg on its own, ground equipment apart), on its true pivot. PAINTS: named by what they are, in the ship\'s own colours as today\'s code has them (hull, plate, dark, accent, glass, bare metal, heat, lamp ..., and a seam paint about 0.6 of the hull colour). PARTS: 3 or 4 parts, split so each is 20 minutes of one modeller\'s work and their seams fall on real joints. BUDGET 40000 triangles: the parts\' shares must add up to 36000 at most (the rest is headroom), following the README\'s "Budget first". VIEWS: 3 to 6 cameras in ship coordinates that match chosen reference frames, plus POSES for gear up and for each door open. Then run ' + BUILD + ' --no-write --preview ' + S.lane + '/preview' + GREP + ' from the worktree to prove the declaration loads (no parts yet: WARNING lines only).',
    '5. Write ' + S.lane + '/looks.json for the shot rig (LOOKS: the same cameras as VIEWS) and ' + S.lane + '/plan.md: what makes today\'s hull read as primitives (the worst ten things, each with the picture that shows it); what today\'s hull does WELL and must survive (the whole livery, item by item, with the file and function that draws each; see-through glass; lamps; anything the owner would miss); what the real thing has; and the split.',
    '6. Commit measures.py on bl-' + S.id + ' ("Declare the ' + S.name + '\'s Blender hull: measures, nodes and parts").',
    'Give back the parts. Each part\'s brief is the WHOLE of what its lane will know beyond the shared context: what the part is; its exact frame, bounds and the fixed points and neighbours it must meet (by the names in measures.py); what the references show there, layer by layer (main forms; secondary structure; small fittings where the eye comes close); which frames to compare with (absolute paths) and which VIEWS; which shipkit shapes fit and what skin (seamed, almost always); its triangle share and how to spend it; the faces to leave clean and flat or smoothly curved for the livery; and the three things that would most make the owner say it looks real. views: the --compare pairs (VIEW=/absolute/path.jpg). wiring: everything the page lane must keep working, by file and function, and the livery list from plan.md.',
  ].join('\n'), { label: tag('plan'), phase: 'Plan', schema: PLAN, effort: 'high' })
  if (!plan || !plan.parts || !plan.parts.length) return { id: S.id, ok: false, stage: 'plan', summary: 'no plan came back' }
}
const names = plan.parts.map((p) => p.name)

const partPrompt = (p, round, defects) => CTX + '\n\n' + [
  'YOUR LANE: one part of the hull, ' + (round === 1 ? 'first round' : 'a further round: the hull is assembled and standing in the hangar, and a judge has compared it with today\'s hull and the references') + '. Other lanes work on the other parts at the same moment in the same worktree, each in its own file.',
  'YOUR FILE (the only one you write): world/ships/' + S.id + '/blender/' + p.name + '.py   YOUR NODES: ' + p.nodes.join(', ') + '   TRIANGLE SHARE: ' + p.triangles + ' (a hard limit: the TRIS line of your --only build must be at or under it before you may report built)',
  'Read first: world/ships/blender/README.md in full; world/ships/' + S.id + '/blender/measures.py (never edit it: the others share it; a paint or measure you miss, use the nearest and say so in your report); the docstrings of world/ships/blender/shipkit.py and world/droids/kit.py; ' + S.lane + '/plan.md; the before pictures in ' + S.lane + '/before; your reference frames (Read the images).',
  'THE PART:\n' + p.brief,
  round === 1 ? '' : 'WHAT THE JUDGE SAW (fix these first, in this order; seen on the assembled ship in the hangar, pictures in ' + S.lane + '/pairs and ' + S.lane + '/after):\n- ' + defects.join('\n- ') + (again ? '\nThe kit has moved since your part was written (git log -3 world/ships/blender): seamed() is the skin to use and plated() no longer accepts a loose fit, so a skin built on a dark core or a loosened tolerance must be rebuilt as a smooth skin with seamed() seams; that also frees triangles.' : ''),
  'YOUR LOOP, repeated until it is good or the time is up: build and render your part\n  cd ' + WT + ' && ' + BUILD + ' --only ' + p.name + ' --preview ' + S.lane + '/preview/' + p.name + (p.views && p.views.length ? ' ' + p.views.map((v) => '--compare ' + v).join(' ') : '') + GREP + '\nthen Read the sheet PNG it names (and the single views and compare pictures beside it) and judge it with your own eyes against the reference and against what such hardware really looks like; fix; again. Use --views a,b for a quick look at two views. Every third turn look at the whole ship with the others\' parts as they stand: ' + BUILD + ' --no-write --views quarter,walk-front,walk-close --preview ' + S.lane + '/preview/whole-' + p.name + GREP + ' and check your seams with the neighbours. Hot pink in a render is a face seen from behind (inside out, or a hole in a solid): fix it.',
  'WHAT GOOD MEANS: from where the owner walks (eye 2.3 m above the deck, from 30 m away down to arm\'s reach) it reads as a real machine and as this ship: a true silhouette; curved skins that are curved, not faceted; hairline seams and a few toned panels; bevelled and chamfered edges that catch the light; real joints where parts meet (flanges, collars, fairings), never one primitive pushed through another; depth in every opening (intakes, nozzles, vents, wheel wells, windows) instead of a flat dark face; the smallest detail only where the eye comes close; engineered and plausible. Hyper realistic is the bar: if a view of it could still be described as "a box with cylinders on it", it is not done; if it could be described as "covered in slabs and bits", it is overdone.',
  'RULES OF THE GEOMETRY: closed solids only; no two faces in one plane on top of each other (they flicker); let parts sink a little into what they sit on; bevels sized to the thing; one material per piece, from PAINTS; lit things use the paints marked lit; stay inside the bounds and fixed points of measures.py because the page, its walk plan, its lights, its livery and its animations already stand round this hull. A header comment on the module says what it builds, its frame, and a "For the page:" list of every face left free for livery the page draws (middle, size, facing) and every point the page will need.',
  'Do not run git add, commit or stash: several lanes share this worktree and a later lane commits. Report: built (your part builds without FAILED AND is inside its triangle share), triangles, what you made, what you compared and saw, and what is still open.',
].filter(Boolean).join('\n\n')

const KEEP = 'keep EVERYTHING else the ship does today exactly as it is: the moving parts build() returns and how doors(), idle() and the boarding move them (now the model\'s own nodes on their pivots); landing gear folding (each leg handed to hullglb\'s legs()) and ground equipment staying behind (grounded()); the whole LIVERY, re-laid on the new skin so every name, number, stripe, stencil and anti-glare panel of today\'s hull is there and readable (the stencils stay; a drawn seam is dropped only where the model has a real one in the same place); the PAINT ITSELF at least as rich as today\'s: where today\'s hull wears a drawn skin (plating, rivet rows, streaks, stains, weathering, tone that varies from panel to panel) the new skin wears it too, by passing the ship\'s own pictured material for that paint (hullglb draws a ship\'s own material with a picture as it is, through the model\'s uv in metres) or by laying that canvas as the paint\'s map, in today\'s colours; a flat clean paint where today\'s hull had a worked skin reads as an unpainted plastic kit and loses; see-through canopies and windows with what is seen through them (the ship\'s own glass material, or kind glass with clear: true); lamps in their new housings; engine glows and burns; what the cockpit and the interior show of the hull; every opening the owner walks or looks through where the plan has it. Colours come from the ship\'s own palette as today. Delete the code the model replaces; leave nothing drawn twice and no code-built part standing where the model has one.'

if (!again) {
  // ---- Parts, first round
  phase('Parts')
  const first = await parallel(plan.parts.map((p) => () => agent(partPrompt(p, 1, []), { label: tag(p.name), phase: 'Parts', schema: PART, model: 'opus', effort: 'high' })))
  const firstNotes = plan.parts.map((p, i) => p.name + ': ' + note(first[i])).join('\n')

  // ---- Assemble (Blender) and wire (page), side by side
  phase('Assemble and wire')
  await parallel([
    () => agent(CTX + '\n\n' + [
      'YOUR LANE: assemble the hull in Blender. The part lanes have each written a module under world/ships/' + S.id + '/blender/. What they reported:\n' + firstNotes,
      'YOUR FILES: the part modules (the smallest change that makes a part build, parts meet, or the budget hold; say which and why) and world/ships/' + S.id + '/hull.glb, which only you write. Not measures.py unless a number in it is plainly wrong (say so). A lane beside you is wiring the page at the same moment and reads hull.glb: write it early, then again whenever it is better.',
      '1. cd ' + WT + ' && ' + BUILD + ' --preview ' + S.lane + '/preview/whole' + GREP + '. Read the sheet and the walk views. 2. Fix, worst first: FAILED lines; hot pink; gaps, clashes and steps where parts meet; anything that reads broken from the walk views. 3. Hold the budget: 40000 triangles and 2.5 MB. Find triangles in flat and hidden places, in segment counts nobody sees, in fittings nobody reaches, by turning a plated skin into a seamed one; NEVER by loosening a skin\'s fit or thinning what the eye lands on. 4. Render the POSES (gear up, each door open) once and check nothing tears or floats. 5. Leave the final hull.glb written and say its TRIS and BYTES lines.',
      'Do not run git add, commit or stash. Report: done (the hull builds whole, inside the budget, with no hot pink in the walk views), triangles, what you changed in which part, and every problem left, one line each.',
    ].join('\n\n'), { label: tag('assemble'), phase: 'Assemble and wire', schema: WORK, model: 'opus', effort: 'high' }),
    () => agent(CTX + '\n\n' + [
      'YOUR LANE: put the Blender hull into the page. The part lanes have each written a module under world/ships/' + S.id + '/blender/, and a lane beside you is assembling them into world/ships/' + S.id + '/hull.glb at this moment (if the file is not there yet, write a first one yourself with ' + BUILD + GREP + ' and carry on; after that the file is the other lane\'s, read it as it stands). The node names, pivots and paint names are fixed by measures.py, so your wiring does not wait for the final shapes.',
      'The plan lane\'s notes on what must keep working:\n' + (plan.wiring || '(none given: read the ship\'s files and ' + S.lane + '/plan.md)'),
      'YOUR FILES: world/ships/' + S.id + '.js and the JavaScript files of world/ships/' + S.id + '/ (not the blender folder, not hull.glb).',
      '1. First run node --test world/ships/' + S.id + '/*.test.mjs world/ships/ships.test.mjs world/ships/hullglb.test.mjs > ' + S.lane + '/tests-before.txt 2>&1 before your first edit. 2. Read world/ships/hullglb.js, the contract\'s section on a hull modelled in Blender, and world/ships/tardis/box-blender.js. Make the ship\'s build(g, m) draw the hull from hull.glb through hullglb.js, each material painted by name, and ' + KEEP,
      '3. Prove it: node world/ships/check.mjs ' + S.id + ' must end PASS (a triangle count over the limit is the assembling lane\'s to fix, everything else is yours); the tests must not fail on anything that passed in tests-before.txt; the hull\'s bounds must match sizes.json (node world/ships/sizes.mjs prints them; do not write the file). 4. See it, standing where the before run stood: ' + STAND + 'LOOKS=' + S.lane + '/looks.json ' + SHOTS + ' ' + WT + ' ' + S.id + ' ' + S.lane + '/wired, Read the pictures against ' + S.lane + '/before, and fix what the page shows wrong (livery missing or unreadable, a paint too flat or too shiny, a part missing or drawn twice, glass opaque, a lamp off its housing). A "FAILED:" line from the rig (a shader that did not compile, a console error) is yours to fix.',
      'Do not run git add, commit or stash. Report: done (the page draws the Blender hull with its livery and check.mjs passes apart from triangles), the check\'s last line, the tests\' counts, and every problem left, one line each.',
    ].join('\n\n'), { label: tag('wire'), phase: 'Assemble and wire', schema: WORK, model: 'opus', effort: 'high' }),
  ])
}

// ---- Judge: commit what stands, shoot it from the before stand, judge it blind, then read the result
phase('Judge')
const made = await agent(CTX + '\n\n' + [
  "YOUR LANE: the shots for the judges. You change no source file and you judge nothing: four commands, then report what you ran and where the blind pictures are.",
  again
    ? '1. The shared kit has moved since this ship was built (ship-scale paint wear, see-through glass, a seamed skin, a plated skin that refuses a loose fit, a shot rig that holds the sky still). In ' + WT + ': git status must be clean or you commit what stands first (git add -A world/ships/' + S.id + ' world/ships/' + S.id + '.js && git commit -m "The ' + S.name + '\'s Blender hull as it stood after its second round"); then git merge --no-edit ships-blender; then rebuild the hull with the new kit: ' + BUILD + ' --preview ' + S.lane + '/preview/whole' + GREP + ' (a FAILED build is a finding: say which part and why, and judge the hull.glb that is there). 2. Today\'s hull again under the held sky: ' + SHOTS + ' ' + S.kit + '/wt ' + S.id + ' ' + S.lane + '/before (that worktree has the code-built hull; overwrite the old folder).'
    : '1. In ' + WT + ' commit what the lanes left: git add -A world/ships/' + S.id + ' world/ships/' + S.id + '.js && git commit -m "Model the ' + S.name + '\'s hull in Blender and draw it in the page: first round". 2. (Today\'s hull was shot by the plan lane into ' + S.lane + '/before.)',
  "If " + S.lane + "/before/stand.json is not there (the before run is older than the rig's stands), shoot today's hull again first: " + SHOTS + " " + S.kit + "/wt " + S.id + " " + S.lane + "/before (that worktree has the code-built hull; overwrite the old folder). 3. The Blender hull in the hangar, standing where the before run stood (same berth, side and held sky; the run fails with a FAILED: line if it cannot): " + STAND + "LOOKS=" + S.lane + "/looks.json " + SHOTS + " " + WT + " " + S.id + " " + S.lane + "/after, then " + PAIR + " " + S.lane + "/before " + S.lane + "/after " + S.lane + "/pairs. A run that times out once is the machine: run it again. If the page does not draw the Blender hull at all, say so under problems.",
  "4. The blind pictures: " + BLIND + " make " + S.lane + "/before " + S.lane + "/after " + S.lane + "/blind/" + ROUND + " (it writes pass1 and pass2, each picture the two shots side by side with no label and the sides shuffled, and the key beside the folder; never open the key). Return under pass1 and pass2 the absolute paths it printed after BLIND, each pass's own, and under key the path after KEY. Do not Read the blind pictures and do not say which side is which: two judges with no context look at them next.",
].join('\n\n'), { label: tag('judge shots'), phase: 'Judge', schema: MADE, effort: 'high' })
const [blind1, blind2] = await parallel([
  () => blindPass(made && made.pass1, tag('blind pass1'), 'Judge'),
  () => blindPass(made && made.pass2, tag('blind pass2'), 'Judge'),
])
if (!made || !(made.pass1 || []).length) log(tag('no blind pictures came back; the reader judges without a blind count and better stays false'))
const judge = await agent(CTX + '\n\n' + [
  "YOUR LANE: the reader of the blind test, and the work list. You change no source file.",
  "Where things stand: the Blender hull was committed and shot in the hangar from the same stand as today's hull (" + S.lane + "/after against " + S.lane + "/before, pairs in " + S.lane + "/pairs). The lane that shot them reported: " + (made ? made.summary + (made.problems && made.problems.length ? ' Problems: ' + made.problems.join('; ') : '') : 'nothing') + ". Two judges with no context and no story of this ship were then shown the before and after shots side by side, unlabelled, the sides shuffled per picture and per pass, one pass each, and asked which half looks like the work of the more skilled, professional modeller.",
  "1. " + scoreSteps(S.lane + '/blind/' + ROUND, blind1, blind2) + " " + RULE,
  "2. Then look, with your own eyes (Read the images), at: every pair in " + S.lane + "/pairs (today's hull left, the Blender hull right, shot from the same stand under the same held sky); the single after shots, the close ones above all; the Blender previews in " + S.lane + "/preview/whole; and the reference frames in " + S.refs + "/frames with " + S.refs + "/board.md. If the page does not draw the Blender hull at all, say so under page and judge the Blender previews instead.",
  'Judge as the owner will, standing in the hangar: does it read as a real machine, and as THIS ship? Score today\'s hull and the Blender hull from 0 to 10 on that one question (10: could pass for a photograph of the studio model or the real craft; 5: a decent game model; 2: boxes and cylinders). These scores are a second opinion beside the blind count, logged as they are; better follows the rule in step 1. Anything today\'s hull has that the Blender hull lost (livery, see-through glass, a lamp, a true proportion) counts against it in full.',
  "Start the work list from the blind judges' words: in score.json, for every picture the Blender hull lost (winner before) its tells are the Blender hull's defects, and for every picture it won (winner after) its flaw is. Each of those is a defect to place on a part or on the page, in the wording below; you may add what you see yourself in the pairs and against the reference frames.",
  'Then the work list for the next round, which is the point of your lane: for each part (' + names.join(', ') + ') the concrete defects, worst first, at most six each, each one a thing a modeller can act on without asking: where it is on the ship, what is wrong, which picture shows it (file name), what the reference or real hardware has there instead. Not "add detail": "the engine bells are plain cones with a flat black disc; frame 12 shows a ribbed bell with a recessed throat and a heat-stained lip". Find the CAUSE where you can (read the part\'s code: a number, a call) so the fix is one edit and not a guess. Under page, the same for what is not a part\'s fault: livery, paints, glass, lamps, shadows, a part not drawn, something drawn twice, a moving part that sits wrong, triangles over budget.',
].join('\n\n'), { label: tag('judge read'), phase: 'Judge', schema: JUDGE, effort: 'high' })
if (judge) judge.better = plain(judge.blind, both(blind1, blind2))
if (judge) log(tag('blind ' + (judge.blind ? judge.blind.after + ' of ' + judge.blind.of + ', at a glance far ' + judge.blind.glanceFar + ' of ' + (judge.blind.far || [])[1] : 'none') + ' -> better ' + judge.better + '; scores ' + judge.before + ' -> ' + judge.after))

// ---- Match: the parts and the page, side by side
phase('Match')
const defectsOf = (name) => { const hit = judge && judge.parts ? judge.parts.find((x) => x.name === name) : null; return hit ? hit.defects : [] }
const pageList = judge && judge.page && judge.page.length ? judge.page : []
const matched = await parallel([
  ...plan.parts.map((p) => () => {
    const defects = defectsOf(p.name)
    if (judge && !defects.length) return Promise.resolve({ built: true, summary: 'the judge listed nothing for this part', open: [] })
    return agent(partPrompt(p, 2, defects.length ? defects : ['The judge gave no list: compare the assembled ship in ' + S.lane + '/pairs and ' + S.lane + '/preview/whole with your reference frames yourself and fix the six worst things in your part.']), { label: tag(p.name + ' match'), phase: 'Match', schema: PART, model: 'opus', effort: 'high' })
  }),
  () => agent(CTX + '\n\n' + [
    'YOUR LANE: the page side, a further round. The Blender hull stands in the hangar and a judge has compared it with today\'s hull (scores: today ' + (judge ? judge.before : '?') + ', Blender ' + (judge ? judge.after : '?') + '). The part lanes are fixing their modules at this moment; you fix what the page does with the hull.',
    'YOUR FILES: world/ships/' + S.id + '.js and the JavaScript files of world/ships/' + S.id + '/ (not the blender folder, not hull.glb).',
    'WHAT THE JUDGE SAW ON THE PAGE SIDE (worst first; pictures in ' + S.lane + '/pairs and ' + S.lane + '/after):\n- ' + (pageList.length ? pageList.join('\n- ') : 'No list came back: read the pairs yourself against ' + S.lane + '/plan.md\'s list of what must survive, and fix the worst six things the page does wrong.'),
    'The standing brief, if any of it is not yet done: the ship\'s build(g, m) draws the hull from hull.glb through world/ships/hullglb.js (read it and the contract\'s section; wear, glass with clear: true, lamps with bright are options now) and must ' + KEEP,
    'Prove each fix in the page, standing where the before run stood: ' + STAND + 'LOOKS=' + S.lane + '/looks.json ONLY=<names> ' + SHOTS + ' ' + WT + ' ' + S.id + ' ' + S.lane + '/page (SHOTS.md says how ONLY picks views), Read the pictures. node world/ships/check.mjs ' + S.id + ' must end PASS apart from a triangle count, and the tests in ' + S.lane + '/tests-before.txt that passed must still pass (make that file first if it is not there: git stash is forbidden, so run them on ' + S.kit + '/wt, which has today\'s hull).',
    'Do not run git add, commit or stash. Report: done, the check\'s last line, the tests\' counts, what you fixed, and every problem left, one line each.',
  ].join('\n\n'), { label: tag('page match'), phase: 'Match', schema: WORK, model: 'opus', effort: 'high' }),
])
const secondNotes = plan.parts.map((p, i) => p.name + ': ' + note(matched[i])).join('\n')
const pageNote = note(matched[plan.parts.length])

// ---- Finish
phase('Finish')
const finish = await agent(CTX + '\n\n' + [
  'YOUR LANE: finish the ship. The parts and the page have had a further round (uncommitted in the worktree).\nParts:\n' + secondNotes + '\nPage: ' + pageNote,
  'YOUR FILES: everything under world/ships/' + S.id + '/ and world/ships/' + S.id + '.js. ' + WT + '/.claude/walks is NOT yours (copy a walk into a rig to run it, never edit it).',
  '1. Rebuild the whole hull (' + BUILD + ' --preview ' + S.lane + '/preview/final' + GREP + '), read the sheet and the walk views, mend seams, clashes, hot pink, and hold the budget (40000 triangles, .glb under 2.5 MB) without loosening any skin. 2. node world/ships/check.mjs ' + S.id + ' must end PASS; node --test world/ships/' + S.id + '/*.test.mjs world/ships/ships.test.mjs world/ships/hullglb.test.mjs world/helm.test.mjs world/boarding.test.mjs with nothing failing that passed in ' + S.lane + '/tests-before.txt; bounds as sizes.json has them (node world/ships/sizes.mjs). Fix what fails in the ship\'s files, never in the test or the kit. 3. Shots and pairs, standing where the before run stood (same berth, side and held sky): ' + STAND + 'FPS=1 LOOKS=' + S.lane + '/looks.json ' + SHOTS + ' ' + WT + ' ' + S.id + ' ' + S.lane + '/final, then ' + PAIR + ' ' + S.lane + '/before ' + S.lane + '/final ' + S.lane + '/pairs-final; Read the pairs; no FAILED line may remain; fix the worst thing you see if time allows and shoot again. Last of all, once the final shots stand: ' + BLIND + ' make ' + S.lane + '/before ' + S.lane + '/final ' + S.lane + '/blind/final, and return the absolute paths it printed after BLIND under blind1 (the pass1 pictures) and blind2 (pass2); do not Read them and do not say which side is which. 4. If ' + WT + '/.claude/walks/w-' + S.id + '.mjs exists, copy the rig (cp -R ' + S.kit + '/rig ' + S.lane + '/rig, once), copy the walk into it, and run it once against a bridge on this ship\'s port as SHOTS.md describes for a walk; WALK PASSED or the legs that failed go in your report (a leg that fails the same way on ' + S.kit + '/wt is not yours). 5. Commit on bl-' + S.id + ' (plain messages that say what the ship now is; nothing personal). git status must be clean and git diff --stat ships-blender..HEAD must list only world/ships/' + S.id + '.js and world/ships/' + S.id + '/ (anything else goes in "outside" with why).',
  'Report honestly: committed and the commit\'s hash; check\'s last line; the tests\' counts; the walk\'s verdict; the FPS line; triangles; sheet (the contact sheet of the final pairs, ' + S.lane + '/pairs-final/sheet.jpg); leftovers (what another round should fix, each one line).',
].join('\n\n'), { label: tag('finish'), phase: 'Finish', schema: FINISH, model: 'opus', effort: 'high' })

// ---- Verdict: the final shots judged blind, twice, then scored and reported
phase('Verdict')
const [final1, final2] = await parallel([
  () => blindPass(finish && finish.blind1, tag('blind final pass1'), 'Verdict'),
  () => blindPass(finish && finish.blind2, tag('blind final pass2'), 'Verdict'),
])
if (!finish || !(finish.blind1 || []).length) log(tag('no final blind pictures came back; the verdict has no blind count and better stays false'))
const verdict = await agent(CTX + '\n\n' + [
  "YOUR LANE: the final verdict. You change no file of the repo; you write the picks files below, run the score and read. The ship has had its rounds; the finishing lane reported: " + (finish ? finish.summary : 'nothing') + ". Two judges with no context and no story of this ship were shown the before shots and the final shots side by side, unlabelled, the sides shuffled per picture and per pass, one pass each.",
  "1. " + scoreSteps(S.lane + '/blind/final', final1, final2) + " " + RULE,
  "2. Look (Read the images) at every pair in " + S.lane + "/pairs-final (today's hull left, the finished Blender hull right, shot from the same stand under the same held sky; if that folder is missing say so and use " + S.lane + "/pairs), the close single shots in " + S.lane + "/final, and six of the reference frames in " + S.refs + "/frames (board.md says which show the hull).",
  "3. Score both from 0 to 10 on one question, as the owner standing in the hangar: does it read as a real machine, and as THIS ship (10: could pass for a photograph of the studio model or the real craft; 5: a decent game model; 2: boxes and cylinders)? These scores are a second opinion beside the blind count; better follows the rule above. Anything today's hull has that the Blender hull lost counts against it in full. Do not be kind: the owner will look at the same pictures. Give the one pair that shows the difference best (absolute path), and under worst the five things still most wrong, each one line a modeller can act on, starting from the blind judges' tells on pictures the Blender hull lost and their flaws on pictures it won.",
].join('\n\n'), { label: tag('verdict'), phase: 'Verdict', schema: VERDICT, effort: 'high' })
if (verdict) verdict.better = plain(verdict.blind, both(final1, final2))

return {
  id: S.id, ok: !!(finish && finish.committed && finish.check && /PASS/.test(finish.check)), branch: 'bl-' + S.id, worktree: WT,
  parts: plan.parts,
  judge: judge ? { better: judge.better, before: judge.before, after: judge.after, blind: judge.blind || null } : null,
  verdict, finish,
}
