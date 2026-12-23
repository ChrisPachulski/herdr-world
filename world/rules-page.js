// Advice on the answering desk, the page's part: the words beside a question, the control in
// Systems that turns them on, and the page of standing rules (R on the desk). The bridge works all
// of it out (bridge/advice.mjs, bridge/rules.mjs). A suggestion is only ever words: it is no
// button, and it never picks the answer it names. A rule is written into an agent's settings
// only after the owner has been shown the very line and the very file, and has then said so.

const make = (tag, words, kind) => {
  const node = document.createElement(tag);
  if (kind) node.className = kind;
  if (words) node.textContent = words;
  return node;
};
const many = (n, what) => n + ' ' + what + (n === 1 ? '' : 's');

// What stands beside a question: { head, lines }, or null when there is nothing to say. The branch
// an agent is on and what it has changed (bridge/facts.mjs) are said only on a card for one
// session, since each has its own folder. They are the repository's own words, put as text.
export function adviceWords(card) {
  const advice = card.dialog?.advice;
  if (!advice || card.dialog.sure === false || card.dialog.typing !== undefined) return null;
  const answer = advice.answer && card.answers.find((item) => item.key === advice.answer);
  const { changed } = advice;
  const more = changed ? changed.files - changed.names.length : 0;
  const on = typeof changed?.branch === 'string' ? 'On ' + (changed.branch || 'no branch') + (changed.ahead ? ', ' + many(changed.ahead, 'commit') + ' not pushed' : '') + '. ' : '';
  const lines = [
    [answer && 'Suggested: ' + answer.say + '.', advice.why].filter(Boolean).join(' '),
    advice.touches,
    changed && card.to.length === 1 && on + (changed.files ? 'Changed in its folder so far: ' + (changed.atLeast ? 'at least ' : '') + many(changed.files, 'file') + ', ' + changed.added + ' lines in and ' + changed.removed + ' out (' + changed.names.join(', ') + (more > 0 ? ' and ' + more + ' more' : '') + ').' : 'Nothing changed in its folder so far.'),
    advice.thinking && 'Asking Claude',
  ].filter(Boolean);
  return lines.length ? { head: !!answer, lines } : null;
}

// The replay in words: what these rules would have done to the log so far.
export function scoreWords({ score, ahead, rules, approved, since }) {
  if (!score.asked) return 'No question has been answered since the wait log began, so there is nothing to draw a rule from yet.';
  const from = new Date(since).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const asked = many(score.asked, 'question') + ' since ' + from;
  const lost = score.asked - score.known;
  const unknown = lost ? ' ' + lost + ' of them ' + (lost === 1 ? 'was' : 'were') + ' answered at the terminal, where the answer is not recorded.' : '';
  if (!rules.length && !approved.length) return asked + ', and no command yet with three yeses on two different days or more and not one no.' + unknown;
  const share = (n) => n + ' (' + Math.round(100 * n / score.asked) + '%)';
  return 'Of ' + asked + ', these rules would have answered ' + share(score.right) + ' as you did and ' + score.wrong + ' otherwise.' + unknown
    + ' With each day judged only by the days before it: ' + share(ahead.right) + ' as you did, ' + ahead.wrong + ' otherwise.';
}

const LEVELS = [
  ['off', 'off', 'No suggestions. Nothing is worked out or read for them.'],
  ['log', 'your past answers', 'What you answered before to the same thing, and the branch the agent is on and what it has changed in its folder. Nothing leaves your machines.'],
  ['claude', 'and Claude', 'For a question your past answers cannot speak to, Claude Haiku is sent the question, what it would run, the folder and the names of the changed files, on your own account, at most 40 times an hour.'],
];
const PICKED = 'A suggestion is words beside a question. It never picks or sends an answer.';

// The control at the head of Systems on the desk, drawn as the graphics level is.
export function createAdvicePick({ call }) {
  const root = make('div', '', 'graphics');
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Suggested answers');
  const row = make('div', '', 'graphics-levels');
  const line = make('p', '', 'graphics-line');
  // It keeps the room of its longest words, whatever it says, so nothing moves under the pointer.
  const said = make('span', PICKED, 'graphics-said');
  line.append(make('span', LEVELS[2][2], 'graphics-room'), said);
  let rest = PICKED;
  let level = 'off';
  const buttons = LEVELS.map(([id, name, words]) => {
    const button = make('button', name);
    button.type = 'button';
    button.setAttribute('aria-description', words);
    for (const event of ['pointerenter', 'focus']) button.addEventListener(event, () => { said.textContent = words; });
    for (const event of ['pointerleave', 'blur']) button.addEventListener(event, () => { said.textContent = rest; });
    button.addEventListener('click', async () => {
      const out = await call('/api/advice', { level: id }, 10000);
      rest = out.ok ? PICKED : out.error || 'The bridge did not answer.';
      if (out.ok) level = id;
      said.textContent = rest;
      paint();
    });
    row.append(button);
    return button;
  });
  function paint() {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(LEVELS[i][0] === level)));
  }
  root.append(make('span', 'Suggested answers', 'graphics-name'), row, line);
  paint();
  return {
    node: root,
    update(advice) {
      if (!advice) return;
      level = advice.level;
      buttons[2].disabled = !advice.claude;
      paint();
    },
  };
}

// The page of standing rules, over the desk.
export function createRules({ call, toast, shortOf, onChange }) {
  const root = make('section');
  root.id = 'rules';
  root.hidden = true;
  root.setAttribute('aria-labelledby', 'rules-title');
  const head = make('header');
  const title = make('h2', 'Standing rules');
  title.id = 'rules-title';
  const line = make('p', '', 'rules-line');
  line.setAttribute('role', 'status');
  head.append(title, line);
  const list = make('ol');
  list.tabIndex = -1;
  root.append(head, list);
  document.body.append(root);
  let asked = 0;

  function rowOf(rule, writes, approved) {
    const row = make('li');
    const side = make('div', '', 'rules-side');
    side.append(make('b', shortOf(rule.machine)), make('span', rule.tool === 'codex' ? 'Codex' : 'Claude Code'));
    const main = make('div', '', 'rules-main');
    main.append(make('h3', rule.says));
    main.append(make('p', 'You said yes ' + rule.yes + ' times on ' + many(rule.days, 'day') + ' and never no.' + (rule.unseen ? ' ' + rule.unseen + ' more answered at the terminal, not recorded.' : '')));
    main.append(make('code', rule.line));
    const fate = make('p', '', 'rules-fate');
    fate.setAttribute('role', 'status');
    if (writes) {
      const what = approved ? 'undo' : 'write';
      const first = approved ? 'Take it back' : 'Approve';
      const button = make('button', first);
      button.type = 'button';
      let read = null;                              // { file, line }: what the owner has been shown, and not yet said yes to
      const drop = () => {
        read = null;
        button.textContent = first;
        delete button.dataset.read;
      };
      button.addEventListener('blur', () => {
        if (!read) return;
        drop();
        fate.textContent = '';
      });
      button.addEventListener('click', async (event) => {
        if (event.detail > 1) return;               // the second half of a double click has read nothing
        const shown = read;
        drop();
        button.setAttribute('aria-busy', 'true');
        const out = shown ? await call('/api/rules', { do: what, id: rule.id, ...shown })
          : approved ? { ok: true, file: rule.file, line: rule.line } : await call('/api/rules', { do: 'look', id: rule.id });
        button.removeAttribute('aria-busy');
        if (!out.ok) fate.textContent = out.error || 'The bridge did not answer.';
        else if (shown) {
          toast((approved ? 'Taken out of ' : 'Written into ') + out.file);
          // It keeps its place in the list, so no other rule's button slides under the pointer.
          row.replaceWith(rowOf({ ...rule, file: out.file, approved: Date.now() }, writes, !approved));
          load(false);
          return;
        } else {
          read = { file: out.file, line: out.line };
          button.textContent = approved ? 'Take it out' : 'Write it';
          button.dataset.read = 'yes';
          fate.textContent = (approved ? 'This takes ' + out.line + ' out of ' : 'This writes ' + out.line + ' into ') + out.file + ' on ' + shortOf(rule.machine) + '.'
            + (approved ? '' : rule.tool === 'codex' ? ' New Codex sessions there will no longer ask.' : ' Claude Code there will no longer ask, sessions already running included.');
        }
        fate.dataset.bad = out.ok ? '' : 'yes';
      });
      main.append(button);
    }
    // Under the button, so that writing a rule moves no button.
    if (approved) main.append(make('p', 'Written ' + new Date(rule.approved).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) + ' into ' + rule.file));
    main.append(fate);
    row.append(side, main);
    return row;
  }

  // Read the rules; with rows false only the replay's line is written anew.
  async function load(rows = true) {
    const mine = (asked += 1);
    const out = await call('/api/rules', { do: 'list' });
    if (mine !== asked || root.hidden) return;
    if (!out.ok) {
      line.textContent = out.error || 'The bridge did not answer.';
      return;
    }
    line.textContent = scoreWords(out) + (out.writes || !out.rules.length ? '' : ' These are advice only: herdr-world writes them nowhere unless its fleet file says "rules": true.');
    if (rows) list.replaceChildren(...out.rules.map((rule) => rowOf(rule, out.writes, false)), ...out.approved.map((rule) => rowOf(rule, out.writes, true)));
  }

  function show() {
    root.hidden = false;
    line.textContent = 'Reading the log';
    list.replaceChildren();
    list.focus({ preventScroll: true });
    load();
    onChange();
  }
  function hide() {
    if (root.hidden) return;
    root.hidden = true;
    if (root.contains(document.activeElement)) document.activeElement.blur();
    onChange();
  }
  // While it is open the desk under it hears nothing; the browser's own keys, and those that
  // press the button the keyboard is on, pass.
  window.addEventListener('keydown', (event) => {
    if (root.hidden || document.querySelector('dialog[open]') || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.code === 'Tab' || event.key === 'Shift') return;
    event.stopImmediatePropagation();
    if (event.repeat && (event.code === 'Enter' || event.code === 'Space')) event.preventDefault();
    if (event.code !== 'Escape' && event.code !== 'KeyR') return;
    event.preventDefault();
    if (!event.repeat) hide();
  }, true);
  return { show, hide, isOpen: () => !root.hidden };
}
