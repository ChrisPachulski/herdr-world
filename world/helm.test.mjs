// Checks on N aboard (voyage.js, cabin.js): N or H takes the owner straight to the helm of any
// ship, and Shift N or a key held with Cmd, Ctrl or Alt never does; and in every ship the place
// they are put is the helm's seat on a floor of its plan (the TARDIS: by its console), so the
// dip to it always lands.
//
//   node --test world/helm.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

import { helmKey, workAt } from './cabin.js';
import { SHIPS } from './ships/index.js';
import { placeAt } from './floorplan.js';

const key = (code, held = {}) => ({ code, shiftKey: false, metaKey: false, ctrlKey: false, altKey: false, ...held });

test('N and H go to the helm', () => {
  assert.equal(helmKey(key('KeyN')), true);
  assert.equal(helmKey(key('KeyH')), true);
  assert.equal(helmKey(key('KeyH', { shiftKey: true })), true);
});

test('Shift N (a new space), a key held with Cmd, Ctrl or Alt, and any other key do not', () => {
  assert.equal(helmKey(key('KeyN', { shiftKey: true })), false);
  for (const held of ['metaKey', 'ctrlKey', 'altKey']) {
    assert.equal(helmKey(key('KeyN', { [held]: true })), false, held);
    assert.equal(helmKey(key('KeyH', { [held]: true })), false, held);
  }
  for (const code of ['KeyB', 'KeyF', 'KeyT', 'Tab', 'Escape', 'Digit1']) assert.equal(helmKey(key(code)), false, code);
});

const roomed = SHIPS.filter((spec) => ['walk', 'beam'].includes(spec.interior?.entry));

test('every ship in the stable is boarded into a room N can go round', () => {
  assert.equal(roomed.length, SHIPS.length);
});

for (const spec of roomed) {
  test(`N aboard ${spec.id} puts the owner ${spec.id === 'tardis' ? 'by the console' : 'in the helm seat'}, from a floor of its plan`, () => {
    const { plan } = spec.interior;
    const { seat, at, facing } = workAt(spec.interior);
    assert.ok(Number.isFinite(facing), 'no way to face');
    assert.ok(placeAt(plan, at[0], at[2], at[1], true), `no floor at ${at}`);
    if (spec.id === 'tardis') {
      assert.equal(seat, null);
      assert.equal(plan.areas[0].id, 'console');
    } else {
      assert.ok(seat?.helm, 'no helm seat');
      assert.ok(seat.eye && seat.look, 'the seat has no eye or look');
    }
  });
}
