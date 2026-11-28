// The stern entrance, its pressure compartment, and the docking throat above the next bay.
import { THREE, ball, box, canvasTex, cyl, sign, std } from '../../../storyboard/rig.js';
import { between, hinge } from '../stock.js';
import { LAYOUT } from './plan.js';
import { bar, compact, gather, lit, lockerDoor, mats, plateOn, roundedJamb, stencil, wedgeMaterials } from './kit.js';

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
const SEGMENTS = 40;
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

function legend(words, tone = '#7F8585', ink = '#171C1E') {
  return (pen, w, h) => {
    plateOn(pen, 0, 0, w, h, tone, Math.max(1, h * 0.05));
    words.forEach((line, i) => stencil(pen, line, w / 2, h * (i + 0.5) / words.length,
      h * 0.61 / words.length, ink, 'center', w * 0.86));
  };
}

function ventFace(pen, w, h) {
  plateOn(pen, 0, 0, w, h, '#4A5051', 2);
  for (let row = 0; row < 6; row += 1) {
    const y = h * (0.19 + 0.11 * row);
    pen.fillStyle = '#202628';
    pen.fillRect(w * 0.12, y, w * 0.76, h * 0.045);
    pen.fillStyle = '#72797A';
    pen.fillRect(w * 0.12, y + h * 0.045, w * 0.76, h * 0.018);
  }
}

function grating() {
  const map = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#C3C6C3';
    pen.fillRect(0, 0, w, h);
    for (let row = 0; row < 16; row += 1) {
      for (let col = 0; col < 16; col += 1) {
        const x = col * 16 + 3 + (row % 2) * 3;
        const y = row * 16 + 4;
        pen.fillStyle = '#EBE9DD';
        pen.fillRect(x - 1, y - 1, 10, 9);
        pen.fillStyle = '#3B4140';
        pen.fillRect(x, y, 8, 6);
      }
    }
  });
  return Object.assign(std('#606768', { rough: 0.93 }), { map });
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
      plank(parent, 0.028, 0.77, depth - 0.024, m.liner, side * (WALL - 0.014), roof - 0.49, z);
      plank(parent, 0.029, 0.037, depth - 0.026, m.console, side * (WALL - 0.014), roof - 0.88, z);
    }
  }
}

function bulkhead(parent, m, z, half, height, depth, isStern = false) {
  const outer = WALL + 0.07;
  const width = outer - half;
  const jamb = roundedJamb(parent, half * 2, height, isStern ? 0.09 : 0.12, depth, isStern ? m.steelEdge : m.pad);
  jamb.position.set(0, deck, z - depth / 2);
  const seal = roundedJamb(parent, half * 2, height, 0.025, 0.032, m.rubber);
  seal.position.set(0, deck, z + (depth - 0.032) / 2 + 0.002);
  const roof = isStern ? ROOF : deck + areas.cabin.headroom;
  for (const side of SIDES) {
    plank(parent, width, roof - deck, depth - 0.014, m.deckBed, side * (half + width / 2), (roof + deck) / 2, z);
  }
  plank(parent, 2 * half, roof - deck - height, depth - 0.014, m.deckBed, 0, (roof + deck + height) / 2, z);
  plank(parent, half * 2, 0.045, depth + 0.045, m.steelEdge, 0, deck - 0.021, z);
}

function cylinderBetween(parent, m, a, b, r) {
  const direction = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a));
  const [x, y, z] = a.map((axis, i) => (axis + b[i]) / 2);
  const tube = cyl(parent, r, r, direction.length(), m, x, y, z, 8, false);
  tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
}

function grab(parent, m, from, to, depth = 0.06) {
  const a = [from[0], from[1], from[2] + depth];
  const b = [to[0], to[1], to[2] + depth];
  cylinderBetween(parent, m, from, a, 0.022);
  cylinderBetween(parent, m, a, b, 0.025);
  cylinderBetween(parent, m, b, to, 0.022);
}

// The inward leaf follows the exterior slab's outward swing. Its padded face and the jamb
// remain visible from the deck when looking through the opening.
function sternDoor(parent, m) {
  const { half, high } = threshold;
  const liner = hinge(parent, half, deck, stern - 0.065);
  liner.name = 'ranger-stern-liner';
  plank(liner, 2 * half - 0.04, high - 0.038, 0.043, m.rubber, -half, high / 2, 0.126);
  plank(liner, 2 * half - 0.072, high - 0.074, 0.042, m.ceramic, -half, high / 2, 0.149);
  for (const height of [0.37, 1.03, 1.62]) {
    plank(liner, 2 * half - 0.16, 0.38, 0.026, m.liner, -half, height, 0.176);
  }
  for (const side of SIDES) {
    plank(liner, 0.035, 1.74, 0.028, m.steelEdge, -half + side * 0.78, 1, 0.18);
  }
  grab(liner, m.steelEdge, [-1.53, 0.89, 0.19], [-1.53, 1.23, 0.19]);
  printed(liner, 0.43, 0.115, legend(['RF-31D', 'STERN ACCESS'], '#C2C2B8'), { x: -half, y: 1.62, z: 0.191 });
  compact(liner);
  return liner;
}

function lever(parent, m, id, x, y, z, handle, length) {
  const base = hinge(parent, x, y, z);
  base.name = id;
  plank(base, 0.115, 0.15, 0.035, m.deckBed, 0, 0, 0);
  const pivot = hinge(base, 0, 0, 0.035);
  cyl(pivot, 0.036, 0.039, 0.04, m.steelEdge, 0, 0, 0, 12, false).rotation.x = Math.PI / 2;
  plank(pivot, length, 0.024, 0.022, m.steelEdge, length / 2, 0, 0.024);
  cyl(pivot, 0.026, 0.026, 0.091, handle, length, 0, 0.033, 12, false).rotation.x = Math.PI / 2;
  compact(pivot);
  return pivot;
}

function sternControl(parent, m) {
  const [, , z] = areas.airlock.anchors.hatch.at;
  const panel = turned(parent, -WALL + 0.038, deck + 1.27, z + 0.19, Math.PI / 2);
  plank(panel, 0.39, 0.42, 0.05, m.console, 0, 0, 0);
  printed(panel, 0.32, 0.11, legend(['HATCH', 'LOCK / OPEN'], '#B4B3A8'), { y: 0.12, z: 0.026 });
  plank(panel, 0.078, 0.045, 0.012, m.rubber, 0.095, -0.005, 0.031);
  const lamp = plank(panel, 0.058, 0.024, 0.011, m.green, 0.095, -0.005, 0.04);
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
      plank(casework, 1.42, 1.51, 0.068, m.console, 0, 0.966, 0.185);
      printed(casework, 1.4, 1.48, (pen, w, h) => {
        lockerDoor(pen, w * 0.008, h * 0.004, w * 0.49, h * 0.996, 'EVA', '#818782');
        lockerDoor(pen, w * 0.51, h * 0.004, w * 0.992, h * 0.996, 'RESCUE', '#818782');
      }, { y: 0.966, z: 0.221 });
      for (const x of [-0.15, 0.55]) grab(casework, m.steelEdge, [x, 0.79, 0.222], [x, 0.98, 0.222], 0.019);
    } else {
      plank(casework, 1.35, 0.18, 0.055, m.trim, 0, 1.64, 0.196);
      printed(casework, 1.30, 0.15, legend(['EVA / SAFETY EQUIPMENT'], '#A7A89D'), { y: 1.64, z: 0.225 });
      const helmet = ball(casework, 0.146, m.ceramic, -0.42, 1.07, 0.12, 14, 8, false);
      helmet.scale.set(1, 1.06, 0.76);
      const visor = ball(casework, 0.11, m.paneDark, -0.42, 1.08, 0.181, 12, 7, false);
      visor.scale.set(1, 0.76, 0.54);
      for (const x of [0.11, 0.30]) {
        cyl(casework, 0.069, 0.069, 0.40, m.bottle, x, 1.125, 0.127, 10, false);
        cyl(casework, 0.031, 0.047, 0.065, m.steelEdge, x, 1.355, 0.127, 8, false);
      }
      plank(casework, 0.39, 0.062, 0.051, m.trim, 0.20, 1.10, 0.197);
      for (const x of [-0.36, 0.35]) {
        plank(casework, 0.60, 0.41, 0.151, m.console, x, 0.474, 0.143);
        printed(casework, 0.58, 0.39, ventFace, { x, y: 0.474, z: 0.22 });
      }
    }
  }
}

function floorHatch(parent, m) {
  const [, , z] = areas.airlock.anchors.floorHatch.at;
  cyl(parent, 0.405, 0.405, 0.026, m.rubber, 0, deck + 0.001, z, 32, false);
  cyl(parent, 0.373, 0.391, 0.015, m.steelEdge, 0, deck + 0.017, z, 32, false);
  cyl(parent, 0.344, 0.344, 0.006, m.liner, 0, deck + 0.025, z, 32, false);
  for (let i = 0; i < 12; i += 1) {
    const a = i * TAU / 12;
    cyl(parent, 0.011, 0.012, 0.008, m.trim, 0.365 * Math.cos(a), deck + 0.027, z + 0.365 * Math.sin(a), 6, false);
  }
  plank(parent, 0.28, 0.013, 0.115, m.trim, 0, deck + 0.026, z);
  plank(parent, 0.16, 0.021, 0.027, m.steelEdge, 0, deck + 0.034, z);
  printed(parent, 0.34, 0.083, legend(['FLOOR PORT'], '#A3A59B'), { y: deck + 0.029, z: z - 0.17, rx: -Math.PI / 2 });
}

function airlock(zone, m) {
  const fixed = hinge(zone, 0, 0, 0);
  deckPlates(fixed, m, stern, joins.dock, 4);
  sideLiner(fixed, m, stern, joins.dock, ROOF, 4);
  plank(fixed, 2 * WALL, 0.06, joins.dock - stern, m.liner, 0, ROOF + 0.03, (stern + joins.dock) / 2);
  bulkhead(fixed, m, stern + 0.19, threshold.half, threshold.high, 0.22, true);
  const [, height] = doorways.airlockDock.span;
  bulkhead(fixed, m, joins.dock - 0.08, doorways.airlockDock.span[0] / 2, height, 0.13, true);
  for (const side of SIDES) {
    grab(fixed, m.steelEdge, [side * 1.05, deck + 0.77, stern + 0.36], [side * 1.05, deck + 1.51, stern + 0.36], 0.068);
    plank(fixed, 0.14, 0.033, 2.65, m.trim, side * 0.80, ROOF - 0.02, -8.73);
    plank(fixed, 0.075, 0.01, 2.55, m.warm, side * 0.80, ROOF - 0.039, -8.73);
  }
  storage(fixed, m);
  floorHatch(fixed, m);
  gather(fixed, zone);
  point(zone, '#F3ECE0', 3.25, 5.6, -0.51, ROOF - 0.18, stern + 0.75);
  point(zone, '#DCE8EF', 3.60, 5.5, 0.47, ROOF - 0.20, joins.dock - 0.65);
  return { liner: sternDoor(zone, m), hatch: sternControl(zone, m) };
}

// A swept ring section, ordered from its upper lip through the bore to its lower lip.
function ring(parent, m, profile) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), SEGMENTS);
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
  const cut = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), m.liner);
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
      depth: 0.024, bevelEnabled: false, curveSegments: 12,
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
  cyl(pivot, 0.063, 0.055, 0.046, m.trim, 0, 0, 0, 16, false);
  cyl(pivot, 0.041, 0.038, 0.065, m.steelEdge, 0, -0.026, 0, 12, false);
  const arm = plank(pivot, 0.206, 0.032, 0.041, m.steelEdge, 0.089, -0.050, 0);
  arm.rotation.z = -0.13;
  cyl(pivot, 0.033, 0.030, 0.074, m.trim, 0.191, -0.088, 0, 12, false);
  cyl(pivot, 0.028, 0.028, 0.008, m.steelEdge, 0.191, -0.127, 0, 12, false);
  compact(pivot);
  return { base, pivot };
}

function guideRails(parent, m) {
  const rails = hinge(parent, 0, IRIS_Y - 0.068, 0);
  const radius = 0.59;
  const sweep = TAU * 0.17;
  const curve = new THREE.TorusGeometry(radius, 0.012, 5, 12, sweep).rotateX(Math.PI / 2);
  for (const start of [0.39, Math.PI + 0.39]) {
    const grip = new THREE.Mesh(curve, m.steelEdge);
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
    plank(mount, 0.26, 0.095, 0.048, m.steelEdge, 0, 0, 0);
    plank(mount, 0.225, 0.052, 0.020, m.warm, 0, 0, -0.032);
  }

  const moving = hinge(zone, DOCK_X, 0, DOCK_Z);
  const lids = windowLid(moving, m);
  const leaves = irisLeaves(moving, m);
  const shutter = cyl(moving, 0.139, 0.138, 0.012, m.rubber, 0, IRIS_Y + 0.036, 0, 24, false);
  const hub = ring(moving, m.trim, [[0.145, IRIS_Y + 0.030], [0.117, IRIS_Y + 0.030],
    [0.116, IRIS_Y + 0.016], [0.158, IRIS_Y + 0.016]]);
  const view = new THREE.Mesh(new THREE.CircleGeometry(BORE - 0.03, 24), m.paneDark);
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
  plank(panel, 0.61, 0.67, 0.047, m.console, 0, 0, 0);
  printed(panel, 0.565, 0.626, (pen, w, h) => {
    plateOn(pen, 0, 0, w, h, '#686E6D', 3);
    stencil(pen, 'DOCK HATCH', w / 2, h * 0.10, h * 0.071, '#F1EEE0', 'center', w * 0.84);
    plateOn(pen, w * 0.08, h * 0.19, w * 0.92, h * 0.53, '#222C29', 2);
    stencil(pen, 'LOCKOUT', w * 0.71, h * 0.65, h * 0.055, '#F1EEE0', 'center', w * 0.35);
    stencil(pen, 'MANUAL', w * 0.29, h * 0.65, h * 0.055, '#F1EEE0', 'center', w * 0.35);
    stencil(pen, 'PULL / RELEASE', w / 2, h * 0.92, h * 0.059, '#E4DECB', 'center', w * 0.81);
  }, { z: 0.024 });
  const screen = (lines, color) => sign(panel, 0.43, 0.169, (pen, w, h) => {
    pen.fillStyle = '#192420';
    pen.fillRect(0, 0, w, h);
    lines.forEach((line, i) => stencil(pen, line, w * 0.5, h * (i ? 0.71 : 0.31), h * 0.23,
      color, 'center', w * 0.90));
  }, { y: 0.089, z: 0.026, ppm: 550, fog: false });
  const displays = {
    sealed: screen(['DOCK HATCH', 'SEALED'], '#A9C7AD'),
    lockout: screen(['IMPERFECT CONTACT', 'HATCH LOCKOUT'], '#FF927A'),
    none: screen(['NO DOCKING', 'TARGET'], '#FFBD6D'),
    capture: screen(['DOCKING CONTACT', 'CHECKING SEAL'], '#D8BD7C'),
    open: screen(['HARD CAPTURE', 'IRIS OPEN'], '#9BE6B1'),
  };
  for (const [key, display] of Object.entries(displays)) display.visible = key === 'sealed';
  plank(panel, 0.084, 0.050, 0.016, m.rubber, 0.12, -0.157, 0.027);
  const lamp = plank(panel, 0.064, 0.029, 0.011, m.red, 0.12, -0.157, 0.039);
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
    plank(rail, 0.84, DOCK_ROOF - collar.inner, 0.046, m.deckBed, 0, (DOCK_ROOF + collar.inner) / 2, 0.02);
    for (const y of [1.99, 2.26, 2.48]) grab(rail, m.steelEdge, [-0.30, y, 0.048], [0.30, y, 0.048], 0.037);
  }
  const mechanism = throat(zone, fixed, m);
  gather(fixed, zone);
  point(zone, '#F1E4D4', 0.65, 1.8, 0.67, 2.91, DOCK_Z + 0.15);
  point(zone, '#C0D3E4', 0.90, 2.4, -0.62, 2.65, DOCK_Z - 0.28);
  return { ...mechanism, console: dockPanel(zone, m) };
}

export function build({ zones }) {
  const m = { ...mats(), ...wedgeMaterials() };
  const metal = leafFinish();
  Object.assign(m, {
    floor: grating(),
    deckBed: std('#333839', { rough: 0.87 }),
    deckPath: std('#5C615F', { rough: 0.92 }),
    liner: std('#92948C', { rough: 0.83 }),
    pad: std('#BEBEB1', { rough: 0.85, flat: false }),
    steelEdge: std('#ADB0A8', { rough: 0.49, metal: 0.27 }),
    leaf: Object.assign(std('#AAB1AB', { rough: 0.49, metal: 0.32 }), { map: metal }),
    leafShade: Object.assign(std('#929994', { rough: 0.58, metal: 0.32 }), { map: metal }),
    paneDark: Object.assign(std('#3B494B', { rough: 0.23, metal: 0.49, flat: false }), { envMap: m.sheen }),
    bottle: std('#617969', { rough: 0.61, metal: 0.14 }),
    green: lit('#79D7A8'),
    amber: lit('#D7A368'),
    red: lit('#D85D4B'),
    warm: lit('#E1D8BD'),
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
