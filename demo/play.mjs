// Plays the made-up fleet (tasks.mjs). What a session shows is worked out from the clock and from
// what was sent to it, and nothing else, so the stand-in command (herdr.mjs) keeps no process and
// no state of its own: the same moment with the same input always gives the same screens.
const PALE = '\x1b[38;2;153;153;153m';
const CLAY = '\x1b[38;2;215;119;87m';
const GREEN = '\x1b[38;2;78;186;101m';
const RED = '\x1b[38;2;255;107;128m';
const CODE = '\x1b[38;2;177;185;249m';
const BOLD = '\x1b[1m';
const OFF = '\x1b[0m';
const POINTER = '\u{276f}';                        // the row a dialog's pointer is on
// The marks are those Claude Code itself uses outside macOS, where it draws a plain round bullet.
const WIDE = 110;                                   // columns in every made-up pane
const REST = 45;                                    // seconds a finished session waits to be looked at
const IDLE = 50;                                    // and then seconds before its next task
const BOOT = 2.5;                                   // seconds a launcher takes to come up
const CHORES = ['Percolating', 'Simmering', 'Tinkering', 'Pondering', 'Brewing', 'Weaving'];
export const MODEL = 'Opus 5.6';
export const LAUNCHERS = ['claude'];

export const plain = (text) => text.replace(/\x1b\[[0-9;]*m/g, '');
const styled = (text) => text.replace(/\*\*(.+?)\*\*/g, BOLD + '$1' + OFF).replace(/`([^`]+)`/g, CODE + '$1' + OFF);

// Prose broken at spaces to the pane's width, the first line after a mark and the rest indented
// to stand under it, as Claude Code lays its words out.
function wrap(text, first, rest) {
  const lines = [];
  let line = first;
  let bare = true;
  for (const word of text.split(' ')) {
    if (!bare && plain(styled(line + ' ' + word)).length > WIDE) {
      lines.push(line);
      line = rest;
      bare = true;
    }
    line += (bare ? '' : ' ') + word;
    bare = false;
  }
  lines.push(line);
  return lines.map(styled);
}

const span = (seconds) => (seconds >= 3600 ? Math.floor(seconds / 3600) + 'h ' + Math.floor((seconds % 3600) / 60) + 'm' : seconds >= 60 ? Math.floor(seconds / 60) + 'm ' + String(Math.floor(seconds % 60)).padStart(2, '0') + 's' : Math.floor(seconds) + 's');

function drawn(item) {
  if (item.you) return wrap(item.you, '› ', '  ');
  if (item.say) return wrap(item.say, '● ', '  ');
  if (item.note) return ['  ⎿  Interrupted · What should Claude do instead?'];
  if (item.ended) return [PALE + '· Baked for ' + item.ended.took + ' · done ' + item.ended.at + OFF];
  const mark = GREEN + '●' + OFF + ' ' + BOLD + item.tool + OFF;
  return [mark + '(' + item.of + ')', ...item.out.map((line, i) => (i ? '     ' : PALE + '  ⎿  ' + OFF) + line)];
}

// ---- one session, from the start of the demo to now ----
// Times are in seconds since the demo started; a session's first task began before it.
// `inputs` are what was sent to its pane, oldest first: { t, keys } or { t, text }.
export function play(session, clock, inputs = [], clockAt = (t) => new Date(t * 1000)) {
  const tasks = session.tasks ?? [];
  const now = { status: 'idle', since: 0, changes: 0, items: [], question: null, pointer: 0, turn: null, next: null, steps: [], at: 0, task: -1, ctx: 11 };
  const turn = (status, t) => {
    now.status = status;
    now.since = t;
    now.changes += 1;
  };
  const go = (steps, t, end) => {                   // work through steps, then `end(t)`
    now.steps = [...steps];
    now.at = t;
    const step = () => {
      if (!now.steps.length) {
        end(now.at);
        return;
      }
      const [seconds, item] = now.steps.shift();
      now.next = { t: now.at + seconds, run: () => {
        now.at += seconds;
        now.items.push(item);
        now.ctx = now.ctx > 88 ? 14 : now.ctx + 2;
        step();
      } };
    };
    step();
  };
  const finish = (t) => {
    const when = clockAt(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    now.items.push({ ended: { took: span(t - now.turn), at: when } });
    turn('done', t);
    now.next = { t: t + REST, run: () => {
      turn('idle', t + REST);
      now.next = tasks.length ? { t: t + REST + IDLE, run: () => begin(t + REST + IDLE) } : null;
    } };
  };
  const begin = (t) => {
    now.task += 1;
    const task = tasks[now.task % tasks.length];
    if (now.items.length > 24) now.items.splice(0, now.items.length - 24);
    now.items.push({ you: task.ask });
    now.turn = t;
    turn('working', t);
    const steps = task.end ? [...task.steps, [5, { say: task.end }]] : task.steps;
    go(steps, t, (at) => {
      if (!task.question) return finish(at);
      now.question = task.question;
      now.pointer = 0;
      now.next = null;
      turn('blocked', at);
    });
  };
  const stop = (t) => {                             // stopped by its owner: it waits to be told
    now.items.push({ note: true });
    now.steps = [];
    turn('idle', t);
    now.next = tasks.length ? { t: t + 180, run: () => begin(t + 180) } : null;
  };
  const answer = (n, t) => {
    const then = now.question.then[n];
    now.question = null;
    if (!then) return stop(t);
    turn('working', t);
    go(then, t, finish);
  };
  const told = (text, t) => {
    now.items.push({ you: text });
    const reply = { say: 'This is a made-up session in the herdr-world demo, so nothing is run and nobody else reads this. Your words are in the input log of the demo.' };
    if (now.status === 'working') {
      const end = now.next;                         // what it was in the middle of comes after the reply
      now.next = { t: t + 4, run: () => {
        now.items.push(reply);
        const late = Math.max(0, t + 4 - end.t);
        now.at += late;
        now.next = { t: end.t + late, run: end.run };
      } };
      return;
    }
    now.turn = t;
    turn('working', t);
    go([[5, reply]], t, finish);
  };
  if (tasks.length) begin(-(session.lead ?? 0));
  for (const input of [...inputs, { t: clock }]) {
    while (now.next && now.next.t <= input.t) now.next.run();
    if (input.text !== undefined) {
      if (now.status !== 'blocked') told(input.text, input.t);
    }
    for (const key of input.keys ?? []) {
      if (now.status === 'blocked') {
        // As Claude Code takes them: Up from the first answer goes to the last, Down on the last
        // stays, and a choice's last row is a text field, which a number goes to and Enter leaves empty.
        const last = now.question.options.length - 1;
        const field = fieldOf(now.question);
        if (key === 'esc') {
          now.question = null;
          stop(input.t);
        } else if (key === 'up') now.pointer = now.pointer ? now.pointer - 1 : last;
        else if (key === 'down') now.pointer = Math.min(last, now.pointer + 1);
        else if (now.pointer === field) continue;
        else if (key === 'enter') answer(now.pointer, input.t);
        else if (/^[1-9]$/.test(key) && Number(key) - 1 === field) now.pointer = field;
        else if (/^[1-9]$/.test(key) && Number(key) - 1 <= last) answer(Number(key) - 1, input.t);
      } else if (now.status === 'working' && key === 'esc') stop(input.t);
    }
  }
  return now;
}

// The row of a question that is a text field, the last of a choice, or null.
export const fieldOf = (question) => (question.kind === 'choice' ? question.options.length - 1 : null);

// The dialog a waiting session shows in place of its input box, laid out as Claude Code 2.1.354
// lays it out (bridge/screens), so the bridge reads it by the same rules.
function dialog(question, pointer, folder) {
  const rule = CODE + '─'.repeat(WIDE) + OFF;
  const dashes = PALE + '╌'.repeat(WIDE) + OFF;
  const choice = question.kind === 'choice';
  const edge = choice ? '  ' : ' ';
  const head = question.kind === 'command' ? [' ' + BOLD + 'Bash command' + OFF, ' ' + PALE + question.why + OFF, '', dashes, ' ' + question.command, dashes, '']
    : question.kind === 'edit' ? [' ' + BOLD + 'Edit file' + OFF, ' ' + PALE + question.file + OFF, '', dashes, ...question.lines.map((line, i) => ' ' + String(i + 11).padStart(3) + ' ' + (line[0] === '+' ? GREEN : line[0] === '-' ? RED : '') + line + OFF), dashes, '']
      : ['  ' + BOLD + 'Ask' + OFF + PALE + ' · ' + OFF + question.topic, ''];
  const rows = question.options.flatMap(([label, detail], i) => [
    edge + (i === pointer ? CODE + POINTER + OFF : ' ') + ' ' + PALE + (i + 1) + '. ' + OFF + (i === pointer ? CODE : '') + label.replace('~', folder) + OFF,
    ...(detail ? wrap(detail, '      ', '      ').map((line) => ' ' + PALE + line + OFF) : []),
  ]);
  const foot = choice ? '  ↑/↓ to navigate · enter to ' + (pointer === fieldOf(question) ? 'submit' : 'select') + ' · esc to cancel' : ' tab to amend · esc to cancel';
  return [rule, ...head, edge + question.ask, ...rows, '', PALE + foot + OFF];
}

// The whole of a session's screen, styled, as Claude Code draws it: the conversation, then the
// question it waits at, or its input box with the status line under it.
export function screenOf(session, now, clock) {
  const lines = [];
  if (!session.tasks && !now.items.length) lines.push(' ▐▛███▜▌   Claude Code (a made-up one)', '▝▜█████▛▘  ' + MODEL, '  ▘▘ ▝▝    ' + session.folder);
  for (const item of now.items) lines.push(...(item.note ? [] : ['']), ...drawn(item));
  lines.push('');
  if (now.question) return [...lines, ...dialog(now.question, now.pointer, '~')].join('\n');
  if (now.status === 'working') {
    const spent = clock - now.turn;
    lines.push(CLAY + '· ' + CHORES[(now.task + session.name.length + CHORES.length) % CHORES.length] + '… ' + PALE + '(' + span(spent) + ' · ↓ ' + (0.4 + spent * 0.043).toFixed(1) + 'k tokens · esc to interrupt)' + OFF, '');
  }
  const rule = PALE + '─'.repeat(WIDE) + OFF;
  const bar = PALE + ' │ ' + OFF;
  lines.push(rule, '› ', rule, '  ' + CLAY + MODEL + OFF + bar + session.folder.split('/').pop() + bar + GREEN + 'ctx ' + now.ctx + '%' + OFF + bar + 'week 31%');
  return lines.join('\n');
}

// ---- one machine ----
// Its spaces and panes at `clock`, from the fleet as written and the log of what was sent to the
// machine: { at (ms), machine, command: [...] }.
export function machineAt(written, events, { start, now }) {
  const clock = (now - start) / 1000;
  const clockAt = (t) => new Date(start + t * 1000);
  const spaces = written.spaces.map((space) => ({ id: space.id, label: space.label, folder: '/home/demo/work/' + space.label.replace(/ /g, '-') }));
  const panes = [];
  for (const space of written.spaces) space.sessions.forEach((session, i) => panes.push({
    id: space.id + ':p' + (i + 1), tab: space.id + ':t' + (i + 1), space: space.id, label: null, tabLabel: session.name,
    folder: spaces.find((item) => item.id === space.id).folder, session, inputs: [], up: -Infinity, shell: [],
  }));
  const pane = (id) => panes.find((item) => item.id === id);
  const shut = (keep) => {
    for (let i = panes.length - 1; i >= 0; i -= 1) if (!keep(panes[i])) panes.splice(i, 1);
    for (let i = spaces.length - 1; i >= 0; i -= 1) if (!panes.some((item) => item.space === spaces[i].id)) spaces.splice(i, 1);
  };
  const fresh = (space, tab, folder) => panes.push({ id: space + ':p' + tab, tab: space + ':t' + tab, space, label: null, tabLabel: '', folder, session: null, inputs: [], up: null, shell: [] });
  for (const { at, command, made } of events) {
    const t = (at - start) / 1000;
    const [group, verb, target, ...rest] = command;
    const doing = group + ' ' + verb;
    if (doing === 'agent send-keys') pane(target)?.inputs.push({ t, keys: rest });
    else if (doing === 'agent prompt') pane(target)?.inputs.push({ t, text: rest[0] });
    else if (doing === 'pane run' && pane(target)) {
      const shell = pane(target);
      const folder = rest[0].match(/^cd (?:~\/'([^']*)'|'([^']*)'|~) && /);   // as cdLine in bridge/server.mjs writes it
      if (folder) shell.folder = folder[2] ?? '/home/demo' + (folder[1] ? '/' + folder[1] : '');
      const word = rest[0].split(' && ').pop().trim();
      shell.shell.push('$ ' + rest[0]);
      if (LAUNCHERS.includes(word)) Object.assign(shell, { up: t + BOOT, session: { name: shell.tabLabel || word } });
      else shell.shell.push('sh: ' + word + ': command not found');
    } else if (doing === 'pane close') shut((item) => item.id !== target);
    else if (doing === 'tab close') shut((item) => item.tab !== target);
    else if (doing === 'workspace close') shut((item) => item.space !== target);
    else if (doing === 'pane rename' && pane(target)) pane(target).label = rest[0] === '--clear' ? null : rest[0];
    else if (doing === 'tab rename') for (const item of panes) if (item.tab === target) item.tabLabel = rest[0];
    if (doing === 'workspace rename') for (const item of spaces) if (item.id === target) item.label = rest[0];
    if (doing === 'workspace create') {
      spaces.push({ id: made.space, label: made.label, folder: '/home/demo' });
      fresh(made.space, made.tab, '/home/demo');
    } else if (doing === 'tab create' && spaces.some((item) => item.id === made.space)) fresh(made.space, made.tab, made.folder);
  }
  for (const item of panes) {
    const folder = item.folder.replace(/^\/home\/demo/, '~');
    item.session &&= { ...item.session, folder };
    item.agent = Boolean(item.session) && item.up <= clock;
    if (item.agent) {
      item.now = play(item.session, clock, item.inputs, clockAt);
      item.screen = screenOf(item.session, item.now, clock);
      item.seq = Math.max(1, Math.round((item.now.since + 100000) * 10));
    } else item.screen = item.shell.join('\n') + '\n$ ';
  }
  return { spaces, panes };
}
