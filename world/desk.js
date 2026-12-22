// The answering desk: every waiting question across the fleet in one queue, oldest first, over
// the whole screen. A card says how long, where the answer goes, what is asked and what would
// run, and holds the answers. Questions that are the same to the letter (bridge/waits.mjs says
// which) share a card that lists every session it goes to; each send is still checked by the
// bridge on its own, against the screen as it is then.
//
// Nothing here decides anything by itself: a click on an answer sends it; from the keyboard an
// answer takes two keys (PRODUCT.md, Answering). An answer counts only on a card that has stood
// still, with the same words on it, for a moment (ARM): the queue changes while it is read, and
// a click meant for one question must never land on the next.
import { STALE, nameOf, roster, sinceShort } from './words.js';
import { answersOf, begunLine, guardAnswer, notesOf, numbered, UNREAD } from './answer-keys.js';
import { adviceWords, createRules } from './rules-page.js';

export const ARM = 700;                             // ms a card must stand as it is before an answer on it counts
const LINGER = 1600;                                // ms a card that is done with keeps its place, saying what became of it

// The answers a question can be given here, the same as in the session's own window, each with
// what the desk says of it when it is picked, and Cancel last. None until its screen has been read.
export function givenHere(dialog) {
  if (!dialog?.revision) return [];
  const answers = answersOf(dialog);
  return answers.length ? [...answers.map((answer) => ({ ...answer, say: dialog.sure === false ? answer.cap : (answer.cap + ' ' + answer.label).trim() })), { key: 'esc', cap: 'Esc', label: 'Cancel', detail: '', say: 'Esc' }] : [];
}

// The queue: one card for each question, oldest wait first, sessions asking the very same one
// on one card. A session alone on its card gives the card its own key, so a question that
// changes while it is read changes in its place. busy is the sessions an answer is on its way
// to: the card it was given on speaks for them until it has gone through.
export function deskCards(state, busy = new Set()) {
  if (!state) return [];
  const cards = [];
  const shared = new Map();
  for (const { machine, workspace, agent, status } of roster(state)) {
    if (status !== 'blocked' || !machine.online || busy.has(agent.key)) continue;
    const { dialog } = agent;
    const to = { key: agent.key, machine: machine.id, on: machine.short, space: workspace.label, folder: agent.folder || '', pane: agent.pane, name: nameOf(agent), seq: agent.seq, revision: dialog?.revision ?? null, agent };
    const answers = givenHere(dialog);
    const same = answers.length && dialog.same && !dialog.alone && dialog.sure !== false ? JSON.stringify([dialog.same, answers]) : null;
    const found = same && shared.get(same);
    if (found) {
      found.to.push(to);
      continue;
    }
    const card = { id: agent.key, same, dialog, answers, to: [to] };
    cards.push(card);
    if (same) shared.set(same, card);
  }
  for (const card of cards) if (card.to.length > 1) card.id = 'same:' + card.dialog.same;
  return cards;
}

// What the owner reads on a card, as one string: when it changes, the answer is not the same one.
export const wordsOf = (card) => JSON.stringify([card.dialog?.question, card.dialog?.why, card.dialog?.wants, card.dialog?.error, notesOf(card.dialog), card.answers, card.to.map((to) => [to.key, to.seq, to.revision, to.name, to.on, to.space, to.folder])]);

const both = (names) => (names.length < 3 ? names.join(' and ') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1));

export function createDesk({ call, open: openSession, toast, sent, onChange }) {
  const root = document.createElement('section');
  root.id = 'desk';
  root.hidden = true;
  root.setAttribute('aria-labelledby', 'desk-title');
  const head = make('header');
  const title = make('h2', 'Answering desk');
  title.id = 'desk-title';
  const line = make('p');
  line.id = 'desk-line';
  line.setAttribute('role', 'status');
  head.append(title, line);
  const queue = make('ol');
  queue.id = 'desk-queue';
  queue.tabIndex = -1;
  const empty = make('p', '');
  empty.id = 'desk-empty';
  root.append(head, queue, empty);
  document.body.append(root);

  let state = null;
  const rules = createRules({ call, toast, onChange, shortOf: (id) => state?.machines.find((machine) => machine.id === id)?.short ?? id });
  let live = false;
  let back = false;                                 // the desk stood aside for a session's window and comes back after it
  let at = null;                                    // the card the keys act on
  let chosen = null;                                // { unit, answer }: picked from the keyboard, not yet sent
  let begun = null;                                 // { unit, digit }: the first digit of an answer past the ninth, when it picks none by itself
  let under = null;                                 // the card the pointer is on
  const units = new Map();                          // card id -> what stands on the page for it
  const flying = new Set();                         // sessions an answer is on its way to

  function make(tag, words, kind) {
    const node = document.createElement(tag);
    if (kind) node.className = kind;
    if (words) node.textContent = words;
    return node;
  }

  const included = (unit) => unit.card.to.filter((to) => !unit.left.has(to.key));
  const armed = (unit) => !unit.over && live && performance.now() >= unit.armedAt;

  function choose(pick) {
    if (chosen) {
      chosen.unit.confirm.hidden = true;
      chosen.unit.keys.querySelector('[data-chosen]')?.removeAttribute('data-chosen');
    }
    if (begun) begun.unit.confirm.hidden = true;
    begun = null;
    chosen = pick;
    if (!pick) return;
    const { unit, answer } = pick;
    unit.keys.querySelector('[data-key="' + answer.key + '"]').dataset.chosen = 'yes';
    unit.confirm.textContent = 'Enter sends \u201c' + answer.say + '\u201d to ' + both(included(unit).map((to) => to.name + ' on ' + to.on)) + '. Any other key drops it.';
    unit.confirm.hidden = false;
  }

  // An answer goes to the sessions listed on the card, as the card stood when it was read: each
  // with its own receipt, so one whose question has changed since is refused and the rest go.
  async function send(unit, answer) {
    const to = included(unit);
    if (!armed(unit) || !to.length || to.some((item) => flying.has(item.key))) return;
    choose(null);
    to.forEach((item) => flying.add(item.key));
    unit.sending = true;
    unit.fate = null;
    dress(unit);
    const outs = await Promise.all(to.map(async (item) => {
      const out = await call('/api/keys', { machine: item.machine, pane: item.pane, keys: [answer.key], seq: item.seq, revision: item.revision, via: 'desk', group: to.length });
      if (out.ok) sent(item.key, '\u201c' + answer.say + '\u201d');
      return { item, out };
    }));
    to.forEach((item) => flying.delete(item.key));
    unit.sending = false;
    const went = outs.filter(({ out }) => out.ok);
    const not = outs.filter(({ out }) => !out.ok);
    const words = [went.length && 'Sent ' + answer.say + ' to ' + both(went.map(({ item }) => item.name)), ...not.map(({ item, out }) => 'Not sent to ' + item.name + ': ' + (out.error || 'The bridge did not answer.'))].filter(Boolean).join('. ');
    unit.fate = { words, bad: not.length > 0 };
    toast(words);
    dress(unit);
    paint();
  }

  // The parts of a card that change without its words changing: the buttons at rest or not.
  function dress(unit) {
    const busy = unit.sending;
    unit.node.dataset.busy = busy ? 'yes' : '';
    unit.keys.querySelectorAll('button').forEach((button) => { button.disabled = !live || unit.over || busy || !included(unit).length; });
    unit.fateLine.textContent = busy ? 'Sending' : unit.fate?.words ?? '';
    unit.fateLine.hidden = !busy && !unit.fate;
    unit.fateLine.dataset.bad = unit.fate?.bad ? 'yes' : '';
  }

  function fill(unit) {
    const { card } = unit;
    const { dialog } = card;
    if ((chosen ?? begun)?.unit === unit) choose(null);
    const where = make('ul', '', 'desk-to');
    unit.ages = {};
    for (const to of card.to) {
      const row = make('li');
      if (card.to.length > 1) {
        const box = make('input');
        box.type = 'checkbox';
        box.checked = !unit.left.has(to.key);
        box.setAttribute('aria-label', 'Send to ' + to.name + ' on ' + to.on);
        box.addEventListener('change', () => {
          choose(null);
          if (box.checked) unit.left.delete(to.key);
          else unit.left.add(to.key);
          dress(unit);
        });
        row.append(box);
      }
      const name = make('button', '', 'desk-open');
      name.type = 'button';
      name.append(make('b', to.name), make('span', to.on + ' / ' + to.space));
      // On a card for several, each says how long it has waited itself.
      if (card.to.length > 1) name.querySelector('b').append(unit.ages[to.key] = make('em'));
      if (to.folder) name.append(make('code', to.folder));
      name.setAttribute('aria-label', 'Open ' + to.name + ' on ' + to.on);
      name.addEventListener('click', () => openFrom(to.key));
      row.append(name);
      where.append(row);
    }
    unit.age = make('p', '', 'desk-age');
    const side = make('div', '', 'desk-side');
    side.append(unit.age, where);
    const main = make('div', '', 'desk-main');
    main.append(make('h3', dialog?.error ? 'Its question could not be read' : dialog?.question || (dialog?.revision ? UNREAD : 'Reading its question')));
    if (dialog?.why) main.append(make('p', dialog.why, 'desk-why'));
    for (const note of notesOf(dialog)) main.append(make('p', note, 'desk-partly'));
    const shown = dialog?.wants || ((!card.answers.length || dialog.sure === false) && dialog?.tail?.join('\n')) || '';
    if (shown) {
      const pre = make('pre', shown);
      pre.tabIndex = 0;
      pre.setAttribute('aria-label', dialog.wants ? 'What it wants to do' : 'The foot of its screen');
      main.append(pre);
    }
    if (dialog?.partly && dialog.sure !== false && !notesOf(dialog).length) main.append(make('p', 'Its screen does not show all of this. Open the session to see the rest.', 'desk-partly'));
    unit.keys = make('div', '', 'desk-keys');
    unit.keys.append(...card.answers.map((answer) => {
      const button = make('button');
      button.type = 'button';
      button.dataset.key = answer.key;
      const words = make('span');
      words.append(make('b', answer.label));
      if (answer.detail) words.append(make('i', answer.detail));
      // Esc on the keyboard leaves the desk, so Cancel wears no key here.
      button.append(...(answer.key === 'esc' ? [] : [make('kbd', answer.cap)]), words);
      button.setAttribute('aria-label', answer.label + (answer.detail ? '. ' + answer.detail : '') + ', to ' + both(card.to.map((to) => to.name + ' on ' + to.on)));
      guardAnswer(button);
      button.addEventListener('click', () => {
        at = unit.id;
        if (armed(unit)) send(unit, answer);
        else unit.armedAt = Math.max(unit.armedAt, performance.now() + ARM);  // pressing on and on gets no further: it takes a pause
      });
      return button;
    }));
    if (!card.answers.length && dialog) {
      const button = make('button', '', 'desk-window');
      button.type = 'button';
      button.append(make('b', 'Open its window to answer'));
      button.addEventListener('click', () => openFrom(card.to[0].key));
      unit.keys.append(button);
    }
    // Advice comes after the answers, so that when it arrives no button moves under a hand.
    unit.advice = make('div', '', 'desk-advice');
    unit.advice.hidden = true;
    unit.advised = '';
    unit.confirm = make('p', '', 'desk-confirm');
    unit.confirm.setAttribute('role', 'status');
    unit.confirm.hidden = true;
    unit.fateLine = make('p', '', 'desk-fate');
    main.append(unit.keys, unit.confirm, unit.fateLine, unit.advice);
    unit.node.replaceChildren(side, main);
    dress(unit);
  }

  // A card whose question is no longer waiting keeps its place a moment, and for as long as the
  // pointer rests on it, so nothing slides under a hand about to press.
  function retire(unit) {
    if (!unit.over) {
      unit.over = performance.now();
      if ((chosen ?? begun)?.unit === unit) choose(null);
      unit.fate ??= { words: 'No longer waiting' };
      unit.node.dataset.over = 'yes';
      dress(unit);
    }
    if (under === unit || performance.now() - unit.over < LINGER) return;
    unit.node.remove();
    units.delete(unit.id);
  }

  function paint() {
    if (root.hidden) return;
    const now = Date.now();
    const cards = deskCards(state, flying);
    const ids = new Set(cards.map((card) => card.id));
    const waiting = new Set(cards.flatMap((card) => card.to.map((to) => to.key)));
    for (const unit of [...units.values()]) {
      if (ids.has(unit.id) || unit.sending) continue;
      // One that only joined others asking the same, or was left alone by them, has a new card.
      if (!unit.over && !unit.fate && unit.card.to.every((to) => waiting.has(to.key))) {
        if ((chosen ?? begun)?.unit === unit) choose(null);
        unit.node.remove();
        units.delete(unit.id);
      } else retire(unit);
    }
    let before = null;
    for (const card of cards) {
      let unit = units.get(card.id);
      // What a card on its way leaves behind (a session left out of it) waits for it to be done.
      if (unit?.sending) continue;
      if (!unit) {
        unit = { id: card.id, node: make('li'), left: new Set(), armedAt: 0, words: '', fate: null, over: 0, top: null, sending: false };
        unit.node.className = 'desk-card';
        unit.node.addEventListener('pointerenter', () => { under = unit; });
        unit.node.addEventListener('pointerleave', () => { if (under === unit) under = null; });
        units.set(card.id, unit);
      }
      // One that came back while its card was on its way out.
      if (unit.over) {
        unit.over = 0;
        unit.words = '';
        delete unit.node.dataset.over;
      }
      const words = wordsOf(card);
      if (words !== unit.words) {
        const asked = (item) => JSON.stringify([item?.dialog?.question, item?.dialog?.wants]);
        const changed = unit.card?.dialog?.revision && card.dialog?.revision && asked(unit.card) !== asked(card);
        for (const key of unit.left) if (!card.to.some((to) => to.key === key)) unit.left.delete(key);
        unit.words = words;
        unit.card = card;
        if (changed) unit.fate = unit.fate?.bad ? unit.fate : { words: 'The question changed' };
        else if (card.dialog?.revision && !unit.fate?.bad) unit.fate = null;
        unit.armedAt = performance.now() + ARM;
        fill(unit);
      }
      const advice = adviceWords(card);
      if (JSON.stringify(advice) !== unit.advised) {
        unit.advised = JSON.stringify(advice);
        unit.advice.hidden = !advice;
        unit.advice.replaceChildren(...(advice?.lines ?? []).map((words, i) => make('p', words, i === 0 && advice.head ? 'desk-suggested' : '')));
      }
      unit.age.textContent = sinceShort(card.to[0].agent, now);
      for (const to of card.to) if (unit.ages[to.key]) unit.ages[to.key].textContent = sinceShort(to.agent, now);
      unit.node.dataset.late = now - card.to[0].agent.since >= STALE ? 'yes' : '';
      // In order, but past the cards on their way out, which hold their places.
      const next = before ? before.nextSibling : queue.firstChild;
      let place = next;
      while (place && place !== unit.node && (place.dataset.over || place.dataset.busy)) place = place.nextSibling;
      if (place !== unit.node) queue.insertBefore(unit.node, place);
      before = unit.node;
    }
    if (!at || !units.has(at) || units.get(at).over) at = cards[0]?.id ?? null;
    for (const unit of units.values()) {
      unit.node.toggleAttribute('data-at', unit.id === at);
      const top = unit.node.offsetTop;
      if (top !== unit.top) {
        unit.top = top;
        unit.armedAt = Math.max(unit.armedAt, performance.now() + ARM);
      }
    }
    const people = cards.reduce((sum, card) => sum + card.to.length, 0);
    line.textContent = !live ? 'The bridge is not answering' : !people ? '' : [cards.length + ' question' + (cards.length === 1 ? '' : 's'), people > cards.length && people + ' sessions', 'longest ' + sinceShort(cards[0].to[0].agent, now).toLowerCase()].filter(Boolean).join('  \u00b7  ');
    empty.hidden = units.size > 0;
    empty.textContent = !state ? 'Reading the fleet' : 'All caught up';
  }
  // Ages, cards on their way out and cards that moved, between the bridge's own messages.
  setInterval(() => {
    if (!document.hidden) paint();
  }, 400);
  window.addEventListener('blur', () => choose(null));
  root.addEventListener('pointerdown', () => choose(null), true);

  function move(step) {
    const list = [...queue.children].map((node) => [...units.values()].find((unit) => unit.node === node)).filter((unit) => unit && !unit.over);
    if (!list.length) return;
    const now = list.findIndex((unit) => unit.id === at);
    const unit = list[Math.min(list.length - 1, Math.max(0, now + step))];
    at = unit.id;
    paint();
    unit.node.scrollIntoView({ block: 'nearest' });
  }

  function show() {
    back = false;
    root.hidden = false;
    document.body.dataset.desk = 'open';
    at = null;
    paint();
    queue.focus({ preventScroll: true });
    onChange();
  }
  function hide() {
    rules.hide();
    if (root.hidden) return;
    choose(null);
    under = null;
    root.hidden = true;
    delete document.body.dataset.desk;
    for (const unit of units.values()) unit.node.remove();
    units.clear();
    if (root.contains(document.activeElement)) document.activeElement.blur();
    onChange();
  }
  function openFrom(key) {
    hide();
    back = true;
    openSession(key);
  }

  // While the desk is open every key is its own; only the browser's chords and Tab pass. Systems
  // and search listen ahead of it (hud.js makes them first) and take theirs.
  window.addEventListener('keydown', (event) => {
    if (root.hidden || rules.isOpen() || document.querySelector('dialog[open]')) return;
    if (event.metaKey || event.ctrlKey || event.altKey) {
      choose(null);
      return;
    }
    const pick = chosen;
    const before = pick ? { unit: pick.unit, key: pick.answer.key } : begun && { unit: begun.unit, key: begun.digit };
    if (event.key === 'Tab' || event.key === 'Shift') {
      if (event.key === 'Tab') choose(null);
      return;
    }
    event.stopImmediatePropagation();
    const code = event.code;
    const enter = code === 'Enter' || code === 'NumpadEnter';
    const onAnswer = event.target.closest?.('.desk-keys button[data-key]');
    const onControl = !onAnswer && event.target.closest?.('button, input, #corner');
    if (onControl && !pick && (enter || code === 'Space')) return;       // it presses what the keyboard is on
    if (['ArrowUp', 'ArrowDown', 'Space', 'Escape'].includes(code) || enter) event.preventDefault();
    if (event.repeat && code !== 'ArrowUp' && code !== 'ArrowDown') return;
    choose(null);
    if (code === 'Escape' || code === 'KeyJ') {
      hide();
      return;
    }
    if (code === 'KeyR') {
      rules.show();
      return;
    }
    if (code === 'ArrowUp' || code === 'ArrowDown') {
      move(code === 'ArrowUp' ? -1 : 1);
      return;
    }
    if (enter && pick) {
      if (units.get(pick.unit.id) === pick.unit) send(pick.unit, pick.answer);
      return;
    }
    const unit = onAnswer ? [...units.values()].find((item) => item.node.contains(onAnswer)) : units.get(at);
    if (!unit || !armed(unit)) return;
    if (code === 'KeyO') {
      openFrom(unit.card.to[0].key);
      return;
    }
    const number = /^(?:Digit|Numpad)\d$/.test(code) ? numbered(unit.card.answers.map((item) => item.key), before?.unit === unit ? before.key : null, code.slice(-1)) : null;
    const key = number ? number.key : enter ? (onAnswer?.dataset.key ?? 'enter') : null;
    const answer = key && unit.card.answers.find((item) => item.key === key);
    if ((!answer && !number?.begun) || unit.sending || !included(unit).length) return;
    at = unit.id;
    paint();
    if (answer) choose({ unit, answer });
    else {
      begun = { unit, digit: number.begun };
      unit.confirm.textContent = begunLine(begun.digit);
      unit.confirm.hidden = false;
    }
  }, true);

  return {
    show,
    hide,
    toggle: () => (root.hidden ? show() : hide()),
    isOpen: () => !root.hidden,
    rules,
    // The session's window has closed: the desk it was opened from comes back.
    returned() {
      if (back) show();
    },
    forget() {
      back = false;
    },
    update(next, online) {
      state = next;
      if (live !== online) {
        live = online;
        for (const unit of units.values()) dress(unit);
      }
      paint();
    },
  };
}
