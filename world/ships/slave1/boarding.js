// The way aboard Slave I (frames 04-07): the long ramp always rests on the deck while the ship is
// on its berth, so the doors are the door in the lit doorway at its head, which slides up into the
// fuselage over it. F, a click on the ramp control or walking up the ramp opens it (contract.md,
// "Walking in"); the room is seen through the doorway from then on.
import { DOOR } from './plan.js';
import { settle } from './flight.js';

// The door `ajar` of the way open, 0 shut to 1 open. `parts.door` is a group whose origin is the
// hull's, holding the door leaf built shut in the doorway; it slides up DOOR.lift. Opening it
// lays the hull flat, since a hull is never left standing on its berth.
export function doors(ajar, parts = {}, room = null) {
  if (parts.door) parts.door.position.y = DOOR.lift * ajar;
  if (ajar > 0 && (!parts.hangarPhase || parts.hangarPhase === 'docked')) settle(parts, room);
}
