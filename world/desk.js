// The answering desk: every waiting question in the fleet on one screen, oldest first, each
// ready to decide: what it wants to run, why it asks, what the agent has changed so far, how the
// owner answered it before, and the suggested answer when those are on. Questions that are truly
// the same (queue.js) are one card that lists every pane the answer would go to.
//
// The desk sends nothing new. An answer picked here goes through the same door as one picked in
// a session's window (/api/keys, one pane at a time), so the bridge checks each pane's question
// again before it presses the key and refuses the pane whose question has changed. The rules of
// the window hold here too: from the keyboard an answer takes two keys, a number and then Enter,
// and the line between them names every session the answer would go to; Esc never answers. A
// click on an answer sends at once when it goes to one session; one that would go to several
// only picks it, and the sending takes a second press. Whenever the cards move or a question
// changes under the owner, picks are dropped and the answers are dead for a moment.
//
// The second page of the desk is the standing rules (bridge/rules.mjs): what the log shows the
// owner has always answered the same way, in plain words, each with the exact line and file it
// would be written to. Writing one takes two presses as well.
// Agent names and screen text come from terminals, so they are only ever set as text.
import { nameOf, waitedLine, sinceShort, strand, STALE } from './words.js';
import { deskCards, confirmLine, destination } from './queue.js';
import { todayFigures, figureParts, lasted, hoursLost } from './figures.js';
import { guardAnswer } from './answer-keys.js';

const SETTLE = 600;                                 // ms an answer stays dead after its card moved or changed
const typing = (target) => target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && target.type !== 'checkbox');

function part(tag, words, kind) {
  const item = document.createElement(tag);
  if (kind) item.className = kind;
  if (words !== undefined && words !== null) item.textContent = words;
  return item;
}

// What an agent has changed so far, in a line: its branch and the size of what is not committed.
export function factsLine(facts) {
  if (!facts) return '';
  if (facts.error) return `Its folder could not be read: ${facts.error}`;
  if (!facts.repo) return 'Its folder is not a git repository.';
  const size = facts.changed ? `${facts.changed} file${facts.changed === 1 ? '' : 's'} changed${facts.insertions || facts.deletions ? ` (+${facts.insertions} \u2212${facts.deletions})` : ''}` : 'nothing changed';
  const fresh = facts.untracked ? `, ${facts.untracked} new` : '';
  const ahead = facts.ahead ? `, ${facts.ahead} commit${facts.ahead === 1 ? '' : 's'} not pushed` : '';
  return `On ${facts.branch || 'no branch'}: ${size}${fresh}${ahead}.`;
}

// How the owner answered this question before, in a line, or ''.
export function recordLine(record) {
  if (!record?.answers?.length) return '';
  const times = record.answers.reduce((sum, [, , count]) => sum + count, 0);
  const said = record.answers.map(([key, label, count]) => `\u201c${key === 'esc' ? 'Esc' : `${key} ${label}`}\u201d${record.answers.length > 1 ? ` ${count} time${count === 1 ? '' : 's'}` : ''}`);
  return record.answers.length === 1
    ? `You answered this ${times === 1 ? 'once before' : `${times} times before, always`}: ${said[0]}.`
    : `You answered this ${times} times before: ${said.join(', ')}.`;
}

export function createDesk({ call, isLive, openWindow, toast, onSent, release, changed }) {
  const root = document.createElement('section');
  root.id = 'desk';
  root.hidden = true;
  root.setAttribute('aria-labelledby', 'desk-title');
  const top = document.createElement('header');
  top.id = 'desk-top';
  const title = part('h2', 'Answering desk');
  title.id = 'desk-title';
  const count = part('p');
  count.id = 'desk-count';
  const day = part('p');
  day.id = 'desk-day';
  top.append(title, count, day);
  const list = document.createElement('ol');
  list.id = 'desk-cards';
  list.setAttribute('aria-label', 'Waiting questions, oldest first');
  const empty = part('p');
  empty.id = 'desk-empty';
  empty.setAttribute('role', 'status');
  const rules = document.createElement('section');
  rules.id = 'desk-rules';
  rules.hidden = true;
  rules.setAttribute('aria-label', 'Standing rules');
  const main = document.createElement('div');
  main.id = 'desk-main';
  main.tabIndex = -1;
  main.append(list, empty, rules);
  root.append(top, main);
  document.body.append(root);

  let state = null;
  let cards = [];
  let page = 'questions';                           // or 'rules'
  let focus = '';                                   // the key of the card the keyboard is on
  let chosen = null;                                // { card, sig, answer, targets }: an answer picked, not yet sent
  // Answers are dead for a moment after what they stand on changed under the owner: a click
  // after any card moved or changed, since the pointer may now be over another card's answer;
  // a key after the card the keyboard is on was swapped for another or its question changed.
  let clickDead = 0;
  let keyDead = 0;
  const drawn = new Map();                          // card key -> { node, shown, age, order }
  const unticked = new Map();                       // card key -> the sessions the owner took out of it
  const sending = new Set();                        // agent keys with an answer on its way
  const results = new Map();                        // agent key -> { kind, text, sig }: how its last answer went

  const targetsOf = (card) => card.members.filter((member) => !unticked.get(card.key)?.has(member.agent.key));
  // A session with an answer on its way, or one whose answer went through and whose card has
  // not yet left: the bridge tells the page it was sent a moment before the fleet's picture
  // shows the agent at work again, and in that moment the same question must not be answered twice.
  const settled = (member) => sending.has(member.agent.key)
    || (results.get(member.agent.key)?.kind === 'ok' && results.get(member.agent.key).sig === `${member.agent.seq}:${member.agent.dialog?.revision}`);
  const busy = (card) => card.members.some(settled);

  function drop() {
    if (!chosen) return;
    chosen = null;
    paint();
  }

  // Pick an answer without sending it. The line it shows names every session it would go to.
  function choose(card, answer) {
    const targets = targetsOf(card);
    if (!targets.length || busy(card) || !isLive()) return;
    chosen = { card: card.key, sig: card.sig, answer, targets: targets.map((member) => member.agent.key) };
    focus = card.key;
    paint();
  }

  // Send an answer to each session of a card it is meant for: one call a pane, each checked by
  // the bridge against that pane's own question as it stands.
  async function send(card, answer) {
    const targets = targetsOf(card);
    chosen = null;
    if (!targets.length || !isLive()) return paint();
    for (const member of targets) sending.add(member.agent.key);
    // On to the next question that is not already on its way, so the owner need not steer.
    const at = cards.findIndex((item) => item.key === card.key);
    const next = [...cards.slice(at + 1), ...cards.slice(0, at)].find((item) => !busy(item));
    if (next && card.key === focus) {
      focus = next.key;
      keyDead = performance.now() + SETTLE;
    }
    paint();
    if (next) drawn.get(focus)?.node.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const outs = await Promise.all(targets.map(async (member) => {
      const { machine, agent } = member;
      const out = await call('/api/keys', { machine: machine.id, pane: agent.pane, keys: [answer.key], seq: agent.seq, revision: agent.dialog.revision, via: 'desk', group: targets.length });
      sending.delete(agent.key);
      results.set(agent.key, { kind: out.ok ? 'ok' : 'error', text: out.ok ? `Sent \u201c${answer.say}\u201d` : out.error || 'The bridge did not answer.', sig: `${agent.seq}:${agent.dialog.revision}` });
      if (out.ok) onSent(agent.key, answer.say);
      return out.ok;
    }));
    const went = outs.filter(Boolean).length;
    const where = targets.length === 1 ? destination(targets[0]) : `${went} of ${targets.length} sessions`;
    toast(went === targets.length ? `Sent ${answer.say} to ${targets.length === 1 ? where : `${went} sessions`}` : went ? `Sent ${answer.say} to ${where}. Look at the rest again.` : results.get(targets[0].agent.key).text);
    paint();
  }

  // A press on an answer. To one session it sends; to several it only picks, and the card's own
  // Send button, or Enter, sends.
  function press(card, answer) {
    if (performance.now() < clickDead) return toast('The questions just moved. Look again.');
    if (targetsOf(card).length > 1 && !(chosen?.card === card.key && chosen.answer.key === answer.key)) return choose(card, answer);
    if (targetsOf(card).length > 1) return;
    send(card, answer);
  }

  function memberRow(card, member) {
    const { machine, workspace, agent } = member;
    const row = document.createElement('li');
    const head = document.createElement(card.members.length > 1 ? 'label' : 'div');
    head.className = 'desk-dest';
    if (card.members.length > 1) {
      const tick = document.createElement('input');
      tick.type = 'checkbox';
      tick.checked = !unticked.get(card.key)?.has(agent.key);
      tick.setAttribute('aria-label', `Send this answer to ${destination(member)}`);
      tick.addEventListener('change', () => {
        const out = unticked.get(card.key) ?? new Set();
        if (tick.checked) out.delete(agent.key);
        else out.add(agent.key);
        unticked.set(card.key, out);
        chosen = null;
        paint();
      });
      head.append(tick);
    }
    head.append(part('b', nameOf(agent)));
    const where = part('span');
    strand(where, [workspace.label, machine.name, agent.folder, agent.pane]);
    head.append(where);
    row.append(head);
    const open = part('button', '', 'desk-open');
    open.type = 'button';
    open.dataset.session = agent.key;
    open.setAttribute('aria-label', `Open the window of ${destination(member)}`);
    open.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 3.5h-3v9h9v-3M9 3h4v4M13 3 7.5 8.5"/></svg>';
    open.append(part('span', 'Open its window', 'tip'));
    open.addEventListener('click', () => openWindow(agent.key));
    row.append(open);
    const facts = factsLine(agent.facts);
    if (facts) {
      const line = part('p', facts, 'desk-facts');
      if (agent.facts?.files?.length) line.title = agent.facts.files.map((file) => `${file.state} ${file.path}`).join('\n');
      row.append(line);
      if (agent.facts?.files?.length) row.append(part('p', agent.facts.files.slice(0, 6).map((file) => file.path).join('  \u00b7  ') + (agent.facts.files.length > 6 ? `  \u00b7  and ${agent.facts.files.length - 6} more` : ''), 'desk-files'));
    }
    const result = results.get(agent.key);
    if (sending.has(agent.key)) row.append(part('p', 'Sending.', 'desk-result'));
    else if (result && result.sig === `${agent.seq}:${agent.dialog?.revision}`) {
      const said = part('p', result.text, 'desk-result');
      said.dataset.kind = result.kind;
      row.append(said);
    }
    return row;
  }

  function cardNode(card) {
    const node = document.createElement('li');
    node.className = 'desk-card';
    node.dataset.card = card.key;
    node.tabIndex = -1;
    const head = document.createElement('header');
    const age = part('span', '', 'desk-age');
    const who = part('span', card.members.length > 1
      ? `${card.members.length} sessions ask this${card.machines > 1 ? `, on ${card.machines} machines` : ''}${card.folders > 1 ? `, in ${card.folders} folders` : ''}`
      : destination(card.members[0]), 'desk-who');
    head.append(age, who);
    node.append(head);
    const dialog = card.dialog;
    node.append(part('p', !dialog ? 'Reading its question.'
      : dialog.error ? 'The question could not be read. Trying again.'
        : !dialog.revision ? 'Restart the bridge to enable verified answers.'
          : dialog.question || 'Its question could not be picked out. Open its window to read the foot of its screen.', 'desk-question'));
    if (dialog?.why) node.append(part('p', dialog.why, 'desk-why'));
    if (dialog?.wants) {
      const wants = part('pre', dialog.wants, 'desk-wants');
      wants.tabIndex = 0;
      wants.setAttribute('aria-label', 'What it wants to do');
      node.append(wants);
    }
    if (dialog && !card.readable && dialog.tail?.length) node.append(part('pre', dialog.tail.join('\n'), 'desk-wants'));
    // Advice and the owner's own record are the same for every session of a card: they hang on
    // the question, which is what makes it one card.
    const advice = card.members.map((member) => member.agent.advice).find(Boolean);
    if (advice?.key) {
      const said = card.answers.find((answer) => answer.key === advice.key);
      const line = part('p', '', 'desk-advice');
      line.append(part('b', 'Suggested'), ` ${said ? `\u201c${said.say}\u201d` : advice.key}. ${advice.reason}`);
      node.append(line);
    } else if (advice?.reason) node.append(part('p', `No answer is suggested. ${advice.reason}`, 'desk-advice'));
    const record = recordLine(card.members.map((member) => member.agent.record).find(Boolean));
    if (record) node.append(part('p', record, 'desk-record'));
    const to = document.createElement('ul');
    to.className = 'desk-to';
    to.setAttribute('aria-label', card.members.length > 1 ? 'Every session this answer would go to' : 'The session this answer would go to');
    to.append(...card.members.map((member) => memberRow(card, member)));
    node.append(to);
    const picked = chosen?.card === card.key ? chosen : null;
    const dead = !isLive() || busy(card) || !targetsOf(card).length;
    const keys = part('div', '', 'desk-keys');
    keys.append(...card.answers.map((answer) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.key = answer.key;
      if (picked?.answer.key === answer.key) button.dataset.chosen = 'yes';
      if (advice?.key === answer.key) button.dataset.advised = 'yes';
      button.append(part('kbd', answer.cap));
      const words = part('span');
      words.append(part('b', answer.label));
      if (answer.detail) {
        words.append(part('i', answer.detail));
        button.dataset.long = 'yes';
      }
      button.append(words);
      button.setAttribute('aria-label', `Press ${answer.cap} on ${targetsOf(card).map(destination).join('; ')}: ${answer.label}${answer.detail ? `. ${answer.detail}` : ''}`);
      guardAnswer(button);                           // Space or Enter on it never sends: only the two-key rule does
      button.disabled = dead;
      button.addEventListener('click', () => press(card, answer));
      return button;
    }));
    if (card.answers.length) node.append(keys);
    if (picked) {
      const targets = card.members.filter((member) => picked.targets.includes(member.agent.key));
      const line = part('p', confirmLine(picked.answer.say, targets), 'desk-confirm');
      line.setAttribute('role', 'status');
      node.append(line);
      if (targets.length > 1) {
        const go = part('button', `Send to ${targets.length} sessions`, 'desk-go');
        go.type = 'button';
        guardAnswer(go);
        go.addEventListener('click', () => {
          if (performance.now() < clickDead) return toast('The questions just moved. Look again.');
          send(card, picked.answer);
        });
        node.append(go);
      }
    }
    return node;
  }

  function paintHead(now) {
    const waiting = cards.reduce((sum, card) => sum + card.members.length, 0);
    count.textContent = !state ? 'Reading the fleet.'
      : !cards.length ? 'Nobody is waiting on you.'
        : `${cards.length} question${cards.length === 1 ? '' : 's'}${waiting > cards.length ? ` from ${waiting} sessions` : ''}  \u00b7  the oldest ${waitedLine(cards[0].members[0].agent, now).toLowerCase()}${isLive() ? '' : '  \u00b7  the bridge is not answering'}`;
    const fig = todayFigures(state, now);
    const text = ['Today', ...figureParts(fig).map((words) => words.charAt(0) + words.slice(1).toLowerCase())];
    if (day.dataset.line !== text.join('|')) {
      day.dataset.line = text.join('|');
      strand(day, text);
    }
    day.dataset.late = fig.tooLong ? 'yes' : 'no';
  }

  function paint() {
    if (root.hidden) return;
    const now = Date.now();
    paintHead(now);
    list.hidden = page !== 'questions';
    rules.hidden = page !== 'rules';
    empty.hidden = page !== 'questions' || cards.length > 0;
    empty.textContent = state ? 'All caught up. A question shows here the moment an agent stops for you.' : 'Reading the fleet.';
    if (page !== 'questions') return;
    if (chosen && cards.find((card) => card.key === chosen.card)?.sig !== chosen.sig) chosen = null;
    if (!cards.some((card) => card.key === focus)) {
      // The card the keyboard was on has gone: the one that takes its place is not the one the
      // owner was looking at.
      const at = drawn.get(focus)?.order ?? 0;
      focus = cards[Math.min(at, cards.length - 1)]?.key ?? '';
      keyDead = performance.now() + SETTLE;
    }
    const keep = new Set(cards.map((card) => card.key));
    for (const key of [...drawn.keys()]) if (!keep.has(key)) drawn.delete(key);
    for (const key of [...unticked.keys()]) if (!keep.has(key)) unticked.delete(key);
    let moved = false;
    const nodes = cards.map((card, index) => {
      const live = card.members.map((member) => [member.agent.key, sending.has(member.agent.key), results.get(member.agent.key), member.agent.facts, member.agent.advice, member.agent.record, nameOf(member.agent), member.workspace.label, [...(unticked.get(card.key) ?? [])]]);
      const shown = JSON.stringify([card.sig, card.dialog, isLive(), chosen?.card === card.key ? chosen : null, live]);
      const was = drawn.get(card.key);
      // A card that moved up or down the list, or whose question changed, has dead answers for a moment.
      if (was ? was.order !== index || was.sig !== card.sig : index < cards.length - 1) moved = true;
      if (was && was.sig !== card.sig && card.key === focus) keyDead = performance.now() + SETTLE;
      const node = was?.shown === shown ? was.node : cardNode(card);
      drawn.set(card.key, { node, shown, order: index, sig: card.sig });
      node.dataset.focus = card.key === focus ? 'yes' : 'no';
      node.dataset.late = now - card.since >= STALE ? 'yes' : 'no';
      const age = node.querySelector('.desk-age');
      const words = now - card.since >= STALE ? `WAITING TOO LONG  \u00b7  ${sinceShort(card.members[0].agent, now)}` : waitedLine(card.members[0].agent, now);
      if (age.textContent !== words) age.textContent = words;
      return node;
    });
    if (moved) clickDead = performance.now() + SETTLE;
    if (nodes.length !== list.childElementCount || nodes.some((node, i) => list.children[i] !== node)) {
      const held = document.activeElement && list.contains(document.activeElement) ? document.activeElement : null;
      list.replaceChildren(...nodes);
      if (held?.isConnected) held.focus();
    }
  }

  function moveFocus(by) {
    if (!cards.length) return;
    const at = Math.max(0, cards.findIndex((card) => card.key === focus));
    focus = cards[Math.min(cards.length - 1, Math.max(0, at + by))].key;
    paint();
    drawn.get(focus)?.node.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  // ---- standing rules ----
  let ruleSet = null;                               // what the bridge last said: { proposals, written, replay, ... }
  let rulePick = null;                              // the id of the proposal picked, not yet written
  let ruleBusy = false;
  let ruleNote = '';

  async function loadRules() {
    ruleNote = 'Reading the log.';
    paintRules();
    const out = await call('/api/rules');
    ruleSet = out.ok ? out : null;
    ruleNote = out.ok ? '' : out.error || 'The bridge did not answer.';
    rulePick = null;
    paintRules();
  }

  async function actRule(proposal, act) {
    if (ruleBusy) return;
    ruleBusy = true;
    paintRules();
    const out = await call('/api/rules', { id: proposal.id, act, rule: proposal.rule, file: proposal.file });
    ruleBusy = false;
    rulePick = null;
    if (out.ok && act === 'write') toast(`Wrote the rule into ${proposal.machineName}\u2019s settings`);
    if (!out.ok) {
      ruleNote = out.error || 'The bridge did not answer.';
      return paintRules();
    }
    ruleNote = out.note ?? '';
    const said = ruleNote;
    await loadRules();
    ruleNote = said;
    paintRules();
  }

  function proposalNode(proposal, index) {
    const node = document.createElement('li');
    node.className = 'desk-card desk-rule';
    node.dataset.rule = proposal.id;
    const head = document.createElement('header');
    head.append(part('span', String(index + 1), 'desk-n'), part('span', `${proposal.machineName}  \u00b7  ${proposal.tool}`, 'desk-who'));
    node.append(head, part('p', proposal.words, 'desk-question'), part('p', proposal.basis, 'desk-why'));
    if (proposal.file) {
      node.append(part('p', `It would add one line to ${proposal.file} on ${proposal.machineName}, under permissions.allow:`, 'desk-record'));
      node.append(part('pre', JSON.stringify(proposal.rule), 'desk-wants'));
      if (proposal.caution) node.append(part('p', proposal.caution, 'desk-advice'));
    } else {
      node.append(part('p', proposal.copy?.says ?? 'herdr-world cannot write this rule itself.', 'desk-record'));
      if (proposal.copy?.text) node.append(part('pre', proposal.copy.text, 'desk-wants'));
    }
    const keys = part('div', '', 'desk-keys');
    if (rulePick === proposal.id) {
      const line = part('p', `Enter writes ${JSON.stringify(proposal.rule)} into ${proposal.file} on ${proposal.machineName}. From then on ${proposal.tool} runs it there without asking. Any other key drops it.`, 'desk-confirm');
      line.setAttribute('role', 'status');
      const go = part('button', 'Write it', 'desk-go');
      go.type = 'button';
      go.disabled = ruleBusy;
      guardAnswer(go);
      go.addEventListener('click', () => actRule(proposal, 'write'));
      const no = part('button', 'Keep asking');
      no.type = 'button';
      no.addEventListener('click', () => {
        rulePick = null;
        paintRules();
      });
      node.append(line);
      keys.append(go, no);
    } else {
      if (proposal.file) {
        const write = part('button', '');
        write.type = 'button';
        write.dataset.act = 'write';
        write.append(part('kbd', String(index + 1)), part('span', 'Write this rule'));
        write.disabled = ruleBusy || !isLive();
        guardAnswer(write);
        write.addEventListener('click', () => {
          rulePick = proposal.id;
          paintRules();
        });
        keys.append(write);
      }
      const not = part('button', 'Not this one');
      not.type = 'button';
      not.dataset.act = 'dismiss';
      not.disabled = ruleBusy || !isLive();
      not.addEventListener('click', () => actRule(proposal, 'dismiss'));
      keys.append(not);
    }
    node.append(keys);
    return node;
  }

  function paintRules() {
    if (root.hidden || page !== 'rules') return;
    const head = part('h3', 'Standing rules');
    const nodes = [head];
    if (ruleNote) {
      const note = part('p', ruleNote, 'desk-note');
      note.setAttribute('role', 'status');
      nodes.push(note);
    }
    if (ruleSet) {
      const replay = ruleSet.replay;
      nodes.push(part('p', ruleSet.proposals.length
        ? `From the last ${ruleSet.days} days of the log: what you were asked at least ${ruleSet.least} times and answered Yes every time. Nothing is written until you say so, and herdr-world never answers for you: a rule is a line in the agent tool\u2019s own settings, so the agent stops asking.`
        : `Nothing in the last ${ruleSet.days} days of the log was asked at least ${ruleSet.least} times and answered Yes every time${ruleSet.written.length ? ', beyond the rules already written' : ''}.`, 'desk-lede'));
      if (replay?.questions) nodes.push(part('p', `Over those days you were asked ${replay.questions} question${replay.questions === 1 ? '' : 's'}. ${ruleSet.proposals.length ? `These rules would have answered ${replay.covered} of them as you did, and ${replay.wrong === 0 ? 'none that you refused' : `${replay.wrong} that you refused`}.` : ''}${replay.unknown ? ` ${replay.unknown} were answered in a terminal, where the log cannot see what was pressed.` : ''}`, 'desk-lede'));
      const cardsOf = document.createElement('ol');
      cardsOf.id = 'desk-rule-list';
      cardsOf.append(...ruleSet.proposals.map(proposalNode));
      nodes.push(cardsOf);
      if (ruleSet.written.length) {
        nodes.push(part('h3', 'Written'));
        const done = document.createElement('ul');
        done.id = 'desk-rule-written';
        done.append(...ruleSet.written.map((rule) => {
          const row = document.createElement('li');
          row.append(part('b', rule.words), part('span', `${JSON.stringify(rule.rule)} in ${rule.file} on ${rule.machineName}, written ${new Date(rule.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}. Asked ${rule.since} time${rule.since === 1 ? '' : 's'} since. To undo it, take the line out of that file.`));
          return row;
        }));
        nodes.push(done);
      }
    }
    rules.replaceChildren(...nodes);
  }

  function showPage(next) {
    page = next;
    chosen = null;
    rulePick = null;
    paint();
    if (page === 'rules') loadRules();
    main.scrollTop = 0;
    changed();
  }

  function open(first = 'questions') {
    if (!root.hidden) return showPage(first);
    root.hidden = false;
    document.body.dataset.desk = 'open';
    release();
    page = first;
    chosen = null;
    focus = '';
    drawn.clear();
    clickDead = keyDead = performance.now() + SETTLE;
    paint();
    if (page === 'rules') loadRules();
    main.focus();
    changed();
  }

  function close() {
    if (root.hidden) return;
    chosen = null;
    rulePick = null;
    if (root.contains(document.activeElement)) document.activeElement.blur();
    root.hidden = true;
    delete document.body.dataset.desk;
    changed();
  }

  // The desk's keys, ahead of the deck's and the window's: nothing behind the desk hears a key
  // while it is open. Systems and the session search sit over the desk and take theirs first.
  window.addEventListener('keydown', (event) => {
    if (root.hidden || document.querySelector('dialog[open]')) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    event.stopPropagation();
    // Tab still walks the desk's own buttons; it only never reaches the deck's Tab behind it.
    if (event.code === 'Tab') return drop();
    if (typing(event.target)) return;
    const enter = event.code === 'Enter' || event.code === 'NumpadEnter';
    const onButton = event.target instanceof HTMLElement && root.contains(event.target) && ['BUTTON', 'INPUT'].includes(event.target.tagName);
    if (page === 'rules') {
      if (enter && rulePick && !event.shiftKey) {
        event.preventDefault();
        const proposal = ruleSet?.proposals.find((item) => item.id === rulePick);
        if (proposal && !event.repeat) actRule(proposal, 'write');
        return;
      }
      const had = rulePick;
      rulePick = null;
      if (event.code === 'Escape' || event.code === 'KeyL') {
        event.preventDefault();
        if (had) paintRules();
        else showPage('questions');
      } else if (/^(?:Digit|Numpad)[1-9]$/.test(event.code) && !event.repeat && !onButton) {
        event.preventDefault();
        const proposal = ruleSet?.proposals[Number(event.code.slice(-1)) - 1];
        if (proposal?.file && !ruleBusy && isLive()) rulePick = proposal.id;
        paintRules();
      } else if (had) paintRules();
      return;
    }
    if (enter && chosen && !event.shiftKey) {
      event.preventDefault();
      const card = cards.find((item) => item.key === chosen.card);
      const pick = chosen;
      if (event.repeat || !card || card.sig !== pick.sig) return drop();
      send(card, pick.answer);
      return;
    }
    const had = chosen;
    chosen = null;
    if (event.code === 'Escape') {
      event.preventDefault();
      if (had) paint();
      else close();
      return;
    }
    const card = cards.find((item) => item.key === focus);
    const cap = /^(?:Digit|Numpad)\d$/.test(event.code) ? event.code.slice(-1) : enter ? 'enter' : null;
    const answer = cap && !onButton ? card?.answers.find((item) => item.key === cap) : null;
    if (answer && !event.repeat && !event.shiftKey) {
      event.preventDefault();
      if (performance.now() >= keyDead) return choose(card, answer);
    } else if (event.code === 'ArrowDown' || event.code === 'ArrowUp') {
      event.preventDefault();
      moveFocus(event.code === 'ArrowDown' ? 1 : -1);
      return;
    } else if (event.code === 'KeyO' && card && !event.repeat) {
      event.preventDefault();
      openWindow(card.members[0].agent.key);
      return;
    } else if (event.code === 'KeyL' && !event.repeat) {
      event.preventDefault();
      showPage('rules');
      return;
    } else if (event.code === 'KeyI' && !event.repeat) {
      event.preventDefault();
      close();
      return;
    }
    if (had) paint();
  }, true);
  // A pick does not outlive the owner looking away, or a press anywhere but on its own card.
  window.addEventListener('blur', drop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) drop(); });
  root.addEventListener('pointerdown', (event) => {
    const node = event.target.closest?.('.desk-card');
    if (node?.dataset.card && node.dataset.card !== focus) {
      focus = node.dataset.card;
      chosen = null;
      paint();
    } else if (chosen && node?.dataset.card !== chosen.card) drop();
  }, true);

  return {
    open,
    close,
    isOpen: () => !root.hidden,
    page: () => page,
    showPage,
    update(next) {
      state = next;
      cards = deskCards(next);
      paint();
    },
    // Time passes without the bridge saying anything: the waits grow and the day's figures with them.
    tick: paint,
    waiting: () => cards.reduce((sum, card) => sum + card.members.length, 0),
    // The day in words, for Systems' head on the desk.
    meta() {
      const now = Date.now();
      const words = (fig) => (!fig?.waits ? 'No waits' : [
        `${fig.waits} wait${fig.waits === 1 ? '' : 's'}`,
        fig.medianMs === null ? '' : `median ${lasted(fig.medianMs).toLowerCase()}`,
        fig.worstMs === null ? '' : `worst ${lasted(fig.worstMs).toLowerCase()}`,
        `${fig.tooLong} past 10 min`,
        `${hoursLost(fig.lostMs)} agent-hours lost`,
        fig.deskShare === null ? '' : `${Math.round(fig.deskShare * 100)}% answered from the desk`,
      ].filter(Boolean).join('  \u00b7  '));
      const refused = state?.ledger?.refused ?? 0;
      return [
        ['Today', `${words(todayFigures(state, now))}${refused ? `  \u00b7  ${refused} answer${refused === 1 ? '' : 's'} refused because the question had changed` : ''}`],
        ['Yesterday', words(state?.ledger?.yesterday)],
        ['The week before today', words(state?.ledger?.week)],
      ];
    },
  };
}
