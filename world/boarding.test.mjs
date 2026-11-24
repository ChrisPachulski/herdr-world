import assert from 'node:assert/strict';
import test from 'node:test';
import { SHIPS } from './ships/index.js';
import { boardingSpot, doorwayOf, hullMap, placeAt } from './floorplan.js';

const planned = SHIPS.filter((spec) => ['walk', 'beam'].includes(spec.interior?.entry));

for (const { id, interior: { plan } } of planned) {
  test(`boarding ${id} sets the owner down inside, on a floor that is there with the doors shut`, () => {
    const map = plan.threshold || plan.hull ? hullMap(plan) : null;
    const { at: [x, y, z] } = boardingSpot(plan, map);
    const floor = placeAt(plan, x, z, y, false);
    assert.ok(floor, `no floor at ${[x, y, z]}`);
    if (plan.threshold) {
      const out = (plan.threshold.out ?? 0) + map.turn;
      assert.ok(doorwayOf(plan.threshold.room, out, x, z).out <= 0.01, 'outside the doorway');
    }
  });
}
