// The Doctors' sonics (sonics.js), the scarf and the hat on their stand, and the cloister bell; and the running of every
// other small find of the ship, each of which is a file of its own in eggs/ (eggs/finds.js says how). What has
// been found is remembered in this browser, and the Journal of Impossible Things (eggs/journal.js) draws it.
// The cloister bell is red light tolling through the console room while a session of the ship's space is
// waiting on the owner.
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { TAU, ring, heap, tube, hash } from './kit.js';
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
const STRIPES = [
  ['#462F46', 4], ['#8F8741', 2], ['#AFA597', 6], ['#731D2B', 5], ['#535833', 4], ['#482F48', 2],
  ['#68778E', 6], ['#AFA597', 2], ['#5D603C', 5], ['#731D2B', 3], ['#918242', 2], ['#73869B', 3],
];
const WIDTH = 0.3;
const REPEAT = 1.64;

// One circuit of the stripes. The two legs of each stitch lean towards one another. Broken
// strands catch a little light over the stitches and soften the changes of colour.
function knit(pen, w, h) {
  const total = STRIPES.reduce((sum, [, n]) => sum + n, 0);
  let y = 0;
  for (const [color, n] of STRIPES) {
    pen.fillStyle = color;
    pen.fillRect(0, y, w, (n / total) * h + 1);
    y += (n / total) * h;
  }
  const cloth = pen.getImageData?.(0, 0, w, h);
  if (!cloth?.data) return;
  const pixels = cloth.data;
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const k = j * w + i;
    const row = j / 4;
    const stitch = i / 4 + 0.08 * Math.sin(row * 0.6 + i * 0.13);
    const loop = 2 * Math.abs(stitch % 1 - 0.5);
    const nap = hash(k);
    const thread = 1 + 0.082 * Math.sin(TAU * (row - loop * 0.48)) + 0.32 * (nap - 0.5);
    const other = ((j + Math.round(8 * (nap - 0.5)) + h) % h) * w + i;
    for (let n = 0; n < 3; n += 1) {
      pixels[4 * k + n] = thread * (0.65 * pixels[4 * k + n] + 0.35 * pixels[4 * other + n]);
    }
  }
  pen.putImageData(cloth, 0, 0);
}

// Fit a soft, rolled cross section to the stand and the floor. Sample the tight bend over the
// peg as carefully as the long drops, but measure the pattern in metres of wool.
function ribbon(points, ups, material) {
  const path = points.map((p) => new THREE.Vector3(...p));
  const curve = new THREE.CatmullRomCurve3(path);
  const across = 8;
  const ring = 2 * (across + 1);
  const position = [], uv = [], index = [], shade = [];
  const ends = [];
  const c = new THREE.Vector3();
  const along = new THREE.Vector3();
  // Ease the selvages round each bend: following every change of tangent pinches the inside edge.
  const widths = new THREE.CatmullRomCurve3(ups.map((v, i) =>
    curve.getTangent(i / (path.length - 1)).cross(new THREE.Vector3(...v)).normalize()));
  const wide = new THREE.Vector3();
  const face = new THREE.Vector3();
  let length = 0;
  for (let k = 0; k < path.length - 1; k += 1) {
    const steps = Math.max(3, Math.round(path[k].distanceTo(path[k + 1]) / 0.047));
    for (let i = k ? 1 : 0; i <= steps; i += 1) {
      const u = (k + i / steps) / (path.length - 1);
      const last = c.clone();
      curve.getPoint(u, c);
      if (u) length += last.distanceTo(c);
      curve.getTangent(u, along);
      widths.getPoint(u, wide).normalize();
      face.crossVectors(wide, along).normalize();
      const start = position.length / 3;
      const peg = ease(Math.min(1, Math.max(0, (c.y - 1.32) / 0.35)));
      const floor = ease(Math.min(1, Math.max(0, 1 - (c.y - 0.21) / 0.3)));
      const half = WIDTH * 0.5 * (1 - 0.38 * peg + 0.035 * Math.sin(12 * length));
      const edge = [];
      for (let j = 0; j <= across; j += 1) {
        const x = 1 - (2 * j) / across;
        const fold = Math.sin(5.6 * x + 3.5 * length) + 0.48 * Math.cos(9 * x - 5 * length);
        const lift = (0.024 - 0.009 * floor - 0.018 * peg) * fold + 0.016 * x * x;
        const p = c.clone().addScaledVector(wide, x * half).addScaledVector(face, lift);
        p.y -= (0.022 + 0.055 * peg) * (1 - floor) * x * x;
        p.y = Math.max(0.012, p.y);
        edge.push(p);
      }
      for (let j = 0; j < ring; j += 1) {
        const front = j <= across;
        const col = front ? j : ring - 1 - j;
        const thick = col === 0 || col === across ? 0.004 : 0.009;
        const p = edge[col].clone().addScaledVector(face, front ? thick : -thick);
        position.push(p.x, p.y, p.z);
        uv.push(col / across, length / REPEAT);
        // Soft shade in the troughs and under the next turn of wool.
        const ridge = edge[col].clone().sub(c).dot(face) * (front ? 1 : -1);
        const light = (0.82 + 6 * ridge) * (0.6 + 0.4 * Math.min(1, p.y / 0.13));
        shade.push(light, light, light);
        if (start) {
          const a = start + j, b = start + (j + 1) % ring;
          index.push(a - ring, a, b - ring, b - ring, a, b);
        }
      }
      if (u === 0 || u === 1) {
        ends.push({ edge, out: along.clone().multiplyScalar(u ? 1 : -1) });
        for (let j = 0; j < across; j += 1) {
          const a = start + j, b = start + ring - 1 - j;
          if (u) index.push(a, b, a + 1, b, b - 1, a + 1);
          else index.push(a, a + 1, b, b, a + 1, b - 1);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return { mesh: new THREE.Mesh(geometry, material), ends };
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
  const stripes = canvasTex(256, 1024, knit);
  stripes.wrapT = THREE.RepeatWrapping;
  const wool = std('#FFFFFF', { rough: 0.98, flat: false, side: THREE.DoubleSide });
  wool.map = stripes;
  wool.bumpMap = stripes;
  wool.bumpScale = 0.001;
  const Z = [0, 0, 1], B = [0, 0, -1], U = [0, 1, 0];
  // Two hanging folds, a loose coil between the feet, then a second turn over it and a trailing end.
  const points = [
    [0.18, 0.52, 0.09], [0.19, 0.91, 0.08], [0.15, 1.38, 0.065], [0.128, 1.62, 0.047],
    [0.12, 1.684, 0], [0.128, 1.62, -0.048], [0.155, 1.2, -0.074], [0.184, 0.68, -0.081],
    [0.19, 0.32, -0.092], [0.205, 0.1, -0.145], [0.225, 0.03, -0.31],
    [0.23, 0.027, -0.5], [0.125, 0.029, -0.655], [-0.085, 0.029, -0.69], [-0.28, 0.032, -0.58],
    [-0.317, 0.041, -0.38], [-0.182, 0.075, -0.263], [0.018, 0.123, -0.327], [0.221, 0.156, -0.37],
    [0.365, 0.123, -0.517], [0.305, 0.11, -0.681], [0.115, 0.138, -0.735], [-0.097, 0.17, -0.61],
    [-0.29, 0.14, -0.53], [-0.47, 0.098, -0.556], [-0.614, 0.019, -0.64],
  ];
  const ups = [
    Z, [0.22, 0, 1], Z, Z, U, B, B, [-0.18, 0, -1], [0.3, 0, -1], [0.14, 1, -0.7], U,
    U, U, U, U, U, [0, 1, 0.21], [0, 1, -0.13], U, [0.45, 1, 0.08], U, [0, 1, -0.22],
    [0.12, 1, 0.24], [-0.05, 1, 0.15], U, U,
  ];
  const cloth = wool.clone();
  cloth.vertexColors = true;
  const { mesh, ends } = ribbon(points, ups, cloth);
  group.add(mesh);
  // Fringe follows the curved hem. Each bundle is one yarn colour all the way to its tip.
  wool.color.set('#B6B7BD');
  const pile = heap(group);
  for (const { edge, out } of ends) {
    for (let k = 0; k < 15; k += 1) {
      const at = ((k + 0.5) / 15) * (edge.length - 1);
      const j = Math.floor(at);
      const root = edge[j].clone().lerp(edge[j + 1], at - j);
      const tip = root.clone().addScaledVector(out, 0.046 + 0.028 * hash(k + 3));
      tip.x += 0.024 * (hash(k) - 0.5);
      tip.y = Math.max(0.006, tip.y - 0.02);
      const mid = root.clone().lerp(tip, 0.55);
      mid.x += 0.008 * Math.sin(k * 4);
      const yarn = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([root, mid, tip]), 3, 0.005, 4);
      const uv = yarn.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 0.22, (k % 7 + 0.5) / 7 + 0.01 * uv.getY(i));
      pile.put(wool, yarn, [0, 0, 0]);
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