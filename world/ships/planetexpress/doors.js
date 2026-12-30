// The doors between the ship's rooms. Each slides open as the owner comes up to it facing it, or
// stands in it while it is open, and shuts behind them; it does not shut on one of the crew in it either; its block in the plan (DOOR_BLOCKS) stops the
// feet until its leaves are clear, and tells the plan's doorway whether anything shows through it.
import { DOOR_BLOCKS } from './plan.js';

const OPEN = 0.45;                                  // seconds from shut to open
const NEAR = 2.4;                                   // metres from its middle at which walking up to it opens it
const smooth = (p) => p * p * (3 - 2 * p);

// A door: `leaves` [{ node, run: [x, z] }], each a part and how far it moves from shut to open, in its
// own parent's metres.
export function door(id, leaves) {
  const block = DOOR_BLOCKS[id];
  return { id, block, at: [block.at[0], 0, block.at[1]], leaves: leaves.map(({ node, run }) => ({ node, run, rest: [node.position.x, node.position.z] })), ajar: 0 };
}

// Put its leaves where `ajar` (0 shut to 1 open) has them.
export function set(own, ajar) {
  own.ajar = ajar;
  const k = smooth(ajar);
  for (const { node, run, rest } of own.leaves) {
    node.position.x = rest[0] + run[0] * k;
    node.position.z = rest[1] + run[1] * k;
  }
  own.block.ajar = ajar;
  own.block.low = ajar > 0.8 ? Infinity : -Infinity;
}

// Whether the feet are in the door's own opening.
function inIt({ block }, feet) {
  const [dx, dz] = [feet.x - block.at[0], feet.z - block.at[1]];
  const [c, s] = [Math.cos(block.turn ?? 0), Math.sin(block.turn ?? 0)];
  return Math.abs(dx * c - dz * s) <= block.half[0] + 0.2 && Math.abs(dx * s + dz * c) <= block.half[1] + 0.2;
}

// A frame of the doors that open by themselves.
export function slide(doors, feet, dt) {
  for (const own of doors) {
    let want = 0;
    if (feet && Math.abs(feet.y) < 1.4) {
      const [dx, dz] = [own.at[0] - feet.x, own.at[2] - feet.z];
      const far = Math.hypot(dx, dz);
      const toward = far > 0.01 ? (-Math.sin(feet.yaw) * dx - Math.cos(feet.yaw) * dz) / far : 1;
      want = (own.ajar > 0 && inIt(own, feet)) || (far < NEAR && toward > 0.3) ? 1 : 0;
    }
    if (own.block.held) want = 1;                   // one of the crew is in it (world/people/aboard.js)
    set(own, Math.max(0, Math.min(1, own.ajar + Math.sign(want - own.ajar) * (dt / OPEN))));
  }
}
