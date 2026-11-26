// The crew bays: a room under the terrace for each machine, where the station's droids keep
// the ships. The owner walks in from the plaza through a sliding door in the glass, with no cut
// and no load: the bay is part of the hall. From inside the glass is clear and the hangar is
// seen through it; from the plaza the same glass is a dark mirror, as one-way glass is, so the
// hall's face stays sleek. That is done with two panes back to back, each drawn from one side
// only: the outer one reflects the hall, the inner one is all but clear.
//
// Inside: a console by the glass that shows the machine's sessions and opens the most urgent
// of them (F, as a ship is boarded), a bench down each side wall, racks of parts along the back,
// and a thruster in a cradle under a hoist, being worked on. Where each thing stands is in
// bowl.js (BAY_PARTS), so the walker and the droids keep off it too.
//
// bowl.js says where the bays are (baysOf); deck.js builds them with the terrace whenever the
// fleet is laid out again, so the module keeps the bays last built, for the doors, the consoles
// and the mirror.
import { THREE, std, basic, box, cyl, canvasTex, text, fitFont } from '../storyboard/rig.js';
import { BAY, BAY_PARTS, CZ, inBay } from './bowl.js';
import { T, FACE } from './deck.js';
import { STATE_LABEL, known, nameOf, roster, sinceShort } from './words.js';

const GLASS_TOP = 5.6;                              // metres: the glass's head; a dark band runs over it to the ceiling
const DOOR_H = 2.9;                                 // the doorway's height
const LEAF = BAY.door / 2;                          // each leaf's width
const OPEN_NEAR = 3.2;                              // metres from the doorway at which it opens for the owner or a droid
const OPEN_TIME = 0.55;                             // seconds for the leaves to slide all the way
const SCREEN = { w: 2.5, h: 1.25, tilt: 0.28 };     // the console's screen: metres, and its lean back from upright

let built = [];                                     // the bays last built: { bay, group, leaves, open, screen }
let drawnFor = null;
let lamp = null;                                    // the one real light, in whichever bay the owner is nearest
const MIRROR_OUT = 9;                               // metres out on the plaza from each bay's glass where its reflection is taken
const mirrors = new Map();                          // per machine: { target, camera, at, dirty }, kept across rebuilds
let job = null;                                     // the reflection being taken: { item, mirror, face }

// The hall as a bay's outer panes reflect it: a cube taken from the plaza in front of the bay
// (see tickBays for when). Black until first taken, which reads as dark glass.
function mirrorOf(machine) {
  if (!mirrors.has(machine)) {
    const target = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
    mirrors.set(machine, { target, camera: new THREE.CubeCamera(0.5, 900, target), at: -Infinity, dirty: true });
  }
  return mirrors.get(machine);
}

// One pane of the glass, `w` x `h`, its middle at (x, y) in the bay's frame: the outer face a
// smoky mirror toward the plaza, the inner face clear glass toward the room.
function pane(parent, w, h, x, y, z, mats) {
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats.mirror);
  outer.rotation.y = Math.PI;                       // faces the plaza (-z)
  outer.position.set(x, y, z - 0.01);
  outer.userData.mirror = true;
  parent.add(outer);
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats.clear);
  inner.position.set(x, y, z + 0.01);
  inner.renderOrder = 2;
  parent.add(inner);
  return [outer, inner];
}

// A rack of shelves with crates on them, along the back wall.
function rack(parent, part, mats, seed) {
  const g = new THREE.Group();
  g.position.set(part.u, 0, part.v);
  parent.add(g);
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

// A bench along a side wall, with tools on it and a board of tools on the wall over it.
function bench(parent, part, mats, side) {
  const g = new THREE.Group();
  g.position.set(part.u, 0, part.v);
  parent.add(g);
  const len = part.hv * 2;
  box(g, part.hu * 2, 0.08, len, mats.top, 0, part.h, 0, false);
  box(g, part.hu * 2 - 0.1, part.h - 0.1, len - 0.2, mats.body, 0, (part.h - 0.1) / 2, 0, false);
  box(g, 0.04, 1.3, len, mats.board, side * (part.hu - 0.02), part.h + 1.1, 0, false);
  for (let k = 0; k < 7; k += 1) {
    const z = -len / 2 + 0.3 + (k * (len - 0.6)) / 6;
    box(g, 0.05, 0.5 - (k % 3) * 0.1, 0.08, k % 2 ? mats.tool : mats.toolWarm, side * (part.hu - 0.07), part.h + 1.05, z, false);
  }
  box(g, 0.35, 0.22, 0.5, mats.case, -side * 0.05, part.h + 0.15, -len / 4, false);
  cyl(g, 0.05, 0.05, 0.4, mats.toolWarm, -side * 0.1, part.h + 0.06, len / 5, 8, false).rotation.x = Math.PI / 2;
  box(g, 0.02, 0.02, len, mats.strip, -side * part.hu, part.h + 0.05, 0, false);
}

// The cradle in the middle: a thruster lying in two saddles on a low plinth, its service panel
// off, under a hoist that runs on a beam across the ceiling.
function cradle(parent, part, mats, h) {
  const g = new THREE.Group();
  g.position.set(part.u, 0, part.v);
  parent.add(g);
  box(g, part.hu * 2, 0.25, part.hv * 2, mats.body, 0, 0.125, 0, false);
  for (const s of [-1, 1]) box(g, 0.2, 0.75, part.hv * 1.6, mats.frame, s * 0.8, 0.6, 0, false);
  const body = new THREE.Group();
  body.position.set(0, 1.15, 0);
  body.rotation.z = Math.PI / 2;                    // lying across the bay
  g.add(body);
  cyl(body, 0.62, 0.62, 2.2, mats.hull, 0, 0, 0, 24, false);
  cyl(body, 0.68, 0.62, 0.18, mats.frame, 0, 1.0, 0, 24, false);
  cyl(body, 0.5, 0.78, 0.7, mats.nozzle, 0, -1.45, 0, 24, false);
  cyl(body, 0.4, 0.4, 0.04, mats.glow, 0, -1.81, 0, 24, false);
  for (const y of [-0.5, 0.2, 0.7]) cyl(body, 0.64, 0.64, 0.05, mats.frame, 0, y, 0, 24, false);
  box(g, 0.9, 0.04, 0.6, mats.hull, 0.2, 0.35, part.hv + 0.25, false).rotation.x = -0.2;   // the panel taken off, leant on the plinth
  box(g, 0.5, 0.36, 0.02, mats.glow, 0.15, 1.2, 0.6, false);                               // the open service bay, lit inside
  // The hoist over it.
  box(parent, 0.18, 0.22, BAY.d - 0.6, mats.frame, part.u, h - 0.4, BAY.d / 2, false);
  box(g, 0.5, 0.35, 0.5, mats.case, 0, h - 0.75, 0, false);
  box(g, 0.02, h - 3.1, 0.02, mats.frame, 0, (h - 0.95 + 2.15) / 2, 0, false);
  box(g, 0.3, 0.12, 0.3, mats.toolWarm, 0, 2.1, 0, false);
}

// The console by the glass: a desk with a sloped top, and the screen standing on its glass-side
// edge, facing into the room, so the owner reads it with the hangar beyond it.
function desk(parent, part, mats, screenTex) {
  const g = new THREE.Group();
  g.position.set(part.u, 0, part.v);
  parent.add(g);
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

// The sign over the door, on the plaza side: the machine's name and what the room is.
function doorSign(name, accent) {
  return canvasTex(1024, 128, (g, w, h) => {
    g.fillStyle = '#0B0E13';
    g.fillRect(0, 0, w, h);
    g.fillStyle = accent;
    g.fillRect(0, h - 6, w, 6);
    const words = `${name.toUpperCase()}  ·  CREW BAY`;
    text(g, words, w / 2, 86, { font: fitFont(g, words, w - 80, 64, FACE, 700, 4), color: T.wallInk, align: 'center', track: '4px' });
  });
}

function materials(shine, accent, machine) {
  const steel = (color, rough = 0.5, metal = 0.55) => {
    const m = std(color, { rough, metal });
    m.envMap = shine;
    m.envMapIntensity = 0.7;
    return m;
  };
  return {
    mirror: new THREE.MeshBasicMaterial({ color: '#8C99A8', envMap: mirrorOf(machine).target.texture, reflectivity: 1 }),
    clear: new THREE.MeshStandardMaterial({ color: '#A8C8E8', roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.07, depthWrite: false, envMap: shine, envMapIntensity: 0.4 }),
    wall: steel('#1F252E', 0.6, 0.45),
    floor: steel('#262D36', 0.45, 0.4),
    ceiling: std('#161A20', { rough: 0.8, metal: 0.3 }),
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
    accent: basic(accent, { fog: false }),
  };
}

// Builds every bay in `bays` (bowl.js baysOf), each in its machine's colour from `wedges`, and
// keeps them for the doors, consoles and mirror. Returns one group to add to the scene.
export function buildBays(bays, wedges, { shine = null } = {}) {
  const all = new THREE.Group();
  built = bays.map((bay) => {
    const wedge = wedges.find((item) => item.machine === bay.machine);
    const accent = wedge?.lit ? wedge.accent : '#8FB8E0';
    const name = wedge?.name ?? bay.machine;
    const mats = materials(shine, accent, bay.machine);
    const g = new THREE.Group();
    const [x, z] = inBay(bay, 0, 0);
    g.position.set(x, 0, z);
    g.rotation.y = bay.phi;                          // +z runs in from the glass, +x across it
    all.add(g);
    const { w, d, h } = bay;

    // The shell: floor, walls and ceiling, with a lit line along each wall at the foot and at
    // shoulder height, and lamps let into the ceiling.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.012, d / 2);
    floor.receiveShadow = true;
    g.add(floor);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats.wall);
    back.rotation.y = Math.PI;
    back.position.set(0, h / 2, d);
    g.add(back);
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(d, h), mats.wall);
      side.rotation.y = -s * Math.PI / 2;
      side.position.set(s * w / 2, h / 2, d / 2);
      g.add(side);
      for (const y of [0.08, 2.6]) box(g, 0.03, 0.04, d - 0.2, mats.strip, s * (w / 2 - 0.02), y, d / 2, false);
    }
    for (const y of [0.08, 2.6]) box(g, w - 0.2, 0.04, 0.03, mats.strip, 0, y, d - 0.02, false);
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.ceiling);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, h, d / 2);
    g.add(ceiling);
    for (const u of [-3.6, 0, 3.6]) for (const v of [2.2, 5.6]) box(g, 2.4, 0.03, 0.35, mats.lamp, u, h - 0.02, v, false);

    // The glass: a fixed pane either side of the doorway, a pane over it, the leaves in it, and a
    // dark frame round them; the sign over it on the plaza side.
    for (const s of [-1, 1]) pane(g, w / 2 - LEAF - 0.1, GLASS_TOP - 0.1, s * (w / 4 + (LEAF + 0.1) / 2), GLASS_TOP / 2 + 0.05, 0, mats);
    pane(g, BAY.door, GLASS_TOP - DOOR_H - 0.1, 0, (GLASS_TOP + DOOR_H) / 2, 0, mats);
    const leaves = [-1, 1].map((s) => {
      const leaf = new THREE.Group();
      leaf.position.set(s * LEAF / 2, 0, 0.17);
      g.add(leaf);
      pane(leaf, LEAF - 0.04, DOOR_H - 0.04, 0, DOOR_H / 2, 0, mats);
      box(leaf, 0.04, DOOR_H - 0.1, 0.05, mats.accent, -s * (LEAF / 2 - 0.03), DOOR_H / 2, -0.03, false);
      return leaf;
    });
    for (const u of [-w / 2, -LEAF - 0.05, LEAF + 0.05, w / 2]) box(g, 0.14, GLASS_TOP, 0.22, mats.frame, u, GLASS_TOP / 2, 0, false);
    box(g, w + 0.3, 0.14, 0.22, mats.frame, 0, 0.05, 0, false);
    box(g, BAY.door + 0.3, 0.1, 0.24, mats.frame, 0, DOOR_H, 0, false);
    box(g, w + 0.3, h - GLASS_TOP + 0.4, 0.3, mats.frame, 0, (h + GLASS_TOP + 0.4) / 2, 0, false);
    // The jambs where the terrace's curved face meets the flat glass.
    for (const s of [-1, 1]) box(g, 0.9, h + 0.35, 1.1, mats.frame, s * (w / 2 + 0.45), (h + 0.35) / 2, -0.25, false);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.6), new THREE.MeshBasicMaterial({ map: doorSign(name, accent), toneMapped: false }));
    sign.rotation.y = Math.PI;
    sign.position.set(0, GLASS_TOP + 0.45, -0.17);
    g.add(sign);
    box(g, BAY.door, 0.05, 0.05, mats.accent, 0, DOOR_H + 0.1, -0.13, false);

    // What stands in it.
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 1024;
    screenCanvas.height = 512;
    const screenTex = new THREE.CanvasTexture(screenCanvas);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    screenTex.anisotropy = 8;
    let screen = null;
    BAY_PARTS.forEach((part, i) => {
      if (part.name === 'console') screen = desk(g, part, mats, screenTex);
      else if (part.name.startsWith('bench')) bench(g, part, mats, part.u < 0 ? -1 : 1);
      else if (part.name.startsWith('rack')) rack(g, part, mats, 4049 + i * 97 + Math.round(bay.phi * 1000));
      else if (part.name === 'cradle') cradle(g, part, mats, h);
    });
    return { bay, name, accent, group: g, leaves, open: 0, screen, screenCanvas, screenTex };
  });
  drawnFor = null;
  for (const item of built) mirrorOf(item.bay.machine).dirty = true;
  if (!lamp) {
    lamp = new THREE.PointLight('#E4F0FF', 0, 16, 1.2);
  }
  all.add(lamp);
  return all;
}

// The consoles' faces, drawn again when the sessions change.
export function drawBays(state, now = Date.now()) {
  if (!state) return;
  const list = roster(state);
  for (const item of built) {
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
    const at = item.screen.getWorldPosition(new THREE.Vector3());
    const face = new THREE.Vector3(0, 0, 1).transformDirection(item.screen.matrixWorld);
    const right = new THREE.Vector3(1, 0, 0).transformDirection(item.screen.matrixWorld);
    const up = new THREE.Vector3(0, 1, 0).transformDirection(item.screen.matrixWorld);
    return { machine: item.bay.machine, name: item.name, at, face, right, up, w: SCREEN.w, h: SCREEN.h };
  });
}

// Each frame: the doors open for the owner or a droid near them and close behind, the light goes
// to the bay the owner is nearest, and the bays' reflections are taken a face at a time.
export function tickBays(dt, { owner, crew = [], renderer = null, scene = null, seconds = 0, state = null }) {
  for (const item of built) {
    const [dx, dz] = inBay(item.bay, 0, 0);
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
  // The light goes to the bay whose doorway is nearest the owner, while the owner is near it.
  let nearest = null;
  let far = Infinity;
  for (const item of built) {
    const [x, z] = inBay(item.bay, 0, item.bay.d / 2);
    const d = Math.hypot(owner.x - x, owner.z - z);
    if (d < far) {
      far = d;
      nearest = item;
    }
  }
  if (lamp && nearest) {
    const [x, z] = inBay(nearest.bay, 0, nearest.bay.d / 2);
    lamp.position.set(x, nearest.bay.h - 0.6, z);
    lamp.intensity = far < 22 ? 9 : 0;
  }
  if (!renderer || !scene || !built.length) return;
  // A reflection is taken one face of its cube a frame, so taking it never holds a frame up:
  // a bay's straight after it is rebuilt, and the nearest bay's every 20 s while the owner is
  // near it. The others keep the last one taken.
  if (!job) {
    for (const item of built) {
      const mirror = mirrorOf(item.bay.machine);
      const due = mirror.dirty ? seconds - mirror.at > 3 : item === nearest && far < 40 && seconds - mirror.at > 20;
      if (due) {
        job = { item, mirror, face: 0 };
        break;
      }
    }
  }
  if (!job) return;
  if (!built.includes(job.item)) {
    job = null;
    return;
  }
  const { mirror } = job;
  if (job.face === 0) {
    const [mx, mz] = inBay(job.item.bay, 0, -MIRROR_OUT);
    mirror.camera.position.set(mx, 2.4, mz);
    mirror.camera.updateMatrixWorld();
    if (mirror.camera.coordinateSystem !== renderer.coordinateSystem) {
      mirror.camera.coordinateSystem = renderer.coordinateSystem;
      mirror.camera.updateCoordinateSystem();
    }
  }
  const hidden = [];
  for (const item of built) item.group.traverse((child) => {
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

// Where the doorway of each bay is, and which way its room lies, for checks from outside.
export function bayReport() {
  return built.map((item) => ({ machine: item.bay.machine, phi: Number(item.bay.phi.toFixed(3)), door: inBay(item.bay, 0, 0).map((v) => Number(v.toFixed(2))), open: Number(item.open.toFixed(2)) }));
}
