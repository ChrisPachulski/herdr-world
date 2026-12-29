// The Halo's hull as Blender models it (blender/ beside this file writes hull.glb): read here
// through hullglb.js and painted by name in today's worked skins, the spine's drawn livery and the
// ring's drawings laid back on the new skin by working each drawing's uv out from the vertices.
// Built first, so the parts after it (boarding, hull, ring, engines, canopy) find the model's own
// nodes: the canopy's and the bay door's hinges, the vanes and the landing legs.
import { THREE, canvasTex } from '../../../storyboard/rig.js';
import { read, hull, legs } from '../hullglb.js';
import { surfaces, lit } from './kit.js';
import { NAV, SPOKES, PODS, RING, AXIS, MAIN, RING_ENGINES, LANDING_LAMPS, round } from './plan.js';
import { spinePaint, spineUV, LENS, BEACON, LAMP_WAY } from './hull.js';
import { ringFinishes, ringUV, podUV } from './ring.js';
import { glowing, engineFinishes } from './engines.js';

const BYTES = await read(new URL('./hull.glb', import.meta.url));
const VANES = ['vane_top', 'vane_port', 'vane_bottom', 'vane_starboard'];  // in the order of SPOKES.angles
const FOLD = { gear_nose: [0, 5.65, 5.20], gear_port: [3.91, 3.94, -3.40], gear_starboard: [-3.91, 3.94, -3.40] };

let glass = null;
// The canopy's glazing, see-through as today's: kept by canopy.js as canopyShell.glazing.
function glazing() {
  if (glass) return glass;
  glass = surfaces().glazing.clone();
  glass.depthWrite = false;
  return glass;
}

// How each paint name of measures.py is drawn: the ship's own surfaces, the drawn skins where
// today's hull wears one, the lamps lit and untoned.
function paints() {
  const mats = surfaces();
  const look = ringFinishes();
  const burn = glowing();
  const motor = engineFinishes();
  const lens = lit(LENS).clone();                   // the landing lamps' lenses lit from either face
  lens.side = THREE.DoubleSide;
  return {
    spine: spinePaint(),
    hull: mats.hull,
    plate: mats.plate,
    seam: seamPaint(),
    dark: mats.dark,
    graphite: mats.graphite,
    ring_outer: look.outer,
    ring_inner: look.inner,
    ring_lip: look.lip,
    alloy: look.strut,
    alloy_seam: mats.steel,
    pod: look.pod,
    accent: mats.accent,
    steel: mats.steel,
    heat: mats.heat,
    ceramic: faceFinish(motor),
    bell: motor.bell,
    nacelle: motor.nacelle,
    face: faceFinish(motor),
    channel: burn.face,
    bell_inside: burn.throat,
    gear: mats.gear,
    chrome: mats.chrome,
    tyre: mats.tyre,
    shoe: look.shoe,
    red: mats.red,
    yellow: mats.yellow,
    tub: mats.tub,
    quilt: mats.cushion,
    glass: glazing(),
    lamp_landing: lens,
    lamp_beacon: lit(BEACON),
    lamp_port: lit(NAV.red),
    lamp_starboard: lit(NAV.green),
    other: mats.hull,
  };
}

// The large skins plated (hullglb.js, "Plating"), each under its own drawing: gloss enamel on the
// spine and the pods, whose sheets go round them, and satin metal on the ring and its struts. The
// chromed lip, the engines, the legs and the fittings stay as they are.
const about = (list, r) => ({ from: 'round', about: list.map(([x, y]) => [x, y, r]) });
const PODS_AT = SPOKES.angles.map((a) => round(a, PODS.r, 0));
const ENAMEL = { finish: 'painted', rough: 0.42, mirror: 0.75, sheet: 0.85, ...about([[0, AXIS]], 0.7) };
const SATIN = { finish: 'polished', rough: 0.5, metal: 0.6, mirror: 0.6, tint: 0.7, sheet: 1.1 };
const PLATED = {
  spine: ENAMEL,
  seam: { ...ENAMEL, tint: 0.74 },
  hull: { finish: 'painted', rough: 0.42, mirror: 0.75, sheet: 0.6 },
  pod: { ...ENAMEL, sheet: 0.5, ...about(PODS_AT, PODS.rad) },
  ring_outer: { ...SATIN, ...about([[0, AXIS]], RING.r) },
  ring_inner: { ...SATIN, ...about([[0, AXIS]], RING.r) },
  alloy: { ...SATIN, sheet: 0.9 },
};
const plated = (paint) => ({
  ...paint,
  ...Object.fromEntries(Object.entries(PLATED).map(([name, how]) => [name, { plain: paint[name], plated: paint[name].map ? { map: paint[name].map, ...how } : how }])),
});

// The meshes drawn in one material.
function painted(root, material) {
  const found = [];
  root.traverse((child) => {
    if (child.isMesh && child.material === material) found.push(child);
  });
  return found;
}

// Lays a drawing's uv on every mesh in a material, once for the geometry the clones share.
function relay(root, material, how) {
  for (const mesh of painted(root, material)) {
    const { geometry } = mesh;
    if (geometry.userData.relaid) continue;
    if (!geometry.attributes.uv) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
    how(geometry, mesh);
    geometry.attributes.uv.needsUpdate = true;
    geometry.userData.relaid = true;
  }
}

let seamed = null;
// The seams in the spine's own drawing a shade down (the plate grey over the white, as its ratio
// to the hull's white), so a seam over drawn dark livery reads darker than it and not as a pale
// line; the pods' seams, off the spine, are carved out into the plate grey (outside()).
const SEAM_TONE = [0.885, 0.896, 0.910];
function seamPaint() {
  if (seamed) return seamed;
  seamed = spinePaint().clone();
  seamed.color = new THREE.Color().setRGB(...SEAM_TONE, THREE.SRGBColorSpace);
  seamed.emissive = seamed.emissive.clone().multiply(seamed.color);
  return seamed;
}

// The landing lamps' lenses and bezels where the skin is. Where the model's skin stands ahead of a
// lamp's lens along its axis (the lamp sunk under it, seen as a dim sliver), lens and bezel come out
// to it: the bezel's lip just proud of the skin, the lens flush in the lip, as today's lamps burn
// on the skin. Where the skin is behind the lens nothing moves. Gives each lens face's middle.
const LAMP = { face: 0.006, lip: 0.018, proud: 0.010, flush: 0.002, reach: 0.085, rim: 0.05 };
function raiseLamps(g, made, paint) {
  const skins = painted(made.root, paint.spine);
  const lenses = painted(made.root, paint.lamp_landing);
  const bezels = painted(made.root, drawn(made.root, surfaces().graphite));
  const toWorld = g.matrixWorld;
  const toShip = toWorld.clone().invert();
  return LANDING_LAMPS.map(([x, y, z]) => {
    const way = LAMP_WAY(x);
    const centre = new THREE.Vector3(x, y + 0.02, z).applyMatrix4(toWorld);
    const axis = way.clone().transformDirection(toWorld);
    const across = new THREE.Vector3(0, 0, 1).cross(axis).normalize();
    const up = axis.clone().cross(across).normalize();
    const stands = [];                                        // how far along the axis the skin stands, at the lens's middle and rim
    for (const off of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const from = centre.clone().addScaledVector(across, off[0] * LAMP.rim).addScaledVector(up, off[1] * LAMP.rim).addScaledVector(axis, 0.5);
      const [hit] = new THREE.Raycaster(from, axis.clone().negate(), 0, 0.6).intersectObjects(skins, false);
      if (hit) stands.push(0.5 - hit.distance);
    }
    const skin = stands.length ? stands.reduce((a, b) => a + b) / stands.length : -Infinity;  // the skin leans across the lens: its mean, so the bezel's back stays buried all round
    const sunk = skin > LAMP.face;
    const lift = sunk ? skin + LAMP.proud - LAMP.lip : 0;     // the bezel's move
    const lensLift = sunk ? lift + LAMP.lip - LAMP.flush - LAMP.face : 0;
    if (sunk) {
      for (const [meshes, by] of [[bezels, lift], [lenses, lensLift]]) for (const mesh of meshes) nudge(mesh, centre, axis, by);
    }
    return centre.addScaledVector(axis, LAMP.face + lensLift).applyMatrix4(toShip);
  });
}

// Moves the vertices of a mesh within LAMP.reach of `centre` (in the world) by `by` along `axis`.
function nudge(mesh, centre, axis, by) {
  const p = mesh.geometry.attributes.position;
  const back = mesh.matrixWorld.clone().invert();
  const v = new THREE.Vector3();
  let moved = 0;
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
    if (v.distanceTo(centre) > LAMP.reach) continue;
    v.addScaledVector(axis, by).applyMatrix4(back);
    p.setXYZ(i, v.x, v.y, v.z);
    moved += 1;
  }
  if (!moved) return;
  p.needsUpdate = true;
  mesh.geometry.computeBoundingBox();
  mesh.geometry.computeBoundingSphere();
}

let faced = null;
// The ring engines' faces in today's drawing (engines.js faceSkin): a skin of its own over the
// rim and the ceramic rings, the channel between them left to glow.
function faceFinish(motor) {
  faced ??= new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: motor.face, roughness: 0.6, metalness: 0.3 });
  return faced;
}

// Tiles a picture so a uv past its edge repeats it.
function tiled(material) {
  material.map.wrapS = THREE.RepeatWrapping;
  material.map.wrapT = THREE.RepeatWrapping;
  material.map.needsUpdate = true;
}

// Splits a geometry into loose triangles in place, so a uv can differ either side of a seam.
function loose(geometry) {
  if (!geometry.index) return;
  const flat = geometry.toNonIndexed();
  for (const name of Object.keys(flat.attributes)) geometry.setAttribute(name, flat.attributes[name]);
  geometry.setIndex(null);
}

// Where a triangle's u runs across the drawing's ends (round a revolved part), its low corners
// go one turn on, so the face shows the strip between them and not the whole drawing squeezed.
function wrapU(geometry) {
  const uv = geometry.attributes.uv;
  for (let t = 0; t < uv.count; t += 3) {
    const us = [0, 1, 2].map((k) => uv.getX(t + k));
    if (Math.max(...us) - Math.min(...us) < 0.5) continue;
    for (let k = 0; k < 3; k += 1) if (us[k] < 0.5) uv.setX(t + k, us[k] + 1);
  }
}

// What hullglb.js made of a plain paint of the ship's (it draws each in its own new material, in
// the paint's colour): found on the model's meshes by that colour.
function drawn(root, source) {
  let found = null;
  root.traverse((child) => {
    if (!found && child.isMesh && !child.material.isMeshBasicMaterial && child.material.color?.getHex() === source.color.getHex()) found = child.material;
  });
  return found ?? source;
}

// Moves the triangles of every mesh in `material` that `pick` gives another material to (from
// their middle in the hull's coordinates) into a mesh of that material beside it, its uv laid by
// `how`: how a part merged into a shared paint (the nacelles in the steel, the bell's skin in the
// heat tint) takes its own drawing.
function carve(root, material, pick, how) {
  for (const mesh of painted(root, material)) {
    const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const p = source.attributes.position;
    const groups = new Map();
    for (let t = 0; t < p.count; t += 3) {
      const mid = [0, 1, 2].map((c) => (p.getComponent(t, c) + p.getComponent(t + 1, c) + p.getComponent(t + 2, c)) / 3);
      const to = pick(...mid) ?? material;
      if (!groups.has(to)) groups.set(to, []);
      groups.get(to).push(t);
    }
    if (groups.size === 1 && groups.has(material)) continue;
    for (const [to, starts] of groups) {
      const geometry = new THREE.BufferGeometry();
      for (const [name, attr] of Object.entries(source.attributes)) {
        const size = attr.itemSize;
        const out = new Float32Array(starts.length * 3 * size);
        const read = [attr.getX, attr.getY, attr.getZ, attr.getW].map((get) => get.bind(attr));  // interleaved or quantized alike
        starts.forEach((t, n) => {
          for (let v = 0; v < 3; v += 1) for (let c = 0; c < size; c += 1) out[(n * 3 + v) * size + c] = read[c](t + v);
        });
        geometry.setAttribute(name, new THREE.BufferAttribute(out, size));
      }
      if (to === material) {
        mesh.geometry = geometry;
        continue;
      }
      if (!geometry.attributes.uv) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(starts.length * 6), 2));
      how(geometry, to);
      wrapU(geometry);
      const part = new THREE.Mesh(geometry, to);
      part.position.copy(mesh.position);
      part.quaternion.copy(mesh.quaternion);
      part.scale.copy(mesh.scale);
      part.castShadow = mesh.castShadow;
      part.receiveShadow = mesh.receiveShadow;
      mesh.parent.add(part);
    }
  }
}

// Round an axis through [cx, cy] parallel to the spine's: the share of a turn and the radius.
const turn = (x, y, cx, cy) => [((Math.atan2(x - cx, y - cy) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI), Math.hypot(x - cx, y - cy)];
const clamp01 = (k) => Math.min(1, Math.max(0, k));
const ENGINES = RING_ENGINES.angles.map((a) => round(a, RING_ENGINES.at, 0));
// The ring engine a point is nearest, and how far it is off that engine's axis.
function nearest(x, y) {
  return ENGINES.map(([cx, cy]) => [cx, cy, Math.hypot(x - cx, y - cy)]).reduce((a, b) => (b[2] < a[2] ? b : a));
}
const PIPES = MAIN.pipes;
const SPINE_REACH = 1.2;                                       // metres off the spine's axis a seam is still the spine's (the pods' are far out on the ring)
const FACE = { rim: 0.515, rimIn: 0.43, at: -5.24 };  // the face's outer radius and the rim's foot; aft of `at` is the face
const BELL = { hoop: -6.93, lip: -7.60, throat: -6.56, mouth: -7.57, r0: 0.31, r1: 0.668 };  // engines.py: the skin's hoop and lip, the inside wall's ends

// The face's drawing is one strip from the rim (top) to the centre (bottom), FACE_BANDS of
// engines.js: the rim in the top 0.30, the outer ceramic ring 0.30 to 0.40, the inner 0.52 to 0.62.
function faceUV(geometry) {
  const p = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i += 1) {
    const [cx, cy] = nearest(p.getX(i), p.getY(i));
    const [u, r] = turn(p.getX(i), p.getY(i), cx, cy);
    let share = 0.30 * clamp01((FACE.rim - r) / (FACE.rim - FACE.rimIn));
    if (r < 0.445 && r >= 0.35) share = 0.30 + 0.10 * clamp01((0.443 - r) / 0.048);
    else if (r < 0.35) share = 0.52 + 0.10 * clamp01((0.315 - r) / 0.067);
    uv.setXY(i, u, 1 - share);
  }
}

// A nacelle's drawing: u round its axis, v from its blunt nose (1) to the rim of its face (0).
function nacelleUV(geometry) {
  const p = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i += 1) {
    const [cx, cy] = nearest(p.getX(i), p.getY(i));
    const [u] = turn(p.getX(i), p.getY(i), cx, cy);
    uv.setXY(i, u, clamp01((p.getZ(i) - RING_ENGINES.face) / (RING_ENGINES.face - (-4.06)) * -1));
  }
}

// The bell's outside: u round, v from 1 at the hoop to 0.08 at the lip (today's spin of it); the
// lip rolled over inside wears the orange-red band under 0.08.
function bellUV(geometry) {
  const p = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const [u, r] = turn(x, y, 0, AXIS);
    const wall = BELL.r0 + (BELL.r1 - BELL.r0) * clamp01((BELL.throat - z) / (BELL.throat - BELL.mouth));
    const inside = r < wall + 0.03;                // the rolled lip's inner face
    uv.setXY(i, u, inside ? 0.04 : 1 - 0.92 * clamp01((BELL.hoop - z) / (BELL.hoop - BELL.lip)));
  }
}

// The bell's fluted inside: u round, v from the lip (1) to the throat (0).
function flutedUV(geometry) {
  const p = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i += 1) {
    const [u] = turn(p.getX(i), p.getY(i), 0, AXIS);
    uv.setXY(i, u, clamp01((BELL.throat - p.getZ(i)) / (BELL.throat - BELL.mouth)));
  }
}

// The brushed alloy of the spokes, collar, pylons and vanes, a tile a metre across: u out along
// the radius, v along the axis and round it.
function strutUV(geometry) {
  const p = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const [k, r] = turn(x, y, 0, AXIS);
    uv.setXY(i, r, z + k * 2);
  }
}

// A skid shoe's scored steel: u along its 1.9 m from the toe, v round its section.
const SHOE = { z: -3.40, long: 1.9 };
function shoeUV(geometry) {
  const p = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    uv.setXY(i, clamp01((SHOE.z + SHOE.long / 2 - z) / SHOE.long), (Math.abs(x) + y) * 3);
  }
}

export function outside(g) {
  const paint = paints();
  const made = hull(g, BYTES, plated(paint));
  made.root.traverse((child) => {                   // where a skin is plated, the plated paint is the one drawn on from here
    if (child.isMesh && child.material.userData.plated) paint[child.userData.surface.paint] = child.material;
  });
  g.updateMatrixWorld(true);
  // The drawings laid back on the skins, their uv worked out from where each vertex stands in the
  // hull's coordinates (every node but the moving ones stands unturned on the body).
  relay(made.root, paint.spine, spineUV);
  carve(made.root, paint.seam, (x, y) => (Math.hypot(x, y - AXIS) > SPINE_REACH ? surfaces().plate : null), () => {});
  relay(made.root, paint.seam, spineUV);
  for (const skin of [paint.ring_outer, paint.ring_inner, paint.ring_lip]) relay(made.root, skin, ringUV);
  relay(made.root, paint.pod, podUV);
  // The engines in today's drawn skins: the nacelles carved out of the steel and the bell's skin
  // out of the heat tint until the model gives them paints of their own, the faces over the rim
  // and the ceramic rings, the bell's fluted inside; the struts brushed and the shoes scored.
  for (const material of [paint.alloy, paint.shoe, paint.face, paint.bell, paint.nacelle, paint.bell_inside]) tiled(material);
  carve(made.root, drawn(made.root, paint.steel), (x, y, z) => {
    const [, , d] = nearest(x, y);
    if (d > 0.565 || z > -4.0 || z < -5.42) return null;
    return z > FACE.at ? paint.nacelle : paint.face;
  }, (geometry, to) => (to === paint.nacelle ? nacelleUV(geometry) : faceUV(geometry)));
  carve(made.root, drawn(made.root, paint.heat), (x, y) => (PIPES.some(([px, py]) => Math.hypot(x - px, y - py) < 0.14) ? null : paint.bell), bellUV);
  const engineRelay = (how) => (geometry) => {
    loose(geometry);
    how(geometry);
    wrapU(geometry);
  };
  relay(made.root, paint.face, engineRelay(faceUV));
  relay(made.root, paint.bell, engineRelay(bellUV));
  relay(made.root, paint.nacelle, engineRelay(nacelleUV));
  relay(made.root, paint.bell_inside, engineRelay(flutedUV));
  relay(made.root, paint.alloy, strutUV);
  relay(made.root, paint.shoe, shoeUV);
  for (const mesh of painted(made.root, paint.glass)) mesh.renderOrder = 1;
  // The landing legs fold up into the hull as the ship lifts.
  const gear = legs(made, FOLD);
  gear.gear_nose.name = 'halo-nose-leg';
  made.nodes.gear_nose.name = 'halo-nose-strut';
  // The vanes: each node hung in a frame turned so +y is out along its radius, as ring.js trims them.
  const vanes = VANES.map((name, i) => {
    const node = made.nodes[name];
    const pivot = new THREE.Group();
    pivot.position.copy(node.position);
    pivot.rotation.z = -SPOKES.angles[i];
    node.parent.add(pivot);
    const trim = new THREE.Group();
    trim.name = 'halo-vane';
    pivot.add(trim);
    pivot.updateMatrixWorld(true);
    trim.attach(node);
    return trim;
  });
  const lampFaces = raiseLamps(g, made, paint);
  const [spine] = painted(made.root, paint.spine);
  const [ring] = painted(made.root, paint.ring_outer);
  return { made, canopy: made.nodes.canopy, bay: made.nodes.bay_door, spine, ring, vanes, glazing: paint.glass, lampFaces };
}
