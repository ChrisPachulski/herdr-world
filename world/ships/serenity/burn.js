// The full burn, as seen through Serenity's windows and on her aft monitor: what lies outside the
// ship from the moment she lights her drive until she coasts into her path round the planet
// (interior.flight, contract.md, "Flying from inside"). She has no faster-than-light drive, so it
// is a hard burn, not a jump, as the show has it: a still field of stars with the system's sun
// ahead; the tail glows, then the burn kicks in with a flare of the drive and a bright ring bursting
// off it, seen on the aft monitor; the stars stay put, the nearest few drawn out a hand's breadth,
// and it is the dust and ice specks streaming past close to the glass that carry the speed; a faint
// amber haze warms only the far edges of the view while the burn holds. Going out, the planet she is bound for grows ahead from a point to a disc; then the
// burn cuts, the streaks shrink back to points and she coasts. Coming home there is no planet, and
// the sun swings off to one side.
//
// It is drawn in its own coordinates: the ship at the origin, her nose toward -z. Her hull is there
// too, its drive burning, so the aft monitor's camera on her spine sees the tail flare and her own
// windows show her frames. The sky is carried along with the eye that looks at it. What it looks
// like depends on p alone: the stars are placed by a hash of their number, and each picture only
// sets a few numbers the shaders read.
import { THREE, canvasTex } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import { build, burn as glowDrive, lower, turnPods, PAINT, ACCENT } from './hull.js';
import { hash, LAMPS } from './kit.js';
import { DRIVE, REST, STAND } from './lines.js';

export const SECONDS = 7;
const FIELD = 1600;             // the still stars, over the whole sky
const SKY = 900;                // and how far off they are
const STREAKS = 220;            // the stars that draw out ahead
const NEAR = 40;                // the nearest of those, metres ahead
const DEEP = 900;               // and how far beyond that they reach
const WIDE = 160;               // the furthest one lies off the line ahead
const REACH = 4;                // the longest a streak grows: a few metres
const RUN = 300;                // how far the streaking stars come over the burn
const DUST = 900;               // the specks that stream past the glass
const DRIFT = 1100;             // and how far they come over the burn
const BOX = [26, 16, 90];       // the space round the eye they fill: across, up, along
const PLANET = 300;             // the planet's radius
const SUN = [-0.18, 0.08, -1];  // where the system's sun lies ahead

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

const THRUST = [0.16, 0.29, 0.83, 0.93];
const smoothIntegral = (a, b, x) => {
  const p = clamp((x - a) / (b - a));
  return (b - a) * p ** 3 * (1 - 0.5 * p) + Math.max(0, x - b);
};
const [ON, FULL, CUT, OFF] = THRUST;
const runAt = (p) => smoothIntegral(ON, FULL, p) - smoothIntegral(CUT, OFF, p);
const trim = (from, to, p) => from + (to - from) * ease(0, 1, p);

// The collar lights around the stern before the shafts open and the ship begins her run.
export function stage(p) {
  const q = clamp(p);
  const kick = ease(ON, FULL, q) * (1 - ease(CUT, OFF, q));
  return {
    kick,
    level: 0.28 + 0.72 * kick,
    ring: ease(0.035, 0.125, q) * (1 - 0.75 * ease(CUT, 0.98, q)),
    flare: kick * (0.75 + 0.25 * ease(FULL, 0.40, q)),
    stretch: ease(ON, 0.34, q) * (1 - ease(CUT, 0.95, q)),
    travel: (RUN * runAt(q)) / runAt(1),
    dust: ease(ON, 0.30, q) * (1 - ease(0.86, 0.95, q)),
    haze: 0.4 * kick,
    planet: ease(0.6, 1, q),
    swing: ease(0.45, 1, q),
  };
}

// How the burn lights a room that looks out on it: how bright, and in what colour.
export function shine(p) {
  const { ring, kick, flare } = stage(p);
  return { amount: Math.min(1, 0.16 * ring + 0.30 * kick + 0.72 * flare), color: LAMPS.burn };
}

export function ringBurn(parts, now) {
  const drive = parts?.drive;
  if (!drive) return;
  glowDrive(parts, now.level, now.flare, 'burn', now.ring);
  drive.core.material.opacity *= 0.28 + 0.35 * now.kick;
  drive.halo.material.opacity *= 0.35 + 0.35 * now.flare;
  drive.burst.material.opacity *= 0.60;
}

// The berth model and the window effect share the collar-to-thrust progression.
export function watchedBurn(parts, _level, state = 'docked', p = 0, t = 0) {
  if (!parts) return;
  parts.sortieOwnsDrive = state !== 'docked';
  const at = { lifting: ['lift', p], landing: ['land', 1 - p], inbound: ['drop', 1] }[state];
  if (at) {
    const [phase, flight] = at;
    idle(t, parts, { phase, flight });
    return;
  }
  idle(t, parts, { phase: state === 'outbound' ? 'orbit' : 'docked' });
  if (state === 'winding') ringBurn(parts, stage(0.11 * p));
  if (state === 'charging' || state === 'jumping' || state === 'arriving') {
    turnPods(parts, 0);
    const progress = state === 'charging' ? 0.10 + 0.67 * p : state === 'jumping' ? 0.77 + 0.15 * p : 0.91 + 0.09 * p;
    ringBurn(parts, stage(progress));
  }
}

// The cool coast leaves a short, widening trace behind the drive. Two strips cross on the axis
// so the lit gas has a profile from above and from the flank.
export function fitCoast(group, parts) {
  const geometry = new THREE.BufferGeometry();
  const vertices = [];
  const uv = [];
  for (const [x, y] of [[1, 0], [0, 1]]) {
    const corners = [[-0.37 * x, -0.37 * y, 0], [0.37 * x, 0.37 * y, 0], [0.94 * x, 0.94 * y, -2.7], [-0.94 * x, -0.94 * y, -2.7]];
    for (const i of [0, 1, 2, 0, 2, 3]) vertices.push(...corners[i]);
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const material = new THREE.ShaderMaterial({
    uniforms: { strength: { value: 0 } },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 at;
      uniform float strength;
      void main() {
        float across = 1.0 - smoothstep(0.0, 0.5, abs(at.x - 0.5));
        float along = (1.0 - smoothstep(0.0, 1.0, at.y)) * smoothstep(0.0, 0.10, at.y);
        gl_FragColor = vec4(mix(vec3(0.66, 0.49, 1.0), vec3(0.23, 0.07, 0.80), at.y), across * along * strength);
      }
    `,
    side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const plume = new THREE.Mesh(geometry, material);
  plume.position.set(0, DRIVE.y, DRIVE.hub.z);
  plume.scale.setScalar(1e-4);
  plume.visible = false;
  group.add(plume);
  parts.coastPlume = plume;
}

export function idle(t, parts, { flight = 0, phase = 'docked', outside = 'hangar' } = {}) {
  if (!parts) return;
  const f = clamp(flight);
  const goingDown = phase === 'land' && outside === 'hangar';
  const lifting = phase === 'lift' && outside === 'hangar';
  const returning = phase === 'drop' && outside === 'hangar';
  const coasting = phase === 'orbit' || (outside === 'orbit' && (phase === 'lift' || phase === 'drop'));
  let angle = REST;
  let wash = 0;
  if (lifting) {
    angle = f < 0.45 ? trim(REST, STAND, (f - 0.04) / 0.41) : trim(STAND, 0, (f - 0.45) / 0.55);
    wash = ease(0.18, 0.38, f) * (1 - ease(0.48, 0.72, f));
  } else if (returning) {
    angle = trim(0, STAND * 0.2, (1 - f) / 0.4);
  } else if (goingDown) {
    angle = f > 0.3 ? trim(STAND * 0.2, STAND, (0.6 - f) / 0.30) : trim(REST, STAND, f / 0.30);
    wash = ease(0.015, 0.15, f) * (1 - ease(0.38, 0.56, f));
  } else if (phase !== 'docked') {
    angle = 0;
  }
  turnPods(parts, angle);
  parts.wash?.(wash);
  if (lifting || goingDown || returning) {
    const level = goingDown ? 0.4 * ease(0, 0.28, f) : 0.4 * ease(0, 0.51, f);
    glowDrive(parts, level, 0, level > 0 ? 'lift' : 'cold');
  } else if (coasting) {
    glowDrive(parts, 0.3 + 0.02 * Math.sin(t * 1.3), 0, 'orbit');
    if (parts.drive) parts.drive.violet.material.opacity *= 0.45;
  } else if (phase === 'drop' || phase === 'jump') {
    glowDrive(parts, 0.4 + 0.6 * f, 0, 'burn');
  } else {
    glowDrive(parts, 0, 0, 'cold');
  }
  if (parts.coastPlume) {
    parts.coastPlume.visible = coasting;
    parts.coastPlume.scale.setScalar(coasting ? 1 : 1e-4);
    parts.coastPlume.material.uniforms.strength.value = 0.7 + 0.08 * Math.sin(t * 1.3);
  }
}

const streakVertex = `
attribute vec4 star;
attribute vec2 corner;
uniform float travel;
uniform float stretch;
varying float vLight;
varying float vEnd;
void main() {
  float ahead = mod(star.z * ${DEEP.toFixed(1)} - travel, ${DEEP.toFixed(1)});
  float far = -(${NEAR.toFixed(1)} + ahead);
  float grow = max(0.002 * ahead, stretch * (0.35 + 0.65 * star.w) * ${REACH.toFixed(1)});
  float z = corner.y > 0.5 ? min(far + grow, -0.8) : far;
  vec2 out_ = vec2(cos(star.x), sin(star.x));
  vec2 side = vec2(-out_.y, out_.x);
  float wide = 0.0016 * -z + 0.004;
  vec3 at = vec3(out_ * star.y + side * corner.x * wide, z);
  vLight = (0.5 + 0.5 * star.w) * (1.0 - smoothstep(0.6, 1.0, ahead / ${DEEP.toFixed(1)}));
  vEnd = corner.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
}`;

const streakFragment = `
uniform float stretch;
varying float vLight;
varying float vEnd;
void main() {
  float tail = mix(1.0, 0.3, vEnd) * smoothstep(0.0, 0.1, stretch);
  gl_FragColor = vec4(vec3(1.0, 0.88, 0.7) * vLight * tail, 1.0);
}`;

const dustVertex = `
attribute vec4 seed;
uniform float travel;
uniform float size;
varying float vLight;
void main() {
  float along = mod(seed.z * ${BOX[2].toFixed(1)} + travel, ${BOX[2].toFixed(1)});
  vec3 at = vec3((seed.x - 0.5) * ${BOX[0].toFixed(1)}, (seed.y - 0.5) * ${BOX[1].toFixed(1)}, along - ${(BOX[2] - 4).toFixed(1)});
  vec4 seen = modelViewMatrix * vec4(at, 1.0);
  vLight = seed.w * (1.0 - smoothstep(${(BOX[2] * 0.5).toFixed(1)}, ${(BOX[2] - 4).toFixed(1)}, -seen.z));
  gl_PointSize = size * (0.6 + seed.w) / max(1.0, -seen.z);
  gl_Position = projectionMatrix * seen;
}`;

const dustFragment = `
uniform float dust;
varying float vLight;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = 1.0 - smoothstep(0.2, 0.5, length(d));
  gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * vLight * dust * r, 1.0);
}`;

const hazeVertex = `
varying vec3 vWay;
void main() {
  vWay = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const hazeFragment = `
uniform float haze;
varying vec3 vWay;
void main() {
  float edge = 1.0 - smoothstep(0.05, 0.55, -vWay.z);
  gl_FragColor = vec4(vec3(1.0, 0.66, 0.3) * haze * edge * 0.2, 1.0);
}`;

// A planet's face: bands of a cloudy blue-green world, fixed by hash.
function planetFace(pen, w, h) {
  const band = pen.createLinearGradient(0, 0, 0, h);
  band.addColorStop(0, '#C9D6D2');
  band.addColorStop(0.25, '#6E8F8A');
  band.addColorStop(0.5, '#4F7476');
  band.addColorStop(0.75, '#6E8F8A');
  band.addColorStop(1, '#C9D6D2');
  pen.fillStyle = band;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i += 1) {
    pen.fillStyle = `rgba(240, 244, 240, ${0.1 + 0.25 * hash(i + 501)})`;
    pen.beginPath();
    pen.ellipse(w * hash(i + 601), h * (0.15 + 0.7 * hash(i + 701)), w * (0.02 + 0.08 * hash(i + 801)), h * (0.006 + 0.02 * hash(i + 901)), 0, 0, Math.PI * 2);
    pen.fill();
  }
}

export function create({ outbound = true } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#010103');
  const carried = new THREE.Group();
  scene.add(carried);
  const made = [];
  const keep = (thing) => {
    made.push(thing);
    return thing;
  };

  // The light of the system's sun, and a little from the stars.
  const sunWay = new THREE.Vector3(...SUN).normalize();
  const sunlight = new THREE.DirectionalLight('#FFF2DC', 2.2);
  sunlight.position.copy(sunWay).multiplyScalar(-100).add(new THREE.Vector3(0, 60, 0));
  scene.add(sunlight);
  scene.add(new THREE.AmbientLight('#5A6274', 0.7));

  // The ship herself, nose toward -z, gear up, ramp shut and pods level, her drive burning.
  const ship = new THREE.Group();
  ship.rotation.y = Math.PI;
  scene.add(ship);
  const parts = build(ship, kit(ACCENT, PAINT));
  ship.traverse((child) => {
    if (child.userData.gear) child.visible = false;
  });
  lower(parts, 0);
  turnPods(parts, 0);

  // The still stars: points over the whole sky, a pixel or two across.
  const spread = new Float32Array(FIELD * 3);
  const shades = new Float32Array(FIELD * 3);
  for (let i = 0; i < FIELD; i += 1) {
    const up = 2 * hash(i * 3 + 9001) - 1;
    const round = hash(i * 3 + 9002) * Math.PI * 2;
    const off = Math.sqrt(1 - up * up);
    spread.set([off * Math.cos(round) * SKY, up * SKY, off * Math.sin(round) * SKY], i * 3);
    const k = 0.3 + 0.7 * hash(i * 3 + 9003) ** 2;
    shades.set([k, k * 0.96, k * 0.9], i * 3);
  }
  const field = keep(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const still = new THREE.Points(field, keep(new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
  still.frustumCulled = false;
  carried.add(still);

  // The sun ahead: a white-gold glare, and its halo.
  const glare = new THREE.Group();
  carried.add(glare);
  const disc = new THREE.Mesh(keep(new THREE.CircleGeometry(9, 24)), keep(new THREE.MeshBasicMaterial({ color: '#FFF6E0', toneMapped: false, depthWrite: false })));
  glare.add(disc);
  const halo = new THREE.Mesh(keep(new THREE.CircleGeometry(60, 32)), keep(new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy / 60.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vAt; void main() { float r = length(vAt); gl_FragColor = vec4(vec3(1.0, 0.85, 0.6) * pow(1.0 - r, 3.0) * 0.8, 1.0); }',
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })));
  halo.position.z = 0.5;
  glare.add(halo);

  // The planet she is bound for, lit by the sun.
  const map = keep(canvasTex(256, 128, planetFace));
  const planet = new THREE.Mesh(keep(new THREE.SphereGeometry(PLANET, 48, 24)), keep(new THREE.MeshStandardMaterial({ map, roughness: 0.9, metalness: 0 })));
  planet.visible = false;
  carried.add(planet);

  // The streaking stars: one long thin quad each, from the star back toward the eye.
  const star = new Float32Array(STREAKS * 4 * 4);
  const corner = new Float32Array(STREAKS * 4 * 2);
  const index = new Uint32Array(STREAKS * 6);
  for (let i = 0; i < STREAKS; i += 1) {
    const seed = [hash(i * 4 + 11) * Math.PI * 2, 3 + WIDE * hash(i * 4 + 12) ** 1.3, hash(i * 4 + 13), hash(i * 4 + 14)];
    for (let k = 0; k < 4; k += 1) {
      star.set(seed, (i * 4 + k) * 4);
      corner.set([k % 2 ? 1 : -1, k < 2 ? 0 : 1], (i * 4 + k) * 2);
    }
    index.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6);
  }
  const lines = keep(new THREE.BufferGeometry());
  lines.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAKS * 4 * 3), 3));
  lines.setAttribute('star', new THREE.BufferAttribute(star, 4));
  lines.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
  lines.setIndex(new THREE.BufferAttribute(index, 1));
  const streaks = new THREE.Mesh(lines, keep(new THREE.ShaderMaterial({
    uniforms: { travel: { value: 0 }, stretch: { value: 0 } },
    vertexShader: streakVertex,
    fragmentShader: streakFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })));
  streaks.frustumCulled = false;
  carried.add(streaks);

  // The dust and ice streaming past close to the glass.
  const seeds = new Float32Array(DUST * 4);
  for (let i = 0; i < DUST; i += 1) seeds.set([hash(i * 5 + 3001), hash(i * 5 + 3002), hash(i * 5 + 3003), 0.3 + 0.7 * hash(i * 5 + 3004)], i * 4);
  const specks = keep(new THREE.BufferGeometry());
  specks.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3));
  specks.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  const dust = new THREE.Points(specks, keep(new THREE.ShaderMaterial({
    uniforms: { travel: { value: 0 }, dust: { value: 0 }, size: { value: 60 } },
    vertexShader: dustVertex,
    fragmentShader: dustFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })));
  dust.frustumCulled = false;
  carried.add(dust);

  // The amber haze at the edges of the view while the burn holds: a sphere round the eye, seen from
  // inside, brightest away from straight ahead.
  const veil = new THREE.Mesh(keep(new THREE.SphereGeometry(40, 32, 16)), keep(new THREE.ShaderMaterial({
    uniforms: { haze: { value: 0 } },
    vertexShader: hazeVertex,
    fragmentShader: hazeFragment,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
  })));
  veil.frustumCulled = false;
  veil.renderOrder = 5;
  carried.add(veil);

  const at = new THREE.Vector3();
  const way = new THREE.Vector3();
  return {
    scene,
    seconds: SECONDS,
    depth: { near: 0.1, far: 4000 },
    // p runs 0 to 1 through the burn. Only numbers are set here; the shaders draw the rest.
    frame(p, camera, out = outbound) {
      const q = clamp(p);
      const now = stage(q);
      if (camera) carried.position.copy(at.setFromMatrixPosition(camera.matrixWorld));
      ringBurn(parts, now);
      streaks.material.uniforms.travel.value = now.travel;
      streaks.material.uniforms.stretch.value = now.stretch;
      dust.material.uniforms.travel.value = (now.travel * DRIFT) / RUN;
      dust.material.uniforms.dust.value = now.dust;
      dust.visible = now.dust > 0.001;
      veil.material.uniforms.haze.value = now.haze;
      veil.visible = now.haze > 0.001;
      still.material.opacity = 1 - 0.15 * now.stretch;
      // The sun: ahead going out; swinging off to one side coming home.
      way.set(...SUN);
      if (!out) way.set(SUN[0] - 1.6 * now.swing, SUN[1], SUN[2] + 0.9 * now.swing);
      way.normalize();
      glare.position.copy(way).multiplyScalar(SKY * 0.9);
      glare.lookAt(carried.position);
      sunlight.position.copy(way).multiplyScalar(100);
      // The planet: going out, from a point far ahead to a disc filling a good part of the view.
      planet.visible = out && now.planet > 0;
      if (planet.visible) {
        const far = 3800 - 2900 * now.planet;
        planet.position.set(0.05 * far, -0.08 * far, -far);
        planet.rotation.y = 0.4 + 0.3 * q;
      }
    },
    dispose() {
      for (const thing of made) thing.dispose();
      ship.traverse((child) => {
        if (!child.isMesh && !child.isSprite) return;
        if (child.isMesh) child.geometry.dispose();
        for (const material of [child.material].flat()) {
          if (child.isMesh) material.map?.dispose();
          material.dispose();
        }
      });
    },
  };
}
