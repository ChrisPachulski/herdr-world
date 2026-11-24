// What every file of the Trident shares: the hull's paint and the inside's materials (white padded
// liner, grey switch panels, black bolted window frames, blue hatch surrounds and handrails, yellow
// grab handles, blue deck carpet, bare aluminium racks), the lamps' colours, and the makers for what
// recurs: a rounded hatch or window frame, a handrail, a placard, a panel of switches and dials, a
// screen that holds its picture between takes, a lamp, an unseen box to point at, and the plain
// shell of a room. Everything is in the hull's coordinates, which are the room's (plan.js).
import { THREE, std, basic, box, sign, text, fitFont } from '../../../storyboard/rig.js';

const TAU = Math.PI * 2;
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

// A material that glows, unfogged: lamps, lit switches, screens.
export const lit = (color) => basic(color, { fog: false });

///////////////
// Colours
///////////////

// The hull: gloss white over a darker boot-top, the blue accent of the prong tips and the cheat
// lines, a navy trim band for the name, the orange-red of one window frame (frames 10, 12, 15, 16).
export const ACCENT = '#4C7DFF';
export const PAINT = { hull: '#E4E6E8', plate: '#B9BEC4', dark: '#2B3038', rough: 0.55 };
export const HULL = {
  white: '#E4E6E8',
  belly: '#C9CED4',      // the underside, a shade darker so it reads from below
  boot: '#2A3550',       // the boot-top along the block's lower edge
  navy: '#1F2F5C',       // the name band and the second trim
  blue: ACCENT,          // tips, cheat lines
  orange: '#D8572A',     // one bridge window's frame, the rescue placards
  ink: '#14171C',        // registration letters
  metal: '#8E969E',      // bare metal: bells, struts, the dish's feed
  foil: '#C9962E',       // the gold blanket on the gear legs and the pod's collar
  scorch: '#3B3631',     // exhaust staining behind the engines
};

export const COLOURS = {
  liner: '#E9E8E2',      // white padded wall liner, quilted in the booths
  seam: '#C9C8C0',       // the liner's seams
  panel: '#8C9399',      // grey switch panels and consoles
  panelDark: '#5B6168',
  frame: '#1A1C20',      // black window frames, bolted
  hatch: '#3A6FC4',      // blue hatch surrounds and handrails
  handle: '#F2C230',     // yellow grab handles
  carpet: '#33456A',     // blue deck carpet, with its seat tracks
  track: '#9AA1A8',      // the seat tracks, bare
  rack: '#B7BCC2',       // aluminium racks
  seat: '#4E555E',       // seat cushions, grey
  bag: '#3E7A4A',        // the sleeping bags, green
  wood: '#8A6A48',       // the galley counter's edge
  red: '#C8322A',        // seals, remove-before-flight tags
  dark: '#23272D',
};

// The lamps of the inside and the colours a screen or a lamp chip is drawn in.
export const LAMPS = {
  strip: '#F2F4FF',      // the bay's strip lamps along the ceiling corners
  warm: '#FFD9A0',       // the bunks' reading lamps, the galley
  dim: '#9FC4E8',        // the dome's instrument light
  amber: '#FFB627',
  green: '#6DFFA8',
  blue: '#7CCBFF',
  red: '#FF5A36',
};
export const SCREEN = { glass: '#061019', rule: '#1C3040', caption: '#DCE8F4', dim: '#8FA6B8', blue: '#7CCBFF', amber: '#FFB627', green: '#6DFFA8', red: '#FF8A6A' };

// Made once and shared by every file of the inside; one a file changes as it runs (a lamp that
// blinks, a screen that is redrawn) it makes for itself.
let shared = null;
export function surfaces() {
  if (shared) return shared;
  shared = {
    liner: std(COLOURS.liner, { rough: 0.9 }),
    seam: std(COLOURS.seam, { rough: 0.9 }),
    panel: std(COLOURS.panel, { rough: 0.6, metal: 0.2 }),
    panelDark: std(COLOURS.panelDark, { rough: 0.6, metal: 0.2 }),
    frame: std(COLOURS.frame, { rough: 0.5, metal: 0.4 }),
    hatch: std(COLOURS.hatch, { rough: 0.5, metal: 0.2 }),
    handle: std(COLOURS.handle, { rough: 0.45, metal: 0.2 }),
    carpet: std(COLOURS.carpet, { rough: 0.95 }),
    track: std(COLOURS.track, { rough: 0.4, metal: 0.65 }),
    rack: std(COLOURS.rack, { rough: 0.4, metal: 0.6 }),
    seat: std(COLOURS.seat, { rough: 0.9 }),
    bag: std(COLOURS.bag, { rough: 0.95 }),
    wood: std(COLOURS.wood, { rough: 0.7 }),
    red: std(COLOURS.red, { rough: 0.6 }),
    dark: std(COLOURS.dark, { rough: 0.6, metal: 0.4 }),
    glass: basic('#A8D0F0', { opacity: 0.12, side: THREE.DoubleSide, fog: false, depthWrite: false }),
    screen: lit(SCREEN.glass),
    lamp: lit(LAMPS.strip),
  };
  return shared;
}

///////////////
// Shapes
///////////////

// A rectangle w by h with its corners rounded to r, centred on the origin, as a THREE.Shape.
export function rounded(w, h, r) {
  const shape = new THREE.Shape();
  const [x, y] = [w / 2, h / 2];
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y);
  shape.quadraticCurveTo(x, -y, x, -y + r);
  shape.lineTo(x, y - r);
  shape.quadraticCurveTo(x, y, x - r, y);
  shape.lineTo(-x + r, y);
  shape.quadraticCurveTo(-x, y, -x, y - r);
  shape.lineTo(-x, -y + r);
  shape.quadraticCurveTo(-x, -y, -x + r, -y);
  return shape;
}

// A frame round a rounded opening w by h (corner r), `band` wide and `deep` thick, facing +z with
// its back on z = 0: a hatch's surround, a window's bolted frame. Returns the mesh.
export function frame(parent, w, h, r, band, deep, material, x = 0, y = 0, z = 0) {
  const outer = rounded(w + band * 2, h + band * 2, r + band);
  outer.holes.push(rounded(w, h, r));
  const geometry = new THREE.ExtrudeGeometry(outer, { depth: deep, bevelEnabled: false, curveSegments: 4 });
  const made = new THREE.Mesh(geometry, material);
  made.position.set(x, y, z);
  parent.add(made);
  return made;
}

// A flat rounded panel w by h (corner r), `deep` thick, facing +z with its back on z = 0.
export function plate(parent, w, h, r, deep, material, x = 0, y = 0, z = 0) {
  const geometry = new THREE.ExtrudeGeometry(rounded(w, h, r), { depth: deep, bevelEnabled: false, curveSegments: 4 });
  const made = new THREE.Mesh(geometry, material);
  made.position.set(x, y, z);
  parent.add(made);
  return made;
}

// A thin bar from a to b, `thick` square: a frame member, a strut.
export function bar(parent, a, b, thick, material) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const made = box(parent, thick, thick, from.distanceTo(to), material, 0, 0, 0, false);
  made.position.copy(from).lerp(to, 0.5);
  made.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.clone().sub(from).normalize());
  return made;
}

// A round tube along the points, radius r: a handrail, a ladder rail, a pipe. Returns the meshes.
const TUBE = new THREE.CylinderGeometry(1, 1, 1, 8, 1, false);
export function rail(parent, points, r, material) {
  const made = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const from = new THREE.Vector3(...points[i]);
    const to = new THREE.Vector3(...points[i + 1]);
    const piece = new THREE.Mesh(TUBE, material);
    piece.scale.set(r, from.distanceTo(to), r);
    piece.position.copy(from).lerp(to, 0.5);
    piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    parent.add(piece);
    made.push(piece);
  }
  return made;
}

// A flat four-cornered pane through the given points.
export function pane(parent, corners, material) {
  const [a, b, c, d] = corners;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  geometry.computeVertexNormals();
  const made = new THREE.Mesh(geometry, material);
  parent.add(made);
  return made;
}

// Turn a mesh to face along `normal` with its own up toward `up`, so a screen or a placard reads
// upright to the eye (a turn from +z alone leaves its roll free).
export function orient(mesh, normal, up = [0, 1, 0]) {
  const z = new THREE.Vector3(...normal).normalize();
  const x = new THREE.Vector3(...up).cross(z).normalize();
  const y = z.clone().cross(x);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  return mesh;
}

///////////////
// Drawn panels
///////////////

// A placard: words on a plate of `ground`, in `ink`, fitted to its width.
export function placard(parent, words, w, h, { ground = '#F2F2EC', ink = '#14171C', x = 0, y = 0, z = 0, rx = 0, ry = 0, ppm = 500 } = {}) {
  return sign(parent, w, h, (pen, pw, ph) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, pw, ph);
    pen.strokeStyle = ink;
    pen.lineWidth = Math.max(2, ph * 0.06);
    pen.strokeRect(ph * 0.08, ph * 0.08, pw - ph * 0.16, ph * 0.84);
    const size = fitFont(pen, words, pw * 0.86, ph * 0.56, FACE, 700, 1);
    text(pen, words, pw / 2, ph * 0.56, { font: `700 ${size}px ${FACE}`, color: ink, align: 'center', base: 'middle', track: '1px' });
  }, { x, y, z, rx, ry, ppm, fog: false });
}

// A grey panel of toggle switches, breakers, round dials and a strip of labels, laid out by `seed`
// so no two panels match: the LM's and the aft flight deck's switch panels (frames 24, 25, 28).
export function switches(pen, w, h, { seed = 1, title = '', ground = '#7E858C' } = {}) {
  pen.fillStyle = ground;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#4A5056';
  pen.lineWidth = Math.max(1, h * 0.008);
  const rows = Math.max(2, Math.round(h / (w / 6)));
  const cols = 6;
  const cw = w / cols;
  const rh = h / rows;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const k = hash(seed * 97 + r * 13 + c);
      const cx = c * cw + cw / 2;
      const cy = r * rh + rh / 2;
      pen.strokeRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
      if (k < 0.3) {
        // A round dial with its needle.
        const dr = Math.min(cw, rh) * 0.32;
        pen.fillStyle = '#101214';
        pen.beginPath();
        pen.arc(cx, cy, dr, 0, TAU);
        pen.fill();
        pen.strokeStyle = '#D8D8D0';
        pen.beginPath();
        pen.moveTo(cx, cy);
        pen.lineTo(cx + Math.cos(k * 20) * dr * 0.8, cy + Math.sin(k * 20) * dr * 0.8);
        pen.stroke();
        pen.strokeStyle = '#4A5056';
      } else if (k < 0.75) {
        // A row of toggles, each a dark base and a bright bat.
        for (let i = 0; i < 3; i += 1) {
          const tx = c * cw + cw * (0.22 + i * 0.28);
          pen.fillStyle = '#2A2E33';
          pen.fillRect(tx - cw * 0.06, cy - rh * 0.08, cw * 0.12, rh * 0.16);
          pen.fillStyle = '#E4E4DC';
          pen.fillRect(tx - cw * 0.025, cy - rh * (hash(seed + r + c + i) > 0.5 ? 0.3 : -0.06), cw * 0.05, rh * 0.24);
        }
      } else {
        // A pair of circuit breakers.
        for (let i = 0; i < 2; i += 1) {
          pen.fillStyle = '#1C1F22';
          pen.beginPath();
          pen.arc(c * cw + cw * (0.33 + i * 0.34), cy, Math.min(cw, rh) * 0.12, 0, TAU);
          pen.fill();
        }
      }
      pen.fillStyle = '#E8E8E0';
      pen.fillRect(c * cw + cw * 0.15, r * rh + rh * 0.82, cw * 0.7, rh * 0.06);
    }
  }
  if (title) text(pen, title, w * 0.03, h * 0.06, { font: `700 ${Math.round(Math.min(h * 0.08, w * 0.05))}px ${FACE}`, color: '#F2F2EC', base: 'top', track: '1px' });
}

///////////////
// Screens and lamps
///////////////

// A screen that shows a picture of the ship's camera (userData.outside 'screen'), taken afresh only
// `rate` times a second: a twin just in front of it, not flagged, holds the last picture between.
// Every picture draws the whole hangar again, so a screen taken every frame halves the frame rate.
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
  const tick = Math.floor(t * rate + phase);
  screen.visible = tick !== screen.userData.tick;
  screen.userData.tick = tick;
}

// A point light let into the ceiling, or standing where it is put, with its lens.
export function lamp(zone, at, colour, { power = 6, distance = 7, decay = 1.6, lens = true } = {}) {
  const light = new THREE.PointLight(colour, power, distance, decay);
  light.position.set(...at);
  zone.add(light);
  if (lens) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), lit(colour));
    disc.rotation.x = Math.PI / 2;
    disc.position.set(at[0], at[1] + 0.07, at[2]);
    zone.add(disc);
  }
  return light;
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
// A room's shell
///////////////

// The plain shell of a box room from x0 to x1, z0 to z1, floor to ceiling: its floor, ceiling and
// four walls facing in, each wall left open where a gap says ({ side: 'x0' | 'x1' | 'z0' | 'z1',
// at, half, high }, `at` along the wall). The walls are thin boxes on the lines given. A floor or a
// ceiling given as null is left out, for a room with a hatch through it. Returns the meshes.
export function shell(parent, { x: [x0, x1], z: [z0, z1], y: [floor, ceiling] }, mats, gaps = []) {
  const made = [];
  const [lo, hi] = [Math.min(z0, z1), Math.max(z0, z1)];
  if (mats.floor !== null) made.push(box(parent, x1 - x0, 0.04, hi - lo, mats.floor, (x0 + x1) / 2, floor - 0.02, (lo + hi) / 2, false));
  if (mats.ceiling !== null) made.push(box(parent, x1 - x0, 0.04, hi - lo, mats.ceiling ?? mats.wall, (x0 + x1) / 2, ceiling + 0.02, (lo + hi) / 2, false));
  const tall = ceiling - floor;
  const walls = [
    { side: 'x0', at: x0, from: lo, to: hi, along: 'z' },
    { side: 'x1', at: x1, from: lo, to: hi, along: 'z' },
    { side: 'z0', at: z0, from: x0, to: x1, along: 'x' },
    { side: 'z1', at: z1, from: x0, to: x1, along: 'x' },
  ];
  for (const wall of walls) {
    const cuts = gaps.filter((gap) => gap.side === wall.side).sort((a, b) => a.at - b.at);
    let start = wall.from;
    const piece = (a, b, y0, y1) => {
      if (b - a < 0.01 || y1 - y0 < 0.01) return;
      const mid = (a + b) / 2;
      const [w, d] = wall.along === 'z' ? [0.04, b - a] : [b - a, 0.04];
      const [x, z] = wall.along === 'z' ? [wall.at, mid] : [mid, wall.at];
      made.push(box(parent, w, y1 - y0, d, mats.wall, x, (y0 + y1) / 2, z, false));
    };
    for (const gap of cuts) {
      piece(start, gap.at - gap.half, floor, ceiling);
      piece(gap.at - gap.half, gap.at + gap.half, floor + (gap.high ?? tall), ceiling);
      start = gap.at + gap.half;
    }
    piece(start, wall.to, floor, ceiling);
  }
  return made;
}
