// The answering desk's queue: every waiting question in the fleet as one list of cards, oldest
// first, with questions that are truly the same joined into one card that lists every pane it
// would go to. The bridge uses the same keys to tell questions apart in its log, so this file
// knows nothing of the page: it only reads the fleet's picture.
import { nameOf } from './words.js';

const flat = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
// What it wants to do is compared word for word, line for line; only the spaces a terminal
// leaves at a line's end, and blank lines, are let go.
const lines = (text) => String(text ?? '').split('\n').map((line) => line.replace(/\s+$/, '')).filter((line) => line.trim()).join('\n');

// Whether a waiting agent's question has been read well enough to answer from a card: it has
// its receipt from the bridge, the words of a question, and answers to pick from.
export function readable(dialog) {
  return Boolean(dialog && !dialog.error && dialog.revision && flat(dialog.question) && ((dialog.options ?? []).length || (dialog.choices ?? []).some((choice) => choice.on)));
}

// What makes a question the question it is: the agent tool asking, its words, what it wants to
// do, why, and every answer on offer. Two agents asking this of the same thing are asking the
// same question. A dialog that shows nothing of what it wants to do ("Do you want to proceed?"
// and no more) says too little to be the same as another by its words alone, so it also carries
// its machine, its folder and the lines above the question.
// Gives '' for a question that has not been read: such a one is never the same as any other.
export function questionKey(kind, dialog, where = {}) {
  if (!dialog || dialog.error || !flat(dialog.question)) return '';
  const wants = lines(dialog.wants);
  const parts = [
    flat(kind).toLowerCase(),
    flat(dialog.question),
    wants,
    flat(dialog.why),
    (dialog.options ?? []).map((option) => [option.key, flat(option.label), flat(option.detail)]),
    (dialog.choices ?? []).map((choice) => flat(choice.label)),
  ];
  if (!wants) parts.push(flat(where.machine), flat(where.folder), (dialog.context ?? []).map(flat));
  return JSON.stringify(parts);
}

// What makes two waiting questions one card: the same question, with the same answer under the
// pointer where the answers are a list worked with the arrow keys, since Enter must accept the
// same thing in every pane it goes to.
export function groupKey(kind, dialog, where = {}) {
  const key = questionKey(kind, dialog, where);
  if (!key || !readable(dialog)) return '';
  const on = (dialog.choices ?? []).findIndex((choice) => choice.on);
  return `${key}#${on}`;
}

// The answers a card offers, as the session window offers them (answer-keys.js): each answer the
// bridge read, by the number printed beside it or its place in a list with no numbers. The last
// is always Esc. `what` is what a press asks the bridge for: which answer, never which key; the
// bridge works out the keys and checks the question again before each (bridge/dialog/answer.mjs).
// A question that could not be read offers none: it is answered from its own window, where the
// foot of its screen is shown.
export function answersOf(dialog) {
  if (!readable(dialog)) return [];
  const options = dialog.options ?? [];
  const on = (dialog.choices ?? []).find((choice) => choice.on);
  const list = options.length
    ? options.map((option, i) => ({ key: option.key || String(i + 1), cap: option.key || String(i + 1), label: option.label, detail: option.detail ?? '', what: { answer: i } }))
    : [{ key: 'up', cap: 'Up', label: 'Answer above', detail: '', what: { keys: ['up'] } }, { key: 'down', cap: 'Down', label: 'Answer below', detail: '', what: { keys: ['down'] } }, { key: 'enter', cap: 'Enter', label: `Accept \u201c${on.label}\u201d`, detail: '', what: { keys: ['enter'] } }];
  return [...list, { key: 'esc', cap: 'Esc', label: 'Cancel', detail: '', what: { keys: ['esc'] } }].map((answer) => ({ ...answer, say: answer.key === 'esc' ? 'Esc' : `${answer.cap} ${answer.label}` }));
}

// Every waiting session on a machine that answers, as cards: oldest wait first. A card is one
// question and its `members`, each { machine, workspace, agent }, oldest first; `since` is its
// oldest member's, and `approx` says that time is only a floor. `sig` changes whenever anything
// a decision was made on changes: who is in the card, their state's number or their question.
export function deskCards(state) {
  if (!state) return [];
  const cards = new Map();
  for (const machine of state.machines) {
    if (!machine.online) continue;
    for (const workspace of machine.workspaces) {
      for (const agent of workspace.agents) {
        if (agent.status !== 'blocked') continue;
        const group = groupKey(agent.kind, agent.dialog, { machine: machine.id, folder: agent.folder });
        const key = group || `alone:${agent.key}`;
        if (!cards.has(key)) cards.set(key, { key, dialog: agent.dialog ?? null, kind: agent.kind, readable: Boolean(group), members: [] });
        cards.get(key).members.push({ machine, workspace, agent });
      }
    }
  }
  return [...cards.values()].map((card) => {
    const members = card.members.sort((a, b) => a.agent.since - b.agent.since || a.agent.key.localeCompare(b.agent.key));
    return {
      ...card,
      members,
      since: members[0].agent.since,
      approx: members[0].agent.approx,
      // How far apart the sessions of one card are: on how many machines, in how many folders.
      machines: new Set(members.map((member) => member.machine.id)).size,
      folders: new Set(members.map((member) => member.agent.folder)).size,
      answers: answersOf(card.dialog),
      sig: members.map((member) => `${member.agent.key}:${member.agent.seq}:${member.agent.dialog?.revision ?? ''}`).join('|'),
    };
  }).sort((a, b) => a.since - b.since || a.key.localeCompare(b.key));
}

// Where an answer goes, in the words the owner is shown before it is sent: the session, its
// space and its machine, for each pane.
export function destination(member) {
  return `${nameOf(member.agent)} in ${member.workspace.label} on ${member.machine.name}`;
}

// The line that says what Enter would send and to whom, naming every pane it would go to.
export function confirmLine(say, members) {
  const to = members.map(destination);
  const list = to.length === 1 ? to[0] : `${to.length} sessions: ${to.join('; ')}`;
  return `Enter sends \u201c${say}\u201d to ${list}. Any other key drops it.`;
}
