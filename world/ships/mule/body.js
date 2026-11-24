// The Mule's hull, put together from the files that build it: hull.js (the cab, neck, spine,
// engines, lights, markings), cargo.js (the pods and what carries them, the legs, the ground kit)
// and stair.js (the crew stair, its shaft and the hatch). mule.js builds it on the berth and
// flight.js builds it again in the burn. Each file returns the parts it moves, by name; they are
// handed on together, with `state`, which flight.js keeps for what it last lit.
import { hullMats } from './kit.js';
import * as hull from './hull.js';
import * as cargo from './cargo.js';
import * as stair from './stair.js';

export function build(g, m) {
  const hm = hullMats(m);
  return {
    ...hull.build(g, hm),
    ...cargo.build(g, hm),
    ...stair.hull(g, hm),
    state: { lifts: -1, mains: -1, centre: -1, beacon: -1, sag: -1, hoist: -1 },
  };
}
