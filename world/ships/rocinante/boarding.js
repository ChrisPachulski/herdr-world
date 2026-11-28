// The outboard approach meets the level airlock truss at the turning landing.
import { basic, box, std } from '../../../storyboard/rig.js';
import { strut } from '../../../storyboard/shipkit.js';
import { ground } from '../stock.js';

export function dock(parent, gantry, sill, approachY, socket) {
  const berth = ground(parent);
  const steel = std('#49565F', { rough: 0.64, metal: 0.42 });
  const deck = std('#333B43', { rough: 0.74, metal: 0.38 });
  const rail = std('#813A43', { rough: 0.7, metal: 0.26 });
  const lamp = basic('#D8F1FF', { fog: false });
  const { x: [x0, x1], foot, head, platform } = gantry;
  const middle = (x0 + x1) / 2;
  const y = platform.y;
  const tilt = Math.atan2(y, foot - head);
  const length = Math.hypot(y, foot - head);
  const ramp = box(berth, x1 - x0 - 0.045, 0.08, length, deck, middle,
    y / 2 - 0.04 * Math.cos(tilt), (foot + head) / 2 - 0.04 * Math.sin(tilt), false);
  ramp.geometry.rotateX(tilt);
  const vertices = ramp.geometry.attributes.position;
  for (let i = 0; i < vertices.count; i += 1) vertices.setY(i, Math.max(-ramp.position.y, vertices.getY(i)));
  ramp.geometry.computeVertexNormals();

  for (let panel = 1; panel < 10; panel += 1) {
    const z = foot - (foot - head) * panel / 10;
    box(berth, x1 - x0 - 0.12, 0.009, 0.035, steel, middle, approachY(z) + 0.004, z, false).rotation.x = tilt;
  }
  for (const x of [x0, x1]) {
    strut(berth, [x, 0.06, foot - 0.68], [x, y - 0.14, head], 0.12, steel);
    strut(berth, [x, 0.95, foot + 0.19], [x, y + 0.95, head], 0.045, rail);
    for (let k = 0; k <= 4; k += 1) {
      const z = foot + 0.19 - k * (foot + 0.19 - head) / 4;
      box(berth, 0.045, 0.96, 0.045, deck, x, approachY(z) + 0.48, z, false);
    }
  }

  const tube = box(berth, sill[0] - x0, 0.10, 1.52, deck, (sill[0] + x0) / 2, y - 0.05, 0, false);
  tube.name = 'roci-boarding-tube';
  box(berth, x1 - x0, 0.10, head - 0.74, deck, middle, y - 0.05, (head + 0.74) / 2, false);
  for (const [x, z] of [[x0 + 0.14, -0.66], [x0 + 0.14, head - 0.08], [sill[0] - 0.18, -0.66], [sill[0] - 0.18, 0.66]]) {
    box(berth, 0.13, y - 0.09, 0.13, steel, x, (y - 0.09) / 2, z, false);
  }
  const section = [[0, -0.79], [0.52, -1.03], [1.58, -1.03], [2.16, -0.67], [2.16, 0.67], [1.58, 1.03], [0.52, 1.03], [0, 0.79]];
  const ribXs = [x0 + 0.04, x1 + 0.14, x1 + 1.06, x1 + 1.98, x1 + 2.9, sill[0] - 0.12];
  for (const x of ribXs) {
    for (let i = 0; i < section.length - 1; i += 1) {
      if (x < x1 && i >= 4) continue;  // The approach meets the open side of the first rib.
      const [[a, z0], [b, z1]] = section.slice(i, i + 2);
      strut(berth, [x, y + a, z0], [x, y + b, z1], 0.075, steel);
    }
    for (const z of [-0.55, 0.55]) box(berth, 0.047, 0.009, 0.10, lamp, x, y + 0.005, z, false);
  }
  const last = ribXs.at(-1);
  for (const side of [-1, 1]) {
    const start = side < 0 ? ribXs[0] : ribXs[1];
    const z = side * 1.03;
    strut(berth, [start, y + 0.91, z], [last, y + 0.91, z], 0.05, rail);
    strut(berth, [start, y + 0.5, z], [last, y + 0.5, z], 0.038, steel);
    for (let i = side < 0 ? 0 : 1; i < ribXs.length - 1; i += 1) {
      strut(berth, [ribXs[i], y + 0.53, z], [ribXs[i + 1], y + 1.57, z], 0.035, steel);
    }
  }
  for (const z of [-0.64, 0.64]) {
    strut(berth, [ribXs[0], y + 2.16, z], [last, y + 2.16, z], 0.05, steel);
  }

  // Berth umbilicals run underneath the deck line to the ship's service socket.
  for (const z of [socket - 0.1, socket + 0.1]) {
    strut(berth, [x0 + 0.32, y - 0.2, -0.60], [sill[0] - 0.2, y - 0.16, z], 0.05, deck);
    strut(berth, [sill[0] - 0.2, y - 0.16, z], [sill[0] - 0.12, 3.7, z], 0.05, deck);
  }
}
