// The Tug's run up from the yard to the work, as seen through the cab's windows and on the arm
// camera (interior.flight, contract.md, "Flying from inside"). A tug has no jump drive: this is a
// long, heavy burn on its three mains. It lifts off its belly thrusters, the mains light with a
// shove and a hot wash up the hull from behind, it rolls a little as it settles onto its heading,
// and the world it works over swells from a small rust-coloured disc to fill the lower windows,
// with a ring of yard lights strung along its limb ahead. Coming home it plays the other way.
//
// It is drawn in its own coordinates: the ship at the origin, its nose toward -z (the hull's x and
// z turned round). The Tug itself is in it, as outside.js builds it, its engines burning, so the
// deck, the tank and the arm show past the windows and on the arm camera. Everything far is
// carried along with the eye that looks at it. What it looks like depends on p alone: stars are
// placed by a hash of their number, and each picture sets only a few numbers.
import { THREE, std, glow, canvasTex } from '../../../storyboard/rig.js';
import { kit as paintKit } from '../../../storyboard/shipkit.js';
import { build as hull } from './outside.js';
import { burn } from './engines.js';
import { PAINT, ACCENT, PAL } from './kit.js';

export const SECONDS = { out: 11, home: 8 };
const SKY = 9000;                                    // the stars' shell
const STARS = 1600;
const ROLL = (12 * Math.PI) / 180;                          // the roll onto its heading
const KICK = (0.6 * Math.PI) / 180;                         // the stars' lurch as the mains light
const PLANET = { r: 1000, far: 60000, near: 1150 };         // its radius, and how far off it is at the burn's start and end
const LIMB = { from: -0.05, to: 0.16 };                     // where its limb stands above the line ahead, in radians
const SIDE = { from: -0.2, to: 0.0 };                       // and how far it is off to the side
const SUN = new THREE.Vector3(0.7, 0.45, 0.3).normalize();  // high and behind to one side: never ahead
const YARD = { lights: 36, arc: 0.7 };                      // the yard lights along the limb: how many, over how much of it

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

// How far the ship has rolled at p of the run out, in radians.
export function roll(p) {
  return ROLL * bump(0.15, 0.85, clamp(p));
}

// How the world lies at p of the run out: its distance, how high its limb stands above the line
// ahead and how far off to the side, in radians.
export function planetAt(p) {
  const q = clamp(p);
  const k = ease(0.1, 0.92, q);
  const far = PLANET.far * (PLANET.near / PLANET.far) ** k;
  const limb = LIMB.from + (LIMB.to - LIMB.from) * ease(0.15, 1, q);
  return { far, limb, side: SIDE.from + (SIDE.to - SIDE.from) * k, size: Math.asin(PLANET.r / far) };
}

// How the burn lights a room that looks out on it: the hard sun, hot as the mains light, the
// world's rust as it fills the view; going home the other way.
export function shine(p, outbound = true) {
  const q = outbound ? clamp(p) : 1 - clamp(p);
  return { amount: 0.12 + 0.22 * bump(0.06, 0.28, q) + 0.18 * ease(0.5, 1, q), color: q < 0.3 ? '#FFD2A0' : '#D8C0A8' };
}

// The world's face: a dry rust-and-ochre world of mesas and dust, the night side dark.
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
      const ground = Math.sin(lon * 4 + Math.sin(lat * 5) * 1.8) * Math.cos(lat * 6 - lon * 1.5) * 0.5 + 0.5;
      const dust = Math.max(0, Math.sin(lon * 7 + Math.cos(lat * 11) * 2.4) * Math.cos(lat * 3 + lon) - 0.4) * 1.2;
      let r = 118 + 52 * ground;
      let g = 70 + 30 * ground;
      let b = 46 + 16 * ground;
      const c = Math.min(1, dust);
      r += (214 - r) * c;
      g += (178 - g) * c;
      b += (140 - b) * c;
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

// The dust at the limb: a thin warm ring, clear in the middle.
const RIM = 0.9;
function airRing(pen, w, h) {
  const r = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,0)');
  r.addColorStop(RIM - 0.05, 'rgba(255,255,255,0)');
  r.addColorStop(RIM - 0.012, 'rgba(255,255,255,0.25)');
  r.addColorStop(RIM, 'rgba(255,255,255,0.9)');
  r.addColorStop(RIM + 0.02, 'rgba(255,255,255,0.12)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = r;
  pen.fillRect(0, 0, w, h);
}

export function create({ outbound = true } = {}) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#020103');
  const carried = new THREE.Group();
  scene.add(carried);
  const sky = new THREE.Group();                    // what the ship rolls against: stars, world, sun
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

  // One hard sun, a breath of fill so the shadowed hull is not a hole, and the mains' hot wash up
  // the hull from behind as they light.
  const sun = new THREE.DirectionalLight('#FFF4E4', 2.8);
  sun.position.copy(SUN).multiplyScalar(100);
  sky.add(sun);
  sky.add(sun.target);
  scene.add(new THREE.HemisphereLight('#2A2420', '#000000', 0.16));
  const wash = new THREE.DirectionalLight(PAL.forge, 0);
  wash.position.set(0, -2, 30);
  scene.add(wash);
  const disc = glow(sky, '#FFFFFF', 480, SUN.x * 8000, SUN.y * 8000, SUN.z * 8000, 0.95);
  disc.material.depthTest = true;

  // The stars: points on a shell all round, a pixel across, few bright.
  const spread = new Float32Array(STARS * 3);
  const shades = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i += 1) {
    const u = 2 * hash(i * 3 + 21) - 1;
    const a = hash(i * 3 + 22) * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    spread.set([r * Math.cos(a) * SKY, u * SKY, r * Math.sin(a) * SKY], i * 3);
    const k = 0.25 + 0.75 * hash(i * 3 + 23) ** 3;
    shades.set([k, k * 0.96, k * 0.92], i * 3);
  }
  const field = keep(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const stars = new THREE.Points(field, keep(new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: false, vertexColors: true, depthWrite: false, toneMapped: false })));
  stars.frustumCulled = false;
  sky.add(stars);

  // The world, lit hard from one side, with the thin warm dust at its limb and the yard's lights
  // strung along it.
  const planet = new THREE.Group();
  sky.add(planet);
  const surface = keep(std('#FFFFFF', { rough: 0.95, flat: false }));
  surface.map = keep(canvasTex(512, 256, planetFace));
  const ball = new THREE.Mesh(keep(new THREE.SphereGeometry(PLANET.r, 64, 32)), surface);
  ball.rotation.set(0.3, 1.9, 0);
  planet.add(ball);
  const air = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), keep(new THREE.MeshBasicMaterial({
    map: keep(canvasTex(256, 256, airRing)),
    color: '#E8B48A',
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
  })));
  air.frustumCulled = false;
  planet.add(air);
  const yard = new THREE.Group();                   // turned each frame so the arc lies along the limb seen from the eye
  planet.add(yard);
  const yardLights = [];
  for (let i = 0; i < YARD.lights; i += 1) {
    const a = (i / (YARD.lights - 1) - 0.5) * YARD.arc;
    const lamp = glow(yard, i % 6 === 0 ? PAL.amber : PAL.forge, 14 + 10 * hash(i + 400), Math.sin(a) * PLANET.r * 1.06, Math.cos(a) * PLANET.r * 1.06, 0, 0.9);
    lamp.material.depthTest = true;
    yardLights.push(lamp);
  }

  // The Tug itself, turned to fly toward -z, its mains burning.
  const ship = new THREE.Group();
  ship.rotation.y = Math.PI;
  scene.add(ship);
  const m = paintKit(ACCENT, PAINT);
  const parts = hull(ship, m);
  burn(parts.engines, { phase: 'jump', flight: true });
  ship.traverse((child) => {
    if (child.isMesh) child.castShadow = child.receiveShadow = false;
    if (child.userData.gear?.into) child.visible = false;          // the folding flight and the legs are up
    if (child.userData.ground) child.visible = false;              // what stays on the berth
  });

  const eye = new THREE.Vector3();
  const place = (q, out) => {
    const { far, limb, side, size } = planetAt(q);
    // The world's middle lies `size` under its limb, so its top edge stands at `limb`.
    const below = limb - size;
    planet.position.set(-Math.sin(side) * far * Math.cos(below), Math.sin(below) * far, -Math.cos(side) * far * Math.cos(below));
    const air0 = (PLANET.r * far) / Math.sqrt(far * far - PLANET.r * PLANET.r);
    air.scale.setScalar((2 * air0) / RIM);
    const lurch = out ? KICK * bump(0.06, 0.14, q) : 0;
    sky.rotation.set(lurch, 0, roll(q));
  };
  place(outbound ? 0 : 1, outbound);
  return {
    scene,
    seconds,
    depth: { near: 0.5, far: 90000 },
    frame(p, camera, out = outbound) {
      const q = clamp(p);
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      const w = out ? q : 1 - q;
      place(w, out);
      carried.updateMatrixWorld(true);
      air.lookAt(eye);
      // The yard's arc faces the eye, standing up along the limb's top.
      yard.lookAt(eye);
      const near = ease(0.35, 0.9, w);
      for (const lamp of yardLights) lamp.material.opacity = 0.9 * near;
      planet.visible = out || q < 0.95;
      surface.color.setScalar(out ? 1 : 1 - ease(0.85, 1, q));
      wash.intensity = out ? 2.0 * bump(0.05, 0.2, q) + 0.35 * ease(0.12, 0.3, q) * (1 - ease(0.85, 0.95, q)) : 0.3 * (1 - ease(0.7, 1, q));
    },
    dispose() {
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
