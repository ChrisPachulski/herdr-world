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
  assert.deepEqual(SETTINGS.ultra, { antialias: true, pixelRatio: 2, shadows: true, glow: true, mirror: true, transmission: true, views: true, crew: true });
});

test('high is ultra without the mirror, and each level below draws no more than the one above', () => {
  assert.deepEqual(SETTINGS.high, { ...SETTINGS.ultra, mirror: false, pixelRatio: 1.5 });
  for (let i = 1; i < LEVELS.length; i++) {
    const [below, above] = [SETTINGS[LEVELS[i - 1]], SETTINGS[LEVELS[i]]];
    for (const key of Object.keys(above)) {
      if (typeof above[key] === 'boolean') assert.ok(!below[key] || above[key], `${LEVELS[i - 1]}.${key} is on where ${LEVELS[i]}.${key} is off`);
      else assert.ok(below[key] <= above[key], `${LEVELS[i - 1]}.${key}`);
    }
  }
  assert.equal(SETTINGS.low.pixelRatio, 1, 'low draws at the screen\'s own pixels at least');
  assert.ok(LEVELS.every((level) => typeof SETTINGS[level].mirror === 'boolean'));
});

test('in Node, with no page, the level is medium', () => {
  assert.equal(LEVEL, 'medium');
  assert.equal(GRAPHICS, SETTINGS.medium);
});
