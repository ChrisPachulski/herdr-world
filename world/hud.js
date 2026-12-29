// The heads-up display: the compass to whoever needs the owner, the label for the ship or
// the waiting session being faced, fast travel, and the panel where an agent's screen is
// read and answered. The panel lists every session in the open one's workspace, starts a
// new one beside it and closes it, and carries the agent's own status line along its foot.
// Facing a docked ship, or the sign over its berth, and pressing F boards it; voyage.js
// and cabin.js take it from there.
// Agent names and screen text come from terminals, so they are only ever set as text.
import { STATE_LABEL, roster, known, nameOf, tabOf, sharedTab, ctxOf, leadOf, topicLine, waitedLine, dayParts, sinceShort, strung, strand, darkLine } from './words.js';
import { digest, topicOf, meterOf, blocksOf, spansOf, unmarked } from './screen.js';
import { createFounder, swapOf, swapAboard, startedLine } from './founder.js';
import { createCorner } from './corner.js';
import { createGalaxy, worlds } from './galaxy.js';
import { CATALOG as SHIPS } from './ships/catalog.js';
import { createSessions } from './sessions.js';
import { createDesk } from './desk.js';
import { createAdvicePick } from './rules-page.js';
import { createDrafts } from './drafts.js';
import { answersOf, begunLine, guardAnswer, notesOf, numbered, UNREAD } from './answer-keys.js';
import { LEVEL, LEVELS } from './graphics.js';
import { LEVELS as LOUDNESS } from './sound.js';
const TRAVEL = ['hub', 'near-left', 'near-right', 'far-left', 'far-right'];
const DEMO = 'Demo  ·  a made-up fleet';            // said on every screen of a bridge started on one (demo/start.mjs)
const EMPTY = 'Its screen is empty.';
const LAUNCHER = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/;   // one word: the alias or command that starts an agent
const LAST = 'herdr-world-launcher';                // where this browser keeps the launcher used last
const typing = (target) => target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement;
const say = (label) => label.charAt(0) + label.slice(1).toLowerCase();  // NEEDS YOU -> Needs you, for the window's sentence case
// How long a session has waited, as short as a tab's badge can carry it: 3m, 2h.
const waited = (agent, now) => {
  const minutes = Math.floor(Math.max(0, now - agent.since) / 60000);
  return minutes < 1 ? 'now' : minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h`;
};
// What each graphics level leaves out, in a few words, shown on hover or focus in Systems.
// The levels' exact contents are still being settled, so this is the one place to edit.
const LEVEL_WORDS = {
  low: 'The plainest: no glow, no shadows, no reflections.',
  medium: 'Plainer: no glow and no reflections.',
  high: 'Everything but the curved glass\u2019s reflections.',
  ultra: 'Everything, the curved glass\u2019s reflections included.',
};
const LEVEL_COST = 'A new level draws the picture again: up to a minute on a weak graphics chip, minutes at ultra.';
const SKINS = new Set(['razorcrest', 'falcon', 'enterprise', 'tardis']);  // ships whose cockpit has a window skin of its own (world.css)
const ago = (agent, now) => {
  const since = sinceShort(agent, now);
  return since === 'NOW' ? 'just now' : since.toLowerCase();
};

export function createHud({ token, canvas, stale }) {
  // Sessions are available before the deck, including on a machine without WebGL.
  let walker, fleet, ships, board, helm, podium, screen, targets;
  let away = () => false;
  let flyTo = () => false;
  let flying = () => null;
  let globe = null;
  let travelling = () => false;
  let here = () => null;
  let pilots = () => null;
  let urgent = [];
  const el = (id) => document.getElementById(id);
  // The key being handled now, until the browser is done with it. A key that brings up a box
  // (F at a seat or the podium, H at the helm, a control that starts a reply) must not type
  // itself into that box as well, so each box a key can bring up takes the keyboard by take().
  let keyNow = null;
  window.addEventListener('keydown', (event) => {
    // Run before Systems and the other overlays can consume a key.
    // A number drops the pick too, and is then the second digit of it where the answers take it so.
    carried = /^\d$/.test(event.key) ? chosen?.dataset.key ?? begun : null;
    if ((chosen || begun) && (event.key !== 'Enter' || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)) choose(null);
    keyNow = event;
    setTimeout(() => keyNow === event && (keyNow = null));
  }, true);
  const take = (box) => {
    if (keyNow && !typing(keyNow.target)) keyNow.preventDefault();
    box.focus();
  };
  let state = null;
  let live = false;
  let started = false;
  let facing = null;
  let facingShip = null;
  let facingPodium = false;                         // the dot is on the ship podium: F opens the New space sheet
  let facingBay = null;                             // the dot is on a crew bay's console: F opens that machine's most urgent session
  let facingPilot = null;                           // the dot is on a ship's pilot: F opens its ship's session (openPilot)
  let openKey = null;
  let lastNeed = null;                              // the agent N last went to
  let visited = null;                               // the agent the view is turned aside for while its panel is open
  const drafts = createDrafts();
  let draft = null;
  const pressing = new Set();
  let keysShown = '';
  let armedAt = 0;                                  // keyboard answers are ignored until this time
  let chosen = null;                                // the answer button picked from the keyboard, not yet sent
  let begun = null;                                 // the first digit of an answer past the ninth, when it picks none by itself
  let carried = null;                               // what was picked or begun when the number key being handled came
  let view = null;                                  // the open agent's screen, digested
  let gauge = null;                                 // the open agent's status line, as last read off its screen
  let talkShown = '';
  let footShown = '';                               // the raw screen last brought to its foot
  let talkAtEnd = true;                             // the conversation is scrolled to its last line
  let pinnedAt = -1;                                // where this page last scrolled it to, not the owner
  let tabsShown = '';
  let meterShown = '';
  let choosing = false;                             // the owner is picking what to start a new session with
  let starting = false;                             // a new session has been asked for and has not arrived
  let pending = null;                               // the new session's key, to open once the fleet shows it
  let wanted = false;                               // that session is to open the panel even if none is open
  let ending = null;                                // the session the owner has been asked about closing
  let endFocused = false;                           // the bridge said that session's pane has the focus
  let renaming = null;                              // { kind: 'space' | 'session', key }: what is being renamed
  let naming = false;                               // a new name has been sent and the bridge has not answered
  let stopping = false;                             // a stop has been sent and the bridge has not answered
  let pick = '';                                    // the launcher picked in the New session drawer
  const sent = new Map();                           // agent key -> the last thing this page sent it, and when
  let reader = null;
  let readNumber = 0;
  let toastTimer = null;
  let lastFrame = 0;

  // Every call gives up in the end. A fetch has no deadline of its own, so a request the browser
  // never got onto the wire, or one whose bridge went away under it, would otherwise wait forever.
  // The bridge gives Herdr 20 seconds a step, hence a minute. A new session is two steps and up
  // to 45 seconds waiting for its agent (START_WAIT), so its calls wait for START.
  const START = 120000;                             // ms a new session or space may take: two steps and START_WAIT
  async function call(path, body, wait = 60000) {
    try {
      const signal = AbortSignal.timeout(wait);
      const response = await fetch(path, body
        ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-herdr-world': token }, body: JSON.stringify(body), signal }
        : { headers: { 'x-herdr-world': token }, signal });
      const data = await response.json().catch(() => ({}));
      if (response.status === 403) stale();           // the bridge restarted and no longer knows this page
      return { ...data, ok: response.ok };
    } catch (error) {
      if (error?.name === 'TimeoutError') return { ok: false, timedOut: true, error: `The bridge gave no answer in ${Math.round(wait / 1000)} seconds.` };
      return { ok: false, error: 'The bridge did not answer.' };
    }
  }

  function lookup(key) {
    if (!state) return null;
    for (const machine of state.machines) {
      for (const workspace of machine.workspaces) {
        const agent = workspace.agents.find((entry) => entry.key === key);
        if (agent) return { machine, workspace, agent };
      }
    }
    return null;
  }

  // Waiting agents first, longest wait first; then the finished ones nobody has seen.
  function needing() {
    const places = new Map(fleet?.entries().map((item) => [item.key, item]));
    return urgent.map((item) => ({ ...places.get(item.agent.key), ...item, key: item.agent.key }));
  }

  function toast(message) {
    el('toast').textContent = message;
    el('toast').hidden = !message;                  // an empty message takes down the one on show
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el('toast').hidden = true;
    }, 2200);
  }

  function note(kind, message) {
    el('panel-note').dataset.kind = kind;
    el('panel-note').textContent = message;
  }

  // Images in a reply (PRODUCT.md): pasted into the reply box or dropped on the window. Each goes
  // to the bridge at once, which leaves it on the agent's machine and gives back its path; on
  // sending, the paths go into the reply under the text, one a line.
  const SHOTS = { max: 4, bytes: 10 * 1024 * 1024, types: ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] };
  function paintShots() {
    const strip = el('panel-shots');
    const shots = draft?.shots ?? [];
    strip.replaceChildren(...shots.map((shot, i) => {
      const item = document.createElement('figure');
      item.className = 'shot';
      item.dataset.state = shot.state;
      const image = document.createElement('img');
      image.src = shot.url;
      image.alt = shot.state === 'up' ? `Image ${i + 1}, still sending` : `Image ${i + 1}`;
      const drop = document.createElement('button');
      drop.type = 'button';
      drop.className = 'shot-drop';
      drop.setAttribute('aria-label', `Take image ${i + 1} out of the reply`);
      drop.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
      drop.addEventListener('click', () => {
        draft.remove(shot);
        paintShots();
        el('panel-text').focus();
      });
      item.append(image, drop);
      return item;
    }));
    strip.hidden = !shots.length;
  }
  function addShots(files) {
    const found = lookup(openKey);
    if (!found || el('panel-form').hidden || el('panel-text').disabled) return;
    for (const file of files) {
      if (!SHOTS.types.includes(file.type)) {
        note('error', 'Only PNG, JPEG, GIF and WebP images can be sent.');
        continue;
      }
      if (file.size > SHOTS.bytes) {
        note('error', `That image is over ${SHOTS.bytes / 1024 / 1024} MB.`);
        continue;
      }
      if (draft.shots.length >= SHOTS.max) {
        note('warn', `A reply takes up to ${SHOTS.max} images.`);
        break;
      }
      const shot = { url: URL.createObjectURL(file), path: null, state: 'up' };
      draft.shots.push(shot);
      upload(shot, file, found, draft);
    }
    paintShots();
  }
  async function upload(shot, file, found, owner) {
    let out;
    try {
      const query = `machine=${encodeURIComponent(found.machine.id)}&pane=${encodeURIComponent(found.agent.pane)}`;
      const response = await fetch(`/api/attach?${query}`, { method: 'POST', headers: { 'content-type': file.type, 'x-herdr-world': token }, body: file, signal: AbortSignal.timeout(60000) });
      if (response.status === 403) stale();
      out = { ...(await response.json().catch(() => ({}))), ok: response.ok };
    } catch (error) {
      out = { ok: false, error: error?.name === 'TimeoutError' ? 'The image took more than a minute to send.' : 'The bridge did not answer.' };
    }
    if (!owner.shots.includes(shot)) return;
    if (out.ok) {
      shot.path = out.path;
      shot.state = 'ready';
    } else {
      owner.remove(shot);
      const message = out.error || 'The image did not get through.';
      if (owner === draft) note('error', message);
      else toast(`${nameOf(found.agent)} on ${found.machine.name} · ${message}`);
    }
    if (owner === draft) paintShots();
  }

  // The compass shows only while someone needs the owner (PRODUCT.md: "a compass that points to
  // whoever needs the owner"). Finished sessions are N's to tour, not the compass's. Aboard a
  // ship the deck's bearing and distance mean nothing, so it says who and how long, no needle.
  function paintCompass(now) {
    const compass = el('compass');
    if (!state) return;
    const waiting = needing().filter((entry) => entry.status === 'blocked');
    compass.hidden = !waiting.length;
    if (!waiting.length) return;
    const first = waiting[0];
    const aboard = away() || !first.at;
    compass.dataset.state = 'blocked';
    compass.dataset.aboard = aboard ? 'yes' : 'no';
    el('compass-count').textContent = `${waiting.length} NEED${waiting.length === 1 ? 'S' : ''} YOU`;
    const parts = [nameOf(first.agent), first.machine.short];
    if (!aboard) {
      const dx = first.at.x - walker.position.x;
      const dz = first.at.z - walker.position.z;
      const yaw = walker.yaw();
      const ahead = -Math.sin(yaw) * dx - Math.cos(yaw) * dz;
      const across = Math.cos(yaw) * dx - Math.sin(yaw) * dz;
      el('needle').style.rotate = `${Math.atan2(across, ahead)}rad`;
      parts.push(`${Math.round(Math.hypot(dx, dz))} M`);
    }
    parts.push(waitedLine(first.agent, now));
    // Only the name gives way when the line is too long: where, how far and how long stay whole.
    const who = el('compass-who');
    const line = parts.join('  ·  ');
    if (who.dataset.line === line) return;
    who.dataset.line = line;
    const name = document.createElement('span');
    name.textContent = parts[0];
    who.replaceChildren(name, `\u00a0\u00b7 ${parts.slice(1).join(' \u00b7 ')}`);  // a leading space would be dropped
  }

  function paintFacing(now) {
    const { best, craft, podiumHit, bayHit, pilotHit } = targets.face();
    facing = best;
    facingShip = craft;
    facingPodium = podiumHit;
    facingBay = bayHit;
    facingPilot = pilotHit;
    const label = el('target');
    label.hidden = (!best && !craft && !podiumHit && !bayHit && !pilotHit) || openKey !== null || !started || away() || founder.isOpen();
    if (!best && !craft && !podiumHit && !bayHit && !pilotHit) return;
    label.replaceChildren();
    if (pilotHit) {
      const space = fleet.spaces().find((item) => item.berth === pilotHit.ship);
      label.dataset.status = 'ship';
      label.append(`${ships().find((item) => item.key === pilotHit.ship)?.name ?? 'Ship'} pilot`);
      const rest = document.createElement('span');
      rest.textContent = `  \u00b7  ${space?.workspaces.map((workspace) => workspace.label).join(' + ') ?? ''}  \u00b7  open  `;
      const key = document.createElement('kbd');
      key.textContent = 'F';
      label.append(rest, key);
      return;
    }
    if (bayHit) {
      const count = (state?.machines.find((machine) => machine.id === bayHit.machine)?.workspaces ?? []).reduce((n, workspace) => n + workspace.agents.length, 0);
      label.dataset.status = 'ship';
      label.append(`${bayHit.name} crew bay`);
      const rest = document.createElement('span');
      rest.textContent = count ? `  \u00b7  ${count} session${count === 1 ? '' : 's'}  \u00b7  open the first  ` : '  \u00b7  no sessions open  ';
      label.append(rest);
      if (count) {
        const key = document.createElement('kbd');
        key.textContent = 'F';
        label.append(key);
      }
      return;
    }
    if (podiumHit) {
      const spare = (state?.free ?? []).filter((id) => !fleet.moving().has(id)).length;
      label.dataset.status = 'ship';
      label.append('Ship podium');
      const rest = document.createElement('span');
      rest.textContent = spare ? `  \u00b7  ${spare} ship${spare === 1 ? '' : 's'} in the stores  \u00b7  pick one for a new space  ` : '  \u00b7  every ship holds a space  ';
      const key = document.createElement('kbd');
      key.textContent = 'F';
      label.append(rest, key);
      return;
    }
    const rest = document.createElement('span');
    if (best && !craft) {
      label.dataset.status = best.status;
      label.append(nameOf(best.agent));
      rest.textContent = `  ·  ${STATE_LABEL[best.status]} ${sinceShort(best.agent, now)}  ·  ${best.machine.short} / ${best.workspace.label}  ·  answer  `;
    } else {
      // A ship is known by the space berthed with it, and says how many of its sessions need the owner.
      const space = fleet.spaces().find((item) => item.berth === craft.key);
      const sessions = space?.entries ?? [];
      const asking = sessions.filter((entry) => entry.status === 'blocked').length;
      label.dataset.status = asking ? 'blocked' : 'ship';
      label.append(craft.name);
      const berthed = space?.workspaces.length ? space.workspaces.map((workspace) => workspace.label).join(' + ') : craft.role;
      // A ship whose machine is not answering stands dark and cannot be boarded.
      const home = state?.machines.find((machine) => machine.id === craft.machine);
      if (home && !home.online) {
        label.dataset.status = 'ship';
        rest.textContent = `  ·  ${berthed}  ·  dark: ${home.name} ${darkLine(home).toLowerCase()}`;
        label.append(rest);
        return;
      }
      const count = sessions.length ? `  ·  ${sessions.length} session${sessions.length === 1 ? '' : 's'}${asking ? `, ${asking} need${asking === 1 ? 's' : ''} you` : ''}` : '';
      rest.textContent = `  ·  ${berthed}${count}  ·  board  `;
    }
    const key = document.createElement('kbd');
    key.textContent = 'F';
    label.append(rest, key);
    if (craft && (best || fleet.spaces().find((item) => item.berth === craft.key)?.entries.length)) {
      const also = document.createElement('span');
      also.textContent = best ? '  \u00b7  answer  ' : '  \u00b7  open  ';
      const other = document.createElement('kbd');
      other.textContent = 'N';
      label.append(also, other);
    }
  }

  function line(kind, words) {
    const p = document.createElement('p');
    p.className = kind;
    p.textContent = words;
    return p;
  }

  // Words as the agent's terminal styles them: bold, italic and code.
  function words(node, marked) {
    for (const run of spansOf(marked)) {
      let piece = document.createTextNode(run.text);
      for (const [on, tag] of [[run.code, 'code'], [run.em, 'em'], [run.bold, 'strong']]) {
        if (!on) continue;
        const wrap = document.createElement(tag);
        wrap.append(piece);
        piece = wrap;
      }
      node.append(piece);
    }
    return node;
  }

  // What the agent said, laid out as its terminal lays it out: headings, paragraphs, lists a
  // line to an item, and quotations under a bar.
  function prose(item) {
    return blocksOf(item.text).map((block) => {
      const p = document.createElement('p');
      p.className = block.kind === 'para' ? 'said' : `said ${block.kind}`;
      if (block.lines.length === 1 && !/^(?:[-*•]|\d+[.)])\s/.test(unmarked(block.lines[0]))) return words(p, block.lines[0]);
      for (const row of block.lines) {
        const span = document.createElement('span');
        span.className = /^(?:[-*•]|\d+[.)])\s/.test(unmarked(row)) ? 'row item' : 'row';
        p.append(words(span, row));
      }
      return p;
    });
  }

  // A table the agent drew, as a table: its head, its rows, each cell's words whole.
  function grid(item) {
    const wrap = document.createElement('div');
    wrap.className = 'grid';
    const table = document.createElement('table');
    const rowOf = (cells, tag) => {
      const tr = document.createElement('tr');
      for (const cell of cells) tr.append(words(document.createElement(tag), cell));
      return tr;
    };
    if (item.head) table.createTHead().append(rowOf(item.head, 'th'));
    const rows = table.createTBody();
    for (const cells of item.rows) rows.append(rowOf(cells, 'td'));
    wrap.append(table);
    return wrap;
  }

  // The conversation, in reading order: what the owner said, what the agent said, and a
  // dim line for each thing it did. The untouched screen stays one click away below it.
  function paintTalk(first) {
    const box = el('panel-talk');
    const shown = view.plain ? `plain:${view.clean}` : view.items.map((item) => `${item.kind}:${item.text}:${item.more}`).join('|');
    if (shown === talkShown) return;
    talkShown = shown;
    const pinned = first || talkAtEnd;
    if (view.plain) {
      box.replaceChildren(line('plain', view.clean || (el('panel-screen').textContent === EMPTY ? EMPTY : 'There is no conversation on its screen.')));
    } else {
      box.replaceChildren(...view.items.flatMap((item) => {
        if (item.kind === 'table') return [grid(item)];
        if (item.kind === 'said') return prose(item);
        const p = line(item.kind, item.kind === 'did' && item.more ? `${item.text}  (and ${item.more} more line${item.more === 1 ? '' : 's'})` : item.text);
        if (item.kind === 'you' || item.kind === 'recap') {
          const who = document.createElement('b');
          who.textContent = item.kind === 'you' ? 'You' : 'Its recap';
          p.prepend(who, ' ');
        }
        return p;
      }));
    }
    if (pinned) pinTalk();
    talkAtEnd = pinned;
  }

  function pinTalk() {
    const box = el('panel-talk');
    box.scrollTop = box.scrollHeight;
    pinnedAt = box.scrollTop;
  }

  async function readScreen(first) {
    const found = lookup(openKey);
    if (!found) return;
    if (first) {
      view = null;
      gauge = null;
      talkShown = '';
      el('panel-talk').replaceChildren(line('note', 'Reading its screen.'));
      el('panel-screen').textContent = '';
    }
    const asked = ++readNumber;
    clearTimeout(reader);
    if (document.hidden) return;
    const out = await call(`/api/read?machine=${encodeURIComponent(found.machine.id)}&pane=${encodeURIComponent(found.agent.pane)}&lines=160`);
    if (asked !== readNumber) return;
    reader = setTimeout(() => readScreen(false), 4000);
    if (!out.ok) {
      talkShown = '';
      el('panel-talk').replaceChildren(line('note', `Its screen could not be read: ${out.error || 'no answer'}`));
      return;
    }
    el('panel-screen').textContent = out.text.replace(/\s+$/, '').split('\n').slice(-24).join('\n') || EMPTY;
    const now = lookup(openKey);
    view = digest(out.ansi ?? out.text, now && now.agent.status === 'blocked' ? now.agent.dialog?.question ?? '' : '');
    gauge = meterOf(out.text) ?? gauge;
    paintTalk(first);
    paintPanel();
  }

  document.addEventListener('visibilitychange', () => {
    if (!openKey) return;
    if (document.hidden) {
      choose(null);
      clearTimeout(reader);
    } else readScreen(false);
  });
  window.addEventListener('blur', () => choose(null));
  window.addEventListener('pointerdown', () => { if (chosen || begun) choose(null); }, true);

  async function press(key, say, revision) {
    const found = lookup(openKey);
    if (!live || !found || !revision || revision !== found.agent.dialog?.revision || pressing.has(openKey)) return;
    const { machine, agent } = found;
    choose(null);
    pressing.add(agent.key);
    paintKeys(found);
    const out = await call('/api/keys', { machine: machine.id, pane: agent.pane, keys: [key], seq: agent.seq, revision });
    pressing.delete(agent.key);
    if (out.ok) sent.set(agent.key, { what: `“${say}”`, at: Date.now() });
    toast(out.ok ? `Sent ${say} to ${machine.name}` : out.error || 'The bridge did not answer.');
    if (openKey === agent.key) {
      paintPanel();
      readScreen(false);
    }
  }

  // Stop a working agent (Ctrl C in the window). Esc is what interrupts it in its own terminal.
  async function stop() {
    const found = lookup(openKey);
    if (!found) return;
    if (!live || found.agent.status !== 'working' || stopping) return;
    stopping = true;
    const out = await call('/api/keys', { machine: found.machine.id, pane: found.agent.pane, keys: ['esc'], seq: found.agent.seq, stop: true });
    if (out.ok) sent.set(found.agent.key, { what: 'a stop', at: Date.now() });
    toast(out.ok ? `Stop sent to ${nameOf(found.agent)}` : out.error || 'The bridge did not answer.');
    setTimeout(() => {
      stopping = false;
      if (openKey === found.agent.key) readScreen(false);
    }, 1400);
  }

  // From the keyboard an answer takes two keys: one to pick it, then Enter to send it.
  // One stray key must never approve something on an agent.
  function choose(button, found) {
    if (chosen) delete chosen.dataset.chosen;
    chosen = button;
    begun = null;
    const line = el('panel-confirm');
    line.hidden = !button;
    if (!button) return;
    button.dataset.chosen = 'yes';
    line.textContent = `Enter sends “${button.dataset.say}” to ${nameOf(found.agent)} on ${found.machine.name}. Any other key drops it.`;
  }

  function paintKeys(found) {
    const revision = found.agent.dialog?.revision;
    const disabled = !live || pressing.has(found.agent.key);
    const shown = JSON.stringify([found.agent.key, found.agent.seq, revision, disabled, nameOf(found.agent)]);
    if (shown === keysShown) return;
    keysShown = shown;
    // The answers just changed under the owner's eyes; give them a moment before a key counts.
    armedAt = performance.now() + 600;
    choose(null);
    if (!revision) {
      el('panel-keys').replaceChildren();
      return;
    }
    const who = `${found.machine.name}, ${nameOf(found.agent)}`;
    el('panel-keys').replaceChildren(...[...answersOf(found.agent.dialog), { key: 'esc', cap: 'Esc', label: 'Cancel', detail: '' }].map(({ key, cap, label, detail }) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.key = key;
      button.dataset.say = key === 'esc' ? 'Esc' : `${cap} ${label}`;
      if (cap) {
        const face = document.createElement('kbd');
        face.textContent = cap;
        button.append(face);
      }
      // The answer whole: its label, and under it what the agent says it means.
      const words = document.createElement('span');
      words.append(part('b', label));
      if (detail) {
        words.append(part('i', detail));
        button.dataset.long = 'yes';
      }
      button.append(words);
      button.setAttribute('aria-label', `Press ${cap || 'Esc'} on ${who}: ${label}${detail ? `. ${detail}` : ''}`);
      // A click sends at once; Space or Enter on the button never does (see answer-keys.js), so
      // from the keyboard only the two-key rule below can send it.
      guardAnswer(button);
      button.disabled = disabled;
      button.addEventListener('click', () => press(key, button.dataset.say, revision));
      return button;
    }));
  }

  function part(tag, words, kind) {
    const item = document.createElement(tag);
    if (kind) item.className = kind;
    item.textContent = words;
    return item;
  }

  el('panel-text').addEventListener('input', (event) => draft?.edit(event.target.value));

  function tabsNote(kind, message) {
    el('panel-tabs-note').dataset.kind = kind;
    el('panel-tabs-note').textContent = message;
  }

  // Every session in the open one's workspace as a tab, in the order of Herdr's tab bar, under
  // the plate that names the space, its machine and its ship. What else is known of a session
  // shows on hover; how long a waiting one has waited rides on its tab.
  function paintTabs({ machine, workspace, agent }) {
    const now = Date.now();
    const shown = `${agent.key}|${workspace.label}|${workspace.ship}|${workspace.latest}|${ending}|${endFocused}|${choosing}|${starting}|${pick}|${workspace.shells}|${workspace.agents.map((item) => [item.key, item.status, nameOf(item), item.tab?.label, ctxOf(item), sinceShort(item, now)].join(':')).join('|')}`;
    if (shown === tabsShown) return;
    tabsShown = shown;
    const count = workspace.agents.length;
    const ship = SHIPS.find((entry) => entry.id === workspace.ship);
    el('panel-tabs-title').textContent = workspace.label;
    strand(el('panel-tabs-sub'), [machine.name, ship?.name ?? '', state.demo && 'Demo']);
    if (SKINS.has(workspace.ship)) document.body.dataset.skin = workspace.ship;  // world.css: the window and its corner in that ship's skin
    else delete document.body.dataset.skin;
    el('panel-tabs-list').replaceChildren(...workspace.agents.map((item) => {
      const status = known(item.status);
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.session = item.key;
      button.dataset.status = status;
      if (item.key === agent.key) button.setAttribute('aria-current', 'true');
      button.append(document.createElement('i'), part('span', nameOf(item)));
      if (status === 'blocked') button.append(part('small', waited(item, now)));
      const about = [`${say(STATE_LABEL[status])} ${ago(item, now)}`, tabOf(item), ctxOf(item), item.key === workspace.latest && count > 1 ? 'latest' : ''].filter(Boolean);
      button.append(part('span', about.join('  ·  '), 'tip'));
      button.addEventListener('click', () => switchTo(item.key));
      const row = document.createElement('li');
      row.append(button);
      return row;
    }));
    el('panel-tabs-list').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    el('panel-new').disabled = starting;
    el('panel-new').setAttribute('aria-expanded', String(choosing));
    el('panel-drawer').hidden = !choosing;
    el('panel').dataset.drawer = choosing ? 'open' : '';
    if (choosing) paintDrawer(machine, workspace);
    const asked = ending === agent.key;
    el('panel-end-ask').hidden = !asked;
    if (!asked) return;
    const alone = count === 1 && !workspace.shells;
    el('panel-end-line').textContent = [
      `Close “${nameOf(agent)}” on ${machine.name}? Its terminal closes and anything it is running stops.`,
      agent.status === 'working' ? 'It is working right now.' : agent.status === 'blocked' ? 'It is waiting on an answer from you.' : '',
      alone ? `It is the last terminal in ${workspace.label}, so that workspace closes with it.` : '',
      endFocused ? `Its pane has the focus on ${machine.name}: someone may be typing in it.` : '',
    ].filter(Boolean).join(' ');
    el('panel-end-yes').textContent = endFocused ? 'Close it anyway' : 'Close it';
  }

  // The New session drawer: the owner's launchers in a grid by engine and by how much each one
  // checks, so where a launcher sits says what it does; the sentence and the exact command show
  // on hover or focus. The one used last is picked to start with. Any other word can be typed.
  function paintDrawer(machine, workspace) {
    // A launcher's entry, with what differs on this machine's own profile laid over it.
    const base = state?.launcherInfo ?? {};
    const info = Object.fromEntries(Object.entries(base).map(([name, entry]) => [name, { ...entry, ...(entry.machines?.[machine.id] ?? {}) }]));
    const names = state?.launchers ?? [];
    const folder = workspace.folder || lookup(openKey)?.agent.folder || '';
    el('panel-new-where').textContent = `on ${machine.name}${folder ? `  ·  ${folder}` : ''}`;
    const engines = [...new Set(names.map((name) => info[name]?.engine ?? 'Other'))].sort((a, b) => (a === 'Other') - (b === 'Other'));
    const grid = el('panel-new-grid');
    const head = [part('span', ''), part('b', 'Reviewed', 'col'), part('b', 'No checks', 'col risk')];
    const rows = engines.flatMap((engine) => {
      const cell = (checks) => {
        const box = part('div', '', `cell${checks === 'none' ? ' risk' : ''}`);
        for (const name of names.filter((item) => (info[item]?.engine ?? 'Other') === engine && (info[item]?.checks === 'none') === (checks === 'none'))) {
          const button = part('button', '', 'al');
          button.type = 'button';
          button.dataset.launcher = name;
          if (name === pick) button.setAttribute('aria-pressed', 'true');
          button.append(part('b', name));
          const tip = part('span', '', 'tip');
          tip.append(part('span', info[name]?.says ?? 'Not described for this machine: it is typed into the new tab’s shell as it stands.'));
          tip.append(part('code', info[name]?.runs ?? name));
          if (name === recall()) tip.append(part('em', 'Last used'));
          button.append(tip);
          button.addEventListener('click', () => {
            if (pick === name) openNew(name);
            else choosePick(name);
          });
          button.addEventListener('dblclick', () => openNew(name));
          box.append(button);
        }
        return box;
      };
      return [part('span', engine, 'row'), cell('reviewed'), cell('none')];
    });
    grid.replaceChildren(...head, ...rows);
    if (document.activeElement !== el('panel-new-name')) el('panel-new-name').value = pick;
  }

  function choosePick(name) {
    pick = name;
    tabsShown = '';
    paintPanel();
    el('panel-new-grid').querySelector(`[data-launcher="${CSS.escape(name)}"]`)?.focus();
  }

  // Arrow keys walk the drawer's grid: across a row, then on to the next or the one before.
  function movePick(by) {
    const all = [...el('panel-new-grid').querySelectorAll('button.al')].map((button) => button.dataset.launcher);
    if (!all.length) return;
    const at = all.indexOf(pick);
    choosePick(all[(at < 0 ? 0 : at + by + all.length) % all.length]);
  }

  // The agent's own status line, along the foot of the panel: model, gauges and mode.
  function paintMeter(agent) {
    const meter = gauge ?? agent.meter ?? null;
    const shown = JSON.stringify(meter);
    if (shown === meterShown) return;
    meterShown = shown;
    el('panel-meter').hidden = !meter;
    if (!meter) return;
    // The model, its tag and the project share the first line, the project in the dim face.
    const items = [strand(part('span', '', 'model'), [meter.model, meter.tag, meter.project ? part('span', meter.project, 'project') : ''])];
    // The gauges share one set of columns, so their bars start and end together; a figure's
    // detail (ctx's tokens) goes under its bar rather than shortening it.
    for (const item of meter.gauges) {
      const cell = part('span', '', 'gauge');
      const fill = document.createElement('i');
      fill.style.setProperty('--fill', `${item.pct}%`);
      cell.append(part('b', item.name), fill, part('span', `${item.pct}%${item.unsure ? '?' : ''}`));
      if (item.detail) cell.append(part('small', item.detail));
      if (item.name.toLowerCase() === 'ctx') cell.classList.add('wide');
      if (item.name.toLowerCase() === 'ctx' && item.pct >= 75) cell.dataset.level = item.pct >= 90 ? 'full' : 'high';
      items.push(cell);
    }
    // The mode and whatever the agent lists after it share a line.
    if (meter.mode || meter.extras.length) {
      const flags = part('span', '', 'flags');
      if (meter.mode) flags.append(part('span', meter.mode.replace(/ /g, '\u00a0'), 'mode'));
      if (meter.extras.length) flags.append(`${meter.mode ? '\u00a0\u00b7  ' : ''}${strung(meter.extras)}`);
      items.push(flags);
    }
    el('panel-meter').replaceChildren(...items);
  }

  function paintPanel() {
    if (!openKey) return;
    const found = lookup(openKey);
    const panel = el('panel');
    if (!found) {
      choose(null);
      keysShown = '';
      panel.dataset.status = 'gone';
      el('panel-tabs').hidden = true;
      el('panel-meter').hidden = true;
      el('panel-drawer').hidden = true;
      tabsShown = '';
      meterShown = '';
      el('panel-state').textContent = '';
      el('panel-now-line').textContent = 'This session is no longer there.';
      el('panel-dialog').hidden = true;
      el('panel-form').hidden = false;
      el('panel-text').disabled = true;
      note('error', 'This agent is no longer there.');
      return;
    }
    const { machine, workspace, agent } = found;
    const status = agent.status in STATE_LABEL ? agent.status : 'unknown';
    const waiting = status === 'blocked';
    panel.dataset.status = status;
    if (renaming && renaming.key !== agent.key) renaming = null;
    el('panel-name-edit').hidden = renaming?.kind !== 'session';
    el('panel-now').hidden = renaming?.kind === 'session';
    el('panel-plate').hidden = renaming?.kind === 'space';
    el('panel-space-edit').hidden = renaming?.kind !== 'space';
    el('panel-tabs').hidden = false;
    paintTabs(found);
    paintMeter(agent);
    // The sentence below already says what state it is in; this only says for how long.
    const held = ago(agent, Date.now());
    el('panel-state').textContent = held === 'just now' ? held : `for ${held}`;
    el('panel-state').hidden = status === 'working' && Boolean(view?.working);  // the sentence gives its own, truer time
    // The name only says how the session began. Under it, what the session is on now.
    const about = topicLine(view ? topicOf(view) : agent.dialog?.topic ?? null);
    el('panel-topic').hidden = !about;
    el('panel-topic').textContent = about;
    // One plain sentence on what is happening, and the way to stop it while it is working.
    const doing = (view?.doing ?? '').replace(/[.…;:,\s]+$/, '');
    const now = status === 'working' ? `${view?.working ? `Working for ${view.working}` : 'Working'}${doing ? `: ${doing}` : ''}`
      : waiting ? 'It has stopped and is waiting for your answer'
        : status === 'done' ? 'It has finished. Nothing is running'
          : status === 'idle' ? 'Standing by. Nothing is running'
            : 'Herdr cannot tell what it is doing';
    el('panel-now-line').textContent = `${now}.`;
    el('panel-now-line').title = `${now}.`;
    const mine = sent.get(agent.key);
    const age = mine ? Math.max(0, Math.round((Date.now() - mine.at) / 1000)) : 0;
    el('panel-sent').hidden = !mine || age > 900;
    if (mine) el('panel-sent').textContent = `You sent it ${mine.what} ${age < 90 ? `${age} seconds` : `${Math.round(age / 60)} minutes`} ago.`;
    el('panel-dialog').hidden = !waiting;
    el('panel-form').hidden = waiting;
    if (waiting) {
      const dialog = agent.dialog;
      el('panel-question').textContent = !dialog ? 'Reading its question.'
        : dialog.error ? 'The question could not be read. Trying again.'
          : !dialog.revision ? 'Restart the bridge to enable verified answers.'
            : dialog.question || UNREAD;
      el('panel-screen').hidden = !dialog || (Boolean(dialog.question) && !dialog.cut);
      // The keys are at the foot of a screen, so that is what comes up; from there it is the owner's to scroll.
      const foot = el('panel-screen').hidden ? '' : el('panel-screen').textContent;
      if (foot && foot !== footShown) el('panel-screen').scrollTop = el('panel-screen').scrollHeight;
      footShown = foot;
      const beside = [dialog?.why, ...notesOf(dialog)].filter(Boolean).join(' ');
      el('panel-why').hidden = !beside;
      el('panel-why').textContent = beside;
      el('panel-wants').hidden = !dialog?.wants;
      el('panel-wants').textContent = dialog?.wants ?? '';
      paintKeys(found);
      return;
    }
    keysShown = '';
    choose(null);
    el('panel-text').disabled = false;
    el('panel-label').textContent = status === 'working' ? `Tell ${nameOf(agent)} something while it works` : `Reply to ${nameOf(agent)} on ${machine.name}`;
    el('panel-text').placeholder = status === 'working' ? `Tell ${nameOf(agent)} something while it works` : 'Reply, or paste an image';
  }

  // `touring` is true when N brought the owner here. The reply box then does not take the
  // keyboard, so the next N goes on to the next agent and is not typed into a reply.
  function openPanel(key, touring = false) {
    if (!lookup(key)) return;
    if (sessions.isOpen()) sessions.close();
    desk.hide();
    draft?.unconfirm();
    openKey = key;
    draft = drafts.forPane(key);
    renaming = null;
    ending = null;
    choosing = false;
    pick = '';
    keysShown = '';
    tabsShown = '';
    meterShown = '';
    tabsNote('', '');
    walker?.release();
    el('enter').hidden = true;
    el('panel-text').value = draft.text;
    paintShots();
    note('', '');
    el('panel').hidden = false;
    document.body.dataset.panel = 'open';
    document.dispatchEvent(new Event('herdr-panel'));
    el('target').hidden = true;
    paintPanel();
    readScreen(true);
    take(touring || lookup(key).agent.status === 'blocked' ? el('panel-talk') : el('panel-text'));
    paintPanel();
    showCorner();
  }

  function closePanel() {
    pilots()?.attend(null);
    draft?.unconfirm();
    draft = null;
    el('panel-text').value = '';
    paintShots();
    choose(null);
    renaming = null;
    openKey = null;
    ending = null;
    choosing = false;
    clearTimeout(reader);
    readNumber++;
    // A hidden editor can keep focus until the next paint and swallow a
    // quick T at the helm. Release it before returning control to the deck.
    if (el('panel').contains(document.activeElement)) document.activeElement.blur();
    el('panel').hidden = true;
    el('enter').hidden = started;
    sessions.paint(true);
    showCorner();
    delete document.body.dataset.panel;
    delete document.body.dataset.skin;
    document.dispatchEvent(new Event('herdr-panel'));  // tells anything that follows the window it has closed
    // The view was turned aside to clear the panel. Turn it back onto the agent, so the
    // crosshair is on the one just looked at and not on its neighbour.
    if (visited && !away()) walker.go(walker.position, targets.sightOf(visited), 450, lift());
    visited = null;
  }

  // How far above the floor the owner stands: more than nothing only on a lookout.
  function lift() {
    return walker.lift();
  }

  // The window covers the whole view and lets the deck show faintly through it, so an agent is
  // simply looked at, centred behind the window. (`from` is kept for the callers' sake.)
  function aside(from, entry) {
    return targets.sightOf(entry);
  }

  // Walk to an agent and open its panel in the same move.
  function visit(entry, touring = false) {
    if (!started || !entry.stand || away()) return openPanel(entry.key, touring);
    walker.go(entry.stand, aside(entry.stand, entry));
    openPanel(entry.key, touring);
    visited = entry;
  }

  // Turn, without walking, to the berth of the session whose panel is open.
  function turnTo(entry) {
    if (!started || away()) return;
    walker.go(walker.position, aside(walker.position, entry), 400, lift());
    visited = entry;
  }

  // Open another session of the same workspace in the panel, and turn to its berth.
  function switchTo(key) {
    if (key === openKey || !lookup(key)) return;
    openPanel(key, true);
    const entry = fleet?.entries().find((item) => item.key === key);
    if (entry) turnTo(entry);
  }

  // The session one place along Herdr's tab bar, round the ends.
  function step(by) {
    const list = lookup(openKey)?.workspace.agents ?? [];
    if (list.length < 2) return;
    switchTo(list[(list.findIndex((item) => item.key === openKey) + by + list.length) % list.length].key);
  }

  function recall() {
    try {
      return localStorage.getItem(LAST) || '';
    } catch {
      return '';                                    // storage is shut in this browser; nothing is remembered
    }
  }

  // Starting a session asks first what to start it with: one of the owner's launchers.
  function askNew() {
    if (!lookup(openKey) || starting) return;
    choosing = true;
    ending = null;
    pick = recall() || (state?.launchers ?? [])[0] || '';
    tabsNote('', '');
    tabsShown = '';
    paintPanel();
    take(el('panel-new-grid').querySelector('[aria-pressed="true"]') ?? el('panel-new-name'));
  }

  function dropNew() {
    choosing = false;
    tabsShown = '';
    paintPanel();
    el('panel-talk').focus();
  }

  // Start a new session beside the open one: a tab in its workspace and folder, with
  // `launcher` typed into its shell. The panel moves to it once the fleet shows it.
  async function openNew(launcher) {
    const found = lookup(openKey);
    if (!found || starting) return;
    if (!LAUNCHER.test(launcher)) {
      tabsNote('warn', 'A launcher is one word, such as claude: the alias or command that starts the agent.');
      return;
    }
    try {
      localStorage.setItem(LAST, launcher);
    } catch {
      // Storage is shut in this browser. The launcher is just not remembered.
    }
    choosing = false;
    starting = true;
    pick = '';
    el('panel-new-name').value = '';
    tabsNote('', `Starting ${launcher} in ${found.workspace.label} on ${found.machine.name}. This can take half a minute.`);
    paintPanel();
    const out = await call('/api/open', { machine: found.machine.id, pane: found.agent.pane, launcher }, START);
    starting = false;
    tabsNote(out.ok ? '' : 'error', out.ok ? '' : out.error || 'The bridge did not answer.');
    if (out.ok) {
      toast(out.waiting ? 'The new session opened on a question of its own' : `New session started on ${found.machine.name}`);
      pending = out.key;
      arrive();
    }
    paintPanel();
  }

  // Start a session in a space from a ship's seat. The panel opens on it once the fleet shows it.
  // `body` names a space ({ machine, workspace, launcher }) or, for a new space, a ship and a
  // folder ({ machine, ship, folder, launcher }).
  async function launch(body) {
    const out = await call('/api/open', body, START);
    if (out.ok && body.ship) {
      // A new space: its ship is brought out of the stores, and the view is left free to
      // watch it come. Its session is there to open from the ship, or with N if it asks.
      const ship = SHIPS.find((entry) => entry.id === body.ship);
      const machine = state?.machines.find((entry) => entry.id === body.machine);
      toast(startedLine({ ship: ship?.name, machine: machine?.name, waiting: out.waiting, unsent: out.unsent }));
    } else if (out.ok) {
      toast(out.waiting ? 'The new session opened on a question of its own' : 'New session started');
      pending = out.key;
      wanted = true;
      arrive();
    }
    return out;
  }

  // The new session has shown up in the fleet: move the panel to it, unless the owner has
  // closed the panel since or is in the middle of typing a reply. One started from a
  // ship's seat opens the panel itself.
  function arrive() {
    if (!pending || !lookup(pending)) return;
    const key = pending;
    const open = wanted;
    pending = null;
    wanted = false;
    if ((!openKey && !open) || el('panel-text').value.trim() || draft?.shots.length) return;
    openPanel(key);
    const entry = fleet?.entries().find((item) => item.key === key);
    if (entry) turnTo(entry);
  }

  // Closing takes two presses: this one only asks, with the safe answer under the keyboard.
  function askEnd() {
    if (!lookup(openKey)) return;
    ending = openKey;
    endFocused = false;
    choosing = false;
    tabsNote('', '');
    tabsShown = '';
    paintPanel();
    el('panel-end-no').focus();
  }

  function keepIt() {
    ending = null;
    tabsShown = '';
    paintPanel();
    el('panel-talk').focus();
  }

  async function end() {
    const found = lookup(openKey);
    if (!found || ending !== openKey) return;
    el('panel-end-yes').disabled = true;
    const out = await call('/api/close', { machine: found.machine.id, pane: found.agent.pane, sure: true, confirmFocused: endFocused });
    el('panel-end-yes').disabled = false;
    if (out.ok) {
      toast(`Closed ${nameOf(found.agent)} on ${found.machine.name}`);
      drafts.forget(found.agent.key);
      if (openKey !== found.agent.key) return;
      // Move to what is left of the workspace, or shut the panel when that was all of it.
      const next = leadOf(found.workspace, found.workspace.agents.filter((item) => item.key !== found.agent.key));
      el('panel-text').value = '';
      if (next && lookup(next.key)) switchTo(next.key);
      else {
        closePanel();
        desk.returned();
      }
      return;
    }
    if (ending !== found.agent.key || openKey !== found.agent.key) return;
    if (out.code === 'pane_focused') endFocused = true;
    else {
      ending = null;
      tabsNote('error', out.error || 'The bridge did not answer.');
    }
    paintPanel();
  }

  // What to look at when standing in front of a session's berth: a little under the middle of
  // its projection when it has one (so the projection sits high in the view, over the sign),
  // and otherwise the ship itself.
  // F or a click on whatever is faced: a ship or the sign over its berth is boarded, whatever
  // hangs in front of it; a waiting session's projection with no ship behind it is walked up to
  // and answered; and the podium opens the New space sheet with its ships.
  function act() {
    // The dot may have moved since the prompt was last painted, up to a tenth of a second ago.
    paintFacing(Date.now());
    if (facingBay) {
      const key = targets.bayLead(state, facingBay.machine);
      if (key) {
        el('target').hidden = true;
        openPanel(key);
      } else toast(`No sessions are open on ${facingBay.name}`);
    } else if (facingPilot) openPilot(facingPilot);
    else if (facingShip) {
      el('target').hidden = true;
      board(facingShip.key);
    } else if (facing) visit(facing);
    else if (facingPodium) newSpace();
  }

  // N on the deck: what is faced first, then the next that needs the owner. A waiting
  // session's projection is answered; a crew bay's console opens its machine's most urgent
  // session; a ship (its hull or its sign) is walked up to and its session opened, the one
  // that needs the owner longest or else its first. A ship with no sessions, or nothing
  // faced, goes on to the next that needs the owner.
  function answer() {
    paintFacing(Date.now());                        // the dot may have moved since the prompt was painted
    if (facing) visit(facing);
    else if (facingBay) {
      const key = targets.bayLead(state, facingBay.machine);
      if (key) {
        el('target').hidden = true;
        openPanel(key, true);
      } else toast(`No sessions are open on ${facingBay.name}`);
    } else if (facingPilot) openPilot(facingPilot);
    else if (facingShip && shipLead(facingShip.key)) visit(shipLead(facingShip.key), true);
    else nextNeed();
  }

  // F, a click or N on a ship's pilot: its ship's session, the first pilot's the one N opens on the
  // ship and a second pilot's the session after it (people/pilots.js pilotOpens). The pilot stays
  // turned to the owner while the window is open. Opening approves nothing.
  function openPilot(man) {
    const sessions = fleet.spaces().find((item) => item.berth === man.ship)?.entries ?? [];
    const entry = targets.pilotOpens(man.index, sessions, shipLead(man.ship));
    if (!entry) return nextNeed();
    el('target').hidden = true;
    openPanel(entry.key);
    pilots()?.attend(man.key);
  }

  // The session N opens on a ship: the one of its sessions that has needed the owner longest,
  // or else the first of them; null when no space is berthed with it.
  function shipLead(key) {
    return needing().find((entry) => entry.space?.berth === key) ?? fleet.spaces().find((item) => item.berth === key)?.entries[0] ?? null;
  }

  // H: straight to the helm of the ship faced, or else of the docked ship B would board.
  function helmAboard() {
    paintFacing(Date.now());
    const key = facingShip?.key ?? targets.nearestDocked()?.key;
    if (!key) toast('No ship is docked');
    else {
      el('target').hidden = true;
      helm(key);
    }
  }

  // B boards a ship without any aiming: the docked ship nearest the middle of the view, or
  // failing that the nearest one. Droids standing in front of the ships cannot get in its way.
  function boardNearest() {
    const pick = targets.nearestDocked();
    if (pick) board(pick.key);
    else toast('No ship is docked');
  }
  // The next agent that needs the owner, after the one that is open or was last gone to.
  function nextNeed() {
    const list = needing();
    if (!list.some((entry) => entry.key !== openKey)) {
      toast(list.length ? 'That is everyone' : 'All caught up');
      return;
    }
    const at = (list.findIndex((item) => item.key === (openKey ?? lastNeed)) + 1) % list.length;
    const entry = list[at];
    lastNeed = entry.key;
    if (openKey) closePanel();
    visit(entry, true);
    if (list.length > 1) toast(`${at + 1} of ${list.length} that need you`);
  }

  function travel(index) {
    const slot = TRAVEL[index];
    const spot = fleet.spot(slot);
    if (!spot) return;
    walker.go(spot.stand, spot.look, 700, spot.lift);
    const machine = state?.machines.find((entry) => entry.slot === slot);
    toast(machine ? `${machine.name}'s ships` : 'No machine there');
  }

  function start(capture) {
    started = true;
    el('enter').hidden = true;
    if (capture) canvas.requestPointerLock?.()?.catch?.(() => {});
  }

  // Rename the open session (its Herdr tab, or its pane when the tab holds several) or its
  // space (its Herdr workspace). The name is edited where it stands; Enter saves it and Esc
  // puts the old one back.
  function startRename(kind) {
    const found = lookup(openKey);
    if (!found || naming) return;
    if (kind === 'session' && !found.agent.tab?.id) {
      tabsNote('warn', 'Herdr did not say which tab this session is in, so it cannot be renamed from here.');
      return;
    }
    renaming = { kind, key: found.agent.key };
    const input = el(kind === 'space' ? 'panel-space-input' : 'panel-name-input');
    input.value = kind === 'space' ? found.workspace.label : nameOf(found.agent);
    paintPanel();
    input.focus();
    input.select();
  }

  function dropRename() {
    renaming = null;
    paintPanel();
    el('panel-talk').focus();
  }

  async function saveRename(kind) {
    const found = lookup(openKey);
    const name = el(kind === 'space' ? 'panel-space-input' : 'panel-name-input').value.replace(/\s+/g, ' ').trim();
    if (!found || naming) return;
    const was = kind === 'space' ? found.workspace.label : nameOf(found.agent);
    // A blank name hands it back to the bridge's namer.
    if (name === was) {
      dropRename();
      return;
    }
    naming = true;
    const body = kind === 'space' ? { machine: found.machine.id, workspace: found.workspace.id, name } : { machine: found.machine.id, pane: found.agent.pane, name };
    const out = await call('/api/rename', body);
    naming = false;
    if (out.ok) {
      toast(out.handed ? `Handed the name back on ${found.machine.name}: a new one follows shortly` : `Renamed to \u201c${out.name}\u201d on ${found.machine.name}`);
      tabsShown = '';
      dropRename();
    } else {
      tabsNote('error', out.error || 'The bridge did not answer.');
    }
  }

  for (const kind of ['space', 'session']) {
    const form = el(kind === 'space' ? 'panel-space-edit' : 'panel-name-edit');
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      saveRename(kind);
    });
    // Leaving the box without Enter keeps the old name.
    form.addEventListener('focusout', () => {
      if (renaming?.kind === kind && !naming) dropRename();
    });
    // Keys typed into the name stay there: Esc puts the old name back and leaves the window open.
    form.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        dropRename();
      }
    });
  }

  function paintEnter() {
    const line = el('enter-line');
    if (!state) {
      line.textContent = live ? 'Reading the fleet.' : 'The bridge is not answering. Start it with: node bridge/server.mjs';
      return;
    }
    const agents = state.machines.flatMap((machine) => machine.workspaces.flatMap((workspace) => workspace.agents));
    const up = state.machines.filter((machine) => machine.online).length;
    const waiting = agents.filter((agent) => agent.status === 'blocked').length;
    line.dataset.state = waiting ? 'blocked' : 'clear';
    const count = `${agents.length} session${agents.length === 1 ? '' : 's'}`;
    const online = state.machines.length === 1 ? `${up} machine online` : `${up} of ${state.machines.length} machines online`;
    line.textContent = [state.demo && DEMO, count, online, waiting && `${waiting} need${waiting === 1 ? 's' : ''} you`].filter(Boolean).join('  ·  ') + (live ? '' : '  ·  Reconnecting');
  }

  el('enter-go').addEventListener('click', () => start(true));
  el('panel-space-rename').addEventListener('click', () => startRename('space'));
  // The conversation opens on its last line and stays there while the window around it settles:
  // the topic line, a waiting question or the reply box arriving after the first paint all take
  // height from it, and each time it is pinned to its end again unless the owner scrolled up.
  // A scroll that lands where the page put it is the page's own, even when the box has shrunk
  // under it since; only the owner's scrolling decides whether it stays at the end.
  el('panel-talk').addEventListener('scroll', () => {
    const box = el('panel-talk');
    if (box.scrollTop === pinnedAt) return;
    talkAtEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 24;
  });
  new ResizeObserver(() => {
    if (talkAtEnd) pinTalk();
  }).observe(el('panel-talk'));
  el('panel-new').addEventListener('click', () => (choosing ? dropNew() : askNew()));
  el('panel-new-other').addEventListener('submit', (event) => {
    event.preventDefault();
    openNew(el('panel-new-name').value.trim() || pick);
  });
  // Typing picks the launcher of that name when there is one; any other word is started as typed.
  el('panel-new-name').addEventListener('input', () => {
    const typed = el('panel-new-name').value.trim();
    pick = (state?.launchers ?? []).includes(typed) ? typed : '';
    tabsShown = '';
    paintPanel();
  });
  // In the drawer the arrows walk the grid and Enter starts the one picked, wherever the keyboard is in it.
  el('panel-drawer').addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      dropNew();
    } else if (['ArrowRight', 'ArrowDown'].includes(event.key) && event.target !== el('panel-new-name')) {
      event.preventDefault();
      event.stopPropagation();
      movePick(1);
    } else if (['ArrowLeft', 'ArrowUp'].includes(event.key) && event.target !== el('panel-new-name')) {
      event.preventDefault();
      event.stopPropagation();
      movePick(-1);
    } else if (event.key === 'Enter' && event.target !== el('panel-new-name')) {
      event.preventDefault();
      event.stopPropagation();
      if (pick) openNew(pick);
    } else if (event.target !== el('panel-new-name') && event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.stopPropagation();                         // a letter here is the start of a name, not one of the window's keys
      el('panel-new-name').focus();                    // typing goes into the box, letter one included
    }
  });
  el('panel-end-no').addEventListener('click', keepIt);
  el('panel-end-yes').addEventListener('click', end);
  // An image on the clipboard goes with the reply; text pastes as it always has.
  el('panel-text').addEventListener('paste', (event) => {
    const files = [...(event.clipboardData?.files ?? [])].filter((file) => file.type.startsWith('image/'));
    if (!files.length) return;
    event.preventDefault();
    addShots(files);
  });
  // A file dropped anywhere on the page would otherwise replace the whole world with it.
  const carriesFiles = (event) => [...(event.dataTransfer?.types ?? [])].includes('Files');
  for (const kind of ['dragover', 'drop']) {
    document.addEventListener(kind, (event) => {
      if (carriesFiles(event)) event.preventDefault();
    });
  }
  el('panel').addEventListener('dragover', (event) => {
    if (!carriesFiles(event) || el('panel-form').hidden || el('panel-text').disabled) return;
    event.dataTransfer.dropEffect = 'copy';
    el('panel').dataset.drop = 'on';
  });
  el('panel').addEventListener('dragleave', (event) => {
    if (!el('panel').contains(event.relatedTarget)) delete el('panel').dataset.drop;
  });
  el('panel').addEventListener('drop', (event) => {
    delete el('panel').dataset.drop;
    const files = [...(event.dataTransfer?.files ?? [])];
    if (!files.length) return;
    addShots(files);                                 // anything that is not an image is refused there, with a note
    if (!el('panel-text').disabled) el('panel-text').focus();
  });
  el('panel-text').addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      if (!event.repeat) el('panel-form').requestSubmit();
    }
  });
  el('panel-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const found = lookup(openKey);
    if (!found || !draft || el('panel-form').hidden || !live) return;
    const owner = draft;
    if (owner.shots.some((shot) => shot.state === 'up')) {
      note('', 'An image is still on its way. Send again when it shows in full.');
      return;
    }
    owner.edit(el('panel-text').value);
    const delivery = owner.begin();
    if (!delivery) return;
    note('', 'Sending.');
    const { text, confirmFocused } = delivery;
    const out = await call('/api/prompt', { machine: found.machine.id, pane: found.agent.pane, text, confirmFocused }, 30000);
    owner.finish(delivery, out);
    if (out.ok) sent.set(found.agent.key, { what: 'a reply', at: Date.now() });
    if (draft !== owner) {
      owner.unconfirm();
      if (!out.ok) toast(`${nameOf(found.agent)} on ${found.machine.name} · ${out.error || 'Check the reply before retrying.'}`);
      return;
    }
    if (out.timedOut) {
      note('error', `${out.error} It may still have arrived. Check ${nameOf(found.agent)}'s screen before sending it again.`);
    } else if (out.ok) {
      if (el('panel-text').value !== owner.text) el('panel-text').value = owner.text;
      paintShots();
      note('ok', `Sent to ${nameOf(found.agent)} on ${found.machine.name}.`);
      setTimeout(() => { if (owner === draft) readScreen(false); }, 1500);
    } else if (out.code === 'pane_focused') {
      note('warn', `${out.error} Send again to go ahead.`);
    } else {
      note('error', out.error || 'The bridge did not answer.');
    }
    paintPanel();
  });
  const founder = createFounder({
    state: () => state,
    moving: () => fleet?.moving() ?? new Set(),
    onPick: (id) => podium?.show(id),
    // The projection on the left: the podium's own when the owner is on the deck near it.
    onOpen: () => podium?.open({ onDeck: !away() && !here(), ships: state?.free ?? [] }),
    onClose: () => podium?.close(),
    launch,
    reship,
    saveLaunchers: (list) => call('/api/launchers', { launchers: list }, 15000),
    recall,
    remember(launcher) {
      try {
        localStorage.setItem(LAST, launcher);
      } catch {
        // Storage is shut in this browser. The launcher is just not remembered.
      }
    },
    toast,
  });

  // Change ship: the space berthed with the ship faced on the deck, or null. A dark ship, whose
  // machine is not answering, is changed as a lit one is. A ship shared by several spaces is
  // changed for all of them at once.
  function faceSwap() {
    if (!started || !live || openKey || away() || founder.isOpen() || !facingShip) return null;
    const space = fleet.spaces().find((item) => item.berth === facingShip.key);
    const home = state?.machines.find((machine) => machine.id === facingShip.machine);
    if (!home || !space?.workspaces.length) return null;
    return { machine: home.id, workspace: space.workspaces[0].id };
  }
  // Change ship aboard: the space berthed with the ship the owner is in, while it stands docked
  // in its bay and its machine is answering, or null. Not with the window or a sheet open.
  function seatSwap() {
    if (!started || !live || openKey || founder.isOpen()) return null;
    return swapAboard(state, here());
  }
  const storesHold = () => (state?.free ?? []).some((id) => !fleet.moving().has(id));
  // The deck's C and the seat's both end here, with the space whose ship is to change.
  function changeShip(swap) {
    if (swap) founder.open({ swap });
  }
  // The bridge moves the space to the ship picked; the fleet picture then brings it out. An owner
  // aboard the ship that leaves is set down on the deck beside it, as getting out does, since
  // the hangar tows no ship with the owner aboard.
  async function reship(body) {
    const was = swapOf(state, body.machine, body.workspace)?.was;
    const out = await call('/api/ship', body);
    const aboard = here();
    if (out.ok && aboard && aboard.machine === body.machine && aboard.ship === was) aboard.leave();
    if (out.ok) {
      const machine = state?.machines.find((entry) => entry.id === body.machine);
      const space = machine?.workspaces.find((entry) => entry.id === body.workspace);
      toast(`Droids are bringing the ${SHIPS.find((entry) => entry.id === out.ship)?.name ?? 'ship'} out for ${space?.label ?? 'the space'}`);
    }
    return out;
  }

  // The New space sheet. Aboard a ship that has no space, that ship is the one chosen; aboard
  // one that has, its machine is.
  function newSpace(asked = null) {
    if (!started || openKey || founder.isOpen()) return;
    const aboard = asked ?? here();
    founder.open(aboard ? (aboard.empty === false ? { machine: aboard.machine } : aboard) : {});
  }
  // T from the window: the seat's take-off, when the owner sits aboard a ship that can fly.
  const takeOffReady = () => !el('cockpit').hidden && Boolean(el('cockpit-spaces').querySelector('button.go:not(:disabled)'));
  function takeOff() {
    const go = el('cockpit-spaces').querySelector('button.go:not(:disabled)');
    if (!go) return;
    closePanel();
    desk.forget();
    go.click();
  }

  // Every screen's buttons and keys go through the corner (corner.js, PRODUCT.md principle 5).
  // The deck's and the session window's are here; the seat's, orbit's and a flight's come from
  // voyage.js through `screen`.
  const corner = createCorner({ typing });
  const sessions = createSessions({
    open: (key) => openPanel(key),
    release: () => walker?.release(),
    hasDraft: (key) => drafts.has(key),
  });
  function findSession() {
    if (founder.isOpen()) return;
    choose(null);
    corner.close();
    sessions.show();
  }
  const findTool = { id: 'find-session', name: 'Find a session', key: 'K / Ctrl K / Meta K', icon: 'search', act: findSession };
  // Capture the chord even in a reply box. A bare K there is always text.
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyK' || event.altKey || event.shiftKey || event.isComposing || founder.isOpen()) return;
    if (typing(event.target) && !event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) findSession();
  }, true);

  // The answering desk (desk.js), over whatever screen is up. Made after Systems and search, so
  // their keys come before its own. It closes a session's window; opened from it, one goes back to it.
  const desk = createDesk({
    call, toast,
    open: (key) => openPanel(key),
    sent: (key, what) => sent.set(key, { what, at: Date.now() }),
    onChange: () => showCorner(),
  });
  function toDesk() {
    if (founder.isOpen() || sessions.isOpen()) return;
    if (openKey) closePanel();
    corner.close();
    walker?.release();
    desk.show();
  }
  const deskTool = { id: 'desk', name: 'Answering desk: every waiting question', key: 'J', icon: 'desk', act: toDesk };
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyJ' || typing(event.target) || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || founder.isOpen() || sessions.isOpen() || !el('panel-drawer').hidden && openKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) toDesk();
  }, true);
  // The galaxy map (galaxy.js), over the deck, a ship or a planet. A world picked there is flown to by
  // the ship the owner is in, or else the one they face, or the nearest with a session aboard.
  // The planet of a space of the owner's is flown to by that space's own ship, if it can go.
  function shipFor(world) {
    const ready = new Map(fleet.spaces().filter((space) => space.entries.length).map((space) => [space.berth, space]));
    const home = world?.home && [...ready.values()].find((space) => space.machine.id === world.home.machine && space.entries.some((entry) => entry.workspace.id === world.home.workspace));
    return ready.get([home?.berth, facingShip?.key, targets.nearestDocked()?.key, ...ready.keys()].find((each) => ready.has(each))) ?? null;
  }
  // Keep world `i` as a space's own planet, or with null give it its first one back.
  async function keepWorld(space, i) {
    const said = await call('/api/world', { machine: space.machine, workspace: space.workspace, world: i });
    toast(!said.ok ? said.error : i === null ? `${space.label} has its first planet back` : `${worlds()[i].name} is now ${space.label}'s planet`);
  }
  const galaxy = createGalaxy({
    typing,
    onChange: () => showCorner(),
    globe: (planet) => globe(planet),
    keep: keepWorld,
    space() {
      if (away()) return flying();
      const entry = shipFor(null)?.entries[0];
      return entry ? { machine: entry.machine.id, workspace: entry.workspace.id, label: entry.workspace.label } : null;
    },
    fly(world) {
      if (away()) return flyTo(world, null);
      const key = shipFor(world)?.berth;
      if (key) el('target').hidden = true;
      else toast('No ship has a session to fly with');
      return Boolean(key) && flyTo(world, key);
    },
  });
  const canMap = () => started && !openKey && !founder.isOpen() && !sessions.isOpen() && !desk.isOpen() && !travelling();
  function toGalaxy() {
    if (!canMap()) return;
    corner.close();
    walker?.release();
    galaxy.show();
  }
  const mapTool = { id: 'galaxy', name: 'Galaxy map: fly to any of 2,000 worlds', key: 'P', icon: 'galaxy', act: toGalaxy, when: canMap };
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyP' || typing(event.target) || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || !canMap()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) toGalaxy();
  }, true);
  const galaxyScreen = {
    title: 'Galaxy map',
    tools: [
      { id: 'leave-galaxy', name: 'Leave the map', key: 'Esc', icon: 'exit', act: () => galaxy.hide(), power: true },
      { id: 'fly-there', name: 'Fly to the world you picked', key: 'Enter', icon: 'takeOff', act: () => galaxy.depart(), when: () => Boolean(galaxy.picked()) },
      { id: 'any-world', name: 'Any world', key: 'R', icon: 'dice', act: () => galaxy.anyone() },
      { id: 'own-worlds', name: "Your spaces' planets, one after another", key: 'O', icon: 'home', act: () => galaxy.mineNext(), when: () => galaxy.any() },
      { id: 'keep-world', name: "Make the world you picked a space's planet, or give it up", key: 'L', icon: 'keep', act: () => galaxy.settleOn(), when: () => galaxy.keeping() },
    ],
    keys: [{ title: 'Looking about', rows: [['Drag / ← → ↑ ↓', 'Move over the map'], ['Scroll / + / -', 'Closer or further'], ['Click', 'Pick a world'], ['Double click', 'Fly there'], ['/', 'Find a world by name, kind, rings or suns, or one of yours by its space'], ['P / Esc', 'Leave the map']] }],
    head: () => withGraphics(),
  };
  const advicePick = createAdvicePick({ call });
  const deskScreen = {
    title: 'The answering desk',
    tools: [
      { id: 'leave-desk', name: 'Leave the desk', key: 'Esc', icon: 'exit', act: () => desk.hide(), power: true },
      { id: 'rules', name: 'Standing rules drawn from your answers', key: 'R', icon: 'rules', act: () => desk.rules.show() },
      findTool,
    ],
    keys: [
      { title: 'Answering', rows: [['\u2191 / \u2193', 'The question above or below'], ['A number', 'Pick an answer, by two digits past the ninth'], ['Enter', 'Then send it'], ['O', "Open the session's window; the desk comes back when it closes"], ['J / Esc', 'Leave the desk without answering']] },
      { title: 'Several sessions on one card', rows: [['Click', 'Untick a session to leave it out']] },
    ],
    meta: () => [['Today', dayParts(state?.day).join('  \u00b7  ') || 'Nothing answered yet'], ['Bridge', bridgeLine()]],
    head: () => withGraphics(advicePick.node),
  };
  const rulesScreen = {
    title: 'Standing rules',
    tools: [
      { id: 'leave-rules', name: 'Back to the desk', key: 'Esc', icon: 'exit', act: () => desk.rules.hide(), power: true },
      findTool,
    ],
    meta: () => [['Bridge', bridgeLine()]],
    head: () => withGraphics(advicePick.node),
  };

  // Timestamps advance even when the bridge has no changes to publish.
  setInterval(() => {
    if (document.hidden) return;
    sessions.paint();
    if (openKey) paintPanel();
  }, 5000);

  // The graphics level, at the head of every screen's Systems page: the four levels in a row,
  // least to most, the one drawn now marked. Picking another keeps it with the bridge and loads
  // the page again, since the renderer reads the level only when it is made.
  const graphics = document.createElement('div');
  graphics.className = 'graphics';
  graphics.setAttribute('role', 'group');
  graphics.setAttribute('aria-label', 'Graphics');
  const graphicsName = document.createElement('span');
  graphicsName.className = 'graphics-name';
  graphicsName.textContent = 'Graphics';
  const levels = document.createElement('div');
  levels.className = 'graphics-levels';
  // The line keeps the room of its longest words, the cost, whatever it says (world.css): a
  // level's words are shorter, and a control that shrank with them moved up a row in Systems'
  // head, out from under the pointer, grew again as the pointer left, and came back, without end.
  const graphicsLine = document.createElement('p');
  graphicsLine.className = 'graphics-line';
  const graphicsRoom = document.createElement('span');
  graphicsRoom.className = 'graphics-room';
  graphicsRoom.textContent = LEVEL_COST;
  const graphicsSaid = document.createElement('span');
  graphicsSaid.className = 'graphics-said';
  graphicsSaid.textContent = LEVEL_COST;
  graphicsLine.append(graphicsRoom, graphicsSaid);
  let graphicsBusy = false;
  let graphicsRest = LEVEL_COST;                   // what the line says with no level hovered: the cost, or how the last pick went
  const sayLevel = (words) => { graphicsSaid.textContent = words; };
  for (const level of LEVELS) {
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.textContent = level;
    pick.setAttribute('aria-pressed', String(level === LEVEL));
    pick.setAttribute('aria-description', LEVEL_WORDS[level]);
    const show = () => { if (!graphicsBusy) sayLevel(LEVEL_WORDS[level]); };
    const rest = () => { if (!graphicsBusy) sayLevel(graphicsRest); };
    pick.addEventListener('pointerenter', show);
    pick.addEventListener('focus', show);
    pick.addEventListener('pointerleave', rest);
    pick.addEventListener('blur', rest);
    pick.addEventListener('click', () => pickLevel(level));
    levels.append(pick);
  }
  graphics.append(graphicsName, levels, graphicsLine);

  // How loud the ships are (sound.js), beside the graphics level and drawn as it is. It is heard
  // at once and kept in this browser, so there is nothing to wait for. Without the deck there is
  // nothing to hear, and the row is left out.
  const loudness = document.createElement('div');
  loudness.className = 'graphics';
  loudness.hidden = true;
  loudness.setAttribute('role', 'group');
  loudness.setAttribute('aria-label', 'Ship sounds');
  let heard = null;                                 // the ships' sounds, once the deck hands them over
  function showHeard() {
    for (const each of loudness.querySelectorAll('button')) each.setAttribute('aria-pressed', String(each.textContent === heard?.level()));
  }
  function hearing(sound) {
    heard = sound;
    const name = document.createElement('span');
    name.className = 'graphics-name';
    name.textContent = 'Ship sounds';
    const picks = document.createElement('div');
    picks.className = 'graphics-levels';
    picks.append(...LOUDNESS.map((level) => {
      const pick = document.createElement('button');
      pick.type = 'button';
      pick.textContent = level;
      pick.setAttribute('aria-pressed', String(level === sound.level()));
      pick.addEventListener('click', () => {
        sound.choose(level);
        showHeard();
      });
      return pick;
    }));
    loudness.replaceChildren(name, picks);
    loudness.hidden = false;
  }

  async function pickLevel(level) {
    if (graphicsBusy) return;
    graphicsBusy = true;
    levels.querySelectorAll('button').forEach((pick) => { pick.disabled = true; });
    sayLevel('Keeping it\u2026');
    const out = await call('/api/graphics', { level }, 10000);
    const settle = (words) => {
      graphicsBusy = false;
      levels.querySelectorAll('button').forEach((pick) => { pick.disabled = false; });
      graphicsRest = words;
      sayLevel(words);
    };
    if (!out.ok) return settle(out.error || 'The bridge did not answer.');
    if (level === LEVEL) return settle(`Kept: ${level} is drawn now.`);
    // A reply being written would be lost: keep the level for the next load instead.
    if (drafts.hasDrafts()) return settle(`Kept: ${level} is drawn when the page next loads.`);
    sayLevel(`Drawing the picture again at ${level}\u2026`);
    // Come back standing where the owner stood, the way main.js does when the bridge restarts,
    // and without a ?graphics= (or ?at=) that would override the kept level (or the spot).
    if (started) sessionStorage.setItem('herdr-world-spot', JSON.stringify({ x: walker.feet.x, y: walker.feet.y, z: walker.feet.z, yaw: walker.yaw(), at: Date.now() }));
    const address = new URL(window.location.href);
    address.searchParams.delete('graphics');
    if (started) address.searchParams.delete('at');
    window.location.replace(address.href);
  }
  // A screen from voyage.js gets the control too, and Change ship beside its New space: one
  // wrapped copy per screen, so the corner still sees the same screen from frame to frame.
  const withGraphics = (extra) => {
    const head = document.createDocumentFragment();
    if (extra) head.append(extra);
    head.append(graphics, loudness, sessions.alerts);
    return head;
  };
  // The seat's and the room's screens, which offer New space, offer Change ship just after it.
  const changeAboard = { id: 'change-ship', name: 'Change this ship for another', key: 'C', icon: 'swap', act: () => changeShip(seatSwap()), when: () => Boolean(seatSwap()) && storesHold() && !swimming() };
  // In a room's water (cabin.js says so on the page) C and Space are the water's.
  const swimming = () => document.body.dataset.swim === 'yes';
  const strike = (code, ms) => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
    setTimeout(() => document.body.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })), ms);
  };
  let dived = false;
  const swimTool = { id: 'swim', name: 'Dive, and rise', key: 'C / Space', icon: 'swim', once: 'herdr-world-swum', act: () => { dived = !dived; strike(dived ? 'KeyC' : 'Space', 1100); }, when: swimming };
  const SWIM_KEYS = { title: 'In the water', rows: [['W A S D', 'Swim the way you look'], ['Space', 'Up, and out over the side'], ['C / Ctrl', 'Down']] };
  const wrapped = new WeakMap();
  const graphicsOn = (screen) => {
    if (!screen) return null;
    if (!wrapped.has(screen)) {
      const tools = screen.tools?.flatMap((tool) => (tool.id === 'new-space' ? [tool, changeAboard] : [tool]));
      const afoot = screen.title === 'On foot aboard';
      wrapped.set(screen, { ...screen, ...(afoot ? { keys: [...(screen.keys ?? []), SWIM_KEYS] } : {}), tools: [...(afoot ? [swimTool] : []), ...(tools ?? []), mapTool, deskTool, findTool], head: () => withGraphics(screen.head?.()) });
    }
    return wrapped.get(screen);
  };
  const fleetLine = () => el('enter-line').textContent;
  const bridgeLine = () => el('link').textContent;
  const deckScreen = {
    title: 'On the deck',
    tools: [
      deskTool,
      findTool,
      { id: 'to-helm', name: 'To the helm of the ship you face, or the nearest', key: 'H', icon: 'helm', act: helmAboard, when: () => started && ships().some((ship) => ship.state === 'docked') },
      { id: 'new-space', name: 'New space', key: 'Shift N', icon: 'add', act: () => newSpace(), when: () => started && live },
      mapTool,
      { id: 'change-ship', name: 'Change the ship you face for another', key: 'C', icon: 'swap', act: () => changeShip(faceSwap()), when: () => Boolean(faceSwap()) && storesHold() },
      { id: 'skip-tow', name: 'Skip the towing: ships straight onto their berths', key: 'Space', icon: 'skip', act: () => fleet.rush(), when: () => started && fleet.towing() },
    ],
    keys: [
      { title: 'Moving', rows: [['W A S D / ↑ ↓', 'Walk'], ['Shift', 'Run while held'], ['Space', 'Jump'], ['Q E / ← →', 'Turn'], ['Mouse', 'Look around, once the deck is clicked or a step taken'], ['Esc', 'Let the mouse go'], ['G', 'Glide to where you aim']] },
      { title: 'Going places', rows: [['N', 'Open the waiting agent, ship or crew bay console you face, or else the next that needs you'], ['Tab', 'Go to the next that needs you'], ['1 – 5', "Look over a machine's ships"], ['F / Click', 'Board the ship you face'], ['F / Click', "Open the session of the ship's pilot you face"], ['B', 'Board the nearest ship'], ['Space / Enter', 'While droids tow ships in or out: skip to the end']] },
      { title: 'Sound', rows: [['M', 'Ship sounds off, or back on (off to begin with)']] },
    ],
    meta: () => [['Fleet', fleetLine()], ['Bridge', bridgeLine()]],
    head: () => withGraphics(),
  };
  const sessionScreen = {
    title: 'This window',
    tools: [
      deskTool,
      findTool,
      { id: 'take-off', name: 'Take off', key: 'T', icon: 'takeOff', act: takeOff, when: takeOffReady },
      { id: 'close-session', name: 'Close session', key: 'X', icon: 'power', act: askEnd, power: true, when: () => Boolean(lookup(openKey)) },
    ],
    keys: [
      { title: 'The session', rows: [['Enter', 'Send the reply'], ['Shift Enter', 'New line'], ['R', 'Start a reply'], ['Ctrl C', 'Stop it while it works'], ['\u2190 / \u2192  or  [ / ]', 'The session beside it'], ['↑ ↓ / Page Up, Down', 'Scroll the conversation'], ['N', 'The next one that needs you'], ['A', 'New session in this space'], ['F2', 'Rename the session'], ['Shift F2', 'Rename the space'], ['Esc', 'Close the window']] },
      { title: 'Sound', rows: [['M', 'Ship sounds off, or back on']] },
      { title: 'Answering a question', rows: [['1 – 9', 'Pick an answer'], ['Enter', 'Then send it'], ['↑ / ↓', 'Move its own pointer'], ['Esc', 'Close the window without answering']] },
      { title: 'New session', rows: [['← → ↑ ↓', 'Pick a launcher'], ['Enter', 'Start it'], ['Any letter', 'Type another launcher'], ['Esc', 'Put the drawer away']] },
      { title: 'Renaming', rows: [['Enter', 'Save the new name'], ['Esc', 'Keep the old name']] },
    ],
    head: () => {
      const meter = el('panel-meter').cloneNode(true);
      meter.removeAttribute('id');
      meter.hidden = !meter.childElementCount;
      return withGraphics(meter);
    },
    meta: () => {
      const found = lookup(openKey);
      if (!found) return [['Bridge', bridgeLine()]];
      const { machine, workspace, agent } = found;
      const folder = workspace.folder || agent.folder || '';
      return [['Where', [machine.name, workspace.label, tabOf(agent), sharedTab(agent), agent.name && agent.name !== nameOf(agent) ? agent.name : '', agent.kind, agent.pane].filter(Boolean).join('  ·  ')], ...(folder ? [['Folder', folder]] : []), ['Bridge', bridgeLine()]];
    },
  };

  window.addEventListener('keydown', (event) => {
    if (sessions.isOpen()) return;
    if (event.code === 'Escape' && openKey) {
      // The key is used up here, so the same press does not also get the owner out of a ship.
      // It backs out one step: the drawer or the close question first, then the window.
      event.stopImmediatePropagation();
      if (choosing) dropNew();
      else if (ending) keepIt();
      else {
        closePanel();
        desk.returned();
      }
      return;
    }
    // The window's own keys (Systems lists them all). None of them fires while a box has the
    // keyboard, except Ctrl C, which stops a working agent unless text is selected to copy.
    if (openKey && event.code === 'KeyC' && event.ctrlKey && !event.metaKey && !event.altKey) {
      const box = event.target;
      const marked = typing(box) ? box.selectionStart !== box.selectionEnd : String(window.getSelection?.() ?? '') !== '';
      if (!marked && lookup(openKey)?.agent.status === 'working') {
        event.preventDefault();
        stop();
        return;
      }
    }
    if (openKey && !typing(event.target) && !event.metaKey && !event.ctrlKey && !event.altKey && !event.repeat) {
      const shift = event.shiftKey;
      const act = event.code === 'KeyA' && !shift ? askNew
        : event.code === 'F2' && !shift ? () => startRename('session')
          : event.code === 'F2' && shift ? () => startRename('space')
            : event.code === 'KeyX' && !shift ? askEnd
              : event.code === 'KeyT' && !shift && takeOffReady() ? takeOff
                : null;
      if (act) {
        event.preventDefault();
        act();
        return;
      }
    }
    // M turns the ships' sounds off, or back on to the level they were last on, on any screen.
    if (event.code === 'KeyM' && heard && !typing(event.target) && !event.metaKey && !event.ctrlKey && !event.altKey && !event.repeat) {
      event.preventDefault();
      heard.toggle();
      showHeard();
      toast(`Ship sounds ${heard.level()}`);
      return;
    }
    // R starts a reply when the reply box is on show and does not have the keyboard.
    if (event.code === 'KeyR' && openKey && !el('panel-form').hidden && !typing(event.target) && !el('panel-text').disabled && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      el('panel-text').focus();
      return;
    }
    // N moves on to the next agent that needs the owner, an open panel or not, unless a reply is being typed.
    if (event.code === 'KeyN' && openKey && !typing(event.target) && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      if (!event.repeat) nextNeed();
      return;
    }
    // Left and Right, or [ and ], move through the workspace's sessions, unless something is being
    // typed: in the reply box only while it is empty, when the caret has nowhere to go. Up and
    // Down read the conversation (below), as they would in any page.
    const across = { BracketLeft: -1, BracketRight: 1, ArrowLeft: -1, ArrowRight: 1 }[event.code];
    const emptyReply = event.target === el('panel-text') && !el('panel-text').value;
    if (across && openKey && (!typing(event.target) || (emptyReply && event.code.startsWith('Arrow'))) && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      if (!event.repeat) step(across);
      return;
    }
    // With a waiting agent's question open, a number (or Enter, for a list) picks the
    // matching answer and a second key, Enter, sends it. Up and Down only move the
    // agent's own pointer, so they go straight through. Esc always closes the panel.
    // None of that applies while the keyboard is on the list of sessions, the window's own
    // buttons or the raw screen: Enter there presses what it is on and must never reach the agent.
    if (openKey && !el('panel-dialog').hidden && !typing(event.target) && !event.target.closest?.('#panel-tabs, #panel-top, #panel-drawer, #panel-end-ask, #corner') && !event.metaKey && !event.ctrlKey && !event.altKey) {
      if (event.repeat) return;
      const found = lookup(openKey);
      const buttons = [...el('panel-keys').children].filter((entry) => !entry.disabled);
      const number = /^(?:Digit|Numpad)\d$/.test(event.code) && performance.now() > armedAt ? numbered(buttons.map((entry) => entry.dataset.key), carried, event.code.slice(-1)) : null;
      const cap = number ? number.key : { Enter: 'enter', NumpadEnter: 'enter', ArrowUp: 'up', ArrowDown: 'down' }[event.code];
      const button = cap && buttons.find((entry) => entry.dataset.key === cap);
      const enter = cap === 'enter';
      if (chosen && enter) {
        event.preventDefault();
        const send = chosen;
        choose(null);
        if (!send.disabled && send.isConnected) send.click();
      } else if (button && found && performance.now() > armedAt && (cap === 'up' || cap === 'down')) {
        event.preventDefault();
        choose(null);
        button.click();
      } else if (button && found && performance.now() > armedAt) {
        event.preventDefault();
        choose(button, found);
      } else {
        choose(null);
        if (number?.begun && found) {
          event.preventDefault();
          begun = number.begun;
          el('panel-confirm').textContent = begunLine(begun);
          el('panel-confirm').hidden = false;
        }
      }
      return;
    }
    // Up, Down and the Page keys scroll the conversation wherever the keyboard is (but in a box),
    // so nothing behind the window takes them: not the ship, not the deck, not the list of sessions.
    const scroll = { ArrowUp: -48, ArrowDown: 48, PageUp: -0.85, PageDown: 0.85 }[event.code];
    if (scroll && openKey && !typing(event.target) && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      const talk = el('panel-talk');
      talk.scrollBy({ top: Math.abs(scroll) < 1 ? scroll * talk.clientHeight : scroll, behavior: event.repeat ? 'auto' : 'smooth' });
      return;
    }
    // Shift N starts a new space, on the deck and aboard a ship in its bay.
    if (event.code === 'KeyN' && event.shiftKey && !openKey && started && !typing(event.target) && !event.metaKey && !event.ctrlKey && !event.altKey && (!away() || here())) {
      event.preventDefault();
      if (!event.repeat) newSpace();
      return;
    }
    // C aboard a ship in its bay changes its space's ship, as C facing it on the deck does.
    if (event.code === 'KeyC' && !swimming() && !event.shiftKey && !event.repeat && !openKey && away() && !typing(event.target) && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const swap = seatSwap();
      if (swap && storesHold()) {
        event.preventDefault();
        changeShip(swap);
      }
      return;
    }
    if (!openKey && !started && !typing(event.target) && !event.metaKey && !event.ctrlKey && !event.altKey
      && (event.code === 'KeyN' || (event.code === 'Tab' && event.target === document.body && urgent.length))) {
      event.preventDefault();
      if (!event.repeat) nextNeed();
      return;
    }
    if (openKey || !started || away() || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.code === 'KeyF') {
      act();
    } else if (event.code === 'KeyB') {
      boardNearest();
    } else if (event.code === 'KeyH') {
      helmAboard();
    } else if (event.code === 'KeyN') {
      event.preventDefault();
      answer();
    } else if (event.code === 'KeyC' && !event.shiftKey && !event.repeat && !typing(event.target)) {
      changeShip(faceSwap());
    } else if (event.code === 'Tab') {
      event.preventDefault();
      nextNeed();
    } else if (/^Digit[1-5]$/.test(event.code)) {
      travel(Number(event.code.slice(5)) - 1);
    } else if ((event.code === 'Space' || event.code === 'Enter') && !typing(event.target) && fleet.towing()) {
      // Skip the droids' towing, as Space skips a flight: every ship straight onto its berth or into the stores.
      event.preventDefault();
      fleet.rush();
    }
  });
  // With the mouse captured, a click does what F does: open the agent or board the ship.
  canvas.addEventListener('mousedown', () => {
    if (!walker?.captured() || openKey || !started || away()) return;
    act();
  });

  function showCorner() {
    corner.show(desk.rules.isOpen() ? rulesScreen : desk.isOpen() ? deskScreen : galaxy.isOpen() ? galaxyScreen : openKey ? sessionScreen : away() ? graphicsOn(screen?.() ?? null) : deckScreen);
  }
  showCorner();

  return {
    hearing,
    attach(deck) {
      ({ walker, fleet, ships, board, helm, away, here, podium, screen, targets, pilots, flyTo, flying, globe, travelling } = deck);
      el('enter-go').disabled = false;
      el('enter-go').textContent = 'Walk the deck';
    },
    busy: () => openKey !== null || !started || founder.isOpen() || sessions.isOpen() || desk.isOpen() || galaxy.isOpen(),
    searching: sessions.isOpen,
    // The key of the ship F would board, or null.
    faced: () => facingShip?.key ?? null,
    panelOpen: () => openKey !== null || desk.isOpen() || galaxy.isOpen(),
    hasDrafts: drafts.hasDrafts,
    panelKey: () => openKey,
    toast,
    start,
    openPanel,
    // Open a session's window with the keyboard on its reply box, ready to type into. Nothing is
    // sent until the owner sends it.
    reply(key) {
      if (openKey !== key) openPanel(key);
      if (!el('panel-form').hidden && !el('panel-text').disabled) take(el('panel-text'));
    },
    launch,
    newSpace,
    keepWorld,
    update(next) {
      state = next;
      if (state.demo && live) Object.assign(el('link'), { textContent: DEMO }).dataset.demo = 'true';
      urgent = roster(next).filter(({ status }) => status === 'blocked' || status === 'done');
      paintEnter();
      sessions.update(state, live);
      desk.update(state, live);
      galaxy.update(state);
      advicePick.update(state.advice);
      paintCompass(Date.now());
      paintPanel();
      founder.update();
      arrive();
    },
    setLive(isLive, closed) {
      const changed = live !== isLive;
      live = isLive;
      if (changed) {
        sessions.update(state, live);
        desk.update(state, live);
        paintPanel();
      }
      const link = el('link');
      link.dataset.live = String(isLive);
      if (state?.demo) link.dataset.demo = 'true';
      link.textContent = isLive ? (state?.demo ? DEMO : `Live  ·  on ${state?.host ?? 'this machine'}`) : closed ? 'The bridge restarted. Reload this page.' : 'Bridge lost. Retrying.';
      paintEnter();
    },
    frame() {
      const now = performance.now();
      if (now - lastFrame < 110) return;
      lastFrame = now;
      paintCompass(Date.now());
      if (started && !openKey && !away() && !founder.isOpen() && !sessions.isOpen()) paintFacing(Date.now());
      else el('target').hidden = true;
      showCorner();
    },
  };
}
