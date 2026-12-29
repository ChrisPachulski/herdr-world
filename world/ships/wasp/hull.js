// The Wasp's hull from outside (design.md, "The hull"), as Blender models it: blender/ beside this
// file builds hull.glb (the pod with its nose, pitot and glazed chin window, the boom and tail cone,
// the fin, rudder and T tailplane, the beam with its braces, the two cowled nacelles with fan and
// petalled nozzle, the strakes, the three legs with their wells and doors, the underside and the
// lamps' lenses), read here through hullglb.js and painted by material name. What moves and what
// the page draws on its own stays the page's: the legs fold in stock.js leg() groups and swing
// forward about their tops, the gear doors shut as their legs go, and the lamps' glows hang at
// plan.js LAMPS for burn.js. It returns { lamps } for burn.js.
//
// The model's canopy, latches, release, hatch lid, cowl, ladder, chocks and covers are left out
// here: aboard.js and bays.js still draw and move those parts.
import { THREE, glow } from '../../../storyboard/rig.js';
import { read, hull, legs } from '../hullglb.js';
import { POD, GEAR, LAMPS } from './plan.js';
import { PAL, extra, lit, ease } from './kit.js';

const BYTES = await read(new URL('./hull.glb', import.meta.url));

const FOLD = { gear_nose: -77, gear_port: -69, gear_starboard: -69 };            // degrees each leg swings forward about its top going up (measures POSES)
const DOORS = {                                                                // each gear door: its leg, and degrees from open to shut about z
  door_nose_port: ['gear_nose', -96], door_nose_starboard: ['gear_nose', 96],
  door_port_out: ['gear_port', -88], door_port_in: ['gear_port', 88],
  door_starboard_in: ['gear_starboard', -88], door_starboard_out: ['gear_starboard', 88],
};
const CODE = ['canopy', 'latch_port_aft', 'latch_port_fore', 'latch_starboard_aft', 'latch_starboard_fore',
  'release_door', 'release_handle', 'hatch_lid', 'cowl', 'ladder', 'chocks', 'covers'];  // nodes aboard.js and bays.js still draw
const STROBES = [1, -1].map((side) => [side * (POD.x + POD.r + 0.018), POD.y, POD.z0 + 0.45]);
const BELLY_STROBE = [0, 0.55, -1.40];                                         // under the turtle deck, below the model's strobe base
const RAD = Math.PI / 180;

// Each material name of the model (blender/measures.py PAINTS) as the page draws it.
function paints(m) {
  const more = extra(m);
  const riveted = (plain) => ({ plain, plated: { finish: 'painted', sheet: 0.6 } });   // clean enamel on small riveted sheets
  return {
    hull: riveted(m.hull),
    plate: riveted(m.plate),
    accent: riveted(m.accent),
    seam: { color: '#3A3D42', kind: 'dark' },
    dark: { color: '#2A2E34', kind: 'dark' },
    black: { color: '#16181B', kind: 'dark' },
    rubber: { color: '#1C1D1F', kind: 'dark' },
    strut: { color: '#8E949B', kind: 'metal', rough: 0.45, metal: 0.6 },
    metal: { color: '#A9AFB5', kind: 'metal', rough: 0.42 },
    bright: { color: '#D9DCE0', kind: 'metal', rough: 0.40 },
    nozzle: { color: '#6E7278', kind: 'metal', rough: 0.42 },
    heat: { color: '#7A5F4C', kind: 'metal', rough: 0.4 },
    alloy: { color: '#B8BDC2', kind: 'metal', rough: 0.4 },
    red: { color: '#C8281E', kind: 'paint', rough: 0.55 },
    glass: more.tint,
    lens: { color: '#30343A', kind: 'glass' },
    lamp_port: { color: '#FF4B3E', kind: 'lamp' },
    lamp_starboard: { color: '#52FF8A', kind: 'lamp' },
    lamp_tail: { color: '#F4F6FF', kind: 'lamp' },
  };
}

// The first mesh under a node, to hang an onBeforeRender on.
function meshOf(node) {
  let found = null;
  node.traverse((o) => {
    if (!found && o.isMesh) found = o;
  });
  return found;
}

// A lamp's glow in a group of its own that burn.js shows and hides, kept close to the lens. A
// flashing lamp's group holds a lit lens too, over the model's dark one; a steady lamp's lens is
// the model's own.
function bulb(parent, at, color, size, r = 0.028, lens = false, halo = color) {
  const group = new THREE.Group();
  parent.add(group);
  if (lens) {
    const bright = new THREE.Mesh(new THREE.SphereGeometry(r, 6, 4), lit(color));
    bright.position.set(...at);
    group.add(bright);
  }
  glow(group, halo, size, ...at, 0.55);
  return group;
}

// Builds the hull into g.
export function build(g, m) {
  const made = hull(g, BYTES, paints(m), { tile: 2.4 });                  // a wide tile: the wear a faint grain, not blotches
  for (const name of CODE) made.nodes[name]?.removeFromParent();

  // The legs: each folds in its leg() group and swings forward about its top as it goes.
  const groups = legs(made, { gear_nose: GEAR.nose.into, gear_port: [3.40, 1.10, 0.10], gear_starboard: [-3.40, 1.10, 0.10] });
  for (const [name, group] of Object.entries(groups)) {
    const node = made.nodes[name];
    const rest = node.rotation.x;
    meshOf(node).onBeforeRender = () => {
      node.rotation.x = rest + FOLD[name] * RAD * ease(1, 0.35, group.visible ? group.scale.x : 0);
    };
  }
  // The gear doors hang open on the berth and shut as their legs fold away.
  for (const [name, [legName, angle]] of Object.entries(DOORS)) {
    const node = made.nodes[name];
    const group = groups[legName];
    const rest = node.rotation.z;
    meshOf(node).onBeforeRender = () => {
      const k = group.visible ? ease(0.2, 0.6, group.scale.x) : 0;
      node.rotation.z = rest + angle * RAD * (1 - k);
    };
  }

  // The lamps' glows.
  const lamps = {};
  const size = { port: 0.26, starboard: 0.26, tail: 0.24, beacon: 0.55 };
  const halo = { port: '#E01C14', starboard: '#2FE86C', tail: LAMPS.tail.color, beacon: '#E02A1C' };
  for (const name of ['port', 'starboard']) lamps[name] = bulb(g, LAMPS[name].at, LAMPS[name].color, size[name], 0.028, false, halo[name]);
  lamps.tail = bulb(g, LAMPS.tail.at, LAMPS.tail.color, size.tail, 0.03, true, halo.tail);  // its lit lens over the model's, the stern's last 3 cm
  lamps.beacon = bulb(g, LAMPS.beacon.at, LAMPS.beacon.color, size.beacon, 0.028, true, halo.beacon);
  lamps.strobes = [...STROBES, BELLY_STROBE].map((at) => bulb(g, at, PAL.lit.white, 0.4, 0.026, true));
  const nose = made.nodes.gear_nose;
  nose.updateMatrixWorld(true);
  const at = nose.worldToLocal(new THREE.Vector3(...LAMPS.landing.at)).toArray();
  lamps.landing = bulb(nose, at, LAMPS.landing.color, 0.5, 0.032, true);
  for (const lamp of [lamps.beacon, lamps.landing, ...lamps.strobes]) lamp.visible = false;
  return { lamps };
}
