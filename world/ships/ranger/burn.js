// The Ranger's run up to the planet, as seen through its window band and on the hull camera: what
// lies outside from the moment it clears the hangar until it comes out over the planet, or back
// at the station (interior.flight, contract.md, "Flying from inside"). The Ranger has no jump
// drive, so this is a burn, and it is Interstellar's look: silent, black, one hard sun and no
// fill, stars that barely move. The nose thrusters puff as it separates, the main engines light
// with a kick and a warm wash up the hull, it rolls slowly through the burn as the film keeps
// showing it, and the planet grows from a small disc to fill the lower half of the view; the nose
// thrusters puff again as it brakes and pitches the planet's limb under the windows. Coming home
// the planet slides down out of the windows and the stars roll back.
//
// It is drawn in its own coordinates: the ship at the origin, its nose toward -z (the hull's x and
// z turned round). The Ranger itself is in it, as hull.js builds it, so its white back and nose
// show past the windows and on the hull camera. Everything far is carried along with the eye
// that looks at it. What it looks like depends on p alone: stars are placed by a hash of their
// number, and each picture sets only a few numbers.
import { THREE, std, glow, canvasTex } from '../../../storyboard/rig.js';
import { kit as paintKit } from '../../../storyboard/shipkit.js';
import { build as hull, engines } from './hull.js';
import { PAINT, ACCENT, compact } from './kit.js';
import { LAYOUT } from './plan.js';

export const SECONDS = { out: 12, home: 16 };
const SKY = 9000;                                    // the stars' shell
const STARS = 1800;
const ROLL = (25 * Math.PI) / 180;                   // the slow roll through the burn
const KICK = (0.4 * Math.PI) / 180;                  // the stars' lurch as the main engines light
const PLANET = { r: 1000, far: 76000, near: 1120 };  // its radius, and how far off it is at the burn's start and end
// Where the planet's limb stands above the line ahead, in radians, and how far it is off to the
// side, at the burn's start and end: a small disc low and to one side, then under the windows.
const LIMB = { from: -0.03, to: 0.14 };
const SIDE = { from: 0.16, to: 0.0 };
const SUN = new THREE.Vector3(-0.8, 0.35, -0.2).normalize();                  // off to one side, never ahead
const RCS_OUT = 2.2;
const MOTHER = { r: 32, modules: 12 };

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const bump = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k > 0 && k < 1 ? Math.sin(Math.PI * k) : 0;
};
// A fixed scatter: the same number every time for the same i.
const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// The station only opens after the collar has sealed. The lips share their
// center at capture and separate along the local dorsal axis.
export function dockingAt(p, outbound = true) {
  const q = clamp(p);
  if (outbound) {
    if (q > 0.20) return { state: 'clear', gap: 0, iris: 0, spin: 0 };
    return { state: q < 0.032 ? 'seal' : 'release', gap: 84 * ease(0.032, 0.20, q), iris: 0, spin: 0 };
  }
  if (q < 0.44) return { state: 'clear', gap: 0, iris: 0, spin: 0 };
  if (q < 0.63) {
    const approach = 1 - ease(0.44, 0.63, q);
    return { state: 'approach', gap: 84 * approach, iris: 0, spin: 1.6 * approach };
  }
  if (q < 0.67) return { state: 'seal', gap: 0, iris: 0, spin: 0 };
  if (q < 0.95) return { state: 'open', gap: 0, iris: ease(0.67, 0.72, q) * (1 - ease(0.91, 0.95, q)), spin: 0 };
  return { state: 'release', gap: 20 * ease(0.95, 1, q), iris: 0, spin: 0 };
}

// Use the hull's own engines on the craft that the hangar tracks.
export function hangarBurn(runEngines, parts, _intensity, state = 'docked', progress = 0) {
  if (state === 'lifting') runEngines(parts, { phase: 'lift', flight: progress });
  else if (state === 'outbound' || state === 'inbound' || state === 'arriving') runEngines(parts, { phase: 'jump', flight: 1 });
  else if (state === 'landing' && progress < 1) runEngines(parts, { phase: 'land', flight: 1 - progress });
  else runEngines(parts, { phase: 'docked' });
}

// The exterior cuts carry the two film landings into the existing sortie.
export function surfaceAt(p, outbound) {
  const start = outbound ? 0.76 : 0.18;
  const end = outbound ? 0.90 : 0.35;
  if (p < start || p >= end) return null;
  const q = (p - start) / (end - start);
  if (outbound) {
    const approach = 0.6 * (1 - ease(0, 0.14, q));
    const lift = 1.55 * ease(0.22, 0.68, q);
    return { kind: 'water', q, height: approach - 0.12 + lift, gear: ease(0.30, 0.74, q), ignition: bump(0.19, 0.59, q) };
  }
  const height = 0.85 * (1 - ease(0, 0.38, q)) + 1.8 * ease(0.67, 1, q);
  return { kind: 'ice', q, height, gear: 1 - ease(0, 0.34, q) + 0.55 * ease(0.79, 1, q), ignition: 0 };
}

function surfaceMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ice: { value: 0 }, drift: { value: 0 }, flare: { value: 0 }, rear: { value: 0 } },
    vertexShader: `
      varying vec2 land;
      uniform float drift;
      uniform float ice;
      void main() {
        vec3 p = position;
        land = position.xz;
        vec2 w = land + vec2(0., drift);
        float swell = sin(w.x * .18 + w.y * .43) + .45 * sin(w.x * .70 - w.y * .40);
        float footwell = smoothstep(13., 30., length(land));
        p.y += swell * mix(.13, .38 * footwell, ice);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }
    `,
    fragmentShader: `
      varying vec2 land;
      uniform float drift;
      uniform float ice;
      uniform float flare;
      uniform float rear;
      void main() {
        vec2 w = land + vec2(0., drift);
        float wave = sin(w.x * .42 + w.y * .77 + 1.1 * sin(w.x * .84 - w.y * 1.3));
        float grain = sin(w.x * 4.3 + w.y * 6.1) * sin(w.x * 9.4 - w.y * 3.8);
        float foam = smoothstep(.82, .97, wave + grain * .21);
        vec3 water = vec3(.080, .115, .126) + .085 * wave + .21 * foam;
        vec3 ground = vec3(.30, .33, .34) + .105 * wave + .055 * grain + .19 * foam;
        vec3 base = mix(water, ground, ice);
        vec2 wake = vec2(abs(land.x) - 2.65, land.y - rear - 5.);
        float wash = exp(-dot(wake * vec2(.26, .085), wake * vec2(.26, .085)));
        float glint = pow(clamp(.52 + .31 * wave + .24 * grain, 0., 1.), 3.);
        base += vec3(1.75, .91, .42) * flare * wash * (.24 + 1.4 * glint);
        vec3 mist = vec3(.32, .36, .37);
        gl_FragColor = vec4(mix(base, mist, smoothstep(42., 225., length(land))), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

// How far into the run the ship has rolled at p, in radians: into the roll through the burn and
// level again as it brakes.
export function roll(p) {
  const q = clamp(p);
  return ROLL * bump(0.12, 0.92, q) ** 1.5;
}

// How the planet lies at p of the run out: its distance, how high its limb stands above the line
// ahead and how far it is off to the side, in radians.
export function planetAt(p) {
  const q = clamp(p);
  const k = ease(0.1, 0.9, q);
  const far = PLANET.far * (PLANET.near / PLANET.far) ** k;
  const limb = LIMB.from + (LIMB.to - LIMB.from) * ease(0.15, 1, q);
  return { far, limb, side: SIDE.from + (SIDE.to - SIDE.from) * k, size: Math.asin(PLANET.r / far) };
}

// The puffs of the nose thrusters: separating from the hangar, and braking at the end.
export function puff(p) {
  const q = clamp(p);
  return Math.max(bump(0, 0.08, q), bump(0.82, 0.9, q), bump(0.88, 0.97, q) * 0.7);
}

// How the burn lights a room that looks out on it: the hard sun, warmer as the main engines
// light, the planet's blue-grey as it fills the view; going home the other way.
export function shine(p, outbound = true) {
  const q = outbound ? clamp(p) : 1 - clamp(p);
  return { amount: 0.12 + 0.18 * bump(0.08, 0.3, q) + 0.2 * ease(0.5, 1, q), color: q < 0.3 ? '#FFE6C4' : '#C8D6E4' };
}

// The planet's face: a cold blue-grey world of ocean and cloud, as the film's are.
let painted = null;
function planetFace(pen, w, h) {
  const image = pen.createImageData(w, h);
  if (!image?.data) return;                         // a canvas that draws nothing, as the check has
  if (painted?.length === image.data.length) {
    image.data.set(painted);
    pen.putImageData(image, 0, 0);
    return;
  }
  for (let y = 0; y < h; y += 1) {
    const lat = (0.5 - y / h) * Math.PI;
    for (let x = 0; x < w; x += 1) {
      const lon = (x / w) * Math.PI * 2;
      const swell = Math.sin(lon * 3 + Math.sin(lat * 4) * 1.5) * Math.cos(lat * 5 - lon) * 0.5 + 0.5;
      const cloud = Math.max(0, Math.sin(lon * 5 + Math.sin(lat * 9) * 2.2) * Math.cos(lat * 7 + lon * 2) - 0.25) * 1.5 + Math.max(0, Math.abs(lat) - 1.2) * 3;
      let r = 40 + 26 * swell;
      let g = 62 + 30 * swell;
      let b = 86 + 34 * swell;
      const c = Math.min(1, cloud);
      r += (232 - r) * c;
      g += (236 - g) * c;
      b += (240 - b) * c;
      const i = (y * w + x) * 4;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = 255;
    }
  }
  painted = image.data.slice();
  pen.putImageData(image, 0, 0);
}

// The air at the limb: a thin bright ring, clear in the middle.
const RIM = 0.9;
function airRing(pen, w, h) {
  const r = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,0)');
  r.addColorStop(RIM - 0.06, 'rgba(255,255,255,0)');
  r.addColorStop(RIM - 0.015, 'rgba(255,255,255,0.3)');
  r.addColorStop(RIM, 'rgba(255,255,255,1)');
  r.addColorStop(RIM + 0.02, 'rgba(255,255,255,0.15)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = r;
  pen.fillRect(0, 0, w, h);
}

export function create({
  outbound = true,
  buildHull = hull,
  runEngines = engines,
  collar = LAYOUT.collar,
  outlets = LAYOUT.engines.map(({ at }) => at),
  thrusters = LAYOUT.thrusters,
  onDock,
  surfaceBeats = false,
} = {}) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  const space = new THREE.Color('#000002');
  const mist = new THREE.Color(0.32, 0.36, 0.37);
  scene.background = space;
  const carried = new THREE.Group();
  scene.add(carried);
  const sky = new THREE.Group();                    // what the ship rolls and pitches against: stars, planet, sun
  sky.rotation.order = 'ZYX';
  carried.add(sky);
  const geometries = [];
  const materials = [];
  const textures = [];
  const keep = (thing) => {
    if (thing.isBufferGeometry) geometries.push(thing);
    else if (thing.isTexture) textures.push(thing);
    else materials.push(thing);
    return thing;
  };

  // One hard sun, and a breath of light so the shadowed hull is not a hole; the engines' warm
  // wash up the hull from behind as they light.
  const sun = new THREE.DirectionalLight('#FFFFFF', 3.0);
  sun.position.copy(SUN).multiplyScalar(100);
  sky.add(sun);
  sky.add(sun.target);
  scene.add(new THREE.HemisphereLight('#1A2230', '#000000', 0.12));
  const wash = new THREE.DirectionalLight('#FFC890', 0);
  wash.position.set(0, -2, 30);
  scene.add(wash);
  const disc = glow(sky, '#FFFFFF', 520, SUN.x * 8000, SUN.y * 8000, SUN.z * 8000, 0.95);
  disc.material.depthTest = true;

  // The stars: points on a shell all round, a pixel across, few bright.
  const spread = new Float32Array(STARS * 3);
  const shades = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i += 1) {
    const u = 2 * hash(i * 3 + 11) - 1;
    const a = hash(i * 3 + 12) * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    spread.set([r * Math.cos(a) * SKY, u * SKY, r * Math.sin(a) * SKY], i * 3);
    const k = 0.25 + 0.75 * hash(i * 3 + 13) ** 3;
    shades.set([k * 0.94, k * 0.96, k], i * 3);
  }
  const field = keep(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const stars = new THREE.Points(field, keep(new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: false, vertexColors: true, depthWrite: false, toneMapped: false })));
  stars.frustumCulled = false;
  sky.add(stars);

  // The planet, lit hard from one side, half in shadow, with the thin bright air at its limb.
  const planet = new THREE.Group();
  sky.add(planet);
  const planetSkin = keep(std('#FFFFFF', { rough: 0.9, flat: false }));
  planetSkin.map = keep(canvasTex(512, 256, planetFace));
  const ball = new THREE.Mesh(keep(new THREE.SphereGeometry(PLANET.r, 64, 32)), planetSkin);
  ball.rotation.set(0.4, 0.8, 0);
  planet.add(ball);
  const air = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), keep(new THREE.MeshBasicMaterial({
    map: keep(canvasTex(256, 256, airRing)),
    color: '#9CC2E8',
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
  })));
  air.frustumCulled = false;
  planet.add(air);

  // The Ranger itself, turned to fly toward -z, its main engines burning.
  const ship = new THREE.Group();
  ship.rotation.y = Math.PI;
  scene.add(ship);
  const m = paintKit(ACCENT, PAINT);
  const parts = buildHull(ship, m);
  parts.poseGear?.(1);
  ship.traverse((child) => {
    if (!parts.poseGear && child.userData.gear) child.visible = false;
    if (child.isMesh) child.castShadow = child.receiveShadow = false;
  });

  // The ring and docking arm share their origin at the face of the mating lip.
  const mother = new THREE.Group();
  mother.name = 'ranger-endurance-mate';
  scene.add(mother);
  const hullGrey = keep(std('#C9CED3', { rough: 0.7, metal: 0.2 }));
  hullGrey.emissive.set('#1E2226');
  const darkGrey = keep(std('#3A3F45', { rough: 0.8 }));
  const add = (geometry, material, x, y, z, bearing = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = bearing;
    mother.add(mesh);
  };
  const module = keep(new THREE.BoxGeometry(9, 6, 12));
  const tube = keep(new THREE.CylinderGeometry(1.2, 1.2, 9, 8).rotateZ(Math.PI / 2));
  const spoke = keep(new THREE.CylinderGeometry(0.9, 0.9, MOTHER.r - 6, 8).rotateX(Math.PI / 2));
  const ringHeight = 17;
  for (let i = 0; i < MOTHER.modules; i += 1) {
    const a = (i / MOTHER.modules) * Math.PI * 2;
    add(module, hullGrey, Math.sin(a) * MOTHER.r, ringHeight, Math.cos(a) * MOTHER.r, a);
    const b = a + Math.PI / MOTHER.modules;
    add(tube, darkGrey, Math.sin(b) * MOTHER.r * 0.97, ringHeight, Math.cos(b) * MOTHER.r * 0.97, b);
  }
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    add(spoke, darkGrey, Math.sin(a) * (MOTHER.r / 2 + 1), ringHeight, Math.cos(a) * (MOTHER.r / 2 + 1), a);
  }
  add(keep(new THREE.CylinderGeometry(4, 3.2, 5, 12)), hullGrey, 0, ringHeight, 0);
  const arm = keep(new THREE.CylinderGeometry(1.5, collar.radius + 0.22, 14, 16, 1, true));
  add(arm, hullGrey, 0, 7.4, 0);
  const duct = keep(darkGrey.clone());
  duct.side = THREE.BackSide;
  add(keep(new THREE.CylinderGeometry(1.39, collar.radius + 0.10, 14, 16, 1, true)), duct, 0, 7.4, 0);
  add(keep(new THREE.CylinderGeometry(collar.radius + 0.18, collar.radius + 0.10, 0.42, 16, 1, true)), darkGrey, 0, 0.21, 0);
  add(keep(new THREE.TorusGeometry(collar.radius + 0.055, 0.05, 4, 16).rotateX(Math.PI / 2)), hullGrey, 0, 0.05, 0);
  const armLight = keep(new THREE.MeshBasicMaterial({ color: '#BDD2D7' }));
  const strip = keep(new THREE.BoxGeometry(0.06, 0.9, 0.12));
  for (const side of [-1, 1]) add(strip, armLight, side * (collar.radius + 0.055), 0.95, 0);
  compact(mother);
  const [mateX, mateY, mateZ] = collar.at;
  const surface = surfaceBeats ? new THREE.Mesh(
    keep(new THREE.PlaneGeometry(500, 500, 14, 14).rotateX(-Math.PI / 2)),
    keep(surfaceMaterial()),
  ) : null;
  if (surface) {
    surface.name = 'ranger-landing-surface';
    surface.visible = false;
    scene.add(surface);
    surface.material.uniforms.rear.value = -outlets[0][2];
  }

  // Broad warm glare at ignition, turbulent around the two main exhaust outlets.
  const exhaust = outlets.flatMap(([x, y, z], bay) =>
    Array.from({ length: 5 }, (_, i) => {
      const haze = glow(scene, i < 2 ? '#FFF0D7' : '#FFA962', 1, -x, y, -z, 0);
      haze.material.depthWrite = false;
      return { haze, x: -x, y, z: -z, seed: bay * 5 + i };
    }));

  // The nose thrusters' puffs: white gas jetting out sideways from the ports either side of the
  // nose, spreading and fading.
  const puffs = thrusters.map(([port, y, fore]) => {
    const x = -port;
    const z = -fore;
    const sprite = glow(scene, '#F4F6F8', 0.5, x, y, z, 0);
    sprite.material.depthWrite = false;
    return { sprite, at: new THREE.Vector3(x, y, z), way: Math.sign(x) };
  });

  const eye = new THREE.Vector3();
  const place = (q, out) => {
    const { far, limb, side, size } = planetAt(q);
    // The planet's middle lies `size` under its limb, so its top edge stands at `limb`.
    const below = limb - size;
    planet.position.set(-Math.sin(side) * far * Math.cos(below), Math.sin(below) * far, -Math.cos(side) * far * Math.cos(below));
    const air0 = (PLANET.r * far) / Math.sqrt(far * far - PLANET.r * PLANET.r);
    air.scale.setScalar((2 * air0) / RIM);
    const lurch = out ? KICK * bump(0.08, 0.15, q) : 0;
    sky.rotation.set(lurch, 0, roll(q));
  };
  place(outbound ? 0 : 1, outbound);
  return {
    scene,
    seconds,
    depth: { near: 0.5, far: 90000 },
    exterior(p, camera) {
      const dock = dockingAt(p, outbound);
      onDock?.(dock);
      const contact = outbound ? p <= 0.20 : (p >= 0.44 && p < 0.72) || p >= 0.91;
      const orbit = outbound && p >= 0.91 && p < 0.99;
      const pass = surfaceBeats && surfaceAt(p, outbound);
      if (pass) {
        const { q, height } = pass;
        if (outbound && q > 0.62) {
          camera.position.set(-6 + q, 2.6 + height, -3 - q * 10);
          camera.lookAt(0, 1.45 + height, -1.0);
        } else {
          camera.position.set(outbound ? 10 : -11, 1.60 + height * 0.45, outbound ? 22 - 5 * q : 13 - 3 * q);
          camera.lookAt(0, 1.05 + height, outbound ? 4 : 1);
        }
      } else if (contact) {
        const wide = Math.min(dock.gap, 25) / 25;
        camera.position.set(12 + 23 * wide, 8 + 17 * wide, 17 + 13 * wide);
        camera.lookAt(-mateX, mateY + 1.8 + 15 * wide, -mateZ);
      } else if (orbit) {
        camera.position.set(-3.9, 3.9, 3.5);
        camera.lookAt(1.0, 2.2, -15);
      } else {
        return false;
      }
      if (camera.far < 90000) {
        camera.far = 90000;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld(true);
      return true;
    },
    frame(p, camera, out = outbound) {
      const q = clamp(p);
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      // Coming home it plays the other way: the planet slides down and away, the roll unwinds.
      const w = out ? q : 1 - q;
      place(w, out);
      carried.updateMatrixWorld(true);
      air.lookAt(eye);
      // The planet's light on the hull fades over the last of the way home.
      planet.visible = out || q < 0.95;
      planetSkin.color.setScalar(out ? 1 : 1 - ease(0.85, 1, q));
      wash.intensity = out ? 1.6 * bump(0.08, 0.2, q) + 0.25 * ease(0.15, 0.3, q) * (1 - ease(0.82, 0.9, q)) : 0.25 * (1 - ease(0.7, 1, q));
      const contact = dockingAt(q, out);
      const pass = surface && surfaceAt(q, out);
      ship.position.y = pass?.height ?? 0;
      if (surface) {
        surface.visible = Boolean(pass);
        const { uniforms } = surface.material;
        if (pass) {
          const ice = pass.kind === 'ice';
          surface.position.y = ice ? 0 : -0.15;
          uniforms.ice.value = ice ? 1 : 0;
          uniforms.drift.value = ice ? 0 : -38 * pass.q ** 2;
          uniforms.flare.value = pass.ignition;
        }
        scene.background = pass ? mist : space;
        stars.visible = !pass;
        disc.visible = !pass;
        sun.position.copy(SUN).multiplyScalar(100);
        if (pass) sun.position.y = 115;
        planet.visible = !pass && planet.visible;
        air.visible = !pass;
        parts.poseGear?.(pass?.gear ?? 1);
      }
      mother.visible = contact.state !== 'clear';
      mother.position.set(-mateX, mateY + contact.gap, -mateZ);
      mother.rotation.y = contact.spin;
      parts.poseDock?.(contact);
      onDock?.(contact);
      const burning = out ? q > 0.065 && q < 0.88 : q < 0.44;
      if (pass?.kind === 'ice') {
        const lift = pass.q >= 0.55;
        runEngines(parts, { phase: lift ? 'lift' : 'land', flight: lift ? 0.45 * ease(0.55, 1, pass.q) : 0.5 * (1 - ease(0, 0.38, pass.q)), surface: 'ice' });
      } else if (pass) {
        const lifting = pass.q >= 0.19;
        runEngines(parts, { phase: lifting ? 'lift' : 'land', flight: lifting ? ease(0.19, 0.59, pass.q) : 0, surface: 'water' });
        wash.intensity = 2.3 * pass.ignition;
      } else {
        runEngines(parts, { phase: burning ? 'jump' : 'orbit' });
      }
      const ignition = pass?.ignition ?? (out ? bump(0.065, 0.16, q) : 0);
      const drift = pass ? ease(0.19, 0.59, pass.q) : ease(0.065, 0.16, q);
      for (const { haze, x, y, z, seed } of exhaust) {
        haze.visible = ignition > 0.003;
        haze.material.opacity = ignition * (0.63 + 0.36 * hash(seed + 41));
        const swirl = Math.sin(q * 95 + seed * 1.7);
        haze.position.set(x + (hash(seed + 32) - 0.5) * drift * 5.8, y + ship.position.y + (hash(seed + 47) - 0.38) * drift * 4 + 0.2 * swirl, z + drift * (2 + hash(seed + 90) * 7));
        haze.scale.setScalar(1.25 + drift * (5.8 + hash(seed + 52) * 3));
      }
      const k = out ? puff(q) : Math.max(bump(0, 0.08, q), bump(0.85, 0.95, q));
      const spread = out ? (q < 0.5 ? clamp(q / 0.08) : clamp((q - 0.82) / 0.15)) : clamp(q < 0.5 ? q / 0.08 : (q - 0.85) / 0.1);
      for (const { sprite, at, way } of puffs) {
        sprite.material.opacity = 0.75 * k;
        sprite.visible = k > 0.003;
        sprite.position.copy(at).x += way * RCS_OUT * spread;
        sprite.scale.setScalar(0.4 + 1.6 * spread);
      }
    },
    dispose() {
      onDock?.(null);
      mother.traverse((child) => {
        if (child.isMesh) child.geometry.dispose();
      });
      for (const g of geometries) g.dispose();
      for (const mat of materials) mat.dispose();
      for (const t of textures) t.dispose();
      ship.traverse((child) => {
        if (!child.isMesh) return;
        child.geometry.dispose();
        child.material.map?.dispose();
        child.material.dispose();
      });
      // The sprites' geometry and glow picture are three.js's and rig.js's own, shared with every
      // other sprite: only their materials are freed.
      scene.traverse((child) => {
        if (child.isSprite) child.material.dispose();
      });
    },
  };
}
