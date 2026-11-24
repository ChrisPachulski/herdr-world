// How the Ebon Hawk looks as it flies, on its own hull: the two engines' burn, a bright orange ring
// round a darker core (44), idling down while the ramp is down and white-hot at full burn (03, 15);
// the row of thin white landing jets firing straight down from the belly while it lifts off and
// settles (16, 42); and the landing lamps put out once it is airborne (44: clean underneath). The
// world folds the landing gear away itself (setGear). The hull builds the nozzles' fire and the jets
// with fires() and jets() below, and hands their parts on from build; ebonhawk.js calls flying()
// every frame while the owner is aboard. The jump itself, seen from the cockpit, is the Falcon's.
import { THREE, basic, glow } from '../../../storyboard/rig.js';
import { BURN } from './kit.js';
import { FORM } from './plan.js';

const IDLE = 0.15;                                  // the engines' glow, idling, with the ramp down
const COLD = new THREE.Color(BURN.cold);
const RING = new THREE.Color(BURN.ring);
const HOT = new THREE.Color(BURN.hot);

// The landing jets under the belly, [x, z]: a row along each side under the pods and the disc, and
// under the cockpit block, as many as the side view shows (16) and spread across as from astern (42).
export const JETS = [[8.15, 3.0], [-8.15, 3.0], [5.6, -4.5], [-5.6, -4.5], [0, 8.2], [2.8, -8.6], [-2.8, -8.6]];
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
// at `at` ([x, y, z] of the mouth's middle) with radius r. Returns what burn() changes.
export function fires(g, mouths, r) {
  const core = basic(BURN.core, { fog: false });
  const ring = basic(BURN.ring, { fog: false });
  const glows = [];
  for (const [x, y, z] of mouths) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.62, 24), core);
    disc.position.set(x, y, z - 0.01);
    disc.rotation.y = Math.PI;
    g.add(disc);
    const band = new THREE.Mesh(new THREE.RingGeometry(r * 0.6, r * 0.96, 32), ring);
    band.position.set(x, y, z - 0.015);
    band.rotation.y = Math.PI;
    g.add(band);
    const halo = glow(g, BURN.ring, r * 3.4, x, y, z - 0.25, 0.7);
    halo.userData.rest = 0.7;
    glows.push(halo);
  }
  return { glows, core, ring };
}

// The landing jets: thin white cones from the belly down to just over the deck, hidden at rest.
// Returns the group.
export function jets(g) {
  const group = new THREE.Group();
  group.name = 'ebonhawk-jets';
  const flame = basic(BURN.jet, { opacity: 0.55, additive: true, fog: false });
  for (const [x, z] of JETS) {
    const y = bellyAt(x, z);
    const long = y - 0.02 - JET_GAP;
    const shaft = new THREE.ConeGeometry(0.16, long, 10, 1, true);
    shaft.rotateX(Math.PI);                       // the point down
    const cone = new THREE.Mesh(shaft, flame);
    cone.position.set(x, y - long / 2 - 0.02, z);
    group.add(cone);
    glow(group, BURN.jet, 0.9, x, y - 0.1, z, 0.6);
  }
  group.visible = false;
  g.add(group);
  return group;
}

// How bright the engines idle with the ramp `ajar` open: full while it is up, down to IDLE once
// it is down.
export const idling = (ajar) => 1 - (1 - IDLE) * Math.min(1, Math.max(0, ajar));

// How bright the engines burn, 0 cold to 1 full: the halos at that share of their rest, the ring
// from cold through orange to white-hot, the core a darker orange.
export function burn(parts, level) {
  const k = Math.min(1, Math.max(0, level));
  for (const halo of parts?.glows ?? []) halo.material.opacity = halo.userData.rest * k;
  if (parts?.ring) {
    if (k < 0.8) parts.ring.color.copy(COLD).lerp(RING, 0.2 + k);
    else parts.ring.color.copy(RING).lerp(HOT, (k - 0.8) * 2.5);
  }
  parts?.core?.color.set(BURN.core).multiplyScalar(0.35 + 0.65 * k);
}

// Each frame aboard: the landing jets fire while the ship lifts off its berth and while it settles
// on it, flickering, and are out otherwise and in orbit; the landing lamps go out as it climbs.
// `drive` is what the cabin is doing (contract.md, "Flying from inside").
export function flying(parts, drive = {}) {
  const flight = Math.min(1, Math.max(0, drive.flight ?? 0));
  const lifting = ['lift', 'land'].includes(drive.phase) && drive.outside !== 'orbit' && flight < 0.85;
  if (parts?.jets) {
    parts.jets.userData.aboard = lifting;
    parts.jets.visible = lifting || !!parts.jets.userData.lift;
    if (lifting) {
      const t = drive.t ?? 0;
      parts.jets.children.forEach((cone, i) => {
        if (cone.geometry?.type === 'ConeGeometry') cone.scale.set(1, 0.85 + 0.15 * Math.sin(t * 37 + i) * Math.sin(t * 23 + 2 * i), 1);
      });
    }
  }
  for (const lamp of parts?.lamps ?? []) {
    const rest = lamp.userData.rest ?? 1;
    if (lamp.material) lamp.material.opacity = rest * (1 - flight);
    lamp.visible = flight < 0.98;
  }
}
