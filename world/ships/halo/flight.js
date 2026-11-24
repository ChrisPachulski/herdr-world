// The Halo's run to the planet, as seen through its canopy: what lies outside the ship from the
// moment it clears the hangar until it comes out over the planet, or back at the station
// (interior.flight, contract.md, "Flying from inside"). A ring scout has no jump drive: its ring
// engines burn hard and the main engine lights behind them, so this is a long burn. Stars all
// round; the ring engines' wake, thin cyan streaks streaming past on every side; and the planet,
// small and low ahead at first, swelling until it fills the lower part of the view as the ship
// noses over it. Coming home it plays the other way: the planet falls away below and behind, and
// the streaks run until the hangar shows.
//
// It is drawn in its own coordinates: the ship at the origin, its nose toward -z. Everything is
// carried along with the eye that looks at it. What it looks like depends on p alone: stars and
// streaks are placed by a hash of their number, and each picture sets only a few numbers.
import { THREE, std, glow, canvasTex } from '../../../storyboard/rig.js';
import { PAL, hash } from './kit.js';

export const SECONDS = { out: 9.0, home: 7.0 };
const SKY = 6000;                                   // the stars' shell
const STARS = 1800;
const STREAKS = 260;                                // the wake's streaks that stream past
const DEEP = 900;                                   // how far ahead the streaks reach
const BEHIND = 160;                                 // how far behind the ship they run on before they go
const TUBE = [10, 140];                             // their distance off the line of flight, clear of the ring
const SPEED = 260;                                  // the burn's top speed, m/s
const RAMP = 0.18;                                  // the share of the burn spent speeding up, and slowing down
const STREAK = 0.03;                                // seconds of travel each streak's line is long
const ROLL = 0.22;                                  // how far the ship rolls into its turn, in radians
const PLANET = { r: 420, far: 5200, near: 640 };    // its radius, and how far off it is at the burn's start and end
const PITCH = [[0, 0.32], [0.5, 0.62], [0.85, 0.80], [1, 0.84]];   // how far below the line ahead the planet's middle lies, in radians
const SUN = new THREE.Vector3(0.45, 0.5, -0.74).normalize();

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// How far the ship has come at p, in metres, over a burn of `seconds`: speeding up evenly over the
// first RAMP of it, flat out, and slowing evenly over the last.
export function travelled(p, seconds) {
  const v = SPEED * seconds;
  const q = clamp(p);
  if (q < RAMP) return (v * q * q) / (2 * RAMP);
  if (q <= 1 - RAMP) return v * (RAMP / 2 + q - RAMP);
  const end = v * (1 - RAMP);
  return end - (v * (1 - q) * (1 - q)) / (2 * RAMP);
}

// The pace at p, 0 to 1 of the top speed: what the cockpit's thrust and speed readings follow.
export const pace = (p) => clamp(Math.min(p / RAMP, (1 - p) / RAMP, 1));

// The ship's roll at p, in radians: into the turn and out again, level at both ends.
export function bank(p) {
  const q = clamp(p);
  return ROLL * 16 * q * q * (1 - q) * (1 - q);
}

// How the burn lights the cockpit: the ring engines' cyan behind, strongest flat out, and the
// planet's blue as it comes near going out.
export function shine(p, outbound = true) {
  const near = outbound ? ease(0.5, 1, p) : 1 - ease(0, 0.5, p);
  return { amount: 0.12 + 0.18 * pace(p) + 0.15 * near, color: near > 0.5 ? '#BFD8FF' : PAL.burn };
}

// How far below the line ahead the planet's middle lies at p, going out.
function below(p) {
  const q = clamp(p);
  let i = 0;
  while (i < PITCH.length - 2 && q > PITCH[i + 1][0]) i += 1;
  const [[p0, a0], [p1, a1]] = [PITCH[i], PITCH[i + 1]];
  return a0 + (a1 - a0) * ease(p0, p1, q);
}

// The planet's face: oceans, land and cloud, drawn the same every time.
function face(pen, w, h) {
  pen.fillStyle = '#1F4E7A';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i += 1) {
    const x = hash(i * 7 + 1) * w;
    const y = (0.15 + 0.7 * hash(i * 7 + 2)) * h;
    const r = (0.02 + 0.07 * hash(i * 7 + 3)) * w;
    pen.fillStyle = i % 3 ? '#5E7F4A' : '#8C7A55';
    pen.beginPath();
    pen.ellipse(x, y, r, r * 0.6, hash(i * 7 + 4) * Math.PI, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = 'rgba(255, 255, 255, 0.55)';
  for (let i = 0; i < 90; i += 1) {
    const y = hash(i * 5 + 9) * h;
    pen.fillRect(hash(i * 5 + 8) * w, y, (0.05 + 0.2 * hash(i * 5 + 7)) * w, 2 + 4 * hash(i * 5 + 6));
  }
}

// The streaks: short lines along the line of flight, each a seed (its angle round the line, its
// distance off it, where along the run it starts, how bright), moved by `travel` and stretched by
// `reach`, fading in far ahead and out behind.
const streakVertex = `
  attribute vec4 seed;
  attribute float tail;
  uniform float travel;
  uniform float reach;
  varying float vFade;
  void main() {
    float span = ${(DEEP + BEHIND).toFixed(1)};
    float z = -${DEEP.toFixed(1)} + mod(seed.z * span + travel, span);
    z += tail * reach;
    vec3 p = vec3(cos(seed.x) * seed.y, sin(seed.x) * seed.y, z);
    float ahead = clamp((z + ${DEEP.toFixed(1)}) / 200.0, 0.0, 1.0);
    float gone = clamp((${BEHIND.toFixed(1)} - z) / 60.0, 0.0, 1.0);
    vFade = ahead * gone * (0.35 + 0.65 * seed.w);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const streakFragment = `
  uniform float pace;
  varying float vFade;
  void main() {
    gl_FragColor = vec4(0.5, 0.9, 1.0, vFade * pace);
  }
`;

// A soft disc with a bright edge, for the air round the planet's limb.
function airRing(pen, w, h) {
  const r = pen.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,0)');
  r.addColorStop(0.8, 'rgba(255,255,255,0.9)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = r;
  pen.fillRect(0, 0, w, h);
}

export function create({ outbound = true } = {}) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000306');
  const carried = new THREE.Group();
  scene.add(carried);
  const sky = new THREE.Group();                    // what the ship banks against: stars, planet, sun
  sky.rotation.order = 'ZYX';
  carried.add(sky);
  const geometries = [];
  const materials = [];
  const textures = [];
  const keep = (thing) => {
    if (thing.isBufferGeometry) geometries.push(thing);
    else if (thing.isTexture) textures.push(thing);
    else materials.push(thing);
    return thing;
  };

  const sun = new THREE.DirectionalLight('#FFF4E0', 2.2);
  sun.position.copy(SUN).multiplyScalar(100);
  sky.add(sun);
  sky.add(sun.target);
  scene.add(new THREE.HemisphereLight('#26324A', '#05070C', 0.35));
  glow(sky, '#FFF1D2', 240, SUN.x * 5000, SUN.y * 5000, SUN.z * 5000, 0.9).material.depthTest = true;

  // The stars: points on a shell all round, a pixel or two across.
  const spread = new Float32Array(STARS * 3);
  const shades = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i += 1) {
    const u = 2 * hash(i * 3 + 11) - 1;
    const a = hash(i * 3 + 12) * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    spread.set([r * Math.cos(a) * SKY, u * SKY, r * Math.sin(a) * SKY], i * 3);
    const k = 0.3 + 0.7 * hash(i * 3 + 13) ** 2;
    shades.set([k * 0.92, k * 0.96, k], i * 3);
  }
  const field = keep(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const stars = new THREE.Points(field, keep(new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false, toneMapped: false })));
  stars.frustumCulled = false;
  sky.add(stars);

  // The planet, ahead and below, and the thin blue air round its limb.
  const planet = new THREE.Group();
  sky.add(planet);
  const surface = keep(std('#FFFFFF', { rough: 0.85, flat: false }));
  surface.map = keep(canvasTex(512, 256, face));
  const ball = new THREE.Mesh(keep(new THREE.SphereGeometry(PLANET.r, 64, 32)), surface);
  ball.rotation.set(0.4, 1.2, 0);
  planet.add(ball);
  const air = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), keep(new THREE.MeshBasicMaterial({
    map: keep(canvasTex(256, 256, airRing)),
    color: '#8CC4FF',
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
  })));
  air.frustumCulled = false;
  planet.add(air);

  // The wake's streaks, riding with the ship's own line of flight.
  const seeds = new Float32Array(STREAKS * 2 * 4);
  const tails = new Float32Array(STREAKS * 2);
  for (let i = 0; i < STREAKS; i += 1) {
    const seed = [hash(i * 5 + 101) * Math.PI * 2, TUBE[0] + (TUBE[1] - TUBE[0]) * hash(i * 5 + 102) ** 2, hash(i * 5 + 103), hash(i * 5 + 104)];
    seeds.set(seed, i * 8);
    seeds.set(seed, i * 8 + 4);
    tails.set([0, 1], i * 2);
  }
  const lines = keep(new THREE.BufferGeometry());
  lines.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAKS * 2 * 3), 3));
  lines.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  lines.setAttribute('tail', new THREE.BufferAttribute(tails, 1));
  const streaks = new THREE.LineSegments(lines, keep(new THREE.ShaderMaterial({
    uniforms: { travel: { value: 0 }, reach: { value: 0 }, pace: { value: 0 } },
    vertexShader: streakVertex,
    fragmentShader: streakFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })));
  streaks.frustumCulled = false;
  carried.add(streaks);

  const eye = new THREE.Vector3();
  const place = (q) => {
    // The planet closes from far off to near by shares of what is left, so it grows steadily.
    const off = PLANET.far * (PLANET.near / PLANET.far) ** ease(0, 1, q);
    const down = below(q);
    planet.position.set(0, -Math.sin(down) * off, -Math.cos(down) * off);
    sky.rotation.set(0, 0, bank(q));
    const limb = (PLANET.r * off) / Math.sqrt(off * off - PLANET.r * PLANET.r);
    air.scale.setScalar(2.3 * limb);
  };
  place(outbound ? 0 : 1);
  return {
    scene,
    seconds,
    depth: { near: 0.1, far: 8000 },
    frame(p, camera, out = outbound) {
      const q = clamp(p);
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      place(out ? q : 1 - q);
      carried.updateMatrixWorld(true);
      air.lookAt(eye);
      streaks.material.uniforms.travel.value = travelled(q, seconds);
      streaks.material.uniforms.reach.value = Math.max(0.3, SPEED * pace(q) * STREAK);
      streaks.material.uniforms.pace.value = pace(q);
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      scene.traverse((child) => {
        if (child.isSprite) child.material.dispose();
      });
    },
  };
}
