// The crew gallery: one walk under the terrace all the way round behind its face, where the
// station's droids keep the ships, and each machine's stretch of it, its crew bay. The owner
// walks in from the plaza through a sliding door beside a machine's ramp, or from the stores
// lane through a door at either end, with no cut and no load: the gallery is part of the hall.
// From inside the glass is clear and the hangar is seen through it; from the plaza the same glass
// is a dark mirror, as one-way glass is, so the hall's face stays sleek. That is done with two
// panes back to back, each drawn from one side only: the outer one reflects the hall, the inner
// one is all but clear.
//
// In each bay: a console by the glass beside its door that shows the machine's sessions and
// opens the most urgent of them (F, as a ship is boarded), a bench at each end of the back wall
// with racks of parts between them, and a thruster in a cradle under a hoist, being worked on.
// Where each thing stands is in bowl.js (baysOf, BAY_PARTS), so the walker and the droids keep
// off it too.
//
// deck.js builds the gallery with the terrace whenever the fleet is laid out again, so the
// module keeps what it built last, for the doors, the consoles and the mirrors.
import { THREE, std, basic, box, cyl, canvasTex, text, fitFont } from '../storyboard/rig.js';
import { BAY, CZ, STREET, at, baysOf, galleryOf, laneDoorOf, inBay, doorId } from './bowl.js';
import { T, FACE } from './deck.js';
import { STATE_LABEL, nameOf, roster, sinceShort } from './words.js';

const TAU = Math.PI * 2;
export const GLASS_TOP = 5.6;                       // metres: the glass's head; the terrace's face runs over it
const DOOR_H = 2.9;                                 // a doorway's height
const LEAF = BAY.door / 2;                          // each leaf's width
const MULLION = 6.5;                                // metres, at most, between the glass's slim posts
const OPEN_NEAR = 3.2;                              // metres from a doorway at which it opens for the owner or a droid
const OPEN_TIME = 0.55;                             // seconds for the leaves to slide all the way
const PASS = 0.6;                                   // how far open the doors must be for the feet to go through, as in cabin.js
const SCREEN = { w: 2.5, h: 1.25, tilt: 0.28 };     // the console's screen: metres, and its lean back from upright
const MIRROR_OUT = 9;                               // metres out on the plaza from a bay's door where its reflection is taken

let built = [];                                     // the bays last built: { bay, name, accent, screen, ... }
let doors = [];                                     // every door last built: { id (bowl.js doorId), at: [x, z], leaves, open }
let gallery = null;                                 // the gallery last built (bowl.js galleryOf)
let drawnFor = null;
let lamp = null;                                    // the one real light in the gallery, kept by the owner
const mirrors = new Map();                          // per machine: { target, camera, at, dirty, from }, kept across rebuilds
let job = null;                                     // the reflection being taken: { mirror, face }

// The hall as the outer panes of a machine's stretch of glass reflect it: a cube taken from the
// plaza before its door (see tickBays for when). Black until first taken, which reads as dark glass.
function mirrorOf(machine) {
  if (!mirrors.has(machine)) {
    const target = new THREE.WebGLCubeRenderTarget(384, { type: THREE.HalfFloatType });
    mirrors.set(machine, { target, camera: new THREE.CubeCamera(0.5, 900, target), at: -Infinity, dirty: true, from: [0, CZ] });
  }
  return mirrors.get(machine);
}

// One flat pane, `w` x `h`, its middle at (x, y, z) in its parent's frame, facing -z outward: the
// outer face a smoky mirror, the inner face clear glass.
function pane(parent, w, h, x, y, z, mats) {
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats.mirror);
  outer.rotation.y = Math.PI;
  outer.position.set(x, y, z - 0.01);
  outer.userData.mirror = true;
  parent.add(outer);
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats.clear);
  inner.position.set(x, y, z + 0.01);
  inner.renderOrder = 2;
  parent.add(inner);
}

// A stretch of the curved glass in the terrace's face, from bearing `a` to `b`: the plaza sees
// the inside of the cylinder (its back faces), the gallery its front.
function curvedPane(parent, r, a, b, mats) {
  const geometry = new THREE.CylinderGeometry(r, r, GLASS_TOP, Math.max(2, Math.ceil(((b - a) * r) / 2)), 1, true, a, b - a);
  const outer = new THREE.Mesh(geometry, mats.mirrorIn);
  outer.position.set(0, GLASS_TOP / 2, CZ);
  outer.userData.mirror = true;
  parent.add(outer);
  const inner = new THREE.Mesh(geometry, mats.clearFront);
  inner.position.copy(outer.position);
  inner.renderOrder = 2;
  parent.add(inner);
}

// A flat piece of the gallery's floor or ceiling: between radii `r0` and `r1`, cut straight at
// x = +-`edge` where it meets the lane.
function sector(r0, r1, edge, y, material) {
  const shape = new THREE.Shape();
  const pt = (x, z) => [x, -(z - CZ)];
  const steps = 200;
  const a0 = Math.asin(edge / r0);
  const a1 = Math.asin(edge / r1);
  for (let i = 0; i <= steps; i += 1) {
    const [x, z] = at(a0 + ((TAU - 2 * a0) * i) / steps, r0);
    if (i === 0) shape.moveTo(...pt(x, z));
    else shape.lineTo(...pt(x, z));
  }
  for (let i = 0; i <= steps; i += 1) {
    const [x, z] = at(TAU - a1 - ((TAU - 2 * a1) * i) / steps, r1);
    shape.lineTo(...pt(x, z));
  }
  shape.closePath();
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, y, CZ);
  return mesh;
}

// A sliding double door in a flat frame, the frame's middle at the origin of `g`, facing -z out:
// the leaves, a pane over them, a dark frame and a line of the machine's colour over the doorway.
// Returns the leaves.
function door(g, mats) {
  pane(g, BAY.door, GLASS_TOP - DOOR_H - 0.1, 0, (GLASS_TOP + DOOR_H) / 2, 0, mats);
  const leaves = [-1, 1].map((s) => {
    const leaf = new THREE.Group();
    leaf.position.set((s * LEAF) / 2, 0, 0.17);
    g.add(leaf);
    pane(leaf, LEAF - 0.04, DOOR_H - 0.04, 0, DOOR_H / 2, 0, mats);
    box(leaf, 0.04, DOOR_H - 0.1, 0.05, mats.accent, -s * (LEAF / 2 - 0.03), DOOR_H / 2, -0.03, false);
    return leaf;
  });
  for (const u of [-LEAF - 0.05, LEAF + 0.05]) box(g, 0.14, GLASS_TOP, 0.22, mats.frame, u, GLASS_TOP / 2, 0, false);
  box(g, BAY.door + 0.3, 0.1, 0.24, mats.frame, 0, DOOR_H, 0, false);
  box(g, BAY.door, 0.05, 0.05, mats.accent, 0, DOOR_H + 0.1, -0.13, false);
  return leaves;
}

// A sign over a door, on the plaza side.
function doorSign(g, words, accent) {
  const map = canvasTex(1024, 128, (c, w, h) => {
    c.fillStyle = '#0B0E13';
    c.fillRect(0, 0, w, h);
    c.fillStyle = accent;
    c.fillRect(0, h - 6, w, 6);
    text(c, words, w / 2, 86, { font: fitFont(c, words, w - 80, 64, FACE, 700, 4), color: T.wallInk, align: 'center', track: '4px' });
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.6), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  sign.rotation.y = Math.PI;
  sign.position.set(0, GLASS_TOP - 0.4, -0.2);
  g.add(sign);
}

// A rack of shelves with crates on them, against the back wall.
function rack(g, part, mats, seed) {
  const w = part.hu * 2;
  const d = part.hv * 2;
  for (const s of [-1, 1]) box(g, 0.08, part.h, d, mats.frame, s * (w / 2 - 0.04), part.h / 2, 0, false);
  let roll = seed;
  const chance = () => {
    roll = (Math.imul(roll, 1664525) + 1013904223) >>> 0;
    return roll / 4294967296;
  };
  for (let k = 0; k < 4; k += 1) {
    const y = 0.15 + k * 0.85;
    box(g, w - 0.08, 0.05, d, mats.frame, 0, y, 0, false);
    for (let x = -w / 2 + 0.25; x < w / 2 - 0.35;) {
      const cw = 0.35 + chance() * 0.5;
      const ch = 0.25 + chance() * 0.4;
      if (chance() < 0.82) box(g, cw, ch, d * 0.8, chance() < 0.3 ? mats.crateWarm : mats.crate, x + cw / 2, y + 0.025 + ch / 2, 0, false);
      x += cw + 0.08;
    }
  }
  box(g, w, 0.04, 0.04, mats.strip, 0, part.h + 0.05, -d / 2, false);
}

// A bench along the back wall, with tools on it and a board of tools on the wall over it. Built
// along its own z and turned to lie along the wall, the board to the wall.
function bench(g, part, mats) {
  const b = new THREE.Group();
  b.rotation.y = -Math.PI / 2;
  g.add(b);
  const hu = part.hv;
  const len = part.hu * 2;
  box(b, hu * 2, 0.08, len, mats.top, 0, part.h, 0, false);
  box(b, hu * 2 - 0.1, part.h - 0.1, len - 0.2, mats.body, 0, (part.h - 0.1) / 2, 0, false);
  box(b, 0.04, 1.3, len, mats.board, hu + 0.2, part.h + 1.1, 0, false);
  for (let k = 0; k < 7; k += 1) {
    const z = -len / 2 + 0.3 + (k * (len - 0.6)) / 6;
    box(b, 0.05, 0.5 - (k % 3) * 0.1, 0.08, k % 2 ? mats.tool : mats.toolWarm, hu + 0.15, part.h + 1.05, z, false);
  }
  box(b, 0.35, 0.22, 0.5, mats.case, -0.05, part.h + 0.15, -len / 4, false);
  cyl(b, 0.05, 0.05, 0.4, mats.toolWarm, -0.1, part.h + 0.06, len / 5, 8, false).rotation.x = Math.PI / 2;
  box(b, 0.02, 0.02, len, mats.strip, -hu, part.h + 0.05, 0, false);
}

// The cradle: a thruster lying in two saddles on a low plinth, its service panel off, under a
// hoist that runs on a beam across the ceiling, from the glass to the back wall.
function cradle(g, part, mats, h) {
  box(g, part.hu * 2, 0.25, part.hv * 2, mats.body, 0, 0.125, 0, false);
  for (const s of [-1, 1]) box(g, 0.2, 0.75, part.hv * 1.6, mats.frame, s * 0.8, 0.6, 0, false);
  const body = new THREE.Group();
  body.position.set(0, 1.15, 0);
  body.rotation.z = Math.PI / 2;                    // lying along the gallery
  g.add(body);
  cyl(body, 0.62, 0.62, 2.2, mats.hull, 0, 0, 0, 24, false);
  cyl(body, 0.68, 0.62, 0.18, mats.frame, 0, 1.0, 0, 24, false);
  cyl(body, 0.5, 0.78, 0.7, mats.nozzle, 0, -1.45, 0, 24, false);
  cyl(body, 0.4, 0.4, 0.04, mats.glow, 0, -1.81, 0, 24, false);
  for (const y of [-0.5, 0.2, 0.7]) cyl(body, 0.64, 0.64, 0.05, mats.frame, 0, y, 0, 24, false);
  box(g, 0.9, 0.04, 0.6, mats.hull, 0.2, 0.35, part.hv + 0.25, false).rotation.x = -0.2;   // the panel taken off, leant on the plinth
  box(g, 0.5, 0.36, 0.02, mats.glow, 0.15, 1.2, 0.6, false);                               // the open service bay, lit inside
  box(g, 0.18, 0.22, BAY.d - 0.6, mats.frame, 0, h - 0.4, BAY.d / 2 - part.v, false);
  box(g, 0.5, 0.35, 0.5, mats.case, 0, h - 0.75, 0, false);
  box(g, 0.02, h - 3.1, 0.02, mats.frame, 0, (h - 0.95 + 2.15) / 2, 0, false);
  box(g, 0.3, 0.12, 0.3, mats.toolWarm, 0, 2.1, 0, false);
}

// The console by the glass: a desk with a sloped top, and the screen standing on its glass-side
// edge, facing into the gallery, so the owner reads it with the hangar beyond it.
function desk(g, part, mats, screenTex) {
  box(g, part.hu * 2, part.h - 0.1, part.hv * 2 - 0.2, mats.body, 0, (part.h - 0.1) / 2, -0.1, false);
  const top = box(g, part.hu * 2 + 0.1, 0.06, part.hv * 2 + 0.1, mats.top, 0, part.h, 0, false);
  top.rotation.x = 0.12;
  box(g, part.hu * 2 - 0.2, 0.02, 0.05, mats.strip, 0, part.h + 0.02, part.hv - 0.05, false);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  screen.position.set(0, part.h + 0.15 + (SCREEN.h / 2) * Math.cos(SCREEN.tilt), -part.hv + 0.15 - (SCREEN.h / 2) * Math.sin(SCREEN.tilt));
  screen.rotation.x = -SCREEN.tilt;
  g.add(screen);
  const back = box(g, SCREEN.w + 0.08, SCREEN.h + 0.08, 0.05, mats.frame, 0, 0, 0, false);
  back.position.copy(screen.position).add(new THREE.Vector3(0, 0, -0.035).applyAxisAngle(new THREE.Vector3(1, 0, 0), -SCREEN.tilt));
  back.rotation.x = -SCREEN.tilt;
  return screen;
}

// The console's face: the machine's name and its sessions, most urgent first, each with its
// state; or a word that none are open.
function paintScreen(g, w, h, name, rows, accent) {
  g.fillStyle = '#05080D';
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(124,203,255,0.04)';
  for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
  g.fillStyle = accent;
  g.fillRect(28, 28, 8, 64);
  text(g, name.toUpperCase(), 52, 82, { font: fitFont(g, name.toUpperCase(), w - 360, 64, FACE), color: T.wallInk, track: '2px' });
  text(g, 'CREW BAY  ·  SESSIONS', w - 28, 82, { font: `700 28px ${FACE}`, color: T.wallSub, align: 'right', track: '3px' });
  g.fillStyle = T.lineDim;
  g.fillRect(28, 112, w - 56, 2);
  if (!rows.length) {
    text(g, 'NO SESSIONS OPEN ON THIS MACHINE', 52, 200, { font: `700 34px ${FACE}`, color: T.wallSub, track: '2px' });
    return;
  }
  rows.slice(0, 6).forEach((row, i) => {
    const y = 168 + i * 56;
    const color = T.visor[row.status] ?? T.visor.idle;
    g.fillStyle = color;
    g.beginPath();
    g.arc(46, y - 11, 8, 0, Math.PI * 2);
    g.fill();
    text(g, row.name, 70, y, { font: fitFont(g, row.name, w - 470, 34, FACE), color: T.wallInk });
    text(g, `${row.label}  ${row.since}`, w - 28, y, { font: `700 28px ${FACE}`, color, align: 'right', track: '2px' });
  });
  if (rows.length > 6) text(g, `+ ${rows.length - 6} MORE`, 70, 168 + 6 * 56, { font: `700 26px ${FACE}`, color: T.wallSub, track: '2px' });
  text(g, 'F  OPENS THE FIRST', w - 28, h - 26, { font: `700 24px ${FACE}`, color: T.wallSub, align: 'right', track: '3px' });
}

// What the whole gallery is made of; `glassOf` adds the panes and colour of one machine's stretch.
function materials(shine) {
  const steel = (color, rough = 0.5, metal = 0.55, side = THREE.FrontSide) => {
    const m = std(color, { rough, metal, side });
    m.envMap = shine;
    m.envMapIntensity = 0.7;
    return m;
  };
  const clear = { color: '#A8C8E8', roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.07, depthWrite: false, envMap: shine, envMapIntensity: 0.4 };
  return {
    clear: new THREE.MeshStandardMaterial(clear),
    clearFront: new THREE.MeshStandardMaterial({ ...clear, side: THREE.FrontSide }),
    wall: steel('#1F252E', 0.6, 0.45, THREE.DoubleSide),
    wallIn: steel('#1F252E', 0.6, 0.45, THREE.BackSide),
    floor: steel('#262D36', 0.45, 0.4, THREE.DoubleSide),
    ceiling: std('#161A20', { rough: 0.8, metal: 0.3, side: THREE.DoubleSide }),
    frame: steel('#2E3640', 0.4, 0.7),
    body: steel('#2A313B', 0.55, 0.5),
    top: steel('#3A434F', 0.35, 0.6),
    board: steel('#1A2028', 0.7, 0.3),
    hull: steel('#AEB6C2', 0.4, 0.6),
    nozzle: steel('#3B3F46', 0.3, 0.85),
    crate: steel('#4A5361', 0.6, 0.3),
    crateWarm: steel('#8A6A3A', 0.6, 0.2),
    tool: steel('#8FA0B4', 0.35, 0.8),
    toolWarm: steel('#C08A3A', 0.45, 0.5),
    case: steel('#3C4450', 0.5, 0.5),
    glow: basic('#9FD8FF', { fog: false }),
    strip: basic('#BFE0FF', { opacity: 0.9, fog: false }),
    lamp: basic('#EAF4FF', { fog: false }),
  };
}
function glassOf(base, machine, accent) {
  const mirror = { color: '#8C99A8', envMap: mirrorOf(machine).target.texture, reflectivity: 1 };
  return {
    ...base,
    mirror: new THREE.MeshBasicMaterial(mirror),
    mirrorIn: new THREE.MeshBasicMaterial({ ...mirror, side: THREE.BackSide }),
    accent: basic(accent, { fog: false }),
  };
}

// An arc of thin tube at radius `r` and height `y`, from bearing `a` to `b`.
function arc(parent, r, y, a, b, material, tube = 0.03) {
  const points = [];
  const n = Math.max(2, Math.ceil(((b - a) * r) / 2));
  for (let i = 0; i <= n; i += 1) {
    const [x, z] = at(a + ((b - a) * i) / n, r);
    points.push(new THREE.Vector3(x, y, z));
  }
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), n * 2, tube, 5), material);
  parent.add(mesh);
  return mesh;
}

const turnOf = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const norm = (a) => ((a % TAU) + TAU) % TAU;

// Builds the gallery for `plan`: its shell, the glass of the terrace's face with a door into each
// bay and one at each end, and what stands in each bay, in its machine's colour from `wedges`.
// Keeps the bays and doors for the consoles, the doors and the mirrors. Returns one group.
export function buildBays(plan, wedges, { shine = null } = {}) {
  const all = new THREE.Group();
  gallery = galleryOf(plan);
  const { r0, r1, ends } = gallery;
  const bays = baysOf(plan);
  const base = materials(shine);
  const look = (machine) => {
    const wedge = wedges.find((item) => item.machine === machine);
    return { accent: wedge?.lit ? wedge.accent : '#8FB8E0', name: wedge?.name ?? machine };
  };
  // Whose glass a bearing is: the machine whose door is nearest round the gallery.
  const glassFor = new Map();
  const glassAt = (a) => {
    const bay = bays.reduce((best, item) => (!best || Math.abs(turnOf(a, item.phi)) < Math.abs(turnOf(a, best.phi)) ? item : best), null);
    const machine = bay?.machine ?? 'hall';
    if (!bay) mirrorOf('hall').from = at(0, r0 - MIRROR_OUT);
    if (!glassFor.has(machine)) glassFor.set(machine, glassOf(base, machine, bay ? look(machine).accent : '#8FB8E0'));
    return glassFor.get(machine);
  };

  // The shell: floor, the back wall, the ceiling, a lit line along the back wall at the foot and
  // at shoulder height, and one long lamp down the ceiling.
  const edge = STREET + 0.6;
  const floor = sector(r0, r1, edge, 0.012, base.floor);
  floor.receiveShadow = true;
  all.add(floor);
  all.add(sector(r0, r1, edge, BAY.h, base.ceiling));
  const back = Math.asin(edge / r1);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(r1, r1, BAY.h, 240, 1, true, back, TAU - 2 * back), base.wallIn);
  wall.position.set(0, BAY.h / 2, CZ);
  all.add(wall);
  for (const y of [0.08, 2.6]) arc(all, r1 - 0.03, y, back, TAU - back, base.strip, 0.025);
  const mid = r0 + BAY.d * 0.55;
  const lampEnd = Math.asin(edge / mid);
  arc(all, mid, BAY.h - 0.03, lampEnd + 0.004, TAU - lampEnd - 0.004, base.lamp, 0.09);

  // The face: glass from the lane's wall round to the lane's wall again, solid where a ramp leans
  // on it, open where a door stands; a slim post at each joint and every MULLION metres between.
  const cuts = [
    ...plan.ramps.map((ramp) => ({ kind: 'ramp', mid: norm(ramp.phi), half: (ramp.half + 0.7) / r0 })),
    ...bays.map((bay) => ({ kind: 'door', mid: norm(bay.phi), half: (LEAF + 0.12) / r0 })),
  ].map((cut) => ({ ...cut, lo: cut.mid - cut.half, hi: cut.mid + cut.half })).sort((a, b) => a.lo - b.lo);
  const runs = [];
  let from = ends;
  for (const cut of cuts) {
    if (cut.lo > from) runs.push([from, Math.min(cut.lo, TAU - ends)]);
    from = Math.max(from, cut.hi);
    if (cut.kind === 'ramp') {
      const solid = new THREE.Mesh(new THREE.CylinderGeometry(r0, r0, GLASS_TOP, 8, 1, true, cut.lo, cut.hi - cut.lo), base.wall);
      solid.position.set(0, GLASS_TOP / 2, CZ);
      all.add(solid);
    }
  }
  if (TAU - ends > from) runs.push([from, TAU - ends]);
  // Where one machine's stretch meets the next: halfway round from one door to the next.
  const order = [...bays].sort((a, b) => norm(a.phi) - norm(b.phi));
  const meets = order.length > 1 ? order.map((bay, i) => norm(norm(bay.phi) + norm(norm(order[(i + 1) % order.length].phi) - norm(bay.phi)) / 2)) : [];
  const posts = [];
  for (const [a, b] of runs) {
    const splits = [a, ...meets.filter((m) => m > a && m < b), b].sort((p, q) => p - q);
    for (let i = 0; i < splits.length - 1; i += 1) curvedPane(all, r0, splits[i], splits[i + 1], glassAt((splits[i] + splits[i + 1]) / 2));
    const n = Math.max(1, Math.ceil(((b - a) * r0) / MULLION));
    for (let i = 0; i <= n; i += 1) posts.push(a + ((b - a) * i) / n);
    for (const y of [0.05, GLASS_TOP - 0.05]) arc(all, r0, y, a, b, base.frame, 0.07);
  }
  for (const a of posts) {
    const [x, z] = at(a, r0);
    box(all, 0.1, GLASS_TOP, 0.16, base.frame, x, GLASS_TOP / 2, z, false).rotation.y = a;
  }

  // The doors: one into each bay from the plaza, with its machine's name over it outside, and
  // one at each end from the lane.
  doors = [];
  built = bays.map((bay) => {
    const { accent, name } = look(bay.machine);
    const mats = glassAt(bay.phi);
    const g = new THREE.Group();
    const [x, z] = at(bay.phi, r0);
    g.position.set(x, 0, z);
    g.rotation.y = bay.phi;                          // +z runs in from the glass, +x along it
    all.add(g);
    doors.push({ id: doorId(bay.machine), at: [x, z], leaves: door(g, mats), open: 0 });
    doorSign(g, `${name.toUpperCase()}  ·  CREW BAY`, accent);
    mirrorOf(bay.machine).from = inBay(bay, 0, -MIRROR_OUT);

    // What stands in it, each turned with the gallery's curve where it stands.
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 1024;
    screenCanvas.height = 512;
    const screenTex = new THREE.CanvasTexture(screenCanvas);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    screenTex.anisotropy = 8;
    let screen = null;
    bay.parts.forEach((part, i) => {
      const holder = new THREE.Group();
      const [px, pz] = inBay(bay, part.u, part.v);
      holder.position.set(px, 0, pz);
      holder.rotation.y = bay.phi + part.u / (r0 + part.v);
      all.add(holder);
      if (part.name === 'console') screen = desk(holder, part, mats, screenTex);
      else if (part.name.startsWith('bench')) bench(holder, part, mats);
      else if (part.name.startsWith('rack')) rack(holder, part, mats, 4049 + i * 97 + Math.round(bay.phi * 1000));
      else if (part.name === 'cradle') cradle(holder, part, mats, BAY.h);
    });
    return { bay, name, accent, screen, screenCanvas, screenTex };
  });

  // The ends: the lane's wall where the gallery meets it, glass with a door in its middle.
  for (const side of [-1, 1]) {
    const end = laneDoorOf(plan, side);
    const mats = glassAt(side < 0 ? TAU - ends : ends);
    const g = new THREE.Group();
    g.position.set(end.x, 0, end.z);
    g.rotation.y = end.turn;
    all.add(g);
    doors.push({ id: doorId(null, side), at: [end.x, end.z], leaves: door(g, mats), open: 0 });
    doorSign(g, 'CREW GALLERY', '#8FB8E0');
    // From the door to the face and to the back wall, in the door's own x, which runs against z
    // on the right and with it on the left.
    const k = side > 0 ? -1 : 1;
    for (const r of [r0, r1]) {
      const u = (CZ + Math.sqrt(r * r - end.x * end.x) - end.z) * k;
      const s = Math.sign(u);
      const w = Math.abs(u) - LEAF - 0.12;
      const x = s * (LEAF + 0.12 + w / 2);
      pane(g, w, GLASS_TOP - 0.1, x, GLASS_TOP / 2 + 0.05, 0, mats);
      box(g, 0.14, GLASS_TOP, 0.22, base.frame, u, GLASS_TOP / 2, 0, false);
      for (const y of [0.05, GLASS_TOP - 0.05]) box(g, w, 0.1, 0.22, base.frame, x, y, 0, false);
    }
  }
  drawnFor = null;
  for (const mirror of mirrors.values()) mirror.dirty = true;
  if (!lamp) lamp = new THREE.PointLight('#E4F0FF', 0, 18, 1.2);
  all.add(lamp);
  return all;
}

// The consoles' faces, drawn again when the sessions change.
export function drawBays(state, now = Date.now()) {
  if (!state) return;
  const list = roster(state);
  for (const item of built) {
    if (!item.screen) continue;
    const rows = list.filter((entry) => entry.machine.id === item.bay.machine).map((entry) => ({ name: nameOf(entry.agent), status: entry.status, label: STATE_LABEL[entry.status] ?? '', since: sinceShort(entry.agent, now) }));
    const key = rows.map((row) => `${row.name}:${row.status}:${row.since}`).join('|');
    if (item.drawn === key) continue;
    item.drawn = key;
    paintScreen(item.screenCanvas.getContext('2d'), 1024, 512, item.name, rows, item.accent);
    item.screenTex.needsUpdate = true;
  }
  drawnFor = state;
}

// The session a bay's console opens: the machine's most urgent, as the fleet wall ranks them.
export function bayLead(state, machine) {
  if (!state) return null;
  return roster(state).find((entry) => entry.machine.id === machine)?.agent.key ?? null;
}

// Each console's screen in the world, for the HUD to tell when it is faced: its machine, the
// middle of its face, the way it faces, its right and up directions, and its size.
export function bayConsoles() {
  return built.filter((item) => item.screen).map((item) => {
    item.screen.updateWorldMatrix(true, false);
    const where = item.screen.getWorldPosition(new THREE.Vector3());
    const face = new THREE.Vector3(0, 0, 1).transformDirection(item.screen.matrixWorld);
    const right = new THREE.Vector3(1, 0, 0).transformDirection(item.screen.matrixWorld);
    const up = new THREE.Vector3(0, 1, 0).transformDirection(item.screen.matrixWorld);
    return { machine: item.bay.machine, name: item.name, at: where, face, right, up, w: SCREEN.w, h: SCREEN.h };
  });
}

// Whether the doorway named `id` (bowl.js doorId, as the walk plan marks its floor) has its doors
// open far enough for the feet to go through: the walker steps onto its floor only then.
export function doorOpen(id) {
  const item = doors.find((entry) => entry.id === id);
  return !!item && item.open >= PASS;
}

// Each frame: the doors open for the owner or a droid near them and close behind, the gallery's
// light keeps by the owner, and the reflections are taken a face at a time.
export function tickBays(dt, { owner, crew = [], renderer = null, scene = null, seconds = 0, state = null }) {
  for (const item of doors) {
    const [dx, dz] = item.at;
    const near = (x, z, y = 0) => y < 4.5 && Math.hypot(x - dx, z - dz) < OPEN_NEAR;
    const want = near(owner.x, owner.z, owner.y - 1.7) || crew.some((member) => near(member.x, member.z)) ? 1 : 0;
    item.open += Math.sign(want - item.open) * Math.min(Math.abs(want - item.open), dt / OPEN_TIME);
    const k = item.open * item.open * (3 - 2 * item.open);
    item.leaves.forEach((leaf, i) => {
      const s = i ? 1 : -1;
      leaf.position.x = s * (LEAF / 2 + k * (LEAF + 0.05));
    });
  }
  if (state && state !== drawnFor) drawBays(state);
  if (!gallery) return;
  // The light: over the owner's place along the gallery, kept out of the lane, while the owner
  // is in the gallery or just outside its glass.
  const r = Math.hypot(owner.x, owner.z - CZ);
  const mid = gallery.r0 + BAY.d * 0.55;
  const keep = Math.asin(Math.min(1, (STREET + 2) / mid));
  const held = Math.min(TAU - keep, Math.max(keep, norm(Math.atan2(owner.x, owner.z - CZ))));
  if (lamp) {
    const [lx, lz] = at(held, mid);
    lamp.position.set(lx, BAY.h - 0.7, lz);
    lamp.intensity = r > gallery.r0 - 6 && r < gallery.r1 + 1 && owner.y < 5 ? 7 : 0;
  }
  if (!renderer || !scene || !mirrors.size) return;
  // A reflection is taken one face of its cube a frame, so taking it never holds a frame up: a
  // machine's straight after the gallery is rebuilt, and the nearest every 20 s while the owner
  // is near it. The others keep the last one taken.
  if (!job) {
    let nearest = null;
    let far = Infinity;
    for (const mirror of mirrors.values()) {
      const d = Math.hypot(owner.x - mirror.from[0], owner.z - mirror.from[1]);
      if (d < far) {
        far = d;
        nearest = mirror;
      }
    }
    for (const mirror of mirrors.values()) {
      const due = mirror.dirty ? seconds - mirror.at > 3 : mirror === nearest && far < 40 && seconds - mirror.at > 20;
      if (due) {
        job = { mirror, face: 0 };
        break;
      }
    }
  }
  if (!job) return;
  const { mirror } = job;
  if (job.face === 0) {
    mirror.camera.position.set(mirror.from[0], 2.4, mirror.from[1]);
    mirror.camera.updateMatrixWorld();
    if (mirror.camera.coordinateSystem !== renderer.coordinateSystem) {
      mirror.camera.coordinateSystem = renderer.coordinateSystem;
      mirror.camera.updateCoordinateSystem();
    }
  }
  const hidden = [];
  scene.traverse((child) => {
    if (child.userData.mirror && child.visible) {
      child.visible = false;
      hidden.push(child);
    }
  });
  const before = renderer.getRenderTarget();
  const beforeFace = renderer.getActiveCubeFace();
  const beforeLevel = renderer.getActiveMipmapLevel();
  const xr = renderer.xr.enabled;
  renderer.xr.enabled = false;
  renderer.setRenderTarget(mirror.target, job.face);
  renderer.render(scene, mirror.camera.children[job.face]);
  renderer.setRenderTarget(before, beforeFace, beforeLevel);
  renderer.xr.enabled = xr;
  for (const child of hidden) child.visible = true;
  job.face += 1;
  if (job.face === 6) {
    mirror.at = seconds;
    mirror.dirty = false;
    job = null;
  }
}

// Every door and how far open it is, for checks from outside.
export function bayReport() {
  return doors.map((item) => ({ door: item.at.map((v) => Number(v.toFixed(2))), open: Number(item.open.toFixed(2)) }));
}
