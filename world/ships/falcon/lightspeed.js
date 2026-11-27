// The jump to lightspeed, as seen through the Falcon's canopy: what lies outside the ship from the
// moment it jumps until it drops out at the other end (interior.flight, contract.md, "Flight").
// The stars ahead stretch into lines that reach out past the edges of the view, the lines pull in
// round the ship into the bright blue-white tunnel of hyperspace, which streams past, mottled and
// turning, deep blue at first and whiter as it goes, its white heart opening toward the end; and
// at the far end everything snaps back to stars. Before the stretch and after the drop the sky is
// a full, still field of stars all over the view ahead, not only the few the lines grow from.
//
// It is drawn in its own coordinates: the ship at the origin, its nose toward -z. Everything is
// carried along with the eye that looks at it, so the lines always run out from straight ahead.
// What it looks like depends on p alone: the stars are placed by a hash of their number, and each
// picture only sets a few numbers the shaders read.
import { THREE } from '../../../storyboard/rig.js';

const STARS = 700;
const FIELD = 1500;                                 // the still stars spread over the view ahead
const SKY = 600;                                    // and how far off they are
export const SECONDS = 6;
const NEAR = 4;                                     // the nearest a star lies ahead, metres
const DEEP = 900;                                   // and how far beyond that they reach
const WIDE = 140;                                   // the furthest a star lies off the line ahead
const TUBE = 26;                                    // the tunnel's radius
const LONG = 2600;                                  // and its length
const REACH = 700;                                  // the longest a line grows
const RUN = 5200;                                   // how far the stars come at full speed, over the jump

// A fixed scatter: the same number every time for the same i.
const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const bump = (a, peak, b, x) => (x < peak ? ease(a, peak, x) : 1 - ease(peak, b, x));

// Two looks. The default one is borrowed by other ships (ebonhawk, slave1, naboo) and stays as it
// is. The Falcon's own (look 'falcon', A New Hope and The Empire Strikes Back): bluer, softer
// lines that fold into the tunnel sooner, with the flash at the fold coming earlier to match.
const LOOKS = {
  plain: { pull: [0.2, 0.36], tunnel: [0.22, 0.34], flash: [0.23, 0.265, 0.31], tint: [0.86, 0.91, 1.0], shine: '#B8D2FF' },
  falcon: { pull: [0.14, 0.29], tunnel: [0.15, 0.27], flash: [0.16, 0.2, 0.25], tint: [0.74, 0.85, 1.0], shine: '#B9BDFF' },
};
const lookOf = (look) => LOOKS[look] ?? LOOKS.plain;

// Where the jump is at p (0 to 1): how long the lines have grown (0 points, 1 their longest),
// how far the stars have come toward the ship, how far the lines have pulled in to the tunnel's
// wall, how much of the tunnel shows, and how white the view is washed.
export function stage(p, look = 'plain') {
  const at = lookOf(look);
  const stretch = ease(0.06, 0.25, p) * (1 - ease(0.85, 0.895, p));
  // The stars set off slowly, race through the tunnel and stop dead at the drop: the distance
  // come is the area under that pace, worked out piece by piece.
  const go = [0.06, 0.3, 0.85, 0.9];
  const ramp = (x, a, b) => {
    const k = clamp((x - a) / (b - a));
    return (b - a) * k * k * k * (1 - k / 2);
  };
  const full = (go[1] - go[0]) / 2 + (go[2] - go[1]) + (go[3] - go[2]) / 2;
  let come = ramp(p, go[0], go[1]);
  if (p > go[1]) come = (go[1] - go[0]) / 2 + Math.min(p, go[2]) - go[1];
  if (p > go[2]) {
    const k = clamp((p - go[2]) / (go[3] - go[2]));
    come += (go[3] - go[2]) * (k - k * k / 2);
  }
  const travel = (RUN * come) / full;
  const pull = ease(...at.pull, p) * (1 - ease(0.84, 0.88, p));
  const tunnel = ease(...at.tunnel, p) * (1 - ease(0.845, 0.875, p));
  const flash = 0.5 * bump(...at.flash, p) + 0.25 * bump(0.835, 0.86, 0.885, p);
  return { stretch, travel, pull, tunnel, flash };
}

// How the jump lights a room that looks out on it: how bright, and in what colour.
export function shine(p, look = 'plain') {
  const { stretch, tunnel, flash } = stage(p, look);
  return { amount: Math.min(1, 0.15 * stretch + 0.75 * tunnel + flash), color: lookOf(look).shine };
}

const streakVertex = `
attribute vec4 star;
attribute vec2 corner;
uniform float travel;
uniform float stretch;
uniform float pull;
varying float vLight;
varying float vEnd;
void main() {
  float ahead = mod(star.z * ${DEEP.toFixed(1)} - travel, ${DEEP.toFixed(1)});
  float far = -(${NEAR.toFixed(1)} + ahead);
  float r = mix(star.y, ${TUBE.toFixed(1)} * (0.82 + 0.3 * star.w), pull);
  float grow = max(0.004 * ahead, stretch * (0.35 + 0.65 * star.w) * ${REACH.toFixed(1)});
  float z = corner.y > 0.5 ? min(far + grow, -0.6) : far;
  vec2 out_ = vec2(cos(star.x), sin(star.x));
  vec2 side = vec2(-out_.y, out_.x);
  float wide = 0.0016 * -z + 0.004;
  vec3 at = vec3(out_ * r + side * corner.x * wide, z);
  vLight = (0.55 + 0.45 * star.w) * (1.0 - smoothstep(0.55, 1.0, ahead / ${DEEP.toFixed(1)}));
  vEnd = corner.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
}`;

const streakFragment = `
uniform float stretch;
uniform float bright;
uniform vec3 tint;
varying float vLight;
varying float vEnd;
void main() {
  float tail = mix(1.0, 0.55, vEnd * stretch) * smoothstep(0.0, 0.08, stretch);
  gl_FragColor = vec4(tint * vLight * tail * bright, 1.0);
}`;

const tunnelVertex = `
varying vec2 vAt;
void main() {
  vAt = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The tunnel's wall: long mottled streaks of blue and white running along it, brightening to white
// toward the far end, where it closes to a point straight ahead. The noise wraps round the wall.
// The streaks spiral and the whole wall rolls slowly; a larger, slower mottle lies over them; the
// colour runs from deep blue at the start toward white, the wall keeping its blue to the end while
// more of its streaks turn white and the whole of it grows brighter; and the white heart ahead
// opens about three times wider over the last part, so the drop is seen coming. p is how far
// through the jump it is.
const tunnelFragment = `
uniform float shift;
uniform float tunnel;
uniform float flash;
uniform float p;
uniform float heart;
varying vec2 vAt;
float cell(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p, float round_) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float x0 = mod(i.x, round_);
  float x1 = mod(i.x + 1.0, round_);
  float a = cell(vec2(x0, i.y));
  float b = cell(vec2(x1, i.y));
  float c = cell(vec2(x0, i.y + 1.0));
  float d = cell(vec2(x1, i.y + 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
void main() {
  float along = 1.0 - vAt.y;
  vec3 white = vec3(0.95, 0.97, 1.0);
  float x = fract(vAt.x + along * (0.6 + 1.2 * p) + p * 0.45);
  float n = 0.55 * noise(vec2(x * 36.0, along * 9.0 + shift), 36.0) + 0.3 * noise(vec2(x * 96.0, along * 40.0 + shift * 2.3), 96.0) + 0.15 * noise(vec2(x * 160.0, along * 120.0 + shift * 4.0), 160.0);
  float mottle = noise(vec2(fract(x + p * 0.2) * 8.0, along * 2.5 + shift * 0.18), 8.0);
  n = n * (0.7 + 0.6 * mottle);
  vec3 deep = vec3(0.01, 0.035, 0.2);
  vec3 blue = vec3(0.08, 0.26, 0.85);
  vec3 bright = vec3(0.5, 0.72, 1.0);
  float late = smoothstep(0.3, 0.84, p);
  vec3 colour = mix(deep, blue, smoothstep(0.25 - 0.08 * late, 0.6 - 0.1 * late, n));
  colour = mix(colour, bright, smoothstep(0.6 - 0.1 * late, 0.82 - 0.1 * late, n));
  colour = mix(colour, white, smoothstep(0.86 - 0.16 * late, 0.97 - 0.12 * late, n));
  colour *= 1.0 + 0.35 * late;
  colour = mix(colour * vec3(0.55, 0.7, 1.0), colour, smoothstep(0.24, 0.45, p));
  colour += vec3(0.75, 0.88, 1.0) * smoothstep(heart * 0.06, heart, vAt.y * ${LONG.toFixed(1)}) * 1.1;
  gl_FragColor = vec4(colour * tunnel + vec3(0.68, 0.75, 1.0) * flash, 1.0);
}`;

// The Falcon's cloud continues across the axis so fine folds remain visible in the centre pane.
const cloudVertex = `
varying vec3 vRay;
void main() {
  vRay = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const cloudFragment = `
uniform float shift;
uniform float tunnel;
uniform float flash;
varying vec3 vRay;
float lattice(vec2 p) {
  vec3 k = fract(vec3(p.xyx) * 0.1031);
  k += dot(k, k.yzx + 33.33);
  return fract((k.x + k.y) * k.z);
}
float cloud(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(lattice(i), lattice(i + vec2(1.0, 0.0)), u.x),
             mix(lattice(i + vec2(0.0, 1.0)), lattice(i + vec2(1.0, 1.0)), u.x), u.y);
}
void main() {
  vec3 ray = normalize(vRay);
  float travel = shift * 0.21;
  vec2 q = ray.xy / (0.69 + 0.31 * abs(ray.z));
  vec2 drift = vec2(travel * 0.12, -travel * 0.18);
  vec2 twist = vec2(cloud(q * 3.9 + drift), cloud(q.yx * 4.7 - drift + 13.3));
  vec2 warped = q * (5.8 + dot(q, q) * 3.6) + twist * 1.65 + drift;
  float mass = cloud(warped);
  float grain = cloud(warped * 2.43 + vec2(travel * 0.35, -travel * 0.23));
  float thread = cloud(warped * vec2(4.8, 3.6) + 1.5 * grain + vec2(0.0, travel));
  float density = 0.37 * mass + 0.36 * grain + 0.27 * thread;
  vec3 violet = mix(vec3(0.16, 0.18, 0.39), vec3(0.27, 0.19, 0.48), twist.y);
  vec3 colour = mix(vec3(0.075, 0.083, 0.24), violet, smoothstep(0.18, 0.53, density));
  colour = mix(colour, vec3(0.34, 0.41, 0.66), 0.64 * smoothstep(0.46, 0.82, density));
  float fold = smoothstep(0.63, 0.79, density + 0.09 * thread) * smoothstep(0.46, 0.71, grain);
  colour += vec3(0.086, 0.11, 0.20) * fold;
  gl_FragColor = vec4(colour * tunnel + vec3(0.92, 0.96, 1.0) * flash, 1.0);
}`;

// options.look picks the look (LOOKS above); the engine's own options are not read.
export function create(options = {}) {
  const look = options.look ?? 'plain';
  const falcon = look === 'falcon';
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000004');
  const carried = new THREE.Group();
  scene.add(carried);

  // The stars: one long thin quad each, from the star back toward the eye.
  const star = new Float32Array(STARS * 4 * 4);
  const corner = new Float32Array(STARS * 4 * 2);
  const index = new Uint32Array(STARS * 6);
  for (let i = 0; i < STARS; i += 1) {
    const seed = [hash(i * 4 + 1) * Math.PI * 2, 2 + WIDE * hash(i * 4 + 2) ** 1.2, hash(i * 4 + 3), hash(i * 4 + 4)];
    for (let k = 0; k < 4; k += 1) {
      star.set(seed, (i * 4 + k) * 4);
      corner.set([k % 2 ? 1 : -1, k < 2 ? 0 : 1], (i * 4 + k) * 2);
    }
    index.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6);
  }
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STARS * 4 * 3), 3));
  lines.setAttribute('star', new THREE.BufferAttribute(star, 4));
  lines.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
  lines.setIndex(new THREE.BufferAttribute(index, 1));
  const streaks = new THREE.Mesh(lines, new THREE.ShaderMaterial({
    uniforms: { travel: { value: 0 }, stretch: { value: 0 }, pull: { value: 0 }, bright: { value: 1 }, tint: { value: new THREE.Vector3(...lookOf(look).tint) } },
    vertexShader: streakVertex,
    fragmentShader: streakFragment,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  }));
  streaks.frustumCulled = false;
  streaks.renderOrder = 1;
  carried.add(streaks);

  // The tunnel: an open tube round the line ahead, seen from inside, from just behind the eye to
  // far ahead. Its uv runs 1 at the far end to 0 at the near one.
  const wall = falcon ? new THREE.SphereGeometry(80, 24, 12) : new THREE.CylinderGeometry(TUBE, TUBE, LONG, 48, 1, true);
  if (!falcon) wall.rotateX(-Math.PI / 2).translate(0, 0, -LONG / 2 + 2);
  const tube = new THREE.Mesh(wall, new THREE.ShaderMaterial({
    uniforms: { shift: { value: 0 }, tunnel: { value: 0 }, flash: { value: 0 }, p: { value: 0 }, heart: { value: 320 } },
    vertexShader: falcon ? cloudVertex : tunnelVertex,
    fragmentShader: falcon ? cloudFragment : tunnelFragment,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
  }));
  tube.frustumCulled = false;
  tube.renderOrder = 0;
  carried.add(tube);
  // Its far end, where it closes to a point of white light straight ahead.
  const core = new THREE.Mesh(new THREE.CircleGeometry(TUBE, 48), new THREE.MeshBasicMaterial({ color: '#DCEAFF', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }));
  core.position.z = -LONG + 2;
  core.frustumCulled = false;
  carried.add(core);

  // The still sky: stars spread evenly over the half of the sky ahead, each a point a pixel or two
  // across. They show while the lines are short and fade as they grow.
  const spread = new Float32Array(FIELD * 3);
  const shades = new Float32Array(FIELD * 3);
  for (let i = 0; i < FIELD; i += 1) {
    const ahead = 0.04 + 0.96 * hash(i * 3 + 7001);
    const round = hash(i * 3 + 7002) * Math.PI * 2;
    const off = Math.sqrt(1 - ahead * ahead);
    spread.set([off * Math.cos(round) * SKY, off * Math.sin(round) * SKY, -ahead * SKY], i * 3);
    const k = 0.35 + 0.65 * hash(i * 3 + 7003) ** 2;
    shades.set([k * 0.9, k * 0.94, k], i * 3);
  }
  const field = new THREE.BufferGeometry();
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const still = new THREE.Points(field, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }));
  still.frustumCulled = false;
  still.renderOrder = 2;
  carried.add(still);

  const at = new THREE.Vector3();
  return {
    scene,
    seconds: SECONDS,
    depth: { near: 0.1, far: LONG + 100 },
    // p runs 0 to 1 through the jump. Only numbers are set here; the shaders draw the rest.
    frame(p, camera) {
      const now = stage(Math.min(1, Math.max(0, p)), look);
      if (camera) carried.position.copy(at.setFromMatrixPosition(camera.matrixWorld));
      const u = streaks.material.uniforms;
      u.travel.value = now.travel;
      u.stretch.value = now.stretch;
      u.pull.value = now.pull;
      u.bright.value = falcon ? (1 - now.tunnel) ** 2 : 1 - 0.7 * now.tunnel;
      const w = tube.material.uniforms;
      w.shift.value = now.travel / 160;
      w.tunnel.value = now.tunnel;
      w.flash.value = now.flash;
      w.p.value = Math.min(1, Math.max(0, p));
      w.heart.value = 320 - 215 * Math.min(1, Math.max(0, (p - 0.6) / 0.24));
      still.material.opacity = 1 - Math.min(1, now.stretch / 0.3);
      still.visible = still.material.opacity > 0.001;
      tube.visible = now.tunnel > 0.001;
      core.material.opacity = now.tunnel;
      core.visible = !falcon && tube.visible;
    },
    dispose() {
      lines.dispose();
      field.dispose();
      still.material.dispose();
      wall.dispose();
      core.geometry.dispose();
      streaks.material.dispose();
      tube.material.dispose();
      core.material.dispose();
    },
  };
}
