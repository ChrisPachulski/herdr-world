// The Mule's spine and what opens off it: the stair up from the crew room and the passage aft
// along the spine (area spine), the drop trunk and ladder down into the walked-in pod P1 (area
// pod), and the engine bay at the stern (area engine).
//
// The passage is a cargo module's aisle, as a space freighter's is (frames 33, 34): aluminium
// frames every metre tied by longerons, cream stowage bags strapped in racks between the frames
// behind white strap nets, conduit, a cable tray and an orange flex duct overhead, strip lamps at
// the wall tops, and a row of portholes on each flank at eye height. Its floor carries the pods'
// drop trunks to port: P1's stands open in a yellow frame, its lid up with a porthole, a lever and
// the OPENING HATCH placard (35), grab rails over the ladder's head; P3's and P5's are shut and
// stencilled. At its aft end the pressure door to the engine bay stands folded back against the
// bulkhead, its lever on the jamb.
//
// P1 is fitted out as an aircraft's hold is (27-31): a roller-track floor with tie-down rails, two
// pallets on wooden skids wrapped in black sheeting under white strap nets, bags racked on the
// aft wall and high on the outboard wall, red webbing seats folded down on the inboard wall,
// quilted blankets on the walls and the ceiling between the ribs, an extinguisher and the life
// raft, strip lights, the ladder up the trunk, and the forward end door standing open on its
// hinges with the deck seen below through the hull's own open pod door.
//
// The engine bay has no frame of its own; it is designed: the centre engine's turbopump on its
// plinth inside a striped guard rail, the feed lines down from the spine's tanks, the two lagged
// manifolds out through the side walls to the big engines' pylons, the hot exhaust duct, the
// gauge board, the tool rack, the aft access hatch, and one amber lamp.
//
// Everything is in the hull's own coordinates (plan.js). Fixed meshes are joined by finish
// (bake); the drop trunk's lid and rails and P1's ladder are the two controls' parts.
import { THREE, std, box, cyl, ball, sign, text, fitFont } from '../../../storyboard/rig.js';
import { SPINE_HALL, POD_HOLD, ENGINE, DOORS, FLOOR, CEILING, LADDERS, NECK_STAIR, PODS, P1_DOOR, neckY } from './plan.js';
import { PAL, STENCIL, mats, tube, run, stencil, stripLamp, ladder, rack, lamp, gauge, toggles, hash, bake, canvasTex } from './kit.js';

///////////////
// Measurements
///////////////

const HOLE = LADDERS.pod.hole;
const [HX, HZ] = HOLE.at;
const [HA, HB] = HOLE.half;
const LIP = 0.07;                                   // the drop trunks' yellow frames

// The passage: the feet keep within `x`, where the frames' inner faces stand; the racks are
// behind them, back to the skin at `wall`. It runs from the neck stair's foot (`z1`, the crew
// room's doorway) past the stair's head (`fore`) aft to the engine bay's door (`z0`).
const HALL = { x: 0.95, wall: 1.37, z0: -7.85, z1: NECK_STAIR.z1, fore: NECK_STAIR.z0 };
const TOP = CEILING.spine;
const BEAM = 0.14;                                  // the frames' depth under the ceiling
const RACK_TOP = FLOOR.spine + 1.4;                 // the racks' top rail
const RAISED = FLOOR.spine + 0.42;                  // the racks' foot where they hang over a shut trunk
const FRAMES = Array.from({ length: 13 }, (_, i) => 4.5 - i);      // 4.5 to -7.5
const BAYS = FRAMES.slice(1).map((z) => z + 0.5);                  // 4.0 to -7.0
const PORTS = { z: [3, 0, -3, -6], y: FLOOR.spine + 1.7, r: 0.13 };
const LIDS = PODS.filter((pod) => pod.side > 0).map((pod) => ({ id: pod.id, z: pod.z, open: !!pod.walked }));
const DOOR = { half: 0.42, high: 2.05, z: -7.9 };   // the engine bay's pressure door

// P1 inside its hull pod, the forward end's opening, the pallets and the seats.
const POD = { x0: 0.5, x1: 2.8, z0: 0.65, z1: 4.05 };
const OPEN = { x0: 0.6, x1: 2.7, high: 2.0 };
const PALLETS = [{ x: 2.1, z: 1.65 }, { x: 2.1, z: 2.8 }];
const PALLET = { w: 1.0, l: 1.1, h: 1.0 };
const SEATS = [0.98, 1.35, 1.72];

// The engine bay and the turbopump's middle.
const BAY = { x: 1.05, z0: -10.45, z1: -7.95 };
const PUMP = { x: 0.15, y: FLOOR.spine + 0.62, z: -10.08 };

///////////////
// Areas
///////////////

// The plan's areas, with what stands on their floors: P1's pallets, its seats and its ladder, and
// the engine bay's plinth.
export const AREAS = [
  SPINE_HALL,
  {
    ...POD_HOLD,
    blocks: [
      ...POD_HOLD.blocks,
      ...PALLETS.map(({ x, z }) => ({ kind: 'rect', at: [x, z], half: [PALLET.w / 2, PALLET.l / 2] })),
      { kind: 'rect', at: [0.7, (SEATS[0] + SEATS[2]) / 2], half: [0.2, 0.55] },
      { kind: 'rect', at: [0.8, HZ], half: [0.18, 0.25] },
    ],
  },
  {
    ...ENGINE,
    blocks: [...ENGINE.blocks, { kind: 'rect', at: [PUMP.x, -10.06], half: [0.55, 0.38] }],
  },
];
export const DOORWAYS = DOORS.hold;

///////////////
// Materials and patterns
///////////////

function materials() {
  const m = mats();
  const s = (color, rough, metal = 0, o = {}) => std(color, { rough, metal, ...o });
  return {
    ...m,
    frame: s('#A3A8AC', 0.5, 0.5),                  // aluminium frames and longerons
    lid: s('#B4B6B2', 0.55, 0.3),                   // hatch lids and doors, pale grey
    grate: s('#2D3135', 0.8, 0.4),                  // the engine bay's floor
    lag: s('#D6D0BE', 0.95),                        // pipe lagging
    band: s('#3C3A34', 0.95),                       // and its bands
    pump: s(PAL.fleet, 0.5, 0.3, { flat: false }),
    pipe: s('#8A9096', 0.4, 0.6, { flat: false }),
    iron: s('#4A4F55', 0.5, 0.6),
    load: s('#383B40', 0.45, 0.1),                  // the pallets' black sheeting, catching the light
    netting: s(PAL.net, 0.98),
    belt: s('#5E6B3A', 0.97),
    guide: s('#2F6FB8', 0.8),
    duct: s('#D8641E', 0.8, 0, { flat: false }),
    raft: s('#E2B021', 0.8),
    kitbag: s('#55603E', 0.99),
    seatRed: s('#A3301C', 0.98),
    tool: s('#C23A22', 0.7),
    peg: s('#B59A6E', 0.9),
    glass: s('#3A4E5C', 0.1, 0.5),
    walls: s('#C2BEB0', 0.85),
    window: new THREE.MeshBasicMaterial({ color: '#000000' }),
  };
}

// Repeating pictures laid on joined sheets of quads: the strap net, the quilted blankets and the
// black and yellow stripes.
function patterns() {
  const net = canvasTex(64, 64, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    pen.strokeStyle = '#FFFFFF';
    pen.lineWidth = 6;
    for (const [a, b, c, d] of [[0, 0, w, h], [0, h, w, 0]]) {
      pen.beginPath();
      pen.moveTo(a, b);
      pen.lineTo(c, d);
      pen.stroke();
    }
  });
  const quilt = canvasTex(128, 128, (pen, w, h) => {
    pen.fillStyle = '#B9BCB3';
    pen.fillRect(0, 0, w, h);
    const puff = pen.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.5);
    puff.addColorStop(0, 'rgba(255,255,255,0.28)');
    puff.addColorStop(1, 'rgba(60,60,52,0.22)');
    pen.fillStyle = puff;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#7F837A';
    pen.lineWidth = 4;
    pen.beginPath();
    pen.moveTo(w / 2, 0);
    pen.lineTo(w, h / 2);
    pen.lineTo(w / 2, h);
    pen.lineTo(0, h / 2);
    pen.closePath();
    pen.stroke();
    pen.strokeStyle = 'rgba(70,72,64,0.6)';
    pen.lineWidth = 2;
    pen.strokeRect(1, 1, w - 2, h - 2);
  });
  const stripes = canvasTex(64, 64, (pen, w, h) => {
    pen.fillStyle = PAL.hazard;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = PAL.hazardInk;
    for (let c = -w; c < w; c += w / 2) {
      pen.beginPath();
      pen.moveTo(c, 0);
      pen.lineTo(c + w / 4, 0);
      pen.lineTo(c + w / 4 + h, h);
      pen.lineTo(c + h, h);
      pen.closePath();
      pen.fill();
    }
  });
  for (const map of [net, quilt, stripes]) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const make = (map, o) => new THREE.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0, ...o });
  return {
    net: make(net, { color: '#FFFFFF', alphaTest: 0.5, side: THREE.DoubleSide }),
    webbing: make(net, { color: PAL.webbing, alphaTest: 0.5, side: THREE.DoubleSide }),
    quilt: make(quilt, { flatShading: true }),
    stripes: make(stripes, { roughness: 0.6 }),
  };
}

const EULER = new THREE.Euler();
const QUAT = new THREE.Quaternion();
const ONE = new THREE.Vector3(1, 1, 1);
const AT = new THREE.Vector3();

// Flat quads, each { w, h, at, rx, ry, rz } placed as sign() places a panel, joined into one mesh
// with `material`, its picture repeating every `tile` metres.
function sheet(parent, quads, material, tile) {
  if (!quads.length) return null;
  const pieces = quads.map(({ w, h, at, rx = 0, ry = 0, rz = 0 }) => {
    const g = new THREE.PlaneGeometry(w, h).toNonIndexed();
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
    g.applyMatrix4(new THREE.Matrix4().compose(AT.set(...at), QUAT.setFromEuler(EULER.set(rx, ry, rz)), ONE));
    return g;
  });
  const count = pieces.reduce((sum, g) => sum + g.attributes.position.count, 0);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  let at = 0;
  for (const g of pieces) {
    position.set(g.attributes.position.array, at * 3);
    normal.set(g.attributes.normal.array, at * 3);
    uv.set(g.attributes.uv.array, at * 2);
    at += g.attributes.position.count;
    g.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// Lift the meshes out of a group's unnamed subgroups (racks, fittings built turned) into the group
// itself, keeping where they are, so bake() can join them. A named subgroup is a control's part
// and is left as it is.
function flatten(group) {
  for (const child of [...group.children]) {
    if (child.isMesh || child.isSprite || child.isLight || child.name || !child.children.length) continue;
    flatten(child);
    child.updateMatrix();
    for (const mesh of [...child.children]) {
      mesh.updateMatrix();
      mesh.matrix.premultiply(child.matrix);
      mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
      group.add(mesh);
    }
    group.remove(child);
  }
  return group;
}

// Stand a control's group at its place, its meshes left where they are: the place is where the
// control is pointed at and where the ladder it works is reached from.
function placeAt(group, [x, y, z]) {
  group.position.set(x, y, z);
  for (const child of group.children) child.position.sub(group.position);
  return group;
}

// The yaw that turns a panel built facing +z to face into the passage from its wall at side.
const inward = (side) => (side > 0 ? -Math.PI / 2 : Math.PI / 2);

///////////////
// Placards and fittings
///////////////

// A printed placard: a title and numbered lines on a card, red-bordered when `warn`. Each line is
// fitted to the card's width.
function placard(parent, w, h, title, lines, o = {}) {
  return sign(parent, w, h, (pen, pw, ph) => {
    pen.fillStyle = o.ground ?? '#F2F0E8';
    pen.fillRect(0, 0, pw, ph);
    const edge = Math.max(2, ph * 0.03);
    pen.strokeStyle = o.warn ? PAL.danger : '#1A1A1A';
    pen.lineWidth = edge * (o.warn ? 2 : 1);
    pen.strokeRect(edge, edge, pw - edge * 2, ph - edge * 2);
    const pad = pw * 0.07;
    const bar = ph * (lines.length ? 0.22 : 0.8);
    const titleFont = fitFont(pen, title, pw - pad * 2, Math.round(bar * 0.72), STENCIL, 700, 1);
    text(pen, title, pw / 2, edge * 2 + bar * 0.55, { font: titleFont, color: o.ink ?? '#141414', align: 'center', base: 'middle' });
    const step = (ph - bar - edge * 5) / Math.max(1, lines.length);
    lines.forEach((line, i) => {
      const font = fitFont(pen, line, pw - pad * 2, Math.round(Math.min(step * 0.78, bar * 0.5)), STENCIL, 600, 0);
      text(pen, line, pad, edge * 3 + bar + step * (i + 0.62), { font, color: '#2A2A2A', base: 'middle' });
    });
  }, { ppm: o.ppm ?? 900, ...o.at });
}

// A pod's number on a trunk lid or a wall: the number large, a line under it.
function podMark(parent, w, h, id, line, o = {}) {
  return sign(parent, w, h, (pen, pw, ph) => {
    pen.clearRect(0, 0, pw, ph);
    if (o.ground) {
      pen.fillStyle = o.ground;
      pen.fillRect(0, 0, pw, ph);
    }
    const big = fitFont(pen, id, pw * 0.86, Math.round(ph * 0.62), STENCIL, 700, 2);
    text(pen, id, pw / 2, ph * 0.4, { font: big, color: o.color ?? PAL.stencil, align: 'center', base: 'middle' });
    const small = fitFont(pen, line, pw * 0.9, Math.round(ph * 0.16), STENCIL, 700, 1);
    text(pen, line, pw / 2, ph * 0.84, { font: small, color: o.color ?? PAL.stencil, align: 'center', base: 'middle' });
  }, { ppm: o.ppm ?? 400, transparent: !o.ground, ...o.at });
}

// A porthole in a wall at x = side * |at[0]|, looking out: a collar standing proud of the wall, a
// ring of bolts, and the glass, a window that shows what lies outside.
function porthole(parent, zone, k, [x, y, z], side, r = PORTS.r) {
  const yaw = inward(side);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.04, r + 0.04, 0.05, 18, 1, true), k.frame);
  collar.rotation.z = Math.PI / 2;
  collar.position.set(x - side * 0.025, y, z);
  parent.add(collar);
  const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.06, 18), k.frame);
  ring.rotation.y = yaw;
  ring.position.set(x - side * 0.05, y, z);
  parent.add(ring);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    box(parent, 0.012, 0.022, 0.022, k.iron, x - side * 0.056, y + Math.sin(a) * (r + 0.03), z + Math.cos(a) * (r + 0.03), false);
  }
  const glass = new THREE.Mesh(new THREE.CircleGeometry(r, 18), k.window);
  glass.rotation.y = yaw;
  glass.position.set(x - side * 0.006, y, z);
  glass.userData.outside = 'window';
  zone.add(glass);
  return glass;
}

// A shut drop-trunk lid flush in the floor: its yellow frame, the lid with its dogs and handle,
// the pod's number stencilled on it.
function shutLid(parent, k, z, id) {
  const y = FLOOR.spine;
  for (const sz of [-1, 1]) box(parent, HA * 2 + LIP * 2, 0.014, LIP, k.hazard, HX, y + 0.004, z + sz * (HB + LIP / 2), false);
  for (const sx of [-1, 1]) box(parent, LIP, 0.014, HB * 2, k.hazard, HX + sx * (HA + LIP / 2), y + 0.004, z, false);
  box(parent, HA * 2 - 0.01, 0.016, HB * 2 - 0.01, k.lid, HX, y + 0.006, z, false);
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) box(parent, 0.06, 0.02, 0.03, k.iron, HX + sx * (HA - 0.06), y + 0.012, z + sz * (HB - 0.03), false);
  box(parent, 0.16, 0.012, 0.04, k.iron, HX, y + 0.016, z + HB - 0.12, false);
  podMark(parent, HA * 2 - 0.08, HB * 2 - 0.2, id, 'TRUNK SHUT', { at: { x: HX, y: y + 0.016, z: z - 0.04, rx: -Math.PI / 2 } });
}

///////////////
// The passage
///////////////

// The neck stair up from the crew room's doorway, the passage's floor, skin and frames, the racks
// and nets, the conduit, the lamps and the portholes, the shut trunks, the engine bay's door.
function passage(zone, k, p) {
  const fixed = new THREE.Group();
  zone.add(fixed);
  const y0 = FLOOR.spine;
  const { x, wall, z0, z1, fore } = HALL;
  const stripes = [];
  const nets = [];

  // The neck stair: three treads between the crew room's floor and the passage's, the stair's
  // cheeks, the ledges either side at the passage's level, a handrail each side.
  const going = (NECK_STAIR.z1 - NECK_STAIR.z0) / (NECK_STAIR.risers - 1);
  for (let i = 0; i < NECK_STAIR.risers - 1; i += 1) {
    const z = NECK_STAIR.z1 - going * (i + 0.5);
    const y = neckY(z);
    box(fixed, NECK_STAIR.half * 2, y - FLOOR.crew + 0.02, going, k.floor, 0, (y + FLOOR.crew) / 2 - 0.01, z, false);
    stripes.push({ w: NECK_STAIR.half * 2, h: 0.06, at: [0, y + 0.012, z + going / 2 - 0.03], rx: -Math.PI / 2 });
  }
  stripes.push({ w: NECK_STAIR.half * 2, h: 0.06, at: [0, y0 + 0.003, fore - 0.03], rx: -Math.PI / 2 });
  for (const s of [-1, 1]) {
    box(fixed, 0.04, y0 - FLOOR.crew, z1 - fore, k.wall, s * (NECK_STAIR.half + 0.02), (y0 + FLOOR.crew) / 2, (z1 + fore) / 2, false);
    box(fixed, wall - NECK_STAIR.half, 0.06, z1 - fore, k.floor, (s * (wall + NECK_STAIR.half)) / 2, y0 - 0.03, (z1 + fore) / 2, false);
    const rail = [[s * 0.44, FLOOR.crew + 0.95, z1 - 0.05], [s * 0.44, y0 + 0.95, fore - 0.1]];
    tube(fixed, ...rail, 0.022, k.steel, 8);
    for (const [px, py, pz] of rail) tube(fixed, [px, py, pz], [s * NECK_STAIR.half, py, pz], 0.014, k.steel, 6);
  }

  // The floor, round the open trunk; the skin, the ceiling and the two end bulkheads.
  box(fixed, wall * 2, 0.08, fore - (HZ + HB), k.floor, 0, y0 - 0.04, (fore + HZ + HB) / 2, false);
  box(fixed, wall * 2, 0.08, HZ - HB - z0, k.floor, 0, y0 - 0.04, (HZ - HB + z0) / 2, false);
  box(fixed, HX - HA + wall, 0.08, HB * 2, k.floor, (HX - HA - wall) / 2, y0 - 0.04, HZ, false);
  box(fixed, wall - (HX + HA), 0.08, HB * 2, k.floor, (wall + HX + HA) / 2, y0 - 0.04, HZ, false);
  for (const z of FRAMES) box(fixed, x * 2, 0.004, 0.02, k.trim, 0, y0 + 0.002, z, false);
  for (const s of [-1, 1]) box(fixed, 0.04, TOP - y0, z1 - z0, k.wall, s * (wall + 0.02), (TOP + y0) / 2, (z0 + z1) / 2, false);
  box(fixed, wall * 2, 0.04, z1 - z0, k.wall, 0, TOP + 0.02, (z0 + z1) / 2, false);
  for (const s of [-1, 1]) {
    box(fixed, wall - DOOR.half, TOP - y0, 0.04, k.wall, (s * (wall + DOOR.half)) / 2, (TOP + y0) / 2, z0 - 0.02, false);
    box(fixed, wall - NECK_STAIR.half - 0.02, TOP - y0, 0.04, k.wall, (s * (wall + NECK_STAIR.half + 0.02)) / 2, (TOP + y0) / 2, z1 + 0.02, false);
  }
  box(fixed, DOOR.half * 2, TOP - y0 - DOOR.high, 0.04, k.wall, 0, (TOP + y0 + DOOR.high) / 2, z0 - 0.02, false);
  box(fixed, NECK_STAIR.half * 2 + 0.04, TOP - CEILING.crew, 0.04, k.wall, 0, (TOP + CEILING.crew) / 2, z1 + 0.02, false);

  // The frames: a post each side and a beam over, knees in the corners. Over a trunk to port the
  // post stops short of the floor: above the open lid, or at the foot of the rack hung over it.
  const overLid = (z, pad) => LIDS.find((lid) => Math.abs(z - lid.z) < HB + pad);
  for (const z of FRAMES) {
    box(fixed, wall * 2, BEAM, 0.07, k.frame, 0, TOP - BEAM / 2, z, false);
    for (const s of [-1, 1]) {
      const lid = s > 0 ? overLid(z, 0.2) : null;
      const low = !lid ? y0 : lid.open ? y0 + 0.9 : RAISED;
      const high = TOP - BEAM;
      box(fixed, wall - x + 0.03, high - low, 0.07, k.frame, (s * (wall + x - 0.03)) / 2, (high + low) / 2, z, false);
      box(fixed, 0.03, high - low, 0.1, k.frame, s * (x - 0.03), (high + low) / 2, z, false);
      const knee = box(fixed, 0.26, 0.06, 0.07, k.frame, s * (x - 0.07), high - 0.07, z, false);
      knee.rotation.z = (s * Math.PI) / 4;
    }
  }

  // The longerons: along the frames' faces at the racks' top and under the ceiling, and a kick
  // rail along the floor clear of the trunks.
  for (const s of [-1, 1]) {
    for (const y of [RACK_TOP, TOP - BEAM - 0.03]) box(fixed, 0.05, 0.05, fore - z0, k.frame, s * (x + 0.01), y, (z0 + fore) / 2, false);
    const cuts = s > 0 ? LIDS.map((lid) => [lid.z - HB - LIP, lid.z + HB + LIP]) : [];
    let from = z0;
    for (const [a, b] of [...cuts.sort((m, n) => m[0] - n[0]), [fore, fore]]) {
      if (a > from + 0.05) box(fixed, 0.05, 0.06, a - from, k.frame, s * (x + 0.01), y0 + 0.03, (a + from) / 2, false);
      from = b;
    }
  }

  // The racks between the frames, each behind a strap net: full height, or hung over a shut
  // trunk, and none over the open one, where the lid stands.
  for (const s of [-1, 1]) {
    BAYS.forEach((z, i) => {
      const lid = s > 0 ? LIDS.find((one) => Math.abs(z - one.z) < 0.5 + HB) : null;
      if (lid?.open) return;
      const foot = lid ? RAISED : y0;
      const h = RACK_TOP - 0.03 - foot;
      rack(fixed, k, [s * (wall - 0.22), foot, z], 0.9, h, inward(s), 11 + i * 3 + (s > 0 ? 0 : 50));
      nets.push({ w: 0.92, h: h + 0.02, at: [s * (x - 0.025), foot + h / 2 + 0.01, z], ry: inward(s) });
      for (const dz of [-0.4, 0.4]) box(fixed, 0.03, 0.05, 0.04, k.iron, s * (x - 0.02), foot + 0.04, z + dz, false);
    });
  }

  // Overhead: the cable tray down the middle with its bundles, two pipes to port, the orange flex
  // duct to starboard, each clamped to the beams.
  const run0 = z0 + 0.1;
  const run1 = fore + 0.6;
  const mid = (run0 + run1) / 2;
  const len = run1 - run0;
  const under = TOP - BEAM;
  // The tray is pale grey and shallow, with light bundles, and a lit strip runs down each side of
  // it, so the middle of the ceiling reads as an open run and not a dark funnel.
  box(fixed, 0.34, 0.03, len, k.lid, 0, under - 0.07, mid, false);
  for (const sx of [-1, 1]) box(fixed, 0.02, 0.05, len, k.lid, sx * 0.17, under - 0.055, mid, false);
  for (const [bx, r, mat] of [[-0.08, 0.026, k.steel], [0.0, 0.022, k.danger], [0.08, 0.026, k.frame]]) tube(fixed, [bx, under - 0.03, run0], [bx, under - 0.03, run1], r, mat, 6);
  for (const sx of [-1, 1]) box(fixed, 0.07, 0.012, len, k.lamp, sx * 0.3, under - 0.004, mid, false);
  for (const bx of [0.46, 0.58]) tube(fixed, [bx, under - 0.07, run0], [bx, under - 0.07, run1], 0.026, k.steel, 8);
  tube(fixed, [-0.5, under - 0.1, run0], [-0.5, under - 0.1, run1], 0.075, k.duct, 10);
  for (const z of FRAMES) {
    box(fixed, 0.22, 0.12, 0.04, k.iron, 0.52, under - 0.05, z, false);
    box(fixed, 0.2, 0.04, 0.05, k.iron, -0.5, under - 0.02, z + 0.04, false);
    box(fixed, 0.03, 0.2, 0.05, k.iron, -0.41, under - 0.1, z + 0.04, false);
  }

  // Strip lamps at the wall tops in every other bay, the portholes at eye height.
  BAYS.forEach((z, i) => {
    if (i % 2) return;
    for (const s of [-1, 1]) stripLamp(fixed, [s * (x - 0.14), under - 0.08, z], 0.7, 'z', k.lamp);
  });
  for (const z of PORTS.z) for (const s of [-1, 1]) porthole(fixed, zone, k, [s * wall, PORTS.y, z], s);

  // The shut trunks to port, P3 and P5.
  for (const lid of LIDS) if (!lid.open) shutLid(fixed, k, lid.z, lid.id);

  // The open trunk, P1's: its yellow frame proud of the floor, the pod's number and the pressure
  // box on the wall beside it.
  for (const sz of [-1, 1]) box(fixed, HA * 2 + LIP * 2, 0.17, LIP, k.hazard, HX, y0 - 0.035, HZ + sz * (HB + LIP / 2), false);
  for (const sx of [-1, 1]) box(fixed, LIP, 0.17, HB * 2, k.hazard, HX + sx * (HA + LIP / 2), y0 - 0.035, HZ, false);
  for (const sz of [-1, 1]) box(fixed, HA * 2 + LIP * 2 + 0.01, 0.012, 0.012, k.ink, HX, y0 + 0.05, HZ + sz * (HB + 0.005), false);
  podMark(fixed, 0.42, 0.42, 'P1', 'DROP TRUNK', { ground: PAL.hazard, at: { x: wall - 0.004, y: y0 + 1.25, z: HZ - 0.62, ry: inward(1) } });
  box(fixed, 0.05, 0.22, 0.28, k.console, wall - 0.025, y0 + 1.05, HZ + 0.72, false);
  for (const [dz, mat] of [[-0.08, k.green], [0, k.green], [0.08, k.amber]]) box(fixed, 0.012, 0.03, 0.03, mat, wall - 0.055, y0 + 1.12, HZ + 0.72 + dz, false);
  box(fixed, 0.03, 0.05, 0.12, k.danger, wall - 0.06, y0 + 0.99, HZ + 0.72, false);
  stencil(fixed, 'P1 PRESS', 0.03, { color: PAL.ink, at: { x: wall - 0.052, y: y0 + 1.19, z: HZ + 0.72, ry: inward(1) } });

  // The engine bay's door: its yellow frame, the leaf folded back flat against the bulkhead to
  // port with its porthole and dogs, the lever on the starboard jamb.
  const dz = DOOR.z;
  for (const s of [-1, 1]) box(fixed, 0.09, DOOR.high + 0.05, 0.14, k.hazard, s * (DOOR.half + 0.045), y0 + (DOOR.high + 0.05) / 2, dz, false);
  box(fixed, DOOR.half * 2 + 0.18, 0.09, 0.14, k.hazard, 0, y0 + DOOR.high + 0.045, dz, false);
  box(fixed, DOOR.half * 2, 0.08, 0.1, k.floor, 0, y0 - 0.04, dz, false);
  stripes.push({ w: DOOR.half * 2, h: 0.1, at: [0, y0 + 0.003, dz], rx: -Math.PI / 2 });
  const leaf = { x0: DOOR.half + 0.08, x1: DOOR.half + 0.92, z: z0 + 0.06 };
  const lx = (leaf.x0 + leaf.x1) / 2;
  const ly = y0 + 1.03;
  box(fixed, leaf.x1 - leaf.x0, 2.0, 0.05, k.lid, lx, ly, leaf.z, false);
  for (const [w, h, ox, oy] of [[0.84, 0.03, 0, 0.985], [0.84, 0.03, 0, -0.985], [0.03, 2.0, -0.405, 0], [0.03, 2.0, 0.405, 0]]) box(fixed, w, h, 0.012, k.rubber, lx + ox, ly + oy, leaf.z + 0.03, false);
  for (const oy of [0.6, -0.6]) box(fixed, 0.7, 0.05, 0.03, k.frame, lx, ly + oy, leaf.z + 0.035, false);
  for (const [ox, oy] of [[-0.33, 0.85], [0.33, 0.85], [-0.33, -0.85], [0.33, -0.85]]) box(fixed, 0.06, 0.035, 0.035, k.iron, lx + ox, ly + oy, leaf.z + 0.04, false);
  for (const oy of [0.7, -0.7]) cyl(fixed, 0.025, 0.025, 0.14, k.iron, DOOR.half + 0.06, ly + oy, leaf.z - 0.01, 8, false);
  const rim = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.15, 18), k.frame);
  rim.position.set(lx, y0 + 1.48, leaf.z + 0.03);
  fixed.add(rim);
  const pane = new THREE.Mesh(new THREE.CircleGeometry(0.1, 18), k.glass);
  pane.position.set(lx, y0 + 1.48, leaf.z + 0.027);
  fixed.add(pane);
  box(fixed, 0.3, 0.035, 0.04, k.steel, lx - 0.1, y0 + 1.0, leaf.z + 0.05, false);
  cyl(fixed, 0.04, 0.04, 0.05, k.iron, lx + 0.05, y0 + 1.0, leaf.z + 0.035, 10, false).rotation.x = Math.PI / 2;
  stencil(fixed, 'ENGINE BAY\nPRESSURE DOOR', 0.045, { color: PAL.stencil, at: { x: lx, y: y0 + 1.25, z: leaf.z + 0.027 } });
  box(fixed, 0.05, 0.12, 0.06, k.iron, leaf.x1 + 0.03, y0 + 1.6, leaf.z + 0.01, false);
  const lever = { x: -(DOOR.half + 0.16), y: y0 + 1.15, z: z0 + 0.05 };
  box(fixed, 0.16, 0.26, 0.1, k.console, lever.x, lever.y, lever.z, false);
  box(fixed, 0.03, 0.2, 0.03, k.danger, lever.x, lever.y - 0.1, lever.z + 0.07, false);
  box(fixed, 0.1, 0.035, 0.035, k.ink, lever.x, lever.y - 0.2, lever.z + 0.07, false);
  box(fixed, 0.04, 0.04, 0.02, k.green, lever.x + 0.04, lever.y + 0.09, lever.z + 0.055, false);
  stencil(fixed, 'DOOR', 0.035, { color: PAL.ink, at: { x: lever.x - 0.02, y: lever.y + 0.09, z: lever.z + 0.052 } });

  // A sign over the crew room's doorway for the way back.
  stencil(fixed, 'CREW  CAB', 0.07, { color: PAL.ink, ground: PAL.trim, at: { x: 0, y: CEILING.crew + 0.18, z: z1 - 0.005, ry: Math.PI } });

  sheet(fixed, nets, p.net, 0.22);
  sheet(fixed, stripes, p.stripes, 0.24);
  flatten(fixed);
  bake(fixed);
}

// The open trunk's lid standing on its hinges against the wall, and the grab rails over the
// ladder's head: the part that works the ladder down.
function trunkTop(zone, k) {
  const down = new THREE.Group();
  down.name = 'mule-trunk-down';
  zone.add(down);
  const y0 = FLOOR.spine;
  const hinge = HX + HA + LIP;
  const face = hinge + 0.02;                        // the lid's inner face, toward the aisle
  const [tall, wide] = [HA * 2 + 0.08, HB * 2 + 0.08];
  const mid = y0 + 0.06 + tall / 2;
  box(down, 0.04, tall, wide, k.lid, face + 0.02, mid, HZ, false);
  for (const [h, w, oy, oz] of [[tall, 0.025, 0, wide / 2 - 0.02], [tall, 0.025, 0, -wide / 2 + 0.02], [0.025, wide, tall / 2 - 0.02, 0], [0.025, wide, -tall / 2 + 0.02, 0]]) {
    box(down, 0.012, h, w, k.rubber, face - 0.004, mid + oy, HZ + oz, false);
  }
  for (const oz of [-0.24, 0.24]) cyl(down, 0.022, 0.022, 0.12, k.iron, hinge, y0 + 0.06, HZ + oz, 8, false).rotation.x = Math.PI / 2;
  const py = y0 + 0.5;
  const pz = HZ - 0.1;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.115, 18), k.frame);
  ring.rotation.y = -Math.PI / 2;
  ring.position.set(face - 0.012, py, pz);
  down.add(ring);
  const pane = new THREE.Mesh(new THREE.CircleGeometry(0.075, 18), k.glass);
  pane.rotation.y = -Math.PI / 2;
  pane.position.set(face - 0.008, py, pz);
  down.add(pane);
  box(down, 0.03, 0.03, 0.2, k.steel, face - 0.03, y0 + 0.2, HZ - 0.08, false);
  cyl(down, 0.035, 0.035, 0.03, k.iron, face - 0.015, y0 + 0.2, HZ + 0.02, 10, false).rotation.z = Math.PI / 2;
  placard(down, 0.2, 0.15, 'OPENING HATCH', ['1. EQUALIZE: P1 PRESS GREEN', '2. CRANK HANDLE: UNLATCH', '3. LIFT LID TO STOP', '4. CHECK STAY ENGAGED', '5. FACE LADDER, 3 POINTS'], { at: { x: face - 0.008, y: y0 + 0.62, z: HZ + 0.19, ry: -Math.PI / 2 } });
  placard(down, 0.15, 0.075, 'WARNING', ['DO NOT CLOSE WITH CREW IN P1'], { ground: '#F2C318', at: { x: face - 0.008, y: y0 + 0.22, z: HZ + 0.2, ry: -Math.PI / 2 } });
  // The grab rails: the ladder's rails carried up through the frame, a bar across their heads,
  // and the stay that holds the lid.
  const lx = HX + 0.15;
  for (const s of [-1, 1]) {
    tube(down, [lx, y0 - 0.1, HZ + s * 0.22], [lx, y0 + 0.95, HZ + s * 0.22], 0.025, k.steel, 8);
    box(down, 0.06, 0.25, 0.06, k.hazard, lx, y0 + 0.7, HZ + s * 0.22, false);
  }
  tube(down, [lx, y0 + 0.95, HZ - 0.22], [lx, y0 + 0.95, HZ + 0.22], 0.025, k.steel, 8);
  tube(down, [face - 0.06, y0 + 0.75, HZ - 0.36], [lx, y0 + 0.78, HZ - 0.22], 0.012, k.iron, 6);
  bake(down);
  return placeAt(down, [HX, y0 + 0.5, HZ]);
}

///////////////
// P1
///////////////

// A pallet on its wooden skid, its load in black sheeting under a white strap net, a green belt
// round it, the net's hooks down to the floor's tie-down rails.
function pallet(parent, k, [x, y, z], seed) {
  const { w, l, h } = PALLET;
  box(parent, w, 0.035, l, k.pallet, x, y + 0.1, z, false);
  for (const sx of [-0.42, 0, 0.42]) box(parent, 0.1, 0.085, l, k.wood, x + sx * w, y + 0.042, z, false);
  for (let i = 0; i < 5; i += 1) box(parent, w + 0.01, 0.012, 0.09, k.pallet, x, y + 0.124, z - l / 2 + 0.07 + (i * (l - 0.14)) / 4, false);
  const base = y + 0.13;
  const body = h - 0.2;
  const sag = 0.02 + 0.03 * hash(seed);
  box(parent, w - 0.06, body, l - 0.06, k.load, x, base + body / 2, z, false);
  box(parent, w - 0.12, 0.13, l - 0.12, k.load, x, base + body + 0.055 - sag, z, false);
  box(parent, w - 0.22, 0.05, l - 0.22, k.load, x, base + body + 0.13 - sag, z, false);
  const top = base + body + 0.12 - sag;
  const strap = 0.045;
  for (const f of [-0.3, 0, 0.3]) {
    for (const s of [-1, 1]) {
      box(parent, 0.012, body + 0.04, strap, k.netting, x + s * (w / 2 - 0.024), base + body / 2, z + f * l, false);
      box(parent, strap, body + 0.04, 0.012, k.netting, x + f * w, base + body / 2, z + s * (l / 2 - 0.024), false);
    }
    box(parent, strap, 0.012, l - 0.08, k.netting, x + f * w, top + 0.01, z, false);
    box(parent, w - 0.08, 0.012, strap, k.netting, x, top + 0.01, z + f * l, false);
  }
  for (const band of [0.25, 0.72]) {
    const mat = band > 0.5 ? k.netting : k.belt;
    for (const s of [-1, 1]) {
      box(parent, 0.014, strap, l - 0.04, mat, x + s * (w / 2 - 0.022), base + body * band, z, false);
      box(parent, w - 0.04, strap, 0.014, mat, x, base + body * band, z + s * (l / 2 - 0.022), false);
    }
  }
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    tube(parent, [x + sx * (w / 2 - 0.03), base + 0.15, z + sz * (l / 2 - 0.03)], [x + sx * (w / 2 + 0.06), FLOOR.pod + 0.03, z + sz * (l / 2 - 0.12)], 0.012, k.netting, 4);
    box(parent, 0.05, 0.03, 0.04, k.iron, x + sx * (w / 2 + 0.06), FLOOR.pod + 0.02, z + sz * (l / 2 - 0.12), false);
  }
}

// A fold-down troop seat on the inboard wall, down: a red pan and webbing back on a tube frame.
function troopSeat(parent, k, webs, z) {
  const y0 = FLOOR.pod;
  const x0 = POD.x0;
  const half = 0.17;
  box(parent, 0.36, 0.02, half * 2 - 0.02, k.seatRed, x0 + 0.2, y0 + 0.43, z, false);
  for (const s of [-1, 1]) {
    tube(parent, [x0 + 0.38, y0 + 0.43, z + s * half], [x0 + 0.38, y0, z + s * half * 0.8], 0.014, k.frame, 6);
    tube(parent, [x0 + 0.02, y0 + 0.43, z + s * half], [x0 + 0.38, y0 + 0.43, z + s * half], 0.014, k.frame, 6);
  }
  tube(parent, [x0 + 0.38, y0 + 0.43, z - half], [x0 + 0.38, y0 + 0.43, z + half], 0.016, k.frame, 6);
  webs.push({ w: half * 2, h: 0.72, at: [x0 + 0.035, y0 + 0.85, z], ry: Math.PI / 2 });
  box(parent, 0.03, 0.05, half * 2 + 0.02, k.seatRed, x0 + 0.035, y0 + 1.22, z, false);
  box(parent, 0.04, 0.025, 0.05, k.iron, x0 + 0.15, y0 + 0.45, z, false);
}

function pod(zone, k, p) {
  const fixed = new THREE.Group();
  zone.add(fixed);
  const y0 = FLOOR.pod;
  const y1 = CEILING.pod;
  const { x0, x1, z0, z1 } = POD;
  const quilt = [];
  const stripes = [];
  const webs = [];
  const nets = [];

  // The floor: plate with two roller tracks under the pallets, tie-down rails between and beside
  // them, a blue and a yellow guide line along the aisle.
  box(fixed, x1 - x0, 0.08, z1 - z0, k.floor, (x0 + x1) / 2, y0 - 0.04, (z0 + z1) / 2, false);
  for (const rx of [1.85, 2.35]) {
    for (const s of [-1, 1]) box(fixed, 0.03, 0.05, z1 - z0 - 0.1, k.iron, rx + s * 0.07, y0 + 0.025, (z0 + z1) / 2, false);
    for (let z = z0 + 0.15; z < z1 - 0.08; z += 0.21) cyl(fixed, 0.034, 0.034, 0.11, k.steel, rx, y0 + 0.05, z, 8, false).rotation.z = Math.PI / 2;
  }
  for (const tx of [1.45, 2.1, 2.66]) {
    box(fixed, 0.06, 0.012, z1 - z0 - 0.1, k.trim, tx, y0 + 0.006, (z0 + z1) / 2, false);
    for (let z = z0 + 0.3; z < z1 - 0.1; z += 0.5) box(fixed, 0.05, 0.02, 0.04, k.steel, tx, y0 + 0.015, z, false);
  }
  box(fixed, 0.03, 0.004, z1 - z0 - 0.4, k.guide, 1.32, y0 + 0.003, (z0 + z1) / 2 + 0.15, false);
  box(fixed, 0.03, 0.004, z1 - z0 - 0.4, k.hazard, 1.38, y0 + 0.003, (z0 + z1) / 2 + 0.15, false);

  // The walls and the ceiling in quilted blankets between the ribs, round the trunk and the
  // forward opening; a dark kick strip along the floor.
  const wh = y1 - y0;
  const wy = (y0 + y1) / 2;
  quilt.push({ w: z1 - z0, h: wh, at: [x0, wy, (z0 + z1) / 2], ry: Math.PI / 2 });
  quilt.push({ w: z1 - z0, h: wh, at: [x1, wy, (z0 + z1) / 2], ry: -Math.PI / 2 });
  quilt.push({ w: x1 - x0, h: wh, at: [(x0 + x1) / 2, wy, z0] });
  quilt.push({ w: OPEN.x0 - x0, h: wh, at: [(x0 + OPEN.x0) / 2, wy, z1], ry: Math.PI });
  quilt.push({ w: x1 - OPEN.x1, h: wh, at: [(x1 + OPEN.x1) / 2, wy, z1], ry: Math.PI });
  quilt.push({ w: OPEN.x1 - OPEN.x0, h: wh - OPEN.high, at: [(OPEN.x0 + OPEN.x1) / 2, (y1 + y0 + OPEN.high) / 2, z1], ry: Math.PI });
  const ceiling = (w, d, cx, cz) => quilt.push({ w, h: d, at: [cx, y1, cz], rx: Math.PI / 2 });
  ceiling(x1 - x0, z1 - (HZ + HB), (x0 + x1) / 2, (z1 + HZ + HB) / 2);
  ceiling(x1 - x0, HZ - HB - z0, (x0 + x1) / 2, (HZ - HB + z0) / 2);
  ceiling(x1 - (HX + HA), HB * 2, (x1 + HX + HA) / 2, HZ);
  for (const s of [-1, 1]) box(fixed, 0.02, 0.14, z1 - z0, k.trim, s > 0 ? x1 - 0.01 : x0 + 0.01, y0 + 0.07, (z0 + z1) / 2, false);
  for (let i = 1; i < 6; i += 1) {
    const z = z0 + (i * (z1 - z0)) / 6;
    const inTrunk = Math.abs(z - HZ) < HB + 0.05;
    box(fixed, 0.05, wh, 0.06, k.frame, x1 - 0.025, wy, z, false);
    if (!inTrunk) box(fixed, 0.05, wh, 0.06, k.frame, x0 + 0.025, wy, z, false);
    box(fixed, inTrunk ? x1 - (HX + HA) : x1 - x0, 0.05, 0.06, k.frame, inTrunk ? (x1 + HX + HA) / 2 : (x0 + x1) / 2, y1 - 0.025, z, false);
  }

  // The trunk up through the ceiling to the passage's floor: its walls, yellow at the mouth.
  const ty0 = y1;
  const ty1 = FLOOR.spine - 0.08;
  const th = ty1 - ty0;
  for (const s of [-1, 1]) {
    box(fixed, HA * 2, th, 0.03, k.wall, HX, (ty0 + ty1) / 2, HZ + s * (HB + 0.015), false);
    box(fixed, 0.03, th, HB * 2, k.wall, HX + s * (HA + 0.015), (ty0 + ty1) / 2, HZ, false);
    box(fixed, HA * 2 + 0.1, 0.06, 0.05, k.hazard, HX, y1 - 0.03, HZ + s * (HB + 0.025), false);
    box(fixed, 0.05, 0.06, HB * 2, k.hazard, HX + s * (HA + 0.025), y1 - 0.03, HZ, false);
  }

  // The pallets on the rollers.
  PALLETS.forEach(({ x, z }, i) => pallet(fixed, k, [x, y0 + 0.08, z], i + 3));

  // Bags racked on the aft wall and high on the outboard wall over the pallets, behind nets.
  const aft = { x0: 1.5, x1: x1 - 0.02 };
  rack(fixed, k, [(aft.x0 + aft.x1) / 2, y0, z0 + 0.21], aft.x1 - aft.x0, 1.8, 0, 41);
  nets.push({ w: aft.x1 - aft.x0, h: 1.82, at: [(aft.x0 + aft.x1) / 2, y0 + 0.91, z0 + 0.44] });
  const high = { y: y0 + 1.32, h: 0.82, z0: z0 + 0.5, z1: 3.0 };
  rack(fixed, k, [x1 - 0.21, high.y, (high.z0 + high.z1) / 2], high.z1 - high.z0, high.h, -Math.PI / 2, 47);
  nets.push({ w: high.z1 - high.z0, h: high.h + 0.02, at: [x1 - 0.44, high.y + high.h / 2, (high.z0 + high.z1) / 2], ry: -Math.PI / 2 });
  box(fixed, 0.42, 0.04, high.z1 - high.z0, k.steel, x1 - 0.21, high.y - 0.02, (high.z0 + high.z1) / 2, false);

  // The seats, the extinguisher by the ladder, the raft and a kit bag on the aft wall.
  for (const z of SEATS) troopSeat(fixed, k, webs, z);
  tube(fixed, [x0 + 0.03, y0 + 1.27, SEATS[0] - 0.2], [x0 + 0.03, y0 + 1.27, SEATS[2] + 0.2], 0.018, k.frame, 6);
  const ex = { x: x0 + 0.1, z: 2.86 };
  cyl(fixed, 0.075, 0.075, 0.48, k.danger, ex.x, y0 + 0.75, ex.z, 12, false);
  ball(fixed, 0.075, k.danger, ex.x, y0 + 0.99, ex.z, 12, 6, false);
  cyl(fixed, 0.02, 0.025, 0.08, k.ink, ex.x, y0 + 1.08, ex.z, 8, false);
  tube(fixed, [ex.x, y0 + 1.06, ex.z], [ex.x + 0.06, y0 + 0.75, ex.z + 0.07], 0.011, k.ink, 5);
  box(fixed, 0.03, 0.06, 0.2, k.steel, x0 + 0.015, y0 + 0.7, ex.z, false);
  stencil(fixed, 'FIRE', 0.05, { color: PAL.danger, ground: '#F2F0E8', at: { x: x0 + 0.005, y: y0 + 1.25, z: ex.z, ry: Math.PI / 2 } });
  box(fixed, 0.7, 0.28, 0.32, k.raft, 0.98, y0 + 1.68, z0 + 0.17, false);
  for (const sx of [-0.22, 0.22]) box(fixed, 0.05, 0.3, 0.34, k.ink, 0.98 + sx, y0 + 1.68, z0 + 0.17, false);
  box(fixed, 0.74, 0.04, 0.36, k.steel, 0.98, y0 + 1.52, z0 + 0.17, false);
  stencil(fixed, 'LIFE RAFT 8', 0.05, { color: PAL.stencil, at: { x: 0.98, y: y0 + 1.7, z: z0 + 0.335 } });
  box(fixed, 0.36, 0.42, 0.18, k.kitbag, 1.2, y0 + 1.08, z0 + 0.1, false);
  box(fixed, 0.3, 0.06, 0.2, k.kitbag, 1.2, y0 + 1.32, z0 + 0.1, false);
  tube(fixed, [1.1, y0 + 1.33, z0 + 0.02], [1.3, y0 + 1.33, z0 + 0.02], 0.012, k.strap, 4);

  // The forward end: the jambs and sill of the opening, the two leaves swung in flat against the
  // side walls with their locking bars, the red strap across, and the window onto the deck.
  const oy1 = y0 + OPEN.high;
  for (const [ox, s] of [[OPEN.x0, -1], [OPEN.x1, 1]]) box(fixed, 0.08, OPEN.high, 0.1, k.iron, ox + s * 0.02, y0 + OPEN.high / 2, z1 + 0.03, false);
  box(fixed, OPEN.x1 - OPEN.x0 + 0.12, 0.08, 0.1, k.iron, (OPEN.x0 + OPEN.x1) / 2, oy1 + 0.04, z1 + 0.03, false);
  stripes.push({ w: OPEN.x1 - OPEN.x0, h: 0.1, at: [(OPEN.x0 + OPEN.x1) / 2, y0 + 0.003, z1 - 0.05], rx: -Math.PI / 2 });
  const leafW = (OPEN.x1 - OPEN.x0) / 2;
  for (const s of [-1, 1]) {
    const lx = s < 0 ? OPEN.x0 + 0.05 : OPEN.x1 - 0.05;
    const lz = z1 - leafW / 2 - 0.02;
    box(fixed, 0.04, OPEN.high - 0.04, leafW, k.lid, lx, y0 + OPEN.high / 2, lz, false);
    const face = lx - s * 0.025;
    for (const oz of [-0.22, 0.22]) {
      tube(fixed, [face - s * 0.02, y0 + 0.08, lz + oz], [face - s * 0.02, oy1 - 0.08, lz + oz], 0.016, k.steel, 6);
      box(fixed, 0.04, 0.05, 0.12, k.danger, face - s * 0.03, y0 + 1.05, lz + oz - 0.05, false);
    }
    for (const oy of [0.25, 1.0, 1.75]) box(fixed, 0.02, 0.05, leafW - 0.08, k.frame, face - s * 0.005, y0 + oy, lz, false);
    for (const oy of [0.3, 1.7]) cyl(fixed, 0.025, 0.025, 0.14, k.iron, s < 0 ? OPEN.x0 + 0.02 : OPEN.x1 - 0.02, y0 + oy, z1 - 0.02, 8, false);
  }
  box(fixed, OPEN.x1 - OPEN.x0 - 0.1, 0.05, 0.012, k.danger, (OPEN.x0 + OPEN.x1) / 2, y0 + 1.0, z1 - 0.1, false);
  box(fixed, 0.08, 0.07, 0.025, k.steel, (OPEN.x0 + OPEN.x1) / 2, y0 + 1.0, z1 - 0.105, false);
  // The window is the hull's own pod door (P1_DOOR): the opening's reveal runs from the jambs out to
  // it, so the deck is seen through the same hole the cargo part cuts in the pod's end.
  const dw = P1_DOOR.x1 - P1_DOOR.x0;
  const dh = P1_DOOR.y1 - P1_DOOR.y0;
  const dm = (P1_DOOR.x0 + P1_DOOR.x1) / 2;
  const reveal = P1_DOOR.z - (z1 + 0.08);
  if (reveal > 0.01) {
    const rz = z1 + 0.08 + reveal / 2;
    for (const sx of [-1, 1]) box(fixed, 0.04, dh, reveal, k.iron, dm + sx * (dw / 2 - 0.02), P1_DOOR.y0 + dh / 2, rz, false);
    box(fixed, dw, 0.04, reveal, k.iron, dm, P1_DOOR.y1 - 0.02, rz, false);
    box(fixed, dw, 0.04, reveal, k.floor, dm, P1_DOOR.y0 + 0.02, rz, false);
  }
  const view = box(zone, dw, dh, 0.01, k.window, dm, P1_DOOR.y0 + dh / 2, P1_DOOR.z, false);
  view.userData.outside = 'window';
  stencil(fixed, 'P1  FWD DOOR  KEEP STRAP UP', 0.05, { color: PAL.stencil, at: { x: (OPEN.x0 + OPEN.x1) / 2, y: oy1 + 0.1, z: z1 - 0.006, ry: Math.PI } });

  // The lamps: a strip light across the ceiling over each pallet.
  for (const z of [1.25, 3.3]) stripLamp(fixed, [1.75, y1 - 0.06, z], 1.6, 'x', k.lamp);

  sheet(fixed, quilt, p.quilt, 0.42);
  sheet(fixed, nets, p.net, 0.2);
  sheet(fixed, webs, p.webbing, 0.09);
  sheet(fixed, stripes, p.stripes, 0.24);
  flatten(fixed);
  bake(fixed);
}

// The ladder up the trunk: the part that works the ladder up.
function trunkFoot(zone, k) {
  const up = new THREE.Group();
  up.name = 'mule-trunk-up';
  zone.add(up);
  ladder(up, [HX + 0.15, FLOOR.pod, HZ], [HX + 0.15, FLOOR.spine - 0.1, HZ], k.steel, { half: 0.22, across: 'z' });
  for (const s of [-1, 1]) {
    box(up, 0.06, 0.3, 0.06, k.hazard, HX + 0.15, FLOOR.pod + 1.0, HZ + s * 0.22, false);
    box(up, 0.05, 0.05, 0.12, k.iron, HX + 0.15, FLOOR.pod + 0.02, HZ + s * 0.22, false);
  }
  bake(up);
  return placeAt(up, [HX + 0.15, FLOOR.pod + 1.0, HZ]);
}

///////////////
// The engine bay
///////////////

// A flange on a pipe along `axis` ('x', 'y' or 'z').
function flange(parent, k, [x, y, z], r, axis) {
  const f = cyl(parent, r, r, 0.035, k.iron, x, y, z, 12, false);
  if (axis === 'x') f.rotation.z = Math.PI / 2;
  if (axis === 'z') f.rotation.x = Math.PI / 2;
  return f;
}

// A lagged length of pipe from a to b: the wrap and its bands.
function lagged(parent, k, a, b, r) {
  tube(parent, a, b, r, k.lag, 10);
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.22));
  for (let i = 1; i < n; i += 1) {
    const at = a.map((v, j) => v + ((b[j] - v) * i) / n);
    const d = a.map((v, j) => ((b[j] - v) / n) * 0.06);
    tube(parent, at.map((v, j) => v - d[j]), at.map((v, j) => v + d[j]), r + 0.008, k.band, 10);
  }
}

// The gauge board's face.
function gaugeBoard(pen, w, h) {
  pen.fillStyle = '#4E555C';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#22262A';
  pen.lineWidth = h * 0.02;
  pen.strokeRect(pen.lineWidth / 2, pen.lineWidth / 2, w - pen.lineWidth, h - pen.lineWidth);
  const title = fitFont(pen, 'CENTRE MAIN  TURBOPUMP', w * 0.8, Math.round(h * 0.075), STENCIL, 700, 1);
  text(pen, 'CENTRE MAIN  TURBOPUMP', w / 2, h * 0.08, { font: title, color: PAL.ink, align: 'center', base: 'middle' });
  const dials = [['FUEL IN', 0.55], ['OX IN', 0.6], ['PUMP RPM', 0.15], ['MAN PORT', 0.4], ['MAN STBD', 0.42], ['BRG TEMP', 0.3]];
  const r = h * 0.13;
  dials.forEach(([label, value], i) => {
    const cx = w * (0.18 + (i % 3) * 0.32);
    const cy = h * (0.3 + Math.floor(i / 3) * 0.34);
    gauge(pen, cx, cy, r, value, '');
    const font = fitFont(pen, label, w * 0.26, Math.round(h * 0.05), STENCIL, 700, 1);
    text(pen, label, cx, cy + r * 1.3, { font, color: PAL.ink, align: 'center', base: 'middle' });
  });
  toggles(pen, w * 0.08, w * 0.6, h * 0.9, h * 0.07, 6, (i) => i % 3 !== 2, (i) => i === 5);
  pen.fillStyle = PAL.hazard;
  pen.fillRect(w * 0.67, h * 0.845, w * 0.29, h * 0.11);
  const warn = fitFont(pen, 'HOT PIPES', w * 0.26, Math.round(h * 0.06), STENCIL, 700, 1);
  text(pen, 'HOT PIPES', w * 0.815, h * 0.9, { font: warn, color: PAL.hazardInk, align: 'center', base: 'middle' });
}

// The tool rack's shadow board: pegboard holes, a painted outline behind each tool's place.
function shadowBoard(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = 'rgba(40,30,20,0.55)';
  for (let x = w * 0.04; x < w; x += w * 0.05) for (let y = h * 0.05; y < h; y += w * 0.05) pen.fillRect(x, y, 2, 2);
  pen.strokeStyle = '#F2F0E8';
  pen.lineWidth = Math.max(2, w * 0.006);
  for (let i = 0; i < 5; i += 1) pen.strokeRect(w * (0.08 + i * 0.1) - 6, h * 0.1, 12 + i * 2, h * (0.34 + i * 0.05));
  pen.strokeRect(w * 0.62, h * 0.12, w * 0.32, h * 0.14);
  pen.strokeRect(w * 0.62, h * 0.38, w * 0.32, h * 0.08);
  pen.fillStyle = '#2A2C2E';
  pen.fillRect(w * 0.2, h * 0.84, w * 0.6, h * 0.12);
  const font = fitFont(pen, 'TOOLS - SIGN OUT', w * 0.56, Math.round(h * 0.08), STENCIL, 700, 1);
  text(pen, 'TOOLS - SIGN OUT', w * 0.5, h * 0.9, { font, color: '#F2F0E8', align: 'center', base: 'middle' });
}

function engineBay(zone, k, p) {
  const fixed = new THREE.Group();
  zone.add(fixed);
  const y0 = FLOOR.spine;
  const { x, z0, z1 } = BAY;
  const stripes = [];

  // The shell: grating underfoot, pale walls and ceiling, the door's opening forward.
  for (const s of [-1, 1]) box(fixed, 0.04, TOP - y0, z1 - z0, k.walls, s * (x + 0.02), (y0 + TOP) / 2, (z0 + z1) / 2, false);
  box(fixed, x * 2 + 0.08, TOP - y0, 0.04, k.walls, 0, (y0 + TOP) / 2, z0 - 0.02, false);
  for (const s of [-1, 1]) box(fixed, x - DOOR.half, TOP - y0, 0.04, k.walls, (s * (x + DOOR.half)) / 2, (y0 + TOP) / 2, z1 + 0.02, false);
  box(fixed, DOOR.half * 2, TOP - y0 - DOOR.high, 0.04, k.walls, 0, (TOP + y0 + DOOR.high) / 2, z1 + 0.02, false);
  box(fixed, x * 2 + 0.08, 0.04, z1 - z0 + 0.08, k.walls, 0, TOP + 0.02, (z0 + z1) / 2, false);
  box(fixed, x * 2, 0.08, z1 - z0, k.grate, 0, y0 - 0.04, (z0 + z1) / 2, false);
  for (let z = z0 + 0.25; z < z1; z += 0.25) box(fixed, x * 2, 0.006, 0.02, k.iron, 0, y0 + 0.003, z, false);
  for (const s of [-1, 1]) box(fixed, 0.02, 0.2, z1 - z0, k.trim, s * (x - 0.01), y0 + 0.1, (z0 + z1) / 2, false);

  // The plinth, striped round on the floor, and the guard rail before it, black and yellow.
  const { x: px, y: py, z: pz } = PUMP;
  box(fixed, 0.9, 0.24, 0.66, k.trim, px, y0 + 0.12, pz, false);
  const ring = { w: 1.14, d: 0.86, band: 0.1 };
  stripes.push({ w: ring.w, h: ring.band, at: [px, y0 + 0.004, pz + ring.d / 2 - ring.band / 2], rx: -Math.PI / 2 });
  for (const s of [-1, 1]) stripes.push({ w: ring.band, h: ring.d - ring.band, at: [px + s * (ring.w / 2 - ring.band / 2), y0 + 0.004, pz - ring.band / 2], rx: -Math.PI / 2 });
  stripes.push({ w: 0.9, h: 0.1, at: [px, y0 + 0.17, pz + 0.331] });
  const rz = pz + 0.48;
  for (const rx of [px - 0.5, px + 0.5]) {
    tube(fixed, [rx, y0, rz], [rx, y0 + 1.0, rz], 0.024, k.hazard, 8);
    tube(fixed, [rx, y0 + 1.0, rz], [rx, y0 + 1.0, z0 + 0.05], 0.024, k.hazard, 8);
    for (const oy of [0.3, 0.75]) tube(fixed, [rx, y0 + oy - 0.04, rz], [rx, y0 + oy + 0.04, rz], 0.027, k.ink, 8);
  }
  tube(fixed, [px - 0.5, y0 + 1.0, rz], [px + 0.5, y0 + 1.0, rz], 0.024, k.hazard, 8);
  tube(fixed, [px - 0.5, y0 + 0.55, rz], [px + 0.5, y0 + 0.55, rz], 0.02, k.hazard, 8);
  for (let i = 0; i < 5; i += 1) {
    const bx = px - 0.4 + i * 0.2;
    tube(fixed, [bx - 0.04, y0 + 1.0, rz], [bx + 0.04, y0 + 1.0, rz], 0.027, k.ink, 8);
  }

  // The turbopump: the pump casing, the volute forward, the turbine aft with its fins, on feet.
  const along = (mesh) => {
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  };
  along(cyl(fixed, 0.21, 0.21, 0.5, k.pump, px, py, pz - 0.02, 18, false));
  along(cyl(fixed, 0.31, 0.31, 0.15, k.pump, px, py + 0.03, pz + 0.3, 20, false));
  along(cyl(fixed, 0.12, 0.17, 0.1, k.pipe, px, py, pz + 0.42, 16, false));
  along(cyl(fixed, 0.18, 0.2, 0.2, k.iron, px, py, pz - 0.36, 16, false));
  for (let i = 0; i < 4; i += 1) along(cyl(fixed, 0.235, 0.235, 0.018, k.iron, px, py, pz - 0.28 - i * 0.05, 18, false));
  for (const oz of [-0.2, 0.15]) for (const s of [-1, 1]) box(fixed, 0.08, py - y0 - 0.36, 0.08, k.iron, px + s * 0.16, (py + y0 + 0.24) / 2 - 0.06, pz + oz, false);
  for (const oz of [-0.1, 0.2]) flange(fixed, k, [px, py, pz + oz], 0.235, 'z');
  // The feed lines down from the tanks in the spine: one into the volute's eye, one into the
  // pump's side, each with a valve and its wheel.
  run(fixed, [[px, py, pz + 0.47], [px, py, pz + 0.66], [px, TOP, pz + 0.66]], 0.06, k.pipe, 12);
  ball(fixed, 0.065, k.pipe, px, py, pz + 0.66, 12, 8, false);
  flange(fixed, k, [px, py + 0.55, pz + 0.66], 0.095, 'y');
  flange(fixed, k, [px, TOP - 0.06, pz + 0.66], 0.095, 'y');
  run(fixed, [[px - 0.21, py + 0.02, pz - 0.05], [px - 0.45, py + 0.02, pz - 0.05], [px - 0.45, TOP, pz - 0.05]], 0.05, k.pipe, 12);
  ball(fixed, 0.055, k.pipe, px - 0.45, py + 0.02, pz - 0.05, 12, 8, false);
  for (const [vx, vz] of [[px, pz + 0.66], [px - 0.45, pz - 0.05]]) {
    box(fixed, 0.15, 0.17, 0.15, k.iron, vx, py + 0.8, vz, false);
    cyl(fixed, 0.015, 0.015, 0.14, k.steel, vx + 0.12, py + 0.8, vz, 6, false).rotation.z = Math.PI / 2;
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 16), k.danger);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(vx + 0.19, py + 0.8, vz);
    fixed.add(wheel);
  }
  stencil(fixed, 'FUEL', 0.04, { color: PAL.ink, ground: '#7A2E1E', at: { x: px, y: py + 0.35, z: pz + 0.73 } });
  stencil(fixed, 'OX', 0.04, { color: PAL.ink, ground: '#2E5A8A', at: { x: px - 0.45, y: py + 0.35, z: pz + 0.015 } });

  // The discharge up from the volute to the tee, and the two manifolds out through the side walls
  // to the big engines' pylons: flanged, valved, lagged.
  const head = { y: TOP - 0.55, z: pz - 0.08 };
  run(fixed, [[px + 0.22, py + 0.18, pz + 0.3], [px + 0.22, head.y, pz + 0.3], [px + 0.22, head.y, head.z]], 0.06, k.pipe, 12);
  ball(fixed, 0.065, k.pipe, px + 0.22, head.y, pz + 0.3, 12, 8, false);
  ball(fixed, 0.1, k.iron, px + 0.22, head.y, head.z, 12, 8, false);
  for (const s of [-1, 1]) {
    const from = px + 0.22 + s * 0.1;
    const to = s * (x + 0.02);
    const valve = s * 0.66;
    tube(fixed, [from, head.y, head.z], [to, head.y, head.z], 0.065, k.pipe, 12);
    lagged(fixed, k, [from + s * 0.06, head.y, head.z], [valve - s * 0.12, head.y, head.z], 0.088);
    for (const fx of [valve - s * 0.1, valve + s * 0.1]) flange(fixed, k, [fx, head.y, head.z], 0.1, 'x');
    box(fixed, 0.16, 0.18, 0.17, k.iron, valve, head.y, head.z, false);
    cyl(fixed, 0.015, 0.015, 0.16, k.steel, valve, head.y + 0.16, head.z, 6, false);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.013, 6, 16), k.danger);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(valve, head.y + 0.24, head.z);
    fixed.add(wheel);
    box(fixed, 0.03, 0.34, 0.34, k.iron, s * (x - 0.015), head.y, head.z, false);
    flange(fixed, k, [s * (x - 0.04), head.y, head.z], 0.12, 'x');
    stencil(fixed, s > 0 ? 'TO PORT MAIN' : 'TO STBD MAIN', 0.04, { color: PAL.stencil, ground: PAL.hazard, at: { x: (valve + to) / 2, y: head.y - 0.12, z: head.z + 0.071 } });
  }

  // The turbine's exhaust, hot, lagged up through the ceiling; the centre engine's feed through
  // the aft wall at its flange.
  lagged(fixed, k, [px, py, pz - 0.5], [px, py, z0 + 0.12], 0.11);
  lagged(fixed, k, [px, py + 0.1, z0 + 0.16], [px, TOP, z0 + 0.16], 0.1);
  ball(fixed, 0.12, k.lag, px, py + 0.02, z0 + 0.16, 12, 8, false);
  along(cyl(fixed, 0.3, 0.3, 0.03, k.iron, px, py + 0.55, z0 + 0.015, 20, false));
  stencil(fixed, 'HOT  DO NOT TOUCH', 0.035, { color: PAL.stencil, ground: PAL.hazard, at: { x: px, y: py + 0.62, z: z0 + 0.3 } });

  // The gauge board on the port wall, its lamps and valve knobs under it.
  const gb = { x: x - 0.02, y: y0 + 1.25, z: -8.95, w: 1.0, h: 0.68 };
  box(fixed, 0.05, gb.h + 0.06, gb.w + 0.06, k.trim, gb.x, gb.y, gb.z, false);
  sign(fixed, gb.w, gb.h, gaugeBoard, { x: gb.x - 0.027, y: gb.y, z: gb.z, ry: -Math.PI / 2, ppm: 360 });
  for (const [dz, mat] of [[-0.3, k.green], [-0.2, k.green], [-0.1, k.amber], [0.0, k.red]]) box(fixed, 0.02, 0.04, 0.04, mat, gb.x - 0.03, gb.y - gb.h / 2 - 0.08, gb.z + dz, false);
  for (const dz of [0.15, 0.27, 0.39]) cyl(fixed, 0.025, 0.025, 0.05, k.ink, gb.x - 0.04, gb.y - gb.h / 2 - 0.08, gb.z + dz, 10, false).rotation.z = Math.PI / 2;

  // The tool rack on the starboard wall: a pegboard, its shadow board, the tools on their pegs, a
  // bench under it with two tool boxes.
  const tr = { x: -x + 0.02, y: y0 + 1.15, z: -9.0, w: 1.0, h: 0.8 };
  box(fixed, 0.03, tr.h, tr.w, k.peg, tr.x, tr.y, tr.z, false);
  sign(fixed, tr.w, tr.h, shadowBoard, { x: tr.x + 0.017, y: tr.y, z: tr.z, ry: Math.PI / 2, ppm: 240, transparent: true });
  for (let i = 0; i < 5; i += 1) {
    const tz = tr.z + tr.w / 2 - tr.w * (0.08 + i * 0.1);
    const len = tr.h * (0.32 + i * 0.05);
    const ty = tr.y + tr.h / 2 - tr.h * 0.1 - len / 2;
    box(fixed, 0.015, len, 0.02 + i * 0.003, k.chrome, tr.x + 0.03, ty, tz, false);
    box(fixed, 0.015, 0.05, 0.05 + i * 0.006, k.chrome, tr.x + 0.03, ty + len / 2, tz, false);
  }
  const hz = tr.z - tr.w * 0.28;
  box(fixed, 0.03, 0.035, tr.w * 0.27, k.tool, tr.x + 0.035, tr.y + tr.h * 0.31, hz, false);
  box(fixed, 0.05, 0.09, 0.05, k.iron, tr.x + 0.04, tr.y + tr.h * 0.31, hz - tr.w * 0.14, false);
  box(fixed, 0.03, 0.03, tr.w * 0.28, k.tool, tr.x + 0.035, tr.y + tr.h * 0.08, hz, false);
  box(fixed, 0.04, 0.04, 0.06, k.chrome, tr.x + 0.035, tr.y + tr.h * 0.08, hz - tr.w * 0.15, false);
  box(fixed, 0.24, 0.04, 0.9, k.steel, tr.x + 0.12, y0 + 0.5, tr.z, false);
  box(fixed, 0.22, 0.18, 0.36, k.tool, tr.x + 0.12, y0 + 0.61, tr.z - 0.2, false);
  box(fixed, 0.2, 0.12, 0.3, k.iron, tr.x + 0.12, y0 + 0.58, tr.z + 0.22, false);
  for (const oz of [-0.4, 0.4]) box(fixed, 0.03, 0.5, 0.03, k.steel, tr.x + 0.2, y0 + 0.25, tr.z + oz, false);

  // The aft access hatch to starboard of the exhaust: a yellow frame, the door, its wheel and dogs.
  const ah = { x: -0.62, y: y0 + 0.95, z: z0 + 0.03, w: 0.56, h: 0.8 };
  for (const s of [-1, 1]) {
    box(fixed, 0.07, ah.h + 0.14, 0.05, k.hazard, ah.x + s * (ah.w / 2 + 0.035), ah.y, ah.z, false);
    box(fixed, ah.w + 0.14, 0.07, 0.05, k.hazard, ah.x, ah.y + s * (ah.h / 2 + 0.035), ah.z, false);
  }
  box(fixed, ah.w, ah.h, 0.04, k.lid, ah.x, ah.y, ah.z + 0.005, false);
  const hatchWheel = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.014, 6, 18), k.steel);
  hatchWheel.position.set(ah.x, ah.y, ah.z + 0.07);
  fixed.add(hatchWheel);
  for (let i = 0; i < 3; i += 1) box(fixed, 0.24, 0.016, 0.016, k.steel, ah.x, ah.y, ah.z + 0.07, false).rotation.z = (i * Math.PI) / 3;
  cyl(fixed, 0.03, 0.03, 0.06, k.iron, ah.x, ah.y, ah.z + 0.05, 10, false).rotation.x = Math.PI / 2;
  for (const [ox, oy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) box(fixed, 0.06, 0.04, 0.04, k.iron, ah.x + ox * (ah.w / 2 - 0.05), ah.y + oy * (ah.h / 2 - 0.05), ah.z + 0.04, false);
  stencil(fixed, 'AFT ACCESS', 0.05, { color: PAL.stencil, at: { x: ah.x, y: ah.y + ah.h / 2 + 0.16, z: z0 + 0.003 } });

  // An extinguisher by the door, the amber lamp in its cage over the pump.
  const ex = { x: -x + 0.12, z: z1 - 0.2 };
  cyl(fixed, 0.075, 0.075, 0.48, k.danger, ex.x, y0 + 0.62, ex.z, 12, false);
  ball(fixed, 0.075, k.danger, ex.x, y0 + 0.86, ex.z, 12, 6, false);
  cyl(fixed, 0.02, 0.025, 0.08, k.ink, ex.x, y0 + 0.95, ex.z, 8, false);
  box(fixed, 0.03, 0.06, 0.2, k.steel, -x + 0.015, y0 + 0.6, ex.z, false);
  lamp(fixed, [0, TOP - 0.1, -9.15], { face: 'down', size: 0.2, color: '#FFC890', guard: true, halo: 0.5, opacity: 0.35 });

  sheet(fixed, stripes, p.stripes, 0.24);
  flatten(fixed);
  bake(fixed);
}

///////////////
// Build
///////////////

export function build({ zones }) {
  const k = materials();
  const p = patterns();
  passage(zones.spine, k, p);
  trunkTop(zones.spine, k);
  pod(zones.pod, k, p);
  trunkFoot(zones.pod, k);
  engineBay(zones.engine, k, p);
  // The lights: three down the passage, two cool white in P1, one amber in the engine bay.
  for (const z of [3.2, -1.6, -6.2]) {
    const light = new THREE.PointLight('#FFE6C2', 2.3, 7.5, 1.6);
    light.position.set(0, TOP - 0.45, z);
    zones.spine.add(light);
  }
  for (const z of [1.3, 3.2]) {
    const light = new THREE.PointLight('#F4F0E4', 1.9, 5, 1.6);
    light.position.set(1.7, CEILING.pod - 0.35, z);
    zones.pod.add(light);
  }
  const amber = new THREE.PointLight('#FFC890', 2.6, 6, 1.5);
  amber.position.set(0, TOP - 0.45, -9.15);
  zones.engine.add(amber);
  return {};
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'mule-trunk-down',
    part: 'mule-trunk-down',
    kind: 'ladder',
    act: 'go',
    label: 'Drop trunk: down into pod P1',
    seconds: 2.4,
    to: { at: LADDERS.pod.bottom, from: [HX, FLOOR.spine + 0.1, HZ], facing: -Math.PI / 2, seconds: 2.4, how: 'climb' },
  },
  {
    id: 'mule-trunk-up',
    part: 'mule-trunk-up',
    kind: 'ladder',
    act: 'go',
    label: 'Drop trunk: up to the spine',
    seconds: 2.4,
    to: { at: LADDERS.pod.top, from: [HX, FLOOR.spine + 0.1, HZ], facing: 0, seconds: 2.4, how: 'climb' },
  },
];

export function idle() {}

export function cockpit() {
  return {};
}
