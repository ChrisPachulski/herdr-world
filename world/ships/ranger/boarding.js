// The Ranger's dry-berth stern entrance. The film's door opens outward between the engine bays.
// The door, the pressure face and the steps are hull.glb's own nodes (hull.js); this moves them.
import { between } from '../stock.js';
import { LAYOUT } from './plan.js';

export const STERN_ENTRY = { threshold: LAYOUT.threshold, porch: LAYOUT.porch, budget: LAYOUT.budget };
const { threshold } = LAYOUT;

export function poseSternHatch(ajar, hatch) {
  if (!hatch) return;
  const open = between(ajar, 0.10, 0.70);
  const down = between(ajar, 0.57, LAYOUT.steps.ready);
  const tuck = between(ajar, 0.0, 0.38);
  hatch.pressure.position.y = 1.32 - 1.03 * tuck;                // the modelled face stands 8 cm proud: tucked 7 cm lower than the old disc, it lies on the lower step
  hatch.pressure.position.z = threshold.ship[2] - 0.111 + 0.091 * tuck;
  hatch.pressure.rotation.x = 1.32 * tuck;
  hatch.door.rotation.y = -1.96 * open;
  hatch.steps.rotation.x = 1.45 * (1 - down);
  hatch.steps.visible = down > 0;
}
