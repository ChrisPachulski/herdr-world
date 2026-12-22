// The demo fleet: five made-up machines and twenty made-up sessions that work, ask, finish and
// start again, for anyone to look round the hangar without Herdr.
//
//   node bridge/server.mjs --demo        then open the address it prints
//
// Everything here is invented and says so: every machine is called DEMO, every session's
// status line carries [DEMO], and each conversation opens with a line saying nothing in it is
// real. No model runs. The projects, commands and questions were written by hand to look like
// a working day.
//
// It stands in for Herdr inside the bridge's own process. The bridge asks it in the words it
// asks the terminal Herdr in (`api snapshot`, `agent read`, `agent send-keys`, ...; see
// bridge/herdr.mjs) and gets answers in the shapes Herdr 0.9.5 gives, so everything above
// that one seam is the code that runs against a real fleet: the dialog reader, the checks
// before a key is sent, the page. In demo mode the bridge starts no `herdr`, no `hc`, no `ssh`
// and no `claude`; a key or a reply sent from the page ends here, in `inputs()` and, when a
// file is named, as a line of JSON in that file.
//
// A session's screen is drawn the way Claude Code draws its own, so the bridge's reader
// (world/screen.js, bridge/live.mjs) reads it as it reads a real one, and so does Herdr: the
// permission screen below, printed by a script in a real Herdr 0.9.5 pane, was marked
// `blocked` by Herdr's own detector (bridge/recorded/README.md).
//
// Time moves only when it is asked something: each call first brings every session up to the
// clock, so a test can hand it a clock of its own and step it.
import { appendFileSync } from 'node:fs';

export const DEMO_VERSION = '0.9.5';                // the Herdr whose shapes the stand-in answers in
export const WAITING_AT_MOST = 4;                    // sessions that may wait on the owner at once: a demo left alone must not all stop
const ROWS = 40;                                    // lines of a stand-in's screen
const WIDE = 96;                                    // columns its rules span
const HOME = '/home/demo/made-up';                  // every folder is under here; the bridge shows it as ~/made-up
const SAYS = 'Made-up demo session: the project, the commands and the question are invented, and no model is running.';

const RULE = '─'.repeat(WIDE);

// A Bash permission prompt, as Claude Code draws one.
const shell = (command, what, { remember } = {}) => ({
  kind: 'numbered',
  head: ['Bash command', '', `  ${command}`, `  ${what}`],
  question: 'Do you want to proceed?',
  options: [['Yes'], ...(remember ? [[`Yes, and don't ask again for ${remember}`]] : []), ['No, and tell Claude what to do differently (esc)']],
  foot: 'Esc to cancel · Tab to amend',
  yes: { tool: ['Bash', command] },
});

const QUESTIONS = {
  migrate: shell('npm run migrate -- --env staging', 'Run the made-up invoice migration against staging', { remember: 'npm run commands in ~/made-up/billing-api' }),
  atlas: shell('rm -rf build/shadow-atlas', 'Delete the old made-up shadow atlas files'),
  push: shell('git push origin release/4.2', 'Push the made-up release branch', { remember: 'git push commands in ~/made-up/release' }),
  firmware: shell('make flash PORT=/dev/ttyUSB0', 'Write the made-up firmware to the sensor board', { remember: 'make commands in ~/made-up/sensors' }),
  edit: {
    kind: 'numbered',
    head: ['Edit file', '', '  package.json', '', '  12 -    "vitest": "^2.1.0",', '  12 +    "vitest": "^3.0.0",'],
    question: 'Do you want to make this edit to package.json?',
    options: [['Yes'], ['Yes, allow all edits during this session (shift+tab)'], ['No, and tell Claude what to do differently (esc)']],
    foot: 'Esc to cancel · Tab to amend',
    yes: { tool: ['Update', 'package.json'] },
  },
  cache: {
    kind: 'numbered',
    head: [],
    question: 'Which cache should the made-up search index use?',
    options: [
      ['In-memory LRU (Recommended)', 'Fastest to build. It is lost on restart, so the first query after a deploy is slow.'],
      ['Redis', 'Survives restarts and is shared by every worker. One more service to run.'],
      ['SQLite file', 'Survives restarts with nothing new to run. Slower than either under load.'],
      ['Type something.'],
    ],
    foot: 'Enter to select · ↑/↓ to navigate · Esc to cancel',
    yes: null,
  },
  trust: {
    kind: 'list',
    head: [],
    question: 'Use the made-up staging bucket for this restore test?',
    options: [['Yes, restore into staging'], ['No, restore into a scratch folder'], ['Stop here']],
    foot: 'Enter to confirm · Esc to cancel',
    yes: null,
  },
};

// One made-up piece of work: what the owner asked, what the session does before it asks
// (`pre`), what it asks (`ask`, a key of QUESTIONS, or none), what it does after, and what it
// says at the end. A step is something said, or a tool call with what the tool printed.
const say = (text) => ({ say: text });
const tool = (name, arg, ...out) => ({ tool: [name, arg], out });
const WORK = {
  'Migrate Invoices': { task: 'move the invoices table to the new made-up schema', pre: [say('I will read the current schema first, then write the migration.'), tool('Read', 'db/schema.sql', 'Read 214 lines'), tool('Write', 'db/migrations/0042_invoices.sql', 'Wrote 61 lines'), say('The migration is written. It needs a run against staging before anything else.')], ask: 'migrate', post: [tool('Bash', 'npm test -- invoices', '  18 passed', '  0 failed')], done: 'The made-up invoices table is on the new schema in staging and its 18 tests pass.' },
  'Write Tests': { task: 'cover the made-up refund path with tests', pre: [tool('Grep', 'refund', 'Found 9 files'), tool('Write', 'test/refund.test.ts', 'Wrote 132 lines'), tool('Bash', 'npm test -- refund', '  11 passed', '  1 failed: rounds half cents down'), say('One test fails on rounding. I am reading the rounding helper.')], post: [tool('Update', 'src/money/round.ts', 'Updated 4 lines'), tool('Bash', 'npm test -- refund', '  12 passed', '  0 failed')], done: 'The made-up refund path has 12 tests and all pass; the rounding helper now rounds half cents up.' },
  'Rewrite Quickstart': { task: 'rewrite the made-up quickstart so it fits on one page', pre: [tool('Read', 'docs/quickstart.md', 'Read 388 lines'), say('It repeats the install steps three times. I will keep one and move the rest to the reference.'), tool('Update', 'docs/quickstart.md', 'Updated 240 lines')], post: [tool('Bash', 'npm run docs:check', '  0 broken links')], done: 'The made-up quickstart is 96 lines and its links check out.' },
  'Link Checker': { task: 'check every link in the made-up docs', pre: [tool('Bash', 'npm run docs:links', '  412 links', '  3 broken'), tool('Update', 'docs/reference/cli.md', 'Updated 3 lines')], post: [tool('Bash', 'npm run docs:links', '  412 links', '  0 broken')], done: 'All 412 made-up links resolve.' },
  'Reindex Plan': { task: 'plan how to reindex the made-up search shards without downtime', pre: [tool('Read', 'src/index/shards.ts', 'Read 301 lines'), say('The shards can be rebuilt one at a time behind an alias. The open question is where the query cache lives while they move.')], ask: 'cache', post: [tool('Write', 'docs/plans/reindex.md', 'Wrote 74 lines')], done: 'The made-up reindex plan is written: one shard at a time behind an alias, with the cache you picked.' },
  'Shadow Pass': { task: 'rebuild the made-up shadow atlas at twice the size', pre: [tool('Read', 'render/shadows/atlas.rs', 'Read 188 lines'), tool('Update', 'render/shadows/atlas.rs', 'Updated 22 lines'), say('The new atlas is built beside the old one. The old files are no longer read by anything.')], ask: 'atlas', post: [tool('Bash', 'cargo test -p render shadows', '  test result: ok. 31 passed')], done: 'The made-up shadow atlas is 4096 square and its 31 tests pass.' },
  Profiler: { task: 'find what makes the made-up frame time spike', pre: [tool('Bash', 'cargo run --release -- --profile 1200', '  sampled 1200 frames', '  p99 21.4 ms'), say('The spikes line up with texture uploads. I am sampling again with uploads batched.'), tool('Update', 'render/upload.rs', 'Updated 17 lines')], post: [tool('Bash', 'cargo run --release -- --profile 1200', '  sampled 1200 frames', '  p99 9.8 ms')], done: 'Batching the made-up texture uploads took the p99 frame from 21.4 ms to 9.8 ms.' },
  'Compress Models': { task: 'compress the made-up ship models', pre: [tool('Bash', 'ls assets/models | wc -l', '  56'), tool('Bash', 'node tools/pack.mjs assets/models', '  hull-01.glb 1.9 MB -> 640 kB', '  hull-02.glb 2.1 MB -> 702 kB'), say('Two done and they still look right. Running the rest.')], post: [tool('Bash', 'node tools/pack.mjs assets/models --check', '  56 of 56 within tolerance')], done: 'All 56 made-up models are packed: 86 MB down to 29 MB.' },
  'Texture Bake': { task: 'bake the made-up hull textures again at 2k', pre: [tool('Bash', 'python tools/bake.py --size 2048', '  baked 12 maps')], post: [tool('Bash', 'python tools/bake.py --verify', '  12 of 12 match')], done: 'The 12 made-up maps are baked at 2k and verified.' },
  'Hero Copy': { task: 'write three made-up headlines for the landing page', pre: [tool('Read', 'site/index.html', 'Read 92 lines'), say('Three takes: one about speed, one about calm, one about the fleet.')], post: [tool('Write', 'site/copy/headlines.md', 'Wrote 14 lines')], done: 'Three made-up headlines are in site/copy/headlines.md for you to pick from.' },
  'Push Tokens': { task: 'move the made-up push tokens out of the user table', pre: [tool('Grep', 'pushToken', 'Found 14 files'), tool('Update', 'app/services/NotificationService.kt', 'Updated 48 lines'), say('The service reads the new table now. The test runner is a major version behind what the new mocks need.')], ask: 'edit', post: [tool('Bash', 'npm test -- notifications', '  27 passed')], done: 'The made-up push tokens live in their own table and 27 tests pass.' },
  'Try Idea': { task: 'try the made-up streaming parser on the big fixture', pre: [tool('Write', 'scratch/stream.ts', 'Wrote 88 lines'), tool('Bash', 'npx tsx scratch/stream.ts fixtures/big.json', '  parsed 1,204,118 records in 3.1 s')], post: [tool('Bash', 'npx tsx scratch/bench.ts', '  stream 3.1 s', '  batch 7.9 s')], done: 'The made-up streaming parser is about 2.5 times faster on the big fixture.' },
  'Terraform Plan': { task: 'plan the made-up network change', pre: [tool('Bash', 'terraform plan -out plan.bin', '  Plan: 14 to add, 2 to change, 0 to destroy.'), say('Fourteen new resources and two changed. Nothing is destroyed. I am reading the two changes.')], post: [tool('Bash', 'terraform show -json plan.bin | jq .resource_changes[].address', '  14 addresses')], done: 'The made-up plan adds 14 resources and changes 2 security group rules; nothing was applied.' },
  'Verify Restore': { task: 'check that last night\'s made-up backup restores', pre: [tool('Bash', 'restic snapshots --latest 1', '  2026-12-21 02:00  4f1c9a2e'), say('The snapshot is there. A restore test needs somewhere to restore into.')], ask: 'trust', post: [tool('Bash', 'restic restore 4f1c9a2e --target /srv/restore-test', '  restored 18,402 files'), tool('Bash', 'diff -rq /srv/restore-test /srv/data | wc -l', '  0')], done: 'The made-up backup restored 18,402 files with no differences.' },
  'Tag Library': { task: 'tag the made-up media library by year', pre: [tool('Bash', 'python tag.py --by year --dry-run', '  4,102 files', '  would tag 4,102')], post: [tool('Bash', 'python tag.py --by year', '  tagged 4,102')], done: 'All 4,102 made-up files are tagged by year.' },
  'Flash Firmware': { task: 'build the made-up sensor firmware and put it on the board', pre: [tool('Bash', 'make build', '  firmware.bin 218 kB'), say('The build is ready. Flashing writes to the board on the bench.')], ask: 'firmware', post: [tool('Bash', 'make monitor', '  boot ok', '  sensors: 4 found')], done: 'The made-up board runs the new firmware and reports its 4 sensors.' },
  'Fix Flaky Test': { task: 'find why the made-up checkout test fails one run in ten', pre: [tool('Bash', 'for i in $(seq 30); do npm test -- checkout || echo FAIL; done | grep -c FAIL', '  3'), say('Three failures in thirty. Each one is a timeout waiting for the fake payment server.'), tool('Update', 'test/helpers/payments.ts', 'Updated 9 lines')], post: [tool('Bash', 'for i in $(seq 30); do npm test -- checkout || echo FAIL; done | grep -c FAIL', '  0')], done: 'The made-up checkout test passed 30 runs in a row once the fake payment server was awaited.' },
  'Cache Warm': { task: 'warm the made-up build cache', pre: [tool('Bash', 'bazel build //... --config=ci', '  2,310 actions', '  cache hit 12%')], post: [tool('Bash', 'bazel build //... --config=ci', '  2,310 actions', '  cache hit 97%')], done: 'The made-up build cache is warm: 97% hits on a second build.' },
  Changelog: { task: 'write the made-up 4.2 release notes and push the branch', pre: [tool('Bash', 'git log --oneline v4.1..HEAD | wc -l', '  83'), tool('Write', 'CHANGELOG.md', 'Wrote 46 lines'), say('The notes cover 83 commits in 9 entries. The branch is ready to push.')], ask: 'push', post: [tool('Bash', 'gh run watch', '  release / build  passed')], done: 'The made-up 4.2 notes are written and the release branch is pushed; its build passed.' },
  'Schema Review': { task: 'review the made-up events schema before the freeze', pre: [tool('Read', 'schemas/events.proto', 'Read 420 lines'), say('Two fields are named for what they were, not what they hold. I am listing them with what uses each.')], post: [tool('Write', 'docs/reviews/events-schema.md', 'Wrote 38 lines')], done: 'The made-up schema review lists 2 renames and 1 field to drop, with what reads each.' },
};

// The made-up fleet: machine label -> its spaces, each with a folder and its sessions' names.
// `at` is where each session stands when the demo starts, so the hangar is busy at once:
// w working, q waiting on its question, d finished, i standing by.
const FLEET = [
  ['', 'tower', [['Billing API', 'billing-api', [['Migrate Invoices', 'q'], ['Write Tests', 'w']]], ['Docs Site', 'docs-site', [['Rewrite Quickstart', 'w'], ['Link Checker', 'd']]], ['Search', 'search', [['Reindex Plan', 'w']]]]],
  ['demo-studio', 'studio', [['Renderer', 'renderer', [['Shadow Pass', 'q'], ['Profiler', 'w']]], ['Asset Pipeline', 'assets', [['Compress Models', 'w'], ['Texture Bake', 'i']]], ['Website', 'website', [['Hero Copy', 'i']]], ['Mobile', 'mobile', [['Push Tokens', 'w']]]]],
  ['demo-laptop', 'laptop', [['Scratch', 'scratch', [['Try Idea', 'w']]], ['Infra', 'infra', [['Terraform Plan', 'w'], ['Schema Review', 'i']]]]],
  ['demo-homelab', 'homelab', [['Backups', 'backups', [['Verify Restore', 'w']]], ['Media', 'media', [['Tag Library', 'd']]], ['Sensors', 'sensors', [['Flash Firmware', 'w']]]]],
  ['demo-buildbox', 'buildbox', [['CI', 'ci', [['Fix Flaky Test', 'w'], ['Cache Warm', 'i']]], ['Release', 'release', [['Changelog', 'q']]]]],
];

// The fleet file the bridge runs the demo on: the example fleet's hangar, every machine named
// DEMO, this host standing at the hub and the other four matched to the stand-in's own made-up
// labels. None runs a bridge of its own, so nothing is read over ssh, and naming is off.
export function demoFleet(example, host) {
  return {
    ...example,
    names: false,
    machines: example.machines.map((machine, i) => ({
      id: machine.id, slot: machine.slot, accent: machine.accent, berths: machine.berths,
      name: `DEMO ${machine.name}`, short: `DEMO ${machine.short}`,
      match: [FLEET[i][0] || String(host).toLowerCase()],
    })),
  };
}

// A small seeded generator, so a demo started twice moves the same way.
function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clock = (ms) => {
  const s = Math.max(1, Math.round(ms / 1000));
  return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`;
};

// A step as Claude Code prints it: its own words two spaces in under a dot, a tool call with
// what the tool printed under a corner.
function drawn(step) {
  if (step.say) return [`⏺ ${step.say}`, ''];
  const [name, arg] = step.tool;
  return [`⏺ ${name}(${arg})`, ...(step.out ?? []).map((line, i) => `${i ? '    ' : '  ⎿ '} ${line.trim()}`), ''];
}

// A waiting session's dialog, with the pointer on option `on`.
function dialogLines(question, on) {
  const numbered = question.kind === 'numbered';
  const rows = question.options.flatMap(([label, detail], i) => [
    ` ${i === on ? '❯' : ' '} ${numbered ? `${i + 1}. ` : ''}${label}`,
    ...(detail ? [`      ${detail}`] : []),
  ]);
  return [RULE, ...question.head.map((line) => (line ? ` ${line}` : line)), ...(question.head.length ? [''] : []), ` ${question.question}`, // A list with no numbers stands under a blank line, as Claude Code draws one; the bridge's
    // reader takes it only so (bridge/dialog/screen.mjs).
    ...(!numbered || question.options.some(([, detail]) => detail) ? [''] : []), ...rows, '', ` ${question.foot}`];
}

// Every made-up question as a waiting session's screen shows it, for the test that holds the
// stand-in's screens to the bridge's own reader.
export function demoQuestions() {
  return Object.entries(QUESTIONS).map(([key, question]) => ({
    key, kind: question.kind, question: question.question, labels: question.options.map(([label]) => label), details: question.options.map(([, detail]) => detail ?? ''),
    screen: ['❯ a made-up task', '', '⏺ A made-up remark before the question.', '', ...dialogLines(question, 0)].join('\n'),
  }));
}

// What the environment asks of the demo, for the command that takes the README's pictures
// (docs/media/record.mjs): HERDR_WORLD_DEMO_HOLD=1 stops the made-up fleet's clock where it
// starts, so two pictures taken minutes apart show the same moment, and HERDR_WORLD_DEMO_ASK
// names sessions, comma-separated, that start at their question.
export function demoOptions(env) {
  const began = Date.now();
  return {
    ...(env.HERDR_WORLD_DEMO_HOLD === '1' && { now: () => began }),
    asking: String(env.HERDR_WORLD_DEMO_ASK ?? '').split(',').map((name) => name.trim()).filter(Boolean),
  };
}

export function createDemo({ now = Date.now, log = null, seed = 20261222, asking = [] } = {}) {
  const roll = dice(seed);
  const between = (low, high) => Math.round((low + roll() * (high - low)) * 1000);
  const machines = new Map();                         // label -> { id, seq, spaces: [], made: 0 }
  const inputs = [];
  const started = now();

  const fresh = (machine) => (machine.seq += 1);
  const waiting = () => [...machines.values()].flatMap((machine) => machine.spaces.flatMap((space) => space.sessions)).filter((session) => session.status === 'blocked').length;

  // A session made by the page's New session has nothing to do until it is typed to.
  const blank = { task: null, pre: [], post: [], done: '' };

  function session(machine, space, name, at) {
    const work = WORK[name] ?? blank;
    const made = {
      pane: `${space.id}:p${(space.panes += 1)}`, tab: `${space.id}:t${(space.tabs += 1)}`, name, work, label: name, paneLabel: null,
      title: work.task ? work.task.replace(/^\w/, (c) => c.toUpperCase()) : '', cwd: space.folder, agent: 'claude',
      status: 'idle', seq: 0, began: started, until: 0, stage: 4, pointer: 0, round: 0,
      past: [], answered: null, frozen: null, replying: null, context: 20 + Math.floor(roll() * 50),
    };
    // Where it stands at the start: part-way through its work, at its question, finished, or
    // standing by after a round it finished earlier.
    if (at === 'w') Object.assign(made, { status: 'working', stage: 0, began: started - between(10, 50), until: started + between(15, 60) });
    else if (at === 'q' && work.ask) Object.assign(made, { status: 'blocked', stage: 1 });
    else if (at === 'd') Object.assign(made, { status: 'done', stage: 3, until: started + between(60, 140) });
    else Object.assign(made, { status: 'idle', stage: 4, until: work.task ? started + between(25, 90) : 0 });
    made.seq = fresh(machine);
    space.sessions.push(made);
    return made;
  }

  for (const [label, id, spaces] of FLEET) {
    const machine = { id, label, seq: 0, spaces: [], made: 0 };
    machines.set(label, machine);
    for (const [name, folder, sessions] of spaces) {
      const space = { id: `w${(machine.made += 1)}`, label: name, folder: `${HOME}/${folder}`, sessions: [], shells: [], panes: 0, tabs: 0 };
      machine.spaces.push(space);
      for (const [who, at] of sessions) session(machine, space, who, asking.includes(who) ? 'q' : at);
    }
  }

  // Bring one session up to `at`: each stage that has run out hands over to the next, at the
  // moment it ran out, however long ago nobody asked.
  function advance(machine, item, at) {
    while (item.until && at >= item.until) {
      const then = item.until;
      const work = item.work;
      if (item.stage === 0 && work.ask && waiting() < WAITING_AT_MOST) Object.assign(item, { stage: 1, status: 'blocked', until: 0, pointer: 0, began: then, seq: fresh(machine) });
      else if (item.stage === 0) Object.assign(item, { stage: 2, began: then, until: then + between(15, 45), answered: null });
      else if (item.stage === 2) Object.assign(item, { stage: 3, status: 'done', began: then, until: then + between(45, 110), seq: fresh(machine) });
      else if (item.stage === 3) Object.assign(item, { stage: 4, status: 'idle', began: then, until: work.task ? then + between(20, 70) : 0, seq: fresh(machine) });
      else if (item.stage === 4 && work.task) {
        // The made-up owner asks for the same kind of work again, and the round starts over.
        item.past = [...item.past, ...transcript(item, then)].slice(-160);
        Object.assign(item, { stage: 0, status: 'working', began: then, until: then + between(25, 75), round: item.round + 1, answered: null, frozen: null, replying: null, seq: fresh(machine) });
      } else item.until = 0;
    }
  }

  function tick() {
    const at = now();
    for (const machine of machines.values()) for (const space of machine.spaces) for (const item of space.sessions) advance(machine, item, at);
    return at;
  }

  // What the session has said and done in this round, up to `at`. A reply typed from the
  // page, or a round stopped part-way, is shown as it was left.
  function transcript(item, at) {
    const work = item.work;
    if (item.replying) return item.replying;
    if (item.frozen) return item.frozen;
    if (!work.task) return [];
    const lines = [`❯ ${item.round % 2 ? `${work.task}, once more on today's batch` : work.task}`, ''];
    const shown = (steps, share) => steps.slice(0, Math.max(1, Math.ceil(steps.length * share))).flatMap(drawn);
    const share = item.until > item.began ? Math.min(1, Math.max(0, (at - item.began) / (item.until - item.began))) : 1;
    lines.push(...shown(work.pre, item.stage === 0 ? share : 1));
    if (item.stage <= 1) return lines;
    if (item.answered) lines.push(...item.answered);
    lines.push(...shown(work.post, item.stage === 2 ? share : 1));
    if (item.stage >= 3) lines.push(`⏺ ${work.done}`, '');
    return lines;
  }

  // The whole screen, top to bottom, as its terminal holds it.
  function screen(item, at) {
    const project = item.cwd.split('/').pop();
    const lines = [' ▐▛███▜▌   Stand-in for Claude Code', '▝▜█████▛▘  herdr-world demo', `  ▘▘ ▝▝    ${item.cwd.replace('/home/demo', '~')}`, '', `  ${SAYS}`, '', ...item.past, ...transcript(item, at)];
    if (item.status === 'blocked') return [...lines, ...dialogLines(QUESTIONS[item.work.ask], item.pointer)];
    if (item.status === 'working') {
      // The spinner, as Claude Code draws it: how long it has been at it comes first.
      lines.push(`✶ Pondering… (${clock(at - item.began)} · ↓ ${(1.2 + (at - item.began) / 9000).toFixed(1)}k tokens)`, '');
    }
    return [...lines, RULE, '❯ ', RULE, `  [DEMO] Stand-in (made up) │ ${project} │ ctx ${item.context}% ${'█'.repeat(Math.round(item.context / 10)).padEnd(10, '░')}`, '  ⏵⏵ accept edits on (shift+tab to cycle)'];
  }

  const failure = (id, code, message, exit = 1) => Object.assign(new Error(message), { stderr: `${JSON.stringify({ error: { code, message }, id })}\n`, stdout: '', code: exit });
  const ok = (id, result) => `${JSON.stringify({ id, result })}\n`;

  function find(machine, pane) {
    for (const space of machine.spaces) {
      const item = space.sessions.find((entry) => entry.pane === pane);
      if (item) return { space, item };
      const shell = space.shells.find((entry) => entry.pane === pane);
      if (shell) return { space, shell };
    }
    return {};
  }

  const paneInfo = (space, entry, isAgent) => ({
    ...(isAgent && { agent: entry.agent }), agent_status: isAgent ? entry.status : 'unknown', cwd: entry.cwd ?? space.folder, focused: false, foreground_cwd: entry.cwd ?? space.folder,
    ...(entry.paneLabel && { label: entry.paneLabel }), pane_id: entry.pane, revision: 0, tab_id: entry.tab, terminal_id: `term_demo_${entry.pane.replace(':', '_')}`, workspace_id: space.id,
  });
  const tabInfo = (space, entry, number) => ({ agent_status: entry.status ?? 'unknown', focused: false, label: entry.label ?? String(number), number, pane_count: 1, tab_id: entry.tab, workspace_id: space.id });
  const rank = { blocked: 4, done: 3, working: 2, idle: 1, unknown: 0 };
  const spaceInfo = (space, number) => {
    const all = [...space.sessions, ...space.shells];
    const status = space.sessions.map((item) => item.status).sort((a, b) => rank[b] - rank[a])[0] ?? 'unknown';
    return { active_tab_id: all[0]?.tab ?? '', agent_status: status, focused: false, label: space.label, number, pane_count: all.length, tab_count: all.length, workspace_id: space.id };
  };

  function snapshot(machine) {
    const spaces = machine.spaces;
    return {
      agents: spaces.flatMap((space) => space.sessions.map((item) => ({
        agent: item.agent, agent_status: item.status, cwd: item.cwd, focused: false, foreground_cwd: item.cwd, pane_id: item.pane, revision: 0,
        state_change_seq: item.seq, tab_id: item.tab, terminal_id: `term_demo_${item.pane.replace(':', '_')}`, terminal_title_stripped: item.title, workspace_id: space.id,
      }))),
      layouts: [],
      panes: spaces.flatMap((space) => [...space.sessions.map((item) => paneInfo(space, item, true)), ...space.shells.map((shell) => paneInfo(space, shell, false))]),
      protocol: 22,
      // Not a field of Herdr's: it marks this picture as the stand-in's, for anyone reading it.
      stand_in: 'herdr-world demo: a made-up fleet',
      tabs: spaces.flatMap((space) => [...space.sessions, ...space.shells].map((entry, i) => tabInfo(space, entry, i + 1))),
      version: DEMO_VERSION,
      workspaces: spaces.map((space, i) => spaceInfo(space, i + 1)),
    };
  }

  function note(machine, cmd, pane, args) {
    const entry = { at: new Date(now()).toISOString(), machine: machine.id, cmd, pane, args };
    inputs.push(entry);
    // What a person typed at the demo is theirs: the log is made for this account alone.
    if (log) appendFileSync(log, `${JSON.stringify(entry)}\n`, { mode: 0o600 });
  }

  // A key at a waiting session's dialog, as Claude Code takes it: a number picks that answer,
  // the arrows move the pointer, Enter takes the answer pointed at, Esc backs out.
  function press(machine, item, key, at) {
    const question = QUESTIONS[item.work.ask];
    const count = question.options.length;
    if (key === 'up' || key === 'down') {
      item.pointer = Math.min(count - 1, Math.max(0, item.pointer + (key === 'down' ? 1 : -1)));
      return;
    }
    const picked = key === 'enter' ? item.pointer : question.kind === 'numbered' && /^[1-9]$/.test(key) && Number(key) <= count ? Number(key) - 1 : key === 'esc' ? -1 : null;
    if (picked === null) return;
    const label = picked < 0 ? '' : question.options[picked][0];
    const refused = picked < 0 || /^(No\b|Stop here)/.test(label);
    if (refused) {
      // Told no, it stops and waits to be told what to do instead.
      item.frozen = [...transcript(item, at), '  ⎿  Interrupted · What should Claude do instead?', ''];
      Object.assign(item, { stage: 4, status: 'idle', began: at, until: at + between(60, 120), seq: fresh(machine) });
      return;
    }
    item.answered = question.yes ? drawn({ tool: question.yes.tool, out: ['Done'] }) : [`⏺ Going with: ${label.replace(/\s*\(Recommended\)$/, '')}.`, ''];
    Object.assign(item, { stage: 2, status: 'working', began: at, until: at + between(15, 40), seq: fresh(machine) });
  }

  // The stand-in's answer to one Herdr command line, as Herdr 0.9.5 prints it.
  function answer(argv) {
    let args = [...argv];
    let label = '';
    if (args[0] === '--machine') {
      label = args[1];
      args = args.slice(2);
    }
    const machine = machines.get(label);
    if (!machine) throw Object.assign(new Error(`error: unknown machine '${label}'; use \`herdr machine list\``), { stderr: `error: unknown machine '${label}'; use \`herdr machine list\`\n`, stdout: '', code: 2 });
    const [group, cmd, target, ...rest] = args;
    const id = `cli:${group}:${cmd}`;
    const at = tick();
    const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
    if (group === '--version') return `herdr ${DEMO_VERSION}\n`;
    if (group === 'machine' && cmd === 'list') return `${JSON.stringify([...machines.keys()].filter(Boolean).map((name) => ({ id: `made-up-${name}`, label: name, target: '', enabled: true })))}\n`;
    if (group === 'api' && cmd === 'snapshot') return ok(id, { snapshot: snapshot(machine), type: 'session_snapshot' });
    if (group === 'workspace' && cmd === 'create') {
      const name = flag('--label') ?? 'made-up';
      const space = { id: `w${(machine.made += 1)}`, label: name, folder: HOME, sessions: [], shells: [], panes: 0, tabs: 0 };
      machine.spaces.push(space);
      const shell = { pane: `${space.id}:p${(space.panes += 1)}`, tab: `${space.id}:t${(space.tabs += 1)}`, said: [] };
      space.shells.push(shell);
      return ok(id, { root_pane: paneInfo(space, shell, false), tab: tabInfo(space, shell, 1), type: 'workspace_created', workspace: spaceInfo(space, machine.spaces.length) });
    }
    if (group === 'tab' && cmd === 'create') {
      const space = machine.spaces.find((entry) => entry.id === flag('--workspace'));
      if (!space) throw failure(id, 'workspace_not_found', `workspace ${flag('--workspace')} not found`);
      const shell = { pane: `${space.id}:p${(space.panes += 1)}`, tab: `${space.id}:t${(space.tabs += 1)}`, cwd: flag('--cwd') ?? space.folder, said: [] };
      space.shells.push(shell);
      return ok(id, { root_pane: paneInfo(space, shell, false), tab: tabInfo(space, shell, space.sessions.length + space.shells.length), type: 'tab_created' });
    }
    if (group === 'workspace') {
      const space = machine.spaces.find((entry) => entry.id === target);
      if (!space) throw failure(id, 'workspace_not_found', `workspace ${target} not found`);
      if (cmd === 'close') machine.spaces = machine.spaces.filter((entry) => entry !== space);
      else if (cmd === 'rename') space.label = rest[0] ?? space.label;
      else throw failure(id, 'unsupported', `the demo stand-in does not do workspace ${cmd}`, 2);
      return cmd === 'close' ? ok(id, { type: 'ok' }) : ok(id, { type: 'workspace_info', workspace: spaceInfo(space, machine.spaces.indexOf(space) + 1) });
    }
    if (group === 'tab') {
      const space = machine.spaces.find((entry) => [...entry.sessions, ...entry.shells].some((item) => item.tab === target));
      if (!space) throw failure(id, 'tab_not_found', `tab ${target} not found`);
      const entry = [...space.sessions, ...space.shells].find((item) => item.tab === target);
      if (cmd === 'rename') {
        entry.label = rest[0] ?? entry.label;
        return ok(id, { tab: tabInfo(space, entry, 1), type: 'tab_info' });
      }
      if (cmd !== 'close') throw failure(id, 'unsupported', `the demo stand-in does not do tab ${cmd}`, 2);
      space.sessions = space.sessions.filter((item) => item !== entry);
      space.shells = space.shells.filter((item) => item !== entry);
      // As in Herdr, a workspace goes with its last tab.
      if (!space.sessions.length && !space.shells.length) machine.spaces = machine.spaces.filter((item) => item !== space);
      return ok(id, { type: 'ok' });
    }
    const { space, item, shell } = find(machine, target);
    if (group === 'agent') {
      if (!item) throw failure(id, 'agent_not_found', `agent target ${target} not found`);
      if (cmd === 'read') {
        const lines = screen(item, at);
        const want = Number(flag('--lines')) || 80;
        // The screen is what is on it now; the recent sources reach back into what scrolled off.
        return `${lines.slice(-(flag('--source') === 'visible' ? Math.min(ROWS, want) : want)).join('\n')}\n`;
      }
      if (cmd === 'send-keys') {
        note(machine, 'send-keys', target, rest);
        for (const key of rest) {
          if (item.status === 'blocked') press(machine, item, key, at);
          else if (item.status === 'working' && key === 'esc') {
            // Esc stops a working session where it is.
            item.frozen = [...transcript(item, at), '  ⎿  Interrupted · What should Claude do instead?', ''];
            Object.assign(item, { stage: 4, status: 'idle', began: at, until: item.work.task ? at + between(60, 120) : 0, replying: null, seq: fresh(machine) });
          }
        }
        return ok(id, { type: 'ok' });
      }
      if (cmd === 'prompt') {
        if (item.status === 'blocked') throw failure(id, 'agent_blocked', `agent ${target} is blocked and requires interactive input`);
        const text = rest[0] ?? '';
        note(machine, 'prompt', target, [text]);
        // No model reads it: the stand-in keeps what was on its screen, notes the words, works
        // for a few seconds and says where they went. Its own round starts again after a rest.
        item.past = [...item.past, ...transcript(item, at)].slice(-160);
        const said = text.trim().split('\n');
        item.replying = [`❯ ${said[0]}`, ...said.slice(1).map((line) => `  ${line}`), '', "⏺ Noted. This is the demo's stand-in, so no model read that: your words went to the stand-in's input log and nowhere else.", ''];
        Object.assign(item, { stage: 2, status: 'working', began: at, until: at + between(8, 16), frozen: null, seq: fresh(machine) });
        return ok(id, { type: 'ok' });
      }
      throw failure(id, 'unsupported', `the demo stand-in does not do agent ${cmd}`, 2);
    }
    if (group === 'pane') {
      if (!item && !shell) throw failure(id, 'pane_not_found', `pane ${target} not found`);
      if (cmd === 'get') return ok(id, { pane: paneInfo(space, item ?? shell, Boolean(item)), type: 'pane_info' });
      if (cmd === 'read') return `${(item ? screen(item, at) : ['$ ', ...shell.said]).slice(-(Number(flag('--lines')) || ROWS)).join('\n')}\n`;
      if (cmd === 'rename') {
        (item ?? shell).paneLabel = rest[0] === '--clear' ? null : rest[0] ?? null;
        return ok(id, { pane: paneInfo(space, item ?? shell, Boolean(item)), type: 'pane_info' });
      }
      if (cmd === 'close') {
        space.sessions = space.sessions.filter((entry) => entry !== item);
        space.shells = space.shells.filter((entry) => entry !== shell);
        if (!space.sessions.length && !space.shells.length) machine.spaces = machine.spaces.filter((entry) => entry !== space);
        return ok(id, { type: 'ok' });
      }
      if (cmd === 'run') {
        // A launcher typed into a new tab's shell: the last word of the line starts a made-up
        // session there, whatever the word. Nothing is run.
        const line = rest[0] ?? '';
        note(machine, 'run', target, [line]);
        if (!shell) return '';
        const cd = line.match(/^cd (?:~\/)?'?([^'&]+)'? && /);
        const word = line.split(/\s+/).pop();
        space.shells = space.shells.filter((entry) => entry !== shell);
        if (cd) space.folder = `${HOME}/${cd[1].replace(/^~\/?/, '').split('/').filter(Boolean).pop() ?? ''}`.replace(/\/$/, '');
        const made = { ...shell, name: word, work: blank, label: null, paneLabel: null, title: '', cwd: shell.cwd ?? space.folder, agent: /^codex/i.test(word) ? 'codex' : /^gemini/i.test(word) ? 'gemini' : 'claude', status: 'idle', seq: fresh(machine), began: at, until: 0, stage: 4, pointer: 0, round: 0, past: [`  Started by the demo's stand-in with the launcher "${word}". Nothing was run on this machine.`, ''], answered: null, frozen: null, replying: null, context: 3 };
        space.sessions.push(made);
        return '';
      }
      throw failure(id, 'unsupported', `the demo stand-in does not do pane ${cmd}`, 2);
    }
    throw Object.assign(new Error(`unknown command: ${group}`), { stderr: `unknown command: ${group}\nrun 'herdr --help' for usage\n`, stdout: '', code: 2 });
  }

  return {
    version: DEMO_VERSION,
    // As the adapter's `exec` would: a promise of what the command printed, or its failure.
    handle: (argv) => new Promise((resolve, reject) => {
      try {
        resolve(answer(argv));
      } catch (error) {
        reject(error);
      }
    }),
    // Everything typed or pressed from the page, oldest first: where the demo's answers end.
    inputs: () => inputs.map((entry) => ({ ...entry })),
    // Counts for a test or a start-up line.
    summary() {
      tick();
      const all = [...machines.values()].flatMap((machine) => machine.spaces.flatMap((space) => space.sessions));
      return { machines: machines.size, spaces: [...machines.values()].reduce((sum, machine) => sum + machine.spaces.length, 0), sessions: all.length, waiting: all.filter((item) => item.status === 'blocked').length };
    },
  };
}
