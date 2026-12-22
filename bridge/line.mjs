// The line to one machine's Herdr: its own socket, kept open. Herdr's `events.subscribe` says when
// something changed, and the state itself is then read over the same socket, so nothing is
// started to look. A line only ever speeds the bridge up: whatever it cannot do, or does late, is
// done by the herdr command as before (`first`), and a line that ends is opened again.
//
// Herdr answers one request to a connection and then closes it; a subscription stays open. Both
// are lines of JSON. The socket is this machine's own, or another machine's brought here by ssh
// (bridge/far.mjs): the line cannot tell which.
import { connect } from 'node:net';

// What changes the picture. `pane.agent_status_changed` is asked for pane by pane, as Herdr wants
// it; the rest covers panes, tabs and spaces that come, go, move or are renamed.
export const KINDS = [
  'workspace.created', 'workspace.updated', 'workspace.renamed', 'workspace.moved', 'workspace.closed',
  'tab.created', 'tab.closed', 'tab.renamed', 'tab.moved',
  'pane.created', 'pane.updated', 'pane.closed', 'pane.focused', 'pane.moved', 'pane.exited', 'pane.agent_detected',
];
// News that cannot wait: an agent changed state, or a pane came or went.
const URGENT = /^pane[._](?:agent_status_changed|agent_detected|created|closed|exited|moved)$/;
const ACK_WAIT = 5000;                              // ms Herdr may take to accept a subscription
const REFUSED = 300000;                             // ms before a Herdr that takes no subscription is asked for one again
const SETTLED = 30000;                              // ms a line must last for its next end to be retried at once
export const PATIENCE = { least: 1000, most: 5000 };  // ms a read may take before the herdr command is started beside it

// The herdr commands that only read, as requests on the socket, each with what the command would
// have printed for the answer. Null for any other command: those are always run.
export function asRequest(args) {
  const [group, command, target, ...rest] = args;
  if (group === 'api' && command === 'snapshot' && args.length === 2) return { method: 'session.snapshot', params: {}, print: (text) => text };
  if (group !== 'agent' || command !== 'read' || !target) return null;
  const params = { target };
  for (let i = 0; i < rest.length; i += 2) {
    if (rest[i] === '--source') params.source = rest[i + 1].replaceAll('-', '_');
    else if (rest[i] === '--lines') params.lines = Number(rest[i + 1]);
    else if (rest[i] === '--format') params.format = rest[i + 1];
    else return null;
  }
  return params.source ? { method: 'agent.read', params, print: (text) => JSON.parse(text).result.read.text } : null;
}

// One request on a connection of its own. Gives the answer's line; fails with `said` when Herdr
// itself refused, in the shape a failed herdr command has, and without it when the line broke.
export function ask(path, method, params, timeout) {
  let socket;
  const answer = new Promise((resolve, reject) => {
    let text = '';
    socket = connect(path);
    socket.setEncoding('utf8');
    const broke = (why) => {
      clearTimeout(timer);
      socket.destroy();
      reject(new Error(why));
    };
    const timer = setTimeout(() => broke('no answer in time'), timeout);
    socket.on('error', (error) => broke(error.message));
    socket.on('close', () => broke(text ? 'the answer stopped half way' : 'no answer'));
    socket.on('data', (chunk) => {
      text += chunk;
      if (!chunk.includes('\n')) return;
      const line = text.slice(0, text.indexOf('\n'));
      let failure = null;
      try {
        failure = JSON.parse(line).error;
      } catch {
        broke('the answer could not be read');
        return;
      }
      clearTimeout(timer);
      socket.destroy();
      if (failure) reject(Object.assign(new Error(failure.message || failure.code), { said: true, stderr: line, stdout: '', code: 1 }));
      else resolve(line);
    });
    socket.write(`${JSON.stringify({ id: 'herdr-world', method, params })}\n`);
  });
  return Object.assign(answer, { stop: () => socket.destroy() });
}

// `find` gives the socket's path, however that is learnt, and is told how many tries in a row have
// failed; `pause` gives the ms to wait after so many. `onUp` is called when the line opens and
// `onNews(urgent)` when something changed; `onDown(why)` when it ends.
export function createLine({ find, pause = (tries) => Math.min(250 * 2 ** tries, 5000), onUp, onNews, onDown }) {
  let path = null;
  let up = false;
  let shut = false;
  let tries = 0;
  let since = 0;
  let took = 0;
  let retry = null;
  let refused = false;                              // Herdr answered, and takes no subscription
  let stream = null;                                // the subscription news comes on
  let coming = null;                                // one asked for, not yet accepted
  let watched = null;
  const pending = new Set();                          // requests on their way, ended with the line

  function later() {
    clearTimeout(retry);
    if (shut) return;
    retry = setTimeout(open, refused ? REFUSED : pause(tries));
    tries += 1;
  }

  async function open() {
    retry = null;
    refused = false;
    try {
      path = await find(tries);
      await ask(path, 'ping', {}, ACK_WAIT);
    } catch {
      later();
      return;
    }
    if (shut) return;
    up = true;
    since = Date.now();
    onUp();
  }

  function drop(why) {
    if (!up) return;
    up = false;
    if (Date.now() - since > SETTLED) tries = 0;
    for (const socket of [stream, coming]) socket?.destroy();
    stream = coming = watched = null;
    for (const asked of pending) asked.stop();
    pending.clear();
    onDown(why);
    later();
  }

  // Hear of every change to these panes. The subscription before it stays until the new one is
  // accepted, and the state is read again then, so nothing falls between the two.
  function watch(panes) {
    const want = [...panes].sort().join(' ');
    if (!up || want === watched) return;
    watched = want;
    coming?.destroy();
    const socket = (coming = connect(path));
    socket.setEncoding('utf8');
    let text = '';
    const slow = setTimeout(() => socket.destroy(), ACK_WAIT);
    socket.on('error', () => {});
    socket.on('close', () => {
      clearTimeout(slow);
      if (socket === coming || socket === stream) drop('its news stopped');
    });
    socket.on('data', (chunk) => {
      text += chunk;
      for (let at = text.indexOf('\n'); at >= 0; at = text.indexOf('\n')) {
        const line = text.slice(0, at);
        text = text.slice(at + 1);
        hear(socket, line);
      }
    });
    socket.write(`${JSON.stringify({ id: 'herdr-world', method: 'events.subscribe', params: { subscriptions: [...KINDS.map((type) => ({ type })), ...panes.map((pane) => ({ type: 'pane.agent_status_changed', pane_id: pane }))] } })}\n`);

    function hear(from, line) {
      let said = {};
      try {
        said = JSON.parse(line);
      } catch {
        // Something came that cannot be read: look, as for any other news.
      }
      if (from === coming) {
        clearTimeout(slow);
        if (said.error) {
          // A pane closed since the last look. The next look gives the panes there are now.
          coming = watched = null;
          from.destroy();
          if (said.error.code === 'pane_not_found') onNews(true);
          else {
            refused = true;
            drop(`it takes no subscription: ${said.error.message}`);
          }
          return;
        }
        const old = stream;
        [stream, coming] = [from, null];
        old?.destroy();
        onNews(true);
      } else if (from === stream) onNews(!said.event || URGENT.test(said.event));
    }
  }

  open();
  return {
    get up() {
      return up;
    },
    watch,
    drop,
    // How long to wait on this line before starting the herdr command beside it: a second, or
    // longer on a machine whose last answers were slow, since the command is answered no sooner.
    patience: () => Math.min(PATIENCE.most, Math.max(PATIENCE.least, took * 2)),
    ask(method, params, timeout) {
      const began = Date.now();
      const asked = ask(path, method, params, timeout);
      pending.add(asked);
      asked.then(() => {
        pending.delete(asked);
        took = Math.max(Date.now() - began, took * 0.8);
      }, (error) => {
        // One still in `pending` is of the line as it is now; the others ended with the line before.
        if (pending.delete(asked) && !error.said) drop(error.message);
      });
      return asked;
    },
    // Try now, not when the pause is over: the machine has just been heard from.
    nudge() {
      if (up || shut || !retry || refused) return;
      tries = Math.min(tries, 1);
      later();
    },
    close() {
      shut = true;
      clearTimeout(retry);
      drop('closed');
    },
  };
}

// The first answer of two: the one asked for already, and a second way started when the first has
// failed or `patience` ms have passed without it. What Herdr itself said, a refusal included, is
// the answer; a way that broke only leaves the other. `onLate` is told when the second way won.
export function first(asked, patience, second, onLate = () => {}) {
  return new Promise((resolve, reject) => {
    let started = false;
    let left = 1;
    let failure = null;
    const timer = setTimeout(start, patience);
    const fell = (error) => {
      failure = error;
      left -= 1;
      if (!left) reject(failure);
    };
    function start() {
      if (started) return;
      started = true;
      clearTimeout(timer);
      left += 1;
      second().then((value) => {
        if (left) onLate();
        left = 0;
        resolve(value);
      }, fell);
    }
    asked.then((value) => {
      clearTimeout(timer);
      started = true;
      left = 0;
      resolve(value);
    }, (error) => {
      if (error.said) {
        clearTimeout(timer);
        started = true;
        reject(error);
        return;
      }
      start();
      fell(error);
    });
  });
}
