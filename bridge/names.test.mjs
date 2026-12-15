import test from 'node:test';
import assert from 'node:assert/strict';
import { tidyName, defaultTab, defaultSpace, mayName, due, screenText, sessionPrompt, quietEnv, RECHECK } from './names.mjs';

test('a reply of two or three plain words becomes a Title Case name', () => {
  assert.equal(tidyName('grandline data refresh'), 'Grandline Data Refresh');
  assert.equal(tidyName('"iPhone layout fix"'), 'iPhone Layout Fix');
  assert.equal(tidyName('Sure, here it is:\nTARDIS Swirl'), 'TARDIS Swirl');
  assert.equal(tidyName('**Hangar Ramps**.'), 'Hangar Ramps');
});

test('a reply that is not a name gives nothing', () => {
  for (const reply of ['', 'Solo', 'one two three four', 'rm -rf /', 'Data: Refresh', 'Name \u{1F680} Here', 'Supercalifragilisticexpialidocious Antidisestablishment']) assert.equal(tidyName(reply), '', reply);
});

test('KEEP and NONE come back as themselves', () => {
  assert.equal(tidyName('KEEP'), 'KEEP');
  assert.equal(tidyName('none.'), 'NONE');
});

test("Herdr's own labels count as no name", () => {
  assert.ok(defaultTab(''));
  assert.ok(defaultTab('3'));
  assert.ok(!defaultTab('Tardis'));
  assert.ok(defaultSpace('herdr-world', '/Users/someone/herdr-world'));
  assert.ok(defaultSpace('Herdr-World', '/Users/someone/herdr-world/'));
  assert.ok(defaultSpace('', '/x'));
  assert.ok(defaultSpace('~', '/Users/someone'));
  assert.ok(!defaultSpace('Ship Bay', '/Users/someone/herdr-world'));
  assert.ok(defaultSpace('analytics-repo', '~/src/analytics-repo/Python/projects'));
  assert.ok(defaultSpace('analytics-repo', '/Users/someone/src/analytics-repo/Python'));
  assert.ok(!defaultSpace('Ship Bay', '~/src/analytics-repo/Python'));
});

test("a name the owner gave is never the bridge's to change", () => {
  assert.ok(mayName('3', undefined, true));
  assert.ok(mayName('Hangar Ramps', 'Hangar Ramps', false));
  assert.ok(!mayName('Tardis', undefined, false));
  assert.ok(!mayName('Tardis', 'Hangar Ramps', false));
});

test('a session is looked at when at rest, once it has moved on, and a named one only after RECHECK', () => {
  const now = 10 * RECHECK;
  assert.ok(due(undefined, { status: 'done', seq: 4 }, now));
  assert.ok(!due(undefined, { status: 'working', seq: 4 }, now));
  assert.ok(!due({ name: null, seq: 4, at: now }, { status: 'idle', seq: 4 }, now));
  assert.ok(due({ name: null, seq: 4, at: now }, { status: 'idle', seq: 5 }, now));
  assert.ok(!due({ name: 'A B', seq: 4, at: now - RECHECK + 1 }, { status: 'done', seq: 9 }, now));
  assert.ok(due({ name: 'A B', seq: 4, at: now - RECHECK }, { status: 'done', seq: 9 }, now));
});

test("the model is shown the session's last lines, cut to size", () => {
  const screen = Array.from({ length: 400 }, (_, i) => `line ${i} ${'x'.repeat(30)}`).join('\n');
  const text = screenText(screen);
  assert.ok(text.length <= 3500);
  assert.ok(text.includes('line 399'));
});

test("a screen the conversation reader does not know is shown as it stands", () => {
  const screen = '> refactor the billing exporter to stream rows\n\n  Working on it: reading exporter.py\n\n  ← for agents · ? for shortcuts';
  assert.match(screenText(screen), /billing exporter/);
});

test('a prompt for a named session offers KEEP, and one for a new session does not', () => {
  const base = { folder: '~/code', title: '', others: [], screen: 'x' };
  assert.match(sessionPrompt({ ...base, current: 'Hangar Ramps' }), /KEEP/);
  assert.doesNotMatch(sessionPrompt({ ...base, current: '' }), /KEEP/);
});

test('a prompt for a session in a shared tab names the tab and its tab-mates, once', () => {
  const base = { folder: '~/code', title: '', screen: 'x', current: '' };
  const prompt = sessionPrompt({ ...base, mates: ['Merge Lancer', 'Merge Falcon'], others: ['Merge Lancer', 'Merge Falcon', 'Docs Sweep'], tab: 'Fleet Ship Merges' });
  assert.match(prompt, /It shares the tab Fleet Ship Merges with: Merge Lancer; Merge Falcon\./);
  assert.match(prompt, /does that its tab-mates do not/);
  assert.match(prompt, /must differ from: Docs Sweep\n/);
  assert.match(sessionPrompt({ ...base, mates: ['Merge Lancer'], others: ['Merge Lancer'] }), /It shares its tab with: Merge Lancer/);
  assert.doesNotMatch(sessionPrompt({ ...base, mates: ['Merge Lancer'], others: ['Merge Lancer'] }), /Other sessions/);
});

test('a prompt with no tab-mates is the one a session alone in its tab always had', () => {
  const prompt = sessionPrompt({ folder: '~/code', title: 'x', others: ['Docs Sweep'], current: '', screen: 'y' });
  assert.doesNotMatch(prompt, /shares/);
  assert.match(prompt, /must differ from: Docs Sweep/);
});

test('a pane with no label is the namer to name, and one the owner labelled is not', () => {
  assert.ok(mayName(undefined, undefined, !undefined));
  assert.ok(mayName('Merge Lancer', 'Merge Lancer', false));
  assert.ok(!mayName('Merge Lancer', undefined, false));
});

test("the model runs clear of the Herdr pane and Claude session the bridge came from", () => {
  const env = quietEnv({ PATH: '/bin', HERDR_ENV: '1', HERDR_PANE_ID: 'w1:p1', HERDR_WORLD_KEEP: '/k', CLAUDECODE: '1', HOME: '/h' });
  assert.deepEqual(Object.keys(env).sort(), ['HERDR_WORLD_KEEP', 'HOME', 'PATH']);
});
