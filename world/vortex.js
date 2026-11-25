// The time vortex: what is seen while the TARDIS is in flight, between its console room and
// wherever it is going. voyage.js shows it in place of every other scene for `seconds`.
//
//   const vortex = createVortex({ craft, credits, title });
//                                             // craft: a TARDIS made by buildShip('tardis'), to put in the scene;
//                                             // credits: up to three names, title: the episode's
//   vortex.scene                              // the scene to draw
//   vortex.seconds                            // how long the flight is shown
//   vortex.frame(p, camera, outbound)         // place everything and the camera for p from 0 to 1;
//                                             // outbound is true leaving home, false coming back
//   vortex.dispose()                          // free all of it, the craft too
//
//   tumble(craft, seconds)                    // in orbit, seen from outside: turn the box slowly about
//                                             // its middle, as it drifts in space, on top of its heading
//   beacon(parts, seconds, hz)                // flash the box's lamp hz times a second
//
// frame may set the camera's position, rotation and fov; voyage.js puts the fov back after.
// Nothing here may make a sound.
//
// The look is the opening titles of the tenth Doctor's episodes (the ship's reference frame 38):
// a deep blue tunnel of cloud swirling toward the viewer, lightning running down it, the police
// box large in the view, tumbling at an angle through it with its lamp and windows lit and a
// curl of blue-violet light trailing off its side, and the names coming up the tunnel. The
// tunnel stays blue both ways, warming only to a hint of violet. Fine filaments
// stream past the edges of the view, so it reads as a tube being flown down. The tunnel is one
// triangle over the whole view: each pixel's ray is followed out to the tunnel's wall and the
// cloud there is worked out from noise in the wall's own coordinates, round and along.
//
// The cast are the sessions of the space the box is bound for, and the episode is named for
// where it is going. Each name rises out of the throat, holds in the middle and flies past.
//
// Everything moves by p alone, so a flight looks the same each time and a held frame is still.
import { THREE, canvasTex, fitFont, text } from '../storyboard/rig.js';
import { FACE } from './ships/tardis/kit.js';
import { SIZE } from './ships/tardis/plan.js';

const SECONDS = 7.5;                                // how long the flight lasts, start to flash
const ALONG = 0.5;                                  // noise units per tunnel radius along the tunnel
const RUSH = 2.6;                                   // noise units a second the cloud streams toward the viewer
const FADE_IN = 0.45;                               // seconds the view takes to come out of white at the start
const FADE_OUT = 0.6;                               // seconds of the white-gold flash it goes out in at the end
const FOV = 68;
const PIXELS = 1.1e6;                               // the most pixels the cloud is worked out for; it is stretched to fill a bigger view
const TURNS = [1.5, 3.5];                           // seconds over which the tunnel turns from one colour to the other
const WARMS = 0.15;                                 // how far toward fire it turns: a hint of violet in the blue
const FLASH = 1.2;                                  // times a second the box's lamp flashes in flight

///////////////
// The tunnel
///////////////

const RAY = /* glsl */ `
uniform mat4 uUnproject;
uniform mat4 uCamera;
varying vec3 vRay;
void main() {
  vec4 eye = uUnproject * vec4(position.xy, 1.0, 1.0);
  vRay = (uCamera * vec4(eye.xyz / eye.w, 0.0)).xyz;
  gl_Position = vec4(position.xy, 0.999, 1.0);
}
`;

// The noise is a smooth value noise summed over octaves (fbm). Round the tunnel the wall is
// sampled on a circle, so there is no seam where the angle wraps; along it, by depth.
const CLOUD = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uTravel;
uniform float uSpin;
uniform vec2 uBend;
uniform float uFlash;
uniform float uBurst;
uniform float uFire;
uniform vec4 uBolts[3];
varying vec3 vRay;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
                 mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
                 mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}

float fbm(vec3 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amp * noise(p);
    p = p * 2.02 + vec3(1.7, 9.2, 3.1);
    amp *= 0.5;
  }
  return sum;
}

float fbm3(vec3 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 3; i++) {
    sum += amp * noise(p);
    p = p * 2.07 + vec3(4.1, 2.3, 7.7);
    amp *= 0.5;
  }
  return sum / 0.875;
}

// Fire from cold to white hot: near black, deep red, orange, gold, cream.
vec3 fire(float h) {
  vec3 c = mix(vec3(0.05, 0.0, 0.01), vec3(0.55, 0.06, 0.02), smoothstep(0.0, 0.35, h));
  c = mix(c, vec3(1.0, 0.40, 0.05), smoothstep(0.3, 0.6, h));
  c = mix(c, vec3(1.0, 0.76, 0.30), smoothstep(0.55, 0.82, h));
  return mix(c, vec3(1.0, 0.96, 0.84), smoothstep(0.8, 1.0, h));
}

// The same cloud, blue as frame 38 has it: near black, deep indigo, royal blue, pale blue, white.
vec3 ice(float h) {
  vec3 c = mix(vec3(0.0, 0.0, 0.03), vec3(0.05, 0.03, 0.30), smoothstep(0.0, 0.4, h));
  c = mix(c, vec3(0.16, 0.18, 0.82), smoothstep(0.35, 0.68, h));
  c = mix(c, vec3(0.42, 0.48, 1.0), smoothstep(0.62, 0.88, h));
  return mix(c, vec3(0.80, 0.84, 1.0), smoothstep(0.86, 1.0, h));
}

const float TAU = 6.2831853;

void main() {
  vec3 d = normalize(vRay);
  float ahead = -d.z;
  float way = sign(ahead + 1e-5);                   // the tunnel runs on behind the viewer too
  ahead = max(abs(ahead), 1e-3);
  vec2 q = d.xy / ahead - uBend * way;              // where the ray crosses a plane one unit on; the bend moves the far end about
  float r = max(length(q), 1e-3);
  float depth = 1.0 / r;                            // how far down the tunnel the ray meets its wall, in radii
  float turn = atan(q.y, q.x) + depth * 0.16 + uSpin * way;
  float z = depth * ${ALONG.toFixed(3)} - uTravel * way;
  vec3 wall = vec3(cos(turn) * 2.2, sin(turn) * 2.2, z);

  // Warp the cloud by another cloud, so it billows and streams rather than sits in blobs.
  float warp = fbm3(wall * 0.7 + vec3(0.0, 0.0, uTime * 0.21));
  float heat = fbm(wall + vec3(warp * 1.8, warp * 1.3, warp * 0.6));
  heat = smoothstep(0.28, 0.78, heat);
  vec3 colour = mix(ice(heat), fire(heat), uFire);

  // The other colour, wound in among the cloud in its own bands: electric blue in the fire, and
  // violet in the blue.
  float cold = fbm3(vec3(cos(turn + 1.3) * 1.6, sin(turn + 1.3) * 1.6, z * 0.8 + 11.0) + warp * 0.9);
  float blue = smoothstep(0.52, 0.64, cold) * (1.0 - smoothstep(0.5, 0.9, heat));
  float band = smoothstep(0.58, 0.9, cold);
  vec3 other = mix(mix(vec3(0.16, 0.04, 0.36), vec3(0.55, 0.36, 1.0), band), mix(vec3(0.02, 0.07, 0.4), vec3(0.4, 0.7, 1.0), band), uFire);
  colour = mix(colour * (1.0 - 0.8 * blue), other, blue * 0.92);

  // Crackles of light along the edges of the blue cloud, broken up so they spark, not loop.
  float fold = 1.0 - abs(2.0 * noise(wall * vec3(2.6, 2.6, 1.3) + vec3(0.0, 0.0, uTime * 0.9)) - 1.0);
  float spark = smoothstep(0.45, 0.75, noise(wall * vec3(5.0, 5.0, 2.5) + vec3(0.0, 0.0, uTime * 3.0)));
  colour += vec3(0.45, 0.7, 1.0) * pow(fold, 18.0) * spark * (0.2 + blue * 1.8);

  // Dimmer where the wall is close and streaming past, bright down the throat, and white-gold at
  // its heart. The fire dims to embers and the blue to deep blue, not to grey.
  float glow = 0.5 + 0.75 * smoothstep(0.6, 4.8, depth);
  colour *= mix(vec3(pow(glow, 1.6), pow(glow, 1.35), glow), vec3(glow, pow(glow, 1.35), pow(glow, 1.6)), uFire);

  // Filaments of the cloud itself streaming past close by: a noise fine round the tunnel and
  // long along it, bent with the billows and cut down to its ridges, only where the wall is near.
  float bent = turn + warp * 0.6;
  float strand = noise(vec3(cos(bent) * 7.0, sin(bent) * 7.0, z * 0.35));
  strand = pow(1.0 - abs(2.0 * strand - 1.0), 5.0) * (1.0 - smoothstep(0.7, 2.0, depth));
  colour += colour * strand * 1.5 + mix(vec3(0.3, 0.45, 0.8), vec3(0.8, 0.5, 0.22), uFire) * strand * 0.3;

  colour += mix(vec3(0.62, 0.8, 1.0), vec3(1.0, 0.82, 0.5), uFire) * smoothstep(0.42 + uBurst * 1.2, 0.0, r) * (0.35 + 0.55 * uFire + uBurst);
  colour += vec3(1.0, 0.95, 0.85) * smoothstep(0.14 + uBurst * 0.5, 0.0, r);

  // Lightning: a bolt is a jagged line running down the tunnel at one angle, for a few frames.
  float angle = atan(q.y, q.x);
  for (int i = 0; i < 3; i++) {
    vec4 bolt = uBolts[i];
    if (bolt.w <= 0.0) continue;
    // Kinked, not wavy: each stretch of the bolt is straight between random turns.
    float stretch = depth * 3.0;
    float cell = floor(stretch);
    float bend = mix(hash(vec3(cell, bolt.z, 1.0)), hash(vec3(cell + 1.0, bolt.z, 1.0)), fract(stretch)) - 0.5;
    float fine = floor(depth * 11.0);
    float jag = mix(hash(vec3(fine, bolt.z, 2.0)), hash(vec3(fine + 1.0, bolt.z, 2.0)), fract(depth * 11.0)) - 0.5;
    float path = bolt.x + bend * 0.55 + jag * 0.12;
    float off = abs(mod(angle - path + 3.1415927, TAU) - 3.1415927);
    float reach = smoothstep(bolt.y, bolt.y + 0.3, depth) * (1.0 - smoothstep(bolt.y + 2.5, bolt.y + 6.0, depth));
    float thin = 70.0 * min(depth, 3.0);
    colour += vec3(0.82, 0.92, 1.0) * (exp(-off * thin) * 2.2 + exp(-off * 7.0) * 0.45) * reach * bolt.w;
  }
  colour += colour * uFlash * 0.7 + vec3(0.3, 0.45, 0.8) * uFlash * 0.1;
  gl_FragColor = vec4(colour, 1.0);
}
`;

// The cloud, worked out at no more than PIXELS, stretched over the whole view.
const COPY_RAY = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.999, 1.0);
}
`;
const COPY = /* glsl */ `
uniform sampler2D uImage;
varying vec2 vUv;
void main() {
  gl_FragColor = vec4(texture2D(uImage, vUv).rgb, 1.0);
}
`;

// A white-gold light over everything, box included, that spreads out from the throat of the
// tunnel to fill the view (the flash the flight goes out in) and draws back into it (the
// start). uAmount is how far it has spread, 0 to 1.
const VEIL_RAY = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;
const VEIL = /* glsl */ `
uniform vec3 uColour;
uniform float uAmount;
uniform vec2 uCentre;
uniform float uAspect;
varying vec2 vAt;
void main() {
  float far = length((vAt - uCentre) * vec2(uAspect, 1.0));
  float reach = uAmount * 3.4;
  float light = smoothstep(reach, reach - 1.1, far) * smoothstep(0.0, 0.25, uAmount);
  gl_FragColor = vec4(uColour, clamp(light, 0.0, 1.0));
}
`;

// One triangle that covers the whole view.
function screen() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  return geometry;
}

///////////////
// The flight
///////////////

const smooth = (x) => x * x * (3 - 2 * x);
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// Where the box is through the flight: [second, metres ahead of the camera, metres off the
// tunnel's middle]. Leaving, it is seen close as it drops away into the vortex, swings round
// and comes hurtling back past the camera, then dives for the light. Coming home it falls in
// from the far end, rolls past close by, and is gone down the throat.
// The box keeps near, 9 to 16 m off (a third or more of the view's height), and well off the
// tunnel's middle, where the names come up.
const PATHS = {
  out: [[0, 9.5, 3.0], [1.3, 12, 3.6], [2.7, 16, 4.2], [3.6, 13, 3.8], [4.7, 10, 3.6], [5.6, 9, 3.4], [6.4, 13, 2.6], [7.5, 150, 0]],
  home: [[0, 160, 0], [1.4, 30, 4.0], [2.8, 12, 3.8], [3.7, 9.5, 3.4], [4.6, 11, 3.6], [5.8, 15, 3.8], [7.5, 170, 0]],
};

// A smooth curve through the keys (Catmull-Rom), at second s.
function along(keys, s) {
  const last = keys.length - 1;
  if (s <= keys[0][0]) return [keys[0][1], keys[0][2]];
  if (s >= keys[last][0]) return [keys[last][1], keys[last][2]];
  let i = 0;
  while (s > keys[i + 1][0]) i += 1;
  const k = (s - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
  const at = (j) => keys[clamp(j, 0, last)];
  const pick = (c) => {
    const p0 = at(i - 1)[c];
    const p1 = at(i)[c];
    const p2 = at(i + 1)[c];
    const p3 = at(i + 2)[c];
    return 0.5 * (2 * p1 + (-p0 + p2) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k * k + (-p0 + 3 * p1 - 3 * p2 + p3) * k * k * k);
  };
  return [Math.max(4, pick(1)), Math.max(0, pick(2))];
}

// How far the farthest corner of the box's body stands from its upright middle line, measured
// where it stands once centred, before the flight has moved it: the lamp's halo is a sprite, not
// body, and is left out.
export function reachOf(craft) {
  craft.updateMatrixWorld(true);
  const solid = new THREE.Box3();
  craft.traverse((child) => {
    if (child.isMesh) solid.expandByObject(child, true);
  });
  return Math.hypot(Math.max(Math.abs(solid.min.x), Math.abs(solid.max.x)), Math.max(Math.abs(solid.min.z), Math.abs(solid.max.z)));
}

// A number from 0 to 1 that is the same for the same n every time.
const scatter = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// The lightning at second s: up to three bolts, each a few flickers long, and how bright the
// whole tunnel flashes with them. A bolt strikes every 0.55 s or so, at its own angle.
function lightning(s, into) {
  let flash = 0;
  let used = 0;
  for (let i = Math.max(0, Math.floor(s / 0.55) - 1); i <= Math.floor(s / 0.55) && used < 3; i += 1) {
    const start = i * 0.55 + scatter(i) * 0.4;
    const age = s - start;
    if (age < 0 || age > 0.24) continue;
    const flicker = [1, 0.25, 0.9, 0.1, 0.6, 0][Math.min(5, Math.floor(age / 0.04))];
    into[used].set(scatter(i + 50) * Math.PI * 2 - Math.PI, 0.6 + scatter(i + 90) * 1.6, i * 3.7, flicker * (0.6 + scatter(i + 20) * 0.6));
    flash = Math.max(flash, flicker * (scatter(i + 70) > 0.55 ? 0.8 : 0.3));
    used += 1;
  }
  for (let j = used; j < 3; j += 1) into[j].set(0, 0, 0, 0);
  return flash;
}

// How the box turns at second s: spinning about its own height, cartwheeling end over end
// across the view, and tipping toward the viewer and back. The cartwheel is across the view
// rather than toward it, so the box shows its sides and signs and rarely its bare foot.
const SPIN = new THREE.Quaternion();
const TIP = new THREE.Quaternion();
const WHEEL = new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
function turning(into, s, { spin, wheel, from = 0, tip, tipping }) {
  WHEEL.setFromAxisAngle(Z, from + s * wheel);
  TIP.setFromAxisAngle(X, tip * Math.sin(s * tipping));
  SPIN.setFromAxisAngle(Y, s * spin);
  return into.copy(WHEEL).multiply(TIP).multiply(SPIN);
}

///////////////
// The trail
///////////////

// The curl of blue-violet light the box draws after it (frame 38): a ribbon round its side,
// brightest where it leaves the box and fading out along its length. `tall` is the box's height
// and `reach` how far its farthest corner stands from its upright middle line. The ribbon turns
// about that line in flight, so every point of it keeps clear of the corners at any turn: it
// winds round the box, never into it.
const CLEAR = 0.3;                                  // metres between the box's corners and the ribbon's skin
const THICK = 0.012;                                // the ribbon's radius, in box heights
export function curl(tall, reach) {
  const inner = reach + CLEAR + tall * THICK;
  const points = [];
  for (let i = 0; i <= 24; i += 1) {
    const u = i / 24;
    const a = -0.5 + u * Math.PI * 1.4;
    const r = inner * (1 + 0.6 * u);
    points.push(new THREE.Vector3(Math.cos(a) * r, tall * (0.08 - 0.42 * u), Math.sin(a) * r));
  }
  return points;
}
function trail(tall, reach) {
  const segs = 64;
  const sides = 6;
  const geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curl(tall, reach)), segs, tall * THICK, sides, false);
  const colours = [];
  const head = new THREE.Color(0.42, 0.5, 1.0);
  const tail = new THREE.Color(0.36, 0.12, 0.8);
  const c = new THREE.Color();
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    c.copy(head).lerp(tail, u).multiplyScalar((1 - u) ** 1.4);
    for (let j = 0; j <= sides; j += 1) colours.push(c.r, c.g, c.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
  return new THREE.Mesh(geometry, material);
}

///////////////
// The names
///////////////

// The cast at their seconds, then the episode's title; each rises from the throat, holds in the
// middle and flies past the camera: seconds for each, metres wide, and how far off it holds.
// Each has flown past before the next starts to rise, so no two are ever on screen together.
const CAST = { at: [0.55, 2.15, 3.75], rise: 0.45, hold: 0.8, pass: 0.35, wide: 15 };
const TITLE = { at: [5.35], rise: 0.4, hold: 0.75, pass: 0.25, wide: 19 };
const HOLD = 14;                                    // metres down the tunnel a name holds at
const FAR = 170;                                    // metres down the tunnel a name rises from
const CARD = [1024, 192];                           // the pixels a name is drawn in, at the least
const ROOM = 21;                                    // metres wide a long name's card may grow to

// A name, white with a cold glow, on a dark haze that lets it read against the fire. A long name
// gets a wider card, up to ROOM metres, so it keeps one line at a good size; one too long even
// for that is broken onto two, at the space nearest its middle, on a taller card. Returns the
// texture and the card's size in pixels.
function drawName(words, big, wide) {
  const shown = words.toUpperCase();
  const size = Math.round(CARD[1] * (big ? 0.6 : 0.46));
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = `600 ${size}px ${FACE}`;
  measure.letterSpacing = '8px';
  const most = Math.max(CARD[0], Math.floor((CARD[0] * ROOM) / wide));
  const w = Math.min(most, Math.max(CARD[0], Math.ceil(measure.measureText(shown).width / 0.84)));
  let lines = [shown];
  let font = fitFont(measure, shown, w * 0.84, size, FACE, 600, 8);
  const gaps = [...shown.matchAll(/ /g)].map((gap) => gap.index);
  if (parseInt(font.split(' ')[1], 10) < size * 0.7 && gaps.length) {
    const cut = gaps.reduce((best, at) => (Math.abs(at - shown.length / 2) < Math.abs(best - shown.length / 2) ? at : best));
    lines = [shown.slice(0, cut), shown.slice(cut + 1)];
    const longer = lines[0].length > lines[1].length ? lines[0] : lines[1];
    font = fitFont(measure, longer, w * 0.84, size, FACE, 600, 6);
  }
  const h = lines.length === 1 ? CARD[1] : Math.round(CARD[1] * 1.7);
  const map = canvasTex(w, h, (pen) => {
    const ys = lines.length === 1 ? [h * 0.52] : [h * 0.3, h * 0.72];
    const write = (color) => lines.forEach((line, i) => text(pen, line, w / 2, ys[i], { font, color, align: 'center', base: 'middle', track: lines.length === 1 ? '8px' : '6px' }));
    pen.shadowColor = 'rgba(0,0,0,0.85)';
    pen.shadowBlur = CARD[1] * 0.16;
    write('rgba(0,0,0,0.45)');
    pen.shadowColor = 'rgba(150,200,255,0.95)';
    pen.shadowBlur = CARD[1] * 0.07;
    write('#F6F9FF');
    pen.shadowBlur = 0;
  });
  return { map, w, h };
}

// How far down the tunnel a name is `age` seconds after it starts to rise, and how much of it
// shows; null once it has flown past.
function reach(age, { rise, hold, pass }) {
  if (age < 0 || age > rise + hold + pass) return null;
  if (age < rise) {
    const k = age / rise;
    return { far: HOLD + (FAR - HOLD) * (1 - k) ** 3, shown: Math.min(1, k * 2.5) };
  }
  if (age < rise + hold) return { far: HOLD * (1 - 0.22 * ((age - rise) / hold)), shown: 1 };
  const k = (age - rise - hold) / pass;
  return { far: HOLD * 0.78 - (HOLD * 0.78 + 1) * k * k, shown: 1 - 0.7 * k * k };
}

export function createVortex({ craft, credits = [], title = '' }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');
  const bolts = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()];
  const tunnel = new THREE.ShaderMaterial({
    vertexShader: RAY,
    fragmentShader: CLOUD,
    uniforms: {
      uUnproject: { value: new THREE.Matrix4() },
      uCamera: { value: new THREE.Matrix4() },
      uTime: { value: 0 },
      uTravel: { value: 0 },
      uSpin: { value: 0 },
      uBend: { value: new THREE.Vector2() },
      uFlash: { value: 0 },
      uBurst: { value: 0 },
      uFire: { value: 1 },
      uBolts: { value: bolts },
    },
    depthTest: false,
    depthWrite: false,
  });
  // The cloud is drawn into an image of its own just before the backdrop is, at a size that
  // keeps a big screen from costing more than a small one, and the backdrop shows that image.
  const triangle = screen();
  const cloud = new THREE.Scene();
  const flat = new THREE.Mesh(triangle, tunnel);
  flat.frustumCulled = false;
  cloud.add(flat);
  const still = new THREE.Camera();
  const image = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const shown = new THREE.ShaderMaterial({
    vertexShader: COPY_RAY,
    fragmentShader: COPY,
    uniforms: { uImage: { value: image.texture } },
    depthTest: false,
    depthWrite: false,
  });
  const backdrop = new THREE.Mesh(triangle, shown);
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -10;
  const size = new THREE.Vector2();
  backdrop.onBeforeRender = (renderer) => {
    renderer.getDrawingBufferSize(size);
    const scale = Math.min(1, Math.sqrt(PIXELS / (size.x * size.y)));
    const w = Math.max(1, Math.round(size.x * scale));
    const h = Math.max(1, Math.round(size.y * scale));
    if (image.width !== w || image.height !== h) image.setSize(w, h);
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(image);
    renderer.render(cloud, still);
    renderer.setRenderTarget(before);
  };
  scene.add(backdrop);
  const veil = new THREE.ShaderMaterial({
    vertexShader: VEIL_RAY,
    fragmentShader: VEIL,
    uniforms: { uColour: { value: new THREE.Color(1, 0.95, 0.84) }, uAmount: { value: 1 }, uCentre: { value: new THREE.Vector2() }, uAspect: { value: 1 } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const front = new THREE.Mesh(triangle, veil);
  front.frustumCulled = false;
  front.renderOrder = 10;
  scene.add(front);

  // The box turns about its middle, not its foot.
  const pivot = new THREE.Group();
  const bounds = new THREE.Box3().setFromObject(craft);
  const middle = bounds.getCenter(new THREE.Vector3());
  craft.position.set(-middle.x, -middle.y, -middle.z);
  craft.rotation.set(0, 0, 0);
  craft.scale.set(1, 1, 1);
  pivot.add(craft);
  scene.add(pivot);
  // Lit as it is in flight: the lamp, the windows and the signs; and its trail.
  craft.userData.parts?.shine?.(1);
  const ribbon = trail(bounds.max.y - bounds.min.y, reachOf(craft));
  pivot.add(ribbon);

  // Lit by the tunnel: warm from in front and above, gold from the throat behind it, blue
  // from below, and a blue-white stroke with each flash of lightning.
  const sky = new THREE.HemisphereLight('#FFC58A', '#2A4DB0', 1.1);
  const key = new THREE.DirectionalLight('#FFE4BE', 2.2);
  key.position.set(-0.6, 0.9, 1);
  const rim = new THREE.DirectionalLight('#FFAA48', 3.2);
  rim.position.set(0.5, 0.3, -1);
  const under = new THREE.DirectionalLight('#5C86FF', 1.4);
  under.position.set(0.3, -1, 0.4);
  const strike = new THREE.DirectionalLight('#BFD8FF', 0);
  strike.position.set(0.8, 0.5, 0.6);
  scene.add(sky, key, rim, under, strike);

  // The names, each an unlit card that faces the camera, laid over the box as titles are laid
  // over the picture, and under the white-gold veil.
  const plane = new THREE.PlaneGeometry(1, 1);
  const cards = [
    ...credits.slice(0, 3).map((name, i) => ({ name, at: CAST.at[i], look: CAST })),
    ...(title ? [{ name: title, at: TITLE.at[0], look: TITLE }] : []),
  ].filter((card) => card.name).map((card) => {
    const drawn = drawName(card.name, card.look === TITLE, card.look.wide);
    const material = new THREE.MeshBasicMaterial({ map: drawn.map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
    const mesh = new THREE.Mesh(plane, material);
    mesh.renderOrder = 5;
    mesh.scale.set((card.look.wide * drawn.w) / CARD[0], (card.look.wide * drawn.h) / CARD[0], 1);
    mesh.visible = false;
    scene.add(mesh);
    return { ...card, mesh };
  });

  // The light on the box follows the tunnel's colour.
  const warm = { sky: new THREE.Color('#FFC58A'), ground: new THREE.Color('#2A4DB0'), rim: new THREE.Color('#FFAA48') };
  const cool = { sky: new THREE.Color('#A8C8FF'), ground: new THREE.Color('#7A3A20'), rim: new THREE.Color('#4F86FF') };

  const aim = new THREE.Vector3();
  const seen = new THREE.Vector3();
  const throat = new THREE.Vector3();
  return {
    scene,
    seconds: SECONDS,
    frame(p, camera, outbound) {
      const s = p * SECONDS;
      const way = outbound ? 1 : -1;
      // The far end of the tunnel wanders, and the box keeps to the tunnel as it bends.
      const bend = tunnel.uniforms.uBend.value.set(0.13 * Math.sin(s * 0.62 + 0.4), 0.09 * Math.sin(s * 0.47 + 1.9));
      const [ahead, off] = along(outbound ? PATHS.out : PATHS.home, s);
      const round = (outbound ? 0.9 : 2.6) + s * 0.55 * way;
      pivot.position.set(bend.x * ahead + Math.cos(round) * off, bend.y * ahead + Math.sin(round) * off - 0.6, -ahead);
      turning(pivot.quaternion, s, { spin: 1.9 * way, wheel: 0.75 * way, from: outbound ? 0 : 2.2, tip: 0.6, tipping: 0.9 });

      // The camera looks down the tunnel, drawn toward the box the nearer it is, and rolls.
      const near = smooth(clamp((40 - ahead) / 30, 0, 1));
      throat.set(bend.x, bend.y, -1).normalize();
      aim.copy(pivot.position).normalize().lerp(throat, 1 - 0.35 * near).normalize();
      camera.position.set(0, 0, 0);
      camera.lookAt(aim);
      camera.rotateZ(s * 0.16 * way);
      camera.fov = FOV;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      const u = tunnel.uniforms;
      u.uUnproject.value.copy(camera.projectionMatrixInverse);
      u.uCamera.value.copy(camera.matrixWorld);
      u.uTime.value = s;
      u.uTravel.value = s * RUSH;
      u.uSpin.value = s * 0.35 * way;
      const flash = lightning(s, bolts);
      u.uFlash.value = flash;
      strike.intensity = flash * 4;
      // Out of white at the start, and into a white-gold flash at the end.
      const burst = Math.max(1 - smooth(clamp(s / FADE_IN, 0, 1)), smooth(clamp((s - (SECONDS - FADE_OUT)) / FADE_OUT, 0, 1)));
      const v = veil.uniforms;
      v.uAmount.value = burst;
      v.uAspect.value = camera.aspect;
      seen.copy(throat).multiplyScalar(100).project(camera);
      v.uCentre.value.set(seen.x, seen.y);
      u.uBurst.value = Math.max(burst, smooth(clamp((s - (SECONDS - 1.6)) / 1.6, 0, 1)) * 0.6);
      // Blue turning to fire going out; fire turning to blue coming home.
      const turned = smooth(clamp((s - TURNS[0]) / (TURNS[1] - TURNS[0]), 0, 1));
      const fire = WARMS * (outbound ? turned : 1 - turned);
      u.uFire.value = fire;
      sky.color.copy(cool.sky).lerp(warm.sky, fire);
      sky.groundColor.copy(cool.ground).lerp(warm.ground, fire);
      rim.color.copy(cool.rim).lerp(warm.rim, fire);
      beacon(craft.userData.parts, s, FLASH);
      ribbon.rotation.y = -s * 0.9 * way;

      // The names, on the tunnel's middle, level on screen whatever the camera's roll.
      for (const card of cards) {
        const at = reach(s - card.at, card.look);
        card.mesh.visible = !!at && at.far > 0.6;
        if (!card.mesh.visible) continue;
        card.mesh.position.copy(throat).multiplyScalar(at.far);
        card.mesh.quaternion.copy(camera.quaternion);
        card.mesh.material.opacity = at.shown;
      }
    },
    dispose() {
      craft.removeFromParent();
      craft.traverse((child) => {
        if (child.isMesh) child.geometry.dispose();
      });
      for (const card of cards) {
        card.mesh.material.map.dispose();
        card.mesh.material.dispose();
      }
      plane.dispose();
      ribbon.geometry.dispose();
      ribbon.material.dispose();
      triangle.dispose();
      tunnel.dispose();
      shown.dispose();
      image.dispose();
      veil.dispose();
    },
  };
}

///////////////
// Drifting in space
///////////////

// The box seen from outside in orbit drifts as it does in the series: hanging upright, turning
// slowly about its height and nodding a little. Tumbling end over end belongs to the vortex. Called after the ship has been put
// on its path and faced along it; it turns the box about its middle, so it stays where it is.
const HALF = 1.45 * SIZE;                           // the box's middle above its foot: half of its 2.9 m at prop size (box.js)
const DRIFT = new THREE.Quaternion();
const MIDDLE = new THREE.Vector3();
const MOVED = new THREE.Vector3();
export function tumble(craft, seconds) {
  MIDDLE.set(0, HALF, 0).applyQuaternion(craft.quaternion);
  turning(DRIFT, seconds, { spin: 0.3, wheel: 0, tip: 0.12, tipping: 0.17 });
  craft.quaternion.multiply(DRIFT);
  MOVED.set(0, HALF, 0).applyQuaternion(craft.quaternion);
  craft.position.add(MIDDLE).sub(MOVED);
}

// The lamp on the box's roof flashing `hz` times a second, as it does when the box is in flight:
// a short bright flare and a longer dim, its halo swelling with it.
export function beacon(parts, seconds, hz) {
  if (!parts?.lamp || !parts.halo) return;
  parts.shine?.(1);
  const flare = (0.5 + 0.5 * Math.sin(seconds * hz * Math.PI * 2)) ** 3;
  parts.lamp.color.copy(parts.lit).multiplyScalar(0.55 + 1.0 * flare);
  parts.halo.material.opacity = 0.2 + 0.8 * flare;
  parts.halo.scale.setScalar(0.8 + 1.5 * flare);
}
