// The sublight run, as seen through the TIE fighter's octagon window: what lies outside the ship
// from the moment it clears the hangar until it comes out at the planet, or back at the station
// (interior.flight, contract.md, "Flying from inside"). A TIE has no hyperdrive, so there is no
// jump: the far stars hold still and turn a little as the ship banks onto its heading, the near
// ones slide past the window, and two wingmen hold formation ahead. Going out, the system's star
// brightens ahead and the planet grows over it, a black disc with a thin backlit rim, until it
// fills the octagon; the wingmen peel away before the arrival. The wingmen are TIE/ln as the
// frames show them from astern (14, 16): the flat-topped wings with their pale frames, six spars
// and hub, the wedge pylons, the ball's after face with its six-sided opening and two small red
// lamps low on it. No engine glow is seen from behind in any frame. Coming home, the station's dark
// flank rises ahead with a few lit points, and the hangar mouth, the world's own (world/deck.js:
// a wide, low opening in a grey frame lined with pale blue lamps), grows in the middle of it until
// it spans the window, the hangar seen through it in depth: the warm deck running in with its
// lanes, the roof's lamp rows, the bays down either side and the far wall.
//
// It is drawn in its own coordinates: the ship at the origin, its nose toward -z. Everything is
// carried along with the eye that looks at it. What it looks like depends on p alone: stars, motes
// and lamps are placed by a hash of their number, and each picture sets only a few numbers.
import { THREE, std, glow, canvasTex } from '../../../storyboard/rig.js';
import { PAL, PAINT, hash, solarFace } from './kit.js';
import { HEX, HZ, RV, R, CY, WX, PANEL, FRAME, PYLON, STERN } from './plan.js';

export const SECONDS = { out: 7.5, home: 6.0 };
const SKY = 1500;                                   // the far stars' shell
const STARS = 1800;
const MOTES = 240;                                  // the near stars that slide past
const DEEP = 900;                                   // how far ahead the motes reach
const NEAR = 6;                                     // and the nearest
const FADE = [450, 800];                            // a mote fades in from the second distance to the first: far off they would bunch at the middle
const TUBE = [24, 220];                             // the motes' distance off the line ahead
const SPEED = 260;                                  // the run's top speed, m/s
const RAMP = 0.15;                                  // the share of the run spent speeding up, and slowing down
const STREAK = 0.011;                               // seconds of travel each mote's line is long: under 3 m at full speed, a dash
const BANK = { roll: 0.25, yaw: 0.1 };              // the ship rolls into its turn and out again, and comes round this far
// The planet: how far, when it shows, and its width at the end.
const PLANET = { at: 1000, from: 0.55, wide: (26 * Math.PI) / 180 };
const SUN = new THREE.Vector3(-0.12, 0.11, -1).normalize();
// The station, coming home: when it shows, how far off the mouth is when the ship stops, and the
// mouth itself, as world/deck.js builds it: the opening 128 by 25 m, the frame round it 170 by
// 32, its foot a little under the line the ship comes in on (sorties.js flies in 8 m over the
// hangar's lanes). The flank is a great curved wall whose skyline stands this far over the mouth.
const STATION = { from: 0.4, close: 125, mouth: [128, 25], frame: [170, 32], below: 6, skyline: 300, round: 8000, deep: 170 };
const TILE = 64;                                    // metres of the flank's plating in one tile of its picture
const SLOTS = [                                     // the wingmen: where each holds formation, its bob's phase and its side
  { at: [-14, 2.5, -44], phase: 0.3, side: -1 },
  { at: [16, -1.5, -50], phase: 1.7, side: 1 },
];

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// How far the ship has come at p, in metres, over a run of `seconds`: speeding up evenly over the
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

// How the ship lies against the sky at p: the roll in and out of the bank, and the heading it has
// still to come round, which is none at the end, so the planet or the hangar is dead ahead.
export function bank(p) {
  const q = clamp(p);
  return { roll: BANK.roll * Math.sin(Math.PI * q), yaw: BANK.yaw * (ease(0, 1, q) - 1) };
}

// How the run lights a room that looks out on it: a cool starlight, warming to the hangar's glow
// as the mouth fills the window on the way home.
export function shine(p, outbound = true) {
  if (outbound) return { amount: 0.08 + 0.12 * ease(0.55, 1, p), color: '#E8E2D0' };
  return { amount: 0.08 + 0.5 * ease(0.6, 1, p), color: '#FFD7A0' };
}

// A mote is one short line from its point back toward the eye. It fades in far off and out again
// before it comes close, where its line would sweep across half the window, and it is dimmer the
// slower the ship goes (`pace`), so at rest it is no star on the planet's night side. `wall` is how
// far ahead the station's flank stands: nothing beyond it shows.
const moteVertex = `
attribute vec4 seed;
attribute float tail;
uniform float travel;
uniform float reach;
uniform float wall;
uniform float pace;
varying float vLight;
void main() {
  float ahead = mod(seed.z * ${DEEP.toFixed(1)} - travel, ${DEEP.toFixed(1)});
  float z = -(${NEAR.toFixed(1)} + ahead) + tail * reach;
  vec2 out_ = vec2(cos(seed.x), sin(seed.x)) * seed.y;
  vLight = (0.45 + 0.55 * seed.w) * (1.0 - smoothstep(${FADE[0].toFixed(1)}, ${FADE[1].toFixed(1)}, ahead)) * smoothstep(10.0, 70.0, ahead) * (1.0 - 0.8 * tail) * (0.15 + 0.85 * pace);
  vLight *= 1.0 - smoothstep(wall - 40.0, wall, -z);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(out_, z, 1.0);
}`;

const moteFragment = `
varying float vLight;
void main() {
  gl_FragColor = vec4(vec3(0.9, 0.93, 1.0) * vLight, 1.0);
}`;

// ---- pictures ----

// A wing's face, as the hull's: the dark ribbed panels, the pale rim round the edge, the six broad
// spars from the hub to the corners, and the six-sided hub with its corners fore and aft.
function wingFace(pen, w, h) {
  solarFace(pen, w, h);
  const at = ([z, y], s = 1) => [w / 2 + (z / HZ) * s * (w / 2), h / 2 - (y / RV) * s * (h / 2)];
  const metre = w / (2 * HZ);                       // canvas pixels a metre
  pen.strokeStyle = PAL.plate;
  pen.lineJoin = 'miter';
  pen.lineWidth = FRAME.spar * metre;
  for (const corner of HEX) {
    pen.beginPath();
    pen.moveTo(w / 2, h / 2);
    pen.lineTo(...at(corner, 0.98));
    pen.stroke();
  }
  pen.lineWidth = 2 * FRAME.rim * metre;            // half of it falls outside the canvas's wing
  pen.beginPath();
  HEX.forEach((corner, i) => (i ? pen.lineTo(...at(corner)) : pen.moveTo(...at(corner))));
  pen.closePath();
  pen.stroke();
  const hex = (r, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    for (let k = 0; k < 6; k += 1) {
      const a = (k * Math.PI) / 3;
      const x = w / 2 + Math.cos(a) * r * metre;
      const y = h / 2 - Math.sin(a) * r * (h / (2 * RV));
      if (k) pen.lineTo(x, y);
      else pen.moveTo(x, y);
    }
    pen.closePath();
    pen.fill();
  };
  hex(FRAME.hub, PAL.plate);
  hex(FRAME.hubInner, PAL.hull);
  pen.fillStyle = PAL.dark;
  pen.beginPath();
  pen.arc(w / 2, h / 2, FRAME.boss * 0.5 * metre, 0, Math.PI * 2);
  pen.fill();
}

// One tile of the station's plating, TILE metres a side: plates in close, dark greys, some split
// into four smaller ones, darker seams, a few recessed slots. Dark and quiet: the flank is lit only
// by the stars and its own lamps, and the mouth's frame must stand out against it.
function plating(pen, w, h) {
  pen.fillStyle = '#0D0F12';
  pen.fillRect(0, 0, w, h);
  const n = 4;
  const s = w / n;
  const plate = (x, y, size, seed) => {
    const k = Math.round(22 + 6 * hash(seed));
    pen.fillStyle = `rgb(${k}, ${k + 2}, ${k + 5})`;
    pen.fillRect(x + 1, y + 1, size - 2, size - 2);
  };
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const seed = i * 13 + j * 7 + 901;
      if (hash(seed + 3) > 0.7) {
        for (let k = 0; k < 4; k += 1) plate(i * s + (k % 2) * (s / 2), j * s + Math.floor(k / 2) * (s / 2), s / 2, seed + k * 17);
      } else {
        plate(i * s, j * s, s, seed);
      }
      if (hash(i * 5 + j * 11 + 907) > 0.75) {
        pen.fillStyle = '#101215';
        pen.fillRect(i * s + s * 0.15, j * s + s * 0.44, s * 0.7, s * 0.06);
      }
    }
  }
}

// The hangar's deck seen from the mouth, its far end at the top: the warm floor under the floods,
// brighter toward the mouth, the lane lines running in, the pools of the bay floods along its
// sides, and the command dais's pale blue holo in its middle.
function hangarDeck(pen, w, h) {
  const floor = pen.createLinearGradient(0, 0, 0, h);
  floor.addColorStop(0, '#8A6C48');
  floor.addColorStop(1, '#E2BE88');
  pen.fillStyle = floor;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255, 236, 190, 0.85)';
  for (const x of [0.3, 0.7]) for (let y = 0; y < h; y += 26) pen.fillRect(w * x - 2, y, 4, 14);
  for (const side of [0.06, 0.94]) {
    for (let k = 0; k < 5; k += 1) {
      const y = h * (0.1 + 0.2 * k);
      const pool = pen.createRadialGradient(w * side, y, 0, w * side, y, w * 0.14);
      pool.addColorStop(0, 'rgba(255, 238, 205, 0.55)');
      pool.addColorStop(1, 'rgba(255, 238, 205, 0)');
      pen.fillStyle = pool;
      pen.fillRect(0, 0, w, h);
    }
  }
  const holo = pen.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, w * 0.06);
  holo.addColorStop(0, 'rgba(159, 216, 255, 0.95)');
  holo.addColorStop(1, 'rgba(159, 216, 255, 0)');
  pen.fillStyle = holo;
  pen.fillRect(0, 0, w, h);
}

// A side of the hangar, the mouth at the left: the bays' lit openings in a row under a dark wall.
function hangarSide(pen, w, h) {
  pen.fillStyle = '#4A3C2E';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 5; k += 1) {
    const x = w * (0.06 + 0.19 * k);
    const bay = pen.createLinearGradient(0, h * 0.3, 0, h);
    bay.addColorStop(0, '#7A6248');
    bay.addColorStop(1, '#D8B888');
    pen.fillStyle = bay;
    pen.fillRect(x, h * 0.32, w * 0.14, h * 0.68);
    pen.fillStyle = '#FFF2DA';
    pen.fillRect(x, h * 0.3, w * 0.14, h * 0.025);
  }
}

// The roof: dark plating crossed by the lamp troughs.
function hangarRoof(pen, w, h) {
  pen.fillStyle = '#231E19';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#3A3128';
  for (let k = 1; k < 8; k += 1) pen.fillRect(0, (h * k) / 8 - 2, w, 4);
}

// The far wall: plates in the floods' light and the lit doorway of the stores in its middle.
function hangarEnd(pen, w, h) {
  pen.fillStyle = '#8C7253';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#7A6248';
  for (let k = 1; k < 6; k += 1) pen.fillRect((w * k) / 6 - 1, 0, 2, h);
  pen.fillStyle = '#FFE4B8';
  pen.fillRect(w * 0.44, h * 0.35, w * 0.12, h * 0.65);
}

// ---- the wingmen ----

// The wing: a six-sided plate PANEL thick, its two faces drawn with wingFace and its edge in the
// hull's grey. Corners as HEX, lying across x.
function wingShape() {
  const at = [];
  const uv = [];
  const corner = (i, x) => {
    const [z, y] = HEX[i % 6];
    at.push(x, y, z);
    uv.push(0.5 + z / (2 * HZ), 0.5 + y / (2 * RV));
  };
  const middle = (x) => {
    at.push(x, 0, 0);
    uv.push(0.5, 0.5);
  };
  const h = PANEL / 2;
  for (let i = 0; i < 6; i += 1) {
    middle(h);
    corner(i, h);
    corner(i + 1, h);
    middle(-h);
    corner(i + 1, -h);
    corner(i, -h);
  }
  for (let i = 0; i < 6; i += 1) {
    corner(i, h);
    corner(i, -h);
    corner(i + 1, h);
    corner(i + 1, h);
    corner(i, -h);
    corner(i + 1, -h);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.computeVertexNormals();
  shape.addGroup(0, 36, 0);
  shape.addGroup(36, 36, 1);
  return shape;
}

// The ball, few-sided but shaded round: each corner's normal points out from the middle.
function roundBall() {
  const shape = new THREE.IcosahedronGeometry(R, 1);
  const at = shape.attributes.position;
  const out = new THREE.Vector3();
  const normals = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i += 1) normals.set(out.fromBufferAttribute(at, i).normalize().toArray(), i * 3);
  shape.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return shape;
}

// A box from x0 to x1 along x whose [tall, deep] section goes from `root` at x0 to `tip` at x1:
// a pylon's flat-plated wedge.
function wedge(x0, x1, root, tip) {
  const shape = new THREE.BoxGeometry(1, 1, 1);
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    const far = at.getX(i) > 0;
    const [tall, deep] = far ? tip : root;
    at.setXYZ(i, far ? x1 : x0, at.getY(i) * tall, at.getZ(i) * deep);
  }
  shape.computeVertexNormals();
  return shape;
}

// The shapes both wingmen are built from, and their materials: the ball, its after face's boss
// and six-sided opening, the two small red lamps low on it, the wedge pylons with their blocks and
// cuffs, and the wings. About 250 triangles a ship.
function wingmanKit(keep) {
  const face = keep(canvasTex(256, 312, wingFace));
  return {
    ball: keep(roundBall()),
    boss: keep(new THREE.CylinderGeometry(STERN.boss, STERN.boss, STERN.rise * 2, 16).rotateX(Math.PI / 2)),
    opening: keep(new THREE.CircleGeometry(STERN.opening, 6)),
    lamp: keep(new THREE.CircleGeometry(STERN.lamp * 1.4, 8)),
    red: keep(new THREE.MeshBasicMaterial({ color: PAL.red, toneMapped: false })),
    pylon: keep(wedge(PYLON.from, PYLON.shoe.at, PYLON.root, PYLON.tip)),
    block: keep(new THREE.BoxGeometry(...PYLON.block.size)),
    cuff: keep(new THREE.CylinderGeometry(PYLON.cuff.r, PYLON.cuff.r, PYLON.cuff.long, 10).rotateZ(Math.PI / 2)),
    shoe: keep(new THREE.BoxGeometry(...PYLON.shoe.size)),
    wing: keep(wingShape()),
    hull: keep(std(PAINT.hull, { rough: PAINT.rough, metal: PAINT.metal, flat: false })),
    plate: keep(std(PAINT.plate, { rough: PAINT.rough, metal: PAINT.metal })),
    dark: keep(std(PAL.dark, { rough: 0.5 })),
    face: keep(new THREE.MeshStandardMaterial({ map: face, roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide, flatShading: true })),
    edge: keep(std(PAINT.plate, { rough: PAINT.rough, metal: PAINT.metal, side: THREE.DoubleSide })),
  };
}

// A wingman: a TIE/ln, nose toward -z, seen from astern: the ball, its after face (the boss, the
// six-sided opening, the two red lamps low on the ball and their faint glow), the pylons with
// their blocks and cuffs, and the two wings.
function wingman(kit) {
  const ship = new THREE.Group();
  ship.rotation.order = 'YXZ';
  ship.add(new THREE.Mesh(kit.ball, kit.hull));
  const boss = new THREE.Mesh(kit.boss, kit.plate);
  boss.position.z = R;
  ship.add(boss);
  const opening = new THREE.Mesh(kit.opening, kit.dark);
  opening.position.z = R + STERN.rise + 0.005;
  ship.add(opening);
  for (const [x, y, z] of STERN.lamps) {
    const lamp = new THREE.Mesh(kit.lamp, kit.red);
    lamp.position.set(x, y - CY, -z + 0.01);
    ship.add(lamp);
    glow(ship, PAL.red, 0.22, x, y - CY, -z + 0.06, 0.5).renderOrder = 7;
  }
  for (const side of [-1, 1]) {
    const pylon = new THREE.Mesh(kit.pylon, kit.plate);
    pylon.rotation.y = side < 0 ? Math.PI : 0;
    ship.add(pylon);
    const block = new THREE.Mesh(kit.block, kit.plate);
    block.position.x = side * PYLON.block.at;
    ship.add(block);
    const cuff = new THREE.Mesh(kit.cuff, kit.hull);
    cuff.position.x = side * (PYLON.to + PYLON.cuff.long / 2);
    ship.add(cuff);
    const shoe = new THREE.Mesh(kit.shoe, kit.plate);
    shoe.position.x = side * PYLON.shoe.at;
    ship.add(shoe);
    const wing = new THREE.Mesh(kit.wing, [kit.face, kit.edge]);
    wing.position.x = side * WX;
    ship.add(wing);
  }
  return ship;
}

// Where each wingman flies at p, and how it is turned: formation off either side ahead, bobbing a
// little; outbound they bank away and climb out of view before the arrival.
function fly(ship, slot, p, seconds, outbound) {
  const t = p * seconds;
  const off = outbound ? ease(0.7, 0.85, p) : 0;
  ship.position.set(
    slot.at[0] + slot.side * 70 * off * off,
    slot.at[1] + 0.6 * Math.sin(t * 1.3 + slot.phase) + 55 * off * off,
    slot.at[2] + 0.8 * Math.sin(t * 0.7 + slot.phase * 2) - 30 * off,
  );
  ship.rotation.set(0.25 * off, -slot.side * 0.3 * off, slot.side * (-0.06 * Math.sin(t * 0.9 + slot.phase) - 0.9 * off));
  ship.visible = off < 0.999;
}

export function create({ outbound = true } = {}) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000004');
  scene.add(new THREE.HemisphereLight('#C8D2E0', '#1A1E24', 1.1));
  const key = new THREE.DirectionalLight('#FFF2DC', 1.6);   // over the left shoulder, so a face of each wing catches it
  key.position.set(-60, 80, 30);
  scene.add(key);
  const fill = new THREE.DirectionalLight('#B8C4D4', 0.8);  // low from the right, for the other faces
  fill.position.set(70, -20, 40);
  scene.add(fill);
  const carried = new THREE.Group();
  scene.add(carried);
  const world = new THREE.Group();                  // what the ship banks against: stars, planet, station
  world.rotation.order = 'ZYX';
  carried.add(world);
  const geometries = [];
  const materials = [];
  const textures = [];
  const keep = (thing) => {
    if (thing.isBufferGeometry) geometries.push(thing);
    else if (thing.isTexture) textures.push(thing);
    else materials.push(thing);
    return thing;
  };

  // The far stars: points on a shell all round, a pixel or two across.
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
  world.add(stars);

  // The motes: short lines along the way ahead, from each mote back toward the eye.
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
    uniforms: { travel: { value: 0 }, reach: { value: 0 }, wall: { value: 1e6 }, pace: { value: 0 } },
    vertexShader: moteVertex,
    fragmentShader: moteFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })));
  motes.frustumCulled = false;
  motes.renderOrder = 6;                            // over the station, which is further off
  world.add(motes);

  // Ahead, outbound: the system's star, and the planet as a black disc with its backlit rim,
  // pale gold-white and thicker on the side toward the star, which sets behind it.
  const ahead = new THREE.Group();
  world.add(ahead);
  const star = glow(ahead, '#FFF1D2', 60, SUN.x * 2000, SUN.y * 2000, SUN.z * 2000, 0);
  star.material.depthTest = true;
  const disc = new THREE.Mesh(keep(new THREE.CircleGeometry(1, 64)), keep(new THREE.MeshBasicMaterial({ color: '#000000' })));
  disc.position.set(0, -0.03 * PLANET.at, -PLANET.at);
  ahead.add(disc);
  const SIDES = 96;
  const rimAt = new Float32Array((SIDES + 1) * 2 * 3);
  const rimColour = new Float32Array((SIDES + 1) * 2 * 3);
  const rimIndex = [];
  const toward = new THREE.Vector2(SUN.x, SUN.y + 0.03).normalize();
  for (let i = 0; i <= SIDES; i += 1) {
    const a = (i / SIDES) * Math.PI * 2;
    const facing = 0.5 + 0.5 * (Math.cos(a) * toward.x + Math.sin(a) * toward.y);
    const lit = 0.25 + 0.75 * facing ** 3;
    const thick = 0.006 + 0.03 * facing ** 4;
    rimAt.set([Math.cos(a) * 0.996, Math.sin(a) * 0.996, 0, Math.cos(a) * (1 + thick), Math.sin(a) * (1 + thick), 0], i * 6);
    rimColour.set([1.0 * lit, 0.92 * lit, 0.74 * lit, 0, 0, 0], i * 6);
    if (i < SIDES) rimIndex.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  const rimShape = keep(new THREE.BufferGeometry());
  rimShape.setAttribute('position', new THREE.BufferAttribute(rimAt, 3));
  rimShape.setAttribute('color', new THREE.BufferAttribute(rimColour, 3));
  rimShape.setIndex(rimIndex);
  const rim = new THREE.Mesh(rimShape, keep(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })));
  rim.position.copy(disc.position);
  rim.position.z += 1;
  ahead.add(rim);
  ahead.visible = outbound;

  // Ahead, coming home: the station's flank, a great curved wall of dark plating whose skyline
  // stands over the mouth, lit points in rows across it, and the hangar mouth with its frame,
  // its lamp lines and its faint field. They lie a few metres apart at most, too close for the
  // depth buffer this far off: they are drawn in order instead, none of them writing depth, so the
  // wingmen still pass in front of them, and the motes stop at the flank (moteVertex).
  const home = new THREE.Group();
  world.add(home);
  const fading = [];
  const flat = (color, o = {}) => {
    const made = keep(new THREE.MeshBasicMaterial({ color, map: o.map ?? null, transparent: true, opacity: 0, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false }));
    fading.push([made, o.opacity ?? 1]);
    return made;
  };
  const sheet = (w, h, material, x, y, z, order) => {
    const mesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), material);
    mesh.position.set(x, y, z);
    mesh.renderOrder = order;
    home.add(mesh);
    return mesh;
  };
  const [mw, mh] = STATION.mouth;
  const [fw, fh] = STATION.frame;
  const foot = -STATION.below - mh / 2;             // the mouth's sill, below the line the ship comes in on
  const plates = keep(canvasTex(256, 256, plating));
  plates.wrapS = THREE.RepeatWrapping;
  plates.wrapT = THREE.RepeatWrapping;
  plates.repeat.set((2 * STATION.round) / TILE, (2 * STATION.round) / TILE);
  const flank = new THREE.Mesh(keep(new THREE.CircleGeometry(STATION.round, 96)), flat('#FFFFFF', { map: plates }));
  flank.position.set(0, foot + STATION.skyline - STATION.round, 0);
  flank.renderOrder = 1;
  home.add(flank);
  sheet(fw, fh, flat('#30353D'), 0, foot + fh / 2, 0.5, 2);
  // The hangar inside the mouth, as deep as STATION.deep: the far wall, then the deck, the roof
  // and the sides. Seen from out in front of the mouth they lie within its opening and none
  // covers another, so they need no depth either.
  const deep = STATION.deep;
  const inner = (geometry, picture, px, x, y, z, order) => {
    const mesh = new THREE.Mesh(keep(geometry), flat('#FFFFFF', { map: keep(canvasTex(px[0], px[1], picture)) }));
    mesh.position.set(x, y, z);
    mesh.renderOrder = order;
    home.add(mesh);
    return mesh;
  };
  inner(new THREE.PlaneGeometry(mw, mh), hangarEnd, [512, 100], 0, foot + mh / 2, 1 - deep, 3);
  inner(new THREE.PlaneGeometry(mw, deep).rotateX(-Math.PI / 2), hangarDeck, [256, 340], 0, foot, 1 - deep / 2, 3.1);
  inner(new THREE.PlaneGeometry(mw, deep).rotateX(Math.PI / 2), hangarRoof, [128, 170], 0, foot + mh, 1 - deep / 2, 3.1);
  for (const side of [-1, 1]) inner(new THREE.PlaneGeometry(deep, mh).rotateY((-side * Math.PI) / 2), hangarSide, [340, 50], (side * mw) / 2, foot + mh / 2, 1 - deep / 2, 3.1);
  const roofLamps = [];
  for (let z = 1 - 8; z > 1 - deep; z -= 14) for (let x = -mw / 2 + 10; x <= mw / 2 - 10; x += 12) roofLamps.push(x, foot + mh - 0.6, z);
  const lampRows = keep(new THREE.BufferGeometry());
  lampRows.setAttribute('position', new THREE.Float32BufferAttribute(roofLamps, 3));
  sheet(mw, mh, flat('#6FBFFF', { add: true, opacity: 0.06 }), 0, foot + mh / 2, 1.5, 4);
  const strip = flat('#9FD8FF', { add: true });
  sheet(mw, 0.5, strip, 0, foot + mh - 0.2, 2, 4);
  for (const side of [-1, 1]) sheet(0.5, mh, strip, side * (mw / 2 - 0.2), foot + mh / 2, 2, 4);
  // The lamps: the frame's pale blue ones, along the lintel and up each side as on the deck, and
  // the flank's warm lit points in rows, most of them round the mouth, the rest across the wall.
  const lampsAt = [];
  for (let x = -mw / 2 + 6; x <= mw / 2 - 6; x += 9) lampsAt.push([x, foot + mh - 0.2]);
  for (const side of [-1, 1]) for (let y = 2; y < mh; y += 5) lampsAt.push([side * (mw / 2 - 0.2), foot + y]);
  const frameLamps = keep(new THREE.BufferGeometry());
  frameLamps.setAttribute('position', new THREE.Float32BufferAttribute(lampsAt.flatMap(([x, y]) => [x, y, 2.5]), 3));
  const lamps = (shape, color, size, add) => {
    const made = keep(new THREE.PointsMaterial({ color, size, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false }));
    fading.push([made, 1]);
    const points = new THREE.Points(shape, made);
    points.renderOrder = 5;
    points.frustumCulled = false;
    home.add(points);
    return points;
  };
  lamps(frameLamps, '#9FD8FF', 5, true);
  lamps(lampRows, '#FFF2DA', 3, true).renderOrder = 3.2;
  const TIERS = [                                   // how many, how far either side, rows, row spacing, top row under the skyline
    { count: 80, wide: 150, rows: 22, step: 8, top: 160 },
    { count: 80, wide: 600, rows: 30, step: 18, top: 14 },
    { count: 80, wide: 4200, rows: 60, step: 40, top: 14 },
  ];
  const dots = [];
  let i = 0;
  for (const tier of TIERS) {
    for (let k = 0; k < tier.count; k += 1, i += 1) {
      const x = (hash(i * 7 + 502) - 0.5) * 2 * tier.wide;
      const y = foot + STATION.skyline - tier.top - Math.floor(hash(i * 7 + 501) * tier.rows) * tier.step;
      if (Math.abs(x) < fw / 2 + 4 && y > foot - 6 && y < foot + fh + 4) continue;  // not on the mouth or its frame
      dots.push(x, y, 0.3);
    }
  }
  const flankLamps = keep(new THREE.BufferGeometry());
  flankLamps.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
  lamps(flankLamps, '#FFE2B0', 2, false);
  home.visible = false;

  // The wingmen.
  const kit = wingmanKit(keep);
  const formation = SLOTS.map(() => wingman(kit));
  for (const ship of formation) carried.add(ship);

  const eye = new THREE.Vector3();
  return {
    scene,
    seconds,
    depth: { near: 0.1, far: 3000 },
    frame(p, camera, out = outbound) {
      const q = clamp(p);
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      // The bank: the world rolls against the ship and swings round as it comes onto its heading.
      const lie = bank(q);
      world.rotation.set(0, lie.yaw, lie.roll);
      motes.material.uniforms.travel.value = travelled(q, seconds);
      motes.material.uniforms.reach.value = Math.max(0.3, SPEED * pace(q) * STREAK);
      motes.material.uniforms.pace.value = pace(q);
      formation.forEach((ship, i) => fly(ship, SLOTS[i], q, seconds, out));
      ahead.visible = out;
      if (out) {
        home.visible = false;
        motes.material.uniforms.wall.value = 1e6;
        star.material.opacity = 0.35 + 0.65 * ease(0, 0.6, q);
        star.scale.setScalar(60 + 50 * ease(0, 0.6, q));
        const k = clamp((q - PLANET.from) / (1 - PLANET.from));
        const half = Math.atan(Math.tan(0.005) + (Math.tan(PLANET.wide / 2) - Math.tan(0.005)) * k * k);
        const size = PLANET.at * Math.tan(half);
        disc.scale.setScalar(size);
        rim.scale.setScalar(size);
        disc.visible = q > PLANET.from;
        rim.visible = disc.visible;
        rim.material.opacity = ease(0, 0.15, k);
      } else {
        // The station comes on at the ship's own pace, so it closes as the motes pass, and
        // stops with the ship, the mouth STATION.close ahead.
        const k = clamp((q - STATION.from) / (1 - STATION.from));
        const far = STATION.close + travelled(1, seconds) - travelled(q, seconds);
        home.position.set(0, 0, -far);
        home.visible = k > 0;
        const seen = ease(0, 0.15, k);
        for (const [material, most] of fading) material.opacity = most * seen;
        motes.material.uniforms.wall.value = home.visible ? far : 1e6;
      }
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      // The sprites' geometry and glow picture are three.js's and rig.js's own, shared with every
      // other sprite: only their materials are freed.
      scene.traverse((child) => {
        if (child.isSprite) child.material.dispose();
      });
    },
  };
}
