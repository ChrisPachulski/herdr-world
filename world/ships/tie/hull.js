// TIE/ln flight hull, as Blender models it: hull.glb beside this file, written by the scripts in
// blender/ (measures.py and a module a part: the ball, the pylons, the wings, the gantry and the
// arm). This file reads the model into the ship's group and paints every material by its name;
// what moves is the model's own nodes on their pivots (the lid on its hinge, the arm, its seal and
// the door in gantry.js). What stays code is what lights: the two red lamps aft that the ion power
// brightens, their glows, and the cannon bolts from the muzzles.
import { THREE, std, basic, glow } from '../../../storyboard/rig.js';
import { hull as fromModel, read } from '../hullglb.js';
import { PAL, DEFAULT_AIM, PULSE_RADIUS, muzzleFlash, pulse, posePulse, sampleVolley } from './kit.js';
import { CY, R, MUZZLES, STERN } from './plan.js';

const BYTES = await read(new URL('./hull.glb', import.meta.url));
const CENTRE = new THREE.Vector3(0, CY, 0);
const DIM = new THREE.Color('#7A1610');
const BRIGHT = new THREE.Color('#FF3A26');
const lamping = new THREE.Color();

// measures.py PAINTS (colour, roughness, metalness), the colour read as the page's own sRGB so the
// hull keeps the pale blue-grey the page has always drawn it in, and the kind of surface each is
// drawn as: worn paint, bare metal that mirrors the hall, glass, a dark well, a lamp; a fifth
// entry, where there is one, holds what else hullglb.js reads: how much of the hangar the surface
// mirrors (the wing panels near-black and matt; the viewport's glass dark and solid as today's,
// with the hall's lights in it as glints, not a sheet), or a lamp's brightness. Where the ship's
// palette has the colour (kit.js PAL), the page paints it as today's hull did: the cradles' red
// edge, the white light strips, the red lamps. lamp_stern is the ship's own lamp material, made
// each build (engines()).
const rgb = (hex) => Object.values(new THREE.Color(hex).getRGB({}, THREE.SRGBColorSpace));
const MEASURES = {
  hull: [[0.68, 0.72, 0.78], 0.50, 0.05, 'paint'],
  plate: [[0.55, 0.59, 0.66], 0.56, 0.05, 'paint'],
  seam: [[0.15, 0.18, 0.22], 0.70, 0.10, 'paint'],                        // the under-plate between plates: lit, so a bare patch reads as plate, not a hole
  metal: [[0.52, 0.55, 0.60], 0.38, 1.0, 'metal'],
  gunmetal: [[0.10, 0.13, 0.17], 0.45, 0.60, 'paint'],
  solar: [[0.016, 0.022, 0.050], 0.62, 0.20, 'paint', { mirror: 0.35 }],
  solar_rib: [[0.060, 0.070, 0.100], 0.45, 0.50, 'paint'],                // satin, so the fine ribs read as ribs in sun, not shutter slats
  glass: [rgb('#111A26'), 0.21, 0.22, 'glass', { mirror: 0.2 }],          // today's viewport glass
  dark: [[0.015, 0.017, 0.020], 0.85, 0.0, 'dark'],
  steel: [[0.19, 0.22, 0.25], 0.60, 0.40, 'paint'],
  deckplate: [[0.13, 0.15, 0.17], 0.75, 0.30, 'paint'],
  tube: [[0.30, 0.33, 0.37], 0.60, 0.20, 'paint'],
  rubber: [[0.020, 0.020, 0.022], 0.90, 0.0, 'dark'],
  warn: [rgb(PAL.warning), 0.60, 0.0, 'paint'],                           // the cradles' red edge at the deck
  bright: [[0.85, 0.86, 0.88], 0.15, 1.0, 'metal'],
  lit_strip: [rgb('#F2F0F4'), 0.30, 0.0, 'lamp', { bright: 1 }],          // white, lit: the stair's and the rooflines' strips
  lamp_red: [rgb(PAL.red), 0.30, 0.0, 'lamp', { bright: 1 }],
};
const PAINTS = Object.fromEntries(Object.entries(MEASURES).map(([name, [color, rough, metal, kind, more]]) => [name, {
  color: '#' + new THREE.Color().setRGB(...color, THREE.SRGBColorSpace).getHexString(),
  rough, metal, kind, ...more,
}]));
// The pale armour of the ball, the pylons and the wings' frames is worn plate (hullglb.js,
// "Plating"), more paint than metal so that it stays the films' pale grey and not the deck's blue;
// the wings' black cells and the berth's gantry stay as they are.
for (const name of ['hull', 'plate']) PAINTS[name] = { plain: PAINTS[name], plated: { finish: 'weathered', sheet: 0.6, tint: 1.1, metal: 0.12, mirror: 0.45, nodes: ['body', 'lid'] } };
// The viewport's lens is a solid 1 cm thick: its inner face, toward the seat, would stand in the
// pilot's view, so only the faces turned away from the ball's middle are drawn. Each geometry is
// trimmed once and shared by every hull built from it.
const TRIMMED = new WeakMap();
function outward(geometry) {
  if (TRIMMED.has(geometry)) return TRIMMED.get(geometry);
  const flat = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const position = flat.attributes.position;
  const keep = [];
  const [a, b, c, mid, normal] = [0, 0, 0, 0, 0].map(() => new THREE.Vector3());
  for (let t = 0; t < position.count; t += 3) {
    a.fromBufferAttribute(position, t);
    b.fromBufferAttribute(position, t + 1);
    c.fromBufferAttribute(position, t + 2);
    normal.subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b));
    mid.copy(a).add(b).add(c).divideScalar(3).sub(CENTRE);
    if (normal.dot(mid) > 0) keep.push(t, t + 1, t + 2);
  }
  const trimmed = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(flat.attributes)) {
    const size = attribute.itemSize;
    const out = new attribute.array.constructor(keep.length * size);
    keep.forEach((i, k) => { for (let s = 0; s < size; s += 1) out[k * size + s] = attribute.array[i * size + s]; });
    trimmed.setAttribute(name, new THREE.BufferAttribute(out, size, attribute.normalized));
  }
  flat.dispose();
  TRIMMED.set(geometry, trimmed);
  return trimmed;
}

// The whole model in g: the flying hull (body, the lid on its hinge) and the ground equipment
// (gantry with its door, arm and seal; the cradles), with the ship's lamp material for the two
// lamps aft. Gives back hullglb's { root, nodes }.
// The viewport's panes are today's glass, the ship's own (no hangar mirrored in it, which lay on the
// panes as a white sheet seen from below): dark, the hall's lamps in it as small glints.
const GLASS = std('#111A26', { rough: 0.21, metal: 0.22, flat: false });
GLASS.userData.kind = 'glass';
export function model(g, lamp = basic(DIM.getStyle(), { fog: false })) {
  const made = fromModel(g, BYTES, { ...PAINTS, lamp_stern: lamp });
  made.nodes.body.traverse((child) => {
    if (!child.isMesh || child.material.userData.kind !== 'glass') return;
    child.geometry = outward(child.geometry);
    child.material = GLASS;
  });
  return made;
}

// The two red lamps' glows, just off their lenses on the ball.
function after(g, lamp) {
  const glows = STERN.lamps.map((at) => {
    const bulb = new THREE.Vector3(...at).sub(CENTRE).normalize().multiplyScalar(R + 0.055).add(CENTRE);
    return glow(g, BRIGHT.getStyle(), 0.17, bulb.x, bulb.y, bulb.z, 0);
  });
  return { lamp, glows, level: null };
}

function cannons(g) {
  const list = MUZZLES.map((at) => {
    const bolt = pulse(g, 1);
    const from = new THREE.Vector3(...at);
    bolt.position.copy(from);
    return { bolt, from };
  });
  const reflection = MUZZLES.map(([x, y, z]) => {
    const flash = glow(g, PAL.laser, 0.42, x, y, z + 0.10, 0);
    flash.visible = false;
    return flash;
  });
  return { list, reflection };
}

// The model read into g, and the parts that move or light: the lid, the lamps aft, the bolts; and
// the model itself (made) for gantry.js to take its ground equipment from.
export function build(g) {
  const lamp = basic(DIM.getStyle(), { fog: false });
  const made = model(g, lamp);
  return { lid: made.nodes.lid, stern: after(g, lamp), bolts: cannons(g), made };
}

// The two aft lamps stay small even at full ion power.
export function engines(parts, drive = {}) {
  const stern = parts?.stern;
  if (!stern) return;
  const phase = drive.phase ?? 'docked';
  let level = 1;
  if (phase === 'docked') level = drive.zone === 'cockpit' ? 0.2 : 0;
  else if (phase === 'lift' || phase === 'land') level = 0.2 + 0.8 * (drive.flight ?? 0);
  if (level === stern.level) return;
  stern.level = level;
  stern.lamp.color.copy(lamping.copy(DIM).lerp(BRIGHT, level));
  for (const halo of stern.glows) halo.material.opacity = 0.55 * level;
}

const tail = new THREE.Vector3();
const tip = new THREE.Vector3();

export function guns(parts, age = Infinity, aim = DEFAULT_AIM) {
  const bolts = parts?.bolts;
  if (!bolts) return;
  for (const { bolt, from } of bolts.list) {
    bolt.visible = sampleVolley(from, aim, age, tail, tip) > 0;
    if (bolt.visible) posePulse(bolt, tail, tip, PULSE_RADIUS);
  }
  const flare = muzzleFlash(age);
  for (const flash of bolts.reflection) {
    flash.visible = flare > 0;
    flash.material.opacity = flare * 0.62;
  }
}
