// The live line to one machine's Herdr.
//
// Herdr has a socket of its own beside the `herdr` command: one line of JSON asks, one line
// answers, and `events.subscribe` keeps the connection open and sends a line for every change
// (https://herdr.dev/docs/socket-api, in Herdr since 0.6 and checked here against 0.9.5). So
// in place of starting `herdr api snapshot` every two to four seconds, the bridge keeps one
// subscription open per machine and hears of a change when it happens.
//
// What comes over the subscription is only ever used as a signal that something changed. On
// each one the bridge reads the machine's whole picture again over the same socket, as Herdr's
// own notes on the stream say a client must: an event and a snapshot have no order between
// them, and some changes (a pane's new label, in 0.9.5) send no event at all. For those, and
// so the line should not show a machine older than polling would, the picture is also read on a
// steady beat whether or not anything was heard (under heavy load it still can: PRODUCT.md). Both reads cost a connection, not a program.
//
// A line is `live` only while that beat is answered in time. The moment it is not (the far
// side asleep, ssh stalled, Herdr restarting, half a message) the line says so and the bridge
// goes back to polling that machine exactly as before, while the line tries again in the
// background. The page is told nothing of this; it sees one picture either way.
//
// How the socket is reached is the `way`: this machine's own socket (createLocalWay below),
// or another machine's through ssh (bridge/far.mjs).
import net from 'node:net';

// The changes that need no pane named. Every one of these is accepted by Herdr 0.9.5, and
// by its documents has been since 0.8.
export const LIFECYCLE = [
  'workspace.created', 'workspace.updated', 'workspace.renamed', 'workspace.moved', 'workspace.closed', 'workspace.focused',
  'tab.created', 'tab.closed', 'tab.renamed', 'tab.moved', 'tab.focused',
  'pane.created', 'pane.closed', 'pane.updated', 'pane.focused', 'pane.moved', 'pane.exited', 'pane.agent_detected',
];
// The ones Herdr 0.7 already had. A Herdr that turns the full list down as unknown is asked
// for these; what they do not announce, the beat still shows.
export const LIFECYCLE_EARLY = [
  'workspace.created', 'workspace.updated', 'workspace.renamed', 'workspace.closed', 'workspace.focused',
  'tab.created', 'pane.created', 'pane.closed', 'pane.focused', 'pane.moved', 'pane.exited', 'pane.agent_detected',
];
const FIRST_RETRY = 250;                            // ms before the first try at a line that fell
const MAX_RETRY = 300000;                           // ms between tries at a line that stays down
const MAX_RETRY_NEW = 600000;                       // the same for a line that has never yet carried its machine
const STEADY = 60000;                               // ms a line must have stood for its next fall to count as a first one
const START_DEADLINE = 10000;                       // ms a new line may take over each of its first steps
const READ_DEADLINE = 10000;                        // ms a read of a pane's screen may take, as the command's
const LONGEST = 64 * 1024 * 1024;                   // bytes one line may run to before the far side is taken for broken
const NUDGES = 6;                                   // times a fallen line may be hurried by polls that got through
const DEAF_AFTER = 400;                             // ms an agent's change may stand unannounced before the subscription is taken for deaf

// What is asked of Herdr to hear of every change: the lifecycle of spaces, tabs and panes, and
// each pane's agent state, which Herdr only gives for panes named one by one.
export function subscribeRequest(panes, kinds = LIFECYCLE) {
  return {
    id: 'herdr-world:events',
    method: 'events.subscribe',
    params: { subscriptions: [...kinds.map((type) => ({ type })), ...panes.map((pane_id) => ({ type: 'pane.agent_status_changed', pane_id }))] },
  };
}

// Each agent's state and the number Herdr gave its last change, to tell a picture in which an
// agent moved from one in which only something else did.
export function agentsOf(snapshot) {
  return (snapshot?.agents ?? []).map((agent) => `${agent.pane_id}:${agent.agent_status}:${agent.state_change_seq ?? 0}`).sort().join(' ');
}

// A snapshot's panes, in an order that does not depend on Herdr's, to tell when the
// subscription no longer names them all.
export function panesOf(snapshot) {
  return (snapshot?.panes ?? []).map((pane) => pane.pane_id).filter((id) => typeof id === 'string').sort();
}

// One connection as lines of text: what comes in is cut at each newline, and what is left
// when the connection ends, half a message, is never handed on.
export function wire(input, output, shut) {
  let buffer = '';
  let over = false;
  let onLine = () => {};
  let onClose = () => {};
  const close = (why) => {
    if (over) return;
    over = true;
    onClose(why);
  };
  input.setEncoding('utf8');
  input.on('data', (chunk) => {
    if (over) return;
    buffer += chunk;
    for (let at = buffer.indexOf('\n'); at >= 0 && !over; at = buffer.indexOf('\n')) {
      const line = buffer.slice(0, at);
      buffer = buffer.slice(at + 1);
      if (line.trim()) onLine(line);
    }
    if (buffer.length > LONGEST) {
      close('a line with no end');
      shut();
    }
  });
  input.on('end', () => close(buffer ? 'half a message' : 'closed'));
  input.on('close', () => close(buffer ? 'half a message' : 'closed'));
  input.on('error', (error) => close(error.code || error.message));
  if (output !== input) output.on('error', (error) => close(error.code || error.message));
  return {
    send(text) {
      if (!over) output.write(`${text}\n`);
    },
    lines(fn) {
      onLine = fn;
    },
    closed(fn) {
      onClose = fn;
    },
    end() {
      over = true;
      shut();
    },
  };
}

// A connection to a socket file, as lines.
export function dial(file) {
  const socket = net.connect(file);
  return wire(socket, socket, () => socket.destroy());
}

// Ask Herdr one thing on a connection of its own, as its socket takes them: one question, one
// answer, and Herdr hangs up. Gives the answering line as it came.
export function ask(connect, method, params, deadline) {
  return new Promise((resolve, reject) => {
    let conn = null;
    let done = false;
    const finish = (settle, value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try {
        conn?.end();
      } catch {
        // Already gone.
      }
      settle(value);
    };
    const timer = setTimeout(() => finish(reject, Object.assign(new Error(`no answer in ${deadline} ms`), { quiet: true })), deadline);
    try {
      conn = connect();
    } catch (error) {
      finish(reject, error);
      return;
    }
    conn.lines((line) => finish(resolve, line));
    conn.closed((why) => finish(reject, Object.assign(new Error(why === 'closed' ? 'closed before answering' : why), { soft: why === 'half a message' })));
    conn.send(JSON.stringify({ id: 'herdr-world', method, params }));
  });
}

// What an answering line holds, or an error with Herdr's own words and code.
export function answerOf(line) {
  let said;
  try {
    said = JSON.parse(line);
  } catch {
    throw Object.assign(new Error('half a message'), { soft: true });
  }
  if (said?.error || !said?.result) throw Object.assign(new Error(said?.error?.message || 'an answer with nothing in it'), { code: said?.error?.code });
  return said.result;
}

// The line itself.
//
// `way` reaches the machine's Herdr: `ready(deadline)` makes sure it can be reached,
// `connect()` gives a new connection as lines, `reads` says whether a pane's screen can be
// asked for over it, `snapshot(deadline)`, where the way has one of its own, gives the
// picture in place of asking on a connection, `quiet` marks a way with no stream of changes
// (it lives on the beat alone), and `failed(error)` tells the way a try came to nothing.
// `pace()` gives `{ every, deadline }`: how often the picture is read whatever happens, and how
// long one read may take before the line is given up for now. `onSnapshot(snapshot, about)` is
// given every picture, `about.changed` false when it is letter for letter the one before and
// `about.asked` when it was asked for, and
// `onState('live' | 'down', why)` each time the line starts or stops carrying the machine.
export function createLine({ name, way, pace, onSnapshot, onState = () => {}, clock = Date.now }) {
  let state = 'off';                                // off | starting | live | down
  let events = null;                                // the subscription's connection
  let subscribed = null;                            // the panes it names, joined, or null with none open
  let flying = false;                               // a read of the picture is on its way
  let dirty = false;                                // something changed since that read began
  let takes = 0;                                    // reads begun
  let waiters = [];                                 // who waits for a read begun after they asked
  let beat = null;
  let again = null;
  let wait = FIRST_RETRY;
  let generation = 0;                               // goes up each time the line falls or stops: late answers know they are late
  let lastRaw = null;
  let lastAgents = null;
  let deaf = null;
  let heardAt = 0;                                  // events heard when the last read began
  let carried = false;                              // the line has been live at least once
  let nudges = 0;                                   // times it was hurried since it last stood steady
  let lastGood = 0;
  let since = 0;
  let reason = 'not started';
  let kinds = LIFECYCLE;                            // the lifecycle changes asked for
  const stats = { snapshots: 0, unchanged: 0, events: 0, falls: 0, tries: 0, renewals: 0 };
  const trips = [];                                 // ms each of the last reads of the picture took, there and back

  const snapshotRaw = (deadline) => (way.snapshot ? way.snapshot(deadline) : ask(() => way.connect(), 'session.snapshot', {}, deadline));

  function settle(upTo, value) {
    const due = waiters.filter((waiter) => waiter.need <= upTo);
    waiters = waiters.filter((waiter) => waiter.need > upTo);
    for (const waiter of due) waiter.resolve(value);
  }

  // Open a subscription naming `panes`. Gives its connection once Herdr has said it started.
  function subscribe(panes, deadline) {
    return new Promise((resolve, reject) => {
      let started = false;
      let conn = null;
      const timer = setTimeout(() => {
        conn?.end();
        reject(Object.assign(new Error(`no answer to the subscription in ${deadline} ms`), { quiet: true }));
      }, deadline);
      try {
        conn = way.connect();
      } catch (error) {
        clearTimeout(timer);
        reject(error);
        return;
      }
      conn.lines((line) => {
        let said = null;
        try {
          said = JSON.parse(line);
        } catch {
          // A line that is not whole: nothing after it on this connection can be trusted.
        }
        if (!started) {
          clearTimeout(timer);
          if (said?.result?.type === 'subscription_started') {
            started = true;
            resolve(conn);
            return;
          }
          conn.end();
          // An older Herdr that does not know one of the changes asked for is asked for fewer next time.
          const unknown = said?.error?.code === 'invalid_request' && kinds === LIFECYCLE;
          if (unknown) kinds = LIFECYCLE_EARLY;
          reject(Object.assign(new Error(said?.error?.message || 'the subscription was not taken'), { code: said?.error?.code, soft: !said || unknown || said.error?.code === 'pane_not_found' }));
          return;
        }
        if (!said) broke(conn, 'half a message', true);
        else if (said.error) broke(conn, said.error.code === 'events_lost' ? 'Herdr sent changes faster than they were read' : said.error.message || 'the event stream reported an error', true);
        else {
          stats.events += 1;
          kick();
        }
      });
      conn.closed((why) => {
        clearTimeout(timer);
        if (!started) reject(new Error(why === 'closed' ? 'closed before the subscription started' : why));
        else broke(conn, why === 'closed' ? 'the event stream closed' : why, why === 'half a message');
      });
      conn.send(JSON.stringify(subscribeRequest(panes, kinds)));
    });
  }

  // A subscription that is no longer the line's own may close as it likes.
  function broke(conn, why, soft = false) {
    if (conn === events) fail(Object.assign(new Error(why), { soft }));
  }

  // Read the picture once and hand it on. When it shows panes the subscription does not name,
  // or no longer shows ones it does, a new subscription is opened before the old one is let
  // go, and the picture is read once more after it, so no change falls between the two.
  async function take() {
    const mine = generation;
    const id = (takes += 1);
    // What had been heard when the read before this one began: an event since then may be
    // the one that announced what this read shows.
    const heardBefore = heardAt;
    heardAt = stats.events;
    const asked = clock();
    const raw = await snapshotRaw(Math.max(1, pace().deadline));
    if (mine !== generation) return;
    trips.push(clock() - asked);
    if (trips.length > 200) trips.shift();
    const snapshot = answerOf(raw).snapshot;
    if (!snapshot || !Array.isArray(snapshot.agents) || !Array.isArray(snapshot.panes) || !Array.isArray(snapshot.workspaces)) throw new Error('an answer that is no snapshot');
    lastGood = clock();
    stats.snapshots += 1;
    const changed = raw !== lastRaw;
    if (!changed) stats.unchanged += 1;
    lastRaw = raw;
    onSnapshot(snapshot, { changed, at: lastGood, asked });
    settle(id, true);
    // An agent changed state and the subscription said nothing of it, neither since the read
    // before this one began nor soon after: it has gone deaf (a far side that stopped
    // mid-message and hangs, say). It is opened afresh. The picture is right either way; this
    // is about hearing the next change.
    const agents = agentsOf(snapshot);
    if (!way.quiet && lastAgents !== null && agents !== lastAgents && stats.events === heardBefore && !deaf) {
      deaf = setTimeout(() => {
        deaf = null;
        if (mine !== generation || stats.events !== heardBefore || state !== 'live') return;
        stats.renewals += 1;
        subscribed = null;
        kick();
      }, DEAF_AFTER);
      deaf.unref?.();
    }
    lastAgents = agents;
    const panes = panesOf(snapshot).join(' ');
    if (!way.quiet && panes !== subscribed) {
      const next = await subscribe(panes ? panes.split(' ') : [], Math.max(1, pace().deadline));
      if (mine !== generation) {
        next.end();
        return;
      }
      const old = events;
      events = next;
      subscribed = panes;
      old?.end();
      dirty = true;
    }
  }

  function schedule() {
    clearTimeout(beat);
    beat = setTimeout(kick, Math.max(50, pace().every));
    beat.unref?.();
  }

  function pump() {
    if (flying || state !== 'live') return;
    const mine = generation;
    dirty = false;
    flying = true;
    // A read that comes back, or fails, after the line has fallen and been tried again belongs
    // to the line that was: it must not touch the one that is.
    take().then(() => {
      if (mine !== generation) return;
      flying = false;
      if (state !== 'live') return;
      if (dirty) pump();
      else schedule();
    }, (error) => {
      if (mine !== generation) return;
      flying = false;
      fail(error);
    });
  }

  // Something changed, or may have: read the picture, now or as soon as the read in flight is back.
  function kick() {
    dirty = true;
    pump();
  }

  // Bring the line up: reach Herdr, learn its panes, subscribe, and only then read the
  // picture that counts, so nothing changes unheard between the two.
  async function attempt() {
    const mine = (generation += 1);
    state = 'starting';
    stats.tries += 1;
    try {
      await way.ready(START_DEADLINE);
      if (mine !== generation) return;
      if (!way.quiet) {
        const first = answerOf(await snapshotRaw(START_DEADLINE)).snapshot;
        const panes = panesOf(first);
        const conn = await subscribe(panes, START_DEADLINE);
        if (mine !== generation) {
          conn.end();
          return;
        }
        events = conn;
        subscribed = panes.join(' ');
      }
      flying = true;
      dirty = false;
      lastRaw = null;
      lastAgents = null;
      await take();
      if (mine !== generation) return;
      flying = false;
      state = 'live';
      since = clock();
      reason = null;
      carried = true;
      onState('live', null);
      if (dirty) pump();
      else schedule();
    } catch (error) {
      if (mine !== generation) return;
      flying = false;
      fail(error);
    }
  }

  function fail(error) {
    if (state === 'off') return;
    const was = state;
    generation += 1;
    clearTimeout(beat);
    clearTimeout(again);
    clearTimeout(deaf);
    deaf = null;
    events?.end();
    events = null;
    subscribed = null;
    flying = false;
    dirty = false;
    // A line that stood a while and fell is tried again at once, then less and less often. One
    // that falls again soon after coming up (a machine under load, whose reads keep running
    // late) goes on waiting longer each time, so it does not flap between line and polling.
    if (was === 'live' && clock() - since >= STEADY) {
      wait = FIRST_RETRY;
      nudges = 0;
    }
    state = 'down';
    reason = (error?.message || String(error)).slice(0, 300);
    since = clock();
    settle(Infinity, false);
    try {
      way.failed?.(error);
    } catch {
      // The way's own tidying must not stop the line from saying it fell.
    }
    if (was === 'live') {
      stats.falls += 1;
      onState('down', reason);
    }
    again = setTimeout(attempt, wait);
    again.unref?.();
    wait = Math.min(wait * 2, carried ? MAX_RETRY : MAX_RETRY_NEW);
  }

  return {
    name,
    start() {
      if (state !== 'off') return;
      wait = FIRST_RETRY;
      attempt();
    },
    stop() {
      generation += 1;
      state = 'off';
      reason = 'stopped';
      clearTimeout(beat);
      clearTimeout(again);
      clearTimeout(deaf);
      deaf = null;
      events?.end();
      events = null;
      subscribed = null;
      settle(Infinity, false);
      way.stop?.();
    },
    // The way reports that it is gone (its ssh ended, say): no need to wait for the beat to find out.
    lost(why) {
      if (state === 'live' || state === 'starting') fail(new Error(why));
    },
    kick() {
      if (state === 'live') kick();
    },
    // A poll of the machine has just got through while the line is down, so the machine is
    // there: the line is tried now, not when its wait is over. Only a line that has carried
    // the machine before is hurried, and only a few times until it has stood steady again, so
    // a line that cannot come up, or cannot stay up, costs no stream of tries.
    nudge() {
      if (state !== 'down' || !carried || nudges >= NUDGES) return;
      nudges += 1;
      clearTimeout(again);
      attempt();
    },
    // True once a read of the picture begun after this call has been handed on; false if the
    // line is not carrying the machine, or falls before that.
    refresh() {
      if (state !== 'live') return Promise.resolve(false);
      return new Promise((resolve) => {
        waiters.push({ need: takes + 1, resolve });
        kick();
      });
    },
    live: () => state === 'live',
    // A pane's screen as `herdr agent read <pane> --source <source> --lines <lines> [--format
    // ansi]` prints it: the same words from the same Herdr, asked over the socket, which names
    // its sources with an underscore where the command has a hyphen. Checked letter for letter
    // against the command on Herdr 0.9.5, for visible, recent and recent-unwrapped, plain and ansi.
    async read(pane, lines, source = 'visible', format = null) {
      if (state !== 'live' || !way.reads) throw new Error('no live line to read over');
      const params = { target: pane, source: source.replace(/-/g, '_'), lines, ...(format && { format }) };
      const read = answerOf(await ask(() => way.connect(), 'agent.read', params, READ_DEADLINE)).read;
      if (typeof read?.text !== 'string') throw new Error('a read with no text');
      return read.text;
    },
    // How the line is doing. `trip` is how long a read of the picture takes there and back, over
    // the last two hundred: what the wire and Herdr add to the time a change takes to show.
    info() {
      const sorted = [...trips].sort((a, b) => a - b);
      const at = (share) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * share) - 1)] : null);
      return { state, via: way.via?.() ?? 'socket', reason, since, lastGood, ...stats, trip: { median: at(0.5), p99: at(0.99), worst: at(1) } };
    },
  };
}

// The way to this machine's own Herdr: its socket file, which Herdr itself names when asked
// (`herdr status server --json`). That is asked once and kept; it is asked again only when
// nothing answers at the path kept, and then at most every `ASK_EVERY` ms, so a Herdr that is
// not running costs no stream of programs to find out.
const ASK_EVERY = 120000;
export function createLocalWay({ status, clock = Date.now }) {
  let file = null;
  let asked = 0;
  let unanswered = false;
  let why = 'Herdr did not say where its socket is';
  return {
    reads: true,
    via: () => 'socket',
    async ready() {
      if (file && !unanswered) return;
      if (asked && clock() - asked < ASK_EVERY) {
        if (file) return;                           // the path kept is tried again; asking is not due yet
        throw new Error(why);
      }
      asked = clock();
      let said = null;
      try {
        said = await status();
      } catch (error) {
        why = error.message || why;
        throw error;
      }
      const found = typeof said?.socket === 'string' && said.socket.startsWith('/') ? said.socket : null;
      file = found;
      if (!found || said.running === false) {
        why = said?.running === false ? 'Herdr is not running on this machine' : 'Herdr did not say where its socket is';
        throw new Error(why);
      }
      unanswered = false;
    },
    connect() {
      if (!file) throw new Error(why);
      return dial(file);
    },
    failed(error) {
      if (['ENOENT', 'ECONNREFUSED', 'ENOTSOCK', 'EACCES'].includes(error?.message)) unanswered = true;
    },
    stop() {},
  };
}
