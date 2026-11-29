// The jump to hyperspace, as seen through the Razor Crest's canopy: what lies outside the ship from
// the moment it jumps until it drops out at the other end (interior.flight, contract.md, "Flying
// from inside"). It is the jump every Star Wars ship makes (falcon/lightspeed.js, borrowed as it
// is): the stars stretch into lines, the flash, the dark hyperspace streaming with fine violet
// lines, the flash at the drop and the stars standing still again. Over it lies the Crest's own
// character: halfway through, its old hyperdrive (63 % efficient) stutters. Twice, about a tenth
// of a second each, hyperspace dims and ghost stars show through it before the drive catches again.
// Seen from outside, the jump is every ship's too: its nozzles flare and it streaks away (flare).
import { create as lightspeed, stage as jump, shine as light, jumpFlare } from '../falcon/lightspeed.js';
import { JUMP, ENGINE } from './plan.js';

export const SECONDS = JUMP;

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const bump = (a, peak, b, x) => (x < peak ? ease(a, peak, x) : 1 - ease(peak, b, x));

// The stutter: how far the drive falters at p, 0 to 1.
const DIP = 0.1 / SECONDS;
const falter = (p) => Math.max(bump(0.552, 0.552 + DIP / 2, 0.552 + DIP, p), bump(0.584, 0.584 + DIP / 2, 0.584 + DIP, p));

// Where the jump is at p (0 to 1), as every ship's jump is, and how much the drive is faltering.
export function stage(p) {
  return { ...jump(clamp(p)), stall: falter(clamp(p)) };
}

// How the jump lights a room that looks out on it: as every ship's, dimmed while the drive falters.
export function shine(p) {
  const lit = light(p);
  return { amount: lit.amount * (1 - 0.6 * falter(clamp(p))), color: lit.color };
}

// What is seen through the canopy from the jump to the drop.
export const create = () => lightspeed({ falter, seconds: SECONDS });

// The jump seen from outside, built onto the hull: the two nozzles flaring to blue-white rings as
// every Star Wars ship's drives do, the flash over the hull's middle (lightJump lights it).
export function flare(g) {
  const engines = [-1, 1].map((side) => [side * ENGINE.x, ENGINE.y, ENGINE.exit, 1.19]);
  return jumpFlare(g, { engines, centre: [0, ENGINE.y - 1, 0], span: 22 });
}
