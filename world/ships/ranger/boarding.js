// The Ranger's dry-berth stern entrance. The film's door opens outward between the engine bays.
import { THREE, box, cyl, sign } from '../../../storyboard/rig.js';
import { between, hinge } from '../stock.js';
import { LAYOUT } from './plan.js';
import { roundedJamb, wedgeMaterials } from './kit.js';

export const STERN_ENTRY = { threshold: LAYOUT.threshold, porch: LAYOUT.porch, budget: LAYOUT.budget };
const { threshold, steps } = LAYOUT;

export function buildSternHatch(g, m = wedgeMaterials()) {
  const [x, y, z] = threshold.ship;
  const { half, high, hollow } = threshold;
  const jamb = roundedJamb(g, 2 * half, high, 0.09, hollow.deep, m.trim);
  jamb.position.set(x, y, z - 0.054);
  box(g, 2 * half, 0.11, 0.32, m.rubber, x, y - 0.055, z + 0.10, false);

  const door = hinge(g, x + half, y, z - 0.065);
  box(door, 2 * half - 0.028, high - 0.036, 0.15, m.rubber, -half, high / 2, 0.082, false);
  box(door, 2 * half - 0.065, high - 0.075, 0.12, m.ceramic, -half, high / 2, 0.047, false);
  for (const height of [0.55, 1.45]) {
    box(door, 2 * half - 0.09, 0.15, 0.008, m.rubber, -half, height, -0.015, false);
  }
  for (const height of [0.24, 1.74]) {
    cyl(g, 0.042, 0.042, 0.23, m.steel, x + half + 0.02, y + height, z - 0.058, 10, false);
  }
  box(door, 0.044, 0.24, 0.086, m.handle, -2 * half + 0.14, 1.02, -0.033, false);

  // The pressure cover seats against the door for flight and retracts to the dry sill before boarding.
  const panel = hinge(g, x, 1.32, z - 0.111);
  panel.name = 'ranger-stern-pressure-face';
  const disc = cyl(panel, 0.54, 0.54, 0.036, m.rubber, 0, 0, 0, 32, false);
  disc.rotation.x = Math.PI / 2;
  const plate = cyl(panel, 0.477, 0.495, 0.022, m.steel, 0, 0, -0.023, 32, false);
  plate.rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i += 1) {
    const spoke = hinge(panel, 0, 0, -0.044);
    spoke.rotation.z = i * Math.PI / 6;
    box(spoke, 0.022, 0.35, 0.013, m.trim, 0, 0.265, 0, false);
    box(spoke, 0.028, 0.024, 0.008, m.steel, 0, 0.510, 0.018, false);
  }
  const hub = cyl(panel, 0.118, 0.126, 0.021, m.trim, 0, 0, -0.061, 12, false);
  hub.rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) {
    box(panel, 0.032, 0.18, 0.049, m.handle, side * 0.42, -0.04, -0.067, false);
  }
  const socket = cyl(panel, 0.093, 0.102, 0.033, m.rubber, 0.69, 0.045, -0.027, 10, false);
  socket.rotation.x = Math.PI / 2;
  socket.scale.x = 1.36;
  const cap = cyl(panel, 0.058, 0.073, 0.022, m.steel, 0.69, 0.045, -0.044, 10, false);
  cap.rotation.x = Math.PI / 2;
  cap.scale.x = 1.36;
  sign(panel, 0.133, 0.074, (pen, w, h) => {
    pen.fillStyle = '#EEE9E0';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#A8423D';
    for (let i = 0; i < 7; i += 1) pen.fillRect(0, 2 * i * h / 13, w, h / 13);
    pen.fillStyle = '#344968';
    pen.fillRect(0, 0, w * 0.42, h * 7 / 13);
  }, { z: -0.073, ry: Math.PI, ppm: 600 });

  const stair = hinge(g, x, y, z);
  const tread = steps.run / 2;
  box(stair, steps.half * 2, 0.05, tread, m.rubber, 0, -0.025, -tread / 2, false);
  box(stair, steps.half * 2, 0.05, tread, m.rubber, 0, -steps.rise - 0.025, -1.5 * tread, false);
  for (const side of [-1, 1]) {
    box(stair, 0.065, steps.rise, tread, m.steel, side * (steps.half - 0.033), -steps.rise / 2, -tread / 2, false);
  }
  const parts = { door, steps: stair, pressure: panel };
  poseSternHatch(0, parts);
  return parts;
}

export function poseSternHatch(ajar, hatch) {
  if (!hatch) return;
  const open = between(ajar, 0.10, 0.70);
  const down = between(ajar, 0.57, LAYOUT.steps.ready);
  const tuck = between(ajar, 0.0, 0.38);
  hatch.pressure.position.y = 1.32 - 0.96 * tuck;
  hatch.pressure.position.z = threshold.ship[2] - 0.111 + 0.091 * tuck;
  hatch.pressure.rotation.x = 1.32 * tuck;
  hatch.door.rotation.y = -1.96 * open;
  hatch.steps.rotation.x = 1.45 * (1 - down);
  hatch.steps.visible = down > 0;
}
