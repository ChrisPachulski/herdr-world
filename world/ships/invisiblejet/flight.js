// The Invisible Jet's flight out of the museum, as seen through its canopy: what lies outside the
// jet from the moment it leaves the hangar until it climbs out over the planet, or back at the
// station (interior.flight, contract.md, "Flying from inside"). It follows Wonder Woman 1984's
// one flight (frames 29, 24, 35, 37, 39, 17): the take-off roll down a runway between streaming
// edge lamps, the night climb low over the city with the July 4 fireworks bursting all round and
// above the canopy and the Monument ahead and then off to the left, and the climb up through the
// cloud deck, its underside lit red, magenta and blue by the fireworks below, into the dark and
// the stars above it, where the system's planet takes over. Coming home it flies the same route
// the other way: down out of the stars, through the cloud, over the city and onto the runway.
//
// It is drawn in its own coordinates: the jet at the origin, its nose toward -z. Everything is
// carried along with the eye that looks at it; the world (runway, city, Monument, fireworks,
// cloud) moves past the jet by how far it has flown. What it looks like depends on p alone: city
// lights, stars and fireworks are placed by a hash of their number, and each picture sets only a
// few numbers.
import { THREE, glow, canvasTex } from '../../../storyboard/rig.js';

export const SECONDS = { out: 10.0, home: 7.0 };
const SPEED = 300;                                  // the top speed, m/s
const RAMP = 0.15;                                  // the share of the flight spent speeding up, and slowing down
const ROLL = 0.3;                                   // how far the jet rolls into its turn over the city, in radians
const SKY = 5000;                                   // the sky dome's and the stars' shell
const STARS = 1800;
// The jet's height over the ground at each share of the route outbound, [q, metres]: the roll,
// lift-off, low over the city through the fireworks, up to the cloud deck, slowly through it, and
// on up above it.
const ALT = [[0, 3], [0.12, 3], [0.42, 200], [0.58, 800], [0.8, 1030], [1, 1900]];
const CLOUD = { base: 860, top: 980, size: 9000 };  // the deck the jet climbs through
const RUNWAY = { long: 1100, half: 23, lamps: 30 }; // its length from the start, its half-width, lamps every this many metres
const GROUND = { x: 6000, z: 7000 };                // the city's ground plane, across and along the route
const MONUMENT = { x: 350, along: 1150, tall: 152, base: 16.8, top: 10.5, cap: 17 };
const MALL = { x: 350, from: 700, to: 2900, half: 55 };
// The fireworks: how many bursts, the sparks in each, and how long each lasts, in seconds.
const BURST = { count: 64, sparks: 160, life: 2.8, trail: [0, 0.05, 0.1, 0.15, 0.2] };   // each spark drawn again behind itself, a streak
const COLOURS = ['#FF3B3B', '#E040FB', '#5C7CFF', '#FFD166', '#F4F4FF', '#B04BFF', '#FF6FB5', '#3BD1FF'];

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
// A fixed scatter: the same number every time for the same i.
const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// How far the jet has come at p, in metres, over a flight of `seconds`: speeding up evenly over
// the first RAMP of it, flat out, and slowing evenly over the last.
export function travelled(p, seconds) {
  const v = SPEED * seconds;
  const q = clamp(p);
  if (q < RAMP) return (v * q * q) / (2 * RAMP);
  if (q <= 1 - RAMP) return v * (RAMP / 2 + q - RAMP);
  const end = v * (1 - RAMP);
  return end - (v * (1 - q) * (1 - q)) / (2 * RAMP);
}

// The jet's roll at p, in radians: into the turn over the city and out again, level at both ends.
export function bank(p) {
  const q = clamp(p);
  return ROLL * 16 * q * q * (1 - q) * (1 - q);
}

// The jet's height over the ground at q, a share of the route from the runway outward.
function height(q) {
  const k = clamp(q);
  let i = 0;
  while (i < ALT.length - 2 && k > ALT[i + 1][0]) i += 1;
  const [[q0, a0], [q1, a1]] = [ALT[i], ALT[i + 1]];
  return a0 + (a1 - a0) * ease(q0, q1, k);
}

// Where the jet is at p: how far along the route from the runway's start, and how high. Going out
// it flies the route from the runway; coming home it flies it back from the end to the runway.
export function route(p, outbound = true) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const done = travelled(1, seconds);
  const q = clamp(p);
  const along = outbound ? travelled(q, seconds) : done - travelled(q, seconds);
  return { along, alt: height(along / done), done, seconds };
}

// The fireworks of one flight: each burst's middle in the world (x across, y up, z = -along), the
// time it bursts, its reach, its colour. Each is set where the jet will be near it: a little
// ahead of the jet and off to one side, over it, or below the cloud deck, timed to burst as the
// jet comes up to it. The same every time for the same direction.
const schedules = {};
function schedule(outbound) {
  const key = outbound ? 'out' : 'home';
  if (schedules[key]) return schedules[key];
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const bursts = [];
  for (let i = 0; i < BURST.count; i += 1) {
    const h = (k) => hash(i * 7 + k + (outbound ? 0 : 500));
    // When it bursts: spread over the city and the climb, a few after the jet is above the cloud.
    const t0 = seconds * (0.1 + 0.78 * ((i + h(1)) / BURST.count));
    const at = route(t0 / seconds, outbound);
    const ahead = 120 + 260 * h(2);
    const along = outbound ? at.along + ahead : at.along - ahead;
    const over = h(3) < 0.6;                        // most right over the canopy, as the film's
    const x = over ? (h(4) - 0.5) * 220 : (h(4) < 0.5 ? -1 : 1) * (140 + 420 * h(5));
    const low = at.alt > CLOUD.top;
    const y = low ? CLOUD.base - 80 - 160 * h(6) : Math.max(140, at.alt + (over ? 110 + 200 * h(6) : -60 + 260 * h(6)));
    bursts.push({ at: [x, Math.min(y, CLOUD.base - 40), -along], t0, reach: 130 + 120 * h(7), color: COLOURS[Math.floor(h(8) * COLOURS.length)], under: low });
  }
  schedules[key] = bursts;
  return bursts;
}

// The fireworks' light on what is near them at p: the jet's cockpit and the cloud deck. A burst
// is brightest as it opens and dims as it falls, and lights less the further it is from the jet.
const WASH = new THREE.Color();
const SPARK = new THREE.Color();
function wash(p, outbound) {
  const { along, alt, seconds } = route(p, outbound);
  const t = clamp(p) * seconds;
  WASH.setRGB(0, 0, 0);
  let sum = 0;
  for (const burst of schedule(outbound)) {
    const age = t - burst.t0;
    if (age < 0 || age > BURST.life) continue;
    const [x, y, z] = burst.at;
    const far = Math.hypot(x, y - alt, z + along);
    const k = (1 - age / BURST.life) ** 2 * (1 + 2 * Math.exp(-age * 6)) / (1 + (far / 300) ** 2);
    WASH.add(SPARK.set(burst.color).multiplyScalar(k));
    sum += k;
  }
  return { color: sum > 0 ? WASH.clone().multiplyScalar(1 / sum) : new THREE.Color('#FFB46A'), amount: sum };
}

// How the flight lights a room that looks out on it: the runway's sodium glow, then the colour of
// whichever fireworks are bursting near the jet, washing through the canopy as they flash.
export function shine(p, outbound = true) {
  const { amount, color } = wash(p, outbound);
  const { alt } = route(p, outbound);
  const low = alt < 20 ? 0.12 : 0.06;
  return { amount: Math.min(0.55, low + 0.3 * amount), color: `#${color.getHexString()}` };
}

// The city at night, seen from above: dark ground, the street grid and DC's diagonal avenues in a
// dim sodium glow, lights along them, the Mall dark down the middle with the reflecting pool at
// the Monument's foot, and the airport's runway dark at the near end. The picture is kept for the
// next flight.
let painted = null;
function cityFace(pen, w, h) {
  const image = pen.createImageData?.(w, h);
  if (!image?.data) return;                         // a canvas that draws nothing, as the check has
  if (painted?.length === image.data.length) {
    image.data.set(painted);
    pen.putImageData(image, 0, 0);
    return;
  }
  const toX = (x) => ((x + GROUND.x / 2) / GROUND.x) * w;
  const toY = (along) => ((GROUND.z - 1000 - along) / GROUND.z) * h;  // the plane runs from along -1000 to GROUND.z - 1000
  pen.fillStyle = '#05070B';
  pen.fillRect(0, 0, w, h);
  // The streets, a grid every 90 m and the diagonal avenues, over the whole plane; the airport is
  // drawn dark over them last.
  const start = h;
  pen.strokeStyle = 'rgba(255, 168, 82, 0.16)';
  pen.lineWidth = 1.2;
  pen.beginPath();
  const step = (90 / GROUND.x) * w;
  for (let x = 0; x < w; x += step) {
    pen.moveTo(x, 0);
    pen.lineTo(x, start);
  }
  for (let y = 0; y < start; y += step) {
    pen.moveTo(0, y);
    pen.lineTo(w, y);
  }
  for (let k = -6; k <= 6; k += 1) {
    pen.moveTo(w / 2 + k * w * 0.12, start);
    pen.lineTo(w / 2 + k * w * 0.12 + start * 0.7, 0);
    pen.moveTo(w / 2 + k * w * 0.12, start);
    pen.lineTo(w / 2 + k * w * 0.12 - start * 0.7, 0);
  }
  pen.stroke();
  // The lights: on the grid's crossings and along its streets, warm white and sodium orange.
  for (let i = 0; i < 26000; i += 1) {
    const gx = Math.floor(hash(i * 3 + 1) * (w / step));
    const gy = hash(i * 3 + 2) * start;
    const across = hash(i * 3 + 3) < 0.5;
    const x = across ? hash(i * 5 + 4) * w : gx * step;
    const y = across ? Math.floor(gy / step) * step : gy;
    const warm = hash(i * 5 + 5);
    pen.fillStyle = warm < 0.7 ? 'rgba(255, 176, 92, 0.9)' : 'rgba(255, 244, 222, 0.95)';
    const size = 1 + Math.floor(hash(i * 5 + 6) * 2);
    pen.fillRect(x, y, size, size);
  }
  // The Mall, dark and green-black, with the reflecting pool's sheen near the Monument.
  pen.fillStyle = '#060A07';
  const mx0 = toX(MALL.x - MALL.half);
  const mx1 = toX(MALL.x + MALL.half);
  pen.fillRect(mx0, toY(MALL.to), mx1 - mx0, toY(MALL.from) - toY(MALL.to));
  pen.fillStyle = 'rgba(120, 140, 170, 0.35)';
  pen.fillRect(toX(MALL.x - 12), toY(MONUMENT.along - 120), toX(MALL.x + 12) - toX(MALL.x - 12), toY(MONUMENT.along - 700) - toY(MONUMENT.along - 120));
  // The airport: dark round the runway.
  pen.fillStyle = '#040508';
  pen.fillRect(toX(-260), toY(650), toX(260) - toX(-260), h - toY(650));
  painted = pen.getImageData(0, 0, w, h).data.slice();
}

// The cloud deck from above and below: soft clumps, clear in between.
function cloudFace(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  for (let i = 0; i < 260; i += 1) {
    const x = hash(i * 4 + 900) * w;
    const y = hash(i * 4 + 901) * h;
    const r = w * (0.04 + 0.09 * hash(i * 4 + 902));
    const puff = pen.createRadialGradient(x, y, 0, x, y, r);
    puff.addColorStop(0, `rgba(255, 255, 255, ${(0.35 + 0.4 * hash(i * 4 + 903)).toFixed(2)})`);
    puff.addColorStop(1, 'rgba(255, 255, 255, 0)');
    pen.fillStyle = puff;
    // Drawn again across each edge it crosses, so the picture tiles with no seam.
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
      if (x + dx + r < 0 || x + dx - r > w || y + dy + r < 0 || y + dy - r > h) continue;
      pen.setTransform?.(1, 0, 0, 1, dx, dy);
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    pen.setTransform?.(1, 0, 0, 1, 0, 0);
  }
}

// The Monument's face: white marble lit from below by its floodlights, darker toward the top.
function marble(pen, w, h) {
  const shade = pen.createLinearGradient(0, h, 0, 0);
  shade.addColorStop(0, '#F2EEE4');
  shade.addColorStop(0.6, '#BEB8AC');
  shade.addColorStop(1, '#7C7870');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
}

// A soft round dot, for the runway's lamps and the city's brightest lights.
function dot(pen, w, h) {
  const r = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = r;
  pen.fillRect(0, 0, w, h);
}

const SKY_VERTEX = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const SKY_FRAGMENT = `
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform vec3 uBelow;
varying vec3 vDir;
void main() {
  float up = vDir.y;
  vec3 c = up > 0.0 ? mix(uHorizon, uZenith, pow(up, 0.45)) : mix(uHorizon, uBelow, pow(-up, 0.5));
  gl_FragColor = vec4(c, 1.0);
}`;

// A firework's sparks: each flies out from the burst's middle along its own way, slowing, falls a
// little, flashes white as it opens and fades in its colour.
const SPARK_VERTEX = `
attribute vec3 centre;
attribute vec3 way;
attribute vec4 burst;
attribute vec3 tint;
attribute float lag;
uniform float uTime;
varying vec3 vColor;
varying float vLight;
void main() {
  float age = uTime - burst.x - lag;
  if (age < 0.0 || age > burst.z) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vLight = 0.0;
    vColor = vec3(0.0);
    return;
  }
  vec3 p = centre + way * burst.y * (1.0 - exp(-age * 3.2)) + vec3(0.0, -5.0 * age * age, 0.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float tail = 1.0 - lag * 4.0;
  vLight = tail * pow(1.0 - age / burst.z, 1.6) * (1.0 + 2.5 * exp(-age * 8.0));
  vColor = mix(vec3(1.0, 0.95, 0.85), tint, smoothstep(0.0, 0.35, age));
  gl_PointSize = clamp(burst.w * (0.4 + 0.6 * tail) * 650.0 / -mv.z, 1.5, 16.0);
}`;
const SPARK_FRAGMENT = `
varying vec3 vColor;
varying float vLight;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c);
  if (d > 0.25) discard;
  gl_FragColor = vec4(vColor * vLight * (1.0 - d * 4.0), 1.0);
}`;

export function create({ outbound = true } = {}) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#03040A');
  scene.fog = new THREE.FogExp2('#1A1626', 0.0002);
  const carried = new THREE.Group();                // goes with the eye
  scene.add(carried);
  const sky = new THREE.Group();                    // what the jet pitches and banks against
  sky.rotation.order = 'ZYX';
  carried.add(sky);
  const world = new THREE.Group();                  // the ground and all on it, moved past the jet
  sky.add(world);
  const geometries = [];
  const materials = [];
  const textures = [];
  const keep = (thing) => {
    if (thing.isBufferGeometry) geometries.push(thing);
    else if (thing.isTexture) textures.push(thing);
    else materials.push(thing);
    return thing;
  };

  // The sky: a dome round the eye, the city's warm glow low down, dark overhead; the night
  // above the cloud deck darker and bluer. The stars, which come out above the cloud.
  const dome = new THREE.ShaderMaterial({
    uniforms: { uHorizon: { value: new THREE.Color('#2A1C2C') }, uZenith: { value: new THREE.Color('#070A18') }, uBelow: { value: new THREE.Color('#05060A') } },
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  keep(dome);
  const vault = new THREE.Mesh(keep(new THREE.SphereGeometry(SKY, 24, 12)), dome);
  vault.renderOrder = -2;
  vault.frustumCulled = false;
  sky.add(vault);
  const spread = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i += 1) {
    const u = 0.05 + 0.95 * hash(i * 3 + 11);      // the upper half only: the cloud and the city are below
    const a = hash(i * 3 + 12) * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    spread.set([r * Math.cos(a) * SKY * 0.95, u * SKY * 0.95, r * Math.sin(a) * SKY * 0.95], i * 3);
  }
  const field = keep(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  const starlight = keep(new THREE.PointsMaterial({ color: '#DCE6FF', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }));
  const stars = new THREE.Points(field, starlight);
  stars.frustumCulled = false;
  sky.add(stars);

  // The ground: the city's lights on a plane under the whole route, the runway at its near end
  // with two rows of edge lamps, the Monument by the Mall.
  const city = new THREE.MeshBasicMaterial({ map: keep(canvasTex(2048, 2048, cityFace)), fog: true });
  keep(city);
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(GROUND.x, GROUND.z)), city);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -(GROUND.z / 2 - 1000));
  world.add(ground);
  const strip = new THREE.Mesh(keep(new THREE.PlaneGeometry(RUNWAY.half * 2, RUNWAY.long + 300)), keep(new THREE.MeshBasicMaterial({ color: '#15171B', fog: true })));
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(0, 0.05, -(RUNWAY.long + 300) / 2 + 150);
  world.add(strip);
  const lampAt = [];
  for (let z = 150; z >= -RUNWAY.long - 150; z -= RUNWAY.lamps) for (const side of [-1, 1]) lampAt.push(side * RUNWAY.half, 0.4, z);
  const lampField = keep(new THREE.BufferGeometry());
  lampField.setAttribute('position', new THREE.Float32BufferAttribute(lampAt, 3));
  const lamps = new THREE.Points(lampField, keep(new THREE.PointsMaterial({ color: '#FFC46A', size: 2.4, map: keep(canvasTex(64, 64, dot)), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })));
  lamps.frustumCulled = false;
  world.add(lamps);
  // The Monument: a four-sided shaft tapering to its pyramidion, white in its floodlights, with
  // the red lamps near its top.
  const stone = keep(new THREE.MeshBasicMaterial({ map: keep(canvasTex(16, 128, marble)), fog: true }));
  const corner = (side) => (side / 2) * Math.SQRT2;
  const shaft = new THREE.Mesh(keep(new THREE.CylinderGeometry(corner(MONUMENT.top), corner(MONUMENT.base), MONUMENT.tall, 4, 1)), stone);
  shaft.rotation.y = Math.PI / 4;
  shaft.position.set(MONUMENT.x, MONUMENT.tall / 2, -MONUMENT.along);
  world.add(shaft);
  const cap = new THREE.Mesh(keep(new THREE.ConeGeometry(corner(MONUMENT.top), MONUMENT.cap, 4, 1)), stone);
  cap.rotation.y = Math.PI / 4;
  cap.position.set(MONUMENT.x, MONUMENT.tall + MONUMENT.cap / 2, -MONUMENT.along);
  world.add(cap);
  for (const side of [-1, 1]) glow(world, '#FF3030', 14, MONUMENT.x + side * 5.5, MONUMENT.tall - 4, -MONUMENT.along + 5.5, 0.9);

  // The fireworks.
  const bursts = schedule(outbound);
  const trail = BURST.trail.length;
  const count = bursts.length * BURST.sparks * trail;
  const lags = new Float32Array(count);
  const centre = new Float32Array(count * 3);
  const way = new Float32Array(count * 3);
  const timing = new Float32Array(count * 4);
  const tint = new Float32Array(count * 3);
  const colour = new THREE.Color();
  bursts.forEach((burst, b) => {
    colour.set(burst.color);
    for (let s = 0; s < BURST.sparks; s += 1) {
      const n = b * BURST.sparks + s;
      const u = 2 * hash(n * 3 + 7001) - 1;
      const a = hash(n * 3 + 7002) * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      const reach = 0.82 + 0.18 * hash(n * 3 + 7003);
      const life = BURST.life * (0.75 + 0.25 * hash(n + 7100));
      BURST.trail.forEach((behind, c) => {
        const i = n * trail + c;
        centre.set(burst.at, i * 3);
        way.set([r * Math.cos(a) * reach, u * reach, r * Math.sin(a) * reach], i * 3);
        timing.set([burst.t0, burst.reach, life, 3.4], i * 4);
        tint.set([colour.r, colour.g, colour.b], i * 3);
        lags[i] = behind;
      });
    }
  });
  const sparks = keep(new THREE.BufferGeometry());
  sparks.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  sparks.setAttribute('centre', new THREE.BufferAttribute(centre, 3));
  sparks.setAttribute('way', new THREE.BufferAttribute(way, 3));
  sparks.setAttribute('burst', new THREE.BufferAttribute(timing, 4));
  sparks.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  sparks.setAttribute('lag', new THREE.BufferAttribute(lags, 1));
  const fire = keep(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: SPARK_VERTEX,
    fragmentShader: SPARK_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  const show = new THREE.Points(sparks, fire);
  show.frustumCulled = false;
  show.renderOrder = 1;
  world.add(show);

  // The cloud deck: two layers of soft clumps at its base and its top, lit from below by the
  // fireworks' colours. The jet climbs up through them; in between, the air is thick with cloud.
  const puffs = keep(canvasTex(1024, 1024, cloudFace));
  puffs.wrapS = THREE.RepeatWrapping;
  puffs.wrapT = THREE.RepeatWrapping;
  puffs.repeat.set(4, 4);
  // The deck fades out toward its edge, so no straight line shows against the sky.
  const edge = keep(canvasTex(256, 256, (pen, w, h) => {
    const r = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, '#FFFFFF');
    r.addColorStop(0.8, '#FFFFFF');
    r.addColorStop(1, '#000000');
    pen.fillStyle = r;
    pen.fillRect(0, 0, w, h);
  }));
  const layers = [CLOUD.base, CLOUD.top].map((y, i) => {
    const material = keep(new THREE.MeshBasicMaterial({ map: puffs, alphaMap: edge, color: '#1A2426', transparent: true, opacity: i ? 0.6 : 0.75, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
    const layer = new THREE.Mesh(keep(new THREE.PlaneGeometry(CLOUD.size, CLOUD.size)), material);
    layer.rotation.x = -Math.PI / 2;
    layer.position.y = y;
    layer.renderOrder = 2;
    layer.frustumCulled = false;
    world.add(layer);
    return layer;
  });
  // Each burst near the deck lights the cloud over it, in its own colour, only there.
  const pools = bursts.filter((burst) => burst.at[1] > CLOUD.base - 420).map((burst) => {
    // Over the deck when the jet is above it, under it when the jet is below.
    const pool = glow(world, burst.color, burst.reach * 2.2, burst.at[0], burst.under ? CLOUD.top + 8 : CLOUD.base - 12, burst.at[2], 0);
    pool.renderOrder = 3;
    return { pool, burst };
  });

  // Inside the cloud: a grey wash all round the eye, the bursts below only glowing through it.
  const mist = keep(new THREE.MeshBasicMaterial({ color: '#2E3A3E', transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  const haze = new THREE.Mesh(keep(new THREE.SphereGeometry(30, 16, 8)), mist);
  haze.renderOrder = 3;
  haze.visible = false;
  carried.add(haze);

  const eye = new THREE.Vector3();
  const lit = new THREE.Color();
  const base = new THREE.Color('#1A2426');  // the deck's underside: dark teal-grey
  const low = { horizon: new THREE.Color('#182440'), zenith: new THREE.Color('#050A1E') };
  const high = { horizon: new THREE.Color('#10102A'), zenith: new THREE.Color('#010208') };
  const fogLow = new THREE.Color('#121A2A');
  const fogCloud = new THREE.Color('#2E3A3E');
  const place = (q, out) => {
    const { along, alt } = route(q, out);
    // The world under the jet, the jet facing along the route: down -z going out, up +z home.
    world.rotation.y = out ? 0 : Math.PI;
    world.position.set(0, -alt, out ? along : -along);
    // Nose up as it climbs and down as it comes down, rolled into its turn over the city.
    const [a, b] = [route(Math.max(0, q - 0.02), out), route(Math.min(1, q + 0.02), out)];
    const climb = Math.atan((b.alt - a.alt) / Math.max(1, Math.abs(b.along - a.along)));
    sky.rotation.set(-Math.max(-0.3, Math.min(0.3, 0.6 * climb)), 0, bank(q));
    // Above the cloud: the sky darkens and the stars come out; in it, the air thickens.
    const above = ease(CLOUD.base, CLOUD.top + 200, alt);
    const inside = ease(CLOUD.base - 80, CLOUD.base + 40, alt) * (1 - ease(CLOUD.top - 40, CLOUD.top + 80, alt));
    dome.uniforms.uHorizon.value.copy(low.horizon).lerp(high.horizon, above);
    dome.uniforms.uZenith.value.copy(low.zenith).lerp(high.zenith, above);
    starlight.opacity = 0.9 * above;
    scene.fog.density = 0.00018 + 0.004 * inside;
    // The fireworks' light on the cloud.
    const { color, amount } = wash(q, out);
    lit.copy(base).lerp(color, Math.min(0.1, 0.15 * amount));
    const now = clamp(q) * (out ? SECONDS.out : SECONDS.home);
    for (const { pool, burst } of pools) {
      const age = now - burst.t0;
      pool.material.opacity = age < 0 || age > BURST.life ? 0 : 0.25 * (1 - age / BURST.life) ** 2 * (1 + 1.5 * Math.exp(-age * 5));
      pool.visible = pool.material.opacity > 0.003;
    }
    scene.fog.color.copy(fogLow).lerp(fogCloud, inside).lerp(color, 0.12 * Math.min(1, amount) * inside);
    for (const layer of layers) layer.material.color.copy(lit);
    mist.color.copy(scene.fog.color);
    mist.opacity = 0.88 * inside;
    haze.visible = inside > 0.01;
    fire.uniforms.uTime.value = clamp(q) * (out ? SECONDS.out : SECONDS.home);
  };
  place(0, outbound);
  return {
    scene,
    seconds,
    depth: { near: 0.1, far: 9000 },
    frame(p, camera, out = outbound) {
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      place(clamp(p), out);
      carried.updateMatrixWorld(true);
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      // The glows' geometry and picture are three.js's and rig.js's own, shared with every other
      // sprite: only their materials are freed.
      scene.traverse((child) => {
        if (child.isSprite) child.material.dispose();
      });
    },
  };
}
