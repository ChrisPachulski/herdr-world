// The graphics levels: which one a visit draws at, and what each one means.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, DEFAULT, levelFrom, SETTINGS, LEVEL, GRAPHICS } from './graphics.js';

test('the query wins for the visit, then the kept level, then medium', () => {
  assert.equal(DEFAULT, 'medium');
  assert.equal(levelFrom('low', ''), 'low');
  assert.equal(levelFrom('low', '?graphics=ultra'), 'ultra');
  assert.equal(levelFrom('high', '?lean=0&graphics=low&glow=0'), 'low');
  assert.equal(levelFrom('high', '?graphics=extreme'), 'high', 'a word in the query that is not a level is ignored');
  assert.equal(levelFrom('__HERDR_WORLD_GRAPHICS__', ''), 'medium', 'a page the bridge did not fill');
  assert.equal(levelFrom(undefined, undefined), 'medium');
  assert.equal(levelFrom('ULTRA', ''), 'medium', 'levels are lower case');
  for (const level of LEVELS) assert.equal(levelFrom(level, ''), level);
});

test('every level has a row, and every row the same keys of the same kinds', () => {
  assert.deepEqual(Object.keys(SETTINGS), LEVELS);
  const keys = Object.keys(SETTINGS.ultra).sort();
  for (const level of LEVELS) {
    const row = SETTINGS[level];
    assert.deepEqual(Object.keys(row).sort(), keys, level);
    for (const key of keys) assert.equal(typeof row[key], typeof SETTINGS.ultra[key], `${level}.${key}`);
    assert.ok(Object.isFrozen(row), level);
  }
  assert.ok(Object.isFrozen(SETTINGS));
});

test('ultra is the picture as it was drawn before there were levels', () => {
  assert.deepEqual(SETTINGS.ultra, { antialias: true, pixelRatio: 2, shadows: true, glow: true });
});

test('in Node, with no page, the level is medium', () => {
  assert.equal(LEVEL, 'medium');
  assert.equal(GRAPHICS, SETTINGS.medium);
});
