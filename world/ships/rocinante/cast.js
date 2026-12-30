// The light on a deck modelled in Blender, by what the ship is doing: its fittings go amber as the
// drive spools and red at battle stations, through the burn, and its lamps with them; the lamps
// between are spine.js's, with every other deck's.
import { THREE } from '../../../storyboard/rig.js';
import { LAMPS } from './kit.js';
import { SECONDS as BURN, stage } from './burn.js';

const RED = new THREE.Color('#F0163C');             // battle light as the show has it (frames 29, 30, 32): crimson, the white panels still white in it
const AMBER = new THREE.Color(LAMPS.amber);
const clamp = (v) => Math.min(1, Math.max(0, v));

// The materials of the fittings that turn, those whose names `turns` matches, each with its colour at rest.
export const glowing = (materials, turns) =>
  Object.values(materials).filter(({ name }) => turns.test(name)).map((material) => ({ material, rest: material.color.clone() }));

// What the ship is doing at `t`, for one deck's idle: { phase, now, battle, amber, shudder }, the
// burn counted from when `own` first saw it (own.burnAt), `shudder` how far a couch is turned on
// its mount by it, in radians.
export function castOf(t, own, drive) {
  const phase = drive.phase ?? 'docked';
  if (phase === 'jump' && own.burnAt === null) own.burnAt = t;
  if (phase !== 'jump') own.burnAt = null;
  const p = own.burnAt === null ? 0 : clamp((t - own.burnAt) / BURN);
  const now = phase === 'jump' ? stage(p) : { push: 0, kick: 0, spool: 0 };
  return {
    phase,
    now,
    battle: phase === 'jump' && (p >= 0.08 || (drive.shake ?? 0) > 0.55),
    amber: phase === 'lift' || phase === 'land' ? 0.6 * clamp(drive.flight ?? 0) : 0,
    shudder: (0.012 * now.kick + 0.004 * now.push) * Math.sin(t * 41),
  };
}

// That light on the deck's fittings (own.glows) and its lamps (own.lights), of which `white(i)`
// says the ones that stay white at battle stations. What its surfaces show of the room round them
// (own.model.shining) dies down with the lamps.
export function lit(own, { battle, amber }, white = () => false) {
  for (const { material, rest } of own.model.shining) material.envMapIntensity = rest * (battle ? 0.35 : 1);
  for (const { material, rest } of own.glows) {
    material.color.copy(rest).lerp(AMBER, amber);
    if (battle) material.color.copy(RED).multiplyScalar(Math.max(rest.r, rest.g, rest.b));
  }
  if (battle) {
    own.lights.forEach((light, i) => {
      const { rest, power } = light.userData;
      light.color.copy(white(i) ? rest : RED);
      light.intensity = power * (white(i) ? 0.7 : 0.55);
    });
  }
}
