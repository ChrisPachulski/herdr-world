// Duck Dodgers' aft passage, Port Bay and cargo vestibule (frames 18, 38 and 39).
// The deck plan owns the walkable joins. The crate bay behind the cargo glass is scenery.
import { THREE, canvasTex, mix } from '../../../storyboard/rig.js';
import { PIECES, DOORWAYS as WAYS, PASSAGE, PORTBAY, CARGO, CORE, TRANSPORTER, BRIDGE, BRIEFING, BRIEF_DOOR } from './plan.js';
import { PAL, HAND, TAU, cel, lit, hand, hash } from './kit.js';

export const { AREAS, DOORWAYS } = PIECES.decks;

const GAP = 0.24;                                   // how far a wall stands back from the walked floor's edge
const PROUD = 0.07;                                 // the most an arch's jamb stands out from its wall
const FLOOR = -0.004;                               // floors a hair under those of the rooms they meet, so theirs show where they overlap
const CEIL = 4.0;                                   // the transporter room's and the energy core's ceilings, which the end arches rise to
// The energy core's wall, which the port bay and the cargo hold meet at their ends.
const CORE_WALL = CORE.r + 0.18;
const coreZ = (x) => CORE.at[1] + Math.sqrt(CORE_WALL ** 2 - (x - CORE.at[0]) ** 2);   // where a line along z meets it
const coreX = (z) => CORE.at[0] - Math.sqrt(CORE_WALL ** 2 - (z - CORE.at[1]) ** 2);   // where a line along x meets it

// The aft passage: the vestibule from the bridge's door to the cross passage, and the cross
// passage from the transporter room's door to the arch into the port bay.
const VEST = { x: PASSAGE.vestibule.half[0] + 0.18, door: -BRIDGE.wall, head: BRIDGE.door.high };  // its walls' x, the bridge door's plane and head
const CROSS = {
  fore: PASSAGE.cross.at[1] + PASSAGE.cross.half[1] + GAP,     // the forward wall, z
  aft: PASSAGE.cross.at[1] - PASSAGE.cross.half[1] - GAP,      // the aft wall, z
  starboard: WAYS.transporterDoor.at[0],                       // where the transporter room's wall takes over, x
  mid: PASSAGE.cross.at[1],
};
// The port bay passage: its inboard and outboard walls, its forward end, and its aft end where
// its walls meet the energy core's.
const BAY = {
  inboard: PORTBAY.at[0] - PORTBAY.half[0] - GAP,
  outboard: PORTBAY.at[0] + PORTBAY.half[0] + GAP,
  fore: CROSS.fore,
};
BAY.aft = coreZ(BAY.inboard);
// The arch from the cross passage into the port bay stands where the port bay's inboard wall meets
// the cross passage, so its aft jamb is that wall's end and no jamb stands on the walked floor.
const ARCH = { x: BAY.inboard - 0.08, deep: 0.16, top: WAYS.portbayArch.span[1], r: 0.5 };
// The six window bays (38): tall glass U's rounded at the foot, every 2.3 m aft from the first,
// the sign in the first. Each is recessed into the wall with a shared blue backing.
const BAYS = { count: PORTBAY.bays, first: -8.4, pitch: 2.3, half: 0.73, foot: 0.99, top: 3.3, deep: 0.12 };
const bayZ = (k) => BAYS.first - k * BAYS.pitch;
const BRIEF = {
  z: WAYS.briefingDoors.at[2],
  face: BRIEFING.at[0] + BRIEF_DOOR.out,
  half: 1.37,
  top: 3.03,
  rim: 0.045,
};

// The cargo hold hall: its far (starboard) wall with the hold's door, its fore and aft walls, the
// frame of the way in from the energy core, and where its walls meet the core's.
const HALL = {
  far: CARGO.at[0] - CARGO.half[0] - 0.3,
  fore: CARGO.at[1] + CARGO.half[1] + GAP,
  aft: CARGO.at[1] - CARGO.half[1] - GAP,
  way: WAYS.cargoDoor.at[0],
  mid: CARGO.at[1],
};
HALL.end = coreX(HALL.fore);
// The hold's door on the far wall (39): its leaf, the glass in it, the riveted plate round it, the
// rim round the glass, and the hatch wheel at its latch side (invention).
const DOOR = {
  half: 1.04,
  high: 3.18,
  glass: { half: 0.79, foot: 0.30, top: 2.99 },
  plate: { half: 1.19, top: 3.4 },
  rim: 0.081,
  wheel: { z: HALL.mid + 1.035, y: 1.06, r: 0.13 },
};
const MACHINE = { at: [4, -25.12], half: [0.4, 0.27] };
const CRATES = [
  // x, y, z, depth, height, width, yaw, roll and marked face
  [-1.07, 0.39, -26.62, 0.63, 0.83, 0.67, -0.16, 0.08, true],
  [-1.08, 0.40, -27.34, 0.63, 0.82, 0.73, 0.27, -0.08, false],
  [-1.18, 1.05, -27.18, 0.56, 0.61, 0.66, -0.28, -0.09, false],
  [-1.48, 1.09, -26.58, 0.64, 0.61, 0.69, 0.16, 0.12, true],
  [-1.17, 1.61, -26.78, 0.70, 0.61, 0.66, 0.45, -0.12, false],
  [-1.19, 1.62, -27.33, 0.61, 0.57, 0.66, -0.31, 0.12, true],
  [-1.56, 2.18, -27.01, 0.67, 0.61, 0.66, -0.40, 0.09, true],
  [-1.74, 1.32, -27.67, 0.68, 0.75, 0.64, 0.24, -0.05, false],
  [-1.76, 0.64, -26.99, 0.78, 0.72, 0.75, -0.22, -0.04, false],
];

const WORDS = { portbay: 'PORT BAY', cargo: ['CARGO', 'HOLD'], crate: 'PENS' };

// The colours these rooms mix from the palette, each read off its frame.
const TONE = {
  passagePanel: '#145659',
  passageCeiling: '#124650',
  passageFloor: '#24575A',
  passageRib: '#204B52',
  passageArch: '#1B535B',
  passageStrip: '#5B9293',
  bayUpper: '#415D85',
  bayLower: '#5480AD',
  bayRail: '#344960',
  bayBand: '#638DB5',
  bayFloor: '#354C79',
  bayFloorEdge: '#51759D',
  bayCeiling: '#293D58',
  bayReveal: '#314964',
  bayArch: '#344961',
  bayGlass: '#6A90B2',
  bayStrip: '#58819D',
  hall: '#555E36',
  hallPlate: '#687047',
  hallFloor: '#555834',
  hallCeiling: '#343823',
  leaf: '#935022',
  rim: '#465155',
  rust: '#664633',
  box: '#504136',
  way: '#452B29',
  machine: '#33382A',
  machineLit: '#6C7051',
  crate: '#84A8BD',
  crateInk: '#385A70',
  holdInside: '#4B677C',
  signPlate: '#747D46',
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// Geometry gathered by material and merged into one mesh for each, so a room costs few draw calls.
function gather() {
  const bins = new Map();
  const add = (material, geometry) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (!flat.attributes.uv) flat.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(flat.attributes.position.count * 2), 2));
    if (!bins.has(material)) bins.set(material, []);
    bins.get(material).push(flat);
    return flat;
  };
  const put = (parent, name) => {
    for (const [material, list] of bins) {
      const count = list.reduce((n, g) => n + g.attributes.position.count, 0);
      const position = new Float32Array(count * 3);
      const normal = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      let at = 0;
      for (const g of list) {
        position.set(g.attributes.position.array, at * 3);
        normal.set(g.attributes.normal.array, at * 3);
        uv.set(g.attributes.uv.array, at * 2);
        at += g.attributes.position.count;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      parent.add(mesh);
    }
    bins.clear();
  };
  return { add, put };
}

// The matrix from a wall's own metres (u along it from a toward b, v up, w out of its face) to the
// room's. The face looks to the right of a to b; `out` moves it that far out from the line.
function onWall(a, b, out = 0) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ax = (b[0] - a[0]) / long;
  const az = (b[1] - a[1]) / long;
  return new THREE.Matrix4().makeBasis(V(ax, 0, az), UP, V(-az, 0, ax)).setPosition(a[0] - az * out, 0, a[1] + ax * out);
}
const along = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// A doorway's outline from its foot at u0, up, over a head at `top` with its corners rounded by r,
// and down to its foot at u1, as points [u, v].
function archPoints(u0, u1, foot, top, r, n = 6) {
  const pts = [[u0, foot]];
  for (let i = 0; i <= n; i += 1) {
    const a = Math.PI - (i / n) * (Math.PI / 2);
    pts.push([u0 + r + r * Math.cos(a), top - r + r * Math.sin(a)]);
  }
  for (let i = 0; i <= n; i += 1) {
    const a = Math.PI / 2 - (i / n) * (Math.PI / 2);
    pts.push([u1 - r + r * Math.cos(a), top - r + r * Math.sin(a)]);
  }
  pts.push([u1, foot]);
  return pts;
}
// A U rounded at its foot (38's window bays): its middle, half its width, its foot and its top.
function uPoints(uc, half, foot, top, n = 14) {
  const pts = [[uc - half, top]];
  for (let i = 0; i <= n; i += 1) {
    const a = Math.PI + (i / n) * Math.PI;
    pts.push([uc + half * Math.cos(a), foot + half + half * Math.sin(a)]);
  }
  pts.push([uc + half, top]);
  return pts;
}
// A stadium, rounded at its top and its foot (39's glass).
function stadiumPoints(uc, half, foot, top, n = 12) {
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const a = Math.PI + (i / n) * Math.PI;
    pts.push([uc + half * Math.cos(a), foot + half + half * Math.sin(a)]);
  }
  for (let i = 0; i <= n; i += 1) {
    const a = (i / n) * Math.PI;
    pts.push([uc + half * Math.cos(a), top - half + half * Math.sin(a)]);
  }
  return pts;
}
const shapeOf = (pts, holes = []) => {
  const shape = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([u, v]) => new THREE.Vector2(u, v))));
  return shape;
};

// A flat wall from a to b ([x, z]), from y0 up to y1, its face looking to the right of a to b. Its
// uv are its own metres, for a tiled texture. `ways` are doorways cut up from its foot ({ u0, u1,
// top, r }); `holes` are closed outlines cut through it.
function wall(add, material, a, b, y0, y1, { ways = [], holes = [] } = {}) {
  const long = along(a, b);
  const pts = [[0, y0]];
  for (const { u0, u1, top, r } of [...ways].sort((p, q) => p.u0 - q.u0)) pts.push(...archPoints(u0, u1, y0, top, r));
  pts.push([long, y0], [long, y1], [0, y1]);
  return add(material, new THREE.ShapeGeometry(shapeOf(pts, holes)).applyMatrix4(onWall(a, b)));
}

// A flat piece of a wall's own outline (a plate, a panel) laid `out` in front of it.
function plate(add, material, a, b, pts, out, holes = []) {
  return add(material, new THREE.ShapeGeometry(shapeOf(pts, holes)).applyMatrix4(onWall(a, b, out)));
}

// An arch frame standing on the line a to b: from the floor to `high`, its opening from u0 to u1
// with its head at `top` rounded by r, `deep` thick about the line.
function arch(add, material, a, b, high, { u0, u1, top, r }, deep) {
  const long = along(a, b);
  const pts = [[0.01, 0], ...archPoints(u0, u1, 0, top, r, 8), [long - 0.01, 0], [long - 0.01, high], [0.01, high]];
  const geometry = new THREE.ExtrudeGeometry(shapeOf(pts), { depth: deep, bevelEnabled: false });
  geometry.translate(0, 0, -deep / 2);
  return add(material, geometry.applyMatrix4(onWall(a, b)));
}

// A line `wide` drawn along points [u, v] on a wall's face, `out` in front of it.
function ribbon(add, material, a, b, pts, wide, out, closed = false) {
  const list = closed ? [...pts, pts[0]] : pts;
  const position = [];
  const normal = [];
  const uv = [];
  for (let i = 0; i + 1 < list.length; i += 1) {
    const [u0, v0] = list[i];
    const [u1, v1] = list[i + 1];
    const long = Math.hypot(u1 - u0, v1 - v0) || 1;
    const nu = (-(v1 - v0) / long) * (wide / 2);
    const nv = ((u1 - u0) / long) * (wide / 2);
    for (const [u, v] of [[u0 - nu, v0 - nv], [u1 - nu, v1 - nv], [u1 + nu, v1 + nv], [u0 - nu, v0 - nv], [u1 + nu, v1 + nv], [u0 + nu, v0 + nv]]) {
      position.push(u, v, out);
      normal.push(0, 0, 1);
      uv.push(u, v);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return add(material, geometry.applyMatrix4(onWall(a, b)));
}

// The sides of a recess cut `deep` into a wall round a closed outline, facing into it.
function recessSides(add, material, a, b, pts, offset, closed = true) {
  const position = [];
  const normal = [];
  const uv = [];
  const list = closed ? [...pts, pts[0]] : pts;
  // The outline's own turning: counter-clockwise, its inside lies to the left of each edge.
  let area = 0;
  for (let i = 0; i + 1 < list.length; i += 1) area += list[i][0] * list[i + 1][1] - list[i + 1][0] * list[i][1];
  const turn = area > 0 ? 1 : -1;
  for (let i = 0; i + 1 < list.length; i += 1) {
    const [u0, v0] = list[i];
    const [u1, v1] = list[i + 1];
    const long = Math.hypot(u1 - u0, v1 - v0) || 1;
    const corners = [[u0, v0, 0], [u1, v1, 0], [u1, v1, offset], [u0, v0, 0], [u1, v1, offset], [u0, v0, offset]];
    for (const k of turn * offset < 0 ? [0, 1, 2, 3, 4, 5] : [0, 2, 1, 3, 5, 4]) {
      const [u, v, w] = corners[k];
      position.push(u, v, w);
      normal.push((-(v1 - v0) / long) * turn, ((u1 - u0) / long) * turn, 0);
      uv.push(u + v, w);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return add(material, geometry.applyMatrix4(onWall(a, b)));
}

// A floor or a ceiling over the outline [[x, z], ...] at height y; its uv are the room's metres.
function flat(add, material, pts, y, down = false) {
  const geometry = new THREE.ShapeGeometry(shapeOf(pts.map(([x, z]) => [x, down ? z : -z])));
  geometry.rotateX(down ? Math.PI / 2 : -Math.PI / 2);
  return add(material, geometry.translate(0, y, 0));
}

// A box w by h by d with its middle at [x, y, z].
function slab(add, material, w, h, d, x, y, z) {
  return add(material, new THREE.BoxGeometry(w, h, d).translate(x, y, z));
}
// A round pipe from a to b ([x, y, z]), radius r.
function pipe(add, material, a, b, r, around = 8) {
  const from = V(...a);
  const to = V(...b);
  const way = to.clone().sub(from);
  const geometry = new THREE.CylinderGeometry(r, r, way.length(), around, 1, true);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.normalize()));
  const mid = from.lerp(to, 0.5);
  return add(material, geometry.translate(mid.x, mid.y, mid.z));
}
// A ball at [x, y, z]: an elbow, a knob.
function knob(add, material, r, [x, y, z], around = 8, rings = 5) {
  return add(material, new THREE.SphereGeometry(r, around, rings).translate(x, y, z));
}
// A short drum (a rivet, a flange, a lamp), its axis along `axis`.
function stud(add, material, r, long, [x, y, z], axis, around = 6, foot = r) {
  const geometry = new THREE.CylinderGeometry(r, foot, long, around);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, V(...axis).normalize()));
  return add(material, geometry.translate(x, y, z));
}

///////////////
// Painted surfaces
///////////////

// A repeating canvas `w` by `h` metres at `ppm` pixels a metre, for a surface whose uv are metres.
// `draw(pen, W, H, m)` paints it, m pixels a metre, its foot at the canvas's foot.
function tile(w, h, ppm, draw) {
  const W = Math.max(2, Math.round(w * ppm));
  const H = Math.max(2, Math.round(h * ppm));
  const texture = canvasTex(W, H, (pen) => draw(pen, W, H, ppm));
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / w, 1 / h);
  return texture;
}
// A painted surface's material: shaded in two tones, its colours all in its texture.
const painted = (texture, o = {}) => cel('#FFFFFF', { map: texture, ...o });
// Something lit with a picture on it: a sign, the space in a bay.
function shown(texture, { transparent, ...options } = {}) {
  const material = lit('#FFFFFF', options);
  material.transparent = transparent ?? material.transparent;
  material.map = texture;
  return material;
}

// Flecks of a paler or darker paint, as the series' backgrounds are dry-brushed.
function flecks(pen, W, H, color, count, seed) {
  pen.fillStyle = color;
  for (let i = 0; i < count; i += 1) pen.fillRect(Math.floor(hash(seed + i * 2) * W), Math.floor(hash(seed + i * 2 + 1) * H), 1 + Math.floor(hash(seed + i * 7) * 2), 1);
}
function inkRect(pen, x, y, w, h, line, color = PAL.ink) {
  pen.strokeStyle = color;
  pen.lineWidth = line;
  pen.strokeRect(x, y, w, h);
}
// A rivet head: a dark disc with a pale glint, as 39 draws them.
function rivet(pen, x, y, r) {
  pen.fillStyle = '#303825';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  pen.fillStyle = '#A1A766';
  pen.beginPath();
  pen.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, TAU);
  pen.fill();
}
// Hand-lettered words, shrunk to fit `wide` pixels.
function fitted(pen, words, x, y, size, wide, o = {}) {
  pen.font = `${o.weight ?? 600} ${Math.round(size)}px ${HAND}`;
  const long = pen.measureText(words).width || 1;
  hand(pen, words, x, y, long > wide ? (size * wide) / long : size, o);
}

// Teal wall and ceiling seams behind the bridge threshold.
const passageWall = () => tile(2.6, PASSAGE.ceiling, 100, (pen, W, H) => {
  const shade = pen.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, '#123D47');
  shade.addColorStop(1, '#246264');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, W, H);
  flecks(pen, W, H, '#789A9624', 420, 11);
  pen.strokeStyle = '#102F37';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(0, H * 0.94);
  pen.lineTo(W, H * 0.94);
  pen.moveTo(W * 0.94, 0);
  pen.lineTo(W * 0.94, H);
  pen.stroke();
});
const passageCeiling = () => tile(1.3, 2.7, 60, (pen, W, H) => {
  pen.fillStyle = TONE.passageCeiling;
  pen.fillRect(0, 0, W, H);
  flecks(pen, W, H, TONE.passageRib, 120, 23);
  pen.fillStyle = PAL.ink;
  pen.fillRect(0, 0, 2, H);
  pen.fillRect(0, Math.round(H / 2), W, 2);
});
const passageFloor = () => tile(1.3, 1.1, 80, (pen, W, H) => {
  pen.fillStyle = TONE.passageFloor;
  pen.fillRect(0, 0, W, H);
  flecks(pen, W, H, mix(TONE.passageFloor, PAL.white, 0.3), 220, 31);
  flecks(pen, W, H, PAL.passageDeep, 160, 37);
  pen.fillStyle = PAL.ink;
  pen.fillRect(0, 0, 2, H);
  pen.fillRect(0, 0, W, 2);
});

// The port bay's walls, one bay to a tile 2.3 m wide (38): the paler band at the foot, the rail's
// line, the deeper blue above; on the outboard wall the pale band of light across the bays, on the
// inboard a darker panel outlined in ink.
const bayWall = (band) => tile(BAYS.pitch, PORTBAY.ceiling, 155, (pen, W, H, m) => {
  const shade = pen.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, '#354862');
  shade.addColorStop(0.76, TONE.bayUpper);
  shade.addColorStop(1, '#4B6789');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, W, H);
  pen.fillStyle = TONE.bayLower;
  pen.fillRect(0, H - 0.77 * m, W, 0.77 * m);
  if (band) {
    pen.fillStyle = TONE.bayBand;
    pen.fillRect(0, H - 2.86 * m, W, 0.45 * m);
  } else {
    pen.fillStyle = '#384E6C';
    pen.fillRect(0.27 * m, H - 2.81 * m, W - 0.54 * m, 1.46 * m);
    inkRect(pen, 0.27 * m, H - 2.81 * m, W - 0.54 * m, 1.46 * m, 2, '#30465E');
  }
  flecks(pen, W, H, '#A9C3D717', 2200, 41);
  flecks(pen, W, H, '#202B4519', 1600, 49);
});
// The slatted floor (38): dark blue slats across the passage between paler strips by the walls; a
// tile spans the passage from wall to wall.
const bayFloor = () => tile(BAY.outboard - BAY.inboard, 0.62, 145, (pen, W, H, m) => {
  pen.fillStyle = TONE.bayFloorEdge;
  pen.fillRect(0, 0, W, H);
  const edge = (GAP + 0.12) * m;
  pen.fillStyle = TONE.bayFloor;
  pen.fillRect(edge, 0, W - 2 * edge, H);
  flecks(pen, W, H, '#B0BED91D', 900, 53);
  pen.fillStyle = PAL.ink;
  pen.fillRect(edge, 0, W - 2 * edge, 2);
  pen.fillRect(edge - 1, 0, 2, H);
  pen.fillRect(W - edge - 1, 0, 2, H);
});
const bayCeiling = () => tile(BAY.outboard - BAY.inboard, BAYS.pitch, 50, (pen, W, H) => {
  pen.fillStyle = TONE.bayCeiling;
  pen.fillRect(0, 0, W, H);
  flecks(pen, W, H, TONE.bayArch, 120, 59);
  pen.fillStyle = PAL.ink;
  pen.fillRect(0, Math.round(H / 2), W, 2);
});
// The rail under the bays: dark blue with a slotted bolt head every 0.6 m (38).
const bayRail = () => tile(0.6, 0.24, 160, (pen, W, H) => {
  pen.fillStyle = TONE.bayRail;
  pen.fillRect(0, 0, W, H);
  pen.fillStyle = PAL.ink;
  pen.fillRect(0, 0, W, 2);
  pen.fillRect(0, H - 2, W, 2);
  pen.fillStyle = '#556A7D';
  pen.beginPath();
  pen.arc(W / 2, H / 2, H * 0.16, 0, TAU);
  pen.fill();
  pen.fillStyle = PAL.ink;
  pen.fillRect(W / 2 - H * 0.12, H / 2 - 1, H * 0.24, 2);
});
// Broad, low-contrast diagonal sheen across the six bay panes.
function bayGlaze() {
  const texture = canvasTex(128, 256, (pen, W, H) => {
    const shade = pen.createLinearGradient(0, H * 0.75, W, H * 0.6);
    shade.addColorStop(0, '#202C4616');
    shade.addColorStop(0.34, '#273D6410');
    shade.addColorStop(0.51, '#A6C6E33A');
    shade.addColorStop(0.63, '#779FC725');
    shade.addColorStop(1, '#273D6400');
    pen.fillStyle = shade;
    pen.fillRect(0, 0, W, H);
  });
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

// Riveted olive bulkheads. The far wall catches a broad wedge from the lamp.
const hallWall = (far = false) => tile(far ? HALL.fore - HALL.aft : 1.64, CARGO.ceiling, 150, (pen, W, H, m) => {
  const shade = pen.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, '#3E472E');
  shade.addColorStop(1, TONE.hall);
  pen.fillStyle = shade;
  pen.fillRect(0, 0, W, H);
  if (far) {
    const beam = pen.createLinearGradient(0, H * 0.24, 0, H);
    beam.addColorStop(0, '#7D89552A');
    beam.addColorStop(0.54, '#C4C9609C');
    beam.addColorStop(1, '#D6CB669C');
    pen.fillStyle = beam;
    pen.beginPath();
    pen.moveTo(W * 0.30, H * 0.46);
    pen.lineTo(W * 0.49, H * 0.25);
    pen.lineTo(W * 0.71, H * 0.51);
    pen.lineTo(W * 0.87, H);
    pen.lineTo(W * 0.04, H);
    pen.closePath();
    pen.fill();
  }
  const strip = 0.16 * m;
  pen.fillStyle = '#39402D9E';
  for (const y of [0.17, 0.9, 2.41, 3.36]) pen.fillRect(0, H - y * m - strip / 2, W, y === 0.17 ? strip * 1.65 : strip);
  pen.fillRect(W * 0.08, 0, strip, H);
  pen.fillRect(W * 0.87, 0, strip, H);
  for (const y of [0.17, 0.9, 2.41, 3.36]) {
    for (let x = 0.13 * m; x < W; x += 0.26 * m) rivet(pen, x, H - y * m, 4.4);
  }
  flecks(pen, W, H, '#B3AF6727', Math.round(W * H / 90), 83);
  flecks(pen, W, H, '#1E251B30', Math.round(W * H / 130), 89);
});
const hallFloor = () => tile(1.4, 1.4, 140, (pen, W, H) => {
  pen.fillStyle = TONE.hallFloor;
  pen.fillRect(0, 0, W, H);
  flecks(pen, W, H, '#B3A97136', 620, 97);
  flecks(pen, W, H, '#232A2662', 260, 101);
  pen.fillStyle = '#373B27';
  pen.fillRect(0, 0, 3, H);
  pen.fillRect(0, 0, W, 3);
  for (const [x, y] of [[7, 7], [W - 7, 7], [7, H - 7], [W - 7, H - 7]]) rivet(pen, x, y, 2.8);
});

function cargoPool(add) {
  const texture = canvasTex(192, 192, (pen, W, H) => {
    const halo = pen.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    halo.addColorStop(0, '#F8DE52E8');
    halo.addColorStop(0.65, '#E5CB43D4');
    halo.addColorStop(0.87, '#D4C14091');
    halo.addColorStop(1, '#D9BD3800');
    pen.fillStyle = halo;
    pen.fillRect(0, 0, W, H);
    for (let i = 0; i < 1300; i += 1) {
      const x = hash(611 + 2 * i) * W;
      const y = hash(612 + 2 * i) * H;
      if (Math.hypot(x - W / 2, y - H / 2) < W * 0.43) {
        pen.fillStyle = i % 2 ? '#6E602843' : '#FFF7792F';
        pen.fillRect(x, y, 1, 1);
      }
    }
  });
  add(shown(texture, { transparent: true, depthWrite: false }), new THREE.PlaneGeometry(3.55, 3.72).rotateX(-Math.PI / 2).translate(HALL.far + 1.15, 0.001, HALL.mid - 0.14));
}

function cargoGlaze() {
  return canvasTex(192, 256, (pen, W, H) => {
    pen.fillStyle = '#4F94B54C';
    pen.fillRect(0, 0, W, H);
    for (const [x, y, r, color] of [[0.72, 0.25, 0.39, '#B7E2F26C'], [0.21, 0.63, 0.36, '#9ACDE556'], [0.62, 0.93, 0.45, '#7FB6DC4A']]) {
      const tint = pen.createRadialGradient(W * x, H * y, 0, W * x, H * y, H * r);
      tint.addColorStop(0, color);
      tint.addColorStop(1, '#B7E2F200');
      pen.fillStyle = tint;
      pen.fillRect(0, 0, W, H);
    }
    const streak = pen.createLinearGradient(0, H * 0.85, W, H * 0.56);
    streak.addColorStop(0, '#B7E2F200');
    streak.addColorStop(0.40, '#B7E2F200');
    streak.addColorStop(0.51, '#B7E2F23E');
    streak.addColorStop(0.59, '#B7E2F200');
    streak.addColorStop(1, '#B7E2F200');
    pen.fillStyle = streak;
    pen.fillRect(0, 0, W, H);
  });
}

const hallCeiling = () => tile(1.4, 1.9, 50, (pen, W, H, m) => {
  pen.fillStyle = TONE.hallCeiling;
  pen.fillRect(0, 0, W, H);
  pen.fillStyle = mix(TONE.hallCeiling, PAL.cargoDeep, 0.5);
  pen.fillRect(0, 0, 0.13 * m, H);
  pen.fillRect(0, 0, W, 0.13 * m);
});
// Folded ends and marked long sides use the same cool cardboard stock.
const CARTON_TILE = 160;
const CARTON_GRID = 4;
const CARTON_EDGE = 2;

function drawCarton(pen, W, H, index, marked) {
  const shade = pen.createLinearGradient(0, 0, W, H);
  shade.addColorStop(0, mix(TONE.crate, '#C3D6DC', 0.25 + 0.3 * hash(301 + index)));
  shade.addColorStop(1, mix(TONE.crate, '#36566E', 0.2 * hash(331 + index)));
  pen.fillStyle = shade;
  pen.fillRect(0, 0, W, H);
  flecks(pen, W, H, '#263D5115', 330, 391 + index);
  pen.strokeStyle = '#44637586';
  pen.lineWidth = 2;
  pen.beginPath();
  if (marked) {
    pen.moveTo(0, H * 0.12);
    pen.lineTo(W, H * 0.09);
  } else {
    pen.moveTo(0, 4);
    pen.lineTo(W, H - 4);
    pen.moveTo(W, 4);
    pen.lineTo(0, H - 4);
  }
  pen.stroke();
  if (marked) {
    pen.translate(W / 2, H * (0.53 + hash(397 + index) * 0.06));
    pen.rotate((hash(401 + index) - 0.5) * 0.19);
    pen.scale(0.75, 1.18);
    fitted(pen, WORDS.crate, 0, 0, 70 + 12 * hash(403 + index), W * 1.11, { fill: TONE.crateInk, weight: 600 });
  }
}

function cartonAtlas() {
  const side = CARTON_TILE * CARTON_GRID;
  return canvasTex(side, side, (pen) => {
    for (let tile = 0; tile < 6 + CRATES.length; tile += 1) {
      const x = (tile % CARTON_GRID) * CARTON_TILE;
      const y = Math.floor(tile / CARTON_GRID) * CARTON_TILE;
      pen.save();
      pen.translate(x, y);
      drawCarton(pen, CARTON_TILE, CARTON_TILE, tile, tile >= 6);
      pen.restore();
      if (tile >= 3 && tile < 6) {
        pen.fillStyle = '#132B5047';
        pen.fillRect(x, y, CARTON_TILE, CARTON_TILE);
      }
    }
  });
}

function addCartons(zone) {
  const cartons = gather();
  const cardboard = shown(cartonAtlas());
  const scale = 1 / CARTON_GRID;
  const edge = CARTON_EDGE / CARTON_TILE;
  for (const [i, [x, y, z, depth, height, wide, yaw, roll, marked]] of CRATES.entries()) {
    const fold = i % 3;
    const faces = [marked ? 6 + i : fold, fold, (i + 2) % 3, fold + 3, fold + 3, fold + 3];
    const geometry = new THREE.BoxGeometry(depth, height, wide);
    const uv = geometry.attributes.uv;
    for (const [face, tile] of faces.entries()) {
      const u0 = (tile % CARTON_GRID) * scale;
      const v0 = (CARTON_GRID - 1 - Math.floor(tile / CARTON_GRID)) * scale;
      for (let j = 0; j < 4; j += 1) {
        const n = face * 4 + j;
        uv.setXY(n, u0 + scale * (edge + uv.getX(n) * (1 - 2 * edge)), v0 + scale * (edge + uv.getY(n) * (1 - 2 * edge)));
      }
    }
    geometry.rotateX(0.04 * (i % 3 - 1)).rotateY(yaw).rotateZ(roll).translate(x, y, z);
    cartons.add(cardboard, geometry);
  }
  cartons.put(zone, 'dodgers-cargo-crates');
}

// A board with its face drawn on a canvas, lit so its lettering always reads.
function signBoard(w, h, draw, material = {}) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), shown(canvasTex(Math.round(w * 320), Math.round(h * 320), draw), material));
}

///////////////
// The aft passage
///////////////

function passage(zone) {
  const { add, put } = gather();
  const high = PASSAGE.ceiling;
  const wallM = shown(passageWall());
  const ceilingM = shown(passageCeiling());
  const floorM = painted(passageFloor());
  const ribM = cel(TONE.passageRib);
  const archM = cel(TONE.passageArch);
  const ink = lit(PAL.ink, { side: THREE.DoubleSide });
  const strip = lit(TONE.passageStrip);
  const { fore, aft, starboard, mid } = CROSS;
  const port = ARCH.x - ARCH.deep / 2;
  // Floors: the cross passage, its starboard end following the transporter room's round floor so
  // none of the walked floor is left bare between them, and the vestibule up to the bridge's floor.
  const end = [];
  for (let i = 0; i <= 8; i += 1) {
    const z = aft + ((fore - aft) * i) / 8;
    end.push([TRANSPORTER.at[0] + Math.sqrt(TRANSPORTER.r ** 2 - (z - TRANSPORTER.at[1]) ** 2), z]);
  }
  flat(add, floorM, [...end, [port, fore], [port, aft]], FLOOR);
  const sill = [];
  for (let i = 6; i >= 0; i -= 1) {
    const x = -VEST.x + (2 * VEST.x * i) / 6;
    sill.push([x, -Math.sqrt((BRIDGE.walk + 0.62) ** 2 - x * x)]);
  }
  flat(add, floorM, [[-VEST.x, fore], [VEST.x, fore], ...sill], FLOOR);
  // Ceilings, ribbed across every 1.3 m, with the flush light strip down the middle.
  flat(add, ceilingM, [[starboard, aft], [port, aft], [port, fore], [starboard, fore]], high, true);
  flat(add, ceilingM, [[-VEST.x, fore], [VEST.x, fore], [VEST.x, VEST.door], [-VEST.x, VEST.door]], high, true);
  for (let x = starboard + 0.65; x < port - 0.3; x += 1.3) slab(add, ribM, 0.12, 0.08, fore - aft, x, high - 0.04, mid);
  for (const z of [-5.55, -6.15]) slab(add, ribM, 2 * VEST.x, 0.08, 0.12, 0, high - 0.04, z);
  flat(add, strip, [[starboard + 0.3, mid - 0.09], [port - 0.3, mid - 0.09], [port - 0.3, mid + 0.09], [starboard + 0.3, mid + 0.09]], high - 0.006, true);

  // Walls: the cross passage's fore wall either side of the vestibule's arch, its aft wall (the
  // wall 18 shows close behind the door), the vestibule's sides, and over the bridge's door.
  const side = VEST.x + 0.32;
  wall(add, wallM, [-side, fore], [starboard, fore], 0, high);
  wall(add, wallM, [port, fore], [side, fore], 0, high);
  wall(add, wallM, [starboard, aft], [port, aft], 0, high);
  wall(add, wallM, [-VEST.x, VEST.door], [-VEST.x, fore], 0, high);
  wall(add, wallM, [VEST.x, fore], [VEST.x, VEST.door], 0, high);
  wall(add, wallM, [VEST.x, VEST.door], [-VEST.x, VEST.door], VEST.head, high);
  // The panel on the aft wall facing the vestibule, as 18 shows it through the door: a deeper
  // stepped panel outlined in ink, a little proud of the wall.
  const facing = [[starboard, aft], [port, aft]];
  const u = -starboard;
  const stepped = [[u - 1.18, 0.22], [u - 1.18, 2.58], [u - 0.36, 2.58], [u - 0.36, 2.01], [u - 0.57, 1.85], [u - 0.57, 0.69], [u - 0.39, 0.58], [u - 0.39, 0.22]];
  const right = [[u - 0.39, 0.22], [u + 1.17, 0.22], [u + 1.17, 2.39], [u + 0.52, 2.39], [u + 0.17, 2.11]];
  plate(add, lit(TONE.passagePanel), ...facing, stepped, 0.012);
  ribbon(add, lit('#102C33'), ...facing, stepped, 0.025, 0.016, true);
  ribbon(add, lit('#102C33'), ...facing, right, 0.024, 0.016);
  for (const y of [0.22, 2.59]) slab(add, cel('#183B40', { emissive: '#102224' }), 2.98, 0.065, 0.075, 0, y, aft + 0.035);
  flat(add, cel('#325B5D'), [[-VEST.x, VEST.door - 0.14], [VEST.x, VEST.door - 0.14], [VEST.x, VEST.door + 0.13], [-VEST.x, VEST.door + 0.13]], -0.001);
  // Low vents along the aft wall: invention, in the bridge's vocabulary.
  for (const x of [-4.0, 4.0]) {
    const at = x - starboard;
    plate(add, cel(PAL.passageDeep), ...facing, [[at - 0.4, 0.3], [at + 0.4, 0.3], [at + 0.4, 0.55], [at - 0.4, 0.55]], 0.01);
    for (let k = 1; k < 4; k += 1) ribbon(add, ink, ...facing, [[at - 0.36, 0.3 + k * 0.0625], [at + 0.36, 0.3 + k * 0.0625]], 0.014, 0.014);
  }
  // The rounded arches: where the vestibule opens on the cross passage, two each way along it,
  // and the frame at the starboard end where the transporter room's door stands, rising to that
  // room's ceiling.
  const across = (x) => [[x, aft], [x, fore]];
  const opening = (top, r) => ({ u0: PROUD, u1: fore - aft - PROUD, top, r });
  arch(add, archM, [side, fore], [-side, fore], high, { u0: side - VEST.x, u1: side + VEST.x, top: 2.7, r: 0.45 }, 0.16);
  ribbon(add, ink, [side, fore - 0.081], [-side, fore - 0.081], archPoints(side - VEST.x, side + VEST.x, 0, 2.7, 0.45, 8), 0.03, 0);
  for (const x of [-5.2, -2.6, 2.6, 5.2]) {
    arch(add, archM, ...across(x), high, opening(2.72, 0.45), 0.2);
    for (const s of [-1, 1]) ribbon(add, ink, ...across(x + s * 0.101), archPoints(PROUD, fore - aft - PROUD, 0, 2.72, 0.45, 8), 0.028, 0);
  }
  arch(add, archM, ...across(starboard + 0.08), CEIL, opening(WAYS.transporterDoor.span[1], 0.4), 0.16);
  ribbon(add, ink, ...across(starboard + 0.161), archPoints(PROUD, fore - aft - PROUD, 0, WAYS.transporterDoor.span[1], 0.4, 8), 0.03, 0);
  put(zone, 'dodgers-passage');
  // The lamp: one, over the middle of the cross passage, and a teal fill.
  const lamp = new THREE.PointLight(mix(PAL.passage, PAL.white, 0.65), 2.4, 11, 1);
  lamp.position.set(0, high - 0.35, mid);
  zone.add(lamp);
  zone.add(new THREE.HemisphereLight(mix(PAL.passage, PAL.white, 0.5), PAL.passageDeep, 0.5));
  return {};
}

///////////////
// The port bay passage
///////////////

function portbay(zone) {
  const { add, put } = gather();
  const high = PORTBAY.ceiling;
  const outerT = bayWall(true);
  const outer = shown(outerT);
  const inner = shown(bayWall(false));
  const floorT = bayFloor();
  const ceilingT = bayCeiling();
  const railT = bayRail();
  const railM = shown(railT);
  const archM = cel(TONE.bayArch, { emissive: '#151E28' });
  const revealM = cel(TONE.bayReveal, { emissive: '#162636' });
  const ribM = cel('#3F5570', { emissive: '#172536' });
  const ink = lit('#213349', { side: THREE.DoubleSide });
  const pale = lit(TONE.bayStrip);
  const { inboard, outboard, fore, aft } = BAY;
  const port = ARCH.x - ARCH.deep / 2;
  const outA = [outboard, aft];
  const outB = [outboard, fore];
  const uOf = (z) => z - aft;
  const bays = Array.from({ length: BAYS.count }, (_, k) => uPoints(uOf(bayZ(k)), BAYS.half, BAYS.foot, BAYS.top));
  wall(add, outer, outA, outB, 0, high, { holes: bays });

  const inA = [inboard, CROSS.aft];
  const inB = [inboard, aft];
  const briefU = CROSS.aft - BRIEF.z;
  const opening = { u0: briefU - BRIEF.half, u1: briefU + BRIEF.half, top: BRIEF.top, r: 0.62 };
  wall(add, inner, inA, inB, 0, high, { ways: [opening] });
  const archLine = archPoints(opening.u0, opening.u1, 0, opening.top, opening.r);
  const [fw, fh] = BRIEF_DOOR.frame;
  const archFace = [
    [opening.u0 - BRIEF.rim, 0], [briefU - fw + 0.012, 0], [briefU - fw + 0.012, fh - 0.01],
    [briefU + fw - 0.012, fh - 0.01], [briefU + fw - 0.012, 0], [opening.u1 + BRIEF.rim, 0],
    ...archPoints(opening.u0 - BRIEF.rim, opening.u1 + BRIEF.rim, 0, opening.top + BRIEF.rim, opening.r).slice(1, -1).reverse(),
  ];
  plate(add, archM, inA, inB, archFace, BRIEF.face - inboard - 0.004);
  // The narrow bevel closes the front of the arch. The room-side returns meet its round wall.
  recessSides(add, revealM, inA, inB, archLine, BRIEF.face - inboard - 0.003, false);
  ribbon(add, ink, inA, inB, archLine, 0.02, 0.003);
  const roomSeal = cel('#426D5D', { emissive: '#172B24' });
  for (const side of [-1, 1]) {
    slab(add, roomSeal, 0.065, BRIEFING.ceiling, 0.10, BRIEF.face - 0.037, BRIEFING.ceiling / 2, BRIEF.z + side * (fw + 0.082));
  }

  // The forward end wall, and the arch from the cross passage, rising to this ceiling.
  wall(add, outer, [outboard, fore], [port, fore], 0, high);
  const archOpen = { u0: PROUD, u1: fore - CROSS.aft - PROUD, top: ARCH.top, r: ARCH.r };
  arch(add, archM, [ARCH.x, CROSS.aft], [ARCH.x, fore], high, archOpen, ARCH.deep);
  for (const s of [-1, 1]) ribbon(add, ink, [ARCH.x + s * (ARCH.deep / 2 + 0.001), CROSS.aft], [ARCH.x + s * (ARCH.deep / 2 + 0.001), fore], archPoints(archOpen.u0, archOpen.u1, 0, ARCH.top, ARCH.r, 8), 0.03, 0);
  // The aft end: an arch onto the energy core's door, rising to the core's ceiling.
  const aftOpen = { u0: PROUD, u1: outboard - inboard - PROUD, top: 2.7, r: 0.5 };
  arch(add, archM, [outboard, aft + 0.08], [inboard, aft + 0.08], CEIL, aftOpen, 0.16);
  ribbon(add, ink, [outboard, aft + 0.161], [inboard, aft + 0.161], archPoints(aftOpen.u0, aftOpen.u1, 0, 2.7, 0.5, 8), 0.03, 0);
  // The slatted floor, its aft edge following the core's round floor; the ceiling, ribbed between
  // the bays, with the flush light strip down the middle.
  const edge = [];
  for (let i = 0; i <= 8; i += 1) {
    const x = outboard + ((inboard - outboard) * i) / 8;
    edge.push([x, CORE.at[1] + Math.sqrt(Math.max(0, CORE.r ** 2 - (x - CORE.at[0]) ** 2))]);
  }
  floorT.offset.x = -inboard / (outboard - inboard);
  flat(add, shown(floorT), [[port, fore], [outboard, fore], ...edge, [inboard, CROSS.aft], [port, CROSS.aft]], FLOOR);
  ceilingT.offset.x = -inboard / (outboard - inboard);
  flat(add, shown(ceilingT), [[port, CROSS.aft], [inboard, CROSS.aft], [inboard, aft], [outboard, aft], [outboard, fore], [port, fore]], high, true);
  for (let k = 0; k <= BAYS.count; k += 1) {
    const z = bayZ(k) + BAYS.pitch / 2;
    slab(add, ribM, outboard - inboard, 0.08, 0.14, (outboard + inboard) / 2, high - 0.04, z);
  }
  flat(add, pale, [[PORTBAY.at[0] - 0.08, fore - 0.4], [PORTBAY.at[0] + 0.08, fore - 0.4], [PORTBAY.at[0] + 0.08, aft + 0.4], [PORTBAY.at[0] - 0.08, aft + 0.4]], high - 0.006, true);
  // The dark bolted rail along both walls (38), under the bays and on either side of the doorway.
  railT.offset.y = -((0.78 / 0.24) % 1);
  const rail = (a, b) => {
    const long = along(a, b);
    plate(add, railM, a, b, [[0, 0.78], [long, 0.78], [long, 1.02], [0, 1.02]], 0.06);
    add(railM, new THREE.PlaneGeometry(long, 0.06).rotateX(-Math.PI / 2).translate(long / 2, 1.02, 0.03).applyMatrix4(onWall(a, b)));
  };
  rail(outA, outB);
  rail(inA, [inboard, BRIEF.z + BRIEF.half]);
  rail([inboard, BRIEF.z - BRIEF.half], inB);

  // The blue stripe runs behind the glass on a continuous backing, interrupted only by the recess lips.
  wall(add, outer, [outboard + BAYS.deep, aft], [outboard + BAYS.deep, fore], 0, high);
  const glaze = bayGlaze();
  const glass = shown(glaze, { transparent: true, depthWrite: false });
  const lip = lit(TONE.bayGlass, { opacity: 0.52, depthWrite: false });
  for (const [k, outline] of bays.entries()) {
    recessSides(add, revealM, outA, outB, outline, -BAYS.deep);
    ribbon(add, ink, outA, outB, outline, 0.019, 0.004, true);
    const inset = uPoints(uOf(bayZ(k)), BAYS.half - 0.028, BAYS.foot + 0.033, BAYS.top - 0.028);
    ribbon(add, lip, outA, outB, inset, 0.024, -0.028);
    const geometry = new THREE.ShapeGeometry(shapeOf(outline));
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, (uv.getX(i) - uOf(bayZ(k)) + BAYS.half) / (2 * BAYS.half), (uv.getY(i) - BAYS.foot) / (BAYS.top - BAYS.foot));
    }
    const pane = new THREE.Mesh(geometry.applyMatrix4(onWall(outA, outB, -0.052)), glass);
    pane.name = 'dodgers-portbay-glass';
    pane.renderOrder = 2;
    zone.add(pane);
  }
  // Letter the stripe inside the forward bay. Its glass softens the sign as in frame 38.
  const sign = signBoard(1.36, 0.41, (pen, W, H) => {
    pen.translate(W / 2, H * 0.53);
    pen.scale(0.76, 1);
    fitted(pen, WORDS.portbay, 0, 0, H * 0.74, W * 1.11, { fill: '#222743', weight: 600 });
  }, { transparent: true, depthWrite: false });
  sign.name = 'dodgers-portbay-sign';
  sign.userData.words = WORDS.portbay;
  sign.position.set(outboard + BAYS.deep - 0.003, 2.63, bayZ(0));
  sign.rotation.y = -Math.PI / 2;
  zone.add(sign);
  put(zone, 'dodgers-portbay');
  const lamp = new THREE.PointLight('#739EBF', 2.1, 10, 2);
  lamp.position.set(PORTBAY.at[0], high - 0.36, PORTBAY.at[1] + 1.5);
  zone.add(lamp);
  zone.add(new THREE.HemisphereLight('#A5C1CD', '#26394C', 0.5));
  return { glaze };
}

///////////////
// The cargo hold hall
///////////////

// A point on the cargo hold's far wall by its own metres (u aft of its fore end, v up), `out` in
// front of it, as [x, y, z].
const onFar = (u, v, out) => [HALL.far + out, v, HALL.fore - u];

function cargo(zone) {
  const { add, put } = gather();
  const high = CARGO.ceiling;
  const wallM = shown(hallWall());
  const ceilingM = shown(hallCeiling());
  const ink = lit(PAL.ink, { side: THREE.DoubleSide });
  const { far, fore, aft, way, end, mid } = HALL;
  // The far wall, fore to aft so its face looks to port, with the glass's hole in it; u is metres
  // aft of its fore end, so the door stands at u = fore - mid.
  const farA = [far, fore];
  const farB = [far, aft];
  const doorU = fore - mid;
  const glassPts = stadiumPoints(doorU, DOOR.glass.half, DOOR.glass.foot, DOOR.glass.top);
  wall(add, shown(hallWall(true)), farA, farB, 0, high, { holes: [glassPts] });
  // The fore and aft walls, from the far wall to where they meet the core's, up to the core's
  // ceiling past the frame of the way in; the ceiling, at the core's height past the frame.
  wall(add, wallM, [end, fore], [far, fore], 0, high);
  wall(add, wallM, [far, aft], [end, aft], 0, high);
  wall(add, wallM, [end, fore], [way - 0.12, fore], high, CEIL);
  wall(add, wallM, [way - 0.12, aft], [end, aft], high, CEIL);
  flat(add, ceilingM, [[far, aft], [way, aft], [way, fore], [far, fore]], high, true);
  flat(add, ceilingM, [[way, aft], [end, aft], [end, fore], [way, fore]], CEIL + 0.005, true);
  // The floor, its port end following the core's round floor.
  const edge = [];
  for (let i = 0; i <= 10; i += 1) {
    const z = aft + ((fore - aft) * i) / 10;
    edge.push([CORE.at[0] - Math.sqrt(Math.max(0, CORE.r ** 2 - (z - CORE.at[1]) ** 2)), z]);
  }
  flat(add, shown(hallFloor()), [[far, aft], ...edge, [far, fore]], FLOOR);
  cargoPool(add);
  // The frame of the way in from the energy core: maroon, its jambs on the side walls, rising to
  // the core's ceiling (39's right edge).
  const wayOpen = { u0: PROUD, u1: fore - aft - PROUD, top: 2.55, r: 0.55 };
  arch(add, cel(TONE.way, { emissive: '#291C1D' }), [way, aft], [way, fore], CEIL, wayOpen, 0.24);
  for (const s of [-1, 1]) ribbon(add, ink, [way + s * 0.121, aft], [way + s * 0.121, fore], archPoints(wayOpen.u0, wayOpen.u1, 0, wayOpen.top, wayOpen.r, 8), 0.035, 0);
  // The riveted plate round the door, lighter than the wall (39).
  const platePts = archPoints(doorU - DOOR.plate.half, doorU + DOOR.plate.half, 0, DOOR.plate.top, DOOR.plate.half, 10);
  plate(add, cel(TONE.hallPlate, { emissive: '#41462A' }), farA, farB, platePts, 0.01, [glassPts]);
  ribbon(add, ink, farA, farB, platePts, 0.025, 0.012);
  const rivetM = cel("#5A5D35", { emissive: "#292C1D" });
  for (const side of [-1, 1]) {
    for (let y = 0.18; y < 2.12; y += 0.27) {
      stud(add, rivetM, 0.028, 0.035, onFar(doorU + side * 1.046, y, 0.025), [1, 0, 0], 7, 0.038);
    }
  }
  for (let i = 0; i <= 9; i += 1) {
    const angle = Math.PI * i / 9;
    stud(add, rivetM, 0.026, 0.032, onFar(doorU + Math.cos(angle) * 1.034, DOOR.plate.top - DOOR.plate.half + Math.sin(angle) * 1.046, 0.027), [1, 0, 0], 7, 0.036);
  }
  // The door: its orange arched leaf with the glass's hole in it, the splayed lines under the
  // glass, the riveted grey rim round the glass (39), and the hatch wheel at its latch side
  // (invention), which turns and leaves the door shut.
  const door = new THREE.Group();
  door.name = 'dodgers-cargo-door';
  zone.add(door);
  const bits = gather();
  const leafPts = archPoints(doorU - DOOR.half, doorU + DOOR.half, 0, DOOR.high, DOOR.half, 10);
  plate(bits.add, cel(TONE.leaf, { emissive: '#552817' }), farA, farB, leafPts, 0.03, [glassPts]);
  ribbon(bits.add, ink, farA, farB, leafPts, 0.03, 0.033);
  for (const s of [-1, -0.35, 0.35, 1]) ribbon(bits.add, ink, farA, farB, [[doorU + s * 0.22, DOOR.glass.foot - DOOR.rim], [doorU + s * 0.45, 0.04]], 0.02, 0.034);
  const rimOuter = stadiumPoints(doorU, DOOR.glass.half + DOOR.rim, DOOR.glass.foot - DOOR.rim, DOOR.glass.top + DOOR.rim);
  plate(bits.add, cel(TONE.rim, { emissive: '#20282D' }), farA, farB, rimOuter, 0.04, [glassPts]);
  ribbon(bits.add, ink, farA, farB, rimOuter, 0.018, 0.042, true);
  ribbon(bits.add, ink, farA, farB, glassPts, 0.018, 0.042, true);
  const rivetPale = cel("#929D99", { emissive: "#464C46" });
  for (const [u, v] of stadiumPoints(doorU, DOOR.glass.half + DOOR.rim / 2, DOOR.glass.foot - DOOR.rim / 2, DOOR.glass.top + DOOR.rim / 2, 7)) {
    stud(bits.add, rivetPale, 0.012, 0.012, onFar(u, v, 0.046), [1, 0, 0], 6, 0.018);
  }
  const wheelM = cel('#202419', { emissive: '#0B1009' });
  const wheelHub = cel('#22281E', { emissive: '#0C120A' });
  stud(bits.add, wheelM, 0.169, 0.025, [far + 0.047, DOOR.wheel.y, DOOR.wheel.z], [1, 0, 0], 16);
  stud(bits.add, wheelHub, 0.045, 0.072, [far + 0.075, DOOR.wheel.y, DOOR.wheel.z], [1, 0, 0], 10);
  bits.put(door, 'dodgers-cargo-door-leaf');
  const wheel = new THREE.Group();
  wheel.name = 'dodgers-cargo-wheel';
  wheel.position.set(far + 0.1, DOOR.wheel.y, DOOR.wheel.z);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(DOOR.wheel.r, 0.016, 6, 18).rotateY(Math.PI / 2), wheelM));
  for (let k = 0; k < 3; k += 1) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.02, 2 * DOOR.wheel.r, 0.022), wheelM);
    spoke.rotation.x = (k * Math.PI) / 3;
    wheel.add(spoke);
  }
  wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10).rotateZ(Math.PI / 2), wheelHub));
  door.add(wheel);
  // Set the pane behind the riveted face, with blue haze over the folded cartons.
  recessSides(bits.add, cel(TONE.rim, { emissive: '#20282D' }), farA, farB, glassPts, -0.12);
  bits.put(door, 'dodgers-cargo-glass-reveal');
  const paneGeometry = new THREE.ShapeGeometry(shapeOf(glassPts));
  const uv = paneGeometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, (uv.getX(i) - doorU + DOOR.glass.half) / (2 * DOOR.glass.half), (uv.getY(i) - DOOR.glass.foot) / (DOOR.glass.top - DOOR.glass.foot));
  }
  const pane = new THREE.Mesh(paneGeometry.applyMatrix4(onWall(farA, farB, -0.11)), shown(cargoGlaze(), { transparent: true, depthWrite: false }));
  pane.name = 'dodgers-cargo-glass';
  pane.renderOrder = 2;
  door.add(pane);

  add(lit(TONE.holdInside, { side: THREE.BackSide }), new THREE.BoxGeometry(2.3, 3.0, 2.42).translate(far - 1.15, 1.5, mid));
  addCartons(zone);
  // The CARGO HOLD sign right of the door, its red lamp under it on a rounded mount (39).
  const signZ = mid - 1.46;
  const sign = signBoard(0.66, 0.46, (pen, W, H) => {
    pen.fillStyle = TONE.signPlate;
    pen.fillRect(0, 0, W, H);
    inkRect(pen, 4, 4, W - 8, H - 8, 6, mix(TONE.signPlate, PAL.white, 0.25));
    const o = { fill: '#252D20', weight: 750 };
    fitted(pen, WORDS.cargo[0], W / 2, H * 0.32, H * 0.36, W * 0.8, o);
    fitted(pen, WORDS.cargo[1], W / 2, H * 0.72, H * 0.36, W * 0.8, o);
  });
  sign.name = 'dodgers-cargo-sign';
  sign.userData.words = WORDS.cargo.join(' ');
  sign.position.set(far + 0.052, 1.61, signZ);
  sign.rotation.y = Math.PI / 2;
  zone.add(sign);
  slab(add, cel(mix(TONE.signPlate, PAL.ink, 0.4)), 0.05, 0.50, 0.70, far + 0.02, 1.61, signZ);
  const mountU = fore - signZ;
  const mount = [[mountU - 0.18, 1.31], [mountU + 0.18, 1.31], [mountU + 0.18, 1.12], [mountU, 1.0], [mountU - 0.18, 1.12]];
  plate(add, cel(mix(TONE.hall, PAL.white, 0.15)), farA, farB, mount, 0.012);
  ribbon(add, ink, farA, farB, mount, 0.016, 0.014, true);
  const redLamp = new THREE.Mesh(new THREE.SphereGeometry(0.057, 12, 8), lit('#D43C42'));
  redLamp.position.set(far + 0.03, 1.14, signZ);
  redLamp.name = 'dodgers-cargo-lamp';
  zone.add(redLamp);
  stud(add, cel('#4A4130', { emissive: '#241E18' }), 0.081, 0.026, [far + 0.018, 1.14, signZ], [1, 0, 0], 12);
  knob(add, lit('#ED8683'), 0.015, [far + 0.073, 1.16, signZ + 0.016], 6, 4);
  // The rust-red pipes high on the far wall and down its aft corner, two thin ones down to the
  // sign, a third high toward the fore wall, and their elbows and flanges (39).
  const rustM = cel(TONE.rust, { emissive: '#3B281D' });
  const clampM = cel('#766151', { emissive: '#35291D' });
  const px = far + 0.07;
  const corner = aft + 0.12;
  const start = mid - DOOR.plate.half - 0.05;
  pipe(add, rustM, [px, 3.12, start], [px, 3.12, corner], 0.045);
  knob(add, rustM, 0.06, [px, 3.12, corner]);
  pipe(add, rustM, [px, 3.12, corner], [px, 0.25, corner], 0.045);
  knob(add, rustM, 0.06, [px, 0.25, corner]);
  pipe(add, rustM, [px, 0.25, corner], [far + 0.6, 0.25, corner], 0.045);
  for (const z of [signZ - 0.12, signZ + 0.12]) {
    pipe(add, rustM, [px, 3.12, z], [px, 1.86, z], 0.031, 8);
    stud(add, clampM, 0.05, 0.05, [px, 1.9, z], [0, 1, 0], 8);
  }
  for (const y of [2.6, 1.6, 0.8]) stud(add, rustM, 0.065, 0.05, [px, y, corner], [0, 1, 0], 10);
  stud(add, rustM, 0.065, 0.05, [px, 3.12, start], [0, 0, 1], 10);
  pipe(add, rustM, [px, 3.3, fore - 0.3], [px, 3.3, mid + DOOR.plate.half + 0.05], 0.035);
  // The brown box high on the aft wall by the corner, two pink lamps on its side toward the way
  // in, on a post with a clamp under it (39).
  const boxM = cel(TONE.box, { emissive: '#342823' });
  const panel = cel('#3B322C', { emissive: '#211B18' });
  const edgeM = cel('#796C52', { emissive: '#433A2B' });
  const bx = far + 0.88;
  slab(add, boxM, 0.94, 0.7, 0.40, bx, 2.26, aft + 0.20);
  slab(add, edgeM, 0.91, 0.035, 0.28, bx, 2.62, aft + 0.22);
  slab(add, panel, 0.76, 0.29, 0.025, bx, 2.36, aft + 0.41);
  slab(add, edgeM, 0.27, 0.048, 0.028, bx + 0.08, 2.28, aft + 0.426);
  for (const y of [2.43, 2.10]) {
    stud(add, panel, 0.093, 0.026, [bx + 0.474, y, aft + 0.23], [1, 0, 0], 12);
    const lens = new THREE.SphereGeometry(0.067, 12, 6);
    lens.scale(0.46, 1.32, 0.78).translate(bx + 0.492, y, aft + 0.23);
    add(cel('#AF6D7C', { emissive: '#8A495F' }), lens);
  }
  pipe(add, rustM, [bx, 0.73, aft + 0.043], [bx, 2.8, aft + 0.043], 0.045, 10);
  slab(add, clampM, 0.34, 0.14, 0.14, bx, 1.02, aft + 0.13);
  for (const side of [-1, 1]) {
    pipe(add, rustM, [bx, 1.02, aft + 0.13], [bx + side * 0.21, 1.02, aft + 0.13], 0.043, 8);
    knob(add, rustM, 0.049, [bx + side * 0.21, 1.02, aft + 0.13]);
    pipe(add, rustM, [bx + side * 0.21, 1.02, aft + 0.13], [bx + side * 0.21, 0.75, aft + 0.13], 0.043, 8);
  }

  // The near manifold is dark, with a separate case, mushroom valves, upright spindle and hose.
  const [mx, mz] = MACHINE.at;
  const front = mz - MACHINE.half[1];
  const machineM = cel(TONE.machine, { emissive: '#252820' });
  const machineLit = cel(TONE.machineLit, { emissive: '#393B2B' });
  const valve = cel('#575743', { emissive: '#303025' });
  const gasket = cel('#272E27', { emissive: '#18221D' });
  const hose = cel('#4B4D3B', { emissive: '#282A20' });
  slab(add, machineM, 2 * MACHINE.half[0], 1.0, fore - front, mx, 0.5, (fore + front) / 2);
  slab(add, machineLit, 2 * MACHINE.half[0] + 0.025, 0.065, fore - front + 0.025, mx, 1.01, (fore + front) / 2);
  slab(add, gasket, 0.62, 0.59, 0.028, mx, 0.52, front - 0.005);
  slab(add, valve, 0.53, 0.48, 0.025, mx, 0.52, front - 0.021);
  for (let k = 0; k < 5; k += 1) slab(add, gasket, 0.33, 0.019, 0.013, mx, 0.5 + 0.037 * k, front - 0.037);
  for (const side of [-1, 1]) stud(add, edgeM, 0.027, 0.018, [mx + side * 0.19, 0.34, front - 0.036], [0, 0, -1], 7);
  const spindle = mx - 0.28;
  pipe(add, machineM, [spindle, 1.04, mz], [spindle, 2.82, mz], 0.066, 12);
  for (const y of [1.55, 2.18, 2.62]) stud(add, machineLit, 0.112, 0.071, [spindle, y, mz], [0, 1, 0], 12);
  stud(add, valve, 0.145, 0.15, [spindle, 2.83, mz], [0, 1, 0], 16, 0.065);
  pipe(add, machineM, [spindle, 2.9, mz], [spindle, 2.9, fore], 0.075, 10);
  pipe(add, valve, [spindle - 0.12, 2.18, mz], [spindle + 0.13, 2.18, mz], 0.029, 8);
  for (const side of [-1, 1]) knob(add, machineLit, 0.053, [spindle + side * 0.13, 2.18, mz]);
  for (const x of [mx + 0.04, mx + 0.26]) {
    stud(add, valve, 0.056, 0.23, [x, 1.16, mz - 0.02], [0, 1, 0], 10);
    stud(add, gasket, 0.11, 0.045, [x, 1.27, mz - 0.02], [0, 1, 0], 12);
    add(machineLit, new THREE.SphereGeometry(0.1, 12, 6, 0, TAU, 0, Math.PI / 2).translate(x, 1.286, mz - 0.02));
  }
  const hosePath = new THREE.CatmullRomCurve3([
    V(mx + 0.27, 1.42, front + 0.04), V(mx + 0.29, 1.83, front + 0.025),
    V(mx + 0.15, 1.99, front + 0.015), V(mx + 0.02, 1.72, front + 0.015),
    V(mx - 0.13, 1.74, front + 0.025), V(spindle, 2.12, mz - 0.045),
  ]);
  add(hose, new THREE.TubeGeometry(hosePath, 32, 0.046, 8));
  for (let i = 1; i < 15; i += 1) {
    const p = i / 15;
    stud(add, valve, 0.058, 0.017, hosePath.getPointAt(p).toArray(), hosePath.getTangentAt(p).toArray(), 8);
  }
  const ladderX = mx - 0.53;
  for (const side of [-1, 1]) slab(add, machineM, 0.06, 2.7, 0.09, ladderX + side * 0.15, 2.15, fore - 0.05);
  for (const y of [1.42, 1.86, 2.3, 2.74, 3.18]) {
    slab(add, valve, 0.35, 0.14, 0.10, ladderX, y, fore - 0.056);
    for (const side of [-1, 1]) stud(add, machineLit, 0.022, 0.02, [ladderX + side * 0.105, y, fore - 0.115], [0, 0, -1], 7);
  }
  // Wall-mounted continuation of the manifold. Its shallow front clears the walking margin.
  const feed = fore - 0.045;
  const feeder = 1.94;
  slab(add, machineM, 1.16, 0.94, 0.084, feeder - 0.34, 0.47, feed);
  slab(add, valve, 1.18, 0.065, 0.089, feeder - 0.34, 0.96, feed);
  for (const x of [feeder - 0.76, feeder - 0.53]) {
    slab(add, gasket, 0.13, 2.1, 0.077, x, 2.49, feed);
    for (const y of [1.53, 2.17, 2.8, 3.28]) {
      slab(add, valve, 0.21, 0.108, 0.079, x, y, feed);
      stud(add, machineLit, 0.018, 0.012, [x, y, feed - 0.038], [0, 0, -1], 8);
    }
  }
  pipe(add, valve, [feeder, 1.0, feed], [feeder, 3.19, feed], 0.042, 10);
  for (const y of [1.81, 2.37, 3.05]) stud(add, machineLit, 0.071, 0.07, [feeder, y, fore - 0.015], [0, 1, 0], 10);
  const feedHose = new THREE.CatmullRomCurve3([
    V(feeder - 0.42, 1.03, feed), V(feeder - 0.40, 1.46, feed), V(feeder - 0.23, 1.54, feed),
    V(feeder - 0.11, 1.38, feed), V(feeder, 1.69, feed),
  ]);
  add(hose, new THREE.TubeGeometry(feedHose, 23, 0.041, 7));
  for (let i = 1; i < 8; i += 1) {
    const p = i / 8;
    stud(add, valve, 0.043, 0.018, feedHose.getPointAt(p).toArray(), feedHose.getTangentAt(p).toArray(), 8);
  }
  put(zone, 'dodgers-cargo');
  // The lamp: one, yellow, over the floor before the door, and an olive fill.
  const lamp = new THREE.PointLight('#E8D77D', 4.5, 4.7, 2);
  lamp.position.set(far + 1.22, high - 0.47, mid - 0.06);
  zone.add(lamp);
  zone.add(new THREE.HemisphereLight('#B7AD84', '#423B34', 0.38));
  return { wheel, redLamp };
}

///////////////
// The part
///////////////

export function build({ zones }) {
  return { ...passage(zones.passage), ...portbay(zones.portbay), ...cargo(zones.cargo) };
}

export const controls = [
  {
    id: 'cargo-door',
    part: 'dodgers-cargo-door',
    kind: 'wheel',
    label: 'Cargo hold door: turn its wheel (it stays shut)',
    seconds: 1.4,
    move(p, parts, state) {
      if (!parts?.wheel) return;
      parts.wheel.rotation.x = -((state?.count ?? 1) - 1 + p) * 2.4;
    },
  },
];

// The bay reflections drift in flight, and the cargo sign’s red lamp pulses.
export function idle(t, own, drive = {}) {
  if (!own) return;
  if (own.glaze) own.glaze.offset.x = (t * 0.02 * (drive.flight ?? 0)) % 1;
  if (own.redLamp) own.redLamp.scale.setScalar(0.85 + 0.15 * Math.sin(t * 2.2));
}
