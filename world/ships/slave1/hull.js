// Slave I at rest lies on its engine plate, with the broad crown toward +z.
// The hull is modelled in Blender (blender/ beside this file writes hull.glb) and read here with
// hullglb.js, each of its materials painted by name in the livery flown: the chipped paint of
// kit.js hullSkins(), the lamps unlit, the canopy the see-through pane below. What is built here
// in code is what the glass shows behind it: the two seats, their tubes and harnesses, the red
// display and the roof lamps, posed through the swing.
import { THREE, canvasTex, cyl, sign, std } from '../../../storyboard/rig.js';
import { read, hull } from '../hullglb.js';
import { LAYOUT, standing } from './plan.js';
import { ENGINE, LAMP, LIVERIES, bar, barReadout, bin, cube, hullSkins, lit, mesh, quad, redGauge, surfaces } from './kit.js';
import { STATION_PIVOT, stationPitch } from './cockpit.js';

export { doors } from './boarding.js';
export function rampBody() {}

const BYTES = await read(new URL('./hull.glb', import.meta.url));

const SIDES = [-1, 1];
const BACK_PAINT = '#2E2924';                       // kit.js PAINT.back: the back face in both liveries
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ease = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function area(g, name) {
  const group = new THREE.Group();
  group.name = name;
  g.add(group);
  return group;
}

// A seam's hairline: the paint either side of it at 0.6 of its brightness.
const seam = (hex) => ({ color: '#' + new THREE.Color(hex).multiplyScalar(0.6).getHexString(), kind: 'paint' });

function paneMaterial(skins) {
  const glass = skins.glass.clone();
  glass.color.set('#252D38');
  glass.roughness = 0.24;
  glass.metalness = 0.34;
  glass.emissive.set('#353C50');
  glass.emissiveIntensity = 0.10;
  glass.transparent = true;
  glass.depthWrite = false;
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 eyed = normalize(vViewPosition);
      float grazing = pow(1.0 - clamp(dot(normal, eyed), 0.0, 1.0), 3.0);
      vec3 reflected = inverseTransformDirection(reflect(-eyed, normal), viewMatrix);
      float rail = exp(-abs(dot(reflected, vec3(0.19, 0.93, 0.31)) - 0.51) * 24.0);
      float roof = exp(-abs(reflected.y - 0.71) * 6.0);
      outgoingLight += vec3(0.16, 0.23, 0.34) * (rail * 0.82 + roof * 0.46 + grazing * 0.58);
      diffuseColor.a = mix(diffuseColor.a, 0.92, max(grazing * 0.63, rail * 0.43));
      #include <opaque_fragment>
    `);
  };
  return glass;
}

// The magazine's walls, lit red from inside (frame 38).
let bayWalls;
function magazineWalls() {
  if (bayWalls) return bayWalls;
  bayWalls = std('#FFFFFF', { rough: 0.8, metal: 0.15, emissive: '#7D1A10', ei: 0.29 });
  bayWalls.map = canvasTex(192, 192, (pen, w, h) => {
    pen.fillStyle = '#422B2A';
    pen.fillRect(0, 0, w, h);
    for (const y of [11, 58, 127, 174]) {
      pen.fillStyle = '#271816';
      pen.fillRect(0, y, w, 8);
      pen.fillStyle = '#65423B';
      pen.fillRect(0, y + 1, w, 2);
      for (let x = 11; x < w; x += 31) pen.fillRect(x, y + 4, 3, 3);
    }
    for (const x of [12, 67, 122, 177]) {
      pen.fillStyle = '#2D1D1B';
      pen.fillRect(x, 15, 5, h - 30);
    }
  });
  bayWalls.emissiveMap = bayWalls.map;
  return bayWalls;
}

// The model's UVs are in metres; the chipped-paint pictures were drawn to repeat every
// userData.metres of hull, so each is laid on the model at that scale (copies, made once).
const SCALED = new WeakMap();
function scaled(material) {
  const tile = material.userData.metres;
  if (!tile || !material.map) return material;
  if (SCALED.has(material)) return SCALED.get(material);
  const copy = material.clone();
  for (const key of ['map', 'emissiveMap', 'roughnessMap', 'bumpMap', 'normalMap']) {
    if (!material[key]) continue;
    copy[key] = material[key].clone();
    copy[key].wrapS = THREE.RepeatWrapping;
    copy[key].wrapT = THREE.RepeatWrapping;
    copy[key].repeat.set(1 / tile, 1 / tile);
    copy[key].needsUpdate = true;
  }
  SCALED.set(material, copy);
  return copy;
}

// How each material name of hull.glb (measures.py PAINTS) is drawn in the livery flown.
function paints(skins, livery, glass) {
  const coat = LIVERIES[livery];
  const s = (name) => scaled(skins[name]);
  const worn = (name, sheet) => ({ plain: s(name), plated: { finish: 'weathered', metal: 0.12, mirror: 0.45, tint: 1, map: false, sheet } });  // more paint than metal: the sage and the rust keep their colour
  return {
    fuselage: worn('fuselage', 1.2), panel: s('access'), band: worn('band', 1.2), housing: worn('housing', 0.9),
    body: worn('body', 1.2), rim: { color: coat.rim, kind: 'paint', rough: 0.8, metal: 0.15 }, back: s('back'), wing: worn('wing', 0.9), tip: s('tip'),
    cover: skins.cover, tread: s('tread'), dark: s('dark'), grille: s('grille'), strut: s('strut'),
    glass,
    seam_fuselage: seam(coat.sage),
    seam_body: seam(coat.body),
    seam_back: seam(BACK_PAINT),
    chip: { color: '#8C8E86', kind: 'paint' },
    soot: { color: '#2C2825', kind: 'dark' },
    pod: { color: '#141619', kind: 'dark' },
    steel: { color: '#7F7B70', kind: 'paint', rough: 0.56, metal: 0.25 },  // measures.py PAINTS: satin, not a mirror,
    edge: { color: '#565550', kind: 'paint', rough: 0.68, metal: 0.22 },   // so the hall never turns them black or white
    gunmetal: { color: '#5C5E5C', kind: 'paint', rough: 0.52, metal: 0.39 },
    bright: { color: '#B9BCBE', kind: 'metal', rough: 0.4, metal: 0.6 },
    bay: magazineWalls(),
    flame: lit(ENGINE.cold).clone(),
    lamp_ramp: lit('#FFE7C2'),
    lamp_door: lit(LAMP.orange),
    lamp_red: lit('#FF4527'),
    lamp_window: lit(LAMP.doorway),
    lamp_yellow: lit('#E9B949'),
  };
}

// The chipped paint laid over the plated skins (hullglb.js, "Plating"), each at the scale it is drawn
// for. It is laid here and not given as the plating's own picture because hullglb.js holds one set of
// pictures for a model, and this model flies in two liveries.
function chipped(root, skins) {
  root.traverse(({ isMesh, material, userData, geometry }) => {
    if (!isMesh || !material.userData.plated) return;
    material.map = scaled(skins[userData.surface.paint]).map;
    if (userData.surface.node === 'body' && userData.surface.paint === 'body') unpatched(geometry);
  });
}

// The model's two plates high on the dome's front (blender/body.py plates()) lie half sunk in it, a
// centimetre proud at most along their fore edges, and on plated metal that edge shines as a torn
// white line in flight. The dome is whole under them and has sheets of its own, so they are not
// drawn. Where those faces are not the plates (taken out already, or the model made anew) nothing is.
const PATCHES = { from: 2172, faces: 48, z: [7.39, 8.61] };
function unpatched(geometry) {
  const { index, attributes: { position } } = geometry;
  const [first, last] = [PATCHES.from * 3, (PATCHES.from + PATCHES.faces) * 3];
  if (!index || index.count < last) return;
  for (let i = first; i < last; i += 1) {
    const z = position.getZ(index.getX(i));
    if (z < PATCHES.z[0] || z > PATCHES.z[1]) return;
  }
  geometry.setIndex([...index.array.subarray(0, first), ...index.array.subarray(last)]);
}

// The model's glass is the pane: see-through, the hangar's pass drawn in it from inside, and
// fading clearer as the eye comes close.
function windowed(root, glass) {
  const eye = new THREE.Vector3();
  const centre = new THREE.Vector3();
  root.traverse((pane) => {
    if (!pane.isMesh || pane.material !== glass) return;
    pane.name = 'slave1-canopy';
    pane.userData.outside = 'window';
    pane.castShadow = false;
    pane.receiveShadow = false;
    pane.geometry.computeBoundingSphere();
    pane.onBeforeRender = (renderer, scene, camera) => {
      camera.getWorldPosition(eye);
      centre.copy(pane.geometry.boundingSphere.center).applyMatrix4(pane.matrixWorld);
      glass.opacity = mix(0.52, 0.9, ease(5.6, 15, eye.distanceTo(centre)));
    };
  });
}

function cockpitBehindGlass(g) {
  const carrier = area(g, 'slave1-canopy-cockpit');
  const pivot = area(carrier, 'canopy-station-pivot');
  pivot.position.set(...STATION_PIVOT);
  const cabin = area(pivot, 'canopy-station');
  cabin.position.copy(pivot.position).negate();
  const inside = surfaces();
  const padding = std('#4C4744', { rough: 0.88, metal: 0.02, flat: false });
  const webbing = std('#766E5D', { rough: 0.92 });
  const panel = bin();
  const seats = bin();
  const tubing = bin();
  const straps = bin();
  const sleeves = bin();
  for (const [x, y, z] of [LAYOUT.pilot, LAYOUT.second]) {
    const width = 0.53;
    cube(seats, [x, y + 0.51, z + 0.01], [width, 0.15, 0.46], ['-v']);
    cube(seats, [x, y + 0.96, z - 0.25], [width, 0.78, 0.12], ['-w']);
    cube(panel, [x, y + 0.38, z - 0.04], [width + 0.075, 0.11, 0.51], ['-v']);
    cube(panel, [x, y + 0.84, z - 0.168], [0.118, 0.089, 0.039], ['-w']);
    for (const s of SIDES) {
      const at = x + s * 0.29;
      bar(tubing, [at, y + 0.44, z - 0.23], [at, y + 1.49, z - 0.31], 0.032, 5);
      bar(sleeves, [at, y + 0.8, z - 0.258], [at, y + 1.15, z - 0.285], 0.048, 6);
      const p = [[x + s * 0.19, y + 1.31, z - 0.175], [x + s * 0.026, y + 0.83, z - 0.174], [x + s * 0.21, y + 0.65, z - 0.173]];
      for (let i = 0; i < 2; i += 1) {
        const [a, b] = [p[i], p[i + 1]];
        quad(straps, [a, b, [b[0] + 0.053, b[1], b[2]], [a[0] + 0.053, a[1], a[2]]], [0, 0, 1]);
      }
    }
    const disc = cyl(cabin, 0.245, 0.272, 0.105, padding, x, y + 1.5, z - 0.28, 12, false);
    disc.rotation.x = Math.PI / 2;
    cube(panel, [x, y + 0.47, z + 0.42], [0.22, 0.11, 0.14], ['-v']);
    for (const s of SIDES) bar(tubing, [x, y + 0.49, z + 0.42], [x + s * 0.145, y + 0.64, z + 0.42], 0.032, 5);
  }
  mesh(cabin, seats, padding, 'canopy-seat-pads');
  mesh(cabin, tubing, inside.steel, 'canopy-seat-tubes');
  mesh(cabin, sleeves, inside.sleeve, 'canopy-seat-sleeves');
  mesh(cabin, straps, webbing, 'canopy-seat-harnesses');

  const { x, z, y: [lo, hi] } = LAYOUT.display;
  cube(panel, [x + 0.03, (lo + hi) / 2, z], [0.12, hi - lo, 0.46]);
  mesh(cabin, panel, inside.bezel, 'canopy-instrument-cases');
  sign(cabin, 0.35, hi - lo - 0.12, (pen, w, h) => {
    pen.fillStyle = '#3A0710';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#DD3A28';
    pen.lineWidth = 2;
    pen.strokeRect(4, 4, w - 8, h - 8);
    redGauge(pen, w / 2, h * 0.46, w * 0.32, 'target');
    for (const v of [0.1, 0.16, 0.68, 0.76, 0.88]) barReadout(pen, w * 0.12, h * v, w * 0.76, h * 0.025, 0.65, 9);
  }, { x: x + 0.093, y: (lo + hi) / 2, z, ry: Math.PI / 2, ppm: 180 });
  const lamps = bin();
  const brace = bin();
  for (const s of SIDES) {
    const a = [s * 0.82, LAYOUT.pod.roof - 0.2, 4.84];
    const b = [s * 0.68, LAYOUT.pod.roof - 0.2, 5.42];
    bar(brace, a, b, 0.046, 4);
    const face = ([x, y, z]) => [x, y - 0.043, z];
    bar(lamps, face(a), face(b), 0.025, 4);
    bar(brace, [s * 0.81, 5.05, 5.8], [s * 1.04, 6.22, 5.12], 0.042, 5);
  }
  mesh(carrier, brace, inside.steel, 'canopy-inner-braces');
  mesh(carrier, lamps, lit('#D8D6CB'), 'canopy-inner-lamps');
  const poseCanopy = (k, pose = standing(k)) => {
    carrier.quaternion.copy(pose.quaternion).invert();
    carrier.position.copy(pose.position).applyQuaternion(carrier.quaternion).negate();
    pivot.rotation.x = stationPitch(k);
  };
  poseCanopy(0);
  return poseCanopy;
}

export function build(g, m) {
  const requested = g.userData.livery ?? m?.livery;
  const livery = requested === 'jango' ? 'jango' : 'boba';
  const skins = hullSkins(livery, { model: true });
  const glass = paneMaterial(skins);
  const made = hull(g, BYTES, paints(skins, livery, glass));
  chipped(made.root, skins);
  windowed(made.root, glass);
  g.userData.poseCanopy = cockpitBehindGlass(area(g, 'slave1-canopy-and-sill'));
  return { livery, skins, made };
}
