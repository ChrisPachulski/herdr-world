// The Tug's power, outside and in.
//
// Outside, on the hull: the three main engines across the stern, each a housing on the thrust
// frame and a bell with depth, heat-tinted from the throat to a sooty lip, fed by insulated lines
// over the frame (the Shuttle's three bells at the stern, frame 17, set in a row); the two
// manoeuvring pods on the stern corners of the deck; the four thruster quads at the hull's corners;
// and the two ducted lift thrusters under the belly, each a steel ring round a four-bladed rotor
// on a stalk (a tug's thrusters from below, frame 12). Their fire comes from what the ship is doing
// (burn()): cold and dark on the berth (17); a thin blue-white flame straight down from each lift
// thruster as it rises, with a cloud of dust and fire blown out along the hangar deck under it,
// left on the berth as the ship goes (Morpheus lifting, 45); the mains lit for the burn. A plume
// that is not lit is shrunk into its lip, so nothing hangs under the ship in flight.
//
// Inside, under the working deck: the engine room (a tug's, frame 41), the long grey machine down
// the port side with its gauges, turbocharger, governor and filters on its forward end, the
// walkway beside it on an orange chequer-plate floor, the switchboard of dials on the starboard
// wall, insulated trunking along the deckhead and fluorescent tubes; the companionway's foot at
// the forward bulkhead. Behind it, through a heavy framed doorway, the thrust bay (the space
// behind a spacecraft's engines, frame 42): the three mount rings in the dark tiled aft bulkhead
// at the bells' places, insulated feed lines curving down each side into them from the manifold
// the trunk feeds, and a chequer walk panel. The machine is run up from the start panel on its
// end; its needles and run lamp follow it, and it runs whenever the ship flies.
//
// What this file gives, as every part of the inside does (stock.js, rooms): AREAS, DOORWAYS,
// build, controls, idle, cockpit; and for the hull, outside() and burn().
import { THREE, std, basic, box, cyl, glow, sign, canvasTex } from '../../../storyboard/rig.js';
import { ground } from '../stock.js';
import { PAL, lit, chequer, grating, chevrons, stencil, bar, plate, lamp, gather } from './kit.js';
import { ENGINES, THRUST, DOORWAYS as ALL, BELLS, PODS, QUADS, LIFT, LEVEL, HULL, LADDER, HATCH, DECKHOUSE } from './plan.js';

export const DOORWAYS = ALL.filter((doorway) => ['stair-engines', 'engines-thrust'].includes(doorway.id));

const clamp = (v) => Math.min(1, Math.max(0, v));
// A fixed scatter: the same number every time for the same i.
const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// A round pipe from a to b, open at both ends, `sides` faceted; r at a, r1 at b.
function pipe(parent, a, b, r, material, sides = 6, r1 = r) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r, from.distanceTo(to), sides, 1, true), material);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  parent.add(mesh);
  return mesh;
}

// A solid of revolution from a profile of [radius, distance] points, laid along -z from `at`: the
// first point is at the front, `distance` metres aft.
function lathe(parent, profile, segments, material, at) {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, d]) => new THREE.Vector2(r, d)), segments), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

///////////////
// Outside
///////////////

const HOUSING = { long: 0.5, r: 0.55 };             // the powerhead aft of the thrust frame's face; the bell's throat is at its end
const POD = { long: 2.2, r: 0.5 };                  // a manoeuvring pod
const DUCT = { low: 1.0, high: 1.6, wall: 0.1 };    // a lift thruster's ring: its bottom, its top, its wall
const FLAME = { main: 4.2, pod: 1.4, lift: 0.75 };  // how long each plume burns at full
const HOT = new THREE.Color('#FFC890');             // the inside of a bell, lit
const DEAD = new THREE.Color('#000000');
const DOME_COLD = new THREE.Color('#161310');   // a dome unlit still shows its tiles
const WHITE = new THREE.Color('#F4FAFF');
const COLD = new THREE.Color('#5A5F66');          // the injector face cold: its holes dim, never lit

// The heat tint down a bell, from the throat (top) to the lip (bottom): bare steel, straw, the
// blue and purple of steel run hot, soot at the lip; with faint streaks of wear down it.
function heatTint(pen, w, h) {
  const run = pen.createLinearGradient(0, 0, 0, h);
  run.addColorStop(0, '#7C838C');
  run.addColorStop(0.3, '#8E8062');
  run.addColorStop(0.55, '#62527A');
  run.addColorStop(0.8, '#3B3646');
  run.addColorStop(1, '#221F1D');
  pen.fillStyle = run;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 18; i += 1) {
    pen.fillStyle = `rgba(20,18,16,${(0.08 + 0.12 * hash(i + 40)).toFixed(2)})`;
    pen.fillRect(hash(i + 7) * w, h * (0.35 + 0.4 * hash(i + 9)), 1 + 2 * hash(i + 11), h);
  }
}

// The inside of a bell: the heat tint again, ridged with the vertical cooling tubes a real bell is
// walled with, so a bell seen end-on from behind has lines running down into its throat.
function bellInside(pen, w, h) {
  heatTint(pen, w, h);
  for (let x = 0; x < w; x += 4) {
    pen.fillStyle = x % 8 ? 'rgba(8,8,10,0.45)' : 'rgba(210,205,190,0.22)';
    pen.fillRect(x, 0, 2, h);
  }
  pen.fillStyle = 'rgba(10,10,12,0.5)';
  pen.fillRect(0, h * 0.5, w, 2);
  pen.fillRect(0, h * 0.78, w, 2);
}

// The injector plate at a bell's throat: rings of injector holes in a dark face.
function injectorFace(pen, w, h) {
  pen.fillStyle = '#2C3036';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#9AA0A8';
  for (const [rad, n] of [[0.18, 6], [0.34, 12], [0.46, 18]]) {
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      pen.beginPath();
      pen.arc(w / 2 + Math.cos(a) * rad * w, h / 2 + Math.sin(a) * rad * h, w * 0.035, 0, Math.PI * 2);
      pen.fill();
    }
  }
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.07, 0, Math.PI * 2);
  pen.fill();
}

// A pod's skin from its nose (top) to its tail (bottom): plate grey with a yellow band, darkening
// with soot aft.
function podSkin(pen, w, h) {
  const run = pen.createLinearGradient(0, 0, 0, h);
  run.addColorStop(0, '#A3AAB3');
  run.addColorStop(0.65, '#959CA5');
  run.addColorStop(0.85, '#5D5A58');
  run.addColorStop(1, '#2A2624');
  pen.fillStyle = run;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = PAL.yellow;
  pen.fillRect(0, h * 0.28, w, h * 0.035);
}

// A lift thruster's ring: dark steel worn through to rust in patches, as a working hull's is.
function ductSkin(pen, w, h) {
  pen.fillStyle = '#6B727A';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(122,74,46,0.75)' : 'rgba(176,128,60,0.6)';
    pen.beginPath();
    pen.ellipse(hash(i + 60) * w, hash(i + 61) * h, 2 + 6 * hash(i + 62), 1 + 3 * hash(i + 63), 0, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = 'rgba(20,20,20,0.5)';
  pen.fillRect(0, h * 0.7, w, h * 0.06);
  pen.fillStyle = '#C9A227';
  pen.fillRect(0, h * 0.82, w, h * 0.12);
  pen.fillStyle = 'rgba(14,14,14,0.6)';
  for (let x = 0; x < w; x += 8) pen.fillRect(x, h * 0.82, 4, h * 0.12);
}

// Soot spread on the stern face round an engine: dark in the middle, fading out.
function sootRing(pen, w, h) {
  const r = pen.createRadialGradient(w / 2, h / 2, w * 0.12, w / 2, h / 2, w / 2);
  r.addColorStop(0, 'rgba(18,16,14,0.85)');
  r.addColorStop(0.5, 'rgba(24,20,18,0.45)');
  r.addColorStop(1, 'rgba(24,20,18,0)');
  pen.fillStyle = r;
  pen.fillRect(0, 0, w, h);
}

// A puff of the ground cloud: a few soft lobes, light in the middle.
function puffPicture(pen, w, h) {
  for (let i = 0; i < 6; i += 1) {
    const cx = w * (0.3 + 0.4 * hash(i + 80));
    const cy = h * (0.3 + 0.4 * hash(i + 81));
    const r = w * (0.22 + 0.16 * hash(i + 82));
    const lobe = pen.createRadialGradient(cx, cy, 0, cx, cy, r);
    lobe.addColorStop(0, 'rgba(255,255,255,0.55)');
    lobe.addColorStop(0.6, 'rgba(255,255,255,0.22)');
    lobe.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = lobe;
    pen.fillRect(0, 0, w, h);
  }
}

function outsideMats(m) {
  const outer = std('#FFFFFF', { rough: 0.5, metal: 0.45, side: THREE.DoubleSide });
  outer.map = canvasTex(16, 128, heatTint);
  outer.emissive.set('#FFFFFF');                       // a little self-light, so a bell reads in the dark hangar
  outer.emissiveMap = outer.map;
  outer.emissiveIntensity = 0.28;
  const pod = std('#FFFFFF', { rough: 0.6, metal: 0.15 });
  pod.map = canvasTex(16, 128, podSkin);
  const duct = std('#FFFFFF', { rough: 0.75, metal: 0.3, side: THREE.DoubleSide });
  duct.map = canvasTex(128, 32, ductSkin);
  duct.emissive.set('#FFFFFF');                        // the belly is dark: the ring carries some light of its own
  duct.emissiveMap = duct.map;
  duct.emissiveIntensity = 0.42;
  const inner = std('#B8B0A6', { rough: 0.8, side: THREE.DoubleSide });
  inner.map = canvasTex(64, 64, bellInside);
  const throat = basic('#FFFFFF', { fog: false });
  throat.map = canvasTex(64, 64, injectorFace);
  return {
    outer,
    inner,                                                           // a bell's inside, lit by burn()
    throat,                                                          // the injector face deep in each bell
    housing: std('#6E767F', { rough: 0.45, metal: 0.55, emissive: '#1C2026' }),
    frame: std('#4A5058', { rough: 0.7, metal: 0.2, emissive: '#14171A' }),
    band: std('#8A8F94', { rough: 0.4, metal: 0.6, emissive: '#1C1E20' }),   // stiffener and coolant rings on a bell
    lagging: std('#C9B98E', { rough: 0.55, metal: 0.35 }),           // insulated feed lines
    strap: std('#7C6F55', { rough: 0.7 }),
    pod,
    podInner: std('#24201E', { rough: 0.85, side: THREE.DoubleSide }),
    nozzle: std('#7E858E', { rough: 0.4, metal: 0.6, side: THREE.DoubleSide }),
    quad: m.dark,
    duct,
    rotor: std('#C4C0B6', { rough: 0.45, metal: 0.5, emissive: '#8A867C', side: THREE.DoubleSide }),
    hub: std('#7B828A', { rough: 0.5, metal: 0.5, emissive: '#4A5058' }),
    flame: basic('#9FD8FF', { additive: true, opacity: 0, fog: false }),
    core: basic('#F2FAFF', { additive: true, opacity: 0, fog: false }),
    lift: basic('#A8D8FF', { additive: true, opacity: 0, fog: false }),
    liftCore: basic('#F4FAFF', { additive: true, opacity: 0, fog: false }),
  };
}

// A plume from a lip, burning aft along -z (or straight down with `down`): a blue-white sheath and
// a white-hot core, in a group that burn() shrinks into the lip while it is unlit.
function plume(parent, at, r, long, outer, core, { down = false, sides = 10 } = {}) {
  const group = new THREE.Group();
  group.position.set(...at);
  group.userData.down = down;
  parent.add(group);
  const turn = new THREE.Group();
  if (!down) turn.rotation.x = Math.PI / 2;         // down the group's -y becomes aft, its -z
  group.add(turn);
  const sheath = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.32, r * 0.92, long, sides, 1, true), outer);
  const heart = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.04, r * 0.48, long * 0.62, Math.max(6, sides - 4), 1, true), core);
  for (const [mesh, reach] of [[sheath, long], [heart, long * 0.62]]) {
    mesh.rotation.x = Math.PI;                      // the wide end at the lip, the narrow end away
    mesh.position.y = -reach / 2;
    turn.add(mesh);
  }
  return group;
}

// The ground cloud for one lift thruster: puffs that roll out along the hangar deck from under it,
// dust and a little fire in the middle. Built in `cloud`, a ground() group left on the berth.
function puffs(cloud, x, z, picture, first) {
  const list = [];
  for (let i = 0; i < 10; i += 1) {
    const k = first + i;
    const hot = i < 2;
    const material = new THREE.SpriteMaterial({
      map: picture,
      color: hot ? '#FFB46A' : i % 3 ? '#D8C6AE' : '#E8DED0',
      transparent: true,
      depthWrite: false,
      opacity: 0,
      blending: hot ? THREE.AdditiveBlending : THREE.NormalBlending,
      toneMapped: false,
    });
    const sprite = new THREE.Sprite(material);
    sprite.visible = false;
    cloud.add(sprite);
    const angle = (i / 10) * Math.PI * 2 + hash(k) * 0.6 + (x > 0 ? 0.3 : 0);
    list.push({
      sprite,
      hot,
      from: [x, z],
      way: [Math.sin(angle), Math.cos(angle)],
      reach: hot ? 1.2 + 0.8 * hash(k + 3) : 3.6 + 3.8 * hash(k + 5),
      size: hot ? 1.6 + 0.6 * hash(k + 7) : 2.0 + 1.6 * hash(k + 9),
      grow: hot ? 1.6 : 2.6 + 1.4 * hash(k + 11),
      rise: 0.25 + 0.7 * hash(k + 13),
      lag: 0.12 * hash(k + 17),
    });
  }
  return list;
}

// Outside, on the hull: the mains, the pods, the quads and the lift thrusters. Returns what burn()
// moves.
export function outside(g, m) {
  const mats = outsideMats(m);
  const fixed = new THREE.Group();
  g.add(fixed);
  const plumes = [];
  const pods = [];
  const lifts = [];

  // The thrust frame on the stern face: a top and a bottom beam across it, posts between the
  // engines and at the ends.
  const face = HULL.stern - 0.15;
  const span = Math.max(...BELLS.map(([x]) => Math.abs(x))) + 1.25;
  const y0 = BELLS[0][1] - 1.1;
  const y1 = BELLS[0][1] + 1.1;
  box(fixed, span * 2, 0.26, 0.3, mats.frame, 0, y1, face, false);
  box(fixed, span * 2, 0.26, 0.3, mats.frame, 0, y0, face, false);
  for (const x of [-span, -span / 2.8, span / 2.8, span]) box(fixed, 0.24, y1 - y0, 0.28, mats.frame, x, (y0 + y1) / 2, face, false);

  // Each main engine: the powerhead on a gimbal block hung from the top beam, the bell from the
  // throat at its aft end to the lip, its inside dark and deep, the injector face at the throat,
  // a gimbal ram from the frame, its feed line down over the frame, the soot on the face behind.
  for (const [x, y, z, r, long] of BELLS) {
    const throat = z - HOUSING.long;
    const deep = long - HOUSING.long;
    const out = x >= 0 ? 1 : -1;
    cyl(fixed, HOUSING.r, HOUSING.r * 0.82, HOUSING.long, mats.housing, x, y, z - HOUSING.long / 2, 10, false).rotation.x = Math.PI / 2;
    box(fixed, 0.5, y1 - y - HOUSING.r + 0.05, 0.36, mats.frame, x, (y1 + y + HOUSING.r) / 2, z - 0.2, false);
    lathe(fixed, [[0.34, 0], [0.5, deep * 0.25], [0.7, deep * 0.6], [r, deep], [r - 0.06, deep]], 10, mats.outer, [x, y, throat]);
    lathe(fixed, [[r - 0.06, deep], [0.64, deep * 0.6], [0.44, deep * 0.25], [0.3, 0.02]], 10, mats.inner, [x, y, throat]);
    // A coolant manifold ring round the throat and one stiffener band on the bell, so it reads
    // from behind as a built thing (17).
    pipe(fixed, [x, y, throat + 0.02], [x, y, throat - 0.1], 0.62, mats.band, 10);
    const at = 0.66;
    const bandR = 0.7 + (r - 0.7) * ((at - 0.6) / 0.4) + 0.04;
    pipe(fixed, [x, y, throat - deep * at + 0.05], [x, y, throat - deep * at - 0.05], bandR, mats.band, 10);
    const injector = new THREE.Mesh(new THREE.CircleGeometry(0.3, 10), mats.throat);
    injector.rotation.y = Math.PI;
    injector.position.set(x, y, throat - 0.03);
    fixed.add(injector);
    bar(fixed, [x + out * 0.9, y1 - 0.15, face - 0.1], [x + out * 0.3, y + 0.45, throat - 0.35], 0.08, mats.housing);
    pipe(fixed, [x + 0.32, y1 + 0.1, z - 0.12], [x + 0.32, y + 0.5, z - 0.28], 0.09, mats.lagging, 6);
    pipe(fixed, [x + 0.32, y + 0.5, z - 0.28], [x + 0.12, y + 0.2, z - 0.45], 0.09, mats.lagging, 6);
    box(fixed, 0.24, 0.05, 0.24, mats.strap, x + 0.32, y + 0.85, z - 0.2, false);
    sign(fixed, 2.9, 2.9, sootRing, { x, y, z: z - 0.02, ry: Math.PI, ppm: 24, transparent: true });
    plumes.push(plume(g, [x, y, z - long - 0.02], r, FLAME.main, mats.flame, mats.core));
  }

  // The manoeuvring pods on the stern corners of the deck, each on a saddle, its nozzle aft.
  for (const [x, y, z] of PODS) {
    const { long, r } = POD;
    lathe(fixed, [[0.001, 0], [0.3, 0.1], [0.46, 0.35], [r, 0.7], [r, long - 0.35], [0.36, long], [0.16, long]], 8, mats.pod, [x, y, z]);
    box(fixed, 0.5, y - r - LEVEL.deck + 0.12, long * 0.6, mats.frame, x, (y - r + LEVEL.deck + 0.12) / 2, z - long * 0.45, false);
    pipe(fixed, [x, y, z - long + 0.02], [x, y, z - long - 0.26], 0.16, mats.nozzle, 8, 0.24);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.16, 8), mats.podInner);
    inner.rotation.y = Math.PI;
    inner.position.set(x, y, z - long - 0.01);
    fixed.add(inner);
    pods.push(plume(g, [x, y, z - long - 0.28], 0.24, FLAME.pod, mats.flame, mats.core, { sides: 8 }));
  }

  // The thruster quads at the hull's four corners: a block on the side shell with four nozzles,
  // up, down, fore and aft; in orbit each puffs now and then.
  const puffsAt = [];
  for (const [qx, y, z] of QUADS) {
    const x = qx + Math.sign(qx) * 0.1;
    box(fixed, 0.28, 0.28, 0.32, mats.quad, x, y, z, false);
    for (const [dy, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.08, 0.16, 3, 1, true), mats.nozzle);
      cone.position.set(x, y + dy * 0.22, z + dz * 0.24);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -dy, -dz));
      fixed.add(cone);
      puffsAt.push(glow(g, '#DCEBFF', 0.9, x, y + dy * 0.36, z + dz * 0.38, 0));
    }
  }

  // The ducted lift thrusters under the belly: a stalk down from the belly to the hub, two stator
  // arms out to the ring, the rotor inside it; their flame straight down from under the ring.
  for (const [x, z] of LIFT.at) {
    const { low, high, wall } = DUCT;
    const R = LIFT.r;
    const ring = new THREE.Mesh(new THREE.LatheGeometry([[R, low], [R + wall, low + 0.04], [R + wall, high], [R, high], [R, low]].map(([r, d]) => new THREE.Vector2(r, d)), 12), mats.duct);
    ring.position.set(x, 0, z);
    fixed.add(ring);
    cyl(fixed, 0.2, 0.15, high - low - 0.05, mats.hub, x, (low + high) / 2, z, 8, false);
    pipe(fixed, [x, high - 0.05, z], [x, LEVEL.belly + 0.05, z], 0.13, mats.hub, 6);
    for (const s of [-1, 1]) box(fixed, R - 0.18, 0.06, 0.12, mats.hub, x + s * (R / 2 + 0.07), high - 0.1, z, false);
    const rotor = new THREE.Group();
    rotor.position.set(x, low + 0.22, z);
    g.add(rotor);
    for (let i = 0; i < 4; i += 1) {
      const arm = new THREE.Group();
      arm.rotation.y = (i * Math.PI) / 2;
      rotor.add(arm);
      box(arm, R - 0.22, 0.04, 0.34, mats.rotor, (R - 0.22) / 2 + 0.14, 0, 0, false).rotation.x = 0.42;
    }
    lifts.push({ rotor, flame: plume(g, [x, low - 0.02, z], 0.42, FLAME.lift, mats.lift, mats.liftCore, { down: true, sides: 8 }) });
  }
  gather(fixed, g);

  // The ground cloud, on the berth under the lift thrusters; it stays there as the ship leaves.
  const cloud = ground(g);
  const picture = canvasTex(64, 64, puffPicture);
  const blown = LIFT.at.flatMap(([x, z], i) => puffs(cloud, x, z, picture, i * 20));

  const parts = { plumes, pods, lifts, puffsAt, cloud, blown, mats };
  burn(parts, { phase: 'docked', flight: 0 }, 0);
  return parts;
}

// How hard each fire burns for what the ship is doing: `mains` the three main engines, `pods` the
// manoeuvring pods, `lift` the lift thrusters, `cloud` how far the ground cloud has rolled out
// (0 none, 1 gone), `rcs` true while the quads trim it in orbit. `flight` true counts as 1.
export function fires(drive = {}) {
  const f = drive.flight === true ? 1 : clamp(Number(drive.flight) || 0);
  const phase = drive.phase ?? 'docked';
  if (phase === 'lift') return { mains: clamp((f - 0.55) / 0.4), pods: clamp((f - 0.45) / 0.4) * 0.6, lift: f > 0 ? 1 - 0.6 * clamp((f - 0.75) / 0.25) : 0, cloud: f > 0 ? clamp(f / 0.85) : 0, rcs: false };
  if (phase === 'jump') return { mains: 1, pods: 0.6, lift: 0, cloud: 0, rcs: false };
  if (phase === 'drop') return { mains: f, pods: f * 0.6, lift: 0, cloud: 0, rcs: f < 0.3 };
  if (phase === 'land') return { mains: 0, pods: 0, lift: f > 0 ? 1 : 0, cloud: f > 0 ? 1 - clamp(f / 0.6) : 0, rcs: false };
  if (phase === 'orbit') return { mains: 0, pods: 0, lift: 0, cloud: 0, rcs: true };
  return { mains: 0, pods: 0, lift: 0, cloud: 0, rcs: false };
}

// One plume at `k` of full: its length and width with it, shrunk into its lip and hidden at 0.
function light(group, k, flicker) {
  const on = k > 0.01;
  group.visible = on;
  const wide = on ? 0.6 + 0.4 * k : 0.001;
  const long = on ? k * (0.94 + 0.06 * flicker) : 0.001;
  if (group.userData.down) group.scale.set(wide, long, wide);
  else group.scale.set(wide, wide, long);
}

// The engines from what the ship is doing (drive.phase, drive.flight): see fires(). `t` in seconds
// flickers the flames, turns the rotors and times the quads' puffs.
export function burn(parts, drive = {}, t = 0) {
  if (!parts?.mats) return;
  const now = Number.isFinite(t) ? t : 0;
  const fire = fires(drive);
  const { mats } = parts;
  const flicker = Math.sin(now * 37) * 0.5 + Math.sin(now * 23 + 1) * 0.5;
  mats.inner.emissive.copy(DEAD).lerp(HOT, fire.mains * 0.85);
  mats.throat.color.copy(COLD).lerp(WHITE, fire.mains);
  mats.podInner.emissive.copy(DEAD).lerp(HOT, fire.pods * 0.8);
  mats.flame.opacity = 0.42 * Math.max(fire.mains, fire.pods);
  mats.core.opacity = 0.85 * Math.max(fire.mains, fire.pods);
  for (const group of parts.plumes) light(group, fire.mains, flicker);
  for (const group of parts.pods) light(group, fire.pods, -flicker);
  mats.lift.opacity = 0.5 * fire.lift;
  mats.liftCore.opacity = 0.9 * fire.lift;
  for (const { rotor, flame } of parts.lifts) {
    light(flame, fire.lift, flicker);
    rotor.rotation.y = fire.lift > 0 ? now * 26 : 0;
  }
  // The quads: a short puff from one nozzle now and then, each on its own beat.
  parts.puffsAt.forEach((puff, i) => {
    const beat = Math.sin(now * (0.7 + 0.13 * (i % 5)) + i * 2.3);
    puff.material.opacity = fire.rcs ? Math.max(0, beat) ** 30 * 0.9 : 0;
  });
  // The ground cloud rolls out from under the lift thrusters, thickens, and thins away.
  for (const puff of parts.blown) {
    const k = clamp((fire.cloud - puff.lag) / (1 - puff.lag));
    const thick = k > 0 && k < 1 ? Math.sin(Math.PI * Math.min(1, k * 1.25)) * (1 - k * 0.35) : 0;
    puff.sprite.visible = thick > 0.01;
    const out = 0.6 + puff.reach * (1 - (1 - k) ** 2);
    puff.sprite.position.set(puff.from[0] + puff.way[0] * out, 0.35 + puff.rise * k, puff.from[1] + puff.way[1] * out);
    puff.sprite.scale.setScalar(puff.size * (0.5 + puff.grow * k));
    puff.sprite.material.opacity = (puff.hot ? 0.75 * (1 - k) : 0.7) * thick;
  }
}

///////////////
// Inside
///////////////

const FLOOR = LEVEL.lower;                          // the engine room's and the thrust bay's floor
const TOP = LEVEL.ceiling;                          // the underside of the deck plate over them
const WALL = HULL.half - 0.35;                      // the side walls, inside the hull's shell
const FORE = DECKHOUSE.z0;                          // the engine room's forward bulkhead
const PART = -8.0;                                  // the bulkhead between the engine room and the thrust bay
const THICK = 0.2;                                  // its thickness
const AFT = HULL.stern + 0.15;                      // the thrust bay's aft bulkhead, inside the stern face
const GAP = DOORWAYS.find((doorway) => doorway.id === 'engines-thrust');
const GAP_HALF = GAP.span[0] / 2;
const GAP_HIGH = FLOOR + GAP.span[1];
// The machine down the port side, inside the plan's block: bedplate, crankcase, cylinder bank.
const MACHINE = { x0: 0.85, x1: 4.05, z0: -7.4, z1: -3.85, bed: 0.22, case: 3.55, bank: 3.98 };
// The lagged trunk over it, from the uptake at its forward end aft through the bulkhead to the
// feed manifold in the thrust bay.
const TRUNK = { x: 2.55, y: 4.33, r: 0.3 };
const MANIFOLD = { x: TRUNK.x, z0: PART - THICK / 2 - 0.62, z1: PART - THICK / 2, half: 0.38, high: 4.02 };
// The switchboard along the starboard wall, and the workbench in the forward starboard corner.
const BOARD = { x: -WALL + 0.36, z0: -7.55, z1: -4.75, y1: FLOOR + 1.85 };
const BENCH = { x0: -WALL, x1: -3.75, z0: -4.3, z1: FORE };
// The thrust bay's feed lines come down each side wall to head height: the feet keep off them.
const LINES = { inset: 0.95 };
// The feed header across the thrust bay's deckhead.
const HEADER = { y: TOP - 0.18, r: 0.15, z: PART - THICK / 2 - 0.42 };

export const AREAS = [
  {
    ...ENGINES,
    blocks: [
      ...ENGINES.blocks,
      { kind: 'rect', at: [-WALL + 0.3, (BOARD.z0 + BOARD.z1) / 2], half: [0.3, (BOARD.z1 - BOARD.z0) / 2 + 0.17] },                                    // the switchboard
      { kind: 'rect', at: [(BENCH.x0 + BENCH.x1) / 2, (BENCH.z0 + BENCH.z1) / 2], half: [(BENCH.x1 - BENCH.x0) / 2, (BENCH.z1 - BENCH.z0) / 2] },  // the workbench
    ],
  },
  {
    ...THRUST,
    blocks: [
      ...THRUST.blocks,
      { kind: 'rect', at: [WALL - LINES.inset / 2, (AFT + PART) / 2], half: [LINES.inset / 2, (PART - THICK / 2 - AFT) / 2] },                     // the feed lines down the port side
      { kind: 'rect', at: [-WALL + LINES.inset / 2, (AFT + PART) / 2], half: [LINES.inset / 2, (PART - THICK / 2 - AFT) / 2] },                    // and the starboard side
      { kind: 'rect', at: [MANIFOLD.x, (MANIFOLD.z0 + MANIFOLD.z1) / 2], half: [MANIFOLD.half + 0.19, (MANIFOLD.z1 - MANIFOLD.z0) / 2 + 0.16] },  // the feed manifold under the trunk
    ],
  },
];

// Panels of a wall: a light upper and a grey dado below, seams and rivet rows, repeated.
let panelPicture = null;
function panelCanvas(pen, w, h) {
  pen.fillStyle = '#8F8A7C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#4E555B';
  pen.fillRect(0, h * 0.62, w, h * 0.38);
  pen.fillStyle = '#3A3F44';
  pen.fillRect(0, h * 0.6, w, h * 0.025);
  // Grime: soot darkening toward the deckhead, oil and scuffs along the dado, a weep under each seam.
  const soot = pen.createLinearGradient(0, 0, 0, h * 0.5);
  soot.addColorStop(0, 'rgba(28,26,22,0.55)');
  soot.addColorStop(1, 'rgba(28,26,22,0)');
  pen.fillStyle = soot;
  pen.fillRect(0, 0, w, h * 0.5);
  const oil = pen.createLinearGradient(0, h, 0, h * 0.7);
  oil.addColorStop(0, 'rgba(20,18,14,0.6)');
  oil.addColorStop(1, 'rgba(20,18,14,0)');
  pen.fillStyle = oil;
  pen.fillRect(0, h * 0.7, w, h * 0.3);
  pen.fillStyle = 'rgba(48,40,30,0.35)';
  for (const [x, y, ww, hh] of [[9, 22, 3, 30], [40, 48, 2, 22], [24, 92, 14, 3], [50, 100, 6, 2]]) pen.fillRect(x, y, ww, hh);
  pen.fillStyle = 'rgba(60,60,56,0.55)';
  pen.fillRect(0, 0, 2, h);
  pen.fillRect(w - 2, 0, 2, h);
  pen.fillStyle = 'rgba(70,70,64,0.5)';
  for (let y = 6; y < h; y += h / 6) {
    pen.fillRect(5, y, 2, 2);
    pen.fillRect(w - 7, y, 2, 2);
  }
}
function panels(repeatX) {
  panelPicture ??= canvasTex(64, 128, panelCanvas);
  const map = panelPicture.clone();
  map.needsUpdate = true;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, 1);
  return map;
}

// The thrust bay's aft bulkhead: black heat-shield tiles, worn and patched, with the yellow-green
// outline of each mount ring painted round it.
function tiles(pen, w, h) {
  pen.fillStyle = '#1C1D20';
  pen.fillRect(0, 0, w, h);
  const cell = 14;
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      const k = hash(x * 0.37 + y * 1.91);
      pen.fillStyle = k > 0.92 ? '#3A3C40' : k > 0.6 ? '#2A2C30' : '#222327';
      pen.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      if (k > 0.85) {
        pen.fillStyle = 'rgba(200,200,190,0.35)';
        pen.fillRect(x + 3 + k * 5, y + 4, 2, 2);
      }
    }
  }
  const ppm = w / (2 * WALL);
  for (const [x, y] of BELLS) {
    pen.strokeStyle = '#A9B23A';
    pen.lineWidth = 0.05 * ppm;
    pen.beginPath();
    pen.arc((x + WALL) * ppm, h - (y - FLOOR) * ppm, 1.32 * ppm, 0, Math.PI * 2);
    pen.stroke();
    pen.strokeStyle = '#B8492A';
    pen.lineWidth = 0.02 * ppm;
    pen.beginPath();
    pen.arc((x + WALL) * ppm, h - (y - FLOOR) * ppm, 1.37 * ppm, 0, Math.PI * 2);
    pen.stroke();
  }
}

// A heat-shield dome's skin: rows of grey tiles with dark joints, some scorched, some patched.
function domeSkin(pen, w, h) {
  pen.fillStyle = '#16171A';
  pen.fillRect(0, 0, w, h);
  const cell = 16;
  for (let y = 0; y < h; y += cell / 2) {
    for (let x = (y / (cell / 2)) % 2 ? cell / 2 : 0; x < w; x += cell) {
      const k = hash(x * 0.53 + y * 2.17);
      pen.fillStyle = k > 0.9 ? '#B8B4A6' : k > 0.55 ? '#7C8086' : k > 0.25 ? '#6A6E75' : '#55585E';
      pen.fillRect(x + 1, y + 1, cell - 2, cell / 2 - 2);
      if (k > 0.8) {
        pen.fillStyle = 'rgba(15,14,12,0.45)';
        pen.fillRect(x + 3, y + 2, cell - 7, 2);
      }
    }
  }
}

// The quilted insulation blanket round a mount and on the thrust bay's walls: pale squares
// stitched in rows.
function quilt(pen, w, h) {
  pen.fillStyle = '#8E928E';
  pen.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 8) {
    for (let x = 0; x < w; x += 8) {
      pen.fillStyle = hash(x + y * 3.1) > 0.5 ? '#D2D5D0' : '#BEC2BC';
      pen.fillRect(x + 1, y + 1, 6, 6);
    }
  }
}

// A gauge's face at (cx, cy), radius r: white face, black ticks over 270 degrees from lower left,
// a red band at the top end, its label under the middle. With `needle` (0 to 1) the needle is
// painted in; otherwise a needle mesh turns over it.
function gauge(pen, cx, cy, r, label, { needle = null, red = 0.82 } = {}) {
  pen.fillStyle = '#2A2D31';
  pen.beginPath();
  pen.arc(cx, cy, r * 1.12, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = '#F1EFE6';
  pen.beginPath();
  pen.arc(cx, cy, r, 0, Math.PI * 2);
  pen.fill();
  const at = (k) => ((135 + 270 * k) * Math.PI) / 180;
  pen.strokeStyle = '#C8281E';
  pen.lineWidth = r * 0.12;
  pen.beginPath();
  pen.arc(cx, cy, r * 0.8, at(red), at(1));
  pen.stroke();
  pen.strokeStyle = '#15171A';
  for (let i = 0; i <= 10; i += 1) {
    const a = at(i / 10);
    pen.lineWidth = i % 5 ? r * 0.035 : r * 0.07;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * (i % 5 ? 0.78 : 0.7), cy + Math.sin(a) * r * (i % 5 ? 0.78 : 0.7));
    pen.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    pen.stroke();
  }
  if (label) stencil(pen, label, cx, cy + r * 0.45, r * 0.24, '#15171A', 'center', r * 1.3);
  if (needle !== null) {
    const a = at(needle);
    pen.strokeStyle = '#15171A';
    pen.lineWidth = r * 0.06;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82);
    pen.stroke();
  }
  pen.fillStyle = '#15171A';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.08, 0, Math.PI * 2);
  pen.fill();
}

// The gauge board on the machine's forward end: four gauges under its plate. Each is [label, its
// reading while running].
const END_GAUGES = [['LUBE OIL', 0.62], ['FUEL', 0.55], ['COOLANT', 0.48], ['RPM', 0.7]];
function endBoard(pen, w, h) {
  pen.fillStyle = '#9FA8AF';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#3B4147';
  pen.fillRect(0, 0, w, h * 0.17);
  stencil(pen, 'MAIN ENGINE  1', w / 2, h * 0.085, h * 0.1, PAL.paper, 'center', w * 0.9);
  END_GAUGES.forEach(([label], i) => gauge(pen, (w * (i + 0.5)) / END_GAUGES.length, h * 0.56, h * 0.3, label));
}

// The switchboard's face: four sections, each with its name plate, a row of meters, indicator
// lamps, rotary switches and breaker windows.
const SECTIONS = ['MAIN BUS', 'LIFT  1 / 2', 'MAINS FEED', 'FORGE  SHORE'];
const METERS = ['V', 'A', 'Hz'];
const LAMPS = { y: 0.42, at: (i) => 0.18 + 0.21 * i };
function boardFace(pen, w, h) {
  pen.fillStyle = '#C5CACC';
  pen.fillRect(0, 0, w, h);
  const each = w / SECTIONS.length;
  SECTIONS.forEach((name, s) => {
    const x0 = s * each;
    pen.fillStyle = '#B4BABD';
    pen.fillRect(x0 + each * 0.03, h * 0.02, each * 0.94, h * 0.96);
    pen.fillStyle = '#3B4147';
    pen.fillRect(x0 + each * 0.1, h * 0.045, each * 0.8, h * 0.07);
    stencil(pen, name, x0 + each * 0.5, h * 0.083, h * 0.042, PAL.paper, 'center', each * 0.72);
    METERS.forEach((unit, i) => gauge(pen, x0 + each * (0.2 + 0.3 * i), h * 0.24, each * 0.12, unit));
    for (let i = 0; i < 4; i += 1) {
      pen.fillStyle = '#2A2D31';
      pen.beginPath();
      pen.arc(x0 + each * LAMPS.at(i), h * LAMPS.y, each * 0.045, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = ['#7A1A14', '#1C5A2E', '#7A5A10', '#1C5A2E'][i];
      pen.beginPath();
      pen.arc(x0 + each * LAMPS.at(i), h * LAMPS.y, each * 0.032, 0, Math.PI * 2);
      pen.fill();
    }
    for (let i = 0; i < 3; i += 1) {
      const cx = x0 + each * (0.25 + 0.25 * i);
      const cy = h * 0.55;
      pen.fillStyle = '#E6E3DA';
      pen.fillRect(cx - each * 0.09, cy - each * 0.09, each * 0.18, each * 0.18);
      pen.fillStyle = '#17191C';
      pen.beginPath();
      pen.arc(cx, cy, each * 0.06, 0, Math.PI * 2);
      pen.fill();
      pen.strokeStyle = '#E6E3DA';
      pen.lineWidth = each * 0.012;
      pen.beginPath();
      pen.moveTo(cx, cy);
      pen.lineTo(cx + Math.cos(-0.8 + i) * each * 0.055, cy + Math.sin(-0.8 + i) * each * 0.055);
      pen.stroke();
    }
    for (let i = 0; i < 2; i += 1) {
      const y = h * (0.68 + 0.14 * i);
      pen.fillStyle = '#8E969B';
      pen.fillRect(x0 + each * 0.12, y, each * 0.76, h * 0.11);
      for (let k = 0; k < 4; k += 1) {
        pen.fillStyle = '#23262A';
        pen.fillRect(x0 + each * (0.16 + 0.18 * k), y + h * 0.02, each * 0.1, h * 0.07);
        pen.fillStyle = '#E8E4DA';
        pen.fillRect(x0 + each * (0.19 + 0.18 * k), y + h * 0.035, each * 0.04, h * 0.03);
      }
    }
  });
}

// A plate of words, light on dark between yellow bands unless told otherwise.
function plateOf(words, { back = '#2A2F35', ink = PAL.paper, band = PAL.yellow } = {}) {
  return (pen, w, h) => {
    pen.fillStyle = back;
    pen.fillRect(0, 0, w, h);
    if (band) {
      pen.fillStyle = band;
      pen.fillRect(0, 0, w, h * 0.1);
      pen.fillRect(0, h * 0.9, w, h * 0.1);
    }
    stencil(pen, words, w / 2, h * 0.52, h * 0.5, ink, 'center', w * 0.88);
  };
}

// The tool board over the workbench: a pale board with the tools hung on it, each over its shadow.
function toolBoard(pen, w, h) {
  pen.fillStyle = '#C9C2AE';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(60,50,40,0.25)';
  for (let y = 8; y < h; y += 12) for (let x = 8; x < w; x += 12) pen.fillRect(x, y, 2, 2);
  const tools = [[0.12, 0.3, 0.05, 0.42, '#C8281E'], [0.24, 0.25, 0.04, 0.5, '#5E656E'], [0.36, 0.3, 0.06, 0.38, '#2A2F35'], [0.5, 0.22, 0.035, 0.55, '#7E858E'], [0.62, 0.3, 0.05, 0.4, '#E8B21C'], [0.76, 0.28, 0.045, 0.46, '#5E656E'], [0.88, 0.3, 0.05, 0.36, '#C8281E']];
  for (const [x, y, wide, tall, colour] of tools) {
    pen.fillStyle = 'rgba(30,30,30,0.35)';
    pen.fillRect(w * (x - wide / 2) - 2, h * y - 2, w * wide + 4, h * tall + 4);
    pen.fillStyle = colour;
    pen.fillRect(w * (x - wide / 2), h * y, w * wide, h * tall);
  }
}

function insideMats() {
  const floor = std('#B65B2C', { rough: 0.5, metal: 0.35 });
  floor.map = chequer((2 * WALL) / 0.25, (FORE - PART) / 0.25);
  const walk = std('#B9BFC5', { rough: 0.35, metal: 0.7 });
  walk.map = chequer(5, 4);
  const grate = std('#5E646B', { rough: 0.7, metal: 0.4 });
  grate.map = grating((2 * WALL) / 0.6, (PART - AFT) / 0.6);
  const wall = std('#FFFFFF', { rough: 0.8, side: THREE.DoubleSide });
  wall.map = panels((FORE - PART) / 0.9);
  const side = std('#FFFFFF', { rough: 0.8, side: THREE.DoubleSide });
  side.map = panels((2 * WALL) / 0.9);
  const blanket = std('#FFFFFF', { rough: 0.7, metal: 0.2, side: THREE.DoubleSide });
  blanket.map = canvasTex(64, 64, quilt);
  blanket.map.wrapS = THREE.RepeatWrapping;
  blanket.map.wrapT = THREE.RepeatWrapping;
  blanket.map.repeat.set(4, 2);
  const dome = std('#FFFFFF', { rough: 0.6, metal: 0.25, flat: false, emissive: DOME_COLD, side: THREE.DoubleSide });
  dome.map = canvasTex(128, 64, domeSkin);
  dome.map.wrapS = THREE.RepeatWrapping;
  dome.map.wrapT = THREE.RepeatWrapping;
  dome.map.repeat.set(3, 2);
  return {
    floor,
    walk,
    grate,
    wall,
    side,
    blanket,
    deckhead: std('#5C5A53', { rough: 0.9 }),
    beam: std('#4E4C45', { rough: 0.85 }),
    rib: std('#47453F', { rough: 0.85 }),
    machine: std('#5F6B70', { rough: 0.55, metal: 0.3, side: THREE.DoubleSide }),
    bed: std('#3C4248', { rough: 0.7, metal: 0.3 }),
    cover: std('#1D1F22', { rough: 0.3, metal: 0.4 }),
    governor: std('#9DA694', { rough: 0.6 }),
    uptake: std('#2F5584', { rough: 0.5, metal: 0.2 }),
    brass: std('#A88B4C', { rough: 0.35, metal: 0.75 }),
    lagging: std('#CDBB8E', { rough: 0.5, metal: 0.35 }),
    strap: std('#8A7C5C', { rough: 0.7 }),
    hose: std('#1E2124', { rough: 0.6 }),
    dark: std('#2B2F33', { rough: 0.6 }),
    red: std(PAL.red, { rough: 0.5 }),
    yellow: std(PAL.yellow, { rough: 0.55 }),
    orange: std('#E2742A', { rough: 0.5 }),
    cabinet: std('#BCC2C5', { rough: 0.6, metal: 0.15 }),
    tray: std('#8E959B', { rough: 0.6, metal: 0.4 }),
    housing: std('#E9E8E2', { rough: 0.6 }),
    tube: lit('#EEF4FF'),
    wood: std('#8A6A44', { rough: 0.8 }),
    steel: std('#6E757D', { rough: 0.45, metal: 0.6 }),
    foil: std('#BCA982', { rough: 0.45, metal: 0.55 }),
    hoseBlue: std('#1E2D4A', { rough: 0.5 }),
    channel: std('#D8DADB', { rough: 0.5, metal: 0.3 }),
    dome,
    domeGlow: basic('#2A1A10', { fog: false }),                      // the recess at each dome's heart: warms with the burn
    rim: basic('#D7B947', { fog: false }),                          // the lit rims of the dome's steps
    needle: basic('#15171A', { fog: false }),
    white: std('#E6E4DC', { rough: 0.8 }),
    sill: std('#5E656E', { rough: 0.6, metal: 0.3 }),
    green: std('#2E6B44', { rough: 0.5 }),
    brown: std('#7A4A2E', { rough: 0.5 }),
  };
}

// An insulated pipe from a to b: the lagging and a strap every `every` metres.
function lagged(parent, a, b, r, mats, every = 0.75) {
  pipe(parent, a, b, r, mats.lagging, 10);
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const long = from.distanceTo(to);
  for (let d = every / 2; d < long; d += every) pipe(parent, from.clone().lerp(to, d / long).toArray(), from.clone().lerp(to, Math.min(1, (d + 0.06) / long)).toArray(), r + 0.02, mats.strap, 10);
}

// A curved insulated line or hose through `points`, `r` in radius.
function line(parent, points, r, material, segments = 12, sides = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, r, sides, false), material);
  parent.add(mesh);
  return mesh;
}

// A needle over a gauge face at `at`, the face turned by `ry` from facing +z; idle() turns it.
function needle(zone, at, r, ry, material) {
  const pivot = new THREE.Group();
  pivot.position.set(...at);
  pivot.rotation.set(0, ry, 0);
  zone.add(pivot);
  box(pivot, r * 0.07, r * 0.82, 0.006, material, 0, r * 0.38, 0.004, false);
  return pivot;
}
// A needle's turn for a reading from 0 to 1, over the face's 270 degrees from lower left.
const turnFor = (k) => (3 * Math.PI) / 4 - k * ((3 * Math.PI) / 2);

// The engine room: floor, deckhead, walls and bulkheads, the machine, the switchboard, the
// trunking, the tubes, the workbench and the companionway's foot. Static pieces go into `into`,
// to be merged; what moves goes straight into `zone`. Returns what idle() moves.
function engineRoom(zone, into, mats) {
  const back = PART + THICK / 2;
  const len = FORE - back;
  const mid = (FORE + back) / 2;

  // The floor: orange chequer plate in sheets with their seams, a yellow line along the walkway
  // by the machine, and the companionway's foot marked in hazard stripes.
  box(into, 2 * WALL, 0.04, len, mats.floor, 0, FLOOR - 0.02, mid, false);
  for (let z = back + 1.2; z < FORE - 0.2; z += 1.2) box(into, 2 * WALL, 0.006, 0.02, mats.dark, 0, FLOOR + 0.003, z, false);
  for (const x of [-2.3, 0]) box(into, 0.02, 0.006, len, mats.dark, x, FLOOR + 0.003, mid, false);
  box(into, 0.08, 0.008, MACHINE.z1 - MACHINE.z0 + 0.4, mats.yellow, MACHINE.x0 - 0.2, FLOOR + 0.004, (MACHINE.z0 + MACHINE.z1) / 2, false);
  sign(into, LADDER.x1 - LADDER.x0 + 0.2, 0.18, (pen, w, h) => chevrons(pen, w, h, { stripe: Math.round(h * 0.8) }), { x: (LADDER.x0 + LADDER.x1) / 2, y: FLOOR + 0.006, z: LADDER.foot - 0.16, rx: -Math.PI / 2, ppm: 200 });

  // The deckhead: the deck plate's underside, cut for the companionway's hatch, with its beams
  // athwartships, and the hatch's trunk up through the plate with its edge striped.
  const hx0 = HATCH.x0;
  const hx1 = HATCH.x1;
  box(into, hx0 + WALL, 0.05, len, mats.deckhead, (hx0 - WALL) / 2, TOP + 0.025, mid, false);
  box(into, WALL - hx1, 0.05, len, mats.deckhead, (hx1 + WALL) / 2, TOP + 0.025, mid, false);
  box(into, hx1 - hx0, 0.05, HATCH.z0 - back, mats.deckhead, (hx0 + hx1) / 2, TOP + 0.025, (HATCH.z0 + back) / 2, false);
  for (let z = back + 0.6; z < FORE - 0.3; z += 0.9) {
    if (z > HATCH.z0 - 0.05) {
      box(into, hx0 + WALL, 0.14, 0.08, mats.beam, (hx0 - WALL) / 2, TOP - 0.07, z, false);
      box(into, WALL - hx1, 0.14, 0.08, mats.beam, (hx1 + WALL) / 2, TOP - 0.07, z, false);
    } else {
      box(into, 2 * WALL, 0.14, 0.08, mats.beam, 0, TOP - 0.07, z, false);
    }
  }
  for (const [x, s] of [[hx0, -1], [hx1, 1]]) box(into, 0.03, LEVEL.deck - TOP + 0.05, HATCH.z1 - HATCH.z0, mats.sill, x + s * 0.015, (TOP + LEVEL.deck) / 2, (HATCH.z0 + HATCH.z1) / 2, false);
  box(into, hx1 - hx0 + 0.06, LEVEL.deck - TOP + 0.05, 0.03, mats.sill, (hx0 + hx1) / 2, (TOP + LEVEL.deck) / 2, HATCH.z0 - 0.015, false);
  sign(into, hx1 - hx0 + 0.06, 0.12, (pen, w, h) => chevrons(pen, w, h, { stripe: Math.round(h * 0.8) }), { x: (hx0 + hx1) / 2, y: TOP - 0.06, z: HATCH.z0 - 0.035, ry: Math.PI, ppm: 200 });

  // The side walls: panels, with a frame rib every 1.2 m.
  for (const s of [-1, 1]) {
    plate(into, [[s * WALL, FLOOR, back], [s * WALL, FLOOR, FORE], [s * WALL, TOP, FORE], [s * WALL, TOP, back]], mats.wall);
    for (let z = back + 0.7; z < FORE; z += 1.2) box(into, 0.12, TOP - FLOOR, 0.08, mats.rib, s * (WALL - 0.06), (FLOOR + TOP) / 2, z, false);
  }
  // Two service pipes along the port wall behind the machine, banded water green and fuel brown.
  pipe(into, [WALL - 0.15, FLOOR + 0.35, back], [WALL - 0.15, FLOOR + 0.35, FORE], 0.06, mats.green, 8);
  pipe(into, [WALL - 0.15, FLOOR + 0.6, back], [WALL - 0.15, FLOOR + 0.6, FORE], 0.05, mats.brown, 8);

  // The forward bulkhead, with the opening the companionway comes down through, a fire
  // extinguisher and a grab handle beside it, and the room's plates.
  const sx0 = HATCH.x0 - 0.05;
  const sx1 = HATCH.x1 + 0.05;
  const under = FLOOR + 0.45;
  const fwd = (x0, x1, y0, y1) => plate(into, [[x0, y0, FORE], [x1, y0, FORE], [x1, y1, FORE], [x0, y1, FORE]], mats.side);
  fwd(-WALL, sx0, FLOOR, TOP);
  fwd(sx1, WALL, FLOOR, TOP);
  fwd(sx0, sx1, FLOOR, under);
  for (const x of [sx0, sx1]) box(into, 0.08, TOP - under, 0.1, mats.sill, x, (TOP + under) / 2, FORE - 0.05, false);
  cyl(into, 0.09, 0.09, 0.5, mats.red, sx1 + 0.35, FLOOR + 1.0, FORE - 0.12, 10, false);
  cyl(into, 0.03, 0.03, 0.1, mats.dark, sx1 + 0.35, FLOOR + 1.3, FORE - 0.12, 6, false);
  box(into, 0.14, 0.05, 0.12, mats.dark, sx1 + 0.35, FLOOR + 0.72, FORE - 0.1, false);
  sign(into, 1.3, 0.26, plateOf('ENGINE ROOM'), { x: 1.6, y: TOP - 0.45, z: FORE - 0.01, ry: Math.PI, ppm: 220 });
  sign(into, 0.9, 0.2, plateOf('EAR DEFENDERS', { back: '#1E4E8C', band: null }), { x: 1.6, y: TOP - 0.78, z: FORE - 0.01, ry: Math.PI, ppm: 220 });
  bar(into, [sx0 - 0.1, FLOOR + 0.9, FORE - 0.08], [sx0 - 0.1, FLOOR + 1.9, FORE - 0.08], 0.04, mats.yellow);

  // The machine: bedplate, crankcase with its doors along the walkway side, the cylinder bank
  // with its black rocker covers, fuel pumps and their rail, gauges on stalks.
  const { x0, x1, z0, z1 } = MACHINE;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  box(into, x1 - x0, MACHINE.bed, z1 - z0, mats.bed, cx, FLOOR + MACHINE.bed / 2, cz, false);
  const caseX0 = x0 + 0.4;
  const caseX1 = x1 - 0.4;
  box(into, caseX1 - caseX0, MACHINE.case - FLOOR - MACHINE.bed, z1 - z0 - 0.5, mats.machine, cx, (MACHINE.case + FLOOR + MACHINE.bed) / 2, cz - 0.05, false);
  const bankX0 = x0 + 0.62;
  const bankX1 = x1 - 0.62;
  box(into, bankX1 - bankX0, MACHINE.bank - MACHINE.case, z1 - z0 - 0.75, mats.machine, cx, (MACHINE.bank + MACHINE.case) / 2, cz - 0.1, false);
  for (const [from, to] of [[caseX0, bankX0], [caseX1, bankX1]]) plate(into, [[from, MACHINE.case, z0 + 0.4], [from, MACHINE.case, z1 - 0.35], [to, MACHINE.case + 0.22, z1 - 0.35], [to, MACHINE.case + 0.22, z0 + 0.4]], mats.machine);
  const cylinders = 6;
  const pitch = (z1 - z0 - 0.95) / cylinders;
  for (let i = 0; i < cylinders; i += 1) {
    const z = z0 + 0.5 + pitch * (i + 0.5);
    box(into, bankX1 - bankX0 - 0.1, 0.16, pitch - 0.08, mats.cover, cx, MACHINE.bank + 0.08, z, false);
    for (const dz of [-0.12, 0, 0.12]) box(into, bankX1 - bankX0 - 0.16, 0.03, 0.025, mats.cover, cx, MACHINE.bank + 0.175, z + dz, false);
    cyl(into, 0.2, 0.2, 0.05, mats.machine, caseX0 - 0.02, FLOOR + 0.78, z, 10, false).rotation.z = Math.PI / 2;
    box(into, 0.05, 0.05, 0.05, mats.dark, caseX0 - 0.05, FLOOR + 0.78, z, false);
    box(into, 0.12, 0.2, 0.12, mats.machine, bankX0 - 0.1, MACHINE.case + 0.12, z, false);
    bar(into, [bankX0 - 0.16, MACHINE.case + 0.22, z], [bankX0 - 0.3, MACHINE.case + 0.42, z - 0.1], 0.025, mats.steel);
    pipe(into, [bankX0 - 0.1, MACHINE.case + 0.22, z], [bankX0 + 0.05, MACHINE.bank + 0.02, z], 0.012, mats.steel, 4);
  }
  pipe(into, [bankX0 - 0.2, MACHINE.case + 0.05, z0 + 0.45], [bankX0 - 0.2, MACHINE.case + 0.05, z1 - 0.3], 0.03, mats.steel, 6);
  const dial = std('#FFFFFF', { rough: 0.6 });
  dial.map = canvasTex(64, 64, (pen, w, h) => gauge(pen, w / 2, h / 2, w * 0.42, '', { needle: 0.55 }));
  for (const z of [z0 + 1.0, z0 + 2.4]) {
    pipe(into, [bankX0 - 0.15, MACHINE.bank - 0.05, z], [bankX0 - 0.15, MACHINE.bank + 0.4, z], 0.015, mats.steel, 4);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), dial);
    face.rotation.y = -Math.PI / 2;
    face.position.set(bankX0 - 0.18, MACHINE.bank + 0.48, z);
    into.add(face);
    cyl(into, 0.1, 0.1, 0.04, mats.steel, bankX0 - 0.15, MACHINE.bank + 0.48, z, 10, false).rotation.z = Math.PI / 2;
  }

  // The forward end: the gear case, the turbocharger high on it with the blue uptake rising to
  // the trunk, the governor box with its red plates, the gauge board, a pipe run with flanged
  // elbows across the bottom, three brass filters with gauges on top, a black hose.
  const endZ = z1;
  box(into, caseX1 - caseX0 + 0.2, MACHINE.bank - FLOOR - MACHINE.bed - 0.1, 0.18, mats.machine, cx, (MACHINE.bank + FLOOR + MACHINE.bed - 0.1) / 2, endZ - 0.3, false);
  const turbo = [cx + 0.45, MACHINE.bank - 0.05, endZ - 0.1];
  cyl(into, 0.36, 0.36, 0.3, mats.machine, ...turbo, 14, false).rotation.x = Math.PI / 2;
  cyl(into, 0.16, 0.2, 0.12, mats.machine, turbo[0], turbo[1], turbo[2] + 0.2, 10, false).rotation.x = Math.PI / 2;
  cyl(into, 0.2, 0.2, 0.08, mats.uptake, turbo[0], turbo[1] + 0.4, turbo[2], 10, false);
  pipe(into, [turbo[0], turbo[1] + 0.3, turbo[2]], [turbo[0], TRUNK.y, turbo[2]], 0.15, mats.uptake, 10);
  pipe(into, [turbo[0], TRUNK.y, turbo[2]], [TRUNK.x, TRUNK.y, turbo[2] - 0.1], 0.17, mats.uptake, 10);
  cyl(into, TRUNK.r + 0.02, TRUNK.r + 0.02, 0.1, mats.uptake, TRUNK.x, TRUNK.y, turbo[2] - 0.12, 10, false).rotation.x = Math.PI / 2;
  box(into, 0.42, 0.62, 0.34, mats.governor, cx - 0.75, MACHINE.case + 0.05, endZ - 0.12, false);
  box(into, 0.2, 0.12, 0.012, mats.red, cx - 0.82, MACHINE.case + 0.2, endZ + 0.055, false);
  box(into, 0.12, 0.08, 0.012, mats.red, cx - 0.68, MACHINE.case - 0.1, endZ + 0.055, false);
  bar(into, [cx - 0.95, MACHINE.case - 0.15, endZ - 0.05], [cx - 1.35, MACHINE.case - 0.15, endZ - 0.05], 0.04, mats.steel);
  const boardW = 0.86;
  const boardH = 0.42;
  const boardAt = [cx + 0.1, FLOOR + 0.82, endZ - 0.2];
  sign(into, boardW, boardH, endBoard, { x: boardAt[0], y: boardAt[1], z: boardAt[2] + 0.005, ppm: 420 });
  box(into, boardW + 0.04, boardH + 0.04, 0.04, mats.dark, boardAt[0], boardAt[1], boardAt[2] - 0.02, false);
  const endNeedles = END_GAUGES.map(([, run], i) => ({
    pivot: needle(zone, [boardAt[0] - boardW / 2 + (boardW * (i + 0.5)) / END_GAUGES.length, boardAt[1] + boardH / 2 - boardH * 0.56, boardAt[2] + 0.012], boardH * 0.3, 0, mats.needle),
    run,
    rest: 0.04,
  }));
  const flange = (at, along) => {
    const ring = cyl(into, 0.17, 0.17, 0.05, mats.machine, ...at, 10, false);
    if (along === 'x') ring.rotation.z = Math.PI / 2;
    if (along === 'z') ring.rotation.x = Math.PI / 2;
  };
  const low = FLOOR + 0.5;
  pipe(into, [x0 - 0.05, low, endZ + 0.12], [cx + 0.2, low, endZ + 0.12], 0.11, mats.machine, 10);
  pipe(into, [x0 - 0.05, FLOOR, endZ + 0.12], [x0 - 0.05, low, endZ + 0.12], 0.11, mats.machine, 10);
  pipe(into, [cx + 0.2, low, endZ + 0.12], [cx + 0.2, low, endZ - 0.15], 0.11, mats.machine, 10);
  ball(into, 0.11, mats.machine, x0 - 0.05, low, endZ + 0.12);
  ball(into, 0.11, mats.machine, cx + 0.2, low, endZ + 0.12);
  flange([cx - 0.5, low, endZ + 0.12], 'x');
  flange([x0 - 0.05, low - 0.25, endZ + 0.12]);
  flange([cx + 0.2, low, endZ - 0.02], 'z');
  for (let i = 0; i < 3; i += 1) {
    const fx = x1 - 0.55 + i * 0.22;
    cyl(into, 0.1, 0.1, 0.52, mats.brass, fx, FLOOR + 0.5, endZ + 0.08, 10, false);
    cyl(into, 0.11, 0.11, 0.05, mats.white, fx, FLOOR + 0.78, endZ + 0.08, 10, false);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.065, 12), dial);
    face.position.set(fx, FLOOR + 0.92, endZ + 0.1);
    into.add(face);
    pipe(into, [fx, FLOOR + 0.8, endZ + 0.08], [fx, FLOOR + 0.86, endZ + 0.08], 0.015, mats.steel, 4);
  }
  bar(into, [x1 - 0.7, FLOOR + 0.62, endZ + 0.2], [x1 - 0.05, FLOOR + 0.62, endZ + 0.2], 0.03, mats.machine);
  line(into, [[cx + 0.7, MACHINE.case, endZ - 0.15], [cx + 0.95, MACHINE.case - 0.35, endZ + 0.05], [cx + 0.8, FLOOR + 0.75, endZ + 0.1], [cx + 1.1, FLOOR + 0.45, endZ - 0.1]], 0.025, mats.hose, 10, 5);
  box(into, 0.06, 0.06, 0.04, mats.orange, cx + 0.95, MACHINE.case - 0.35, endZ + 0.07, false);

  // The start panel on the end, the control: a grey box with a green start and a red stop
  // button under its plate, and the run lamp over it.
  const start = box(zone, 0.26, 0.34, 0.1, mats.governor, x0 + 0.2, FLOOR + 1.05, endZ + 0.02, false);
  start.name = 'tug-engine-start';
  box(start, 0.07, 0.07, 0.04, std('#2C8A44', { rough: 0.4 }), -0.05, -0.06, 0.06, false);
  box(start, 0.07, 0.07, 0.04, mats.red, 0.06, -0.06, 0.06, false);
  sign(start, 0.22, 0.07, plateOf('START  STOP', { band: null }), { y: 0.09, z: 0.052, ppm: 600 });
  const runLamp = lit('#1C3A24');
  box(zone, 0.08, 0.08, 0.06, runLamp, x0 + 0.2, FLOOR + 1.28, endZ + 0.03, false);

  // The trunking along the deckhead: the big lagged trunk from the uptake aft over the machine
  // and through the bulkhead, a smaller line beside it, a cable tray along the starboard side,
  // two pipes over the walkway with a valve wheel.
  lagged(into, [TRUNK.x, TRUNK.y, turbo[2] - 0.17], [TRUNK.x, TRUNK.y, back], TRUNK.r, mats, 0.7);
  lagged(into, [3.95, TOP - 0.2, FORE - 0.1], [3.95, TOP - 0.2, back], 0.13, mats, 0.9);
  for (const z of [-4.9, -6.5]) box(into, 0.06, TOP - TRUNK.y - TRUNK.r, 0.06, mats.steel, TRUNK.x, (TOP + TRUNK.y + TRUNK.r) / 2, z, false);
  box(into, 0.5, 0.05, len, mats.tray, -3.9, TOP - 0.22, mid, false);
  for (const x of [-4.06, -3.94, -3.82, -3.72]) pipe(into, [x, TOP - 0.17, FORE], [x, TOP - 0.17, back], 0.025, mats.hose, 4);
  for (let z = back + 0.5; z < FORE; z += 1.1) box(into, 0.04, 0.2, 0.04, mats.tray, -3.9, TOP - 0.1, z, false);
  pipe(into, [-1.6, TOP - 0.2, FORE], [-1.6, TOP - 0.2, back], 0.06, mats.green, 8);
  pipe(into, [-1.35, TOP - 0.2, FORE], [-1.35, TOP - 0.2, back], 0.05, mats.brown, 8);
  cyl(into, 0.13, 0.13, 0.03, mats.uptake, -1.6, TOP - 0.36, -5.3, 10, false);
  pipe(into, [-1.6, TOP - 0.26, -5.3], [-1.6, TOP - 0.36, -5.3], 0.02, mats.steel, 4);

  // The fluorescent tubes on the deckhead over the walkway and the switchboard.
  for (const [x, z] of [[-0.5, -4.4], [-0.5, -6.7], [-2.6, -5.5], [-2.6, -7.2]]) {
    box(into, 0.22, 0.07, 1.3, mats.housing, x, TOP - 0.17, z, false);
    for (const dx of [-0.05, 0.05]) box(into, 0.05, 0.04, 1.2, mats.tube, x + dx, TOP - 0.22, z, false);
  }

  // The switchboard on the starboard wall: cabinets on a plinth, their face of meters, lamps,
  // switches and breakers, an orange handle on each section, conduits up to the tray.
  const bz = (BOARD.z0 + BOARD.z1) / 2;
  const bw = BOARD.z1 - BOARD.z0;
  const bh = BOARD.y1 - FLOOR - 0.1;
  const faceW = bw - 0.04;
  const faceH = bh - 0.04;
  const faceY = FLOOR + 0.1 + bh / 2;
  const left = bz + faceW / 2;                      // the face's left edge, seen from the walkway, is its forward end
  const each = faceW / SECTIONS.length;
  box(into, BOARD.x + WALL, 0.1, bw, mats.dark, (BOARD.x - WALL) / 2, FLOOR + 0.05, bz, false);
  box(into, BOARD.x + WALL - 0.02, bh, bw, mats.cabinet, (BOARD.x - WALL) / 2 - 0.01, faceY, bz, false);
  sign(into, faceW, faceH, boardFace, { x: BOARD.x + 0.002, y: faceY, z: bz, ry: Math.PI / 2, ppm: 300 });
  const boardNeedles = [];
  SECTIONS.forEach((name, s) => {
    const zs = left - each * (s + 0.5);
    bar(into, [BOARD.x + 0.06, FLOOR + 0.55, zs - each * 0.44], [BOARD.x + 0.06, FLOOR + 1.0, zs - each * 0.44], 0.035, mats.orange);
    for (const dy of [0.55, 1.0]) box(into, 0.06, 0.035, 0.035, mats.orange, BOARD.x + 0.03, FLOOR + dy, zs - each * 0.44, false);
    [PAL.lampRed, PAL.lampGreen, PAL.amber, PAL.lampGreen].forEach((colour, i) => {
      if ((s + i) % 2 === 0) box(into, 0.012, 0.03, 0.03, lit(colour), BOARD.x + 0.008, faceY + faceH / 2 - faceH * LAMPS.y, left - each * (s + LAMPS.at(i)), false);
    });
    METERS.forEach((unit, i) => {
      const at = [BOARD.x + 0.01, faceY + faceH / 2 - faceH * 0.24, left - each * (s + 0.2 + 0.3 * i)];
      boardNeedles.push({ pivot: needle(zone, at, each * 0.12, Math.PI / 2, mats.needle), run: 0.45 + 0.25 * hash(s * 3 + i), rest: s === 0 ? 0.42 + 0.1 * i : 0.03 });
    });
    pipe(into, [BOARD.x - 0.15, BOARD.y1 + 0.02, zs], [BOARD.x - 0.15, TOP - 0.22, zs], 0.04, mats.tray, 6);
  });
  sign(into, 1.2, 0.18, plateOf('SWITCHBOARD  440 V'), { x: BOARD.x - 0.08, y: BOARD.y1 + 0.2, z: bz, ry: Math.PI / 2, ppm: 260 });

  // The workbench in the forward starboard corner: a steel bench with a wooden top, a drawer, a
  // vice, the tool board over it; and a drum of lube oil by the machine's aft end.
  const bx = (BENCH.x0 + BENCH.x1) / 2;
  const bzc = (BENCH.z0 + BENCH.z1) / 2;
  box(into, BENCH.x1 - BENCH.x0, 0.06, BENCH.z1 - BENCH.z0 - 0.1, mats.wood, bx, FLOOR + 0.9, bzc - 0.05, false);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(into, 0.05, 0.87, 0.05, mats.steel, bx + dx * ((BENCH.x1 - BENCH.x0) / 2 - 0.05), FLOOR + 0.435, bzc + dz * ((BENCH.z1 - BENCH.z0) / 2 - 0.12), false);
  box(into, BENCH.x1 - BENCH.x0 - 0.1, 0.2, 0.5, mats.cabinet, bx, FLOOR + 0.75, bzc + 0.05, false);
  box(into, 0.02, 0.04, 0.16, mats.dark, BENCH.x1 - 0.04, FLOOR + 0.75, bzc + 0.05, false);
  box(into, 0.16, 0.14, 0.12, mats.steel, BENCH.x1 - 0.12, FLOOR + 1.0, bzc - 0.25, false);
  box(into, 0.04, 0.04, 0.24, mats.steel, BENCH.x1 - 0.02, FLOOR + 1.02, bzc - 0.25, false);
  sign(into, BENCH.z1 - BENCH.z0 - 0.15, 0.62, toolBoard, { x: -WALL + 0.02, y: FLOOR + 1.45, z: bzc - 0.05, ry: Math.PI / 2, ppm: 200 });
  const drum = [x0 - 0.45, z0 + 0.2];
  cyl(into, 0.29, 0.29, 0.88, mats.uptake, drum[0], FLOOR + 0.44, drum[1], 12, false);
  for (const y of [0.3, 0.62]) cyl(into, 0.3, 0.3, 0.04, mats.dark, drum[0], FLOOR + y, drum[1], 12, false);
  sign(into, 0.3, 0.16, plateOf('LUBE OIL', { back: '#E6E3DA', ink: PAL.ink, band: null }), { x: drum[0], y: FLOOR + 0.46, z: drum[1] + 0.295, ppm: 400 });

  // The guard rail along the walkway side of the machine.
  for (const z of [z0 + 0.3, cz, z1 - 0.55]) box(into, 0.05, 1.0, 0.05, mats.yellow, x0 - 0.08, FLOOR + 0.5, z, false);
  bar(into, [x0 - 0.08, FLOOR + 1.0, z0 + 0.3], [x0 - 0.08, FLOOR + 1.0, z1 - 0.55], 0.045, mats.yellow);

  return { endNeedles, boardNeedles, runLamp };
}

// A round knob of pipework at an elbow.
function ball(parent, r, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 5), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// The doorway between the engine room and the thrust bay: the bulkhead round it and a heavy frame
// on each face with a raised sill, its name over it on each side.
function partition(into, mats) {
  const face = (z, out) => {
    for (const [a, b, y0, y1] of [[-WALL, -GAP_HALF, FLOOR, TOP], [GAP_HALF, WALL, FLOOR, TOP], [-GAP_HALF, GAP_HALF, GAP_HIGH, TOP]]) plate(into, [[a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z]], mats.side);
    for (const s of [-1, 1]) box(into, 0.14, GAP.span[1] + 0.1, 0.1, mats.sill, s * (GAP_HALF + 0.07), FLOOR + (GAP.span[1] + 0.1) / 2, z + out * 0.05, false);
    box(into, 2 * GAP_HALF + 0.28, 0.14, 0.1, mats.sill, 0, GAP_HIGH + 0.07, z + out * 0.05, false);
  };
  face(PART + THICK / 2, 1);
  face(PART - THICK / 2, -1);
  for (const s of [-1, 1]) box(into, 0.02, GAP.span[1], THICK, mats.sill, s * GAP_HALF, FLOOR + GAP.span[1] / 2, PART, false);
  box(into, 2 * GAP_HALF, 0.02, THICK, mats.sill, 0, GAP_HIGH, PART, false);
  box(into, 2 * GAP_HALF, 0.04, THICK + 0.1, mats.sill, 0, FLOOR + 0.02, PART, false);
  sign(into, 2 * GAP_HALF, THICK + 0.08, (pen, w, h) => chevrons(pen, w, h, { stripe: Math.round(h * 0.45) }), { x: 0, y: FLOOR + 0.042, z: PART, rx: -Math.PI / 2, ppm: 160 });
  sign(into, 1.2, 0.22, plateOf('THRUST BAY'), { x: -0.2, y: GAP_HIGH + 0.27, z: PART + THICK / 2 + 0.11, ppm: 220 });
  sign(into, 1.2, 0.22, plateOf('ENGINE ROOM'), { x: 0.2, y: GAP_HIGH + 0.27, z: PART - THICK / 2 - 0.11, ry: Math.PI, ppm: 220 });
  // Where the trunk goes through: a collar round it on each face.
  for (const z of [PART + THICK / 2 + 0.03, PART - THICK / 2 - 0.03]) cyl(into, TRUNK.r + 0.08, TRUNK.r + 0.08, 0.06, mats.sill, TRUNK.x, TRUNK.y, z, 12, false).rotation.x = Math.PI / 2;
}

// The thrust bay: the grated floor and the chequer walk panel, the deckhead, the quilted side
// walls, the tiled aft bulkhead with the three mount rings and their domes and blankets, the feed
// manifold the trunk comes down into, the header across the deckhead and the feed lines down each
// side and into the middle mount, the channel beams in the upper corners.
function thrustBay(into, mats) {
  const front = PART - THICK / 2;
  const len = front - AFT;
  const mid = (front + AFT) / 2;
  box(into, 2 * WALL, 0.04, len, mats.grate, 0, FLOOR - 0.02, mid, false);
  box(into, 1.4, 0.03, 0.95, mats.walk, 0, FLOOR + 0.015, mid - 0.1, false);
  for (const s of [-1, 1]) box(into, 0.04, 0.035, 0.95, mats.steel, s * 0.7, FLOOR + 0.017, mid - 0.1, false);
  box(into, 0.62, 0.08, 0.42, mats.white, -0.15, FLOOR + 0.07, mid - 0.15, false);
  box(into, 0.36, 0.06, 0.26, mats.steel, 0.32, FLOOR + 0.06, mid - 0.25, false);
  box(into, 2 * WALL, 0.05, len, mats.deckhead, 0, TOP + 0.025, mid, false);
  for (const s of [-1, 1]) {
    plate(into, [[s * WALL, FLOOR, front], [s * WALL, FLOOR, AFT], [s * WALL, TOP, AFT], [s * WALL, TOP, front]], mats.blanket);
    box(into, 0.24, 0.2, len, mats.channel, s * (WALL - 0.2), TOP - 0.14, mid, false);
    for (const z of [mid - 0.5, mid + 0.4]) box(into, 0.06, 0.14, 0.1, mats.red, s * (WALL - 0.33), TOP - 0.2, z, false);
  }

  // The aft bulkhead, tiled, and each mount: a quilted blanket ring, the steel ring, the dome.
  sign(into, 2 * WALL, TOP - FLOOR, tiles, { x: 0, y: (FLOOR + TOP) / 2, z: AFT + 0.005, ppm: 70 });
  for (const [x, y] of BELLS) {
    const blanket = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.28, 20, 1), mats.blanket);
    blanket.position.set(x, y, AFT + 0.06);
    into.add(blanket);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.07, 6, 20), mats.steel);
    ring.position.set(x, y, AFT + 0.08);
    into.add(ring);
    // The dome ring: stepped rings of tile, each higher edge lit, round a deep recess at the heart.
    const steps = [[1.3, 0], [1.3, 0.1], [1.12, 0.12], [1.12, 0.22], [0.92, 0.24], [0.92, 0.34], [0.7, 0.36], [0.7, 0.44], [0.46, 0.44], [0.42, 0.1], [0.0, 0.1]];
    const dome = new THREE.Mesh(new THREE.LatheGeometry(steps.map(([r, d]) => new THREE.Vector2(r, d)), 20), mats.dome);
    dome.rotation.x = Math.PI / 2;
    dome.position.set(x, y, AFT + 0.02);
    into.add(dome);
    for (const [r, d] of [[1.3, 0.1], [1.12, 0.22], [0.92, 0.34], [0.7, 0.44]]) {
      const rim = new THREE.Mesh(new THREE.RingGeometry(r - 0.07, r, 20, 1), mats.rim);
      rim.position.set(x, y, AFT + 0.02 + d + 0.004);
      into.add(rim);
    }
    const heart = new THREE.Mesh(new THREE.CircleGeometry(0.4, 14), mats.domeGlow);
    heart.position.set(x, y, AFT + 0.02 + 0.105);
    into.add(heart);
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      box(into, 0.08, 0.08, 0.06, mats.steel, x + Math.cos(a) * 0.96, y + Math.sin(a) * 0.96, AFT + 0.14, false);
    }
  }

  // The feed manifold: the trunk from the engine room comes down into a valve chest standing on
  // the floor, with its handwheel; a riser from it up to the header.
  const { x: mx, z0: mz0, z1: mz1, half, high } = MANIFOLD;
  const mz = (mz0 + mz1) / 2;
  lagged(into, [TRUNK.x, TRUNK.y, front], [TRUNK.x, TRUNK.y, mz], TRUNK.r, mats, 0.4);
  box(into, half * 2, high - FLOOR, mz1 - mz0, mats.machine, mx, (high + FLOOR) / 2, mz, false);
  box(into, half * 2 + 0.08, 0.06, mz1 - mz0 + 0.08, mats.sill, mx, FLOOR + 0.03, mz, false);
  for (const y of [FLOOR + 0.6, FLOOR + 1.1]) box(into, half * 2 + 0.04, 0.05, mz1 - mz0 + 0.04, mats.sill, mx, y, mz, false);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 4, 12), mats.red);
  wheel.rotation.y = Math.PI / 2;
  wheel.position.set(mx - half - 0.12, FLOOR + 0.9, mz);
  into.add(wheel);
  pipe(into, [mx - half, FLOOR + 0.9, mz], [mx - half - 0.12, FLOOR + 0.9, mz], 0.02, mats.steel, 4);
  sign(into, 0.5, 0.14, plateOf('FEED  MAIN'), { x: mx - half - 0.005, y: FLOOR + 1.35, z: mz, ry: -Math.PI / 2, ppm: 400 });
  pipe(into, [mx, high, mz], [mx, HEADER.y, HEADER.z], 0.15, mats.foil, 8);

  // The header across the deckhead, the lines down each side into the outer mounts with dark
  // hoses beside them, and the line along the deckhead into the middle mount.
  lagged(into, [-WALL + 0.55, HEADER.y, HEADER.z], [WALL - 0.55, HEADER.y, HEADER.z], HEADER.r, mats, 0.8);
  for (const s of [-1, 1]) {
    const [bx, by] = BELLS.find(([x]) => Math.sign(x) === s);
    const out = s * (WALL - 0.4);
    const down = [[s * (WALL - 0.55), HEADER.y, HEADER.z], [out, HEADER.y - 0.2, HEADER.z - 0.25], [out, by + 0.45, (HEADER.z + AFT) / 2], [bx + s * 1.0, by, AFT + 0.35]];
    line(into, down, 0.2, mats.foil, 14, 8);
    line(into, down.map(([x, y, z], i) => [x - s * 0.24, y - (i ? 0.15 : 0), z + 0.12]), 0.06, mats.hoseBlue, 12, 6);
    for (const k of [0.4, 0.7]) {
      const p = [out, HEADER.y - 0.2 + (by + 0.45 - HEADER.y + 0.2) * k, HEADER.z - 0.25 + ((HEADER.z + AFT) / 2 - HEADER.z + 0.25) * k];
      cyl(into, 0.23, 0.23, 0.08, mats.strap, ...p, 10, false);
    }
  }
  const centre = BELLS.find(([x]) => x === 0) ?? BELLS[1];
  line(into, [[0, HEADER.y, HEADER.z], [0, TOP - 0.16, (HEADER.z + AFT) / 2], [0, centre[1] + 1.0, AFT + 0.22]], 0.13, mats.foil, 10, 8);
}

// Lamps: three tube-lit pools in the engine room, one work light in the thrust bay, and a dim fill.
function lamps(zone) {
  zone.add(new THREE.HemisphereLight('#9AA2AA', '#2A2018', 0.14));
  for (const at of [[-0.5, TOP - 0.35, -4.5], [-0.5, TOP - 0.35, -6.9], [-2.9, TOP - 0.35, -6.0]]) lamp(zone, '#EAF1FF', 3.4, 6, at, 1.8);
  lamp(zone, '#FFD6A8', 3.0, 5, [-0.6, TOP - 0.4, (PART + AFT) / 2], 1.8);
}

export function build({ zones }) {
  const zone = zones.engines;
  if (!zone) return {};
  const mats = insideMats();
  const into = new THREE.Group();
  zone.add(into);
  const own = engineRoom(zone, into, mats);
  partition(into, mats);
  thrustBay(into, mats);
  gather(into, zone);
  lamps(zone);
  for (const dial of [...own.endNeedles, ...own.boardNeedles]) dial.pivot.rotation.z = turnFor(dial.rest);
  return { ...own, dome: mats.dome, glow: mats.domeGlow, level: 0, last: null, on: false };
}

export const controls = [
  {
    id: 'tug-engine-run',
    part: 'tug-engine-start',
    kind: 'button',
    label: 'Main engine: run up',
    tip: (own) => (own?.on ? 'Main engine: running, stop it' : 'Main engine: run up'),
    seconds: 0.5,
    // Each press starts the machine or stops it; idle() brings its needles up or down.
    move: (p, own, state) => {
      if (!own || !state) return;
      own.on = !!state.on;
    },
  },
];

const RUN_LAMP = { off: new THREE.Color('#1C3A24'), on: new THREE.Color(PAL.lampGreen) };
const DOME_HEAT = new THREE.Color('#8A3A12');
const GLOW_COLD = new THREE.Color('#2A1A10');
const GLOW_HOT = new THREE.Color('#FFB468');

// Every frame aboard: the machine runs when started from its panel or whenever the ship flies;
// its needles come up with it and shiver while it runs; the domes in the thrust bay glow while
// the mains burn.
export function idle(t, own, drive = {}) {
  if (!own?.endNeedles) return;
  const flying = drive.phase && drive.phase !== 'docked' && drive.phase !== 'orbit';
  const want = own.on || flying ? 1 : 0;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.level += (want - own.level) * Math.min(1, dt * 1.2);
  const k = own.level;
  [...own.endNeedles, ...own.boardNeedles].forEach((dial, i) => {
    const shiver = k * 0.012 * Math.sin(t * (9 + i) + i);
    dial.pivot.rotation.z = turnFor(clamp(dial.rest + (dial.run - dial.rest) * k + shiver));
  });
  own.runLamp.color.copy(RUN_LAMP.off).lerp(RUN_LAMP.on, k);
  const mains = fires(drive).mains;
  own.dome.emissive.copy(DOME_COLD).lerp(DOME_HEAT, mains);
  own.glow?.color.copy(GLOW_COLD).lerp(GLOW_HOT, mains);
}

export function cockpit() {
  return {};
}
