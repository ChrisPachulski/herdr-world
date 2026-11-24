// The cockpit: a small, dark bubble under the canopy's dome, over the forward end of the corridor,
// as The Mandalorian shows it (frames 25 to 34, 43). The dome seen from inside: one big arch the
// pilot looks out through, split into three by two upright bars leaning in toward its crown, a row
// of amber lamps along its top, the big side panes and the small top panes behind it, the glass
// open to what lies outside. The back wall of angular raised panels in charcoal, a row of small
// white lamps across the ceiling at the back, round gauges in the roof over the front. The pilot's
// seat in the middle at the front with its tall blocky headrest; behind it a maroon seat to port and
// a grey padded one to starboard; the Child's pram, empty, floating at the pilot's right. Consoles
// both sides with columns of amber and red lamps; at the pilot's right the throttle bank (three
// levers, lit red and blue keys, rows of keys, a lit mesh grille) and the chrome ball knob on its
// stalk; at his left the lever on a stalk; ahead and right the hooded nav screen, amber on maroon,
// lavender grids in the jump, the small panel of red lamps, toggles and amber LEDs beside it; ahead
// and left the scope that lists the sessions. A hatch in the floor beside the seat looks down into
// the crawlspace of red cables and white point lamps under the cockpit; the ladder from the corridor
// comes up through a well behind the seat, with grips and a lit rim round it.
//
// Everything is in the room's coordinates (plan.js): the hold's deck at y = 0, the nose toward +z,
// port (the pilot's left) toward +x. The many small parts are gathered into heaps of the shared
// materials, which the entry joins into a few meshes.
import { THREE, std, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { glyphRow } from '../../../storyboard/looks/kit.js';
import { COCKPIT, CANOPY, archY, LADDER, PILOT, FIT, seatBlocks } from './plan.js';
import { LAMPS, DISPLAY, FACE, sessionList, sessionKey, blink, hash, unit, surfaces, bin, quad, block, cube, rod, mesh, hitBox } from './kit.js';
import { SECONDS as JUMP, shine } from './hyperspace.js';

const TAU = Math.PI * 2;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];

///////////////
// Measurements
///////////////

// The bubble: its floor, the canopy's spring (the sill) and inner crown, its inner half-width at
// the sill, the back wall, where the floor meets the dash, the small top panes from TOPS to GLASS,
// the big side panes from GLASS to the arch at ARCH, and the front glass bowing down from the arch
// to the sill at NOSE.
const F = COCKPIT.floor;
const SILL = COCKPIT.sill;
const CROWN = COCKPIT.crown;
const HALF = COCKPIT.half;
const RISE = CROWN - SILL;
const BACK = COCKPIT.back;
const FRONT = COCKPIT.front;
const TOPS = CANOPY.top;
const GLASS = CANOPY.glass;
const ARCH = CANOPY.arch;
const NOSE = CANOPY.front;
const N = 24;                                       // steps round the dome's section, port sill to starboard sill
const ang = (i) => (i / N) * Math.PI;

// The dash under the front glass: its aft face, its body down to `low`, the kick plate forward of
// the pilot's legs.
const DASH = { face: COCKPIT.dash.from + 0.02, low: F + 0.27, kick: FRONT - 0.05, top: SILL };

// The ladder's well through the floor.
const WELL = LADDER.well;
const WX = WELL.half[0];
const W0 = WELL.at[1] - WELL.half[1];
const W1 = WELL.at[1] + WELL.half[1];
const THICK = 0.15;                                 // the floor's depth, cockpit over corridor

// The crawlspace hatch beside the seat, the space under the floor it looks into, and its cover's
// turn about its outboard edge when open, up against the wall's console.
const CRAWL = FIT.crawl;
const HATCH = { x0: CRAWL.hatch[0] - CRAWL.half[0], x1: CRAWL.hatch[0] + CRAWL.half[0], z0: CRAWL.hatch[2] - CRAWL.half[1], z1: CRAWL.hatch[2] + CRAWL.half[1] };
const SPACE = { x0: -0.2, x1: 1.35, z0: CRAWL.space.from + 0.05, z1: CRAWL.space.to - 0.05, low: CRAWL.space.low + 0.15, high: CRAWL.space.high };
const OPEN = -1.5;

// The consoles. Port: a narrow pedestal at the pilot's left carrying the lever on its stalk, and a
// cabinet on the wall outboard of the crawlspace hatch. Starboard: the throttle bank at the pilot's
// right, its shelf and the upright panel behind it, and outboard of it a cabinet running into the
// dash, forward of the pram.
const PORT = { x0: 0.45, x1: 0.68, z0: 9.05, z1: DASH.face, low: F + 0.3, top: F + 0.62 };
const WALL = { x0: HATCH.x1 + 0.03, x1: HALF, z0: 8.85, z1: DASH.face, low: F + 0.25, top: F + 0.62 };
const BANK = { x0: FIT.throttles[0] + 0.15, x1: FIT.throttles[0] - 0.3, z0: 9.45, z1: DASH.face, low: F + 0.35, shelf: F + 0.59, top: F + 0.77 };
const STAR = { x0: BANK.x1, x1: -HALF, z0: 9.47, z1: DASH.face, low: F + 0.3, top: F + 0.62 };
const LEVERS = [0.09, 0.17, 0.25].map((d) => FIT.throttles[0] - d);
const PIVOT = { y: BANK.shelf, z: FIT.throttles[2] + 0.03 };
const LEVER = { long: FIT.throttles[1] - BANK.shelf + 0.03, rest: -0.28, thrown: 0.45, full: 0.3, swing: 0.9 };

// The ball knob on its stalk inboard of the throttle bank (frame 32). Taken, it rises off its stalk
// and floats over into the pram, where it hovers; put back, it floats home.
const KNOB = { at: FIT.knob, r: 0.0175, foot: F + 0.6 };
const HOVER = [FIT.pram.at[0], FIT.pram.at[1] + 0.26, FIT.pram.at[2]];
const FLOAT = { rise: 0.12, out: 1.8, back: 1.6, settle: 0.6 };
const LIFT_U = 0.25;

// What the ball knob is doing now, for its label, which is asked for with no arguments.
const TAKEN = { out: false };

// The roof over the front: the gauge panel under the spine, facing aft and down (frame 27), and the
// amber lamp boxes under the arch's crown (frames 26, 33).
const GAUGES = { at: [0, CROWN - 0.19, ARCH - 0.42], n: unit([0, -0.75, -0.65]), size: [0.66, 0.22] };
const LAMPBOX = { from: 0.07, to: 0.58, low: CROWN - 0.27, high: CROWN - 0.18, z0: ARCH - 0.15, z1: ARCH - 0.07 };

// Colours of what lights and changes.
const AMBER = '#F0A63A';
const RED = '#FF3A2A';
const DIM_RED = '#3A0E0A';
const WHITE = new THREE.Color('#FFFFFF');
const BLUE = new THREE.Color(LAMPS.jump);

///////////////
// The floor plan
///////////////

// Where the feet may go: the eye, 1.7 m over them, is kept KEEP off every face (the walking
// camera's near plane, 5 cm, and a little more), so under the dome's curve the floor walked stops
// well inside the walls, and behind the pilot's seat clear of its tall headrest.
const KEEP = 0.16;
const WALK = 0.8;                                   // the feet's reach toward the walls
const HEADREST = { half: 0.17, aft: 8.61 };         // the headrest's sides and back, as built
export const AREAS = [
  {
    id: 'cockpit',
    name: 'Cockpit',
    zone: 'cockpit',
    budget: 30000,
    lights: 2,
    spawn: { at: LADDER.head, facing: Math.PI },
    shapes: [
      {
        kind: 'rect',
        at: [0, (BACK + KEEP + 0.01 + DASH.face - 0.04) / 2],
        half: [WALK, (DASH.face - 0.04 - BACK - KEEP - 0.01) / 2],
        y: F,
        holes: [
          { kind: 'rect', at: WELL.at, half: WELL.half },
          { kind: 'rect', at: [CRAWL.hatch[0], CRAWL.hatch[2]], half: CRAWL.half },
        ],
      },
      // Under each seat behind, the floor its sitter's eye is over, fenced in by the seat's blocks.
      ...FIT.rearSeats.map(([x, z]) => ({ kind: 'rect', at: [x, z], half: [0.12, 0.08], y: F })),
    ],
    blocks: [
      ...seatBlocks([PILOT.eye[0], PILOT.eye[2]]),
      { kind: 'rect', at: [0, HEADREST.aft - KEEP / 2 + 0.05], half: [HEADREST.half + KEEP, KEEP / 2 + 0.05] },        // the pilot's headrest
      ...FIT.rearSeats.flatMap((seat) => seatBlocks(seat, 0.5)),
      { kind: 'rect', at: [FIT.pram.at[0], FIT.pram.at[2]], half: [FIT.pram.across / 2, FIT.pram.across / 2] },
      { kind: 'rect', at: [(PORT.x0 + PORT.x1) / 2, (PORT.z0 + PORT.z1) / 2], half: [(PORT.x1 - PORT.x0) / 2, (PORT.z1 - PORT.z0) / 2] },
      { kind: 'rect', at: [(BANK.x0 + STAR.x1) / 2, (BANK.z0 + BANK.z1) / 2], half: [(BANK.x0 - STAR.x1) / 2, (BANK.z1 - BANK.z0) / 2] },
      { kind: 'rect', at: [(KNOB.at[0] + BANK.x0) / 2 + 0.02, KNOB.at[2]], half: [0.07, 0.07] },
    ],
    anchors: {
      helm: { at: PILOT.stand, facing: Math.PI },
    },
  },
];
export const DOORWAYS = [
  { id: 'ladder-hatch', between: ['corridor', 'cockpit'], at: [0, F - 0.6, WELL.at[1]], span: [2 * WX, 1.2], facing: 0 },
];

///////////////
// Pieces
///////////////

// A point of the canopy's inner skin at angle a round its section (0 the port sill, PI the
// starboard), z along it, `inset` in from it; forward of the arch the section bows down to the sill
// at NOSE. And the skin's inward normal there, in the section.
const bow = (z) => (z <= ARCH ? 1 : Math.sqrt(Math.max(0, 1 - ((z - ARCH) / (NOSE - ARCH)) ** 2)));
const inward = (a, k = 1) => unit([-Math.cos(a) / HALF, -Math.sin(a) / Math.max(1e-3, RISE * k), 0]);
function skin(a, z, inset = 0) {
  const k = bow(z);
  const n = inward(a, k);
  return [HALF * Math.cos(a) + n[0] * inset, SILL + RISE * k * Math.sin(a) + n[1] * inset, z];
}

// One triangle into a heap, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const flip = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] < 0;
  for (const p of flip ? [a, c, b] : [a, b, c]) {
    into.position.push(...p);
    into.normal.push(...(flip ? n.map((v) => -v) : n));
    into.uv.push(0, 0);
  }
}

// A flat plate of a convex outline [[x, y], ...] standing proud of a wall at z by `deep` toward
// +z, its edges square back to the wall.
function relief(into, outline, z, deep) {
  const front = outline.map(([x, y]) => [x, y, z + deep]);
  const back = outline.map(([x, y]) => [x, y, z]);
  for (let i = 1; i < front.length - 1; i += 1) tri(into, front[0], front[i], front[i + 1], Z);
  const mid = outline.reduce((sum, [x, y]) => [sum[0] + x / outline.length, sum[1] + y / outline.length], [0, 0]);
  for (let i = 0; i < outline.length; i += 1) {
    const j = (i + 1) % outline.length;
    const out = [(outline[i][0] + outline[j][0]) / 2 - mid[0], (outline[i][1] + outline[j][1]) / 2 - mid[1], 0];
    quad(into, [back[i], back[j], front[j], front[i]], out);
  }
}

// A box along any three axes, half sizes along them.
const slab = (into, c, axes, half) => block(into, c, axes, half);

// A rod bent through points.
function bent(into, points, r, sides = 6) {
  for (let i = 0; i < points.length - 1; i += 1) rod(into, points[i], points[i + 1], r, sides);
}

// Turn an object so its x runs along `right` and its y along `up`.
const BASIS = new THREE.Matrix4();
function orient(object, right, up) {
  BASIS.makeBasis(new THREE.Vector3(...right), new THREE.Vector3(...up), new THREE.Vector3(...cross(right, up)));
  object.quaternion.setFromRotationMatrix(BASIS);
}

// A group named for picking at `at`, turned so its +z faces along `n` with its +y as near up as
// that allows: a panel built in it faces whoever stands where n points.
function faced(parent, name, at, n) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  const right = unit(cross(Y, n));
  orient(group, right, cross(n, right));
  parent.add(group);
  return group;
}

// A group named for picking, at a point.
function part(parent, name, x, y, z) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

// A display drawn on a canvas of its own, painted again only when what it shows changes. It lies
// in its parent's xy plane about [x, y], facing +z.
function display(parent, name, w, h, ppm, x = 0, y = 0, lift = 0.002) {
  const texture = canvasTex(Math.round(w * ppm), Math.round(h * ppm), () => {});
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  screen.name = name;
  screen.position.set(x, y, lift);
  parent.add(screen);
  return { screen, texture, shown: '' };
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

///////////////
// The panel atlas
///////////////

// Every painted face of the cockpit is a cell of one atlas, so they all draw in one call. What is
// painted lit in it (lamps, keys, the grille, the gauges' faces) is drawn again into a second atlas
// that makes it glow.
const ATLAS = 1024;
const CELL = {
  dash: [0, 0, 1024, 140],                          // the dash's aft face, sill to knee, wall to wall
  bank: [0, 150, 360, 150],                         // the throttle bank's upright panel (frame 29)
  shelf: [360, 150, 300, 200],                      // the throttle bank's shelf, under the levers
  navSide: [660, 150, 170, 240],                    // the panel beside the nav screen (frame 30)
  column: [840, 150, 120, 360],                     // a column of amber and red lamps (frame 28)
  gauges: [0, 360, 480, 160],                       // the roof gauges' faces (frame 27)
  starTop: [480, 400, 300, 190],                    // the starboard console's top
  kick: [0, 560, 300, 190],                         // the kick plate's vents
  dashTop: [0, 760, 1024, 110],                     // the strip along the dash's top, under the glass
  back: [0, 880, 256, 140],                         // the breaker panel on a side wall
};
let GLOWS = [];
let AT = [0, 0];

// A worn plate: its tone, a lit top edge and a dark bottom edge, an inset line round it as frame 29
// shows, scratches, a screw in each corner.
function plate(pen, w, h, tone, seed) {
  pen.fillStyle = tone;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255, 255, 255, 0.08)';
  pen.fillRect(0, 0, w, 3);
  pen.fillStyle = 'rgba(0, 0, 0, 0.45)';
  pen.fillRect(0, h - 3, w, 3);
  pen.strokeStyle = 'rgba(170, 176, 182, 0.35)';
  pen.lineWidth = 2;
  pen.strokeRect(8, 8, w - 16, h - 16);
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(0, 0, 0, 0.2)' : 'rgba(190, 196, 200, 0.1)';
    pen.fillRect(w * hash(seed + i * 1.3), h * hash(seed + i * 2.7), 2 + 14 * hash(seed + i * 3.1), 1);
  }
  pen.fillStyle = '#5E6368';
  for (const [x, y] of [[5, 5], [w - 5, 5], [5, h - 5], [w - 5, h - 5]]) {
    pen.beginPath();
    pen.arc(x, y, 2.5, 0, TAU);
    pen.fill();
  }
}

// A round lamp, lit or dark; a lit one glows.
function lamp(pen, x, y, r, color, lit = true) {
  pen.fillStyle = '#0E0F10';
  pen.beginPath();
  pen.arc(x, y, r * 1.45, 0, TAU);
  pen.fill();
  pen.fillStyle = lit ? color : '#2A2624';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  if (lit) GLOWS.push({ x: AT[0] + x, y: AT[1] + y, r, color });
}

// A square key in a dark bezel, lit or dark.
function key(pen, x, y, w, h, color, lit = true) {
  pen.fillStyle = '#0B0C0D';
  pen.fillRect(x - 3, y - 3, w + 6, h + 6);
  pen.fillStyle = lit ? color : '#34373B';
  pen.fillRect(x, y, w, h);
  if (lit) {
    pen.fillStyle = 'rgba(255, 255, 255, 0.35)';
    pen.fillRect(x + w * 0.2, y + h * 0.15, w * 0.6, h * 0.18);
    GLOWS.push({ x: AT[0] + x, y: AT[1] + y, w, h, color });
  }
}

// A row of toggle switches: a dark collar, the bat thrown up or down.
function toggles(pen, x, y, n, gap, size, seed) {
  for (let i = 0; i < n; i += 1) {
    const cx = x + i * gap;
    pen.fillStyle = '#121416';
    pen.beginPath();
    pen.arc(cx, y, size * 0.5, 0, TAU);
    pen.fill();
    pen.fillStyle = '#B9BEC3';
    const up = hash(seed + i) > 0.4;
    pen.fillRect(cx - size * 0.12, up ? y - size * 0.9 : y, size * 0.24, size * 0.9);
  }
}

// A readout of amber figures behind dark glass.
function readout(pen, x, y, w, h, words) {
  pen.fillStyle = '#1A0806';
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = '#4A4F54';
  pen.lineWidth = 2;
  pen.strokeRect(x, y, w, h);
  text(pen, words, x + w - 6, y + h * 0.78, { font: fitFont(pen, words, w - 10, Math.round(h * 0.72), '"Courier New", monospace', 600), color: DISPLAY.amber, align: 'right' });
  GLOWS.push({ x: AT[0] + x + 2, y: AT[1] + y + 2, w: w - 4, h: h - 4, color: '#3A1A06' });
}

// A column of small lamps, amber and red, some dark.
function lampColumn(pen, x, y, n, step, r, seed) {
  for (let i = 0; i < n; i += 1) {
    const tone = hash(seed + i * 2.3) > 0.6 ? RED : AMBER;
    lamp(pen, x, y + i * step, r, tone, hash(seed + i * 5.1) > 0.25);
  }
}

// Each cell of the atlas.
const PAINT = {
  dash(pen, w, h) {
    plate(pen, w, h, '#2E3236', 11);
    for (let k = 0; k < 6; k += 1) {
      const x0 = w * (0.03 + k * 0.163);
      pen.strokeStyle = 'rgba(12, 13, 14, 0.8)';
      pen.lineWidth = 3;
      pen.strokeRect(x0, h * 0.12, w * 0.15, h * 0.76);
      if (k === 2 || k === 3) {
        readout(pen, x0 + w * 0.012, h * 0.2, w * 0.06, h * 0.22, ['0471', '12.6'][k - 2]);
        lampColumn(pen, x0 + w * 0.09, h * 0.24, 2, h * 0.2, h * 0.045, 20 + k);
        for (let j = 0; j < 5; j += 1) key(pen, x0 + w * (0.012 + j * 0.026), h * 0.6, w * 0.018, h * 0.16, [AMBER, '#EDEDE6', RED][j % 3], hash(30 + k * 5 + j) > 0.4);
      } else {
        toggles(pen, x0 + w * 0.02, h * 0.5, 5, w * 0.026, h * 0.14, 40 + k);
        for (let j = 0; j < 6; j += 1) lamp(pen, x0 + w * (0.02 + j * 0.022), h * 0.22, h * 0.04, j % 3 ? AMBER : RED, hash(50 + k * 6 + j) > 0.35);
        glyphRow(pen, x0 + w * 0.015, h * 0.72, 5, h * 0.09, '#8D9297', 60 + k);
      }
    }
  },
  bank(pen, w, h) {
    plate(pen, w, h, '#3A4044', 71);
    pen.strokeStyle = 'rgba(200, 206, 210, 0.5)';
    pen.lineWidth = 2;
    pen.strokeRect(w * 0.05, h * 0.08, w * 0.86, h * 0.5);
    key(pen, w * 0.1, h * 0.14, w * 0.09, h * 0.3, '#3A6BFF');
    key(pen, w * 0.32, h * 0.14, w * 0.15, h * 0.3, '#FF6A5E');
    key(pen, w * 0.53, h * 0.14, w * 0.15, h * 0.3, '#FF6A5E');
    for (let j = 0; j < 3; j += 1) lamp(pen, w * (0.75 + j * 0.06), h * 0.48, h * 0.03, j ? '#2A0C0A' : RED, j === 0);
    lamp(pen, w * 0.27, h * 0.22, h * 0.02, '#1C2A55', false);
    lamp(pen, w * 0.49, h * 0.22, h * 0.02, '#1C2A55', false);
    // The mesh grille under them, lit from behind.
    const [gx, gy, gw, gh] = [w * 0.38, h * 0.66, w * 0.3, h * 0.26];
    pen.fillStyle = '#0A0B0C';
    pen.fillRect(gx, gy, gw, gh);
    GLOWS.push({ x: AT[0] + gx, y: AT[1] + gy, w: gw, h: gh, color: '#9AA4AA', mesh: true });
    pen.fillStyle = '#D8E0E4';
    for (let r = 0; r < 6; r += 1) for (let c = 0; c < 14; c += 1) pen.fillRect(gx + 2 + (c * gw) / 14 + (r % 2 ? gw / 28 : 0), gy + 2 + (r * gh) / 6, gw / 22, gh / 9);
  },
  shelf(pen, w, h) {
    plate(pen, w, h, '#33383C', 81);
    for (let j = 0; j < 5; j += 1) key(pen, w * (0.06 + j * 0.1), h * 0.12, w * 0.075, h * 0.12, j === 3 ? RED : '#3A6BFF');
    const row = ['#3A4A8A', '#55595D', RED, '#EDEDE6', '#3A6BFF'];
    for (let j = 0; j < 5; j += 1) key(pen, w * (0.06 + j * 0.1), h * 0.34, w * 0.075, h * 0.12, row[j], j > 1);
    for (let j = 0; j < 2; j += 1) key(pen, w * 0.62, h * (0.3 + j * 0.15), w * 0.07, h * 0.1, RED);
    toggles(pen, w * 0.1, h * 0.75, 4, w * 0.1, h * 0.1, 84);
    glyphRow(pen, w * 0.08, h * 0.9, 6, h * 0.06, '#C04A3A', 85);
  },
  navSide(pen, w, h) {
    plate(pen, w, h, '#3A3F43', 91);
    glyphRow(pen, w * 0.12, h * 0.06, 3, h * 0.05, '#7D8287', 92);
    lamp(pen, w * 0.3, h * 0.2, w * 0.08, '#4A0E0A', false);
    lamp(pen, w * 0.7, h * 0.2, w * 0.08, '#4A0E0A', false);
    pen.strokeStyle = '#7D8287';
    pen.lineWidth = 2;
    pen.strokeRect(w * 0.15, h * 0.32, w * 0.7, h * 0.36);
    key(pen, w * 0.25, h * 0.36, w * 0.18, h * 0.08, '#EDEDE6');
    key(pen, w * 0.25, h * 0.47, w * 0.18, h * 0.06, '#3A6BFF');
    toggles(pen, w * 0.34, h * 0.64, 2, w * 0.34, w * 0.14, 93);
    for (let j = 0; j < 5; j += 1) lamp(pen, w * (0.14 + j * 0.18), h * 0.86, w * 0.045, '#FF7A1A');
  },
  column(pen, w, h) {
    plate(pen, w, h, '#2C3034', 101);
    lampColumn(pen, w * 0.3, h * 0.08, 9, h * 0.1, w * 0.07, 102);
    lampColumn(pen, w * 0.7, h * 0.12, 8, h * 0.1, w * 0.06, 103);
  },
  gauges(pen, w, h) {
    plate(pen, w, h, '#24272A', 131);
    for (let i = 0; i < 3; i += 1) {
      const [cx, cy, r] = [w * (0.2 + i * 0.3), h * 0.5, h * 0.36];
      pen.fillStyle = '#C9D6D2';
      pen.beginPath();
      pen.arc(cx, cy, r, 0, TAU);
      pen.fill();
      GLOWS.push({ x: AT[0] + cx, y: AT[1] + cy, r, color: '#7E8C88', disc: true });
      pen.strokeStyle = '#1C1F22';
      pen.lineWidth = r * 0.08;
      pen.beginPath();
      pen.arc(cx, cy, r * 0.62, 0, TAU);
      pen.stroke();
      for (let k = 0; k < 4; k += 1) {
        const a = (k * Math.PI) / 2 + i * 0.4;
        pen.beginPath();
        pen.moveTo(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62);
        pen.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        pen.stroke();
      }
      pen.fillStyle = '#1C1F22';
      pen.beginPath();
      pen.arc(cx, cy, r * 0.22, 0, TAU);
      pen.fill();
    }
  },
  starTop(pen, w, h) {
    plate(pen, w, h, '#30353A', 121);
    lampColumn(pen, w * 0.86, h * 0.14, 6, h * 0.14, h * 0.035, 122);
    lampColumn(pen, w * 0.93, h * 0.2, 5, h * 0.14, h * 0.03, 123);
    toggles(pen, w * 0.12, h * 0.35, 5, w * 0.12, h * 0.11, 124);
    for (let j = 0; j < 5; j += 1) key(pen, w * (0.1 + j * 0.12), h * 0.62, w * 0.08, h * 0.12, [RED, AMBER, '#EDEDE6'][j % 3], hash(125 + j) > 0.3);
  },
  kick(pen, w, h) {
    plate(pen, w, h, '#26292C', 161);
    for (let i = 0; i < 4; i += 1) {
      pen.fillStyle = '#121416';
      pen.fillRect(w * (0.08 + i * 0.22), h * 0.2, w * 0.16, h * 0.55);
      pen.fillStyle = 'rgba(160, 166, 170, 0.25)';
      for (let k = 0; k < 6; k += 1) pen.fillRect(w * (0.09 + i * 0.22), h * (0.24 + k * 0.08), w * 0.14, 2);
    }
  },
  dashTop(pen, w, h) {
    plate(pen, w, h, '#2A2E32', 141);
    for (let i = 0; i < 46; i += 1) {
      const x = w * (0.02 + i * 0.0213);
      if (i % 9 === 8) continue;
      const tone = [AMBER, RED, AMBER, '#EDEDE6'][Math.floor(hash(i + 142) * 4)];
      lamp(pen, x, h * 0.32, h * 0.07, tone, hash(i * 2.1 + 143) > 0.45);
    }
    toggles(pen, w * 0.03, h * 0.75, 30, w * 0.032, h * 0.12, 144);
  },
  back(pen, w, h) {
    plate(pen, w, h, '#2E3236', 151);
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 6; c += 1) {
        pen.fillStyle = '#16181A';
        pen.fillRect(w * (0.08 + c * 0.145), h * (0.14 + r * 0.27), w * 0.09, h * 0.2);
        pen.fillStyle = hash(r * 6 + c + 152) > 0.25 ? '#A9AEB3' : '#B8923E';
        pen.fillRect(w * (0.095 + c * 0.145), h * (0.16 + r * 0.27) + (hash(r * 7 + c) > 0.5 ? 0 : h * 0.08), w * 0.06, h * 0.06);
      }
    }
  },
};

// The atlas, and its glow: black but for what is lit.
function atlases() {
  GLOWS = [];
  const map = canvasTex(ATLAS, ATLAS, (pen) => {
    pen.fillStyle = '#2A2E32';
    pen.fillRect(0, 0, ATLAS, ATLAS);
    for (const [name, [x, y, w, h]] of Object.entries(CELL)) {
      AT = [x, y];
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      PAINT[name](pen, w, h);
      pen.restore();
    }
  });
  const glow = canvasTex(ATLAS, ATLAS, (pen) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, ATLAS, ATLAS);
    if (map.image?.width) {
      pen.globalAlpha = 0.3;
      pen.drawImage(map.image, 0, 0);
      pen.globalAlpha = 1;
    }
    for (const g of GLOWS) {
      pen.fillStyle = g.color;
      if (g.w !== undefined) {
        pen.fillRect(g.x, g.y, g.w, g.h);
        if (g.mesh) {
          pen.fillStyle = '#000000';
          for (let c = 0; c <= 14; c += 1) pen.fillRect(g.x + (c * g.w) / 14 - 1, g.y, 2, g.h);
        }
      } else {
        pen.beginPath();
        pen.arc(g.x, g.y, g.r, 0, TAU);
        pen.fill();
      }
    }
  });
  return { map, glow };
}

// The uvs of one cell of the atlas, corner by corner from the lower left.
function cellUv(cell) {
  const [x, y, cw, ch] = CELL[cell];
  const [u0, u1, v0, v1] = [x / ATLAS, (x + cw) / ATLAS, 1 - (y + ch) / ATLAS, 1 - y / ATLAS];
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
}

// A flat face laid with one cell of the atlas: about c, along `right` and `up`, w by h metres,
// lifted off its surface by `lift`.
function face(into, cell, c, right, up, w, h, lift = 0.003) {
  const n = cross(right, up);
  const at = (i, j) => [0, 1, 2].map((d) => c[d] + n[d] * lift + (right[d] * i * w) / 2 + (up[d] * j * h) / 2);
  quad(into, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], n, cellUv(cell));
}

///////////////
// The displays
///////////////

// The nav screen (frame 30): amber on maroon, a column of marks down its left, a list of entries
// over a list of targets, and the planet as a wireframe globe in a broken ring of its range, with
// brackets and markers round its edges. With the course set for home, the top entry reads HOME and
// the globe's target is lit. In the jump (frame 34) it shows two perspective grids in lavender, one
// over the other, running toward the gap between them.
function drawNav(pen, w, h, view) {
  const ink = DISPLAY.ink;
  pen.fillStyle = DISPLAY.back;
  pen.fillRect(0, 0, w, h);
  const u = h / 100;
  pen.strokeStyle = view.jump === null ? ink : DISPLAY.grid;
  pen.fillStyle = pen.strokeStyle;
  pen.lineWidth = Math.max(1, 0.6 * u);
  // The brackets round the edges, and the markers on the right.
  pen.beginPath();
  pen.moveTo(w * 0.26, 6 * u);
  pen.lineTo(w * 0.26, 94 * u);
  pen.lineTo(w * 0.92, 94 * u);
  pen.moveTo(w * 0.9, 6 * u);
  pen.lineTo(w * 0.9, 50 * u);
  pen.lineTo(w * 0.93, 50 * u);
  pen.stroke();
  for (const y of [10, 50, 88]) {
    pen.beginPath();
    pen.moveTo(w * 0.97, (y - 2.5) * u);
    pen.lineTo(w * 0.94, y * u);
    pen.lineTo(w * 0.97, (y + 2.5) * u);
    pen.fill();
  }
  if (view.jump !== null) {
    drawGrid(pen, w, h, view.jump);
    glyphRow(pen, w * 0.06, 90 * u, 3, 5 * u, DISPLAY.grid, 171);
    glyphRow(pen, w * 0.06, 8 * u, 3, 5 * u, DISPLAY.grid, 172);
  } else {
    // The marks down the left.
    for (let i = 0; i < 7; i += 1) {
      const [x, y, r] = [w * 0.12, (12 + i * 12) * u, 3.4 * u];
      pen.beginPath();
      if (i % 3 === 0) pen.arc(x, y, r, 0, TAU);
      else if (i % 3 === 1) for (let k = 0; k <= 6; k += 1) pen[k ? 'lineTo' : 'moveTo'](x + Math.cos((k * TAU) / 6) * r, y + Math.sin((k * TAU) / 6) * r);
      else {
        pen.moveTo(x, y - r);
        pen.lineTo(x + r, y + r);
        pen.lineTo(x - r, y + r);
        pen.closePath();
      }
      pen.stroke();
    }
    // The entries over the targets: the course at the top.
    const rows = view.home ? ['HOME', 'PLOTTED'] : [view.orbit ? 'ORBIT' : 'DOCKED', 'COURSE'];
    rows.forEach((word, i) => {
      pen.fillStyle = !i && view.home ? 'rgba(240, 166, 58, 0.5)' : 'rgba(240, 166, 58, 0.2)';
      pen.fillRect(w * 0.3, (6 + i * 11) * u, w * 0.24, 8.5 * u);
      text(pen, word, w * 0.31, (12.6 + i * 11) * u, { font: fitFont(pen, word, w * 0.22, Math.round(7.5 * u), FACE, 700), color: i ? ink : '#FFE2B0' });
    });
    for (let i = 0; i < 4; i += 1) {
      const y = (46 + i * 11) * u;
      pen.fillStyle = ink;
      pen.beginPath();
      pen.arc(w * 0.32, y, 2.8 * u, 0, TAU);
      pen.fill();
      pen.fillStyle = 'rgba(240, 166, 58, 0.16)';
      pen.fillRect(w * 0.35, y - 3.2 * u, w * 0.17, 6.4 * u);
      glyphRow(pen, w * 0.36, y - 2.4 * u, 4, 4.6 * u, ink, 180 + i);
    }
    // The planet, its range ring broken on the left, and the target on it.
    const [cx, cy, r] = [w * 0.7, 48 * u, 27 * u];
    pen.strokeStyle = '#7B87C8';
    pen.lineWidth = Math.max(1.5, 0.9 * u);
    pen.beginPath();
    pen.arc(cx, cy, r * 1.32, Math.PI * 0.62, Math.PI * 1.45);
    pen.stroke();
    pen.strokeStyle = '#F7E6B0';
    pen.lineWidth = Math.max(1, 0.6 * u);
    pen.beginPath();
    pen.arc(cx, cy, r, 0, TAU);
    pen.stroke();
    for (let k = 1; k < 7; k += 1) {
      const yy = cy - r + (2 * r * k) / 7;
      const half = Math.sqrt(Math.max(0, r * r - (yy - cy) ** 2));
      pen.beginPath();
      pen.moveTo(cx - half, yy);
      pen.lineTo(cx + half, yy);
      pen.stroke();
    }
    for (let k = 1; k < 6; k += 1) {
      pen.beginPath();
      pen.ellipse(cx, cy, r * Math.abs(Math.cos((k * Math.PI) / 6)), r, 0, 0, TAU);
      pen.stroke();
    }
    pen.strokeStyle = view.home ? '#FFE2B0' : '#7B87C8';
    pen.lineWidth = Math.max(1.5, 0.9 * u);
    pen.beginPath();
    pen.arc(cx - r * 0.12, cy + r * 0.12, 3.4 * u, 0, TAU);
    pen.stroke();
  }
  pen.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// Two perspective grids, the upper hung over the lower with a gap between them, their cross
// lines running toward it as the ship runs on (`run`, 0 to 9 and round again).
function drawGrid(pen, w, h, run) {
  const [x0, x1] = [w * 0.29, w * 0.88];
  const mid = (x0 + x1) / 2;
  pen.strokeStyle = DISPLAY.grid;
  pen.lineWidth = Math.max(1, h * 0.007);
  for (const [far, near] of [[h * 0.4, h * 0.1], [h * 0.58, h * 0.9]]) {
    const span = near - far;
    pen.beginPath();
    for (let k = -5; k <= 5; k += 1) {
      pen.moveTo(mid + (k / 5) * (x1 - x0) * 0.2, far);
      pen.lineTo(mid + (k / 5) * (x1 - x0) * 0.5, near);
    }
    for (let k = 0; k < 9; k += 1) {
      const d = ((k + run) % 9) / 9;
      const y = far + span * d * d;
      const reach = 0.2 + 0.3 * d * d;
      pen.moveTo(mid - (x1 - x0) * reach, y);
      pen.lineTo(mid + (x1 - x0) * reach, y);
    }
    pen.stroke();
    pen.fillStyle = 'rgba(185, 166, 232, 0.35)';
    pen.fillRect(x0, far - (span > 0 ? 0 : h * 0.012), x1 - x0, h * 0.012);
  }
}

// The scope's list is kit.js's, amber on maroon.
const drawScope = (pen, w, h, drive) => sessionList(pen, w, h, drive, 'SESSIONS');

///////////////
// The ball knob's way
///////////////

function bezier3(a, b, c, e, s) {
  const k = [(1 - s) ** 3, 3 * s * (1 - s) ** 2, 3 * s * s * (1 - s), s ** 3];
  return [0, 1, 2].map((d) => k[0] * a[d] + k[1] * b[d] + k[2] * c[d] + k[3] * e[d]);
}

// Where the knob is at u along its way: up off its stalk, then over in an arc into the pram.
export function knobAt(u) {
  const home = KNOB.at;
  const lift = [home[0], home[1] + FLOAT.rise, home[2]];
  if (u <= LIFT_U) return [home[0], home[1] + FLOAT.rise * smooth(u / LIFT_U), home[2]];
  const pull = [[home[0] - 0.12, home[1] + 0.32, home[2] - 0.05], [HOVER[0] + 0.15, HOVER[1] + 0.22, HOVER[2] + 0.12]];
  return bezier3(lift, pull[0], pull[1], HOVER, smooth((u - LIFT_U) / (1 - LIFT_U)));
}

///////////////
// The seats
///////////////

// The pilot's seat (frames 26, 27, 33): a pedestal and a swivel, the cushion, a wide back of
// angular raised plates leaning a little back, bolsters, arms, and the tall blocky headrest in its
// frame, the eye in front of it.
function pilotSeat(b) {
  const [x, , z] = PILOT.eye;
  const lean = 0.08;
  const up = [0, Math.cos(lean), -Math.sin(lean)];
  const out = [0, Math.sin(lean), Math.cos(lean)];
  const axes = [X, up, out];
  const backAt = (along, off = 0, dx = 0) => add(add([x + dx, F + 0.47, z - 0.25], up, along), out, off);
  cube(b.dark, 0.46, 0.04, 0.46, x, F + 0.02, z + 0.02);
  rod(b.chrome, [x, F, z + 0.02], [x, F + 0.36, z + 0.02], 0.06, 10);
  cube(b.dark, 0.44, 0.06, 0.4, x, F + 0.38, z + 0.05);
  cube(b.pad, 0.56, 0.1, 0.46, x, F + 0.46, z + 0.06);
  rod(b.pad, [x - 0.28, F + 0.47, z + 0.29], [x + 0.28, F + 0.47, z + 0.29], 0.05, 8);
  slab(b.dark, backAt(0.42, -0.04), axes, [0.29, 0.44, 0.04]);
  slab(b.pad, backAt(0.4, 0.015), axes, [0.25, 0.38, 0.03]);
  for (const side of [-1, 1]) slab(b.pad, backAt(0.36, 0.03, side * 0.24), axes, [0.05, 0.32, 0.05]);
  // The plates on its back, as frame 26 shows them from behind: a chevron over two angled panels.
  for (const side of [-1, 1]) {
    const tilt = unit([side * Math.cos(0.5), Math.sin(0.5) * up[1], Math.sin(0.5) * up[2]]);
    slab(b.raised, backAt(0.62, -0.09, side * 0.12), [tilt, cross(tilt, out).map((v) => -v), out], [0.14, 0.04, 0.012]);
    slab(b.raised, backAt(0.32, -0.09, side * 0.15), axes, [0.1, 0.18, 0.012]);
    slab(b.raised, backAt(0.08, -0.09, side * 0.15), axes, [0.1, 0.05, 0.012]);
  }
  // The headrest: tall and blocky, in a frame of its own.
  slab(b.pad, backAt(1.06, -0.01), axes, [0.12, 0.2, 0.05]);
  slab(b.dark, backAt(1.06, -0.07), axes, [0.145, 0.23, 0.015]);
  slab(b.raised, backAt(1.27, -0.04), axes, [0.145, 0.025, 0.05]);
  for (const side of [-1, 1]) {
    slab(b.raised, backAt(1.06, -0.04, side * 0.135), axes, [0.02, 0.22, 0.05]);
    slab(b.dark, backAt(0.86, -0.05, side * 0.1), axes, [0.025, 0.06, 0.02]);
  }
  // The arms.
  for (const side of [-1, 1]) {
    cube(b.pad, 0.07, 0.05, 0.34, x + side * 0.32, F + 0.66, z + 0.02);
    cube(b.dark, 0.04, 0.17, 0.04, x + side * 0.32, F + 0.56, z + 0.14);
    cube(b.dark, 0.04, 0.17, 0.04, x + side * 0.32, F + 0.56, z - 0.12);
  }
}

// A seat behind the pilot at [x, z], padded in `pad` (frames 25, 27, 28): a pedestal, the cushion,
// a back leaning a little, its headrest; the port one in maroon channels, the starboard one in grey
// padded rolls under a dark harness.
function rearSeat(b, [x, z], pad, harness) {
  const lean = 0.1;
  const up = [0, Math.cos(lean), -Math.sin(lean)];
  const out = [0, Math.sin(lean), Math.cos(lean)];
  const axes = [X, up, out];
  const backAt = (along, off = 0, dx = 0) => add(add([x + dx, F + 0.44, z - 0.24], up, along), out, off);
  cube(b.dark, 0.36, 0.04, 0.36, x, F + 0.02, z);
  rod(b.chrome, [x, F, z], [x, F + 0.34, z], 0.05, 8);
  cube(pad, 0.5, 0.09, 0.42, x, F + 0.42, z + 0.02);
  rod(pad, [x - 0.25, F + 0.43, z + 0.23], [x + 0.25, F + 0.43, z + 0.23], 0.045, 8);
  slab(b.dark, backAt(0.36, -0.05), axes, [0.25, 0.38, 0.03]);
  if (harness) {
    for (let k = 0; k < 5; k += 1) slab(pad, backAt(0.08 + k * 0.145, 0.0), axes, [0.22, 0.06, 0.04]);
    for (const side of [-1, 1]) rod(b.strap, backAt(0.66, 0.045, side * 0.14), backAt(0.36, 0.045, 0), 0.018, 4);
    rod(b.strap, backAt(0.36, 0.045, 0), backAt(0.02, 0.045, 0), 0.018, 4);
    slab(b.chrome, backAt(0.36, 0.06), axes, [0.03, 0.03, 0.01]);
  } else {
    for (let k = 0; k < 4; k += 1) slab(pad, backAt(0.36, 0.0, (k - 1.5) * 0.11), axes, [0.05, 0.34, 0.035]);
    for (const side of [-1, 1]) slab(pad, backAt(0.34, 0.01, side * 0.22), axes, [0.035, 0.32, 0.05]);
  }
  slab(pad, backAt(0.86, -0.02), axes, [0.15, 0.1, 0.045]);
  slab(b.dark, backAt(0.86, -0.07), axes, [0.17, 0.12, 0.012]);
}

///////////////
// build
///////////////

export function build({ zones }) {
  const zone = zones.cockpit;
  const s = surfaces();
  const look = {
    glass: basic('#9DB0C2', { opacity: 0.05 }),
    panel: std('#FFFFFF', { rough: 0.6, metal: 0.3, flat: false }),
    pad: std('#5A5E62', { rough: 0.85 }),
    lining: std('#B4AC9C', { rough: 0.95, flat: false }),
    lidLining: std('#8E9194', { rough: 0.6, metal: 0.4, flat: false, side: THREE.BackSide }),
    silver: std('#E4E8EC', { rough: 0.22, metal: 0.6, flat: false, emissive: '#2A2C2E', ei: 1 }),
  };
  const { map, glow } = atlases();
  look.panel.map = map;
  look.panel.emissiveMap = glow;
  look.panel.emissive = new THREE.Color('#FFFFFF');
  look.panel.emissiveIntensity = 1;
  look.lining.side = THREE.BackSide;
  const b = {
    wall: bin(), dark: bin(), raised: bin(), frame: bin(), deck: bin(), pad: bin(), maroon: bin(), grey: bin(), strap: bin(),
    chrome: bin(), pipe: bin(), grille: bin(), cable: bin(), panel: bin(), glass: bin(), amber: bin(), white: bin(), red: bin(),
    strip: bin(),
  };

  // ---- The floor, round the well and the crawlspace hatch ----
  const floor = (x0, x1, z0, z1) => quad(b.deck, [[x0, F, z0], [x1, F, z0], [x1, F, z1], [x0, F, z1]], Y);
  floor(-HALF, HALF, BACK, W0);
  floor(-HALF, -WX, W0, W1);
  floor(WX, HALF, W0, W1);
  floor(-HALF, HALF, W1, HATCH.z0);
  floor(-HALF, HATCH.x0, HATCH.z0, HATCH.z1);
  floor(HATCH.x1, HALF, HATCH.z0, HATCH.z1);
  floor(-HALF, HALF, HATCH.z1, NOSE);

  // ---- The walls under the sill, and the dome ----
  for (const side of [-1, 1]) {
    const x = side * HALF;
    quad(b.wall, [[x, F, BACK], [x, F, NOSE], [x, SILL, NOSE], [x, SILL, BACK]], [-side, 0, 0]);
  }
  // The dome, aft to fore: solid behind the small top panes; the small top panes either side of
  // the spine; the big side panes from the sill nearly to the spine; then the front glass.
  const glassAt = (row, i) => (row === 1 && ((i >= 8 && i < 11) || (i >= 13 && i < 16))) || (row === 2 && (i < 10 || i >= 14));
  const middle = [0, SILL + 0.3, 8.6];
  [[BACK, TOPS], [TOPS, GLASS], [GLASS, ARCH]].forEach(([z0, z1], row) => {
    for (let i = 0; i < N; i += 1) {
      const corners = [skin(ang(i), z0), skin(ang(i + 1), z0), skin(ang(i + 1), z1), skin(ang(i), z1)];
      const mid = corners.reduce((sum, p) => add(sum, p, 0.25), [0, 0, 0]);
      quad(glassAt(row, i) ? b.glass : b.wall, corners, sub(middle, mid));
    }
  });
  const STEPS = 6;
  for (let r = 0; r < STEPS; r += 1) {
    const [z0, z1] = [ARCH + ((NOSE - ARCH) * r) / STEPS, ARCH + ((NOSE - ARCH) * (r + 1)) / STEPS];
    for (let i = 0; i < N; i += 1) {
      const corners = [skin(ang(i), z0), skin(ang(i + 1), z0), skin(ang(i + 1), z1), skin(ang(i), z1)];
      const mid = corners.reduce((sum, p) => add(sum, p, 0.25), [0, 0, 0]);
      quad(b.glass, corners, sub([0, SILL + 0.5, ARCH - 0.6], mid));
    }
  }

  // ---- The canopy's frame ----
  // A frame round the section at z from step i0 to i1, `thick` deep into the bubble and `depth`
  // along it.
  const arc = (into, z, i0, i1, thick, depth) => {
    for (let i = i0; i < i1; i += 1) {
      const [p, q] = [skin(ang(i), z, thick / 2), skin(ang(i + 1), z, thick / 2)];
      const along = sub(q, p);
      slab(into, add(p, along, 0.5), [along, inward(ang(i + 0.5)), Z], [Math.hypot(...along) / 2 + thick * 0.18, thick / 2, depth / 2]);
    }
  };
  // A frame along the dome at angle a, from z0 to z1.
  const rail = (into, a, z0, z1, wide, thick) => {
    const tangent = [-Math.sin(a) * HALF, Math.cos(a) * RISE, 0];
    slab(into, skin(a, (z0 + z1) / 2, thick / 2), [tangent, inward(a), Z], [wide / 2, thick / 2, (z1 - z0) / 2]);
  };
  arc(b.frame, BACK + 0.04, 0, N, 0.07, 0.08);
  arc(b.frame, TOPS, 0, N, 0.06, 0.08);
  arc(b.frame, GLASS, 0, N, 0.08, 0.1);
  arc(b.frame, 8.1, 8, 16, 0.04, 0.05);
  arc(b.frame, ARCH, 0, N, 0.13, 0.16);
  for (const i of [8, 16]) rail(b.frame, ang(i), TOPS, GLASS, 0.06, 0.05);
  for (const i of [11, 13]) rail(b.frame, ang(i), TOPS, GLASS, 0.05, 0.05);
  for (const i of [10, 14]) rail(b.frame, ang(i), GLASS, ARCH, 0.08, 0.06);
  for (const side of [-1, 1]) cube(b.frame, 0.1, 0.06, ARCH - GLASS, side * (HALF - 0.05), SILL + 0.03, (GLASS + ARCH) / 2);
  // The spine's two pipes, from the back wall to the arch.
  for (const x of [-0.1, 0.1]) {
    const a = Math.acos(x / HALF);
    rod(b.pipe, skin(a, BACK + 0.1, 0.05), skin(a, ARCH - 0.2, 0.05), 0.016, 6);
  }
  // The two upright bars splitting the front into three (frames 33, 26): from the dash's top, a
  // little forward, leaning back and in to the arch's crown, wider at their feet.
  for (const side of [-1, 1]) {
    const foot = [side * CANOPY.bars, DASH.top, ARCH + 0.62];
    const head = [side * CANOPY.barsTop, SILL + archY(CANOPY.barsTop, HALF - 0.1, RISE - 0.13), ARCH + 0.02];
    const along = sub(head, foot);
    const n = unit(cross(along, X));
    for (let k = 0; k < 4; k += 1) {
      const [a, c] = [add(foot, along, k / 4), add(foot, along, (k + 1) / 4)];
      const wide = 0.12 - 0.05 * ((k + 0.5) / 4);
      slab(b.frame, add(a, sub(c, a), 0.5), [X, sub(c, a), n], [wide / 2, Math.hypot(...sub(c, a)) / 2 + 0.01, 0.04]);
    }
  }
  // The amber lamps along the arch's top (frames 26, 33): two boxes under its crown, a gap between
  // them, two rows of small lamps on their aft faces, a few white.
  for (const side of [-1, 1]) {
    const [x0, x1] = [side * LAMPBOX.from, side * LAMPBOX.to];
    cube(b.dark, Math.abs(x1 - x0), LAMPBOX.high - LAMPBOX.low, LAMPBOX.z1 - LAMPBOX.z0, (x0 + x1) / 2, (LAMPBOX.low + LAMPBOX.high) / 2, (LAMPBOX.z0 + LAMPBOX.z1) / 2);
    for (let row = 0; row < 2; row += 1) {
      for (let k = 0; k < 8; k += 1) {
        if (hash(k * 1.7 + row * 5 + side) < 0.12) continue;
        const white = hash(k * 3.1 + row * 7 + (side > 0 ? 0 : 11)) > 0.72;
        cube(white ? b.white : b.amber, 0.03, 0.018, 0.006, side * (LAMPBOX.from + 0.04 + k * 0.064), LAMPBOX.low + 0.028 + row * 0.035, LAMPBOX.z0 - 0.003);
      }
    }
  }

  // ---- The back wall (frame 25) ----
  // Upright from the floor to the dome: charcoal, the angular raised panels on it, small lamps in
  // columns in them, and the row of white lamps across the ceiling over it.
  quad(b.wall, [[-HALF, F, BACK], [HALF, F, BACK], [HALF, SILL, BACK], [-HALF, SILL, BACK]], Z);
  for (let i = 0; i < N; i += 1) {
    const [p, q] = [skin(ang(i), BACK), skin(ang(i + 1), BACK)];
    quad(b.wall, [[p[0], SILL, BACK], [q[0], SILL, BACK], q, p], Z);
  }
  const PANELS = [
    [[0.6, 2.32], [1.35, 2.32], [1.35, 2.8], [1.2, 2.95], [0.6, 2.95]],
    [[0.62, 3.05], [1.25, 3.05], [1.25, 3.4], [0.95, 3.95], [0.62, 3.95]],
    [[0.12, 3.05], [0.52, 3.05], [0.52, 4.0], [0.32, 4.22], [0.12, 4.22]],
    [[0.12, 2.32], [0.5, 2.32], [0.5, 2.88], [0.12, 2.95]],
  ];
  for (const side of [-1, 1]) {
    for (const outline of PANELS) relief(b.raised, outline.map(([x, y]) => [side * x, y]), BACK, 0.03);
    // Lamp columns in the outer upper panel and the inner one: red and amber, a white one or two.
    for (let k = 0; k < 6; k += 1) {
      cube(hash(k * 1.9 + side) > 0.65 ? b.red : b.amber, 0.025, 0.018, 0.008, side * 0.72, 3.2 + k * 0.07, BACK + 0.034);
      if (k < 4) cube(hash(k * 2.7 + side) > 0.5 ? b.red : b.white, 0.025, 0.018, 0.008, side * 0.78, 3.27 + k * 0.07, BACK + 0.034);
    }
    for (let k = 0; k < 3; k += 1) cube(b.white, 0.02, 0.04, 0.008, side * 0.3, 3.45 + k * 0.1, BACK + 0.034);
    // A small box on the outer lower panel, its face a column of lamps.
    cube(b.raised, 0.16, 0.2, 0.08, side * 1.24, 2.62, BACK + 0.07);
    face(b.panel, 'column', [side * 1.24, 2.62, BACK + 0.11], X, Y, 0.06, 0.18, 0.001);
  }
  cube(b.raised, 0.16, 1.35, 0.03, 0, 3.72, BACK + 0.015);
  // The ceiling's lamps at the back: nine small white ones in a dark strip under the crown.
  const strip = CROWN - 0.12;
  const reach = HALF * Math.sqrt(1 - ((strip - SILL) / RISE) ** 2);
  cube(b.dark, 2 * reach - 0.04, 0.03, 0.15, 0, strip + 0.015, BACK + 0.2);
  for (let k = 0; k < 9; k += 1) cube(b.white, 0.065, 0.012, 0.07, (k - 4) * 0.105, strip - 0.006, BACK + 0.2);

  // ---- The side walls under the sill and the dome's solid sides aft ----
  for (const side of [-1, 1]) {
    const x = side * (HALF - 0.008);
    // A breaker panel low on each wall beside the seats behind, a column of lamps forward of it.
    cube(b.dark, 0.016, 0.42, 0.72, x, F + 0.36, 8.45);
    face(b.panel, 'back', [x, F + 0.36, 8.3], [0, 0, side], Y, 0.38, 0.24, 0.01);
    face(b.panel, 'column', [x, F + 0.36, 8.66], [0, 0, side], Y, 0.12, 0.36, 0.01);
    // Cable bundles low along the wall.
    for (const [dy, dz] of [[0, 0], [0.04, 0.012], [0.02, 0.04]]) rod(b.grille, [side * (HALF - 0.05 - dz), F + 0.08 + dy, BACK], [side * (HALF - 0.05 - dz), F + 0.08 + dy, 8.05], 0.016, 5);
    // Angled panels on the solid dome aft, each with a column of lamps (frame 28).
    for (const [i0, i1] of side > 0 ? [[1, 4], [4, 7]] : [[17, 20], [20, 23]]) {
      const a = ang((i0 + i1) / 2);
      const c = skin(a, 7.55, 0.02);
      const n = inward(a);
      const tangent = unit([-Math.sin(a) * HALF, Math.cos(a) * RISE, 0]);
      const wide = Math.hypot(...sub(skin(ang(i1), BACK), skin(ang(i0), BACK))) - 0.06;
      slab(b.raised, c, [tangent, n, Z], [wide / 2, 0.015, 0.5]);
      face(b.panel, 'column', add(c, n, 0.016), unit(cross(Z, n)), Z, Math.min(wide, 0.3), 0.85, 0.001);
    }
  }

  // ---- The dash ----
  // Its body from the arch forward under the glass, the space for the pilot's legs under it, its
  // aft face painted with keys and lamps, the strip of lamps along its top under the glass, and the
  // kick plate.
  cube(b.dark, 2 * HALF, DASH.top - DASH.low, NOSE - DASH.face, 0, (DASH.top + DASH.low) / 2, (DASH.face + NOSE) / 2);
  face(b.panel, 'dash', [0, (DASH.top + DASH.low) / 2, DASH.face], [-1, 0, 0], Y, 2 * HALF - 0.02, DASH.top - DASH.low - 0.02, 0.002);
  cube(b.dark, 2 * HALF, DASH.low - F, NOSE - DASH.kick, 0, (DASH.low + F) / 2, (DASH.kick + NOSE) / 2);
  face(b.panel, 'kick', [0, (DASH.low + F) / 2, DASH.kick], [-1, 0, 0], Y, 0.7, DASH.low - F - 0.04, 0.002);
  for (const side of [-1, 1]) cube(b.dark, 0.2, DASH.low - F, DASH.kick - DASH.face, side * 0.5, (DASH.low + F) / 2, (DASH.face + DASH.kick) / 2);
  face(b.panel, 'dashTop', [0, DASH.top, DASH.face + 0.07], [-1, 0, 0], Z, 1.7, 0.12, 0.002);
  cube(b.frame, 2 * HALF, 0.03, 0.04, 0, DASH.top - 0.005, DASH.face + 0.005);
  // Toggles standing on the dash's top, and a small housing either side of the screens.
  for (let i = 0; i < 9; i += 1) {
    const x = 0.95 - i * 0.24;
    if (Math.abs(x) < 0.12) continue;
    cube(b.dark, 0.06, 0.03, 0.05, x, DASH.top + 0.015, DASH.face + 0.2);
    rod(b.chrome, [x, DASH.top + 0.03, DASH.face + 0.2], [x, DASH.top + 0.065, DASH.face + 0.19], 0.004, 4);
  }
  for (const side of [-1, 1]) {
    cube(b.raised, 0.16, 0.08, 0.14, side * 1.05, DASH.top + 0.04, DASH.face + 0.25);
    cube(b.amber, 0.03, 0.012, 0.006, side * 1.0, DASH.top + 0.055, DASH.face + 0.177);
    cube(b.red, 0.03, 0.012, 0.006, side * 1.08, DASH.top + 0.055, DASH.face + 0.177);
  }

  // ---- The port consoles and the lever on its stalk (frame 28) ----
  for (const box of [PORT, WALL]) {
    cube(b.dark, box.x1 - box.x0, box.top - box.low, box.z1 - box.z0, (box.x0 + box.x1) / 2, (box.top + box.low) / 2, (box.z0 + box.z1) / 2);
    face(b.panel, 'column', [(box.x0 + box.x1) / 2, box.top, (box.z0 + box.z1) / 2], [-1, 0, 0], Z, box.x1 - box.x0 - 0.03, box.z1 - box.z0 - 0.04, 0.002);
    face(b.panel, 'column', [box.x0, (box.top + box.low) / 2, (box.z0 + box.z1) / 2], [0, 0, 1], Y, Math.min(0.5, box.z1 - box.z0 - 0.04), box.top - box.low - 0.03, 0.002);
    cube(b.frame, 0.03, 0.03, box.z1 - box.z0, box.x0 + 0.015, box.top + 0.012, (box.z0 + box.z1) / 2);
  }
  const [sx, sy, sz] = FIT.stalk;
  cube(b.raised, 0.08, 0.04, 0.12, sx, PORT.top + 0.02, sz);
  rod(b.chrome, [sx, PORT.top + 0.03, sz], [sx, sy, sz], 0.012, 8);
  rod(b.chrome, [sx - 0.06, sy, sz], [sx + 0.08, sy, sz], 0.018, 8);
  cube(b.dark, 0.03, 0.03, 0.03, sx - 0.07, sy, sz);

  // ---- The throttle bank at the pilot's right (frame 29) ----
  // Its cabinet, the shelf under the levers painted with keys, the upright panel behind with the
  // lit red and blue keys and the grille, and the cabinet outboard of it running into the dash.
  cube(b.dark, BANK.x0 - BANK.x1, BANK.shelf - BANK.low, BANK.z1 - BANK.z0, (BANK.x0 + BANK.x1) / 2, (BANK.shelf + BANK.low) / 2, (BANK.z0 + BANK.z1) / 2);
  face(b.panel, 'shelf', [(BANK.x0 + BANK.x1) / 2, BANK.shelf, (BANK.z0 + BANK.z1) / 2 - 0.02], [-1, 0, 0], Z, BANK.x0 - BANK.x1 - 0.03, BANK.z1 - BANK.z0 - 0.07, 0.002);
  cube(b.dark, BANK.x0 - BANK.x1, BANK.top - BANK.shelf, 0.05, (BANK.x0 + BANK.x1) / 2, (BANK.top + BANK.shelf) / 2, BANK.z1 - 0.025);
  face(b.panel, 'bank', [(BANK.x0 + BANK.x1) / 2, (BANK.top + BANK.shelf) / 2, BANK.z1 - 0.05], [-1, 0, 0], Y, BANK.x0 - BANK.x1 - 0.02, BANK.top - BANK.shelf - 0.02, 0.002);
  cube(b.frame, BANK.x0 - BANK.x1 + 0.02, 0.025, 0.07, (BANK.x0 + BANK.x1) / 2, BANK.top + 0.012, BANK.z1 - 0.035);
  face(b.panel, 'column', [BANK.x0, (BANK.shelf + BANK.low) / 2, (BANK.z0 + BANK.z1) / 2], [0, 0, -1], Y, 0.22, BANK.shelf - BANK.low - 0.03, 0.002);
  cube(b.dark, STAR.x0 - STAR.x1, STAR.top - STAR.low, STAR.z1 - STAR.z0, (STAR.x0 + STAR.x1) / 2, (STAR.top + STAR.low) / 2, (STAR.z0 + STAR.z1) / 2);
  face(b.panel, 'starTop', [(STAR.x0 + STAR.x1) / 2, STAR.top, (STAR.z0 + STAR.z1) / 2], [-1, 0, 0], Z, STAR.x0 - STAR.x1 - 0.04, STAR.z1 - STAR.z0 - 0.04, 0.002);
  face(b.panel, 'column', [(STAR.x0 + STAR.x1) / 2, (STAR.top + STAR.low) / 2, STAR.z0], [-1, 0, 0], Y, 0.5, STAR.top - STAR.low - 0.03, 0.002);
  // The levers' collars on the shelf, and the three levers: the two inboard the sublight
  // throttles, the outboard the hyperdrive.
  for (const x of LEVERS) rod(b.chrome, [x, BANK.shelf, PIVOT.z], [x, BANK.shelf + 0.025, PIVOT.z], 0.022, 10);
  const throttle = part(zone, 'razorcrest-hyperdrive', LEVERS[1], PIVOT.y + 0.02, PIVOT.z);
  const levers = LEVERS.map((x, i) => {
    const lever = part(throttle, `razorcrest-lever-${i}`, x - LEVERS[1], 0, 0);
    const heap = bin();
    const long = LEVER.long + (i === 2 ? 0.03 : 0);
    rod(heap, [0, 0, 0], [0, long * 0.6, 0], 0.014, 10);
    rod(heap, [0, long * 0.6, 0], [0, long - 0.02, -0.012], 0.019, 10);
    rod(heap, [0, long - 0.03, -0.012], [0, long + 0.04, -0.03], 0.024, 12);
    cube(heap, 0.05, 0.014, 0.05, 0, long + 0.045, -0.03);
    mesh(lever, heap, s.leverMetal);
    return lever;
  });
  hitBox(throttle, '', 0.28, 0.22, 0.18, 0, 0.1, -0.02);

  // ---- The ball knob on its stalk (frame 32) ----
  const [kx, ky, kz] = KNOB.at;
  cube(b.dark, 0.09, KNOB.foot - BANK.low, 0.12, kx, (KNOB.foot + BANK.low) / 2, kz);
  cube(b.raised, 0.1, 0.012, 0.13, kx, KNOB.foot + 0.006, kz);
  rod(b.chrome, [kx, KNOB.foot, kz], [kx, ky - KNOB.r, kz], 0.004, 6);
  const knob = part(zone, 'razorcrest-knob', 0, 0, 0);
  knob.add(new THREE.Mesh(new THREE.SphereGeometry(KNOB.r, 18, 12), look.silver));
  hitBox(knob, '', 0.08, 0.08, 0.08, 0, 0, 0);

  // ---- The hooded nav screen ahead and right (frame 30), and the panel beside it ----
  const eye = PILOT.eye;
  const navAt = FIT.nav.at;
  const nav = faced(zone, 'razorcrest-nav', navAt, unit(sub(eye, navAt)));
  const [nw, nh] = FIT.nav.size;
  const navHeap = { dark: bin(), raised: bin(), chrome: bin() };
  slab(navHeap.dark, [0, 0, -0.04], [X, Y, Z], [nw / 2 + 0.1, nh / 2 + 0.05, 0.035]);
  // The frame round the screen, the plates either side cut with steps as frame 30 shows them, and
  // a handle either side.
  for (const side of [-1, 1]) {
    slab(navHeap.raised, [side * (nw / 2 + 0.05), 0, 0.006], [X, Y, Z], [0.05, nh / 2 + 0.03, 0.008]);
    for (let k = 0; k < 4; k += 1) slab(navHeap.dark, [side * (nw / 2 + 0.04 + 0.012 * (k % 2)), nh * (0.33 - k * 0.22), 0.015], [X, Y, Z], [0.022, 0.018 + 0.01 * (k % 2), 0.003]);
    const hx = side * (nw / 2 + 0.115);
    bent(navHeap.chrome, [[hx - side * 0.02, nh * 0.3, 0.0], [hx, nh * 0.3, 0.02], [hx, -nh * 0.3, 0.02], [hx - side * 0.02, -nh * 0.3, 0.0]], 0.008, 6);
  }
  slab(navHeap.raised, [0, nh / 2 + 0.025, 0.006], [X, Y, Z], [nw / 2 + 0.1, 0.025, 0.008]);
  // The tab under it, and the hood over it reaching toward the pilot, its cheeks down its sides.
  slab(navHeap.raised, [0, -nh / 2 - 0.035, 0.006], [X, Y, Z], [nw / 2 + 0.1, 0.02, 0.008]);
  slab(navHeap.raised, [0, -nh / 2 - 0.07, 0.006], [X, Y, Z], [nw * 0.28, 0.03, 0.01]);
  slab(navHeap.dark, [0, nh / 2 + 0.055, 0.06], [X, unit([0, 1, -0.25]), Z], [nw / 2 + 0.1, 0.008, 0.09]);
  for (const side of [-1, 1]) {
    const cx = side * (nw / 2 + 0.1);
    const cheek = [[cx, nh / 2 + 0.055, -0.02], [cx, nh / 2 + 0.055, 0.14], [cx, nh * 0.15, 0.02], [cx, nh * 0.15, -0.02]];
    quad(navHeap.dark, cheek, [-side, 0, 0]);
    quad(navHeap.dark, cheek, [side, 0, 0]);
  }
  mesh(nav, navHeap.dark, s.charcoal);
  mesh(nav, navHeap.raised, s.raised);
  mesh(nav, navHeap.chrome, s.chrome);
  const navScreen = display(nav, 'razorcrest-nav-screen', nw, nh, 900, 0, 0, 0.003);
  hitBox(nav, '', nw + 0.24, nh + 0.12, 0.2, 0, 0, 0.02);
  // The side panel: two red round lamps, toggles, amber LEDs.
  const sideAt = [navAt[0] - nw / 2 - 0.24, navAt[1] - 0.02, navAt[2] + 0.04];
  const navSide = faced(zone, 'razorcrest-nav-side', sideAt, unit(sub(eye, sideAt)));
  const sideHeap = bin();
  slab(sideHeap, [0, 0, -0.03], [X, Y, Z], [0.08, 0.115, 0.03]);
  mesh(navSide, sideHeap, s.charcoal);
  const sidePanel = bin();
  quad(sidePanel, [[-0.07, -0.1, 0.002], [0.07, -0.1, 0.002], [0.07, 0.1, 0.002], [-0.07, 0.1, 0.002]], Z, cellUv('navSide'));
  mesh(navSide, sidePanel, look.panel);
  const redLamps = [basic(RED), basic(RED)];
  redLamps.forEach((material, i) => {
    const made = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 10), material);
    made.rotation.x = Math.PI / 2;
    made.position.set((i ? 1 : -1) * 0.028, 0.06, 0.008);
    navSide.add(made);
  });

  // ---- The scope ahead and left, listing the sessions ----
  const scopeAt = FIT.scope.at;
  const scopeGroup = faced(zone, 'razorcrest-scope', scopeAt, unit(sub(eye, scopeAt)));
  const [cw, ch] = FIT.scope.size;
  const scopeHeap = { dark: bin(), raised: bin() };
  slab(scopeHeap.dark, [0, 0, -0.04], [X, Y, Z], [cw / 2 + 0.03, ch / 2 + 0.03, 0.04]);
  for (const side of [-1, 1]) {
    slab(scopeHeap.raised, [side * (cw / 2 + 0.018), 0, 0.006], [X, Y, Z], [0.012, ch / 2 + 0.02, 0.008]);
    slab(scopeHeap.raised, [0, side * (ch / 2 + 0.018), 0.006], [X, Y, Z], [cw / 2 + 0.03, 0.012, 0.008]);
  }
  slab(scopeHeap.dark, [0, ch / 2 + 0.035, 0.04], [X, unit([0, 1, -0.2]), Z], [cw / 2 + 0.03, 0.006, 0.06]);
  mesh(scopeGroup, scopeHeap.dark, s.charcoal);
  mesh(scopeGroup, scopeHeap.raised, s.raised);
  const scope = display(scopeGroup, 'razorcrest-scope-screen', cw, ch, 1000, 0, 0, 0.003);
  hitBox(scopeGroup, '', cw + 0.08, ch + 0.08, 0.12, 0, 0, 0.02);

  // ---- The roof over the front: the round gauges (frame 27) and the row of switches ----
  const roof = faced(zone, 'razorcrest-overhead', GAUGES.at, GAUGES.n);
  const [gw, gh] = GAUGES.size;
  const roofHeap = { dark: bin(), raised: bin(), panel: bin() };
  slab(roofHeap.dark, [0, 0, -0.03], [X, Y, Z], [gw / 2 + 0.03, gh / 2 + 0.03, 0.03]);
  face(roofHeap.panel, 'gauges', [0, 0, 0], X, Y, gw, gh, 0.002);
  for (let i = 0; i < 3; i += 1) rod(roofHeap.raised, [gw * (-0.3 + i * 0.3), 0, 0], [gw * (-0.3 + i * 0.3), 0, 0.022], gh * 0.39, 14);
  slab(roofHeap.raised, [0, -gh / 2 - 0.03, 0.0], [X, Y, Z], [gw / 2 + 0.03, 0.022, 0.035]);
  mesh(roof, roofHeap.dark, s.charcoal);
  mesh(roof, roofHeap.raised, s.raised);
  mesh(roof, roofHeap.panel, look.panel);
  hitBox(roof, '', gw + 0.1, gh + 0.12, 0.12, 0, -0.03, 0);
  // Under the gauges, the row of slanted lamps and the row of switches that throws them.
  const roofLamps = [];
  for (let k = 0; k < 5; k += 1) {
    const made = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.016, 0.006), basic('#EDEDE6'));
    made.position.set(-0.2 + k * 0.1, -gh / 2 - 0.03, 0.037);
    made.rotation.z = 0.5;
    roof.add(made);
    roofLamps.push(made);
  }
  const switches = new THREE.Group();
  switches.position.set(0, -gh / 2 - 0.055, 0.02);
  roof.add(switches);
  const sticks = bin();
  for (let k = 0; k < 6; k += 1) rod(sticks, [-0.25 + k * 0.1, 0, 0], [-0.25 + k * 0.1, -0.035, 0], 0.0045, 5);
  mesh(switches, sticks, s.chrome);

  // ---- The seats ----
  pilotSeat(b);
  const helm = part(zone, 'razorcrest-helm', PILOT.eye[0], F, PILOT.eye[2]);
  hitBox(helm, '', 0.62, 0.7, 0.62, 0, 0.36, -0.05);
  const rears = FIT.rearSeats.map((at, i) => {
    rearSeat(b, at, i ? b.grey : b.maroon, !!i);
    const seat = part(zone, i ? 'razorcrest-seat-starboard' : 'razorcrest-seat-port', at[0], F, at[1]);
    hitBox(seat, '', 0.52, 0.75, 0.5, 0, 0.38, -0.05);
    return seat;
  });

  // ---- The pram, empty, floating at the pilot's right (frame 28) ----
  // A small egg of grey metal: its deep bowl lined in pale padding, the rim, the belly under it,
  // and the lid of the same metal, a deep hood closed down over most of the bowl, open only at the
  // front, on a hinge at its aft, outboard edge (frames 25, 28, 29).
  const pram = part(zone, 'razorcrest-pram', ...FIT.pram.at);
  const pr = FIT.pram.across / 2;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(pr, 22, 10, 0, TAU, Math.PI / 2, Math.PI / 2), s.pramMetal);
  bowl.scale.y = 0.95;
  const lining = new THREE.Mesh(new THREE.SphereGeometry(pr * 0.93, 22, 8, 0, TAU, Math.PI / 2, Math.PI / 2), look.lining);
  lining.scale.y = 0.88;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(pr * 0.97, 0.014, 6, 28), s.pramMetal);
  rim.rotation.x = Math.PI / 2;
  const belly = new THREE.Mesh(new THREE.CylinderGeometry(pr * 0.35, pr * 0.5, 0.06, 16), s.grille);
  belly.position.y = -pr * 0.95 - 0.01;
  const swing = 0.5;
  const hinge = new THREE.Group();
  hinge.position.set(-Math.sin(swing) * pr * 0.97, 0, -Math.cos(swing) * pr * 0.97);
  hinge.rotation.y = swing;
  const lidTurn = new THREE.Group();
  lidTurn.rotation.x = -0.3;
  hinge.add(lidTurn);
  const lidCap = new THREE.SphereGeometry(pr, 22, 8, 0, TAU, 0, Math.PI / 2);
  for (const material of [s.pramMetal, look.lidLining]) {
    const made = new THREE.Mesh(lidCap, material);
    made.scale.y = 0.95;
    made.position.set(0, 0, pr * 0.97);
    lidTurn.add(made);
  }
  // A band of small lamps round the bowl's front.
  const pramBand = bin();
  for (let k = 0; k < 6; k += 1) {
    const a = 0.9 + k * 0.18;
    cube(pramBand, 0.02, 0.012, 0.006, Math.cos(a) * pr * 0.99, -0.05, Math.sin(a) * pr * 0.99);
  }
  pram.add(bowl, lining, rim, belly, hinge);
  mesh(pram, pramBand, s.amberLamp);

  // ---- The crawlspace hatch beside the seat, and the space under it (frame 43) ----
  // The hatch's rim and its well down through the floor; its cover stands open, turned up about
  // its outboard edge.
  const { x0: hx0, x1: hx1, z0: hz0, z1: hz1 } = HATCH;
  for (const z of [hz0, hz1]) cube(b.raised, hx1 - hx0 + 0.06, 0.025, 0.03, (hx0 + hx1) / 2, F + 0.012, z + (z === hz0 ? -0.015 : 0.015));
  for (const x of [hx0, hx1]) cube(b.raised, 0.03, 0.025, hz1 - hz0, x + (x === hx0 ? -0.015 : 0.015), F + 0.012, (hz0 + hz1) / 2);
  quad(b.dark, [[hx0, SPACE.high, hz0], [hx1, SPACE.high, hz0], [hx1, F, hz0], [hx0, F, hz0]], Z);
  quad(b.dark, [[hx0, SPACE.high, hz1], [hx1, SPACE.high, hz1], [hx1, F, hz1], [hx0, F, hz1]], [0, 0, -1]);
  quad(b.dark, [[hx0, SPACE.high, hz0], [hx0, SPACE.high, hz1], [hx0, F, hz1], [hx0, F, hz0]], X);
  quad(b.dark, [[hx1, SPACE.high, hz0], [hx1, SPACE.high, hz1], [hx1, F, hz1], [hx1, F, hz0]], [-1, 0, 0]);
  const crawl = part(zone, 'razorcrest-crawl', hx1, F, (hz0 + hz1) / 2);
  const cover = new THREE.Group();
  crawl.add(cover);
  const coverHeap = { plate: bin(), rib: bin() };
  cube(coverHeap.plate, hx1 - hx0 - 0.01, 0.025, hz1 - hz0 - 0.01, -(hx1 - hx0) / 2, 0.0125, 0);
  for (let k = 0; k < 3; k += 1) cube(coverHeap.rib, hx1 - hx0 - 0.08, 0.012, 0.03, -(hx1 - hx0) / 2, 0.03, -0.18 + k * 0.18);
  cube(coverHeap.rib, 0.04, 0.02, 0.14, -(hx1 - hx0) + 0.06, 0.035, 0);
  mesh(cover, coverHeap.plate, s.charcoal);
  mesh(cover, coverHeap.rib, s.raised);
  hitBox(crawl, '', hx1 - hx0 + 0.1, 0.25, hz1 - hz0 + 0.1, -(hx1 - hx0) / 2, 0.1, 0);
  // The space: a dark box packed with red cables running fore and aft and looping up toward the
  // hatch, grey conduits and boxes along its walls, white point lamps in rows, a grille.
  const { x0: c0, x1: c1, z0: d0, z1: d1, low, high } = SPACE;
  quad(b.grille, [[c0, low, d0], [c1, low, d0], [c1, low, d1], [c0, low, d1]], Y);
  quad(b.dark, [[c1, low, d0], [c1, high, d0], [c1, high, d1], [c1, low, d1]], [-1, 0, 0]);
  quad(b.dark, [[c0, low, d0], [c0, high, d0], [c0, high, d1], [c0, low, d1]], X);
  quad(b.dark, [[c0, low, d0], [c1, low, d0], [c1, high, d0], [c0, high, d0]], Z);
  quad(b.dark, [[c0, low, d1], [c1, low, d1], [c1, high, d1], [c0, high, d1]], [0, 0, -1]);
  // The cable mass hangs just under the hatch: thick runs fore and aft sagging between their ends,
  // a few crossing near the eye, more lower down behind them.
  for (let k = 0; k < 20; k += 1) {
    const near = k < 12;
    const x = near ? hx0 - 0.25 + (hx1 - hx0 + 0.5) * hash(k * 3.7 + 1) : c0 + 0.12 + (c1 - c0 - 0.24) * hash(k * 3.7 + 1);
    const y = near ? high - 0.08 - 0.32 * hash(k * 1.3) : low + 0.3 + (high - low - 0.8) * hash(k * 1.3);
    const r = near ? 0.03 + 0.025 * hash(k * 2.3) : 0.02 + 0.015 * hash(k * 2.3);
    const sag = 0.12 + 0.25 * hash(k * 1.9);
    const mid = (hz0 + hz1) / 2 + 0.3 * (hash(k * 5.3) - 0.5);
    const cross = k % 4 === 1 ? 0.35 * (hash(k * 7.1) - 0.5) : 0;
    const swerve = 0.18 * (hash(k * 8.3) - 0.5);
    bent(b.cable, [[x - cross, y, d0 + 0.02], [x + swerve, y - sag * 0.6, mid - 0.45], [x + cross - swerve, y - sag, mid], [x - 0.05 + cross + swerve, y - sag * 0.6, mid + 0.4], [x - 0.02 + cross, y, d1 - 0.02]], r, 10);
  }
  for (let k = 0; k < 6; k += 1) rod(b.pipe, [c0 + 0.2 + k * 0.24, low + 0.02, d0 + 0.02], [c0 + 0.2 + k * 0.24, low + 0.02, d1 - 0.02], 0.022, 6);
  for (const [x, z, w, h, d] of [[c1 - 0.15, 8.6, 0.28, 0.45, 0.5], [c1 - 0.12, 10.0, 0.22, 0.6, 0.4], [c0 + 0.2, 9.2, 0.35, 0.35, 0.7], [0.4, d1 - 0.12, 0.6, 0.8, 0.2]]) cube(b.raised, w, h, d, x, low + h / 2, z);
  cube(b.grille, 0.02, 0.5, 0.6, c1 - 0.01, low + 0.9, 9.5);
  // The dark conduit along the walls behind the cables, and the round point lamps, each a small
  // disc facing up toward the hatch in a dim collar.
  for (let k = 0; k < 3; k += 1) for (const x of [c0 + 0.06, c1 - 0.06]) rod(b.pipe, [x, low + 0.35 + k * 0.4, d0 + 0.02], [x, low + 0.35 + k * 0.4, d1 - 0.02], 0.05, 8);
  const lamp = (into, x, y, z, r) => {
    rod(b.dark, [x, y - 0.012, z], [x, y, z], r * 1.8, 12);
    rod(into, [x, y, z], [x, y + 0.008, z], r, 12);
  };
  for (let k = 0; k < 14; k += 1) lamp(k % 5 === 2 ? b.amber : b.white, k % 2 ? c1 - 0.05 : c1 - 0.32, high - 0.15 - 0.6 * hash(k * 4.1), d0 + 0.2 + k * 0.15, 0.016);
  for (let k = 0; k < 6; k += 1) lamp(b.white, hx0 - 0.15 + k * 0.12, high - 0.5 - 0.2 * hash(k * 2.9), hz0 - 0.1 + k * 0.1, 0.018);

  // ---- The ladder's head: the rim round the well, its collar down to the corridor, the grips ----
  for (const z of [W0, W1]) cube(b.raised, 2 * WX + 0.1, 0.03, 0.05, 0, F + 0.015, z + (z === W0 ? -0.025 : 0.025));
  for (const side of [-1, 1]) cube(b.raised, 0.05, 0.03, W1 - W0, side * (WX + 0.025), F + 0.015, WELL.at[1]);
  cube(b.strip, 2 * WX + 0.06, 0.006, 0.016, 0, F + 0.033, W1 + 0.025);
  for (const side of [-1, 1]) cube(b.strip, 0.016, 0.006, W1 - W0 - 0.04, side * (WX + 0.025), F + 0.033, WELL.at[1]);
  quad(b.dark, [[-WX, F - THICK, W0], [WX, F - THICK, W0], [WX, F, W0], [-WX, F, W0]], Z);
  quad(b.dark, [[-WX, F - THICK, W1], [WX, F - THICK, W1], [WX, F, W1], [-WX, F, W1]], [0, 0, -1]);
  for (const side of [-1, 1]) quad(b.dark, [[side * WX, F - THICK, W0], [side * WX, F - THICK, W1], [side * WX, F, W1], [side * WX, F, W0]], [-side, 0, 0]);
  // Grips up the back wall over the well on stand-offs, the hatch's cover standing open against the
  // wall between them.
  for (const side of [-1, 1]) {
    const x = side * (LADDER.rail + 0.04);
    rod(b.chrome, [x, F + 0.12, BACK + 0.09], [x, F + 1.05, BACK + 0.09], 0.016, 8);
    for (const y of [F + 0.12, F + 1.05]) rod(b.chrome, [x, y, BACK + 0.035], [x, y, BACK + 0.09], 0.012, 6);
  }
  cube(b.dark, 0.5, 0.75, 0.03, 0, F + 0.43, BACK + 0.05);
  for (let k = 0; k < 4; k += 1) cube(b.raised, 0.4, 0.02, 0.012, 0, F + 0.15 + k * 0.18, BACK + 0.07);
  const grips = part(zone, 'razorcrest-ladder-grips', 0, F, WELL.at[1]);
  hitBox(grips, '', 2 * WX + 0.08, 0.5, W1 - W0, 0, 0.2, 0);

  // ---- Into meshes, one for each material ----
  const panes = new THREE.Group();
  zone.add(panes);
  const glass = mesh(panes, b.glass, look.glass, 'razorcrest-canopy');
  glass.userData.outside = 'window';
  for (const [into, material] of [
    [b.wall, s.charcoal], [b.dark, s.charcoal], [b.raised, s.raised], [b.frame, s.frame], [b.deck, s.deck], [b.pad, look.pad], [b.maroon, s.maroon],
    [b.grey, s.greyPad], [b.strap, s.strapping], [b.chrome, s.chrome], [b.pipe, s.pipe], [b.grille, s.grille], [b.cable, s.cable], [b.panel, look.panel],
    [b.amber, s.amberLamp], [b.white, s.whiteKey], [b.red, s.redKey], [b.strip, s.whiteStrip],
  ]) mesh(zone, into, material);

  // ---- Light ----
  // Two dim lamps: the ceiling's at the back, and the consoles' amber glow at the front.
  const [backAt, glowAt] = FIT.cockpitLamps;
  const ceiling = new THREE.PointLight(LAMPS.ceiling, 3.2, 4.6, 1.4);
  ceiling.position.set(...backAt);
  zone.add(ceiling);
  const glowColour = new THREE.Color(LAMPS.console).lerp(WHITE, 0.55);        // the consoles' amber, paled so the seat keeps its grey
  const consoleGlow = new THREE.PointLight(glowColour, 1.1, 3.0, 1.4);
  consoleGlow.position.set(...glowAt);
  zone.add(consoleGlow);

  TAKEN.out = false;
  const own = {
    levers, knob, pram, cover, switches, roofLamps, rears, panes, scope, navScreen, redLamps, panel: look.panel,
    lights: { ceiling: { lamp: ceiling, colour: new THREE.Color(LAMPS.ceiling), power: 3.2 }, glow: { lamp: consoleGlow, colour: glowColour, power: 1.1 } },
    last: null, now: 0, jumpAt: null, throwing: false, heldTill: -Infinity, angle: LEVER.rest, push: LEVER.rest, flipped: false, shownFlip: null,
    homeAt: null, homeAway: false, homeCount: 0, shut: false, ball: { u: 0, from: 0, to: 0, at: null, dur: 1, count: 0, spin: 0, settle: null },
  };
  for (const lever of levers) lever.rotation.x = LEVER.rest;
  cover.rotation.z = OPEN;
  knob.position.set(...knobAt(0));
  return own;
}

///////////////
// The controls
///////////////

const GIVE = LEVER.rest + (LEVER.thrown - LEVER.rest) * 0.3;

const rearSeatControl = ([x, z], i) => ({
  id: i ? 'cockpit-seat-starboard' : 'cockpit-seat-port',
  part: i ? 'razorcrest-seat-starboard' : 'razorcrest-seat-port',
  kind: 'seat',
  act: 'sit',
  label: i ? 'Seat behind the pilot, starboard: sit' : 'Seat behind the pilot, port: sit',
  seat: { eye: [x, F + 1.1, z + 0.02], look: [x * 0.4, F + 0.95, z + 20], stand: [Math.sign(x) * 0.6, F, LADDER.head[2]] },
});

export const controls = [
  { id: 'cockpit-ladder-down', part: 'razorcrest-ladder-grips', kind: 'ladder', act: 'go', label: 'Ladder: climb down to the corridor', to: { at: LADDER.foot, facing: Math.PI, seconds: 2.4, how: 'climb' } },
  {
    id: 'cockpit-helm',
    part: 'razorcrest-helm',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: sit at the controls",
    seat: { eye: PILOT.eye, look: PILOT.look, helm: true, stand: PILOT.stand },
  },
  ...FIT.rearSeats.map(rearSeatControl),
  {
    id: 'cockpit-hyperdrive',
    part: 'razorcrest-hyperdrive',
    kind: 'lever',
    act: 'depart',
    label: 'Throttles: take off and jump',
    seconds: 0.4,
    // The push only gives: the rest of the throw comes as the ship jumps (idle).
    move: (p, own) => {
      if (!own?.levers) return;
      own.throwing = p < 1;
      own.heldTill = own.now + 4;
      own.angle = LEVER.rest + (GIVE - LEVER.rest) * (1 - (1 - p) ** 2);
      own.levers[2].rotation.x = own.angle;
    },
  },
  {
    id: 'cockpit-home',
    part: 'razorcrest-nav',
    kind: 'switch',
    act: 'home',
    label: 'Nav screen: set the course home',
    seconds: 0.5,
    move: (p, own, state) => {
      if (!own || !state || state.count === own.homeCount) return;
      own.homeCount = state.count;
      own.homeAt = own.now;
      own.homeAway = false;
    },
  },
  { id: 'cockpit-scope', part: 'razorcrest-scope', kind: 'screen', act: 'sessions', label: 'Scope: every session', seconds: 0.3 },
  {
    id: 'cockpit-knob',
    part: 'razorcrest-knob',
    kind: 'find',
    label: 'Ball knob: leave it alone',
    tip: () => (TAKEN.out ? 'Ball knob: put that back' : 'Ball knob: leave it alone'),
    seconds: 1.6,
    // Taken, it floats off into the pram; put back, it floats home. Its way is run by idle, from
    // here.
    move: (p, own, state) => {
      const ball = own?.ball;
      if (!ball || !state || state.count === ball.count) return;
      ball.count = state.count;
      TAKEN.out = !!state.on;
      ball.from = ball.u;
      ball.at = own.now;
      ball.settle = null;
      ball.to = state.on ? 1 : 0;
      ball.dur = Math.max(0.5, (state.on ? FLOAT.out : FLOAT.back) * Math.abs(ball.to - ball.u));
    },
  },
  {
    id: 'cockpit-overhead',
    part: 'razorcrest-overhead',
    kind: 'switch',
    label: 'Roof switches: throw the row',
    seconds: 0.3,
    move: (p, own, state) => {
      if (!own?.switches) return;
      own.flipped = !!state?.on;
      const from = own.flipped ? 0.5 : -0.5;
      own.switches.rotation.x = from - 2 * from * smooth(p);
    },
  },
  {
    id: 'cockpit-crawl',
    part: 'razorcrest-crawl',
    kind: 'hatch',
    label: 'Crawlspace hatch: shut or open',
    seconds: 0.8,
    move: (p, own, state) => {
      if (!own?.cover) return;
      own.shut = !!state?.on;
      const [from, to] = own.shut ? [OPEN, 0] : [0, OPEN];
      own.cover.rotation.z = from + (to - from) * smooth(p);
    },
  },
];

///////////////
// Every frame aboard
///////////////

export function idle(t, own, drive = {}) {
  if (!own?.levers) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);

  // The canopy's glass is on show only from the cockpit, and on the way up the ladder into it.
  own.panes.visible = !drive.zone || drive.zone === 'cockpit' || (drive.feet?.y ?? 0) > 1.0;

  // The jump: when it began, and how far through it the ship is.
  if (phase === 'jump' && own.jumpAt === null) own.jumpAt = t;
  if (phase !== 'jump') own.jumpAt = null;
  const p = own.jumpAt === null ? 0 : Math.min(1, (t - own.jumpAt) / JUMP);

  // The hyperdrive lever: given while the ship spools up or lifts, thrown to the stop as the jump
  // begins, held there through it, and eased back once the ship drops out. The two throttles creep
  // forward as the ship lifts and come back as it lands.
  if (phase === 'jump') {
    own.angle = GIVE + (LEVER.thrown - GIVE) * smooth((t - own.jumpAt) / LEVER.swing);
    own.throwing = false;
  } else if (!own.throwing) {
    const want = phase === 'lift' || t < own.heldTill ? GIVE : LEVER.rest;
    own.angle += (want - own.angle) * Math.min(1, dt * (phase === 'drop' ? 1.2 : 3));
  }
  own.levers[2].rotation.x = own.angle;
  own.push += (LEVER.rest + (LEVER.full - LEVER.rest) * flight - own.push) * Math.min(1, dt * 2.5);
  own.levers[0].rotation.x = own.push;
  own.levers[1].rotation.x = own.push + 0.04;

  // The pram floats, rising and falling a little, turning a little.
  own.pram.position.y = FIT.pram.at[1] + 0.012 * Math.sin(t * 1.3);
  own.pram.rotation.y = 0.06 * Math.sin(t * 0.37);

  // The scope's list, painted again only when the sessions change.
  repaint(own.scope, sessionKey(drive), drawScope, drive);

  // The nav screen: the grids through the jump, else the planet and the course, HOME lit from the
  // turn of the control until the ship is home, or a while.
  if (own.homeAt !== null) {
    if (phase !== 'docked' && phase !== 'orbit') own.homeAway = true;
    if (own.homeAway ? phase === 'docked' : t - own.homeAt > 6) own.homeAt = null;
  }
  const home = own.homeAt !== null;
  const run = phase === 'jump' ? (Math.floor(t * 14) % 36) / 4 : null;
  repaint(own.navScreen, `${home}|${phase === 'orbit'}|${run}`, drawNav, { home, orbit: phase === 'orbit', jump: run });

  // Lamps: the two red lamps by the nav screen blink in turn, quicker in flight, both while a
  // session waits on the owner; the slanted lamps under the gauges as the roof row was thrown.
  const beat = Math.floor(t * (flight > 0 ? 3 : 1.1)) % 2;
  const waits = blink(t, drive.cloister);
  own.redLamps[0].color.set(waits || beat ? RED : DIM_RED);
  own.redLamps[1].color.set(waits || !beat ? RED : DIM_RED);
  if (own.flipped !== own.shownFlip) {
    own.shownFlip = own.flipped;
    own.roofLamps.forEach((made, k) => made.material.color.set(own.flipped ? (k % 2 ? AMBER : '#EDEDE6') : k === 2 ? AMBER : '#4A4A44'));
  }

  // Light: the jump washes the cockpit, its lamps and its panels, with the tunnel's pale blue.
  const sky = phase === 'jump' ? shine(p) : { amount: 0, color: LAMPS.jump };
  const blue = BLUE.set(sky.color);
  const { ceiling, glow } = own.lights;
  ceiling.lamp.color.copy(ceiling.colour).lerp(blue, sky.amount);
  ceiling.lamp.intensity = ceiling.power * (1 + 1.6 * sky.amount);
  glow.lamp.color.copy(glow.colour).lerp(blue, sky.amount * 0.7);
  glow.lamp.intensity = glow.power * (1 + 0.5 * flight + 1.2 * sky.amount);
  own.panel.emissive.copy(WHITE).lerp(blue, sky.amount * 0.6);

  // The ball knob: on its stalk, or on its way, or hovering over the pram and turning slowly
  // while it is taken; put back, it bobs on its stalk as it settles.
  const ball = own.ball;
  if (ball.at !== null) {
    const k = clamp((t - ball.at) / ball.dur);
    ball.u = ball.from + (ball.to - ball.from) * k;
    if (k >= 1) {
      ball.at = null;
      if (ball.to === 0) ball.settle = t;
    }
  }
  let bounce = 0;
  if (ball.settle !== null) {
    const q = (t - ball.settle) / FLOAT.settle;
    if (q >= 1) ball.settle = null;
    else bounce = 0.012 * Math.abs(Math.sin(q * 2.5 * Math.PI)) * (1 - q) ** 2;
  }
  const at = knobAt(ball.u);
  const away = ball.u > 1e-4;
  const hovering = away && ball.at === null;
  const bob = hovering ? 0.012 * Math.sin(t * 1.7) + own.pram.position.y - FIT.pram.at[1] : 0;
  own.knob.position.set(at[0], at[1] + bounce + bob, at[2]);
  if (away) ball.spin += dt * (hovering ? 1.1 : 0.5);
  else ball.spin = 0;
  own.knob.rotation.set(away ? 0.5 * Math.sin(t * 0.6) : 0, ball.spin, 0);
}
