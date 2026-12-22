// One ship proved, in a process of its own: laid out, measured, probed, walked, checked and
// tested, with the result written as one line of JSON for tests/prove.mjs to gather.
//
//   node tests/proving/ship.mjs <id> [--no-tests] [--no-check] [--frames 60,20]
//
// The stages, each ok, known or failed, with its findings in plain words:
//   check    node world/ships/check.mjs <id> ends PASS (the contract and its triangle budgets)
//   bounds   the hull measures what world/ships/sizes.json says
//   hull     each hull.glb within its model's triangle budget and the Blender build's weight
//   floor    the 10 cm floor probe (floor.mjs)
//   walk     the walk through every room, at each length of frame asked for (walk.mjs)
//   tests    the ship's own tests, world/ships/<id>/*.test.mjs
// A finding listed for the ship in known.json is kept as known: it is shown, and does not fail
// the ship until there is more of it than was kept.
import path from 'node:path';
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const args = process.argv.slice(2);
const id = args.find((arg) => !arg.startsWith('--'));
const flag = (name) => args.includes(`--${name}`);
const value = (name, otherwise) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : otherwise);
const frames = value('frames', '60,20').split(',').map(Number).filter((n) => n > 0);
const TEST_LIMIT = Number(value('test-minutes', 30)) * 60000;

// A command run to its end: { code, out, ms }, `code` null when it ran out of time.
function run(command, most) {
  const started = performance.now();
  return new Promise((resolve) => {
    const child = spawn(process.execPath, command, { cwd: root, env: { ...process.env, HERDR_WORLD_FLEET: path.join(root, 'fleet.example.json'), HERDR_WORLD_NAMES: 'off', HERDR_WORLD_KEEP: path.join(root, '.planning', 'test-keep'), NODE_TEST_CONTEXT: undefined } });
    let out = '';
    child.stdout.on('data', (data) => { out += data; });
    child.stderr.on('data', (data) => { out += data; });
    const timer = setTimeout(() => child.kill('SIGKILL'), most);
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      resolve({ code: signal ? null : code, out, ms: Math.round(performance.now() - started) });
    });
  });
}

async function checked() {
  const ran = await run(['world/ships/check.mjs', id], 10 * 60000);
  const lines = ran.out.split('\n').map((line) => line.trim()).filter((line) => /^(PASS|FAIL|WARNING)/.test(line));
  const fails = lines.filter((line) => line.startsWith('FAIL'));
  const findings = ran.code === null ? ['check.mjs did not finish in 10 minutes'] : fails.length ? fails.map((line) => `CHECK ${line}`) : ran.code === 0 ? [] : [`check.mjs ended with status ${ran.code}: ${ran.out.trim().split('\n').slice(-3).join(' / ')}`];
  return { ok: !findings.length, lines, warnings: lines.filter((line) => line.startsWith('WARNING')).length, findings, ms: ran.ms };
}

async function tested() {
  const folder = path.join(root, 'world', 'ships', id);
  const files = existsSync(folder) ? readdirSync(folder).filter((file) => file.endsWith('.test.mjs')).map((file) => path.join('world', 'ships', id, file)) : [];
  if (!files.length) return { ok: true, files: [], pass: 0, fail: 0, findings: [], ms: 0, none: true };
  const ran = await run(['--test', '--test-reporter=tap', ...files], TEST_LIMIT);
  const count = (word) => Number(new RegExp(`^# ${word} (\\d+)`, 'm').exec(ran.out)?.[1] ?? 0);
  // The failing tests by name: the outermost "not ok" lines, which are the files' own tests.
  const failed = [...ran.out.matchAll(/^not ok \d+ - (.*)$/gm)].map((match) => match[1]).filter((name) => !name.endsWith('.test.mjs'));
  const findings = ran.code === null ? [`the ship's own tests did not finish in ${TEST_LIMIT / 60000} minutes`] : failed.length ? failed.map((name) => `TEST FAILED: ${name}`) : ran.code === 0 ? [] : [`the ship's own tests ended with status ${ran.code}: ${ran.out.trim().split('\n').slice(-4).join(' / ')}`];
  return { ok: !findings.length, files, pass: count('pass'), fail: count('fail'), skipped: count('skipped'), findings, ms: ran.ms };
}

// What is kept as known for this ship (known.json), set against what was found. A stage that
// fails only by what is kept is `known`: shown, and not a failure.
function settle(stages) {
  const kept = JSON.parse(readFileSync(path.join(root, 'tests', 'proving', 'known.json'), 'utf8')).ships?.[id] ?? {};
  const tighter = [];
  if (stages.hull) {
    const stage = stages.hull;
    stage.findings = [];
    for (const hull of stage.files) {
      const known = kept.hull?.[hull.file] ?? {};
      for (const [what, now, most, unit] of [['triangles', hull.triangles, hull.most, 'triangles'], ['bytes', hull.bytes, stage.limit, 'bytes']]) {
        if (now <= most) {
          if (known[what]) tighter.push(`${hull.file} is within its ${unit} again: known.json still keeps ${known[what]}`);
          continue;
        }
        const words = `HULL OVER BUDGET: ${hull.file} has ${now} ${unit} against ${most}`;
        if (now <= (known[what] ?? 0)) stage.known = [...(stage.known ?? []), `${words} (kept as known at ${known[what]})`];
        else stage.findings.push(known[what] ? `${words}, more than the ${known[what]} kept as known` : words);
      }
    }
    stage.ok = !stage.findings.length;
  }
  if (stages.floor?.areas) {
    const stage = stages.floor;
    const says = { hole: 'with nothing drawn under them', low: 'where the drawn floor is lower than the plan says', high: 'where the drawn floor is higher than the plan says', over: 'with something drawn over the floor' };
    stage.findings = [];
    for (const area of stage.areas) {
      const known = kept.floor?.[area.id] ?? {};
      for (const kind of Object.keys(says)) {
        const [now, was] = [area.kinds[kind] ?? 0, known[kind] ?? 0];
        if (now < was) tighter.push(`floor of ${area.id}: ${now} probes ${says[kind]}, fewer than the ${was} kept as known`);
        if (!now) continue;
        const words = `FLOOR OFF THE PLAN in ${area.id}: ${now} of ${area.probes} probes ${says[kind]}`;
        if (now <= was) stage.known = [...(stage.known ?? []), `${words} (kept as known at ${was})`];
        else stage.findings.push(`${words}${was ? `, more than the ${was} kept as known` : ''}; first at ${area.firstOf[kind] ?? '?'}`);
      }
    }
    stage.ok = !stage.findings.length;
  }
  return tighter;
}

const started = performance.now();
const result = { id, name: id, ok: false, stages: {}, findings: [], known: [], notes: [], tighter: [], ms: 0 };
try {
  const check = flag('no-check') ? null : checked();
  const { survey } = await import('./survey.mjs');
  const { bounds, budget } = await import('./measure.mjs');
  const { probeFloor } = await import('./floor.mjs');
  const { walkShip } = await import('./walk.mjs');
  const { mapOf } = await import('./map.mjs');
  let laid = null;
  try {
    const began = performance.now();
    laid = await survey(id);
    result.name = laid.spec.name;
    result.entry = laid.interior?.entry ?? null;
    result.surveyMs = Math.round(performance.now() - began);
  } catch (error) {
    result.stages.build = { ok: false, findings: [`THE SHIP DID NOT BUILD: ${error.message}`] };
  }
  if (laid) {
    result.stages.bounds = bounds(id, laid.craft);
    result.stages.hull = budget(id);
    result.stages.floor = probeFloor(laid);
    const walks = [];
    for (const rate of frames) walks.push(await walkShip(laid, { dt: 1 / rate }));
    const missed = [...new Set(walks.flatMap((walk) => walk.missed))];
    const findings = walks.flatMap((walk) => [
      ...walk.legs.filter((leg) => !leg.ok).map((leg) => `WALK at ${Math.round(1 / walk.frame)} frames a second: ${leg.name}: ${leg.detail}`),
      ...(walk.missed.length ? [`WALK at ${Math.round(1 / walk.frame)} frames a second: AREAS MISSED: ${walk.missed.join(', ')}`] : []),
    ]);
    result.stages.walk = {
      ok: walks.every((walk) => walk.ok), areas: walks[0]?.areas.length ?? 0, missed, findings,
      runs: walks.map((walk) => ({ rate: Math.round(1 / walk.frame), ok: walk.ok, legs: walk.legs, missed: walk.missed, metres: walk.metres, seconds: walk.seconds, ms: walk.ms })),
      ms: walks.reduce((sum, walk) => sum + walk.ms, 0),
    };
    result.notes.push(...new Set(walks.flatMap((walk) => walk.notes)));
    result.map = mapOf(laid, result.stages.floor.marks ?? [], walks[0]?.track ?? []);
    delete result.stages.floor.marks;
  }
  if (check) result.stages.check = await check;
  if (!flag('no-tests')) result.stages.tests = await tested();
  result.tighter = settle(result.stages);
} catch (error) {
  result.stages.rig = { ok: false, findings: [`THE RIG ITSELF FAILED on ${id}: ${error.stack?.split('\n').slice(0, 4).join(' / ') ?? error}`] };
}
for (const [stage, value] of Object.entries(result.stages)) {
  for (const finding of value.findings ?? []) result.findings.push({ stage, text: finding });
  for (const finding of value.known ?? []) result.known.push({ stage, text: finding });
}
result.ok = Object.values(result.stages).every((stage) => stage.ok);
result.ms = Math.round(performance.now() - started);
process.stdout.write(`\nPROVED ${JSON.stringify(result)}\n`);
process.exit(0);
