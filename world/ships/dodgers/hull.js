// The silver, teal-trimmed Protectorate cruiser in board frames 01-13, 40 and 45-46, as Blender
// models it (blender/ beside this file writes hull.glb). Every surface is painted with this file's
// own materials in today's colours, the drawn skins (the hull's livery, the bow collar's bolt
// strip, the fin's grey, the nacelles' panels and windows) laid on the model by position as they
// were laid on the code-built hull. What the model cannot hold stays here: the lamps' glow pools,
// the roof beacon's halo, the nacelles' flames, amber and spill, and the turret's flash.
// Hull metres: +z forward, +y up, +x port. Bearings start at the crown of the hull.
import { THREE, glow, std } from '../../../storyboard/rig.js';
import { read, hull, legs, grounded } from '../hullglb.js';
import { BODY, LENGTH, FIN, FLANK, atT, radiusAt, axisAt } from './plan.js';
import { PAL, TAU, cel, lit, clamp, smooth } from './kit.js';

const BYTES = await read(new URL('./hull.glb', import.meta.url));

const SIDES = [1, -1];
const WHITE = '#FFFFFF';
const SEAM = '#4A627B';
const STROKE = 0.95;                                // how far the turret's stalk rises into its well
const LONG = 5.376;                                 // a nacelle's drum, exhaust to bowl
const BOWL = 0.9 * 0.643;                           // the bowl's radius
const FIN_ROOT = BODY.axis + BODY.r - 0.10;         // the fin's root, its grey's foot
const top = (t) => axisAt(t) + radiusAt(t);
const skin = (t, b, lift = 0) => [
  (radiusAt(t) + lift) * Math.sin(b), axisAt(t) + (radiusAt(t) + lift) * Math.cos(b), atT(t),
];

function mesh(g, name, geometry, material, at = [0, 0, 0]) {
  const object = new THREE.Mesh(geometry, material);
  object.name = name;
  object.position.set(...at);
  g.add(object);
  return object;
}

function group(g, name, at = [0, 0, 0]) {
  const object = new THREE.Group();
  object.name = name;
  object.position.set(...at);
  g.add(object);
  return object;
}

const spin = (profile, sides) => {
  const points = profile.map(([z, r]) => new THREE.Vector2(r, z));
  return new THREE.LatheGeometry(points, sides).rotateX(Math.PI / 2);
};

function canvasTexture(w, h, draw, flipY = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = flipY;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function path(pen, points, fill, stroke, weight = 2) {
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  if (fill) {
    pen.closePath();
    pen.fillStyle = fill;
    pen.fill();
  }
  if (stroke) {
    pen.lineWidth = weight;
    pen.strokeStyle = stroke;
    pen.stroke();
  }
}

function ellipse(pen, x, y, w, h, fill, stroke, weight = 2) {
  pen.beginPath();
  pen.ellipse(x, y, w, h, 0, 0, TAU);
  pen.fillStyle = fill;
  pen.fill();
  if (stroke) {
    pen.lineWidth = weight;
    pen.strokeStyle = stroke;
    pen.stroke();
  }
}

function rolloff(pen, w, h, stops) {
  const shade = pen.createLinearGradient(0, 0, 0, h);
  stops.forEach(([v, color]) => shade.addColorStop(v, color));
  pen.globalCompositeOperation = 'multiply';
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}

const LAMP_T = [0.308, 0.346];
const SMALL_T = [0.263, 0.279, 0.294];

function hullPaint() {
  return canvasTexture(2048, 1024, (pen, w, h) => {
    pen.fillStyle = PAL.hull;
    pen.fillRect(0, 0, w, h);
    pen.lineJoin = 'round';
    for (const side of SIDES) {
      const x = (t) => t * w;
      const y = (b) => h * (side > 0 ? b / TAU : 1 - b / TAU);
      const paint = (points, fill, stroke, weight) => path(pen, points.map(([t, b]) => [x(t), y(b)]), fill, stroke, weight);
      const panel = (t0, t1, b0, b1, fill, stroke = SEAM) =>
        paint([[t0, b0], [t1, b0], [t1, b1], [t0, b1], [t0, b0]], fill, stroke);
      const oval = (t, b, a, r, fill, stroke) =>
        ellipse(pen, x(t), y(b), a * w / LENGTH, r * h / (TAU * Math.max(radiusAt(t), 0.1)), fill, stroke);

      // Top field and the long pointed silver window band with three dark oval fittings.
      pen.beginPath();
      pen.moveTo(x(0.06), y(0));
      pen.lineTo(x(0.91), y(0));
      pen.bezierCurveTo(x(0.87), y(0.83), x(0.80), y(1.21), x(0.67), y(1.21));
      pen.bezierCurveTo(x(0.46), y(1.24), x(0.27), y(1.17), x(0.17), y(0.85));
      pen.quadraticCurveTo(x(0.09), y(0.57), x(0.06), y(0));
      pen.fillStyle = PAL.teal;
      pen.fill();
      pen.strokeStyle = SEAM;
      pen.lineWidth = 2;
      pen.stroke();

      pen.beginPath();
      pen.moveTo(x(0.22), y(1.045));
      pen.bezierCurveTo(x(0.39), y(0.82), x(0.7), y(0.60), x(0.813), y(0.68));
      pen.quadraticCurveTo(x(0.845), y(0.71), x(0.798), y(0.88));
      pen.bezierCurveTo(x(0.72), y(1.025), x(0.4), y(1.13), x(0.22), y(1.045));
      pen.fillStyle = '#EFF0EB';
      pen.fill();
      pen.strokeStyle = SEAM;
      pen.lineWidth = 1.7;
      pen.stroke();

      const { slot, square, dots, oval: nose } = FLANK;
      const halfSlot = slot.high / (2 * BODY.r);
      panel(...slot.t, slot.bearing - halfSlot, slot.bearing + halfSlot, PAL.slot, '#303D50');
      paint([[slot.t[0], slot.bearing + halfSlot], [slot.t[1], slot.bearing + halfSlot]], null, '#C1C8CA', 2);
      const wSquare = square.size * square.long / (2 * LENGTH);
      const hSquare = square.size / (2 * BODY.r);
      panel(square.t - wSquare, square.t + wSquare, square.bearing - hSquare, square.bearing + hSquare, '#CCD1D2');
      for (const t of [dots.t - 0.004, dots.t + 0.005]) oval(t, 1.88, 0.034, 0.034, '#EEF8D0', PAL.ink);
      oval(nose.t, nose.bearing, 0.245, 0.064, PAL.tealDeep, PAL.ink);
      oval(nose.t + 0.001, nose.bearing - 0.015, 0.174, 0.014, '#55AFC1');

      // The stepped access panels wrap through the keel but leave silver around the turret well.
      paint([[0.71, 2.64], [0.815, 2.64], [0.805, Math.PI], [0.706, Math.PI]], PAL.teal, PAL.tealDeep);
      paint([[0.45, 2.51], [0.495, 2.51], [0.495, 2.58], [0.55, 2.58], [0.55, 2.91],
        [0.536, 2.91], [0.536, Math.PI], [0.429, Math.PI], [0.429, 2.8], [0.45, 2.8]], PAL.teal, PAL.tealDeep);
      paint([[0.257, 2.24], [0.289, 2.24], [0.282, 1.99], [0.371, 1.99],
        [0.397, Math.PI], [0.25, Math.PI]], PAL.tealFlank, PAL.tealDeep);
      paint([[0.064, 2.95], [0.108, 2.55], [0.206, 2.32], [0.244, 2.51], [0.262, Math.PI],
        [0.079, Math.PI], [0.064, 2.95]], '#BBC9CC', '#677B8B', 2);
      oval(0.175, 2.72, 0.55, 0.16, '#E9EDCF', '#698288');
      for (const t of [0.12, 0.204, 0.41, 0.57, 0.68, 0.855]) {
        paint([[t, 2.25], [t + 0.013, 2.68], [t + 0.013, Math.PI]], null, SEAM, 1.8);
        for (const b of [2.52, 2.84]) oval(t + 0.02, b, 0.023, 0.026, '#BBC1C5', SEAM, 1);
      }
      for (const t of [0.43, 0.5, 0.56]) paint([[t, 0.78], [t + 0.007, 1.04]], null, SEAM, 1.7);

      // Turquoise stern cap, with two restrained divisions.
      panel(0, 0.036, 0, Math.PI, PAL.tealDeep, null);
      paint([[0.036, 0], [0.036, Math.PI]], null, SEAM);
      for (const b of [0.74, 1.64]) paint([[0.002, b], [0.035, b]], null, PAL.ink);
    }
    rolloff(pen, w, h, [[0, '#FFFFFF'], [0.12, '#FFFFFF'], [0.18, '#D6D9DC'],
      [0.24, '#A4A9AC'], [0.29, '#7A8085'], [0.35, '#959D9F'], [0.41, '#BBC4C6'], [0.5, '#DFE4E4'],
      [0.59, '#BBC4C6'], [0.65, '#959D9F'], [0.71, '#7A8085'], [0.76, '#A4A9AC'],
      [0.82, '#D6D9DC'], [0.88, '#FFFFFF'], [1, '#FFFFFF']]);
  });
}

function nacellePaint() {
  return canvasTexture(1024, 512, (pen, w, h) => {
    pen.fillStyle = '#F2F2ED';
    pen.fillRect(0, 0, w, h);
    for (const [a, b, color] of [[0, 0.063, '#7F729B'], [0.064, 0.105, '#08717E'], [0.928, 1, '#D694B1']]) {
      pen.fillStyle = color;
      pen.fillRect(a * w, 0, (b - a) * w, h);
    }
    for (const u of [0.017, 0.041, 0.101, 0.234, 0.69, 0.922]) {
      path(pen, [[u * w, 0], [u * w, h]], null, u < 0.12 ? '#555575' : '#7C818B', 2.5);
    }
    for (const v of [0.25, 0.75]) {
      path(pen, [[0.21 * w, (v - 0.086) * h], [0.66 * w, (v - 0.078) * h],
        [0.67 * w, (v + 0.065) * h], [0.24 * w, (v + 0.087) * h]], '#075F72', '#224C62', 3);
      for (const u of [0.34, 0.45, 0.56]) ellipse(pen, u * w, v * h, 12, 13, '#203844', '#6A9CA6');
    }
    for (const v of [0, 0.5, 1]) {
      path(pen, [[0.25 * w, (v - 0.115) * h], [0.63 * w, (v - 0.115) * h], [0.64 * w, (v + 0.115) * h],
        [0.25 * w, (v + 0.115) * h]], '#99D4D8', '#54828C', 3);
    }
    for (let i = 0; i < 6; i += 1) {
      const v = (i + 0.5) * h / 6;
      path(pen, [[0.74 * w, v - 24], [0.87 * w, v - 23], [0.883 * w, v + 23], [0.74 * w, v + 24]],
        '#322C64', '#2F2B44', 3);
      const pane = pen.createLinearGradient(0, v - 19, 0, v + 19);
      pane.addColorStop(0, '#A39EE1');
      pane.addColorStop(0.20, '#6E61C3');
      pane.addColorStop(1, '#463686');
      pen.fillStyle = pane;
      pen.fillRect(0.755 * w, v - 19, 0.106 * w, 38);
    }
    rolloff(pen, w, h, [[0, '#FFFFFF'], [0.13, '#FFFFFF'], [0.26, '#C6C8CE'],
      [0.41, '#9B9FA8'], [0.5, '#9FA2A9'], [0.59, '#9B9FA8'],
      [0.74, '#C6C8CE'], [0.87, '#FFFFFF'], [1, '#FFFFFF']]);
  });
}

// Trace the camera ray through a unit sphere inside a box. Stretching the box stretches the
// light along the nacelle, with a rounded profile that holds from the side and down the nozzle.
function burnVolume(edge, core, strength, blending) {
  return new THREE.ShaderMaterial({
    uniforms: {
      edge: { value: new THREE.Color(edge) },
      core: { value: new THREE.Color(core) },
      strength: { value: strength },
    },
    vertexShader: `
      varying vec3 surfaceAt;
      varying vec3 eyeAt;
      void main() {
        surfaceAt = position;
        eyeAt = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 edge;
      uniform vec3 core;
      uniform float strength;
      varying vec3 surfaceAt;
      varying vec3 eyeAt;
      void main() {
        vec3 ray = normalize(surfaceAt - eyeAt);
        vec3 closest = surfaceAt - dot(surfaceAt, ray) * ray;
        float density = 1.0 - dot(closest, closest);
        if (density <= 0.0) discard;
        vec3 color = mix(edge, core, smoothstep(0.22, 0.81, density));
        gl_FragColor = vec4(color, strength * smoothstep(0.0, 0.64, density));
        #include <colorspace_fragment>
      }`,
    transparent: true,
    blending,
    depthWrite: false,
    toneMapped: false,
  });
}


// The bow collar's bolt strip, as the code-built collar wore it.
function rimPaint() {
  return canvasTexture(128, 512, (pen, w, h) => {
    pen.fillStyle = '#08798C';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i += 1) {
      const y = (i + 0.5) * h / 14;
      ellipse(pen, w * 0.54, y, 6, 3.2, '#B5CED1', '#284C64');
      if (i % 2 === 0) path(pen, [[0, y - 13], [w, y - 13]], null, '#154759');
    }
    pen.fillStyle = '#235466';
    pen.fillRect(w - 8, 0, 8, h);
  });
}

function finPaint() {
  return canvasTexture(32, 128, (pen, w, h) => {
    const light = pen.createLinearGradient(0, 0, w, h);
    light.addColorStop(0, '#9BA5A9');
    light.addColorStop(0.48, '#B1B7B9');
    light.addColorStop(0.91, '#C2C8C8');
    light.addColorStop(1, '#DBDDDA');
    pen.fillStyle = light;
    pen.fillRect(0, 0, w, h);
  });
}

function bowlPaint() {
  return canvasTexture(128, 128, (pen, w, h) => {
    const light = pen.createRadialGradient(0.55 * w, 0.63 * h, 3, 0.52 * w, 0.53 * h, 0.56 * w);
    light.addColorStop(0, '#FFFCEC');
    light.addColorStop(0.53, '#FFF2C2');
    light.addColorStop(0.84, '#B57124');
    light.addColorStop(1, '#563017');
    pen.fillStyle = light;
    pen.fillRect(0, 0, w, h);
  }, true);
}


// A drawn skin laid on a mesh of the model by position: uv(x, y, z) gives each vertex its place on
// the picture, as the code-built part had it. The model's own uv (metres) is replaced.
function laid(object, uv) {
  const { position } = object.geometry.attributes;
  const out = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 1) out.set(uv(position.getX(i), position.getY(i), position.getZ(i)), i * 2);
  object.geometry = object.geometry.clone();
  object.geometry.setAttribute('uv', new THREE.BufferAttribute(out, 2));
}

const around = (x, y) => (Math.atan2(x, y) / TAU + 1) % 1;  // a bearing from the crown, 0 to 1

// Today's toon paint with Blender's baked shade under it: a copy of the shared material, so the
// rooms' meshes (with no baked shade) keep theirs.
function baked(material) {
  const copy = material.clone();
  copy.vertexColors = true;
  return copy;
}
const shade = (color, under, options = {}) => baked(cel(color, { emissive: under, ...options }));

// Every paint name of the model, in today's colours and finishes.
function paints() {
  const finish = std('#D6DCDF', { rough: 0.74, metal: 0.12, emissive: '#E2E5E3', ei: 0.47, flat: false });
  finish.map = hullPaint();
  finish.emissiveMap = finish.map;
  finish.vertexColors = true;
  const plate = finish.clone();                    // the second plating: the hull's own finish, a shade darker
  plate.color.set('#C9CFD2');
  const bowl = lit(PAL.amberDeep).clone();
  bowl.map = bowlPaint();
  return {
    hull: finish,
    seam: shade('#82837F', '#202224'),
    plate2: plate,
    belly: shade('#BBC9CC', '#22282B'),
    teal: shade(PAL.teal, '#06323D'),
    teal_deep: shade(PAL.tealDeep, '#06242E'),
    teal_flank: shade(PAL.tealFlank, '#062A33'),
    teal_pale: shade(PAL.tealPale, '#1F4448'),
    teal_seam: shade('#095A6D', '#042029'),
    cone: shade('#72B9C0', '#173136'),
    collar: shade(WHITE, '#061F27', { map: rimPaint() }),
    pod: shade('#71AFB5', '#193B40'),
    fin: shade(WHITE, '#1E2329', { map: finPaint() }),
    steel: shade('#42758F', '#1B3744'),
    white: shade(WHITE, '#27252D', { map: nacellePaint() }),
    pink: shade('#DDAFC4', '#482C44'),
    violet: shade('#7F729B', '#28203A'),
    window: shade('#6E61C3', '#2A2260'),
    window_frame: shade('#322C64', '#141028'),
    throat: lit('#312748').clone(),
    slot: shade('#1A2333', '#0A0F18'),
    pipe: shade('#8393A4', '#1D2636'),
    sleeve: shade('#A9B6C4', '#263140'),
    well: shade('#344A63', '#1B2940', { side: THREE.DoubleSide }),
    joint: shade('#36576B', '#162B39'),
    turret: shade('#357C8B', '#0B3545'),
    barrel: shade('#ACC0C2', '#1D2429'),
    gear: shade('#B7BDBF', '#2D3035'),
    gear_dark: shade('#3E4852', '#1E252C'),
    chrome: shade('#C5CFD1', '#303335'),
    pad: shade(PAL.tealDeep, '#06242E'),
    pad_face: shade('#4A8A8C', '#16302F'),
    glass: shade('#384D5D', '#0E1820'),
    lit_cream: baked(cel('#E7E2B2', { emissive: '#8B7948' })),
    lit_bowl: bowl,
    lit_red: lit('#FF251F').clone(),
    lit_green: shade('#51C653', '#267529'),
    lit_cyan: shade('#67D2D8', '#196D81'),
  };
}

function nacelles(made, paint) {
  const sidePorts = shade('#434657', '#181D23');
  const volume = new THREE.BoxGeometry(2, 2, 2);
  const plume = burnVolume('#7655E2', '#F8F3FF', 0.97, THREE.AdditiveBlending);
  const fire = burnVolume('#F7A02F', '#FFF2A9', 0.94, THREE.NormalBlending);
  const flames = [], spill = [], intakes = [];
  for (const name of ['nacelle_l', 'nacelle_r']) {
    const pod = made.nodes[name];
    pod.traverse((child) => {
      if (!child.isMesh) return;
      if (child.material === paint.glass) child.material = sidePorts;
      if (child.material === paint.white) laid(child, (x, y, z) => [z / LONG, around(x, y)]);
      if (child.material === paint.lit_bowl) laid(child, (x, y) => [0.5 + x / (2 * BOWL), 0.5 + y / (2 * BOWL)]);
    });
    const amber = glow(pod, '#FFB94F', 2.75, 0, 0, 1.055 * LONG, 0.72);
    amber.name = 'dodgers-nacelle-spill';
    amber.visible = false;
    spill.push(amber);
    const intake = mesh(pod, 'dodgers-nacelle-amber', volume, fire, [0, 0, 1.025 * LONG]);
    intake.scale.set(0.54, 0.48, 0.54);
    intake.visible = false;
    intakes.push(intake);
    const flame = group(pod, 'dodgers-nacelle-flame', [0, 0, -0.045]);
    flame.visible = false;
    const exhaust = mesh(flame, '', volume, plume, [0, 0, -0.41]);
    exhaust.scale.set(0.73, 0.66, 0.59);
    flames.push(flame);
  }
  return { nacelleGlow: paint.lit_bowl, nacelleMouth: paint.throat, nacelleFlames: flames, nacelleSpill: spill, nacelleAmber: intakes, nacellePorts: sidePorts };
}

// The body's drawn skins laid on the model, and the glows the model cannot hold.
function body(made, paint) {
  const capY = axisAt(0.956) + 0.025;
  const collar = [];
  made.nodes.body.children.forEach((child) => {
    if (!child.isMesh) return;
    if (child.material === paint.hull || child.material === paint.plate2) laid(child, (x, y, z) => {
      const t = (z - BODY.tail) / LENGTH;
      return [t, around(x, y - axisAt(clamp(t)))];
    });
    if (child.material === paint.fin) laid(child, (x, y, z) => [clamp((z + 12.4) / 8.7), clamp((y - FIN_ROOT) / 2.85)]);
    if (child.material === paint.collar) collar.push(child);
  });
  for (const child of collar) {
    const zs = child.geometry.attributes.position.array.filter((_, i) => i % 3 === 2);
    const [lo, hi] = [Math.min(...zs), Math.max(...zs)];
    laid(child, (x, y, z) => [(z - lo) / Math.max(hi - lo, 1e-3), around(x, y - capY)]);
  }
  const shell = made.nodes.body;
  glow(shell, '#FF382D', 0.66, 0, top(0.562) + 0.1 + 0.067, atT(0.562), 0.82);
  for (const s of SIDES) {
    const flank = (t, b, lift) => skin(t, s * b, lift);
    for (const t of LAMP_T) glow(shell, '#FFF0B5', 0.98, ...flank(t, 2.15, 0.20), 0.72);
    for (const t of SMALL_T) glow(shell, '#FFF0B5', 0.37, ...flank(t, 2.14, 0.10), 0.62);
  }
}

function turret(made, paint) {
  const slide = made.nodes.turret_stalk;
  const cover = made.nodes.turret_cover;
  const ball = made.nodes.turret_head;
  const white = shade('#DFE1DD', '#24262A');
  ball.traverse((child) => {
    if (child.isMesh && child.material === paint.white) child.material = white;
  });
  for (const node of [slide, cover]) node.userData.rest = node.position.clone();
  const flash = group(ball, 'dodgers-turret-flash');
  const flashMaterial = lit('#A4F9FF', { additive: true, opacity: 0 });
  const flashHalo = lit('#43EAFE', { additive: true, opacity: 0 });
  const haloMap = canvasTexture(256, 32, (pen, w, h) => {
    const fade = pen.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, '#FFFFFF00');
    fade.addColorStop(0.34, '#FFFFFF40');
    fade.addColorStop(0.50, '#FFFFFFFF');
    fade.addColorStop(0.66, '#FFFFFF40');
    fade.addColorStop(1, '#FFFFFF00');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, w, h);
  }, true);
  flashHalo.map = haloMap;
  flashHalo.side = THREE.DoubleSide;
  for (const s of SIDES) {
    const at = [s * 0.36, -0.026, 1.024];
    mesh(flash, '', spin([[0, 0.012], [4, 0.007]], 5), flashMaterial, at);
    const strip = new THREE.PlaneGeometry(4, 0.16);
    strip.rotateY(Math.PI / 2);
    for (const angle of [0, Math.PI / 2]) {
      const streak = mesh(flash, '', strip, flashHalo, [at[0], at[1], at[2] + 2]);
      streak.rotation.z = angle;
    }
    mesh(flash, '', new THREE.SphereGeometry(0.052, 6, 4), flashMaterial, at);
  }
  const parts = { slide, cover, ball, flash, flashMaterial, flashHalo };
  turretPose({ turret: parts });
  return parts;
}

// Frame 10's trails are an exterior pose for the reference camera.
export function turretPose(parts, { deploy = 0, flash = 0 } = {}) {
  const turret = parts?.turret;
  if (!turret) return;
  const open = smooth(deploy);
  const pulse = clamp(flash) * open;
  turret.slide.visible = open > 0.02;
  turret.slide.position.y = turret.slide.userData.rest.y + STROKE * (1 - open);
  turret.cover.visible = open < 0.93;
  turret.cover.position.y = turret.cover.userData.rest.y + 0.15 * open;
  turret.cover.position.z = turret.cover.userData.rest.z - 0.44 * open;
  turret.ball.rotation.x = 0.12 + pulse * 0.26;
  turret.flash.visible = pulse > 0.01;
  turret.flashMaterial.opacity = 0.94 * pulse;
  turret.flashHalo.opacity = 0.75 * pulse;
}

// Each mesh of the model keeps the name of its paint (userData.paint), as the tests and the
// boarding look for them.
export function build(g) {
  const paint = paints();
  const named = new Map(Object.entries(paint).map(([name, material]) => [material, name]));
  const made = hull(g, BYTES, paint);
  made.root.traverse((child) => {
    if (!child.isMesh) return;
    child.userData.paint = named.get(child.material);
    const lamp = child.material.isMeshBasicMaterial || /^lit_|glass|window/.test(child.userData.paint ?? '');
    child.castShadow = !lamp;
    child.receiveShadow = false;                     // today's hull took no shadow: the hall's posts laid dark hoops on it
  });
  body(made, paint);
  const drive = nacelles(made, paint);
  const gear = legs(made, { gear_n: [0, 1.8985, 9.32], gear_l: [1.15, 2.7236, -4.12], gear_r: [-1.15, 2.7236, -4.12] });
  const { pad } = grounded(made, ['pad']);
  return { ...drive, landingGear: Object.values(gear), turret: turret(made, paint), deck: made.nodes.pad, deckGround: pad };
}

export function engines(parts, { phase = 'docked', flight = 1, flash = 0 } = {}, t = 0) {
  if (!parts?.nacelleFlames) return;
  const on = phase !== 'docked';
  const burn = clamp(flight);
  parts.nacelleGlow.color.set(on ? '#FFE58D' : '#8A5A2A');  // cold: dim amber glass, a lamp that is off
  parts.nacelleMouth.color.set(on ? '#7863BB' : '#312748');
  parts.nacellePorts.color.set(on ? '#DAD5B7' : '#434657');
  parts.nacellePorts.emissive.set(on ? '#A88545' : '#181D23');
  parts.nacelleSpill.forEach((halo) => {
    halo.visible = on;
    halo.material.opacity = 0.33 + 0.16 * burn;
  });
  parts.nacelleAmber.forEach((volume) => {
    volume.visible = on;
    volume.scale.z = 0.44 + 0.18 * burn;
  });
  parts.nacelleFlames.forEach((flame, i) => {
    flame.visible = on;
    const flicker = 1 + 0.045 * Math.sin(23 * t + i * 1.7);
    const swell = 1 + 0.035 * Math.sin(17.7 * t + i * 2.3);
    flame.scale.set(swell * 0.86, swell * 0.86, clamp((1.5 + 1.2 * burn) * flicker, 1.5, 3));
  });
  const inOrbit = phase === 'orbit' && parts.landingGear.every((gear) => !gear.visible);
  turretPose(parts, { deploy: inOrbit ? 1 : 0, flash: inOrbit ? flash : 0 });
}
