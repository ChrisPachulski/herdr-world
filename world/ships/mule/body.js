// The Mule's hull: the Blender model (hull.glb, written by blender/ beside this file), each of its
// paints drawn in the ship's own colours, with what the page lays on and moves round it: hull.js
// (marks, halos, pools, the engines' fires, the beacon, the wash), cargo.js (the pods' paint and
// cables, the hoist's latches) and stair.js (the crew stair, its shaft and the hatch). mule.js
// builds it on the berth and flight.js builds it again in the burn. Each file returns the parts it
// moves, by name; they are handed on together, with `state`, which flight.js keeps for what it
// last lit.
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { read, hull as model, legs, grounded } from '../hullglb.js';
import { LEGS } from './plan.js';
import { hullMats, PAL, POD_PAINT, lit } from './kit.js';
import * as hull from './hull.js';
import * as cargo from './cargo.js';
import * as stair from './stair.js';

const BYTES = await read(new URL('./hull.glb', import.meta.url));

const scaled = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
const finish = (hex, rough, metal) => std(hex, { rough, metal });

// A lit material kept as it is by hullglb.js: a picture (one even white) on it, so its glow stays.
function glowing(material) {
  material.map = canvasTex(4, 4, (pen) => {
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, 0, 4, 4);
  });
  return material;
}

// A paint laid in sheets of worn plate (hullglb.js, "Plating"), `color` the metal's own under it.
const plated = (plain, color, more = {}) => ({ plain, plated: { finish: 'weathered', color, sheet: 1.1, ...more } });
// A container's side: pressed steel under enamel. Its corrugations are the model's, so no sheets are laid across them.
const pressed = (plain) => plated(plain, '#' + plain.color.getHexString(), { finish: 'painted', layout: false });

// Every paint of the model, in the ship's palette (kit.js PAL, hullMats).
function paints(m, hm, throats, p2lamp) {
  const untoned = (material) => {
    material.toneMapped = false;
    return material;
  };
  const pods = {};
  for (const [key, color] of Object.entries(POD_PAINT)) {
    pods['pod_' + key] = pressed(finish(color, 0.8, 0.1));
    pods['pod_' + key + '_rib'] = pressed(finish(scaled(color, 0.6), 0.8, 0.1));
  }
  return {
    hull: plated(m.hull, '#CCC9BE'),
    plate: plated(m.plate, '#A3A098'),
    dark: m.dark,
    band: plated(m.accent, '#' + m.accent.color.getHexString(), { finish: 'painted' }),   // the same sheets as the hull it is painted on
    under: plated(glowing(std(PAL.panel, { rough: 0.7, metal: 0.05, emissive: '#3A3226', ei: 0.9 })), PAL.panel),
    glare: hm.glare,
    steel: hm.steel,
    chrome: hm.chrome,
    rubber: hm.rubber,
    soot: hm.soot,
    hazard: hm.hazard,
    bell: finish(PAL.steel, 0.45, 0.7),
    heat: finish('#6A5240', 0.5, 0.6),
    tread: finish(PAL.floor, 0.7, 0.4),
    danger: finish(PAL.danger, 0.6, 0),
    white: finish(PAL.white, 0.6, 0),
    liner: finish(PAL.wall, 0.8, 0),
    wrap: finish(PAL.wrap, 0.6, 0),
    seam: finish(scaled('#' + m.hull.color.getHexString(), 0.6), m.hull.roughness, m.hull.metalness),
    seam_plate: finish(scaled('#' + m.plate.color.getHexString(), 0.6), m.plate.roughness, m.plate.metalness),
    ...pods,
    lit_glass: std(PAL.glass, { rough: 0.1, metal: 0.4, opacity: 0.84, emissive: '#6E5636', ei: 0.9 }),
    lit_port: untoned(new THREE.MeshBasicMaterial({ color: PAL.glow })),
    lamp_work: untoned(new THREE.MeshBasicMaterial({ color: PAL.lamp })),
    lamp_amber: untoned(new THREE.MeshBasicMaterial({ color: PAL.amber })),
    lamp_red: untoned(new THREE.MeshBasicMaterial({ color: PAL.red })),
    lamp_green: untoned(new THREE.MeshBasicMaterial({ color: PAL.green })),
    lamp_p2: p2lamp,
    throat_mains: throats.mains,
    throat_centre: throats.centre,
    throat_lifts: throats.lifts,
  };
}

// The ground equipment left on the deck when the ship lifts, by its nodes' names.
const GROUND = ['ground_dolly', 'ground_cart', 'ground_marks'];

// Ground equipment stands on the deck: a node the model sinks below the ship's y = 0 (a wheel, a
// deck mark's underside) is lifted onto it, so nothing reaches under the box the ship is berthed by.
function onDeck(g, made, names) {
  g.updateMatrixWorld(true);
  const base = new THREE.Vector3().setFromMatrixPosition(g.matrixWorld).y;
  for (const name of names) {
    const node = made.nodes[name];
    if (!node) continue;
    const low = new THREE.Box3().setFromObject(node).min.y - base;
    if (low < 0) node.position.y -= low;
  }
}

export function build(g, m) {
  const hm = hullMats(m);
  const throats = { mains: basic('#2A1C12', { fog: false }), centre: basic('#2A1C12', { fog: false }), lifts: basic('#2A1C12', { fog: false }) };
  const p2lamp = lit(PAL.green);
  const made = model(g, BYTES, paints(m, hm, throats, p2lamp));
  onDeck(g, made, GROUND);
  legs(made, { leg_fp: LEGS[0].root, leg_fs: LEGS[1].root, leg_rp: LEGS[2].root, leg_rs: LEGS[3].root });
  grounded(made, GROUND);
  return {
    ...hull.build(g, hm, throats),
    ...cargo.build(g, made, p2lamp),
    ...stair.hull(g, hm),
    state: { lifts: -1, mains: -1, centre: -1, beacon: -1, sag: -1, hoist: -1 },
  };
}
