// A line of parts joined by dots must break only between parts, so a box that wraps it never
// leaves a figure apart from its label or starts a line with a dot.
//
//   node --test world/words.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { strung, strand } from './words.js';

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
