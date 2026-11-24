// The Wasp's flight: the two engines lighting and burning on the hull, and the burn to the planet
// as seen round the canopy (interior.flight, contract.md "Flying from inside").
//
// On the hull (plumes, engines): parked, both nozzles are cold and dark, a throat to look into
// (frames 05, 09). The master switch in the cockpit brings a faint glow up in the throats; at take
// off the plumes light and grow through the lift, a cyan-white core from the petalled nozzle
// (frame 40) in a white-violet sheath with a row of pink shock diamonds (frame 38), as long again
// as the tail once the Wasp is clear of the hangar; they ease back in orbit and as it lands. The
// red beacon on the fin flashes from the moment the master is on, the strobes from take-off; the
// ground-safety kit left on the berth (the streamers, the intake plugs) is gone once the engines
// light (design.md, "Lighting" and "The way aboard").
//
// Outside the windows (create): the Wasp has no jump drive, so this is a hard burn. The near stars
// stream past from rest to full pace, the system's star brightens ahead and up to the left, and over
// the second half the planet grows from a point to a world below the nose. The Wasp's own nacelles
// sit in the corners of the canopy the whole way with their plumes and diamonds burning, and a long
// white trail runs back from each (frame 37). Coming home it burns the same way, and the station's
// hangar mouth grows ahead as a warm glow until the Wasp is in the hangar.
//
// The effect is drawn in its own coordinates: the Wasp at the origin, its nose toward -z, built
// from plan.js measures as a stand-in (the nose, the pod, the beam, the nacelles, the boom) turned
// so it lines up with the hull the owner sees round the canopy on the berth. What it looks like
// depends on p alone: stars and motes are placed by a hash of their number.
import { THREE, std, basic, cyl, glow, canvasTex } from '../../../storyboard/rig.js';
import { kit as paintKit } from '../../../storyboard/shipkit.js';
import { BODY, POD, BEAM, BOOM, FIN, LAMPS, GLARE, PITOT } from './plan.js';
import { PAL, PAINT, clamp, ease, hash, smooth, skin, lathe, loft } from './kit.js';

export const SECONDS = { out: 9.0, home: 7.0 };

///////////////
// The plumes on the hull
///////////////

// One plume's measures at full burn: the core's and the sheath's length and radius at the nozzle,
// and the shock diamonds along it: how many, the first one's distance from the nozzle, their
// spacing and size.
export const PLUME = {
  core: { long: 2.6, r: 0.19, color: '#CFF0FF' },
  sheath: { long: 4.2, r: 0.27, color: '#A9B8FF' },
  diamonds: { count: 5, first: 0.55, step: 0.62, size: 0.42, color: '#FF9AD5' },
  throat: { cold: '#141619', hot: '#DDF4FF' },
};

// How hard the engines burn, 0 to 1, from what the ship is doing (drive) and whether the master is
// on: dark on the berth, a glow in the throats with the master on, lit and growing through the
// lift, full through the jump, easing to a cruise in orbit and back down as it lands.
export function level(drive = {}, master = false) {
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);
  if (phase === 'docked') return master ? 0.06 : 0;
  if (phase === 'lift') return 0.25 + 0.75 * smooth(flight);
  if (phase === 'land') return 0.2 + 0.6 * flight;
  if (phase === 'orbit') return 0.3;
  if (phase === 'drop') return 0.6;
  return 1;
}

// A cone of light along -z from the nozzle: an open cone, its wide end at the nozzle, additive.
function cone(parent, r, long, color) {
  const geometry = new THREE.CylinderGeometry(0.001, r, long, 12, 1, true);
  geometry.translate(0, long / 2, 0);
  geometry.rotateX(-Math.PI / 2);                    // its wide end at the origin, the point at -z
  const mesh = new THREE.Mesh(geometry, basic(color, { additive: true, opacity: 0, fog: false, side: THREE.DoubleSide }));
  mesh.visible = false;
  parent.add(mesh);
  return mesh;
}

// One plume at a nozzle [x, y, z]: the lit disc in its throat, the core, the sheath, the diamonds
// and a glow at its mouth. Unseen until set().
export function plume(parent, at) {
  const group = new THREE.Group();
  group.position.set(...at);
  parent.add(group);
  const throat = cyl(group, POD.throat, POD.throat, 0.02, basic(PLUME.throat.cold, { fog: false }), 0, 0, 0.12, 14, false);
  throat.rotation.x = Math.PI / 2;
  const core = cone(group, PLUME.core.r, 1, PLUME.core.color);
  const sheath = cone(group, PLUME.sheath.r, 1, PLUME.sheath.color);
  const diamonds = [];
  for (let i = 0; i < PLUME.diamonds.count; i += 1) {
    const spot = glow(group, PLUME.diamonds.color, PLUME.diamonds.size, 0, 0, -(PLUME.diamonds.first + i * PLUME.diamonds.step), 0);
    spot.visible = false;
    diamonds.push(spot);
  }
  const mouth = glow(group, PLUME.core.color, 1.2, 0, 0, -0.15, 0);
  mouth.visible = false;
  return { group, throat, core, sheath, diamonds, mouth, cold: new THREE.Color(PLUME.throat.cold), hot: new THREE.Color(PLUME.throat.hot) };
}

// Set a plume to burn at `power` (0 to 1) at time t: the throat warms first, the core and sheath
// grow out of the nozzle, the diamonds come up one by one from the nozzle as it builds, and all of
// it flickers a little.
export function burnAt(p, power, t = 0, seed = 0) {
  if (!p) return;
  const on = clamp(power);
  p.throat.material.color.copy(p.cold).lerp(p.hot, clamp(on * 4));
  const lit = clamp((on - 0.1) / 0.9);
  const flicker = 1 + 0.06 * Math.sin(t * 37 + seed) + 0.04 * Math.sin(t * 61 + seed * 2);
  for (const [mesh, spec, strength] of [[p.core, PLUME.core, 0.9], [p.sheath, PLUME.sheath, 0.45]]) {
    mesh.material.opacity = strength * lit;
    mesh.visible = lit > 0.004;
    mesh.scale.set(0.6 + 0.4 * lit, 0.6 + 0.4 * lit, Math.max(0.01, spec.long * lit * flicker));
  }
  const reach = PLUME.core.long * lit;
  p.diamonds.forEach((spot, i) => {
    const along = PLUME.diamonds.first + i * PLUME.diamonds.step;
    const shown = clamp((reach - along) / 0.4) * clamp((lit - 0.35) / 0.4);
    spot.material.opacity = 0.85 * shown * (0.85 + 0.15 * Math.sin(t * 23 + i * 1.7 + seed));
    spot.visible = shown > 0.004;
    spot.position.z = -along * flicker;
  });
  p.mouth.material.opacity = 0.8 * clamp(on * 3);
  p.mouth.scale.setScalar(0.6 + 1.6 * on);
  p.mouth.visible = on > 0.004;
}

// The plumes on the hull, one at each nacelle's nozzle. Built with the hull; unseen while parked.
export function plumes(g) {
  const made = [-1, 1].map((side) => plume(g, [side * POD.x, POD.y, POD.z0]));
  for (const p of made) burnAt(p, 0);
  return { plumes: made, engineState: { level: -1 } };
}

// Every frame aboard: the plumes from what the ship is doing and the master switch (inner.cockpit
// .master, the cockpit's own state), the beacon and the strobes, and the ground-safety kit put away
// once the engines light. What it lights is what the hull's parts return by these names, any of
// them missing then skipped: parts.lamps { beacon, strobes: [], landing }, parts.covers (groups).
export function engines(parts, drive = {}, inner = null) {
  if (!parts?.plumes) return;
  const t = drive.t ?? 0;
  const master = !!inner?.cockpit?.master;
  const power = level(drive, master);
  parts.plumes.forEach((p, i) => burnAt(p, power, t, i * 1.3));
  const flying = (drive.phase ?? 'docked') !== 'docked';
  const lamps = parts.lamps ?? {};
  if (lamps.beacon) lamps.beacon.visible = (master || flying) && t % 1.1 < 0.12;
  for (const strobe of lamps.strobes ?? []) strobe.visible = flying && (t % 1.3 < 0.05 || (t % 1.3 > 0.14 && t % 1.3 < 0.19));
  if (lamps.landing) lamps.landing.visible = flying || master;
  for (const cover of parts.covers ?? []) cover.visible = !flying && !master;
}

///////////////
// The burn outside the windows
///////////////

const SKY = 1500;                                   // the far stars' shell
const STARS = 1800;
const MOTES = 280;                                  // the near stars that stream past
const DEEP = 900;                                   // how far ahead they reach
const BEHIND = 200;                                 // how far behind they run on, fading, before they go round again
const FADE = [450, 800];                            // a mote fades in from the second distance ahead to the first
const TUBE = [14, 200];                             // the motes' distance off the line ahead, clear of the nacelles
const SPEED = 280;                                  // the burn's top pace, m/s
const RAMP = 0.18;                                  // the share of the burn spent speeding up, and slowing down
const STREAK = 0.02;                                // seconds of travel each mote's line is long
const ROLL = 0.18;                                  // how far the Wasp rolls into its turn and out, in radians
const TRAIL = { long: 60, r: 0.5 };                 // each nacelle's white trail behind it
// The planet ahead and below the nose, outbound: how far it is at the burn's start and end, its
// radius, and when it shows; the system's star, ahead and up to the left.
const PLANET = { r: 420, far: 6000, near: 900, way: new THREE.Vector3(0.05, -0.32, -1).normalize(), from: 0.35 };
const SUN = new THREE.Vector3(0.45, 0.4, -0.8).normalize();
// Coming home: the hangar mouth ahead, a warm glow that grows from a point as the burn slows.
const MOUTH = { far: 2500, near: 220, size: 80, color: '#FFD9A6' };

const pace = (p) => clamp(Math.min(p / RAMP, (1 - p) / RAMP, 1));

// How far the Wasp has come at p, in metres, over a burn of `seconds`: speeding up evenly over the
// first RAMP of it, flat out, and slowing evenly over the last.
export function travelled(p, seconds) {
  const v = SPEED * seconds;
  const q = clamp(p);
  if (q < RAMP) return (v * q * q) / (2 * RAMP);
  if (q <= 1 - RAMP) return v * (RAMP / 2 + q - RAMP);
  return v * (1 - RAMP) - (v * (1 - q) * (1 - q)) / (2 * RAMP);
}

// The roll at p: into the turn and out again, level at both ends.
export const bank = (p) => ROLL * 16 * clamp(p) ** 2 * (1 - clamp(p)) ** 2;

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
  gl_FragColor = vec4(vec3(0.9, 0.94, 1.0) * vLight, 1.0);
}`;

// The planet's face: sea, land in a few round continents, and cloud, by a hash.
function planetFace(pen, w, h) {
  const image = pen.createImageData?.(w, h);
  if (!image?.data) return;                         // a canvas that draws nothing, as the check has
  const blobs = Array.from({ length: 12 }, (_, i) => [hash(i * 4 + 1) * Math.PI * 2, (hash(i * 4 + 2) - 0.5) * 2.2, 0.25 + 0.45 * hash(i * 4 + 3)]);
  for (let y = 0; y < h; y += 1) {
    const lat = (0.5 - y / h) * Math.PI;
    for (let x = 0; x < w; x += 1) {
      const lon = (x / w) * Math.PI * 2;
      let land = -0.5;
      for (const [bl, bt, size] of blobs) {
        const near = Math.sin(lat) * Math.sin(bt * 0.6) + Math.cos(lat) * Math.cos(bt * 0.6) * Math.cos(lon - bl);
        land += Math.max(0, 1 - Math.acos(Math.min(1, near)) / size);
      }
      const cloud = Math.max(0, Math.sin(lon * 3 + Math.sin(lat * 7) * 2) * Math.cos(lat * 6 + lon) - 0.4) * 1.5;
      const shore = clamp((land + 0.02) / 0.04);
      let r = 24 + 60 * shore;
      let g = 60 + 50 * shore;
      let b = 130 - 70 * shore;
      const c = Math.min(1, cloud);
      r += (240 - r) * c;
      g += (244 - g) * c;
      b += (250 - b) * c;
      const i = (y * w + x) * 4;
      image.data.set([r, g, b, 255], i);
    }
  }
  pen.putImageData(image, 0, 0);
}

// The Wasp itself as the effect flies it, from plan.js: the pod, the boom, the beam, the nacelles
// and the fin, in the hull's coordinates, with its plumes. Turned to face -z by its caller.
function standIn(m) {
  const ship = new THREE.Group();
  ship.name = 'wasp-standin';
  const rings = [...BODY].reverse().map(([z]) => Array.from({ length: 24 }, (_, j) => skin(z, (j / 24) * Math.PI * 2)));
  ship.add(loft(rings, m.hull));
  // The nose as the berth shows it from the seat: the black anti-glare panel over its top from the
  // coaming forward (markings.js), just proud of the skin, and the pitot boom from its tip.
  const zs = [GLARE.z0 + 0.02, 1.70, 1.98, 2.25, 2.50, GLARE.z1];
  const cap = zs.map((z) => Array.from({ length: 9 }, (_, j) => {
    const [x, y] = skin(z, -0.8 + (j / 8) * 1.6);
    return [x * 1.01, y + 0.004, z];
  }));
  const black = std('#1E2126', { rough: 0.9 });
  black.side = THREE.DoubleSide;
  ship.add(loft(cap, black, null, false));
  const pitot = cyl(ship, PITOT.r, PITOT.r, PITOT.tip[2] - PITOT.root[2], m.dark, PITOT.root[0], PITOT.root[1], (PITOT.root[2] + PITOT.tip[2]) / 2, 8, false);
  pitot.rotation.x = Math.PI / 2;
  const boom = cyl(ship, BOOM.r1, BOOM.r0, BOOM.z0 - BOOM.z1, m.hull, 0, (BOOM.y0 + BOOM.y1) / 2, (BOOM.z0 + BOOM.z1) / 2, 10, false);
  boom.rotation.x = Math.PI / 2;
  const fin = new THREE.Shape(FIN.outline.map(([z, y]) => new THREE.Vector2(z, y)));
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(fin, { depth: FIN.thick, bevelEnabled: false }), m.accent);
  blade.rotation.y = -Math.PI / 2;
  blade.position.x = FIN.thick / 2;
  ship.add(blade);
  for (const side of [-1, 1]) {
    const outline = new THREE.Shape(BEAM.plan.map(([x, z]) => new THREE.Vector2(side * x, -z)));
    const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: BEAM.root.thick * 0.7, bevelEnabled: false }), m.plate);
    slab.rotation.x = -Math.PI / 2;
    slab.position.y = BEAM.root.y - BEAM.root.thick * 0.35;
    ship.add(slab);
    const x = side * POD.x;
    lathe(ship, [[POD.throat, POD.z0], [POD.r * 0.9, POD.z0 + 0.25], [POD.r, POD.z0 + 0.8], [POD.r, POD.z1 - 0.5], [POD.r * 0.92, POD.z1]], m.accent, x, POD.y, 14);
    lathe(ship, [[POD.r * 0.96, POD.z1 - 0.02], [POD.r * 0.96, POD.z1 + 0.02]], m.dark, x, POD.y, 14);
  }
  const burners = [-1, 1].map((side) => plume(ship, [side * POD.x, POD.y, POD.z0]));
  const trails = [-1, 1].map((side) => {
    const trail = cone(ship, TRAIL.r, TRAIL.long, '#F4F6FF');
    trail.position.set(side * POD.x, POD.y, POD.z0 - PLUME.sheath.long * 0.5);
    return trail;
  });
  for (const [, lamp] of Object.entries(LAMPS)) {
    if (lamp === LAMPS.landing) continue;
    glow(ship, lamp.color, 0.9, ...lamp.at, 0.9);
  }
  ship.rotation.y = Math.PI;                         // the hull's +z nose to the effect's -z
  return { ship, burners, trails };
}

export function create({ outbound = true } = {}) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000004');
  scene.add(new THREE.HemisphereLight('#C8D2E0', '#1A1E24', 1.0));
  const key = new THREE.DirectionalLight('#FFF2DC', 1.6);
  key.position.copy(SUN).multiplyScalar(100);
  scene.add(key);
  const geometries = [];
  const materials = [];
  const textures = [];
  const keep = (thing) => {
    if (thing.isBufferGeometry) geometries.push(thing);
    else if (thing.isTexture) textures.push(thing);
    else materials.push(thing);
    return thing;
  };

  // What is carried with the eye, and in it the sky the Wasp banks against.
  const carried = new THREE.Group();
  scene.add(carried);
  const sky = new THREE.Group();
  sky.rotation.order = 'ZYX';
  carried.add(sky);

  // The far stars, all round.
  const spread = new Float32Array(STARS * 3);
  const shades = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i += 1) {
    const u = 2 * hash(i * 3 + 11) - 1;
    const a = hash(i * 3 + 12) * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    spread.set([r * Math.cos(a) * SKY, u * SKY, r * Math.sin(a) * SKY], i * 3);
    const k = 0.3 + 0.7 * hash(i * 3 + 13) ** 2;
    shades.set([k * 0.92, k * 0.95, k], i * 3);
  }
  const field = keep(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const stars = new THREE.Points(field, keep(new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false, toneMapped: false })));
  stars.frustumCulled = false;
  sky.add(stars);

  // The system's star, and the planet ahead (outbound) or the hangar mouth's glow (home).
  const star = glow(sky, '#FFF1D2', 80, SUN.x * 2000, SUN.y * 2000, SUN.z * 2000, 0.9);
  star.material.depthTest = true;
  const surface = keep(std('#FFFFFF', { rough: 0.85, flat: false }));
  surface.map = keep(canvasTex(512, 256, planetFace));
  const planet = new THREE.Mesh(keep(new THREE.SphereGeometry(PLANET.r, 48, 32)), surface);
  planet.rotation.set(0.4, 0.9, 0.1);
  planet.visible = false;
  sky.add(planet);
  const sun = new THREE.DirectionalLight('#FFF4E0', 2.0);
  sun.position.copy(SUN).multiplyScalar(5000);
  sky.add(sun);
  const mouth = glow(sky, MOUTH.color, MOUTH.size, 0, 0, -MOUTH.far, 0);

  // The near stars: short lines along the way ahead, round it on every side.
  const seeds = new Float32Array(MOTES * 2 * 4);
  const tails = new Float32Array(MOTES * 2);
  for (let i = 0; i < MOTES; i += 1) {
    const seed = [hash(i * 5 + 101) * Math.PI * 2, TUBE[0] + (TUBE[1] - TUBE[0]) * hash(i * 5 + 102) ** 1.6, hash(i * 5 + 103), hash(i * 5 + 104)];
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

  // The Wasp itself, at the origin, its nacelles and plumes in the corners of the canopy.
  const own = standIn(paintKit(PAL.accent, PAINT));
  scene.add(own.ship);

  const eye = new THREE.Vector3();
  return {
    scene,
    seconds,
    depth: { near: 0.1, far: 8000 },
    frame(p, camera, out = outbound) {
      const q = clamp(p);
      const t = q * seconds;
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      sky.rotation.set(0, 0, bank(q));
      const now = pace(q);
      motes.material.uniforms.travel.value = travelled(q, seconds);
      motes.material.uniforms.reach.value = Math.max(0.3, SPEED * now * STREAK);
      motes.material.uniforms.pace.value = now;
      // The burn: full from the start, a little harder while speeding up.
      const power = 0.85 + 0.15 * (1 - now) * (q < 0.5 ? 1 : 0);
      own.burners.forEach((b, i) => burnAt(b, power, t, i * 1.3));
      for (const trail of own.trails) {
        trail.material.opacity = 0.16 * ease(0, 0.15, q);
        trail.visible = out;
      }
      if (out) {
        mouth.visible = false;
        const k = clamp((q - PLANET.from) / (1 - PLANET.from));
        const off = PLANET.far * (PLANET.near / PLANET.far) ** smooth(k);
        planet.position.copy(PLANET.way).multiplyScalar(off + PLANET.r);
        planet.visible = q > PLANET.from;
        star.material.opacity = 0.4 + 0.5 * ease(0, 0.5, q);
      } else {
        planet.visible = false;
        const k = ease(0.3, 1, q);
        mouth.visible = k > 0;
        mouth.position.set(0, -4, -(MOUTH.far - (MOUTH.far - MOUTH.near) * k));
        mouth.material.opacity = 0.9 * k;
        star.material.opacity = 0.5 * (1 - k);
      }
    },
    dispose() {
      // The sprites' picture is rig.js's own, shared by every sprite: only their materials go.
      const gone = new Set([...geometries, ...materials]);
      scene.traverse((child) => {
        if (child.geometry && !child.isSprite) gone.add(child.geometry);
        for (const material of [child.material ?? []].flat()) gone.add(material);
      });
      for (const thing of gone) thing.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
