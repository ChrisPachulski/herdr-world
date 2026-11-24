// Serenity: Firefly-class transport. Modelled on Serenity (Firefly).
// The contract every ship module keeps is written out in contract.md beside this file.
//
// She is walked into up her cargo ramp, as the show has it: the ramp drops from the face of the
// belly under the neck and runs its tread out to the deck; the owner walks up it into the bay,
// through the small oval door under the aft catwalk into the common area, up the steep port stair
// to the aft hall, up the stair into the galley, through its fore door and up five steps into the
// foredeck hall, up three more onto the bridge and into the pilot's seat, the right-hand one of the
// two, where the toy dinosaurs stand on the console. This file puts together the hull and the
// inside from the files in serenity/ beside it, each of which builds one part; plan.js there is
// the floor plan every part is placed by and how the rooms, built at GROW times the hull, line up
// with it, and lines.js the hull's lines the rooms are fitted to. She is flown from inside: the
// owner stays aboard, and the hangar, the full burn and the system are seen through the bridge's
// glass (interior.flight).
import { THREE } from '../../storyboard/rig.js';
import { build, burn, turnPods, PAINT, ACCENT } from './serenity/hull.js';
import { SEAT, REST, STAND } from './serenity/lines.js';
import { lower } from './serenity/ramp.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, LAYOUT, SCREEN, AREAS, DOORWAYS } from './serenity/plan.js';
import * as cargo from './serenity/cargo.js';
import * as galley from './serenity/galley.js';
import * as infirmary from './serenity/infirmary.js';
import * as bridge from './serenity/bridge.js';
import { create as burnFlight } from './serenity/burn.js';
import { surfaces } from './serenity/kit.js';

// Every part of the inside, built in this order. Each part's areas and doorways are the plan's, as
// plan.js writes them under its name, whatever the part's file hands on (less those it marks as
// kept only for a file not yet rebuilt).
const part = (name, piece) => [name, { ...piece, AREAS: AREAS[name], DOORWAYS: DOORWAYS[name].filter((doorway) => !doorway.legacy) }];
const inside = rooms([
  part('cargo', cargo),
  part('galley', galley),
  part('infirmary', infirmary),
  part('bridge', bridge),
], { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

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
  else if (metal >= 0.5) [name, r, k] = ['metal', 0.45, 0.35];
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
    made.name = `serenity-${zone.userData.zone}-${key.split('|')[0]}`;
    zone.add(made);
  }
}

// How the drive glows as the ship is flown, and in what mood: dark and cold on her berth (frame 02:
// no glow at rest); warming as she lifts; the full burn (the effect's own hull shows that; this is
// her hull seen from outside); the soft violet of her drive coasting in orbit (frame 09); warm as
// she comes down. hull.js burn(parts, level, flare, mood) draws it.
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (p) => p * p * (3 - 2 * p);
function driveLevel(drive, t) {
  const flight = clamp(drive.flight ?? 0);
  switch (drive.phase) {
    case 'lift': return { level: 0.4 * flight, mood: 'lift' };
    case 'jump': return { level: 1, mood: 'burn' };
    case 'drop': return { level: 0.4 + 0.6 * flight, mood: 'burn' };
    case 'orbit': return { level: 0.3 + 0.02 * Math.sin(t * 1.3), mood: 'orbit' };
    case 'land': return { level: 0.4 * Math.min(1, flight / 0.6), mood: 'lift' };
    default: return { level: 0, mood: 'cold' };
  }
}

// The downwash of the pods on the deck while they thrust down to lift and land, 0 to 1: hull.js
// hands back parts.wash(amount) to draw it, or nothing.
function washOf(phase, flight) {
  const f = clamp(flight);
  if (phase === 'lift') return f < 0.45 ? smooth(clamp((f - 0.1) / 0.15)) * (1 - smooth(clamp((f - 0.35) / 0.1))) : 0;
  if (phase === 'land') return f < 0.5 ? smooth(clamp((0.5 - f) / 0.2)) * smooth(clamp(f / 0.08)) : 0;
  return 0;
}

// The engine pods' turn about their pivots: level at rest, as she sits on the berth (frame 02);
// thrust down to lift and land; level to fly. `flight` is drive.flight, 0 to 1.
const ease = (a, b, k) => a + (b - a) * smooth(clamp(k));
function podTurn(phase, flight, outside = 'hangar') {
  const f = clamp(flight);
  if (outside === 'orbit' || phase === 'jump' || phase === 'orbit') return REST;
  if (phase === 'lift') return f < 0.45 ? ease(REST, STAND, (f - 0.1) / 0.35) : ease(STAND, REST, (f - 0.45) / 0.55);
  if (phase === 'drop') return outside === 'hangar' ? ease(REST, STAND * 0.6, 1 - f) : REST;
  if (phase === 'land') return f > 0.3 ? ease(STAND * 0.6, STAND, (0.6 - f) / 0.3) : ease(STAND, REST, (0.3 - f) / 0.3);
  return REST;
}

export default {
  id: 'serenity',
  name: 'Serenity',
  role: 'Firefly-class transport',
  after: 'Serenity (Firefly)',
  accent: ACCENT,
  paint: PAINT,
  build,
  // Where the pilot sits in the hull, for the view from the bridge before anyone is inside.
  hullSeat: SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: SEAT.light },
  cockpit: cargo.cockpit,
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
    // The ramp on the hull, and the inner doors in the bay with it.
    doors(ajar, parts, room) {
      lower(parts, ajar);
      cargo.doors(ajar, room?.cargo ?? {});
    },
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    // The hull is drawn in what the doorway and the glass show from inside: the ramp and its rams
    // past the sill, the struts round the bridge's panes.
    hullInView: true,
    reveal: false,
    // The list of sessions is shown by the console on the bridge, and put away once the owner walks
    // back down the hall.
    monitor: { at: LAYOUT.monitor, reach: 6 },
    // Flown through the bridge's glass: her hull in what it shows, and on the aft monitor her spine
    // and the drive behind it.
    flight: { view: 'windows', create: burnFlight, screen: SCREEN, hull: true },
  },
  // The inside's own motion; and the hull's: the drive's glow and the engine pods' turn, by what the
  // ship is doing.
  idle(t, parts, fittings, inner, drive = {}) {
    inside.idle(t, inner, drive);
    const { level, mood } = driveLevel(drive, t);
    burn(parts, level, 0, mood);
    parts?.wash?.(washOf(drive.phase, drive.flight ?? 0));
    turnPods(parts, podTurn(drive.phase ?? 'docked', drive.flight ?? 0, drive.outside ?? 'hangar'));
  },
};
