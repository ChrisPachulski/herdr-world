// The main deck's run aft from the bridge: the hall down the starboard side (16, 30, 31), the lit
// passage aft of the hatch room (19) and the engine room across the stern with its pilot light
// (34, 35).
//
// The hall: a maroon deck; to starboard the hull's curve, riveted grey-green plates between dark
// ribs, four rimmed portholes in it and a pair of pipes along its foot; to port tan panels over a
// teal plinth with a low rail, and square panels with maroon insets aft of the game room's door,
// gaps left for the game room's and the galley's doors (lounge.js builds their leaves and frames);
// over it a ceiling of ribs with green tubes, a long tube where the ceiling's chamfer meets the
// port wall, and pipes overhead; forward of the game room's door the console bank (31): an olive
// cabinet with a half-round gauge and two hoses, a tall column of vents, blue screens, a grille
// and dials, and at its foot an open cable box spilling wires. Its ends are the hatch room's wall
// (hold.js) and the bridge's door (bridge.js).
//
// The passage: a vault of lit pale-green panels between dark green ribs, panelled walls of teal
// insets in pale frames with small consoles and lamps, a pipe and a hanging cable, and at its end
// the engine room's door, a single round-cornered leaf in an olive frame that slides into the
// bulkhead as the owner comes up to it. The quarters' and the closet's doors are lounge.js's.
//
// The engine room: rust-red riveted plates following the hull as it narrows aft; the big round
// furnace housing on the after wall, its glowing orange slots under a black-and-yellow hazard band,
// and under them the PILOT LIGHT, a blue flame in a round window under a curved sign; a ladder up
// the port side to a hatch, a switch panel and a valve wheel, an olive pillar, a hose reel and a
// porthole. The slots, the flame and the room's lamp burn up with the flight and flash white with
// the dark matter engine's flash. The ladder stands to port (the plan's block) where frame 34 has it
// to starboard of the housing.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the hall, the passage and the engine room, with the console bank's and
//                          the pillar's blocks added; the hatch room's and the engine room's doors
//                          (plan.js OWN.corridor)
//   build({ zones })       builds into zones.corridor, zones.passage and zones.engine
//   controls               the valve wheel and the pilot light
//   idle(t, own, drive)    the engine room's door and its block, what of the engine room is drawn,
//                          the slots, the flame and the lamp with the burn, the passage's lamps
//   cockpit(g, m, parts)   nothing: none of it is seen from outside while boarding
import { THREE, std, basic, glow, sign, canvasTex } from '../../../storyboard/rig.js';
import { SOURCE, FACE, hash, lit, batch, cel, rivets, roundLeaf, tube, behind } from './kit.js';
import { OWN, LAYOUT, DOOR_BLOCKS, toRoom, toShip, within, onSkin } from './plan.js';
import { flash, SECONDS } from './darkmatter.js';

const TAU = Math.PI * 2;

///////////////
// Measurements
///////////////

const H = LAYOUT.hall;
const WALL = H.x1 - 0.012;                          // the hall's port wall, a little short of the lounge's
const TOP = 2.45;                                   // the hall's ceiling
const EAVE = 2.3;                                   // the port wall's head, where the ceiling's chamfer meets it
const CHAMFER = 0.45;                               // where the chamfer meets the flat ceiling
const BEND = { x: -1.05, y: 0.85, r: 1.6 };         // the starboard wall's curve: its middle and radius
const FOOT = BEND.x - BEND.r;                       // the starboard wall at the deck
const BAY = 0.75;                                   // one panel of the port wall
const PORTS = H.ports.map(([, , z]) => z).sort((a, b) => a - b);
const RIBS = [H.z0 + 0.08, ...PORTS.slice(1).map((z, k) => (z + PORTS[k]) / 2), H.z1 - 0.08];
const PORT_Y = 1.55;                                // the portholes' middles over the deck, on the curve
// The doorways in the port wall, each left open its width and a margin for its frame (lounge.js).
const GAPS = [[LAYOUT.lounge.door[2], 1.2], [LAYOUT.galley.door[2], 1.0]].map(([z, wide]) => [z - wide / 2 - 0.06, z + wide / 2 + 0.06]);
// The console bank forward of the game room's door (31): the olive cabinet, the tall column, and
// the cable box open in the deck before the column; and where the feet stop short of it.
const BANK = { cab: [3.24, 3.72], column: [3.72, 4.42], deep: 0.37, box: { x: [0.1, 0.4], z: [3.8, 4.34], down: 0.24 } };
const BANK_BLOCK = { at: [0.45, 3.84], half: [0.36, 0.62] };
const HALL_LAMPS = [[-0.6, 2.1, 2.0], [-0.6, 2.1, 5.0]];

const S = LAYOUT.passage;
const SIDE = S.half - 0.012;                        // the passage's side walls
const FRONT = S.z1 - 0.05;                          // its forward wall's face, before the hatch room's door
const BACK = S.z0 + 0.08;                           // the bulkhead's face, the engine room's door in it
const KNEE = 2.2;                                   // where the vault springs from the side walls
const VAULT = [[-SIDE, KNEE], [-0.72, 2.48], [-0.32, 2.58], [0.32, 2.58], [0.72, 2.48], [SIDE, KNEE]];
const VAULT_RIBS = [BACK + 0.04, -4.62, -4.13, -3.64, FRONT - 0.04];
const SIDE_DOOR = { z: LAYOUT.quarters.door[2], half: 0.46, high: 2.16 };   // the doorways in the side walls (lounge.js)
const AHEAD = { half: 0.66, high: 2.25 };           // the doorway to the hatch room (hold.js)

const E = LAYOUT.engine;
const AFT_FACE = E.z1 - 0.08;                       // the bulkhead's engine-room face
const DOOR = { half: 0.55, high: 2.15, leaf: 1.18, tall: 2.2, travel: 1.2, z: E.door[2] };   // the engine room's doorway, its leaf and how far it slides
const OPEN = 0.45;                                  // seconds the door takes to open or shut
const INSET = 0.12;                                 // the engine room's lining, inside the hull's skin (hull metres)
const CAP = 2.5;                                    // its ceiling, at most
const ROUND = 22;                                   // steps round its section
const RINGS = [AFT_FACE, -5.9, -6.5, -7.1, E.z0];   // the sections its lining is swept through
const DRUM = { x: E.housing[0], z: E.housing[2], r: 1.0, low: 0.12, high: 1.95, top: 2.24, reach: 2.3 };   // the furnace housing
const PILOT = { y: 0.5, r: 0.12 };                  // the pilot light's window, on the housing's face
const LADDER = { z: -6.6, foot: 2.12, head: [1.66, 2.02], wide: 0.42 };
const PILLAR = { at: [1.55, -5.6], r: 0.2 };
const ENGINE_LAMP = { at: [0.3, 2.2, -5.55], color: '#FF9A50', power: 1.0, reach: 5.0 };

///////////////
// The areas
///////////////

const [HALL, PASSAGE, ENGINE] = OWN.corridor.areas;
export const AREAS = [
  { ...HALL, blocks: [...HALL.blocks, BANK_BLOCK] },
  PASSAGE,
  { ...ENGINE, blocks: [...ENGINE.blocks, { at: PILLAR.at, r: PILLAR.r }] },
];
export const DOORWAYS = OWN.corridor.doorways;

///////////////
// Shapes
///////////////

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const NONE = new THREE.Matrix4();

// Quads gathered with their uv, each turned to face a point given for it; a geometry when done.
function sheet() {
  const pos = [];
  const uv = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const n = new THREE.Vector3();
  const o = new THREE.Vector3();
  // Corners p (four [x, y, z], in order round it) and their uv q, facing the point `toward`.
  function quad(p, q, toward) {
    o.set(...p[0]);
    a.set(...p[1]).sub(o);
    b.set(...p[2]).sub(o);
    n.crossVectors(a, b);
    const ahead = n.dot(a.set(...toward).sub(o)) >= 0;
    for (const k of ahead ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
      pos.push(...p[k]);
      uv.push(...q[k]);
    }
  }
  function done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }
  return { quad, done };
}

// A surface swept along z from z0 to z1 through `points` ([x, y] each), facing the point `toward`
// ([x, y]) of its section; its uv in tiles of tile[0] along z and tile[1] round the section, or,
// with `each`, one tile round each step of it.
function sweep(points, z0, z1, toward, tile = [1, 1], each = false) {
  const s = sheet();
  let round = 0;
  for (let i = 0; i + 1 < points.length; i += 1) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    const step = Math.hypot(bx - ax, by - ay);
    const [v0, v1] = each ? [0, 1] : [round / tile[1], (round + step) / tile[1]];
    const [u0, u1] = [z0 / tile[0], z1 / tile[0]];
    s.quad([[ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1]], [[u0, v0], [u0, v1], [u1, v1], [u1, v0]], [toward[0], toward[1], (z0 + z1) / 2]);
    round += step;
  }
  return s.done();
}

// The uv of a flat geometry laid on the deck: tiles of `tile` metres across x and z.
function tiled(g, tile) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) g.attributes.uv.setXY(i, p.getX(i) / tile, p.getZ(i) / tile);
  return g;
}

// A rib: a bar `wide` along z and `deep` out of the surface, from a to b round a section, standing
// proud toward the point `toward`.
function rib(kit, a, b, wide, deep, material, toward) {
  const from = V(...a);
  const along = V(...b).sub(from);
  const long = along.length();
  along.normalize();
  const across = V(0, 0, 1);
  const out = new THREE.Vector3().crossVectors(along, across).normalize();
  const mid = from.addScaledVector(along, long / 2);
  if (out.dot(V(...toward).sub(mid)) < 0) out.negate();
  const placed = new THREE.Matrix4().makeBasis(across, out, across.clone().cross(out));
  placed.setPosition(mid.addScaledVector(out, deep / 2 - 0.01));
  kit.put(new THREE.BoxGeometry(wide, deep, long), material, placed);
}

// A pipe from a to b, r round, `sides` faces round.
function pipe(kit, a, b, r, material, sides = 8) {
  const from = V(...a);
  const along = V(...b).sub(from);
  const long = along.length();
  const placed = new THREE.Matrix4().compose(from.addScaledVector(along, 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), along.normalize()), V(1, 1, 1));
  kit.put(new THREE.CylinderGeometry(r, r, long, sides, 1, true), material, placed);
}

// A pipe through `points`, with a ball at each bend.
function run(kit, points, r, material, sides = 8) {
  for (let i = 0; i + 1 < points.length; i += 1) pipe(kit, points[i], points[i + 1], r, material, sides);
  for (const at of points.slice(1, -1)) kit.add(new THREE.SphereGeometry(r * 1.02, sides, 4), material, ...at);
}

// A hose or a wire along a smooth curve through `points`.
function hose(kit, points, r, material, steps = 10, sides = 5) {
  kit.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), steps, r, sides), material);
}

// A flat wall's face from an outline of [x, y] points in its own plane, at z, facing +z or, with
// `back`, -z; its uv in metres.
function face(outline, z, material, back = false) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
  mesh.position.z = z;
  if (back) mesh.rotation.y = Math.PI;
  return mesh;
}

// The matrix that stands a thing at `at` facing out along [nx, ny] in the plane of a section (x
// across, y up), its up as near the room's up as that allows.
function facing(at, nx, ny) {
  const out = V(nx, ny, 0).normalize();
  const up = V(0, 0, 1).cross(out).normalize();
  if (up.y < 0) up.negate();
  const side = up.clone().cross(out);
  return new THREE.Matrix4().makeBasis(side, up, out).setPosition(V(...at));
}
const ahead = (placed, dz) => placed.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, dz));

// Plain geometries merged into one, for a window made of several panes.
function mergeAll(list) {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const count = flat.reduce((sum, g) => sum + g.attributes.position.count, 0);
  const merged = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const data = new Float32Array(count * size);
    let k = 0;
    for (const g of flat) {
      data.set(g.attributes[name].array, k * size);
      k += g.attributes.position.count;
    }
    merged.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  merged.computeBoundingSphere();
  return merged;
}

///////////////
// Materials
///////////////

// A surface printed from a canvas, lit by the room, never darker than `floor` of itself.
function printed(w, h, draw, { floor = 0.2, side = THREE.FrontSide } = {}) {
  const map = canvasTex(w, h, draw);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  const material = cel('#FFFFFF', { floor: 0, side });
  material.map = map;
  material.emissive.setRGB(floor, floor, floor);
  material.emissiveMap = map;
  return material;
}

// Riveted plates of `color` (kit.rivets), one plate to a tile; `repeat` for a surface whose uv is
// in metres.
function plates(color, floor = 0.2, repeat = 1) {
  const material = cel('#FFFFFF', { floor: 0 });
  material.map = rivets(color, 28);
  if (repeat !== 1) {
    material.map = material.map.clone();
    material.map.repeat.set(repeat, repeat);
    material.map.needsUpdate = true;
  }
  material.emissive.setRGB(floor, floor, floor);
  material.emissiveMap = material.map;
  return material;
}

// A panel drawn with a border: `edge` round `fill`, `line` pixels thick.
function framed(pen, x, y, w, h, fill, edge, line) {
  pen.fillStyle = edge;
  pen.fillRect(x, y, w, h);
  pen.fillStyle = fill;
  pen.fillRect(x + line, y + line, w - 2 * line, h - 2 * line);
}

///////////////
// Drawings
///////////////

// The hall's deck: big maroon tiles with dark seams (16, 30), one to the tile.
function maroonTile(pen, w, h) {
  pen.fillStyle = SOURCE.maroon;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255,255,255,0.05)';
  pen.fillRect(4, 4, w - 8, h - 8);
  pen.strokeStyle = '#3A1218';
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, w - 3, h - 3);
}

// One bay of the port wall (30): a teal plinth with a dark grille, a tall tan panel in a brown frame,
// and a teal band at its head with a small tan inset; BAY metres wide and EAVE tall.
function tanBay(pen, w, h) {
  const y = (m) => h * (1 - m / EAVE);
  pen.fillStyle = '#3E7A70';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#21423C';
  pen.fillRect(w * 0.1, y(0.36), w * 0.8, y(0.08) - y(0.36));
  pen.fillStyle = '#5E9A8E';
  for (let k = 0; k < 5; k += 1) pen.fillRect(w * 0.13, y(0.33 - k * 0.05), w * 0.74, 2);
  framed(pen, w * 0.06, y(1.92), w * 0.88, y(0.48) - y(1.92), SOURCE.panelTan, '#6A4E2E', 5);
  pen.fillStyle = 'rgba(0,0,0,0.08)';
  pen.fillRect(w * 0.06 + 5, y(1.92) + 5, w * 0.1, y(0.48) - y(1.92) - 10);
  framed(pen, w * 0.18, y(2.22), w * 0.64, y(2.0) - y(2.22), '#B8A578', '#2E5A52', 3);
}

// One bay of square panels with maroon insets crossed by slats (31), on the same plinth.
function insetBay(pen, w, h) {
  const y = (m) => h * (1 - m / EAVE);
  pen.fillStyle = '#4C6A64';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#26403B';
  pen.fillRect(w * 0.1, y(0.36), w * 0.8, y(0.08) - y(0.36));
  for (const [lo, hi] of [[0.5, 1.2], [1.28, 1.98]]) {
    framed(pen, w * 0.07, y(hi), w * 0.86, y(lo) - y(hi), '#5C1E28', '#8FA39A', 7);
    pen.fillStyle = '#3E1218';
    for (let k = 1; k < 4; k += 1) pen.fillRect(w * 0.07 + 7, y(lo + ((hi - lo) * k) / 4), w * 0.86 - 14, 3);
  }
  framed(pen, w * 0.07, y(2.24), w * 0.86, y(2.04) - y(2.24), '#3A5E8A', '#2A4040', 3);
}

// The hall's ceiling: dull olive boards with seams.
function boards(pen, w, h) {
  pen.fillStyle = '#5E5D46';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#45442F';
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, h / 2 - 1, w, 2);
  pen.fillStyle = 'rgba(255,255,255,0.06)';
  pen.fillRect(6, 6, w - 12, h / 2 - 10);
}

// The chamfer over the port wall (30, 31): slate-blue panels in teal frames.
function chamferPanel(pen, w, h) {
  framed(pen, 0, 0, w, h, '#4E6F8A', '#2C5650', 6);
  pen.fillStyle = 'rgba(255,255,255,0.08)';
  pen.fillRect(8, 8, w - 16, h * 0.25);
}

// The console bank's column (31), from its head: two round vents, a dark panel for three blue
// screens over a grille of squares, and two round dials at its foot.
function columnFace(pen, w, h) {
  pen.fillStyle = '#9AA595';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#4A5448';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  for (const x of [0.3, 0.7]) {
    pen.fillStyle = '#5E665A';
    pen.beginPath();
    pen.arc(w * x, h * 0.06, w * 0.15, 0, TAU);
    pen.fill();
    pen.fillStyle = '#C3CBBE';
    for (let k = -2; k <= 2; k += 1) pen.fillRect(w * (x - 0.11), h * 0.06 + k * w * 0.05, w * 0.22, 2);
  }
  framed(pen, w * 0.1, h * 0.14, w * 0.8, h * 0.62, '#3A4048', '#272C30', 4);
  pen.strokeStyle = '#1A1E22';
  pen.lineWidth = 2;
  for (let k = 0; k <= 6; k += 1) {
    pen.beginPath();
    pen.moveTo(w * (0.18 + k * 0.107), h * 0.5);
    pen.lineTo(w * (0.18 + k * 0.107), h * 0.7);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(w * 0.18, h * (0.5 + k * 0.033));
    pen.lineTo(w * 0.82, h * (0.5 + k * 0.033));
    pen.stroke();
  }
  for (const x of [0.3, 0.7]) {
    pen.fillStyle = '#4A5248';
    pen.beginPath();
    pen.arc(w * x, h * 0.85, w * 0.15, 0, TAU);
    pen.fill();
  }
}

// The olive cabinet's half-round gauge (31): a cream dial with a red sector and a black needle.
function halfGauge(pen, w, h) {
  pen.fillStyle = '#3C4224';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#E6E2C2';
  pen.beginPath();
  pen.arc(w / 2, h * 0.9, w * 0.42, Math.PI, TAU);
  pen.fill();
  pen.strokeStyle = '#C23A2C';
  pen.lineWidth = w * 0.06;
  pen.beginPath();
  pen.arc(w / 2, h * 0.9, w * 0.34, Math.PI * 1.7, Math.PI * 1.95);
  pen.stroke();
  pen.strokeStyle = '#1A1A1A';
  pen.lineWidth = w * 0.025;
  pen.beginPath();
  pen.moveTo(w / 2, h * 0.9);
  pen.lineTo(w * 0.32, h * 0.32);
  pen.stroke();
}

// One bay of the passage's walls (19): a pale grey-green frame round a tall teal panel and a short
// one under it, a thin blue lamp strip at the head; KNEE tall.
function passageBay(pen, w, h) {
  const y = (m) => h * (1 - m / KNEE);
  pen.fillStyle = '#AEBBA8';
  pen.fillRect(0, 0, w, h);
  framed(pen, w * 0.08, y(2.12), w * 0.84, y(2.02) - y(2.12), '#7FD8F0', '#5D6E66', 3);
  framed(pen, w * 0.08, y(1.94), w * 0.84, y(0.72) - y(1.94), '#3B8A84', '#6E8279', 5);
  pen.fillStyle = 'rgba(255,255,255,0.1)';
  pen.fillRect(w * 0.08 + 5, y(1.94) + 5, w * 0.84 - 10, (y(0.72) - y(1.94)) * 0.08);
  framed(pen, w * 0.08, y(0.62), w * 0.84, y(0.1) - y(0.62), '#3B8A84', '#6E8279', 5);
  pen.fillStyle = '#7E8C80';
  pen.fillRect(0, y(0.06), w, h - y(0.06));
}

// The passage's deck: green-grey tiles.
function passageTile(pen, w, h) {
  pen.fillStyle = '#4E7C6C';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#2F4E44';
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, w - 3, h - 3);
}

// A lit panel of the vault (19): pale green, brightest at its middle.
function vaultPanel(pen, w, h) {
  const r = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
  r.addColorStop(0, '#E6FFF0');
  r.addColorStop(1, '#A2F2C6');
  pen.fillStyle = r;
  pen.fillRect(0, 0, w, h);
}

// The small purple console (19): a green screen over a strip for its lamps and a dark grille.
function purpleConsole(pen, w, h) {
  framed(pen, 0, 0, w, h, '#5E4088', '#2C1E40', 4);
  framed(pen, w * 0.15, h * 0.1, w * 0.7, h * 0.3, '#2EBB78', '#1A2A22', 3);
  pen.fillStyle = '#0E3A22';
  for (let k = 0; k < 3; k += 1) pen.fillRect(w * 0.22, h * (0.16 + k * 0.07), w * (0.5 - k * 0.1), 3);
  pen.fillStyle = '#3A2A52';
  pen.fillRect(w * 0.12, h * 0.52, w * 0.76, h * 0.14);
  pen.fillStyle = '#2A1E3A';
  pen.fillRect(w * 0.15, h * 0.72, w * 0.7, h * 0.18);
  pen.fillStyle = '#8C78A8';
  for (let k = 0; k < 4; k += 1) pen.fillRect(w * 0.18, h * (0.75 + k * 0.04), w * 0.64, 2);
}

// The engine room's deck: grey flagstones (34).
function engineTile(pen, w, h) {
  pen.fillStyle = '#756C60';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3E3830';
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, w - 3, h - 3);
  pen.beginPath();
  pen.moveTo(w / 2, 0);
  pen.lineTo(w / 2, h);
  pen.stroke();
}

// The hazard band on the housing (34): black and yellow diagonals over and under a red stripe.
function hazardBand(pen, w, h) {
  pen.fillStyle = '#F2C230';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#141414';
  const band = h * 0.3;
  for (const [y0, y1] of [[0, band], [h - band, h]]) {
    for (let x = -band; x < w + band; x += band * 1.6) {
      pen.beginPath();
      pen.moveTo(x, y1);
      pen.lineTo(x + band * 0.8, y1);
      pen.lineTo(x + band * 0.8 + (y1 - y0), y0);
      pen.lineTo(x + (y1 - y0), y0);
      pen.fill();
    }
  }
  pen.fillStyle = '#B8242A';
  pen.fillRect(0, band, w, h - 2 * band);
  pen.fillStyle = '#141414';
  pen.fillRect(0, band - 2, w, 4);
  pen.fillRect(0, h - band - 2, w, 4);
  pen.strokeStyle = '#141414';
  pen.lineWidth = 6;
  pen.strokeRect(3, 3, w - 6, h - 6);
}

// The pilot light's curved sign (35): a grey band arched over the window, PILOT LIGHT along it in
// pale green. The canvas spans `span` metres across and `tall` up, its foot `low` over the window's
// middle; the band runs from r0 to r1 round that middle, `sweep` either side of upright.
const ARCH = { span: 0.5, tall: 0.2, low: 0.1, r0: 0.175, r1: 0.285, sweep: 0.92 };
function pilotSign(pen, w, h) {
  const ppm = w / ARCH.span;
  const cx = w / 2;
  const cy = h + ARCH.low * ppm;
  const from = -Math.PI / 2 - ARCH.sweep;
  const to = -Math.PI / 2 + ARCH.sweep;
  pen.clearRect(0, 0, w, h);
  pen.beginPath();
  pen.arc(cx, cy, ARCH.r1 * ppm, from, to);
  pen.arc(cx, cy, ARCH.r0 * ppm, to, from, true);
  pen.closePath();
  pen.fillStyle = '#5D6264';
  pen.fill();
  pen.strokeStyle = '#1C1E1E';
  pen.lineWidth = ppm * 0.008;
  pen.stroke();
  const word = 'PILOT LIGHT';
  const ring = ((ARCH.r0 + ARCH.r1) / 2) * ppm;
  pen.font = `800 ${Math.round((ARCH.r1 - ARCH.r0) * ppm * 0.6)}px ${FACE}`;
  pen.fillStyle = '#BFE39A';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const step = (ARCH.sweep * 1.6) / (word.length - 1);
  [...word].forEach((letter, k) => {
    const a = -Math.PI / 2 + (k - (word.length - 1) / 2) * step;
    pen.save();
    pen.translate(cx + Math.cos(a) * ring, cy + Math.sin(a) * ring);
    pen.rotate(a + Math.PI / 2);
    pen.fillText(letter, 0, 0);
    pen.restore();
  });
}

// Inside the pilot light's window (35): a dark chamber, blue at its middle, the burner guard's
// spokes across it.
function chamber(pen, w, h) {
  const r = pen.createRadialGradient(w / 2, h * 0.55, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, '#2C6E8A');
  r.addColorStop(0.6, '#163444');
  r.addColorStop(1, '#0A141A');
  pen.fillStyle = r;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(150,190,210,0.35)';
  pen.lineWidth = w * 0.015;
  for (const a of [0.35, 0.75, 2.4, 2.8]) {
    pen.beginPath();
    pen.moveTo(w / 2 + Math.cos(a) * w * 0.12, h / 2 + Math.sin(a) * h * 0.12);
    pen.lineTo(w / 2 + Math.cos(a) * w * 0.48, h / 2 + Math.sin(a) * h * 0.48);
    pen.stroke();
  }
}

// The flame: a blue tongue with a white heart, on black so that it only adds its light.
function flameShape(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  const tongue = (scale, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.moveTo(w / 2, h * (1 - 0.95 * scale));
    pen.bezierCurveTo(w * (0.5 + 0.16 * scale), h * (1 - 0.6 * scale), w * (0.5 + 0.36 * scale), h * 0.86, w / 2, h * 0.97);
    pen.bezierCurveTo(w * (0.5 - 0.36 * scale), h * 0.86, w * (0.5 - 0.14 * scale), h * (1 - 0.6 * scale), w / 2, h * (1 - 0.95 * scale));
    pen.fill();
  };
  tongue(1, '#1F6BFF');
  tongue(0.72, '#4FB8FF');
  tongue(0.4, '#E8FBFF');
}

// The switch panel on the engine room's wall (34): two small meters, a red lamp, rows of buttons
// and two red switches at its foot.
function switchPanel(pen, w, h) {
  framed(pen, 0, 0, w, h, '#6E5A46', '#2C221A', 5);
  for (const x of [0.12, 0.56]) framed(pen, w * x, h * 0.06, w * 0.32, h * 0.13, '#C9C2A6', '#3A3026', 3);
  pen.fillStyle = '#CC2A1E';
  pen.beginPath();
  pen.arc(w * 0.75, h * 0.3, w * 0.07, 0, TAU);
  pen.fill();
  pen.fillStyle = '#2C221A';
  for (let r = 0; r < 3; r += 1) for (let c = 0; c < 3; c += 1) pen.fillRect(w * (0.12 + c * 0.16), h * (0.26 + r * 0.08), w * 0.1, h * 0.05);
  for (const x of [0.25, 0.6]) framed(pen, w * x, h * 0.6, w * 0.18, h * 0.3, '#B8342A', '#2C221A', 3);
}

///////////////
// The hall
///////////////

// The starboard wall's section, from the deck up its curve to the ceiling.
function curve() {
  const points = [[FOOT, 0]];
  for (let k = 0; k <= 10; k += 1) {
    const a = Math.PI - (Math.PI / 2) * (k / 10);
    points.push([BEND.x + BEND.r * Math.cos(a), BEND.y + BEND.r * Math.sin(a)]);
  }
  return points;
}

// The curve's point at height y, and its normal into the hall.
function onCurve(y) {
  const dy = y - BEND.y;
  const dx = Math.sqrt(BEND.r * BEND.r - dy * dy);
  return { at: [BEND.x - dx, y], n: [dx / BEND.r, -dy / BEND.r] };
}

function hall(zone) {
  const kit = batch();
  const m = {
    deck: printed(128, 128, maroonTile, { floor: 0.22 }),
    hull: plates(SOURCE.hullWall, 0.22),
    tan: printed(150, 460, tanBay),
    inset: printed(150, 460, insetBay),
    ceiling: printed(128, 128, boards),
    chamfer: printed(96, 64, chamferPanel),
    rib: cel('#2E5A52', { floor: 0.3 }),
    trim: cel(SOURCE.olive, { floor: 0.3 }),
    pipe: std('#3A4248', { rough: 0.45, metal: 0.5, flat: false }),
    rail: std('#B9C2BE', { rough: 0.3, metal: 0.6, flat: false }),
    rim: cel(SOURCE.rim, { floor: 0.3 }),
    flange: cel('#5C6E66', { floor: 0.3 }),
    housing: cel('#2C4A3E', { floor: 0.3 }),
    column: cel('#8C978A', { floor: 0.3 }),
    cabinet: cel(SOURCE.olive, { floor: 0.28 }),
    dark: cel('#1E2422', { floor: 0.2 }),
    hose: cel('#4A4038', { floor: 0.25 }),
  };
  const mid = [-0.9, 1.2];

  // The deck, from the starboard wall's foot to the lounge's wall, round the cable box's opening.
  const { x: bx, z: bz } = BANK.box;
  for (const [x0, x1, z0, z1] of [[FOOT, bx[0], H.z0, H.z1], [bx[1], H.x1, H.z0, H.z1], [bx[0], bx[1], H.z0, bz[0]], [bx[0], bx[1], bz[1], H.z1]]) {
    kit.put(tiled(sweep([[x0, 0], [x1, 0]], z0, z1, [0, 1]), 1.15), m.deck, NONE);
  }

  // The starboard wall's curve, riveted, and the ceiling and its chamfer over to the port wall.
  const bend = curve();
  kit.put(sweep(bend, H.z0, H.z1, mid, [0.9, 0.9]), m.hull, NONE);
  kit.put(sweep([[BEND.x, TOP], [CHAMFER, TOP]], H.z0, H.z1, mid, [1.2, 1.2]), m.ceiling, NONE);
  kit.put(sweep([[CHAMFER, TOP], [WALL, EAVE]], H.z0, H.z1, mid, [0.72, 1], true), m.chamfer, NONE);

  // The port wall: square inset panels aft of the game room's door, tan panels forward of it; a
  // pilaster at each end of each run, the low rail along it, and a head over each doorway.
  const runs = [[H.z0, GAPS[0][0], m.inset], [GAPS[0][1], GAPS[1][0], m.tan], [GAPS[1][1], H.z1, m.tan]];
  for (const [z0, z1, material] of runs) {
    kit.put(sweep([[WALL, 0], [WALL, EAVE]], z0, z1, mid, [BAY, EAVE]), material, NONE);
    for (const z of [z0 + 0.03, z1 - 0.03]) kit.add(new THREE.BoxGeometry(0.05, EAVE, 0.06), m.trim, WALL - 0.02, EAVE / 2, z);
    run(kit, [[WALL - 0.08, 0.5, z0 + 0.1], [WALL - 0.08, 0.5, z1 - 0.1]], 0.022, m.rail, 8);
    for (const z of [z0 + 0.18, z1 - 0.18]) kit.add(new THREE.BoxGeometry(0.08, 0.03, 0.03), m.rail, WALL - 0.04, 0.5, z);
  }
  for (const [z0, z1] of GAPS) kit.put(sweep([[WALL, 2.24], [WALL, EAVE]], z0, z1, mid), m.flange, NONE);

  // The ribs: round the curve, over the ceiling and down the chamfer, dark teal.
  const over = [...bend, [CHAMFER, TOP], [WALL, EAVE]];
  for (const z of RIBS) {
    for (let i = 0; i + 1 < over.length; i += 1) rib(kit, [...over[i], z], [...over[i + 1], z], 0.14, 0.07, m.rib, [...mid, z]);
  }
  // The pipes along the starboard wall's foot, on a bracket at each rib (16, 30).
  for (const y of [0.3, 0.46]) run(kit, [[FOOT + 0.07, y, H.z0 + 0.05], [FOOT + 0.07, y, H.z1 - 0.05]], 0.035, m.pipe, 8);
  for (const z of RIBS.slice(1, -1)) kit.add(new THREE.BoxGeometry(0.1, 0.26, 0.05), m.rib, FOOT + 0.05, 0.38, z);

  // The portholes in the curve: a dark collar, a thick cream-grey rim, the glass (16, 30).
  const glass = [];
  const port = onCurve(PORT_Y);
  for (const z of PORTS) {
    const placed = facing([port.at[0] + port.n[0] * 0.005, port.at[1] + port.n[1] * 0.005, z], ...port.n);
    kit.put(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 24, 1, true).rotateX(Math.PI / 2), m.flange, placed);
    kit.put(new THREE.RingGeometry(0.33, 0.4, 24), m.flange, ahead(placed, 0.015));
    kit.put(new THREE.TorusGeometry(0.3, 0.055, 8, 24), m.rim, ahead(placed, 0.03));
    glass.push(new THREE.CircleGeometry(0.27, 24).applyMatrix4(ahead(placed, 0.02)));
  }
  const pane = new THREE.Mesh(mergeAll(glass), std('#22303A', { rough: 0.2 }));
  pane.userData.outside = 'window';
  pane.name = 'pe-hall-ports';
  zone.add(pane);

  // Overhead: the long tube where the chamfer meets the ceiling, in its dark housing; short green
  // tubes across the ceiling by the starboard curve, between the ribs (30); and the pipes along the
  // port side under the chamfer (31), one dropping into the console's cabinet.
  const long = H.z1 - H.z0 - 0.5;
  kit.add(new THREE.BoxGeometry(0.16, 0.06, long), m.housing, CHAMFER - 0.02, TOP - 0.03, (H.z0 + H.z1) / 2);
  kit.add(new THREE.CylinderGeometry(0.035, 0.035, long - 0.1, 8, 1, true).rotateX(Math.PI / 2), lit(SOURCE.tube), CHAMFER - 0.02, TOP - 0.085, (H.z0 + H.z1) / 2);
  for (const z of PORTS) {
    kit.add(new THREE.BoxGeometry(0.8, 0.05, 0.14), m.housing, -0.55, TOP - 0.025, z);
    tube(kit, [-0.55, TOP - 0.075, z], 0.7, SOURCE.tube, m.housing);
  }
  run(kit, [[0.62, 2.16, H.z0 + 0.05], [0.62, 2.16, H.z1 - 0.05]], 0.07, m.pipe, 10);
  run(kit, [[0.5, 2.3, H.z0 + 0.05], [0.5, 2.3, H.z1 - 0.05]], 0.04, m.pipe, 8);
  pipe(kit, [0.62, 2.16, BANK.cab[0] + 0.14], [0.62, 2.0, BANK.cab[0] + 0.14], 0.05, m.pipe, 8);
  kit.add(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 10), m.pipe, 0.62, 2.01, BANK.cab[0] + 0.14);

  bank(zone, kit, m);

  for (const at of HALL_LAMPS) {
    const light = new THREE.PointLight('#E6FFD8', 1.0, 5.2, 1.4);
    light.position.set(...at);
    zone.add(light);
  }
  zone.add(new THREE.HemisphereLight('#C8D8C4', '#2A161A', 0.42));
  kit.done(zone);
  return { pane };
}

// The console bank forward of the game room's door (31): the olive cabinet with its half-round
// gauge and two hoses hanging from it, a pipe along the wall under it and a low grilled box; the
// tall column with its vents, screens, grille and dials; and the cable box open in the deck before
// the column, its lid propped back and wires spilling out.
function bank(zone, kit, m) {
  const front = WALL - BANK.deep;
  // the cabinet
  const [c0, c1] = BANK.cab;
  const cz = (c0 + c1) / 2;
  kit.add(new THREE.BoxGeometry(BANK.deep - 0.06, 0.9, c1 - c0 - 0.02), m.cabinet, WALL - (BANK.deep - 0.06) / 2, 1.78, cz);
  kit.add(new THREE.BoxGeometry(0.02, 0.78, c1 - c0 - 0.1), m.trim, front + 0.05, 1.78, cz);
  sign(zone, 0.3, 0.17, halfGauge, { x: front + 0.038, y: 1.92, z: cz, ry: -Math.PI / 2, ppm: 400 });
  for (const [k, z] of [[0, c0 + 0.12], [1, c1 - 0.12]]) {
    hose(kit, [[front + 0.12, 1.33, z], [front + 0.02 - 0.03 * k, 1.12, z], [front + 0.08, 0.9 - 0.05 * k, z], [WALL - 0.04, 0.84 - 0.05 * k, z]], 0.035, m.hose);
  }
  run(kit, [[WALL - 0.08, 0.64, c0 + 0.02], [WALL - 0.08, 0.64, c1]], 0.045, m.pipe, 8);
  kit.add(new THREE.BoxGeometry(0.2, 0.36, c1 - c0 - 0.06), m.dark, WALL - 0.1, 0.18, cz);
  for (let k = 0; k < 4; k += 1) kit.add(new THREE.BoxGeometry(0.01, 0.025, c1 - c0 - 0.14), m.flange, WALL - 0.205, 0.08 + k * 0.07, cz);
  // the column, its face drawn, its screens lit and standing a little proud, its dials
  const [k0, k1] = BANK.column;
  const kz = (k0 + k1) / 2;
  kit.add(new THREE.BoxGeometry(BANK.deep, EAVE, k1 - k0), m.column, WALL - BANK.deep / 2, EAVE / 2, kz);
  kit.add(new THREE.BoxGeometry(BANK.deep + 0.04, 0.12, k1 - k0 + 0.04), m.flange, WALL - BANK.deep / 2, 0.06, kz);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(k1 - k0 - 0.04, 1.84), printed(126, 330, columnFace, { floor: 0.3 }));
  plate.position.set(front - 0.003, 1.2, kz);
  plate.rotation.y = -Math.PI / 2;
  zone.add(plate);
  for (let k = 0; k < 3; k += 1) kit.add(new THREE.BoxGeometry(0.02, 0.13, k1 - k0 - 0.2), lit('#5C9CFF'), front - 0.01, 1.76 - k * 0.18, kz);
  for (const dz of [-0.13, 0.13]) {
    kit.add(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 14).rotateZ(Math.PI / 2), m.flange, front - 0.02, 0.556, kz + dz);
    kit.add(new THREE.CylinderGeometry(0.05, 0.05, 0.045, 12).rotateZ(Math.PI / 2), m.rim, front - 0.025, 0.556, kz + dz);
  }
  // the cable box: its dark inside, its curb, the lid propped back, the wires
  const { x: bx, z: bz, down } = BANK.box;
  const bxm = (bx[0] + bx[1]) / 2;
  const bzm = (bz[0] + bz[1]) / 2;
  const inner = cel('#141816', { floor: 0.2, side: THREE.DoubleSide });
  for (const z of bz) kit.add(new THREE.PlaneGeometry(bx[1] - bx[0], down), inner, bxm, -down / 2, z);
  for (const x of bx) kit.add(new THREE.PlaneGeometry(bz[1] - bz[0], down), inner, x, -down / 2, bzm, Math.PI / 2);
  kit.add(new THREE.PlaneGeometry(bx[1] - bx[0], bz[1] - bz[0]), inner, bxm, -down, bzm, 0, -Math.PI / 2);
  for (const z of bz) kit.add(new THREE.BoxGeometry(bx[1] - bx[0] + 0.08, 0.03, 0.04), m.flange, bxm, 0.015, z);
  for (const x of bx) kit.add(new THREE.BoxGeometry(0.04, 0.03, bz[1] - bz[0]), m.flange, x, 0.015, bzm);
  const lean = (75 * Math.PI) / 180;
  const wide = bx[1] - bx[0];
  kit.add(new THREE.BoxGeometry(wide, 0.02, bz[1] - bz[0]), m.column, bx[0] - (wide / 2) * Math.cos(lean), (wide / 2) * Math.sin(lean) + 0.02, bzm, 0, 0, -lean);
  const hues = ['#C0392B', '#2E86DE', '#27AE60', '#F1C40F'].map((hue) => cel(hue, { floor: 0.3 }));
  for (let k = 0; k < 6; k += 1) {
    const z = bz[0] + 0.07 + k * 0.08;
    const spill = k % 2 ? 0.2 : 0.1;
    hose(kit, [[bx[0] + 0.14, -down + 0.03, z], [bx[0] + 0.12, 0.07, z + 0.02], [bx[0] + 0.02, 0.06, z + 0.03], [bx[0] + 0.1 - spill, 0.014, z + 0.05 * (k - 2.5)]], 0.012, hues[k % 4], 10, 4);
  }
}

///////////////
// The passage
///////////////

function passage(zone) {
  const kit = batch();
  const m = {
    deck: printed(128, 128, passageTile, { floor: 0.22 }),
    wall: printed(120, 440, passageBay, { floor: 0.24 }),
    end: printed(120, 440, passageBay, { floor: 0.24 }),
    panel: basic('#FFFFFF', { fog: false }),
    rib: cel('#2E5A48', { floor: 0.35 }),
    pipe: std('#2E3436', { rough: 0.45, metal: 0.5, flat: false }),
    cable: cel('#3A5A70', { floor: 0.3 }),
    trim: cel(SOURCE.olive, { floor: 0.3 }),
    grey: cel('#7E8C80', { floor: 0.3 }),
    dark: cel('#22282A', { floor: 0.2 }),
  };
  m.panel.map = canvasTex(64, 64, vaultPanel);
  m.panel.map.wrapS = THREE.RepeatWrapping;
  m.end.map.repeat.set(1 / 0.6, 1 / KNEE);
  const mid = [0, 1.2];

  // The deck, under the doorways at either end too.
  kit.put(tiled(sweep([[-S.half, 0], [S.half, 0]], S.z0, S.z1, [0, 1]), 0.6), m.deck, NONE);

  // The side walls, round the doorways of the quarters and the closet, a head over each, and the
  // stringer along the knee.
  const [d0, d1] = [SIDE_DOOR.z - SIDE_DOOR.half, SIDE_DOOR.z + SIDE_DOOR.half];
  for (const side of [-1, 1]) {
    const x = side * SIDE;
    for (const [z0, z1] of [[BACK, d0], [d1, FRONT]]) {
      kit.put(sweep([[x, 0], [x, KNEE]], z0, z1, mid, [0.6, KNEE]), m.wall, NONE);
      for (const z of [z0 + 0.025, z1 - 0.025]) kit.add(new THREE.BoxGeometry(0.04, KNEE, 0.05), m.grey, x - side * 0.015, KNEE / 2, z);
    }
    kit.put(sweep([[x, SIDE_DOOR.high], [x, KNEE]], d0, d1, mid), m.grey, NONE);
    kit.add(new THREE.BoxGeometry(0.08, 0.08, FRONT - BACK), m.rib, x - side * 0.03, KNEE, (BACK + FRONT) / 2);
  }

  // The ends: the forward wall round the hatch room's doorway, and the bulkhead round the engine
  // room's with the door's frame and jambs.
  const outline = (half, high) => [[-SIDE, 0], [-half, 0], [-half, high], [half, high], [half, 0], [SIDE, 0], ...[...VAULT].reverse()];
  zone.add(face(outline(AHEAD.half, AHEAD.high), FRONT, m.end, true));
  zone.add(face(outline(DOOR.half, DOOR.high), BACK, m.end));
  doorFrame(kit, BACK, 1, m.trim, m.dark);

  // The vault: lit panels between ribs, dark stringers along its folds (19).
  kit.put(sweep(VAULT, BACK, FRONT, [0, 0], [(FRONT - BACK) / 4, 1], true), m.panel, NONE);
  for (const z of VAULT_RIBS) {
    for (let i = 0; i + 1 < VAULT.length; i += 1) rib(kit, [...VAULT[i], z], [...VAULT[i + 1], z], 0.09, 0.07, m.rib, [0, 0, z]);
  }
  for (const [x, y] of VAULT.slice(1, -1)) kit.add(new THREE.BoxGeometry(0.06, 0.06, FRONT - BACK), m.rib, x, y - 0.03, (BACK + FRONT) / 2);

  // The pipe dropping from the vault and running aft over the starboard wall, and the cable hung
  // across the vault (19).
  run(kit, [[-0.42, 2.5, FRONT - 0.25], [-0.42, 2.1, FRONT - 0.25], [-0.42, 2.1, BACK + 0.02]], 0.065, m.pipe, 10);
  hose(kit, [[0.15, 2.56, -3.75], [0.3, 2.28, -4.05], [0.52, 2.4, -4.4], [0.68, 2.47, -4.55]], 0.016, m.cable, 14, 5);
  kit.add(new THREE.BoxGeometry(0.1, 0.05, 0.06), m.grey, 0.15, 2.57, -3.75);

  // The small consoles and lamps on the walls (19): a purple console to port aft and another
  // beside the door, a red lamp strip to starboard, a round amber lamp, grilles, the door's keypad.
  const lamps = [];
  const consoles = [
    { at: [SIDE, 1.5, (BACK + d0) / 2], ry: -Math.PI / 2, size: [0.42, 0.52] },
    { at: [(DOOR.half + SIDE) / 2 + 0.03, 1.45, BACK], ry: 0, size: [0.3, 0.46] },
  ];
  for (const { at, ry, size } of consoles) {
    const [w, h] = size;
    const out = V(Math.sin(ry), 0, Math.cos(ry));
    const put = (d) => V(...at).addScaledVector(out, d);
    kit.add(new THREE.BoxGeometry(w, h, 0.16), m.dark, ...put(0.08).toArray(), ry);
    const [sx, sy, sz] = put(0.162).toArray();
    sign(zone, w - 0.02, h - 0.02, purpleConsole, { x: sx, y: sy, z: sz, ry, ppm: 300 });
    const across = V(Math.cos(ry), 0, -Math.sin(ry));
    for (let k = 0; k < 4; k += 1) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.02), basic(['#FF4B3E', '#FFD24A', '#6DFFA8', '#FF4B3E'][k], { fog: false }));
      lamp.position.copy(put(0.172)).addScaledVector(across, (k - 1.5) * 0.07);
      lamp.position.y = at[1] - h * 0.09;
      lamp.rotation.y = ry;
      zone.add(lamp);
      lamps.push(lamp);
    }
  }
  kit.add(new THREE.BoxGeometry(0.04, 0.7, 0.1), m.dark, -SIDE + 0.02, 1.45, (BACK + d0) / 2 + 0.1);
  kit.add(new THREE.BoxGeometry(0.03, 0.62, 0.06), lit('#FF5A3C'), -SIDE + 0.05, 1.45, (BACK + d0) / 2 + 0.1);
  kit.add(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 14).rotateZ(Math.PI / 2), m.grey, -SIDE + 0.02, 1.2, (d1 + FRONT) / 2);
  kit.add(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 14).rotateZ(Math.PI / 2), lit('#FFC24A'), -SIDE + 0.04, 1.2, (d1 + FRONT) / 2);
  glow(zone, '#FFC24A', 0.45, -SIDE + 0.09, 1.2, (d1 + FRONT) / 2, 0.55);
  for (const [x, y, z, ry] of [[SIDE - 0.02, 0.45, (d1 + FRONT) / 2, Math.PI / 2], [-(DOOR.half + SIDE) / 2 - 0.03, 1.62, BACK + 0.02, 0]]) {
    kit.add(new THREE.BoxGeometry(0.3, 0.24, 0.04), m.dark, x, y, z, ry);
    for (let k = 0; k < 4; k += 1) kit.add(new THREE.BoxGeometry(0.24, 0.02, 0.05), m.grey, x, y - 0.08 + k * 0.055, z, ry);
  }
  kit.add(new THREE.BoxGeometry(0.14, 0.22, 0.03), m.grey, -(DOOR.half + 0.17), 1.15, BACK + 0.015);
  for (let k = 0; k < 3; k += 1) kit.add(new THREE.BoxGeometry(0.03, 0.03, 0.02), lit(['#6DFFA8', '#6DFFA8', '#6CC6FF'][k]), -(DOOR.half + 0.17), 1.22 - k * 0.06, BACK + 0.035);

  const light = new THREE.PointLight('#DFFFF0', 1.4, 4.6, 1.4);
  light.position.set(0, 2.25, (BACK + FRONT) / 2);
  zone.add(light);
  zone.add(new THREE.HemisphereLight('#DAF6E6', '#2E3B34', 0.55));
  kit.done(zone);
  return { lamps };
}

// The engine room's door's frame on one face of the bulkhead (z, facing `dir` along z): an olive
// frame round the opening; from the passage's side also the jambs, the head and the sill through
// the bulkhead, the jamb on the leaf's side split round the slot it slides through.
function doorFrame(kit, z, dir, trim, dark) {
  const at = z + dir * 0.02;
  for (const side of [-1, 1]) kit.add(new THREE.BoxGeometry(0.1, DOOR.high + 0.1, 0.04), trim, side * (DOOR.half + 0.05), (DOOR.high + 0.1) / 2, at);
  kit.add(new THREE.BoxGeometry(2 * DOOR.half + 0.2, 0.1, 0.04), trim, 0, DOOR.high + 0.05, at);
  if (dir < 0) return;
  const deep = BACK - AFT_FACE;
  const slot = 0.04;
  kit.add(new THREE.BoxGeometry(0.01, DOOR.high, deep), dark, -DOOR.half - 0.005, DOOR.high / 2, DOOR.z);
  for (const [z0, z1] of [[AFT_FACE, DOOR.z - slot], [DOOR.z + slot, BACK]]) kit.add(new THREE.BoxGeometry(0.01, DOOR.high, z1 - z0), dark, DOOR.half + 0.005, DOOR.high / 2, (z0 + z1) / 2);
  kit.add(new THREE.BoxGeometry(2 * DOOR.half, 0.01, deep), dark, 0, DOOR.high + 0.005, DOOR.z);
  kit.add(new THREE.BoxGeometry(2 * DOOR.half + 0.1, 0.016, deep + 0.08), trim, 0, 0.008, DOOR.z);
}

// The engine room's door: one leaf with rounded corners, dark, an inset panel on each face and a
// pull, sliding to port into the bulkhead (31).
function engineDoor(zone) {
  const leaf = new THREE.Group();
  leaf.position.set(0, 0, DOOR.z);
  zone.add(leaf);
  const kit = batch();
  const pull = cel('#22201A', { floor: 0.2 });
  kit.add(roundLeaf(DOOR.leaf, DOOR.tall, 0.06, 0.2), cel('#4A4234', { floor: 0.28 }));
  for (const side of [-1, 1]) {
    kit.add(roundLeaf(DOOR.leaf - 0.24, DOOR.tall - 0.34, 0.004, 0.14), cel('#3A3328', { floor: 0.25 }), 0, 0.14, side * 0.032);
    kit.add(new THREE.BoxGeometry(0.035, 0.24, 0.03), pull, -DOOR.leaf / 2 + 0.2, 1.05, side * 0.045);
  }
  kit.done(leaf);
  return leaf;
}

///////////////
// The engine room
///////////////

// The lining's section at z: [x, y] from port round over to starboard, inside the hull's skin,
// under the ceiling's cap.
function section(z) {
  const zs = toShip([0, 0, z])[2];
  const points = [];
  for (let k = 0; k <= ROUND; k += 1) {
    const p = toRoom(onSkin(zs, (Math.PI * k) / ROUND, -INSET));
    points.push([p[0], Math.max(0, Math.min(CAP, p[1]))]);
  }
  points[0][1] = 0;
  points[ROUND][1] = 0;
  return points;
}

// How far out to port the lining stands at z and height y; and its normal there, into the room,
// as [x, y].
function liningAt(z, y) {
  let lo = 0;
  let hi = 4;
  for (let k = 0; k < 30; k += 1) {
    const x = (lo + hi) / 2;
    if (within(toShip([x, y, z]), INSET)) lo = x;
    else hi = x;
  }
  return lo;
}
const liningNormal = (z, y) => [-0.1, liningAt(z, y + 0.05) - liningAt(z, y - 0.05)];

function engineRoom(zone) {
  const kit = batch();
  const m = {
    wall: plates('#74382A', 0.18),
    end: plates('#74382A', 0.18, 1 / 0.9),
    deck: printed(128, 128, engineTile),
    rib: cel('#5A2418', { floor: 0.25 }),
    body: cel('#4E2620', { floor: 0.25 }),
    band: cel('#8E3E2A', { floor: 0.3 }),
    recess: cel('#24140F', { floor: 0.2 }),
    steel: cel('#6E6C62', { floor: 0.28 }),
    pillar: cel('#68663A', { floor: 0.28 }),
    pipe: std('#2E2A28', { rough: 0.45, metal: 0.5, flat: false }),
    dark: cel('#1A1412', { floor: 0.2 }),
    lever: cel('#7A2A22', { floor: 0.3 }),
    trim: cel(SOURCE.olive, { floor: 0.3 }),
    gauge: lit('#A8E8A0'),
  };

  // The lining, swept from the bulkhead to the after wall through the hull's sections, plates of
  // 0.9 m; two ribs round it.
  const rings = RINGS.map((z) => ({ z, points: section(z) }));
  const s = sheet();
  for (let j = 0; j + 1 < rings.length; j += 1) {
    const [r0, r1] = [rings[j], rings[j + 1]];
    let round = 0;
    for (let i = 0; i < ROUND; i += 1) {
      const step = Math.hypot(r0.points[i + 1][0] - r0.points[i][0], r0.points[i + 1][1] - r0.points[i][1]);
      const [u0, u1] = [r0.z / 0.9, r1.z / 0.9];
      const [v0, v1] = [round / 0.9, (round + step) / 0.9];
      s.quad([[...r0.points[i], r0.z], [...r0.points[i + 1], r0.z], [...r1.points[i + 1], r1.z], [...r1.points[i], r1.z]], [[u0, v0], [u0, v1], [u1, v1], [u1, v0]], [0, 1.0, (r0.z + r1.z) / 2]);
      round += step;
    }
  }
  kit.put(s.done(), m.wall, NONE);
  for (const z of [-6.2, -7.0]) {
    const points = section(z);
    for (let i = 0; i < ROUND; i += 1) rib(kit, [...points[i], z], [...points[i + 1], z], 0.12, 0.06, m.rib, [0, 1, z]);
  }

  // The after wall, the bulkhead's face round the door with its frame, and the deck between the
  // walls.
  zone.add(face(section(E.z0), E.z0, m.end));
  const fore = section(AFT_FACE);
  zone.add(face([...fore, [-DOOR.half, 0], [-DOOR.half, DOOR.high], [DOOR.half, DOOR.high], [DOOR.half, 0]], AFT_FACE, m.end, true));
  doorFrame(kit, AFT_FACE, -1, m.trim, m.dark);
  const edge = rings.map(({ z, points }) => [points[0][0], -z]);
  const deck = new THREE.ShapeGeometry(new THREE.Shape([...edge, ...[...edge].reverse().map(([x, y]) => [-x, y])].map(([x, y]) => new THREE.Vector2(x, y))));
  kit.add(tiled(deck.rotateX(-Math.PI / 2), 0.8), m.deck);

  const drum = housing(zone, kit, m);
  const fittings = walls(zone, kit, m);

  const light = new THREE.PointLight(ENGINE_LAMP.color, ENGINE_LAMP.power, ENGINE_LAMP.reach, 1.4);
  light.position.set(...ENGINE_LAMP.at);
  zone.add(light);
  zone.add(new THREE.HemisphereLight('#C49484', '#1E120C', 0.36));
  kit.done(zone);
  return { ...drum, ...fittings, light };
}

// The furnace housing on the after wall (34): a round drum on a riveted flange, a band round its
// head, a low cone over it with pipes up into the ceiling; on its face the hazard band, under it
// the dark slot panel with its six glowing slots and two levers, two green gauges to one side, and
// under the slots the pilot light (35).
function housing(zone, kit, m) {
  const { x, z, r } = DRUM;
  const arc = 2.35;                                 // how far round from its front the drum shows, either side
  const part = (rTop, rBottom, h, y, material) => kit.add(new THREE.CylinderGeometry(rTop, rBottom, h, 40, 1, true, -arc, 2 * arc), material, x, y, z);
  part(r + 0.06, r + 0.06, DRUM.low, DRUM.low / 2, m.band);
  part(r, r, DRUM.high - DRUM.low, (DRUM.low + DRUM.high) / 2, m.body);
  part(r + 0.05, r + 0.05, 0.09, DRUM.high, m.band);
  part(0.42, r, DRUM.top - DRUM.high - 0.045, (DRUM.top + DRUM.high + 0.045) / 2, m.body);
  // the flanges' tops and the cone's lid
  kit.add(new THREE.RingGeometry(r - 0.02, r + 0.06, 40, 1, -arc - Math.PI / 2, 2 * arc).rotateX(-Math.PI / 2), m.band, x, DRUM.low, z);
  kit.add(new THREE.RingGeometry(r - 0.02, r + 0.05, 40, 1, -arc - Math.PI / 2, 2 * arc).rotateX(-Math.PI / 2), m.band, x, DRUM.high + 0.045, z);
  kit.add(new THREE.CircleGeometry(0.42, 20).rotateX(-Math.PI / 2), m.body, x, DRUM.top, z);
  // the rivets round the base and the head
  for (let k = 0; k < 26; k += 1) {
    const a = -arc + 0.1 + ((2 * arc - 0.2) * k) / 25;
    for (const [y, rr] of [[DRUM.low * 0.5, r + 0.065], [DRUM.high, r + 0.055]]) kit.add(new THREE.OctahedronGeometry(0.018), m.rib, x + rr * Math.sin(a), y, z + rr * Math.cos(a));
  }
  // the round riveted plate standing on the housing's head, over the hazard band (34)
  const lid = new THREE.Matrix4().makeRotationX(-0.18).setPosition(x, DRUM.high + 0.1, z + r + 0.05);
  kit.put(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 28).rotateX(Math.PI / 2), m.body, lid);
  kit.put(new THREE.TorusGeometry(0.27, 0.03, 6, 28), m.band, ahead(lid, 0.03));
  for (let k = 0; k < 10; k += 1) {
    const a = (TAU * k) / 10;
    kit.put(new THREE.OctahedronGeometry(0.014), m.rib, ahead(lid, 0.035).multiply(new THREE.Matrix4().makeTranslation(0.2 * Math.cos(a), 0.2 * Math.sin(a), 0)));
  }
  // the pipes up out of the cone into the ceiling, and one bending off to starboard
  for (const dx of [-0.22, 0.22]) pipe(kit, [x + dx, DRUM.top - 0.02, z + 0.05], [x + dx, DRUM.reach + 0.2, z + 0.05], 0.09, m.pipe, 10);
  run(kit, [[x - 0.6, DRUM.high + 0.1, z + 0.55], [x - 0.9, DRUM.high + 0.12, z + 0.55], [x - 1.35, 2.1, z + 0.4]], 0.08, m.pipe, 10);

  // On its face, things laid on the drum at an angle a round it from its front, a height and a
  // little proud of it.
  const onDrum = (a, y, out = 0) => [x + (r + out) * Math.sin(a), y, z + (r + out) * Math.cos(a)];
  const band = (a, y0, y1, rr, material) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, y1 - y0, 24, 1, true, -a, 2 * a), material);
    mesh.position.set(x, (y0 + y1) / 2, z);
    zone.add(mesh);
    return mesh;
  };
  const stripes = cel('#FFFFFF', { floor: 0 });
  stripes.map = canvasTex(512, 160, hazardBand);
  stripes.emissive.setRGB(0.35, 0.35, 0.35);
  stripes.emissiveMap = stripes.map;
  band(0.42, 1.34, 1.64, r + 0.012, stripes);
  // the slot panel: a lighter frame round a dark recess, the slots, the levers
  band(0.5, 0.8, 1.28, r + 0.006, m.band);
  band(0.46, 0.84, 1.24, r + 0.012, m.recess);
  const slotMat = basic('#FF9A2E', { fog: false });
  const slots = [];
  for (const [a, tall] of [[-0.33, 0.24], [-0.25, 0.3], [-0.17, 0.32], [0.17, 0.32], [0.25, 0.3], [0.33, 0.24]]) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.055, tall, 0.02), slotMat);
    slot.position.set(...onDrum(a, 1.04, 0.016));
    slot.rotation.y = a;
    zone.add(slot);
    slots.push(slot);
  }
  for (const a of [-0.07, 0.07]) {
    const [lx, , lz] = onDrum(a, 0, 0.04);
    kit.add(new THREE.BoxGeometry(0.035, 0.3, 0.035), m.lever, lx, 1.0, lz, a);
    kit.add(new THREE.SphereGeometry(0.035, 8, 5), m.lever, lx, 0.84, lz);
    kit.add(new THREE.BoxGeometry(0.05, 0.05, 0.05), m.steel, ...onDrum(a, 1.15, 0.025), a);
  }
  // two gauges on stalks to starboard of the band
  for (const [a, y] of [[-0.62, 1.52], [-0.66, 1.2]]) {
    kit.add(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 14).rotateX(Math.PI / 2), m.steel, ...onDrum(a, y, 0.06), a);
    kit.add(new THREE.CircleGeometry(0.042, 14), m.gauge, ...onDrum(a, y, 0.082), a);
    const tip = onDrum(a, y, 0.084);
    kit.add(new THREE.BoxGeometry(0.008, 0.045, 0.004), m.dark, tip[0], tip[1] + 0.015, tip[2], a, 0, 0.5);
  }

  // The pilot light: its round dark plate, the chamber behind the glass, the flame, the bezel and
  // the glass's ring, the little elbow of gas pipe under it, and the curved sign over it (35).
  const pilot = new THREE.Group();
  pilot.name = 'pe-pilot-light';
  pilot.position.set(...onDrum(0, PILOT.y));
  zone.add(pilot);
  const plate = batch();
  plate.add(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 24).rotateX(Math.PI / 2), cel('#2C3026', { floor: 0.25 }));
  plate.add(new THREE.TorusGeometry(0.15, 0.02, 6, 24), cel('#6E7072', { floor: 0.3 }), 0, 0, 0.022);
  plate.add(new THREE.TorusGeometry(PILOT.r + 0.006, 0.012, 6, 24), std('#C8D0D4', { rough: 0.25, metal: 0.7, flat: false }), 0, 0, 0.03);
  plate.add(new THREE.TorusGeometry(0.035, 0.012, 5, 8, Math.PI / 2), m.steel, 0, -0.165, 0.03, 0, 0, Math.PI);
  plate.add(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 6), m.steel, -0.035, -0.2, 0.03);
  plate.add(new THREE.CylinderGeometry(0.008, 0.012, 0.03, 6), m.steel, 0, -PILOT.r * 0.7, 0.022);
  plate.done(pilot);
  const inside = basic('#FFFFFF', { fog: false });
  inside.map = canvasTex(128, 128, chamber);
  const back = new THREE.Mesh(new THREE.CircleGeometry(PILOT.r, 24), inside);
  back.position.z = 0.017;
  pilot.add(back);
  const fire = basic('#FFFFFF', { additive: true, fog: false });
  fire.map = canvasTex(64, 128, flameShape);
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.18).translate(0, 0.09, 0), fire);
  flame.position.set(0, -PILOT.r * 0.6, 0.021);
  pilot.add(flame);
  const halo = glow(pilot, '#4FA8FF', 0.3, 0, 0, 0.05, 0.5);
  sign(pilot, ARCH.span, ARCH.tall, pilotSign, { x: 0, y: ARCH.low + ARCH.tall / 2, z: 0.04, ppm: 1100, transparent: true });

  return { slots, slotMat, flame, fire, halo, pilot };
}

// The walls' fittings (34): to port the ladder up to a round hatch in the lining, the switch panel
// with the breaker box and the valve wheel by it, the pillar; to starboard the porthole, the hose
// reel and a pair of pipes.
function walls(zone, kit, m) {
  // the ladder, leaning with the lining, and the round hatch at its head
  const [hx, hy] = LADDER.head;
  for (const dz of [-LADDER.wide / 2, LADDER.wide / 2]) pipe(kit, [LADDER.foot, 0, LADDER.z + dz], [hx, hy, LADDER.z + dz], 0.022, m.steel, 6);
  for (let k = 1; k <= 7; k += 1) {
    const t = k / 7.6;
    const at = LADDER.foot + (hx - LADDER.foot) * t;
    pipe(kit, [at, hy * t, LADDER.z - LADDER.wide / 2], [at, hy * t, LADDER.z + LADDER.wide / 2], 0.016, m.steel, 6);
  }
  const hatchY = 2.12;
  const hatch = facing([liningAt(LADDER.z, hatchY) - 0.02, hatchY, LADDER.z], ...liningNormal(LADDER.z, hatchY));
  kit.put(new THREE.TorusGeometry(0.3, 0.05, 8, 24), m.band, hatch);
  kit.put(new THREE.CircleGeometry(0.29, 24), m.dark, ahead(hatch, -0.005));

  // the switch panel, the breaker box over its shoulder and the valve wheel by its foot
  const pz = -5.95;
  const px = liningAt(pz, 1.5) - 0.06;
  kit.add(new THREE.BoxGeometry(0.08, 0.8, 0.5), m.body, px, 1.15, pz);
  sign(zone, 0.46, 0.76, switchPanel, { x: px - 0.042, y: 1.15, z: pz, ry: -Math.PI / 2, ppm: 320 });
  const bz = -5.5;
  const bx = liningAt(bz, 1.7) - 0.05;
  kit.add(new THREE.BoxGeometry(0.1, 0.26, 0.2), m.steel, bx, 1.55, bz);
  kit.add(new THREE.BoxGeometry(0.04, 0.12, 0.03), m.lever, bx - 0.07, 1.6, bz, 0, 0, 0.4);
  const vz = -5.55;
  const vx = liningAt(vz, 0.85) - 0.04;
  pipe(kit, [vx + 0.04, 0.85, vz], [vx - 0.14, 0.85, vz], 0.03, m.pipe, 8);
  const valve = new THREE.Group();
  valve.name = 'pe-engine-valve';
  valve.position.set(vx - 0.15, 0.85, vz);
  zone.add(valve);
  const wheel = batch();
  wheel.add(new THREE.TorusGeometry(0.13, 0.018, 6, 20).rotateY(Math.PI / 2), m.lever);
  for (let k = 0; k < 4; k += 1) wheel.add(new THREE.BoxGeometry(0.012, 0.25, 0.012), m.lever, 0, 0, 0, 0, (k * Math.PI) / 4);
  wheel.add(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 10).rotateZ(Math.PI / 2), m.steel);
  wheel.done(valve);

  // the pillar: an olive I-beam from the deck to the lining, on a plate, with batten plates up it
  const [qx, qz] = PILLAR.at;
  let top = 0;
  while (top < CAP && within(toShip([qx + 0.1, top + 0.02, qz]), INSET)) top += 0.02;
  kit.add(new THREE.BoxGeometry(0.04, top, 0.2), m.pillar, qx, top / 2, qz);
  for (const dx of [-0.09, 0.09]) kit.add(new THREE.BoxGeometry(0.03, top, 0.22), m.pillar, qx + dx, top / 2, qz);
  kit.add(new THREE.BoxGeometry(0.32, 0.03, 0.32), m.steel, qx, 0.015, qz);
  for (let k = 1; k < 6; k += 1) kit.add(new THREE.BoxGeometry(0.24, 0.025, 0.012), m.steel, qx, (top * k) / 6, qz + 0.115);

  // to starboard: the porthole, the hose reel on its bracket, a pair of pipes along the wall
  const wz = -6.3;
  const wy = 1.6;
  const [nx, ny] = liningNormal(wz, wy);
  const port = facing([-(liningAt(wz, wy) - 0.02), wy, wz], -nx, ny);
  kit.put(new THREE.TorusGeometry(0.25, 0.055, 8, 24), m.band, port);
  kit.put(new THREE.RingGeometry(0.2, 0.32, 24), m.steel, ahead(port, -0.01));
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.21, 24).applyMatrix4(ahead(port, 0.01)), std('#22303A', { rough: 0.2 }));
  glass.userData.outside = 'window';
  glass.name = 'pe-engine-port';
  zone.add(glass);
  const rz = -5.75;
  const rx = -(liningAt(rz, 1.15) - 0.14);
  kit.add(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 20).rotateZ(Math.PI / 2), m.dark, rx, 1.15, rz);
  kit.add(new THREE.TorusGeometry(0.16, 0.035, 6, 18).rotateY(Math.PI / 2), m.recess, rx + 0.08, 1.15, rz);
  kit.add(new THREE.BoxGeometry(0.06, 0.5, 0.16), m.steel, rx - 0.05, 0.92, rz);
  for (const y of [1.85, 2.0]) run(kit, [[-(liningAt(-5.5, y) - 0.06), y, AFT_FACE - 0.02], [-(liningAt(-7.3, y) - 0.06), y, -7.3]], 0.04, m.pipe, 8);
  return { valve };
}

///////////////
// build
///////////////

export function build({ zones }) {
  const hallParts = hall(zones.corridor);
  const passageParts = passage(zones.passage);
  const engine = engineRoom(zones.engine);
  const leaf = engineDoor(zones.passage);
  return {
    hall: hallParts,
    passage: passageParts,
    engine,
    zone: zones.engine,
    door: { at: [0, 0, DOOR.z], block: DOOR_BLOCKS.engine, leaf, ajar: 0 },
    hidden: null,
    last: null,
    tick: null,
    jumpAt: null,
    settled: 'docked',
    turn: 0,
    boost: 0,
  };
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'engine-valve',
    part: 'pe-engine-valve',
    kind: 'wheel',
    label: 'Valve: give it a turn',
    seconds: 1.4,
    move: (p, own) => {
      if (!own?.engine) return;
      own.engine.valve.rotation.x = -TAU * p;
      own.turn = Math.sin(Math.PI * p);
    },
  },
  {
    id: 'engine-pilot',
    part: 'pe-pilot-light',
    kind: 'button',
    label: 'Pilot light: turn it up',
    seconds: 1.2,
    move: (p, own) => {
      if (own?.engine) own.boost = Math.sin(Math.PI * p);
    },
  },
];

///////////////
// Every frame aboard
///////////////

// The engine room's door slides open while the owner comes up to it facing it, or stands in its
// doorway while it is open, and shuts otherwise; its block stops the feet until it is more than
// half open (bridge.js).
function slide(door, feet, dt) {
  let want = 0;
  if (feet && Math.abs(feet.y - door.at[1]) < 1.4) {
    const dx = door.at[0] - feet.x;
    const dz = door.at[2] - feet.z;
    const far = Math.hypot(dx, dz);
    const toward = far > 0.01 ? (-Math.sin(feet.yaw) * dx - Math.cos(feet.yaw) * dz) / far : 1;
    const within = Math.abs(dx) <= door.block.half[0] + 0.2 && Math.abs(dz) <= door.block.half[1] + 0.2;
    want = (within && door.ajar > 0) || (far < 2.4 && toward > 0.3) ? 1 : 0;
  }
  door.ajar = Math.max(0, Math.min(1, door.ajar + Math.sign(want - door.ajar) * (dt / OPEN)));
  door.block.low = door.ajar > 0.6 ? Infinity : -Infinity;
  const k = door.ajar * door.ajar * (3 - 2 * door.ajar);
  door.leaf.position.x = k * DOOR.travel;
}

const COLD = new THREE.Color('#E8701C');
const HOT = new THREE.Color('#FFC060');
const WHITE = new THREE.Color('#F4EEFF');
const LAMP = new THREE.Color(ENGINE_LAMP.color);
const FLAME = new THREE.Color('#FFFFFF');
const FLARE = new THREE.Color('#D8E8FF');
const PALE = new THREE.Color('#FFFFFF');

export function idle(t, own, drive = {}) {
  if (!own?.door) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  slide(own.door, drive.feet, dt);

  // The engine room is drawn only while it can be seen: from inside it, or through its door while
  // the door is open. Until the owner is placed on the plan it is all drawn.
  const seen = !drive.zone || drive.zone === 'engine' || own.door.ajar > 0 || (drive.feet?.z ?? DOOR.z) < DOOR.z;
  own.hidden ??= behind(own.zone, []);
  for (const part of own.hidden) part.visible = seen;

  // The burn: up with the lift, full through the jump and the drop; the flash at the jump's start.
  if (phase === 'docked' || phase === 'orbit') own.settled = phase;
  if (phase === 'jump') own.jumpAt ??= t;
  else own.jumpAt = null;
  const seconds = own.settled === 'orbit' ? SECONDS.home : SECONDS.out;
  const bright = own.jumpAt === null ? 0 : flash((t - own.jumpAt) / seconds);
  const level = phase === 'docked' || phase === 'orbit' ? 0 : phase === 'lift' || phase === 'land' ? flight : 1;
  const flicker = 0.06 * Math.sin(t * 9.1) + 0.04 * Math.sin(t * 23.7);
  const e = own.engine;
  e.slotMat.color.copy(COLD).lerp(HOT, Math.min(1, Math.max(0, 0.55 + 0.45 * level + 0.5 * own.turn + flicker))).lerp(WHITE, bright);

  // The pilot light never goes out: it flickers, stands taller in flight and when turned up, and
  // whitens in the flash.
  const tall = 1 + 0.06 * Math.sin(t * 13.3) + 0.04 * Math.sin(t * 7.1) + 0.12 * level + 0.2 * own.boost + 0.1 * bright;
  e.flame.scale.set(1 + 0.04 * Math.sin(t * 17.9), tall, 1);
  e.fire.color.copy(FLAME).lerp(FLARE, bright);
  e.halo.material.opacity = Math.min(1, 0.45 + 0.1 * Math.sin(t * 11) + 0.25 * level + 0.3 * own.boost + 0.4 * bright);
  e.halo.scale.setScalar(0.3 * (1 + 0.5 * own.boost + 0.8 * bright));

  // The room's lamp: the slots' warm light, stronger with the burn, white in the flash.
  e.light.intensity = ENGINE_LAMP.power * (1 + 1.3 * level + 0.6 * own.turn + flicker) + 6 * bright;
  e.light.color.copy(LAMP).lerp(PALE, bright);

  // The passage's console lamps step in turn, quicker in flight.
  const tick = Math.floor(t * (level > 0 ? 4 : 1.2));
  if (tick !== own.tick) {
    own.tick = tick;
    own.passage.lamps.forEach((lamp, k) => {
      lamp.visible = hash(tick * 5 + k * 3) > 0.3;
    });
  }
}

// None of it is seen from outside while boarding.
export function cockpit(g, m, parts = {}) {}
