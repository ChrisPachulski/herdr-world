// Duck Dodgers' ship's aft passage, port bay passage and cargo hold (stock.js, rooms), as the series
// draws them and, where it draws nothing, in the bridge's own vocabulary.
//
// The aft passage (18): the bridge's rear door opens on a short teal vestibule, and that on a teal
// cross passage running starboard to the transporter room and port to the port bay. 18 shows only
// the passage's far wall close behind the door, teal with a darker stepped panel, and its ceiling's
// seams; the rest is invention in the bridge's vocabulary: teal walls with darker panels, a ribbed
// ceiling with a flush light strip, rounded arches, dark blue ink lines.
//
// The port bay passage (38): blue, a row of six window bays along its outboard (port) wall, each a
// tall glass U rounded at the foot, the series' space seen through it; a pale band of light along
// the wall behind them, a dark bolted rail under them and a paler band at the foot of the wall; a
// slatted floor; the sign over the first bay, of which 38 shows only "PORT BA" (the Y is invention)
// on a frosted pennant. Its ceiling and inboard wall are invention, as the passage's.
//
// The cargo hold hall (39): yellow-lit and riveted, an olive wall framed in dark strips; on its far
// (starboard) wall the tall oval door, an orange leaf with a stadium of glass in a riveted grey rim,
// crates of pens stacked in the hold behind it, seen and not walked; the riveted plate round the
// door, the CARGO HOLD sign with its red light, rust-red pipes, a brown box with two pink lamps,
// and the machinery by the way in. The hold's door is shut and stays shut: its wheel, invention,
// turns when worked (control cargo-door, no act).
//
// Every area is closed: walls, ceiling, and the arches at its ends rise to the ceiling of the room
// beyond, so nothing of the hangar shows. Walls stand GAP back from the walked floor so the eye
// never meets them, and nothing stands out from a wall further than the eye allows. Static parts
// are merged into one mesh for each material, so each area costs a few draw calls.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS              the areas it builds and the doorways it owns
//   build({ zones })                builds into zones.passage, .portbay, .cargo; returns what idle moves
//   controls                        the cargo door's wheel
//   idle(t, own, drive)             the space in the bays drifts in flight, the red lamp breathes
import { THREE, canvasTex, mix } from '../../../storyboard/rig.js';
import { AREAS as PLAN, DOORWAYS as WAYS, PASSAGE, PORTBAY, CARGO, CORE, TRANSPORTER, BRIDGE, BRIEFING, BRIEF_DOOR } from './plan.js';
import { PAL, HAND, TAU, cel, lit, hand, hash } from './kit.js';

// The machinery in the cargo hold by the way in stands out from the fore wall into the hall, so the
// feet are kept off it; every other fitting stays within its wall's gap.
export const MACHINE = { at: [4.0, -25.12], half: [0.4, 0.27] };  // its footprint's middle and half its size
export const AREAS = [
  PLAN.passage,
  PLAN.portbay,
  { ...PLAN.cargo, blocks: [...(PLAN.cargo.blocks ?? []), { kind: 'rect', at: [MACHINE.at[0], MACHINE.at[1] - 0.12], half: [MACHINE.half[0] + 0.18, MACHINE.half[1] + 0.24] }] },
];
export const DOORWAYS = [WAYS.portbayArch, WAYS.cargoDoor];

///////////////
// Measurements
///////////////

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
// the sign over the first. Each is recessed into the wall, its glass a little in, space behind.
export const BAYS = { count: PORTBAY.bays, first: -8.4, pitch: 2.3, half: 0.65, foot: 1.05, top: 3.15, deep: 0.3 };
export const bayZ = (k) => BAYS.first - k * BAYS.pitch;
// The briefing room's doorway in the inboard wall, wide enough that its jambs keep clear of the
// briefing room's round floor; its doors are chambers.js's.
const BRIEF = { z: WAYS.briefingDoors.at[2], half: 1.3, top: 2.8, r: 0.6 };
// The briefing room's door wall stands a little out from this passage's inboard wall, so the passage
// closes round that door with a panel of its own just in front of it, floor to ceiling between the
// rails, the arch drawn on it and cut to the door's frame: `face` is where the panel stands, a hair
// inboard of the door's wall so its drawn arch and line stay as far from the eye as that wall,
// `ceil` where the passage's ceiling and ribs stop short of the room, and `reach` how far either
// side of the door the panel runs.
BRIEF.face = BRIEFING.at[0] + BRIEF_DOOR.out - 0.006;
BRIEF.ceil = BRIEFING.at[0] + BRIEF_DOOR.out + 0.002;
BRIEF.reach = BRIEF.half + 0.3;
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
  half: CARGO.door.wide / 2,
  high: CARGO.door.high,
  glass: { half: 0.6, foot: 0.36, top: 2.38 },
  plate: { half: 1.05, top: 3.05 },
  rim: 0.075,
  wheel: { z: HALL.mid + 0.88, y: 1.25, r: 0.14 },
};
// The hold behind the glass, seen and never walked, and the crates of pens stacked in it as 39
// shows them: [x, y, z, size].
export const HOLD = { x: [HALL.far - 2.3, HALL.far], z: [HALL.mid - 1.2, HALL.mid + 1.2], high: 2.9 };
export const CRATES = [
  [-1.0, 0.33, -27.35, 0.66], [-1.05, 0.33, -26.62, 0.66], [-1.6, 0.36, -26.95, 0.72],
  [-1.1, 0.99, -27.1, 0.64], [-1.25, 0.96, -26.4, 0.6], [-1.55, 1.6, -26.85, 0.62],
  [-1.15, 1.6, -27.5, 0.58], [-1.9, 1.12, -27.55, 0.7],
];

// The words the series letters on these walls.
export const WORDS = { portbay: 'PORT BAY', cargo: ['CARGO', 'HOLD'], crate: 'PENS' };

// The colours these rooms mix from the palette, each read off its frame.
const TONE = {
  passagePanel: mix(PAL.passage, PAL.passageDeep, 0.45),       // 18: the darker panels
  passageCeiling: mix(PAL.passageDeep, PAL.ink, 0.25),         // 18: the ceiling between its seams
  passageFloor: mix(PAL.passageDeep, PAL.passage, 0.35),
  passageRib: mix(PAL.passageDeep, PAL.passage, 0.2),
  passageArch: mix(PAL.passage, PAL.passageDeep, 0.3),
  passageStrip: mix(PAL.passage, PAL.white, 0.75),             // the flush light strips
  bayUpper: mix(PAL.portbay, PAL.portbayDeep, 0.45),           // 38: the wall behind the bays
  bayLower: mix(PAL.portbay, PAL.portbayLight, 0.25),          // 38: the paler band at the wall's foot
  bayRail: mix(PAL.portbayDeep, PAL.ink, 0.25),                // 38: the dark bolted rail
  bayBand: mix(PAL.portbayLight, PAL.white, 0.12),             // 38: the pale band of light behind the bays
  bayFloor: mix(PAL.portbayDeep, PAL.portbay, 0.22),           // 38: the slats
  bayFloorEdge: mix(PAL.portbay, PAL.portbayLight, 0.15),
  bayCeiling: mix(PAL.portbayDeep, PAL.ink, 0.4),
  bayReveal: mix(PAL.portbayDeep, PAL.ink, 0.15),
  bayArch: mix(PAL.portbay, PAL.portbayDeep, 0.6),
  bayGlass: mix(PAL.portbayLight, PAL.white, 0.5),
  bayStrip: mix(PAL.portbayLight, PAL.white, 0.7),
  sign: mix(PAL.portbayLight, PAL.white, 0.3),                 // 38: the sign's pale blue plate
  hall: mix(PAL.cargo, PAL.cargoDeep, 0.12),                   // 39: the olive-yellow wall
  hallStrip: mix(PAL.cargoDeep, PAL.ink, 0.12),                // 39: the dark strips framing it
  hallPlate: mix(PAL.cargo, PAL.white, 0.28),                  // 39: the riveted plate round the door
  hallFloor: mix(PAL.cargo, PAL.cargoDeep, 0.38),
  hallCeiling: mix(PAL.cargoDeep, PAL.ink, 0.45),
  leaf: PAL.cargoFrame,                                        // 39: the door's orange leaf
  rim: mix(PAL.tube, PAL.ink, 0.35),                           // 39: the dark grey rim round the glass
  rust: mix(PAL.cargoFrame, PAL.ink, 0.42),                    // 39: the rust-red pipes
  box: mix(PAL.cargoFrame, PAL.ink, 0.6),                      // 39: the brown box
  way: mix(PAL.cargoFrame, PAL.ink, 0.52),                     // 39: the maroon frame of the way in, at its right edge
  machine: mix(PAL.cargoDeep, PAL.ink, 0.35),                  // 39: the machinery by the way in
  machineLit: mix(PAL.cargoDeep, PAL.cargo, 0.35),
  crate: mix(PAL.cargoGlass, PAL.white, 0.45),                 // 39: the pale crates of pens
  crateInk: mix(PAL.cargoGlass, PAL.ink, 0.45),
  holdInside: mix(PAL.cargoGlass, PAL.ink, 0.55),
  signPlate: mix(PAL.cargoDeep, PAL.ink, 0.35),                // 39: the CARGO HOLD sign's dark plate
};

///////////////
// Building blocks
///////////////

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
function reveal(add, material, a, b, pts, deep) {
  const position = [];
  const normal = [];
  const uv = [];
  const list = [...pts, pts[0]];
  // The outline's own turning: counter-clockwise, its inside lies to the left of each edge.
  let area = 0;
  for (let i = 0; i + 1 < list.length; i += 1) area += list[i][0] * list[i + 1][1] - list[i + 1][0] * list[i][1];
  const turn = area > 0 ? 1 : -1;
  for (let i = 0; i + 1 < list.length; i += 1) {
    const [u0, v0] = list[i];
    const [u1, v1] = list[i + 1];
    const long = Math.hypot(u1 - u0, v1 - v0) || 1;
    const corners = [[u0, v0, 0], [u1, v1, 0], [u1, v1, -deep], [u0, v0, 0], [u1, v1, -deep], [u0, v0, -deep]];
    for (const k of turn > 0 ? [0, 1, 2, 3, 4, 5] : [0, 2, 1, 3, 5, 4]) {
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
function stud(add, material, r, long, [x, y, z], axis, around = 6) {
  const geometry = new THREE.CylinderGeometry(r, r, long, around);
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
function shown(texture, o = {}) {
  const material = lit('#FFFFFF', o);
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
  pen.fillStyle = PAL.cargoDeep;
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  pen.fillStyle = mix(PAL.cargo, PAL.white, 0.45);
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

// The passage's teal wall, one panel to a tile 2.6 m wide: a deeper kick at the foot, a darker
// panel stepped at its head and outlined in ink (18), seams between the tiles.
const passageWall = () => tile(2.6, PASSAGE.ceiling, 90, (pen, W, H, m) => {
  pen.fillStyle = PAL.passage;
  pen.fillRect(0, 0, W, H);
  flecks(pen, W, H, mix(PAL.passage, PAL.white, 0.25), 260, 11);
  pen.fillStyle = PAL.passageDeep;
  pen.fillRect(0, H - 0.22 * m, W, 0.22 * m);
  const [x0, x1, y0, y1, step] = [0.32 * m, W - 0.32 * m, H - 2.4 * m, H - 0.45 * m, 0.2 * m];
  pen.beginPath();
  [[x0, y1], [x0, y0 + step], [x0 + step, y0 + step], [x0 + step, y0], [x1 - step, y0], [x1 - step, y0 + step], [x1, y0 + step], [x1, y1]]
    .forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.closePath();
  pen.fillStyle = TONE.passagePanel;
  pen.fill();
  pen.strokeStyle = PAL.ink;
  pen.lineWidth = 3;
  pen.stroke();
  pen.fillStyle = PAL.ink;
  pen.fillRect(0, H - 0.22 * m - 2, W, 3);
  pen.fillRect(0, 0, 2, H);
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
const bayWall = (band) => tile(BAYS.pitch, PORTBAY.ceiling, 80, (pen, W, H, m) => {
  pen.fillStyle = TONE.bayUpper;
  pen.fillRect(0, 0, W, H);
  flecks(pen, W, H, mix(TONE.bayUpper, PAL.white, 0.18), 360, 41);
  pen.fillStyle = TONE.bayLower;
  pen.fillRect(0, H - 0.8 * m, W, 0.8 * m);
  if (band) {
    pen.fillStyle = TONE.bayBand;
    pen.fillRect(0.06 * m, H - 2.88 * m, W - 0.12 * m, 0.44 * m);
  } else {
    pen.fillStyle = mix(TONE.bayUpper, PAL.portbayDeep, 0.4);
    pen.fillRect(0.3 * m, H - 2.9 * m, W - 0.6 * m, 1.6 * m);
    inkRect(pen, 0.3 * m, H - 2.9 * m, W - 0.6 * m, 1.6 * m, 3);
  }
  pen.fillStyle = PAL.ink;
  pen.fillRect(0, H - 0.8 * m - 1, W, 2);
});
// The slatted floor (38): dark blue slats across the passage between paler strips by the walls; a
// tile spans the passage from wall to wall.
const bayFloor = () => tile(BAY.outboard - BAY.inboard, 0.62, 80, (pen, W, H, m) => {
  pen.fillStyle = TONE.bayFloorEdge;
  pen.fillRect(0, 0, W, H);
  const edge = (GAP + 0.12) * m;
  pen.fillStyle = TONE.bayFloor;
  pen.fillRect(edge, 0, W - 2 * edge, H);
  flecks(pen, W, H, mix(TONE.bayFloor, PAL.white, 0.2), 200, 53);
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
  pen.fillStyle = mix(TONE.bayRail, PAL.white, 0.25);
  pen.beginPath();
  pen.arc(W / 2, H / 2, H * 0.16, 0, TAU);
  pen.fill();
  pen.fillStyle = PAL.ink;
  pen.fillRect(W / 2 - H * 0.12, H / 2 - 1, H * 0.24, 2);
});
// What the bays look out on: the series' deep blue space, pale specks and soft four-pointed stars,
// one of them green (24, 29).
function space() {
  const texture = canvasTex(256, 448, (pen, W, H) => {
    const sky = pen.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, mix(PAL.space, PAL.ink, 0.45));
    sky.addColorStop(1, PAL.space);
    pen.fillStyle = sky;
    pen.fillRect(0, 0, W, H);
    flecks(pen, W, H, mix(PAL.space, PAL.white, 0.6), 160, 61);
    flecks(pen, W, H, PAL.white, 30, 67);
    for (let i = 0; i < 4; i += 1) {
      const [x, y, s] = [hash(71 + i) * W, hash(73 + i) * H, 6 + hash(79 + i) * 8];
      pen.fillStyle = i === 2 ? PAL.limeLit : mix(PAL.portbayLight, PAL.white, 0.6);
      pen.beginPath();
      pen.moveTo(x, y - s);
      pen.quadraticCurveTo(x, y, x + s, y);
      pen.quadraticCurveTo(x, y, x, y + s);
      pen.quadraticCurveTo(x, y, x - s, y);
      pen.quadraticCurveTo(x, y, x, y - s);
      pen.fill();
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

// The cargo hold's olive wall (39), a tile 1.4 m wide: dark strips framing it, riveted along.
const hallWall = () => tile(1.4, CARGO.ceiling, 80, (pen, W, H, m) => {
  pen.fillStyle = TONE.hall;
  pen.fillRect(0, 0, W, H);
  flecks(pen, W, H, mix(TONE.hall, PAL.white, 0.22), 260, 83);
  flecks(pen, W, H, PAL.cargoDeep, 120, 89);
  const strip = 0.13 * m;
  pen.fillStyle = TONE.hallStrip;
  pen.fillRect(0, 0, strip, H);
  for (const y of [0.95, 2.4, 3.45]) pen.fillRect(0, H - y * m - strip / 2, W, strip);
  pen.fillRect(0, H - 0.18 * m, W, 0.18 * m);
  pen.fillStyle = PAL.ink;
  pen.fillRect(strip, 0, 2, H);
  for (let y = 0.2; y < CARGO.ceiling; y += 0.19) rivet(pen, strip / 2, H - y * m, 3.2);
  for (const y of [0.95, 2.4, 3.45]) for (let x = 0.24; x < 1.4; x += 0.19) rivet(pen, x * m, H - y * m, 3.2);
});
const hallFloor = () => tile(1.2, 1.2, 70, (pen, W, H) => {
  pen.fillStyle = TONE.hallFloor;
  pen.fillRect(0, 0, W, H);
  flecks(pen, W, H, mix(TONE.hallFloor, PAL.white, 0.25), 220, 97);
  flecks(pen, W, H, PAL.cargoDeep, 160, 101);
  pen.fillStyle = PAL.ink;
  pen.fillRect(0, 0, 2, H);
  pen.fillRect(0, 0, W, 2);
  for (const [x, y] of [[7, 7], [W - 7, 7], [7, H - 7], [W - 7, H - 7]]) rivet(pen, x, y, 2.6);
});
const hallCeiling = () => tile(1.4, 1.9, 50, (pen, W, H, m) => {
  pen.fillStyle = TONE.hallCeiling;
  pen.fillRect(0, 0, W, H);
  pen.fillStyle = mix(TONE.hallCeiling, PAL.cargoDeep, 0.5);
  pen.fillRect(0, 0, 0.13 * m, H);
  pen.fillRect(0, 0, W, 0.13 * m);
});
// A crate of pens, every face alike (39): pale, taped corner to corner, PENS lettered on it.
const crateFace = () => canvasTex(192, 192, (pen, W, H) => {
  pen.fillStyle = TONE.crate;
  pen.fillRect(0, 0, W, H);
  pen.strokeStyle = mix(TONE.crate, PAL.ink, 0.25);
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(8, 8);
  pen.lineTo(W - 8, H - 8);
  pen.moveTo(W - 8, 8);
  pen.lineTo(8, H - 8);
  pen.stroke();
  fitted(pen, WORDS.crate, W / 2, H * 0.5, 70, W * 0.8, { fill: TONE.crateInk, weight: 700 });
  inkRect(pen, 2, 2, W - 4, H - 4, 4, TONE.crateInk);
});

// A board with its face drawn on a canvas, lit so its lettering always reads.
function signBoard(w, h, draw) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), shown(canvasTex(Math.round(w * 320), Math.round(h * 320), draw)));
}

///////////////
// The aft passage
///////////////

function passage(zone) {
  const { add, put } = gather();
  const high = PASSAGE.ceiling;
  const wallM = painted(passageWall());
  const ceilingM = painted(passageCeiling());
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
  flat(add, strip, [[-0.09, fore], [0.09, fore], [0.09, VEST.door - 0.2], [-0.09, VEST.door - 0.2]], high - 0.006, true);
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
  const stepped = [[u - 0.8, 0.22], [u + 0.8, 0.22], [u + 0.8, 1.9], [u + 0.55, 1.9], [u + 0.55, 2.45], [u - 0.55, 2.45], [u - 0.55, 1.9], [u - 0.8, 1.9]];
  plate(add, cel(mix(TONE.passagePanel, PAL.passageDeep, 0.5)), ...facing, stepped, 0.012);
  ribbon(add, ink, ...facing, stepped, 0.03, 0.016, true);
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
  const lamp = new THREE.PointLight(mix(PAL.passage, PAL.white, 0.65), 5.5, 13, 1);
  lamp.position.set(0, high - 0.35, mid);
  zone.add(lamp);
  zone.add(new THREE.HemisphereLight(mix(PAL.passage, PAL.white, 0.5), PAL.passageDeep, 1.1));
  return {};
}

///////////////
// The port bay passage
///////////////

function portbay(zone) {
  const { add, put } = gather();
  const high = PORTBAY.ceiling;
  const outerT = bayWall(true);
  const outer = painted(outerT);
  const inner = painted(bayWall(false));
  const floorT = bayFloor();
  const ceilingT = bayCeiling();
  const railT = bayRail();
  const railM = painted(railT);
  const archM = cel(TONE.bayArch);
  const revealM = cel(TONE.bayReveal);
  const ribM = cel(mix(TONE.bayCeiling, PAL.portbay, 0.3));
  const ink = lit(PAL.ink, { side: THREE.DoubleSide });
  const pale = lit(TONE.bayStrip);
  const { inboard, outboard, fore, aft } = BAY;
  const port = ARCH.x - ARCH.deep / 2;
  // The outboard wall runs aft to fore, so its face looks inboard; u is metres forward of its aft
  // end. Its tiles are set so each bay stands in the middle of one.
  const outA = [outboard, aft];
  const outB = [outboard, fore];
  const uOf = (z) => z - aft;
  outerT.offset.x = 0.5 - ((uOf(bayZ(0)) / BAYS.pitch) % 1);
  const bays = Array.from({ length: BAYS.count }, (_, k) => uPoints(uOf(bayZ(k)), BAYS.half, BAYS.foot, BAYS.top));
  wall(add, outer, outA, outB, 0, high, { holes: bays });
  // The inboard wall, fore to aft so its face looks outboard, with the briefing room's doorway in
  // an arched frame.
  const inA = [inboard, CROSS.aft];
  const inB = [inboard, aft];
  const briefU = CROSS.aft - BRIEF.z;
  wall(add, inner, inA, inB, 0, high, { ways: [{ u0: briefU - BRIEF.half, u1: briefU + BRIEF.half, top: BRIEF.top, r: BRIEF.r }] });
  // The briefing room's round floor comes within 0.2 m of this wall and its own flat door wall
  // stands just outboard of it, framed as the room's (chambers.js): the arched hole in this wall is
  // the door's recess, with no raised surround of its own, since any surround here would stand in
  // front of that door wall as seen from the room.
  const briefA = [inboard, BRIEF.z + BRIEF.reach];
  const briefB = [inboard, BRIEF.z - BRIEF.reach];
  const [fw, fh] = BRIEF_DOOR.frame;
  const out = BRIEF.face - inboard;
  const around = (pts) => [pts[0], [briefU - fw, 0], [briefU - fw, fh], [briefU + fw, fh], [briefU + fw, 0], ...pts.slice(1)];
  plate(add, inner, inA, inB, around([[briefU - BRIEF.reach, 0], [briefU + BRIEF.reach, 0], [briefU + BRIEF.reach, high], [briefU - BRIEF.reach, high]]), out);
  const archLine = archPoints(briefU - BRIEF.half, briefU + BRIEF.half, 0, BRIEF.top, BRIEF.r, 8);
  plate(add, archM, inA, inB, around([archLine[0], archLine[archLine.length - 1], ...archLine.slice(1, -1).reverse()]), out + 0.003);
  ribbon(add, ink, inA, inB, archLine, 0.04, out + 0.005);
  for (const s of [-1, 1]) {
    const side = new THREE.PlaneGeometry(out, high).rotateY(s > 0 ? 0 : Math.PI).translate((inboard + BRIEF.face) / 2, high / 2, BRIEF.z + s * BRIEF.reach);
    add(inner, side);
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
  flat(add, painted(floorT), [[port, fore], [outboard, fore], ...edge, [inboard, CROSS.aft], [port, CROSS.aft]], FLOOR);
  ceilingT.offset.x = -inboard / (outboard - inboard);
  // The ceiling and its ribs stop at the panel round the briefing room's door, so none of them
  // reaches past that door's wall into the room.
  const notch = [[inboard, briefA[1]], [BRIEF.ceil, briefA[1]], [BRIEF.ceil, briefB[1]], [inboard, briefB[1]]];
  flat(add, painted(ceilingT), [[port, CROSS.aft], [inboard, CROSS.aft], ...notch, [inboard, aft], [outboard, aft], [outboard, fore], [port, fore]], high, true);
  for (let k = 0; k <= BAYS.count; k += 1) {
    const z = bayZ(k) + BAYS.pitch / 2;
    const x0 = Math.abs(z - BRIEF.z) <= BRIEF.reach + 0.07 ? BRIEF.ceil : inboard;
    slab(add, ribM, outboard - x0, 0.08, 0.14, (outboard + x0) / 2, high - 0.04, z);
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
  rail(inA, [inboard, briefA[1]]);
  rail([inboard, briefB[1]], inB);
  // The window bays: the recess round each, ink round its edge and a pale line inside it (38), the
  // glass, and the space behind, each its own mesh so they can be counted.
  const glass = lit(TONE.bayGlass, { opacity: 0.16, depthWrite: false });
  const sky = space();
  const view = shown(sky);
  const windows = [];
  bays.forEach((outline, k) => {
    reveal(add, revealM, outA, outB, outline, BAYS.deep);
    ribbon(add, ink, outA, outB, outline, 0.04, 0.004, true);
    ribbon(add, pale, outA, outB, uPoints(uOf(bayZ(k)), BAYS.half - 0.07, BAYS.foot + 0.07, BAYS.top - 0.07), 0.022, -0.05);
    const pane = new THREE.Mesh(new THREE.ShapeGeometry(shapeOf(outline)).applyMatrix4(onWall(outA, outB, -0.06)), glass);
    pane.name = 'dodgers-portbay-glass';
    pane.renderOrder = 2;
    zone.add(pane);
    const back = new THREE.PlaneGeometry(2 * BAYS.half + 0.04, BAYS.top - BAYS.foot + 0.04);
    back.translate(uOf(bayZ(k)), (BAYS.foot + BAYS.top) / 2, 0).applyMatrix4(onWall(outA, outB, -BAYS.deep));
    const win = new THREE.Mesh(back, view);
    win.name = 'dodgers-portbay-bay';
    win.userData.bay = k;
    zone.add(win);
    windows.push(win);
  });
  // The sign over the first bay, PORT BAY hand-lettered on its pale blue plate (38 shows "PORT BA";
  // the Y is invention), and the frosted pennant it hangs on, pointing down over the bay.
  const signZ = bayZ(0) + 0.1;
  const pennant = [[uOf(signZ) - 0.82, 2.45], [uOf(signZ) + 0.82, 2.45], [uOf(signZ), 1.0]];
  plate(add, lit(mix(TONE.bayGlass, PAL.white, 0.4), { opacity: 0.22, depthWrite: false }), outA, outB, pennant, 0.045);
  ribbon(add, lit(mix(PAL.portbayLight, PAL.white, 0.5)), outA, outB, pennant, 0.018, 0.047, true);
  const sign = signBoard(1.66, 0.42, (pen, W, H) => {
    pen.fillStyle = TONE.sign;
    pen.fillRect(0, 0, W, H);
    inkRect(pen, 3, 3, W - 6, H - 6, 5, mix(PAL.portbayDeep, PAL.ink, 0.3));
    fitted(pen, WORDS.portbay, W / 2, H * 0.55, H * 0.66, W * 0.84, { fill: mix(PAL.ink, PAL.magenta, 0.15) });
  });
  sign.name = 'dodgers-portbay-sign';
  sign.userData.words = WORDS.portbay;
  sign.position.set(outboard - 0.052, 2.66, signZ);
  sign.rotation.y = -Math.PI / 2;
  zone.add(sign);
  slab(add, cel(mix(PAL.portbayDeep, PAL.ink, 0.2)), 0.04, 0.46, 1.7, outboard - 0.02, 2.66, signZ);
  put(zone, 'dodgers-portbay');
  // The lamp: one, high over the middle of the passage, and a blue fill.
  const lamp = new THREE.PointLight(PAL.portbayLight, 6, 15, 1);
  lamp.position.set(PORTBAY.at[0], high - 0.4, PORTBAY.at[1] + 1.5);
  zone.add(lamp);
  zone.add(new THREE.HemisphereLight(mix(PAL.portbayLight, PAL.white, 0.4), PAL.portbayDeep, 1.1));
  return { sky, windows };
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
  const wallM = painted(hallWall());
  const ceilingM = painted(hallCeiling());
  const ink = lit(PAL.ink, { side: THREE.DoubleSide });
  const { far, fore, aft, way, end, mid } = HALL;
  // The far wall, fore to aft so its face looks to port, with the glass's hole in it; u is metres
  // aft of its fore end, so the door stands at u = fore - mid.
  const farA = [far, fore];
  const farB = [far, aft];
  const doorU = fore - mid;
  const glassPts = stadiumPoints(doorU, DOOR.glass.half, DOOR.glass.foot, DOOR.glass.top);
  wall(add, wallM, farA, farB, 0, high, { holes: [glassPts] });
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
  flat(add, painted(hallFloor()), [[far, aft], ...edge, [far, fore]], FLOOR);
  // The pool of yellow light on the floor before the door (39).
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), lit(mix(PAL.yellow, PAL.cargo, 0.35), { opacity: 0.42, depthWrite: false }));
  pool.scale.set(1.25, 1, 0.95);
  pool.position.set(far + 1.55, 0.002, mid + 0.1);
  pool.name = 'dodgers-cargo-pool';
  zone.add(pool);
  // The frame of the way in from the energy core: maroon, its jambs on the side walls, rising to
  // the core's ceiling (39's right edge).
  const wayOpen = { u0: PROUD, u1: fore - aft - PROUD, top: 2.55, r: 0.55 };
  arch(add, cel(TONE.way), [way, aft], [way, fore], CEIL, wayOpen, 0.24);
  for (const s of [-1, 1]) ribbon(add, ink, [way + s * 0.121, aft], [way + s * 0.121, fore], archPoints(wayOpen.u0, wayOpen.u1, 0, wayOpen.top, wayOpen.r, 8), 0.035, 0);
  // The riveted plate round the door, lighter than the wall (39).
  const platePts = archPoints(doorU - DOOR.plate.half, doorU + DOOR.plate.half, 0, DOOR.plate.top, DOOR.plate.half, 10);
  plate(add, cel(TONE.hallPlate), farA, farB, platePts, 0.01, [glassPts]);
  ribbon(add, ink, farA, farB, platePts, 0.025, 0.012);
  const rivetM = cel(mix(PAL.cargoDeep, PAL.ink, 0.2));
  for (let i = 0; i < 13; i += 1) {
    const [u, v] = platePts[Math.round((i / 12) * (platePts.length - 1))];
    stud(add, rivetM, 0.022, 0.02, onFar(u + (u < doorU ? 0.09 : -0.09), Math.max(0.15, v - 0.08), 0.02), [1, 0, 0]);
  }
  // The door: its orange arched leaf with the glass's hole in it, the splayed lines under the
  // glass, the riveted grey rim round the glass (39), and the hatch wheel at its latch side
  // (invention), which turns and leaves the door shut.
  const door = new THREE.Group();
  door.name = 'dodgers-cargo-door';
  zone.add(door);
  const bits = gather();
  const leafPts = archPoints(doorU - DOOR.half, doorU + DOOR.half, 0, DOOR.high, DOOR.half, 10);
  plate(bits.add, cel(TONE.leaf), farA, farB, leafPts, 0.03, [glassPts]);
  ribbon(bits.add, ink, farA, farB, leafPts, 0.03, 0.033);
  for (const s of [-1, -0.35, 0.35, 1]) ribbon(bits.add, ink, farA, farB, [[doorU + s * 0.22, DOOR.glass.foot - DOOR.rim], [doorU + s * 0.45, 0.04]], 0.02, 0.034);
  const rimOuter = stadiumPoints(doorU, DOOR.glass.half + DOOR.rim, DOOR.glass.foot - DOOR.rim, DOOR.glass.top + DOOR.rim);
  plate(bits.add, cel(TONE.rim), farA, farB, rimOuter, 0.04, [glassPts]);
  ribbon(bits.add, ink, farA, farB, rimOuter, 0.018, 0.042, true);
  ribbon(bits.add, ink, farA, farB, glassPts, 0.018, 0.042, true);
  const rivetPale = cel(mix(TONE.rim, PAL.white, 0.45));
  for (const [u, v] of stadiumPoints(doorU, DOOR.glass.half + DOOR.rim / 2, DOOR.glass.foot - DOOR.rim / 2, DOOR.glass.top + DOOR.rim / 2, 7)) {
    stud(bits.add, rivetPale, 0.014, 0.012, onFar(u, v, 0.046), [1, 0, 0]);
  }
  stud(bits.add, cel(TONE.rim), 0.03, 0.08, [far + 0.06, DOOR.wheel.y, DOOR.wheel.z], [1, 0, 0], 10);
  bits.put(door, 'dodgers-cargo-door-leaf');
  const wheel = new THREE.Group();
  wheel.name = 'dodgers-cargo-wheel';
  wheel.position.set(far + 0.1, DOOR.wheel.y, DOOR.wheel.z);
  const wheelM = cel(mix(PAL.cargoFrame, PAL.ink, 0.3));
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(DOOR.wheel.r, 0.016, 6, 18).rotateY(Math.PI / 2), wheelM));
  for (let k = 0; k < 3; k += 1) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.02, 2 * DOOR.wheel.r, 0.022), wheelM);
    spoke.rotation.x = (k * Math.PI) / 3;
    wheel.add(spoke);
  }
  wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10).rotateZ(Math.PI / 2), cel(TONE.rim)));
  door.add(wheel);
  // The glass, with two streaks of glare, and the hold behind it: a closed room of its own with
  // the crates of pens stacked in it, seen through the glass and never walked.
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(shapeOf(glassPts)).applyMatrix4(onWall(farA, farB, 0.015)), lit(PAL.cargoGlass, { opacity: 0.36, depthWrite: false }));
  pane.name = 'dodgers-cargo-glass';
  pane.renderOrder = 2;
  door.add(pane);
  const glare = lit(PAL.white, { opacity: 0.3, depthWrite: false });
  for (const [s, w] of [[-0.18, 0.09], [0.05, 0.05]]) {
    const streak = [[doorU + s - w, DOOR.glass.foot + 0.5], [doorU + s, DOOR.glass.foot + 0.5], [doorU + s + 0.35, DOOR.glass.top - 0.4], [doorU + s + 0.35 - w, DOOR.glass.top - 0.4]];
    const shine = new THREE.Mesh(new THREE.ShapeGeometry(shapeOf(streak)).applyMatrix4(onWall(farA, farB, 0.02)), glare);
    shine.renderOrder = 3;
    door.add(shine);
  }
  const [hx0, hx1] = HOLD.x;
  const [hz0, hz1] = HOLD.z;
  add(cel(TONE.holdInside, { side: THREE.BackSide }), new THREE.BoxGeometry(hx1 - hx0, HOLD.high, hz1 - hz0).translate((hx0 + hx1) / 2 - 0.02, HOLD.high / 2 - 0.01, (hz0 + hz1) / 2));
  const crateM = cel('#FFFFFF', { map: crateFace() });
  const crates = new THREE.Group();
  crates.name = 'dodgers-cargo-crates';
  zone.add(crates);
  CRATES.forEach(([x, y, z, s], i) => {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateM);
    crate.position.set(x, y, z);
    crate.rotation.y = (hash(i + 5) - 0.5) * 0.3;
    crate.name = 'dodgers-crate';
    crates.add(crate);
  });
  // The CARGO HOLD sign right of the door, its red lamp under it on a rounded mount (39).
  const signZ = mid - 1.5;
  const sign = signBoard(0.6, 0.42, (pen, W, H) => {
    pen.fillStyle = TONE.signPlate;
    pen.fillRect(0, 0, W, H);
    inkRect(pen, 4, 4, W - 8, H - 8, 6, mix(TONE.signPlate, PAL.white, 0.25));
    const o = { fill: mix(PAL.cream, PAL.white, 0.4), weight: 700 };
    fitted(pen, WORDS.cargo[0], W / 2, H * 0.32, H * 0.36, W * 0.8, o);
    fitted(pen, WORDS.cargo[1], W / 2, H * 0.72, H * 0.36, W * 0.8, o);
  });
  sign.name = 'dodgers-cargo-sign';
  sign.userData.words = WORDS.cargo.join(' ');
  sign.position.set(far + 0.045, 1.55, signZ);
  sign.rotation.y = Math.PI / 2;
  zone.add(sign);
  slab(add, cel(mix(TONE.signPlate, PAL.ink, 0.4)), 0.035, 0.46, 0.64, far + 0.02, 1.55, signZ);
  const mountU = fore - signZ;
  const mount = [[mountU - 0.18, 1.31], [mountU + 0.18, 1.31], [mountU + 0.18, 1.12], [mountU, 1.0], [mountU - 0.18, 1.12]];
  plate(add, cel(mix(TONE.hall, PAL.white, 0.15)), farA, farB, mount, 0.012);
  ribbon(add, ink, farA, farB, mount, 0.016, 0.014, true);
  const redLamp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), lit(PAL.red));
  redLamp.position.set(far + 0.03, 1.14, signZ);
  redLamp.name = 'dodgers-cargo-lamp';
  zone.add(redLamp);
  // The rust-red pipes high on the far wall and down its aft corner, two thin ones down to the
  // sign, a third high toward the fore wall, and their elbows and flanges (39).
  const rustM = cel(TONE.rust);
  const px = far + 0.07;
  const corner = aft + 0.12;
  const start = mid - DOOR.plate.half - 0.05;
  pipe(add, rustM, [px, 3.12, start], [px, 3.12, corner], 0.045);
  knob(add, rustM, 0.06, [px, 3.12, corner]);
  pipe(add, rustM, [px, 3.12, corner], [px, 0.25, corner], 0.045);
  knob(add, rustM, 0.06, [px, 0.25, corner]);
  pipe(add, rustM, [px, 0.25, corner], [far + 0.6, 0.25, corner], 0.045);
  for (const z of [signZ - 0.12, signZ + 0.12]) {
    pipe(add, rustM, [px, 3.12, z], [px, 1.82, z], 0.018, 6);
    knob(add, rustM, 0.03, [px, 1.82, z], 6, 4);
  }
  for (const y of [2.6, 1.6, 0.8]) stud(add, rustM, 0.065, 0.05, [px, y, corner], [0, 1, 0], 10);
  stud(add, rustM, 0.065, 0.05, [px, 3.12, start], [0, 0, 1], 10);
  pipe(add, rustM, [px, 3.3, fore - 0.3], [px, 3.3, mid + DOOR.plate.half + 0.05], 0.035);
  // The brown box high on the aft wall by the corner, two pink lamps on its side toward the way
  // in, on a post with a clamp under it (39).
  const boxM = cel(TONE.box);
  const bx = far + 0.75;
  slab(add, boxM, 0.7, 0.55, 0.32, bx, 2.18, aft + 0.16);
  slab(add, cel(mix(TONE.box, PAL.ink, 0.5)), 0.5, 0.08, 0.01, bx, 2.24, aft + 0.325);
  slab(add, cel(mix(TONE.box, PAL.white, 0.2)), 0.12, 0.04, 0.012, bx + 0.1, 2.27, aft + 0.328);
  for (const y of [2.32, 2.05]) stud(add, lit(PAL.pinkLight), 0.065, 0.02, [bx + 0.355, y, aft + 0.17], [1, 0, 0], 14);
  pipe(add, boxM, [bx, 0, aft + 0.04], [bx, 1.9, aft + 0.04], 0.03);
  slab(add, boxM, 0.2, 0.08, 0.08, bx, 1.15, aft + 0.06);
  for (const s of [-1, 1]) slab(add, boxM, 0.05, 0.22, 0.08, bx + s * 0.08, 1.03, aft + 0.06);
  // The machinery by the way in, against the fore wall, drawn with its edges though it stands in
  // the hall's shadow: a cabinet, a column with a coiled hose looping down its front, mushroom
  // valves on top (39's left).
  const [mx, mz] = MACHINE.at;
  const front = MACHINE.at[1] - MACHINE.half[1];
  const machineM = cel(TONE.machine);
  const machineLit = cel(TONE.machineLit);
  slab(add, machineM, 2 * MACHINE.half[0], 1.15, fore - front, mx, 0.575, (fore + front) / 2);
  slab(add, machineLit, 2 * MACHINE.half[0] + 0.04, 0.06, fore - front + 0.04, mx, 1.18, (fore + front) / 2);
  slab(add, machineLit, 2 * MACHINE.half[0] - 0.16, 0.7, 0.012, mx, 0.55, front - 0.006);
  pipe(add, machineM, [mx - 0.12, 1.2, mz], [mx - 0.12, 2.7, mz], 0.09, 10);
  knob(add, machineLit, 0.12, [mx - 0.12, 2.72, mz], 10, 6);
  pipe(add, machineM, [mx - 0.12, 2.72, mz], [mx - 0.12, 2.72, fore], 0.05);
  for (const s of [-1, 1]) {
    pipe(add, machineLit, [mx + s * 0.22, 1.21, mz], [mx + s * 0.22, 1.45, mz], 0.025, 6);
    add(machineLit, new THREE.SphereGeometry(0.085, 10, 5, 0, TAU, 0, Math.PI / 2).translate(mx + s * 0.22, 1.45, mz));
  }
  const coil = [];
  for (let i = 0; i <= 40; i += 1) {
    const a = (i / 40) * TAU * 2.2;
    coil.push(V(mx + 0.06 + 0.13 * Math.cos(a), 2.25 - (i / 40) * 0.85, front - 0.06 + 0.1 * Math.sin(a)));
  }
  add(cel(mix(TONE.machineLit, PAL.cargo, 0.3)), new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 60, 0.035, 6));
  stud(add, rustM, 0.11, 0.04, [mx + 0.25, 0.85, front - 0.02], [0, 0, -1], 14);
  put(zone, 'dodgers-cargo');
  // The lamp: one, yellow, over the floor before the door, and an olive fill.
  const lamp = new THREE.PointLight(mix(PAL.yellow, PAL.cargo, 0.25), 6, 11, 1);
  lamp.position.set(far + 1.7, high - 0.45, mid);
  zone.add(lamp);
  zone.add(new THREE.HemisphereLight(mix(PAL.cargo, PAL.white, 0.3), PAL.cargoDeep, 0.9));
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

// The space in the bays drifts aft while the ship flies; the red lamp under the cargo sign breathes.
export function idle(t, own, drive = {}) {
  if (!own) return;
  if (own.sky) own.sky.offset.x = (t * 0.02 * (drive.flight ?? 0)) % 1;
  if (own.redLamp) own.redLamp.scale.setScalar(0.85 + 0.15 * Math.sin(t * 2.2));
}
