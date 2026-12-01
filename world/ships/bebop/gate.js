// The gate jump, as seen through the Bebop's bridge glass: what lies outside the ship from the moment
// she makes for the hyperspace gate until she drops out at the far end (interior.flight, contract.md,
// "Flight"). As the series draws it (design.md, "The flight"; frames 41, 42, 43): a still field of
// stars, the gate lane marked out by long dotted lines of orange beacons, and far ahead the gate, an
// upright ring with a knobbly yellow rim held in a frame of long yellow girders, a white-violet swirl
// turning inside it. She closes on it, the beacons chasing in toward it faster and faster, and the
// swirl floods the glass in a white flash; then she is in the lane: black, the stars still faint
// behind, dense yellow streaks of light streaming past. At the far end the exit gate opens dead ahead
// as a white disc with the yellow streaks bursting out round it, the glass flashes once more, and she
// is out among the stars. Going out, the destination's planet is there ahead, lit from its star's
// side, swelling until it sits where her path round it will show it. Coming home she makes for the
// gate with the planet she leaves falling away under the glass, runs the same lane, and beyond the
// exit gate the ringed gas giant and the station stand ahead, its hangar mouth a warm glow that grows
// dead ahead; the last stretch home is seen from outside, the Bebop herself coming out of the gate's
// white disc toward the station (observe). The world's own things (the station, the hall's mouth,
// how a system's world is painted, how a hull is dressed as a flown one) come from the kit the
// engine hands create() as `home` (contract.md); with none (a bare create(), a rig stepping the
// film by hand) the planet is a plain blue world and the home end shows the mouth's glow alone.
//
// It is drawn in its own coordinates: the ship at the origin, her nose toward -z. Everything is
// carried along with the eye that looks at it. What it looks like depends on p alone: the stars and
// streaks are placed by a hash of their number, and each picture only sets a few numbers the shaders
// read.
import { THREE, canvasTex } from '../../../storyboard/rig.js';
import { build, burn } from './hull.js';

export const SECONDS = { out: 14, home: 14 };
const FILM = 10;                                                                              // the gate film's own length, seconds: the approach, the lane and the exit
const RING = { far: 1800, near: 80, outer: 58, inner: 53, segments: 32, deep: 4 };                   // the gate: how far ahead at first and at the brink, its ring
const TUBE = { r: 40, rings: 40, gap: 120, band: 4, sides: 24, panels: 8 };                          // gate space's tunnel, its faint banded rings and the panels round each
const LONG = TUBE.rings * TUBE.gap;                                                                  // how far the tunnel's rings reach ahead
const BEHIND = 30;                                                                                   // how far behind the eye a ring goes before it comes round again
const SLEEVE = { back: 300, long: LONG + 300 };                                                      // the tunnel's wall: how far it reaches behind the eye, and its length
const RUN = 3840;                                                                                    // how far the rings come over the passage
const STREAKS = 2600;                                                                                // the dense yellow streaks of the gate lane
const STARS = 1600;                                                                                  // the still field of stars
const SKY = 5000;                                                                                    // and how far off they are
const EXIT = { y: 0, from: 690, to: -90 };                                                           // the exit gate, still ahead at peak flash
const PLANET = { at: 3000, from: 0.012, to: 0.55, dip: 0.08 };                                       // the planet ahead: how far off it is drawn, its angular radius at first and last, its edge over the line ahead at the last (flight.dip)
const FACING = new THREE.Vector3(0, 0, 1);                                                           // a square's face, before it is turned to the eye
const SUN = new THREE.Vector3(0.62, 0.42, 0.66).normalize();                                         // the system's star, behind her and up to the right
const GIANT = { at: 2500, way: new THREE.Vector3(-0.62, 0.3, -1).normalize(), from: 0.1, to: 0.3 };  // the ringed gas giant beyond the exit gate, coming home
const STATION = { at: 600, y: -0.02, from: 0.012, to: 0.12 };                                        // the station's hangar mouth dead ahead: how far off it is drawn, and its angular half width at first and last
const RECESS = 24;                                                                                   // how deep the hall's mouth is set into its face, metres
// The hall's mouth when no kit is handed in (bowl.js's measures, for the glow alone).
const HALL_MOUTH = { mouth: { half: 30, low: 18, high: 48.5 }, z: -216, near: 40, half: 128, high: 50 };
const WATCH = 0.8;                                                                                   // from this p of the way home she is seen from outside
const LANE = { lines: 6, from: 40, to: 1750, every: 14, r: 150, dot: 1.6 };                          // the beacons' dotted lines: how many, from and to how far before the gate, a dot every `every`, how far out, a dot's size

// The gate's yellow girders; its rim's olive-yellow modules and their dark collars; the dark wires
// strung between the girders; the dark between the stars; and the lane's black, a touch warmer.
const COLOURS = { frame: '#D8C43A', rim: '#A89A38', plate: '#5E5628', wire: '#3A3A36', space: '#000306', gold: '#030200', pale: '#0A0803' };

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

// How far ahead the gate is at q, metres. Over the approach the ship closes on it so that it grows
// in the view at a steady rate (its size goes as one over the distance): from RING.far to RING.near
// by 0.30, where its ring stands at the edges of the view. Then she goes on at the pace she had
// reached, faster still, through it at about 0.314, the peak of the flash.
const BRINK = Math.log(RING.near / RING.far);
const PACE = -RING.near * BRINK * 1.6 / 0.22;
const PUSH = (RING.near - PACE * 0.014) / (0.014 * 0.014);
function closing(q) {
  if (q <= 0.3) return RING.far * Math.exp(BRINK * clamp((q - 0.08) / 0.22) ** 1.6);
  const s = q - 0.3;
  return RING.near - PACE * s - PUSH * s * s;
}

// Where the jump is at p (0 to 1). `approach`, how near the gate has grown (gone once it is passed);
// `entry`, how far ahead the gate is, metres; `chase`, how far round its lamps have run; `membrane`,
// how bright its swirl is; `flash`, how white the view is washed; `tunnel`, how much of gate space
// shows; `travel`, how far its rings and streaks have come; `roll`, how far it has rolled; `tint`, how
// far its gold has run toward pale yellow; `exit` and `out`, how far ahead the exit gate is and
// how much of it shows; `stars`, how much of the still field shows. `planet` and `arrive`, going out,
// how much the destination shows and how far it has swollen; `leave`, coming home, how far the
// planet left behind has fallen away; `station` and `dock`, coming home, how much the station shows
// and how far it has grown. `t` is the time into the film, seconds. The gate film runs the same
// seconds both ways; the two ways differ before it (home) and after it.
export const secondsOf = (outbound = true) => (outbound ? SECONDS.out : SECONDS.home);
export function stage(p, outbound = true) {
  const t = clamp(p) * secondsOf(outbound);
  const q = t / FILM;
  const k = clamp((q - 0.08) / 0.22);
  const approach = ease(0.08, 0.3, q) * (1 - ease(0.32, 0.36, q));
  const entry = closing(q);
  const chase = FILM * (0.05 * q + 0.3 * k * k * k);
  const membrane = ease(0.08, 0.28, q) * (1 - ease(0.315, 0.34, q));
  const burst = bump(0.8, 0.845, 0.868, q);
  const flash = 0.9 * bump(0.3, 0.316, 0.345, q) + 0.69 * bump(0.819, 0.845, 0.869, q);
  const tunnel = ease(0.31, 0.35, q) * (1 - ease(0.8, 0.845, q));
  const travel = RUN * clamp((q - 0.31) / 0.54);
  const roll = 0.2 * t;
  const tint = clamp((q - 0.34) / 0.48);
  const exit = EXIT.from + (EXIT.to - EXIT.from) * clamp((q - 0.8) / 0.073);
  const out = ease(0.78, 0.81, q) * (1 - ease(0.86, 0.88, q));
  const stars = clamp(1 - 0.7 * ease(0.3, 0.34, q) + 0.7 * ease(0.84, 0.88, q));
  const after = clamp((q - 0.87) / (secondsOf(outbound) / FILM - 0.87));
  const planet = outbound ? ease(0.86, 0.92, q) : 1 - ease(0.2, 0.3, q);
  const arrive = outbound ? after : 0;
  const leave = outbound ? 0 : ease(0, 0.3, q);
  const station = outbound ? 0 : ease(0.86, 0.94, q);
  const dock = outbound ? 0 : after;
  return { t, approach, entry, chase, membrane, flash, tunnel, travel, roll, tint, exit, out, burst, stars, planet, arrive, leave, station, dock, outbound };
}

// How the jump lights a room that looks out on it: how bright, and in what colour.
// Going out the planet's day side adds a little cool light at the end; coming home the hangar mouth
// a little warm light.
export function shine(p, outbound = true) {
  const { approach, tunnel, flash, burst, planet, arrive, station, dock } = stage(p, outbound);
  const world = outbound ? 0.12 * planet * arrive : 0.15 * station * dock * dock;
  return {
    amount: Math.min(1, 0.15 * approach + 0.45 * tunnel + flash + 0.4 * burst + world),
    color: flash > 0.08 ? '#FFE9AD' : world > 0.02 ? (outbound ? '#DCE6F2' : '#FFD9A6') : '#F2D36B',
    flash: Math.max(flash, burst),
  };
}

///////////////
// Shaders
///////////////

// The lane's beacons: orange, four runs of light chasing in along each line toward the gate, each
// lamp brightest as a run comes to it. Every lamp keeps a low glow so the lines stay dotted with
// orange points even far off.
const lampVertex = `
attribute float seat;
uniform float chase;
varying float vLit;
void main() {
  float d = fract(chase - seat * 4.0);
  vLit = 0.72 + 0.6 * pow(1.0 - d, 5.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const lampFragment = `
uniform float bright;
varying float vLit;
void main() {
  gl_FragColor = vec4(min(vec3(1.0), vec3(1.0, 0.42, 0.08) * vLit * bright), 1.0);
}`;

// The pocket inside the ring: a white-violet swirl turning in toward the middle, grey-violet lanes
// wound through it, opening to white at the heart (frame 42); `white` washes it all to the plain white
// disc of the exit (frame 43).
const membraneVertex = `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const membraneFragment = `
uniform float glow;
uniform float phase;
uniform float radius;
uniform float white;
varying vec2 vAt;
void main() {
  float r = length(vAt) / radius;
  float a = atan(vAt.y, vAt.x);
  float curve = a + 2.1 * r + 0.28 * sin(a * 3.0 - phase);
  float curl = 0.5 + 0.5 * sin(curve * 5.0 - phase * 2.1 + sin(r * 13.0 - a));
  float filaments = 0.5 + 0.5 * sin(curve * 11.0 - r * 24.0 + phase * 1.7);
  float cloud = 0.5 + 0.5 * sin(r * 19.0 + a * 2.0 - phase * 2.7);
  float heart = 1.0 - smoothstep(0.04, 0.63, r + 0.1 * sin(a * 3.0 + phase));
  float lip = smoothstep(0.83, 1.0, r);
  float lit = 0.33 * curl + 0.27 * filaments * cloud + 0.8 * heart + 0.22 * lip;
  vec3 colour = mix(vec3(0.22, 0.16, 0.43), vec3(1.04, 0.99, 1.12), clamp(lit, 0.0, 1.0));
  colour = mix(colour, vec3(1.6), white);
  gl_FragColor = vec4(colour * glow, 1.0);
}`;

// Gate space's banded rings, streaming toward the eye: each ring is one band of the one geometry,
// set along the line ahead by its slot and how far the passage has come, rolled, and faded in far
// off and out as it goes by behind the eye. Panels round each band show the roll.
const bandVertex = `
attribute float slot;
attribute float round_;
uniform float travel;
uniform float roll;
varying float vFade;
varying float vEdge;
varying float vRound;
void main() {
  float ahead = mod(slot * ${TUBE.gap.toFixed(1)} - travel, ${LONG.toFixed(1)});
  float c = cos(roll);
  float s = sin(roll);
  vec3 at = vec3(c * position.x - s * position.y, s * position.x + c * position.y, position.z - ahead + ${BEHIND.toFixed(1)});
  vFade = smoothstep(0.0, ${(BEHIND * 1.5).toFixed(1)}, ahead) * (1.0 - smoothstep(${(LONG * 0.65).toFixed(1)}, ${LONG.toFixed(1)}, ahead));
  vEdge = position.z / ${(TUBE.band / 2).toFixed(2)};
  vRound = round_;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
}`;
const bandFragment = `
uniform float tunnel;
uniform float tint;
varying float vFade;
varying float vEdge;
varying float vRound;
void main() {
  vec3 gold = vec3(0.55, 0.42, 0.06);
  vec3 pale = vec3(0.9, 0.82, 0.4);
  vec3 colour = mix(gold, pale, tint);
  float edge = abs(vEdge);
  float band = 1.0 - smoothstep(0.35, 1.0, edge);
  float seam = 1.0 - smoothstep(0.0, 0.08, abs(fract(vRound * ${TUBE.panels.toFixed(1)}) - 0.5) * 2.0 - 0.84);
  float panel = 0.55 + 0.45 * seam + 0.9 * (1.0 - smoothstep(0.0, 0.25, abs(edge - 0.55)));
  gl_FragColor = vec4(colour * band * panel * vFade * tunnel * 0.02, 1.0);
}`;

// The dense yellow streaks of the gate lane (frames 41, 43), streaming past at every distance from the
// line ahead, faster than the bands; seen down the line they burst out from the far end.
const streakVertex = `
attribute vec3 streak;
uniform float travel;
uniform float roll;
varying float vFade;
varying vec2 vStroke;
void main() {
  float local = step(0.68, fract(streak.z * 71.71));
  float depth = mix(${LONG.toFixed(1)}, 550.0, local);
  float ahead = mod(streak.z * depth - travel * 2.2, depth);
  float a = streak.x + roll;
  vec2 round_ = vec2(cos(a), sin(a)) * (8.0 + streak.y * ${(TUBE.r - 8.6).toFixed(1)});
  vec2 side = vec2(-sin(a), cos(a));
  vec3 at = vec3(round_ + side * position.x, position.z - ahead + ${BEHIND.toFixed(1)});
  vFade = (0.35 + 0.65 * fract(streak.z * 7.31)) * smoothstep(-15.0, 28.0, ahead) * (1.0 - smoothstep(depth * 0.6, depth, ahead));
  vStroke = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
}`;
const streakFragment = `
uniform float tunnel;
uniform float tint;
varying float vFade;
varying vec2 vStroke;
void main() {
  vec3 colour = mix(vec3(0.98, 0.86, 0.3), vec3(1.0, 0.96, 0.62), tint);
  float across = abs(vStroke.x * 2.0 - 1.0);
  float core = 1.0 - smoothstep(0.06, 0.47, across);
  float halo = 1.0 - smoothstep(0.1, 1.0, across);
  float taper = smoothstep(0.0, 0.21, vStroke.y) * (1.0 - smoothstep(0.7, 1.0, vStroke.y));
  gl_FragColor = vec4(colour * (0.34 * halo + core) * taper * vFade * tunnel, 1.0);
}`;

// The lane's wall itself: barely there, so the lane reads black between its streaks (frame 41), a fine grain of long lines running along it that rolls with the
// rings, its glow pulsing toward the eye, brightest near the eye and fading into the glow at the far
// end, and the same way back behind her. uv.x runs round it, uv.y from the end behind (0) to the far
// one ahead (1).
const wallVertex = `
varying vec2 vAt;
void main() {
  vAt = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const wallFragment = `
uniform float tunnel;
uniform float tint;
uniform float roll;
uniform float travel;
varying vec2 vAt;
void main() {
  float round_ = fract(vAt.x - roll / 6.2831853);
  float grain = 0.5 + 0.5 * sin(round_ * 6.2831853 * 36.0) * sin(round_ * 6.2831853 * 11.0 + 1.3);
  float ahead = vAt.y * ${SLEEVE.long.toFixed(1)} - ${SLEEVE.back.toFixed(1)};
  float pulse = 0.6 + 0.4 * sin((ahead + travel) / 25.0);
  float near = 1.0 - smoothstep(${(LONG * 0.1).toFixed(1)}, ${(LONG * 0.9).toFixed(1)}, abs(ahead));
  vec3 colour = mix(vec3(0.45, 0.34, 0.04), vec3(0.8, 0.7, 0.3), tint);
  gl_FragColor = vec4(colour * (0.004 + 0.01 * grain * pulse) * near * tunnel, 1.0);
}`;

// The pale glow at the lane's far end: soft, brightest in the middle, opening as the exit nears.
const glowVertex = `
varying vec2 vAt;
void main() {
  vAt = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const glowFragment = `
uniform float glow;
uniform float tint;
varying vec2 vAt;
void main() {
  float r = length(vAt);
  float lit = pow(max(0.0, 1.0 - r), 2.2);
  vec3 colour = mix(vec3(0.95, 0.85, 0.3), vec3(1.0, 0.97, 0.75), tint);
  gl_FragColor = vec4(colour * lit * glow, 1.0);
}`;

// Stagger the radial streaks in angle and range, with compact cores inside wider soft halos.
const exitFragment = `
uniform float burst;
uniform float phase;
varying vec2 vAt;
float noise(float n) { return fract(sin(n * 71.71 + 4.13) * 4375.17); }
float rays(float angle, float radius, float count, float speed, float seed) {
  float sector = angle * count;
  float index = mod(floor(sector), count);
  float width = 0.075 + 0.15 * noise(index + seed);
  float line = abs(fract(sector) - 0.5);
  float core = 1.0 - smoothstep(width * 0.28, width, line);
  float halo = exp(-pow(line / (width * 2.35), 2.0));
  float cells = radius * (6.0 + 5.0 * noise(index + seed + 27.0)) - phase * speed;
  float piece = fract(cells + noise(index + seed + 9.0));
  float length_ = 0.33 + 0.44 * noise(index + seed + floor(cells) * 17.0);
  float dash = smoothstep(0.01, 0.16, piece) * (1.0 - smoothstep(length_ - 0.12, length_, piece));
  return (core * 0.75 + halo * 0.51) * dash;
}
void main() {
  float r = length(vAt);
  float a = atan(vAt.y, vAt.x) / 6.2831853 + 0.5;
  float edge = smoothstep(0.18, 0.27, r) * (1.0 - smoothstep(0.73, 1.0, r));
  float streaks = rays(a, r, 146.0, 3.1, 1.0) + 0.65 * rays(a, r, 103.0, 4.6, 213.0);
  float bloom = exp(-max(0.0, r - 0.17) * 8.4) * (1.0 - smoothstep(0.64, 1.0, r));
  gl_FragColor = vec4(vec3(1.0, 0.76, 0.30) * (streaks * edge * 1.55 + bloom * 1.22) * burst, 1.0);
}`;

// A planet or the gas giant: a sphere lit from the system's star, banded in two colours across its
// latitudes, its night side dark and a thin haze at the lit limb.
// It is drawn on a square turned to face the eye, the sphere's face worked out over the disc inside
// it, so its edge is round however near it comes.
const worldVertex = `
varying vec2 vAt;
varying vec3 vRight;
varying vec3 vUp;
varying vec3 vOut;
void main() {
  vAt = uv * 2.0 - 1.0;
  vRight = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
  vUp = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
  vOut = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const worldFragment = `
uniform vec3 sun;
uniform vec3 light;
uniform sampler2D map;
uniform float mapped;
uniform vec3 pole;
uniform vec3 low;
uniform vec3 high;
uniform vec3 haze;
uniform float bands;
uniform float bright;
varying vec2 vAt;
varying vec3 vRight;
varying vec3 vUp;
varying vec3 vOut;
void main() {
  float r2 = dot(vAt, vAt);
  if (r2 > 1.0) discard;
  float facing = sqrt(1.0 - r2);
  vec3 n = normalize(vRight * vAt.x + vUp * vAt.y + vOut * facing);
  float day = smoothstep(-0.08, 0.35, dot(n, sun));
  float lat = dot(n, pole);
  vec3 east = normalize(cross(pole, vec3(0.0, 0.0, 1.0)) + vec3(0.001));
  float side = dot(n, east);
  float band = 0.5 + 0.5 * sin(lat * bands + 1.7 * sin(lat * 3.1 + side * 2.3));
  vec3 colour = mix(low, high, band);
  float lon = atan(side, dot(n, cross(pole, east)));
  vec2 at = vec2(lon / 6.2831853 + 0.5, asin(clamp(lat, -1.0, 1.0)) / 3.14159265 + 0.5);
  colour = mix(colour, texture2D(map, at).rgb, mapped);
  float rim = pow(1.0 - facing, 3.0);
  gl_FragColor = vec4((colour * (0.03 + 0.97 * day) + haze * rim * day) * light * bright, 1.0);
}`;

///////////////
// Making it
///////////////

// One geometry of many boxes, each [w, h, d, at, turn about z, colour], its faces shaded by a
// light from ahead and above (the scene has no lamps of its own); `seats` gives each box a number
// its shader reads.
function boxes(list, seats = null) {
  const position = [];
  const tint = [];
  const seat = [];
  const light = new THREE.Vector3(0.35, 0.6, 1).normalize();
  const n = new THREE.Vector3();
  const base = new THREE.Color();
  list.forEach(([w, h, d, at, turn, colour], i) => {
    base.set(colour);
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.rotateZ(turn);
    g.translate(...at);
    const p = g.attributes.position;
    const normal = g.attributes.normal;
    for (let k = 0; k < p.count; k += 1) {
      position.push(p.getX(k), p.getY(k), p.getZ(k));
      n.set(normal.getX(k), normal.getY(k), normal.getZ(k));
      const shade = 0.35 + 0.65 * Math.max(0, n.dot(light));
      tint.push(base.r * shade, base.g * shade, base.b * shade);
      if (seats) seat.push(seats[i]);
    }
    g.dispose();
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  if (seats) geometry.setAttribute('seat', new THREE.Float32BufferAttribute(seat, 1));
  return geometry;
}

// A straight girder from [ax, ay] to [bx, by] in the ring's plane, `z` before it, `thick` across, as a
// box turned about z.
function girder(parts, [ax, ay], [bx, by], z, thick, colour) {
  const long = Math.hypot(bx - ax, by - ay);
  parts.push([long, thick, thick, [(ax + bx) / 2, (ay + by) / 2, z], Math.atan2(by - ay, bx - ax), colour]);
}

function truss(parts, [ax, ay], [bx, by], depth, bays, thick) {
  const span = Math.hypot(bx - ax, by - ay);
  const nx = (ay - by) / span;
  const ny = (bx - ax) / span;
  const edge = (u, side) => [ax + u * (bx - ax) + side * depth * nx, ay + u * (by - ay) + side * depth * ny];
  for (const side of [-1, 1]) {
    girder(parts, edge(0, side), edge(1, side), 0, thick, COLOURS.frame);
    girder(parts, edge(0, side), edge(1, side), -thick * 2, thick, COLOURS.rim);
  }
  for (let i = 0; i <= bays; i += 1) {
    const u = i / bays;
    girder(parts, edge(u, -1), edge(u, 1), 0, thick * 0.65, COLOURS.rim);
    if (i < bays) {
      const side = i % 2 ? 1 : -1;
      girder(parts, edge(u, side), edge((i + 1) / bays, -side), 0, thick * 0.55, COLOURS.frame);
    }
  }
}

// The gate (frame 42): its ring of 32 olive-yellow rim modules between the inner and outer radius,
// two knobs on the face of each and a dark collar where each meets the next; and the long yellow
// girders that hold it: a heavy twin beam in from the left to its top, a pair of long tubes in from
// the left to its foot, and on the right a lighter diamond of twin rails from its top out to a point
// and back to its foot, dark wires strung between the left-hand girders.
function frameParts() {
  const mid = (RING.outer + RING.inner) / 2;
  const across = RING.outer - RING.inner;
  const step = (Math.PI * 2) / RING.segments;
  const parts = [];
  for (let i = 0; i < RING.segments; i += 1) {
    const a = i * step;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const wide = 2 * mid * Math.tan(step / 2) - 1.0;
    parts.push([wide, across, RING.deep, [c * mid, s * mid, 0], a + Math.PI / 2, COLOURS.rim]);
    for (const k of [-0.25, 0.25]) parts.push([wide * 0.32, across * 0.5, 1.4, [c * mid - s * k * wide, s * mid + c * k * wide, RING.deep / 2 + 0.7], a + Math.PI / 2, COLOURS.frame]);
    const j = a + step / 2;
    parts.push([1.2, across + 0.4, RING.deep + 1.0, [Math.cos(j) * mid, Math.sin(j) * mid, 0], j + Math.PI / 2, COLOURS.plate]);
  }
  const top = [0, RING.outer + 2];
  const foot = [0, -RING.outer - 2];
  const point = [RING.outer * 1.55, -RING.outer * 0.1];
  truss(parts, [-320, RING.outer + 18], [-4, top[1] + 3], 3.8, 18, 2.8);
  girder(parts, [-90, RING.outer + 13], [-60, RING.outer + 10], 0, 9, COLOURS.rim);
  truss(parts, [-320, -11], [-2, foot[1] - 1.5], 3.4, 16, 2.5);
  truss(parts, [2, top[1]], point, 2.0, 7, 1.4);
  truss(parts, point, [2, foot[1]], 2.0, 7, 1.4);
  girder(parts, [point[0] - 20, point[1] + 30], [point[0] + 18, point[1] + 52], 0, 0.8, COLOURS.frame);
  for (let i = 0; i < 6; i += 1) {
    const x = -300 + i * 48;
    const y0 = RING.outer + 18 - ((x + 320) / 316) * 13;
    const y1 = -8 - ((x + 320) / 318) * (RING.outer - 6);
    girder(parts, [x, y0], [x + 30, y1], 0, 0.35, COLOURS.wire);
  }
  return parts;
}

// The beacons of the gate lane (frame 42): LANE.lines dotted lines of small orange lamps, each running
// from far back along the approach in toward the gate, bowing gently out and round as it comes, a lamp
// every LANE.every; each lamp's number along its line for the chase.
function beaconParts() {
  const spots = [];
  const seats = [];
  const count = Math.floor((LANE.to - LANE.from) / LANE.every);
  for (let line = 0; line < LANE.lines; line += 1) {
    const a0 = (line / LANE.lines) * Math.PI * 2 + 0.35;
    const r0 = LANE.r * (0.8 + 0.4 * hash(line + 77));
    for (let i = 0; i <= count; i += 1) {
      const u = i / count;
      const z = LANE.from + (LANE.to - LANE.from) * u;
      const a = a0 + 0.5 * u * u;
      const r = r0 * (0.75 + 0.6 * u);
      spots.push([LANE.dot, LANE.dot, LANE.dot * 1.6, [Math.cos(a) * r, Math.sin(a) * r, z], a, '#FFFFFF']);
      seats.push(1 - u);
    }
  }
  return { spots, seats };
}

// A gate: its ring and girders, the beacons of its lane, the swirling pocket inside.
function gateRing(frame, lamps, membrane) {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(frame.geometry, frame.material));
  if (lamps) group.add(new THREE.Mesh(lamps.geometry, lamps.material));
  const skin = new THREE.Mesh(membrane.geometry, membrane.material);
  skin.renderOrder = 1;
  group.add(skin);
  for (const mesh of group.children) mesh.frustumCulled = false;
  return group;
}

// Gate space: 40 faint banded rings in one geometry, each band an open tube round the line ahead; each
// vertex knows its ring's slot and how far round it lies.
function bandGeometry() {
  const position = [];
  const slot = [];
  const round = [];
  const h = TUBE.band / 2;
  for (let s = 0; s < TUBE.rings; s += 1) {
    for (let k = 0; k < TUBE.sides; k += 1) {
      const [a0, a1] = [k, k + 1].map((i) => (i / TUBE.sides) * Math.PI * 2);
      const [x0, y0, x1, y1] = [Math.cos(a0) * TUBE.r, Math.sin(a0) * TUBE.r, Math.cos(a1) * TUBE.r, Math.sin(a1) * TUBE.r];
      position.push(x0, y0, -h, x1, y1, -h, x1, y1, h, x0, y0, -h, x1, y1, h, x0, y0, h);
      const [u0, u1] = [k / TUBE.sides, (k + 1) / TUBE.sides];
      round.push(u0, u1, u1, u0, u1, u0);
      for (let i = 0; i < 6; i += 1) slot.push(s);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('slot', new THREE.Float32BufferAttribute(slot, 1));
  geometry.setAttribute('round_', new THREE.Float32BufferAttribute(round, 1));
  return geometry;
}

// The streaks: a long thin quad each, placed round the wall by a hash of its number.
function streakGeometry() {
  const lines = [];
  const seeds = [];
  const uv = [];
  for (let i = 0; i < STREAKS; i += 1) {
    const seed = [hash(i * 3 + 1) * Math.PI * 2, Math.sqrt(hash(i * 3 + 2)), hash(i * 3 + 3)];
    const long = 60 + 260 * hash(i * 3 + 4);
    const w = 0.30 + 0.65 * hash(i * 3 + 5);
    lines.push(-w, 0, 0, w, 0, 0, w, 0, -long, -w, 0, 0, w, 0, -long, -w, 0, -long);
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    for (let k = 0; k < 6; k += 1) seeds.push(...seed);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  geometry.setAttribute('streak', new THREE.Float32BufferAttribute(seeds, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geometry;
}

// The still field of stars all round, each a point a pixel or two across.
function starField() {
  const spread = new Float32Array(STARS * 3);
  const shades = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i += 1) {
    const u = 2 * hash(i * 3 + 9001) - 1;
    const a = hash(i * 3 + 9002) * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    spread.set([r * Math.cos(a) * SKY, r * Math.sin(a) * SKY, u * SKY], i * 3);
    const k = 0.3 + 0.7 * hash(i * 3 + 9003) ** 2;
    shades.set([k * 0.92, k * 0.96, k], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  return geometry;
}

// A shader drawn additively on top of what is behind it, its depth not kept.
const glowing = (uniforms, vertexShader, fragmentShader) => new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  toneMapped: false,
});

// The planet's look from the system she flies to or from (systems.js, as cosmos.js paints it): a gas
// world's clouds in its own hue, a solid one's painted map; its air, and the light of the system's
// first star. Without a system, a blue banded world in white light.
const hsl = (h, s, l) => new THREE.Color().setHSL((((h % 360) + 360) % 360) / 360, s, l);
const GAS = new Set(['banded', 'storm', 'haze']);
const AIR_HUE = { ocean: 205, garden: 200, lava: 20 };
function lookOf(system, paintWorld) {
  const body = system?.planet;
  const light = new THREE.Color(system?.suns?.[0]?.color ?? '#FFFFFF');
  const top = Math.max(light.r, light.g, light.b, 1e-3);
  light.multiplyScalar(1 / top);
  if (!body) return { low: new THREE.Color('#3B5A78'), high: new THREE.Color('#A9B7A0'), haze: new THREE.Color('#9CC4FF'), light, map: null };
  const haze = hsl(AIR_HUE[body.kind] ?? body.hue, 0.8, 0.68);
  if (GAS.has(body.kind)) return { low: hsl(body.hue + 15, 0.42, 0.38), high: hsl(body.hue - 12, 0.3, 0.72), haze, light, map: null };
  const map = paintWorld ? canvasTex(512, 256, (g, w, h) => paintWorld(g, w, h, body)) : null;
  return { low: hsl(body.hue, 0.4, 0.3), high: hsl(body.hue, 0.3, 0.6), haze, light, map };
}

export function create({ outbound = true, system = null, home: kit = null } = {}) {
  const seconds = secondsOf(outbound);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLOURS.space);
  const carried = new THREE.Group();
  scene.add(carried);

  // The gate, and the exit gate made of the same pieces; each has its own membrane.
  const frame = { geometry: boxes(frameParts()), material: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) };
  const { spots, seats } = beaconParts();
  const lamps = {
    geometry: boxes(spots, seats),
    material: new THREE.ShaderMaterial({ uniforms: { chase: { value: 0 }, bright: { value: 1 } }, vertexShader: lampVertex, fragmentShader: lampFragment, toneMapped: false }),
  };
  const disc = new THREE.CircleGeometry(RING.inner + 0.5, 64);
  const sheen = () => glowing({ glow: { value: 0 }, phase: { value: 0 }, radius: { value: RING.inner }, white: { value: 0 } }, membraneVertex, membraneFragment);
  const entrySheen = sheen();
  const exitSheen = sheen();
  const entry = gateRing(frame, lamps, { geometry: disc, material: entrySheen });
  const exit = gateRing(frame, null, { geometry: disc, material: exitSheen });
  carried.add(entry, exit);

  // Gate space: its rings, the streaks on its wall and the glow at its far end.
  const tube = { travel: { value: 0 }, roll: { value: 0 }, tunnel: { value: 0 }, tint: { value: 0 } };
  const ringGeometry = bandGeometry();
  const bandMaterial = glowing(tube, bandVertex, bandFragment);
  const bands = new THREE.Mesh(ringGeometry, bandMaterial);
  const lineGeometry = streakGeometry();
  const streakMaterial = glowing(tube, streakVertex, streakFragment);
  const streaks = new THREE.Mesh(lineGeometry, streakMaterial);
  const sleeve = new THREE.CylinderGeometry(TUBE.r + 1.5, TUBE.r + 1.5, SLEEVE.long, TUBE.sides, 1, true);
  sleeve.rotateX(-Math.PI / 2);
  sleeve.translate(0, 0, SLEEVE.back - SLEEVE.long / 2);
  const wallMaterial = glowing(tube, wallVertex, wallFragment);
  wallMaterial.side = THREE.BackSide;
  const wall = new THREE.Mesh(sleeve, wallMaterial);
  const glowMaterial = glowing({ glow: { value: 0 }, tint: { value: 0 } }, glowVertex, glowFragment);
  const end = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMaterial);
  end.position.z = -LONG * 0.62;
  for (const mesh of [wall, bands, streaks, end]) {
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    carried.add(mesh);
  }

  const burstMaterial = glowing({ burst: { value: 0 }, phase: { value: 0 } }, glowVertex, exitFragment);
  const burst = new THREE.Mesh(end.geometry, burstMaterial);
  burst.scale.set(590, 590, 1);
  burst.frustumCulled = false;
  burst.renderOrder = 3;
  carried.add(burst);

  // The still stars, behind everything else.
  const field = starField();
  const still = new THREE.Points(field, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 1, depthWrite: false, toneMapped: false }));
  still.frustumCulled = false;
  still.renderOrder = -1;
  carried.add(still);

  // The flash: a shell round the eye, washed warm white.
  const wash = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 12), new THREE.MeshBasicMaterial({ color: '#FFF6D2', transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false }));
  wash.renderOrder = 10;
  wash.frustumCulled = false;
  carried.add(wash);

  // Beyond the gates: the planet (the destination going out, the one left behind coming home); the
  // ringed gas giant and the station, coming home. The planet and the giant are drawn at a fixed
  // distance and scaled to the size they show, so they stay inside the far plane.
  const beyond = new THREE.Group();
  carried.add(beyond);
  const ball = new THREE.PlaneGeometry(2, 2);
  const globe = ({ low, high, haze, light, map }, bands, pole) => new THREE.ShaderMaterial({
    uniforms: { sun: { value: SUN.clone() }, light: { value: light }, map: { value: map }, mapped: { value: map ? 1 : 0 }, pole: { value: new THREE.Vector3(...pole).normalize() }, low: { value: low }, high: { value: high }, haze: { value: haze }, bands: { value: bands }, bright: { value: 1 } },
    vertexShader: worldVertex,
    fragmentShader: worldFragment,
    toneMapped: false,
  });
  const world = lookOf(system, kit?.paintWorld);
  const planetMaterial = globe(world, 9, [0.2, 1, 0.3]);
  const planet = new THREE.Mesh(ball, planetMaterial);
  const giantMaterial = globe({ low: new THREE.Color('#5E7A98'), high: new THREE.Color('#C8D8E8'), haze: new THREE.Color('#BFD8F0'), light: new THREE.Color('#FFFFFF'), map: null }, 22, [-0.25, 1, 0.35]);
  const giant = new THREE.Mesh(ball, giantMaterial);
  const hoop = new THREE.RingGeometry(1.35, 2.3, 64, 1);
  const hoopMaterial = new THREE.MeshBasicMaterial({ color: '#CFE9E4', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const rings = new THREE.Mesh(hoop, hoopMaterial);
  rings.rotation.set(-Math.PI / 2 + 0.35, 0, 0.25);

  // The station (station.js) round the hangar's hall, whose mouth (bowl.js) faces her: the hall's
  // shell, the warm glow of the mouth, and the station built round it once its module has come.
  // In the station's own metres, turned so the mouth faces +z.
  // The home end, in the station's own metres and turned so the hall's mouth faces her: the hall's
  // shell with the mouth recessed into its face, a dark frame round it, the recess's floor, walls and
  // roof lit warm from the glow deep in it, and the station (station.js, from the kit) built round it.
  // Lit by the home sun.
  const home = new THREE.Group();
  home.rotation.y = Math.PI;
  home.visible = false;
  beyond.add(planet, giant, rings, home);
  const hall = kit?.hall ?? HALL_MOUTH;
  const mouthY = (hall.mouth.low + hall.mouth.high) / 2;
  const made = [];
  const mouthMaterial = new THREE.MeshBasicMaterial({ color: '#FFD9A6', transparent: true, side: THREE.DoubleSide, toneMapped: false });
  const opening = new THREE.PlaneGeometry(hall.mouth.half * 2, hall.mouth.high - hall.mouth.low);
  const mouth = new THREE.Mesh(opening, mouthMaterial);
  mouth.position.set(0, mouthY, hall.z + (kit ? RECESS - 0.2 : -0.5));
  const haloMaterial = glowing({ glow: { value: 0 }, tint: { value: 0.2 } }, glowVertex, glowFragment);
  const halo = new THREE.Mesh(end.geometry, haloMaterial);
  halo.scale.set(hall.mouth.half * 5, (hall.mouth.high - hall.mouth.low) * 4, 1);
  halo.position.set(0, mouthY, hall.z - 1);
  home.add(mouth, halo);
  made.push(opening);
  let station = null;
  if (kit && !outbound) {
    const shellMaterial = new THREE.MeshStandardMaterial({ color: '#4A505A', roughness: 0.6, metalness: 0.6 });
    const frameMaterial = new THREE.MeshStandardMaterial({ color: '#1C1E22', roughness: 0.8, metalness: 0.3 });
    made.push(shellMaterial, frameMaterial);
    const block = (material, [x0, x1], [y0, y1], [z0, z1]) => {
      const geometry = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
      geometry.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      made.push(geometry);
      home.add(new THREE.Mesh(geometry, material));
    };
    const { half: m, low, high } = hall.mouth;
    const face = [hall.z, hall.z + RECESS];
    block(shellMaterial, [-hall.half, hall.half], [0, hall.high], [hall.z + RECESS, hall.near]);
    block(shellMaterial, [-hall.half, -m], [0, hall.high], face);
    block(shellMaterial, [m, hall.half], [0, hall.high], face);
    block(shellMaterial, [-m, m], [0, low], face);
    block(shellMaterial, [-m, m], [high, hall.high], face);
    const lip = [hall.z - 1.5, hall.z + 0.5];
    block(frameMaterial, [-m - 2.5, -m], [low - 2.5, high + 1], lip);
    block(frameMaterial, [m, m + 2.5], [low - 2.5, high + 1], lip);
    block(frameMaterial, [-m, m], [low - 2.5, low], lip);
    block(frameMaterial, [-m, m], [high, high + 1], lip);
    // The recess: floor, walls and roof, dark at the lip and warm toward the glow.
    const position = [];
    const colour = [];
    const dim = new THREE.Color('#1E1A16');
    const warm = new THREE.Color('#B88A58');
    const quad = (a, b, c, d) => {
      for (const [x, y, z] of [a, b, c, a, c, d]) {
        position.push(x, y, z);
        const k = (z - hall.z) / RECESS;
        colour.push(...dim.clone().lerp(warm, k * k).toArray());
      }
    };
    const [z0, z1] = face;
    quad([-m, low, z0], [m, low, z0], [m, low, z1], [-m, low, z1]);
    quad([-m, high, z0], [-m, high, z1], [m, high, z1], [m, high, z0]);
    quad([-m, low, z0], [-m, low, z1], [-m, high, z1], [-m, high, z0]);
    quad([m, low, z0], [m, high, z0], [m, high, z1], [m, low, z1]);
    const recessGeometry = new THREE.BufferGeometry();
    recessGeometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    recessGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
    const recessMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false });
    made.push(recessGeometry, recessMaterial);
    home.add(new THREE.Mesh(recessGeometry, recessMaterial));
    const homeSun = new THREE.DirectionalLight('#FFF4E0', 2.4);
    homeSun.position.set(-SUN.x, SUN.y, -SUN.z).multiplyScalar(1000);
    const homeSky = new THREE.HemisphereLight('#C8D2E0', '#1A1E24', 0.7);
    home.add(homeSun, homeSky);
    station = kit.buildStation(home);
  }
  let gone = false;

  // The Bebop herself, for the last stretch home seen from outside: built when it is first asked
  // for, flown as the engine flies her (gear up, nothing of the berth: the kit's fly(); without a
  // kit, what her hull marks as standing on the ground is hidden), the port rail up and the masts
  // down, with lights of her own (the rest of the scene draws itself unlit).
  let arrival = null;
  const own = new THREE.Vector3();
  function arrive() {
    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);
    const parts = build(body) ?? {};
    group.userData = { hull: body, parts };
    parts.poseGear?.(0);
    const box = new THREE.Box3().setFromObject(group);
    const long = Math.max(1, box.max.z - box.min.z);
    group.rotation.y = Math.PI;
    const sky = new THREE.HemisphereLight('#C8D2E0', '#1A1E24', 1.2);
    const key = new THREE.DirectionalLight('#FFF2DC', 2.2);
    key.position.copy(SUN).multiplyScalar(100);
    scene.add(group, sky, key);
    arrival = { group, parts, long, lights: [sky, key] };
    return arrival;
  }
  function underway({ group, parts }) {
    if (kit) kit.fly(group);
    else group.traverse((child) => { if (child.userData.ground) child.visible = false; });
    if (parts.portRail) parts.portRail.visible = true;
    if (parts.masts) parts.masts.visible = false;
  }

  const at = new THREE.Vector3();
  const look = new THREE.Vector3();
  const space = new THREE.Color(COLOURS.space);
  const gold = new THREE.Color(COLOURS.gold);
  const pale = new THREE.Color(COLOURS.pale);
  const gateSpace = new THREE.Color();
  function draw(p, camera, way = outbound) {
    const now = stage(p, way);
    if (arrival) arrival.group.visible = false;
    if (camera) carried.position.copy(at.setFromMatrixPosition(camera.matrixWorld));
    else carried.position.set(0, 0, 0);
    entry.position.set(0, 0, -now.entry);
    entry.visible = now.entry > -200;
    exit.position.set(0, EXIT.y, -now.exit);
    const flare = 1 + 0.27 * now.burst;
    exit.scale.set(flare, flare, 1);
    exit.visible = now.out > 0.001;
    lamps.material.uniforms.chase.value = now.chase;
    entrySheen.uniforms.glow.value = now.membrane;
    entrySheen.uniforms.phase.value = now.t;
    exitSheen.uniforms.glow.value = 1.2 * now.out;
    exitSheen.uniforms.white.value = 1;
    exitSheen.uniforms.phase.value = now.t;
    tube.travel.value = now.travel;
    tube.roll.value = now.roll;
    tube.tunnel.value = now.tunnel;
    tube.tint.value = now.tint;
    bands.visible = now.tunnel > 0.001;
    streaks.visible = bands.visible;
    wall.visible = bands.visible;
    scene.background.copy(space).lerp(gateSpace.copy(gold).lerp(pale, now.tint), now.tunnel);
    const open = 260 + 420 * now.tint * now.tint;
    end.scale.set(open, open, 1);
    glowMaterial.uniforms.glow.value = (0.25 + 0.35 * now.tint) * now.tunnel;
    glowMaterial.uniforms.tint.value = now.tint;
    end.visible = bands.visible;
    burst.visible = now.burst > 0.001 && now.exit > 1;
    burst.position.set(0, EXIT.y, -now.exit + 0.1);
    burstMaterial.uniforms.burst.value = now.burst;
    burstMaterial.uniforms.phase.value = now.t;
    still.material.opacity = now.stars;
    still.visible = now.stars > 0.001;
    wash.material.opacity = now.flash * (1 - 0.62 * now.burst);
    wash.visible = now.flash > 0.001;
    // Beyond the gates.
    beyond.visible = now.planet > 0.001 || now.station > 0.001;
    planet.visible = now.planet > 0.001;
    if (planet.visible) {
      // Going out: dead ahead and swelling, its edge kept PLANET.dip over the line ahead, so at the
      // last it sits where her path round it shows it. Coming home: under the glass, falling away.
      const size = way ? PLANET.from * (PLANET.to / PLANET.from) ** ease(0, 1, now.arrive) : PLANET.to;
      const down = way ? PLANET.dip - size : PLANET.dip - size - 0.35 * now.leave;
      look.set(0, Math.sin(down), -Math.cos(down)).multiplyScalar(PLANET.at);
      planet.position.copy(look);
      planet.quaternion.setFromUnitVectors(FACING, look.normalize().negate());
      planet.scale.setScalar(PLANET.at * Math.tan(size));
      planetMaterial.uniforms.bright.value = now.planet;
    }
    giant.visible = now.station > 0.001;
    rings.visible = giant.visible;
    home.visible = giant.visible;
    if (giant.visible) {
      const grow = ease(0, 1, now.dock);
      const size = GIANT.from + (GIANT.to - GIANT.from) * grow;
      giant.position.copy(GIANT.way).multiplyScalar(GIANT.at);
      giant.quaternion.setFromUnitVectors(FACING, look.copy(GIANT.way).negate());
      giant.scale.setScalar(GIANT.at * Math.tan(size));
      rings.position.copy(giant.position);
      rings.scale.copy(giant.scale);
      rings.visible = true;
      giantMaterial.uniforms.bright.value = now.station;
      hoopMaterial.opacity = 0.55 * now.station;
      const half = STATION.from * (STATION.to / STATION.from) ** grow;
      const k = (STATION.at * Math.tan(half)) / hall.mouth.half;
      home.scale.setScalar(k);
      home.position.set(0, STATION.y * STATION.at - k * mouthY, -STATION.at + k * hall.z);
      station?.tick(now.t);
      mouthMaterial.opacity = now.station * (0.5 + 0.5 * grow);
      haloMaterial.uniforms.glow.value = now.station * (0.9 + 1.6 * grow);
    }
  }

  return {
    scene,
    seconds,
    depth: { near: 0.1, far: SKY * 1.2 },
    // p runs 0 to 1 through the jump. Only numbers are set here; the shaders draw the rest.
    frame: draw,
    // The last stretch home, from outside: the camera stands off her starboard bow as she comes out
    // of the exit gate's white disc, and turns with her as she passes toward the station.
    observe(p, camera) {
      if (outbound || p < WATCH || !camera) return false;
      const { group, parts, long } = arrival ?? arrive();
      underway(arrival);
      const u = clamp((p - WATCH) / (1 - WATCH));
      const gateAt = -long * 1.2;
      own.set(0, 0, gateAt - long * (0.4 + 7 * u * (0.7 + 0.3 * u)));
      group.position.copy(own);
      camera.position.set(long * 1.6, long * 0.45, gateAt - long * 4.2);
      camera.up.set(0, 1, 0);
      camera.lookAt(own.x, own.y, own.z + long * 0.3);
      camera.far = SKY * 1.2;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      draw(p, camera, false);
      group.visible = true;
      // The exit gate stands where she came out of it, its disc still white behind her.
      exit.position.set(0, 0, gateAt).sub(carried.position);
      exit.scale.set(1, 1, 1);
      exit.visible = u < 0.85;
      exitSheen.uniforms.glow.value = 1.1 * (1 - ease(0.5, 0.85, u));
      burst.visible = false;
      wash.visible = false;
      burn(parts, 0.85 - 0.35 * u);
      return true;
    },
    dispose() {
      frame.geometry.dispose();
      frame.material.dispose();
      lamps.geometry.dispose();
      lamps.material.dispose();
      disc.dispose();
      entrySheen.dispose();
      exitSheen.dispose();
      ringGeometry.dispose();
      bandMaterial.dispose();
      lineGeometry.dispose();
      sleeve.dispose();
      wallMaterial.dispose();
      streakMaterial.dispose();
      end.geometry.dispose();
      burstMaterial.dispose();
      glowMaterial.dispose();
      field.dispose();
      still.material.dispose();
      wash.geometry.dispose();
      wash.material.dispose();
      ball.dispose();
      planetMaterial.dispose();
      giantMaterial.dispose();
      hoop.dispose();
      hoopMaterial.dispose();
      gone = true;
      for (const thing of made) thing.dispose();
      world.map?.dispose();
      if (station) {
        station.group.traverse((child) => {
          child.geometry?.dispose();
          for (const material of [child.material ?? []].flat()) {
            material.map?.dispose();
            material.dispose();
          }
        });
        station = null;
      }
      mouthMaterial.dispose();
      haloMaterial.dispose();
      if (arrival) {
        scene.remove(arrival.group, ...arrival.lights);
        arrival.group.traverse((child) => {
          child.geometry?.dispose();
          for (const material of [child.material ?? []].flat()) material.dispose();
        });
        arrival = null;
      }
    },
    // What observe has built, for checking: the Bebop's hull while it stands in the scene.
    get arrival() {
      return arrival?.group ?? null;
    },
  };
}
