// The hyperdrive of every Star Wars ship that has one: one jump, one light and one readout for the
// whole universe, kept here where no ship owns it. A ship places them (which panes are windows,
// which lamps the light reaches, which screen the readout is drawn on) and builds none of its own.
//
//   create, stage, SECONDS     the jump as The Phantom Menace shows it: what lies outside the ship
//                              from the moment it jumps until it drops out at the other end
//                              (interior.flight, contract.md, "Flying from inside")
//   shine                      the light the jump throws into a room that looks out on it
//   reading, readout, word     the cockpit's hyperdrive readout: what the drive is doing, in the
//                              same words, type and colours aboard every ship, on the ship's own screen
//   jumpFlare, lightJump       the same jump seen from outside, the drives flaring as the ship
//                              streaks away
//
// A drive is as sound as any other unless the ship says so: `drive`, wherever it is taken here, is
// { seconds, stutter }: how long the jump plays, if not SECONDS, and where a tired drive falters,
// { at: [p, ...], long } (the moments, 0 to 1 through the jump, and the seconds each dip lasts).
//
// Inside. A full, still field of stars; the stars stretch into thin lines that reach out past the
// edges of the view; a white flash, a four-pointed star with a long violet streak across it, as
// the ship goes; then hyperspace as the film shows it (00:29:34, frame 14 of the Naboo starship's
// board): no glowing tube, but a near-black sky streaming with dense, fine, pale violet lines,
// gathered in round the ship and racing past it. At the far end the same flash marks the drop
// (00:29:35), the lines shrink back to points and the stars stand still again.
//
// It is drawn in its own coordinates: the ship at the origin, its nose toward -z. Everything is
// carried along with the eye that looks at it, so the lines always run out from straight ahead.
// What it looks like depends on p alone: the stars are placed by a hash of their number, and each
// picture only sets a few numbers the shaders read.
import { THREE, canvasTex, glow, text, fitFont } from '../storyboard/rig.js';

const STARS = 700;                                  // the stars that stretch into lines
const FIELD = 1500;                                 // the still stars spread over the view ahead
const SKY = 600;                                    // and how far off they are
export const SECONDS = 6;
const NEAR = 4;                                     // the nearest a star lies ahead, metres
const DEEP = 900;                                   // and how far beyond that they reach
const WIDE = 140;                                   // the furthest a star lies off the line ahead
const TUBE = 26;                                    // the radius the lines gather in to, in hyperspace
const LONG = 2600;                                  // and how far ahead they run
const REACH = 520;                                  // the longest a line grows, as the ship goes
const DASH = 70;                                    // and the longest it runs in hyperspace, a dash
const RUN = 5200;                                   // how far the stars come at full speed, over the jump
const GLINT = 700;                                  // how far ahead the flash blooms

// The film's colours: the lines a pale violet on a near-black sky (frame 14), the drives' rings a
// deep blue going white at the heart, the flash white with a violet streak across it (01:36:52).
const LINE = [0.5, 0.48, 1.0];
const LIGHT = '#B4B2FF';                            // what hyperspace throws on a room that looks out on it
const RING = new THREE.Color('#3F5CFF');
const HOT = new THREE.Color('#DCE4FF');
const FLASH = '#F6F4FF';
const STREAK = '#8A78FF';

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

// How far a drive falters at p, 0 to 1: nothing for a sound one; a tired one dips at each moment
// of its stutter and catches again.
function falter(p, drive) {
  const stutter = drive?.stutter;
  if (!stutter) return 0;
  const dip = stutter.long / (drive.seconds ?? SECONDS);
  let most = 0;
  for (const at of stutter.at) most = Math.max(most, bump(at, at + dip / 2, at + dip, p));
  return most;
}

// Where the jump is at p (0 to 1): how long the lines have grown (0 points, 1 their longest),
// how far the stars have come toward the ship, how far the lines have gathered in round it, how
// much of hyperspace shows, how bright the flash is, going and at the drop, and how far the
// drive is faltering (`stall`, nothing unless `drive` has a stutter).
export function stage(p, drive = null) {
  const stretch = ease(0.06, 0.22, p) * (1 - ease(0.85, 0.895, p));
  // The stars set off slowly, race through hyperspace and stop dead at the drop: the distance
  // come is the area under that pace, worked out piece by piece.
  const go = [0.06, 0.28, 0.85, 0.9];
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
  const pull = ease(0.2, 0.34, p) * (1 - ease(0.84, 0.88, p));
  const tunnel = ease(0.21, 0.32, p) * (1 - ease(0.845, 0.875, p));
  const flash = bump(0.2, 0.235, 0.29, p) + 0.8 * bump(0.835, 0.858, 0.89, p);
  return { stretch, travel, pull, tunnel, flash, stall: falter(p, drive) };
}

// How the jump lights a room that looks out on it: how bright, and in what colour. Hyperspace
// itself is dark; the flashes are what light a room; a faltering drive dims it.
export function shine(p, drive = null) {
  const { stretch, tunnel, flash, stall } = stage(clamp(p), drive);
  return { amount: Math.min(1, 0.12 * stretch + 0.28 * tunnel + 0.7 * flash) * (1 - 0.6 * stall), color: LIGHT };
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
  float r = mix(star.y, ${TUBE.toFixed(1)} * (0.3 + star.w), pull);
  float grow = max(0.004 * ahead, stretch * (0.3 + 0.7 * star.w) * mix(${REACH.toFixed(1)}, ${DASH.toFixed(1)}, pull));
  float z = corner.y > 0.5 ? min(far + grow, -0.6) : far;
  vec2 out_ = vec2(cos(star.x), sin(star.x));
  vec2 side = vec2(-out_.y, out_.x);
  float wide = 0.001 * -z + 0.003;
  vec3 at = vec3(out_ * r + side * corner.x * wide, z);
  vLight = (0.35 + 0.65 * star.w * star.w) * (1.0 - smoothstep(0.55, 1.0, ahead / ${DEEP.toFixed(1)}));
  vEnd = corner.y;
  vEdge = corner.x;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
}`;

const streakFragment = `
uniform float stretch;
uniform float bright;
uniform float dim;
uniform vec3 tint;
varying float vLight;
varying float vEnd;
varying float vEdge;
void main() {
  float tail = mix(1.0, 0.35, vEnd * stretch) * smoothstep(0.0, 0.08, stretch);
  float edge = 1.0 - smoothstep(0.3, 1.0, abs(vEdge));
  vec3 colour = mix(tint, vec3(0.9, 0.92, 1.0), 0.6 * (1.0 - stretch));
  gl_FragColor = vec4(colour * vLight * tail * edge * bright * (1.0 - 0.6 * dim), 1.0);
}`;

const tunnelVertex = `
varying vec2 vAt;
void main() {
  vAt = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// Hyperspace round the ship: the finer, fainter lines behind the near ones, on a near-black wall.
// The wall is cut into narrow lanes round it, and each lane carries dashes of light of its own
// length and brightness that race toward the eye; perspective draws them in to the point ahead.
// Its uv runs 1 at the far end to 0 at the near one, and round it.
const tunnelFragment = `
uniform float shift;
uniform float tunnel;
uniform float flash;
uniform float dim;
uniform vec3 tint;
varying vec2 vAt;
float cell(float n) {
  return fract(sin(n * 127.1 + 17.3) * 43758.5453);
}
float lanes(float x, float along, float count, float pace, float seed) {
  float lane = floor(x * count);
  float across = abs(fract(x * count) - 0.5) * 2.0;
  float soft = max(fwidth(x * count) * 2.0, 0.05);
  float line = 1.0 - smoothstep(0.18, 0.18 + soft, across);
  float a = cell(lane + seed);
  float b = cell(lane * 1.7 + seed + 3.1);
  float dash = fract(along * (2.0 + 5.0 * a) + shift * pace * (0.7 + 0.6 * b) + b);
  float lit = smoothstep(0.0, 0.03, dash) * (1.0 - smoothstep(0.25 + 0.4 * a, 0.3 + 0.4 * a, dash));
  return line * lit * (0.15 + 0.85 * b * b);
}
void main() {
  float along = 1.0 - vAt.y;
  float n = lanes(vAt.x, along, 180.0, 1.0, 0.0) + 0.5 * lanes(fract(vAt.x + 0.37), along, 300.0, 1.3, 91.0);
  // Far off, the lanes run too close together to tell apart: they fade before they blur to grey.
  n *= 1.0 - smoothstep(0.25, 0.8, vAt.y);
  vec3 colour = vec3(0.006, 0.005, 0.016) + tint * n * 0.3;
  gl_FragColor = vec4(colour * tunnel * (1.0 - 0.6 * dim) + vec3(0.8, 0.78, 1.0) * 0.08 * flash, 1.0);
}`;

// The flash's two pictures, white, coloured by their material: a four-pointed star with a bright
// heart, and a long thin streak, brightest in its middle. Drawn once and shared.
let pictures = null;
function flashPictures() {
  if (pictures) return pictures;
  const star = canvasTex(256, 256, (pen, w, h) => {
    pen.translate(w / 2, h / 2);
    for (const [turn, long, thick] of [[0, 0.5, 5], [Math.PI / 2, 0.42, 5], [Math.PI / 4, 0.18, 3], [-Math.PI / 4, 0.18, 3]]) {
      pen.save();
      pen.rotate(turn);
      const fade = pen.createLinearGradient(-w * long, 0, w * long, 0);
      fade.addColorStop(0, 'rgba(255,255,255,0)');
      fade.addColorStop(0.5, 'rgba(255,255,255,1)');
      fade.addColorStop(1, 'rgba(255,255,255,0)');
      pen.fillStyle = fade;
      pen.beginPath();
      pen.moveTo(-w * long, 0);
      pen.lineTo(0, -thick);
      pen.lineTo(w * long, 0);
      pen.lineTo(0, thick);
      pen.closePath();
      pen.fill();
      pen.restore();
    }
    const heart = pen.createRadialGradient(0, 0, 0, 0, 0, w * 0.22);
    heart.addColorStop(0, 'rgba(255,255,255,1)');
    heart.addColorStop(0.3, 'rgba(255,255,255,0.55)');
    heart.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = heart;
    pen.fillRect(-w / 2, -h / 2, w, h);
  });
  const streak = canvasTex(512, 32, (pen, w, h) => {
    for (let y = 0; y < h; y += 1) {
      const k = 1 - Math.abs((y + 0.5) / h - 0.5) * 2;
      const fade = pen.createLinearGradient(0, 0, w, 0);
      fade.addColorStop(0, 'rgba(255,255,255,0)');
      fade.addColorStop(0.35, `rgba(255,255,255,${0.35 * k ** 3})`);
      fade.addColorStop(0.5, `rgba(255,255,255,${k ** 3})`);
      fade.addColorStop(0.65, `rgba(255,255,255,${0.35 * k ** 3})`);
      fade.addColorStop(1, 'rgba(255,255,255,0)');
      pen.fillStyle = fade;
      pen.fillRect(0, y, w, 1);
    }
  });
  // A drive's ring: a band of light round a dark heart, soft at both edges.
  const ring = canvasTex(128, 128, (pen, w, h) => {
    const band = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    band.addColorStop(0, 'rgba(255,255,255,0)');
    band.addColorStop(0.42, 'rgba(255,255,255,0.05)');
    band.addColorStop(0.62, 'rgba(255,255,255,1)');
    band.addColorStop(0.86, 'rgba(255,255,255,0.85)');
    band.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = band;
    pen.fillRect(0, 0, w, h);
  });
  pictures = { star, streak, ring };
  return pictures;
}
function flashSprite(map, color) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
  sprite.renderOrder = 3;
  sprite.frustumCulled = false;
  sprite.visible = false;
  return sprite;
}

// The jump seen from inside. `drive` is the ship's drive, if it is not a sound one that jumps in
// SECONDS: while it falters, hyperspace dims and the still stars show through it as ghosts (the
// Razor Crest's tired drive). The engine's own options, handed on by a ship, are not read.
export function create(drive = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#020106');
  const carried = new THREE.Group();
  scene.add(carried);
  const tint = new THREE.Vector3(...LINE);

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
    uniforms: { travel: { value: 0 }, stretch: { value: 0 }, pull: { value: 0 }, bright: { value: 1 }, dim: { value: 0 }, tint: { value: tint } },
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

  // Hyperspace's wall: an open tube round the line ahead, seen from inside, from just behind the
  // eye to far ahead.
  const wall = new THREE.CylinderGeometry(TUBE, TUBE, LONG, 64, 1, true);
  wall.rotateX(-Math.PI / 2);
  wall.translate(0, 0, -LONG / 2 + 2);
  const tube = new THREE.Mesh(wall, new THREE.ShaderMaterial({
    uniforms: { shift: { value: 0 }, tunnel: { value: 0 }, flash: { value: 0 }, dim: { value: 0 }, tint: { value: tint } },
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

  // The flash, straight ahead: the four-pointed star and the violet streak across the view.
  const { star: starPicture, streak: streakPicture } = flashPictures();
  const glint = flashSprite(starPicture, FLASH);
  const across = flashSprite(streakPicture, STREAK);
  glint.position.z = -GLINT;
  across.position.z = -GLINT;
  glint.material.rotation = 0.22;
  carried.add(glint, across);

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
    shades.set([k * 0.9, k * 0.9, k], i * 3);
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
    seconds: drive?.seconds ?? SECONDS,
    depth: { near: 0.1, far: LONG + 100 },
    // p runs 0 to 1 through the jump. Only numbers are set here; the shaders draw the rest.
    frame(p, camera) {
      const q = clamp(p);
      const now = stage(q, drive);
      const stall = clamp(now.stall);
      if (camera) carried.position.copy(at.setFromMatrixPosition(camera.matrixWorld));
      const u = streaks.material.uniforms;
      u.travel.value = now.travel;
      u.stretch.value = now.stretch;
      u.pull.value = now.pull;
      u.dim.value = stall;
      u.bright.value = 0.85 * (1 - 0.45 * now.tunnel);
      const w = tube.material.uniforms;
      w.shift.value = now.travel / 160;
      w.tunnel.value = now.tunnel;
      w.flash.value = now.flash;
      w.dim.value = stall;
      tube.visible = now.tunnel > 0.001 || now.flash > 0.001;
      still.material.opacity = Math.max(1 - Math.min(1, now.stretch / 0.3), 0.55 * stall);
      still.visible = still.material.opacity > 0.001;
      const flash = clamp(now.flash);
      glint.visible = across.visible = flash > 0.002;
      glint.material.opacity = flash;
      glint.scale.setScalar(GLINT * (0.12 + 0.3 * flash));
      across.material.opacity = 0.85 * flash;
      across.scale.set(GLINT * (1.2 + 2.4 * flash), GLINT * 0.05, 1);
    },
    dispose() {
      lines.dispose();
      field.dispose();
      still.material.dispose();
      wall.dispose();
      streaks.material.dispose();
      tube.material.dispose();
      glint.material.dispose();
      across.material.dispose();
    },
  };
}

///////////////
// The readout
///////////////

// The cockpit's hyperdrive readout: one instrument, the same aboard every Star Wars ship, drawn on
// whichever of the ship's screens it is given. It says what the drive is doing in a word, large,
// over a bar of the power held in the drive, on its own dark ground, so it reads the same on a
// green tube, a red one or a blue one. Its colours are the films': amber at sublight, as the
// orange displays of the Naboo starship's console are (frames 25 to 27 of its board); the pale
// violet of hyperspace through the jump, as the Razor Crest's nav screen turns lavender for it
// (frame 34 of its board); green once the ship is safely in orbit. Through the jump it shows the
// jump itself: the lines streaking out, the white flash with the violet streak across it as the
// ship goes and again as it drops out, and a mark running along the bar as the jump runs.
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
const WORDS = { docked: 'DOCKED', lift: 'LIFTING OFF', jump: 'HYPERSPACE', drop: 'REALSPACE', land: 'LANDING', orbit: 'IN ORBIT' };
const AMBER = '#FFB23A';
const INK = { docked: '#C3C9DC', lift: AMBER, jump: '#F2F0FF', drop: AMBER, land: AMBER, orbit: '#7DF7AE' };
const GROUND = '#05060D';
const CAPTION = '#8F92B8';
const CELLS = 12;                                   // the bar's cells
const BEAT = 12;                                    // times a second the readout is drawn again while it moves
const TAU = Math.PI * 2;

// What the drive is doing, in the readout's word for it.
export const word = (phase) => WORDS[phase] ?? WORDS.docked;

// What the hyperdrive is doing now, for a cockpit to light itself and draw its readout by. It is
// asked for each frame aboard with the cockpit's own record (the moment the jump began is kept on
// it, as `jumpAt`), what the engine hands the ship's idle (contract.md, `drive`), the time in
// seconds, and the ship's drive if it is not a sound one. It gives back the phase, how far through
// the jump the ship is (`p`, 0 to 1), how far into flight (`flight`), the word, the light the
// jump throws into the room (`sky`: { amount, color }, nothing outside the jump), and a `key`
// that changes whenever the readout would be drawn differently. How far through the jump is the
// engine's own measure when it gives one (`jump`, how far what the windows show has run), so the
// light and the readout keep step with the windows however the frames fall; else it is counted
// from the frame the jump began.
export function reading(own, engine = {}, t = 0, drive = null) {
  const phase = engine.phase in WORDS ? engine.phase : 'docked';
  if (phase !== 'jump') own.jumpAt = null;
  else if ((own.jumpAt ?? null) === null) own.jumpAt = t;
  const seconds = drive?.seconds ?? SECONDS;
  const p = phase !== 'jump' ? 0 : Number.isFinite(engine.jump) ? clamp(engine.jump) : Math.min(1, (t - own.jumpAt) / seconds);
  const flight = clamp(engine.flight ?? 0);
  const moving = phase === 'jump' ? Math.floor(p * seconds * BEAT) : phase === 'lift' || phase === 'land' ? Math.round(flight * CELLS) : 0;
  return { phase, p, flight, word: word(phase), sky: phase === 'jump' ? shine(p, drive) : { amount: 0, color: LIGHT }, drive, key: `${phase}:${moving}` };
}

// Draw the readout on a screen: `pen` is the screen's canvas, x, y, w and h the part of it the
// ship gives the readout, and `now` what reading() gave (or { phase, p, flight } alone). `note`,
// if the ship has one, is a few words of its own by the caption or over the bar (COURSE: HOME). A part much
// wider than it is tall gets the word and the bar side by side; any other, the caption, the word
// and the bar one over the other.
export function readout(pen, x, y, w, h, now = {}, note = '') {
  const phase = now.phase in WORDS ? now.phase : 'docked';
  const ink = INK[phase];
  const jump = phase === 'jump' ? stage(clamp(now.p ?? 0), now.drive) : null;
  const strip = h < 0.42 * w;
  const pad = 0.07 * Math.min(w, h);
  pen.save();
  pen.beginPath();
  pen.rect(x, y, w, h);
  pen.clip();
  pen.globalAlpha = 1;
  pen.fillStyle = GROUND;
  pen.fillRect(x, y, w, h);

  // Through the jump: hyperspace behind the word. The lines run out from the middle, long as the
  // stars stretch and short dashes once they have gathered in; the flash whitens the whole face.
  if (jump) {
    const calm = 1 - 0.6 * jump.stall;
    pen.fillStyle = `rgba(52, 44, 150, ${(0.4 * jump.tunnel * calm).toFixed(3)})`;
    pen.fillRect(x, y, w, h);
    const [cx, cy] = [x + w / 2, y + h / 2];
    const reach = Math.hypot(w, h) / 2;
    pen.lineWidth = Math.max(1, Math.min(w, h) * 0.014);
    pen.lineCap = 'butt';
    for (let i = 0; i < 30; i += 1) {
      const a = hash(i * 3 + 501) * TAU;
      const run = (hash(i * 3 + 502) + (jump.travel / 700) * (0.5 + hash(i * 3 + 503))) % 1;
      const from = (0.1 + 0.9 * run) * reach;
      const long = (0.02 + (0.5 - 0.32 * jump.pull) * jump.stretch * (0.4 + 0.6 * hash(i * 7 + 504))) * reach;
      const light = (0.4 + 0.6 * hash(i * 5 + 505)) * (0.35 + 0.65 * jump.stretch) * calm;
      pen.strokeStyle = `rgba(${Math.round(LINE[0] * 255 + 60)}, ${Math.round(LINE[1] * 255 + 60)}, 255, ${light.toFixed(3)})`;
      pen.beginPath();
      pen.moveTo(cx + Math.cos(a) * from, cy + Math.sin(a) * from);
      pen.lineTo(cx + Math.cos(a) * (from + long), cy + Math.sin(a) * (from + long));
      pen.stroke();
    }
    if (jump.flash > 0.01) {
      const flash = Math.min(1, jump.flash);
      pen.fillStyle = `rgba(246, 244, 255, ${(0.42 * flash).toFixed(3)})`;
      pen.fillRect(x, y, w, h);
      const streak = pen.createLinearGradient(x, 0, x + w, 0);
      streak.addColorStop(0, 'rgba(138, 120, 255, 0)');
      streak.addColorStop(0.5, `rgba(190, 180, 255, ${(0.95 * flash).toFixed(3)})`);
      streak.addColorStop(1, 'rgba(138, 120, 255, 0)');
      pen.fillStyle = streak;
      const thick = Math.max(2, h * 0.035);
      pen.fillRect(x, cy - thick / 2, w, thick);
    }
  }

  // The bar: the power held in the drive. Empty on the berth; filling as the ship lifts; full
  // through the jump, a mark running along it as the jump runs; full and settling as it drops
  // out; a few cells standing by in orbit; emptying as the ship lands.
  const lit = phase === 'jump' || phase === 'drop' ? CELLS : phase === 'orbit' ? 3 : phase === 'docked' ? 0 : Math.round(clamp(now.flight ?? 0) * CELLS);
  const mark = jump ? Math.min(CELLS - 1, Math.floor(clamp(now.p ?? 0) * CELLS)) : -1;
  const bar = strip
    ? { x: x + w * 0.64, y: y + h * 0.36, w: w * 0.36 - pad, h: h * 0.28 }
    : { x: x + pad, y: y + h - pad - h * 0.1, w: w - 2 * pad, h: h * 0.1 };
  const cell = bar.w / CELLS;
  for (let i = 0; i < CELLS; i += 1) {
    pen.globalAlpha = i === mark ? 1 : i < lit ? (phase === 'drop' ? 0.5 : jump ? 0.55 * (1 - 0.6 * jump.stall) : 0.9) : 0.16;
    pen.fillStyle = i === mark ? '#FFFFFF' : i < lit ? ink : CAPTION;
    pen.fillRect(bar.x + i * cell, bar.y, Math.max(1, cell * 0.72), bar.h);
  }
  pen.globalAlpha = 1;

  // The word, and over it the caption and the ship's note. Through the jump the word stands on a
  // darker band of its own, so the lines and the flash behind never take it.
  const band = (top, tall, wide) => {
    if (!jump) return;
    pen.fillStyle = 'rgba(5, 6, 13, 0.5)';
    pen.fillRect(x, top, wide, tall);
  };
  if (strip) {
    const size = Math.round(h * 0.56);
    band(y, h, w * 0.64 - pad);
    text(pen, WORDS[phase], x + pad, y + h / 2, { font: fitFont(pen, WORDS[phase], w * 0.64 - 3 * pad, size, FACE, 700, 1), color: ink, base: 'middle', track: '1px' });
    if (note) text(pen, note, bar.x + bar.w, bar.y - h * 0.08, { font: fitFont(pen, note, bar.w, Math.max(8, Math.round(h * 0.2)), FACE, 700, 0), color: ink, align: 'right' });
  } else {
    const small = Math.max(8, Math.round(h * 0.12));
    const top = y + pad + small;
    text(pen, 'HYPERDRIVE', x + pad, top, { font: fitFont(pen, 'HYPERDRIVE', (w - 2 * pad) * (note ? 0.5 : 1), small, FACE, 600, 2), color: CAPTION, track: '2px' });
    if (note) text(pen, note, x + w - pad, top, { font: fitFont(pen, note, (w - 2 * pad) * 0.46, small, FACE, 700, 1), color: ink, align: 'right', track: '1px' });
    const size = Math.round(h * 0.36);
    const middle = (top + bar.y) / 2;
    band(middle - size * 0.6, size * 1.2, w);
    text(pen, WORDS[phase], x + w / 2, middle, { font: fitFont(pen, WORDS[phase], w - 2 * pad, size, FACE, 700, 2), color: ink, align: 'center', base: 'middle', track: '2px' });
  }
  pen.strokeStyle = ink;
  pen.globalAlpha = 0.4;
  pen.lineWidth = Math.max(1, Math.min(w, h) * 0.01);
  pen.strokeRect(x + pen.lineWidth / 2, y + pen.lineWidth / 2, w - pen.lineWidth, h - pen.lineWidth);
  pen.globalAlpha = 1;
  pen.restore();
}

///////////////
// The jump from outside
///////////////

// The jump as it is watched from outside, in the hangar's sortie (world/sorties.js): the same for
// every Star Wars ship with a hyperdrive. As it steadies past the hangar's mouth its drives flare
// to blue rings going white at the heart, each in a blue halo (frames 14 and 15 of the Naboo
// starship's board); as it streaks away a white four-pointed star blooms at its middle with a
// long violet streak across the view, and shrinks with it to a point (01:36:52). Coming back, the
// same flash marks the drop out of hyperspace, and the rings fade to the ship's own burn.
//
// jumpFlare builds it onto a hull, off, in the hull's coordinates: `engines` is each drive's
// mouth, [x, y, z, r], or [x, y, z, r, false] for a part of a slot or a band rather than a round
// mouth (the Falcon's band), which shows only its halo; `aft` the way the mouths face, [0, 0, -1]
// (astern) if not given; `centre` where the flash blooms, the middle of the drives if not given;
// `span` about the ship's length, metres. It returns the group, which lightJump lights.
const FLARES = new WeakMap();                       // a flare's group -> what lightJump changes
const AWAY = 0.001;                                 // the scale of a part of a flare that is out
export function jumpFlare(g, { engines, aft = [0, 0, -1], centre = null, span = 20 }) {
  const group = new THREE.Group();
  group.name = 'jump-flare';
  const back = new THREE.Vector3(...aft).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), back);
  const { ring: band, star, streak } = flashPictures();
  // Each part waits, shrunk to a point, at a mouth or the middle, so a flare that is out leaves
  // the hull's size as it was (world/ships/sizes.mjs, the tow); lit, it stands just clear of the
  // mouth (`out`), so the nozzle never hides it.
  const place = (part, at, out, role, size) => {
    part.position.set(...at);
    part.scale.setScalar(AWAY);
    Object.assign(part.userData, { jump: role, at, out: back.clone().multiplyScalar(out).toArray(), size });
  };
  for (const [x, y, z, r, round = true] of engines) {
    if (round) {
      // One square, the ring drawn on it, so a flare costs the hull two triangles a drive.
      const ring = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.2, r * 2.2), new THREE.MeshBasicMaterial({ map: band, color: RING.clone(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
      ring.quaternion.copy(turn);
      place(ring, [x, y, z], 0.06, 'ring', 1);
      group.add(ring);
    }
    const halo = glow(group, RING.clone(), 1, x, y, z, 0);
    halo.material.fog = false;
    place(halo, [x, y, z], 0.2, 'halo', r * 5);
  }
  const middle = centre ?? engines.reduce((sum, [x, y, z]) => sum.map((v, k) => v + [x, y, z][k] / engines.length), [0, 0, 0]);
  for (const [map, color, role] of [[star, FLASH, 'star'], [streak, STREAK, 'streak']]) {
    const sprite = flashSprite(map, color);
    place(sprite, middle, 0, role, span);
    group.add(sprite);
  }
  group.visible = false;
  g.add(group);
  return group;
}

// What a flare's group holds, found once by the names its parts carry, so a copy of a hull (its
// group cloned with it) is lit as well as the hull it was built on.
function flareOf(group) {
  if (!FLARES.has(group)) {
    const own = { rings: [], halos: [], star: null, streak: null, all: [] };
    for (const child of group.children) {
      const role = child.userData.jump;
      if (!role) continue;
      own.all.push(child);
      if (role === 'ring') own.rings.push(child);
      else if (role === 'halo') own.halos.push(child);
      else own[role] = child;
    }
    FLARES.set(group, own);
  }
  return FLARES.get(group);
}

// Light a flare (from jumpFlare) for what the sortie is doing: `state` and `progress` as
// world/sorties.js hands them to a ship's burn or hangar hook. Anything but charging, jumping and
// arriving puts it out.
export function lightJump(group, state, progress = 0) {
  if (!group) return;
  const p = clamp(progress);
  let drive = 0;
  let flash = 0;
  if (state === 'charging') drive = ease(0.05, 0.9, p);
  else if (state === 'jumping') {
    drive = 1;
    flash = bump(0, 0.14, 0.6, p);
  } else if (state === 'arriving') {
    drive = 1 - ease(0.65, 1, p);
    flash = bump(0.45, 0.72, 1, p);
  }
  const lit = drive > 0.002 || flash > 0.002;
  const own = flareOf(group);
  // Out, or lit: every part back at its mouth and shrunk away, or stood clear of it.
  if (lit !== group.visible) {
    for (const part of own.all) {
      const { at, out } = part.userData;
      part.position.set(...at);
      if (lit) part.position.add(new THREE.Vector3(...out));
      else part.scale.setScalar(AWAY);
    }
  }
  group.visible = lit;
  if (!lit) return;
  for (const ring of own.rings) {
    ring.material.color.copy(RING).lerp(HOT, 0.1 * drive + 0.5 * flash);
    ring.material.opacity = drive;
    ring.scale.setScalar(1);
  }
  for (const halo of own.halos) {
    halo.material.opacity = 0.9 * drive;
    halo.scale.setScalar(halo.userData.size * (0.55 + 0.6 * drive + 0.8 * flash));
  }
  if (own.star) {
    own.star.visible = flash > 0.002;
    own.star.material.opacity = flash;
    own.star.scale.setScalar(own.star.userData.size * (0.3 + 1.2 * flash));
  }
  if (own.streak) {
    own.streak.visible = flash > 0.002;
    own.streak.material.opacity = 0.9 * flash;
    own.streak.scale.set(own.streak.userData.size * (2 + 6 * flash), own.streak.userData.size * 0.18, 1);
  }
}
