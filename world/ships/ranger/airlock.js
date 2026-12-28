// The stern entrance, its pressure compartment, and the docking throat above the next bay.
import { THREE, box, canvasTex, cyl, sign, std } from '../../../storyboard/rig.js';
import { between, hinge } from '../stock.js';
import { LAYOUT } from './plan.js';
import { relief, roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { bar, compact, gather, lit, mats, plateOn, stencil, wedgeMaterials } from './kit.js';

const { areas, collar, deck, doorways, joins, stern, threshold } = LAYOUT;
const TAU = 2 * Math.PI;
const SIDES = [-1, 1];
const WALL = areas.airlock.shapes[0].half[0];
const ROOF = deck + areas.airlock.headroom;
const DOCK_ROOF = deck + areas.dock.headroom;
const BORE = collar.radius;
const [DOCK_X, MATE_Y, DOCK_Z] = collar.at;
const MOUTH = DOCK_ROOF - 0.10;
const IRIS_Y = MATE_Y - 0.16;
const SEGMENTS = 64;
const LOCKOUT_FLASH = 2.5;

// Clearance beside the fitted returns, enough to keep the camera out of their edges.
const returnBlocks = (inside, aft, fore) => SIDES.map((side) => ({
  kind: 'rect', at: [side * (WALL + inside) / 2, (aft + fore) / 2], half: [(WALL - inside) / 2, (fore - aft) / 2],
}));
export const AREAS = [
  { ...areas.airlock, blocks: [
    ...areas.airlock.blocks,
    ...returnBlocks(WALL - 0.13, stern, joins.dock),
    ...returnBlocks(threshold.half - 0.11, stern, stern + 0.41),
    ...returnBlocks(doorways.airlockDock.span[0] / 2 - 0.11, joins.dock - 0.24, joins.dock),
    ...returnBlocks(0.76, areas.airlock.anchors.locker.at[2] - 0.85, areas.airlock.anchors.locker.at[2] + 0.85),
  ] },
  { ...areas.dock, blocks: [
    ...areas.dock.blocks,
    ...returnBlocks(WALL - 0.13, joins.dock, joins.cabin),
    ...returnBlocks(doorways.airlockDock.span[0] / 2 - 0.11, joins.dock, joins.dock + 0.13),
    ...returnBlocks(WALL - 0.27, DOCK_Z - 0.52, DOCK_Z + 0.52),
    ...returnBlocks(doorways.dockCabin.span[0] / 2 - 0.11, joins.cabin - 0.20, joins.cabin),
  ] },
];
export const DOORWAYS = [doorways.airlockDock, doorways.dockCabin];

const plank = (parent, w, h, d, m, x, y, z) => box(parent, w, h, d, m, x, y, z, false);
const turned = (parent, x, y, z, ry) => {
  const group = hinge(parent, x, y, z);
  group.rotation.y = ry;
  return group;
};

// Every surface here takes the grain of a working craft kept clean, as the kit's own do (kit.js).
const KEPT = { ship: 'ranger', room: 'room', ahead: 0, scale: 1.1, grime: 0.22, chips: 0, relief: 0.07, spread: 0.14, dirt: '#1D1B18' };
const grained = (material, set, setScale, setStrength, more = {}) => {
  material.flatShading = false;
  return wear(material, { ...KEPT, set, setScale, setStrength, ...more });
};

const fitted = (parent, geometry, m, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(geometry, m);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
};

// A pressed plate w by h, its face to +z: rounded corners and a rolled rim, no back.
function pressed(w, h, d, corner, ease) {
  const ends = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  const rim = (inset, z) => ends.flatMap(([sx, sy], q) => [0, 1, 2, 3].map((i) => {
    const a = (q + i / 3) * Math.PI / 2;
    const r = corner - inset;
    return [sx * (w / 2 - corner) + r * Math.cos(a), sy * (h / 2 - corner) + r * Math.sin(a), z];
  }));
  const top = d / 2;
  const rims = [rim(0, -top), ...[0, 1, 2].map((k) => {
    const a = k * Math.PI / 4;
    return rim(ease * (1 - Math.cos(a)), top - ease + ease * Math.sin(a));
  })];
  const points = [];
  for (let i = 0; i < 16; i += 1) {
    const j = (i + 1) % 16;
    for (let k = 1; k < rims.length; k += 1) {
      const [low, high] = [rims[k - 1], rims[k]];
      points.push(low[i], low[j], high[j], low[i], high[j], high[i]);
    }
    points.push([0, 0, top], rims[3][i], rims[3][j]);
  }
  return smoothed(new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(points.flatMap(([x, y]) => [x / w + 0.5, y / h + 0.5]), 2)), 0.8);
}

const plate = (parent, w, h, d, m, x, y, z, corner = 0.03, ease = 0.01) =>
  fitted(parent, pressed(w, h, d, corner, Math.min(ease, d * 0.8)), m, x, y, z);

// A turned shape, its corners smooth where they are shallow; the faces that close on the axis are
// left as one triangle each.
function turnedOn(profile, sides) {
  const loose = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides).toNonIndexed();
  const at = loose.attributes.position.array;
  const kept = [];
  for (let i = 0; i < at.length; i += 9) {
    const same = (a, b) => Math.hypot(at[i + a] - at[i + b], at[i + a + 1] - at[i + b + 1], at[i + a + 2] - at[i + b + 2]) < 1e-6;
    if (!same(0, 3) && !same(3, 6) && !same(0, 6)) kept.push(...at.subarray(i, i + 9));
  }
  return smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(kept, 3)), 0.8);
}

// A turned disc, its axis along y and its face to +y, the rim eased, no back.
function puck(parent, r, h, m, x, y, z, sides = 24) {
  const e = Math.min(0.006, h * 0.3);
  const profile = [[r, -h / 2], [r, h / 2 - e], [r - e, h / 2], [0, h / 2]];
  return fitted(parent, turnedOn(profile, sides), m, x, y, z);
}

function point(parent, color, power, reach, x, y, z) {
  const light = new THREE.PointLight(color, power, reach, 1.45);
  light.position.set(x, y, z);
  parent.add(light);
}

// A printed plate receives the same local light as the metal beneath it.
function printed(parent, w, h, draw, placement = {}) {
  const face = sign(parent, w, h, draw, { ppm: 450, ...placement });
  const map = face.material.map;
  face.material.dispose();
  face.material = std('#FFFFFF', { rough: 0.82 });
  face.material.map = map;
  return face;
}

// Lettering alone, laid on whatever is under it.
function lettered(parent, w, h, draw, placement = {}) {
  const face = printed(parent, w, h, draw, placement);
  face.material.transparent = true;
  face.material.depthWrite = false;
  return face;
}

function legend(words, tone = '#7F8585', ink = '#171C1E') {
  return (pen, w, h) => {
    plateOn(pen, 0, 0, w, h, tone, Math.max(1, h * 0.05));
    words.forEach((line, i) => stencil(pen, line, w / 2, h * (i + 0.5) / words.length,
      h * 0.61 / words.length, ink, 'center', w * 0.86));
  };
}

function grating() {
  // Round holes in a staggered row, each with a rolled lip: once as colour, once as height.
  const holes = (ground, lip, hollow) => (pen, w, h) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, w, h);
    for (let row = 0; row < 22; row += 1) {
      for (let col = 0; col < 16; col += 1) {
        const [x, y] = [col * 32 + 8 + (row % 2) * 16, row * 32 + 16];
        for (const [r, tone] of [[11.5, lip], [8, hollow]]) {
          pen.fillStyle = tone;
          pen.beginPath();
          pen.arc(x, y, r, 0, TAU);
          pen.fill();
        }
      }
    }
  };
  const map = canvasTex(512, 704, holes('#C3C6C3', '#D6D6CE', '#2B302F'));
  const raised = canvasTex(512, 704, holes('#808080', '#C8C8C8', '#000000'));
  const normalMap = relief(raised.image, { strength: 1.6 });
  const tread = Object.assign(std('#606768', { rough: 0.78, metal: 0.2 }), { map }, normalMap && { normalMap });
  return grained(tread, 'steel', 0.7, [0.8, 1, 1.3]);
}

function deckPlates(parent, m, aft, fore, bays) {
  const depth = (fore - aft) / bays;
  plank(parent, WALL * 2, 0.06, fore - aft, m.deckBed, 0, deck - 0.033, (aft + fore) / 2);
  for (let i = 0; i < bays; i += 1) {
    const z = aft + (i + 0.5) * depth;
    plank(parent, 0.76, 0.034, depth - 0.015, m.deckPath, 0, deck - 0.017, z);
    for (const side of SIDES) {
      plank(parent, 0.711, 0.034, depth - 0.015, m.floor, side * 0.747, deck - 0.017, z);
      plank(parent, 0.025, 0.033, depth - 0.019, m.console, side * 0.391, deck - 0.017, z);
    }
  }
}

function sideLiner(parent, m, aft, fore, roof, seams) {
  for (const side of SIDES) {
    plank(parent, 0.09, roof - deck, fore - aft, m.cabin, side * (WALL + 0.045), (roof + deck) / 2, (aft + fore) / 2);
    plank(parent, 0.052, 0.16, fore - aft, m.deckBed, side * (WALL - 0.026), deck + 0.08, (aft + fore) / 2);
    for (let i = 0; i < seams; i += 1) {
      const depth = (fore - aft) / seams;
      const z = aft + (i + 0.5) * depth;
      const face = turned(parent, side * WALL, 0, z, -side * Math.PI / 2);
      plate(face, depth - 0.024, 0.77, 0.028, m.liner, 0, roof - 0.49, 0.014, 0.045, 0.016);
      const [low, high] = [deck + 0.185, roof - 0.915];
      plate(face, depth - 0.03, high - low, 0.02, m.dado, 0, (low + high) / 2, 0.01, 0.045, 0.014);
      plank(parent, 0.029, 0.037, depth - 0.026, m.console, side * (WALL - 0.014), roof - 0.88, z);
    }
  }
}

// The jamb's outline: a rounded rectangle, its foot at `bottom`.
function outline(path, half, height, bottom, radius) {
  const top = bottom + height;
  path.moveTo(radius - half, bottom);
  path.lineTo(half - radius, bottom);
  path.quadraticCurveTo(half, bottom, half, bottom + radius);
  path.lineTo(half, top - radius);
  path.quadraticCurveTo(half, top, half - radius, top);
  path.lineTo(radius - half, top);
  path.quadraticCurveTo(-half, top, -half, top - radius);
  path.lineTo(-half, bottom + radius);
  path.quadraticCurveTo(-half, bottom, radius - half, bottom);
  path.closePath();
  return path;
}

// The kit's jamb, its corners in finer steps and its rims rolled further round.
function jambOf(parent, wide, tall, border, depth, m, rolls = 2) {
  const shape = outline(new THREE.Shape(), wide / 2 + border, tall + 2 * border, -border, 0.14 + border);
  shape.holes.push(outline(new THREE.Path(), wide / 2, tall, 0, 0.14));
  const ease = Math.min(0.022, depth * 0.3, border * 0.3);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - 2 * ease, bevelEnabled: true, bevelThickness: ease, bevelSize: ease, bevelOffset: -ease, bevelSegments: rolls, curveSegments: 10,
  });
  return fitted(parent, smoothed(geometry.translate(0, 0, ease), 0.8), m);
}

function bulkhead(parent, m, z, half, height, depth, isStern = false) {
  const outer = WALL + 0.07;
  const width = outer - half;
  const jamb = jambOf(parent, half * 2, height, isStern ? 0.09 : 0.12, depth, isStern ? m.steelEdge : m.pad);
  jamb.position.set(0, deck, z - depth / 2);
  const seal = jambOf(parent, half * 2, height, 0.025, 0.032, m.rubber, 1);
  seal.position.set(0, deck, z + (depth - 0.032) / 2 + 0.002);
  const roof = isStern ? ROOF : deck + areas.cabin.headroom;
  // The wall stops short of the opening, behind the jamb, so only the jamb is seen in the reveal.
  const back = 0.02;
  for (const side of SIDES) {
    plank(parent, width - back, roof - deck, depth - 0.014, m.deckBed, side * (half + (width + back) / 2), (roof + deck) / 2, z);
  }
  plank(parent, 2 * (half + back), roof - deck - height - back, depth - 0.014, m.deckBed, 0, (roof + deck + height + back) / 2, z);
  plank(parent, half * 2, 0.045, depth + 0.045, m.steelEdge, 0, deck - 0.021, z);
}

// A grab rail bent from one tube, standing `depth` off its two feet along +z, a flange at each.
function grab(parent, m, from, to, depth = 0.06, r = 0.022) {
  const out = new THREE.Vector3(0, 0, 1);
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const along = b.clone().sub(a).normalize();
  const across = along.clone().cross(out);
  const bend = Math.max(r * 1.15, Math.min(0.045, depth * 0.85));
  // One foot's half of the tube, as the point it passes and the way it runs there.
  const half = [0, 1, 2, 3, 4].map((i) => {
    const turn = i * Math.PI / 8;
    return [bend * (1 - Math.cos(turn)), depth - bend * (1 - Math.sin(turn)), turn];
  });
  const path = [
    [a.clone(), out], ...half.map(([u, v, turn]) => [a.clone().addScaledVector(along, u).addScaledVector(out, v),
      out.clone().multiplyScalar(Math.cos(turn)).addScaledVector(along, Math.sin(turn))]),
    ...half.toReversed().map(([u, v, turn]) => [b.clone().addScaledVector(along, -u).addScaledVector(out, v),
      along.clone().multiplyScalar(Math.sin(turn)).addScaledVector(out, -Math.cos(turn))]),
    [b.clone(), out.clone().negate()],
  ];
  const SIDE = 12;
  const rings = path.map(([p, way]) => {
    const other = way.clone().cross(across);
    return Array.from({ length: SIDE }, (_, i) => p.clone().addScaledVector(across, r * Math.cos(i * TAU / SIDE))
      .addScaledVector(other, r * Math.sin(i * TAU / SIDE)));
  });
  const points = [];
  for (let k = 1; k < rings.length; k += 1) {
    for (let i = 0; i < SIDE; i += 1) {
      const j = (i + 1) % SIDE;
      const [p, q, s, t] = [rings[k - 1][i], rings[k - 1][j], rings[k][j], rings[k][i]];
      points.push(p, q, s, p, s, t);
    }
  }
  const tube = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap((p) => p.toArray()), 3));
  fitted(parent, smoothed(tube, 0.8), m);
  for (const foot of [a, b]) puck(parent, r * 1.7, 0.01, m, foot.x, foot.y, foot.z + 0.004, 16).rotation.x = Math.PI / 2;
}

// The inward leaf follows the exterior slab's outward swing. Its padded face and the jamb
// remain visible from the deck when looking through the opening.
function sternDoor(parent, m) {
  const { half, high } = threshold;
  const liner = hinge(parent, half, deck, stern - 0.065);
  liner.name = 'ranger-stern-liner';
  plate(liner, 2 * half - 0.04, high - 0.038, 0.043, m.rubber, -half, high / 2, 0.126, 0.13);
  plate(liner, 2 * half - 0.072, high - 0.074, 0.042, m.ceramic, -half, high / 2, 0.149, 0.12, 0.016);
  for (const height of [0.37, 1.03, 1.62]) {
    plate(liner, 2 * half - 0.16, 0.38, 0.026, m.liner, -half, height, 0.176, 0.05, 0.018);
  }
  for (const side of SIDES) {
    plank(liner, 0.035, 1.74, 0.028, m.steelEdge, -half + side * 0.78, 1, 0.18);
  }
  grab(liner, m.grip, [-1.53, 0.89, 0.19], [-1.53, 1.23, 0.19]);
  printed(liner, 0.43, 0.115, legend(['RF-31D', 'STERN ACCESS'], '#C2C2B8'), { x: -half, y: 1.62, z: 0.191 });
  compact(liner);
  return liner;
}

function lever(parent, m, id, x, y, z, handle, length) {
  const base = hinge(parent, x, y, z);
  base.name = id;
  plate(base, 0.115, 0.15, 0.035, m.deckBed, 0, 0, 0, 0.022, 0.01);
  const pivot = hinge(base, 0, 0, 0.035);
  puck(pivot, 0.039, 0.04, m.grip, 0, 0, 0, 28).rotation.x = Math.PI / 2;
  fitted(pivot, roundedBox(length, 0.024, 0.022, 0.009, 2), m.grip, length / 2, 0, 0.024);
  fitted(pivot, new THREE.CapsuleGeometry(0.026, 0.045, 4, 16), handle, length, 0, 0.033).rotation.x = Math.PI / 2;
  compact(pivot);
  return pivot;
}

// A round-headed screw in each corner of a w by h plate.
function screws(parent, m, w, h, x, y, z, inset = 0.022) {
  for (const sx of SIDES) {
    for (const sy of SIDES) puck(parent, 0.007, 0.006, m.grip, x + sx * (w / 2 - inset), y + sy * (h / 2 - inset), z, 8).rotation.x = Math.PI / 2;
  }
}

// One locker door, pressed from sheet: its name on a raised plate, two hinge barrels, a well behind
// the pull and four hooded louvres.
function leafDoor(parent, m, x, words, pullX) {
  const [w, h, y] = [0.675, 1.468, 0.966];
  const left = x - w / 2;
  plate(parent, w, h, 0.03, m.door, x, y, 0.209, 0.035, 0.013);
  plate(parent, 0.54, 0.235, 0.007, m.label, x, y + 0.35 * h, 0.227, 0.02, 0.005);
  printed(parent, 0.50, 0.20, (pen, wide, high) => {
    pen.fillStyle = '#E2E4E2';
    pen.fillRect(0, 0, wide, high);
    stencil(pen, words, wide / 2, high / 2, high * 0.8, '#1E2125', 'center', wide * 0.95);
  }, { x, y: y + 0.35 * h, z: 0.2312 });
  plate(parent, 0.085, 0.30, 0.004, m.rubber, pullX, 0.885, 0.2255, 0.03, 0.003);
  for (const height of [1.17, 0.467]) cyl(parent, 0.012, 0.012, 0.12, m.grip, left + 0.012, height, 0.224, 12, false);
  for (let k = 0; k < 4; k += 1) {
    const at = y + h * (0.5 - 0.72 - k * 0.05);
    plank(parent, 0.30, 0.024, 0.003, m.rubber, left + w * 0.43, at - 0.006, 0.2255);
    const hood = plank(parent, 0.325, 0.03, 0.013, m.door, left + w * 0.43, at + 0.008, 0.229);
    hood.rotation.x = -0.45;
  }
  screws(parent, m, w, h, x, y, 0.226, 0.03);
}

// A pressure helmet: a round shell on its neck ring, the visor a wide rounded window in its face.
function helmetOn(parent, m, x, y, z) {
  const head = hinge(parent, x, y, z);
  head.scale.set(1, 1.06, 0.82);
  const R = 0.146;
  fitted(head, new THREE.SphereGeometry(R, 28, 18), m.ceramic);
  // A point of the visor: `s` out from its middle to its rim, `a` round it, squared at the corners.
  const on = (s, a, r) => {
    const [c, d] = [Math.cos(a), Math.sin(a)];
    const [yaw, pitch] = [0.98 * s * Math.sign(c) * Math.abs(c) ** 0.72, 0.12 + 0.52 * s * Math.sign(d) * Math.abs(d) ** 0.72];
    return new THREE.Vector3(r * Math.sin(yaw) * Math.cos(pitch), r * Math.sin(pitch), r * Math.cos(yaw) * Math.cos(pitch));
  };
  const ROUND = 36;
  const web = (levels, m2) => {
    const points = [];
    for (let k = 1; k < levels.length; k += 1) {
      for (let i = 0; i < ROUND; i += 1) {
        const [a, b] = [i * TAU / ROUND, (i + 1) * TAU / ROUND];
        const [p, q, t, u] = [on(levels[k - 1][0], a, levels[k - 1][1]), on(levels[k][0], a, levels[k][1]), on(levels[k][0], b, levels[k][1]), on(levels[k - 1][0], b, levels[k - 1][1])];
        points.push(p, q, t, p, t, u);
      }
    }
    fitted(head, smoothed(new THREE.BufferGeometry().setAttribute('position',
      new THREE.Float32BufferAttribute(points.flatMap((p) => p.toArray()), 3)), 0.9), m2);
  };
  web([[0, R + 0.005], [0.3, R + 0.005], [0.6, R + 0.005], [0.9, R + 0.004], [1, R + 0.002]], m.visor);
  web([[0.94, R + 0.002], [0.97, R + 0.009], [1.03, R + 0.011], [1.09, R + 0.008], [1.12, R - 0.002]], m.grip);
  for (const side of SIDES) puck(head, 0.036, 0.02, m.grip, side * (R + 0.002), 0.005, -0.012, 20).rotation.z = -side * Math.PI / 2;
  puck(head, 0.104, 0.03, m.grip, 0, -0.128, 0, 32);
}

// An air bottle: a rounded foot and shoulder, a neck, and a valve wheel over it.
function bottleOn(parent, m, x, y, z) {
  const shell = [[0.055, -0.2], [0.069, -0.186], [0.069, 0.135], [0.066, 0.158], [0.056, 0.178], [0.042, 0.191], [0.028, 0.198]];
  const valve = [[0.031, 0.196], [0.031, 0.218], [0.024, 0.224], [0.024, 0.236], [0.036, 0.243], [0.036, 0.255], [0.031, 0.261], [0, 0.262]];
  for (const [profile, skin] of [[shell, m.bottle], [valve, m.grip]]) {
    fitted(parent, turnedOn(profile, 24), skin, x, y, z);
  }
}

// A filter box: an eased case, a dark well in its face and six slats tipped across it.
function filterBox(parent, m, x, y) {
  plate(parent, 0.60, 0.41, 0.151, m.console, x, y, 0.143, 0.035, 0.018);
  plate(parent, 0.50, 0.30, 0.004, m.rubber, x, y, 0.2195, 0.02, 0.003);
  for (let row = 0; row < 6; row += 1) {
    const slat = plank(parent, 0.475, 0.034, 0.013, m.console, x, y + 0.115 - row * 0.046, 0.225);
    slat.rotation.x = -0.55;
  }
  screws(parent, m, 0.60, 0.41, x, y, 0.219, 0.026);
}

function sternControl(parent, m) {
  const [, , z] = areas.airlock.anchors.hatch.at;
  const panel = turned(parent, -WALL + 0.038, deck + 1.27, z + 0.19, Math.PI / 2);
  const face = hinge(panel, 0, 0, 0);
  plate(face, 0.39, 0.42, 0.05, m.console, 0, 0, 0, 0.035, 0.014);
  plate(face, 0.335, 0.125, 0.008, m.trim, 0, 0.12, 0.028, 0.014, 0.005);
  printed(face, 0.315, 0.105, legend(['HATCH', 'LOCK / OPEN'], '#B4B3A8'), { y: 0.12, z: 0.033 });
  plate(face, 0.084, 0.05, 0.014, m.rubber, 0.095, -0.005, 0.031, 0.014, 0.006);
  screws(face, m, 0.39, 0.42, 0, 0, 0.026);
  compact(face);
  const lamp = plate(panel, 0.058, 0.024, 0.011, m.green, 0.095, -0.005, 0.04, 0.0115, 0.006);
  const handle = lever(panel, m, 'ranger-hatch-lever', -0.12, -0.062, 0.045, m.fire, 0.17);
  return { handle, lamp };
}

function storage(parent, m) {
  for (const side of SIDES) {
    const z = areas.airlock.anchors.locker.at[2];
    const casework = turned(parent, side * 1.13, deck, z, -side * Math.PI / 2);
    for (const x of [-0.74, 0.74]) plank(casework, 0.055, 1.68, 0.22, m.steelEdge, x, 0.96, 0.11);
    for (const y of [0.17, 0.89, 1.76]) plank(casework, 1.52, 0.07, 0.22, m.steelEdge, 0, y, 0.11);
    plank(casework, 1.42, 1.53, 0.07, m.cabin, 0, 0.96, 0.05);
    if (side > 0) {
      plank(casework, 1.42, 1.51, 0.048, m.deckBed, 0, 0.966, 0.175);
      for (const [x, words, pullX] of [[-0.3486, 'EVA', -0.15], [0.3486, 'RESCUE', 0.55]]) {
        leafDoor(casework, m, x, words, pullX);
        grab(casework, m.grip, [pullX, 0.79, 0.2255], [pullX, 0.98, 0.2255], 0.028, 0.011);
      }
    } else {
      plate(casework, 1.35, 0.18, 0.055, m.trim, 0, 1.64, 0.196, 0.025, 0.012);
      printed(casework, 1.30, 0.15, legend(['EVA / SAFETY EQUIPMENT'], '#A7A89D'), { y: 1.64, z: 0.225 });
      helmetOn(casework, m, -0.42, 1.07, 0.12);
      for (const x of [0.11, 0.30]) bottleOn(casework, m, x, 1.125, 0.127);
      fitted(casework, roundedBox(0.39, 0.062, 0.051, 0.016, 2), m.trim, 0.20, 1.10, 0.197);
      for (const x of [-0.36, 0.35]) filterBox(casework, m, x, 0.474);
    }
  }
}

function floorHatch(parent, m) {
  const [, , z] = areas.airlock.anchors.floorHatch.at;
  puck(parent, 0.405, 0.026, m.rubber, 0, deck + 0.001, z, 56);
  puck(parent, 0.388, 0.017, m.steelEdge, 0, deck + 0.017, z, 56);
  puck(parent, 0.344, 0.006, m.hatch, 0, deck + 0.025, z, 56);
  for (let i = 0; i < 12; i += 1) {
    const a = i * TAU / 12;
    cyl(parent, 0.011, 0.012, 0.008, m.trim, 0.365 * Math.cos(a), deck + 0.027, z + 0.365 * Math.sin(a), 14, false);
  }
  plate(parent, 0.28, 0.115, 0.013, m.trim, 0, deck + 0.026, z, 0.03, 0.005).rotation.x = -Math.PI / 2;
  fitted(parent, roundedBox(0.16, 0.021, 0.027, 0.009, 2), m.grip, 0, deck + 0.034, z);
  printed(parent, 0.34, 0.083, legend(['FLOOR PORT'], '#A3A59B'), { y: deck + 0.029, z: z - 0.17, rx: -Math.PI / 2 });
}

// The roof's lining: pressed panels in three rows between the lamp strips, a dark gap round each.
function ceiling(parent, m, aft, fore, bays) {
  plank(parent, 2 * WALL, 0.044, fore - aft, m.deckBed, 0, ROOF + 0.038, (aft + fore) / 2);
  const depth = (fore - aft) / bays;
  for (let i = 0; i < bays; i += 1) {
    for (const [x, wide] of [[-1.01, 0.265], [0, 1.44], [1.01, 0.265]]) {
      plate(parent, wide, depth - 0.016, 0.02, m.liner, x, ROOF + 0.006, aft + (i + 0.5) * depth, 0.045, 0.014).rotation.x = Math.PI / 2;
    }
  }
}

function airlock(zone, m) {
  const fixed = hinge(zone, 0, 0, 0);
  deckPlates(fixed, m, stern, joins.dock, 4);
  sideLiner(fixed, m, stern, joins.dock, ROOF, 4);
  ceiling(fixed, m, stern, joins.dock, 4);
  bulkhead(fixed, m, stern + 0.19, threshold.half, threshold.high, 0.22, true);
  const [, height] = doorways.airlockDock.span;
  bulkhead(fixed, m, joins.dock - 0.08, doorways.airlockDock.span[0] / 2, height, 0.13, true);
  for (const side of SIDES) {
    grab(fixed, m.grip, [side * 1.05, deck + 0.77, stern + 0.295], [side * 1.05, deck + 1.51, stern + 0.295], 0.133);
    plate(fixed, 0.14, 2.65, 0.045, m.trim, side * 0.80, ROOF - 0.014, -8.73, 0.05, 0.014).rotation.x = Math.PI / 2;
    plate(fixed, 0.082, 2.55, 0.012, m.warm, side * 0.80, ROOF - 0.040, -8.73, 0.038, 0.009).rotation.x = Math.PI / 2;
  }
  storage(fixed, m);
  floorHatch(fixed, m);
  gather(fixed, zone);
  point(zone, '#F3ECE0', 3.25, 5.6, -0.51, ROOF - 0.38, stern + 0.75);
  point(zone, '#DCE8EF', 3.60, 5.5, 0.47, ROOF - 0.40, joins.dock - 0.65);
  return { liner: sternDoor(zone, m), hatch: sternControl(zone, m) };
}

// A swept ring section, ordered from its upper lip through the bore to its lower lip.
function ring(parent, m, profile) {
  // Each corner between two runs is cut to a short slope, so the light rolls round it.
  const cut = profile.flatMap((at, i) => (i === 0 || i === profile.length - 1 ? [at] : [profile[i - 1], profile[i + 1]].map((to) => {
    const run = Math.hypot(to[0] - at[0], to[1] - at[1]);
    const share = Math.min(0.006, run * 0.3) / run;
    return at.map((v, k) => v + (to[k] - v) * share);
  })));
  const geometry = smoothed(new THREE.LatheGeometry(cut.map(([r, y]) => new THREE.Vector2(r, y)), SEGMENTS), 0.8);
  const piece = new THREE.Mesh(geometry, m);
  parent.add(piece);
  return piece;
}

function roofCut(parent, m) {
  const shape = new THREE.Shape([
    new THREE.Vector2(-WALL, joins.dock - DOCK_Z),
    new THREE.Vector2(WALL, joins.dock - DOCK_Z),
    new THREE.Vector2(WALL, joins.cabin - DOCK_Z),
    new THREE.Vector2(-WALL, joins.cabin - DOCK_Z),
  ]);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.82, 0, TAU, true);
  shape.holes.push(hole);
  const cut = new THREE.Mesh(new THREE.ShapeGeometry(shape, 64), m.liner);
  cut.rotation.x = Math.PI / 2;
  cut.position.y = DOCK_ROOF;
  parent.add(cut);
}

function caution(pen, w, h) {
  pen.fillStyle = '#C7A45F';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#343534';
  for (let i = 0; i < w; i += 9) pen.fillRect(i, 0, 4, h);
}

function roundel(pen, w, h) {
  pen.fillStyle = '#243D58';
  pen.fillRect(0, 0, w, h * 0.58);
  stencil(pen, 'NASA', w / 2, h * 0.29, h * 0.37, '#ECEDE6', 'center', w * 0.85);
  pen.fillStyle = '#D5D6C9';
  pen.fillRect(0, h * 0.61, w, h * 0.39);
  pen.fillStyle = '#9D453A';
  for (let i = 0; i < 7; i += 1) pen.fillRect(0, h * (0.61 + i * 0.06), w, h * 0.03);
  pen.fillStyle = '#344967';
  pen.fillRect(0, h * 0.61, w * 0.43, h * 0.22);
}

function leafFinish() {
  const map = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#EEECE5';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 190; i += 1) {
      pen.fillStyle = i % 4 === 0 ? 'rgba(70, 74, 70, 0.12)' : 'rgba(255, 255, 250, 0.23)';
      pen.fillRect((i * 103 + 53) % w, (i * 67 + 19) % h, 3 + (i * 31) % 23, 1);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

function irisLeaves(parent, m) {
  const iris = hinge(parent, 0, IRIS_Y, 0);
  iris.name = 'ranger-docking-iris';
  const leaves = [];
  const pitch = TAU / 12;
  const pivot = BORE - 0.038;
  const polar = (r, a) => new THREE.Vector2(r * Math.cos(a) - pivot, r * Math.sin(a));

  for (let i = 0; i < 12; i += 1) {
    const azimuth = turned(iris, 0, 0, 0, -pitch * i);
    const leaf = hinge(azimuth, pivot, 0, 0);
    const outline = new THREE.Shape([
      polar(0.133, -pitch * 0.48), polar(BORE + 0.035, -pitch * 0.49),
      polar(BORE + 0.041, 0), polar(BORE + 0.035, pitch * 0.49), polar(0.133, pitch * 0.48),
    ]);
    const skin = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, {
      depth: 0.025, bevelEnabled: true, bevelSegments: 1, bevelSize: 0.004, bevelThickness: 0.004,
    }), i % 3 === 1 ? m.leafShade : m.leaf);
    skin.rotation.x = Math.PI / 2;
    leaf.add(skin);
    const [a, b] = [polar(0.145, pitch * 0.45), polar(BORE - 0.02, pitch * 0.45)];
    bar(leaf, [a.x, -0.031, a.y], [b.x, -0.039, b.y], 0.022, m.steelEdge);
    for (const [r, a] of [[0.173, pitch * 0.31], [0.50, pitch * 0.42], [0.69, pitch * 0.43]]) {
      const spot = polar(r, a);
      cyl(leaf, 0.009, 0.010, 0.005, m.steelEdge, spot.x, -0.034, spot.y, 6, false);
    }
    const edge = polar(0.15, 0);
    const inner = plank(leaf, 0.043, 0.022, 0.074, m.trim, edge.x, -0.039, edge.y);
    inner.rotation.y = 0.11;
    if (i === 2) printed(leaf, 0.196, 0.106, roundel, { x: 0.51 - pivot, y: -0.030, rx: Math.PI / 2, rz: -Math.PI / 2 });
    if (i === 5 || i === 9) printed(leaf, 0.132, 0.027, caution, { x: 0.61 - pivot, y: -0.031, rx: Math.PI / 2 });
    compact(leaf);
    leaves.push(leaf);
  }
  return leaves;
}

function windowLid(parent, m) {
  const radius = BORE + 0.01;
  return SIDES.map((side) => {
    const edge = side * (radius + 0.035);
    const pivot = hinge(parent, edge, MATE_Y - 0.025, 0);
    pivot.name = `ranger-docking-inner-lid-${side < 0 ? 'port' : 'starboard'}`;
    const fixed = hinge(pivot, -edge, 0, 0);
    const shape = new THREE.Shape();
    const start = -side * Math.PI / 2;
    shape.absarc(0, 0, radius, start, start + Math.PI, false);
    shape.closePath();
    const x = side * 0.37;
    shape.holes.push(new THREE.Path([
      new THREE.Vector2(x - 0.11, -0.245), new THREE.Vector2(x - 0.11, 0.245),
      new THREE.Vector2(x + 0.11, 0.245), new THREE.Vector2(x + 0.11, -0.245),
    ]));
    const skin = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
      depth: 0.024, bevelEnabled: false, curveSegments: 32,
    }), m.liner);
    skin.rotation.x = Math.PI / 2;
    fixed.add(skin);
    plank(fixed, 0.012, 0.018, 1.46, m.rubber, side * 0.006, -0.038, 0);
    for (const edge of SIDES) {
      plank(fixed, 0.029, 0.035, 0.54, m.steelEdge, x + edge * 0.12, -0.027, 0);
      plank(fixed, 0.216, 0.035, 0.031, m.steelEdge, x, -0.027, edge * 0.255);
    }
    plank(fixed, 0.18, 0.009, 0.455, m.cool, x, 0.009, 0);
    for (const z of [-0.11, 0.11]) plank(fixed, 0.049, 0.043, 0.055, m.trim, side * 0.15, -0.042, z);
    plank(fixed, 0.045, 0.031, 0.235, m.steelEdge, side * 0.15, -0.070, 0);
    compact(fixed);
    return pivot;
  });
}

// The off-axis crank has its own clutch. The control can try to turn it against the interlock.
function crank(parent, m) {
  const base = hinge(parent, -0.393, IRIS_Y - 0.032, 0.338);
  const pivot = hinge(base, 0, -0.042, 0);
  cyl(pivot, 0.063, 0.055, 0.046, m.trim, 0, 0, 0, 28, false);
  cyl(pivot, 0.041, 0.038, 0.065, m.grip, 0, -0.026, 0, 24, false);
  const arm = fitted(pivot, roundedBox(0.206, 0.032, 0.041, 0.013, 2), m.grip, 0.089, -0.050, 0);
  arm.rotation.z = -0.13;
  cyl(pivot, 0.033, 0.030, 0.074, m.trim, 0.191, -0.088, 0, 24, false);
  puck(pivot, 0.028, 0.008, m.grip, 0.191, -0.127, 0, 24).rotation.x = Math.PI;
  compact(pivot);
  return { base, pivot };
}

function guideRails(parent, m) {
  const rails = hinge(parent, 0, IRIS_Y - 0.068, 0);
  const radius = 0.59;
  const sweep = TAU * 0.17;
  const curve = new THREE.TorusGeometry(radius, 0.012, 10, 28, sweep).rotateX(Math.PI / 2);
  for (const start of [0.39, Math.PI + 0.39]) {
    const grip = new THREE.Mesh(curve, m.grip);
    grip.rotation.y = -start;
    rails.add(grip);
    for (const a of [start, start + sweep]) {
      const mount = plank(rails, 0.056, 0.053, 0.033, m.trim, radius * Math.cos(a), 0.026, radius * Math.sin(a));
      mount.rotation.y = -a;
    }
  }
  compact(rails);
  return rails;
}

function throat(zone, fixed, m) {
  const tube = hinge(fixed, DOCK_X, 0, DOCK_Z);
  roofCut(tube, m);
  ring(tube, m.console, [[0.89, DOCK_ROOF + 0.025], [0.810, DOCK_ROOF + 0.025],
    [0.784, MOUTH + 0.025], [0.835, MOUTH], [0.87, MOUTH + 0.025], [0.89, DOCK_ROOF + 0.025]]);
  ring(tube, m.deckBed, [[0.80, MATE_Y], [0.744, MATE_Y], [0.747, 3.075], [0.772, 2.94],
    [0.787, 2.78], [0.815, DOCK_ROOF - 0.02]]);
  ring(tube, m.rubber, [[0.79, 2.928], [0.743, 2.916], [0.738, 2.884], [0.771, 2.870], [0.790, 2.870]]);
  ring(tube, m.console, [[0.822, 2.800], [0.760, 2.780], [0.756, 2.741], [0.810, 2.731], [0.833, 2.753]]);
  ring(tube, m.steelEdge, [[0.769, IRIS_Y + 0.033], [0.725, IRIS_Y + 0.033],
    [0.722, IRIS_Y - 0.029], [0.746, IRIS_Y - 0.047], [0.780, IRIS_Y - 0.047]]);
  for (let i = 0; i < 30; i += 1) {
    const a = i * TAU / 30;
    const mount = turned(tube, Math.sin(a) * 0.79, 2.814, Math.cos(a) * 0.79, a);
    plank(mount, 0.018, 0.10, 0.034, m.console, 0, 0, 0);
    if (i % 2 === 0) cyl(mount, 0.010, 0.012, 0.007, m.steelEdge, 0, 0.152, -0.025, 6, false);
  }
  for (const a of [-1.30, 1.68, 3.10]) {
    const mount = turned(tube, Math.sin(a) * 0.77, 2.928, Math.cos(a) * 0.77, a);
    plate(mount, 0.26, 0.095, 0.048, m.steelEdge, 0, 0, 0, 0.03, 0.012).rotation.y = Math.PI;
    plate(mount, 0.225, 0.052, 0.020, m.warm, 0, 0, -0.032, 0.025, 0.012).rotation.y = Math.PI;
  }

  const moving = hinge(zone, DOCK_X, 0, DOCK_Z);
  const lids = windowLid(moving, m);
  const leaves = irisLeaves(moving, m);
  const shutter = cyl(moving, 0.139, 0.138, 0.012, m.rubber, 0, IRIS_Y + 0.036, 0, 48, false);
  const hub = ring(moving, m.trim, [[0.145, IRIS_Y + 0.030], [0.117, IRIS_Y + 0.030],
    [0.116, IRIS_Y + 0.016], [0.158, IRIS_Y + 0.016]]);
  const view = new THREE.Mesh(new THREE.CircleGeometry(BORE - 0.03, 64), m.paneDark);
  view.name = 'ranger-mated-passage-view';
  view.rotation.x = Math.PI / 2;
  view.position.y = MATE_Y + 0.10;
  view.visible = false;
  view.userData.outside = 'window';
  moving.add(view);
  return { lids, leaves, shutter, hub, view, rails: guideRails(moving, m), crank: crank(moving, m) };
}

function dockPanel(parent, m) {
  const [, , z] = areas.dock.anchors.control.at;
  const panel = turned(parent, -WALL + 0.04, deck + 1.27, z, Math.PI / 2);
  const face = hinge(panel, 0, 0, 0);
  plate(face, 0.61, 0.67, 0.047, m.console, 0, 0, 0, 0.04, 0.014);
  plate(face, 0.475, 0.213, 0.012, m.rubber, 0, 0.088, 0.028, 0.022, 0.008);
  plate(face, 0.094, 0.058, 0.014, m.rubber, 0.12, -0.157, 0.027, 0.016, 0.007);
  screws(face, m, 0.61, 0.67, 0, 0, 0.0245, 0.028);
  compact(face);
  lettered(panel, 0.565, 0.626, (pen, w, h) => {
    stencil(pen, 'DOCK HATCH', w / 2, h * 0.10, h * 0.071, '#F1EEE0', 'center', w * 0.84);
    stencil(pen, 'LOCKOUT', w * 0.71, h * 0.65, h * 0.055, '#F1EEE0', 'center', w * 0.35);
    stencil(pen, 'MANUAL', w * 0.29, h * 0.65, h * 0.055, '#F1EEE0', 'center', w * 0.35);
    stencil(pen, 'PULL / RELEASE', w / 2, h * 0.92, h * 0.059, '#E4DECB', 'center', w * 0.81);
  }, { z: 0.0245 });
  const screen = (lines, color) => sign(panel, 0.43, 0.169, (pen, w, h) => {
    pen.fillStyle = '#192420';
    pen.fillRect(0, 0, w, h);
    lines.forEach((line, i) => stencil(pen, line, w * 0.5, h * (i ? 0.71 : 0.31), h * 0.23,
      color, 'center', w * 0.90));
  }, { y: 0.089, z: 0.0348, ppm: 550, fog: false });
  const displays = {
    sealed: screen(['DOCK HATCH', 'SEALED'], '#A9C7AD'),
    lockout: screen(['IMPERFECT CONTACT', 'HATCH LOCKOUT'], '#FF927A'),
    none: screen(['NO DOCKING', 'TARGET'], '#FFBD6D'),
    capture: screen(['DOCKING CONTACT', 'CHECKING SEAL'], '#D8BD7C'),
    open: screen(['HARD CAPTURE', 'IRIS OPEN'], '#9BE6B1'),
  };
  for (const [key, display] of Object.entries(displays)) display.visible = key === 'sealed';
  const lamp = plate(panel, 0.064, 0.029, 0.011, m.red, 0.12, -0.157, 0.039, 0.014, 0.006);
  const handle = lever(panel, m, 'ranger-airlock-lever', -0.18, -0.17, 0.035, m.handle, 0.16);
  return { displays, lamp, handle };
}

function dock(zone, m) {
  const fixed = hinge(zone, 0, 0, 0);
  deckPlates(fixed, m, joins.dock, joins.cabin, 2);
  sideLiner(fixed, m, joins.dock, joins.cabin, DOCK_ROOF, 2);
  bulkhead(fixed, m, joins.cabin, doorways.dockCabin.span[0] / 2, doorways.dockCabin.span[1], 0.20);
  for (const side of SIDES) {
    const rail = turned(fixed, side * 1.113, 0, DOCK_Z, -side * Math.PI / 2);
    plate(rail, 0.84, DOCK_ROOF - collar.inner, 0.046, m.dado, 0, (DOCK_ROOF + collar.inner) / 2, 0.02, 0.045, 0.014);
    for (const y of [1.99, 2.26, 2.48]) grab(rail, m.grip, [-0.30, y, 0.043], [0.30, y, 0.043], 0.045, 0.021);
  }
  const mechanism = throat(zone, fixed, m);
  gather(fixed, zone);
  point(zone, '#F1E4D4', 0.95, 2.2, 0.67, 2.91, DOCK_Z + 0.15);
  point(zone, '#C0D3E4', 1.30, 2.8, -0.62, 2.65, DOCK_Z - 0.28);
  return { ...mechanism, console: dockPanel(zone, m) };
}

// A lamp's diffuser: brightest down its middle, falling off to the housing.
function diffuser() {
  return canvasTex(64, 16, (pen, w, h) => {
    const glow = pen.createLinearGradient(0, 0, w, 0);
    for (const [at, tone] of [[0, '#A89F86'], [0.2, '#D8CEB2'], [0.5, '#F4ECD4'], [0.8, '#D8CEB2'], [1, '#A89F86']]) glow.addColorStop(at, tone);
    pen.fillStyle = glow;
    pen.fillRect(0, 0, w, h);
  });
}

export function build({ zones }) {
  const m = { ...mats(), ...wedgeMaterials() };
  const metal = leafFinish();
  Object.assign(m, {
    floor: grating(),
    deckBed: std('#333839', { rough: 0.87 }),
    deckPath: grained(std('#5C615F', { rough: 0.72, metal: 0.25 }), 'plate', 0.6, [1, 1.8, 1.3]),
    dado: grained(std('#343739', { rough: 0.74 }), 'leather', 0.34, [0.6, 3, 1.2]),
    door: std('#818782', { rough: 0.62 }),
    label: std('#E2E4E2', { rough: 0.82 }),
    hatch: grained(std('#92948C', { rough: 0.66, metal: 0.2 }), 'plate', 0.5, [0.8, 1.4, 1.2]),
    visor: grained(std('#2A3840', { rough: 0.12, metal: 0.6 }), null, 1, [1, 1, 1], { grime: 0.08, relief: 0, mirror: 0.9 }),
    liner: std('#92948C', { rough: 0.83 }),
    pad: std('#BEBEB1', { rough: 0.85, flat: false }),
    steelEdge: grained(std('#ADB0A8', { rough: 0.49, metal: 0.27 }), 'metal', 0.35, [0.8, 1.8, 1.2], { mirror: 0.25 }),
    grip: grained(std('#B4B8B4', { rough: 0.34, metal: 0.62 }), 'metal', 0.3, [0.6, 1.2, 1.2], { mirror: 0.6 }),
    trim: grained(std('#B5ADA0', { rough: 0.6, metal: 0.18 }), 'plastic', 0.45, [1, 2.6, 1.4]),
    leaf: Object.assign(std('#AAB1AB', { rough: 0.49, metal: 0.32 }), { map: metal }),
    leafShade: Object.assign(std('#929994', { rough: 0.58, metal: 0.32 }), { map: metal }),
    paneDark: Object.assign(std('#3B494B', { rough: 0.23, metal: 0.49, flat: false }), { envMap: m.sheen }),
    bottle: std('#617969', { rough: 0.61, metal: 0.14 }),
    green: lit('#79D7A8'),
    amber: lit('#D7A368'),
    red: lit('#D85D4B'),
    warm: Object.assign(lit('#FFFFFF'), { map: diffuser() }),
    cool: lit('#D9E7E8'),
  });
  const own = { ...airlock(zones.airlock, m), docking: dock(zones.dock, m), ajar: 0, pull: 0, tried: 0, flash: null, berth: true, contact: null, m };
  doors(0, own);
  return own;
}

function poseHatch(own) {
  own.hatch.handle.rotation.z = -(70 * Math.PI / 180) * Math.max(between(own.ajar, 0.10, 0.70), own.pull);
  own.hatch.lamp.material = own.ajar > 0.001 ? own.m.red : own.m.green;
}

export function doors(ajar, own) {
  if (!own) return;
  own.ajar = ajar;
  own.liner.rotation.y = -1.96 * between(ajar, 0.10, 0.70);
  poseHatch(own);
}

const pull = (p) => between(p, 0, 0.46) * (1 - between(p, 0.54, 1));

export const controls = [
  {
    id: 'ranger-hatch', part: 'ranger-hatch-lever', kind: 'lever', act: 'doors',
    label: 'Hatch: open or shut',
    seconds: 1,
    move(p, own) {
      if (!own) return;
      own.pull = pull(p);
      poseHatch(own);
    },
  },
  {
    id: 'ranger-airlock', part: 'ranger-airlock-lever', kind: 'lever',
    label: 'Airlock control: dock hatch',
    seconds: 1.2,
    tip(own) {
      if (own?.contact === 'open') return 'Airlock control: hard capture, iris open';
      if (own?.contact === 'seal' || own?.contact === 'approach') return 'Airlock control: checking seal';
      if (own?.berth === false) return 'Airlock control: no docking target';
      return own?.tried ? 'Airlock control: hatch lockout' : 'Airlock control: dock hatch';
    },
    move(p, own, state = { count: 1 }) {
      if (!own) return;
      own.docking.console.handle.rotation.z = -1.25 * pull(p);
      const count = state.count;
      if (own.tried !== count) {
        own.tried = count;
        own.flash = 'start';
      }
      own.docking.crank.pivot.rotation.y = Math.PI / 2 * (count - 1 + between(p, 0.20, 0.70));
    },
  },
];

export function idle(t, own, drive = {}) {
  if (!own) return;
  const contact = drive.dockContact;
  const docking = own.docking;
  const sealed = contact?.state === 'open' && contact.gap === 0;
  const opening = sealed && Number.isFinite(contact.iris) ? THREE.MathUtils.clamp(contact.iris, 0, 1) : 0;
  const clear = opening === 1;
  docking.view.visible = clear;
  own.contact = contact?.state === 'open' && !clear ? (sealed ? 'seal' : null) : contact?.state ?? null;
  own.berth = (drive.phase ?? 'docked') === 'docked' && (drive.outside ?? 'hangar') === 'hangar';
  for (const lid of docking.lids) lid.rotation.z = Math.sign(lid.position.x) * opening * Math.PI / 2;
  for (const leaf of docking.leaves) {
    leaf.rotation.y = opening * 1.60;
    leaf.position.x = BORE - 0.038 + 0.12 * opening;
  }
  docking.shutter.position.x = 0.90 * opening;
  docking.hub.position.x = docking.shutter.position.x;
  const railRadius = 1 + 0.37 * opening;
  docking.rails.scale.set(railRadius, 1, railRadius);
  docking.crank.base.rotation.y = 0.60 * opening;
  docking.crank.base.position.y = IRIS_Y - 0.032 + 0.16 * opening;
  docking.crank.base.position.x = -0.393 - 0.27 * opening;
  docking.crank.base.position.z = 0.338 + 0.20 * opening;

  if (own.flash === 'start') own.flash = t;
  const since = own.flash === null ? Infinity : t - own.flash;
  const warning = since >= 0 && since < LOCKOUT_FLASH;
  const blink = Math.floor(since * 4) % 2 === 0;
  if (since >= LOCKOUT_FLASH) own.flash = null;
  const capture = own.contact === 'seal' || own.contact === 'approach';
  let display = 'sealed';
  if (clear) display = 'open';
  else if (capture) display = 'capture';
  else if (warning && !blink) display = null;
  else if (warning) display = own.berth ? 'lockout' : 'none';
  for (const [key, screen] of Object.entries(docking.console.displays)) screen.visible = key === display;
  docking.console.lamp.material = clear ? own.m.green : capture ? own.m.amber : own.berth ? own.m.red : own.m.trim;
}
