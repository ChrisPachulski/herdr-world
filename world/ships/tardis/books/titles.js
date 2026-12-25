// What each of the ship's books is called, from its number: its title, whose it is, what stands at its
// foot, and which volume of a set. One number always gives the same book, whatever else is drawn. No
// two numbers give the same title and volume: books.test.mjs goes through them all, and the few that
// chance would have made alike are told apart in mended.js.
import { WORDS } from './words.js';
import { SUBJECTS, VERBS } from './patterns.js';
import { BY_HAND } from './byhand.js';
import { MENDED } from './mended.js';

// Chance from whole numbers, 0 to 1, the same every time.
export const chance = (n, k) => {
  let h = Math.imul(n ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(k + 0x7F4A7C15, 0xC2B2AE35);
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D);
  h = Math.imul(h ^ (h >>> 12), 0x297A2D39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
const pick = (from, u) => from[Math.floor(u * from.length)];

// Whose numbers are whose: where each room's begin, how many it has, and what is read there.
const EVERY = Object.keys(SUBJECTS);
export const ROOMS = {
  library: { from: 1, many: 40000, of: EVERY },
  desk: { from: 52101, many: 300, of: ['worlds', 'physick', 'time', 'history', 'verse', 'thought'] },
  hearth: { from: 52401, many: 200, of: ['novel', 'crime', 'verse', 'travel'] },
  zero: { from: 53001, many: 1200, of: ['novel', 'verse', 'crime', 'travel', 'children', 'lives', 'myth', 'nature', 'odd'] },
  observatory: { from: 55001, many: 2000, of: ['physick', 'worlds', 'time', 'numbers', 'myth', 'sea'] },
  starcharts: { from: 57501, many: 1600, of: ['worlds', 'sea', 'travel', 'numbers', 'physick', 'history'] },
  sickbay: { from: 59501, many: 600, of: ['medicine', 'medicine', 'nature', 'physick'] },
  kitchen: { from: 60201, many: 600, of: ['cookery', 'cookery', 'hands', 'nature'] },
  under: { from: 61001, many: 200, of: ['manual', 'pulp', 'crime'] },
  squash: { from: 61301, many: 200, of: ['sport', 'lives'] },
  laundry: { from: 61601, many: 200, of: ['hands', 'pulp', 'novel'] },
  wardrobe: { from: 61901, many: 200, of: ['arts', 'hands', 'music'] },
  art: { from: 62201, many: 400, of: ['arts', 'lives', 'history'] },
  bathroom: { from: 62701, many: 200, of: ['crime', 'pulp', 'sea'] },
  greenhouse: { from: 63501, many: 300, of: ['nature', 'hands'] },
  glass: { from: 63901, many: 200, of: ['arts', 'physick'] },
  pool: { from: 64201, many: 200, of: ['sea', 'crime', 'pulp'] },
  console: { from: 64501, many: 200, of: ['manual', 'time', 'worlds'] },
  halls: { from: 64801, many: 300, of: ['odd', 'travel', 'novel'] },
  eggs: { from: 65201, many: 200, of: ['odd', 'time'] },
  large: { from: 65401, many: 9, of: EVERY, single: true },      // the great open ones, by name: LARGE
  reconfiguration: { from: 66001, many: 7000, of: EVERY },       // four libraries not yet grown, a few inches across
};
// The numbers of the great books that lie in places of their own.
export const LARGE = Object.fromEntries(['folio', 'scribes', 'dreams', 'atlas', 'journal', 'diary', 'play', 'daybook', 'dispensary'].map((name, k) => [name, 65401 + k]));
const RANGES = Object.entries(ROOMS).sort((a, b) => a[1].from - b[1].from);
export const roomOf = (n) => RANGES.findLast(([, room]) => n >= room.from)?.[0] ?? 'library';

// 'a' or 'an', and one of a thing the stores hold many of.
const AN = (word) => /^[AEIOU]/i.test(word) && !/^(One|Uni|Eu|Uk)/i.test(word);
const ONE_FOOD = ['Omelette', 'Pancake', 'Crumpet', 'Pickle', 'Pie', 'Kipper', 'Bun', 'Dumpling', 'Trifle', 'Biscuit', 'Banana', 'Soufflé', 'Pudding', 'Custard', 'Sandwich', 'Oyster', 'Turnip', 'Pear', 'Stew', 'Teacake', 'Haggis', 'Curry', 'Chip', 'Bread Roll', 'Cheese', 'Parsnip'];
const YEARS = [[1066, 1500], [1500, 1700], [1700, 1900], [1800, 1960], [1900, 2010], [2010, 2600], [2600, 5200]];
const STORES = {
  ...WORDS, trade_one: WORDS.one, food_one: ONE_FOOD, verb: VERBS,
  crime_an: ['Arson', 'Embezzlement', 'Abduction', 'Unpleasantness', 'Accident', 'Arrest', 'Ambush', 'Execution', 'Inquest', 'Alibi'],
  idea_an: ['Afternoon', 'Abundance', 'Excess', 'Autumn', 'Island', 'Assembly', 'Embarrassment', 'Orchard', 'Army', 'Inheritance'],
};
function fill(slot, u, said) {
  if (slot === 'year') { const [a, b] = pick(YEARS, u); return String(Math.floor(a + (b - a) * ((u * 977) % 1))); }
  if (slot === 'small') return String(2 + Math.floor(u * 88));
  const from = STORES[slot];
  let at = Math.floor(u * from.length);
  while (said.includes(from[at])) at = (at + 1) % from.length;       // never the same word twice in one title
  return from[at];
}
// Each pattern taken apart once: words as they are, and what fills the gaps, with what stands before
// a gap: 1 'the', after which a name's own 'the' is dropped, 2 'a', which may have to be 'an'.
const parsed = new Map();
function parse(pattern) {
  let parts = parsed.get(pattern);
  if (!parts) {
    const pieces = pattern.split(/(\{\w+\}|\[[^\]]+\])/).filter(Boolean);
    parts = pieces.map((part, i) => {
      if (part[0] === '[') return { of: part.slice(1, -1).split('|') };
      if (part[0] !== '{') return part;
      const before = pieces[i - 1] ?? '';
      return { slot: part.slice(1, -1), after: /(^|\s)a $/i.test(before) ? 2 : /(^|\s)(the|an) $/i.test(before) ? 1 : 0 };
    });
    parts.owned = /s’s|\}’s/.test(pattern);
    parsed.set(pattern, parts);
  }
  return parts;
}
export function compose(pattern, seed, k) {
  const said = [];
  let out = '';
  const parts = parse(pattern);
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (typeof part === 'string') { out += part; continue; }
    const u = chance(seed, k + i * 7);
    if (part.of) { out += pick(part.of, u); continue; }
    let word = fill(part.slot, u, said);
    said.push(word);
    if (part.after && (word.startsWith('the ') || word.startsWith('a '))) word = word.slice(word.indexOf(' ') + 1);
    if (part.after === 2 && AN(word)) out = out.slice(0, -1) + 'n ';
    out += word;
  }
  out = out.replace(/(\d{3,4})-(\d{3,4})/, (_, a, b) => Math.min(a, b) + '–' + Math.max(a, b));
  if (parts.owned) out = out.replace(/s’s\b/g, 's’');
  return out[0].toUpperCase() + out.slice(1);
}
// A pattern with nothing to fill gives one title only, one with a single gap a few hundred: they are
// drawn the less often, and a joke with many words of its own less often again.
const weighed = new Map();
function drawn(names, u) {
  let sums = weighed.get(names);
  if (!sums) {
    let sum = 0;
    sums = names.map((name) => {
      const gaps = (name.match(/[{[]/g) ?? []).length;
      const own = name.replace(/\{\w+\}|\[[^\]]+\]/g, '').split(/[\s’]+/).filter((word) => word.length > 3).length;
      return (sum += gaps === 0 ? 0.004 : (gaps === 1 ? 0.55 : 1) * (own > 3 ? 0.4 : own > 2 ? 0.7 : 1));
    });
    weighed.set(names, sums);
  }
  const at = u * sums.at(-1);
  return names[sums.findIndex((sum) => at < sum)];
}

// What a printer adds to a title, for books of fact, of story and of verse.
const TAILS = {
  fact: [', with Plates', ', with a Map', ', with Maps', ', Revised', ', Revised and Enlarged', ', Abridged', ', Unabridged', ', for Schools', ', Illustrated', ', a Second Look', ', a Dissenting View', ': A Survey', ': A Primer', ': An Outline', ': A Sketch', ': A Reader', ': A Handbook', ': New Light', ': A Reply', ': Collected Papers', ': Some Letters', ': Notes and Errata', ': Field Notes', ': Unfinished', ': The {adj} Years', ': {num} Lectures', ': {num} Essays', ': {num} Letters', ', {year}', ', {year}–{small}', ', after {sur}', ', from the {place} Manuscript', ', with a Note on {food}', ', with a Note on {things}', ', with Remarks on {idea}', ', and Some {beasts}', ', and Some {things}', ', by a {trade_one}', ': A {trade_one}’s View', ': A {place} View', ', as Seen from {place}', ', Told Backwards', ', Mostly from Memory', ', Corrected in Pencil', ', with an Apology'],
  story: [': A Romance', ': A Novel', ', and Other Stories', ', and Other Tales', ', Continued', ': A Sequel', ': A Ghost Story', ': A Comedy', ': A Mystery', '; or, {idea} Rewarded', '; or, The {adj} {thing}', '; or, The {adj} {trade_one}', '; or, {idea} at {place}', '; or, A {thing} for {first}', ', a {place} Story', ', a Tale of {sky}', ', a Tale of {idea}', ', Serialised', ', in Large Print', ': The {first} Letters', ', with a Happy Ending', ', with the Last Page Missing', ', a Story for {sky}', ', a {beast} Story'],
  verse: [', Annotated', ', with Woodcuts', ', in Translation', ', in {tongue}', ', Set to Music', ', for {tool}', ', for Voice and {tool}', ': New Poems', ': Last Poems', ', and a {play}', ', Read Aloud', ', from the {tongue}', ', {year}', ', to be Sung', ', a Fragment', ': {num} Fragments'],
};
const TAILED = { crime: 'story', novel: 'story', pulp: 'story', children: 'story', verse: 'verse', music: 'verse', myth: 'story' };

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV'];
const STOPS = ['A', 'BAR', 'CAM', 'COR', 'DIM', 'ELE', 'FAL', 'GAL', 'HAR', 'ICE', 'JUG', 'KAS', 'LUN', 'MAR', 'NEB', 'OOD', 'PAR', 'QUI', 'RAS', 'SKA', 'TAR', 'UMB', 'VOR', 'WHA', 'ZYG'];
const PARTS = [
  ['Beginnings', 'The Middle', 'Complications', 'Reversals', 'The Long Winter', 'Loose Ends', 'The End', 'After the End'],
  ['The North', 'The South', 'The East', 'The West', 'The Coast', 'The Interior', 'The Islands', 'Elsewhere'],
  ['Spring', 'Summer', 'Autumn', 'Winter', 'Leap Day', 'The Fifth Season', 'Out of Season', 'Any Weather'],
  ['Youth', 'Exile', 'The Wars', 'Disgrace', 'Return', 'Old Age', 'Posthumous', 'Appendices'],
  ['Earth', 'Water', 'Air', 'Fire', 'Aether', 'Dust', 'Vacuum', 'Index'],
  ['Causes', 'Events', 'Consequences', 'Regrets', 'Documents', 'Maps', 'Corrections', 'Index'],
  ['Morning', 'Noon', 'Afternoon', 'Dusk', 'Midnight', 'Small Hours', 'Dawn', 'Yesterday'],
  ['Theory', 'Practice', 'Mistakes', 'Tables', 'Plates', 'Exercises', 'Answers', 'Apologies'],
];

// Which set a number belongs to: { first, count, long }, or none. A block of eight may hold a set of
// three to eight; now and then a long one, ten to eighteen, runs over three.
export function setOf(n) {
  const room = ROOMS[roomOf(n)];
  if (room.single) return null;
  const at = n - room.from;
  const big = Math.floor(at / 192);
  if (room.many > 1000 && chance(big + room.from, 611) < 0.24) {
    const start = 24 * (1 + Math.floor(chance(big + room.from, 612) * 6));
    const count = 10 + Math.floor(chance(big + room.from, 613) * 9);
    const k = (at % 192) - start;
    if (k >= 0 && k < 24) return k < count ? { first: n - k, k, count, long: true } : null;
  }
  const block = Math.floor(at / 8);
  if (chance(block + room.from, 601) > 0.17) return null;
  const count = 3 + Math.floor(chance(block + room.from, 602) * 6);
  const k = at % 8;
  return k < count ? { first: n - k, k, count, long: false } : null;
}

// Titles written by hand, and the numbers they stand at: the library's spread through its shelves, a
// small room's at every third number from its first; one that would fall in a set stands just after it.
const HAND = new Map();
for (const [name, hand] of Object.entries(BY_HAND)) {
  const { from, many } = ROOMS[name];
  const every = name === 'library' ? (many * 0.89) / hand.length : ROOMS[name].single ? 1 : 3;
  hand.forEach((_, k) => {
    let n = from + Math.floor(k * every) + (name === 'library' ? 5 : 0);
    while (HAND.has(n) || setOf(n)) n += 1;
    HAND.set(n, hand[ROOMS[name].single ? k : (k * 131) % hand.length]);
  });
}

// What a stretch of shelf is about: 96 numbers together, with a stray here and there.
export function subjectOf(n) {
  const room = ROOMS[roomOf(n)];
  if (chance(n, 71) < 0.1) return pick(room.of, chance(n, 72));
  return pick(room.of, chance(Math.floor((n - room.from) / 96) + room.from, 73));
}

const initials = (seed, k) => String.fromCharCode(65 + Math.floor(chance(seed, k) * 25.99));
function author(kind, seed) {
  const u = chance(seed, 201);
  const sur = pick(WORDS.sur, chance(seed, 202));
  const first = pick(WORDS.first, chance(seed, 203));
  const plain = u < 0.4 ? first + ' ' + sur : u < 0.7 ? initials(seed, 204) + '. ' + initials(seed, 205) + '. ' + sur : u < 0.85 ? initials(seed, 204) + '. ' + sur : sur;
  if (kind === 'far') return chance(seed, 206) < 0.6 ? pick(WORDS.alien, chance(seed, 207)) : plain;
  if (kind === 'don') return chance(seed, 206) < 0.25 ? 'Prof. ' + sur : plain;
  if (kind === 'doctor') return chance(seed, 206) < 0.6 ? 'Dr ' + first[0] + '. ' + sur : 'Matron ' + sur;
  if (kind === 'cook') return chance(seed, 206) < 0.5 ? (u < 0.5 ? 'Mrs ' : 'Miss ') + sur : plain;
  if (kind === 'poet') return chance(seed, 206) < 0.7 ? first + ' ' + sur : plain;
  if (kind === 'office') return chance(seed, 206) < 0.65 ? '' : plain;
  return chance(seed, 206) < 0.06 ? pick(['Anon.', 'A Lady', 'Various Hands', 'A Gentleman', 'An Old Hand', 'By One Who Went'], u) : plain;
}

// The book's name: { title, author, foot, volume, part, subject, set }.
export function nameOf(n, salt = MENDED[n] ?? 0) {
  const hand = HAND.get(n);
  if (hand) return { title: hand[0], author: hand[1] ?? '', foot: hand[2] ?? '', subject: subjectOf(n), hand: true };
  const set = setOf(n);
  const lead = set ? set.first : n;
  const seed = lead * 8 + (MENDED[lead] ?? (set ? 0 : salt));
  const subject = subjectOf(lead);
  const { names, sets, by, at } = SUBJECTS[subject];
  let title = compose(set ? pick(sets, chance(seed, 101)) : drawn(names, chance(seed, 101)), seed, 110);
  // Every second one of middling length has its printer's tail.
  if (!set && title.length < 34 && !/[:;,?!]/.test(title) && chance(seed, 180) < 0.5) {
    const tail = pick(TAILS[TAILED[subject] ?? 'fact'], chance(seed, 181));
    const more = compose('X' + tail, seed, 182).slice(1);
    if (title.length + more.length < 50) title += more;
  }
  const year = 1580 + Math.floor(chance(seed, 104) ** 0.6 * 420);
  const foot = chance(seed, 102) < 0.45 ? String(set ? year + set.k : year) : chance(seed, 102) < 0.8 ? pick(at, chance(seed, 103)) : '';
  const own = { title, author: author(by, seed), foot, subject };
  if (!set) return own;
  own.set = set;
  own.volume = ROMAN[set.k];
  if (set.long) own.part = STOPS[Math.floor((set.k * 24) / set.count)] + '–' + STOPS[Math.floor(((set.k + 1) * 24) / set.count)];
  else own.part = chance(seed, 105) < 0.4 ? (() => { const from = 1100 + Math.floor(chance(seed, 106) * 700); const step = 5 + Math.floor(chance(seed, 107) * 40); return from + step * set.k + '–' + (from + step * (set.k + 1) - 1); })() : pick(PARTS, chance(seed, 108))[set.k];
  return own;
}
// What two books must never share.
export const keyOf = (own) => (own.title + '|' + (own.volume ?? '')).toLowerCase().normalize('NFD').replace(/[^a-z0-9|]+/g, ' ').trim();
