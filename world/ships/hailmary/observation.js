// The observation room, the bottom of the stack, under the Medical Bay: the room of the film's
// octagonal window (18) and of its OBSERVATION ROOM camera (44). A small padded room. Its +z wall
// holds the eight-sided window, eight trapezoid panes round a round centre in a heavy dark frame,
// set in a pale board between two posts, two round fittings over it and a ladder lying on its side
// along the foot of that wall (18). A red-ringed hatch is sealed in its floor, silver rings stepping
// down to a dark lid (44). On its -x wall hangs the wall tally, a whiteboard of numbered boxes in
// marker running back and forth, day 28 boxed in red (44); on its -z wall white grid cabinets, the
// red fire extinguisher, a teal panel of pictures and lockers; on its +x wall a rack of switch units
// with cables, a round white fan, a blue padded bag, and a monitor showing the room's own camera
// picture, lettered LOCATION OBSERVATION ROOM. The ladder comes down into it from the Medical Bay
// through the ribbed tube at its +z end and stands on its floor. That frames 18 and 44 show one room
// is read from the frames, not stated by them (design.md, the observation room).
//
// The window's panes are the OCTAGON camera's picture (plan.js CAMERAS, world/outside.js), taken a
// few times a second and held between (kit twinScreen): a live window drew the whole hangar through
// it every frame.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the observation room; the hatch up to the Medical Bay
//   build({ zones })       builds into zones.observation and returns what idle moves
//   controls               the ladder up
//   idle(t, own)           the window's picture, taken afresh RATE times a second
//   cockpit(g, m, parts)   nothing: the room is not seen from outside
//
// Everything is in the room's coordinates (plan.js).
import { THREE, std, sign, canvasTex, text } from '../../../storyboard/rig.js';
import { surfaces, bin, mesh, meshes, quad, block, cube, rod, pipe, plate, wall, room, annulus, band, hatchTube, ladder, floorRing, hitBox, lamp, circle, twinScreen, holdScreen, overlay, hash, LAMPS } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, DECKS, CEILING, BOXES, HATCH, LADDER } from './plan.js';

export const AREAS = PLAN_AREAS.observation;
export const DOORWAYS = PLAN_DOORWAYS.observation;

const PI = Math.PI;
const TAU = PI * 2;
const Y = DECKS.observation;
const TOP = CEILING.observation;
const B = BOXES.observation;
const RATE = 8;                                     // pictures a second the window takes
const HAND = '"Marker Felt", "Chalkboard SE", "Comic Sans MS", cursive';

///////////////
// The window's measures (18)
///////////////

const [OX, OY, OZ] = LAYOUT.octagon.at;
const R = LAYOUT.octagon.r;                         // the opening: its corners this far from its middle
const PANE = OZ + 0.12;                             // the panes, set back in the wall's depth
const FRAME = [                                     // the frame's section, [radius, z, facing] from the wall out and back in
  [1.0, OZ - 0.01, [1, 0]],                         //   its outer edge, facing out
  [1.0, OZ - 0.065, [0, -1]],                       //   its broad face
  [0.9, OZ - 0.085, [-0.5, -1]],                    //   the bevel down to the opening
  [0.84, OZ - 0.065, [-1, -0.4]],
  [R, OZ - 0.01, [-1, 0]],                          //   the reveal back to the panes
  [R, PANE, null],
];
const HUB = [0.26, 0.34];                           // the round centre's ring
const MULLION = { half: 0.035, front: PANE - 0.065 };
const POSTS = [OX - 1.07, OX + 1.07];               // the two posts either side of the window's board
const FITTINGS = [[OX + 0.53, TOP - 0.18], [OX + 0.75, TOP - 0.18]];

// The octagon's corner i, `r` from its middle at depth z: a flat side at its top and at its foot.
const corner = (i, r, z = OZ) => {
  const a = ((i + 0.5) / 8) * TAU;
  return [OX + r * Math.cos(a), OY + r * Math.sin(a), z];
};
const octagon = (r) => Array.from({ length: 8 }, (_, i) => corner(i, r).slice(0, 2));

///////////////
// The panels' pictures, all on one canvas (44)
///////////////

// Where each picture lies on the canvas, in pixels: [x, y, w, h].
const ATLAS = 1024;
const AT = {
  tally: [0, 0, 720, 520],
  grid: [728, 0, 296, 148],
  stickers: [728, 156, 296, 170],
  fan: [728, 334, 190, 190],
  rack: [0, 528, 400, 496],
  locker: [408, 528, 214, 200],
};

// A line in a marker's hand: through the points, each nudged a little, the same every time.
function scrawl(pen, points, seed, wobble = 1.6) {
  pen.beginPath();
  points.forEach(([x, y], i) => {
    const [dx, dy] = [(hash(seed + i * 3) - 0.5) * wobble, (hash(seed + i * 3 + 1) - 0.5) * wobble];
    if (i === 0) pen.moveTo(x + dx, y + dy);
    else pen.lineTo(x + dx, y + dy);
  });
  pen.stroke();
}

// The wall tally (44): a whiteboard of two panels in a grey frame, each with four rows of boxes in
// black marker, the days numbered back and forth from 1 at the top right to 57, an arrow round each
// row's end to the next, 28 boxed in red, and "Holiday" in red under it.
function tally(pen, [x0, y0, w, h]) {
  pen.fillStyle = '#8B9096';
  pen.fillRect(x0, y0, w, h);
  const panels = [[y0 + 12, y0 + h / 2 - 5], [y0 + h / 2 + 5, y0 + h - 12]];
  for (const [p0, p1] of panels) {
    pen.fillStyle = '#F2F2EC';
    pen.fillRect(x0 + 12, p0, w - 24, p1 - p0);
    for (let k = 0; k < 6; k += 1) {
      pen.fillStyle = 'rgba(120,124,130,0.07)';
      pen.fillRect(x0 + 30 + hash(k + 40) * (w - 160), p0 + hash(k + 50) * (p1 - p0 - 40), 60 + hash(k + 60) * 120, 14 + hash(k + 70) * 20);
    }
  }
  const rows = [];
  let n = 1;
  for (let r = 0; r < 8; r += 1) {
    const count = r === 0 ? 8 : 7;
    const days = Array.from({ length: count }, (_, i) => n + i);
    n += count;
    rows.push(r % 2 === 0 ? days.reverse() : days);
  }
  const [bx0, bx1] = [x0 + 52, x0 + w - 34];
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  rows.forEach((days, r) => {
    const [p0, p1] = panels[r < 4 ? 0 : 1];
    const rh = (p1 - p0 - 14) / 4;
    const top = p0 + 8 + (r % 4) * rh + rh * 0.12;
    const bottom = top + rh * 0.7;
    const cw = (bx1 - bx0) / days.length;
    pen.strokeStyle = '#1C1D21';
    pen.lineWidth = 3;
    scrawl(pen, [[bx0, top], [bx1, top + 2], [bx1, bottom], [bx0 + 2, bottom - 1], [bx0, top]], r * 17);
    days.forEach((day, i) => {
      const cx = bx0 + (i + 0.5) * cw;
      if (i > 0) scrawl(pen, [[bx0 + i * cw + 7, top + 3], [bx0 + i * cw - 7, bottom - 3]], r * 31 + i);
      text(pen, String(day), cx, (top + bottom) / 2 + 2, { font: `600 ${Math.round(rh * 0.42)}px ${HAND}`, color: '#1C1D21', align: 'center', base: 'middle' });
      if (day === 28) {
        pen.strokeStyle = '#C42F27';
        pen.lineWidth = 3;
        scrawl(pen, [[cx - cw * 0.42, top - 4], [cx + cw * 0.42, top - 3], [cx + cw * 0.42, bottom + 4], [cx - cw * 0.4, bottom + 3], [cx - cw * 0.42, top - 4]], 99);
        pen.strokeStyle = '#1C1D21';
      }
    });
    // The arrow from this row's last day round to the next row's first.
    if (r % 4 !== 3) {
      const left = r % 2 === 0;
      const x = left ? bx0 - 6 : bx1 + 6;
      const out = left ? -26 : 22;
      pen.lineWidth = 2.5;
      pen.beginPath();
      pen.moveTo(x, (top + bottom) / 2);
      pen.quadraticCurveTo(x + out, bottom + rh * 0.25, x, (top + bottom) / 2 + rh);
      pen.stroke();
      const ty = (top + bottom) / 2 + rh;
      scrawl(pen, [[x - out * 0.3, ty - 8], [x, ty], [x - out * 0.35, ty + 6]], r * 7);
    }
  });
  text(pen, 'Holiday', bx0 + 5.5 * ((bx1 - bx0) / 7), y0 + h / 2 + 1, { font: `600 15px ${HAND}`, color: '#C42F27', align: 'center', base: 'middle' });
}

// White grid cabinet doors (44): a pale face ruled in a fine square grid, a seam round it.
function grid(pen, [x0, y0, w, h]) {
  pen.fillStyle = '#E6E7E2';
  pen.fillRect(x0, y0, w, h);
  pen.strokeStyle = '#C3C6C1';
  pen.lineWidth = 2;
  const step = h / 9;
  for (let x = x0 + step; x < x0 + w - 2; x += step) {
    pen.beginPath();
    pen.moveTo(x, y0 + 6);
    pen.lineTo(x, y0 + h - 6);
    pen.stroke();
  }
  for (let y = y0 + step; y < y0 + h - 2; y += step) {
    pen.beginPath();
    pen.moveTo(x0 + 6, y);
    pen.lineTo(x0 + w - 6, y);
    pen.stroke();
  }
  pen.strokeStyle = '#8E928F';
  pen.lineWidth = 5;
  pen.strokeRect(x0 + 3, y0 + 3, w - 6, h - 6);
  pen.beginPath();
  pen.moveTo(x0 + w / 2, y0 + 3);
  pen.lineTo(x0 + w / 2, y0 + h - 3);
  pen.stroke();
}

// The teal panel of pictures stuck on a cabinet (44): bright cards of simple drawings, a sun, a
// house, a rainbow, a clover, a night sky, a flower, a ringed planet, waves.
function stickers(pen, [x0, y0, w, h]) {
  pen.fillStyle = '#3B7C84';
  pen.fillRect(x0, y0, w, h);
  pen.strokeStyle = '#2A5A60';
  pen.lineWidth = 4;
  pen.strokeRect(x0 + 2, y0 + 2, w - 4, h - 4);
  const cards = ['#FFF3B0', '#CDEBFF', '#FFD6E0', '#D8F5C8', '#FFFFFF', '#FFE2B8', '#E6DAFF', '#C9F1EE'];
  const [cols, rows] = [4, 2];
  const [cw, ch] = [(w - 20) / cols, (h - 16) / rows];
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const k = j * cols + i;
      const tilt = (hash(k + 5) - 0.5) * 0.12;
      const [cx, cy] = [x0 + 10 + (i + 0.5) * cw, y0 + 8 + (j + 0.5) * ch];
      const [pw, ph] = [cw * 0.84, ch * 0.84];
      pen.save();
      pen.translate(cx, cy);
      pen.rotate(tilt);
      pen.fillStyle = cards[k];
      pen.fillRect(-pw / 2, -ph / 2, pw, ph);
      pen.lineWidth = 3;
      drawing(pen, k, pw, ph);
      pen.restore();
    }
  }
}

// One child's drawing on a card pw by ph about its middle.
function drawing(pen, k, pw, ph) {
  const s = Math.min(pw, ph);
  const disc = (x, y, r, fill) => {
    pen.fillStyle = fill;
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
  };
  if (k === 0) {
    disc(0, 0, s * 0.2, '#F4B400');
    pen.strokeStyle = '#F08A00';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU;
      pen.beginPath();
      pen.moveTo(Math.cos(a) * s * 0.26, Math.sin(a) * s * 0.26);
      pen.lineTo(Math.cos(a) * s * 0.38, Math.sin(a) * s * 0.38);
      pen.stroke();
    }
  } else if (k === 1) {
    pen.fillStyle = '#D9483B';
    pen.beginPath();
    pen.moveTo(-s * 0.3, -s * 0.02);
    pen.lineTo(0, -s * 0.32);
    pen.lineTo(s * 0.3, -s * 0.02);
    pen.fill();
    pen.fillStyle = '#F2C14E';
    pen.fillRect(-s * 0.24, -s * 0.02, s * 0.48, s * 0.32);
    pen.fillStyle = '#5B3A22';
    pen.fillRect(-s * 0.05, s * 0.1, s * 0.1, s * 0.2);
  } else if (k === 2) {
    ['#E53935', '#FB8C00', '#FDD835', '#43A047', '#1E88E5'].forEach((c, i) => {
      pen.strokeStyle = c;
      pen.lineWidth = s * 0.05;
      pen.beginPath();
      pen.arc(0, s * 0.22, s * (0.38 - i * 0.06), PI, TAU);
      pen.stroke();
    });
  } else if (k === 3) {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) disc(dx * s * 0.12, dy * s * 0.12 - s * 0.04, s * 0.13, '#2E8B3A');
    pen.strokeStyle = '#2E6B2A';
    pen.beginPath();
    pen.moveTo(0, s * 0.05);
    pen.quadraticCurveTo(s * 0.05, s * 0.25, s * 0.15, s * 0.36);
    pen.stroke();
  } else if (k === 4) {
    pen.fillStyle = '#1D2B6B';
    pen.fillRect(-pw * 0.46, -ph * 0.46, pw * 0.92, ph * 0.92);
    for (let i = 0; i < 7; i += 1) disc((hash(i + 80) - 0.5) * pw * 0.8, (hash(i + 90) - 0.5) * ph * 0.8, 2.5 + hash(i) * 3, '#FFF6C0');
    disc(s * 0.12, -s * 0.05, s * 0.14, '#E8E8E8');
  } else if (k === 5) {
    pen.strokeStyle = '#3C8D2F';
    pen.beginPath();
    pen.moveTo(0, s * 0.38);
    pen.lineTo(0, -s * 0.02);
    pen.stroke();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU;
      disc(Math.cos(a) * s * 0.13, -s * 0.12 + Math.sin(a) * s * 0.13, s * 0.09, '#E05297');
    }
    disc(0, -s * 0.12, s * 0.08, '#F7C531');
  } else if (k === 6) {
    disc(0, 0, s * 0.18, '#7E57C2');
    pen.strokeStyle = '#F2A03D';
    pen.lineWidth = s * 0.04;
    pen.beginPath();
    pen.ellipse(0, 0, s * 0.36, s * 0.1, -0.35, 0, TAU);
    pen.stroke();
  } else {
    pen.strokeStyle = '#1E88E5';
    pen.lineWidth = s * 0.05;
    for (let row = 0; row < 3; row += 1) {
      pen.beginPath();
      for (let i = 0; i <= 12; i += 1) pen.lineTo(-pw * 0.4 + (i / 12) * pw * 0.8, -s * 0.18 + row * s * 0.18 + Math.sin(i * 1.3) * s * 0.05);
      pen.stroke();
    }
  }
}

// The round white fan high on the rack wall (44): a white rim, its grille in rings, a dark hub.
function fan(pen, [x0, y0, w, h]) {
  const [cx, cy, r] = [x0 + w / 2, y0 + h / 2, w / 2];
  pen.fillStyle = '#DADAD4';
  pen.fillRect(x0, y0, w, h);
  pen.fillStyle = '#F2F1EC';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.98, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#9EA19F';
  pen.lineWidth = 3;
  for (const k of [0.82, 0.66, 0.5, 0.34]) {
    pen.beginPath();
    pen.arc(cx, cy, r * k, 0, TAU);
    pen.stroke();
  }
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + PI / 4;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 0.2, cy + Math.sin(a) * r * 0.2);
    pen.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82);
    pen.stroke();
  }
  pen.fillStyle = '#3A3E42';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.18, 0, TAU);
  pen.fill();
}

// The rack (44): grey switch units in a frame, rows of toggles and round sockets, white labels, a
// few lit lamps, the rails down its sides.
function rack(pen, [x0, y0, w, h]) {
  pen.fillStyle = '#3F4449';
  pen.fillRect(x0, y0, w, h);
  pen.fillStyle = '#9AA0A5';
  pen.fillRect(x0, y0, w * 0.05, h);
  pen.fillRect(x0 + w * 0.95, y0, w * 0.05, h);
  const units = [0.16, 0.22, 0.12, 0.2, 0.18];
  let y = y0 + h * 0.03;
  units.forEach((part, u) => {
    const uh = h * part - 6;
    pen.fillStyle = u % 2 ? '#6B7176' : '#757B80';
    pen.fillRect(x0 + w * 0.07, y, w * 0.86, uh);
    pen.fillStyle = '#E9EAE6';
    pen.fillRect(x0 + w * 0.1, y + uh * 0.08, w * 0.3, Math.max(6, uh * 0.12));
    const kind = u % 3;
    for (let i = 0; i < 8; i += 1) {
      const sx = x0 + w * (0.12 + i * 0.1);
      if (kind === 0) {
        pen.fillStyle = '#1F2226';
        pen.fillRect(sx, y + uh * 0.4, w * 0.035, uh * 0.35);
        pen.fillStyle = '#C9CCCE';
        pen.fillRect(sx + w * 0.008, y + uh * 0.36, w * 0.02, uh * 0.12);
      } else if (kind === 1) {
        pen.fillStyle = '#25282C';
        pen.beginPath();
        pen.arc(sx + w * 0.02, y + uh * 0.55, Math.min(w * 0.03, uh * 0.16), 0, TAU);
        pen.fill();
        pen.fillStyle = '#B7BBBE';
        pen.beginPath();
        pen.arc(sx + w * 0.02, y + uh * 0.55, Math.min(w * 0.012, uh * 0.07), 0, TAU);
        pen.fill();
      } else {
        pen.fillStyle = hash(u * 13 + i) > 0.5 ? '#7FE08A' : '#F2B33D';
        pen.fillRect(sx, y + uh * 0.5, w * 0.03, uh * 0.14);
      }
    }
    y += h * part;
  });
}

// A white locker door (44): a seam, a recessed dark handle, a small label.
function locker(pen, [x0, y0, w, h]) {
  pen.fillStyle = '#E4E4DE';
  pen.fillRect(x0, y0, w, h);
  pen.strokeStyle = '#A9ACA8';
  pen.lineWidth = 5;
  pen.strokeRect(x0 + 3, y0 + 3, w - 6, h - 6);
  pen.fillStyle = '#2C3034';
  pen.fillRect(x0 + w * 0.38, y0 + h * 0.14, w * 0.24, h * 0.07);
  pen.fillStyle = '#F7F7F2';
  pen.fillRect(x0 + w * 0.3, y0 + h * 0.3, w * 0.4, h * 0.1);
  pen.fillStyle = '#5C6064';
  pen.fillRect(x0 + w * 0.34, y0 + h * 0.34, w * 0.32, h * 0.02);
}

// The monitor's picture: the room's own camera looking down at its floor as 44 shows it, the tally
// down its left side, the grid cabinets and the red extinguisher along its top, the red-ringed hatch
// in the middle, the rack down its right; and over it the ship's camera lettering.
function monitor(pen, w, h) {
  overlay('OBSERVATION ROOM', '1')(pen, w, h);
  pen.globalCompositeOperation = 'destination-over';
  const [cx, cy] = [w * 0.62, h * 0.58];
  const disc = (r, fill) => {
    pen.fillStyle = fill;
    pen.beginPath();
    pen.arc(cx, cy, r, 0, TAU);
    pen.fill();
  };
  disc(h * 0.15, '#06080A');
  disc(h * 0.2, '#5C6368');
  disc(h * 0.24, '#A7AFB3');
  disc(h * 0.3, '#C5CBCE');
  disc(h * 0.4, '#A63A2E');
  pen.fillStyle = '#3C7C86';
  pen.fillRect(w * 0.3, h * 0.08, w * 0.4, h * 0.14);
  pen.fillStyle = '#C23A2E';
  pen.fillRect(w * 0.38, h * 0.0, w * 0.18, h * 0.07);
  pen.fillStyle = '#E2E4E0';
  pen.fillRect(w * 0.22, 0, w * 0.6, h * 0.2);
  pen.fillStyle = '#ECEDE8';
  pen.fillRect(w * 0.06, h * 0.05, w * 0.18, h * 0.9);
  pen.strokeStyle = '#3A3C40';
  pen.lineWidth = 1.5;
  for (let r = 0; r < 8; r += 1) pen.strokeRect(w * 0.08, h * (0.08 + r * 0.105), w * 0.14, h * 0.08);
  pen.fillStyle = '#5E666C';
  pen.fillRect(w * 0.86, 0, w * 0.14, h);
  pen.fillStyle = '#B8BEB6';
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}

///////////////
// Building
///////////////

// A picture of the canvas laid on a flat piece: its middle c, `right` the way the eye sees to its
// right, `w` by `h`, facing `n`, showing the canvas's region `at`.
function decal(into, c, right, n, w, h, at) {
  const [px, py, pw, ph] = at;
  const [u0, u1, v0, v1] = [(px + 2) / ATLAS, (px + pw - 2) / ATLAS, 1 - (py + ph - 2) / ATLAS, 1 - (py + 2) / ATLAS];
  const p = (s, t) => [0, 1, 2].map((d) => c[d] + right[d] * s * (w / 2) + (d === 1 ? t * (h / 2) : 0));
  quad(into, [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// A round picture of the canvas: a disc of radius r about c, facing n, `right` as above, showing
// the circle drawn in region `at`.
function roundDecal(into, c, right, n, r, at, sides = 20) {
  const [px, py, pw, ph] = at;
  const [mu, mv, ru, rv] = [(px + pw / 2) / ATLAS, 1 - (py + ph / 2) / ATLAS, pw / 2 / ATLAS, ph / 2 / ATLAS];
  const p = (a) => [0, 1, 2].map((d) => c[d] + right[d] * Math.cos(a) * r + (d === 1 ? Math.sin(a) * r : 0));
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
    const corners = [c, p(a), p(b)];
    const uvs = [[mu, mv], [mu + Math.cos(a) * ru, mv + Math.sin(a) * rv], [mu + Math.cos(b) * ru, mv + Math.sin(b) * rv]];
    const face = [0, 1, 2].map((d) => (corners[1][(d + 1) % 3] - c[(d + 1) % 3]) * (corners[2][(d + 2) % 3] - c[(d + 2) % 3]) - (corners[1][(d + 2) % 3] - c[(d + 2) % 3]) * (corners[2][(d + 1) % 3] - c[(d + 1) % 3]));
    const order = face[0] * n[0] + face[1] * n[1] + face[2] * n[2] >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...corners[k]);
      into.normal.push(...n);
      into.uv.push(...uvs[k]);
    }
  }
}

// A round wall standing round [x, z], radius r, from y0 down to y1, facing in: the throat of the
// sealed hatch.
function throat(into, [x, z], r, y0, y1, sides = 32) {
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
    const mid = (a + b) / 2;
    const p = (t, y) => [x + r * Math.sin(t), y, z + r * Math.cos(t)];
    quad(into, [p(a, y1), p(b, y1), p(b, y0), p(a, y0)], [-Math.sin(mid), 0, -Math.cos(mid)]);
  }
}

// A convex outline [x, y] pulled in by d along every side (its corners going round
// counterclockwise).
function inset(points, d) {
  const n = points.length;
  const lines = points.map((a, i) => {
    const b = points[(i + 1) % n];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dy);
    return { a: [a[0] - (dy / l) * d, a[1] + (dx / l) * d], dir: [dx / l, dy / l] };
  });
  return lines.map((l1, i) => {
    const l0 = lines[(i + n - 1) % n];
    const den = l0.dir[0] * l1.dir[1] - l0.dir[1] * l1.dir[0];
    const t = ((l1.a[0] - l0.a[0]) * l1.dir[1] - (l1.a[1] - l0.a[1]) * l1.dir[0]) / den;
    return [l0.a[0] + l0.dir[0] * t, l0.a[1] + l0.dir[1] * t];
  });
}

// The window (18): the board between the posts, the heavy frame, the reveal back to the panes,
// eight mullions from the round centre to the corners, a silver trim and a blue line round every
// pane, the two round fittings over it, and the panes themselves, the held camera picture.
function octagonWindow(zone, into) {
  const W = OZ - 0.01;
  wall(into.trim, [POSTS[1] - 0.07, W], [POSTS[0] + 0.07, W], Y + 0.15, TOP - 0.06, [OX, 0], [octagon(R).map(([x, y]) => [POSTS[1] - 0.07 - x, y])]);
  for (const y of [Y + 0.15, TOP - 0.06]) cube(into.rib, POSTS[1] - POSTS[0], 0.03, 0.035, OX, y, OZ - 0.025);
  for (const x of POSTS) cube(into.trim, 0.14, TOP - Y, 0.07, x, (Y + TOP) / 2, OZ - 0.035, ['+w']);
  for (let k = 0; k < FRAME.length - 1; k += 1) {
    const [[r0, z0, facing], [r1, z1]] = [FRAME[k], FRAME[k + 1]];
    const heap = r0 === R && r1 === R ? into.dark : into.bezel;
    for (let i = 0; i < 8; i += 1) {
      const m = ((i + 1) / 8) * TAU;
      const f = [facing[0] * Math.cos(m), facing[0] * Math.sin(m), facing[1]];
      quad(heap, [corner(i, r0, z0), corner(i + 1, r0, z0), corner(i + 1, r1, z1), corner(i, r1, z1)], f);
    }
  }
  // The mullions and the round centre.
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) / 8) * TAU;
    const [u, v] = [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0]];
    const mid = (HUB[1] + R) / 2 - 0.01;
    block(into.bezel, [OX + u[0] * mid, OY + u[1] * mid, (MULLION.front + PANE) / 2], [u, v, [0, 0, 1]], [(R - HUB[1]) / 2 + 0.02, MULLION.half, (PANE - MULLION.front) / 2], ['+w']);
  }
  annulus(into.bezel, [OX, OY], HUB[0], HUB[1], MULLION.front, -1, 32);
  band(into.bezel, [OX, OY], HUB[1], MULLION.front, PANE, { inward: false, sides: 32 });
  band(into.dark, [OX, OY], HUB[0], MULLION.front, PANE, { inward: true, sides: 32 });
  annulus(into.rail, [OX, OY], HUB[0] - 0.025, HUB[0], PANE - 0.006, -1, 32);
  // Every pane's trim: silver, then a blue line inside it.
  const z = PANE - 0.006;
  for (let i = 0; i < 8; i += 1) {
    const [a, b] = [((i + 0.5) / 8) * TAU, ((i + 1.5) / 8) * TAU];
    const pane = [[OX + HUB[1] * Math.cos(a), OY + HUB[1] * Math.sin(a)], [OX + R * Math.cos(a), OY + R * Math.sin(a)], [OX + R * Math.cos(b), OY + R * Math.sin(b)], [OX + HUB[1] * Math.cos(b), OY + HUB[1] * Math.sin(b)]];
    for (const [heap, d0, d1] of [[into.rail, MULLION.half, MULLION.half + 0.028], [into.blue, MULLION.half + 0.028, MULLION.half + 0.04]]) {
      const [outer, inner] = [inset(pane, d0), inset(pane, d1)];
      for (let k = 0; k < 4; k += 1) quad(heap, [outer[k], outer[(k + 1) % 4], inner[(k + 1) % 4], inner[k]].map(([x, y]) => [x, y, z]), [0, 0, -1]);
    }
  }
  // The two round fittings over the window, at its upper right.
  for (const [x, y] of FITTINGS) {
    rod(into.bezel, [x, y, OZ - 0.01], [x, y, OZ - 0.06], 0.07, 12);
    annulus(into.bezel, [x, y], 0.04, 0.07, OZ - 0.06, -1, 12);
    annulus(into.dark, [x, y], 0, 0.04, OZ - 0.055, -1, 12);
  }
  // The panes: the OCTAGON camera's picture, its middle square, held between pictures as the
  // control room's camera screens are.
  const shape = new THREE.CircleGeometry(R, 8, PI / 8);
  const uv = shape.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, 0.5 + (uv.getX(i) - 0.5) * (9 / 16));
  const pane = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: '#0A0E12' }));
  pane.position.set(OX, OY, PANE);
  pane.rotation.y = PI;
  pane.userData.outside = 'screen';
  pane.userData.view = 'octagon';
  pane.name = 'hm-octagon';
  zone.add(pane);
  return { pane, held: twinScreen(pane) };
}

// The ladder lying on its side along the foot of the window's wall (18): two rails, the rungs
// standing between them.
function lyingLadder(into) {
  const [x0, x1, z] = [OX - 0.75, OX + 0.95, OZ - 0.06];
  for (const y of [Y + 0.03, Y + 0.41]) cube(into.rail, x1 - x0, 0.045, 0.04, (x0 + x1) / 2, y, z);
  for (let x = x0 + 0.1; x < x1; x += 0.28) cube(into.rail, 0.035, 0.34, 0.035, x, Y + 0.22, z);
}

// The sealed hatch in the floor (44): its broad red ring, a silver ring stepping down to a bolted
// one, a second step, the dark throat and the lid at its foot with a cross on it.
function sealedHatch(into) {
  const { at: [hx, hz] } = LAYOUT.redHatch;
  floorRing(into.red, [hx, hz], Y + 0.008, 0.5, 0.72, 1, { sides: 40 });
  floorRing(into.rail, [hx, hz], Y + 0.004, 0.44, 0.5, 1, { sides: 40 });
  throat(into.steel, [hx, hz], 0.44, Y + 0.004, Y - 0.06, 32);
  floorRing(into.rib, [hx, hz], Y - 0.06, 0.36, 0.44, 1, { bolts: 16, boltInto: into.steel, sides: 32 });
  throat(into.steel, [hx, hz], 0.36, Y - 0.06, Y - 0.14, 32);
  floorRing(into.rail, [hx, hz], Y - 0.14, 0.3, 0.36, 1, { sides: 32 });
  throat(into.dark, [hx, hz], 0.3, Y - 0.14, Y - 0.5, 24);
  plate(into.dark, circle(0.3, 24, [hx, hz]), Y - 0.5, 1);
  for (const a of [PI / 4, -PI / 4]) block(into.bezel, [hx, Y - 0.48, hz], [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], [0.27, 0.02, 0.03], ['-v']);
}

// The -z wall (44): white grid cabinets along its top, the red extinguisher on its brackets beside
// them, the teal panel of pictures and a grid panel under them, lockers along its foot.
function aftWall(into, panels) {
  const z = B.z[0];
  const n = [0, 0, 1];
  const right = [1, 0, 0];
  for (const x of [-1.0, 0.0]) {
    cube(into.white, 0.98, 0.5, 0.12, x, TOP - 0.3, z + 0.06, ['-w']);
    decal(panels, [x, TOP - 0.3, z + 0.121], right, n, 0.96, 0.48, AT.grid);
  }
  // The extinguisher, lying along the wall on two brackets, its valve and hose at its +x end.
  const [ex, ey, ez] = [0.95, TOP - 0.24, z + 0.11];
  rod(into.red, [ex - 0.28, ey, ez], [ex + 0.22, ey, ez], 0.075, 12);
  rod(into.dark, [ex + 0.22, ey, ez], [ex + 0.3, ey, ez], 0.04, 10);
  pipe(into.dark, [[ex + 0.3, ey, ez], [ex + 0.36, ey - 0.06, ez], [ex + 0.36, ey - 0.2, ez + 0.02]], 0.012, 5);
  rod(into.dark, [ex - 0.28, ey, ez], [ex - 0.3, ey, ez], 0.06, 12);
  for (const x of [ex - 0.15, ex + 0.1]) cube(into.steel, 0.04, 0.2, 0.1, x, ey, z + 0.05);
  // The pictures and the grid panel, flat on the wall.
  cube(into.bezel, 1.44, 0.84, 0.03, -0.5, Y + 1.32, z + 0.015);
  decal(panels, [-0.5, Y + 1.32, z + 0.031], right, n, 1.4, 0.8, AT.stickers);
  cube(into.white, 0.9, 0.84, 0.03, 0.92, Y + 1.32, z + 0.015);
  decal(panels, [0.92, Y + 1.32, z + 0.031], right, n, 0.88, 0.8, AT.grid);
  // The lockers along its foot.
  for (let i = 0; i < 4; i += 1) {
    const x = -1.2 + i * 0.8;
    cube(into.white, 0.78, 0.7, 0.16, x, Y + 0.35, z + 0.08, ['-w', '-v']);
    decal(panels, [x, Y + 0.35, z + 0.161], right, n, 0.76, 0.68, AT.locker);
  }
}

// The -x wall (44): the tally on its board, its frame and a marker on its ledge; a grid cabinet up
// over the ladder's end.
function tallyWall(into, panels) {
  const x = B.x[0];
  const { z: [z0, z1], y: [y0, y1] } = LAYOUT.tally;
  const [cz, cy] = [(z0 + z1) / 2, (y0 + y1) / 2];
  cube(into.white, 0.02, y1 - y0, z1 - z0, x + 0.01, cy, cz);
  decal(panels, [x + 0.021, cy, cz], [0, 0, -1], [1, 0, 0], z1 - z0, y1 - y0, AT.tally);
  for (const y of [y0, y1]) cube(into.rib, 0.04, 0.035, z1 - z0 + 0.04, x + 0.02, y, cz);
  for (const z of [z0, z1]) cube(into.rib, 0.04, y1 - y0, 0.035, x + 0.02, cy, z);
  cube(into.rib, 0.05, 0.02, z1 - z0, x + 0.045, y0 - 0.02, cz);
  rod(into.dark, [x + 0.05, y0, cz + 0.25], [x + 0.05, y0, cz + 0.38], 0.011, 6);
  cube(into.white, 0.12, 0.5, 1.2, x + 0.06, TOP - 0.3, 1.6, ['-u']);
  decal(panels, [x + 0.121, TOP - 0.3, 1.6], [0, 0, -1], [1, 0, 0], 1.18, 0.48, AT.grid);
}

// The +x wall (44): the rack of switch units with its cables, the round fan over it, the monitor and
// the blue padded bag at its +z end.
function rackWall(zone, into, panels) {
  const x = B.x[1];
  const [z0, z1, y0, y1] = [-1.4, 0.3, Y + 0.2, TOP - 0.1];
  const right = [0, 0, 1];
  const n = [-1, 0, 0];
  cube(into.rackFrame, 0.08, y1 - y0, z1 - z0, x - 0.04, (y0 + y1) / 2, (z0 + z1) / 2, ['+u']);
  decal(panels, [x - 0.081, (y0 + y1) / 2, (z0 + z1) / 2], right, n, z1 - z0 - 0.04, y1 - y0 - 0.04, AT.rack);
  // Cables looped down its face to the floor, and one along under the ceiling.
  const cx = x - 0.07;
  pipe(into.dark, [[cx, y1 - 0.05, z0 + 0.2], [cx, Y + 1.4, z0 + 0.15], [cx, Y + 0.6, z0 + 0.3], [cx, Y + 0.08, z0 + 0.25]], 0.014, 5);
  pipe(into.blue, [[cx, y1 - 0.05, z0 + 0.35], [cx, Y + 1.2, z0 + 0.45], [cx, Y + 0.5, z0 + 0.4], [cx, Y + 0.08, z0 + 0.5]], 0.012, 5);
  pipe(into.red, [[cx, y1 - 0.05, z1 - 0.25], [cx, Y + 1.6, z1 - 0.15], [cx, Y + 0.9, z1 - 0.3]], 0.01, 5);
  pipe(into.dark, [[cx, y1 - 0.03, z0 + 0.2], [cx, TOP - 0.06, z1 + 0.2], [cx, TOP - 0.06, 1.2]], 0.014, 5);
  // The fan.
  const [fz, fy] = [0.75, TOP - 0.3];
  rod(into.white, [x, fy, fz], [x - 0.07, fy, fz], 0.17, 18);
  roundDecal(panels, [x - 0.071, fy, fz], right, n, 0.17, AT.fan, 18);
  // The monitor, on a short arm.
  const [mz, my, mw, mh] = [1.25, Y + 1.45, 0.6, 0.38];
  cube(into.bezel, 0.05, mh + 0.06, mw + 0.06, x - 0.045, my, mz);
  cube(into.steel, 0.025, 0.04, 0.04, x - 0.0125, my, mz);
  const screen = sign(zone, mw, mh, monitor, { x: x - 0.071, y: my, z: mz, ry: -PI / 2, ppm: 900, fog: false });
  screen.name = 'hm-observation-monitor';
  // The blue padded bag, strapped at its middle.
  cube(into.blue, 0.18, 0.45, 0.75, x - 0.09, Y + 0.225, 1.82, ['+u', '-v']);
  cube(into.dark, 0.19, 0.46, 0.05, x - 0.09, Y + 0.225, 1.82, ['+u', '-v']);
}

export function build({ zones }) {
  const zone = zones.observation;
  const mats = surfaces();
  const into = { floor: bin(), ceiling: bin(), red: bin(), dark: bin(), rib: bin(), steel: bin(), rail: bin(), blue: bin(), white: bin(), bezel: bin(), rackFrame: bin(), lamp: bin() };
  const [trim, tube, panels] = [bin(), bin(), bin()];
  const box = [[B.x[0], B.z[0]], [B.x[1], B.z[0]], [B.x[1], B.z[1]], [B.x[0], B.z[1]]];
  const { at: [hx, hz] } = LAYOUT.redHatch;

  // The floor round the sealed hatch, the ceiling with the ladder's hatch and its ring, rails along
  // the ceiling, and the two lamps' lenses let into it.
  plate(into.floor, box, Y, 1, [circle(0.72, 40, [hx, hz])]);
  sealedHatch(into);
  plate(into.ceiling, box, TOP, -1, [circle(HATCH.r, 28, [HATCH.x, HATCH.z])]);
  floorRing(into.rib, [HATCH.x, HATCH.z], TOP - 0.004, HATCH.r, HATCH.r + 0.1, -1);
  for (const x of [-1.15, 1.15]) cube(into.steel, 0.05, 0.012, B.z[1] - B.z[0] - 0.2, x, TOP - 0.006, (B.z[0] + B.z[1]) / 2, ['+v']);
  const lights = [[...LAYOUT.lamps.observation[0], 3], [OX, OZ - 0.55, 1.6]];
  for (const [x, z] of lights) {
    plate(into.lamp, circle(0.12, 16, [x, z]), TOP - 0.012, -1);
    floorRing(into.bezel, [x, z], TOP - 0.008, 0.12, 0.16, -1, { sides: 16 });
  }

  // The padded walls, the octagon cut in the +z one.
  const lining = bin();
  room(lining, B, Y, TOP, { '+z': [octagon(R)] });
  mesh(zone, lining, mats.quilt, 'hm-observation-lining');

  const own = octagonWindow(zone, { ...into, trim });
  lyingLadder(into);
  aftWall(into, panels);
  tallyWall(into, panels);
  rackWall(zone, into, panels);

  // The ladder up through the tube to the Medical Bay's floor, on the Medical Bay's blue rails,
  // its feet on the floor, stayed to the post behind it.
  ladder(into.blue, into.steel, Y, DECKS.dorm);
  const { x: lx, rungs: lz, rails: half } = LAYOUT.ladder;
  for (const dx of [-half, half]) cube(into.steel, 0.08, 0.02, 0.1, lx + dx, Y + 0.01, lz);
  for (const y of [Y + 0.8, TOP - 0.4]) cube(into.steel, 0.04, 0.04, OZ - 0.07 - lz, lx, y, (lz + OZ - 0.07) / 2);
  hatchTube(tube, into.rib, DECKS.dorm);

  meshes(zone, into, mats, 'observation');
  mesh(zone, trim, mats.lining, 'hm-observation-trim');
  mesh(zone, tube, mats.ceiling, 'hm-observation-tube');
  const map = canvasTex(ATLAS, ATLAS, (pen) => {
    pen.fillStyle = '#D8D8D2';
    pen.fillRect(0, 0, ATLAS, ATLAS);
    tally(pen, AT.tally);
    grid(pen, AT.grid);
    stickers(pen, AT.stickers);
    fan(pen, AT.fan);
    rack(pen, AT.rack);
    locker(pen, AT.locker);
  });
  mesh(zone, panels, Object.assign(std('#FFFFFF', { rough: 0.75 }), { map }), 'hm-observation-panels');
  hitBox(zone, 'hm-ladder-observation-up', 0.8, 1.2, 0.4, HATCH.x, Y + 1.4, LAYOUT.ladder.rungs);

  for (const [x, z, power] of lights) lamp(zone, [x, TOP - 0.1, z], LAMPS.warm, { power, distance: 5, lens: false });
  return own;
}

export const controls = [
  { id: 'ladder-up-dorm', part: 'hm-ladder-observation-up', kind: 'ladder', act: 'go', label: 'Ladder: up to the Medical Bay', to: LADDER(DECKS.observation, DECKS.dorm).up },
];

// Every frame: the window's picture, taken afresh a few times a second.
export function idle(t, own) {
  if (own?.pane) holdScreen(own.pane, own.held, t, RATE);
}

export function cockpit() {
  return {};
}
