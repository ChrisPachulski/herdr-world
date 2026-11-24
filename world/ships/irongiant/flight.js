// The burn: what lies outside the window sphere from the moment he clears the hangar until he comes
// out at the planet, or back at the station (interior.flight, contract.md, "Flying from inside").
// He has no hyperdrive: this is his own flight on the rockets in his feet, as he fell past Sputnik
// in the film's first shot, October 1957. Stars all round, below too; near motes streaming past
// as short streaks; his own body flat out in the flight under the owner, left fist forward, the
// two grey smoke trails of his foot rockets streaming behind and below (38); and Sputnik 1, the polished ball
// with its four swept-back whip antennas, tumbling slowly past off the right side.
//
// The jump's outside is a scene of its own with no hull in it (world/voyage.js), so the Giant the
// owner rides is built here too, from hull.js, once, without his scrap heap, as the owner first
// comes to him (ready), and posed from the very state the carry hands the hull (live, set by
// irongiant.js). Without him the head beside the owner and the arm out ahead would vanish for the
// burn and come back at the planet. Space has no hangar floods: the sun and a rim of light from
// behind light him, no brighter than the bay's floods do, and his steel keeps a little light of
// its own (hull.js, pose, space).
//
// It is drawn in its own coordinates: the ship at the origin, its nose toward -z, so his own
// coordinates are turned half round about y. What it looks like depends on p alone: stars and
// motes are placed by a hash of their number, and each picture sets only a few numbers.
import { THREE, glow, canvasTex } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import { PAL, PAINT, ACCENT, hash, clamp, mix, ease } from './kit.js';
import { SEAT } from './plan.js';
import { build, pose } from './hull.js';

export const SECONDS = { out: 7.0, home: 5.5 };
// What the carry last had him doing (giant.js, idle), shared by the hull and the burn's Giant.
export const live = { state: null };
const SKY = 1500;                                   // the far stars' shell
const STARS = 1500;
const MOTES = 220;                                  // the near motes that stream past as streaks
const DEEP = 700;                                   // how far ahead the motes reach
const NEAR = 6;                                     // and the nearest
const FADE = [420, 680];                            // a mote fades in from the second distance to the first: far off they would bunch at the middle
const TUBE = [16, 170];                             // the motes' distance off the line ahead: clear of his body
const SPEED = 260;                                  // the burn's top speed, m/s
const RAMP = 0.15;                                  // the share of the burn spent speeding up, and slowing down
const STREAK = 0.012;                               // seconds of travel each mote's line is long: about 3 m flat out
// Sputnik's pass, in the burn's coordinates from the owner's eye: the point it passes closest,
// 18 m off the right side and a little below, and the line it comes along, down and in a little
// as it goes by. Outbound he overtakes it, so it comes from ahead and goes behind; homeward it
// overtakes him, from behind. It is on the near side only between PASS[0] and PASS[1].
const PASS = [0.30, 0.55];
const CLOSE = [18, -2, 1.8];                        // square to ALONG, so this is the nearest it comes
const ALONG = new THREE.Vector3(-0.12, -0.18, 1).normalize();
const REACH = [-46, 26];                            // metres along ALONG it comes from and goes to
const TUMBLE = [0.35, 0.55, 0.2];                   // its slow tumble about x, y and z, radians a second
// The seat's eye, half round about y.
const EYE = [-SEAT.eye[0], SEAT.eye[1], -SEAT.eye[2]];
// The sun: high and ahead, a little to the owner's left, as the bay's floods fall on him from
// above and ahead.
const SUN = new THREE.Vector3(-4, 22, -18).normalize();
// His rocket trails: rows along each, the length behind the nozzle at rest and flat out, the bend
// from the nozzle's own line back into the stream, and its width at the nozzle and at the end.
const TRAIL = { rows: 24, from: 1.2, bend: 7, rest: 14, full: 50, wide: [0.55, 3.2] };
const ACROSS = [[-1, 0], [-0.35, 1], [0.35, 1], [1, 0]];   // across a trail: where each edge lies, and how bright
const BACK = new THREE.Vector3(0, -0.12, 1).normalize();   // the way the stream carries the trails, behind and a little below
const LIGHTS = { sky: 1.4, sun: 1.8, rim: 0.8 };          // the burn's lights on him

// How far he has come at p, in metres, over a burn of `seconds`: speeding up evenly over the first
// RAMP of it, flat out, and slowing evenly over the last.
export function travelled(p, seconds) {
  const v = SPEED * seconds;
  const q = clamp(p);
  if (q < RAMP) return (v * q * q) / (2 * RAMP);
  if (q <= 1 - RAMP) return v * (RAMP / 2 + q - RAMP);
  const end = v * (1 - RAMP);
  return end - (v * (1 - q) * (1 - q)) / (2 * RAMP);
}

// The pace at p, 0 to 1 of the top speed.
const pace = (p) => clamp(Math.min(p / RAMP, (1 - p) / RAMP, 1));

// Where Sputnik is at p, in the burn's coordinates; how far it has tumbled about each axis; whether
// it is on the near side (drawn); and how far it has faded in, 0 to 1, so it neither springs out
// of nothing nor blinks away.
export function sputnik(p, outbound = true) {
  const q = (clamp(p) - PASS[0]) / (PASS[1] - PASS[0]);
  const k = outbound ? q : 1 - q;
  const d = mix(REACH[0], REACH[1], k);
  const at = EYE.map((v, i) => v + CLOSE[i] + ALONG.getComponent(i) * d);
  const t = clamp(p) * (outbound ? SECONDS.out : SECONDS.home);
  const near = q >= 0 && q <= 1;
  return { at, turn: TUMBLE.map((w, i) => 0.4 * i + w * t), near, seen: near ? ease(q, 0, 0.15) * (1 - ease(q, 0.88, 1)) : 0 };
}

// How the burn lights a room that looks out on it: the sun's warm white, flickering a little with
// the rockets' light from below.
export function shine(p, outbound = true) {
  const t = clamp(p) * (outbound ? SECONDS.out : SECONDS.home);
  return { amount: 0.24 + 0.03 * Math.sin(t * 37) * Math.min(1, pace(p) * 4), color: '#FFF0D8' };
}

// A mote is one short line from its point back toward the eye. It fades in far off and out again
// before it comes close, where its line would sweep across half the window, and it is dimmer the
// slower he goes, so the burn starts and ends with the stars standing still.
const moteVertex = `
attribute vec4 seed;
attribute float tail;
uniform float travel;
uniform float reach;
uniform float pace;
varying float vLight;
void main() {
  float ahead = mod(seed.z * ${DEEP.toFixed(1)} - travel, ${DEEP.toFixed(1)});
  float z = -(${NEAR.toFixed(1)} + ahead) + tail * reach;
  vec2 out_ = vec2(cos(seed.x), sin(seed.x)) * seed.y;
  vLight = (0.45 + 0.55 * seed.w) * (1.0 - smoothstep(${FADE[0].toFixed(1)}, ${FADE[1].toFixed(1)}, ahead)) * smoothstep(10.0, 70.0, ahead) * (1.0 - 0.8 * tail) * (0.1 + 0.9 * pace);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(out_, z, 1.0);
}`;

const moteFragment = `
varying float vLight;
void main() {
  gl_FragColor = vec4(vec3(0.9, 0.93, 1.0) * vLight, 1.0);
}`;

// What Sputnik's polished shell mirrors: black space, a little lighter toward the bottom where the
// rockets burn, and the sun's hot spot. An equirectangular picture, as three.js looks it up.
function mirrored(pen, w, h) {
  const sky = pen.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0A0D14');
  sky.addColorStop(0.55, '#05070B');
  sky.addColorStop(1, '#1A1410');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
  const u = Math.atan2(SUN.z, SUN.x) / (Math.PI * 2) + 0.5;
  const v = Math.asin(SUN.y) / Math.PI + 0.5;
  for (const shift of [-w, 0, w]) {
    const x = u * w + shift;
    const y = (1 - v) * h;
    const sun = pen.createRadialGradient(x, y, 0, x, y, h * 0.16);
    sun.addColorStop(0, 'rgba(255, 250, 236, 1)');
    sun.addColorStop(0.2, 'rgba(255, 238, 205, 0.7)');
    sun.addColorStop(1, 'rgba(255, 238, 205, 0)');
    pen.fillStyle = sun;
    pen.fillRect(0, 0, w, h);
  }
}

// Sputnik 1: a polished aluminium sphere 0.58 m across, its two halves joined at a flange round the
// middle, and four whip antennas from the front half, all swept back 35 degrees off its axis,
// the two of 2.4 m opposite each other and the two of 2.9 m, so each pair stands in a 70 degree V.
// Its nose is toward -z in its own group. Its polish keeps a faint light of its own, what it catches
// from all round, so its side away from the sun still reads against the dark.
function satellite(keep) {
  const group = new THREE.Group();
  group.rotation.order = 'XYZ';
  const mirror = keep(canvasTex(256, 128, mirrored));
  mirror.mapping = THREE.EquirectangularReflectionMapping;
  const shell = keep(new THREE.MeshStandardMaterial({ color: PAL.sputnik, roughness: 0.2, metalness: 0.9, envMap: mirror, emissive: '#3A3F45', transparent: true, opacity: 1 }));
  group.add(new THREE.Mesh(keep(new THREE.SphereGeometry(0.29, 32, 16)), shell));
  const flange = new THREE.Mesh(keep(new THREE.TorusGeometry(0.292, 0.012, 4, 32)), shell);
  group.add(flange);
  const whip = keep(new THREE.MeshStandardMaterial({ color: '#C8CCD0', roughness: 0.3, metalness: 0.8, envMap: mirror, emissive: '#2E3236', transparent: true, opacity: 1 }));
  const off = (35 * Math.PI) / 180;
  for (const [a, long] of [[0.25, 2.4], [0.75, 2.9], [1.25, 2.4], [1.75, 2.9]]) {
    const round = new THREE.Vector3(Math.cos(a * Math.PI), Math.sin(a * Math.PI), 0);
    const foot = round.clone().multiplyScalar(0.29 * Math.sin(1.1)).setZ(-0.29 * Math.cos(1.1));    // on the front half, 63 degrees off the nose
    const way = round.clone().multiplyScalar(Math.sin(off)).setZ(Math.cos(off));                    // back along the axis and out
    const rod = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.005, 0.009, long, 4)), whip);
    rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
    rod.position.copy(foot).addScaledVector(way, long / 2);
    group.add(rod);
    const boss = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.022, 0.03, 0.06, 6)), whip);
    boss.quaternion.copy(rod.quaternion);
    boss.position.copy(foot).addScaledVector(way, 0.02);
    group.add(boss);
  }
  return { group, looks: [shell, whip] };
}

// One rocket trail: a flat ribbon of TRAIL.rows rows, four points across, turned each picture to
// face the eye about its own line. It is smoke, not light: drawn over what is behind it, its edges
// clear, so it has soft sides.
function ribbon(keep) {
  const rows = TRAIL.rows;
  const shape = keep(new THREE.BufferGeometry());
  shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows * 4 * 3), 3));
  shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(rows * 4 * 4), 4));
  const index = [];
  for (let r = 0; r < rows - 1; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const a = r * 4 + c;
      index.push(a, a + 4, a + 1, a + 1, a + 4, a + 5);
    }
  }
  shape.setIndex(index);
  const look = keep(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const mesh = new THREE.Mesh(shape, look);
  mesh.frustumCulled = false;
  return mesh;
}

const HOT = new THREE.Color(PAL.jet);
const COOL = new THREE.Color(PAL.jetOut);
const SMOKE = new THREE.Color(PAL.smoke);
const tint = new THREE.Color();
const V = Array.from({ length: 9 }, () => new THREE.Vector3());
let rider = null;                                   // the burn's Giant, built once

// Build the burn's Giant if he is not built yet: as the owner boards, so the first jump does not
// stall to build him.
export function ready() {
  if (rider) return rider;
  const group = new THREE.Group();
  group.rotation.y = Math.PI;
  const made = build(group, kit(ACCENT, PAINT), { yard: false });
  group.traverse((child) => {
    if (child.userData.ground) child.visible = false;
  });
  rider = { group, parts: made };
  return rider;
}

// Lay a trail from the nozzle at `at`, which fires along `axis`: down that line first, then bent
// back into the stream, the more the faster he goes; the flame's colours at the nozzle going to grey
// smoke, wider and thinner as it goes, pulsing with the flame by `flicker`.
function lay(mesh, at, axis, eye, speed, flicker) {
  const [p1, p2, p0, point, along, toEye, side, sweep, leg] = V;
  const long = mix(TRAIL.rest, TRAIL.full, speed) * (0.96 + 0.04 * flicker);
  sweep.copy(axis).lerp(BACK, speed).normalize();
  p0.copy(at).addScaledVector(axis, TRAIL.from);
  p1.copy(p0).addScaledVector(axis, TRAIL.bend);
  p2.copy(p1).addScaledVector(sweep, long - TRAIL.bend);
  const ends = mesh.geometry.attributes.position.array;
  const tints = mesh.geometry.attributes.color.array;
  const rows = TRAIL.rows;
  for (let r = 0; r < rows; r += 1) {
    const s = r / (rows - 1);
    const u = 1 - s;
    point.copy(p0).multiplyScalar(u * u).addScaledVector(p1, 2 * u * s).addScaledVector(p2, s * s);
    along.copy(p1).sub(p0).multiplyScalar(2 * u).addScaledVector(leg.copy(p2).sub(p1), 2 * s).normalize();
    toEye.copy(eye).sub(point);
    side.crossVectors(along, toEye);
    if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
    side.normalize();
    const half = (mix(TRAIL.wide[0], TRAIL.wide[1], s ** 0.8) * (0.92 + 0.08 * flicker)) / 2;
    const thick = ease(s, 0, 0.06) * (1 - s) ** 1.2 * 0.75 * Math.min(1, flicker);
    tint.copy(HOT).lerp(COOL, clamp(s * 6)).lerp(SMOKE, ease(s, 0.1, 0.35));
    ACROSS.forEach(([x, bright], c) => {
      const i = (r * 4 + c) * 3;
      const k = (r * 4 + c) * 4;
      ends[i] = point.x + side.x * x * half;
      ends[i + 1] = point.y + side.y * x * half;
      ends[i + 2] = point.z + side.z * x * half;
      tints[k] = tint.r;
      tints[k + 1] = tint.g;
      tints[k + 2] = tint.b;
      tints[k + 3] = thick * bright;
    });
  }
  mesh.geometry.attributes.position.needsUpdate = true;
  mesh.geometry.attributes.color.needsUpdate = true;
}

// A burn out made ahead, while the owner sits on his shoulder in the bay, its shaders compiled then
// and its pictures sent to the screen once they are (warm), so the first jump stalls for neither.
// The first burn out is this one.
let spare = null;
let warmed = false;
export function warm(renderer, camera) {
  if (warmed || !renderer?.compileAsync) return;
  warmed = true;
  const made = make({ outbound: true });
  spare = made;
  made.frame(0, camera);
  renderer.compileAsync(made.scene, camera).then(() => {
    made.scene.traverse((thing) => {
      for (const material of [thing.material ?? []].flat()) {
        for (const value of Object.values(material)) if (value?.isTexture) renderer.initTexture(value);
      }
    });
  }).catch(() => {});
}

export function create({ outbound = true } = {}) {
  if (spare && outbound) {
    const made = spare;
    spare = null;
    return made;
  }
  return make({ outbound });
}

function make({ outbound }) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000004');
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  const keep = (thing) => {
    if (thing.isBufferGeometry) geometries.add(thing);
    else if (thing.isTexture) textures.add(thing);
    else materials.add(thing);
    return thing;
  };
  // The sun as the key, a cool rim from behind and below, and a sky over all, together lighting his
  // steel to the grey it is on his berth.
  scene.add(new THREE.HemisphereLight('#C8CEDA', '#3A3C40', LIGHTS.sky));
  const sun = new THREE.DirectionalLight('#FFF2DC', LIGHTS.sun);
  sun.position.copy(SUN).multiplyScalar(100);
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#BFD2FF', LIGHTS.rim);
  rim.position.set(SUN.x * -60, -30, 80);
  scene.add(rim);

  // Carried with the eye: the far stars, a shell all round, the sun's disc, and the motes.
  const carried = new THREE.Group();
  scene.add(carried);
  const spread = new Float32Array(STARS * 3);
  const shades = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i += 1) {
    const u = 2 * hash(i * 3 + 11) - 1;
    const a = hash(i * 3 + 12) * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    spread.set([r * Math.cos(a) * SKY, u * SKY, r * Math.sin(a) * SKY], i * 3);
    const k = 0.3 + 0.7 * hash(i * 3 + 13) ** 2;
    shades.set([k * 0.94, k * 0.95, k], i * 3);
  }
  const field = keep(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const stars = new THREE.Points(field, keep(new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false, toneMapped: false })));
  stars.frustumCulled = false;
  carried.add(stars);
  const disc = glow(carried, '#FFF4E0', 110, SUN.x * 1400, SUN.y * 1400, SUN.z * 1400, 0.95);
  disc.material.depthTest = true;

  const seeds = new Float32Array(MOTES * 2 * 4);
  const tails = new Float32Array(MOTES * 2);
  for (let i = 0; i < MOTES; i += 1) {
    const seed = [hash(i * 5 + 101) * Math.PI * 2, TUBE[0] + (TUBE[1] - TUBE[0]) * hash(i * 5 + 102) ** 1.4, hash(i * 5 + 103), hash(i * 5 + 104)];
    seeds.set(seed, i * 8);
    seeds.set(seed, i * 8 + 4);
    tails.set([0, 1], i * 2);
  }
  const lines = keep(new THREE.BufferGeometry());
  lines.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 2 * 3), 3));
  lines.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  lines.setAttribute('tail', new THREE.BufferAttribute(tails, 1));
  const motes = new THREE.LineSegments(lines, keep(new THREE.ShaderMaterial({
    uniforms: { travel: { value: 0 }, reach: { value: 0.3 }, pace: { value: 0 } },
    vertexShader: moteVertex,
    fragmentShader: moteFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })));
  motes.frustumCulled = false;
  carried.add(motes);

  // The Giant himself, under the owner as the room holds them, his yard left behind on the berth.
  // Built once and kept for every burn.
  const { group: giant, parts } = ready();
  scene.add(giant);

  // The two rocket trails, in the burn's coordinates.
  const trails = parts.flames.map(() => {
    const mesh = ribbon(keep);
    scene.add(mesh);
    return mesh;
  });

  // Sputnik.
  // It is drawn once, unseen, in the first picture, so its shell's shader and mirror are made as
  // the burn begins rather than as it comes into view.
  const craft = satellite(keep);
  scene.add(craft.group);
  let unmade = true;

  const eye = new THREE.Vector3();
  const nozzle = new THREE.Vector3();
  const axis = new THREE.Vector3();
  return {
    scene,
    seconds,
    depth: { near: 0.1, far: 4000 },
    frame(p, camera, out = outbound) {
      const q = clamp(p);
      const t = q * seconds;
      if (camera) {
        camera.updateMatrixWorld?.();
        eye.setFromMatrixPosition(camera.matrixWorld);
      } else {
        eye.set(...EYE);
      }
      carried.position.copy(eye);
      const speed = pace(q);
      motes.material.uniforms.travel.value = travelled(q, seconds);
      motes.material.uniforms.reach.value = Math.max(0.3, SPEED * speed * STREAK);
      motes.material.uniforms.pace.value = speed;

      // He flies as the carry has him (giant.js), flat out, his left fist forward, rockets full, his eyes
      // ahead, blinking on his table.
      pose(parts, { ...(live.state ?? { t }), fly: 1, burn: 1, watch: 0, glance: false, space: 1 });
      giant.updateMatrixWorld(true);
      parts.flames.forEach(({ group }, i) => {
        const flicker = 1 + 0.06 * Math.sin(t * 37 + i * 2.1) + 0.04 * Math.sin(t * 23 + i);
        nozzle.setFromMatrixPosition(group.matrixWorld);
        axis.set(0, -1, 0).transformDirection(group.matrixWorld);
        lay(trails[i], nozzle, axis, eye, speed, flicker);
      });

      const pass = sputnik(q, out);
      craft.group.visible = unmade || (pass.near && pass.seen > 0.001);
      unmade = false;
      craft.group.position.set(...pass.at);
      craft.group.rotation.set(...pass.turn);
      for (const look of craft.looks) look.opacity = pass.seen;
    },
    dispose() {
      // The Giant is kept for the next burn; the sun's glow shares one picture with the rest of the
      // world, so only its material is freed.
      giant.removeFromParent();
      materials.add(disc.material);
      for (const texture of textures) texture.dispose();
      for (const material of materials) material.dispose();
      for (const shape of geometries) shape.dispose();
    },
  };
}
