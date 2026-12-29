
// The Royal Starship's chrome skin and folding exterior fittings. +z is forward, +x is port and
// the feet land at y = 0. The ramp and the porch use the same tread and hinge dimensions. The hull
// itself is modelled in Blender (blender/ beside this file writes hull.glb); this file paints it in
// the ship's own mirror chrome and adds what the page draws on it: the ramp's painted tread, the
// engines' glows and burns, the belly lamps' soft glows, the repulsors' wash and the gear's rams.
import { THREE, basic, cyl, glow, canvasTex } from '../../../storyboard/rig.js';
import { read, hull, legs } from '../hullglb.js';
import { mirror, liveSurroundings, HULL, TONE, GLOWS, bin, quad, mesh, nozzleFace } from './kit.js';
import { KEEL, SPINE, CHINE, HALF, DOME, POD, SERVICE_LIFT } from './lines.js';

export const HOLE = [1.0, 6.6];                     // the ramp's opening in the belly, aft and fore
export const RAMP = HOLE[1] - HOLE[0];              // the ramp's length
export const RAMP_HALF = 0.95;                      // half the ramp's width, its slab
export const TREAD_HALF = 0.75;                     // half the width of its dark tread, between the lit side bands
const HOUSING = 1.12;                                // half the width of the shallow housing the ramp hangs in

///////////////
// The lines
///////////////

// A smooth curve through stations [z, value] that never overshoots them.
function curve(stations) {
  const sorted = stations.slice().sort((a, b) => a[0] - b[0]);
  const xs = sorted.map((s) => s[0]);
  const ys = sorted.map((s) => s[1]);
  const n = xs.length;
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const m = xs.map((x, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    if (d[i - 1] * d[i] <= 0) return 0;
    return (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  });
  return (x) => {
    let k = 0;
    while (k < n - 2 && x > xs[k + 1]) k += 1;
    const h = xs[k + 1] - xs[k];
    const t = Math.min(1, Math.max(0, (x - xs[k]) / h));
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * m[k] + (3 * t2 - 2 * t3) * ys[k + 1] + (t3 - t2) * h * m[k + 1];
  };
}


const keel = curve(KEEL);
const chine = curve(CHINE);
const spine = curve([
  ...SPINE.filter(([z]) => z <= 6.3),
  [13.9, 2.28], [13.65, 2.36], [12.0, 2.53], [9.0, 2.83],
]);
const span = curve([
  ...HALF.filter(([z]) => z <= 10 && z >= 0),
  [13.9, 0], [13.86, 0.09], [13.72, 0.24], [13.42, 0.43], [12.65, 0.74], [11.5, 1.13],
  [-1.35, 3.08], [-2.45, 3.58], [-3.44, 4.48], [-4.19, 5.02], [-5.02, 5.13],
  [-5.73, 5.02], [-6.23, 4.7], [-6.58, 4.15], [-6.94, 3.14],
  [-7.33, 2.22], [-7.82, 1.33], [-8.24, 0.54], [-8.4, 0],
]);
const BULGES = [
  { x: 0.64, z: -1.55, across: 0.88, along: 1.53, depth: 0.24 },
  { x: -0.57, z: -3.42, across: 0.76, along: 1.32, depth: 0.21 },
];
const clamp = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => {
  const k = clamp(t);
  return k * k * (3 - 2 * k);
};

export const belly = (z) => keel(z);
export const roof = (z) => spine(z);
export const width = (z) => Math.max(0, span(z));

function domeAt(x, z) {
  const run = z > DOME.crest ? DOME.from - DOME.crest : DOME.crest - DOME.to;
  const axial = Math.cos(Math.PI / 2 * clamp(Math.abs(z - DOME.crest) / run));
  const cross = Math.max(0, 1 - (x / DOME.half) ** 2);
  return DOME.rise * axial ** 1.75 * cross ** 1.45;
}

// A smooth transverse section carries the full width from the chine to the pod. The central
// thickness falls away before the wing's outboard fillet rises into the nacelle.
function section(x, z, face) {
  const w = width(z);
  const across = Math.abs(x);
  const u = clamp(across / Math.max(w, 1e-6));
  const wing = smooth((w - 2.95) / 1.5);
  const neck = wing * smooth((across - 3.55) / 1.4);
  const inner = (1 - u ** 2) ** (face > 0 ? 0.87 : 0.68);
  const faired = (1 - smooth(across / 4.15)) ** 0.78;
  const height = face > 0 ? spine(z) : keel(z) - 0.22 * smooth((1 - z) / 3) * smooth((z + 8.4) / 2.4);
  const edge = chine(z);
  return edge + (height - edge) * (inner * (1 - wing) + faired * wing)
    + neck * (POD.y - edge) + face * wing * Math.sin(Math.PI * u) * 0.06;
}

export function over(x, z) {
  return section(x, z, 1) + domeAt(x, z);
}
export function under(x, z) {
  const fairings = BULGES.reduce((sum, b) => {
    const d = Math.hypot((x - b.x) / b.across, (z - b.z) / b.along);
    return sum + b.depth * Math.cos(Math.PI * clamp(d) / 2) ** 2;
  }, 0);
  return section(x, z, -1) - fairings;
}

// The ramp: its hinge at the opening's aft edge, its tread's plane 0.1 m inside the belly there; the
// turn that sets its foot on the deck, where that foot lands, and the height of its tread along z
// once it is down.
export const HINGE_Y = belly(HOLE[0]) + 0.1;
export const DOWN = Math.asin((HINGE_Y - 0.1) / RAMP);
export const FOOT = HOLE[0] + RAMP * Math.cos(DOWN);
export const tread = (z) => HINGE_Y - (z - HOLE[0]) * Math.tan(DOWN);
// The turn of the ramp's hinge with the doors `ajar` open, 0 shut to 1 down.
export const rampTurn = (ajar) => DOWN * Math.min(1, Math.max(0, ajar));
const SLAB = 0.12;                                  // the slab's thickness under its tread
export const FLUSH = HINGE_Y - SLAB;                // the housing's flat underside, flush with the shut slab
export const HOUSING_HALF = HOUSING;

// Where the pilot sits in the hull, the view before anyone is aboard: under the bridge dome, behind
// its five panes. plan.js places the helm in the room on its own.
export const SEAT = {
  eye: [0.45, 3.02, -0.1],
  look: [0.45, 2.9, 20.0],
  light: { color: '#FFE6C4', intensity: 1 },
};

///////////////
// The ramp's face
///////////////

// Round white lamps along both lit side bands of the ramp, metres from its head (frames 15, 16).
export const RAMP_LAMPS = { across: 0.85, along: [0.55, 1.65, 2.75, 3.85, 4.95], r: 0.055 };
const PEAK = 1.9;                                   // how far from the head the stripes end in their points
const SPREAD = 2.7;                                 // where the chevrons' edges reach the side bands

// The ramp's tread seen from above, its head at the top of the canvas and its foot at the bottom,
// across the slab's full width (frames 16, 17): pale grey side bands where the lamps sit, the dark
// tread between them; near the head the side bands step in on a slanting edge to a narrow dark run,
// and the two pale stripes that run up the tread from its foot end in points against those edges,
// the chevron that makes an A of them. Seams across it every metre or so. hull.js paints the slab
// with it and ramp.js the room's tread, so the two read as one ramp through the doorway.
export function rampPaint(pen, w, h) {
  const X = (x) => ((x + RAMP_HALF) / (2 * RAMP_HALF)) * w;
  const Y = (d) => (d / RAMP) * h;
  const shape = (points, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    points.forEach(([x, d], i) => (i ? pen.lineTo(X(x), Y(d)) : pen.moveTo(X(x), Y(d))));
    pen.closePath();
    pen.fill();
  };
  const line = (from, to, color, width) => {
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(X(from[0]), Y(from[1]));
    pen.lineTo(X(to[0]), Y(to[1]));
    pen.stroke();
  };
  pen.fillStyle = '#62666C';
  pen.fillRect(0, 0, w, h);
  const N = 0.3;
  const C = TREAD_HALF;
  shape([[-N, 0], [N, 0], [N, PEAK], [C, SPREAD], [C, RAMP], [-C, RAMP], [-C, SPREAD], [-N, PEAK]], '#36393E');
  // The panels of the tread and the bands, seamed across.
  for (let d = 0.95; d < RAMP; d += 0.95) line([-RAMP_HALF, d], [RAMP_HALF, d], 'rgba(20, 22, 26, 0.55)', 2);
  for (const s of [-1, 1]) {
    line([s * C, SPREAD], [s * C, RAMP], 'rgba(20, 22, 26, 0.7)', 3);
    line([s * (RAMP_HALF - 0.02), 0], [s * (RAMP_HALF - 0.02), RAMP], 'rgba(20, 22, 26, 0.6)', 3);
    // The slanting edge where the side band steps in, caught pale, and the stripe up to it.
    line([s * N, PEAK], [s * C, SPREAD], '#B9BBBA', 3);
    line([s * N, 0], [s * N, PEAK], 'rgba(20, 22, 26, 0.7)', 3);
    shape([[0, PEAK - 0.32], [s * 0.11, PEAK + 0.12], [s * 0.33, RAMP - 0.18], [s * 0.23, RAMP - 0.18], [0, PEAK + 0.02]], TONE.stripe);
    // The narrow dark run up to the head, two fine lines down it.
    line([s * 0.1, 0], [s * 0.1, PEAK + 0.2], 'rgba(150, 154, 160, 0.45)', 2);
  }
  // The rolled lip across the foot.
  pen.fillStyle = '#2A2C30';
  pen.fillRect(0, Y(RAMP - 0.1), w, Y(0.1));
}

// The ramp's tread, painted as rampPaint and faintly lit by its own picture, so its stripes and
// side bands still read in the shade under the belly, as the bay's light shows them (frames 16, 17).
export function treadMaterial() {
  const picture = canvasTex(256, 768, rampPaint);
  picture.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.MeshStandardMaterial({ map: picture, emissive: '#FFFFFF', emissiveMap: picture, emissiveIntensity: 0.32, roughness: 0.6, metalness: 0.2 });
}


///////////////
// The model
///////////////

const BYTES = await read(new URL('./hull.glb', import.meta.url));

// A white picture of one pixel. hullglb.js redraws a plain lit material of the ship's in its own
// finish; one with a picture is drawn as it is, so each paint below carries this one and keeps the
// live mirror, its fill and its own shine.
const WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
WHITE.colorSpace = THREE.SRGBColorSpace;
WHITE.needsUpdate = true;
const kept = (material) => {
  material.map = WHITE;
  return material;
};

///////////////
// The engines
///////////////

const ROUND = 24;
const STERN = -8.54;                                // where the pod's fairing ends and the nozzle collar sits
const IDLE = new THREE.Color('#FFD3E6');            // the stern points' pink-white glow, landed (frame 03)
const CORE = new THREE.Color('#5C86FF');            // the blue of the burning disc over the stern, in flight (frame 12)
const HOT = new THREE.Color('#3165FF');             // the two blue rings in flight (frames 14, 15)
const WASH = '#A77BFF';                             // the repulsors' violet wash, lifting and landing (frame 01)

// What the page draws in each pod's nozzle, the model's bell round it: the burning disc, the
// igniter ring, and the halo, core and flare seen astern.
function drives(into, g) {
  const burns = [];
  for (const side of [-1, 1]) {
    const [x, y] = [side * POD.x, POD.y];
    const nozzle = new THREE.MeshBasicMaterial({ color: IDLE.clone(), toneMapped: false });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.252, ROUND), nozzle);
    disc.name = 'naboo-nozzle';
    disc.position.set(x, y, STERN - 0.112);
    disc.rotation.y = Math.PI;
    into.add(disc);
    const face = new THREE.MeshBasicMaterial({ color: IDLE.clone(), toneMapped: false });
    const tip = new THREE.Mesh(new THREE.RingGeometry(0.106, 0.141, 18), face);
    tip.name = 'naboo-igniter';
    tip.position.set(x, y, STERN - 0.14);
    tip.rotation.y = Math.PI;
    into.add(tip);
    const halo = glow(into, '#FFFFFF', 1, x, y, STERN - 0.27, 0);
    const core = glow(into, '#FFFFFF', 1, x, y, STERN - 0.12, 0);
    const flare = glow(into, '#FFFFFF', 1, x, y, STERN - 0.22, 0);
    halo.material.color.copy(IDLE);
    core.material.color.copy(CORE);
    const astern = new THREE.Vector3();
    const axis = new THREE.Vector3();
    flare.onBeforeRender = (renderer, scene, camera) => {
      flare.getWorldPosition(astern);
      astern.subVectors(camera.position, astern).normalize();
      axis.set(0, 0, -1).transformDirection(g.matrixWorld);
      flare.material.opacity = (flare.userData.burning ?? 0) * smooth((astern.dot(axis) - 0.88) / 0.11);
    };
    burns.push({ face, tip, halo, core, flare, nozzle });
  }
  return burns;
}

///////////////
// The landing gear
///////////////

// Each leg of the model folds as today's did: the upper link up, the shin under it, the ski kept
// level until it tucks, the whole leg shrinking into its bay past 0.63 and gone at 0.99. The ram
// (a sleeve and its piston) is drawn here, stretched every fold from its anchor off the hip to the
// shin's lug 57 % down it.
function gear(made, mats) {
  const groups = legs(made, Object.fromEntries(['gear_nose', 'gear_port', 'gear_star'].map((name) => [name, made.nodes[name].position.toArray()])));
  for (const [name, group] of Object.entries(groups)) {
    const upper = made.nodes[name];
    const shin = made.nodes[name + '_shin'];
    const shoe = made.nodes[name + '_shoe'];
    const ram = new THREE.Group();
    ram.name = 'naboo-gear-ram';
    ram.position.copy(upper.position);
    group.add(ram);
    const anchor = new THREE.Vector3(0.135, -0.1, -0.40);
    const attachment = shoe.position.clone().multiplyScalar(0.57);
    const end = new THREE.Vector3();
    const axis = new THREE.Vector3();
    const vertical = new THREE.Vector3(0, 1, 0);
    const sleeve = cyl(ram, 0.049, 0.058, 1, mats.fitting, 0, 0, 0, 12, false);
    const piston = cyl(ram, 0.027, 0.027, 1, mats.chrome, 0, 0, 0, 10, false);
    const adjust = (part, from, to) => {
      part.position.copy(from).lerp(to, 0.5);
      axis.subVectors(to, from);
      part.scale.y = axis.length();
      part.quaternion.setFromUnitVectors(vertical, axis.normalize());
    };
    const extension = new THREE.Vector3();
    const side = Math.sign(shin.position.z - shoe.position.z) || 1;
    group.userData.gear.fold = (up) => {
      upper.rotation.x = -side * 0.97 * smooth((up - 0.12) / 0.88);
      shin.rotation.x = side * (0.65 * up + 1.28 * smooth(up / 0.88));
      shoe.rotation.x = -(upper.rotation.x + shin.rotation.x) + side * 0.23 * smooth((up - 0.45) / 0.55);
      end.set(0.107, attachment.y, attachment.z).applyEuler(shin.rotation).add(shin.position).applyEuler(upper.rotation);
      extension.copy(anchor).lerp(end, 0.62);
      adjust(sleeve, anchor, extension);
      extension.copy(anchor).lerp(end, 0.56);
      adjust(piston, extension, end);
      const size = 1 - 0.96 * smooth((up - 0.63) / 0.37);
      upper.scale.setScalar(size);
      ram.scale.setScalar(size);
      upper.visible = up < 0.99;
      ram.visible = upper.visible;
    };
    group.userData.gear.fold(0);
  }
}

///////////////
// Build
///////////////

const BURN_REST = 0.3;                              // how bright the engines show at rest on the berth

const BELLY_LAMPS = [[0.9, -0.45], [-0.9, -0.45], [1.27, -2.6], [-1.27, -2.6], [1.52, -4.64], [-1.52, -4.64]];  // the six white belly lamps the model sets in the skin (x, z)

// A broad neutral reflection keeps the chrome's curvature legible under a dark sky.
function addChromeFill(chrome) {
  chrome.onBeforeCompile = (shader) => {
    const reflection = THREE.ShaderChunk.lights_fragment_maps.replace('radiance += iblRadiance;', `
      vec3 hullFloorRay = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
      float silverLuma = dot(iblRadiance, vec3(0.2126, 0.7152, 0.0722));
      float floorSight = smoothstep(0.13, 0.66, -hullFloorRay.y);
      float floorBands = 0.5 + 0.5 * cos(17.0 * (hullFloorRay.x + 0.26 * hullFloorRay.z));
      radiance += mix(iblRadiance, vec3(silverLuma), 0.58) * mix(1.0, 0.42 + 0.30 * floorBands, floorSight);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>', reflection).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      vec3 hullReflect = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
      float hullCanopy = smoothstep(-0.14, 0.68, hullReflect.y);
      float hullCeiling = pow(max(dot(hullReflect, vec3(-0.39, 0.82, -0.42)), 0.0), 9.0);
      float hullStrip = exp(-160.0 * pow(hullReflect.y + 0.36 * hullReflect.z + 0.55, 2.0));
      float hullWall = pow(max(dot(hullReflect, vec3(0.56, 0.45, 0.69)), 0.0), 6.0);
      float hullDeck = pow(max(dot(hullReflect, vec3(-0.60, -0.55, -0.58)), 0.0), 4.0);
      totalEmissiveRadiance += vec3(0.94, 0.99, 1.07) *
        (0.008 + 0.020 * hullCanopy + 0.090 * hullWall + 0.055 * hullDeck + 0.115 * hullCeiling + 0.14 * hullStrip);
    `);
  };
}

// The chrome skin as sheets (hullglb.js, "Plating"): the ship is one polished mirror with no panel
// lines, so its sheets are very large, their joints hardly there, and what tells them apart is a
// slight give in the reflection. The shoes of the gear stay plain.
const PLATED = {
  finish: 'polished', color: HULL.chrome, map: WHITE, nodes: ['body', 'ramp_closed'], sheet: 3.4, shade: true,
  rough: 0.17, mirror: 1.15, tint: 1.05, bumps: 0.3, below: 0.9, lift: 1,
  photo: { setStrength: [0.12, 0, 0.3], grime: 0, spread: 0.02, relief: 0 },
};

export function build(g) {
  const chrome = mirror(HULL.chrome, 0.095, 1, { shine: 1.08 });
  addChromeFill(chrome);
  const mats = {
    chrome,
    satin: mirror('#D6D9DF', 0.23, 0.72, { shine: 0.89 }),
    fitting: mirror('#D0D4DA', 0.14, 1, { shine: 1 }),
    seam: mirror('#636A72', 0.24, 0.66, { shine: 0.72 }),
    glass: mirror('#7C8998', 0.04, 1, { shine: 1.1 }),
    port: mirror(HULL.visor, 0.3, 0.4, { shine: 0.6 }),
    throat: mirror('#493441', 0.6, 0.3, { shine: 0.4 }),
    lamp: basic(GLOWS.white, { fog: false }),
    lamp_service: basic('#9CB5D8', { fog: false }),
    recess: mirror('#454C56', 0.43, 0.39, { shine: 0.59 }),
    edge: mirror('#626970', 0.34, 0.55, { shine: 0.77 }),
  };
  for (const material of Object.values(mats)) if (material.isMeshStandardMaterial) kept(material);
  const made = hull(g, BYTES, { ...mats, chrome: { plain: chrome, plated: PLATED } });
  const body = made.nodes.body;
  let skin = null;
  body.traverse((child) => {
    if (child.isMesh && child.userData.surface.paint === 'chrome') skin ??= child;
  });
  // The plated chrome is as much metal from sheet to sheet, a little short of all metal so that it
  // stays silver where it has only black space to mirror, and catches its surroundings as the plain does.
  if (skin.material.userData.plated) Object.assign(skin.material, { metalnessMap: null, metalness: 0.94 });
  const mirrors = [...new Set([skin.material, chrome]), mats.satin, mats.fitting, mats.seam, mats.glass, mats.port, mats.edge, mats.recess, mats.throat];
  skin.onBeforeRender = liveSurroundings(g, mirrors, skin.material, [0, 2.65, -0.5]);

  const burns = drives(body, g);
  for (const [x, z] of BELLY_LAMPS) glow(body, '#E2E7FF', 0.31, x, under(x, z) - 0.044, z, 0.34);
  gear(made, mats);

  // The trench's bed, as the interior's lift finds its landing: a stand-in at the model's bed
  // height, never drawn (the model draws the bed).
  const bed = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([
    SERVICE_LIFT.x, SERVICE_LIFT.deck, SERVICE_LIFT.z, SERVICE_LIFT.x + 0.1, SERVICE_LIFT.deck, SERVICE_LIFT.z, SERVICE_LIFT.x, SERVICE_LIFT.deck, SERVICE_LIFT.z + 0.1,
  ], 3)), chrome);
  bed.name = 'naboo-trench-bed';
  bed.visible = false;
  body.add(bed);

  // The repulsors' wash on the deck under the belly and round the hull, lifting and landing: unseen
  // and shrunk away on the berth and in flight.
  const haze = basic(WASH, { additive: true, opacity: 0, fog: false });
  haze.map = canvasTex(128, 128, (pen, w, h) => {                       // soft all the way out: a haze on the ground, no rim
    const fade = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    fade.addColorStop(0, '#FFFFFF');
    fade.addColorStop(0.45, '#8C8C8C');
    fade.addColorStop(1, '#000000');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, w, h);
  });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 28), haze);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.03, 0.5);
  pool.scale.set(0.01, 0.01, 1);
  pool.visible = false;
  g.add(pool);
  const auras = [[0, 2.3, 0.5], [POD.x, 0.7, -3.0], [-POD.x, 0.7, -3.0]].map(([x, y, z]) => {
    const made = glow(g, WASH, 1, x, y, z, 0);
    made.scale.setScalar(0.01);
    return made;
  });

  // The boarding ramp lies flush in its housing and swings down from its aft edge: the model's slab,
  // its tread painted here a little over the slab's top, and its lamps lit only while it is down.
  const ramp = made.nodes.ramp;
  const tread = bin();
  const lipStart = RAMP - 0.088;
  quad(tread, [[-RAMP_HALF, 0, 0], [RAMP_HALF, 0, 0], [RAMP_HALF, 0, lipStart], [-RAMP_HALF, 0, lipStart]], [0, 1, 0], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  mesh(ramp, tread, treadMaterial(), 'naboo-ramp-tread');
  const strip = made.nodes.ramp_lamps;
  strip.visible = false;
  ramp.visible = false;
  const closed = made.nodes.ramp_closed;
  const serviceLift = made.nodes.lift;
  const parts = { ramp, strip, closed, burns, serviceLift, wash: { pool, auras } };
  burn(parts, BURN_REST, 0);
  return parts;
}

///////////////
// Every frame
///////////////

// How bright the engines burn, 0 cold to 1 full, and how strong the repulsors' wash is, 0 to 1. At
// rest the stern points glow pink-white (dimmer with the ramp down); in flight they whiten to a blue
// burn with a halo and a flare seen from any side. The wash lights the deck violet under the hull.
export function burn(parts, level, wash = 0) {
  const k = Math.min(1, Math.max(0, level));
  const hot = Math.min(1, Math.max(0, (k - BURN_REST) / (1 - BURN_REST)));
  const idle = Math.min(1, k / BURN_REST);
  for (const { face, tip, halo, core, flare, nozzle } of parts?.burns ?? []) {
    face.color.copy(IDLE).lerp(HOT, hot).multiplyScalar(0.56 + 0.44 * Math.max(idle, hot));
    const running = hot > 0.15;
    if (running !== !!nozzle.map) {
      nozzle.map = running ? nozzleFace() : null;
      nozzle.needsUpdate = true;
    }
    tip.scale.setScalar(running ? 1.78 : 1);
    nozzle.color.set(running ? '#D4DFFF' : '#493441');
    halo.material.color.copy(IDLE).lerp(HOT, hot);
    halo.material.opacity = 0.20 + 0.40 * idle + 0.19 * hot;
    halo.scale.setScalar(0.99 + 0.80 * hot);
    core.material.color.copy(IDLE).lerp(CORE, hot);
    core.material.opacity = 0.11 * idle + 0.12 * hot;
    core.scale.setScalar(0.23 + 0.72 * hot);
    flare.material.color.copy(HOT);
    flare.userData.burning = 0.27 * hot;
    flare.material.opacity = flare.userData.burning;
    flare.scale.setScalar(0.01 + 2.5 * hot ** 1.5);
  }
  const w = Math.min(1, Math.max(0, wash));
  if (parts?.wash) {
    const { pool, auras } = parts.wash;
    pool.visible = w > 0.01;
    const lift = pool.parent?.parent?.userData.hull === pool.parent ? pool.parent.parent.position.y : 0;
    pool.position.y = 0.031 - lift;
    pool.material.opacity = 0.56 * w;
    pool.scale.set(0.01 + 5.2 * w, 0.01 + 11.5 * w, 1);
    auras[0].material.opacity = 0.32 * w;
    auras[0].scale.setScalar(0.01 + 15 * w);
    for (const aura of auras.slice(1)) {
      aura.material.opacity = 0.55 * w;
      aura.scale.setScalar(0.01 + 4.2 * w);
    }
  }
}
export const restBurn = BURN_REST;
