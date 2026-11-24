// The Kestrel's flight, seen from the seat through the canopy (interior.flight, view 'windows').
// A courier has no hyperdrive: outbound it climbs out of the hangar on its lift jets and main
// engines and goes up through the air, the sky running from day blue to black, the planet's limb
// curving away below and the stars coming out; coming home it falls back in, the nose wrapped in
// re-entry glow, the sky going from black to blue. Its own airframe is round the eye all the way
// (hull.js airframe, built here: in the run the cabin's craft is empty), its engines lit.
//
//   create({ outbound })   the flight effect, as contract.md has it
//   engines(parts, drive)  the main engines, the lift jets, the RCS ports and the deck blast with
//                          what the ship is doing, on the berth and in the run: cold at rest, a
//                          faint idle once the canopy is shut, spooling up through the lift, full
//                          in flight
import { THREE, std, glow } from '../../../storyboard/rig.js';
import { kit as paintKit } from '../../../storyboard/shipkit.js';
import { airframe } from './hull.js';
import { PAL, PAINT, hash, clamp, smooth, motion } from './kit.js';

export const SECONDS = { out: 10, home: 8 };
const STARS = 1400;
const SKY = 2400;                                    // the star shell's radius
const MOTES = 160;                                   // the near specks that show the speed
const TUBE = [3, 26];                                // how far from the line ahead they pass, metres
const SPEED = 60;                                    // metres a second at full pace, for the specks
const PLANET = { r: 6000, below: 1200 };             // the world under the climb, and how far down its top is at the start

const ease = (a, b, p) => smooth((p - a) / (b - a));

// How high the run has got, 0 on the deck to 1 in space: outbound it climbs, home it falls.
export function height(p, outbound) {
  const q = clamp(p);
  return outbound ? ease(0.05, 0.85, q) : 1 - ease(0.1, 0.92, q);
}

// The plasma round the nose coming home: none high up, most halfway down, gone near the ground.
export function plasma(p) {
  const q = clamp(p);
  return ease(0.12, 0.38, q) * (1 - ease(0.58, 0.8, q));
}

///////////////
// The engines
///////////////

const FLYING = ['jump', 'vortex', 'orbit'];
const LIFTING = ['lift', 'drop', 'land'];

// The engines' level now, 0 cold to 1 full.
export function level(drive = {}) {
  const phase = drive.phase ?? 'docked';
  if (FLYING.includes(phase)) return 1;
  if (LIFTING.includes(phase)) return 0.3 + 0.7 * clamp(drive.flight ?? 0);
  return motion.shut > 0.98 ? 0.12 : 0;
}

export function engines(parts, drive = {}) {
  const engine = parts?.engine;
  if (!engine) return;
  const k = level(drive);
  const t = drive.t ?? motion.now;
  const lifting = LIFTING.includes(drive.phase ?? 'docked');
  for (const core of engine.cores) core.color.setRGB(0.055 + 0.95 * k, 0.06 + 0.7 * k, 0.08 + 0.4 * k);
  for (const flame of engine.flames) {
    flame.material.opacity = 0.9 * smooth(k);
    flame.scale.setScalar(k > 0 ? 1.34 * (0.5 + 0.5 * k) : 0.001);
  }
  for (const plume of engine.plumes) {
    plume.visible = k > 0.2;
    plume.material.opacity = 0.45 * smooth((k - 0.2) / 0.8);
    plume.scale.set(0.8 + 0.3 * k, 0.8 + 0.3 * k, k > 0.2 ? 0.4 + 0.8 * k : 0.001);
  }
  const lift = lifting ? smooth(k) : 0;
  engine.lifts.forEach((jet, i) => {
    jet.material.opacity = 0.75 * lift * (0.9 + 0.1 * Math.sin(t * 31 + i));
  });
  engine.rcs.forEach((port, i) => {
    port.material.opacity = lifting && (Math.floor(t * 3 + i * 1.7) % 4 === 0) ? 0.8 : 0;
  });
  if (engine.blast) engine.blast.material.opacity = 0.55 * lift * (1 - clamp(drive.flight ?? 0));
}

///////////////
// The run
///////////////

// The sky's colour at a height, 0 day blue on the deck to 1 black in space.
const HIGH = new THREE.Color('#1C3D6E');
const SPACE = new THREE.Color('#000006');
function skyAt(h, into) {
  return into.set('#7FB0DE').lerp(HIGH, smooth(h / 0.55)).lerp(SPACE, smooth((h - 0.45) / 0.5));
}

// The Kestrel as hull.js builds it, turned to fly toward -z, canopy shut, engines full.
function kestrel(m) {
  const ship = new THREE.Group();
  const body = new THREE.Group();
  body.rotation.y = Math.PI;
  ship.add(body);
  const parts = airframe(body, m);
  if (parts.canopy) parts.canopy.rotation.z = 0;
  engines(parts, { phase: 'jump', flight: 1, t: 0 });
  ship.traverse((child) => {
    if (child.isMesh) child.castShadow = child.receiveShadow = false;
  });
  return { ship, parts };
}

export function create({ outbound = true } = {}) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#7FB0DE');
  const hemi = new THREE.HemisphereLight('#CFE0F2', '#3A3A34', 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#FFF1DC', 1.7);
  sun.position.set(-50, 70, -40);
  scene.add(sun);

  // What is carried with the eye: the stars, the planet, the specks.
  const carried = new THREE.Group();
  scene.add(carried);
  const spread = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i += 1) {
    const u = 0.15 + 0.85 * hash(i * 3 + 1);       // the upper sky: the world fills the lower
    const a = hash(i * 3 + 2) * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    spread.set([r * Math.cos(a) * SKY, u * SKY, r * Math.sin(a) * SKY], i * 3);
  }
  const field = new THREE.BufferGeometry();
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  const stars = new THREE.Points(field, new THREE.PointsMaterial({ color: '#E8EEFF', size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  stars.frustumCulled = false;
  carried.add(stars);

  // The world below: a great sphere whose top falls away as the ship climbs, so its limb curves.
  const world = new THREE.Mesh(new THREE.SphereGeometry(PLANET.r, 64, 32), std('#2F5A3E', { rough: 1 }));
  world.material.fog = false;
  carried.add(world);
  const haze = new THREE.Mesh(new THREE.SphereGeometry(PLANET.r * 1.012, 64, 32), new THREE.MeshBasicMaterial({ color: '#9CC8F0', transparent: true, opacity: 0.35, side: THREE.BackSide, depthWrite: false, toneMapped: false }));
  carried.add(haze);

  // The specks that pass the canopy, moved along the line of flight each frame.
  const seeds = Array.from({ length: MOTES }, (_, i) => [hash(i * 5 + 101) * Math.PI * 2, TUBE[0] + (TUBE[1] - TUBE[0]) * hash(i * 5 + 102), hash(i * 5 + 103)]);
  const specks = new Float32Array(MOTES * 6);
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.BufferAttribute(specks, 3));
  const motes = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: '#F2F6FF', transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }));
  motes.frustumCulled = false;
  carried.add(motes);

  // The owner's own Kestrel at the origin, and the re-entry glow round its nose.
  const own = kestrel(paintKit(PAL.accent, PAINT));
  own.ship.name = 'kestrel-standin';
  scene.add(own.ship);
  const glowAt = [0, 2.4, -8.6];
  const plasmaGlow = glow(scene, '#FF8A3A', 9, ...glowAt, 0);
  const plasmaCore = glow(scene, '#FFE0B0', 4, glowAt[0], glowAt[1], glowAt[2] + 0.6, 0);

  const eye = new THREE.Vector3();
  const colour = new THREE.Color();
  const LONG = 40;                                   // the length the specks run along, metres
  return {
    scene,
    seconds,
    depth: { near: 0.05, far: 20000 },
    frame(p, camera, out = outbound) {
      const q = clamp(p);
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      const h = height(q, out);
      scene.background = skyAt(h, colour);
      hemi.intensity = 1.1 - 0.5 * h;
      stars.material.opacity = smooth((h - 0.55) / 0.35);
      world.position.set(0, -PLANET.r - PLANET.below * (0.05 + 0.95 * h ** 1.6) - 40, -800 * h);
      haze.position.copy(world.position);
      haze.material.opacity = 0.35 * (1 - 0.6 * h);
      const pace = out ? ease(0, 0.3, q) : 1 - ease(0.75, 1, q);
      const travel = SPEED * seconds * q * (0.4 + 0.6 * pace);
      const reach = 0.4 + 3 * pace;
      for (let i = 0; i < MOTES; i += 1) {
        const [a, r, s] = seeds[i];
        const z = LONG / 2 - ((s * LONG + travel) % LONG);
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        specks.set([x, y, z, x, y, z + reach], i * 6);
      }
      lines.attributes.position.needsUpdate = true;
      motes.material.opacity = 0.5 * pace * (1 - 0.7 * h);
      const heat = out ? 0 : plasma(q);
      plasmaGlow.material.opacity = 0.85 * heat;
      plasmaCore.material.opacity = 0.9 * heat;
      plasmaGlow.scale.setScalar(9 + 4 * heat);
    },
    dispose() {
      scene.traverse((child) => {
        if (child.isSprite) {
          child.material.dispose();
          return;
        }
        if (child.geometry) child.geometry.dispose();
        for (const material of [child.material ?? []].flat()) {
          material.map?.dispose();
          material.dispose();
        }
      });
    },
  };
}
