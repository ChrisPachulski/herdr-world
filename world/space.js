// The space outside the hangar's glass: the scale of it, not clutter. The hangar is a station
// in orbit round a ringed gas giant, and the giant goes round its sun. Like any station that
// keeps its world below it, the hangar turns once each time round, so the giant stays where it
// hangs in the window while everything else wheels past: the galaxy and the stars, the sun
// rising and setting over the hall, the ring opening and closing as the orbit carries the
// hangar above its plane and below it. When the sun passes behind the giant the hangar is in
// its shadow and the giant's air lights up round its edge. The giant's year turns the sun
// slowly against the stars as well. The giant itself turns on its axis with two moons going
// round in its equator's plane, the farther the slower as Kepler has it, each with one face
// to it; the ring and the moons throw their shadows, and take the giant's. All of it is set
// by the clock, so every machine shows the same sky at the same moment.
import { THREE } from '../storyboard/rig.js';
import { TAU, bakeSky, steadyStars, sunGlow, lightOf, gasMaterial, rockMaterial, ringTexture, ringGeometry, ringMaterial, seeded } from './heavens.js';

const BAND = [0.42, 0.62, 0.66];                     // the galaxy's plane, by its normal: the band arcs over the dome and down past the mouth
const CORE = [-0.78, 0.18, -0.6];                    // where along the band its core glows
const ORBIT = 7200;                                  // seconds the hangar takes to go round the giant
const YEAR = 43200;                                  // seconds the giant takes to go round its sun
const SPIN = 900;                                    // seconds the giant takes to turn once
const INNER = 300;                                   // seconds the inner moon takes to go round
const R = 400;                                       // the giant's radius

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
  const glow = sunGlow('#FFE6CC', 150);
  scene.add(glow);

  // The giant's axis at the start: tipped toward the hangar so its ring opens about 17 degrees
  // to the eye, its north side seen, and leaned off the vertical.
  const sight = planetAt.clone().sub(from).normalize();
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(sight, -sight.y).normalize();
  const side = new THREE.Vector3().crossVectors(up, sight).normalize();
  const axis0 = up.clone().applyAxisAngle(side, -0.3).applyAxisAngle(sight, 0.36).normalize();
  const tilt0 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis0);

  // The hangar's orbit: inclined 25 degrees to the giant's equator, so the ring opens up to 25
  // degrees and closes to a line twice each time round. Its normal is square to the line of
  // sight, the giant staying put in the window; of the two such orbits, the one whose sun rises
  // and sets over the hall each time round, never leaving it in the dark for hours on end.
  const square = axis0.clone().addScaledVector(sight, -axis0.dot(sight));
  const k = Math.min(1, Math.cos((25 * Math.PI) / 180) / square.length());
  square.normalize();
  const orbitNormal = square.clone().multiplyScalar(k).addScaledVector(new THREE.Vector3().crossVectors(sight, square).normalize(), Math.sqrt(1 - k * k)).normalize();
  // The giant's year: the sun goes round in the plane of the giant's orbit, which the giant's
  // equator is tilted 27 degrees to.
  const flat = axis0.clone().addScaledVector(sun0, -axis0.dot(sun0)).normalize();
  const ecliptic = flat.multiplyScalar(Math.cos(0.47)).addScaledVector(new THREE.Vector3().crossVectors(sun0, flat).normalize(), Math.sin(0.47)).normalize();

  const system = new THREE.Group();
  system.position.copy(planetAt);
  scene.add(system);
  const shared = lightOf({ sun: sun0, sunColor: '#FFFFFF', centre: planetAt, axis: axis0, planet: R, ringIn: R * 1.24, ringOut: R * 2.28, ringMap: ringTexture(seeded(53)), moons: 2 });

  const spin = new THREE.Group();                    // the giant turns within its tilt
  system.add(spin);
  const giant = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 64), gasMaterial(shared, { deep: '#2A4466', mid: '#47648A', pale: '#9EB6CF', storm: '#DCE5EF', air: '#7FC2FF' }));
  giant.renderOrder = -8;
  spin.add(giant);
  const ring = new THREE.Mesh(ringGeometry(R * 1.24, R * 2.28), ringMaterial(shared));
  ring.rotation.x = -Math.PI / 2;                    // in the equator's plane
  ring.renderOrder = -7;
  system.add(ring);

  const moons = [
    { a: R * 2.7, r: 62, tint: '#9A9EA6', seed: 4.1, start: 0.6, tilt: 0 },
    { a: R * 3.45, r: 34, tint: '#B5A894', seed: 9.7, start: 3.4, tilt: 0.035 },
  ].map((moon) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(moon.r, 64, 32), rockMaterial(shared, moon));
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
    toSun.copy(sun0).applyAxisAngle(ecliptic, (TAU * when) / YEAR).applyQuaternion(turn);
    shared.sun.value.copy(toSun);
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
  return {
    tick(seconds, pixelRatio) {
      stars.material.uniforms.scale.value = pixelRatio;
      return place(clock());
    },
  };
}
