// Cosmos: draws one solar system from what systems.js worked out for it. The planet sits
// at the middle of a scene of its own; its moons go round it; its suns, stars, clouds and
// whatever else hangs on the sky stay infinitely far off by following the camera.
// voyage.js flies the ship here, says which session each body stands for and names them
// on screen.
import { THREE, canvasTex } from '../storyboard/rig.js';
import { dice, seedOf, moonOf, paintWorld } from './systems.js';
import { T } from './deck.js';

const SKY = 16000;                                  // how far off the sky is drawn; nothing in a system is further
export const DEPTH = { near: 1, far: 44000 };       // what the camera must see while it is out here
const UP = new THREE.Vector3(0, 1, 0);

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
const AIR = { banded: 0.7, storm: 0.7, ocean: 0.9, garden: 0.9, desert: 0.45, rocky: 0.12, ice: 0.5, lava: 0.4, haze: 1 };
const AIR_HUE = { ocean: 205, garden: 200, lava: 20 };

// A world's air: a shell just outside it that is clear face on and glows toward the edge,
// brightest on the side the first sun lights.
function air(radius, thick, color, sun) {
  return new THREE.Mesh(new THREE.SphereGeometry(radius * 1.035, 64, 40), new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(color) }, thick: { value: thick }, sun: { value: new THREE.Vector3(...sun) } },
    vertexShader: 'varying vec3 across; varying vec3 toEye; varying vec3 outward; void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); across = normalize(normalMatrix * normal); toEye = normalize(-seen.xyz); outward = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * seen; }',
    fragmentShader: 'uniform vec3 tint; uniform float thick; uniform vec3 sun; varying vec3 across; varying vec3 toEye; varying vec3 outward; void main() { float edge = 1.0 - max(dot(normalize(across), normalize(toEye)), 0.0); float day = 0.2 + 0.8 * smoothstep(-0.3, 0.5, dot(normalize(outward), sun)); gl_FragColor = vec4(tint, pow(edge, 2.2) * thick * day); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
  }));
}

// Flat bands round a planet, as seen in a ring: `near` and `far` are its edges in planet radii.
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

// The drawers for what else a system may hold, by the feature's id in systems.js. Each
// gets the feature as systems.js made it and returns what, if anything, moves each frame.
const DRAW = {
  // A stream of rocks round the planet, outside the ship's path and inside the moons'.
  belt(feature, { system, scene }) {
    const rand = dice(seedOf(`belt rocks/${system.seed}`));
    const r = system.planet.radius;
    const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: `hsl(${feature.hue}, 12%, 46%)`, roughness: 1, flatShading: true, fog: false }), feature.rocks);
    const spot = new THREE.Object3D();
    for (let i = 0; i < feature.rocks; i += 1) {
      const a = rand() * Math.PI * 2;
      const far = r * (feature.near + rand() * feature.wide);
      spot.position.set(Math.cos(a) * far, (rand() - 0.5) * r * 0.09, Math.sin(a) * far);
      spot.rotation.set(rand() * 6, rand() * 6, rand() * 6);
      const big = rand() < 0.06 ? 14 + rand() * 16 : 2.5 + rand() * 7;
      spot.scale.set(big, big * (0.6 + rand() * 0.5), big * (0.7 + rand() * 0.5));
      spot.updateMatrix();
      rocks.setMatrixAt(i, spot.matrix);
    }
    const ring = new THREE.Group();
    ring.rotation.x = feature.tilt;
    ring.add(rocks);
    scene.add(ring);
    return (dt) => {
      rocks.rotation.y += dt * 0.006;
    };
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

// The stars of one sky: where each is and what colour, most scattered evenly and some
// gathered into a band.
function starfield(spec, seed, from, count, size, opacity) {
  const rand = dice(seedOf(`stars ${from}/${seed}`));
  const axis = new THREE.Vector3(...spec.band.axis);
  const points = [];
  const tints = [];
  const tint = new THREE.Color();
  const at = new THREE.Vector3();
  for (let i = 0; i < count; i += 1) {
    const a = rand() * Math.PI * 2;
    const y = rand() * 2 - 1;
    const r = Math.sqrt(1 - y * y);
    at.set(Math.cos(a) * r, y, Math.sin(a) * r);
    if (rand() < spec.band.strength) at.addScaledVector(axis, -at.dot(axis) * (0.82 + rand() * 0.16)).normalize();
    points.push(at.x * SKY, at.y * SKY, at.z * SKY);
    tint.setHSL((((spec.hue + (rand() - 0.5) * 360 * spec.spread) % 360) + 360) % 360 / 360, 0.15 + rand() * 0.5, 0.7 + rand() * 0.28);
    tints.push(tint.r, tint.g, tint.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({ vertexColors: true, size, sizeAttenuation: false, fog: false, transparent: true, opacity, depthWrite: false, toneMapped: false }));
}

// `system` is what systemOf() gave. The planet is body 0; body n is its nth moon.
export function createCosmos(system) {
  const scene = new THREE.Scene();
  const { planet } = system;
  // Space is all but black, leaning blue to violet; the stars carry the sky's own colour.
  scene.background = new THREE.Color().setHSL((200 + (system.sky.hue % 100)) / 360, 0.5, 0.004);
  scene.add(new THREE.AmbientLight(new THREE.Color().setHSL(system.sky.hue / 360, 0.3, 0.7), 0.5));  // enough to make out a world's night side

  // ---- the sky: it goes wherever the camera goes, so nothing on it ever comes nearer ----
  const sky = new THREE.Group();
  scene.add(sky);
  sky.add(starfield(system.sky, system.seed, 'faint', Math.round(system.sky.stars * 0.86), 1.7, 0.85));
  sky.add(starfield(system.sky, system.seed, 'bright', Math.round(system.sky.stars * 0.14), 3.1, 1));
  for (const cloud of system.sky.clouds) {
    const at = new THREE.Vector3(...cloud.dir).multiplyScalar(SKY * 0.99);
    haze(sky, `hsl(${cloud.hue}, 75%, 55%)`, SKY * cloud.size, at, cloud.glow);
    haze(sky, `hsl(${(cloud.hue + 40) % 360}, 80%, 60%)`, SKY * cloud.size * 0.5, at.clone().addScaledVector(UP, SKY * 0.08).setLength(SKY * 0.99), cloud.glow * 0.8);
  }
  for (const sun of system.suns) {
    const at = new THREE.Vector3(...sun.dir).multiplyScalar(SKY * 0.95);
    haze(sky, sun.color, SKY * 0.62 * sun.size, at, 0.2);
    haze(sky, sun.color, SKY * 0.22 * sun.size, at, 0.75);
    haze(sky, '#FFFFFF', SKY * 0.075 * sun.size, at, 1);
    const light = new THREE.DirectionalLight(sun.color, 2.1 * sun.light);
    light.position.set(...sun.dir).multiplyScalar(1000);
    scene.add(light);
  }

  // ---- the planet ----
  const axis = new THREE.Group();
  axis.rotation.z = planet.tilt;
  scene.add(axis);
  const face = globe(planet, 2048, 72);
  axis.add(face);
  haze(scene, `hsl(${planet.hue}, 70%, 70%)`, planet.radius * 3, new THREE.Vector3(), 0.2);
  scene.add(air(planet.radius, AIR[planet.kind] ?? 0.5, `hsl(${AIR_HUE[planet.kind] ?? planet.hue}, 80%, 68%)`, system.suns[0].dir));
  if (planet.ring) axis.add(ringOf(planet.radius, planet.ring, system.seed));

  const moving = [];
  for (const feature of system.features) {
    const each = DRAW[feature.id]?.(feature, { system, scene, sky });
    if (each) moving.push(each);
  }

  // ---- the bodies a session can stand for: the planet, then one moon after another ----
  // A body whose session is waiting on the owner pulses red.
  const flareFor = (body) => haze(scene, T.alert, body.radius * 3.6, body.at, 0);
  const bodies = [{ at: new THREE.Vector3(), radius: planet.radius, kind: planet.kind, mesh: face, status: null }];
  bodies[0].flare = flareFor(bodies[0]);

  function setMoons(count) {
    while (bodies.length - 1 < count) {
      const n = bodies.length - 1;
      const spec = moonOf(system, n);
      const mesh = globe(spec, 512, 36);
      scene.add(mesh);
      const lean = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(spec.turn), 0, Math.sin(spec.turn)), spec.lean);
      const body = { at: new THREE.Vector3(), radius: spec.radius, kind: spec.kind, mesh, spec, lean, status: null };
      body.flare = flareFor(body);
      bodies.push(body);
      place(body, 0);
    }
    while (bodies.length - 1 > count) {
      const body = bodies.pop();
      for (const object of [body.mesh, body.flare]) {
        object.removeFromParent();
        object.geometry?.dispose();
        object.material.map?.dispose();
        object.material.dispose();
      }
    }
  }

  function place(body, seconds) {
    const a = body.spec.phase + seconds * body.spec.rate;
    body.at.set(Math.cos(a) * body.spec.far, 0, Math.sin(a) * body.spec.far).applyQuaternion(body.lean);
    body.mesh.position.copy(body.at);
  }

  return {
    scene,
    system,
    count: () => bodies.length,
    setMoons,
    // Where body i is now, and how big it is.
    at: (i) => bodies[Math.min(i, bodies.length - 1)].at,
    radius: (i) => bodies[Math.min(i, bodies.length - 1)].radius,
    kind: (i) => bodies[Math.min(i, bodies.length - 1)].kind,
    // The state of the session a body stands for.
    mark(i, status) {
      if (bodies[i]) bodies[i].status = status;
    },
    tick(dt, seconds, camera) {
      sky.position.copy(camera.position);
      face.rotation.y += dt * planet.spin;
      for (const each of moving) each(dt, seconds);
      bodies.forEach((body, i) => {
        if (i > 0) {
          place(body, seconds);
          body.mesh.rotation.y += dt * 0.02;
        }
        body.flare.position.copy(body.at);
        body.flare.material.opacity = body.status === 'blocked' ? 0.3 + 0.25 * Math.sin(seconds * 3.2) : 0;
      });
    },
    dispose() {
      scene.traverse((object) => {
        object.geometry?.dispose();
        if (object.material) {
          if (object.material.map !== soft) object.material.map?.dispose();
          object.material.dispose();
        }
      });
    },
  };
}
