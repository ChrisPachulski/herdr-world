// Shared checks for a ship's own test file, world/ships/<id>/<id>.test.mjs, so each ship's
// tests live beside it and two ships built at once never edit the same test file.
import { walkStep, standAt } from '../floorplan.js';

// Each join is [name, plan, level, [x, z], [x, z]]: two points on opposite pieces of floor.
// A stride from each to the other, both ways, must land on it without stopping or sliding.
// Returns the joins that failed as [name, x, z] of the missed target; empty when all pass.
export function missedJoins(joins) {
  const missed = [];
  for (const [name, plan, level, a, b] of joins) {
    for (const [[x, z], [tx, tz]] of [[a, b], [b, a]]) {
      const start = standAt(plan, x, z, level);
      const end = standAt(plan, tx, tz, level);
      if (!start || !end) { missed.push([name, tx, tz]); continue; }
      const standing = (px, pz) => standAt(plan, px, pz, start.y);
      const feet = walkStep({ x, y: start.y, z }, tx - x, tz - z, standing, plan);
      if (!feet || Math.hypot(feet.x - tx, feet.y - end.y, feet.z - tz) > 1e-6) missed.push([name, tx, tz]);
    }
  }
  return missed;
}
