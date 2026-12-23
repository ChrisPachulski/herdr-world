// The wait log: every time an agent waited on the owner, what it asked, and what was sent to it.
//
//   node bridge/waits.mjs [folder ...] [--day 2026-01-31] [--json]    print what the logs hold
//   node bridge/report.mjs [folder ...] [--days 14] [--json]          the same in figures, a row a day
//
// One line of JSON per event, appended to <keep>/waits/<day>.jsonl (the day is this machine's
// own). Nothing here is ever sent anywhere but to the owner's own bridges, over ssh.
//
//   blocked   a session began to wait: since when, and whether that is only a floor (approx)
//   question  what it asks, once for each question it shows while it waits
//   answer    a send from a page: sent, refused or failed, the key, and where on the page
//   end       it no longer waits: what it does now, and when it was last seen waiting
//
// Herdr numbers every change of state on a machine, so machine, pane and that number (seq)
// name one wait whichever bridge saw it. rebuild() turns lines from any number of bridges back
// into waits, each counted once.
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { commandOf } from './rules.mjs';

const DAY = 86400000;
const KEPT_DAYS = 8;                                // days of the log held in memory: today and the week before it
const SEEN_EVERY = 15000;                           // ms between writes of when each wait was last seen, with nothing else new
const SETTLE = 5000;                                // ms an agent may still look blocked after the key that answered it
const BLIND = 5 * 60000;                            // ms unwatched after which nobody can say when a wait ended
const PIECE = 400000;                               // bytes of one day's log read over ssh at a time; the rest comes with the next read
const SKEW = 2 * 60000;                             // ms two machines' clocks may differ by
const MOVES = new Set(['up', 'down', 'left', 'right', 'tab', 'space', 'backspace']);  // keys that move a pointer and decide nothing
const PANE = /^[A-Za-z0-9]+:p[0-9A-Za-z]+$/;
const cut = (value, most) => (typeof value === 'string' ? value.slice(0, most) : '');

export const dayOf = (ms) => {
  const date = new Date(ms);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
};
const midnight = (ms) => new Date(ms).setHours(0, 0, 0, 0);

// ---- when two questions are the same ----
// The dialog itself as the screen shows it, from its top rule to its last answer, not a letter
// of it cut or joined: the display's own reading shortens long lines, and two commands that part
// company after the cut must never be taken for one. A line broken elsewhere by a narrower pane
// makes a different question here, which costs one more click and no more. partly says the dialog
// is not on the screen whole, and alone that it can be the same as nothing for that.
const SOLID = /^\s*[╭┌]?[─━]{10,}[╮┐]?\s*$/;
const OPTION = /^\s*(?:[\u276f›>]\s*)?\d{1,2}\.\s+\S/;
const POINTED = /^(\s*)[\u{276f}›>](?=\s*\d)/u;
const TICK = /^(\s*\d{1,2}\.\s+)\[[^\]]\]/;
const SPOKEN = /^[\u23fa\u25cf•]\s|^[\u276f›>]\s+(?!\d{1,2}\.\s)\S/;
const SHORTENED = /…\s*(?:[│┃]\s*)?$|\+\d+ (?:more )?lines|ctrl\+[a-z] to (?:expand|see)/i;

export function sameness({ kind, folder }, screen) {
  const lines = String(screen).split('\n').map((line) => line.replace(/\s+$/, ''));
  let last = lines.findLastIndex((line) => OPTION.test(line));
  const numbered = last >= 0;
  if (!numbered) last = lines.findLastIndex((line) => line.trim());
  let first = last;
  while (numbered && first > 0 && !/^\s*(?:[\u276f›>]\s*)?1\.\s/.test(lines[first])) first -= 1;
  let top = first;
  let edge = false;
  while (top > 0 && !edge) {
    if (SOLID.test(lines[top - 1]) || (numbered && SPOKEN.test(lines[top - 1]))) edge = true;
    else top -= 1;
  }
  let end = last;
  while (end + 1 < lines.length && /^\s{4,}\S/.test(lines[end + 1])) end += 1;
  // Which answer the pointer is on, and which are ticked, is where the owner has got to with the
  // question and not another one: the bridge itself moves the pointer to answer (bridge/answer.mjs).
  const block = lines.slice(top, end + 1).map((line, i) => (numbered && top + i >= first && OPTION.test(line) ? line.replace(POINTED, '$1 ').replace(TICK, '$1[ ]') : line));
  while (block.length && !block[0].trim()) block.shift();
  const digest = createHash('sha256').update(JSON.stringify([kind || '', folder || '', block])).digest('hex').slice(0, 32);
  const partly = (!edge && lines.length > 12) || block.some((line) => SHORTENED.test(line));
  return { same: digest, alone: !block.length || partly, partly };
}

// ---- reading the log back ----
export function parseLines(text) {
  const events = [];
  for (const line of String(text).split('\n')) {
    if (!line.trim()) continue;
    try {
      const event = JSON.parse(line);
      if (event && Number.isFinite(event.at) && typeof event.t === 'string' && typeof event.m === 'string' && typeof event.p === 'string') events.push(event);
    } catch {
      // A line cut short when the bridge was killed: the rest of the file stands.
    }
  }
  return events;
}

const idOf = (event) => event.m + '/' + event.p + '#' + event.seq;

// One bridge's own account of the waits it saw, in the order it wrote them.
function account(events) {
  const waits = [];
  const last = new Map();
  for (const event of events) {
    const id = idOf(event);
    let wait = last.get(id);
    if (event.t === 'blocked') {
      // The same number again is the same wait (the bridge started again, or lost sight of the
      // pane), unless that one was seen to end: then Herdr itself began to count anew.
      if (wait && (!wait.end || wait.end.to === 'gone' || event.since <= wait.end.at)) {
        wait.end = null;
        wait.since = Math.min(wait.since, event.since);
        wait.seen = Math.max(wait.seen, event.at);
        continue;
      }
      wait = { id, machine: event.m, pane: event.p, seq: event.seq, since: event.since, approx: !!event.approx, kind: event.kind ?? '', name: event.name ?? '', space: event.space ?? '', folder: event.folder ?? '', seen: event.at, end: null, questions: [], sends: [] };
      waits.push(wait);
      last.set(id, wait);
    } else if (wait && event.t === 'question') {
      const { at, same, alone, question, why, wants, command, options, choices } = event;
      // Written again by a bridge that was stopped before it had noted that it was written.
      if (wait.questions.at(-1)?.same !== same) wait.questions.push({ at, same, alone: !!alone, question, why, wants, command, options: options ?? [], choices: choices ?? [] });
      wait.seen = Math.max(wait.seen, at);
    } else if (wait && event.t === 'end') {
      wait.end = { at: event.at, to: event.to };
      wait.seen = Math.max(wait.since, event.seen ?? wait.seen);
    } else if (event.t === 'answer') {
      const send = { at: event.at, done: event.at + (event.took ?? 0), same: event.same ?? null, key: event.key, label: event.label ?? '', via: event.via, result: event.result, code: event.code ?? null, group: event.group ?? 1, by: event.by };
      if (wait) wait.sends.push(send);
      else waits.push({ id, machine: event.m, pane: event.p, seq: event.seq, stray: true, sends: [send] });
    }
  }
  return waits;
}

// Two accounts of one wait. Each since is a moment it was seen waiting and each end a moment it
// was seen not to, so the earliest of either is the closest to what happened.
function join(a, b) {
  const rich = a.questions.length >= b.questions.length ? a : b;
  const poor = rich === a ? b : a;
  const known = new Set(rich.questions.map((item) => item.same));
  const ends = [a.end, b.end].filter(Boolean);
  const real = ends.filter((end) => end.to !== 'gone');
  const seen = Math.max(a.seen, b.seen);
  let end = (real.length ? real : ends).sort((x, y) => x.at - y.at)[0] ?? null;
  if (end?.to === 'gone' && ends.length === 1 && seen > end.at) end = null;
  return {
    ...(a.since <= b.since ? a : b),
    since: Math.min(a.since, b.since),
    approx: a.approx && b.approx,
    seen: end ? Math.min(seen, end.at) : seen,
    end,
    questions: [...rich.questions, ...poor.questions.filter((item) => !known.has(item.same))].sort((x, y) => x.at - y.at),
    sends: [...a.sends, ...b.sends].sort((x, y) => x.at - y.at),
  };
}

// How a wait came to its answer: when, and from where. A send counts as the answer when the
// session was not seen waiting after it had gone through. Any other end was answered at the
// agent's own terminal. unsure: nobody was watching when it ended.
function settle(wait) {
  const decided = wait.sends.filter((send) => send.result === 'sent' && !MOVES.has(send.key));
  const lastSend = decided.at(-1);
  if (!wait.end) return { ...wait, answered: null, via: null, unsure: false };
  if (lastSend && wait.seen <= lastSend.done + SETTLE) return { ...wait, answered: lastSend.at, via: lastSend.via, unsure: false };
  const gone = wait.end.to === 'gone';
  const unsure = !gone && wait.end.at - wait.seen > BLIND;
  return { ...wait, answered: gone || unsure ? null : wait.end.at, via: gone || unsure ? null : 'terminal', unsure };
}

// Lines from any number of bridges, in any order and some of them twice, as waits: { waits, strays }.
// strays are sends for a wait no bridge wrote down.
export function rebuild(events) {
  const writers = new Map();
  const told = new Set();
  for (const event of events) {
    const line = JSON.stringify(event);
    if (told.has(line)) continue;
    told.add(line);
    const by = event.by ?? '';
    if (!writers.has(by)) writers.set(by, []);
    writers.get(by).push(event);
  }
  const merged = new Map();                         // id -> its waits, oldest first
  const strays = [];
  const accounts = [...writers.values()].map((list) => account(list));
  for (const wait of accounts.flat().filter((item) => !item.stray).sort((a, b) => a.since - b.since)) {
    const list = merged.get(wait.id) ?? [];
    const at = list.findIndex((other) => wait.since <= (other.end?.at ?? Infinity) + SKEW && other.since <= (wait.end?.at ?? Infinity) + SKEW);
    if (at < 0) list.push(wait);
    else list[at] = join(list[at], wait);
    merged.set(wait.id, list);
  }
  // A page on one bridge can answer a wait only the other bridge wrote down.
  for (const stray of accounts.flat().filter((item) => item.stray)) {
    const [send] = stray.sends;
    const home = merged.get(stray.id)?.find((wait) => send.at >= wait.since - SKEW && send.at <= (wait.end?.at ?? Infinity) + SKEW);
    if (home) home.sends = [...home.sends, send].sort((a, b) => a.at - b.at);
    else strays.push({ machine: stray.machine, pane: stray.pane, seq: stray.seq, ...send });
  }
  return { waits: [...merged.values()].flat().map(settle).sort((a, b) => a.since - b.since || (a.id < b.id ? -1 : 1)), strays };
}

// When each wait that is still open was last seen, from what a bridge keeps beside its log.
function lately(waits, marks) {
  return waits.map((wait) => {
    const mark = wait.end ? null : marks.get(wait.machine + '/' + wait.pane);
    return mark?.status === 'blocked' && !mark.gone && mark.seq === wait.seq ? { ...wait, seen: Math.max(wait.seen, mark.seen) } : wait;
  });
}

// One day's figures. Minutes run from blocked to answered, for the waits answered that day;
// hours is every agent's time spent waiting within the day, the ones still waiting included.
export function figures({ waits, strays }, from, to) {
  const minutes = [];
  let ms = 0;
  let desk = 0;
  let floor = false;
  const inside = (at) => at >= from && at < to;
  for (const wait of waits) {
    // An open wait runs on to now only while somebody still sees it.
    const until = wait.end ? (wait.answered ?? (wait.unsure ? wait.seen : wait.end.at)) : to - wait.seen < BLIND ? to : wait.seen;
    ms += Math.max(0, Math.min(until, to) - Math.max(wait.since, from));
    if (wait.answered === null || !inside(wait.answered)) continue;
    minutes.push(Math.max(0, wait.answered - wait.since) / 60000);
    if (wait.approx) floor = true;
    if (wait.via === 'desk') desk += 1;
  }
  minutes.sort((a, b) => a - b);
  const half = minutes.length >> 1;
  const median = !minutes.length ? null : minutes.length % 2 ? minutes[half] : (minutes[half - 1] + minutes[half]) / 2;
  const sends = [...waits.flatMap((wait) => wait.sends), ...strays].filter((send) => inside(send.at));
  return {
    answered: minutes.length,
    median,
    worst: minutes.at(-1) ?? null,
    hours: ms / 3600000,
    desk: minutes.length ? desk / minutes.length : null,
    floor,                                          // a wait counted here began before any bridge was looking
    waiting: waits.filter((wait) => !wait.end && wait.since < to).length,
    questions: waits.reduce((sum, wait) => sum + wait.questions.filter((item) => inside(item.at)).length, 0),
    sent: sends.filter((send) => send.result === 'sent').length,
    refused: sends.filter((send) => send.result === 'refused').length,
    failed: sends.filter((send) => send.result === 'failed').length,
  };
}

// Figures as they are shown, on the page and in a report (bridge/report.mjs).
export function rounded(sums) {
  const tenth = (value) => (value === null ? null : Math.round(value * 10) / 10);
  return { ...sums, median: tenth(sums.median), worst: tenth(sums.worst), hours: tenth(sums.hours), desk: sums.desk === null ? null : Math.round(sums.desk * 100) / 100 };
}

// ---- writing it ----
export function createWaits({ dir, by }) {
  const heldFile = path.join(dir, 'held-' + by.replace(/[^A-Za-z0-9.-]+/g, '-') + '.json');
  let marks = new Map();                            // agent key -> { status, seq, since, approx, seen, same, gone }
  const revisions = new Map();                      // a question's receipt -> what it asked, for the sends that name it
  const read = new Map();                           // agent key -> { at, from, same, seq }: when its question was last read, and since when it has stood
  const torn = new Set();                           // files whose last line was cut short: the next one starts on a line of its own
  const mine = [];
  let theirs = [];
  let version = 0;
  let built = null;
  let dirty = false;
  let savedAt = 0;
  let complained = '';

  const complain = (what, error) => {
    if (complained === error.message) return;
    complained = error.message;
    console.error('WARNING: the wait log could not be ' + what + ' (' + dir + '): ' + error.message);
  };
  try {
    marks = new Map(Object.entries(JSON.parse(readFileSync(heldFile, 'utf8')).marks ?? {}));
  } catch {
    // None yet, or unreadable: every state is counted from now, as a floor.
  }
  try {
    const oldest = dayOf(Date.now() - (KEPT_DAYS - 1) * DAY);
    for (const file of readdirSync(dir).filter((name) => /^\d{4}-\d\d-\d\d\.jsonl$/.test(name) && name.slice(0, 10) >= oldest).sort()) {
      const whole = readFileSync(path.join(dir, file), 'utf8');
      for (const event of parseLines(whole)) mine.push(event);
      if (whole && !whole.endsWith('\n')) torn.add(file);
    }
  } catch (error) {
    if (error.code !== 'ENOENT') complain('read', error);
  }

  function write(event) {
    const line = { at: event.at, by, ...event };
    mine.push(line);
    version += 1;
    try {
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      const file = dayOf(event.at) + '.jsonl';
      appendFileSync(path.join(dir, file), (torn.delete(file) ? '\n' : '') + JSON.stringify(line) + '\n', { mode: 0o600 });
      complained = '';
    } catch (error) {
      complain('written', error);
    }
  }

  function saveMarks(now) {
    savedAt = now;
    dirty = false;
    try {
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      const part = heldFile + '.' + process.pid + '.part';
      writeFileSync(part, JSON.stringify({ at: now, marks: Object.fromEntries(marks) }) + '\n', { mode: 0o600 });
      renameSync(part, heldFile);
    } catch (error) {
      complain('written', error);
    }
  }

  const split = (key) => {
    const at = key.indexOf('/');
    return { m: key.slice(0, at), p: key.slice(at + 1) };
  };
  const finish = (key, mark, to, now) => write({ at: now, t: 'end', ...split(key), seq: mark.seq, to, seen: mark.seen });

  return {
    // The state-change point: an agent as just seen. mark is the bridge's own { status, seq,
    // since, approx } for it, first when this is its first sight of that agent since it
    // started; a state that was already running then gets its time back.
    saw(key, mark, first, agent, now) {
      const before = marks.get(key);
      const still = before && before.status === mark.status && before.seq === mark.seq;
      if (still && first) {
        mark.since = before.since;
        mark.approx = before.approx;
      }
      if (before?.status === 'blocked' && !still && !before.gone) finish(key, before, mark.status, now);
      if (mark.status === 'blocked' && (!still || before.gone)) {
        write({ at: now, t: 'blocked', ...split(key), seq: mark.seq, since: mark.since, approx: mark.approx, kind: agent.kind, name: agent.name, space: agent.space, folder: agent.folder });
      }
      marks.set(key, { status: mark.status, seq: mark.seq, since: mark.since, approx: mark.approx, seen: now, same: still ? before.same ?? null : null });
      if (!still || before.gone) dirty = true;
    },
    // A machine has been read: live is every agent it has. One that has gone waits no longer.
    polled(machine, live, now) {
      for (const [key, mark] of marks) {
        if (!key.startsWith(machine + '/') || live.has(key)) continue;
        if (mark.gone) {
          if (now - mark.gone > DAY) marks.delete(key);
          continue;
        }
        if (mark.status === 'blocked') finish(key, mark, 'gone', now);
        mark.gone = now;
        read.delete(key);
        dirty = true;
      }
      if (dirty || now - savedAt > SEEN_EVERY) saveMarks(now);
    },
    // Whether a waiting agent's question is due another look: it can change while Herdr's own
    // number for the state does not. Each look starts a process, and a question that has stood
    // for a while seldom changes, so the gap grows with how long it has stood: half of that,
    // from least to most.
    due(key, now, { least, most }) {
      const look = read.get(key);
      if (!look || now - look.at < Math.min(most, Math.max(least, (look.at - look.from) / 2))) return false;
      look.at = now;                                // a look that fails waits its turn again too
      return true;
    },
    // A waiting agent's question, as just read off its whole screen. Marks it with what makes
    // it the same as another (same, alone) and writes it down when it is not the last one.
    asked(agent, dialog, screen, now = Date.now()) {
      const look = read.get(agent.key);
      read.set(agent.key, { from: now, ...look, at: now });
      if (!dialog || dialog.error || screen === null) return;
      // The reader's word on what it could not read, or not all of, stands over what is seen here.
      // A question it could not read is one of no known words: written down once for the wait, and
      // the same as no other.
      const unread = dialog.sure === false;
      const command = unread ? null : commandOf(screen);
      const { same: whole, alone: apart, partly } = sameness(agent, screen);
      Object.assign(dialog, {
        same: unread ? 'unread' : whole, partly: partly || !!dialog.cut || !!dialog.more, command: command ?? undefined,
        alone: apart || unread || dialog.typing !== undefined || !!dialog.cut || !!dialog.more,
      });
      if (look?.same !== dialog.same || look?.seq !== agent.seq) read.set(agent.key, { at: now, from: now, same: dialog.same, seq: agent.seq });
      const { same, alone, question, why, wants, options, choices, revision } = dialog;
      revisions.set(revision, { key: agent.key, seq: agent.seq, same, options, choices, sends: dialog.sends });
      if (revisions.size > 400) revisions.delete(revisions.keys().next().value);
      const mark = marks.get(agent.key);
      if (!mark || mark.status !== 'blocked' || mark.seq !== agent.seq || mark.same === same) return;
      mark.same = same;
      dirty = true;
      write({ at: now, t: 'question', ...split(agent.key), seq: agent.seq, same, ...(alone && { alone }), question, ...(why && { why: cut(why, 2000) }), ...(wants && { wants: cut(wants, 8000) }), ...(command && { command: cut(command, 2000) }), options: options.map(({ key, label, detail }) => ({ key, label, ...(detail && { detail }) })), ...(choices.length && { choices }) });
    },
    // A send from a page, watched from outside: what was asked for is noted as it comes in and
    // written down with how it went when the answer goes back. Stopping a working agent is no
    // answer to a question, and is left out.
    watch(res, action, body, agent) {
      if ((action !== '/api/keys' && action !== '/api/prompt') || body?.stop === true) return;
      if (typeof body?.machine !== 'string' || body.machine.length > 40 || !PANE.test(body.pane ?? '')) return;
      const key = body.machine + '/' + body.pane;
      const mark = marks.get(key);
      if (action === '/api/prompt' && mark?.status !== 'blocked') return;
      const at = Date.now();
      const asked = typeof body.revision === 'string' ? revisions.get(body.revision) : null;
      const pressed = action === '/api/keys' ? cut(String(body.keys?.[0] ?? ''), 12) : 'reply';
      const label = asked?.options.find((item) => item.key === pressed)?.label ?? (pressed === 'enter' ? asked?.sends?.label ?? asked?.choices.find((item) => item.on)?.label : null) ?? '';
      const end = res.end;
      res.end = (...args) => {
        let said = {};
        try {
          said = JSON.parse(args[0]);
        } catch {
          // Not an answer in words; its number says enough.
        }
        const status = res.statusCode;
        write({
          at, t: 'answer', m: body.machine, p: body.pane, seq: asked?.seq ?? (Number.isFinite(body.seq) ? body.seq : mark?.seq ?? agent?.seq ?? 0), same: asked?.same ?? null,
          key: pressed, label, via: body.via === 'desk' ? 'desk' : 'window', ...(Number.isInteger(body.group) && body.group > 1 && body.group < 1000 && { group: body.group }),
          result: status === 200 ? 'sent' : status >= 500 ? 'failed' : 'refused', took: Date.now() - at,
          ...(status !== 200 && { status, code: cut(said.code, 40) || null, error: cut(said.error, 300) }),
        });
        return end.apply(res, args);
      };
    },
    // The other bridges' lines, whole each time.
    hear(events) {
      theirs = events;
      version += 1;
    },
    book() {
      if (built?.version !== version) built = { version, ...rebuild([...mine, ...theirs]) };
      return built;
    },
    version: () => version,
    // Today's figures as the page shows them, rounded so that they change a few times an hour.
    today(now = Date.now()) {
      const { waits, strays } = this.book();
      return rounded(figures({ waits: lately(waits, marks), strays }, midnight(now), now));
    },
    flush: () => saveMarks(Date.now()),
  };
}

// ---- the other bridges' logs ----
// Each reads the week's files of the others over ssh, only what is new since it last looked. The
// read rides behind one the bridge makes anyway (that machine's pairings, readTold in
// bridge/server.mjs), so it starts no process of its own here. What it adds to that command holds
// nothing but days and numbers, and a day that is over is asked for only until it is read whole.
export function createHearing(waits) {
  const kept = new Map();                           // machine id -> { files: day -> { at, events, whole }, next, asked }
  const command = (files, now) => 'cd ~/.config/herdr-world/waits 2>/dev/null || exit 0; ' + Array.from({ length: KEPT_DAYS }, (_, i) => dayOf(now - i * DAY))
    .filter((day) => !files.get(day)?.whole)
    .map((day) => 'printf "\\n#%s\\n" ' + day + '; tail -c +' + ((files.get(day)?.at ?? 0) + 1) + ' ' + day + '.jsonl 2>/dev/null | head -c ' + PIECE).join('; ') + '; true';
  return {
    command,
    // What to run for a read: the command it rides behind alone, and every so often (ms) with the log's.
    behind(id, first, every, now = Date.now()) {
      if (!kept.has(id)) kept.set(id, { files: new Map(), next: 0, asked: 0 });
      const item = kept.get(id);
      item.asked = 0;
      if (now < item.next) return first;
      item.next = now + every;
      item.asked = now;
      return first + ' && ( ' + command(item.files, now) + ' )';   // in a shell of its own: the one it is asked of may be kept open (bridge/far.mjs)
    },
    // What came back: the log's part is kept, and the rest given back.
    take(id, text) {
      const [rest, ...parts] = text.split(/\n#(?=\d{4}-\d\d-\d\d\n)/);
      const item = kept.get(id);
      if (!item?.asked) return rest;
      let fresh = false;
      for (const part of parts) {
        const day = part.slice(0, 10);
        const said = part.slice(11);
        // Up to the last whole line: one still being written is read next time.
        const lines = said.slice(0, said.lastIndexOf('\n') + 1);
        const file = item.files.get(day) ?? { at: 0, events: [], whole: false };
        if (lines) {
          file.at += Buffer.byteLength(lines);
          file.events.push(...parseLines(lines));
          fresh = true;
        }
        // Over for ten minutes, and no whole line more in it.
        file.whole = !lines && day < dayOf(item.asked - 10 * 60000);
        item.files.set(day, file);
      }
      const oldest = dayOf(item.asked - (KEPT_DAYS - 1) * DAY);
      for (const day of item.files.keys()) if (day < oldest) item.files.delete(day);
      if (fresh) waits.hear([...kept.values()].flatMap((other) => [...other.files.values()].flatMap((file) => file.events)));
      return rest;
    },
  };
}

// ---- the command line ----
// Every log in the folders given, each a keep folder or its waits/ itself, as waits: with none
// given, this machine's own. An open wait gets the time it was last seen from what a bridge keeps
// beside its log.
export function readBook(given = []) {
  const home = process.env.HERDR_WORLD_KEEP || path.join(process.env.HOME ?? '', '.config', 'herdr-world');
  const folders = (given.length ? given : [home]).map((folder) => (existsSync(path.join(folder, 'waits')) ? path.join(folder, 'waits') : folder));
  const events = folders.flatMap((folder) => readdirSync(folder).filter((name) => name.endsWith('.jsonl')).sort().flatMap((name) => parseLines(readFileSync(path.join(folder, name), 'utf8'))));
  const book = rebuild(events);
  for (const folder of folders) for (const name of readdirSync(folder).filter((file) => /^held-.*\.json$/.test(file))) {
    try {
      book.waits = lately(book.waits, new Map(Object.entries(JSON.parse(readFileSync(path.join(folder, name), 'utf8')).marks ?? {})));
    } catch {
      // Unreadable: the log's own times stand.
    }
  }
  return book;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const day = args.includes('--day') ? args[args.indexOf('--day') + 1] : null;
  const book = readBook(args.filter((arg, i) => !arg.startsWith('--') && args[i - 1] !== '--day'));
  const start = day ? new Date(day + 'T00:00:00').getTime() : midnight(Date.now());
  const sums = figures(book, start, day ? new Date(start).setHours(24, 0, 0, 0) : Date.now());
  if (json) console.log(JSON.stringify({ ...book, figures: sums }, null, 2));
  else {
    for (const wait of book.waits) {
      const mins = wait.answered === null ? (wait.end ? (wait.unsure ? 'ended unseen' : 'closed') : 'still waiting') : ((wait.answered - wait.since) / 60000).toFixed(1) + ' min, ' + wait.via;
      console.log(new Date(wait.since).toLocaleString() + '  ' + wait.id + '  ' + (wait.approx ? 'over ' : '') + mins + '  ' + wait.questions.length + ' question(s)  ' + (wait.questions.at(-1)?.question ?? ''));
    }
    console.log(JSON.stringify(sums));
  }
}
