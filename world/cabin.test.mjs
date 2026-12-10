// Checks on where a quick visit or a move to an area puts the owner (cabin.js): an area whose
// spawn carries a pitch lands looking up by that much, one without lands level, and the owner
// is free to look elsewhere after, the gaze not pulled back.
//
//   node --test world/cabin.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { boardShip } from './cabinkit.mjs';

const { AREAS } = await import('./ships/tardis/plan.js');
const pitched = AREAS.find((area) => area.spawn.pitch !== undefined);
const level = AREAS.find((area) => area.spawn.pitch === undefined);

test('the TARDIS has an area whose spawn looks up and one whose spawn is level', () => {
  assert.ok(pitched, 'no area with a pitch');
  assert.ok(pitched.spawn.pitch > 0, `${pitched.id}'s pitch looks down`);
  assert.ok(level, 'no area without a pitch');
});

test('a quick visit to an area lands looking up by its spawn\'s pitch, or level without one', () => {
  for (const [area, want] of [[pitched, pitched.spawn.pitch], [level, 0]]) {
    const kit = boardShip('tardis', { area: area.id });
    kit.run(0.2);
    const feet = kit.cabin.drive.feet;
    assert.ok(Math.abs(feet.pitch - want) < 1e-9, `${area.id} landed at pitch ${feet.pitch}, not ${want}`);
    assert.ok(Math.abs(feet.yaw - area.spawn.facing) < 1e-9, `${area.id} landed facing ${feet.yaw}`);
    kit.cabin.stow();
  }
});

// Just after boarding the reveal eases the gaze up and back toward level over its first seconds,
// as it always has; a spawn with no pitch is left to it, so it ends within a hair of level.
test('going to an area aboard looks up by its spawn\'s pitch, even just after boarding, or level without one', () => {
  for (const [area, want, near] of [[pitched, pitched.spawn.pitch, 1e-9], [level, 0, 0.02]]) {
    const kit = boardShip('tardis', { area: null });
    assert.ok(kit.cabin.goTo(area.id), `no area ${area.id}`);
    kit.run(3);                                     // past the boarding's reveal
    const feet = kit.cabin.drive.feet;
    assert.ok(Math.abs(feet.pitch - want) < near, `${area.id} stood at pitch ${feet.pitch}, not ${want}`);
    kit.cabin.stow();
  }
});

test('after landing looking up the owner can look anywhere, and the gaze stays where they put it', () => {
  const kit = boardShip('tardis', { area: pitched.id });
  kit.run(0.2);
  const feet = kit.cabin.drive.feet;
  for (const pitch of [-0.4, 0, 0.6]) {
    feet.pitch = pitch;
    kit.run(1);
    assert.ok(Math.abs(feet.pitch - pitch) < 1e-9, `the gaze moved from ${pitch} to ${feet.pitch}`);
  }
  kit.cabin.stow();
});
