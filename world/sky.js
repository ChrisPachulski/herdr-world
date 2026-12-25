// The rest of the hangar's solar system, as it is seen from the station: the giant the hangar
// goes round is one world of eight about its sun. The near worlds show as small lit discs, each
// in its phase as the sun lights it from where it stands; the far ones are points of light that
// any patient watcher can pick out from the stars, since they keep to the sun's path round the
// sky, do not twinkle, have colours of their own and creep along against the stars from one
// minute to the next, the inner ones looping back now and then as the giant overtakes them. Each
// world is what its distance from the sun makes it: a molten one closest in, a world wrapped in
// cloud, a living one with its towns lit on its night side and a moon of its own, a desert, then
// the belt of rocks, the giant, two ice giants and a frozen dwarf. Far beyond them all the sun's
// companion, a small red star, shines as the brightest point in the sky. Now and then a meteor
// streaks across, and a comet hangs on the sky with its tail streaming away from the sun.
//
// Everything is worked out from the clock: where each world is on its circle round the sun at
// the speed Kepler gives its distance, and so where it is seen from the giant. space.js gives
// the sky's frame and turns all of it with the stars.
import { THREE, canvasTex } from '../storyboard/rig.js';
import { paintWorld } from './systems.js';
import { TAU, lightOf, gasMaterial, groundMaterial, rockMaterial, ringGeometry, ringMaterial, ringTexture, seeded, sunGlow } from './heavens.js';

export const HOME = 3.6;                            // the giant's distance from the sun, in AU
const SUN_HIDES = Math.cos((2.5 * Math.PI) / 180);  // a world farther than the sun and this close to it is lost in its glare
const FAR = 3050;                                   // how far off the worlds are drawn: inside the sun's glow and the stars, beyond the giant's moons
const DISC = 0.0022;                                // the angle (radians) under which a world shows as a disc rather than a point
export const BELT = { from: 2.05, to: 3.0, rocks: 1400 };
export const SUN_NAME = 'LANTERN';

// The worlds, inner to outer: `a` the orbit's radius (AU), `seen` the radius the world is drawn
// at (AU, made larger than life so the near ones show as discs), `at` where it was on its orbit
// at the clock's start (radians), `lean` its orbit's tilt, and the point's colour and
// brightness when it is too far to show as a disc.
export const WORLDS = [
  { id: 'ember', name: 'EMBER', kind: 'lava', hue: 22, a: 0.34, seen: 0.013, at: 1.1, lean: 0.07, color: '#FFB27A', bright: 1.1 },
  { id: 'shroud', name: 'SHROUD', kind: 'haze', hue: 46, a: 0.71, seen: 0.03, at: 4.0, lean: 0.034, color: '#FFF2CF', bright: 1.6 },
  { id: 'verdance', name: 'VERDANCE', kind: 'garden', hue: 202, a: 1.0, seen: 0.04, at: 2.4, lean: 0.0, color: '#CFE6FF', bright: 1.35, moon: true },
  { id: 'ochre', name: 'OCHRE', kind: 'desert', hue: 18, a: 1.52, seen: 0.03, at: 5.3, lean: 0.032, color: '#FFB894', bright: 1.15 },
  { id: 'giant', name: 'HALCYON', home: true, a: HOME, color: '#9EB6CF' },
  { id: 'glacier', name: 'GLACIER', kind: 'banded', hue: 176, a: 6.4, seen: 0.1, at: 0.5, lean: 0.013, color: '#C8F7F1', bright: 1.3, ring: true },
  { id: 'abyss', name: 'ABYSS', kind: 'storm', hue: 224, a: 10.8, seen: 0.12, at: 3.1, lean: 0.03, color: '#A9C2FF', bright: 1.05 },
  { id: 'rime', name: 'RIME', kind: 'ice', hue: 32, a: 17.5, seen: 0.05, at: 5.9, lean: 0.13, color: '#E9DFD0', bright: 0.6 },
];
export const COMET = { a: 2.6, e: 0.68, at: 0.9, lean: 0.3 };   // it dives inside Verdance's orbit and swings out past the giant's
export const COMPANION = { name: 'CINDER', lambda: 2.45, beta: 0.31, color: '#FF7A45' };   // the far red sun, fixed among the stars

// Where a body on a circle of radius `a` AU stands at `seconds`, about the sun, in the plane of
// the giant's orbit: [x, y, z], y up out of it. `year` is the giant's year in seconds. One with
// `e` goes on an ellipse that much drawn out, `a` its mean distance and `at` where it comes
// closest: quick there and slow far out, as Kepler has it.
export function helio(world, seconds, year) {
  const period = year * (world.a / HOME) ** 1.5;
  let angle = (world.at ?? 0) + (TAU * seconds) / period;
  let r = world.a;
  if (world.e) {
    const mean = TAU * ((seconds / period) % 1);
    let E = mean + world.e * Math.sin(mean);
    for (let i = 0; i < 12; i += 1) E -= (E - world.e * Math.sin(E) - mean) / (1 - world.e * Math.cos(E));
    r = world.a * (1 - world.e * Math.cos(E));
    angle = (world.at ?? 0) + 2 * Math.atan2(Math.sqrt(1 + world.e) * Math.sin(E / 2), Math.sqrt(1 - world.e) * Math.cos(E / 2));
  }
  const z = r * Math.sin(world.lean ?? 0) * Math.sin(angle - 1.3);
  return [r * Math.cos(angle), z, r * Math.sin(angle)];
}

// The giant's own place, set so the sun is where space.js puts it: `sunAt` is the sun's
// longitude seen from the giant.
export const homeAt = (sunAt) => [-HOME * Math.cos(sunAt), 0, -HOME * Math.sin(sunAt)];

// One soft round point of light, for the far worlds and the companion.
let soft = null;
export function softDot() {
  soft ??= canvasTex(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.18, 'rgba(255,255,255,0.85)');
    r.addColorStop(0.45, 'rgba(255,255,255,0.18)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });
  return soft;
}
function point(color, size) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  const mesh = new THREE.Points(geometry, new THREE.PointsMaterial({ map: softDot(), color, size, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -9;
  return mesh;
}

// `frame(longitude, latitude, into, absolute)` turns a place on the sky, reckoned among the
// stars as the sun's longitude is (frame.sunAt(seconds)), into a direction in the hangar's frame
// at the moment last placed; the latitude is from the sun's path unless `absolute`. `stars`,
// given to place(), is the turn the stars have made, for fixed things like the worlds' axes.
export function buildNeighbours(scene, { frame, year }) {
  const group = new THREE.Group();
  group.name = 'neighbours';
  scene.add(group);
  const live = [];
  for (const world of WORLDS) {
    if (world.home) continue;
    const light = lightOf({ sun: new THREE.Vector3(1, 0, 0), centre: new THREE.Vector3(), axis: new THREE.Vector3(0, 1, 0), planet: 1, ringIn: world.ring ? 1.35 : 0, ringOut: world.ring ? 2.3 : 0, ringMap: world.ring ? ringTexture(seeded(77), '#CFE9E4') : null, moons: 1 });
    const body = { kind: world.kind, hue: world.hue, seed: world.id };
    const material = world.kind === 'banded' || world.kind === 'storm' || world.kind === 'haze'
      ? gasMaterial(light, { ...cloudsOf(world), air: `hsl(${world.hue}, 70%, 70%)`, seed: world.a, moons: 1 })
      : groundMaterial(light, { map: canvasTex(1024, 512, (g, w, h) => paintWorld(g, w, h, body)), air: world.kind === 'garden' ? '#7FB8FF' : world.kind === 'lava' ? '#FF8A4A' : '#D8B08A', thick: world.kind === 'garden' ? 0.9 : 0.35, wet: world.kind === 'garden' ? 1 : 0, molten: world.kind === 'lava' ? 1 : 0, clouds: world.kind === 'garden' ? 0.7 : world.kind === 'desert' ? 0.08 : 0, cities: world.kind === 'garden' ? 1 : 0, seed: world.a * 7, rough: 0.8, pits: world.kind === 'ice' ? 0.6 : 0.3, moons: 1, terrain: world.kind });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), material);
    globe.renderOrder = -8;
    const holder = new THREE.Group();
    holder.add(globe);
    let ring = null;
    if (world.ring) {
      ring = new THREE.Mesh(ringGeometry(1.35, 2.3, 192), ringMaterial(light, 1));
      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = -7;
      holder.add(ring);
    }
    holder.name = world.id;
    group.add(holder);
    const dot = point(world.color, 3.2 * world.bright);
    dot.name = `${world.id} point`;
    group.add(dot);
    // Its axis among the stars, leaned a little each its own way.
    const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25 + world.a * 0.07, world.at, 0.12));
    let moon = null;
    if (world.moon) {
      moon = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), rockMaterial(light, { tint: '#9C9890', seed: 2.2, moons: 1 }));
      moon.renderOrder = -8;
      moon.name = `${world.id} moon`;
      group.add(moon);
    }
    live.push({ world, light, holder, globe, ring, dot, tilt, moon });
  }

  // The belt: rocks on circles between Ochre and the giant, each its own speed, seen as a faint
  // scatter along the sun's path, thickest where the belt is nearest.
  const rand = seeded(91);
  const rocks = Array.from({ length: BELT.rocks }, () => ({ a: BELT.from + (BELT.to - BELT.from) * rand() ** 0.8, at: rand() * TAU, lean: (rand() - 0.5) * 0.22, big: rand() ** 9 }));
  const beltGeometry = new THREE.BufferGeometry();
  const beltAt = new Float32Array(rocks.length * 3);
  const beltColour = new Float32Array(rocks.length * 3);
  rocks.forEach((rock, i) => {
    const k = 0.35 + 0.65 * rock.big + 0.15 * rand();
    beltColour.set([0.85 * k, 0.78 * k, 0.68 * k], i * 3);
  });
  beltGeometry.setAttribute('position', new THREE.BufferAttribute(beltAt, 3));
  beltGeometry.setAttribute('color', new THREE.BufferAttribute(beltColour, 3));
  const belt = new THREE.Points(beltGeometry, new THREE.PointsMaterial({ map: softDot(), size: 2.6, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
  belt.frustumCulled = false;
  belt.renderOrder = -9;
  group.add(belt);

  // The companion: a far red sun, the brightest point in the sky, with a faint halo.
  const twin = point(COMPANION.color, 9);
  const halo = sunGlow('#FF8A55', 14);
  halo.children.forEach((sprite, i) => {
    sprite.material.opacity = i ? 0.9 : 0.22;
  });
  twin.name = 'companion';
  group.add(twin, halo);

  // A comet on its long orbit; its tail points away from the sun and grows as it comes in.
  const cometHead = point('#E8F6FF', 5);
  const TAIL = 48;
  const tail = Array.from({ length: TAIL }, (_, i) => {
    const sprite = point(i < TAIL / 3 ? '#DFF2FF' : '#9CC8FF', 16 - (i * 9) / TAIL);
    sprite.material.opacity = 0.4 * (1 - i / TAIL) ** 1.4;
    group.add(sprite);
    return sprite;
  });
  cometHead.name = 'comet';
  group.add(cometHead);

  // Meteors: a streak every so often, somewhere on the sky, gone in under a second.
  const streak = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#FFF3DA', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
  streak.geometry.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 0, 0, 0], 3));
  streak.material.vertexColors = true;
  streak.frustumCulled = false;
  streak.visible = false;
  group.add(streak);

  const here = new THREE.Vector3();
  const rel = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const sunFrom = new THREE.Vector3();
  const look = (vec, into) => {
    // A vector in the sun's frame (x, y up, z) as seen in the hangar's frame.
    const lambda = Math.atan2(vec[2], vec[0]);
    const flat = Math.hypot(vec[0], vec[2]);
    return frame(lambda, Math.atan2(vec[1], flat), into);
  };
  let beltDrawn = -1;
  const beltTurn = new THREE.Quaternion();          // the hangar's turn undone, as it was when the belt was last placed
  function place(seconds, stars) {
    const sunAt = frame.sunAt(seconds);
    const home = homeAt(sunAt);
    for (const item of live) {
      const p = helio(item.world, seconds, year);
      const v = [p[0] - home[0], p[1] - home[1], p[2] - home[2]];
      const d = Math.hypot(...v);
      look(v, dir);
      here.copy(dir).multiplyScalar(FAR);
      const angle = Math.atan(item.world.seen / d);
      const radius = FAR * Math.tan(angle);
      item.holder.position.copy(here);
      item.holder.scale.setScalar(radius);
      item.holder.quaternion.copy(stars).multiply(item.tilt);
      look([-p[0], -p[1], -p[2]], sunFrom);
      item.light.sun.value.copy(sunFrom);
      item.light.centre.value.copy(here);
      item.light.planet.value = radius;
      item.light.axis.value.set(0, 1, 0).applyQuaternion(item.holder.quaternion);
      if (item.ring) {
        item.light.ringIn.value = radius * 1.35;
        item.light.ringOut.value = radius * 2.3;
      }
      // A disc once it is big enough to be one; a point of light before, as bright as its size,
      // its distance from the sun and from the giant, and how much of its lit face is turned this way.
      const disc = THREE.MathUtils.smoothstep(angle, DISC * 0.6, DISC * 1.4);
      // Every world is drawn nearer than the sun's glow, so one beyond the sun is hidden by hand
      // while it passes behind it; one between the sun and the hangar crosses its face, dark.
      const behind = d > HOME && -(v[0] * home[0] + v[1] * home[1] + v[2] * home[2]) / (d * HOME) > SUN_HIDES;
      item.holder.visible = disc > 0.02 && !behind;
      const phase = 0.5 * (1 + sunFrom.dot(dir.clone().negate()));
      const glowBy = item.world.bright * Math.min(1.6, (item.world.seen * 60) / (d * Math.sqrt(item.world.a))) * (0.35 + 0.65 * phase);
      item.dot.position.copy(here);
      item.dot.material.opacity = behind ? 0 : Math.min(1, glowBy) * (1 - disc * 0.85);
      if (item.moon) {
        const m = (TAU * seconds) / 420;
        rel.set(Math.cos(m) * 3.2, Math.sin(m) * 0.4, Math.sin(m) * 3.2).multiplyScalar(radius).applyQuaternion(item.holder.quaternion);
        item.moon.position.copy(here).add(rel);
        item.moon.scale.setScalar(radius * 0.27);
        item.moon.lookAt(here);                      // one face always to its world
        item.moon.visible = item.holder.visible;
        item.light.moons.value[0].set(item.moon.position.x, item.moon.position.y, item.moon.position.z, radius * 0.27);
      }
    }
    // The belt moves slowly round the sun: placed again only twice a second. In between it
    // turns with the rest of the sky as the hangar goes round, so it never stands and jumps.
    if (Math.abs(seconds - beltDrawn) > 0.5) {
      beltDrawn = seconds;
      beltTurn.copy(stars).invert();
      rocks.forEach((rock, i) => {
        const p = helio(rock, seconds, year);
        look([p[0] - home[0], p[1] - home[1], p[2] - home[2]], dir);
        beltAt.set([dir.x * (FAR - 10), dir.y * (FAR - 10), dir.z * (FAR - 10)], i * 3);
      });
      beltGeometry.attributes.position.needsUpdate = true;
    }
    belt.quaternion.copy(stars).multiply(beltTurn);
    frame(frame.sunAt(0) + COMPANION.lambda, COMPANION.beta, dir, true);
    twin.position.copy(dir).multiplyScalar(FAR + 20);
    halo.position.copy(twin.position);
    // The comet and its tail, the tail reaching away from the sun.
    const c = helio(COMET, seconds, year);
    const long = 0.0184 / Math.hypot(...c);          // the nearer the sun, the longer
    const cv = [c[0] - home[0], c[1] - home[1], c[2] - home[2]];
    look(cv, dir);
    cometHead.position.copy(dir).multiplyScalar(FAR - 5);
    tail.forEach((sprite, i) => {
      const k = 1 + (i + 1) * long;
      look([c[0] * k - home[0], c[1] * k - home[1], c[2] * k - home[2]], dir);
      sprite.position.copy(dir).multiplyScalar(FAR - 5);
    });
    // A meteor in each window of 11 seconds that has one, at a place and slant of its own.
    const slot = Math.floor(seconds / 11);
    const r = seeded(slot * 7 + 3);
    const startAt = slot * 11 + r() * 9;
    const age = seconds - startAt;
    if (r() < 0.75 && age > 0 && age < 0.7) {
      const lambda = r() * TAU;
      const beta = (r() - 0.35) * 1.1;
      frame(lambda, beta, dir, true);
      const across = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).cross(dir).normalize();
      const head = dir.clone().addScaledVector(across, 0.06 * age).normalize().multiplyScalar(1900);
      const back = dir.clone().addScaledVector(across, 0.06 * age - 0.025).normalize().multiplyScalar(1900);
      streak.geometry.attributes.position.setXYZ(0, head.x, head.y, head.z);
      streak.geometry.attributes.position.setXYZ(1, back.x, back.y, back.z);
      streak.geometry.attributes.position.needsUpdate = true;
      streak.material.opacity = Math.sin((age / 0.7) * Math.PI);
      streak.visible = true;
    } else streak.visible = false;
  }
  return { place, group };
}

// The colours a gas world is drawn in, by its kind and hue.
function cloudsOf(world) {
  const hsl = (h, s, l) => new THREE.Color().setHSL((((h % 360) + 360) % 360) / 360, s, l);
  const hue = world.hue;
  if (world.kind === 'storm') return { deep: hsl(hue, 0.5, 0.16), mid: hsl(hue + 8, 0.5, 0.32), pale: hsl(hue + 20, 0.45, 0.62), storm: hsl(hue + 40, 0.6, 0.88), turb: 1.6 };
  if (world.kind === 'haze') return { deep: hsl(hue, 0.4, 0.5), mid: hsl(hue + 8, 0.45, 0.62), pale: hsl(hue - 6, 0.4, 0.76), storm: hsl(hue, 0.3, 0.82), turb: 0.4 };
  return { deep: hsl(hue, 0.35, 0.3), mid: hsl(hue + 10, 0.35, 0.48), pale: hsl(hue - 8, 0.3, 0.75), storm: hsl(hue - 20, 0.5, 0.6), turb: 0.8 };
}
