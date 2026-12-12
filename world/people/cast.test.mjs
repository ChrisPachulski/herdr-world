import test from 'node:test';
import assert from 'node:assert/strict';
import * as figures from './figure.js';

test('only requested ships load, two ships can share one in-flight figure, and an unlisted guest stays empty', async () => {
  const calls = [];
  const cast = figures.createCast({ one: ['a.glb', 'b.glb'], two: 'a.glb', three: 'c.glb' }, async (url) => {
    calls.push(url.pathname.split('/').pop());
    return { url: url.href };
  });
  assert.deepEqual(calls, []);
  await Promise.all([cast.load('one'), cast.load('one'), cast.load('two'), cast.load('missing')]);
  assert.deepEqual(calls.sort(), ['a.glb', 'b.glb']);
  assert.equal(cast.figures.get('one').length, 2);
  assert.equal(cast.figures.get('one')[0], cast.figures.get('two')[0]);
  assert.equal(cast.figures.has('missing'), false);
  await cast.load('three');
  assert.deepEqual(calls, ['a.glb', 'b.glb', 'c.glb']);
});
