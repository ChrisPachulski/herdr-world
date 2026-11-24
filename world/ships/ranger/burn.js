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

export const SECONDS = { out: 12, home: 8 };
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
const RCS = { at: [[-1.75, 2.15, -12.15], [1.75, 2.15, -12.15]], out: 2.2 };  // the nose thrusters' ports, and how far a puff jets
const MOTHER = { r: 32, modules: 12, show: 0.18 };                            // the Endurance: its ring's radius, its modules, how long it is seen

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

export function create({ outbound = true } = {}) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000002');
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
  const surface = keep(std('#FFFFFF', { rough: 0.9, flat: false }));
  surface.map = keep(canvasTex(512, 256, planetFace));
  const ball = new THREE.Mesh(keep(new THREE.SphereGeometry(PLANET.r, 64, 32)), surface);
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
  const parts = hull(ship, m);
  engines(parts, { phase: 'jump' });
  ship.traverse((child) => {
    if (child.isMesh) child.castShadow = child.receiveShadow = false;
  });

  // The Endurance, the ring of twelve modules the Ranger leaves at the start of the run and comes
  // back to at the end: a hub with its docking port on the ring's axis, four spokes out to the
  // ring, and the modules joined by short tubes. It is seen ahead and above as the Ranger drops
  // away from it, and ahead again in the last seconds home.
  const mother = new THREE.Group();
  scene.add(mother);
  const hullGrey = keep(std('#C9CED3', { rough: 0.7, metal: 0.2 }));
  hullGrey.emissive.set('#1E2226');                 // a little of the planet's light on its shadowed side, so it shows on black
  const darkGrey = keep(std('#3A3F45', { rough: 0.8 }));
  const add = (geometry, material, x, y, z, rz = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.z = rz;
    mother.add(mesh);
  };
  const module = new THREE.BoxGeometry(9, 6, 12);
  const tube = new THREE.CylinderGeometry(1.2, 1.2, 9, 8);
  const spoke = new THREE.CylinderGeometry(0.9, 0.9, MOTHER.r - 6, 8);
  for (let i = 0; i < MOTHER.modules; i += 1) {
    const a = (i / MOTHER.modules) * Math.PI * 2;
    add(module, hullGrey, Math.cos(a) * MOTHER.r, Math.sin(a) * MOTHER.r, 0, a);
    const b = a + Math.PI / MOTHER.modules;
    add(tube, darkGrey, Math.cos(b) * MOTHER.r * 0.99, Math.sin(b) * MOTHER.r * 0.99, 0, b);
  }
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / MOTHER.modules;
    add(spoke, darkGrey, Math.cos(a) * (MOTHER.r / 2 + 1), Math.sin(a) * (MOTHER.r / 2 + 1), 0, a - Math.PI / 2);
  }
  const hub = new THREE.CylinderGeometry(4, 4, 10, 16).rotateX(Math.PI / 2);
  add(hub, hullGrey, 0, 0, 0);
  add(new THREE.CylinderGeometry(1.6, 1.6, 3, 12).rotateX(Math.PI / 2), darkGrey, 0, 0, -6.5);
  for (const g of [module, tube, spoke, hub]) keep(g);
  compact(mother);
  mother.rotation.x = 0.35;
  const away = new THREE.Vector3();
  // Where it lies at q of the way, or null once it is out of sight.
  const motherAt = (q, out) => {
    const k = out ? q / MOTHER.show : (1 - q) / MOTHER.show;
    if (k > 1) return null;
    return out ? away.set(0, 12 + 120 * k * k, -(60 - 240 * k * k)) : away.set(0, 18 + 60 * k, -(80 + 1800 * k * k));
  };

  // The nose thrusters' puffs: white gas jetting out sideways from the ports either side of the
  // nose, spreading and fading.
  const puffs = RCS.at.map(([x, y, z]) => {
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
      surface.color.setScalar(out ? 1 : 1 - ease(0.85, 1, q));
      wash.intensity = out ? 1.6 * bump(0.08, 0.2, q) + 0.25 * ease(0.15, 0.3, q) * (1 - ease(0.82, 0.9, q)) : 0.25 * (1 - ease(0.7, 1, q));
      const there = motherAt(q, out);
      mother.visible = !!there;
      if (there) mother.position.copy(there);
      const k = out ? puff(q) : Math.max(bump(0, 0.08, q), bump(0.85, 0.95, q));
      const spread = out ? (q < 0.5 ? clamp(q / 0.08) : clamp((q - 0.82) / 0.15)) : clamp(q < 0.5 ? q / 0.08 : (q - 0.85) / 0.1);
      for (const { sprite, at, way } of puffs) {
        sprite.material.opacity = 0.75 * k;
        sprite.visible = k > 0.003;
        sprite.position.copy(at).x += way * RCS.out * spread;
        sprite.scale.setScalar(0.4 + 1.6 * spread);
      }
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
