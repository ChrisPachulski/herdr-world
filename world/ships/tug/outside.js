// The Tug from outside, put together: the hull as Blender models it (hull.glb beside this folder,
// read through ../hullglb.js), painted by name with the ship's own worked materials, and over it
// what the model has none of, kept from the code-built hull (hull.js), its engines (engines.js), its
// work gear (grapple.js) and its way aboard (boarding.js): every picture and decal, the glass, the
// lamps' lenses, glows, halos, plumes and the ground cloud. Each code-built solid the model
// replaces is dropped; the moving parts are the model's own nodes on their pivots. tug.js builds
// the berthed ship from here and flight.js the one seen in flight.
import { THREE } from '../../../storyboard/rig.js';
import { read, hull as model, legs, grounded } from '../hullglb.js';
import { LEGS, HULL, LEVEL, TANK } from './plan.js';
import { PAL, grating, chequer, lit } from './kit.js';
import * as hull from './hull.js';
const { sidePaint } = hull;
import * as engines from './engines.js';
import * as grapple from './grapple.js';
import * as boarding from './boarding.js';

const BYTES = await read(new URL('./hull.glb', import.meta.url));
const STAIR_FOLD = [-0.75, 2.1, 11.83];             // measures.py STAIR_FOLD: the stair's lowest flight folds up about here

// A copy of a pictured material whose picture spans w by h metres of the model's uv (in metres).
function spanned(material, w, h) {
  const copy = material.clone();
  copy.map = material.map.clone();
  copy.map.wrapS = THREE.RepeatWrapping;
  copy.map.wrapT = THREE.RepeatWrapping;
  copy.map.repeat.set(1 / w, 1 / h);
  copy.map.needsUpdate = true;
  if (material.emissiveMap) copy.emissiveMap = copy.map;
  return copy;
}

// The hull's side as sheets of metal (hullglb.js, "Plating"), seen from the side in [z, y]: the
// strakes and butts of the picture painted on it (hull.js sidePaint), a row of rivets under each strake.
const STRAKES = (() => {
  const [sheets, lines, rivets] = [[], [], []];
  const [rows, butt, tall] = [3, 1.8, (LEVEL.deck - LEVEL.belly) / 3];
  for (let row = 0; row < rows; row += 1) {
    const top = LEVEL.deck - row * tall;
    const cuts = [HULL.stern];
    for (let z = HULL.stern + (row % 2 ? butt / 2 : butt); z < HULL.bow - 0.01; z += butt) cuts.push(z);
    cuts.push(HULL.bow);
    for (let i = 0; i < cuts.length - 1; i += 1) {
      sheets.push({ k: row * 29 + i + 1, points: [[cuts[i], top], [cuts[i + 1], top], [cuts[i + 1], top - tall], [cuts[i], top - tall]] });
      if (i) lines.push([[cuts[i], top], [cuts[i], top - tall]]);
    }
    if (row) lines.push([[HULL.stern, top], [HULL.bow, top]]);
    for (let z = HULL.stern + 0.12; z < HULL.bow; z += 0.15) rivets.push([z, top - 0.12]);
  }
  return { a: [HULL.stern, HULL.bow], b: [LEVEL.belly, LEVEL.deck], sheets, lines, rivets };
})();

// Each paint name of measures.py PAINTS as the ship's own material for it.
function paints(m, mats, k) {
  const flat = (color, rough, metal) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  // Worn plate on what is large: the cab and the deckhouse, the black sides, the deck, the belly; the
  // tank is rolled sheet under clean enamel, its rings about its length.
  const plated = (plain, more) => ({ plain, plated: { finish: 'weathered', ...more } });
  const deck = spanned(mats.deck, 10, 21.6);
  const belly = spanned(mats.belly, 10, 20);
  return {
    hull: plated(mats.wall, { color: '#C6CDD6', sheet: 0.8 }),  // riveted light grey panels on the hull's colour
    seam: flat('#6C7076', 0.75, 0.1),
    plate: plated(m.plate, { color: '#98A0AB', sheet: 0.8 }),
    dark: m.dark,
    trim: mats.frame,
    side: plated(spanned(mats.side, 21.6, 3), { layout: STRAKES, from: 'side', picture: { size: [1728, 240], draw: sidePaint }, tint: 1.4, tones: 0.7, bumps: 1.6 }),              // the black riveted strakes, rust band and streaks
    side_seam: flat('#1C1F23', 0.8, 0.1),
    rib: mats.rib,
    deck: plated(deck, { map: deck.map, layout: false }),             // deck plates, walkway line, hatching, tie-down rings
    belly: plated(belly, { map: belly.map, layout: false }),  // rust-red, self-lit where it is plain
    rust: mats.rust,
    rubber: mats.rubber,
    yellow: mats.yellow,
    accent: plated(m.accent, { finish: 'painted', color: '#' + m.accent.color.getHexString(), sheet: 1.1, from: 'round', about: [[TANK.x, TANK.y, TANK.r]] }),
    accent_seam: flat('#995323', 0.7, 0.1),
    joint: flat('#3A4048', 0.6, 0.3),
    legpaint: mats.legPaint,
    chrome: mats.chrome,
    steel: { color: '#8C939C', kind: 'metal' },
    heat: mats.heat,                                // heat-blued stacks, collar and nozzles; the bells are carved off below
    soot: mats.soot,
    inside: k.engines.inner ?? mats.hole,           // burn() lights it
    grate: k.boarding?.walk ?? grating(1, 1),
    chequer: k.boarding?.landing ?? chequer(1, 1),
    red: mats.red,
    ring: mats.ring,
    lamp_amber: { kind: 'lamp', color: PAL.amber },
    lamp_cool: { kind: 'lamp', color: PAL.cool },
    lamp_warm: { kind: 'lamp', color: '#FFF1D6' },
    lamp_red: { kind: 'lamp', color: PAL.lampRed },
    lamp_green: { kind: 'lamp', color: PAL.lampGreen },
    lit_forge: k.grapple?.billet ?? lit(PAL.forge),
  };
}

// The triangles of the model's mesh that holds most of those whose middle (in the ship's frame)
// passes test(middle, normal), carved off into a mesh of their own per material: pick(middle,
// normal) names the material, uvOf(point, middle) gives a point's uv. The rest stays as it was.
const AXIS_X = [-3.0, 0.0, 3.0];                    // measures.py BELLS: each main's axis, y 3.5
const THROAT = -10.5;                               // a bell's throat (STERN - POWERHEAD long) and lip
const LIP = -11.9;
const DUCT_AT = [[2.4, -0.6], [-2.4, -0.6]];        // measures.py LIFT and DUCT: the lift ducts' axes and span
const DUCT_Y = [1.0, 1.6];

function carve(g, root, test, pick, uvOf) {
  g.updateMatrixWorld(true);
  const toShip = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), mid = new THREE.Vector3(), n = new THREE.Vector3();
  let best = null;
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const to = new THREE.Matrix4().multiplyMatrices(toShip, mesh.matrixWorld);
    const pos = geometry.attributes.position;
    const ship = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i += 1) a.fromBufferAttribute(pos, i).applyMatrix4(to).toArray(ship, i * 3);
    const hits = [];
    for (let t = 0; t < pos.count; t += 3) {
      a.fromArray(ship, t * 3); b.fromArray(ship, t * 3 + 3); c.fromArray(ship, t * 3 + 6);
      mid.copy(a).add(b).add(c).multiplyScalar(1 / 3);
      n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
      if (test(mid, n)) hits.push(t);
    }
    if (hits.length && (!best || hits.length > best.hits.length)) best = { mesh, geometry, ship, hits };
  });
  if (!best) return [];
  const { mesh, geometry, ship, hits } = best;
  const taken = new Set(hits);
  const groups = new Map();
  const rest = [];
  for (let t = 0; t < geometry.attributes.position.count; t += 3) {
    if (!taken.has(t)) { rest.push(t); continue; }
    a.fromArray(ship, t * 3); b.fromArray(ship, t * 3 + 3); c.fromArray(ship, t * 3 + 6);
    mid.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    const material = pick(mid, n);
    if (!groups.has(material)) groups.set(material, []);
    groups.get(material).push(t);
  }
  const subset = (list, uv) => {
    const out = new THREE.BufferGeometry();
    // What is left of a plated surface keeps its baked shade and its sheets' chart too.
    for (const key of ['position', 'normal', ...(!uv && mesh.material.userData.plated ? ['color', 'uv1'] : [])]) {
      const from = geometry.attributes[key];
      if (!from) continue;
      const size = from.itemSize;
      const to = new from.array.constructor(list.length * 3 * size);
      list.forEach((t, k) => { for (let j = 0; j < 3 * size; j += 1) to[k * 3 * size + j] = from.array[t * size + j]; });
      out.setAttribute(key, new THREE.BufferAttribute(to, size, from.normalized));
    }
    const coords = new Float32Array(list.length * 6);
    list.forEach((t, k) => {
      if (uv) {
        mid.fromArray(ship, t * 3).add(b.fromArray(ship, t * 3 + 3)).add(c.fromArray(ship, t * 3 + 6)).multiplyScalar(1 / 3);
        for (let j = 0; j < 3; j += 1) uv(a.fromArray(ship, (t + j) * 3), mid).forEach((v, q) => { coords[k * 6 + j * 2 + q] = v; });
      } else {
        for (let j = 0; j < 6; j += 1) coords[k * 6 + j] = geometry.attributes.uv?.array[t * 2 + j] ?? 0;
      }
    });
    out.setAttribute('uv', new THREE.BufferAttribute(coords, 2));
    out.computeBoundingBox();
    out.computeBoundingSphere();
    return out;
  };
  const made = [];
  for (const [material, list] of groups) {
    const part = new THREE.Mesh(subset(list, uvOf), material);
    part.name = mesh.name + ':carved';
    part.castShadow = mesh.castShadow;
    part.receiveShadow = mesh.receiveShadow;
    part.position.copy(mesh.position);
    part.quaternion.copy(mesh.quaternion);
    part.scale.copy(mesh.scale);
    mesh.parent.add(part);
    made.push(part);
  }
  mesh.geometry = subset(rest, null);
  return made;
}

// The turn round an axis as a fraction, kept on the same side of the seam as the triangle's middle.
function around(dx, dz, mx, mz) {
  let u = Math.atan2(dz, dx) / (Math.PI * 2);
  const m = Math.atan2(mz, mx) / (Math.PI * 2);
  if (u - m > 0.5) u -= 1;
  if (m - u > 0.5) u += 1;
  return u;
}

// What of the code-built ship stays: a picture, a decal, glass, a lamp, a glow; not a solid the
// model now has (a lit unpictured solid, or a skin the model is painted with).
function kept(mesh, skins) {
  if (mesh.isSprite) return true;
  const material = mesh.material;
  if (!material || skins.has(material)) return false;
  if (!material.isMeshStandardMaterial || material.transparent) return true;
  return !!material.map;
}

// Moves what is kept of a code-built group onto the model's node on the same pivot.
function adopt(from, node, skip = []) {
  for (const child of [...from.children]) if (!skip.includes(child)) node.add(child);
  from.parent?.remove(from);
}

// The whole ship onto g; returns each file's parts under its own name.
export function build(g, m) {
  const code = new THREE.Group();
  code.name = 'tug:code';
  g.add(code);
  const parts = {
    hull: hull.build(code, m) ?? {},
    engines: engines.outside(code, m) ?? {},
    grapple: grapple.outside(code, m) ?? {},
    boarding: boarding.outside(code, m) ?? {},
  };
  const mats = parts.hull.mats;
  const by = paints(m, mats, { engines: parts.engines.mats ?? {}, grapple: parts.grapple.mats, boarding: parts.boarding.mats });
  const made = model(g, BYTES, by, { wear: 'clean' });  // the worked skins carry today's grime; 'worn' blotched the tank
  const nodes = made.nodes;
  // The sides' picture is laid by their sheets' chart, bow to stern: the model's own uv there runs up the side.
  made.root.traverse(({ isMesh, material, userData }) => {
    if (isMesh && userData.surface.paint === 'side' && material.userData.plated) material.map.channel = 1;
  });

  // The three bells wear today's heat tint, steel at the throat to soot at the lip, and their
  // insides the cooling-tube picture burn() lights; the lift ducts their rust-mottled, self-lit ring.
  const near = (x) => AXIS_X.reduce((best, ax) => (Math.abs(x - ax) < Math.abs(x - best) ? ax : best));
  const bellTest = (p) => p.z < THROAT - 0.02 && p.z > LIP - 0.1 && Math.hypot(p.x - near(p.x), p.y - 3.5) > 0.4;
  const bellPick = (p, n) => {
    const rx = p.x - near(p.x), ry = p.y - 3.5;
    return n.x * rx + n.y * ry >= 0 ? parts.engines.mats.outer : parts.engines.mats.inner;
  };
  const bellUv = (q, mid) => {
    const ax = near(mid.x);
    return [around(q.x - ax, q.y - 3.5, mid.x - ax, mid.y - 3.5), (THROAT - q.z) / (THROAT - LIP)];
  };
  if (parts.engines.mats?.outer && parts.engines.mats?.inner) carve(g, made.root, bellTest, bellPick, bellUv);
  const duct = (p) => DUCT_AT.find(([x, z]) => Math.abs(Math.hypot(p.x - x, p.z - z) - 1.05) < 0.12);
  const ductTest = (p) => p.y > DUCT_Y[0] - 0.05 && p.y < DUCT_Y[1] + 0.05 && !!duct(p);
  const ductUv = (q, mid) => {
    const [x, z] = duct(mid);
    return [around(q.x - x, q.z - z, mid.x - x, mid.z - z) * 4, (q.y - DUCT_Y[0]) / (DUCT_Y[1] - DUCT_Y[0])];
  };
  if (parts.engines.mats?.duct) carve(g, made.root, ductTest, () => parts.engines.mats.duct, ductUv);

  // The billet: its picture runs white-hot at the heart to dull red at the ends along its length (y).
  const bil = nodes.billet;
  bil.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry.clone();
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    const pos = geometry.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i += 1) {
      uv[i * 2] = (pos.getX(i) - min.x + pos.getZ(i) - min.z) / Math.max(1e-6, max.x - min.x + max.z - min.z);
      uv[i * 2 + 1] = (pos.getY(i) - min.y) / Math.max(1e-6, max.y - min.y);
    }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    mesh.geometry = geometry;
  });

  // Drop every code-built solid the model replaces; the kept pictures sit just proud of its skin.
  const skins = new Set([...Object.values(mats).filter((x) => x?.isMaterial), ...Object.values(by).filter((x) => x?.isMaterial)]);
  for (const keep of [mats.chevronPort, mats.chevronStbd, mats.grille, mats.well, mats.plate, mats.glass, mats.amber, mats.cool, mats.name, mats.cabName, mats.stock, mats.hazard, mats.sootDecal]) skins.delete(keep);
  for (const keep of ['throat', 'podInner', 'flame', 'core', 'lift', 'liftCore']) skins.delete(parts.engines.mats?.[keep]);
  for (const solid of [parts.engines.mats?.pod, parts.engines.mats?.duct, parts.grapple.mats?.rope, parts.grapple.mats?.worn, ...['tread', 'walk', 'foot', 'landing'].map((name) => parts.boarding.mats?.[name])]) if (solid) skins.add(solid);
  const drop = [];
  code.traverse((child) => {
    if ((child.isMesh || child.isSprite) && !kept(child, skins)) drop.push(child);
  });
  for (const mesh of drop) mesh.parent.remove(mesh);
  // The TG-16 plates and the leg wells' chevrons stand off the model's chamfers and side plating.
  code.traverse((child) => {
    if (!child.isMesh || ![mats.plate, mats.well].includes(child.material)) return;
    const { position, normal } = child.geometry.attributes;
    for (let i = 0; i < position.count; i += 1) position.setXYZ(i, position.getX(i) + normal.getX(i) * 0.05, position.getY(i) + normal.getY(i) * 0.05, position.getZ(i) + normal.getZ(i) * 0.05);
    position.needsUpdate = true;
    child.geometry.computeBoundingBox();
    child.geometry.computeBoundingSphere();
  });
  for (const material of [mats.chevronPort, mats.chevronStbd, mats.grille, mats.well, mats.plate]) {
    material.polygonOffset = true;
    material.polygonOffsetFactor = -2;
    material.polygonOffsetUnits = -2;
  }

  // The arm: the model's joints in place of the code's groups, what was on each moved onto it.
  const arm = parts.grapple;
  const jaws = [nodes.jaw_r, nodes.jaw_l];
  jaws[0].userData.side = -1;
  jaws[1].userData.side = 1;
  adopt(arm.yaw, nodes.arm_yaw, [arm.shoulder, arm.rams.lift.barrel, arm.rams.lift.rod]);
  adopt(arm.shoulder, nodes.arm_boom, [arm.elbow, arm.rams.elbow.barrel, arm.rams.elbow.rod]);
  adopt(arm.elbow, nodes.arm_forearm, [arm.wrist]);
  adopt(arm.wrist, nodes.arm_wrist, [...arm.jaws, arm.billet]);
  arm.jaws.forEach((jaw, i) => adopt(jaw, jaws[i]));
  adopt(arm.billet, nodes.billet);
  for (const ram of [arm.rams.lift.barrel, arm.rams.lift.rod, arm.rams.elbow.barrel, arm.rams.elbow.rod]) ram.parent?.remove(ram);
  const laid = nodes.billet.clone(true);
  laid.position.copy(arm.laid.position);
  laid.quaternion.copy(arm.laid.quaternion);
  code.add(laid);
  adopt(arm.laid, laid);
  laid.visible = false;
  Object.assign(arm, {
    yaw: nodes.arm_yaw, shoulder: nodes.arm_boom, elbow: nodes.arm_forearm, wrist: nodes.arm_wrist, jaws, billet: nodes.billet, laid,
    rams: { lift: { barrel: nodes.ram_lift_barrel, rod: nodes.ram_lift_rod }, elbow: { barrel: nodes.ram_elbow_barrel, rod: nodes.ram_elbow_rod } },
    state: null,
  });
  // The hazard band round the turret's skirt stands proud of the model's round drum, all round.
  const band = arm.mats?.band;
  nodes.arm_yaw.traverse((mesh) => {
    if (!mesh.isMesh || mesh.material !== band) return;
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    const ring = new THREE.CylinderGeometry(1.03, 1.03, box.max.y - box.min.y, 48, 1, true);
    ring.translate((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2);
    mesh.geometry = ring;
  });
  grapple.pose(arm);                                // stands folded on the berth, as today

  // The lift rotors, the cab door, the legs and the stair's folding flight, the fixture.
  const lifts = parts.engines.lifts ?? [];
  [nodes.rotor_l, nodes.rotor_r].forEach((rotor, i) => {
    if (!lifts[i]) return;
    lifts[i].rotor.parent?.remove(lifts[i].rotor);
    lifts[i].rotor = rotor;
  });
  const way = parts.boarding;
  adopt(way.door, nodes.door);
  way.door = nodes.door;
  way.state.ajar = -1;
  boarding.doors(0, way);
  const gear = legs(made, { leg_fl: LEGS[0].hard, leg_fr: LEGS[1].hard, leg_rl: LEGS[2].hard, leg_rr: LEGS[3].hard, stair_foot: STAIR_FOLD });
  if (way.flight) way.flight.parent?.remove(way.flight);
  grounded(made, ['fixture']);
  parts.model = { root: made.root, nodes, gear };
  return parts;
}

// Every frame: the engines with what the ship is doing, the arm toward what the cab's lever asks
// for, and the hull's own lamps.
export function motion(t, parts, inner, drive = {}) {
  if (!parts) return;
  engines.burn(parts.engines, drive, t);
  grapple.pose(parts.grapple, inner?.cab?.arm, t);
  hull.idle(t, parts.hull, drive);
}

// The way in as the doors open or shut.
export function doors(ajar, parts) {
  boarding.doors(ajar, parts?.boarding);
}
