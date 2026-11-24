// The Millennium Falcon's sublight drive lit, and the steam it vents as it lifts and sets down.
// Landed, the drive is a dark grille along the stern edge (hull.js builds it). As the gear starts
// to fold the ramp swings shut; once the gear is nearly away the drive lights through the grille,
// a continuous pale blue band across the whole stern with a soft halo (frame 44) and hot white
// flares that grow with the thrust (43); while the gear is half folded steam bursts out under the
// belly round the legs (13, 14). Both follow the gear, which the hangar's flight folds and unfolds as the
// ship lifts and lands (world/sorties.js), so they show to anyone watching the ship fly, owner
// aboard or not; aboard, idle below also brings the drive up with the flight's own measure.
//
// In the hull's coordinates (plan.js).
import { THREE, basic, glow } from '../../../storyboard/rig.js';
import { MID, ZC, RIM, DRIVE, LEGS, STOW, bellyAt } from './plan.js';

const LIT = '#D8F0FF';                                  // the burn's colour, a pale blue white
const HOT = '#F4FAFF';                                  // the flares at full thrust, nearly white
const HALO = '#7FC4FF';
const STEAM = '#DADDE0';
const FLARES = [-0.82, -0.48, -0.16, 0.16, 0.48, 0.82]; // halo sprites along the band, as offsets from dead astern, in DRIVE.half
const ease = (p) => p * p * (3 - 2 * p);
const between = (x, a, b) => ease(Math.min(1, Math.max(0, (x - a) / (b - a))));

// How far the gear is folded, from the first landing leg's group: 0 down, 1 put away.
function folded(gear) {
  if (!gear) return 0;
  const left = gear.group.scale.x / gear.scale;
  return gear.group.visible ? Math.min(1, Math.max(0, 1 - left)) : 1;
}

// The band, its halo and the steam, all off; `parts` are the hull's, whose ramp is shut before the
// burn. Returns the parts idle and the band's own check use.
export function build(g, m, parts = {}) {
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
  const band = arc(RIM + 0.04, DRIVE.high, 1);
  const halo = arc(RIM + 0.2, DRIVE.high * 1.9, 0.35);
  halo.material.color.set(HALO);
  const flares = FLARES.map((k) => {
    const a = Math.PI + k * DRIVE.half;
    const sprite = glow(g, HOT, 4.2, (RIM + 0.6) * Math.sin(a), MID, ZC + (RIM + 0.6) * Math.cos(a), 0);
    sprite.visible = false;
    return sprite;
  });
  // A puff of steam beside each leg, under the belly, and a wider one under the middle.
  const puffs = [...LEGS, [0, ZC]].map(([x, z], i) => {
    const sprite = glow(g, STEAM, i === LEGS.length ? 7 : 4.5, x * 0.9, Math.min(1.0, bellyAt(x, z) * 0.45), z * 0.9 + ZC * 0.1, 0);
    sprite.material.blending = THREE.NormalBlending;
    sprite.visible = false;
    return sprite;
  });
  const state = { band, halo, flares, puffs, gear, ramp: parts.ramp ?? null, kept: null, wrote: null, aboard: 0, frame: 0 };
  // The band is never culled, so it is drawn every frame wherever the eye looks: it reads the
  // gear there and sets everything else for the next frame, so the steam and the ramp follow the
  // gear even with the stern out of sight.
  band.frustumCulled = false;
  band.onBeforeRender = () => light(state);
  light(state);
  return { burn: state };
}

// The ramp swings shut as the gear starts to fold, and goes back where the doors left it once the
// ship is down. A turn the doors make while away is kept as theirs.
function stowRamp(state, fold) {
  const ramp = state.ramp;
  if (!ramp) return;
  if (fold <= 0.001) {
    if (state.kept) {
      ramp.rotation.z = state.kept.z;
      ramp.position.y = state.kept.y;
    }
    state.kept = null;
    return;
  }
  if (!state.kept || ramp.rotation.z !== state.wrote) state.kept = { z: ramp.rotation.z, y: ramp.position.y };
  const shut = between(fold, 0, 0.3);
  ramp.rotation.z = state.kept.z + (STOW - state.kept.z) * shut;
  ramp.position.y = state.kept.y * (1 - shut);
  state.wrote = ramp.rotation.z;
}

// Bring the drive, the steam and the ramp to what the gear and the flight say.
function light(state) {
  const fold = folded(state.gear);
  stowRamp(state, fold);
  const level = Math.max(between(fold, 0.5, 0.95), state.aboard);
  state.frame += 1;
  const flicker = 0.9 + 0.1 * Math.sin(state.frame * 0.9) * Math.sin(state.frame * 0.37);
  state.band.material.opacity = level * state.band.userData.full * flicker;
  state.halo.material.opacity = level * state.halo.userData.full;
  state.halo.visible = level > 0.01;
  // A sprite that is off is also shrunk to nothing, so it adds nothing to the ship's size.
  for (const sprite of state.flares) {
    sprite.visible = level > 0.01;
    sprite.material.opacity = 0.8 * level * flicker;
    sprite.scale.setScalar(sprite.visible ? 4.2 * (0.5 + 0.9 * level) : 0.001);
  }
  // Steam while the gear is between down and half away, either way: lifting or setting down.
  const steam = fold > 0.01 && fold < 0.75 ? Math.sin((Math.PI * (fold - 0.01)) / 0.74) : 0;
  for (const [i, sprite] of state.puffs.entries()) {
    sprite.visible = steam > 0.01;
    sprite.material.opacity = 0.42 * steam;
    sprite.scale.setScalar(sprite.visible ? (i === state.puffs.length - 1 ? 7 : 4.5) * (0.8 + 0.5 * fold) : 0.001);
  }
}

// Aboard: the drive comes up as the flight does, and goes dark once the ship is home.
export function idle(t, parts, drive = {}) {
  const state = parts?.burn;
  if (!state) return;
  const docked = (drive.phase ?? 'docked') === 'docked';
  state.aboard = docked ? 0 : between(Math.min(1, Math.max(0, drive.flight ?? 0)), 0.3, 1);
  light(state);
}
