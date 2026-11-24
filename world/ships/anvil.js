// Anvil: dropship. An original design.
// Nose toward +z, landing gear on y = 0. The contract every ship module keeps is written
// out in contract.md beside this file. The owner walks down the flank as the ramp drops
// from the tail, climbs it into the troop bay, walks between the jump seats, goes up the
// short stair through the hatch in the forward bulkhead and takes the left seat on the
// flight deck, under the glass blister in the nose.
//
// That way in is walked, not shown: the owner stands on the deck aft of the tail as the upper
// door lifts and the ramp comes down, walks up it over the sill into the bay and on through the
// ship. This file puts together the hull and the inside from the files in anvil/ beside it, each
// of which builds one part; plan.js there is the floor plan every part is placed by and how the
// rooms line up with the hull, both at true size. She is flown from inside: the owner stays
// aboard, and the hangar, the boost and the system are seen through the flight deck's glazing
// (interior.flight).
import { THREE } from '../../storyboard/rig.js';
import { build, lamps, slideDoors, SEAT, PAINT, ACCENT } from './anvil/hull.js';
import { tilt, spool } from './anvil/drive.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, LAYOUT, SCREEN, POD, CLIMB, EYE } from './anvil/plan.js';
import * as ramp from './anvil/ramp.js';
import * as bay from './anvil/bay.js';
import * as deck from './anvil/deck.js';
import { create as boost } from './anvil/burn.js';
import { surfaces } from './anvil/kit.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['ramp', ramp],
  ['bay', bay],
  ['deck', deck],
], { climb: CLIMB, eye: EYE, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// Every file builds its rooms in the shared materials of kit.js, each into heaps of plain triangles
// that sit straight in a zone. Those of the materials that never change are joined, zone by zone,
// into one mesh for each kind of surface (bare metal, matte paint, cloth, chrome, lamps), the colour
// of each material carried on its triangles' corners, so each room is drawn in a few calls.
const KINDS = new Map();
function kindOf(material) {
  if (material.isMeshBasicMaterial) return { key: `lamp|${material.side}`, make: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: material.side }) };
  const { roughness: rough, metalness: metal } = material;
  let [name, r, k] = ['matte', 0.7, 0.3];
  if (rough < 0.3 && metal >= 0.7) [name, r, k] = ['chrome', 0.2, 0.9];
  else if (metal >= 0.5) [name, r, k] = ['metal', 0.45, 0.5];
  else if (metal < 0.15 && rough >= 0.85) [name, r, k] = ['cloth', 0.95, 0];
  else if (metal < 0.15) [name, r, k] = ['soft', 0.75, 0.05];
  const key = `${name}|${material.flatShading}|${material.side}`;
  return { key, make: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: k, flatShading: material.flatShading, side: material.side }) };
}
function merge(zone, statics) {
  const groups = new Map();
  for (const heap of [...zone.children]) {
    const g = heap.geometry;
    const m = heap.material;
    if (!heap.isMesh || !statics.has(m) || g.index || heap.position.lengthSq() !== 0 || heap.quaternion.w !== 1 || heap.scale.x !== 1 || heap.scale.y !== 1 || heap.scale.z !== 1) continue;
    if (Object.keys(g.attributes).sort().join() !== 'normal,position,uv') continue;
    if (m.map || m.transparent || m.alphaTest || (m.isMeshStandardMaterial && m.emissive.getHex() !== 0) || !(m.isMeshStandardMaterial || m.isMeshBasicMaterial)) continue;
    const { key, make } = kindOf(m);
    if (!groups.has(key)) groups.set(key, { make, heaps: [] });
    groups.get(key).heaps.push(heap);
  }
  for (const [key, { make, heaps }] of groups) {
    if (heaps.length < 2) continue;
    const count = heaps.reduce((sum, heap) => sum + heap.geometry.attributes.position.count, 0);
    const joined = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3), uv: new Float32Array(count * 2), color: new Float32Array(count * 3) };
    let at = 0;
    for (const heap of heaps) {
      const g = heap.geometry;
      const n = g.attributes.position.count;
      joined.position.set(g.attributes.position.array, at * 3);
      joined.normal.set(g.attributes.normal.array, at * 3);
      joined.uv.set(g.attributes.uv.array, at * 2);
      const { r, g: green, b } = heap.material.color;
      for (let i = 0; i < n; i += 1) joined.color.set([r, green, b], (at + i) * 3);
      at += n;
      g.dispose();
      zone.remove(heap);
    }
    const geometry = new THREE.BufferGeometry();
    for (const [name, array] of Object.entries(joined)) geometry.setAttribute(name, new THREE.BufferAttribute(array, name === 'uv' ? 2 : 3));
    geometry.computeBoundingSphere();
    if (!KINDS.has(key)) KINDS.set(key, make());
    const made = new THREE.Mesh(geometry, KINDS.get(key));
    made.name = `anvil-${zone.userData.zone}-${key.split('|')[0]}`;
    zone.add(made);
  }
}

///////////////
// The drive, by what the ship is doing
///////////////

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, k) => {
  const q = clamp(k);
  return a + (b - a) * q * q * (3 - 2 * q);
};

// The pods' tilt: on end (POD.up) on the berth and as she lifts clear, swinging level as she
// climbs out; level through the boost and in orbit; standing back on end as she drops into the
// hangar and lands. `flight` is drive.flight, 0 to 1.
export function podTilt(phase, flight, outside = 'hangar') {
  const f = clamp(flight);
  if (outside === 'orbit' || phase === 'jump' || phase === 'orbit') return 0;
  if (phase === 'lift') return f < 0.45 ? POD.up : ease(POD.up, 0, (f - 0.45) / 0.55);
  if (phase === 'drop') return outside === 'hangar' ? ease(0, POD.up, 1 - f) : 0;
  return POD.up;
}

// How hard the pods run: dark on the berth, spooling up as she lifts, full through the boost,
// easing in the drop and in orbit, spooling down as she lands.
export function driveLevel(phase, flight, t = 0) {
  const f = clamp(flight);
  switch (phase) {
    case 'lift': return 0.3 + 0.5 * f;
    case 'jump': return 1;
    case 'drop': return 0.6;
    case 'orbit': return 0.35 + 0.02 * Math.sin(t * 1.3);
    case 'land': return 0.6 * Math.min(1, f / 0.3);
    default: return 0;
  }
}

// How much dust the pods blow off the deck: most as she leaves it or comes down onto it.
const washOf = (phase, flight) => (['lift', 'land'].includes(phase) && flight > 0.005 ? 1 - clamp(flight / 0.35) : 0);

export default {
  id: 'anvil',
  name: 'Anvil',
  role: 'Dropship',
  after: '',
  accent: ACCENT,
  paint: PAINT,
  build,
  // Where the pilot sits in the hull, for the view from the flight deck before anyone is inside.
  hullSeat: SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: SEAT.light },
  cockpit: inside.cockpit,
  interior: {
    build(scene, m) {
      const parts = inside.inside(scene, m);
      const statics = new Set(Object.values(surfaces()));
      for (const zone of scene.children) if (zone.userData.zone) merge(zone, statics);
      return parts;
    },
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The ramp and the upper door on the hull, and the shut ramp's face in the bay with them.
    doors(ajar, parts, room) {
      ramp.lower(parts, ajar);
      ramp.doors(ajar, room?.ramp ?? {});
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    // The hull is drawn in what the doorway and the glazing show from inside: the ramp's tread and
    // the stern well past the sill, the nose, the window posts and the pods round the flight deck.
    hullInView: true,
    reveal: false,
    // The list of sessions is shown by the centre display on the flight deck, and put away once the
    // owner goes back down the stair.
    monitor: { at: LAYOUT.monitor, reach: 3 },
    // Flown through the flight deck's glazing: her hull in what it shows, and on the beam camera
    // the port pod and its plume.
    flight: { view: 'windows', create: boost, screen: SCREEN, hull: true },
  },
  // The inside's own motion; and the hull's: the pods' tilt and their spool, the dust they blow off
  // the deck, the beacon, the side doors following the bay's, and the flight deck's mock-up seen
  // through the glass from outside put away while the owner is aboard.
  idle(t, parts, fittings, inner, drive = {}) {
    inside.idle(t, inner, drive);
    const phase = drive.phase ?? 'docked';
    const flight = drive.flight ?? 0;
    tilt(parts, podTilt(phase, flight, drive.outside ?? 'hangar'));
    spool(parts, driveLevel(phase, flight, t), t, washOf(phase, flight));
    lamps(parts, t, drive);
    slideDoors(parts, inner?.bay?.doorOpen);
    if (parts?.through) parts.through.visible = !drive.zone;
  },
};
