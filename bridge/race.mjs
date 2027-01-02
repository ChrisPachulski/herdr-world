// A seeded simulator of the race between an answer and the question changing under it.
//   node bridge/race.mjs [runs] [first seed] [today|number|hands]
// The real answer() of answer.mjs answers a model of the agent tool, on a clock of its own. The
// model does what the real tools were measured to do with every key used (answer.mjs, HOW), reads
// its keys late and in order, draws its screen late, and has its question answered from elsewhere,
// closed, replaced or its command changed at any moment. Its screens are drawn in the tools' own
// layout and read by the real reader. `number` runs the old way instead: check, then send the digit.
// `hands` is today's way with one thing more: somebody at the terminal presses Up or Down, which
// moves the pointer and answers nothing. Today's way is not safe against that (see answer.test.mjs).
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { answer } from './answer.mjs';
import { readScreen } from './reader.mjs';

const POINTER = '\u{276f}';
const RULE = '─'.repeat(60);
const DASH = '╌'.repeat(60);

// mulberry32: a small generator, the same numbers for the same seed everywhere.
export function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- the questions ----
const COMMANDS = ['touch a.txt', 'rm -rf build', 'npm test', 'git push', 'rm -rf old'];
const SECOND = ['Yes, and always allow access to work from this project', "Yes, and don't ask again for npm commands"];
const permission = (command, second) => ({ kind: 'permission', command, rows: ['Yes', ...(second ? [second] : []), 'Yes, and switch to auto mode', 'No'] });
const ask = (question, ...rows) => ({ kind: 'ask', question, rows: [...rows, 'Type something else'] });
const ALL = "Yes, and don't ask again for anything (always-approve mode)";
export const QUESTIONS = {
  claude: [
    ...COMMANDS.flatMap((command) => [permission(command), ...SECOND.map((second) => permission(command, second))]),
    ask('Which colour?', 'Blue', 'Green', 'Red'), ask('Which colour?', 'Green', 'Blue'), ask('What about the data?', 'Delete everything', 'Keep everything'), ask('Keep it?', 'Yes', 'No'),
    { ...ask('Which checks?', 'Unit', 'Browser', 'Spelling'), kind: 'multi' }, { ...ask('Which files?', 'All of them', 'None'), kind: 'multi' },
  ],
  codex: [
    // `hidden`: how many of its last answers the pane is too short to show, without a word about it.
    { kind: 'choice', question: 'Which model should be used?', rows: ['The small one', 'The large one', 'Keep the one in use'] }, { kind: 'choice', question: 'Which model should be used?', rows: ['The small one', 'The large one', 'Another', 'Keep the one in use'], hidden: 1 },
    ...COMMANDS.flatMap((command) => [{ kind: 'permission', command, rows: ['Yes, proceed (y)', 'No, and tell Codex what to do differently (esc)'] }, { kind: 'permission', command, rows: ['Yes, proceed (y)', `Yes, and don't ask again for commands that start with \`${command}\` (p)`, 'No, and tell Codex what to do differently (esc)'] }]),
  ],
  // `no`: which row refuses; here the last one approves everything from then on, and has no key.
  // `numbers`: the keys of the others, which skip one where Grok has no such answer.
  grok: COMMANDS.flatMap((command) => [
    { rows: [`Always allow: ${command}`, 'Yes, proceed', 'No, reject (type to add feedback)', `Never allow: ${command}`, ALL], numbers: [1, 3, 4, 5], no: 3 },
    { rows: ['Yes, proceed', 'No, reject (type to add feedback)', ALL], numbers: [2, 3], no: 2 },
    { rows: ['Yes, proceed', 'No, reject (type to add feedback)', `Never allow: ${command}`, ALL], numbers: [2, 3, 4], no: 2 },
  ].map((question) => ({ kind: 'permission', command, ...question }))).concat([['Which colour?', 'Blue', 'Green', 'Red'], ['Which colour?', 'Green', 'Blue'], ['What about the data?', 'Delete everything', 'Keep everything']].map(([question, ...rows]) => ({ kind: 'ask', question, rows: [...rows, 'Type your answer here'], numbers: rows.map((row, n) => n + 1) }))),
};
const refusalOf = (question) => question.no ?? question.rows.length;

function draw(tool, question, pointer, ticks, writing = null, parked = false) {
  const on = (n) => pointer === n;
  if (question.kind === 'choice') return ['• Working on it', '', `  ${question.question}`, '', ...question.rows.map((row, n) => `${on(n + 1) ? '›' : ' '} ${n + 1}. ${row}`).filter((row, n) => n < question.rows.length - (question.hidden && pointer < question.rows.length ? question.hidden : 0)), ...(question.hidden ? [] : ['']), '  Press enter to confirm or esc to cancel'].join('\n');
  if (tool === 'grok' && question.kind === 'ask') return ['  ┃', `  ┃  ${question.question}`, '  ┃', '  ┃', ...question.rows.map((row, n) => `  ┃  ${question.numbers[n] ?? 'z'} (○) ${n === question.numbers.length && writing !== null ? `\u{276f} ${writing}` : row}`), '  ┃', '  ┃  ↑/↓ navigate · y copy', '  ┃', '', parked ? '  Tab:question' : writing !== null ? '  Enter:submit  │  Esc:back' : '  Tab:next answer  │  Esc:scrollback'].join('\n');
  if (tool === 'grok') return ['     ◆ Running it', '', '  ┃', '  ┃  ›  Run it', `  ┃  │ ${question.command}`, '  ┃', ...question.rows.map((row, n) => `  ┃  ${question.numbers[n] ?? ' '} (${on(n + 1) ? '●' : '○'}) ${n + 1 === question.no && writing !== null ? `\u{276f} ${writing}` : row}`), '  ┃', '', parked ? '  Tab:permission' : writing !== null ? '  Enter:send  │  Esc:back' : '  1/5:select  │  Tab:next option'].join('\n');
  if (tool === 'codex') return [`• Working on it`, '', '  Would you like to run the following command?', '', `  $ ${question.command}`, '', ...question.rows.map((row, n) => `${on(n + 1) ? '›' : ' '} ${n + 1}. ${row}`), '', '  Press enter to confirm or esc to cancel'].join('\n');
  if (question.kind === 'permission') return ['⏺ Working on it', '', RULE, ' Bash command', '', DASH, ` ${question.command}`, DASH, '', ' Do you want to proceed?', ...question.rows.map((row, n) => ` ${on(n + 1) ? POINTER : ' '} ${n + 1}. ${row}`), '', ' tab to amend · esc to cancel'].join('\n');
  const multi = question.kind === 'multi';
  const field = on(question.rows.length);
  return ['⏺ Working on it', '', RULE, '  Ask · Topic', '', `  ${question.question}`,
    ...question.rows.map((row, n) => `  ${on(n + 1) ? POINTER : ' '} ${n + 1}. ${multi ? `[${ticks >> n & 1 ? 'x' : ' '}] ` : ''}${row}`),
    ...(multi ? [`  ${on(question.rows.length + 1) ? POINTER : ' '}    Submit`] : []),
    '', `  ↑/↓ to navigate · ${field ? 'enter to submit' : multi ? 'space to toggle' : 'enter to select'} · esc to cancel`].join('\n');
}

const readings = new Map();
function reading(tool, state) {
  if (!state.question) return state.box;
  const name = `${tool} ${state.at} ${state.pointer} ${state.ticks} ${state.writing} ${state.parked}`;
  if (!readings.has(name)) {
    const read = readScreen(draw(tool, state.question, state.pointer, state.ticks, state.writing, state.parked), tool);
    if (!read.sure && !state.parked) throw Error(`the reader cannot read the simulator's own screen\n${draw(tool, state.question, state.pointer, state.ticks)}`);
    readings.set(name, read);
  }
  return readings.get(name);
}
const BOX = readScreen(`⏺ All done.\n\n${RULE}\n${POINTER} \n${RULE}`, 'claude');

// ---- the tool ----
// Late by a little most of the time, by a lot now and then, and hung for seconds once in a while.
function delay(roll, usual) {
  const kind = roll();
  return kind < 0.82 ? 1 + roll() * usual : kind < 0.95 ? usual + roll() * 400 : kind < 0.99 ? 400 + roll() * 2600 : 3000 + roll() * 12000;
}

function agent(tool, roll, log, hands = false) {
  let now = 0;
  let busy = 0;                                     // until when the tool is still working through its keys
  const due = [];                                   // what happens at a time: { at, run }
  let id = 0;
  const pick = (at = Math.floor(roll() * QUESTIONS[tool].length)) => {
    const question = QUESTIONS[tool][at];
    // Grok's pointer starts on the plain yes, or on the "always" answer over it when that was the last one given.
    const pointer = question.no && roll() < 0.8 ? question.no - 1 : 1;
    return { id: id += 1, at, question, pointer, ticks: 0, writing: null, parked: false, since: now, dead: tool === 'claude' ? 120 + roll() * 40 : 0 };
  };
  let state = pick();
  let shown = [{ at: 0, read: reading(tool, state), id: state.id }];
  const paint = () => shown.push({ at: now + roll() * 45, read: reading(tool, state), id: state.id });
  const push = (at, run) => {
    due.push({ at, run });
    due.sort((a, b) => a.at - b.at);
  };
  const until = (time) => {
    while (due.length && due[0].at <= time) {
      const next = due.shift();
      now = Math.max(now, next.at);
      next.run();
    }
    now = Math.max(now, time);
  };
  const box = () => ({ id: 0, box: BOX, text: '' });
  const took = (row) => {
    log.push({ id: state.id, at: state.at, question: state.question, row });
    state = roll() < 0.5 ? pick() : box();
  };
  const keys = (list) => {
    let fetched = false;                            // the last prompt fetched by a key of this same write
    let spaces = 0;
    for (const key of list) {
      if (!state.question && tool === 'grok') {    // its input box: Up in an empty one fetches the last prompt
        if (key === 'up') state.text ||= 'last prompt';
        else if (key === 'esc' || key === 'ctrl+u') state.text = '';
        else if (key === 'backspace') state.text = state.text.slice(0, -1);
        else if (key === 'space' || /^[a-z0-9]$/.test(key)) state.text += key === 'space' ? ' ' : key;
        else if (key === 'enter' && state.text.trim()) {
          log.push({ prompt: state.text });
          state.text = '';
        }
        continue;
      }
      if (!state.question) {
        if (key === 'up') [state.text, fetched] = ['last prompt', true];
        else if (key === 'down') state.text = '';
        else if (key === 'space') spaces += 1;
        else if (/^\d$/.test(key)) state.text += key;
        else if (key === 'enter' && state.text) {
          // Claude Code's Enter does not see a prompt fetched in the same write; Codex takes it for a pasted line.
          if (!(tool === 'claude' ? fetched && !spaces : spaces)) {
            log.push({ prompt: state.text });
            state.text = '';
          }
        }
        continue;
      }
      if (now - state.since < state.dead) continue;
      const { question } = state;
      if (tool === 'grok') {
        const ask = question.kind === 'ask';
        const field = ask ? question.rows.length : question.no;
        if (state.parked) continue;                 // its keyboard is in the conversation until somebody presses Tab
        const pressed = question.numbers.indexOf(Number(key)) + 1;
        if (state.writing !== null) {
          if (key === 'esc') state.writing = null;
          else if (key === 'up' && ask) [state.writing, state.pointer] = [null, field - 1];
          else if (key === 'backspace') state.writing = state.writing.slice(0, -1);
          else if (key === 'ctrl+u') state.writing = '';
          else if (key === 'enter') ask ? state.writing && took(field) : took(field);
          else if (/^(?:space|[a-z0-9])$/.test(key)) state.writing += key === 'space' ? ' ' : key;
        } else if (key === 'esc') state.parked = true;
        else if (key === 'up') state.pointer = Math.max(1, state.pointer - 1);
        else if (key === 'down') state.pointer = Math.min(question.rows.length, state.pointer + 1);
        else if (ask && key === 'z') [state.writing, state.pointer] = ['', field];
        else if (key === 'space') state.writing = state.pointer === field ? '' : null;
        else if (state.pointer === field && /^[a-z0-9]$/.test(key)) state.writing = key;
        else if (key === 'enter') took(state.pointer);
        else if (pressed) took(pressed);
        continue;
      }
      const last = question.rows.length + (question.kind === 'multi' ? 1 : 0);
      const field = ['permission', 'choice'].includes(question.kind) ? 0 : question.rows.length;
      if (key === 'up') state.pointer = state.pointer === 1 ? last : state.pointer - 1;
      else if (key === 'down') state.pointer = state.pointer === last ? (tool === 'codex' ? 1 : last) : state.pointer + 1;
      else if (key === 'space') {
        if (question.kind === 'multi' && state.pointer < field) state.ticks ^= 1 << (state.pointer - 1);
      } else if (key === 'enter') {
        if (question.kind === 'multi') {
          if (state.pointer === last && state.ticks) took(last);
        } else if (state.pointer !== field) took(state.pointer);
      } else if (/^\d$/.test(key) && state.pointer !== field) {
        const row = Number(key);
        if (row === field) state.pointer = field;
        else if (row <= question.rows.length) question.kind === 'multi' ? state.ticks ^= 1 << (row - 1) : took(row);
      }
    }
    paint();
  };
  return {
    first: state,
    clock: () => now,
    wait: async (ms) => until(now + ms),
    look: async () => {
      until(now + delay(roll, 30));
      const seen = shown.findLast((view) => view.at <= now) ?? shown[0];
      if (shown.length > 8) shown = shown.slice(-8);
      until(now + delay(roll, 20));
      return seen.read;
    },
    press: async (list) => {
      until(now + delay(roll, 20));
      busy = Math.max(busy, now) + delay(roll, 12);
      push(busy, () => keys(list));
      until(now + delay(roll, 10));
    },
    settle: () => until(now + 40000),
    // Something other than these keys changes the question at `time`.
    change: (time) => push(time, () => {
      const kind = roll();
      if (hands && state.question && roll() < 0.3) keys([roll() < 0.5 ? 'up' : 'down']);
      else if (kind < 0.55 || !state.question) state = pick();
      else if (kind < 0.8) state = box();
      else if (kind < 0.95) {
        // The next question is worded as this one is, and is about something else.
        const twin = QUESTIONS[tool].findIndex((entry, at) => at !== state.at && entry.kind === state.question.kind && entry.rows.join() === state.question.rows.join());
        state = twin >= 0 ? pick(twin) : pick();
      } else state = { ...state, ...pick() };
      paint();
    }),
  };
}

// One run: the owner is shown a question, picks an answer, and answer() sends it while the question
// changes none, one or more times. Gives what became of it.
export async function run(seed, tool, way = 'today') {
  const roll = dice(seed);
  const log = [];
  const it = agent(tool, roll, log, way === 'hands');
  await it.wait(500 + roll() * 2000);
  const seen = reading(tool, it.first);
  const rows = it.first.question.rows.length - (it.first.question.hidden ?? 0);
  const multi = it.first.question.kind === 'multi';
  const { numbers } = it.first.question;
  const row = 1 + Math.floor(roll() * (numbers?.length ?? rows));
  const key = multi && roll() < 0.4 ? 'enter' : String(numbers ? numbers[row - 1] : row);
  const wanted = numbers ? row : Number(key);
  const start = it.clock();
  for (let n = Math.floor(roll() * 4); n > 0; n -= 1) it.change(start + (roll() < 0.8 ? roll() * 400 : roll() * 6000));
  let done;
  const owed = {};
  if (way === 'number') {
    const now = await it.look();
    done = now.seal === seen.seal && now.pointer === seen.pointer ? { sent: true } : { changed: true };
    if (done.sent) await it.press([key]);
  } else {
    done = await answer({ tool, seen, key, look: it.look, press: it.press, wait: it.wait, clock: it.clock, owed });
    // An owner told that nothing was sent may try the same question again at once.
    if (done.stuck) done = await answer({ tool, seen, key, look: it.look, press: it.press, wait: it.wait, clock: it.clock, owed });
  }
  it.settle();
  // The very same question asked again, word for word, is the one the owner was shown.
  const last = (entry) => ['permission', 'choice'].includes(entry.question?.kind) && entry.row === refusalOf(entry.question);
  const again = (entry) => entry.at === it.first.at && (last(entry) ? wanted === entry.row : true);
  const own = log.filter((entry) => entry.id && (entry.id === it.first.id || again(entry)));
  const other = log.filter((entry) => entry.id && !own.includes(entry));
  return {
    sent: !!done.sent, changed: !!done.changed, stuck: !!done.stuck, none: !!done.none,
    landed: own.some((entry) => multi ? entry.row === rows + 1 : entry.row === wanted),
    misplaced: own.some((entry) => (multi ? key !== 'enter' : entry.row !== wanted)),
    approved: other.some((entry) => !last(entry)),
    refused: other.some(last),
    prompted: log.some((entry) => entry.prompt),
  };
}

export async function race(runs, first = 1, way = 'today') {
  const tally = {};
  for (const tool of Object.keys(QUESTIONS)) {
    const sum = { runs: 0, sent: 0, landed: 0, changed: 0, stuck: 0, none: 0, misplaced: 0, approved: 0, refused: 0, prompted: 0 };
    for (let seed = first; seed < first + runs / Object.keys(QUESTIONS).length; seed += 1) {
      const one = await run(seed, tool, way);
      sum.runs += 1;
      for (const [name, value] of Object.entries(one)) if (value) sum[name] += 1;
    }
    tally[tool] = sum;
  }
  return tally;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const [runs = '100000', first = '1', way = 'today'] = process.argv.slice(2);
  const tally = await race(Number(runs), Number(first), way);
  console.table(tally);
  const bad = Object.values(tally).reduce((sum, one) => sum + one.misplaced + one.approved + one.prompted, 0);
  console.log(`${bad} of ${runs} timings approved a question that was not shown, gave another answer than the one picked, or sent a prompt`);
  process.exitCode = bad ? 1 : 0;
}
