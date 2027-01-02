// Checks on the parts of the bridge that read Herdr's answers.
//
//   node --test bridge/
import test from 'node:test';
import assert from 'node:assert/strict';
import { liveNameKeys, sessions, pair, reship, reshipped, moveDark, owing, owedShips, settled, unsentMove, realChoice, adopt, applyClaims, claimsFor, cdLine, spaceName, cleanName, cleanLaunchers, FOLDER, KNOWN, SIZES, fitsBehind, berthFor, failed, FLAKE, MISSES, holds, darkSpaces, parseDialog, sniff, pasteName, keepPaste, PASTE_NAME, PASTE_DAYS, IMAGE, notInstalled, NO_HERDR, savedList, exampleHub, namingOn, sourceFor, prunePastes, readGraphics, saveGraphics, readWorlds, saveWorld, takeWorlds, fillPage, KEPT as KEPT_FILES } from './server.mjs';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { digest, meterOf } from '../world/screen.js';

// A workspace with four tabs, as Herdr reports it. The tab the owner worked in last is the
// first one, and the tab bar is not in the order the tabs were made.
const SNAPSHOT = {
  tabs: [
    { tab_id: 'w1:t9', workspace_id: 'w1', number: 9, label: '1' },
    { tab_id: 'w1:t2', workspace_id: 'w1', number: 2, label: 'Kenny' },
    { tab_id: 'w1:t5', workspace_id: 'w1', number: 5, label: '3' },
    { tab_id: 'w1:t7', workspace_id: 'w1', number: 7, label: '4' },
    { tab_id: 'w2:t1', workspace_id: 'w2', number: 1, label: '1' },
  ],
  agents: [
    { pane_id: 'w1:p7', tab_id: 'w1:t7', workspace_id: 'w1', state_change_seq: 14 },
    { pane_id: 'w1:p5', tab_id: 'w1:t5', workspace_id: 'w1', state_change_seq: 25 },
    { pane_id: 'w2:p1', tab_id: 'w2:t1', workspace_id: 'w2', state_change_seq: 500 },
    { pane_id: 'w1:p9', tab_id: 'w1:t9', workspace_id: 'w1', state_change_seq: 409 },
    { pane_id: 'w1:p2', tab_id: 'w1:t2', workspace_id: 'w1', state_change_seq: 160 },
  ],
};

test('a workspace with several tabs gives every session, in the order of the tab bar', () => {
  const { list } = sessions(SNAPSHOT, 'w1');
  assert.deepEqual(list.map((item) => item.agent.pane_id), ['w1:p9', 'w1:p2', 'w1:p5', 'w1:p7']);
  assert.deepEqual(list.map((item) => item.tab.place), [1, 2, 3, 4]);
});

test('a tab the owner named is told apart from one that only has its place', () => {
  const { list } = sessions(SNAPSHOT, 'w1');
  assert.deepEqual(list.map((item) => [item.tab.label, item.tab.named]), [['1', false], ['Kenny', true], ['3', false], ['4', false]]);
});

// A fleet: three agents in one tab, one in another, and the label Herdr keeps on two panes.
const FLEET = {
  tabs: [
    { tab_id: 'w1:t1', workspace_id: 'w1', number: 1, label: 'Fleet Ship Merges' },
    { tab_id: 'w1:t2', workspace_id: 'w1', number: 2, label: 'Docs' },
  ],
  panes: [
    { pane_id: 'w1:p1', tab_id: 'w1:t1', workspace_id: 'w1', label: 'Merge Lancer' },
    { pane_id: 'w1:p2', tab_id: 'w1:t1', workspace_id: 'w1' },
    { pane_id: 'w1:p3', tab_id: 'w1:t1', workspace_id: 'w1', label: '' },
    { pane_id: 'w1:p4', tab_id: 'w1:t2', workspace_id: 'w1', label: 'Not An Agent Label' },
  ],
  agents: [
    { pane_id: 'w1:p1', tab_id: 'w1:t1', workspace_id: 'w1', state_change_seq: 1 },
    { pane_id: 'w1:p2', tab_id: 'w1:t1', workspace_id: 'w1', state_change_seq: 2 },
    { pane_id: 'w1:p3', tab_id: 'w1:t1', workspace_id: 'w1', state_change_seq: 3 },
    { pane_id: 'w1:p4', tab_id: 'w1:t2', workspace_id: 'w1', state_change_seq: 4 },
  ],
};

test('a tab that holds several agents is shared, and one that holds a single agent is not', () => {
  const { list } = sessions(FLEET, 'w1');
  assert.deepEqual(list.map((item) => [item.agent.pane_id, item.tab.shared]), [['w1:p1', true], ['w1:p2', true], ['w1:p3', true], ['w1:p4', false]]);
  assert.ok(sessions(SNAPSHOT, 'w1').list.every((item) => item.tab.shared === false));
});

test("a session carries the label on its pane, and none when its pane has none", () => {
  const { list } = sessions(FLEET, 'w1');
  assert.deepEqual(list.map((item) => item.label), ['Merge Lancer', null, null, 'Not An Agent Label']);
  assert.ok(sessions(SNAPSHOT, 'w1').list.every((item) => item.label === null));
});

test('the latest session is the one whose state changed last, whatever tab it is in', () => {
  assert.equal(sessions(SNAPSHOT, 'w1').latest, 'w1:p9');
  assert.equal(sessions(SNAPSHOT, 'w2').latest, 'w2:p1');
});

test('a workspace with no agent has no sessions and no latest one', () => {
  assert.deepEqual(sessions(SNAPSHOT, 'w3'), { list: [], latest: null });
});

test('a snapshot from a Herdr that lists no tabs still gives the sessions', () => {
  const { list, latest } = sessions({ agents: SNAPSHOT.agents }, 'w1');
  assert.equal(list.length, 4);
  assert.equal(list[0].tab, null);
  assert.equal(latest, 'w1:p9');
});

const SCREEN = [
  '⏺ Done.',
  '',
  '─'.repeat(120),
  '❯ ',
  '─'.repeat(120),
  '  [UNMETERED] Fable 5.2 xhigh │ reading-list │ ctx 19% 186K/1M █░░░░░░░░░ │ acc 98% █████████░ │ wk 73%? │ Fable 72%                 ✔ Update installed · /restart to apply',
  '  ⏵⏵ bypass permissions on (shift+tab to cycle) · 1 shell · 1 feedback draft                            new task? /clear to save 176.9k tokens',
].join('\n');

test('the status line under the input box is read into its parts', () => {
  assert.deepEqual(meterOf(SCREEN), {
    tag: 'UNMETERED',
    model: 'Fable 5.2 xhigh',
    project: 'reading-list',
    gauges: [
      { name: 'ctx', pct: 19, unsure: false, detail: '186K/1M' },
      { name: 'acc', pct: 98, unsure: false, detail: '' },
      { name: 'wk', pct: 73, unsure: true, detail: '' },
      { name: 'Fable', pct: 72, unsure: false, detail: '' },
    ],
    mode: 'bypass permissions on',
    extras: ['1 shell', '1 feedback draft'],
  });
});

test('a screen with no status line gives no meter', () => {
  assert.equal(meterOf('$ ls\nREADME.md\n$ '), null);
});

test('a notice in a box is kept as its words, without the box round it', () => {
  const screen = [
    '❯ fix the login',
    '',
    '⏺ Done. The login works on the test server.',
    '',
    `╭${'─'.repeat(60)}╮`,
    '│ ✻ Bug report drafted: stop hook loops                       │',
    '│ │ - What happened: it fired again and again                 │',
    `╰${'─'.repeat(60)}╯`,
    '',
    '─'.repeat(62),
    '❯ ',
    '─'.repeat(62),
    '  [UNMETERED] Opus 5.5 high │ one-build │ ctx 10% 101K/1M █░░░░░░░░░',
  ].join('\n');
  const view = digest(screen, '');
  assert.equal(view.plain, false);
  assert.deepEqual(view.items.map((item) => [item.kind, item.text]), [
    ['you', 'fix the login'],
    ['said', 'Done. The login works on the test server.'],
    ['other', '✻ Bug report drafted: stop hook loops'],
    ['other', '- What happened: it fired again and again'],
  ]);
});

test('a session nobody has spoken to yet has a status line without gauges', () => {
  const fresh = ['─'.repeat(80), '❯ Try "fix lint errors"', '─'.repeat(80), '  [UNMETERED] Fable 5.2 high │ herdr-world', '  ⏵⏵ auto mode on (shift+tab to cycle) · ← 1 agent'].join('\n');
  assert.deepEqual(meterOf(fresh), { tag: 'UNMETERED', model: 'Fable 5.2 high', project: 'herdr-world', gauges: [], mode: 'auto mode on', extras: ['1 agent'] });
});

test('a quoted command under a dialog rule is not taken for a status line', () => {
  assert.equal(meterOf(['━'.repeat(80), '│ rm -rf build │ tee log', '', ' Do you want to proceed?', ' ❯ 1. Yes', '   2. No'].join('\n')), null);
});

// Four ships, as a fleet file lists a machine's: the first is nearest the front of the bay.
const BERTHS = ['spindle', 'halo', 'trident', 'ranger'];
const space = (id, label, agents = 1) => ({ id, label, agents: Array.from({ length: agents }, () => ({})) });

test('every workspace is berthed with a ship of its own, and those with a session choose first', () => {
  const ships = pair(BERTHS, [space('w1', 'notes', 0), space('w2', 'dotfiles'), space('w3', 'reading-list')], {});
  assert.deepEqual(ships, ['trident', 'spindle', 'halo']);
});

test('a workspace keeps its ship when the others come and go', () => {
  const kept = {};
  pair(BERTHS, [space('w1', 'dotfiles'), space('w2', 'reading-list')], kept);
  const ships = pair(BERTHS, [space('w3', 'herdr-world'), space('w2', 'reading-list')], kept);
  assert.deepEqual(ships, ['spindle', 'halo']);
  assert.equal(kept.w1, undefined);
});

test('two workspaces of the same name get a ship each, and the second keeps its own when the first closes', () => {
  const kept = {};
  assert.deepEqual(pair(BERTHS, [space('w1', 'reading-list'), space('w2', 'reading-list')], kept), ['spindle', 'halo']);
  assert.deepEqual(pair(BERTHS, [space('w2', 'reading-list')], kept), ['halo']);
});

test('a workspace named like another with a number after it is still a space of its own', () => {
  const ships = pair(BERTHS, [space('w1', 'same'), space('w2', 'same'), space('w3', 'same #2')], {});
  assert.deepEqual(ships, ['spindle', 'halo', 'trident']);
});

test('a workspace keeps its ship when it is renamed', () => {
  const kept = {};
  pair(BERTHS, [space('w1', 'notes'), space('w2', 'reading-list')], kept);
  assert.deepEqual(pair(BERTHS, [space('w2', 'bookmarks'), space('w1', 'notes')], kept), ['halo', 'spindle']);
  assert.equal(kept.w2.label, 'bookmarks');
});

test('a workspace made again under the name of one that has gone is found at the same ship', () => {
  const kept = {};
  pair(BERTHS, [space('w1', 'notes'), space('w2', 'reading-list')], kept);
  pair(BERTHS, [space('w1', 'notes')], kept);
  assert.deepEqual(pair(BERTHS, [space('w1', 'notes'), space('w9', 'Reading-List ')], kept), ['spindle', 'halo']);
  assert.equal(kept.w2, undefined);
});

test('more workspaces than ships share the ships that hold the fewest', () => {
  const ships = pair(['spindle', 'halo'], ['a', 'b', 'c', 'd', 'e'].map((name) => space(`w-${name}`, name)), {});
  assert.deepEqual(ships, ['spindle', 'halo', 'spindle', 'halo', 'spindle']);
});

test('a pairing with a ship that has left the fleet is dropped', () => {
  const kept = { w1: { ship: 'bluebox', label: 'reading-list' } };
  assert.deepEqual(pair(BERTHS, [space('w1', 'reading-list')], kept), ['spindle']);
});

test('a machine with no ships berths nothing', () => {
  assert.deepEqual(pair([], [space('w1', 'reading-list')], {}), [null]);
});

test('a workspace whose id is a name every object has still gets a ship', () => {
  const kept = Object.create(null);
  assert.deepEqual(pair(BERTHS, [space('constructor', 'a'), space('__proto__', 'b'), space('toString', 'c')], kept), BERTHS.slice(0, 3));
  assert.deepEqual(pair(BERTHS, [space('toString', 'c'), space('__proto__', 'b'), space('constructor', 'a')], kept), BERTHS.slice(0, 3).reverse());
});

test('a space keeps the seed of its system through a rename, and one made again gets the old one back', () => {
  const kept = {};
  pair(BERTHS, [space('w1', 'notes'), space('w2', 'Reading-List')], kept);
  assert.equal(kept.w2.system, 'reading-list');
  pair(BERTHS, [space('w1', 'notes'), space('w2', 'bookmarks')], kept);
  assert.equal(kept.w2.system, 'reading-list');
  pair(BERTHS, [space('w1', 'notes')], kept);
  pair(BERTHS, [space('w1', 'notes'), space('w9', 'bookmarks')], kept);
  assert.equal(kept.w9.system, 'reading-list');
});

test('two spaces of one name get a system each, and a pairing kept without a seed is given one', () => {
  const kept = { w0: { ship: 'ranger', label: 'reading-list' } };
  pair(BERTHS, [space('w0', 'reading-list'), space('w1', 'reading-list'), space('w2', 'reading-list')], kept);
  assert.deepEqual([kept.w0.system, kept.w1.system, kept.w2.system], ['reading-list', 'reading-list #2', 'reading-list #3']);
});

test('a space whose ship leaves the fleet keeps its system on the ship it is given next', () => {
  const kept = {};
  pair(['ranger', 'falcon'], [space('w1', 'notes')], kept);
  assert.equal(kept.w1.system, 'notes');
  pair(['ranger', 'falcon'], [space('w1', 'bookmarks')], kept);
  assert.deepEqual(pair(['falcon'], [space('w1', 'bookmarks')], kept), ['falcon']);
  assert.equal(kept.w1.system, 'notes');
});

test('a ship that a space on another machine holds is never handed out here', () => {
  const ships = pair(BERTHS, [space('w1', 'notes'), space('w2', 'reading-list')], {}, new Set(), { taken: new Set(['spindle']) });
  assert.deepEqual(ships, ['halo', 'trident']);
});

test('a space here whose ship another machine has taken is given another and keeps its sky', () => {
  const kept = {};
  pair(BERTHS, [space('w1', 'notes')], kept);
  assert.equal(kept.w1.ship, 'spindle');
  assert.deepEqual(pair(BERTHS, [space('w1', 'notes')], kept, new Set(), { taken: new Set(['spindle']) }), ['halo']);
  assert.equal(kept.w1.system, 'notes');
});

test('ships take the lowest free berth, and keep theirs when the spaces before them close', () => {
  const kept = {};
  pair(BERTHS, [space('w1', 'a'), space('w2', 'b'), space('w3', 'c')], kept);
  assert.deepEqual([kept.w1.slot, kept.w2.slot, kept.w3.slot], [0, 1, 2]);
  pair(BERTHS, [space('w2', 'b'), space('w3', 'c')], kept);
  assert.deepEqual([kept.w2.slot, kept.w3.slot], [1, 2]);
  pair(BERTHS, [space('w2', 'b'), space('w3', 'c'), space('w4', 'd')], kept);
  assert.equal(kept.w4.slot, 0);
});

test('a bay that is full shares its ships rather than taking more from the pool', () => {
  const ships = pair(BERTHS, ['a', 'b', 'c'].map((name) => space(`w-${name}`, name)), {}, new Set(), { slots: 2 });
  assert.deepEqual(ships, ['spindle', 'halo', 'spindle']);
});

test('two spaces that share a ship share its berth', () => {
  const kept = {};
  pair(['spindle'], [space('w1', 'a'), space('w2', 'b')], kept);
  assert.deepEqual([kept.w1.ship, kept.w2.ship, kept.w1.slot, kept.w2.slot], ['spindle', 'spindle', 0, 0]);
});

test('a new space goes to its folder through the shell, with the home folder left for the shell to expand', () => {
  assert.equal(cdLine('~'), 'cd ~');
  assert.equal(cdLine('~/projects/my thing'), "cd ~/'projects/my thing'");
  assert.equal(cdLine('/Users/me/reading-list'), "cd '/Users/me/reading-list'");
});

test('a new space is named for the last folder in its path', () => {
  assert.equal(spaceName('~/projects/herdr-world/'), 'herdr-world');
  assert.equal(spaceName('/Users/me/reading-list'), 'reading-list');
  assert.equal(spaceName('~'), 'home');
});

test('every session carries the id of the tab it is in, so the tab can be renamed', () => {
  const { list } = sessions(SNAPSHOT, 'w1');
  assert.ok(list.every((item) => typeof item.tab.id === 'string' && item.tab.id.startsWith('w1:')));
});

test('a name the owner types is kept to one trimmed line of up to 60 characters', () => {
  assert.equal(cleanName('  Release   notes  '), 'Release notes');
  assert.equal(cleanName('-starts with a dash'), '-starts with a dash');
  assert.equal(cleanName('two\nlines'), 'two lines');
  for (const bad of ['', '   ', 'x'.repeat(61), 'bell\u0007', null, 42]) assert.equal(cleanName(bad), '', String(bad));
});

test('a folder with anything the shell would read as more than a name is refused', () => {
  for (const good of ['~', '~/reading-list', '~/a b/c.d_e-f/', '/Users/me/thing']) assert.ok(FOLDER.test(good), good);
  for (const bad of ['', 'reading-list', "~/it's", '~/a;rm', '~/$(x)', '~/a`b`', '~/a\nb', '~user/x', '~/a|b', '~/a&&b']) assert.ok(!FOLDER.test(bad), bad);
});

test('a known ship stays with its space and a new space gets a free known ship first', () => {
  const kept = { w1: { ship: 'tardis', slot: 2, label: 'old' } };
  const ships = ['spindle', 'falcon', 'tardis'];
  const known = new Set(['falcon', 'tardis']);
  assert.deepEqual(pair(ships, [space('w1', 'old'), space('w2', 'new'), space('w3', 'newer')], kept, known), ['tardis', 'falcon', 'spindle']);
  assert.equal(kept.w1.slot, 2);
});

test('a generic ship moves to a free known ship and takes a berth where it fits', () => {
  const kept = { w1: { ship: 'spindle', slot: 0, label: 'a' }, w2: { ship: 'falcon', slot: 4, label: 'b' } };
  const ships = ['spindle', 'falcon', 'hailmary'];
  const sizes = { falcon: { fore: 20, aft: 20, below: 0, tall: 1 }, hailmary: { fore: 20, aft: 20, below: 0, tall: 1 } };
  assert.deepEqual(pair(ships, [space('w1', 'a'), space('w2', 'b')], kept, new Set(['falcon', 'hailmary']), { slots: 8, sizes }), ['hailmary', 'falcon']);
  assert.equal(kept.w1.slot, 1);
});

test('a generic ship stays when each known ship in the pool is held here or elsewhere', () => {
  const kept = { w1: { ship: 'spindle', slot: 2, label: 'a' }, w2: { ship: 'falcon', label: 'b' } };
  const known = new Set(['falcon', 'tardis', 'ranger']);
  const ships = pair(['spindle', 'falcon', 'tardis'], [space('w1', 'a'), space('w2', 'b')], kept, known, { taken: new Set(['tardis']) });
  assert.deepEqual(ships, ['spindle', 'falcon']);
  assert.equal(kept.w1.slot, 2);
});

test('spaces sharing a generic ship move together even in a full bay', () => {
  const kept = { w1: { ship: 'halo', label: 'a' }, w2: { ship: 'halo', label: 'b' } };
  const workspaces = [space('w1', 'a', 0), space('w2', 'b')];
  assert.deepEqual(pair(['halo', 'falcon', 'tardis'], workspaces, kept, new Set(['falcon', 'tardis']), { slots: 1 }), ['falcon', 'falcon']);
  assert.deepEqual([kept.w1.ship, kept.w2.ship, kept.w1.slot, kept.w2.slot], ['falcon', 'falcon', 0, 0]);
});

test('a space keeps its label and original system seed when its generic ship is replaced', () => {
  const kept = { w1: { ship: 'halo', slot: 0, label: 'notes', system: 'archive #2' } };
  pair(['halo', 'falcon'], [space('w1', 'notes')], kept, new Set(['falcon']));
  assert.deepEqual(kept.w1, { ship: 'falcon', slot: 0, label: 'notes', system: 'archive #2' });
});

test('a returning space takes a known ship over its former generic and keeps its sky', () => {
  const kept = { old: { ship: 'halo', slot: 2, label: 'notes', system: 'archive', gone: true } };
  assert.deepEqual(pair(['halo', 'falcon'], [space('new', 'notes')], kept, new Set(['falcon'])), ['falcon']);
  assert.deepEqual(kept.new, { ship: 'falcon', slot: 0, label: 'notes', system: 'archive' });
  assert.equal(kept.old, undefined);
});

test('a known ship held on another machine is skipped for replacements and new spaces', () => {
  const kept = { w1: { ship: 'spindle', label: 'a' } };
  const ships = ['halo', 'spindle', 'falcon', 'tardis'];
  const known = new Set(['falcon', 'tardis']);
  assert.deepEqual(pair(ships, [space('w1', 'a'), space('w2', 'b')], kept, known, { taken: new Set(['falcon']) }), ['tardis', 'halo']);
});

test('a space with a session gets the last free known ship before an idle space', () => {
  const kept = { w1: { ship: 'spindle', label: 'a' }, w2: { ship: 'halo', label: 'b' } };
  const workspaces = [space('w1', 'a', 0), space('w2', 'b')];
  assert.deepEqual(pair(['spindle', 'halo', 'falcon'], workspaces, kept, new Set(['falcon'])), ['spindle', 'falcon']);
});

test('the bridge knows the real ships from their files', () => {
  assert.ok(['falcon', 'tardis', 'ranger', 'dodgers', 'invisiblejet'].every((id) => KNOWN.has(id)));
  assert.ok(!KNOWN.has('spindle') && !KNOWN.has('halo'));
});

test('a long answer and its description come through whole, the description apart from the label', () => {
  const screen = [
    '─'.repeat(100),
    '  Ask · Bay doors',
    '',
    '  Where should the hangar bay doors the droids bring ships out of be?',
    '',
    '  \u{276f} 1. One big door, back wall (Recommended)',
    '       One set of doors in the wall behind the entrance, wide enough for the largest ship in the',
    '       fleet, so every ship leaves the same way.',
    '    2. A door in each bay',
    "       Each bay's back wall gets its own doors. The ship comes straight out of its own bay.",
    '    3. Type something else',
    '',
    '  Enter to select · ↑/↓ to navigate · Esc to cancel',
  ].join('\n');
  const dialog = parseDialog(screen, 'claude');
  assert.deepEqual(dialog.options.map((option) => option.label), ['One big door, back wall (Recommended)', 'A door in each bay', 'Type something else']);
  assert.equal(dialog.options[0].detail, 'One set of doors in the wall behind the entrance, wide enough for the largest ship in the fleet, so every ship leaves the same way.');
  assert.equal(dialog.options[1].detail, "Each bay's back wall gets its own doors. The ship comes straight out of its own bay.");
  assert.equal(dialog.options[2].detail, '');
});

test('a question with a preview beside its answers keeps the preview out of the answers', () => {
  const screen = [
    ' Starting a new space: should you pick the machine first?',
    '',
    ' ❯ 1. Machine first (Recommended)    ┌──────────────────────────┐',
    '   2. Ships stay tied                │ + New space (N)          │',
    '   3. Any ship, any machine          │ 1  Machine               │',
    '                                     └──────────────────────────┘',
    '',
    ' Notes: press n to add notes',
    ' Enter to select · ↑/↓ to navigate · n to add notes · Esc to cancel',
  ].join('\n');
  const dialog = parseDialog(screen, 'claude');
  assert.deepEqual(dialog.options.map((option) => option.label), ['Machine first (Recommended)', 'Ships stay tied', 'Any ship, any machine']);
  assert.equal(dialog.question, 'Starting a new space: should you pick the machine first?');
});

test('a space is shown at the ship its own machine\'s bridge gave it, and keeps that bridge\'s sky', () => {
  const kept = { w1: { ship: 'endurance', label: 'x', system: 'x' }, w2: { ship: 'tardis', label: 'y', system: 'y' } };
  adopt(kept, { w1: { ship: 'tardis', label: 'x', system: 'x #2' } }, ['w1', 'w2'], ['tardis', 'endurance', 'halo']);
  assert.deepEqual(kept.w1, { ship: 'tardis', slot: null, label: 'x', system: 'x #2' });
  assert.equal(kept.w2.ship, null, 'a space the other bridge has not berthed gives up a ship that bridge gave out');
  assert.deepEqual(pair(['tardis', 'endurance', 'halo'], [{ id: 'w1', label: 'x', agents: [] }, { id: 'w2', label: 'y', agents: [] }], kept), ['tardis', 'endurance']);
});

test('a ship this bridge has just claimed stands until the other bridge has taken the claim', () => {
  const kept = { w5: { ship: 'tardis', label: 'new', system: 'new' } };
  adopt(kept, { w5: { ship: 'endurance', label: 'new', system: 'new' } }, ['w5'], ['tardis', 'endurance'], { w5: 'tardis' });
  assert.equal(kept.w5.ship, 'tardis');
});

test('a ship from another machine\'s bridge that is not docked here is not taken', () => {
  const kept = { w1: { ship: 'halo', label: 'x', system: 'x' } };
  adopt(kept, { w1: { ship: 'gone-ship', label: 'x', system: 'x' } }, ['w1'], ['halo']);
  assert.equal(kept.w1.ship, 'halo');
});

test('a claim is taken for its space when the ship is free, and refused when another space holds it', () => {
  const now = 1000000;
  const kept = { w1: { ship: 'halo', label: 'a', system: 'a' }, w2: { ship: 'endurance', label: 'b', system: 'b' } };
  const out = applyClaims(kept, [
    { workspace: 'w2', ship: 'tardis', at: now },
    { workspace: 'w2', ship: 'halo', at: now },
    { workspace: 'w9', ship: 'ranger', at: now },
    { workspace: 'w8', ship: 'ranger', at: now - 700000 },
  ], ['w1', 'w2'], ['tardis', 'halo', 'endurance', 'ranger'], now);
  assert.deepEqual(out.map((item) => item.done), ['taken', 'refused', 'waiting', 'expired']);
  assert.equal(kept.w2.ship, 'tardis');
  assert.equal(kept.w2.system, 'b');
});

test('a claim that names a machine is for that machine alone, and one that names none is for the local machine', () => {
  const now = 1000000;
  const all = [
    { workspace: 'w1', ship: 'tardis', at: now },
    { workspace: 'w1', ship: 'halo', at: now, machine: 'alpha' },
    { workspace: 'w1', ship: 'ranger', at: now, machine: 'bravo' },
  ];
  assert.deepEqual(claimsFor(all, 'alpha', true).map((claim) => claim.ship), ['tardis', 'halo']);
  assert.deepEqual(claimsFor(all, 'bravo', false).map((claim) => claim.ship), ['ranger']);
  assert.deepEqual(claimsFor(all, 'charlie', false), []);
  // The deputy applies a claim for a machine it berths by rule to that machine's own pairings.
  const remote = { w1: { ship: 'halo', label: 'b', system: 'b' } };
  const ships = ['tardis', 'halo', 'endurance', 'ranger'];
  const out = applyClaims(remote, claimsFor(all, 'bravo', false), ['w1'], ships, now);
  assert.deepEqual(out.map((item) => item.done), ['taken']);
  assert.equal(remote.w1.ship, 'ranger');
});

test('a ship picked for a space on a machine with no bridge stands against the deputy\'s own pick until it takes the claim', () => {
  const kept = { w5: { ship: 'tardis', label: 'new', system: 'new' } };
  const deputy = { w5: { ship: 'endurance', label: 'new', system: 'new' } };
  adopt(kept, deputy, ['w5'], ['tardis', 'endurance'], { w5: 'tardis' });
  assert.equal(kept.w5.ship, 'tardis');
  // Once the deputy shows the claimed ship the hold is dropped, and its pairing is taken as it stands.
  adopt(kept, { w5: { ship: 'tardis', label: 'new', system: 'new' } }, ['w5'], ['tardis', 'endurance']);
  assert.equal(kept.w5.ship, 'tardis');
});

test('a ship is never berthed where it and the ship in front or behind cannot both stand', () => {
  // Under the 32 m ceiling the Hail Mary cannot be towed over the Halo; nose to tail the
  // Spindle and the Falcon would reach into each other across the 26 m between the rows.
  assert.equal(fitsBehind('halo', 'hailmary', SIZES), false);
  assert.equal(fitsBehind('hailmary', 'halo', SIZES), false);
  assert.equal(fitsBehind('falcon', 'spindle', SIZES), false);
  assert.equal(fitsBehind('arwing', 'hailmary', SIZES), true);
  assert.equal(fitsBehind('halo', 'nosuchship', SIZES), true);
  // Berth 6 is behind berth 2. With the Halo on 2, the Hail Mary skips 6 for 7.
  const held = new Map([[0, 'arwing'], [1, 'tie'], [2, 'halo'], [3, 'wasp'], [4, 'tug'], [5, 'mule']]);
  assert.equal(berthFor('hailmary', held, 8, SIZES), 7);
  assert.equal(berthFor('tie', new Map([[0, 'arwing'], [1, 'tie'], [2, 'halo'], [3, 'wasp'], [4, 'tug'], [5, 'mule']]), 8, SIZES), 6);
  // The berth it had before, if it still fits there; the lowest that fits if not.
  assert.equal(berthFor('hailmary', held, 8, SIZES, 6), 7);
  assert.equal(berthFor('tie', new Map([[0, 'arwing']]), 8, SIZES, 5), 5);
  // When nothing free fits, the lowest free berth; one row has no partners.
  assert.equal(berthFor('hailmary', new Map([[0, 'arwing'], [1, 'tie'], [2, 'halo'], [3, 'wasp'], [4, 'tug'], [5, 'mule'], [7, 'kestrel']]), 8, SIZES), 6);
  assert.equal(berthFor('hailmary', new Map([[0, 'halo']]), 4, SIZES), 1);
  // pair() berths by the same rule.
  const kept = {};
  const space = (id, label) => ({ id, label, agents: [] });
  pair(['arwing', 'tie', 'halo', 'wasp', 'tug', 'mule', 'hailmary'], ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((name) => space(`w-${name}`, name)), kept, new Set(), { slots: 8, sizes: SIZES });
  assert.deepEqual(Object.values(kept).map((entry) => [entry.ship, entry.slot]), [['arwing', 0], ['tie', 1], ['halo', 2], ['wasp', 3], ['tug', 4], ['mule', 5], ['hailmary', 7]]);
});

test('a space gives up a ship another machine holds only to a machine that outranks it', () => {
  // Two bridges berthed a space each with the Halo at once. The one that keeps it is the one
  // heldElsewhere() puts in `yieldTo` for the other; `taken` alone only keeps new picks off it.
  const space = [{ id: 'w1', label: 'x', agents: [] }];
  const keep = { w1: { ship: 'halo', slot: 2, label: 'x', system: 'x' } };
  assert.deepEqual(pair(['halo', 'tardis'], space, keep, new Set(), { taken: new Set(['halo']), yieldTo: new Set() }), ['halo']);
  assert.equal(keep.w1.slot, 2);
  const give = { w1: { ship: 'halo', slot: 2, label: 'x', system: 'x' } };
  assert.deepEqual(pair(['halo', 'tardis'], space, give, new Set(), { taken: new Set(['halo']), yieldTo: new Set(['halo']) }), ['tardis']);
  assert.equal(give.w1.system, 'x', 'a space keeps its sky when it is given another ship');
});

test('a claim and another bridge\'s pairings keep the berth they were made with', () => {
  const now = 1000000;
  const kept = { w1: { ship: 'halo', slot: 0, label: 'a', system: 'a' }, w2: { ship: null, slot: null, label: 'b', system: 'b' }, w3: { ship: null, label: 'c', system: 'c' } };
  const out = applyClaims(kept, [{ workspace: 'w2', ship: 'tardis', slot: 5, at: now }, { workspace: 'w3', ship: 'ranger', slot: 0, at: now }], ['w1', 'w2', 'w3'], ['tardis', 'halo', 'ranger'], now);
  assert.deepEqual(out.map((item) => item.done), ['taken', 'taken']);
  assert.equal(kept.w2.slot, 5);
  assert.equal(kept.w3.slot, null, 'a berth another ship here stands on is not taken; pair() gives it one');
  pair(['tardis', 'halo', 'ranger'], ['w1', 'w2', 'w3'].map((id) => ({ id, label: kept[id].label, agents: [] })), kept, new Set(), { slots: 8 });
  assert.deepEqual([kept.w1.slot, kept.w2.slot, kept.w3.slot], [0, 5, 1]);
  const told = {};
  adopt(told, { w7: { ship: 'halo', slot: 6, label: 'd', system: 'd' } }, ['w7'], ['halo']);
  assert.equal(told.w7.slot, 6);
});

test('a space the owner moves to another ship takes its sharers along, keeps its berth and its sky', () => {
  const kept = {
    w1: { ship: 'halo', slot: 1, label: 'a', system: 'a' },
    w2: { ship: 'halo', slot: 1, label: 'b', system: 'b #2' },
    w3: { ship: 'tardis', slot: 0, label: 'c', system: 'c' },
  };
  const out = reship(kept, ['w1', 'w2', 'w3'], 'w2', 'falcon', { slots: 8 });
  assert.deepEqual(out, { was: 'halo', moved: ['w1', 'w2'] });
  assert.deepEqual(kept.w1, { ship: 'falcon', slot: 1, label: 'a', system: 'a', chosen: true });
  assert.deepEqual(kept.w2, { ship: 'falcon', slot: 1, label: 'b', system: 'b #2', chosen: true });
  assert.deepEqual(kept.w3, { ship: 'tardis', slot: 0, label: 'c', system: 'c' }, 'a space on another ship stays where it is');
});

test('a ship the owner picks takes another berth when it cannot stand in the old one, and a gone space naming it is forgotten', () => {
  // Berth 6 is behind berth 2, and the Hail Mary cannot be towed over the Halo: it takes the lowest berth that fits.
  const kept = {
    w1: { ship: 'halo', slot: 2, label: 'a', system: 'a' },
    w2: { ship: 'tie', slot: 6, label: 'b', system: 'b' },
    old: { ship: 'hailmary', slot: 5, label: 'c', system: 'c', gone: true },
  };
  assert.deepEqual(reship(kept, ['w1', 'w2'], 'w2', 'hailmary', { slots: 8, sizes: SIZES }), { was: 'tie', moved: ['w2'] });
  assert.equal(kept.w2.slot, 0);
  assert.equal(kept.old, undefined);
  assert.equal(kept.w1.ship, 'halo');
});

test('a space on an original the owner chose stays on it, while one nobody chose still moves to a free known ship', () => {
  const kept = { w1: { ship: 'spindle', slot: 0, label: 'a', system: 'a', chosen: true }, w2: { ship: 'halo', slot: 1, label: 'b', system: 'b' } };
  const ships = pair(['spindle', 'halo', 'falcon', 'tardis'], [space('w1', 'a'), space('w2', 'b')], kept, new Set(['falcon', 'tardis']), { slots: 8 });
  assert.deepEqual(ships, ['spindle', 'falcon']);
  assert.deepEqual(kept.w1, { ship: 'spindle', slot: 0, label: 'a', system: 'a', chosen: true });
  // A new space sharing the chosen ship in a full bay stays on it with the space the owner moved.
  const full = { w1: { ship: 'spindle', slot: 0, label: 'a', system: 'a', chosen: true }, w2: { ship: 'spindle', slot: 0, label: 'b', system: 'b' } };
  assert.deepEqual(pair(['spindle', 'falcon'], [space('w1', 'a'), space('w2', 'b')], full, new Set(['falcon']), { slots: 1 }), ['spindle', 'spindle']);
});

test('a space that loses the ship the owner chose loses the choice with it, and one made again gets the chosen ship back', () => {
  const left = { w1: { ship: 'spindle', slot: 0, label: 'a', system: 'a', chosen: true } };
  assert.deepEqual(pair(['halo'], [space('w1', 'a')], left, new Set()), ['halo']);
  assert.equal(left.w1.chosen, undefined, 'the ship left the fleet');
  const yielded = { w1: { ship: 'spindle', slot: 0, label: 'a', system: 'a', chosen: true } };
  assert.deepEqual(pair(['spindle', 'halo'], [space('w1', 'a')], yielded, new Set(), { taken: new Set(['spindle']) }), ['halo']);
  assert.equal(yielded.w1.chosen, undefined, 'it gave the ship up to another machine\'s space');
  // Made again under the old name: the chosen original over a free known ship, and still chosen.
  const again = { old: { ship: 'spindle', slot: 3, label: 'notes', system: 'notes', gone: true, chosen: true } };
  assert.deepEqual(pair(['spindle', 'falcon'], [space('new', 'notes')], again, new Set(['falcon']), { slots: 8 }), ['spindle']);
  assert.deepEqual(again.new, { ship: 'spindle', slot: 3, label: 'notes', system: 'notes', chosen: true });
  assert.equal(again.old, undefined);
});

test('a claim that moves a space is taken with its sharers and marks them chosen; one without the mark is taken as before', () => {
  const now = 1000000;
  const kept = {
    w1: { ship: 'halo', slot: 2, label: 'a', system: 'a' },
    w2: { ship: 'halo', slot: 2, label: 'b', system: 'b' },
    w3: { ship: 'ranger', slot: 0, label: 'c', system: 'c' },
  };
  const out = applyClaims(kept, [
    { workspace: 'w1', ship: 'tardis', slot: 2, at: now, chosen: true },
    { workspace: 'w3', ship: 'tardis', slot: 0, at: now, chosen: true },
  ], ['w1', 'w2', 'w3'], ['tardis', 'halo', 'ranger'], now, { slots: 8 });
  assert.deepEqual(out.map((item) => item.done), ['taken', 'refused']);
  assert.deepEqual([kept.w1, kept.w2], [
    { ship: 'tardis', slot: 2, label: 'a', system: 'a', chosen: true },
    { ship: 'tardis', slot: 2, label: 'b', system: 'b', chosen: true },
  ]);
  assert.equal(kept.w3.ship, 'ranger');
  // Sent twice: the second finds the spaces moved already and is taken.
  assert.deepEqual(applyClaims(kept, [{ workspace: 'w2', ship: 'tardis', at: now, chosen: true }], ['w1', 'w2', 'w3'], ['tardis', 'halo', 'ranger'], now).map((item) => item.done), ['taken']);
  // A claim from a bridge that knows no moves moves its space alone and chooses nothing.
  const plain = { w1: { ship: 'halo', slot: 2, label: 'a', system: 'a' }, w2: { ship: 'halo', slot: 2, label: 'b', system: 'b' } };
  assert.deepEqual(applyClaims(plain, [{ workspace: 'w1', ship: 'tardis', slot: 2, at: now }], ['w1', 'w2'], ['tardis', 'halo'], now).map((item) => item.done), ['taken']);
  assert.deepEqual(plain, { w1: { ship: 'tardis', slot: null, label: 'a', system: 'a' }, w2: { ship: 'halo', slot: 2, label: 'b', system: 'b' } });
});

test('an original picked for a new space is a real choice only while a known ship was free for it', () => {
  const known = new Set(['falcon', 'tardis']);
  const ships = ['spindle', 'halo', 'falcon', 'tardis'];
  assert.equal(realChoice('spindle', ships, known, new Set(['falcon'])), true, 'the Tardis was free');
  assert.equal(realChoice('spindle', ships, known, new Set(['falcon', 'tardis'])), false, 'no known ship was free');
  assert.equal(realChoice('spindle', ['spindle', 'halo'], known, new Set()), false, 'no known ship is in the fleet');
  assert.equal(realChoice('falcon', ships, known, new Set()), false, 'a known ship needs no keeping');
});

test('a claim for a new space the owner picked an original for marks that space chosen and keeps its berth; one without the mark is taken as before', () => {
  const now = 1000000;
  const kept = {
    w1: { ship: 'halo', slot: 2, label: 'a', system: 'a' },
    w2: { ship: 'halo', slot: 2, label: 'b', system: 'b' },
    w3: { ship: 'falcon', slot: 0, label: 'c', system: 'c' },
  };
  const out = applyClaims(kept, [{ workspace: 'w3', ship: 'spindle', slot: 5, at: now, picked: true }], ['w1', 'w2', 'w3'], ['spindle', 'halo', 'falcon', 'tardis'], now, { slots: 8 });
  assert.deepEqual(out.map((item) => item.done), ['taken']);
  assert.deepEqual(kept.w3, { ship: 'spindle', slot: 5, label: 'c', system: 'c', chosen: true });
  assert.deepEqual([kept.w1, kept.w2], [
    { ship: 'halo', slot: 2, label: 'a', system: 'a' },
    { ship: 'halo', slot: 2, label: 'b', system: 'b' },
  ], 'the spaces on other ships are left as they were');
  // Chosen, it stays on the original though a known ship is free.
  assert.deepEqual(pair(['spindle', 'halo', 'falcon', 'tardis'], [space('w1', 'a'), space('w2', 'b'), space('w3', 'c')], kept, new Set(['halo', 'falcon', 'tardis']), { slots: 8 }), ['halo', 'halo', 'spindle']);
  // Without the mark it is taken as before, chooses nothing, and moves to a known ship that is free.
  const plain = { w3: { ship: 'falcon', slot: 0, label: 'c', system: 'c' } };
  assert.deepEqual(applyClaims(plain, [{ workspace: 'w3', ship: 'spindle', slot: 5, at: now }], ['w3'], ['spindle', 'falcon'], now).map((item) => item.done), ['taken']);
  assert.deepEqual(plain.w3, { ship: 'spindle', slot: 5, label: 'c', system: 'c' });
  assert.deepEqual(pair(['spindle', 'falcon'], [space('w3', 'c')], plain, new Set(['falcon']), { slots: 8 }), ['falcon']);
});

test('the owner\'s choice is taken from another bridge\'s pairings, and dropped with a ship that bridge gave elsewhere', () => {
  const kept = { w1: { ship: 'halo', label: 'a', system: 'a' }, w2: { ship: 'tardis', label: 'b', system: 'b', chosen: true } };
  adopt(kept, { w1: { ship: 'tardis', slot: 4, label: 'a', system: 'a', chosen: true } }, ['w1', 'w2'], ['tardis', 'halo']);
  assert.deepEqual(kept.w1, { ship: 'tardis', slot: 4, label: 'a', system: 'a', chosen: true });
  assert.equal(kept.w2.ship, null);
  assert.equal(kept.w2.chosen, undefined);
  // Moved here and claimed: it stands at the new ship, chosen, until the other bridge says the same.
  const held = { w5: { ship: 'tardis', slot: 0, label: 'n', system: 'n', chosen: true } };
  adopt(held, { w5: { ship: 'halo', slot: 0, label: 'n', system: 'n' } }, ['w5'], ['tardis', 'halo'], { w5: 'tardis' });
  assert.deepEqual(held.w5, { ship: 'tardis', slot: 0, label: 'n', system: 'n', chosen: true });
});

test('a launcher list with none given offers plain claude and codex', () => {
  const { launchers, launcherInfo } = cleanLaunchers({});
  assert.deepEqual(launchers, ['claude', 'codex']);
  assert.equal(launcherInfo.claude.engine, 'Claude');
  assert.equal(launcherInfo.codex.engine, 'Codex');
});

test('a launcher list drops names that cannot be typed as one word, and repeats', () => {
  const { launchers } = cleanLaunchers({ launchers: ['nightly', 'rm -rf ~', 'nightly', '9lives', 'yolo'] });
  assert.deepEqual(launchers, ['nightly', 'yolo']);
});

test('a launcher keeps the engine it was given and the per-machine notes the page does not edit', () => {
  const { launcherInfo } = cleanLaunchers({
    launchers: ['nightly', 'codex'],
    launcherInfo: { nightly: { engine: 'Gemini', checks: 'none', says: 'Neon.', runs: 'agy --model x' }, codex: { engine: 'Codex', machines: { tower: { checks: 'reviewed' } } } },
  });
  assert.equal(launcherInfo.nightly.engine, 'Gemini');
  assert.equal(launcherInfo.nightly.checks, 'none');
  assert.deepEqual(launcherInfo.codex.machines, { tower: { checks: 'reviewed' } });
});

test('a launcher with no engine given or a malformed one is placed by its name, else under Other', () => {
  const { launcherInfo } = cleanLaunchers({ launchers: ['claude2', 'mytool'], launcherInfo: { mytool: { engine: '<b>' } } });
  assert.equal(launcherInfo.claude2.engine, 'Claude');
  assert.equal(launcherInfo.mytool.engine, 'Other');
  assert.equal(cleanLaunchers({ launchers: ['grok'] }).launcherInfo.grok.engine, 'Grok');
});

test('a launcher whose checks are not said is counted as reviewed, never as skipping them', () => {
  assert.equal(cleanLaunchers({ launchers: ['x'], launcherInfo: { x: { checks: 'sometimes' } } }).launcherInfo.x.checks, 'reviewed');
});

// ---- images in a reply ----

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const JPEG = Buffer.from('ffd8ffe000104a464946', 'hex');
const GIF = Buffer.from('GIF89a\x01\x00\x01\x00', 'latin1');
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x24, 0, 0, 0]), Buffer.from('WEBPVP8 ')]);

test('an image is known by its first bytes, whatever it was called', () => {
  assert.equal(sniff(PNG), 'image/png');
  assert.equal(sniff(JPEG), 'image/jpeg');
  assert.equal(sniff(GIF), 'image/gif');
  assert.equal(sniff(WEBP), 'image/webp');
});

test('a file that is not one of the four images is refused, a script dressed as one included', () => {
  assert.equal(sniff(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null);
  assert.equal(sniff(Buffer.from('#!/bin/sh\nrm -rf ~\n')), null);
  assert.equal(sniff(Buffer.alloc(0)), null);
  assert.equal(sniff(PNG.subarray(0, 5)), null);
});

test('a pasted image is named for when it came, with a random tail, and nothing the shell would read', () => {
  const name = pasteName('image/png', new Date(2026, 10, 25, 9, 4, 7), 'a1b2c3');
  assert.equal(name, 'paste-20261125-090407-a1b2c3.png');
  for (const type of Object.keys(IMAGE)) assert.match(pasteName(type), PASTE_NAME);
  assert.doesNotMatch('paste-20261125-090407-a1b2c3.png; rm -rf ~', PASTE_NAME);
});

test('a pasted image is kept in its folder, and pastes older than a week are cleared out', () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'herdr-pastes-'));
  try {
    const now = Date.now();
    const old = path.join(folder, 'paste-20261101-120000-aaaaaa.png');
    const recent = path.join(folder, 'paste-20261124-120000-bbbbbb.png');
    const other = path.join(folder, 'notes.txt');
    for (const file of [old, recent, other]) writeFileSync(file, 'x');
    const ago = (days) => (now - days * 86400000) / 1000;
    utimesSync(old, ago(PASTE_DAYS + 1), ago(PASTE_DAYS + 1));
    utimesSync(recent, ago(2), ago(2));
    utimesSync(other, ago(30), ago(30));
    const kept = keepPaste(PNG, 'paste-20261125-090407-a1b2c3.png', folder, now);
    assert.equal(kept, path.join(folder, 'paste-20261125-090407-a1b2c3.png'));
    assert.deepEqual(readFileSync(kept), PNG);
    assert.deepEqual(readdirSync(folder).sort(), ['notes.txt', 'paste-20261124-120000-bbbbbb.png', 'paste-20261125-090407-a1b2c3.png']);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test('the paste folder is made when it is not there yet', () => {
  const base = mkdtempSync(path.join(tmpdir(), 'herdr-pastes-'));
  try {
    const kept = keepPaste(GIF, 'paste-20261125-090407-cccccc.gif', path.join(base, 'a', 'b'));
    assert.deepEqual(readFileSync(kept), GIF);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("this machine's old pastes are cleared without a paste, by name and age, and nothing else in the folder", () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'herdr-pastes-'));
  try {
    const now = Date.now();
    const ago = (days) => (now - days * 86400000) / 1000;
    const files = {
      'paste-20261101-120000-aaaaaa.png': PASTE_DAYS + 1,    // old: cleared
      'paste-20261102-120000-dddddd.webp': PASTE_DAYS + 30,  // older: cleared
      'paste-20261124-120000-bbbbbb.png': PASTE_DAYS - 1,    // within the week: kept
      'notes.txt': 30,                                       // not a paste: kept
      'paste-old.png': 30,                                   // not a name the bridge gives: kept
    };
    for (const [name, days] of Object.entries(files)) {
      writeFileSync(path.join(folder, name), 'x');
      utimesSync(path.join(folder, name), ago(days), ago(days));
    }
    mkdirSync(path.join(folder, 'paste-20261101-120000-eeeeee.png'));
    assert.deepEqual(prunePastes(folder, now).sort(), ['paste-20261101-120000-aaaaaa.png', 'paste-20261102-120000-dddddd.webp']);
    assert.deepEqual(readdirSync(folder).sort(), ['notes.txt', 'paste-20261101-120000-eeeeee.png', 'paste-20261124-120000-bbbbbb.png', 'paste-old.png']);
    assert.deepEqual(prunePastes(folder, now), [], 'a second pass finds nothing more');
    assert.deepEqual(prunePastes(path.join(folder, 'absent'), now), [], 'no folder yet is no error');
    assert.equal(existsSync(path.join(folder, 'absent')), false, 'and the folder is not made');
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

// 2026-11-27: one empty snapshot from a busy Herdr took a machine offline with every space on it,
// and the owner in orbit was told the space was gone.
test('one bad answer from a machine that just answered keeps its spaces and asks again soon', () => {
  const rate = { local: 2000, remote: 4000, retry: 30000 };
  const machine = { online: true, lastSeen: 100000, source: { kind: 'local' }, workspaces: [{ id: 'w4K' }] };
  const after = failed(machine, 'Unexpected end of JSON input', 105000, rate);
  assert.equal(after.online, undefined);
  assert.equal(after.workspaces, undefined);
  assert.equal(after.nextPoll, 107000);
});

// 2026-11-28: at load 44 to 78 the Mac answered a machine's read in 3.7 s once and missed the
// next, and machines that were up were counted offline. A slow read is not an offline machine.
test('a machine stays online through slow reads until it has missed MISSES in a row and FLAKE ms have passed', () => {
  const rate = { local: 2000, remote: 4000, retry: 30000 };
  const machine = { online: true, lastSeen: 100000, misses: 0, source: { kind: 'remote' }, workspaces: [{ id: 'w4K', agents: [{ key: 'deck/w4K:p1' }] }] };
  // Long past FLAKE, but only one read has failed: it is still up, its picture as it was.
  let now = 100000 + FLAKE * 3;
  for (let read = 1; read < MISSES; read += 1) {
    const after = failed(machine, 'no answer in time', now, rate);
    assert.equal(after.online, undefined, `read ${read} took it offline`);
    assert.equal(after.workspaces, undefined);
    Object.assign(machine, after);
    now += 24000;
  }
  assert.equal(machine.misses, MISSES - 1);
  // Many misses in a row within FLAKE of its last answer keep it up too.
  const quick = failed({ ...machine, misses: MISSES * 4 }, 'no answer in time', 100000 + FLAKE - 1, rate);
  assert.equal(quick.online, undefined);
});

test('a machine offline after MISSES reads in a row past FLAKE keeps its spaces, with no sessions', () => {
  const rate = { local: 2000, remote: 4000, retry: 30000 };
  const machine = { online: true, lastSeen: 100000, misses: MISSES - 1, source: { kind: 'remote' }, workspaces: [{ id: 'w4K', label: 'Notes', ship: 'tie', latest: 'deck/w4K:p1', agents: [{ key: 'deck/w4K:p1' }] }] };
  const after = failed(machine, 'no answer in time', 100000 + FLAKE, rate);
  assert.deepEqual(after, { online: false, error: 'no answer in time', misses: MISSES, workspaces: [{ id: 'w4K', label: 'Notes', ship: 'tie', latest: null, agents: [] }], nextPoll: 100000 + FLAKE + 30000 });
  assert.equal(machine.workspaces[0].agents.length, 1, 'the last good picture is not changed in place');
  assert.equal(failed({ online: false, lastSeen: null }, 'down', 5, rate).online, false);
});

// 2026-11-28: eight ships held by machines that were not answering were drawn nowhere: not in a
// bay, since the machine was sent with no spaces, and not in the stores, since it still held them.
const KEPT = {
  w1: { ship: 'tie', slot: 0, label: 'notes', system: 'notes' },
  w2: { ship: 'bebop', slot: 3, label: 'site', system: 'site #2' },
  w3: { ship: 'ranger', slot: 1, label: 'old', system: 'old', gone: true },
  w4: { ship: null, slot: null, label: 'spare', system: 'spare' },
  w5: { ship: 'tie', slot: 0, label: 'shared', system: 'shared' },
};

test('a machine that is not answering is drawn with every ship it holds, on its berths, and no other', () => {
  const dark = darkSpaces([], KEPT);
  assert.deepEqual(dark.map((space) => [space.id, space.ship, space.slot, space.system, space.agents.length, space.dark]), [
    ['w1', 'tie', 0, 'notes', 0, true],
    ['w2', 'bebop', 3, 'site #2', 0, true],
    ['w5', 'tie', 0, 'shared', 0, true],
  ]);
  assert.deepEqual(new Set(dark.map((space) => space.ship)), new Set(holds(KEPT)));
  assert.deepEqual(holds(KEPT).sort(), ['bebop', 'tie', 'tie']);
});

test('a dark machine\'s spaces keep the names and order they were last seen with', () => {
  const seen = [{ id: 'w2', label: 'Site', system: 'site #2', custom: { sun: 1 } }, { id: 'w1', label: 'Notes' }];
  const dark = darkSpaces(seen, KEPT);
  assert.deepEqual(dark.map((space) => [space.id, space.label]), [['w2', 'Site'], ['w1', 'Notes'], ['w5', 'shared']]);
  assert.deepEqual(dark[0].custom, { sun: 1 });
  assert.deepEqual(darkSpaces([], undefined), []);
});

// What a stranger meets on a first run: no Herdr, an odd answer from it, the example fleet,
// and naming that is said out loud.
test('a herdr command that cannot be started is told apart from one that failed', () => {
  assert.equal(notInstalled(Object.assign(new Error('x'), { code: 'ENOENT' })), true);
  assert.equal(notInstalled(Object.assign(new Error('x'), { code: 'EACCES' })), true);
  assert.equal(notInstalled(Object.assign(new Error('x'), { code: 1 })), false);
  assert.equal(notInstalled(new Error('no answer')), false);
  assert.equal(NO_HERDR, 'Herdr was not found on this machine');
});

test('a saved machine list that is not a list is read as none, with a warning', () => {
  for (const answer of [{}, null, 'machines', 3]) {
    const { saved, warning } = savedList(answer);
    assert.deepEqual(saved, []);
    assert.match(warning, /not a list/);
  }
  assert.match(savedList({}).warning, /an object/);
  const { saved, warning } = savedList([{ label: 'studio', enabled: true }, { enabled: true }, null, { label: 7 }]);
  assert.equal(warning, null);
  assert.deepEqual(saved, [{ label: 'studio', enabled: true }]);
});

const EXAMPLE = JSON.parse(readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'fleet.example.json'), 'utf8'));

test('on the example fleet this machine takes the hub, and the rest stay examples', () => {
  const out = exampleHub(EXAMPLE, 'Kenny-Mac.local', true);
  const hub = out.machines.find((machine) => machine.slot === 'hub');
  assert.equal(hub.id, 'KennyMac');
  assert.deepEqual(hub.match, ['kenny-mac']);
  assert.equal(hub.name, 'KENNY-MAC');
  assert.equal(hub.short, 'KENNY-MAC');
  assert.deepEqual(out.machines.filter((machine) => machine.slot !== 'hub'), EXAMPLE.machines.filter((machine) => machine.slot !== 'hub').map((machine) => ({ ...machine, match: [] })));
  assert.equal(EXAMPLE.machines.find((machine) => machine.slot === 'hub').id, 'tower', 'the file itself keeps its example hub');
});

// The audit of 2026-12-02: the example machines kept their match words, so a saved Herdr machine
// labelled "studio", or this host named studio, was polled and driven as a made-up example.
test('on the example fleet only the hub can be matched: a saved machine or this host named like an example stays dark', () => {
  const saved = [{ label: 'studio', target: 'someone@studio', enabled: true }, { label: 'laptop', target: 'someone@laptop', enabled: true }, { label: 'homelab', target: 'h', enabled: true }, { label: 'buildbox', target: 'b', enabled: true }];
  for (const hostname of ['studio', 'Studio.local', 'kenny-mac']) {
    const host = hostname.split('.')[0].toLowerCase();
    const machines = exampleHub(EXAMPLE, hostname, true).machines;
    const sources = machines.map((machine) => ({ slot: machine.slot, source: sourceFor(machine, host, saved) }));
    assert.deepEqual(sources.filter((entry) => entry.source.kind !== 'none'), [{ slot: 'hub', source: { kind: 'local' } }], hostname);
    assert.equal(sources.filter((entry) => entry.source.kind === 'none').length, 4, hostname);
    for (const machine of machines.filter((machine) => machine.slot !== 'hub')) assert.deepEqual(machine.match, [], machine.id);
  }
});

test("a machine of the owner's own fleet is matched to this host first, then an enabled saved machine", () => {
  const machine = { id: 'studio', match: ['studio', 'studio-mac'] };
  const saved = [{ label: 'Studio-Mac', target: 'off', enabled: false }, { label: 'STUDIO', target: 'someone@studio', enabled: true }];
  assert.deepEqual(sourceFor(machine, 'studio-mac', saved), { kind: 'local' });
  assert.deepEqual(sourceFor(machine, 'tower', saved), { kind: 'remote', label: 'STUDIO', target: 'someone@studio' });
  assert.deepEqual(sourceFor(machine, 'tower', saved.slice(0, 1)), { kind: 'none' }, 'a saved machine turned off is not used');
  assert.deepEqual(sourceFor({ id: 'x', match: [] }, 'x', saved), { kind: 'none' });
});

test("a fleet file of the owner's own is returned untouched", () => {
  assert.equal(exampleHub(EXAMPLE, 'Kenny-Mac.local', false), EXAMPLE);
});

test('an odd host name still gives the hub a valid id', () => {
  const ID = /^[A-Za-z0-9]{1,24}$/;
  for (const [host, want] of [['a.b.c', 'a'], ['my-box', 'mybox'], ['\u00e9t\u00e9-pc', 'tpc'], ['\u6771\u4eac', 'tower'], ['', 'tower'], [undefined, 'tower'], ['x'.repeat(40), 'x'.repeat(24)], ['Studio', 'tower']]) {
    const hub = exampleHub(EXAMPLE, host, true).machines.find((machine) => machine.slot === 'hub');
    assert.match(hub.id, ID, String(host));
    assert.equal(hub.id, want, String(host));
    assert.ok(hub.name.length > 0);
  }
});

test('the example fleet ships with naming off, and naming reads the fleet file and the environment', () => {
  assert.equal(EXAMPLE.names, false);
  assert.equal(typeof EXAMPLE.namesNote, 'string');
  assert.equal(namingOn({ names: false }, {}), false);
  assert.equal(namingOn({ names: true }, {}), true);
  assert.equal(namingOn({}, {}), true);
  assert.equal(namingOn({}, { HERDR_WORLD_NAMES: 'off' }), false);
  assert.equal(namingOn({ names: true }, { HERDR_WORLD_NAMES: 'off' }), false);
});

test('with no graphics level kept, or none that reads, the page is drawn at medium', () => {
  const keep = mkdtempSync(path.join(tmpdir(), 'herdr-world-graphics-'));
  try {
    const file = path.join(keep, 'graphics.json');
    assert.equal(readGraphics(file), 'medium', 'no file');
    writeFileSync(file, '{ not json');
    assert.equal(readGraphics(file), 'medium', 'unreadable');
    writeFileSync(file, JSON.stringify({ level: 'extreme' }));
    assert.equal(readGraphics(file), 'medium', 'not one of the four');
    writeFileSync(file, JSON.stringify(['high']));
    assert.equal(readGraphics(file), 'medium', 'not an object with a level');
  } finally {
    rmSync(keep, { recursive: true, force: true });
  }
});

test('a world is kept for one space at a time, and given up again; anything that is not a world is refused', () => {
  const keep = mkdtempSync(path.join(tmpdir(), 'herdr-world-worlds-'));
  try {
    const file = path.join(keep, 'inner', 'worlds.json');
    assert.deepEqual(readWorlds(file), {});
    assert.deepEqual(saveWorld(file, 'studio/notes', 12), { status: 200, payload: { world: 12 }, homes: { 'studio/notes': 12 } });
    assert.equal(saveWorld(file, 'attic/notes', 12).status, 409, 'it is taken');
    assert.equal(saveWorld(file, 'studio/notes', 12).status, 200, 'by its own space it can be kept again');
    assert.equal(saveWorld(file, 'attic/notes', 0).status, 200);
    for (const world of [-1, 2000, 1.5, '3', undefined]) assert.equal(saveWorld(file, 'studio/notes', world).status, 400, String(world));
    assert.deepEqual(readWorlds(file), { 'studio/notes': 12, 'attic/notes': 0 });
    assert.deepEqual(saveWorld(file, 'studio/notes', null).homes, { 'attic/notes': 0 });
    assert.deepEqual(readWorlds(file), { 'attic/notes': 0 });
    writeFileSync(file, JSON.stringify({ a: 5, b: 99999, c: 'x' }));
    assert.deepEqual(readWorlds(file), { a: 5 }, 'a bare number is a world kept before times were');
    writeFileSync(file, '{ not json');
    assert.deepEqual(readWorlds(file), {});
    assert.ok(KEPT_FILES.includes('worlds.json'), 'shut to other accounts at start-up with the rest');
  } finally {
    rmSync(keep, { recursive: true, force: true });
  }
});

test('two machines that read each other\'s worlds come to the same list, the newest word on each space', () => {
  const keep = mkdtempSync(path.join(tmpdir(), 'herdr-world-worlds-'));
  try {
    const [here, there] = ['here', 'there'].map((name) => path.join(keep, name, 'worlds.json'));
    const said = (file) => JSON.parse(readFileSync(file, 'utf8'));
    const share = () => [takeWorlds(here, said(there)), takeWorlds(there, said(here))];
    saveWorld(here, 'studio/notes', 12, 1000);
    saveWorld(there, 'attic/notes', 7, 1000);
    assert.deepEqual(share(), [true, true]);
    assert.deepEqual(readWorlds(here), { 'studio/notes': 12, 'attic/notes': 7 });
    assert.deepEqual(readWorlds(there), readWorlds(here));
    assert.deepEqual(share(), [false, false], 'nothing new, nothing written');
    saveWorld(there, 'studio/notes', null, 2000);
    share();
    assert.deepEqual(readWorlds(here), { 'attic/notes': 7 }, 'given up there, it does not come back from here');
    saveWorld(here, 'studio/notes', 30, 1500);
    share();
    assert.equal(readWorlds(there)['studio/notes'], 30, 'said last, though this clock runs behind');
    saveWorld(here, 'studio/notes', 40, 3000);
    saveWorld(there, 'attic/notes', 40, 3001);
    share();
    assert.deepEqual(readWorlds(here), { 'attic/notes': 40 }, 'one world given to two spaces is the later one\'s');
    assert.deepEqual(readWorlds(there), readWorlds(here));
    writeFileSync(here, JSON.stringify({ 'studio/notes': 5 }));
    writeFileSync(there, JSON.stringify({ 'studio/notes': { world: 6, at: 1 } }));
    share();
    assert.deepEqual([readWorlds(here), readWorlds(there)], [{ 'studio/notes': 6 }, { 'studio/notes': 6 }], 'a list from before times were kept gives way');
    for (const junk of [null, 'x', [], { a: { world: 9999, at: 1 } }, { a: { world: 3 } }, { a: { world: 3, at: 9e15 } }]) assert.equal(takeWorlds(here, junk), false, JSON.stringify(junk));
  } finally {
    rmSync(keep, { recursive: true, force: true });
  }
});

test('a graphics level chosen on the page is kept and read back; any other word is refused and nothing is kept', () => {
  const keep = mkdtempSync(path.join(tmpdir(), 'herdr-world-graphics-'));
  try {
    const file = path.join(keep, 'inner', 'graphics.json');
    assert.deepEqual(saveGraphics(file, { level: 'low' }), { status: 200, payload: { level: 'low' } });
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { level: 'low' });
    assert.equal(readGraphics(file), 'low');
    assert.equal(saveGraphics(file, { level: 'ultra' }).status, 200);
    assert.equal(readGraphics(file), 'ultra');
    for (const body of [{ level: 'extreme' }, { level: 'LOW' }, { level: 3 }, {}, null]) {
      const answer = saveGraphics(file, body);
      assert.equal(answer.status, 400, JSON.stringify(body));
      assert.match(answer.payload.error, /not a graphics level/);
    }
    assert.equal(readGraphics(file), 'ultra', 'a refused word leaves the kept level alone');
    assert.ok(KEPT_FILES.includes('graphics.json'), 'shut to other accounts at start-up with the rest');
  } finally {
    rmSync(keep, { recursive: true, force: true });
  }
});

test('the page is served with its token and its graphics level filled in', () => {
  const page = readFileSync(new URL('../world/index.html', import.meta.url), 'utf8');
  const filled = fillPage(page, 'abc123', 'high');
  assert.match(filled, /<meta name="herdr-world-token" content="abc123">/);
  assert.match(filled, /<meta name="herdr-world-graphics" content="high">/);
  assert.ok(!filled.includes('__HERDR_WORLD_'), 'nothing left unfilled');
});

test('a move worked out for a claim leaves the pairings as they are, and gives what reship() then does', () => {
  const kept = {
    w1: { ship: 'halo', slot: 1, label: 'a', system: 'a' },
    w2: { ship: 'halo', slot: 1, label: 'b', system: 'b' },
    old: { ship: 'falcon', slot: 3, label: 'c', system: 'c', gone: true },
  };
  const before = structuredClone(kept);
  const plan = reshipped(kept, ['w1', 'w2'], 'w2', 'falcon', { slots: 8 });
  assert.deepEqual(kept, before, 'nothing here changes until the claim is sent');
  assert.deepEqual([plan.was, plan.moved, plan.kept.w2.slot, plan.kept.old], ['halo', ['w1', 'w2'], 1, undefined]);
  reship(kept, ['w1', 'w2'], 'w2', 'falcon', { slots: 8 });
  assert.deepEqual({ ...plan.kept }, { ...kept });
});

// A machine that is not answering: its spaces are moved in the pairings alone, and what is owed to
// the bridge that berths it is worked out from them once it answers.
const asleep = () => ({
  w1: { ship: 'halo', slot: 1, label: 'a', system: 'a' },
  w2: { ship: 'halo', slot: 1, label: 'b', system: 'b' },
  w3: { ship: 'tie', slot: 0, label: 'c', system: 'c' },
  old: { ship: 'mule', slot: 3, label: 'd', system: 'd', gone: true },
});

test('a space on a machine not answering moves with its sharers after a restart, when no space has been seen', () => {
  const kept = asleep();
  assert.deepEqual(moveDark(kept, [], 'w2', 'falcon', { slots: 8 }), { was: 'halo', moved: ['w1', 'w2'] });
  assert.deepEqual(kept.w1, { ship: 'falcon', slot: 1, label: 'a', system: 'a', chosen: true, owed: true });
  assert.deepEqual(kept.w2, { ship: 'falcon', slot: 1, label: 'b', system: 'b', chosen: true, owed: true });
  assert.deepEqual(kept.w3, asleep().w3, 'a space on another ship stays where it is');
  assert.deepEqual(holds(kept).sort(), ['falcon', 'falcon', 'tie'], 'the new ship is held and the old one is free');
  assert.deepEqual(darkSpaces([], kept).map((space) => [space.id, space.ship, space.slot]), [['w1', 'falcon', 1], ['w2', 'falcon', 1], ['w3', 'tie', 0]]);
  // The ship let go is free for another space there, and one that a gone space names can be taken.
  assert.deepEqual(moveDark(kept, [], 'w3', 'halo', { slots: 8 }).moved, ['w3']);
  assert.deepEqual(moveDark(kept, [], 'w3', 'mule', { slots: 8 }).was, 'halo');
  assert.equal(kept.old, undefined);
});

test('what is owed is one move for each ship, at the ship the owner picked last, and settling it leaves the choice', () => {
  const kept = asleep();
  assert.deepEqual(owing(kept, ['w1', 'w2', 'w3']), [], 'nothing was moved');
  moveDark(kept, [], 'w1', 'falcon', { slots: 8 });
  moveDark(kept, [], 'w3', 'bebop', { slots: 8 });
  moveDark(kept, [], 'w1', 'tardis', { slots: 8 });
  const moves = owing(kept, ['w1', 'w2', 'w3']);
  assert.deepEqual(moves, [
    { workspace: 'w1', ship: 'tardis', slot: 1, moved: ['w1', 'w2'] },
    { workspace: 'w3', ship: 'bebop', slot: 0, moved: ['w3'] },
  ]);
  settled(kept, ['w1', 'w2'], 'falcon');
  assert.equal(owing(kept, ['w1', 'w2', 'w3']).length, 2, 'a claim for a ship the owner has moved on from settles nothing');
  for (const { moved, ship } of moves) settled(kept, moved, ship);
  assert.deepEqual(owing(kept, ['w1', 'w2', 'w3']), []);
  assert.deepEqual(kept.w1, { ship: 'tardis', slot: 1, label: 'a', system: 'a', chosen: true });
});

test('a space with an owed move is held against the older pairing of the bridge that berths it, and pair() keeps the mark', () => {
  const ids = ['w1', 'w2', 'w3'];
  const ships = ['halo', 'tie', 'falcon'];
  const theirs = { w1: { ship: 'halo', slot: 1, label: 'a', system: 'a' }, w2: { ship: 'halo', slot: 1, label: 'b', system: 'b' }, w3: { ship: 'tie', slot: 0, label: 'c', system: 'c' } };
  const kept = asleep();
  moveDark(kept, [], 'w1', 'falcon', { slots: 8 });
  assert.deepEqual(owedShips(kept), { w1: 'falcon', w2: 'falcon' });
  const undone = structuredClone(kept);
  adopt(undone, theirs, ids, ships);
  assert.equal(undone.w1.ship, 'halo', 'without the hold the move is undone');
  adopt(kept, theirs, ids, ships, owedShips(kept));
  assert.deepEqual(pair(ships, [space('w1', 'a'), space('w2', 'b'), space('w3', 'c')], kept, new Set(['halo', 'tie']), { slots: 8 }), ['falcon', 'falcon', 'tie']);
  assert.deepEqual(kept.w1, { ship: 'falcon', slot: 1, label: 'a', system: 'a', chosen: true, owed: true });
  // Another bridge that reads the pairings takes the choice and passes the mark over.
  const other = {};
  adopt(other, kept, ids, ships);
  assert.deepEqual(other.w1, { ship: 'falcon', slot: 1, label: 'a', system: 'a', chosen: true });
});

test('an owed space that has gone, or that lost its ship, is owed nothing any more', () => {
  const kept = asleep();
  moveDark(kept, [], 'w1', 'falcon', { slots: 8 });
  assert.deepEqual(owing(kept, ['w2', 'w3']), [{ workspace: 'w2', ship: 'falcon', slot: 1, moved: ['w2'] }]);
  assert.equal(kept.w1.owed, undefined, 'the space has gone');
  assert.equal(kept.w1.ship, 'falcon', 'it is still remembered for a space made again');
  // The ship left the fleet: with another to give, the space is paired afresh; with none, it has no ship.
  for (const [ships, ship] of [[['tie'], 'tie'], [[], null]]) {
    const lost = { w1: { ship: 'falcon', slot: 1, label: 'a', system: 'a', chosen: true, owed: true } };
    assert.deepEqual(pair(ships, [space('w1', 'a')], lost, new Set(), { slots: 8 }), [ship]);
    assert.deepEqual(owing(lost, ['w1']), []);
    assert.equal(lost.w1.owed, undefined);
  }
});

test('a move whose claim could not be sent tells the page whose bridge did not answer, and why', () => {
  assert.equal(unsentMove("tower's own bridge", 'ssh: connect to host tower port 22: Operation timed out\n'), "The space stays on its ship: tower's own bridge could not be reached (ssh: connect to host tower port 22: Operation timed out). Try again once it answers.");
  assert.equal(unsentMove("studio's bridge, which berths it", ''), "The space stays on its ship: studio's bridge, which berths it could not be reached. Try again once it answers.");
});

test('a tab or pane keeps its name while Herdr still has it, agent seen or not', () => {
  const keys = liveNameKeys('buildbox', [{ id: 'wEJ' }], ['wEJ:t1', 'wEJ:t3'], ['wEJ:p1', 'wEJ:p3']);
  assert.ok(keys.has('buildbox/space/wEJ'));
  assert.ok(keys.has('buildbox/tab/wEJ:t3'));             // its pane shows no agent just now
  assert.ok(keys.has('buildbox/pane/wEJ:p3'));
  assert.ok(!keys.has('buildbox/tab/wEJ:t9'));            // closed: forgotten
  assert.ok(!keys.has('homelab/tab/wEJ:t1'));             // another machine's
});
