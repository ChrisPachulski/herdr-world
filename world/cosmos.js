// Cosmos: draws one solar system from what systems.js worked out for it, to the hangar's own
// standard (heavens.js). The planet sits at the middle of a scene of its own, turning on its
// axis, its ring round its equator; its moons go round it at the speeds their distances give
// them, each with one face to it, going dark in its shadow and laying theirs on it. Rocks go
// round too: a belt, when the system has one, and in every system a loose stream of them near
// the ship's own path, drifting past the windows. The sky is the system's own galaxy, baked
// once, with its nebulae and steady stars; its suns and whatever else hangs on it stay
// infinitely far off by following the camera. voyage.js flies the ship here, says which
// session each body stands for and names them on screen.
import { THREE, canvasTex } from '../storyboard/rig.js';
import { dice, seedOf, moonOf, paintWorld } from './systems.js';
import { T } from './deck.js';
import { LEVEL } from './graphics.js';
import { createTraffic } from './traffic.js';
import { bakeSky, bakeWeather, steadyStars, sunGlow, lightOf, gasMaterial, cloudShell, airShell, ringTexture, ringGeometry, ringMaterial, rockSwarm } from './heavens.js';
import { createLiving, LOW_PATH } from './living.js';

const CLOUD_STEPS = { low: 6, medium: 8, high: 12, ultra: 18 }[LEVEL];   // how finely a line of sight is followed through a world's clouds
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

// A globe painted as its kind says. `wide` is how many pixels across its map is.
function globe(body, wide, segments) {
  const map = canvasTex(wide, wide / 2, (g, w, h) => paintWorld(g, w, h, body));
  const lit = body.kind === 'lava';
  return new THREE.Mesh(
    new THREE.SphereGeometry(body.radius, segments, Math.round(segments * 0.62)),
    new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0, fog: false, emissive: lit ? '#FF6A2A' : '#000000', emissiveMap: lit ? map : null, emissiveIntensity: lit ? 0.55 : 0 }),
  );
}

// How thick each kind of world's air is, from none to 1, and the colour it glows where that
// is not the world's own.
const AIR = { banded: 0.7, storm: 0.7, haze: 1 };
const airOf = ({ hue }) => hsl(hue, 0.8, 0.56);

// Flat bands round a far world, as seen in a ring: `near` and `far` are its edges in radii.
function ringOf(radius, ring, seed) {
  const rand = dice(seedOf(`ring/${seed}`));
  const mesh = new THREE.Mesh(new THREE.RingGeometry(radius * ring.near, radius * ring.far, 128), new THREE.MeshBasicMaterial({
    map: canvasTex(1024, 1024, (g, w) => {
      const from = (w / 2) * (ring.near / ring.far);
      const lanes = 34;
      for (let k = 0; k < lanes; k += 1) {
        if (rand() < 0.14) continue;                // a gap in the ring
        g.strokeStyle = `hsla(${(ring.hue + rand() * 30) % 360}, ${20 + rand() * 30}%, ${55 + rand() * 35}%, ${0.2 + rand() * 0.65})`;
        g.lineWidth = ((w / 2 - from) / lanes) * 1.05;
        g.beginPath();
        g.arc(w / 2, w / 2, from + ((k + 0.5) * (w / 2 - from)) / lanes, 0, 7);
        g.stroke();
      }
    }),
    transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false,
  }));
  mesh.rotation.x = -Math.PI / 2 + ring.lean;
  return mesh;
}

const hsl = (h, s, l) => new THREE.Color().setHSL((((h % 360) + 360) % 360) / 360, s, l);

// The colours a gas world's clouds are drawn in, by its kind and hue.
function cloudsOf(kind, hue) {
  if (kind === 'storm') return { deep: hsl(hue, 0.4, 0.06), mid: hsl(hue + 8, 0.34, 0.17), pale: hsl(hue + 20, 0.24, 0.42), storm: hsl(hue + 40, 0.4, 0.75), turb: 1.8 };
  if (kind === 'haze') return { deep: hsl(hue, 0.3, 0.16), mid: hsl(hue + 10, 0.3, 0.25), pale: hsl(hue - 6, 0.26, 0.38), storm: hsl(hue, 0.2, 0.5), turb: 0.6 };
  // Belts and zones a little apart in colour, as ammonia and what lies under it are, none of them bright.
  return { deep: hsl(hue * 0.35 + 8, 0.4, 0.1), mid: hsl(hue * 0.5 + 12, 0.32, 0.24), pale: hsl(hue * 0.35 + 24, 0.2, 0.52), storm: hsl(hue * 0.3 + 5, 0.55, 0.3), turb: 1.5 };
}

const GAS = new Set(['banded', 'storm', 'haze']);
const CITIES = { garden: 1, ocean: 0.8 };            // how lit a living world's night side is

// A gas world's surface; the solid ones are drawn whole by living.js.
const gasOf = (body, light) => gasMaterial(light, { ...cloudsOf(body.kind, body.hue), air: hsl(body.hue, 0.8, 0.68), seed: (seedOf(body.seed) % 1000) / 97, moons: SHADOWS, edge: 0.3 });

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
  // A comet on the sky: a bright head and a tail thinning away from it.
  comet(feature, { sky }) {
    const head = new THREE.Vector3(...feature.dir).multiplyScalar(SKY * 0.97);
    const across = new THREE.Vector3().crossVectors(head, UP).normalize();
    const along = across.clone().applyAxisAngle(head.clone().normalize(), feature.lean);
    const color = `hsl(${feature.hue}, 80%, 78%)`;
    haze(sky, '#FFFFFF', SKY * 0.03, head, 1);
    for (let i = 0; i < 16; i += 1) {
      const k = i / 15;
      haze(sky, color, SKY * (0.05 - 0.032 * k), head.clone().addScaledVector(along, SKY * feature.long * k).setLength(SKY * 0.97), 0.5 * (1 - k) ** 1.6);
    }
    return null;
  },
  // Another world of the same system, far off: a small lit disc, sometimes ringed.
  'far world'(feature, { system, sky }) {
    const body = { kind: 'banded', hue: feature.hue, seed: `far world/${system.seed}`, radius: SKY * 0.013 * feature.size };
    const world = globe(body, 256, 24);
    world.position.set(...feature.dir).multiplyScalar(SKY * 0.9);
    sky.add(world);
    if (feature.ring) {
      const ring = ringOf(body.radius, { near: 1.4, far: 2.2, hue: (feature.hue + 40) % 360, lean: 0.35 }, body.seed);
      ring.position.copy(world.position);
      sky.add(ring);
    }
    return null;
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
export function createCosmos(system) {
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
  for (const sun of system.suns) {
    const glow = sunGlow(sun.color, SKY * 0.06 * sun.size);
    glow.position.set(...sun.dir).multiplyScalar(SKY * 0.95);
    sky.add(glow);
    const light = new THREE.DirectionalLight(new THREE.Color(sun.color).lerp(new THREE.Color('#FFFFFF'), 0.7), 2.1 * sun.light);
    light.position.set(...sun.dir).multiplyScalar(1000);
    scene.add(light);
  }

  // ---- the planet: tilted on its axis, its ring and belt round its equator ----
  const axis = new THREE.Group();
  axis.rotation.set(planet.ring?.lean ?? 0, 0, planet.tilt);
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
  // A solid world is drawn whole, ground, weather and air, by living.js, turned so that the first
  // of its places lies under the ship as it arrives (voyage.js cross).
  const gas = GAS.has(planet.kind);
  const over = pathPlane(system);
  const sunward = new THREE.Vector3(...system.suns[0].dir).applyQuaternion(over.clone().invert());
  over.multiply(new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(-sunward.z, sunward.x) + ARRIVES + 0.12 - Math.PI / 8));
  const living = gas ? null : createLiving(light, { kind: planet.kind, hue: planet.hue, seed: planet.seed, radius: planet.radius, turn: over, cities: CITIES[planet.kind], moons: SHADOWS });
  const face = living?.mesh ?? new THREE.Mesh(new THREE.SphereGeometry(planet.radius, 256, 160), gasOf(planet, light));
  if (living) scene.add(face);
  else axis.add(face);
  // Its air, as thick as its kind has, glowing round its edge and burning at dusk.
  const thick = AIR[planet.kind] ?? 0.5;
  if (!living) scene.add(airShell(light, { inner: planet.radius, outer: planet.radius * (1.03 + 0.08 * thick), color: airOf(planet), power: (0.1 + 0.5 * thick) * 0.5 }));   // its clouds glow at the rim already
  // Its weather, a layer over the ground that goes round a little faster than it.
  const hues = gas ? cloudsOf(planet.kind, planet.hue) : null;
  const weather = gas ? cloudShell(light, { radius: planet.radius, inner: planet.radius * 1.002, outer: planet.radius * 1.013, moons: SHADOWS, steps: CLOUD_STEPS, thick: 0.4, tint: hues.pale.clone().multiplyScalar(0.8), shade: hues.mid.clone().lerp(hues.deep, 0.5) }) : null;
  let blown = null;
  if (weather) axis.add(weather);
  if (ring) {
    const band = new THREE.Mesh(ringGeometry(ring.inner, ring.outer), ringMaterial(light, SHADOWS));
    band.rotation.x = -Math.PI / 2;
    axis.add(band);
  }
  const equator = new THREE.Group();                 // what goes round in the equator's plane
  axis.add(equator);

  const moving = [];
  for (const feature of system.features) {
    const each = DRAW[feature.id]?.(feature, { system, scene, sky, equator, keep });
    if (each) moving.push(each);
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
  const bodies = [{ at: new THREE.Vector3(), radius: planet.radius, kind: planet.kind, mesh: face, status: null }];
  bodies[0].flare = flareFor(bodies[0]);

  function setMoons(count) {
    while (bodies.length - 1 < count) {
      const n = bodies.length - 1;
      const spec = moonOf(system, n);
      const own = createLiving(light, { kind: spec.kind, hue: spec.hue, seed: spec.seed, radius: spec.radius, turn: new THREE.Quaternion(), moons: SHADOWS, moon: true });
      const { mesh } = own;
      scene.add(mesh);
      const lean = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(spec.turn), 0, Math.sin(spec.turn)), spec.lean);
      const body = { at: new THREE.Vector3(), radius: spec.radius, kind: spec.kind, mesh, own, spec, lean, status: null };
      body.flare = flareFor(body);
      bodies.push(body);
      place(body, 0);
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

  return {
    scene,
    system,
    low: living ? LOW_PATH : null,                  // how close in the ship goes round, where that is not the usual way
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
      living?.load(renderer);
      if (!weather) return;
      blown = bakeWeather(renderer, { seed: (seedOf(planet.seed) % 1000) / 83, cover: 0.6, streak: 5 });
      weather.material.uniforms.weather.value = blown.texture;
    },
    tick(dt, seconds, camera) {
      sky.position.copy(camera.position);
      living?.tick(dt, camera);
      if (gas) {
        face.rotation.y += dt * planet.spin;
        weather.rotation.y += dt * planet.spin * 1.25;
      }
      for (const each of moving) each(dt, seconds);
      bodies.forEach((body, i) => {
        if (i > 0) {
          place(body, seconds);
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
      living?.dispose();
      baked?.dispose();
      blown?.dispose();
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
