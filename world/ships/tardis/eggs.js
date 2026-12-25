// The Doctors' sonics (sonics.js), the scarf and the hat on their stand, and the cloister bell; and the running of every
// other small find of the ship, each of which is a file of its own in eggs/ (eggs/finds.js says how). What has
// been found is remembered in this browser, and the Journal of Impossible Things (eggs/journal.js) draws it.
// The cloister bell is red light tolling through the console room while a session of the ship's space is
// waiting on the owner.
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { TAU, ring, heap, tube } from './kit.js';
import { AREAS, FINDS, toll } from './plan.js';
import { pocketed, sonicControls, carried } from './sonics.js';
import { laidFez, moveFez, tipFez, stirFez, sketchFez } from './eleventh.js';
import { LIST } from './eggs/list.js';
import { gather, run, controlsOf } from './eggs/finds.js';

const RED = new THREE.Color('#FF2414');

// The finds built here: id, the area and anchor each lies at, and the line it shows when pointed at. The
// list is the plan's.
export const EGGS = FINDS;
const SECONDS = { scarf: 2.4, hat: 1.8, fez: 0.9 };
const KEEP = 'herdr-world:tardis:found';            // where the finds made are remembered, in this browser

///////////////
// Where
///////////////

const areaOf = (id) => AREAS.find((entry) => entry.id === id);
const spot = (area, name) => areaOf(area).anchors[name].at;
const ease = (p) => p * p * (3 - 2 * p);
// Up over the first `rise` of p, held, and back down over the last.
const hold = (p, rise) => (p < rise ? ease(p / rise) : p > 1 - rise ? ease((1 - p) / rise) : 1);

// A find's group, named for picking, with a box no one sees round it that makes a small thing
// easier to point at.
const REACH = new THREE.BoxGeometry(1, 1, 1);
const unseen = basic('#000000');
function find(parent, id, at, turn = 0, reach = [0.16, 0.1, 0.16]) {
  const group = new THREE.Group();
  group.name = `find:${id}`;
  group.position.set(...at);
  group.rotation.y = turn;
  parent.add(group);
  const proxy = new THREE.Mesh(REACH, unseen);
  proxy.scale.set(...reach);
  proxy.position.y = reach[1] / 2;
  proxy.visible = false;
  group.add(proxy);
  return group;
}

function lathe(profile, segs = 12) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs);
}

function solid(parent, geometry, material, at = [0, 0, 0], turn = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  parent.add(mesh);
  return mesh;
}

///////////////
// The finds
///////////////

// The fourth Doctor's scarf in its stripes, hung over a peg of a bentwood stand with his hat on
// top, the rest of it heaped on the floor. In the stand's coordinates: +x is the peg it hangs from.
const STRIPES = [['#5A2A40', 5], ['#C4943A', 3], ['#9C4A2A', 4], ['#6A7034', 2], ['#8E6070', 5], ['#A89470', 2], ['#5A2A40', 3], ['#D0A848', 4], ['#4E5A30', 3], ['#9C4A2A', 2], ['#8E6070', 3], ['#B8A07A', 4]];
function ribbon(points, ups, width, thick, material) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const length = curve.getLength();
  const segs = Math.round(length / 0.05);
  const sides = 5;
  const position = [];
  const uv = [];
  const index = [];
  const c = new THREE.Vector3();
  const along = new THREE.Vector3();
  const up = new THREE.Vector3();
  const wide = new THREE.Vector3();
  const face = new THREE.Vector3();
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    curve.getPoint(u, c);
    curve.getTangent(u, along);
    const k = u * (ups.length - 1);
    const a = ups[Math.floor(k)];
    const b = ups[Math.min(ups.length - 1, Math.floor(k) + 1)];
    up.set(...a).lerp(new THREE.Vector3(...b), k - Math.floor(k)).normalize();
    wide.crossVectors(along, up).normalize();
    face.crossVectors(wide, along).normalize();
    for (let j = 0; j <= sides; j += 1) {
      const t = (j / sides) * TAU;
      const p = c.clone().addScaledVector(wide, Math.cos(t) * width * 0.5).addScaledVector(face, Math.sin(t) * thick * 0.5);
      position.push(p.x, p.y, p.z);
      uv.push(j / sides, (u * length) / 1.5);
    }
  }
  for (let i = 0; i < segs; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const a = i * (sides + 1) + j;
      index.push(a, a + sides + 1, a + 1, a + 1, a + sides + 1, a + sides + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return { mesh: new THREE.Mesh(geometry, material), curve };
}

// The bentwood stand: a turned pole on three curved feet, four pegs near the top, a knob on each.
function stand(group, mats) {
  const wood = std('#5A3820', { rough: 0.5, metal: 0.05, flat: false });
  solid(group, new THREE.CylinderGeometry(0.019, 0.024, 1.78, 10), wood, [0, 0.89, 0]);
  solid(group, new THREE.SphereGeometry(0.03, 10, 8), wood, [0, 1.79, 0]);
  for (let i = 0; i < 3; i += 1) {
    const a = (i * TAU) / 3 + Math.PI / 6;
    const out = (r, y) => [Math.cos(a) * r, y, -Math.sin(a) * r];
    tube(group, [out(0.01, 0.34), out(0.08, 0.16), out(0.2, 0.04), out(0.3, 0.012)], 0.014, wood, 10, 6);
  }
  for (let i = 0; i < 4; i += 1) {
    const a = (i * TAU) / 4;
    const out = (r, y) => [Math.cos(a) * r, y, -Math.sin(a) * r];
    tube(group, [out(0.015, 1.52), out(0.08, 1.56), out(0.125, 1.62), out(0.115, 1.665)], 0.008, wood, 8, 5);
    solid(group, new THREE.SphereGeometry(0.012, 6, 5), mats.brass, out(0.112, 1.672));
  }
}

function scarf(group) {
  const stripes = canvasTex(8, 256, (pen, w, h) => {
    const total = STRIPES.reduce((sum, [, n]) => sum + n, 0);
    let y = 0;
    for (const [color, n] of STRIPES) {
      pen.fillStyle = color;
      pen.fillRect(0, y, w, (n / total) * h + 1);
      y += (n / total) * h;
    }
    pen.fillStyle = 'rgba(0,0,0,0.12)';
    for (let k = 0; k < h; k += 3) pen.fillRect(0, k, w, 1);
  });
  stripes.wrapT = THREE.RepeatWrapping;
  const wool = std('#FFFFFF', { rough: 0.98, flat: false, side: THREE.DoubleSide });
  wool.map = stripes;
  const Z = [0, 0, 1];
  const B = [0, 0, -1];
  const U = [0, 1, 0];
  // Down the front from its end to the peg, over it, down the back to the floor, and folded back
  // and forth there between two of the stand's feet.
  const points = [
    [0.15, 0.6, 0.05], [0.14, 1.0, 0.045], [0.135, 1.42, 0.035], [0.128, 1.62, 0.02], [0.12, 1.665, 0], [0.128, 1.62, -0.022],
    [0.135, 1.2, -0.04], [0.15, 0.6, -0.06], [0.16, 0.16, -0.1], [0.17, 0.03, -0.27], [0.05, 0.035, -0.46], [0.1, 0.06, -0.6],
    [0.32, 0.07, -0.5], [0.36, 0.085, -0.34], [0.18, 0.09, -0.38], [0.02, 0.07, -0.54], [-0.1, 0.035, -0.7], [-0.06, 0.02, -0.86],
  ];
  const T = [0.35, 1, 0.1];
  const ups = [Z, Z, Z, Z, U, B, B, B, B, U, U, T, U, T, U, U, U, U];
  const { mesh, curve } = ribbon(points, ups, 0.2, 0.024, wool);
  group.add(mesh);
  // A fringe of loose wool at each end.
  const pile = heap(group);
  const strand = new THREE.BoxGeometry(0.008, 0.004, 0.07);
  for (const [u, sign] of [[0, -1], [1, 1]]) {
    const at = curve.getPoint(u);
    const along = curve.getTangent(u).multiplyScalar(sign);
    const wide = new THREE.Vector3().crossVectors(along, new THREE.Vector3(...(u ? U : Z))).normalize();
    for (let k = 0; k < 9; k += 1) {
      const p = at.clone().addScaledVector(wide, (k / 8 - 0.5) * 0.18).addScaledVector(along, 0.035);
      const turn = new THREE.Object3D();
      turn.lookAt(along);
      pile.put(wool, strand, p.toArray(), [turn.rotation.x, turn.rotation.y, turn.rotation.z]);
    }
  }
  pile.done();
  return { mesh };
}

// The hat: brown felt, a deep crown and a wide brim. Not a fez.
function hat(group) {
  const felt = std('#634330', { rough: 0.95, flat: false, side: THREE.DoubleSide });
  const brim = lathe([[0, 0.14], [0.035, 0.135], [0.055, 0.118], [0.08, 0.13], [0.1, 0.118], [0.108, 0.07], [0.112, 0.02], [0.115, 0], [0.165, -0.006], [0.2, 0], [0.212, 0.016]], 18);
  solid(group, brim, felt);
  solid(group, lathe([[0.1135, 0], [0.1125, 0.032]], 18), std('#2A1A10', { rough: 0.8, flat: false, side: THREE.DoubleSide }));
}

// Pencil sketches of the finds, for the journal, each drawn in a box `s` wide about (x, y).
const pencil = (pen, width = 1.6) => {
  pen.strokeStyle = 'rgba(52,44,36,0.85)';
  pen.fillStyle = 'rgba(52,44,36,0.85)';
  pen.lineWidth = width;
};
const SKETCH = {
  tool(pen, x, y, s) {
    pen.save();
    pen.translate(x, y);
    pen.rotate(-0.6);
    pen.strokeRect(-s * 0.36, -s * 0.05, s * 0.6, s * 0.1);
    for (let k = 0; k < 6; k += 1) pen.strokeRect(-s * 0.28 + k * s * 0.05, -s * 0.06, s * 0.025, s * 0.12);
    pen.beginPath();
    pen.moveTo(s * 0.24, -s * 0.07);
    pen.lineTo(s * 0.36, -s * 0.03);
    pen.moveTo(s * 0.24, s * 0.07);
    pen.lineTo(s * 0.36, s * 0.03);
    pen.stroke();
    ring(pen, s * 0.37, 0, s * 0.03);
    pen.restore();
  },
  scarf(pen, x, y, s) {
    pen.beginPath();
    pen.moveTo(x - s * 0.1, y - s * 0.38);
    pen.bezierCurveTo(x + s * 0.4, y - s * 0.2, x - s * 0.45, y + s * 0.1, x + s * 0.2, y + s * 0.38);
    pen.lineWidth = s * 0.1;
    pen.stroke();
    pencil(pen);
    for (let k = 0; k < 7; k += 1) {
      const u = k / 7;
      pen.beginPath();
      pen.moveTo(x - s * 0.15 + u * s * 0.3, y - s * 0.3 + u * s * 0.6);
      pen.lineTo(x - s * 0.05 + u * s * 0.3, y - s * 0.26 + u * s * 0.6);
      pen.stroke();
    }
  },
  hat(pen, x, y, s) {
    pen.beginPath();
    pen.ellipse(x, y + s * 0.1, s * 0.4, s * 0.08, 0, 0, TAU);
    pen.moveTo(x - s * 0.22, y + s * 0.06);
    pen.quadraticCurveTo(x - s * 0.22, y - s * 0.26, x, y - s * 0.22);
    pen.quadraticCurveTo(x + s * 0.22, y - s * 0.26, x + s * 0.22, y + s * 0.06);
    pen.stroke();
  },
  fez: sketchFez,
};

// The finds made, remembered in this browser where it can. A browser that keeps nothing still
// keeps them until the page is left.
function remembered() {
  try {
    const kept = JSON.parse(globalThis.window?.localStorage?.getItem(KEEP) ?? '[]');
    return new Set(Array.isArray(kept) ? kept.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}
function remember(found) {
  try {
    globalThis.window?.localStorage?.setItem(KEEP, JSON.stringify([...found]));
  } catch {
    // Kept for this visit only.
  }
}

///////////////
// Building
///////////////

export function build({ scene, zones, mats, parts }) {
  const finds = {};
  const found = remembered();
  const where = Object.fromEntries(EGGS.map(([id, area, name]) => [id, { at: spot(area, name), zone: zones[areaOf(area).zone] }]));

  // The Doctors' sonic screwdrivers, each in the pocket of its own outfit in the wardrobe.
  finds.tool = pocketed({ scene, zones, home: where.tool.zone, parts });

  // The scarf and the hat on their stand, on the wardrobe's gallery, turned so the long end of
  // the scarf hangs flat toward the room's middle and the rest is heaped on the gallery floor.
  {
    const { at, zone } = where.scarf;
    const floor = areaOf('wardrobe').anchors.gallery.at[1];
    const centre = areaOf('wardrobe').origin;
    const turn = Math.atan2(at[0] - centre[0], at[2] - centre[2]);
    const base = new THREE.Group();
    base.position.set(at[0], floor, at[2]);
    base.rotation.y = turn;
    zone.add(base);
    stand(base, mats);
    const scarfGroup = find(base, 'scarf', [0, 0, 0], 0, [0.3, 1.6, 0.25]);
    scarfGroup.children[0].position.set(0.15, 0.8, -0.02);
    const pivot = new THREE.Group();
    pivot.position.set(0.12, 1.66, 0);
    scarfGroup.add(pivot);
    const hung = new THREE.Group();
    hung.position.set(-0.12, -1.66, 0);
    pivot.add(hung);
    scarf(hung);
    finds.scarf = { pivot };
    const hatGroup = find(base, 'hat', [0, 1.775, 0], 0.4, [0.4, 0.16, 0.4]);
    hatGroup.rotation.z = 0.12;
    hat(hatGroup);
    finds.hat = { group: hatGroup, y: 1.775, turn: 0.4 };
  }

  // The fez on its block beside the eleventh Doctor's clothes, on the wardrobe's ground floor (eleventh.js).
  finds.fez = laidFez(find(where.fez.zone, 'fez', where.fez.at, areaOf('wardrobe').anchors.fez.facing, [0.22, 0.17, 0.22]), parts?.wardrobe?.figure);

  // The cloister bell, and a carried find's light: one lamp, as the console room has no other
  // to spare. The bell comes first.
  const lamp = new THREE.PointLight('#FF2414', 0, 24, 1);
  const cloister = spot('console', 'cloister');
  lamp.position.set(...cloister);
  zones.console.add(lamp);
  // The walls and the dome go red with each stroke: a shell just inside them that darkens all
  // but the red of whatever lies beyond it, the floor of the room and the console within it.
  const haze = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), new THREE.MeshBasicMaterial({
    color: '#FF5040', side: THREE.BackSide, transparent: true, opacity: 0, premultipliedAlpha: true,
    blending: THREE.MultiplyBlending, depthWrite: false, fog: false, toneMapped: false,
  }));
  haze.position.set(0, 0.5, 0);
  haze.scale.set(10.2, 9.5, 10.2);
  haze.visible = false;
  zones.console.add(haze);
  const all = gather(LIST, { zones, corridors: parts?.corridors, scene, known: found, found: (id) => made(id)({ found }) });
  // The journal keeps a sketch of those built here too.
  all.extra = EGGS.map(([id, room, , label]) => ({ id, room, name: label.split('.')[0], sketch: SKETCH[id] ?? SKETCH.tool }));
  scene.userData.finds = { all };                   // for a look from outside, as userData.spent is
  return { finds, lamp, haze, cloister, found, all };
}

///////////////
// Working them
///////////////

// What a click does to each find, with `p` from 0 to 1. Each leaves its find at rest at p = 1.
const MOVES = {
  scarf(p, f) {
    const fade = (1 - p) ** 1.5;
    f.pivot.rotation.x = Math.sin(p * Math.PI * 5) * 0.07 * fade;
    f.pivot.rotation.z = Math.sin(p * Math.PI * 3) * 0.03 * fade;
  },
  hat(p, f) {
    const a = hold(p, 0.3);
    f.group.position.y = f.y + 0.16 * a;
    f.group.rotation.y = f.turn + ease(p) * TAU;
    f.group.rotation.z = 0.12 * (1 - a) - 0.25 * a;
  },
  fez: moveFez,
};

// Working a find to its end is finding it: the journal gets its sketch. Any of the sonics is that find.
const made = (id) => (parts) => {
  if (!parts.found || parts.found.has(id)) return;
  parts.found.add(id);
  remember(parts.found);
};
export const controls = [...sonicControls(made('tool')), ...EGGS.filter(([id]) => id !== 'tool').map(([id, , , label]) => ({
  id: `find-${id}`,
  part: `find:${id}`,
  kind: 'find',
  label,
  seconds: SECONDS[id] ?? 1.2,
  ...(id === 'fez' ? { tip: tipFez(label) } : {}),
  move(p, parts, state) {
    MOVES[id](p, parts.finds[id], state, parts);
    if (p >= 1) made(id)(parts);
  },
})), ...controlsOf(LIST)];

///////////////
// Every frame
///////////////

export function idle(t, parts, drive = {}, inner) {
  if (!parts?.finds) return;
  const { finds, lamp, haze, cloister } = parts;
  const ahead = carried(t, finds.tool, drive, inner);
  stirFez(t, finds.fez, finds.tool.turn);

  // The cloister bell: a stroke every 2.6 s, dying away, red through the whole room.
  if (drive.cloister) {
    const bell = toll(t);
    if (lamp.parent !== finds.tool.zones.console) finds.tool.zones.console.add(lamp);
    lamp.color.copy(RED);
    lamp.position.set(...cloister);
    lamp.distance = 26;
    lamp.intensity = 6 + 34 * bell;
    haze.visible = true;
    haze.material.opacity = 0.35 + 0.5 * bell;
  } else if (finds.tool.blend > 0.5 && drive.zone) {
    // Carried, its light goes with the owner into whatever zone they are in.
    const zone = finds.tool.zones[drive.zone] ?? finds.tool.home;
    if (lamp.parent !== zone) zone.add(lamp);
    lamp.color.copy(finds.tool.color);
    lamp.position.copy(ahead);
    lamp.distance = 5;
    lamp.intensity = 0.8 + 10 * finds.tool.buzz;
    haze.visible = false;
  } else {
    lamp.intensity = 0;
    haze.visible = false;
  }

  // The finds of eggs/, each only while its room is in sight.
  run(parts.all, t, drive, finds.tool.held?.sonic ?? null);
}