// The galaxy map: two thousand worlds on one screen, any of them a place to fly to. Each world is a
// seed, as every space's own is, so what the map promises is what the ship finds there: its name,
// where it lies in the arms, and its whole system all come from its number. The little globes are the
// worlds themselves, drawn once by the hangar's own planet (living/galaxy.webp) from these seeds.
// Drag and scroll to look about, click a world to read of it, and Fly there sends a ship.
// The owner's own spaces are on it too, ringed in green and always named: each at a place of its own,
// its globe drawn when the map first shows it, or at the world the owner has kept as its planet.
import { dice, seedOf, skyOf, systemOf } from './systems.js';

export const MANY = 2000;
export const ACROSS = 50;                           // globes along a row of the sheet they are kept on
const KINDS = { ocean: 'Ocean world', garden: 'Garden world', desert: 'Desert world', rocky: 'Bare rock', ice: 'Ice world', lava: 'Lava world', banded: 'Gas giant', storm: 'Storm giant', haze: 'Smog giant' };
const ARMS = 4;
const WIND = 4.4;                                   // radians an arm turns from the middle to the rim
const NEAREST = 0.018;                              // how far apart two worlds lie at least, the galaxy's radius being 1
const ZOOM = { least: 0.8, most: 26 };
const MINE = '#6dffa8';                             // what the owner's own planets are ringed and named in

const FIRST = ['Ka', 'Ve', 'Or', 'Ti', 'Mal', 'Sen', 'Ny', 'Ael', 'Bra', 'Cor', 'Dra', 'Eri', 'Fen', 'Gal', 'Hes', 'Ish', 'Jor', 'Kel', 'Lu', 'Mor', 'Nar', 'Oph', 'Pel', 'Qua', 'Rho', 'Sar', 'Tha', 'Um', 'Vor', 'Wyn', 'Xan', 'Yl', 'Zan'];
const MIDDLE = ['a', 'e', 'i', 'o', 'u', 'ari', 'ele', 'ino', 'ola', 'ura', 'and', 'est', 'ith', 'orr', 'ell', ''];
const LAST = ['dra', 'lis', 'mar', 'nis', 'phon', 'ros', 'seth', 'tis', 'via', 'xis', 'dor', 'gan', 'mire', 'nar', 'reth', 'sa', 'th', 'vane', 'wick', 'zar'];

// A thing every world must have one of its own of: tried until it is not taken.
function own(taken, make) {
  for (;;) {
    const made = make();
    if (taken.has(made)) continue;
    taken.add(made);
    return made;
  }
}

const cells = new Map();                            // the places taken, by squares NEAREST wide
const cell = (x, y) => Math.floor(x / NEAREST) + ',' + Math.floor(y / NEAREST);
// A place in the arms with nothing in it yet, which is then taken in `there`.
function placed(rand, there = [cells]) {
  const crowded = (x, y) => {
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        const at = cell(x + dx * NEAREST, y + dy * NEAREST);
        if (there.some((held) => (held.get(at) ?? []).some(([a, b]) => Math.hypot(a - x, b - y) < NEAREST))) return true;
      }
    }
    return false;
  };
  let x = 0;
  let y = 0;
  do {
    const out = 0.07 + 0.93 * rand() ** 0.62;
    const arm = (Math.floor(rand() * ARMS) / ARMS) * Math.PI * 2 + out * WIND;
    const off = (rand() + rand() + rand() - 1.5) * (0.42 + 0.35 * (1 - out)) + (rand() < 0.12 ? rand() * 6 : 0);   // most keep to an arm
    x = Math.cos(arm + off) * out;
    y = Math.sin(arm + off) * out;
  } while (crowded(x, y));
  const taking = there.at(-1);
  const at = cell(x, y);
  if (!taking.has(at)) taking.set(at, []);
  taking.get(at).push([x, y]);
  return { x, y };
}

// What the map says of a system.
function told(system) {
  const has = (id) => system.features.some((feature) => feature.id === id);
  const says = [KINDS[system.planet.kind], ['', 'one sun', 'two suns', 'three suns'][system.suns.length], system.planet.ring && 'ringed', has('belt') && 'a belt of rocks', has('comet') && 'a comet'].filter(Boolean);
  return { kind: system.planet.kind, says, ringed: !!system.planet.ring };
}

let all = null;
// Every world: { i, seed, name, kind, says, ringed, x, y, z }, x and y its place, the middle at 0
// and the rim at 1. Worked out the first time it is asked for.
export function worlds() {
  if (all) return all;
  const names = new Set();
  all = Array.from({ length: MANY }, (_, i) => {
    const seed = `galaxy/${i}`;
    const rand = dice(seedOf(`star/${i}`));
    const pick = (list) => list[Math.floor(rand() * list.length)];
    const name = own(names, () => pick(FIRST) + pick(MIDDLE) + pick(LAST));
    return { i, seed, name, ...told(systemOf(seed)), ...placed(rand) };
  });
  return all;
}

// The planets of the owner's own spaces, as the fleet stands (`state`, what the bridge said): worlds as
// above, each with `home`, its space { machine, workspace, label }. One kept off the map is that world,
// `kept`; any other has its seed for its `i`, its space's name, and `planet`, to draw its globe from.
export function homesOf(state) {
  const spaces = (state?.machines ?? []).flatMap((machine) => machine.workspaces.map((workspace) => ({
    home: { machine: machine.id, workspace: workspace.id, label: workspace.label }, world: workspace.home, ...skyOf(machine.id, workspace),
  })));
  const mine = new Map();
  worlds();                                         // which take their places first
  return spaces.sort((a, b) => (a.seed < b.seed ? -1 : 1)).map(({ home, world, seed, custom }) => {
    if (Number.isInteger(world) && world < MANY) return { ...worlds()[world], home, kept: true };
    const system = systemOf(seed, custom);
    return { i: seed, seed, custom, name: home.label, ...told(system), ...placed(dice(seedOf(`star/${seed}`)), [cells, mine]), planet: system.planet, home, kept: false };
  });
}

// The worlds of `list` a search leaves: every word in the name or in what is said of it. A space's own
// planet answers to its space's name, and to "yours".
export function found(words, list = worlds()) {
  const terms = words.toLowerCase().split(/\s+/).filter(Boolean);
  return list.filter((world) => {
    const text = `${world.name} ${world.says.join(' ')} ${world.home ? `yours ${world.home.label}` : ''}`.toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}

// `fly(world)` sends a ship and says whether one could go; `onChange` is told when the map opens or shuts.
// `globe(planet)` draws a planet's globe on a canvas; `space()` is the space a world would be kept for,
// { machine, workspace, label }, or null; `keep(space, i)` keeps world i as its planet, or with null
// gives it its first one back.
export function createGalaxy({ fly, globe: drawn, space, keep, typing, onChange }) {
  const make = (tag, id, parent) => {
    const made = document.createElement(tag);
    if (id) made.id = id;
    parent?.append(made);
    return made;
  };
  const root = make('section', 'galaxy', document.body);
  root.hidden = true;
  root.setAttribute('aria-label', 'Galaxy map');
  const canvas = make('canvas', 'galaxy-sky', root);
  const g = canvas.getContext('2d');
  const head = make('header', '', root);
  make('h2', '', head).textContent = 'Galaxy';
  const line = make('p', 'galaxy-line', head);
  line.setAttribute('role', 'status');
  const search = make('input', 'galaxy-search', head);
  Object.assign(search, { type: 'search', placeholder: 'Name, ocean, ringed, two suns', autocomplete: 'off', spellcheck: false });
  search.setAttribute('aria-label', 'Find a world');
  const card = make('article', 'galaxy-card', root);
  card.hidden = true;
  const face = make('canvas', '', card);
  const title = make('h3', '', card);
  const says = make('p', '', card);
  const go = make('button', '', card);
  go.type = 'button';
  go.textContent = 'Fly there';
  const settle = make('button', 'galaxy-keep', card);
  settle.type = 'button';

  const view = { x: 0, y: 0, zoom: 1 };
  let state = null;                                 // the fleet, as the bridge last told it
  let known = '';                                   // what of it the map stands on
  let homes = [];
  let every = [];                                   // all there is on the map: the worlds, then the planets of the owner's spaces
  const faces = new Map();                          // the globes of those, by what they are drawn from; null while one is coming
  let facing = false;
  let shown = [];                                   // the worlds the search leaves
  let lit = new Set();
  let picked = null;
  let over = null;
  let sheet = null;                                 // the globes, and a smaller copy for when they are small on screen
  let little = null;
  let haze = null;
  let asked = false;
  let frame = 0;

  // The glow of the arms, worked out once: soft light where the worlds gather, added up in full
  // numbers and grained a little, so it shows no steps.
  function glow() {
    const side = 320;
    const mid = side / 2;
    const reach = side * 0.42;
    const sum = new Float32Array(side * side * 3);
    const puff = (x, y, r, color, amount) => {
      for (let py = Math.max(0, Math.floor(y - r * 3)); py < Math.min(side, y + r * 3); py += 1) {
        for (let px = Math.max(0, Math.floor(x - r * 3)); px < Math.min(side, x + r * 3); px += 1) {
          const light = amount * Math.exp(-((px - x) ** 2 + (py - y) ** 2) / (r * r));
          for (let c = 0; c < 3; c += 1) sum[(py * side + px) * 3 + c] += color[c] * light;
        }
      }
    };
    for (const { x, y, i } of worlds()) puff(mid + x * reach, mid + y * reach, 5 + (i % 5) * 1.6, i % 7 ? [52, 84, 150] : [150, 66, 104], 0.055);
    puff(mid, mid, reach * 0.3, [255, 206, 148], 0.42);
    puff(mid, mid, reach * 0.085, [255, 236, 206], 0.75);
    const made = Object.assign(document.createElement('canvas'), { width: side, height: side });
    const pen = made.getContext('2d');
    const picture = pen.createImageData(side, side);
    const rand = dice(seedOf('galaxy glow'));
    for (let k = 0; k < side * side; k += 1) {
      for (let c = 0; c < 3; c += 1) picture.data[k * 4 + c] = Math.floor(255 * (1 - Math.exp(-sum[k * 3 + c] / 255)) + rand());
      picture.data[k * 4 + 3] = 255;
    }
    pen.putImageData(picture, 0, 0);
    return made;
  }

  async function fetchFaces() {
    asked = true;
    const answer = await fetch(new URL('./living/galaxy.webp', import.meta.url));
    if (!answer.ok) throw new Error(`the globes did not come (${answer.status})`);
    const blob = await answer.blob();
    sheet = await createImageBitmap(blob);
    little = await createImageBitmap(sheet, { resizeWidth: sheet.width / 4, resizeHeight: sheet.height / 4, resizeQuality: 'high' });
    paint();
    describe();
  }

  const unit = () => Math.min(canvas.width, canvas.height) * 0.47 * view.zoom;             // the galaxy's radius in pixels
  const size = () => Math.max(unit() * NEAREST * 0.47, Math.min(unit() * 0.0125, 5 * (canvas.width / window.innerWidth)));   // and a globe's: big enough to see from afar, never over its neighbour up close
  const place = (world) => [canvas.width / 2 + (world.x - view.x) * unit(), canvas.height / 2 + (world.y - view.y) * unit()];

  const lookOf = ({ planet }) => `${planet.kind}/${planet.hue}/${planet.seed}`;
  function globe(pen, world, x, y, r) {
    if (world.planet) {
      const face = faces.get(lookOf(world));
      if (face) pen.drawImage(face, x - r, y - r, r * 2, r * 2);
      else {
        pen.fillStyle = `hsl(${world.planet.hue} 30% 45%)`;       // until it has been drawn
        pen.beginPath();
        pen.arc(x, y, r * 0.9, 0, 7);
        pen.fill();
      }
      return;
    }
    const from = r * 2 > sheet.width / ACROSS / 3 ? sheet : little;
    const tile = from.width / ACROSS;
    pen.drawImage(from, (world.i % ACROSS) * tile, Math.floor(world.i / ACROSS) * tile, tile, tile, x - r, y - r, r * 2, r * 2);
  }

  // Draw the globes of the owner's planets that have none yet, one after another while the map is up.
  async function fetchHomes() {
    if (facing) return;
    facing = true;
    for (let next; !root.hidden && (next = homes.find((world) => world.planet && !faces.has(lookOf(world))));) {
      const look = lookOf(next);
      faces.set(look, null);
      try {
        faces.set(look, await drawn(next.planet));
      } catch (error) {
        console.error('FAILED: a planet on the galaxy map has no globe.', error);
      }
      paint();
      describe();
    }
    facing = false;
  }

  // Half of a world's ring, from `at` round: the far half goes behind the globe, the near half before it.
  function ring(x, y, r, at) {
    g.strokeStyle = 'rgba(226,214,190,0.7)';
    for (const [out, wide] of [[1.45, 0.13], [1.68, 0.07]]) {
      g.lineWidth = r * wide;
      g.beginPath();
      g.ellipse(x, y, r * out, r * out * 0.24, -0.3, at, at + Math.PI);
      g.stroke();
    }
  }

  function draw() {
    frame = 0;
    if (root.hidden) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const [w, h] = [Math.round(window.innerWidth * ratio), Math.round(window.innerHeight * ratio)];
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    g.fillStyle = '#02040a';
    g.fillRect(0, 0, w, h);
    haze ??= glow();
    const wide = unit() / 0.42;
    g.imageSmoothingQuality = 'high';
    g.globalAlpha = Math.min(1, 1.6 / Math.sqrt(view.zoom));
    g.globalCompositeOperation = 'lighter';
    g.drawImage(haze, w / 2 - view.x * unit() - wide / 2, h / 2 - view.y * unit() - wide / 2, wide, wide);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    if (!sheet) return;
    const r = size();
    const named = r > 15 * ratio;
    const names = [];                               // over every globe, so none is lost behind the one below it
    g.font = `700 ${13 * ratio}px "DIN Condensed", "Avenir Next Condensed", "Arial Narrow", sans-serif`;
    g.textAlign = 'center';
    for (const world of every) {
      if (world.home) continue;
      const [x, y] = place(world);
      if (x < -r * 3 || y < -r * 3 || x > w + r * 3 || y > h + r * 3) continue;
      const on = lit.has(world.i);
      g.globalAlpha = on ? 1 : 0.1;
      if (world.ringed) ring(x, y, r, Math.PI);
      globe(g, world, x, y, r);
      if (world.ringed) ring(x, y, r, 0);
      if (named && on) names.push([world.name.toUpperCase(), x, y + r + 16 * ratio]);
    }
    // The owner's own over them all, big enough to find from afar.
    const mine = Math.max(r, 9 * ratio);
    for (const world of homes) {
      const [x, y] = place(world);
      g.globalAlpha = lit.has(world.i) ? 1 : 0.15;
      g.fillStyle = '#02040a';
      g.beginPath();
      g.arc(x, y, mine + 2 * ratio, 0, 7);
      g.fill();
      if (world.ringed) ring(x, y, mine, Math.PI);
      globe(g, world, x, y, mine);
      if (world.ringed) ring(x, y, mine, 0);
      g.strokeStyle = MINE;
      g.lineWidth = 2 * ratio;
      g.beginPath();
      g.arc(x, y, mine + 3 * ratio, 0, 7);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.lineWidth = 3 * ratio;
    g.strokeStyle = '#02040a';
    g.fillStyle = '#b9c9dc';
    for (const each of names) {
      g.strokeText(...each);
      g.fillText(...each);
    }
    // The names of the owner's own: every one that has room, the picked one's first.
    const said = [];
    g.font = `700 ${15 * ratio}px "DIN Condensed", "Avenir Next Condensed", "Arial Narrow", sans-serif`;
    g.lineWidth = 4 * ratio;
    for (const world of [...homes].sort((a, b) => (b === picked) - (a === picked) || (b === over) - (a === over))) {
      if (!lit.has(world.i)) continue;
      const [x, y] = place(world);
      const text = world.home.label.toUpperCase();
      const half = g.measureText(text).width / 2 + 4 * ratio;
      const below = y + mine + 20 * ratio;
      if (said.some(([ax, ay, wide]) => Math.abs(ax - x) < wide + half && Math.abs(ay - below) < 17 * ratio)) continue;
      said.push([x, below, half]);
      g.strokeStyle = '#02040a';
      g.strokeText(text, x, below);
      g.fillStyle = MINE;
      g.fillText(text, x, below);
    }
    for (const [world, color] of [[over, '#7ccbff'], [picked, '#ffb627']]) {
      if (!world) continue;
      const [x, y] = place(world);
      g.strokeStyle = color;
      g.lineWidth = 2 * ratio;
      g.beginPath();
      g.arc(x, y, (world.home ? mine + 3 * ratio : r) + 5 * ratio, 0, 7);
      g.stroke();
      if (named || (world.home && !world.kept)) continue;
      g.font = `700 ${17 * ratio}px "DIN Condensed", "Avenir Next Condensed", "Arial Narrow", sans-serif`;
      g.lineWidth = 4 * ratio;
      g.strokeStyle = '#02040a';
      const above = y - (world.home ? mine + 3 * ratio : r) - 11 * ratio;
      g.strokeText(world.name.toUpperCase(), x, above);
      g.fillStyle = color;
      g.fillText(world.name.toUpperCase(), x, above);
    }
  }
  const paint = () => { frame ||= requestAnimationFrame(draw); };

  function describe() {
    const count = (n) => n.toLocaleString('en-US');
    line.textContent = shown.length === every.length ? [`${count(MANY)} worlds`, homes.length && `${homes.length} yours`].filter(Boolean).join('  ·  ') : `${count(shown.length)} of ${count(every.length)} worlds`;
    card.hidden = !picked;
    if (!picked) return;
    title.textContent = picked.name;
    says.textContent = [picked.kept && `${picked.home.label}'s planet`, picked.home && !picked.kept && 'Yours', ...picked.says].filter(Boolean).join('  ·  ');
    const can = keeping();
    settle.hidden = !can;
    if (can) settle.textContent = can.i === null ? `Give ${can.space.label} its first planet back` : `Make it ${can.space.label}'s planet`;
    if (!sheet) return;
    const tile = sheet.width / ACROSS;
    Object.assign(face, { width: tile, height: tile });
    globe(face.getContext('2d'), picked, tile / 2, tile / 2, tile / 2);
  }

  // What the card's second button would do with the world picked: keep it for the space the owner is
  // with, or let go of one that is kept. Null for a space's first planet, and with no space to keep for.
  function keeping() {
    if (!picked || (picked.home && !picked.kept)) return null;
    if (picked.kept) return { space: picked.home, i: null };
    const to = space();
    return to && { space: to, i: picked.i };
  }
  async function settleOn() {
    const can = keeping();
    if (!can || settle.disabled) return;
    settle.disabled = true;
    await keep(can.space, can.i);
    settle.disabled = false;
  }

  // Take the fleet as it stands now. The map is worked out again only when a space came, went, was
  // renamed or took another planet.
  function gather() {
    const now = JSON.stringify((state?.machines ?? []).map((machine) => [machine.id, machine.workspaces.map(({ id, label, system, home, custom }) => [id, label, system, home, custom])]));
    if (now === known) return;
    known = now;
    homes = homesOf(state);
    const kept = new Set(homes.map(({ i }) => i));
    every = [...worlds().filter(({ i }) => !kept.has(i)), ...homes];
    const again = (world) => world && (every.find(({ i }) => i === world.i) ?? null);
    picked = again(picked);
    over = again(over);
    sift();
    fetchHomes();
  }

  // The next of the owner's own planets, one after another.
  let turn = -1;
  function mineNext() {
    if (!homes.length) return;
    if (search.value) {
      search.value = '';
      sift();
    }
    turn = (homes.indexOf(picked) >= 0 ? homes.indexOf(picked) + 1 : turn + 1) % homes.length;
    pick(homes[turn], 4);
  }

  // Take up a world, and bring it to the middle when `near` says how close to look.
  function pick(world, near = 0) {
    picked = world;
    if (world && near) Object.assign(view, { x: world.x, y: world.y, zoom: Math.max(view.zoom, near) });
    describe();
    paint();
  }

  function sift() {
    shown = found(search.value, every);
    lit = new Set(shown.map(({ i }) => i));
    if (picked && !lit.has(picked.i)) picked = null;
    if (search.value.trim() && shown.length && !picked) picked = shown[0];
    if (search.value.trim() && picked) {             // never one that is out of sight
      const [x, y] = place(picked);
      if (x < 0 || y < 0 || x > canvas.width || y > canvas.height) Object.assign(view, { x: picked.x, y: picked.y });
    }
    describe();
    paint();
  }

  // The world under a point of the screen, or the nearest within reach of it.
  function under(event) {
    const ratio = canvas.width / window.innerWidth;
    const [px, py] = [event.clientX * ratio, event.clientY * ratio];
    const own = homes.filter(({ i }) => lit.has(i)).map((world) => [world, Math.hypot(...place(world).map((v, k) => v - [px, py][k]))]).sort((a, b) => a[1] - b[1])[0];
    if (own && own[1] < Math.max(size(), 9 * ratio) + 5 * ratio) return own[0];      // they stand over the rest
    let best = null;
    let least = size() + 7 * ratio;
    for (const world of shown) {
      const [x, y] = place(world);
      const far = Math.hypot(x - px, y - py);
      if (far < least) {
        least = far;
        best = world;
      }
    }
    return best;
  }

  // Closer or further, the point under (x, y) staying where it is.
  function zoomBy(by, x = window.innerWidth / 2, y = window.innerHeight / 2) {
    const ratio = canvas.width / window.innerWidth;
    const [dx, dy] = [x * ratio - canvas.width / 2, y * ratio - canvas.height / 2];
    const before = unit();
    view.zoom = Math.min(ZOOM.most, Math.max(ZOOM.least, view.zoom * by));
    view.x += dx / before - dx / unit();
    view.y += dy / before - dy / unit();
    paint();
  }
  function moveBy(dx, dy) {
    const ratio = canvas.width / window.innerWidth;
    view.x = Math.min(1, Math.max(-1, view.x - (dx * ratio) / unit()));
    view.y = Math.min(1, Math.max(-1, view.y - (dy * ratio) / unit()));
    paint();
  }

  function show() {
    if (!root.hidden) return;
    document.exitPointerLock?.();
    root.hidden = false;
    gather();
    describe();
    paint();
    fetchHomes();
    if (!asked) fetchFaces().catch((error) => {
      asked = false;
      line.textContent = 'The map could not load. Close it and open it again.';
      console.error('FAILED: the galaxy map has no globes.', error);
    });
    onChange();
  }
  function hide() {
    if (root.hidden) return;
    root.hidden = true;
    search.blur();
    onChange();
  }
  function depart() {
    if (!picked) return;
    if (fly(picked)) hide();
  }
  function anyone() {
    const from = shown.length ? shown : every;
    pick(from[Math.floor(Math.random() * from.length)], 7);
  }

  let held = null;                                  // where a press began, and whether it has become a drag
  canvas.addEventListener('pointerdown', (event) => {
    held = { x: event.clientX, y: event.clientY, moved: false };
    canvas.setPointerCapture(event.pointerId);
    search.blur();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!held) {
      const now = under(event);
      canvas.style.cursor = now ? 'pointer' : 'grab';
      if (now !== over) {
        over = now;
        paint();
      }
      return;
    }
    if (!held.moved && Math.hypot(event.clientX - held.x, event.clientY - held.y) < 4) return;
    held.moved = true;
    canvas.style.cursor = 'grabbing';
    moveBy(event.movementX, event.movementY);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (held && !held.moved) pick(under(event));
    held = null;
  });
  canvas.addEventListener('pointercancel', () => { held = null; });
  canvas.addEventListener('dblclick', depart);
  root.addEventListener('wheel', (event) => {
    event.preventDefault();
    zoomBy(Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0022)), event.clientX, event.clientY);
  }, { passive: false });
  window.addEventListener('resize', paint);
  search.addEventListener('input', sift);
  go.addEventListener('click', depart);
  settle.addEventListener('click', settleOn);

  // While the map is up every key is its own, so nothing behind it hears one. Systems and search
  // listen before it does (corner.js, hud.js).
  const PAN = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] };
  window.addEventListener('keydown', (event) => {
    if (root.hidden || document.querySelector('dialog[open]') || event.key === 'Tab') return;
    event.stopImmediatePropagation();
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const { code } = event;
    const inBox = typing(event.target);
    if (code === 'Escape') {
      if (inBox && search.value) {
        search.value = '';
        sift();
      } else hide();
    } else if (code === 'Enter' || code === 'NumpadEnter') {
      if (event.target.closest?.('button')) return;  // it presses what the keyboard is on
      if (!event.repeat) depart();
    } else if (inBox) {
      return;
    } else if (code === 'KeyP') {
      if (!event.repeat) hide();
    } else if (code === 'KeyR') {
      anyone();
    } else if (code === 'KeyO') {
      mineNext();
    } else if (code === 'KeyL') {
      if (!event.repeat) settleOn();
    } else if (code === 'Slash') {
      search.focus();
    } else if (code === 'Equal' || code === 'NumpadAdd') {
      zoomBy(1.4);
    } else if (code === 'Minus' || code === 'NumpadSubtract') {
      zoomBy(1 / 1.4);
    } else if (PAN[code]) {
      moveBy(...PAN[code]);
    } else {
      return;
    }
    event.preventDefault();
  }, true);

  return {
    show, hide, isOpen: () => !root.hidden, anyone, depart, picked: () => picked, pick, mineNext, settleOn,
    keeping: () => Boolean(keeping()), any: () => homes.length > 0,
    update(next) {
      state = next;
      if (!root.hidden) gather();
    },
  };
}
