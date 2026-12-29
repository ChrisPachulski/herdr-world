// The New space sheet: a ship from the stores, then the machine whose bay it goes to, then a
// folder there and a launcher. Any ship that no space holds can serve any machine; the one
// picked is projected over the ship podium while the sheet is open, and once the space is
// started droids bring it out of the stores to that machine's bay (tow.js). Opened by
// facing the podium and pressing F, with the New space button or Shift N from anywhere,
// and from the seat of a ship whose space has gone, with that ship and its bay chosen.
// The same sheet changes the ship a space is berthed with (C, facing that ship on the deck, or
// aboard it in its bay):
// it then shows only the ships in the stores, and the bridge does the swap (POST /api/ship).
// The bridge does the rest (bridge/server.mjs, startSpace): it makes the workspace, `cd`s
// its shell to the folder, types the launcher, and closes the workspace again if no agent
// comes up.
import { CATALOG as SHIPS } from './ships/catalog.js';
import { evenColumns } from './holofacts.js';
import { LAUNCHER, byEngine, infoOf, editLaunchers } from './launchers.js';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const shipName = (id) => SHIPS.find((ship) => ship.id === id)?.name ?? id;

// The space whose ship is to change, from the fleet picture: its machine, the ship it leaves,
// and the other spaces on that machine that share the ship and so move with it. `dark` when the
// machine is not answering: its ships stand dark on their berths, and can be changed all the
// same. Null when the space is gone.
export function swapOf(state, machineId, workspaceId) {
  const machine = state?.machines?.find((entry) => entry.id === machineId);
  const workspace = machine?.workspaces.find((entry) => entry.id === workspaceId);
  if (!workspace?.ship) return null;
  const sharing = machine.workspaces.filter((entry) => entry !== workspace && entry.ship === workspace.ship);
  return { machine, workspace, was: workspace.ship, sharing, dark: !machine.online };
}

// The sheet's line in Change ship: what leaves, what comes, and what moves with it. For a machine
// that is not answering it says so, since the new ship comes out as dark as the old one was.
export function swapLine({ machine, workspace, was, sharing, dark }) {
  const old = shipName(was);
  const along = !sharing.length ? ''
    : sharing.length === 1 ? `, and ${sharing[0].label}, which shares it, moves with it`
      : `, and the ${plural(sharing.length, 'other space', 'other spaces')} that share it move with it`;
  if (dark) return `${workspace.label} on ${machine.name} leaves the ${old} for the ship you pick${along}. ${machine.name} is not answering, so the new ship stands dark on the berth until it does.`;
  return `${workspace.label} on ${machine.name} leaves the ${old} for the ship you pick${along}. Droids take the ${old} back to the stores and bring the new one out to its berth.`;
}

// Change ship aboard: the space berthed with the ship the owner is in (`here`, from voyage.js),
// while that ship stands docked on its berth and its machine is answering, as { machine,
// workspace }; null otherwise. Several spaces sharing the ship give the first, as on the deck,
// and the rest move with it all the same (swapOf).
export function swapAboard(state, here) {
  if (!here?.docked) return null;
  const machine = state?.machines?.find((entry) => entry.id === here.machine);
  const workspace = machine?.online ? machine.workspaces.find((entry) => entry.ship === here.ship) : null;
  return workspace ? { machine: machine.id, workspace: workspace.id } : null;
}

// The toast once a new space has started. `unsent` ({ whose, why }) comes when the bridge that
// berths its machine could not be told the ship picked: the space is there, but that bridge may
// berth it with another ship until it answers and Change ship sets it.
export function startedLine({ ship, machine, waiting = false, unsent = null }) {
  if (unsent) return `The new space ${waiting ? 'opened on a question' : 'started'}, but ${unsent.whose || 'the bridge that berths it'} could not be told its ship, so it may be berthed with another. Change ship sets it once that bridge answers.`;
  return `${waiting ? 'The new space opened on a question. ' : ''}Droids are bringing the ${ship ?? 'ship'} out to ${machine ? `${machine}'s` : 'its'} bay`;
}

export function createFounder({ state, moving, launch, reship, saveLaunchers, recall, remember, toast, onPick, onOpen, onClose }) {
  const el = (id) => document.getElementById(id);
  const sheet = el('founder');
  // pick.swap is the one mark of Change ship: { machine, workspace, was } of the space whose
  // ship is to change, or null for a new space.
  let pick = { machine: null, ship: null, launcher: null, swap: null };
  const NEW = { title: el('founder-title').textContent, line: el('founder-line').textContent };
  let starting = false;
  let editing = false;                              // the launcher list is open for editing in place of the picks
  let shown = '';

  const machines = () => state()?.machines ?? [];
  const machineOf = (id) => machines().find((machine) => machine.id === id) ?? null;

  // The ships in the stores: in the fleet's order, those modelled on a real ship first.
  // One on its way in or out through the doors is left out until it is through.
  function free() {
    const away = moving?.() ?? new Set();
    const ids = (state()?.free ?? []).filter((id) => !away.has(id));
    return ids.map((id) => SHIPS.find((ship) => ship.id === id)).filter(Boolean).sort((a, b) => !!b.after - !!a.after);
  }

  // How many of a machine's berths a ship stands in, and how many it has.
  function berthsOf(machine) {
    const held = new Set(machine.workspaces.map((workspace) => workspace.ship).filter(Boolean)).size;
    const count = Number.isInteger(machine.berths) ? machine.berths : 8;
    return { held, count, spare: Math.max(0, count - held) };
  }

  const usable = (machine) => machine.online && berthsOf(machine).spare > 0;

  // The machine to offer first: the one asked for, the one this page's bridge runs on, or
  // the first that is up and has a berth to spare.
  function firstMachine(asked) {
    const list = machines();
    const host = list.find((machine) => machine.id === state()?.host || machine.name.toLowerCase() === (state()?.host ?? '').toLowerCase());
    return [list.find((machine) => machine.id === asked), host, ...list].find((machine) => machine && usable(machine))?.id ?? null;
  }

  function choice(group, id, value, checked, disabled, title, detail) {
    const label = document.createElement('label');
    label.className = 'pick';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = group;
    input.id = id;
    input.value = value;
    input.checked = checked;
    input.disabled = disabled;
    const name = document.createElement('b');
    name.textContent = title;
    label.append(input, name);
    if (detail) {
      const more = document.createElement('i');
      more.textContent = detail;
      label.append(more);
    }
    return label;
  }

  // Draw the lists again when what they show has changed, keeping the keyboard where it was.
  function paint() {
    const list = machines();
    const stores = free();
    const swap = pick.swap ? swapOf(state(), pick.swap.machine, pick.swap.workspace) : null;
    if (!stores.some((ship) => ship.id === pick.ship)) pick.ship = stores[0]?.id ?? null;
    if (!machineOf(pick.machine) || !usable(machineOf(pick.machine))) pick.machine = firstMachine(pick.machine);
    const machine = machineOf(pick.machine);
    const launchers = [...(state()?.launchers ?? [])].sort((a, b) => (b === recall()) - (a === recall()));
    if (!pick.launcher || (!launchers.includes(pick.launcher) && pick.launcher !== 'other')) pick.launcher = launchers[0] ?? 'other';
    onPick?.(sheet.open ? pick.ship : null);
    const key = JSON.stringify([pick, swap && swapLine(swap), starting, editing, stores.map((ship) => ship.id), list.map((entry) => [entry.id, entry.online, entry.workspaces.length, berthsOf(entry)]), launchers, state()?.launcherInfo]);
    if (key === shown) return;
    shown = key;
    const focused = sheet.contains(document.activeElement) ? document.activeElement.id : null;

    // Each ship by its name, and its class where the sheet has room (world.css); its class,
    // source, size and rooms are all on the projection.
    el('founder-ship-list').replaceChildren(...stores.map((ship) => Object.assign(choice('founder-ship', `founder-s-${ship.id}`, ship.id, ship.id === pick.ship, starting, ship.name, ship.role), { title: ship.role })));
    el('founder-ship-line').textContent = stores.length ? `${plural(stores.length, 'waits', 'wait')} in the stores; the one picked is projected` : 'Every ship holds a space. Close one, and its ship goes back to the stores.';
    // Change ship shows the ships alone: no machine, folder, name or launcher is asked for.
    el('founder-title').textContent = pick.swap ? 'Change ship' : NEW.title;
    el('founder-line').textContent = !pick.swap ? NEW.line : swap ? swapLine(swap) : 'That space is no longer there.';
    for (const part of ['founder-machines', 'founder-where', 'founder-launchers']) el(part).hidden = Boolean(pick.swap);
    if (pick.swap) sheet.dataset.mode = 'swap';     // world.css: the line at every height, the ships under it
    else delete sheet.dataset.mode;
    el('founder-machine-list').replaceChildren(...list.map((entry) => {
      const { spare, count } = berthsOf(entry);
      const detail = !entry.online ? 'Not answering' : spare ? `${plural(entry.workspaces.length, 'space', 'spaces')}  \u00b7  ${spare} of ${count} free` : `${plural(entry.workspaces.length, 'space', 'spaces')}  \u00b7  none free`;
      const row = choice('founder-machine', `founder-m-${entry.id}`, entry.id, entry.id === pick.machine, !usable(entry) || starting, entry.name, detail);
      row.dataset.state = !entry.online ? 'off' : spare ? 'up' : 'full';
      return row;
    }));
    evenMachines();
    el('founder-folder-label').textContent = machine ? `Folder on ${machine.name}` : 'Folder';
    el('founder-folder').disabled = !machine || starting;
    el('founder-name').disabled = !machine || starting;
    placeName();
    // Folders the machine's sessions already work in, offered as the field is typed in.
    const folders = machine ? [...new Set(machine.workspaces.flatMap((workspace) => workspace.agents.map((agent) => agent.folder)).filter(Boolean))].sort() : [];
    el('founder-folders').replaceChildren(...folders.map((folder) => Object.assign(document.createElement('option'), { value: folder })));
    // A row for each engine, its name in the label column and its launchers beside it, each
    // one's command and sentence on hover; one that skips the agent's own checks says so.
    el('founder-launcher-list').replaceChildren(...byEngine(state(), state()?.launchers ?? [], machine?.id).map(({ engine, names }) => {
      const row = document.createElement('div');
      row.className = 'engine';
      const label = document.createElement('span');
      label.textContent = engine;
      label.title = engine;
      const picks = document.createElement('div');
      picks.className = 'picks';
      picks.append(...names.map((name) => {
        const info = infoOf(state(), name, machine?.id);
        const risky = info.checks === 'none';
        const tile = choice('founder-launcher', `founder-l-${name}`, name, name === pick.launcher, starting, name, risky ? 'skips checks' : '');
        tile.title = [info.says, info.runs && info.runs !== name ? info.runs : ''].filter(Boolean).join('\n');
        if (risky) tile.dataset.risk = 'true';
        return tile;
      }));
      row.append(label, picks);
      return row;
    }));
    el('founder-launcher-list').hidden = editing;
    el('founder-other-row').hidden = editing;
    el('founder-launcher-edit').hidden = !editing;
    el('founder-edit').hidden = editing;
    el('founder-edit').disabled = starting;
    el('founder-other').disabled = starting;
    if (pick.swap) {
      el('founder-go').disabled = starting || !swap || !pick.ship;
      el('founder-go').textContent = starting ? 'Changing' : 'Change';
    } else {
      el('founder-go').disabled = starting || editing || !machine || !pick.ship;
      el('founder-go').textContent = starting ? 'Starting' : machine && pick.ship ? `Bring it out to ${machine.name}` : 'Start';
    }
    if (focused && el(focused) && !el(focused).disabled) el(focused).focus();
  }

  // The machines stand in an even grid: as many to a row as their longest name lets fit,
  // and the rows as near equal as that allows (five as three and two, not four and one).
  function evenMachines() {
    const list = el('founder-machine-list');
    const tiles = [...list.children];
    if (!tiles.length || !sheet.open || list.hidden) return;
    const room = list.clientWidth;                  // read first: laid out at their own widths, the tiles widen the list
    list.style.gridTemplateColumns = `repeat(${tiles.length}, max-content)`;
    const widest = Math.max(...tiles.map((tile) => tile.getBoundingClientRect().width));
    const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
    list.style.gridTemplateColumns = `repeat(${evenColumns(tiles.length, room, widest, gap)}, minmax(0, 1fr))`;
  }
  window.addEventListener('resize', () => requestAnimationFrame(evenMachines));

  // Until the owner names the space, the name field shows the one the folder would give it.
  function placeName() {
    const folder = el('founder-folder').value.trim().replace(/\/+$/, '');
    el('founder-name').placeholder = !folder ? 'the folder\u2019s name' : folder === '~' ? 'home' : folder.split('/').pop() || 'the folder\u2019s name';
  }

  function note(tone, text) {
    const line = el('founder-note');
    line.textContent = text;
    if (tone) line.dataset.tone = tone;
    else delete line.dataset.tone;
  }

  // `asked.swap` ({ machine, workspace }) opens it as Change ship for that space.
  function open(asked = {}) {
    if (sheet.open) return;
    const swap = asked.swap ? swapOf(state(), asked.swap.machine, asked.swap.workspace) : null;
    if (asked.swap && !swap) return;
    pick = { machine: asked.machine ?? null, ship: asked.ship ?? pick.ship, launcher: pick.launcher, swap: swap && { machine: swap.machine.id, workspace: swap.workspace.id, was: swap.was } };
    shown = '';
    if (!starting) note('', '');
    paint();
    if (document.pointerLockElement) document.exitPointerLock();
    sheet.showModal();
    paint();
    onOpen?.();
    evenMachines();                                 // after onOpen: the podium sets where the sheet stands
    // The keyboard starts where the first thing is left to do: the ship, unless one was asked for.
    (asked.ship && pick.machine && !starting && !pick.swap ? el('founder-folder') : el('founder-ship-list').querySelector('input:checked') ?? el('founder-ship-list').querySelector('input') ?? el('founder-cancel')).focus();
  }

  function close() {
    if (sheet.open) sheet.close();
  }

  // The launcher list opens for editing in the sheet itself; a save reaches every open page
  // through the fleet, so the picks are drawn again from what the bridge now holds.
  function edit(on) {
    editing = on;
    el('founder-edit').setAttribute('aria-expanded', String(on));
    if (on) {
      editLaunchers(el('founder-launcher-edit'), state(), {
        save: async (list) => {
          const out = await saveLaunchers(list);
          if (out.ok) note('', `Launchers saved: ${out.launchers.join(', ')}.`);
          return out;
        },
        done: () => edit(false),
      });
    }
    shown = '';
    paint();
    if (!on) el('founder-edit').focus();
  }

  // Change ship: the bridge moves the space, and any sharing its ship, to the one picked. The
  // fleet then shows the old ship towed in and the new one out (fleet.js).
  async function change() {
    const swap = swapOf(state(), pick.swap.machine, pick.swap.workspace);
    if (starting || !swap) return;
    if (!pick.ship) {
      note('warn', 'Every ship holds a space already. Close one first, and its ship goes back to the stores.');
      return;
    }
    starting = true;
    note('busy', `Changing ${swap.workspace.label} over to the ${shipName(pick.ship)}.`);
    paint();
    const out = await reship({ machine: swap.machine.id, workspace: swap.workspace.id, ship: pick.ship });
    starting = false;
    if (out.ok) {
      note('', '');
      close();
    } else {
      const said = out.error || 'The bridge did not answer.';
      note('warn', said);
      if (!sheet.open) toast(said);
    }
    shown = '';
    paint();
  }

  async function submit() {
    if (pick.swap) return change();
    const machine = machineOf(pick.machine);
    const folder = el('founder-folder').value.trim();
    const other = el('founder-other').value.trim();
    const launcher = other || (pick.launcher !== 'other' ? pick.launcher : '');
    const name = el('founder-name').value.replace(/\s+/g, ' ').trim();
    if (starting || !machine) return;
    if (!folder) {
      note('warn', `Write the folder on ${machine.name} first, for example ~/projects/thing.`);
      el('founder-folder').focus();
      return;
    }
    if (name.length > 60) {
      note('warn', 'A name is up to 60 characters.');
      el('founder-name').focus();
      return;
    }
    if (!pick.ship) {
      note('warn', 'Every ship holds a space already. Close one first, and its ship goes back to the stores.');
      return;
    }
    if (!LAUNCHER.test(launcher)) {
      note('warn', 'A launcher is one word, such as claude: the alias or command that starts the agent.');
      (other ? el('founder-other') : el('founder-launcher-list').querySelector('input') ?? el('founder-other')).focus();
      return;
    }
    starting = true;
    note('busy', `Starting ${launcher} in ${folder} on ${machine.name}${name ? ` as \u201c${name}\u201d` : ''}, berthed in ${shipName(pick.ship)}. This can take half a minute.`);
    paint();
    const out = await launch({ machine: machine.id, ship: pick.ship, folder, launcher, ...(name ? { name } : {}) });
    starting = false;
    if (out.ok) {
      remember(launcher);
      el('founder-folder').value = '';
      el('founder-name').value = '';
      el('founder-other').value = '';
      note('', '');
      close();
    } else {
      const said = out.error || 'The bridge did not answer.';
      note('warn', said);
      if (!sheet.open) toast(said);
    }
    shown = '';
    paint();
  }

  sheet.addEventListener('change', (event) => {
    const input = event.target;
    if (input.name === 'founder-machine') {
      pick.machine = input.value;
      el('founder-folder').value = '';
      placeName();
    } else if (input.name === 'founder-ship') {
      pick.ship = input.value;
    } else if (input.name === 'founder-launcher') {
      pick.launcher = input.value;
      el('founder-other').value = '';
    }
    note('', '');
    paint();
  });
  el('founder-folder').addEventListener('input', placeName);
  el('founder-other').addEventListener('input', () => {
    if (!el('founder-other').value.trim()) return;
    pick.launcher = 'other';
    for (const input of el('founder-launcher-list').querySelectorAll('input')) input.checked = false;
  });
  el('founder-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (!editing) submit();                         // Enter in the launcher editor never starts a space
  });
  el('founder-cancel').addEventListener('click', close);
  el('founder-edit').addEventListener('click', () => edit(true));
  // A click on the shade round the sheet closes it, as Esc does.
  sheet.addEventListener('click', (event) => {
    if (event.target === sheet) close();
  });
  sheet.addEventListener('close', () => {
    if (editing) edit(false);
    onPick?.(null);
    onClose?.();
  });
  // Keys pressed in the sheet stay in it: none of them walks, turns, takes off or gets out.
  sheet.addEventListener('keydown', (event) => event.stopPropagation());

  return {
    open,
    close,
    isOpen: () => sheet.open,
    update() {
      if (sheet.open) paint();
    },
  };
}
