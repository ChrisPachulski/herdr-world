// The Ranger's cockpit: the window band, the main panel under the glare shield, the overhead with
// its power bank, the centre pedestal with the docking panel and the hand controllers, the side
// consoles and the two front seats, Cooper's the helm (area cockpit, zone cabin).
//
// It is the film's cramped, analog flight deck, shuttle-like: two seats side by side under the
// small angular windows, a grey panel sloped back toward them with an attitude screen between
// round ALT and RATE gauges in front of each pilot, two rows of toggles under each, the caution
// and warning matrix and the hull camera's screen in the middle, the COMM panel and the green
// sessions CRT on the co-pilot's side, and the far left at the commander's knee kept plain. On
// the sloping roof just behind the windows is the overhead: circuit breakers either side and the
// power bank of 3 x 8 toggles that Cooper throws in the storm ("Power down! Power down! We have
// to ride it out!"). On the pedestal between the seats are the keyboard, the docking panel with
// the striped DETACH guard ("Cooper chuckles as he throws a final switch: Detach") and the
// AUTO-DOCK button, and the two hand controllers, the manual docking controls.
//
// Everything is in the hull's own coordinates (plan.js): the cabin floor at y = 1.8, the nose
// toward +z, port (the pilot's left) toward +x. What never moves is gathered by material into one
// mesh each once it is built, so the cockpit draws in a few dozen calls.
import { THREE, std, basic, box, cyl, sign, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { COCKPIT, SEATS, HELM, STATUS, FLOOR, seatBlocks } from './plan.js';
import { mats, shell, windows, crewSeat, toggle, onBand, bar, surf, drawOverhead, stencil, plateOn, PAL, FACE, SHELL } from './kit.js';
import { roll, shine, SECONDS } from './burn.js';

const TAU = Math.PI * 2;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
// A fixed scatter: the same number every time for the same i.
const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

///////////////
// The floor plan
///////////////

// The cockpit as plan.js gives it, with each front seat blocked round a gap where its seated
// eye is, so the eye is over the floor though the feet cannot walk into the seat, and each
// footwell blocked where the pedals and the panel's knee well are.
export const AREAS = [
  {
    ...COCKPIT,
    blocks: [
      ...seatBlocks(SEATS.cooper.at),
      ...seatBlocks(SEATS.brand.at),
      ...COCKPIT.blocks.slice(2),                                           // the pedestal and the side consoles
      { kind: 'rect', at: [SEATS.cooper.at[0], 9.68], half: [0.32, 0.32] }, // the footwells
      { kind: 'rect', at: [SEATS.brand.at[0], 9.68], half: [0.32, 0.32] },
    ],
  },
];
export const DOORWAYS = [];

///////////////
// Measurements
///////////////

// The main panel: its middle, how far it leans back, its size. A point on it is given as x in
// the room (the pilot's left is +x) and v, metres up the panel from its middle.
const PANEL = { at: [0, 2.77, 10.1], tilt: 0.87, w: 2.9, h: 0.86, ppm: 600 };
const PILOTS = [0.575, -0.46];                      // the middle of each pilot's block on the panel; the co-pilot's clears the CRT
const ATT = { v: 0.2, w: 0.28, h: 0.24 };           // each pilot's primary flight display
const GAUGE = { dx: 0.255, w: 0.13, h: 0.22 };      // and the ALT tape display to his left of it, RATE to his right
const ROWS = [-0.05, -0.19];                        // the two rows of six toggles under each
const PITCH = 0.075;                                // and the gap between toggles
const MATRIX = { x: 0.0575, top: 0.37, col: 0.1, row: 0.062, cell: [0.094, 0.054] };
const CAMERA = { x: 0.0575, v: -0.075, w: 0.3, h: 0.2 };
const COMM = { knob: [-1.02, -0.14], ptt: [-1.27, -0.14], msg: [-1.02, -0.025], tx: [-1.27, -0.025] };
// The sessions CRT at STATUS, turned toward the helm.
const CRT = { w: 0.28, h: 0.21, toward: [0.2, 3.35, 9.0] };

// The overhead on the sloping roof behind the windows; the power bank in its middle.
const OVER = { at: [0, 3.86, 9.975], tilt: -1.198, w: 2.4, h: 0.9, ppm: 360 };
const BANK = { cols: 8, gap: 0.095, rows: [0.17, -0.05, -0.27], lamp: 0.062 };
const BUSES = [['MAIN A', 0, 1], ['MAIN B', 2, 3], ['ESS 1', 4, 4], ['ESS 2', 5, 5], ['CNTL', 6, 7]];
// A bat's two throws, the ripple's beat from one toggle to the next, and each snap.
const THROW = { up: -0.38, down: 0.38, step: 0.04, snap: 0.06 };
const TEST = 1.0;                                   // the lamp test's length, s
const WARM = 1.2;                                   // the screens warming up, s

// The pedestal between the front seats, its top and the docking panel on it.
const PED = { half: 0.22, top: 2.46, aft: 9.12, fore: 10.0 };
const DOCK = { at: [0, PED.top + 0.002, 9.53], w: 0.42, h: 0.2 };
const DETACH = [0.11, 9.525];                       // the guarded DETACH toggle, x and z
const AUTO = [-0.09, 9.525];                        // the AUTO-DOCK button
const CLAMPS = [0.0, 9.6];                          // the CLAMPS lamp
// The docking screen at the pedestal's fore end, leaning back to the pilots.
const SCREEN_FACE = { at: [0, 2.545, 9.632], tilt: 0.467, w: 0.2, h: 0.12 };

// The commander's flight display at the far left, his switch row and keypad under it.
const NAV = { x: 1.205, v: 0.2, w: 0.36, h: 0.24 };
const CMDR = { v: -0.1, pitch: 0.075, keys: -0.25 };
// The manual docking controls: a pistol grip either side of the pedestal's fore end, the
// commander's rotation hand controller and the co-pilot's translation.
const GRIP = { x: 0.575, y: 2.75, z: 9.62 };

// Lights: the warm dome lamp over the pedestal and the cool light through the windows, set back
// and up from the glare shield so it washes the panel and the seats.
const DOME = { at: [0, 4.05, 9.2], color: '#FFF0DC', power: 1.0, reach: 5 };
const WINDOW = { at: [0, 3.62, 9.85], color: '#D6E4F4', rest: 0.5, flying: 1.05, reach: 5.5 };

// Colours of what lights and changes.
const LAMP = { green: PAL.green, amber: PAL.amber, red: PAL.red, white: PAL.white, dark: '#1A1D1F' };
const WHITE = new THREE.Color('#FFFFFF');
const STANDBY = new THREE.Color('#1A2633');         // a screen's faint glow with the bus down
const WARMING = new THREE.Color('#6F9CC8');         // and the dim blue it warms up from
// The flat-panel displays' colours: white and cyan line work on black, amber for what matters.
const MFD = { back: '#04070B', ink: '#DCEBFA', cyan: '#62C8F2', amber: '#FFB627', dim: '#4C6378' };

// The caution and warning matrix: its cells, the warnings in the top row; the live ones and
// their colours.
const CELLS = ['O2 PRESS', 'H2 PRESS', 'FUEL CELL', 'CABIN ATM', 'MAIN BUS', 'AC VOLT', 'RCS JET', 'OMS TVC', 'APU TEMP', 'HYD PRESS', 'LEFT RHC', 'RIGHT RHC', 'DOCK', 'GPC', 'BACKUP'];
const LIVE = { 1: '#FFFFFF', 5: '#FFB627', 9: '#FFFFFF', 12: '#7CCBFF' };

// The sessions on the CRT.
const RANK = { blocked: 0, done: 1, unknown: 2, working: 3, idle: 4 };
const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNSURE', working: 'WORKING', idle: 'STANDING BY' };
const EMPTY = ['No space yet:', 'press Shift N'];
const ranked = (sessions) => [...(sessions ?? [])].sort((a, b) => (RANK[a.status] ?? 2) - (RANK[b.status] ?? 2));
const sessionKey = (drive) => JSON.stringify([!!drive.empty, (drive.sessions ?? []).map((entry) => [entry.key, entry.name, entry.status, entry.ctx ?? null])]);

// Whether the main bus is down, for the power bank's label, which is asked for with no arguments.
const POWER = { down: false };

///////////////
// Pieces
///////////////

// A group placed and turned as a panel is: its x along the panel (the room's -x, as the panel
// faces the pilots), its y up the panel and its z out of it.
function mount(parent, { at, tilt }) {
  const group = new THREE.Group();
  group.position.set(...at);
  group.rotation.set(tilt, Math.PI, 0);
  parent.add(group);
  return group;
}

// A point on a mounted panel, from x in the room and v up the panel.
const on = (x, v, z = 0) => [-x, v, z];

// A face of w by h metres with its own material, its middle at (x, y, z) of `parent`.
function face(parent, w, h, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A material drawn on a canvas, lit by itself.
function painted(w, h, ppm, draw, o = {}) {
  const map = canvasTex(Math.max(2, Math.round(w * ppm)), Math.max(2, Math.round(h * ppm)), draw);
  return new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false, transparent: !!o.transparent, depthWrite: !o.transparent, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending });
}

// A display drawn on a canvas of its own, painted again only when what it shows changes.
function display(parent, w, h, ppm, x, y, z) {
  const texture = canvasTex(Math.round(w * ppm), Math.round(h * ppm), () => {});
  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false });
  return { screen: face(parent, w, h, material, x, y, z), texture, material, shown: '' };
}
function repaint(item, key, paint, view) {
  if (item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

// An unseen box a control is pointed at by.
const UNSEEN = new THREE.MeshBasicMaterial({ visible: false });
function reach(parent, name, w, h, d, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), UNSEEN);
  mesh.position.set(x, y, z);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

// Everything under `from`, gathered by material into one mesh each and put in `into`.
function bake(from, into) {
  into.updateMatrixWorld(true);
  from.updateMatrixWorld(true);
  const back = new THREE.Matrix4().copy(into.matrixWorld).invert();
  const lots = new Map();
  from.traverse((child) => {
    if (!child.isMesh) return;
    const geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, child.matrixWorld));
    if (!lots.has(child.material)) lots.set(child.material, []);
    lots.get(child.material).push(geometry);
  });
  from.removeFromParent();
  for (const [material, list] of lots) into.add(new THREE.Mesh(joined(list), material));
}
function joined(list) {
  const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  let at = 0;
  for (const g of list) {
    position.set(g.attributes.position.array, at * 3);
    normal.set(g.attributes.normal.array, at * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, at * 2);
    at += g.attributes.position.count;
    g.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

///////////////
// Painting the panels
///////////////

// A panel's plate: its tone, a lit top edge and a dark bottom edge, a screw in each corner.
function plate(pen, x0, y0, x1, y1, tone) {
  const [l, t, r, b] = [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];
  pen.fillStyle = tone;
  pen.fillRect(l, t, r - l, b - t);
  pen.fillStyle = 'rgba(255, 255, 255, 0.12)';
  pen.fillRect(l, t, r - l, 2);
  pen.fillStyle = 'rgba(0, 0, 0, 0.35)';
  pen.fillRect(l, b - 3, r - l, 3);
  pen.strokeStyle = PAL.edge;
  pen.lineWidth = 3;
  pen.strokeRect(l, t, r - l, b - t);
  pen.fillStyle = '#5A5F66';
  for (const [x, y] of [[l + 7, t + 7], [r - 7, t + 7], [l + 7, b - 7], [r - 7, b - 7]]) {
    pen.beginPath();
    pen.arc(x, y, 3, 0, TAU);
    pen.fill();
  }
}

// A round socket: a dark ring with a lighter rim.
function socket(pen, x, y, r, tone = '#16181B') {
  pen.fillStyle = tone;
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = 'rgba(210, 214, 218, 0.55)';
  pen.lineWidth = Math.max(1, r * 0.15);
  pen.stroke();
}

// A flat-panel display's bezel: a dark frame round the glass with a row of soft keys under it
// and a column down each side.
function bezel(pen, x, y, w, h, key) {
  pen.fillStyle = '#16181B';
  pen.fillRect(x, y, w, h);
  pen.fillStyle = 'rgba(255, 255, 255, 0.1)';
  pen.fillRect(x, y, w, Math.max(2, key * 0.25));
  pen.strokeStyle = '#2C3035';
  pen.lineWidth = 2;
  pen.strokeRect(x, y, w, h);
  pen.fillStyle = '#3A3E44';
  const count = Math.max(3, Math.round(w / (key * 3)));
  for (let i = 0; i < count; i += 1) pen.fillRect(x + (w * (i + 0.5)) / count - key * 0.6, y + h - key * 0.85, key * 1.2, key * 0.55);
}

// The main panel, as the commander sees it: the pilot's left is the canvas's left.
function drawMain(pen, cw, ch) {
  const X = (x) => (0.5 - x / PANEL.w) * cw;
  const V = (v) => (0.5 - v / PANEL.h) * ch;
  const M = (m) => (m * cw) / PANEL.w;
  const label = (words, x, v, size = 0.018, color = PAL.ink, wide = Infinity) => stencil(pen, words, X(x), V(v), M(size), color, 'center', M(wide));
  pen.fillStyle = '#5F646B';
  pen.fillRect(0, 0, cw, ch);
  const blocks = [[1.435, 0.975], [0.965, 0.245], [0.235, -0.12], [-0.13, -0.8], [-0.81, -1.435]];
  for (const [x0, x1] of blocks) plate(pen, X(x0), V(0.415), X(x1), V(-0.415), PAL.console);

  // The far left, at the commander's knee: his flight display's bezel with its soft keys, the
  // panel lighting switches under it and the data keypad, the ship's name.
  bezel(pen, X(NAV.x + NAV.w / 2 + 0.018), V(NAV.v + NAV.h / 2 + 0.018), M(NAV.w + 0.036), M(NAV.h + 0.036), M(0.012));
  label('NAV  /  ORBIT', NAV.x, NAV.v + NAV.h / 2 + 0.034, 0.014);
  ['FLOOD', 'PANEL', 'DOME', 'STROBE', 'NAV'].forEach((words, i) => {
    const x = NAV.x + 2 * CMDR.pitch - i * CMDR.pitch;
    label(words, x, CMDR.v + 0.038, 0.012, PAL.ink, CMDR.pitch * 0.95);
    socket(pen, X(x), V(CMDR.v), M(0.014));
  });
  pen.strokeStyle = 'rgba(30, 33, 37, 0.7)';
  pen.lineWidth = 2;
  pen.strokeRect(X(NAV.x + 2.5 * CMDR.pitch), V(CMDR.v + 0.06), M(5 * CMDR.pitch), M(0.105));
  label('DATA', NAV.x + 0.17, CMDR.keys + 0.055, 0.012);
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < 7; c += 1) {
      const [x, v] = [NAV.x + 0.15 - c * 0.05, CMDR.keys + 0.01 - r * 0.05];
      pen.fillStyle = '#2B2F34';
      pen.fillRect(X(x + 0.019), V(v + 0.019), M(0.038), M(0.038));
      pen.fillStyle = 'rgba(255, 255, 255, 0.18)';
      pen.fillRect(X(x + 0.019), V(v + 0.019), M(0.038), M(0.006));
      stencil(pen, '1234567890+-CE'[r * 7 + c], X(x), V(v), M(0.016), '#D8D8D0');
    }
  }
  pen.fillStyle = '#2E3237';
  pen.fillRect(X(1.32), V(-0.345), X(1.09) - X(1.32), V(-0.39) - V(-0.345));
  label('RANGER', 1.205, -0.3675, 0.016, '#DADAD2', 0.2);

  // Each pilot: the primary flight display between the ALT and RATE tape displays, each in its
  // bezel with soft keys, and two rows of toggles under them.
  const names = [
    [['RCS', 'OMS', 'APU', 'HYD', 'FCS', 'NAV'], ['BUS A', 'BUS B', 'ESS', 'PYRO', 'GPC', 'MDM']],
    [['CAB P', 'O2', 'N2', 'H2O', 'FAN', 'HTR'], ['S-BAND', 'UHF', 'KU', 'TLM', 'REC', 'CAM']],
  ];
  PILOTS.forEach((c, k) => {
    bezel(pen, X(c + ATT.w / 2 + 0.016), V(ATT.v + ATT.h / 2 + 0.016), M(ATT.w + 0.032), M(ATT.h + 0.032), M(0.011));
    label('PFD', c, ATT.v + ATT.h / 2 + 0.03, 0.014);
    for (const [dx, words] of [[GAUGE.dx, 'ALT'], [-GAUGE.dx, 'RATE']]) {
      bezel(pen, X(c + dx + GAUGE.w / 2 + 0.012), V(ATT.v + GAUGE.h / 2 + 0.012), M(GAUGE.w + 0.024), M(GAUGE.h + 0.024), M(0.008));
      label(words, c + dx, ATT.v + GAUGE.h / 2 + 0.028, 0.013);
    }
    ROWS.forEach((v, row) => {
      pen.strokeStyle = 'rgba(30, 33, 37, 0.7)';
      pen.lineWidth = 2;
      pen.strokeRect(X(c + 3 * PITCH), V(v + 0.06), M(6 * PITCH), M(0.105));
      names[k][row].forEach((words, i) => {
        const x = c + (2.5 - i) * PITCH;
        label(words, x, v + 0.038, 0.0135, PAL.ink, PITCH * 0.95);
        socket(pen, X(x), V(v), M(0.014));
      });
    });
    // A readout under each block: the commander's event timer, the co-pilot's mission clock.
    const [x, words, digits] = k ? [c + 0.05, 'MET', '012:04:31'] : [c - 0.12, 'EVENT', '00:00'];
    pen.fillStyle = '#140C04';
    pen.fillRect(X(x + 0.1), V(-0.3), M(0.2), M(0.06));
    const font = fitFont(pen, digits, M(0.18), Math.round(M(0.04)), '"Courier New", monospace', 600);
    text(pen, digits, X(x - 0.09), V(-0.33), { font, color: '#C98A2A', align: 'right', base: 'middle' });
    label(words, x, -0.365, 0.013);
  });

  // The middle: the caution and warning matrix, and the hull camera's screen under it.
  label('CAUTION / WARNING', MATRIX.x, MATRIX.top + 0.04, 0.013);
  CELLS.forEach((words, i) => {
    const [x, v] = cellAt(i);
    pen.fillStyle = '#1C1A16';
    pen.fillRect(X(x + MATRIX.cell[0] / 2), V(v + MATRIX.cell[1] / 2), M(MATRIX.cell[0]), M(MATRIX.cell[1]));
    stencil(pen, words, X(x), V(v), M(0.0125), i < 3 ? '#6E3A32' : '#6E6150');
  });
  pen.fillStyle = '#0D0F11';
  pen.fillRect(X(CAMERA.x + CAMERA.w / 2 + 0.015), V(CAMERA.v + CAMERA.h / 2 + 0.015), M(CAMERA.w + 0.03), M(CAMERA.h + 0.03));
  label('HULL CAM  PORT FWD', CAMERA.x, CAMERA.v - CAMERA.h / 2 - 0.03, 0.013);
  ['SEP', 'ARM', 'FIRE', 'SAFE'].forEach((words, i) => label(words, CAMERA.x + 0.11 - i * 0.075, -0.3, 0.013, '#BFC2C6'));

  // The far right: the COMM panel round the CRT's mount.
  pen.fillStyle = '#2B2F34';
  pen.fillRect(X(-0.8), V(0.27), M(0.3), M(0.25));
  label('COMM', -1.27, 0.37, 0.022);
  for (const [v, words] of [[0.255, 'UHF'], [0.115, 'S-BAND']]) {
    socket(pen, X(-1.27), V(v), M(0.034), '#25282C');
    label(words, -1.27, v - 0.055, 0.0135);
  }
  const [kx, kv] = COMM.knob;
  ['ICOM', 'UHF', 'S-BAND', 'KU'].forEach((words, i) => {
    const a = -Math.PI * 0.75 + i * (Math.PI / 6);
    const [x, y] = [X(kx) + Math.cos(a) * M(0.058), V(kv) + Math.sin(a) * M(0.058)];
    stencil(pen, words, x, y, M(0.011), '#D8D8D0');
  });
  socket(pen, X(kx), V(kv), M(0.036), '#202326');
  label('SEL', kx, kv - 0.062, 0.0135);
  const [px, pv] = COMM.ptt;
  pen.fillStyle = '#111315';
  pen.fillRect(X(px + 0.045), V(pv + 0.03), M(0.09), M(0.06));
  label('PTT', px, pv - 0.062, 0.0135);
  label('MSG', COMM.msg[0] - 0.06, COMM.msg[1], 0.0135);
  label('TX', COMM.tx[0] - 0.05, COMM.tx[1], 0.0135);
  for (const [x, v] of [COMM.msg, COMM.tx]) {
    pen.fillStyle = '#0E1012';
    pen.fillRect(X(x + 0.022), V(v + 0.015), M(0.044), M(0.03));
  }
  ['ICOM', 'A/G', 'UHF'].forEach((words, i) => {
    const x = -0.95 - i * 0.2;
    socket(pen, X(x), V(-0.3), M(0.026), '#25282C');
    label(words, x, -0.36, 0.0125);
  });
  label('VOL', -1.43 + 0.05, -0.3, 0.012, '#BFC2C6');
}

// The middle of matrix cell i, x and v.
function cellAt(i) {
  const [col, row] = [i % 3, Math.floor(i / 3)];
  return [MATRIX.x + (1 - col) * MATRIX.col, MATRIX.top - row * MATRIX.row];
}

// The matrix lit: every cell for the lamp test, or only the live ones.
function drawCells(all) {
  const box = { x: MATRIX.x, v: MATRIX.top - 2 * MATRIX.row, w: 3 * MATRIX.col + 0.004, h: 5 * MATRIX.row + 0.004 };
  return {
    box,
    draw(pen, cw, ch) {
      pen.clearRect(0, 0, cw, ch);
      const M = (m) => (m * cw) / box.w;
      CELLS.forEach((words, i) => {
        const tone = LIVE[i] ?? (all ? (i < 3 ? LAMP.red : LAMP.amber) : null);
        if (!tone) return;
        const [x, v] = cellAt(i);
        const [cx, cy] = [cw / 2 - M(x - box.x), ch / 2 - M(v - box.v)];
        const [w, h] = [M(MATRIX.cell[0]), M(MATRIX.cell[1])];
        pen.fillStyle = tone;
        pen.fillRect(cx - w / 2, cy - h / 2, w, h);
        pen.fillStyle = 'rgba(255, 255, 255, 0.35)';
        pen.fillRect(cx - w / 2, cy - h / 2, w, h * 0.2);
        stencil(pen, words, cx, cy, M(0.0125), '#1A1408');
      });
    },
  };
}

// The primary flight display's fixed face, white and cyan line work on black: the roll scale
// and its pointer, the aircraft symbol, the speed and altitude boxes, the heading tape.
function drawAtt(pen, w, h) {
  pen.fillStyle = MFD.back;
  pen.fillRect(0, 0, w, h);
  const ink = MFD.ink;
  pen.strokeStyle = ink;
  pen.lineWidth = 2;
  pen.beginPath();
  pen.arc(w / 2, h * 0.5, h * 0.4, Math.PI * 1.17, Math.PI * 1.83);
  pen.stroke();
  for (let i = -3; i <= 3; i += 1) {
    const a = Math.PI * 1.5 + i * (Math.PI / 18);
    const r = i % 3 ? 0.36 : 0.33;
    pen.beginPath();
    pen.moveTo(w / 2 + Math.cos(a) * h * 0.4, h * 0.5 + Math.sin(a) * h * 0.4);
    pen.lineTo(w / 2 + Math.cos(a) * h * r, h * 0.5 + Math.sin(a) * h * r);
    pen.stroke();
  }
  pen.fillStyle = MFD.amber;
  pen.beginPath();
  pen.moveTo(w / 2, h * 0.14);
  pen.lineTo(w / 2 - h * 0.025, h * 0.08);
  pen.lineTo(w / 2 + h * 0.025, h * 0.08);
  pen.fill();
  pen.strokeStyle = MFD.amber;
  pen.lineWidth = Math.max(3, h * 0.022);
  pen.beginPath();
  pen.moveTo(w / 2 - h * 0.2, h / 2);
  pen.lineTo(w / 2 - h * 0.07, h / 2);
  pen.lineTo(w / 2, h / 2 + h * 0.06);
  pen.lineTo(w / 2 + h * 0.07, h / 2);
  pen.lineTo(w / 2 + h * 0.2, h / 2);
  pen.stroke();
  const font = `600 ${Math.round(h * 0.06)}px ${FACE}`;
  for (const [x, words, value] of [[0.03, 'VEL', '0.00'], [0.81, 'ALT', '0.00']]) {
    pen.strokeStyle = MFD.cyan;
    pen.lineWidth = 2;
    pen.strokeRect(w * x, h * 0.42, w * 0.16, h * 0.14);
    text(pen, words, w * (x + 0.08), h * 0.37, { font, color: MFD.cyan, align: 'center', base: 'middle' });
    text(pen, value, w * (x + 0.08), h * 0.49, { font, color: ink, align: 'center', base: 'middle' });
  }
  pen.fillStyle = 'rgba(98, 200, 242, 0.12)';
  pen.fillRect(w * 0.2, h * 0.86, w * 0.6, h * 0.11);
  pen.strokeStyle = MFD.cyan;
  pen.lineWidth = 1.5;
  for (let i = 0; i <= 12; i += 1) {
    const x = w * (0.22 + i * 0.047);
    pen.beginPath();
    pen.moveTo(x, h * 0.86);
    pen.lineTo(x, h * (i % 3 ? 0.89 : 0.91));
    pen.stroke();
  }
  text(pen, 'HDG 274', w / 2, h * 0.94, { font, color: ink, align: 'center', base: 'middle' });
  text(pen, 'ATT REF  LVLH', w * 0.04, h * 0.06, { font, color: MFD.dim, base: 'middle' });
}

// The horizon that turns behind the aircraft symbol: the sky blue over the ground, the pitch
// ladder, inside a circle so it never leaves the display as it rolls.
function drawTape(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.save();
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.48, 0, TAU);
  pen.clip();
  pen.fillStyle = 'rgba(36, 104, 186, 0.62)';
  pen.fillRect(0, 0, w, h / 2);
  pen.fillStyle = 'rgba(92, 64, 36, 0.62)';
  pen.fillRect(0, h / 2, w, h / 2);
  pen.strokeStyle = MFD.ink;
  pen.lineWidth = Math.max(2, h * 0.014);
  pen.beginPath();
  pen.moveTo(0, h / 2);
  pen.lineTo(w, h / 2);
  pen.stroke();
  pen.lineWidth = Math.max(1.5, h * 0.008);
  for (const step of [-2, -1, 1, 2]) {
    const y = h / 2 - step * h * 0.17;
    const half = w * (step % 2 ? 0.1 : 0.16);
    pen.setLineDash?.(step < 0 ? [6, 4] : []);
    pen.beginPath();
    pen.moveTo(w / 2 - half, y);
    pen.lineTo(w / 2 + half, y);
    pen.stroke();
    text(pen, `${Math.abs(step) * 10}`, w / 2 + half + w * 0.03, y, { font: `600 ${Math.round(h * 0.06)}px ${FACE}`, color: MFD.ink, base: 'middle' });
  }
  pen.setLineDash?.([]);
  pen.restore();
}

// A tape display's fixed face: its scale up the middle, numbered, the name of what it reads.
function drawScale(numbers) {
  return (pen, w, h) => {
    pen.fillStyle = MFD.back;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = MFD.cyan;
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(w * 0.42, h * 0.08);
    pen.lineTo(w * 0.42, h * 0.92);
    pen.stroke();
    for (let i = 0; i <= 20; i += 1) {
      const y = h * (0.9 - i * 0.04);
      pen.beginPath();
      pen.moveTo(w * 0.42, y);
      pen.lineTo(w * (i % 5 ? 0.5 : 0.56), y);
      pen.stroke();
    }
    numbers.forEach((words, i) => text(pen, words, w * 0.36, h * (0.9 - i * 0.2), { font: `600 ${Math.round(h * 0.07)}px ${FACE}`, color: MFD.ink, align: 'right', base: 'middle' }));
  };
}

// The commander's navigation display: the planet, the ship's orbit round it and the target's,
// the ship's place on its orbit, and the numbers down the side.
function drawNav(pen, w, h) {
  pen.fillStyle = MFD.back;
  pen.fillRect(0, 0, w, h);
  const [cx, cy, r] = [w * 0.4, h * 0.54, h * 0.17];
  pen.fillStyle = '#123A62';
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = MFD.ink;
  pen.lineWidth = 2;
  pen.beginPath();
  pen.ellipse(cx, cy, h * 0.36, h * 0.27, -0.25, 0, TAU);
  pen.stroke();
  pen.strokeStyle = MFD.cyan;
  pen.setLineDash?.([6, 5]);
  pen.beginPath();
  pen.ellipse(cx, cy, h * 0.42, h * 0.38, 0.4, 0, TAU);
  pen.stroke();
  pen.setLineDash?.([]);
  pen.fillStyle = MFD.amber;
  pen.beginPath();
  pen.arc(cx + h * 0.33, cy - h * 0.13, h * 0.025, 0, TAU);
  pen.fill();
  const font = `600 ${Math.round(h * 0.07)}px ${FACE}`;
  text(pen, 'ORBIT', w * 0.04, h * 0.08, { font, color: MFD.cyan, base: 'middle' });
  ['APO 214', 'PER 208', 'INC 51.6', 'TGT  ENDUR'].forEach((words, i) => text(pen, words, w * 0.96, h * (0.24 + i * 0.16), { font, color: i === 3 ? MFD.amber : MFD.ink, align: 'right', base: 'middle' }));
}

// The overhead: breakers either side, and in the middle the power bank's labels, the sockets of
// its toggles and lamps (the toggles and lamps themselves are parts of the room).
function drawOver(pen, cw, ch) {
  const X = (x) => (0.5 - x / OVER.w) * cw;
  const V = (v) => (0.5 - v / OVER.h) * ch;
  const M = (m) => (m * cw) / OVER.w;
  const label = (words, x, v, size = 0.022, color = PAL.ink) => stencil(pen, words, X(x), V(v), M(size), color);
  pen.fillStyle = '#5F646B';
  pen.fillRect(0, 0, cw, ch);
  for (const [x0, x1] of [[1.19, 0.47], [0.45, -0.45], [-0.47, -1.19]]) plate(pen, X(x0), V(0.43), X(x1), V(-0.43), PAL.console);
  label('MAIN BUS POWER', 0, 0.395, 0.026);
  for (const [words, a, b] of BUSES) {
    const [xa, xb] = [bankX(a), bankX(b)];
    label(words, (xa + xb) / 2, 0.33, 0.02);
    pen.strokeStyle = PAL.ink;
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(X(xa + 0.03), V(0.3));
    pen.lineTo(X(xa + 0.03), V(0.292));
    pen.lineTo(X(xb - 0.03), V(0.292));
    pen.lineTo(X(xb - 0.03), V(0.3));
    pen.stroke();
  }
  BANK.rows.forEach((v, row) => {
    label(['PRI', 'SEC', 'BKUP'][row], 0.4, v, 0.017);
    label('ON', -0.4, v + 0.03, 0.014);
    label('OFF', -0.4, v - 0.03, 0.014);
    for (let i = 0; i < BANK.cols; i += 1) {
      const x = bankX(i);
      socket(pen, X(x), V(v), M(0.016));
      pen.fillStyle = '#0C0E10';
      pen.fillRect(X(x + 0.019), V(v + BANK.lamp + 0.012), M(0.038), M(0.024));
    }
  });
  const groups = [[0.83, 'MAIN A  CB'], [-0.83, 'ESS  CB']];
  for (const [mid, words] of groups) {
    label(words, mid, 0.38, 0.02);
    for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col < 6; col += 1) {
        const [x, v] = [mid + (2.5 - col) * 0.11, 0.27 - row * 0.15];
        socket(pen, X(x), V(v), M(0.019), '#1D1F23');
        pen.fillStyle = (row * 7 + col * 3) % 11 === 0 ? '#D8C890' : '#E8E8E0';
        pen.fillRect(X(x) - M(0.014), V(v) - M(0.003), M(0.028), M(0.006));
        stencil(pen, `${row * 6 + col + 1}`, X(x), V(v - 0.042), M(0.013), '#D8D8D0');
      }
    }
  }
}
const bankX = (i) => ((BANK.cols - 1) / 2 - i) * BANK.gap;

// A side console's top. The co-pilot's has the fuel and environment switches and their lamps;
// the commander's, at his left knee, the cabin's oxygen and nitrogen: their switches, a small
// display of the tanks, the hand pumps' valves and a checklist in its clip.
function drawSide(busy) {
  return (pen, w, h) => {
    plate(pen, 0, 0, w, h, PAL.console);
    const u = w / 100;
    if (!busy) {
      stencil(pen, 'O2 / N2', w / 2, h * 0.07, u * 6, PAL.ink, 'center', w * 0.5);
      ['O2 A', 'O2 B', 'N2 A', 'N2 B', 'XTIE'].forEach((words, i) => {
        stencil(pen, words, w * (0.14 + i * 0.18), h * 0.17, u * 4.2, PAL.ink, 'center', w * 0.16);
        socket(pen, w * (0.14 + i * 0.18), h * 0.26, u * 3);
      });
      pen.fillStyle = '#16181B';
      pen.fillRect(w * 0.08, h * 0.36, w * 0.5, h * 0.3);
      pen.fillStyle = MFD.back;
      pen.fillRect(w * 0.1, h * 0.38, w * 0.46, h * 0.26);
      [['O2', 0.82], ['N2', 0.64], ['CAB', 0.71]].forEach(([words, k], i) => {
        const x = w * (0.16 + i * 0.14);
        pen.strokeStyle = MFD.cyan;
        pen.lineWidth = 2;
        pen.strokeRect(x, h * 0.42, w * 0.06, h * 0.16);
        pen.fillStyle = i === 2 ? MFD.amber : MFD.ink;
        pen.fillRect(x + 2, h * (0.42 + 0.16 * (1 - k)), w * 0.06 - 4, h * 0.16 * k - 2);
        stencil(pen, words, x + w * 0.03, h * 0.61, u * 3.4, MFD.cyan, 'center', w * 0.12);
      });
      for (let i = 0; i < 2; i += 1) {
        socket(pen, w * (0.7 + i * 0.16), h * 0.47, u * 6, '#25282C');
        stencil(pen, ['REG 1', 'REG 2'][i], w * (0.7 + i * 0.16), h * 0.6, u * 3.8, PAL.ink, 'center', w * 0.14);
      }
      pen.fillStyle = '#E8E6DC';
      pen.fillRect(w * 0.1, h * 0.72, w * 0.8, h * 0.22);
      pen.fillStyle = '#2A2D32';
      pen.fillRect(w * 0.42, h * 0.7, w * 0.16, h * 0.04);
      ['CABIN LEAK CHECK', '1  O2 A - B  ....  OPEN', '2  CAB P  ....  14.7'].forEach((words, i) => stencil(pen, words, w * 0.13, h * (0.78 + i * 0.055), u * 3.2, '#2A2D32', 'left', w * 0.74));
      return;
    }
    stencil(pen, 'FUEL / ECLSS', w / 2, h * 0.07, u * 6, PAL.ink, 'center', w * 0.6);
    ['FWD', 'AFT', 'XFEED', 'VENT', 'PURGE'].forEach((words, i) => {
      stencil(pen, words, w * (0.14 + i * 0.18), h * 0.18, u * 4.2, PAL.ink, 'center', w * 0.16);
      stencil(pen, ['LOOP 1', 'LOOP 2', 'CAB FAN', 'HUMID', 'SCRUB'][i], w * (0.14 + i * 0.18), h * 0.48, u * 4.2, PAL.ink, 'center', w * 0.16);
    });
    for (const y of [0.28, 0.58]) for (let i = 0; i < 5; i += 1) socket(pen, w * (0.14 + i * 0.18), h * y, u * 3);
    for (let i = 0; i < 5; i += 1) {
      pen.fillStyle = '#0D0F11';
      pen.fillRect(w * (0.08 + i * 0.18), h * 0.74, w * 0.12, h * 0.07);
      pen.fillStyle = ['#2E6B45', '#2E6B45', '#6B5520', '#2E6B45', '#3A3E44'][i];
      pen.fillRect(w * (0.09 + i * 0.18), h * 0.75, w * 0.1, h * 0.05);
    }
    pen.fillStyle = '#140C04';
    pen.fillRect(w * 0.1, h * 0.86, w * 0.8, h * 0.09);
    text(pen, 'LOX 87.2  LH2 91.5', w / 2, h * 0.905, { font: `600 ${Math.round(h * 0.06)}px "Courier New", monospace`, color: '#C98A2A', align: 'center', base: 'middle' });
  };
}

// The panels either side of the main panel, turned toward the seats: the co-pilot's
// rendezvous readouts, the commander's lighting and the cabin's pressure display.
function drawWing(busy) {
  return (pen, w, h) => {
    plate(pen, 0, 0, w, h, PAL.console);
    const u = w / 100;
    if (!busy) {
      stencil(pen, 'LIGHTS', w / 2, h * 0.07, u * 7, PAL.ink, 'center', w * 0.6);
      ['FLOOD', 'DOCK', 'WING'].forEach((words, i) => {
        socket(pen, w * (0.22 + i * 0.28), h * 0.2, u * 6, '#25282C');
        stencil(pen, words, w * (0.22 + i * 0.28), h * 0.3, u * 4.6, PAL.ink, 'center', w * 0.26);
      });
      pen.fillStyle = '#16181B';
      pen.fillRect(w * 0.08, h * 0.38, w * 0.84, h * 0.4);
      pen.fillStyle = MFD.back;
      pen.fillRect(w * 0.11, h * 0.4, w * 0.78, h * 0.34);
      stencil(pen, 'CABIN', w * 0.16, h * 0.45, u * 5, MFD.cyan, 'left', w * 0.3);
      ['P  101.3', 'T   21.4', 'PPO2 21.1', 'CO2  0.4'].forEach((words, i) => stencil(pen, words, w * 0.16, h * (0.53 + i * 0.055), u * 5, MFD.ink, 'left', w * 0.66));
      for (let i = 0; i < 4; i += 1) socket(pen, w * (0.2 + i * 0.2), h * 0.88, u * 4);
      return;
    }
    stencil(pen, 'NAV / RNDZ', w / 2, h * 0.08, u * 7, PAL.ink, 'center', w * 0.7);
    for (let i = 0; i < 3; i += 1) {
      pen.fillStyle = '#140C04';
      pen.fillRect(w * 0.12, h * (0.16 + i * 0.13), w * 0.76, h * 0.09);
      text(pen, ['R 0.000', 'RD +0.0', 'Y 0.00'][i], w * 0.84, h * (0.205 + i * 0.13), { font: `600 ${Math.round(h * 0.065)}px "Courier New", monospace`, color: '#C98A2A', align: 'right', base: 'middle' });
    }
    for (let i = 0; i < 4; i += 1) socket(pen, w * (0.2 + i * 0.2), h * 0.62, u * 4.5);
    ['RR', 'STAR', 'TGT', 'COAS'].forEach((words, i) => stencil(pen, words, w * (0.2 + i * 0.2), h * 0.72, u * 5, PAL.ink, 'center', w * 0.18));
  };
}

// A panel on a side wall: its name, a row of switch legends over the toggles built on it, and a
// row of breakers under them.
function drawWallPanel(name, legends) {
  return (pen, w, h) => {
    plate(pen, 0, 0, w, h, PAL.console);
    stencil(pen, name, w / 2, h * 0.12, h * 0.1, PAL.ink, 'center', w * 0.6);
    const each = 0.08 / 0.56;
    legends.forEach((words, i) => {
      const x = w * (0.5 + (i - 2.5) * each);
      stencil(pen, words, x, h * 0.36, h * 0.075, PAL.ink, 'center', w * each * 0.92);
      socket(pen, x, h * (0.5 + 0.06 / 0.36), h * 0.035);
    });
    for (let i = 0; i < 8; i += 1) {
      const x = w * (0.12 + i * 0.108);
      socket(pen, x, h * 0.86, h * 0.045, '#1D1F23');
      pen.fillStyle = '#E8E8E0';
      pen.fillRect(x - h * 0.03, h * 0.855, h * 0.06, h * 0.012);
    }
  };
}

// The pedestal's top behind the docking panel: the keyboard's frame and its legend.
function drawKeys(pen, w, h) {
  plate(pen, 0, 0, w, h, '#5A5F66');
  pen.fillStyle = '#26292D';
  pen.fillRect(w * 0.04, h * 0.18, w * 0.92, h * 0.74);
  stencil(pen, 'DATA ENTRY', w / 2, h * 0.09, h * 0.09);
}

// The docking panel's plate: its legend, the hazard stripes round the DETACH guard's base.
function drawDockPlate(pen, cw, ch) {
  const X = (x) => (0.5 - x / DOCK.w) * cw;
  const Z = (z) => (0.5 - (z - DOCK.at[2]) / DOCK.h) * ch;
  const M = (m) => (m * cw) / DOCK.w;
  plate(pen, 0, 0, cw, ch, '#4A4F56');
  stencil(pen, 'DOCKING', X(0), Z(9.615), M(0.018));
  const [dx, dz] = DETACH;
  pen.save();
  pen.beginPath();
  pen.rect(X(dx + 0.045), Z(dz + 0.05), M(0.09), M(0.1));
  pen.clip();
  for (let i = -6; i < 12; i += 1) {
    pen.fillStyle = i % 2 ? '#C8241C' : '#141414';
    pen.beginPath();
    const x = X(dx + 0.045) + i * M(0.012);
    pen.moveTo(x, Z(dz + 0.05));
    pen.lineTo(x + M(0.012), Z(dz + 0.05));
    pen.lineTo(x + M(0.012) + M(0.1), Z(dz - 0.05));
    pen.lineTo(x + M(0.1), Z(dz - 0.05));
    pen.fill();
  }
  pen.restore();
  stencil(pen, 'DETACH', X(dx), Z(dz - 0.063), M(0.014));
  stencil(pen, 'AUTO-DOCK', X(AUTO[0]), Z(AUTO[1] - 0.063), M(0.014));
  stencil(pen, 'CLAMPS', X(CLAMPS[0]), Z(CLAMPS[1] - 0.04), M(0.012));
  stencil(pen, 'MAN', X(-0.17), Z(9.5), M(0.012));
  socket(pen, X(-0.17), Z(9.47), M(0.012));
}

// A small lamp's legend, lit.
function drawLegend(words, tone) {
  return (pen, w, h) => {
    pen.fillStyle = tone;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(255, 255, 255, 0.3)';
    pen.fillRect(0, 0, w, h * 0.2);
    const lines = words.split('\n');
    lines.forEach((line, i) => stencil(pen, line, w / 2, h * ((i + 0.5) / lines.length), (h / lines.length) * 0.62, '#1A1408', 'center', w * 0.88));
  };
}

// The striped guard's skin.
function drawStripes(pen, w, h) {
  for (let i = -4; i < 12; i += 1) {
    pen.fillStyle = i % 2 ? '#D0261D' : '#131313';
    pen.beginPath();
    pen.moveTo(i * w * 0.125, 0);
    pen.lineTo((i + 1) * w * 0.125, 0);
    pen.lineTo((i + 1) * w * 0.125 + w * 0.4, h);
    pen.lineTo(i * w * 0.125 + w * 0.4, h);
    pen.fill();
  }
}

// The hull camera's standby card on the berth: the camera's place on the hull and the frame of
// its picture.
function drawStandby(pen, w, h) {
  pen.fillStyle = '#0A0F12';
  pen.fillRect(0, 0, w, h);
  const ink = '#8FA3B0';
  const u = h / 100;
  pen.strokeStyle = 'rgba(143, 163, 176, 0.5)';
  pen.lineWidth = 2;
  for (const [x, y, sx, sy] of [[0.06, 0.08, 1, 1], [0.94, 0.08, -1, 1], [0.06, 0.92, 1, -1], [0.94, 0.92, -1, -1]]) {
    pen.beginPath();
    pen.moveTo(w * x + sx * 10 * u, h * y);
    pen.lineTo(w * x, h * y);
    pen.lineTo(w * x, h * y + sy * 10 * u);
    pen.stroke();
  }
  text(pen, 'HULL CAM 2', w * 0.1, 20 * u, { font: `600 ${Math.round(8 * u)}px ${FACE}`, color: ink, base: 'middle' });
  text(pen, 'PORT FWD', w * 0.9, 20 * u, { font: `600 ${Math.round(8 * u)}px ${FACE}`, color: ink, align: 'right', base: 'middle' });
  text(pen, 'STBY', w / 2, 52 * u, { font: `700 ${Math.round(20 * u)}px ${FACE}`, color: ink, align: 'center', base: 'middle', track: '4px' });
  text(pen, 'LIVE ON SEPARATION', w / 2, 76 * u, { font: `600 ${Math.round(7 * u)}px ${FACE}`, color: ink, align: 'center', base: 'middle' });
}

// The sessions display: cyan and white on black, the list of sessions, whoever needs the owner first, the one
// that waits on the owner shown inverse.
function drawSessions(pen, w, h, view) {
  pen.fillStyle = MFD.back;
  pen.fillRect(0, 0, w, h);
  const bloom = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.7);
  bloom.addColorStop(0, 'rgba(70, 130, 190, 0.18)');
  bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
  pen.fillStyle = bloom;
  pen.fillRect(0, 0, w, h);
  const ink = MFD.cyan;
  const u = h / 100;
  const list = ranked(view.sessions);
  text(pen, 'SESSIONS', w * 0.04, 10 * u, { font: `700 ${Math.round(9 * u)}px ${FACE}`, color: ink, base: 'middle', track: '2px' });
  if (!view.empty) text(pen, `${list.length}`, w * 0.96, 10 * u, { font: `700 ${Math.round(9 * u)}px ${FACE}`, color: ink, align: 'right', base: 'middle' });
  pen.fillStyle = ink;
  pen.fillRect(w * 0.04, 17 * u, w * 0.92, Math.max(1, u * 0.6));
  const room = w * 0.92;
  if (view.empty) {
    EMPTY.forEach((line, i) => text(pen, line, w * 0.04, (40 + i * 18) * u, { font: fitFont(pen, line, room, Math.round(12 * u), FACE, 700, 0), color: MFD.ink, base: 'middle' }));
  } else if (!list.length) {
    text(pen, 'NO SESSIONS', w * 0.04, 45 * u, { font: `700 ${Math.round(11 * u)}px ${FACE}`, color: ink, base: 'middle' });
  } else {
    const most = 5;
    const shown = list.slice(0, list.length > most ? most - 1 : most);
    shown.forEach((entry, i) => {
      const y = (29 + i * 15) * u;
      const waits = entry.status === 'blocked';
      if (waits) {
        pen.fillStyle = MFD.amber;
        pen.fillRect(w * 0.03, y - 6.5 * u, w * 0.94, 13 * u);
      }
      const word = WORD[entry.status] ?? WORD.unknown;
      const tone = waits ? MFD.back : ink;
      pen.font = `600 ${Math.round(7 * u)}px ${FACE}`;
      const wide = pen.measureText(word).width || 0;
      const name = entry.name ?? '';
      text(pen, name, w * 0.05, y, { font: fitFont(pen, name, room - wide - w * 0.06, Math.round(9 * u), FACE, 700, 0), color: waits ? MFD.back : MFD.ink, base: 'middle' });
      text(pen, word, w * 0.95, y, { font: `600 ${Math.round(7 * u)}px ${FACE}`, color: tone, align: 'right', base: 'middle' });
    });
    if (list.length > most) text(pen, `+ ${list.length - shown.length} MORE`, w * 0.05, (29 + (most - 1) * 15) * u, { font: `600 ${Math.round(7 * u)}px ${FACE}`, color: ink, base: 'middle' });
  }
  pen.fillStyle = 'rgba(0, 0, 0, 0.25)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// The docking screen, by what the ship is doing: LOCKED on the berth, DETACH once thrown, the
// separation and the burn, orbit data, and coming home the auto-docking approach, a cross-hair
// over a target ring that grows and centres as the range counts down.
function drawDock(pen, w, h, view) {
  pen.fillStyle = MFD.back;
  pen.fillRect(0, 0, w, h);
  const ink = MFD.cyan;
  const u = h / 100;
  const big = (words, y, color = ink) => text(pen, words, w / 2, y * u, { font: fitFont(pen, words, w * 0.9, Math.round(22 * u), FACE, 700, 0), color, align: 'center', base: 'middle' });
  const small = (words, y, color = ink, align = 'center', x = w / 2) => text(pen, words, x, y * u, { font: `600 ${Math.round(10 * u)}px ${FACE}`, color, align, base: 'middle' });
  small('DOCKING', 9, ink, 'left', w * 0.05);
  small(view.mode === 'auto' ? 'AUTO' : 'MAN', 9, ink, 'right', w * 0.95);
  pen.fillStyle = ink;
  pen.fillRect(w * 0.05, 15 * u, w * 0.9, Math.max(1, u * 0.8));
  const mode = view.mode;
  if (mode === 'locked' || mode === 'docked') {
    big(mode === 'docked' ? 'DOCKED' : 'LOCKED', 42);
    small('CLAMPS LOCKED', 64);
    for (let i = 0; i < 4; i += 1) {
      pen.fillStyle = ink;
      pen.fillRect(w * (0.27 + i * 0.13), 78 * u, w * 0.07, 8 * u);
    }
  } else if (mode === 'detach') {
    big('DETACH', 42, LAMP.amber);
    small('CLAMPS RELEASE', 64, LAMP.amber);
  } else if (mode === 'already') {
    if (view.blink) big('ALREADY DOCKED', 50, LAMP.amber);
  } else if (mode === 'sep') {
    big('SEPARATION', 40);
    small(`RANGE ${view.range} M`, 64);
  } else if (mode === 'burn') {
    big('BURN', 38);
    small(`ROLL ${view.roll}`, 60);
    pen.strokeStyle = ink;
    pen.lineWidth = 2;
    pen.strokeRect(w * 0.15, 74 * u, w * 0.7, 9 * u);
    pen.fillStyle = ink;
    pen.fillRect(w * 0.15, 74 * u, w * 0.7 * view.k, 9 * u);
  } else if (mode === 'range') {
    big('ORBIT INSERTION', 40);
    small(`RANGE ${view.range} KM`, 64);
  } else if (mode === 'orbit') {
    big('ORBIT', 36);
    small('ALT 212 KM   VEL 7.79', 60);
    small('INC 51.6   PER 88 MIN', 76);
  } else if (mode === 'auto') {
    small('AUTO-DOCKING SEQUENCE', 25, ink);
    const [cx, cy] = [w * 0.34, 62 * u];
    const k = view.k;
    const r = (6 + 26 * k) * u;
    pen.strokeStyle = ink;
    pen.lineWidth = 2;
    pen.beginPath();
    pen.arc(cx + (1 - k) * 14 * u, cy - (1 - k) * 9 * u, r, 0, TAU);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(cx - 34 * u, cy);
    pen.lineTo(cx + 34 * u, cy);
    pen.moveTo(cx, cy - 34 * u);
    pen.lineTo(cx, cy + 34 * u);
    pen.stroke();
    small('RANGE', 46, ink, 'left', w * 0.66);
    small(`${view.range} M`, 60, MFD.ink, 'left', w * 0.66);
    small(view.range > 0 ? 'CLOSING' : 'CONTACT', 76, ink, 'left', w * 0.66);
  }
  pen.fillStyle = 'rgba(0, 0, 0, 0.25)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

///////////////
// Building
///////////////

export function build({ zones }) {
  const zone = zones.cabin;
  const m = mats();
  const still = new THREE.Group();
  zone.add(still);
  POWER.down = false;

  // The inner shell, closed at the nose, and the window band: frames, the dark surround and the
  // panes, each a window onto what lies outside.
  shell(still, 11.6, 8.2, m, { caps: { front: m.wall } });
  const { panes } = windows(still, m);
  for (const pane of panes) zone.attach(pane);

  // The deck under the windscreen, and under the panel the nose's equipment bay, its face the
  // footwells' front wall.
  const deck = [[-1.05, 11.58], [1.05, 11.58], [2.0, 10.45], [-2.0, 10.45]];
  const flat = new THREE.Shape();
  deck.forEach(([x, z], i) => (i ? flat.lineTo(x, z) : flat.moveTo(x, z)));
  const slab = new THREE.ExtrudeGeometry(flat, { depth: 0.08, bevelEnabled: false });
  slab.rotateX(Math.PI / 2);
  const deckMesh = new THREE.Mesh(slab, m.trim);
  deckMesh.position.y = 2.82;
  still.add(deckMesh);
  box(still, 2.9, 0.68, 0.9, m.deep, 0, FLOOR + 0.34, 10.45, false);

  // The glare shield over the panel, with each pilot's master caution (red) and master alarm
  // (amber) on its face.
  box(still, 3.8, 0.1, 0.42, m.trim, 0, 3.07, 10.49, false);
  box(still, 3.7, 0.03, 0.03, m.edge, 0, 3.012, 10.29, false);
  const caution = painted(0.1, 0.045, 1200, drawLegend('MASTER\nCAUTION', LAMP.red));
  const alarm = painted(0.1, 0.045, 1200, drawLegend('MASTER\nALARM', LAMP.amber));
  for (const x of [SEATS.cooper.at[0], SEATS.brand.at[0]]) {
    face(still, 0.1, 0.045, caution, x + 0.065, 3.07, 10.274).rotation.y = Math.PI;
    face(still, 0.1, 0.045, alarm, x - 0.065, 3.07, 10.274).rotation.y = Math.PI;
  }

  // The main panel, sloped back toward the pilots: what never moves on it, and what does.
  const panel = mount(still, PANEL);
  const live = mount(zone, PANEL);
  box(panel, PANEL.w, PANEL.h + 0.02, 0.08, m.deep, 0, 0, -0.045, false);
  sign(panel, PANEL.w, PANEL.h, drawMain, { ppm: PANEL.ppm, fog: false });
  const attMat = painted(ATT.w, ATT.h, 1000, drawAtt);
  const tapeMat = painted(0.2, 0.2, 1000, drawTape, { transparent: true });
  const scanMat = basic('#9FD4FF', { opacity: 0.25, additive: true, fog: false });
  const pointerMat = basic(MFD.amber, { fog: false });
  const needleMat = basic('#F2F0E6', { fog: false });
  const altMat = painted(GAUGE.w, GAUGE.h, 1000, drawScale(['0', '20', '40', '60', '80']));
  const rateMat = painted(GAUGE.w, GAUGE.h, 1000, drawScale(['-20', '-10', '0', '+10', '+20']));
  const navMat = painted(NAV.w, NAV.h, 1000, drawNav);
  const tapes = [];
  const scans = [];
  const needles = [];
  face(panel, NAV.w, NAV.h, navMat, ...on(NAV.x, NAV.v, 0.003));
  PILOTS.forEach((c, k) => {
    face(panel, ATT.w, ATT.h, attMat, ...on(c, ATT.v, 0.003));
    tapes.push(face(live, 0.2, 0.2, tapeMat, ...on(c, ATT.v, 0.005)));
    scans.push(face(live, ATT.w - 0.01, 0.004, scanMat, ...on(c, ATT.v, 0.006)));
    for (const dx of [GAUGE.dx, -GAUGE.dx]) {
      face(panel, GAUGE.w, GAUGE.h, dx > 0 ? altMat : rateMat, ...on(c + dx, ATT.v, 0.003));
      const pivot = new THREE.Group();
      pivot.position.set(...on(c + dx, ATT.v, 0.004));
      pivot.userData.v = ATT.v;
      live.add(pivot);
      const caret = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.022, 0.012), new THREE.Vector2(0.022, -0.012)]);
      const tip = new THREE.Mesh(new THREE.ShapeGeometry(caret), pointerMat);
      tip.position.x = -0.08 * GAUGE.w + 0.004;
      pivot.add(tip);
      box(pivot, GAUGE.w * 0.4, 0.003, 0.002, pointerMat, GAUGE.w * 0.12, 0, 0, false);
      needles.push({ pivot, alt: dx > 0, value: dx > 0 ? 0.02 : 0.5, seed: k * 2 + (dx > 0 ? 0 : 1) });
    }
    ROWS.forEach((v, row) => {
      for (let i = 0; i < 6; i += 1) {
        const bat = toggle(panel, ...on(c + (2.5 - i) * PITCH, v, 0), 0, m);
        bat.rotation.x = hash(k * 31 + row * 7 + i) > 0.35 ? -0.35 : 0.35;
      }
    });
  });
  for (let i = 0; i < 5; i += 1) toggle(panel, ...on(NAV.x + 2 * CMDR.pitch - i * CMDR.pitch, CMDR.v, 0), 0, m).rotation.x = i % 2 ? 0.35 : -0.35;
  const screens = [attMat, altMat, rateMat, navMat];

  // The caution and warning matrix lit: every cell for the lamp test, or the live ones.
  const lit = (all) => {
    const { box: area, draw } = drawCells(all);
    return face(live, area.w, area.h, painted(area.w, area.h, 1400, draw, { transparent: true }), ...on(area.x, area.v, 0.003));
  };
  const matrix = { all: lit(true), live: lit(false) };
  matrix.all.visible = false;

  // The hull camera's screen in the middle, in its bezel: live while the ship is off its berth,
  // and on the berth its standby card, since every live picture costs a whole drawing of the
  // hangar.
  box(panel, CAMERA.w + 0.03, CAMERA.h + 0.03, 0.02, m.trim, ...on(CAMERA.x, CAMERA.v, 0.004));
  const camera = face(live, CAMERA.w, CAMERA.h, basic('#0A0F12', { fog: false }), ...on(CAMERA.x, CAMERA.v, 0.016));
  camera.userData.outside = 'screen';
  camera.visible = false;
  const standby = face(live, CAMERA.w, CAMERA.h, painted(CAMERA.w, CAMERA.h, 1000, drawStandby), ...on(CAMERA.x, CAMERA.v, 0.0155));

  // The COMM panel: the selector, the PTT key, the TX and MSG lamps.
  const knob = new THREE.Group();
  knob.position.set(...on(...COMM.knob, 0));
  live.add(knob);
  cyl(knob, 0.026, 0.03, 0.024, m.trim, 0, 0, 0.012, 14, false).rotation.x = Math.PI / 2;
  box(knob, 0.006, 0.024, 0.004, needleMat, 0, 0.013, 0.025, false);
  const ptt = box(live, 0.07, 0.042, 0.02, m.edge, ...on(...COMM.ptt, 0.012), false);
  const txMat = basic(LAMP.dark, { fog: false });
  const msgMat = basic(LAMP.dark, { fog: false });
  box(live, 0.036, 0.022, 0.006, txMat, ...on(...COMM.tx, 0.004), false);
  box(live, 0.036, 0.022, 0.006, msgMat, ...on(...COMM.msg, 0.004), false);
  const comms = new THREE.Group();
  comms.name = 'ranger-comms';
  live.add(comms);
  reach(comms, 'ranger-comms-knob', 0.09, 0.09, 0.07, ...on(...COMM.knob, 0.02));
  reach(live, 'ranger-ptt', 0.1, 0.07, 0.05, ...on(...COMM.ptt, 0.015));

  // The sessions CRT at STATUS: a hood standing proud of the panel, turned toward the helm.
  const hood = new THREE.Group();
  hood.position.set(...STATUS);
  hood.lookAt(new THREE.Vector3(...CRT.toward));
  still.add(hood);
  box(hood, CRT.w + 0.05, CRT.h + 0.05, 0.22, m.trim, 0, 0, -0.112, false);
  for (const [w, h, x, y] of [[CRT.w + 0.05, 0.02, 0, (CRT.h + 0.03) / 2], [CRT.w + 0.05, 0.02, 0, -(CRT.h + 0.03) / 2], [0.02, CRT.h, (CRT.w + 0.03) / 2, 0], [0.02, CRT.h, -(CRT.w + 0.03) / 2, 0]]) box(hood, w, h, 0.02, m.edge, x, y, 0.004, false);
  const crtFace = new THREE.Group();
  crtFace.position.copy(hood.position);
  crtFace.quaternion.copy(hood.quaternion);
  zone.add(crtFace);
  const crt = display(crtFace, CRT.w, CRT.h, 1400, 0, 0, 0);
  live.updateMatrix();
  const crtLocal = new THREE.Vector3(...STATUS).applyMatrix4(live.matrix.clone().invert());
  reach(comms, 'ranger-comms-crt', CRT.w + 0.04, CRT.h + 0.04, 0.2, crtLocal.x, crtLocal.y, crtLocal.z);

  // The overhead on the sloping roof: its plate with the breakers, and the power bank of
  // 3 x 8 toggles with a lamp over each, which the main bus switch ripples down and up.
  const over = mount(still, OVER);
  const overLive = mount(zone, OVER);
  box(over, OVER.w, OVER.h, 0.03, m.deep, 0, 0, -0.018, false);
  sign(over, OVER.w, OVER.h, drawOver, { ppm: OVER.ppm, fog: false });
  const slots = [];
  BANK.rows.forEach((v) => {
    for (let i = 0; i < BANK.cols; i += 1) {
      const x = -bankX(i);
      slots.push([x, v]);
      cyl(over, 0.012, 0.012, 0.012, m.trim, x, v, 0.006, 8, false).rotation.x = Math.PI / 2;
    }
  });
  const batGeometry = new THREE.CylinderGeometry(0.004, 0.006, 0.045, 6);
  batGeometry.rotateX(Math.PI / 2);
  batGeometry.translate(0, 0, 0.022);
  const bats = new THREE.InstancedMesh(batGeometry, m.frame, slots.length);
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.016, 0.006), basic('#FFFFFF', { fog: false }), slots.length);
  overLive.add(bats);
  overLive.add(lamps);
  const bank = { bats, lamps, slots, angle: slots.map(() => THROW.up), lit: slots.map(() => true) };
  setBank(bank, true);
  reach(overLive, 'ranger-power-bank', 0.82, 0.74, 0.08, 0, -0.04, 0.03);

  // The breaker panels on the roof's shoulders beside the overhead.
  const breakers = painted(0.9, 0.42, 600, drawOverhead);
  for (const [a, b] of [[0, 1], [6, 7]]) face(onBand(still, 9.95, a, b, 0.5, 0.015, 0.12), 0.9, 0.42, breakers, 0, 0, 0);

  // The pedestal between the front seats: the keyboard, the docking panel and its screen, the
  // two hand controllers either side, and the manual docking placard on its back.
  box(still, PED.half * 2, PED.top - FLOOR, PED.fore - PED.aft, m.deep, 0, (PED.top + FLOOR) / 2, (PED.fore + PED.aft) / 2, false);
  box(still, PED.half * 2 + 0.01, 0.012, PED.fore - PED.aft + 0.01, m.edge, 0, PED.top - 0.006, (PED.fore + PED.aft) / 2, false);
  sign(still, 0.4, 0.28, drawKeys, { x: 0, y: PED.top + 0.001, z: 9.28, rx: -Math.PI / 2, rz: Math.PI, ppm: 600, fog: false });
  for (let r = 0; r < 4; r += 1) {
    for (let i = 0; i < 10; i += 1) box(still, 0.026, 0.012, 0.024, m.trim, 0.144 - i * 0.032, PED.top + 0.007, 9.36 - r * 0.031, false);
  }
  sign(still, DOCK.w, DOCK.h, drawDockPlate, { x: DOCK.at[0], y: DOCK.at[1], z: DOCK.at[2], rx: -Math.PI / 2, rz: Math.PI, ppm: 1200, fog: false });
  sign(still, 0.38, 0.06, (pen, w, h) => {
    plate(pen, 0, 0, w, h, '#2E3237');
    stencil(pen, 'MANUAL DOCKING CONTROLS', w / 2, h / 2, h * 0.42, PAL.ink, 'center', w * 0.9);
  }, { x: 0, y: 2.36, z: PED.aft - 0.002, ry: Math.PI, ppm: 1000, fog: false });

  // The docking screen in its housing at the pedestal's fore end, leaning back to the pilots.
  const housing = mount(still, SCREEN_FACE);
  box(housing, SCREEN_FACE.w + 0.05, SCREEN_FACE.h + 0.06, 0.16, m.trim, 0, 0, -0.082, false);
  const dockLive = mount(zone, SCREEN_FACE);
  const dockScreen = display(dockLive, SCREEN_FACE.w, SCREEN_FACE.h, 1500, 0, 0, 0.002);

  // The DETACH toggle under its red-and-black striped guard, hinged at its fore edge.
  const guardHinge = new THREE.Group();
  guardHinge.position.set(DETACH[0], PED.top + 0.068, DETACH[1] + 0.0375);
  zone.add(guardHinge);
  const stripes = std('#FFFFFF', { rough: 0.6 });
  stripes.map = canvasTex(64, 64, drawStripes);
  box(guardHinge, 0.052, 0.006, 0.075, stripes, 0, 0, -0.0375, false);
  for (const side of [-1, 1]) box(guardHinge, 0.005, 0.064, 0.075, stripes, side * 0.0235, -0.032, -0.0375, false);
  cyl(still, 0.005, 0.005, 0.06, m.frame, DETACH[0], PED.top + 0.068, DETACH[1] + 0.0375, 6, false).rotation.z = Math.PI / 2;
  const detachBat = toggle(zone, DETACH[0], PED.top + 0.002, DETACH[1], -Math.PI / 2, m);
  detachBat.rotation.x = 0.4;
  reach(zone, 'ranger-detach', 0.07, 0.09, 0.1, DETACH[0], PED.top + 0.04, DETACH[1]);

  // The AUTO-DOCK push-button, and the CLAMPS lamp: LOCKED green, RELEASE amber.
  box(still, 0.056, 0.014, 0.056, m.trim, AUTO[0], PED.top + 0.007, AUTO[1], false);
  const capMat = painted(0.044, 0.044, 1400, drawLegend('AUTO\nDOCK', '#FFFFFF'));
  const cap = box(zone, 0.044, 0.012, 0.044, m.edge, AUTO[0], PED.top + 0.018, AUTO[1], false);
  const capTop = face(cap, 0.044, 0.044, capMat, 0, 0.0065, 0);
  capTop.rotation.set(-Math.PI / 2, 0, Math.PI);
  reach(zone, 'ranger-autodock', 0.07, 0.05, 0.07, AUTO[0], PED.top + 0.02, AUTO[1]);
  const clampSign = (words, tone) => {
    const mesh = face(zone, 0.07, 0.026, painted(0.07, 0.026, 1400, drawLegend(words, tone)), CLAMPS[0], PED.top + 0.004, CLAMPS[1]);
    mesh.rotation.set(-Math.PI / 2, 0, Math.PI);
    return mesh;
  };
  const clamps = { locked: clampSign('LOCKED', LAMP.green), release: clampSign('RELEASE', LAMP.amber) };
  clamps.release.visible = false;

  // The hand controllers, pistol grips either side of the pedestal's fore end on arms from its
  // sides: the commander's rotation controller and the co-pilot's translation controller, each
  // with its hat switch and trigger. They move in the burn and on the way in to dock (idle).
  const gripMat = std('#24272B', { rough: 0.6 });
  const grips = [];
  for (const side of [1, -1]) {
    bar(still, [side * PED.half, PED.top - 0.04, GRIP.z - 0.12], [side * GRIP.x, GRIP.y - 0.04, GRIP.z], 0.04, m.trim);
    box(still, 0.08, 0.05, 0.1, m.trim, side * GRIP.x, GRIP.y - 0.03, GRIP.z, false);
    cyl(still, 0.045, 0.05, 0.02, gripMat, side * GRIP.x, GRIP.y, GRIP.z, 12, false);
    const pivot = new THREE.Group();
    pivot.position.set(side * GRIP.x, GRIP.y + 0.01, GRIP.z);
    zone.add(pivot);
    const handle = cyl(pivot, 0.024, 0.03, 0.15, gripMat, 0, 0.075, 0.012, 10, false);
    handle.rotation.x = 0.28;
    box(pivot, 0.05, 0.035, 0.07, gripMat, 0, 0.155, 0.04, false);
    box(pivot, 0.012, 0.012, 0.016, m.frame, 0, 0.18, 0.055, false);
    box(pivot, 0.01, 0.03, 0.012, m.frame, 0, 0.115, 0.05, false);
    grips.push({ pivot, side });
  }

  // The side consoles: the co-pilot's busy, with its toggles, the commander's plain.
  for (const side of [1, -1]) {
    const x = side * 1.8;
    box(still, 1.15, 0.7, 1.2, m.console, x, FLOOR + 0.35, 9.35, false);
    box(still, 1.16, 0.015, 1.21, m.edge, x, FLOOR + 0.7, 9.35, false);
    const top = new THREE.Group();
    top.position.set(x, FLOOR + 0.709, 9.35);
    top.rotation.set(-Math.PI / 2, 0, Math.PI);
    still.add(top);
    face(top, 1.1, 1.15, painted(1.1, 1.15, 220, drawSide(side < 0)), 0, 0, 0);
    for (const fy of side < 0 ? [0.28, 0.58] : [0.26]) for (let i = 0; i < 5; i += 1) toggle(top, (0.14 + i * 0.18 - 0.5) * 1.1, (0.5 - fy) * 1.15, 0, 0, m).rotation.x = (i + fy * 10) % 3 ? -0.35 : 0.35;
    if (side > 0) {
      for (let i = 0; i < 2; i += 1) cyl(top, 0.04, 0.045, 0.04, m.trim, (0.7 + i * 0.16 - 0.5) * 1.1, (0.5 - 0.47) * 1.15, 0.02, 12, false).rotation.x = Math.PI / 2;
      box(top, 0.88, 0.25, 0.012, std('#E8E6DC', { rough: 0.9 }), 0, (0.5 - 0.83) * 1.15, 0.004, false);
    }
  }

  // The panels either side of the main panel, turned toward the seats.
  for (const side of [1, -1]) {
    const wing = new THREE.Group();
    wing.position.set(side * 1.72, 2.62, 10.0);
    wing.rotation.y = Math.PI + side * 0.35;
    still.add(wing);
    box(wing, 0.5, 0.62, 0.42, m.deep, 0, 0, -0.21, false);
    face(wing, 0.46, 0.56, painted(0.46, 0.56, 300, drawWing(side < 0)), 0, 0, 0.002);
  }

  // The front seats with their harnesses, and the rudder pedals in each footwell.
  const seats = {};
  for (const [name, seat] of [['cooper', SEATS.cooper], ['brand', SEATS.brand]]) {
    const { straps } = crewSeat(still, seat.at, m);
    zone.attach(straps);
    seats[name] = { straps, base: straps.position.clone(), k: 0 };
    reach(zone, `ranger-seat-${name}`, 0.62, 1.4, 0.75, seat.at[0], FLOOR + 0.75, seat.at[2] - 0.05);
    for (const dx of [0.11, -0.11]) {
      const pedal = box(still, 0.08, 0.2, 0.025, m.frame, seat.at[0] + dx, FLOOR + 0.16, 9.86, false);
      pedal.rotation.x = -0.45;
      box(still, 0.05, 0.03, 0.12, m.trim, seat.at[0] + dx, FLOOR + 0.03, 9.94, false);
    }
  }

  // Grab rails under the roof, and the dome lamp's diffuser.
  for (const side of [-1, 1]) {
    box(still, 0.035, 0.035, 1.0, m.frame, side * 0.85, 4.08, 8.7, false);
    for (const z of [8.3, 9.1]) box(still, 0.03, 0.1, 0.03, m.frame, side * 0.85, 4.14, z, false);
  }
  box(still, 0.36, 0.02, 0.16, m.trim, DOME.at[0], 4.18, DOME.at[2], false);
  box(still, 0.32, 0.012, 0.12, basic(DOME.color, { fog: false }), DOME.at[0], 4.168, DOME.at[2], false);

  // On each side wall over the side console: a switch panel and an equipment rack, the cable
  // loom along the shoulder in its clamps, a floodlight under the shoulder, a stowage bag
  // strapped to the wall aft, and a grab handle.
  const warm = basic('#FFE2B8', { fog: false });
  const loom = std('#1C1E21', { rough: 0.8 });
  const sidePanel = painted(0.56, 0.36, 600, drawWallPanel('ECLSS', ['FAN 1', 'FAN 2', 'HTR', 'H2O', 'CO2', 'LiOH']));
  const rackFace = painted(0.5, 0.3, 600, drawWallPanel('AVIONICS', ['GPC 1', 'GPC 2', 'MDM', 'IMU', 'TACAN', 'RGA']));
  for (const [a, b, s] of [[2, 1, 1], [5, 6, -1]]) {
    const at = onBand(still, 9.3, a, b, 0.52, 0.02, SHELL);
    box(at, 0.6, 0.4, 0.04, m.console, 0, 0, -0.01, false);
    face(at, 0.56, 0.36, sidePanel, 0, 0, 0.012);
    for (let i = 0; i < 6; i += 1) toggle(at, (i - 2.5) * 0.08, -0.06, 0.012, 0, m).rotation.x = i % 3 ? 0.35 : -0.35;
    const rack = onBand(still, 8.55, a, b, 0.55, 0.06, SHELL);
    box(rack, 0.56, 0.36, 0.12, m.deep, 0, 0, -0.05, false);
    face(rack, 0.5, 0.3, rackFace, 0, 0, 0.012);
    for (const dy of [-0.13, 0.13]) box(rack, 0.58, 0.02, 0.02, m.frame, 0, dy, 0.018, false);
    for (let z = 8.35; z < 11.2; z += 0.48) {
      const clampAt = surf(z, 1, 2, 0.04, -0.02, SHELL).at;
      box(still, 0.07, 0.07, 0.03, m.trim, clampAt.x, clampAt.y, z, false);
    }
    for (let k = 0; k < 3; k += 1) {
      const from = surf(8.25, 1, 2, 0.02 + k * 0.025, -0.025, SHELL).at.toArray();
      const to = surf(11.2, 1, 2, 0.02 + k * 0.025, -0.025, SHELL).at.toArray();
      bar(still, from, to, 0.022, loom);
    }
    const flood = surf(9.7, 1, 2, 0.12, -0.04, SHELL).at;
    box(still, 0.16, 0.05, 0.1, m.trim, flood.x, flood.y, flood.z, false);
    box(still, 0.12, 0.012, 0.07, warm, flood.x, flood.y - 0.027, flood.z, false);
    const bag = onBand(still, 8.5, a, b, 0.2, 0.0, SHELL);
    box(bag, 0.36, 0.26, 0.14, m.bag, 0, 0, 0.07, false);
    for (const dx of [-0.1, 0.1]) box(bag, 0.03, 0.28, 0.15, m.strap, dx, 0, 0.07, false);
    box(bag, 0.38, 0.03, 0.15, m.hazard, 0, 0.1, 0.07, false);
    const handle = onBand(still, 9.9, a, b, 0.85, 0.0, SHELL);
    box(handle, 0.3, 0.025, 0.025, m.frame, 0, 0, 0.06, false);
    for (const dx of [-0.13, 0.13]) box(handle, 0.025, 0.025, 0.06, m.frame, dx, 0, 0.03, false);
  }

  // The lights: the dome lamp, and the window lamp washing back from the windows.
  const dome = new THREE.PointLight(DOME.color, DOME.power, DOME.reach, 2);
  dome.position.set(...DOME.at);
  zone.add(dome);
  const glow = new THREE.PointLight(WINDOW.color, WINDOW.rest, WINDOW.reach, 2);
  glow.position.set(...WINDOW.at);
  zone.add(glow);

  bake(still, zone);

  return {
    now: 0,
    last: null,
    caution,
    alarm,
    attMat,
    screens,
    tapes,
    scans,
    needles,
    matrix,
    camera,
    standby,
    crt,
    dockScreen,
    bank,
    power: { down: false, at: -Infinity, count: 0 },
    level: 1,
    guard: { hinge: guardHinge, bat: detachBat, open: 0, thrown: 0, count: 0, at: null },
    clamps,
    auto: { cap, capMat, count: 0, at: null, docked: false, homeAt: null },
    comm: { knob, ptt, txMat, msgMat, clicks: 0, count: 0, pttAt: null, pttCount: 0 },
    seats,
    sitting: { which: null, at: -Infinity, since: null },
    lights: { dome, glow },
    grips,
    settled: 'docked',
    phase: 'docked',
    jumpAt: null,
    dropAt: null,
    dockedAt: -Infinity,
    tint: new THREE.Color(),
  };
}

// The power bank's bats and lamps as `bank` holds them.
const placing = new THREE.Object3D();
const LAMP_ON = new THREE.Color(LAMP.green);
const LAMP_OFF = new THREE.Color('#16201A');
function setBank(bank, colours) {
  bank.slots.forEach(([x, v], i) => {
    placing.position.set(x, v, 0.012);
    placing.rotation.set(bank.angle[i], 0, 0);
    placing.updateMatrix();
    bank.bats.setMatrixAt(i, placing.matrix);
    if (!colours) return;
    placing.position.set(x, v + BANK.lamp, 0.004);
    placing.rotation.set(0, 0, 0);
    placing.updateMatrix();
    bank.lamps.setMatrixAt(i, placing.matrix);
    bank.lamps.setColorAt(i, bank.lit[i] ? LAMP_ON : LAMP_OFF);
  });
  bank.bats.instanceMatrix.needsUpdate = true;
  if (colours) {
    bank.lamps.instanceMatrix.needsUpdate = true;
    bank.lamps.instanceColor.needsUpdate = true;
  }
}

///////////////
// Controls
///////////////

// A seat: the owner sits; which one is noted so its harness comes over the shoulders.
const sit = (name, seat, label, helm) => ({
  id: name === 'cooper' ? 'ranger-seat' : `ranger-seat-${name}`,
  part: `ranger-seat-${name}`,
  kind: 'seat',
  act: 'sit',
  label,
  seat: { eye: seat.eye, look: seat.look, helm, stand: seat.stand },
  move: (p, own) => {
    if (!own?.sitting) return;
    own.sitting.which = name;
    own.sitting.at = own.now;
  },
});

export const controls = [
  sit('cooper', { ...SEATS.cooper, eye: HELM.eye, look: HELM.look }, "Cooper's seat: sit and fly", true),
  sit('brand', SEATS.brand, "Brand's seat: sit", false),
  {
    id: 'ranger-detach',
    part: 'ranger-detach',
    kind: 'switch',
    act: 'depart',
    label: 'Docking: DETACH',
    seconds: 0.6,
    // The guard flips up and the toggle under it is thrown aft; idle carries it out.
    move: (p, own, state) => {
      if (!own?.guard || !state || state.count === own.guard.count) return;
      own.guard.count = state.count;
      own.guard.at = own.now;
    },
  },
  {
    id: 'ranger-dock',
    part: 'ranger-autodock',
    kind: 'button',
    act: 'home',
    label: 'Docking: AUTO-DOCK',
    seconds: 0.4,
    move: (p, own, state) => {
      if (!own?.auto) return;
      own.auto.cap.position.y = PED.top + 0.018 - 0.004 * Math.sin(Math.PI * p);
      if (!state || state.count === own.auto.count) return;
      own.auto.count = state.count;
      own.auto.at = own.now;
      own.auto.docked = own.phase === 'docked';
      if (!own.auto.docked) own.auto.homeAt = own.now;
    },
  },
  {
    id: 'ranger-power',
    part: 'ranger-power-bank',
    kind: 'switch',
    label: 'Main bus: power down',
    tip: () => (POWER.down ? 'Main bus: power up' : 'Main bus: power down'),
    seconds: 1.2,
    // The bank ripples down or up from here, toggle by toggle (idle).
    move: (p, own, state) => {
      if (!own?.power || !state || state.count === own.power.count) return;
      own.power.count = state.count;
      own.power.down = !!state.on;
      own.power.at = own.now;
      POWER.down = own.power.down;
    },
  },
  {
    id: 'ranger-comms',
    part: 'ranger-comms',
    kind: 'screen',
    act: 'sessions',
    label: 'Comms: sessions',
    seconds: 0.35,
    // The selector turns one click.
    move: (p, own, state) => {
      if (!own?.comm) return;
      if (state && state.count !== own.comm.count) {
        own.comm.count = state.count;
        own.comm.clicks += 1;
      }
      own.comm.knob.rotation.z = -(Math.PI / 6) * (own.comm.clicks - 1 + smooth(p));
    },
  },
  {
    id: 'ranger-ptt',
    part: 'ranger-ptt',
    kind: 'key',
    act: 'reply',
    label: 'Push to talk: reply',
    seconds: 0.5,
    // The key goes in 4 mm and TX lights for a moment (idle).
    move: (p, own, state) => {
      if (!own?.comm) return;
      own.comm.ptt.position.z = 0.012 - 0.004 * Math.sin(Math.PI * clamp(p * 1.4));
      if (!state || state.count === own.comm.pttCount) return;
      own.comm.pttCount = state.count;
      own.comm.pttAt = own.now;
    },
  },
];

///////////////
// Every frame aboard
///////////////

// The phase of a run home that the auto-docking approach has reached, 0 to 1.
function approach(own, phase, t, flight) {
  if (phase === 'orbit') return 0;
  if (phase === 'lift') return 0.06 * clamp(flight);
  if (phase === 'jump') return 0.08 + 0.57 * clamp((t - (own.jumpAt ?? t)) / SECONDS.home);
  if (phase === 'drop') return 0.65 + 0.25 * clamp((t - (own.dropAt ?? t)) / 5);
  if (phase === 'land') return 0.9 + 0.1 * (1 - clamp(flight));
  return 1;
}

export function idle(t, own, drive = {}) {
  if (!own?.bank) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);

  // Where the ship is: settled on the berth or in orbit, or on its way from one to the other.
  if (phase !== own.phase) {
    if (phase === 'jump') own.jumpAt = t;
    if (phase === 'drop') own.dropAt = t;
    if (phase === 'docked' && own.settled === 'orbit') {
      own.dockedAt = t;
      own.auto.homeAt = null;
    }
    own.phase = phase;
  }
  if (phase === 'docked' || phase === 'orbit') own.settled = phase;
  const outbound = own.settled !== 'orbit';
  const away = phase !== 'docked';
  const p = phase === 'jump' ? clamp((t - own.jumpAt) / (outbound ? SECONDS.out : SECONDS.home)) : 0;

  // The main bus: the power bank ripples down or up toggle by toggle, each lamp going dark as
  // its toggle snaps down or lighting as it snaps up.
  const power = own.power;
  const since = t - power.at;
  const ripple = since < own.bank.slots.length * THROW.step + THROW.snap + 0.05;
  if (ripple || own.bank.settledAt !== power.at) {
    const bank = own.bank;
    bank.slots.forEach((slot, i) => {
      const local = since - i * THROW.step;
      const k = smooth(local / THROW.snap);
      const [from, to] = power.down ? [THROW.up, THROW.down] : [THROW.down, THROW.up];
      bank.angle[i] = from + (to - from) * k;
      bank.lit[i] = power.down ? local < 0 : local >= 0;
    });
    setBank(bank, true);
    if (!ripple) bank.settledAt = power.at;
  }
  if (power.at === -Infinity) own.level = 1;
  else if (power.down) own.level = Math.max(0, own.level - dt * 3);
  else own.level = clamp((since - 0.1) / WARM);
  const warm = own.level;
  const screenTone = (material) => {
    if (power.down) material.color.copy(STANDBY).lerp(WHITE, warm);
    else material.color.copy(WARMING).multiplyScalar(0.35 + 0.65 * warm).lerp(WHITE, smooth(warm));
  };
  for (const material of own.screens) screenTone(material);
  screenTone(own.dockScreen.material);
  const powered = !power.down && warm > 0.05;

  // The caution matrix: dark with the bus down, every cell lit for the lamp test on power up,
  // then only the live ones. The glare shield's master caution blinks; steady in the lift.
  const testing = !power.down && power.at !== -Infinity && since < TEST;
  own.matrix.all.visible = testing;
  own.matrix.live.visible = !power.down && !testing;
  const blinkOn = phase === 'lift' || phase === 'land' ? true : t % 1.6 < 0.8;
  own.caution.color.set(!power.down && (testing || blinkOn) ? '#FFFFFF' : '#2A2A2A');
  own.alarm.color.set(!power.down && testing ? '#FFFFFF' : '#2A2A2A');

  // The attitude screens: the scan trace sweeping down, the tape rolling with the burn.
  const tilt = phase === 'jump' ? roll(outbound ? p : 1 - p) : 0;
  const pitch = phase === 'lift' ? 0.012 * flight : 0;
  for (const tape of own.tapes) {
    tape.visible = powered;
    tape.rotation.z = tilt;
    tape.position.y = ATT.v - pitch;
  }
  own.scans.forEach((scan, i) => {
    scan.visible = powered;
    scan.position.y = ATT.v + ATT.h / 2 - 0.004 - (((t * 0.28 + i * 0.37) % 1) * (ATT.h - 0.008));
  });

  // The tape pointers: ALT climbs with the ship, RATE moves with how fast it climbs; both fall
  // to the foot of their tapes with the bus down.
  const alt = { docked: 0.02, lift: 0.02 + 0.2 * flight, jump: outbound ? 0.25 + 0.6 * p : 0.85 - 0.6 * p, drop: outbound ? 0.86 : 0.18, orbit: 0.88, land: 0.2 * flight }[phase] ?? 0.02;
  const rate = { docked: 0.5, lift: 0.5 + 0.3 * flight, jump: outbound ? 0.72 : 0.3, drop: outbound ? 0.58 : 0.4, orbit: 0.5, land: 0.5 - 0.22 * flight }[phase] ?? 0.5;
  for (const needle of own.needles) {
    const want = power.down ? 0 : (needle.alt ? alt : rate) + (away ? 0.008 * Math.sin(t * 3.1 + needle.seed * 1.7) : 0);
    needle.value += (want - needle.value) * Math.min(1, dt * 2.2);
    needle.pivot.position.y = needle.pivot.userData.v + (clamp(needle.value) - 0.5) * GAUGE.h * 0.84;
  }

  // The DETACH guard and toggle: open and thrown once worked, or as the ship lifts off the
  // berth; closed again once it is home, or if it never left. The guard opens before the
  // toggle is thrown, and the toggle comes back before the guard shuts.
  const guard = own.guard;
  if (guard.at !== null && phase === 'docked' && t - guard.at > 10) guard.at = null;
  if (phase === 'lift' && outbound && guard.at === null) guard.at = t;
  const released = guard.at !== null || away;
  if (released) {
    guard.open = Math.min(1, guard.open + dt / 0.3);
    if (guard.open >= 0.98) guard.thrown = Math.min(1, guard.thrown + dt / 0.3);
  } else {
    guard.thrown = Math.max(0, guard.thrown - dt / 0.3);
    if (guard.thrown <= 0.02) guard.open = Math.max(0, guard.open - dt / 0.4);
  }
  guard.hinge.rotation.x = 1.9 * smooth(guard.open);
  guard.bat.rotation.x = 0.4 - 0.9 * smooth(guard.thrown);
  own.clamps.locked.visible = !released;
  own.clamps.release.visible = released;

  // The AUTO-DOCK button: lit while the ship is brought home, and for a moment when pressed.
  const auto = own.auto;
  if (auto.homeAt !== null && phase === 'orbit' && own.settled === 'orbit' && t - auto.homeAt > 4 && t - own.dropAt > 4) auto.homeAt = null;
  const homing = auto.homeAt !== null || (away && phase !== 'orbit' && !outbound);
  const pressed = auto.at !== null && t - auto.at < 0.6;
  auto.capMat.color.set(homing || pressed ? '#FFFFFF' : '#5A5E62');

  // The docking screen by what the ship is doing.
  let view = { mode: 'locked' };
  if (auto.at !== null && auto.docked && t - auto.at < 2.2 && phase === 'docked') {
    view = { mode: 'already', blink: Math.floor((t - auto.at) * 4) % 2 === 0 };
  } else if (homing) {
    const k = approach(own, phase, t, flight);
    view = { mode: 'auto', k: Math.round(k * 40) / 40, range: Math.round(3200 * (1 - k) ** 2) };
  } else if (phase === 'docked') {
    view = { mode: released ? 'detach' : t - own.dockedAt < 6 ? 'docked' : 'locked' };
  } else if (phase === 'lift') {
    view = { mode: 'sep', range: Math.round(2 + 380 * flight) };
  } else if (phase === 'jump') {
    view = { mode: 'burn', k: Math.round(p * 40) / 40, roll: `${Math.round((roll(p) * 180) / Math.PI)} DEG` };
  } else if (phase === 'drop') {
    view = { mode: 'range', range: Math.max(0, Math.round(80 - 16 * (t - (own.dropAt ?? t)))) };
  } else if (phase === 'orbit') {
    view = { mode: 'orbit' };
  }
  repaint(own.dockScreen, JSON.stringify(view), drawDock, view);

  // The hull camera: live off the berth, its standby card on it.
  own.camera.visible = away;
  own.standby.visible = !away;

  // The COMM panel: MSG blinks amber while a session waits on the owner; TX lights red for a
  // moment after the PTT key.
  const comm = own.comm;
  comm.msgMat.color.set(drive.cloister && (t * 2.2) % 1 < 0.5 ? LAMP.amber : LAMP.dark);
  comm.txMat.color.set(comm.pttAt !== null && t - comm.pttAt < 1.5 ? LAMP.red : LAMP.dark);

  // The sessions CRT, painted again only when the sessions change.
  repaint(own.crt, sessionKey(drive), drawSessions, { sessions: drive.sessions ?? [], empty: !!drive.empty });

  // The harness of the seat the owner sits in comes over their shoulders.
  const sitting = own.sitting;
  if (drive.seated && sitting.since === null) sitting.since = t;
  if (!drive.seated) sitting.since = null;
  const sat = drive.seated && sitting.which && Math.abs(sitting.at - sitting.since) < 1.2 ? sitting.which : null;
  for (const [name, seat] of Object.entries(own.seats)) {
    seat.k = clamp(seat.k + (name === sat ? 1 : -1) * (dt / 0.6));
    const k = smooth(seat.k);
    seat.straps.position.set(seat.base.x, seat.base.y + 0.12 * k, seat.base.z + 0.06 * k);
    seat.straps.children.forEach((strap) => {
      strap.position.x = Math.sign(strap.position.x || 1) * (0.11 - 0.03 * k);
    });
  }

  // The hand controllers: the commander's grip rolls the ship through the burn and both work the
  // way in to the dock; at rest they stand upright.
  const docking = homing && phase !== 'orbit' ? 1 : 0;
  for (const { pivot, side } of own.grips) {
    const want = phase === 'jump' && outbound ? (side > 0 ? 1.6 * tilt : 0) : 0;
    const nudge = docking * 0.09 * Math.sin(t * (side > 0 ? 1.7 : 1.3) + side);
    const pull = phase === 'lift' && side > 0 ? -0.12 * flight : 0;
    pivot.rotation.z += (want + nudge * 0.6 - pivot.rotation.z) * Math.min(1, dt * 4);
    pivot.rotation.x += (pull + nudge - pivot.rotation.x) * Math.min(1, dt * 4);
  }

  // The lights: the dome lamp dims with the bus down; the window lamp is harder in flight, warm
  // and cold with the burn, and tinted by the system's sun in orbit.
  const { dome, glow } = own.lights;
  dome.intensity = DOME.power * (power.down ? 0.45 : 0.45 + 0.55 * warm);
  const flying = phase === 'docked' ? 0 : phase === 'lift' || phase === 'land' ? flight : 1;
  glow.intensity = WINDOW.rest + (WINDOW.flying - WINDOW.rest) * flying;
  glow.color.set(WINDOW.color);
  if (phase === 'orbit' && drive.sky) glow.color.lerp(own.tint.set(drive.sky), 0.55);
  if (phase === 'jump') {
    const light = shine(p, outbound);
    glow.color.lerp(own.tint.set(light.color), 0.5);
    glow.intensity *= 0.8 + light.amount;
  }
}

export function cockpit() {
  return {};
}
