// How the Ebon Hawk looks as it flies, on its own hull: the two engines' burn, a bright orange ring
// round a darker core, separate pale jets on ascent and descent, and the landing lamps at rest.
// The world folds the gear. The jump is the one every Star Wars ship with a hyperdrive makes, The
// Phantom Menace's (falcon/lightspeed.js): through the windows, and from outside the two engines
// flaring to blue-white rings and the white flash as the ship streaks away, in the hangar's sortie
// and in the short astern departure the window jump opens with.
import { THREE, basic, glow } from '../../../storyboard/rig.js';
import { create as lightspeed, jumpFlare, lightJump } from '../falcon/lightspeed.js';
import { BURN, hash } from './kit.js';
import { FORM } from './plan.js';

const IDLE = 0.15;                                  // the engines' glow, idling, with the ramp down
const COLD = new THREE.Color(BURN.cold);
const RING = new THREE.Color(BURN.ring);
const clamp = (p) => Math.min(1, Math.max(0, p));
const ease = (p) => p * p * (3 - 2 * p);
const step = (p, from, to) => ease(clamp((p - from) / (to - from)));

// The landing jets under the belly, [x, z]: a row along each side under the pods and the disc, and
// under the cockpit block, as many as the side view shows (16) and spread across as from astern (42).
export const JETS = [[8.6, -2.7], [-8.6, -2.7], [5.9, -6.6], [-5.9, -6.6], [0, -9.1], [2.8, -8.6], [-2.8, -8.6]];
const JET_GAP = 0.05;                               // how far short of the deck a jet stops

// The belly's height in the hull at [x, z]: the pods' and the block's bottoms, else the disc's.
export function bellyAt(x, z) {
  const { disc, pods, block } = FORM;
  if (Math.abs(x) >= pods.x[0] && z >= pods.z[0]) return pods.y[0];
  if (Math.abs(x) <= block.half && z >= block.z[0]) return block.y[0];
  const r = Math.hypot(x - disc.at[0], z - disc.at[1]);
  if (z > disc.at[1] || r <= disc.under) return disc.belly;
  return disc.belly + ((Math.min(r, disc.r) - disc.under) / (disc.r - disc.under)) * (disc.rim[0] - disc.belly);
}

// The fire in each nozzle's mouth: a dark core, the bright ring round it, and the halo, facing aft
// around each throat ([x, y, z, yaw]) with radius r; and the jump's flare on the same mouths.
// Returns what burn() changes, and the flare (`jump`).
export function fires(g, mouths, r) {
  const core = basic(BURN.core, { fog: false });
  const ring = basic(BURN.ring, { fog: false });
  const glows = [];
  for (const [x, y, z, yaw] of mouths) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.62, 24), core);
    disc.position.set(x + Math.sin(yaw) * 0.035, y, z + Math.cos(yaw) * 0.035);
    disc.rotation.y = Math.PI + yaw;
    g.add(disc);
    const band = new THREE.Mesh(new THREE.RingGeometry(r * 0.6, r * 0.96, 32), ring);
    band.position.set(x - Math.sin(yaw) * 0.015, y, z - Math.cos(yaw) * 0.015);
    band.rotation.y = Math.PI + yaw;
    g.add(band);
    const halo = glow(g, BURN.ring, r * 2.65, x, y, z - 0.25, 0.32);
    halo.userData.rest = 0.32;
    glows.push(halo);
  }
  const jump = jumpFlare(g, { engines: mouths.map(([x, y, z]) => [x, y, z, r * 1.05]), centre: [0, mouths[0][1] + 0.8, mouths[0][2] + 6], span: 20 });
  return { glows, core, ring, jump };
}

// White at the vent, falling off before the tip. The same feather is shared by every plume.
const plumeMap = new THREE.DataTexture(new Uint8Array(Array.from({ length: 16 }, (_, i) => [
  255, 255, 255, Math.round(255 * (1 - i / 15) ** 0.65),
]).flat()), 1, 16);
plumeMap.magFilter = THREE.LinearFilter;
plumeMap.needsUpdate = true;

export function jets(g) {
  const group = new THREE.Group();
  group.name = 'ebonhawk-jets';
  for (const [i, [x, z]] of JETS.entries()) {
    const y = bellyAt(x, z);
    const long = y - 0.02 - JET_GAP;
    const radius = 0.15 + 0.028 * hash(i);
    const shaft = new THREE.CylinderGeometry(radius, 0.025, long, 8, 1, true);
    shaft.translate(0, -long / 2, 0);
    const flame = basic(BURN.jet, { opacity: 0.77, additive: true, fog: false, side: THREE.DoubleSide });
    flame.map = plumeMap;
    const cone = new THREE.Mesh(shaft, flame);
    cone.position.set(x, y - 0.02, z);
    group.add(cone);
  }
  group.visible = false;
  g.add(group);
  return group;
}

// The berth burn drops further as the ramp opens.
export const idling = (ajar) => 0.32 + (IDLE - 0.32) * clamp(ajar);

// The hot outer annulus stays amber even at full thrust. The cooler inset stays darker.
export function burn(parts, level) {
  const k = clamp(level);
  for (const halo of parts?.glows ?? []) halo.material.opacity = halo.userData.rest * k;
  parts?.ring?.color.copy(COLD).lerp(RING, step(k, 0, 0.72));
  parts?.core?.color.set(BURN.core).multiplyScalar(0.35 + 0.65 * k);
}

function landingPlumes(parts, level, time) {
  const row = parts?.jets;
  if (!row) return;
  row.userData.aboard = level > 0.01;
  row.visible = row.userData.aboard;
  for (const [i, cone] of row.children.entries()) {
    const pulse = Math.sin(time * 29 + i * 2.4) * Math.sin(time * 17 - i);
    cone.scale.y = 0.56 + 0.41 * level + 0.025 * pulse;
    cone.material.opacity = (0.86 + 0.065 * pulse) * level;
  }
}

function landingLamps(parts, level) {
  for (const lamp of parts?.lamps ?? []) {
    lamp.material.opacity = (lamp.userData.rest ?? 1) * level;
    lamp.visible = level > 0.02;
  }
  for (const lens of parts?.emitters ?? []) {
    lens.material.opacity = level;
    lens.visible = level > 0.02;
  }
}

// The sortie owns the hull animation while the viewer watches from the hangar.
export function hangar(parts, level, { state, progress = 0 } = {}) {
  const docked = state === 'docked';
  const lift = state === 'lifting';
  const land = state === 'landing';
  const time = land ? 1 - progress : progress;
  const plumes = lift || land ? step(time, 0, 0.09) * (1 - step(time, 0.78, 0.96)) : 0;
  burn(parts, docked ? idling(0) : lift || land ? 0.25 + 0.35 * clamp(level) : level);
  landingPlumes(parts, plumes, progress * 4);
  landingLamps(parts, docked ? 1 : lift || land ? 1 - step(time, 0.06, 0.55) : 0);
  lightJump(parts?.jump, state, progress);
}

export function orbitBurn(parts) {
  burn(parts, 0.78);
  landingPlumes(parts, 0, 0);
  landingLamps(parts, 0);
}

// Each frame aboard: the landing jets fire while the ship lifts off its berth and while it settles
// on it, flickering, and are out otherwise and in orbit; the landing lamps go out as it climbs.
// `drive` is what the cabin is doing (contract.md, "Flying from inside").
export function flying(parts, drive = {}) {
  const flight = clamp(drive.flight ?? 0);
  const inSpace = drive.outside === 'orbit' || drive.phase === 'orbit' || drive.phase === 'jump';
  const lifting = ['lift', 'land'].includes(drive.phase) && !inSpace;
  landingPlumes(parts, lifting ? step(flight, 0, 0.12) * (1 - step(flight, 0.65, 0.85)) : 0, drive.t ?? 0);
  landingLamps(parts, inSpace ? 0 : 1 - flight);
}

// Keep the cockpit jump on both legs. On departure, briefly watch the hull accelerate away
// from astern. The gap between the two scenes is handled by the voyage's existing cut.
export function createJump({ craft, outbound = true } = {}) {
  const tunnel = lightspeed();
  const source = craft?.userData.hull;
  if (!outbound || !source) return tunnel;

  const { scene } = tunnel;
  const windows = new THREE.Group();
  windows.add(...scene.children);
  scene.add(windows);
  const chase = new THREE.Group();
  chase.visible = false;
  scene.add(chase);
  const copy = source.clone();
  copy.name = 'ebonhawk-jump-hull';
  copy.rotation.y = Math.PI;
  const stowed = [];
  const landing = new Set([...(craft.userData.parts?.lamps ?? []), ...(craft.userData.parts?.emitters ?? [])]);
  for (const [i, object] of source.children.entries()) if (landing.has(object)) stowed.push(copy.children[i]);
  copy.traverse((object) => {
    if (object.userData.gear || object.userData.ground || object.name === 'ebonhawk-jets') stowed.push(object);
  });
  for (const object of stowed) object.removeFromParent();
  const ambient = new THREE.HemisphereLight('#A3B4CD', '#4D322B', 1.25);
  const key = new THREE.DirectionalLight('#D4E3FF', 1.75);
  key.position.set(-12, 20, 15);
  chase.add(copy, ambient, key);

  const points = new Float32Array(420 * 3);
  for (let i = 0; i < points.length; i += 3) {
    points[i] = (hash(i + 23) - 0.5) * 480;
    points[i + 1] = (hash(i + 24) - 0.5) * 300;
    points[i + 2] = -150 - hash(i + 25) * 520;
  }
  const field = new THREE.BufferGeometry();
  field.setAttribute('position', new THREE.BufferAttribute(points, 3));
  const stars = new THREE.PointsMaterial({ color: '#8E9AB6', size: 1.3, sizeAttenuation: false, fog: false });
  chase.add(new THREE.Points(field, stars));
  // The flash it leaves at the point it went, white with a violet streak across it, as every
  // Star Wars ship's jump flashes (falcon/lightspeed.js); its drives flare on the copy (lightJump).
  const flash = glow(chase, '#F6F4FF', 3, 0, 2.8, -3, 0);
  const streak = glow(chase, '#8A78FF', 1, 0, 2.8, -3, 0);
  const flare = copy.getObjectByName('jump-flare');
  flash.name = 'ebonhawk-jump-flare';
  streak.name = 'ebonhawk-jump-streak';
  streak.scale.set(23, 0.27, 1);
  let exteriorCamera = null;

  return {
    ...tunnel,
    exterior(p, camera) {
      exteriorCamera = p >= 0.09 && p < 0.50 ? camera : null;
      if (!exteriorCamera) return false;
      camera.position.set(0, 6.1, 38);
      camera.lookAt(0, 2.8, -3);
      return true;
    },
    frame(p, camera, leaving) {
      const outside = !!exteriorCamera && camera === exteriorCamera;
      chase.visible = outside;
      windows.visible = !outside;
      if (!outside) {
        copy.visible = false;
        flash.visible = streak.visible = false;
        tunnel.frame(p, camera, leaving);
        return;
      }
      const run = clamp((p - 0.12) / 0.17);
      copy.visible = run < 1;
      lightJump(flare, p < 0.12 ? 'charging' : 'jumping', p < 0.12 ? clamp((p - 0.09) / 0.03) : run);
      copy.position.set(0, 0, -125 * run ** 3);
      copy.scale.setScalar(1 - 0.84 * run ** 3);
      const pulse = step(p, 0.26, 0.31) * (1 - step(p, 0.405, 0.485));
      flash.visible = streak.visible = pulse > 0.01;
      flash.material.opacity = pulse;
      streak.material.opacity = 0.72 * pulse;
    },
    dispose() {
      chase.removeFromParent();
      field.dispose();
      stars.dispose();
      key.dispose();
      flash.material.dispose();
      streak.material.dispose();
      tunnel.dispose();
    },
  };
}
