// Cosmos: draws one solar system from what systems.js worked out for it, to the hangar's own
// standard (heavens.js). The planet sits at the middle of a scene of its own, turning on its
// axis, its ring round its equator; its moons go round it at the speeds their distances give
// them, each with one face to it, going dark in its shadow and laying theirs on it. Rocks go
// round too: a belt, when the system has one, and in every system a loose stream of them near
// the ship's own path, drifting past the windows. The sky is the system's own galaxy, baked
// once, with its nebulae and steady stars; its suns and whatever else hangs on it stay
// infinitely far off by following the camera, and go round there as systems.js reckons them:
// the planet round its suns, a pair of suns round each other, the far worlds and the comet each
// in the time its distance gives it. All of it, the turning worlds and the moons too, is set by
// the clock, so every machine shows the same sky. voyage.js flies the ship here, says which
// session each body stands for and names them on screen.
import { THREE, canvasTex } from '../storyboard/rig.js';
import { dice, seedOf, moonOf, orrery, clock } from './systems.js';
import { T } from './deck.js';
import { createTraffic } from './traffic.js';
import { bakeSky, steadyStars, sunGlow, lightOf, gasMaterial, ringTexture, ringGeometry, ringMaterial, rockSwarm, cometTail } from './heavens.js';
import { createLiving, LOW_PATH, GAS_PATH } from './living.js';

const SKY = 16000;                                  // how far off the sky is drawn; nothing in a system is further
export const DEPTH = { near: 1, far: 44000 };       // what the camera must see while it is out here
const UP = new THREE.Vector3(0, 1, 0);
export const ARRIVES = 0.9;                         // radians past noon, along its path, that a ship arrives: on toward sunset
const SHADOWS = 8;                                 // moons whose shadows the bodies take, the first so many

let soft = null;

// A soft round light: a sun's halo, a cloud of gas, a lamp.
function haze(parent, color, size, at, opacity) {
  soft ??= canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.22, 'rgba(255,255,255,0.5)');
    r.addColorStop(0.6, 'rgba(255,255,255,0.1)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false, toneMapped: false }));
  sprite.scale.set(size, size, 1);
  sprite.position.copy(at);
  parent.add(sprite);
  return sprite;
}

// The colour each kind of world's air glows, where that is not the world's own.
const AIR_HUE = { ocean: 207, garden: 203, lava: 9 };
const airOf = ({ kind, hue }) => hsl(AIR_HUE[kind] ?? hue, kind === 'rocky' ? 0.2 : kind === 'ice' ? 0.6 : kind === 'lava' ? 0.95 : 0.8, kind === 'lava' ? 0.42 : 0.56);

const hsl = (h, s, l) => new THREE.Color().setHSL((((h % 360) + 360) % 360) / 360, s, l);

// The colours a gas world's clouds are drawn in, by its kind and hue.
function cloudsOf(kind, hue) {
  if (kind === 'storm') return { deep: hsl(hue, 0.35, 0.1), mid: hsl(hue + 8, 0.35, 0.24), pale: hsl(hue + 20, 0.3, 0.6), storm: hsl(hue + 40, 0.6, 0.88), turb: 1.8 };
  if (kind === 'haze') return { deep: hsl(hue, 0.42, 0.22), mid: hsl(hue + 10, 0.42, 0.33), pale: hsl(hue - 6, 0.36, 0.48), storm: hsl(hue, 0.26, 0.6), turb: 0.5 };
  return { deep: hsl(hue, 0.45, 0.2), mid: hsl(hue + 15, 0.42, 0.38), pale: hsl(hue - 12, 0.3, 0.72), storm: hsl(hue - 25, 0.7, 0.45), turb: 1 };
}

const CITIES = { garden: 1, ocean: 0.8 };            // how lit a living world's night side is

const GAS = new Set(['banded', 'storm', 'haze']);

// The plane the ship circles the planet in, as voyage.js lays it: its normal and the way out
// from the middle where the circle starts.
function pathPlane(system) {
  const { lean, turn } = system.path;
  const n = new THREE.Vector3(Math.sin(lean) * Math.cos(turn), Math.cos(lean), Math.sin(lean) * Math.sin(turn));
  const u = new THREE.Vector3(1, 0, 0).addScaledVector(n, -n.x).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, n, new THREE.Vector3().crossVectors(u, n)));
}

// The colours of a system's rocks: greys leaning toward the system's own hue.
const rockColors = (hue) => [hsl(hue, 0.08, 0.42), hsl(hue + 20, 0.12, 0.34), hsl(hue - 15, 0.06, 0.5), hsl(30, 0.14, 0.36), hsl(220, 0.05, 0.46)];

// The drawers for what else a system may hold, by the feature's id in systems.js. Each
// gets the feature as systems.js made it and returns what, if anything, moves each frame.
const DRAW = {
  // A belt of rocks round the planet's equator, outside the ship's path and inside the moons',
  // each rock going round at the speed its distance gives it.
  belt(feature, { system, equator, keep }) {
    const r = system.planet.radius;
    const swarm = rockSwarm({
      count: feature.rocks,
      seed: seedOf(`belt rocks/${system.seed}`),
      ring: (rand) => ({ far: r * (feature.near + rand() * feature.wide), lift: (rand() - 0.5) * r * 0.09, tilt: (rand() - 0.5) * 0.02 }),
      size: (rand) => (rand() < 0.06 ? 14 + rand() * 16 : 2.5 + rand() * 7),
      rate: KEPLER.rate, at: r * KEPLER.at,
      colors: rockColors(feature.hue),
    });
    equator.add(swarm.group);
    keep.push(swarm);
    return (dt, seconds) => swarm.tick(seconds);
  },
  // A comet on the sky: a bright head and a tail thinning away from it, away from the suns.
  comet(feature, { sky, nth }) {
    const color = `hsl(${feature.hue}, 80%, 78%)`;
    const head = haze(sky, '#FFFFFF', SKY * 0.03, new THREE.Vector3(), 1);
    head.name = 'comet';
    const tail = cometTail(color);
    sky.add(tail.mesh);
    return (dt, seconds, round) => {
      const now = round.comet[nth];
      head.position.set(...now.dir).multiplyScalar(SKY * 0.97);
      tail.lay((k, into) => into.set(...now.tail(k)).multiplyScalar(SKY * 0.97), SKY * 0.05);
    };
  },
  // Another world of the same system, far off: a small lit disc in its phase, sometimes ringed,
  // greater as the planet overtakes it.
  'far world'(feature, { system, sky, keep, nth }) {
    const ring = feature.ring ? { in: 1.4, out: 2.2 } : null;
    const light = lightOf({ sun: UP, sunColor: '#FFF6E8', centre: new THREE.Vector3(), axis: UP, planet: 1, ringIn: ring?.in ?? 0, ringOut: ring?.out ?? 0, ringMap: ring ? ringTexture(dice(seedOf(`far ring/${system.seed}`)), hsl(feature.hue + 40, 0.25, 0.8)) : null, moons: 1 });
    const world = new THREE.Group();
    world.name = 'far world';
    world.rotation.set(0.35, 0, 0.2);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), gasMaterial(light, { ...cloudsOf('banded', feature.hue), air: hsl(feature.hue, 0.8, 0.68), seed: feature.hue / 37, moons: 1 }));
    world.add(globe);
    if (ring) {
      const band = new THREE.Mesh(ringGeometry(ring.in, ring.out, 128), ringMaterial(light, 1));
      band.rotation.x = -Math.PI / 2;
      world.add(band);
    }
    sky.add(world);
    if (ring) keep.push(light.ringMap.value);
    light.axis.value.applyQuaternion(world.quaternion);
    return (dt, seconds, round) => {
      const now = round.far[nth];
      const size = (SKY * 0.045 * feature.size) / now.off;
      world.position.set(...now.dir).multiplyScalar(SKY * 0.9);
      world.scale.setScalar(size);
      globe.rotation.y = (seconds * 0.02) % (Math.PI * 2);
      light.sun.value.set(...now.sun);
      light.centre.value.copy(world.position).add(sky.position);
      light.planet.value = size;
      if (ring) [light.ringIn.value, light.ringOut.value] = [size * ring.in, size * ring.out];
    };
  },
};

// How fast things go round the planet: `rate` radians a second at `at` planet radii, faster
// nearer in and slower further out as the 3/2 power of the distance (Kepler's third law).
const KEPLER = { rate: 0.011, at: 3.3 };

// What the sky of a system looks like, for the baked background: its galaxy's band where the
// stars gather, a core along it, colours leaning to the sky's hue, its clouds as nebulae.
function skyLook(system) {
  const { sky } = system;
  const rand = dice(seedOf(`galaxy/${system.seed}`));
  const band = new THREE.Vector3(...sky.band.axis).normalize();
  const core = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).addScaledVector(band, 0).cross(band).normalize();
  const cool = hsl(sky.hue, 0.35, 0.022);
  const warm = hsl(sky.hue + 160, 0.4, 0.045);
  return {
    band: band.toArray(),
    core: core.toArray(),
    cool: [cool.r, cool.g, cool.b],
    warm: [warm.r, warm.g, warm.b],
    glow: 0.12 + 0.7 * sky.band.strength,
    nebulae: sky.clouds.map((cloud) => {
      const c = hsl(cloud.hue, 0.7, 0.5).multiplyScalar(cloud.glow * 0.2);
      return { dir: cloud.dir, size: Math.min(0.6, 0.22 + cloud.size * 0.25), color: [c.r, c.g, c.b] };
    }),
  };
}

// `system` is what systemOf() gave. The planet is body 0; body n is its nth moon.
export function createCosmos(given) {
  const rounds = orrery(given);
  const risen = rounds.at(clock()).suns;
  const system = { ...given, suns: given.suns.map((sun, i) => ({ ...sun, dir: risen[i] })) };   // its suns' directions are kept as they are now
  const scene = new THREE.Scene();
  const { planet } = system;
  // Near black until the sky is baked, on the first frame drawn here.
  scene.background = new THREE.Color().setHSL((200 + (system.sky.hue % 100)) / 360, 0.5, 0.004);
  scene.add(new THREE.AmbientLight(new THREE.Color().setHSL(system.sky.hue / 360, 0.3, 0.7), 0.5));  // enough to make out a ship on a world's night side
  let baked = null;
  const keep = [];

  // ---- the sky: it goes wherever the camera goes, so nothing on it ever comes nearer ----
  const sky = new THREE.Group();
  scene.add(sky);
  const stars = steadyStars({ count: Math.round(system.sky.stars * 2.2), radius: SKY * 0.98, band: system.sky.band.axis, seed: seedOf(`stars/${system.seed}`), lean: hsl(system.sky.hue, 0.6, 0.75), leanBy: system.sky.spread });
  sky.add(stars);
  const shining = system.suns.map((sun) => {
    const glow = sunGlow(sun.color, SKY * 0.06 * sun.size);
    glow.name = 'sun';
    sky.add(glow);
    const light = new THREE.DirectionalLight(new THREE.Color(sun.color).lerp(new THREE.Color('#FFFFFF'), 0.7), 2.1 * sun.light);
    scene.add(light);
    return { sun, glow, light };
  });

  // ---- the planet: tilted on its axis, its ring and belt round its equator ----
  const axis = new THREE.Group();
  // A gas world turns nearly in the plane the ship circles in, so its belts run along the way the
  // ship goes, and leans enough off it that its ring is never seen edge on.
  const over = pathPlane(system);
  const gas = GAS.has(planet.kind);
  if (gas) {
    const rand = dice(seedOf(`lean/${system.seed}`));
    const way = rand() * Math.PI * 2;
    axis.quaternion.copy(over).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(way), 0, Math.sin(way)), 0.13 + rand() * 0.12));
  } else {
    axis.rotation.set(planet.ring?.lean ?? 0, 0, planet.tilt);
  }
  scene.add(axis);
  axis.updateMatrixWorld();
  const toward = (sun, k) => new THREE.Color(sun.color).lerp(new THREE.Color('#FFFFFF'), 0.82).multiplyScalar(k);
  const ring = planet.ring ? { inner: planet.radius * planet.ring.near, outer: planet.radius * planet.ring.far, map: ringTexture(dice(seedOf(`ring/${system.seed}`)), hsl(planet.ring.hue, 0.22, 0.82)) } : null;
  const light = lightOf({
    sun: new THREE.Vector3(...system.suns[0].dir),
    sunColor: toward(system.suns[0], system.suns[0].light),
    sun2: system.suns[1] ? new THREE.Vector3(...system.suns[1].dir) : null,
    sun2Color: system.suns[1] ? toward(system.suns[1], system.suns[1].light * 0.6) : '#000000',
    centre: new THREE.Vector3(),
    axis: new THREE.Vector3(0, 1, 0).applyQuaternion(axis.quaternion),
    planet: planet.radius,
    ringIn: ring?.inner ?? 0,
    ringOut: ring?.outer ?? 0,
    ringMap: ring?.map ?? null,
    moons: SHADOWS,
  });
  // The world is drawn whole, ground or clouds, weather and air, by living.js, turned so that the first
  // of its places lies under the ship as it arrives (voyage.js cross).
  if (gas) over.copy(axis.quaternion);
  const sunward = new THREE.Vector3(...system.suns[0].dir).applyQuaternion(over.clone().invert());
  over.multiply(new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(-sunward.z, sunward.x) + ARRIVES + 0.12 - Math.PI / 8));
  const living = createLiving(light, { kind: planet.kind, hue: planet.hue, seed: planet.seed, radius: planet.radius, turn: over, cities: CITIES[planet.kind], moons: SHADOWS });
  // The light it throws into a ship's rooms is its air's or its clouds' own colour (outside.js).
  const tinted = (mesh, { kind, hue }) => mesh.traverse((part) => { part.userData.tint = GAS.has(kind) ? cloudsOf(kind, hue).pale : airOf({ kind, hue }); });
  tinted(living.mesh, planet);
  scene.add(living.mesh);
  if (ring) {
    const band = new THREE.Mesh(ringGeometry(ring.inner, ring.outer), ringMaterial(light, SHADOWS));
    band.rotation.x = -Math.PI / 2;
    axis.add(band);
  }
  const equator = new THREE.Group();                 // what goes round in the equator's plane
  axis.add(equator);

  const moving = [];
  const drawn = {};
  for (const feature of system.features) {
    const nth = (drawn[feature.id] = (drawn[feature.id] ?? -1) + 1);
    const each = DRAW[feature.id]?.(feature, { system, scene, sky, equator, keep, nth });
    if (each) moving.push(each);
  }

  // Everything on the sky where it is at `seconds` of the clock, and the light from its suns.
  function wheel(dt, seconds) {
    const round = rounds.at(seconds);
    shining.forEach(({ sun, glow, light: lamp }, i) => {
      sun.dir = round.suns[i];
      glow.position.set(...sun.dir).multiplyScalar(SKY * 0.95);
      lamp.position.set(...sun.dir).multiplyScalar(1000);
    });
    light.sun.value.set(...round.suns[0]);
    if (round.suns[1]) light.sun2.value.set(...round.suns[1]);
    for (const each of moving) each(dt, seconds, round);
  }

  // A loose stream of rocks near the ship's path round the planet, in every system: all
  // further out than it, so they drift by overhead but never into the ship. How thick it is differs from system to system.
  {
    const r = planet.radius;
    const thick = dice(seedOf(`stream/${system.seed}`))();
    const swarm = rockSwarm({
      count: Math.round(70 + thick * 150),
      seed: seedOf(`stream rocks/${system.seed}`),
      ring: (rand) => {
        const out = rand() * (planet.ring ? 0.26 : 0.4);   // over the ship's path, and never into a ring
        return { far: r * (1.5 + out), lift: (rand() - 0.5) * r * 0.24, tilt: 0 };
      },
      size: (rand) => (rand() < 0.05 ? 7 + rand() * 9 : 0.8 + rand() * 4),
      rate: KEPLER.rate, at: r * KEPLER.at,
      colors: rockColors(planet.hue),
    });
    swarm.group.quaternion.copy(pathPlane(system));
    scene.add(swarm.group);
    keep.push(swarm);
    moving.push((dt, seconds) => swarm.tick(seconds));
  }

  const traffic = createTraffic(scene);

  // ---- the bodies a session can stand for: the planet, then one moon after another ----
  // A body whose session is waiting on the owner pulses red.
  const flareFor = (body) => haze(scene, T.alert, body.radius * 3.6, body.at, 0);
  const bodies = [{ at: new THREE.Vector3(), radius: planet.radius, kind: planet.kind, mesh: living.mesh, status: null }];
  bodies[0].flare = flareFor(bodies[0]);

  function setMoons(count) {
    while (bodies.length - 1 < count) {
      const n = bodies.length - 1;
      const spec = moonOf(system, n);
      const own = createLiving(light, { kind: spec.kind, hue: spec.hue, seed: spec.seed, radius: spec.radius, turn: new THREE.Quaternion(), moons: SHADOWS, moon: true });
      const { mesh } = own;
      tinted(mesh, spec);
      scene.add(mesh);
      const lean = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(spec.turn), 0, Math.sin(spec.turn)), spec.lean);
      const body = { at: new THREE.Vector3(), radius: spec.radius, kind: spec.kind, mesh, own, spec, lean, status: null };
      body.flare = flareFor(body);
      bodies.push(body);
      place(body, clock());
    }
    while (bodies.length - 1 > count) {
      const body = bodies.pop();
      body.own.dispose();
      for (const object of [body.mesh, body.flare]) {
        object.removeFromParent();
        object.geometry?.dispose();
        object.material.uniforms?.map?.value?.dispose();
        object.material.map?.dispose();
        object.material.dispose();
      }
      if (bodies.length - 1 < SHADOWS) light.moons.value[bodies.length - 1].set(0, 0, 0, 0);
    }
  }

  // A moon on its path at `seconds`, one face always to the planet.
  function place(body, seconds) {
    const a = body.spec.phase + seconds * body.spec.rate;
    body.at.set(Math.cos(a) * body.spec.far, 0, -Math.sin(a) * body.spec.far).applyQuaternion(body.lean);
    body.mesh.position.copy(body.at);
    body.mesh.lookAt(0, 0, 0);
  }

  wheel(0, clock());

  return {
    scene,
    system,
    low: gas ? GAS_PATH : LOW_PATH,                 // how close in the ship goes round
    count: () => bodies.length,
    setMoons,
    // Where body i is now, and how big it is.
    at: (i) => bodies[Math.min(i, bodies.length - 1)].at,
    radius: (i) => bodies[Math.min(i, bodies.length - 1)].radius,
    status: (i) => bodies[i]?.status ?? null,
    traffic: traffic.fly,
    kind: (i) => bodies[Math.min(i, bodies.length - 1)].kind,
    // The state of the session a body stands for.
    mark(i, status) {
      if (bodies[i]) bodies[i].status = status;
    },
    // Bake the sky the first time this system is drawn, and keep the stars sized for the screen.
    prerender(renderer) {
      stars.material.uniforms.scale.value = renderer.getPixelRatio();
      for (const body of bodies) body.own?.load(renderer);
      if (baked) return;
      baked = bakeSky(renderer, skyLook(system), 1024);
      scene.background = baked;
      living.load(renderer);
    },
    tick(dt, seconds, camera) {
      const now = clock();
      sky.position.copy(camera.position);
      living.tick(dt, camera);
      wheel(dt, now);
      bodies.forEach((body, i) => {
        if (i > 0) {
          place(body, now);
          body.own.tick(dt, camera);
          if (i - 1 < SHADOWS) light.moons.value[i - 1].set(body.at.x, body.at.y, body.at.z, body.radius);
        }
        body.flare.position.copy(body.at);
        body.flare.material.opacity = body.status === 'blocked' ? 0.3 + 0.25 * Math.sin(seconds * 3.2) : 0;
      });
    },
    dispose() {
      for (const swarm of keep) swarm.dispose();
      traffic.dispose();
      living.dispose();
      baked?.dispose();
      for (const body of bodies) body.own?.dispose();
      ring?.map.dispose();
      scene.traverse((object) => {
        object.geometry?.dispose();
        if (object.material) {
          if (object.material.map !== soft) object.material.map?.dispose();
          object.material.uniforms?.map?.value?.dispose?.();
          object.material.dispose();
        }
      });
    },
  };
}
