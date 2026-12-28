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
// behind a spacecraft's engines, frame 42): the three tiled domes on the dark tiled aft bulkhead
// at the bells' places, insulated feed lines curving down each side into them from the manifold
// the trunk feeds, and a chequer walk panel. The machine is run up from the start panel on its
// end; its needles and run lamp follow it, and it runs whenever the ship flies.
//
// What this file gives, as every part of the inside does (stock.js, rooms): AREAS, DOORWAYS,
// build, controls, idle, cockpit; and for the hull, outside() and burn().
import { THREE, std, basic, box, cyl, glow, sign, canvasTex } from '../../../storyboard/rig.js';
import { relief, roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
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
// The tiles of the thrust bay's aft bulkhead, eleven rows from its floor to its deckhead.
const TILE = (TOP - FLOOR) / 11;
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

// Panels of a wall: a light upper and a grey dado below, with their seams, repeated. Its rivets and
// streaks are photographed (insideMats).
let panelPicture = null;
function panelCanvas(pen, w, h) {
  pen.fillStyle = '#8F8A7C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#4E555B';
  pen.fillRect(0, h * 0.62, w, h * 0.38);
  pen.fillStyle = '#3A3F44';
  pen.fillRect(0, h * 0.6, w, h * 0.025);
  // Grime: soot darkening toward the deckhead, oil along the dado.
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
  pen.fillStyle = 'rgba(60,60,56,0.55)';
  pen.fillRect(0, 0, 2, h);
  pen.fillRect(w - 2, 0, 2, h);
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

// Heat-shield tiles, `ROWS` rows of as many as fit the width, each a square with rounded corners
// standing out of its dark joint. `colour` gives a tile's colour for a number from 0 to 1 and `marks`
// draws what is on it; `bond` sets every other row half a tile along, and one that runs off the end comes
// in again at the start, so the picture repeats. With `heights` it draws how high each stands (relief).
const ROWS = 8;
function tiled({ joint, colour, marks, bond = false }, heights = false) {
  return (pen, w, h) => {
    const cell = h / ROWS;
    const square = (x, y, inset, fill) => {
      pen.fillStyle = fill;
      pen.beginPath();
      pen.roundRect(x + inset, y + inset, cell - 2 * inset, cell - 2 * inset, cell * 0.07);
      pen.fill();
    };
    pen.fillStyle = heights ? '#303030' : joint;
    pen.fillRect(0, 0, w, h);
    const across = Math.round(w / cell);
    for (let row = 0; row < ROWS; row += 1) {
      const along = bond && row % 2 ? 0.5 : 0;
      for (let i = along ? -1 : 0; i < across; i += 1) {
        const n = ((i + across) % across) + row * across;
        const [x, y, k] = [(i + along) * cell, row * cell, hash(n * 1.7 + 5)];
        if (heights) {
          // The edge rolls over into the joint, and no two tiles are set quite level.
          const top = 150 + Math.round(24 * hash(n + 90));
          for (let s = 0; s <= 5; s += 1) square(x, y, cell * (0.02 + 0.008 * s), `rgb(${[0, 1, 2].map(() => Math.round(48 + (top - 48) * Math.sin((s / 5) * (Math.PI / 2)))).join()})`);
        } else {
          square(x, y, cell * 0.022, colour(k));
          // Heat has darkened it toward its edges, some tiles more than others.
          for (let s = 0; s < 3; s += 1) {
            pen.strokeStyle = `rgba(12,11,10,${(0.05 + 0.09 * hash(n + 31)).toFixed(3)})`;
            pen.lineWidth = cell * (0.05 + 0.06 * s);
            pen.strokeRect(x + cell * 0.022, y + cell * 0.022, cell * 0.956, cell * 0.956);
          }
        }
        marks(pen, x, y, cell, k, heights, n);
      }
    }
  };
}

// The thrust bay's aft bulkhead: black tiles, worn, with a pale plug where one has been drilled and
// filled.
const BLACK_TILES = {
  joint: '#101114',
  colour: (k) => (k > 0.92 ? '#3A3C40' : k > 0.6 ? '#2A2C30' : '#222327'),
  marks(pen, x, y, cell, k, heights) {
    if (k <= 0.88) return;
    pen.fillStyle = heights ? '#D8D8D8' : 'rgba(200,200,190,0.35)';
    pen.beginPath();
    pen.arc(x + cell * (0.3 + 0.4 * hash(k * 91)), y + cell * 0.36, cell * 0.06, 0, Math.PI * 2);
    pen.fill();
  },
};

// The domes' tiles: grey, some new and pale, those with their part number stencilled on.
const GREY_TILES = {
  joint: '#16171A',
  bond: true,
  colour: (k) => (k > 0.9 ? '#B8B4A6' : k > 0.55 ? '#7C8086' : k > 0.25 ? '#6A6E75' : '#55585E'),
  marks(pen, x, y, cell, k, heights, n) {
    if (k <= 0.8 || heights) return;
    pen.fillStyle = 'rgba(15,14,12,0.45)';
    pen.fillRect(x + cell * 0.32, y + cell * 0.57, cell * 0.36, cell * 0.022);
    stencil(pen, `${391 + (n % 7)}-${100 + Math.floor(hash(n) * 800)}`, x + cell * 0.5, y + cell * 0.47, cell * 0.12, 'rgba(15,14,12,0.6)', 'center', cell * 0.5);
  },
};

// The outline of a mount painted round it on the bulkhead: yellow-green within, red without, on a
// clear square `OUTLINE` metres across.
const OUTLINE = 2.8;
function outline(pen, w, h) {
  for (const [paint, r, wide] of [['#A9B23A', 1.32, 0.05], ['#B8492A', 1.37, 0.02]]) {
    pen.strokeStyle = paint;
    pen.lineWidth = (wide * w) / OUTLINE;
    pen.beginPath();
    pen.arc(w / 2, h / 2, (r * w) / OUTLINE, 0, Math.PI * 2);
    pen.stroke();
  }
}

// The quilted insulation blanket on the thrust bay's walls: pale square pads puffed up between their
// stitched seams, `across` and `up` a wall, `puff` metres deep. One tile of its picture is `tile` pads
// each way.
const QUILT = { across: 6, up: 7, tile: 4, puff: 0.022 };
// A point of the quilt at x, y in pads: how high the cloth stands (0 in a seam, about 1 in the middle
// of a pad), puckered where the stitching draws it in; and whether it is on a stitch.
function quilted(x, y) {
  const n = Math.floor(x) + 8 * Math.floor(y);
  const across = Math.sin(Math.PI * (x % 1));
  const up = Math.sin(Math.PI * (y % 1));
  const swell = (s) => 1 - (1 - s) ** 2;
  const pucker = (along, s, k) => Math.sin(Math.PI * 2 * (8 * along + hash(k))) * (0.6 + 0.4 * Math.sin(Math.PI * 2 * (3 * along + hash(k + 5)))) * s * Math.exp(-5 * s);
  const high = swell(across) * swell(up) * (0.86 + 0.14 * hash(n + 3)) + 0.6 * (pucker(y, across, n) * up + pucker(x, up, n + 40) * across);
  const dash = (along) => (along * 22) % 1 < 0.66;
  const stitch = (across < 0.022 && dash(y)) || (up < 0.022 && dash(x));
  return { n, high: Math.min(1.1, Math.max(0, high)) + (stitch ? 0.07 : 0), stitch };
}
// Two pictures of a tile of it: its colours, and its heights for relief(). A height is spread over the
// three channels by the weights relief() reads them with, for finer steps than one channel has.
const STEPS = [[0, 0, 0], [0, 0, 1], [1, 0, 0], [1, 0, 1], [0, 1, 0], [0, 1, 1], [1, 1, 0], [1, 1, 1]];
const WEIGHTS = [0, 0.15, 0.3, 0.45, 0.55, 0.7, 0.85, 1];
const quilt = (heights) => (pen, w, h) => {
  const picture = pen.createImageData(w, h);
  if (!picture?.data) return;                       // under Node the canvas draws nothing
  const [seam, thread, ...pads] = [[142, 146, 142], [146, 149, 143], [210, 213, 208], [190, 194, 188]];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const { n, high, stitch } = quilted((x / w) * QUILT.tile, (y / h) * QUILT.tile);
      const level = high * 210;
      const step = STEPS[WEIGHTS.findLastIndex((weight) => weight <= level % 1)];
      const cloth = pads[hash(n * 3.1) > 0.5 ? 0 : 1];
      const k = Math.min(1, high * 2.4);
      for (let c = 0; c < 3; c += 1) picture.data[(y * w + x) * 4 + c] = heights ? Math.floor(level) + step[c] : stitch ? thread[c] : seam[c] * (0.62 + 0.38 * k) * (1 - k) + cloth[c] * k;
      picture.data[(y * w + x) * 4 + 3] = 255;
    }
  }
  pen.putImageData(picture, 0, 0);
};

// A side wall's quilting, on side `s`, from z0 aft to z1 and y0 up to y1: each pad a low block with
// sloping sides, its seams on the wall. The light rolls over the pads by their relief, so the blocks
// carry the wall's own normal.
function quilting(parent, s, [z0, z1], [y0, y1], material) {
  const [position, normal, uv] = [[], [], []];
  const { across, up, tile, puff } = QUILT;
  const corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const inset = 0.24;
  for (let i = 0; i < across; i += 1) {
    for (let j = 0; j < up; j += 1) {
      const foot = corners.map(([a, b]) => [i + a, j + b, 0]);
      const top = corners.map(([a, b]) => [i + inset + a * (1 - 2 * inset), j + inset + b * (1 - 2 * inset), puff]);
      const faces = [top, ...corners.map((_, k) => [foot[k], foot[(k + 1) % 4], top[(k + 1) % 4], top[k]])];
      for (const face of faces) {
        for (const k of s < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
          const [a, b, off] = face[k];
          position.push(s * (WALL - off), y0 + (b / up) * (y1 - y0), z0 + (a / across) * (z1 - z0));
          normal.push(-s, 0, 0);
          uv.push(a / tile, b / tile);
        }
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(shape, material);
  parent.add(mesh);
  return mesh;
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

// What is printed on the switchboard: each section's name plate and the faces of its meters. Its
// doors, bezels, lamps, switches and breakers are built (switchboard).
const SECTIONS = ['MAIN BUS', 'LIFT  1 / 2', 'MAINS FEED', 'FORGE  SHORE'];
const METERS = ['V', 'A', 'Hz'];
const LAMPS = { y: 0.42, at: (i) => 0.18 + 0.21 * i };
function boardFace(pen, w, h) {
  pen.fillStyle = '#3B4147';
  pen.fillRect(0, 0, w, h);
  const each = w / SECTIONS.length;
  SECTIONS.forEach((name, s) => {
    stencil(pen, name, (s + 0.5) * each, h * 0.083, h * 0.042, PAL.paper, 'center', each * 0.72);
    METERS.forEach((unit, i) => gauge(pen, each * (s + 0.2 + 0.3 * i), h * 0.24, each * 0.12, unit));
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

// The tool board over the workbench: a pale pegboard. The tools on it are built (tools).
function toolBoard(pen, w, h) {
  pen.fillStyle = '#C9C2AE';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(40,34,28,0.6)';
  for (let y = 8; y < h; y += 12) {
    for (let x = 8; x < w; x += 12) {
      pen.beginPath();
      pen.arc(x, y, 1.6, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

// A material of this file's own wear, where the kit's choice for its colour is not the one wanted:
// lit smoothly, and left alone by the kit's finish.
function worn(material, how) {
  const all = { ship: 'tug', room: 'room', ahead: 0, dirt: '#3A2E22', bare: '#8E9296', scale: 1.6, contrast: 1.3, chips: 0, ...how };
  material.flatShading = false;
  wear(material, all);
  material.userData.wearWith ??= all;
  return material;
}
const PLATES = { set: 'panels', setScale: 1.8, setStrength: [0.36, 1.2, 0.8], grime: 0.45, relief: 0.2, mirror: 0.12 };   // riveted, streaked
const KNOCKED = { set: 'painted', setScale: 1.3, setStrength: [0.09, 0.9, 0.9], grime: 0.45, relief: 0.2, mirror: 0.3 };    // thick paint, knocked about
const COATED = { set: 'plastic', setScale: 0.6, setStrength: [0.6, 1.2, 1], grime: 0.4, relief: 0.1, mirror: 0.15 };       // pipes' smooth paint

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
  const blanket = worn(std('#FFFFFF', { rough: 0.7, metal: 0.1 }), { set: 'canvas', setScale: 0.3, setStrength: [0.5, 0.5, 0.6], grime: 0.4, relief: 0.05 });
  blanket.map = canvasTex(768, 768, quilt(false));
  blanket.normalMap = relief(canvasTex(768, 768, quilt(true)).image, { strength: 15, wrap: true });
  for (const map of [blanket.map, blanket.normalMap]) if (map) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  // The tiles, their relief drawn with them, under the fine pitting of a cast face.
  const inTiles = (material, look, w, h, x, y) => {
    material.map = canvasTex(w, h, tiled(look));
    material.normalMap = relief(canvasTex(w, h, tiled(look, true)).image, { strength: 2.4, wrap: true });
    for (const map of [material.map, material.normalMap]) {
      if (!map) continue;
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(x, y);
    }
    return worn(material, { set: 'concrete', setScale: 0.7, setStrength: [0.5, 0.6, 0.8], grime: 0.4, relief: 0.1, mirror: 0.1 });
  };
  const dome = inTiles(std('#FFFFFF', { rough: 0.6, metal: 0.25, flat: false, side: THREE.DoubleSide }), GREY_TILES, 2048, 1024, 1, 1);
  const tileWall = inTiles(std('#FFFFFF', { rough: 0.5, metal: 0.1 }), BLACK_TILES, 2048, 1024, (2 * WALL) / (16 * TILE), (TOP - FLOOR) / (ROWS * TILE));
  const mark = worn(std('#FFFFFF', { rough: 0.55, metal: 0.1 }), { ...KNOCKED, grime: 0.35 });
  mark.map = canvasTex(1024, 1024, outline);
  mark.transparent = true;
  mark.depthWrite = false;
  for (const material of [wall, side]) worn(material, PLATES);
  const heart = worn(std('#8A8078', { rough: 0.55, metal: 0.4 }), { set: 'steel', setScale: 0.8, setStrength: [0.8, 1, 1], grime: 0.4, relief: 0.2 });
  heart.map = canvasTex(128, 128, injectorFace);
  heart.emissiveMap = heart.map;
  return {
    floor,
    walk,
    grate,
    wall,
    side,
    blanket,
    deckhead: worn(std('#5C5A53', { rough: 0.85 }), { ...PLATES, setScale: 2.4 }),
    beam: worn(std('#4E4C45', { rough: 0.75 }), KNOCKED),
    rib: worn(std('#47453F', { rough: 0.75 }), KNOCKED),
    machine: worn(std('#5F6B70', { rough: 0.45, metal: 0.3, side: THREE.DoubleSide }), { ...KNOCKED, chips: 0.012, mirror: 0.45 }),
    bed: worn(std('#3C4248', { rough: 0.6, metal: 0.3 }), KNOCKED),
    cover: std('#1D1F22', { rough: 0.3, metal: 0.4 }),
    governor: std('#9DA694', { rough: 0.6 }),
    uptake: worn(std('#2F5584', { rough: 0.45, metal: 0.2 }), KNOCKED),
    brass: std('#A88B4C', { rough: 0.35, metal: 0.75 }),
    // Close under the lamp the weave of the cloth and the brushing of the foil are only just seen.
    lagging: worn(std('#CDBB8E', { rough: 0.6, metal: 0.2 }), { set: 'canvas', setScale: 0.3, setStrength: [0.35, 0.3, 0.4], grime: 0.35, relief: 0.12 }),
    strap: worn(std('#8A7C5C', { rough: 0.7 }), { set: 'canvas', setScale: 0.3, setStrength: [0.5, 0.45, 0.5], grime: 0.35, relief: 0.1 }),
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
    foil: worn(std('#BCA982', { rough: 0.5, metal: 0.5 }), { set: 'metal', setScale: 0.9, setStrength: [0.45, 0.3, 0.5], grime: 0.35, relief: 0.1, mirror: 0.4 }),
    // The photographed rubber is laid in tiles: on a hose its joints would read as cracks, so only a trace of it shows.
    hoseBlue: worn(std('#1E2D4A', { rough: 0.5 }), { set: 'rubber', setScale: 1.8, setStrength: [0.12, 0.04, 0.2], grime: 0.3, relief: 0.03 }),
    channel: std('#D8DADB', { rough: 0.5, metal: 0.3 }),
    dome,
    tileWall,
    mark,
    heart,                                                           // the injector face at each dome's heart: glows with the burn
    rim: worn(std('#D7B947', { rough: 0.45, metal: 0.25 }), { ...KNOCKED, chips: 0.02 }),   // the painted beads on the edges of the dome's steps
    needle: basic('#15171A', { fog: false }),
    white: std('#E6E4DC', { rough: 0.8 }),
    sill: worn(std('#5E656E', { rough: 0.55, metal: 0.3 }), KNOCKED),
    green: worn(std('#2E6B44', { rough: 0.6 }), COATED),
    brown: worn(std('#7A4A2E', { rough: 0.6 }), COATED),
  };
}

// A box with its edges turned to a radius of `r`.
function block(parent, w, h, d, material, x, y, z, r = 0.02, steps = 1) {
  const mesh = new THREE.Mesh(roundedBox(w, h, d, r, steps), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A turned shape without the triangles of no area that a lathe leaves where a profile meets its axis.
function solidOnly(shape) {
  const { index, attributes: { position } } = shape;
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  const kept = [];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(position, corners[k]));
    if (b.sub(a).cross(c.sub(a)).lengthSq() > 1e-16) kept.push(...corners);
  }
  return shape.setIndex(kept);
}

// A turned part from its profile of [radius, height] points, bottom to top, standing along `axis`
// at `at`; edges that turn less than `crease` are lit as round. A picture on it runs evenly up it,
// or, given `rows`, repeats `around` times and reaches rows[i] of itself at point i, its foot toward
// the last. `arc` is the part of the whole turn that is made, as two fractions of it (along z, from
// the bottom).
const ALONG = { y: [0, 0, 0], x: [0, 0, -Math.PI / 2], '-x': [0, 0, Math.PI / 2], z: [Math.PI / 2, 0, 0] };
function turned(parent, profile, sides, material, at, axis = 'y', crease = 0.9, { around = 1, rows = null, arc = [0, 1] } = {}) {
  const [from, part] = [arc[0], arc[1] - arc[0]];
  const shape = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), Math.round(sides * part), from * Math.PI * 2, part * Math.PI * 2);
  const far = [0];
  for (let i = 1; i < profile.length; i += 1) far.push(far[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
  const { uv } = shape.attributes;
  for (let i = 0; i < uv.count; i += 1) {
    if (rows) uv.setXY(i, -(from + uv.getX(i) * part) * around, -rows[i % profile.length]);
    else uv.setY(i, far[i % profile.length] / far[far.length - 1]);
  }
  const mesh = new THREE.Mesh(smoothed(solidOnly(shape), crease), material);
  mesh.position.set(...at);
  mesh.rotation.set(...ALONG[axis]);
  parent.add(mesh);
  return mesh;
}

// The profile of a knob, a button or a lid: `r` across, `h` high from 0, its top edge eased by `e`.
const cap = (r, h, e = h * 0.4) => [[r, 0], [r, h - e], [r - e * 0.3, h - e * 0.3], [r - e, h], [0, h]];
// The ring round a gauge or a lamp of radius `r`, at (x, y, z) on a panel that faces the parent's +z:
// a collar standing `h` off it and closing in over the edge of the glass.
const bezel = (parent, r, h, material, x, y, z) => pipe(parent, [x, y, z], [x, y, z + h], r * 1.2, material, 6, r * 0.97);

// A handle standing off a panel: a round bar from a to b, turned in at both ends to the panel,
// `off` away from it.
function handle(parent, a, b, off, r, material) {
  const [from, to, out] = [a, b, off].map((p) => new THREE.Vector3(...p));
  const at = (k, o) => from.clone().lerp(to, k).addScaledVector(out, o).toArray();
  return line(parent, [at(0, 0), at(0, 0.7), at(0.08, 1), at(0.92, 1), at(1, 0.7), at(1, 0)], r, material, 9, 7);
}

// A handwheel round the y axis of the group it returns: a rim, a hub and three spokes.
function handwheel(parent, r, material, at) {
  const wheel = new THREE.Group();
  wheel.position.set(...at);
  parent.add(wheel);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.11, 6, 26), material);
  rim.rotation.x = Math.PI / 2;
  wheel.add(rim);
  cyl(wheel, r * 0.22, r * 0.22, r * 0.36, material, 0, 0, 0, 10, false);
  for (let i = 0; i < 3; i += 1) pipe(wheel, [0, 0, 0], [Math.sin(i * 2.094) * r, 0, Math.cos(i * 2.094) * r], r * 0.075, material, 6);
  return wheel;
}

// A picture lit by the room's lamps instead of shining by itself, as sign() lays one; given a
// `back` it is fixed on a plate of that material, `thick` deep behind it.
function placard(parent, w, h, draw, o = {}) {
  const mesh = sign(parent, w, h, draw, o);
  const { map } = mesh.material;
  mesh.material.dispose();
  mesh.material = std('#FFFFFF', { rough: 0.5, metal: 0.1 });
  mesh.material.map = map;
  if (o.back) {
    const thick = o.thick ?? 0.02;
    const plateBehind = box(parent, w + 0.016, h + 0.016, thick, o.back, 0, 0, 0, false);
    plateBehind.rotation.copy(mesh.rotation);
    plateBehind.position.copy(mesh.position).add(new THREE.Vector3(0, 0, -thick / 2 - 0.0015).applyEuler(mesh.rotation));
  }
  return mesh;
}

// An insulated pipe from a to b: the lagging and a strap every `every` metres, lying close on it.
function lagged(parent, a, b, r, mats, every = 0.75, sides = 10) {
  pipe(parent, a, b, r, mats.lagging, sides);
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const long = from.distanceTo(to);
  for (let d = every / 2; d < long; d += every) pipe(parent, from.clone().lerp(to, d / long).toArray(), from.clone().lerp(to, Math.min(1, (d + 0.06) / long)).toArray(), r + 0.004, mats.strap, sides);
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
  placard(into, LADDER.x1 - LADDER.x0 + 0.2, 0.18, (pen, w, h) => chevrons(pen, w, h, { stripe: Math.round(h * 0.8) }), { x: (LADDER.x0 + LADDER.x1) / 2, y: FLOOR + 0.006, z: LADDER.foot - 0.16, rx: -Math.PI / 2, ppm: 200 });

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
  placard(into, hx1 - hx0 + 0.06, 0.12, (pen, w, h) => chevrons(pen, w, h, { stripe: Math.round(h * 0.8) }), { x: (hx0 + hx1) / 2, y: TOP - 0.06, z: HATCH.z0 - 0.035, ry: Math.PI, ppm: 200 });

  // The side walls: panels, with a frame rib every 1.2 m.
  for (const s of [-1, 1]) {
    plate(into, [[s * WALL, FLOOR, back], [s * WALL, FLOOR, FORE], [s * WALL, TOP, FORE], [s * WALL, TOP, back]], mats.wall);
    for (let z = back + 0.7; z < FORE; z += 1.2) {
      // The rib behind the tool board stops under it and goes on over it.
      const runs = s < 0 && z > BENCH.z0 ? [[FLOOR, FLOOR + 1.12], [FLOOR + 1.78, TOP]] : [[FLOOR, TOP]];
      for (const [low, high] of runs) box(into, 0.12, high - low, 0.08, mats.rib, s * (WALL - 0.06), (low + high) / 2, z, false);
    }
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
  extinguisher(into, mats, sx1 + 0.35, FLOOR + 0.75, FORE - 0.12);
  placard(into, 1.3, 0.26, plateOf('ENGINE ROOM'), { x: 1.6, y: TOP - 0.45, z: FORE - 0.03, ry: Math.PI, ppm: 220, back: mats.dark });
  placard(into, 0.9, 0.2, plateOf('EAR DEFENDERS', { back: '#1E4E8C', band: null }), { x: 1.6, y: TOP - 0.78, z: FORE - 0.03, ry: Math.PI, ppm: 220, back: mats.dark });
  handle(into, [sx0 - 0.1, FLOOR + 0.9, FORE], [sx0 - 0.1, FLOOR + 1.9, FORE], [0, 0, -0.08], 0.02, mats.yellow);

  // The machine: bedplate, crankcase with its doors along the walkway side, the cylinder bank
  // with its black rocker covers, fuel pumps and their rail, gauges on stalks.
  const { x0, x1, z0, z1 } = MACHINE;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  block(into, x1 - x0, MACHINE.bed, z1 - z0, mats.bed, cx, FLOOR + MACHINE.bed / 2, cz, 0.03);
  const caseX0 = x0 + 0.4;
  const caseX1 = x1 - 0.4;
  block(into, caseX1 - caseX0, MACHINE.case - FLOOR - MACHINE.bed, z1 - z0 - 0.5, mats.machine, cx, (MACHINE.case + FLOOR + MACHINE.bed) / 2, cz - 0.05, 0.05, 2);
  const bankX0 = x0 + 0.62;
  const bankX1 = x1 - 0.62;
  block(into, bankX1 - bankX0, MACHINE.bank - MACHINE.case, z1 - z0 - 0.75, mats.machine, cx, (MACHINE.bank + MACHINE.case) / 2, cz - 0.1, 0.04);
  for (const [from, to] of [[caseX0, bankX0], [caseX1, bankX1]]) plate(into, [[from, MACHINE.case, z0 + 0.4], [from, MACHINE.case, z1 - 0.35], [to, MACHINE.case + 0.22, z1 - 0.35], [to, MACHINE.case + 0.22, z0 + 0.4]], mats.machine);
  const cylinders = 6;
  const pitch = (z1 - z0 - 0.95) / cylinders;
  for (let i = 0; i < cylinders; i += 1) {
    const z = z0 + 0.5 + pitch * (i + 0.5);
    box(into, bankX1 - bankX0 - 0.1, 0.16, pitch - 0.08, mats.cover, cx, MACHINE.bank + 0.08, z, false);
    for (const dz of [-0.12, 0, 0.12]) box(into, bankX1 - bankX0 - 0.16, 0.03, 0.025, mats.cover, cx, MACHINE.bank + 0.175, z + dz, false);
    // A crankcase door: a dished lid with a raised lip, four studs round it and its dog in the middle.
    turned(into, [[0.2, 0], [0.2, 0.036], [0.188, 0.045], [0.16, 0.045], [0.148, 0.03], [0, 0.032]], 32, mats.machine, [caseX0, FLOOR + 0.78, z], '-x');
    for (let k = 0; k < 4; k += 1) cyl(into, 0.011, 0.011, 0.02, mats.steel, caseX0 - 0.046, FLOOR + 0.78 + Math.sin((k + 0.5) * 1.571) * 0.174, z + Math.cos((k + 0.5) * 1.571) * 0.174, 5, false).rotation.z = Math.PI / 2;
    cyl(into, 0.03, 0.03, 0.04, mats.dark, caseX0 - 0.046, FLOOR + 0.78, z, 8, false).rotation.z = Math.PI / 2;
    box(into, 0.022, 0.15, 0.03, mats.dark, caseX0 - 0.07, FLOOR + 0.78, z, false);
    box(into, 0.12, 0.2, 0.12, mats.machine, bankX0 - 0.1, MACHINE.case + 0.12, z, false);
    pipe(into, [bankX0 - 0.13, MACHINE.case + 0.2, z], [bankX0 - 0.3, MACHINE.case + 0.42, z - 0.1], 0.011, mats.steel, 8);
    ball(into, 0.024, mats.cover, bankX0 - 0.3, MACHINE.case + 0.42, z - 0.1, 8, 5);
    pipe(into, [bankX0 - 0.1, MACHINE.case + 0.22, z], [bankX0 + 0.05, MACHINE.bank + 0.02, z], 0.012, mats.steel, 4);
  }
  pipe(into, [bankX0 - 0.2, MACHINE.case + 0.05, z0 + 0.45], [bankX0 - 0.2, MACHINE.case + 0.05, z1 - 0.3], 0.03, mats.steel, 6);
  const dial = std('#FFFFFF', { rough: 0.6 });
  dial.map = canvasTex(64, 64, (pen, w, h) => gauge(pen, w / 2, h / 2, w * 0.42, '', { needle: 0.55 }));
  for (const z of [z0 + 1.0, z0 + 2.4]) {
    pipe(into, [bankX0 - 0.15, MACHINE.bank - 0.05, z], [bankX0 - 0.15, MACHINE.bank + 0.4, z], 0.015, mats.steel, 4);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.09, 32), dial);
    face.rotation.y = -Math.PI / 2;
    face.position.set(bankX0 - 0.18, MACHINE.bank + 0.48, z);
    into.add(face);
    turned(into, [[0, 0], [0.095, 0], [0.105, 0.012], [0.105, 0.048], [0.088, 0.046]], 32, mats.steel, [bankX0 - 0.14, MACHINE.bank + 0.48, z], '-x');
  }

  // The forward end: the gear case, the turbocharger high on it with the blue uptake rising to
  // the trunk, the governor box with its red plates, the gauge board, a pipe run with flanged
  // elbows across the bottom, three brass filters with gauges on top, a black hose.
  const endZ = z1;
  block(into, caseX1 - caseX0 + 0.2, MACHINE.bank - FLOOR - MACHINE.bed - 0.1, 0.18, mats.machine, cx, (MACHINE.bank + FLOOR + MACHINE.bed - 0.1) / 2, endZ - 0.3, 0.05);
  const turbo = [cx + 0.45, MACHINE.bank - 0.05, endZ - 0.1];
  turned(into, [[0, -0.15], [0.28, -0.15], [0.33, -0.12], [0.36, -0.05], [0.36, 0.05], [0.33, 0.12], [0.28, 0.15], [0, 0.15]], 40, mats.machine, turbo, 'z', 0.7);
  cyl(into, 0.16, 0.2, 0.12, mats.machine, turbo[0], turbo[1], turbo[2] + 0.2, 28, false).rotation.x = Math.PI / 2;
  cyl(into, 0.2, 0.2, 0.08, mats.uptake, turbo[0], turbo[1] + 0.4, turbo[2], 28, false);
  pipe(into, [turbo[0], turbo[1] + 0.3, turbo[2]], [turbo[0], TRUNK.y, turbo[2]], 0.15, mats.uptake, 28);
  ball(into, 0.17, mats.uptake, turbo[0], TRUNK.y, turbo[2], 28, 14);
  pipe(into, [turbo[0], TRUNK.y, turbo[2]], [TRUNK.x, TRUNK.y, turbo[2] - 0.1], 0.17, mats.uptake, 28);
  turned(into, [[0, -0.05], [TRUNK.r + 0.008, -0.05], [TRUNK.r + 0.02, -0.038], [TRUNK.r + 0.02, 0.038], [TRUNK.r + 0.008, 0.05], [0, 0.05]], 40, mats.uptake, [TRUNK.x, TRUNK.y, turbo[2] - 0.12], 'z');
  block(into, 0.42, 0.62, 0.34, mats.governor, cx - 0.75, MACHINE.case + 0.05, endZ - 0.12, 0.035);
  box(into, 0.2, 0.12, 0.012, mats.red, cx - 0.82, MACHINE.case + 0.2, endZ + 0.055, false);
  box(into, 0.12, 0.08, 0.012, mats.red, cx - 0.68, MACHINE.case - 0.1, endZ + 0.055, false);
  pipe(into, [cx - 0.95, MACHINE.case - 0.15, endZ - 0.05], [cx - 1.33, MACHINE.case - 0.15, endZ - 0.05], 0.016, mats.steel, 10);
  ball(into, 0.028, mats.cover, cx - 1.33, MACHINE.case - 0.15, endZ - 0.05, 12, 8);
  const boardW = 0.86;
  const boardH = 0.42;
  const boardAt = [cx + 0.1, FLOOR + 0.82, endZ - 0.2];
  placard(into, boardW, boardH, endBoard, { x: boardAt[0], y: boardAt[1], z: boardAt[2] + 0.005, ppm: 420 });
  block(into, boardW + 0.04, boardH + 0.04, 0.04, mats.dark, boardAt[0], boardAt[1], boardAt[2] - 0.02, 0.012);
  END_GAUGES.forEach((_, i) => bezel(into, boardH * 0.3, 0.02, mats.steel, boardAt[0] - boardW / 2 + (boardW * (i + 0.5)) / END_GAUGES.length, boardAt[1] + boardH / 2 - boardH * 0.56, boardAt[2] + 0.005));
  const endNeedles = END_GAUGES.map(([, run], i) => ({
    pivot: needle(zone, [boardAt[0] - boardW / 2 + (boardW * (i + 0.5)) / END_GAUGES.length, boardAt[1] + boardH / 2 - boardH * 0.56, boardAt[2] + 0.012], boardH * 0.3, 0, mats.needle),
    run,
    rest: 0.04,
  }));
  const flange = (at, along) => {
    const ring = cyl(into, 0.17, 0.17, 0.05, mats.machine, ...at, 28, false);
    if (along === 'x') ring.rotation.z = Math.PI / 2;
    if (along === 'z') ring.rotation.x = Math.PI / 2;
  };
  const low = FLOOR + 0.5;
  pipe(into, [x0 - 0.05, low, endZ + 0.12], [cx + 0.2, low, endZ + 0.12], 0.11, mats.machine, 24);
  pipe(into, [x0 - 0.05, FLOOR, endZ + 0.12], [x0 - 0.05, low, endZ + 0.12], 0.11, mats.machine, 24);
  pipe(into, [cx + 0.2, low, endZ + 0.12], [cx + 0.2, low, endZ - 0.15], 0.11, mats.machine, 24);
  ball(into, 0.11, mats.machine, x0 - 0.05, low, endZ + 0.12, 24, 12);
  ball(into, 0.11, mats.machine, cx + 0.2, low, endZ + 0.12, 24, 12);
  flange([cx - 0.5, low, endZ + 0.12], 'x');
  flange([x0 - 0.05, low - 0.25, endZ + 0.12]);
  flange([cx + 0.2, low, endZ - 0.02], 'z');
  for (let i = 0; i < 3; i += 1) {
    const fx = x1 - 0.55 + i * 0.22;
    turned(into, [[0, -0.27], [0.07, -0.262], [0.1, -0.22], [0.1, 0.25]], 16, mats.brass, [fx, FLOOR + 0.51, endZ + 0.08]);
    turned(into, [[0.1, 0], [0.11, 0.008], [0.11, 0.04], [0.1, 0.05], [0, 0.056]], 16, mats.white, [fx, FLOOR + 0.755, endZ + 0.08]);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.065, 20), dial);
    face.position.set(fx, FLOOR + 0.92, endZ + 0.1);
    into.add(face);
    pipe(into, [fx, FLOOR + 0.8, endZ + 0.08], [fx, FLOOR + 0.86, endZ + 0.08], 0.015, mats.steel, 4);
  }
  pipe(into, [x1 - 0.7, FLOOR + 0.62, endZ + 0.2], [x1 - 0.05, FLOOR + 0.62, endZ + 0.2], 0.018, mats.machine, 10);
  line(into, [[cx + 0.7, MACHINE.case, endZ - 0.15], [cx + 0.95, MACHINE.case - 0.35, endZ + 0.05], [cx + 0.8, FLOOR + 0.75, endZ + 0.1], [cx + 1.1, FLOOR + 0.45, endZ - 0.1]], 0.025, mats.hose, 16, 7);
  box(into, 0.06, 0.06, 0.04, mats.orange, cx + 0.95, MACHINE.case - 0.35, endZ + 0.07, false);

  // The start panel on the end, the control: a grey box with a green start and a red stop
  // button under its plate, and the run lamp over it.
  const start = box(zone, 0.26, 0.34, 0.1, mats.governor, x0 + 0.2, FLOOR + 1.05, endZ + 0.02, false);
  start.geometry = roundedBox(0.26, 0.34, 0.1, 0.02);
  start.name = 'tug-engine-start';
  for (const [bx, paint] of [[-0.055, std('#2C8A44', { rough: 0.4 })], [0.06, mats.red]]) {
    bezel(start, 0.036, 0.016, mats.steel, bx, -0.06, 0.05).geometry = new THREE.CylinderGeometry(0.035, 0.043, 0.016, 20, 1, true);
    turned(start, cap(0.034, 0.03, 0.01), 20, paint, [bx, -0.06, 0.05], 'z');
  }
  placard(start, 0.22, 0.07, plateOf('START  STOP', { band: null }), { y: 0.09, z: 0.052, ppm: 600 });
  const runLamp = lit('#1C3A24');
  turned(into, cap(0.05, 0.03), 16, mats.dark, [x0 + 0.2, FLOOR + 1.215, endZ + 0.03]);
  turned(zone, [[0.034, 0], [0.034, 0.045], [0.026, 0.066], [0, 0.076]], 14, runLamp, [x0 + 0.2, FLOOR + 1.244, endZ + 0.03]);

  // The trunking along the deckhead: the big lagged trunk from the uptake aft over the machine
  // and through the bulkhead, a smaller line beside it, a cable tray along the starboard side,
  // two pipes over the walkway with a valve wheel.
  lagged(into, [TRUNK.x, TRUNK.y, turbo[2] - 0.17], [TRUNK.x, TRUNK.y, back], TRUNK.r, mats, 0.7, 36);
  lagged(into, [3.95, TOP - 0.2, FORE - 0.1], [3.95, TOP - 0.2, back], 0.13, mats, 0.9, 24);
  for (const z of [-4.9, -6.5]) box(into, 0.06, TOP - TRUNK.y - TRUNK.r, 0.06, mats.steel, TRUNK.x, (TOP + TRUNK.y + TRUNK.r) / 2, z, false);
  box(into, 0.46, 0.012, len, mats.tray, -3.9, TOP - 0.215, mid, false);
  for (const s of [-1, 1]) box(into, 0.02, 0.075, len, mats.tray, -3.9 + s * 0.24, TOP - 0.2075, mid, false);
  for (const x of [-4.06, -3.94, -3.82, -3.72]) pipe(into, [x, TOP - 0.17, FORE], [x, TOP - 0.17, back], 0.025, mats.hose, 8);
  for (let z = back + 0.5; z < FORE; z += 1.1) box(into, 0.04, 0.2, 0.04, mats.tray, -3.9, TOP - 0.1, z, false);
  pipe(into, [-1.6, TOP - 0.2, FORE], [-1.6, TOP - 0.2, back], 0.06, mats.green, 8);
  pipe(into, [-1.35, TOP - 0.2, FORE], [-1.35, TOP - 0.2, back], 0.05, mats.brown, 8);
  handwheel(into, 0.117, mats.uptake, [-1.6, TOP - 0.36, -5.3]);
  pipe(into, [-1.6, TOP - 0.26, -5.3], [-1.6, TOP - 0.36, -5.3], 0.02, mats.steel, 4);

  // The fluorescent tubes on the deckhead over the walkway and the switchboard.
  for (const [x, z] of [[-0.5, -4.4], [-0.5, -6.7], [-2.6, -5.5], [-2.6, -7.2]]) {
    box(into, 0.22, 0.07, 1.3, mats.housing, x, TOP - 0.17, z, false);
    for (const s of [-1, 1]) box(into, 0.18, 0.06, 0.035, mats.housing, x, TOP - 0.215, z + s * 0.6, false);
    for (const dx of [-0.05, 0.05]) pipe(into, [x + dx, TOP - 0.222, z - 0.59], [x + dx, TOP - 0.222, z + 0.59], 0.019, mats.tube, 10);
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
  block(into, BOARD.x + WALL - 0.02, bh, bw, mats.cabinet, (BOARD.x - WALL) / 2 - 0.01, faceY, bz, 0.02);
  const boardNeedles = [];
  switchboard(into, mats, [BOARD.x, faceY, bz], faceW, faceH);
  SECTIONS.forEach((name, s) => {
    const zs = left - each * (s + 0.5);
    handle(into, [BOARD.x, FLOOR + 0.55, zs - each * 0.42], [BOARD.x, FLOOR + 1.0, zs - each * 0.42], [0.06, 0, 0], 0.016, mats.orange);
    METERS.forEach((unit, i) => {
      const at = [BOARD.x + 0.016, faceY + faceH / 2 - faceH * 0.24, left - each * (s + 0.2 + 0.3 * i)];
      boardNeedles.push({ pivot: needle(zone, at, each * 0.12, Math.PI / 2, mats.needle), run: 0.45 + 0.25 * hash(s * 3 + i), rest: s === 0 ? 0.42 + 0.1 * i : 0.03 });
    });
    pipe(into, [BOARD.x - 0.15, BOARD.y1 + 0.02, zs], [BOARD.x - 0.15, TOP - 0.22, zs], 0.04, mats.tray, 6);
    cyl(into, 0.055, 0.062, 0.03, mats.tray, BOARD.x - 0.15, BOARD.y1 + 0.01, zs, 8, false);
  });
  placard(into, 1.2, 0.18, plateOf('SWITCHBOARD  440 V'), { x: BOARD.x - 0.08, y: BOARD.y1 + 0.2, z: bz, ry: Math.PI / 2, ppm: 260, back: mats.dark });

  // The workbench in the forward starboard corner: a steel bench with a wooden top, a drawer, a
  // vice, the tool board over it; and a drum of lube oil by the machine's aft end.
  const bx = (BENCH.x0 + BENCH.x1) / 2;
  const bzc = (BENCH.z0 + BENCH.z1) / 2;
  block(into, BENCH.x1 - BENCH.x0, 0.06, BENCH.z1 - BENCH.z0 - 0.1, mats.wood, bx, FLOOR + 0.9, bzc - 0.05, 0.014);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(into, 0.05, 0.87, 0.05, mats.steel, bx + dx * ((BENCH.x1 - BENCH.x0) / 2 - 0.05), FLOOR + 0.435, bzc + dz * ((BENCH.z1 - BENCH.z0) / 2 - 0.12), false);
  box(into, BENCH.x1 - BENCH.x0 - 0.1, 0.2, 0.5, mats.cabinet, bx, FLOOR + 0.75, bzc + 0.05, false);
  handle(into, [BENCH.x1 - 0.05, FLOOR + 0.75, bzc - 0.03], [BENCH.x1 - 0.05, FLOOR + 0.75, bzc + 0.13], [0.035, 0, 0], 0.009, mats.dark);
  // The vice: a swivel base, the fixed jaw and the sliding one, its screw and the bar through it.
  const vice = [BENCH.x1 - 0.12, FLOOR + 0.93, bzc - 0.25];
  turned(into, cap(0.075, 0.03), 18, mats.steel, vice);
  box(into, 0.12, 0.09, 0.09, mats.steel, vice[0] - 0.02, vice[1] + 0.075, vice[2], false);
  for (const dx of [-0.02, 0.05]) block(into, 0.035, 0.06, 0.13, mats.steel, vice[0] + dx, vice[1] + 0.12, vice[2], 0.01);
  pipe(into, [vice[0], vice[1] + 0.065, vice[2]], [vice[0] + 0.12, vice[1] + 0.065, vice[2]], 0.014, mats.steel, 10);
  pipe(into, [vice[0] + 0.11, vice[1] + 0.065, vice[2] - 0.1], [vice[0] + 0.11, vice[1] + 0.065, vice[2] + 0.1], 0.006, mats.steel, 6);
  for (const s of [-1, 1]) ball(into, 0.011, mats.steel, vice[0] + 0.11, vice[1] + 0.065, vice[2] + s * 0.1, 8, 5);
  tools(into, mats, [-WALL + 0.045, FLOOR + 1.45, bzc - 0.05], BENCH.z1 - BENCH.z0 - 0.15, 0.62);
  const drum = [x0 - 0.45, z0 + 0.2];
  // The drum: rolled rims, a sunk lid with its two bungs, a hoop pressed over each third.
  turned(into, [[0.28, 0], [0.3, 0.014], [0.29, 0.035], [0.29, 0.845], [0.3, 0.866], [0.282, 0.88], [0.274, 0.862], [0, 0.862]], 40, mats.uptake, [drum[0], FLOOR, drum[1]]);
  for (const y of [0.3, 0.62]) turned(into, [[0.29, -0.024], [0.304, -0.008], [0.304, 0.008], [0.29, 0.024]], 40, mats.dark, [drum[0], FLOOR + y, drum[1]]);
  for (const [dx, r] of [[-0.18, 0.035], [0.17, 0.026]]) cyl(into, r * 0.9, r, 0.022, mats.steel, drum[0] + dx, FLOOR + 0.873, drum[1] + 0.05, 8, false);
  const label = placard(into, 0.3, 0.16, plateOf('LUBE OIL', { back: '#E6E3DA', ink: PAL.ink, band: null }), { x: drum[0], y: FLOOR + 0.46, z: drum[1], ppm: 400 });
  label.geometry = new THREE.CylinderGeometry(0.292, 0.292, 0.16, 16, 1, true, -0.51, 1.03);
  label.rotation.y = -0.6;

  // The guard rail along the walkway side of the machine.
  for (const z of [z0 + 0.3, cz, z1 - 0.55]) {
    pipe(into, [x0 - 0.08, FLOOR, z], [x0 - 0.08, FLOOR + 1.0, z], 0.024, mats.yellow, 8);
    cyl(into, 0.05, 0.055, 0.014, mats.yellow, x0 - 0.08, FLOOR + 0.007, z, 8, false);
    ball(into, 0.026, mats.yellow, x0 - 0.08, FLOOR + 1.0, z, 10, 6);
  }
  pipe(into, [x0 - 0.08, FLOOR + 1.0, z0 + 0.3], [x0 - 0.08, FLOOR + 1.0, z1 - 0.55], 0.024, mats.yellow, 8);

  return { endNeedles, boardNeedles, runLamp };
}

// The switchboard's front at `at`, facing the walkway: a door to each section, on it the name plate,
// three meters in steel bezels, four lamps (some lit), three rotary switches and two rows of breakers.
function switchboard(into, mats, at, w, h) {
  const board = new THREE.Group();
  board.position.set(...at);
  board.rotation.y = Math.PI / 2;
  into.add(board);
  const each = w / SECTIONS.length;
  const print = std('#FFFFFF', { rough: 0.4 });
  print.map = canvasTex(Math.round(w * 480), Math.round(h * 480), boardFace);
  // A piece cut from the printed sheet, laid where it is on the sheet.
  const cut = (geometry, x, y, z) => {
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (position.getX(i) + x) / w + 0.5, (position.getY(i) + y) / h + 0.5);
    const mesh = new THREE.Mesh(geometry, print);
    mesh.position.set(x, y, z);
    board.add(mesh);
  };
  const lens = { red: std('#7A1A14', { rough: 0.25 }), green: std('#1C5A2E', { rough: 0.25 }), amber: std('#7A5A10', { rough: 0.25 }) };
  const shining = { red: lit(PAL.lampRed), green: lit(PAL.lampGreen), amber: lit(PAL.amber) };
  SECTIONS.forEach((name, s) => {
    const x = (k) => each * (s + k) - w / 2;
    const y = (k) => h * (0.5 - k);
    block(board, each * 0.95, h * 0.975, 0.045, mats.cabinet, x(0.5), 0, -0.012, 0.014);
    box(board, each * 0.8 + 0.012, h * 0.07 + 0.012, 0.014, mats.dark, x(0.5), y(0.08), 0.012, false);
    cut(new THREE.PlaneGeometry(each * 0.8, h * 0.07), x(0.5), y(0.08), 0.0205);
    METERS.forEach((unit, i) => {
      const r = each * 0.12;
      cut(new THREE.CircleGeometry(r, 20), x(0.2 + 0.3 * i), y(0.24), 0.0125);
      bezel(board, r, 0.024, mats.steel, x(0.2 + 0.3 * i), y(0.24), 0.01);
    });
    ['red', 'green', 'amber', 'green'].forEach((colour, i) => {
      const r = each * 0.034;
      const spot = [x(LAMPS.at(i)), y(LAMPS.y), 0.01];
      bezel(board, r, 0.012, mats.steel, ...spot);
      turned(board, [[r, 0], [r * 0.66, r * 0.56], [0, r * 0.82]], 8, ((s + i) % 2 ? lens : shining)[colour], spot, 'z');
    });
    for (let i = 0; i < 3; i += 1) {
      const [kx, ky] = [x(0.25 + 0.25 * i), y(0.55)];
      box(board, each * 0.18, each * 0.18, 0.014, mats.white, kx, ky, 0.012, false);
      const knob = new THREE.Group();
      knob.position.set(kx, ky, 0.018);
      knob.rotation.z = 0.8 - i;
      board.add(knob);
      cyl(knob, each * 0.052, each * 0.056, 0.012, mats.dark, 0, 0, 0.006, 6, false).rotation.x = Math.PI / 2;
      box(knob, each * 0.11, each * 0.032, 0.03, mats.dark, 0, 0, 0.02, false);
      box(knob, each * 0.05, 0.005, 0.004, mats.white, each * 0.026, 0, 0.035, false);
    }
    for (let i = 0; i < 2; i += 1) {
      const by = y(0.735 + 0.14 * i);
      box(board, each * 0.76, h * 0.11, 0.016, mats.tray, x(0.5), by, 0.014, false);
      for (let k = 0; k < 4; k += 1) {
        const bx = x(0.21 + 0.18 * k);
        box(board, each * 0.1, h * 0.075, 0.024, mats.dark, bx, by, 0.028, false);
        box(board, each * 0.045, h * 0.026, 0.024, mats.white, bx, by + h * 0.012, 0.046, false).rotation.x = -0.35;
      }
    }
  });
}

// The pegboard over the workbench and what hangs on it: a hammer, three spanners by size, a pipe
// wrench, a spirit level and two screwdrivers.
function tools(into, mats, at, w, h) {
  const board = new THREE.Group();
  board.position.set(...at);
  board.rotation.y = Math.PI / 2;
  into.add(board);
  placard(board, w, h, toolBoard, { ppm: 300, back: mats.wood, thick: 0.025 });
  const z = 0.024;
  for (const [x, length, paint] of [[-0.4, 0.24, mats.red], [0.4, 0.2, mats.red]]) {             // screwdrivers
    turned(board, [[0, 0], [0.013, 0.004], [0.017, 0.03], [0.014, 0.08], [0.01, 0.1], [0, 0.102]], 10, paint, [x, 0.06, z]);
    pipe(board, [x, 0.06, z], [x, 0.16 - length, z], 0.004, mats.steel, 6);
  }
  turned(board, [[0, 0], [0.014, 0.006], [0.016, 0.08], [0.011, 0.2], [0.012, 0.3]], 10, mats.wood, [-0.27, -0.17, z]);   // the hammer
  box(board, 0.1, 0.034, 0.034, mats.steel, -0.27, 0.13, z, false);
  turned(board, cap(0.021, 0.03), 12, mats.steel, [-0.32, 0.13, z], '-x');
  [0.32, 0.27, 0.22].forEach((long, i) => {                                                          // spanners
    const x = -0.13 + i * 0.085;
    box(board, 0.02, long - 0.05, 0.009, mats.steel, x, 0.16 - long / 2, z - 0.01, false);
    for (const [y, r] of [[0.16, 0.022], [0.16 - long, 0.018]]) cyl(board, r, r, 0.011, mats.steel, x, y, z - 0.01, 5, false).rotation.x = Math.PI / 2;
  });
  box(board, 0.05, 0.34, 0.024, mats.yellow, 0.16, 0, z - 0.004, false);                          // the level
  box(board, 0.03, 0.05, 0.026, mats.green, 0.16, 0, z - 0.003, false);
  box(board, 0.028, 0.24, 0.018, mats.red, 0.28, -0.06, z, false);                                 // the pipe wrench
  box(board, 0.03, 0.09, 0.022, mats.steel, 0.28, 0.09, z, false);
  box(board, 0.065, 0.022, 0.024, mats.steel, 0.296, 0.135, z, false);
  box(board, 0.05, 0.022, 0.024, mats.steel, 0.3, 0.08, z, false);
}

// A fire extinguisher on its bracket on the forward bulkhead, its foot at (x, y, z): a drawn
// bottle with a round shoulder, its valve, grip and gauge, the hose down its side to the horn.
function extinguisher(into, mats, x, y, z) {
  turned(into, [[0, 0], [0.078, 0], [0.088, 0.008], [0.09, 0.024], [0.09, 0.41], [0.084, 0.45], [0.066, 0.482], [0.04, 0.5], [0.028, 0.506], [0.026, 0.53]], 20, mats.red, [x, y, z]);
  turned(into, cap(0.03, 0.05), 14, mats.brass, [x, y + 0.525, z]);
  box(into, 0.022, 0.014, 0.13, mats.dark, x, y + 0.6, z - 0.04, false);
  box(into, 0.022, 0.012, 0.11, mats.dark, x, y + 0.565, z - 0.045, false);
  turned(into, cap(0.018, 0.014), 12, mats.white, [x - 0.028, y + 0.55, z], '-x');
  line(into, [[x + 0.02, y + 0.55, z], [x + 0.09, y + 0.54, z - 0.02], [x + 0.115, y + 0.42, z - 0.02], [x + 0.108, y + 0.2, z - 0.01]], 0.011, mats.hose, 12, 6);
  turned(into, [[0.024, 0], [0.012, 0.1], [0.011, 0.12]], 12, mats.hose, [x + 0.108, y + 0.09, z - 0.01]);
  cyl(into, 0.094, 0.094, 0.034, mats.steel, x, y + 0.357, z, 8, false);
  cyl(into, 0.092, 0.092, 0.1, mats.white, x, y + 0.21, z, 8, false);
  box(into, 0.14, 0.05, 0.12, mats.dark, x, y - 0.03, z + 0.02, false);
}

// A round knob: an elbow of pipework, the end of a lever.
function ball(parent, r, material, x, y, z, around = 14, up = 8) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, around, up), material);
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
  placard(into, 2 * GAP_HALF, THICK + 0.08, (pen, w, h) => chevrons(pen, w, h, { stripe: Math.round(h * 0.45) }), { x: 0, y: FLOOR + 0.042, z: PART, rx: -Math.PI / 2, ppm: 160 });
  placard(into, 1.2, 0.22, plateOf('THRUST BAY'), { x: -0.2, y: GAP_HIGH + 0.27, z: PART + THICK / 2 + 0.11, ppm: 220, back: mats.dark, thick: 0.1 });
  placard(into, 1.2, 0.22, plateOf('ENGINE ROOM'), { x: 0.2, y: GAP_HIGH + 0.27, z: PART - THICK / 2 - 0.11, ry: Math.PI, ppm: 220, back: mats.dark, thick: 0.1 });
  // Where the trunk goes through: a collar round it on each face.
  for (const z of [PART + THICK / 2 + 0.03, PART - THICK / 2 - 0.03]) cyl(into, TRUNK.r + 0.08, TRUNK.r + 0.08, 0.06, mats.sill, TRUNK.x, TRUNK.y, z, 28, false).rotation.x = Math.PI / 2;
}

// The thrust bay: the grated floor and the chequer walk panel, the deckhead, the quilted side
// walls, the tiled aft bulkhead with the domes over its three mounts, the feed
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
    quilting(into, s, [front, AFT], [FLOOR, TOP], mats.blanket);
    box(into, 0.24, 0.2, len, mats.channel, s * (WALL - 0.2), TOP - 0.14, mid, false);
    for (const z of [mid - 0.5, mid + 0.4]) box(into, 0.06, 0.14, 0.1, mats.red, s * (WALL - 0.33), TOP - 0.2, z, false);
  }

  // The aft bulkhead, tiled, and the dome over each mount.
  plate(into, [[-WALL, FLOOR, AFT + 0.005], [WALL, FLOOR, AFT + 0.005], [WALL, TOP, AFT + 0.005], [-WALL, TOP, AFT + 0.005]], mats.tileWall);
  for (const [x, y] of BELLS) {
    // The dome: stepped rings of tile, each step's edge rolled under a painted bead, round a deep
    // recess with the injector face at its heart. The beads, which show as the rings' edges, are
    // turned finest and the tiles behind them coarser; what lies under the floor is not made. Each
    // step is laid in whole tiles, one row across its tread and one up its riser.
    const foot = [x, y, AFT + 0.02];
    const over = (r) => {
      const under = r > y - FLOOR ? Math.acos((y - FLOOR) / r) / (Math.PI * 2) - 0.005 : 0;
      return [under, 1 - under];
    };
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(OUTLINE, OUTLINE), mats.mark);
    ring.position.set(x, y, AFT + 0.012);
    into.add(ring);
    for (const [profile, sides, around, rows] of [
      [[[1.3, 0], [1.3, 0.1]], 44, 3, [0, 1]],
      [[[1.3, 0.1], [1.12, 0.12], [1.12, 0.22]], 44, 3, [1, 2, 3]],
      [[[1.12, 0.22], [0.92, 0.24], [0.92, 0.34]], 40, 2.5, [4, 5, 6]],
      [[[0.92, 0.34], [0.7, 0.36], [0.7, 0.44]], 36, 2, [7, 8, 9]],
      [[[0.7, 0.44], [0.49, 0.44], [0.45, 0.41], [0.41, 0.1]], 30, 1.5, [10, 11, 11.3, 13]],
    ]) turned(into, profile, sides, mats.dome, foot, 'z', 0.7, { around, rows: rows.map((row) => row / ROWS), arc: over(profile[profile.length - 1][0]) });
    for (const [r, d, sides] of [[1.3, 0.1, 144], [1.12, 0.22, 128], [0.92, 0.34, 112], [0.7, 0.44, 96]]) turned(into, [[r + 0.012, d - 0.03], [r + 0.004, d + 0.012], [r - 0.045, d + 0.016]], sides, mats.rim, foot, 'z', 1.6, { arc: over(r - 0.045) });
    const heart = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), mats.heart);
    heart.position.set(x, y, AFT + 0.02 + 0.105);
    into.add(heart);
  }

  // The feed manifold: the trunk from the engine room comes down into a valve chest standing on
  // the floor, with its handwheel; a riser from it up to the header.
  const { x: mx, z0: mz0, z1: mz1, half, high } = MANIFOLD;
  const mz = (mz0 + mz1) / 2;
  lagged(into, [TRUNK.x, TRUNK.y, front], [TRUNK.x, TRUNK.y, mz], TRUNK.r, mats, 0.4, 36);
  box(into, half * 2, high - FLOOR, mz1 - mz0, mats.machine, mx, (high + FLOOR) / 2, mz, false);
  box(into, half * 2 + 0.08, 0.06, mz1 - mz0 + 0.08, mats.sill, mx, FLOOR + 0.03, mz, false);
  for (const y of [FLOOR + 0.6, FLOOR + 1.1]) box(into, half * 2 + 0.04, 0.05, mz1 - mz0 + 0.04, mats.sill, mx, y, mz, false);
  handwheel(into, 0.18, mats.red, [mx - half - 0.12, FLOOR + 0.9, mz]).rotation.z = Math.PI / 2;
  pipe(into, [mx - half, FLOOR + 0.9, mz], [mx - half - 0.12, FLOOR + 0.9, mz], 0.02, mats.steel, 4);
  placard(into, 0.5, 0.14, plateOf('FEED  MAIN'), { x: mx - half - 0.02, y: FLOOR + 1.35, z: mz, ry: -Math.PI / 2, ppm: 400, back: mats.dark });
  pipe(into, [mx, high, mz], [mx, HEADER.y, HEADER.z], 0.15, mats.foil, 8);

  // The header across the deckhead, the lines down each side into the outer mounts with dark
  // hoses beside them, and the line along the deckhead into the middle mount. Each goes into its
  // dome through a collar standing `high` on the tiles.
  const collar = (x, y, d, r, sides, high = 0.085) => turned(into, [[r + 0.045, d - 0.03], [r + 0.04, d + high - 0.015], [r - 0.02, d + high]], sides, mats.steel, [x, y, AFT + 0.02], 'z');
  lagged(into, [-WALL + 0.55, HEADER.y, HEADER.z], [WALL - 0.55, HEADER.y, HEADER.z], HEADER.r, mats, 0.8, 24);
  for (const s of [-1, 1]) {
    const [bx, by] = BELLS.find(([x]) => Math.sign(x) === s);
    const out = s * (WALL - 0.4);
    const down = [[s * (WALL - 0.55), HEADER.y, HEADER.z], [out, HEADER.y - 0.2, HEADER.z - 0.25], [out, by + 0.45, (HEADER.z + AFT) / 2], [bx + s * 1.0, by, AFT + 0.24]];
    const feed = line(into, down, 0.2, mats.foil, 14, 24);
    const hose = down.map(([x, y, z], i) => [x - s * 0.24, y - (i ? 0.15 : 0), z + 0.12]);
    line(into, hose, 0.06, mats.hoseBlue, 12, 12);
    collar(bx + s * 1.0, by, 0.23, 0.2, 32);
    collar(hose[3][0], hose[3][1], 0.35, 0.06, 16);
    for (const k of [0.45, 0.62]) {
      const at = feed.geometry.parameters.path.getPointAt(k);
      const way = feed.geometry.parameters.path.getTangentAt(k).multiplyScalar(0.04);
      pipe(into, at.clone().sub(way).toArray(), at.clone().add(way).toArray(), 0.206, mats.strap, 24);
    }
  }
  const centre = BELLS.find(([x]) => x === 0) ?? BELLS[1];
  line(into, [[0, HEADER.y, HEADER.z], [0, TOP - 0.16, (HEADER.z + AFT) / 2], [0, centre[1] + 1.01, AFT + 0.4], [0, centre[1] + 1.0, AFT + 0.24]], 0.13, mats.foil, 12, 24);
  // This one is wider than the step it stands on, so its collar reaches out past the next step's bead.
  collar(0, centre[1] + 1.0, 0.23, 0.13, 32, 0.19);
}

// Lamps: three tube-lit pools in the engine room, one work light in the thrust bay, and a dim fill.
function lamps(zone) {
  zone.add(new THREE.HemisphereLight('#9AA2AA', '#2A2018', 0.14));
  for (const at of [[-0.5, TOP - 0.35, -4.5], [-0.5, TOP - 0.35, -6.9], [-2.9, TOP - 0.35, -6.0]]) lamp(zone, '#EAF1FF', 4.6, 7, at, 1.7);
  // The bay's hangs on the centre line, so both quilted walls are lit alike, low enough under the
  // middle feed line and falling off slowly enough to reach the walls without burning it white.
  lamp(zone, '#FFD6A8', 2.9, 7, [0, TOP - 0.72, (PART + AFT) / 2], 1);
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
  return { ...own, dome: mats.dome, heart: mats.heart, level: 0, last: null, on: false };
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
  own.dome.emissive.copy(DEAD).lerp(DOME_HEAT, mains);
  own.heart.emissive.copy(DEAD).lerp(GLOW_HOT, mains);
}

export function cockpit() {
  return {};
}
