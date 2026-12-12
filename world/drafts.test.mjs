import test from 'node:test';
import assert from 'node:assert/strict';
import { createDrafts } from './drafts.js';

test('the text of each unsent draft survives a reload of this tab, never its confirmation or object URLs', () => {
  const saved = new Map();
  const storage = { getItem: (k) => saved.get(k), setItem: (k,v) => saved.set(k,v), removeItem: (k) => saved.delete(k) };
  const book = createDrafts(storage);
  const a = book.forPane('hub/w1:p1');
  a.edit('hello');
  a.shots.push({ url: 'blob:private', path: '/sample' });
  book.forPane('away/w1:p1').edit('there');
  assert.ok(book.hasDrafts());
  const copy = createDrafts(storage);
  assert.equal(copy.forPane('hub/w1:p1').text, 'hello');
  assert.equal(copy.forPane('away/w1:p1').text, 'there');
  assert.deepEqual(copy.forPane('hub/w1:p1').shots, []);
  copy.forget('hub/w1:p1');
  assert.equal(createDrafts(storage).forPane('hub/w1:p1').text, '');
});

test('a slow reply cannot erase later text or attachments, including a new draft with identical text', () => {
  const released = [];
  const book = createDrafts(null, (url) => released.push(url));
  const a = book.forPane('a');
  a.edit('again');
  a.shots.push({ url: 'old', path: '/one' });
  const sent = a.begin();
  assert.equal(sent.text, 'again\n/one');
  assert.equal(a.begin(), null);
  a.edit('');
  a.edit('again');
  a.shots.push({ url: 'new', path: '/two' });
  a.finish(sent, { ok: true });
  assert.equal(a.text, 'again');
  assert.deepEqual(a.shots.map((s) => s.url), ['new']);
  assert.deepEqual(released, ['old']);
  a.finish(a.begin(), { ok: true });
  assert.equal(a.text, '');
  assert.equal(book.hasDrafts(), false);
  assert.deepEqual(released, ['old', 'new']);
});

test('a focus warning confirms only an unchanged retry in the same pane', () => {
  const book = createDrafts({ getItem() { throw Error(); }, setItem() { throw Error(); } });
  const a = book.forPane('a');
  a.edit('one');
  a.finish(a.begin(), { code: 'pane_focused' });
  const retry = a.begin();
  assert.equal(retry.confirmFocused, true);
  a.finish(retry, { code: 'pane_focused' });
  a.edit('different');
  assert.equal(a.begin().confirmFocused, false);
  assert.equal(book.forPane('b').text, '');
});
