// The Millennium Falcon's sublight drive lit, and the steam it vents as it lifts and sets down.
// Landed, the drive is a dark grille along the stern edge (hull.js builds it). As the gear starts
// to fold the ramp swings shut; once the gear is nearly away the drive lights through the grille,
// a continuous pale blue band across the whole stern with a soft cyan halo (frames 43, 44).
// While the gear is half folded steam bursts out under the
// belly round the legs (13, 14). Both follow the gear, which the hangar's flight folds and unfolds as the
// ship lifts and lands (world/sorties.js), so they show to anyone watching the ship fly, owner
// aboard or not; aboard, idle below also brings the drive up with the flight's own measure.
//
// In the hull's coordinates (plan.js).
import { THREE, basic, glow } from '../../../storyboard/rig.js';
import { MID, ZC, RIM, DRIVE, LEGS, bellyAt } from './plan.js';

const LIT = '#C5F2FF';
const HALO = '#63DFF0';
const STEAM = '#DADDE0';
const ease = (p) => p * p * (3 - 2 * p);
const between = (x, a, b) => ease(Math.min(1, Math.max(0, (x - a) / (b - a))));

// Fade the bloom across its height and around the two ends of the stern arc.
function feather(softness = 1) {
  const size = 32;
  const mask = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const across = 1 - Math.abs(2 * y / (size - 1) - 1);
    for (let x = 0; x < size; x += 1) {
      const end = Math.min(x, size - 1 - x);
      const alpha = Math.round(255 * between(across, 0, softness) * between(end, 0, 7));
      mask.set([255, 255, 255, alpha], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(mask, size, size);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// How far the gear is folded, from the first landing leg's group: 0 down, 1 put away.
function folded(gear) {
  if (!gear) return 0;
  const left = gear.group.scale.x / gear.scale;
  return gear.group.visible ? Math.min(1, Math.max(0, 1 - left)) : 1;
}

// The band, its halo and the steam, all off; `parts` are the hull's, whose ramp is shut before the
// burn. Returns the parts that idle uses.
export function build(g, parts, doors) {
  let gear = null;
  g.traverse((child) => {
    if (!gear && child.userData.gear) gear = { group: child, scale: child.scale.x || 1 };
  });
  const arc = (r, high, opacity) => {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, high, 30, 1, true, Math.PI - DRIVE.half, 2 * DRIVE.half),
      basic(LIT, { additive: true, opacity, fog: false, side: THREE.DoubleSide }),
    );
    mesh.position.set(0, MID, ZC);
    mesh.material.opacity = 0;
    mesh.userData.full = opacity;
    g.add(mesh);
    return mesh;
  };
  const band = arc(RIM + 0.044, DRIVE.high * 1.18, 0.93);
  band.material.map = feather(0.80);
  const halo = arc(RIM + 0.19, DRIVE.high * 2.43, 0.56);
  halo.material.color.set(HALO);
  halo.material.map = feather();
  // A puff of steam beside each leg, under the belly, and a wider one under the middle.
  const puffs = [...LEGS, [0, ZC]].map(([x, z], i) => {
    const sprite = glow(g, STEAM, i === LEGS.length ? 7 : 4.5, x * 0.9, Math.min(1.0, bellyAt(x, z) * 0.45), z * 0.9 + ZC * 0.1, 0);
    sprite.material.blending = THREE.NormalBlending;
    sprite.visible = false;
    return sprite;
  });
  const state = {
    band, halo, puffs, gear, parts, doors,
    requested: 0,
    shown: 0,
    aboard: 0,
    exterior: 0,
    lastFold: -1,
    lastLevel: -1,
  };
  // Match the gear before the craft's child transforms and draw lists are updated.
  const updateMatrixWorld = g.updateMatrixWorld.bind(g);
  g.updateMatrixWorld = (force) => {
    light(state);
    updateMatrixWorld(force);
  };
  light(state);
  return { burn: state };
}

// The ramp swings shut as the gear folds and follows the latest door request once the gear is down.
function stowRamp(state, fold) {
  const shown = state.requested * (1 - between(fold, 0, 0.3));
  if (shown === state.shown) return;
  state.doors(shown, state.parts);
  state.shown = shown;
}

// Bring the drive, the steam and the ramp to what the gear and the flight say.
function light(state) {
  const fold = folded(state.gear);
  stowRamp(state, fold);
  const level = Math.max(between(fold, 0.5, 0.95), state.exterior, state.aboard);
  if (fold === state.lastFold && level === state.lastLevel) return;
  state.lastFold = fold;
  state.lastLevel = level;
  state.band.material.opacity = level * state.band.userData.full;
  state.band.visible = level > 0.01;
  state.halo.material.opacity = level * state.halo.userData.full;
  state.halo.visible = state.band.visible;
  // Steam while the gear is between down and half away, either way: lifting or setting down.
  const steam = fold > 0.01 && fold < 0.75 ? Math.sin((Math.PI * (fold - 0.01)) / 0.74) : 0;
  for (const [i, sprite] of state.puffs.entries()) {
    sprite.visible = steam > 0.01;
    sprite.material.opacity = 0.42 * steam;
    sprite.scale.setScalar(sprite.visible ? (i === state.puffs.length - 1 ? 7 : 4.5) * (0.8 + 0.5 * fold) : 0.001);
  }
}

// The hangar flight spools the stern drive before the landing gear moves.
export function burn(parts, strength) {
  parts.burn.exterior = Math.min(1, Math.max(0, strength));
  light(parts.burn);
}

export function requestRamp(ajar, parts) {
  parts.burn.requested = ajar;
  light(parts.burn);
}

// Aboard: the drive comes up as the flight does, and goes dark once the ship is home.
export function idle(t, parts, drive = {}) {
  const state = parts?.burn;
  if (!state) return;
  const docked = (drive.phase ?? 'docked') === 'docked';
  state.aboard = docked ? 0 : between(Math.min(1, Math.max(0, drive.flight ?? 0)), 0.3, 1);
  light(state);
}
