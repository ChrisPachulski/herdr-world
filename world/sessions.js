// A single, searchable list, shared by the welcome screen and the in-session switcher.
// It only needs the bridge's picture and the ship names. It works without WebGL.
import { LONG, STATE_LABEL, nameOf, roster, sinceShort } from './words.js';
import { CATALOG } from './ships/catalog.js';

const names = new Map(CATALOG.map(({ id, name }) => [id, name]));
const priority = { blocked: 0, done: 1, long: 2, unknown: 3, working: 4, idle: 5 };

export function sessionRows(state, query, now) {
  if (!state) return [];
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return roster(state).flatMap((row) => {
    const { machine, workspace, agent, status } = row;
    if (!machine.online) return [];
    const long = status === 'working' && now - agent.since >= LONG;
    const label = long ? 'Long run' : STATE_LABEL[status];
    const ship = names.get(workspace.ship) ?? workspace.ship;
    const title = nameOf(agent);
    const question = status === 'blocked' ? agent.dialog?.question : '';
    const search = [title, agent.name, agent.kind, agent.pane, agent.folder, agent.tab?.label, machine.id, machine.name,
      machine.short, workspace.label, ship, question, status, label].join(' ').toLowerCase();
    if (!terms.every((word) => search.includes(word))) return [];
    return [{ ...row, long, label, title, question, ship, rank: priority[long ? 'long' : status] }];
  }).sort((a, b) => a.rank - b.rank);
}

// A first sighting (also after reconnect) is a baseline. No storm of old alerts.
export function arrivals(before, rows) {
  if (!before) return [];
  const known = new Map(before.map((row) => [row.agent.key, row.status]));
  return rows.filter(({ agent, status }) => (status === 'blocked' || status === 'done')
    && known.has(agent.key) && status !== known.get(agent.key));
}

function alerts() {
  const label = document.createElement('label');
  label.className = 'session-alerts';
  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  const words = document.createElement('span');
  label.append(toggle, words);
  const option = 'herdr-world-alerts';
  const api = globalThis.Notification;
  let failed = false;
  function describe() {
    toggle.disabled = !api || api.permission === 'denied' || failed;
    words.textContent = failed || !api ? 'Desktop alerts unavailable'
      : api.permission === 'denied' ? 'Desktop alerts blocked in this browser'
        : 'Notify me in the background when a session needs me or finishes';
  }
  try {
    toggle.checked = api?.permission === 'granted' && localStorage.getItem(option) === 'on';
  } catch { /* Remain off when preferences cannot be read. */ }
  describe();
  toggle.addEventListener('change', async () => {
    if (toggle.checked && api.permission !== 'granted') {
      toggle.disabled = true;
      try { toggle.checked = await api.requestPermission() === 'granted'; }
      catch { failed = true; toggle.checked = false; }
      describe();
    }
    try { localStorage.setItem(option, toggle.checked ? 'on' : 'off'); } catch { /* This tab only. */ }
  });
  function notify(changes) {
    if (!toggle.checked || !document.hidden || !changes.length || api?.permission !== 'granted') return;
    // Keep names, commands and questions off the operating system's lock screen.
    try {
      const waiting = changes.some((r) => r.status === 'blocked');
      const message = new api('herdr-world', { body: waiting ? 'A session needs you.' : 'A session finished.', tag: 'herdr-world' });
      message.onclick = () => { window.focus(); message.close(); };
    } catch {
      failed = true;
      toggle.checked = false;
      describe();
    }
  }
  return { label, notify };
}

export function createSessions({ open, release, hasDraft }) {
  const el = (id) => document.getElementById(id);
  const home = el('session-home');
  const sheet = el('session-picker');
  const list = el('session-list');
  const box = el('sessions');
  const search = el('session-search');
  const notices = alerts();
  let active = '';
  let rows = [];
  let previous = null;
  let shown = '';
  let state = null;
  let live = false;

  function highlight(key, scroll = false) {
    active = key;
    const index = rows.findIndex((r) => r.agent.key === key);
    const selected = list.children[index];
    list.querySelector('[aria-selected="true"]')?.setAttribute('aria-selected', 'false');
    if (selected) {
      selected.setAttribute('aria-selected', 'true');
      search.setAttribute('aria-activedescendant', selected.id);
      if (scroll) selected.scrollIntoView({ block: 'nearest' });
    } else {
      search.removeAttribute('aria-activedescendant');
    }
  }

  function pick(key) {
    if (!live || !rows.some((row) => row.agent.key === key)) return;
    close();
    open(key);
  }

  function rowButton(row, i) {
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1;
    button.id = 'session-row-' + i;
    button.dataset.status = row.long ? 'long' : row.status;
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', 'false');
    const add = (kind, text) => {
      const cell = document.createElement('span');
      cell.className = kind;
      cell.textContent = text;
      button.append(cell);
      return cell;
    };
    add('session-name', row.title);
    add('session-place', row.place);
    add('session-condition', row.label);
    add('session-age', row.age);
    if (row.question) add('session-question', row.question);
    if (row.draft) add('session-draft', 'Draft');
    button.title = [row.title, row.place, row.ship, row.agent.pane, row.question].filter(Boolean).join(' · ');
    button.disabled = !live;
    button.addEventListener('click', () => pick(row.agent.key));
    return button;
  }

  // Rows with a question are taller. End on a whole row when the board
  // opens, without assuming a font size or reading layout on every frame.
  function fit() {
    if (!list.firstElementChild || (!sheet.open && el('enter').hidden)) return;
    list.style.maxHeight = '';
    const room = list.clientHeight;
    let height = 0;
    for (const row of list.children) {
      const bottom = height + row.getBoundingClientRect().height;
      if (bottom > room + 0.5) break;
      height = bottom;
    }
    if (height > 0 && height < room) list.style.maxHeight = Math.ceil(height) + 'px';
  }
  window.addEventListener('resize', fit);

  function paint(reset = false) {
    if (!sheet.open && el('enter').hidden) return;
    const now = Date.now();
    rows = sessionRows(state, search.value, now).map((r) => ({
      ...r, place: r.workspace.label + ' · ' + r.machine.short,
      age: sinceShort(r.agent, now), draft: hasDraft(r.agent.key),
    }));
    const key = JSON.stringify([live, !!state, search.value, rows.map((r) =>
      [r.agent.key, r.title, r.place, r.label, r.ship, r.age, r.draft, r.question])]);
    const changed = key !== shown;
    if (changed) {
      shown = key;
      list.replaceChildren(...rows.map(rowButton));
      const empty = el('session-empty');
      empty.hidden = !!rows.length;
      empty.textContent = !state ? 'Reading the fleet…' : search.value.trim() ? 'No matching sessions.' : 'No sessions on the connected machines.';
    }
    if (changed || reset) fit();
    if (reset || !rows.some((r) => r.agent.key === active)) {
      highlight(rows[0]?.agent.key ?? '', true);
    } else if (active && !list.querySelector('[aria-selected="true"]')) highlight(active);
  }

  function show() {
    search.value = '';
    if (el('enter').hidden && !sheet.open) {
      sheet.append(box);
      sheet.showModal();
      release();
    }
    paint(true);
    search.focus();
  }

  function close() {
    if (sheet.open) sheet.close();
    home.append(box);
    search.value = '';
    active = '';
  }
  el('session-dismiss').addEventListener('click', close);
  sheet.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
  sheet.addEventListener('click', (event) => {
    if (event.target !== sheet) return;
    const r = sheet.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close();
  });
  search.addEventListener('input', () => paint(true));
  search.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) pick(active);
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key) && rows.length) {
      event.preventDefault();
      const step = event.key === 'ArrowUp' ? -1 : 1;
      const at = rows.findIndex((r) => r.agent.key === active);
      highlight(rows[(at + step + rows.length) % rows.length].agent.key, true);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      if (sheet.open) close();
      else {
        search.value = '';
        paint(true);
        search.blur();
      }
    }
  });
  box.addEventListener('keydown', (event) => event.stopPropagation());
  sheet.addEventListener('keydown', (event) => event.stopPropagation());

  return {
    show, close, paint, isOpen: () => sheet.open, alerts: notices.label,
    update(next, online) {
      state = next;
      live = online;
      const all = sessionRows(next, '', Date.now());
      const waiting = all.filter((r) => r.status === 'blocked').length;
      const page = next.demo ? 'herdr-world demo' : 'herdr-world';
      document.title = !online ? 'Offline · ' + page : waiting ? '(' + waiting + ') ' + page : page;
      if (online) notices.notify(arrivals(previous, all));
      previous = online ? all : null;
      paint();
    },
  };
}
