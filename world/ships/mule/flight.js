// The Mule in flight: what its engines, lamps and pods do on the berth, lifting, burning and
// landing (engines, called every frame aboard), and the burn seen through its windows between the
// hangar and the planet (create, interior.flight in mule.js; contract.md, "Flying from inside").
//
// On the berth the engines are dark; the floods under the spine light the deck. Taking off, the
// four lift thrusters at the leg roots light blue and brighten as it winds up, their plumes and
// the wash on the deck growing, the beacon starts to turn, and the pods take up on their hangers;
// the legs fold into their sockets (the engine does that); then the two big engines light and the
// centre one last. Through the effect the three plumes lengthen into a hauler's long burn while
// the planet grows from a speck ahead; coming home it plays the other way and the lift thrusters
// set it down on the berth.
//
// The effect is drawn in its own coordinates: the ship at the origin, its nose toward -z (the
// hull's x and z turned round). The Mule itself is in it, as body.js builds it with its legs up
// and its ground kit left behind. What it looks like depends on p alone.
import { THREE, std, glow, canvasTex } from '../../../storyboard/rig.js';
import { kit as paintKit } from '../../../storyboard/shipkit.js';
import { between } from '../stock.js';
import { build } from './body.js';
import { ACCENT, PAINT, PAL, hash } from './kit.js';

export const SECONDS = { out: 14, home: 10 };

const clamp = (v) => Math.min(1, Math.max(0, v));
const bump = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k > 0 && k < 1 ? Math.sin(Math.PI * k) : 0;
};

///////////////
// The engines, lamps and pods
///////////////

// Light one nozzle (kit.js nozzle()) to `power`, 0 dark to 1 full, its plume `reach` long against
// its full length.
function light(n, power, reach = 1) {
  const on = power > 0.003;
  n.fire.visible = on;
  n.throat.material.color.set(on ? n.hot ?? PAL.burn : '#2A1C12');
  n.throat.material.color.multiplyScalar(on ? 0.4 + 0.6 * power : 1);
  n.plume.material.opacity = 0.5 * power;
  n.core.material.opacity = 0.7 * power;
  n.halo.material.opacity = 0.9 * power;
  n.fire.scale.set(1, 1, on ? Math.max(0.05, reach) : 1e-4);
}

// How hard each set burns, from what the ship is doing: { lifts, mains, centre, beacon, sag }.
export function throttle(drive = {}) {
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);
  const out = { lifts: 0, mains: 0, centre: 0, beacon: phase === 'docked' ? 0 : 1, sag: 0 };
  if (phase === 'lift') {
    out.lifts = between(flight, 0, 0.3) * (1 - 0.8 * between(flight, 0.75, 1));
    out.mains = between(flight, 0.5, 0.7);
    out.centre = between(flight, 0.7, 0.9);
    out.sag = between(flight, 0.05, 0.35);
  } else if (phase === 'land') {
    out.lifts = between(flight, 0, 0.06);
    out.mains = 0.6 * between(flight, 0.7, 0.95);
    out.centre = 0.6 * between(flight, 0.8, 1);
    out.sag = between(flight, 0, 0.3);
  } else if (phase === 'jump' || phase === 'vortex' || phase === 'drop') {
    out.mains = 1;
    out.centre = 1;
    out.sag = 1;
  } else if (phase === 'orbit') {
    out.sag = 1;
  }
  return out;
}

// The hull's engines, beacon and pods, every frame aboard, `t` in seconds. Only what has changed
// is set.
export function engines(parts, drive = {}, t = drive.t ?? 0) {
  const s = parts?.state;
  if (!s) return;
  const want = throttle(drive);
  if (Math.abs(want.lifts - s.lifts) > 1e-4) {
    s.lifts = want.lifts;
    for (const n of parts.lifts ?? []) light(n, want.lifts, 0.4 + 0.6 * want.lifts);
    if (parts.wash) parts.wash.material.opacity = 0.5 * want.lifts;
  }
  if (Math.abs(want.mains - s.mains) > 1e-4 || Math.abs(want.centre - s.centre) > 1e-4) {
    s.mains = want.mains;
    s.centre = want.centre;
    for (const n of parts.mains ?? []) light(n, n.centre ? want.centre : want.mains, n.centre ? want.centre : want.mains);
  }
  // The beacon turns once a second while the ship is off its berth.
  if (parts.beacon) {
    const flash = want.beacon ? 0.15 + 0.85 * Math.max(0, Math.sin(t * Math.PI * 2)) ** 4 : 0;
    if (Math.abs(flash - s.beacon) > 1e-3) {
      s.beacon = flash;
      parts.beacon.material.opacity = flash;
    }
  }
  // The pods take up on their hangers as the weight comes off the legs, and swing a little.
  if (parts.pods && (Math.abs(want.sag - s.sag) > 1e-4 || want.sag > 0)) {
    s.sag = want.sag;
    parts.pods.forEach((pod, i) => {
      pod.group.position.y = pod.y0 - (pod.drop ?? 0) - 0.06 * want.sag;
      pod.group.rotation.x = want.sag * 0.006 * Math.sin(t * 0.9 + i * 1.7);
      pod.hang?.();
    });
  }
}

///////////////
// The burn
///////////////

const SKY = 9000;
const STARS = 1600;
const PLANET = { r: 1000, far: 80000, near: 1300 };
const SUN = new THREE.Vector3(0.7, 0.45, -0.3).normalize();

// The planet's face: a dusty ochre world with pale cloud bands, as a hauler's run to a mining
// world would find it.
function planetFace(pen, w, h) {
  const image = pen.createImageData?.(w, h);
  if (!image?.data) return;
  for (let y = 0; y < h; y += 1) {
    const lat = (0.5 - y / h) * Math.PI;
    for (let x = 0; x < w; x += 1) {
      const lon = (x / w) * Math.PI * 2;
      const land = Math.sin(lon * 3 + Math.sin(lat * 5) * 1.4) * Math.cos(lat * 4 - lon) * 0.5 + 0.5;
      const band = Math.max(0, Math.sin(lat * 9 + Math.sin(lon * 2) * 0.6) - 0.55) * 1.6;
      const i = (y * w + x) * 4;
      image.data[i] = Math.min(255, 120 + 70 * land + 90 * band);
      image.data[i + 1] = Math.min(255, 92 + 50 * land + 90 * band);
      image.data[i + 2] = Math.min(255, 64 + 30 * land + 90 * band);
      image.data[i + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
}

export function create({ outbound = true } = {}) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000003');
  const carried = new THREE.Group();
  scene.add(carried);
  const owned = [];
  const keep = (thing) => {
    owned.push(thing);
    return thing;
  };

  // One hard sun from the side, a breath of fill, the stars.
  const sun = new THREE.DirectionalLight('#FFF4E6', 2.6);
  sun.position.copy(SUN).multiplyScalar(100);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight('#1C2230', '#000000', 0.25));
  const spread = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i += 1) {
    const u = 2 * hash(i * 3 + 5) - 1;
    const a = hash(i * 3 + 6) * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    spread.set([r * Math.cos(a) * SKY, u * SKY, r * Math.sin(a) * SKY], i * 3);
  }
  const field = keep(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  const stars = new THREE.Points(field, keep(new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: false, color: '#E8ECF4', depthWrite: false, toneMapped: false })));
  stars.frustumCulled = false;
  carried.add(stars);

  // The planet ahead, growing from a speck.
  const planet = new THREE.Group();
  carried.add(planet);
  const surface = keep(std('#FFFFFF', { rough: 0.95, flat: false }));
  surface.map = keep(canvasTex(256, 128, planetFace));
  planet.add(new THREE.Mesh(keep(new THREE.SphereGeometry(PLANET.r, 48, 24)), surface));

  // The Mule, turned to fly toward -z, legs up and its ground kit left on the berth.
  const ship = new THREE.Group();
  ship.rotation.y = Math.PI;
  scene.add(ship);
  const parts = build(ship, paintKit(ACCENT, PAINT));
  ship.traverse((child) => {
    if (child.userData.gear || child.userData.ground) child.visible = false;
    if (child.isMesh) child.castShadow = child.receiveShadow = false;
  });
  const drive = { phase: 'jump', flight: 1, t: 0 };

  const eye = new THREE.Vector3();
  // At q of the way out: far off and a little to one side, a speck; then near and low, its limb
  // standing just under the line ahead.
  const place = (q) => {
    const k = q * q * (3 - 2 * q);
    const far = PLANET.far * (PLANET.near / PLANET.far) ** k;
    const below = Math.asin(PLANET.r / far) * (0.3 + 0.8 * k);
    planet.position.set(far * 0.1 * (1 - k), -far * Math.sin(below), -far * Math.cos(below));
  };
  place(outbound ? 0 : 1);
  return {
    scene,
    seconds,
    depth: { near: 0.5, far: 100000 },
    frame(p, camera, out = outbound) {
      const q = clamp(p);
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      place(out ? q : 1 - q);
      // The long burn: the big plumes lengthen through the first third, the centre one lights a
      // moment after them; coming home they throttle back over the last of the way.
      const big = out ? 0.35 + 0.65 * between(q, 0, 0.3) : 1 - 0.6 * between(q, 0.7, 1);
      const centre = out ? between(q, 0.12, 0.35) : 1 - 0.6 * between(q, 0.75, 1);
      for (const n of parts.mains ?? []) light(n, n.centre ? centre : 1, (n.centre ? centre : big) * (1.4 + 0.15 * bump(0.3, 0.9, q)));
      drive.t = q * seconds;
      if (parts.beacon) parts.beacon.material.opacity = 0.15 + 0.85 * Math.max(0, Math.sin(drive.t * Math.PI * 2)) ** 4;
    },
    dispose() {
      for (const thing of owned) thing.dispose?.();
      ship.traverse((child) => {
        if (!child.isMesh) return;
        child.geometry.dispose();
        for (const material of [child.material].flat()) {
          material.map?.dispose();
          material.dispose();
        }
      });
      scene.traverse((child) => {
        if (child.isSprite) child.material.dispose();
      });
    },
  };
}
