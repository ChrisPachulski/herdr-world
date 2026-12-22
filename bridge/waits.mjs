// The log of waits: every time an agent stopped for the owner, every question it asked while
// it stood there, every answer this bridge's page sent, and when it went on. Herdr reports no
// times, and what the bridge held in memory was gone at a restart, so nothing could say how
// long agents wait. This is kept on disk, one file a day, in `waits/` in the keep folder:
//
//   {"t":"wait","id":"studio/w3:p1#412","at":…,"machine":"studio","pane":"w3:p1","seq":412,…}
//   {"t":"ask","id":…,"at":…,"q":"<question key>","question":"…","options":[["1","Yes"],…],"wants":"…"}
//   {"t":"answer","id":…,"at":…,"key":"1","label":"Yes","via":"desk","group":3,"q":…}
//   {"t":"refused","id":…,"at":…,"via":"window"}        the bridge refused an answer: the question had changed
//   {"t":"advice","id":…,"at":…,"q":…,"key":"1","reason":"…"}  a suggested answer, when those are on
//   {"t":"end","id":…,"at":…,"to":"working"}            `to` is the state it went to, or "gone"
//   {"t":"rule","at":…,"machine":…,"folder":…,"rule":"Bash(npm test)","file":"…"}  a standing rule written
//   {"t":"reply","at":…,"machine":…,"pane":…,"chars":120}  a typed reply (its length only)
//
// A wait is one stretch of one pane in Herdr's `blocked` state: its id is the machine, the
// pane and Herdr's number for that change of state, which every bridge in the fleet sees alike.
// Each bridge writes what it sees itself, under its own name (`by`). Several bridges see the
// same pane, so the same wait stands in several logs; `fold` reads any number of logs as one
// and counts each wait once. A time is when a bridge's poll first saw the change, so it is late
// by up to that bridge's poll interval; of several sightings the earliest stands.
//
// The files are the owner's alone (0700 folder, 0600 files) and are cleared out after KEEP_DAYS.
import { appendFileSync, chmodSync, mkdirSync, readFileSync, readdirSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { figures, dayStart } from '../world/figures.js';
import { questionKey } from '../world/queue.js';

export const WAITS = 'waits';                       // the folder, inside the keep folder
export const KEEP_DAYS = 35;                        // five weeks: enough to set one week against another, and the one before
export const SLACK = 90000;                         // ms two bridges' sightings of one change may lie apart: the slowest poll, and some
const DAY_FILE = /^(\d{4}-\d{2}-\d{2})\.jsonl$/;
const KINDS = new Set(['wait', 'ask', 'answer', 'refused', 'advice', 'end', 'rule', 'reply']);

// The local day a time falls in, as its file is named: 2026-12-22.
export function dayOf(ms) {
  const date = new Date(ms);
  const two = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

// The last `count` days up to the one `now` falls in, newest first.
export function daysBack(now, count) {
  const date = new Date(now);
  return Array.from({ length: count }, (_, i) => dayOf(new Date(date.getFullYear(), date.getMonth(), date.getDate() - i, 12).getTime()));
}

export function waitId(machine, pane, seq) {
  return `${machine}/${pane}#${seq ?? 0}`;
}

// A question's key as the log keeps it: short, and the same on every bridge.
export function shortKey(key) {
  return key ? createHash('sha256').update(key).digest('hex').slice(0, 16) : '';
}

// The events in a log's text. A line that does not parse, as the last line of a file a bridge
// was stopped in the middle of writing, is left out; so is anything that is not an event.
export function parseLines(text) {
  const events = [];
  for (const line of String(text ?? '').split('\n')) {
    if (!line.trim()) continue;
    try {
      const event = JSON.parse(line);
      if (event && KINDS.has(event.t) && Number.isFinite(event.at)) events.push(event);
    } catch {
      // half a line: the bridge was stopped while writing it
    }
  }
  return events;
}

// Every event kept in `dir` for the given days, oldest first.
export function readDays(dir, days) {
  const events = [];
  for (const day of [...days].sort()) {
    try {
      events.push(...parseLines(readFileSync(path.join(dir, `${day}.jsonl`), 'utf8')));
    } catch {
      // no file for that day: nothing waited, or the bridge was not running
    }
  }
  return events;
}

// Add one event to its day's file. The folder and the file are the owner's alone.
export function appendEvent(dir, event) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  appendFileSync(path.join(dir, `${dayOf(event.at)}.jsonl`), `${JSON.stringify(event)}\n`, { mode: 0o600 });
}

// Shut the log to other accounts, as lockDown does the bridge's other files: an older bridge,
// or a careless copy, may have left it open.
export function lockLog(dir) {
  try {
    chmodSync(dir, 0o700);
    for (const name of readdirSync(dir)) if (DAY_FILE.test(name)) chmodSync(path.join(dir, name), 0o600);
  } catch {
    // no log yet
  }
}

// Clear out the day files older than `keep` days. Only files named as a day's log are touched.
export function pruneDays(dir, now, keep = KEEP_DAYS) {
  const oldest = daysBack(now, keep).pop();
  const removed = [];
  let names = [];
  try {
    names = readdirSync(dir);
  } catch {
    return removed;                                  // no log yet
  }
  for (const name of names) {
    const day = name.match(DAY_FILE)?.[1];
    if (!day || day >= oldest) continue;
    try {
      unlinkSync(path.join(dir, name));
      removed.push(name);
    } catch {
      // gone already, or not ours to remove
    }
  }
  return removed;
}

// One bridge's events as waits, in the order they began. Each is { id, machine, pane, seq,
// start, floor, end, endFloor, to, asks, answers, refused, advice } and what the pane was
// (name, kind, folder, cwd, space, spaceName). `floor` is true when the bridge was not watching
// when the wait began, `endFloor` when it was not watching when it ended.
function foldOne(events) {
  const waits = [];
  const open = new Map();
  const last = new Map();                           // id -> the wait that last had it
  const at = (event) => open.get(event.id) ?? (last.get(event.id)?.end + SLACK >= event.at ? last.get(event.id) : null);
  events.map((event, i) => [event, i]).sort(([a, i], [b, j]) => a.at - b.at || i - j).forEach(([event]) => {
    if (event.t === 'wait') {
      if (open.has(event.id)) return;               // told twice: the first telling stands
      const wait = {
        id: event.id, machine: event.machine, pane: event.pane, seq: event.seq ?? 0, by: event.by ?? '',
        start: event.at, floor: Boolean(event.floor), end: null, endFloor: false, to: null,
        name: event.name ?? '', kind: event.kind ?? '', folder: event.folder ?? '', cwd: event.cwd ?? '', space: event.space ?? '', spaceName: event.spaceName ?? '',
        asks: [], answers: [], refused: 0, advice: [],
      };
      waits.push(wait);
      open.set(event.id, wait);
      last.set(event.id, wait);
    } else if (event.t === 'end') {
      const wait = open.get(event.id);
      if (!wait) return;
      wait.end = Math.max(event.at, wait.start);
      wait.endFloor = Boolean(event.floor);
      wait.to = event.to ?? null;
      open.delete(event.id);
    } else if (event.t === 'ask') {
      const wait = at(event);
      if (wait && wait.asks.at(-1)?.q !== event.q) wait.asks.push({ at: event.at, q: event.q, question: event.question ?? '', options: event.options ?? [], choices: event.choices ?? [], wants: event.wants ?? '', why: event.why ?? '' });
    } else if (event.t === 'answer') {
      at(event)?.answers.push({ at: event.at, key: event.key, label: event.label ?? '', via: event.via === 'desk' ? 'desk' : 'window', group: event.group ?? 1, q: event.q ?? '' });
    } else if (event.t === 'refused') {
      const wait = at(event);
      if (wait) wait.refused += 1;
    } else if (event.t === 'advice') {
      at(event)?.advice.push({ at: event.at, q: event.q ?? '', key: event.key ?? '', reason: event.reason ?? '' });
    }
  });
  return waits;
}

// Who answered a wait: this fleet's page ('desk' or 'window', as its last answer was sent), or
// nobody the logs know of ('elsewhere': the terminal itself, or a page whose log was not read),
// or nobody at all ('gone': its pane closed). Null while it is open.
function howOf(wait) {
  if (wait.end === null) return null;
  const answer = wait.answers.at(-1);
  if (answer) return answer.via;
  return wait.to === 'gone' ? 'gone' : 'elsewhere';
}

// Any number of bridges' events as one list of waits, each counted once, in the order they
// began. Two bridges' sightings are the same wait when they carry the same id and their times
// overlap, give or take SLACK. Of the sightings of one wait the earliest start and the earliest
// end stand, since a bridge can only see a change late; a start is a floor when the sighting it
// came from is one. Its questions, answers, refusals and advice are everything any bridge wrote.
// Herdr starts its numbers again when it is restarted, so the same id far apart in time is
// another wait.
export function fold(events) {
  const byBridge = new Map();
  for (const event of events) {
    const by = event.by ?? '';
    if (!byBridge.has(by)) byBridge.set(by, []);
    byBridge.get(by).push(event);
  }
  const groups = new Map();                         // id -> merged waits, each with the bridges that saw it
  for (const [by, list] of byBridge) {
    for (const wait of foldOne(list)) {
      if (!groups.has(wait.id)) groups.set(wait.id, []);
      const same = groups.get(wait.id).find((other) => !other.seen.has(by)
        && wait.start <= (other.end ?? Infinity) + SLACK && (wait.end ?? Infinity) + SLACK >= other.start);
      if (!same) {
        groups.get(wait.id).push({ ...wait, seen: new Set([by]) });
        continue;
      }
      same.seen.add(by);
      if (wait.start < same.start || (wait.start === same.start && !wait.floor)) {
        Object.assign(same, { start: wait.start, floor: wait.floor, name: wait.name || same.name, kind: wait.kind || same.kind, folder: wait.folder || same.folder, cwd: wait.cwd || same.cwd, space: wait.space || same.space, spaceName: wait.spaceName || same.spaceName });
      }
      if (wait.end !== null && (same.end === null || wait.end < same.end)) Object.assign(same, { end: wait.end, endFloor: wait.endFloor, to: wait.to });
      same.asks.push(...wait.asks);
      same.answers.push(...wait.answers);
      same.advice.push(...wait.advice);
      same.refused += wait.refused;
    }
  }
  const once = (list, key) => {
    const seen = new Set();
    return list.sort((a, b) => a.at - b.at).filter((item) => !seen.has(key(item)) && seen.add(key(item)));
  };
  return [...groups.values()].flat().map(({ seen, by, ...wait }) => {
    // The same question read by two bridges is one question; a question that came back after
    // another (A, B, A) is kept each time it came.
    const asks = wait.asks.sort((a, b) => a.at - b.at).filter((ask, i, list) => i === 0 || list[i - 1].q !== ask.q);
    const merged = { ...wait, seenBy: [...seen].sort(), asks, answers: once(wait.answers, (item) => `${item.at}:${item.key}`), advice: once(wait.advice, (item) => `${item.q}:${item.key}`) };
    return { ...merged, how: howOf(merged) };
  }).sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
}

// The log as one bridge keeps it while it runs. `dir` is its folder, `by` the name this bridge
// writes under, `days` how far back it reads (its own files, and the other bridges' it is told).
export function createLedger({ dir, by, now = Date.now, days = 8, write = appendEvent, warn = console.error }) {
  let own = readDays(dir, daysBack(now(), days));
  const theirs = new Map();                         // another bridge's machine id -> its events
  const open = new Map();                           // id -> { start, floor, q, machine }: the waits this bridge has open
  for (const wait of foldOne(own)) if (wait.end === null) open.set(wait.id, { start: wait.start, floor: wait.floor, q: wait.asks.at(-1)?.q ?? '', machine: wait.machine });
  let version = 0;
  let folded = null;
  let byId = { version: -1, known: new Map() };      // the latest wait under each id, for the same
  let records = { version: -1, known: new Map() };   // each question's record, worked out once for each state of the log
  let failing = false;
  function add(event) {
    const full = { ...event, by };
    own.push(full);
    version += 1;
    try {
      write(dir, full);
      failing = false;
    } catch (error) {
      if (!failing) warn(`WARNING: the log of waits could not be written in ${dir}: ${error.message}`);
      failing = true;                                // say it once, and carry on in memory
    }
  }
  function waits() {
    if (folded?.version !== version) folded = { version, list: fold([...own, ...[...theirs.values()].flat()]) };
    return folded.list;
  }
  return {
    dir,
    // The wait this bridge already has open under `id`, from before a restart or not: when it
    // began, and whether that is a floor. Null when the log has none.
    known: (id) => open.get(id) ?? null,
    // A pane was seen waiting. `floor` when the bridge cannot say it only just began.
    began(id, pane, at, floor) {
      if (open.has(id)) return;
      open.set(id, { start: at, floor: Boolean(floor), q: '', machine: pane.machine });
      add({ t: 'wait', id, at, ...(floor ? { floor: true } : {}), ...pane });
    },
    // Its question was read. Written once for each question it asks: the same dialog read again,
    // or its pointer moved, is not another question. Gives the question's short key.
    asked(id, kind, dialog, where, at) {
      const wait = open.get(id);
      const q = shortKey(questionKey(kind, dialog, where));
      if (!wait || !q || wait.q === q) return q;
      wait.q = q;
      add({
        t: 'ask', id, at, q, question: dialog.question,
        options: (dialog.options ?? []).map((option) => [option.key, option.label]),
        ...(dialog.choices?.length ? { choices: dialog.choices.map((choice) => choice.label) } : {}),
        ...(dialog.wants ? { wants: String(dialog.wants).slice(0, 4000) } : {}),
        ...(dialog.why ? { why: String(dialog.why).slice(0, 600) } : {}),
      });
      return q;
    },
    answered(id, { key, label, via, group }, at) {
      if (open.has(id)) add({ t: 'answer', id, at, key, label, via, ...(group > 1 ? { group } : {}), q: open.get(id).q });
    },
    refused(id, via, at) {
      if (open.has(id)) add({ t: 'refused', id, at, via });
    },
    advised(id, q, key, reason, at) {
      if (open.has(id)) add({ t: 'advice', id, at, q, key, reason });
    },
    ended(id, to, at, floor = false) {
      if (!open.has(id)) return;
      open.delete(id);
      add({ t: 'end', id, at, to, ...(floor ? { floor: true } : {}) });
    },
    // After a machine's first reading since the bridge started: the waits the log has open on it
    // that are no longer there ended while nobody was watching, so their end is a floor.
    settle(machine, live, at) {
      for (const [id, wait] of [...open]) {
        if (wait.machine !== machine || live.has(id)) continue;
        open.delete(id);
        add({ t: 'end', id, at, to: 'unseen', floor: true });
      }
    },
    note: (event) => add(event),
    // What another bridge has written, read from its machine: the whole of it replaces what was
    // read of it before.
    setTheirs(machine, events) {
      theirs.set(machine, events.filter((event) => event.by !== by));
      version += 1;
    },
    waits,
    // What the page is told: the waits that ended today, each [start, end, how, floor], for it to
    // add the open ones to; and the figures of yesterday and of the seven days before today.
    picture(at = now()) {
      const from = dayStart(at);
      const list = waits();
      const day = (wait) => wait.end !== null && wait.end >= from;
      return {
        day: dayOf(at),
        ended: list.filter(day).map((wait) => [wait.start, wait.end, wait.how, wait.floor ? 1 : 0]),
        refused: list.filter((wait) => wait.start >= from).reduce((sum, wait) => sum + wait.refused, 0),
        yesterday: figures(list, { from: dayStart(from - 43200000), to: from, now: at }),
        week: figures(list, { from: dayStart(from - 7 * 86400000 + 43200000), to: from, now: at }),
      };
    },
    // How the owner has answered a question before, by its short key: { asked, answers: [[key,
    // label, times]] } most often first, from every log this bridge has read.
    record(q) {
      if (!q) return null;
      if (records.version !== version) records = { version, known: new Map() };
      if (!records.known.has(q)) records.known.set(q, recordOf(q));
      return records.known.get(q);
    },
    // The suggestion any bridge wrote for a wait's question `q`, or null: the machine's own bridge
    // may have asked for one where this bridge may not.
    adviceFor(id, q) {
      if (!q) return null;
      if (byId.version !== version) byId = { version, known: new Map(waits().map((wait) => [wait.id, wait])) };
      return byId.known.get(id)?.advice.findLast((item) => item.q === q) ?? null;
    },
    // Once a day: clear out old files, and let go of what is older than this bridge reads back.
    prune(at = now()) {
      const oldest = dayStart(at) - days * 86400000;
      own = own.filter((event) => event.at >= oldest || open.has(event.id));
      version += 1;
      return pruneDays(dir, at);
    },
  };
  function recordOf(q) {
    const counts = new Map();
    let asked = 0;
    for (const wait of waits()) {
      if (!wait.asks.some((ask) => ask.q === q)) continue;
      asked += 1;
      for (const answer of wait.answers) {
        if (answer.q !== q || ['up', 'down'].includes(answer.key)) continue;
        const key = `${answer.key}\n${answer.label}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    const answers = [...counts].map(([key, times]) => [...key.split('\n'), times]).sort((a, b) => b[2] - a[2]);
    return answers.length ? { asked, answers } : null;
  }
}

// The command that prints another bridge's log for the given days, for ssh. Only day names made
// by daysBack go into it.
export function theirsCommand(days) {
  const safe = days.filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day)).sort();
  return `cd ~/.config/herdr-world/${WAITS} 2>/dev/null && cat ${safe.map((day) => `${day}.jsonl`).join(' ')} 2>/dev/null; true`;
}
