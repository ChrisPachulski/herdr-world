// Warp, as seen on the Enterprise's screens and through any window of its rooms: what lies outside
// the ship from the moment it jumps until it drops out at the other end (interior.flight,
// contract.md, "Flying from inside"). As the 1966 series shows it on the main viewer: the stars
// stream steadily past toward the viewer and out beside it, drawn out a little into short
// streaks, and never stand still while the ship is at warp; it goes up through the warp factors
// in steps, the stars quicker and their streaks longer at each, with a soft brightening of the
// stars as each step takes hold; the star it is making for comes up out of the middle of the
// field and grows; and as it drops out they slow, the star large ahead. Leaving home it makes
// for a gold star; coming home, for a blue-white one.
//
// It is drawn in its own coordinates: the ship at the origin, its nose toward -z. The stars lie on
// lanes round the ship's path and move toward +z past it. Where each star is at a moment is worked
// out on the graphics card from how far the ship has gone, so a picture of it costs a few numbers
// set, whatever the number of stars; and that distance depends only on p, so the same p always
// gives the same picture. Nothing is drawn by chance.
import { THREE } from '../../../storyboard/rig.js';

const STARS = 1600;
export const SECONDS = 6.5;
const DEEP = 640;                                         // the stars' lanes run this far ahead, and round again
const NEAR = 24;                                          // and this far behind the ship before they come round
const WIDE = 140;                                         // the furthest a lane lies from the ship's path
const FAST = 520;                                         // metres a second at warp, as far as the picture goes
const CRUISE = 0.2;                                       // the speed the jump starts and ends at: the stars already streaming
const FACTORS = [[0.04, 0.45], [0.16, 0.7], [0.28, 1]];   // where each step up the warp factors starts, and the speed it reaches
const TRAIL = 1 / 24;                                     // a streak is as long as the way a star goes in this many seconds
const CLIMB = 0.05;                                       // how long each step takes, as a share of the jump
const DROP = 0.88;                                        // where it starts to drop out
const FLASH = 0.018;                                      // how long each flash lasts, as a share of the jump
const AHEAD = 0.6;                                        // where the star it is making for comes up

// A fixed scatter: the same number every time for the same i.
const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const smooth = (p) => p * p * (3 - 2 * p);

const clamp = (v) => Math.min(1, Math.max(0, v));

// How fast the ship is going, 0 to 1, at p: streaming from the start, up through the warp factors
// a step at a time, at warp, and slowing back to the first pace as it drops out, never still.
function speed(p) {
  if (p > DROP) return CRUISE + (1 - CRUISE) * (1 - smooth((p - DROP) / (1 - DROP)));
  let v = CRUISE;
  let was = CRUISE;
  for (const [at, level] of FACTORS) {
    v += (level - was) * smooth(clamp((p - at) / CLIMB));
    was = level;
  }
  return v;
}

// The warp factor the ship is at, at p: 0 before the first step, then 1, 2 and 3, and 0 again
// once it has dropped out. For the bridge's own displays.
export function factor(p) {
  if (p > DROP + (1 - DROP) * 0.5) return 0;
  return FACTORS.filter(([at]) => p >= at + CLIMB * 0.5).length;
}

// The flash at each step up and at dropping out, 0 to 1: the first steps a little less bright.
function flash(p) {
  const at = (centre, strength) => strength * Math.exp(-(((p - centre) / FLASH) ** 2));
  return Math.max(...FACTORS.map(([start], i) => at(start + CLIMB * 0.7, 0.55 + 0.45 * (i / (FACTORS.length - 1)))), at(DROP + (1 - DROP) * 0.35, 1));
}

// How far the ship has gone at each p, summed once from the speed, for looking up.
const STEPS = 512;
const GONE = (() => {
  const table = new Float32Array(STEPS + 1);
  for (let i = 1; i <= STEPS; i += 1) table[i] = table[i - 1] + (speed((i - 0.5) / STEPS) * FAST * SECONDS) / STEPS;
  return table;
})();
function gone(p) {
  const at = Math.min(STEPS, Math.max(0, p * STEPS));
  const i = Math.min(STEPS - 1, Math.floor(at));
  return GONE[i] + (GONE[i + 1] - GONE[i]) * (at - i);
}

// The colours the series' stars came in: mostly white, some blue, some gold, a few red.
const TINTS = ['#FFFFFF', '#FFFFFF', '#F4F6FF', '#CFE0FF', '#A9C6FF', '#FFF0C8', '#FFD9A0', '#FFB6A0'];

const vertexShader = `
attribute vec3 lane;
attribute float tail;
attribute vec3 tint;
uniform float gone;
uniform float stretch;
uniform float size;
varying vec3 vTint;
varying float vFade;
void main() {
  float run = ${(DEEP + NEAR).toFixed(1)};
  float z = mod(lane.z + gone, run) - ${DEEP.toFixed(1)};
  z -= tail * stretch * (0.35 + 0.65 * clamp((z + 60.0) / 80.0, 0.0, 1.0));
  vec4 at = modelViewMatrix * vec4(lane.xy, z, 1.0);
  gl_Position = projectionMatrix * at;
  float far = clamp(-at.z / ${DEEP.toFixed(1)}, 0.0, 1.0);
  vFade = (1.0 - far * far) * (1.0 - 0.75 * tail);
  vTint = tint;
  gl_PointSize = clamp(size * 260.0 / max(1.0, -at.z), 1.0, 6.0);
}`;

const fragmentShader = `
uniform float glow;
varying vec3 vTint;
varying float vFade;
void main() {
  float edge = 1.0;
#ifdef ROUND
  edge = 1.0 - smoothstep(0.3, 0.5, length(gl_PointCoord - 0.5));
  if (edge <= 0.0) discard;
#endif
  gl_FragColor = vec4(vTint * vFade * glow * edge, 1.0);
}`;

export function create({ outbound = true } = {}) {
  const scene = new THREE.Scene();
  const black = new THREE.Color('#000003');
  const white = new THREE.Color('#E6EEFF');
  scene.background = black.clone();

  // Each star's lane: across the path (x, y), and where along it the star is at the start (z).
  const lane = new Float32Array(STARS * 3);
  const tint = new Float32Array(STARS * 3);
  const color = new THREE.Color();
  for (let i = 0; i < STARS; i += 1) {
    const a = hash(i * 3 + 1) * Math.PI * 2;
    const r = 3 + WIDE * hash(i * 3 + 2) ** 0.75;
    lane.set([Math.cos(a) * r, Math.sin(a) * r, hash(i * 3 + 3) * (DEEP + NEAR)], i * 3);
    color.set(TINTS[Math.floor(hash(i * 7 + 5) * TINTS.length)]).multiplyScalar(0.55 + 0.45 * hash(i * 11 + 9));
    tint.set([color.r, color.g, color.b], i * 3);
  }
  const uniforms = { gone: { value: 0 }, stretch: { value: 0 }, size: { value: 1 }, glow: { value: 1 } };

  // The heads of the stars, as points; and their streaks, as lines from the head back along the lane.
  const heads = new THREE.BufferGeometry();
  heads.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STARS * 3), 3));
  heads.setAttribute('lane', new THREE.BufferAttribute(lane, 3));
  heads.setAttribute('tail', new THREE.BufferAttribute(new Float32Array(STARS), 1));
  heads.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  const streaks = new THREE.BufferGeometry();
  const twice = (source, size) => {
    const out = new Float32Array(STARS * 2 * size);
    for (let i = 0; i < STARS; i += 1) {
      for (let k = 0; k < size; k += 1) {
        out[i * 2 * size + k] = source[i * size + k];
        out[i * 2 * size + size + k] = source[i * size + k];
      }
    }
    return out;
  };
  const tails = new Float32Array(STARS * 2);
  for (let i = 0; i < STARS; i += 1) tails[i * 2 + 1] = 1;
  streaks.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STARS * 6), 3));
  streaks.setAttribute('lane', new THREE.BufferAttribute(twice(lane, 3), 3));
  streaks.setAttribute('tail', new THREE.BufferAttribute(tails, 1));
  streaks.setAttribute('tint', new THREE.BufferAttribute(twice(tint, 3), 3));
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthWrite: false, depthTest: false });
  const round = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthWrite: false, depthTest: false, transparent: true, blending: THREE.AdditiveBlending, defines: { ROUND: 1 } });
  const points = new THREE.Points(heads, round);  // the heads are round, not the square a point is drawn as
  const lines = new THREE.LineSegments(streaks, material);
  for (const object of [points, lines]) {
    object.frustumCulled = false;
    scene.add(object);
  }

  // The flash ahead, where the ship goes to warp and where it comes out of it.
  const burstMap = (() => {
    const size = 128;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const d = Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2);
        const v = Math.max(0, 1 - d) ** 2.2;
        data.set([255, 255, 255, Math.round(255 * v)], (y * size + x) * 4);
      }
    }
    const texture = new THREE.DataTexture(data, size, size);
    texture.needsUpdate = true;
    return texture;
  })();
  const burst = new THREE.Sprite(new THREE.SpriteMaterial({ map: burstMap, color: '#DCE8FF', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, opacity: 0 }));
  burst.position.set(0, 0, -300);
  burst.scale.setScalar(1);
  scene.add(burst);

  // The star it is making for, dead ahead, a little off the middle: it comes up out of the field
  // and grows as the ship closes on it.
  const goal = new THREE.Sprite(new THREE.SpriteMaterial({ map: burstMap, color: '#FFC27A', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, opacity: 0 }));
  goal.position.set(18, 9, -600);
  scene.add(goal);
  const tints = { out: new THREE.Color('#FFC27A'), home: new THREE.Color('#BFD6FF') };

  return {
    scene,
    seconds: SECONDS,
    depth: { near: 0.1, far: 1000 },
    // p runs 0 to 1 through the jump: the stars gather speed, stream past, and slow again.
    frame(p, camera, leaving = outbound) {
      const q = Math.min(1, Math.max(0, p));
      const v = speed(q);
      const f = flash(q);
      uniforms.gone.value = gone(q) % (DEEP + NEAR);
      uniforms.stretch.value = 0.4 + v * FAST * TRAIL;
      uniforms.size.value = 1 + 1.2 * v;
      const near = smooth(clamp((q - AHEAD) / (1 - AHEAD)));
      goal.material.color.copy(leaving === false ? tints.home : tints.out);
      goal.material.opacity = clamp(near * 3);
      goal.scale.setScalar(10 + 220 * near ** 1.5);
      uniforms.glow.value = 1 + 1.4 * f;
      scene.background.copy(black).lerp(white, 0.05 * f);
      burst.material.opacity = 0.16 * f;
      burst.scale.setScalar(40 + 200 * f);
    },
    dispose() {
      heads.dispose();
      streaks.dispose();
      material.dispose();
      round.dispose();
      burstMap.dispose();
      burst.material.dispose();
      goal.material.dispose();
    },
  };
}
