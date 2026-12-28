// The way aboard from inside: the airstair's upper flight coming up through the well, the ramp bay in
// the bridge between the two hulls, the well's rails and its hazard edge, and the ladder up through
// the floor hatch into the pod. The bay is a lit box-section bay (frame 20): a deep frame every 1.2 m
// round walls of light panels with rows of blue squares, a tread floor laid with rows of tie-down
// slots and two roller tracks either side of the well, strip lamps across the ceiling and red ducting
// along its edges, a fixed ladder with yellow rails up to the hatch, whose edge is padded and has a
// yellow grab handle beside it (frame 22). The stair's lever stands on a post at the well's head in a
// guarded box with its placard; a switch by the port door puts the strip lamps out and on; framed
// doors with kick plates and their placards lead into each hull; a fire extinguisher hangs on the
// aft wall. This file also lowers and raises the stair in the room with the hull's (doors), and lines
// the well round the opening in the tunnel's roof, lit warm from the bay, for the hull outside while
// boarding (cockpit).
//
// Everything is in the room's coordinates (plan.js), which are the hull's.
import { THREE, std, basic, canvasTex, fitFont, text } from '../../../storyboard/rig.js';
import { relief, roundedBox, wear } from '../../../storyboard/shipkit.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, LADDER, THRESHOLD, MAIN, CEIL, POD, BRIDGE, STAIR, tunnelY } from './plan.js';
import { COLOURS, LAMPS, FACE, surfaces, airstair, lowerStair, bin, quad, cube, rod, pipe, disc, plate, mesh, meshes, painted, hitBox, strip, fill, gate, hash, unit, smooth, clamp } from './kit.js';

export const AREAS = ALL.ramp;
export const DOORWAYS = WAYS.ramp;

///////////////
// Measures
///////////////

const X = LAYOUT.bay.x;                                             // the walls' inner faces, either side
const AFT = LAYOUT.bay.aft;                                         // the aft wall
const FORE = LAYOUT.bay.fore;                                       // the forward wall
const WALL = BRIDGE.inner;                                          // the hulls' inner walls, outside the lining
const DOOR = LAYOUT.doors;                                          // the doors into the hulls
const WELL = LAYOUT.well;                                           // the opening the stair comes up through
const HATCH = LAYOUT.hatch;                                         // the floor hatch in the pod over the ladder
const [LX, LZ] = LAYOUT.ladder.at;
const RAILS = LAYOUT.ladder.half;                                   // the ladder's rails either side of its middle
const LEVER = LAYOUT.rampLever;
const FRAMES = [-3.0, -1.8, -0.6, 0.6, 1.8, 3.0, 4.2];            // the box-section frames, every 1.2 m
const DEEP = 0.12;                                                  // how far each frame stands in off the lining
const KICK = 0.22;                                                  // the kick plates' height up each wall
const BAND = 0.08;                                                  // the hazard edge's width round the well
const GUARD = WELL.half + WELL.railOffset;                          // the well's rail, either side
const GUARD_FORE = WELL.fore + WELL.railOffset;                     // and across its forward end
const TRACK = 1.55;                                                 // the roller tracks' middles, either side
const DUCT = { x: X - 0.13, y: CEIL - 0.09, r: 0.065 };            // the red ducting along each ceiling edge, through the frames
const SWITCH = [X - 0.02, MAIN + 1.25, DOOR.z + DOOR.half + 0.5];  // the bay's light switch, forward of the port door
const EXTINGUISHER = [-1.45, MAIN + 0.3, AFT + 0.11];              // its foot, on the aft wall
const UP = [0, 1, 0];
const STAIR_FOOT = STAIR.foot;                                      // where the stair's foot rests on the deck

const lerp = (a, b, t) => a + (b - a) * t;

///////////////
// Mouldings
///////////////

// A run of points round a shape, each { p, o }: where it is and which way is out from it there. A
// ring about a point (a turned part, a bead round a hole), a rectangle with rounded corners, and the
// two jambs and head of a doorway, open at its foot.
const TURN = Math.PI * 2;
const ring = (sides, r = 0) => Array.from({ length: sides }, (_, i) => {
  const o = [Math.cos((i / sides) * TURN), Math.sin((i / sides) * TURN)];
  return { p: [o[0] * r, o[1] * r], o };
});
const corner = (a, b, from, steps) => Array.from({ length: steps + 1 }, (_, i) => {
  const at = from + (i / steps) * (Math.PI / 2);
  return { p: [a, b], o: [Math.cos(at), Math.sin(at)] };
});
const oblong = (hu, hv, r, steps = 2) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([a, b], i) => corner(a * (hu - r), b * (hv - r), (i * Math.PI) / 2, steps).map(({ p, o }) => ({ p: [p[0] + r * o[0], p[1] + r * o[1]], o })));
const jambs = (half, foot, head) => [{ p: [half, foot], o: [1, 0] }, ...corner(half, head, 0, 4), ...corner(-half, head, Math.PI / 2, 4), { p: [-half, foot], o: [-1, 0] }];

// One face of up to four corners with their normals, turned to the side its normals look to; the half
// of it that has closed to nothing (at the tip of a turned part) is left out.
function face(into, points, normals) {
  for (const three of [[0, 1, 2], [0, 2, 3]]) {
    const [a, b, c] = three.map((k) => points[k]);
    const [e, f] = [b, c].map((q) => q.map((v, d) => v - a[d]));
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    if (Math.hypot(...n) < 1e-10) continue;
    const out = three.reduce((sum, k) => sum + n[0] * normals[k][0] + n[1] * normals[k][1] + n[2] * normals[k][2], 0);
    for (const k of out >= 0 ? three : [three[0], three[2], three[1]]) {
      into.position.push(...points[k]);
      into.normal.push(...normals[k]);
      into.uv.push(0, 0);
    }
  }
}

// A section run round an outline that lies in the plane of `u` and `v` about `c`: each entry of
// `section` is how far out from the outline and how far up along `n`, in order from the outer foot
// over the top and in. Where the section turns less than about 55 degrees its normals run on, so a
// lamp rolls round it. `cap` closes the last of it flat.
function moulded(into, c, [u, v, n], outline, section, { cap = false, open = false } = {}) {
  const at = ({ p, o }, [d, h]) => [0, 1, 2].map((k) => c[k] + u[k] * (p[0] + o[0] * d) + v[k] * (p[1] + o[1] * d) + n[k] * h);
  const bands = section.slice(1).map(([d, h], i) => {
    const [dd, dh] = [d - section[i][0], h - section[i][1]];
    const long = Math.hypot(dd, dh) || 1;
    return [dh / long, -dd / long];
  });
  const blend = (a, b) => {
    if (!b || a[0] * b[0] + a[1] * b[1] < 0.57) return a;
    const long = Math.hypot(a[0] + b[0], a[1] + b[1]);
    return [(a[0] + b[0]) / long, (a[1] + b[1]) / long];
  };
  const normal = ({ o }, [d, h]) => [0, 1, 2].map((k) => (u[k] * o[0] + v[k] * o[1]) * d + n[k] * h);
  const count = outline.length;
  bands.forEach((band, k) => {
    const [low, high] = [blend(band, bands[k - 1]), blend(band, bands[k + 1])];
    for (let i = 0; i < (open ? count - 1 : count); i += 1) {
      const [a, b] = [outline[i], outline[(i + 1) % count]];
      face(into, [at(a, section[k]), at(b, section[k]), at(b, section[k + 1]), at(a, section[k + 1])], [normal(a, low), normal(b, low), normal(b, high), normal(a, high)]);
    }
  });
  if (!cap) return;
  const rim = outline.map((point) => at(point, section[section.length - 1]));
  for (let i = 1; i < count - 1; i += 2) face(into, [rim[0], rim[i], rim[i + 1], rim[(i + 2) % count]], [n, n, n, n]);
}

// The two directions across `n`, so that u, v and n are a right hand: u level.
function across(n) {
  const u = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : unit([n[2], 0, -n[0]]);
  return [u, [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], n];
}
// A moulded panel 2 `hu` by 2 `hv` standing `rise` off `c` toward `n`, its corners rounded to `r` and
// its edge rolled over by `roll` in `turn` faces.
function tile(into, c, n, hu, hv, { rise = 0.01, roll = 0.005, r = 0.02, steps = 2, turn = 2 } = {}) {
  const edge = Array.from({ length: turn + 1 }, (_, i) => {
    const a = (i / turn) * (Math.PI / 2);
    return [-roll * (1 - Math.cos(a)), rise - roll + roll * Math.sin(a)];
  });
  moulded(into, c, across(n), oblong(hu, hv, Math.min(r, hu, hv), steps), rise > roll ? [[0, 0], ...edge] : edge, { cap: true });
}
// A turned part standing on `c` along `n`: `section` its [radius, height] from the foot up.
const turned = (into, c, n, section, sides = 14) => moulded(into, c, across(unit(n)), ring(sides), section);
// A flange where a bar meets a wall or a floor, and a round bar from a to b with both its ends closed.
const flange = (into, c, n, r, rise = 0.012) => turned(into, c, n, [[r, 0], [r, rise * 0.5], [r * 0.9, rise * 0.9], [r * 0.75, rise], [0, rise]]);
function bar(into, a, b, r, sides = 14) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  turned(into, a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], [[0, 0], [r * 0.7, r * 0.12], [r, r * 0.6], [r, long - r * 0.6], [r * 0.7, long - r * 0.12], [0, long]], sides);
}
// The domed head of a bolt, and the bead round a hole of radius `r`, `wide` across.
const bolt = (into, c, n, r = 0.011) => turned(into, c, n, [[r, 0], [r * 0.7, r * 0.5], [0, r * 0.6]], 6);
const bead = (into, c, n, r, wide, sides = 14) => moulded(into, c, across(unit(n)), ring(sides, r), [[wide, 0], [wide * 0.6, wide * 0.45], [0, wide * 0.55], [0, 0]]);

// A box with its edges rounded to `r`, square to the room, about [x, y, z].
function soft(into, w, h, d, x, y, z, r = 0.01, steps = 1) {
  const shape = roundedBox(w, h, d, r, steps);
  const [at, normal] = [shape.attributes.position.array, shape.attributes.normal.array];
  for (let i = 0; i < at.length; i += 3) {
    into.position.push(at[i] + x, at[i + 1] + y, at[i + 2] + z);
    into.normal.push(normal[i], normal[i + 1], normal[i + 2]);
    into.uv.push(0, 0);
  }
  shape.dispose();
}

///////////////
// Materials
///////////////

// One metre of the bay's lining: the pale panel, its seams, a quarter-turn fastener at each corner and
// the rows of blue squares where the kit's own panel has them. `raise` draws how far each stands out
// (light proud, dark sunk) in place of its colour.
function liningSheet(pen, w, h, raise = false) {
  const m = w;                                                      // pixels to the metre
  pen.fillStyle = raise ? '#808080' : COLOURS.panel;
  pen.fillRect(0, 0, w, h);
  // Each panel's edge rolls down into the seam.
  for (let i = 0; i < 8; i += 1) {
    const wide = m * 0.0014 * (8 - i);
    pen.fillStyle = raise ? `rgba(20, 20, 20, ${0.05 + 0.02 * i})` : 'rgba(52, 56, 60, 0.05)';
    for (const y of [0, h / 2, h]) pen.fillRect(0, y - wide, w, wide * 2);
    for (const x of [0, w]) pen.fillRect(x - wide, 0, wide * 2, h);
  }
  for (const x of [0.0625, 0.9375]) for (const y of [0.0625, 0.4375, 0.5625, 0.9375]) {
    for (const [r, tone, high] of [[0.0135, 'rgba(60, 64, 68, 0.4)', '#5C5C5C'], [0.011, '#A4A9AD', '#B4B4B4']]) {
      pen.fillStyle = raise ? high : tone;
      pen.beginPath();
      pen.arc(x * m, y * h, r * m, 0, TURN);
      pen.fill();
    }
    pen.fillStyle = raise ? '#606060' : '#5C6165';
    pen.fillRect((x - 0.0075) * m, (y - 0.0014) * h, 0.015 * m, 0.0028 * h);
  }
  const square = (x, y) => {
    for (let i = 0; i < 4; i += 1) {
      pen.fillStyle = raise ? ['#8E8E8E', '#9C9C9C', '#A8A8A8', '#B0B0B0'][i] : i ? COLOURS.velcro : '#345E90';
      const inset = i * 0.0016 * m;
      pen.fillRect(x * m + inset, y * h + inset, 0.08 * m - 2 * inset, 0.08 * m - 2 * inset);
    }
    // The loops of its pile.
    for (let i = 0; i < 420; i += 1) {
      pen.fillStyle = raise ? (i % 2 ? '#C4C4C4' : '#989898') : i % 2 ? 'rgba(110, 152, 204, 0.35)' : 'rgba(24, 48, 84, 0.3)';
      pen.fillRect((x + 0.004 + 0.07 * hash(i + 31 * x)) * m, (y + 0.004 + 0.07 * hash(i * 3 + 17 * y)) * h, 2, 2);
    }
  };
  for (let i = 0; i < 4; i += 1) square(0.12 + i * 0.22, 0.2);
  for (let i = 0; i < 3; i += 1) square(0.23 + i * 0.22, 0.7);
}

// One metre of the deck: a sheet of tread plate, its seams and countersunk screws, paler where the
// feet have been. The raised pattern is the photographed plate's.
function deckSheet(pen, w, h, raise = false) {
  pen.fillStyle = raise ? '#808080' : '#74736C';
  pen.fillRect(0, 0, w, h);
  if (!raise) {
    for (let i = 0; i < 9; i += 1) {
      const [x, y, r] = [w * hash(i + 11), h * hash(i + 23), w * (0.12 + 0.16 * hash(i + 37))];
      const patch = pen.createRadialGradient(x, y, 0, x, y, r);
      patch.addColorStop(0, i % 3 ? 'rgba(150, 148, 138, 0.16)' : 'rgba(34, 33, 30, 0.16)');
      patch.addColorStop(1, 'rgba(120, 118, 110, 0)');
      pen.fillStyle = patch;
      pen.fillRect(0, 0, w, h);
    }
  }
  pen.fillStyle = raise ? '#3C3C3C' : 'rgba(22, 22, 20, 0.75)';
  for (const y of [0, h]) pen.fillRect(0, y - 1.5, w, 3);
  for (const x of [0, w]) pen.fillRect(x - 1.5, 0, 3, h);
  for (const x of [0.05, 0.5, 0.95]) for (const y of [0.05, 0.95]) {
    pen.fillStyle = raise ? '#5A5A5A' : '#4C4C48';
    pen.beginPath();
    pen.arc(x * w, y * h, w * 0.011, 0, TURN);
    pen.fill();
  }
}

// The bay's own materials, each wearing a photographed grain over the colour the bay has always had
// (storyboard/wear). A working bay kept clean: the deck takes the grime, the rest very little.
const WORN = { ship: 'twinhull', room: 'room', ahead: 0, scale: 1.1, grime: 0.08, chips: 0, relief: 0.08, spread: 0.12, dirt: '#3A3A36' };
let fitted = null;
function fittings() {
  if (fitted) return fitted;
  const worn = (material, set, setScale, setStrength, how = {}) => wear(material, { ...WORN, set, setScale, setStrength, ...how });
  const paint = (colour, rough, metal = 0.05) => std(colour, { rough, metal, flat: false });
  const sheet = (draw, size, o, strength) => {
    const made = painted((pen, w, h) => draw(pen, w, h), [size, size], { ...o, metre: true });
    const raised = relief(canvasTex(size, size, (pen, w, h) => draw(pen, w, h, true)).image, { strength, wrap: true });
    if (raised) {
      raised.wrapS = raised.wrapT = THREE.RepeatWrapping;
      made.normalMap = raised;
    }
    return made;
  };
  fitted = {
    lining: worn(sheet(liningSheet, 1024, { rough: 0.62, metal: 0.05 }, 3), 'plastic', 0.6, [0.4, 1.4, 1.1]),
    deck: worn(sheet(deckSheet, 512, { rough: 0.62, metal: 0.35 }, 3), 'plate', 0.9, [0.9, 1.6, 1], { grime: 0.4, relief: 0.15, spread: 0.3 }),
    ceiling: worn(paint(COLOURS.panel, 0.7), 'plastic', 0.6, [0.35, 1.2, 0.9]),
    ducting: worn(paint(COLOURS.duct, 0.72), 'canvas', 0.16, [0.4, 1.6, 0.8]),        // rubbered cloth (frame 20)
    padding: worn(paint(COLOURS.locker, 0.6, 0), 'leather', 0.35, [0.35, 2, 1]),
    quilt: worn(paint(COLOURS.kick, 0.8, 0), 'leather', 0.4, [0.5, 2.2, 0.8]),
    strap: worn(paint(COLOURS.beige, 0.9, 0), 'canvas', 0.08, [0.8, 2.2, 0.8]),
    riser: worn(paint('#6F767B', 0.7, 0.2), 'grit', 0.5, [0.5, 1, 0.8], { fill: 2.6 }),
  };
  return fitted;
}

///////////////
// Placards
///////////////

// Every placard of the bay on one canvas, each in its own place on it: a plate, its ground and its
// lines. Where `ground` is null the canvas is left clear round the letters (a stencil on the wall).
export const ATLAS = [1024, 512];
export const PLATES = {
  cabin: { at: [0, 0, 340, 104], ground: '#ECEDE8', ink: COLOURS.ink, rule: COLOURS.stripe, lines: ['CABIN', 'PORT HULL'] },
  middeck: { at: [340, 0, 340, 104], ground: '#ECEDE8', ink: COLOURS.ink, rule: COLOURS.stripe, lines: ['MIDDECK', 'STBD HULL'] },
  lever: { at: [680, 0, 220, 150], ground: COLOURS.placard, ink: COLOURS.ink, lines: ['AIRSTAIR', 'UP', 'DOWN'], arrows: true },
  lights: { at: [0, 104, 220, 80], ground: '#3A3F45', ink: '#F2F2EE', lines: ['BAY LIGHTS', 'ON  /  OFF'] },
  fire: { at: [220, 104, 200, 80], ground: '#C42A1E', ink: '#FFFFFF', lines: ['FIRE', 'EXTINGUISHER'] },
  ladder: { at: [420, 104, 260, 80], ground: '#ECEDE8', ink: COLOURS.ink, lines: ['FLIGHT DECK', 'LADDER UP'], up: true },
  clear: { at: [680, 150, 300, 90], ground: COLOURS.placard, ink: COLOURS.ink, lines: ['STAND CLEAR', 'STAIR MOVES'] },
  stencil: { at: [0, 250, 1024, 150], ground: null, ink: '#2A2E33', lines: ['TW-21   RAMP BAY'] },
  load: { at: [0, 400, 520, 90], ground: null, ink: '#3A3E44', lines: ['MAX FLOOR LOAD 600 KG/M2'] },
};

function lettering(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  for (const sheet of Object.values(PLATES)) {
    const [x, y, pw, ph] = sheet.at;
    const pad = Math.round(ph * 0.1);
    if (sheet.ground) {
      pen.fillStyle = sheet.ground;
      pen.fillRect(x + 2, y + 2, pw - 4, ph - 4);
      pen.strokeStyle = sheet.ink;
      pen.lineWidth = 3;
      pen.strokeRect(x + 7, y + 7, pw - 14, ph - 14);
      pen.fillStyle = '#9AA0A4';
      for (const [cx, cy] of [[x + 13, y + 13], [x + pw - 13, y + 13], [x + 13, y + ph - 13], [x + pw - 13, y + ph - 13]]) {
        pen.beginPath();
        pen.arc(cx, cy, 3.5, 0, Math.PI * 2);
        pen.fill();
      }
    }
    if (sheet.rule) {
      pen.fillStyle = sheet.rule;
      pen.fillRect(x + 16, y + ph * 0.58, pw - 32, 4);
    }
    if (sheet.arrows) {
      // AIRSTAIR across the top; UP over a triangle pointing up, DOWN over one pointing down.
      const head = fitFont(pen, sheet.lines[0], pw - 40, 34, FACE, 800);
      text(pen, sheet.lines[0], x + pw / 2, y + 48, { font: head, color: sheet.ink, align: 'center' });
      pen.fillStyle = sheet.ink;
      pen.fillRect(x + 18, y + 60, pw - 36, 3);
      for (const [k, word] of [[0, sheet.lines[1]], [1, sheet.lines[2]]]) {
        const cx = x + pw * (k ? 0.7 : 0.3);
        const font = fitFont(pen, word, pw * 0.34, 26, FACE, 800);
        text(pen, word, cx, y + 94, { font, color: sheet.ink, align: 'center' });
        const tip = k ? y + 134 : y + 104;
        const base = k ? y + 106 : y + 132;
        pen.fillStyle = sheet.ink;
        pen.beginPath();
        pen.moveTo(cx, tip);
        pen.lineTo(cx - 13, base);
        pen.lineTo(cx + 13, base);
        pen.fill();
      }
      continue;
    }
    const n = sheet.lines.length;
    const room = pw - 2 * pad - (sheet.up ? ph * 0.55 : 0) - 24;
    const size = sheet.ground ? Math.round((ph - 2 * pad - 14) / (n === 1 ? 1 : 1.75)) : Math.round(ph * 0.78);
    const cx = x + (pw - (sheet.up ? ph * 0.5 : 0)) / 2;
    for (let i = 0; i < n; i += 1) {
      const line = sheet.lines[i];
      const font = fitFont(pen, line, room, i ? Math.round(size * 0.62) : size, FACE, i ? 600 : 800, i ? 2 : 1);
      const baseY = n === 1 ? y + ph / 2 + size * 0.36 : y + pad + 6 + size * (i ? 1.72 : 0.86);
      text(pen, line, cx, baseY, { font, color: sheet.ink, align: 'center', track: i ? '2px' : '1px' });
    }
    if (sheet.up) {
      const ax = x + pw - ph * 0.42;
      pen.fillStyle = sheet.ink;
      pen.beginPath();
      pen.moveTo(ax, y + 16);
      pen.lineTo(ax - 18, y + 42);
      pen.lineTo(ax - 7, y + 42);
      pen.lineTo(ax - 7, y + ph - 16);
      pen.lineTo(ax + 7, y + ph - 16);
      pen.lineTo(ax + 7, y + 42);
      pen.lineTo(ax + 18, y + 42);
      pen.fill();
    }
  }
}

let atlas = null;
function placards() {
  if (atlas) return atlas;
  atlas = painted(lettering, ATLAS, { rough: 0.6, metal: 0.05 });
  // The stencils' thin strokes fade with distance and do not break into dots, as an alpha test has them do.
  atlas.transparent = true;
  atlas.depthWrite = false;
  return wear(atlas, { ...WORN, grime: 0.04, relief: 0 });
}

// A placard `key` of the atlas, `w` metres wide (its height by the plate's shape), its middle at `c`,
// facing `n` (square to the floor); on a moulded backing with rolled edges when `backing` heaps one up.
function label(into, key, c, n, w, backing = null) {
  const [px, py, pw, ph] = PLATES[key].at;
  const h = (w * ph) / pw;
  if (backing) tile(backing, c, n, w / 2 + 0.006, h / 2 + 0.006, { rise: 0.005, roll: 0.004, r: 0.01, turn: 1 });
  const right = [n[2], 0, -n[0]];
  const corner = (s, t) => [0, 1, 2].map((d) => c[d] + n[d] * 0.006 + right[d] * s * (w / 2) + UP[d] * t * (h / 2));
  const [u0, u1] = [px / ATLAS[0], (px + pw) / ATLAS[0]];
  const [vb, vt] = [1 - (py + ph) / ATLAS[1], 1 - py / ATLAS[1]];
  quad(into, [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], n, [[u0, vb], [u1, vb], [u1, vt], [u0, vt]]);
}

// A flat band of hazard stripes on the floor from a to b ([x, z]), `wide` across, at height y.
function hazardBand(into, a, b, wide, y) {
  const along = unit([b[0] - a[0], 0, b[1] - a[1]]);
  const side = [-along[2] * (wide / 2), 0, along[0] * (wide / 2)];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const p = (q, s) => [q[0] + s * side[0], y, q[1] + s * side[2]];
  const u = len / (wide * 8);
  quad(into, [p(a, -1), p(b, -1), p(b, 1), p(a, 1)], UP, [[0, 0], [u, 0], [u, 1], [0, 1]]);
}

///////////////
// The shell
///////////////

// The floor round the well and through each door, the walls of light panels with the doors in them,
// the ceiling with the hatch cut in it, and the kick plates along the foot of every wall.
function shell(b) {
  plate(b.deck, [[-X, AFT], [X, AFT], [X, FORE], [-X, FORE]], MAIN, 1, [[[-WELL.half, WELL.aft], [WELL.half, WELL.aft], [WELL.half, WELL.fore], [-WELL.half, WELL.fore]]]);
  const [h0, h1, k0, k1] = [HATCH.at[0] - HATCH.half, HATCH.at[0] + HATCH.half, HATCH.at[1] - HATCH.half, HATCH.at[1] + HATCH.half];
  plate(b.kick, [[-X, AFT], [X, AFT], [X, FORE], [-X, FORE]], CEIL, -1, [[[h0, k0], [h1, k0], [h1, k1], [h0, k1]]]);
  ceiling(b, [h0 - PAD - 0.005, h1 + PAD + 0.005, k0 - PAD - 0.005, k1 + PAD + 0.005]);
  const [d0, d1] = [DOOR.z - DOOR.half, DOOR.z + DOOR.half];
  const top = MAIN + DOOR.high;
  for (const side of [-1, 1]) {
    const x = side * X;
    const n = [-side, 0, 0];
    const wall = (z0, z1, y0, y1) => quad(b.lining, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], n);
    wall(AFT, d0, MAIN, CEIL);
    wall(d1, FORE, MAIN, CEIL);
    wall(d0, d1, top, CEIL);
    // The doorway's reveal through the wall, and its kick plates and coaming across the sill.
    const [xa, xb] = [Math.min(x, side * WALL), Math.max(x, side * WALL)];
    quad(b.plain, [[xa, MAIN, d0], [xb, MAIN, d0], [xb, top, d0], [xa, top, d0]], [0, 0, 1]);
    quad(b.plain, [[xa, MAIN, d1], [xb, MAIN, d1], [xb, top, d1], [xa, top, d1]], [0, 0, -1]);
    quad(b.plain, [[xa, top, d0], [xb, top, d0], [xb, top, d1], [xa, top, d1]], [0, -1, 0]);
    cube(b.kick, xb - xa + 0.04, 0.024, 2 * DOOR.half, (xa + xb) / 2, MAIN + 0.012, DOOR.z);
    for (const z of [d0 + 0.012, d1 - 0.012]) cube(b.kick, xb - xa, 0.3, 0.024, (xa + xb) / 2, MAIN + 0.15, z);
    // Its trim on the bay side: the jambs and the head, standing a little proud of the lining.
    moulded(b.frame, [x, MAIN, DOOR.z], across(n), jambs(DOOR.half, 0, DOOR.high), [[0.08, 0], [0.08, 0.026], [0.076, 0.036], [0.066, 0.04], [0.014, 0.04], [0.004, 0.036], [0, 0.026], [0, 0]], { open: true });
    for (const z of [d0 - 0.04, d1 + 0.04]) for (const up of [0.35, 1.0, 1.65]) bolt(b.steel, [x - side * 0.04, MAIN + up, z], n);
    // The kick plates along the wall's foot, either side of the door.
    for (const [z0, z1] of [[AFT, d0 - 0.08], [d1 + 0.08, FORE]]) cube(b.kick, 0.016, KICK, z1 - z0, x - side * 0.008, MAIN + KICK / 2, (z0 + z1) / 2);
    // The grab bar beside the door, on its forward side.
    const gz = d1 + 0.09;
    pipe(b.grab, [[x, MAIN + 0.95, gz], [x - side * 0.07, MAIN + 0.95, gz], [x - side * 0.07, MAIN + 1.75, gz], [x, MAIN + 1.75, gz]], 0.017, 6);
    for (const up of [0.95, 1.75]) flange(b.grab, [x, MAIN + up, gz], n, 0.034);
  }
  for (const [z, n] of [[AFT, [0, 0, 1]], [FORE, [0, 0, -1]]]) {
    quad(b.lining, [[-X, MAIN, z], [X, MAIN, z], [X, CEIL, z], [-X, CEIL, z]], n);
    cube(b.kick, 2 * X, KICK, 0.016, 0, MAIN + KICK / 2, z + n[2] * 0.008);
  }
}

// The ceiling's panels between the frames, four across, each with its edge rolled up into a dark gap;
// [h0, h1, k0, k1] is the room the hatch and its padding take, which they stop short of.
const PAD = 0.075;                                                  // the hatch padding's width
function ceiling(b, [h0, h1, k0, k1]) {
  const gap = 0.005;
  const lay = (x0, x1, z0, z1) => tile(b.ceiling, [(x0 + x1) / 2, CEIL, (z0 + z1) / 2], [0, -1, 0], (x1 - x0) / 2 - gap, (z1 - z0) / 2 - gap, { rise: 0.012, roll: 0.009, r: 0.03 });
  const edges = [AFT, ...FRAMES, FORE];
  for (let i = 0; i < edges.length - 1; i += 1) {
    const z0 = edges[i] + (i ? 0.045 : 0);
    const z1 = edges[i + 1] - (i < edges.length - 2 ? 0.045 : 0);
    if (z1 < k0 || z0 > k1) {
      for (let k = -2; k < 2; k += 1) lay((k * X) / 2, ((k + 1) * X) / 2, z0, z1);
      continue;
    }
    for (const [x0, x1] of [[-X, -X / 2], [-X / 2, h0], [h1, X]]) lay(x0, x1, z0, z1);
    lay(h0, h1, z0, k0);
    lay(h0, h1, k1, z1);
  }
}

// The box-section frames: on each wall a deep upright, across the ceiling a deep beam with lightening
// holes in its faces, and a knee in each corner between them.
function frames(b) {
  const h = CEIL - MAIN;
  for (const z of FRAMES) {
    for (const side of [-1, 1]) {
      cube(b.frame, DEEP, h - DEEP, 0.09, side * (X - DEEP / 2), MAIN + (h - DEEP) / 2, z);
      cube(b.dark, DEEP + 0.004, 0.02, 0.098, side * (X - DEEP / 2), MAIN + KICK + 0.01, z);
      // A cover strip down its room side, bolted on.
      const front = [side * (X - DEEP), MAIN + (h - DEEP + KICK) / 2, z];
      tile(b.frame, front, [-side, 0, 0], 0.031, (h - DEEP - KICK) / 2 - 0.05, { rise: 0.007, roll: 0.005, r: 0.012 });
      for (const up of [0.4, 0.8, 1.2, 1.6]) bolt(b.steel, [front[0] - side * 0.007, MAIN + up, z], [-side, 0, 0], 0.01);
      const a = [side * (X - DEEP), CEIL - DEEP - 0.3, z];
      const c = [side * (X - DEEP - 0.3), CEIL - DEEP, z];
      const along = unit([c[0] - a[0], c[1] - a[1], 0]);
      const reach = [0, 1, 2].map((d) => (a[d] + c[d]) / 2 - along[d] * 0.22);
      moulded(b.frame, reach, [[-along[1], along[0], 0], [0, 0, 1], along], oblong(0.03, 0.04, 0.016, 3), [[0, 0], [0, 0.44]]);
      // The shoe at each of its ends, bolted to the upright and to the beam.
      for (const [at, n] of [[a, [-side, 0, 0]], [c, [0, -1, 0]]]) {
        const s = n[1] ? [side * 0.03, 0, 0] : [0, 0.03, 0];
        tile(b.frame, at.map((v, d) => v - s[d]), n, n[1] ? 0.085 : 0.044, n[1] ? 0.044 : 0.085, { rise: 0.016, roll: 0.005, r: 0.014, turn: 1 });
      }
    }
    cube(b.frame, 2 * X, DEEP, 0.09, 0, CEIL - DEEP / 2, z);
    for (const s of [-1, 1]) for (const x of [-1.55, -0.95, -0.35, 0.35, 0.95, 1.55]) {
      // A lightening hole: the dark through it, and its edge rolled round to stiffen the web.
      disc(b.dark, [x, CEIL - DEEP / 2, z + s * 0.0462], [0, 0, s], 0.034, 10);
      moulded(b.frame, [x, CEIL - DEEP / 2, z + s * 0.045], across([0, 0, s]), ring(12, 0.034), [[0.013, 0], [0.005, 0.007], [-0.003, 0.001]]);
    }
    tile(b.dark, [0, CEIL - DEEP, z], [0, -1, 0], X - DEEP - 0.002, 0.04, { rise: 0.012, roll: 0.01, r: 0.012, turn: 3 });
  }
}

// The floor: rows of tie-down slots with a ring between each two, and two roller tracks either side
// of the well, each a pair of channels with its rollers across between them (frame 20).
function deck(b) {
  const clearOf = (x, z) => {
    if (Math.abs(x) < GUARD + 0.12 && z > WELL.aft - BAND - 0.2 && z < GUARD_FORE + 0.15) return false;
    if (Math.abs(x - LX) < RAILS + 0.18 && Math.abs(z - LZ) < 0.35) return false;
    if (Math.abs(x - LEVER[0]) < 0.2 && Math.abs(z - LEVER[2]) < 0.2) return false;
    if (Math.abs(Math.abs(x) - TRACK) < 0.14) return false;
    return true;
  };
  const y = MAIN + 0.003;
  for (const x of [-1.98, -1.12, -0.42, 0, 0.42, 1.12, 1.98]) {
    for (let z = AFT + 0.4; z < FORE - 0.25; z += 0.5) {
      if (!clearOf(x, z)) continue;
      quad(b.dark, [[x - 0.024, y, z - 0.15], [x + 0.024, y, z - 0.15], [x + 0.024, y, z + 0.15], [x - 0.024, y, z + 0.15]], UP);
      moulded(b.steel, [x, MAIN, z], across(UP), oblong(0.024, 0.15, 0.012, 1), [[0.01, 0.001], [0.004, 0.006], [-0.004, 0.004]]);
      if (!clearOf(x, z + 0.25)) continue;
      // The ring lies in a shallow dark dish.
      disc(b.dark, [x, y, z + 0.25], UP, 0.036, 10);
      moulded(b.steel, [x, y, z + 0.25], across(UP), ring(8, 0.022), [[0.008, 0], [0.001, 0.007], [-0.006, 0]]);
    }
  }
  for (const side of [-1, 1]) {
    const x = side * TRACK;
    const [z0, z1] = [AFT + 0.2, FORE - 0.2];
    for (const s of [-1, 1]) cube(b.steel, 0.018, 0.04, z1 - z0, x + s * 0.07, MAIN + 0.02, (z0 + z1) / 2);
    cube(b.dark, 0.13, 0.006, z1 - z0, x, MAIN + 0.003, (z0 + z1) / 2);
    for (let z = z0 + 0.12; z < z1; z += 0.26) rod(b.steel, [x - 0.06, MAIN + 0.026, z], [x + 0.06, MAIN + 0.026, z], 0.0175, 6);
  }
}

// The well: its coaming down to the tunnel's roof, the hazard edge round it, and its rail on three
// sides, the stair head left open, with yellow grab sleeves on the posts each side of the opening.
function well(b) {
  const [W, a, f] = [WELL.half, WELL.aft, WELL.fore];
  const lip = tunnelY(W) - 0.02;
  // The shaft's cheeks from the tunnel's roof up to the floor: panel walls, a frame every 1.2 m
  // across them, so looking down the stair the well is lined, not open to the dark.
  const [cu, cv] = [(f - a) / 0.6, (MAIN - lip) / 0.6];
  const cell = [[0, 0], [cu, 0], [cu, cv], [0, cv]];
  for (const side of [-1, 1]) {
    quad(b.lining, [[side * W, lip, a], [side * W, lip, f], [side * W, MAIN, f], [side * W, MAIN, a]], [-side, 0, 0], cell);
    for (const z of [a + 0.02, (a + f) / 2, f - 0.02]) cube(b.frame, 0.03, MAIN - lip, 0.06, side * (W - 0.015), (MAIN + lip) / 2, z);
  }
  quad(b.lining, [[-W, lip, a], [W, lip, a], [W, MAIN, a], [-W, MAIN, a]], [0, 0, 1], cell);
  // Below the roof, where the real tunnel is: a window either side of the stair and across its aft
  // end, down to the deck, so the live tunnel and the hangar floor show beside the treads.
  const glass = bin();
  const reach = STAIR_FOOT + 0.5;
  for (const side of [-1, 1]) quad(glass, [[side * W, 0, a], [side * W, 0, reach], [side * W, lip, reach], [side * W, lip, a]], [-side, 0, 0]);
  quad(glass, [[-W, 0, a], [W, 0, a], [W, lip, a], [-W, lip, a]], [0, 0, 1]);
  b.glass = glass;
  // The toe board across the well's forward end, standing up over the floor as far as the doorway on
  // the stair below reaches, so that looking down the stair the floor's edge is a board, not the
  // tunnel's dark: its face toward the bay lined, a hazard band along its top.
  const toe = THRESHOLD.ship[1] + THRESHOLD.high + 0.02;
  const [t0, t1] = [f - 0.09, THRESHOLD.ship[2] - 0.012];
  cube(b.plain, 2 * W, toe - lip, t1 - t0, 0, (toe + lip) / 2, (t0 + t1) / 2, ['+v', '-v']);
  soft(b.kick, 2 * W, 0.02, t1 - t0 + 0.01, 0, toe + 0.01, (t0 + t1) / 2, 0.008);
  hazardBand(b.hazard, [-W, t0 - 0.003], [W, t0 - 0.003], 0.0001, 0);
  quad(b.hazard, [[-W, toe - 0.1, t0 - 0.004], [W, toe - 0.1, t0 - 0.004], [W, toe, t0 - 0.004], [-W, toe, t0 - 0.004]], [0, 0, -1], [[0, 0], [2 * W / 0.8, 0], [2 * W / 0.8, 1], [0, 1]]);
  const y = MAIN + 0.004;
  const o = W + BAND / 2;
  hazardBand(b.hazard, [-(W + BAND), a - BAND / 2], [W + BAND, a - BAND / 2], BAND, y);
  hazardBand(b.hazard, [W + BAND, f + BAND / 2], [-(W + BAND), f + BAND / 2], BAND, y);
  for (const side of [-1, 1]) hazardBand(b.hazard, [side * o, a], [side * o, f], BAND, y);
  const points = [[GUARD, a + 0.15], [GUARD, GUARD_FORE], [-GUARD, GUARD_FORE], [-GUARD, a + 0.15]];
  const high = 1.0;
  pipe(b.steel, points.map(([x, z]) => [x, MAIN + high, z]), 0.024, 8);
  pipe(b.steel, points.map(([x, z]) => [x, MAIN + high * 0.5, z]), 0.019, 6);
  for (let i = 0; i < points.length - 1; i += 1) {
    const [p, q] = [points[i], points[i + 1]];
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.95));
    for (let k = i ? 1 : 0; k <= n; k += 1) {
      const x = lerp(p[0], q[0], k / n);
      const z = lerp(p[1], q[1], k / n);
      rod(b.steel, [x, MAIN, z], [x, MAIN + high, z], 0.03, 6);
      turned(b.steel, [x, MAIN + high - 0.036, z], UP, [[0.03, 0], [0.037, 0.024], [0.034, 0.052], [0.018, 0.068], [0, 0.072]], 12);
      turned(b.steel, [x, MAIN + high * 0.5 - 0.035, z], UP, [[0.03, 0], [0.036, 0.008], [0.036, 0.062], [0.03, 0.07]], 12);
      cube(b.dark, 0.1, 0.012, 0.1, x, MAIN + 0.006, z);
      turned(b.steel, [x, MAIN + 0.012, z], UP, [[0.042, 0], [0.031, 0.02]], 12);
    }
  }
  for (const side of [-1, 1]) turned(b.grab, [side * GUARD, MAIN + 0.62, a + 0.15], UP, [[0.032, 0], [0.038, 0.006], [0.04, 0.02], [0.04, 0.405], [0.037, 0.425], [0.024, 0.446], [0, 0.452]], 18);
  // The placard hung on the forward rail, read from either side.
  soft(b.dark, 0.45, 0.15, 0.01, 0, MAIN + 0.78, GUARD_FORE, 0.004);
  for (const x of [-0.16, 0.16]) bar(b.steel, [x, MAIN + 0.84, GUARD_FORE], [x, MAIN + 0.99, GUARD_FORE], 0.005, 8);
  for (const s of [-1, 1]) label(b.signs, 'clear', [0, MAIN + 0.78, GUARD_FORE + s * 0.004], [0, 0, s], 0.42);
}

// Along the ceiling: the red ducting down each edge, clear over the doors, through a collar in every
// frame, with a drop to a grille at two places, and two yellow grab handles over the stair head.
function overhead(b) {
  for (const side of [-1, 1]) {
    const x = side * DUCT.x;
    turned(b.ducting, [x, DUCT.y, AFT], [0, 0, 1], [[DUCT.r, 0], [DUCT.r, FORE - AFT]], 28);
    const band = (into, z, half, proud) => turned(into, [x, DUCT.y, z - half], [0, 0, 1], [[DUCT.r, 0], [DUCT.r + proud, half * 0.2], [DUCT.r + proud, half * 1.8], [DUCT.r, half * 2]], 20);
    for (const z of FRAMES) band(b.dark, z, 0.07, 0.012);
    // The wire hoops sewn into it, between the frames.
    for (let i = 0; i < FRAMES.length - 1; i += 1) for (const t of [0.25, 0.5, 0.75]) {
      const z = lerp(FRAMES[i], FRAMES[i + 1], t);
      turned(b.ducting, [x, DUCT.y, z - 0.012], [0, 0, 1], [[DUCT.r, 0], [DUCT.r + 0.006, 0.012], [DUCT.r, 0.024]], 18);
    }
    for (const z of [0.0, 2.4]) {
      turned(b.ducting, [x, DUCT.y, z], [-side * 0.02, -0.13, 0], [[0.04, 0], [0.04, 0.1], [0.05, 0.13]], 18);
      soft(b.dark, 0.14, 0.024, 0.12, x - side * 0.02, DUCT.y - 0.14, z, 0.01);
      for (let k = -2; k <= 2; k += 1) cube(b.steel, 0.11, 0.008, 0.01, x - side * 0.02, DUCT.y - 0.152, z + k * 0.02);
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 0.42;
    const z = WELL.aft + 0.25;
    pipe(b.grab, [[x, CEIL, z - 0.2], [x, CEIL - 0.11, z - 0.16], [x, CEIL - 0.11, z + 0.16], [x, CEIL, z + 0.2]], 0.018, 6);
    for (const s of [-1, 1]) flange(b.grab, [x, CEIL - 0.012, z + s * 0.198], [0, -1, 0], 0.036);
  }
}

// The lamps: three strip lamps across the ceiling, cool, each a tube in a housing with end caps, and
// a warm round lamp over the well that throws light down the stair. The tubes are a material of their
// own, so the switch can put them out; the rest joins the bay's heaps.
function lamps(zone, b, tubes) {
  const lights = [];
  for (const [x, y, z] of LAYOUT.bayLamps) {
    lights.push(strip(zone, tubes, [x - 0.6, y, z], [x + 0.6, y, z], LAMPS.bay, { power: 4.0, reach: 9.5, decay: 1.4 }));
    soft(b.steel, 1.32, 0.035, 0.17, x, CEIL - 0.018, z, 0.012);
    for (const s of [-1, 1]) soft(b.dark, 0.04, 0.07, 0.15, x + s * 0.63, CEIL - 0.045, z, 0.014, 2);
    for (const s of [-1, 1]) soft(b.frame, 1.24, 0.034, 0.014, x, CEIL - 0.05, z + s * 0.075, 0.006);
  }
  const [sx, sy, sz] = LAYOUT.stairLamp;
  turned(b.steel, [sx, CEIL - 0.01, sz], [0, -1, 0], [[0.23, 0], [0.228, 0.008], [0.215, 0.014], [0.2, 0.014]], 28);
  turned(b.dark, [sx, CEIL - 0.004, sz], [0, -1, 0], [[0.2, 0], [0.2, 0.036], [0.194, 0.046], [0.182, 0.05], [0.166, 0.046], [0.16, 0.038]], 28);
  // Its glass, domed, and two bent wires over it.
  turned(b.bulb, [sx, CEIL - 0.04, sz], [0, -1, 0], [[0.162, 0], [0.13, 0.012], [0.07, 0.02], [0, 0.023]], 24);
  for (const a of [Math.PI / 4, -Math.PI / 4]) pipe(b.dark, [-0.185, -0.12, 0, 0.12, 0.185].map((d) => [sx + d * Math.cos(a), CEIL - 0.076 + 0.7 * d * d, sz + d * Math.sin(a)]), 0.005, 6);
  const warm = new THREE.PointLight(LAMPS.stair, 5.5, 9, 1.3);
  warm.position.set(sx, sy - 0.25, sz);
  zone.add(warm);
  return lights;
}

// The hatch over the ladder from below: its shaft up through the ceiling to the pod's floor lined in
// panels, a padded edge round the opening (frame 22), a yellow grab handle on the ceiling beside it,
// and a recessed yellow handle in the shaft's aft wall.
function hatch(b) {
  const [hx, hz] = HATCH.at;
  const r = HATCH.half;
  const [x0, x1, z0, z1] = [hx - r, hx + r, hz - r, hz + r];
  const [y0, y1] = [CEIL, POD - 0.01];
  quad(b.lining, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [1, 0, 0]);
  quad(b.lining, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [-1, 0, 0]);
  quad(b.lining, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, 1]);
  quad(b.lining, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, -1]);
  const pad = PAD;
  const roll = { rise: 0.06, roll: 0.03, r: 0.034, steps: 3, turn: 3 };
  for (const s of [-1, 1]) {
    tile(b.padding, [hx, CEIL, hz + s * (r + pad / 2)], [0, -1, 0], r + pad, pad / 2, roll);
    tile(b.padding, [hx + s * (r + pad / 2), CEIL, hz], [0, -1, 0], pad / 2, r + 0.004, roll);
    for (let k = -2; k <= 2; k += 1) {
      tile(b.seat, [hx + k * 0.17, CEIL - 0.059, hz + s * (r + pad / 2)], [0, -1, 0], 0.02, 0.008, { rise: 0.004, roll: 0.003, r: 0.005, steps: 1, turn: 1 });
      if (Math.abs(k) < 2) tile(b.seat, [hx + s * (r + pad / 2), CEIL - 0.059, hz + k * 0.15], [0, -1, 0], 0.008, 0.02, { rise: 0.004, roll: 0.003, r: 0.005, steps: 1, turn: 1 });
    }
  }
  const gx = x1 + pad + 0.16;
  pipe(b.grab, [[gx, CEIL, hz - 0.24], [gx, CEIL - 0.1, hz - 0.2], [gx, CEIL - 0.1, hz + 0.2], [gx, CEIL, hz + 0.24]], 0.019, 6);
  for (const s of [-1, 1]) flange(b.grab, [gx, CEIL - 0.012, hz + s * 0.238], [0, -1, 0], 0.036);
  tile(b.grab, [hx, CEIL + 0.2, z0], [0, 0, 1], 0.11, 0.04, { rise: 0.02, roll: 0.008, r: 0.025, steps: 3 });
  tile(b.dark, [hx, CEIL + 0.2, z0 + 0.02], [0, 0, 1], 0.075, 0.0175, { rise: 0.002, roll: 0.002, r: 0.015, steps: 3, turn: 1 });
}

// The fixed ladder: yellow rails from the floor up into the hatch's shaft, steel rungs every 0.3 m with
// dark treads on them, feet on the deck, braces down to the floor, stand-offs to the last frame and
// to the hatch's forward coaming, and its placard between the rails.
function ladder(b) {
  const top = POD - 0.06;
  const coaming = HATCH.at[1] + HATCH.half;
  const beam = FRAMES[FRAMES.length - 1] - 0.045;
  for (const s of [-1, 1]) {
    const x = LX + s * RAILS;
    bar(b.grab, [x, MAIN, LZ], [x, top, LZ], 0.026, 18);
    soft(b.dark, 0.08, 0.02, 0.12, x, MAIN + 0.01, LZ, 0.008);
    turned(b.dark, [x, MAIN + 0.02, LZ], UP, [[0.036, 0], [0.036, 0.03], [0.027, 0.04]]);
    rod(b.steel, [x, MAIN + 0.65, LZ + 0.02], [x, MAIN, LZ + 0.3], 0.016, 5);
    soft(b.dark, 0.06, 0.012, 0.06, x, MAIN + 0.006, LZ + 0.3, 0.005);
    rod(b.steel, [x, CEIL - 0.06, LZ + 0.02], [x, CEIL - 0.06, beam], 0.014, 5);
    rod(b.steel, [x, CEIL + 0.2, LZ + 0.02], [x, CEIL + 0.2, coaming], 0.014, 5);
    soft(b.dark, 0.06, 0.08, 0.012, x, CEIL + 0.2, coaming - 0.006, 0.005);
  }
  for (let y = MAIN + 0.3; y < top - 0.05; y += 0.3) {
    rod(b.steel, [LX - RAILS, y, LZ], [LX + RAILS, y, LZ], 0.017, 6);
    soft(b.dark, 2 * RAILS - 0.08, 0.014, 0.042, LX, y + 0.015, LZ, 0.006);
    // The collar each rung is welded into its rail with.
    for (const s of [-1, 1]) turned(b.steel, [LX + s * (RAILS - 0.02), y, LZ], [-s, 0, 0], [[0.026, 0], [0.024, 0.014], [0.017, 0.02]], 10);
  }
  soft(b.frame, 2 * RAILS, 0.1, 0.012, LX, MAIN + 1.35, LZ + 0.04, 0.005);
  label(b.signs, 'ladder', [LX, MAIN + 1.35, LZ + 0.034], [0, 0, -1], 0.28);
}

// The stair's lever: a post at the well's head with a guarded box on it, facing aft to whoever comes
// up to it; the lever swings in a slot from up (stowed) to down (lowered), its red knob between two
// yellow guards; the placard on the box's face under it. The lever is a group of its own, turned with
// the doors; the part the control points at holds it and an unseen box round the whole.
const KNOB = std('#C8281E', { rough: 0.4, metal: 0.1, flat: false });
function lever(zone, b) {
  const [x, y, z] = LEVER;
  rod(b.steel, [x, MAIN, z], [x, y - 0.17, z], 0.035, 8);
  soft(b.dark, 0.18, 0.02, 0.18, x, MAIN + 0.01, z, 0.008);
  for (const u of [-0.065, 0.065]) for (const w of [-0.065, 0.065]) bolt(b.steel, [x + u, MAIN + 0.02, z + w], UP);
  turned(b.steel, [x, MAIN + 0.02, z], UP, [[0.055, 0], [0.053, 0.01], [0.036, 0.03]], 18);
  soft(b.switch, 0.24, 0.34, 0.14, x, y, z, 0.022, 3);
  const aft = [0, 0, -1];
  tile(b.dark, [x, y + 0.04, z - 0.07], aft, 0.015, 0.13, { rise: 0.003, roll: 0.002, r: 0.014, steps: 3, turn: 1 });
  moulded(b.steel, [x, y + 0.04, z - 0.07], across(aft), oblong(0.016, 0.131, 0.015, 3), [[0.007, 0], [0.005, 0.005], [0, 0.005], [-0.001, 0.002]]);
  for (const s of [-1, 1]) soft(b.grab, 0.02, 0.3, 0.12, x + s * 0.1, y, z - 0.12, 0.009, 2);
  soft(b.grab, 0.22, 0.02, 0.12, x, y + 0.16, z - 0.12, 0.009, 2);
  label(b.signs, 'lever', [x, y - 0.075, z - 0.073], aft, 0.13, b.frame);
  const part = new THREE.Group();
  part.name = 'twinhull-ramp-lever';
  part.position.set(x, y, z);
  zone.add(part);
  const pivot = new THREE.Group();
  pivot.position.set(0, 0.04, -0.075);
  part.add(pivot);
  const arm = bin();
  rod(arm, [0, 0, 0], [0, 0.17, 0], 0.012, 6);
  cube(arm, 0.05, 0.03, 0.03, 0, 0, 0);
  mesh(pivot, arm, surfaces().steel, 'twinhull-ramp-lever-arm');
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 14), KNOB);
  knob.position.set(0, 0.18, 0);
  knob.name = 'twinhull-ramp-lever-knob';
  pivot.add(knob);
  hitBox(part, 'twinhull-ramp-lever-reach', 0.3, 0.5, 0.3, 0, 0, -0.05);
  setLever(pivot, 0);
  return pivot;
}
// Up and back while the stair is stowed; down and back once it is down.
function setLever(pivot, ajar) {
  if (pivot) pivot.rotation.x = lerp(-0.75, -2.35, smooth(clamp(ajar)));
}

// The switch for the strip lamps by the port door: a grey plate with a toggle and a lamp beside it
// that shows green while the strips are lit, its placard over it.
const TELL = basic('#5BE07A');
const FLIP = 0.5;
function lightSwitch(zone, b) {
  const [x, y, z] = SWITCH;
  const out = [-1, 0, 0];
  tile(b.switch, [x, y, z], out, 0.075, 0.1, { rise: 0.03, roll: 0.012, r: 0.018, steps: 3, turn: 3 });
  tile(b.dark, [x - 0.03, y, z + 0.02], out, 0.015, 0.025, { rise: 0.004, roll: 0.003, r: 0.008, turn: 1 });
  for (const s of [-1, 1]) bolt(b.steel, [x - 0.03, y + s * 0.08, z], out, 0.006);
  bead(b.steel, [x - 0.03, y, z - 0.035], out, 0.0125, 0.005);
  label(b.signs, 'lights', [x - 0.012, y + 0.18, z], out, 0.2, b.dark);
  const part = new THREE.Group();
  part.name = 'twinhull-bay-lights';
  part.position.set(x, y, z);
  zone.add(part);
  const pivot = new THREE.Group();
  pivot.position.set(-0.035, 0, 0.02);
  pivot.rotation.z = -FLIP;
  part.add(pivot);
  const arm = bin();
  rod(arm, [0, 0, 0], [-0.045, 0, 0], 0.007, 5);
  mesh(pivot, arm, surfaces().steel, 'twinhull-bay-lights-toggle');
  const lamp = bin();
  disc(lamp, [-0.032, 0, -0.035], [-1, 0, 0], 0.012, 8);
  mesh(part, lamp, TELL, 'twinhull-bay-lights-tell');
  hitBox(part, 'twinhull-bay-lights-reach', 0.12, 0.3, 0.26, -0.05, 0, 0);
  return pivot;
}

// The fire extinguisher on the aft wall: its red body in a strap bracket, the valve head, the handle
// and the hose down its side, its placard over it.
function extinguisher(b) {
  const [x, y, z] = EXTINGUISHER;
  const c = z + 0.08;
  turned(b.duct, [x, y, c], UP, [[0.062, 0], [0.072, 0.006], [0.075, 0.018], [0.075, 0.42], [0.07, 0.448], [0.056, 0.47], [0.036, 0.482], [0.024, 0.486]], 28);
  turned(b.dark, [x, y + 0.48, c], UP, [[0.03, 0], [0.03, 0.018], [0.025, 0.024], [0.025, 0.08], [0, 0.082]], 16);
  soft(b.dark, 0.05, 0.035, 0.12, x, y + 0.59, c + 0.02, 0.012, 2);
  soft(b.dark, 0.03, 0.02, 0.13, x, y + 0.63, c + 0.03, 0.008, 2);
  // Its gauge.
  turned(b.steel, [x, y + 0.535, c + 0.022], [0, 0, 1], [[0.018, 0], [0.018, 0.01], [0.014, 0.014], [0, 0.014]], 14);
  pipe(b.dark, [[x + 0.02, y + 0.57, c - 0.03], [x + 0.09, y + 0.5, c - 0.02], [x + 0.09, y + 0.12, c - 0.01], [x + 0.06, y + 0.05, c + 0.04]], 0.012, 5);
  // Its two straps, each with a buckle at the front, held off the wall by the bracket's back.
  for (const h of [0.12, 0.38]) {
    turned(b.steel, [x, y + h - 0.015, c], UP, [[0.075, 0], [0.079, 0.004], [0.079, 0.026], [0.075, 0.03]], 28);
    soft(b.steel, 0.05, 0.03, c - z - 0.07, x, y + h, (z + c - 0.07) / 2, 0.006);
    soft(b.steel, 0.036, 0.04, 0.014, x, y + h, c + 0.082, 0.005);
  }
  soft(b.steel, 0.1, 0.5, 0.012, x, y + 0.25, z + 0.006, 0.005);
  label(b.signs, 'fire', [x, y + 0.82, z], [0, 0, 1], 0.24, b.duct);
}

// The placards and stencils on the walls: each door's name over it, the bulkhead's stencil and the
// floor-load note.
function signs(b) {
  // Each door's name on a blade standing off the frame forward of it, read from either way along
  // the bay: the duct and the ceiling leave no room over the door.
  const blade = FRAMES.find((z) => z > DOOR.z + DOOR.half);
  for (const [side, key] of [[1, 'cabin'], [-1, 'middeck']]) {
    const x = side * (X - DEEP - 0.21);
    soft(b.frame, 0.42, 0.15, 0.016, x, MAIN + 1.62, blade, 0.006, 2);
    soft(b.steel, 0.03, 0.13, 0.03, side * (X - DEEP - 0.012), MAIN + 1.62, blade, 0.008);
    for (const s of [-1, 1]) label(b.signs, key, [x, MAIN + 1.62, blade + s * 0.004], [0, 0, s], 0.38);
  }
  label(b.signs, 'stencil', [-0.85, CEIL - DEEP - 0.42, FORE], [0, 0, -1], 2.2);
  label(b.signs, 'load', [-0.45, MAIN + KICK + 0.16, AFT], [0, 0, 1], 0.7);
  label(b.signs, 'load', [-1.2, MAIN + KICK + 0.16, FORE], [0, 0, -1], 0.7);
}

// On the forward bulkhead beside the ladder: a grey junction box with its row of lamps and buttons,
// and a stowage locker with its latch. On the aft wall: a stowage net of straps over a padded panel.
function bulkhead(b) {
  const aft = [0, 0, -1];
  soft(b.switch, 0.5, 0.42, 0.08, -1.2, MAIN + 1.2, FORE - 0.04, 0.02, 2);
  tile(b.switch, [-1.2, MAIN + 1.2, FORE - 0.08], aft, 0.225, 0.185, { rise: 0.006, roll: 0.005, r: 0.02 });
  for (const u of [-0.2, 0.2]) for (const v of [-0.16, 0.16]) bolt(b.steel, [-1.2 + u, MAIN + 1.2 + v, FORE - 0.086], aft, 0.008);
  for (let i = 0; i < 4; i += 1) {
    const x = -1.38 + i * 0.12;
    tile(b.dark, [x, MAIN + 1.3, FORE - 0.086], aft, 0.035, 0.035, { rise: 0.006, roll: 0.004, r: 0.012 });
    bead(b.steel, [x, MAIN + 1.3, FORE - 0.092], aft, 0.019, 0.006);
    turned(i % 2 ? b.bulb : b.lens, [x, MAIN + 1.3, FORE - 0.092], aft, [[0.018, 0], [0.013, 0.006], [0, 0.009]]);
  }
  for (let i = 0; i < 3; i += 1) tile(b.frame, [-1.32 + i * 0.12, MAIN + 1.09, FORE - 0.086], aft, 0.05, 0.025, { rise: 0.012, roll: 0.006, r: 0.01 });
  // The locker: two doors with a dark gap round each, a latch set in the upper one, hinges down one side.
  soft(b.locker, 0.62, 0.8, 0.16, 1.75, MAIN + 0.62, FORE - 0.08, 0.02, 2);
  for (const s of [-1, 1]) {
    const y = MAIN + 0.62 + s * 0.1935;
    tile(b.dark, [1.75, y, FORE - 0.16], aft, 0.288, 0.186, { rise: 0.002, roll: 0.002, r: 0.03, steps: 3, turn: 1 });
    tile(b.locker, [1.75, y, FORE - 0.16], aft, 0.283, 0.181, { rise: 0.016, roll: 0.009, r: 0.027, steps: 3, turn: 3 });
    for (const v of [-0.12, 0.12]) bar(b.steel, [2.043, y + v - 0.03, FORE - 0.168], [2.043, y + v + 0.03, FORE - 0.168], 0.008, 10);
  }
  tile(b.dark, [1.75, MAIN + 0.88, FORE - 0.176], aft, 0.07, 0.028, { rise: 0.002, roll: 0.002, r: 0.02, steps: 3, turn: 1 });
  soft(b.grab, 0.12, 0.03, 0.016, 1.75, MAIN + 0.885, FORE - 0.184, 0.007, 2);
  const net = [0, 0, 1];
  tile(b.quilt, [0.9, MAIN + 0.95, AFT], net, 0.55, 0.45, { rise: 0.03, roll: 0.016, r: 0.04, steps: 3, turn: 3 });
  for (let i = 0; i <= 4; i += 1) {
    soft(b.strap, 0.034, 0.94, 0.006, 0.35 + i * 0.275, MAIN + 0.95, AFT + 0.034, 0.0028);
    if (i < 4) soft(b.strap, 1.14, 0.034, 0.006, 0.9, MAIN + 0.6 + i * 0.23, AFT + 0.039, 0.0028);
    // Each crossing sewn down with a patch of the same webbing.
    if (i < 4) for (let k = 0; k <= 4; k += 1) tile(b.strap, [0.35 + k * 0.275, MAIN + 0.6 + i * 0.23, AFT + 0.0415], net, 0.023, 0.023, { rise: 0.004, roll: 0.003, r: 0.006, turn: 1, steps: 1 });
  }
  // The anchors at its corners.
  for (const x of [0.35, 1.45]) for (const y of [MAIN + 0.5, MAIN + 1.4]) {
    soft(b.steel, 0.06, 0.06, 0.03, x, y, AFT + 0.032, 0.01);
    bolt(b.dark, [x, y, AFT + 0.047], net, 0.012);
  }
}

///////////////
// Building
///////////////

const TUBE_ON = new THREE.Color(LAMPS.bay);
const TUBE_OFF = new THREE.Color('#4A4F57');
const GLOW = 0.6;

export function build({ zones }) {
  const zone = zones.bay;
  const own = fittings();
  const s = { ...surfaces(), ...own };
  const names = [...Object.keys(own).filter((name) => name !== 'riser'), 'plain', 'frame', 'kick', 'steel', 'grab', 'duct', 'dark', 'seat', 'beige', 'switch', 'locker', 'hazard', 'bulb', 'lens'];
  const b = Object.fromEntries(names.map((name) => [name, bin()]));
  b.signs = bin();
  b.glass = bin();
  shell(b);
  frames(b);
  deck(b);
  well(b);
  overhead(b);
  hatch(b);
  ladder(b);
  extinguisher(b);
  signs(b);
  bulkhead(b);
  const tubes = bin();
  const lights = lamps(zone, b, tubes);
  const tubeMaterial = basic(LAMPS.bay);
  mesh(zone, tubes, tubeMaterial, 'twinhull-bay-tubes');
  const pivot = lever(zone, b);
  const toggle = lightSwitch(zone, b);
  const { signs: lettered, glass: panes, ...heaps } = b;
  meshes(zone, heaps, s, 'bay');
  mesh(zone, lettered, placards(), 'twinhull-bay-placards');
  const shaft = mesh(zone, panes, basic('#000000'), 'twinhull-bay-shaft-windows');
  shaft.userData.outside = 'window';
  shaft.visible = false;  // only once aboard (idle): from the porch the hull's own tunnel is there and a window shows black
  hitBox(zone, 'twinhull-ladder', 2 * RAILS + 0.12, POD - MAIN - 0.1, 0.24, LX, (MAIN + POD) / 2, LZ);
  const stair = airstair(zone, { tread: s.tread, riser: s.riser, skirt: s.frame, rail: s.grab, nosing: s.hazard, hole: s.frame, lamp: s.bulb, under: s.kick }, 'bay-stair');
  const glow = fill(zone, GLOW, '#DDE4EC', '#77756E');
  return { stair, shaft, lever: pivot, toggle, tubes: tubeMaterial, lights, power: lights.map((light) => light.intensity), glow, dark: false, since: 10, level: 1, last: null };
}

export const controls = [
  {
    id: 'bay-ladder',
    part: 'twinhull-ladder',
    kind: 'ladder',
    act: 'go',
    label: 'Ladder: climb up to the flight deck',
    to: LADDER.up,
  },
  {
    id: 'bay-ramp',
    part: 'twinhull-ramp-lever',
    kind: 'lever',
    act: 'doors',
    label: 'Stair lever: raise or lower the airstair',
  },
  {
    id: 'bay-lights',
    part: 'twinhull-bay-lights',
    kind: 'switch',
    label: 'Bay lights: switch the strip lamps off or on',
    tip: (own) => (own?.dark ? 'Bay lights: off. Switch them on' : 'Bay lights: on. Switch them off'),
    seconds: 0.35,
    move(p, own, state) {
      if (!own) return;
      const dark = !!state?.on;
      if (own.toggle) own.toggle.rotation.z = lerp(dark ? -FLIP : FLIP, dark ? FLIP : -FLIP, smooth(p));
      if (p >= 0.5 && own.dark !== dark) {
        own.dark = dark;
        own.since = 0;
      }
    },
  },
];

// The stair in the room, with the hull's, and the lever with it.
export function doors(ajar, own) {
  lowerStair(own?.stair, ajar);
  setLever(own?.lever, ajar);
}

// How lit the strip lamps are `since` seconds after the switch: going out, they fade; coming on, they
// flicker as a tube strikes, then hold.
export function lampLevel(dark, since) {
  if (dark) return Math.max(0, 1 - since / 0.35);
  if (since >= 0.5) return 1;
  return hash(Math.floor(since * 24)) > 0.45 ? 0.35 + 0.65 * (since / 0.5) : 0.08;
}

// The bay's fill while the owner is in it; the strip lamps by the switch; the lever with the stair.
export function idle(t, own, drive = {}) {
  if (!own) return;
  gate({ bay: own.glow }, drive);
  if (own.shaft) own.shaft.visible = !!drive.zone;
  const step = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.since += step;
  const level = lampLevel(own.dark, own.since);
  if (level !== own.level) {
    own.level = level;
    own.lights.forEach((light, i) => {
      light.intensity = own.power[i] * level;
    });
    own.tubes.color.copy(TUBE_OFF).lerp(TUBE_ON, level);
    if (own.glow) own.glow.intensity = GLOW * (0.4 + 0.6 * level);
    TELL.color.set(level > 0.5 ? '#5BE07A' : '#3A2A22');
  }
  if (drive.ajar !== undefined) setLever(own.lever, drive.ajar);
}

///////////////
// From outside
///////////////

// The well round the opening in the tunnel's roof, seen from the porch while boarding: its walls lined
// a little inside the hull's, lit warm from the bay above down to a glowing edge at the bay floor's
// level, and a hazard band round the opening on the tunnel's roof, following the arch.
function warmWall(pen, w, h) {
  const fade = pen.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, '#FFE2B0');
  fade.addColorStop(0.25, '#E9C998');
  fade.addColorStop(1, '#7E6A52');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(60, 48, 34, 0.35)';
  for (let x = 0; x < w; x += w / 4) pen.fillRect(x, 0, 2, h);
}
let entry = null;
export function cockpit(g) {
  entry ??= {
    wall: Object.assign(basic('#FFFFFF'), { map: canvasTex(64, 64, warmWall) }),
    edge: basic('#FFD49A'),
    hazard: surfaces().hazard,
  };
  const into = { wall: bin(), edge: bin(), hazard: bin() };
  const W = WELL.half - 0.012;
  const [a, f] = [WELL.aft + 0.012, WELL.fore - 0.012];
  const lip = tunnelY(WELL.half) - 0.01;
  const top = MAIN - 0.02;
  const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const side of [-1, 1]) quad(into.wall, [[side * W, lip, a], [side * W, lip, f], [side * W, top, f], [side * W, top, a]], [-side, 0, 0], uv);
  quad(into.wall, [[-W, lip, f], [W, lip, f], [W, top, f], [-W, top, f]], [0, 0, -1], uv);
  quad(into.wall, [[-W, lip, a], [W, lip, a], [W, top, a], [-W, top, a]], [0, 0, 1], uv);
  for (const side of [-1, 1]) cube(into.edge, 0.012, 0.03, f - a, side * (W - 0.006), top - 0.015, (a + f) / 2);
  for (const z of [a + 0.006, f - 0.006]) cube(into.edge, 2 * W, 0.03, 0.012, 0, top - 0.015, z);
  const band = 0.12;
  const under = (x) => tunnelY(x) - 0.006;
  const o = WELL.half + band;
  const xs = [-o, -WELL.half, -0.35, 0, 0.35, WELL.half, o];
  const down = [0, -1, 0];
  for (const [z0, z1] of [[WELL.aft - band, WELL.aft], [WELL.fore, WELL.fore + band]]) {
    for (let i = 0; i < xs.length - 1; i += 1) {
      const [x0, x1] = [xs[i], xs[i + 1]];
      const [u0, u1] = [(x0 + o) / (band * 8), (x1 + o) / (band * 8)];
      quad(into.hazard, [[x0, under(x0), z0], [x1, under(x1), z0], [x1, under(x1), z1], [x0, under(x0), z1]], down, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
    }
  }
  const run = (WELL.fore - WELL.aft) / (band * 8);
  for (const side of [-1, 1]) {
    const [x0, x1] = side > 0 ? [WELL.half, o] : [-o, -WELL.half];
    quad(into.hazard, [[x0, under(x0), WELL.aft], [x0, under(x0), WELL.fore], [x1, under(x1), WELL.fore], [x1, under(x1), WELL.aft]], down, [[0, 0], [run, 0], [run, 1], [0, 1]]);
  }
  for (const [name, heap] of Object.entries(into)) mesh(g, heap, entry[name], `twinhull-well-${name}`);
  return {};
}
