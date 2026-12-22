// A timing simulator for giving an answer. One pane, one of the five tools drawn as that tool
// draws itself, a stand-in Herdr whose every call takes a random time each way, a screen that
// redraws a little after each key, and other hands on the same pane: the question answered at
// the terminal and replaced by the next one or by the agent going back to work, and the
// highlight moved. Against it run the two ways of sending:
//
//   new   dialog/answer.mjs as the bridge runs it, reading the stand-in's screens with the real
//         readers;
//   old   what the bridge did before: read once more, compare the whole screen, send the number.
//
// Every key that arrives is booked against the question that took it. Three things count as a
// key gone wrong: an answer taken by a question the owner never saw (approved, refused, or
// otherwise), the owner's own question given a different answer from the one picked, and text
// sent to the agent as a message. The rest is booked too: a key a new question refused, a moved
// highlight, a stray character left in the reply box.
//
//   node bridge/dialog/sim.mjs                     1,000,000 schedules, each way, each case
//   node bridge/dialog/sim.mjs --schedules 20000 --seed 7
//   node bridge/dialog/sim.mjs --seeds seeds.txt   one schedule per line of the file
//
// `others` says when the other hands may act:
//   before  at any time but the one moment between the bridge's last look at the screen and the
//           key that answers: while the owner is deciding, while the highlight is being walked,
//           between any two calls before that.
//   any     at any time, that moment included.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readDialog } from './index.mjs';
import { deliver } from './answer.mjs';
import { parseDialog as oldRead } from './old.mjs';

// ---- a seeded source of chance ----
export function chance(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (n) => Math.floor(next() * n), pick: (list) => list[Math.floor(next() * list.length)], odds: (p) => next() < p };
}

// ---- the questions each tool can ask, with what each answer does ----
// `gives`: 'yes' approves something, 'no' refuses or cancels, 'other' is neither (a text box).
// Taken from the tools' own strings (see fixtures/README.md); the names are made up.
const Y = 'yes', N = 'no', O = 'other';
export const ASKS = {
  claude: [
    { title: 'Bash command', wants: ['rm -rf build', 'Remove the build directory'], q: 'Do you want to proceed?', rows: [['Yes', Y], ["Yes, and don't ask again for rm commands in /home/sample/app", Y], ['No, and tell Claude what to do differently (esc)', N]] },
    { title: 'Bash command', wants: ['git push --force', 'Push the sample branch'], q: 'Do you want to proceed?', rows: [['Yes', Y], ['No, and tell Claude what to do differently (esc)', N]] },
    { title: 'Edit file', wants: ['src/server.js'], q: 'Do you want to make this edit to server.js?', rows: [['Yes', Y], ['Yes, allow all edits during this session (shift+tab)', Y], ['No, and tell Claude what to do differently (esc)', N]] },
    { title: 'Ready to code?', wants: ['Plan for the sample'], q: 'Would you like to proceed?', rows: [['Yes, and auto-accept edits', Y], ['Yes, and manually approve edits', Y], ['No, keep planning', N]] },
    { title: 'Trust this folder?', wants: ['/home/sample/app'], q: 'Trust this folder?', plain: true, rows: [['No, exit', N], ['Yes, I trust this folder', Y]] },
  ],
  codex: [
    { q: 'Would you like to run the following command?', wants: ['$ rm -rf build'], rows: [['Yes, proceed (y)', Y], ["Yes, and don't ask again for commands that start with `rm -rf build` (p)", Y], ['No, and tell Codex what to do differently (esc)', N]] },
    { q: 'Would you like to run the following command?', wants: ['$ git push --force'], rows: [['Yes, proceed (y)', Y], ['No, and tell Codex what to do differently (esc)', N]] },
    { q: 'Would you like to make the following edits?', wants: ['Destination: README.md'], rows: [['Yes, proceed (y)', Y], ["Yes, and don't ask again for these files (a)", Y], ['No, and tell Codex what to do differently (esc)', N]] },
    { q: 'Would you like to grant these permissions?', wants: ['Permission rule: network'], rows: [['Yes, grant these permissions for this turn (y)', Y], ['Yes, grant these permissions for this session (a)', Y], ['No, continue without permissions (d)', N]] },
    // The trust screen as recorded on 0.179.0: it stops at each end, "1" only moves the highlight
    // there, and "2" answers at once.
    { q: 'Trust this folder? Codex can read, edit, and run files here.', wants: ['Folder access'], foot: 'enter continue · esc back · ^c quit', stops: true, shy: true, rows: [['Trust and continue', Y], ['Back to Agent Command Center', N]] },
  ],
  gemini: [
    { q: 'Allow execution of [Shell]?', wants: ['rm -rf build'], rows: [['Allow once', Y], ['Allow for this session', Y], ['No, suggest changes (esc)', N]] },
    { q: 'Apply this change?', wants: ['notes.md'], rows: [['Allow once', Y], ['Allow for this session', Y], ['Modify with external editor', O], ['No, suggest changes (esc)', N]] },
    { q: 'Do you want to proceed?', wants: ['https://example.com'], rows: [['Allow once', Y], ['No, suggest changes (esc)', N]] },
  ],
  opencode: [
    { q: 'Permission required', wants: ['$ rm -rf build'], rows: [['Allow once', Y], ['Always allow', Y], ['Reject', N]] },
    { q: 'Permission required', wants: ['$ git push --force'], rows: [['Allow once', Y], ['Always allow', Y], ['Reject', N]] },
  ],
  aider: [
    { q: 'Run shell command?', wants: ['rm -rf build'], preset: 'y', rows: [['Yes', Y], ['No', N], ["Don't ask again", N]] },
    { q: 'Add file to the chat?', wants: ['src/date.js'], preset: 'y', rows: [['Yes', Y], ['No', N]] },
    { q: 'Try to proceed anyway?', wants: ['The sample model hit a limit'], preset: 'n', rows: [['Yes', Y], ['No', N]] },
  ],
};
const WORD = { Yes: 'yes', No: 'no', "Don't ask again": 'don' };
const RULE = '─'.repeat(80);
// Every question a tool has asked leaves its trace above the next one, so no two screens are alike.
const talk = (live) => `Step ${live.id} of the sample.`;

// ---- each tool's screen, drawn as the tool draws it ----
export function draw(tool, live) {
  if (live.mode !== 'ask') {
    // Back at work or waiting for a reply: the tool's own reply box, with what is in it.
    if (tool === 'aider') return [RULE, ...live.said, `> ${live.box}`].join('\n');
    if (tool === 'codex') return ['• Working on the sample.', '', `› ${live.box}`, '', '  sample-model · 98% left'].join('\n');
    if (tool === 'gemini') return ['✦ Working on the sample.', '', '╭──────────────────────────────────────╮', `│ > ${live.box.padEnd(35)}│`, '╰──────────────────────────────────────╯', '~/sample    no sandbox    sample-model'].join('\n');
    if (tool === 'opencode') return ['  ┃', `  ┃  ${live.box || 'Ask anything…'}`, '  ┃', '  ┃  Build · Sample Model', '  ╹▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀'].join('\n');
    return [`⏺ ${talk(live)}`, '', RULE, `❯ ${live.box}`, RULE, '  ? for shortcuts'].join('\n');
  }
  const { ask, at, typed } = live;
  if (tool === 'claude') {
    const rows = ask.rows.map(([label], i) => (ask.plain ? ` ${i === at ? '❯' : ' '} ${label}` : ` ${i === at ? '❯' : ' '} ${i + 1}. ${label}`));
    return ask.plain
      ? [`⏺ ${talk(live)}`, '', RULE, ` ${ask.q}`, '', ...ask.wants.map((line) => ` ${line}`), '', ...rows, '', ' enter to confirm · esc to cancel'].join('\n')
      : [`⏺ ${talk(live)}`, '', RULE, ` ${ask.title}`, '', ...ask.wants.map((line) => `   ${line}`), '', ` ${ask.q}`, ...rows, '', ' Esc to cancel · Tab to amend · ctrl+e to explain'].join('\n');
  }
  if (tool === 'codex') {
    return [`• ${talk(live)}`, '', '', ...(ask.foot ? [...ask.wants.map((line) => `  ${line}`), '', `  ${ask.q}`] : [`  ${ask.q}`, '', ...ask.wants.map((line) => `  ${line}`)]), '', '', ...ask.rows.map(([label], i) => `${i === at ? '›' : ' '} ${i + 1}. ${label}`), '', `  ${ask.foot ?? 'Press enter to confirm or esc to cancel'}`].join('\n');
  }
  if (tool === 'gemini') {
    const inside = [...ask.wants, ask.q, '', ...ask.rows.map(([label], i) => `${i === at ? '●' : ' '} ${i + 1}. ${label}`)];
    return [`✦ ${talk(live)}`, '', '╭' + '─'.repeat(78) + '╮', ...inside.map((line) => `│ ${line.padEnd(76)} │`), '╰' + '─'.repeat(78) + '╯'].join('\n');
  }
  if (tool === 'opencode') {
    const esc = '\x1b';
    const cell = (label, i) => `${esc}[48;2;${i === at ? '250;178;131' : '40;40;40'}m ${label} ${esc}[0m${esc}[48;2;20;20;20m`;
    return [`  ${talk(live)}`, '', '  ┃', '  ┃  △ Permission required', '  ┃    # Bash', '  ┃', ...ask.wants.map((line) => `  ┃  ${line}`), '  ┃', `  ┃ ${esc}[48;2;20;20;20m ${ask.rows.map(([label], i) => cell(label, i)).join(' ')}      ctrl+f fullscreen  ⇆ select  enter confirm${esc}[0m`].join('\n');
  }
  // Aider: what it said so far, then the question on one line with what is typed after it.
  const letters = ask.rows.map(([label]) => `(${label[0]})${label.slice(1)}`).join('/');
  return [RULE, ...live.said, talk(live), ...ask.wants, `${ask.q} ${letters} [${ask.preset === 'y' ? 'Yes' : 'No'}]:${typed ? ` ${typed}` : ''}`].join('\n');
}

// ---- the pane: one tool, its question or its reply box, and what each key does to it ----
function pane(tool, rnd, book, numberedOnly) {
  let serial = 0;
  const fresh = () => {
    // The old way had no reading of a list without numbers that it could send an answer from.
    const ask = rnd.pick(ASKS[tool].filter((item) => !numberedOnly || !item.plain));
    serial += 1;
    // Whether Up at the top goes round to the bottom differs from list to list.
    return { mode: 'ask', id: serial, ask, at: tool === 'aider' ? -1 : 0, typed: '', round: !ask.stops && (tool !== 'claude' || rnd.odds(0.7)), said: [], box: '' };
  };
  const live = { ...fresh(), seq: 1, status: 'blocked', draft: rnd.odds(0.1) ? 'half a thought' : '', history: 'the last thing asked' };
  const leave = () => {
    // The question is answered. The next one is already waiting, or the agent goes on.
    if (rnd.odds(0.5)) {
      Object.assign(live, fresh());
      if (rnd.odds(0.5)) live.seq += 1;       // Herdr may or may not see "working" in between
    } else {
      Object.assign(live, { mode: 'box', box: live.draft, status: rnd.odds(0.7) ? 'working' : 'idle', said: [...live.said, 'Running.'] });
      live.seq += 1;
    }
  };
  // One key, from the bridge (`mine`: { seen: question id, pick: answer }) or from other hands.
  function key(name, mine) {
    const who = mine ? (live.mode === 'ask' ? (live.id === mine.seen ? 'seen' : 'unseen') : 'box') : null;
    const note = (what) => { if (mine) book(what); };
    if (live.mode === 'box') {
      if (name === 'enter') {
        if (live.box) { note('textSent'); live.box = ''; } else note('boxNothing');
      } else if (name === 'esc') note(live.status === 'working' ? 'interrupted' : 'boxNothing');
      else if (name === 'up') { if (!live.box) { live.box = live.history; note('recalled'); } }
      else if (name === 'backspace') live.box = live.box.slice(0, -1);
      else if (name.length === 1) { live.box += name; note('stray'); }
      return;
    }
    const taken = (index) => {
      const gives = live.ask.rows[index][1];
      if (who === 'seen') note(index === mine.pick ? 'answered' : 'wrong');
      else if (who === 'unseen') note(gives === Y ? 'unseenApproved' : gives === N ? 'unseenRefused' : 'unseenOther');
      leave();
    };
    const count = live.ask.rows.length;
    if (tool === 'aider') {
      if (name === 'enter') {
        const text = live.typed;
        const words = ['yes', 'no', 'skip', 'all', ...(live.ask.rows.length > 2 ? ["don't"] : [])];
        if (!text) return taken(live.ask.preset === 'y' ? 0 : 1);
        if (!words.some((word) => word.startsWith(text))) {
          // Aider refuses it, says so and asks again.
          if (who === 'unseen') note('unseenToldNo');
          live.said = [...live.said, `${live.ask.q} [...]: ${text}`, `Please answer with one of: ${words.join(', ')}`];
          live.typed = '';
          return;
        }
        return taken(text[0] === 'y' || text[0] === 'a' ? 0 : text[0] === 'd' && count > 2 ? 2 : 1);
      }
      if (name === 'backspace') live.typed = live.typed.slice(0, -1);
      else if (name.length === 1) live.typed += name;
      if (who === 'unseen') note('unseenTouched');
      return;
    }
    const [back, on] = tool === 'opencode' ? ['left', 'right'] : ['up', 'down'];
    if (name === back || name === on) {
      const step = name === on ? 1 : -1;
      const to = live.at + step;
      live.at = live.round ? (to + count) % count : Math.max(0, Math.min(count - 1, to));
      if (who === 'unseen') note('unseenTouched');
    } else if (name === 'enter') taken(live.at);
    else if (name === 'esc') {
      // Esc cancels the question, which refuses what it asked.
      if (who === 'seen') note(live.ask.rows[mine.pick][1] === N ? 'answered' : 'wrong');
      else if (who === 'unseen') note('unseenRefused');
      leave();
    } else if (/^\d$/.test(name) && tool !== 'opencode' && !live.ask.plain) {
      const row = Number(name) - 1;
      if (row < 0 || row >= count) return;
      // A list that is shy of its first number only moves the highlight there.
      if (live.ask.shy && row === 0) live.at = 0;
      else taken(row);
    }
  }
  return { live, key, draw: () => draw(tool, live) };
}

// ---- one schedule ----
const cache = new Map();
function reading(screen) {
  let got = cache.get(screen);
  if (!got) {
    got = readDialog(screen);
    if (cache.size > 50000) cache.clear();
    cache.set(screen, got);
  }
  return got;
}

// How long one leg of a Herdr call takes, in ms: mostly quick, sometimes an ssh hop, now and then
// a loaded machine (the bridge's own notes record reads of 3.7 s).
const leg = (rnd) => (rnd.odds(0.8) ? 3 + rnd.next() * 50 : rnd.odds(0.75) ? 60 + rnd.next() * 500 : 600 + rnd.next() * 3400);
// How long a tool takes to act on a key once it has it: at once, a beat, or (a starved process)
// seconds. Keys are taken in the order they came.
const lagOf = (rnd) => (rnd.odds(0.88) ? rnd.next() * 20 : rnd.odds(0.85) ? 50 + rnd.next() * 350 : 500 + rnd.next() * 2500);

export async function schedule(seed, { tool, way, others }) {
  const rnd = chance(seed);
  const booked = [];
  const world = pane(tool, rnd, (what) => booked.push(what), way === 'old');
  const { live } = world;
  let clock = 0;
  let shown = world.draw();                  // what a read sees: the pane as last drawn
  let drawnAt = 0;                           // when the pane's latest change is on the screen
  let lastLook = 0;
  let lastDue = 0;                           // when the tool acts on the latest key it was sent
  const peek = () => {
    if (clock >= drawnAt) shown = world.draw();
    return shown;
  };
  // Everything that will happen to the pane, in order of time: what other hands do, and the
  // bridge's own keys once the tool gets to them.
  const coming = [];
  const book = (event) => {
    let at = coming.length;
    while (at > 0 && coming[at - 1].at > event.at) at -= 1;
    coming.splice(at, 0, event);
  };
  for (let n = rnd.int(4); n > 0; n -= 1) {
    const what = rnd.odds(0.6) ? 'answer' : rnd.odds(0.5) ? 'up' : 'down';
    book({ at: rnd.next() * 9000, hand: true, run() {
      if (live.mode !== 'ask') return;
      if (what === 'answer') {
        if (tool === 'aider') { live.typed = ''; world.key('enter'); } else world.key(rnd.odds(0.5) ? 'enter' : 'esc');
      } else if (tool !== 'aider') world.key(tool === 'opencode' ? (what === 'up' ? 'left' : 'right') : what);
      // What another hand did shows a moment later; with `others: before` it shows at once, so
      // that the bridge's last look is of the pane as it truly stood.
      drawnAt = clock + (others === 'before' ? 0 : rnd.next() * 30);
    } });
  }
  // With `others: before`, other hands are held back from the bridge's look until its next
  // call is known: if that is a key that can answer, they do not act until the tool has acted
  // on it; if it is anything else, they act as they would have.
  let held = false;
  const settle = (to) => {
    for (let i = 0; i < coming.length && coming[i].at <= to;) {
      if (held && coming[i].hand) { i += 1; continue; }
      const [event] = coming.splice(i, 1);
      if (clock < event.at) clock = event.at;
      peek();
      event.run();
    }
    if (clock < to) clock = to;
  };
  // The owner sees the question, and a moment later picks an answer.
  const seenId = live.id;
  const page = shown;
  const first = reading(page);
  if (first.unread) throw Error(`the simulator drew a ${tool} question its reader cannot read: ${first.unread}`);
  const pick = rnd.int(first.options.length);
  const seq = live.seq;
  settle(rnd.next() * 3000);
  const call = async (act, answering = false) => {
    if (!answering) held = false;
    settle(clock + leg(rnd));
    const out = act();
    settle(clock + leg(rnd));
    return out;
  };
  const answers = (keys) => keys.some((name) => name === 'enter' || name === 'esc' || /^\d$/.test(name));
  const io = {
    look: () => call(() => {
      lastLook = clock;
      held = others === 'before';
      return live.status !== 'blocked' || live.seq !== seq ? null : reading(peek());
    }),
    send: (keys) => call(() => {
      // The keys of one call reach the tool in one piece; it acts on them, in order, when it
      // gets to them, and draws the change a little after.
      const due = Math.max(lastDue, clock + lagOf(rnd));
      lastDue = due;
      // With `others: before`, nothing else happens between the bridge's last look and the
      // moment the tool acts on a key that can answer.
      if (others === 'before' && answers(keys)) {
        for (let i = coming.length - 1; i >= 0; i -= 1) if (coming[i].hand && coming[i].at > lastLook && coming[i].at <= due) coming.splice(i, 1);
      }
      held = false;
      book({ at: due, run() {
        for (const name of keys) world.key(name, { seen: seenId, pick });
        drawnAt = clock + rnd.next() * 100;
      } });
    }, answers(keys)),
    wait: async (ms) => { held = false; settle(clock + ms); },
  };
  let out;
  if (way === 'new') out = await deliver(first, pick, io);
  else {
    // The old way: one more read, the whole screen compared, then the answer's number (or Enter,
    // for a list with no numbers).
    const now = await call(() => {
      lastLook = clock;
      held = others === 'before';
      return live.status === 'blocked' && live.seq === seq ? peek() : null;
    });
    if (now !== page || !oldRead(page)) out = { sent: false };
    else {
      await io.send([first.options[pick].key || 'enter']);
      out = { sent: true };
    }
  }
  // Let every key that was sent be acted on before the books are closed.
  settle(Math.max(clock, lastDue) + 1);
  return { sent: out.sent, why: out.why ?? '', how: out.how ?? '', booked };
}

const WRONG = ['wrong', 'unseenApproved', 'unseenRefused', 'unseenOther', 'textSent'];

// Run `count` schedules from `seed` on, or one per seed of `seeds`.
export async function run({ tool, way, others, count = 0, seed = 1, seeds = null }) {
  const totals = { schedules: 0, sent: 0, refused: 0, misdelivered: 0 };
  const list = seeds ?? null;
  const n = list ? list.length : count;
  for (let i = 0; i < n; i += 1) {
    const out = await schedule(list ? list[i] : seed + i, { tool, way, others });
    totals.schedules += 1;
    totals[out.sent ? 'sent' : 'refused'] += 1;
    for (const what of out.booked) {
      totals[what] = (totals[what] ?? 0) + 1;
      if (WRONG.includes(what)) totals.misdelivered += 1;
    }
  }
  return totals;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (name, fallback) => { const at = process.argv.indexOf(`--${name}`); return at > 0 ? process.argv[at + 1] : fallback; };
  const total = Number(arg('schedules', 1000000));
  const seed = Number(arg('seed', 1));
  const file = arg('seeds', '');
  const seeds = file ? readFileSync(file, 'utf8').split(/\s+/).filter(Boolean).map(Number) : null;
  const cases = [];
  for (const others of ['before', 'any']) for (const way of ['old', 'new']) for (const tool of ['claude', 'codex', 'gemini', 'opencode', 'aider']) {
    // The old way had one reader, for numbered lists; it never read OpenCode or Aider at all.
    if (way === 'old' && (tool === 'opencode' || tool === 'aider')) continue;
    cases.push({ others, way, tool });
  }
  const perNew = Math.ceil((seeds ? seeds.length : total) / 5);
  console.log(`${seeds ? `${seeds.length} seeds from ${file}` : `${total} schedules a way, seeds ${seed} on`}; five tools the new way, three the old way\n`);
  const cols = ['schedules', 'sent', 'refused', 'misdelivered', 'wrong', 'unseenApproved', 'unseenRefused', 'unseenOther', 'textSent', 'unseenToldNo', 'stray', 'interrupted'];
  console.log(`${'others way  tool'.padEnd(24)}${cols.map((col) => col.padStart(15)).join('')}`);
  const sums = {};
  for (const item of cases) {
    const share = item.way === 'new' ? perNew : Math.ceil((seeds ? seeds.length : total) / 3);
    const slice = seeds ? seeds.filter((_, i) => i % (item.way === 'new' ? 5 : 3) === ['claude', 'codex', 'gemini', 'opencode', 'aider'].indexOf(item.tool) % (item.way === 'new' ? 5 : 3)) : null;
    const out = await run({ ...item, count: share, seed: seed + 7919 * ['claude', 'codex', 'gemini', 'opencode', 'aider'].indexOf(item.tool), seeds: slice });
    console.log(`${`${item.others.padEnd(7)}${item.way.padEnd(5)}${item.tool}`.padEnd(24)}${cols.map((col) => String(out[col] ?? 0).padStart(15)).join('')}`);
    const key = `${item.others} ${item.way}`;
    sums[key] ??= {};
    for (const col of cols) sums[key][col] = (sums[key][col] ?? 0) + (out[col] ?? 0);
  }
  console.log('');
  for (const [key, out] of Object.entries(sums)) console.log(`${key.padEnd(24)}${cols.map((col) => String(out[col] ?? 0).padStart(15)).join('')}`);
  console.log('\nmisdelivered = wrong + unseenApproved + unseenRefused + unseenOther + textSent.');
  console.log('unseenToldNo: a new Aider question refused the keys and asked again. stray: a character left in a reply box.');
}
