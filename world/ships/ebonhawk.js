// Ebon Hawk: Dynamic-class freighter. Modelled on the Ebon Hawk (Star Wars: Knights of the Old
// Republic). The contract every ship module keeps is written out in contract.md beside this file.
//
// It is walked into up its boarding ramp, a short plate that swings down from the floor of the
// ramp passage in the starboard side of the forward body, between the starboard pod and the cockpit
// block (ramp.js). This file puts together the hull and the inside from the files in ebonhawk/
// beside it, each of which builds one part; plan.js there is the floor plan every part is placed by
// and how the rooms line up with the hull. The ship stays walkable from the ramp to the helm,
// and flight adds a brief astern departure before the jump plays through the windows. The jump is
// the one every Star Wars ship with a hyperdrive makes, The Phantom Menace's (ebonhawk/flight.js).
import { THREE } from '../../storyboard/rig.js';
import { build, SEAT } from './ebonhawk/hull.js';
import { doors } from './ebonhawk/ramp.js';
import { burn, createJump, flying, hangar, idling, orbitBurn } from './ebonhawk/flight.js';
import { rooms } from './stock.js';
import { THRESHOLD, HELM, LAYOUT, ROOM_PLAN } from './ebonhawk/plan.js';
import * as hold from './ebonhawk/hold.js';
import * as cockpit from './ebonhawk/cockpit.js';
import * as quarters from './ebonhawk/quarters.js';
import * as aft from './ebonhawk/aft.js';
import { HULL, surfaces } from './ebonhawk/kit.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['hold', hold],
  ['cockpit', cockpit],
  ['quarters', quarters],
  ['aft', aft],
], ROOM_PLAN);

const turretWindows = new WeakMap();

// Every file builds its room in the shared materials of kit.js, each into heaps of plain triangles
// that sit straight in a zone. Those of the materials that never change are joined, zone by zone,
// into one mesh for each kind of surface (bare metal, matte paint, cloth, chrome, lamps), the
// colour of each material carried on its triangles' corners, so each room is drawn in a few calls.
const KINDS = new Map();
function kindOf(material) {
  if (material.isMeshBasicMaterial) return { key: `lamp|${material.side}`, make: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: material.side }) };
  const { roughness: rough, metalness: metal } = material;
  let [name, r, k] = ['matte', 0.7, 0.3];
  if (rough < 0.3 && metal >= 0.7) [name, r, k] = ['chrome', 0.2, 0.85];
  else if (metal >= 0.5) [name, r, k] = ['metal', 0.5, 0.5];
  else if (metal < 0.15 && rough >= 0.85) [name, r, k] = ['cloth', 0.9, 0];
  else if (metal < 0.15) [name, r, k] = ['soft', 0.7, 0.08];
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
    made.name = `ebonhawk-${zone.userData.zone}-${key.split('|')[0]}`;
    zone.add(made);
  }
}

export default {
  id: 'ebonhawk',
  name: 'Ebon Hawk',
  role: 'Dynamic-class freighter',
  after: 'the Ebon Hawk (Knights of the Old Republic)',
  accent: HULL.accent,
  paint: { hull: HULL.hull, plate: HULL.plate, dark: HULL.dark, rough: 0.6 },
  build,
  // Where the pilot sits in the hull, for the view from the cockpit before anyone is inside.
  hullSeat: SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: SEAT.light },
  cockpit: inside.cockpit,
  interior: {
    build(scene, m) {
      const parts = inside.inside(scene, m);
      const statics = new Set(Object.values(surfaces()));
      for (const zone of scene.children) if (zone.userData.zone) merge(zone, statics);
      const canopy = scene.getObjectByName('ebonhawk-turret-canopy');
      if (canopy) {
        canopy.userData.tightWindow = true;
        turretWindows.set(parts, canopy);
      }
      return parts;
    },
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    doors: (ajar, parts) => doors(ajar, parts),
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    // The hull is drawn in what the doorway and the windows show from inside: the ramp's tread out
    // past the sill, and the pods and tube housings either side of the cockpit block.
    hullInView: true,
    reuseBerthShadows: true,
    reveal: false,
    // The list of sessions is shown by the hold's table and the cockpit's galaxy map; it is put
    // away once the owner walks out of reach of both: a circle between the two that holds the whole
    // hold, the forward corridor and the cockpit, and stops short of the doors to the dorms, the
    // med bay and the after rooms.
    monitor: { at: [LAYOUT.hold.at[0], 0, 3.55], reach: 7.4 },
    // In orbit the nose dips toward the planet until its edge stands over the line ahead, in the
    // windows above the consoles.
    flight: {
      view: 'windows', create: createJump, chase: true, hangar, orbitBurn, dip: 0.1,
      gearTiming: { retract: [0.16, 0.68] },
      watchBurn: 'stern',
      stretch: false,
      burst: false,
      dockedPicture: { interval: 110, scale: 0.85, portalZone: 'hold' },
    },
  },
  // The inside's own motion, and the hull's: the engines idling while the ramp is down and burning
  // full as the ship flies, the landing jets while it lifts and settles, the landing lamps out
  // once it is airborne.
  idle(t, parts, fittings, inner, drive = {}) {
    inside.idle(t, inner, drive);
    const canopy = turretWindows.get(inner);
    if (canopy && drive.feet) canopy.visible = drive.feet.y >= LAYOUT.turret.floor - 0.45;
    const rest = idling(drive.ajar ?? 0);
    burn(parts, rest + (1 - rest) * Math.min(1, Math.max(0, drive.flight ?? 0)));
    flying(parts, { ...drive, t });
  },
};
