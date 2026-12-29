// The Razor Crest's hull, outside, as The Mandalorian's first season shows it: bare, worn, dark
// metal in a dense quilt of mismatched plates, streaked and scorched, under thin yellow-ochre paint
// flaking off in diagonal stripes and chevrons on the forward body, in heavy patches round the
// side hatch and on the pylons, and in a stripe across the belly (frames 01, 04, 07, 11, 12, 20,
// 31). A broad after body on a flat keel, its lower flanks sloping out to a chine and upright
// above, flaring forward into a narrow, tall neck whose top is the canopy's dome: a big curved
// front pane and a big side pane each side in heavy frames, small panes along the top behind
// them. A flat upright nose face with a recessed panel down its middle and two small red lamps
// low on it, a cannon on a round turret mount on each cheek. Two fat, dark, banded engine drums
// riding high on thick gull-wing pylons, their intakes recessed round a fan and a hub, a ring of
// orange-white lamps round each nozzle and a white rim of light round each intake in flight. Twin
// raised tubes along the top edges from the canopy aft, a rounded slot-shaped fitting flush on the
// spine between the pylons, a cylindrical fitting on its bracket on the port quarter, the squared
// overhang over the stern doorway, five cranked, splayed landing legs on wide flat pads, and the
// side hatch in the port flank, its door dropping outward to a short treaded ramp.
//
//
// The hull itself is Blender's: hull.glb beside this file, written by the scripts in blender/
// (world/ships/blender/README.md), read here through hullglb.js and painted by its material names
// in the ship's own colours, its ochre livery modelled on the skin. This file keeps what moves and
// what burns: the side hatch and its sliding leaf, the five legs folding into their wells, the
// wells' doors, the fits, the exhaust's glows and lamps, and the nose's red lamps' halo.
// Every measurement is plan.js's. The stern ramp and its rams are ramp.js's (ramp.outside, which
// the entry adds); the model leaves the stern doorway open for them.
import { THREE, basic, glow, canvasTex } from '../../../storyboard/rig.js';
import { read, hull, copied, legs as gearOf } from '../hullglb.js';
import { NOSE, ENGINE, LEGS, HATCH } from './plan.js';
import { HULL, LAMPS, hash } from './kit.js';
import { wornSkin } from './skin.js';

const TAU = Math.PI * 2;
const clamp = (k) => Math.min(1, Math.max(0, k));
const ease = (k) => clamp(k) * clamp(k) * (3 - 2 * clamp(k));

const BYTES = await read(new URL('./hull.glb', import.meta.url));

// The ochre as it reads over the bare metal: HULL.yellow thinned over the plating, dull, not a coat.
const OCHRE = '#8F805A';

// The worn skins laid over the paints (skin.js): each paint's hex, its seed, and how its tile is
// drawn. The ochre's skin is the bare plating with the ochre flaking over it; the drums' soot aft.
const SKINS = {
  hull: [HULL.hull, 11, {}],
  plate: [HULL.plate, 23, {}],
  plate2: ['#837F77', 37, {}],
  plate3: ['#646866', 41, {}],
  ochre: [OCHRE, 53, { ochre: true, metres: 3 }],
  drum: ['#6E6E69', 67, { metres: 3, soot: 0.3 }],
  drum2: ['#62635F', 71, { metres: 3, soot: 0.2 }],
};


// How far the side hatch's door turns, down: hinged on its sill, its top swung out and down
// until the lip of the leaf slid out of it rests on the deck HATCH.reach out from the flank.
const DROP = HATCH.drop;
const SLIDE = HATCH.high - 0.055;

// The legs' nodes in the model, in LEGS's order, and the nodes of their pads and skis.
const GEAR = ['gear_nose', 'gear_port_mid', 'gear_star_mid', 'gear_port_aft', 'gear_star_aft'];

// The canopy's glass: half see-through, a faint glaze and specks; the ice fit's frosted over.
function paneFinish(pen, w, h, ice = false) {
  const glaze = pen.createLinearGradient(0, 0, w * 0.8, h);
  glaze.addColorStop(0, ice ? '#C2D8DC' : '#617174');
  glaze.addColorStop(0.38, ice ? '#697D85' : '#242D2F');
  glaze.addColorStop(0.68, ice ? '#798F96' : '#424D50');
  glaze.addColorStop(1, '#1D2328');
  pen.fillStyle = glaze;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < (ice ? 860 : 130); k += 1) {
    const x = hash(k * 25.1) * w;
    const y = hash(k * 17.2) * h;
    const r = 0.5 + hash(k * 2.2) ** 2 * (ice ? 20 : 8);
    pen.fillStyle = ice ? 'rgba(215, 231, 232, 0.34)' : 'rgba(190, 204, 194, 0.12)';
    pen.beginPath();
    pen.ellipse(x, y, r, r * 0.25, -0.52, 0, TAU);
    pen.fill();
  }
}

// The exhaust's glows behind each nozzle (they also set the hull's half width in sizes.json).
function exhaust(g, x, glows) {
  const { y } = ENGINE;
  const made = [
    [LAMPS.halo, 8.0, 3.536, ENGINE.exit - 0.12, 0.42],
    [LAMPS.ring, 3.2, 2.176, ENGINE.exit - 0.04, 0.48],
    [LAMPS.core, 1.56, 1.061, ENGINE.exit + 0.55, 0.9],
  ];
  for (const [color, width, height, z, rest] of made) {
    const sprite = glow(g, color, width, x, y, z, rest);
    sprite.scale.y = height;
    sprite.userData.rest = rest;
    glows.push(sprite);
  }
}

// A leg's group from hullglb, moved onto the leg's root so it turns about it: swung out and up
// (about z for the side legs, about x for the nose's) and shrunk into its well, lifted so no
// part of it sweeps below where it stood, gone once it is in.
function folding(group, node, root) {
  group.position.set(...root);
  node.position.sub(new THREE.Vector3(...root));
  const side = Math.sign(root[0]);
  const sweep = new Map();
  group.updateWorldMatrix(true, true);
  const into = group.matrixWorld.clone().invert();
  const at = new THREE.Vector3();
  group.traverse((child) => {
    if (!child.isMesh) return;
    const xyz = child.geometry.attributes.position;
    const local = into.clone().multiply(child.matrixWorld);
    for (let i = 0; i < xyz.count; i += 1) {
      at.fromBufferAttribute(xyz, i).applyMatrix4(local);
      const along = Math.round((side ? side * at.x : at.z) * 50) / 50;
      sweep.set(along, Math.min(sweep.get(along) ?? Infinity, at.y));
    }
  });
  group.userData.gear.fold = (up) => {
    const swing = up * Math.PI * 0.42;
    const shrink = Math.max(0.001, 1 - ease((up - 0.1) / 0.9));
    if (side) group.rotation.z = side * swing;
    else group.rotation.x = -swing;
    group.visible = up < 0.995;
    group.scale.setScalar(shrink);
    const [sin, cos] = [Math.sin(swing) * shrink, Math.cos(swing) * shrink];
    let low = 0;
    for (const [arm, height] of sweep) low = Math.min(low, arm * sin + height * cos);
    group.position.y = up > 0 ? Math.max(root[1], -low) : root[1];
  };
}

// The lowest point of `part` in the ship's coordinates (g's), whatever its visibility.
function lowest(g, part) {
  g.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(part, true);
  return box.applyMatrix4(g.matrixWorld.clone().invert()).min.y;
}

// Lifts or drops `node` so the underside of `foot` (in it) stands on the deck, y = 0.
function settle(g, node, foot) {
  if (!node || !foot) return;
  node.position.y -= lowest(g, foot);
}

// How far the leaf slides out of the dropped door so its lip rests on the deck: SLIDE, then
// corrected along the slide by what the model's leaf and sill put the toe off the deck.
function reach(g, hatch, leaf) {
  const [turn, rest] = [hatch.rotation.z, leaf.position.y];
  const toe = (slide) => {
    hatch.rotation.z = -DROP;
    leaf.position.y = rest + slide;
    return lowest(g, leaf);
  };
  const [a, b] = [toe(SLIDE), toe(SLIDE + 0.1)];
  hatch.rotation.z = turn;
  leaf.position.y = rest;
  return Math.abs(b - a) < 1e-6 ? SLIDE : SLIDE - a * 0.1 / (b - a);
}

///////////////
// The hull
///////////////

export function build(g, m) {
  const pane = canvasTex(384, 256, (pen, w, h) => paneFinish(pen, w, h));
  const glass = new THREE.MeshPhysicalMaterial({
    map: pane, color: '#56605F', roughness: 0.3, metalness: 0.05,
    emissive: '#9CA8AD', emissiveMap: pane, emissiveIntensity: 0.02,
    clearcoat: 0.4, clearcoatRoughness: 0.3, transparent: true, opacity: 0.3, depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ice = glass.clone();
  ice.map = canvasTex(384, 256, (pen, w, h) => paneFinish(pen, w, h, true));
  ice.emissiveMap = ice.map;
  ice.roughness = 0.68;
  ice.clearcoat = 0.23;
  ice.opacity = 0.87;
  const lit = {
    core: basic(LAMPS.core, { fog: false, opacity: 0, depthWrite: false }),
    ring: basic(LAMPS.ring, { fog: false }),
    rim: basic(LAMPS.rim, { fog: false, opacity: 0, depthWrite: false }),
  };
  const coat = (color, rough = 0.55, metal = 0.45, extra = {}) => ({ color, rough, metal, kind: 'paint', ...extra });
  // Bare steel in riveted sheets, each shining as it was rolled (hullglb.js, "Plating"); the drums'
  // sheets go round them. Where it is not laid the worn skins below are.
  const steel = (plain, color, more = {}) => ({ plain, plated: { finish: 'polished', color, sheet: 0.95, ...more } });
  const round = { from: 'round', about: [-1, 1].map((side) => [side * ENGINE.x, ENGINE.y, 1.7]) };
  const made = hull(g, BYTES, {
    hull: steel(coat(HULL.hull, 0.5, 0.45), '#A9A9A4'),       // plain, the ship's paint, m.hull's colour
    plate: steel(coat(HULL.plate, 0.55, 0.45), '#9A9A95'),
    plate2: steel(coat('#837F77', 0.5, 0.45), '#B9B6AE'),     // the quilt's lighter, fresher plates
    plate3: steel(coat('#646866', 0.56, 0.45), '#8B908E'),    // and its darker, tarnished ones
    seam: coat('#474744', 0.7, 0.3),
    ochre: { plain: coat(OCHRE, 0.78, 0.1, { tile: 0.5 }), plated: { finish: 'painted', map: false, sheet: 0.95 } },  // thin and dull; its flaking is the sheets' own ragged outlines
    frame: coat('#45443F', 0.58, 0.45),
    sash: coat('#555853', 0.62, 0.5),
    trim: coat('#363532', 0.55, 0.45),
    tube: coat('#4E4D49', 0.5, 0.45),
    inner: coat('#5C5A52', 0.72, 0.45),            // the cockpit seen through the glass
    den: { color: '#151717', kind: 'dark' },
    dark: m.dark,
    soot: coat(HULL.scorch, 0.95, 0.1),
    glass,
    drum: steel(coat('#62625E', 0.45, 0.3), '#8E8E8A', round),
    drum2: steel(coat('#555754', 0.48, 0.3), '#7C7D7A', round),
    band: { color: '#A3A099', rough: 0.34, kind: 'metal' },  // the hoops: bright bare metal, worn by the grip
    throat: { color: '#141516', kind: 'dark' },
    fan: coat('#2C2D2F', 0.6, 0.4),
    hub: coat('#3B3A37', 0.55, 0.55),
    chrome: { color: '#B9BCBE', rough: 0.25, kind: 'metal' },
    tread: coat('#3E3F3D', 0.8, 0.45),
    closure: coat('#666A65', 0.64, 0.43),
    lamp_nose: { color: LAMPS.nose, kind: 'lamp' },
    lamp_ring: lit.ring,
    lit_rim: lit.rim,
    lit_core: lit.core,
  }, { wear: 'clean', tile: 0.8 });
  const { nodes } = made;

  // Every mesh by its material's name, and the side hatch's own.
  const byName = {};
  made.root.traverse((child) => {
    if (!child.isMesh) return;
    child.userData.paint = child.userData.surface.paint;
    (byName[child.userData.paint] ??= []).push(child);
  });
  const within = (node, mesh) => {
    for (let at = mesh; at; at = at.parent) if (at === node) return true;
    return false;
  };
  const leaf = nodes.side_leaf;
  const hatchMeshes = (byName.hull ?? []).filter((mesh) => within(nodes.side_hatch, mesh) && !within(leaf, mesh));
  const skins = (byName.hull ?? []).filter((mesh) => !hatchMeshes.includes(mesh));
  if (skins[0]) skins[0].name = 'razorcrest-hull-skin';
  if (hatchMeshes[0]) hatchMeshes[0].name = 'razorcrest-side-hatch-skin';
  if (byName.glass?.[0]) byName.glass[0].name = 'razorcrest-hull-glass';

  // The worn skins on the paints that wore them: plating, streaks, stains, the ochre flaking. Of
  // these the steel sheets keep the ochre's alone, which is the ship's livery, and lit by nothing.
  for (const [name, [hex, seed, how]] of Object.entries(SKINS)) {
    for (const mesh of byName[name] ?? []) {
      if (!mesh.material.userData.plated) wornSkin(mesh.material, hex, seed, how);
      else if (name === 'ochre') wornSkin(mesh.material, hex, seed, { ...how, glow: 0 });
    }
  }

  // The exhaust's glows; the nose's red lamps' halo.
  const glows = [];
  for (const side of [-1, 1]) exhaust(g, side * ENGINE.x, glows);
  for (const [x, y] of NOSE.lamps) glow(g, LAMPS.nose, 0.12, x, y, NOSE.z - NOSE.panel.deep + 0.09, 0.08);

  // The landing legs, each folding into its well; the wells' doors shut over them with the gear up.
  const groups = gearOf(made, Object.fromEntries(GEAR.map((name, k) => [name, LEGS[k].root])));
  const legs = GEAR.map((name, k) => {
    const group = groups[name];
    const tag = name.slice(5);
    group.userData.footPad = nodes['pad_' + tag];
    group.userData.ski = nodes['ski_' + tag];
    group.userData.ski.visible = false;
    settle(g, nodes[name], nodes['pad_' + tag]);
    settle(g, nodes['ski_' + tag], nodes['ski_' + tag]);
    folding(group, nodes[name], LEGS[k].root);
    return group;
  });
  const doors = nodes.well_doors;
  if (doors) doors.visible = false;
  const foldNose = legs[0].userData.gear.fold;
  legs[0].userData.gear.fold = (up) => {
    foldNose(up);
    if (doors) doors.visible = up >= 0.92;
  };

  // The side hatch's door on its sill, and the leaf that slides out of it.
  const hatch = nodes.side_hatch;
  hatch.name = 'razorcrest-side-hatch';
  hatch.userData.leaf = leaf;
  leaf.userData.rest = leaf.position.y;
  hatch.userData.slide = reach(g, hatch, leaf);

  // The fits: the ice fit's skis and frosted glass, the repaired fit's patchwork of fresher and
  // darker plates (the skin's and the two odd plates' tones shifted, made the first time it is worn).
  const tones = { hull: 0.06, plate2: 0.14, plate3: -0.12 };
  const worn = {};
  const patched = {};
  const patch = (name) => {
    const meshes = name === 'hull' ? [...skins, ...hatchMeshes] : byName[name] ?? [];
    if (!meshes.length) return [];
    worn[name] ??= meshes[0].material;
    if (!patched[name]) {
      patched[name] = copied(worn[name]);
      patched[name].color.offsetHSL(0.01, -0.03, 0).multiplyScalar(1 + tones[name] * 0.6);
    }
    return meshes;
  };
  function setFit(fit) {
    const frozen = fit === 'ice';
    for (const { userData } of legs) {
      userData.ski.visible = frozen;
      userData.footPad.visible = !frozen;
    }
    for (const pane of byName.glass ?? []) pane.material = frozen ? ice : glass;
    for (const name of Object.keys(tones)) {
      for (const mesh of patch(name)) mesh.material = fit === 'repaired' ? patched[name] : worn[name];
    }
  }
  const parts = { glows, legs, hatch, setFit, exhaust: lit };
  burn(parts, 0);
  return parts;
}

///////////////
// What moves
///////////////

const RING = new THREE.Color(LAMPS.ring);

// How bright the engines burn, 0 cold to 1 full: the exhaust's core and glows and the lamps round
// the nozzles. The intake rims follow the flight setting, with thrust used during the hangar sortie.
export function burn(parts, level, flight) {
  const thrust = clamp(level);
  const up = clamp(flight ?? thrust);
  const heat = thrust * (0.12 + 0.88 * thrust);
  for (const made of parts?.glows ?? []) {
    made.material.opacity = made.userData.rest * heat * heat;
    made.visible = made.material.opacity > 0.001;
  }
  const lit = parts?.exhaust;
  if (!lit) return;
  lit.core.opacity = heat;
  lit.core.visible = heat > 0.002;
  lit.ring.color.copy(RING).multiplyScalar(0.012 + 0.988 * heat ** 1.5);
  lit.rim.opacity = up * Math.sqrt(thrust) * 0.96;
  lit.rim.visible = lit.rim.opacity > 0.002;
}

// The side hatch `open`, 0 shut to 1 down: its door turns out and down about its sill until its
// lip rests on the deck.
export function sideHatch(parts, open) {
  if (!parts?.hatch) return;
  const k = clamp(open ?? 0);
  parts.hatch.rotation.z = -DROP * k;
  const leaf = parts.hatch.userData.leaf;
  if (leaf) leaf.position.y = (leaf.userData.rest ?? 0) + (parts.hatch.userData.slide ?? SLIDE) * ease((k - 0.2) / 0.8);
}
