// The space outside the hangar's glass: the scale of it, not clutter. The hangar is a station
// in orbit round a ringed gas giant, and the giant goes round its sun. Like any station that
// keeps its world below it, the hangar turns once each time round, so the giant stays where it
// hangs in the window while everything else wheels past: the galaxy and the stars, the sun
// rising and setting over the hall, the ring opening and closing as the orbit carries the
// hangar above its plane and below it. The hangar goes round as Kepler has it, the same law as
// its moons: about eleven minutes, so the sky is seen to move. The sun keeps close to the
// orbit's plane, so each time round it climbs over the dome, comes down to the giant and sets
// behind it for most of a minute, the giant going from full to a lit ring of air on a dark
// disc and back, and then sets below the hall's floor for the short night. The giant's year
// slips the sun slowly against the stars. The giant turns on its axis with two moons going
// round in its equator's plane, each with one face to it; the ring and the moons throw their
// shadows, and take the giant's. All of it is set by the clock, so every machine shows the same
// sky at the same moment.
import { THREE } from '../storyboard/rig.js';
import { TAU, bakeSky, steadyStars, sunGlow, lightOf, gasMaterial, groundMaterial, rockMaterial, ringTexture, ringGeometry, ringMaterial, seeded } from './heavens.js';
import { canvasTex } from '../storyboard/rig.js';
import { paintWorld } from './systems.js';
import { buildNeighbours } from './sky.js';

const BAND = [0.42, 0.62, 0.66];                     // the galaxy's plane, by its normal: the band arcs over the dome and down past the mouth
const CORE = [-0.78, 0.18, -0.6];                    // where along the band its core glows
const YEAR = 43200;                                  // seconds the giant takes to go round its sun
const SPIN = 900;                                    // seconds the giant takes to turn once
const INNER = 300;                                   // seconds the inner moon takes to go round
const R = 400;                                       // the giant's radius
const MOONS = 4;                                    // the giant's moons, each casting and taking shadow
const BETA = (9 * Math.PI) / 180;                    // how far the sun's path lies off the orbit's plane, upward: under the giant's 12.9 degrees, so it still sets behind it

const SKY = {
  band: BAND,
  core: CORE,
  nebulae: [
    { dir: [-0.25, 0.25, -1], size: 0.45, color: [0.010, 0.050, 0.060] },     // a teal veil over the mouth
    { dir: [0.85, 0.42, -0.32], size: 0.38, color: [0.045, 0.018, 0.060] },   // a violet one off to the right
  ],
};

// Everything beyond the glass. `sun` is where the sun lies at the start of the clock, `planetAt`
// where the giant hangs, seen from `from`; `light` is the hangar's sunlight, kept pointing at
// the sun and dimmed when the sun is behind the giant or below the hangar's floor, and `hall`
// the hall's own light overhead, which comes up as the sunlight goes. Returns
// `tick(seconds, pixelRatio)`, true when the light has moved enough for its shadows to be
// drawn again.
export function buildSpace(scene, renderer, { sun, planetAt, from = new THREE.Vector3(), light = null, hall = null }) {
  const sun0 = sun.clone().normalize();
  scene.background = renderer ? bakeSky(renderer, SKY) : new THREE.Color('#02040A');
  const stars = steadyStars({ count: 9000, radius: 3200, band: BAND, seed: 7 });
  scene.add(stars);
  const glow = sunGlow('#FFE6CC', 260);
  scene.add(glow);

  // The giant's axis at the start: tipped toward the hangar so its ring opens about 17 degrees
  // to the eye, its north side seen, and leaned off the vertical.
  const sight = planetAt.clone().sub(from).normalize();
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(sight, -sight.y).normalize();
  const side = new THREE.Vector3().crossVectors(up, sight).normalize();
  const axis0 = up.clone().applyAxisAngle(side, -0.3).applyAxisAngle(sight, 0.36).normalize();
  const tilt0 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis0);

  // The hangar's orbit: its normal square to the line of sight, so the giant stays put in the
  // window, and as upright as that allows, so the sun's path runs low round the hall: it crosses
  // the glass ahead of the podium, sets behind the giant and skims the horizon behind. That orbit
  // lies about 27 degrees off the giant's equator, so the ring opens up to that and closes to a
  // line twice each time round.
  const orbitNormal = up.clone();
  // The hangar's time round, by Kepler from the inner moon's: about 640 seconds at 4.5 radii.
  const ORBIT = INNER * (planetAt.distanceTo(from) / (R * 2.7)) ** 1.5;
  // The sun's path round the hangar's sky: the orbit's plane, lifted BETA toward the roof so the
  // day is longer than the night. It starts where `sun` lies along that path.
  const across = new THREE.Vector3().crossVectors(orbitNormal, sight).normalize();
  const lift = orbitNormal.clone().multiplyScalar(Math.sign(orbitNormal.y || 1) * Math.sin(BETA));
  const start = Math.atan2(sun0.dot(across), sun0.dot(sight));

  // The sky's frame for the rest of the system (sky.js): a place among the stars, reckoned as the
  // sun's longitude is, seen in the hangar's frame at the moment last placed.
  const tipUp = Math.sign(orbitNormal.y || 1);
  let now = 0;
  const frame = (lambda, beta, into, absolute = false) => {
    const b = absolute ? beta : tipUp * BETA + beta;
    const l = lambda - (TAU * now) / ORBIT;
    return into.copy(sight).multiplyScalar(Math.cos(l) * Math.cos(b)).addScaledVector(across, Math.sin(l) * Math.cos(b)).addScaledVector(orbitNormal, Math.sin(b)).normalize();
  };
  frame.sunAt = (seconds) => start + (TAU * seconds) / YEAR;
  const neighbours = buildNeighbours(scene, { frame, year: YEAR });

  const system = new THREE.Group();
  system.position.copy(planetAt);
  scene.add(system);
  const shared = lightOf({ sun: sun0, sunColor: '#FFFFFF', centre: planetAt, axis: axis0, planet: R, ringIn: R * 1.24, ringOut: R * 2.28, ringMap: ringTexture(seeded(53)), moons: MOONS });

  const spin = new THREE.Group();                    // the giant turns within its tilt
  system.add(spin);
  const giant = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 64), gasMaterial(shared, { deep: '#2A4466', mid: '#47648A', pale: '#9EB6CF', storm: '#DCE5EF', air: '#7FC2FF', moons: MOONS }));
  giant.renderOrder = -8;
  spin.add(giant);
  const ring = new THREE.Mesh(ringGeometry(R * 1.24, R * 2.28), ringMaterial(shared, MOONS));
  ring.rotation.x = -Math.PI / 2;                    // in the equator's plane
  ring.renderOrder = -7;
  system.add(ring);

  // Four moons, each what its place round the giant has made it: a sulphur-yellow one kneaded
  // hot by the giant's pull, closest in; the grey cratered one; a small tan one; and, outside the
  // hangar's own orbit, a moon of cracked ice.
  const moons = [
    { a: R * 2.7, r: 62, tint: '#9A9EA6', seed: 4.1, start: 0.6, tilt: 0 },
    { a: R * 3.45, r: 34, tint: '#B5A894', seed: 9.7, start: 3.4, tilt: 0.035 },
    { a: R * 2.05, r: 44, kind: 'lava', hue: 48, seed: 'sulphur', start: 2.1, tilt: 0.01 },
    { a: R * 6.3, r: 56, kind: 'ice', hue: 205, seed: 'rime moon', start: 5.0, tilt: 0.02 },
  ].map((moon) => {
    const material = moon.kind
      ? groundMaterial(shared, { map: canvasTex(1024, 512, (g, w, h) => paintWorld(g, w, h, moon)), air: moon.kind === 'lava' ? '#FFC870' : '#BFE0FF', thick: 0.08, molten: moon.kind === 'lava' ? 0.7 : 0, rough: 0.5, pits: moon.kind === 'ice' ? 0.25 : 0.4, seed: moon.r, moon: true, moons: MOONS, terrain: moon.kind })
      : rockMaterial(shared, { ...moon, moons: MOONS });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(moon.r, 64, 32), material);
    mesh.renderOrder = -8;
    scene.add(mesh);
    return { ...moon, mesh, period: INNER * (moon.a / (R * 2.7)) ** 1.5 };
  });

  const turn = new THREE.Quaternion();
  const local = new THREE.Vector3();
  const tipped = new THREE.Vector3(1, 0, 0);
  const toSun = new THREE.Vector3();
  const reach = light ? light.position.distanceTo(light.target.position) : 0;
  const drawn = new THREE.Vector3();
  let drawnPower = -1;
  const disc = Math.asin(R / planetAt.distanceTo(from));   // how wide the giant looks from the hangar, as an angle

  // Where everything is at `when` seconds of the clock. True when the hangar's light has moved
  // or changed enough to draw its shadows again.
  function place(when) {
    // The turn the hangar has made, as it keeps the giant below it: everything fixed among the
    // stars turns the other way past it.
    turn.setFromAxisAngle(orbitNormal, (-TAU * when) / ORBIT);
    scene.backgroundRotation.setFromQuaternion(turn);
    stars.quaternion.copy(turn);
    // The sun turns past with everything else, less the little its year has carried it on.
    const along = start + TAU * when * (1 / YEAR - 1 / ORBIT);
    toSun.copy(sight).multiplyScalar(Math.cos(along) * Math.cos(BETA)).addScaledVector(across, Math.sin(along) * Math.cos(BETA)).add(lift);
    shared.sun.value.copy(toSun);
    now = when;
    neighbours.place(when, turn);
    glow.position.copy(toSun).multiplyScalar(3100);
    system.quaternion.copy(turn).multiply(tilt0);
    shared.axis.value.set(0, 1, 0).applyQuaternion(system.quaternion);
    spin.rotation.y = (TAU * when) / SPIN;
    moons.forEach((moon, i) => {
      const angle = moon.start + (TAU * when) / moon.period;
      local.set(Math.cos(angle) * moon.a, 0, -Math.sin(angle) * moon.a).applyAxisAngle(tipped, moon.tilt);
      moon.mesh.position.copy(local).applyQuaternion(system.quaternion).add(planetAt);
      moon.mesh.lookAt(planetAt);                    // one face always to the giant
      shared.moons.value[i].set(moon.mesh.position.x, moon.mesh.position.y, moon.mesh.position.z, moon.r);
    });
    if (!light) return false;
    // The hangar's sunlight: from the sun, gone while the giant hides the sun or the sun is
    // below the hangar's floor, and coming back softly at each edge.
    const hidden = toSun.angleTo(sight);
    const power = THREE.MathUtils.smoothstep(hidden, disc * 0.92, disc * 1.06) * THREE.MathUtils.smoothstep(toSun.y, -0.02, 0.08);
    light.position.copy(light.target.position).addScaledVector(toSun, reach);
    light.intensity = 1.5 * power;
    if (hall) hall.intensity = 1.1 * (1 - power);
    if (drawn.angleTo(toSun) > 0.012 || Math.abs(power - drawnPower) > 0.05) {
      drawn.copy(toSun);
      drawnPower = power;
      return true;
    }
    return false;
  }
  const clock = () => Date.now() / 1000;
  place(clock());
  // Space with nothing of the hall in it, for a room that opens on it alone (outside.js 'space'): a
  // scene that lists these very objects, which stay the hangar's and are moved with it, and what
  // hangs there: the giant, the way the orbit turns and the sun, whose vectors are kept as it goes.
  const open = new THREE.Scene();
  open.name = 'space';
  open.background = scene.background;
  open.backgroundRotation = scene.backgroundRotation;
  open.children = [stars, glow, neighbours.group, system, ...moons.map((moon) => moon.mesh)];
  scene.userData.space = { scene: open, from: from.clone(), body: { at: planetAt.clone(), radius: R, tint: new THREE.Color('#8FB6EA') }, up: orbitNormal, suns: [{ dir: toSun, tint: new THREE.Color('#FFD9A8'), strength: 1 }] };
  return {
    sunAt: frame.sunAt,                              // the sun's longitude among the stars, for the system chart
    year: YEAR,
    tick(seconds, pixelRatio) {
      stars.material.uniforms.scale.value = pixelRatio;
      return place(clock());
    },
  };
}
