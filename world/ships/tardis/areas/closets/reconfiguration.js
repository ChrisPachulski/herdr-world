// The architectural reconfiguration room, behind its sonic door (kit.js has the room's coordinates).
import { std, lighting, shell } from './kit.js';

export function build(ctx) {
  const light = lighting(ctx, { lamps: [{ at: [0, ctx.tall - 0.4, -ctx.deep / 2], color: '#FFD8A0', power: 1.6, reach: 3 }] });
  const wall = light(std('#4A5A60', { rough: 0.7, flat: false }));
  shell(ctx, { floor: light(std('#6A5038', { rough: 0.35, flat: false })), ceiling: light(std('#C8BCA8', { rough: 0.8, flat: false })), sides: wall });
  return {};
}
