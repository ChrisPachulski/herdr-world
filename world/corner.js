// The corner: every screen's buttons, in one row at the top right, and its Systems page behind Y.
//
// The rule each screen follows (PRODUCT.md, "The corner"):
//   - Every action a screen offers is an icon button in the corner, all one size, in one row.
//   - They are ordered by importance, the most important outermost: a screen's power button
//     (red) is always the outermost, Systems sits just inside it, and the rest run inward from
//     there in falling order.
//   - A button shows its name and its key only on hover or keyboard focus.
//   - Y opens Systems over the whole screen: every option and every key of that screen. A
//     button's own key is listed there from the button itself, so the two cannot disagree.
//   - Nothing else on the screen explains a key: no key strip, legend or worded button.
//
// A screen is { tools, keys, meta }:
//   tools  [{ id, name, key, icon, act, power, when }] in falling importance; `when()` says
//          whether it is on offer now (default: always). `key` is what the owner presses. A tool
//          with `once`, a word this browser keeps it by, shows its name and key by itself for a few
//          seconds the first time it is ever on offer.
//   keys   [{ title, rows: [[keys, what], ...] }]: the screen's keys that are not buttons.
//   meta   () => [[label, value], ...]: what Systems shows at its head, read when it opens.
//   head   () => Node, optional: more for Systems' head, such as the open agent's gauges.

const SVG = 'http://www.w3.org/2000/svg';

// One stroke, one weight, on a 16 unit grid: the mock's icon set.
export const ICONS = {
  systems: ['M2 4h7M12 4h2M2 12h2M7 12h7', { circle: [[10.5, 4, 1.5], [5.5, 12, 1.5]] }],
  add: ['M8 3v10M3 8h10'],
  desk: ['M4.5 3h7l2.5 6v4H2V9zM2 9h3.5l1 1.8h3L10.5 9H14'],
  rules: ['M2 4l1.2 1.2L5.4 3M2 9l1.2 1.2L5.4 8M8 4.5h6M8 9.5h6M2.5 13.5h11.5'],
  search: ['M10.5 10.5 14 14', { circle: [[6.6, 6.6, 4.8]] }],
  takeOff: ['M8 12V3M4.5 6.5 8 3l3.5 3.5M3 13.5h10'],
  power: ['M5.2 4.2a5 5 0 1 0 5.6 0M8 2v6'],
  exit: ['M9.5 2.5h-6v11h6M7 8h7M11.5 5.5 14 8l-2.5 2.5'],
  home: ['M2.5 8 8 3l5.5 5M4.5 6.5V13h7V6.5'],
  skip: ['M2.5 4v8l5-4zM8.5 4v8l5-4z'],
  swap: ['M2.5 5.5h10M10 3l2.5 2.5L10 8M13.5 10.5h-10M6 8l-2.5 2.5L6 13'],
  swim: ['M2 4.2c1.5-1.4 2.7-1.4 4 0s2.7 1.4 4 0 2.6-1.4 4 0M8 7v6.5M5.5 11 8 13.5l2.5-2.5'],
  eye: ['M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z', { circle: [[8, 8, 2]] }],
  galaxy: ['M8 8c1-2.6 4.6-1.6 4.4 1.2M8 8c-1 2.6-4.6 1.6-4.4-1.2M12.6 4.2C10 1.6 5.4 2 3.4 5.2M3.4 11.8c2.6 2.6 7.2 2.2 9.2-1', { circle: [[8, 8, 1]] }],
  keep: ['M4 14V2.5M4 3h8.5l-2 3 2 3H4'],
  dice: ['M2.5 2.5h11v11h-11z', { circle: [[5.5, 5.5, 0.7], [10.5, 10.5, 0.7], [8, 8, 0.7]] }],
  helm: ['M8 1.5v3M8 11.5v3M1.5 8h3M11.5 8h3M3.4 3.4l2.1 2.1M10.5 10.5l2.1 2.1M12.6 3.4l-2.1 2.1M5.5 10.5l-2.1 2.1', { circle: [[8, 8, 3.5], [8, 8, 1]] }],
};

const SYSTEMS = { id: 'systems', name: 'Systems', key: 'Y', icon: 'systems' };

// The row as it stands left to right: the screen's tools from least to most important, then
// Systems, then power. Tools not on offer now are left out.
export function arrange(tools) {
  const on = tools.filter((tool) => !tool.when || tool.when());
  const power = on.filter((tool) => tool.power);
  const rest = on.filter((tool) => !tool.power);
  return [...rest.reverse(), SYSTEMS, ...power];
}

// What Systems lists: the buttons first, under the screen's own title, then the screen's keys.
// Every button is there whether or not it is on offer right now, so the page is the whole list.
export function listing(screen) {
  const buttons = [...screen.tools.filter((tool) => tool.power), SYSTEMS, ...screen.tools.filter((tool) => !tool.power)];
  return [{ title: screen.title ?? 'Buttons', rows: buttons.map((tool) => [tool.key, tool.name]) }, ...(screen.keys ?? [])];
}

function icon(name) {
  const [path, extra] = ICONS[name];
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(SVG, 'path');
  line.setAttribute('d', path);
  svg.append(line);
  for (const [cx, cy, r] of extra?.circle ?? []) {
    const dot = document.createElementNS(SVG, 'circle');
    dot.setAttribute('cx', cx);
    dot.setAttribute('cy', cy);
    dot.setAttribute('r', r);
    svg.append(dot);
  }
  return svg;
}

// Each key in a `keys` cell gets a cap of its own: 'Shift N' is one chord, 'W A S D' four keys.
function caps(text) {
  const cell = document.createElement('span');
  cell.className = 'caps';
  for (const part of String(text).split(' / ')) {
    if (cell.childElementCount) {
      const or = document.createElement('span');
      or.className = 'or';
      or.textContent = '/';
      cell.append(or);
    }
    const cap = document.createElement('kbd');
    cap.textContent = part;
    cell.append(cap);
  }
  return cell;
}

export function createCorner({ typing }) {
  const row = document.createElement('div');
  row.id = 'corner';
  row.setAttribute('role', 'toolbar');
  row.setAttribute('aria-label', 'Buttons');
  row.hidden = true;
  const sheet = document.createElement('section');
  sheet.id = 'systems';
  sheet.setAttribute('aria-label', 'Systems');
  sheet.hidden = true;
  document.body.append(sheet, row);

  let screen = null;
  let drawn = '';
  const buttons = new Map();

  function button(tool) {
    const made = document.createElement('button');
    made.type = 'button';
    made.className = tool.power ? 'corner-power' : '';
    made.setAttribute('aria-label', tool.name);
    made.setAttribute('aria-keyshortcuts', tool.key.split(' / ').map((key) => key.replace(/ /g, '+')).join(' '));  // 'N / H' is either key
    const tip = document.createElement('span');
    tip.className = 'corner-tip';
    tip.append(tool.name, ' ', caps(tool.key));
    made.append(icon(tool.icon), tip);
    made.addEventListener('click', () => (tool === SYSTEMS ? toggle() : tool.act()));
    return made;
  }

  const TOLD = 7000;                                // milliseconds a tool shows its name by itself the first time
  function tellOnce(tool, made) {
    try {
      if (localStorage.getItem(tool.once)) return;
      localStorage.setItem(tool.once, 'yes');
    } catch { return; }
    made.dataset.told = 'yes';
    setTimeout(() => delete made.dataset.told, TOLD);
  }

  function paintRow() {
    const tools = screen ? arrange(screen.tools) : [];
    const ids = tools.map((tool) => tool.id).join(' ');
    row.hidden = !screen;
    if (!screen) document.body.style.setProperty('--corner-n', '0');
    if (ids === drawn) return;
    drawn = ids;
    buttons.clear();
    row.replaceChildren(...tools.map((tool) => {
      const made = button(tool);
      buttons.set(tool.id, made);
      if (tool.once) tellOnce(tool, made);
      return made;
    }));
    buttons.get('systems')?.setAttribute('aria-pressed', String(!sheet.hidden));
    document.body.style.setProperty('--corner-n', String(screen ? tools.length : 0));  // world.css keeps #link clear of the row
  }

  function paintSheet() {
    const head = document.createElement('header');
    const title = document.createElement('h2');
    title.textContent = 'Systems';
    const meta = document.createElement('dl');
    for (const [label, value] of screen.meta?.() ?? []) {
      const pair = document.createElement('div');
      const name = document.createElement('dt');
      name.textContent = label;
      const said = document.createElement('dd');
      said.textContent = value;
      pair.append(name, said);
      meta.append(pair);
    }
    const extra = screen.head?.();                 // a screen's own picture of itself, such as an agent's gauges
    head.append(title, meta, ...(extra ? [extra] : []));
    const columns = document.createElement('div');
    columns.className = 'systems-columns';
    for (const group of listing(screen)) {
      const block = document.createElement('section');
      const name = document.createElement('h3');
      name.textContent = group.title;
      const list = document.createElement('dl');
      for (const [keys, what] of group.rows) {
        const pair = document.createElement('div');
        const term = document.createElement('dt');
        term.append(caps(keys));
        const said = document.createElement('dd');
        said.textContent = what;
        pair.append(term, said);
        list.append(pair);
      }
      block.append(name, list);
      columns.append(block);
    }
    sheet.replaceChildren(head, columns);
  }

  function open() {
    if (!screen) return;
    paintSheet();
    sheet.hidden = false;
    document.body.dataset.systems = 'open';
    document.exitPointerLock?.();
    buttons.get('systems')?.setAttribute('aria-pressed', 'true');
  }

  function close() {
    if (sheet.hidden) return;
    sheet.hidden = true;
    delete document.body.dataset.systems;
    buttons.get('systems')?.setAttribute('aria-pressed', 'false');
  }

  function toggle() {
    if (sheet.hidden) open();
    else close();
  }

  // Ahead of every other listener: Y and Esc belong to Systems while it is open, and nothing
  // else reaches the world behind it then (no walking off while reading).
  window.addEventListener('keydown', (event) => {
    if (document.querySelector('dialog[open]') || !screen || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.code === 'KeyY' && !typing(event.target)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) toggle();
      return;
    }
    if (sheet.hidden) return;
    if (event.code === 'Tab') return;
    event.stopImmediatePropagation();
    if (event.code === 'Escape') {
      event.preventDefault();
      close();
    }
  }, true);

  return {
    // The screen on show now, or null for none: the row is left alone if it is the same one.
    show(next) {
      if (next !== screen) close();
      screen = next;
      paintRow();
    },
    open,
    close,
    isOpen: () => !sheet.hidden,
    row,
  };
}
