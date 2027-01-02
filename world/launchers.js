// The owner's launchers: the words typed into a new tab's shell to start an agent. Grouped by
// the engine each one drives, so a list reads Claude, then Codex, Gemini and Grok, then the owner's
// own; and edited in place, where a sheet offers them. The bridge keeps an edited list for its
// machine (bridge/server.mjs, saveLaunchers) and offers it to every open page.

export const LAUNCHER = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/;   // as the bridge has it
const ENGINE = /^[A-Za-z][A-Za-z0-9 .+-]{0,23}$/;
const ORDER = ['Claude', 'Codex', 'Gemini', 'Grok'];         // the engines named first, in this order; others after, Other last

// A launcher's entry, with what differs on `machineId`'s own profile laid over it.
export function infoOf(state, name, machineId = null) {
  const entry = state?.launcherInfo?.[name] ?? {};
  return { engine: 'Other', checks: 'reviewed', says: '', runs: name, ...entry, ...(machineId ? entry.machines?.[machineId] ?? {} : {}) };
}

// The launchers by engine: [{ engine, names }], in the list's own order within each.
export function byEngine(state, names = state?.launchers ?? [], machineId = null) {
  const groups = new Map();
  for (const name of names) {
    const engine = infoOf(state, name, machineId).engine || 'Other';
    if (!groups.has(engine)) groups.set(engine, []);
    groups.get(engine).push(name);
  }
  const rank = (engine) => (engine === 'Other' ? 1e3 : ORDER.includes(engine) ? ORDER.indexOf(engine) : ORDER.length);
  return [...groups].map(([engine, list]) => ({ engine, names: list })).sort((a, b) => rank(a.engine) - rank(b.engine));
}

const ICON = {
  up: 'M4 10l4-4 4 4',
  down: 'M4 6l4 4 4-4',
  drop: 'M4 4l8 8M12 4l-8 8',
};

function make(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

function icon(kind, label) {
  const button = make('button', { type: 'button', className: 'le-icon' });
  button.setAttribute('aria-label', label);
  button.title = label;
  button.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${ICON[kind]}"/></svg>`;
  return button;
}

// The editor, drawn into `box`: one row a launcher, its name, engine, whether it skips the
// agent's own checks, and what it runs and does; rows move up and down, go, and are added.
// `save(list)` sends the list and resolves { ok, error }; `done()` is called on Save or Cancel.
export function editLaunchers(box, state, { save, done }) {
  const rows = (state?.launchers ?? []).map((name) => ({ name, ...infoOf(state, name) }));
  const engines = [...new Set([...ORDER, ...rows.map((row) => row.engine)].filter((engine) => engine && engine !== 'Other'))];
  const list = make('ol', { className: 'le-rows' });
  const note = make('p', { className: 'le-note', role: 'status' });
  const listId = `le-engines-${Math.random().toString(36).slice(2, 8)}`;
  const choices = make('datalist', { id: listId }, ...engines.map((engine) => make('option', { value: engine })));
  let busy = false;

  function say(tone, text) {
    note.textContent = text;
    if (tone) note.dataset.tone = tone;
    else delete note.dataset.tone;
  }

  function field(row, key, label, extra = {}) {
    const input = make('input', { type: 'text', value: row[key] ?? '', autocomplete: 'off', spellcheck: false, autocapitalize: 'off', ...extra });
    input.setAttribute('aria-label', label);
    input.addEventListener('input', () => {
      row[key] = input.value;
      say('', '');
    });
    return input;
  }

  function paint(focus = null) {
    list.replaceChildren(...rows.map((row, i) => {
      const name = field(row, 'name', 'Launcher, typed as it stands', { maxLength: 32, placeholder: 'alias', className: 'le-name' });
      const engine = field(row, 'engine', 'Engine it starts', { maxLength: 24, placeholder: 'engine', className: 'le-engine' });
      engine.setAttribute('list', listId);
      const risky = make('input', { type: 'checkbox', checked: row.checks === 'none' });
      risky.addEventListener('change', () => {
        row.checks = risky.checked ? 'none' : 'reviewed';
        item.dataset.risk = risky.checked;
      });
      const skip = make('label', { className: 'le-risk' }, risky, make('span', { textContent: 'Skips checks' }));
      const runs = field(row, 'runs', 'What it runs', { maxLength: 200, placeholder: 'the command behind it', className: 'le-runs' });
      const says = field(row, 'says', 'What it does, in a sentence', { maxLength: 300, placeholder: 'what it does, in a sentence', className: 'le-says' });
      const up = icon('up', `Move ${row.name || 'this launcher'} up`);
      const down = icon('down', `Move ${row.name || 'this launcher'} down`);
      const drop = icon('drop', `Remove ${row.name || 'this launcher'}`);
      up.disabled = i === 0;
      down.disabled = i === rows.length - 1;
      drop.disabled = rows.length === 1;
      up.addEventListener('click', () => move(i, -1, 'up'));
      down.addEventListener('click', () => move(i, 1, 'down'));
      drop.addEventListener('click', () => {
        rows.splice(i, 1);
        paint([Math.min(i, rows.length - 1), 'name']);
      });
      const item = make('li', { className: 'le-row' }, name, engine, skip, make('span', { className: 'le-moves' }, up, down, drop), runs, says);
      item.dataset.risk = row.checks === 'none';
      item.dataset.at = i;
      return item;
    }));
    if (focus) list.children[focus[0]]?.querySelector(focus[1] === 'name' ? '.le-name' : `[aria-label^="Move"][aria-label$="${focus[1]}"], .le-name`)?.focus();
  }

  function move(i, by, way) {
    const j = i + by;
    if (j < 0 || j >= rows.length) return;
    [rows[i], rows[j]] = [rows[j], rows[i]];
    paint();
    const target = list.children[j]?.querySelectorAll('.le-icon')[way === 'up' ? 0 : 1];
    (target && !target.disabled ? target : list.children[j]?.querySelector('.le-name'))?.focus();
  }

  const add = make('button', { type: 'button', className: 'le-add', textContent: 'Add a launcher' });
  add.addEventListener('click', () => {
    rows.push({ name: '', engine: '', checks: 'reviewed', says: '', runs: '' });
    paint([rows.length - 1, 'name']);
  });
  const cancel = make('button', { type: 'button', className: 'le-cancel', textContent: 'Cancel' });
  cancel.addEventListener('click', () => !busy && done());
  const keep = make('button', { type: 'button', className: 'le-save', textContent: 'Save launchers' });
  keep.addEventListener('click', async () => {
    if (busy) return;
    const entries = rows.map((row) => ({ name: row.name.trim(), engine: (row.engine ?? '').trim() || 'Other', checks: row.checks === 'none' ? 'none' : 'reviewed', says: (row.says ?? '').trim(), runs: (row.runs ?? '').trim() }));
    const bad = entries.findIndex((row) => !LAUNCHER.test(row.name));
    if (bad >= 0) {
      say('warn', entries[bad].name ? `“${entries[bad].name}” cannot be typed as one word. Use letters, digits, - and _, a letter first.` : 'Give the new launcher a name: the alias typed into the shell.');
      paint([bad, 'name']);
      return;
    }
    const names = entries.map((row) => row.name);
    const twice = names.findIndex((name, i) => names.indexOf(name) !== i);
    if (twice >= 0) {
      say('warn', `${names[twice]} is in the list twice.`);
      paint([twice, 'name']);
      return;
    }
    const odd = entries.findIndex((row) => !ENGINE.test(row.engine));
    if (odd >= 0) {
      say('warn', `“${entries[odd].engine}” is not an engine name: a word or two, a letter first.`);
      paint();
      box.querySelectorAll('.le-engine')[odd]?.focus();
      return;
    }
    busy = true;
    keep.disabled = true;
    say('busy', 'Saving.');
    const out = await save(entries);
    busy = false;
    keep.disabled = false;
    if (out?.ok) done();
    else say('warn', out?.error || 'The bridge did not answer. Nothing was changed.');
  });

  const head = make('div', { className: 'le-head' },
    make('span', { textContent: 'Launcher' }), make('span', { textContent: 'Engine' }), make('span', { textContent: '' }), make('span', { textContent: '' }));
  box.replaceChildren(make('div', { className: 'le' }, head, list, choices, make('div', { className: 'le-foot' }, add, note, cancel, keep)));
  box.onkeydown = (event) => {                     // one handler, however often the box is drawn into
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (!busy) done();
    }
  };
  paint([0, 'name']);
}
