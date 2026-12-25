// The space outside the hangar's glass: the scale of it, not clutter. The hangar is a station
// in orbit round a ringed gas giant, and the giant goes round its sun. The hangar turns too, but
// slower than it goes round, so nothing out there stands still in the glass: the giant rises
// beside the hall, crosses the window ahead of the podium with its ring opening and closing, and
// sets, about fourteen minutes from one rising to the next, while the galaxy, the stars, the sun
// and the other worlds wheel past the other way. Everything goes round at the speed Kepler gives
// its distance: the hangar in about eight minutes, the moons inside its orbit faster, the ice
// moon outside it slower, passing close by when the hangar overtakes it. Two small moons share the hangar's own
// orbit, one going before it and one after, as moons do that a giant has caught there: the one
// is up before the giant rises and the other after it has set. And one great moon far out has a month
// just as long as the hangar's day, so it comes to the glass each time the giant is down. The
// sun keeps close to the orbit's plane, so each time round the giant hides it for the better part
// of a minute, and the giant goes from full to a lit ring of air on a dark disc and back. Each
// moon keeps one face to the giant; the ring and the moons throw their shadows, and take the
// giant's. All of it is set by the clock, so every machine shows the same sky at the same moment.
import { THREE } from '../storyboard/rig.js';
import { TAU, bakeSky, steadyStars, sunGlow, lightOf, gasMaterial, groundMaterial, rockMaterial, ringTexture, ringGeometry, ringMaterial, seeded } from './heavens.js';
import { canvasTex } from '../storyboard/rig.js';
import { clock, paintWorld } from './systems.js';
import { buildNeighbours } from './sky.js';

const BAND = [0.42, 0.62, 0.66];                     // the galaxy's plane, by its normal: the band arcs over the dome and down past the mouth
const CORE = [-0.78, 0.18, -0.6];                    // where along the band its core glows
const YEAR = 10800;                                  // seconds the giant takes to go round its sun
const DAY = 1150;                                    // seconds the hangar takes to turn once under the stars
const SPIN = 900;                                    // seconds the giant takes to turn once
const INNER = 230;                                   // seconds the inner moon takes to go round
const R = 400;                                       // the giant's radius
const MOONS = 7;                                     // the giant's moons, each casting and taking shadow
const BETA = (9 * Math.PI) / 180;                    // how far the sun's path lies off the orbit's plane, upward: under the giant's 12.9 degrees, so the giant still hides it
const EDGE = 2900;                                   // as far off as a moon is drawn: inside the other worlds and the stars

const SKY = {
  band: BAND,
  core: CORE,
  nebulae: [
    { dir: [-0.25, 0.25, -1], size: 0.45, color: [0.010, 0.050, 0.060] },     // a teal veil over the mouth
    { dir: [0.85, 0.42, -0.32], size: 0.38, color: [0.045, 0.018, 0.060] },   // a violet one off to the right
  ],
};

// Everything beyond the glass. `sun` is where the sun lies at the start of the clock, `planetAt`
// where the giant stands when it is highest, seen from `from`; `light` is the hangar's sunlight, kept pointing at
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
  glow.name = 'sun';
  scene.add(glow);

  // The giant's axis at the start: tipped toward the hangar so its ring opens about 17 degrees
  // to the eye, its north side seen, and leaned off the vertical.
  const sight = planetAt.clone().sub(from).normalize();
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(sight, -sight.y).normalize();
  const side = new THREE.Vector3().crossVectors(up, sight).normalize();
  const axis0 = up.clone().applyAxisAngle(side, -0.3).applyAxisAngle(sight, 0.36).normalize();
  const tilt0 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis0);

  // The hangar's orbit, and the axis it turns on: as upright as lets the giant cross the glass
  // ahead of the podium at its highest, so everything's path runs low round the hall. That orbit
  // lies about 27 degrees off the giant's equator, so the ring opens up to that and closes to a
  // line twice each time round.
  const orbitNormal = up.clone();
  // The hangar's time round, by Kepler from the inner moon's: about 490 seconds at 4.5 radii.
  const OUT = planetAt.distanceTo(from);
  const ORBIT = INNER * (OUT / (R * 2.7)) ** 1.5;
  // How far round the hall the giant has gone since it stood at its highest, at `when`.
  const roundAt = (when) => TAU * when * (1 / ORBIT - 1 / DAY);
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
    const l = lambda - (TAU * now) / DAY;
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
  giant.name = 'giant';
  spin.add(giant);
  const ring = new THREE.Mesh(ringGeometry(R * 1.24, R * 2.28), ringMaterial(shared, MOONS));
  ring.rotation.x = -Math.PI / 2;                    // in the equator's plane
  ring.renderOrder = -7;
  system.add(ring);

  // Its moons, each what its place round the giant has made it: a sulphur-yellow one kneaded hot
  // by the giant's pull, closest in; the grey cratered one; a small tan one; outside the hangar's
  // own orbit, a moon of cracked ice; the two that share that orbit, `lead` radians before the
  // hangar and behind it; and the great rust-red one that keeps step with the hangar's day, its
  // distance worked out from that, so it stands always the same way from the giant as the hall sees it, a little round
  // from where the giant is highest: from there one or other of them is always in the glass ahead.
  const moons = [
    { name: 'grey moon', a: R * 2.7, r: 62, tint: '#9A9EA6', seed: 4.1, start: 0.6, tilt: 0 },
    { name: 'tan moon', a: R * 3.45, r: 34, tint: '#B5A894', seed: 9.7, start: 3.4, tilt: 0.035 },
    { name: 'sulphur moon', a: R * 2.05, r: 44, kind: 'lava', hue: 48, seed: 'sulphur', start: 2.1, tilt: 0.01 },
    { name: 'ice moon', a: R * 6.3, r: 84, kind: 'ice', hue: 205, seed: 'rime moon', start: 5.0, tilt: 0.02 },
    { name: 'moon before', a: OUT, r: 78, tint: '#A88F80', seed: 15.3, lead: 0.62 },
    { name: 'moon behind', a: OUT, r: 56, tint: '#8C949C', seed: 21.9, lead: -0.6 },
    { name: 'rust moon', a: R * 2.7 * (DAY / INNER) ** (2 / 3), r: 150, kind: 'desert', hue: 16, seed: 'rust moon', instep: 0.3 },
  ].map((moon) => {
    // One that goes farther off than EDGE is drawn nearer and smaller by as much, and so are the
    // giant, the ring and the moons its own light knows, so it looks and is shadowed the same.
    const light = moon.a + OUT > EDGE && moon.lead === undefined ? { ...lightOf({ sun: sun0, centre: planetAt, axis: axis0, planet: R, moons: MOONS }), sun: shared.sun, axis: shared.axis, ringMap: shared.ringMap } : shared;
    const material = moon.kind
      ? groundMaterial(light, { map: canvasTex(1024, 512, (g, w, h) => paintWorld(g, w, h, moon)), air: moon.kind === 'lava' ? '#FFC870' : moon.kind === 'desert' ? '#FFB48A' : '#BFE0FF', thick: moon.kind === 'desert' ? 0.22 : 0.08, molten: moon.kind === 'lava' ? 0.7 : 0, rough: 0.5, pits: moon.kind === 'ice' ? 0.25 : 0.4, seed: moon.r, moon: true, moons: MOONS, terrain: moon.kind })
      : rockMaterial(light, { ...moon, moons: MOONS });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(moon.r, 64, 32), material);
    mesh.name = moon.name;
    mesh.renderOrder = -8;
    scene.add(mesh);
    return { ...moon, mesh, light, at: new THREE.Vector3(), period: INNER * (moon.a / (R * 2.7)) ** 1.5 };
  });

  const turn = new THREE.Quaternion();
  const local = new THREE.Vector3();
  const tipped = new THREE.Vector3(1, 0, 0);
  const toSun = new THREE.Vector3();
  const toGiant = sight.clone();
  // Where the giant's middle lies from something `ahead` radians round the hangar's orbit, as a direction.
  const giantFrom = (when, ahead, into) => into.copy(sight).multiplyScalar(Math.cos(roundAt(when) + ahead)).addScaledVector(across, Math.sin(roundAt(when) + ahead));
  const reach = light ? light.position.distanceTo(light.target.position) : 0;
  const drawn = new THREE.Vector3();
  let drawnPower = -1;
  const disc = Math.asin(R / OUT);   // how wide the giant looks from the hangar, as an angle

  // Where everything is at `when` seconds of the clock. True when the hangar's light has moved
  // or changed enough to draw its shadows again.
  function place(when) {
    // The turn the hangar has made: everything fixed among the stars turns the other way past it.
    turn.setFromAxisAngle(orbitNormal, (-TAU * when) / DAY);
    scene.backgroundRotation.setFromQuaternion(turn);
    stars.quaternion.copy(turn);
    // The sun turns past with everything else, less the little its year has carried it on.
    const along = start + TAU * when * (1 / YEAR - 1 / DAY);
    toSun.copy(sight).multiplyScalar(Math.cos(along) * Math.cos(BETA)).addScaledVector(across, Math.sin(along) * Math.cos(BETA)).add(lift);
    shared.sun.value.copy(toSun);
    now = when;
    neighbours.place(when, turn);
    glow.position.copy(toSun).multiplyScalar(3100);
    // The giant goes on round the hall as the hangar goes round it.
    giantFrom(when, 0, toGiant);
    system.position.copy(from).addScaledVector(toGiant, OUT);
    shared.centre.value.copy(system.position);
    system.quaternion.copy(turn).multiply(tilt0);
    shared.axis.value.set(0, 1, 0).applyQuaternion(system.quaternion);
    spin.rotation.y = (TAU * when) / SPIN;
    moons.forEach((moon, i) => {
      if (moon.lead !== undefined) giantFrom(when, moon.lead, moon.at).multiplyScalar(-moon.a);
      else if (moon.instep) moon.at.copy(sight).multiplyScalar(Math.cos(moon.instep)).addScaledVector(across, Math.sin(moon.instep)).multiplyScalar(moon.a);
      else {
        const angle = moon.start + (TAU * when) / moon.period;
        moon.at.set(Math.cos(angle) * moon.a, 0, -Math.sin(angle) * moon.a).applyAxisAngle(tipped, moon.tilt).applyQuaternion(system.quaternion);
      }
      moon.at.add(system.position);
      shared.moons.value[i].set(moon.at.x, moon.at.y, moon.at.z, moon.r);
    });
    for (const moon of moons) {
      const near = Math.min(1, EDGE / moon.at.distanceTo(from));
      const nearer = (point) => point.sub(from).multiplyScalar(near).add(from);
      nearer(moon.mesh.position.copy(moon.at));
      moon.mesh.scale.setScalar(near);
      moon.mesh.lookAt(nearer(local.copy(system.position)));   // one face always to the giant
      if (moon.light === shared) continue;
      nearer(moon.light.centre.value.copy(system.position));
      for (const size of ['planet', 'ringIn', 'ringOut']) moon.light[size].value = shared[size].value * near;
      moons.forEach((other, i) => {
        nearer(local.copy(other.at));
        moon.light.moons.value[i].set(local.x, local.y, local.z, other.r * near);
      });
    }
    if (!light) return false;
    // The hangar's sunlight: from the sun, gone while the giant hides the sun or the sun is
    // below the hangar's floor, and coming back softly at each edge.
    const hidden = toSun.angleTo(toGiant);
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
  place(clock());
  // Space with nothing of the hall in it, for a room that opens on it alone (outside.js 'space'): a
  // scene that lists these very objects, which stay the hangar's and are moved with it, and what
  // hangs there: the giant (`at` where it is, `highest` where it stands when it is highest), the axis
  // it all wheels on and the sun, whose vectors are kept as they go.
  const open = new THREE.Scene();
  open.name = 'space';
  open.background = scene.background;
  open.backgroundRotation = scene.backgroundRotation;
  open.children = [stars, glow, neighbours.group, system, ...moons.map((moon) => moon.mesh)];
  scene.userData.space = { scene: open, from: from.clone(), body: { at: system.position, highest: planetAt.clone(), radius: R, tint: new THREE.Color('#8FB6EA') }, up: orbitNormal, suns: [{ dir: toSun, tint: new THREE.Color('#FFD9A8'), strength: 1 }] };
  return {
    sunAt: frame.sunAt,                              // the sun's longitude among the stars, for the system chart
    year: YEAR,
    tick(seconds, pixelRatio) {
      stars.material.uniforms.scale.value = pixelRatio;
      return place(clock());
    },
  };
}
