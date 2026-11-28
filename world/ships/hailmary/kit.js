// What every file of the Hail Mary's inside shares: its materials as the film's rooms have them
// (the airlock tube's gold panels, the control room's dark console walls packed with small cyan
// screens and amber-white key blocks, the lab's grey rack walls, the Medical Bay's white quilted
// padding, bare metal rails, blue ladder rails, a red ring, xenonite, glass), the heaps many small
// parts are gathered into so each deck draws in a few calls, the makers for what recurs (a floor
// laid to the plan's own shapes, a flat wall with openings cut in it, the inside of a drum, a round
// hatch's ring, the ribbed tube between two decks and the ladder up it, Rocky's faceted pod, a lamp)
// and the screens' own look: the film's monochrome green and amber on near-black glass, and the
// ship's camera lettering (LOCATION, CAM., REC. ON).
//
// Everything is in the room's coordinates (plan.js).
import { THREE, std, basic, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { HATCH, LAYOUT, SLAB } from './plan.js';

const PI = Math.PI;
const TAU = PI * 2;
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
export const MONO = '"DIN Condensed", "Arial Narrow", "Helvetica Neue", sans-serif';

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

///////////////
// Colours
///////////////

// Read from the frames lit evenly: 16 and 17 for the airlock, 19 to 27 for the control room, 28 to
// 36 for the lab, 37 to 43 for the Medical Bay and the ladder tube.
export const COLOURS = {
  lining: '#D8D3C6',     // the airlock's off-white, a little warm (16)
  gold: '#B98A3E',       // the airlock tube's gold panels (17)
  console: '#2B2F33',    // the control room's panels, near black (19, 20, 23)
  bezel: '#3D4247',      // the consoles' frames
  rack: '#7E8388',       // the lab's grey rack walls (28, 35)
  rackDark: '#4C5156',
  quilt: '#E9E7E0',      // the Medical Bay's white padding (37, 38)
  floor: '#6D7176',      // a deck's plating
  grating: '#3A3E43',    // the ladder tube's grated floor (42)
  ceiling: '#C9CBC8',
  rib: '#8C9196',        // frames and ribs, bare metal
  rail: '#A4ABB1',       // handrails: bare metal, never gold
  blue: '#2F6FA8',       // the dorm ladder's rails and straps (41), the FWD ring (43)
  red: '#B3261E',        // the observation room's hatch ring (44), the fire extinguisher (33)
  orange: '#F2771E',     // the chair's harness (21, 22), bright
  desk: '#2F353D',
  seat: '#5C626A',       // the chair's dark grey padding (21), off black so it takes the screens' light
  steel: '#8E969E',
  dark: '#1E2226',
  white: '#ECEBE6',      // lab white, the medical robot, the beds
  xenonite: '#DCE6EA',   // clear, the faintest cool tint (34, 35)
  shell: '#5E544A',      // Rocky's carapace, rough as stone
  foil: '#C9962E',
};

// The lamps of the inside, and the colours a screen is drawn in.
export const LAMPS = {
  white: '#F2F0E8',      // the lab's ceiling panels
  clinic: '#F4F8FF',     // the Medical Bay's
  warm: '#FFE2B8',
  amber: '#FFB627',      // the control room's key blocks
  cyan: '#6FE3F2',       // its small screens
  green: '#6DFFA8',
  blue: '#7CCBFF',
  red: '#FF5A36',
  far: '#C98A3A',        // the lamp on Rocky's side of the xenonite
};
// The film's screens: near-black glass, monochrome green line drawings, amber keys and captions,
// white lettering on the camera pictures.
export const SCREEN = { glass: '#040A06', rule: '#123A22', caption: '#DCE8F4', dim: '#5E8A6E', green: '#7DFF9E', amber: '#FFB627', cyan: '#6FE3F2', red: '#FF6A4A', white: '#E8EEF0', blue: '#7CCBFF' };

///////////////
// Batching
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

// A heap of triangles for one material, made into one mesh at the end.
export function bin() {
  return { position: [], normal: [], uv: [] };
}

// One flat piece through four corners, turned to face `facing`.
export function quad(into, corners, facing, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
  const n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const out = dot(n, facing) >= 0;
  const order = out ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  for (const k of order) {
    into.position.push(...corners[k]);
    into.normal.push(...(out ? n : [-n[0], -n[1], -n[2]]));
    into.uv.push(...uvs[k]);
  }
}

// A box about `c` with its three axes, half sizes along them, and which faces to leave off ('+u',
// '-u', '+v', '-v', '+w', '-w').
export function block(into, c, axes, half, skip = []) {
  const [u, v, w] = axes.map(unit);
  const corner = (i, j, k) => [0, 1, 2].map((d) => c[d] + i * half[0] * u[d] + j * half[1] * v[d] + k * half[2] * w[d]);
  const faces = [
    ['+u', u, [corner(1, -1, -1), corner(1, 1, -1), corner(1, 1, 1), corner(1, -1, 1)]],
    ['-u', u.map((x) => -x), [corner(-1, -1, -1), corner(-1, -1, 1), corner(-1, 1, 1), corner(-1, 1, -1)]],
    ['+v', v, [corner(-1, 1, -1), corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, -1)]],
    ['-v', v.map((x) => -x), [corner(-1, -1, -1), corner(1, -1, -1), corner(1, -1, 1), corner(-1, -1, 1)]],
    ['+w', w, [corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1)]],
    ['-w', w.map((x) => -x), [corner(-1, -1, -1), corner(-1, 1, -1), corner(1, 1, -1), corner(1, -1, -1)]],
  ];
  for (const [name, facing, corners] of faces) if (!skip.includes(name)) quad(into, corners, facing);
}

// The same, square to the room: a box `w` by `h` by `d` about [x, y, z].
export const cube = (into, w, h, d, x, y, z, skip = []) => block(into, [x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w / 2, h / 2, d / 2], skip);

// A box `w` across (along the wall), `h` high and `d` deep (in from the wall), standing at bearing
// `a` round the ship's axis with its back `r` from it.
export function onWall(into, a, r, w, h, d, y, skip = []) {
  const out = [Math.sin(a), 0, Math.cos(a)];
  const along = [Math.cos(a), 0, -Math.sin(a)];
  const c = [out[0] * (r - d / 2), y, out[2] * (r - d / 2)];
  block(into, c, [along, [0, 1, 0], out], [w / 2, h / 2, d / 2], skip);
}

// A round rod from a to b, with `sides` faces: a pipe, a rail, a rung.
export function rod(into, a, b, radius, sides = 6) {
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  for (let k = 0; k < sides; k += 1) {
    const ring = [k, k + 1].map((i) => {
      const t = (i / sides) * TAU;
      return [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    });
    const corners = [
      [0, 1, 2].map((d) => a[d] + ring[0][d] * radius),
      [0, 1, 2].map((d) => b[d] + ring[0][d] * radius),
      [0, 1, 2].map((d) => b[d] + ring[1][d] * radius),
      [0, 1, 2].map((d) => a[d] + ring[1][d] * radius),
    ];
    quad(into, corners, unit([0, 1, 2].map((d) => ring[0][d] + ring[1][d])));
  }
}

// A rod along a run of points.
export function pipe(into, points, radius, sides = 6) {
  for (let i = 0; i < points.length - 1; i += 1) rod(into, points[i], points[i + 1], radius, sides);
}

// A flat floor (or ceiling) from a list of [x, z] corners at height y, facing `up` (1) or down (-1),
// with `holes` (lists of corners) cut out of it. Its texture is laid a metre to a metre.
export function plate(into, points, y, up = 1, holes = []) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  const n = up > 0 ? [0, 1, 0] : [0, -1, 0];
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]].map((k) => [p.getX(k), y, -p.getY(k)]);
    const order = cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]))[1] * up >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(...n);
      into.uv.push(tri[k][0], tri[k][2]);
    }
  }
  geometry.dispose();
}

// One mesh of everything put in `into`, or null when nothing was.
export function mesh(parent, into, material, name = '') {
  if (!into.position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  parent.add(made);
  return made;
}

// Every heap of `bins` made into a mesh of the same name's material in `materials`, named
// `hm-<prefix>-<name>`.
export function meshes(parent, bins, materials, prefix) {
  const made = {};
  for (const [name, into] of Object.entries(bins)) made[name] = mesh(parent, into, materials[name], `hm-${prefix}-${name}`);
  return made;
}

// An unseen box round a control, so it is easy to point at.
const REACH = new THREE.BoxGeometry(1, 1, 1);
const UNSEEN = new THREE.MeshBasicMaterial({ visible: false });
export function hitBox(parent, name, w, h, d, x, y, z, turn = 0) {
  const made = new THREE.Mesh(REACH, UNSEEN);
  made.scale.set(w, h, d);
  made.position.set(x, y, z);
  made.rotation.y = turn;
  made.name = name;
  parent.add(made);
  return made;
}


///////////////
// Materials
///////////////

// A canvas texture that repeats, `w` by `h` pixels laid over `mx` by `my` metres.
export function tiled(w, h, draw, [mx, my] = [1, 1]) {
  const map = canvasTex(w, h, draw);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / mx, 1 / my);
  return map;
}

// The airlock tube's lining (17): tall gold panels side by side, each with a darker seam and a
// faint crinkle, over a metre of wall.
function goldPanels(pen, w, h) {
  pen.fillStyle = '#A87943';
  pen.fillRect(0, 0, w, h);
  const n = 5;
  for (let i = 0; i < n; i += 1) {
    const x = (i / n) * w;
    for (let k = 0; k < 70; k += 1) {
      const seed = i * 97 + k;
      const u = x + hash(seed * 3) * w / n;
      const v = hash(seed * 3 + 1) * h;
      const length = 3 + 30 * hash(seed * 3 + 2);
      pen.fillStyle = hash(seed * 7) > 0.5 ? 'rgba(255,214,142,0.22)' : 'rgba(63,36,18,0.23)';
      pen.beginPath();
      pen.moveTo(u, v);
      pen.lineTo(u + 3, v + length * 0.54);
      pen.lineTo(u - 1, v + length);
      pen.closePath();
      pen.fill();
    }
    pen.fillStyle = '#654726';
    pen.fillRect(x, 0, w * 0.012, h);
    pen.fillStyle = '#C99A59';
    pen.fillRect(x + w * 0.012, 0, w * 0.006, h);
  }
  pen.fillStyle = '#7A5C2A';
  pen.fillRect(0, 0, w, h * 0.02);
}

// The control room's walls (19, 20, 23): near-black panels packed with small cyan screens and
// blocks of amber-white back-lit keys, every panel different; drawn as the emissive map too, so
// the room is lit by its own walls.
function consoles(pen, w, h) {
  pen.fillStyle = '#16191C';
  pen.fillRect(0, 0, w, h);
  const cols = 4;
  const rows = 3;
  const [cw, ch] = [w / cols, h / rows];
  for (let i = 0; i < cols; i += 1) {
    for (let j = 0; j < rows; j += 1) {
      const [x, y] = [i * cw, j * ch];
      const k = i * 7 + j * 3;
      pen.fillStyle = '#25292D';
      pen.fillRect(x + cw * 0.03, y + ch * 0.04, cw * 0.94, ch * 0.92);
      const kind = Math.floor(hash(k) * 4);
      if (kind === 0) {
        // A small cyan screen with a line trace.
        pen.fillStyle = '#0B2A30';
        pen.fillRect(x + cw * 0.12, y + ch * 0.14, cw * 0.62, ch * 0.5);
        pen.strokeStyle = '#6FE3F2';
        pen.lineWidth = Math.max(1, ch * 0.02);
        pen.beginPath();
        for (let s = 0; s <= 12; s += 1) pen.lineTo(x + cw * (0.14 + s * 0.048), y + ch * (0.42 - 0.18 * Math.sin(s * 0.9 + k)));
        pen.stroke();
      } else if (kind === 1) {
        // A block of amber-white keys, three by four.
        for (let a = 0; a < 4; a += 1) {
          for (let b = 0; b < 3; b += 1) {
            pen.fillStyle = hash(k * 5 + a * 3 + b) > 0.3 ? '#FFD58A' : '#7A5A2A';
            pen.fillRect(x + cw * (0.12 + a * 0.2), y + ch * (0.16 + b * 0.24), cw * 0.14, ch * 0.16);
          }
        }
      } else if (kind === 2) {
        // Two little screens and a strip of keys.
        for (const dx of [0.1, 0.52]) {
          pen.fillStyle = '#0B2A30';
          pen.fillRect(x + cw * dx, y + ch * 0.14, cw * 0.36, ch * 0.34);
          pen.fillStyle = '#6FE3F2';
          pen.fillRect(x + cw * (dx + 0.05), y + ch * 0.22, cw * 0.2, ch * 0.04);
        }
        for (let a = 0; a < 6; a += 1) {
          pen.fillStyle = '#FFE6B0';
          pen.fillRect(x + cw * (0.1 + a * 0.135), y + ch * 0.62, cw * 0.1, ch * 0.12);
        }
      } else {
        // Dark switches and a white lit caption.
        pen.fillStyle = '#E8E4D8';
        pen.fillRect(x + cw * 0.12, y + ch * 0.12, cw * 0.5, ch * 0.08);
        for (let a = 0; a < 5; a += 1) {
          pen.fillStyle = '#0E1013';
          pen.fillRect(x + cw * (0.12 + a * 0.15), y + ch * 0.36, cw * 0.06, ch * 0.24);
          pen.fillStyle = '#FFB627';
          pen.fillRect(x + cw * (0.12 + a * 0.15), y + ch * 0.66, cw * 0.06, ch * 0.05);
        }
      }
    }
  }
}

// The lab's rack walls (28, 35): grey bays of drawers and boxes in metal frames, a dark gap
// between, over a metre of wall.
function racks(pen, w, h) {
  pen.fillStyle = '#5B6065';
  pen.fillRect(0, 0, w, h);
  for (let j = 0; j < 4; j += 1) {
    const y = (j / 4) * h;
    pen.fillStyle = '#9A9FA3';
    pen.fillRect(0, y, w, h * 0.02);
    for (let i = 0; i < 3; i += 1) {
      const x = (i / 3) * w;
      const k = j * 3 + i;
      pen.fillStyle = hash(k) > 0.6 ? '#B9BDBF' : '#8D9296';
      pen.fillRect(x + w * 0.02, y + h * 0.04, w * 0.29, h * 0.18);
      pen.fillStyle = '#3A3E42';
      pen.fillRect(x + w * 0.13, y + h * 0.12, w * 0.07, h * 0.02);
    }
  }
  pen.fillStyle = '#A9ADB0';
  pen.fillRect(0, 0, w * 0.015, h);
}

// The Medical Bay's padding (37, 38, 41): deep tufted quilting, each puffed pillow lit from above
// and shaded toward its sunk seams, a button tuft where four pillows meet.
export function pillows(pen, w, h, n = 4, base = [242, 240, 234]) {
  const tone = (k) => `rgb(${base.map((v) => Math.round(Math.min(255, v * k))).join(',')})`;
  pen.fillStyle = tone(0.62);
  pen.fillRect(0, 0, w, h);
  const [cw, ch] = [w / n, h / n];
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const [x, y] = [i * cw, j * ch];
      const glow = pen.createRadialGradient(x + cw * 0.42, y + ch * 0.36, cw * 0.04, x + cw * 0.5, y + ch * 0.5, cw * 0.62);
      const lift = 0.97 + 0.04 * hash(i * 9 + j);
      glow.addColorStop(0, tone(1.03 * lift));
      glow.addColorStop(0.55, tone(0.93 * lift));
      glow.addColorStop(0.85, tone(0.76));
      glow.addColorStop(1, tone(0.64));
      pen.fillStyle = glow;
      pen.fillRect(x, y, cw, ch);
    }
  }
  pen.strokeStyle = tone(0.5);
  pen.lineWidth = Math.max(1, w * 0.006);
  for (let i = 0; i <= n; i += 1) {
    pen.beginPath();
    pen.moveTo(i * cw, 0);
    pen.lineTo(i * cw, h);
    pen.moveTo(0, i * ch);
    pen.lineTo(w, i * ch);
    pen.stroke();
  }
  for (let i = 0; i <= n; i += 1) {
    for (let j = 0; j <= n; j += 1) {
      pen.fillStyle = tone(0.42);
      pen.beginPath();
      pen.arc(i * cw, j * ch, w * 0.014, 0, TAU);
      pen.fill();
      pen.fillStyle = tone(0.9);
      pen.beginPath();
      pen.arc(i * cw - w * 0.004, j * ch - h * 0.004, w * 0.005, 0, TAU);
      pen.fill();
    }
  }
}
function quilting(pen, w, h) {
  pillows(pen, w, h, 4);
}

// A deck's plating: square plates a metre across, a seam and four fasteners each.
function plating(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#8A8F94';
  pen.lineWidth = w * 0.012;
  pen.strokeRect(0, 0, w, h);
  pen.fillStyle = '#9AA0A5';
  for (const [u, v] of [[0.06, 0.06], [0.94, 0.06], [0.06, 0.94], [0.94, 0.94]]) pen.fillRect(w * u - 2, h * v - 2, 4, 4);
}

// A grating: square holes in a dark grid, ten to a metre.
function grid(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#111316';
  for (let i = 0; i < 10; i += 1) for (let j = 0; j < 10; j += 1) pen.fillRect((i + 0.18) * (w / 10), (j + 0.18) * (h / 10), w * 0.064, h * 0.064);
}

// Made once and shared by every file. Those that never change and carry no picture are joined, zone
// by zone, into a few meshes (merge, below), so a file builds in them freely; one that a file
// changes as it runs (a lamp that blinks, a screen that is redrawn) is made by that file for itself,
// or taken from lamps().
let shared = null;
export function surfaces() {
  if (shared) return shared;
  const consoleMap = tiled(512, 384, consoles, [1.2, 0.9]);
  shared = {
    lining: std(COLOURS.lining, { rough: 0.8 }),
    gold: Object.assign(std('#FFF6E4', { rough: 0.52, metal: 0.32 }), { map: tiled(256, 256, goldPanels) }),
    seal: std('#262523', { rough: 0.89 }),
    viewport: basic('#C4DEE3', { opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }),
    crystal: std('#2D2926', { rough: 0.44, metal: 0.25, side: THREE.DoubleSide }),
    crystalEdge: std('#64594A', { rough: 0.58, metal: 0.28 }),
    console: Object.assign(std('#FFFFFF', { rough: 0.6, metal: 0.2, emissive: '#FFFFFF', ei: 0.55 }), { map: consoleMap, emissiveMap: consoleMap }),
    bezel: std(COLOURS.bezel, { rough: 0.55, metal: 0.4 }),
    rack: Object.assign(std('#FFFFFF', { rough: 0.7, metal: 0.25 }), { map: tiled(256, 256, racks, [1.2, 1.0]) }),
    rackFrame: std(COLOURS.rackDark, { rough: 0.6, metal: 0.4 }),
    quilt: Object.assign(std(COLOURS.quilt, { rough: 0.95 }), { map: tiled(256, 256, quilting, [0.6, 0.6]) }),
    floor: Object.assign(std(COLOURS.floor, { rough: 0.8, metal: 0.25 }), { map: tiled(128, 128, plating, [1, 1]) }),
    grating: Object.assign(std(COLOURS.grating, { rough: 0.6, metal: 0.5 }), { map: tiled(128, 128, grid, [1, 1]) }),
    ceiling: std(COLOURS.ceiling, { rough: 0.8 }),
    rib: std(COLOURS.rib, { rough: 0.55, metal: 0.45 }),
    rail: std(COLOURS.rail, { rough: 0.4, metal: 0.65 }),
    blue: std(COLOURS.blue, { rough: 0.5, metal: 0.2 }),
    red: std(COLOURS.red, { rough: 0.5, metal: 0.1 }),
    orange: std(COLOURS.orange, { rough: 0.7, emissive: '#6A2804', ei: 1 }),
    desk: std(COLOURS.desk, { rough: 0.7, metal: 0.2 }),
    seat: std(COLOURS.seat, { rough: 0.7, emissive: '#2A2E33', ei: 1 }),
    steel: std(COLOURS.steel, { rough: 0.4, metal: 0.65 }),
    dark: std(COLOURS.dark, { rough: 0.6, metal: 0.4 }),
    white: std(COLOURS.white, { rough: 0.6 }),
    shell: std(COLOURS.shell, { rough: 0.95 }),
    foil: std(COLOURS.foil, { rough: 0.35, metal: 0.45 }),
    xenonite: std(COLOURS.xenonite, { rough: 0.05, metal: 0.55, opacity: 0.3, emissive: '#56656B', ei: 1, side: THREE.DoubleSide }),
    sheen: std('#F4FAFC', { rough: 0.05, metal: 0.3, opacity: 0.22, emissive: '#8A979C', ei: 1, side: THREE.DoubleSide }),
    podGlass: std('#E9C98E', { rough: 0.05, metal: 0.45, opacity: 0.34, emissive: '#5E4824', ei: 1, side: THREE.DoubleSide }),
    xedge: std('#8E999E', { rough: 0.35, metal: 0.3 }),
    glint: basic('#FFFFFF', { fog: false }),
    glass: std('#A8CCE4', { rough: 0.1, opacity: 0.18 }),
    screen: basic(SCREEN.glass, { fog: false }),
    lamp: basic(LAMPS.white, { fog: false }),
  };
  return shared;
}

// The materials that change as the ship flies, shared by every deck so one change lights them all:
// the lit lenses and keys of a few colours.
let changing = null;
export function lamps() {
  if (changing) return changing;
  changing = {
    white: basic(LAMPS.white, { fog: false }),
    amber: basic(LAMPS.amber, { fog: false }),
    cyan: basic(LAMPS.cyan, { fog: false }),
    green: basic(LAMPS.green, { fog: false }),
    red: basic(LAMPS.red, { fog: false }),
  };
  return changing;
}

///////////////
// Joining
///////////////

// Those materials of a zone that never change, joined into one mesh for each kind of surface (bare
// metal, matte paint, cloth, chrome, lamps), the colour of each material carried on its triangles'
// corners, so each deck is drawn in a few calls.
const KINDS = new Map();
function kindOf(material) {
  if (material.isMeshBasicMaterial) return { key: `lamp|${material.side}`, make: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: material.side }) };
  const { roughness: rough, metalness: metal } = material;
  let [name, r, k] = ['matte', 0.7, 0.3];
  if (rough < 0.45 && metal >= 0.6) [name, r, k] = ['chrome', 0.4, 0.65];
  else if (metal >= 0.4) [name, r, k] = ['metal', 0.55, 0.45];
  else if (metal < 0.15 && rough >= 0.85) [name, r, k] = ['cloth', 0.9, 0];
  else if (metal < 0.15) [name, r, k] = ['soft', 0.65, 0.05];
  const key = `${name}|${material.flatShading}|${material.side}`;
  return { key, make: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: k, flatShading: material.flatShading, side: material.side }) };
}
export function merge(zone, statics) {
  const groups = new Map();
  for (const heap of [...zone.children]) {
    const g = heap.geometry;
    const m = heap.material;
    if (!heap.isMesh || !statics.has(m) || g.index || heap.position.lengthSq() !== 0 || heap.quaternion.w !== 1 || heap.scale.x !== 1 || heap.scale.y !== 1 || heap.scale.z !== 1) continue;
    if (Object.keys(g.attributes).sort().join() !== 'normal,position,uv') continue;
    if (m.map || m.transparent || (m.isMeshStandardMaterial && m.emissive.getHex() !== 0)) continue;
    const { key, make } = kindOf(m);
    if (!groups.has(key)) groups.set(key, { make, heaps: [] });
    groups.get(key).heaps.push(heap);
  }
  for (const [key, { make, heaps }] of groups) {
    if (heaps.length < 2) continue;
    const count = heaps.reduce((sum, heap) => sum + heap.geometry.attributes.position.count, 0);
    const joined = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3), uv: new Float32Array(count * 2), color: new Float32Array(count * 3) };
    let at = 0;
    for (const heap of heaps) {
      const g = heap.geometry;
      const n = g.attributes.position.count;
      joined.position.set(g.attributes.position.array, at * 3);
      joined.normal.set(g.attributes.normal.array, at * 3);
      joined.uv.set(g.attributes.uv.array, at * 2);
      const { r, g: green, b } = heap.material.color;
      for (let i = 0; i < n; i += 1) joined.color.set([r, green, b], (at + i) * 3);
      at += n;
      g.dispose();
      zone.remove(heap);
    }
    const geometry = new THREE.BufferGeometry();
    for (const [name, array] of Object.entries(joined)) geometry.setAttribute(name, new THREE.BufferAttribute(array, name === 'uv' ? 2 : 3));
    geometry.computeBoundingSphere();
    if (!KINDS.has(key)) KINDS.set(key, make());
    const made = new THREE.Mesh(geometry, KINDS.get(key));
    made.name = `hm-${zone.userData.zone}-${key.split('|')[0]}`;
    zone.add(made);
  }
}


///////////////
// Fittings that recur
///////////////

// The corners [x, z] of a circle of radius r round [cx, cz], `sides` of them, going round.
export const circle = (r, sides = 32, [cx, cz] = [0, 0]) => Array.from({ length: sides }, (_, i) => [cx + r * Math.sin((i / sides) * TAU), cz + r * Math.cos((i / sides) * TAU)]);

// The corners [x, z] of a shape of the plan: a rect or a circle.
export const corners = (shape, sides = 32) => {
  if (shape.kind === 'circle') return circle(shape.r, sides, shape.at);
  const [cx, cz] = shape.at;
  const [hx, hz] = shape.half;
  return [[cx - hx, cz - hz], [cx + hx, cz - hz], [cx + hx, cz + hz], [cx - hx, cz + hz]];
};

// The floor of a shape of the plan, at its own height, its holes cut from it: a floor laid to the
// plan, so what is walked is what is drawn. `grow` widens it under the walls.
export function floorOf(into, shape, grow = 0) {
  const outline = shape.kind === 'rect' ? corners({ ...shape, half: [shape.half[0] + grow, shape.half[1] + grow] }) : corners({ ...shape, r: shape.r + grow });
  plate(into, outline, shape.y, 1, (shape.holes ?? []).map((hole) => corners(hole)));
}

// A triangle split in four, again and again, until no side is longer than `most` metres: so a
// picture on a large face stays in front of an eye close to it, corner to corner. A sliver of no
// area, as cutting round an opening leaves, is dropped.
function split(tri, most, out) {
  const area = Math.abs((tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[2][0] - tri[0][0]) * (tri[1][1] - tri[0][1])) / 2;
  if (area < 1e-5) return;
  const long = Math.max(...[0, 1, 2].map((i) => Math.hypot(tri[i][0] - tri[(i + 1) % 3][0], tri[i][1] - tri[(i + 1) % 3][1])));
  if (long <= most) {
    out.push(tri);
    return;
  }
  const mid = (i, j) => [(tri[i][0] + tri[j][0]) / 2, (tri[i][1] + tri[j][1]) / 2];
  const [ab, bc, ca] = [mid(0, 1), mid(1, 2), mid(2, 0)];
  for (const part of [[tri[0], ab, ca], [ab, tri[1], bc], [ca, bc, tri[2]], [ab, bc, ca]]) split(part, most, out);
}

// A flat wall from a = [x, z] to b = [x, z], from y0 to y1, facing `toward` ([x, z], the side it is
// seen from), with openings cut through it: each a list of [u, y] corners, u in metres along the
// wall from a. Its texture is laid a metre to a metre, u along the wall as the eye sees it, so
// what is printed on it reads left to right from the side it faces. Its triangles are kept to a
// metre or so a side.
export function wall(into, a, b, y0, y1, toward, holes = [], most = 1.0) {
  const along = [b[0] - a[0], b[1] - a[1]];
  const long = Math.hypot(...along);
  const [ux, uz] = [along[0] / long, along[1] / long];
  const normal = [-uz, ux];
  const seen = normal[0] * (toward[0] - a[0]) + normal[1] * (toward[1] - a[1]) >= 0 ? 1 : -1;
  const n = [normal[0] * seen, 0, normal[1] * seen];
  const shape = new THREE.Shape([[0, y0], [long, y0], [long, y1], [0, y1]].map(([u, y]) => new THREE.Vector2(u, y)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([u, y]) => new THREE.Vector2(u, y))));
  const geometry = new THREE.ShapeGeometry(shape, 8);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  const at = (u, y) => [a[0] + ux * u, y, a[1] + uz * u];
  const tris = [];
  for (let i = 0; i < index.length; i += 3) split([index[i], index[i + 1], index[i + 2]].map((k) => [p.getX(k), p.getY(k)]), most, tris);
  for (const tri of tris) {
    const points = tri.map(([u, y]) => at(u, y));
    const face = cross(sub(points[1], points[0]), sub(points[2], points[0]));
    const order = dot(face, n) >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...points[k]);
      into.normal.push(...n);
      into.uv.push(seen > 0 ? tri[k][0] : -tri[k][0], tri[k][1]);
    }
  }
  geometry.dispose();
}

// The four walls of a box room from x[0] to x[1] and z[0] to z[1], from y0 to y1, facing in, with
// openings cut in them: `holes` by side ('-x', '+x', '-z', '+z'), each a list of outlines, each a
// list of [c, y] corners, c the room's own z (on an x side) or x (on a z side).
export function room(into, { x: [x0, x1], z: [z0, z1] }, y0, y1, holes = {}) {
  const mid = [(x0 + x1) / 2, (z0 + z1) / 2];
  const sides = {
    '-x': [[x0, z1], [x0, z0], (c) => z1 - c],
    '+x': [[x1, z0], [x1, z1], (c) => c - z0],
    '-z': [[x0, z0], [x1, z0], (c) => c - x0],
    '+z': [[x1, z1], [x0, z1], (c) => x1 - c],
  };
  for (const [side, [a, b, along]] of Object.entries(sides)) {
    wall(into, a, b, y0, y1, mid, (holes[side] ?? []).map((outline) => outline.map(([c, y]) => [along(c), y])));
  }
}

// A round opening's outline for `wall`: centred u along the wall and at height y, radius r.
export const roundHole = (u, y, r, sides = 28) => Array.from({ length: sides }, (_, i) => [u + r * Math.cos((i / sides) * TAU), y + r * Math.sin((i / sides) * TAU)]);

// A rounded-corner opening's outline for `wall`: u0 to u1 along it, y0 to y1 up it, corners of
// radius c (the foot's corners too when `foot`).
export function roundedHole(u0, u1, y0, y1, c, { foot = false, steps = 5 } = {}) {
  const arc = (cu, cy, a0) => Array.from({ length: steps + 1 }, (_, i) => {
    const a = a0 + (PI / 2) * (i / steps);
    return [cu + c * Math.cos(a), cy + c * Math.sin(a)];
  });
  return [
    ...(foot ? arc(u0 + c, y0 + c, PI) : [[u0, y0]]),
    ...(foot ? arc(u1 - c, y0 + c, PI * 1.5) : [[u1, y0]]),
    ...arc(u1 - c, y1 - c, 0),
    ...arc(u0 + c, y1 - c, PI / 2),
  ];
}

// The inside of a drum lying along z: radius r round an axis at [0, axis], from z0 to z1, from
// bearing a0 to a1 (radians round the axis from straight down, toward +x), `sides` panels round
// the whole turn and a panel to every `most` metres along it, facing in. Its texture is laid a metre
// to a metre: across, along z as the eye facing the panel has it to its right; up, round the curve.
export function drum(into, axis, r, z0, z1, { a0 = 0, a1 = TAU, sides = 36, most = 1.0 } = {}) {
  const steps = Math.max(1, Math.round(((a1 - a0) / TAU) * sides));
  const runs = Math.max(1, Math.ceil((z1 - z0) / most));
  for (let i = 0; i < steps; i += 1) {
    const [a, b] = [a0 + ((a1 - a0) * i) / steps, a0 + ((a1 - a0) * (i + 1)) / steps];
    const at = (t, z) => [r * Math.sin(t), axis - r * Math.cos(t), z];
    const mid = (a + b) / 2;
    const side = Math.sin(mid) >= 0 ? 1 : -1;
    const v = (t) => side * t * r;
    for (let j = 0; j < runs; j += 1) {
      const [za, zb] = [z0 + ((z1 - z0) * j) / runs, z0 + ((z1 - z0) * (j + 1)) / runs];
      quad(into, [at(a, za), at(b, za), at(b, zb), at(a, zb)], [-Math.sin(mid), Math.cos(mid), 0], [[side * za, v(a)], [side * za, v(b)], [side * zb, v(b)], [side * zb, v(a)]]);
    }
  }
}

// A flat ring in the x-y plane at z round [cx, cy], from r0 to r1, facing +z (1) or -z (-1): a
// hatch's frame on a wall, the face of a docking ring.
export function annulus(into, [cx, cy], r0, r1, z, facing, sides = 32) {
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
    const p = (r, t) => [cx + r * Math.cos(t), cy + r * Math.sin(t), z];
    quad(into, [p(r0, a), p(r1, a), p(r1, b), p(r0, b)], [0, 0, facing]);
  }
}

// A band round an axis along z through [cx, cy], radius r, from z0 to z1, facing in (toward the
// axis) or out.
export function band(into, [cx, cy], r, z0, z1, { inward = true, sides = 32 } = {}) {
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
    const mid = (a + b) / 2;
    const p = (t, z) => [cx + r * Math.cos(t), cy + r * Math.sin(t), z];
    const out = [Math.cos(mid), Math.sin(mid), 0];
    quad(into, [p(a, z0), p(b, z0), p(b, z1), p(a, z1)], inward ? out.map((v) => -v) : out, [[a * r, z0], [b * r, z0], [b * r, z1], [a * r, z1]]);
  }
}

// A round hatch's ring lying flat in a floor or a ceiling at height y round [x, z]: its face from r0
// to r1, facing up (1, a floor's) or down (-1, a ceiling's), and its bolts round it when `bolts`.
export function floorRing(into, [x, z], y, r0, r1, up = 1, { bolts = 0, boltInto = into, sides = 32 } = {}) {
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
    const p = (r, t) => [x + r * Math.sin(t), y, z + r * Math.cos(t)];
    quad(into, [p(r0, a), p(r1, a), p(r1, b), p(r0, b)], [0, up, 0]);
  }
  for (let i = 0; i < bolts; i += 1) {
    const a = ((i + 0.5) / bolts) * TAU;
    const r = (r0 + r1) / 2;
    cube(boltInto, 0.035, 0.02, 0.035, x + r * Math.sin(a), y + up * 0.01, z + r * Math.cos(a));
  }
}

// The ladder tube through the floor at height `y`, down to the ceiling of the deck under it (SLAB
// deep): its round lining facing in, ribs round it every 0.2 m (42), and the hatch's lip at each
// end. `lining` and `ribs` take the two.
export function hatchTube(lining, ribs, y, { r = HATCH.r, sides = 24 } = {}) {
  const [x, z] = [HATCH.x, HATCH.z];
  const lo = y - SLAB;
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
    const mid = (a + b) / 2;
    const p = (t, h) => [x + r * Math.sin(t), h, z + r * Math.cos(t)];
    quad(lining, [p(a, lo), p(b, lo), p(b, y), p(a, y)], [-Math.sin(mid), 0, -Math.cos(mid)], [[a * r, lo], [b * r, lo], [b * r, y], [a * r, y]]);
  }
  for (let h = lo + 0.1; h < y - 0.05; h += 0.2) {
    for (let i = 0; i < sides; i += 1) {
      const [a, b] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
      const mid = (a + b) / 2;
      const q = r - 0.035;
      const p = (t, k) => [x + q * Math.sin(t), k, z + q * Math.cos(t)];
      const inner = [-Math.sin(mid), 0, -Math.cos(mid)];
      quad(ribs, [p(a, h - 0.025), p(b, h - 0.025), p(b, h + 0.025), p(a, h + 0.025)], inner);
      for (const direction of [-1, 1]) {
        const edge = h + direction * 0.025;
        const back = (t) => [x + r * Math.sin(t), edge + direction * 0.012, z + r * Math.cos(t)];
        quad(ribs, [p(a, edge), p(b, edge), back(b), back(a)], [inner[0], direction, inner[2]]);
      }
    }
  }
}

// The ladder up the column from y0 to y1: two rails either side and rungs a third of a metre apart,
// on the column's +z side (LAYOUT.ladder), standing off the wall behind on brackets.
export function ladder(rails, rungs, y0, y1, { wall = null } = {}) {
  const { x, rungs: z, rails: half } = LAYOUT.ladder;
  for (const dx of [-half, half]) {
    rod(rails, [x + dx, y0, z], [x + dx, y1, z], 0.025, 6);
    if (wall !== null) for (let y = y0 + 0.6; y < y1; y += 1.2) cube(rails, 0.04, 0.04, wall - z, x + dx, y, (z + wall) / 2);
  }
  for (let y = y0 + 0.3; y < y1 - 0.05; y += 0.32) rod(rungs, [x - half, y, z], [x + half, y, z], 0.018, 5);
}

// Rocky's pod (23, 31, 37): a clear amber-tinted faceted ball of xenonite panes with thin light
// edges, a few of them catching the light, radius r round [x, y, z]. Returns its group; `edges`
// takes the edges.
export function pod(parent, [x, y, z], r, mats, { name = 'hm-pod', edges = null } = {}) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.name = name;
  parent.add(group);
  const shape = new THREE.IcosahedronGeometry(r, 1);
  const panes = new THREE.Mesh(shape, mats.podGlass);
  group.add(panes);
  const lines = edges ?? bin();
  const glints = bin();
  const p = shape.attributes.position;
  const seen = new Set();
  for (let i = 0; i < p.count; i += 3) {
    for (const [s, t] of [[i, i + 1], [i + 1, i + 2], [i + 2, i]]) {
      const a = [p.getX(s), p.getY(s), p.getZ(s)];
      const b = [p.getX(t), p.getY(t), p.getZ(t)];
      const key = [a, b].map((v) => v.map((k) => k.toFixed(3)).join(',')).sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      rod(lines, a, b, 0.006, 4);
      if (hash(seen.size * 7) > 0.8) rod(glints, a.map((v) => v * 1.012), b.map((v) => v * 1.012), 0.003, 3);
    }
  }
  if (!edges) mesh(group, lines, mats.xedge, `${name}-edges`);
  mesh(group, glints, mats.glint, `${name}-glints`);
  return group;
}

// A point light let into the ceiling, or standing where it is put, with its lens: `colour`, its
// power and how far it reaches.
export function lamp(zone, at, colour, { power = 6, distance = 7, decay = 1.6, lens = true } = {}) {
  const light = new THREE.PointLight(colour, power, distance, decay);
  light.position.set(...at);
  zone.add(light);
  if (lens) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), basic(colour, { fog: false }));
    disc.rotation.x = PI / 2;
    disc.position.set(at[0], at[1] + 0.07, at[2]);
    zone.add(disc);
  }
  return light;
}

///////////////
// Screens
///////////////

// A screen that shows a picture of the ship's cameras (userData.outside 'screen'), taken afresh
// only `rate` times a second: world/outside.js takes a picture only while a screen of it is on
// show, so the flagged screen shows for one frame in each tick, and a twin just in front of it, not
// flagged, holds the last picture between. Every picture draws the whole hangar again; taken every
// frame, the control room's two halved the frame rate. `phase` (0 to 1) staggers two screens so
// their pictures fall on different frames. A `rate` of Infinity takes a picture every frame, for a
// screen whose picture has no hangar in it.
export function twinScreen(screen) {
  const twin = new THREE.Mesh(screen.geometry, screen.material);
  twin.position.copy(screen.position);
  twin.quaternion.copy(screen.quaternion);
  twin.translateZ(0.0015);
  twin.name = `${screen.name}-held`;
  screen.parent.add(twin);
  return twin;
}
export function holdScreen(screen, twin, t, rate = 10, phase = 0) {
  if (!screen || !twin) return;
  if (twin.material !== screen.material) twin.material = screen.material;
  if (rate === Infinity) {
    screen.visible = true;
    screen.userData.tick = null;
    return;
  }
  const tick = Math.floor(t * rate + phase);
  screen.visible = tick !== screen.userData.tick;
  screen.userData.tick = tick;
}

// A screen `w` by `h` in `zone` at [x, y, z], turned to face `ry` (0 faces +z), drawn by `draw`.
export function screen(zone, w, h, draw, [x, y, z], ry = 0, rx = 0) {
  return sign(zone, w, h, draw, { x, y, z, rx, ry, ppm: 340, fog: false });
}

// A screen's near-black glass, a thin green frame and its title in green, as the film's screens.
export function titled(pen, w, h, title, color = SCREEN.green) {
  pen.fillStyle = SCREEN.glass;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = SCREEN.rule;
  pen.lineWidth = Math.max(2, h * 0.012);
  pen.strokeRect(h * 0.02, h * 0.02, w - h * 0.04, h * 0.96);
  if (title) text(pen, title, w * 0.05, h * 0.13, { font: `700 ${Math.round(h * 0.085)}px ${MONO}`, color, track: '2px' });
}

// The ship's camera lettering over a picture (27, 38, 44): LOCATION and the room's name at the top
// left, CAM. and its number at the top right, REC. ON with its red dot, PLAYBACK OFF and ENC. ON down
// the left, ENTRY. HM - WH.0081 at the foot, the rule down each side. Drawn on a clear canvas, laid
// over the picture.
export function overlay(location, cam = 'WC.4') {
  return (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    const size = Math.round(h * 0.05);
    const font = `600 ${size}px ${MONO}`;
    const ink = 'rgba(240,244,246,0.92)';
    text(pen, 'LOCATION', w * 0.06, h * 0.1, { font, color: ink });
    text(pen, location, w * 0.06, h * 0.17, { font, color: ink });
    text(pen, 'CAM.', w * 0.94, h * 0.1, { font, color: ink, align: 'right' });
    text(pen, cam, w * 0.94, h * 0.17, { font, color: ink, align: 'right' });
    text(pen, 'REC.', w * 0.1, h * 0.52, { font, color: ink });
    text(pen, 'ON', w * 0.1, h * 0.58, { font, color: ink });
    pen.fillStyle = '#E0302A';
    pen.beginPath();
    pen.arc(w * 0.1 + size * 2.4, h * 0.52 - size * 0.3, size * 0.25, 0, TAU);
    pen.fill();
    text(pen, 'PLAYBACK', w * 0.1, h * 0.65, { font, color: 'rgba(240,244,246,0.6)' });
    text(pen, 'OFF', w * 0.1, h * 0.71, { font, color: 'rgba(240,244,246,0.6)' });
    text(pen, 'ENC.', w * 0.1, h * 0.78, { font, color: ink });
    text(pen, 'ON', w * 0.1, h * 0.84, { font, color: ink });
    text(pen, 'ENTRY.  HM - WH.0081', w * 0.06, h * 0.995, { font: `600 ${Math.round(size * 0.8)}px ${MONO}`, color: ink, base: 'bottom' });
    pen.fillStyle = ink;
    pen.fillRect(w * 0.035, h * 0.05, Math.max(1, w * 0.002), h * 0.9);
    pen.fillRect(w * 0.965, h * 0.05, Math.max(1, w * 0.002), h * 0.9);
  };
}

// The sessions of the space, for the MISSION screen: green on black as the film's screens, each
// one's name after a square in the colour of its state.
const STATE_COLOURS = { working: SCREEN.green, waiting: SCREEN.amber, blocked: SCREEN.red, idle: SCREEN.dim, done: SCREEN.cyan };
export function mission(pen, w, h, { sessions = [], empty = false, listing = true } = {}) {
  titled(pen, w, h, 'MISSION', SCREEN.amber);
  if (!listing || !sessions.length) {
    const words = empty ? 'NO SPACE YET' : sessions.length ? `${sessions.length} SESSIONS` : 'NO SESSIONS';
    text(pen, words, w * 0.06, h * 0.42, { font: `600 ${Math.round(h * 0.08)}px ${MONO}`, color: SCREEN.green });
    return;
  }
  sessions.slice(0, 7).forEach((session, i) => {
    const y = h * (0.3 + i * 0.1);
    const name = String(session.name ?? session.key ?? '').toUpperCase();
    pen.fillStyle = STATE_COLOURS[session.status] ?? SCREEN.dim;
    pen.fillRect(w * 0.06, y - h * 0.025, h * 0.05, h * 0.05);
    text(pen, name, w * 0.06 + h * 0.09, y, { font: fitFont(pen, name, w * 0.8, Math.round(h * 0.065), MONO, 600), color: SCREEN.green, base: 'middle' });
  });
}

// A stencil in the film's hand: a short label on a panel or a hatch, `ink` on clear.
export function stencil(words, { ink = '#2A2C2E', weight = 700 } = {}) {
  return (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    text(pen, words, w / 2, h * 0.55, { font: fitFont(pen, words, w * 0.94, Math.round(h * 0.8), MONO, weight), color: ink, align: 'center', base: 'middle' });
  };
}
