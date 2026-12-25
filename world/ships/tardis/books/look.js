// What each of the ship's books looks like, from its number: its size, what it is bound in, its
// leathers and cloths, its bands, rules, tools and labels, how rubbed and faded it is, and where the
// words go on its back. Sizes are in metres; a back is drawn from its foot's left corner up.
import { chance, subjectOf, setOf, nameOf, LARGE } from './titles.js';
import { REPAINTED } from './mended.js';

const pick = (from, u) => from[Math.floor(u * from.length)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// How a book is bound.
export const BOUND = { bands: 0, flat: 1, half: 2, cloth: 3, paper: 4, vellum: 5, jacket: 6, file: 7, odd: 8, limp: 9 };
const OF = Object.keys(BOUND);
// How often each is, subject by subject: in the order above.
const MIX = {
  history: [34, 12, 18, 22, 3, 6, 4, 1, 0, 0], worlds: [16, 10, 10, 18, 8, 2, 8, 4, 22, 2], time: [18, 10, 10, 18, 6, 3, 6, 5, 22, 2],
  physick: [32, 14, 18, 22, 4, 5, 3, 1, 1, 0], nature: [20, 12, 18, 36, 5, 2, 7, 0, 0, 0], cookery: [6, 4, 10, 42, 16, 2, 16, 2, 0, 2],
  crime: [2, 2, 4, 26, 42, 0, 24, 0, 0, 0], verse: [18, 18, 12, 28, 10, 4, 6, 0, 0, 4], manual: [2, 3, 8, 30, 18, 0, 2, 34, 3, 0],
  travel: [14, 10, 14, 38, 10, 2, 12, 0, 0, 0], novel: [14, 10, 14, 34, 14, 1, 13, 0, 0, 0], lives: [20, 10, 16, 30, 6, 1, 16, 0, 0, 1],
  medicine: [28, 12, 20, 26, 5, 5, 2, 2, 0, 0], thought: [34, 16, 16, 16, 7, 9, 2, 0, 0, 0], music: [12, 12, 18, 36, 14, 2, 4, 1, 0, 1],
  sport: [6, 5, 12, 46, 14, 0, 16, 1, 0, 0], hands: [2, 3, 8, 46, 20, 1, 17, 3, 0, 0], children: [2, 3, 6, 56, 14, 0, 19, 0, 0, 0],
  tongues: [24, 12, 20, 28, 9, 5, 1, 1, 0, 0], numbers: [28, 12, 20, 26, 6, 5, 1, 2, 0, 0], sea: [22, 12, 18, 32, 5, 5, 4, 2, 0, 0],
  myth: [24, 14, 14, 30, 6, 6, 4, 0, 2, 0], office: [8, 4, 28, 22, 10, 4, 0, 24, 0, 0], arts: [14, 12, 16, 36, 6, 2, 14, 0, 0, 0],
  pulp: [0, 0, 2, 12, 72, 0, 14, 0, 0, 0], odd: [16, 12, 16, 30, 10, 4, 8, 2, 1, 1],
};
const sums = Object.fromEntries(Object.entries(MIX).map(([k, mix]) => { let sum = 0; return [k, mix.map((m) => (sum += m))]; }));

const HIDE = ['#6E1D15', '#5A1512', '#83301C', '#541A1C', '#3E1614', '#1F4A35', '#183E2C', '#35583A', '#4A5228', '#1D3264', '#273E6C', '#182850', '#7C522A', '#8E6338', '#744622', '#5C3A1E', '#4C2C18', '#3C2416', '#58203E', '#3E1E40', '#1B545C', '#9A6A24', '#B07C3A', '#2C1C1A', '#1E1A1A', '#8A4A2A', '#A05A34', '#6A3A30'];
const CLOTH = ['#7E2A22', '#A03A2A', '#234A3A', '#3F6650', '#6B7A48', '#24406E', '#3C5E8C', '#6A8CA0', '#1E5E66', '#8A6A34', '#B08A44', '#C09A58', '#5A2A4C', '#7A4A6A', '#3A3A44', '#565660', '#8A8478', '#A89A7C', '#2A2420', '#C06A38', '#8E4A2A', '#4A2C22', '#97A08A', '#D0B884', '#38506A', '#702038', '#A8584A', '#516058'];
const PAPER = ['#D8622A', '#2E7A56', '#2A62A0', '#C8A02A', '#A82A2A', '#E4D8B8', '#E8E0CC', '#1E1E22', '#6A3A7A', '#2A8A92', '#D89A9A', '#B8C4A0', '#E0C060', '#7A9AB8', '#C84A5A', '#4A4A50', '#F0E8D4', '#8A6A50'];
const SHELL = ['#1A2A3A', '#2A1A30', '#0E2A2A', '#3A2A14', '#20222A', '#4A3A2A', '#123044', '#3A1220', '#1C3020', '#5A4A34'];
const PALE = ['#CDB88C', '#C2AA7A', '#D6C6A0', '#B89E6C', '#DCD0B0'];
const FILE = ['#4A4A48', '#2A2A2C', '#5A5A4A', '#3E4A3E', '#6A2A22', '#26364A', '#7A7060', '#8A8274'];
const LABEL = ['#150C08', '#5A130F', '#10301C', '#131C3C', '#3A1030', '#4A2C10', '#7A1E14', '#0E2E34'];
const FOIL = ['#E8B858', '#DDAA48', '#F0C878', '#D09C44', '#C88C3C'];
const TOP = ['#A88A5C', '#B89A6C', '#9C7E50', '#C4AA7C', '#8E7048', '#B09060'];

const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
// A dye as it came out that day: a little warmer or colder, deeper or paler.
const dyed = (hex, a, b, c, by = 1) => {
  const [r, g, u] = rgb(hex);
  const lift = 1 + (a - 0.56) * 0.46 * by;
  const warm = (b - 0.5) * 0.2 * by, gray = (0.08 + c * 0.22) * by, mean = (r + g + u) / 3;
  return [r * (1 + warm), g, u * (1 - warm)].map((v) => Math.round(clamp((v + (mean - v) * gray) * lift, 0, 255)));
};
const packed = ([r, g, b]) => r * 65536 + g * 256 + b;

// The great books, bound by hand: how, in what colour, and how thick, tall and deep each is shut.
const BOUND_BY_HAND = new Map(Object.entries({
  folio: ['bands', '#8A2A1C', 0.06, 0.35, 0.25], scribes: ['bands', '#4A1210', 0.1, 0.58, 0.43], dreams: ['flat', '#5A3420', 0.09, 0.42, 0.4],
  atlas: ['cloth', '#26386A', 0.055, 0.4, 0.3], journal: ['flat', '#4E2C1A', 0.03, 0.235, 0.17], diary: ['cloth', '#1C4290', 0.019, 0.168, 0.118], play: ['flat', '#3A1A16', 0.008, 0.29, 0.21],
  daybook: ['half', '#3E2A1A', 0.024, 0.19, 0.13], dispensary: ['half', '#24382E', 0.034, 0.19, 0.17],
}).map(([name, [bound, color, w, h, deep]]) => [LARGE[name], { bound, kind: BOUND[bound], a: rgb(color), w, h, deep, bands: bound === 'bands' ? 5 : 0, metal: 1, pale: false, foil: rgb(FOIL[0]), slip: null, ribbon: null }]));

// The binding of number n. A set's volumes share theirs, but for their width, height and wear.
export function lookOf(n, salt = REPAINTED[n] ?? 0) {
  const set = setOf(n);
  const lead = set ? set.first : n;
  const seed = lead * 8 + 3 + (set ? REPAINTED[lead] ?? 0 : salt) * 7919;
  const own = n * 8 + 5 + salt * 104729;
  const u = (k) => chance(seed, k);
  const mine = (k) => chance(own, k);
  const subject = subjectOf(lead);
  const mix = sums[subject];
  let kind = mix.findIndex((sum) => u(1) * mix.at(-1) < sum);
  if (set && kind === 4 && !set.long) kind = 3;
  if (set?.long && kind > 3) kind = u(2) < 0.6 ? 0 : 3;
  const bound = OF[kind];
  // Its format: a small one for the pocket, an ordinary one, a tall one, a folio.
  const f = u(3);
  let tall = f < 0.13 ? 0.168 + u(4) * 0.03 : f < 0.52 ? 0.2 + u(4) * 0.03 : f < 0.87 ? 0.229 + u(4) * 0.033 : f < 0.97 ? 0.262 + u(4) * 0.034 : 0.296 + u(4) * 0.022;
  if (bound === 'paper') tall = 0.176 + u(4) * 0.034;
  if (bound === 'file') tall = 0.24 + u(4) * 0.05;
  const thick = u(5);
  const slim = subject === 'verse' || subject === 'children' ? 0.72 : 1;
  let wide = { bands: 0.028 + thick ** 1.5 * 0.046, flat: 0.022 + thick ** 1.4 * 0.034, half: 0.026 + thick ** 1.4 * 0.044, cloth: 0.017 + thick ** 1.5 * 0.038, paper: 0.011 + thick ** 1.3 * 0.022, vellum: 0.018 + thick ** 1.4 * 0.04, jacket: 0.018 + thick ** 1.4 * 0.032, file: 0.034 + thick * 0.044, odd: 0.02 + thick ** 1.5 * 0.05, limp: 0.014 + thick * 0.024 }[bound] * slim;
  if (tall > 0.262) wide *= 1.2;
  if (set) {
    wide = clamp(wide * (0.86 + mine(6) * 0.3), 0.016, 0.09);
    tall += (mine(7) - 0.5) * 0.0036;
  }
  const from = { bands: HIDE, flat: HIDE, half: HIDE, cloth: CLOTH, paper: PAPER, vellum: PALE, jacket: PAPER, file: FILE, odd: SHELL, limp: PALE }[bound];
  const a = dyed(pick(from, u(8)), u(9), u(10), u(11));
  if (set) for (let c = 0; c < 3; c += 1) a[c] = Math.round(clamp(a[c] * (0.88 + mine(42) * 0.24) + (mine(43) - 0.5) * 8, 0, 255));      // no two volumes have stood in the same light
  const inked = bound === 'vellum' || bound === 'limp';
  let b = bound === 'paper' || bound === 'jacket' ? dyed(pick(PAPER, u(12)), u(13), u(14), u(15)) : bound === 'cloth' && u(16) < 0.3 ? dyed(pick(CLOTH, u(12)), u(13), u(14), u(15)) : bound === 'file' ? dyed('#D8CCA8', u(13), u(14), 0) : dyed(pick(LABEL, u(12)), u(13), u(14), u(15));
  const pale = (a[0] * 0.3 + a[1] * 0.59 + a[2] * 0.11) > 128;
  const f1 = u(17);
  let foil = dyed(pick(FOIL, u(18)), u(19), u(20), 0, 0.5);
  let metal = 1;
  if (inked || bound === 'file' || (bound === 'cloth' && (pale || f1 < 0.2)) || bound === 'paper' || bound === 'jacket') {
    metal = 0;
    foil = pale || inked || bound === 'file' ? dyed(pick(['#2A1810', '#1A1A20', '#4A1A12', '#1A2A40', '#2A3420'], u(18)), u(19), u(20), 0, 0.6) : dyed(pick(['#F0E6CC', '#E8DCC0', '#F4D88A', '#E0E4E0'], u(18)), u(19), u(20), 0, 0.4);
  } else if (bound === 'odd') foil = dyed(pick(['#C8CCD0', '#D89A6A', '#8AC4C0', '#E8C070', '#B8A8D8'], u(18)), u(19), u(20), 0);
  else if (f1 > 0.94) foil = dyed('#C8C8C4', u(19), u(20), 0);
  const w = Math.round(wide * 10000) / 10000, h = Math.round(tall * 10000) / 10000;
  const one = {
    n, set, subject, bound, kind, w, h,
    front: 0.006 + (set ? u(21) : mine(21)) ** 1.6 * 0.03 + (set ? mine(22) * 0.004 : 0),
    bulge: Math.min(0.0095, w * { bands: 0.2, flat: 0.2, half: 0.2, cloth: 0.13, paper: 0.03, vellum: 0.16, jacket: 0.12, file: 0.0, odd: 0.05, limp: 0.12 }[bound]),
    deep: clamp(h * (0.62 + u(23) * 0.1), 0.1, 0.215),
    a, b, foil, metal, pale,
    bands: bound === 'bands' ? 4 + Math.floor(u(24) * 2.6) : bound === 'half' ? 3 + Math.floor(u(24) * 3) : bound === 'limp' ? 3 : 0,
    rule: Math.floor(u(25) * 8),
    tool: (Math.floor(u(26) * TOOLS) + (set ? set.k * 13 : 0)) % TOOLS,      // each volume of a set is stamped with a device of its own
    fresh: 0.35 + 0.65 * (set ? 0.5 * u(27) + 0.5 * mine(27) : mine(27)),
    faded: mine(28) ** 2,
    seed: mine(29),
    top: u(30) < 0.13 ? dyed('#D8A848', u(31), u(32), 0) : u(30) < 0.24 ? dyed(pick(['#7A2A22', '#2A4A6A', '#3A5A3A'], u(33)), u(31), u(32), 0.4) : dyed(pick(TOP, u(33)), u(31), u(32), 0),
    ribbon: bound !== 'paper' && bound !== 'file' && mine(34) < 0.1 ? dyed(pick(['#8A1A1A', '#1A2A6A', '#C09030', '#2A5A3A', '#5A1A4A'], mine(35)), mine(36), 0.5, 0) : null,
    slip: mine(37) < 0.05 ? { x: 0.3 + mine(38) * 0.4, up: 0.008 + mine(39) * 0.022, color: dyed(pick(['#E8DCB8', '#D8E0D8', '#E0B0A0', '#C8D4E4'], mine(40)), mine(41), 0.5, 0) } : null,
  };
  return BOUND_BY_HAND.has(n) ? { ...one, ...BOUND_BY_HAND.get(n) } : one;
}
export const TOOLS = 80;                              // the ornaments on the sheet (press.js)

// What makes two books look alike to someone at the shelf, in steps as coarse as an eye's: how it is
// bound, its colours, its size, its bands, rules and tool. The number on a set's volume does not count.
export function lookKey(one) {
  const step = (c) => c.map((v) => Math.round(v / 18)).join('.');
  return [one.bound, step(one.a), step(one.b), step(one.foil), Math.round(one.w * 500), Math.round(one.h * 250), one.bands, one.rule, one.tool].join('|');
}

///////////////
// Where the words go
///////////////

export const EM = 0.28;                               // a cell of lettering, in ems: no letter is narrower
export const FACES = 8;
export const LETTERS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,;:’‘-–—&()!?/+*“”ÆØÉÓÖÜŁĆéèêíóöüåøæñçšżćńłīōæâôŃÍ';
export const CODE = new Map([...LETTERS].map((c, i) => [c, i]));
// How wide each letter is, in ems, by face: press.js measures them when it draws its sheet; before that,
// and where nothing is drawn, a letter is taken for just over half an em.
export const WIDTHS = Array.from({ length: FACES }, () => new Float32Array(LETTERS.length).fill(0.56));

// The same words come over and over: each is measured once a face.
const measured = WIDTHS.map(() => new Map());
const wide = (text, face, gap = 0) => {
  let sum = measured[face].get(text);
  if (sum === undefined) {
    const widths = WIDTHS[face];
    sum = 0;
    if (text.includes(' ')) { for (const word of text.split(' ')) sum += wide(word, face) + widths[0]; sum -= widths[0]; } else { for (let i = 0; i < text.length; i += 1) sum += widths[CODE.get(text[i]) ?? 0]; measured[face].set(text, sum); }
  }
  return sum + text.length * gap;
};
// 'text' in lines no wider than 'most' ems.
function wrapped(text, face, most, gap) {
  const lines = [];
  let line = '', w = 0;
  const space = WIDTHS[face][0] + gap;
  for (const word of text.split(' ')) {
    const long = wide(word, face, gap);
    if (line && w + space + long > most) { lines.push(line); line = word; w = long; } else { line = line ? line + ' ' + word : word; w += (w ? space : 0) + long; }
  }
  lines.push(line);
  return lines;
}
// 'text' set as large as it will go in a box w by h about (x, y): lines across, the first uppermost.
function boxed(out, text, face, x, y, w, h, most, ink, gap = 0.02, lead = 1.12, fewest = 0) {
  if (!text) return 0;
  const total = wide(text, face, gap);
  const word = Math.max(...text.split(' ').map((part) => wide(part, face, gap)));
  let size = Math.min(most, w / word, Math.sqrt((h * w) / (lead * 1.15 * total)) * 1.12, h / lead * 1.2);
  let lines = null;
  for (let k = 0; k < 7; k += 1) {
    lines = wrapped(text, face, (w / size) * 1.001, gap);
    if (lines.length * size * lead <= h * 1.02 && lines.length <= 7) break;
    size *= 0.9;
  }
  if (size < fewest || lines.length > 7) return 0;
  lines.forEach((line, k) => out.push({ text: line, face, size, x, y: y + ((lines.length - 1) / 2 - k) * size * lead, turn: 0, ink, gap }));
  return size;
}
// 'text' in one line, or two, along the back: turn 1 reads down it, 2 up it.
function along(out, text, face, x, y, long, high, most, turn, ink, gap = 0.03) {
  if (!text) return 0;
  const one = Math.min(most, high, long / wide(text, face, gap));
  const words = text.split(' ');
  if (words.length > 2 && one < high * 0.42) {
    // Two lines, as even as they come.
    let best = null;
    for (let k = 1; k < words.length; k += 1) {
      const [p, q] = [words.slice(0, k).join(' '), words.slice(k).join(' ')];
      const w = Math.max(wide(p, face, gap), wide(q, face, gap));
      if (!best || w < best.w) best = { w, p, q };
    }
    const size = Math.min(most, high / 2.1, long / best.w);
    if (size > one * 1.12) {
      const off = size * 0.56 * (turn === 1 ? 1 : -1);
      out.push({ text: best.p, face, size, x: x + off, y, turn, ink, gap }, { text: best.q, face, size, x: x - off, y, turn, ink, gap });
      return size;
    }
  }
  out.push({ text, face, size: one, x, y, turn, ink, gap });
  return one;
}

// What is lettered on a book's back: its lines, and the grounds they stand on (the label, a second one; below nought where there are words and no ground).
// Ink 0 is the foil, 1 dark, 2 pale, 3 the second colour.
export function backOf(one, own = nameOf(one.n)) {
  const { w, h, bound, bands, n } = one;
  const u = (k) => chance((one.set ? one.set.first : n) * 8 + 6, k);
  const out = [];
  let label = [0, 0], second = [0, 0];
  const caps = u(1) < (bound === 'cloth' || bound === 'paper' || bound === 'jacket' ? 0.5 : 0.8);
  const say = (text) => (caps ? text.toUpperCase().replace('É', 'É') : text);
  const title = say(own.title);
  const author = u(2) < 0.72 || bound === 'paper' || bound === 'jacket' ? own.author : '';
  const volume = !own.volume ? '' : w < 0.03 || u(11) < 0.3 ? String(one.set.k + 1) : own.volume;      // a narrow back has no room for VIII
  const part = own.part ? (u(3) < 0.5 ? own.part.toUpperCase() : own.part) : '';
  if (bound === 'bands' || bound === 'half' || bound === 'flat') {
    const face = pick([0, 0, 1, 4, 4], u(4));
    const n0 = bound === 'flat' ? 5 : bands;
    const pitch = (h * 0.91) / (n0 + 1);
    const base = h * 0.045;
    const room = (k, many = 1) => [base + (n0 + 1 - k - many) * pitch + 0.0052, base + (n0 + 1 - k) * pitch - 0.0052];      // from the head: panel k
    const across = w - 0.007;
    let [y0, y1] = room(1);
    let size = boxed([], title, face, 0, 0, across, y1 - y0 - 0.003, 0.0085, 0);
    let many = 1;
    if (size < 0.0036 && n0 > 3) { many = 2; [y0, y1] = room(1, 2); size = boxed([], title, face, 0, 0, across, y1 - y0 - 0.003, 0.0085, 0); }
    if (size < 0.0031) {
      // Too narrow a back to letter across: up it or down it, on one long label.
      const [p0] = room(1, Math.min(3, n0 - 1));
      label = [p0, y1];
      along(out, title, face, w / 2, (p0 + y1) / 2, y1 - p0 - 0.006, w * 0.62, 0.009, u(5) < 0.5 ? 1 : 2, 0);
      many = Math.min(3, n0 - 1);
    } else {
      label = [y0, y1];
      boxed(out, title, face, w / 2, (y0 + y1) / 2, across, y1 - y0 - 0.003, 0.0085, 0);
    }
    if (u(6) < 0.26 && many === 1) label = label.map((v) => -v);      // lettered straight on the leather: words, and no ground under them
    let next = 1 + many;
    if (volume) {
      const [v0, v1] = room(next);
      second = u(7) < 0.6 ? [v0, v1] : [-v0, -v1];
      const high = v1 - v0;
      boxed(out, volume, face, w / 2, v0 + high * (part ? 0.7 : 0.5), across, high * (part ? 0.48 : 0.8), 0.0105, 0);
      if (part) boxed(out, part, 1, w / 2, v0 + high * 0.25, across, high * 0.42, 0.0046, 0, 0.02, 1.05, 0.0016);
      next += 1;
    } else if (author && next < n0 + 1) {
      const [v0, v1] = room(next);
      const got = boxed(out, u(8) < 0.6 ? author.toUpperCase() : author, face, w / 2, (v0 + v1) / 2, across, (v1 - v0) * 0.7, 0.0056, 0, 0.02, 1.12, 0.0021);
      if (got) second = u(9) < 0.25 && label[1] > 0 ? [v0, v1] : [-v0, -v1];
    }
    if (own.foot) boxed(out, own.foot, face, w / 2, base + 0.0075, across, 0.007, 0.0044, 0, 0.05, 1.1, 0.0018);
  } else if (bound === 'vellum' || bound === 'limp') {
    const face = u(4) < 0.7 ? 5 : 2;
    if (w > 0.036 && u(5) < 0.55) {
      boxed(out, own.title, face, w / 2, h * 0.76, w - 0.006, h * 0.3, 0.0105, 0, 0, 1.05);
      if (author) boxed(out, author, face, w / 2, h * 0.5, w - 0.006, h * 0.12, 0.007, 0, 0, 1.05, 0.0024);
      if (volume) boxed(out, volume, 1, w / 2, h * 0.34, w - 0.006, 0.014, 0.011, 0);
    } else {
      along(out, own.title + (volume ? '  ' + volume : ''), face, w / 2, h * 0.58, h * 0.72, w * 0.76, 0.016, u(6) < 0.6 ? 2 : 1, 0, 0);
      if (author && w > 0.02) boxed(out, author, face, w / 2, h * 0.115, w - 0.004, h * 0.09, 0.006, 0, 0, 1.05, 0.0022);
    }
    if (own.foot && w > 0.024) boxed(out, own.foot, 1, w / 2, 0.012, w - 0.005, 0.007, 0.005, 0, 0.02, 1.1, 0.0018);
  } else if (bound === 'file') {
    label = [h * 0.5, h * 0.86];
    boxed(out, title, 6, w / 2, h * 0.7, w - 0.015, h * 0.24, 0.0082, 1, 0, 1.15);
    if (volume || own.foot) boxed(out, volume ? 'VOL ' + volume : own.foot, 6, w / 2, h * 0.535, w - 0.015, 0.012, 0.0058, 1, 0, 1.1, 0.0018);
    if (part) boxed(out, part, 6, w / 2, h * 0.4, w - 0.012, 0.012, 0.005, 2, 0, 1.1, 0.0018);
  } else if (bound === 'odd') {
    const face = pick([3, 4, 7], u(4));
    along(out, title, face, w / 2, h * (volume ? 0.57 : 0.5), h * (volume ? 0.36 : 0.46), w * 0.6, 0.0125, u(5) < 0.8 ? 1 : 2, 0, 0.08);
    if (volume) boxed(out, volume, face, w / 2, h * 0.32, w * 0.8, h * 0.09, 0.018, 0);
  } else {
    // Cloth, paper and jackets: across a wide back at its head, or down a narrow one.
    const face = pick(bound === 'cloth' ? [0, 1, 4, 3, 2, 4] : [3, 7, 3, 0, 4, 7, 6], u(4));
    const second2 = pick([1, 3, 2, face], u(5));
    const block = u(6);
    const names = author.toUpperCase();
    if (w > 0.03 && u(7) < 0.75) {
      const high = h * (0.2 + 0.12 * u(8));
      const mid = h * 0.955 - high / 2 - 0.008;
      boxed(out, title, face, w / 2, mid, w - 0.007, high, 0.0125, 0, 0.01);
      if (block < 0.45) label = [mid - high / 2 - 0.004, mid + high / 2 + 0.004];
      if (volume) boxed(out, volume, face, w / 2, mid - high / 2 - 0.018, w - 0.008, 0.013, 0.012, 0);
      if (part) boxed(out, part, second2, w / 2, mid - high / 2 - 0.034, w - 0.007, 0.012, 0.0052, 0, 0, 1.05, 0.0018);
      else if (author) boxed(out, names, second2, w / 2, volume ? h * 0.4 : mid - high / 2 - 0.02, w - 0.007, 0.018, 0.0062, 0, 0.03, 1.12, 0.002);
    } else {
      const down = u(8) < 0.82 ? 1 : 2;
      second = [1, 1];                                // no device: the words run down where it would stand
      const share = author || volume ? 0.56 : 0.74;
      const top = h - 0.018;
      const long = h * share;
      along(out, title, face, w / 2, top - long / 2, long, w * 0.72, 0.0135, down, 0);
      if (block < 0.4) label = [top - long - 0.006, h - 0.008];
      if (volume) {
        const at = top - long - 0.018, under = at - 0.012;      // its number large, and what it covers clear below that
        boxed(out, volume, face, w / 2, at, w * 0.84, 0.02, 0.017, 0);
        if (under > 0.04) along(out, part, second2, w / 2, (under + 0.019) / 2, under - 0.019, w * 0.46, 0.0075, down, 0);
      } else if (author) along(out, u(9) < 0.6 ? names : author, second2, w / 2, 0.021 + h * 0.1, h * 0.19, w * 0.46, 0.0075, down, 0);      // clear of the title above it
    }
    if (own.foot && w > 0.017 && u(10) < 0.7) boxed(out, own.foot, second2, w / 2, 0.0135, w - 0.004, 0.0075, 0.0044, 0, 0.02, 1.05, 0.0017);
  }
  return { lines: out, label, second };
}
export { packed };
