// Checks on walking a floor plan, and on the TARDIS's own plan.
//
//   node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { standAt, placeAt, seenFrom, zonesAt, reachable, hullMap, doorwayOf } from './floorplan.js';
import { PLAN } from './ships/tardis/plan.js';

const plan = {
  climb: 0.45,
  eye: 1.7,
  areas: [
    { id: 'low', shapes: [{ kind: 'rect', at: [0, 0], half: [2, 2], y: 0 }] },
    { id: 'step', shapes: [{ kind: 'rect', at: [3, 0], half: [1, 2], y: 0.3 }] },
    { id: 'high', shapes: [{ kind: 'rect', at: [5, 0], half: [1, 2], y: 1.5 }], blocks: [{ r: 0.4, at: [5, 1] }] },
    { id: 'door', shapes: [{ kind: 'rect', at: [0, 2.5], half: [0.5, 0.5], y: 0, door: true }] },
  ],
  doorways: [
    { id: 'a', between: ['low', 'step'], at: [2, 0, 0], span: [2, 2] },
    { id: 'b', between: ['step', 'high'], at: [4, 0, 0], span: [2, 2] },
  ],
};

test('a floor one step up can be walked onto and one too high cannot', () => {
  assert.equal(standAt(plan, 3, 0, 0)?.area, 'step');
  assert.equal(standAt(plan, 5, 0, 0.3), null);
});

test('the feet cannot stand inside a block', () => {
  assert.equal(standAt(plan, 5, 1, 1.5), null);
  assert.equal(standAt(plan, 5, -1, 1.5)?.area, 'high');
});

test('a doorway floor is walkable only while its doors are open', () => {
  assert.equal(standAt(plan, 0, 2.6, 0, false), null);
  assert.equal(standAt(plan, 0, 2.6, 0, true)?.area, 'door');
});

test('putting the owner down finds the floor nearest the height asked for, however far', () => {
  assert.equal(placeAt(plan, 5, -1, 0)?.y, 1.5);
});

test('the zones drawn reach through doorways no deeper than asked', () => {
  assert.deepEqual([...seenFrom(plan, 'low', () => true, 1)].sort(), ['low', 'step']);
  assert.deepEqual([...seenFrom(plan, 'low', () => true, 2)].sort(), ['high', 'low', 'step']);
  assert.deepEqual([...seenFrom(plan, 'low', () => false, 2)], ['low']);
});

test('a doorway that says nothing shows through it one way is not drawn through that way', () => {
  let open = false;
  const hidden = { ...plan, doorways: [{ ...plan.doorways[0], seen: (from) => from !== 'low' || open }, plan.doorways[1]] };
  assert.deepEqual([...seenFrom(hidden, 'low', () => true, 2)], ['low'], 'nothing past the shut way');
  assert.deepEqual([...seenFrom(hidden, 'step', () => true, 2)].sort(), ['high', 'low', 'step'], 'and everything from behind it');
  open = true;
  assert.deepEqual([...seenFrom(hidden, 'low', () => true, 2)].sort(), ['high', 'low', 'step'], 'and through it once it is open');
});

test('where two areas overlap past a doorway the feet are in both zones, and both are drawn with the doorway out of view', () => {
  const seam = {
    climb: 0.45,
    areas: [
      { id: 'tube', shapes: [{ kind: 'rect', at: [0, 0], half: [0.5, 2], y: 0 }] },
      { id: 'room', shapes: [{ kind: 'rect', at: [0, 3], half: [2, 1.5], y: 0 }] },
      { id: 'loft', shapes: [{ kind: 'rect', at: [0, 3], half: [2, 1.5], y: 2.5 }] },
    ],
    doorways: [{ id: 'd', between: ['tube', 'room'], at: [0, 0, 1.5], span: [1, 2] }],
  };
  assert.equal(standAt(seam, 0, 1.8, 0)?.zone, 'tube');
  assert.deepEqual(zonesAt(seam, 0, 1.8, 0).sort(), ['room', 'tube']);
  assert.deepEqual([...seenFrom(seam, zonesAt(seam, 0, 1.8, 0), () => false)].sort(), ['room', 'tube']);
  assert.deepEqual(zonesAt(seam, 0, 1.0, 0), ['tube']);
});

test('every area of the TARDIS can be walked to from just inside its doors', () => {
  const [x, y, z] = PLAN.threshold.room;
  // The way into its corridors is hidden behind a leaf that gives to pressed feet: the plan's link.
  const walked = reachable(PLAN, [x, y, z - 0.6], 0.3, PLAN.links);
  const missed = PLAN.areas.filter((area) => !walked.reached(...area.spawn.at)).map((area) => area.id);
  assert.deepEqual(missed, []);
});

test('from every area of the TARDIS the doors can be walked back to', () => {
  const [x, y, z] = PLAN.threshold.room;
  const trapped = PLAN.areas.filter((area) => !reachable(PLAN, area.spawn.at, 0.3, PLAN.links).reached(x, y, z - 0.6)).map((area) => area.id);
  assert.deepEqual(trapped, []);
});

test('the TARDIS corridors join up in a loop, so there are two ways to the zero room', () => {
  const ways = PLAN.doorways.filter((doorway) => doorway.between.includes('south'));
  assert.ok(ways.some((doorway) => doorway.between.includes('loopWest')) && ways.some((doorway) => doorway.between.includes('loopEast')));
});

const close = (a, b) => a.every((value, i) => Math.abs(value - b[i]) < 1e-9);

test('a hull map grown and turned carries a point into the room and back unchanged', () => {
  const map = hullMap({ hull: { ship: [1, 2, 3], room: [10, 0, -5], turn: 0.7, scale: 4 / 3 } });
  const there = map.toRoom([2.5, 2.4, 1.1]);
  assert.ok(close(map.toShip(there), [2.5, 2.4, 1.1]));
  assert.ok(close(map.toRoom([1, 2, 3]), [10, 0, -5]));
  assert.ok(Math.abs(Math.hypot(there[0] - 10, there[2] + 5) - (4 / 3) * Math.hypot(1.5, -1.9)) < 1e-9);
});

test('a hull map with no turn or growth only moves a point', () => {
  const map = hullMap({ threshold: { ship: [0, 0.24, 1.2], room: [0, 0.8, 9.7] } });
  assert.ok(close(map.toRoom([1, 1, 1]), [1, 1.56, 9.5]));
});

test('a doorway facing any way says how far out and how far across a point lies', () => {
  const east = doorwayOf([2, 0, 0], Math.PI / 2, 3, 0.5);
  assert.ok(Math.abs(east.out - 1) < 1e-9 && Math.abs(east.across + 0.5) < 1e-9);
  const ahead = doorwayOf([0, 0, 0], 0, 0.2, 1.5);
  assert.ok(Math.abs(ahead.out - 1.5) < 1e-9 && Math.abs(ahead.across - 0.2) < 1e-9);
});

test('a lift carries the walk on to a floor that cannot be walked to', () => {
  const decks = {
    climb: 0.45,
    areas: [
      { id: 'lower', shapes: [{ kind: 'rect', at: [0, 0], half: [2, 2], y: 0 }] },
      { id: 'upper', shapes: [{ kind: 'rect', at: [0, 0], half: [2, 2], y: 3.6 }] },
    ],
    doorways: [],
  };
  assert.equal(reachable(decks, [0, 0, 0]).reached(0, 3.6, 0), false);
  const lift = [{ at: [1, 0, 1], reach: 1, to: [1, 3.6, 1] }];
  assert.equal(reachable(decks, [0, 0, 0], 0.3, lift).reached(0, 3.6, 0), true);
});
