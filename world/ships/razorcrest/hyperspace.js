// The jump to hyperspace, as seen through the Razor Crest's canopy: what lies outside the ship from
// the moment it jumps until it drops out at the other end (interior.flight, contract.md, "Flying
// from inside"). As The Mandalorian shows it: a full, still field of stars; the stars lurch into
// short lines, quicker and shorter than the Falcon's long glide; a white-blue flash, and a pale,
// mottled, dark blue-grey tunnel forms round the ship (frame 33), soft cloud swirling past rather than
// hard lines, a few faint brighter wisps wound through it as it slowly turns. Halfway through, the old
// hyperdrive (63 % efficient) stutters: twice the tunnel dims and ghost stars show through before
// it catches again. At the end the tunnel collapses to a point ahead, a short flash, and the stars
// snap back.
//
// It is drawn in its own coordinates: the ship at the origin, its nose toward -z. Everything is
// carried along with the eye that looks at it, so the lines always run out from straight ahead.
// What it looks like depends on p alone: the stars are placed by a hash of their number, and each
// picture only sets a few numbers the shaders read.
import { THREE, canvasTex } from '../../../storyboard/rig.js';
import { JUMP } from './plan.js';
import { LAMPS, hash } from './kit.js';

export const SECONDS = JUMP;
const STARS = 600;
const FIELD = 1400;                                 // the still stars spread over the view ahead
const SKY = 600;                                    // and how far off they are
const NEAR = 4;                                     // the nearest a star lies ahead, metres
const DEEP = 800;                                   // and how far beyond that they reach
const WIDE = 130;                                   // the furthest a star lies off the line ahead
const TUBE = 24;                                    // the tunnel's radius
const LONG = 2400;                                  // and its length
const AFT = 95;                                     // the wall stays behind the side panes
const FRONT = LONG - AFT;
const REACH = 380;                                  // the longest a line grows: short, a lurch
const RUN = 5600;                                   // how far the stars come at full speed, over the jump

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const bump = (a, peak, b, x) => (x < peak ? ease(a, peak, x) : 1 - ease(peak, b, x));

// The stutter: twice, about a tenth of a second each, the drive falters.
const DIP = 0.1 / SECONDS;
const falter = (p) => Math.max(bump(0.552, 0.552 + DIP / 2, 0.552 + DIP, p), bump(0.584, 0.584 + DIP / 2, 0.584 + DIP, p));

// Where the jump is at p (0 to 1): how long the lines have grown (0 points, 1 their longest), how
// far the stars have come toward the ship, how far the lines have pulled in to the tunnel's wall,
// how much of the tunnel shows, how far it has closed to a point, how white the view is washed,
// and how much the drive is faltering.
export function stage(p) {
  const stretch = ease(0.06, 0.16, p) * (1 - ease(0.85, 0.885, p));
  // The stars set off with a jolt, race through the tunnel and stop dead at the drop: the distance
  // come is the area under that pace, worked out piece by piece.
  const go = [0.06, 0.2, 0.85, 0.9];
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
  const pull = ease(0.18, 0.28, p) * (1 - ease(0.84, 0.88, p));
  const stall = falter(p);
  const close = ease(0.85, 0.885, p);
  const tunnel = ease(0.22, 0.3, p) * (1 - ease(0.87, 0.89, p)) * (1 - 0.6 * stall);
  const flash = 0.55 * bump(0.22, 0.245, 0.3, p) + 0.35 * bump(0.865, 0.882, 0.9, p);
  return { stretch, travel, pull, tunnel, close, flash, stall };
}

// How the jump lights a room that looks out on it: how bright, and in what colour.
export function shine(p) {
  const { stretch, tunnel, flash } = stage(clamp(p));
  return { amount: Math.min(1, 0.12 * stretch + 0.7 * tunnel + flash), color: LAMPS.jump };
}

const streakVertex = `
attribute vec4 star;
attribute vec2 corner;
uniform float travel;
uniform float stretch;
uniform float pull;
varying float vLight;
varying float vEnd;
varying float vEdge;
void main() {
  float ahead = mod(star.z * ${DEEP.toFixed(1)} - travel, ${DEEP.toFixed(1)});
  float far = -(${NEAR.toFixed(1)} + ahead);
  float r = mix(star.y, ${TUBE.toFixed(1)} * (0.8 + 0.3 * star.w), pull);
  float grow = max(0.004 * ahead, stretch * (0.4 + 0.6 * star.w) * ${REACH.toFixed(1)});
  float z = corner.y > 0.5 ? min(far + grow, -0.6) : far;
  vec2 out_ = vec2(cos(star.x), sin(star.x));
  vec2 side = vec2(-out_.y, out_.x);
  float wide = 0.0018 * -z + 0.004;
  vec3 at = vec3(out_ * r + side * corner.x * wide, z);
  vLight = (0.55 + 0.45 * star.w) * (1.0 - smoothstep(0.55, 1.0, ahead / ${DEEP.toFixed(1)}));
  vEnd = corner.y;
  vEdge = corner.x;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
}`;

const streakFragment = `
uniform float stretch;
uniform float bright;
varying float vLight;
varying float vEnd;
varying float vEdge;
void main() {
  float tail = sin(vEnd * 3.14159) * smoothstep(0.0, 0.08, stretch);
  float edge = 1.0 - smoothstep(0.2, 1.0, abs(vEdge));
  gl_FragColor = vec4(vec3(0.38, 0.56, 0.82) * vLight * tail * edge * bright, 1.0);
}`;

const tunnelVertex = `
varying vec2 vAt;
void main() {
  vAt = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The tunnel's wall: pale steel blue running to near white, mottled with soft swirling cloud, a
// few faint brighter wisps wound round it, the whole wall turning slowly. Its uv runs 1 at
// the far end to 0 at the near one, and round it. Its far end glows faintly ahead, and as it closes
// that glow swells to fill the view. `dim` is how far the drive has faltered.
const tunnelFragment = `
uniform float shift;
uniform float tunnel;
uniform float flash;
uniform float p;
uniform float close;
uniform float dim;
varying vec2 vAt;
float cell(vec2 q) {
  return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 q, float round_) {
  vec2 i = floor(q);
  vec2 f = fract(q);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float x0 = mod(i.x, round_);
  float x1 = mod(i.x + 1.0, round_);
  return mix(mix(cell(vec2(x0, i.y)), cell(vec2(x1, i.y)), u.x), mix(cell(vec2(x0, i.y + 1.0)), cell(vec2(x1, i.y + 1.0)), u.x), u.y);
}
void main() {
  float along = 1.0 - vAt.y;
  float turn = p * 0.16;
  float x = fract(vAt.x + turn + along * 0.10);
  float base = 0.72 * noise(vec2(x * 12.0, along * 4.6 + shift), 12.0) + 0.28 * noise(vec2(x * 26.0, along * 11.0 + shift * 1.4), 26.0);
  float cloud = noise(vec2(fract(x - turn * 0.6) * 6.0, along * 2.9 + shift * 0.18), 6.0);
  float thread = noise(vec2(fract(x + along * 0.12) * 34.0, along * 2.6 + shift), 34.0);
  vec3 deep = vec3(0.054, 0.086, 0.145);
  vec3 pale = vec3(0.24, 0.32, 0.44);
  vec3 colour = mix(deep * 0.75, deep, smoothstep(0.1, 0.5, base));
  colour = mix(colour, pale, smoothstep(0.35, 0.9, 0.55 * base + 0.45 * cloud));
  colour *= mix(0.62, 1.0, smoothstep(0.15, 0.75, cloud));
  colour += vec3(0.76, 0.86, 1.0) * smoothstep(0.54, 0.96, thread) * 0.035 * cloud;
  float heart = 680.0 - 515.0 * close;
  colour += vec3(0.75, 0.84, 1.0) * smoothstep(heart * 0.12, heart, vAt.y * ${LONG.toFixed(1)}) * (0.13 + 0.95 * close);
  colour *= 1.0 - 0.6 * dim;
  gl_FragColor = vec4(colour * tunnel + vec3(0.66, 0.8, 1.0) * flash, 1.0);
}`;

export function create() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000003');
  const carried = new THREE.Group();
  scene.add(carried);

  // The stars: one long thin quad each, from the star back toward the eye.
  const star = new Float32Array(STARS * 4 * 4);
  const corner = new Float32Array(STARS * 4 * 2);
  const index = new Uint32Array(STARS * 6);
  for (let i = 0; i < STARS; i += 1) {
    const seed = [hash(i * 4 + 11) * Math.PI * 2, 2 + WIDE * hash(i * 4 + 12) ** 1.2, hash(i * 4 + 13), hash(i * 4 + 14)];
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
    uniforms: { travel: { value: 0 }, stretch: { value: 0 }, pull: { value: 0 }, bright: { value: 1 } },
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
  // far ahead.
  const wall = new THREE.CylinderGeometry(TUBE, TUBE, LONG, 48, 1, true);
  wall.rotateX(-Math.PI / 2);
  wall.translate(0, 0, -LONG / 2 + AFT);
  const tube = new THREE.Mesh(wall, new THREE.ShaderMaterial({
    uniforms: { shift: { value: 0 }, tunnel: { value: 0 }, flash: { value: 0 }, p: { value: 0 }, close: { value: 0 }, dim: { value: 0 } },
    vertexShader: tunnelVertex,
    fragmentShader: tunnelFragment,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
  }));
  tube.frustumCulled = false;
  tube.renderOrder = 0;
  carried.add(tube);
  // A broad, feathered glow fills the far end before the final flash.
  const endGlow = canvasTex(64, 64, (pen, w, h) => {
    const halo = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    halo.addColorStop(0, 'rgba(255,255,255,0.95)');
    halo.addColorStop(0.64, 'rgba(255,255,255,0.72)');
    halo.addColorStop(1, 'rgba(255,255,255,0.36)');
    pen.fillStyle = halo;
    pen.fillRect(0, 0, w, h);
  });
  const core = new THREE.Mesh(new THREE.CircleGeometry(TUBE, 48), new THREE.MeshBasicMaterial({ map: endGlow, color: '#BFD6FF', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }));
  core.position.z = -FRONT;
  core.frustumCulled = false;
  carried.add(core);
  const wake = new THREE.Mesh(core.geometry, core.material.clone());
  wake.position.z = AFT;
  wake.rotation.y = Math.PI;
  wake.frustumCulled = false;
  wake.material.color.set('#284868');
  carried.add(wake);

  // The still sky: stars spread over the half of the sky ahead, each a point a pixel or two
  // across. They show before the lurch and after the drop, and as ghosts while the drive falters.
  const spread = new Float32Array(FIELD * 3);
  const shades = new Float32Array(FIELD * 3);
  for (let i = 0; i < FIELD; i += 1) {
    const ahead = 2 * hash(i * 3 + 9001) - 1;
    const round = hash(i * 3 + 9002) * Math.PI * 2;
    const off = Math.sqrt(1 - ahead * ahead);
    spread.set([off * Math.cos(round) * SKY, off * Math.sin(round) * SKY, -ahead * SKY], i * 3);
    const k = 0.35 + 0.65 * hash(i * 3 + 9003) ** 2;
    shades.set([k * 0.88, k * 0.93, k], i * 3);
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
      const q = clamp(p);
      const now = stage(q);
      if (camera) carried.position.copy(at.setFromMatrixPosition(camera.matrixWorld));
      const u = streaks.material.uniforms;
      u.travel.value = now.travel;
      u.stretch.value = now.stretch;
      u.pull.value = now.pull;
      u.bright.value = 1 - 0.985 * now.tunnel;
      const w = tube.material.uniforms;
      w.shift.value = now.travel / 150;
      w.tunnel.value = now.tunnel;
      w.flash.value = now.flash;
      w.p.value = q;
      w.close.value = now.close;
      w.dim.value = now.stall;
      still.material.opacity = Math.max(1 - Math.min(1, now.stretch / 0.25), 0.55 * now.stall);
      still.visible = still.material.opacity > 0.001;
      tube.visible = now.tunnel > 0.001;
      core.material.opacity = Math.min(1, now.tunnel * (0.31 + 1.3 * now.close));
      core.visible = tube.visible;
      wake.visible = tube.visible;
      wake.material.opacity = 0.15 * now.tunnel + 0.35 * now.flash;
    },
    dispose() {
      lines.dispose();
      field.dispose();
      wall.dispose();
      core.geometry.dispose();
      endGlow.dispose();
      streaks.material.dispose();
      tube.material.dispose();
      core.material.dispose();
      wake.material.dispose();
      still.material.dispose();
    },
  };
}
