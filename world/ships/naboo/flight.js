// How the Naboo royal starship flies: it lifts out of the hangar on its two sublight engines, the
// gear folding as it goes, and jumps to hyperspace, seen through the cockpit's windscreen
// (interior.flight, contract.md, "Flying from inside").
//
// The jump. It is The Phantom Menace's, this ship's own film, and every Star Wars ship with a
// hyperdrive makes it: one hyperspace for the whole universe, kept in falcon/lightspeed.js, read
// and never edited. This file hands it on, hands the rooms the light the jump throws on them
// (shine), and builds and lights the jump seen from outside on the two drives (flare, exteriorBurn):
// the blue rings of frames 14 and 15 flaring, and the white flash as the ship streaks away.
//
// The engines. Their stern glows are at rest on the berth, a pale pink-white, dimmer with the ramp
// down, and rise to full as the ship flies (thrust). As it lifts off and as it sets down, the
// repulsors throw a violet wash on the deck under the belly and the pods (wash); the hull draws it
// (hull.js, burn, its third argument).
import { create as lightspeed, shine, stage, SECONDS, jumpFlare, lightJump } from '../falcon/lightspeed.js';
import { burn, restBurn } from './hull.js';

export { shine, stage, SECONDS };

// What is seen through the windscreen from the jump to the drop: every Star Wars ship's jump, as it is.
export const create = (options) => lightspeed(options);

// The jump's flare on the two drives, at the stern of each pod where its igniter ring is, the flash
// between them over the middle of the hull. `parts` is what the hull's build returned.
export function flare(g, parts) {
  const engines = parts.burns.map(({ tip }) => [tip.position.x, tip.position.y, tip.position.z, 0.42]);
  return jumpFlare(g, { engines, centre: [0, engines[0][1] + 0.4, -3.5], span: 24 });
}

const clamp = (v) => Math.min(1, Math.max(0, v));

// How hard the engines burn: at rest on the berth, idling lower while the ramp is down, full in
// flight, rising through the lift and falling through the landing.
export function thrust(drive = {}) {
  const rest = restBurn * (1 - 0.5 * clamp(drive.ajar ?? 0));
  const phase = drive.phase ?? 'docked';
  const flying = phase === 'docked' ? 0 : phase === 'lift' || phase === 'land' ? clamp(drive.flight ?? 0) : 1;
  return rest + (1 - rest) * flying;
}

// How strong the repulsors' wash is: nothing on the berth or in flight; through the lift and the
// landing, strongest near the deck and fading as the ship climbs away from it (drive.flight runs
// from 0 on the deck to 1 clear of the hangar, voyage.js).
export function wash(drive = {}) {
  const phase = drive.phase ?? 'docked';
  if (phase !== 'lift' && phase !== 'land') return 0;
  const height = clamp(drive.flight ?? 0);
  return Math.min(1, height / 0.14) * (1 - height);
}

// Every frame aboard: set the hull's engines to the burn, and its repulsors to the wash.
export function engines(parts, drive = {}) {
  burn(parts, thrust(drive), wash(drive));
}

// The exterior spectator sees the same two drives when the hangar runs the actual sortie.
export function exteriorBurn(parts, strength, state = 'docked', progress = 0, seconds = 0) {
  const hull = parts?.ramp?.parent;
  if (hull) hull.rotation.z = state === 'outbound' || state === 'inbound' ? 0.10 * Math.sin(seconds * 1.1) : 0;
  if (state === 'docked') {
    const ajar = parts?.ramp?.rotation.x > 0.02 ? 1 : 0;
    engines(parts, { ajar });
    return;
  }
  const phase = { lifting: 'lift', landing: 'land' }[state];
  const flight = state === 'landing' ? 1 - progress : progress;
  const away = state === 'jumping' || state === 'charging' || state === 'outbound' || state === 'arriving';
  const level = away ? 1 : phase ? thrust({ phase, flight }) : restBurn + (1 - restBurn) * clamp(strength);
  burn(parts, level, wash({ phase, flight }));
  lightJump(parts.jump, state, progress);
}
