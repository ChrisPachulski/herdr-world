// How the Naboo royal starship flies: it lifts out of the hangar on its two sublight engines, the
// gear folding as it goes, and jumps to hyperspace, seen through the cockpit's windscreen
// (interior.flight, contract.md, "Flying from inside").
//
// The jump. It jumps as the Falcon does, through the same stretch of stars into the same
// blue-white tunnel, so two ships in one universe make one hyperspace. The effect is the Falcon's
// own (falcon/lightspeed.js), read and never edited; this file only hands it on, and hands the
// rooms the light the jump throws on them (shine).
//
// The engines. Their stern glows are at rest on the berth, a pale pink-white, dimmer with the ramp
// down, and rise to full as the ship flies (thrust). As it lifts off and as it sets down, the
// repulsors throw a violet wash on the deck under the belly and the pods (wash); the hull draws it
// (hull.js, burn, its third argument).
import { create as lightspeed, shine, stage, SECONDS } from '../falcon/lightspeed.js';
import { burn, restBurn } from './hull.js';

export { shine, stage, SECONDS };

// What is seen through the windscreen from the jump to the drop: the Falcon's lightspeed, as it is.
export const create = (options) => lightspeed(options);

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
}
