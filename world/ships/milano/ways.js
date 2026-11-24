// The ways in and between the Milano's decks: the belly hatch, the only way aboard the films show
// (frame 18), and the ladder from the lounge up to the cockpit (frame 30).
//
// Outside, under the hull (outer): the round door in the belly, hinged at the tube's aft rim, swings
// down; a ladder slides down out of the tube to the deck. A thick pale collar rings the tube's mouth
// in the belly. Inside, the owner climbs it facing aft up through the white-lit tube and comes up
// through the round hatch in the hatch bay's floor, through its thick pale stepped rim, the round
// door standing up on its hinge behind them: its face ringed in concentric rings with brass arcs
// and a wedge at top and bottom, its hinge barrel between two grille drums, before the eight-sided
// bolted frame on the bay's forward bulkhead (18). The bay's walls are ribbed, its ceiling hung with
// hoses and cables (19), and hydraulic struts stand on the wall either side of the blue hexagonal
// door (36). The bay's aft wall is the starboard end of the lounge's forward wall, with the hex
// door through it, which slides aside as the owner comes up to it. The middle of that wall carries
// the ladder up through the hatch in the cockpit's floor (frame 27); its two controls carry the
// owner up and down.
//
// It builds the forward wall's starboard end and middle (quarters.js builds its port end, with the
// arch), the partition between the hatch bay and the quarters, and the bay itself.
import { THREE, std, glow, sign, canvasTex, fitFont, text } from '../../../storyboard/rig.js';
import { between } from '../stock.js';
import { AREAS as ALL_AREAS, DOORWAYS as ALL_DOORWAYS, HATCH, LADDER, BELLY, DECK, ROOF, COCKPIT, WAIST, WALL, FORE, BAY_END, QUARTERS_END, LAYOUT, CLIMB, STEP, tread, wallAt } from './plan.js';
import { FACE, LAMP, lit, materials, bin, quad, cube, rod, pipe, mesh, ladder, squareLamp, hexagon } from './kit.js';

export const AREAS = ALL_AREAS.ways;
export const DOORWAYS = ALL_DOORWAYS.ways;

const TAU = Math.PI * 2;
const [HX, HZ] = HATCH.at;
const FOOT = [HX, 0, LADDER.foot];                  // the ladder's foot on the hangar deck
const HEAD = [HX, DECK, LADDER.head];               // and its head at the bay's floor
const RUN = Math.hypot(DECK, LADDER.foot - LADDER.head);
const UPWARD = [0, DECK / RUN, (LADDER.head - LADDER.foot) / RUN];  // up the ladder
const OUTER_SWING = Math.PI / 2 + 0.08;                             // the belly door hanging open
const INNER_SWING = Math.PI / 2;                                    // the inner door standing up
const HEX = LAYOUT.hex;
const MIDDLE = 0.45;                                // half the forward wall's middle, where the ladder stands
const SHIFT = 1.0;                                  // how far the hex door slides into the wall
const NEAR_DOOR = 1.9;                              // the hex door opens for feet this near it

// The inner door and what it stands on (frame 18).
const DOOR = {
  r: 0.72,                                          // the round door's radius
  thick: LAYOUT.hatchDoor.thick,
  hinge: [DECK + 0.33, HZ + 0.72],                  // [y, z] of the hinge barrel's axis, over the forward rim
  frame: 0.9,                                       // the eight-sided frame's half-width across its flats
};
const RIM_TOP = 0.135;                              // the rim's top over the floor

// The paint the hatch has that the rest of the ship does not: the pale rim, the door's face and its
// brass, the drums' grille, the corrugated hoses, the hex door's darker surround.
function paint(M) {
  const double = (colour, rough, metal) => std(colour, { rough, metal, side: THREE.DoubleSide });
  const grille = canvasTex(256, 128, (pen, w, h) => {
    pen.fillStyle = '#A4A29C';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#26282B';
    const [rows, cols] = [24, 9];
    for (let i = 0; i < rows; i += 1) for (let j = 0; j < cols; j += 1) pen.fillRect((i + 0.2) * (w / rows), (j + 0.3) * (h / cols), 0.6 * (w / rows), 0.4 * (h / cols));
  });
  const ribbed = canvasTex(256, 16, (pen, w, h) => {
    pen.fillStyle = '#8E8B84';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#3E3C38';
    for (let i = 0; i < 32; i += 1) pen.fillRect(i * (w / 32), 0, 0.35 * (w / 32), h);
  });
  ribbed.wrapS = THREE.RepeatWrapping;
  ribbed.repeat.set(6, 1);
  return {
    ...M,
    rim: double('#C9C2B2', 0.6, 0.15),
    face: double('#8D8A82', 0.5, 0.45),
    brass: std('#9A7038', { rough: 0.45, metal: 0.55 }),
    octagon: std('#5F5B53', { rough: 0.6, metal: 0.4 }),
    grille: new THREE.MeshStandardMaterial({ map: grille, roughness: 0.4, metalness: 0.55, flatShading: true }),
    hose: new THREE.MeshStandardMaterial({ map: ribbed, roughness: 0.55, metalness: 0.4 }),
    surround: std('#233A60', { rough: 0.55, metal: 0.3 }),
    lip: std('#4F74B4', { rough: 0.5, metal: 0.3 }),
    bay: std('#5C5852', { rough: 0.65, metal: 0.35 }),
  };
}

///////////////
// Shapes
///////////////

// A surface turned round an axis, from a profile of [radius, height] points; its axis along y
// through `at`, or turned by `turn` about x.
function lathe(parent, profile, material, { at = [0, 0, 0], sides = 24, turn = 0, name = '' } = {}) {
  const made = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), sides), material);
  made.position.set(...at);
  made.rotation.x = turn;
  made.name = name;
  parent.add(made);
  return made;
}

// A flat ring in the plane of the deck, facing up (1) or down (-1).
function ringFlat(into, [x, y, z], r, outer, facing, sides = 24) {
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    const at = (radius, t) => [x + radius * Math.cos(t), y, z + radius * Math.sin(t)];
    quad(into, [at(r, a), at(r, b), at(outer, b), at(outer, a)], [0, facing, 0]);
  }
}

// A band of a ring from angle a0 to a1, `point(r, a)` placing it, facing `facing`.
function arc(into, point, r0, r1, a0, a1, sides, facing) {
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [a0 + ((a1 - a0) * k) / sides, a0 + ((a1 - a0) * (k + 1)) / sides];
    quad(into, [point(r0, a), point(r0, b), point(r1, b), point(r1, a)], facing);
  }
}

// A round bar along x from x0 to x1 at [y, z], with `sides` faces and its ends closed or not.
function drum(parent, x0, x1, [y, z], r, material, sides = 12, open = false) {
  const made = new THREE.Mesh(new THREE.CylinderGeometry(r, r, x1 - x0, sides, 1, open), material);
  made.rotation.z = Math.PI / 2;
  made.position.set((x0 + x1) / 2, y, z);
  parent.add(made);
  return made;
}

// A flat strip from a to b, `wide` across and `deep` proud of the face it lies on, its face turned
// toward `facing` and `across` the way it widens: the face and its two long sides.
function strip(into, a, b, wide, deep, facing, across) {
  const at = (p, s, d) => [0, 1, 2].map((i) => p[i] + across[i] * s * wide / 2 + facing[i] * d);
  quad(into, [at(a, -1, deep), at(b, -1, deep), at(b, 1, deep), at(a, 1, deep)], facing);
  quad(into, [at(a, -1, 0), at(b, -1, 0), at(b, -1, deep), at(a, -1, deep)], across.map((v) => -v));
  quad(into, [at(a, 1, 0), at(b, 1, 0), at(b, 1, deep), at(a, 1, deep)], across);
}

// A hydraulic strut from a to b: a dark cylinder with a collar, a chrome rod out of it, an eye at
// each end.
function strut(into, a, b) {
  const at = (t) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t);
  pipe(into.dark, at(0.04), at(0.58), 0.042, 6);
  pipe(into.machinery, at(0.54), at(0.6), 0.052, 6);
  pipe(into.chrome, at(0.58), at(0.96), 0.019, 6);
  cube(into.machinery, a, [0.07, 0.07, 0.07]);
  cube(into.machinery, b, [0.07, 0.07, 0.07]);
}

// A cable hung between two points, sagging `sag` in the middle.
function cable(into, a, b, sag, r = 0.012, pieces = 6) {
  const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < pieces; i += 1) pipe(into, at(i / pieces), at((i + 1) / pieces), r, 4);
}

///////////////
// Outside: the belly hatch on the hull
///////////////

// The ladder is walked on its bottom rungs, where the plan's tread rises 0.65 m a metre along from
// the deck to a knee under the hatch; from the knee it climbs on steeply to the bay's floor. Its
// rails and rungs are gathered in the two runs, and a non-slip strip between the rails runs just
// under the rungs, so the feet have a drawn floor to stand on all the way to the knee.
const KNEE = [HX, tread(STEP.to), STEP.to];
const BASE = [HX, 0, STEP.from];
const TOP = [HX, tread(STEP.to), STEP.to - 0.06];
function ladderRuns(rails, rungs) {
  const plate = bin();
  const [x, drop] = [LADDER.half, 0.02];
  for (const [a, b] of [[BASE, KNEE], [KNEE, TOP], [TOP, HEAD]]) {
    ladder(rails, rungs, a, b, LADDER.half - 0.06, [0, 1], 0.28);
    quad(plate, [[HX - x, a[1] - drop, a[2]], [HX + x, a[1] - drop, a[2]], [HX + x, b[1] - drop, b[2]], [HX - x, b[1] - drop, b[2]]], [0, 1, 0]);
  }
  return plate;
}

// The belly door and the ladder, built into the hull; the white tube up through the belly and its
// collar. Returns what doors() moves: { hatch, ladder }.
export function outer(g) {
  const M = paint(materials());
  const hatch = new THREE.Group();
  hatch.position.set(HX, BELLY, LADDER.head);
  g.add(hatch);
  // The door: a round plate the belly's grey, ribbed on its outer face, its hinge barrels aft.
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(HATCH.r + 0.04, HATCH.r + 0.04, 0.06, 20), M.machinery);
  plate.position.set(0, -0.03, HATCH.r);
  hatch.add(plate);
  const ribs = bin();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI;
    const [dx, dz] = [Math.cos(a) * HATCH.r * 0.9, Math.sin(a) * HATCH.r * 0.9];
    rod(ribs, [-dx, -0.07, HATCH.r - dz], [dx, -0.07, HATCH.r + dz], 0.04);
  }
  for (const side of [-1, 1]) pipe(ribs, [side * 0.42, -0.02, 0], [side * 0.18, -0.02, 0], 0.05, 6);
  mesh(hatch, ribs, M.dark, 'milano-belly-door');

  // The ladder, slid down out of the tube to the deck.
  const steps = new THREE.Group();
  g.add(steps);
  const [rails, rungs] = [bin(), bin()];
  const strip = ladderRuns(rails, rungs);
  mesh(steps, rails, M.machinery, 'milano-belly-ladder');
  mesh(steps, rungs, M.chrome);
  mesh(steps, strip, M.machinery);

  // The tube up through the belly, white and lit, seen from below; round its mouth a thick pale
  // collar standing down out of the belly, the shut door seated inside its lip, bolted round off
  // the way up to the ladder, which keeps the eye's height under it.
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(HATCH.r, HATCH.r, DECK - BELLY + 0.04, 24, 1, true), lit(LAMP.white));
  tube.material.side = THREE.BackSide;
  tube.position.set(HX, (DECK + BELLY) / 2, HZ);
  tube.name = 'milano-belly-tube';
  g.add(tube);
  lathe(g, [[HATCH.r, 0.012], [0.63, 0.012], [0.63, -0.04], [0.66, -0.068], [0.86, -0.068], [0.92, -0.04], [0.96, 0.01]], M.rim, { at: [HX, BELLY, HZ], name: 'milano-belly-collar' });
  const bolts = bin();
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) / 8) * TAU;
    cube(bolts, [HX + 0.77 * Math.cos(a), BELLY - 0.08, HZ + 0.77 * Math.sin(a)], [0.045, 0.03, 0.045], ['+v']);
  }
  mesh(g, bolts, M.dark);
  doors(0, { hatch, ladder: steps });
  return { hatch, ladder: steps };
}

// The hatch opened (0 shut to 1 open): the belly door swings down, then the ladder slides down out
// of the tube; inside, the round door lifts to stand on its hinges. A hull is never left posed on
// its berth: opening it puts the wings and pods as on the berth (milano.js passes `settle`).
export function doors(ajar, parts = {}, room = null) {
  const swing = between(ajar, 0, 0.5);
  const drop = between(ajar, 0.4, 1);
  if (parts.hatch) parts.hatch.rotation.x = OUTER_SWING * swing;
  if (parts.ladder) {
    parts.ladder.visible = drop > 0.001;
    parts.ladder.position.set(0, UPWARD[1] * RUN * (1 - drop), UPWARD[2] * RUN * (1 - drop));
  }
  const own = room?.ways;
  if (own?.door) own.door.rotation.x = INNER_SWING * between(ajar, 0, 0.6);
}

// Round the hull while boarding: the tube's white light spilling out of the belly.
export function cockpit(g) {
  glow(g, LAMP.white, 2.2, HX, BELLY - 0.1, HZ, 0.55);
  return {};
}

///////////////
// Inside
///////////////

// A flat outline in the x-y plane, `holes` cut out of it, as a slab WALL thick across z at `z`.
function slab(parent, outline, z, material, holes = [], name = '') {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  const made = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: WALL, bevelEnabled: false }), material);
  made.position.z = z - WALL / 2;
  made.name = name;
  parent.add(made);
  return made;
}

// A group named for a control, its middle at `at`, so the control is pointed at and reached there.
function part(parent, name, at) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  parent.add(group);
  return group;
}

// What was gathered in the room's own coordinates, as a mesh in a group placed by part().
function placed(group, into, material) {
  const made = mesh(group, into, material);
  if (made) made.position.copy(group.position).negate();
  return made;
}

// The lining of the hull on one side between two stations, floor to ceiling, facing in.
function lining(into, side, z0, z1) {
  const ring = (z) => [DECK, WAIST, ROOF].map((y) => [side * wallAt(z, y), y, z]);
  const [a, b] = [ring(z0), ring(z1)];
  for (let i = 0; i < 2; i += 1) quad(into, [a[i], b[i], b[i + 1], a[i + 1]], [-side, 0, 0]);
}

// A rib up the lining on one side at z, standing `off` in from it, floor to ceiling.
function rib(into, side, z, off = 0.05, t = 0.09) {
  const ring = [DECK, WAIST, ROOF].map((y) => [side * (wallAt(z, y) - off), y, z]);
  for (let i = 0; i < 2; i += 1) rod(into, ring[i], ring[i + 1], t);
}

// The tube up from the belly, its ladder, the hangar's deck below and the thick pale stepped rim
// round the hole in the bay's floor (frame 18).
function tube(hatch, M) {
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(HATCH.r, HATCH.r, DECK - BELLY + 0.06, 24, 1, true), lit(LAMP.white));
  shaft.material.side = THREE.BackSide;
  shaft.position.set(HX, (DECK + BELLY) / 2 - 0.02, HZ);
  shaft.userData.area = 'tube';
  hatch.add(shaft);
  const steps = part(hatch, 'milano-hatch-ladder', [HX, DECK / 2, HZ]);
  steps.userData.area = 'tube';
  const [rails, rungs] = [bin(), bin()];
  const strip = ladderRuns(rails, rungs);
  placed(steps, rails, M.machinery);
  placed(steps, rungs, M.chrome);
  placed(steps, strip, M.machinery);
  // The rim: thick and pale, standing up off the floor, stepped down inside to a ledge and then
  // to the lit tube; a small plate on its top.
  const ring = part(hatch, 'milano-hatch-rim', [HX, DECK, HZ]);
  ring.userData.area = 'tube';
  lathe(ring, [[0.85, -0.01], [0.84, 0.09], [0.8, RIM_TOP], [0.66, RIM_TOP], [0.64, 0.06], [0.58, 0.05], [HATCH.r, 0.02], [HATCH.r, -0.16]], M.rim, { sides: 28 });
  const tag = sign(ring, 0.16, 0.05, (pen, w, h) => {
    pen.fillStyle = '#3B3E42';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#9EA4A8';
    pen.lineWidth = 2;
    pen.strokeRect(2, 2, w - 4, h - 4);
    const font = fitFont(pen, 'HATCH 2', w * 0.8, h * 0.62, FACE, 700, 1);
    text(pen, 'HATCH 2', w / 2, h / 2 + 1, { font, color: '#D8D4C8', align: 'center', base: 'middle', track: '1px' });
  }, { x: -0.72, y: RIM_TOP + 0.002, z: -0.12, rx: -Math.PI / 2, rz: Math.PI / 2 - 0.165, ppm: 900 });
  tag.name = 'milano-hatch-tag';
  // Down the tube, the hangar's deck under the ship, lit white by the tube so looking down it ends
  // in light as in 18.
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1.6, 20), M.deck);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(HX, 0.002, HZ + 0.3);
  ground.userData.area = 'tube';
  hatch.add(ground);
}

// The inner door: round, hinged at the forward rim; shut it lies over the hole, its face down, and
// open it stands up with that face aft: concentric rings, two brass arcs either side of a wedge at
// top and bottom, bolted round its edge (frame 18). Built standing in a group turned flat, so the
// hinge's quarter turn stands it up.
function door(hatch, M) {
  const [hy, hz] = DOOR.hinge;
  const hinge = new THREE.Group();
  hinge.position.set(HX, hy, hz);
  hatch.add(hinge);
  const leaf = new THREE.Group();
  leaf.rotation.x = -Math.PI / 2;
  hinge.add(leaf);
  const [R, T, C] = [DOOR.r, DOOR.thick, DOOR.r];
  const back = new THREE.Mesh(new THREE.CylinderGeometry(R, R, T, 28), M.machinery);
  back.rotation.x = Math.PI / 2;
  back.position.set(0, C, -T / 2);
  leaf.add(back);
  lathe(leaf, [[R, 0], [R - 0.02, 0.05], [0.62, 0.05], [0.6, 0.02], [0.52, 0.02], [0.5, 0.045], [0.46, 0.045], [0.44, 0.02], [0.18, 0.02], [0.15, 0.06], [0, 0.06]], M.face, { at: [0, C, -T], turn: -Math.PI / 2, sides: 24, name: 'milano-hatch-door' });
  const point = (h) => (r, a) => [r * Math.cos(a), C + r * Math.sin(a), -T - h];
  const toward = [0, 0, -1];
  const brass = bin();
  for (const side of [0, Math.PI]) arc(brass, point(0.024), 0.25, 0.4, side - Math.PI / 2 + 0.36, side + Math.PI / 2 - 0.36, 12, toward);
  mesh(leaf, brass, M.brass);
  const parts = { pale: bin(), dark: bin() };
  // The wedges, wide at the rim, narrow at the hub; their top faces and sides.
  for (const a of [Math.PI / 2, -Math.PI / 2]) {
    const [u, v] = [[Math.cos(a), Math.sin(a)], [-Math.sin(a), Math.cos(a)]];
    const at = (r, w, h) => [r * u[0] + w * v[0], C + r * u[1] + w * v[1], -T - h];
    const [r0, r1, w0, w1, h0, h1] = [0.17, 0.6, 0.065, 0.14, 0.02, 0.058];
    quad(parts.pale, [at(r0, -w0, h1), at(r1, -w1, h1), at(r1, w1, h1), at(r0, w0, h1)], toward);
    quad(parts.pale, [at(r0, -w0, h0), at(r1, -w1, h0), at(r1, -w1, h1), at(r0, -w0, h1)], [-v[0], -v[1], 0]);
    quad(parts.pale, [at(r0, w0, h0), at(r1, w1, h0), at(r1, w1, h1), at(r0, w0, h1)], [v[0], v[1], 0]);
    quad(parts.pale, [at(r1, -w1, h0), at(r1, w1, h0), at(r1, w1, h1), at(r1, -w1, h1)], [u[0], u[1], 0]);
  }
  for (let i = 0; i < 12; i += 1) {
    const a = ((i + 0.5) / 12) * TAU;
    cube(parts.dark, point(0.07)(0.66, a), [0.035, 0.035, 0.04], ['+w']);
  }
  // The knuckles round the barrel, and a grab bar across the back.
  for (const side of [-1, 1]) cube(parts.dark, [side * 0.18, 0.03, -T / 2], [0.12, 0.17, 0.17]);
  rod(parts.dark, [-0.25, C, 0.04], [0.25, C, 0.04], 0.035);
  mesh(leaf, parts.pale, M.pale);
  mesh(leaf, parts.dark, M.dark);
  return hinge;
}

// What the door stands on and before (frame 18): the hinge barrel across the forward rim between
// two grille drums, each on a pedestal; the eight-sided frame on the forward bulkhead, bolted round;
// and a round bolted plate in the floor either side.
function hinged(hatch, M, fixed) {
  const [hy, hz] = DOOR.hinge;
  drum(hatch, HX - 0.31, HX + 0.31, [hy, hz], 0.075, M.machinery, 12, true);
  for (const x of [-0.07, 0.07]) pipe(fixed.dark, [HX + x - 0.015, hy, hz], [HX + x + 0.015, hy, hz], 0.085, 12);
  for (const side of [-1, 1]) {
    const [inner, outerEnd] = [HX + side * 0.31, HX + side * 0.49];
    drum(hatch, Math.min(inner, outerEnd), Math.max(inner, outerEnd), [hy, hz], 0.115, M.grille, 16, true);
    for (const x of [inner, outerEnd]) pipe(fixed.machinery, [x - 0.015, hy, hz], [x + 0.015, hy, hz], 0.128, 12);
    cube(fixed.dark, [HX + side * 0.4, (DECK + hy - 0.1) / 2, hz], [0.16, hy - 0.1 - DECK, 0.18]);
    lathe(hatch, [[0.21, 0], [0.2, 0.015], [0.15, 0.015], [0.13, 0.03], [0.06, 0.03], [0.05, 0.045], [0, 0.045]], M.drum, { at: [HX + side * 0.95, DECK, hz - 0.1], sides: 14 });
  }
  // The frame on the bulkhead, its flats square to the floor and the walls, the door's middle at
  // its middle.
  const middle = DOOR.hinge[0] + DOOR.r;
  const sides = 8;
  const corner = (apothem, i) => {
    const a = ((i + 0.5) / sides) * TAU;
    const out = apothem / Math.cos(Math.PI / sides);
    return [out * Math.cos(a), out * Math.sin(a)];
  };
  const shape = new THREE.Shape([...Array(sides)].map((_, i) => new THREE.Vector2(...corner(DOOR.frame - 0.03, i))));
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.03, bevelSegments: 1 }), M.octagon);
  const face = BAY_END - WALL / 2 - 0.07;
  plate.position.set(HX, middle, face);
  plate.name = 'milano-hatch-frame';
  hatch.add(plate);
  const border = bin();
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [corner(0.78, i), corner(0.78, i + 1)];
    rod(border, [HX + a[0], middle + a[1], face - 0.03], [HX + b[0], middle + b[1], face - 0.03], 0.05);
    const [p, q] = [corner(0.85, i), corner(0.85, i + 1)];
    for (const t of [0.25, 0.75]) cube(fixed.dark, [HX + p[0] + (q[0] - p[0]) * t, middle + p[1] + (q[1] - p[1]) * t, face - 0.03], [0.045, 0.045, 0.05], ['+w']);
  }
  mesh(hatch, border, M.drum);
  // The seat the door's face meets, a darker ring inside the border.
  arc(fixed.dark, (r, a) => [HX + r * Math.cos(a), middle + r * Math.sin(a), face - 0.012], DOOR.r - 0.03, DOOR.r + 0.04, 0, TAU, 24, [0, 0, -1]);
}

// The ceiling under the cockpit, low and hung with corrugated hoses, cables and conduit, a slanted
// panel by the partition (frame 19), and two square lamps.
function ceiling(hatch, M, fixed) {
  const inboard = -0.08;
  quad(fixed.dark, [[-wallAt(FORE, ROOF), ROOF, FORE], [inboard, ROOF, FORE], [inboard, ROOF, BAY_END], [-wallAt(BAY_END, ROOF), ROOF, BAY_END]], [0, -1, 0]);
  const hose = (points, r, segments, sides) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const made = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, r, sides, false), M.hose);
    hatch.add(made);
    return made;
  };
  hose([[-0.12, ROOF - 0.06, 7.35], [-0.5, ROOF - 0.28, 6.95], [-1.15, ROOF - 0.36, 6.3], [-1.55, ROOF - 0.26, 5.55], [-1.6, ROOF - 0.08, 4.85]], 0.075, 20, 8);
  hose([[-0.12, ROOF - 0.05, 6.9], [-0.42, ROOF - 0.22, 6.4], [-0.62, ROOF - 0.24, 5.6], [-0.4, ROOF - 0.08, 4.85]], 0.045, 14, 6);
  // Cables, dark mostly, a few orange and blue.
  const cables = [
    [[-0.15, ROOF - 0.03, 7.3], [-1.3, ROOF - 0.03, 4.9], 0.22, fixed.dark],
    [[-0.3, ROOF - 0.03, 7.35], [-1.0, ROOF - 0.03, 4.8], 0.3, fixed.edge],
    [[-0.5, ROOF - 0.03, 7.4], [-1.8, ROOF - 0.03, 5.6], 0.18, fixed.dark],
    [[-0.2, ROOF - 0.03, 6.2], [-1.6, ROOF - 0.03, 6.6], 0.2, fixed.harness],
    [[-0.25, ROOF - 0.03, 5.4], [-0.9, ROOF - 0.03, 7.3], 0.26, fixed.dark],
    [[-0.7, ROOF - 0.03, 4.8], [-1.7, ROOF - 0.03, 7.1], 0.16, fixed.edge],
    [[-0.12, ROOF - 0.03, 5.0], [-1.45, ROOF - 0.03, 5.15], 0.14, fixed.dark],
  ];
  for (const [a, b, sag, into] of cables) cable(into, a, b, sag);
  for (const x of [-0.35, -1.0, -1.65]) pipe(fixed.machinery, [x, ROOF - 0.05, FORE + 0.1], [x, ROOF - 0.05, BAY_END - 0.1], 0.035, 6);
  for (const z of [5.3, 6.6]) cube(fixed.dark, [-0.95, ROOF - 0.045, z], [1.8, 0.05, 0.08]);
  // The slanted panel, pale, hung off the partition.
  const panel = [[inboard - 0.02, ROOF - 0.02, 5.75], [inboard - 0.02, ROOF - 0.02, 6.75], [-0.62, ROOF - 0.34, 6.75], [-0.62, ROOF - 0.34, 5.75]];
  quad(fixed.pale, panel, [-0.5, -1, 0]);
  rod(fixed.dark, panel[2], panel[3], 0.035);
  // The lamps: square, warm, in dark housings.
  const lamps = bin();
  for (const z of [5.35, 6.45]) {
    cube(fixed.dark, [-1.15, ROOF - 0.03, z], [0.34, 0.06, 0.34], ['+v']);
    squareLamp(lamps, [-1.15, ROOF - 0.062, z], 0.24);
  }
  mesh(hatch, lamps, lit(LAMP.warm));
}

// The bay's walls: the hull's lining outboard and the partition from the quarters inboard, both
// ribbed; the forward bulkhead; a strut on the lining (36).
function walls(hatch, M, fixed) {
  lining(fixed.bay, -1, FORE, 6.0);
  lining(fixed.bay, -1, 6.0, BAY_END);
  for (const z of [4.85, 5.75, 6.65, 7.4]) rib(fixed.metal, -1, z);
  const seam = (y) => [FORE + 0.1, BAY_END - 0.1].map((z) => [-(wallAt(z, y) - 0.03), y, z]);
  for (const y of [DECK + 0.55, WAIST]) rod(fixed.metal, ...seam(y), 0.04);
  strut(fixed, [-(wallAt(6.0, DECK + 0.45) - 0.12), DECK + 0.45, 6.0], [-(wallAt(6.5, ROOF - 0.35) - 0.12), ROOF - 0.35, 6.5]);
  // The partition, its bay face at x -0.08, ribbed, with a run of pipe along it.
  cube(fixed.bay, [0, (DECK + ROOF) / 2, (FORE + QUARTERS_END) / 2], [WALL, ROOF - DECK, QUARTERS_END - FORE - WALL]);
  for (const z of [5.1, 5.9, 6.7]) cube(fixed.metal, [-0.12, (DECK + ROOF) / 2, z], [0.08, ROOF - DECK, 0.1]);
  for (const y of [DECK + 1.1, ROOF - 0.5]) pipe(fixed.machinery, [-0.16, y, FORE + 0.1], [-0.16, y, BAY_END - 0.1], 0.03, 6);
  // The forward bulkhead.
  slab(hatch, [[-wallAt(BAY_END, DECK), DECK], [-0.08, DECK], [-0.08, ROOF], [-wallAt(BAY_END, ROOF), ROOF], [-wallAt(BAY_END, WAIST), WAIST]], BAY_END, M.bay);
  // The floor's edge out to the walls, a dark strip.
  const edgeOf = (z) => -wallAt(z, DECK);
  quad(fixed.dark, [[edgeOf(FORE), DECK - 0.002, FORE], [-0.2, DECK - 0.002, FORE], [-0.2, DECK - 0.002, BAY_END], [edgeOf(BAY_END), DECK - 0.002, BAY_END]], [0, 1, 0]);
}

// The switch box on the outboard wall that works the hatch, on an arm off a rib, with its lever,
// its lamp and its plate.
function switchBox(hatch, M, own, fixed) {
  const [sx, sy, sz] = LAYOUT.hatchSwitch;
  const wall = -wallAt(sz, sy);
  cube(fixed.dark, [(sx + wall) / 2 - 0.03, sy, sz], [sx - wall - 0.06, 0.08, 0.08]);
  pipe(fixed.machinery, [sx - 0.01, DECK, sz + 0.05], [sx - 0.01, sy - 0.15, sz + 0.05], 0.022, 6);
  const box = new THREE.Group();
  box.name = 'milano-hatch-switch';
  box.position.set(sx, sy, sz);
  hatch.add(box);
  const body = bin();
  cube(body, [0, 0, 0], [0.12, 0.3, 0.22]);
  mesh(box, body, M.pale);
  sign(box, 0.18, 0.12, (pen, w, h) => {
    pen.fillStyle = '#34373B';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i += 1) {
      pen.fillStyle = i % 2 ? '#1E1F21' : '#C9A23A';
      pen.beginPath();
      pen.moveTo((i * w) / 6, h);
      pen.lineTo(((i + 1) * w) / 6, h);
      pen.lineTo(((i + 1) * w) / 6 - h * 0.18, h * 0.8);
      pen.lineTo((i * w) / 6 - h * 0.18, h * 0.8);
      pen.fill();
    }
    const font = fitFont(pen, 'HATCH', w * 0.56, h * 0.36, FACE, 700, 2);
    text(pen, 'HATCH', w * 0.06, h * 0.36, { font, color: '#DAD5C8', base: 'middle', track: '2px' });
    text(pen, 'OPEN / SHUT', w * 0.06, h * 0.62, { font: fitFont(pen, 'OPEN / SHUT', w * 0.6, h * 0.2, FACE, 700, 1), color: '#9EA6AC', base: 'middle' });
  }, { x: 0.061, y: -0.05, z: -0.02, ry: Math.PI / 2, ppm: 700 });
  const lever = bin();
  cube(lever, [0.08, 0.04, 0.06], [0.06, 0.04, 0.12]);
  own.lever = mesh(box, lever, M.dark);
  own.lamp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: LAMP.amber, fog: false }));
  own.lamp.position.set(0.07, 0.1, -0.06);
  box.add(own.lamp);
}

// The forward wall's starboard end, the bay's aft wall, with the hex door's opening: in the
// lounge's zone, so it stands whenever the lounge is drawn. A dark blue surround on each face;
// ribs and hydraulic struts either side between the door and the ladder (36). The door's leaf,
// blue with a raised border, a vertical chrome handle and two red lamps under it on each face,
// slides into the wall toward the ladder.
function hexDoor(lounge, M, own) {
  const wallFixed = { dark: bin(), chrome: bin(), metal: bin(), machinery: bin(), surround: bin(), lip: bin() };
  const opening = hexagon(HEX.half, HEX.high).map(([x, y]) => [HEX.x + x, DECK + y]);
  slab(lounge, [[-wallAt(FORE, DECK), DECK], [-MIDDLE, DECK], [-MIDDLE, ROOF], [-wallAt(FORE, ROOF), ROOF], [-wallAt(FORE, WAIST), WAIST]], FORE, M.metal, [opening]);
  for (const dz of [-1, 1]) {
    const z = FORE + dz * WALL / 2;
    const facing = [0, 0, dz];
    opening.forEach(([x, y], i) => {
      if (i === 0) return;
      const [nx, ny] = opening[(i + 1) % opening.length];
      const along = [nx - x, ny - y];
      const length = Math.hypot(...along);
      const out = [along[1] / length, -along[0] / length];
      const a = [x + out[0] * 0.1, y + out[1] * 0.1, z];
      const b = [nx + out[0] * 0.1, ny + out[1] * 0.1, z];
      const reach = [-along[0] / length * 0.06, -along[1] / length * 0.06];
      strip(wallFixed.surround, [a[0] - reach[0], a[1] - reach[1], z], [b[0] + reach[0], b[1] + reach[1], z], 0.22, 0.035, facing, [out[0], out[1], 0]);
      strip(wallFixed.lip, [x + out[0] * 0.012, y + out[1] * 0.012, z], [nx + out[0] * 0.012, ny + out[1] * 0.012, z], 0.025, 0.05, facing, [out[0], out[1], 0]);
    });
    // Ribs and struts on the wall between the door and the ladder.
    const at = (x, y) => [x, y, z + dz * 0.06];
    for (const x of [-1.12, -0.55]) strip(wallFixed.metal, [x, DECK, z], [x, ROOF, z], 0.08, 0.05, facing, [1, 0, 0]);
    strut(wallFixed, at(-1.02, DECK + 0.4), at(-0.86, ROOF - 0.4));
    strut(wallFixed, at(-0.8, DECK + 0.4), at(-0.64, ROOF - 0.4));
  }
  const leaf = new THREE.Group();
  lounge.add(leaf);
  const leafShape = new THREE.Shape(hexagon(HEX.half + 0.03, HEX.high + 0.02).map(([x, y]) => new THREE.Vector2(x, y)));
  const panel = new THREE.Mesh(new THREE.ExtrudeGeometry(leafShape, { depth: 0.06, bevelEnabled: false }), M.hex);
  panel.position.set(HEX.x, DECK, FORE - 0.03);
  leaf.add(panel);
  const leafParts = { chrome: bin(), lip: bin(), dark: bin() };
  const reds = bin();
  const border = hexagon(HEX.half - 0.1, HEX.high - 0.22).map(([x, y]) => [HEX.x + x, DECK + 0.1 + y]);
  for (const dz of [-1, 1]) {
    const z = FORE + dz * 0.03;
    const facing = [0, 0, dz];
    border.forEach(([x, y], i) => {
      const [nx, ny] = border[(i + 1) % border.length];
      const length = Math.hypot(nx - x, ny - y);
      strip(leafParts.lip, [x, y, z], [nx, ny, z], 0.05, 0.018, facing, [(ny - y) / length, -(nx - x) / length, 0]);
    });
    const face = (x, y, d = 0) => [HEX.x + x, DECK + y, z + dz * d];
    for (const x of [-0.075, 0.075]) rod(leafParts.chrome, face(x, 0.86, 0.045), face(x, 1.5, 0.045), 0.024);
    for (const y of [0.86, 1.5]) cube(leafParts.chrome, face(0, y, 0.022), [0.2, 0.05, 0.045], [dz > 0 ? '-w' : '+w']);
    cube(leafParts.dark, face(0, 0.66, 0.012), [0.16, 0.08, 0.024]);
    for (const x of [-0.035, 0.035]) cube(reds, face(x, 0.66, 0.028), [0.035, 0.035, 0.012]);
    cube(leafParts.dark, face(0, 0.36, 0.008), [0.03, 0.2, 0.016]);
  }
  mesh(leaf, leafParts.chrome, M.chrome);
  mesh(leaf, leafParts.lip, M.lip);
  mesh(leaf, leafParts.dark, M.dark);
  mesh(leaf, reds, lit(LAMP.red));
  own.leaf = leaf;
  return wallFixed;
}

// The forward wall's middle, slatted on its lounge face (30), with the ladder up it to the hatch in
// the ceiling, and the short shaft up through the ceiling to the cockpit's floor.
function ladderWall(lounge, M, wallFixed) {
  cube(wallFixed.metal, [0, (DECK + ROOF) / 2, FORE], [2 * MIDDLE, ROOF - DECK, WALL]);
  for (const x of [-0.4, -0.24, 0.24, 0.4]) strip(wallFixed.machinery, [x, DECK, FORE - WALL / 2], [x, ROOF, FORE - WALL / 2], 0.045, 0.035, [0, 0, -1], [1, 0, 0]);
  rod(wallFixed.dark, [-MIDDLE, ROOF - 0.12, FORE - WALL / 2 - 0.03], [MIDDLE, ROOF - 0.12, FORE - WALL / 2 - 0.03], 0.08);
  const ladderGroup = part(lounge, 'milano-ladder', [0, (DECK + COCKPIT) / 2, LAYOUT.ladder.z]);
  const [lr, lg] = [bin(), bin()];
  ladder(lr, lg, [0, DECK + 0.05, LAYOUT.ladder.z], [0, COCKPIT + 0.05, LAYOUT.ladder.z], LAYOUT.ladder.half, [0, -1], 0.3);
  placed(ladderGroup, lr, M.machinery);
  placed(ladderGroup, lg, M.chrome);
  const [z0, z1] = LAYOUT.shaft.z;
  const h = LAYOUT.shaft.half;
  const shaft = bin();
  for (const [a, b, facing] of [[[-h, z0], [h, z0], [0, 0, 1]], [[h, z0], [h, z1], [-1, 0, 0]], [[-h, z1], [-h, z0], [1, 0, 0]]]) {
    quad(shaft, [[a[0], ROOF, a[1]], [b[0], ROOF, b[1]], [b[0], COCKPIT, b[1]], [a[0], COCKPIT, a[1]]], facing);
  }
  mesh(lounge, shaft, M.dark);
}

// In the cockpit's floor at its aft end, the hatch's rim and the ladder's grab rails standing up
// through it (frame 27), and the dark shaft below.
function floorHatch(cockpitZone, M) {
  const [z0, z1] = LAYOUT.shaft.z;
  const h = LAYOUT.shaft.half;
  const top = part(cockpitZone, 'milano-floor-hatch', [0, COCKPIT, (z0 + z1) / 2]);
  const frame = bin();
  for (const [a, b] of [[[-h, z0], [h, z0]], [[h, z0], [h, z1]], [[h, z1], [-h, z1]], [[-h, z1], [-h, z0]]]) rod(frame, [a[0], COCKPIT + 0.02, a[1]], [b[0], COCKPIT + 0.02, b[1]], 0.08);
  for (const side of [-1, 1]) rod(frame, [side * LAYOUT.ladder.half, COCKPIT, LAYOUT.ladder.z], [side * LAYOUT.ladder.half, COCKPIT + 0.85, LAYOUT.ladder.z], 0.05);
  rod(frame, [-LAYOUT.ladder.half, COCKPIT + 0.85, LAYOUT.ladder.z], [LAYOUT.ladder.half, COCKPIT + 0.85, LAYOUT.ladder.z], 0.05);
  placed(top, frame, M.machinery);
  const well = bin();
  for (const [a, b, facing] of [[[-h, z0], [h, z0], [0, 0, 1]], [[h, z0], [h, z1], [-1, 0, 0]], [[h, z1], [-h, z1], [0, 0, -1]], [[-h, z1], [-h, z0], [1, 0, 0]]]) {
    quad(well, [[a[0], ROOF, a[1]], [b[0], ROOF, b[1]], [b[0], COCKPIT, b[1]], [a[0], COCKPIT, a[1]]], facing);
  }
  quad(well, [[-h, ROOF - 0.3, z0], [h, ROOF - 0.3, z0], [h, ROOF - 0.3, z1], [-h, ROOF - 0.3, z1]], [0, 1, 0]);
  mesh(cockpitZone, well, M.dark);
}

export function build({ zones }) {
  const M = paint(materials());
  const own = { hexOpen: 0 };
  const hatch = zones.hatch;
  const lounge = zones.lounge;

  // The bay's floor: grey plate round the hatch's rim.
  const outline = AREAS.find((area) => area.id === 'bay').shapes[0].points.map(([x, z]) => [x, z]);
  const floorShape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, z)));
  const hole = new THREE.Path();
  hole.absarc(HX, HZ, HATCH.rim, 0, Math.PI * 2, true);
  floorShape.holes.push(hole);
  const floorGeometry = new THREE.ShapeGeometry(floorShape);
  floorGeometry.rotateX(Math.PI / 2);
  const floor = new THREE.Mesh(floorGeometry, M.plate);
  floor.position.y = DECK;
  floor.material.side = THREE.DoubleSide;
  hatch.add(floor);
  const fixed = { metal: bin(), dark: bin(), pale: bin(), machinery: bin(), chrome: bin(), bay: bin(), edge: bin(), harness: bin() };
  for (const z of [5.0, 5.55]) quad(fixed.dark, [[-0.2, DECK + 0.003, z - 0.012], [-0.2, DECK + 0.003, z + 0.012], [-wallAt(z, DECK) + 0.25, DECK + 0.003, z + 0.012], [-wallAt(z, DECK) + 0.25, DECK + 0.003, z - 0.012]], [0, 1, 0]);

  tube(hatch, M);
  own.door = door(hatch, M);
  hinged(hatch, M, fixed);
  walls(hatch, M, fixed);
  ceiling(hatch, M, fixed);
  switchBox(hatch, M, own, fixed);

  // The lights: the tube's white glow up into the bay, lighting the door's face from below as in
  // 18; and the bay's warm lamp under the ceiling.
  const light = (colour, power, reach, decay, at, area) => {
    const lamp = new THREE.PointLight(colour, power, reach, decay);
    lamp.position.set(...at);
    lamp.userData.area = area;
    hatch.add(lamp);
  };
  light(LAMP.white, 3.6, 4.5, 1.5, [HX, DECK + 0.2, HZ], 'tube');
  light(LAMP.warm, 6.5, 7.5, 1.3, [-1.05, ROOF - 0.5, 5.9], 'bay');

  mesh(hatch, fixed.bay, M.bay);
  mesh(hatch, fixed.metal, M.metal);
  mesh(hatch, fixed.dark, M.dark);
  mesh(hatch, fixed.pale, M.pale);
  mesh(hatch, fixed.machinery, M.machinery);
  mesh(hatch, fixed.chrome, M.chrome);
  mesh(hatch, fixed.edge, M.edge);
  mesh(hatch, fixed.harness, M.harness);

  const wallFixed = hexDoor(lounge, M, own);
  ladderWall(lounge, M, wallFixed);
  mesh(lounge, wallFixed.metal, M.metal);
  mesh(lounge, wallFixed.dark, M.dark);
  mesh(lounge, wallFixed.machinery, M.machinery);
  mesh(lounge, wallFixed.chrome, M.chrome);
  mesh(lounge, wallFixed.surround, M.surround);
  mesh(lounge, wallFixed.lip, M.lip);

  floorHatch(zones.cockpit, M);
  return own;
}

///////////////
// Working it
///////////////

const AMBER = new THREE.Color(LAMP.amber);
const GREEN = new THREE.Color(LAMP.green);

export const controls = [
  {
    id: 'ways-hatch',
    part: 'milano-hatch-switch',
    kind: 'switch',
    act: 'doors',
    label: 'Belly hatch: open or shut',
    seconds: 0.5,
    move(p, own) {
      if (own?.lever) own.lever.rotation.z = 0.5 * Math.sin(Math.PI * p);
    },
  },
  { id: 'ways-board', part: 'milano-hatch-ladder', kind: 'ladder', act: 'go', label: 'Ladder: climb up into the ship', to: CLIMB.board },
  { id: 'ways-leave', part: 'milano-hatch-rim', kind: 'ladder', act: 'go', label: 'Hatch: climb down and out', to: CLIMB.leave },
  { id: 'ways-up', part: 'milano-ladder', kind: 'ladder', act: 'go', label: 'Ladder: climb to the cockpit', to: CLIMB.up },
  { id: 'ways-down', part: 'milano-floor-hatch', kind: 'ladder', act: 'go', label: 'Ladder: down to the lounge', to: CLIMB.down },
];

// Every frame aboard: the hex door slides aside for feet coming up to it on the main deck and shuts
// behind them; the hatch's lamp is green with the hatch open, amber shut, and blinks amber while it
// moves.
export function idle(t, own, drive = {}) {
  if (!own) return;
  const feet = drive.feet;
  const near = feet && Math.abs(feet.y - DECK) < 0.5 && Math.hypot(feet.x - HEX.x, feet.z - FORE) < NEAR_DOOR;
  const dt = Math.min(0.1, Math.max(0, t - (own.t ?? t)));
  own.t = t;
  own.hexOpen = Math.min(1, Math.max(0, own.hexOpen + (near ? 2.5 : -1.5) * dt));
  const k = own.hexOpen * own.hexOpen * (3 - 2 * own.hexOpen);
  if (own.leaf) own.leaf.position.x = SHIFT * k;
  const ajar = drive.ajar ?? 0;
  if (own.lamp) {
    const on = ajar >= 0.97 ? GREEN : ajar <= 0.03 || Math.floor(t * 3) % 2 ? AMBER : null;
    own.lamp.visible = !!on;
    if (on) own.lamp.material.color.copy(on);
  }
}
