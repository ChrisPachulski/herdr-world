// The Lancer's engine and its flight. On the hull: the nozzle's ring of petals, closed down cold on
// the berth and opening as the burner lights; the burner's glow deep in the nozzle, behind the flame
// holder rings bays.js builds; the flame with its shock diamonds; and the wash of light on the deck
// under the tail, which stays on the berth. engine(parts, drive) runs them from what the ship is
// doing: cold and dark docked, spooling up as it lifts, the burner lighting (orange-gold rings
// inside dark petals, the petals opening, the flame and its diamonds) as it clears the berth, full
// through the burn, and the same the other way as it lands.
//
// The flight effect (interior.flight, contract.md, "Flying from inside") is the space leg seen
// through the canopy from the seat: a hard climb out on full burner, the Lancer pulling its nose up
// and rolling as the stars wheel past, motes streaming by the canopy, and the planet rising from
// under the nose until it fills the lower half of the view ahead; coming home, the planet falls
// away below and the motes stream until the hangar shows. It is drawn in its own coordinates, the
// ship at the origin, nose toward -z. What it looks like depends on p alone: stars and motes are
// placed by a hash of their number, and each picture sets only a few numbers.
import { THREE, std, basic, glow, canvasTex } from '../../../storyboard/rig.js';
import { between, ground } from '../stock.js';
import { NOZZLE } from './plan.js';
import { PAL, mats, hash } from './kit.js';

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

///////////////
// The nozzle and the plume, on the hull
///////////////

const PETAL = NOZZLE.z0 - NOZZLE.z1;                                                   // each petal's length
const TILT = (exit) => -Math.asin((NOZZLE.r0 - exit) / PETAL);                         // a petal's lean inward for an exit radius
const FLAME = { long: 3.4, r: 0.52, core: 0.30, diamonds: [0.75, 1.45, 2.15, 2.85] };
const WASH = { at: [0, 0.04, NOZZLE.z1 - 0.8], size: 3.6 };
const GONE = 1e-3;                                                                     // the scale a hidden plume or wash is shrunk to, so it is not measured with the hull

// A petal: a thin plate tapering from its root on the shroud's lip to the exit, along -z.
function petalShape() {
  const width = ((2 * Math.PI * NOZZLE.r0) / NOZZLE.petals) * 1.12;
  const g = new THREE.BoxGeometry(width, 0.026, PETAL);
  g.translate(0, 0, -PETAL / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) if (p.getZ(i) < -PETAL / 2) p.setX(i, p.getX(i) * (NOZZLE.dry / NOZZLE.r0));
  g.computeVertexNormals();
  return g;
}

// The flame holder's glow: concentric orange-gold rings on black, drawn once.
function holderFace(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  const r = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, 'rgba(255,240,200,1)');
  r.addColorStop(0.35, 'rgba(255,190,90,0.9)');
  r.addColorStop(0.8, 'rgba(230,110,30,0.6)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = r;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(255,214,140,0.95)';
  for (const k of [0.18, 0.34, 0.52, 0.7]) {
    pen.lineWidth = w * 0.025;
    pen.beginPath();
    pen.arc(w / 2, h / 2, (w / 2) * k, 0, Math.PI * 2);
    pen.stroke();
  }
}

// Everything the engine shows on the hull. Returns what engine() moves.
export function outside(g) {
  const M = mats();
  const petals = [];
  const shape = petalShape();
  for (let i = 0; i < NOZZLE.petals; i += 1) {
    const a = ((i + 0.5) / NOZZLE.petals) * Math.PI * 2;
    const root = new THREE.Group();
    root.position.set(NOZZLE.r0 * Math.sin(a), NOZZLE.y + NOZZLE.r0 * Math.cos(a), NOZZLE.z0);
    root.rotation.z = -a;
    g.add(root);
    const leaf = new THREE.Mesh(shape, M.burnt);
    leaf.rotation.x = TILT(NOZZLE.dry);
    leaf.castShadow = true;
    root.add(leaf);
    petals.push(leaf);
  }
  // The burner's glow, behind the flame holder rings, facing aft; dark until it lights.
  const glowFace = new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, holderFace), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, opacity: 0 });
  const burner = new THREE.Mesh(new THREE.CircleGeometry(NOZZLE.r0 * 0.78, 24), glowFace);
  burner.position.set(0, NOZZLE.y, NOZZLE.holder - 0.03);
  burner.rotation.y = Math.PI;
  burner.visible = false;
  g.add(burner);
  // The flame: an outer orange cone and a bright core, wide at the exit and running aft, and the
  // shock diamonds along it.
  const plume = new THREE.Group();
  plume.position.set(0, NOZZLE.y, NOZZLE.z1 + 0.05);
  g.add(plume);
  const cone = (r, color, opacity) => {
    const geometry = new THREE.CylinderGeometry(0.04, r, FLAME.long, 16, 1, true);
    geometry.rotateX(Math.PI / 2);
    geometry.translate(0, 0, -FLAME.long / 2);
    const mesh = new THREE.Mesh(geometry, basic(color, { opacity, additive: true, fog: false, side: THREE.DoubleSide }));
    plume.add(mesh);
    return mesh;
  };
  const flame = cone(FLAME.r, PAL.burner, 0.55);
  const core = cone(FLAME.core, PAL.core, 0.7);
  const diamonds = FLAME.diamonds.map((z) => glow(plume, '#FFE2A8', 0.55, 0, 0, -z, 0.9));
  const halo = glow(plume, '#FFB060', 2.6, 0, 0, -0.1, 0.6);
  plume.visible = false;
  // The light the burner throws on the deck behind the tail: ground, so it stays as the ship lifts.
  const stays = ground(g);
  const wash = glow(stays, '#FF9C40', WASH.size, ...WASH.at, 0);
  wash.visible = false;
  const parts = { petals, burner, plume, flame, core, diamonds, halo, wash, shown: '' };
  engine(parts, {});
  return parts;
}

// The engine from what the ship is doing (drive): how far it has spooled up and how hard the
// burner is lit, each 0 to 1. Docked it is cold whatever happens aboard; the burner lights at a
// quarter of the lift and is full by nearly half; in the burn it is full; in orbit it idles.
export function thrust(drive = {}) {
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  if (phase === 'lift' || phase === 'land') return { spool: clamp(flight / 0.25), burn: between(flight, 0.25, 0.45) };
  if (phase === 'jump' || phase === 'vortex' || phase === 'drop') return { spool: 1, burn: 1 };
  if (phase === 'orbit') return { spool: 1, burn: 0.2 };
  return { spool: 0, burn: 0 };
}

export function engine(parts, drive = {}) {
  if (!parts?.petals) return;
  const { spool, burn } = thrust(drive);
  const t = drive.t ?? 0;
  const flicker = burn > 0 ? 1 + 0.05 * Math.sin(t * 41) + 0.03 * Math.sin(t * 67 + 1.3) : 1;
  const lowness = drive.phase === 'lift' || drive.phase === 'land' ? 1 - ease(0.2, 1, drive.flight ?? 0) : 0;
  const key = `${spool.toFixed(3)} ${burn.toFixed(3)} ${flicker.toFixed(3)} ${lowness.toFixed(3)}`;
  if (key === parts.shown) return;
  parts.shown = key;
  const tilt = TILT(NOZZLE.dry + (NOZZLE.wet - NOZZLE.dry) * burn);
  for (const leaf of parts.petals) leaf.rotation.x = tilt;
  parts.burner.material.opacity = Math.min(1, 0.12 * spool + 0.88 * burn) * flicker;
  parts.burner.visible = parts.burner.material.opacity > 0.003;
  parts.plume.visible = burn > 0.02;
  if (parts.plume.visible) parts.plume.scale.set(0.6 + 0.4 * burn, 0.6 + 0.4 * burn, (0.25 + 0.75 * burn) * flicker);
  else parts.plume.scale.setScalar(GONE);
  parts.flame.material.opacity = 0.55 * burn;
  parts.core.material.opacity = 0.7 * burn;
  parts.halo.material.opacity = 0.6 * burn;
  parts.diamonds.forEach((spark, i) => {
    spark.material.opacity = 0.9 * ease(0.5 + i * 0.1, 0.8 + i * 0.05, burn) * flicker;
    spark.visible = spark.material.opacity > 0.003;
  });
  parts.wash.material.opacity = 0.75 * burn * lowness;
  parts.wash.visible = parts.wash.material.opacity > 0.003;
  parts.wash.scale.setScalar(parts.wash.visible ? WASH.size : GONE);
}

///////////////
// The flight effect: the space leg, seen through the canopy
///////////////

export const SECONDS = { out: 8.0, home: 6.5 };
const SKY = 6000;                                   // the stars' shell
const STARS = 2200;
const MOTES = 320;                                  // the near motes that stream past the canopy
const DEEP = 900;                                   // how far ahead the motes reach
const BEHIND = 160;                                 // and how far behind the ship they run on before they go
const FADE = [450, 800];                            // a mote fades in from the second distance ahead to the first
const TUBE = [9, 140];                              // the motes' distance off the line of flight, clear of the wings and fin
const SPEED = 340;                                  // the burn's top speed, m/s
const RAMP = 0.12;                                  // the share of the burn spent speeding up, and slowing down
const STREAK = 0.03;                                // seconds of travel each mote's line is long
const ROLL = 0.55;                                  // how far the Lancer rolls as it pulls round, in radians
const PLANET = { r: 420, far: 5400, near: 620 };    // its radius, and how far off it is at the burn's start and end
const COAST = { lat: 0.35, lon: 2.6 };              // the point of its face turned up to the ship
// How far the ship has pitched over the planet, in radians, at p: [p, pitch] keys. At 0 the planet
// is well below and behind the nose (the climb out); by 0.5 it has come up under the nose; at 0.85
// it fills the lower half of the view ahead, its limb a little above the line of the nose.
const PITCH = [[0, -0.35], [0.3, 0.25], [0.55, 0.78], [0.85, 0.9], [1, 0.93]];
const SUN = new THREE.Vector3(0.45, 0.5, -0.74).normalize();  // in the sky's frame, before the pitch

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

// The pace at p, 0 to 1 of the top speed.
const pace = (p) => clamp(Math.min(p / RAMP, (1 - p) / RAMP, 1));

// The roll at p: one pull round, into it and out again, level at both ends.
export function roll(p) {
  const q = clamp(p);
  return ROLL * 16 * q * q * (1 - q) * (1 - q);
}

// How far the ship has pitched over the planet at p, going out (see PITCH).
function pitch(p) {
  const q = clamp(p);
  let i = 0;
  while (i < PITCH.length - 2 && q > PITCH[i + 1][0]) i += 1;
  const [[p0, a0], [p1, a1]] = [PITCH[i], PITCH[i + 1]];
  return a0 + (a1 - a0) * ease(p0, p1, q);
}

// How the burn lights the cockpit: the burner's orange from behind as it lights, then starlight,
// then the planet's blue going out; the planet's blue falling away coming home.
export function shine(p, outbound = true) {
  if (outbound) {
    const burner = 0.3 * (1 - ease(0.05, 0.3, p));
    return burner > 0.12 ? { amount: burner, color: '#FFB066' } : { amount: 0.1 + 0.25 * ease(0.45, 1, p), color: '#BFD8FF' };
  }
  return { amount: 0.1 + 0.25 * (1 - ease(0, 0.6, p)), color: '#BFD8FF' };
}

// A mote is one short line, its bright head leading and its dim tail trailing the way it came.
const moteVertex = `
attribute vec4 seed;
attribute float tail;
uniform float travel;
uniform float reach;
uniform float pace;
varying float vLight;
void main() {
  float along = mod(seed.z * ${(DEEP + BEHIND).toFixed(1)} + travel, ${(DEEP + BEHIND).toFixed(1)});
  float ahead = ${DEEP.toFixed(1)} - along;
  float z = -ahead - tail * reach;
  vec2 out_ = vec2(cos(seed.x), sin(seed.x)) * seed.y;
  float far = (1.0 - smoothstep(${FADE[0].toFixed(1)}, ${FADE[1].toFixed(1)}, ahead)) * (1.0 - smoothstep(${(BEHIND * 0.4).toFixed(1)}, ${(BEHIND * 0.95).toFixed(1)}, -ahead));
  vLight = (0.45 + 0.55 * seed.w) * far * (1.0 - 0.8 * tail) * (0.1 + 0.9 * pace);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(out_, z, 1.0);
}`;

const moteFragment = `
varying float vLight;
void main() {
  gl_FragColor = vec4(vec3(1.0, 0.94, 0.86) * vLight, 1.0);
}`;

// The planet's face: oceans, land and cloud wrapped round it, painted once and kept.
let painted = null;
function planetFace(pen, w, h) {
  const image = pen.createImageData(w, h);
  if (!image?.data) return;                         // a canvas that draws nothing, as the check has
  if (painted?.length === image.data.length) {
    image.data.set(painted);
    pen.putImageData(image, 0, 0);
    return;
  }
  const blobs = Array.from({ length: 12 }, (_, i) => [hash(i * 4 + 21) * Math.PI * 2, (hash(i * 4 + 22) - 0.5) * 2.2, 0.25 + 0.5 * hash(i * 4 + 23), hash(i * 4 + 24)]);
  const turn = blobs.map(([bl]) => Float32Array.from({ length: w }, (_, x) => Math.cos((x / w) * Math.PI * 2 - bl)));
  const edge = blobs.map(([, , size]) => Math.cos(size));
  for (let y = 0; y < h; y += 1) {
    const lat = (0.5 - y / h) * Math.PI;
    const up = blobs.map(([, bt]) => Math.sin(lat) * Math.sin(bt * 0.6));
    const round = blobs.map(([, bt]) => Math.cos(lat) * Math.cos(bt * 0.6));
    for (let x = 0; x < w; x += 1) {
      const lon = (x / w) * Math.PI * 2;
      let land = -0.55;
      for (let n = 0; n < blobs.length; n += 1) {
        const near = up[n] + round[n] * turn[n][x];
        if (near <= edge[n]) continue;
        land += (1 - Math.acos(Math.min(1, near)) / blobs[n][2]) * (0.6 + 0.6 * blobs[n][3]);
      }
      land += 0.12 * Math.sin(lon * 7 + lat * 5) * Math.sin(lat * 9 - lon * 3);
      const cloud = Math.max(0, Math.sin(lon * 4 + Math.sin(lat * 6) * 2) * Math.cos(lat * 5 + lon) - 0.35) * 1.4 + Math.max(0, Math.abs(lat) - 1.25) * 3;
      const shore = Math.min(1, Math.max(0, (land + 0.02) / 0.04));
      const high = Math.min(1, Math.max(0, (land - 0.42) / 0.06));
      let r = 20 + (70 - 20) * shore + (156 - 70) * high;
      let g = 58 + (98 - 58) * shore + (128 - 98) * high;
      let b = 124 + (58 - 124) * shore + (90 - 58) * high;
      const c = Math.min(1, cloud);
      r += (240 - r) * c;
      g += (244 - g) * c;
      b += (250 - b) * c;
      const i = (y * w + x) * 4;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = 255;
    }
  }
  painted = image.data.slice();
  pen.putImageData(image, 0, 0);
}

// The air at the planet's limb: a ring, clear in the middle, brightest at LIMB of the radius.
const LIMB = 0.88;
function airRing(pen, w, h) {
  const r = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,0)');
  r.addColorStop(LIMB - 0.10, 'rgba(255,255,255,0)');
  r.addColorStop(LIMB - 0.03, 'rgba(255,255,255,0.25)');
  r.addColorStop(LIMB, 'rgba(255,255,255,1)');
  r.addColorStop(LIMB + 0.03, 'rgba(255,255,255,0.25)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = r;
  pen.fillRect(0, 0, w, h);
}

export function create({ outbound = true } = {}) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000003');
  const carried = new THREE.Group();
  scene.add(carried);
  const sky = new THREE.Group();                    // what the ship pitches and rolls against: stars, planet, sun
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

  const sun = new THREE.DirectionalLight('#FFF2DC', 2.2);
  sun.position.copy(SUN).multiplyScalar(100);
  sky.add(sun);
  sky.add(sun.target);
  scene.add(new THREE.HemisphereLight('#26324A', '#05070C', 0.35));
  const disc = glow(sky, '#FFF0CE', 240, SUN.x * 5000, SUN.y * 5000, SUN.z * 5000, 0.9);
  disc.material.depthTest = true;

  const spread = new Float32Array(STARS * 3);
  const shades = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i += 1) {
    const u = 2 * hash(i * 3 + 31) - 1;
    const a = hash(i * 3 + 32) * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    spread.set([r * Math.cos(a) * SKY, u * SKY, r * Math.sin(a) * SKY], i * 3);
    const k = 0.3 + 0.7 * hash(i * 3 + 33) ** 2;
    shades.set([k, k * 0.96, k * 0.92], i * 3);
  }
  const field = keep(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const stars = new THREE.Points(field, keep(new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false, toneMapped: false })));
  stars.frustumCulled = false;
  sky.add(stars);

  const planet = new THREE.Group();
  sky.add(planet);
  const face = keep(canvasTex(512, 256, planetFace));
  const surface = keep(std('#FFFFFF', { rough: 0.85, flat: false }));
  surface.map = face;
  const ball = new THREE.Mesh(keep(new THREE.SphereGeometry(PLANET.r, 64, 32)), surface);
  const coast = new THREE.Vector3(-Math.cos(COAST.lon) * Math.cos(COAST.lat), Math.sin(COAST.lat), Math.sin(COAST.lon) * Math.cos(COAST.lat));
  ball.quaternion.setFromUnitVectors(coast, new THREE.Vector3(0, 1, 0));
  planet.add(ball);
  const air = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), keep(new THREE.MeshBasicMaterial({
    map: keep(canvasTex(256, 256, airRing)),
    color: '#8CC4FF',
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
  })));
  air.frustumCulled = false;
  planet.add(air);

  const seeds = new Float32Array(MOTES * 2 * 4);
  const tails = new Float32Array(MOTES * 2);
  for (let i = 0; i < MOTES; i += 1) {
    const seed = [hash(i * 5 + 201) * Math.PI * 2, TUBE[0] + (TUBE[1] - TUBE[0]) * hash(i * 5 + 202) ** 2, hash(i * 5 + 203), hash(i * 5 + 204)];
    seeds.set(seed, i * 8);
    seeds.set(seed, i * 8 + 4);
    tails.set([0, 1], i * 2);
  }
  const lines = keep(new THREE.BufferGeometry());
  lines.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 2 * 3), 3));
  lines.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  lines.setAttribute('tail', new THREE.BufferAttribute(tails, 1));
  const motes = new THREE.LineSegments(lines, keep(new THREE.ShaderMaterial({
    uniforms: { travel: { value: 0 }, reach: { value: 0 }, pace: { value: 0 } },
    vertexShader: moteVertex,
    fragmentShader: moteFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })));
  motes.frustumCulled = false;
  carried.add(motes);

  const eye = new THREE.Vector3();
  const place = (q) => {
    const k = ease(0, 1, q);
    const off = PLANET.far * (PLANET.near / PLANET.far) ** k;
    planet.position.set(0, -off, 0);
    sky.rotation.set(pitch(q), 0, roll(q));
    const limb = (PLANET.r * off) / Math.sqrt(off * off - PLANET.r * PLANET.r);
    air.scale.setScalar((2 * limb) / LIMB);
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
      motes.material.uniforms.travel.value = travelled(q, seconds);
      motes.material.uniforms.reach.value = Math.max(0.3, SPEED * pace(q) * STREAK);
      motes.material.uniforms.pace.value = pace(q);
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
