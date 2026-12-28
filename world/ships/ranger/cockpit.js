// The Ranger's two flight stations, the center instrument tower and the analog docking controls.
// The cockpit shares ten aperture outlines with the hull in plan.js.
import { THREE, std, basic, box, cyl, sign, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { relief, roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { LAYOUT } from './plan.js';
import {
  mats, toggle, bar, stencil, plateOn,
  PAL, FACE, FINISH, compact, gather, tri, meshes, flatUv, sideUv, capUv, paneCorners,
} from './kit.js';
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
// Measurements
///////////////

const GAUGE = { h: 0.22 };
const MATRIX = { x: 0.0575, top: 0.37, col: 0.1, row: 0.062, cell: [0.094, 0.054] };
// The overhead on the sloping roof behind the windows; the power bank in its middle.
const OVER = { h: 0.9, ppm: 360 };
const BANK = { cols: 8, gap: 0.095, rows: [0.17, -0.05, -0.27], lamp: 0.062 };
const BUSES = [['MAIN A', 0, 1], ['MAIN B', 2, 3], ['ESS 1', 4, 4], ['ESS 2', 5, 5], ['CNTL', 6, 7]];
// A bat's two throws, the ripple's beat from one toggle to the next, and each snap.
const THROW = { up: -0.38, down: 0.38, step: 0.04, snap: 0.06 };
const TEST = 1.0;                                   // the lamp test's length, s
const WARM = 1.2;                                   // the screens warming up, s

// The pedestal between the front seats, its top and the docking panel on it.
const PED = { half: 0.22, top: 2.46, aft: 9.12, fore: 10.0, row: 9.525 };
const DOCK = { at: [0, PED.top + 0.002, 9.53], w: 0.42, h: 0.2 };
const CLAMPS = [0.0, 9.6];                          // the CLAMPS lamp
// The center tower's face, and low on it on the commander's side the plate of docking switches,
// where the pilots in 36 and 41 have their switch rows and the helm seat sees and reaches them:
// the plate's middle at room x and v up the tower, its controls laid out as on a desk, x across
// the room, y out of the plate and z up it.
const TOWER = { at: [0, 1.90, 3.13], tilt: 0.09 };
const SWITCHES = { x: 0.185, v: -0.43, w: 0.18, h: 0.17 };
const DETACH = [0.044, -0.014];                     // the guarded DETACH toggle, x and z on the plate
const AUTO = [-0.04, -0.014];                       // the AUTO-DOCK button
const CAP = 0.018;                                  // the AUTO-DOCK cap's top over the plate
// The docking screen at the pedestal's fore end, leaning back to the pilots.
const SCREEN_FACE = { at: [0, 2.545, 9.632], tilt: 0.467, w: 0.2, h: 0.12 };

// The manual docking controls: a pistol grip either side of the pedestal's fore end, the
// commander's rotation hand controller and the co-pilot's translation.
const GRIP = { x: 0.425, y: 2.53, z: 9.62 };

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

// How this room wears: a working craft kept clean, dim between its lamps.
const KEPT = { ship: 'ranger', room: 'room', ahead: 0, scale: 1.1, grime: 0.28, chips: 0, relief: 0.08, spread: 0.16, dirt: '#1D1B18', fill: 1.5 };
const worn = (material, set, setScale, setStrength, more) => wear(material, { ...KEPT, set, setScale, setStrength, ...more });

// A drawn plate lit by the room, not by itself: an enamelled face whose keys and lettering stand
// off it (`raised` draws their height), its lettering lit a little from behind, or only what
// `glow` draws.
function enamelled(map, { glow = 0.3, lamps = null, raised = null } = {}) {
  const material = std('#FFFFFF', { rough: 0.62, flat: false });
  material.map = map;
  if (glow) {
    material.emissive.set('#FFFFFF');
    material.emissiveMap = lamps ?? map;
    material.emissiveIntensity = glow;
  }
  const height = relief((raised ?? map).image, { strength: raised ? 3 : 1.1 });
  if (height) material.normalMap = height;
  return worn(material, 'plastic', 0.3, [1, 1.6, 1.4], { grime: 0.2 });
}
function printed(w, h, ppm, draws, o = {}) {
  const drawn = (draw) => draw && canvasTex(Math.round(w * ppm), Math.round(h * ppm), draw);
  return enamelled(drawn(draws.face), { ...o, lamps: drawn(draws.lamps), raised: drawn(draws.raised) });
}
function plaque(parent, w, h, draw, o) {
  const mesh = sign(parent, w, h, draw, o);
  mesh.material = enamelled(mesh.material.map);
  return mesh;
}

// A box with its edges and corners rounded to `r`.
function moulded(parent, w, h, d, r, material, x, y, z, steps = 1) {
  return shell(parent, roundedBox(w, h, d, r, steps), material, x, y, z);
}

// The same fixed to a face, without the back no eye reaches: `axis` 2 out of a panel, 1 up off a top.
function fixed(parent, w, h, d, r, material, x, y, z, steps = 1, axis = 2) {
  return shell(parent, unbacked(roundedBox(w, h, d, r, steps), axis), material, x, y, z);
}
function unbacked(geometry, axis = 2) {
  const { position, normal } = geometry.attributes;
  const [positions, normals] = [[], []];
  for (let i = 0; i < position.count; i += 3) {
    if ([0, 1, 2].every((k) => normal.getComponent(i + k, axis) < -0.05)) continue;
    positions.push(...position.array.slice(i * 3, i * 3 + 9));
    normals.push(...normal.array.slice(i * 3, i * 3 + 9));
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
}

function shell(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// The raised frame round a glass of w by h, its mouth rounded, its front at z `front`.
function bezel(parent, w, h, material, x, y, front = 0.04) {
  const ease = 0.004;
  const shape = roundOutline(new THREE.Shape(), w + 0.02, h + 0.022, 0.013);
  shape.holes.push(roundOutline(new THREE.Path(), w - 0.002, h - 0.002, 0.008));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.02, curveSegments: 3, bevelEnabled: true, bevelThickness: ease, bevelSize: ease, bevelOffset: -ease, bevelSegments: 2 });
  return shell(parent, unbacked(smoothed(geometry, 0.8)), material, x, y, front - 0.02 - ease);
}

// A lit cell's own shading: brightest in the middle, falling off to its moulded edge.
function lens(pen, x, y, w, h) {
  const glow = pen.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.15, x + w / 2, y + h / 2, Math.max(w, h) * 0.62);
  glow.addColorStop(0, 'rgba(0, 0, 0, 0)');
  glow.addColorStop(1, 'rgba(20, 12, 4, 0.55)');
  pen.fillStyle = glow;
  pen.fillRect(x, y, w, h);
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
function cellAt(i) {
  const [col, row] = [i % 3, Math.floor(i / 3)];
  return [MATRIX.x + (1 - col) * MATRIX.col, MATRIX.top - row * MATRIX.row];
}

// A lit legend as a lens with its lamp behind it: light spilt on the panel round it, a moulded face
// brightest over the lamp, ribs that spread the light, a dark edge and a gleam along the top.
function litLens(pen, x, y, w, h, tone) {
  const spill = pen.createRadialGradient(x, y, h * 0.3, x, y, w * 0.8);
  spill.addColorStop(0, `${tone}70`);
  spill.addColorStop(1, `${tone}00`);
  pen.fillStyle = spill;
  pen.fillRect(x - w * 0.8, y - w * 0.8, w * 1.6, w * 1.6);
  pen.save();
  pen.translate(x, y);
  pen.beginPath();
  roundOutline(pen, w, h, h * 0.2);
  pen.clip();
  pen.fillStyle = tone;
  pen.fillRect(-w / 2, -h / 2, w, h);
  const lamp = pen.createRadialGradient(0, 0, h * 0.1, 0, 0, w * 0.6);
  lamp.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
  lamp.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  lamp.addColorStop(0.5, 'rgba(24, 14, 4, 0)');
  lamp.addColorStop(1, 'rgba(24, 14, 4, 0.72)');
  pen.fillStyle = lamp;
  pen.fillRect(-w / 2, -h / 2, w, h);
  pen.fillStyle = 'rgba(24, 14, 4, 0.1)';
  for (let at = -w / 2; at < w / 2; at += h * 0.12) pen.fillRect(at, -h / 2, h * 0.05, h);
  pen.fillStyle = 'rgba(255, 255, 255, 0.45)';
  pen.fillRect(-w * 0.42, -h * 0.43, w * 0.84, h * 0.06);
  pen.beginPath();
  roundOutline(pen, w, h, h * 0.2);
  pen.strokeStyle = 'rgba(24, 14, 4, 0.7)';
  pen.lineWidth = h * 0.12;
  pen.stroke();
  pen.restore();
}

// The matrix lit: every cell for the lamp test, or only the live ones; or, unlit, its legends.
function drawCells(all, unlit = false) {
  const box = { x: MATRIX.x, v: MATRIX.top - 2 * MATRIX.row, w: 3 * MATRIX.col + 0.004, h: 5 * MATRIX.row + 0.004 };
  return {
    box,
    draw(pen, cw, ch) {
      pen.clearRect(0, 0, cw, ch);
      const M = (m) => (m * cw) / box.w;
      CELLS.forEach((words, i) => {
        const tone = LIVE[i] ?? (all ? (i < 3 ? LAMP.red : LAMP.amber) : null);
        if (!tone && !unlit) return;
        const [x, v] = cellAt(i);
        const [cx, cy] = [cw / 2 - M(x - box.x), ch / 2 - M(v - box.v)];
        if (!unlit) litLens(pen, cx, cy, M(MATRIX.cell[0] - 0.008), M(MATRIX.cell[1] - 0.008), tone);
        stencil(pen, words, cx, cy, M(0.0135), unlit ? '#6F6A5B' : '#1A1408');
      });
    },
  };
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
function drawScale(numbers, size = 0.07) {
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
    numbers.forEach((words, i) => text(pen, words, w * 0.36, h * (0.9 - i * 0.2), { font: `600 ${Math.round(h * size)}px ${FACE}`, color: MFD.ink, align: 'right', base: 'middle' }));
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
  const width = 0.92;
  const X = (x) => (0.5 - x / width) * cw;
  const V = (v) => (0.5 - v / OVER.h) * ch;
  const M = (m) => (m * cw) / width;
  const label = (words, x, v, size = 0.022, color = PAL.ink) => stencil(pen, words, X(x), V(v), M(size), color);
  pen.fillStyle = '#24282A';
  pen.fillRect(0, 0, cw, ch);
  plate(pen, X(0.45), V(0.43), X(-0.45), V(-0.43), '#353938');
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

}
const bankX = (i) => ((BANK.cols - 1) / 2 - i) * BANK.gap;

function drawKeys(pen, w, h) {
  plate(pen, 0, 0, w, h, '#5A5F66');
  pen.fillStyle = '#26292D';
  pen.fillRect(w * 0.04, h * 0.18, w * 0.92, h * 0.74);
  stencil(pen, 'DATA ENTRY', w / 2, h * 0.09, h * 0.09);
}

// The docking panel's plate on the pedestal: its legend, the CLAMPS lamp's and the MAN socket.
function drawDockPlate(pen, cw, ch) {
  const X = (x) => (0.5 - x / DOCK.w) * cw;
  const Z = (z) => (0.5 - (z - DOCK.at[2]) / DOCK.h) * ch;
  const M = (m) => (m * cw) / DOCK.w;
  plate(pen, 0, 0, cw, ch, '#4A4F56');
  stencil(pen, 'DOCKING', X(0), Z(9.615), M(0.018));
  stencil(pen, 'CLAMPS', X(CLAMPS[0]), Z(CLAMPS[1] - 0.04), M(0.012));
  stencil(pen, 'MAN', X(-0.17), Z(9.5), M(0.012));
  socket(pen, X(-0.17), Z(9.47), M(0.012));
}

// The docking switches' plate on the tower: the hazard stripes round the DETACH guard's base,
// and each switch's legend over it, clear of the hand controller seen from the helm seat.
function drawSwitchPlate(pen, cw, ch) {
  const X = (x) => (0.5 - x / SWITCHES.w) * cw;
  const Z = (z) => (0.5 - z / SWITCHES.h) * ch;
  const M = (m) => (m * cw) / SWITCHES.w;
  plate(pen, 0, 0, cw, ch, '#4A4F56');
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
  stencil(pen, 'DETACH', X(dx), Z(dz + 0.064), M(0.013));
  stencil(pen, 'AUTO-DOCK', X(AUTO[0]), Z(AUTO[1] + 0.064), M(0.013));
}

// A small lamp's legend, lit.
function drawLegend(words, tone) {
  return (pen, w, h) => {
    pen.fillStyle = tone;
    pen.fillRect(0, 0, w, h);
    lens(pen, 0, 0, w, h);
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

// The instruments and controls shared by the two cockpit layouts.
function buildPowerBank(still, zone, m, position) {
  const over = mount(still, position);
  const overLive = mount(zone, position);
  const width = 0.92;
  over.scale.set(0.58, 0.48, 0.58);
  overLive.scale.copy(over.scale);
  moulded(over, width + 0.02, OVER.h + 0.02, 0.05, 0.016, m.deep, 0, 0, -0.027);
  plaque(over, width, OVER.h, (pen, w, h) => drawOver(pen, w, h), { ppm: OVER.ppm, fog: false });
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

  return bank;
}

// A group on the tower's face at the switch plate's middle, turned so its x runs across the room,
// its y out of the plate and its z up it, as the pedestal's top is laid out.
function switchPlate(parent) {
  const tower = mount(parent, TOWER);
  const group = new THREE.Group();
  group.position.set(...on(SWITCHES.x, SWITCHES.v, 0.004));
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)));
  tower.add(group);
  return group;
}

function buildDocking(still, zone, m, room) {
  // The pedestal between the front seats: the keyboard, the docking panel and its screen, the
  // two hand controllers either side, and the manual docking placard on its back.
  moulded(still, PED.half * 2, 0.168, 0.044, 0.014, m.deep, 0, PED.top - 0.082, PED.aft + 0.022, 2);
  moulded(still, PED.half * 2 + 0.01, 0.012, PED.fore - PED.aft + 0.01, 0.006, m.edge, 0, PED.top - 0.006, (PED.fore + PED.aft) / 2, 2);
  plaque(still, 0.4, 0.28, drawKeys, { x: 0, y: PED.top + 0.001, z: 9.28, rx: -Math.PI / 2, rz: Math.PI, ppm: 600, fog: false });
  for (let r = 0; r < 4; r += 1) {
    for (let i = 0; i < 10; i += 1) fixed(still, 0.026, 0.012, 0.024, 0.004, m.trim, 0.144 - i * 0.032, PED.top + 0.007, 9.36 - r * 0.031, 1, 1);
  }
  plaque(still, DOCK.w, DOCK.h, drawDockPlate, { x: DOCK.at[0], y: DOCK.at[1], z: DOCK.at[2], rx: -Math.PI / 2, rz: Math.PI, ppm: 1200, fog: false });
  plaque(still, 0.38, 0.06, (pen, w, h) => {
    plate(pen, 0, 0, w, h, '#2E3237');
    stencil(pen, 'MANUAL DOCKING CONTROLS', w / 2, h / 2, h * 0.42, PAL.ink, 'center', w * 0.9);
  }, { x: 0, y: 2.36, z: PED.aft - 0.002, ry: Math.PI, ppm: 1000, fog: false });

  // The docking screen in its housing at the pedestal's fore end, leaning back to the pilots.
  const housing = mount(still, SCREEN_FACE);
  moulded(housing, SCREEN_FACE.w + 0.05, SCREEN_FACE.h + 0.06, 0.16, 0.022, m.trim, 0, 0, -0.082, 3);
  bezel(housing, SCREEN_FACE.w, SCREEN_FACE.h, m.edge, 0, 0, 0.008);
  const dockLive = mount(zone, SCREEN_FACE);
  const dockScreen = display(dockLive, SCREEN_FACE.w, SCREEN_FACE.h, 1500, 0, 0, 0.002);

  // The switch plate on the tower, and on it the DETACH toggle under its red-and-black striped
  // guard, hinged at its top edge.
  const plateStill = switchPlate(room.still);
  const plateLive = switchPlate(room.zone);
  moulded(plateStill, SWITCHES.w + 0.012, 0.012, SWITCHES.h + 0.012, 0.005, m.edge, 0, -0.004, 0, 2);
  plaque(plateStill, SWITCHES.w, SWITCHES.h, drawSwitchPlate, { x: 0, y: 0.0025, z: 0, rx: -Math.PI / 2, rz: Math.PI, ppm: 1200, fog: false });
  const guardHinge = new THREE.Group();
  guardHinge.position.set(DETACH[0], 0.068, DETACH[1] + 0.0375);
  plateLive.add(guardHinge);
  const stripes = std('#FFFFFF', { rough: 0.6 });
  stripes.map = canvasTex(64, 64, drawStripes);
  box(guardHinge, 0.052, 0.006, 0.075, stripes, 0, 0, -0.0375, false);
  for (const side of [-1, 1]) box(guardHinge, 0.005, 0.064, 0.075, stripes, side * 0.0235, -0.032, -0.0375, false);
  compact(guardHinge);
  cyl(plateStill, 0.005, 0.005, 0.06, m.frame, DETACH[0], 0.068, DETACH[1] + 0.0375, 6, false).rotation.z = Math.PI / 2;
  const detachBat = toggle(plateLive, DETACH[0], 0.004, DETACH[1], -Math.PI / 2, m);
  detachBat.rotation.x = 0.4;
  reach(plateLive, 'ranger-detach', 0.07, 0.09, 0.1, DETACH[0], 0.04, DETACH[1]);

  // The AUTO-DOCK push-button beside it, and on the pedestal the CLAMPS lamp: LOCKED green,
  // RELEASE amber.
  moulded(plateStill, 0.056, 0.014, 0.056, 0.005, m.trim, AUTO[0], 0.007, AUTO[1], 2);
  const capMat = painted(0.044, 0.044, 1400, drawLegend('AUTO\nDOCK', '#FFFFFF'));
  const cap = box(plateLive, 0.044, 0.012, 0.044, m.edge, AUTO[0], CAP, AUTO[1], false);
  const capTop = face(cap, 0.044, 0.044, capMat, 0, 0.0065, 0);
  capTop.rotation.set(-Math.PI / 2, 0, Math.PI);
  reach(plateLive, 'ranger-autodock', 0.07, 0.05, 0.07, AUTO[0], 0.02, AUTO[1]);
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
  const gripMat = worn(std('#24272B', { rough: 0.6, flat: false }), 'grit', 0.3, [0.6, 1.8, 1.2], { mirror: 0.2 });
  const grips = [];
  for (const side of [1, -1]) {
    bar(still, [side * PED.half, PED.top - 0.04, GRIP.z - 0.12], [side * GRIP.x, GRIP.y - 0.04, GRIP.z], 0.04, m.trim);
    box(still, 0.08, 0.05, 0.1, m.trim, side * GRIP.x, GRIP.y - 0.03, GRIP.z, false);
    cyl(still, 0.045, 0.05, 0.02, gripMat, side * GRIP.x, GRIP.y, GRIP.z, 24, false);
    const pivot = new THREE.Group();
    pivot.position.set(side * GRIP.x, GRIP.y + 0.01, GRIP.z);
    zone.add(pivot);
    const handle = cyl(pivot, 0.024, 0.03, 0.15, gripMat, 0, 0.075, 0.012, 20, false);
    handle.rotation.x = 0.28;
    moulded(pivot, 0.05, 0.035, 0.07, 0.015, gripMat, 0, 0.155, 0.04, 2);
    box(pivot, 0.012, 0.012, 0.016, m.frame, 0, 0.18, 0.055, false);
    box(pivot, 0.01, 0.03, 0.012, m.frame, 0, 0.115, 0.05, false);
    compact(pivot);
    grips.push({ pivot, side });
  }

  return {
    dockScreen, clamps, grips,
    guard: { hinge: guardHinge, bat: detachBat, open: 0, thrown: 0, count: 0, at: null },
    auto: { cap, capMat, count: 0, at: null, docked: false, homeAt: null },
  };
}

function buildHullCamera(panel, live, { x, v, w, h }, rim) {
  fixed(panel, w + 0.03, h + 0.03, 0.02, 0.008, rim, ...on(x, v, 0.004), 2);
  bezel(panel, w, h, rim, ...on(x, v, 0.021));
  const camera = face(live, w, h, basic('#0A0F12', { fog: false }), ...on(x, v, 0.016));
  camera.userData.outside = 'screen';
  camera.visible = false;
  const standby = face(live, w, h, painted(w, h, 1000, drawStandby), ...on(x, v, 0.0155));

  return { camera, standby };
}

function buildComms(live, m, positions) {
  const needleMat = basic('#F2F0E6', { fog: false });
  const knob = new THREE.Group();
  knob.position.set(...on(...positions.knob, 0));
  live.add(knob);
  cyl(knob, 0.026, 0.03, 0.024, m.trim, 0, 0, 0.012, 24, false).rotation.x = Math.PI / 2;
  box(knob, 0.006, 0.024, 0.004, needleMat, 0, 0.013, 0.025, false);
  const ptt = moulded(live, 0.07, 0.042, 0.02, 0.006, m.edge, ...on(...positions.ptt, 0.012), 2);
  const txMat = basic(LAMP.dark, { fog: false });
  const msgMat = basic(LAMP.dark, { fog: false });
  box(live, 0.036, 0.022, 0.006, txMat, ...on(...positions.tx, 0.004), false);
  box(live, 0.036, 0.022, 0.006, msgMat, ...on(...positions.msg, 0.004), false);
  const comms = new THREE.Group();
  comms.name = 'ranger-comms';
  comms.position.set(...on(...positions.knob, 0.02));
  live.add(comms);
  reach(comms, 'ranger-comms-knob', 0.09, 0.09, 0.07, 0, 0, 0);
  reach(live, 'ranger-ptt', 0.1, 0.07, 0.05, ...on(...positions.ptt, 0.015));

  return { comms, knob, ptt, txMat, msgMat, clicks: 0, count: 0, pttAt: null, pttCount: 0 };
}

function cockpitSystems(instruments) {
  return {
    ...instruments,
    now: 0,
    last: null,
    power: { down: false, at: -Infinity, count: 0 },
    level: 1,
    sitting: { which: null, at: -Infinity, since: null },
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
  sit('cooper', LAYOUT.seats.cooper, "Cooper's seat: sit and fly", true),
  sit('brand', LAYOUT.seats.brand, "Brand's seat: sit", false),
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
      own.auto.cap.position.y = CAP - 0.004 * Math.sin(Math.PI * p);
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
    tape.position.y = tape.userData.v - pitch;
  }
  own.scans.forEach((scan, i) => {
    scan.visible = powered;
    scan.position.y = scan.userData.v + (scan.userData.height - 0.008) * (0.5 - (t * 0.28 + i * 0.37) % 1);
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
  const { dome, glow, consoles, domeSpec, windowSpec } = own.lights;
  dome.intensity = domeSpec.power * (power.down ? 0.45 : 0.45 + 0.55 * warm);
  consoles.intensity = CONSOLES.power * (power.down ? 0.45 : 0.45 + 0.55 * warm);
  const flying = phase === 'docked' ? 0 : phase === 'lift' || phase === 'land' ? flight : 1;
  glow.intensity = windowSpec.rest + (windowSpec.flying - windowSpec.rest) * flying;
  glow.color.set(windowSpec.color);
  if (phase === 'orbit' && drive.sky) glow.color.lerp(own.tint.set(drive.sky), 0.55);
  if (phase === 'jump') {
    const light = shine(p, outbound);
    glow.color.lerp(own.tint.set(light.color), 0.5);
    glow.intensity *= 0.8 + light.amount;
  }
}

const COCKPIT_AFT = LAYOUT.joins.cockpit;
const DECK = LAYOUT.deck;
const PILOT_PANEL = { z: 3.34, y: 1.50, w: 0.88, h: 0.32 };
const STERN_DOME = { color: '#FFF0D7', at: [0, 2.42, 1.27], power: 3.1, reach: 3.9 };
// The low lamp between the seats, on the consoles, the wells under them and the lining by the front
// windows. Three lamps here and no more: with the cabin's three and the stern's four that is all a
// room lights at once (POOL in world/cabin.js), and an eleventh would put out one in the airlock.
const CONSOLES = { color: '#E6E6DE', at: [0, 1.5, 1.98], power: 2, reach: 4.4, decay: 0.9 };
const STERN_WINDOW = { color: '#D7E8FF', at: [0, 2.38, 3.45], rest: 1.9, flying: 4.1, reach: 3.8 };

function flightDeckMaterials() {
  const m = mats();
  const finish = (color, rough, metal = 0) => std(color, { rough, metal, flat: false });
  m.wall.color.set('#77756C');
  m.roof = m.wall.clone();
  m.roof.color.set('#484A48');
  for (const lining of [m.wall, m.roof]) {
    lining.normalMap = lining.map.userData.pads ?? null;
    worn(lining, 'canvas', 0.16, [0.7, 1.5, 1]);
  }
  // Moulded enamel on what is painted, brushed metal on what the hand and foot wear bare.
  const enamel = (color, rough, metal = 0) => worn(finish(color, rough, metal), 'plastic', 0.4, [1.4, 3, 1.8], { mirror: 0.3 });
  const brushed = (color, rough, metal) => worn(finish(color, rough, metal), 'metal', 0.3, [1, 2, 1.8], { mirror: 0.5 });
  m.rim = worn(finish('#625D52', 0.88), 'leather', 0.35, [0.7, 3.5, 1.4]);
  m.reveal = enamel('#4A5253', 0.59, 0.12);
  m.gasket = worn(finish('#262A2C', 0.72), 'grit', 0.4, [0.5, 1.4, 1]);
  m.deck = worn(finish('#777976', 0.7, 0.25), 'plate', 0.5, [0.8, 2.2, 1.4], { mirror: 0.3, grime: 0.4 });
  // The aisle is perforated tread, in the colour its drawn grid came to.
  m.floor = worn(finish('#33373C', 0.8, 0.2), 'walkway', 0.4, [0.35, 2, 1.2], { grime: 0.2 });
  m.deep = enamel('#303638', 0.8);
  m.trim = enamel('#24282B', 0.6, 0.1);
  m.edge = brushed('#576062', 0.48, 0.3);
  m.frame = brushed('#717B7D', 0.42, 0.4);
  m.shell = worn(finish('#2C3136', 0.5, 0.05), 'leather', 0.3, [1, 3.5, 1.6], { mirror: 0.3 });
  m.cushion = worn(finish('#2B2F35', 0.85), 'canvas', 0.12, [1, 2.2, 1]);
  m.strap = worn(finish('#161B20', 0.92), 'canvas', 0.08, [1, 2, 1]);
  m.pack = worn(finish('#6C2B20', 0.87), 'canvas', 0.14, [1, 2.4, 1], { grime: 0.35 });
  m.packEdge = worn(finish('#5C251C', 0.82), 'canvas', 0.14, [1, 2.4, 1], { grime: 0.35 });
  m.tape = worn(finish('#A2947F', 0.9), 'canvas', 0.08, [1, 2, 1]);
  m.tube = basic('#FFFFFF', { fog: false });
  m.tube.map = canvasTex(64, 256, drawTube);
  m.tray = printed(0.072, 0.7, 700, { face: (pen, w, h) => { pen.fillStyle = '#8F897C'; pen.fillRect(0, 0, w, h); }, lamps: drawTray }, { glow: 0.8 });
  m.lid = printed(LIDS.w * 2, LIDS.h * 2, 880, { face: drawLids(false), raised: drawLids(true) }, { glow: 0 });
  m.smoke = worn(finish('#1D1B18', 0.55), 'plastic', 0.3, [0.5, 0.4, 0.4], { grime: 0.1 });
  m.amber = basic('#FFC977', { fog: false });
  // Lit caps are lenses: coloured plastic with the lamp behind it.
  const cap = (color, glow, ei) => worn(std(color, { rough: 0.35, flat: false, emissive: glow, ei }), 'plastic', 0.3, [0.5, 1, 1], { grime: 0.1, mirror: 0.3 });
  m.amberCap = cap('#8A5F28', '#FFB860', 0.5);
  m.redCap = cap('#7E2A18', '#EE4A24', 0.7);
  m.greenCap = cap('#66794F', '#BFE09A', 0.62);
  return m;
}

const reflect = (side, points) => points.map(([x, y, z]) => [side * x, y, z]);
const blend = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);

const ARC = 4;                                      // the faces a window surround turns a corner in
function quad(sets, name, material, [a, b, c, d], normal, uv) {
  tri(sets, name, material, a, b, c, normal, uv);
  tri(sets, name, material, a, c, d, normal, uv);
}

// The quilted facets open around the exact hull corners. Fair a padded surround onto each
// facet, then step down through a metal reveal and a narrow gasket to the pane.
function fitPane(zone, still, sets, m, id, outer, normal, uv, lining) {
  const pane = LAYOUT.panes[id];
  const port = id.startsWith('port-');
  const corners = port ? pane : [...pane].reverse();
  const centre = corners.reduce((sum, point) => sum.add(new THREE.Vector3(...point)), new THREE.Vector3()).multiplyScalar(0.25);
  const inside = new THREE.Vector3(...normal).normalize();
  const rounded = paneCorners(corners, 0.16);
  // The surround turns its corners in ARC faces along the curve the pane's three points lie on;
  // the gasket's inner edge keeps to the pane's own outline, which the hull is cut to.
  const at = Array.from({ length: ARC + 1 }, (_, k) => k / ARC);
  const curve = corners.flatMap((corner, i) => {
    const [a, b] = [rounded[i * 3], rounded[i * 3 + 2]];
    return at.map((t) => blend(blend(a, corner, t), blend(corner, b, t), t));
  });
  const mouth = corners.flatMap((corner, i) => {
    const [a, mid, b] = rounded.slice(i * 3, i * 3 + 3);
    return at.map((t) => (t < 0.5 ? blend(a, mid, t * 2) : blend(mid, b, t * 2 - 1)));
  });
  const rim = (spread, depth) => curve.map((corner) => {
    const point = new THREE.Vector3(...corner);
    const radial = point.clone().sub(centre);
    radial.addScaledVector(inside, -radial.dot(inside)).normalize();
    return point.addScaledVector(radial, spread).addScaledVector(inside, depth).toArray();
  });
  const throat = rim(0.010, 0.015);
  const lip = rim(0.051, 0.066);
  // The padded roll from the reveal out to the lining.
  const roll = [[0.051, 0.066], [0.060, 0.079], [0.076, 0.086], [0.093, 0.082], [0.110, 0.066], [0.121, 0.039]].map(([spread, depth]) => rim(spread, depth));
  const pad = roll.at(-1);
  const outline = outer.flatMap((point, i) => {
    const before = outer[(i + outer.length - 1) % outer.length];
    const after = outer[(i + 1) % outer.length];
    const [from, to] = [blend(point, before, 0.16), blend(point, after, 0.16)];
    return at.map((t) => (t < 0.5 ? blend(from, point, t * 2) : blend(point, to, t * 2 - 1)));
  });
  const tube = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), inside);
  for (let i = 0; i < curve.length; i += 1) {
    const j = (i + 1) % curve.length;
    quad(sets, 'gasket', m.gasket, [mouth[i], mouth[j], throat[j], throat[i]], normal, uv);
    quad(sets, 'reveal', m.reveal, [throat[i], throat[j], lip[j], lip[i]], normal, uv);
    for (let k = 1; k < roll.length; k += 1) quad(sets, 'rim', m.rim, [roll[k - 1][i], roll[k - 1][j], roll[k][j], roll[k][i]], normal, uv);
    quad(sets, lining, m[lining], [pad[i], pad[j], outline[j], outline[i]], normal, uv);
    if (i % at.length !== ARC) continue;
    const count = Math.ceil(new THREE.Vector3(...lip[i]).distanceTo(new THREE.Vector3(...lip[j])) / 0.25);
    for (let k = 0; k < count; k += 1) {
      const pos = blend(lip[i], lip[j], (k + 0.5) / count).map((value, axis) => value + inside.getComponent(axis) * 0.007);
      cyl(still, 0.008, 0.009, 0.005, m.frame, ...pos, 8, false).quaternion.copy(tube);
    }
  }
  const aperture = new Map();
  const mid = centre.toArray();
  for (let i = 0; i < rounded.length; i += 1) {
    tri(aperture, id, m.pane, mid, rounded[i], rounded[(i + 1) % rounded.length], normal, uv);
  }
  const [glass] = meshes(zone, aperture, false);
  glass.name = id;
  glass.userData.outside = 'window';
}

function deckLiner(zone, still, m) {
  const sets = new Map();
  const up = [0, -1, 0];
  const fore = [0, 0.08, -1];
  for (const side of [1, -1]) {
    const prefix = side > 0 ? 'port-' : 'starboard-';
    const shoulder = [
      [[0, 2.72, COCKPIT_AFT], [1.08, 2.73, COCKPIT_AFT]],
      [[0, 2.82, 1.9], [1.12, 2.71, 1.90]],
      [[0, 2.73, 2.92], [1.11, 2.68, 2.95]],
      [[0, 2.00, 3.94], [1.27, 2.02, 3.94]],
    ];
    const roof = ['roof-aft', 'roof-fore', 'front-high'];
    roof.forEach((id, i) => {
      const [a, b] = shoulder[i];
      const [d, c] = shoulder[i + 1];
      fitPane(zone, still, sets, m, prefix + id, reflect(side, [a, b, c, d]), i < 2 ? up : [0, -1, -1], flatUv, 'roof');
    });
    const sideNormal = [-side, -0.47, 0];
    const sideAft = [1.54, 1.89, COCKPIT_AFT];
    const sideMid = [1.57, 1.89, 1.9];
    const sideFore = [1.56, 1.89, 3.94];
    quad(sets, 'wall', m.wall, reflect(side, [shoulder[0][1], sideAft, sideMid, shoulder[1][1]]), sideNormal, sideUv);
    const surround = [shoulder[1][1], sideMid, sideFore, shoulder[3][1]];
    fitPane(zone, still, sets, m, prefix + 'shoulder', reflect(side, surround), sideNormal, sideUv, 'wall');
    // The lower wall bends where the shoulder over it does, and runs on to the front lining, so the
    // two quilts meet along one seam with nothing dark showing between.
    const footMid = [1.55, DECK, 1.9];
    const footFore = [1.56, DECK, 4.08];
    quad(sets, 'wall', m.wall, reflect(side, [sideAft, [1.54, DECK, COCKPIT_AFT], footMid, sideMid]), [-side, 0, 0], sideUv);
    quad(sets, 'wall', m.wall, reflect(side, [sideMid, footMid, footFore, sideFore]), [-side, 0, 0], sideUv);
    tri(sets, 'wall', m.wall, ...reflect(side, [sideFore, footFore, [1.56, 1.40, 4.08]]), [-side, 0, 0], sideUv);
    const low = [[0, 2.0, 3.94], [1.27, 2.02, 3.94], [1.56, 1.40, 4.08], [0, 1.40, 4.08]];
    fitPane(zone, still, sets, m, prefix + 'front-low', reflect(side, low), fore, capUv, 'wall');
    quad(sets, 'wall', m.wall, reflect(side, [low[3], low[2], [1.56, DECK, 4.08], [0, DECK, 4.08]]), fore, capUv);
    tri(sets, 'wall', m.wall, ...reflect(side, [shoulder[3][1], sideFore, low[2]]), [-side, 0, -1], capUv);

    for (const [z, y] of [[0.67, 2.66], [1.90, 2.72], [2.92, 2.63]]) {
      const a = [side * 0.25, y - 0.02, z];
      const b = [side * 0.99, y - 0.072, z - 0.04];
      tubeLamp(still, m, a, b, [0, -1, 0]);
    }
    // The wall's own lamp, its tray flat on the quilt.
    tubeLamp(still, m, [side * 1.424, 2.056, 1.99], [side * 1.424, 2.026, 2.46], [-side * 0.86, -0.51, 0]);
    bar(still, [side * 1.50, 1.54, COCKPIT_AFT], [side * 1.51, 1.54, 3.87], 0.043, m.edge);
    bar(still, [side * 1.51, DECK + 0.025, COCKPIT_AFT], [side * 1.53, DECK + 0.025, 4.06], 0.052, m.trim);
  }
  for (const mesh of meshes(still, sets, false)) mesh.geometry = smoothed(mesh.geometry, 0.9);

  box(still, 3.10, 0.071, 4.08 - COCKPIT_AFT + 0.04, m.floor, 0, DECK - 0.0795, (COCKPIT_AFT - 0.04 + 4.08) / 2, false);   // 4 cm of overlap aft, so no ray slips down the seam with the cabin's floor
  box(still, 3.10, 0.035, 0.15, m.deck, 0, DECK - 0.0195, COCKPIT_AFT + 0.075, false);
  for (let i = 0; i < 8; i += 1) {
    const z = COCKPIT_AFT + 0.225 + i * 0.45;
    for (const side of [-1, 1]) {
      box(still, 0.31, 0.025, 0.44, m.floor, side * 0.16, DECK - 0.015, z, false);
      box(still, 0.042, 0.02, 0.44, m.edge, side * 0.337, DECK - 0.013, z, false);
    }
  }
  for (const side of [-1, 1]) {
    [0.73, 1.31, 1.89, 2.47, 3.05, 3.62].forEach((z, i) => deckWell(still, m, side, z, (i + (side > 0 ? 0 : 2)) % 4));
  }
}

// A strip lamp from `a` to `b` that shines toward `out`: a pale tray, the tube before it in two
// clips, a metal ferrule at each end and the moulded holders it hangs by.
function tubeLamp(parent, m, a, b, out) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const long = from.distanceTo(to);
  const along = to.clone().sub(from).normalize();
  const front = new THREE.Vector3(...out);
  front.addScaledVector(along, -front.dot(along)).normalize();
  const lamp = new THREE.Group();
  lamp.position.copy(from).lerp(to, 0.5);
  lamp.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along.clone().cross(front), along, front));
  parent.add(lamp);
  cyl(lamp, 0.016, 0.016, long, m.tube, 0, 0, 0, 16, false);
  fixed(lamp, 0.086, long - 0.03, 0.014, 0.006, m.edge, 0, 0, -0.033);
  face(lamp, 0.072, long - 0.06, m.tray, 0, 0, -0.0255);
  for (const side of [-1, 1]) {
    fixed(lamp, 0.013, long - 0.03, 0.026, 0.005, m.edge, side * 0.0405, 0, -0.022);
    cyl(lamp, 0.0185, 0.0185, 0.022, m.frame, 0, side * (long / 2 - 0.036), 0, 16, false);
    cyl(lamp, 0.0178, 0.0178, 0.007, m.edge, 0, side * long * 0.24, 0, 16, false);
    box(lamp, 0.012, 0.007, 0.022, m.edge, 0, side * long * 0.24, -0.018, false);
    moulded(lamp, 0.062, 0.05, 0.06, 0.018, m.edge, 0, side * long / 2, -0.008);
  }
}

// The tube's glow: whitest where it faces out, warmer round its sides and toward its ends, where
// the glass has darkened.
function drawTube(pen, w, h) {
  const round = pen.createLinearGradient(0, 0, w, 0);
  for (const [at, tone] of [[0, '#FFF9EE'], [0.14, '#FFF0D5'], [0.25, '#EBCB9C'], [0.5, '#E3BE8B'], [0.75, '#EBCB9C'], [0.86, '#FFF0D5'], [1, '#FFF9EE']]) round.addColorStop(at, tone);
  pen.fillStyle = round;
  pen.fillRect(0, 0, w, h);
  const ends = pen.createLinearGradient(0, 0, 0, h);
  for (const [at, tone] of [[0, 'rgba(60, 38, 20, 0.85)'], [0.07, 'rgba(150, 100, 56, 0.4)'], [0.18, 'rgba(190, 140, 90, 0)'], [0.82, 'rgba(190, 140, 90, 0)'], [0.93, 'rgba(150, 100, 56, 0.4)'], [1, 'rgba(60, 38, 20, 0.85)']]) ends.addColorStop(at, tone);
  pen.fillStyle = ends;
  pen.fillRect(0, 0, w, h);
}

// What the tube throws on its tray: strongest behind it, gone at the ends.
function drawTray(pen, w, h) {
  const across = pen.createLinearGradient(0, 0, w, 0);
  for (const [at, tone] of [[0, '#3A2F20'], [0.3, '#A98B62'], [0.5, '#E2C08D'], [0.7, '#A98B62'], [1, '#3A2F20']]) across.addColorStop(at, tone);
  pen.fillStyle = across;
  pen.fillRect(0, 0, w, h);
  const ends = pen.createLinearGradient(0, 0, 0, h);
  for (const [at, dark] of [[0, 0.95], [0.22, 0], [0.78, 0], [1, 0.95]]) ends.addColorStop(at, `rgba(0, 0, 0, ${dark})`);
  pen.fillStyle = ends;
  pen.fillRect(0, 0, w, h);
}

function roundOutline(path, wide, high, radius, offset = 0) {
  const [w, h] = [wide / 2, high / 2];
  const [l, r] = [offset - w, offset + w];
  path.moveTo(l + radius, -h);
  path.lineTo(r - radius, -h);
  path.quadraticCurveTo(r, -h, r, -h + radius);
  path.lineTo(r, h - radius);
  path.quadraticCurveTo(r, h, r - radius, h);
  path.lineTo(l + radius, h);
  path.quadraticCurveTo(l, h, l, h - radius);
  path.lineTo(l, -h + radius);
  path.quadraticCurveTo(l, -h, l + radius, -h);
  return path;
}

// The lids down in the deck wells, four to a sheet: a slotted panel with its name, a quarter-turn
// screw at each corner and a hollow for the pull. `raised` draws them as height.
const LIDS = { w: 0.576, h: 0.382, names: ['ECS LOOP', 'BUS TIE A', 'AVIONICS', 'O2 FEED'] };
function drawLids(raised) {
  return (pen, cw, ch) => {
    const [w, h] = [cw / 2, ch / 2];
    LIDS.names.forEach((name, i) => {
      const [x, y] = [(i % 2) * w, Math.floor(i / 2) * h];
      const block = (l, t, wide, high, tone, r = 0) => {
        pen.fillStyle = tone;
        pen.save();
        pen.translate(x + (l + wide / 2) * w, y + (t + high / 2) * h);
        pen.beginPath();
        roundOutline(pen, wide * w, high * h, Math.max(1, r * h));
        pen.fill();
        pen.restore();
      };
      pen.fillStyle = raised ? '#808080' : '#33393B';
      pen.fillRect(x, y, w, h);
      block(0.055, 0.08, 0.89, 0.84, raised ? '#B4B4B4' : '#41484A', 0.12);
      for (const top of [0.17, 0.62]) {
        for (let k = 0; k < 15; k += 1) block(0.13 + k * 0.051, top, 0.024, 0.21, raised ? '#101010' : '#101314', 0.028);
      }
      block(0.38, 0.425, 0.24, 0.15, raised ? '#202020' : '#15191A', 0.05);
      block(0.11, 0.45, 0.22, 0.1, raised ? '#D0D0D0' : '#A9A698', 0.01);
      if (!raised) stencil(pen, name, x + w * 0.22, y + h * 0.502, h * 0.062, '#24282B', 'center', w * 0.19);
    });
  };
}

function deckWell(parent, m, side, z, name) {
  const offset = -side * 0.132;
  const plate = roundOutline(new THREE.Shape(), 1.15, 0.573, 0.012);
  plate.holes.push(roundOutline(new THREE.Path(), 0.634, 0.441, 0.073, offset));
  const skin = new THREE.Mesh(new THREE.ShapeGeometry(plate, 5), m.deck);
  skin.position.set(side * 0.932, DECK - 0.003, z);
  skin.rotation.x = -Math.PI / 2;
  parent.add(skin);

  const lip = 0.004;
  const rim = roundOutline(new THREE.Shape(), 0.637, 0.444, 0.073);
  rim.holes.push(roundOutline(new THREE.Path(), 0.567, 0.373, 0.067));
  const ring = new THREE.ExtrudeGeometry(rim, { depth: 0.018 - 2 * lip, bevelEnabled: true, bevelThickness: lip, bevelSize: lip, bevelOffset: -lip, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, lip);
  const reveal = new THREE.Mesh(unbacked(smoothed(ring, 0.9)), m.edge);
  reveal.position.set(side * 0.8, DECK - 0.026, z);
  reveal.rotation.x = -Math.PI / 2;
  parent.add(reveal);
  const lid = new THREE.Group();
  lid.position.set(side * 0.8, DECK - 0.021, z);
  lid.rotation.set(-Math.PI / 2, 0, Math.PI);
  parent.add(lid);
  const sheet = new THREE.ShapeGeometry(roundOutline(new THREE.Shape(), LIDS.w, LIDS.h, 0.07), 5);
  const { position, uv } = sheet.attributes;
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, (position.getX(i) / LIDS.w + 0.5 + (name % 2)) / 2, (position.getY(i) / LIDS.h + 1.5 - Math.floor(name / 2)) / 2);
  }
  shell(lid, sheet, m.lid, 0, 0, 0);
  fixed(lid, 0.112, 0.016, 0.012, 0.005, m.frame, 0, 0, 0.004);
  for (const x of [-0.233, 0.233]) {
    for (const y of [-0.13, 0.13]) cyl(lid, 0.011, 0.012, 0.006, m.frame, x, y, 0.002, 12, false).rotation.x = Math.PI / 2;
  }
  for (const x of [0.46, 1.14, 1.32, 1.40]) box(parent, 0.009, 0.009, 0.5, m.reveal, side * x, DECK - 0.006, z, false);
}

// Rounded equipment shells and upholstery, standardized on a local front face: `bevel` is how far
// they stand past wide by high all round, and their edges turn over a wider roll within that.
function softBox(parent, wide, high, depth, radius, material, x, y, z, bevel = 0.006) {
  const roll = Math.min(bevel * 2.5, depth * 0.42, radius + bevel - 0.004);
  const inset = 2 * (bevel - roll);
  const shape = roundOutline(new THREE.Shape(), wide + inset, high + inset, radius + bevel - roll);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - roll * 2, curveSegments: 4, bevelEnabled: true, bevelSegments: 3, bevelSize: roll, bevelThickness: roll,
  });
  geometry.translate(0, 0, -depth / 2 + roll);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// Equipment plates have their own mouth, bevel and fasteners. The same metal catches
// light on the instrument banks, laptop hinges and mounting rails.
function readout(parent, m, width, height, x, y, draw) {
  fixed(parent, width + 0.03, height + 0.033, 0.039, 0.013, m.edge, x, y, -0.002, 2);
  bezel(parent, width, height, m.trim, x, y);
  const material = painted(width, height, 850, draw);
  face(parent, width, height, material, x, y, 0.034);
  return material;
}

function drawTelemetry(label, seed) {
  return (pen, w, h) => {
    const back = pen.createLinearGradient(0, 0, w, h);
    back.addColorStop(0, '#10272C');
    back.addColorStop(1, '#071115');
    pen.fillStyle = back;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#69B5BB';
    pen.lineWidth = Math.max(1, h * 0.008);
    pen.strokeRect(w * 0.027, h * 0.035, w * 0.946, h * 0.93);
    stencil(pen, label, w * 0.08, h * 0.106, h * 0.075, '#B4EFF2', 'left', w * 0.8);
    pen.fillStyle = '#36747C';
    pen.fillRect(w * 0.055, h * 0.173, w * 0.89, h * 0.011);
    const top = h * 0.23;
    const span = h * 0.63;
    const start = w * 0.085;
    const length = w * 0.83;
    if (seed % 3 === 0) {
      for (let row = 0; row < 7; row += 1) {
        const y = top + span * (row + 0.5) / 7;
        stencil(pen, ['PRI', 'SEC', 'VLV', 'PRS', 'GYR', 'CMD', 'REF'][row], start, y, h * 0.06, '#9CD1D5', 'left', w * 0.22);
        for (let col = 0; col < 4; col += 1) {
          pen.fillStyle = (row + col + seed) % 7 ? '#68AEB7' : '#D6E79D';
          pen.fillRect(w * (0.32 + col * 0.154), y - h * 0.021, w * (0.033 + 0.08 * hash(seed * 9 + col + row * 4)), h * 0.043);
        }
      }
    } else if (seed % 3 === 1) {
      pen.strokeStyle = '#305760';
      for (let row = 0; row < 5; row += 1) pen.strokeRect(start, top + row * span / 5, length, span / 5);
      for (let col = 1; col < 6; col += 1) pen.strokeRect(start + col * length / 6, top, 0, span);
      pen.strokeStyle = '#93EDF1';
      pen.lineWidth *= 2;
      pen.beginPath();
      for (let i = 0; i < 16; i += 1) {
        const x = start + i * length / 15;
        const y = top + span * (0.58 - 0.18 * Math.sin(i * 0.62 + seed) - 0.27 * hash(i + seed));
        if (i === 0) pen.moveTo(x, y); else pen.lineTo(x, y);
      }
      pen.stroke();
    } else {
      const r = span * 0.41;
      const c = [w * 0.41, top + span / 2];
      pen.strokeStyle = '#81D3D9';
      pen.beginPath();
      pen.arc(...c, r, 0, TAU);
      pen.ellipse(...c, r * 0.42, r, 0, 0, TAU);
      pen.moveTo(c[0] - r, c[1]);
      pen.lineTo(c[0] + r, c[1]);
      pen.stroke();
      for (let row = 0; row < 6; row += 1) {
        pen.fillStyle = row === 4 ? '#F9C46E' : '#89BEC4';
        pen.fillRect(w * 0.72, top + row * span / 6, w * (0.12 + 0.08 * hash(seed + row)), h * 0.034);
      }
    }
    pen.fillStyle = '#7BBAC0';
    pen.fillRect(start, h * 0.908, w * 0.27, h * 0.011);
    pen.fillRect(w * 0.72, h * 0.908, w * 0.18, h * 0.011);
  };
}

// A relay panel: four named rows of six keys, some lit. Its face is drawn, its lit keys and
// lettering drawn again for what shines, and its keys' height for how they stand off it.
const RELAYS = ['SYS', 'ECS', 'PWR', 'AUX'];
function eachRelay(w, h, seed, cell) {
  const wide = w * 0.107;
  for (let r = 0; r < RELAYS.length; r += 1) {
    const y = (0.3 + r * 0.17) * h;
    for (let i = 0; i < 6; i += 1) cell(w * 0.28 + wide * i, y - h * 0.047, wide * 0.77, h * 0.094, (2 * r + i + seed) % 5 === 0);
  }
}
function relayNames(pen, w, h, label, seed) {
  stencil(pen, label, w / 2, h * 0.12, h * 0.12, '#DDD4BE', 'center', w * 0.74);
  for (let r = 0; r < RELAYS.length; r += 1) stencil(pen, RELAYS[(r + seed) % RELAYS.length], w * 0.09, (0.3 + r * 0.17) * h, h * 0.085, '#CCC2AA', 'left', w * 0.16);
}
function relayPanel(parent, m, w, h, ppm, label, seed, x, y, z) {
  const material = printed(w, h, ppm, {
    face(pen, cw, ch) {
      plate(pen, 0, 0, cw, ch, '#4A514F');
      relayNames(pen, cw, ch, label, seed);
      eachRelay(cw, ch, seed, (l, t, kw, kh, on) => {
        pen.fillStyle = '#101414';
        pen.fillRect(l, t, kw, kh);
        pen.fillStyle = on ? '#B88B45' : '#6C766A';
        pen.fillRect(l + kw * 0.09, t + kh * 0.14, kw * 0.82, kh * 0.72);
      });
    },
    lamps(pen, cw, ch) {
      pen.fillStyle = '#000000';
      pen.fillRect(0, 0, cw, ch);
      pen.globalAlpha = 0.4;
      relayNames(pen, cw, ch, label, seed);
      pen.globalAlpha = 1;
      eachRelay(cw, ch, seed, (l, t, kw, kh, on) => {
        if (!on) return;
        pen.fillStyle = '#FFC766';
        pen.fillRect(l + kw * 0.09, t + kh * 0.14, kw * 0.82, kh * 0.72);
        lens(pen, l + kw * 0.09, t + kh * 0.14, kw * 0.82, kh * 0.72);
      });
    },
    raised(pen, cw, ch) {
      pen.fillStyle = '#7A7A7A';
      pen.fillRect(0, 0, cw, ch);
      eachRelay(cw, ch, seed, (l, t, kw, kh) => ['#303030', '#686868', '#A0A0A0', '#C8C8C8'].forEach((tone, i) => {
        pen.fillStyle = tone;
        pen.fillRect(l + i * 1.2, t + i * 1.2, kw - i * 2.4, kh - i * 2.4);
      }));
    },
  }, { glow: 0.85 });
  fixed(parent, w + 0.008, h + 0.008, 0.012, 0.005, m.edge, x, y, z - 0.0065);
  return face(parent, w, h, material, x, y, z);
}

function pilotBank(still, zone, m, side, shared) {
  const [x] = LAYOUT.seats[side > 0 ? 'cooper' : 'brand'].at;
  const pose = { at: [x, PILOT_PANEL.y, PILOT_PANEL.z], tilt: 0.16 };
  const panel = mount(still, pose);
  const live = mount(zone, pose);
  const { w, h } = PILOT_PANEL;
  moulded(panel, w + 0.023, h + 0.024, 0.12, 0.018, m.trim, 0, 0, -0.073, 2);
  moulded(panel, w + 0.018, 0.023, 0.18, 0.011, m.edge, 0, h / 2 + 0.016, -0.045, 3);
  const att = readout(panel, m, 0.242, 0.231, 0, 0, (pen, w, h) => {
    drawTelemetry('ATT / GUIDANCE', 6)(pen, w, h);
    pen.fillStyle = MFD.back;
    pen.fillRect(w * 0.47, h * 0.32, w * 0.42, h * 0.49);
    pen.strokeStyle = MFD.cyan;
    pen.beginPath();
    pen.arc(w * 0.686, h * 0.543, h * 0.206, 0, TAU);
    pen.stroke();
  });
  shared.attMat ??= att;
  shared.screens.push(att);
  const tape = face(live, 0.091, 0.091, shared.tapeMat, 0.045, -0.010, 0.036);
  tape.userData.v = -0.010;
  shared.tapes.push(tape);
  const scan = face(live, 0.233, 0.003, shared.scanMat, 0, 0, 0.039);
  scan.userData.v = 0;
  scan.userData.height = 0.216;
  shared.scans.push(scan);

  const gaugeX = -side * 0.248;
  const scales = side > 0 ? ['0', '20', '40', '60', '80'] : ['-20', '-10', '0', '+10', '+20'];
  const gauge = readout(panel, m, 0.188, GAUGE.h, gaugeX, 0, (pen, w, h) => {
    drawTelemetry(side > 0 ? 'DESCENT SYS' : 'VELOCITY', side > 0 ? 9 : 12)(pen, w, h);
    pen.save();
    pen.translate(w * 0.68, h * 0.07);
    drawScale(scales, 0.045)(pen, w * 0.30, h * 0.86);
    pen.restore();
  });
  shared.screens.push(gauge);
  const pivot = new THREE.Group();
  pivot.position.set(gaugeX, 0, 0.036);
  pivot.userData.v = 0;
  box(pivot, 0.024, 0.004, 0.004, m.amber, -0.058, 0, 0, false);
  live.add(pivot);
  shared.needles.push({ pivot, alt: side > 0, value: 0.1, seed: side });

  if (side > 0) {
    shared.screens.push(readout(panel, m, 0.205, 0.231, 0.250, 0, (pen, w, h) => {
      drawTelemetry('FLIGHT PLAN', 4)(pen, w, h);
      pen.save();
      pen.translate(w * 0.47, h * 0.24);
      drawNav(pen, w * 0.48, h * 0.56);
      pen.restore();
    }));
  } else {
    // Brand's third display is the independent communications CRT.
    const width = 0.207;
    const x = -0.266;
    fixed(panel, width + 0.032, 0.272, 0.07, 0.015, m.edge, x, 0, -0.014, 2);
    bezel(panel, width, 0.231, m.trim, x, 0);
    shared.crt = display(live, width, 0.231, 1250, x, 0, 0.034);
  }

  for (let i = 0; i < 12; i += 1) {
    const color = i % 4 === 2 ? m.amberCap : m.frame;
    fixed(panel, 0.029, 0.013, 0.022, 0.005, color, (i - 5.5) * 0.061, h / 2 + 0.028, -0.04);
  }
  for (const [x, material] of [[-0.085, shared.caution], [0.085, shared.alarm]]) {
    face(panel, 0.10, 0.032, material, x, -h / 2 + 0.018, 0.003);
  }

  const underPose = { at: [x, 1.22, 3.34], tilt: 0.40 };
  const under = mount(still, underPose);
  const mid = mount(zone, underPose);
  fixed(under, 0.815, 0.235, 0.15, 0.02, m.deep, 0, 0, -0.082, 2);
  for (const [px, title, n] of [[-0.268, 'SENSORS', 1], [0, 'FLT RELAY', 2], [0.268, side > 0 ? 'DESCENT' : 'COMMS', 3]]) {
    relayPanel(under, m, 0.247, 0.21, 1300, title, n + side, px, 0, 0.002);
    for (let row = 0; row < 2; row += 1) {
      for (let i = 0; i < 5; i += 1) {
        const cap = (i + row + n) % 3 ? m.amberCap : m.frame;
        fixed(under, 0.024, 0.012, 0.013, 0.004, cap, px + (0.107 * (i + 1) - 0.179) * 0.247, (-0.14 - row * 0.17) * 0.21, 0.009);   // over the drawn keys of the last two rows
      }
    }
  }
  const lower = mount(still, { at: [x, 0.92, 3.45], tilt: 0.30 });
  fixed(lower, 0.31, 0.086, 0.047, 0.015, m.trim, 0, 0, -0.022, 2);
  for (let i = 0; i < 6; i += 1) {
    fixed(lower, 0.034, 0.031, 0.013, 0.005, i % 3 ? m.redCap : m.amberCap, (i - 2.5) * 0.045, 0.0, 0.007, 2);
  }
  if (side < 0) {
    const comm = buildComms(mid, m, { knob: [-0.219, -0.054], ptt: [-0.318, 0.025], msg: [-0.219, 0.025], tx: [-0.318, -0.054] });
    const { comms, ...state } = comm;
    comms.attach(reach(live, 'ranger-comms-crt', 0.207, 0.231, 0.061, -0.266, 0, 0.044));
    shared.comm = state;
  }

  for (const dx of [-0.31, 0.31]) {
    bar(still, [x + dx, DECK + 0.052, 3.62], [x + dx, 1.43, 3.41], 0.051, m.reveal);
    box(still, 0.10, 0.035, 0.21, m.trim, x + dx, DECK + 0.0175, 3.56, false);
  }
  const x1 = x - side * 0.071;
  for (const dx of [-0.137, 0.137]) {
    bar(still, [x1 + dx, DECK + 0.07, 3.11], [x1 + dx, DECK + 0.39, 3.45], 0.035, m.frame);
    box(still, 0.075, 0.018, 0.13, m.edge, x1 + dx, DECK + 0.01, 3.11, false);
  }
  for (let i = 0; i < 6; i += 1) {
    const t = i / 5;
    box(still, 0.274, 0.025, 0.033, m.frame, x1, DECK + 0.07 + 0.32 * t, 3.11 + 0.34 * t, false);
    box(still, 0.235, 0.009, 0.029, m.gasket, x1, DECK + 0.085 + 0.32 * t, 3.11 + 0.34 * t, false);
  }
}

function centerStack(still, zone, m, shared) {
  const panel = mount(still, TOWER);
  const live = mount(zone, TOWER);
  softBox(panel, 0.59, 1.32, 0.45, 0.036, m.deep, 0, -0.035, -0.244, 0.012);
  for (const side of [-1, 1]) {
    box(panel, 0.029, 1.29, 0.044, m.edge, side * 0.293, -0.04, -0.016, false);
    for (const y of [-0.31, 0.26]) {
      bar(panel, [side * 0.258, y - 0.071, 0.004], [side * 0.258, y - 0.059, 0.066], 0.019, m.edge);
      bar(panel, [side * 0.258, y - 0.059, 0.066], [side * 0.258, y + 0.064, 0.066], 0.021, m.frame);
      bar(panel, [side * 0.258, y + 0.064, 0.066], [side * 0.258, y + 0.083, 0.004], 0.019, m.edge);
    }
  }
  const labels = ['RCS MAIN', 'NAV REF', 'PWR DIST', 'O2 SUPPLY', 'TRAJECTORY', 'OMS DATA', 'CABIN ATM', 'FLIGHT SYS', 'GPC 2'];
  for (let i = 0; i < labels.length; i += 1) {
    const x = (i % 3 - 1) * 0.165;
    const y = 0.428 - Math.floor(i / 3) * 0.198;
    shared.screens.push(readout(panel, m, 0.129, 0.143, x, y, drawTelemetry(labels[i], i)));
    for (let col = 0; col < 3; col += 1) {
      fixed(panel, 0.016, 0.009, 0.009, 0.003, (i + col) % 4 === 0 ? m.amberCap : m.reveal, x + (col - 1) * 0.035, y - 0.084, 0.021);
    }
  }

  const cameraPanel = { x: 0.121, v: -0.196, w: 0.219, h: 0.137 };
  const { camera, standby } = buildHullCamera(panel, live, cameraPanel, m.edge);
  const warning = new THREE.Group();
  // Its cells stand clear of the hull camera's bezel beside them.
  const cells = { x: 0.1276, v: -0.241, sx: 0.585, sy: 0.65 };
  warning.position.set(cells.x, cells.v, 0.0185);
  warning.scale.set(cells.sx, cells.sy, 1);
  live.add(warning);
  fixed(panel, 0.209, 0.218, 0.024, 0.009, m.trim, 0.081, -0.241, -0.001, 2);
  // A moulded cap to every cell, its legend dark on it until the lamp behind is lit.
  CELLS.forEach((words, i) => {
    const [x, v] = cellAt(i);
    fixed(panel, MATRIX.cell[0] * cells.sx, MATRIX.cell[1] * cells.sy, 0.013, 0.004, m.smoke, cells.x - x * cells.sx, cells.v + (v - MATRIX.top + 2 * MATRIX.row) * cells.sy, 0.0135);
  });
  const legends = drawCells(true, true);
  face(panel, legends.box.w * cells.sx, legends.box.h * cells.sy, painted(legends.box.w, legends.box.h, 1400, legends.draw, { transparent: true }), cells.x - legends.box.x * cells.sx, cells.v, 0.0206);
  const warnings = (all) => {
    const { box: bounds, draw } = drawCells(all);
    return face(warning, bounds.w, bounds.h, painted(bounds.w, bounds.h, 1600, draw, { transparent: true }), ...on(bounds.x, 0, 0.004));
  };
  const matrix = { all: warnings(true), live: warnings(false) };
  matrix.all.visible = false;
  // Signal panels in the middle and on the co-pilot's side; the commander's side holds the
  // docking switches (buildDocking).
  for (const x of [0.0, 0.19]) {
    relayPanel(panel, m, 0.164, 0.13, 1400, 'SIGNAL', Math.round(x * 10) + 2, x, -0.455, 0.004);
    for (let i = 0; i < 3; i += 1) fixed(panel, 0.019, 0.012, 0.012, 0.004, m.amberCap, x + (0.214 * i - 0.179) * 0.164, -0.429, 0.012);   // over the first row's keys
  }

  for (const side of [-1, 1]) {
    const cheek = mount(still, { at: [side * 0.353, 2.38, 3.09], tilt: -0.13 });
    cheek.rotateY(side * 0.17);
    moulded(cheek, 0.176, 0.235, 0.121, 0.024, m.trim, 0, 0, -0.06, 3);
    shared.screens.push(readout(cheek, m, 0.127, 0.189, 0, 0, drawTelemetry(side > 0 ? 'GUIDANCE' : 'GPC 1', 10 + side)));
  }

  const over = mount(still, { at: [0, 2.56, 2.19], tilt: -0.62 });
  softBox(over, 0.43, 0.218, 0.25, 0.039, m.trim, 0, 0, -0.18, 0.01);
  shared.screens.push(readout(over, m, 0.252, 0.16, 0, 0, drawTelemetry('FLIGHT DATA', 12)));
  for (const x of [-0.178, 0.178]) {
    for (const y of [-0.055, 0.055]) fixed(over, 0.065, 0.062, 0.037, 0.013, m.edge, x, y, 0.025, 2);
    cyl(over, 0.013, 0.013, 0.025, m.frame, x, 0.054, 0.048, 20, false).rotation.x = Math.PI / 2;
    fixed(over, 0.022, 0.016, 0.009, 0.004, m.greenCap, x, -0.058, 0.046, 2);
  }

  const bank = buildPowerBank(still, zone, m, { at: [0, 2.53, 2.90], tilt: -0.78 });
  const controlsStill = new THREE.Group();
  const controlsLive = new THREE.Group();
  controlsStill.position.set(0, 1.35 - PED.top, 2.77 - PED.row);
  controlsLive.position.copy(controlsStill.position);
  still.add(controlsStill);
  zone.add(controlsLive);
  const docking = buildDocking(controlsStill, controlsLive, m, { still, zone });
  const aft = PED.aft + controlsLive.position.z;
  const fore = PED.fore + controlsLive.position.z;
  for (const side of [-1, 1]) {
    bar(still, [side * 0.21, DECK + 0.03, 2.83], [side * 0.235, 1.30, aft], 0.070, m.edge);
    bar(still, [side * 0.21, DECK + 0.03, 3.47], [side * 0.235, 1.3, fore], 0.056, m.trim);
  }
  moulded(still, 0.413, 0.48, 0.28, 0.03, m.deep, 0, 0.80, 3.12, 2);
  const foot = mount(still, { at: [0, 0.93, 2.79], tilt: 0.43 });
  softBox(foot, 0.415, 0.70, 0.16, 0.025, m.trim, 0, 0, -0.067);
  for (const x of [-0.135, 0, 0.135]) {
    for (const y of [-0.221, 0, 0.221]) fixed(foot, 0.125, 0.211, 0.013, 0.005, (x + y) % 0.11 > 0 ? m.reveal : m.deep, x, y, 0.022, 2);
  }
  return { ...docking, camera, standby, matrix, bank };
}

function pilotSeat(still, zone, name, seat, m) {
  const group = new THREE.Group();
  group.position.set(...seat.at);
  still.add(group);
  for (const side of [-1, 1]) {
    const x = side * 0.222;
    box(group, 0.054, 0.049, 0.74, m.frame, x, 0.025, -0.051, false);
    bar(group, [x, 0.05, -0.34], [x, 0.49, 0.19], 0.047, m.edge);
    bar(group, [x, 0.05, 0.24], [x, 0.49, -0.29], 0.044, m.edge);
    moulded(group, 0.083, 0.063, 0.50, 0.02, m.shell, x + side * 0.022, 0.47, -0.013, 2);
    bar(group, [side * 0.274, 0.48, 0.10], [side * 0.274, 0.74, 0.10], 0.027, m.frame);
    const pad = softBox(group, 0.069, 0.055, 0.28, 0.021, m.cushion, side * 0.274, 0.75, 0.013);
    pad.rotation.x = -0.045;
  }
  box(group, 0.43, 0.059, 0.042, m.edge, 0, 0.18, -0.23, false);
  softBox(group, 0.548, 0.139, 0.503, 0.063, m.cushion, 0, 0.532, 0.002, 0.012);
  for (const side of [-1, 1]) {
    const bolster = softBox(group, 0.086, 0.105, 0.415, 0.029, m.shell, side * 0.227, 0.594, 0.037);
    bolster.rotation.z = side * 0.21;
    bar(group, [side * 0.237, 0.604, -0.18], [side * 0.041, 0.608, 0.071], 0.024, m.strap);
    box(group, 0.034, 0.01, 0.049, m.frame, side * 0.054, 0.617, 0.055, false);
  }
  cyl(group, 0.039, 0.042, 0.014, m.buckle, 0, 0.62, 0.071, 24, false);

  const back = new THREE.Group();
  back.position.set(0, 0.59, -0.281);
  back.rotation.x = -0.15;
  group.add(back);
  softBox(back, 0.542, 0.693, 0.11, 0.067, m.shell, 0, 0.303, -0.063, 0.015);
  softBox(back, 0.459, 0.63, 0.115, 0.064, m.cushion, 0, 0.313, -0.008, 0.017);
  for (const side of [-1, 1]) {
    softBox(back, 0.094, 0.61, 0.14, 0.037, m.cushion, side * 0.209, 0.308, 0.005, 0.012).rotation.z = side * 0.052;
    box(back, 0.043, 0.163, 0.036, m.edge, side * 0.127, 0.70, -0.051, false);
    box(back, 0.019, 0.481, 0.019, m.edge, side * 0.225, 0.30, -0.128, false);
  }
  softBox(back, 0.347, 0.201, 0.134, 0.054, m.cushion, 0, 0.781, -0.024, 0.012);
  const id = name === 'cooper' ? 'CDR' : 'PLT';
  face(back, 0.1, 0.054, printed(0.1, 0.054, 900, { face: drawLegend(id, '#888880') }, { glow: 0 }), 0, 0.779, -0.092).rotateY(Math.PI);

  const straps = new THREE.Group();
  straps.position.set(...seat.at);
  zone.add(straps);
  for (const side of [-1, 1]) {
    const strap = new THREE.Group();
    strap.position.x = side * 0.11;
    straps.add(strap);
    box(strap, 0.042, 0.55, 0.014, m.strap, 0, 0.902, -0.256, false).rotation.x = -0.15;
    box(strap, 0.054, 0.047, 0.011, m.frame, 0, 0.642, -0.199, false);
    box(strap, 0.033, 0.021, 0.004, m.gasket, 0, 0.643, -0.192, false);
    compact(strap);
  }
  reach(zone, `ranger-seat-${name}`, 0.605, 1.43, 0.66, seat.at[0], DECK + 0.721, seat.at[2] - 0.111);
  return { straps, base: straps.position.clone(), k: 0 };
}

function drawPack(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = '#C4B39A';
  pen.fillRect(0, h * 0.17, w, h * 0.66);
  stencil(pen, 'SURVIVAL', w / 2, h * 0.5, h * 0.43, '#31221E', 'center', w * 0.83);
}

function sideEquipment(still, m) {
  const label = printed(0.135, 0.054, 930, { face: drawPack }, { glow: 0 });
  label.alphaTest = 0.5;
  for (const side of [-1, 1]) {
    const support = new THREE.Group();
    support.position.set(side * 1.47, 1.23, 2.87);
    support.rotation.set(0, -side * Math.PI / 2, 0);
    still.add(support);
    softBox(support, 1.06, 0.36, 0.138, 0.026, m.trim, 0, 0, -0.008);
    moulded(support, 1.04, 0.027, 0.18, 0.012, m.edge, 0, 0.187, 0.038, 2);
    for (const [x, words, index] of [[-0.29, 'AVIONICS', 2], [0.038, 'ECLSS', 3], [0.355, 'FUEL CELL', 1]]) {
      relayPanel(support, m, 0.257, 0.217, 1300, words, index, x, -0.016, 0.066);
    }
    const panel = new THREE.Group();
    panel.position.set(side * 1.48, 1.57, 1.35);
    panel.rotation.y = -side * Math.PI / 2;
    still.add(panel);
    moulded(panel, 0.90, 0.715, 0.075, 0.022, m.reveal, 0, 0, 0, 2);
    for (const x of [-0.417, 0.415]) box(panel, 0.015, 0.70, 0.024, m.edge, x, 0, 0.051, false);
    for (const [x, y, height] of [[-0.23, 0.054, 0.51], [0.205, 0.103, 0.445], [0.205, -0.197, 0.126]]) {
      softBox(panel, 0.354, height, 0.141, 0.040, m.packEdge, x, y, 0.087, 0.013);
      softBox(panel, 0.337, height - 0.02, 0.060, 0.039, m.pack, x, y, 0.159, 0.009);
      for (const dx of [-0.116, 0.116]) {
        fixed(panel, 0.018, height - 0.036, 0.008, 0.003, m.tape, x + dx, y, 0.190);
      }
      fixed(panel, 0.355, 0.029, 0.022, 0.006, m.strap, x, y - 0.024 + height * 0.17, 0.200);
      fixed(panel, 0.036, 0.036, 0.013, 0.005, m.frame, x + 0.052, y - 0.024 + height * 0.17, 0.214, 2);
      if (height > 0.2) face(panel, 0.135, 0.054, label, x, y - 0.092, 0.1945);
    }
  }

  const laptop = new THREE.Group();
  laptop.position.set(1.11, 1.35, 2.83);
  laptop.rotateY(Math.PI + 0.29);
  still.add(laptop);
  bar(still, [1.51, 1.27, 2.78], [1.27, 1.18, 2.63], 0.033, m.edge);
  bar(still, [1.27, 1.18, 2.63], [1.11, 1.332, 2.79], 0.034, m.frame);
  for (const [x, y, z] of [[1.51, 1.27, 2.78], [1.27, 1.18, 2.63]]) {
    cyl(still, 0.039, 0.043, 0.049, m.edge, x, y, z, 10, false);
  }
  moulded(laptop, 0.318, 0.019, 0.241, 0.008, m.edge, 0, 0, 0.059, 2);
  box(laptop, 0.293, 0.012, 0.214, m.shell, 0, 0.008, 0.058, false);
  box(laptop, 0.086, 0.005, 0.041, m.reveal, 0, 0.016, 0.14, false);
  for (let r = 0; r < 4; r += 1) {
    for (let i = 0; i < 10; i += 1) {
      box(laptop, 0.0185, 0.006, 0.014, i % 5 ? m.reveal : m.edge, (i - 4.5) * 0.024, 0.016, r * 0.02 + 0.003, false);
    }
  }
  box(laptop, 0.302, 0.022, 0.017, m.edge, 0, 0.017, -0.053, false);
  const screen = new THREE.Group();
  screen.position.set(0, 0.126, -0.094);
  screen.rotation.x = -0.23;
  laptop.add(screen);
  softBox(screen, 0.319, 0.216, 0.026, 0.022, m.trim, 0, 0, 0, 0.005);
  bezel(screen, 0.269, 0.165, m.edge, 0, 0.009, 0.022);
  face(screen, 0.269, 0.165, painted(0.269, 0.165, 1000, drawTelemetry('RENDEZVOUS', 19)), 0, 0.009, 0.018);
  box(screen, 0.014, 0.005, 0.002, m.greenCap, 0.112, -0.089, 0.0235, false);
}

function flightDeckLights(zone) {
  const dome = new THREE.PointLight(STERN_DOME.color, STERN_DOME.power, STERN_DOME.reach, 2);
  dome.position.set(...STERN_DOME.at);
  const glow = new THREE.PointLight(STERN_WINDOW.color, STERN_WINDOW.rest, STERN_WINDOW.reach, 2);
  glow.position.set(...STERN_WINDOW.at);
  const consoles = new THREE.PointLight(CONSOLES.color, CONSOLES.power, CONSOLES.reach, CONSOLES.decay);
  consoles.position.set(...CONSOLES.at);
  zone.add(dome, glow, consoles);
  return { dome, glow, consoles, domeSpec: STERN_DOME, windowSpec: STERN_WINDOW };
}

export function build({ zones }) {
  const { cockpit: zone } = zones;
  const m = flightDeckMaterials();
  const still = new THREE.Group();
  zone.add(still);
  POWER.down = false;
  const instruments = {
    caution: painted(0.1, 0.032, 1200, drawLegend('MASTER CAUTION', '#E85732')),
    alarm: painted(0.1, 0.032, 1200, drawLegend('MASTER ALARM', '#FABB61')),
    tapeMat: painted(0.2, 0.2, 900, drawTape, { transparent: true }),
    scanMat: basic('#B1F6FC', { opacity: 0.34, additive: true, fog: false }),
    screens: [],
    tapes: [],
    scans: [],
    needles: [],
  };
  deckLiner(zone, still, m);
  const stack = centerStack(still, zone, m, instruments);
  pilotBank(still, zone, m, 1, instruments);
  pilotBank(still, zone, m, -1, instruments);
  sideEquipment(still, m);
  const seats = Object.fromEntries(['cooper', 'brand'].map((name) => [name, pilotSeat(still, zone, name, LAYOUT.seats[name], m)]));
  const lights = flightDeckLights(zone);
  gather(still, zone);
  const parts = cockpitSystems({ ...instruments, ...stack, seats, lights });
  idle(0, parts);
  return parts;
}

export const AREAS = [{
  ...LAYOUT.areas.cockpit,
  blocks: [
    ...LAYOUT.areas.cockpit.blocks,
      { kind: 'rect', at: [0, 3.39], half: [1.48, 0.53] },         // the banks and low windscreen
      { kind: 'rect', at: [0, 2.75], half: [0.52, 0.16] },         // the overhead power panel
      ...[-1, 1].flatMap((side) => [
        { kind: 'rect', at: [side * 1.34, 2.10], half: [0.17, 1.80] }, // the sloping shoulders
        { kind: 'rect', at: [side * 1.30, 2.43], half: [0.19, 0.52] }, // the shoulder windows
      ]),
    ],
}];
