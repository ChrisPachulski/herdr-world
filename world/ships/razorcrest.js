// Razor Crest: ST-70 assault ship. Modelled on the Razor Crest (The Mandalorian).
// The contract every ship module keeps is written out in contract.md beside this file.
//
// It is walked into up its stern ramp. This file puts together the hull and the inside from the
// files in razorcrest/ beside it, each of which builds one part; plan.js there is the floor plan
// and the hull's lines every part is placed by, and how the rooms line up with the hull, both at
// true size. The way aboard is ramp.js's on both sides of the hull: the ramp, its rams and its
// steam outside, the doorway inside. It is flown from inside: the owner stays aboard, and the
// hangar, the jump to hyperspace and the system are seen through the canopy (interior.flight).
// The side hatch in the port flank is opened from the alcove inside (bunk.js) and swung on the
// hull here, in idle.
import { THREE } from '../../storyboard/rig.js';
import * as hull from './razorcrest/hull.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, PILOT, SEAT, FIT, BUDGET } from './razorcrest/plan.js';
import * as ramp from './razorcrest/ramp.js';
import * as cockpit from './razorcrest/cockpit.js';
import * as hold from './razorcrest/hold.js';
import * as bunk from './razorcrest/bunk.js';
import { create as hyperspace } from './razorcrest/hyperspace.js';
import { HULL, surfaces } from './razorcrest/kit.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['ramp', ramp],
  ['cockpit', cockpit],
  ['hold', hold],
  ['bunk', bunk],
], { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// Every file builds its room in the shared materials of kit.js, each into heaps of plain triangles
// that sit straight in a zone. Those of the materials that never change are joined, zone by zone,
// into one mesh for each kind of surface (bare metal, matte paint, cloth, chrome, lamps), the
// colour of each material carried on its triangles' corners, so each room is drawn in a few calls.
const KINDS = new Map();
function kindOf(material) {
  if (material.isMeshBasicMaterial) return { key: `lamp|${material.side}`, make: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: material.side }) };
  const { roughness: rough, metalness: metal } = material;
  let [name, r, k] = ['matte', 0.7, 0.3];
  if (rough < 0.3 && metal >= 0.7) [name, r, k] = ['chrome', 0.2, 0.9];
  else if (metal >= 0.5) [name, r, k] = ['metal', 0.45, 0.6];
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
    made.name = `razorcrest-${zone.userData.zone}-${key.split('|')[0]}`;
    zone.add(made);
  }
}

// The hull, and the ramp, its rams and vents that ramp.js hangs on it, at rest.
function build(g, m) {
  const parts = hull.build(g, m);
  Object.assign(parts, ramp.outside(g, m));
  return parts;
}

// The ramp lowered `ajar` open, the engines idling down as it opens.
function doors(ajar, parts) {
  ramp.doors(ajar, parts);
  hull.burn?.(parts, ramp.idling(ajar));
}

export default {
  id: 'razorcrest',
  name: 'Razor Crest',
  role: 'ST-70 assault ship',
  after: 'the Razor Crest (The Mandalorian)',
  accent: HULL.accent,
  paint: { hull: HULL.hull, plate: HULL.plate, dark: HULL.dark, rough: 0.55, metal: 0.55 },
  build,
  // Where the pilot sits in the hull, for the view from the cockpit before anyone is inside.
  hullSeat: SEAT,
  seat: { eye: PILOT.eye, look: PILOT.look, light: SEAT.light },
  cockpit: ramp.cockpit,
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
    doors: (ajar, parts) => doors(ajar, parts),
    helm: { at: PILOT.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    // The hull is drawn in what the doorway, the side hatch and the canopy show from inside: the
    // ramp's tread and its rams out past the sill, the side hatch's own ramp, the nose and its
    // cannons below the windscreen.
    hullInView: true,
    reveal: false,
    // The list of sessions is shown by the ladder's control box in the corridor and by the
    // cockpit's scope; it is put away once the owner walks aft into the hold, out of reach of both.
    monitor: { at: [FIT.ladderBox.at[0], 0, FIT.ladderBox.at[2]], reach: 4.5 },
    flight: { view: 'windows', create: hyperspace },
  },
  // The inside's own motion; the engines idling while the ramp is down and burning full as the
  // ship flies; and the side hatch, as far open as the alcove's lever has it.
  idle(t, parts, fittings, inner, drive = {}) {
    inside.idle(t, inner, drive);
    const rest = ramp.idling(drive.ajar ?? 0);
    hull.burn?.(parts, rest + (1 - rest) * Math.min(1, Math.max(0, drive.flight ?? 0)));
    hull.sideHatch?.(parts, inner?.bunk?.hatch ?? 0);
  },
};
