// How the Trident flies: what its jets and engines do through each phase of a flight, and what is
// seen through the dome and on the bay's screens from the moment it clears the hangar until it is
// over the ground it is sent to survey (interior.flight, contract.md, "Flying from inside").
//
// The take-off is its own: it rises on the four lift jets in its belly first, the gear folding into
// its wells (the engine folds every leg as a ship lifts), and only then do the two main engines
// spool up and the jets die away. Out of the hangar it pitches nose up into the climb and burns,
// the plume long and bright; the burn eases as it comes over the planet, and the nose comes down
// level with the ground ahead. In its path the engines are dark and the belly pod's survey fan
// sweeps the ground below. Home it runs the other way.
//
// The effect is drawn in its own coordinates: the ship at the origin, its nose toward -z (the
// hull's x and z turned round). The Trident itself is in it, as hull.js builds it, its engines
// burning as the thrust has it, so its prongs and dome show through the windows. Everything far is
// carried along with the eye that looks at it. What it looks like depends on p alone.
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { kit as paintKit } from '../../../storyboard/shipkit.js';
import { between } from '../stock.js';
import { build as hull, burn } from './hull.js';
import { PAINT, ACCENT, hash } from './kit.js';

export const SECONDS = { out: 11, home: 8 };
const SKY = 9000;                                    // the stars' shell
const STARS = 1600;
const PITCH = (14 * Math.PI) / 180;                  // nose up into the climb
const PLANET = { r: 1200, far: 60000, near: 1500 };  // its radius, and how far off it is at the burn's start and end
const FAN = { from: 0.72, half: 0.5 };               // when the survey fan starts sweeping, and its half angle

const clamp = (v) => Math.min(1, Math.max(0, v));

///////////////
// Thrust through a flight
///////////////

// The lift jets and the main engines, each 0 to 1, from what the cabin is doing (drive): dark on the
// berth and in orbit. Lifting, the jets come up first and carry it; the mains spool once it is well
// clear, and the jets die away. In the jump the mains burn full; dropping into the path they ease
// off; landing, the jets again, dying as it settles.
export function thrust(drive = {}) {
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);
  if (phase === 'lift') return { jets: between(flight, 0.02, 0.25) * (1 - 0.8 * between(flight, 0.7, 1)), mains: between(flight, 0.5, 0.9) };
  if (phase === 'jump' || phase === 'vortex') return { jets: 0, mains: 1 };
  if (phase === 'drop') return { jets: 0, mains: 0.35 + 0.4 * (1 - flight) };
  if (phase === 'land') return { jets: between(flight, 0.0, 0.25), mains: 0.25 * between(flight, 0.6, 1) };
  return { jets: 0, mains: 0 };
}

// What the burn does at p of the run out: how far the nose is pitched up, and how hard the mains
// burn. It climbs nose up, burns, eases off and levels over the planet.
export function climb(p) {
  const q = clamp(p);
  const pitch = PITCH * between(q, 0.0, 0.18) * (1 - between(q, 0.55, 0.85));
  const mains = 0.6 + 0.4 * between(q, 0.0, 0.1) - 0.75 * between(q, 0.6, 0.9);
  return { pitch, mains: clamp(mains) };
}

// How the planet lies at p of the run out: its distance, and how high its limb stands above the
// line ahead (negative: under it), in radians. It starts a small disc low ahead and ends under the
// ship, its limb low in the dome's forward windows.
export function planetAt(p) {
  const q = clamp(p);
  const k = between(q, 0.05, 0.95);
  const far = PLANET.far * (PLANET.near / PLANET.far) ** k;
  const size = Math.asin(PLANET.r / far);
  return { far, size, limb: -0.04 - 0.16 * k };
}

///////////////
// The picture
///////////////

// The planet's face: banded land and sea from a fixed scatter, ice at the poles.
function face(pen, w, h) {
  pen.fillStyle = '#2B4F7A';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i += 1) {
    const x = hash(i * 3 + 1) * w;
    const y = h * (0.15 + 0.7 * hash(i * 3 + 2));
    const r = (0.01 + 0.05 * hash(i * 3 + 3)) * w;
    pen.fillStyle = hash(i * 7) > 0.5 ? '#6B7A4A' : '#8C7B55';
    pen.beginPath();
    pen.ellipse(x, y, r, r * 0.6, hash(i) * 3, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = '#E8EEF2';
  pen.fillRect(0, 0, w, h * 0.07);
  pen.fillRect(0, h * 0.93, w, h * 0.07);
}

export function create({ outbound = true } = {}) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000003');
  const carried = new THREE.Group();
  scene.add(carried);
  const sky = new THREE.Group();                    // what the ship pitches against: stars, planet, sun
  carried.add(sky);
  const keep = [];
  const own = (thing) => {
    keep.push(thing);
    return thing;
  };

  const sun = new THREE.DirectionalLight('#FFFFFF', 2.6);
  sun.position.set(-60, 40, 20);
  sky.add(sun);
  sky.add(sun.target);
  scene.add(new THREE.HemisphereLight('#24324A', '#000000', 0.25));

  const spread = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i += 1) {
    const u = 2 * hash(i * 3 + 11) - 1;
    const a = hash(i * 3 + 12) * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    spread.set([r * Math.cos(a) * SKY, u * SKY, r * Math.sin(a) * SKY], i * 3);
  }
  const field = own(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  const stars = new THREE.Points(field, own(new THREE.PointsMaterial({ color: '#DDE6F2', size: 1.3, sizeAttenuation: false, depthWrite: false, toneMapped: false })));
  stars.frustumCulled = false;
  sky.add(stars);

  const ground = own(std('#FFFFFF', { rough: 0.9 }));
  ground.map = own(canvasTex(512, 256, face));
  const planet = new THREE.Mesh(own(new THREE.SphereGeometry(PLANET.r, 64, 32)), ground);
  planet.rotation.set(0.3, 1.1, 0);
  sky.add(planet);

  // The survey fan: a thin blue sheet from the belly pod down to the ground, sweeping side to side.
  const fan = new THREE.Mesh(own(new THREE.ConeGeometry(1, 1, 24, 1, true, 0, Math.PI / 3)), own(basic('#7CCBFF', { opacity: 0.18, additive: true, fog: false, side: THREE.DoubleSide })));
  fan.material.depthWrite = false;
  fan.visible = false;
  scene.add(fan);

  // The Trident itself, turned to fly toward -z.
  const ship = new THREE.Group();
  ship.rotation.y = Math.PI;
  scene.add(ship);
  const parts = hull(ship, paintKit(ACCENT, PAINT));
  for (const l of parts.legs) l.visible = false;
  for (const child of [parts.porch]) child.visible = false;
  ship.traverse((child) => {
    if (child.isMesh) child.castShadow = child.receiveShadow = false;
  });

  const eye = new THREE.Vector3();
  // q is how far the run out has got: coming home it runs from 1 back to 0.
  const place = (q, out) => {
    const { far, size, limb } = planetAt(q);
    const below = limb - size;
    planet.position.set(0, Math.sin(below) * far, -Math.cos(below) * far);
    const { pitch, mains } = climb(q);
    sky.rotation.x = -pitch;
    burn(parts, { jets: 0, mains });
    const sweep = out ? between(q, FAN.from, 1) : 0;
    fan.visible = sweep > 0.01;
    if (fan.visible) {
      const reach = Math.min(far - PLANET.r, 400);
      fan.scale.set(reach * Math.tan(FAN.half), reach, reach * Math.tan(FAN.half) * 0.2);
      fan.position.set(0, 1.0 - reach / 2, 3.4);
      fan.rotation.set(0, 0, Math.sin(q * 40) * 0.35);
    }
  };
  place(outbound ? 0 : 1, outbound);
  return {
    scene,
    seconds,
    depth: { near: 0.3, far: 90000 },
    frame(p, camera, out = outbound) {
      const q = clamp(p);
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      place(out ? q : 1 - q, out);
    },
    dispose() {
      for (const thing of keep) thing.dispose();
      ship.traverse((child) => {
        if (!child.isMesh) return;
        child.geometry.dispose();
        child.material.map?.dispose();
        child.material.dispose();
      });
      scene.traverse((child) => {
        if (child.isSprite) child.material.dispose();
      });
    },
  };
}
