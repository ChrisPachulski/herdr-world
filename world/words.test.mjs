// A line of parts joined by dots must break only between parts, so a box that wraps it never
// leaves a figure apart from its label or starts a line with a dot.
//
//   node --test world/words.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { strung, strand, nameOf, sharedTab, darkLine, clock, dayParts } from './words.js';

// 2026-11-28: a machine that is not answering keeps its ships on its berths, dark, and its signs
// say so and when it was last seen.
test('a dark machine\'s signs say it is not answering and when it was last seen', () => {
  const now = new Date(2026, 10, 28, 15, 30).getTime();
  const seen = new Date(2026, 10, 28, 9, 5).getTime();
  assert.equal(darkLine({ source: 'remote', lastSeen: seen }, now), `NOT ANSWERING  \u00b7  LAST SEEN ${clock(seen)}`);
  assert.equal(darkLine({ source: 'remote', lastSeen: new Date(2026, 10, 26, 22, 40).getTime() }, now), 'NOT ANSWERING  \u00b7  LAST SEEN 26 NOV 22:40');
  assert.equal(darkLine({ source: 'remote', lastSeen: null }, now), 'NOT ANSWERING');
  assert.equal(darkLine({ source: 'none', lastSeen: seen }, now), 'NOT SET UP');
});

test('strung breaks only after a dot', () => {
  const line = strung(['Standing by 24 min+', 'tab 2', '', 'ctx 19%']);
  assert.equal(line.replace(/ /g, '~'), 'Standing~by~24~min+~·  tab~2~·  ctx~19%');
  assert.deepEqual(line.split(' ').filter(Boolean), ['Standing by 24 min+ ·', 'tab 2 ·', 'ctx 19%']);
});

// A stand-in for the few DOM calls strand makes, so the test runs in node.
function fakeNode(tag = 'span') {
  const node = { tag, className: '', children: [], classes: new Set() };
  node.ownerDocument = { createElement: (name) => fakeNode(name) };
  node.classList = { add: (name) => node.classes.add(name) };
  node.append = (...items) => node.children.push(...items);
  node.replaceChildren = (...items) => { node.children = items; };
  return node;
}

test('strand puts each part in a box of its own and keeps a grouped part together', () => {
  const badge = fakeNode('em');
  const node = strand(fakeNode('i'), ['Standing by 4 min+', '', 'tab 2', ['ctx 19%', ' · ', badge]]);
  assert.ok(node.classes.has('strand'));
  const [line] = node.children;
  assert.equal(line.className, 'strand-line');
  assert.deepEqual(line.children.map((box) => box.children), [['Standing by 4 min+'], ['tab 2'], ['ctx 19%', ' · ', badge]]);
});

const alone = { label: null, name: 'worker', title: 'Fix the exporter', kind: 'claude', tab: { label: 'Kenny', named: true, shared: false } };

test('a session is named by its pane label, then its tab when it has the tab to itself, then the agent', () => {
  assert.equal(nameOf({ ...alone, label: 'Merge Lancer' }), 'Merge Lancer');
  assert.equal(nameOf(alone), 'Kenny');
  assert.equal(nameOf({ ...alone, tab: { ...alone.tab, named: false, label: '2' } }), 'worker');
  const bare = { ...alone, tab: { label: '2', named: false, shared: false } };
  assert.equal(nameOf({ ...bare, name: null }), 'Fix the exporter');
  assert.equal(nameOf({ ...bare, name: null, title: '' }), 'claude');
  assert.equal(nameOf({ kind: 'codex' }), 'codex');
});

test('a tab that several sessions share does not name any of them', () => {
  const shared = { ...alone, tab: { label: 'Fleet Ship Merges', named: true, shared: true } };
  assert.equal(nameOf(shared), 'worker');
  assert.equal(nameOf({ ...shared, label: 'Merge Lancer' }), 'Merge Lancer');
  assert.equal(sharedTab(shared), 'Fleet Ship Merges');
  assert.equal(sharedTab(alone), '');
  assert.equal(sharedTab({ ...shared, tab: { ...shared.tab, named: false } }), '');
});

test('the day\'s figures say only what has happened, and a wait from before the bridge looked is a floor', () => {
  const day = { answered: 7, median: 3.6, worst: 72, hours: 1.4, desk: 5 / 7, floor: false };
  assert.deepEqual(dayParts(day), ['MEDIAN 4 MIN', 'WORST 1 H 12 MIN', '1.4 H BLOCKED', '71% FROM THE DESK']);
  assert.equal(dayParts({ ...day, floor: true })[1], 'WORST OVER 1 H 12 MIN');
  assert.deepEqual(dayParts({ ...day, median: 0.4, worst: 0.9, hours: 0 }), ['MEDIAN UNDER 1 MIN', 'WORST UNDER 1 MIN', '71% FROM THE DESK']);
  assert.deepEqual(dayParts({ answered: 0, median: null, worst: null, hours: 0.3, desk: null }), ['0.3 H BLOCKED']);
  assert.deepEqual(dayParts({ answered: 0, median: null, worst: null, hours: 0, desk: null }), []);
  assert.deepEqual(dayParts(undefined), []);
});
